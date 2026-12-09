// Turns design/tokens.json into CSS custom properties at build time, so the tokens file
// stays the single source for the CSS, the 3D materials and the poster baker.
import tokens from '../../design/tokens.json';

type Tok = { $value: string };

const colorVars = Object.entries(tokens.color as Record<string, Tok>)
  .map(([k, v]) => `--${k}:${v.$value};`)
  .join('');

// Fluid modular scale: step n runs from base.min * r^n at vwMin to base.max * r^n at vwMax.
const { ratio, base } = tokens.font.scale;
const stepVars: string[] = [];
for (let n = -2; n <= 8; n++) {
  const lo = base.min * ratio ** n;
  const hi = base.max * ratio ** n;
  const slope = (hi - lo) / (base.vwMax - base.vwMin);
  const icpt = lo - slope * base.vwMin;
  const name = n < 0 ? `m${-n}` : `${n}`;
  stepVars.push(
    `--step-${name}:clamp(${(lo / 16).toFixed(4)}rem, ${(icpt / 16).toFixed(4)}rem + ${(slope * 100).toFixed(4)}vw, ${(hi / 16).toFixed(4)}rem);`,
  );
}

const spaceVars = Object.entries(tokens.space as Record<string, string>)
  .filter(([k]) => !k.startsWith('$'))
  .map(([k, v]) => `--space-${k}:${v};`)
  .join('');

const shape = tokens.shape as Record<string, any>;

export const tokenCss =
  `:root{${colorVars}${stepVars.join('')}${spaceVars}` +
  `--radius:${shape.radius.$value};--edge:${shape.edge.$value};--gutter:${shape.gutter.$value};` +
  `--ease:${tokens.motion.ease};` +
  // v4, M11.1: display and heading weights, so they change in one place
  `--display-wght:${(tokens.font as any).role.display.wght};--heading-wght:${(tokens.font as any).role.heading.wght};` +
  // v3 motion: durations, each with its easing
  Object.entries((tokens.motion as any).durations).filter(([k]) => !k.startsWith('$')).map(([k, v]) => `--t-${k}:${v};`).join('') +
  Object.entries((tokens.motion as any).easings).map(([k, v]) => `--e-${k}:${v};`).join('') +
  // fixed aliases: a scope may repoint --muted and friends, never --color-muted
  Object.entries(tokens.color as Record<string, Tok>).map(([k, v]) => `--color-${k}:${v.$value};`).join('') +
  '}';

export const colors = Object.fromEntries(
  Object.entries(tokens.color as Record<string, Tok>).map(([k, v]) => [k, v.$value]),
) as Record<string, string>;

// The halftone band: a 12px-wide SVG tile of Signal dots on transparent ground, the dots
// growing from nothing at the top to touching at the bottom, hex-packed, like the banner's
// lower edge. Repeated along x; the solid strip below it is plain CSS.
export function halftoneTile(height = 96, pitch = 6): string {
  const rows = Math.floor(height / pitch);
  const circles: string[] = [];
  for (let i = 0; i < rows; i++) {
    const y = i * pitch + pitch / 2;
    const t = (i + 0.5) / rows;
    const r = Math.min(pitch * 0.62, pitch * 0.62 * t ** 1.6);
    if (r < 0.25) continue;
    const xs = i % 2 === 0 ? [3, 9] : [0, 6, 12];
    for (const x of xs) circles.push(`<circle cx="${x}" cy="${y}" r="${r.toFixed(2)}"/>`);
  }
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="${height}" viewBox="0 0 12 ${height}">` +
    `<g fill="${colors.signal}">${circles.join('')}</g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
