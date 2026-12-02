/* The PINN of scene 6, in a worker: a 2-20-20-20-1 tanh network learning Burgers' equation
     u_t + u u_x = nu u_xx   on x in [-1, 1], t in [0, 1],   u(x, 0) = u0(x),   u(+-1, t) = 0
   with no data, only the equation, checked at the collocation grid the page draws.

   No library: each layer carries its value and its exact derivatives in x and t (u, u_x, u_t,
   u_xx, forward mode), and the loss is backpropagated through all four by hand. About 900
   parameters; a step on 512 points is a few milliseconds.

   In:  init { nx, nt, nu }, run { on }, reset {}, ic { u0: Float32Array(nx) }
   Out: frame { step, loss, res: Float32Array(nx*nt) rows t = 0 first, u: Float32Array(UX*UT), done } */

const H = 20;                                   // width of the three hidden layers
const UX = 96, UT = 24;                         // the solution sampled for the page's u(x, t) row
const BATCH = 512, MAX_STEPS = 4000, LR = 3e-3;

let nx = 64, nt = 32, nu = 0.02;
let X: Float64Array, T: Float64Array;           // the collocation grid
let u0: Float64Array;                           // the starting wave at the grid's x
let P: Float64Array, G: Float64Array, M1: Float64Array, M2: Float64Array;
let step = 0, running = false, loss = NaN, seed = 1;

// parameter layout: W1 (H x 2), b1, W2 (H x H), b2, W3 (H x H), b3, W4 (H), b4
const oW1 = 0, ob1 = oW1 + 2 * H, oW2 = ob1 + H, ob2 = oW2 + H * H, oW3 = ob2 + H, ob3 = oW3 + H * H, oW4 = ob3 + H, ob4 = oW4 + H;
const NP = ob4 + 1;

function rand() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
function init() {
  P = new Float64Array(NP); G = new Float64Array(NP); M1 = new Float64Array(NP); M2 = new Float64Array(NP);
  const glorot = (o: number, fanIn: number, fanOut: number, n: number) => {
    const lim = Math.sqrt(6 / (fanIn + fanOut));
    for (let i = 0; i < n; i++) P[o + i] = (rand() * 2 - 1) * lim;
  };
  glorot(oW1, 2, H, 2 * H); glorot(oW2, H, H, H * H); glorot(oW3, H, H, H * H); glorot(oW4, H, 1, H);
  step = 0; loss = NaN;
}

// per-sample scratch: for each hidden layer, a, s = 1 - a^2, and the pre-activation derivatives
const A = [0, 1, 2].map(() => ({ a: new Float64Array(H), s: new Float64Array(H), zx: new Float64Array(H), zt: new Float64Array(H), zxx: new Float64Array(H),
  hx: new Float64Array(H), ht: new Float64Array(H), hxx: new Float64Array(H) }));
const out = { u: 0, ux: 0, ut: 0, uxx: 0 };

function forward(x: number, t: number) {
  // layer 1: input (x, t), d/dx = (1, 0), d/dt = (0, 1)
  const L1 = A[0];
  for (let j = 0; j < H; j++) {
    const wx = P[oW1 + j * 2], wt = P[oW1 + j * 2 + 1];
    const a = Math.tanh(wx * x + wt * t + P[ob1 + j]), s = 1 - a * a;
    L1.a[j] = a; L1.s[j] = s; L1.zx[j] = wx; L1.zt[j] = wt; L1.zxx[j] = 0;
    L1.hx[j] = s * wx; L1.ht[j] = s * wt; L1.hxx[j] = -2 * a * s * wx * wx;
  }
  for (let l = 1; l < 3; l++) {
    const prev = A[l - 1], L = A[l], oW = l === 1 ? oW2 : oW3, ob = l === 1 ? ob2 : ob3;
    for (let j = 0; j < H; j++) {
      let z = P[ob + j], zx = 0, zt = 0, zxx = 0;
      const r = oW + j * H;
      for (let k = 0; k < H; k++) {
        const w = P[r + k];
        z += w * prev.a[k]; zx += w * prev.hx[k]; zt += w * prev.ht[k]; zxx += w * prev.hxx[k];
      }
      const a = Math.tanh(z), s = 1 - a * a;
      L.a[j] = a; L.s[j] = s; L.zx[j] = zx; L.zt[j] = zt; L.zxx[j] = zxx;
      L.hx[j] = s * zx; L.ht[j] = s * zt; L.hxx[j] = s * zxx - 2 * a * s * zx * zx;
    }
  }
  const L3 = A[2];
  let u = P[ob4], ux = 0, ut = 0, uxx = 0;
  for (let k = 0; k < H; k++) {
    const w = P[oW4 + k];
    u += w * L3.a[k]; ux += w * L3.hx[k]; ut += w * L3.ht[k]; uxx += w * L3.hxx[k];
  }
  out.u = u; out.ux = ux; out.ut = ut; out.uxx = uxx;
}

// adjoints, reused
const gA = new Float64Array(H), gX = new Float64Array(H), gT = new Float64Array(H), gXX = new Float64Array(H);
const zA = new Float64Array(H), zX = new Float64Array(H), zT = new Float64Array(H), zXX = new Float64Array(H);

/** Accumulate into G the gradient of a loss whose adjoints at (u, u_x, u_t, u_xx) are given. */
function backward(x: number, t: number, bu: number, bux: number, but: number, buxx: number) {
  const L3 = A[2];
  for (let k = 0; k < H; k++) {
    G[oW4 + k] += bu * L3.a[k] + bux * L3.hx[k] + but * L3.ht[k] + buxx * L3.hxx[k];
    const w = P[oW4 + k];
    gA[k] = w * bu; gX[k] = w * bux; gT[k] = w * but; gXX[k] = w * buxx;
  }
  G[ob4] += bu;
  for (let l = 2; l >= 0; l--) {
    const L = A[l];
    // through the activation: from (a, a_x, a_t, a_xx) to (z, z_x, z_t, z_xx)
    for (let j = 0; j < H; j++) {
      const a = L.a[j], s = L.s[j], zx = L.zx[j], zt = L.zt[j], zxx = L.zxx[j];
      const das = -2 * a * s;                             // d s / dz
      zXX[j] = gXX[j] * s;
      zT[j] = gT[j] * s;
      zX[j] = gX[j] * s - 4 * gXX[j] * a * s * zx;
      zA[j] = gA[j] * s + das * (gX[j] * zx + gT[j] * zt) + gXX[j] * (das * zxx - 2 * (s * s - 2 * a * a * s) * zx * zx);
    }
    if (l === 0) {
      for (let j = 0; j < H; j++) {
        G[oW1 + j * 2] += zA[j] * x + zX[j];               // the input's d/dx is (1, 0)
        G[oW1 + j * 2 + 1] += zA[j] * t + zT[j];           // and its d/dt is (0, 1)
        G[ob1 + j] += zA[j];
      }
    } else {
      const prev = A[l - 1], oW = l === 1 ? oW2 : oW3, ob = l === 1 ? ob2 : ob3;
      gA.fill(0); gX.fill(0); gT.fill(0); gXX.fill(0);
      for (let j = 0; j < H; j++) {
        const r = oW + j * H, za = zA[j], zx = zX[j], zt = zT[j], zxx = zXX[j];
        G[ob + j] += za;
        for (let k = 0; k < H; k++) {
          G[r + k] += za * prev.a[k] + zx * prev.hx[k] + zt * prev.ht[k] + zxx * prev.hxx[k];
          const w = P[r + k];
          gA[k] += w * za; gX[k] += w * zx; gT[k] += w * zt; gXX[k] += w * zxx;
        }
      }
    }
  }
}

function trainStep() {
  G.fill(0);
  const n = nx * nt;
  let lf = 0, li = 0, lb = 0;
  // the equation, at a random batch of the grid
  for (let b = 0; b < BATCH; b++) {
    const i = Math.floor(rand() * n), x = X[i], t = T[i];
    forward(x, t);
    const r = out.ut + out.u * out.ux - nu * out.uxx;
    lf += r * r;
    const g = 2 * r / BATCH;
    backward(x, t, g * out.ux, g * out.u, g, -g * nu);
  }
  // the starting wave, along the bottom row
  for (let i = 0; i < nx; i++) {
    const x = X[i];
    forward(x, 0);
    const e = out.u - u0[i];
    li += e * e;
    backward(x, 0, 2 * e / nx, 0, 0, 0);
  }
  // the walls
  for (let j = 0; j < nt; j++) {
    const t = T[j * nx];
    for (const x of [-1, 1]) {
      forward(x, t);
      lb += out.u * out.u;
      backward(x, t, 2 * out.u / (2 * nt), 0, 0, 0);
    }
  }
  // Adam
  step++;
  const b1 = 0.9, b2 = 0.999, c1 = 1 - b1 ** step, c2 = 1 - b2 ** step;
  for (let k = 0; k < NP; k++) {
    M1[k] = b1 * M1[k] + (1 - b1) * G[k];
    M2[k] = b2 * M2[k] + (1 - b2) * G[k] * G[k];
    P[k] -= LR * (M1[k] / c1) / (Math.sqrt(M2[k] / c2) + 1e-8);
  }
  loss = lf / BATCH + li / nx + lb / (2 * nt);
}

function frame() {
  const res = new Float32Array(nx * nt);
  for (let i = 0; i < nx * nt; i++) {
    forward(X[i], T[i]);
    res[i] = out.ut + out.u * out.ux - nu * out.uxx;
  }
  const u = new Float32Array(UX * UT);
  for (let j = 0; j < UT; j++) for (let i = 0; i < UX; i++) {
    forward(-1 + 2 * i / (UX - 1), j / (UT - 1));
    u[j * UX + i] = out.u;
  }
  const done = step >= MAX_STEPS;
  (self as unknown as Worker).postMessage({ type: 'frame', step, loss, res, u, done }, [res.buffer, u.buffer]);
}

let timer = 0;
function loop() {
  timer = 0;
  if (!running) return;
  const t0 = performance.now();
  while (performance.now() - t0 < 60 && step < MAX_STEPS) trainStep();
  frame();
  if (step >= MAX_STEPS) { running = false; return; }
  timer = setTimeout(loop, 0) as unknown as number;
}

self.onmessage = (e: MessageEvent) => {
  const m = e.data;
  if (m.type === 'init') {
    nx = m.nx; nt = m.nt; nu = m.nu ?? 0.02;
    X = new Float64Array(nx * nt); T = new Float64Array(nx * nt);
    for (let j = 0; j < nt; j++) for (let i = 0; i < nx; i++) { X[j * nx + i] = -1 + 2 * i / (nx - 1); T[j * nx + i] = j / (nt - 1); }
    u0 = new Float64Array(nx).map((_, i) => -Math.sin(Math.PI * X[i]));
    seed = 1; init(); frame();
  } else if (m.type === 'run') {
    running = !!m.on && step < MAX_STEPS;
    if (running && !timer) loop();
  } else if (m.type === 'reset') {
    u0 = new Float64Array(nx).map((_, i) => -Math.sin(Math.PI * X[i]));
    seed = 1; init(); frame();
  } else if (m.type === 'ic') {
    u0 = Float64Array.from(m.u0 as Float32Array);
    seed = 7; init(); frame();
  }
};
