// The only script the home page needs before the 3D arrives (M2). Everything heavier loads
// when it is about to be seen.

console.info(
  '%cThe dots are the average adult heart of Rodero et al. 2021 (CC BY 4.0, doi.org/10.5281/zenodo.4593739).\n' +
  'The sampled points and the fibre trails: /data/heart/manifest.json\n' +
  'The script that makes them: github.com/Terdmannsdorffer/WebPortfolio/blob/main/tools/build_heart_points.py',
  'color:#2950DB;font:14px/1.5 Archivo,Arial,sans-serif',
);

const demos = document.getElementById('demos');
if (demos) {
  const io = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    io.disconnect();
    import('./demo-plates').then((m) => m.initDemoPlates());
  }, { rootMargin: '60% 0px' });
  io.observe(demos);
}
