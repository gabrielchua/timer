# Hackathon Timer

A lightweight presentation timer for live demos and stage sessions. Configure a session length, set warning thresholds, and run a clean public countdown display.

## Features
- Configurable session duration and warning threshold
- Presenter view plus a public display mode (`?view=public`)
- Fullscreen support for stage displays
- Audible warning and final alerts with a mute toggle
- Local storage persistence and sync across tabs
- Keyboard shortcut: press `R` to request a reset

## Usage
1. Open `index.html` directly.

2. Set the session duration and warning threshold, then start the timer.
3. Use the "Open public view" button or append `?view=public` to the URL for a clean display.

## Project structure
- `index.html`: layout and markup
- `src/app.js`: timer logic, storage, and view controls
- `src/styles.css`: visual styling

## License
MIT. See `LICENSE`.
