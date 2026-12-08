# Security

## Reporting a vulnerability
Please report security problems privately to the project maintainers (open a private security advisory on the repository) instead of a public issue. Include steps to reproduce and the affected version. We aim to acknowledge reports promptly.

## Design
- Renderers run with `contextIsolation` on, `nodeIntegration` off and `sandbox` on, behind a minimal preload allowlist.
- Every IPC channel checks the sender window and role and validates its payload in the main process.
- Renderers have no file-system access. Imported VRM models are copied into DeskMate's own folder and served only through a private `deskmate-vrm://<id>` protocol for registered characters.
- A strict Content Security Policy is applied per mode; navigation and new windows are denied; permission requests are denied.
- VRM files are inspected by reading only their header and JSON description; size limits apply.
- No network access in the packaged app, no telemetry.

## Known gaps
The app has not had an independent security review, and the production CSP still allows inline styles. Dependency versions have not been audited for the current date; run `npm audit` and update Electron regularly.
