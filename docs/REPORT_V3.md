# Build prompt v3: report (M9)

Branch `redesign-dec-2026`, 2026-12-04. Nothing is deployed to production. The latest preview upload is listed at the end.

Every number below was measured on this branch's build, served locally with `astro preview`, on 2026-12-04.

## Budgets (section 9) against measured

| Budget | Target | Measured | |
|---|---|---|---|
| Home LCP, Lighthouse mobile | ≤ 2.5 s | 0.96 s | ok |
| Home LCP, Lighthouse desktop | ≤ 1.5 s | 0.26 s | ok |
| Home LCP element | text or the poster, never the canvas | mobile: the hero paragraph; desktop: the H1 | ok |
| CLS, every page tested | < 0.05 | 0.000 to 0.019 (home mobile) | ok |
| TBT, desktop, every page tested | < 200 ms | 0 ms on all six | ok |
| JS before the 3D chunk (gzip) | ≤ 120 KB | home 30.3 KB; other pages 2 to 3 KB; **PINN Playground 220.5 KB** | over on one demo (below) |
| 3D preview data | ≤ 300 KB | p030.bin 257.3 KB | ok |
| Full detail, compressed | ≤ 2 MB, idle, desktop only | 1.32 MB; not in the first load on either size | ok |
| Phones never load the 200k-point buffer | none | the phone first load has p030, occluder, wall-a and p080; no p200 | ok |
| Home transfer, mobile | ≤ 1.5 MB | 1.24 MB | ok |
| Home transfer, desktop | ≤ 3 MB | 1.44 MB | ok |
| Lighthouse a11y, best practices, SEO | ≥ 95, every page | 100 on all six pages, both form factors | ok |
| Lighthouse performance | ≥ 90, every page but home | 99 to 100 (home: 95 mobile, 100 desktop) | ok |
| 60 fps on a mid-range laptop | 60 | not measured: no mid-range laptop here | see below |
| ≥ 45 fps on a mid-range Android | 45 | not measured: no Android device available | see below |

- **The PINN Playground's JS:** its 220.5 KB is TensorFlow.js, which the demo needs before it can train. This was logged before v3 and is unchanged.
- **Frame rate:** the only machine measured is this desktop, an i9-12900K with an RTX 3090. Scrolling the whole story over 20 s in Chromium with WebGPU averaged 168 fps (the display's refresh rate). The 95th-percentile frame took 6.1 ms; the worst frames took about 65 ms, while scenes load. Hardware this fast says nothing about mid-range devices; they still need measuring.
- **Video loops:** the Lab's loops load on hover only, as the budget asks. The Home inset (the shape modes, 145 KB) loads when it scrolls near the screen, not on hover, because dots on the site must move. It is not part of the first load.

### Lighthouse 13.7, single runs after the last change

| Page | Form | Perf | A11y | BP | SEO | LCP | CLS | TBT |
|---|---|---|---|---|---|---|---|---|
| `/` | mobile | 95 | 100 | 100 | 100 | 0.96 s | 0.019 | 234 ms |
| `/` | desktop | 100 | 100 | 100 | 100 | 0.26 s | 0.000 | 0 ms |
| `/work/` | mobile | 100 | 100 | 100 | 100 | 0.79 s | 0.000 | 0 ms |
| `/work/` | desktop | 100 | 100 | 100 | 100 | 0.22 s | 0.000 | 0 ms |
| `/lab/` | mobile | 99 | 100 | 100 | 100 | 2.11 s | 0.000 | 0 ms |
| `/lab/` | desktop | 100 | 100 | 100 | 100 | 0.46 s | 0.000 | 0 ms |
| `/about/` | mobile | 100 | 100 | 100 | 100 | 0.80 s | 0.000 | 0 ms |
| `/about/` | desktop | 100 | 100 | 100 | 100 | 0.37 s | 0.000 | 0 ms |
| `/work/carbopol-pinn-compression/` | mobile | 100 | 100 | 100 | 100 | 0.81 s | 0.000 | 5 ms |
| `/work/carbopol-pinn-compression/` | desktop | 100 | 100 | 100 | 100 | 0.34 s | 0.000 | 0 ms |
| `/lab/pinn-playground/` | mobile | 100 | 100 | 100 | 100 | 0.82 s | 0.000 | 70 ms |
| `/lab/pinn-playground/` | desktop | 100 | 100 | 100 | 100 | 0.22 s | 0.000 | 0 ms |

Found and fixed during this pass: the beating favicon redrew and re-encoded its canvas on every frame. That added up to about 850 ms of blocking time on the home page under Lighthouse's mobile slowdown, and took home mobile performance down to 79. It now draws its eight frames once, a few seconds after load, and only swaps them.

## The other passes

- **Screenshots:** `qa:screens` covered all 17 routes at 390, 768, 1440 and 1920, 362 shots in `qa/final/`. No route overflows sideways. The only console errors came from one page fetched while I was rebuilding; re-run, it shows 0. The contact sheets were looked at.
- **`lint:design`:** clean, after two fixes; the favicon canvas and the About print style now read the colour tokens instead of hex. **`check:anti`:** clean.
- **Keyboard:** I tabbed through ten pages (home, Work, the case study, Lab, About, the five demos), between 15 and 29 stops each. Every stop shows its focus ring.
- **Reduced motion:** 0 errors on the same ten pages, and the home shows its posters. One fix came out of it: the chapter marker drew Ice dots with Plate rings on the static page's Mist, so they read as hollow. They are now Plate on Mist there.
- **No WebGL** (`--disable-webgl --disable-webgpu`): 0 errors. The home shows the hero poster, the stage posters and all the words.
- **Phones (M8):** an audit of every control at 390 and 768 over ten routes finds none under 44 px and no horizontal scroll.

## Cards

**Done:** M0 (all), M1.1 to M1.9, M2.1 to M2.7, M3.1 to M3.7, M4.1 to M4.5, M5.1 to M5.7, M6.2 to M6.6, M7.1, M7.2, M7.4, M8, M9.

**Not done:**
- **M6.1 Intro:** waiting on you. It replaces the 1-bit loading screen you chose, so it needs your go-ahead (question 1).
- **M7.3 WarpPINN-Fiber page:** blocked. You said not yet, and there is no WarpPINN data. The short-axis sections it would use are built (`public/media/plates/sections.svg`) and unused.

**Conflicts between the prompt and the code or the rules,** each logged in `docs/DESIGN_LOG.md`:
- BibTeX is set in Archivo, not JetBrains Mono, because DESIGN.md bans monospace.
- The phone story is 4.5 screens, not 4.
- The chapter marker's current dot is in the ground's ink, which is Ink on the MRI's Paper ground, because Ice would vanish there.
- The case study's paper card has no PDF link, because none is public.

## Open questions for you

1. **M6.1 intro, which replaces your loading screen.** The card asks for dots that stream in and form the heart while the counter runs 0 to 60 bpm, name and H1 appearing together, 1.6 s at most, once per session. Today's 1-bit screen develops the heart as its bytes arrive and drops at any key or scroll. Do you want the swap, or should I keep yours and only cap it at 1.6 s?
2. **The phone story.** It is 4.5 screens instead of 4, because at 4 the words overlapped and the PINN grid never showed. Is 4.5 acceptable?
3. **Carbopol PINN field.** Your folder has `Carbopol/data/pinn_velocity_for_piv.npz`. Which model is it from? Its velocities have one sign everywhere, so I didn't draw it beside the PIV figure. If you point me to the thesis model's field, the case study gets a network-against-measurement figure.
4. **The thesis PDF.** May the case study link it, and from where?
5. **WarpPINN-Fiber** (M7.3): still not yet?
6. **The halftone portrait** (`media/raw/halftone/`) is made but unused; About shows the 19 atlas hearts instead. Keep it that way?
7. **Frame rate.** Can you open the preview on a mid-range laptop and an Android phone? I couldn't measure either.

## Screenshots for Checkpoint C

All eight are in `qa/checkpoint-c/`:

1. `1-home-hero-1440.png`: the home page's first screen.
2. `2-home-fibres-1440.png`: the fibres beat on the Night ground.
3. `3-home-mri-1440.png`: the MRI beat with the shape-modes inset.
4. `4-home-pinn-1440.png`: the PINN beat.
5. `5-case-study-1440.png`: the case study, What I did, with the PIV figure.
6. `6-about-population-1440.png`: About, the 19 atlas hearts.
7. `7-home-phone-390.png`: the home page on a phone.
8. `8-phone-menu-390.png`: the phone menu.

Preview of this build: see the latest URL in the hand-over message. Production is untouched.

## After checkpoint C (2026-12-04)

Your answers: 1 build the intro; 2 the 4.5-screen phone story is not OK; 3 you don't remember which model the npz is from; 4 don't link the thesis; 5 WarpPINN-Fiber not yet; 6 use the portrait somewhere; 7 the preview runs well on your laptop and phone.

- **M6.1 intro** (`6a4dbac`): on the first page of a visit, dots stream in along a spiral and form the heart while the readout counts 0 to 60 bpm; the heart beats once; the plate lands and the name, H1 and header appear together. 1.6 s, once per session, never under reduced motion, and any scroll, key or tap drops it. It replaces the 1-bit loading screen.
- **Phone story, 4 screens** (`07bb08e`): the hero hands over in 70svh instead of 100, the four beats are shorter, and the shape-modes video is on wide screens only. Each scene still shows above its words; wide screens are unchanged.
- **Thesis:** no link, and the "isn't online yet" note is gone from the paper card (`68d4204`). No network-against-PIV figure (question 3).
- **Portrait** (`f15c65b`): small, under "Who I am." on About, in place of the 64 px avatar. Its dots ripple slowly and enlarge under the pointer; reduced motion shows the still.
- **M7.3** stays blocked.

Lighthouse after these changes (single runs):

| Page | Form | Perf | A11y | BP | SEO | LCP | CLS | TBT |
|---|---|---|---|---|---|---|---|---|
| `/` | mobile | 96 | 100 | 100 | 100 | 1.0 s | 0.003 | 200 ms |
| `/` | desktop | 98 | 100 | 100 | 100 | 1.0 s | 0.001 | 0 ms |
| `/about/` | mobile | 100 | 100 | 100 | 100 | 0.8 s | 0 | 20 ms |
| `/about/` | desktop | 100 | 100 | 100 | 100 | 0.4 s | 0 | 0 ms |

Home desktop LCP went from 0.26 s to 1.0 s, still under the 1.5 s budget. The likely cause is the intro, which keeps the poster hidden until it ends. `qa:screens` on `/`, `/about/` and the case study at four widths: no overflow, 0 errors.
