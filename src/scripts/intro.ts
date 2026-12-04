/* The intro (v3, M6.1), on a reader's first page of a visit (decided before the first paint by the
   inline script in pages/index.astro, which sets html[data-intro]).
   The plate fills the screen; dots stream in and form the heart while the readout counts 0 to
   60 bpm; then the plate settles into the banner's layout and uncovers the name, the H1 and the
   header together. 1.6 s in all. Any scroll, key or tap drops it at once. The live heart loads
   under it as on any visit and takes over from the poster when it's ready. Never under reduced
   motion (the inline script), once per session (sessionStorage.intro). */
import maps from '../data/dither.json';
import IntroWorker from './intro-worker?worker&inline';
import { color } from '../lib/colors';

const COUNT_MS = 1000;                             // the dots form and the readout reaches 60
const LAND_MS = 600;                               // the plate settles: 1.6 s in all
const TOO_LATE = 2500;                             // a page this slow to start skips the intro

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
/** The live heart couldn't start: nothing to wait for, so drop the intro if it is still up. */
export function introFailed() { failed?.(); }

export function startIntro() {
  const root = document.documentElement;
  if (!('intro' in root.dataset)) return;
  const stage = document.querySelector<HTMLElement>('.stage');
  const cover = stage?.querySelector<HTMLElement>('.intro-cover');
  const canvas = stage?.querySelector<HTMLCanvasElement>('.hero-intro');
  const img = stage?.querySelector<HTMLImageElement>('.hero-poster img');
  const probe = stage?.querySelector<HTMLElement>('.plate-probe');
  const bpm = stage?.querySelector<HTMLElement>('.bpm');
  if (!stage || !cover || !canvas || !img || !probe || !bpm || !('transferControlToOffscreen' in canvas) || performance.now() > TOO_LATE) {
    delete root.dataset.intro;
    return;
  }

  let done = false, landed = false;
  const bpmWasHidden = bpm.hidden;

  // ---- the dots
  const worker = new IntroWorker();
  const off = canvas.transferControlToOffscreen();
  canvas.dataset.on = '';
  worker.postMessage({ type: 'init', canvas: off, colour: color.halftone }, [off]);
  const narrow = matchMedia('(max-width: 767px)').matches;   // the <picture> chose its poster by the same rule
  const map = maps[narrow ? 'heart-mobile' : 'heart-desktop'];
  let mapImg: HTMLImageElement | null = null;
  function size() {
    if (!mapImg) return;
    // the canvas covers the whole frame, so the dots can fall in from its top; the heart sits
    // where the poster's picture sits
    const f = canvas!.parentElement!.getBoundingClientRect(), b = img!.getBoundingClientRect();
    const mw = Math.max(1, Math.round(b.width)), mh = Math.max(1, Math.round(b.height));
    const dens = grey(mapImg, mw, mh);
    worker.postMessage({ type: 'size', w: f.width, h: f.height, dpr: Math.min(2, devicePixelRatio || 1), ox: b.left - f.left, oy: b.top - f.top, mw, mh, dens }, [dens.buffer]);
  }

  // ---- the timeline: starts once the heart's map is in (it is inlined, so at once)
  let t0 = 0;
  function count(now: number) {
    if (done) return;
    const p = Math.min(1, (now - t0) / COUNT_MS);
    bpm.textContent = `${Math.round(60 * (1 - (1 - p) ** 2))} bpm`;
    if (p < 1) requestAnimationFrame(count);
  }
  decode(map.src).then((m) => {
    if (done) return;
    mapImg = m;
    size();
    worker.postMessage({ type: 'go' });
    bpm.hidden = false;
    t0 = performance.now();
    requestAnimationFrame(count);
    setTimeout(() => land(LAND_MS), COUNT_MS);
  }).catch(() => leave());
  addEventListener('resize', size);

  // ---- the plate settles into the banner's layout, uncovering the words and the header together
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
    removeEventListener('resize', size);
    // the readout goes back to the live heart (which shows it when it runs)
    bpm.textContent = '60 bpm';
    if (bpmWasHidden && !stage!.querySelector('.heart-canvas[data-live]')) bpm.hidden = true;
    // the dots give way to the poster (or the live heart) under them
    canvas!.style.opacity = '0';
    setTimeout(() => { worker.postMessage({ type: 'stop' }); worker.terminate(); delete canvas!.dataset.on; }, 450);
  }
  ['wheel', 'touchstart', 'keydown', 'pointerdown', 'scroll'].forEach((t) => addEventListener(t, leave, { passive: true }));
  // back from another page with the intro half way: drop it
  addEventListener('pageshow', (e) => { if (e.persisted) finish(); });
  failed = () => leave();
}
