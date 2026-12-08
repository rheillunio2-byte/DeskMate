# Platform support

Never assume a feature works on a platform unless it has been run there. This table records what has actually been verified.

| Feature | Windows 10/11 | macOS | Linux X11 | Linux Wayland |
| --- | --- | --- | --- | --- |
| Run from source | Run by the author | Untested | Untested | Untested |
| Transparent always-on-top overlay | Reported working (dev run) | Untested | Untested | Likely limited |
| Tray menu | Reported working (dev run) | Untested | Untested | Depends on desktop |
| Drag, click, resize, roam | Written; roaming and newest features not yet confirmed | Untested | Untested | Positioning may be blocked |
| Click-through | Written; not yet confirmed | Untested | Untested | Likely unsupported |
| Launch at login | Installed app only; untested | Installed app only; untested | Not offered | Not offered |
| Installer | Configured (NSIS), **never built or run** | Configured (dmg), never built | Configured (AppImage), never built | n/a |

## Known limitations
- **Wayland:** the compositor may refuse programmatic window positioning, always-on-top and click-through for overlay windows. DeskMate detects Wayland and shows a warning; behaviour is untested.
- **Linux:** a compositing window manager is needed for transparency.
- **macOS:** behaviour over full-screen apps and across Spaces is untested.
- **Multiple monitors:** the companion stays on the display it is on; it does not yet walk across displays. It is always pulled fully on screen after display changes.
- **Window-edge climbing and integration with other apps' windows** are not implemented.
