# tdorffer.com design system

The site must look like the same person as `brand/linkedin_banner.png`: blue rounded panels on a light grey ground, a halftone dot heart whose bottom dots drip downward, and light condensed white title text. Values live in `design/tokens.json`; this file says how to use them.

**The idea:** every dot is a sample point. In a PINN, collocation points are where the network must obey the physics. The site is drawn with one population of dots that changes job as you scroll, and every dot comes from real data: the Rodero et al. 2021 heart, its fibre field, a cine MRI, a PINN's residual.

## Colour

Nine colours, two hues (blue and its greys). No black, no third hue, no gradients except the halftone dots themselves.

| Token | Hex | Use |
|---|---|---|
| Plate | `#2950DB` | Plates: the hero, the story, the demos, contact |
| Signal | `#274FED` | Links, focus and active states on Paper/Mist; the page's bottom band |
| Ice | `#EEF2FF` | Text and focus ring on Plate |
| Mist | `#D4D4E7` | The page around the plates |
| Paper | `#FFFFFF` | Reading pages: work, about, CV, case studies |
| Ink | `#0B1B4F` | Text on Paper and Mist |
| Halftone | `#C9D1ED` | Dots on Plate (decorative) |
| Periwinkle | `#CBD6FF` | Secondary text on Plate, 28px and up |
| Muted | `#5B6B99` | Captions and credits, on Paper only |

Pairings that fail and are therefore banned: Signal on Plate (1.05), Muted on Mist (3.59), small Signal text on Mist (4.19), Halftone on Mist (1.04). See `contrast` in the tokens.

## Type

One family: **Archivo** variable, self-hosted, one Latin woff2 instanced to wdth 62–100, wght 200–600, preloaded, with metric-matched Arial fallbacks so the swap moves nothing.

- **Display** (hero headline, story headings): wdth 68, wght 250. **Headings on Paper**: wdth 75, wght 300. One voice per headline: no word in another colour, weight, width or style.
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
- Touch: `touch-action: pan-y` on everything interactive except the PINN drawing row; nothing calls `preventDefault` on scroll outside the heart.

## Motion

- One immersive 3D moment (the story, 0–700vh), then a normal, fast page.
- Motion answers a person or the data: the beat, a click, the scroll through the story, a demo running. Nothing else animates in. Body text never moves; headings don't either.
- Plate corners and inset follow the scroll with CSS scroll-driven animations. The camera follows a Blender path scrubbed by GSAP ScrollTrigger.
- `prefers-reduced-motion`: no flythrough, no smooth scroll, no breathing name; each scene is a poster with its text; a tap on the heart changes its dot colour only.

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
- **The demo pages' inner UI** keeps the old pages' pixel font sizes until their redesign in M4; the rule is relaxed only under `src/demos/` and `dist/projects/`.
- **Muted on the demo pages** maps to Ink, except inside Paper panels, because those pages put secondary labels directly on Mist, where Muted fails (3.59:1).
- **Equations** in case studies, if any, are MathML in the browser's math font: the one exception to one family.
- **White (Paper) on Plate** marks the highlighted item in demo canvases (the operator's curve, the current trail). Paper is a token; it reads as the brightest tone, not a new hue.
