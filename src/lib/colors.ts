// The palette for scripts (canvas, WebGL, workers), from the same file the CSS is generated from.
import tokens from '../../design/tokens.json';

export const color = Object.fromEntries(
  Object.entries(tokens.color as Record<string, { $value: string }>).map(([k, v]) => [k, v.$value]),
) as Record<'plate' | 'signal' | 'ice' | 'mist' | 'paper' | 'ink' | 'halftone' | 'periwinkle' | 'muted' | 'night' | 'accent' | 'ember' | 'cold', string>;

/** '#RRGGBB' to [r, g, b] in 0..255 */
export const rgbOf = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
