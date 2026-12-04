/* The Optimizer Race: four update rules on one loss surface, three.js WebGPURenderer (WebGL 2
   where WebGPU is missing), every material in TSL.

   The surface is drawn in dots: a lattice sized by the light like the site's halftone, each
   dot drifting a short way downhill along -grad L and fading as it goes, so the surface shows
   its own gradient field, the thing the optimizers follow. The racers are dots too, each leaving
   its path behind as dots in its own rhythm (unbroken, long dashes, sparse, dash-dot), so they
   can be told apart without their colours. */
import * as THREE from 'three/webgpu';
import { Fn, float, vec3, vec4, uniform, instancedBufferAttribute, instanceIndex, hash, fract, sin, clamp, dot, normalize,
  modelViewMatrix, positionView, smoothstep, length, uv, step, max } from 'three/tsl';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { color } from '../../lib/colors';

const D = 3;                 // domain: x, y in [-D, D]
const STEPS_PER_FRAME = 2;
const N = 150;               // surface dots per side
const TRAIL_MAX = 3000, TRAIL_GAP = 0.05;

/* ---------- loss landscapes (analytic gradients) ---------- */
type Fun = { label: string; f(x: number, y: number): number; gx(x: number, y: number): number; gy(x: number, y: number): number; start: [number, number] };
const FUNCS: Record<string, Fun> = {
  bumps: {
    label: 'L(x, y) = 0.15(x² + y²) + 0.7 sin(1.5x) cos(1.5y)',
    f: (x, y) => .15 * (x * x + y * y) + .7 * Math.sin(1.5 * x) * Math.cos(1.5 * y),
    gx: (x, y) => .3 * x + 1.05 * Math.cos(1.5 * x) * Math.cos(1.5 * y),
    gy: (x, y) => .3 * y - 1.05 * Math.sin(1.5 * x) * Math.sin(1.5 * y),
    start: [2.4, -2.3],
  },
  ravine: {
    label: 'L(x, y) = 0.05[(1 − x)² + 8(y − x²/2)²], a Rosenbrock-style valley',
    f: (x, y) => .05 * ((1 - x) * (1 - x) + 8 * Math.pow(y - x * x / 2, 2)),
    gx: (x, y) => .05 * (-2 * (1 - x) - 16 * (y - x * x / 2) * x),
    gy: (x, y) => .05 * 16 * (y - x * x / 2),
    start: [-2.2, 2.5],
  },
  saddle: {
    label: 'L(x, y) = 0.2x² − 0.2y² + 0.012y⁴ + 0.005x⁴',
    f: (x, y) => .2 * x * x - .2 * y * y + .012 * y * y * y * y + .005 * x * x * x * x,
    gx: (x, y) => .4 * x + .02 * x * x * x,
    gy: (x, y) => -.4 * y + .048 * y * y * y,
    start: [.12, .07],          // near the saddle point: who escapes first?
  },
};
let FN = FUNCS.bumps;
let hScale = 1, hMid = 0;        // vertical normalization, recomputed per landscape
const H = (x: number, y: number) => (FN.f(x, y) - hMid) * hScale;

/* ---------- optimizers ---------- */
interface Opt { label: string; colour: string; pattern: number[]; st: Record<string, number>; reset(): void; step(p: number[], g: number[], lr: number): void }
// pattern: which of the trail's dots are drawn, repeating (1 = a dot, 0 = a gap)
const optimizers: Opt[] = [
  { label: 'SGD', colour: color.paper, pattern: [1], st: {},
    reset() {}, step(p, g, lr) { p[0] -= lr * g[0]; p[1] -= lr * g[1]; } },
  { label: 'Momentum', colour: color.ink, pattern: [1, 1, 1, 1, 0, 0], st: { vx: 0, vy: 0 },
    reset() { this.st.vx = 0; this.st.vy = 0; },
    step(p, g, lr) {
      const s = this.st;
      s.vx = .92 * s.vx - lr * g[0]; s.vy = .92 * s.vy - lr * g[1];
      p[0] += s.vx; p[1] += s.vy;
    } },
  { label: 'RMSProp', colour: color.halftone, pattern: [1, 0, 0], st: { sx: 0, sy: 0 },
    reset() { this.st.sx = 0; this.st.sy = 0; },
    step(p, g, lr) {
      const s = this.st;
      s.sx = .96 * s.sx + .04 * g[0] * g[0]; s.sy = .96 * s.sy + .04 * g[1] * g[1];
      p[0] -= lr * .6 * g[0] / (Math.sqrt(s.sx) + 1e-8);
      p[1] -= lr * .6 * g[1] / (Math.sqrt(s.sy) + 1e-8);
    } },
  { label: 'Adam', colour: color.ice, pattern: [1, 1, 1, 0, 1, 0], st: { mx: 0, my: 0, vx: 0, vy: 0, t: 0 },
    reset() { const s = this.st; s.mx = s.my = s.vx = s.vy = s.t = 0; },
    step(p, g, lr) {
      const s = this.st, b1 = .9, b2 = .999;
      s.t++;
      s.mx = b1 * s.mx + (1 - b1) * g[0]; s.my = b1 * s.my + (1 - b1) * g[1];
      s.vx = b2 * s.vx + (1 - b2) * g[0] * g[0]; s.vy = b2 * s.vy + (1 - b2) * g[1] * g[1];
      const c1 = 1 - Math.pow(b1, s.t), c2 = 1 - Math.pow(b2, s.t);
      p[0] -= lr * .8 * (s.mx / c1) / (Math.sqrt(s.vx / c2) + 1e-8);
      p[1] -= lr * .8 * (s.my / c1) / (Math.sqrt(s.vy / c2) + 1e-8);
    } },
];

/* ---------- renderer ---------- */
const canvas = document.getElementById('race') as HTMLCanvasElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

function noGpu() {
  const note = document.createElement('p');
  note.className = 'no-gl';
  note.innerHTML = 'This demo draws its loss surface with WebGPU or WebGL, and neither is available in this browser. ' +
    "<a href='/#demos'>The home page runs the same race in 2D</a>.";
  canvas.replaceWith(note);
}

async function main() {
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: true, alpha: true });
  try { await renderer.init(); } catch { noGpu(); return; }
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(Math.max(devicePixelRatio || 1, 1.5), 1.75));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, .1, 100);
  camera.position.set(3.9, 3.5, 4.7);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = .07;
  controls.maxPolarAngle = Math.PI * .49;
  controls.minDistance = 3; controls.maxDistance = 16;
  controls.autoRotate = !reduced;
  controls.autoRotateSpeed = .8;
  controls.addEventListener('start', () => { controls.autoRotate = false; });

  const uTime = uniform(0), uFocal = uniform(500), uSpacing = uniform((2 * D) / (N - 1));
  const uLight = uniform(new THREE.Vector3(-0.45, 0.75, 0.5).normalize());
  const roundDot = Fn(() => smoothstep(0.5, 0.38, length(uv().sub(0.5))));

  /* ---------- the surface, in dots that flow downhill ---------- */
  const base = new Float32Array(N * N * 3), nrm = new Float32Array(N * N * 3), down = new Float32Array(N * N * 4);
  const baseAttr = new THREE.InstancedBufferAttribute(base, 3);
  const nrmAttr = new THREE.InstancedBufferAttribute(nrm, 3);
  const downAttr = new THREE.InstancedBufferAttribute(down, 4);
  const aBase = instancedBufferAttribute(baseAttr), aN = instancedBufferAttribute(nrmAttr), aDown = instancedBufferAttribute(downAttr);
  const surfMat = new THREE.PointsNodeMaterial({ sizeAttenuation: false, transparent: false, alphaToCoverage: true });
  // each dot slides one spacing downhill over its own period and fades in and out, so the field
  // shimmers along -grad L; where the surface is flat (the minima) the dots stand still
  const phase = fract(uTime.mul(0.45).add(hash(float(instanceIndex).mul(1.7))));
  const slide = aDown.w.mul(phase.sub(0.5)).mul(uSpacing).mul(2.2);
  surfMat.positionNode = aBase.add(vec3(aDown.x, aDown.z, aDown.y).mul(slide));
  surfMat.sizeNode = Fn(() => {
    const n = normalize(modelViewMatrix.mul(vec4(aN, 0)).xyz);
    const facing = dot(n, normalize(positionView.negate()));
    const b = clamp(dot(n, uLight), 0, 1).mul(0.86).add(0.14);
    const fade = mix01(sin(phase.mul(Math.PI)), aDown.w);
    return float(0.5).mul(uSpacing).mul(b).mul(uFocal).div(positionView.z.negate()).div(0.44).mul(fade).mul(step(-0.1, facing));
  })();
  function mix01(s: any, w: any) { return float(1).sub(w).add(w.mul(max(s, 0).pow(0.6))); }
  surfMat.colorNode = vec3(0.788, 0.82, 0.929);                       // Halftone
  surfMat.opacityNode = roundDot();
  const surface = new THREE.Sprite(surfMat);
  surface.count = N * N; surface.frustumCulled = false;
  scene.add(surface);

  // an invisible copy of the surface, for picking a start point
  const pickGeo = new THREE.PlaneGeometry(2 * D, 2 * D, 80, 80);
  pickGeo.rotateX(-Math.PI / 2);
  const pickMesh = new THREE.Mesh(pickGeo, new THREE.MeshBasicNodeMaterial());

  function rebuildSurface() {
    let mn = 1e9, mx = -1e9;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const v = FN.f(-D + 2 * D * i / (N - 1), -D + 2 * D * j / (N - 1));
      mn = Math.min(mn, v); mx = Math.max(mx, v);
    }
    hMid = (mn + mx) / 2; hScale = 2.6 / Math.max(1e-6, mx - mn);
    let gmax = 1e-9;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = -D + 2 * D * i / (N - 1), y = -D + 2 * D * j / (N - 1);
      gmax = Math.max(gmax, Math.hypot(FN.gx(x, y), FN.gy(x, y)));
    }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i, x = -D + 2 * D * i / (N - 1), y = -D + 2 * D * j / (N - 1);
      const gx = FN.gx(x, y) * hScale, gy = FN.gy(x, y) * hScale;
      base[k * 3] = x; base[k * 3 + 1] = H(x, y); base[k * 3 + 2] = y;
      const l = Math.hypot(gx, 1, gy);
      nrm[k * 3] = -gx / l; nrm[k * 3 + 1] = 1 / l; nrm[k * 3 + 2] = -gy / l;
      // downhill in the plane (x, y) and the height change per unit of it, and how much it flows
      const gl = Math.hypot(gx, gy) || 1;
      down[k * 4] = -gx / gl; down[k * 4 + 1] = -gy / gl; down[k * 4 + 2] = -gl;
      down[k * 4 + 3] = Math.min(1, Math.hypot(FN.gx(x, y), FN.gy(x, y)) / gmax * 3);
    }
    baseAttr.needsUpdate = nrmAttr.needsUpdate = downAttr.needsUpdate = true;
    const p = pickGeo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, H(p.getX(i), p.getZ(i)));
    p.needsUpdate = true; pickGeo.computeBoundingSphere(); pickGeo.computeBoundingBox();
    document.getElementById('formula')!.textContent = FN.label;
  }

  /* ---------- the racers: a dot each, and their paths in dots ---------- */
  const legend = document.getElementById('legend')!;
  const uRacerR = uniform(7);
  const racers = optimizers.map((opt) => {
    const col = new THREE.Color(opt.colour);
    const pos = new Float32Array(TRAIL_MAX * 3);
    const attr = new THREE.InstancedBufferAttribute(pos, 3);
    const m = new THREE.PointsNodeMaterial({ sizeAttenuation: false, transparent: false, alphaToCoverage: true });
    m.positionNode = instancedBufferAttribute(attr);
    const pat = opt.pattern;
    const on = float(instanceIndex).mod(pat.length);
    // the pattern as a sum of steps: dot k of each repeat is drawn when pattern[k] is 1
    let drawn: any = float(0);
    pat.forEach((v, k) => { if (v) drawn = drawn.add(step(k - 0.5, on).mul(step(on, k + 0.5))); });
    m.sizeNode = float(4.2).mul(drawn);
    m.colorNode = vec3(col.r, col.g, col.b);
    m.opacityNode = roundDot();
    const trail = new THREE.Sprite(m);
    trail.count = 0; trail.frustumCulled = false; trail.renderOrder = 2;
    scene.add(trail);
    const bm = new THREE.PointsNodeMaterial({ sizeAttenuation: false, transparent: false, alphaToCoverage: true, depthTest: false });
    const ballPos = new THREE.InstancedBufferAttribute(new Float32Array(3), 3);
    bm.positionNode = instancedBufferAttribute(ballPos);
    bm.sizeNode = uRacerR.mul(2);
    bm.colorNode = vec3(col.r, col.g, col.b);
    bm.opacityNode = roundDot();
    const ball = new THREE.Sprite(bm);
    ball.count = 1; ball.frustumCulled = false; ball.renderOrder = 3;
    scene.add(ball);

    const el = document.createElement('div');
    el.className = 'opt';
    const sw = pat.map((v, k) => (v ? `<circle cx="${4 + k * 8}" cy="6" r="2.6"/>` : '')).join('');
    el.innerHTML = `<svg class="swatch" viewBox="0 0 ${pat.length * 8 * Math.ceil(6 / pat.length)} 12" aria-hidden="true" fill="${opt.colour}">` +
      Array.from({ length: Math.ceil(6 / pat.length) }, (_, r) => `<g transform="translate(${r * pat.length * 8} 0)">${sw}</g>`).join('') +
      `</svg><span class="name">${opt.label}</span> <span class="loss">not started</span>`;
    legend.appendChild(el);
    return { opt, pos, attr, trail, ballPos, ball, p: [0, 0], steps: 0, n: 0, last: new THREE.Vector3(), lossEl: el.querySelector<HTMLElement>('.loss')! };
  });

  /* the start: a ring of Ice dots */
  const ringN = 18, ringPos = new Float32Array(ringN * 3);
  const ringAttr = new THREE.InstancedBufferAttribute(ringPos, 3);
  const rm = new THREE.PointsNodeMaterial({ sizeAttenuation: false, transparent: false, alphaToCoverage: true, depthTest: false });
  rm.positionNode = instancedBufferAttribute(ringAttr);
  rm.sizeNode = float(4);
  rm.colorNode = vec3(0.933, 0.949, 1);
  rm.opacityNode = roundDot();
  const ring = new THREE.Sprite(rm);
  ring.count = ringN; ring.frustumCulled = false; ring.renderOrder = 4;
  scene.add(ring);

  let start: [number, number] = [...FN.start];
  const ballAt = (r: (typeof racers)[number]) => {
    const y = H(r.p[0], r.p[1]);
    r.ballPos.setXYZ(0, r.p[0], y + .06, r.p[1]); r.ballPos.needsUpdate = true;
    return y;
  };
  function resetRace() {
    racers.forEach((r, i) => {
      r.p[0] = start[0] + (i - 1.5) * .015;     // a hair's offset so the dots don't fuse
      r.p[1] = start[1] + (i - 1.5) * .015;
      r.steps = 0; r.n = 0; r.trail.count = 0;
      r.last.set(1e9, 1e9, 1e9);
      r.opt.reset();
      r.lossEl.textContent = 'not started';
      ballAt(r);
    });
    const y = H(start[0], start[1]) + .04;
    for (let k = 0; k < ringN; k++) {
      const a = (k / ringN) * Math.PI * 2;
      const x = start[0] + Math.cos(a) * .2, z = start[1] + Math.sin(a) * .2;
      ringPos[k * 3] = x; ringPos[k * 3 + 1] = Math.max(y, H(x, z) + .04); ringPos[k * 3 + 2] = z;
    }
    ringAttr.needsUpdate = true;
  }

  const g = [0, 0];
  const v = new THREE.Vector3();
  function advance(r: (typeof racers)[number], lr: number) {
    for (let s = 0; s < STEPS_PER_FRAME; s++) {
      g[0] = FN.gx(r.p[0], r.p[1]); g[1] = FN.gy(r.p[0], r.p[1]);
      if (Math.hypot(g[0], g[1]) < 1e-4) break;          // converged
      r.opt.step(r.p, g, lr);
      r.p[0] = Math.max(-D, Math.min(D, r.p[0])); r.p[1] = Math.max(-D, Math.min(D, r.p[1]));
      r.steps++;
    }
    const y = ballAt(r);
    // a trail dot every TRAIL_GAP of path, so the patterns keep their rhythm at any speed
    v.set(r.p[0], y + .04, r.p[1]);
    let d = v.distanceTo(r.last);
    if (d > 1e8) { r.last.copy(v); d = 0; append(r, v); }
    while (d >= TRAIL_GAP && r.n < TRAIL_MAX) {
      r.last.lerp(v, TRAIL_GAP / d);
      r.last.y = H(r.last.x, r.last.z) + .04;
      append(r, r.last);
      d = r.last.distanceTo(v);
    }
    r.lossEl.textContent = `L = ${FN.f(r.p[0], r.p[1]).toFixed(3)} after ${r.steps} steps`;
  }
  function append(r: (typeof racers)[number], p: THREE.Vector3) {
    if (r.n >= TRAIL_MAX) return;
    r.pos[r.n * 3] = p.x; r.pos[r.n * 3 + 1] = p.y; r.pos[r.n * 3 + 2] = p.z;
    r.n++; r.trail.count = r.n; r.attr.needsUpdate = true;
  }

  /* ---------- interaction ---------- */
  const lrInput = document.getElementById('lr') as HTMLInputElement, lrVal = document.getElementById('lrVal')!;
  lrInput.addEventListener('input', () => { lrVal.textContent = (+lrInput.value).toFixed(3); });
  document.getElementById('restart')!.addEventListener('click', () => { resetRace(); if (reduced) runAll(); });
  document.querySelectorAll<HTMLButtonElement>('.btn.fn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.btn.fn').forEach((b) => { b.classList.remove('on'); b.setAttribute('aria-pressed', 'false'); });
      btn.classList.add('on'); btn.setAttribute('aria-pressed', 'true');
      FN = FUNCS[btn.dataset.fn!];
      rebuildSurface();
      start = [...FN.start];
      resetRace(); if (reduced) runAll();
    });
  });

  // a click (not a drag) on the surface starts them there
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let downX = 0, downY = 0;
  canvas.addEventListener('pointerdown', (e) => { downX = e.clientX; downY = e.clientY; });
  canvas.addEventListener('pointerup', (e) => {
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
    const r = canvas.getBoundingClientRect();
    ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    pickMesh.updateMatrixWorld();
    const hit = ray.intersectObject(pickMesh)[0];
    if (!hit) return;
    start = [Math.max(-D, Math.min(D, hit.point.x)), Math.max(-D, Math.min(D, hit.point.z))];
    resetRace(); if (reduced) runAll();
  });

  /* ---------- loop ---------- */
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    uFocal.value = (h / 2) / Math.tan((camera.fov * Math.PI) / 360);
    uRacerR.value = Math.max(5, Math.min(8, h / 90));
  }
  resize();
  new ResizeObserver(resize).observe(canvas);

  // under reduced motion the race is run to the end at once and drawn still
  function runAll() { const lr = +lrInput.value; for (let i = 0; i < 400; i++) racers.forEach((r) => advance(r, lr)); }

  let t0 = performance.now();
  function frame(now: number) {
    requestAnimationFrame(frame);
    if (document.hidden) { t0 = now; return; }
    const dt = Math.min(0.1, (now - t0) / 1000); t0 = now;
    if (!reduced) {
      uTime.value += dt;
      const lr = +lrInput.value;
      racers.forEach((r) => advance(r, lr));
    }
    controls.update();
    renderer.render(scene, camera);
  }

  rebuildSurface();
  resetRace();
  if (reduced) runAll();
  requestAnimationFrame(frame);
}

main().catch((e) => { console.warn('Optimizer Race could not start', e); noGpu(); });
