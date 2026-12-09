// v5, M20.1: each work entry's figure, by slug, for the home page's selected work and the Work
// index's preview. An entry without one shows no figure.
import CompressionFigure from '../components/CompressionFigure.astro';

export const WORK_FIGURES: Record<string, any> = {
  'carbopol-pinn-compression': CompressionFigure,
};
