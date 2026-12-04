/* The four demo plates. Each canvas draws a piece of its demo's own physics, in the site's
   two colours: dots and text in Ice and Halftone on the Plate. Each starts only when its
   plate is on screen, stops when it leaves or the tab is hidden, and sits on an AVIF poster
   of itself. Under reduced motion each draws one still frame.

   rag     the demo's 24 passages as a wall of text; the demo's BM25 lights what each question retrieves
   fno     the finite-difference solver marching against the Cole-Hopf operator, as in the demo
   fluid   Jos Stam's stable fluids, drawn as halftone; drag to stir
   optim   the demo's bumpy bowl from above; SGD, momentum, RMSProp and Adam with the demo's rules */

const DPR = Math.min(window.devicePixelRatio || 1, 1.75);
const C = { plate: [41, 80, 219], ice: [238, 242, 255], half: [201, 209, 237] } as const;
const rgb = (c: readonly number[], a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const FONT = (px: number, w = 400, stretch = '100%') => `${w} ${stretch} ${px}px Archivo, Arial, sans-serif`;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const fmt = new Intl.NumberFormat('en');
const TAU = Math.PI * 2;

interface Demo { frame(t: number, dt: number): void; still(): void; resize?(): void; fps?: number }

function fit(canvas: HTMLCanvasElement) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const pw = Math.max(1, Math.round(w * DPR)), ph = Math.max(1, Math.round(h * DPR));
  if (canvas.width === pw && canvas.height === ph) return false;
  canvas.width = pw; canvas.height = ph;
  return true;
}

/* Labels over a plate's canvas, in the DOM (canvas text could not be read at 13px and piled up
   when the racers bunched): at least 14px, on a padded Plate backing, and a label that would
   overlap an earlier one moves down by its height plus 4px. x, y in canvas px; y is the centre. */
interface Label { text: string; x: number; y: number; big?: boolean }
function labelLayer(canvas: HTMLCanvasElement) {
  const layer = document.createElement('div');
  layer.className = 'plate-labels';
  layer.setAttribute('aria-hidden', 'true');
  canvas.after(layer);
  const spans: (HTMLSpanElement & { _k?: string; _w?: number; _h?: number })[] = [];
  return (items: Label[]) => {
    while (spans.length < items.length) { const sp = document.createElement('span'); layer.appendChild(sp); spans.push(sp); }
    spans.forEach((sp, i) => { sp.hidden = i >= items.length; });
    const W = canvas.clientWidth, H = canvas.clientHeight;
    const boxes = items.map((it, i) => {
      const sp = spans[i], key = `${it.big ? 1 : 0}${it.text}`;
      if (sp._k !== key) { sp.textContent = it.text; sp.classList.toggle('big', !!it.big); sp._k = key; sp._w = sp.offsetWidth; sp._h = sp.offsetHeight; }
      const w = sp._w || 0, h = sp._h || 0;
      return { sp, w, h, x: clamp(it.x / DPR, 4, Math.max(4, W - w - 4)), y: clamp(it.y / DPR - h / 2, 4, Math.max(4, H - h - 4)) };
    });
    const order = [...boxes].sort((a, b) => a.y - b.y);
    for (let i = 1; i < order.length; i++) {
      const b = order[i];
      for (let j = 0; j < i; j++) {
        const a = order[j];
        if (b.x < a.x + a.w && b.x + b.w > a.x && b.y < a.y + a.h && b.y + b.h > a.y) b.y = a.y + a.h + 4;
      }
    }
    for (const b of boxes) b.sp.style.transform = `translate(${b.x.toFixed(1)}px, ${b.y.toFixed(1)}px)`;
  };
}

/* ================= Ask Research ================= */
const QUERIES = [
  'How do physics-informed neural networks work?',
  'What is the Fourier Neural Operator and why is it resolution-invariant?',
  'Compare distillation and quantization for compression.',
  'What constitutive models are used for cardiac tissue?',
];
function stem(t: string) {
  if (t.length <= 4) return t;
  for (const s of ['ization', 'isation', 'ing', 'ions', 'ion', 'ies', 'ied', 'ed', 'es', 'ly', 'er', 's']) {
    if (t.endsWith(s) && t.length - s.length >= 3) return t.slice(0, -s.length);
  }
  return t;
}
const tokenize = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).filter((t) => t.length > 1).map(stem);
interface Chunk { paper: string; section: string; tags: string[]; text: string }
function bm25Index(corpus: Chunk[]) {
  const docs = corpus.map((c) => {
    const p = tokenize(c.paper), sec = tokenize(c.section);
    const tags = c.tags.flatMap((g) => tokenize(g.replace(/-/g, ' ')));
    return [...p, ...p, ...p, ...sec, ...sec, ...tags, ...tags, ...tokenize(c.text)];
  });
  const N = docs.length, avgdl = docs.reduce((a, d) => a + d.length, 0) / N, df: Record<string, number> = {};
  docs.forEach((d) => new Set(d).forEach((t) => { df[t] = (df[t] || 0) + 1; }));
  const idf: Record<string, number> = {};
  Object.keys(df).forEach((t) => { idf[t] = Math.log((N - df[t] + 0.5) / (df[t] + 0.5) + 1); });
  const tfs = docs.map((d) => { const tf: Record<string, number> = {}; d.forEach((t) => { tf[t] = (tf[t] || 0) + 1; }); return { tf, len: d.length }; });
  return (query: string) => {
    const q = tokenize(query), qs = new Set(q);
    return tfs.map((d, i) => {
      let s = 0;
      q.forEach((t) => { const f = d.tf[t] || 0; if (f) s += (idf[t] || 0) * (f * 2.5) / (f + 1.5 * (0.25 + 0.75 * d.len / avgdl)); });
      let tag = 0;
      corpus[i].tags.forEach((g) => tokenize(g.replace(/-/g, ' ')).forEach((tt) => { if (qs.has(tt)) tag++; }));
      return { i, score: s + tag * 0.5 };
    }).sort((a, b) => b.score - a.score);
  };
}

function makeRag(canvas: HTMLCanvasElement): Demo {
  const ctx = canvas.getContext('2d')!;
  let corpus: Chunk[] | null = null, search: ReturnType<typeof bm25Index> | null = null;
  let words: { x: number; y: number; w: string; tok: string; doc: number }[] = [];
  let blocks: { x: number; y: number }[] = [], base: HTMLCanvasElement | null = null, lit: HTMLCanvasElement | null = null, cur = '';
  fetch('/projects/rag-scientific-ml/corpus.json').then((r) => r.json()).then((c) => { corpus = c; search = bm25Index(c); layout(); }).catch(() => {});

  function layout() {
    if (!corpus) return;
    const W = canvas.width, H = canvas.height, size = 11 * DPR, lh = size * 1.45;
    const pad = 22 * DPR, gap = 20 * DPR;
    const colW = Math.min(W - pad * 2, Math.max(170 * DPR, (W - pad * 2 - gap * 3) / 4));
    const cols = Math.max(1, Math.floor((W - pad * 2 + gap) / (colW + gap)));
    const top = H * 0.3;
    ctx.font = FONT(size);
    words = []; blocks = [];
    let c = 0, x0 = pad, y = top;
    corpus.forEach((d, di) => {
      const toks = (d.paper.split(/\s+[-–—]\s+|\s+—\s+/)[0] + '. ' + d.text).split(/\s+/);
      if (y > H - lh * 4) { c++; y = top; x0 = pad + c * (colW + gap); }
      if (c >= cols) return;
      const by = y;
      let x = x0;
      for (const w of toks) {
        const ww = ctx.measureText(w + ' ').width;
        if (x + ww > x0 + colW) { x = x0; y += lh; if (y > H - lh) break; }
        words.push({ x, y, w, tok: stem(w.toLowerCase().replace(/[^a-z0-9-]/g, '')), doc: di });
        x += ww;
      }
      blocks[di] = { x: x0, y: by };
      y += lh * 1.8;
    });
    base = document.createElement('canvas'); base.width = W; base.height = H;
    const b = base.getContext('2d')!;
    b.font = FONT(size); b.fillStyle = rgb(C.half, 0.38); b.textBaseline = 'top';
    words.forEach((w) => b.fillText(w.w, w.x, w.y));
    lit = null; cur = '';
  }

  function light(query: string) {
    if (!search) return;
    const W = canvas.width, H = canvas.height, size = 11 * DPR;
    const top = search(query).slice(0, 4).filter((r) => r.score > 0);
    const hits = new Set(top.map((r) => r.i)), q = new Set(tokenize(query));
    lit = document.createElement('canvas'); lit.width = W; lit.height = H;
    const l = lit.getContext('2d')!;
    l.textBaseline = 'top';
    words.forEach((w) => {
      const match = q.has(w.tok), inTop = hits.has(w.doc);
      if (!match && !inTop) return;
      l.font = FONT(size, match ? 600 : 400);
      l.fillStyle = rgb(C.ice, match ? 1 : 0.9);
      l.fillText(w.w, w.x, w.y);
    });
    l.font = FONT(10.5 * DPR, 500, '87.5%'); l.fillStyle = rgb(C.ice);
    top.forEach((r, k) => { const bl = blocks[r.i]; if (bl) l.fillText(`${k + 1}. BM25 ${r.score.toFixed(2)}`, bl.x, bl.y - 15 * DPR); });
    cur = query;
  }

  return {
    fps: 30,
    resize: layout,
    frame(t) {
      const W = canvas.width, H = canvas.height;
      ctx.fillStyle = rgb(C.plate); ctx.fillRect(0, 0, W, H);
      if (!base) return;
      ctx.drawImage(base, 0, 0);
      const cyc = t % 9, q = QUERIES[Math.floor(t / 9) % QUERIES.length];
      if (q !== cur) light(q);
      const typed = q.slice(0, Math.floor(clamp(cyc / 2.2, 0, 1) * q.length));
      const show = cyc < 2.6 ? 0 : cyc < 3.2 ? (cyc - 2.6) / 0.6 : cyc < 8 ? 1 : 1 - (cyc - 8);
      if (lit && show > 0) { ctx.globalAlpha = clamp(show, 0, 1); ctx.drawImage(lit, 0, 0); ctx.globalAlpha = 1; }
      const qs = clamp(W / 30, 16 * DPR, 34 * DPR), x = 22 * DPR;
      ctx.font = FONT(qs, 300, '75%'); ctx.textBaseline = 'alphabetic'; ctx.fillStyle = rgb(C.ice);
      ctx.globalAlpha = cyc > 8 ? 1 - (cyc - 8) : 1;
      const lines = [''];
      for (const w of typed.split(' ')) {
        const next = lines[lines.length - 1] ? lines[lines.length - 1] + ' ' + w : w;
        if (ctx.measureText(next).width > W - x * 2 && lines[lines.length - 1]) lines.push(w); else lines[lines.length - 1] = next;
      }
      const y0 = 22 * DPR + qs;
      lines.forEach((ln, i) => ctx.fillText(ln, x, y0 + i * qs * 1.08));
      const yl = y0 + (lines.length - 1) * qs * 1.08;
      if (cyc < 2.6 && Math.floor(t * 2) % 2 === 0) ctx.fillRect(x + ctx.measureText(lines[lines.length - 1]).width + 3 * DPR, yl - qs * 0.75, 2 * DPR, qs * 0.85);
      ctx.globalAlpha = 1;
    },
    still() { if (!base) layout(); this.frame(6, 0); },
  };
}

/* ================= FNO vs. Solver ================= */
function makeFno(canvas: HTMLCanvasElement): Demo {
  const ctx = canvas.getContext('2d')!;
  const setLabels = labelLayer(canvas);
  const NX = 256, NU = 0.01, T = 0.2, ICS = ['2sin', 'cos3', 'bump', 'sin'];
  let ic = new Float32Array(NX), u = new Float32Array(NX), target = new Float32Array(NX);
  let step = 0, tSim = 0, dt = 0, k = -1, phase: 'run' | 'hold' = 'run', hold = 0;
  function makeIC(type: string) {
    const v = new Float32Array(NX);
    for (let i = 0; i < NX; i++) {
      const x = i / NX;
      v[i] = type === 'sin' ? Math.sin(TAU * x)
        : type === '2sin' ? Math.sin(TAU * x) + 0.5 * Math.sin(2 * TAU * x + 0.7)
        : type === 'cos3' ? Math.cos(TAU * x) + Math.sin(3 * TAU * x) / 3
        : Math.exp(-(((x - 0.5) / 0.08) ** 2)) - 0.4;
    }
    let m = 0; for (let i = 0; i < NX; i++) m += v[i]; m /= NX;
    for (let i = 0; i < NX; i++) v[i] -= m;
    return v;
  }
  function operator(u0: Float32Array, t: number) {     // Cole-Hopf, mode-truncated, as in the demo
    const K = 48, M = 2 * K + 1, dx = 1 / NX, phi = new Float64Array(NX);
    let U = 0;
    for (let i = 0; i < NX; i++) { U += u0[i] * dx; phi[i] = Math.exp(-U / (2 * NU)); }
    const re = new Float64Array(M), im = new Float64Array(M);
    for (let m = 0; m < M; m++) {
      const kk = m - K;
      for (let j = 0; j < NX; j++) { const a = -TAU * kk * j / NX; re[m] += phi[j] * Math.cos(a); im[m] += phi[j] * Math.sin(a); }
      re[m] /= NX; im[m] /= NX;
    }
    const out = new Float32Array(NX);
    for (let j = 0; j < NX; j++) {
      let p = 0, px = 0;
      for (let m = 0; m < M; m++) {
        const kk = m - K, dec = Math.exp(-NU * (TAU * kk) ** 2 * t), a = TAU * kk * j / NX;
        const cr = re[m] * dec, ci = im[m] * dec, c = Math.cos(a), s = Math.sin(a), d = TAU * kk;
        p += cr * c - ci * s; px += -ci * d * c - cr * d * s;
      }
      out[j] = -2 * NU * px / p;
    }
    return out;
  }
  function fdStep() {
    const dx = 1 / NX, out = new Float32Array(NX);
    for (let i = 0; i < NX; i++) {
      const im = (i - 1 + NX) % NX, ip = (i + 1) % NX;
      out[i] = u[i] + dt * (-u[i] * (u[ip] - u[im]) / (2 * dx) + NU * (u[ip] - 2 * u[i] + u[im]) / (dx * dx));
    }
    u = out;
  }
  function next() {
    k = (k + 1) % ICS.length;
    ic = makeIC(ICS[k]); u = ic.slice(); step = 0; tSim = 0;
    let mx = 0; for (let i = 0; i < NX; i++) mx = Math.max(mx, Math.abs(ic[i]));
    const dx = 1 / NX; dt = Math.min(0.5 * dx * dx / (2 * NU), 0.5 * dx / Math.max(0.1, mx));
    target = operator(ic, T); phase = 'run'; hold = 0;
  }
  function dots(arr: Float32Array, x0: number, w: number, yMid: number, amp: number, color: readonly number[], a: number, r: number, every = 2) {
    ctx.fillStyle = rgb(color, a); ctx.beginPath();
    for (let i = 0; i < NX; i += every) {
      const x = x0 + i / NX * w, y = yMid - arr[i] * amp;
      ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU);
    }
    ctx.fill();
  }
  next();
  return {
    frame(_t, dtFrame) {
      if (phase === 'run') {
        for (let s = 0; s < 3 && tSim < T; s++) { fdStep(); step++; tSim += dt; }
        if (tSim >= T) phase = 'hold';
      } else if ((hold += dtFrame) > 2.6) next();
      const W = canvas.width, H = canvas.height;
      ctx.fillStyle = rgb(C.plate); ctx.fillRect(0, 0, W, H);
      const pad = 22 * DPR, labelW = Math.min(W * 0.32, 230 * DPR), x0 = pad + labelW, w = W - x0 - pad;
      const rowH = (H - pad * 2) / 2, amp = rowH * 0.3;
      const rows: [string, string, Float32Array, readonly number[]][] = [
        ['Finite differences', `step ${fmt.format(step)}`, u, C.half],
        ['Neural operator', 'one call', target, C.ice],
      ];
      const labelsOut: Label[] = [];
      rows.forEach(([name, count, arr, col], ri) => {
        const yMid = pad + rowH * (ri + 0.5);
        dots(ic, x0, w, yMid, amp, C.half, 0.35, 0.9 * DPR, 4);
        dots(arr, x0, w, yMid, amp, col, 1, 1.6 * DPR);
        labelsOut.push({ text: name, x: pad, y: yMid - 18 * DPR }, { text: count, x: pad, y: yMid + 16 * DPR, big: true });
      });
      setLabels(labelsOut);
    },
    still() { while (tSim < T) { fdStep(); step++; tSim += dt; } phase = 'hold'; this.frame(0, 0); },
  };
}

/* ================= Fluid Playground ================= */
function makeFluid(canvas: HTMLCanvasElement): Demo {
  const ctx = canvas.getContext('2d')!;
  const N = 96, S = (N + 2) * (N + 2), IX = (i: number, j: number) => i + (N + 2) * j;
  const u = new Float32Array(S), v = new Float32Array(S), u0 = new Float32Array(S), v0 = new Float32Array(S);
  const dye = new Float32Array(S), d0 = new Float32Array(S), curl = new Float32Array(S);
  const DT = 0.1, KEEP = 0.994, VORT = 2.2;
  function bnd(b: number, x: Float32Array) {
    for (let i = 1; i <= N; i++) {
      x[IX(0, i)] = b === 1 ? -x[IX(1, i)] : x[IX(1, i)];
      x[IX(N + 1, i)] = b === 1 ? -x[IX(N, i)] : x[IX(N, i)];
      x[IX(i, 0)] = b === 2 ? -x[IX(i, 1)] : x[IX(i, 1)];
      x[IX(i, N + 1)] = b === 2 ? -x[IX(i, N)] : x[IX(i, N)];
    }
  }
  function lin(b: number, x: Float32Array, x0: Float32Array, a: number, c: number, it: number) {
    const cr = 1 / c;
    for (let k = 0; k < it; k++) {
      for (let j = 1; j <= N; j++) for (let i = 1, id = IX(1, j); i <= N; i++, id++) {
        x[id] = (x0[id] + a * (x[id - 1] + x[id + 1] + x[id - N - 2] + x[id + N + 2])) * cr;
      }
      bnd(b, x);
    }
  }
  function advect(b: number, d: Float32Array, dp: Float32Array, uu: Float32Array, vv: Float32Array) {
    const dt0 = DT * N;
    for (let j = 1; j <= N; j++) for (let i = 1; i <= N; i++) {
      const id = IX(i, j);
      const x = clamp(i - dt0 * uu[id], 0.5, N + 0.5), y = clamp(j - dt0 * vv[id], 0.5, N + 0.5);
      const i0 = x | 0, j0 = y | 0, s1 = x - i0, t1 = y - j0;
      d[id] = (1 - s1) * ((1 - t1) * dp[IX(i0, j0)] + t1 * dp[IX(i0, j0 + 1)]) + s1 * ((1 - t1) * dp[IX(i0 + 1, j0)] + t1 * dp[IX(i0 + 1, j0 + 1)]);
    }
    bnd(b, d);
  }
  function project(uu: Float32Array, vv: Float32Array, p: Float32Array, div: Float32Array) {
    for (let j = 1; j <= N; j++) for (let i = 1; i <= N; i++) {
      const id = IX(i, j);
      div[id] = -0.5 * (uu[id + 1] - uu[id - 1] + vv[id + N + 2] - vv[id - N - 2]) / N; p[id] = 0;
    }
    bnd(0, div); bnd(0, p); lin(0, p, div, 1, 4, 14);
    for (let j = 1; j <= N; j++) for (let i = 1; i <= N; i++) {
      const id = IX(i, j);
      uu[id] -= 0.5 * N * (p[id + 1] - p[id - 1]); vv[id] -= 0.5 * N * (p[id + N + 2] - p[id - N - 2]);
    }
    bnd(1, uu); bnd(2, vv);
  }
  function vorticity() {
    for (let j = 1; j <= N; j++) for (let i = 1; i <= N; i++) {
      const id = IX(i, j); curl[id] = 0.5 * (v[id + 1] - v[id - 1] - u[id + N + 2] + u[id - N - 2]);
    }
    for (let j = 2; j < N; j++) for (let i = 2; i < N; i++) {
      const id = IX(i, j);
      let dx = 0.5 * (Math.abs(curl[id + 1]) - Math.abs(curl[id - 1])), dy = 0.5 * (Math.abs(curl[id + N + 2]) - Math.abs(curl[id - N - 2]));
      const len = Math.hypot(dx, dy) + 1e-5; dx /= len; dy /= len;
      u[id] += DT * VORT * dy * curl[id]; v[id] -= DT * VORT * dx * curl[id];
    }
  }
  function step() {
    vorticity();
    project(u, v, u0, v0);
    u0.set(u); v0.set(v);
    advect(1, u, u0, u0, v0); advect(2, v, v0, u0, v0);
    project(u, v, u0, v0);
    for (let k = 0; k < S; k++) d0[k] = dye[k] * KEEP;
    advect(0, dye, d0, u, v);
  }
  function inject(gx: number, gy: number, dx: number, dy: number, amt: number) {
    const rad = 3.2;
    for (let oj = -4; oj <= 4; oj++) for (let oi = -4; oi <= 4; oi++) {
      const i = Math.round(gx) + oi, j = Math.round(gy) + oj;
      if (i < 1 || i > N || j < 1 || j > N) continue;
      const f = Math.max(0, 1 - (oi * oi + oj * oj) / (rad * rad + 1)), id = IX(i, j);
      u[id] += dx * 12 * f; v[id] += dy * 12 * f;
      dye[id] = Math.min(1.6, dye[id] + amt * f);
    }
  }
  let px: number | null = null, py: number | null = null, drag = false;
  const toGrid = (e: PointerEvent): [number, number] => {
    const r = canvas.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width * N + 1, (e.clientY - r.top) / r.height * N + 1];
  };
  canvas.addEventListener('pointerdown', (e) => { drag = true; [px, py] = toGrid(e); });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag && e.pointerType !== 'mouse') return;
    const [x, y] = toGrid(e);
    if (px !== null && py !== null && (drag || e.buttons)) inject(x, y, (x - px) * 0.5, (y - py) * 0.5, 0.7);
    px = x; py = y;
  });
  addEventListener('pointerup', () => { drag = false; });
  let last: [number, number][] = [[0, 0], [0, 0]];
  return {
    frame(t) {
      ([[0, 0.31, 0.47, 0], [1, 0.23, 0.37, 2.1]] as const).forEach(([n, fx, fy, ph]) => {
        const x = 1 + N * (0.5 + 0.3 * Math.sin(fx * t + ph)), y = 1 + N * (0.45 + 0.25 * Math.sin(fy * t + 2 * ph));
        const [lx, ly] = last[n];
        if (lx) inject(x, y, (x - lx) * 0.9, (y - ly) * 0.9, 0.5);
        last[n] = [x, y];
      });
      step();
      // halftone: one dot per cell, area following the dye
      const W = canvas.width, H = canvas.height, cw = W / N, ch = H / N, rmax = Math.min(cw, ch) * 0.62;
      ctx.fillStyle = rgb(C.plate); ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = rgb(C.ice); ctx.beginPath();
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const d = 1 - Math.exp(-dye[IX(i + 1, j + 1)] * 2.4);
        if (d < 0.04) continue;
        const r = rmax * Math.sqrt(d), x = (i + 0.5) * cw, y = (j + 0.5) * ch;
        ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU);
      }
      ctx.fill();
    },
    still() { for (let k = 0; k < 240; k++) this.frame(k / 30, 0); },
  };
}

/* ================= Optimizer Race ================= */
function makeOptim(canvas: HTMLCanvasElement): Demo {
  const ctx = canvas.getContext('2d')!;
  const setLabels = labelLayer(canvas);
  const D = 3, LR = 0.024, START: [number, number] = [2.4, -2.3];
  const f = (x: number, y: number) => 0.15 * (x * x + y * y) + 0.7 * Math.sin(1.5 * x) * Math.cos(1.5 * y);
  const gx = (x: number, y: number) => 0.3 * x + 1.05 * Math.cos(1.5 * x) * Math.cos(1.5 * y);
  const gy = (x: number, y: number) => 0.3 * y - 1.05 * Math.sin(1.5 * x) * Math.sin(1.5 * y);
  type Opt = { label: string; r: number; every: number; st: any; step(p: number[], g: number[]): void };
  const make = (): Opt[] => [
    { label: 'SGD', r: 1.2, every: 3, st: {}, step(p, g) { p[0] -= LR * g[0]; p[1] -= LR * g[1]; } },
    { label: 'Momentum', r: 2.4, every: 2, st: { vx: 0, vy: 0 }, step(p, g) { const s = this.st; s.vx = 0.92 * s.vx - LR * g[0]; s.vy = 0.92 * s.vy - LR * g[1]; p[0] += s.vx; p[1] += s.vy; } },
    { label: 'RMSProp', r: 1.7, every: 5, st: { sx: 0, sy: 0 }, step(p, g) { const s = this.st; s.sx = 0.96 * s.sx + 0.04 * g[0] * g[0]; s.sy = 0.96 * s.sy + 0.04 * g[1] * g[1]; p[0] -= LR * 0.6 * g[0] / (Math.sqrt(s.sx) + 1e-8); p[1] -= LR * 0.6 * g[1] / (Math.sqrt(s.sy) + 1e-8); } },
    { label: 'Adam', r: 1.1, every: 1, st: { mx: 0, my: 0, vx: 0, vy: 0, t: 0 }, step(p, g) { const s = this.st, b1 = 0.9, b2 = 0.999; s.t++; s.mx = b1 * s.mx + (1 - b1) * g[0]; s.my = b1 * s.my + (1 - b1) * g[1]; s.vx = b2 * s.vx + (1 - b2) * g[0] * g[0]; s.vy = b2 * s.vy + (1 - b2) * g[1] * g[1]; const c1 = 1 - b1 ** s.t, c2 = 1 - b2 ** s.t; p[0] -= LR * 0.8 * (s.mx / c1) / (Math.sqrt(s.vx / c2) + 1e-8); p[1] -= LR * 0.8 * (s.my / c1) / (Math.sqrt(s.vy / c2) + 1e-8); } },
  ];
  let opts = make(), pos: number[][] = [], trails: number[][][] = [], steps = 0, hold = 0;
  function reset() {
    opts = make();
    pos = opts.map((_, i) => [START[0] + (i - 1.5) * 0.015, START[1] + (i - 1.5) * 0.015]);
    trails = opts.map(() => []); steps = 0; hold = 0;
  }
  reset();
  let field: HTMLCanvasElement | null = null;
  function bg() {
    const W = canvas.width, H = canvas.height;
    field = document.createElement('canvas'); field.width = W; field.height = H;
    const b = field.getContext('2d')!;
    b.fillStyle = rgb(C.plate); b.fillRect(0, 0, W, H);
    const pitch = 11 * DPR, rmax = pitch * 0.5;
    let lo = Infinity, hi = -Infinity;
    for (let y = -D; y <= D; y += 0.1) for (let x = -D; x <= D; x += 0.1) { const v = f(x, y); lo = Math.min(lo, v); hi = Math.max(hi, v); }
    b.fillStyle = rgb(C.half, 0.7); b.beginPath();
    for (let sy = pitch / 2; sy < H; sy += pitch) for (let sx = pitch / 2; sx < W; sx += pitch) {
      const [x, y] = toWorld(sx, sy), h = (f(x, y) - lo) / (hi - lo);
      const r = rmax * clamp(h, 0, 1) ** 1.35;                  // high ground = big dots, the valleys open up
      if (r < 0.4) continue;
      b.moveTo(sx + r, sy); b.arc(sx, sy, r, 0, TAU);
    }
    b.fill();
  }
  const scale = () => Math.min(canvas.width, canvas.height * 1.9) / (2 * D) * 0.98;
  const toScreen = (x: number, y: number) => [canvas.width / 2 + x * scale() * 1.15, canvas.height / 2 + y * scale() * 0.5 * 1.15];
  const toWorld = (sx: number, sy: number) => [(sx - canvas.width / 2) / (scale() * 1.15), (sy - canvas.height / 2) / (scale() * 0.5 * 1.15)];
  return {
    resize: bg,
    frame(_t, dt) {
      if (!field) bg();
      if (steps < 1400) {
        for (let s = 0; s < 4; s++) {
          opts.forEach((o, i) => {
            const p = pos[i], g = [gx(p[0], p[1]), gy(p[0], p[1])];
            if (Math.hypot(g[0], g[1]) < 1e-4) return;
            o.step(p, g);
            p[0] = clamp(p[0], -D, D); p[1] = clamp(p[1], -D, D);
            if (steps % o.every === 0) trails[i].push([p[0], p[1]]);
          });
          steps++;
        }
      } else if ((hold += dt) > 3) reset();
      ctx.drawImage(field!, 0, 0);
      ctx.fillStyle = rgb(C.ice);
      const racers: Label[] = [];
      opts.forEach((o, i) => {
        ctx.beginPath();
        for (const [x, y] of trails[i]) { const [sx, sy] = toScreen(x, y); const r = o.r * DPR; ctx.moveTo(sx + r, sy); ctx.arc(sx, sy, r, 0, TAU); }
        ctx.fill();
        const [hx, hy] = toScreen(pos[i][0], pos[i][1]);
        ctx.beginPath(); ctx.arc(hx, hy, 4.2 * DPR, 0, TAU); ctx.fill();
        racers.push({ text: o.label, x: hx + 10 * DPR, y: hy });
      });
      setLabels(racers);
    },
    still() { field = null; reset(); for (let k = 0; k < 400; k++) this.frame(k / 60, 1 / 60); },
  };
}

const MAKERS: Record<string, (c: HTMLCanvasElement) => Demo> = { rag: makeRag, fno: makeFno, fluid: makeFluid, optim: makeOptim };

export function initDemoPlates(opts: { manual?: boolean } = {}) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  type Entry = { canvas: HTMLCanvasElement; make: (c: HTMLCanvasElement) => Demo; inst: Demo | null; active: boolean; drawn: boolean; t: number; acc: number };
  const list: Entry[] = [];
  const byName = new Map<string, Entry>();
  document.querySelectorAll<HTMLCanvasElement>('canvas[data-demo]').forEach((canvas) => {
    const make = MAKERS[canvas.dataset.demo!];
    if (!make) return;
    const e: Entry = { canvas, make, inst: null, active: false, drawn: false, t: 0, acc: 0 };
    list.push(e);
    byName.set(canvas.dataset.demo!, e);
    if (opts.manual) return;                    // the stage decides which one runs (scripts/stage.ts)
    new IntersectionObserver(([en]) => {
      e.active = en.isIntersecting;
      if (e.active && !e.inst) e.inst = make(canvas);
      if (e.active) kick();
    }, { rootMargin: '80px 0px' }).observe(canvas);
  });
  let last = 0, running = false;
  function loop(now: number) {
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    let any = false;
    if (!document.hidden) {
      for (const e of list) {
        if (!e.active || !e.inst) continue;
        any = true;
        if (fit(e.canvas)) { e.drawn = false; e.inst.resize?.(); }
        if (reduced) { if (!e.drawn) { e.inst.still(); e.drawn = true; e.canvas.dataset.live = ''; } continue; }
        e.t += dt; e.acc += dt;
        if (e.inst.fps && e.acc < 1 / e.inst.fps && e.drawn) continue;
        e.inst.frame(e.t, e.acc); e.acc = 0; e.drawn = true;
        e.canvas.dataset.live = '';
      }
    }
    if (any && !(reduced && list.every((e) => !e.active || e.drawn))) requestAnimationFrame(loop);
    else { running = false; last = 0; }
  }
  function kick() { if (!running) { running = true; requestAnimationFrame(loop); } }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });

  return {
    setActive(name: string, on: boolean) {
      const e = byName.get(name);
      if (!e || e.active === on) return;
      e.active = on;
      if (on && !e.inst) e.inst = e.make(e.canvas);
      if (on) kick();
    },
  };
}

function devHooks() {
  // posters are captured from these same renderers (see README, demo-plate posters)
  if (import.meta.env.DEV) {
    (window as any).__demoStill = async (name: string, w: number, h: number) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      Object.defineProperty(c, 'clientWidth', { value: w / DPR }); Object.defineProperty(c, 'clientHeight', { value: h / DPR });
      document.body.appendChild(c);
      const inst = MAKERS[name](c);
      if (name === 'rag') await new Promise((r) => setTimeout(r, 600));
      inst.resize?.(); inst.still();
      const url = c.toDataURL('image/png'); c.remove();
      return url;
    };
  }
}
devHooks();
