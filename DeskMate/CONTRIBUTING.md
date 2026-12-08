# Contributing

Thanks for helping! A few ground rules keep the project healthy.

1. **Set up:** `npm install`, then `npm run dev` (see `docs/INSTALLATION.md`).
2. **Before opening a pull request:** `npm run typecheck`, `npm test` and `npm run build` must pass.
3. **Keep logic testable.** Put decisions (settings, behaviour, geometry, validation) in pure modules under `src/shared`, `src/main` (no Electron imports) or `src/renderer/src/behavior|animation`, and add Vitest tests. See `docs/ARCHITECTURE.md`.
4. **Security first.** Do not widen the preload API, expose raw `ipcRenderer`, give renderers file-system access, or loosen the CSP without discussing it. All IPC payloads are validated in the main process.
5. **Be honest in docs.** Do not claim a platform or feature works unless it was actually run there; update `docs/PLATFORM_SUPPORT.md` with what you verified.
6. **Privacy.** DeskMate must not record keystrokes, screenshots, browsing activity or cursor history. See `docs/PRIVACY.md`.
7. **Models and art.** Never commit third-party VRM models or assets without permission.

By contributing you agree your work is released under the MIT license.
