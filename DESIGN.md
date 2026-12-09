# tdorffer.com design system

The site must look like the same person as `brand/linkedin_banner.png`: blue rounded panels on a light grey ground, a halftone dot heart whose bottom dots drip downward, and light condensed white title text. Values live in `design/tokens.json`; this file says how to use them.

**The idea:** every dot is a sample point. In a PINN, collocation points are where the network must obey the physics. The site is drawn with one population of dots that changes job as you scroll, and every dot comes from real data: the Rodero et al. 2021 heart, its fibre field, a cine MRI, a PINN's residual.

## Colour

Thirteen colours: blue and its greys, plus heat. Heat is one warm colour (Accent) with a twin for light grounds (Ember) and a cool partner for signed data (Cold). Heat is a quantity, never decoration: Accent, Ember and Cold are never on buttons, links, headings, rules, backgrounds or icons. No black. No gradients except the halftone dots and data legends. No cream, beige or terracotta.

| Token | Hex | Use |
|---|---|---|
| Plate | `#2950DB` | Plates: the hero, the story, the demos, contact |
| Signal | `#274FED` | Links, focus and active states on Paper/Mist; the page's bottom band |
| Ice | `#EEF2FF` | Text and focus ring on Plate and Night; the zero of the diverging map |
| Mist | `#EDEEF3` | The page around the plates |
| Paper | `#FFFFFF` | Reading pages: work, about, CV, case studies |
| Ink | `#0B1B4F` | Text on Paper and Mist |
| Halftone | `#C9D1ED` | Dots on Plate and Night (decorative) |
| Periwinkle | `#CBD6FF` | Secondary text on Plate, 28px and up |
| Muted | `#5B6B99` | Captions and credits on Paper, and on Mist |
| Night | `#06103A` | Ground of the 3D chapters and the Lab |
| Accent | `#FF7A45` | Heat on Night and Ink: PINN residuals, error, the positive end of the diverging map, the helix numeral. Text on Night (7.11) and Ink (6.33). Never on Plate (2.49), Paper (2.59) or Mist |
| Ember | `#C44310` | Accent's twin on Paper and Mist: the MRI's fastest dots, error series in figures. Text on Paper (5.05); marks only on Mist |
| Cold | `#4169FF` | The negative end of the diverging map on Night (4.10). Data only, and the helix numeral |

**The diverging map** (a signed quantity, such as the helix angle): Cold at the negative end, Ice at zero, Accent at the positive end, on Night only. Its legend is a gradient between those three tokens.

Pairings that fail and are therefore banned: Signal on Plate (1.05), Halftone on Mist (1.31), Accent on Plate (2.49), Accent on Paper (2.59), Accent on Mist (2.23), Signal on Night (2.9988). Cold on Night (4.10), Cold on Ice (4.00) and Ember on Mist (4.36) carry marks and large text only. See `contrast` in the tokens.

## Type

One family: **Archivo** variable, self-hosted, one Latin woff2 instanced to wdth 62–100, wght 200–600, preloaded, with metric-matched Arial fallbacks so the swap moves nothing.

- **Display** (hero headline, story headings): wdth 68, wght 560. **Headings on Paper**: wdth 75, wght 560 (v4, checkpoint D). One voice per headline: no word in another colour, weight, width or style.
- **Body**: wdth 100, wght 400, 18px at 390px wide rising to 20px at 1440px, line-height 1.5, at most 66 characters per line.
- **Scale**: ratio 1.25 from body size (step 0). Use only the steps in the tokens; nothing in between.
- **Readouts** (bpm, helix angle, loss, step): tabular figures in Archivo. Never a monospace font.
- **The one type moment**: the hero name changes width with the live heart rate (wdth 62 at systole, 75 at rest), inside a box sized for its widest state with `contain: layout`, so it never moves anything else.
- Sentence case everywhere. No all-caps, no tracked labels, no eyebrows above headings.

## Shape and layout

- **The plate** is the only structural device: a flat Plate-blue panel with one radius, `clamp(20px, 2vw, 40px)`. No other element is rounded. No shadows. No borders on cards or panels.
- The page is Mist with plates on it, `edge` margin around them and `gutter` between them, the banner's proportions. Paper sections are full-width white bands with no radius.
- Halftone dot bands (Signal dots on Mist, growing to a solid Signal strip) sit at the bottom of the first screen and at the end of the page. They are a pre-rendered SVG tile, never WebGL.
- Left-aligned and asymmetric. Text sits beside or below a plate, or on a plate's flat colour; never centred, never over a gradient or over moving dots (the dots fade where text sits).
- 12 columns on desktop, 8 on tablet, 4 on phones.

## Interaction and focus

- Focus: 2px outline, 2px offset; Signal on Paper and Mist, Ice on Plate. Always visible on keyboard focus.
- Links are underlined (1px, offset 0.2em; 2px on hover). Buttons are flat rectangles with no radius: Ice fill with Plate text on Plate, Signal fill with Paper text on Paper.
- Hover changes the underline or the fill, never position or shadow.
- Touch: `touch-action: pan-y` on everything interactive except the PINN drawing row; nothing calls `preventDefault` on scroll outside the heart. A sideways drag across the fibres combs them, as the mouse does; a vertical one scrolls (v5, M17.2).

## Motion

- **One stage, one plate.** The story and the demos happen in one sticky stage; the plate never leaves the screen. It grows from the banner's heart plate to the full screen, carries the scenes, shrinks into a frame for the demos (desktop), and the Paper slides over it. No cards.
- **The scenes are live dots** (WebGPU, TSL, `src/three/`): the heart's own dots are carried from scene to scene, and every position is a pure function of the scroll and the clock, so scrolling back plays the story backwards. The posters are the first paint, the reduced-motion layout and the fallback; where a poster gives way to live dots, or to another poster, it does so through the halftone dissolve (dots growing on a 12px grid) or a 0.6s fade under the live dots, never a cut.
- Everything is scroll-driven on the story's own view timeline (`animation-timeline`), on native scroll: anchors and the scrollbar keep working. No Lenis, no scroll-jacking. The wiring lives in the inline stylesheet generated by `src/lib/stage-plan.ts` (the minifier breaks `animation` shorthands).
- Motion answers a person or the data: the scroll, the beat, a click, a demo running. Nothing fades or slides up on arrival; text simply scrolls and holds.
- Text on the plate carries a Plate backing, so it stays legible whatever the timing. Live dots shrink to nothing as they near a block of text (a 96px halftone ramp, 44px on stacked layouts), so the backing never shows as a box.
- On phones (under 768px) each scene keeps a band at the top of the screen, down to the words' sticky line (`--text-top`, 54svh), and the words scroll up behind it: the band is in front, the words behind, so no dot has to vanish under them. The dots only fade within 24px of the band's lower edge (v5, M17.1).
- The heart turns with the scroll, so its dots read as an object: 14° through the dive and the fibres, back to 0° as the MRI arrives (a flat slice); at the hero it sways 4° on a 24 s clock. Positions stay a function of the scroll and the clock (v5, M18.1).
- `prefers-reduced-motion`, or no scroll-driven animations: the static layout, each scene a poster beside its text; nothing moves on its own.

## Dots

- **Every dot is a sample of real data** (the mesh, its fibres, the MRI, a PINN's residual), and **dots move**: anything reduced to dots flows (along fibres, with the tissue, downhill along a gradient, falling onto a grid), never a still dotted picture where it can be live.
- A dot's radius carries the value (light, brightness, residual). Its colour carries where it is (Halftone on Plate, Night and the band; Plate on Mist; Ice for the one highlighted thing), except for heat: Accent, Ember and Cold carry a value (residual, speed, helix angle), and only on the grounds the colour table allows.
- Round dots, always: alpha-to-coverage with MSAA in WebGPU. A sprite of size S draws radius 0.44 S; the live heart's ink matches its poster's (0.131 vs 0.133 of full coverage).
- Things told apart by dots are told apart by pattern or rhythm too (dash patterns in the optimizer, solid/dashed/dotted loss curves), never by colour alone.
- Figures made of dots play their data as they scroll in, on a view timeline: the compression figure starts as the whole network and drains to what distillation keeps; dot bars fill to their values. Under reduced motion, or without scroll-driven animations, they are the still final state (v5, M19.1).

## Loading

- **An intro on the first page of a visit, and only there** (`src/scripts/intro.ts`, v3 M6.1, replacing the 1-bit loading screen at Tomás's choice). The plate covers the screen; dots stream in from beyond its edges along a spiral and settle into the heart (one dot per cell of the poster's density map, radius carrying the density), the readout counting 0 to 60 bpm (1.0s); the heart beats once and the plate lands in the banner's layout (0.6s), uncovering the name, the H1, the header and the band together. 1.6s in all, once per session (`sessionStorage.intro`), never under reduced motion, skipped if the page starts more than 2.5s after navigation. A scroll, key, wheel or tap drops it in 0.22s. The live heart loads under it as on any first visit.
- It is decided before the first paint (an inline script sets `html[data-intro]`) and skipped on a later page of the same visit, a reload, back/forward, a link with a hash, reduced motion, no scroll-driven animations, no 3D context, or a screen under 500px tall. Those get the old behaviour: the hero poster is the heart until the live one, matched to it, takes over invisibly.
- Either way the first paint is real content (the hero's words, the LCP, are painted under the cover); detail streams in levels (30k, 80k, 200k dots); the heart's code and first files are fetched together, and its pipelines compile off the main thread before its first frame.
- An indicator appears only when someone is waiting: the 3D is more than 2.5s late, or they pressed the heart before it was live. It counts the dots that have arrived. Never a percentage.
- Nothing heavy is requested before the hero's largest paint, whoever asks (`painted()` in `src/scripts/heart-load.ts`); outside the first visit it also waits for idle time or the first scroll.

## 1-bit

Where a picture is reduced to ink or no ink (the two engravings):
- **One image pixel per device pixel**, drawn at runtime at the size shown (`image-rendering: pixelated`) and redrawn on resize. A 1-bit picture that gets resampled turns grey or moirés.
- **Anything that moves is ordered-dithered** against one 64×64 blue-noise map (`src/data/dither.json`, made by `tools/build_dither.py`): a pixel is ink where the tone beats its threshold, so it is stable from frame to frame. Error diffusion only for stills: it crawls when animated.
- **Stills use Atkinson** error diffusion, which passes on three quarters of each pixel's error: the paper's stains drop out and engraved lines stay whole. The faintest tones are dropped before dithering (they are the paper, not the engraver).
- On the stage an engraving's ink arrives as it scrolls into view, pixel by pixel in blue-noise order, and leaves the same way; the static layout prints it whole.
- Colour follows place, as for dots: Ice ink on Plate and Plate ink on Ice for the engravings.

## Demo pages

Two parts on every demo page: **the instrument** (the demo, its controls and readouts) on one Plate in Ice, and **the reading** (what it is, why it matters) as plain text on Mist, in columns, never in boxes. On the plate the chosen state and the main action are Ice fills; everything else is an underlined text button. Shared rules in `src/styles/demo.css`.

## Voice

First person, short, specific, mostly straight. At most one light line per section, usually in a caption, never in the facts. CTAs say what happens ("Open the PINN demo"). Numbers are real or they're a visible TODO.

## Anti-patterns: a literal checklist

Run before calling any milestone done. Every grep must come back empty, and then check visually.

| Banned | Replacement | Check |
|---|---|---|
| Inter, Geist, Space Grotesk, Instrument Serif, Bricolage Grotesque, any serif, any mono for labels | Archivo | `rg -i "inter\b\|geist\|space grotesk\|instrument serif\|bricolage\|source serif\|monospace\|ui-monospace" src public/*.css` (monospace allowed only in demo code blocks) |
| An accent word in a headline (italic, colour, weight) | One voice per headline | `rg "<h[1-3][^>]*>.*<(em\|i\|strong\|b\|span)" src` |
| Tracked all-caps eyebrows | No eyebrows | `rg -i "text-transform:\s*uppercase\|letter-spacing:\s*0?\.[1-9]" src` |
| 12/14/16/24/30/36/48/60/72 px ladders | The 1.25 scale steps | `rg "font-size:\s*\d+px" src` must only match token definitions |
| Purple/indigo gradients, gradient text, glows, neon, near-black + one accent, cream + terracotta | The nine tokens, flat | `rg -i "gradient\|text-shadow\|box-shadow\|drop-shadow\|#0a0a0c\|#111\b\|#ff5a4e\|background-clip:\s*text" src` (the halftone SVG is the one allowed gradient-like thing) |
| Centred hero with a pill badge; three identical icon cards; bento grids; stat-banner rows; 01/02/03 outside a sequence; uniform radius + soft shadow; glassmorphism; coloured left borders | Plates and plain text | `rg -i "backdrop-filter\|border-left:\|border-radius" src` (border-radius only via `var(--radius)` on `.plate`) |
| Middle-dot meta strings; "Word — fragment" labels; "→" after CTAs; mono small labels | Sentences | `rg "·\| — \|→\|&rarr;\|&middot;" src` |
| Fade-and-slide-up on every section; hover lift; cursor-follower blobs; marquees; percentage preloaders; scroll-jacking that breaks anchors or the scrollbar | Motion that answers the person or the data | `rg -i "translatey\|@keyframes.*(fade\|rise\|slide)\|marquee\|%\s*loaded" src` |
| Floating blobs, chrome, particle galaxies, glowing AI-brain graphs, spinning globes | Only my data | Visual check: every dot traces to a file in `public/data/` |
| Emoji, confetti, mascots, "Hi, I'm Tomás 👋", "passionate", "crafting", "let's build something amazing" | Plain first person | `rg -i "passionate\|crafting\|amazing\|let's build\|hi, i'm\|[\x{1F300}-\x{1FAFF}]" src` |
| Invented metrics, testimonials, logo walls, lorem ipsum | A visible `TODO` and a question to Tomás | `rg -i "lorem\|testimonial"`; every number in copy has a source noted in the MDX frontmatter |

## Exceptions (each one deliberate, each one allowed by name in `tools/check_anti_patterns.mjs`)

- **Data legends** may show a gradient between token colours: the PINN demo's colour bar runs Plate to white to Ink, the two-hue diverging map its heat map uses. Nothing decorative is a gradient.
- **Arrows in math.** A `←` inside MathML (`<mo>`) is notation (an update rule), not an arrow on a call to action.
- **Muted on the demo pages** maps to Ink, except inside Paper panels, because those pages put secondary labels directly on Mist, where Muted fails (3.59:1).
- **The halftone dissolve** uses `radial-gradient` only as a `mask-image`: a hard-edged dot (solid to clear in 0.75px) tiled on a 12px grid, its radius scrubbed by the scroll. It is never seen as a gradient.
- **Equations** are MathML, set in Archivo with the browser's math font only as the fallback for operators Archivo lacks.
- **White (Paper) on Plate** marks the highlighted item in demo canvases (the operator's curve, the current trail). Paper is a token; it reads as the brightest tone, not a new hue.
- **1-bit pixels are square and are not data dots.** The engravings' pixels are a printing process, one device pixel each, not samples of data: they follow the 1-bit rules above, not "round dots, radius carries the value".
