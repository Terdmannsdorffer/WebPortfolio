# Design log (v3)

One line per card: date, card id, what changed, what was checked. Earlier history (M1 to M5 of the December redesign and before) is in `/DESIGN_LOG.md` at the repo root.

## Conflicts between the build prompt and the code

- The prompt names `src/styles/tokens.css`; the code keeps tokens in `design/tokens.json`, generated into CSS by `src/lib/tokens.ts`. Tokens v3 will extend that file.
- The prompt creates `docs/DESIGN_LOG.md`; a root `DESIGN_LOG.md` already holds the history. v3 logs here and points there.

## Log

- 2026-12-03, M0.1: added `docs/BUILD_PROMPT_V3.md`, `docs/PROGRESS.md`, this log, `docs/CREDITS.md`. Checked: the four files exist.
- 2026-12-03, M0.2: wrote `docs/INVENTORY.md` (Astro 7.4, 8 routes, 3D modules, 12-beat story at 1430 svh desktop, data pipeline, demos). Found two more conflicts: WarpPINN-Fiber was off-limits per earlier instructions (M7.3 plans a page), and the shipped Archivo subset stops at wdth 100 / wght 600, below the poster moment's wdth 125 / wght 850 (the Google Fonts source goes to wdth 125 / wght 900, so `tools/build_fonts.py` can widen it).
- 2026-12-03, M0.3: playwright 1.65.2 + Chromium, sharp, gzip-size (dev deps); `.venv` with numpy, scipy, pyvista 0.49.3, meshio 5.3.5, pillow, matplotlib. ffmpeg missing: question 7. Ignored .venv/, data-raw/, qa/, media/raw/.
- 2026-12-03, M0.4: `window.__fieldReady` set with `__heartReady` on the field's first frame (`src/three/heart.ts`). Added `scripts/qa-screens.mjs`, `lint-design.mjs`, `budget.mjs` (+ `qa-lib.mjs`) and npm scripts. Checked: all three run. lint:design finds 29 (28 raw hex, 1 box-shadow), expected before M3.1. qa:screens draws the live WebGPU field in headed Chromium. Deviations: the scripts default to `http://127.0.0.1:4322` (a dev server holds 4321 here); in Git Bash pass `MSYS_NO_PATHCONV=1` with `--routes`. The existing `npm run check:anti` stays; lint:design is the prompt's list.
