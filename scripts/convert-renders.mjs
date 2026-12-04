// The hero renders (v3, M5.3): media/raw/frames/hero-4k-yaw<deg>/0001.png, captured by
// scripts/capture.mjs, become AVIF (quality 55) in public/media/heart-render-yaw<deg>.avif.
//   node scripts/capture.mjs --name hero-4k-yaw0 --state hero --w 3840 --h 2160 --yaw 0 --full
//   node scripts/convert-renders.mjs
import { readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import sharp from 'sharp';
import { ROOT } from './qa-lib.mjs';

const frames = join(ROOT, 'media', 'raw', 'frames');
for (const dir of readdirSync(frames).filter((d) => /^hero-4k-yaw-?\d+$/.test(d)).sort()) {
  const yaw = dir.replace('hero-4k-yaw', '');
  const out = join(ROOT, 'public', 'media', `heart-render-yaw${yaw}.avif`);
  await sharp(join(frames, dir, '0001.png')).avif({ quality: 55, effort: 6 }).toFile(out);
  console.log(relative(ROOT, out), Math.round(statSync(out).size / 1024), 'KB');
}
