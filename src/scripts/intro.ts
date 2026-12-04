/* The loading screen, on a reader's first page of a visit (decided before the first paint by the
   inline script in pages/index.astro, which sets html[data-intro]).
   The plate fills the screen, the heart develops on it in 1-bit dots as its data arrives (the
   caption counts them), the live heart takes over from the dither, and the plate settles into
   the banner's layout, uncovering the words, the header and the band.
   It never holds anyone up: a scroll, a key or a tap lands it at once, and it lands by itself
   after a few seconds; if the heart isn't live yet, the dither keeps flowing in the plate until
   it is. Without a usable 3D heart there is no loading screen at all (the inline script). */
import maps from '../data/dither.json';
import DevelopWorker from './develop-worker?worker&inline';
import { loadHeart, onDots } from './heart-load';
import { color, rgbOf } from '../lib/colors';

const MAX_MS = 3600;                               // lands by itself this long after navigation
const HALFTONE = (([r, g, b]) => (0xff000000 | (b << 16) | (g << 8) | r) >>> 0)(rgbOf(color.halftone));   // one RGBA pixel, little-endian

const decode = (src: string) => { const i = new Image(); i.src = src; return i.decode().then(() => i); };
function grey(img: HTMLImageElement, w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true })!;
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
  x.drawImage(img, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data, out = new Uint8Array(w * h);
  for (let i = 0; i < out.length; i++) out[i] = d[i * 4];
  return out;
}

let failed: (() => void) | null = null;
/** The heart couldn't start: land now and give the plate back to the poster. */
export function introFailed() { failed?.(); }

export function startIntro() {
  const root = document.documentElement;
  if (!('intro' in root.dataset)) return;
  const stage = document.querySelector<HTMLElement>('.stage');
  const cover = stage?.querySelector<HTMLElement>('.intro-cover');
  const canvas = stage?.querySelector<HTMLCanvasElement>('.hero-dither');
  const img = stage?.querySelector<HTMLImageElement>('.hero-poster img');
  const live = stage?.querySelector<HTMLCanvasElement>('.heart-canvas');
  const probe = stage?.querySelector<HTMLElement>('.plate-probe');
  const loader = stage?.querySelector<HTMLElement>('.heart-loader');
  const count = loader?.querySelector<HTMLElement>('.loader-count');
  if (!stage || !cover || !canvas || !img || !live || !probe || !loader || !count || !('transferControlToOffscreen' in canvas)) {
    delete root.dataset.intro;
    return;
  }

  loadHeart();                                     // what this screen is for: as soon as the first paint is in
  loader.hidden = false;
  const fmt = new Intl.NumberFormat('en');
  let fraction = 0, isLive = false, landed = false, done = false;

  // ---- the heart, developing
  const worker = new DevelopWorker();
  const off = canvas.transferControlToOffscreen();
  canvas.dataset.on = '';
  const narrow = matchMedia('(max-width: 767px)').matches;   // the <picture> chose its poster by the same rule
  const map = maps[narrow ? 'heart-mobile' : 'heart-desktop'];
  let mapImg: HTMLImageElement | null = null;
  const send = () => worker.postMessage({ type: 'target', r: isLive ? 1 : 0.15 + 0.7 * fraction });
  function size() {
    if (!mapImg) return;
    // one dither pixel per CSS pixel, rounded to whole device pixels so none is ever resampled
    const f = canvas!.parentElement!.getBoundingClientRect(), b = img!.getBoundingClientRect();
    const dpr = devicePixelRatio || 1, k = Math.max(1, Math.round(dpr));
    const cw = Math.max(1, Math.round((b.width * dpr) / k)), ch = Math.max(1, Math.round((b.height * dpr) / k));
    Object.assign(canvas!.style, {
      left: `${b.left - f.left}px`, top: `${b.top - f.top}px`,
      width: `${(cw * k) / dpr}px`, height: `${(ch * k) / dpr}px`,
    });
    const dens = grey(mapImg, cw, ch);
    worker.postMessage({ type: 'size', cw, ch, dens }, [dens.buffer]);
  }
  Promise.all([decode(maps.noise), decode(map.src)]).then(([n, m]) => {
    worker.postMessage({ type: 'init', canvas: off, noise: grey(n, 64, 64), colour: HALFTONE }, [off]);
    mapImg = m;
    size(); send();
  }).catch(() => {});
  addEventListener('resize', size);

  const stopCount = onDots((n, of) => {
    fraction = n / of;
    count.textContent = fmt.format(n);
    send();
  });

  // ---- the live heart takes over: the dither fades under its dots
  function handOver() {
    if (isLive) return;
    isLive = true; send();
    canvas!.style.opacity = '0';
    setTimeout(() => {
      worker.postMessage({ type: 'stop' });
      worker.terminate();
      delete canvas!.dataset.on;
      removeEventListener('resize', size);
    }, 700);
    stopCount();
    // a first visit's first live frames can stall (the GPU's shader cache is cold): the crossfade
    // runs on the compositor and doesn't mind, the plate's move waits until they have passed
    setTimeout(() => land(1100), 260);
  }
  if (live.hasAttribute('data-live')) handOver();
  else new MutationObserver((_, mo) => { if (live.hasAttribute('data-live')) { mo.disconnect(); handOver(); } })
    .observe(live, { attributes: true, attributeFilter: ['data-live'] });

  // ---- the plate settles into the banner's layout
  function land(ms: number) {
    if (landed) return;
    landed = true;
    const s = stage!.getBoundingClientRect(), r = probe!.getBoundingClientRect();
    const rad = parseFloat(getComputedStyle(probe!).borderTopLeftRadius) || 0;
    const to = `inset(${r.top - s.top}px ${s.right - r.right}px ${s.bottom - r.bottom}px ${r.left - s.left}px round ${rad}px)`;
    cover!.animate([{ clipPath: 'inset(0px 0px 0px 0px round 0px)' }, { clipPath: to }], { duration: ms, easing: 'cubic-bezier(0.7, 0, 0.2, 1)', fill: 'forwards' })
      .finished.then(finish, finish);
  }
  // someone wants the page: get out of the way at once, without a show
  function leave() {
    if (done) return;
    landed = true;
    cover!.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: 'ease-out', fill: 'forwards' }).finished.then(finish, finish);
  }
  function finish() {
    if (done) return;
    done = true;
    delete root.dataset.intro;
    try { sessionStorage.setItem('intro', '1'); } catch { /* private mode: it shows again next time */ }
    cover!.getAnimations().forEach((a) => a.cancel());
    ['wheel', 'touchstart', 'keydown', 'pointerdown', 'scroll'].forEach((t) => removeEventListener(t, leave));
  }
  ['wheel', 'touchstart', 'keydown', 'pointerdown', 'scroll'].forEach((t) => addEventListener(t, leave, { passive: true }));
  setTimeout(() => land(1100), Math.max(0, MAX_MS - performance.now()));
  // back from another page with the screen half way: drop it
  addEventListener('pageshow', (e) => { if (e.persisted) finish(); });

  failed = () => {
    stopCount();
    leave();
    canvas.style.opacity = '0';
    setTimeout(() => { worker.terminate(); delete canvas.dataset.on; }, 700);
    loader.hidden = true;
  };
}
