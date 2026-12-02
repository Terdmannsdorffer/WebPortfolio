// The home page's scroll plan: one sticky stage, one plate, and the beats that scroll past it.
// Heights are in svh. The CSS (keyframe percentages, layer ranges, beat heights) and the
// stage script are both generated from this one list, so they can't drift apart.
//
// Progress p runs over the story's "contain" range: p = 0 when the story's top meets the
// viewport's top, p = 1 when its bottom meets the viewport's bottom. A scroll offset s (svh
// into the story) maps to p = s / (H - 100).

export interface Beat { id: string; h: number; layer?: string }

export const BEATS: Beat[] = [
  { id: 'hero', h: 100 },
  { id: 'dive', h: 150, layer: 'dive' },
  { id: 'fibres', h: 160, layer: 'fibres' },
  { id: 'motion', h: 120, layer: 'motion' },
  { id: 'drain', h: 90, layer: 'drain' },
  { id: 'pinn', h: 140, layer: 'pinn' },
  { id: 'demos', h: 150 },
  { id: 'rag', h: 110, layer: 'rag' },
  { id: 'fno', h: 110, layer: 'fno' },
  { id: 'fluid', h: 110, layer: 'fluid' },
  { id: 'optim', h: 120, layer: 'optim' },
  { id: 'tail', h: 70 },
];

// how a new layer arrives, relative to its beat's top: it starts dissolving in when the beat's
// top is 60svh below the viewport's top and is whole 20svh later, as the beat's text settles
const REVEAL_FROM = 60, REVEAL_TO = 22;

export function plan(scale: number) {
  const hs = BEATS.map((b) => (b.id === 'hero' ? 100 : Math.round(b.h * scale)));
  const tops: number[] = [];
  let y = 0;
  for (const h of hs) { tops.push(y); y += h; }
  const H = y, L = H - 100;
  const at = (id: string) => BEATS.findIndex((b) => b.id === id);
  const top = (id: string) => tops[at(id)];
  const height = (id: string) => hs[at(id)];
  const p = (s: number) => Math.max(0, Math.min(1, s / L));
  const reveal = (id: string): [number, number] => [p(top(id) - REVEAL_FROM), p(top(id) - REVEAL_TO)];
  return {
    hs, tops, H, L, top, height, p, reveal,
    expand: [p(0), p(72)] as [number, number],                               // hero plate -> full screen
    chromeOff: p(64),                                                          // header, text plate, band hidden under it
    shrink: [p(top('demos') - 5), p(top('demos') + 35)] as [number, number],  // full screen -> demo frame, after the PINN text has gone
    introOn: p(top('demos') + 22),                                              // the demos heading appears once the left side is Mist
    helix: [p(top('fibres') - 30), p(top('fibres') + height('fibres') - 80)] as [number, number],
  };
}

const pc = (x: number) => `${(x * 100).toFixed(3)}%`;

// The stage-mode CSS for one timeline (wide screens, or phones with the story compressed).
// Selectors start at #story so they outrank the page's scoped rules, whose `animation`
// shorthand would otherwise reset these names and ranges.
export function stageCss(scale: number, media: string, name: string): string {
  const P = plan(scale);
  const beats = BEATS.map((b, i) => `#story [data-beat="${b.id}"]{height:${P.hs[i]}svh}`).join('');
  // each layer: its halftone reveal, then hidden once the next layer is whole (so only one or two
  // layers are ever painted); the hero has only the second part
  const lay = BEATS.filter((b) => b.layer);
  const layers = lay.map((b, i) => {
    const [a, z] = P.reveal(b.id);
    const next = lay[i + 1];
    const c = next ? P.reveal(next.id)[1] : 1;
    return `#story .layer-${b.layer}{animation-range:contain ${pc(a)} contain ${pc(z)},contain ${pc(c)} contain ${pc(Math.min(1, c + 0.002))}}`;
  }).join('') + (() => {
    const c = P.reveal(lay[0].id)[1];
    return `#story .layer-hero{animation-range:contain ${pc(c)} contain ${pc(c + 0.002)}}`;
  })();
  const [e0, e1] = P.expand, [s0, s1] = P.shrink, [h0, h1] = P.helix;
  const plate = `@keyframes plate-${name}{` +
    `0%{clip-path:inset(var(--hy0) var(--hx1) var(--hy1) var(--hx0) round var(--radius))}` +
    `${pc(e1)}{clip-path:inset(0 0 0 0 round 0px)}` +
    `${pc(s0)}{clip-path:inset(0 0 0 0 round 0px)}` +
    `${pc(s1)}{clip-path:inset(var(--fy0) var(--fx1) var(--fy1) var(--fx0) round var(--frame-r))}` +
    `100%{clip-path:inset(var(--fy0) var(--fx1) var(--fy1) var(--fx0) round var(--frame-r))}}`;
  const geo = (a: string, r: string) => `inset:${a};border-radius:${r}`;
  const hero = geo('var(--hy0) var(--hx1) var(--hy1) var(--hx0)', 'var(--radius)');
  const full = geo('0px 0px 0px 0px', '0px');
  const frame = geo('var(--fy0) var(--fx1) var(--fy1) var(--fx0)', 'var(--frame-r)');
  const probe = `@keyframes probe-${name}{0%{${hero}}${pc(e1)}{${full}}${pc(s0)}{${full}}${pc(s1)}{${frame}}100%{${frame}}}`;
  const [d0, d1] = P.reveal('dive');
  const heart = `#story .heart-canvas{animation-range:contain ${pc(d0)} contain ${pc(d1)},contain ${pc(d1)} contain ${pc(d1 + 0.002)}}`;
  const chrome = `@keyframes chrome-${name}{0%,${pc(P.chromeOff)}{visibility:visible}${pc(P.chromeOff + 0.0001)},100%{visibility:hidden}}`;
  const intro = `@keyframes intro-${name}{0%,${pc(P.introOn)}{visibility:hidden}${pc(P.introOn + 0.0001)},100%{visibility:visible}}`;
  const hud = `@keyframes helix-${name}{0%,${pc(h0)}{visibility:hidden}${pc(h0 + 0.0001)},${pc(h1)}{visibility:visible}${pc(h1 + 0.0001)},100%{visibility:hidden}}`;
  return `@media ${media}{${beats}${layers}` +
    `#story .stage-plate{animation-name:plate-${name}}#story .plate-probe{animation-name:probe-${name}}#story .stage-chrome{animation-name:chrome-${name}}#story .hud-helix{animation-name:helix-${name}}#story .beat-intro .beat-text{animation-name:intro-${name}}` + heart +
    `#story + .sheet{margin-top:-${P.hs[P.hs.length - 1]}svh}}` +
    plate + probe + chrome + hud + intro;
}

// The animation wiring, as longhands, in the inline (unprocessed) stylesheet. The build's CSS
// minifier folds `animation: linear both; animation-timeline: --story` into `animation: none`
// and drops the timeline, so none of this may live in the page's processed styles.
export const stageAnimationCss =
  '#story .stage-plate,#story .plate-probe,#story .stage-chrome,#story .hud-helix,#story .beat-intro .beat-text{' +
  'animation-duration:auto;animation-timing-function:linear;animation-fill-mode:both;' +
  'animation-timeline:--story;animation-range-start:contain 0%;animation-range-end:contain 100%}' +
  '#story .layer:not(.layer-hero){animation-name:halftone-in,covered;animation-duration:auto,auto;' +
  'animation-timing-function:linear,linear;animation-fill-mode:both,forwards;animation-timeline:--story,--story}' +
  '#story .layer-hero{animation-name:covered;animation-duration:auto;animation-timing-function:linear;' +
  'animation-fill-mode:forwards;animation-timeline:--story}' +
  // the live heart leaves through the same growing dots the dive arrives through
  '#story .heart-canvas{animation-name:halftone-out,covered;animation-duration:auto,auto;' +
  'animation-timing-function:linear,linear;animation-fill-mode:both,forwards;animation-timeline:--story,--story}';

// What the stage script needs, as plain numbers.
export function stageJson() {
  const out: Record<string, unknown> = {};
  for (const [name, scale] of [['wide', 1], ['narrow', 0.6]] as const) {
    const P = plan(scale);
    out[name] = {
      H: P.H, L: P.L,
      layers: Object.fromEntries(BEATS.filter((b) => b.layer).map((b) => [b.layer, P.reveal(b.id)])),
      helix: P.helix,
    };
  }
  return out;
}
