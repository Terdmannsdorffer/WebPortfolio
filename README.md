# tdorffer.com

Tomás Erdmannsdörffer’s portfolio. The homepage is one long fall: you jump off a ledge at noon and drop past four projects and a lab of seven experiments, down to the workshop at sunrise. Astro builds a static site, Three.js draws the fall, Cloudflare serves it.

`DESIGN.md` says how it looks and why. `DESIGN_LOG.md` has the decisions and the measurements, newest first.

## Running it

```
npm install
npm run dev          # http://localhost:4321
npm run build        # static site in dist/
```

Use the Node version in `.node-version`. There is no separate step for the 3D code: Astro bundles it.

## Checking it

```
npm run lint:design && npm run check:anti            # after a build
node scripts/qa-flight-lab.mjs                       # the flight experiments' maths
npm run preview -- --host 127.0.0.1 --port 4322      # then, in a second terminal with Chrome installed:
node scripts/qa-fall.mjs                             # every page at four widths, the live scene, the keyboard, old addresses
node scripts/qa-fall.mjs --browser webkit            # the same in Safari's engine, or firefox (npx playwright install firefox webkit)
node scripts/qa-words.mjs                            # every word against the pixels behind it
node scripts/budget.mjs --headless --idle 6000       # what each page downloads
```

## Layout

- `src/lib/stops.ts` is the list of stops: name, island, side of the screen, hour of the day. The homepage, Work and the “Keep falling” links all come from it.
- `src/components/Fall.astro` is the homepage. `src/scripts/fall.ts` starts the live scene when the browser can run it; otherwise the still pictures stay.
- `design/estudio/` is the scene. `caida.mjs` puts the fall together and `salto.mjs` runs it, in a worker where the browser allows one. `cornisa.mjs` is the ledge, `cielo.mjs` the sky, the land and the clouds, `viajero.mjs` the person falling, `follaje.mjs` every tree, vine and blade of grass, `acabado.mjs` the last pass over the picture.
- The islands are in `jardines.mjs` (with `refugio`, `arquitectura`, `alturas` and the modelling kit in `taller`), the lab’s seven small ones in `expedicion.mjs`, and the six objects on About in `mesa.mjs`.
- `src/pages/work/` and `src/content/work/` are the case studies. `src/pages/lab/` and `src/demos/` are the experiments.

The tour that was the homepage before this one is no longer on the site. Its files are still here (`src/components/Archipelago.astro`, `design/estudio/recorrido.*`), and it last ran at commit `3b447f5`.

## Rebuilding pictures and data

| Command | Makes |
|---|---|
| `node scripts/postcards.mjs` | The still picture of every stop (`design/estudio/postales/`). Run it after any change to the scene. `--og` makes the share images, `--things` the objects on About |
| `node scripts/record-demos.mjs` | The films of the experiments (`public/media/loops/`) |
| `node scripts/icons.mjs` | The browser and phone icons, from the glasses |
| `python tools/build_land.py --cache <folder>` | The land under the fall, from public elevation, satellite and street data |
| `python tools/build_stars.py <bsc5.dat.gz>` | The stars over Santiago |
| `python tools/build_clouds.py` | The bank of cloud the pages rest on |
| `python tools/build_type.py <folder>` | The two typefaces and `src/styles/type.css` |
| `follaje/hojas.py`, in Blender and then in Python (its first lines say how) | The sheet of leaves (`follaje/hojas.webp`) |
| The four steps below | The person falling |

The person falling is made in four steps, from `design/estudio/viajero/`, with any empty folder outside the repo for what passes between them. Blender 4.2 with Cycles; the last step needs numpy, scipy and Pillow. About three minutes in all with a recent graphics card.

```bash
for g in jacket trousers skirt wrap; do blender -b --factory-startup -P telas.py -- $g <folder>; done   # the clothes, cut loose and let fall
blender -b --factory-startup -P esculpir.py -- <folder>     # every part, heavy and light (add names to redo only some)
                                                            # the face is in cara.py, the hair in pelo.py
blender -b --factory-startup -P hornear.py -- <folder>      # the heavy detail, copied on to the light parts
python pintar.py <folder>                                   # colour and stitches, and the files the page loads
```

## Deploying

A Cloudflare Worker named `webportfolio` serving `dist/` as static assets, with no Worker code. `wrangler.jsonc` says so and carries the build command, so wrangler builds the site itself before uploading:

```bash
npx wrangler versions upload   # a preview: prints a URL, production is untouched
npx wrangler deploy            # production (tdorffer.com)
```

`public/_headers` carries the security headers, including `frame-ancestors 'none'` and `X-Frame-Options: DENY`, so the site refuses to be framed; checked on a preview. Unknown URLs get `404.html` with a 404 status.

## Credits and licences

The site credits its sources at the end of the About page; `docs/CREDITS.md` has the full table.

- Land: © OpenStreetMap contributors (ODbL) for the streets; Landsat WELD, Blue Marble and Black Marble from NASA GIBS; Terrain Tiles (SRTM, GMTED2010, ETOPO1). Stars: Yale Bright Star Catalogue, fifth edition.
- Heart: the average mesh of Rodero et al. 2021, “Linking statistical shape models and simulated function in the healthy adult human heart”, PLOS Comput Biol; Zenodo 4593739, CC BY 4.0.
- Type: Federo and Ysabeau, SIL Open Font License 1.1 (`public/fonts/OFL-*.txt`). Three.js: MIT (`public/licenses/three.txt`).
