// Frames from the site's own field, deterministic (v3, M5.2). Each frame opens
// /?capture=<state>&w&h&t[&mesh][&p] in a headed Chromium (the real GPU, WebGPU on), waits for
// window.__captureReady and screenshots the viewport.
//   node scripts/capture.mjs --name hero --state hero --w 1920 --h 1080 [--t 0] [--frames 1]
//                            [--fps 30] [--mesh <id>] [--p 0.5] [--yaw 0] [--full] [--dpr 1] [--base http://127.0.0.1:4322]
// Writes media/raw/frames/<name>/0001.png, 0002.png, ... (frame k at t + (k-1)/fps).
// Needs `npm run build && npx astro preview --host 127.0.0.1 --port 4322` running.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, args, launch } from './qa-lib.mjs';

const A = args({ base: 'http://127.0.0.1:4322', state: 'hero', w: 1920, h: 1080, t: 0, frames: 1, fps: 30, dpr: 1 });
const name = A.name && A.name !== true ? String(A.name) : String(A.state);
const [w, h, frames, fps, t0, dpr] = [A.w, A.h, A.frames, A.fps, A.t, A.dpr].map(Number);
const dir = join(ROOT, 'media', 'raw', 'frames', name);
mkdirSync(dir, { recursive: true });

const browser = await launch({ headed: true });
const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });

for (let k = 1; k <= frames; k++) {
  const q = new URLSearchParams({ capture: String(A.state), w: String(w), h: String(h), t: ((t0 + (k - 1) / fps)).toFixed(4) });
  if (A.mesh && A.mesh !== true) q.set('mesh', String(A.mesh));
  if (A.p !== undefined && A.p !== true) q.set('p', String(A.p));
  if (A.yaw !== undefined && A.yaw !== true) q.set('yaw', String(A.yaw));
  if (A.full) q.set('full', '1');
  await page.goto(`${A.base}/?${q}`, { waitUntil: 'load', timeout: 60000 });
  await page.bringToFront();
  await page.waitForFunction(() => window.__captureReady === true, null, { timeout: 90000 });
  const file = join(dir, `${String(k).padStart(4, '0')}.png`);
  await page.screenshot({ path: file });
  process.stdout.write(`\r${name} ${k}/${frames}`);
}
process.stdout.write('\n');
if (errors.length) console.log('page said:\n  ' + [...new Set(errors)].join('\n  '));
await browser.close();
