// Does the built site hold together? Run it with a preview of the build open:
//   npm run build && npm run preview -- --host 127.0.0.1 --port 4322
//   node scripts/qa-fall.mjs [--base http://127.0.0.1:4322] [--widths 390,768,1024,1440] [--browser firefox|webkit]
// Every page at every width: no sideways scroll, no error in the console, every picture there.
// The homepage: the live scene starts, every island arrives, all seven experiments have their names,
// and every link can be reached and seen with the keyboard, down and back up. The old addresses still lead somewhere.
// Exit code 1 if anything fails. About a minute. Chrome is the one installed here; the other two come from
// `npx playwright install firefox webkit`. WebKit is Safari's engine, but it isn't Safari: also try a real iPhone.
import sharp from 'sharp';
import { chromium, firefox, webkit } from 'playwright';
import { args, builtRoutes } from './qa-lib.mjs';

const A = args({ base: 'http://127.0.0.1:4322', widths: '390,768,1024,1440', browser: 'chrome' });
const HEIGHT = { 390: 844, 768: 1024, 1024: 768, 1440: 900, 1920: 1080 };
const flags = ['--ignore-gpu-blocklist', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : [])];
const webp = new Map(), failed = [], fail = (where, what) => failed.push(`${where.padEnd(44)} ${what}`);

const sweep = builtRoutes().filter((route) => !route.startsWith('/projects/')).flatMap((route) => A.widths.split(',').map((w) => (browser) => page(browser, route, +w)));
const keys = A.browser === 'webkit' ? [] : [(browser) => keyboard(browser, false), (browser) => keyboard(browser, true)];   // Tab skips links in Safari unless its settings say otherwise
const jobs = [...sweep, home, ...keys, oldAddresses];

async function open(browser, width, options = {}) {
  const touch = width < 1000;
  const context = await browser.newContext({ viewport: { width, height: HEIGHT[width] ?? 900 }, ...(A.browser !== 'firefox' && { isMobile: touch }), hasTouch: touch, ...options });
  // Playwright's WebKit cannot open AVIF, which Safari has done since 16.4: hand it the same pictures as WebP
  if (A.browser === 'webkit') await context.route(/\.avif$/, async (r) => {
    const url = r.request().url();
    if (!webp.has(url)) webp.set(url, r.fetch().then((f) => f.body()).then((b) => sharp(b).webp({ quality: 90 }).toBuffer()));
    await r.fulfill({ body: await webp.get(url), contentType: 'image/webp' });
  });
  return { context, tab: await context.newPage() };
}

async function page(browser, route, width) {
  const { context, tab } = await open(browser, width), where = `${route} at ${width}`;
  const missing = route === '/qa-missing-page/';
  tab.on('pageerror', (e) => fail(where, `error: ${e.message.slice(0, 120)}`));
  // Firefox remarks on Federo's old kerning table; the one every browser uses is fine
  tab.on('console', (m) => { if (m.type() === 'error' && !missing && !/downloadable font/.test(m.text())) fail(where, `console: ${m.text().slice(0, 120)}`); });
  await tab.goto(A.base + route, { waitUntil: 'load' });
  const found = await tab.evaluate(async () => {
    for (const i of document.images) i.loading = 'eager';
    await Promise.all([...document.images].map((i) => i.decode().catch(() => 0)));
    await document.fonts.ready;
    return {
      over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      broken: [...document.images].filter((i) => !i.naturalWidth).map((i) => i.src.split('/').pop()),
    };
  });
  if (found.over > 0) fail(where, `scrolls ${found.over}px sideways`);
  for (const i of found.broken) fail(where, `picture missing: ${i}`);
  await context.close();
}

const toStop = (tab, i) => tab.evaluate((i) => {
  const s = document.querySelectorAll('.stop')[i], r = s.getBoundingClientRect();
  scrollTo({ top: r.top + scrollY + (r.height - innerHeight) * 0.18, behavior: 'instant' });
}, i);

async function home(browser) {
  const { context, tab } = await open(browser, 1440);
  await tab.goto(A.base + '/', { waitUntil: 'load' });
  const live = await tab.waitForSelector('html.live', { timeout: 12000 }).then(() => true, () => false);
  if (!live) fail('/ live', 'the live scene never started (no graphics card here? the stills are then what visitors see)');
  else {
    await tab.waitForFunction(() => document.querySelectorAll('.stop.built').length === 7, null, { timeout: 15000 })
      .catch(() => fail('/ live', 'an island never arrived'));
    await toStop(tab, 3); await tab.waitForTimeout(1800);
    const names = await tab.evaluate(() => [...document.querySelectorAll('.signs li')].filter((e) => +getComputedStyle(e).opacity > 0.9 && e.getBoundingClientRect().width > 0).length);
    if (names !== 7) fail('/ live', `${names} of the 7 experiments have a name at the lab`);
  }
  await context.close();
}

async function keyboard(browser, back) {
  const { context, tab } = await open(browser, 1440), where = `/ keyboard, ${back ? 'upwards' : 'downwards'}`;
  await tab.goto(A.base + '/', { waitUntil: 'load' }); await tab.waitForTimeout(2500);
  const all = await tab.evaluate(() => [...document.querySelectorAll('a[href], button:not([hidden])')].length);
  let reached = 0;
  for (let k = 0; k <= all; k++) {
    await tab.keyboard.press(back ? 'Shift+Tab' : 'Tab'); await tab.waitForTimeout(950);
    const now = await tab.evaluate(() => {
      const e = document.activeElement; if (!e || e === document.body) return null;
      const r = e.getBoundingClientRect(); let seen = 1; for (let q = e; q; q = q.parentElement) seen *= +getComputedStyle(q).opacity;
      return { name: (e.textContent.trim() || e.getAttribute('aria-label')).slice(0, 30), ok: seen > 0.5 && r.bottom > 0 && r.top < innerHeight };
    });
    if (!now) break;
    reached++; if (!now.ok) fail(where, `"${now.name}" has focus but cannot be seen`);
  }
  if (reached < all - 1) fail(where, `reached ${reached} of ${all} links and buttons`);   // going up, the page can be left before the last button
  await context.close();
}

async function oldAddresses(browser) {
  const { context, tab } = await open(browser, 1440);
  const lead = { '/projects/': '/lab/', '/projects/pinn-playground/': '/lab/pinn-playground/', '/projects/rag-scientific-ml/': '/lab/ask-the-papers/', '/projects/fno-vs-solver/': '/lab/operator-vs-solver/', '/atlas/?stop=4': '/#heart-pump', '/atlas/?stop=5': '/#lab', '/#work': '/work/' };
  for (const [from, to] of Object.entries(lead)) {
    await tab.goto(A.base + from, { waitUntil: 'load' });
    await tab.waitForURL(A.base + to, { timeout: 4000 }).catch(() => fail(from, `leads to ${tab.url().replace(A.base, '')}, not ${to}`));
    await tab.goto('about:blank');
  }
  await context.close();
}

const total = jobs.length;
jobs.sort((a, b) => sweep.includes(a) - sweep.includes(b));                     // the long ones first
await Promise.all([0, 1, 2, 3].map(async () => {
  const browser = await (A.browser === 'chrome' ? chromium.launch({ channel: 'chrome', headless: true, args: flags }) : { firefox, webkit }[A.browser].launch({ headless: true }));
  for (let job; (job = jobs.shift());) await job(browser).catch((e) => fail(job.name || 'page', String(e.message).split('\n')[0]));
  await browser.close();
}));
console.log(failed.length ? `${[...new Set(failed)].sort().join('\n')}\n\n${failed.length} problem(s) in ${total} checks.` : `All ${total} checks passed.`);
process.exit(failed.length ? 1 : 0);
