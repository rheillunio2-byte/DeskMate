# Phase 1 notes

## Scope
Desktop shell plus a procedural Three.js placeholder mascot. VRM import, personality engine, SQLite, and cursor awareness are intentionally **not** started.

## What was actually executed (audit session)
The audit environment had **no network access**, so dependencies could not be installed.

| Check | Result |
| --- | --- |
| Read every file in the scaffold | Done |
| TypeScript **syntax** parse of all `src`/`tests` files (`tsc --noResolve`) | 0 parse errors |
| Strict type check + execution of `settings.ts`, `geometry.ts` and their test files | Passed (16 assertions in 2 files) |
| ...but run with a minimal stand-in for `describe/it/expect`, **not Vitest** | Re-run with `npm test` |
| `npm install` | **Not run** (no network) |
| Full `npm run typecheck` (React/Three/Electron types) | **Not run** |
| `npm run build` | **Not run** |
| Launching Electron (overlay, tray, settings, WebGL, dragging) | **Not run** |
| Anything on macOS / Linux | **Not run** |

## Defects found and fixed (static audit)
1. **Overlay would have been opaque navy.** `:root`/`body` painted `#0b1020` on the overlay route. Overlay route now forces transparent backgrounds.
2. **Dev server would likely have shown a blank page.** The strict meta CSP blocks the inline script React Refresh injects. CSP is now injected by a Vite plugin: relaxed for `serve`, strict for `build` (no websocket, `connect-src 'none'`).
3. **Tests tested a copy of the code.** The test file re-declared `normalizeSettings`. Logic moved to `src/main/settings.ts`; tests import it. `loadSettings` previously spread unvalidated JSON (`...parsed`); now fully validated.
4. **No IPC sender validation.** Every channel now checks the sender is one of the app's own windows and the correct role (overlay vs settings), plus payload validation (finite numbers, bounded drag steps).
5. **Windows could navigate/open new windows; permissions not locked.** Added `setWindowOpenHandler(deny)`, `will-navigate` block, deny-all permission handlers.
6. **Overlay could become unreachable** if a saved position or monitor disappeared. Added reachability check at start and on `display-removed`/`display-metrics-changed`.
7. **Position not persisted on Linux** (`moved` is not emitted there). Position is now also saved when dragged via IPC (debounced).
8. **Tray state stale and settings UI out of sync** with tray actions. Tray menu rebuilds on change; state is broadcast to open windows.
9. **Multiple instances** possible. Added single-instance lock.
10. **Character showed its back when walking left** (`rotation.y = PI`). Replaced with a smoothed three-quarter turn.
11. **`scale` setting was ignored** by the renderer; now applied.
12. **Render loop ran at monitor refresh rate** and cancelled only the first rAF id. Now capped at 30 FPS with correct cancellation; drag IPC is coalesced per frame.
13. **Dead UI:** two sidebar entries did nothing. Removed; added a working Quit button. Toggles are real `role="switch"` controls; errors are surfaced; tiny 8-10px text enlarged; focus rings and reduced-motion added.
14. **Tray icon** was 64x64 on all platforms; now resized per platform.
15. The old note about a remote Google Fonts stylesheet was stale: the code loads no remote fonts.

## Known limitations / unverified
- Whole 280x280 overlay captures mouse events even where transparent (it blocks clicks to apps underneath). Click-through is all-or-nothing; per-pixel hit testing is not implemented.
- `setAlwaysOnTop(..., "floating")` behaviour over full-screen apps is unverified on every OS. Windows may need a stronger level.
- Wayland: positioning, always-on-top, and click-through may not work. The UI shows a warning; real behaviour is untested.
- `style-src 'unsafe-inline'` remains in the production CSP until verified against the real build output.
- Electron 33 (and other pinned versions) were chosen without a live compatibility check. Check the current stable Electron and `electron-vite` before relying on them.
- `zustand` is installed but unused until later phases.
- No ESLint/Prettier or CI yet.
- Visual changes (CSS, 3D facing) were made without seeing them rendered.

## Checklist to run on your machine
```bash
npm install
npm run typecheck
npm test
npm run build
npm run dev
```
Then verify by hand: overlay is transparent (no navy square), tray menu entries, closing settings keeps the companion, hide/show, pause/resume, click-through toggle (and turning it off from the tray), dragging, restart restores position, unplugging a monitor, characters walks and turns smoothly.

## Update: user-run results and character rework
Run by the project owner on Windows: `npm install`, `npm run typecheck`, `npm test` (2 files, 16 tests passed under real Vitest), and `npm run build` succeeded. The app then launched via `npm run dev` after the Electron binary was repaired (see troubleshooting below).

Changes after first launch (**visual changes are unverified until seen on screen**):
- Overlay is smaller by default: window size = 200px x scale (previously a fixed 280px). Scale range 0.4-2.0 (80-400px), persisted.
- Resize via the Settings "Companion size" slider (with Reset) or by scrolling over the companion. Resizing keeps the character's feet anchored (bottom-centre).
- Character rebuilt: chibi proportions (large head), toon shading, ink outlines, layered fringe/side locks/ahoge, anime-style eyes with blinking, bow, skirt, legs and arms that swing, breathing, and arms-up/legs-dangle while dragged.
- Click reactions (e.g. waving) are intentionally left for Phase 4.

### Troubleshooting: "Electron uninstall"
If `npm run dev` reports `Electron uninstall`, `node_modules/electron/path.txt` is missing because the binary download or extraction did not finish (blocked install script, antivirus quarantine, or interrupted download). Reinstall with `npm install electron --save-dev --foreground-scripts`, check Windows Security protection history, or extract the cached zip from `%LOCALAPPDATA%\electron\Cache` into `node_modules/electron/dist` and write `electron.exe` into `path.txt`.

## Phase 2 (VRM runtime): written, NOT yet run
Added (all unverified on a real desktop and against a real VRM until you run them):
- Pure, unit-tested modules: `src/main/vrm-metadata.ts` (GLB/VRM 0.x + 1.0 inspection) and `src/main/characters.ts` (library with validation, corruption recovery, path hardening).
- Main process: native file picker, import (validation, size limits, copy into library), rename/remove/set-active, thumbnails, and a `deskmate-vrm://` protocol that serves only registered library files.
- Renderer: avatar abstraction (built-in chibi or VRM), `loadVrm` (GLTFLoader + VRMLoaderPlugin), VRM avatar with procedural idle/walk, blink, look-at, preview component, Characters screen (cards, preview, metadata, runtime report, rename, remove, use).
- Library is a JSON index, not SQLite yet (avoids native-module rebuild risk); the `CharacterLibrary` class is the swap point.
- New dependency: `@pixiv/three-vrm`. Run `npm install`. Its exact API calls (`VRMUtils.combineSkeletons`, `rotateVRM0`, `getNormalizedBoneNode`, `expressionManager`, `lookAt.target`) were written from the library's documented v3 API without being able to compile against it, so expect possible type errors on first `npm run typecheck`.

## Phase 3 + customizer: written, NOT yet run
Unit-tested (executed): 76 assertions across 6 files on a stand-in runner, strict type check of all pure modules. Everything involving Three.js/React/Electron is unverified until you run it.

- **Animation system.** `behavior/behaviorEngine.ts` is a deterministic state machine (injectable RNG, cooldowns, weighted choices, drag/pause overrides, poke reactions). `animation/pose.ts` is a rig-agnostic pose solver and `animation/driver.ts` blends it with frame-rate-independent smoothing. Both the built-in chibi and VRM models read the same pose, so every animation works for both.
- **Animations:** idle, walk, look around, wave, stretch (with yawn), sit, sleep (wakes with a stretch), jump, startled, shy, plus dragged and paused. Click the companion to poke it (random reaction, wakes a sleeper). After being put down it sometimes hops.
- **Animations screen:** play any animation on the desktop companion; toggle autonomous behaviour.
- **Customize screen:** 5 color palettes, 5 skin tones, custom colors for hair/eyes/outfit/skirt/accent, 5 hair styles, hair sprig toggle, 6 accessories (none, cat ears, headphones, glasses, beret, bow), Randomize, Reset, live preview with animation buttons. Changes apply to the desktop companion within ~100 ms and persist. Applies to the built-in companion only; VRM models are shown as authored.
- Validation: all colors must be `#rrggbb`, styles/accessories come from allowlists, IPC payloads are re-validated in the main process.

Unverified / likely to need tuning when you first see it:
- Pose angles and hair/accessory placements were calculated, not seen. Expect to adjust positions (e.g. headphone band, beret, bow, long hair, twin tails, ponytail).
- VRM sitting (knee bend sign, hip drop) and the elbow/waving bend are assumptions about normalised bone axes.
- Walking range is still the overlay window width; true screen-wide walking, edge snapping and multi-monitor movement are still to come.
- Personalities (Phase 5) will plug into `BehaviorConfig` (weights, durations, cooldowns); not implemented yet.

## Phase 4 round: characters, 2D/3D, cursor: written, NOT yet run
Executed: 96 assertions across 6 files (stand-in runner), strict type check of all pure modules, and a stub-based type check of the renderer (loose stubs for React/Three/lucide/three-vrm; it found no errors in my own code, only stub artifacts). Everything involving real Three.js/Electron is unverified until you run it.

- **Characters:** girl, boy, cat, dog (built-in, procedural). Boy: shorts, tie, spiky/short hair. Cat/dog: stand upright on the same skeleton, with ears, muzzle, tail, hoodie; fur colour = "skin", markings = "hair". Switching character applies a starter palette. Animals support glasses/beret/bow only; people support all accessories (boys cannot have twin tails).
- **2D / 3D:** Customize > Look. 3D is lit and turns in depth. 2D is flat, unshaded, flips horizontally and leans into movement; same animations. For VRM models, 2D squashes depth into a flat cut-out (experimental; spring bones under squash are unverified).
- **Cursor:** main process polls `screen.getCursorScreenPoint()` at 10 Hz only while visible, unpaused and a cursor option is on, sends only the offset from the companion. Look-at: head (and eyes for VRM) glance toward the cursor; in 3D the body turns slightly. Follow: occasionally walks the whole window toward a distant cursor (>260 px), stops within 130 px and often waves; gives up after 10-16 s; 40 s cooldown. Stays on the current display. Toggle both on the Animations screen. See `docs/PRIVACY.md`.

Likely tuning needed: cat/dog feature placement (ears, muzzle, whiskers, tail), boy proportions, 2D flip/lean feel, follow speed, and whether window-follow feels smooth over IPC at 30 FPS.

## Round: pixel-art 2D + "can't see my companion" fixes (written, NOT yet run)
Executed: 111 assertions across 7 test files (stand-in runner) and strict type checks; renderer type-checked only against loose library stubs (no unused variables/undefined names found). Rendering and window behaviour remain unverified.

**Reported bug: companion not visible even after restarting.** Cause not confirmed (not reproduced here). Real defects found and fixed while investigating:
- On startup the saved position was accepted if >= 80 px of the window overlapped a display. The character sits in the window's centre, so a companion dragged or walked mostly off an edge was restored "reachable" but effectively invisible, and stayed that way after every restart. Startup, display changes and resizing now use `keepInside` (window fully inside a work area). Following (automatic movement) is always fully on-screen. Dragging may still overhang a little, but is corrected on the next start.
- Added recovery: **Bring it here** button (Overview) and **Bring Companion Here** (tray) show, resume, reset size to 100% and centre the companion, then wave.
- Added diagnostics: a local log (`<userData>/logs/deskmate.log`, rotating at 512 KB, never uploaded) recording startup info (version, platform, displays, style, overlay bounds), position corrections, renderer errors and crashes. **Open log folder** button on Overview.
- The overlay now recovers from a per-frame error: report once, rebuild the character, then fall back from 2D to 3D. A crashed overlay renderer reloads (max 3 times).

**2D is now pixel art.** The 2D scene renders into a low-resolution buffer (whole-number pixel size, >= 2 CSS px) shown with nearest-neighbour scaling, with anti-aliasing off, movement snapped to the pixel grid and 24 FPS. Pixel size: Fine / Medium / Chunky (Customize). Switching 2D/3D swaps the WebGL renderer (anti-aliasing cannot be toggled on a live context).

## Round: personalities, roaming, performance and accessibility (written, NOT yet run)
Executed: 137 assertions across 8 test files (stand-in runner) + strict type checks; renderer type-checked against loose library stubs (no real findings). Rendering, window movement and the new screens are unverified on a desktop.

- **Personalities (Phase 5):** Playful, Calm, Mischievous, Curious, Shy and Custom (five sliders). `buildConfig` maps traits to real tuning: idle/walk/look/sit/nap durations, what it does after idle (weights), cooldowns, click reactions, nap chance, walking speed, how strongly it looks at the cursor, and (mischievous) sudden direction changes plus fake startles. Tests simulate an hour of behaviour per personality and assert measurable differences (e.g. playful hops/waves more than calm; calm rests >2x more; shy looks away >3x more and visits the cursor <half as often; each custom slider moves what its label says).
- **Personality screen:** pick a personality, view or edit its traits, and see "what to expect in an hour" computed by simulating the engine.
- **Roaming:** while walking, the whole window moves along the real screen (stays on the current display, whole window always on-screen) and turns around at the edges (main reports how far it actually moved). Toggle: Animations > Roam around the screen. Off = old in-window stroll.
- **Performance screen:** 30/60 FPS (3D), low-performance mode (15 FPS, 1x resolution), reduced motion (no hops/startles, ~55% movement size, slower walking). Pixel mode stays at 24 FPS.
- Behaviour settings persist (`personality`, `roam`, `fpsLimit`, `lowPerformance`, `reducedMotion`).

Not done yet: onboarding flow, true multi-monitor roaming (stays on one display), SQLite, packaging/installers and CI workflows, language-ready structure, keyboard-only navigation audit.
