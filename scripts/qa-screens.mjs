// Screenshots of every route at four viewports, scrolled top to bottom in steps of 0.8 screens.
//   npm run qa:screens -- --label baseline [--routes /,/work/x/] [--base http://127.0.0.1:4322]
//                         [--viewports 390x844,1440x900] [--headless]
// Writes qa/<label>/<route-slug>/<w>x<h>/<nn>.png and prints, per page: console errors, the H1's
// top on the first screen, and whether the page overflows sideways.
// Needs `npm run build && npx astro preview --host 127.0.0.1 --port 4322` running. In Git Bash, prefix MSYS_NO_PATHCONV=1 when
// passing --routes, or "/" is rewritten into a Windows path.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, args, builtRoutes, slug, launch, sleep } from './qa-lib.mjs';

const A = args({ base: 'http://127.0.0.1:4322', viewports: '390x844,768x1024,1440x900,1920x1080' });
const label = A.label && A.label !== true ? A.label : new Date().toISOString().replace(/[:.]/g, '-');
const routes = A.routes && A.routes !== true ? String(A.routes).split(',') : builtRoutes();
const viewports = String(A.viewports).split(',').map((s) => s.split('x').map(Number));
const maxSteps = Number(A.max ?? 40);

const browser = await launch({ headed: !A.headless });
const report = [];
for (const route of routes) {
  for (const [w, h] of viewports) {
    const phone = w < 600;
    const ctx = await browser.newContext({
      viewport: { width: w, height: h },
      deviceScaleFactor: 1,
      isMobile: phone, hasTouch: phone,
    });
    const page = await ctx.newPage();
    const errors = [];
    // the missing route's own 404 is the point of visiting it, not an error
    const expect404 = route.includes('qa-missing');
    page.on('console', (m) => {
      if (m.type() !== 'error') return;
      if (expect404 && /status of 404/.test(m.text()) && m.location().url.replace(/\/$/, '') === (A.base + route).replace(/\/$/, '')) return;
      errors.push(m.text().slice(0, 200));
    });
    page.on('pageerror', (e) => errors.push('pageerror: ' + String(e.message).slice(0, 200)));
    const dir = join(ROOT, 'qa', label, slug(route), `${w}x${h}`);
    mkdirSync(dir, { recursive: true });
    let status = 0;
    try {
      const res = await page.goto(A.base + route, { waitUntil: 'load', timeout: 30000 });
      status = res?.status() ?? 0;
    } catch (e) { errors.push('goto: ' + e.message.split('\n')[0]); }
    // the loading screen drops on any key; the field says when its first frame is drawn
    await page.waitForFunction(() => window.__fieldReady === true, null, { timeout: 4000 }).catch(() => {});
    await page.keyboard.press('Shift').catch(() => {});
    await sleep(600);
    const first = await page.evaluate(() => {
      const h1 = document.querySelector('h1');
      return {
        h1Top: h1 ? Math.round(h1.getBoundingClientRect().top) : null,
        h1TopPct: h1 ? Math.round((h1.getBoundingClientRect().top / innerHeight) * 100) : null,
        overflow: document.documentElement.scrollWidth > innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        field: window.__fieldReady === true,
      };
    }).catch(() => ({}));
    let n = 0;
    for (;;) {
      await page.screenshot({ path: join(dir, String(n + 1).padStart(2, '0') + '.png') });
      n++;
      const more = await page.evaluate(() => {
        const before = scrollY;
        window.scrollTo({ top: scrollY + innerHeight * 0.8, behavior: 'instant' });
        return scrollY > before;
      }).catch(() => false);
      if (!more || n >= maxSteps) break;
      await sleep(600);
    }
    const row = { route, vp: `${w}x${h}`, status, shots: n, ...first, errors };
    report.push(row);
    console.log(
      `${route.padEnd(36)} ${row.vp.padEnd(10)} ${String(status).padEnd(4)} shots ${String(n).padStart(2)}  ` +
      `h1 ${row.h1Top ?? '-'}px (${row.h1TopPct ?? '-'}%)  overflow ${row.overflow ? 'YES ' + row.scrollWidth : 'no'}  ` +
      `field ${row.field ? 'yes' : 'no'}  errors ${errors.length}`,
    );
    for (const e of errors) console.log('    ' + e);
    await ctx.close();
  }
}
await browser.close();
const { writeFileSync } = await import('node:fs');
writeFileSync(join(ROOT, 'qa', label, 'report.json'), JSON.stringify(report, null, 1));
console.log(`\nqa/${label}/ written: ${report.reduce((s, r) => s + r.shots, 0)} screenshots.`);
