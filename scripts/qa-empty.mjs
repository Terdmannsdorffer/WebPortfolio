// Finds screenshots with nothing on them: a frame is EMPTY when fewer than --min percent of its
// pixels are "content", i.e. far (more than --tol, summed |dR|+|dG|+|dB|) from every ground colour
// in design/tokens.json (plate, night, paper, mist, signal) and from the frame's own median colour
// (which catches a ground caught halfway between two colours). The right 3% is ignored (scrollbar,
// chapter marker). Also prints the mean colour of the content pixels (a quick check of tint).
//   node scripts/qa-empty.mjs qa/m10.2/1440x900 [--min 2.5] [--tol 40]
// Exit 1 if any frame is empty.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? Number(argv[i + 1]) : d; };
const dir = argv.find((a, i) => !a.startsWith('--') && !(argv[i - 1] || '').startsWith('--'));
const MIN = opt('min', 2.5), TOL = opt('tol', 40);
const tok = JSON.parse(readFileSync(join(ROOT, 'design', 'tokens.json'), 'utf8')).color;
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const GROUNDS = ['plate', 'night', 'paper', 'mist', 'signal'].map((k) => rgb(tok[k].$value));

async function contentPercent(file) {
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, X = Math.floor(W * 0.97);
  const med = [0, 1, 2].map((ch) => {
    const h = new Uint32Array(256);
    for (let y = 0; y < H; y++) for (let x = 0; x < X; x++) h[data[(y * W + x) * 3 + ch]]++;
    let a = 0; for (let v = 0; v < 256; v++) { a += h[v]; if (a >= (X * H) / 2) return v; } return 255;
  });
  const G = [...GROUNDS, med];
  let c = 0; const sum = [0, 0, 0];
  for (let y = 0; y < H; y++) for (let x = 0; x < X; x++) {
    const i = (y * W + x) * 3;
    if (!G.some((g) => Math.abs(data[i] - g[0]) + Math.abs(data[i + 1] - g[1]) + Math.abs(data[i + 2] - g[2]) <= TOL)) {
      c++; sum[0] += data[i]; sum[1] += data[i + 1]; sum[2] += data[i + 2];
    }
  }
  return { pct: (100 * c) / (X * H), mean: sum.map((v) => Math.round(v / Math.max(1, c))) };
}

let empty = 0;
for (const f of readdirSync(dir).filter((f) => /\.(png|jpe?g)$/i.test(f)).sort()) {
  const { pct, mean } = await contentPercent(join(dir, f));
  const bad = pct < MIN;
  if (bad) empty++;
  console.log(`${bad ? 'EMPTY' : 'ok   '} ${f}  ${pct.toFixed(2)}% content, mean content colour rgb(${mean.join(',')})`);
}
console.log(empty ? `${empty} empty frame(s) in ${dir}` : `No empty frames in ${dir}`);
process.exit(empty ? 1 : 0);
