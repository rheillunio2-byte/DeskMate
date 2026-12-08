# Architecture

DeskMate is an Electron app with three kinds of code: the **main process**, two **renderer windows** that share one React/Three.js bundle, and **pure shared logic** that has no Electron, React or Three.js dependency so it can be unit-tested.

```
src/
  main/        Electron main process
    index.ts          windows, tray, IPC, cursor polling, display handling, log
    settings.ts       settings schema + validation (pure)
    geometry.ts       display/window maths: keepInside, clampPosition (pure)
    characters.ts     VRM library: index, validation, file hygiene (pure-ish, node:fs only)
    vrm-metadata.ts   GLB/VRM header + JSON inspection (pure)
  preload/     contextBridge API: a small allowlist, never raw ipcRenderer
  shared/      pure types and validation used by main AND renderer
    appearance.ts     characters, colours, hair styles, accessories
    personality.ts    5 built-in personalities + custom traits
    animations.ts     names of manually playable animations
    pixel.ts          pixel-art plan for 2D mode
  renderer/src/
    behavior/         behaviour state machine, personality -> tuning, headless simulation (pure)
    animation/        pose solver + driver (pure): turns a state into rig-agnostic pose targets
    avatars/          chibi girl/boy, cat/dog, VRM: each maps the same pose onto its own skeleton
    rendering/        StageRenderer: 3D or pixel-art 2D drawing
    vrm/              VRM loading through GLTFLoader + three-vrm
    components/       overlay scene, previews, settings screens
```

## Windows
- **Overlay**: transparent, frameless, always-on-top, one 3D stage. Closing settings never closes it.
- **Settings**: React UI. Hides instead of closing; the tray keeps the app alive.

## Data flow
1. The settings window sends a small, validated request over IPC (e.g. `companion:set-personality`).
2. Main re-validates (never trusting the renderer), updates `settings.json` (atomic, debounced), rebuilds the tray menu, and broadcasts the new state to both windows.
3. The overlay turns settings into behaviour: `buildConfig(personality)` tunes the `BehaviorEngine`; the `AnimationDriver` solves a pose each frame; the active avatar applies that pose to its own skeleton.

## Behaviour and animation
`BehaviorEngine` (injectable RNG, cooldowns, weighted choices) decides *what* to do. `solvePose` decides *how that looks* as rig-agnostic numbers. Avatars only translate numbers to bones/groups, so adding an animation means editing one file and every character, including VRM models, gets it.

## Gravity
With "stay on floor" on, the overlay asks main how far its window is above the floor (bottom of the display's work area), steps pure fall physics (`animation/fall.ts`) each frame and moves the window exactly that distance, so it can never overshoot. The behaviour engine has a `falling` state and a `land(impact)` reaction (hard landing: startled, medium: hop, soft: nothing).

## Security model
`contextIsolation` on, `nodeIntegration` off, `sandbox` on, strict CSP injected per mode, IPC allowlist with per-window roles and payload validation, no filesystem access from renderers (VRM files are served only through `deskmate-vrm://<id>` for registered characters), navigation and new windows denied, permissions denied.

## Testing
Pure modules are covered by Vitest (`npm test`). Rendering, window and tray behaviour need a desktop session and are verified manually; see `docs/PHASE-1-NOTES.md` for the current verified / unverified list.
