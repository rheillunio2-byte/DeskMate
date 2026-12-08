import { contextBridge, ipcRenderer } from "electron";
import type { IpcRendererEvent } from "electron";

// Only narrow, named capabilities are exposed. Raw ipcRenderer never reaches the page.
function subscribe<T>(channel: string, callback: (value: T) => void) {
  const listener = (_event: IpcRendererEvent, value: T) => callback(value);
  ipcRenderer.on(channel, listener);
  return () => {
    ipcRenderer.removeListener(channel, listener);
  };
}

const api = {
  getState: () => ipcRenderer.invoke("app:get-state"),
  openSettings: () => ipcRenderer.invoke("app:show-settings"),
  hideSettings: () => ipcRenderer.invoke("app:hide-settings"),
  showCompanion: () => ipcRenderer.invoke("companion:show"),
  hideCompanion: () => ipcRenderer.invoke("companion:hide"),
  setPaused: (value: boolean) => ipcRenderer.invoke("companion:set-paused", value),
  setClickThrough: (value: boolean) => ipcRenderer.invoke("companion:set-click-through", value),
  setScale: (value: number) => ipcRenderer.invoke("companion:set-scale", value),
  setAppearance: (patch: unknown) => ipcRenderer.invoke("companion:set-appearance", patch),
  setRenderStyle: (value: string) => ipcRenderer.invoke("companion:set-render-style", value),
  setCursorOptions: (patch: unknown) => ipcRenderer.invoke("companion:set-cursor", patch),
  setAutonomous: (value: boolean) => ipcRenderer.invoke("companion:set-autonomous", value),
  playAnimation: (name: string) => ipcRenderer.invoke("companion:play-animation", name),
  moveOverlayBy: (dx: number, dy: number, strict = false) => ipcRenderer.invoke("companion:set-position", { dx, dy, strict }),
  getFloorGap: () => ipcRenderer.invoke("companion:get-floor-gap"),
  setPersonality: (patch: unknown) => ipcRenderer.invoke("companion:set-personality", patch),
  setOptions: (patch: unknown) => ipcRenderer.invoke("companion:set-options", patch),
  setGeneral: (patch: unknown) => ipcRenderer.invoke("app:set-general", patch),
  completeOnboarding: (done: boolean) => ipcRenderer.invoke("app:complete-onboarding", done),
  resetSettings: () => ipcRenderer.invoke("app:reset-settings"),
  clearData: () => ipcRenderer.invoke("app:clear-data"),
  setPixelDetail: (value: string) => ipcRenderer.invoke("companion:set-pixel-detail", value),
  bringCompanion: () => ipcRenderer.invoke("app:bring-companion"),
  openLogs: () => ipcRenderer.invoke("app:open-logs"),
  log: (level: string, message: string) => ipcRenderer.invoke("diagnostics:log", { level, message }),
  getPreferences: () => ipcRenderer.invoke("companion:get-preferences"),
  listCharacters: () => ipcRenderer.invoke("characters:list"),
  importCharacter: () => ipcRenderer.invoke("characters:import"),
  renameCharacter: (id: string, name: string) => ipcRenderer.invoke("characters:rename", { id, name }),
  removeCharacter: (id: string) => ipcRenderer.invoke("characters:remove", id),
  setActiveCharacter: (id: string | null) => ipcRenderer.invoke("characters:set-active", id),
  saveThumbnail: (id: string, dataUrl: string) => ipcRenderer.invoke("characters:set-thumbnail", { id, dataUrl }),
  quit: () => ipcRenderer.invoke("app:quit"),
  onPausedChanged: (callback: (paused: boolean) => void) => subscribe<boolean>("companion:paused", callback),
  onCursor: (callback: (position: { dx: number; dy: number } | null) => void) =>
    subscribe<{ dx: number; dy: number } | null>("cursor:position", callback),
  onPlayAnimation: (callback: (name: string, id: number) => void) =>
    subscribe<{ name: string; id: number }>("companion:animation", (payload) => callback(payload.name, payload.id)),
  ackAnimation: (id: number, ok: boolean) => ipcRenderer.invoke("companion:animation-ack", { id, ok }),
  onCharactersChanged: (callback: () => void) => subscribe<undefined>("characters:changed", () => callback()),
  onStateChanged: (callback: (state: unknown) => void) => subscribe<unknown>("app:state-changed", callback)
};

contextBridge.exposeInMainWorld("deskMate", api);
