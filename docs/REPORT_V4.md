# Report: build prompt v4 (2026-12-09)

Branch `v4`, one commit per card. Every number below was measured in this session; details per card in `docs/DESIGN_LOG.md`.

## What changed, per card

- **M10.0** Branch, progress block, baseline: `qa/v4-baseline` (184 shots, 0 errors).
- **M10.1** `scripts/qa-empty.mjs`, `--back` in `qa-boundary.mjs`. Reproduced the flat full-screen Plate at 548-556svh (wide) and 400-408svh (phones), both directions (lowest 0.07%). Labels without dots did not reproduce.
- **M10.2** Ask the papers now dissolves in while the PINN's dots leave: rag reveal = [exitAt+6, demos+8] (528-558 wide, 390-408 phones). The flat Plate is gone both ways; labels leave with the dots.
- **M10.3** Ask the papers plate holds together on wide screens: gaps 28/28 px (1264x1087), 32/32 px (1440x900), not clipped. Phones unchanged.
- **M11.1** `--display-wght`, `--heading-wght` from the tokens; 14 hand-written weights replaced.
- **M11.2** `scripts/qa-variants.mjs`; seven variant sets in `qa/m11-variants`.
- **CHECKPOINT D** Mist `#EDEEF3` (left to Claude), weight 560, hero size unchanged, header name kept.
- **M12.1** Ember, Cold tokens; Mist `#EDEEF3`; `scripts/contrast.mjs`; contrast table; DESIGN.md Colour and Dots. Also the web manifest's colours (old Mist hex).
- **M12.2** Fibre trails and helix numeral in the Cold/Ice/Accent map, gauge as its legend (`src/lib/heat.ts`).
- **M12.3** The MRI's comets in Ember (only the comets read `uHi`).
- **M13.1** Display and heading weight 560 in tokens and DESIGN.md.
- **M14.1** Work entries may have no paper; kinds Hackathon, Course project; `docs/content-v4/README.md`.
- **M14.2** BLOCKED: waiting for material in `docs/content-v4/`.

## Before / after screenshots

- Hand-over: `qa/m10-before/<vp>` → `qa/v4-final-handover/<vp>` (forward `0NNN.png`, backward `bNNN.png`).
- Fibres: `qa/m12.2-sweep/1440x900` (0180 −50° blue, 0220 +56° orange), `qa/m12.2-sweep/390x844` (0105, 0125); before: `qa/v4-baseline/home`.
- MRI: `qa/m12.3-mri-before/1440x900` → `qa/m12.3-mri/1440x900` (0310), phone `qa/m12.3-mri/390x844/0200.png`.
- Hero: `qa/v4-baseline/home/*/01.png` → `qa/v4-final/home/*/01.png`.

## Final checks (this session, final build)

- build, `lint:design`, `check:anti`: clean.
- `budget`: home within budget; over: `/lab/pinn-playground/` and `/projects/pinn-playground/` JS before 3D 221.1 KB > 120 KB (existing since v3: 215.5 KB at the v3 baseline, TensorFlow.js up front; v4 did not touch that page).
- `qa:screens --label v4-final`: every route, four viewports, 365 shots, 0 console errors, no overflow.
- Hand-over (`qa/v4-final-handover`, forward and back): 390x844 no EMPTY frames. Wide flags, each looked at: 1264x1087 and 1440x900 only b0620 (1.58%, 1.64%); 1920x1080 548-588 (2.20-2.46%) and 616/620 (0.92-1.97%). 548-588 at 1920 is the full Ask the papers plate (small text on a big screen under the 2.5% line); 620 is that demo's own 16 s loop re-typing its question. Neither is the empty hand-over. Lowest per run: 1264 1.58%, 1440 1.64%, 1920 0.92%, 390 no flags.
- Lighthouse home (npx lighthouse, Playwright Chromium, headless=new, astro preview): desktop 98/100/100/100, LCP 1.0 s, CLS 0.001, TBT 0 ms (checkpoint B: 100/100/100/100, LCP 0.3 s); mobile 99/100/100/100, LCP 0.8 s, CLS 0, TBT 100 ms (checkpoint B: 94, LCP 0.9 s, TBT 260 ms). No score dropped by more than 3.

## Still looks wrong / open

- `qa-empty`'s 2.5% line misreads text-only plates on 1920-wide screens; and Ask the papers blanks its answer for about 2 s of every 16 s loop. Fixing the loop (keep the answer while the question re-types) is outside v4's cards: say if you want it.
- The M12.2 and M12.3 cards' screenshot windows did not cover the scenes (the helix sweep is 170-250svh wide, 100-130 phones; the MRI is 260-320 wide, 190-260 phones). Measured on the right windows instead.
- Desktop LCP went from 0.3 s to 1.0 s (score 98); one run, not investigated.
