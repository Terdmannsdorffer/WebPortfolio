/* The two engravings (Lower 1669, Pettigrew 1860), as printed: ink or no ink. Each tinted picture
   is redrawn in 1-bit at the size it is shown, one pixel per device pixel (a 1-bit picture that
   gets resampled turns grey or moirés), with Atkinson's error diffusion: it passes on only three
   quarters of each pixel's error, so the paper's stains drop out and the engraved lines stay
   whole. Redone when the size changes.
   On the stage the ink arrives as the engraving scrolls in, pixel by pixel in blue-noise order,
   and leaves the same way on the way back; elsewhere (reduced motion, the static layout) it is
   simply printed. */
import maps from '../data/dither.json';
import { color, rgbOf } from '../lib/colors';

const PLATE = rgbOf(color.plate), ICE = rgbOf(color.ice);
const abgr = ([r, g, b]: number[]) => (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;
// how each tinted file was made (tools/prepare_media.py): which colour is the ink, which the
// paper, and the gamma the tint applied, so the engraver's original tone can be recovered
const MODES: Record<string, { ink: number[]; paper: number[]; gamma: number }> = {
  'on-plate': { ink: ICE, paper: PLATE, gamma: 1.6 },
  'on-mist': { ink: PLATE, paper: ICE, gamma: 0.9 },
};

let noise: Uint8Array | null = null;
async function loadNoise() {
  if (noise) return noise;
  const i = new Image(); i.src = maps.noise; await i.decode();
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d', { willReadFrequently: true })!;
  x.drawImage(i, 0, 0);
  const d = x.getImageData(0, 0, 64, 64).data;
  noise = new Uint8Array(4096);
  for (let k = 0; k < 4096; k++) noise[k] = d[k * 4];
  return noise;
}

/** 1-bit Atkinson dither of a tone field (1 = ink) of w x h; returns 1 where ink is printed. */
function atkinson(tone: Float32Array, w: number, h: number) {
  const out = new Uint8Array(w * h);
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i++) {
      const v = tone[i], on = v >= 0.5 ? 1 : 0;
      out[i] = on;
      const e = (v - on) / 8;
      if (x + 1 < w) tone[i + 1] += e;
      if (x + 2 < w) tone[i + 2] += e;
      if (y + 1 < h) {
        if (x > 0) tone[i + w - 1] += e;
        tone[i + w] += e;
        if (x + 1 < w) tone[i + w + 1] += e;
      }
      if (y + 2 < h) tone[i + 2 * w] += e;
    }
  }
  return out;
}

interface Print { img: HTMLImageElement; canvas: HTMLCanvasElement; mode: string; w: number; h: number; ink: Uint8Array | null; shown: number; px: ImageData | null }

function render(p: Print, f: number) {
  if (!p.ink || !p.px || !noise) return;
  // on Plate the paper is left out (transparent): the ground under the words shows through, Plate
  // or, with the live story, Night (v3, M3.2)
  const buf = new Uint32Array(p.px.data.buffer), inkC = abgr(MODES[p.mode].ink), paperC = p.mode === 'on-plate' ? 0 : abgr(MODES[p.mode].paper);
  const t = Math.round(f * 256);
  for (let y = 0, i = 0; y < p.h; y++) {
    const row = (y & 63) << 6;
    for (let x = 0; x < p.w; x++, i++) buf[i] = p.ink[i] && noise[row | (x & 63)] < t ? inkC : paperC;
  }
  p.canvas.getContext('2d')!.putImageData(p.px, 0, 0);
  p.shown = f;
}

function build(p: Print) {
  const r = p.img.getBoundingClientRect();
  if (r.width < 2) return;
  const dpr = devicePixelRatio || 1;
  const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
  if (w === p.w && h === p.h && p.ink) return;
  p.w = w; p.h = h;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true })!;
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
  x.drawImage(p.img, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data;
  const { ink, paper, gamma } = MODES[p.mode];
  // project each pixel onto the tint's paper-to-ink axis, undo the tint's gamma: the original tone
  const ax = ink.map((v, k) => v - paper[k]), len2 = ax.reduce((a, v) => a + v * v, 0);
  const tone = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const a = ((d[i * 4] - paper[0]) * ax[0] + (d[i * 4 + 1] - paper[1]) * ax[1] + (d[i * 4 + 2] - paper[2]) * ax[2]) / len2;
    const cov = Math.min(1, Math.max(0, a));
    // the tint mixed paper and ink by g^gamma (g: the original grey, paper = 1); the faintest
    // tones are the paper's stains, not the engraver's: they go
    const t = (1 - (1 - cov) ** (1 / gamma)) ** 0.8;
    tone[i] = Math.max(0, (t - 0.12) / 0.88);
  }
  p.ink = atkinson(tone, w, h);
  p.canvas.width = w; p.canvas.height = h;
  p.canvas.style.width = `${w / dpr}px`; p.canvas.style.height = `${h / dpr}px`;
  p.px = new ImageData(w, h);
  render(p, p.shown);
}

export async function initEngravings() {
  const imgs = [...document.querySelectorAll<HTMLImageElement>('img[data-dither]')].filter((i) => i.offsetParent !== null);
  if (!imgs.length) return;
  await loadNoise();
  const onStage = document.querySelector('.stage .heart-canvas') !== null && getComputedStyle(document.querySelector('.stage')!).position === 'sticky';
  const develop = onStage && matchMedia('(prefers-reduced-motion: no-preference)').matches;
  const prints: Print[] = [];
  // the ink follows the scroll: none while the engraving's top is at the bottom of the screen,
  // all of it once the whole engraving is in view
  let queued = false;
  function step() {
    queued = false;
    for (const p of prints) {
      if (!p.ink) continue;
      const r = p.canvas.getBoundingClientRect();
      const f = Math.max(0, Math.min(1, (innerHeight - r.top) / Math.max(1, r.height)));
      if (Math.abs(f - p.shown) > 0.004 || (f === 1 && p.shown !== 1) || (f === 0 && p.shown !== 0)) render(p, f);
    }
  }
  for (const img of imgs) {
    const canvas = document.createElement('canvas');
    canvas.className = ['print', ...['stage-only', 'fallback-only'].filter((c) => img.classList.contains(c))].join(' ');
    canvas.setAttribute('aria-hidden', 'true');
    img.after(canvas);
    const p: Print = { img, canvas, mode: img.dataset.dither!, w: 0, h: 0, ink: null, shown: develop ? 0 : 1, px: null };
    prints.push(p);
    const go = () => { build(p); img.dataset.printed = ''; if (develop) step(); };
    if (img.complete && img.naturalWidth) go(); else img.addEventListener('load', go, { once: true });
  }
  if (develop) addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(step); } }, { passive: true });
  let t = 0;
  addEventListener('resize', () => { clearTimeout(t); t = window.setTimeout(() => { prints.forEach(build); if (develop) step(); }, 150); });
}
