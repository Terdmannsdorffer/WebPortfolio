// Demo loops (v3, M5.5): each demo recorded in a headed Chromium at 1200x750 while a script
// plays its interesting moment, trimmed to the 7 s after it starts, cropped to the instrument
// plate and encoded as H.264 (libx264, yuv420p, crf 23 up by 2 until under 1.5 MB, faststart,
// 1200 wide) into public/media/loops/<demo>.mp4, with the first frame as <demo>.avif.
//   node scripts/record-demos.mjs [--only fluid,optim] [--base http://127.0.0.1:4322]
// Needs `npm run build && npx astro preview --host 127.0.0.1 --port 4322` running and ffmpeg.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { ROOT, args, launch, sleep } from './qa-lib.mjs';

const A = args({ base: 'http://127.0.0.1:4322' });
const FF = [join(homedir(), 'AppData/Local/Microsoft/WinGet/Links/ffmpeg.exe'), 'ffmpeg'].find((p) => p === 'ffmpeg' || existsSync(p));
const OUT = join(ROOT, 'public', 'media', 'loops');
const RAW = join(ROOT, 'media', 'raw', 'loops');
mkdirSync(OUT, { recursive: true });
mkdirSync(RAW, { recursive: true });
const KEEP = 7;

// each: the page, and what to do once it is ready (resolves when the moment has started)
const DEMOS = {
  pinn: { slug: 'pinn-playground', async play(p) {           // the shock preset (it starts training itself): the shock forms
    await p.click('[data-preset="shock"]');
  } },
  optim: { slug: 'optimizer-race', async play(p) {           // the bumpy surface from the start: momentum rolls out of the first dip
    await p.click('#restart');
  } },
  fluid: { slug: 'fluid-playground', async play(p) {         // stirred along a scripted figure of eight
    const b = await p.locator('#fluid').boundingBox();
    const at = (t) => [b.x + b.width * (0.5 + 0.38 * Math.sin(t)), b.y + b.height * (0.5 + 0.34 * Math.sin(2 * t))];
    await p.mouse.move(...at(0));
    await p.mouse.down();
    return (async () => {                                    // two quick figures of eight in about 4 s, then it swirls on
      for (let k = 1; k <= 120; k++) { await p.mouse.move(...at((k / 60) * 2 * Math.PI)); await sleep(16); }
      await p.mouse.up();
    })();
  } },
  fno: { slug: 'operator-vs-solver', async play(p) {         // the brutal race, twice: the solver crawls, the operator is done at once
    await p.click('#btn-brutal');
    return (async () => { await sleep(3500); await p.click('#btn-race'); })();
  } },
  rag: { slug: 'ask-the-papers', async play(p) {             // a question typed in, then answered from the passages
    await p.click('#q-input');
    await p.keyboard.type('What is the Fourier Neural Operator and why is it resolution-invariant?', { delay: 45 });
    await p.keyboard.press('Enter');
  } },
};

const only = A.only && A.only !== true ? String(A.only).split(',') : Object.keys(DEMOS);
const browser = await launch({ headed: true });
for (const id of only) {
  const d = DEMOS[id];
  const dir = join(RAW, id);
  rmSync(dir, { recursive: true, force: true });
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 750 }, recordVideo: { dir, size: { width: 1200, height: 750 } } });
  const t0 = Date.now();
  const page = await ctx.newPage();
  await page.goto(`${A.base}/lab/${d.slug}/`, { waitUntil: 'load' });
  await page.bringToFront();
  const plate = page.locator('section.instrument').first();
  await plate.scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, -24));
  await sleep(1500);                                          // fonts, workers and first frames settle
  const box = await plate.boundingBox();
  // nothing the demo does may scroll the page while it is filmed
  await page.evaluate(() => { const y = scrollY; addEventListener('scroll', () => scrollTo(0, y)); });
  const start = (Date.now() - t0) / 1000;
  const tail = await d.play(page);
  await sleep(KEEP * 1000 + 600);
  await tail;
  await ctx.close();                                          // writes the video
  const webm = join(dir, readdirSync(dir).find((f) => f.endsWith('.webm')));
  // the plate, clamped to the viewport, even-sized for yuv420p
  const x = Math.max(0, Math.floor(box.x)), y = Math.max(0, Math.floor(box.y));
  const w = Math.min(1200 - x, Math.floor(box.width)) & ~1, h = Math.min(750 - y, Math.floor(box.height)) & ~1;
  const mp4 = join(OUT, `${id}.mp4`);
  let crf = 23;
  for (;;) {
    execFileSync(FF, ['-y', '-loglevel', 'error', '-ss', start.toFixed(2), '-t', String(KEEP), '-i', webm,
      '-vf', `crop=${w}:${h}:${x}:${y},scale=1200:-2:flags=lanczos`, '-an',
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', String(crf), '-preset', 'veryfast', '-movflags', '+faststart', mp4]);
    if (statSync(mp4).size <= 1.5e6 || crf >= 41) break;
    crf += 2;
  }
  const png = join(dir, 'poster.png');
  execFileSync(FF, ['-y', '-loglevel', 'error', '-i', mp4, '-frames:v', '1', png]);
  await sharp(png).avif({ quality: 55 }).toFile(join(OUT, `${id}.avif`));
  console.log(`${id}: ${(statSync(mp4).size / 1e6).toFixed(2)} MB at crf ${crf}, plate ${w}x${h}, from ${start.toFixed(1)} s`);
}
await browser.close();
