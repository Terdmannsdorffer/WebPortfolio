// v5, M20.1: each work entry's figure, by slug, for the home page's selected work and the Work
// index's preview. An entry without one shows no figure.
import TransferFigure from '../components/TransferFigure.astro';
import CompressionFigure from '../components/CompressionFigure.astro';
import LvadFigure from '../components/LvadFigure.astro';
import RouteGraphFigure from '../components/RouteGraphFigure.astro';

export const WORK_FIGURES: Record<string, any> = {
  'carbopol-pinn-compression': CompressionFigure,
  'lvad-rm': LvadFigure,
  'turbo-files': TransferFigure,
  routegraph: RouteGraphFigure,
};
