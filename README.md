# tdorffer.com

Personal site: a story told with one population of dots (the average adult heart, its fibres, a cine MRI, a PINN's collocation points), five ML demos that run in the browser, a case study, about and CV. Astro, static output, deployed on Cloudflare.

- Design system: [`DESIGN.md`](DESIGN.md) (tokens in [`design/tokens.json`](design/tokens.json))
- Decisions, checks and measurements per milestone: [`DESIGN_LOG.md`](DESIGN_LOG.md)
- The plan the rebuild follows: [`docs/plan.md`](docs/plan.md)

## Running it

```
npm install
npm run dev          # http://localhost:4321
npm run build        # static site in dist/
npm run check:anti   # the DESIGN.md anti-pattern checklist, over src/ and dist/ (run after a build)
```

Node 22.23.4 or later (Astro 7). The version is pinned in `.node-version` for the Cloudflare build.

## Layout

```
design/tokens.json        colours, type scale, shape, motion: the single source for CSS, 3D and the Python tools
src/
  layouts/Base.astro      head, meta, preloads, skip link, header
  layouts/Demo.astro      the five demo pages' frame
  pages/index.astro       the home page
  pages/work/[slug].astro case studies, from src/content/work/*.mdx
  pages/lab/*/            the five demos (moved from /projects/* in v3, M4.1; the old URLs redirect)
  pages/404.astro
  components/             Header, Band (the halftone edge), Poster, Contact, CompressionFigure
  demos/<slug>/           each demo page's markup, CSS and script
  scripts/boot.ts         the home page's only up-front script (1.4 KB gzip)
  scripts/demo-plates.ts  the four live demo plates on the home page (loaded when near)
  styles/                 global.css, demo.css, fonts.css (generated)
  data/                   posters.json, demo-posters.json (generated)
public/
  data/heart/             the dots: p030/p080/p200.bin, wall-a/b.bin, occluder.bin, manifest.json
  posters/                AVIF posters of every scene and demo
  fonts/                  Archivo, one variable woff2 + OFL
  media/                  duotone engravings, avatar, the cine MRI
  og/                     Open Graph images
  _headers                security headers (including the framing protection) and caching
tools/                    the Python and Node scripts that make everything generated
media/                    source pictures (not deployed)
brand/linkedin_banner.png the banner the design is measured from (not deployed)
```

## Regenerating the data

Everything in `public/data`, `public/posters`, `public/og`, `public/fonts` and `src/data` is generated. Python 3.12 with numpy, scipy, Pillow (with AVIF), fonttools, brotli, fast-simplification, opencv-python and PyTorch.

1. **Font.** Download Archivo's variable font from google/fonts and build the subset and the metric-matched fallbacks:

   ```
   curl -L -o "tools/.cache/fonts/Archivo[wdth,wght].ttf" "https://github.com/google/fonts/raw/main/ofl/archivo/Archivo%5Bwdth,wght%5D.ttf"
   python tools/build_fonts.py
   ```

2. **The heart's dots.** Download `average.tar.gz` (58 MB, md5 `992f31e20c1aa73c10c5d9a6b6ac903a`) from [Zenodo 4593739](https://doi.org/10.5281/zenodo.4593739) into `tools/.cache/rodero/`, then:

   ```
   python tools/build_heart_points.py tools/.cache/rodero/average.tar.gz
   ```

   This reads the tetrahedral mesh (fibres per element, universal ventricular coordinates per point), samples the surface into nested Poisson-disk levels of ~30k, ~80k and ~200k dots, traces fibre trails through the left ventricle's free wall, measures the helix angle by depth, decimates an occluder mesh, and writes `public/data/heart/` plus an unquantised cache for the posters. About 40 s; the first run also caches the parsed VTK as `.npy`.

3. **Posters.** `python tools/bake_posters.py` renders every scene's poster (desktop, a DPR-1 variant, mobile) from the same dots and camera keys, trains the PINN shown in scene 6 (PyTorch, CUDA if present) and writes `src/data/posters.json` with the real numbers the page quotes.

4. **Live scenes.** `python tools/build_scenes.py` writes `public/data/scenes.json` and `public/data/motion.bin`: the cine MRI's dots tracked through its one cardiac cycle with optical flow (smoothed in time and space so the loop closes and tissue moves together), the map from the MRI onto the four-chamber plane, the comets, and the PINN grid the drain lands on, with its dot sizes. It re-runs the poster PINN (about 40 s), so the landing matches the PINN poster exactly.

5. **Pictures and share images.** `python tools/prepare_media.py` (duotones, avatar) and `python tools/build_og.py`.

6. **Demo-plate posters** are captured from the live renderers: run `npm run dev`, open the home page, and call `window.__demoStill(name, w, h)` (dev only) for `rag`, `fno`, `fluid`, `optim`; save as AVIF into `public/posters/demos/` and update `src/data/demo-posters.json`.

## Deploying

A Cloudflare Worker named `webportfolio` serving `dist/` as static assets, with no Worker code. `wrangler.jsonc` says so and carries the build command, so wrangler builds the site itself before uploading:

```bash
npx wrangler versions upload   # a preview: prints a URL, production is untouched
npx wrangler deploy            # production (tdorffer.com)
```

`public/_headers` carries the security headers, including `frame-ancestors 'none'` and `X-Frame-Options: DENY`, so the site refuses to be framed; checked on a preview. Unknown URLs get `404.html` with a 404 status.

## Credits and licences

- Heart mesh and fibres: Rodero et al. 2021, "Linking statistical shape models and simulated function in the healthy adult human heart", PLOS Comput Biol; average mesh on Zenodo 4593739, CC BY 4.0; resampled into points.
- Cine MRI, four-chamber view, chronic inferior infarction: Doregan, Wikimedia Commons, CC BY-SA 4.0; re-encoded and redrawn in dots.
- Engravings: Richard Lower, *Tractatus de Corde*, 1669, Wellcome Collection, CC BY 4.0; James Bell Pettigrew, 1860, public domain; both tinted.
- Type: Archivo, SIL Open Font License 1.1 (`public/fonts/OFL.txt`).
