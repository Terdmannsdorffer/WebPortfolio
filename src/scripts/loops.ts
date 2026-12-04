// v3, M5.4: the atlas plates' loops. A <video data-loop data-src> loads only when it comes near the
// screen, plays while it is in view and pauses when it leaves. Under reduced motion it stays its
// poster: nothing moves on its own.
const still = matchMedia('(prefers-reduced-motion: reduce)');
const io = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    const v = target as HTMLVideoElement;
    if (isIntersecting && !still.matches) {
      if (!v.src && v.dataset.src) v.src = v.dataset.src;
      v.play().catch(() => {});
    } else v.pause();
  }
}, { rootMargin: '25% 0px' });
for (const v of document.querySelectorAll<HTMLVideoElement>('video[data-loop]')) io.observe(v);
