// Screenshots of a few places with extra CSS injected, to compare design options side by side.
//   node scripts/qa-variants.mjs --label m11-variants --name B --css ":root{--mist:#EDEEF3}" [--vps 1440x900,390x844]
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, args, launch, sleep } from './qa-lib.mjs';

const A = args({ base: 'http://127.0.0.1:4322', vps: '1440x900,390x844', name: 'A', css: '', label: 'variants' });
// [file name, route, svh into #story or null for the top]. Numbered names, so qa-sheet.mjs can
// read the folder: 01 home top, 02 home fibres, 03 home demos, 04 work, 05 about, 06 lab, 07 a demo page
const PLACES = [['01', '/', null], ['02', '/', 260], ['03', '/', 760], ['04', '/work/', null], ['05', '/about/', null], ['06', '/lab/', null], ['07', '/lab/pinn-playground/', null]];
const browser = await launch();
for (const vp of String(A.vps).split(',')) {
  const [w, h] = vp.split('x').map(Number);
  const phone = w < 600;
  const dir = join(ROOT, 'qa', String(A.label), String(A.name), vp);
  mkdirSync(dir, { recursive: true });
  for (const [file, route, s] of PLACES) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: phone, hasTouch: phone, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.goto(A.base + route, { waitUntil: 'load' });
    if (A.css && A.css !== true) await page.addStyleTag({ content: String(A.css) });
    await page.waitForFunction(() => window.__fieldReady === true, null, { timeout: 8000 }).catch(() => {});
    await sleep(2500);                       // the intro, when it plays, takes 1.6 s
    if (s !== null) {
      for (let k = 0; k <= s; k += 20) {      // walk there, so the scenes play as they would for a reader
        await page.evaluate((k) => { const st = document.getElementById('story'); window.scrollTo({ top: st.offsetTop + (k / 100) * innerHeight, behavior: 'instant' }); }, k);
        await sleep(120);
      }
      await sleep(800);
    }
    await page.screenshot({ path: join(dir, `${file}.png`) });
    await ctx.close();
  }
}
await browser.close();
console.log(`qa/${A.label}/${A.name}`);
