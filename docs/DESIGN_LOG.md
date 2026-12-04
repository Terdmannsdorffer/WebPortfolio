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
- 2026-12-03, M0.5: baseline measured (below). Added `scripts/qa-sheet.mjs` (contact sheet of one qa folder) to look at whole scrolls.

## Baseline (2026-12-03, build of a237f20 + M0.4, `astro preview` on 127.0.0.1:4322, no compression on the local server)

**Lighthouse, home** (Lighthouse via npx, Playwright Chromium 1255, headless=new)

| | Perf | A11y | BP | SEO | LCP | CLS | TBT |
|---|---|---|---|---|---|---|---|
| Desktop | 100 | 100 | 100 | 100 | 0.3 s | 0.011 | 0 ms |
| Mobile | 93 | 100 | 100 | 100 | 0.8 s | 0.017 | 300 ms |

Mobile TBT 300 ms is over the desktop-only 200 ms target's spirit; watch it.

**Budget** (`npm run budget`, gzip sizes, 8 s idle, no scroll)

| Page | JS before 3D | 3D chunk | Transfer |
|---|---|---|---|
| / phone | 23.0 KB | 225.7 KB | 690.6 KB (p030 257.3 KB, occluder 44.4 KB) |
| / desktop | 23.0 KB | 225.7 KB | 1.42 MB (+ p080 415.4 KB, wall-a 63.4 KB, wall-b 134.7 KB) |
| /projects/pinn-playground/ | **215.5 KB (over 120 KB: TensorFlow.js up front)** | none | 265.9 KB |
| /projects/optimizer-race/ | 8.1 KB | 213.7 KB | 270.6 KB |
| other demo pages, case study | 0 KB (inline) | none | 47 to 61 KB |

Dot buffers: p030 257.3 KB (budget 300 KB), p080 415.4 KB + p200 931.3 KB = 1.32 MB (budget 2 MB), occluder 44.4 KB. Phones did not load p200.

**qa:screens** (`qa/baseline/`, 201 screenshots, headed Chromium, live WebGPU drew): 0 console errors on all 8 routes x 4 viewports; no horizontal overflow anywhere; H1 top on the first screen: 58% of 844 at 390x844 (486 px), 52% at 768x1024, 30% at 1440 and 1920.

**What I saw in the screenshots:**
- 1440x900 fibres (04.png): dots stop on a flat vertical line at x about 490 (the canvas's left edge) and a flat horizontal line at y about 680 on the right; the "Helix angle" readout sits on a dot-free rectangle (M1.1, M1.2 confirmed).
- 390x844: one whole screen (shot 09) is an empty blue plate between the PINN scene and the demos intro; the hero heart and text are both above the fold but the H1 sits at 58%.
- Ask Research plate (1440 shots 10 to 13): a column of tiny passages, unreadable at that size (M1.5 confirmed). FNO plate is two thin curves on a mostly empty plate.
- Demos at 1440: the Ask Research plate is shown alone for about two screens while the intro text sits low left.
- Reading pages (about, CV timeline) at 1440 are on paper with small type and wide empty right halves.
- 2026-12-03, M1.1: cause of the straight cuts found with `?debug=1` (new: red outline, canvas size in the console): the canvas already covers the full sticky stage (1440x900, DPR 1.5 to 1.75). The cuts were (a) the text knock-outs, a 96 px linear ramp around each tall text block, which on sparse dots reads as a ruled line (the column edge at x~490, the block's top ~120 px down in the dive, its bottom), and (b) the fibre patch's own edges, cut from the wall by a coordinate range. Fix in `src/three/heart.ts`: knock-outs are rounded (radius = ramp), 1.3x wider, and each dot meets them at its own hashed distance, one-sided so none grows inside the words; the trail patch gets an elliptical dithered falloff in the wall's frame (98th-percentile extents along the axis and around it); every dot shrinks over the last 6% of the screen on each side (by size, the halftone way; landed PINN dots exempt so scene 6's handover doesn't jump). Near plane is 0.02 (heart half-extent 1), not cutting. Checked `qa/m1.1b` at 1440x900 and 390x844: dive, fibres, MRI, drain have dithered edges, no ruled line; the helix readout's notch remains (M1.2). Noticed for later: on phones the MRI "Base" handle sits on the caption text (M8), and the hero caption shows under the dots while the plate grows. lint:design unchanged (29, raw hex before M3.1).
- 2026-12-03, M1.2: the stage's helix readout (`.hud-helix`) moved from the stage's bottom right into the fibres text column, under the paragraph; transparent, static, tabular-nums kept (`.readout`); removed from the knock-out list in `heart.ts` (it is inside the text block's own knock-out now, which frees a slot). Checked `qa/m1.2` 1440x900 shot 05 and 390x844 shot 04: no dot-free rectangle; the fibre patch is whole.
- 2026-12-03, M1.3: checked first with `scripts/qa-boundary.mjs` (new: fine scroll steps across a stretch of the story): in this build no dots reach the Ask Research plate at 1440x900 or 390x844; the field already leaves over `live.exit`, hides by CSS and stops its loop (`stage.ts` setActive). So no IntersectionObserver was added (it would duplicate that; conflict noted: the prompt assumed a separate demos section, here the demos share the sticky stage). What the boundary did have: 2 to 3 screens of empty plate. The first demo now arrives as the PINN's dots leave (`stage-plan.ts` reveal for rag: demos-2 to demos+20 svh, was +12 to +40). Checked `qa/m1.3`: one empty frame left at each size, no dots over the plate, 0 console errors.
- 2026-12-03, fix (Tomás reported): on phones the MRI's "Base" handle (position: fixed, following the heart's base) sat on the text as it scrolled up across the scene. It now fades out and stops taking pointers while its box (knob + label) overlaps a scene text block, unless held or focused (`heart.ts` baseHandle, `[data-away]` in index.astro). Checked `qa/base-handle` 390x844, 330 to 450 svh: never over text, still on the heart when the scene is clear.
- 2026-12-03, M1.4: `labelLayer()` in `demo-plates.ts`: plate labels are DOM spans over the canvas (14px minimum, padding 2px 6px, 85% Plate backing, no radius), measured once per text, clamped inside the plate, and a label overlapping an earlier one moves down by its height + 4px. FNO (names, step count) and Optimizer Race (SGD, Momentum, RMSProp, Adam) use it; Ask Research's canvas text goes in M1.5. Bug found and fixed on the way: `visibility: visible` on the labels showed them through their hidden layer (over the fluid plate); they fade by opacity now. Checked `qa/m1.4` (1440) and `qa/m1.4b` (390): readable, no overlaps, labels only with their own plate.
- 2026-12-04, M1.5: FNO plate: the two curves share the upper half (rows at 20% and 43% of the plate), and the lower half holds the times the full demo measured: Solver 5.0 ms, Operator 1.3 ms (`scripts/measure-fno.mjs`: 5 races at the demo's defaults, nu 0.020, Nx 256, K 24, headed Chromium on an i9-12900K, median; solver 2,622 steps; operator setup 1.30 ms, eval 0.03 ms; saved in `src/data/fno-measured.json`, which the plate reads, so it can't show a number nobody measured). Ask plate: the 11 px wall of passages is gone; one saved run of the demo (`scripts/capture-rag.mjs`, extractive mode, no key, `src/data/rag-run.json`): the question types in 1.3 s, then the two answer sentences citing [1] and [2] and those two passages, DOM text 14 px and up. Checked `qa/m1.5b` at 1440 (both plates over 70% filled) and 390 (question, answer, readouts readable; the beat text crosses the lower part of the plate as in every phone scene).
- 2026-12-04, found while capturing the run: the demo corpus had a "WarpPINN: cardiac motion estimation" passage attributed to "Buoso, Joyce, Kozerke (2023)". That attribution is wrong (WarpPINN is Arratia López, Mella, Uribe, Hurtado, Sahli Costabal, 2023; Buoso et al. wrote a different paper), and Tomás asked for no WarpPINN on the site. Removed it from `public/projects/rag-scientific-ml/corpus.json` (24 to 23 passages); the demo's tag said "16 papers", it is 21 now; home copy says 23 passages.
- 2026-12-04, M1.6: measured, no change needed: H1 top at 486 px of 844 (57.6%) at 390x844, 390 of 740 (52.7%) at 360x740, 537 of 1024 (52.4%) at 768x1024; all under 60%, name and headline both on the first screen. Kept the banner's stacked order (heart plate, then text plate) rather than reorder it.
- 2026-12-04, M1.7: checked, no change: the hero already sizes dots by light (radius x mix(0.14, 1, N.L) x rim, light from upper left, more contrast than the spec's 0.35 floor) and drips (drops with comet trails from the lowest 3% of outer-wall dots, 2.8 s, accelerating and shrinking; off under reduced motion via the paused state). `qa/m1.7/hero-crop.png`: large dots on lit areas, small in shadow, drops below the apex. Kept the drip he approved rather than retune it to the spec's numbers (1.5%, 4 s, 12%).
- 2026-12-04, M1.8: `qa/m1.8`: /, the case study, all five demos and a missing URL, at 1440x900 and 390x844, each scrolled top to bottom: 0 console errors, 0 page errors (the 404's own status excluded). Nothing to fix. The demos' interactive paths were exercised by M1.5's scripts (FNO race x5, one Ask question): no errors.
- 2026-12-04, M1.9: Ask the papers: model output goes in with `textContent` (script.js:315), user text and corpus text through `escapeHtml` (& < > " '), citations from the static corpus, escaped. The API key is never stored: `saveCfg` strips it and boot deletes any old stored key; only endpoint and model persist; the UI says the key stays in this tab's memory. Hardening: PINN Playground's `setStatus` used innerHTML for strings that include error messages; now textContent (no status string uses markup). Remaining innerHTML in src: static strings or numbers only (fno-vs-solver verdict with toFixed numbers, optimizer swatches, pinn-scene axes, rag empty state). localStorage holds only demo counters and the rag endpoint/model.
- 2026-12-04, M2.1: home <title>/og:title "Tomás Erdmannsdörffer, physics-informed ML engineer"; description/og:description as given. Checked in dist/index.html.
- 2026-12-04, M2.2: H2 "2,048 of these dots are about to become collocation points." and the given paragraph. Found: the grid is 64x32 = 2,048 on wide screens but 48x24 = 1,152 under 768 px (`heart.ts` narrowMq, `scenes.json` drain.mobile), so the H2 shows 1,152 on phones (CSS swap at the same breakpoint). Checked `qa/m2.2` at 1440 (2,048) and 390 (1,152).
- 2026-12-04, M2.3: "Operator vs. Solver" on the home plate, CTA, page title, fluid demo's link, OG image (regenerated with tools/build_og.py; only that PNG changed); H1 "Operator vs. solver."; the GPU-days sentence replaced with the given two; bold removed from the lede and the running text; tag row removed. Also corrected the page's meta description, which claimed "orders of magnitude faster": measured at defaults it is 5.0 ms vs 1.3 ms (M1.5). URL slug stays until M4.1. Checked dist title/H1 and `qa/m2.3`.
- 2026-12-04, M2.4: "Ask the papers" on the home plate and CTA, page title, H1 (was "Ask my research corpus."), OG image (regenerated). Checked in dist. tools/port_demos.py (one-off, historical) left as is.
- 2026-12-04, M2.5: Ask the papers calls a hosted model in generative mode (Groq, OpenAI, OpenRouter, Together presets; src/demos/rag-scientific-ml/script.js), so the demos intro now says "No server of mine and nothing recorded: ... except the language model you pick in Ask the papers."
