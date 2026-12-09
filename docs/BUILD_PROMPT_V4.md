# tdorffer.com: build prompt v4 (hand-over fixes, heat colour, type contrast)

Save this file in the repo as `docs/BUILD_PROMPT_V4.md`. Start every session by reading it and `docs/PROGRESS.md`.

This prompt follows a design review of the live site (2026-12-09). The review's finding: the site reads as flat because every surface is one hue at different lightness, the type is light weights only, and the one warm colour (Accent) is fenced into one scene. It also found an empty stretch in the hand-over from the PINN to the demos. v4 fixes the hand-over, gives the heat colour a real job in the data, and lets Tomás choose type weight and page ground from rendered options.

---

## 0. How to use this file (read first, every session)

1. Read this whole file once at the start of every session. Then read `docs/PROGRESS.md`.
2. Work on exactly ONE task card at a time: the first v4 card in `docs/PROGRESS.md` that is not ticked.
3. Every card has five parts: **Goal**, **Find**, **Do**, **Done when**, **Commit**. Follow them in order. Do not skip "Done when". Do not start the next card until "Done when" passes.
4. When a card is done: tick it in `docs/PROGRESS.md`, add one line to `docs/DESIGN_LOG.md` (date, card id, what changed, what you checked, the numbers you measured), then make the git commit named in the card.
5. If a "Done when" still fails after two honest attempts, write `BLOCKED: <what you tried, what you saw>` under the card in `docs/PROGRESS.md`, revert that card's uncommitted changes (`git restore .`), and move to the next card. Never fake a result.
6. Stop and ask Tomás ONLY at the steps marked **CHECKPOINT**. Everything else you decide yourself and log.
7. Change only what the card asks for. Do not refactor, rename or "tidy" anything else. If you must touch a file the card doesn't name, say why in the log line.
8. Change `DESIGN.md` only where a card gives you the text to put in it.
9. Keep your messages short: one line per finished card, with the numbers you measured.
10. If your context is getting full, finish the current card, update `docs/PROGRESS.md`, and tell Tomás to start a new session with: `Continue with docs/BUILD_PROMPT_V4.md`.
11. You can look at images. Whenever a card says "look at the screenshots", open the PNGs with your file-reading tool and write in the log what you saw.

## 1. Hard rules (all of v3's section 2 still apply; the ones that matter most here)

1. Do not deploy, push, rewrite git history or delete Tomás's files. Commit locally, on the branch `v4` (card M10.0 creates it).
2. Never invent numbers, results, project facts or credits. Missing content becomes a question for Tomás.
3. Never claim a check passed unless you ran it in this session. Paste the measured number into `docs/DESIGN_LOG.md`.
4. Keep every credit, the skip link, reduced-motion support, alt text, focus rings and the framing protection.
5. Do not add fonts. No monospace anywhere outside demo code blocks. No cream, beige or terracotta: the old-palette ban in `tools/check_anti_patterns.mjs` (`#f4f1ea`, `#d97757` …) stays.
6. The heat colours (Accent, Ember, Cold, defined in M12.1) are for data only. Never put them on buttons, links, headings, rules, backgrounds or icons, and never Accent on Plate, Paper or Mist (it fails contrast there: 2.49, 2.59, 1.77).
7. Do not change the story's structure: the beats in `src/lib/stage-plan.ts`, the banner-shaped hero, the intro, the chapter marker, the engravings. v4 retimes one hand-over and recolours data; nothing else moves.

## 2. Working method

### 2.1 Session start

1. `git status` (clean, on `v4`), read `docs/PROGRESS.md`.
2. `npm run build`, then make sure the preview runs: `npx astro preview --host 127.0.0.1 --port 4322` (keep it running in the background; rebuild after each change, the preview serves `dist/` from disk).
3. This machine is Windows with Git Bash: prefix `MSYS_NO_PATHCONV=1` when passing `--routes` with a leading `/`.

### 2.2 The checks

- `npm run lint:design` and `npm run check:anti` (after a build): must be clean at the end of every card.
- `npm run qa:screens -- --label <label> [--routes /,/work/] [--viewports 1440x900,390x844]`: screenshots of routes, console errors, sideways overflow.
- `node scripts/qa-boundary.mjs --from A --to B --step S --vp WxH --label L`: screenshots across a stretch of the home story; A and B are svh from the top of `#story`. It uses a headed Chromium with WebGPU (`scripts/qa-lib.mjs`), so the live scenes draw. Card M10.1 gives it a backward pass.
- `node scripts/qa-empty.mjs <folder>` (written in M10.1): flags frames with nothing on them.
- `node scripts/contrast.mjs [pairs]` (written in M12.1): WCAG ratios from `design/tokens.json`.

### 2.3 Git

One commit per card, message `v4 M<id>: <what>`. Never amend a commit from an earlier card.

## 3. Facts (measured 2026-12-09; do not guess these)

### 3.1 The palette today (`design/tokens.json`)
Plate `#2950DB`, Signal `#274FED`, Ice `#EEF2FF`, Mist `#D4D4E7`, Paper `#FFFFFF`, Ink `#0B1B4F`, Halftone `#C9D1ED`, Periwinkle `#CBD6FF`, Muted `#5B6B99`, Night `#06103A`, Accent `#FF7A45`. Eleven colours, ten of them blue or blue-grey. Accent appears only on the PINN grid (residual above the median, on Night).

### 3.2 Contrast numbers you will need (computed, WCAG 2.x)
| Pair | Ratio | Pair | Ratio |
|---|---|---|---|
| Accent / Night | 7.11 | Accent / Plate | 2.49 (banned) |
| Accent / Ink | 6.33 | Accent / Paper | 2.59 (banned) |
| Ember `#C44310` / Paper | 5.05 | Accent / Mist | 1.77 (banned) |
| Ember / Mist v4 `#EDEEF3` | 4.36 | Signal / Night | 2.9988 (fails 3:1) |
| Cold `#4169FF` / Night | 4.10 | Cold / Ice | 4.01 |
| Mist v4 `#EDEEF3` with Plate | 5.55 (now 4.40) | with Signal | 5.29 (now 4.19) |
| Mist v4 with Muted | 4.52 (now 3.59) | with Ink | 14.12 (now 11.19) |

### 3.3 The PINN to demos hand-over (wide screens, `plan(1)` in `src/lib/stage-plan.ts`)
Beat tops in svh: hero 0, dive 100, fibres 200, motion 330, pinn 430, demos 550, rag 700, fno 810, fluid 920, optim 1030, tail 1150.
- `exitAt` = 522. `live.exit` = 522 to 544: the PINN's dots leave (canvas `halftone-out`).
- Ground Night to Plate: 522 to 534.
- `shrink` (full screen to the demo frame): 545 to 585.
- `reveal('rag')` (Ask the papers dissolves in): 548 to 570.
- `introOn` (the "Four more demos" heading): 572.

Phones (`plan(0.8)`): pinn 285, demos 400, rag 520; `exitAt` 384, exit 384 to 398, rag reveal 398 to 420; the plate stays full screen through the demos.

Observed in a 1264x1087 window:
- At about 524 svh, after scrolling down to the demos and back up: the PINN's axis labels (`t = 0`, `t = 1`, `x = −1`, `x = 1`, `u(x, t = …)`) and the controls on an empty Night ground, no dots.
- At about 552 svh, scrolling down: a full screen of flat Plate with nothing on it. It stays like that as long as you stop there (the timeline is scroll-driven).

Not yet known: whether the first case also happens scrolling down. Reproduce both directions before changing anything.

### 3.4 Other facts
- The fibre trails carry their depth per instance: `wall.rho` in `src/three/heart.ts` (search `const wall: Wall`). The helix angle as a function of depth is the table `manifest.helix` (`rho`, `deg`; some `deg` are null), read by `helixAt()` in `src/scripts/stage.ts`.
- The highlight colour per ground is `GROUNDS[g].hi` in `src/lib/stage-plan.ts` (Paper's is Plate today). `heart.ts` lerps it into `uHi` (search `uHi.value.copy`).
- Ask the papers on the home plate: `.frame :global(.rag-run)` in `src/pages/index.astro` uses `justify-content: space-between`, which spreads the question, answer, sources and note over the whole plate with large gaps.
- Display weight 250 is written by hand in `src/styles/global.css` (around line 35), `src/styles/demo.css` (around line 40) and `src/pages/index.astro` (`.plate-labels .huge`, `.rag-q`). The font is instanced to wght 200 to 600.
- The work collection schema (`src/content.config.ts`) requires `paper` (with BibTeX), and `src/pages/work/[slug].astro` renders it unconditionally.
- Posters are baked on Plate (`tools/bake_posters.py`). Heat colours are banned on Plate, so posters do not change in v4.

## 4. Milestones and task cards

Paste this block into `docs/PROGRESS.md` under a new heading `# Progress (build prompt v4)` at the top (card M10.0 does this):

```
## M10: The PINN to demos hand-over
- [ ] M10.0 Branch, progress and baseline
- [ ] M10.1 Empty-frame check and backward pass
- [ ] M10.2 Fix the hand-over
- [ ] M10.3 Ask the papers spacing
## M11: Options for Tomás
- [ ] M11.1 Weight tokens
- [ ] M11.2 Variant screenshots
- [ ] CHECKPOINT D
## M12: Heat colour
- [ ] M12.1 Tokens, contrast script and DESIGN.md colour
- [ ] M12.2 Fibre trails and helix numeral in the diverging map
- [ ] M12.3 MRI highlights in Ember
## M13: Type and ground (from CHECKPOINT D)
- [ ] M13.1 Apply Tomás's choices
## M14: Work page structure
- [ ] M14.1 Entries without a paper
- [ ] M14.2 New entries (BLOCKED until Tomás sends material)
## M15: QA and report
- [ ] M15 QA and report
- [ ] CHECKPOINT E
```

---

### M10.0 Branch, progress and baseline

**Goal:** a branch for v4 and screenshots of the site before any change.
**Find:** `docs/PROGRESS.md`.
**Do:**
1. `git switch -c v4`.
2. Paste the block above into `docs/PROGRESS.md`.
3. `npm run build`, start the preview, then `npm run qa:screens -- --label v4-baseline --viewports 1440x900,390x844`.
**Done when:** `qa/v4-baseline/` has screenshots for every route; the run reports 0 console errors (or the existing ones are logged as existing).
**Commit:** `v4 M10.0: branch, progress, baseline`

### M10.1 Empty-frame check and backward pass

**Goal:** a script that finds empty frames, and screenshots that walk the hand-over backwards as well as forwards.
**Find:** `scripts/qa-boundary.mjs`.
**Do:**
1. Create `scripts/qa-empty.mjs` (content as given in the original hand-over; it is committed in the repo).
   (Calibrated on screenshots of the live site: the two empty frames in section 3.3 measured 1.05% and 1.28% content; frames with a scene on them measured 7.6% to 13.2%.)
2. In `scripts/qa-boundary.mjs`, add a `--back` flag: after the forward loop, scroll to `to + 60`, wait 1 s, then walk from `to` down to `from` by `step`, saving `b<svh>.png`.
3. Record the problem: `node scripts/qa-boundary.mjs --from 500 --to 620 --step 4 --vp 1264x1087 --label m10-before --back`, then `node scripts/qa-empty.mjs qa/m10-before/1264x1087`. Do the same at `1440x900`, and at `390x844` with `--from 340 --to 470`.
4. Look at the screenshots the script flags.

**Done when:** `qa-empty` flags at least one frame in `qa/m10-before` (expected around 524 and 548 to 560 on wide screens). Log which frames, in which direction, at which viewports. If it flags none, look at the frames around 520 to 570 yourself; if they really have content, log that the problem does not reproduce, tick M10.2 as "not reproduced" and go on to M10.3.
**Commit:** `v4 M10.1: empty-frame check, backward pass`

### M10.2 Fix the hand-over

**Goal:** from the PINN to Ask the papers, in both directions, there is always something on screen, and the PINN's labels never show without its dots.
**Find:** `src/lib/stage-plan.ts` (`plan()`: `reveal`, `exitAt`, `live.exit`, `grounds`, `shrink`, `introOn`); `src/three/pinn-scene.ts` (the `.pinn-axes` element, opacity and visibility set from `vis` around line 197); `src/three/heart.ts` (`storyAt`: `pinn`, `pinnLive`; `setActive`); `src/scripts/stage.ts` (`heart?.setActive(...)`, around line 164).
**Do:**
1. First understand, then change. Write in the log, for the wide plan, which layer is supposed to be on screen at 524, 540, 552 and 565 svh, and why the frames in M10.1 are empty.
2. Labels: the PINN's axis labels and its controls must leave no later than its dots. If the dots leave through the canvas's `halftone-out` over `live.exit`, fade the labels over the same range (for example, make the labels' opacity follow `1 - ramp(p, live.exit)` and hide them from the start of `live.exit`), instead of the `vis > 0.6` threshold. If scrolling back up shows labels without dots, find out why the dots don't come back (is the heart inactive, is `pinnLive` false, is the canvas still masked?) and fix that cause. Do not hide the symptom.
3. Empty Plate: let Ask the papers start dissolving in while the PINN's dots leave, so the two overlap instead of leaving a gap. Try first: in `plan()`, compute `exitAt` before `reveal` and give `rag` the range `[p(exitAt + 6), p(top('demos') + 8)]` (phones use their own `exitAt`). Keep `shrink` and `introOn` unless the check still fails; if you move them, keep `introOn` after the left side of the screen has become Mist.
4. Rebuild and run the checks below. Adjust the numbers only in `plan()` until they pass.

**Done when:**
- `qa-boundary --back` and then `qa-empty` report **no EMPTY frames**, forward and backward, at `1264x1087`, `1440x900`, `1920x1080` (500 to 620, step 4) and `390x844` (340 to 470, step 4). Paste the lowest content % per run into the log.
- You looked at the frames from 520 to 580: the labels are never on screen without dots; the hand-over reads as one movement (the dots leave as the plate shrinks and the demo appears), with no flash or cut.
- `npm run lint:design`, `npm run check:anti` clean; 0 console errors in the qa runs.

**Commit:** `v4 M10.2: no empty screen between the PINN and the demos`

### M10.3 Ask the papers spacing

**Goal:** the Ask the papers plate on the home page reads as one block, not four things spread over the plate.
**Find:** `src/pages/index.astro`, the rules starting `.frame :global(.rag-run)`; `src/scripts/demo-plates.ts` (`makeRag`) for the order of its children.
**Do:**
1. Change `.rag-run` to `justify-content: flex-start` with `gap: clamp(16px, 2.2vw, 36px)`.
2. Give `.rag-note` `margin-top: auto`, so the note sits at the bottom of the plate and the rest stays together at the top.
3. Leave the phone rules (`max-width: 767px`) alone.

**Done when:** on the built home page at `1264x1087` and `1440x900`, scrolled to the Ask the papers plate (about 730 svh), this snippet, run in the page with Playwright, gives every gap between the question, the answer and the sources at most 64 px, and `clipped: false`:

```js
const kids = [...document.querySelectorAll('.rag-run > *')].filter((e) => !e.classList.contains('rag-note'));
const r = kids.map((e) => e.getBoundingClientRect());
const run = document.querySelector('.rag-run');
({ gaps: r.slice(1).map((b, i) => Math.round(b.top - r[i].bottom)), clipped: run.scrollHeight > run.clientHeight + 1 })
```

Also look at the screenshots at 390x844: unchanged. Paste the gaps into the log.
**Commit:** `v4 M10.3: Ask the papers plate holds together`

### M11.1 Weight tokens

**Goal:** display and heading weights come from the tokens, so they can be changed in one place.
**Find:** `src/lib/tokens.ts` (`tokenCss`); `design/tokens.json` (`font.role.display.wght` = 250, `font.role.heading.wght` = 300); every hand-written display or heading weight: `rg -n "font-weight:\s*(250|300)" src`.
**Do:**
1. In `tokenCss`, emit `--display-wght:<font.role.display.wght>;--heading-wght:<font.role.heading.wght>;` from the tokens file.
2. Replace each hand-written `font-weight: 250` that sets display type with `font-weight: var(--display-wght)`, and each `font-weight: 300` that sets the heading role with `font-weight: var(--heading-wght)`. Leave weights of other roles (the hero name, `.big` labels, the poster numeral) as they are. List every line you changed in the log.

**Done when:** the build is visually identical: `npm run qa:screens -- --label m11.1 --viewports 1440x900,390x844` and compare a few pages with `qa/v4-baseline` (open them); `lint:design` and `check:anti` clean.
**Commit:** `v4 M11.1: display and heading weights as tokens`

### M11.2 Variant screenshots

**Goal:** rendered options for Tomás to choose from, without changing the site.
**Find:** `scripts/qa-lib.mjs`, `scripts/qa-sheet.mjs`.
**Do:**
1. Create `scripts/qa-variants.mjs` (content as given in the original hand-over; it is committed in the repo).
2. Run these sets with `--label m11-variants` (the `!important` is only for these screenshots; never ship it):
   - `--name A` with no `--css` (today's site)
   - `--name mist-B --css ":root{--mist:#EDEEF3;--color-mist:#EDEEF3}"`
   - `--name type-B --css ":root{--display-wght:400;--heading-wght:420}"`
   - `--name type-C --css ":root{--display-wght:560;--heading-wght:560}"`
   - `--name type-B-big --css ":root{--display-wght:400;--heading-wght:420}.hero-row .text-plate h1{font-size:min(max(var(--step-7),7vw),13svh)!important}"`
   - `--name brand-off --css ".site-header .brand{visibility:hidden!important}"` (only `01.png` matters: the name shows twice on the first screen today, in the header and above the H1)
   - `--name combo --css ":root{--mist:#EDEEF3;--color-mist:#EDEEF3;--display-wght:400;--heading-wght:420}"`
3. Make one contact sheet per set and viewport: `node scripts/qa-sheet.mjs qa/m11-variants/<name>/<vp> 4 480` (it writes `sheet.png` in that folder).
4. Look at every set. For `type-B-big`, check the H1 stays inside its plate and the buttons still fit at both viewports; if not, say so in the checkpoint message.

**Done when:** all sets exist; you have looked at them and written one line per set in the log.
**Commit:** `v4 M11.2: variant screenshots for checkpoint D`

### CHECKPOINT D

Stop. Send Tomás this, with the paths of the contact sheets, and wait:

1. **Page ground:** keep Mist `#D4D4E7` (A), or Mist v4 `#EDEEF3` (mist-B)? Mist v4 is lighter and more neutral: Plate on it goes from 4.40 to 5.55, and Muted captions and small Signal links become legal on it (4.52 and 5.29).
2. **Display weight:** 250 (A, today), 400 (type-B) or 560 (type-C)? And the bigger hero headline (type-B-big): yes or no?
3. **Header name on the home page:** keep it, or hide it there (brand-off), since the hero already shows the name?

Write his answers under "Answers (CHECKPOINT D)" in `docs/PROGRESS.md`. Then continue with M12.1 (M12 does not depend on his answers, except that M12.1 uses the Mist he chose).

### M12.1 Tokens, contrast script and DESIGN.md colour

**Goal:** the heat colours exist as tokens with rules, and the checks know about them.
**Find:** `design/tokens.json` (`color`, `contrast`); `src/lib/colors.ts` (the type of `color`); `tools/check_anti_patterns.mjs` (the `gradient` rule's allow function); `DESIGN.md` (`## Colour` and `## Dots`).
**Do:**
1. In `design/tokens.json` `color`:
   - change Accent's `role` to: `"v4: heat on Night and Ink: PINN residuals, error, the positive end of the diverging map, the helix numeral. Text allowed on Night (7.11) and Ink (6.33). Never on Plate (2.49), Paper (2.59) or Mist; never decoration"`
   - add `"ember": { "$value": "#C44310", "role": "v4: Accent's twin on Paper and Mist: the MRI's fastest dots, error series in figures. Text on Paper only (5.05); marks only on Mist. Data only" }`
   - add `"cold": { "$value": "#4169FF", "role": "v4: the negative end of the diverging map on Night (4.10). Data only, and the helix numeral" }`
   - if Tomás chose Mist v4, set `mist` to `#EDEEF3`.
2. Add `'ember' | 'cold'` to the type in `src/lib/colors.ts`. (`tokenCss` emits `--ember`, `--cold`, `--color-ember`, `--color-cold` by itself.)
3. Create `scripts/contrast.mjs` (WCAG 2.x ratios for pairs from `design/tokens.json`; no args = every pair in `contrast`).
4. In `tokens.json` `contrast`, add `accent/night`, `accent/ink`, `accent/plate`, `accent/paper`, `accent/mist`, `ember/paper`, `ember/mist`, `cold/night`, `cold/ice`, `signal/night`, with `ratio` from `node scripts/contrast.mjs <pairs>` and a `use` in the same style as the existing entries. If Mist changed, recompute every `*/mist` entry the same way.
5. In `tools/check_anti_patterns.mjs`, `gradient` rule: allow, as a data legend, a line whose gradient runs between `var(--cold)`, `var(--ice)` and `var(--accent)` in that order (add `/var\(--cold\)[^;]*var\(--ice\)[^;]*var\(--accent\)/` to the data-legend test).
6. Replace the `## Colour` section of `DESIGN.md` with the v4 colour text (thirteen colours, heat rules, the diverging map; table of Plate, Signal, Ice, Mist, Paper, Ink, Halftone, Periwinkle, Muted, Night, Accent, Ember, Cold), filling in Mist from Tomás's choice and the banned pairings from `contrast.mjs`.
7. In `DESIGN.md` `## Dots`, replace the sentence that begins "A dot's radius carries the value" with: `A dot's radius carries the value (light, brightness, residual). Its colour carries where it is (Halftone on Plate, Night and the band; Plate on Mist; Ice for the one highlighted thing), except for heat: Accent, Ember and Cold carry a value (residual, speed, helix angle), and only on the grounds the colour table allows.`

**Done when:** `node scripts/contrast.mjs` prints every pair; `npm run build`, `lint:design`, `check:anti` clean; the site looks unchanged except Mist if it changed (`qa:screens --label m12.1 --viewports 1440x900,390x844`, look at home, work, about).
**Commit:** `v4 M12.1: heat colours as tokens, contrast script, DESIGN.md colour`

### M12.2 Fibre trails and helix numeral in the diverging map

**Goal:** as you scroll through the wall, the fibre trails go from Cold (outside, about −60°) through Ice (0°) to Accent (inside, about +80°), and the big helix numeral takes the colour of its angle.
**Find:** `src/scripts/stage.ts` (`helixAt`, the `hud` update around line 165); `src/three/heart.ts` (`const wall: Wall`, `aR`, `wallMat`, `M3.6`); `src/pages/index.astro` (`.hud-helix .poster-num`, `.hud-helix .track`).
**Do:**
1. Create `src/lib/heat.ts` with `makeHelixAt(rho, deg)` (the body of `helixAt` moved unchanged; `stage.ts` uses it) and `diverge(v, lo = -60, hi = 80)` returning 0–255 sRGB: Cold→Ice for v ≤ 0, Ice→Accent for v > 0, clamped; colours from `src/lib/colors.ts`.
2. In `heart.ts`, build a per-instance colour attribute `diverge(helixAt(wall.rho[i]))` (converted via `THREE.Color().setRGB(..., THREE.SRGBColorSpace)`), an `InstancedBufferAttribute` next to `aR`, using the same `manifest.helix` table.
3. Mix the trail colour towards it by the same Night weight M3.6 uses; elsewhere the trails keep today's colour. Sizes, motion and comb unchanged.
4. Numeral: set `hudValue.style.color` to `rgb(diverge(deg))`. The static fallback numeral stays Ice.
5. Gauge: `.hud-helix .track` becomes the legend: `linear-gradient(90deg, var(--cold), var(--ice) 42.86%, var(--accent))`. Keep its thumb.

**Done when:** `qa-boundary --from 200 --to 330 --step 10 --vp 1440x900 --label m12.2` + `qa-empty`: mean content colour B > R early, R > B late (paste first and last). Same at 390x844 (`--from 130 --to 210`). Frames looked at; numeral readable throughout; reduced motion unchanged; 0 console errors; `lint:design`, `check:anti` clean.
**Commit:** `v4 M12.2: fibre trails and helix numeral coloured by helix angle`

### M12.3 MRI highlights in Ember

**Goal:** on the MRI's Paper ground, the dots that move most (the comets) are Ember instead of Plate.
**Find:** `GROUNDS` in `src/lib/stage-plan.ts` (`paper.hi`); every use of `hi` / `uHi` in `src/three/heart.ts`.
**Do:**
1. List in the log everything that uses `GROUNDS.paper.hi` / `uHi`. If anything other than the MRI's highlighted dots uses it, give the comets their own colour uniform instead of changing `paper.hi`.
2. Otherwise set `paper.hi` to `color.ember`.

**Done when:** `qa-boundary --from 330 --to 430 --step 10 --vp 1440x900 --label m12.3`: comets are Ember (look; mean content colour moved towards red vs. the previous commit). Phones the same (`390x844`, `--from 210 --to 285`). `lint:design`, `check:anti` clean.
**Commit:** `v4 M12.3: the MRI's fastest dots in Ember`

### M13.1 Apply Tomás's choices (from CHECKPOINT D)

**Goal:** the chosen display weight, hero size and header name are in the site and in `DESIGN.md`.
**Find:** `design/tokens.json`; `src/pages/index.astro` (`text-plate h1`); `src/components/Header.astro` (`.brand`); `DESIGN.md` `## Type`.
**Do:**
1. Set the chosen weights in `tokens.json`.
2. If the bigger headline: wide-screen rule `min(max(var(--step-6), 5.8vw), 10.5svh)` → `min(max(var(--step-7), 7vw), 13svh)`. Phone and short-screen rules only if the H1 overflows.
3. If the header name is hidden on home: `.brand` `visibility: hidden` only on `/`. The phone menu dialog keeps its name.
4. Update Display (and Heading) weight in `DESIGN.md` `## Type`.

**Done when:** `npm run qa:screens -- --label m13.1` (every route, four viewports): 0 console errors, no sideways overflow; home hero looked at every viewport. `lint:design`, `check:anti` clean.
**Commit:** `v4 M13.1: type weight and hero from checkpoint D`

### M14.1 Entries without a paper

**Goal:** the Work list can hold projects that are not theses.
**Do:**
1. In `src/content.config.ts`, make `paper` optional and add `'Hackathon'` and `'Course project'` to `kind`.
2. In `src/pages/work/[slug].astro`, render the paper card only when `paper` exists.
3. Create `docs/content-v4/README.md` with the M14.2 list.

**Done when:** build passes; Carbopol case study pixel-identical to `qa/v4-baseline` at 1440x900; `lint:design`, `check:anti` clean.
**Commit:** `v4 M14.1: work entries without a paper`

### M14.2 New entries (BLOCKED until Tomás sends material)

**Goal:** two to four more entries on /work/.
**Do:** Write `BLOCKED: waiting for material in docs/content-v4/` under this card right away, and add these questions to `docs/PROGRESS.md` for CHECKPOINT E. Per project, Tomás sends `docs/content-v4/<slug>.md` with:
1. Title, year, kind (Research, Thesis, Side project, Hackathon, Course project), his role.
2. One sentence with the result and a real number, and where that number comes from.
3. Two to four short sections of text in his words (the problem, what he did, what worked, what didn't).
4. One figure or the data to draw one (CSV, image, a screen recording), and what may be shown publicly.
5. Links (code, demo, slides) that are public, and credits (teammates, datasets, licences).

Candidates (only he decides, and only what is public): Not Placas, the Platanus Hack 26 build, the LVAD control project with reward machines, PosetNN. WarpPINN / Graz stays off the site.
When material arrives: one MDX per project in `src/content/work/`, following Carbopol; every number with its source; figures with `tools/figstyle.py` (Ink text, Plate main series, Ember for error on Paper). Never invent anything missing.
**Commit (when unblocked):** `v4 M14.2: <slug> on /work/`

### M15 QA and report

**Do:**
1. `npm run build`, `lint:design`, `check:anti`, `budget`.
2. `npm run qa:screens -- --label v4-final`.
3. The hand-over check again (M10.2's Done when).
4. Lighthouse on home, desktop and mobile, as in v3 (BUILD_PROMPT_V3.md 8.4); compare with checkpoint B in `docs/DESIGN_LOG.md`.
5. Write `docs/REPORT_V4.md`: changes per card, before/after screenshot paths (hand-over, fibres, MRI, hero), every measured number, anything BLOCKED, anything still wrong.

**Done when:** every check run in this session with numbers in the report; no Lighthouse score dropped more than 3 points vs. checkpoint B, or explained.
**Commit:** `v4 M15: QA and report`

### CHECKPOINT E

Stop. Send Tomás the report's summary (ten lines at most), the screenshot folders, and the M14.2 questions. Wait.
