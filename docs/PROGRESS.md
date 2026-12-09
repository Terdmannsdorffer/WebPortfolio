# Progress (v5, 2026-12-09)

Done in one session by Claude, one commit per card; no separate build prompt (Tomás: "if you do all the work here just push directly"). Report: `docs/REPORT_V5.md`.

## Tomás's answers (2026-12-09)
- lvad-rm: solo project. RouteGraph: team project; the idea was his and he wrote most of the code; the repository stays private (no code link), its results may be used.
- Order on /work/: Claude's choice. lvad-rm 1 (cardiac, like the rest of the site; newest; solo), Carbopol 2, RouteGraph 3.

## M16: Measuring
- [x] M16.1 qa-band and qa-idle
## M17: Phones keep the scene
- [x] M17.1 The text passes behind the scene's band
- [x] M17.2 Touch combs the fibres
- [x] M17.3 Phone fibre trails grow before the helix sweep
- [x] M17.4 Ask the papers keeps its answer between loops
## M18: Depth
- [x] M18.1 The heart turns with the scroll
## M19: The other pages move
- [x] M19.1 Work figures play their data as they scroll in
- [x] M19.2 Header and Lab plates carry through the page dissolve
- [x] M19.3 Lab plates play in view on touch screens
## M20: Work
- [x] M20.1 Selected work reads each entry's own words and figure
- [x] M20.2 Links, OG fallback, dot bars
- [x] M20.3 lvad-rm
- [x] M20.4 RouteGraph
- [x] M20.5 Share images
## M21: QA and report
- [x] M21 QA and report

# Progress (build prompt v4)

See `docs/BUILD_PROMPT_V4.md`.

## M10: The PINN to demos hand-over
- [x] M10.0 Branch, progress and baseline
- [x] M10.1 Empty-frame check and backward pass
- [x] M10.2 Fix the hand-over
  NOTE: qa-empty still flags frames that have content (see DESIGN_LOG): the RAG plate at 1920 under 2.5%, and the RAG demo's loop re-typing its question at 620. Flat-Plate gap gone. Tomás: say if the RAG loop gap should be fixed too.
- [x] M10.3 Ask the papers spacing
## M11: Options for Tomás
- [x] M11.1 Weight tokens
- [x] M11.2 Variant screenshots
- [x] CHECKPOINT D (answered 2026-12-09)

### Answers (CHECKPOINT D)
1. Page ground: Tomás left it to Claude; chose Mist v4 `#EDEEF3` (mist-B): cleaner, and Plate 5.55 / Muted 4.52 / Signal 5.29 on it.
2. Display weight: type-C (560, heading 560). Bigger hero headline: not chosen.
3. Header name on home: keep it.

## M12: Heat colour
- [x] M12.1 Tokens, contrast script and DESIGN.md colour
- [x] M12.2 Fibre trails and helix numeral in the diverging map
- [x] M12.3 MRI highlights in Ember
## M13: Type and ground (from CHECKPOINT D)
- [x] M13.1 Apply Tomás's choices
## M14: Work page structure
- [x] M14.1 Entries without a paper
- [x] M14.2 New entries: done in v5 M20.3 and M20.4 (lvad-rm, RouteGraph), from the two repositories and Tomás's answers.
  Questions for CHECKPOINT E: which projects go on /work/ (Not Placas, Platanus Hack 26, LVAD reward machines, PosetNN)? Per project: title, year, kind, role; one result with a real number and its source; 2-4 short sections in your words; one figure or its data and what may be public; public links and credits.
## M15: QA and report
- [x] M15 QA and report
- [ ] CHECKPOINT E

# Progress (build prompt v3)

Work through these in order. One card at a time; tick when its "Done when" passes. See `docs/BUILD_PROMPT_V3.md`.

## M0: Setup and baseline
- [x] M0.1 Progress files
- [x] M0.2 Inventory
- [x] M0.3 Tools
- [x] M0.4 QA scripts
- [x] M0.5 Baseline
- [x] CHECKPOINT A (answered 2026-12-03)

## M1: Fix the defects from review 2
- [x] M1.1 Canvas edges
- [x] M1.2 Readout notch
- [x] M1.3 Field fades out before the demos
- [x] M1.4 Demo labels
- [x] M1.5 Empty plates
- [x] M1.6 Mobile hero order
- [x] M1.7 Hero halftone and drip
- [x] M1.8 Console errors
- [x] M1.9 Security re-check

## M2: Copy, names and meta
- [x] M2.1 Title and meta (home)
- [x] M2.2 Collocation heading
- [x] M2.3 Rename the operator demo
- [x] M2.4 Rename Ask Research
- [x] M2.5 Demos intro claim
- [x] M2.6 Heading voice and availability
- [x] M2.7 Carbopol metric (answered: thesis)

## M3: Night ground and depth
- [x] M3.1 Tokens
- [x] M3.2 Grounds per beat
- [x] M3.3 Depth of field and fog (TSL)
- [x] M3.4 Light sweep and grain
- [x] M3.5 Poster numeral in the fibres scene
- [x] M3.6 Residual accent
- [x] M3.7 Story pacing (5 beats)
- [x] CHECKPOINT B (he said continue; at checkpoint C he said 4.5 is not OK: now 4)

## M4: Pages, persistent field, page transitions
- [x] M4.1 Routes
- [x] M4.2 Persistent field (reduced: page states only; Tomás chose native transitions)
- [x] M4.3 Dot page transition (the signature)
- [x] M4.4 Work index (list view)
- [x] M4.5 Lab gallery

## M5: Media from the atlas and the site
- [x] M5.1 Download the atlas
- [x] M5.2 Capture mode in the site
- [x] M5.3 Hero renders and OG images
- [x] M5.4 Atlas plates (print material)
- [x] M5.5 Demo loops
- [x] M5.6 Halftone photo tool
- [x] M5.7 Research figures style

## M6: Motion and craft
- [x] M6.1 Intro (once per session)
- [x] M6.2 Hovers
- [x] M6.3 Logo hover
- [x] M6.4 Chapter marker
- [x] M6.5 Small touches
- [x] M6.6 Craft details

## M7: Content pages
- [x] M7.1 Case study template
- [x] M7.2 Carbopol rebuild
- [ ] M7.3 WarpPINN-Fiber page
  BLOCKED: Tomás, 2026-12-03: no WarpPINN yet.
- [x] M7.4 About

## M8: Mobile pass
- [x] M8 Mobile pass

## M9: QA and report
- [x] M9 QA report
- [x] CHECKPOINT C (answered 2026-12-04; follow-ups done, see REPORT_V3)

## Questions for Tomás

### Answers (CHECKPOINT C, 2026-12-04)

1. Intro: build M6.1; it replaces the 1-bit loading screen.
2. Phone story at 4.5 screens: not OK. Fit it in 4.
3. Carbopol PINN npz: he doesn't remember which model. No network-against-PIV figure.
4. Thesis PDF: don't link it.
5. WarpPINN-Fiber: not yet. M7.3 stays blocked.
6. Halftone portrait: use it somewhere.
7. Frame rate on his mid-range laptop and Android phone: works.

### Answers (CHECKPOINT A, 2026-12-03)

- WarpPINN-Fiber: not yet. Nothing about it on the site, no WarpPINN data. M7.3 stays BLOCKED; the M5.4 short-axis sections go elsewhere or wait.
- Poster-moment font: approved. Rebuild the Archivo subset to reach wdth 125 / wght 850.
- 1 and 6, Carbopol: the thesis is in `data-raw/memoria/` (LaTeX and figures; results in chapter 4, table "Análisis comparativo de métricas de modelos comprimidos"). Raw data and code: `C:\Users\Usuario\Desktop\Uandes\PINNs\CLON VERSION FINAL\Pinn intento 300\PINN_basica`. Use whatever is useful.
- 2, Graz / WarpPINN: no data, nothing public.
- 3, Portrait: `media/raw/portrait.jpg` (moved there from `docs/portsto.jpg`).
- 4, Process material: not yet.
- 5, Papers: none. Check his GitHub; anything except WarpPINN may be used (an LVAD project, for example).
- 7, ffmpeg: permission given (written as "5", read as question 7).
- 8, Tiny language models: no Work page.

### Carbopol facts from the thesis (chapter 4 table, chapter 5)
- Metrics are agreement with PIV measurements: "global" (mean of per-component and magnitude accuracy), "directional" (cosine similarity), "magnitude". No relative L2 is reported. The base model's RMSE is 0.001291 m/s (u) and 0.000772 m/s (v), about 75% and 58% relative.
- Original: global 37.72%, directional 84.53%, magnitude 38.35%; about 98,560 parameters (5 hidden layers of 128); 320 µs per 1000 predictions on an RTX 3090. Curriculum learning took global accuracy from 2.6% (stage 1) to 37.72%.
- Chosen method, distillation. Student 25%: 91.56% smaller (11.85x), global 20.22, directional 85.14, magnitude 29.23, 165 µs. Student 10%: 96.66% smaller (29.89x), global 19.76, directional 85.73, 172 µs.
- 8-bit quantization: 75.16% smaller (4.03x), global 38.61, directional 87.27.
- What didn't work: structured pruning collapsed at 30% (global 0.00); magnitude pruning at 50% fell to 15.06 global. Random pruning at 10% scored best (42.71) but isn't reproducible.
- The site's current claim ("90% smaller, keeps about 90% of the velocity accuracy") holds for direction only; overall agreement drops from 37.7% to 20.2%. M2.7 rewrites it.
- The table's sizes in "MB" (378.93 for the original) can't be right for ~98.6k float32 parameters (~0.39 MB); probably KB. Use ratios on the site, not sizes.

### Original questions

1. Carbopol: baseline and compressed relative L2 error on velocity, parameter counts, results per method (distillation, pruning, quantization), and one thing that did not work.
2. WarpPINN / Graz: what can be shown publicly (figures, numbers, code, preprint)? Is the motion data publishable?
3. A portrait photo for `media/raw/portrait.jpg` (window light, plain wall, shoulders up, at least 3000 px wide).
4. Process material (notebook pages, derivations, whiteboard photos) for `media/raw/process/`.
5. Papers, posters, talks and code repositories to list on About (name, year, venue, links).
6. Data paths on this computer for the Carbopol and WarpPINN figures.
7. Permission to install ffmpeg: it is missing (checked 2026-12-03, M0.3). Only M5.5 needs it.
8. Should "Tiny language models" get a Work page? If yes, what can be shown.

## Session notes (for the next session)

- 2026-12-03: stopped after M1.4 (context full). Next card: M1.5.
- Servers already running here: `astro dev` on 127.0.0.1:4321 and `astro preview` on 127.0.0.1:4322 (both started Dec 1; preview serves `dist/` from disk, so rebuild and it's current). QA scripts default to 4322.
- Tools: `scripts/qa-boundary.mjs` (fine scroll steps across a stretch of the story, `--from/--to` in svh from #story's top), `scripts/qa-sheet.mjs` (contact sheet of a qa folder). Git Bash: `MSYS_NO_PATHCONV=1` before `--routes`.
- ffmpeg installed with winget (Gyan.FFmpeg); a new shell may be needed for it to be on PATH.
- Phone story offsets (scale 0.8): dive 100, fibres 220, motion 348, drain 444, pinn 516, demos 628, rag 748, fno 836, fluid 924, optim 1012.
