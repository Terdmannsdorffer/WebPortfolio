// v4, M12.2: heat. The helix angle as a function of depth, and the diverging map that colours it
// (Cold at the negative end, Ice at zero, Accent at the positive end; on Night only).
import { color } from './colors';

/** helix angle at depth rho (0 = inside), from the measured table (manifest.helix) */
export function makeHelixAt(rhoXs: number[], degYs: (number | null)[]) {
  const pts = rhoXs.map((x, i) => [x, degYs[i]] as const).filter(([, y]) => y !== null) as [number, number][];
  return function helixAt(rho: number) {
    if (rho <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) {
      if (rho <= pts[i][0]) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; return y0 + (y1 - y0) * (rho - x0) / (x1 - x0); }
    }
    return pts[pts.length - 1][1];
  };
}

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
const COLD = rgb(color.cold), ICE = rgb(color.ice), ACCENT = rgb(color.accent);

/** v in degrees to 0..255 sRGB: Cold at lo, Ice at 0, Accent at hi; clamped outside */
export function diverge(v: number, lo = -60, hi = 80): [number, number, number] {
  const [a, b, t] = v <= 0 ? [COLD, ICE, Math.min(1, Math.max(0, (v - lo) / -lo))] : [ICE, ACCENT, Math.min(1, v / hi)];
  return [0, 1, 2].map((k) => Math.round(a[k] + (b[k] - a[k]) * t)) as [number, number, number];
}
