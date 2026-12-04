# Inventory (M0.2, 2026-12-03)

## Stack
- Astro 7.4 (`astro ^7.4.13`), `@astrojs/mdx`, `@astrojs/sitemap`. Static output, `build.format: 'directory'`, CSS inlined into every page (`inlineStylesheets: 'always'`). No view transitions.
- three.js 0.187 (`three/webgpu`, TSL). GSAP 3.15 and TensorFlow.js 4.22 are dependencies (used by the demos).
- Package manager: npm (`package-lock.json`). Node 22.23.4. Python 3.12.6 for `tools/`.
- Deployment: Cloudflare Worker `webportfolio`, static assets, `wrangler.jsonc`, headers in `public/_headers`.
- Existing check: `npm run check:anti` (`tools/check_anti_patterns.mjs`).
- Tokens: `design/tokens.json` is the source; `src/lib/tokens.ts` turns it into CSS custom properties at build time (injected by `Base.astro`); the Python bakers read the same file.

## Routes (`src/pages/`)
| Route | File |
|---|---|
| `/` | `index.astro` (the story, demos, work, about, CV, contact) |
| `/work/carbopol-pinn-compression/` | `work/[slug].astro` + `src/content/work/carbopol-pinn-compression.mdx` (content collection, `content.config.ts`) |
| `/projects/pinn-playground/` | `projects/pinn-playground/index.astro` |
| `/projects/rag-scientific-ml/` (Ask Research) | `projects/rag-scientific-ml/index.astro` |
| `/projects/fno-vs-solver/` | `projects/fno-vs-solver/index.astro` |
| `/projects/fluid-playground/` | `projects/fluid-playground/index.astro` |
| `/projects/optimizer-race/` | `projects/optimizer-race/index.astro` |
| 404 | `404.astro` |

Each demo page wraps `src/demos/<slug>/{body.html, page.css, script.(js|ts)}` in `layouts/Demo.astro` (ported once by `tools/port_demos.py`). `public/projects/rag-scientific-ml/` holds that demo's static data.

## Layouts and components
- `layouts/Base.astro`: head, tokens, fonts, global CSS, header, JSON-LD, frame refusal. `layouts/Demo.astro`: a demo page on top of Base, closes with Band and Contact.
- `components/Header.astro` (nav), `Band.astro` (halftone band), `Contact.astro` (closing plate and the footer credits), `Poster.astro` (picture element for scene posters), `CompressionFigure.astro` (the Carbopol dot figure).

## Scripts (`src/scripts/`)
- `boot.ts`: the only up-front script on home; starts the intro and the stage when allowed (scroll-driven animations, no reduced motion, window at least 500 px tall).
- `intro.ts` + `develop-worker.ts`: first-visit loading screen, 1-bit heart developing in a worker on an OffscreenCanvas.
- `heart-load.ts`: starts the 3D code and its first four files in parallel after the hero's LCP (`painted()`), streams the dots.
- `stage.ts`: the sticky stage's JS half (readouts, scene swaps, demo plates, live heart hand-off).
- `demo-plates.ts`: the four demo plates' canvases on home (each draws a piece of its demo's physics).
- `engravings.ts`: Lower 1669 and Pettigrew 1860 redrawn in 1-bit (Atkinson) on scroll.

## 3D modules (`src/three/`)
- `heart.ts` (1009 lines): the live field. WebGPURenderer, dots as instanced sprites with PointsNodeMaterial, N·L radius, beat as a kinematic vertex model, occluder depth pass, scenes dive / fibres / motion (MRI) / drain driven by scroll progress, the hero's click/drag/keyboard interactions. The canvas is `canvas.heart-canvas` inside the stage plate in `index.astro`.
- `points.ts`: decoders for the dot buffers (Morton-sorted int16 deltas, octahedral normals and fibres, labels), occluder, wall trails, MRI motion.
- `pinn-scene.ts`: scene 6 live, the drained dots become the collocation set of a PINN.
- `pinn-worker.ts`: a 2-20-20-20-1 tanh PINN learning Burgers in a worker.

## Story and scroll ranges (`src/lib/stage-plan.ts`)
One sticky stage; beat heights in svh generate both the CSS keyframe ranges and the stage script. Desktop heights (phones multiply all but the hero by 0.8):

| Beat | svh from story top | Layer |
|---|---|---|
| hero | 0 to 100 | heart plate |
| dive | 100 to 250 | dive |
| fibres | 250 to 410 | fibres (helix readout `hud-helix`) |
| motion (MRI) | 410 to 530 | motion |
| drain ("Every dot on this page was a sample point.") | 530 to 620 | drain |
| pinn | 620 to 760 | pinn |
| demos (intro) | 760 to 910 | none |
| rag (Ask Research) | 910 to 1020 | rag |
| fno | 1020 to 1130 | fno |
| fluid | 1130 to 1240 | fluid |
| optim | 1240 to 1360 | optim |
| tail | 1360 to 1430 | none |

Total 1430 svh on desktop. The live sub-ranges (`dive`, `hold`, `through`, `fibresCam`, `back`, `cut`, `mri`, `out`, `fall`, `exit`) are fractions of these beats, read by `heart.ts`. After the story: `#work`, `#about`, `#cv`, contact.

## Data pipeline (`tools/`)
- `build_heart_points.py`: input the Rodero 2021 average mesh (`tools/.cache/rodero/average.tar.gz`, Zenodo 4593739). Output `public/data/heart/{p030,p080,p200,wall-a,wall-b,occluder}.bin` and `manifest.json` (three nested Poisson-disk levels: ~29k, ~78k, ~200k dots; fibre trails of the LV free wall; decimated occluder; helix-angle table).
- `build_scenes.py`: `public/data/scenes.json` and `motion.bin` (MRI optical flow for scenes 2 to 5).
- `bake_posters.py` + `halftone.py`: software halftone renderer, writes `public/posters/<scene>-<desktop|mobile>.avif` and `public/data/camera.json` from the same dots and camera.
- `build_og.py`: `public/og/*.png` (one per page). `prepare_media.py`: engravings and avatar as duotone AVIF. `build_dither.py`: blue-noise map and engraving maps into `src/data/dither.json`. `build_fonts.py`: the Archivo subset and fallbacks. `heartfibres.py`: older hero fibre builder.

## Demo pages
| Demo | Sources | Home plate |
|---|---|---|
| PINN Playground | `src/demos/pinn-playground/` (TS) | scene 6 is its live preview |
| Ask Research | `src/demos/rag-scientific-ml/` (JS) + `public/projects/rag-scientific-ml/` | `rag` beat |
| FNO vs. Solver | `src/demos/fno-vs-solver/` (JS) | `fno` beat |
| Fluid Playground | `src/demos/fluid-playground/` (JS) | `fluid` beat |
| Optimizer Race | `src/demos/optimizer-race/` (TS, its own WebGPURenderer) | `optim` beat |

## Conflicts with the build prompt (also in DESIGN_LOG)
- Tokens live in `design/tokens.json`, not `src/styles/tokens.css`.
- The brand skill (from earlier sessions) says never to name or show WarpPINN-Fiber; the prompt plans a WarpPINN page (M7.3). Needs Tomás's call.
- The brand notes fix the type range at wdth 62 to 100, wght 200 to 600 (that is what the subset font file contains); the prompt's poster moment wants wdth 125, wght 850, which the shipped font cannot render. Needs a font rebuild or a different poster setting.
