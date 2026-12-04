// The five demos, for the home page's chapters and the Lab (v3, M4.1). One line each, the same
// words in both places.
import posters from '../data/posters.json';
import demoPosters from '../data/demo-posters.json';

export interface LabDemo {
  id: string;            // the home page's layer and poster name
  slug: string;          // /lab/<slug>/
  title: string;
  cta: string;
  text: string;
  poster: { src: string; width: number; height: number };
}

const P = posters.posters as Record<string, { src: string; width: number; height: number }>;
const D = demoPosters as Record<string, { src: string; width: number; height: number }>;
const pick = (p: { src: string; width: number; height: number }) => ({ src: p.src, width: p.width, height: p.height });

export const LAB: LabDemo[] = [
  { id: 'pinn', slug: 'pinn-playground', title: 'PINN Playground', cta: 'Open PINN Playground',
    text: "A small network learns Burgers' equation with no data at all: its loss is the equation itself, checked at every point.",
    poster: pick(P['pinn-desktop']) },
  { id: 'rag', slug: 'ask-the-papers', title: 'Ask the papers', cta: 'Open Ask the papers',
    text: 'Ask anything about the 23 passages I keep from scientific-ML papers: BM25 finds the right ones in the page, and a model you choose can answer from them.',
    poster: pick(D.rag) },
  { id: 'fno', slug: 'operator-vs-solver', title: 'Operator vs. Solver', cta: 'Open Operator vs. Solver',
    text: 'One Burgers problem, two methods: a finite-difference solver steps through time while an operator jumps straight to the answer (an exact Cole-Hopf operator, standing in for a trained FNO), and your machine times both.',
    poster: pick(D.fno) },
  { id: 'fluid', slug: 'fluid-playground', title: 'Fluid Playground', cta: 'Open Fluid Playground',
    text: "Jos Stam's stable fluids in plain JavaScript; drag across the plate to stir it.",
    poster: pick(D.fluid) },
  { id: 'optim', slug: 'optimizer-race', title: 'Optimizer Race', cta: 'Open Optimizer Race',
    text: 'SGD, momentum, RMSProp and Adam start from one point on the same bumpy loss surface; momentum is the one that rolls out of the first dip.',
    poster: pick(D.optim) },
];

export const labHref = (d: LabDemo) => `/lab/${d.slug}/`;
