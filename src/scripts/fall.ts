// The page's side of the fall. The drawing itself runs in a worker (design/estudio/salto.mjs), so
// building an island never holds up the scroll. A page without WebGL, with reduced motion or with
// Save-Data keeps the still pictures it was served with.
import height from '../../design/estudio/tierra/altura.webp?url';
import color from '../../design/estudio/tierra/color.avif?url';
import relief from '../../design/estudio/tierra/relieve.avif?url';
import streets from '../../design/estudio/tierra/calles.avif?url';
import stars from '../../design/estudio/tierra/estrellas.bin?url';
import leaves from '../../design/estudio/follaje/hojas.webp?url';
import figure from '../../design/estudio/viajero/viajero-gz.bin?url';
import dress from '../../design/estudio/viajero/viajero-color.avif?url';
import folds from '../../design/estudio/viajero/viajero-datos.avif?url';

type Message = { type: string; [key: string]: any };
interface View { only?: number; moon?: number; s?: number; heard: (m: Message) => void }

const full = (u: string) => new URL(u, location.href).href;
const files = {
  height: full(height), color: full(color), relief: full(relief), streets: full(streets), stars: full(stars), leaves: full(leaves),
  figure: full(figure), dress: full(dress), folds: full(folds), heart: full('/data/heart/occluder.bin'),
};

export function able() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || (navigator as any).connection?.saveData) return false;
  return 'WebGL2RenderingContext' in window && 'DecompressionStream' in window && 'createImageBitmap' in window;
}

/** Start drawing into `canvas`. Returns the function that talks to the scene. */
export function stage(canvas: HTMLCanvasElement, { only, moon, s = 0, heard }: View) {
  const phone = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900;
  const size = () => ({ width: canvas.clientWidth, height: canvas.clientHeight, density: devicePixelRatio });
  const first = () => ({ files, phone, only: only ?? null, moon: moon ?? null, s: latest, ...size() });
  let latest = s, early: Message[] = [], started = false;
  let post: (m: Message) => void = (m) => early.push(m);
  const here = async () => {                                   // no drawing from workers: do it on the page, if it can
    const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
    if (!gl) throw new Error('no WebGL');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    const { leap } = await import('../../design/estudio/salto.mjs');
    const run = await leap(canvas, heard, first());
    early.splice(0).forEach(run);
    post = run;
  };
  if ('transferControlToOffscreen' in canvas) {
    const worker = new Worker(new URL('../../design/estudio/salto.worker.mjs', import.meta.url), { type: 'module' });
    const retry = (why: string) => {
      worker.terminate();
      if (started) return heard({ type: 'fail', why });
      started = true;                                          // Safari 16 has the canvas but not WebGL in it: once more, on the page
      const fresh = canvas.cloneNode() as HTMLCanvasElement;
      canvas.replaceWith(fresh); canvas = fresh; watch();
      post = (m) => early.push(m);
      here().catch((e) => heard({ type: 'fail', why: String(e) }));
    };
    worker.onerror = (e) => retry(e.message);
    worker.onmessage = ({ data }) => {
      if (data.type === 'fail') return retry(data.why);
      if (data.type === 'ready') started = true;
      heard(data);
    };
    const off = canvas.transferControlToOffscreen();
    worker.postMessage({ canvas: off, ...first() }, [off]);
    post = (m) => worker.postMessage(m);
  } else here().catch((e) => heard({ type: 'fail', why: String(e) }));

  let box = '';
  const resize = new ResizeObserver(() => {
    const now = size(), key = Object.values(now).join();
    if (now.width && key !== box) { box = key; post({ type: 'size', ...now }); }
  });
  const sight = new IntersectionObserver(([e]) => { inView = e.isIntersecting; seen(); });
  let inView = true;
  const seen = () => post({ type: 'seen', on: inView && !document.hidden });
  const watch = () => { resize.disconnect(); sight.disconnect(); resize.observe(canvas); sight.observe(canvas); };
  watch();
  document.addEventListener('visibilitychange', seen);
  if (matchMedia('(hover: hover)').matches) {
    addEventListener('pointermove', (e) => post({ type: 'point', x: e.clientX / innerWidth * 2 - 1, y: e.clientY / innerHeight * 2 - 1 }), { passive: true });
  }
  return (m: Message) => { if (m.type === 's') latest = m.s; post(m); };
}

const TALL = [1.6, 1.5, 1.4, 1.7, 1.4, 1.85, 1.75];              // how high what stands on each island reaches

/** Hang each name from its island. `m` is what the scene says about where the islands are. An island
    whose underside reaches the `floor` wears its name on top instead. */
export function hang(signs: HTMLElement[], m: Message, width: number, height: number, floor = height) {
  m.list.forEach(([x, y, unit, front]: [number, number, number, boolean], i: number) => {
    const r = unit * 2.5, on = front && x > r * 0.4 && x < width - r * 0.4 && y < height - r, mark = signs[i].classList;
    const over = y + r * 1.57 > floor - (mark.contains('over') ? 14 : 0), top = r * (over ? TALL[i] : 1.05);   // they bob: no flickering at the line
    mark.toggle('over', over);
    signs[i].style.cssText = on ? `transform:translate(${(x - r).toFixed(1)}px,${(y - top).toFixed(1)}px);width:${(2 * r).toFixed(1)}px;height:${(top + r * 1.57).toFixed(1)}px` : 'opacity:0;pointer-events:none';   // hidden, but the keyboard keeps its place
  });
}

/** The pause control every moving picture needs. It remembers the choice for the rest of the visit. */
export function pause(button: HTMLButtonElement, send: (m: Message) => void) {
  let on = sessionStorage.getItem('still') !== '1';
  const show = () => {
    button.setAttribute('aria-pressed', String(!on));
    button.setAttribute('aria-label', on ? 'Pause the animation' : 'Play the animation');
    send({ type: 'play', on });
  };
  button.hidden = false;
  button.onclick = () => { on = !on; sessionStorage.setItem('still', on ? '0' : '1'); show(); };
  show();
}
