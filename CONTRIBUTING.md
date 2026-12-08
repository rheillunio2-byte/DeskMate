# Contributing to DeskMate

Thanks for wanting to help give desktops a little more life! This guide explains how to set up, what we expect from a change, and where things live. Everyone is welcome, including first-time contributors.

By taking part you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Table of contents
1. [Ways to help](#ways-to-help)
2. [Set up](#set-up)
3. [How the code is organised](#how-the-code-is-organised)
4. [Making a change](#making-a-change)
5. [Recipes](#recipes)
6. [Testing](#testing)
7. [Ground rules](#ground-rules)
8. [Reporting bugs](#reporting-bugs)
9. [Pull request checklist](#pull-request-checklist)
10. [Licence](#licence)

## Ways to help
- **Test on a real desktop.** Most of DeskMate is verified only by unit tests. Running it on macOS or Linux, or on a second monitor, and reporting what you see is hugely valuable (add what you verified to `docs/PLATFORM_SUPPORT.md`).
- **Report bugs** with a log (see [Reporting bugs](#reporting-bugs)).
- **Fix an issue or build a roadmap item**: multi-monitor walking, sitting on window edges, SQLite storage, language support, end-to-end tests.
- **Improve docs and artwork.** Real screenshots and a demo GIF are still placeholders in the README.
- **Design** new animations, accessories, hair styles or personalities.

## Set up
Requirements: **Node.js 20 or newer**.

```bash
git clone https://github.com/<your-username>/DeskMate.git
cd DeskMate
npm install        # run this before the first `npm run dev`
npm run dev        # opens the settings window and the companion
```

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development app with hot reload |
| `npm run typecheck` | TypeScript (strict) |
| `npm test` | Unit tests (Vitest) |
| `npm run build` | Production build into `out/` |
| `npm run preview` | Run the production build |
| `npm run package:dir` | Quick packaging check (unpacked app) |
| `npm run package` | Build an installer for your OS |

Troubleshooting:
- **`Electron uninstall`**: the Electron binary did not finish installing. Run `node scripts/ensure-electron.cjs` (it also runs automatically before `dev`).
- **Can't see the companion**: open DeskMate from the tray and press **Bring it here**.
- **Logs**: Overview screen, **Open log folder**.
- The README graphics are generated: `python3 scripts/build-readme-images.py` (standard library only).

## How the code is organised
Read [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) first. In short:

```text
src/main/            Electron main process: windows, tray, IPC, settings, geometry, character library
src/preload/         the small allowlisted bridge exposed to the UI
src/shared/          pure types + validation used by main AND renderer
src/renderer/src/
  behavior/          behaviour state machine, personality tuning, headless simulation   (pure)
  animation/         pose solver, animation driver, fall physics                         (pure)
  avatars/           girl/boy, cat/dog and VRM avatars: map the pose onto a skeleton
  rendering/         3D and pixel-art stage renderer
  vrm/               VRM loading
  components/        overlay scene and settings screens
tests/               Vitest unit tests
```

**The key rule:** decisions live in *pure* modules (no Electron, React or Three.js imports) so they can be unit-tested. Rendering and windows stay thin.

## Making a change
1. Fork the repo and create a branch: `git switch -c fix/short-description` or `feat/short-description`.
2. Make small, focused commits with clear messages (`Fix tray click on Windows`, not `updates`).
3. Add or update tests for any logic you touch.
4. Run `npm run typecheck`, `npm test` and `npm run build`. All three must pass.
5. Update the docs you affected, including `CHANGELOG.md` (mark anything you could not run on a real desktop as **unverified**).
6. Open a pull request describing **what changed, why, and how you tested it**. Screenshots or a short clip help for visual changes.

## Recipes

### Add or change an animation
1. If it needs a new behaviour state, add it to `BehaviorState` and the config tables in `behavior/behaviorEngine.ts` (durations, cooldowns, weights) and decide how it is entered.
2. Describe the pose in `animation/pose.ts` (`solvePose`): it returns rig-agnostic numbers (radians and world units), so **every** character, including imported VRM models, gets it for free. Check the conventions in the file header (the character faces +Z, negative x rotation is forward).
3. Add tests in `tests/behavior.test.ts` (values are finite, expected limbs move, transitions and cooldowns behave).
4. Add a button for it in `components/AnimationsView.tsx` and a name in `shared/animations.ts` if it should be playable by hand.

### Change or add a personality
Personalities are **trait values**; `behavior/personalityConfig.ts` turns them into real tuning. Edit `shared/personality.ts` for the traits and descriptions and add a simulation test in `tests/personality.test.ts` that proves the difference is measurable. Personalities must change behaviour, never be labels.

### Add a hair style or accessory
1. Add it to the lists and the supported-for-character rules in `shared/appearance.ts` (and a validation test).
2. Build the geometry in `avatars/proceduralChibi.ts` (or `proceduralAnimal.ts`) and toggle its visibility in `applyAppearance`.
3. Add its label in `components/CustomizeView.tsx`.

### Add a setting
1. Add the field, default and validation to `src/main/settings.ts` and a test in `tests/settings.test.ts`.
2. Add an IPC handler in `src/main/index.ts` that **validates its payload**, expose it in `src/preload/index.ts`, and type it in `src/renderer/src/types.ts`.
3. Apply it in the overlay (`components/CompanionScene.tsx`) and/or a settings screen.

## Testing
- `npm test` runs Vitest over `tests/`. Prefer many small, deterministic tests: inject randomness (the engine takes an `rng`), use fixed seeds, and avoid timers.
- Test the behaviours that matter, not the implementation: validation of untrusted input, state transitions and cooldowns, geometry on simulated displays (including negative coordinates), corrupted files, and measurable differences between personalities.
- Rendering, window and tray behaviour need a desktop session. Describe what you ran and on which OS in your pull request.
- **Never claim a test passed, or a platform works, unless you actually ran it.**

## Ground rules
- **Security first.** Keep `contextIsolation` on, `nodeIntegration` off and `sandbox` on. Do not expose raw `ipcRenderer`, widen the preload API, give the renderer file-system access, or loosen the Content Security Policy without discussing it first. Every IPC payload is validated in the main process, and each channel checks which window sent it.
- **Privacy.** DeskMate must not record keystrokes, screenshots, browsing or application activity, or cursor history. Cursor awareness uses only the pointer's position relative to the companion. See [`docs/PRIVACY.md`](docs/PRIVACY.md).
- **Honest docs.** Do not invent screenshots, badges, results or platform claims. Mark unverified work as unverified.
- **Keep it light.** No new dependencies without a reason and a discussion. Performance matters: avoid allocating in the render loop, clean up listeners and timers, and dispose Three.js resources when replacing a model.
- **Accessibility.** Keep controls keyboard-operable with visible focus, give icon buttons accessible names, and respect reduced motion.
- **Models and art.** Never commit third-party VRM models or artwork without permission and a compatible licence.
- **Strict TypeScript**, small modules, and comments that explain *why*.

## Reporting bugs
Please open an issue with:
- what you expected and what happened (screenshots or a short clip help);
- your OS and version, whether you run from source or an installer, and your DeskMate version (shown on the Overview screen);
- steps to reproduce, and whether it happens with a fresh settings reset;
- the **log**: Overview screen, **Open log folder**, then attach `deskmate.log` (it stays on your computer unless you share it).

For security problems, do **not** open a public issue. Follow [`SECURITY.md`](SECURITY.md).

## Pull request checklist
- [ ] `npm run typecheck`, `npm test` and `npm run build` pass
- [ ] New logic has tests, and pure logic stays free of Electron/React/Three.js imports
- [ ] IPC payloads are validated in the main process
- [ ] No new tracking of user activity; privacy docs still accurate
- [ ] Docs and `CHANGELOG.md` updated, with anything unverified marked as such
- [ ] I described how I tested it and on which OS

## Licence
By contributing you agree that your contribution is released under the project's [MIT License](LICENSE).
