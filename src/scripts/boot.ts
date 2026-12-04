// The only script the home page needs up front. Everything heavier loads after.
import { startIntro } from './intro';
import { color } from '../lib/colors';

// on a first visit, the loading screen (if the inline script in the page chose to show it) starts
// the heart's download now and develops the heart while it arrives
startIntro();

console.info(
  '%cThe dots are the average adult heart of Rodero et al. 2021 (CC BY 4.0, doi.org/10.5281/zenodo.4593739).\n' +
  'The sampled points and the fibre trails: /data/heart/manifest.json\n' +
  'The script that makes them: github.com/Terdmannsdorffer/WebPortfolio/blob/main/tools/build_heart_points.py',
  `color:${color.plate};font:14px/1.5 Archivo,Arial,sans-serif`,
);

// The stage (one sticky plate that changes as you scroll) runs under the same conditions as its
// CSS: scroll-driven animations supported, no request for reduced motion, and a window at least
// 500px tall. Otherwise the page is the static layout: each scene a poster beside its text.
const stage =
  CSS.supports('animation-timeline', 'view()') &&
  CSS.supports('animation-range', 'contain 0% contain 100%') &&
  matchMedia('(prefers-reduced-motion: no-preference) and (min-height: 500px)').matches;

// if the stage script fails to load, the CSS still moves the plate; only the readouts, the demos'
// animation and the scene pictures wait
if (stage) {
  // a press on the heart before the stage script has arrived is remembered: it means "load it now"
  document.querySelector('.layer-hero')?.addEventListener('pointerdown', () => { (window as any).__heartWanted = true; }, { once: true, passive: true });
  import('./stage').catch((e) => console.warn('stage script failed to load', e));
}

// the engravings, printed in 1-bit at the size they are shown, once the page has settled
const printLater = () => ('requestIdleCallback' in window ? requestIdleCallback : setTimeout)(() => {
  import('./engravings').then((m) => m.initEngravings()).catch(() => { /* the tinted pictures stay */ });
});
if (document.readyState === 'complete') printLater(); else addEventListener('load', printLater, { once: true });

// Under reduced motion the heart doesn't beat; a tap changes the colour of its dots, nothing more.
if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const hit = document.querySelector<HTMLElement>('.heart-hit');
  const img = document.querySelector<HTMLImageElement>('.hero-poster img');
  const source = document.querySelector<HTMLSourceElement>('.hero-poster source');
  const hint = document.querySelector<HTMLElement>('.heart-cap .hint');
  if (hit && img) {
    hit.hidden = false;
    hit.setAttribute('role', 'button');
    hit.tabIndex = 0;
    hit.setAttribute('aria-pressed', 'false');
    hit.setAttribute('aria-label', "Recolour the heart's dots");
    if (hint) {
      hint.textContent = matchMedia('(hover: none)').matches ? ' Tap it to recolour the dots.' : ' Click it to recolour the dots.';
      hint.hidden = false;
    }
    let ice = false;
    const swap = (u: string) => (ice ? u.replace(/(?<!-ice)\.avif/g, '-ice.avif') : u.replace(/-ice\.avif/g, '.avif'));
    const toggle = () => {
      ice = !ice;
      img.src = swap(img.src);
      if (img.srcset) img.srcset = swap(img.srcset);
      if (source) source.srcset = swap(source.srcset);
      hit.setAttribute('aria-pressed', String(ice));
    };
    hit.addEventListener('click', toggle);
    hit.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
  }
}
