// A contact sheet of one qa:screens folder, to look at a whole scroll at once.
//   node scripts/qa-sheet.mjs qa/<label>/<route>/<w>x<h> [cols] [thumbWidth]
import sharp from 'sharp';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
const [dir, cols = 6, tw = 360] = process.argv.slice(2);
const files = readdirSync(dir).filter((f) => /^\d+\.png$/.test(f)).sort();
const meta = await sharp(join(dir, files[0])).metadata();
const W = Number(tw), H = Math.round((W * meta.height) / meta.width), C = Number(cols), R = Math.ceil(files.length / C);
const tiles = await Promise.all(files.map(async (f, i) => ({
  input: await sharp(join(dir, f)).resize(W, H).png().toBuffer(),
  left: (i % C) * (W + 4), top: Math.floor(i / C) * (H + 4),
})));
const out = join(dir, 'sheet.png');
await sharp({ create: { width: C * (W + 4), height: R * (H + 4), channels: 3, background: '#000' } }).composite(tiles).png().toFile(out);
console.log(out);
