/* The stage: what CSS can't do on its own. The plate's shape and each layer's halftone dissolve
   are CSS scroll-driven animations (see lib/stage-plan.ts); this script reads the same plan and
   - loads each layer's picture shortly before it dissolves in (they are all "on screen" inside
     the sticky stage, so native lazy loading would fetch them all at once),
   - drives the helix-angle readout from the mesh's own measured angles,
   - starts and stops the four demos as their turn comes.
   One passive scroll listener, at most one update per frame. */
import { initDemoPlates } from './demo-plates';

type Range = [number, number];
interface Timeline { H: number; L: number; layers: Record<string, Range>; helix: Range }

const plan = JSON.parse(document.getElementById('stage-plan')!.textContent!) as { wide: Timeline; narrow: Timeline; helix: { rho: number[]; deg: (number | null)[] } };
const story = document.getElementById('story')!;
const narrowMq = matchMedia('(max-width: 767px)');
const DEMOS = ['rag', 'fno', 'fluid', 'optim'];
const plates = initDemoPlates({ manual: true });

const layers = [...document.querySelectorAll<HTMLElement>('.stage .layer[data-layer]')].map((el) => ({
  el, name: el.dataset.layer!, img: el.querySelector<HTMLImageElement>('img[data-src]'), loaded: false,
}));

// helix angle at depth rho (0 = inside), from the measured table
const rhoXs = plan.helix.rho, degYs = plan.helix.deg;
function helixAt(rho: number) {
  const pts = rhoXs.map((x, i) => [x, degYs[i]] as const).filter(([, y]) => y !== null) as [number, number][];
  if (rho <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (rho <= pts[i][0]) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; return y0 + (y1 - y0) * (rho - x0) / (x1 - x0); }
  }
  return pts[pts.length - 1][1];
}
const hud = document.querySelector<HTMLElement>('.hud-helix');
const hudValue = hud?.querySelector<HTMLElement>('.helix-value');
const fmt = (d: number) => `${d < 0 ? '−' : d > 0 ? '+' : ''}${Math.abs(Math.round(d))}°`;

// scene pictures wait until the page has loaded and gone idle, or until the reader scrolls:
// fetched any earlier, they compete with the hero for bandwidth and count toward its paint
let mayLoad = false;
const allowLoad = () => { if (!mayLoad) { mayLoad = true; queue(); } };
addEventListener('scroll', allowLoad, { once: true, passive: true });
const idle = (cb: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(cb, { timeout: 3000 }) : setTimeout(cb, 1500));
if (document.readyState === 'complete') idle(allowLoad);
else addEventListener('load', () => idle(allowLoad), { once: true });

let queued = false;
function update() {
  queued = false;
  const T = narrowMq.matches ? plan.narrow : plan.wide;
  const r = story.getBoundingClientRect();
  const span = r.height - innerHeight;
  const p = Math.max(0, Math.min(1, -r.top / span));
  const inView = r.bottom > 0 && r.top < innerHeight;

  for (const l of layers) {
    const range = T.layers[l.name];
    if (mayLoad && !l.loaded && l.img && range && p > range[0] - 0.08) {
      const img = l.img;
      l.el.querySelectorAll<HTMLSourceElement>('source[data-srcset]').forEach((so) => { so.srcset = so.dataset.srcset!; });
      if (img.dataset.srcset) img.srcset = img.dataset.srcset;
      img.src = img.dataset.src!;
      l.loaded = true;
    }
  }

  if (hud && hudValue) {
    const [a, b] = T.helix;
    const f = Math.max(0, Math.min(1, (p - a) / (b - a)));
    const rho = 1 - f;                                         // from the outside of the wall to the inside
    hudValue.textContent = fmt(helixAt(rho));
    hud.style.setProperty('--g', String(f));
  }

  DEMOS.forEach((name, i) => {
    const start = T.layers[name][0];
    const next = DEMOS[i + 1] ? T.layers[DEMOS[i + 1]][1] : 1.01;
    const on = inView && p >= start - 0.01 && p <= next + 0.005;
    plates.setActive(name, on);
    document.querySelector(`.layer-${name}`)?.toggleAttribute('data-active', on);
  });
}
function queue() { if (!queued) { queued = true; requestAnimationFrame(update); } }
addEventListener('scroll', queue, { passive: true });
addEventListener('resize', queue);
narrowMq.addEventListener('change', queue);
update();
