# Installation

> **Status:** DeskMate has been run from source on Windows by its author. Installers (`npm run package`) and macOS/Linux builds have **not** been built or tested yet. Treat the sections below for those as instructions, not verified results.

## Run from source (all platforms)
Requirements: Node.js 20 or newer, Git (optional).

```bash
npm install
npm run dev      # development: opens the settings window and the companion
```

Other commands:

| Command | What it does |
| --- | --- |
| `npm run typecheck` | TypeScript check |
| `npm test` | Unit tests (Vitest) |
| `npm run build` | Production build into `out/` |
| `npm run preview` | Run the production build |
| `npm run package` | Build an installer into `release/` for the current OS |

### Windows (PowerShell)
```powershell
npm install
npm run dev
```
If you see `Electron uninstall`, the Electron binary did not finish installing. `npm run dev` runs `scripts/ensure-electron.cjs` first, which repairs it from Electron's download cache; to run it manually: `node scripts/ensure-electron.cjs`. If extraction keeps failing, check your antivirus protection history for a removed `electron.exe`.

### macOS / Linux
Same commands. Installers: `.dmg` on macOS, `.AppImage` on Linux, built by `npm run package` on that OS (untested). On Linux you need a compositing window manager for the transparent overlay; see `PLATFORM_SUPPORT.md` for Wayland limits.

## Build an installer
> **Status: not yet built or tested.** The configuration is in place and checked by static tests, but nobody has run `npm run package` yet. Expect to fix small things on the first run and tell the maintainers what you hit.

```powershell
npm run package:dir   # quickest check: builds release\win-unpacked\DeskMate.exe (no installer)
npm run package       # builds release\DeskMate-Setup-<version>.exe (NSIS installer)
```

Other platforms build their own format on that OS: `.dmg` (macOS) and `.AppImage` (Linux). Builds are **unsigned**.

How it is set up
- electron-builder packages `out/` (the compiled app) and `assets/`. Renderer libraries (React, Three.js, three-vrm, ...) are bundled by Vite, so they live in `devDependencies` and are not shipped a second time.
- It reuses the Electron binary already in `node_modules/electron/dist` (`build.electronDist`), so there is no second download. If electron-builder complains about it, delete that one line from `package.json` and let it download Electron itself.
- App icon: `build/icon.ico` (Windows), `build/icon.png` (macOS and Linux; macOS converts it). Replace them with your own artwork if you like.
- Installing and uninstalling never touches your data (see below).

### Windows problems you may hit
| Symptom | Fix |
| --- | --- |
| `Cannot create symbolic link : A required privilege is not held by the client` while extracting `winCodeSign` | Turn on **Developer Mode** (Settings > System > For developers) or run PowerShell **as Administrator** once, delete `%LOCALAPPDATA%\electron-builder\Cache`, and run again. |
| Download errors for NSIS / winCodeSign on the first run | The first build needs internet. Retry, or check proxy/antivirus. |
| `Electron uninstall` | `node scripts/ensure-electron.cjs` (also runs automatically before packaging). |
| "Windows protected your PC" when you run the installer | Normal for unsigned installers: **More info > Run anyway**. Removing this warning requires a paid code-signing certificate. |

### After installing, check
App icon in the taskbar and tray; the companion appears; Settings opens; importing a VRM works; settings persist after quitting from the tray and reopening; "Start when I sign in" appears and works (only in the installed app); uninstalling keeps your data.

## Where DeskMate keeps its data
Settings, your imported characters (copies), thumbnails and the log live in one folder: `%APPDATA%\deskmate` on Windows, `~/Library/Application Support/deskmate` on macOS, `~/.config/deskmate` on Linux. DeskMate pins this location, so running from source and the installed app share the same data. "Clear all local data" in Settings removes it; uninstalling does not.
