// The browser and phone icons: the round glasses from the header on a piece of the sail.
//   node scripts/icons.mjs     writes public/favicon.svg and the PNGs beside it
import { writeFileSync } from 'node:fs';
import sharp from 'sharp';

const CLOTH = '#ffb938', TRIM = '#ec5a45', THREAD = '#fffdf6', INK = '#14213a';
const out = (name) => new URL(`../public/${name}`, import.meta.url);
const glasses = (stroke) => `<g fill="none" stroke="${INK}" stroke-width="${stroke}"><circle cx="18.500" cy="34.500" r="10.200"/><circle cx="45.500" cy="34.500" r="10.200"/><path stroke-width="${stroke * .82}" d="M27.500 30.500Q32 25.500 36.500 30.500"/></g>`;
const doc = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${body}</svg>`;

// small: the shape of the site's buttons, a little sail
const small = doc(`<path fill="${CLOTH}" d="M2 20C2 11 17 7 32 7S62 11 62 20V52Q62 57 57 57H7Q2 57 2 52Z"/>${glasses(5)}`);
// large: the cloth fills the square, with the sail's coral hem and its seams. Phones cut their own corners.
const hem = Array.from({ length: 8 }, (_, i) => `<path fill="${THREAD}" d="M${i * 8} 62 ${i * 8 + 4} 54.500 ${i * 8 + 8} 62Z"/>`).join('');
const seams = [16, 32, 48].map((x) => `<path d="M${x} 0V50" stroke="#c97a16" stroke-width=".5" stroke-dasharray="1.600 1.200"/>`).join('');
const large = (scale) => doc(`<path fill="${CLOTH}" d="M0 0H64V64H0Z"/>${seams}<path fill="${TRIM}" d="M0 52.500H64V64H0Z"/><path fill="${THREAD}" d="M0 50.500H64V51.700H0Z"/>${hem}
  <g transform="translate(32 ${27}) scale(${scale}) translate(-32 -34.500)">${glasses(4.2)}</g>`);

writeFileSync(out('favicon.svg'), small.replace(/(\.\d*?)0+(?=\D)/g, '$1') + '\n');
for (const [name, size, scale] of [['apple-touch-icon.png', 180, 1], ['icon-192.png', 192, 1], ['icon-512.png', 512, 1], ['icon-maskable-512.png', 512, .84]]) {
  await sharp(Buffer.from(large(scale)), { density: 72 * size / 64 }).resize(size, size).png({ palette: true }).toFile(out(name).pathname.replace(/^\/([A-Z]:)/i, '$1'));
}
