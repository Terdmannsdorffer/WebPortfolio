// v3, M6.5: two small touches in the tab. While the tab is hidden its title is "Still beating. Come
// back." (restored on return). The favicon's dot heart (public/favicon.svg, the same six dots)
// beats at 60 bpm: a quick contraction toward its middle, then rest. Redrawn only during the beat;
// under reduced motion the static SVG stays.
const title = document.title;
document.addEventListener('visibilitychange', () => {
  document.title = document.hidden ? 'Still beating. Come back.' : title;
});

const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
const still = matchMedia('(prefers-reduced-motion: reduce)');
// the beat starts once the page has loaded and gone idle: it must never cost the first paint
const whenIdle = (f: () => void) => addEventListener('load', () => setTimeout(() => ('requestIdleCallback' in window ? requestIdleCallback(f, { timeout: 3000 }) : f()), 3000), { once: true });
if (link && !still.matches) whenIdle(() => {
  const svg = link.href;
  const S = 64, k = S / 32;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d')!;
  // [x, y, r] in the SVG's 32-unit box
  const DOTS = [[11, 12, 3.2], [21, 12, 3.2], [16, 19, 3], [16, 25, 1.6], [11, 18.5, 1.8], [21, 18.5, 1.8]];
  const cx = 16, cy = 17;
  const tok = getComputedStyle(document.documentElement);
  const plate = tok.getPropertyValue('--plate').trim(), ice = tok.getPropertyValue('--ice').trim();
  const draw = (c: number) => {                           // c: contraction, 0 at rest, 1 at peak
    g.clearRect(0, 0, S, S);
    g.fillStyle = plate;                                  // the SVG's rounded square
    g.beginPath(); g.roundRect(0, 0, S, S, 7 * k); g.fill();
    g.fillStyle = ice;                                    // its dots
    g.beginPath();
    for (const [x, y, r] of DOTS) {
      const s = 1 - 0.14 * c;                             // the heart draws in on itself...
      const px = (cx + (x - cx) * s) * k, py = (cy + (y - cy) * s) * k, pr = r * (1 - 0.18 * c) * k;   // ...and each dot shrinks
      g.moveTo(px + pr, py); g.arc(px, py, pr, 0, Math.PI * 2);
    }
    g.fill();
  };
  // one beat a second: contract over 120 ms, relax over 260 ms, rest. Eight frames are drawn once
  // (canvas and PNG encoding are the costly part) and then only swapped.
  const curve = (t: number) => (t < 0.12 ? t / 0.12 : t < 0.38 ? 1 - (t - 0.12) / 0.26 : 0);
  const N = 8;
  const frames = Array.from({ length: N }, (_, i) => { draw(i / (N - 1)); return cv.toDataURL('image/png'); });
  let shown = -1;
  const tick = () => {
    if (still.matches) { link.href = svg; return; }      // switched to reduced motion: back to the still icon
    const c = curve((performance.now() / 1000) % 1);
    const i = Math.round(c * (N - 1));
    if (i !== shown) { link.href = frames[i]; shown = i; }
    setTimeout(tick, c > 0 ? 50 : Math.max(16, (1 - ((performance.now() / 1000) % 1)) * 1000));
  };
  tick();
});
