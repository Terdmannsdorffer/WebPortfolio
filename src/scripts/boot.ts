// The only script the home page needs up front. Everything heavier loads after.

console.info(
  '%cThe dots are the average adult heart of Rodero et al. 2021 (CC BY 4.0, doi.org/10.5281/zenodo.4593739).\n' +
  'The sampled points and the fibre trails: /data/heart/manifest.json\n' +
  'The script that makes them: github.com/Terdmannsdorffer/WebPortfolio/blob/main/tools/build_heart_points.py',
  'color:#2950DB;font:14px/1.5 Archivo,Arial,sans-serif',
);

// The stage (one sticky plate that changes as you scroll) runs under the same conditions as its
// CSS: scroll-driven animations supported and no request for reduced motion. Otherwise the page
// is the static layout: each scene a poster beside its text.
const stage =
  CSS.supports('animation-timeline', 'view()') &&
  CSS.supports('animation-range', 'contain 0% contain 100%') &&
  !matchMedia('(prefers-reduced-motion: reduce)').matches;

// if the stage script fails to load, the CSS still moves the plate; only the readouts, the demos'
// animation and the scene pictures wait
if (stage) import('./stage').catch((e) => console.warn('stage script failed to load', e));
