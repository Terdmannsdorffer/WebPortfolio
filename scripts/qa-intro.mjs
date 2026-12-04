// Frames of the home intro (M6.1) at fixed times after navigation, in a fresh session.
// node scripts/qa-intro.mjs [--w 1440 --h 900] [--out qa/m6.1]
import { chromium } from 'playwright';
import { args } from './qa-lib.mjs';
const a = args({ w: 1440, h: 900, out: 'qa/m6.1', base: 'http://127.0.0.1:4322' });
const browser = await chromium.launch({ headless: false, args: ['--enable-unsafe-webgpu'] });
const ctx = await browser.newContext({ viewport: { width: +a.w, height: +a.h }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
const t = Date.now();
await page.goto(a.base + '/', { waitUntil: 'commit' });
for (const ms of [250, 500, 750, 1000, 1250, 1500, 1800, 2500]) {
  const wait = ms - (Date.now() - t);
  if (wait > 0) await page.waitForTimeout(wait);
  const at = Date.now() - t;
  const intro = await page.evaluate(() => 'intro' in document.documentElement.dataset).catch(() => null);
  await page.screenshot({ path: `${a.out}/${a.w}-${String(ms).padStart(4, '0')}.png` });
  console.log(ms, 'taken at', at, 'intro', intro);
}
console.log('errors', errors.length, errors.join('\n'));
await browser.close();
