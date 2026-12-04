// v3, M6.6: images still loading get data-wait (global.css draws drifting dots behind them),
// cleared when they load or fail.
const done = (e: Event) => (e.target as HTMLElement).removeAttribute('data-wait');
for (const img of document.images) {
  if (img.complete) continue;
  img.setAttribute('data-wait', '');
  img.addEventListener('load', done, { once: true });
  img.addEventListener('error', done, { once: true });
}
