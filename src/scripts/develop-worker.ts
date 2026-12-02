/* The loading screen's heart, in 1-bit: a pixel is on where the heart's density, scaled by how far
   the loading has come, beats a blue-noise threshold. The threshold map drifts down a pixel at a
   time, so the grain flows (down, with the drips) instead of sitting still.
   It draws in a worker, on an OffscreenCanvas: the main thread stalls for a few hundred
   milliseconds while the 3D code it is waiting for parses and compiles, and this keeps moving. */

type Msg =
  | { type: 'init'; canvas: OffscreenCanvas; noise: Uint8Array; colour: number }
  | { type: 'size'; cw: number; ch: number; dens: Uint8Array }
  | { type: 'target'; r: number }
  | { type: 'stop' };

let ctx: OffscreenCanvasRenderingContext2D | null = null;
let noise = new Uint8Array(64 * 64), colour = 0;
let cw = 0, ch = 0, dens: Uint8Array | null = null, img: ImageData | null = null, px: Uint32Array | null = null;
let target = 0, q = 0, last = 0, running = false;
const DEVELOP_MS = 800;                           // a full develop never takes less than this
const FLOW = 0.018;                               // the threshold map's drift, px per ms

const raf: (cb: (t: number) => void) => void =
  typeof requestAnimationFrame === 'function' ? (cb) => requestAnimationFrame(cb) : (cb) => setTimeout(() => cb(performance.now()), 16);

function frame(now: number) {
  if (!running) return;
  raf(frame);
  if (!ctx || !dens || !img || !px) return;
  const dt = last ? Math.min(64, now - last) : 16;
  last = now;
  q = Math.min(target, q + dt / DEVELOP_MS);
  // a faint grain from the first frame, eased toward the full heart
  const tone = 0.12 + 0.78 * (1 - (1 - q) * (1 - q));
  const thr = Math.round(tone * 256);
  const oy = Math.floor(now * FLOW);
  for (let y = 0, i = 0; y < ch; y++) {
    const row = ((y - oy) & 63) << 6;
    for (let x = 0; x < cw; x++, i++) px[i] = dens[i] * thr > noise[row | (x & 63)] << 8 ? colour : 0;
  }
  ctx.putImageData(img, 0, 0);
}

self.onmessage = (e: MessageEvent<Msg>) => {
  const m = e.data;
  if (m.type === 'init') {
    ctx = m.canvas.getContext('2d');
    noise = m.noise; colour = m.colour;
    running = true; raf(frame);
  } else if (m.type === 'size' && ctx) {
    cw = m.cw; ch = m.ch; dens = m.dens;
    ctx.canvas.width = cw; ctx.canvas.height = ch;
    img = ctx.createImageData(cw, ch);
    px = new Uint32Array(img.data.buffer);
  } else if (m.type === 'target') {
    target = Math.max(target, Math.min(1, m.r));
  } else if (m.type === 'stop') {
    running = false;
  }
};
