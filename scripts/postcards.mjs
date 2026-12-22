// The still pictures: every page's first paint, and all a page shows without WebGL or with reduced motion.
//   node scripts/postcards.mjs              every stop and small island, wide and tall, then the share images
//   node scripts/postcards.mjs --only lab,carbopol   just those (runs side by side are fine)
//   node scripts/postcards.mjs --og         only the share images
//   node scripts/postcards.mjs --things     only the six objects on the About page
import http from 'node:http';
import { gunzipSync } from 'node:zlib';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import sharp from 'sharp';
import { rolldown } from 'rolldown';
import { ROOT, args, launch } from './qa-lib.mjs';

const A = args(), SRC = join(ROOT, 'design/estudio'), OUT = join(SRC, 'postales'), only = A.only ? String(A.only).split(',') : null;
const STOPS = [['ledge', 0], ['carbopol', 1], ['routegraph', 2], ['lab', 3], ['heart-pump', 4], ['turbo-files', 5], ['workshop', 6]];
const MOONS = ['pinn-playground', 'fluid-playground', 'ask-the-papers', 'optimizer-race', 'operator-vs-solver', 'ridge-route', 'signal-flight'];
const THINGS = ['notebook', 'cards', 'gamepad', 'graz', 'citi', 'falabella'];
const wanted = (n) => !A.og && !A.things && (!only || only.includes(n));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2' };

let saved = null, share = '';
const bundle = await rolldown({ input: join(SRC, 'postal.mjs'), transform: { define: { HEART_MESH: '""' } } });
const { output } = await bundle.generate({ format: 'esm' });
const things = await (await rolldown({ input: join(SRC, 'mesa.mjs') })).generate({ format: 'esm' });
const server = http.createServer((q, r) => {
  const path = new URL(q.url, 'http://x').pathname;
  if (path === '/save') { const c = []; q.on('data', (d) => c.push(d)); q.on('end', () => { saved(Buffer.concat(c)); r.end(); }); return; }
  const send = (body, type) => { r.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' }); r.end(body); };
  if (path === '/') return send('<!doctype html><canvas style="display:block"></canvas><script type="module" src="/postal.js"></script>', 'text/html');
  if (path === '/postal.js') return send(output[0].code, 'text/javascript');
  if (path === '/share') return send(share, 'text/html');
  if (path === '/things') return send(THINGS.map((n) => `<p data-object="${n}"><canvas width="520" height="432"></canvas>`).join('') + '<script type="module">import { keepsakes, SUNRISE } from "/mesa.js"; keepsakes(SUNRISE); document.title = "ready"</script>', 'text/html');
  if (path === '/mesa.js') return send(things.output[0].code, 'text/javascript');
  if (path === '/heart.bin') return send(readFileSync(join(ROOT, 'public/data/heart/occluder.bin')), 'application/octet-stream');
  const file = path.startsWith('/fonts/') ? join(ROOT, 'public', path) : join(SRC, path);
  if (path.includes('..') || !existsSync(file)) { r.writeHead(404); return r.end(); }
  send(readFileSync(file), types[extname(file)] || 'application/octet-stream');
});
await new Promise((ok) => { server.listen(0, '127.0.0.1', ok); });
const PORT = server.address().port;

const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on('pageerror', (e) => console.error(String(e)));
const open = async (query) => { await page.goto(`http://127.0.0.1:${PORT}/${query}`); await page.waitForFunction(() => document.title === 'ready', null, { timeout: 60000 }); };
// wide pictures are 1.9 to 1, the widest view the live camera gives, so the two match at any window size
async function card(name, s) {
  for (const [suffix, w, h, up] of [['', 2052, 1080, 1.5], ['-tall', 864, 1870, 1.5]]) {
    const done = new Promise((ok) => { saved = ok; });
    await page.evaluate(([a, b, c, d]) => window.draw(a, b, c, d), [s, Math.round(w * up), Math.round(h * up), s === 6 ? 120 : 70]);
    const info = await sharp(await done).resize(w, h, { kernel: 'lanczos3' }).avif({ quality: 56, effort: 6, chromaSubsampling: '4:2:0' }).toFile(join(OUT, `${name}${suffix}.avif`));
    console.log(`${name}${suffix}`, `${(info.size / 1024).toFixed(0)} KB`);
  }
}
if (STOPS.some(([n]) => wanted(n))) { await open(''); for (const [n, s] of STOPS) if (wanted(n)) await card(n, s); }
for (const [i, n] of MOONS.entries()) if (wanted(n)) { await open(`?moon=${i}`); await card(n, 3); }

// the objects on the About page, on nothing
if (A.things || (!A.only && !A.og)) {
  mkdirSync(join(OUT, 'objetos'), { recursive: true });
  await open('things');
  for (const n of THINGS) {
    const png = await page.evaluate((id) => document.querySelector(`[data-object=${id}] canvas`).toDataURL('image/png').split(',')[1], n);
    const info = await sharp(Buffer.from(png, 'base64')).avif({ quality: 60, effort: 6 }).toFile(join(OUT, 'objetos', `${n}.avif`));
    console.log(`objetos/${n}`, `${(info.size / 1024).toFixed(0)} KB`);
  }
}

// share images: the same pictures with a name on them
if (A.og || (!A.only && !A.things)) {
  const shares = [
    ['fall', 'ledge', 'Tomás Erdmannsdörffer', 'left'], ['work', 'routegraph', 'Work', 'right'], ['lab', 'lab', 'The lab', 'left'], ['about', 'workshop', 'About Tomás', 'left'],
    ['work-carbopol-pinn-compression', 'carbopol', 'Smaller PINNs for Carbopol flow', 'left'], ['work-routegraph', 'routegraph', 'Routing congestion from graphs', 'right'],
    ['work-lvad-rm', 'heart-pump', 'Heart-pump speed with reward machines', 'right'], ['work-turbo-files', 'turbo-files', 'Turbo Files', 'left'],
    ...[['PINN Playground', 0], ['Fluid Playground', 1], ['Ask the papers', 2], ['Optimizer Race', 3], ['Operator vs. solver', 4], ['Ridge Route', 5], ['Signal Flight', 6]].map(([t, i]) => [`demo-${MOONS[i]}`, MOONS[i], t, 'left']),
  ];
  await page.setViewportSize({ width: 1200, height: 630 });
  for (const [file, picture, title, side] of shares) {
    share = `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:Federo;src:url(/fonts/federo.woff2)}body{margin:0;width:1200px;height:630px;background:url(/postales/${picture}.avif) 50% 67%/cover;color:#fffdf6;display:flex;justify-content:${side === 'left' ? 'flex-start' : 'flex-end'};align-items:center}
      h1{font:400 ${title.length > 24 ? 68 : 82}px/1 Federo;${side === 'left' ? 'width:460px' : 'max-width:400px'};margin:0 60px;letter-spacing:-.012em;text-wrap:balance;text-shadow:0 0 34px rgb(9 24 54/.6),0 2px 6px rgb(9 24 54/.5)}${picture === 'ledge' ? 'body{align-items:flex-start;padding-top:64px;height:566px}h1{width:900px}' : ''}</style><h1>${title.replace(/\S+-\S+/, '<span style="white-space:nowrap">$&</span>')}</h1>`;
    await page.goto(`http://127.0.0.1:${PORT}/share`, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    const info = await sharp(await page.screenshot()).jpeg({ quality: 86, mozjpeg: true }).toFile(join(ROOT, 'public/og', `${file}.jpg`));
    console.log(`og/${file}.jpg`, `${(info.size / 1024).toFixed(0)} KB`);
  }
}
await browser.close(); server.close();
