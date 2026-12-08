# Changelog

All notable changes. Items are marked **(unverified)** until they have been run on a real desktop.

## 0.8.0
- Gravity ("stand on the bottom of the screen", on by default): drop your companion anywhere and it falls to the bottom of the usable screen, landing with a "whoa!" after a long drop or a little hop after a medium one, then walks along the floor. On the floor, cursor-following walks sideways and stops under the cursor. Toggle on the Animations screen (unverified on a desktop; the physics and behaviour logic are unit-tested).
- Arrow keys now move between options in every option group (keyboard accessibility).
- "Bring it here" waits for the fall to finish before waving.

## 0.7.0
- Installer readiness: app icon (Windows .ico, PNG for macOS/Linux), tray and window icons, electron-builder configuration (NSIS / dmg / AppImage), renderer-only libraries moved to `devDependencies` so they are not shipped twice, `package:dir` quick check, reuse of the installed Electron binary, uninstall keeps user data (unverified: no installer has been built yet).
- Pinned the data folder and Windows app ID so source and installed builds share settings and the taskbar shows the right icon (unverified).
- Static packaging tests.

## 0.6.0
- First-run onboarding: character, personality, preferences (unverified).
- Settings screen: launch at login (installed app), open-on-start, replay setup, performance, comfort, privacy, reset settings, clear all local data (unverified).
- Fixes: frame-error recovery now works with frame-rate caps; primary display no longer listed twice; imported names are sanitized and a failed library save no longer leaves an orphan file; renderer errors no longer logged twice; tray click opens DeskMate on Windows/Linux; Animations buttons now report when the companion declined an animation.
- CI and release workflows for Windows, macOS and Linux (unverified).

## 0.5.0
- Personalities (Playful, Calm, Mischievous, Curious, Shy, Custom), roaming, performance options, reduced motion (unverified).

## 0.4.x
- Girl, boy, cat and dog characters; 2D pixel-art mode; cursor look-at and follow; recovery tools and diagnostic log (unverified).

## 0.3.0 and earlier
- Customizer, animation system, VRM import and library, overlay, tray and settings window (run by the author on Windows).
