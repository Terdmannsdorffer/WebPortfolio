/* The intro's heart (v3, M6.1): dots stream in from the plate's edges in a slow spiral and settle into the heart,
   one dot per cell of the poster's own density map, its radius carrying the density (as in the
   poster). Once formed they keep drifting a little and beat once. It draws in a worker, on an
   OffscreenCanvas, so the main thread's stalls (the 3D code parsing under it) don't stop it. */

type Msg =
  | { type: 'init'; canvas: OffscreenCanvas; colour: string }
  | { type: 'size'; w: number; h: number; dpr: number; ox: number; oy: number; mw: number; mh: number; dens: Uint8Array }
  | { type: 'go' }
  | { type: 'stop' };

let ctx: OffscreenCanvasRenderingContext2D | null = null;
let colour = '';                                  // set by init (the Halftone token)
let W = 0, H = 0, dpr = 1, cx = 0, cy = 0, far = 0;
let N = 0;
let tx = new Float32Array(0), ty = new Float32Array(0), r0 = new Float32Array(0);
let ang = new Float32Array(0), dist = new Float32Array(0), delay = new Float32Array(0), ph = new Float32Array(0);
let t0 = -1, running = false;

const FLIGHT = 560;                               // ms a dot takes to fall into place
const LAST = 440;                                 // the last dot starts falling this late
const BEAT = 1080;                                // the one beat, ms after the start
const SWIRL = 1.1;                                // radians a dot turns on its way in

const raf: (cb: (t: number) => void) => void =
  typeof requestAnimationFrame === 'function' ? (cb) => requestAnimationFrame(cb) : (cb) => setTimeout(() => cb(performance.now()), 16);
const easeOut = (x: number) => 1 - (1 - x) ** 3;

function build(m: Extract<Msg, { type: 'size' }>) {
  W = m.w; H = m.h; dpr = m.dpr;
  cx = m.ox + m.mw / 2; cy = m.oy + m.mh / 2;
  far = 0.75 * Math.hypot(W, H);
  const step = Math.max(5, Math.min(9, m.mw / 105));
  const X: number[] = [], Y: number[] = [], R: number[] = [];
  for (let y = step / 2; y < m.mh; y += step) {
    for (let x = step / 2; x < m.mw; x += step) {
      const d = m.dens[(y | 0) * m.mw + (x | 0)] / 255;
      if (d < 0.06) continue;
      X.push(m.ox + x); Y.push(m.oy + y); R.push(0.5 * step * Math.sqrt(d) * 0.92);
    }
  }
  N = X.length;
  tx = Float32Array.from(X); ty = Float32Array.from(Y); r0 = Float32Array.from(R);
  ang = new Float32Array(N); dist = new Float32Array(N); delay = new Float32Array(N); ph = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    // a stream: each dot comes in from beyond the frame's edge along a spiral that ends on its
    // place; the heart's middle fills first and the outline last
    const ox = tx[i] - cx, oy = ty[i] - cy, d = Math.hypot(ox, oy);
    ang[i] = Math.atan2(oy, ox);
    dist[i] = d;
    delay[i] = LAST * (0.5 * Math.min(1, d / (0.5 * Math.max(m.mw, m.mh))) + 0.5 * Math.random());
    ph[i] = Math.random() * Math.PI * 2;
  }
  if (ctx) { ctx.canvas.width = Math.round(W * dpr); ctx.canvas.height = Math.round(H * dpr); }
}

function frame(now: number) {
  if (!running) return;
  raf(frame);
  if (!ctx || !N || t0 < 0) return;
  const t = now - t0;
  // the beat: a quick squeeze toward the centre and back
  const b = t - BEAT, beat = b > 0 && b < 420 ? Math.sin((b / 420) * Math.PI) * (b < 140 ? 1 : 0.6) : 0;
  const k = 1 - 0.035 * beat;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = colour;
  ctx.beginPath();
  for (let i = 0; i < N; i++) {
    const p = (t - delay[i]) / FLIGHT;
    if (p <= 0) continue;
    const e = easeOut(Math.min(1, p));
    // still flowing once landed: a drift of under a pixel, downward like the drips
    const dx = 0.5 * Math.sin(t * 0.004 + ph[i]), dy = 0.6 * Math.sin(t * 0.003 + ph[i] * 1.7);
    // the spiral: the distance from the centre shrinks to the dot's own while the angle unwinds
    const rr = dist[i] + far * (1 - e), aa = ang[i] - SWIRL * (1 - e);
    let x = cx + rr * Math.cos(aa) + dx * e, y = cy + rr * Math.sin(aa) + dy * e;
    x = cx + (x - cx) * k; y = cy + (y - cy) * k;
    const r = r0[i] * (0.55 + 0.45 * e);
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, Math.PI * 2);
  }
  ctx.fill();
}

self.onmessage = (e: MessageEvent<Msg>) => {
  const m = e.data;
  if (m.type === 'init') {
    ctx = m.canvas.getContext('2d');
    colour = m.colour;
    running = true; raf(frame);
  } else if (m.type === 'size') {
    build(m);
  } else if (m.type === 'go') {
    if (t0 < 0) t0 = performance.now();
  } else if (m.type === 'stop') {
    running = false;
  }
};
