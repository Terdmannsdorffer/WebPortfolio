// The home page's scroll plan: one sticky stage, one plate, and the beats that scroll past it.
// Heights are in svh. The CSS (keyframe percentages, layer ranges, beat heights) and the
// stage script are both generated from this one list, so they can't drift apart.
//
// Progress p runs over the story's "contain" range: p = 0 when the story's top meets the
// viewport's top, p = 1 when its bottom meets the viewport's bottom. A scroll offset s (svh
// into the story) maps to p = s / (H - 100).

import { color } from './colors';

// h: the beat's height on wide screens; n: on phones, where it isn't h scaled by NARROW
export interface Beat { id: string; h: number; n?: number; layer?: string }

// v3, M3.7: the story is five beats (hero, dive, fibres, MRI, collocation + PINN), 5.5 screens
// on wide screens; on phones 4 (M8.4, Tomás: 4.5 wasn't OK): the hero hands over in 70svh instead
// of 100 (the plate fills the screen in 50) and the MRI's shape-modes inset stays on wide screens,
// so the words, 1.9 screens there, still leave each scene in view. The old drain and PINN beats
// are one.
export const BEATS: Beat[] = [
  { id: 'hero', h: 100, n: 70 },
  { id: 'dive', h: 100, n: 60, layer: 'dive' },
  { id: 'fibres', h: 130, n: 80, layer: 'fibres' },
  { id: 'motion', h: 100, n: 75, layer: 'motion' },
  { id: 'pinn', h: 120, n: 115, layer: 'pinn' },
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
// phones compress the beats: their screens are shorter, but their text blocks are longer
export const NARROW = 0.8;

export function plan(scale: number) {
  const hs = BEATS.map((b) => (scale < 1 && b.n ? b.n : b.id === 'hero' ? 100 : Math.round(b.h * scale)));
  const tops: number[] = [];
  let y = 0;
  for (const h of hs) { tops.push(y); y += h; }
  const H = y, L = H - 100;
  const at = (id: string) => BEATS.findIndex((b) => b.id === id);
  const top = (id: string) => tops[at(id)];
  const height = (id: string) => hs[at(id)];
  const p = (s: number) => Math.max(0, Math.min(1, s / L));
  // the first demo arrives with the demos' heading, while the plate shrinks into its frame: from
  // its own beat it left the frame an empty blue panel for half a screen of scrolling
  // (v3, M1.3: it still left two screens of empty plate after the PINN's dots had gone; it now
  // starts as they leave)
  const at_ = (id: string, f: number) => top(id) + height(id) * f;          // svh, a fraction into a beat
  const r = (a: number, b: number): [number, number] => [p(a), p(b)];
  // The live scenes (WebGPU): one set of dots carried from scene to scene. Each range is where one
  // change happens, as p; the canvas reads them (src/three/heart.ts) and the CSS hands over to the
  // PINN poster at `exit`. Phones compress the beats, so the ranges are fractions of each beat.
  // On phones each text block sits in the lower half (sticky at 54svh) and then scrolls up across
  // the scene, which owns the upper half; their beats are short and the texts long, so the
  // later scenes peak earlier there, while their text is still low.
  const lead = scale < 1 ? 46 : 0;
  // v3, M3.7: on wide screens the MRI's words hold under it (sticky at 67svh) from 67svh before
  // its beat until 94svh before its end; the MRI builds while they hold and leaves as they move
  // on, so they never scroll across it
  const ml = scale < 1 ? lead : 50;
  const outR: [number, number] = scale < 1
    ? [at_('motion', 0.7) - lead / 2, top('pinn') - lead / 2]
    : [top('motion') + height('motion') - 94, top('pinn') - 8];
  // phones keep the plate full screen through the demos, so the dots can stay later there
  const exitAt = top('demos') - (scale < 1 ? 16 : 28);
  // v4, M10.2: Ask the papers dissolves in while the PINN's dots leave, so the two overlap
  // (from the demos' top it left a full screen of flat Plate between them)
  const reveal = (id: string): [number, number] => id === 'rag'
    // v5, M17.1: on phones the band shows nothing else at this point (the words are behind it),
    // so Ask the papers forms under the PINN's dots before they leave (the canvas is in front of
    // the layers); two half-dissolved layers at once left a near-empty screen at 385 to 390svh
    ? (scale < 1 ? [p(exitAt - 14), p(exitAt + 2)] : [p(exitAt + 6), p(top('demos') + 8)])
    : [p(top(id) - REVEAL_FROM), p(top(id) - REVEAL_TO)];
  const live = {
    dive: r(top('dive') - 60, at_('dive', 0.62)),              // the camera flies in; the dots part around its path
    hold: r(top('dive') - 30, at_('dive', 0.4)),               // the beat settles to a hold
    // the surface blows open; the fibre trails grow. v5, M17.3: on phones the helix sweep starts
    // as the fibres beat does (100svh), so the trails must be grown by then or they never show
    // (they were 0 to 1% of the scene's band from 90 to 130svh): there they grow during the dive.
    through: scale < 1 ? r(at_('dive', 0.25), at_('dive', 0.85)) : r(at_('dive', 0.5), at_('fibres', 0.12)),
    fibresCam: scale < 1 ? r(at_('dive', 0.3), at_('dive', 0.95)) : r(at_('dive', 0.6), at_('fibres', 0.15)),
    back: r(at_('fibres', 0.62) - ml, top('motion') - 22 - ml),  // the trails go, the surface returns, the camera goes round to the front
    cut: r(top('motion') - 24 - ml, at_('motion', 0.22) - ml),    // then the front half flows off the four-chamber plane
    mri: r(top('motion') - 8 - ml, at_('motion', 0.35) - ml),     // the MRI arrives on the plane, in dots that move with it
    out: r(outR[0], outR[1]),                                     // the MRI goes, the heart closes, the camera squares up
    // every dot falls; the collocation set lands on its grid. On phones earlier, as the MRI goes:
    // the merged text holds in the lower half first, and the grid has to be there while it does
    fall: scale < 1 ? r(top('pinn') - 24, top('pinn') + 6) : r(outR[1], at_('pinn', 0.35)),
    exit: r(exitAt, exitAt + (scale < 1 ? 14 : 22)),           // after the PINN trains on them, the dots leave for the demos
  };
  // v3, M3.2: the ground under the live scenes. Night for the dive, the fibres and the PINN;
  // Paper for the MRI (its dots in Ink, the one reversal); Plate again for the demos. Each change
  // takes 12svh of scrolling (about 600 ms at an easy pace) and plays back when you scroll back.
  const T = 12;
  const g = (s: number, from: Ground, to: Ground): [number, Ground][] => [[p(s), from], [p(s + T), to]];
  const grounds: [number, Ground][] = [
    [0, 'plate'],
    ...g(top('dive') - 30, 'plate', 'night'),                              // once the plate fills the screen
    ...g(top('motion') - 36 - ml, 'night', 'paper'),                       // before the heart is cut open on the MRI's plane
    ...g(outR[0], 'paper', 'night'),                                       // as the MRI goes
    ...g(exitAt, 'night', 'plate'),                                        // as the dots leave for the demos
    [1, 'plate'],
  ];
  return {
    hs, tops, H, L, top, height, p, reveal, live, grounds,
    expand: [p(0), p(scale < 1 ? 50 : 72)] as [number, number],              // hero plate -> full screen
    chromeOff: p(scale < 1 ? 44 : 64),                                                          // header, text plate, band hidden under it
    shrink: [p(top('demos') - 5), p(top('demos') + 35)] as [number, number],  // full screen -> demo frame, after the PINN text has gone
    introOn: p(top('demos') + 22),                                              // the demos heading appears once the left side is Mist
    helix: [p(top('fibres') - 30), p(top('fibres') + height('fibres') - 80)] as [number, number],
  };
}

const pc = (x: number) => `${(x * 100).toFixed(3)}%`;

export type Ground = 'plate' | 'night' | 'paper';
// each ground: its colour, the text on it, its dots (Halftone on the dark grounds, Ink on Paper)
// and the one highlighted thing
export const GROUNDS: Record<Ground, { bg: string; ink: string; dot: string; hi: string }> = {
  plate: { bg: color.plate, ink: color.ice, dot: color.halftone, hi: color.ice },
  night: { bg: color.night, ink: color.ice, dot: color.halftone, hi: color.ice },
  paper: { bg: color.paper, ink: color.ink, dot: color.ink, hi: color.ember },   // v4, M12.3: the comets in Ember
};
// registered, so the scroll timeline interpolates them (top level: @property can't sit in @media)
export const groundProps =
  `@property --ground{syntax:'<color>';inherits:true;initial-value:${color.plate}}` +
  `@property --ground-ink{syntax:'<color>';inherits:true;initial-value:${color.ice}}`;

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
  // with the live scenes running, the canvas stays through the PINN and leaves before the demos
  const [x0, x1] = P.live.exit;
  const scenes = `#story .stage[data-scenes] .heart-canvas{animation-range:contain ${pc(x0)} contain ${pc(x1)},contain ${pc(x1)} contain ${pc(x1 + 0.002)}}`;
  const ground = `@keyframes ground-${name}{` +
    P.grounds.map(([at, gname]) => `${pc(at)}{--ground:${GROUNDS[gname].bg};--ground-ink:${GROUNDS[gname].ink}}`).join('') + '}';
  const hud = `@keyframes helix-${name}{0%,${pc(h0)}{visibility:hidden}${pc(h0 + 0.0001)},${pc(h1)}{visibility:visible}${pc(h1 + 0.0001)},100%{visibility:hidden}}`;
  // v5, M17.1: on phones the stage sits in front of the text and, once the hero has handed over,
  // shows only its top band (down to the text's sticky line, --text-top); the text scrolls up
  // behind it. While the plate expands, the band's lower edge wipes up from the bottom.
  const band = scale < 1
    ? `@keyframes band-${name}{0%,${pc(e0)}{clip-path:inset(0 0 0 0)}${pc(e1)},100%{clip-path:inset(0 0 calc(100% - var(--text-top)) 0)}}` +
      `#story .stage{animation-name:band-${name}}`
    : '';
  return `@media ${media}{${beats}${layers}${band}` +
    `#story{animation-name:ground-${name}}#story .stage-plate{animation-name:plate-${name}}#story .plate-probe{animation-name:probe-${name}}#story .stage-chrome{animation-name:chrome-${name}}#story .hud-helix{animation-name:helix-${name}}#story .beat-intro .beat-text{animation-name:intro-${name}}` + heart + scenes +
    `#story + .sheet{margin-top:-${P.hs[P.hs.length - 1]}svh}}` +
    plate + probe + chrome + hud + intro + ground;
}

// The animation wiring, as longhands, in the inline (unprocessed) stylesheet. The build's CSS
// minifier folds `animation: linear both; animation-timeline: --story` into `animation: none`
// and drops the timeline, so none of this may live in the page's processed styles.
export const stageAnimationCss =
  '#story,#story .stage,#story .stage-plate,#story .plate-probe,#story .stage-chrome,#story .hud-helix,#story .beat-intro .beat-text{' +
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
  for (const [name, scale] of [['wide', 1], ['narrow', NARROW]] as const) {
    const P = plan(scale);
    out[name] = {
      H: P.H, L: P.L,
      layers: Object.fromEntries(BEATS.filter((b) => b.layer).map((b) => [b.layer, P.reveal(b.id)])),
      helix: P.helix,
      expand: P.expand,
      live: P.live,
      grounds: P.grounds,
    };
  }
  return out;
}
