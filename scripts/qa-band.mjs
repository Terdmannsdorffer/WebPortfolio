// How much of the phone story's top band holds the scene (v5, M17.1): the share of pixels in the
// band (from --top to --bottom of the screen's height: under the header, down to the words'
// sticky line) that are far (summed |dR|+|dG|+|dB| > 40) from every ground colour in
// design/tokens.json. Reads qa-boundary's screenshots: forward frames 0NNN.png, backward bNNN.png
// (NNN = svh into the story). Frames under --min percent are flagged LOW.
//   node scripts/qa-band.mjs qa/m17.1/390x844 [--from 100] [--to 380] [--min 5] [--top 0.08] [--bottom 0.54]
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? Number(argv[i + 1]) : d; };
const dir = argv.find((a, i) => !a.startsWith('--') && !(argv[i - 1] || '').startsWith('--'));
const FROM = opt('from', 0), TO = opt('to', 99999), MIN = opt('min', 5), TOP = opt('top', 0.08), BOTTOM = opt('bottom', 0.54);
const tok = JSON.parse(readFileSync(join(ROOT, 'design', 'tokens.json'), 'utf8')).color;
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const GROUNDS = ['plate', 'night', 'paper', 'mist', 'signal'].map((k) => rgb(tok[k].$value));

let low = 0;
const rows = [];
for (const f of readdirSync(dir).filter((f) => /^b?\d+\.png$/.test(f)).sort()) {
  const s = Number(f.replace(/\D/g, ''));
  if (s < FROM || s > TO) continue;
  const { data, info } = await sharp(join(dir, f)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, X = Math.floor(W * 0.95);
  const y0 = Math.floor(H * TOP), y1 = Math.floor(H * BOTTOM);
  let c = 0, n = 0;
  for (let y = y0; y < y1; y++) for (let x = 0; x < X; x++) {
    const i = (y * W + x) * 3; n++;
    if (!GROUNDS.some((g) => Math.abs(data[i] - g[0]) + Math.abs(data[i + 1] - g[1]) + Math.abs(data[i + 2] - g[2]) <= 40)) c++;
  }
  const pct = (100 * c) / n;
  if (pct < MIN) low++;
  rows.push(`${pct < MIN ? 'LOW' : 'ok '} ${f}  ${pct.toFixed(1)}% of the band is scene`);
}
console.log(rows.join('\n'));
console.log(low ? `${low} frame(s) under ${MIN}% in ${dir}` : `Every frame at ${MIN}% or more in ${dir}`);
process.exit(low ? 1 : 0);
