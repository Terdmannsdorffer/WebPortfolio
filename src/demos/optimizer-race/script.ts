import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const D = 3;                 // domain: x,y ∈ [-D, D]
const STEPS_PER_FRAME = 2;
const MAX_TRAIL = 4000;

/* ---------- loss landscapes (analytic gradients) ---------- */
const FUNCS = {
  bumps: {
    label: 'L(x,y) = 0.15(x²+y²) + 0.7·sin(1.5x)·cos(1.5y)',
    f : (x, y) => .15 * (x*x + y*y) + .7 * Math.sin(1.5*x) * Math.cos(1.5*y),
    gx: (x, y) => .3 * x + 1.05 * Math.cos(1.5*x) * Math.cos(1.5*y),
    gy: (x, y) => .3 * y - 1.05 * Math.sin(1.5*x) * Math.sin(1.5*y),
    start: [2.4, -2.3],
  },
  ravine: {
    label: 'L(x,y) = 0.05[(1−x)² + 8(y − x²/2)²]   (Rosenbrock-style)',
    f : (x, y) => .05 * ((1-x)*(1-x) + 8 * Math.pow(y - x*x/2, 2)),
    gx: (x, y) => .05 * (-2 * (1-x) - 16 * (y - x*x/2) * x),
    gy: (x, y) => .05 * 16 * (y - x*x/2),
    start: [-2.2, 2.5],
  },
  saddle: {
    label: 'L(x,y) = 0.2x² − 0.2y² + 0.012y⁴ + 0.005x⁴',
    f : (x, y) => .2*x*x - .2*y*y + .012 * y*y*y*y + .005 * x*x*x*x,
    gx: (x, y) => .4*x + .02 * x*x*x,
    gy: (x, y) => -.4*y + .048 * y*y*y,
    start: [.12, .07],          // near the saddle point: who escapes first?
  },
};
let fnKey = 'bumps';
let FN = FUNCS[fnKey];
let hScale = 1, hMid = 0;        // vertical normalization, recomputed per landscape
const H = (x, y) => (FN.f(x, y) - hMid) * hScale;

/* ---------- optimizers ---------- */
function makeOptimizers(){
  return [
    { label:'SGD', css:'#FFFFFF', hex:0xffffff,
      reset(){}, st:{},
      step(p, g, lr){ p[0] -= lr * g[0]; p[1] -= lr * g[1]; } },
    { label:'Momentum', css:'#0B1B4F', hex:0x0b1b4f,
      st:{ vx:0, vy:0 },
      reset(){ this.st.vx = 0; this.st.vy = 0; },
      step(p, g, lr){
        const s = this.st;
        s.vx = .92 * s.vx - lr * g[0];
        s.vy = .92 * s.vy - lr * g[1];
        p[0] += s.vx; p[1] += s.vy;
      } },
    { label:'RMSProp', css:'#C9D1ED', hex:0xc9d1ed,
      st:{ sx:0, sy:0 },
      reset(){ this.st.sx = 0; this.st.sy = 0; },
      step(p, g, lr){
        const s = this.st;
        s.sx = .96 * s.sx + .04 * g[0]*g[0];
        s.sy = .96 * s.sy + .04 * g[1]*g[1];
        p[0] -= lr * .6 * g[0] / (Math.sqrt(s.sx) + 1e-8);
        p[1] -= lr * .6 * g[1] / (Math.sqrt(s.sy) + 1e-8);
      } },
    { label:'Adam', css:'#CBD6FF', hex:0xcbd6ff,
      st:{ mx:0, my:0, vx:0, vy:0, t:0 },
      reset(){ const s = this.st; s.mx = s.my = s.vx = s.vy = s.t = 0; },
      step(p, g, lr){
        const s = this.st, b1 = .9, b2 = .999;
        s.t++;
        s.mx = b1 * s.mx + (1-b1) * g[0];   s.my = b1 * s.my + (1-b1) * g[1];
        s.vx = b2 * s.vx + (1-b2) * g[0]*g[0]; s.vy = b2 * s.vy + (1-b2) * g[1]*g[1];
        const c1 = 1 - Math.pow(b1, s.t), c2 = 1 - Math.pow(b2, s.t);
        p[0] -= lr * .8 * (s.mx/c1) / (Math.sqrt(s.vx/c2) + 1e-8);
        p[1] -= lr * .8 * (s.my/c1) / (Math.sqrt(s.vy/c2) + 1e-8);
      } },
  ];
}
const optimizers = makeOptimizers();

/* ---------- three.js scene ---------- */
const canvas = document.getElementById('race');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias:true, alpha:true });
} catch (e) {
  // no WebGL: say so where the surface would be, and point to the version that needs none
  const note = document.createElement('p');
  note.className = 'no-gl';
  note.innerHTML = "This demo draws its loss surface with WebGL, which is turned off in this browser. " +
    "<a href='/#demos'>The home page runs the same race in 2D</a>.";
  canvas.replaceWith(note);
  throw new Error('Optimizer Race: WebGL unavailable, showing the note instead');
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 1, .1, 100);
camera.position.set(5.2, 4.6, 6.2);

scene.add(new THREE.HemisphereLight(0xffffff, 0x14141a, .9));
const d1 = new THREE.DirectionalLight(0xffffff, 1.7); d1.position.set(4, 7, 6); scene.add(d1);
const d2 = new THREE.DirectionalLight(0x9aa4ff, .6);  d2.position.set(-5, -2, -4); scene.add(d2);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = .07;
controls.maxPolarAngle = Math.PI * .49;
controls.minDistance = 3; controls.maxDistance = 16;
controls.autoRotate = true;
controls.autoRotateSpeed = .8;
controls.addEventListener('start', () => { controls.autoRotate = false; });

const SEG = 110;
const geo = new THREE.PlaneGeometry(2*D, 2*D, SEG, SEG);
geo.rotateX(-Math.PI / 2);
geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3));
const surface = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors:true, flatShading:true, roughness:.6 }));
scene.add(surface);
const wire = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ wireframe:true, color:0xffffff, transparent:true, opacity:.06 }));
wire.position.y = .002;
scene.add(wire);

const LO = new THREE.Color(0x2b2f6e), MID = new THREE.Color(0x8d8d97), HI = new THREE.Color(0xffffff);
function rebuildSurface(){
  const p = geo.attributes.position, col = geo.attributes.color, n = p.count;
  let mn = 1e9, mx = -1e9;
  const hs = new Float32Array(n);
  for(let i = 0; i < n; i++){
    hs[i] = FN.f(p.getX(i), p.getZ(i));
    mn = Math.min(mn, hs[i]); mx = Math.max(mx, hs[i]);
  }
  hMid = (mn + mx) / 2;
  hScale = 2.6 / Math.max(1e-6, mx - mn);
  const tmp = new THREE.Color();
  for(let i = 0; i < n; i++){
    p.setY(i, (hs[i] - hMid) * hScale);
    const k = (hs[i] - mn) / Math.max(1e-6, mx - mn);
    if(k < .5) tmp.lerpColors(LO, MID, k * 2);
    else       tmp.lerpColors(MID, HI, (k - .5) * 2);
    col.setXYZ(i, tmp.r, tmp.g, tmp.b);
  }
  p.needsUpdate = col.needsUpdate = true;
  geo.computeVertexNormals();
  document.getElementById('formula').textContent = FN.label;
}

/* start marker */
const marker = new THREE.Mesh(
  new THREE.TorusGeometry(.18, .035, 10, 28),
  new THREE.MeshStandardMaterial({ color:0xf1efe9, roughness:.4 })
);
marker.rotation.x = Math.PI / 2;
scene.add(marker);

/* ---------- racers ---------- */
const legend = document.getElementById('legend');
const racers = optimizers.map(opt => {
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(.11, 18, 14),
    new THREE.MeshStandardMaterial({ color:opt.hex, roughness:.3 })
  );
  scene.add(ball);
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_TRAIL * 3), 3));
  trailGeo.setDrawRange(0, 0);
  const trail = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({ color:opt.hex, transparent:true, opacity:.8 }));
  trail.frustumCulled = false;
  scene.add(trail);

  const el = document.createElement('div');
  el.className = 'opt';
  el.innerHTML = '<span class="dot" style="background:' + opt.css + '"></span>' + opt.label +
                 ' <span class="loss">L=-</span>';
  legend.appendChild(el);

  return { opt, ball, trail, trailGeo, p:[0,0], steps:0, count:0, lossEl:el.querySelector('.loss') };
});

let start = [...FN.start];
function resetRace(){
  racers.forEach((r, i) => {
    r.p[0] = start[0] + (i - 1.5) * .015;     // hair's offset so balls don't fuse
    r.p[1] = start[1] + (i - 1.5) * .015;
    r.steps = 0; r.count = 0;
    r.trailGeo.setDrawRange(0, 0);
    r.opt.reset();
  });
  marker.position.set(start[0], H(start[0], start[1]) + .06, start[1]);
}

/* ---------- interaction ---------- */
const lrInput = document.getElementById('lr'), lrVal = document.getElementById('lrVal');
lrInput.addEventListener('input', () => { lrVal.textContent = (+lrInput.value).toFixed(3); });

document.getElementById('restart').addEventListener('click', resetRace);
document.querySelectorAll('.btn.fn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.btn.fn').forEach(b => b.classList.remove('on'));
    btn.classList.add('on');
    fnKey = btn.dataset.fn;
    FN = FUNCS[fnKey];
    rebuildSurface();
    start = [...FN.start];
    resetRace();
  });
});

/* click (not drag) on the surface = new start point */
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
let downX = 0, downY = 0;
canvas.addEventListener('pointerdown', e => { downX = e.clientX; downY = e.clientY; });
canvas.addEventListener('pointerup', e => {
  if(Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;   // was a drag
  const r = canvas.getBoundingClientRect();
  ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObject(surface)[0];
  if(!hit) return;
  start = [
    Math.max(-D, Math.min(D, hit.point.x)),
    Math.max(-D, Math.min(D, hit.point.z)),
  ];
  resetRace();
});

/* ---------- loop ---------- */
function resize(){
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if(!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
resize();
new ResizeObserver(resize).observe(canvas);

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const g = [0, 0];

function frame(){
  requestAnimationFrame(frame);
  if(document.hidden) return;
  const lr = +lrInput.value;

  if(!reduced || racers[0].steps === 0){
    for(const r of racers){
      for(let s = 0; s < STEPS_PER_FRAME; s++){
        g[0] = FN.gx(r.p[0], r.p[1]);
        g[1] = FN.gy(r.p[0], r.p[1]);
        if(Math.hypot(g[0], g[1]) < 1e-4) break;          // converged
        r.opt.step(r.p, g, lr);
        r.p[0] = Math.max(-D, Math.min(D, r.p[0]));
        r.p[1] = Math.max(-D, Math.min(D, r.p[1]));
        r.steps++;
      }
      const y = H(r.p[0], r.p[1]);
      r.ball.position.set(r.p[0], y + .12, r.p[1]);
      // when the buffer fills, halve the resolution and carry on: the trail loses
      // detail far behind but never stops following the ball
      if(r.count >= MAX_TRAIL){
        const tp = r.trailGeo.attributes.position.array;
        for(let k = 0; k < (MAX_TRAIL >> 1); k++){
          tp[k*3] = tp[k*6]; tp[k*3+1] = tp[k*6+1]; tp[k*3+2] = tp[k*6+2];
        }
        r.count = MAX_TRAIL >> 1;
      }
      r.trailGeo.attributes.position.setXYZ(r.count, r.p[0], y + .07, r.p[1]);
      r.count++;
      r.trailGeo.setDrawRange(0, r.count);
      r.trailGeo.attributes.position.needsUpdate = true;
      r.lossEl.textContent = 'L=' + FN.f(r.p[0], r.p[1]).toFixed(3) + ', ' + r.steps + ' steps';
    }
  }

  controls.update();
  renderer.render(scene, camera);
}

rebuildSurface();
resetRace();
frame();
