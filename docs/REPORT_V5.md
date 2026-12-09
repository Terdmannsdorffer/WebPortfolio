# Report: v5 (2026-12-09)

Tomás's brief: the site still looks flat and bad on phones (and flat in places on desktop); it lacks depth and movement, as if it weren't alive. Add lvad-rm and RouteGraph to /work/.

v5 was done in one session by Claude and pushed to `main`, one commit per card (`v5 M16.1` to `v5 M21`). Every number below was measured in this session; details per card in `docs/DESIGN_LOG.md`.

## What was wrong, measured

- **Phones erased the scenes.** The words sat on a Plate backing in front of the stage, and the dots shrank to nothing near them: on a 390x844 screen most of each scene vanished under its own text.
- **The phone fibres never showed.** On phones the trails grew while the helix sweep was already running: 0.1 to 0.9% of the band from 90 to 130svh (a timing bug in `stage-plan.ts`, not a rendering one).
- **Two empty moments**: the phone hand-over at 385 to 400svh, and Ask the papers blanking its answer for 2 s of every 16 s loop.
- **The camera never turned**, so the heart read as a flat picture of dots.
- **The inner pages were still**: figures didn't move, the Lab's loops only played on hover (never on phones).
- **Work was thin**: one entry, and the home page's selected work was hardcoded text.

A correction to my own first review: cross-document view transitions already existed (the halftone dissolve in `global.css`); I had said page changes were hard cuts. v5 builds on them instead of adding them.

## What changed, per card

- **M16.1** `scripts/qa-band.mjs`, `scripts/qa-idle.mjs`.
- **M17.1** Phones keep the scene: the stage is in front, clipped to its top band down to the words' sticky line (54svh), and the words scroll up behind it. Dots only fade within 24px of the band's edge. Ask the papers forms under the PINN's leaving dots on phones.
- **M17.2** A sideways finger drag combs the fibres; vertical drags still scroll.
- **M17.3** Phone fibre trails grow during the dive: the fibres band is 9.4% at 100svh and 10.5% at 120svh (was 0.1 to 0.9%).
- **M17.4** Ask the papers keeps its answer; later loops only re-type the question.
- **M18.1** The heart turns with the scroll: 0 to 14 degrees through the dive and the fibres, back to 0 for the MRI; a 4 degree sway at the hero on a 24 s clock.
- **M19.1** The compression figure plays its data as it scrolls in: 100 dots drain to the 8 distillation keeps.
- **M19.2** The header stays put through the dissolve; a Lab plate grows into its demo's instrument. Title morphs were tried and dropped (line breaks differ, the snapshots overlap).
- **M19.3** On touch screens the Lab plays the loop of the plate most in view.
- **M20.1** Home's selected work and the Work index read each entry's own teaser and figure.
- **M20.2** Links row, OG fallback, `DotBars` figures; Carbopol's OG subtitle corrected.
- **M20.3** `/work/lvad-rm/`, first: solo, cardiac like the rest of the site, the newest. Figure: valve violations per 100 beats.
- **M20.4** `/work/routegraph/`, third: team project, "The idea was mine, and I wrote most of the code." No code link (private repository). Figure: hotspot IoU of eight models.
- **M20.5** OG images for the three entries; RouteGraph's picture is the real congestion of one test design as dots.

## Final checks (this session, final build)

- Every commit builds; `lint:design` and `check:anti` clean at each.
- `budget`: as v4; only `/lab/pinn-playground/` and `/projects/pinn-playground/` are over (JS before 3D 221.1 KB > 120 KB, existing since v3).
- `qa:screens` (system Chrome, software rendering): the full run stopped after 346 shots, before its summary. Re-run: Work index, the three entries and the 404 at four viewports (84 shots), home, Lab and About at 390x844 and 1440x900 (61 shots): 0 console errors, no sideways overflow.
- Phone band (390x844, `qa-band`, every 20svh from 100 to 380): 6.5 to 44.0%, except 160svh at 1.4%: the heart's dots fading into the MRI's on Paper, both pale but visible (looked at). The desktop hand-over at 550svh is 2.45%: the Ask the papers plate, text only.
- Not run: Lighthouse.

## Still to check on real devices

- **iPhone**: the phone story (band, turn, touch comb) needs scroll-driven animations, which Safari ships from 26. Older iPhones get the static layout, as before.
- **Touch comb and Lab loops** have not been tried with a finger: this session had no touch device.
- **Desktop GPU**: the heart's turn was checked under SwiftShader (WebGL2); on WebGPU it runs the same camera code.
