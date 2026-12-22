// The moving pictures on the Lab page: every experiment filmed at its best moment, for seven seconds, with
// nothing around it. H.264 (libx264, yuv420p, crf 23 up by 2 until under 1.5 MB, faststart, 1200 x 720)
// into public/media/loops/<demo>.mp4, and the first frame as <demo>.avif.
//   node scripts/record-demos.mjs [--only fluid,optim] [--base http://127.0.0.1:4322]
// Needs `npm run build && npx astro preview --host 127.0.0.1 --port 4322` running, Chrome and ffmpeg.
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { ROOT, args, sleep } from './qa-lib.mjs';

const A = args({ base: 'http://127.0.0.1:4322' }), run = promisify(execFile);
const FF = [join(homedir(), 'AppData/Local/Microsoft/WinGet/Links/ffmpeg.exe'), 'ffmpeg'].find((p) => p === 'ffmpeg' || existsSync(p));
const OUT = join(ROOT, 'public', 'media', 'loops'), RAW = join(ROOT, 'media', 'raw', 'loops');
const W = 1200, H = 720, KEEP = 7;
mkdirSync(OUT, { recursive: true });
mkdirSync(RAW, { recursive: true });

const full = (what) => `${what}{position:fixed!important;inset:0!important;z-index:99!important;width:${W}px!important;height:${H}px!important;max-width:none!important;max-height:none!important;margin:0!important;aspect-ratio:auto!important}`;
const eight = (b, t) => [b.x + b.width * (0.5 + 0.36 * Math.sin(t)), b.y + b.height * (0.5 + 0.32 * Math.sin(2 * t))];
const drag = async (p, from, to, ms) => {
  await p.mouse.move(...from); await p.mouse.down();
  for (let k = 1; k <= ms / 16; k++) { const u = (k * 16) / ms; await p.mouse.move(from[0] + (to[0] - from[0]) * u, from[1] + (to[1] - from[1]) * u); await sleep(16); }
  await p.mouse.up();
};

// the whole instrument, larger, for the two that are made of words and numbers
const panel = (zoom, rest = '') => `.instrument{position:fixed!important;inset:0!important;z-index:99!important;zoom:${zoom};width:${W / zoom}px!important;max-width:none!important;height:${H / zoom}px!important;margin:0!important;padding:30px 36px!important;overflow:hidden}${rest}`;
const stir = async (p, from, to) => { for (let k = from; k <= to; k++) { await p.mouse.move(...eight(BOX, (k / 38) * 2 * Math.PI)); await sleep(16); } };

// each: its page, what fills the picture, what happens before the film starts and what happens during it
const DEMOS = {
  pinn: { slug: 'pinn-playground', css: full('#model-surface'),                      // half a minute into learning the shock, turned a little
    async before(p) { await p.evaluate(() => document.querySelector('[data-preset="shock"]').click()); await sleep(26000); },
    async during(p) {
      await p.mouse.move(600, 360); await p.mouse.down();
      for (let k = 1; k <= 400; k++) { await p.mouse.move(600 - 34 * Math.sin((k / 400) * 2 * Math.PI), 360); await sleep(15); }
      await p.mouse.up();
    } },
  fluid: { slug: 'fluid-playground', css: full('#fluid'), async before(p) { await p.mouse.move(...eight(BOX, 0)); await p.mouse.down(); await stir(p, 1, 232); }, async during(p) { await stir(p, 233, 610); await p.mouse.up(); } },
  rag: { slug: 'ask-the-papers', css: panel(1.36, '.settings-bar{display:none!important}.msgs{height:360px!important;min-height:0!important;max-height:none!important}.bts .panel:first-child{display:none}'),
    async before(p) { await p.fill('#q-input', 'What is the Fourier Neural Operator and why is it resolution-invariant?'); await p.keyboard.press('Enter'); await sleep(900); },
    async during(p) { await sleep(1300); await p.type('#q-input', 'How is FlashAttention different from standard attention?', { delay: 26 }); await p.keyboard.press('Enter'); } },
  optim: { slug: 'optimizer-race', css: full('#race'), async before(p) { await p.evaluate(() => document.querySelector('#restart').click()); await sleep(1300); } },
  fno: { slug: 'operator-vs-solver', css: panel(1.3, '.controls,.racer .sub,.verdict .note,.verdict>:nth-child(3){display:none!important}.race{margin-block:0 1.4rem!important}.racer canvas{height:250px!important}.verdict{grid-template-columns:1fr 1fr!important}'),
    async before(p) { await p.evaluate(() => document.querySelector('#btn-brutal').click()); await sleep(560); },
    async during(p) { await sleep(3700); await p.evaluate(() => document.querySelector('#btn-race').click()); } },
  ridge: { slug: 'ridge-route', css: full('#ridge canvas'), async before() { await sleep(1200); }, async during(p) { await sleep(900); await drag(p, [560, 150], [640, 520], 1500); } },
  signal: { slug: 'signal-flight', css: full('#signal canvas'), async before() { await sleep(9000); }, async during(p) { await sleep(1200); await p.evaluate(() => document.querySelector('#cut').click()); } },
};
const BOX = { x: 0, y: 0, width: W, height: H };

const queue = A.only && A.only !== true ? String(A.only).split(',') : Object.keys(DEMOS);
async function worker() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  for (let id; (id = queue.shift());) {
    const d = DEMOS[id], dir = join(RAW, id);
    rmSync(dir, { recursive: true, force: true });
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, recordVideo: { dir, size: { width: W, height: H } } });
    const t0 = Date.now(), page = await ctx.newPage();
    await page.goto(`${A.base}/lab/${d.slug}/`, { waitUntil: 'load' });
    await page.addStyleTag({ content: `html{scrollbar-width:none}.top{display:none!important}${d.css}` });
    const stage = page.locator('section.instrument').first();
    await stage.scrollIntoViewIfNeeded();
    await sleep(1200);                                        // fonts, workers and first frames settle
    await d.before?.(page);
    const start = (Date.now() - t0) / 1000;
    await Promise.all([d.during?.(page), sleep(KEEP * 1000 + 500)]);
    if (A.shot) await page.screenshot({ path: join(RAW, `${id}.png`) });
    await ctx.close();                                        // writes the video
    const webm = join(dir, readdirSync(dir).find((f) => f.endsWith('.webm'))), mp4 = join(OUT, `${id}.mp4`);
    let crf = 23;
    for (;;) {
      await run(FF, ['-y', '-loglevel', 'error', '-ss', start.toFixed(2), '-t', String(KEEP), '-i', webm, '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', String(crf), '-preset', 'slow', '-movflags', '+faststart', mp4]);
      if (statSync(mp4).size <= 1.5e6 || crf >= 41) break;
      crf += 2;
    }
    const png = join(dir, 'poster.png');
    await run(FF, ['-y', '-loglevel', 'error', '-i', mp4, '-frames:v', '1', png]);
    const still = await sharp(png).avif({ quality: 58 }).toFile(join(OUT, `${id}.avif`));
    console.log(`${id}: ${(statSync(mp4).size / 1e6).toFixed(2)} MB at crf ${crf}, still ${(still.size / 1024).toFixed(0)} KB, from ${start.toFixed(1)} s`);
  }
  await browser.close();
}
await Promise.all([worker(), worker()]);
