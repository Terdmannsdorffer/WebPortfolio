# tdorffer.com rebuild: final report

Branch `redesign-dec-2026`, December 2026. The decisions, measurements and fixes behind each milestone are in `DESIGN_LOG.md`; the rules are in `DESIGN.md`; this is the summary.

## What was built

One idea throughout: every dot is a sample point, and the dots move. The site is the LinkedIn banner made live: blue plates on Mist, a halftone heart, light condensed Archivo.

| Milestone | Commit | What |
|---|---|---|
| M1 | `925978f` | Astro site in the banner's system: tokens, Archivo, every page and demo ported, posters baked from the real heart data, security fixes (no XSS in Ask Research, API key in memory only, framing refused). |
| Stage | `822bd82` | At your request, no cards: the home page became one sticky stage that evolves as you scroll, on native scroll with CSS scroll-driven animations. |
| M2 | `1776b2f` | The live heart: WebGPU (WebGL 2 fallback), TSL only, the Rodero mesh as nested dot levels, the beat, drips, click/drag/keyboard interactions, the breathing name. |
| M3 | `7dc0cbb` | Scenes 2 to 5 live, one set of dots carried through the story: the dive, the fibre trails flowing along their fibres, the MRI redrawn as dots moving with its own optical flow, the drain onto the PINN grid. |
| M4 | `85db6d7`, `5808408` | Scene 6 trains a PINN live on the dots that fell (a hand-written trainer in a worker); "From images to motion" redone; all five demo pages rebuilt as a plate instrument plus plain reading, the optimizer on WebGPU with its surface in dots flowing downhill. |
| M5 | `3d3495d` and the commit with this report | Combing the fibres; scrubbing the MRI by dragging the heart's base; loading only when someone waits; per-page share images; wide-screen hero; the `tdorffer-brand` skill; Workers deploy config and a checked preview. |

## Against the brief's budgets (production build, Lighthouse lab runs)

| Budget | Target | Measured |
|---|---|---|
| Home LCP, mobile (throttled) | ≤ 2.5 s | 1.8 s |
| Home LCP, desktop | ≤ 1.5 s | 0.5 s |
| CLS | < 0.05 | 0.001 mobile, 0 desktop |
| INP | < 200 ms | not measured in the field; lab TBT 0 to 80 ms, interactions are a few uniform writes |
| Initial JS | ≤ 120 KB gz | about 9 KB gz (boot 1.4 KB, stage 7 KB); the 3D (226 KB gz) loads after the hero has painted |
| Preview dots | ≤ 300 KB | 257 KB |
| All dots | ≤ 2 MB | 1.6 MB (three levels) |
| Home transfer | ≤ 1.5 MB mobile, ≤ 3 MB desktop | 1,254 KB, 1,558 KB |
| Lighthouse a11y / BP / SEO, every page | ≥ 95 | 100 / 100 / 100 on all eight pages |
| Lighthouse performance, every page but home | ≥ 90 | 97 to 100 (home: 100) |
| Frame time, scrolling the whole story | | desktop worst 6.9 ms; phone at 4× CPU median 8.2 ms, 7 of 480 frames over 20 ms |
| Anti-pattern checklist | clean | clean |

## Where it differs from the brief

- **No GSAP.** The stage plan (`src/lib/stage-plan.ts`) drives both the CSS timelines and the canvas; nothing needed a tween library.
- **No Blender camera path.** The camera keys come from the poster bake and the camera orbits between them, so it never passes through the heart.
- **200k dots only on plates at least 880px tall;** at 1440×900 they read as grey texture.
- **The contact section's heart is a still image.**
- **Reduced motion:** no 3D at all; the heart's "tap" swaps its poster to Ice dots.
- **On the home page the four demos run as 2D plates;** the Optimizer Race page is the 3D one.
- **Scene 6's trainer is hand-written** (exact second derivatives, gradient-checked); the PINN demo page keeps TensorFlow.js.
- **On phones the story is about a third longer to scroll** (beats at 0.8 of desktop instead of 0.6), so the scenes have room between long text blocks.
- **Hosting:** tdorffer.com is a Cloudflare Worker with static assets, not Pages; `wrangler.jsonc` makes it build the Astro site itself.

## For you to decide

1. **Copy edits** made along the way, each to keep the text true to what's on screen:
   - the live MRI caption ("dots that move with the optical flow … Drag the base toward the apex …");
   - scene 6's live caption ("It is training now, in your browser …");
   - the fibre scene's "Run the pointer through the trails" line;
   - the demo pages' copy, repaired (equations, lists, labels).
2. **Production.** A preview of the final build is a Worker version with its own URL. `npx wrangler deploy` (or "deploy it") puts it on tdorffer.com.
3. **Merging** `redesign-dec-2026` into `main`.

## Screenshots

`draft/screens/m5/` (local; `draft/` is not committed): the home story at 1440 (hero, dive, fibres, motion, drain, PINN, demos), 390 (hero, fibres, motion, PINN), 768 (hero, motion), 1920 (hero, motion), and contact sheets of each.
