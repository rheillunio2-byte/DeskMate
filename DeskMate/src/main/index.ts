import { app, BrowserWindow, dialog, ipcMain, Menu, nativeImage, net, protocol, screen, session, shell, Tray } from "electron";
import type { IpcMainInvokeEvent } from "electron";
import { join, resolve } from "node:path";
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { copyFile, open, stat } from "node:fs/promises";
import { constants as fsConstants } from "node:fs";
import { randomUUID } from "node:crypto";
import { basename, dirname, extname } from "node:path";
import { pathToFileURL } from "node:url";
import { clampPosition, keepInside } from "./geometry";
import { clampScale, defaultSettings, normalizeSettings } from "./settings";
import { mergeAppearance } from "../shared/appearance";
import { mergePersonality } from "../shared/personality";
import { isManualAnimation } from "../shared/animations";
import { isPixelDetail } from "../shared/pixel";
import type { AppSettings } from "./settings";
import { CharacterLibrary, sanitizeName } from "./characters";
import type { CharacterRecord } from "./characters";
import { GLB_HEADER_BYTES, parseVrmBuffer, readGlbHeader } from "./vrm-metadata";
import { rmSync } from "node:fs";

const APP_ID = "com.retl.deskmate"; // must match build.appId in package.json
// Always use the same data folder, whether running from source or installed, so settings and imported
// characters carry over. (Electron may otherwise derive a differently-cased folder name when packaged.)
app.setPath("userData", join(app.getPath("appData"), "deskmate"));
if (process.platform === "win32") app.setAppUserModelId(APP_ID); // correct taskbar grouping and icon

const OVERLAY_BASE = 200; // px at scale 1
const MAX_VRM_BYTES = 150 * 1024 * 1024;
const MIN_VRM_BYTES = 1024;
const MAX_THUMBNAIL_CHARS = 400_000;
const VRM_SCHEME = "deskmate-vrm";

// Must run before the app is ready. Lets the renderer fetch registered characters (and nothing else)
// through deskmate-vrm://<id>/model, so it never receives raw file system access.
protocol.registerSchemesAsPrivileged([
  { scheme: VRM_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }
]);

let library: CharacterLibrary;
const MAX_DRAG_STEP = 2000;

let settings: AppSettings = { ...defaultSettings };
let overlay: BrowserWindow | null = null;
let settingsWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let quitting = false;
let saveTimer: NodeJS.Timeout | null = null;
let cursorTimer: NodeJS.Timeout | null = null;
let lastCursorSent = "";
const CURSOR_POLL_MS = 100; // 10 Hz is plenty for gaze and walking toward the cursor

type Role = "settings" | "overlay";

function overlaySize() {
  const side = Math.round(OVERLAY_BASE * settings.scale);
  return { width: side, height: side };
}

/* ----------------------------- diagnostics log ----------------------------- */

// A small local log (never uploaded) so problems like "I can't see my companion" can be diagnosed.
const logFile = () => join(app.getPath("userData"), "logs", "deskmate.log");
const MAX_LOG_BYTES = 512 * 1024;
const logBudget = { windowStart: Date.now(), count: 0 };

function logLine(level: "info" | "warn" | "error", message: string) {
  try {
    const file = logFile();
    mkdirSync(dirname(file), { recursive: true });
    try {
      if (statSync(file).size > MAX_LOG_BYTES) renameSync(file, `${file}.old`);
    } catch { /* no log yet */ }
    appendFileSync(file, `${new Date().toISOString()} [${level}] ${message.slice(0, 2000)}\n`, "utf8");
  } catch { /* logging must never crash the app */ }
}

let overlayReloads = 0;
function watchRenderer(win: BrowserWindow, name: "overlay" | "settings") {
  win.webContents.on("console-message", (...args: unknown[]) => {
    // Electron changed this event's signature between versions; accept both shapes.
    const [first, level, message] = args as [unknown, unknown, unknown];
    const details = (typeof first === "object" && first !== null ? first : {}) as { level?: unknown; message?: unknown };
    const isError = level === 3 || level === "error" || details.level === 3 || details.level === "error";
    const text = typeof message === "string" ? message : typeof details.message === "string" ? details.message : "";
    if (isError && text) logLine("error", `[${name}] ${text}`);
  });
  win.webContents.on("did-fail-load", (_event, code, description, url) => {
    logLine("error", `[${name}] failed to load (${code}) ${description} ${url}`);
  });
  win.webContents.on("render-process-gone", (_event, details) => {
    logLine("error", `[${name}] renderer process gone: ${details.reason}`);
    if (name === "overlay" && overlayReloads < 3) {
      overlayReloads++;
      setTimeout(() => { if (overlay && !overlay.isDestroyed()) overlay.webContents.reload(); }, 500);
    }
  });
}

/* ----------------------------- platform ----------------------------- */

function detectDisplayServer(): string {
  if (process.platform !== "linux") return process.platform;
  if (process.env.XDG_SESSION_TYPE === "wayland" || process.env.WAYLAND_DISPLAY) return "linux-wayland";
  if (process.env.XDG_SESSION_TYPE === "x11" || process.env.DISPLAY) return "linux-x11";
  return "linux-unknown";
}

function platformLimitations(): string[] {
  const server = detectDisplayServer();
  const notes: string[] = [];
  if (server === "linux-wayland") {
    notes.push("Wayland may block always-on-top, window positioning, and click-through for overlay windows.");
  }
  if (process.platform === "linux") {
    notes.push("Transparent overlays on Linux need a compositing window manager.");
  }
  if (process.platform === "darwin") {
    notes.push("Overlay behaviour over full-screen apps on macOS is untested.");
  }
  return notes;
}

/* ----------------------------- persistence ----------------------------- */

const settingsPath = () => join(app.getPath("userData"), "settings.json");

function loadSettings() {
  let raw: string;
  try {
    raw = readFileSync(settingsPath(), "utf8");
  } catch {
    settings = { ...defaultSettings };
    return;
  }
  try {
    settings = normalizeSettings(JSON.parse(raw));
  } catch (error) {
    console.error("DeskMate settings were corrupted; using defaults.", error);
    try {
      renameSync(settingsPath(), `${settingsPath()}.corrupt`);
    } catch {
      /* best effort */
    }
    settings = { ...defaultSettings };
  }
}

function persistNow() {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  try {
    mkdirSync(app.getPath("userData"), { recursive: true });
    const tmp = `${settingsPath()}.tmp`;
    writeFileSync(tmp, JSON.stringify(settings, null, 2), "utf8");
    renameSync(tmp, settingsPath());
  } catch (error) {
    console.error("Could not save DeskMate settings:", error);
  }
}

function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(persistNow, 300);
}

/* ----------------------------- state ----------------------------- */

function snapshot() {
  return {
    settings,
    platform: process.platform,
    displayServer: detectDisplayServer(),
    limitations: platformLimitations(),
    overlayAvailable: Boolean(overlay && !overlay.isDestroyed() && overlay.isVisible()),
    canLaunchAtLogin: canLaunchAtLogin(),
    version: app.getVersion(),
    packaged: app.isPackaged
  };
}

function broadcastState() {
  const state = snapshot();
  for (const win of [settingsWindow, overlay]) {
    if (win && !win.isDestroyed()) win.webContents.send("app:state-changed", state);
  }
}

/** Launch-at-login is only offered in the installed app (never registers a development build) and on Windows/macOS. */
function canLaunchAtLogin(): boolean {
  return app.isPackaged && (process.platform === "win32" || process.platform === "darwin");
}
function applyLoginItem() {
  if (!canLaunchAtLogin()) return;
  try {
    app.setLoginItemSettings({ openAtLogin: settings.launchAtLogin, args: settings.launchAtLogin ? ["--hidden"] : [] });
  } catch (error) {
    logLine("warn", `Could not update launch-at-login: ${String(error)}`);
  }
}

function updateSettings(patch: Partial<AppSettings>) {
  const before = settings.launchAtLogin;
  settings = normalizeSettings({ ...settings, ...patch });
  if (settings.launchAtLogin !== before) applyLoginItem();
  scheduleSave();
  rebuildTrayMenu();
  refreshCursorPolling();
  broadcastState();
}

/* ----------------------------- windows ----------------------------- */

function rendererUrl(hash: string) {
  const devUrl = process.env.ELECTRON_RENDERER_URL;
  return devUrl ? `${devUrl}#/${hash}` : undefined;
}

function loadRoute(win: BrowserWindow, route: "overlay" | "settings") {
  const url = rendererUrl(route);
  if (url) void win.loadURL(url);
  else void win.loadFile(join(__dirname, "../renderer/index.html"), { hash: `/${route}` });
}

function hardenWindow(win: BrowserWindow) {
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (event) => event.preventDefault());
}

function workAreas() {
  const primary = screen.getPrimaryDisplay();
  const others = screen.getAllDisplays().filter((d) => d.id !== primary.id);
  return [primary.workArea, ...others.map((d) => d.workArea)]; // primary first: it is the fallback for recovery
}

function keepOverlayReachable() {
  if (!overlay || overlay.isDestroyed()) return;
  const bounds = overlay.getBounds();
  const next = keepInside(bounds, workAreas());
  if (next.x !== bounds.x || next.y !== bounds.y) {
    logLine("info", `Moved companion back on screen: (${bounds.x},${bounds.y}) -> (${next.x},${next.y})`);
    overlay.setBounds({ ...next, ...overlaySize() });
    settings.position = next;
    scheduleSave();
  }
}

function createOverlay() {
  const area = screen.getPrimaryDisplay().workArea;
  const start = settings.position ?? {
    x: area.x + area.width - overlaySize().width - 28,
    y: area.y + area.height - overlaySize().height - 12
  };
  const safe = keepInside({ ...start, ...overlaySize() }, workAreas());
  if (settings.position && (safe.x !== settings.position.x || safe.y !== settings.position.y)) {
    logLine("info", `Saved position (${settings.position.x},${settings.position.y}) was not fully on screen; using (${safe.x},${safe.y})`);
  }

  overlay = new BrowserWindow({
    ...overlaySize(),
    x: safe.x,
    y: safe.y,
    frame: false,
    transparent: true,
    backgroundColor: "#00000000",
    hasShadow: false,
    resizable: false,
    movable: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    show: false,
    focusable: true,
    webPreferences: {
      preload: resolve(__dirname, "../preload/index.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  hardenWindow(overlay);
  watchRenderer(overlay, "overlay");

  overlay.setAlwaysOnTop(true, "floating");
  if (process.platform !== "win32") overlay.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: false });
  overlay.setIgnoreMouseEvents(settings.clickThrough, settings.clickThrough ? { forward: true } : undefined);

  loadRoute(overlay, "overlay");

  overlay.once("ready-to-show", () => {
    if (settings.companionVisible) overlay?.showInactive();
    refreshCursorPolling();
    broadcastState();
  });
  overlay.on("moved", () => {
    if (!overlay || overlay.isDestroyed()) return;
    const { x, y } = overlay.getBounds();
    settings.position = { x, y };
    scheduleSave();
  });
  overlay.on("closed", () => {
    overlay = null;
    refreshCursorPolling();
  });
}

function createSettingsWindow() {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.show();
    settingsWindow.focus();
    return;
  }

  settingsWindow = new BrowserWindow({
    width: 980,
    height: 680,
    minWidth: 760,
    minHeight: 560,
    title: "DeskMate",
    icon: join(app.getAppPath(), "assets", "icon.png"),
    backgroundColor: "#0b1020",
    show: false,
    webPreferences: {
      preload: resolve(__dirname, "../preload/index.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  hardenWindow(settingsWindow);
  watchRenderer(settingsWindow, "settings");
  settingsWindow.setMenuBarVisibility(false);

  loadRoute(settingsWindow, "settings");

  settingsWindow.once("ready-to-show", () => settingsWindow?.show());
  // Closing the settings window hides it; the companion keeps running.
  settingsWindow.on("close", (event) => {
    if (!quitting) {
      event.preventDefault();
      settingsWindow?.hide();
    }
  });
  settingsWindow.on("closed", () => {
    settingsWindow = null;
  });
}

/* ----------------------------- companion controls ----------------------------- */

function showOverlay() {
  if (!overlay || overlay.isDestroyed()) createOverlay();
  else overlay.showInactive();
  updateSettings({ companionVisible: true });
}
function hideOverlay() {
  overlay?.hide();
  updateSettings({ companionVisible: false });
}
function setPaused(value: boolean) {
  updateSettings({ paused: value });
  overlay?.webContents.send("companion:paused", value);
}
function setClickThrough(value: boolean) {
  overlay?.setIgnoreMouseEvents(value, value ? { forward: true } : undefined);
  updateSettings({ clickThrough: value });
}
// Resizes the overlay around its bottom-centre so the character's feet stay where they are.
function applyOverlaySize() {
  if (!overlay || overlay.isDestroyed()) return;
  const bounds = overlay.getBounds();
  const size = overlaySize();
  const raw = {
    x: Math.round(bounds.x + bounds.width / 2 - size.width / 2),
    y: Math.round(bounds.y + bounds.height - size.height)
  };
  const area = screen.getDisplayMatching(bounds).workArea;
  const next = keepInside({ ...raw, ...size }, [area]); // resizing never leaves the companion hanging off-screen
  // Some window managers ignore programmatic resizes of non-resizable windows.
  overlay.setResizable(true);
  overlay.setBounds({ ...next, ...size });
  overlay.setResizable(false);
  settings.position = next;
  scheduleSave();
}
function setScale(value: number) {
  const next = clampScale(value);
  if (next === settings.scale) return;
  updateSettings({ scale: next });
  applyOverlaySize();
}
/**
 * Cursor awareness. Privacy: only the cursor's position relative to the companion is read, only while the
 * companion is visible and not paused and a cursor option is on. Nothing is recorded, stored or logged,
 * and no keystrokes, screenshots or window contents are ever read.
 */
function sendCursor() {
  if (!overlay || overlay.isDestroyed()) return;
  const point = screen.getCursorScreenPoint();
  const bounds = overlay.getBounds();
  const dx = Math.round(point.x - (bounds.x + bounds.width / 2));
  const dy = Math.round(point.y - (bounds.y + bounds.height / 2));
  const key = `${dx},${dy}`;
  if (key === lastCursorSent) return; // nothing changed: do not wake the renderer
  lastCursorSent = key;
  overlay.webContents.send("cursor:position", { dx, dy });
}
function refreshCursorPolling() {
  const wanted = Boolean(
    overlay && !overlay.isDestroyed() && settings.companionVisible && !settings.paused &&
    (settings.cursorAwareness || settings.cursorFollow)
  );
  if (wanted && !cursorTimer) {
    cursorTimer = setInterval(sendCursor, CURSOR_POLL_MS);
  } else if (!wanted && cursorTimer) {
    clearInterval(cursorTimer);
    cursorTimer = null;
    lastCursorSent = "";
    if (overlay && !overlay.isDestroyed()) overlay.webContents.send("cursor:position", null);
  }
}

/** Recovery for "I can't see my companion": show it, resume it, reset its size and put it mid-screen. */
function bringCompanionHere() {
  const reference = settingsWindow && !settingsWindow.isDestroyed() && settingsWindow.isVisible()
    ? screen.getDisplayMatching(settingsWindow.getBounds())
    : screen.getPrimaryDisplay();
  const area = reference.workArea;
  const side = OVERLAY_BASE; // scale is reset to 1
  const position = {
    x: Math.round(area.x + area.width / 2 - side / 2),
    y: Math.round(area.y + area.height / 2 - side / 2)
  };
  settings.position = position;
  updateSettings({ companionVisible: true, paused: false, scale: 1 });
  if (!overlay || overlay.isDestroyed()) {
    createOverlay(); // uses the position saved above
  } else {
    overlay.setResizable(true);
    overlay.setBounds({ ...position, width: side, height: side });
    overlay.setResizable(false);
    overlay.showInactive();
    overlay.moveTop();
    overlay.webContents.send("companion:paused", false);
  }
  scheduleSave();
  logLine("info", `Brought companion to (${position.x},${position.y}) on display ${reference.id}`);
  // A wave makes it easy to spot. With gravity on it first falls to the floor, so wait for it to land.
  setTimeout(() => { void playAnimation("wave"); }, settings.stayOnFloor ? 2600 : 800);
}

// The overlay confirms whether it actually started an animation (it may refuse, e.g. while being dragged),
// so the settings UI can tell the user the truth instead of silently doing nothing.
let ackSeq = 0;
const pendingAcks = new Map<number, (ok: boolean) => void>();
function playAnimation(name: string): Promise<boolean> {
  if (!isManualAnimation(name)) return Promise.resolve(false);
  if (!overlay || overlay.isDestroyed() || !settings.companionVisible || settings.paused) return Promise.resolve(false);
  const id = ++ackSeq;
  const result = new Promise<boolean>((resolve) => {
    pendingAcks.set(id, resolve);
    setTimeout(() => { if (pendingAcks.delete(id)) resolve(false); }, 800);
  });
  overlay.webContents.send("companion:animation", { name, id });
  return result;
}

/** Puts the companion back at its default spot (bottom-right of the primary display) at the current size. */
function placeOverlayDefault() {
  const area = screen.getPrimaryDisplay().workArea;
  const size = overlaySize();
  const position = keepInside(
    { x: area.x + area.width - size.width - 28, y: area.y + area.height - size.height - 12, ...size },
    [area]
  );
  settings.position = position;
  if (overlay && !overlay.isDestroyed()) {
    overlay.setResizable(true);
    overlay.setBounds({ ...position, ...size });
    overlay.setResizable(false);
  }
}

/** Resets every setting to its default (characters in the library are kept). */
function resetSettings(keepOnboarding: boolean) {
  const done = keepOnboarding ? settings.onboardingDone : false;
  const hadLaunch = settings.launchAtLogin;
  settings = normalizeSettings({ onboardingDone: done });
  if (hadLaunch) applyLoginItem(); // now false: unregister
  placeOverlayDefault();
  if (overlay && !overlay.isDestroyed()) {
    overlay.setIgnoreMouseEvents(false);
    overlay.showInactive();
    overlay.webContents.send("companion:paused", false);
  }
  scheduleSave();
  rebuildTrayMenu();
  refreshCursorPolling();
  broadcastState();
  logLine("info", "Settings reset to defaults");
}

/** Removes every imported character, the log and all settings. Nothing outside DeskMate's own folder is touched. */
function clearAllData() {
  for (const record of library.list()) library.remove(record.id);
  try { rmSync(dirname(logFile()), { recursive: true, force: true }); } catch { /* best effort */ }
  resetSettings(false);
  broadcastCharacters();
  logLine("info", "All local data cleared");
}
function quitApp() {
  quitting = true;
  app.quit();
}

/* ----------------------------- tray ----------------------------- */

function trayIcon() {
  const icon = nativeImage.createFromPath(join(app.getAppPath(), "assets", "tray.png"));
  if (icon.isEmpty()) return icon;
  const size = process.platform === "darwin" ? 18 : 32;
  return icon.resize({ width: size, height: size });
}

function rebuildTrayMenu() {
  if (!tray) return;
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: "Open DeskMate", click: createSettingsWindow },
      { type: "separator" },
      { label: "Show Companion", enabled: !settings.companionVisible, click: showOverlay },
      { label: "Hide Companion", enabled: settings.companionVisible, click: hideOverlay },
      { label: "Bring Companion Here", click: bringCompanionHere },
      { label: "Pause Companion", enabled: !settings.paused, click: () => setPaused(true) },
      { label: "Resume Companion", enabled: settings.paused, click: () => setPaused(false) },
      { type: "separator" },
      {
        label: "Click-through mode",
        type: "checkbox",
        checked: settings.clickThrough,
        click: (item) => setClickThrough(item.checked)
      },
      { type: "separator" },
      { label: "Quit DeskMate", click: quitApp }
    ])
  );
}

function createTray() {
  tray = new Tray(trayIcon());
  tray.setToolTip("DeskMate");
  tray.on("double-click", createSettingsWindow);
  if (process.platform !== "darwin") tray.on("click", createSettingsWindow); // single click opens DeskMate on Windows/Linux
  rebuildTrayMenu();
}

/* ----------------------------- characters ----------------------------- */

type CharacterInfo = {
  id: string;
  name: string;
  creator: string | null;
  license: string | null;
  vrmVersion: string;
  fileSize: number;
  originalName: string;
  createdAt: string;
  updatedAt: string;
  metadata: CharacterRecord["metadata"];
  missing: boolean;
  url: string;
  thumbnailUrl: string | null;
};
type ImportResult =
  | { status: "ok"; character: CharacterInfo }
  | { status: "canceled" }
  | { status: "error"; message: string };

// The renderer never sees file system paths, only ids and deskmate-vrm:// URLs.
function toInfo(record: CharacterRecord): CharacterInfo {
  return {
    id: record.id,
    name: record.name,
    creator: record.creator,
    license: record.license,
    vrmVersion: record.vrmVersion,
    fileSize: record.fileSize,
    originalName: record.originalName,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    metadata: record.metadata,
    missing: !library.hasModelFile(record),
    url: `${VRM_SCHEME}://${record.id}/model`,
    thumbnailUrl: record.thumbnailPath
      ? `${VRM_SCHEME}://${record.id}/thumbnail?v=${encodeURIComponent(record.updatedAt)}`
      : null
  };
}

function listCharacters() {
  return { activeId: library.getActiveId(), characters: library.list().map(toInfo) };
}

function broadcastCharacters() {
  for (const win of [settingsWindow, overlay]) {
    if (win && !win.isDestroyed()) win.webContents.send("characters:changed");
  }
}

function registerVrmProtocol() {
  protocol.handle(VRM_SCHEME, async (request) => {
    try {
      const url = new URL(request.url);
      const record = library.get(url.hostname);
      if (!record) return new Response("Not found", { status: 404 });
      const isModel = url.pathname === "/model";
      const isThumb = url.pathname === "/thumbnail";
      const target = isModel ? record.filePath : isThumb ? record.thumbnailPath : null;
      if (!target || !existsSync(target)) return new Response("Not found", { status: 404 });
      const upstream = await net.fetch(pathToFileURL(target).toString());
      return new Response(upstream.body, {
        status: upstream.status,
        headers: {
          "content-type": isModel ? "model/gltf-binary" : "image/png",
          "access-control-allow-origin": "*"
        }
      });
    } catch (error) {
      console.error("Character protocol error:", error);
      return new Response("Internal error", { status: 500 });
    }
  });
}

/** Reads only the GLB header + JSON chunk of a file, never the whole (possibly 100 MB+) model. */
async function inspectFile(path: string, size: number) {
  const handle = await open(path, "r");
  try {
    const head = Buffer.alloc(GLB_HEADER_BYTES);
    const { bytesRead } = await handle.read(head, 0, GLB_HEADER_BYTES, 0);
    const header = readGlbHeader(head.subarray(0, bytesRead));
    if (!header.ok) return header;
    if (header.declaredLength !== size) {
      return { ok: false as const, error: "File is corrupt or truncated (size does not match its header)." };
    }
    const total = GLB_HEADER_BYTES + header.jsonLength;
    if (total > size) return { ok: false as const, error: "File is truncated: the model description is incomplete." };
    const prefix = Buffer.alloc(total);
    const read = await handle.read(prefix, 0, total, 0);
    return parseVrmBuffer(prefix.subarray(0, read.bytesRead));
  } finally {
    await handle.close();
  }
}

async function importFromPath(sourcePath: string): Promise<ImportResult> {
  if (extname(sourcePath).toLowerCase() !== ".vrm") {
    return { status: "error", message: "Please choose a .vrm file." };
  }
  let size: number;
  try {
    const info = await stat(sourcePath);
    if (!info.isFile()) return { status: "error", message: "That path is not a file." };
    size = info.size;
  } catch {
    return { status: "error", message: "The file could not be read." };
  }
  if (size < MIN_VRM_BYTES) return { status: "error", message: "File is too small to be a VRM model." };
  if (size > MAX_VRM_BYTES) {
    return { status: "error", message: `File is larger than the ${MAX_VRM_BYTES / 1024 / 1024} MB limit.` };
  }

  let result;
  try {
    result = await inspectFile(sourcePath, size);
  } catch {
    return { status: "error", message: "The file could not be read." };
  }
  if (!result.ok) return { status: "error", message: result.error };

  const id = randomUUID();
  try {
    await copyFile(sourcePath, library.modelPathFor(id), fsConstants.COPYFILE_EXCL);
  } catch {
    return { status: "error", message: "Could not copy the model into DeskMate's library." };
  }
  const { metadata } = result;
  const originalName = basename(sourcePath);
  const now = new Date().toISOString();
  const record: CharacterRecord = {
    id,
    name: sanitizeName(metadata.title) ?? sanitizeName(originalName.replace(/\.vrm$/i, "")) ?? "Imported character",
    filePath: library.modelPathFor(id),
    thumbnailPath: null,
    creator: metadata.author,
    license: metadata.license,
    vrmVersion: metadata.vrmVersion,
    originalName,
    fileSize: size,
    createdAt: now,
    updatedAt: now,
    metadata
  };
  try {
    library.add(record);
  } catch (error) {
    try { rmSync(library.modelPathFor(id), { force: true }); } catch { /* best effort */ }
    logLine("error", `Could not save the library index: ${String(error)}`);
    return { status: "error", message: "Could not save the character library. Check that there is free disk space." };
  }
  broadcastCharacters();
  return { status: "ok", character: toInfo(record) };
}

async function importCharacter(): Promise<ImportResult> {
  const options = {
    title: "Import a VRM character",
    properties: ["openFile" as const],
    filters: [{ name: "VRM model", extensions: ["vrm"] }]
  };
  const parent = settingsWindow && !settingsWindow.isDestroyed() ? settingsWindow : null;
  const chosen = parent ? await dialog.showOpenDialog(parent, options) : await dialog.showOpenDialog(options);
  if (chosen.canceled || chosen.filePaths.length === 0) return { status: "canceled" };
  return importFromPath(chosen.filePaths[0]);
}

/* ----------------------------- IPC ----------------------------- */

const registeredChannels: string[] = [];

function isTrusted(event: IpcMainInvokeEvent, roles: Role[]): boolean {
  if (event.senderFrame && event.senderFrame !== event.sender.mainFrame) return false;
  const windows: Record<Role, BrowserWindow | null> = { settings: settingsWindow, overlay };
  return roles.some((role) => {
    const win = windows[role];
    return Boolean(win && !win.isDestroyed() && win.webContents.id === event.sender.id);
  });
}

function handle(channel: string, roles: Role[], fn: (payload: unknown) => unknown) {
  registeredChannels.push(channel);
  ipcMain.handle(channel, (event, payload: unknown) => {
    if (!isTrusted(event, roles)) throw new Error(`Rejected IPC call on ${channel}: untrusted sender`);
    return fn(payload);
  });
}

function registerIpc() {
  handle("app:get-state", ["settings", "overlay"], () => snapshot());
  handle("app:show-settings", ["settings"], () => { createSettingsWindow(); return true; });
  handle("app:hide-settings", ["settings"], () => { settingsWindow?.hide(); return true; });
  handle("companion:show", ["settings"], () => { showOverlay(); return true; });
  handle("companion:hide", ["settings"], () => { hideOverlay(); return true; });
  handle("companion:set-paused", ["settings"], (value) => {
    if (typeof value !== "boolean") throw new Error("Invalid paused value");
    setPaused(value);
    return true;
  });
  handle("companion:set-click-through", ["settings"], (value) => {
    if (typeof value !== "boolean") throw new Error("Invalid click-through value");
    setClickThrough(value);
    return true;
  });
  handle("companion:set-position", ["overlay"], (delta) => {
    if (!overlay || overlay.isDestroyed() || typeof delta !== "object" || delta === null) return false;
    const { dx, dy, strict } = delta as { dx?: unknown; dy?: unknown; strict?: unknown };
    if (typeof dx !== "number" || typeof dy !== "number" || !Number.isFinite(dx) || !Number.isFinite(dy)) return false;
    if (Math.abs(dx) > MAX_DRAG_STEP || Math.abs(dy) > MAX_DRAG_STEP) return false;
    const bounds = overlay.getBounds();
    const area = screen.getDisplayMatching(bounds).workArea;
    // Manual dragging may hang a little over an edge; automatic movement (following) always stays fully on screen.
    const next = strict === true
      ? keepInside({ x: bounds.x + dx, y: bounds.y + dy, ...overlaySize() }, [area])
      : clampPosition({ x: bounds.x + dx, y: bounds.y + dy }, overlaySize(), area);
    // setBounds with a fixed size avoids window-size drift when crossing monitors with different DPI.
    overlay.setBounds({ ...next, ...overlaySize() });
    settings.position = next; // 'moved' is not emitted on every platform, so persist here as well.
    scheduleSave();
    // Report how far it actually moved, so callers (roaming) can tell when they hit a screen edge.
    return { dx: next.x - bounds.x, dy: next.y - bounds.y };
  });
  handle("companion:set-scale", ["settings", "overlay"], (value) => {
    if (typeof value !== "number" || !Number.isFinite(value)) throw new Error("Invalid scale value");
    setScale(value);
    return true;
  });
  handle("companion:set-appearance", ["settings"], (patch) => {
    updateSettings({ appearance: mergeAppearance(settings.appearance, patch) });
    return true;
  });
  handle("companion:set-render-style", ["settings"], (value) => {
    if (value !== "2d" && value !== "3d") throw new Error("Invalid render style");
    updateSettings({ renderStyle: value });
    return true;
  });
  handle("companion:set-cursor", ["settings"], (payload) => {
    const { awareness, follow } = (payload ?? {}) as { awareness?: unknown; follow?: unknown };
    const patch: Partial<AppSettings> = {};
    if (typeof awareness === "boolean") patch.cursorAwareness = awareness;
    if (typeof follow === "boolean") patch.cursorFollow = follow;
    if (Object.keys(patch).length === 0) throw new Error("Invalid cursor options");
    updateSettings(patch);
    return true;
  });
  handle("companion:set-pixel-detail", ["settings"], (value) => {
    if (!isPixelDetail(value)) throw new Error("Invalid pixel detail");
    updateSettings({ pixelDetail: value });
    return true;
  });
  handle("companion:get-floor-gap", ["overlay"], () => {
    if (!overlay || overlay.isDestroyed()) return { gap: 0 };
    const bounds = overlay.getBounds();
    const area = screen.getDisplayMatching(bounds).workArea;
    // Distance from the window's bottom edge down to the floor (the bottom of the usable screen area).
    return { gap: Math.max(0, Math.round(area.y + area.height - (bounds.y + bounds.height))) };
  });
  handle("companion:set-personality", ["settings"], (patch) => {
    updateSettings({ personality: mergePersonality(settings.personality, patch) });
    return true;
  });
  handle("companion:set-options", ["settings"], (payload) => {
    const { roam, stayOnFloor, fpsLimit, lowPerformance, reducedMotion } = (payload ?? {}) as Record<string, unknown>;
    const patch: Partial<AppSettings> = {};
    if (typeof roam === "boolean") patch.roam = roam;
    if (typeof stayOnFloor === "boolean") patch.stayOnFloor = stayOnFloor;
    if (fpsLimit === 30 || fpsLimit === 60) patch.fpsLimit = fpsLimit;
    if (typeof lowPerformance === "boolean") patch.lowPerformance = lowPerformance;
    if (typeof reducedMotion === "boolean") patch.reducedMotion = reducedMotion;
    if (Object.keys(patch).length === 0) throw new Error("Invalid options");
    updateSettings(patch);
    return true;
  });
  handle("app:bring-companion", ["settings"], () => { bringCompanionHere(); return true; });
  handle("app:open-logs", ["settings"], async () => {
    const dir = dirname(logFile());
    mkdirSync(dir, { recursive: true });
    return (await shell.openPath(dir)) === "";
  });
  handle("diagnostics:log", ["settings", "overlay"], (payload) => {
    const { level, message } = (payload ?? {}) as { level?: unknown; message?: unknown };
    if (typeof message !== "string" || (level !== "info" && level !== "warn" && level !== "error")) return false;
    const now = Date.now();
    if (now - logBudget.windowStart > 60_000) { logBudget.windowStart = now; logBudget.count = 0; }
    if (++logBudget.count > 60) return false; // a runaway renderer must not flood the disk
    logLine(level, `[renderer] ${message.slice(0, 1500)}`);
    return true;
  });
  handle("companion:set-autonomous", ["settings"], (value) => {
    if (typeof value !== "boolean") throw new Error("Invalid autonomous value");
    updateSettings({ autonomous: value });
    return true;
  });
  handle("companion:play-animation", ["settings"], (name) => playAnimation(typeof name === "string" ? name : ""));
  handle("companion:animation-ack", ["overlay"], (payload) => {
    const { id, ok } = (payload ?? {}) as { id?: unknown; ok?: unknown };
    if (typeof id !== "number") return false;
    const resolve = pendingAcks.get(id);
    if (resolve) {
      pendingAcks.delete(id);
      resolve(ok === true);
    }
    return true;
  });
  handle("app:set-general", ["settings"], (payload) => {
    const { launchAtLogin, showSettingsOnLaunch } = (payload ?? {}) as Record<string, unknown>;
    const patch: Partial<AppSettings> = {};
    if (typeof launchAtLogin === "boolean") {
      if (launchAtLogin && !canLaunchAtLogin()) {
        throw new Error("Launch at login is only available in the installed app on Windows and macOS.");
      }
      patch.launchAtLogin = launchAtLogin;
    }
    if (typeof showSettingsOnLaunch === "boolean") patch.showSettingsOnLaunch = showSettingsOnLaunch;
    if (Object.keys(patch).length === 0) throw new Error("Invalid general options");
    updateSettings(patch);
    return true;
  });
  handle("app:complete-onboarding", ["settings"], (done) => {
    if (typeof done !== "boolean") throw new Error("Invalid onboarding value");
    updateSettings({ onboardingDone: done });
    return true;
  });
  handle("app:reset-settings", ["settings"], () => { resetSettings(true); return true; });
  handle("app:clear-data", ["settings"], () => { clearAllData(); return true; });
  handle("companion:get-preferences", ["overlay"], () => ({
    paused: settings.paused,
    scale: settings.scale,
    appearance: settings.appearance,
    autonomous: settings.autonomous,
    renderStyle: settings.renderStyle,
    pixelDetail: settings.pixelDetail,
    personality: settings.personality,
    roam: settings.roam,
    stayOnFloor: settings.stayOnFloor,
    fpsLimit: settings.fpsLimit,
    lowPerformance: settings.lowPerformance,
    reducedMotion: settings.reducedMotion,
    cursorAwareness: settings.cursorAwareness,
    cursorFollow: settings.cursorFollow
  }));
  handle("characters:list", ["settings", "overlay"], () => listCharacters());
  registeredChannels.push("characters:import");
  ipcMain.handle("characters:import", async (event) => {
    if (!isTrusted(event, ["settings"])) throw new Error("Rejected IPC call on characters:import: untrusted sender");
    return importCharacter();
  });
  handle("characters:rename", ["settings"], (payload) => {
    const { id, name } = (payload ?? {}) as { id?: unknown; name?: unknown };
    if (typeof id !== "string" || typeof name !== "string") throw new Error("Invalid rename request");
    const updated = library.rename(id, name);
    if (!updated) throw new Error("Could not rename: check the name and try again.");
    broadcastCharacters();
    return true;
  });
  handle("characters:remove", ["settings"], (id) => {
    if (typeof id !== "string") throw new Error("Invalid character id");
    const removed = library.remove(id);
    if (removed) broadcastCharacters();
    return removed;
  });
  handle("characters:set-active", ["settings"], (id) => {
    if (id !== null && typeof id !== "string") throw new Error("Invalid character id");
    library.setActive(id);
    broadcastCharacters();
    return true;
  });
  handle("characters:set-thumbnail", ["settings"], (payload) => {
    const { id, dataUrl } = (payload ?? {}) as { id?: unknown; dataUrl?: unknown };
    if (typeof id !== "string" || typeof dataUrl !== "string") return false;
    if (dataUrl.length > MAX_THUMBNAIL_CHARS || !/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(dataUrl)) return false;
    const bytes = Buffer.from(dataUrl.slice("data:image/png;base64,".length), "base64");
    const isPng = bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
    if (!isPng) return false;
    const saved = library.setThumbnail(id, bytes);
    if (saved) broadcastCharacters();
    return saved;
  });
  handle("app:quit", ["settings"], () => { quitApp(); return true; });
}

/* ----------------------------- lifecycle ----------------------------- */

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => createSettingsWindow());

  app.whenReady().then(() => {
    session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
    session.defaultSession.setPermissionCheckHandler(() => false);

    loadSettings();
    library = new CharacterLibrary(join(app.getPath("userData"), "library"));
    library.load();
    registerVrmProtocol();
    registerIpc();
    createOverlay();
    logLine("info", `DeskMate ${app.getVersion()} on ${process.platform}/${process.arch}, Electron ${process.versions.electron}; displays=${screen.getAllDisplays().length}; style=${settings.renderStyle}; scale=${settings.scale}; overlay=${JSON.stringify(overlay?.getBounds() ?? null)}`);
    createTray();
    // When started by "launch at login" (--hidden), stay quiet: just the companion and the tray icon.
    const startHidden = process.argv.includes("--hidden");
    if (!startHidden && (!settings.onboardingDone || settings.showSettingsOnLaunch)) createSettingsWindow();

    screen.on("display-removed", keepOverlayReachable);
    screen.on("display-metrics-changed", keepOverlayReachable);

    app.on("activate", () => createSettingsWindow());
  });

  app.on("before-quit", () => {
    quitting = true;
  });
  app.on("window-all-closed", () => {
    // Keep the app alive while the tray companion is running.
  });
  process.on("unhandledRejection", (reason) => logLine("error", `Unhandled rejection in main: ${String(reason)}`));
  app.on("will-quit", () => {
    persistNow();
    for (const channel of registeredChannels) ipcMain.removeHandler(channel);
    if (cursorTimer) clearInterval(cursorTimer);
    cursorTimer = null;
    tray?.destroy();
    tray = null;
  });
}
