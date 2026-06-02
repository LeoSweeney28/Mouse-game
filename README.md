# Mouse Dodge

Simple browser-based 2D game where the rendered cursor is the player. Dodge enemies, survive stages, and face a boss each stage.

## Quick Start

- Open [index.html](index.html) in a modern browser (Chrome, Edge, Firefox).
- Or use a simple local server (recommended for some browsers):

```bash
# from project root
python -m http.server 8000
# then open http://localhost:8000
```

## Controls

- Move your mouse to control the blue player shape.
- Click anywhere to start / restart the game.
- Keyboard shortcuts:
	- `F3` — toggle debug panel
	- `B` — toggle debug sandbox (freeze/won't spawn automatically)
	- Number keys `1`-`0` — spawn enemy types (hold Shift to spawn 5)

## File overview

- [index.html](index.html) — main HTML file and UI overlays.
- [style.css](style.css) — global styles and responsive overlay rules.
- [game.js](game.js) — module bootstrap that loads `src/` modules.
- src/
	- core/
		- `config.js` — game tuning parameters and defaults.
		- `utils.js` — small utilities (easing, math helpers, drawing helpers).
	- game/
		- `app.js` — main glue: initializes canvas, state, loop, UI wiring.
		- `update.js` — game simulation step, enemy behavior updates.
		- `render.js` — rendering logic for canvas.
		- `input.js` — input wiring for mouse/keyboard and UI buttons.
		- `ui.js` — DOM helpers for debug chrome, overlays and debug hitboxes.
		- `tutorial.js` — tutorial overlay and slide logic.
		- `state.js` — initial game state factory.
		- `factories.js` — enemy / boss / telegraph / obstacle factories.
	- systems/
		- `rules.js` — enemy tables, shapes, and behavior helpers.
		- `scaling.js` — difficulty and spawn scaling math.

Tests
- `tests/` — Playwright tests used for smoke and integration checks.

## Recent fixes and improvements

- Overlay panels now scroll if viewport is small to avoid clipping.
- Removed the persistent HUD tip to reduce HUD clutter.
- Tutorial progress bar styling improved for better visibility on dark backgrounds.
- Canvas resize now uses a safe `devicePixelRatio` and guards context operations to avoid runtime errors in headless or other non-browser environments.
- Debug panel and test hooks remain available for rapid debugging and Playwright tests.

## Development notes / suggestions

- Keep UI overlays compact and avoid absolute centering transforms that conflict with responsive offsets.
- When adding DOM elements used by runtime code, ensure `document.getElementById(...)` checks exist before using them.
- Use `state.array.length = 0` to clear arrays to preserve references held elsewhere.

## Running tests

Playwright tests are included in `tests/`. To run them you need Node.js and Playwright installed.

```bash
npm install
npx playwright install
npm test
```

If you don't have the project set up as an npm project, you can run the smoke tests manually by opening DevTools and watching for console errors.

## Bug reports

If you hit a console error, please open DevTools → Console, copy the error text and stack trace, and paste it into an issue or here — I'll patch the code accordingly.

---
If you'd like, I can now:
- run the Playwright test suite and fix any failing tests, or
- do a deeper code-quality sweep (linting, more defensive checks).
Tell me which you'd prefer next.
