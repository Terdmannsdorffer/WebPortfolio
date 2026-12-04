'use strict';

/* the palette, from the page's tokens (this script is inlined, so it reads the CSS) */
const TOK = (n) => getComputedStyle(document.documentElement).getPropertyValue('--color-' + n).trim();
const C = { periwinkle: TOK('periwinkle'), ice: TOK('ice'), halftone: TOK('halftone'), paper: TOK('paper') };

/* ============== CONFIG ============== */
const NU_OPTS = [0.003, 0.005, 0.01, 0.02, 0.05];
const NX_OPTS = [128, 192, 256, 384];
const T_FINAL = 0.5;
const DPR = Math.min(window.devicePixelRatio || 1, 1.75);

const state = { nu:0.02, Nx:256, K:24, icType:'2sin', running:false };
function $(id){ return document.getElementById(id); }

/* ============== INITIAL CONDITIONS ============== */
function makeIC(type, Nx){
  const u = new Float32Array(Nx);
  for(let i = 0; i < Nx; i++){
    const x = i / Nx;
    switch(type){
      case 'sin':  u[i] = Math.sin(2*Math.PI*x); break;
      case '2sin': u[i] = Math.sin(2*Math.PI*x) + .5*Math.sin(4*Math.PI*x + .7); break;
      case 'cos3': u[i] = Math.cos(2*Math.PI*x) + (1/3)*Math.sin(6*Math.PI*x); break;
      case 'step': u[i] = Math.tanh((.5 - x) / .05); break;
      case 'bump': u[i] = Math.exp(-(((x - .5) / .08) ** 2)) - .4; break;
    }
  }
  let mean = 0;
  for(let i = 0; i < Nx; i++) mean += u[i];
  mean /= Nx;
  for(let i = 0; i < Nx; i++) u[i] -= mean;   // mean-zero for clean periodic Cole-Hopf
  return u;
}

/* ============== FD SOLVER ============== */
function fdStep(u, dt, nu){
  const Nx = u.length, dx = 1 / Nx;
  const out = new Float32Array(Nx);
  for(let i = 0; i < Nx; i++){
    const im = (i - 1 + Nx) % Nx, ip = (i + 1) % Nx;
    const ux  = (u[ip] - u[im]) / (2 * dx);
    const uxx = (u[ip] - 2*u[i] + u[im]) / (dx * dx);
    out[i] = u[i] + dt * (-u[i] * ux + nu * uxx);
  }
  return out;
}
function getDt(Nx, nu, uMax){
  const dx = 1 / Nx;
  const dtVisc = .5 * dx * dx / (2 * nu);
  const dtAdv  = .5 * dx / Math.max(.1, uMax);
  return Math.min(dtVisc, dtAdv);
}

/* ============== OPERATOR (Cole-Hopf, mode-truncated) ============== */
class BurgersOperator {
  constructor(u0, nu, K){
    const Nx = u0.length, dx = 1 / Nx;
    this.Nx = Nx; this.nu = nu;
    const phi = new Float64Array(Nx);
    let U = 0;
    for(let i = 0; i < Nx; i++){
      U += u0[i] * dx;
      phi[i] = Math.exp(-U / (2 * nu));
    }
    this.K = Math.min(K, Math.floor(Nx / 2));
    const M = 2 * this.K + 1;
    this.M = M;
    this.kfs = new Float64Array(M);
    this.ck_re = new Float64Array(M);
    this.ck_im = new Float64Array(M);
    for(let kI = 0; kI < M; kI++){
      const k = kI - this.K;
      this.kfs[kI] = k;
      const kPos = (k + Nx) % Nx;
      let re = 0, im = 0;
      for(let j = 0; j < Nx; j++){
        const ang = -2 * Math.PI * kPos * j / Nx;
        re += phi[j] * Math.cos(ang);
        im += phi[j] * Math.sin(ang);
      }
      this.ck_re[kI] = re / Nx;
      this.ck_im[kI] = im / Nx;
    }
    this.cosT = new Float64Array(Nx * M);
    this.sinT = new Float64Array(Nx * M);
    for(let j = 0; j < Nx; j++)
      for(let kI = 0; kI < M; kI++){
        const kPos = (this.kfs[kI] + Nx) % Nx;
        const ang = 2 * Math.PI * kPos * j / Nx;
        this.cosT[j*M + kI] = Math.cos(ang);
        this.sinT[j*M + kI] = Math.sin(ang);
      }
  }
  predict(t){
    const { Nx, M, nu } = this;
    const dec = new Float64Array(M);
    for(let kI = 0; kI < M; kI++)
      dec[kI] = Math.exp(-(nu * (2*Math.PI*this.kfs[kI])**2 * t));
    const uT = new Float32Array(Nx);
    for(let j = 0; j < Nx; j++){
      let phi = 0, phix = 0;
      const base = j * M;
      for(let kI = 0; kI < M; kI++){
        const cre = this.ck_re[kI] * dec[kI];
        const cim = this.ck_im[kI] * dec[kI];
        const cos = this.cosT[base + kI], sin = this.sinT[base + kI];
        phi  += cre * cos - cim * sin;
        const d = 2 * Math.PI * this.kfs[kI];
        phix += -cim * d * cos - cre * d * sin;
      }
      uT[j] = -2 * nu * phix / phi;
    }
    return uT;
  }
}

/* ============== RENDERING (dark theme, DPR-aware) ============== */
const fdC = $('fd-canvas'), opC = $('op-canvas');
function sizeCanvases(){
  for(const c of [fdC, opC]){
    const r = c.getBoundingClientRect();
    c.width  = Math.max(2, Math.round(r.width * DPR));
    c.height = Math.max(2, Math.round(r.height * DPR));
  }
}
addEventListener('resize', () => { sizeCanvases(); drawIdle(); }, { passive:true });

function drawCurve(ctx, u, color, ghost, overlay){
  const W = ctx.canvas.width, H = ctx.canvas.height;
  ctx.clearRect(0, 0, W, H);
  // grid
  ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.lineWidth = 1 * DPR;
  for(let i = 0; i <= 4; i++){
    const y = i / 4 * H;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,.14)';
  ctx.beginPath(); ctx.moveTo(0, H/2); ctx.lineTo(W, H/2); ctx.stroke();
  ctx.fillStyle = C.periwinkle;
  ctx.font = `${13 * DPR}px Archivo, Arial, sans-serif`;
  ctx.fillText('+1.5', 5 * DPR, 13 * DPR);
  ctx.fillText('−1.5', 5 * DPR, H - 6 * DPR);

  const plot = (arr, col, lw, alpha, dash) => {
    if(!arr) return;
    ctx.strokeStyle = col; ctx.lineWidth = lw * DPR; ctx.globalAlpha = alpha;
    ctx.setLineDash(dash || []);
    ctx.beginPath();
    const N = arr.length;
    for(let i = 0; i < N; i++){
      const v = Math.max(-1.5, Math.min(1.5, arr[i]));
      const x = i / (N - 1) * W;
      const y = H/2 - v / 1.5 * (H/2 - 10 * DPR);
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.setLineDash([]); ctx.globalAlpha = 1;
  };
  plot(ghost, color, 1.2, .22);
  plot(u, color, 2.2, 1);
  plot(overlay, C.ice, 1.6, .85, [5 * DPR, 4 * DPR]);
}

function drawIdle(){
  const ic = makeIC(state.icType, state.Nx);
  drawCurve(fdC.getContext('2d'), ic, C.halftone);
  drawCurve(opC.getContext('2d'), ic, C.paper);
}

/* ============== THE RACE (both start simultaneously) ============== */
// a frame of the race at most every 1/60 s: on a 240 Hz screen it was over before it could be
// watched (the timings shown count computation only, never this wait)
let lastFrame = 0;
function nextFrame(){
  return new Promise(r => requestAnimationFrame(function tick(now){
    if(now - lastFrame >= 16){ lastFrame = now; r(); } else requestAnimationFrame(tick);
  }));
}

async function runFD(ic){
  const { nu, Nx } = state;
  const ctx = fdC.getContext('2d');
  let uMax = 0;
  for(let i = 0; i < Nx; i++) uMax = Math.max(uMax, Math.abs(ic[i]));
  const dt = getDt(Nx, nu, uMax);
  const totalSteps = Math.ceil(T_FINAL / dt);
  const realDt = T_FINAL / totalSteps;
  const frames = Math.min(70, totalSteps);
  const perFrame = Math.ceil(totalSteps / frames);

  $('fd-status').textContent = 'Running';
  $('fd-status').className = 'badge live';

  let u = new Float32Array(ic), cur = 0, wall = 0;
  while(cur < totalSteps){
    const t0 = performance.now();
    const n = Math.min(perFrame, totalSteps - cur);
    for(let s = 0; s < n; s++){ u = fdStep(u, realDt, nu); cur++; }
    wall += performance.now() - t0;
    drawCurve(ctx, u, C.halftone, ic);
    $('fd-step').textContent = cur;
    $('fd-time').textContent = (cur * realDt).toFixed(3);
    $('fd-wall').textContent = wall.toFixed(1);
    $('fd-prog').style.width = (cur / totalSteps * 100) + '%';
    await nextFrame();
  }
  $('fd-status').textContent = 'Done';
  $('fd-status').className = 'badge done';
  return { u, wall, totalSteps };
}

async function runOp(ic){
  const { nu, K } = state;
  const ctx = opC.getContext('2d');
  $('op-status').textContent = 'Building';
  $('op-status').className = 'badge live';
  await nextFrame();

  const t0 = performance.now();
  const op = new BurgersOperator(ic, nu, K);
  const setupMs = performance.now() - t0;

  let uOp;
  const t1 = performance.now();
  for(let r = 0; r < 20; r++) uOp = op.predict(T_FINAL);
  const evalMs = (performance.now() - t1) / 20;
  const total = setupMs + evalMs;

  // quick visual sweep t: 0 -> T so you see it "solve", done in a blink
  const sweep = 24;
  for(let i = 1; i <= sweep; i++){
    const t = i / sweep * T_FINAL;
    drawCurve(ctx, op.predict(t), C.paper, ic);
    $('op-prog').style.width = (i / sweep * 100) + '%';
    await nextFrame();
  }
  $('op-setup').textContent = setupMs.toFixed(2);
  $('op-eval').textContent  = evalMs.toFixed(2);
  $('op-wall').textContent  = total.toFixed(2);
  $('op-status').textContent = 'Done, waiting';
  $('op-status').className = 'badge done';
  return { uOp, setupMs, evalMs, total };
}

async function race(){
  const ic = makeIC(state.icType, state.Nx);
  ['fd-step','fd-time','fd-wall','op-setup','op-eval','op-wall'].forEach(id => $(id).textContent = '-');
  $('fd-prog').style.width = '0%';
  $('op-prog').style.width = '0%';
  $('v-speedup').textContent = '-';
  $('v-speedup2').textContent = '-';
  $('v-err').textContent = 'Racing.';

  // both start on the same gun
  const [fd, op] = await Promise.all([runFD(ic), runOp(ic)]);
  $('op-status').textContent = 'Done';

  // verification overlay: solver final (dashed ink) on operator canvas
  drawCurve(opC.getContext('2d'), op.uOp, C.paper, ic, fd.u);
  drawCurve(fdC.getContext('2d'), fd.u, C.halftone, ic);

  let err = 0, norm = 0;
  for(let i = 0; i < fd.u.length; i++){
    err += (op.uOp[i] - fd.u[i]) ** 2;
    norm += fd.u[i] ** 2;
  }
  const relErr = norm > 0 ? Math.sqrt(err / norm) * 100 : 0;
  // two different questions, two different answers:
  //   firstSolve - you have an initial condition and want u at one time
  //   perQuery   - the operator already exists and you want another time t
  const firstSolve = fd.wall / op.total;
  const perQuery = fd.wall / op.evalMs;
  // a truncated Cole-Hopf operator can miss a sharp front badly. When it does the
  // timings are still real, but they time a wrong answer, so don't dress them up.
  const diverged = relErr > 10;

  $('v-speedup').className = 'speedup sm' + (diverged ? ' bad' : '');
  $('v-speedup2').className = 'speedup' + (diverged ? ' bad' : '');
  if(diverged){
    $('v-speedup').textContent = '—';
    $('v-speedup2').textContent = '—';
    $('v-err').innerHTML = `<b>The operator diverged.</b> Relative L2 error ${relErr.toFixed(0)}%: ` +
      `${state.K} Fourier modes cannot resolve this front at ν = ${state.nu.toFixed(3)}, so the answer ` +
      `is wrong and a speedup would be meaningless. Raise <b>modes kept K</b>.`;
  } else {
    $('v-speedup').textContent = firstSolve.toFixed(1) + '×';
    $('v-speedup2').textContent = perQuery.toFixed(0) + '×';
    $('v-err').innerHTML = `Relative L2 error <b>${relErr.toFixed(2)}%</b>. The dashed line is the solver's answer, over the operator's.`;
  }
  $('v-note').textContent = `Solver: ${fd.wall.toFixed(0)} ms over ${fd.totalSteps} sequential steps. ` +
    `Operator: ${op.setupMs.toFixed(1)} ms to build, then ${op.evalMs.toFixed(2)} ms to answer at any t`;

  // remember this visitor's measured result; the main page shows it on the demo card
  try{
    if(!diverged){
      const _s = JSON.parse(localStorage.getItem('demoStats') || '{}');
      _s.fno = { speedup: +perQuery.toFixed(1), t: Date.now() };
      localStorage.setItem('demoStats', JSON.stringify(_s));
    }
  }catch(e){}

  state.running = false;
  $('btn-race').disabled = false;
  $('btn-race').textContent = 'Race again';
}

/* ============== UI ============== */
function syncLabels(){
  state.nu = NU_OPTS[+$('nu').value];
  $('nu-val').textContent = state.nu.toFixed(3);
  state.Nx = NX_OPTS[+$('nx').value];
  $('nx-val').textContent = state.Nx;
  state.K = +$('K').value;
  $('K-val').textContent = state.K;
  state.icType = $('ic').value;
}
['nu','nx','K','ic'].forEach(id => $(id).addEventListener('input', () => {
  syncLabels();
  if(!state.running) drawIdle();
}));

$('btn-race').onclick = () => {
  if(state.running) return;
  state.running = true;
  $('btn-race').disabled = true;
  $('btn-race').textContent = 'Racing';
  race().catch(err => {
    console.error(err);
    state.running = false;
    $('btn-race').disabled = false;
    $('btn-race').textContent = 'Race';
    $('v-err').textContent = 'Error: ' + err.message;
  });
};

$('btn-brutal').onclick = () => {
  if(state.running) return;
  $('nu').value = 4;            // ν = 0.05 -> vicious CFL bound
  $('nx').value = 3;            // Nx = 384
  $('K').value = 32;
  syncLabels();
  $('btn-race').click();
};

/* boot */
syncLabels();
sizeCanvases();
drawIdle();
