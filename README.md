# tdorffer.com

Tomás Erdmannsdörffer’s portfolio. The homepage is an interactive archipelago built with Three.js, with four case studies, seven browser experiments and a workshop. Astro builds a static site for Cloudflare.

Open `/` for the tour, `/?map=1` for the map or `/?roam=1` for the panorama. The same routes also work under `/atlas/`. The directory links remain available without WebGL.

## Running it

```
npm install
npm run dev          # http://localhost:4321
npm run build        # static site in dist/
node scripts/qa-flight-lab.mjs
npm run preview -- --host 127.0.0.1 --port 4321
# In a second terminal with Chrome installed
node scripts/qa-archipelago.mjs http://127.0.0.1:4321
```

Use the Node version in `.node-version`. The dev and build commands bundle the Three.js modules into `islas.js`. During a dev session, run `node design/estudio/build-islas.mjs` to refresh the bundle after editing those modules.

## Layout

- `src/components/Archipelago.astro` renders the shared homepage and atlas.
- `design/estudio/` contains the Three.js scene, controls, interface, fonts and licenses. The production assets are listed in `src/pages/atlas/[...file].ts`.
- `src/pages/work/` and `src/content/work/` contain the case studies.
- `src/pages/lab/` and `src/demos/` contain the experiments.
- `public/og/*.jpg` are captures of the rendered pages. The videos in `public/media/loops/` show the running demos.

The previous design documents and their visual lint checks describe the earlier dot-based layout. The archipelago tests check navigation, labels, project links and the interactive models.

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
- Type: Archivo and Alegreya, SIL Open Font License 1.1 (`public/fonts/OFL.txt`, `design/estudio/alegreya-OFL.txt`).
