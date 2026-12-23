# Design log

Newest entry first within each phase. Each milestone entry says what was checked, what failed, what changed, and any target that could not be met, with the measured number. The entries from 2026-12-03 to 2026-12-09 are in `docs/DESIGN_LOG.md`.

---

## 2026-12-22 · Better plants and a better person

Tomás asked how to get more polished models for the trees, the grass and the person falling, and then to use what was found. Halfway through, he saw the first new face up close and rejected it: he wanted the style of an animated film.

### What was found

- **More triangles were not the answer.** What good stylised trees share is one trick: leaves stuck on a round mass and lit as if they were that mass. Good stylised grass is single bent blades that lean together in tufts.
- **A good figure is made twice**, once in full detail and once light, and the light one wears the detail of the other as a texture. Clothes look right when they are cut and dropped on a body, not modelled in place.
- **Free packs were looked at and left** (Quaternius, CC0): they bring a second style next to the islands. **Programs that generate models from a picture** were ruled out too: one is made for Linux and needs at least 24 GB of graphics memory, and the other’s licence leaves out the EU, the UK and South Korea.

### What changed

- **Trees, bushes, vines, ferns and grass** (`follaje.mjs`) have leaves and blades that move with the wind, from one sheet of leaves of 136 KB.
- **The person** (`viajero/`) has new clothes from a cloth solver, new boots, gloves, satchel and sail, 47 joints, and folds, seams and stitches in two small pictures.
- **The face** starts from the stylised head of Blender Studio’s Human Base Meshes (CC0), with its landmarks moved: eyes a quarter of the face wide and one eye apart, thick brows, a soft nose, a wide closed smile. The hair is 39 locks combed from a parting.

### Decisions that were not obvious

- **The first face failed because it was real.** Wrinkles, pores and stubble copied from a detailed sculpt read as dirt at 30 pixels and as an old man close up. Skin is now clean, and its light is a soft ramp while cloth keeps its two steps.
- **The eyes are drawn by formula in the shader**, so they are sharp at any size. Their edge is softened by one pixel exactly. At three, the white leaked into the iris and brown eyes turned grey at the size people see them.
- **The lenses only add their glints.** A tint of 9 % did the same to the eyes in strong light.
- **The figure now shows its face.** Under the sail it looks at the island beside it, with a wider grip so the arm is not in the way. At the last stop it stands two steps lower, nearer to the camera, with the whole workshop behind it.

### Measured (production build, this PC)

| Check | Before | Now |
|---|---|---|
| The person, drawn | 12,123 points, 19,474 triangles | 25,913 points, 32,841 triangles |
| The person, downloaded | 209 KB | 444 KB in three files |
| Home, first visit, phone (limit 1.5 MB) | 968 KB | 1.33 MB |
| Home, first visit, desktop (limit 3 MB) | 996 KB | 1.35 MB |
| Graphics card, one picture, 1440 × 900 at density 2 | 1.7 to 2.2 ms | 1.8 to 2.8 ms |
| The same as a phone draws it, 390 × 844 at density 1.6 | not measured | 0.6 to 1.0 ms |

- The page tests pass in Chrome at 390, 768, 1024, 1440 and 1920 px, and in Firefox and WebKit (Safari’s engine) at 390, 768 and 1440 px. Of 3,016 pieces of text none is too faint, and 2 are close to the limit.
- On a first visit the live scene takes over after 1.3 to 1.5 s, and every island is there by 3.4 s. A steady scroll to the end has one hitch, of 60 to 80 ms.

### Not met, not tested

- PINN Playground and Optimizer Race still load 221 KB and 170 KB of script against a limit of 120 KB.
- Not tried on a real phone. The figures for a phone come from this PC’s graphics card, which is far faster than one.
- The WebKit used for testing cannot open AVIF pictures, so it showed the words and links but not the scene.

---

## 2026-12-22 · The fall

Tomás liked the islands but not the page around them, which looked like many others, and asked for the feeling of *Tears of the Kingdom*, taken here as height, air and seeing where you will land. Two more requests: a falling figure that looks well made, and a new mark in place of the TE monogram.

### What stood in the way

Cream paper, a grain overlay, a sparkle star, a counter, a clock, a white pill bar, map and roam modes, small labels everywhere. All of it sat between the visitor and the islands. It is gone, on the inner pages too. The menu is three links.

### What it is now

- **One movement instead of a camera on rails.** A person on a ledge, a sky, the first island below. You jump, and scrolling is falling. The feeling asked for comes from seeing where you are going before you go, from height, and from a body in the air, so none of that game's designs, letters or symbols are used.
- **The person** is modelled in code (`viajero/esculpir.py`): 209 KB, with 45 joints. The figure stands, crouches, leaps, falls, dives, glides and lands, and what you see is always a blend of those poses. The curls and the coat hang from springs and the scarf is a small cloth simulation, so they answer to the wind and the speed of the fall.
- **One day passes on the way down**: noon, dusk, sunset over the Pacific, night, sunrise over the Andes. Each inner page keeps the light of its stop.
- **The land is real** (Santiago, the Andes, the coast; its avenues lit at night; its stars). Sources in `docs/CREDITS.md`.
- **Type:** Federo for names, Ysabeau for reading. **Mark:** Tomás’s round glasses, in the header, the icons and on the sail.

### Decisions that were not obvious

- **Still pictures first, for everyone.** The scene draws its own stills from the same camera, so the live version replaces them without a jump. Each stop keeps its still until its own island exists: before that, a fast scroll could land in an empty sky for half a second.
- **The sky does the work of a text box.** The last pass darkens the picture behind the words and the menu. Blotches behind single names were tried and looked like smudges.
- **Names on the lab's seven islands are links in the page,** placed over the picture, so they work with a keyboard. They fade rather than leave, because removing them made the keyboard lose its place.
- **The model's size is given as a share** ("a twelfth of its size"). The thesis table says 379 MB and 32 MB, but it also gives 98,560 weights of 32 bits, which is 385 KB. The ratio is right either way.

### Measured (production build, this PC unless it says otherwise)

| Check | Result |
|---|---|
| `qa-fall.mjs` in Chrome, 320 to 1440 px | 89 checks passed |
| The same in Firefox 159 and in WebKit 27.2 (Safari’s engine), 390 to 1440 px | 55 and 53 checks passed |
| `qa-words.mjs` | 2,926 pieces of text, none too faint, 3 close to the limit |
| Lighthouse accessibility, best practice, SEO | 100 on the seven pages tried |
| Home, first visit | 968 KB on a phone, 996 KB on a desktop |
| Live scene on a first visit | 1.1 to 2.9 s, from 4.3 to 4.5 s before the programs were prepared side by side |
| Slow phone, emulated (slow 4G, 4× CPU) | largest paint 0.6 to 1.7 s on all pages, layout shift at most 0.026 |
| A frame of the scene | 4.2 ms |

### Not met, not tested

- PINN Playground and Optimizer Race load 221 KB and 170 KB of script against a limit of 120 KB. It is their engines, and it was so before.
- Fluid Playground, Ridge Route and PINN Playground hold a slow phone for 0.8 to 1.8 s while they start.
- Not tried on a real iPhone or Android phone. WebKit on Windows shares Safari’s engine, not its graphics driver or its speed.

### What the other browsers found

- **Two equations pushed the page sideways in WebKit**, which cannot scroll a formula inside its own box. They now break between their two statements, and all of them fit at 320 px.
- **Lone last words in Firefox**, which has no `text-wrap: pretty`. Short texts are balanced there instead.
- **Browsers without AVIF** (Safari before 16.4) get the words, the links and the hour’s colour, and no broken-picture icon. They get no scene either: its land is AVIF too.
- Firefox’s console remarks on Federo’s old kerning table. The one browsers use is a second table, and headlines measure the same in all three.

---

## 2026-12-02 · 1-bit, a loading screen after all, and composition

### Why the page started stuck

Measured on a cold phone (DPR 3, 4× CPU, slow 4G, a fresh browser profile): the hero painted at 1.7 s, but the heart only came alive at 5.6 s. For those four seconds the poster looked finished and did nothing, and when the heart did arrive the page froze for a quarter of a second. Two causes:
- **The live heart's download was a chain.** After the hero's paint and an idle moment: the 3D code (215 KB gz), then the renderer, then the manifest and camera, then the first level's dots (258 KB), then the occluder (45 KB), each waiting for the one before. `src/scripts/heart-load.ts` now requests the code and the four files at once, and streams the dots, counting bytes as they arrive.
- **The first frame compiled its pipelines on first use**, on the main thread. They now compile with `renderer.compileAsync` before the first frame.

The live heart on the same phone: **5.6 s to 4.0 s.**

### A loading screen on first visits (M5 said none; this reverses it)

M5 kept the poster as the loading state because it is real content. It is, but on a phone it sits still for seconds, and that is what reads as stuck. So the first page of a visit now gets a loading screen, under the same rules as everything else: real data, a count of something real, never a percentage, never in anyone's way. The plate covers the screen; the heart develops on it in 1-bit, its density baked from the poster and its tone following the bytes received; the caption counts the dots ("Loading it: 12,480 of 29,232 dots"). The live heart takes over under the dither, and the plate lands in the banner's layout. A scroll, key, wheel or tap drops it at once; it lands by itself at 3.6 s. It draws in a worker on an OffscreenCanvas, so it keeps flowing through the main thread's stalls (a 196 ms frame while three.js starts, on the phone). Skipped on later pages of the visit, reloads, back/forward, hash links, reduced motion, no 3D, screens under 500px tall. The old "Warming up the heart" counter toward 72 bpm now counts dots too.

Found and fixed while testing it:
- **Lighthouse's mobile LCP went from 2.0 s to 4.9 s.** The screen started the heart's downloads at boot, before the hero's paint, and the simulation counted half a megabyte toward it (the M3 lesson again). Now nothing heavy is requested before the hero's largest paint, whoever asks (`painted()` in `heart-load.ts`). The heart's arrival on the throttled phone didn't move (3.97 s, now 4.0 s): the network decides it.
- **The handover showed an empty plate** for a frame or two: `.stage[data-live] .hero-frame { visibility: hidden }` hid the dither at once while the live canvas was still fading in. The frame stays visible until the dither has faded.
- **The first live frames stall** on a cold GPU shader cache (about 150 ms in a fresh profile, 44 ms warm). The plate's move starts 260 ms after the handover, so it doesn't stutter; the crossfade runs on the compositor and doesn't mind.

### 1-bit dithering: where it went, and where it didn't

What matters for this site: ordered dithering (Bayer, blue noise) thresholds each pixel independently, so it holds still from frame to frame and suits anything that moves; error diffusion (Floyd–Steinberg, Atkinson) looks better on stills but crawls when animated. Atkinson passes on only three quarters of the error, which keeps whites clean and line art whole (the original Macintosh look). And a 1-bit picture must be shown at one pixel per device pixel: resampled, it turns grey or moirés, so it is dithered at runtime at the size shown.
- **Applied: the loading screen's heart.** Blue-noise ordered dither (64×64 void-and-cluster, `tools/build_dither.py`), the threshold map drifting down a pixel at a time so the grain flows with the drips.
- **Applied: the two engravings** (Lower 1669, Pettigrew 1860), redrawn in 1-bit with Atkinson from the tinted files: the tint's gamma is undone to recover the engraver's tone, and the faintest tones (the paper's stains) are dropped. On the stage the ink arrives as the engraving scrolls in, in blue-noise order. Captions now say "redrawn in 1-bit".
- **Rejected: the About photo.** At 64px in 1-bit, a face stops being recognisable.
- **Proposed, not built: the fluid demo.** Its dye is a smooth Plate-to-Ice field upscaled from 96×96; a moving blue-noise dither of the same field would be sharp at any size and match the rest of the site.

Sources: [Surma, Ditherpunk](https://surma.dev/things/ditherpunk/); [Wikipedia, Atkinson dithering](https://en.wikipedia.org/wiki/Atkinson_dithering) and [ordered dithering](https://en.wikipedia.org/wiki/Ordered_dithering); [Rune Skovbo Johansen, Surface-stable fractal dithering](https://runevision.com/tech/dither3d/); [PlayStation Blog, Return of the Obra Dinn: adventures in one bit](https://blog.playstation.com/2019/10/17/return-of-the-obra-dinn-adventures-in-one-bit-out-tomorrow/); [Low-tech Magazine, the solar website](https://solar.lowtechmagazine.com/about/the-solar-website/); [Sweetcorn, dithering on the web](https://delucis.github.io/sweetcorn/dithering-on-the-web/); [Simple Thread, a counterpoint](https://www.simplethread.com/?p=3998).

### Composition

- **The demos' frame was empty** for the first screen of the demos chapter: the first demo only appeared as its own text arrived. Ask Research now fills the frame as the chapter's introduction settles.
- **The work figure:** the network's ten kept dots and the accuracy's nine kept now share a baseline.
- **The hero at 1600px and up:** the headline grows with the window to 5.8vw (was 4.7vw) and the intro to 1.15vw; at 1920 the words fill their plate the way they do at 1440.
- **Proposed, not changed:** the hero heart's framing (three crops rendered side by side; the larger one gains little, the largest collides with the header's name and the caption); scene texts briefly overlapping at beat changes; the FNO curves' size; the scene texts' size at 1920.

### Measured (production build)

| Check | Result |
|---|---|
| Lighthouse, home | mobile 99 (LCP 1.8 to 2.0 s, TBT 30 to 60 ms, CLS 0.001), desktop 100 (LCP 0.5 s, TBT 0 ms); a11y / BP / SEO 100 |
| Cold phone, throttled (DPR 3, 4× CPU, slow 4G) | LCP 0.57 to 0.60 s; live heart 5.6 s before, 4.0 s now |
| Cold desktop, local | live heart at about 0.3 s, plate landed by 1.4 s |
| Anti-pattern checklist | clean |

---

## 2026-12-01 · M5: the interactions left, loading, share images, the brand skill, deploy

### The two interactions the plan promised

- **Combing the fibres** (hover devices). Running the pointer through the trails pushes the dots within 60px along the pointer's direction, by up to 26px, with a spring that follows the pointer while it moves and lets go with a small overshoot when it stops. It is computed in the trail dots' vertex stage from the pointer alone, so no dot keeps any state. The caption says so only where there is a pointer to hover with.
- **Scrubbing the MRI by its base.** A slider on the heart's base (the scan's base landmark, mapped onto the slice) sits over the live MRI. Drag it toward the apex, or use the arrow keys, Home and End, to move the scan from end-diastole (fullest) to end-systole (emptiest, 52% of the cycle in). The handle moves down the long axis by up to 13%, the base's real descent. On release it springs back, and the loop resumes from diastole without a jump. It announces "End of systole: the heart at its emptiest" and the steps between. It lives in the motion scene's text, so its place in the tab order is right.

### Loading: investigated, and why there is still no loading screen

Tomás asked what loading should look like here. Findings:
- No feedback is needed under about a second. Between 1 and 10 seconds an indicator helps, and percent-done belongs only past 10 seconds (Nielsen Norman Group's response-time limits and progress-indicator guidance).
- Show real content as soon as possible rather than a blank or static screen (Apple HIG, loading), with placeholders for what comes later (MDN, progressive loading).
- For 3D, load low detail first and refine on demand (glTF progressive, React Three Fiber's fallbacks). A preloader only hides the wait, and it stutters while the scene compiles: models can finish downloading and still take time to render (three.js forum).

The site already does the better thing: the first paint is real content, a poster baked from the same data and camera (the LCP, 1.8 s on throttled mobile). The live heart, matched to it, takes over invisibly. Detail streams in levels, and pipelines compile before they are needed. So no loading screen. Two gaps were fixed:
- **Pressing the heart before it was live did nothing.** Now the press starts loading at once and shows "Warming up the heart" counting toward 72 bpm. A press is remembered even before the stage script has arrived (measured: counter visible 27 ms after the press, heart live at 265 ms). The 2.5 s timer still covers a slow load nobody has asked for.
- **Scene posters vanished at once** when the live scenes finished loading mid-story. Now they fade out under the live dots over 0.6 s, then stop being painted.

Sources: [NN/g, skeleton screens](https://nngroup.com/articles/skeleton-screens/); [NN/g, skeleton screens vs. progress bars vs. spinners](https://www.nngroup.com/videos/skeleton-screens-vs-progress-bars-vs-spinners/); [Apple HIG, loading](https://developer-mdn.apple.com/design/human-interface-guidelines/patterns/loading); [MDN, progressive loading](https://developer.mozilla.org/en-US/Apps/Progressive/Loading); [three.js forum, the first render is too slow](https://discourse.threejs.org/t/the-first-render-of-my-scene-is-too-slow-any-solution/56378.md); [three.js forum, a loading screen stuttering during scene initialization](https://discourse.threejs.org/t/loading-screen-animation-without-being-affected-by-three-js-scene-initialization/56560); [Needle, glTF progressive](https://engine.needle.tools/docs/gltf-progressive/); [R3F, scaling performance](https://r3f.docs.pmnd.rs/advanced/scaling-performance).

### Polish

- **The hero at 1920** (M1 carry-over): from 1600px the hero's name, headline, intro and buttons also grow with the window (the h1 is 90px at 1920 and 120px at 2560, still capped by height).
- **Phones:** both hero buttons fit on one line down to 360px in either font. The shortest phones (under 600px tall, an iPhone SE with Safari's bars) get the intro a step smaller. Measured with Archivo loaded at 20 sizes from 360×640 to 2560×1440, the hero text fits at every one. (The fit check now waits for the webfont; it had been measuring the fallback.)
- **Scene overlays left behind:** the PINN labels and the base handle stayed on screen when the canvas stopped (seen over the Ask Research frame). They now go away with the canvas.
- **Share images, one per page,** each with its own picture: the heart for the home page; the drain (dots condensing onto a grid) for the Carbopol compression study; the trained grid for the PINN demo; each demo's own still for the others.
- **DESIGN.md** brought up to date: live dots replace the "only transition" rule, and there are new sections on dots, loading and demo pages.
- **The `tdorffer-brand` skill**, in the user-level skills folder: when to use it, the system in one screen, the facts that may and may not be said, the process and the tools.

### Deploy

- The site turned out not to be on Pages: tdorffer.com is a Cloudflare Worker, `webportfolio`, serving static assets with no Worker code. It was last deployed by wrangler on 2026-10-29, with preview URLs enabled.
- This login can't read the Workers Builds settings, and doesn't need to: `wrangler.jsonc` now names the Worker, carries the build command (`npm run build`) and serves `dist/`, so wrangler builds the site itself wherever it runs.
- `npx wrangler versions upload` made a preview version without touching production. On it: the security headers are present (`frame-ancestors 'none'`, `X-Frame-Options: DENY`, nosniff, referrer and permissions policies), unknown URLs return the 404 page with a 404 status, fonts are immutable, and the heart's data is served as raw bytes. Production waits for Tomás.

### Measured (production build, final)

| Page | Lighthouse (perf / a11y / BP / SEO) | LCP | Transfer |
|---|---|---|---|
| Home, mobile | 100 / 100 / 100 / 100 | 1.8 s | 1,254 KB |
| Home, desktop | 100 / 100 / 100 / 100 | 0.5 s | 1,558 KB |
| Carbopol case study, mobile | 100 / 100 / 100 / 100 | 1.1 s | 48 KB |
| 404, mobile | 100 / 100 / 100 / 100 | 1.1 s | 48 KB |
| Five demo pages, mobile | 97 to 100 / 100 / 100 / 100 | 1.1 to 2.3 s | |

Anti-pattern checklist clean. The screenshot set is in `draft/screens/m5/`.

---

## 2026-12-01 · M4, part 2: the five demo pages in the system

### What was wrong

The demo pages were the old site's dashboards with a new palette: white panels and cards on Mist, controls packed into boxes, labels at 9.5 to 13 px, a colour-only legend. Worse, M1's anti-pattern cleanup had damaged their copy. Multiplication dots in equations had become commas ("u, ∂u/∂x − ν, ∂²u/∂x²"), an update rule had lost its arrow ("θ θ − η·∇L(θ)"), list bullets had become leading commas, and the FNO page still described its racers as grey and red.

### What changed, on every page

- **Two parts.** The instrument (the demo, its controls, its readouts) sits on one Plate in Ice, the way the home page's stage does. The reading (what it is, why it matters) is plain text on Mist, in columns where there is room, never in boxes. Both are styled once in `src/styles/demo.css`; each page keeps only its layout.
- **Controls:** the chosen state and the main action are Ice fills; the rest are underlined text buttons at body size, sentence case, no glyphs ("▶ train", "⏸ pause", "↺ restart", "▸", "◆" are gone). Sliders are an Ice thumb on a Periwinkle track.
- **Equations in MathML**, set in Archivo, rebuilt from the originals. DESIGN.md's px-size exception for the demo pages is retired, and the check now flags px type there too. A ← inside MathML is allowed as notation.
- **Smallest type is the caption step.** Canvas labels went from 10 px to 13 px.

### Per page

- **Optimizer Race:** ported to WebGPURenderer and TSL. The loss surface is a lattice of 22,500 halftone dots sized by the light, each drifting a short way downhill along −∇L and fading as it goes. Where the surface is flat the dots stand still, so the page draws the gradient field all four optimizers follow. Each racer is a dot that leaves its path behind as dots in its own rhythm: SGD unbroken, Momentum long dashes, RMSProp sparse, Adam dash-dot. The legend draws the same rhythms, so colour is never the only cue. Under reduced motion the race is computed at once and drawn still. Without WebGPU or WebGL the canvas is replaced by a note pointing to the 2D race on the home page (checked).
- **PINN Playground:** the trainer on the plate (presets, sliders, readouts, the solution map, five time slices, the loss curves). Loss curves are told apart by pattern as well as colour: total solid, PDE dashed, boundary dotted. **Without WebGL it falls back to TensorFlow.js's CPU backend and trains** (checked: 22 iterations in 6 s, "on the cpu backend" in its status line). That closes the M1 carry-over.
- **FNO vs. Solver:** both racers and the verdict on the plate; the "honest framing" box is now prose under its own heading.
- **Fluid Playground:** the solver fills the plate (16:9, up to 66svh).
- **Ask Research:** the chat and its "behind the scenes" panels on the plate. The settings line is a sentence instead of "label: value · label: value". The retrieved chunks are buttons with `aria-expanded` (they were clickable divs a keyboard couldn't reach). The toast is announced politely, and **an empty toast no longer shows a 14 px Ink square in the bottom-right corner of every viewport** (its hidden state moved it down by 140% of 24 px).

### Measured (mobile Lighthouse, production build)

| Page | Performance | A11y / BP / SEO | LCP |
|---|---|---|---|
| Optimizer Race | 99 | 100 / 100 / 100 | 2.2 s |
| PINN Playground | 97 | 100 / 100 / 100 | 2.3 s |
| FNO vs. Solver | 100 | 100 / 100 / 100 | 1.1 s |
| Fluid Playground | 100 | 100 / 100 / 100 (it was 96: a Signal link on Mist; reading links are Ink now) | 1.1 s |
| Ask Research | 100 | 100 / 100 / 100 | 1.2 s |

---

## 2026-12-01 · M4, part 1: scene 6 trains live; "From images to motion" redone

### Scene 6, the PINN, live

- **The dots that fall in the drain are the collocation set**, and a network trains on them while you watch. Each landed dot's size is the PDE residual at its point. They land at the untrained network's residual and shrink as it learns; the "it is training now" caption shows step and loss. A row of Ice dots above the grid draws u(x, t) as t sweeps from 0 to 1 every four seconds, with t = 0 / t = 1 / x = ±1 / u(x, t) labels placed from the grid's geometry.
- **The trainer** (`src/three/pinn-worker.ts`, a 4 KB module worker, no library): the same 2-20-20-20-1 tanh network, ν = 0.02, starting wave −sin(πx) and Adam at 3e-3 as the poster's PyTorch run. Each layer carries its value and its exact x and t derivatives forward (u, u_x, u_t, u_xx), and the loss is backpropagated through all four by hand. Checked against central differences: the worst relative error over the parameters is 7.6 × 10⁻⁷, and u_x, u_t, u_xx match differences of u. Training on 512 random grid points per step reaches loss 3.3 × 10⁻³ after 1,500 steps (the PyTorch poster: 3.8 × 10⁻³), at 6.8 ms per step in Node; in the browser about 220 steps/s on this machine. It stops at 4,000 steps, trains only while the scene is on screen and the tab is visible, and stops when the canvas goes inactive.
- **Controls:** Pause / Train, Reset, and "Draw a starting wave". Drawing turns the u row into a strip you draw u(x, 0) on (drag, or tap points: no drag is required; Escape cancels). On release it is smoothed, tapered to 0 at the walls, and the network restarts from it. Tested with synthetic pointer events: the step went back to 0 and training resumed on the drawn wave.
- The residual sizes live in a 64 × 32 float texture the landed dots read by grid slot, so a training frame uploads 32 KB, not the dot buffer. The canvas now leaves before the demos (`exit`), and the PINN poster stays the fallback.

### "From images to motion", redone (Tomás: make it look better)

- **The MRI is cut to the heart.** Its dots keep only what lies inside the mesh's own cross-section on the four-chamber plane, mapped back into the image (a convex outline with a 10 px soft edge), so the slice fills the cut heart and nothing of the chest around it. Finer dots: 4,769 at a 3.6 px pitch, 86 KB.
- **The camera faces the slice.** Its key is computed from the data: square to the plane, the scan's own up as up, the slice's centre as target, at the distance that fits the scene area's aspect, then turned 17° to the side and 9° from above so the cut heart reads in depth. The cut heart steps back (dots 40% smaller) while the MRI is up.
- **No more swirl on the way in.** Between keys the camera now orbits its target (the direction turns on a great circle) instead of travelling straight through the heart. The surface finishes re-forming before the front half starts to slide off.

### Phones

- The phone beats are 0.8 of the desktop's height (they were 0.6). The texts are long there, and the scenes need the scroll between them.
- The text ramp narrows to 44 px on stacked layouts (from 96 px), so scene 6's lower rows don't fade into its text.
- The fall distance scales with the part of the canvas the scenes own, so no fallen dots stay in view under the text.
- The t labels go: there is no room left of a phone-wide grid.

### Measured (production build)

| Check | Result |
|---|---|
| Lighthouse, home | mobile 100 (LCP 1.8 s, TBT 30 ms), desktop 100 (LCP 0.5 s); a11y / BP / SEO 100 on both |
| Transfer, home, as loaded by Lighthouse | mobile 1,256 KB (budget 1.5 MB), desktop 1,559 KB (budget 3 MB) |
| Scrolling the whole story through scene 6 | desktop median 4.2 ms, p95 4.5 ms, max 6.9 ms; phone (DPR 3, 4× CPU) median 8.2 ms, p95 14.9 ms, 7 of 480 frames over 20 ms, one at 46 ms |
| Anti-pattern checklist | clean |

---

## 2026-12-01 · M3, scenes 2 to 5 live: the dots flow

### What Tomás asked

"If you reduce things to dots, use the dots: make them flow." Until now scenes 2 to 5 were still halftone posters, dissolving in through a dot mask. They are now drawn live by the same canvas, using the same dots as the hero.

### What was built

One set of dots is carried through the story. Every position is a pure function of the scroll position and the clock, so scrolling back plays the story backwards. The ranges live in `lib/stage-plan.ts` (`live`), shared with the CSS that hands over at the end.

- **Dive.** The camera flies from the hero view to the left ventricle's free wall. Ahead of it the dots part around its path (d' = √(d² + R²) in the plane across the view axis: a clean opening with no pile-up), and the beat settles to a hold.
- **Fibres.** The surface blows open past the camera, each dot on its own delay. The wall's 693 fibre trails (12k dots on phones, 38k on desktop) grow outer layers first. Their dots **flow along each fibre** like a conveyor: every dot moves one spacing (1 mm) along its trail and hands over to the next, so trails stream without any dot blinking. All trails flow the same way round, oriented against a direction at +10° of helix angle, which no fibre between −60° and +80° is perpendicular to. The depth peels from the outside of the wall to the inside, and the readout follows the same range.
- **Images to motion.** The camera backs out. The half in front of the four-chamber plane flows off toward the viewer. On the plane the cine MRI is redrawn as **material points**: `tools/build_scenes.py` lays 3,020 dots on the frame where the left ventricle is fullest and carries them through the clip's single cardiac cycle with Farnebäck optical flow. Each path is kept to its first five harmonics, so the loop closes and the jitter goes; each frame's displacement is smoothed over its neighbours, so tissue moves together instead of clumping; and each dot's brightness is read from the clip where the dot now is. 16 frames go into a float texture and the vertex stage interpolates them. 101 comets (the dots that travel furthest, one per 26 px cell) trail four ghosts behind them along their own paths, Ice over a Plate halo. 59 KB gzipped.
- **Drain.** The MRI goes and the heart closes. Every dot falls on its own arc, the lowest first. 2,048 of them (1,152 on phones) **land exactly where the PINN poster draws its grid**: the canvas reads that picture's box, `object-fit` and `object-position`, unprojects each cell onto a plane facing the camera, and sizes each landed dot to that poster's residual dot. A 50/50 blend of the canvas and the poster at the hand-over shows single, sharp dots, so the hand-over doesn't jump; the labels and the u(x) row arrive with the poster.
- **The text and the dots.** The dots shrink to nothing as they near each block of text (a 96 px halftone ramp, computed per dot from its projected position) instead of stopping at the edge of a box. The text keeps its Plate backing for legibility (and for axe, which can't see the clipped plate behind it), but with no dots left at its edge the backing never shows as a box.
- The scene posters (dive, fibres, motion, drain) are neither fetched nor shown once the live scenes are ready; they stay the fallback (reduced motion, no WebGPU or WebGL, data not loaded yet). The MRI caption has a second version for the live scene: "dots that move with the optical flow … frame by frame; the comets follow the dots that move most". The poster's caption still describes its end-diastole-to-end-systole arrows.

### Problems found while checking, and the fixes

- **Every dot on the site was a square**, the hero's included since M2: the round-dot alpha did nothing without alpha-to-coverage. All dot materials now use it (MSAA 4×). Round dots carry less ink than squares (the hero measured 0.092 of full coverage against the poster's 0.133), so the surface dots grew by √(0.133/0.092) ≈ 1.2: the live hero now measures 0.131 against the poster's 0.133, and the hand-over from poster to live doesn't change its tone.
- **The story's data was fetched every frame** (one test fired 588 requests and took the local server down with "too many open files"). The first-frame check read `canvas.dataset.live`, which is an empty string, so it never became true. It's a boolean now; the data loads once.
- **The plate went Mist** in the scenes: its blue had come from the poster layers' own backgrounds. The plate carries Plate in live mode.
- **The text's Plate backing cut a hard rectangle into the dots** (the card look again). Replaced by the ramp above.
- **The helix readout sat under the dots**: it moved above the canvas.
- **A 124 ms frame on first sight of the trails and the MRI** (shader pipelines compiling mid-scroll): all scene pipelines are compiled when the story loads. Worst frame afterwards: 32 ms on a phone at 4× CPU.
- **On phones the MRI was never seen.** The beats are compressed there and the texts long, so the slice peaked after its text had scrolled up over the scene's half of the screen. Phones run the later scenes 46svh earlier, while their text is still low.
- **The phone text lost its side padding** (the desktop scene-text rule outranked the stacked one): restored.
- The motion camera sat too close (the slice overflowed the top): 45% further back. Trail dots were bubbly (smaller now, and capped near the camera). The MRI's tone curve drops the grey around the heart, so the chambers and the septum read.

### Measured (production build)

| Check | Result |
|---|---|
| Lighthouse, home | mobile 99 (LCP 1.8 s, TBT 80 ms, CLS 0.001), desktop 100 (LCP 0.5 s); a11y / BP / SEO 100 on both |
| Transfer, home, as loaded by Lighthouse | mobile 1,225 KB (budget 1.5 MB), desktop 1,529 KB (budget 3 MB); the story adds 4.8 KB (scenes.json), 61 KB (motion), 65 KB (trails, plus 138 KB on desktop), after the hero has drawn |
| Frame times, scrolling the whole story through the drain | desktop median 4.2 ms, p95 4.8 ms, max 17.6 ms, none over 20 ms; phone (DPR 3, 4× CPU) median 11.7 ms, p95 19.4 ms, max 32 ms, 17 of 480 frames over 20 ms |
| Anti-pattern checklist | clean |

### Deviations and what's left

- The camera path is the poster bake's keyframes (hero, dive, fibres, motion, drain), eased between: no Blender export.
- Not built yet from the plan's scene notes: combing the fibre trails with the pointer, and dragging the base along the long axis to scrub the MRI's phase. The MRI loops at 1.5 s per cycle.
- Scene 6 (the PINN grid) is still the poster after the hand-over; it becomes the live trainer in M4.
- On phones the scenes share the screen with long text blocks; the MRI shows between two texts and is small there.

---

## 2026-12-01 · M2, the live heart

### What was built

- **The dots are the mesh's.** `tools/build_heart_points.py` samples the Rodero average heart into three nested Poisson-disk levels (29,232 / 78,405 / 195,543 dots; 257 / 415 / 931 KB gzipped). Each level is a prefix of the next, so an upgrade only fetches the new dots. Positions are int16 deltas along a Morton curve, zig-zagged and stored as planes. Normals and fibre directions are octahedral int8 pairs. `src/three/points.ts` decodes them with `DecompressionStream`.
- **Renderer:** three r187 `WebGPURenderer` (WebGL 2 where WebGPU is missing), TSL only. The dots are an instanced `PointsNodeMaterial` sized in pixels from the mesh spacing, lit by their normal, with the rim thinned. A depth-only copy of the surface hides the back wall. One TSL `deform` function drives the beat (twist, descent of the base, wall thickening, atria toward their centres) for the dots, the occluder and the drips alike.
- **It sits exactly on the poster.** The camera comes from `public/data/camera.json`, the same file the poster bake uses, and `setViewOffset` maps it onto the poster's on-screen rectangle. When it starts, the poster hides under a picture that matches it.
- **Colour follows the plate:** a rounded-rect distance in screen space colours each dot Halftone on the plate and on the band, Plate blue on the Mist. So the aorta and the drips can leave the plate without turning into white specks.
- **Interaction:** click or tap adds 10 bpm, and past 180 it fibrillates, and "Defibrillate" brings it back. Dragging squeezes it (long-press on touch). Keys: + and − (or the arrows) change the rate, Enter and Space squeeze. It exposes `role="slider"` with "N beats per minute". Pause stops it. The name in the text plate breathes with the ventricles (`font-stretch` 75 to 62, in a fixed box so nothing reflows).
- **When it runs:** only after the hero poster has painted and the page is idle (or on the first scroll), only while the hero can be seen, and the frame loop stops when it can't. A governor moves up a level when idle frames average under 16 ms (20 ms on phones) and steps down if they average over 20 ms for 2 s.

### Problems found while checking, and the fixes

- **72% of the dots were in the wrong place:** the encoder zig-zagged unwrapped deltas. Deltas now wrap to 16 bits first; the round trip is exact.
- 200k dots on a 1440×900 plate read as grey texture, not dots: the top level loads only on plates at least 880px tall.
- **Mobile LCP went from 1.8 s to 3.2 s** (Lighthouse, simulated): the 3D chunk started downloading 40 ms before the hero's paint, so its parse counted toward it. It now waits for the hero's `largest-contentful-paint` entry, then idle. Back to 1.8 s.
- The caption ran into the focus ring and the drips: the caption reserves 4.4 lines and stops at 27ch.
- The heart's focus ring was square inside the plate's round corners: it now takes the plate's radius.
- **The stacked hero (under 1024px) overflowed on any screen shorter than about 840px.** On a 375×667 phone the text needed 335px and had 238px; on iPad portrait the name sat above its plate. This dates from the scroll-stage change, not M2. Fixes:
  - The hero's type and gaps follow the screen's height as well as its width.
  - On stacked layouts the heart plate takes what the text leaves, between 22svh and its full height.
  - On short stacked screens the text plate drops the name, which the header right above already shows.
  - Under 500px of height (a phone on its side) the page uses the static layout.
  - Measured from 360×640 up to 1920×1080 (17 sizes), the text now fits at every size.
- Drips crossed the gap between the stacked plates and fell over the caption: on stacked layouts they fall half as far and are cut at the plate's edge.
- On 1x screens the dots rendered as hard 3px squares: the canvas renders at 1.5x there. The governor drops back to 1x if frames get slow.

### Passes

- **Keyboard:** skip link, then the brand and five links, then the heart (slider; arrows change the rate without scrolling), then Pause, then the CTAs. The focus ring is Ice, 2px, inside the plate.
- **Reduced motion:** no stage and no 3D load. The hero is a button that swaps the poster to its Ice-dot version (`aria-pressed`).
- **No WebGPU or WebGL:** no 3D fetched; the poster stays, and the controls and hint stay hidden.

### Measured (production build, compressed)

| Check | Result |
|---|---|
| Lighthouse, home | mobile 99 (LCP 1.8 s, TBT 90 ms, CLS 0.001), desktop 100 (LCP 0.5 s); a11y / BP / SEO 100 on both |
| Transfer, home, as loaded by Lighthouse | mobile 1,092 KB (budget 1.5 MB), desktop 1,261 KB (budget 3 MB) |
| Initial JS | 1.4 KB gz (boot) + 7 KB gz (stage); the 3D chunk (226 KB gz: heart 171, three core 55) loads after the hero's paint |
| Dots | preview level 257 KB (budget 300 KB); all three levels 1.6 MB (budget 2 MB) |
| Idle frame time, heart beating | desktop median 4.2 ms, max 6 ms; phone (4× CPU) median 4.2 ms, max 12.5 ms |
| Anti-pattern checklist | clean |

### Deviations from the brief

- No GSAP: the stage's progress comes from the stage plan and the CSS scroll timeline; nothing needed a tween library.
- The 200k level loads only for plates at least 880px tall (see above).
- The contact section's heart is still the static picture.
- Under reduced motion the heart doesn't beat; the "recolour" is a poster swap, not the 3D scene.

### Next (M3), and a new rule from Tomás

He asked that anything reduced to dots should **flow**: dots that move, never a still dotted picture. The scene layers are still halftone posters dissolving in through a dot mask. In M3 they become live dot fields in the same WebGPU canvas: dots moving along the fibres, the blood, the optical flow. The scene changes become dots moving from one arrangement to the next, not only a mask. The posters stay as the LCP picture and the no-WebGL fallback.

---

## 2026-12-01 · The page evolves as you scroll (Tomás: "I don't like the cards")

### What he asked

After seeing M1 locally: no cards; the page should evolve as you scroll; investigate how.

### Investigation

- **The two references he liked** (observed in Chrome, frames at 10/30/55/80% of the scroll, plus DOM and library detection):
  - *illoca.unseen.co*: one fixed full-screen WebGL canvas with one persistent object (an architect's sketch that becomes a building, then floor plans, then the interior) while the camera travels; fixed corner readouts (coordinates, email); fixed "hole" masks framing the canvas; tall sections (400 to 500 dvh) supply the scroll distance. The document itself is 100vh: it scrolls inside a Lenis container, which the brief rules out (it breaks the native scrollbar and anchors).
  - *unitedcarriers.com*: native document scroll (3,136vh) through a chain of sticky stages (hero pinned for 250vh, intro 292vh, services ~1,350vh in two sticky screens), several WebGL canvases, about 300 elements transformed per scroll, and one recurring object (a container lifted by a crane, then on a truck, then seen from above on a ship).
  - Neither uses cards. Both keep one object on screen and let scrolling advance time inside it.
- **The platform:** CSS scroll-driven animations are now in every engine (Chrome and Edge 115, Safari 26, Firefox 159 by default; web.dev, October 2026), so a sticky stage can be driven with `position: sticky` and `animation-timeline` and no scroll-jacking.

### What was built

One sticky stage for the whole story and the demos, and one plate in it that never leaves the screen:

1. The hero is the banner. Scrolling, the heart plate grows over the text plate and the header until it fills the screen (`clip-path: inset(... round)` on the story's view timeline).
2. Each scene arrives through a **halftone dissolve**: the new layer is masked by a 12px grid of dots whose radius the scroll grows until they touch (`mask-image` with a registered `--dot`), so the transition itself is drawn in the site's dots.
3. The helix-angle readout scrubs the mesh's measured angle as you move through the fibres beat.
4. After the PINN scene the plate shrinks into a frame on the right; the four demos dissolve in one after another in that frame, live, while their text passes on the Mist to the left. No demo cards.
5. The Paper (work, about, CV) slides up over the pinned plate like a sheet.

One DOM serves both modes, so every word exists once and in reading order: the stage holds the header, the plate and its decorative layers (`aria-hidden`); the beats hold all the text. Without scroll-driven animations, or with reduced motion, the stage is just the banner hero and each beat shows its own poster, as in M1.

Where things live: `src/lib/stage-plan.ts` (beat heights, ranges, the generated CSS and the numbers the script reads), `src/scripts/stage.ts` (scene pictures, readout, which demo runs), `src/pages/index.astro`.

### Problems found while checking, and the fixes

- The dive text scrolled in over the hero heart while the plate was still growing: delayed until the plate has grown.
- Engravings read as light rectangles on the blue (the card feel again): stage mode uses inverted duotones, Ice lines drawn straight on the Plate.
- The demos heading arrived while the plate was still shrinking, dark text on blue: shown only once the left side is Mist.
- **Under 1024px** text has to scroll up through the art to leave. No timing avoids it, so every text block carries a Plate backing (invisible on the plate, it stops the dots under the words), and the plate stays full screen through the demos (each demo in the top half, its text below) instead of shrinking to a frame.
- All ten masked full-screen layers were painted every frame (the capture of one scroll position timed out): each layer is now hidden before its dissolve, drops its mask once whole, and is hidden again when the next one has covered it. At any depth one or two layers are painted.
- **The production build didn't animate at all.** The CSS minifier folded `animation: linear both; animation-timeline: --story` into `animation: none` and dropped the timeline. The dev server serves CSS unminified, so it worked there. All animation wiring now lives as longhands in the inline, unprocessed stylesheet generated from the plan.
- **Mobile LCP regressed to 2.66 s:** the stage script loaded the next scene's picture at startup, and that layer, transparent but painted, became the LCP element. Scene pictures now wait for load + idle or the first scroll, and every layer is `visibility: hidden` until its own animation shows it.
- The dive text overflowed its 120svh beat and the next scene's backing cut its caption: dive beat 150svh, and a script now checks every beat's text fits (desktop: tightest 125 of 150svh; phones: 61 of 66svh).
- Lighthouse matched a stage picture to a hidden static-layout figure with the same URL (best practices 96 on mobile): stage pictures carry `?stage`; each mode loads only its own set.
- Desktop accessibility 96: axe read the scene text against Mist, because the blue behind it is a separate clipped element. Scene text now carries its own Plate backing on desktop too, so legibility no longer depends on scroll timing.

### Measured (production build, compressed)

| Check | Result |
|---|---|
| Mobile LCP, throttled trace (DPR 3, 4× CPU, Slow 4G) | 1.81 s (M1 static layout: 2.09 s) |
| Lighthouse performance, home | mobile 99 (LCP 2.0 s, TBT 10 ms), desktop 100 (LCP 0.6 s) |
| Lighthouse a11y / best practices / SEO, home | 100 / 100 / 100 on mobile and desktop |
| CLS | 0.00 |
| Scroll through the whole story, frame times | desktop median 4.2 ms, p95 4.3 ms, 2 frames over 20 ms; phone (DPR 2, 4× CPU) median 4.2 ms, p95 6.9 ms, 3 frames over 20 ms (worst 25 ms) |
| Anti-pattern checklist | clean (the dot mask's `radial-gradient` allowed by name in DESIGN.md) |

The live heart (M2) and the camera scenes (M3) go inside this same stage: the WebGPU canvas becomes the plate's first layer and the posters become its fallbacks.

---

## 2026-12-01 · M1: Astro skeleton, all content, posters, no 3D

### What exists now

The whole site without the 3D: home (every story scene as its poster with its text, which is also the reduced-motion and no-WebGL layout from here on), the four demo plates running live in 2D, the case study on Paper, about and CV, contact, the 404, the five demo pages ported to the same URLs, OG images for every page, sitemap, canonical URLs, `_headers` with the framing protection. Data and posters are generated by `tools/` (see README).

Measured outputs of the data build: surface levels of 29,232 / 78,405 / 195,543 dots (nested; 257 / 415 / 931 KB gzip, so the full 200k is 1.6 MB); 693 fibre trails, 38,323 dots in the free wall (12,051 on phones; 63 + 135 KB); occluder 6,000 triangles, 44 KB; font 41.3 KB.

### Self-check

**1. Screenshots.** Home at 390×844, 768×1024, 1440×900, 1920×1080; case study and 404 at 390 and 1440; the five demo pages at 1440. No horizontal overflow at any size. The first screen reads as the banner at all four sizes.

**2. Art-director critique.** First round, the three weakest things:
- The heart's caption sat on top of the dots. Fixed: the poster sits above a clear strip that holds the caption, never cropped.
- On phones the email was not the one large element (22px when 28 fits). Fixed: measured the address at 10.9em in Archivo wdth 62 and set the container-query steps from that.
- The FNO plate's labels were too small to read. Fixed: 15px labels, counters at scale step 2.

Second round: the hero poster was squeezed to 380×680 on phones (scoped styles never reached the `<picture>` inside the Poster component, so the image kept its HTML height); fixed, plus an `img { height: auto }` reset so a clamped width can never distort an image again. Credits lost two spaces ("2021,Zenodo"); fixed, and the build has no other link glued to a word. Deferred to M2: at 1920 the hero text is small inside its plate (the scale stops growing at 1440 by design; the breathing name and the live heart will change the plate's balance anyway).

**3. Anti-pattern checklist** (`npm run check:anti`, over `src/` and `dist/`): home, case study and 404 clean from the start; the ported demo sources had 61 findings (tracked caps, mono canvas fonts, a pulsing dot, coloured left borders, a radial gradient, arrows and an emoji in comments, a grey-to-red ramp, rainbow fluid dye). All fixed at the source; the check now returns clean. Exceptions are listed in `DESIGN.md`.

**4. Performance** (production build served with brotli; Chrome DevTools trace, mobile = 390×844 DPR 3, 4× CPU, Slow 4G; Lighthouse CLI 12 for performance scores):

| Budget | Target | Measured |
|---|---|---|
| Home LCP, mobile (throttled trace) | ≤ 2.5 s | 2.09 s (LCP = hero poster; the old site: 7.5 s) |
| Home LCP, desktop (unthrottled trace) | ≤ 1.5 s | 0.10 s locally; expect a few hundred ms more over the network |
| CLS | < 0.05 | 0.00 on every page |
| INP | < 200 ms | not measurable without interaction in M1; TBT 0 ms on home |
| Initial JS before the 3D chunk | ≤ 120 KB gzip | 1.4 KB (boot); demo plates 5 KB, loaded when near |
| Home transfer, mobile, scrolled to the end | ≤ 1.5 MB | ~580 KB (538 KB measured + the 41 KB font from cache) |
| Home transfer, desktop, scrolled to the end, cold | ≤ 3 MB | 639 KB, 20 requests |
| Preview dots | ≤ 300 KB | 257 KB (built, not yet loaded by the page) |
| Full detail | ≤ 2 MB | 1.60 MB for all 195,543 dots |
| Lighthouse performance (mobile) | ≥ 90 except home | case study 100, PINN 97, Ask Research 100, FNO 100, Fluid 100, Optimizer 96, 404 100 (home: 99) |
| Lighthouse accessibility / best practices / SEO | ≥ 95 every page | 100 / 100 / 100 on all eight pages, after fixes |

Fixes made to get there: the demo pages first scored 87–94 on accessibility (heading levels skipped, unlabelled range inputs and a select, and contrast failures from my own palette mapping: Muted text on Mist, Ink on a Plate-coloured box); all fixed. Best practices on home first scored 92 (the squeezed poster above). Image delivery: desktop posters now have an 800px variant (the 1400px ones were 287 KB of waste at DPR 1), the engraving a 480px one, the fluid plate a mobile poster, the contact heart its own 12 KB image.

**5. Keyboard, reduced motion, no WebGL.**
- Keyboard: 25 tab stops on home, in reading order, skip link first; every stop shows a 2px outline (Signal on Mist and Paper, Ice on Plate), checked by script and by eye.
- Reduced motion: each demo plate draws one still frame and is identical 1.2 s later; no CSS animation running.
- No WebGL (getContext for webgl/webgpu forced to null): home works fully (it uses none yet). The Optimizer Race page crashed; it now replaces the surface with a note and a link to the 2D race on the home page (three.js still logs its own error). The PINN page still reported a WebGL backend under the override, so its fallback to TensorFlow.js's CPU backend is **unverified**; to check in M4.

**6. Security, re-verified in the browser.** A key planted in `localStorage` the way the old page stored it is deleted on load; a key saved through the dialog is used from memory and never written. A stubbed model answer containing `<img onerror>` and `<script>` renders as text, creates no element and runs nothing.

### Decisions made during M1

- **Scene 3 is a peel, not a fly-in.** The wall is ~10 mm thick, so a camera literally inside it sees a 2 mm patch. The camera stays just outside the free wall and the layers above the current depth are removed; the depth moves from outside to inside. The live scene will do the same.
- **The helix readout reads the field.** Measured over the free wall it runs +81° (inside) to −57° (outside), consistent with the mesh's +80°/−60° rule. Between 60% and 65% depth the field turns fast, from +21° to −40°; that is the rule-based field itself, and the readout will show it as it is.
- **Posters are baked in Python from the same dots and camera keys**, as a stand-in until the live scene exists; M3 re-bakes them from the WebGPU scene so the swap from poster to live is exact. The drain poster depicts the analytic motion at one instant.
- **The PINN poster is a real run**: 2-20-20-20-1 tanh, ν = 0.02, 64×32 grid, Adam, 1,500 steps, loss 3.8 × 10⁻³ (PyTorch). The page says so in the caption.
- **The demo pages were ported by a script** (`tools/port_demos.py`) and then fixed by hand; their full redesign (and the optimizer's move to WebGPURenderer, and dash patterns to tell its four racers apart instead of four light tones) is M4.
- **The key fix and the OG images came early** (planned for M4 and M5) because the files were open anyway.

### Not done in M1

- Deploy: Cloudflare's build settings need changing (build `npm run build`, output `dist`), and wrangler isn't logged in on this machine. The framing headers can only be verified on the deployed site.
- Everything 3D (M2 onward).

---

## 2026-12-01 · Phase 1, Tomás's answers

1. **Case studies.** Only the Carbopol thesis is published: the compressed network is 90% smaller and keeps about 90% of the original's velocity accuracy. Parameter Golf comes off the site everywhere (case study, About, CV). WarpPINN-Fiber can't be shared yet, so the site never names it; scene 4 keeps the wording already public on the old site ("PINN architectures that estimate how the heart moves, in JAX") and drops the WarpPINN reference too, so nothing points at the unpublished work.
   - Consequence: "Selected work" is one case study, not three. The Paper band opens with it as a single feature (heading = the project's name); the section heading "Three projects and their numbers." is gone.
   - Its figure: no figure from the thesis was supplied, so the figure is drawn from the one number: 100 dots for the original network's size, 10 left after compression, with the velocity accuracy stated beside it. Nothing beyond the stated number is implied. A real figure from the thesis would replace it.
2. **Graz motion data:** none. Scene 4 shows the public MRI only; its arrows are optical flow (OpenCV Farnebäck) measured on that MRI and are labelled as such.
3. **Copy approved**, with: "we still work together" stays; the degree is "MSc in Engineering Sciences, Mechanical Engineering"; the course-selection app stays off.
4. **Cloudflare:** Tomás asked me to change the build settings myself. Wrangler isn't logged in on this machine; the change happens at the M1 deploy, after he logs in once.

---

## 2026-12-01 · Phase 0, inventory

### What the repo is today

A static site with no build step: `index.html`, `css/main.css`, `js/{main,figure,chapters,scenes,site}.js`, five demo pages under `projects/`, deployed by Cloudflare Pages from `main` (README: no build command, output `/`). The live site answers with `Server: cloudflare`, `CF-Cache-Status: HIT`.

### Content

| Where | Content | Fate |
|---|---|---|
| Hero | "I teach physics to neural networks." + lede + "See the demos" / "Read the CV" | Keep the headline and both CTAs. Lede rewritten (see plan). |
| Stage caption | "The average adult heart, from CT scans (Rodero et al. 2021)." + pace button + bpm + "Pause the motion" | Keep the caption idea and bpm readout. The pause button goes: the heart now rests at 60 bpm and reduced motion is honoured; the WCAG 2.2.2 control moves to the story (see plan, "Pause"). |
| Research, 3 frames | "A heart is a pump made of fibres." / "+60° inside, −60° outside." / "From images to motion." with body copy | Keep all three as story beats 2, 3, 4. Copy trimmed and Graz put in the past tense. |
| Demos intro + 5 chapters | Names, one paragraph each, tool lines, "Open the demo" | Keep all five. PINN becomes story scene 6; the other four become plates. Tool lines dropped (one sentence of framing each). |
| "Your numbers" | Returning visitors see their last demo numbers (`localStorage.demoStats`) | Drop. The brief allows three small touches and this isn't one of them. The demos may keep writing `demoStats`; nothing reads it. |
| About | A five-paragraph letter with a 56px avatar | Keep, shortened to four paragraphs, avatar 64px. |
| Work ("Where I've been.") | 9 timeline entries + tools line | Keep as the CV section on Paper. |
| Contact | "Write to me." + email + GitHub + LinkedIn + CV + credits + giant surname | Keep everything but the giant surname and the full-red field. |
| Meta | Title, description, canonical, OG/Twitter, JSON-LD `Person` | Keep; JSON-LD extended with `alumniOf`, `knowsAbout`, `sameAs`. |
| A11y | Skip link, reduced-motion rules in CSS and JS | Keep. |

### Assets

| File | Size | Fate |
|---|---|---|
| `heart.bin` (HRT2, ~40k tris, region/Z/RHO/activation per vertex) | 440 KB | Replaced by `public/data/heart/*` from the new sampler. The decimated surface survives as the depth-only occluder mesh. |
| `fibres.bin` (1,154 streamlines) | 502 KB | Replaced by the wall-trail buffer for scene 3. |
| `tools/heartfibres.py` | 12 KB | Kept for reference; its VTK reading and streamline tracing are reused in `tools/build_heart_points.py`. |
| `media/mri-4ch.mp4` + `.jpg` | 155 + 18 KB | Keep; becomes the texture of the scene-4 plane, drawn as dots. |
| `media/lower-1669.jpg` | 186 KB | Keep, duotoned Plate/Ice, resized, AVIF (~25 KB). Scene 2 figure. |
| `media/pettigrew-1860.jpg` | 44 KB | Keep, duotoned, AVIF. Scene 3 figure. |
| `me.jpg` | 56 KB | Keep as a 128px AVIF avatar (~5 KB). |
| `og.jpg`, `_og.html` | 72 KB | Replaced per page in M5. |
| `cv.pdf` | 84 KB | Keep the link. **The PDF itself is stale**: it says Graz "February 2026 – Present" and "Currently conducting research … at the University of Graz", and it publishes a phone number. I don't edit the PDF; flagged to Tomás. |
| `fonts/` Bricolage Grotesque, Source Serif 4 (+italic) | 384 KB | Drop (banned by the brief). |
| `brand/linkedin_banner.png` | 502 KB | Was missing; copied from `Downloads/linkedin_banner_tomas.png` (3168×792). Not deployed: it sits outside Astro's `public/`. |

### Credits (all kept, wording in the footer and on the pages that use each asset)

- Heart mesh and fibre field: Rodero et al. 2021, "Linking statistical shape models and simulated function in the healthy adult human heart", PLOS Comput Biol, doi 10.1371/journal.pcbi.1008851; average four-chamber mesh, Zenodo 4593739, CC BY 4.0. The paper's data statement also lists Zenodo 4590294 and 4506930; credit 4593739, the record we use. Changes: resampled into points.
  - Checked 2026-12-01 against the paper and the record: CT scans of 20 asymptomatic adults; the shape model, and so the average mesh, is built from 19 (case 20 couldn't be aligned). The caption says 19, not the brief's 20.
  - Rule-based fibres run from α_endo = +80° to α_epi = −60° (paper section 2.6; record: "from 80˚ to -60˚"). Today's site and the brief say ±60° and "about 120 degrees"; the rebuild uses −60° / +80° and about 140 degrees.
  - The data: `average.tar.gz`, 58.2 MB, an ASCII VTK unstructured grid of tetrahedra with fibre VECTORS per cell, region tags per cell, and UVCs (ρ, φ, Z, V) per point. Downloaded in M1, not committed.
- Cine MRI, four-chamber view: Doregan (own work, 2018), Wikimedia Commons `4CH_cine_infarct.gif`, CC BY-SA 4.0. Description: "Cardiac MRI 4-chamber cine with chronic inferior infarction". The caption says so and never calls it a healthy heart. Changes: re-encoded, redrawn as dots; the dot rendering is shared under CC BY-SA 4.0.
- Richard Lower, *Tractatus de Corde*, 1669, Wellcome Collection, CC BY 4.0. Changes: tinted.
- James Bell Pettigrew, 1860, public domain.
- Demo references already on the demo pages: Raissi et al. 2019 (Burgers PINN), Stam 1999 (stable fluids), Li et al. 2021 (FNO), the 22 papers in the RAG corpus. Kept.

### Security, verified against the code on 2026-12-01

1. **XSS in Ask Research: not present any more.** The model's answer is written with `textContent` (`projects/rag-scientific-ml/index.html:579`), error text likewise (:583), and every `innerHTML`/`insertAdjacentHTML` path escapes its data with `escapeHtml` (:465–470, :518, :530). The corpus panel was fixed in September. Still worth hardening: `projects/pinn-playground/index.html:546` puts `'Error: ' + e.message` through `innerHTML` (TF.js error text, not user input). M4 replaces both pages' HTML-string rendering with DOM building, so no sink is left to regress into.
2. **API key in `localStorage`: present.** `loadCfg`/`saveCfg` (:289–292) persist `{url, model, key}` under `STORAGE_KEY`, and the page copy says so (:200, :232). M4 fix: the key lives in a module variable for the session only; on load the page deletes any key a previous version stored (`localStorage` entry rewritten without `key`); endpoint and model may still persist; copy changed to "Your key stays in this tab's memory and is gone when you close it."

### Framing protection: it doesn't exist

The brief says to keep "the framing protection (the site refuses to be iframed)". There is none: no `X-Frame-Options` or `frame-ancestors` in the live response headers (checked with `curl -I https://tdorffer.com/`), none in the repo, none anywhere in git history (`git log -S` for `frame-ancestors`, `X-Frame-Options`, `window.top`, `_headers`). M1 adds it as `public/_headers` for every path: `Content-Security-Policy: frame-ancestors 'none'` and `X-Frame-Options: DENY`.

### Why the current home page painted at 4.3 s with LCP at 7.5 s

From the code: the hero `h1` is translated out of its mask (`.js .mask-lines .line > span{transform:translateY(110%)}`, `css/main.css:126`) and the lede and buttons are `opacity:0` (`.js .rise`, :129) until `js/site.js` runs. That script is `defer`red behind Lenis from jsDelivr (a new cross-origin connection), with a 3 s fail-safe in the head. Meanwhile three fonts (384 KB) are preloaded and `three` comes from a second CDN through an import map. So the first paint has nothing to show until a CDN round trip and a script finish, and the LCP element then animates in for 0.9 s.

Rules for the rebuild: nothing in the first screen is hidden, offset or waiting on JavaScript; the LCP element (hero text or hero poster) never animates in; one font file; no third-party origin at runtime.

---

## 2026-12-01 · Phase 1, decisions

Each decision is mine unless it says otherwise; Tomás can overturn any of them.

1. **Astro, not vanilla.** Case studies want MDX in a content collection, per-page OG images, a sitemap and a shared layout across about ten pages; Astro gives that with zero JS by default and Vite code-splitting for the 3D chunk. Nothing in the brief favours staying vanilla. The five demo pages become Astro pages at the same URLs (`/projects/<slug>/`), so no link breaks.
2. **Deploy.** Astro needs a build. The README says Cloudflare Pages with no build command; the brief says Workers. M1 adds a `wrangler.jsonc` (Workers static assets, `assets.directory: ./dist`) and `public/_headers`. **Before the M1 merge, the Cloudflare build settings must change** (Pages: build command `npm run build`, output `dist`; Workers Builds: deploy command `npx wrangler deploy`). That is a change on Tomás's account; I'll say so at M1 and not merge until it's done.
3. **three r187, WebGPURenderer, dots as `PointsNodeMaterial` on an instanced `Sprite`.** Checked in the r187 source (`src/materials/nodes/PointsNodeMaterial.js`): a `Points` object is limited to 1 px points on WebGPU, but the same material on a `Sprite` with `count = N` renders instanced camera-facing quads and honours `sizeNode` in pixels (scaled by DPR, with optional attenuation). That is exactly the instanced-quad approach the brief asks for, maintained by three, and it falls back to WebGL 2 with the renderer. The circular SDF and halftone radius go in `opacityNode`/`sizeNode`; all motion in `positionNode`. No `ShaderMaterial`, no `onBeforeCompile`, no post passes.
4. **Occlusion.** Dots don't hide the dots behind them. A depth-only pass of the decimated surface (the same TSL deformation applied to its vertices) occludes back dots. Fallback if it costs too much: zero size when N·V < 0.
5. **Bundle weight.** `three/webgpu` minified is about 305 KB gzip (measured: esbuild bundle of `three.webgpu.js` r187, 1,117 KB raw). It loads after first paint as the 3D chunk with GSAP and ScrollTrigger (~45 KB) and the scene code. Initial JS stays a small bootstrap (target under 15 KB gzip).
6. **No Lenis.** Native scroll keeps anchors, the scrollbar, touch and reduced motion correct for free; ScrollTrigger's `scrub: 0.6` gives the camera its inertia.
7. **Camera path in Blender 4.2** (installed). `tools/camera/heart_path.blend` holds one camera on a path with markers per scene; `tools/camera/export_camera.py` (run with `blender -b`) samples positions and look-at targets to `public/data/camera.json`; the site rebuilds two `CatmullRomCurve3`s. The poster baker reads the same JSON.
8. **Point data.** `tools/build_heart_points.py` (meshio + numpy + scipy; PyVista optional) reads the Rodero average mesh, extracts the surface with per-face fibre vectors from the adjacent tetrahedra, and orders 200k area-weighted samples by weighted sample elimination (Yuksel 2015) so any prefix is itself Poisson-like. The 30k, 80k and 200k levels are nested prefixes, shipped as three files (`p030`, `p080` with the next 50k, `p200` with the next 120k), so an upgrade downloads only the new points. Quantisation: position int16 (bounding box in the manifest), normal and fibre int8 **octahedral pairs** (2 bytes each, still int8; a deliberate change from three int8s, saves 2 bytes per point at no visible cost), label uint8. Byte-planar layout, Morton order within each level, gzip -9; decoded with `DecompressionStream`, because Cloudflare won't compress `application/octet-stream`. If the 30k file comes out over 300 KB, the level drops to the largest count that fits and this log says what it is.
9. **Scene 3 data** is a second set of dots: trails sampled every ~1 mm along streamlines through a sector of the left-ventricular free wall, with transmural depth per dot, so the helix-angle readout shows the field's own angle at the camera's depth.
10. **Scene 6 PINN trains in a Web Worker in hand-written JavaScript**, not TF.js: a 2→20→20→20→1 tanh network, forward-mode for u_t, u_x, u_xx, reverse-mode through those for the weights, Adam. That keeps a second GPU context and ~1 MB of TF.js off the home page and the main thread free for INP. A Node test checks the gradients against finite differences. The full demo page keeps TF.js, self-hosted.
11. **The MRI plane's drag.** The brief says the plane is a four-chamber plane and the user drags "along the heart's long axis". A four-chamber plane contains the long axis, so sliding it along that axis changes nothing. My reading: the drag pulls the heart's base along the long axis, which scrubs the cardiac phase (pull toward the apex is systole), and the MRI frame and displacement arrows follow. Arrow keys step the phase. Open to correction in the copy review.
12. **Colour rules the token table didn't cover** (computed in `design/tokens.json`): Signal on Plate is 1.05:1, so the focus ring on Plate is Ice; Signal on Mist is 4.19:1 and Muted on Mist 3.59:1, so small text and links on Mist are Ink; Halftone on Mist is 1.04:1, so dots that leave the plate turn Plate blue.
13. **Fonts.** Archivo variable from google/fonts (OFL), instanced to wdth 62–100 and wght 200–600 (the ranges used), Latin subset, one woff2, preloaded. Two metric-matched fallbacks on local Arial: one for text (wdth 100) and one for display (size-adjust matched to wdth 68 advances), so a late font changes neither line breaks nor heights. `tnum` support in Archivo to be confirmed in M1; if it's missing, readouts get fixed-width digit cells.
14. **Background halftone** is an inline SVG tile (12 px wide, repeat-x), so it costs no request and no WebGL context.
15. **Scroll-driven CSS** (`animation-timeline`) drives the plate's inset and corners. Where it's unsupported, the 3D chunk's ScrollTrigger drives the same custom properties; without either, the plate stays as it is and nothing breaks.
16. **The brand skill lives outside the repo**, in Tomás's user-level skills folder, so the repo carries only `DESIGN.md`. The skill's content mirrors it.
17. **The engravings stay**, as small duotone figures (Plate and Ice) beside beats 2 and 3, credited with "tinted". They're the only pictures on the page that aren't my data, and they're about fibres, which is the subject.
