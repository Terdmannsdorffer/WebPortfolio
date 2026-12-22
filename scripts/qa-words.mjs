// Can the words be read where they really stand? Most of them are white and lie on a moving sky, so no
// table of colour pairs can tell. This photographs each page with and without its letters and compares
// every letter with the pixels that touch it, its own soft shadow included.
//   npm run build && npm run preview -- --host 127.0.0.1 --port 4322
//   node scripts/qa-words.mjs [--base http://127.0.0.1:4322] [--widths 390,1440] [--all]
// Text needs 4.5:1, large text 3:1. "darkest 5%" is the contrast at the worst twentieth of the edge of the
// letters. A line fails if the middle value is under what it needs, or the worst under four fifths of it;
// --all also lists the ones that only just pass. Exit code 1 if anything fails.
import sharp from 'sharp';
import { chromium } from 'playwright';
import { args, builtRoutes } from './qa-lib.mjs';

const A = args({ base: 'http://127.0.0.1:4322', widths: '390,1440' });
const HEIGHT = { 390: 844, 768: 1024, 1024: 768, 1440: 900, 1920: 1080 };
const flags = ['--ignore-gpu-blocklist', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : [])];

const channel = (v) => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
const light = (r, g, b) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/** The contrast of a piece of text with the pixels up to 2px from its strokes: [worst twentieth, middle]. */
function atTheLetters(on, off, W, H, q) {
  const x0 = Math.max(0, Math.floor(q.x) - 1), y0 = Math.max(0, Math.floor(q.y)), w = Math.min(W, Math.ceil(q.x + q.w) + 1) - x0, h = Math.min(H, Math.ceil(q.y + q.h)) - y0;
  if (w < 4 || h < 4) return null;
  const at = (x, y) => ((y + y0) * W + x + x0) * 3, ink = new Uint8Array(w * h), text = light(...q.color), found = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = at(x, y); if (Math.abs(on[k] - off[k]) + Math.abs(on[k + 1] - off[k + 1]) + Math.abs(on[k + 2] - off[k + 2]) > 60) ink[y * w + x] = 1; }
  const touches = (x, y) => { for (let j = Math.max(0, y - 2); j <= Math.min(h - 1, y + 2); j++) for (let i = Math.max(0, x - 2); i <= Math.min(w - 1, x + 2); i++) if (ink[j * w + i]) return true; return false; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!ink[y * w + x] && touches(x, y)) { const k = at(x, y); found.push(ratio(text, light(off[k], off[k + 1], off[k + 2]))); }
  found.sort((a, b) => a - b);
  return found.length > 30 ? [found[Math.floor(found.length * 0.05)], found[found.length >> 1]] : null;
}

const words = () => {
  const list = [], ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgb = (s) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = s; ctx.fillRect(0, 0, 1, 1); return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3); };
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let t; (t = walk.nextNode());) {
    const text = t.textContent.trim(), e = t.parentElement;
    if (!text || e.closest('script,style,noscript,template,option,.unseen,.skip,[hidden],[disabled]') || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    let seen = 1; for (let q = e; q; q = q.parentElement) seen *= +getComputedStyle(q).opacity;
    if (seen < 0.9) continue;
    const style = getComputedStyle(e), px = parseFloat(style.fontSize), r = document.createRange(); r.selectNodeContents(t);
    const need = px >= 24 || (px >= 18.66 && +style.fontWeight >= 700) ? 3 : 4.5;
    for (const q of r.getClientRects()) if (q.width > 4 && q.height > 4 && q.left >= 0 && q.right <= innerWidth) list.push({ text: text.slice(0, 34), x: q.left + scrollX, y: q.top + scrollY, w: q.width, h: q.height, color: rgb(e instanceof SVGElement ? style.fill : style.color), need });
  }
  return list;
};
const still = '*{text-decoration-color:transparent!important;transition:none!important;caret-color:transparent!important}';
const blank = '*{-webkit-text-fill-color:transparent!important}svg text{fill:transparent!important}math,math *{color:transparent!important}';

let pieces = 0; const bad = [], close = [];
async function measure(tab, where, fullPage) {
  const list = await tab.evaluate(words), [dx, dy] = fullPage ? [0, 0] : await tab.evaluate(() => [scrollX, scrollY]);
  const photo = async () => sharp(await tab.screenshot({ fullPage })).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const s = await tab.addStyleTag({ content: still }), on = await photo(), b = await tab.addStyleTag({ content: blank }), off = await photo();
  for (const tag of [s, b]) await tag.evaluate((e) => e.remove());
  for (const q of list) {
    const got = atTheLetters(on.data, off.data, off.info.width, off.info.height, { ...q, x: q.x - dx, y: q.y - dy });
    if (!got) continue;
    pieces++;
    const line = `${where.padEnd(40)} ${got[1].toFixed(1)}:1, darkest 5% ${got[0].toFixed(1)}:1, needs ${q.need}   "${q.text}"`;
    if (got[1] < q.need || got[0] < q.need * 0.8) bad.push(line); else if (got[0] < q.need) close.push(line);
  }
}

const widths = A.widths.split(',').map(Number);
const jobs = [...widths.map((w) => [null, w]), ...builtRoutes().filter((r) => !r.startsWith('/projects/')).flatMap((r) => widths.map((w) => [r, w]))];
await Promise.all([0, 1, 2, 3].map(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: flags });
  for (let job; (job = jobs.shift());) {
    const [route, width] = job, live = route === null, touch = width < 1000;
    const context = await browser.newContext({ viewport: { width, height: HEIGHT[width] ?? 900 }, reducedMotion: live ? 'no-preference' : 'reduce', isMobile: touch && live, hasTouch: touch && live }), tab = await context.newPage();
    await tab.goto(A.base + (route ?? '/'), { waitUntil: 'load' });
    if (live) {                                                                  // the homepage while it moves, at rest at each stop
      if (await tab.waitForFunction(() => document.querySelectorAll('.stop.built').length === 7, null, { timeout: 15000 }).then(() => true, () => false)) {
        await tab.evaluate(() => document.querySelector('#rest').click());       // paused: two photographs of the same moment
        for (const i of [0, 1, 2, 3, 4, 5, 6, 'end']) {
          await tab.evaluate((i) => { const s = document.querySelectorAll('.stop')[i === 'end' ? 6 : i], r = s.getBoundingClientRect(); scrollTo({ top: i === 'end' ? document.body.scrollHeight : i ? r.top + scrollY + (r.height - innerHeight) * (i === 6 ? 0 : 0.18) : 0, behavior: 'instant' }); }, i);
          await tab.waitForTimeout(1900); await measure(tab, `/ live, stop ${i}, ${width}`, false);
        }
      } else bad.push(`/ live at ${width}: the scene did not start, so its words were not measured`);
    } else {
      await tab.evaluate(async () => { for (const i of document.images) i.loading = 'eager'; await Promise.all([...document.images].map((i) => i.decode().catch(() => 0))); await document.fonts.ready; });
      await tab.waitForTimeout(500); await measure(tab, `${route} ${width}`, true);
    }
    await context.close();
  }
  await browser.close();
}));
const show = (title, list) => list.length && console.log(`${title}\n  ${[...new Set(list)].sort().join('\n  ')}\n`);
show('Too faint:', bad); if (A.all) show('Close to the limit:', close);
console.log(`${pieces} pieces of text measured: ${bad.length} too faint, ${close.length} close to the limit.`);
process.exit(bad.length ? 1 : 0);
