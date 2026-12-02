/* The live heart: the Rodero et al. 2021 average heart as halftone dots, three.js
   WebGPURenderer (WebGL 2 when WebGPU is missing), every material in TSL.

   Dots are PointsNodeMaterial on an instanced Sprite (camera-facing quads; a Points object
   is limited to 1px points on WebGPU). Their radius follows N.L like the posters, their colour
   follows where they are on screen (Halftone on the plate and the band, Plate blue on Mist),
   and the beat is a kinematic model in the vertex stage: the atria first, then the ventricles
   twist, the base descends toward the apex and the wall thickens inward. A depth-only pass of
   a decimated surface, deformed by the same function, hides the dots behind.

   Interactions (the hit area is a DOM slider in the hero plate):
     click or tap      +10 bpm, relaxing back to 60
     drag / long-press squeeze; the dots spring back
     over 180 bpm      fibrillation until "Defibrillate"
     keyboard          + or - change the rate, Enter squeezes */
import * as THREE from 'three/webgpu';
import {
  Fn, uniform, vec2, vec3, vec4, float, instancedBufferAttribute, positionLocal, normalLocal, uv, screenUV,
  normalize, dot, max, min, clamp, smoothstep, mix, length, hash, instanceIndex, select, cos, sin, cross,
  abs, fract, floor, modelViewMatrix, positionView, step,
} from 'three/tsl';
import { decodeOccluder, decodeSurface, fetchBytes, type Dots, type Manifest } from './points';

const RADII_MM = [1.387, 0.844, 0.533];          // Poisson radii of the three nested levels
const LOG = (...a: unknown[]) => { if (import.meta.env.DEV) console.debug('[heart]', ...a); };

export interface HeartHost {
  stage: HTMLElement;
  canvas: HTMLCanvasElement;
  poster: HTMLImageElement;                        // the hero poster: its box is the projection the poster was baked with
  probe: HTMLElement;                              // follows the plate's shape (see lib/stage-plan.ts)
  hit: HTMLElement;
  readout: HTMLElement;
  defib: HTMLButtonElement;
  pause: HTMLButtonElement;
  name: HTMLElement;
  phone: boolean;
}

export async function startHeart(host: HeartHost) {
  const { canvas } = host;
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: true, alpha: true });
  await renderer.init();
  renderer.setClearColor(0x000000, 0);
  // a 1x screen renders at 1.5x: dots 3px across come out square otherwise (the governor drops
  // back to 1x if the frame time can't afford it)
  let dpr = Math.min(Math.max(devicePixelRatio || 1, 1.5), 1.75);
  renderer.setPixelRatio(dpr);
  LOG('backend', (renderer.backend as any).isWebGPUBackend ? 'WebGPU' : 'WebGL 2');

  const [manifest, cams] = await Promise.all([
    fetch('/data/heart/manifest.json').then((r) => r.json()) as Promise<Manifest>,
    fetch('/data/camera.json').then((r) => r.json()),
  ]);
  const mmpu = manifest.frame.mmPerUnit;
  const A = manifest.anatomy;
  const regions = manifest.surface.label.regions;
  const levels = manifest.surface.levels;
  // detail follows the heart's size on screen: the 200k level only where the plate is tall enough
  // for it to add shape rather than turn the halftone into a fine stipple
  const plateH = host.poster.getBoundingClientRect().height;
  const maxLevel = host.phone ? 1 : plateH >= 880 ? 2 : 1;
  const capacity = levels.slice(0, maxLevel + 1).reduce((a, l) => a + l.count, 0);

  // ---------------------------------------------------------------- data
  const dots: Dots = { pos: new Float32Array(capacity * 3), nrm: new Float32Array(capacity * 3), kind: new Float32Array(capacity * 2), count: 0 };
  const posAttr = new THREE.InstancedBufferAttribute(dots.pos, 3);
  const nrmAttr = new THREE.InstancedBufferAttribute(dots.nrm, 3);
  const kindAttr = new THREE.InstancedBufferAttribute(dots.kind, 2);
  let level = -1, loading = false;
  let onLevel: () => void = () => {};
  async function loadLevel(k: number) {
    const lv = levels[k];
    const raw = await fetchBytes(lv.file);
    decodeSurface(raw, lv.count, dots, lv.first, regions);
    dots.count = lv.first + lv.count;
    posAttr.needsUpdate = nrmAttr.needsUpdate = kindAttr.needsUpdate = true;
    level = k;
    onLevel();
    LOG('level', k, dots.count, 'dots');
  }
  function upgrade() {
    if (loading || level >= maxLevel) return;
    loading = true;
    loadLevel(level + 1).catch(() => {}).finally(() => { loading = false; });
  }
  await loadLevel(0);

  // ---------------------------------------------------------------- uniforms
  const uApex = uniform(new THREE.Vector3(...A.apex));
  const uAxis = uniform(new THREE.Vector3(...A.axis));
  const uLen = uniform(A.lengthMm / mmpu);
  const uLA = uniform(new THREE.Vector3(...A.la));
  const uRA = uniform(new THREE.Vector3(...A.ra));
  const uVent = uniform(0);
  const uAtr = uniform(0);
  const uFib = uniform(0);
  const uTime = uniform(0);
  const uSqueeze = uniform(0);
  const uSqDir = uniform(new THREE.Vector3(1, 0, 0));
  const uFocal = uniform(1000);
  const uSpacing = uniform(RADII_MM[0] / mmpu);
  const uLight = uniform(new THREE.Vector3(-0.55, 0.65, 0.55).normalize());
  const uRect = uniform(new THREE.Vector4(0, 0, 1, 1));
  const uRadius = uniform(24);
  const uCanvas = uniform(new THREE.Vector2(1, 1));
  const uBandTop = uniform(1e6);
  const uIn = uniform(new THREE.Color('#C9D1ED'));
  const uOut = uniform(new THREE.Color('#2950DB'));
  const uDown = uniform(new THREE.Vector3(0, 0, -1));
  const uFall = uniform(0.3);
  const uDrip = uniform(1);
  const uClip = uniform(0);   // 1 when the plates are stacked: the drips stop at the plate's edge

  // the beat, shared by the dots, the drips and the occluder
  const deform = Fn(([p, kind, cav]: any[]) => {
    const v = p.sub(uApex);
    const along = dot(v, uAxis);
    const zeta = clamp(along.div(uLen), 0, 1);
    const isVent = float(1).sub(min(kind, 1));
    const isAtr = float(1).sub(min(abs(kind.sub(1)), 1));
    // twist: the apex and the base turn opposite ways
    const ang = zeta.sub(0.35).mul(0.22).mul(uVent).mul(isVent);
    const c = cos(ang), s = sin(ang);
    const vt = v.mul(c).add(cross(uAxis, v).mul(s)).add(uAxis.mul(along.mul(float(1).sub(c))));
    // base descent: the ventricles by height, everything above the valve plane all the way
    const descent = mix(zeta, float(1), float(1).sub(isVent)).mul(0.13).mul(uLen).mul(uVent);
    // wall thickening inward, more on the cavity side
    const radial = v.sub(uAxis.mul(along));
    const rdir = radial.div(length(radial).add(1e-4));
    const thick = mix(float(0.018), float(0.045), cav).mul(uLen).mul(uVent).mul(isVent).mul(float(1).sub(zeta.mul(0.5)));
    // the atria squeeze toward their own centres, first
    const toLA = p.sub(uLA), toRA = p.sub(uRA);
    const centre = select(dot(toLA, toLA).lessThan(dot(toRA, toRA)), uLA, uRA);
    const atr = centre.sub(p).mul(0.05).mul(uAtr).mul(isAtr);
    return uApex.add(vt).sub(uAxis.mul(descent)).sub(rdir.mul(thick)).add(atr);
  });

  // the signed distance, in px, from this fragment to the plate's rounded edge (negative inside)
  const plateDist = Fn(() => {
    const pxy = screenUV.mul(uCanvas);
    const centre = uRect.xy.add(uRect.zw).mul(0.5);
    const half = uRect.zw.sub(uRect.xy).mul(0.5);
    const q = abs(pxy.sub(centre)).sub(half).add(uRadius);
    return length(max(q, 0)).add(min(max(q.x, q.y), 0)).sub(uRadius);
  });
  // colour by where the dot lands: Halftone on the plate and on the band, Plate blue on Mist
  const placeColour = Fn(() => {
    const onLight = plateDist().lessThan(0).or(screenUV.y.mul(uCanvas.y).greaterThan(uBandTop));
    return select(onLight, uIn, uOut);
  });
  const roundDot = Fn(() => smoothstep(0.5, 0.38, length(uv().sub(0.5))));

  // ---------------------------------------------------------------- dots
  const aPos = instancedBufferAttribute(posAttr);
  const aNrm = instancedBufferAttribute(nrmAttr);
  const aKind = instancedBufferAttribute(kindAttr);
  const dotsMat = new THREE.PointsNodeMaterial({ sizeAttenuation: false, transparent: false });
  const beatPos = deform(aPos, aKind.x, aKind.y);
  const seed = float(instanceIndex).add(floor(uTime.mul(14)).mul(7919));
  const jitter = vec3(hash(seed), hash(seed.add(101)), hash(seed.add(211))).sub(0.5).mul(0.014).mul(uFib);
  dotsMat.positionNode = beatPos.sub(uSqDir.mul(dot(beatPos, uSqDir).mul(0.22).mul(uSqueeze))).add(jitter);
  dotsMat.sizeNode = Fn(() => {
    const n = normalize(modelViewMatrix.mul(vec4(aNrm, 0)).xyz);
    const toEye = normalize(positionView.negate());
    const facing = dot(n, toEye);
    const b = clamp(dot(n, uLight), 0, 1).mul(0.86).add(0.14);
    const rim = clamp(facing.mul(2.5).add(0.35), 0, 1);
    return float(0.95).mul(uSpacing).mul(b).mul(rim).mul(uFocal).div(positionView.z.negate()).mul(step(-0.05, facing));
  })();
  dotsMat.colorNode = placeColour();
  dotsMat.opacityNode = roundDot();
  const dotsMesh = new THREE.Sprite(dotsMat);
  dotsMesh.count = dots.count;
  onLevel = () => { dotsMesh.count = dots.count; uSpacing.value = RADII_MM[level] / mmpu; tierTimer = performance.now(); ft.length = 0; needsFrame = true; };
  dotsMesh.frustumCulled = false;
  dotsMesh.renderOrder = 1;

  // ---------------------------------------------------------------- occluder (depth only)
  const occ = decodeOccluder(await fetchBytes(manifest.occluder.file));
  const occGeo = new THREE.BufferGeometry();
  occGeo.setAttribute('position', new THREE.BufferAttribute(occ.pos, 3));
  occGeo.setIndex(new THREE.BufferAttribute(occ.idx, 1));
  occGeo.computeVertexNormals();
  const occMat = new THREE.MeshBasicNodeMaterial({ colorWrite: false, side: THREE.DoubleSide });
  occMat.positionNode = deform(positionLocal.sub(normalLocal.mul(0.018)), float(0), float(0));
  const occMesh = new THREE.Mesh(occGeo, occMat);
  occMesh.renderOrder = 0;
  occMesh.frustumCulled = false;

  // ---------------------------------------------------------------- drips
  const DRIPS = host.phone ? 70 : 140, TRAIL = 3;
  const dripSrc = new Float32Array(DRIPS * TRAIL * 3), dripKind = new Float32Array(DRIPS * TRAIL * 2), dripMeta = new Float32Array(DRIPS * TRAIL * 2);
  const dripSrcAttr = new THREE.InstancedBufferAttribute(dripSrc, 3);
  const dripKindAttr = new THREE.InstancedBufferAttribute(dripKind, 2);
  const dripMetaAttr = new THREE.InstancedBufferAttribute(dripMeta, 2);
  const dripMat = new THREE.PointsNodeMaterial({ sizeAttenuation: false, transparent: false });
  const aSrc = instancedBufferAttribute(dripSrcAttr), aDK = instancedBufferAttribute(dripKindAttr), aMeta = instancedBufferAttribute(dripMetaAttr);
  const life = fract(uTime.div(2.8).add(aMeta.x));
  const tt = clamp(life.sub(aMeta.y.mul(0.03)), 0, 1);
  dripMat.positionNode = deform(aSrc, aDK.x, aDK.y).add(uDown.mul(uFall.mul(tt.mul(tt))));
  dripMat.sizeNode = float(0.95).mul(uSpacing).mul(uFocal).div(positionView.z.negate())
    .mul(float(1).sub(tt).mul(float(1).sub(aMeta.y.mul(0.28)))).mul(uDrip).mul(step(0.002, tt));
  dripMat.colorNode = placeColour();
  dripMat.opacityNode = roundDot().mul(float(1).sub(uClip.mul(step(0, plateDist()))));
  const dripMesh = new THREE.Sprite(dripMat);
  dripMesh.count = DRIPS * TRAIL;
  dripMesh.frustumCulled = false;
  dripMesh.renderOrder = 2;

  const scene = new THREE.Scene();
  scene.add(occMesh, dotsMesh, dripMesh);

  // ---------------------------------------------------------------- camera, matched to the poster
  const key = cams.keys.hero;
  const camera = new THREE.PerspectiveCamera(key.fov, 1, 0.05, 40);
  const target = new THREE.Vector3(...key.target);
  const eye = new THREE.Vector3(...key.pos);
  if (host.phone) eye.sub(target).multiplyScalar(4.2 / 4.35).add(target);   // the mobile poster's distance
  camera.position.copy(eye);
  camera.up.set(...(key.up as [number, number, number]));
  camera.lookAt(target);
  camera.updateMatrixWorld();

  function pickDrips() {
    // the lowest dots on screen, on the outside of the wall, drip
    const down = camera.up.clone().negate();
    uDown.value.copy(down);
    const n = dots.count, scores: number[] = [];
    for (let i = 0; i < n; i++) {
      if (dots.kind[i * 2 + 1] > 0.5) continue;
      scores.push(i);
    }
    const proj = (i: number) => dots.pos[i * 3] * down.x + dots.pos[i * 3 + 1] * down.y + dots.pos[i * 3 + 2] * down.z;
    scores.sort((a, b) => proj(b) - proj(a));
    const pool = scores.slice(0, Math.max(DRIPS * 4, Math.floor(n * 0.03)));
    for (let d = 0; d < DRIPS; d++) {
      const i = pool[Math.floor(Math.random() * pool.length)];
      const seed = Math.random();
      for (let t = 0; t < TRAIL; t++) {
        const j = d * TRAIL + t;
        dripSrc.set(dots.pos.subarray(i * 3, i * 3 + 3), j * 3);
        dripKind.set(dots.kind.subarray(i * 2, i * 2 + 2), j * 2);
        dripMeta[j * 2] = seed; dripMeta[j * 2 + 1] = t;
      }
    }
    dripSrcAttr.needsUpdate = dripKindAttr.needsUpdate = dripMetaAttr.needsUpdate = true;
  }
  pickDrips();

  // ---------------------------------------------------------------- layout
  const stackedMq = matchMedia('(max-width: 1023px)');
  function layout() {
    const c = host.stage.getBoundingClientRect();
    const w = Math.max(1, Math.round(c.width)), h = Math.max(1, Math.round(c.height));
    renderer.setSize(w, h, false);
    uCanvas.value.set(w, h);
    const img = host.poster.getBoundingClientRect();
    const iw = Math.max(1, img.width), ih = Math.max(1, img.height);
    camera.aspect = iw / ih;
    camera.setViewOffset(iw, ih, c.left - img.left, c.top - img.top, w, h);
    camera.updateProjectionMatrix();
    uFocal.value = (ih / 2) / Math.tan((camera.fov * Math.PI) / 360);
    // drips fall about a fifth of the stage, toward the band. With the plates stacked, the text
    // plate sits under the heart instead: they fall half as far and stop at the plate's edge
    const stacked = stackedMq.matches;
    uFall.value = (h * (stacked ? 0.11 : 0.22)) * 4.3 / uFocal.value;
    uClip.value = stacked ? 1 : 0;
    const band = host.stage.querySelector('.band-wrap')?.getBoundingClientRect();
    uBandTop.value = band ? band.top - c.top : 1e6;
  }
  function plateRect() {
    const c = host.stage.getBoundingClientRect(), r = host.probe.getBoundingClientRect();
    uRect.value.set(r.left - c.left, r.top - c.top, r.right - c.left, r.bottom - c.top);
    uRadius.value = parseFloat(getComputedStyle(host.probe).borderTopLeftRadius) || 0;
  }
  layout(); plateRect();
  new ResizeObserver(() => { layout(); plateRect(); needsFrame = true; }).observe(host.stage);

  // ---------------------------------------------------------------- the beat and its state
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const st = { bpm: 60, phase: 0, t: 0, sq: 0, sqV: 0, sqTarget: 0, fib: false, paused: reduced, shown: '' };
  const ventCurve = (p: number) => { const x = (p - 0.16) / 0.4; return x > 0 && x < 1 ? Math.sin(Math.PI * x) ** 1.5 : 0; };
  const atrCurve = (p: number) => { const x = p / 0.14; return x > 0 && x < 1 ? Math.sin(Math.PI * x) ** 2 : 0; };
  const noise = (t: number) => 0.5 + 0.25 * Math.sin(t * 7.3) + 0.15 * Math.sin(t * 13.1 + 1.7) + 0.1 * Math.sin(t * 23.7 + 0.4);

  // the name breathes on the width axis: narrow at systole, wide at rest, in a box sized for its widest
  host.name.style.fontStretch = '75%';
  const nb = host.name.getBoundingClientRect();
  host.name.style.display = 'inline-block';
  host.name.style.width = `${Math.ceil(nb.width)}px`;
  host.name.style.height = `${Math.ceil(nb.height)}px`;
  host.name.style.whiteSpace = 'nowrap';
  let lastStretch = 75;

  function setBpm(v: number) {
    st.bpm = Math.max(40, Math.min(240, v));
    if (st.bpm > 180 && !st.fib) { st.fib = true; host.defib.hidden = false; }
  }
  function squeezePulse() { st.sqTarget = 1; setTimeout(() => { st.sqTarget = 0; }, 260); }
  function setSqueezeDir(dx: number, dy: number) {
    // a screen direction to a world direction through the camera's own axes
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    const d = right.multiplyScalar(dx).add(up.multiplyScalar(-dy));
    if (d.lengthSq() > 1e-6) uSqDir.value.copy(d.normalize());
  }

  // ---------------------------------------------------------------- interactions
  const hit = host.hit;
  let down: { x: number; y: number; t: number; id: number; drag: boolean; press: number } | null = null;
  hit.addEventListener('pointerdown', (e) => {
    down = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, drag: false, press: 0 };
    if (e.pointerType === 'mouse') { try { hit.setPointerCapture(e.pointerId); } catch { /* synthetic or already released */ } }
    else down.press = window.setTimeout(() => { if (down) { down.drag = true; setSqueezeDir(0, 1); st.sqTarget = 1; } }, 400);
  });
  hit.addEventListener('pointermove', (e) => {
    if (!down || e.pointerId !== down.id) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (e.pointerType === 'mouse' && Math.hypot(dx, dy) > 5) {
      down.drag = true;
      setSqueezeDir(dx, dy);
      st.sqTarget = Math.min(1, Math.hypot(dx, dy) / 160);
    } else if (e.pointerType !== 'mouse' && Math.hypot(dx, dy) > 10) {
      clearTimeout(down.press);                                // it's a scroll, not a press
    }
  });
  const end = (e: PointerEvent) => {
    if (!down || e.pointerId !== down.id) return;
    clearTimeout(down.press);
    const wasDrag = down.drag;
    down = null;
    st.sqTarget = 0;
    if (!wasDrag && e.type === 'pointerup') setBpm(st.bpm + 10);
  };
  hit.addEventListener('pointerup', end);
  hit.addEventListener('pointercancel', end);
  hit.addEventListener('keydown', (e) => {
    if (e.key === '+' || e.key === '=' || e.key === 'ArrowUp' || e.key === 'ArrowRight') { setBpm(st.bpm + 10); e.preventDefault(); }
    else if (e.key === '-' || e.key === 'ArrowDown' || e.key === 'ArrowLeft') { setBpm(st.bpm - 10); e.preventDefault(); }
    else if (e.key === 'Enter' || e.key === ' ') { setSqueezeDir(0, 1); squeezePulse(); e.preventDefault(); }
  });
  host.defib.addEventListener('click', () => {
    st.fib = false; host.defib.hidden = true; st.bpm = 60; st.phase = 0.1;
    setSqueezeDir(0, 1); squeezePulse();
    host.hit.focus();
  });
  host.pause.addEventListener('click', () => {
    st.paused = !st.paused;
    host.pause.textContent = st.paused ? 'Play' : 'Pause';
    host.pause.setAttribute('aria-pressed', String(st.paused));
    needsFrame = true; kick();
  });

  // ---------------------------------------------------------------- loop
  let active = true, running = false, last = 0, needsFrame = true;
  const ft: number[] = [];
  let tierTimer = performance.now(), stepped = false;

  function frame(now: number) {
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    if (!active || document.hidden) { running = false; last = 0; return; }

    if (!st.paused) {
      if (!st.fib) st.bpm += (60 - st.bpm) * (1 - Math.exp(-dt / 4));
      st.t += dt;
      st.phase = (st.phase + dt * st.bpm / 60) % 1;
    }
    let vent = st.paused ? 0 : ventCurve(st.phase), atr = st.paused ? 0 : atrCurve(st.phase);
    if (st.fib && !st.paused) { vent = 0.15 + 0.3 * noise(st.t * 1.7); atr = 0.2 + 0.4 * noise(st.t * 2.9 + 3); }
    // the squeeze is a spring
    st.sqV += ((st.sqTarget - st.sq) * 140 - st.sqV * 16) * dt;
    st.sq += st.sqV * dt;
    uVent.value = vent; uAtr.value = atr; uFib.value = st.fib ? 1 : 0;
    uSqueeze.value = Math.max(-0.4, Math.min(1.2, st.sq));
    uTime.value = st.t;
    uDrip.value = st.paused ? 0 : 1;

    const shown = `${Math.round(st.bpm)} bpm`;
    if (shown !== st.shown) {
      st.shown = shown;
      host.readout.textContent = shown;
      hit.setAttribute('aria-valuenow', String(Math.round(st.bpm)));
      hit.setAttribute('aria-valuetext', `${Math.round(st.bpm)} beats per minute${st.fib ? ', fibrillating' : ''}`);
    }
    const stretch = Math.round((75 - 13 * vent) * 2) / 2;
    if (stretch !== lastStretch && !reduced) { host.name.style.fontStretch = `${stretch}%`; lastStretch = stretch; }

    plateRect();
    renderer.render(scene, camera);
    if (!canvas.dataset.live) { canvas.dataset.live = ''; host.stage.dataset.live = ''; (window as any).__heartReady = true; }

    // detail: upgrade on idle when frames are cheap, step down when they are not
    ft.push(dt * 1000); if (ft.length > 120) ft.shift();
    const avg = ft.reduce((a, b) => a + b, 0) / ft.length;
    if (!stepped && !loading && level < maxLevel && now - tierTimer > (host.phone ? 2000 : 6000) && ft.length > 60 && avg < (host.phone ? 20 : 16)) {
      ('requestIdleCallback' in window) ? requestIdleCallback(upgrade, { timeout: 4000 }) : setTimeout(upgrade, 500);
      tierTimer = now;
    } else if (ft.length >= 120 && avg > 20 && level > 0 && now - tierTimer > 2000) {
      level -= 1;
      dotsMesh.count = levels[level].first + levels[level].count;
      uSpacing.value = RADII_MM[level] / mmpu;
      if (dpr > 1) { dpr = 1; renderer.setPixelRatio(1); layout(); }
      tierTimer = now; ft.length = 0; stepped = true;
      LOG('stepped down to level', level);
    }

    needsFrame = false;
    if (st.paused && Math.abs(st.sqV) < 1e-3 && Math.abs(st.sq - st.sqTarget) < 1e-3) { running = false; last = 0; return; }
    requestAnimationFrame(frame);
  }
  function kick() { if (!running && active) { running = true; requestAnimationFrame(frame); } }
  document.addEventListener('visibilitychange', kick);
  hit.addEventListener('pointerdown', kick);
  hit.addEventListener('keydown', kick);

  // desktops load the 80k level straight away (the first frame is drawn from the 30k one);
  // 200k follows on idle once frames are cheap; phones get 80k only if the first seconds hold 50 fps
  kick();
  if (!host.phone) upgrade();

  return {
    setActive(on: boolean) { if (on !== active) { active = on; if (on) kick(); } },
  };
}
