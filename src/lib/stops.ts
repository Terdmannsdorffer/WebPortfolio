// The stops of the fall, in order. The homepage, the banners, the project list and the "keep falling"
// links all read them from here. `scene` is the stop's number in design/estudio/caida.mjs, `at` is
// where the traveller stands in the picture (its SX and SY), so a cropped still lines up with the live one.
import { LAB, labHref } from './lab';

const pictures = import.meta.glob<string>('../../design/estudio/postales/*.avif', { query: '?url', import: 'default', eager: true });
/** The still picture of a stop or of a small island; `-tall` is the one for upright screens. */
export const picture = (name: string) => {
  const url = pictures[`../../design/estudio/postales/${name}.avif`];
  if (!url) throw new Error(`No picture called ${name}: run node scripts/postcards.mjs --only ${name}`);
  return url;
};

export type Hour = 'noon' | 'dusk' | 'sunset' | 'night' | 'sunrise';
export interface Stop {
  id: string; scene: number; name: string; side: 'left' | 'right'; hour: Hour; at: [number, number];
  light: string;          // the sky's own colour, for the browser around the page
  text: string; href: string; link: string;
  work?: string;          // its case study in src/content/work
}

export const LEDGE = { id: 'ledge', scene: 0, name: 'Tomás Erdmannsdörffer', side: 'left', hour: 'noon', at: [29, 69], light: '#2c5a96' } as const;

export const STOPS: Stop[] = [
  { id: 'carbopol', scene: 1, name: 'Carbopol', side: 'left', hour: 'noon', at: [45.5, 67], light: '#3c6da8', work: 'carbopol-pinn-compression',
    text: 'I shrank a model to a twelfth of its size. It still predicted which way the gel flowed, but it struggled with speed.',
    href: '/work/carbopol-pinn-compression/', link: 'Read the gel study' },
  { id: 'routegraph', scene: 2, name: 'RouteGraph', side: 'right', hour: 'dusk', at: [54.5, 67], light: '#7d6f9f', work: 'routegraph',
    text: 'A chip model had seen 2,042 of our 3,164 test samples. We retrained it to find out which connections really mattered.',
    href: '/work/routegraph/', link: 'See what mattered' },
  { id: 'lab', scene: 3, name: 'The lab', side: 'left', hour: 'sunset', at: [45.5, 67], light: '#8f4f56',
    text: 'Can a network learn to predict a wave from an equation? Train one in PINN Playground and watch its mistakes take shape.',
    href: '/lab/pinn-playground/', link: 'Train a network' },
  { id: 'heart-pump', scene: 4, name: 'Heart pump control', side: 'right', hour: 'night', at: [53, 67], light: '#0d2140', work: 'lvad-rm',
    text: 'I tested a heart pump controller in 2,048 simulations. When I raised the blood pressure, a different controller took the lead.',
    href: '/work/lvad-rm/', link: 'Compare the controllers' },
  { id: 'turbo-files', scene: 5, name: 'Turbo Files', side: 'left', hour: 'night', at: [45.5, 69], light: '#0d2140', work: 'turbo-files',
    text: 'A mine needed to send large files over a patchy connection. My service went into production there. It resumes each upload where it left off.',
    href: '/work/turbo-files/', link: 'See how it resumes' },
  { id: 'workshop', scene: 6, name: 'My workshop', side: 'left', hour: 'sunrise', at: [74, 66], light: '#80607f',
    text: 'I draw, collect Pokémon cards and play Souls games. I’m open to ML roles in Santiago or remote.',
    href: 'mailto:terdmannsdorffer@gmail.com', link: 'Write to me' },
];
export const stopFor = (work: string) => STOPS.find((s) => s.work === work)!;

/** The seven small islands around the lab, in the order the scene builds them. */
export const ISLANDS = ['pinn', 'fluid', 'rag', 'optim', 'fno', 'ridge', 'signal'].map((id) => LAB.find((d) => d.id === id)!);
export const island = (slug: string) => {
  const i = ISLANDS.findIndex((d) => d.slug === slug);
  return { moon: i, demo: ISLANDS[i], next: ISLANDS[i + 1] };
};
export { labHref };
