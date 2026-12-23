# tdorffer.com design system

**The idea:** the site is one fall. You start on a ledge at noon, jump, and drop past every project to the workshop at sunrise. The islands are the projects. The person falling is Tomás. The land below is Santiago, the Andes and the coast, drawn from public satellite and elevation data, under the stars that are really there.

Everything on a page is one of three things: the world, words about the work, or something you can touch. If it is none of them, it goes.

This replaces the blue "plates" system of early December 2026 and the island tour that followed it. Both are in the git history.

## Colour

White words over the sky; saffron for whatever can be touched, like the sail. The rest of the colour comes from the hour of the day.

| Name | Hex | Use |
|---|---|---|
| `--cloud` | `#fffdf6` | Words over the sky and on navy |
| `--saffron` | `#ffb938` | The main button, underlines of links, focus, the reader's selection. Navy on it is 9.4:1 |
| `--gold`, `--amber` | `#ffc65a`, `#eea52e` | The same cloth with wind in it (hover); its underline on a light page |
| `--navy` | `#14213a` | Words on saffron; the panel the experiments run on |
| `--day`, `--night` | `#2c5a96`, `#0f2245` | The sky before the pictures arrive |

Reading pages take the light of the stop they belong to (`data-hour`). Contrast is against the ground.

| Hour | Pages | Ground | Text | Marks in figures | What went wrong |
|---|---|---|---|---|---|
| noon | Carbopol | `#e6f0fa` | `#14284a` 12.7 | `#1f66b8` 5.0 | `#b8401f` 4.8 |
| dusk | RouteGraph | `#eee8f6` | `#2a2148` 12.4 | `#6a47a8` 5.7 | `#b8401f` 4.6 |
| sunset | Lab and its experiments | `#fbe7e0` | `#43202e` 11.9 | `#b4442a` 4.6 | `#8c2f52` 6.7 |
| night | Heart pump, Turbo Files | `#0f2245` | `#f1f5ff` 14.4 | `#ffb938` 9.2 | `#ff8f6b` 7.0 |
| sunrise | About | `#f5e9ef` | `#33233f` 12.2 | `#a14a6c` 4.8 | `#b8401f` 4.7 |

Experiments draw on navy with four colours that stay apart for colour-blind readers (`src/lib/panel.ts`): cloud, saffron, sea and coral. Each also has its own dash or shape, so nothing depends on colour alone. Colours are written once, in `base.css`, `pages.css`, `demo.css`, `panel.ts` and `stops.ts`; everything else uses their names.

No cream paper, no grey text, no black, no third accent.

## Type

- **Federo** for names: the site's owner, the projects, headings. It has one weight and is never subset (its name is reserved). Up to 6rem, tracking −0.012em.
- **Ysabeau** for everything you read. 450 to 500 on pages, 600 to 700 for links and labels. Greek and operators are a second file that only pages with formulas download.
- Text is large: 19px on a phone, 23 to 26px on a wide screen, at most 75 characters to a line.
- One voice per heading: no word in another colour, weight or font. Sentence case everywhere.

`python tools/build_type.py` rebuilds both files and the fallbacks that keep the page from moving while they load.

## The page

- **Homepage:** seven stops, one screen each, and a drop between them. A stop holds its island on one side and a name, one or two sentences and one button on the other. Sides alternate.
- **Reading pages** open on their own island, rest on a bank of cloud, and are read on plain ground in that hour's light. They end on the underside of the cloud, with the next stop below and a "Keep falling" button. Nobody reaches a dead end.
- **Menu:** the round glasses, then Work, Lab, About. Nothing else is always on screen except the pause button.
- **`.go`** is a small sail: stitched, and it fills when you reach for it. One per view. Other links are underlined words.
- On upright screens the picture sits above and the words below.

## The world

`design/estudio/caida.mjs` is the whole fall as a function of one number, `s`: 0 is the ledge, 6 the workshop. Scrolling sets it, a spring smooths it, and scrolling back plays it backwards.

- **The traveller** (`viajero/`, `viajero.mjs`) is Tomás: dark tousled hair, thin round glasses, a hoop in each ear, a blue coat with a woven hem, a saffron scarf, a sail rolled up on the back. The clothes were cut and dropped on the body in a cloth solver. Every part is sculpted in full detail and worn as a light model, with folds, seams and stitches baked into two small pictures. Hair, coat and satchel hang from springs and the ends of the scarf are a small cloth simulation, so they answer to the wind and the speed of the fall. It stands, crouches, leaps, spreads its arms, dives if you scroll fast, opens the sail at each stop, lands, turns round and waves. Under the sail it looks at the island beside it, so the face shows and points at what the words are about.
- **The face is an animated film’s, not a portrait** (`viajero/cara.py`, `viajero/pelo.py`): big round eyes one eye apart, thick brows, a soft nose, a wide closed smile, hair in big swept locks. Skin is clean, with a blush on cheeks, nose and ears. No wrinkles, pores or stubble, and nothing baked into the skin that looks like dirt from far away. The eyes are drawn by the shader and the rims of the glasses are never thinner than about a pixel, so both hold at the size they are really seen: judge the face there first, then close up.
- **Plants have leaves** (`follaje.mjs`). A tree is a few round masses covered in leaves that take the light of the mass, so it reads as one soft shape with a ragged edge. Grass is single bent blades in tufts that lean together, and it gives way under the boots. No bare balls or cones for trees or bushes.
- **The traveller is never cropped** by the edge of the screen or covered by words.
- **Nothing pops in.** Every stop has a still picture drawn by the same scene from the same camera. It is the first paint, and it is what people see with reduced motion, Save-Data, no WebGL or no JavaScript. The live scene takes over only once that island has been drawn.
- **Shape says what a thing is, colour says when.** Island models keep their own materials; the light of the hour tints them.
- **What is far fades into the air.** Haze, not blur or shadow, separates near from far.
- **The land is data, not decoration.** If it changes, it changes from the sources in `tools/build_land.py`, and the credit stays on the last stop and on About.

## Words over the sky

White on a moving sky is only readable if the sky helps. The scene's last pass (`acabado.mjs`) dims the picture behind the words and along the top behind the menu, for stills and live alike. CSS adds a soft shadow (`--shade`), a deeper edge under small links (`--foot`) and a patch where a narrow window cuts a still (`--dusk`). Never a box, a card or a blur behind text.

`node scripts/qa-words.mjs` measures every letter against the pixels that touch it.

## Motion

- Motion answers the visitor: the scroll, the pointer, a press. While you rest, the world breathes; the pause button stops that and is remembered.
- Between pages, the sky and the words travel from one to the next (`src/scripts/carry.ts`).
- Native scroll. No hijacking: "Jump" scrolls the page for you once, and any key or wheel stops it.
- No fade-ups, marquees, counters, loading percentages or custom cursors.
- `prefers-reduced-motion`: the stills, and nothing moves.

## Voice

First person, short, specific. Say what happened and what it cost, including what didn't work. A button says what it does ("Read the gel study"). Real numbers only, each with a source in the case study.

Not used: "Hi, I'm", "passionate", "crafting", arrows after links, "A · B" strings, "Word — fragment" labels, small caps labels above headings, numbered sections, emoji.

## Limits

| What | Limit | Now |
|---|---|---|
| First visit, home | 1.5 MB on a phone, 3 MB on a desktop | under 1 MB on both |
| Script before the 3D starts | 120 KB | 4.5 KB on home. PINN Playground (221 KB) and Optimizer Race (170 KB) go over: it is their engines |
| Largest paint, slow phone | 2.5 s | 0.6 to 1.7 s |
| Lighthouse, accessibility, best practice and SEO | 95 | 100 |

The scene draws fewer pixels when a device is slow, and hands back to the stills if that is not enough. Its programs are prepared side by side (`warm` in `caida.mjs`): asked for one by one, they made a first visit wait more than twice as long.

## Checks

```
npm run build && npm run lint:design && npm run check:anti
npm run preview -- --host 127.0.0.1 --port 4322      # and in a second terminal:
node scripts/qa-fall.mjs                             # every page, the live scene, the keyboard, old addresses
node scripts/qa-fall.mjs --browser webkit            # the same in Safari's engine; also firefox
node scripts/qa-words.mjs                            # can the words be read where they stand
node scripts/budget.mjs --headless --idle 6000       # weight
```

After changing the scene, the light or an island, redraw the stills with `node scripts/postcards.mjs`, or the stills and the live scene will stop matching.
