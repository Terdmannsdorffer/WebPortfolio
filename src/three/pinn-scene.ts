/* Scene 6, live: the dots that fell in the drain are the collocation set of a PINN that trains
   while you watch. Each landed dot's size is the PDE residual at its point (the trainer runs in
   ./pinn-worker.ts); a row of Ice dots above the grid draws u(x, t) at a sweeping t. "Draw a
   starting wave" turns that row into a strip you draw u(x, 0) on (drag, or tap points); the
   network restarts from it on release. */
import * as THREE from 'three/webgpu';
import { float, instancedBufferAttribute, uniform } from 'three/tsl';

export interface Grid {
  nx: number; nt: number;
  x0: number; x1: number; yTop: number; yBottom: number; pitch: number;   // stage px
  unproject(sx: number, sy: number, out: THREE.Vector3): THREE.Vector3;
  narrow: boolean;
}

const UX = 96, UT = 24;                         // must match pinn-worker.ts
const DOT = 1 / 0.44;

const sup = (n: number) => String(n).replace('-', '⁻').replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+d]);
export function sci(x: number) {
  if (!Number.isFinite(x)) return 'not yet';
  const e = Math.floor(Math.log10(Math.abs(x)));
  return `${(x / 10 ** e).toFixed(1)} × 10${sup(e)}`;
}

export function createPinnScene(o: {
  scene: THREE.Scene;
  stage: HTMLElement;
  storyEl: HTMLElement | null;
  res: { data: Float32Array; tex: THREE.DataTexture };
  nodes: { ice: any; roundDot: () => any; clearOfText: () => any };
  kick: () => void;
}) {
  const { storyEl } = o;
  let grid: Grid | null = null;
  const q = <E extends Element>(sel: string) => storyEl?.querySelector<E>(sel) ?? null;
  const runBtn = q<HTMLButtonElement>('.pinn-run'), drawBtn = q<HTMLButtonElement>('.pinn-draw'), resetBtn = q<HTMLButtonElement>('.pinn-reset');
  const stepEl = q<HTMLElement>('.pinn-step'), lossEl = q<HTMLElement>('.pinn-loss');

  // ---------------------------------------------------------------- the trainer
  const worker = new Worker(new URL('./pinn-worker.ts', import.meta.url), { type: 'module' });
  let step = 0, loss = NaN, done = false, userPaused = false, running = false, drawing = false;
  let uGrid = new Float32Array(UX * UT);
  let lastText = 0;
  worker.onmessage = (e) => {
    const m = e.data;
    if (m.type !== 'frame' || !grid) return;
    step = m.step; loss = m.loss; done = m.done; uGrid = m.u;
    const n = grid.nx * grid.nt, d = o.res.data;
    for (let i = 0; i < n; i++) {
      const s = (Math.log10(Math.abs(m.res[i]) + 1e-9) + 3.5) / 2.5;
      d[i * 4] = Math.max(0, Math.min(1, s));
    }
    o.res.tex.needsUpdate = true;
    const now = performance.now();
    if (now - lastText > 250 || done) {
      lastText = now;
      if (stepEl) stepEl.textContent = new Intl.NumberFormat('en').format(step);
      if (lossEl) lossEl.textContent = sci(loss);
    }
    if (done) { running = false; setRunLabel(); }
    o.kick();
  };
  function setRunLabel() {
    if (!runBtn) return;
    runBtn.textContent = done ? 'Train again' : userPaused ? 'Train' : 'Pause';
    runBtn.setAttribute('aria-pressed', String(userPaused && !done));
  }
  runBtn?.addEventListener('click', () => {
    if (done) { worker.postMessage({ type: 'reset' }); done = false; userPaused = false; }
    else userPaused = !userPaused;
    setRunLabel(); sync(true);
  });
  resetBtn?.addEventListener('click', () => {
    worker.postMessage({ type: 'reset' }); done = false; userPaused = false; setRunLabel(); sync(true);
  });

  // ---------------------------------------------------------------- u(x, t), a row of Ice dots
  const rowPos = new Float32Array(UX * 3);
  const rowAttr = new THREE.InstancedBufferAttribute(rowPos, 3);
  const uRowR = uniform(2), uRowVis = uniform(0);
  const rowMat = new THREE.PointsNodeMaterial({ sizeAttenuation: false, transparent: false, alphaToCoverage: true, depthTest: false });
  rowMat.positionNode = instancedBufferAttribute(rowAttr);
  rowMat.sizeNode = uRowR.mul(DOT).mul(uRowVis).mul(o.nodes.clearOfText());
  rowMat.colorNode = o.nodes.ice;
  rowMat.opacityNode = o.nodes.roundDot();
  const rowMesh = new THREE.Sprite(rowMat);
  rowMesh.count = UX; rowMesh.frustumCulled = false; rowMesh.renderOrder = 6; rowMesh.visible = false;
  o.scene.add(rowMesh);
  void float;

  // ---------------------------------------------------------------- labels
  const axes = document.createElement('div');
  axes.className = 'pinn-axes';
  axes.setAttribute('aria-hidden', 'true');
  axes.innerHTML = '<span data-k="t0">t = 0</span><span data-k="t1">t = 1</span><span data-k="xm">x = −1</span><span data-k="xp">x = 1</span><span data-k="u"></span>';
  o.stage.appendChild(axes);
  const lab = (k: string) => axes.querySelector<HTMLElement>(`[data-k="${k}"]`)!;

  // ---------------------------------------------------------------- drawing a starting wave
  const pad = document.createElement('div');
  pad.className = 'pinn-pad';
  pad.hidden = true;
  o.stage.appendChild(pad);
  let drawn: Float32Array | null = null, lastCol = -1;
  const geom = () => {
    const g = grid!;
    const base = g.yTop - g.pitch * 4.2, amp = g.pitch * 3;
    return { base, amp };
  };
  function drawAt(e: PointerEvent) {
    if (!grid || !drawn) return;
    const r = o.stage.getBoundingClientRect();
    const sx = e.clientX - r.left, sy = e.clientY - r.top;
    const { base, amp } = geom();
    const col = Math.round(((sx - grid.x0) / (grid.x1 - grid.x0)) * (UX - 1));
    const v = Math.max(-1.2, Math.min(1.2, (base - sy) / amp));
    const c = Math.max(0, Math.min(UX - 1, col));
    if (lastCol >= 0 && Math.abs(c - lastCol) > 1) {        // fill between samples of a fast stroke
      const a = Math.min(lastCol, c), b = Math.max(lastCol, c), va = drawn[lastCol];
      for (let i = a; i <= b; i++) drawn[i] = va + (v - va) * ((i - lastCol) / (c - lastCol));
    } else drawn[c] = v;
    lastCol = c;
    o.kick();
  }
  function setDrawing(on: boolean) {
    drawing = on;
    pad.hidden = !on;
    if (drawBtn) { drawBtn.textContent = on ? 'Cancel drawing' : 'Draw a starting wave'; drawBtn.setAttribute('aria-pressed', String(on)); }
    if (on) {
      drawn = new Float32Array(UX);
      for (let i = 0; i < UX; i++) drawn[i] = uGrid[i];            // start from the current u(x, 0)
    } else drawn = null;
    lastCol = -1;
    sync(true); o.kick();
  }
  drawBtn?.addEventListener('click', () => setDrawing(!drawing));
  addEventListener('keydown', (e) => { if (drawing && e.key === 'Escape') setDrawing(false); });
  pad.addEventListener('pointerdown', (e) => { try { pad.setPointerCapture(e.pointerId); } catch { /* */ } lastCol = -1; drawAt(e); });
  pad.addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType !== 'mouse') drawAt(e); });
  pad.addEventListener('pointerup', () => {
    if (!drawn || !grid) return;
    // smooth, taper to 0 at the walls, and resample at the grid's x
    const sm = new Float32Array(UX);
    for (let i = 0; i < UX; i++) {
      let s = 0, n = 0;
      for (let k = -2; k <= 2; k++) { const j = i + k; if (j >= 0 && j < UX) { s += drawn[j]; n++; } }
      const x = -1 + 2 * i / (UX - 1);
      sm[i] = (s / n) * Math.min(1, (1 - Math.abs(x)) * 8);
    }
    const u0 = new Float32Array(grid.nx);
    for (let i = 0; i < grid.nx; i++) {
      const f = (i / (grid.nx - 1)) * (UX - 1), a = Math.floor(f), b = Math.min(UX - 1, a + 1);
      u0[i] = sm[a] + (sm[b] - sm[a]) * (f - a);
    }
    worker.postMessage({ type: 'ic', u0 }, [u0.buffer]);
    done = false; userPaused = false; setRunLabel();
    setDrawing(false);
  });

  // ---------------------------------------------------------------- running only when seen
  let visible = 0, inScene = false;
  function sync(force = false) {
    const want = inScene && !userPaused && !drawing && !done && !document.hidden;
    if (want !== running || force) { running = want; worker.postMessage({ type: 'run', on: want }); }
  }
  document.addEventListener('visibilitychange', () => sync());

  const v = new THREE.Vector3();
  return {
    layout(g: Grid) {
      const first = !grid;
      grid = g;
      if (first) worker.postMessage({ type: 'init', nx: g.nx, nt: g.nt, nu: 0.02 });
      const { base, amp } = geom();
      uRowR.value = g.pitch * 0.2;
      const put = (k: string, x: number, y: number, align: string) => {
        const el = lab(k);
        el.style.transform = `translate(${x}px, ${y}px) ${align}`;
      };
      put('t0', g.x0 - g.pitch * 1.2, g.yBottom, 'translate(-100%, -50%)');
      put('t1', g.x0 - g.pitch * 1.2, g.yTop, 'translate(-100%, -50%)');
      lab('t1').hidden = g.narrow;
      lab('t0').hidden = g.narrow;                                 // no room left of a phone-wide grid
      put('xm', g.x0, g.yBottom + g.pitch * 1.2, 'translate(0, 0)');
      put('xp', g.x1, g.yBottom + g.pitch * 1.2, 'translate(-100%, 0)');
      put('u', g.x0, base - amp - g.pitch * 1.2, 'translate(0, -100%)');
      Object.assign(pad.style, { left: `${g.x0 - g.pitch}px`, width: `${g.x1 - g.x0 + 2 * g.pitch}px`, top: `${base - amp * 1.4}px`, height: `${amp * 2.8}px` });
    },
    /** vis: how far the grid has landed (0..1); live: the reader is in the scene */
    update(vis: number, live: boolean, time: number) {
      visible = vis;
      inScene = live;
      sync();
      rowMesh.visible = vis > 0.001 && !!grid;
      uRowVis.value = vis;
      axes.style.opacity = String(Math.max(0, Math.min(1, (vis - 0.6) / 0.4)));
      axes.style.visibility = vis > 0.6 ? 'visible' : 'hidden';
      if (!grid || vis <= 0.001) return;
      const { base, amp } = geom();
      // the sweeping t: across the run's time once every four seconds; while drawing, the wave drawn
      const ts = drawing ? 0 : (time / 4) % 1;
      const jf = ts * (UT - 1), j0 = Math.floor(jf), j1 = Math.min(UT - 1, j0 + 1), f = jf - j0;
      for (let i = 0; i < UX; i++) {
        const u = drawing && drawn ? drawn[i] : uGrid[j0 * UX + i] * (1 - f) + uGrid[j1 * UX + i] * f;
        const sx = grid.x0 + (grid.x1 - grid.x0) * (i / (UX - 1));
        const sy = base - Math.max(-1.3, Math.min(1.3, u)) * amp;
        grid.unproject(sx, sy, v);
        rowPos[i * 3] = v.x; rowPos[i * 3 + 1] = v.y; rowPos[i * 3 + 2] = v.z;
      }
      rowAttr.needsUpdate = true;
      lab('u').textContent = drawing ? 'u(x, 0), drawn' : `u(x, t = ${ts.toFixed(2)})`;
    },
    get running() { return running; },
    get visible() { return visible; },
  };
}
