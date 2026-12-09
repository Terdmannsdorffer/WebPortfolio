// Screenshots at fine scroll steps across one stretch of the home story, to check a hand-over.
//   node scripts/qa-boundary.mjs --from 700 --to 820 --step 10 [--vp 1440x900] [--label m1.3] [--back]
// from/to are in svh from the top of #story.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, args, launch, sleep } from './qa-lib.mjs';
const A = args({ base: 'http://127.0.0.1:4322', from: 700, to: 820, step: 10, vp: '1440x900', label: 'boundary' });
const [w, h] = String(A.vp).split('x').map(Number);
const phone = w < 600;
const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: phone, hasTouch: phone });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(A.base + '/', { waitUntil: 'load' });
await page.waitForFunction(() => window.__fieldReady === true, null, { timeout: 8000 }).catch(() => {});
await page.keyboard.press('Shift');
const dir = join(ROOT, 'qa', String(A.label), A.vp);
mkdirSync(dir, { recursive: true });
// walk there gradually so the scenes load and play as they would for a reader
for (let s = 0; s <= Number(A.to); s += Number(A.step)) {
  await page.evaluate((s) => { const st = document.getElementById('story'); window.scrollTo({ top: st.offsetTop + (s / 100) * innerHeight, behavior: 'instant' }); }, s);
  await sleep(s >= Number(A.from) ? Number(A.wait ?? 500) : 120);
  if (s >= Number(A.from)) await page.screenshot({ path: join(dir, `${String(s).padStart(4, '0')}.png`) });
}
if (A.back) {
  // go past the stretch, as a reader would, then walk back up through it
  await page.evaluate((s) => { const st = document.getElementById('story'); window.scrollTo({ top: st.offsetTop + (s / 100) * innerHeight, behavior: 'instant' }); }, Number(A.to) + 60);
  await sleep(1000);
  for (let s = Number(A.to); s >= Number(A.from); s -= Number(A.step)) {
    await page.evaluate((s) => { const st = document.getElementById('story'); window.scrollTo({ top: st.offsetTop + (s / 100) * innerHeight, behavior: 'instant' }); }, s);
    await sleep(Number(A.wait ?? 500));
    await page.screenshot({ path: join(dir, `b${String(s).padStart(4, '0')}.png`) });
  }
}
console.log(dir, 'errors', errors.length, errors.slice(0, 3));
await browser.close();
