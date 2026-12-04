// Shared by the QA scripts: arguments, the routes the build contains, and a browser that
// draws WebGPU (headed Chromium: headless shots of the live canvas come out blank or stale).
import { readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));

export function args(defaults = {}) {
  const out = { ...defaults };
  const a = process.argv.slice(2);
  for (let i = 0; i < a.length; i++) {
    if (!a[i].startsWith('--')) continue;
    const k = a[i].slice(2);
    const v = a[i + 1] && !a[i + 1].startsWith('--') ? a[++i] : true;
    out[k] = v;
  }
  return out;
}

// every page in dist/ (directory format: <route>/index.html), plus a URL that does not exist
export function builtRoutes() {
  const dist = join(ROOT, 'dist');
  if (!existsSync(dist)) throw new Error('No dist/: run `npm run build` first.');
  const routes = [];
  const walk = (dir) => {
    for (const f of readdirSync(dir)) {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (f === 'index.html') {
        const r = '/' + relative(dist, dir).split(sep).join('/');
        routes.push(r === '/' ? '/' : r + '/');
      }
    }
  };
  walk(dist);
  routes.sort((a, b) => (a === '/' ? -1 : b === '/' ? 1 : a.localeCompare(b)));
  return [...routes, '/qa-missing-page/'];
}

export const slug = (route) => route.replace(/^\/|\/$/g, '').replace(/\//g, '__') || 'home';

export async function launch({ headed = true } = {}) {
  // a fresh profile every run: a reused one serves stale JS and CSS from its cache
  return chromium.launch({
    headless: !headed,
    args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--ignore-gpu-blocklist'],
  });
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
