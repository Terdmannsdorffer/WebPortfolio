import { solutionViewer } from './surface';
import * as tf from '@tensorflow/tfjs';
import { color } from '../../lib/colors';

'use strict';

/* ============ PINN for 1D viscous Burgers ============ */
const VISC_OPTS = [
  {label:'1.0/π',  value: 1.0/Math.PI},
  {label:'0.01/π', value: 0.01/Math.PI},
  {label:'0.005/π',value: 0.005/Math.PI},
  {label:'0.002/π',value: 0.002/Math.PI},
  {label:'0.001/π',value: 0.001/Math.PI},
];
const LR_OPTS  = [1e-4, 5e-4, 1e-3, 3e-3, 1e-2];
const LAM_OPTS = [0.01, 0.1, 0.5, 1.0, 2.0, 5.0, 10.0];

const PRESET_DEFS = {
  quick: { visc:0, width:32, depth:4, lr:3, nf:1500, lam:3 },   // smooth ν=1/π converges fast
  shock: { visc:2, width:48, depth:4, lr:2, nf:2500, lam:3 },   // ν=0.005/π, sharp front
  tiny:  { visc:1, width:8,  depth:2, lr:2, nf:1000, lam:3 },   // visible underfitting
};

const state = {
  visc: 0.01/Math.PI, width: 32, depth: 4, lr: 1e-3, nF: 2000, lambda: 1.0,
  vars: [], optimizer: null, iter: 0, training: false, history: [],
  stepMsEma: 20,
};

function $(id){ return document.getElementById(id); }

let generation = 0, run = 0, draw = 0;
let ready = false;
/* ---------- model ---------- */
function buildModel(width, depth){
  disposeVars();
  const vars = [];
  const sizes = [2];
  for(let i = 0; i < depth; i++) sizes.push(width);
  sizes.push(1);
  for(let i = 0; i < sizes.length - 1; i++){
    const limit = Math.sqrt(6 / (sizes[i] + sizes[i+1]));
    vars.push(tf.tidy(() => ({
      W: tf.variable(tf.randomUniform([sizes[i], sizes[i+1]], -limit, limit), true, 'W'+i),
      b: tf.variable(tf.zeros([sizes[i+1]]), true, 'b'+i),
    })));
  }
  state.vars = vars;
  state.optimizer = tf.train.adam(state.lr);
  state.iter = 0;
  state.history = [];
  lastGrid = null;
  $('loss-sub').textContent = 'Total (solid), PDE (dashed), boundary and start (dotted)';
  updateStats(); drawLoss();
  void drawSolution();
}
function disposeVars(){
  generation++;run++;
  state.optimizer?.dispose();state.optimizer = null;
  for(const {W, b} of state.vars){ W.dispose(); b.dispose(); }
  state.vars = [];
}
function forward(tx){
  let h = tx;
  const L = state.vars.length;
  for(let i = 0; i < L; i++){
    const {W, b} = state.vars[i];
    h = tf.add(tf.matMul(h, W), b);
    if(i < L - 1) h = tf.tanh(h);
  }
  return h;
}
function uOfTX(t, x){ return forward(tf.concat([t, x], 1)); }

/* ---------- training step ---------- */
function trainStep(){
  const nu = state.visc, lam = state.lambda, nF = state.nF;
  const FD_EPS = 1e-3;
  let pdeS = 0, bcS = 0, totS = 0;

  state.optimizer.minimize(() => tf.tidy(() => {
    const tF = tf.randomUniform([nF, 1], 0, 1);
    const xF = tf.randomUniform([nF, 1], -1, 1);

    const u_t = tf.grad(tIn => uOfTX(tIn, xF).sum())(tF);
    const u_x = tf.grad(xIn => uOfTX(tF, xIn).sum())(xF);
    // u_xx via central difference of autodiff u_x (tfjs can't nest tf.grad)
    const u_x_p = tf.grad(xIn => uOfTX(tF, xIn).sum())(xF.add(FD_EPS));
    const u_x_m = tf.grad(xIn => uOfTX(tF, xIn).sum())(xF.sub(FD_EPS));
    const u_xx = tf.div(tf.sub(u_x_p, u_x_m), 2 * FD_EPS);

    const u = uOfTX(tF, xF);
    const r = tf.add(tf.add(u_t, tf.mul(u, u_x)), tf.mul(-nu, u_xx));
    const pdeLoss = tf.mean(tf.square(r));

    const xI = tf.randomUniform([200, 1], -1, 1);
    const icLoss = tf.mean(tf.square(tf.add(uOfTX(tf.zeros([200, 1]), xI), tf.sin(tf.mul(xI, Math.PI)))));

    const tB = tf.randomUniform([200, 1], 0, 1);
    const xB = tf.concat([tf.fill([100, 1], -1), tf.fill([100, 1], 1)], 0);
    const bcLoss = tf.mean(tf.square(uOfTX(tB, xB)));

    const bcTotal = tf.add(icLoss, bcLoss);
    const total = tf.add(tf.mul(lam, pdeLoss), bcTotal);

    pdeS = pdeLoss.dataSync()[0];
    bcS = bcTotal.dataSync()[0];
    totS = total.dataSync()[0];
    return total;
  }), false, state.vars.flatMap(({W, b}) => [W, b]));

  state.iter++;
  state.history.push({ iter: state.iter, total: totS, pde: pdeS, bc: bcS });
  if(state.history.length > 2000) state.history.shift();
}

/* ---------- canvases (DPR-aware, responsive) ---------- */
const DPR = Math.min(window.devicePixelRatio || 1, 1.75);
const solC = $('sol-canvas'), sliceC = $('slice-canvas'), lossC = $('loss-canvas');
let lastGrid = null;                      // cached solution grid for redraws
const GW = 100, GH = 80;
const showSurface = solutionViewer(GW, GH);

function sizeCanvases(){
  for(const c of [solC, sliceC, lossC]){
    const r = c.getBoundingClientRect();
    c.width  = Math.max(2, Math.round(r.width * DPR));
    c.height = Math.max(2, Math.round(r.height * DPR));
  }
  if(lastGrid){ paintSolution(lastGrid); paintSlices(lastGrid); }
  drawLoss();
}
addEventListener('resize', sizeCanvases, { passive:true });

/* Teal through parchment to vermilion, v in [-1, 1] */
function cmap(v){
  v = Math.max(-1, Math.min(1, v));
  const s = [[-1,33,184,191],[0,250,240,206],[1,234,101,62]];
  for(let i = 0; i < s.length - 1; i++){
    if(v <= s[i+1][0]){
      const t = (v - s[i][0]) / (s[i+1][0] - s[i][0]);
      return [s[i][1]+t*(s[i+1][1]-s[i][1]) | 0, s[i][2]+t*(s[i+1][2]-s[i][2]) | 0, s[i][3]+t*(s[i+1][3]-s[i][3]) | 0];
    }
  }
  return [11, 27, 79];
}

const off = document.createElement('canvas');
off.width = GW; off.height = GH;
const offCtx = off.getContext('2d');

function paintSolution(arr){
  const ctx = solC.getContext('2d');
  const img = offCtx.createImageData(GW, GH);
  for(let i = 0; i < GW * GH; i++){
    const [r, g, b] = cmap(arr[i]);
    img.data[i*4] = r; img.data[i*4+1] = g; img.data[i*4+2] = b; img.data[i*4+3] = 255;
  }
  offCtx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.clearRect(0, 0, solC.width, solC.height);
  ctx.drawImage(off, 0, 0, solC.width, solC.height);
}

function paintSlices(arr){
  const ctx = sliceC.getContext('2d');
  const W = sliceC.width, H = sliceC.height;
  ctx.clearRect(0, 0, W, H);
  // axes
  ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = 1 * DPR;
  ctx.beginPath(); ctx.moveTo(0, H/2); ctx.lineTo(W, H/2); ctx.stroke();
  const tSlices = [0, .25, .5, .75, 1];
  const a = { r:201, g:209, b:237 }, b2 = { r:255, g:255, b:255 };   // Halftone -> white
  tSlices.forEach((tv, si) => {
    const row = Math.min(GH - 1, Math.round(tv * (GH - 1)));
    const k = si / (tSlices.length - 1);
    ctx.strokeStyle = `rgb(${a.r+(b2.r-a.r)*k|0},${a.g+(b2.g-a.g)*k|0},${a.b+(b2.b-a.b)*k|0})`;
    ctx.lineWidth = (si === 0 ? 1.2 : 1.8) * DPR;
    ctx.globalAlpha = si === 0 ? .55 : 1;
    ctx.beginPath();
    for(let i = 0; i < GW; i++){
      const v = Math.max(-1.2, Math.min(1.2, arr[row * GW + i]));
      const x = i / (GW - 1) * W;
      const y = H/2 - (v / 1.2) * (H/2 - 8 * DPR);
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
  });
  ctx.globalAlpha = 1;
  ctx.fillStyle = color.periwinkle;
  ctx.font = `${13 * DPR}px Archivo, Arial, sans-serif`;
  ctx.fillText('x = -1', 6 * DPR, H - 6 * DPR);
  ctx.fillText('x = +1', W - 42 * DPR, H - 6 * DPR);
}

async function drawSolution(){
  if(!state.vars.length) return;
  const epoch=generation, sequence=++draw;
  const u = tf.tidy(() => {
    const tArr = new Float32Array(GW * GH), xArr = new Float32Array(GW * GH);
    for(let j = 0; j < GH; j++)
      for(let i = 0; i < GW; i++){
        tArr[j*GW+i] = j / (GH - 1);
        xArr[j*GW+i] = -1 + 2 * i / (GW - 1);
      }
    return uOfTX(tf.tensor(tArr, [GW*GH, 1]), tf.tensor(xArr, [GW*GH, 1]));
  });
  const arr = await u.data();
  u.dispose();
  if(epoch!==generation || sequence!==draw)return;
  showSurface(arr as Float32Array);
  lastGrid = arr;
  paintSolution(arr);
  paintSlices(arr);
}

function drawLoss(){
  const ctx = lossC.getContext('2d');
  const W = lossC.width, H = lossC.height;
  ctx.clearRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.lineWidth = 1 * DPR;
  for(let i = 0; i <= 4; i++){
    const y = i / 4 * H;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
  const data = state.history;
  if(data.length < 2) return;

  const series = ['total', 'pde', 'bc'];
  const colors = { total: color.paper, pde: '#ffae5a', bc: '#6ce7d8' };
  // told apart by pattern too, not only by colour: total solid, PDE dashed, boundary dotted
  const dashes = { total:[], pde:[7 * DPR, 4 * DPR], bc:[1.5 * DPR, 4 * DPR] };
  let ymin = Infinity, ymax = -Infinity;
  for(const d of data) for(const k of series){
    if(d[k] > 0 && isFinite(d[k])){
      const lv = Math.log10(d[k]);
      ymin = Math.min(ymin, lv); ymax = Math.max(ymax, lv);
    }
  }
  if(!isFinite(ymin)) return;
  if(ymax - ymin < .5){ ymax += .25; ymin -= .25; }
  ymax += .1; ymin -= .1;

  const padL = 40 * DPR, padT = 6 * DPR, padB = 8 * DPR;
  const plotW = W - padL - 6 * DPR, plotH = H - padT - padB;
  const x0 = data[0].iter, xr = Math.max(1, data[data.length-1].iter - x0);

  ctx.fillStyle = color.periwinkle;
  ctx.font = `${12 * DPR}px Archivo, Arial, sans-serif`;
  for(let i = 0; i <= 4; i++){
    const ly = ymax - i/4 * (ymax - ymin);
    ctx.fillText('1e' + ly.toFixed(1), 2 * DPR, padT + i/4 * plotH + 3 * DPR);
  }
  for(const k of series){
    ctx.strokeStyle = colors[k];
    ctx.setLineDash(dashes[k]);
    ctx.lineCap = 'round';
    ctx.lineWidth = (k === 'total' ? 2.2 : 1.8) * DPR;
    ctx.beginPath();
    let started = false;
    for(const d of data){
      if(!(d[k] > 0) || !isFinite(d[k])) continue;
      const px = padL + (d.iter - x0) / xr * plotW;
      const py = padT + (1 - (Math.log10(d[k]) - ymin) / (ymax - ymin)) * plotH;
      started ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      started = true;
    }
    ctx.stroke();
  }
  ctx.setLineDash([]);
  const last = data[data.length-1];
  $('loss-sub').textContent =
    `Total ${last.total.toExponential(1)} (solid), PDE ${last.pde.toExponential(1)} (dashed), boundary and start ${last.bc.toExponential(1)} (dotted)`;
}

function updateStats(){
  $('stat-iter').textContent = state.iter;
  const h = state.history;
  const last = h[h.length-1];
  $('stat-loss').textContent = last ? last.total.toExponential(1) : '-';
  $('stat-pde').textContent  = last ? last.pde.toExponential(1)  : '-';
  $('stat-bc').textContent   = last ? last.bc.toExponential(1)   : '-';
  // after a real training run, remember the best result; the main page shows it on the demo card
  if (last && state.iter >= 150){
    try{
      const _s = JSON.parse(localStorage.getItem('demoStats') || '{}');
      if (!_s.pinn || last.total < _s.pinn.loss) {
        _s.pinn = { loss: last.total, iter: state.iter, t: Date.now() };
        localStorage.setItem('demoStats', JSON.stringify(_s));
      }
    }catch(e){}
  }
}

/* ---------- UI ---------- */
function syncLabels(){
  state.visc = VISC_OPTS[+$('visc').value].value;
  $('visc-val').textContent = VISC_OPTS[+$('visc').value].label;
  state.width = +$('width').value;  $('width-val').textContent = state.width;
  state.depth = +$('depth').value;  $('depth-val').textContent = state.depth;
  state.lr = LR_OPTS[+$('lr').value];
  $('lr-val').textContent = state.lr.toExponential(0).replace('+','');
  state.nF = +$('nf').value;        $('nf-val').textContent = state.nF;
  state.lambda = LAM_OPTS[+$('lam').value];
  $('lam-val').textContent = state.lambda.toString();
}
['visc','width','depth','lr','nf','lam'].forEach(id => {
  $(id).addEventListener('input', () => {
    syncLabels();
    document.querySelectorAll('.preset').forEach(btn=>btn.setAttribute('aria-pressed','false'));
    if(id==='lr' && state.optimizer){
      state.optimizer.dispose();
      state.optimizer=tf.train.adam(state.lr);
    }
    if(id==='depth'||id==='width'){
      stopTraining();
      setStatus('Architecture changed. Train will build a fresh network.');
    }
  });
});

function setStatus(text, cls){
  const el = $('status');
  el.classList.remove('training','error');
  if(cls) el.classList.add(cls);
  $('status-text').textContent = text;
}

function startTraining(){
  if(!ready)return;
  if(!state.vars.length||state.vars[0].W.shape[1]!==state.width||state.vars.length!==state.depth+1)buildModel(state.width,state.depth);
  state.training = true;
  $('btn-train').textContent = 'Pause';
  setStatus('Training on ' + (tf.getBackend()==='webgl'?'WebGL':'CPU') + '.', 'training');
  void runTrainLoop(++run);
}
function stopTraining(){
  run++;
  state.training = false;
  $('btn-train').textContent = 'Train';
  if(state.vars.length)void drawSolution();
  setStatus('Paused at iteration ' + state.iter + '.');
}

$('btn-train').addEventListener('click', () => state.training ? stopTraining() : startTraining());

$('btn-reset').addEventListener('click', () => {
  state.training = false;
  $('btn-train').textContent = 'Train';
  buildModel(state.width, state.depth);
  setStatus('Reset with fresh weights. Press Train to start.');
});

$('btn-rebuild').addEventListener('click', () => {
  state.training = false;
  $('btn-train').textContent = 'Train';
  buildModel(state.width, state.depth);
  setStatus('Rebuilt as a ' + state.depth + ' × ' + state.width + ' MLP. Press Train.');
});

document.querySelectorAll('.preset').forEach(btn => {
  btn.addEventListener('click', () => {
    if(!ready)return;
    document.querySelectorAll('.preset').forEach(other=>other.setAttribute('aria-pressed',String(other===btn)));
    const p = PRESET_DEFS[btn.dataset.preset];
    $('visc').value = p.visc; $('width').value = p.width; $('depth').value = p.depth;
    $('lr').value = p.lr; $('nf').value = p.nf; $('lam').value = p.lam;
    syncLabels();
    state.training = false;
    buildModel(state.width, state.depth);
    startTraining();
  });
});

/* ---------- training loop with adaptive steps/frame ---------- */
async function runTrainLoop(token: number){
  let lastDraw = 0;
  while(state.training && run===token){
    try{
      // adapt how many steps run per frame: target ~26ms of compute
      const spf = Math.max(1, Math.min(5, Math.floor(26 / state.stepMsEma)));
      const t0 = performance.now();
      for(let i = 0; i < spf && state.training; i++) trainStep();
      const msPer = (performance.now() - t0) / spf;
      state.stepMsEma = state.stepMsEma * .9 + msPer * .1;
    } catch(e){
      console.error(e);
      setStatus('Error: ' + e.message, 'error');
      state.training = false;
      $('btn-train').textContent = 'Train';
      return;
    }
    updateStats();
    drawLoss();
    const now = performance.now();
    if(now - lastDraw > 280){
      await drawSolution();
      lastDraw = now;
    }
    await tf.nextFrame();
  }
}

/* ---------- boot ---------- */
async function boot(){
  if(matchMedia('(max-width: 880px)').matches) document.querySelector<HTMLDetailsElement>('.parameters')!.open=false;
  syncLabels();
  sizeCanvases();
  await tf.ready();
  try{ if(!await tf.setBackend('webgl'))await tf.setBackend('cpu'); } catch(e){ await tf.setBackend('cpu'); }
  ready=true;
  document.querySelectorAll<HTMLButtonElement>('.presets button,.btns button').forEach(b=>b.disabled=false);
  buildModel(state.width, state.depth);
  updateStats(); drawLoss();
  setStatus('Ready on ' + (tf.getBackend()==='webgl'?'WebGL':'CPU') + '. Choose a preset to train, or set your own parameters.');
}
document.querySelectorAll<HTMLButtonElement>('.presets button,.btns button').forEach(b=>b.disabled=true);
boot().catch(error=>setStatus('The trainer could not start. '+error.message,'error'));
