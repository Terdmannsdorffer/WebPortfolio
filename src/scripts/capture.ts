/* v3, M5.2: capture mode, for renders and share images made from the site itself.
   ?capture=<state>&w=<px>&h=<px>&t=<seconds>[&mesh=<id>][&p=<0..1>][&yaw=<deg>][&full=1]
   The page scrolls to the state, hides every word and control, holds the field's clock at t,
   seeds its randomness, loads every level of detail, draws, and then sets
   window.__captureReady = true. scripts/capture.mjs drives it. States: hero, dive, fibres, motion,
   pinn (the home page's story); p overrides the state's scroll position. mesh=<id> reads the heart
   from /data/atlas/<id>/ instead of /data/heart/ (data that tools build for the atlas plates).
   yaw turns the hero camera round the heart (degrees, about the view's up); full=1 lets the hero
   fill the window on Plate instead of sitting in its plate. ground=plate|night|paper holds one
   ground (paper: ink dots, the print material); still=1 stops the drips. Once ready,
   window.__captureFrame({ t, yaw }) draws another frame without a reload. */
export interface Capture { state: string; w: number; h: number; t: number; mesh: string | null; p: number | null; yaw: number; full: boolean;
  ground: 'plate' | 'night' | 'paper' | null; still: boolean }

export const STATES = ['hero', 'dive', 'fibres', 'motion', 'pinn'] as const;

function parse(): Capture | null {
  const q = new URLSearchParams(location.search);
  const state = q.get('capture');
  if (!state) return null;
  const num = (k: string, d: number) => { const v = Number(q.get(k)); return q.has(k) && Number.isFinite(v) ? v : d; };
  const mesh = q.get('mesh');
  return {
    state, w: num('w', innerWidth), h: num('h', innerHeight), t: num('t', 0),
    mesh: mesh && /^[\w+-]+$/.test(mesh) ? mesh : null,
    p: q.has('p') ? Math.max(0, Math.min(1, num('p', 0))) : null,
    yaw: num('yaw', 0), full: q.get('full') === '1',
    ground: (['plate', 'night', 'paper'] as const).find((g) => g === q.get('ground')) ?? null,
    still: q.get('still') === '1',
  };
}

export const CAPTURE = parse();

/** Where the heart's data is read from. */
export const heartBase = () => (CAPTURE?.mesh ? `/data/atlas/${CAPTURE.mesh}/` : '/data/heart/');

/** Math.random, seeded (mulberry32), so the drips and anything else drawn at random repeat. */
export function seedRandom(seed = 1669) {
  let a = seed >>> 0;
  Math.random = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

if (CAPTURE) {
  seedRandom();
  document.documentElement.dataset.capture = CAPTURE.state;
  if (CAPTURE.full) document.documentElement.dataset.captureFull = '';
  if (CAPTURE.ground) document.documentElement.style.setProperty('--capture-ground', `var(--${CAPTURE.ground})`);
  if (CAPTURE.w !== innerWidth || CAPTURE.h !== innerHeight) {
    console.warn(`capture: asked for ${CAPTURE.w}x${CAPTURE.h}, the window is ${innerWidth}x${innerHeight}`);
  }
}
