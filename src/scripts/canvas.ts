// What every drawn figure needs: sharp pixels at any size, the page's own colours, and rest while out of sight.
export const still = matchMedia('(prefers-reduced-motion: reduce)');
export const tone = (el: Element, name: string) => getComputedStyle(el).getPropertyValue(name).trim();

/** Calls `draw(context, width, height)` whenever the canvas changes size, and returns a function to call it again. */
export function sharp(canvas: HTMLCanvasElement, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = canvas.getContext('2d')!;
  const paint = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight, d = Math.min(3, devicePixelRatio);
    if (!w || !h) return;
    if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) { canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); }
    c.setTransform(d, 0, 0, d, 0, 0);
    draw(c, w, h);
  };
  new ResizeObserver(paint).observe(canvas);
  document.fonts.ready.then(paint);
  return paint;
}

/** Runs `frame(seconds since the last one)` while the element is on screen and motion is welcome. */
export function run(el: Element, frame: (dt: number) => void) {
  let seen = false, last = 0, id = 0;
  const step = (now: number) => { frame(Math.min(0.05, (now - last) / 1000)); last = now; id = requestAnimationFrame(step); };
  const go = () => {
    const on = seen && !document.hidden && !still.matches;
    if (on && !id) { last = performance.now(); id = requestAnimationFrame(step); }
    else if (!on && id) { cancelAnimationFrame(id); id = 0; }
  };
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; go(); }).observe(el);
  document.addEventListener('visibilitychange', go);
  still.addEventListener('change', go);
}
