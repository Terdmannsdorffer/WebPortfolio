// The seven experiments: their names, their addresses and the words around them.
import posters from '../data/posters.json';
import demoPosters from '../data/demo-posters.json';

export interface LabDemo {
  id: string;            // the home page's layer and poster name
  slug: string;          // /lab/<slug>/
  title: string;
  cta: string;
  text: string;          // one line for the lists
  intro: string;         // what to do first, at the top of its page
  poster: { src: string; width: number; height: number };
}

const P = posters.posters as Record<string, { src: string; width: number; height: number }>;
const D = demoPosters as Record<string, { src: string; width: number; height: number }>;
const pick = (p: { src: string; width: number; height: number }) => ({ src: p.src, width: p.width, height: p.height });

export const LAB: LabDemo[] = [
  { id: 'pinn', slug: 'pinn-playground', title: 'PINN Playground', cta: 'Open PINN Playground',
    text: 'Train a small network to predict a wave. It never sees the answer, only the equation the wave has to obey.',
    intro: 'Train a small network to predict a wave. Give it the equation, the starting wave and the boundaries. Watch what it gets right in between.',
    poster: pick(P['pinn-desktop']) },
  { id: 'rag', slug: 'ask-the-papers', title: 'Ask the papers', cta: 'Open Ask the papers',
    text: 'Search 23 passages from 21 papers and see which lines scored highest. You can connect a language model to answer from them, but you don’t have to.',
    intro: 'Search 23 passages from 21 papers. Read the lines that scored highest and check how much of the answer they actually support.',
    poster: pick(D.rag) },
  { id: 'fno', slug: 'operator-vs-solver', title: 'Operator vs. solver', cta: 'Open Operator vs. solver',
    text: 'Race a solver that steps through time against a formula that jumps straight to the answer. Your computer keeps the time.',
    intro: 'Race a finite-difference solver against a direct Cole–Hopf calculation. Both solve the same Burgers problem. Your browser keeps time.',
    poster: pick(D.fno) },
  { id: 'fluid', slug: 'fluid-playground', title: 'Fluid Playground', cta: 'Open Fluid Playground',
    text: 'Drag through the ink to stir it. Two short strokes in opposite directions make the best curls.',
    intro: 'Drag through the ink. Try two short strokes in opposite directions, then switch off vorticity confinement and watch the smaller curls disappear.',
    poster: pick(D.fluid) },
  { id: 'optim', slug: 'optimizer-race', title: 'Optimizer Race', cta: 'Open Optimizer Race',
    text: 'Drop four optimizers on the same bumpy hill and see which one rolls out of the first valley.',
    intro: 'Pick a starting point on the hill. Four optimizers set off together. Can momentum carry one of them out of the first valley?',
    poster: pick(D.optim) },
  { id: 'ridge', slug: 'ridge-route', title: 'Ridge Route', cta: 'Open Ridge Route',
    text: 'Close a mountain pass and compare how much ground two searches cover to find the cheapest way across.',
    intro: 'Draw a barrier across the pass. Can a search that knows the direction of the goal find a cheap route with less work?',
    poster: {src:'/media/loops/ridge.avif', width:1134, height:546} },
  { id: 'signal', slug: 'signal-flight', title: 'Signal Flight', cta: 'Open Signal Flight',
    text: 'Cut the radar in the middle of a turn and see where the filter thinks the glider went.',
    intro: 'A glider disappears from radar. How long can you trust its last known velocity? Cut the signal and watch the uncertainty grow.',
    poster: {src:'/media/loops/signal.avif', width:1134, height:546} },
];

export const labHref = (d: LabDemo) => `/lab/${d.slug}/`;
