# tdorffer.com: build prompt v3 (review fixes, design upgrade, media)

Save this file in the repo as `docs/BUILD_PROMPT_V3.md`. Start every session by reading it and `docs/PROGRESS.md`.

---

## 0. How to use this file (read first, every session)

1. Read this whole file once at the start of every session. Then read `docs/PROGRESS.md`.
2. Work on exactly ONE task card at a time: the first card in `docs/PROGRESS.md` that is not ticked.
3. Every card has five parts: **Goal**, **Find**, **Do**, **Done when**, **Commit**. Follow them in order. Do not skip "Done when".
4. When a card is done: tick it in `docs/PROGRESS.md`, add one line to `docs/DESIGN_LOG.md` (date, card id, what changed, what you checked), then make the git commit named in the card.
5. If you cannot finish a card, write `BLOCKED: <reason>` under it in `docs/PROGRESS.md` and move to the next card. Never fake a result.
6. Stop and ask the user ONLY at the checkpoints marked **CHECKPOINT** or for the questions in section 11.
7. Keep your messages short: one line per finished card, and the numbers you measured.
8. If your context is getting full, finish the current card, update `docs/PROGRESS.md`, and tell Tomás to start a new session with the message: `Continue with docs/BUILD_PROMPT_V3.md`.
9. You can look at images: open each PNG with your file-reading tool. Whenever a card says "look at the screenshots", actually open them and write what you saw in the log.

---

## 1. Role and mission

You are the design engineer for Tomás Erdmannsdörffer's portfolio, tdorffer.com. Tomás is an ML engineer in Santiago, Chile, working on physics-informed neural networks (PINNs) for cardiac mechanics (MSc at PUC Chile; visiting researcher at the University of Graz, Feb to Aug 2026).

The site already exists and works. Your mission: fix the defects found in review, upgrade the design to award level (Awwwards: Design 40%, Usability 30%, Creativity 20%, Content 10%), split the site into pages joined by one persistent dot field, and produce real media from the heart atlas data. Most of the score comes from Design and Usability. Polish and correctness matter more than new effects.

The site's idea, which you must protect: **"every dot is a sample point."** All visuals are dots that come from real data: a CT-derived heart, its real fibre field, an MRI, PINN collocation points. Never add imagery that is not real data or a real photo.

---

## 2. Hard rules

1. Do not deploy, push to a remote, rewrite git history or delete the user's files. Commit locally only.
2. Do not install system-wide software (ffmpeg, Blender, Chrome, Python itself) without asking. Project-local npm packages and a Python virtual environment inside the repo (`.venv/`) are fine.
3. Ask before any single download larger than 2 GB, or before the total of downloads passes 4 GB.
4. Never invent numbers, results, quotes, testimonials, metrics or credits. If a number is missing, leave the existing text and add the question to section 11's list in `docs/PROGRESS.md`.
5. Never claim a check passed unless you ran it in this session. Paste the measured number into `docs/DESIGN_LOG.md`.
6. Never use AI-generated images or video on the site. All media is rendered from data, captured from the site, or a real photo the user provides.
7. Keep every existing credit (Rodero et al. 2021 / Zenodo, Wikimedia MRI, Wellcome Collection, Pettigrew, Archivo OFL). Add credits for every new asset in the footer credits and in `docs/CREDITS.md`.
8. Keep accessibility features that exist: skip link, reduced-motion support, alt text, JSON-LD Person, the site refusing to be framed.
9. Do not change the H1 "I teach physics to neural networks."
10. If something in this file conflicts with what you find in the code, trust the code for facts (file names, versions), trust this file for decisions (colours, copy, structure), and write the conflict in `docs/DESIGN_LOG.md`.

---

## 3. Working method

### 3.1 Session start checklist
1. `git status`. If there are uncommitted changes you did not make, stop and ask the user.
2. Detect the package manager: `pnpm-lock.yaml` means pnpm, `bun.lockb` means bun, `yarn.lock` means yarn, otherwise npm. Use it for every command below (this file writes `npm`; replace it).
3. Read `docs/PROGRESS.md`. Pick the first unticked card.

### 3.2 How to find code
- Use ripgrep: `rg -n "<text>" src public`. If nothing matches, search a shorter part of the text. If still nothing, search the built output `dist/` to learn the file name, then search `src/` for that name.
- The live site loads these files (measured 3 Dec 2026), so the sources exist under similar names: `/_astro/stage.*.js`, `/_astro/heart.*.js`, `/_astro/engravings.*.js`, `/_astro/three.webgpu.*.js` (three.js r187, WebGPU build), `/data/heart/manifest.json`, `/data/heart/p030.bin`, `/data/heart/p080.bin`, `/data/heart/occluder.bin`, `/data/camera.json`, `/posters/hero-desktop.avif`, `/posters/hero-mobile.avif`, `/fonts/archivo-latin-var.woff2`, `/media/lower-1669-on-plate.avif`. The hero has a `canvas.hero-dither` and the 3D uses a `canvas.heart-canvas`.

### 3.3 Running the site
- Dev: `npm run dev` (default http://localhost:4321).
- Production check: `npm run build` then `npm run preview`. Every card ends with a passing `npm run build`.

### 3.4 Git
- One commit per card, message exactly as given in the card, prefixed with the card id, for example `M1.3: fade the field before the demos`.

---

## 4. Facts (do not guess these)

### 4.1 Stack (measured on the live site)
- Astro (assets under `/_astro/`), three.js r187 with `three/webgpu` (WebGPURenderer, TSL). WebGPURenderer falls back to WebGL 2 automatically.
- Cloudflare deployment (do not touch deployment config unless a card says so).
- No view transitions yet.

### 4.2 Data: the open heart atlas (Rodero et al. 2021)
- CT cohort: Zenodo record 4590294, "Virtual cohort of adult healthy four-chamber heart meshes from CT images". 20 hearts. VTK ASCII unstructured grids (tetrahedra), coordinates in mm. Fields: POINTS, CELLS, CELL_TYPES, CELL_DATA (labels), VECTORS (fibre directions), POINT_DATA with universal ventricular coordinates in the order rho (transmural, 0 endocardium to 1 epicardium), phi (rotational), Z (apex 0 to base 1), V (LV -1, RV +1). Labels: 1 LV myocardium, 2 RV myocardium, 3 LA myocardium, 4 RA myocardium, 5 aorta wall, 6 pulmonary artery wall, 7 to 10 valve planes, 11 onward vein inlets and borders. Fibres are rule-based: 80 degrees at the endocardium to -60 degrees at the epicardium. Licence: CC BY 4.0 (record it again from the Zenodo page in `docs/CREDITS.md`).
- Shape model (SSM): built from 19 of the 20 CT cases (case 20 excluded). Average and extreme shapes: Zenodo record 4593739 (meshes at plus/minus 2 and 3 SD of modes 1 to 9, plus the average; also simulation outputs and SSM weights). 1000 synthetic hearts: Zenodo record 4506930 (zipped folders of 25 meshes, with mode weights).
- Paper: Rodero et al., "Linking statistical shape models and simulated function in the healthy adult human heart", PLOS Computational Biology, 2021.
- The site's hero caption "The average adult heart, from 19 CT scans." is correct. Keep it.

### 4.3 Copy facts you can use
- Graz: Federica Caforio's group, Feb to Aug 2026; PINN architectures for cardiac motion estimation in JAX.
- MSc at PUC Chile with Francisco Sahli, since 2025.
- Undergraduate thesis at Universidad de los Andes: compressing PINN surrogates of Carbopol flow (distillation, pruning, quantization).
- Anything else: ask (section 11).

---

## 5. Design system v3

Put every token in one file (`src/styles/tokens.css`, or extend the existing tokens file if one exists). Use the tokens everywhere; no raw hex values in components.

### 5.1 Colour

| Token | Hex | Use | Rule |
|---|---|---|---|
| --plate | #2950DB | Hero plates, demo plates, contact plate | Brand surfaces |
| --signal | #274FED | Links, focus ring, active states on white | 6.13:1 on white |
| --ice | #EEF2FF | Text on plate and on night | 5.75:1 on plate, 16.4:1 on night |
| --night | #06103A | Ground of the immersive 3D chapters and the Lab | New. Dots get 12.1:1 here |
| --paper | #FFFFFF | Reading pages: Work index, case studies, About | |
| --ink | #0B1B4F | Body text on paper | 16.4:1 |
| --halftone | #C9D1ED | Dot colour on plate and night | Decorative only |
| --periwinkle | #CBD6FF | Secondary text on plate, 24 px and larger only | 4.47:1 |
| --muted | #5B6B99 | Captions and credits on paper | 4.85:1 |
| --mist | #D4D4E7 | Only the frame around the hero plates | Not a page background anymore |
| --accent | #FF7A45 | Data only: PINN residuals, the live pulse | Only on --night. Never text, never on plate or paper |

### 5.2 Type (one family: Archivo variable, already self-hosted)
- Headline: `font-variation-settings: "wdth" 68, "wght" 250;` (range wdth 62 to 75, wght 200 to 300).
- Poster moment: `"wdth" 125, "wght" 850`, size `clamp(64px, 18vw, 320px)`. At most once per page.
- Body: `"wdth" 100, "wght" 400`, 18 px (19 to 20 px on reading pages), line-height 1.55, `max-width: 68ch`.
- Readouts and numbers: `font-variant-numeric: tabular-nums;`.
- Code and BibTeX only: JetBrains Mono from Fontsource, latin subset, loaded only on pages that contain code or BibTeX.
- Scale: modular 1.25 from 18 px: 18, 22.5, 28, 35, 44, 55, 69, 86, 108.

### 5.3 Grid and shape
- 12 columns. Page margin `clamp(20px, 4.4vw, 64px)`. Gutter `clamp(16px, 2vw, 32px)`.
- Text columns and plate edges must sit on column lines. Text column on story scenes: columns 1 to 4. Figure: columns 5 to 12.
- One radius: `--radius: clamp(20px, 2vw, 40px)`, only on plates. No other radii. No box-shadow anywhere (focus outline is not a shadow).

### 5.4 Motion tokens

| Token | Value | Use |
|---|---|---|
| --t-fast | 160ms, ease-out | Hovers, focus, toggles |
| --t-base | 420ms, cubic-bezier(.16,1,.3,1) | Panels, plate corners, menu |
| --t-slow | 900ms, cubic-bezier(.65,0,.35,1) | Page transitions, field morphs |
| intro | 1.6 s maximum, once per session | Opening sequence |
| stagger | 35ms, inside one element only | Lines of one headline |

Reduced motion: all transitions become 200ms opacity crossfades; no intro; no flythrough (show posters).

### 5.5 Two materials from the same data
- **Field**: light dots on --night or --plate, live in WebGPU. Used for the story, transitions, Lab.
- **Plate print**: dark --ink dots on --paper, static images rendered from the same data (section M5). Used on reading pages, like scientific engravings.
- One exception: the MRI beat on the home page is the live field drawn in --ink on --paper (M3.2).

---

## 6. Ban list (run `npm run lint:design` from M0.4 to check)

Do not use: Inter, Geist, Space Grotesk, Instrument Serif, Bricolage Grotesque, Source Serif; a serif-italic or coloured accent word inside a headline; tracked ALL-CAPS eyebrow labels; purple or indigo gradients; gradient text; glows and bloom; glassmorphism (`backdrop-filter`); box-shadow; bento grids; three identical icon cards; stat-banner rows; 01/02/03 numbering on things that are not a sequence; middle-dot meta strings ("A · B · C"); "Word — fragment" labels; "→" appended to buttons or links; mono font for labels; fade-and-slide-up on every section; hover lift on cards; custom cursor or cursor-follower blob; marquee; percentage preloader; scroll-jacking that breaks anchors or the scrollbar; emoji; confetti; mascots; the words "passionate", "crafting", "let's build something amazing"; invented metrics, testimonials or logo walls; bold fragments inside running sentences.

---

## 7. Milestones and task cards

Copy this list into `docs/PROGRESS.md` as checkboxes in M0.1, then work through it in order.

### M0: Setup and baseline

**M0.1 Progress files**
- Goal: create the working files.
- Do: 1) Create `docs/` if missing. 2) Copy this file to `docs/BUILD_PROMPT_V3.md`. 3) Create `docs/PROGRESS.md` with every card id and title from section 7 as `- [ ]` lines, plus a "Questions for Tomás" section. 4) Create `docs/DESIGN_LOG.md` and `docs/CREDITS.md` (copy all current credits from the footer into it).
- Done when: the three files exist.
- Commit: `M0.1: add build prompt, progress, log and credits files`.

**M0.2 Inventory**
- Goal: know the codebase before changing it.
- Do: 1) Read `package.json`, `astro.config.*`, and list `src/pages/`, `src/layouts/`, `src/components/`, `src/scripts/` (or wherever the scripts live), `public/data/`, `tools/` or `scripts/`. 2) Find the source of the heart field (search `heart-canvas`, `WebGPURenderer`, `camera.json`, `p030`). 3) Find the data build script (search `p030`, `manifest.json`, `occluder`). 4) Write `docs/INVENTORY.md`: Astro version, routes, components, the 3D module files and what each does, the scene list with its scroll ranges, the data pipeline script and its inputs, the demo pages and their files.
- Done when: `docs/INVENTORY.md` answers all of the above.
- Commit: `M0.2: inventory`.

**M0.3 Tools**
- Goal: install project-local tools.
- Do: 1) `npm i -D playwright sharp gzip-size`. 2) `npx playwright install chromium`. 3) Check `ffmpeg -version`. If missing, add the question "May I install ffmpeg?" to PROGRESS.md and continue (only M5 needs it). 4) Python: `python -m venv .venv`, then activate it (Windows: `.venv\Scripts\activate`; macOS or Linux: `source .venv/bin/activate`), then `pip install numpy scipy pyvista meshio pillow matplotlib`. Add `.venv/`, `data-raw/` and `qa/` to `.gitignore`.
- Done when: `npx playwright --version` works and `python -c "import pyvista, meshio"` works inside `.venv`.
- Commit: `M0.3: dev tools`.

**M0.4 QA scripts** (specs in section 8)
- Do: 1) In the field module, set `window.__fieldReady = true` right after the first frame renders (the QA script waits for it). 2) Create `scripts/qa-screens.mjs`, `scripts/lint-design.mjs`, `scripts/budget.mjs`. 3) Add npm scripts `qa:screens`, `lint:design`, `budget`.
- Done when: all three run on the current site without crashing.
- Commit: `M0.4: QA scripts`.

**M0.5 Baseline**
- Do: 1) `npm run build && npm run preview`. 2) `npm run qa:screens -- --label baseline`. 3) Run Lighthouse on `/` (section 8.4) and record scores. 4) `npm run budget` and record sizes. 5) Write all numbers in `docs/DESIGN_LOG.md` under "Baseline".
- Done when: the baseline numbers are in the log.
- Commit: `M0.5: baseline measurements`.

**CHECKPOINT A**: show Tomás the inventory summary (10 lines max) and the baseline numbers. Ask: "Continue with M1?" Wait for yes.

### M1: Fix the defects from review 2

**M1.1 Canvas edges**
- Goal: dots never end on a hard straight line. In review, dots were cut flat about 140 px from the top and 725 px down at 1440x900 in the dive, fibres and drain scenes, plus a diagonal cut at the lower left.
- Find: the heart canvas element and its CSS (`heart-canvas`), the stage container, any `scissor`, `setViewport`, clipping planes, or the occluder logic.
- Do: 1) Add a debug flag: when the URL has `?debug=1`, draw a 1 px red outline around the canvas and log its size and position. 2) Scroll through the story at 1440x900 and find what creates the edge: a canvas smaller than the viewport, a scissor, clipping planes, the camera near plane, or the occluder. Write the cause in the log. 3) Fix it: the field canvas covers the full viewport during the story (`position: fixed; inset: 0; width: 100vw; height: 100dvh` inside the story, or `position: sticky; top: 0; height: 100dvh`), the renderer size equals the viewport size times a DPR clamped at 1.75, and the camera near plane does not cut the heart. 4) Add a soft edge fade in the TSL fragment for every dot: alpha multiplied by `smoothstep(0.0, 0.06, uv.x) * smoothstep(1.0, 0.94, uv.x) * smoothstep(0.0, 0.06, uv.y) * smoothstep(1.0, 0.94, uv.y)`, where uv is the dot's screen position from 0 to 1.
- Done when: `qa:screens` at 1440x900 and 390x844 shows no straight cut through dots in any scene. Open every screenshot and look at it (section 0, rule 9).
- Commit: `M1.1: full-viewport field with soft edges`.

**M1.2 Readout notch**
- Goal: the "Helix angle" readout must not cut a rectangle out of the fibres.
- Find: `Helix angle`.
- Do: give the readout `background: transparent`, move it into the text column (columns 1 to 4, below the paragraph), and keep `tabular-nums`. In M3.5 this readout becomes a poster numeral; for now just remove the notch.
- Done when: no rectangle is visible behind the readout in the fibres screenshots.
- Commit: `M1.2: transparent helix readout in the text column`.

**M1.3 Field fades out before the demos**
- Goal: the PINN grid canvas must not cover the demos section.
- Do: 1) Put an element `<div data-field-end>` right after the last story scene. 2) Use an IntersectionObserver: when that element's top crosses 90% of the viewport height, fade the field canvas to opacity 0 over `--t-base`, then set `visibility: hidden` and pause the render loop. 3) Reverse when scrolling back up. 4) Make sure the demos section sits above the canvas (`position: relative; z-index: 1`).
- Done when: screenshots taken while scrolling across the boundary show no dots over the Ask Research plate.
- Commit: `M1.3: fade and pause the field before the demos`.

**M1.4 Demo labels**
- Goal: no label under 14 px, no overlaps.
- Find: labels in demo previews ("Finite differences", "step", "SGD", "RMSProp", "Adam", "Momentum").
- Do: 1) Render labels as DOM elements over the canvas, not as canvas text. 2) Minimum 14 px. 3) Each label gets a padded backing (`padding: 2px 6px; background: color-mix(in srgb, var(--plate) 85%, transparent)`), no radius. 4) If two label boxes overlap, move the later one down by its height plus 4 px.
- Done when: in the screenshots at 1440 and 390, every label is readable and none overlap.
- Commit: `M1.4: readable demo labels`.

**M1.5 Empty plates**
- Goal: no plate is half empty.
- Do: 1) FNO preview: show the two curves closer together, and add the two measured times as a large readout in the form `Solver <A> ms` and `Operator <B> ms`, where A and B are numbers you measured by running the demo in Playwright on this computer. Never type numbers you did not measure. 2) Ask Research preview: replace the wall of 11 px passages with one question, one short answer and its two cited passages, taken from a real saved run of the demo. 3) Plates may use different heights; set each plate's aspect ratio to fit its content.
- Done when: in the screenshots, content fills at least 70% of each plate's area.
- Commit: `M1.5: fill the demo plates`.

**M1.6 Mobile hero order**
- Goal: on phones the headline is visible without scrolling.
- Do: under `max-width: 899px`, put the text plate first, or overlay the H1 on the heart plate.
- Done when: at 390x844 the H1's top edge is above 60% of the viewport height (measure it in the QA script and print it).
- Commit: `M1.6: headline first on phones`.

**M1.7 Hero halftone and drip**
- Goal: the hero heart reads as halftone (dot size follows light) and drips like the LinkedIn banner.
- Do: 1) In the hero material, dot radius = `baseRadius * mix(0.35, 1.0, pow(max(dot(N, L), 0.0), 0.8))`, where baseRadius is the radius the shader uses today. L is a light from upper left. 2) Drip: choose the 1.5% of points with the lowest screen-space y in the hero view at load. In the vertex stage, offset them downward: `y -= fall * fract((time + delay) / period)`, with a per-point random `delay` (hashed from the point index), `period` = 4 s, and `fall` = 12% of the plate height; fade alpha out over the last 30% of the fall. 3) Respect reduced motion: no drip.
- Done when: a hero screenshot shows large dots on lit areas, small dots in shadow, and a few dots below the heart.
- Commit: `M1.7: halftone shading and drip in the hero`.

**M1.8 Console errors**
- Do: open `/`, the case study, every demo page and a missing URL (for the 404) in Playwright, collect `console` errors and `pageerror`, and fix each one.
- Done when: zero console errors on those pages.
- Commit: `M1.8: zero console errors`.

**M1.9 Security re-check**
- Do: 1) In the Ask Research / Ask the papers demo, find where model output is inserted into the page. If it uses `innerHTML` or similar with untrusted text, change it to `textContent`, or sanitise with DOMPurify. 2) Find where an API key is stored. If it is in `localStorage`, keep it in memory for the session only, and tell the user in the UI that it is not saved.
- Done when: `rg -n "innerHTML" src` shows no untrusted output, and `rg -n "localStorage" src` shows no key storage.
- Commit: `M1.9: safe output and no stored keys`.

### M2: Copy, names and meta

Apply these exact replacements. Search with `rg -n` for each "Find" string in `src/`.

**M2.1 Title and meta (home)**
- `<title>` and `og:title`: `Tomás Erdmannsdörffer, physics-informed ML engineer`
- `meta description` and `og:description`: `ML engineer in Santiago, Chile, building physics-informed neural networks for cardiac mechanics in JAX. Five demos that run in your browser.`
- Commit: `M2.1: home title and description`.

**M2.2 Collocation heading**
- Find: `Every dot on this page was a sample point.`
- Replace the H2 with: `2,048 of these dots are about to become collocation points.`
- Replace its paragraph with: `A physics-informed network is trained at collocation points: the places where its output has to satisfy the equation.`
- Commit: `M2.2: collocation heading says what is true`.

**M2.3 Rename the operator demo**
- Everywhere (home card, nav, page `<title>`, H1, links, OG): `FNO vs. Solver` and `Neural operator vs. numerical solver.` become `Operator vs. Solver` (H1: `Operator vs. solver.`).
- Delete the sentence that says training a real FNO "would add days of GPU time". Replace it with: `The right-hand racer is the exact Cole-Hopf operator, not a trained network. It shows the structural advantage a trained FNO would have, without training noise in the comparison.`
- Remove bold emphasis inside the intro paragraph (for example "same starting gun").
- Remove the comma-joined tag line under the intro ("Burgers equation, Cole-Hopf operator, …").
- Commit: `M2.3: operator demo named honestly`.

**M2.4 Rename Ask Research**
- `Ask Research` becomes `Ask the papers` everywhere.
- Commit: `M2.4: Ask the papers`.

**M2.5 Demos intro claim**
- Find: `No server and nothing recorded`.
- Check the Ask the papers code: does it call a hosted model API? If yes, replace the sentence with: `No server of mine and nothing recorded: each is a solver or a model running on your machine, except the language model you pick in Ask the papers.` If no, keep it.
- Commit: `M2.5: accurate demos intro`.

**M2.6 Heading voice and availability**
- H2 `About` becomes `Who I am.`
- Add one sentence under the hero subline: `Open to ML roles: part-time now, full-time after my MSc.`
- All demo buttons read `Open <demo name>` (for example `Open PINN Playground`, `Open Ask the papers`).
- Commit: `M2.6: consistent headings, availability, button names`.

**M2.7 Carbopol metric**
- Do not change the numbers yourself. Add to the questions list: "Carbopol: baseline and compressed relative L2 error on velocity, parameter counts, and the result of each method (distillation, pruning, quantization)." When Tomás answers, replace "keeps about 90% of the original's accuracy on velocity" with: `Relative L2 error on velocity goes from <a>% to <b>%.` and update the dot figure to match.
- Commit (after the answer): `M2.7: Carbopol metric defined`.

### M3: Night ground and depth

**M3.1 Tokens**
- Add all tokens from section 5 (colour, type, grid, motion) to the tokens file. Replace raw hex values in components with tokens.
- Done when: `rg -n "#[0-9a-fA-F]{6}" src/components src/pages` returns only data files or SVG assets.
- Commit: `M3.1: design tokens v3`.

**M3.2 Grounds per beat**
- Grounds: hero on `--mist` with `--plate` plates; dive, fibres and the collocation/PINN beat on `--night`; the MRI beat on `--paper` with `--ink` dots (the one reversal); demo plates and contact on `--plate`. Transition between grounds over 600 ms, driven by scroll progress.
- On `--paper`, dots are drawn in `--ink` with normal blending; on `--night` and `--plate`, dots are `--halftone`.
- Commit: `M3.2: night ground for immersive scenes`.

**M3.3 Depth of field and fog (TSL)**
- For every dot: `depth = distance from camera`; `blur = clamp(abs(depth - focusDepth) / focusRange, 0, 1)`; dot radius multiplied by `1 + 1.5 * blur`; dot alpha multiplied by `1 - 0.6 * blur`; the dot edge softness (SDF smoothstep width) grows with blur. Fog: alpha multiplied by `exp(-fogDensity * max(depth - fogStart, 0))`.
- `focusDepth` follows a focus target authored per scene in `camera.json` (add a `focus` field per keyframe; default = distance to the heart centre).
- Start values, where `heartSize` is the diameter of the heart's bounding sphere in scene units: focusRange = 0.25 * heartSize, fogDensity = 0.8 / heartSize, fogStart = heartSize.
- Done when: in the dive and fibres screenshots, near and far dots are visibly softer than dots at the focus.
- Commit: `M3.3: depth of field and fog`.

**M3.4 Light sweep and grain**
- A slow key light rotates 40 degrees around the heart over 12 s in the hero (radius follows N·L as in M1.7). Add a full-screen grain layer in the same render (amplitude 0.03, animated per frame, disabled for reduced motion). No bloom.
- Commit: `M3.4: light sweep and grain`.

**M3.5 Poster numeral in the fibres scene**
- Replace the small readout with a poster numeral in the text column: the current helix angle in `"wdth" 125, "wght" 850`, `clamp(64px, 18vw, 320px)`, `tabular-nums`, scrubbed by scroll from -60° to +80°, colour `--ice` on night. Its accessible label is the sentence "Helix angle: <value> degrees".
- Commit: `M3.5: helix angle as the type moment`.

**M3.6 Residual accent**
- In the PINN scene, dots whose residual is above the median take `--accent`; the rest stay `--halftone`. Only on night.
- Commit: `M3.6: residual accent`.

**M3.7 Story pacing (5 beats)**
- Rebuild the home story as five beats, each with a different composition:
  1. Hero (two plates on mist; heart plate 7 columns, text plate 5 columns).
  2. Dive: full-bleed night, headline centred over the dots at 69 to 86 px.
  3. Fibres: poster numeral (M3.5) in columns 1 to 5, fibres in 6 to 12.
  4. MRI: reversed to paper, the MRI drawn as ink dots full width, caption below.
  5. Collocation and PINN, on `--night`: the drain into the grid, then the residual grid (the old "Every dot" and PINN scenes merged).
- Total story length at most 5.5 viewport heights on desktop and 4 on phones.
- Commit: `M3.7: five-beat story`.

**CHECKPOINT B**: give Tomás the file paths of 6 screenshots (one per beat plus the mobile hero) and the Lighthouse numbers. Ask: "Continue with the page split (M4)? URLs /projects/* will move to /lab/* with redirects."

### M4: Pages, persistent field, page transitions

**M4.1 Routes**
- Create: `/work` (index), `/work/carbopol-pinn-compression` (exists; move if needed), `/work/warppinn-fiber` (template, content from Tomás), `/lab` (gallery), `/lab/pinn-playground`, `/lab/ask-the-papers`, `/lab/operator-vs-solver`, `/lab/fluid-playground`, `/lab/optimizer-race`, `/about`.
- Redirects in `astro.config` (`redirects: { '/projects/pinn-playground/': '/lab/pinn-playground/', … }`) for every old `/projects/*` URL.
- The home page keeps: the story, a "Selected work" section (3 entries linking to `/work/…`), a Lab teaser (link to `/lab`), and the contact plate.
- Nav: `Work`, `Lab`, `About`, `CV`. Contact stays as the closing plate on every page.
- Commit: `M4.1: routes and redirects`.

**M4.2 Persistent field**
- Check the Astro version in `package.json`. Astro 5 or later: add `<ClientRouter />` from `astro:transitions` to the shared layout's `<head>`. Astro 4: use `<ViewTransitions />`.
- Wrap the field canvas in an element in the shared layout with `transition:persist="field"`, so the WebGPU context survives navigation.
- Expose one API from the field module: `field.goTo(state, {duration})`, `field.hide()`, `field.show()`. States: `heart`, `fibres`, `mri`, `grid`, `residuals`, `work:<slug>`, `lab:<slug>`, `portrait`, `ecg`, `idle`.
- Each page declares its state with `<meta name="field-state" content="…">`; on `astro:page-load`, read it and call `field.goTo`.
- Re-bind page scripts on `astro:page-load`, not on `DOMContentLoaded`.
- Commit: `M4.2: one field across pages`.

**M4.3 Dot page transition (the signature)**
- On `astro:before-preparation`: the current figure drips away (the M1.7 drip applied to all points, 450 ms) and plate corners animate to 0.
- On `astro:after-swap`: the next page's state forms from the same dots (`--t-slow`), plate corners return.
- Reduced motion: 200 ms crossfade only.
- The back button must play the same transition and restore scroll position.
- Done when: navigating Home, Work, a case study, Lab, a demo and About in Playwright shows no reload flash and no console errors, and back and forward work.
- Commit: `M4.3: dot page transition`.

**M4.4 Work index (list view)**
- Rows: title, year, type (Research, Thesis, Side project), one line. List only projects whose page has real content; WarpPINN appears once M7.3 is filled. On hover or focus, the field forms that project's figure behind the list and a small plate plays its demo or figure loop (from M5). On touch: tap opens the page.
- Commit: `M4.4: Work list view`.

**M4.5 Lab gallery**
- Page ground `--night`; plates `--plate`. Five plates in two sizes: Fluid Playground and Optimizer Race large; PINN Playground, Ask the papers, Operator vs. Solver smaller and staggered. Plates show posters, play loops on hover (from M5), and the field flies into the chosen demo when it opens.
- Commit: `M4.5: Lab gallery`.

### M5: Media from the atlas and the site

All media goes in `public/media/`, sources in `media/raw/` (git-ignored if larger than 20 MB). Record every new asset in `docs/CREDITS.md`.

**M5.1 Download the atlas**
- Download from Zenodo into `data-raw/` (git-ignored): the average mesh and the mode 1 and mode 2 plus/minus 2 SD meshes from record 4593739, and all 20 CT meshes from record 4590294. Check sizes first; follow hard rule 3.
- Done when: the files are unzipped and `python tools/atlas_info.py` (write it) prints, for each VTK file: point count, cell count, available fields, and the label counts.
- Commit: `M5.1: atlas download and inspection script` (scripts only, not data).

**M5.2 Capture mode in the site**
- Add a capture mode to the field: URL `?capture=<state>&w=<px>&h=<px>&t=<seconds>&mesh=<id>` hides all UI, fixes time at t (no real clock), renders one frame, then sets `window.__captureReady = true`.
- Write `scripts/capture.mjs`: launch Chromium with `headless: false` (to use the real GPU) and args `--enable-unsafe-webgpu`; for each requested frame, open the URL, wait for `__captureReady`, take a screenshot into `media/raw/frames/<name>/0001.png`, and so on.
- Commit: `M5.2: deterministic capture mode`.

**M5.3 Hero renders and OG images**
- Capture the hero heart at 3840x2160 (three angles) and each page's state at 1200x630.
- Convert with sharp: AVIF quality 55 for display images; PNG for OG.
- Wire `og:image` per page (home, work, each case study, lab, each demo, about).
- Commit: `M5.3: hero renders and OG images`.

**M5.4 Atlas plates (print material)**
- Write `tools/plates.py` (pyvista):
  1. **Population plate**: for each of the 19 SSM training hearts (CT cases 1 to 19), extract the outer surface, place all at the same scale and view, and render each as ink dots on paper (use capture mode with `mesh=<id>` and the print material: --ink dots, --paper ground). Assemble a 5x4 grid image (one empty cell for the caption). Caption: "The 19 hearts behind the average. CT cohort, Rodero et al. 2021, CC BY 4.0."
  2. **Shape-mode strip**: render mode 1 at -2 SD, the average, and mode 1 at +2 SD side by side (and the same for mode 2). If the meshes have the same number of points, also make a 4 s morph loop by linear interpolation between corresponding points; if the counts differ, skip the morph and note it in the log.
  3. **Short-axis sections**: slice the average mesh at Z = 0.25, 0.5, 0.75 (use the Z coordinate if present, else equally spaced along the long axis). Draw each section's myocardium outline as ink dots and the fibre vectors projected into the slice plane as short dashes. Output SVG.
- Use the plates on About (population plate), the WarpPINN case study (sections) and Home's MRI beat (the mode strip as a small inset).
- Commit: `M5.4: atlas plates`.

**M5.5 Demo loops**
- For each demo: open it in Playwright at 1200x750 with `recordVideo`, trigger the interesting moment (shock forming; optimizer escaping the dip; fluid stirred along a scripted path; operator race; one Ask the papers question), keep 6 to 8 s.
- Encode with ffmpeg: H.264 `-c:v libx264 -pix_fmt yuv420p -crf 23 -preset veryfast -movflags +faststart`, width 1200; poster = first frame as AVIF. Keep each MP4 under 1.5 MB (raise crf by 2 until it fits).
- Commit: `M5.5: demo loops`.

**M5.6 Halftone photo tool**
- Write `tools/halftone.py`: input any photo; grid spacing s (default 8 px at output size); for each cell, luminance L in 0 to 1; dot radius `r = (s / 2) * sqrt(1 - L)` for ink on paper, or `sqrt(L)` for light dots on night; draw at 4x size and downsample for smooth edges; colours from tokens; output PNG then AVIF with sharp.
- Run it on `media/raw/portrait.jpg` when Tomás provides it (question list). Until then, the About page shows the population plate in the portrait position.
- Commit: `M5.6: halftone tool`.

**M5.7 Research figures style**
- Write `tools/figstyle.py` (matplotlib): Archivo font if installed, else the system sans; no top or right spines; ink lines; plate blue for the main series; accent only for error; tick labels 12 px or more; export SVG. Use it for the Carbopol size-vs-error plot and loss curves once Tomás provides the data paths (question list).
- Commit: `M5.7: figure style`.

### M6: Motion and craft

**M6.1 Intro (once per session)**: dots stream in and form the heart while the existing loading counter goes 0 to 60 bpm; name and H1 appear together; total 1.6 s or less; skip when `sessionStorage.intro` is set; no intro with reduced motion. Commit `M6.1: intro sequence`.

**M6.2 Hovers**: links get a dotted underline that fills from left to right over `--t-fast`; buttons fill with a growing halftone (CSS radial-gradient dot pattern scaled from 0 to 1). One treatment everywhere. Commit `M6.2: link and button hovers`.

**M6.3 Logo hover**: the nav name loosens into dots (canvas overlay sized to the text) and snaps back in `--t-base`. Keyboard focus shows the same. Commit `M6.3: logo hover`.

**M6.4 Chapter marker**: a vertical column of 5 dots at the right edge of the home story; the current beat's dot is filled with `--ice`; each dot is a link to its beat. Commit `M6.4: story chapter marker`.

**M6.5 Small touches (only these)**: tab title becomes `Still beating. Come back.` when the tab is hidden, and is restored on return; favicon is a dot heart that beats (canvas-drawn, 60 bpm, static under reduced motion). Commit `M6.5: tab title and beating favicon`.

**M6.6 Craft details**: `::selection` (`--ice` on `--plate`); visible focus ring 2 px `--signal`, offset 2 px; dot-grid placeholders while images load; print stylesheet for `/about`; web manifest and apple-touch-icon; consistent button names. Commit `M6.6: craft details`.

### M7: Content pages

**M7.1 Case study template**: sections in this order: header (title, year, role, one-sentence result), the problem, what I did, the result (one number plus one figure), what didn't work, paper card (PDF, DOI if any, BibTeX in JetBrains Mono, code link), credits. The right half of the screen holds figures; nothing stays empty for more than one screen. Commit `M7.1: case study template`.

**M7.2 Carbopol rebuild**: move the current text into the template; add the size-vs-error plot and a velocity-field figure when the data is provided; add the "what didn't work" section from Tomás's answer. Commit `M7.2: Carbopol case study`.

**M7.3 WarpPINN-Fiber page**: build the page with the template, the short-axis section plates (M5.4) and the fibre scene as its figure. Text: only what Tomás provides (question list). Until then, publish nothing new on it; keep it out of the nav. Commit `M7.3: WarpPINN page template`.

**M7.4 About**: halftone portrait (or the population plate), short bio (existing text), timeline (existing), "Papers and code" list (name, year, one line, links, venue; from Tomás), teaching (existing TA line plus courses), CV download. Commit `M7.4: About page`.

### M8: Mobile pass

- At 390x844 and 768x1024: thumb-reachable nav; a full-screen menu with large type over the field; every scene framed for portrait; story length at most 4 viewport heights; tap targets 44 px or larger; no horizontal scroll.
- Done when: `qa:screens` shows no clipped text, no overlaps, no horizontal overflow (the script checks `document.documentElement.scrollWidth <= innerWidth`).
- Commit: `M8: mobile pass`.

### M9: QA and report

1. `npm run build && npm run preview`.
2. `npm run qa:screens -- --label final`. Look at every image. Fix what you find; repeat until clean.
3. `npm run lint:design`: zero violations.
4. Lighthouse on `/`, `/work`, `/lab`, `/about`, one case study and one demo page, mobile and desktop: record scores.
5. `npm run budget`: record sizes.
6. Keyboard-only pass (Tab through every page), reduced-motion pass (`page.emulateMedia({ reducedMotion: 'reduce' })`), no-WebGL pass (launch Chromium with `--disable-webgl --disable-webgpu`; posters and text must show).
7. Write `docs/REPORT_V3.md`: a table of budget vs measured for every number in section 9, the list of cards done and blocked, and the open questions.
- Commit: `M9: QA report`.

**CHECKPOINT C**: give Tomás the path of `docs/REPORT_V3.md` and of 8 screenshots. Do not deploy.

---

## 8. QA script specs

### 8.1 `scripts/qa-screens.mjs`
- Args: `--label <name>` (default: timestamp), `--routes` (default: all routes from section M4.1 plus `/` and a missing URL).
- Viewports: 390x844, 768x1024, 1440x900, 1920x1080.
- For each route and viewport: open the page, wait until `window.__fieldReady === true` or 4 s, then scroll in steps of 0.8 viewport heights to the bottom, waiting 600 ms after each step, and screenshot each step to `qa/<label>/<route-slug>/<w>x<h>/<nn>.png`.
- Also print, per page: console errors, the H1's top position at the first screen, and whether `scrollWidth > innerWidth`.
- Use `headless: false` if canvases come out blank in headless mode.

### 8.2 `scripts/lint-design.mjs`
- Scan `src/**/*.{astro,css,ts,js,md,mdx}`. Fail (exit 1) and print file:line for any of: the banned font names in section 6; `box-shadow` (except inside `:focus` rules); `backdrop-filter`; `background-clip: text`; `text-transform: uppercase` together with `letter-spacing` in the same rule; `→` inside button or link text; `·` in visible text; any emoji (Unicode ranges U+1F300 to U+1FAFF and U+2600 to U+27BF); the words "passionate", "crafting", "something amazing"; raw hex colours anywhere except the tokens file, `*.svg`, `*.json` and files under `src/data/`.
- Allow exceptions only through `scripts/lint-design.allow` (one `file:line` per entry, with a reason).

### 8.3 `scripts/budget.mjs`
- After `npm run build`, compute the gzip size of: the JS each page loads before the 3D chunk, the 3D chunk, each `/data/heart/*.bin`, and the total transfer for `/` (sum of the files it requests, read from Playwright's network log). Print a table and fail if section 9 is exceeded.

### 8.4 Lighthouse
- Desktop: `npx lighthouse http://localhost:4321/ --preset=desktop --output=json --output-path=qa/lh-home-desktop.json --chrome-flags="--headless=new"`.
- Mobile: the same without `--preset=desktop`, output `qa/lh-home-mobile.json`.
- If Lighthouse cannot find Chrome, point it at Playwright's Chromium: set the environment variable `CHROME_PATH` to the output of `node -e "console.log(require('playwright').chromium.executablePath())"`.
- Read the four category scores and LCP, CLS and TBT from the JSON and write them to the log.

---

## 9. Budgets (must pass at M9)

- Home LCP at most 2.5 s on Lighthouse mobile and 1.5 s on desktop; the LCP element is HTML text or the poster, never the canvas.
- CLS below 0.05. Total blocking time below 200 ms on desktop.
- JS before the 3D chunk at most 120 KB gzip. 3D preview data at most 300 KB. Full detail at most 2 MB compressed, loaded on idle, desktop only. Phones never load the 200k-point buffer.
- Home transfer at most 1.5 MB on mobile and 3 MB on desktop (media loops load on hover only).
- Lighthouse: accessibility, best practices and SEO at least 95 on every page; performance at least 90 on every page except home, which must still meet the LCP, CLS and TBT targets.
- 60 fps on a mid-range laptop; at least 45 fps on a mid-range Android (if no device is available, say so in the report).

---

## 10. Definition of done (for every card)

1. The card's "Done when" checks pass, measured in this session.
2. `npm run build` passes.
3. `npm run lint:design` passes (or the exception is in the allow file with a reason).
4. Screenshots of the affected pages at 390x844 and 1440x900 were taken and looked at.
5. `docs/PROGRESS.md` ticked, `docs/DESIGN_LOG.md` updated, commit made.

---

## 11. Questions for Tomás (ask only these, collected in PROGRESS.md; ask at the next checkpoint)

1. Carbopol: baseline and compressed relative L2 error on velocity, parameter counts, results per method, and one thing that did not work.
2. WarpPINN / Graz: what can be shown publicly (figures, numbers, code, preprint)? Is the motion data publishable?
3. A portrait photo for `media/raw/portrait.jpg` (window light, plain wall, shoulders up, at least 3000 px wide).
4. Process material (notebook pages, derivations, whiteboard photos) for `media/raw/process/`.
5. Papers, posters, talks and code repositories to list on About (name, year, venue, links).
6. Data paths on this computer for the Carbopol and WarpPINN figures.
7. Permission to install ffmpeg (if missing).
8. Should "Tiny language models" get a Work page? If yes, what can be shown.
