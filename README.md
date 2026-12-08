<p align="center">
  <img src="images/readme-hero.svg" alt="DeskMate: a little life on your desktop." width="860">
</p>

<p align="center">
  <b>A tiny animated friend that lives on your screen.<br>Customize it, give it a personality, and watch it walk, nap, wave and follow your cursor.</b>
</p>

<p align="center">
  <img alt="Electron" src="https://img.shields.io/badge/Electron-desktop-3b3680?style=flat-square&logo=electron&logoColor=white">
  <img alt="React" src="https://img.shields.io/badge/React-UI-3b3680?style=flat-square&logo=react&logoColor=white">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3b3680?style=flat-square&logo=typescript&logoColor=white">
  <img alt="Three.js" src="https://img.shields.io/badge/Three.js-3D%20%2B%20VRM-3b3680?style=flat-square&logo=threedotjs&logoColor=white">
  <img alt="Vite" src="https://img.shields.io/badge/Vite-build-3b3680?style=flat-square&logo=vite&logoColor=white">
  <img alt="Local and private" src="https://img.shields.io/badge/data-local%20only-7f6fe0?style=flat-square">
  <img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-7f6fe0?style=flat-square">
</p>

<p align="center">
  <a href="#-overview">Overview</a> ·
  <a href="#-features">Features</a> ·
  <a href="#-meet-the-companions">Companions</a> ·
  <a href="#-screenshots">Screenshots</a> ·
  <a href="#-getting-started">Getting started</a> ·
  <a href="#-how-it-works">How it works</a> ·
  <a href="#-privacy">Privacy</a> ·
  <a href="#%EF%B8%8F-known-limitations">Limitations</a> ·
  <a href="#-roadmap">Roadmap</a> ·
  <a href="#-contributing">Contributing</a>
</p>

---

## 🔭 Overview

DeskMate puts a small animated companion on your desktop. It lives in its own transparent, always-on-top window, so it can wander along the bottom of your screen, fall when you drop it, glance at your cursor and wander over to say hi. Pick one of four built-in characters (girl, boy, cat, dog) and customize it, or import your own **VRM** model. Choose a **personality** that changes how it actually behaves, and view it in **3D** or as chunky **pixel art**.

Everything runs on your computer. There are no accounts, no analytics and no network access in the packaged app.

> **Honest status.** DeskMate is in active development. The pure logic (settings, behaviour, personalities, physics, geometry, VRM inspection) is covered by unit tests. The desktop app has been run from source on **Windows** by the author; the newest features (roaming, gravity, onboarding, installer) are written but not yet confirmed on a real desktop, and macOS and Linux are untested. Installers are configured but have **never been built**. See [Known limitations](#%EF%B8%8F-known-limitations) and [`docs/PLATFORM_SUPPORT.md`](docs/PLATFORM_SUPPORT.md).

## ✨ Features

**A real desktop companion**
- Transparent, frameless, always-on-top overlay. Closing the settings window never closes your companion.
- System tray menu: open, show or hide, pause or resume, bring it back, click-through, quit.
- Drag it to move it, click it to say hi, scroll over it to resize it (40% to 200%).
- **Gravity:** let go of it mid-screen and it falls to the bottom, landing with a "whoa!" after a long drop, then walks along the floor.
- **Roaming:** it strolls along your real screen and turns around at the edges.
- **Cursor awareness:** it glances toward your pointer and sometimes walks over to it. You can switch both off.
- Always pulled fully back on screen after display changes, plus a **Bring it here** recovery button and a local diagnostic log.

**Characters and customization**
- Four built-in companions: **girl, boy, cat and dog**.
- Five colour palettes, skin tones or fur colours, custom colour pickers, hair styles (fringe, twin tails, long, ponytail, short, spiky), a hair sprig toggle, and accessories (cat ears, headphones, glasses, beret, bow). Randomize and reset included.
- **Import your own VRM** (0.x and 1.0 as far as `@pixiv/three-vrm` supports). Files are validated, copied into DeskMate's own folder, previewed, and never uploaded. Creator and licence information is shown when the model provides it.

**Two looks**
- **3D:** soft toon shading with ink outlines; it turns as it walks.
- **2D pixel art:** the scene is rendered at low resolution and scaled with hard edges, with whole-pixel movement. Choose Fine, Medium or Chunky pixels.

**Animations and behaviour**
- Idle, walk, look around, wave, stretch (with a yawn), sit, sleep, jump, startled, shy, follow-the-cursor, being picked up, and falling.
- A deterministic **behaviour state machine** with cooldowns and weighted choices, so it feels spontaneous without becoming annoying. Every animation also works on imported VRM models.

**Personalities that change behaviour**
- Playful, Calm, Mischievous, Curious, Shy, or **Custom** (five sliders: playfulness, activity, curiosity, sociability, energy).
- Personalities tune real probabilities: how long it idles, how often it walks, waves, hops, naps and looks around, how it reacts to clicks, how fast it walks, and how often it visits your cursor.
- The Personality studio shows **what to expect in an hour**, measured by simulating the behaviour engine.

**Comfort, performance and privacy**
- 30 or 60 FPS, a low-performance mode, and **reduced motion** (no hops or startles, gentler movement).
- First-run onboarding, launch at sign-in (installed app), reset settings, and clear all local data.
- Arrow-key navigation in every option group, visible focus rings, reduced-motion respect.

<p align="center">
  <img src="images/gravity.svg" alt="Animated illustration: a cursor lets go of the companion, which falls to the bottom of the screen, lands with a whoa, then walks away." width="860">
</p>

## 🐾 Meet the companions

<p align="center">
  <img src="images/characters.svg" alt="Animated illustration of the girl, boy, cat and dog companions, and a pixel-art cat." width="860">
</p>

> The animated graphics in this README are original illustrations, not screenshots. They respect `prefers-reduced-motion` and show a still frame when motion is reduced.

## 🖼 Screenshots

The images below are **placeholders**. Replace each with a real screenshot (save it under `images/` and update the path) once you have one. Nothing here is invented.

<table>
  <tr>
    <td width="50%"><b>Overview</b><br><img src="images/placeholder-overview.svg" alt="Placeholder for an Overview screenshot"></td>
    <td width="50%"><b>Customize</b><br><img src="images/placeholder-customize.svg" alt="Placeholder for a Customize screenshot"></td>
  </tr>
  <tr>
    <td width="50%"><b>Personality studio</b><br><img src="images/placeholder-personality.svg" alt="Placeholder for a Personality studio screenshot"></td>
    <td width="50%"><b>Animations</b><br><img src="images/placeholder-animations.svg" alt="Placeholder for an Animations screenshot"></td>
  </tr>
  <tr>
    <td colspan="2"><b>Demo</b><br><img src="images/placeholder-demo.svg" alt="Placeholder for a demo GIF or video"></td>
  </tr>
</table>

## 🚀 Getting started

Requires **Node.js 20 or newer**. Run the commands in the folder that contains `package.json`.

```bash
git clone https://github.com/<your-username>/DeskMate.git
cd DeskMate
npm install
npm run dev
```

The settings window opens, your companion appears near the bottom-right of the screen, and a tray icon appears (on Windows it may be under the `^` arrow). On first run a short setup helps you choose a character, personality and preferences.

| Command | What it does |
| --- | --- |
| `npm run dev` | Start in development (repairs a half-installed Electron binary first) |
| `npm run typecheck` | TypeScript check |
| `npm test` | Unit tests (Vitest) |
| `npm run build` | Production build into `out/` |
| `npm run preview` | Run the production build |
| `npm run package:dir` | Quick packaging check: an unpacked app in `release/` |
| `npm run package` | Build an installer into `release/` for the current OS |

**Run `npm install` before `npm run dev`.** If you see `Electron uninstall`, run `node scripts/ensure-electron.cjs` (it also runs automatically before `dev`). **Can't see your companion?** Open DeskMate from the tray icon and press **Bring it here**. Still stuck? **Open log folder** on the Overview screen and share `deskmate.log` when you report it.

Installer notes, Windows pitfalls (symbolic-link error, SmartScreen) and where your data lives are in [`docs/INSTALLATION.md`](docs/INSTALLATION.md).

### Using your own VRM model
1. Open **Characters**, then **Import VRM**, and choose a `.vrm` file (up to 150 MB).
2. DeskMate validates it, shows its creator, licence and what it supports (bones, expressions, spring bones, look-at), and copies it into its own folder.
3. Preview it, then choose **Use this character**.

Only import models you have the rights to use, and respect each model's licence. DeskMate bundles no third-party models. See [`docs/VRM_COMPATIBILITY.md`](docs/VRM_COMPATIBILITY.md).

## 🧠 How it works

DeskMate has three kinds of code: the Electron **main process** (windows, tray, IPC, cursor polling, display handling), two **renderer windows** sharing one React and Three.js bundle (the overlay and the settings UI), and **pure shared logic** with no Electron, React or Three.js dependency, so it can be unit-tested.

```text
settings window ──IPC (validated)──▶ main process ──state──▶ overlay window
                                                               │
        personality ─▶ BehaviorEngine ─▶ pose solver ─▶ avatar (chibi, cat, dog or VRM)
```

- **Behaviour** decides *what* to do (a state machine with cooldowns and injectable randomness).
- **The pose solver** decides *how that looks*, as rig-agnostic numbers, so each new animation works for every character.
- **Avatars** only translate those numbers onto their own skeleton.

Details are in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## 🔒 Privacy

- No accounts, analytics, telemetry or uploads. Imported models are copied locally and never leave your computer.
- Cursor awareness reads only the pointer's **position relative to your companion**, about ten times a second, **only while it is visible and not paused**, and never records or stores it. No keystrokes, screenshots, window contents or browsing activity are ever read.
- Renderers have no file-system access. Models are served only through a private `deskmate-vrm://` protocol for characters you imported.

Full details: [`docs/PRIVACY.md`](docs/PRIVACY.md) and [`SECURITY.md`](SECURITY.md).

## 🧰 Technology stack

Electron · React · TypeScript (strict) · Three.js · `@pixiv/three-vrm` · Vite with `electron-vite` · Vitest · electron-builder. Settings and the character library are stored as local JSON files.

## 🗂 Project structure

```text
DeskMate/
├── src/
│   ├── main/          Electron main process: windows, tray, IPC, settings, geometry, character library
│   ├── preload/       the small, allowlisted bridge exposed to the UI
│   ├── shared/        pure types and validation (appearance, personality, animations, pixel plan)
│   └── renderer/src/
│       ├── behavior/    behaviour state machine, personality tuning, headless simulation
│       ├── animation/   pose solver, animation driver, fall physics
│       ├── avatars/     built-in characters and the VRM avatar
│       ├── rendering/   3D and pixel-art stage renderer
│       ├── vrm/         VRM loading
│       └── components/  overlay scene and settings screens
├── tests/             Vitest unit tests
├── scripts/           ensure-electron.cjs (repairs a half-installed Electron)
├── build/  assets/    app icons
├── docs/              architecture, installation, platform support, privacy, VRM compatibility
└── .github/workflows/ CI and installer builds
```

## ⚠️ Known limitations

- **Mostly unverified on real desktops.** Tests cover pure logic, not rendering, window movement or the tray. Expect rough edges, especially in newer features.
- **Platforms:** Windows is the only platform it has been run on. macOS and Linux are untested. On Wayland the compositor may block overlay positioning, always-on-top and click-through (a warning is shown). Linux needs a compositing window manager for transparency.
- **Installers** are configured (NSIS, dmg, AppImage) but have never been built, and will be unsigned (Windows SmartScreen and macOS Gatekeeper will warn).
- **One display at a time:** your companion stays on the screen it is on and does not yet walk across monitors.
- **VRM in 2D mode** flattens the model's depth; it is experimental and spring-bone behaviour under that is untested. Sitting and waving on VRM models rely on assumptions about bone axes and may look off for some models.
- **Storage** is local JSON, not a database. Everything is English-only for now.
- Window-edge climbing and integration with other applications' windows are not implemented.

## 🛣 Roadmap

- Walking across multiple monitors
- Confirm and polish gravity, roaming and cursor-following on real desktops
- Built and verified installers (and signing) for Windows, macOS and Linux
- Sitting on window edges
- SQLite storage, with safe migrations
- Language support
- Automated end-to-end tests of the desktop app

## ❓ FAQ

**Does it send my data anywhere?** No. There are no accounts and no network access in the packaged app.

**Can I use my own character?** Yes. Import a VRM model, or customize the built-in girl, boy, cat or dog.

**Why did my companion disappear?** Use **Bring it here** (Overview screen or tray menu). DeskMate also pulls it back fully on screen at startup and after display changes.

**Will it slow my computer down?** It only draws while visible and pauses drawing when hidden. Use low-performance mode (15 FPS) on older machines or batteries.

## 🤝 Contributing

Contributions are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) first.

## 📄 License and attribution

Released under the [MIT License](LICENSE). Third-party libraries (Electron, React, Three.js, `@pixiv/three-vrm`, Vite, and others) keep their own licences; see each package's `LICENSE` in `node_modules`. The animated illustrations and the app icon are original artwork. DeskMate bundles no third-party character models.
