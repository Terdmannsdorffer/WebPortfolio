/* The dot portrait on About (v3, checkpoint C: "use it somewhere"). One dot per cell of a 64-wide
   greyscale map of the photo (tools/halftone.py cells), radius carrying the ink, faded to nothing
   at an oval edge. The dots keep flowing: each samples the map a little off its own cell, along
   two slow waves, so the picture ripples like something seen through water; a pointer near it
   pushes the sampling outwards, a lens. Draws only while on screen; under reduced motion or
   without the script the still (the same dots, baked) stays. */
const SPREAD = 0.28;                                // cells the waves move the sampling, at most

export function initPortrait() {
  const fig = document.querySelector<HTMLElement>('.dot-portrait');
  const canvas = fig?.querySelector<HTMLCanvasElement>('canvas');
  const still = fig?.querySelector<HTMLImageElement>('img');
  if (!fig || !canvas || !still || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const src = new Image();
  src.src = fig.dataset.cells!;
  src.decode().then(() => {
    const nx = src.naturalWidth, ny = src.naturalHeight;
    const c = document.createElement('canvas');
    c.width = nx; c.height = ny;
    const x = c.getContext('2d', { willReadFrequently: true })!;
    x.drawImage(src, 0, 0);
    const px = x.getImageData(0, 0, nx, ny).data;
    // ink, already faded by the oval (the same vignette as the still)
    const ink = new Float32Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const u = (i + 0.5) / nx - 0.5, v = (j + 0.5) / ny - 0.5;
      let w = Math.min(1, Math.max(0, (1 - Math.hypot(u / 0.47, v / 0.55)) / 0.22));
      w = w * w * (3 - 2 * w);
      ink[j * nx + i] = (1 - px[(j * nx + i) * 4] / 255) * w;
    }
    const at = (fx: number, fy: number) => {        // bilinear, clamped
      fx = Math.max(0, Math.min(nx - 1.001, fx)); fy = Math.max(0, Math.min(ny - 1.001, fy));
      const i = fx | 0, j = fy | 0, a = fx - i, b = fy - j, k = j * nx + i;
      return (ink[k] * (1 - a) + ink[k + 1] * a) * (1 - b) + (ink[k + nx] * (1 - a) + ink[k + nx + 1] * a) * b;
    };

    let W = 0, H = 0, dpr = 1, s = 1;
    const size = () => {
      const r = fig.getBoundingClientRect();
      W = r.width; H = W * ny / nx; dpr = Math.min(2, devicePixelRatio || 1); s = W / nx;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    };
    size();
    new ResizeObserver(size).observe(fig);
    const colour = getComputedStyle(fig).color;
    let px0 = -1e9, py0 = -1e9, lens = 0, lensTo = 0;
    fig.addEventListener('pointermove', (e) => { const r = canvas.getBoundingClientRect(); px0 = (e.clientX - r.left) / s; py0 = (e.clientY - r.top) / s; lensTo = 1; });
    fig.addEventListener('pointerleave', () => { lensTo = 0; });

    let on = false, raf = 0, last = 0;
    function frame(t: number) {
      raf = requestAnimationFrame(frame);
      const dt = last ? Math.min(64, t - last) : 16; last = t;
      lens += (lensTo - lens) * Math.min(1, dt / 160);
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx!.clearRect(0, 0, W, H);
      ctx!.fillStyle = colour;
      ctx!.beginPath();
      for (let j = 0; j < ny; j++) {
        for (let i = 0; i < nx; i++) {
          let fx = i + SPREAD * Math.sin(t * 0.0011 + j * 0.23), fy = j + SPREAD * Math.sin(t * 0.0008 + i * 0.19 + 1.3);
          if (lens > 0.01) {
            const dx = i - px0, dy = j - py0, d2 = dx * dx + dy * dy;
            const k = lens * 0.45 * Math.exp(-d2 / 40);  // sample from nearer the pointer: things there grow
            fx -= dx * k; fy -= dy * k;
          }
          const r = 0.5 * s * Math.sqrt(at(fx, fy));
          if (r < 0.3) continue;
          const cx = (i + 0.5) * s, cy = (j + 0.5) * s;
          ctx!.moveTo(cx + r, cy);
          ctx!.arc(cx, cy, r, 0, Math.PI * 2);
        }
      }
      ctx!.fill();
      if (!fig!.dataset.live) { fig!.dataset.live = ''; }
    }
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !on) { on = true; last = 0; raf = requestAnimationFrame(frame); }
      else if (!e.isIntersecting && on) { on = false; cancelAnimationFrame(raf); }
    }).observe(fig);
  }).catch(() => { /* the still stays */ });
}
