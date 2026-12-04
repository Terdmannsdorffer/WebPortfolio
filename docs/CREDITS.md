# Credits

Every asset on the site that is not Tomás's own, with its source and licence. Copied from the footer credits (`src/components/Contact.astro`) on 2026-12-03; add every new asset here and in the footer.

| Asset | Source | Licence | Used as |
|---|---|---|---|
| Heart and fibres | The average four-chamber mesh of Rodero et al. 2021, "Linking statistical shape models and simulated function in the healthy adult human heart", PLOS Comput Biol. [Zenodo 4593739](https://doi.org/10.5281/zenodo.4593739) | CC BY 4.0 | Resampled into points |
| Cine MRI, four-chamber view | Doregan, [Wikimedia Commons, 4CH_cine_infarct.gif](https://commons.wikimedia.org/wiki/File:4CH_cine_infarct.gif) | CC BY-SA 4.0 | Redrawn in dots |
| Engraving, Tractatus de Corde | Richard Lower, 1669, [Wellcome Collection via Wikimedia Commons](https://commons.wikimedia.org/wiki/File:R._Lower,_Tractatus_de_Corde,_1669_Wellcome_L0020408.jpg) | CC BY 4.0 | Tinted, redrawn in 1-bit |
| Engraving, apex vortex | James Bell Pettigrew, 1860 | Public domain | Tinted, redrawn in 1-bit |
| Typeface Archivo | Omnibus-Type | SIL Open Font License | Self-hosted variable font |
| Heart renders, three angles (`public/media/heart-render-yaw*.avif`) and the share images of the home page, the Lab and About (`public/og/home.png`, `lab.png`, `about.png`) | Rendered by the site from the same Rodero et al. 2021 average mesh (Zenodo 4593739) and the PINN poster, in capture mode (v3, M5.3) | CC BY 4.0 (the mesh) | Dots rendered by the site |
| Atlas meshes, for the plates (`data-raw/atlas`, not shipped) | Rodero et al. 2021: the shape model's average and modes 1 and 2 at ±2 SD ([Zenodo 4593739](https://doi.org/10.5281/zenodo.4593739)) and the 20 CT cases ([Zenodo 4590294](https://doi.org/10.5281/zenodo.4590294)) | CC BY 4.0 | Source data |
| Atlas plates (`public/media/plates/`: population, modes, sections; the loops on About and in Home's MRI beat) | Drawn by this site's renderer and `tools/plates.py` from the Rodero et al. 2021 meshes above: CT cases 1 to 19, the ones the shape model was built from (case 20 was left out of it, per both Zenodo records), and the model's average and modes | CC BY 4.0 (adapted) | Rodero et al. 2021, credited in each caption |
| Dot portrait on About (`public/media/portrait-cells.png`, `portrait-cells-still.avif`) | Tomás Erdmannsdörffer, his own photo (`media/raw/portrait.jpg`, not shipped), turned into dots by `tools/halftone.py cells` | His own | Cropped, equalised, 64 dots across, drawn live by `src/scripts/portrait.ts` |
