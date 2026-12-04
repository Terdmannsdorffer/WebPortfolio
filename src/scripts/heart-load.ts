/* The live heart's first download: the 3D code and the four files its first frame needs, all
   requested at once (they used to follow one another: code, then the manifest, then the dots,
   then the occluder). Shared by boot, which asks for it at once under the loading screen, and the
   stage, which asks after the hero's paint and an idle moment otherwise; whoever comes first
   starts it. Nothing is requested before the hero's largest paint, whoever asks: half a megabyte
   fetched and parsed before it counts toward it (Lighthouse's mobile LCP went from 2.0 s to
   4.9 s when the loading screen started it at boot).
   It counts the first level's bytes as they arrive, so a loader can say how many dots are in. */
import { fetchBytes, type Manifest } from '../three/points';
import { heartBase } from './capture';

export interface HeartFiles { level0: string; bytes0: number; count0: number; occluder: string }
export interface HeartPrefetch {
  manifest: Promise<Manifest>;
  cams: Promise<unknown>;
  level0: Promise<Uint8Array>;
  occluder: Promise<Uint8Array>;
}

let started: { mod: Promise<typeof import('../three/heart')>; pre: HeartPrefetch } | null = null;
let received = 0;
const listeners = new Set<(dots: number, of: number) => void>();

function files(): HeartFiles {
  return JSON.parse(document.getElementById('stage-plan')!.textContent!).heart;
}

let paint: Promise<void> | null = null;
/** Resolves just after the page's first largest-contentful-paint entry (at once where there is no
    such entry, after 4 s at the latest). */
export function painted() {
  if (paint) return paint;
  paint = new Promise<void>((resolve) => {
    if (!PerformanceObserver.supportedEntryTypes?.includes('largest-contentful-paint')) return resolve();
    const po = new PerformanceObserver((list) => {
      if (list.getEntries().length) { po.disconnect(); requestAnimationFrame(() => setTimeout(resolve, 0)); }
    });
    po.observe({ type: 'largest-contentful-paint', buffered: true });
    setTimeout(resolve, 4000);
  });
  return paint;
}

export function loadHeart() {
  if (started) return started;
  const f = files();
  const later = <T>(go: () => Promise<T>) => painted().then(go);
  const json = <T>(u: string) => later(() => fetch(u).then((r) => { if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.json() as Promise<T>; }));
  const pre: HeartPrefetch = {
    manifest: json<Manifest>(`${heartBase()}manifest.json`),
    cams: json('/data/camera.json'),
    level0: later(() => fetchBytes(f.level0, undefined, undefined, (n) => {
      received = Math.min(1, n / f.bytes0);
      const dots = Math.round(received * f.count0);
      listeners.forEach((l) => l(dots, f.count0));
    })),
    occluder: later(() => fetchBytes(f.occluder)),
  };
  // nothing awaits these until the module arrives: keep a failure from surfacing as unhandled
  Object.values(pre).forEach((p) => p.catch(() => {}));
  started = { mod: later(() => import('../three/heart')), pre };
  return started;
}

/** Calls back with the dots received so far (and the level's total), now and as more arrive. */
export function onDots(cb: (dots: number, of: number) => void) {
  listeners.add(cb);
  const f = files();
  cb(Math.round(received * f.count0), f.count0);
  return () => listeners.delete(cb);
}
