# Credits

Everything on the site that Tomás didn’t make, with its source and licence. Visitors read the same list at the end of the About page (`src/pages/about.astro`): add every new asset in both places. Checked against the built site on 2026-12-22.

| Asset | Source | Licence | Used as |
|---|---|---|---|
| Streets of Santiago and their lights | [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, main roads | ODbL 1.0 | Drawn into the land under the fall (`design/estudio/tierra/calles.avif`, `tools/build_land.py`) |
| Colour of the land | Landsat WELD annual mosaic and Blue Marble Next Generation, from [NASA GIBS](https://www.earthdata.nasa.gov/engage/open-data-services-software/earthdata-developer-portal/gibs-api) | Open data, credit requested | `tierra/color.avif` |
| City lights at night | VIIRS Black Marble 2016, from NASA GIBS | Open data, credit requested | Mixed with the streets |
| Mountains and coast | [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/): SRTM and GMTED2010 (U.S. Geological Survey), ETOPO1 (NOAA) | Open data, credit requested | Height and relief (`tierra/altura.webp`, `relieve.avif`) |
| Stars | Yale Bright Star Catalogue, 5th edition | Public domain | The sky over Santiago past midnight in late December (`tierra/estrellas.bin`, `tools/build_stars.py`) |
| Heart | The average four-chamber mesh of Rodero et al. 2021, “Linking statistical shape models and simulated function in the healthy adult human heart”, PLOS Comput Biol. [Zenodo 4593739](https://doi.org/10.5281/zenodo.4593739) | CC BY 4.0 | Simplified, on the heart pump’s island (`public/data/heart/occluder.bin`) |
| Head and hands of the person falling | [Human Base Meshes](https://www.blender.org/download/demo-files/) 1.4.1, Blender Studio | CC0 1.0, credit not required | Reshaped into Tomás’s face and gloved hands (`design/estudio/viajero/base.npz`, then `viajero-gz.bin`) |
| Typeface Federo | Cyreal | SIL Open Font License 1.1, reserved name | Self-hosted, whole (`public/fonts/federo.woff2`) |
| Typeface Ysabeau | Christian Thalmann (Catharsis Fonts) | SIL Open Font License 1.1 | Self-hosted subsets (`tools/build_type.py`) |
| Three.js | [threejs.org](https://threejs.org/) | MIT (`public/licenses/three.txt`) | Draws the fall |

Tomás’s own: the photo on About (`media/me.jpg`), the islands, the ledge, the trees and the grass, the clothes and the rest of the person falling, the clouds and the objects, all made in code in `design/estudio/`.

## Not on any page now

These come from earlier versions. No page uses them, but the files marked “published” are still copied to the site and can be opened by their address, so their credit stays here.

| Asset | Source | Licence | Where it is |
|---|---|---|---|
| Heart and fibres | The average four-chamber mesh of Rodero et al. 2021, "Linking statistical shape models and simulated function in the healthy adult human heart", PLOS Comput Biol. [Zenodo 4593739](https://doi.org/10.5281/zenodo.4593739) | CC BY 4.0 | Published: `public/data/heart/p*.bin`, `wall-*.bin` |
| Cine MRI, four-chamber view | Doregan, [Wikimedia Commons, 4CH_cine_infarct.gif](https://commons.wikimedia.org/wiki/File:4CH_cine_infarct.gif) | CC BY-SA 4.0 | Published: `public/media/mri-4ch.*` |
| Engraving, Tractatus de Corde | Richard Lower, 1669, [Wellcome Collection via Wikimedia Commons](https://commons.wikimedia.org/wiki/File:R._Lower,_Tractatus_de_Corde,_1669_Wellcome_L0020408.jpg) | CC BY 4.0 | Published: `public/media/lower-1669*` |
| Engraving, apex vortex | James Bell Pettigrew, 1860 | Public domain | Published: `public/media/pettigrew-1860*` |
| Typeface Archivo | Omnibus-Type | SIL Open Font License | Published: `public/fonts/archivo-*.woff2` |
| Heart renders, three angles (`public/media/heart-render-yaw*.avif`) and the share images of the home page, the Lab and About (`public/og/home.png`, `lab.png`, `about.png`) | Rendered by the site from the same Rodero et al. 2021 average mesh (Zenodo 4593739) and the PINN poster, in capture mode (v3, M5.3) | CC BY 4.0 (the mesh) | Published: `public/media/heart-render-*` |
| Atlas meshes, for the plates (`data-raw/atlas`, not shipped) | Rodero et al. 2021: the shape model's average and modes 1 and 2 at ±2 SD ([Zenodo 4593739](https://doi.org/10.5281/zenodo.4593739)) and the 20 CT cases ([Zenodo 4590294](https://doi.org/10.5281/zenodo.4590294)) | CC BY 4.0 | `data-raw/atlas`, never published |
| Atlas plates (`public/media/plates/`: population, modes, sections; the loops on About and in Home's MRI beat) | Drawn by this site's renderer and `tools/plates.py` from the Rodero et al. 2021 meshes above: CT cases 1 to 19, the ones the shape model was built from (case 20 was left out of it, per both Zenodo records), and the model's average and modes | CC BY 4.0 (adapted) | Published: `public/media/plates/` |
| Dot portrait on About (`public/media/portrait-cells.png`, `portrait-cells-still.avif`) | Tomás Erdmannsdörffer, his own photo (`media/raw/portrait.jpg`, not shipped), turned into dots by `tools/halftone.py cells` | His own | Published: `public/media/portrait-cells*` |
