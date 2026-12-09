// WCAG 2.x contrast for colour pairs from design/tokens.json.
//   node scripts/contrast.mjs                         every pair listed in tokens.json "contrast"
//   node scripts/contrast.mjs ember/paper accent/night just these (token names or #RRGGBB)
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const T = JSON.parse(readFileSync(join(ROOT, 'design', 'tokens.json'), 'utf8'));
const hex = (k) => (k.startsWith('#') ? k : T.color[k]?.$value);
const lum = (h) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const pairs = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(T.contrast).filter((k) => !k.startsWith('$'));
for (const p of pairs) {
  const [a, b] = p.split('/');
  if (!hex(a) || !hex(b)) { console.log(`${p.padEnd(22)} unknown colour`); continue; }
  const r = ratio(hex(a), hex(b));
  const use = r >= 4.5 ? 'any text' : r >= 3 ? 'text 24px+ / marks' : 'never for text or meaningful marks';
  console.log(`${p.padEnd(22)} ${r.toFixed(2).padStart(6)}  ${use}`);
}
