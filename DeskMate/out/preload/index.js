"use strict";
const electron = require("electron");
function subscribe(channel, callback) {
  const listener = (_event, value) => callback(value);
  electron.ipcRenderer.on(channel, listener);
  return () => {
    electron.ipcRenderer.removeListener(channel, listener);
  };
}
const api = {
  getState: () => electron.ipcRenderer.invoke("app:get-state"),
  openSettings: () => electron.ipcRenderer.invoke("app:show-settings"),
  hideSettings: () => electron.ipcRenderer.invoke("app:hide-settings"),
  showCompanion: () => electron.ipcRenderer.invoke("companion:show"),
  hideCompanion: () => electron.ipcRenderer.invoke("companion:hide"),
  setPaused: (value) => electron.ipcRenderer.invoke("companion:set-paused", value),
  setClickThrough: (value) => electron.ipcRenderer.invoke("companion:set-click-through", value),
  setScale: (value) => electron.ipcRenderer.invoke("companion:set-scale", value),
  setAppearance: (patch) => electron.ipcRenderer.invoke("companion:set-appearance", patch),
  setRenderStyle: (value) => electron.ipcRenderer.invoke("companion:set-render-style", value),
  setCursorOptions: (patch) => electron.ipcRenderer.invoke("companion:set-cursor", patch),
  setAutonomous: (value) => electron.ipcRenderer.invoke("companion:set-autonomous", value),
  playAnimation: (name) => electron.ipcRenderer.invoke("companion:play-animation", name),
  moveOverlayBy: (dx, dy, strict = false) => electron.ipcRenderer.invoke("companion:set-position", { dx, dy, strict }),
  getFloorGap: () => electron.ipcRenderer.invoke("companion:get-floor-gap"),
  setPersonality: (patch) => electron.ipcRenderer.invoke("companion:set-personality", patch),
  setOptions: (patch) => electron.ipcRenderer.invoke("companion:set-options", patch),
  setGeneral: (patch) => electron.ipcRenderer.invoke("app:set-general", patch),
  completeOnboarding: (done) => electron.ipcRenderer.invoke("app:complete-onboarding", done),
  resetSettings: () => electron.ipcRenderer.invoke("app:reset-settings"),
  clearData: () => electron.ipcRenderer.invoke("app:clear-data"),
  setPixelDetail: (value) => electron.ipcRenderer.invoke("companion:set-pixel-detail", value),
  bringCompanion: () => electron.ipcRenderer.invoke("app:bring-companion"),
  openLogs: () => electron.ipcRenderer.invoke("app:open-logs"),
  log: (level, message) => electron.ipcRenderer.invoke("diagnostics:log", { level, message }),
  getPreferences: () => electron.ipcRenderer.invoke("companion:get-preferences"),
  listCharacters: () => electron.ipcRenderer.invoke("characters:list"),
  importCharacter: () => electron.ipcRenderer.invoke("characters:import"),
  renameCharacter: (id, name) => electron.ipcRenderer.invoke("characters:rename", { id, name }),
  removeCharacter: (id) => electron.ipcRenderer.invoke("characters:remove", id),
  setActiveCharacter: (id) => electron.ipcRenderer.invoke("characters:set-active", id),
  saveThumbnail: (id, dataUrl) => electron.ipcRenderer.invoke("characters:set-thumbnail", { id, dataUrl }),
  quit: () => electron.ipcRenderer.invoke("app:quit"),
  onPausedChanged: (callback) => subscribe("companion:paused", callback),
  onCursor: (callback) => subscribe("cursor:position", callback),
  onPlayAnimation: (callback) => subscribe("companion:animation", (payload) => callback(payload.name, payload.id)),
  ackAnimation: (id, ok) => electron.ipcRenderer.invoke("companion:animation-ack", { id, ok }),
  onCharactersChanged: (callback) => subscribe("characters:changed", () => callback()),
  onStateChanged: (callback) => subscribe("app:state-changed", callback)
};
electron.contextBridge.exposeInMainWorld("deskMate", api);
