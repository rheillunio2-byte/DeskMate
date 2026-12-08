# Privacy

DeskMate runs entirely on your computer. It has no accounts, no analytics and no network access in the packaged app (the production Content Security Policy only allows local resources).

## What is stored
- Settings (look, size, position, toggles) in `settings.json` in the app's data folder.
- Imported VRM models are **copied** into the app's data folder (`library/models`) and never uploaded. Removing a character deletes the copy.

## Cursor awareness (Look at my cursor / Follow my cursor)
- Only the mouse pointer's **position relative to your companion** is read, about 10 times per second.
- It runs only while the companion is **visible and not paused**, and only if at least one cursor option is on. Turning both off stops all cursor reading.
- Nothing is recorded, logged, stored or sent anywhere. No keystrokes, screenshots, window contents, browser contents or activity history are ever read.
- Following stays on the screen the companion is on.

## Imported models
Models are shown as their creators made them. Respect each model's license; DeskMate displays the license and creator when the file provides them but does not enforce terms.
