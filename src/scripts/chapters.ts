// v3, M6.4: the story's chapter marker. The beat crossing the middle of the window is the current
// chapter (the four demo beats belong to the fifth); its dot grows and gets aria-current. The
// marker shows only inside the story proper: not over the hero, not over the tail.
const nav = document.querySelector<HTMLElement>('#story .chapters');
if (nav) {
  nav.hidden = false;
  const links = new Map([...nav.querySelectorAll<HTMLAnchorElement>('a[data-ch]')].map((a) => [a.dataset.ch!, a]));
  const chapterOf = (el: Element) => {
    const b = (el as HTMLElement).dataset.beat!;
    return links.has(b) ? b : el.classList.contains('beat-demo') ? 'demos' : null;   // hero, tail: none
  };
  const set = (ch: string | null) => {
    nav.toggleAttribute('data-on', !!ch);
    for (const [k, a] of links) {
      if (k === ch) a.setAttribute('aria-current', 'step');
      else a.removeAttribute('aria-current');
    }
  };
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) set(chapterOf(e.target));
  }, { rootMargin: '-50% 0px -50% 0px' });
  for (const el of document.querySelectorAll('#story .beats > .beat')) io.observe(el);

  // wide screens: keep the dots off the plate's edge. The probe follows the plate's visible shape
  // (lib/stage-plan.ts); where the Mist beside it is wide enough (the framed demos) the dots sit
  // centred there in Plate, otherwise just inside the plate in the ground's ink.
  const probe = document.querySelector<HTMLElement>('#story .plate-probe');
  const wide = matchMedia('(min-width: 1024px)');
  let queued = false;
  const place = () => {
    queued = false;
    const r = probe?.getBoundingClientRect();
    if (!wide.matches || !r || !r.width || !nav.hasAttribute('data-on')) {
      nav.style.removeProperty('right'); nav.removeAttribute('data-mist'); return;
    }
    const m = innerWidth - r.right;
    const mist = m >= 24;
    nav.toggleAttribute('data-mist', mist);
    nav.style.right = `${mist ? m / 2 - 12 : m + 8}px`;       // 24 px targets: centre in the margin, or 20 px in
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(place); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  new MutationObserver(queue).observe(nav, { attributes: true, attributeFilter: ['data-on'] });
}
