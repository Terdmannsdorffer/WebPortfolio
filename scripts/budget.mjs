// The section 9 budgets, measured on the built site.
//   npm run build && npx astro preview --host 127.0.0.1 --port 4322   (in another terminal)
//   npm run budget [-- --base http://127.0.0.1:4322 --routes /,/work/x/ --idle 8000]
// For each route, a phone and a desktop load the page and sit idle; every request is logged.
// Sizes are gzip sizes of the built files (as Cloudflare serves text), or the raw size for files
// that are already compressed (AVIF, MP4, WOFF2, the .bin dot buffers are gzip inside).
// Fails (exit 1) if a budget is exceeded.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSizeSync } from 'gzip-size';
import { ROOT, args, builtRoutes, launch, sleep } from './qa-lib.mjs';

const A = args({ base: 'http://127.0.0.1:4322', idle: 8000 });
const routes = A.routes && A.routes !== true ? String(A.routes).split(',') : builtRoutes().filter((r) => !r.includes('qa-missing'));
const KB = 1024, MB = 1024 * 1024;
const THREE_D = /\/(?:atlas\/islas|_astro\/(?:three\.webgpu|heart)\.[^/]*)\.js$/;
const COMPRESSED = /\.(avif|webp|jpe?g|png|mp4|webm|woff2|bin|gz)$/i;

const cache = new Map();
function size(url) {
  const path = decodeURIComponent(new URL(url).pathname);
  if (cache.has(path)) return cache.get(path);
  let file = join(ROOT, 'dist', path);
  if (path.endsWith('/')) file = join(file, 'index.html');
  let s = null;
  if (existsSync(file)) {
    const buf = readFileSync(file);
    s = COMPRESSED.test(path) ? buf.length : gzipSizeSync(buf);
  }
  cache.set(path, s);
  return s;
}

const fmt = (b) => (b == null ? '?' : b >= MB ? (b / MB).toFixed(2) + ' MB' : (b / KB).toFixed(1) + ' KB');
const fails = [];
const check = (what, val, max) => {
  const ok = val <= max;
  if (!ok) fails.push(`${what}: ${fmt(val)} > ${fmt(max)}`);
  return `${fmt(val).padStart(9)} / ${fmt(max).padEnd(8)} ${ok ? 'ok' : 'OVER'}`;
};

const browser = await launch({ headed: !A.headless });
const rows = [];
for (const route of routes) {
  for (const phone of [true, false]) {
    const ctx = await browser.newContext(phone
      ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }
      : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const reqs = [];
    page.on('request', (r) => { if (r.url().startsWith(A.base)) reqs.push(r.url()); });
    await page.goto(A.base + route, { waitUntil: 'load' }).catch(() => {});
    await sleep(Number(A.idle));
    await ctx.close();
    const urls = [...new Set(reqs)];
    const iFirst3d = urls.findIndex((u) => THREE_D.test(u));
    const before3d = (iFirst3d < 0 ? urls : urls.slice(0, iFirst3d)).filter((u) => /\.js(\?|$)/.test(u));
    // inline scripts count too: they're part of the HTML, so they ride in the document's size
    const jsBefore = before3d.reduce((s, u) => s + (size(u) ?? 0), 0);
    const threeD = urls.filter((u) => THREE_D.test(u)).reduce((s, u) => s + (size(u) ?? 0), 0);
    const total = urls.reduce((s, u) => s + (size(u) ?? 0), 0);
    const bins = urls.filter((u) => /\/data\/heart\/.*\.bin$/.test(u)).map((u) => [u.split('/').pop(), size(u)]);
    rows.push({ route, phone, jsBefore, threeD, total, bins, n: urls.length });
  }
}
await browser.close();

console.log('Per page (gzip sizes of everything requested in the first ' + A.idle / 1000 + ' s, no scrolling)\n');
for (const r of rows) {
  const dev = r.phone ? 'phone  ' : 'desktop';
  console.log(`${r.route.padEnd(36)} ${dev}  requests ${String(r.n).padStart(3)}`);
  console.log(`    JS before the 3D chunk ${check(`${r.route} ${dev} JS before 3D`, r.jsBefore, 120 * KB)}`);
  if (r.threeD) console.log(`    3D chunk               ${fmt(r.threeD).padStart(9)}`);
  if (r.bins.length) console.log(`    dot buffers            ${r.bins.map(([f, s]) => `${f} ${fmt(s)}`).join(', ')}`);
  if (r.route === '/') console.log(`    home transfer          ${check(`home ${dev} transfer`, r.total, r.phone ? 1.5 * MB : 3 * MB)}`);
  else console.log(`    transfer               ${fmt(r.total).padStart(9)}`);
  if (r.phone && r.bins.some(([f]) => f === 'p200.bin')) fails.push(`${r.route} phone loaded p200.bin`);
}

// the heart's buffers, from the build, whether or not a page asked for them
const manifest = JSON.parse(readFileSync(join(ROOT, 'dist', 'data', 'heart', 'manifest.json'), 'utf8'));
const lv = manifest.surface.levels;
const binSize = (f) => size(A.base + '/data/heart/' + f) ?? 0;
console.log('\nDot buffers in the build');
for (const f of [...lv.map((l) => l.file), 'occluder.bin']) console.log(`    ${f.padEnd(14)} ${fmt(binSize(f)).padStart(9)}`);
const preview = binSize(lv[0].file);
const detail = lv.slice(1).reduce((s, l) => s + binSize(l.file), 0);
console.log(`    preview data (${lv[0].file})       ${check('3D preview data', preview, 300 * KB)}`);
console.log(`    full detail (the other levels) ${check('full detail', detail, 2 * MB)}`);

console.log(fails.length ? `\nOver budget:\n  ${fails.join('\n  ')}` : '\nAll budgets met.');
process.exit(fails.length ? 1 : 0);
