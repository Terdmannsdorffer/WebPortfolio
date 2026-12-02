/* The stage: what CSS can't do on its own. The plate's shape and each layer's halftone dissolve
   are CSS scroll-driven animations (see lib/stage-plan.ts); this script reads the same plan and
   - loads each layer's picture shortly before it dissolves in (they are all "on screen" inside
     the sticky stage, so native lazy loading would fetch them all at once),
   - drives the helix-angle readout from the mesh's own measured angles,
   - starts and stops the four demos as their turn comes.
   One passive scroll listener, at most one update per frame. */
import { initDemoPlates } from './demo-plates';

type Range = [number, number];
interface Timeline {
  H: number; L: number; layers: Record<string, Range>; helix: Range; expand: Range;
  live: { dive: Range; hold: Range; through: Range; fibresCam: Range; back: Range; cut: Range; mri: Range; out: Range; fall: Range; exit: Range };
}
// scenes 2 to 5 drawn live by the canvas: their posters are neither shown nor fetched
const LIVE_SCENES = ['dive', 'fibres', 'motion', 'drain'];

const plan = JSON.parse(document.getElementById('stage-plan')!.textContent!) as { wide: Timeline; narrow: Timeline; helix: { rho: number[]; deg: (number | null)[] } };
const story = document.getElementById('story')!;
const narrowMq = matchMedia('(max-width: 767px)');
const DEMOS = ['rag', 'fno', 'fluid', 'optim'];
const plates = initDemoPlates({ manual: true });

const layers = [...document.querySelectorAll<HTMLElement>('.stage .layer[data-layer]')].map((el) => ({
  el, name: el.dataset.layer!, img: el.querySelector<HTMLImageElement>('img[data-src]'), loaded: false,
}));

// helix angle at depth rho (0 = inside), from the measured table
const rhoXs = plan.helix.rho, degYs = plan.helix.deg;
function helixAt(rho: number) {
  const pts = rhoXs.map((x, i) => [x, degYs[i]] as const).filter(([, y]) => y !== null) as [number, number][];
  if (rho <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (rho <= pts[i][0]) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; return y0 + (y1 - y0) * (rho - x0) / (x1 - x0); }
  }
  return pts[pts.length - 1][1];
}
const hud = document.querySelector<HTMLElement>('.hud-helix');
const hudValue = hud?.querySelector<HTMLElement>('.helix-value');
const fmt = (d: number) => `${d < 0 ? '−' : d > 0 ? '+' : ''}${Math.abs(Math.round(d))}°`;

// scene pictures and the 3D heart wait until the page has loaded, the hero poster has painted
// and the main thread has gone idle, or until the reader scrolls: fetched or parsed any earlier,
// they compete with the hero for bandwidth and CPU and count toward its paint
let mayLoad = false;
const allowLoad = () => { if (!mayLoad) { mayLoad = true; queue(); } };
addEventListener('scroll', allowLoad, { once: true, passive: true });
const idle = (cb: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(cb, { timeout: 3000 }) : setTimeout(cb, 1500));
const afterPaint = (cb: () => void) => {
  if (!PerformanceObserver.supportedEntryTypes?.includes('largest-contentful-paint')) return cb();
  let done = false;
  const go = () => { if (!done) { done = true; po.disconnect(); cb(); } };
  const po = new PerformanceObserver((list) => { if (list.getEntries().length) requestAnimationFrame(() => setTimeout(go, 0)); });
  po.observe({ type: 'largest-contentful-paint', buffered: true });
  setTimeout(go, 4000);
};
const whenSettled = () => afterPaint(() => idle(allowLoad));
if (document.readyState === 'complete') whenSettled();
else addEventListener('load', whenSettled, { once: true });

// ---------------------------------------------------------------- the live heart
const stageEl = document.querySelector<HTMLElement>('.stage')!;
const capable = 'gpu' in navigator || !!document.createElement('canvas').getContext('webgl2');
let heart: { setActive(on: boolean): void; setProgress(p: number, T: Timeline): void; scenes: boolean } | null = null;
let heartStarted = false;
// The poster is the heart until the 3D is ready, so nobody waits for it and there is no loading
// screen. The loader appears only when someone is waiting: the 3D is late (2.5 s), or they
// pressed the heart before it was live. It counts toward 72 bpm, not a percentage.
const loader = stageEl.querySelector<HTMLElement>('.heart-loader'), loaderBpm = stageEl.querySelector<HTMLElement>('.loader-bpm');
let loaderOn = false;
function showLoader() {
  if (heart || loaderOn || !loader || !loaderBpm || !capable) return;
  loaderOn = true; loader.hidden = false;
  const t0 = performance.now();
  const tick = () => {
    if (heart || !loaderOn) return;
    loaderBpm.textContent = `${Math.round(72 * (1 - Math.exp(-(performance.now() - t0) / 2500)))} bpm`;
    requestAnimationFrame(tick);
  };
  tick();
}
const wantNow = () => {
  if (heart) return;
  allowLoad();                                     // they want it now: stop waiting for idle
  showLoader();
};
stageEl.querySelector('.layer-hero')?.addEventListener('pointerdown', wantNow, { passive: true });
if ((window as any).__heartWanted) queueMicrotask(wantNow);
function startHeart(T: Timeline) {
  heartStarted = true;
  const q = <E extends Element>(sel: string) => stageEl.querySelector<E>(sel)!;
  const loaderTimer = setTimeout(showLoader, 2500);
  const narrow = narrowMq.matches;
  import('../three/heart')
    .then((m) => m.startHeart({
      stage: stageEl,
      canvas: q<HTMLCanvasElement>('.heart-canvas'),
      poster: q<HTMLImageElement>('.hero-poster img'),
      probe: q<HTMLElement>('.plate-probe'),
      hit: q<HTMLElement>('.heart-hit'),
      readout: q<HTMLElement>('.bpm'),
      defib: q<HTMLButtonElement>('.defib'),
      pause: q<HTMLButtonElement>('.pause-heart'),
      name: document.querySelector<HTMLElement>('.text-plate .name')!,
      phone: narrow,
    }))
    .then((h) => {
      heart = h;
      clearTimeout(loaderTimer); loaderOn = false; if (loader) loader.hidden = true;
      const hit = q<HTMLElement>('.heart-hit');
      hit.hidden = false;
      hit.setAttribute('role', 'slider');
      hit.tabIndex = 0;
      hit.setAttribute('aria-valuemin', '40'); hit.setAttribute('aria-valuemax', '240');
      q<HTMLElement>('#heart-help').textContent = 'Press plus or minus to change its rate, Enter to squeeze it.';
      const hint = q<HTMLElement>('.hint');
      hint.textContent = matchMedia('(hover: none)').matches ? " Tap it; it's simulated." : " Click it; it's simulated.";
      stageEl.querySelectorAll<HTMLElement>('.live-only').forEach((el) => { el.hidden = false; });
      queue();
    })
    .catch((e) => { clearTimeout(loaderTimer); loaderOn = false; if (loader) loader.hidden = true; console.warn('The live heart is unavailable; the poster stays.', e); void T; });
}

let queued = false;
function update() {
  queued = false;
  const T = narrowMq.matches ? plan.narrow : plan.wide;
  const r = story.getBoundingClientRect();
  const span = r.height - innerHeight;
  const p = Math.max(0, Math.min(1, -r.top / span));
  const inView = r.bottom > 0 && r.top < innerHeight;

  const live = !!heart?.scenes;
  for (const l of layers) {
    const range = T.layers[l.name];
    if (live && LIVE_SCENES.includes(l.name)) continue;
    if (mayLoad && !l.loaded && l.img && range && p > range[0] - 0.08) {
      const img = l.img;
      l.el.querySelectorAll<HTMLSourceElement>('source[data-srcset]').forEach((so) => { so.srcset = so.dataset.srcset!; });
      if (img.dataset.srcset) img.srcset = img.dataset.srcset;
      img.src = img.dataset.src!;
      l.loaded = true;
    }
  }

  // the heart starts once the page may load more, while the hero can still be seen
  // and runs while the hero can be seen, or, once the live scenes are ready, until the PINN poster
  // has taken over from it
  const heroUntil = T.layers.dive[1];
  if (mayLoad && !heartStarted && capable && p < heroUntil) startHeart(T);
  heart?.setProgress(p, T);
  heart?.setActive(inView && p <= (live ? T.live.exit[1] : heroUntil) + 0.002);

  if (hud && hudValue) {
    const [a, b] = T.helix;
    const f = Math.max(0, Math.min(1, (p - a) / (b - a)));
    const rho = 1 - f;                                         // from the outside of the wall to the inside
    hudValue.textContent = fmt(helixAt(rho));
    hud.style.setProperty('--g', String(f));
  }

  DEMOS.forEach((name, i) => {
    const start = T.layers[name][0];
    const next = DEMOS[i + 1] ? T.layers[DEMOS[i + 1]][1] : 1.01;
    const on = inView && p >= start - 0.01 && p <= next + 0.005;
    plates.setActive(name, on);
    document.querySelector(`.layer-${name}`)?.toggleAttribute('data-active', on);
  });
}
function queue() { if (!queued) { queued = true; requestAnimationFrame(update); } }
addEventListener('scroll', queue, { passive: true });
addEventListener('resize', queue);
narrowMq.addEventListener('change', queue);
update();
