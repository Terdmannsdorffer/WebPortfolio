// Frames from the site's own field, deterministic (v3, M5.2 to M5.4). Opens
// /?capture=<state>&w&h&t[&mesh][&p][&yaw][&full][&ground][&still] in a headed Chromium (the real
// GPU, WebGPU on), waits for window.__captureReady and screenshots the viewport; later frames are
// drawn in the same page (window.__captureFrame), at t + (k-1)/fps and, with --yaw-to, a yaw that
// steps evenly from --yaw toward --yaw-to (exclusive, so a 0 to 360 sweep loops), or with
// --sway <deg> swings round --yaw and back once over the frames (a loop too).
//   node scripts/capture.mjs --name hero --state hero --w 1920 --h 1080 [--t 0] [--frames 1]
//        [--fps 30] [--mesh <id>] [--p 0.5] [--yaw 0] [--yaw-to 360 | --sway 35] [--full] [--ground paper]
//        [--still] [--dpr 1] [--base http://127.0.0.1:4322]
// Writes media/raw/frames/<name>/0001.png, 0002.png, ...
// --mesh <id> serves /data/atlas/<id>/ from data-raw/atlas-dots/<id>/ (tools/build_heart_points.py
// --atlas), so atlas data never enters public/.
// Needs `npm run build && npx astro preview --host 127.0.0.1 --port 4322` running.
import { mkdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, args, launch } from './qa-lib.mjs';

const A = args({ base: 'http://127.0.0.1:4322', state: 'hero', w: 1920, h: 1080, t: 0, frames: 1, fps: 30, dpr: 1 });
const name = A.name && A.name !== true ? String(A.name) : String(A.state);
const [w, h, frames, fps, t0, dpr] = [A.w, A.h, A.frames, A.fps, A.t, A.dpr].map(Number);
const yaw0 = A.yaw !== undefined && A.yaw !== true ? Number(A.yaw) : 0;
const yawTo = A['yaw-to'] !== undefined && A['yaw-to'] !== true ? Number(A['yaw-to']) : null;
const dir = join(ROOT, 'media', 'raw', 'frames', name);
mkdirSync(dir, { recursive: true });

const browser = await launch({ headed: true });
const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });
await page.route('**/data/atlas/**', (route) => {
  const rel = new URL(route.request().url()).pathname.replace(/^\/data\/atlas\//, '');
  const file = join(ROOT, 'data-raw', 'atlas-dots', ...rel.split('/'));
  if (!existsSync(file)) return route.fulfill({ status: 404, body: 'not built: ' + rel });
  return route.fulfill({ status: 200, body: readFileSync(file), contentType: file.endsWith('.json') ? 'application/json' : 'application/octet-stream' });
});

const tAt = (k) => t0 + (k - 1) / fps;
const sway = A.sway !== undefined && A.sway !== true ? Number(A.sway) : 0;
const yawAt = (k) => (sway ? yaw0 + sway * Math.sin((2 * Math.PI * (k - 1)) / frames)
  : yawTo === null ? yaw0 : yaw0 + ((yawTo - yaw0) * (k - 1)) / frames);
const q = new URLSearchParams({ capture: String(A.state), w: String(w), h: String(h), t: tAt(1).toFixed(4) });
if (A.mesh && A.mesh !== true) q.set('mesh', String(A.mesh));
if (A.p !== undefined && A.p !== true) q.set('p', String(A.p));
if (yawAt(1)) q.set('yaw', String(yawAt(1)));
if (A.full) q.set('full', '1');
if (A.ground && A.ground !== true) q.set('ground', String(A.ground));
if (A.still) q.set('still', '1');
await page.goto(`${A.base}/?${q}`, { waitUntil: 'load', timeout: 60000 });
await page.bringToFront();
await page.waitForFunction(() => window.__captureReady === true, null, { timeout: 120000 });
for (let k = 1; k <= frames; k++) {
  if (k > 1) await page.evaluate((o) => window.__captureFrame(o), { t: tAt(k), yaw: yawAt(k) });
  await page.screenshot({ path: join(dir, `${String(k).padStart(4, '0')}.png`) });
  process.stdout.write(`\r${name} ${k}/${frames}`);
}
process.stdout.write('\n');
if (errors.length) console.log('page said:\n  ' + [...new Set(errors)].join('\n  '));
await browser.close();
