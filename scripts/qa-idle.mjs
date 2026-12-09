// Motion when nobody touches (v5, M16.1): at each stop, two screenshots 600 ms apart and the share
// of pixels that changed (summed |dR|+|dG|+|dB| > 30). Home stops are svh into #story; the other
// routes are measured at their top, 3.5 s after load.
//   node scripts/qa-idle.mjs --label v5-idle [--vps 1440x900,390x844] [--stops 0,80,140,200,260,320,380] [--routes /work/,/about/]
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { ROOT, args, launch, sleep } from './qa-lib.mjs';

const A = args({ base: 'http://127.0.0.1:4322', vps: '1440x900,390x844', stops: '0,80,140,200,260,320,380', routes: '/work/,/work/carbopol-pinn-compression/,/about/,/lab/,/lab/pinn-playground/', label: 'idle' });
async function changed(a, b) {
  const [x, y] = await Promise.all([a, b].map((f) => sharp(f).removeAlpha().raw().toBuffer()));
  let n = 0;
  for (let i = 0; i < x.length; i += 3) if (Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2]) > 30) n++;
  return (100 * n) / (x.length / 3);
}
async function measure(page, dir, name) {
  const a = join(dir, `${name}-a.png`), b = join(dir, `${name}-b.png`);
  await page.screenshot({ path: a }); await sleep(600); await page.screenshot({ path: b });
  return changed(a, b);
}
const browser = await launch();
for (const vp of String(A.vps).split(',')) {
  const [w, h] = vp.split('x').map(Number), phone = w < 600;
  const dir = join(ROOT, 'qa', String(A.label), vp); mkdirSync(dir, { recursive: true });
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: phone, hasTouch: phone });
  const page = await ctx.newPage();
  await page.goto(A.base + '/', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__heartReady === true, null, { timeout: 30000 }).catch(() => {});
  await sleep(3000);
  let last = 0;
  for (const s of String(A.stops).split(',').map(Number)) {
    for (let k = last; k <= s; k += 10) {
      await page.evaluate((k) => { const st = document.getElementById('story'); window.scrollTo({ top: st.offsetTop + (k / 100) * innerHeight, behavior: 'instant' }); }, k);
      await sleep(60);
    }
    last = s; await sleep(900);
    console.log(`${vp} home ${s}svh: ${(await measure(page, dir, `home-${s}`)).toFixed(2)}% changed`);
  }
  for (const route of String(A.routes).split(',').filter(Boolean)) {
    await page.goto(A.base + route, { waitUntil: 'load' }); await sleep(3500);
    console.log(`${vp} ${route}: ${(await measure(page, dir, route.replace(/\//g, '_'))).toFixed(2)}% changed`);
  }
  await ctx.close();
}
await browser.close();
