// Pure settings logic. Intentionally has no Electron imports so it can be unit tested.
import { defaultAppearance, normalizeAppearance, RENDER_STYLES } from "../shared/appearance";
import type { Appearance, RenderStyle } from "../shared/appearance";
import { isPixelDetail } from "../shared/pixel";
import { defaultPersonality, normalizePersonality } from "../shared/personality";
import type { PersonalitySetting } from "../shared/personality";
import type { PixelDetail } from "../shared/pixel";

export type Position = { x: number; y: number };

export type AppSettings = {
  companionVisible: boolean;
  paused: boolean;
  clickThrough: boolean;
  scale: number;
  position: Position | null;
  appearance: Appearance;
  /** When false the companion only animates when poked or told to. */
  autonomous: boolean;
  /** 3D (lit, turns in depth) or 2D (flat paper-doll style). */
  renderStyle: RenderStyle;
  /** How chunky the pixels are in 2D mode. */
  pixelDetail: PixelDetail;
  /** How it behaves: a built-in personality or a custom mix of five traits. */
  personality: PersonalitySetting;
  /** Walk along the real screen (true) or only within its own window (false). */
  roam: boolean;
  /** Gravity: after being dropped, fall to the bottom of the screen and walk along it. */
  stayOnFloor: boolean;
  /** Target frame rate. */
  fpsLimit: 30 | 60;
  /** Lower frame rate and resolution to save battery/CPU. */
  lowPerformance: boolean;
  /** Gentler motion: no hops or startles, softer, slower movement. */
  reducedMotion: boolean;
  /** Companion looks toward the cursor. Only the cursor position is read; nothing is recorded. */
  cursorAwareness: boolean;
  /** Companion occasionally walks over to the cursor. */
  cursorFollow: boolean;
  /** The first-run setup has been completed (or skipped). */
  onboardingDone: boolean;
  /** Start DeskMate when you sign in (installed app only). */
  launchAtLogin: boolean;
  /** Open the settings window every time DeskMate starts. */
  showSettingsOnLaunch: boolean;
};

// Scale multiplies the overlay window size (base 200px), so 1 = 200px, 0.4 = 80px, 2 = 400px.
export const SCALE_MIN = 0.4;
export const SCALE_MAX = 2;

export const defaultSettings: AppSettings = {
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function clampScale(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return defaultSettings.scale;
  return Math.round(Math.min(SCALE_MAX, Math.max(SCALE_MIN, value)) * 100) / 100;
}

function normalizePosition(value: unknown): Position | null {
  if (!isRecord(value)) return null;
  const { x, y } = value;
  if (typeof x !== "number" || typeof y !== "number") return null;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return { x: Math.round(x), y: Math.round(y) };
}

/** Validates untrusted/corrupted input (e.g. settings.json) and returns a complete, safe settings object. */
export function normalizeSettings(input: unknown): AppSettings {
  const source = isRecord(input) ? input : {};
  return {
    companionVisible:
      typeof source.companionVisible === "boolean" ? source.companionVisible : defaultSettings.companionVisible,
    paused: typeof source.paused === "boolean" ? source.paused : defaultSettings.paused,
    clickThrough: typeof source.clickThrough === "boolean" ? source.clickThrough : defaultSettings.clickThrough,
    scale: clampScale(source.scale),
    position: normalizePosition(source.position),
    appearance: normalizeAppearance(source.appearance),
    autonomous: typeof source.autonomous === "boolean" ? source.autonomous : defaultSettings.autonomous,
    renderStyle: (RENDER_STYLES as readonly unknown[]).includes(source.renderStyle) ? (source.renderStyle as RenderStyle) : defaultSettings.renderStyle,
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
    showSettingsOnLaunch:
      typeof source.showSettingsOnLaunch === "boolean" ? source.showSettingsOnLaunch : defaultSettings.showSettingsOnLaunch
  };
}
