(function(){
'use strict';

/* ---------- simulation state (Stam, "Real-Time Fluid Dynamics for Games") ---------- */
var N = 120;                       // interior cells per side
var SZ = (N + 2) * (N + 2);
function IX(i, j){ return i + (N + 2) * j; }

var u  = new Float32Array(SZ), v  = new Float32Array(SZ);
var u0 = new Float32Array(SZ), v0 = new Float32Array(SZ);
var dR = new Float32Array(SZ), dG = new Float32Array(SZ), dB = new Float32Array(SZ);
var d0 = new Float32Array(SZ);
var curl = new Float32Array(SZ);

var DT = 0.1;
var DISSIPATION = 0.994;
var VORT_EPS = 2.4;
var vortOn = true, paused = false;

function set_bnd(b, x){
  for(var i = 1; i <= N; i++){
    x[IX(0,     i)] = b === 1 ? -x[IX(1, i)] : x[IX(1, i)];
    x[IX(N + 1, i)] = b === 1 ? -x[IX(N, i)] : x[IX(N, i)];
    x[IX(i,     0)] = b === 2 ? -x[IX(i, 1)] : x[IX(i, 1)];
    x[IX(i, N + 1)] = b === 2 ? -x[IX(i, N)] : x[IX(i, N)];
  }
  x[IX(0, 0)]         = .5 * (x[IX(1, 0)] + x[IX(0, 1)]);
  x[IX(0, N + 1)]     = .5 * (x[IX(1, N + 1)] + x[IX(0, N)]);
  x[IX(N + 1, 0)]     = .5 * (x[IX(N, 0)] + x[IX(N + 1, 1)]);
  x[IX(N + 1, N + 1)] = .5 * (x[IX(N, N + 1)] + x[IX(N + 1, N)]);
}

function lin_solve(b, x, x0, a, c, iter){
  var cr = 1 / c;
  for(var k = 0; k < iter; k++){
    for(var j = 1; j <= N; j++){
      var row = (N + 2) * j;
      for(var i = 1; i <= N; i++){
        var id = i + row;
        x[id] = (x0[id] + a * (x[id - 1] + x[id + 1] + x[id - (N + 2)] + x[id + (N + 2)])) * cr;
      }
    }
    set_bnd(b, x);
  }
}

function advect(b, d, dPrev, uu, vv){
  var dt0 = DT * N;
  for(var j = 1; j <= N; j++){
    for(var i = 1; i <= N; i++){
      var id = IX(i, j);
      var x = i - dt0 * uu[id], y = j - dt0 * vv[id];
      if(x < .5) x = .5; if(x > N + .5) x = N + .5;
      if(y < .5) y = .5; if(y > N + .5) y = N + .5;
      var i0 = x | 0, i1 = i0 + 1, j0 = y | 0, j1 = j0 + 1;
      var s1 = x - i0, s0 = 1 - s1, t1 = y - j0, t0 = 1 - t1;
      d[id] = s0 * (t0 * dPrev[IX(i0, j0)] + t1 * dPrev[IX(i0, j1)])
            + s1 * (t0 * dPrev[IX(i1, j0)] + t1 * dPrev[IX(i1, j1)]);
    }
  }
  set_bnd(b, d);
}

function project(uu, vv, p, div){
  var i, j, id;
  for(j = 1; j <= N; j++) for(i = 1; i <= N; i++){
    id = IX(i, j);
    div[id] = -.5 * (uu[id + 1] - uu[id - 1] + vv[id + (N + 2)] - vv[id - (N + 2)]) / N;
    p[id] = 0;
  }
  set_bnd(0, div); set_bnd(0, p);
  lin_solve(0, p, div, 1, 4, 20);
  for(j = 1; j <= N; j++) for(i = 1; i <= N; i++){
    id = IX(i, j);
    uu[id] -= .5 * N * (p[id + 1] - p[id - 1]);
    vv[id] -= .5 * N * (p[id + (N + 2)] - p[id - (N + 2)]);
  }
  set_bnd(1, uu); set_bnd(2, vv);
}

function vorticityConfinement(){
  var i, j, id;
  for(j = 1; j <= N; j++) for(i = 1; i <= N; i++){
    id = IX(i, j);
    curl[id] = .5 * (v[id + 1] - v[id - 1] - u[id + (N + 2)] + u[id - (N + 2)]);
  }
  for(j = 2; j < N; j++) for(i = 2; i < N; i++){
    id = IX(i, j);
    var dwdx = .5 * (Math.abs(curl[id + 1]) - Math.abs(curl[id - 1]));
    var dwdy = .5 * (Math.abs(curl[id + (N + 2)]) - Math.abs(curl[id - (N + 2)]));
    var len = Math.sqrt(dwdx * dwdx + dwdy * dwdy) + 1e-5;
    dwdx /= len; dwdy /= len;
    u[id] += DT * VORT_EPS * dwdy * curl[id];
    v[id] -= DT * VORT_EPS * dwdx * curl[id];
  }
}

function step(){
  if(vortOn) vorticityConfinement();
  // velocity: project -> advect -> project (zero viscosity, stability from the scheme itself)
  project(u, v, u0, v0);
  u0.set(u); v0.set(v);
  advect(1, u, u0, u0, v0);
  advect(2, v, v0, u0, v0);
  project(u, v, u0, v0);
  // dye: dissipate then advect each channel
  advectDye(dR); advectDye(dG); advectDye(dB);
}
function advectDye(d){
  for(var k = 0; k < SZ; k++) d0[k] = d[k] * DISSIPATION;
  advect(0, d, d0, u, v);
}

/* ---------- injection ---------- */
var hue = Math.random() * 360;
function hsl2rgb(h, s, l){
  h = ((h % 360) + 360) % 360;
  var c = (1 - Math.abs(2 * l - 1)) * s;
  var x = c * (1 - Math.abs((h / 60) % 2 - 1));
  var m = l - c / 2, r = 0, g = 0, b = 0;
  if(h < 60){ r = c; g = x; } else if(h < 120){ r = x; g = c; }
  else if(h < 180){ g = c; b = x; } else if(h < 240){ g = x; b = c; }
  else if(h < 300){ r = x; b = c; } else { r = c; b = x; }
  return [r + m, g + m, b + m];
}

function inject(gx, gy, dx, dy, amount){
  var col = hsl2rgb(hue, .85, .58);
  var rad = 2;
  for(var oj = -rad; oj <= rad; oj++){
    for(var oi = -rad; oi <= rad; oi++){
      var i = Math.round(gx) + oi, j = Math.round(gy) + oj;
      if(i < 1 || i > N || j < 1 || j > N) continue;
      var fall = Math.max(0, 1 - (oi * oi + oj * oj) / (rad * rad + 1));
      var id = IX(i, j);
      u[id] += dx * 14 * fall;
      v[id] += dy * 14 * fall;
      dR[id] = Math.min(1.6, dR[id] + col[0] * amount * fall);
      dG[id] = Math.min(1.6, dG[id] + col[1] * amount * fall);
      dB[id] = Math.min(1.6, dB[id] + col[2] * amount * fall);
    }
  }
}

/* ---------- pointer ---------- */
var canvas = document.getElementById('fluid');
var dragging = false, px = 0, py = 0, lastInteract = -1e9;

function toGrid(e){
  var r = canvas.getBoundingClientRect();
  return [ (e.clientX - r.left) / r.width * N, (e.clientY - r.top) / r.height * N ];
}
canvas.addEventListener('pointerdown', function(e){
  dragging = true;
  var g = toGrid(e); px = g[0]; py = g[1];
  lastInteract = performance.now();
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', function(e){
  if(!dragging) return;
  var g = toGrid(e);
  inject(g[0], g[1], g[0] - px, g[1] - py, .55);
  px = g[0]; py = g[1];
  lastInteract = performance.now();
});
addEventListener('pointerup', function(){ dragging = false; });

/* idle attract mode: a wandering emitter keeps it alive until the user plays */
var autoT = 0;
function autoSwirl(dt){
  autoT += dt;
  var cx = N / 2 + N * .3 * Math.sin(autoT * .7);
  var cy = N / 2 + N * .28 * Math.sin(autoT * 1.13 + 1.4);
  var dx = N * .3 * .7 * Math.cos(autoT * .7) * dt;
  var dy = N * .28 * 1.13 * Math.cos(autoT * 1.13 + 1.4) * dt;
  inject(cx, cy, dx * 2.4, dy * 2.4, .3);
}

/* ---------- controls ---------- */
document.getElementById('btnClear').addEventListener('click', function(){
  u.fill(0); v.fill(0); dR.fill(0); dG.fill(0); dB.fill(0);
});
var btnPause = document.getElementById('btnPause');
btnPause.addEventListener('click', function(){
  paused = !paused;
  btnPause.textContent = paused ? 'Play' : 'Pause';
  btnPause.setAttribute('aria-pressed', String(paused));
  btnPause.classList.toggle('on', paused);
});
var btnVort = document.getElementById('btnVort');
btnVort.addEventListener('click', function(){
  vortOn = !vortOn;
  btnVort.textContent = 'Vorticity: ' + (vortOn ? 'on' : 'off');
  btnVort.setAttribute('aria-pressed', String(vortOn));
  btnVort.classList.toggle('on', vortOn);
});

/* ---------- rendering ---------- */
var off = document.createElement('canvas');
var OW = N * 5, OH = N * 3;
off.width = OW; off.height = OH;
var offCtx = off.getContext('2d');
var img = offCtx.createImageData(OW, OH);
var ctx = canvas.getContext('2d');

function sizeCanvas(){
  var r = canvas.getBoundingClientRect();
  var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width  = Math.max(2, Math.round(r.width * dpr));
  canvas.height = Math.max(2, Math.round(r.height * dpr));
}
sizeCanvas();
addEventListener('resize', sizeCanvas, { passive:true });

// The ink takes the colours of the lab's sunset, from night blue where there is none to pale gold
// where it is thickest.
var RAMP = new Uint8Array(256 * 3);
(function(){
  var stops = [[13,24,48],[52,42,92],[150,62,96],[238,112,82],[255,185,86],[255,240,205]];
  for(var i = 0; i < 256; i++){
    var t = i / 255 * (stops.length - 1), k = Math.min(stops.length - 2, Math.floor(t)), f = t - k;
    for(var c = 0; c < 3; c++) RAMP[i * 3 + c] = stops[k][c] + (stops[k + 1][c] - stops[k][c]) * f;
  }
})();
var raw = new Float32Array(N * N), soft = new Float32Array(N * N);
function render(){
  var i, j, k = 0, x, y;
  for(j = 1; j <= N; j++) for(i = 1; i <= N; i++, k++){
    var id = IX(i, j);
    raw[k] = 1 - Math.exp(-(dR[id] + dG[id] + dB[id]) * 1.15);
  }
  // a small tent filter, one direction and then the other
  for(k = 0; k < N * N; k++){ x = k % N; soft[k] = .5 * raw[k] + .25 * (raw[x ? k - 1 : k] + raw[x < N - 1 ? k + 1 : k]); }
  for(k = 0; k < N * N; k++) raw[k] = .5 * soft[k] + .25 * (soft[k >= N ? k - N : k] + soft[k < N * (N - 1) ? k + N : k]);
  var data = img.data; k = 0;
  for(j = 0; j < OH; j++){
    y = Math.max(0, Math.min(N - 1.001, (j + .5) / OH * N - .5)); var y0 = y | 0, fy = y - y0, row = y0 * N;
    for(i = 0; i < OW; i++, k += 4){
      x = Math.max(0, Math.min(N - 1.001, (i + .5) / OW * N - .5)); var x0 = x | 0, fx = x - x0, p = row + x0;
      var a = Math.round(((raw[p] * (1 - fx) + raw[p + 1] * fx) * (1 - fy) + (raw[p + N] * (1 - fx) + raw[p + N + 1] * fx) * fy) * 255) * 3;
      data[k] = RAMP[a]; data[k + 1] = RAMP[a + 1]; data[k + 2] = RAMP[a + 2]; data[k + 3] = 255;
    }
  }
  offCtx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(off, 0, 0, canvas.width, canvas.height);
}

/* ---------- main loop ---------- */
var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
var fpsEl = document.getElementById('fps'), frames = 0, fpsT = performance.now();
var last = performance.now();
// the solver steps at 60 Hz whatever the screen's rate: stepped once per frame, it ran (and its
// ink faded) four times too fast on a 240 Hz screen
var STEP = 1 / 60, acc = 0;

function loop(now){
  requestAnimationFrame(loop);
  var dt = Math.min((now - last) / 1000, .05);
  last = now;
  if(document.hidden) return;
  if(!paused){
    hue += 28 * dt;
    if(!reduced && now - lastInteract > 2500) autoSwirl(dt);
    acc = Math.min(acc + dt, 3 * STEP);
    while(acc >= STEP){ step(); acc -= STEP; }
  }
  render();
  frames++;
  if(now - fpsT > 1000){
    fpsEl.textContent = frames + ' frames per second';
    // remember this visitor's best frame rate; the main page shows it on the demo card
    if(frames >= 10){
      try{
        var _s = JSON.parse(localStorage.getItem('demoStats') || '{}');
        if(!_s.fluid || frames > _s.fluid.fps){
          _s.fluid = { fps: frames, t: Date.now() };
          localStorage.setItem('demoStats', JSON.stringify(_s));
        }
      }catch(e){}
    }
    frames = 0; fpsT = now;
  }
}
requestAnimationFrame(loop);

/* seed a first splash so the canvas is never empty */
for(var jet=0;jet<46;jet++){
  var angle = jet * .126;
  var rad = .06 + .003 * jet;
  for(var side of [-1,1]){
    inject(N*(.5+side*(.179+rad*Math.cos(angle))),N*(.43+rad*Math.sin(angle)),
      -side*.38*Math.sin(angle), .34*Math.cos(angle), .31);
  }
}

})();
