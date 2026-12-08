import type { Appearance, RenderStyle } from "../../shared/appearance";
import type { ManualAnimation } from "../../shared/animations";
import type { PixelDetail } from "../../shared/pixel";
import type { PersonalityId, PersonalitySetting, Traits } from "../../shared/personality";

export type DeskMateState = {
  settings: {
    companionVisible: boolean;
    paused: boolean;
    clickThrough: boolean;
    scale: number;
    position: { x: number; y: number } | null;
    appearance: Appearance;
    autonomous: boolean;
    renderStyle: RenderStyle;
    pixelDetail: PixelDetail;
    personality: PersonalitySetting;
    roam: boolean;
    stayOnFloor: boolean;
    fpsLimit: 30 | 60;
    lowPerformance: boolean;
    reducedMotion: boolean;
    cursorAwareness: boolean;
    cursorFollow: boolean;
    onboardingDone: boolean;
    launchAtLogin: boolean;
    showSettingsOnLaunch: boolean;
  };
  platform: string;
  displayServer: string;
  limitations: string[];
  overlayAvailable: boolean;
  canLaunchAtLogin: boolean;
  version: string;
  packaged: boolean;
};

export type CharacterMetadata = {
  vrmVersion: "0.x" | "1.0";
  title: string | null;
  author: string | null;
  version: string | null;
  license: string | null;
  contact: string | null;
  copyright: string | null;
  humanoidBones: string[];
  missingRequiredBones: string[];
  expressions: string[];
  hasSpringBones: boolean;
  hasLookAt: boolean;
  warnings: string[];
};

export type CharacterInfo = {
  id: string;
  name: string;
  creator: string | null;
  license: string | null;
  vrmVersion: string;
  fileSize: number;
  originalName: string;
  createdAt: string;
  updatedAt: string;
  metadata: CharacterMetadata;
  missing: boolean;
  url: string;
  thumbnailUrl: string | null;
};

export type CharacterList = { activeId: string | null; characters: CharacterInfo[] };
export type ImportResult =
  | { status: "ok"; character: CharacterInfo }
  | { status: "canceled" }
  | { status: "error"; message: string };

export type DeskMateAPI = {
  getState: () => Promise<DeskMateState>;
  openSettings: () => Promise<boolean>;
  hideSettings: () => Promise<boolean>;
  showCompanion: () => Promise<boolean>;
  hideCompanion: () => Promise<boolean>;
  setPaused: (value: boolean) => Promise<boolean>;
  setClickThrough: (value: boolean) => Promise<boolean>;
  setScale: (value: number) => Promise<boolean>;
  moveOverlayBy: (dx: number, dy: number, strict?: boolean) => Promise<{ dx: number; dy: number } | false>;
  setPersonality: (patch: { id?: PersonalityId; custom?: Partial<Traits> }) => Promise<boolean>;
  getFloorGap: () => Promise<{ gap: number }>;
  setOptions: (patch: { roam?: boolean; stayOnFloor?: boolean; fpsLimit?: 30 | 60; lowPerformance?: boolean; reducedMotion?: boolean }) => Promise<boolean>;
  setGeneral: (patch: { launchAtLogin?: boolean; showSettingsOnLaunch?: boolean }) => Promise<boolean>;
  completeOnboarding: (done: boolean) => Promise<boolean>;
  resetSettings: () => Promise<boolean>;
  clearData: () => Promise<boolean>;
  setPixelDetail: (value: PixelDetail) => Promise<boolean>;
  bringCompanion: () => Promise<boolean>;
  openLogs: () => Promise<boolean>;
  log: (level: "info" | "warn" | "error", message: string) => Promise<boolean>;
  getPreferences: () => Promise<{
    paused: boolean;
    scale: number;
    appearance: Appearance;
    autonomous: boolean;
    renderStyle: RenderStyle;
    pixelDetail: PixelDetail;
    personality: PersonalitySetting;
    roam: boolean;
    stayOnFloor: boolean;
    fpsLimit: 30 | 60;
    lowPerformance: boolean;
    reducedMotion: boolean;
    cursorAwareness: boolean;
    cursorFollow: boolean;
  }>;
  setRenderStyle: (value: RenderStyle) => Promise<boolean>;
  setCursorOptions: (patch: { awareness?: boolean; follow?: boolean }) => Promise<boolean>;
  setAppearance: (patch: Partial<Appearance>) => Promise<boolean>;
  setAutonomous: (value: boolean) => Promise<boolean>;
  playAnimation: (name: ManualAnimation) => Promise<boolean>;
  listCharacters: () => Promise<CharacterList>;
  importCharacter: () => Promise<ImportResult>;
  renameCharacter: (id: string, name: string) => Promise<boolean>;
  removeCharacter: (id: string) => Promise<boolean>;
  setActiveCharacter: (id: string | null) => Promise<boolean>;
  saveThumbnail: (id: string, dataUrl: string) => Promise<boolean>;
  quit: () => Promise<boolean>;
  onPausedChanged: (callback: (paused: boolean) => void) => () => void;
  onCursor: (callback: (position: { dx: number; dy: number } | null) => void) => () => void;
  onPlayAnimation: (callback: (name: ManualAnimation, id: number) => void) => () => void;
  ackAnimation: (id: number, ok: boolean) => Promise<boolean>;
  onCharactersChanged: (callback: () => void) => () => void;
  onStateChanged: (callback: (state: DeskMateState) => void) => () => void;
};
