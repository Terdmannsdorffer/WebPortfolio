// Runs the Operator vs. Solver demo's race in a real browser and records the times it reports,
// for the home plate (which shows only measured numbers). Median of N runs, default settings.
//   node scripts/measure-fno.mjs [--runs 5]   (needs the preview on 127.0.0.1:4322)
// Writes src/data/fno-measured.json.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import os from 'node:os';
import { ROOT, args, launch } from './qa-lib.mjs';
const A = args({ base: 'http://127.0.0.1:4322', runs: 5, route: '/projects/fno-vs-solver/' });
const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(A.base + A.route, { waitUntil: 'load' });
const runs = [];
for (let i = 0; i < Number(A.runs); i++) {
  await page.click('#btn-race');
  await page.waitForFunction(() => document.getElementById('fd-status')?.textContent === 'Done'
    && /Done/.test(document.getElementById('op-status')?.textContent || ''), null, { timeout: 120000 });
  const r = await page.evaluate(() => Object.fromEntries(['fd-wall', 'fd-step', 'op-setup', 'op-eval', 'op-wall', 'nu-val', 'nx-val', 'K-val']
    .map((id) => [id, document.getElementById(id)?.textContent?.trim()])));
  runs.push(r);
  console.log(r);
}
await browser.close();
const med = (k) => { const v = runs.map((r) => Number(r[k])).sort((a, b) => a - b); return v[Math.floor(v.length / 2)]; };
const out = {
  measured: new Date().toISOString().slice(0, 10),
  how: `scripts/measure-fno.mjs: ${runs.length} races of ${A.route} at default settings in headed Chromium (Playwright), median`,
  machine: `${os.cpus()[0].model.trim()}, ${os.platform()}`,
  settings: { nu: runs[0]['nu-val'], nx: runs[0]['nx-val'], K: runs[0]['K-val'] },
  solverMs: med('fd-wall'), solverSteps: med('fd-step'),
  operatorMs: med('op-wall'), operatorSetupMs: med('op-setup'), operatorEvalMs: med('op-eval'),
};
writeFileSync(join(ROOT, 'src/data/fno-measured.json'), JSON.stringify(out, null, 1) + '\n');
console.log(out);
