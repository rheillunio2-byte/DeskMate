"use strict";
const electron = require("electron");
const node_path = require("node:path");
const node_fs = require("node:fs");
const promises = require("node:fs/promises");
const node_crypto = require("node:crypto");
const node_url = require("node:url");
function clampPosition(position, size, area, minVisible = 80) {
  const minX = area.x - size.width + minVisible;
  const maxX = area.x + area.width - minVisible;
  const minY = area.y - size.height + minVisible;
  const maxY = area.y + area.height - minVisible;
  return {
    x: Math.round(Math.min(maxX, Math.max(minX, position.x))),
    y: Math.round(Math.min(maxY, Math.max(minY, position.y)))
  };
}
function overlapSize(a, b) {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return { w, h };
}
const clampInto = (value, min, max) => max < min ? min : Math.min(max, Math.max(min, value));
function keepInside(rect, areas) {
  if (areas.length === 0) return { x: Math.round(rect.x), y: Math.round(rect.y) };
  let best = areas[0];
  let bestScore = -1;
  for (const area of areas) {
    const { w, h } = overlapSize(rect, area);
    const score = Math.max(0, w) * Math.max(0, h);
    if (score > bestScore) {
      best = area;
      bestScore = score;
    }
  }
  return {
    x: Math.round(clampInto(rect.x, best.x, best.x + best.width - rect.width)),
    y: Math.round(clampInto(rect.y, best.y, best.y + best.height - rect.height))
  };
}
const CHARACTERS = ["girl", "boy", "cat", "dog"];
const RENDER_STYLES = ["3d", "2d"];
const ACCESSORIES = ["none", "cat-ears", "headphones", "glasses", "beret", "bow"];
const defaultAppearance = {
  character: "girl",
  skin: "#ffe1d3",
  hair: "#4b3f80",
  eyes: "#7f6fe0",
  outfit: "#a99aff",
  skirt: "#5d50ae",
  accent: "#ff9fc0",
  hairStyle: "fringe",
  accessory: "none",
  ahoge: true
};
const SKIN_TONES = ["#ffe1d3", "#f7cfb8", "#e8b896", "#c68e6a", "#8d5a3c"];
const isAnimal = (character) => character === "cat" || character === "dog";
function supportedHairStyles(character) {
  if (isAnimal(character)) return [];
  if (character === "boy") return ["fringe", "short", "spiky", "long", "ponytail"];
  return ["fringe", "twin-tails", "long", "ponytail", "short"];
}
function supportedAccessories(character) {
  return isAnimal(character) ? ["none", "glasses", "beret", "bow"] : ACCESSORIES;
}
const CHARACTER_STARTERS = {
  girl: { hair: "#4b3f80", eyes: "#7f6fe0", outfit: "#a99aff", skirt: "#5d50ae", accent: "#ff9fc0", hairStyle: "fringe", ahoge: true },
  boy: { hair: "#2b3a5c", eyes: "#4f9ae0", outfit: "#6fa8ff", skirt: "#34436b", accent: "#ffd166", hairStyle: "short", ahoge: false },
  cat: { skin: "#f4a259", hair: "#b9651f", eyes: "#4fb286", outfit: "#a99aff", skirt: "#5d50ae", accent: "#ff9fc0" },
  dog: { skin: "#e6c18f", hair: "#8a5a2b", eyes: "#3a2a1a", outfit: "#e0603a", skirt: "#5d50ae", accent: "#ffe27a" }
};
const HEX = /^#[0-9a-fA-F]{6}$/;
const isRecord$2 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
const color = (v, fallback) => typeof v === "string" && HEX.test(v) ? v.toLowerCase() : fallback;
const choice = (v, allowed, fallback) => typeof v === "string" && allowed.includes(v) ? v : fallback;
function normalizeAppearance(input) {
  const s = isRecord$2(input) ? input : {};
  const d = defaultAppearance;
  const character = choice(s.character, CHARACTERS, d.character);
  const hairStyle = choice(s.hairStyle, supportedHairStyles(character), d.hairStyle);
  const accessory = choice(s.accessory, supportedAccessories(character), "none");
  return {
    character,
    skin: color(s.skin, d.skin),
    hair: color(s.hair, d.hair),
    eyes: color(s.eyes, d.eyes),
    outfit: color(s.outfit, d.outfit),
    skirt: color(s.skirt, d.skirt),
    accent: color(s.accent, d.accent),
    hairStyle: isAnimal(character) ? d.hairStyle : hairStyle,
    accessory,
    ahoge: typeof s.ahoge === "boolean" ? s.ahoge : d.ahoge
  };
}
function mergeAppearance(base, patch) {
  const p = isRecord$2(patch) ? patch : {};
  if (typeof p.character === "string" && p.character !== base.character && CHARACTERS.includes(p.character)) {
    const { character: _ignored, ...rest } = p;
    return normalizeAppearance({ ...withCharacter(base, p.character), ...rest });
  }
  return normalizeAppearance({ ...base, ...p });
}
function withCharacter(base, character) {
  const humanSkin = SKIN_TONES.includes(base.skin) ? base.skin : defaultAppearance.skin;
  return normalizeAppearance({
    ...base,
    ...CHARACTER_STARTERS[character],
    ...isAnimal(character) ? {} : { skin: humanSkin },
    character
  });
}
const PIXEL_DETAILS = ["fine", "medium", "chunky"];
function isPixelDetail(value) {
  return typeof value === "string" && PIXEL_DETAILS.includes(value);
}
const PERSONALITY_IDS = ["playful", "calm", "mischievous", "curious", "shy", "custom"];
const defaultCustomTraits = { playfulness: 0.5, activity: 0.5, curiosity: 0.5, sociability: 0.5, energy: 0.5 };
const defaultPersonality = { id: "playful", custom: defaultCustomTraits };
const isRecord$1 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
const clamp01 = (v, fallback) => typeof v === "number" && Number.isFinite(v) ? Math.min(1, Math.max(0, Math.round(v * 100) / 100)) : fallback;
function normalizeTraits(input, base = defaultCustomTraits) {
  const s = isRecord$1(input) ? input : {};
  return {
    playfulness: clamp01(s.playfulness, base.playfulness),
    activity: clamp01(s.activity, base.activity),
    curiosity: clamp01(s.curiosity, base.curiosity),
    sociability: clamp01(s.sociability, base.sociability),
    energy: clamp01(s.energy, base.energy)
  };
}
function normalizePersonality(input) {
  const s = isRecord$1(input) ? input : {};
  const id = PERSONALITY_IDS.includes(s.id) ? s.id : defaultPersonality.id;
  return { id, custom: normalizeTraits(s.custom) };
}
function mergePersonality(base, patch) {
  const p = isRecord$1(patch) ? patch : {};
  return normalizePersonality({
    id: p.id ?? base.id,
    custom: normalizeTraits(p.custom, base.custom)
  });
}
const SCALE_MIN = 0.4;
const SCALE_MAX = 2;
const defaultSettings = {
  companionVisible: true,
  paused: false,
  clickThrough: false,
  scale: 1,
  position: null,
  appearance: defaultAppearance,
  autonomous: true,
  renderStyle: "3d",
  pixelDetail: "medium",
  personality: defaultPersonality,
  roam: true,
  stayOnFloor: true,
  fpsLimit: 30,
  lowPerformance: false,
  reducedMotion: false,
  cursorAwareness: true,
  cursorFollow: true,
  onboardingDone: false,
  launchAtLogin: false,
  showSettingsOnLaunch: true
};
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function clampScale(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) return defaultSettings.scale;
  return Math.round(Math.min(SCALE_MAX, Math.max(SCALE_MIN, value)) * 100) / 100;
}
function normalizePosition(value) {
  if (!isRecord(value)) return null;
  const { x, y } = value;
  if (typeof x !== "number" || typeof y !== "number") return null;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return { x: Math.round(x), y: Math.round(y) };
}
function normalizeSettings(input) {
  const source = isRecord(input) ? input : {};
  return {
    companionVisible: typeof source.companionVisible === "boolean" ? source.companionVisible : defaultSettings.companionVisible,
    paused: typeof source.paused === "boolean" ? source.paused : defaultSettings.paused,
    clickThrough: typeof source.clickThrough === "boolean" ? source.clickThrough : defaultSettings.clickThrough,
    scale: clampScale(source.scale),
    position: normalizePosition(source.position),
    appearance: normalizeAppearance(source.appearance),
    autonomous: typeof source.autonomous === "boolean" ? source.autonomous : defaultSettings.autonomous,
    renderStyle: RENDER_STYLES.includes(source.renderStyle) ? source.renderStyle : defaultSettings.renderStyle,
    pixelDetail: isPixelDetail(source.pixelDetail) ? source.pixelDetail : defaultSettings.pixelDetail,
    personality: normalizePersonality(source.personality),
    roam: typeof source.roam === "boolean" ? source.roam : defaultSettings.roam,
    stayOnFloor: typeof source.stayOnFloor === "boolean" ? source.stayOnFloor : defaultSettings.stayOnFloor,
    fpsLimit: source.fpsLimit === 60 ? 60 : 30,
    lowPerformance: typeof source.lowPerformance === "boolean" ? source.lowPerformance : defaultSettings.lowPerformance,
    reducedMotion: typeof source.reducedMotion === "boolean" ? source.reducedMotion : defaultSettings.reducedMotion,
    cursorAwareness: typeof source.cursorAwareness === "boolean" ? source.cursorAwareness : defaultSettings.cursorAwareness,
    cursorFollow: typeof source.cursorFollow === "boolean" ? source.cursorFollow : defaultSettings.cursorFollow,
    onboardingDone: typeof source.onboardingDone === "boolean" ? source.onboardingDone : defaultSettings.onboardingDone,
    launchAtLogin: typeof source.launchAtLogin === "boolean" ? source.launchAtLogin : defaultSettings.launchAtLogin,
    showSettingsOnLaunch: typeof source.showSettingsOnLaunch === "boolean" ? source.showSettingsOnLaunch : defaultSettings.showSettingsOnLaunch
  };
}
const MANUAL_ANIMATIONS = ["wave", "jump", "stretch", "sit", "sleep", "look", "startled", "shy", "walk", "follow"];
function isManualAnimation(value) {
  return typeof value === "string" && MANUAL_ANIMATIONS.includes(value);
}
const MAX_NAME_LENGTH = 60;
const ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const rec$1 = (v) => typeof v === "object" && v !== null && !Array.isArray(v) ? v : null;
const strOrNull = (v, max = 300) => typeof v === "string" && v.trim() ? v.slice(0, max) : null;
const strList = (v, maxItems = 200) => Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, maxItems).map((x) => x.slice(0, 80)) : [];
function sanitizeName(input) {
  if (typeof input !== "string") return null;
  const cleaned = input.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  if (cleaned.length === 0) return null;
  return cleaned.slice(0, MAX_NAME_LENGTH);
}
function sanitizeMetadata(raw) {
  const m = rec$1(raw);
  if (!m) return null;
  const version = m.vrmVersion === "1.0" ? "1.0" : m.vrmVersion === "0.x" ? "0.x" : null;
  if (!version) return null;
  return {
    vrmVersion: version,
    title: strOrNull(m.title),
    author: strOrNull(m.author),
    version: strOrNull(m.version, 50),
    license: strOrNull(m.license),
    contact: strOrNull(m.contact),
    copyright: strOrNull(m.copyright),
    humanoidBones: strList(m.humanoidBones),
    missingRequiredBones: strList(m.missingRequiredBones),
    expressions: strList(m.expressions),
    hasSpringBones: m.hasSpringBones === true,
    hasLookAt: m.hasLookAt === true,
    warnings: strList(m.warnings, 20)
  };
}
class CharacterLibrary {
  constructor(rootDir) {
    this.rootDir = rootDir;
  }
  records = [];
  activeId = null;
  get modelsDir() {
    return node_path.join(this.rootDir, "models");
  }
  get thumbnailsDir() {
    return node_path.join(this.rootDir, "thumbnails");
  }
  get indexPath() {
    return node_path.join(this.rootDir, "characters.json");
  }
  modelPathFor(id) {
    return node_path.join(this.modelsDir, `${id}.vrm`);
  }
  thumbnailPathFor(id) {
    return node_path.join(this.thumbnailsDir, `${id}.png`);
  }
  /** Loads the index, recovering from a missing or corrupted file. Never throws. */
  load() {
    node_fs.mkdirSync(this.modelsDir, { recursive: true });
    node_fs.mkdirSync(this.thumbnailsDir, { recursive: true });
    this.records = [];
    this.activeId = null;
    let raw;
    try {
      raw = node_fs.readFileSync(this.indexPath, "utf8");
    } catch {
      return;
    }
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      try {
        node_fs.renameSync(this.indexPath, `${this.indexPath}.corrupt`);
      } catch {
      }
      return;
    }
    const root = rec$1(parsed);
    const list = Array.isArray(root?.characters) ? root.characters : [];
    const seen = /* @__PURE__ */ new Set();
    for (const item of list) {
      const record = this.normalizeRecord(item);
      if (record && !seen.has(record.id)) {
        seen.add(record.id);
        this.records.push(record);
      }
    }
    const active = typeof root?.activeId === "string" ? root.activeId : null;
    this.activeId = active && seen.has(active) ? active : null;
  }
  normalizeRecord(raw) {
    const r = rec$1(raw);
    if (!r || typeof r.id !== "string" || !ID_PATTERN.test(r.id)) return null;
    const name = sanitizeName(r.name);
    const metadata = sanitizeMetadata(r.metadata);
    if (!name || !metadata) return null;
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const thumbnail = this.thumbnailPathFor(r.id);
    return {
      id: r.id,
      name,
      filePath: this.modelPathFor(r.id),
      thumbnailPath: r.thumbnailPath ? thumbnail : null,
      creator: strOrNull(r.creator, 150),
      license: strOrNull(r.license),
      vrmVersion: metadata.vrmVersion,
      originalName: strOrNull(r.originalName, 200) ?? `${name}.vrm`,
      fileSize: typeof r.fileSize === "number" && Number.isFinite(r.fileSize) && r.fileSize >= 0 ? r.fileSize : 0,
      createdAt: strOrNull(r.createdAt, 40) ?? now,
      updatedAt: strOrNull(r.updatedAt, 40) ?? now,
      metadata
    };
  }
  persist() {
    const tmp = `${this.indexPath}.tmp`;
    node_fs.writeFileSync(tmp, JSON.stringify({ version: 1, activeId: this.activeId, characters: this.records }, null, 2), "utf8");
    node_fs.renameSync(tmp, this.indexPath);
  }
  list() {
    return [...this.records];
  }
  getActiveId() {
    return this.activeId;
  }
  get(id) {
    return this.records.find((r) => r.id === id);
  }
  hasModelFile(record) {
    return node_fs.existsSync(record.filePath);
  }
  add(record) {
    this.records.push(record);
    this.persist();
  }
  rename(id, name) {
    const record = this.get(id);
    const clean = sanitizeName(name);
    if (!record || !clean) return null;
    record.name = clean;
    record.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    this.persist();
    return record;
  }
  setActive(id) {
    if (id !== null && !this.get(id)) throw new Error("Unknown character.");
    this.activeId = id;
    this.persist();
  }
  setThumbnail(id, png) {
    const record = this.get(id);
    if (!record) return false;
    node_fs.writeFileSync(record.thumbnailPath ?? this.thumbnailPathFor(id), png);
    record.thumbnailPath = this.thumbnailPathFor(id);
    record.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    this.persist();
    return true;
  }
  /** Removes the record and deletes its copied files (only ever inside the library folders). */
  remove(id) {
    const record = this.get(id);
    if (!record) return false;
    this.records = this.records.filter((r) => r.id !== id);
    if (this.activeId === id) this.activeId = null;
    this.persist();
    for (const [file, dir] of [[record.filePath, this.modelsDir], [this.thumbnailPathFor(id), this.thumbnailsDir]]) {
      const full = node_path.resolve(file);
      if (full.startsWith(node_path.resolve(dir) + node_path.sep)) {
        try {
          node_fs.rmSync(full, { force: true });
        } catch {
        }
      }
    }
    return true;
  }
}
const GLB_HEADER_BYTES = 20;
const MAX_JSON_CHUNK_BYTES = 32 * 1024 * 1024;
const REQUIRED_BONES = [
  "hips",
  "spine",
  "head",
  "leftUpperLeg",
  "leftLowerLeg",
  "leftFoot",
  "rightUpperLeg",
  "rightLowerLeg",
  "rightFoot",
  "leftUpperArm",
  "leftLowerArm",
  "leftHand",
  "rightUpperArm",
  "rightLowerArm",
  "rightHand"
];
const GLB_MAGIC = 1179937895;
const JSON_CHUNK = 1313821514;
const rec = (v) => typeof v === "object" && v !== null && !Array.isArray(v) ? v : null;
const text = (v, max = 300) => {
  if (typeof v !== "string") return null;
  const cleaned = v.replace(/[\u0000-\u001f\u007f]/g, " ").trim();
  return cleaned.length > 0 ? cleaned.slice(0, max) : null;
};
function readGlbHeader(buffer) {
  if (buffer.byteLength < GLB_HEADER_BYTES) return { ok: false, error: "File is too small to be a VRM model." };
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  if (view.getUint32(0, true) !== GLB_MAGIC) return { ok: false, error: "Not a VRM/GLB file (missing glTF header)." };
  const version = view.getUint32(4, true);
  if (version !== 2) return { ok: false, error: `Unsupported glTF container version ${version}.` };
  const declaredLength = view.getUint32(8, true);
  const jsonLength = view.getUint32(12, true);
  if (view.getUint32(16, true) !== JSON_CHUNK) return { ok: false, error: "Corrupt file: first chunk is not JSON." };
  if (jsonLength === 0 || jsonLength > MAX_JSON_CHUNK_BYTES) return { ok: false, error: "Corrupt file: model description has an invalid size." };
  return { ok: true, jsonLength, declaredLength };
}
function parseVrmBuffer(buffer) {
  const header = readGlbHeader(buffer);
  if (!header.ok) return header;
  if (buffer.byteLength < GLB_HEADER_BYTES + header.jsonLength) {
    return { ok: false, error: "File is truncated: the model description is incomplete." };
  }
  let json;
  try {
    json = JSON.parse(new TextDecoder("utf-8").decode(buffer.subarray(GLB_HEADER_BYTES, GLB_HEADER_BYTES + header.jsonLength)));
  } catch {
    return { ok: false, error: "Corrupt file: model description is not valid JSON." };
  }
  return parseVrmJson(json);
}
function parseVrmJson(json) {
  const root = rec(json);
  const extensions = rec(root?.extensions);
  if (!root || !extensions) return { ok: false, error: "This is a glTF file, but not a VRM model (no VRM data found)." };
  const v1 = rec(extensions.VRMC_vrm);
  const v0 = rec(extensions.VRM);
  if (v1) return parseVrm1(extensions, v1);
  if (v0) return parseVrm0(v0);
  if (extensions.VRMC_vrm_animation) {
    return { ok: false, error: "This is a VRM animation file, not a character model." };
  }
  return { ok: false, error: "This is a glTF file, but not a VRM model (no VRM data found)." };
}
function finish(base) {
  const { bones, ...rest } = base;
  const humanoidBones = [...bones].sort();
  const missingRequiredBones = REQUIRED_BONES.filter((b) => !bones.has(b));
  const warnings = [];
  if (missingRequiredBones.length > 0) warnings.push(`Missing required humanoid bones: ${missingRequiredBones.join(", ")}.`);
  if (!rest.expressions.some((e) => e.toLowerCase() === "blink")) warnings.push("No blink expression: blinking will be skipped.");
  if (!rest.hasLookAt) warnings.push("No look-at data: eyes will not follow targets.");
  return { ...rest, humanoidBones, missingRequiredBones, warnings };
}
function parseVrm1(extensions, v1) {
  const meta = rec(v1.meta);
  const authors = Array.isArray(meta?.authors) ? meta.authors.map((a) => text(a, 100)).filter((a) => a !== null).slice(0, 5) : [];
  const bones = /* @__PURE__ */ new Set();
  const human = rec(rec(v1.humanoid)?.humanBones);
  if (human) {
    for (const [name, value] of Object.entries(human)) {
      if (typeof rec(value)?.node === "number") bones.add(name);
    }
  }
  const expressions = rec(v1.expressions);
  const names = [
    ...Object.keys(rec(expressions?.preset) ?? {}),
    ...Object.keys(rec(expressions?.custom) ?? {})
  ];
  const springs = rec(extensions.VRMC_springBone)?.springs;
  return {
    ok: true,
    metadata: finish({
      vrmVersion: "1.0",
      title: text(meta?.name),
      author: authors.length > 0 ? authors.join(", ") : null,
      version: text(meta?.version, 50),
      license: text(meta?.licenseUrl, 300),
      contact: text(meta?.contactInformation),
      copyright: text(meta?.copyrightInformation),
      bones,
      expressions: names,
      hasSpringBones: Array.isArray(springs) && springs.length > 0,
      hasLookAt: rec(v1.lookAt) !== null
    })
  };
}
function parseVrm0(v0) {
  const meta = rec(v0.meta);
  const bones = /* @__PURE__ */ new Set();
  const list = rec(v0.humanoid)?.humanBones;
  if (Array.isArray(list)) {
    for (const item of list) {
      const entry = rec(item);
      const name = text(entry?.bone, 60);
      if (name && typeof entry?.node === "number") bones.add(name);
    }
  }
  const names = [];
  const groups = rec(v0.blendShapeMaster)?.blendShapeGroups;
  if (Array.isArray(groups)) {
    for (const item of groups) {
      const group = rec(item);
      const preset = text(group?.presetName, 60);
      const name = preset && preset.toLowerCase() !== "unknown" ? preset : text(group?.name, 60);
      if (name) names.push(name);
    }
  }
  const licenseName = text(meta?.licenseName, 100);
  const licenseUrl = text(meta?.otherLicenseUrl, 300);
  const boneGroups = rec(v0.secondaryAnimation)?.boneGroups;
  return {
    ok: true,
    metadata: finish({
      vrmVersion: "0.x",
      title: text(meta?.title),
      author: text(meta?.author, 150),
      version: text(meta?.version, 50),
      license: licenseName && licenseUrl ? `${licenseName} (${licenseUrl})` : licenseName ?? licenseUrl,
      contact: text(meta?.contactInformation),
      copyright: null,
      bones,
      expressions: names,
      hasSpringBones: Array.isArray(boneGroups) && boneGroups.length > 0,
      hasLookAt: text(rec(v0.firstPerson)?.lookAtTypeName, 40) !== null
    })
  };
}
const APP_ID = "com.retl.deskmate";
electron.app.setPath("userData", node_path.join(electron.app.getPath("appData"), "deskmate"));
if (process.platform === "win32") electron.app.setAppUserModelId(APP_ID);
const OVERLAY_BASE = 200;
const MAX_VRM_BYTES = 150 * 1024 * 1024;
const MIN_VRM_BYTES = 1024;
const MAX_THUMBNAIL_CHARS = 4e5;
const VRM_SCHEME = "deskmate-vrm";
electron.protocol.registerSchemesAsPrivileged([
  { scheme: VRM_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }
]);
let library;
const MAX_DRAG_STEP = 2e3;
let settings = { ...defaultSettings };
let overlay = null;
let settingsWindow = null;
let tray = null;
let quitting = false;
let saveTimer = null;
let cursorTimer = null;
let lastCursorSent = "";
const CURSOR_POLL_MS = 100;
function overlaySize() {
  const side = Math.round(OVERLAY_BASE * settings.scale);
  return { width: side, height: side };
}
const logFile = () => node_path.join(electron.app.getPath("userData"), "logs", "deskmate.log");
const MAX_LOG_BYTES = 512 * 1024;
const logBudget = { windowStart: Date.now(), count: 0 };
function logLine(level, message) {
  try {
    const file = logFile();
    node_fs.mkdirSync(node_path.dirname(file), { recursive: true });
    try {
      if (node_fs.statSync(file).size > MAX_LOG_BYTES) node_fs.renameSync(file, `${file}.old`);
    } catch {
    }
    node_fs.appendFileSync(file, `${(/* @__PURE__ */ new Date()).toISOString()} [${level}] ${message.slice(0, 2e3)}
`, "utf8");
  } catch {
  }
}
let overlayReloads = 0;
function watchRenderer(win, name) {
  win.webContents.on("console-message", (...args) => {
    const [first, level, message] = args;
    const details = typeof first === "object" && first !== null ? first : {};
    const isError = level === 3 || level === "error" || details.level === 3 || details.level === "error";
    const text2 = typeof message === "string" ? message : typeof details.message === "string" ? details.message : "";
    if (isError && text2) logLine("error", `[${name}] ${text2}`);
  });
  win.webContents.on("did-fail-load", (_event, code, description, url) => {
    logLine("error", `[${name}] failed to load (${code}) ${description} ${url}`);
  });
  win.webContents.on("render-process-gone", (_event, details) => {
    logLine("error", `[${name}] renderer process gone: ${details.reason}`);
    if (name === "overlay" && overlayReloads < 3) {
      overlayReloads++;
      setTimeout(() => {
        if (overlay && !overlay.isDestroyed()) overlay.webContents.reload();
      }, 500);
    }
  });
}
function detectDisplayServer() {
  if (process.platform !== "linux") return process.platform;
  if (process.env.XDG_SESSION_TYPE === "wayland" || process.env.WAYLAND_DISPLAY) return "linux-wayland";
  if (process.env.XDG_SESSION_TYPE === "x11" || process.env.DISPLAY) return "linux-x11";
  return "linux-unknown";
}
function platformLimitations() {
  const server = detectDisplayServer();
  const notes = [];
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
const settingsPath = () => node_path.join(electron.app.getPath("userData"), "settings.json");
function loadSettings() {
  let raw;
  try {
    raw = node_fs.readFileSync(settingsPath(), "utf8");
  } catch {
    settings = { ...defaultSettings };
    return;
  }
  try {
    settings = normalizeSettings(JSON.parse(raw));
  } catch (error) {
    console.error("DeskMate settings were corrupted; using defaults.", error);
    try {
      node_fs.renameSync(settingsPath(), `${settingsPath()}.corrupt`);
    } catch {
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
    node_fs.mkdirSync(electron.app.getPath("userData"), { recursive: true });
    const tmp = `${settingsPath()}.tmp`;
    node_fs.writeFileSync(tmp, JSON.stringify(settings, null, 2), "utf8");
    node_fs.renameSync(tmp, settingsPath());
  } catch (error) {
    console.error("Could not save DeskMate settings:", error);
  }
}
function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(persistNow, 300);
}
function snapshot() {
  return {
    settings,
    platform: process.platform,
    displayServer: detectDisplayServer(),
    limitations: platformLimitations(),
    overlayAvailable: Boolean(overlay && !overlay.isDestroyed() && overlay.isVisible()),
    canLaunchAtLogin: canLaunchAtLogin(),
    version: electron.app.getVersion(),
    packaged: electron.app.isPackaged
  };
}
function broadcastState() {
  const state = snapshot();
  for (const win of [settingsWindow, overlay]) {
    if (win && !win.isDestroyed()) win.webContents.send("app:state-changed", state);
  }
}
function canLaunchAtLogin() {
  return electron.app.isPackaged && (process.platform === "win32" || process.platform === "darwin");
}
function applyLoginItem() {
  if (!canLaunchAtLogin()) return;
  try {
    electron.app.setLoginItemSettings({ openAtLogin: settings.launchAtLogin, args: settings.launchAtLogin ? ["--hidden"] : [] });
  } catch (error) {
    logLine("warn", `Could not update launch-at-login: ${String(error)}`);
  }
}
function updateSettings(patch) {
  const before = settings.launchAtLogin;
  settings = normalizeSettings({ ...settings, ...patch });
  if (settings.launchAtLogin !== before) applyLoginItem();
  scheduleSave();
  rebuildTrayMenu();
  refreshCursorPolling();
  broadcastState();
}
function rendererUrl(hash) {
  const devUrl = process.env.ELECTRON_RENDERER_URL;
  return devUrl ? `${devUrl}#/${hash}` : void 0;
}
function loadRoute(win, route) {
  const url = rendererUrl(route);
  if (url) void win.loadURL(url);
  else void win.loadFile(node_path.join(__dirname, "../renderer/index.html"), { hash: `/${route}` });
}
function hardenWindow(win) {
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (event) => event.preventDefault());
}
function workAreas() {
  const primary = electron.screen.getPrimaryDisplay();
  const others = electron.screen.getAllDisplays().filter((d) => d.id !== primary.id);
  return [primary.workArea, ...others.map((d) => d.workArea)];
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
  const area = electron.screen.getPrimaryDisplay().workArea;
  const start = settings.position ?? {
    x: area.x + area.width - overlaySize().width - 28,
    y: area.y + area.height - overlaySize().height - 12
  };
  const safe = keepInside({ ...start, ...overlaySize() }, workAreas());
  if (settings.position && (safe.x !== settings.position.x || safe.y !== settings.position.y)) {
    logLine("info", `Saved position (${settings.position.x},${settings.position.y}) was not fully on screen; using (${safe.x},${safe.y})`);
  }
  overlay = new electron.BrowserWindow({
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
      preload: node_path.resolve(__dirname, "../preload/index.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  hardenWindow(overlay);
  watchRenderer(overlay, "overlay");
  overlay.setAlwaysOnTop(true, "floating");
  if (process.platform !== "win32") overlay.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: false });
  overlay.setIgnoreMouseEvents(settings.clickThrough, settings.clickThrough ? { forward: true } : void 0);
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
  settingsWindow = new electron.BrowserWindow({
    width: 980,
    height: 680,
    minWidth: 760,
    minHeight: 560,
    title: "DeskMate",
    icon: node_path.join(electron.app.getAppPath(), "assets", "icon.png"),
    backgroundColor: "#0b1020",
    show: false,
    webPreferences: {
      preload: node_path.resolve(__dirname, "../preload/index.js"),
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
function showOverlay() {
  if (!overlay || overlay.isDestroyed()) createOverlay();
  else overlay.showInactive();
  updateSettings({ companionVisible: true });
}
function hideOverlay() {
  overlay?.hide();
  updateSettings({ companionVisible: false });
}
function setPaused(value) {
  updateSettings({ paused: value });
  overlay?.webContents.send("companion:paused", value);
}
function setClickThrough(value) {
  overlay?.setIgnoreMouseEvents(value, value ? { forward: true } : void 0);
  updateSettings({ clickThrough: value });
}
function applyOverlaySize() {
  if (!overlay || overlay.isDestroyed()) return;
  const bounds = overlay.getBounds();
  const size = overlaySize();
  const raw = {
    x: Math.round(bounds.x + bounds.width / 2 - size.width / 2),
    y: Math.round(bounds.y + bounds.height - size.height)
  };
  const area = electron.screen.getDisplayMatching(bounds).workArea;
  const next = keepInside({ ...raw, ...size }, [area]);
  overlay.setResizable(true);
  overlay.setBounds({ ...next, ...size });
  overlay.setResizable(false);
  settings.position = next;
  scheduleSave();
}
function setScale(value) {
  const next = clampScale(value);
  if (next === settings.scale) return;
  updateSettings({ scale: next });
  applyOverlaySize();
}
function sendCursor() {
  if (!overlay || overlay.isDestroyed()) return;
  const point = electron.screen.getCursorScreenPoint();
  const bounds = overlay.getBounds();
  const dx = Math.round(point.x - (bounds.x + bounds.width / 2));
  const dy = Math.round(point.y - (bounds.y + bounds.height / 2));
  const key = `${dx},${dy}`;
  if (key === lastCursorSent) return;
  lastCursorSent = key;
  overlay.webContents.send("cursor:position", { dx, dy });
}
function refreshCursorPolling() {
  const wanted = Boolean(
    overlay && !overlay.isDestroyed() && settings.companionVisible && !settings.paused && (settings.cursorAwareness || settings.cursorFollow)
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
function bringCompanionHere() {
  const reference = settingsWindow && !settingsWindow.isDestroyed() && settingsWindow.isVisible() ? electron.screen.getDisplayMatching(settingsWindow.getBounds()) : electron.screen.getPrimaryDisplay();
  const area = reference.workArea;
  const side = OVERLAY_BASE;
  const position = {
    x: Math.round(area.x + area.width / 2 - side / 2),
    y: Math.round(area.y + area.height / 2 - side / 2)
  };
  settings.position = position;
  updateSettings({ companionVisible: true, paused: false, scale: 1 });
  if (!overlay || overlay.isDestroyed()) {
    createOverlay();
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
  setTimeout(() => {
    void playAnimation("wave");
  }, settings.stayOnFloor ? 2600 : 800);
}
let ackSeq = 0;
const pendingAcks = /* @__PURE__ */ new Map();
function playAnimation(name) {
  if (!isManualAnimation(name)) return Promise.resolve(false);
  if (!overlay || overlay.isDestroyed() || !settings.companionVisible || settings.paused) return Promise.resolve(false);
  const id = ++ackSeq;
  const result = new Promise((resolve2) => {
    pendingAcks.set(id, resolve2);
    setTimeout(() => {
      if (pendingAcks.delete(id)) resolve2(false);
    }, 800);
  });
  overlay.webContents.send("companion:animation", { name, id });
  return result;
}
function placeOverlayDefault() {
  const area = electron.screen.getPrimaryDisplay().workArea;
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
function resetSettings(keepOnboarding) {
  const done = keepOnboarding ? settings.onboardingDone : false;
  const hadLaunch = settings.launchAtLogin;
  settings = normalizeSettings({ onboardingDone: done });
  if (hadLaunch) applyLoginItem();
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
function clearAllData() {
  for (const record of library.list()) library.remove(record.id);
  try {
    node_fs.rmSync(node_path.dirname(logFile()), { recursive: true, force: true });
  } catch {
  }
  resetSettings(false);
  broadcastCharacters();
  logLine("info", "All local data cleared");
}
function quitApp() {
  quitting = true;
  electron.app.quit();
}
function trayIcon() {
  const icon = electron.nativeImage.createFromPath(node_path.join(electron.app.getAppPath(), "assets", "tray.png"));
  if (icon.isEmpty()) return icon;
  const size = process.platform === "darwin" ? 18 : 32;
  return icon.resize({ width: size, height: size });
}
function rebuildTrayMenu() {
  if (!tray) return;
  tray.setContextMenu(
    electron.Menu.buildFromTemplate([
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
  tray = new electron.Tray(trayIcon());
  tray.setToolTip("DeskMate");
  tray.on("double-click", createSettingsWindow);
  if (process.platform !== "darwin") tray.on("click", createSettingsWindow);
  rebuildTrayMenu();
}
function toInfo(record) {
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
    thumbnailUrl: record.thumbnailPath ? `${VRM_SCHEME}://${record.id}/thumbnail?v=${encodeURIComponent(record.updatedAt)}` : null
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
  electron.protocol.handle(VRM_SCHEME, async (request) => {
    try {
      const url = new URL(request.url);
      const record = library.get(url.hostname);
      if (!record) return new Response("Not found", { status: 404 });
      const isModel = url.pathname === "/model";
      const isThumb = url.pathname === "/thumbnail";
      const target = isModel ? record.filePath : isThumb ? record.thumbnailPath : null;
      if (!target || !node_fs.existsSync(target)) return new Response("Not found", { status: 404 });
      const upstream = await electron.net.fetch(node_url.pathToFileURL(target).toString());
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
async function inspectFile(path, size) {
  const handle2 = await promises.open(path, "r");
  try {
    const head = Buffer.alloc(GLB_HEADER_BYTES);
    const { bytesRead } = await handle2.read(head, 0, GLB_HEADER_BYTES, 0);
    const header = readGlbHeader(head.subarray(0, bytesRead));
    if (!header.ok) return header;
    if (header.declaredLength !== size) {
      return { ok: false, error: "File is corrupt or truncated (size does not match its header)." };
    }
    const total = GLB_HEADER_BYTES + header.jsonLength;
    if (total > size) return { ok: false, error: "File is truncated: the model description is incomplete." };
    const prefix = Buffer.alloc(total);
    const read = await handle2.read(prefix, 0, total, 0);
    return parseVrmBuffer(prefix.subarray(0, read.bytesRead));
  } finally {
    await handle2.close();
  }
}
async function importFromPath(sourcePath) {
  if (node_path.extname(sourcePath).toLowerCase() !== ".vrm") {
    return { status: "error", message: "Please choose a .vrm file." };
  }
  let size;
  try {
    const info = await promises.stat(sourcePath);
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
  const id = node_crypto.randomUUID();
  try {
    await promises.copyFile(sourcePath, library.modelPathFor(id), node_fs.constants.COPYFILE_EXCL);
  } catch {
    return { status: "error", message: "Could not copy the model into DeskMate's library." };
  }
  const { metadata } = result;
  const originalName = node_path.basename(sourcePath);
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const record = {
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
    try {
      node_fs.rmSync(library.modelPathFor(id), { force: true });
    } catch {
    }
    logLine("error", `Could not save the library index: ${String(error)}`);
    return { status: "error", message: "Could not save the character library. Check that there is free disk space." };
  }
  broadcastCharacters();
  return { status: "ok", character: toInfo(record) };
}
async function importCharacter() {
  const options = {
    title: "Import a VRM character",
    properties: ["openFile"],
    filters: [{ name: "VRM model", extensions: ["vrm"] }]
  };
  const parent = settingsWindow && !settingsWindow.isDestroyed() ? settingsWindow : null;
  const chosen = parent ? await electron.dialog.showOpenDialog(parent, options) : await electron.dialog.showOpenDialog(options);
  if (chosen.canceled || chosen.filePaths.length === 0) return { status: "canceled" };
  return importFromPath(chosen.filePaths[0]);
}
const registeredChannels = [];
function isTrusted(event, roles) {
  if (event.senderFrame && event.senderFrame !== event.sender.mainFrame) return false;
  const windows = { settings: settingsWindow, overlay };
  return roles.some((role) => {
    const win = windows[role];
    return Boolean(win && !win.isDestroyed() && win.webContents.id === event.sender.id);
  });
}
function handle(channel, roles, fn) {
  registeredChannels.push(channel);
  electron.ipcMain.handle(channel, (event, payload) => {
    if (!isTrusted(event, roles)) throw new Error(`Rejected IPC call on ${channel}: untrusted sender`);
    return fn(payload);
  });
}
function registerIpc() {
  handle("app:get-state", ["settings", "overlay"], () => snapshot());
  handle("app:show-settings", ["settings"], () => {
    createSettingsWindow();
    return true;
  });
  handle("app:hide-settings", ["settings"], () => {
    settingsWindow?.hide();
    return true;
  });
  handle("companion:show", ["settings"], () => {
    showOverlay();
    return true;
  });
  handle("companion:hide", ["settings"], () => {
    hideOverlay();
    return true;
  });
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
    const { dx, dy, strict } = delta;
    if (typeof dx !== "number" || typeof dy !== "number" || !Number.isFinite(dx) || !Number.isFinite(dy)) return false;
    if (Math.abs(dx) > MAX_DRAG_STEP || Math.abs(dy) > MAX_DRAG_STEP) return false;
    const bounds = overlay.getBounds();
    const area = electron.screen.getDisplayMatching(bounds).workArea;
    const next = strict === true ? keepInside({ x: bounds.x + dx, y: bounds.y + dy, ...overlaySize() }, [area]) : clampPosition({ x: bounds.x + dx, y: bounds.y + dy }, overlaySize(), area);
    overlay.setBounds({ ...next, ...overlaySize() });
    settings.position = next;
    scheduleSave();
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
    const { awareness, follow } = payload ?? {};
    const patch = {};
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
    const area = electron.screen.getDisplayMatching(bounds).workArea;
    return { gap: Math.max(0, Math.round(area.y + area.height - (bounds.y + bounds.height))) };
  });
  handle("companion:set-personality", ["settings"], (patch) => {
    updateSettings({ personality: mergePersonality(settings.personality, patch) });
    return true;
  });
  handle("companion:set-options", ["settings"], (payload) => {
    const { roam, stayOnFloor, fpsLimit, lowPerformance, reducedMotion } = payload ?? {};
    const patch = {};
    if (typeof roam === "boolean") patch.roam = roam;
    if (typeof stayOnFloor === "boolean") patch.stayOnFloor = stayOnFloor;
    if (fpsLimit === 30 || fpsLimit === 60) patch.fpsLimit = fpsLimit;
    if (typeof lowPerformance === "boolean") patch.lowPerformance = lowPerformance;
    if (typeof reducedMotion === "boolean") patch.reducedMotion = reducedMotion;
    if (Object.keys(patch).length === 0) throw new Error("Invalid options");
    updateSettings(patch);
    return true;
  });
  handle("app:bring-companion", ["settings"], () => {
    bringCompanionHere();
    return true;
  });
  handle("app:open-logs", ["settings"], async () => {
    const dir = node_path.dirname(logFile());
    node_fs.mkdirSync(dir, { recursive: true });
    return await electron.shell.openPath(dir) === "";
  });
  handle("diagnostics:log", ["settings", "overlay"], (payload) => {
    const { level, message } = payload ?? {};
    if (typeof message !== "string" || level !== "info" && level !== "warn" && level !== "error") return false;
    const now = Date.now();
    if (now - logBudget.windowStart > 6e4) {
      logBudget.windowStart = now;
      logBudget.count = 0;
    }
    if (++logBudget.count > 60) return false;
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
    const { id, ok } = payload ?? {};
    if (typeof id !== "number") return false;
    const resolve2 = pendingAcks.get(id);
    if (resolve2) {
      pendingAcks.delete(id);
      resolve2(ok === true);
    }
    return true;
  });
  handle("app:set-general", ["settings"], (payload) => {
    const { launchAtLogin, showSettingsOnLaunch } = payload ?? {};
    const patch = {};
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
  handle("app:reset-settings", ["settings"], () => {
    resetSettings(true);
    return true;
  });
  handle("app:clear-data", ["settings"], () => {
    clearAllData();
    return true;
  });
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
  electron.ipcMain.handle("characters:import", async (event) => {
    if (!isTrusted(event, ["settings"])) throw new Error("Rejected IPC call on characters:import: untrusted sender");
    return importCharacter();
  });
  handle("characters:rename", ["settings"], (payload) => {
    const { id, name } = payload ?? {};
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
    const { id, dataUrl } = payload ?? {};
    if (typeof id !== "string" || typeof dataUrl !== "string") return false;
    if (dataUrl.length > MAX_THUMBNAIL_CHARS || !/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(dataUrl)) return false;
    const bytes = Buffer.from(dataUrl.slice("data:image/png;base64,".length), "base64");
    const isPng = bytes.length > 8 && bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71;
    if (!isPng) return false;
    const saved = library.setThumbnail(id, bytes);
    if (saved) broadcastCharacters();
    return saved;
  });
  handle("app:quit", ["settings"], () => {
    quitApp();
    return true;
  });
}
if (!electron.app.requestSingleInstanceLock()) {
  electron.app.quit();
} else {
  electron.app.on("second-instance", () => createSettingsWindow());
  electron.app.whenReady().then(() => {
    electron.session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
    electron.session.defaultSession.setPermissionCheckHandler(() => false);
    loadSettings();
    library = new CharacterLibrary(node_path.join(electron.app.getPath("userData"), "library"));
    library.load();
    registerVrmProtocol();
    registerIpc();
    createOverlay();
    logLine("info", `DeskMate ${electron.app.getVersion()} on ${process.platform}/${process.arch}, Electron ${process.versions.electron}; displays=${electron.screen.getAllDisplays().length}; style=${settings.renderStyle}; scale=${settings.scale}; overlay=${JSON.stringify(overlay?.getBounds() ?? null)}`);
    createTray();
    const startHidden = process.argv.includes("--hidden");
    if (!startHidden && (!settings.onboardingDone || settings.showSettingsOnLaunch)) createSettingsWindow();
    electron.screen.on("display-removed", keepOverlayReachable);
    electron.screen.on("display-metrics-changed", keepOverlayReachable);
    electron.app.on("activate", () => createSettingsWindow());
  });
  electron.app.on("before-quit", () => {
    quitting = true;
  });
  electron.app.on("window-all-closed", () => {
  });
  process.on("unhandledRejection", (reason) => logLine("error", `Unhandled rejection in main: ${String(reason)}`));
  electron.app.on("will-quit", () => {
    persistNow();
    for (const channel of registeredChannels) electron.ipcMain.removeHandler(channel);
    if (cursorTimer) clearInterval(cursorTimer);
    cursorTimer = null;
    tray?.destroy();
    tray = null;
  });
}
