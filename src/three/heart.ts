/* The live heart and the story it carries: the Rodero et al. 2021 average heart as halftone
   dots, three.js WebGPURenderer (WebGL 2 when WebGPU is missing), every material in TSL.

   Dots are PointsNodeMaterial on an instanced Sprite (camera-facing quads; a Points object
   is limited to 1px points on WebGPU). A sprite of size S draws a round dot of radius 0.44 S.
   Their radius follows N.L like the posters, their colour follows where they are on screen
   (Halftone on the plate and the band, Plate blue on Mist), and the beat is a kinematic model
   in the vertex stage: the atria first, then the ventricles twist, the base descends toward the
   apex and the wall thickens inward. A depth-only pass of a decimated surface, deformed by the
   same function, hides the dots behind.

   The story (scenes 2 to 5) moves the same dots. Everything is a pure function of the scroll
   position and the clock, so scrolling back plays it backwards:
     dive     the camera flies to the left ventricle's free wall; the dots part around its path
     fibres   the surface blows open; the wall's fibre trails grow, outer layers first, and their
              dots flow along each fibre; the depth moves from the outside of the wall inward
     motion   the front half flows off the four-chamber plane; the cine MRI is redrawn on the plane
              in dots that move with the tissue (optical flow), comets trace the motion
     drain    every dot falls on its own arc; the collocation set lands on the PINN poster's grid,
              at that poster's dot sizes, so the hand-over to it doesn't jump
   Ranges come from lib/stage-plan.ts (`live`), shared with the CSS that hands over at the end.

   Interactions (the hit area is a DOM slider in the hero plate):
     click or tap      +10 bpm, relaxing back to 60
     drag / long-press squeeze; the dots spring back
     over 180 bpm      fibrillation until "Defibrillate"
     keyboard          + or - change the rate, Enter squeezes */
import * as THREE from 'three/webgpu';
import {
  Fn, uniform, vec3, vec4, float, int, ivec2, instancedBufferAttribute, positionLocal, normalLocal, uv, screenUV,
  normalize, dot, max, min, clamp, smoothstep, mix, length, hash, instanceIndex, select, cos, sin, cross,
  abs, exp, fract, floor, modelViewMatrix, positionView, step, sqrt, mod, textureLoad, vec2, cameraProjectionMatrix,
} from 'three/tsl';
import { decodeMotion, decodeOccluder, decodeSurface, decodeWall, fetchBytes, type Dots, type Manifest, type Wall } from './points';
import { heartBase } from '../scripts/capture';
import { createPinnScene, type Grid } from './pinn-scene';
import type { HeartPrefetch } from '../scripts/heart-load';
import { color } from '../lib/colors';
import { makeHelixAt, diverge } from '../lib/heat';
import { GROUNDS, type Ground } from '../lib/stage-plan';

const RADII_MM = [1.387, 0.844, 0.533];          // Poisson radii of the three nested levels
const DOT = 1 / 0.44;                             // sprite size per px of dot radius (see above)
const LOG = (...a: unknown[]) => { if (import.meta.env.DEV) console.debug('[heart]', ...a); };
// ?debug=1: a red outline on the field's canvas and its size in the console
const DEBUG = typeof location !== 'undefined' && new URLSearchParams(location.search).get('debug') === '1';

type R = [number, number];
export interface Timeline {
  expand: R; helix: R;
  live: { dive: R; hold: R; through: R; fibresCam: R; back: R; cut: R; mri: R; out: R; fall: R; exit: R };
  grounds?: [number, Ground][];
}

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
  pre?: HeartPrefetch;                             // the first files, already on their way (scripts/heart-load.ts)
  // v3, M5.2 to M5.4, capture mode: the clock held at t seconds, every level loaded; the hero
  // camera turned by yaw degrees; the hero filling the window; one ground throughout; no drips
  capture?: { t: number; yaw?: number; full?: boolean; ground?: Ground; still?: boolean };
}

interface Key { pos: THREE.Vector3; target: THREE.Vector3; up: THREE.Vector3; fov: number; focus: THREE.Vector3 }

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const ramp = (p: number, r: R) => clamp01((p - r[0]) / Math.max(1e-6, r[1] - r[0]));
const ease = (x: number) => x * x * (3 - 2 * x);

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

  const pre = host.pre;
  const [manifest, cams] = await Promise.all([
    pre?.manifest ?? (fetch(`${heartBase()}manifest.json`).then((r) => r.json()) as Promise<Manifest>),
    (pre?.cams ?? fetch('/data/camera.json').then((r) => r.json())) as Promise<any>,
  ]);
  const mmpu = manifest.frame.mmPerUnit;
  const A = manifest.anatomy as Manifest['anatomy'] & { freeWall: number[] };
  const regions = manifest.surface.label.regions;
  const levels = manifest.surface.levels;
  // detail follows the heart's size on screen: the 200k level only where the plate is tall enough
  // for it to add shape rather than turn the halftone into a fine stipple
  const plateH = host.poster.getBoundingClientRect().height;
  const cap = host.capture;
  const maxLevel = cap ? levels.length - 1 : host.phone ? 1 : plateH >= 880 ? 2 : 1;
  const capacity = levels.slice(0, maxLevel + 1).reduce((a, l) => a + l.count, 0);

  // ---------------------------------------------------------------- data
  const dots: Dots = { pos: new Float32Array(capacity * 3), nrm: new Float32Array(capacity * 3), kind: new Float32Array(capacity * 2), count: 0 };
  const posAttr = new THREE.InstancedBufferAttribute(dots.pos, 3);
  const nrmAttr = new THREE.InstancedBufferAttribute(dots.nrm, 3);
  const kindAttr = new THREE.InstancedBufferAttribute(dots.kind, 2);
  const cell = new Float32Array(capacity * 4);    // drain: where a dot lands (xyz) and its grid slot + 1 (w; 0 = it falls through)
  const cellAttr = new THREE.InstancedBufferAttribute(cell, 4);
  // scene 6: each landed dot's size is the PDE residual at its grid point, as 0..1 (R channel),
  // first the PINN poster's, then the live trainer's
  const resData = new Float32Array(64 * 32 * 4);
  let gridN = 0;                                  // cells in use (64 x 32, or 48 x 24 on phones)
  const resSorted = new Float32Array(64 * 32);    // for the median (M3.6)
  const resTex = new THREE.DataTexture(resData, 64, 32, THREE.RGBAFormat, THREE.FloatType);
  resTex.minFilter = resTex.magFilter = THREE.NearestFilter;
  resTex.needsUpdate = true;
  let level = -1, loading = false;
  let onLevel: () => void = () => {};
  async function loadLevel(k: number) {
    const lv = levels[k];
    const raw = await (k === 0 && pre ? pre.level0 : fetchBytes(lv.file));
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
  const uIn = uniform(new THREE.Color(color.halftone));
  const uOut = uniform(new THREE.Color(color.plate));
  const uIce = uniform(new THREE.Color(color.ice));
  // v3, M3.2: the ground under the story (lib/stage-plan.ts). uIn is the dots' colour on it
  // (Halftone on Plate and Night, Ink on Paper); uGround cuts the comets out of the MRI; uHi is
  // the one highlighted thing (Ice on the dark grounds, Ember on Paper: v4, M12.3).
  const uGround = uniform(new THREE.Color(color.plate));
  const uAccent = uniform(new THREE.Color(color.accent));
  const uNight = uniform(0);                      // 1 on the Night ground
  const uResMedian = uniform(2);                  // above every residual until the grid is known
  const uHi = uniform(new THREE.Color(color.ice));
  const uDown = uniform(new THREE.Vector3(0, 0, -1));
  const uFall = uniform(0.3);
  const uDrip = uniform(1);
  const uClip = uniform(0);   // 1 when the plates are stacked: the drips stop at the plate's edge
  // the story
  const uCamPos = uniform(new THREE.Vector3());
  const uCamFwd = uniform(new THREE.Vector3(0, 0, -1));
  const uPart = uniform(0);                       // the opening around the camera's path, as tan(half-angle)
  const uSurf = uniform(1);                       // 1: the surface whole; 0: blown away
  const uCut = uniform(0);                        // the front half flowing off the four-chamber plane
  const uPlaneN = uniform(new THREE.Vector3(0, -1, 0));
  const uPlaneC = uniform(new THREE.Vector3());
  const uDrain = uniform(0);
  const uDim = uniform(0);                        // the cut heart steps back while the MRI is on its plane
  const uPtr = uniform(new THREE.Vector2(-1e5, -1e5)), uPtrV = uniform(new THREE.Vector2()), uCombR = uniform(60);
  const uCamRight = uniform(new THREE.Vector3(1, 0, 0)), uCamUp = uniform(new THREE.Vector3(0, 1, 0));
  const uUp = uniform(new THREE.Vector3(0, 0, 1));
  const uUpMin = uniform(-1), uUpMax = uniform(1);
  const uFallG = uniform(3.6);
  const uGridNx = uniform(64);                    // the collocation grid's width
  const uCellR = uniform(4);                      // a residual-1 dot's sprite size there, px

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
  // v3, M3.3: depth of field and fog. depth = the dot's distance along the view; blur grows away
  // from the focus (camera.json's `focus` per key, else the heart's centre): the dot grows, fades
  // and its edge softens. Fog thins what lies past fogStart. uDof brings both in with the dive, so
  // the hero still matches its baked poster. Not on the MRI or the landed grid: those are data
  // images on one plane, read at their own sizes.
  const uFocusD = uniform(1), uFocusR = uniform(0.5), uFogD = uniform(0.4), uFogS = uniform(2), uDof = uniform(0);
  const viewDepth = () => positionView.z.negate();
  const blurOf = (k: any) => clamp(abs(viewDepth().sub(uFocusD)).div(uFocusR), 0, 1).mul(uDof).mul(k);
  const fogOf = () => mix(float(1), exp(uFogD.negate().mul(max(viewDepth().sub(uFogS), 0))), uDof);
  const softDot = (b: any) => smoothstep(0.5, float(0.38).sub(b.mul(0.3)), length(uv().sub(0.5)));
  const dofAlpha = (b: any) => softDot(b).mul(float(1).sub(b.mul(0.6)));
  // the text that crosses the scenes: dots shrink to nothing as they near it, a halftone ramp
  // (no box behind the words). Up to three rectangles in stage px: x0, y0, x1, y1.
  const OFF = new THREE.Vector4(-1e5, -1e5, -1e5 + 1, -1e5 + 1);
  const uKO = [0, 1, 2].map(() => uniform(OFF.clone()));
  const uRamp = uniform(96);                      // px; narrower where the text sits right under the scene
  // A straight ramp around a tall text block read as a ruled line through the dots (review 2:
  // the cuts at the column's edge, 140px from the top, 725px down). So the ramp is wider, its
  // corners are round, and each dot meets it at its own distance (a fixed hash of the dot): the
  // edge becomes a dithered band, like the halftone itself, never a line.
  // Every dot also shrinks over the last 6% of the screen on each side, so nothing ends on the
  // canvas's own edge.
  const edgeFade = (suv: any) => smoothstep(0.0, 0.06, suv.x).mul(smoothstep(1.0, 0.94, suv.x))
    .mul(smoothstep(0.0, 0.06, suv.y)).mul(smoothstep(1.0, 0.94, suv.y));
  const screenPos = () => {
    const clip = cameraProjectionMatrix.mul(vec4(positionView, 1));
    const ndc = clip.xy.div(clip.w);
    return vec2(ndc.x.mul(0.5).add(0.5), float(0.5).sub(ndc.y.mul(0.5)));
  };
  const textClear = (suv: any) => {
    const px = suv.mul(uCanvas);
    const ramp = uRamp.mul(1.3);
    // one-sided: a dot only ever starts later, never inside the words
    const jitter = hash(float(instanceIndex).mul(0.6180339).add(17.0)).mul(ramp).mul(-0.8);
    let f: any = float(1);
    for (const u of uKO) {
      const r = uRamp;                              // corner radius, as wide as the old ramp
      const q = abs(px.sub(u.xy.add(u.zw).mul(0.5))).sub(u.zw.sub(u.xy).mul(0.5)).add(r);
      const d = length(max(q, 0)).add(min(max(q.x, q.y), 0)).sub(r);
      f = f.mul(smoothstep(0, ramp, d.add(jitter)));
    }
    return f;
  };
  const clearOfText = Fn(() => { const suv = screenPos(); return textClear(suv).mul(edgeFade(suv)); });
  // for dots that may land on the PINN's grid: the grid hands over to scene 6 at its own sizes,
  // so the screen-edge fade lets go of a dot as it lands
  const clearOfTextLanding = (land: any) => Fn(() => {
    const suv = screenPos();
    return textClear(suv).mul(mix(edgeFade(suv), float(1), land));
  })();

  // ---------------------------------------------------------------- dots
  const aPos = instancedBufferAttribute(posAttr);
  const aNrm = instancedBufferAttribute(nrmAttr);
  const aKind = instancedBufferAttribute(kindAttr);
  const aCell = instancedBufferAttribute(cellAttr);
  const dotsMat = new THREE.PointsNodeMaterial({ sizeAttenuation: false, transparent: false, alphaToCoverage: true });
  const id = float(instanceIndex);
  const beatPos = deform(aPos, aKind.x, aKind.y);
  const seed = id.add(floor(uTime.mul(14)).mul(7919));
  const jitter = vec3(hash(seed), hash(seed.add(101)), hash(seed.add(211))).sub(0.5).mul(0.014).mul(uFib);
  const P0 = beatPos.sub(uSqDir.mul(dot(beatPos, uSqDir).mul(0.22).mul(uSqueeze))).add(jitter);
  // dive: the dots part around the camera's path (d' = sqrt(d^2 + R^2), a clean opening with no
  // pile-up); as the surface blows away, each dot's opening grows past the edge of the view
  const rel = P0.sub(uCamPos);
  const ahead = dot(rel, uCamFwd);
  const lat = rel.sub(uCamFwd.mul(ahead));
  const dLat = length(lat).add(1e-5);
  const gone = float(1).sub(smoothstep(hash(id.mul(1.37).add(17)).mul(0.6), hash(id.mul(1.37).add(17)).mul(0.6).add(0.4), uSurf));
  const open = uPart.add(gone.mul(gone).mul(2.2)).mul(max(ahead, 0));
  const dOpen = sqrt(dLat.mul(dLat).add(open.mul(open)));
  const P1 = select(ahead.greaterThan(0), uCamPos.add(uCamFwd.mul(ahead)).add(lat.div(dLat).mul(dOpen)), P0);
  const partShrink = clamp(dLat.div(dOpen), 0.55, 1);
  // motion: the half in front of the four-chamber plane flows off toward the viewer
  const front = step(0, dot(P1.sub(uPlaneC), uPlaneN));
  const cutK = clamp(uCut.mul(1.6).sub(hash(id.add(311)).mul(0.6)), 0, 1).mul(front);
  const P2 = P1.add(uPlaneN.mul(cutK.mul(cutK).mul(0.9)));
  // drain: each dot falls on its own arc, the lowest first; the collocation set lands on its cell
  const hgt = clamp(dot(P2, uUp).sub(uUpMin).div(uUpMax.sub(uUpMin)), 0, 1);
  const delay = hgt.mul(0.7).add(hash(id.add(911)).mul(0.12));
  const tl = clamp(uDrain.mul(1.25).sub(delay).div(0.4), 0, 1);
  const fallen = P2.sub(uUp.mul(uFallG.mul(tl.mul(tl))));
  const lands = step(0.5, aCell.w);
  const slot = max(aCell.w.sub(1), 0);
  const resS = textureLoad(resTex, ivec2(int(mod(slot, uGridNx)), int(floor(slot.div(uGridNx))))).x;
  const landedSize = uCellR.mul(float(0.16).add(resS.mul(0.84)));
  const e0 = clamp(tl.sub(0.35).div(0.65), 0, 1);
  const land = e0.mul(e0).mul(float(3).sub(e0.mul(2))).mul(lands);
  dotsMat.positionNode = mix(fallen, aCell.xyz, land);
  dotsMat.sizeNode = Fn(() => {
    const n = normalize(modelViewMatrix.mul(vec4(aNrm, 0)).xyz);
    const toEye = normalize(positionView.negate());
    const facing = dot(n, toEye);
    const b = clamp(dot(n, uLight), 0, 1).mul(0.86).add(0.14);
    const rim = clamp(facing.mul(2.5).add(0.35), 0, 1);
    const shaded = float(1.14).mul(uSpacing).mul(b).mul(rim).mul(uFocal).div(positionView.z.negate()).mul(step(-0.05, facing));
    const story = partShrink.mul(float(1).sub(gone)).mul(float(1).sub(smoothstep(0.25, 1, cutK))).mul(float(1).sub(uDim.mul(0.4)));
    return mix(shaded.mul(story).mul(blurOf(1).mul(1.5).add(1)), landedSize, land).mul(clearOfTextLanding(land));
  })();
  // v3, M3.6: on the PINN's grid, the dots whose residual is above the median take the accent;
  // the rest keep the ground's dot colour. Only on Night (uNight), the one place the accent lives.
  const hot = step(uResMedian, resS).mul(land).mul(uNight);
  dotsMat.colorNode = mix(placeColour(), uAccent, hot);
  const dotBlur = blurOf(float(1).sub(land));
  dotsMat.opacityNode = dofAlpha(dotBlur).mul(mix(fogOf(), float(1), land));
  const dotsMesh = new THREE.Sprite(dotsMat);
  dotsMesh.count = dots.count;
  onLevel = () => { dotsMesh.count = dots.count; uSpacing.value = RADII_MM[level] / mmpu; tierTimer = performance.now(); ft.length = 0; needsFrame = true; };
  dotsMesh.frustumCulled = false;
  dotsMesh.renderOrder = 1;

  // ---------------------------------------------------------------- occluder (depth only)
  const occ = decodeOccluder(await (pre?.occluder ?? fetchBytes(manifest.occluder.file)));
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
  const dripMat = new THREE.PointsNodeMaterial({ sizeAttenuation: false, transparent: false, alphaToCoverage: true });
  const aSrc = instancedBufferAttribute(dripSrcAttr), aDK = instancedBufferAttribute(dripKindAttr), aMeta = instancedBufferAttribute(dripMetaAttr);
  const life = fract(uTime.div(2.8).add(aMeta.x));
  const tt = clamp(life.sub(aMeta.y.mul(0.03)), 0, 1);
  dripMat.positionNode = deform(aSrc, aDK.x, aDK.y).add(uDown.mul(uFall.mul(tt.mul(tt))));
  dripMat.sizeNode = float(1.14).mul(uSpacing).mul(uFocal).div(positionView.z.negate())
    .mul(float(1).sub(tt).mul(float(1).sub(aMeta.y.mul(0.28)))).mul(uDrip).mul(step(0.002, tt));
  dripMat.colorNode = placeColour();
  dripMat.opacityNode = roundDot().mul(float(1).sub(uClip.mul(step(0, plateDist()))));
  const dripMesh = new THREE.Sprite(dripMat);
  dripMesh.count = DRIPS * TRAIL;
  dripMesh.frustumCulled = false;
  dripMesh.renderOrder = 2;

  const scene = new THREE.Scene();
  scene.add(occMesh, dotsMesh, dripMesh);

  // ---------------------------------------------------------------- grain (v3, M3.4)
  // one full-screen pass in the same render, last: each device pixel lightened or darkened by at
  // most 0.03, a new pattern every frame (none for reduced motion). No bloom.
  const uGrainSeed = uniform(0);
  // the ground's brightness as drawn (sRGB, 0..1): lightening by alpha a moves a pixel a(1 - L),
  // darkening a L, so the two alphas are weighted to move it by the same amount and the grain
  // averages to the ground itself (a flat backing under the words then can't show as a box).
  // White can't be lightened: on Paper the grain fades out.
  const uGroundL = uniform(0.44);
  const grainMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthTest: false, depthWrite: false });
  grainMat.vertexNode = vec4(positionLocal.xy, 0, 1);
  const gPx = floor(screenUV.mul(uCanvas));
  const gN = hash(gPx.x.add(gPx.y.mul(4099)).add(uGrainSeed.mul(7919))).sub(0.5);
  const gAmp = abs(gN).mul(2).mul(0.03).mul(clamp(float(1).sub(uGroundL).mul(2), 0, 1));
  grainMat.colorNode = vec3(step(0, gN));
  grainMat.opacityNode = min(select(gN.greaterThan(0), gAmp.div(max(float(1).sub(uGroundL), 0.05)), gAmp.div(max(uGroundL, 0.05))), 1);
  const grainMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), grainMat);
  grainMesh.frustumCulled = false;
  grainMesh.renderOrder = 100;
  scene.add(grainMesh);

  // ---------------------------------------------------------------- camera keys and framing
  const v3 = (a: number[]) => new THREE.Vector3(a[0], a[1], a[2]);
  // the heart's centre and size (the diameter of its bounding sphere), from the first level's dots:
  // the depth of field's defaults (v3, M3.3: focusRange 0.25, fog density 0.8 and fog start 1 heart)
  const heartC = new THREE.Vector3(), heartSize = (() => {
    const n = levels[0].count, P = dots.pos;
    for (let i = 0; i < n; i++) heartC.x += P[i * 3], heartC.y += P[i * 3 + 1], heartC.z += P[i * 3 + 2];
    heartC.multiplyScalar(1 / Math.max(1, n));
    let r2 = 0;
    for (let i = 0; i < n; i++) r2 = Math.max(r2, (P[i * 3] - heartC.x) ** 2 + (P[i * 3 + 1] - heartC.y) ** 2 + (P[i * 3 + 2] - heartC.z) ** 2);
    return 2 * Math.sqrt(r2);
  })();
  uFocusR.value = 0.25 * heartSize; uFogD.value = 0.8 / heartSize; uFogS.value = heartSize;
  const keyOf = (k: { pos: number[]; target: number[]; up: number[]; fov: number }, scale = 1): Key => {
    const target = v3(k.target);
    return { pos: v3(k.pos).sub(target).multiplyScalar(scale).add(target), target, up: v3(k.up).normalize(), fov: k.fov,
      focus: k.focus ? v3(k.focus) : heartC.clone() };
  };
  const heroScale = host.phone ? 4.2 / 4.35 : 1;                         // the mobile poster's distance
  const K = {
    hero: keyOf(cams.keys.hero, heroScale),
    dive: keyOf(cams.keys.dive),
    fibres: keyOf(cams.keys.fibres),
    motion: keyOf(cams.keys.motion, 1.45),                           // further back than the poster's: the slice whole, under the text's height
    drain: keyOf(cams.keys.hero, heroScale),
  };
  // a capture's yaw turns the camera and what it looks at round the heart's centre, so the heart
  // stays where the poster has it
  const heroBase = { pos: K.hero.pos.clone(), target: K.hero.target.clone() };
  function applyYaw(deg: number) {
    K.hero.pos.copy(heroBase.pos); K.hero.target.copy(heroBase.target);
    if (deg) for (const v of [K.hero.pos, K.hero.target]) v.sub(heartC).applyAxisAngle(K.hero.up, THREE.MathUtils.degToRad(deg)).add(heartC);
  }
  if (cap?.yaw) applyYaw(cap.yaw);
  const camera = new THREE.PerspectiveCamera(K.hero.fov, 1, 0.02, 40);
  const pose: Key = { pos: new THREE.Vector3(), target: new THREE.Vector3(), up: new THREE.Vector3(), fov: 30, focus: new THREE.Vector3() };
  // between two keys the camera orbits its (moving) target: the direction to it turns on a great
  // circle and the distance changes linearly, so a move from one side of the heart to another goes
  // round it rather than through it
  const offA = new THREE.Vector3(), offB = new THREE.Vector3(), qA = new THREE.Quaternion(), qT = new THREE.Quaternion();
  const Z = new THREE.Vector3(0, 0, 1);
  function lerpKey(a: Key, b: Key, t: number) {
    pose.target.lerpVectors(a.target, b.target, t);
    offA.subVectors(a.pos, a.target); offB.subVectors(b.pos, b.target);
    const la = offA.length(), lb = offB.length();
    qA.setFromUnitVectors(Z, offA.normalize());
    qT.setFromUnitVectors(Z, offB.normalize());
    qA.slerp(qT, t);
    pose.pos.copy(Z).applyQuaternion(qA).multiplyScalar(la + (lb - la) * t).add(pose.target);
    pose.up.lerpVectors(a.up, b.up, t).normalize();
    pose.fov = a.fov + (b.fov - a.fov) * t;
    pose.focus.lerpVectors(a.focus, b.focus, t);
  }
  function applyPose(cam: THREE.PerspectiveCamera, k: Key) {
    cam.position.copy(k.pos);
    cam.up.copy(k.up);
    cam.lookAt(k.target);
    cam.fov = k.fov;
    cam.updateMatrixWorld();
  }
  applyPose(camera, K.hero);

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
  // The projection is a window onto a virtual picture (like the poster's): in the hero that
  // picture is exactly the poster's box; once the plate has grown it is the part of the screen
  // the scenes own (right of the text column, or above the text on stacked layouts).
  const stackedMq = matchMedia('(max-width: 1023px)');
  const narrowMq = matchMedia('(max-width: 767px)');
  type Rect = { x: number; y: number; w: number; h: number };
  const box = { w: 1, h: 1, hero: { x: 0, y: 0, w: 1, h: 1 } as Rect, scene: { x: 0, y: 0, w: 1, h: 1 } as Rect,
    scenes: {} as Record<'dive' | 'fibres' | 'motion' | 'drain', Rect> };
  const lerpRect = (a: Rect, b: Rect, t: number): Rect =>
    ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, w: a.w + (b.w - a.w) * t, h: a.h + (b.h - a.h) * t });
  function layout() {
    const c = host.stage.getBoundingClientRect();
    const w = Math.max(1, Math.round(c.width)), h = Math.max(1, Math.round(c.height));
    renderer.setSize(w, h, false);
    uCanvas.value.set(w, h);
    if (DEBUG) {
      canvas.style.outline = '1px solid red'; canvas.style.outlineOffset = '-1px';
      const r = canvas.getBoundingClientRect();
      console.info('[field] canvas', { x: r.left, y: r.top, w: r.width, h: r.height, buffer: [canvas.width, canvas.height], dpr });
    }
    box.w = w; box.h = h;
    const img = host.poster.getBoundingClientRect();
    box.hero = cap?.full ? { x: w * 0.1, y: h * 0.1, w: w * 0.8, h: h * 0.8 } : { x: img.left - c.left, y: img.top - c.top, w: Math.max(1, img.width), h: Math.max(1, img.height) };
    // v3, M3.7: each scene has its own part of the screen on wide layouts (the CSS sets the words
    // to match): the dive full screen, the fibres in columns 6 to 12, the MRI full width above its
    // words, the drain and the PINN right of their text. Stacked layouts keep the top part.
    const top = { x: 0, y: 0, w, h: h * (narrowMq.matches ? 0.53 : 0.57) };
    box.scenes = stackedMq.matches
      ? { dive: top, fibres: top, motion: top, drain: top }
      : {
        dive: { x: 0, y: 0, w, h },
        fibres: { x: w * 5 / 12, y: 0, w: w * 7 / 12, h },
        motion: { x: 0, y: 0, w, h: h * 0.64 },
        drain: { x: w * 0.27, y: 0, w: w * 0.73, h },
      };
    box.scene = box.scenes.dive;
    // drips fall about a fifth of the stage, toward the band. With the plates stacked, the text
    // plate sits under the heart instead: they fall half as far and stop at the plate's edge
    const stacked = stackedMq.matches;
    const focalHero = (box.hero.h / 2) / Math.tan((K.hero.fov * Math.PI) / 360);
    uFall.value = (h * (stacked ? 0.11 : 0.22)) * 4.3 / focalHero;
    uClip.value = stacked ? 1 : 0;
    uRamp.value = narrowMq.matches ? 24 : stacked ? 44 : 96;   // v5, M17.1: phones only fade at the band's edge
    // the fall clears the whole canvas, also where the scenes own only its upper part
    uFallG.value = 3.6 * Math.max(1, h / box.scenes.drain.h);
    const band = host.stage.querySelector('.band-wrap')?.getBoundingClientRect();
    uBandTop.value = band ? band.top - c.top : 1e6;
    if (story) story.layout();
  }
  function frameCamera(cam: THREE.PerspectiveCamera, k: Key, e: number, lift: number, S: Rect = box.scene) {
    const H = box.hero;
    const x = H.x + (S.x - H.x) * e, w = H.w + (S.w - H.w) * e;
    const hh = H.h + (S.h - H.h) * e, y = H.y + (S.y - H.y) * e - lift * hh;
    applyPose(cam, k);
    cam.aspect = w / hh;
    cam.setViewOffset(w, hh, -x, -y, box.w, box.h);
    cam.updateProjectionMatrix();
    return (hh / 2) / Math.tan((k.fov * Math.PI) / 360);
  }
  function plateRect() {
    if (cap?.full) { uRect.value.set(-1e5, -1e5, 1e5, 1e5); uRadius.value = 0; return; }
    const c = host.stage.getBoundingClientRect(), r = host.probe.getBoundingClientRect();
    uRect.value.set(r.left - c.left, r.top - c.top, r.right - c.left, r.bottom - c.top);
    uRadius.value = parseFloat(getComputedStyle(host.probe).borderTopLeftRadius) || 0;
  }

  // ---------------------------------------------------------------- the story (loaded after the hero runs)
  let story: { layout(): void; update(s: StoryState): void; stop(): void } | null = null;
  interface StoryState { trails: number; depth: number; mri: number; phase: number; pinn: number; pinnLive: boolean; time: number }

  async function loadStory() {
    const sc = await fetch('/data/scenes.json').then((r) => r.json());
    const wallFiles = manifest.wall.files.slice(0, host.phone ? 1 : 2);
    const [motionRaw, ...wallRaw] = await Promise.all([
      fetchBytes(sc.motion.file, undefined, '/data/'),
      ...wallFiles.map((f) => fetchBytes(f.file)),
    ]);

    // the fibre trails: every trail flows the same way round (a direction at +10 degrees of helix
    // angle is never perpendicular to a fibre between -60 and +80)
    const axis = v3(A.axis).normalize();
    const free = v3(A.freeWall).addScaledVector(axis, -v3(A.freeWall).dot(axis)).normalize();
    const circ = new THREE.Vector3().crossVectors(axis, free);
    const flowRef = circ.clone().multiplyScalar(Math.cos(0.1745)).addScaledVector(axis, Math.sin(0.1745));
    const nW = wallFiles.reduce((a, f) => a + f.count, 0);
    const wall: Wall = { pos: new Float32Array(nW * 3), tan: new Float32Array(nW * 3), rho: new Float32Array(nW), count: nW };
    wallFiles.forEach((f, i) => decodeWall(wallRaw[i], f.count, wall, f.first, [flowRef.x, flowRef.y, flowRef.z]));
    const uDepth = uniform(1), uTrails = uniform(0), uWallSp = uniform(sc.fibres.spacing);
    const aW = instancedBufferAttribute(new THREE.InstancedBufferAttribute(wall.pos, 3));
    const aT = instancedBufferAttribute(new THREE.InstancedBufferAttribute(wall.tan, 3));
    const aR = instancedBufferAttribute(new THREE.InstancedBufferAttribute(wall.rho, 1));
    // v4, M12.2: each trail's colour in the diverging map of its helix angle (Cold outside, Ice at
    // 0 degrees, Accent inside); used on Night only, like the PINN's accent
    const helixAt = makeHelixAt(manifest.helix.rho, manifest.helix.deg);
    const heat = new Float32Array(nW * 3), hc = new THREE.Color();
    for (let i = 0; i < nW; i++) {
      const [r, g, b] = diverge(helixAt(wall.rho[i]));
      hc.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
      heat[i * 3] = hc.r; heat[i * 3 + 1] = hc.g; heat[i * 3 + 2] = hc.b;
    }
    const aHeat = instancedBufferAttribute(new THREE.InstancedBufferAttribute(heat, 3));
    const wid = float(instanceIndex);
    // a conveyor: every dot moves one spacing along its fibre and hands over to the next one, so
    // the trail flows without any dot blinking
    const phi = fract(uTime.mul(1.3).sub(dot(aW, aT).div(uWallSp)));
    const wallMat = new THREE.PointsNodeMaterial({ sizeAttenuation: false, transparent: false, alphaToCoverage: true });
    // the comb: dots within reach of the pointer move with it, by an amount that springs back when
    // it stops (computed from the pointer alone, so no dot keeps any state)
    const onFibre = aW.add(aT.mul(uWallSp.mul(phi.sub(0.5))));
    const clipW = cameraProjectionMatrix.mul(modelViewMatrix.mul(vec4(onFibre, 1)));
    const ndcW = clipW.xy.div(clipW.w);
    const pxW = vec2(ndcW.x.mul(0.5).add(0.5).mul(uCanvas.x), float(0.5).sub(ndcW.y.mul(0.5)).mul(uCanvas.y));
    const reach = smoothstep(uCombR, 0, length(pxW.sub(uPtr)));
    const pushPx = uPtrV.mul(reach);
    wallMat.positionNode = onFibre.add(uCamRight.mul(pushPx.x).sub(uCamUp.mul(pushPx.y)).mul(clipW.w.div(uFocal)));
    const depth = uDepth.sub(aR);                                 // > 0: deeper than the current layer
    const layerVis = smoothstep(-0.05, -0.02, depth).mul(float(1).sub(smoothstep(0.13, 0.17, depth)));
    const th = float(1).sub(aR).mul(0.55).add(hash(wid.add(5)).mul(0.1));
    const grow = smoothstep(th, th.add(0.35), uTrails);
    // the patch is cut from the wall by a range of coordinates, so its edges were straight: an
    // elliptical falloff in the wall's own frame (around the axis, along it), each trail dot meeting
    // it at its own distance, rounds the patch off into the dots
    const cen = new THREE.Vector3();
    for (let i = 0; i < nW; i++) cen.x += wall.pos[i * 3], cen.y += wall.pos[i * 3 + 1], cen.z += wall.pos[i * 3 + 2];
    cen.multiplyScalar(1 / Math.max(1, nW));
    const ext = (dir: THREE.Vector3) => {
      const v: number[] = [];
      for (let i = 0; i < nW; i += 7) v.push(Math.abs((wall.pos[i * 3] - cen.x) * dir.x + (wall.pos[i * 3 + 1] - cen.y) * dir.y + (wall.pos[i * 3 + 2] - cen.z) * dir.z));
      v.sort((a, b) => a - b);
      return v[Math.floor(v.length * 0.98)] || 1;
    };
    const uPatchC = uniform(cen), uPatchA = uniform(axis.clone().divideScalar(ext(axis))), uPatchB = uniform(circ.clone().divideScalar(ext(circ)));
    const rel = aW.sub(uPatchC);
    const ell = length(vec2(dot(rel, uPatchA), dot(rel, uPatchB)));
    const patchEdge = smoothstep(1.02, 0.62, ell.add(hash(wid.add(77)).mul(0.22)));
    wallMat.sizeNode = min(float((0.25 / mmpu) * DOT * (host.phone ? 1.15 : 1)).mul(uFocal).div(positionView.z.negate()), 20)
      .mul(clamp(float(1).sub(depth.div(0.16)), 0.22, 1)).mul(layerVis).mul(grow).mul(patchEdge).mul(clearOfText())
      .mul(blurOf(1).mul(1.5).add(1));
    wallMat.colorNode = mix(placeColour(), aHeat, uNight);
    wallMat.opacityNode = dofAlpha(blurOf(1)).mul(fogOf());
    const wallMesh = new THREE.Sprite(wallMat);
    wallMesh.count = nW;
    wallMesh.frustumCulled = false;
    wallMesh.renderOrder = 1;
    wallMesh.visible = false;

    // the MRI, as material points on the four-chamber plane
    const M = sc.motion, F = M.frames, N = M.dots;
    const { rest, tex } = decodeMotion(motionRaw, N, F);
    const motionTex = new THREE.DataTexture(tex, F, N, THREE.RGBAFormat, THREE.FloatType);
    motionTex.minFilter = motionTex.magFilter = THREE.NearestFilter;
    motionTex.needsUpdate = true;
    const uO = uniform(v3(M.origin)), uU = uniform(v3(M.u)), uV = uniform(v3(M.v));
    uPlaneN.value.copy(v3(M.normal)); uPlaneC.value.copy(v3(M.centre));
    const uMri = uniform(0), uPhase = uniform(0);
    const pitchW = M.pitch * v3(M.u).length();
    // the scan's base and apex (the landmarks tools/bake_posters.py maps onto the mesh), for the handle
    const imgPt = (x: number, y: number) => v3(M.origin).addScaledVector(v3(M.u), x).addScaledVector(v3(M.v), y);
    const baseW = imgPt(195, 220), apexW = imgPt(375, 100);
    // the camera for this scene, from the slice itself: square to it, the scan's own "up" as up,
    // the slice's centre as target, at the distance that fits it in the scenes' part of the screen,
    // then turned a little so the cut heart around it reads in depth
    const Uw = v3(M.u), Vw = v3(M.v), Ow = v3(M.origin);
    let mu = 0, mv = 0, umin = Infinity, umax = -Infinity, vmin = Infinity, vmax = -Infinity;
    for (let i = 0; i < N; i++) {
      const a = rest[i * 2], b = rest[i * 2 + 1];
      mu += a; mv += b; umin = Math.min(umin, a); umax = Math.max(umax, a); vmin = Math.min(vmin, b); vmax = Math.max(vmax, b);
    }
    mu /= N; mv /= N;
    const sliceCentre = Ow.clone().addScaledVector(Uw, (umin + umax) / 2).addScaledVector(Vw, (vmin + vmax) / 2);
    const sliceW = (umax - umin) * Uw.length(), sliceH = (vmax - vmin) * Vw.length();
    function motionKey() {
      const fov = 30, tan = Math.tan((fov * Math.PI) / 360);
      const S = box.scenes.motion, aspect = S.w / S.h;
      // on wide screens closer: the scan's black border (dropped by the tone curve) may leave the
      // frame, so the heart itself spans the width (v3, M3.7)
      const D = Math.max((sliceH / 0.8) / (2 * tan), (sliceW / 0.86) / (2 * tan * aspect)) * (stackedMq.matches ? 1 : 0.72);
      const up = Vw.clone().normalize().negate();
      const nrm = v3(M.normal).normalize();
      const right = new THREE.Vector3().crossVectors(nrm.clone().negate(), up).normalize();
      const eye = nrm.clone().multiplyScalar(D)
        .applyAxisAngle(up, 0.3)                                  // from a little to the side
        .applyAxisAngle(right, -0.16);                            // and a little above
      K.motion = { pos: sliceCentre.clone().add(eye), target: sliceCentre.clone(), up, fov, focus: sliceCentre.clone() };
    }
    motionKey();
    void mu; void mv;
    const at = Fn(([node, restUv, phase]: any[]) => {
      const fk = fract(phase).mul(F);
      const k0 = floor(fk);
      const row = int(node);
      const a = textureLoad(motionTex, ivec2(int(k0), row));
      const b = textureLoad(motionTex, ivec2(int(mod(k0.add(1), float(F))), row));
      const m = mix(a, b, fk.sub(k0));
      const xy = restUv.add(m.xy);
      return vec4(uO.add(uU.mul(xy.x)).add(uV.mul(xy.y)).add(uPlaneN.mul(0.006)), m.z);
    });
    const nodeIdx = new Float32Array(N).map((_, i) => i);
    const aNode = instancedBufferAttribute(new THREE.InstancedBufferAttribute(nodeIdx, 1));
    const aRest = instancedBufferAttribute(new THREE.InstancedBufferAttribute(rest, 2));
    const mriMat = new THREE.PointsNodeMaterial({ sizeAttenuation: false, transparent: false, alphaToCoverage: true });
    const here = at(aNode, aRest, uPhase);
    mriMat.positionNode = here.xyz;
    // blood is bright on this MRI and muscle dark: the curve drops the grey around the heart so
    // the four chambers read, with the walls and the septum as the gaps between them
    const tone = clamp(here.w.sub(0.27).div(0.33), 0, 1);
    const mth = hash(float(instanceIndex).add(77)).mul(0.5);
    mriMat.sizeNode = float(pitchW * 0.5 * 0.9 * DOT).mul(uFocal).div(positionView.z.negate())
      .mul(sqrt(tone)).mul(smoothstep(mth, mth.add(0.5), uMri)).mul(clearOfText());
    mriMat.colorNode = placeColour();
    mriMat.opacityNode = roundDot();
    const mriMesh = new THREE.Sprite(mriMat);
    mriMesh.count = N;
    mriMesh.frustumCulled = false;
    mriMesh.renderOrder = 3;
    mriMesh.visible = false;

    // comets: the dots that move most, each with four ghosts behind it along its own path, in
    // Ice over a Plate halo that cuts them out of the MRI
    const C: number[] = M.comets, TRAILS = 5;
    const cNode = new Float32Array(C.length * TRAILS), cRest = new Float32Array(C.length * TRAILS * 2), cK = new Float32Array(C.length * TRAILS);
    C.forEach((node, i) => {
      for (let k = 0; k < TRAILS; k++) {
        const j = i * TRAILS + k;
        cNode[j] = node; cRest[j * 2] = rest[node * 2]; cRest[j * 2 + 1] = rest[node * 2 + 1]; cK[j] = k;
      }
    });
    const aCN = instancedBufferAttribute(new THREE.InstancedBufferAttribute(cNode, 1));
    const aCR = instancedBufferAttribute(new THREE.InstancedBufferAttribute(cRest, 2));
    const aCK = instancedBufferAttribute(new THREE.InstancedBufferAttribute(cK, 1));
    const uComet = uniform(1);
    const cometPos = at(aCN, aCR, uPhase.sub(aCK.mul(0.035))).xyz;
    const cometR = float(4.4).sub(aCK.mul(0.62)).mul(uComet).mul(smoothstep(0.5, 1, uMri));
    const mkComet = (halo: boolean) => {
      const m = new THREE.PointsNodeMaterial({ sizeAttenuation: false, transparent: false, alphaToCoverage: true, depthTest: false });
      m.positionNode = cometPos;
      m.sizeNode = (halo ? cometR.add(2.2) : cometR).mul(DOT).mul(step(0.01, cometR)).mul(clearOfText());
      m.colorNode = halo ? uGround : uHi;
      m.opacityNode = roundDot();
      const s = new THREE.Sprite(m);
      s.count = C.length * TRAILS; s.frustumCulled = false; s.renderOrder = halo ? 4 : 5; s.visible = false;
      return s;
    };
    const haloMesh = mkComet(true), cometMesh = mkComet(false);
    scene.add(wallMesh, mriMesh, haloMesh, cometMesh);

    // the drain: the collocation set lands where the PINN poster draws its grid
    const D = sc.drain;
    const gridCam = new THREE.PerspectiveCamera();
    const pinnImg = host.stage.querySelector<HTMLImageElement>('.layer-pinn img');
    function layoutGrid() {
      for (let i = 0; i < cell.length; i++) cell[i] = 0;
      if (!pinnImg) return;
      const g = narrowMq.matches ? D.mobile : D.desktop;
      const c = host.stage.getBoundingClientRect(), b = pinnImg.getBoundingClientRect();
      const [pw, ph] = g.poster;
      const s = Math.min(b.width / pw, b.height / ph);
      const op = getComputedStyle(pinnImg).objectPosition.split(' ').map((v) => parseFloat(v) / 100);
      const ox = b.left - c.left + (b.width - pw * s) * (op[0] ?? 0.5);
      const oy = b.top - c.top + (b.height - ph * s) * (op[1] ?? 0.5);
      const [fx0, fx1, fy0, fy1] = g.box;
      const pitch = (fx1 - fx0) * pw / (g.nx - 1);
      // the camera as it will be when they land
      frameCamera(gridCam, K.drain, 1, liftOf(), box.scenes.drain);
      const fwd = new THREE.Vector3(); gridCam.getWorldDirection(fwd);
      const planeD = K.drain.target.clone().sub(gridCam.position).dot(fwd);
      const v = new THREE.Vector3(), dir = new THREE.Vector3();
      // the landing dots: level-0 dots facing the camera (they exist at every level), in random order
      const n0 = levels[0].count, toCam = new THREE.Vector3(), cand: number[] = [];
      for (let i = 0; i < n0; i++) {
        toCam.set(gridCam.position.x - dots.pos[i * 3], gridCam.position.y - dots.pos[i * 3 + 1], gridCam.position.z - dots.pos[i * 3 + 2]);
        if (toCam.x * dots.nrm[i * 3] + toCam.y * dots.nrm[i * 3 + 1] + toCam.z * dots.nrm[i * 3 + 2] > 0) cand.push(i);
      }
      let seedR = 1860;
      const rnd = () => ((seedR = (seedR * 16807) % 2147483647) / 2147483647);
      for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [cand[i], cand[j]] = [cand[j], cand[i]]; }
      const total = Math.min(g.nx * g.nt, cand.length);
      uGridNx.value = g.nx;
      uCellR.value = pitch * 0.5 * 0.92 * s * DOT;
      gridN = g.nx * g.nt;
      if (!pinnStarted) for (let k = 0; k < g.nx * g.nt; k++) resData[k * 4] = g.size[k] / 255;
      resTex.needsUpdate = true;
      for (let k = 0; k < total; k++) {
        const row = Math.floor(k / g.nx), col = k % g.nx;
        const sx = ox + (fx0 * pw + col * pitch) * s;
        const sy = oy + (fy1 * ph - row * (fy1 - fy0) * ph / (g.nt - 1)) * s;
        v.set((sx / box.w) * 2 - 1, 1 - (sy / box.h) * 2, 0.5).unproject(gridCam);
        dir.subVectors(v, gridCam.position).normalize();
        const t = planeD / dir.dot(fwd);
        const i = cand[k];
        cell[i * 4] = gridCam.position.x + dir.x * t;
        cell[i * 4 + 1] = gridCam.position.y + dir.y * t;
        cell[i * 4 + 2] = gridCam.position.z + dir.z * t;
        cell[i * 4 + 3] = k + 1;
      }
      cellAttr.needsUpdate = true;
      // the same plane, for the live PINN's u(x, t) row and labels
      const unproject = (sx: number, sy: number, out: THREE.Vector3) => {
        out.set((sx / box.w) * 2 - 1, 1 - (sy / box.h) * 2, 0.5).unproject(gridCam);
        dir.subVectors(out, gridCam.position).normalize();
        return out.copy(gridCam.position).addScaledVector(dir, planeD / dir.dot(fwd));
      };
      const grid: Grid = {
        nx: g.nx, nt: g.nt, pitch: pitch * s, narrow: narrowMq.matches,
        x0: ox + fx0 * pw * s, x1: ox + (fx0 * pw + (g.nx - 1) * pitch) * s,
        yBottom: oy + fy1 * ph * s, yTop: oy + fy0 * ph * s,
        unproject,
      };
      pinn.layout(grid);
      pinnStarted = true;
      // the fall: "down" is the drain camera's down, heights measured along it
      uUp.value.copy(K.drain.up);
      let lo = Infinity, hi = -Infinity;
      for (let i = 0; i < n0; i++) {
        const h = dots.pos[i * 3] * K.drain.up.x + dots.pos[i * 3 + 1] * K.drain.up.y + dots.pos[i * 3 + 2] * K.drain.up.z;
        lo = Math.min(lo, h); hi = Math.max(hi, h);
      }
      uUpMin.value = lo; uUpMax.value = hi;
    }
    // scene 6: the live PINN on the landed dots
    let pinnStarted = false;
    const pinn = createPinnScene({
      scene, stage: host.stage, storyEl, res: { data: resData, tex: resTex },
      nodes: { ice: uIce, roundDot: () => roundDot(), clearOfText: () => clearOfText() },
      kick: () => { needsFrame = true; kick(); },
    });
    // "drag the base toward the apex: that's systole"
    const baseHandle = (() => {
      const el = storyEl?.querySelector<HTMLElement>('.base-handle') ?? null;
      const ES = 0.52;                     // end-systole, as a fraction of the cycle from end-diastole
      let v = 0, vel = 0, held = false, lastUse = -1e9, shown = false;
      let clock = 0, lastPhase = 0, wasOverride = false;
      const b = new THREE.Vector3(), a = new THREE.Vector3();
      const scr = { bx: 0, by: 0, ax: 0, ay: 0 };
      const toScreen = (w: THREE.Vector3, out: THREE.Vector3) => {
        out.copy(w).project(camera);
        return { x: (out.x * 0.5 + 0.5) * box.w, y: (0.5 - out.y * 0.5) * box.h };
      };
      const set = (nv: number) => {
        v = Math.max(0, Math.min(1, nv)); lastUse = performance.now();
        if (el) {
          el.setAttribute('aria-valuenow', String(Math.round(v * 100)));
          el.setAttribute('aria-valuetext', v < 0.05 ? 'End of diastole: the heart at its fullest' : v > 0.95 ? 'End of systole: the heart at its emptiest' : `${Math.round(v * 100)}% of the way to systole`);
        }
        needsFrame = true; kick();
      };
      if (el) {
        el.addEventListener('keydown', (e) => {
          const k = e.key;
          if (k === 'ArrowUp' || k === 'ArrowRight') set(v + 0.1);
          else if (k === 'ArrowDown' || k === 'ArrowLeft') set(v - 0.1);
          else if (k === 'Home') set(0);
          else if (k === 'End') set(1);
          else return;
          e.preventDefault();
        });
        el.addEventListener('pointerdown', (e) => { held = true; try { el.setPointerCapture(e.pointerId); } catch { /* */ } e.preventDefault(); });
        el.addEventListener('pointermove', (e) => {
          if (!held) return;
          const r = host.stage.getBoundingClientRect();
          const px = e.clientX - r.left, py = e.clientY - r.top;
          const ax = scr.ax - scr.bx, ay = scr.ay - scr.by, L = Math.hypot(ax, ay) || 1;
          set(((px - scr.bx) * ax + (py - scr.by) * ay) / (L * L * 0.35));
        });
        const up = () => { held = false; lastUse = performance.now(); };
        el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
      }
      return {
        /** the MRI's phase: its own loop, unless the base is being held or was just let go */
        phase(loop: number, mri: number) {
          const now = performance.now();
          const live = mri > 0.6;
          if (el && live !== shown) { shown = live; el.hidden = !live; }
          // let go: the base springs back to diastole, then the loop carries on from there
          if (!held && now - lastUse > 1500 && v > 0) { vel += (-v * 60 - vel * 12) / 60; v = Math.max(0, v + vel / 60); if (v < 0.002) { v = 0; vel = 0; } }
          const override = held || v > 0 || now - lastUse < 1500;
          if (override) { wasOverride = true; lastPhase = ES * v; }
          else {
            if (wasOverride) { wasOverride = false; clock = loop; }       // resume from end-diastole
            lastPhase = ((loop - clock) % 1 + 1) % 1;
          }
          if (el && live) {
            const pb = toScreen(baseW, b), pa = toScreen(apexW, a);
            scr.bx = pb.x; scr.by = pb.y; scr.ax = pa.x; scr.ay = pa.y;
            // the handle sits on the base, which descends about 13% of the long axis at systole
            const x = pb.x + (pa.x - pb.x) * 0.13 * v, y = pb.y + (pa.y - pb.y) * 0.13 * v;
            el.style.transform = `translate(${x}px, ${y}px)`;
            // on phones the text scrolls up across the scene: the handle (knob and label) steps
            // aside while it would sit on the words, unless it is being held or has the focus
            const st = host.stage.getBoundingClientRect();
            const hx0 = st.left + x - 22, hy0 = st.top + y - 22, hx1 = hx0 + 120, hy1 = hy0 + 44;
            const onText = koEls.some((t) => {
              const r = t.getBoundingClientRect();
              return r.width > 0 && hx1 > r.left && hx0 < r.right && hy1 > r.top && hy0 < r.bottom;
            });
            const away = onText && !held && document.activeElement !== el;
            if (away !== (el.dataset.away === '')) el.toggleAttribute('data-away', away);
          }
          return lastPhase;
        },
      };
    })();
    const uCometUnit = Math.min(box.w, box.h) / 900;
    uComet.value = Math.max(0.7, uCometUnit);

    story = {
      layout() { motionKey(); layoutGrid(); uComet.value = Math.max(0.7, Math.min(box.w, box.h) / 900); },
      update(s: StoryState) {
        uTrails.value = s.trails; uDepth.value = s.depth; uMri.value = s.mri;
        uPhase.value = baseHandle.phase(s.phase, s.mri);
        wallMesh.visible = s.trails > 0.001;
        mriMesh.visible = haloMesh.visible = cometMesh.visible = s.mri > 0.001;
        pinn.update(s.pinn, s.pinnLive, s.time);
      },
      // the canvas stopped (scrolled past, or jumped away): its DOM overlays go with it
      stop() { pinn.update(0, false, 0); baseHandle.phase(0, 0); },
    };
    layoutGrid();
    // compile every scene's pipeline now, while nothing depends on it, not on first sight mid-scroll
    const later = [wallMesh, mriMesh, haloMesh, cometMesh];
    later.forEach((m) => { m.visible = true; });
    try { await renderer.compileAsync(scene, camera); } catch { /* compiled on first use instead */ }
    later.forEach((m) => { m.visible = false; });
    host.stage.dataset.scenes = '';
    storyEl?.setAttribute('data-scenes', '');
    // the posters fade out under the live dots (0.6 s), then stop being painted at all
    setTimeout(() => { host.stage.dataset.scenesSettled = ''; }, 700);
    needsFrame = true; kick();
    LOG('story ready', nW, 'trail dots,', N, 'MRI dots,', C.length, 'comets');
  }

  layout(); plateRect();
  new ResizeObserver(() => { layout(); plateRect(); needsFrame = true; kick(); }).observe(host.stage);

  // ---------------------------------------------------------------- the beat and its state
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // the light is in view space (the dots' normals are): it turns about the view's vertical
  const LIGHT0 = uLight.value.clone(), VIEW_UP = new THREE.Vector3(0, 1, 0);
  let sweepT = 0;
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

  // ---------------------------------------------------------------- where the story is
  let progress = 0;
  let T: Timeline | null = null;
  // lift: the drain frames the heart higher, so it falls into the grid below it
  const liftOf = () => (stackedMq.matches ? 0.1 : 0.14);
  const TURN = -14, SWAY = 4;                     // degrees (v5, M18.1)
  function storyAt(p: number) {
    const L = T?.live;
    const expand = T ? ease(ramp(p, T.expand)) : 0;
    if (!L || !story) {
      frameCameraHero(expand);
      return { hold: 0, trails: 0, depth: 1, mri: 0, cut: 0, surf: 1, part: 0, drain: 0, pinn: 0, pinnLive: false, hero: true, dof: 0 };
    }
    const back = ease(ramp(p, L.back)), out = ease(ramp(p, L.out));
    lerpKey(K.hero, K.dive, ease(ramp(p, L.dive)));
    const a = { ...pose, pos: pose.pos.clone(), target: pose.target.clone(), up: pose.up.clone(), focus: pose.focus.clone() };
    lerpKey(a, K.fibres, ease(ramp(p, L.fibresCam)));
    const b = { ...pose, pos: pose.pos.clone(), target: pose.target.clone(), up: pose.up.clone(), focus: pose.focus.clone() };
    lerpKey(b, K.motion, back);
    const c = { ...pose, pos: pose.pos.clone(), target: pose.target.clone(), up: pose.up.clone(), focus: pose.focus.clone() };
    lerpKey(c, K.drain, out);
    const Sc = box.scenes;
    if (Sc.dive) {
      let r = Sc.dive;
      r = lerpRect(r, Sc.fibres, ease(ramp(p, L.fibresCam)));
      r = lerpRect(r, Sc.motion, back);
      box.scene = lerpRect(r, Sc.drain, out);
    }
    // v5, M18.1: the heart turns as the story scrolls, so its dots read as an object (the kinetic
    // depth effect): 0° at the hero, TURN by the end of the fibres' camera move, back to 0° as the
    // MRI comes in (it is a flat slice). At the hero it also sways SWAY degrees on a 24 s clock,
    // faded in over its first 2 s so the hand-over from the poster stays invisible. Positions stay
    // a function of the scroll and the clock. Captures and reduced motion keep today's camera.
    if (!cap && !reduced) {
      const sway = SWAY * Math.sin((2 * Math.PI * st.t) / 24) * Math.min(1, st.t / 2) * (1 - ease(ramp(p, L.dive)));
      const yaw = TURN * ease(ramp(p, [L.dive[0], L.fibresCam[1]])) * (1 - back) + sway;
      if (yaw) {
        const rad = THREE.MathUtils.degToRad(yaw);
        for (const v of [pose.pos, pose.target, pose.focus]) v.sub(heartC).applyAxisAngle(pose.up, rad).add(heartC);
      }
    }
    uFocal.value = frameCamera(camera, pose, expand, liftOf() * out);
    const through = ease(ramp(p, L.through));
    return {
      hold: ease(ramp(p, L.hold)),
      part: 0.38 * ease(ramp(p, L.dive)) * (1 - back),
      surf: Math.min(1, 1 - through + back),
      trails: through * (1 - back),
      depth: T ? 1 - ramp(p, T.helix) : 1,
      cut: ease(ramp(p, L.cut)) * (1 - out),
      mri: ease(ramp(p, L.mri)) * (1 - out),
      drain: ramp(p, L.fall),
      pinn: ramp(p, [L.fall[0] + (L.fall[1] - L.fall[0]) * 0.7, L.fall[1]]) * (1 - ramp(p, L.exit)),
      pinnLive: p >= L.fall[1] - 0.004 && p < L.exit[0],
      hero: p < L.dive[0],
      dof: ease(ramp(p, L.dive)) * (1 - out),         // back at the hero's distance for the drain: no blur, no fog
    };
  }
  const GC = Object.fromEntries(Object.entries(GROUNDS).map(([k, g]) =>
    [k, { bg: new THREE.Color(g.bg), dot: new THREE.Color(g.dot), hi: new THREE.Color(g.hi) }])) as Record<Ground, { bg: THREE.Color; dot: THREE.Color; hi: THREE.Color }>;
  function groundAt(p: number) {
    const G: [number, Ground][] | undefined = cap?.ground ? [[0, cap.ground]] : T?.grounds;
    let a: Ground = 'plate', b: Ground = 'plate', f = 0;
    if (G && G.length) {
      let i = 0;
      while (i < G.length - 1 && p > G[i + 1][0]) i++;
      const [p0, g0] = G[i], [p1, g1] = G[Math.min(i + 1, G.length - 1)];
      a = g0; b = g1; f = p1 > p0 ? clamp01((p - p0) / (p1 - p0)) : 0;
    }
    uIn.value.copy(GC[a].dot).lerp(GC[b].dot, f);
    uGround.value.copy(GC[a].bg).lerp(GC[b].bg, f);
    uHi.value.copy(GC[a].hi).lerp(GC[b].hi, f);
    uNight.value = (a === 'night' ? 1 - f : 0) + (b === 'night' ? f : 0);
    const gs = uGround.value.clone().convertLinearToSRGB();
    uGroundL.value = (gs.r + gs.g + gs.b) / 3;
  }
  function frameCameraHero(expand: number) {
    uFocal.value = frameCamera(camera, K.hero, expand, 0);
  }

  // ---------------------------------------------------------------- the comb (hover devices)
  const comb = { x: -1e5, y: -1e5, dx: 0, dy: 0, amp: 0, vel: 0, moved: 0 };
  function combTo(x: number, y: number) {
    const dx = x - comb.x, dy = y - comb.y, l = Math.hypot(dx, dy);
    if (l > 0.5 && l < 200) { comb.dx = comb.dx * 0.7 + (dx / l) * 0.3; comb.dy = comb.dy * 0.7 + (dy / l) * 0.3; }
    comb.x = x; comb.y = y; comb.moved = performance.now();
  }
  if (matchMedia('(hover: hover)').matches) {
    addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      const r = host.stage.getBoundingClientRect();
      combTo(e.clientX - r.left, e.clientY - r.top);
    }, { passive: true });
  }
  // v5, M17.2: a finger combs too, but only a sideways drag (a vertical one scrolls the page, and
  // nothing here calls preventDefault). The last few moves decide which it is.
  const touchPath: { x: number; y: number }[] = [];
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'touch') return;
    const r = host.stage.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    touchPath.push({ x, y });
    if (touchPath.length > 4) touchPath.shift();
    const a = touchPath[0];
    if (touchPath.length < 2 || Math.abs(x - a.x) < 1.5 * Math.abs(y - a.y)) return;
    combTo(x, y);
  }, { passive: true });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => {
    if ((e as PointerEvent).pointerType === 'touch') { touchPath.length = 0; comb.x = comb.y = -1e5; }
  }, { passive: true });
  function combStep(dt: number, on: boolean) {
    // the push follows the pointer while it moves and springs back, with a small overshoot, when it stops
    const target = on && performance.now() - comb.moved < 90 ? 1 : 0;
    comb.vel += ((target - comb.amp) * 160 - comb.vel * 14) * dt;
    comb.amp += comb.vel * dt;
    const l = Math.hypot(comb.dx, comb.dy) || 1;
    uPtr.value.set(comb.x, comb.y);
    uPtrV.value.set((comb.dx / l) * 26 * comb.amp, (comb.dy / l) * 26 * comb.amp);
    return Math.abs(comb.amp) > 0.002 || target > 0;
  }

  // ---------------------------------------------------------------- the text the dots make room for
  const storyEl = host.stage.closest<HTMLElement>('#story');
  const koEls = storyEl ? [...storyEl.querySelectorAll<HTMLElement>('.beat-scene .beat-text')] : [];
  function knockOut(on: boolean) {
    let k = 0;
    if (on && narrowMq.matches && koEls.length) {
      // v5, M17.1: on phones the words pass behind the scene's band, so the dots only make room
      // for the band's lower edge: everything from the words' sticky line down
      const c = host.stage.getBoundingClientRect();
      const line = parseFloat(getComputedStyle(koEls[0]).top) || c.height * 0.54;
      uKO[k++].value.set(-1e4, line, 1e4, 1e5);
    } else if (on) {
      const c = host.stage.getBoundingClientRect();
      for (const el of koEls) {
        if (k >= uKO.length) break;
        const r = el.getBoundingClientRect();
        if (r.bottom < 0 || r.top > c.height || r.width === 0) continue;
        uKO[k++].value.set(r.left - c.left, r.top - c.top, r.right - c.left, r.bottom - c.top);
      }
    }
    for (; k < uKO.length; k++) uKO[k].value.copy(OFF);
  }

  // ---------------------------------------------------------------- loop
  let active = true, running = false, last = 0, needsFrame = true, drawn = false;
  const ft: number[] = [];
  let tierTimer = performance.now(), stepped = false;

  function frame(now: number) {
    // a capture holds the clock: every frame is the same frame
    const dt = cap ? 0 : last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    if (!active || document.hidden) { running = false; last = 0; return; }

    if (cap) { st.t = cap.t; st.phase = (cap.t * st.bpm / 60) % 1; sweepT = cap.t; }
    else if (!st.paused) {
      if (!st.fib) st.bpm += (60 - st.bpm) * (1 - Math.exp(-dt / 4));
      st.t += dt;
      st.phase = (st.phase + dt * st.bpm / 60) % 1;
    }
    const S = storyAt(progress);
    groundAt(progress);
    const beat = 1 - S.hold;
    let vent = st.paused ? 0 : ventCurve(st.phase), atr = st.paused ? 0 : atrCurve(st.phase);
    if (st.fib && !st.paused) { vent = 0.15 + 0.3 * noise(st.t * 1.7); atr = 0.2 + 0.4 * noise(st.t * 2.9 + 3); }
    // the squeeze is a spring
    st.sqV += ((st.sqTarget - st.sq) * 140 - st.sqV * 16) * dt;
    st.sq += st.sqV * dt;
    uVent.value = vent * beat; uAtr.value = atr * beat; uFib.value = st.fib ? beat : 0;
    uSqueeze.value = Math.max(-0.4, Math.min(1.2, st.sq)) * beat;
    uTime.value = st.t;
    uDrip.value = st.paused || !S.hero || cap?.still ? 0 : 1;
    // v3, M3.4: the key light sweeps 40 degrees round the heart in 12 s and back, only in the
    // hero; it starts where the poster was lit, so the live heart arrives looking like the poster
    if (S.hero && !st.paused && !reduced) sweepT += dt;
    const sweep = (THREE.MathUtils.degToRad(40) * (1 - Math.cos(Math.PI * sweepT / 12))) / 2;
    uLight.value.copy(LIGHT0).applyAxisAngle(VIEW_UP, -sweep);
    grainMesh.visible = !reduced;
    uGrainSeed.value = cap ? 1669 : (uGrainSeed.value + 1) % 4096;
    uCamPos.value.copy(camera.position);
    camera.getWorldDirection(uCamFwd.value);
    uFocusD.value = Math.max(0.05, pose.focus.clone().sub(camera.position).dot(uCamFwd.value));
    uDof.value = S.dof;
    if (S.drain > 0 && gridN) {
      for (let k = 0; k < gridN; k++) resSorted[k] = resData[k * 4];
      const v = resSorted.subarray(0, gridN).sort();
      uResMedian.value = (v[(gridN - 1) >> 1] + v[gridN >> 1]) / 2;
    }
    uPart.value = S.part; uSurf.value = S.surf; uCut.value = S.cut; uDrain.value = S.drain; uDim.value = S.mri;
    occMesh.visible = S.surf > 0.999 && S.cut < 0.001 && S.drain < 0.001;
    dripMesh.visible = S.hero && !cap?.still;
    dotsMesh.visible = S.surf > 0.001;
    story?.update({ trails: S.trails, depth: S.depth, mri: S.mri, phase: (st.t / 1.5) % 1, pinn: S.pinn, pinnLive: S.pinnLive && active && !cap, time: st.t });
    knockOut(!!story && !S.hero);
    uCamRight.value.setFromMatrixColumn(camera.matrixWorld, 0);
    uCamUp.value.setFromMatrixColumn(camera.matrixWorld, 1);
    combStep(dt, S.trails > 0.5);

    const shown = `${Math.round(st.bpm)} bpm`;
    if (shown !== st.shown) {
      st.shown = shown;
      host.readout.textContent = shown;
      hit.setAttribute('aria-valuenow', String(Math.round(st.bpm)));
      hit.setAttribute('aria-valuetext', `${Math.round(st.bpm)} beats per minute${st.fib ? ', fibrillating' : ''}`);
    }
    const stretch = Math.round((75 - 13 * vent * beat) * 2) / 2;
    if (stretch !== lastStretch && !reduced) { host.name.style.fontStretch = `${stretch}%`; lastStretch = stretch; }

    plateRect();
    renderer.render(scene, camera);
    if (!drawn) {
      drawn = true;
      canvas.dataset.live = ''; host.stage.dataset.live = ''; (window as any).__heartReady = true; (window as any).__fieldReady = true;
      // the story's data waits until the hero has drawn and the page is idle again
      if (cap) loadStoryOnce();
      else 'requestIdleCallback' in window ? requestIdleCallback(loadStoryOnce, { timeout: 3000 }) : setTimeout(loadStoryOnce, 1200);
    }

    // detail: upgrade on idle when frames are cheap, step down when they are not
    ft.push(dt * 1000); if (ft.length > 120) ft.shift();
    const avg = ft.reduce((a, b) => a + b, 0) / ft.length;
    if (cap) { /* a capture keeps every level */ }
    else if (!stepped && !loading && level < maxLevel && now - tierTimer > (host.phone ? 2000 : 6000) && ft.length > 60 && avg < (host.phone ? 20 : 16)) {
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
  let storyP: Promise<void> | null = null;
  function loadStoryOnce() {
    storyP ??= loadStory().catch((e) => console.warn('The live scenes are unavailable; their posters stay.', e));
    return storyP;
  }
  // v3, M5.2: resolves once every level is in, the story's data too if asked, and two frames
  // have been drawn from them
  async function captureReady(needStory: boolean) {
    while (level < maxLevel) { if (!loading) upgrade(); await new Promise((r) => setTimeout(r, 50)); }
    onLevel();
    if (needStory) { while (!drawn) await new Promise((r) => setTimeout(r, 50)); await loadStoryOnce(); story?.layout(); }
    for (let i = 0; i < 3; i++) { needsFrame = true; kick(); await new Promise((r) => requestAnimationFrame(r)); }
  }
  document.addEventListener('visibilitychange', kick);
  hit.addEventListener('pointerdown', kick);
  hit.addEventListener('keydown', kick);

  // desktops load the 80k level straight away (the first frame is drawn from the 30k one);
  // 200k follows on idle once frames are cheap; phones get 80k only if the first seconds hold 50 fps
  if (!host.phone) upgrade();
  // the first frame's pipelines compile off the main thread before it is drawn: compiled on first
  // use, they froze the page for a quarter of a second just as the heart came alive
  try { await renderer.compileAsync(scene, camera); } catch { /* compiled on first use instead */ }
  kick();

  return {
    setActive(on: boolean) { if (on !== active) { active = on; if (on) kick(); else story?.stop(); } },
    setProgress(p: number, t: Timeline) { if (p !== progress || t !== T) { progress = p; T = t; needsFrame = true; kick(); } },
    get scenes() { return !!story; },
    captureReady,
    /** capture mode: another frame without reloading, at time t and/or yaw degrees */
    async captureSet(o: { t?: number; yaw?: number }) {
      if (!cap) return;
      if (o.t !== undefined) cap.t = o.t;
      if (o.yaw !== undefined) applyYaw(o.yaw);
      for (let i = 0; i < 3; i++) { needsFrame = true; kick(); await new Promise((r) => requestAnimationFrame(r)); }
    },
  };
}
