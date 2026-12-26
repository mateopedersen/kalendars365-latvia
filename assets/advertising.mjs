// AdSense handles regional messaging using the publisher's Google settings.
// This module only manages placement and the lifetime of each ad unit.
export function mountAds(win) {
  const doc = win.document;
  const bootstrap = doc.querySelector('script[data-k365-ad-client]');
  const client = bootstrap?.dataset.k365AdClient;
  const units = [...doc.querySelectorAll('[data-advertising-slot]')];
  const canonical = doc.querySelector('link[rel="canonical"]')?.href;
  function publicPage() {
    const url = new URL(win.location.href);
    return url.origin === 'https://kalendars365.lv' && !url.search &&
      (!url.hash || (/^#[a-z][\w-]*$/i.test(url.hash) && !!doc.getElementById(url.hash.slice(1)))) &&
      url.origin + url.pathname === canonical;
  }
  // A Pages preview, cached legacy HTML, an error response or a private URL
  // cannot promote itself into an ad page without the response nonce.
  if (!bootstrap?.nonce || !/^ca-pub-\d{16}$/.test(client) ||
      !units.length || !publicPage() || bootstrap.dataset.mounted) return;
  bootstrap.dataset.mounted = 'true';

  const requested = new Set();
  const media = win.matchMedia('print');
  let loaded = false, failed = false, library, nearby, resize;
  const permitted = () => publicPage() && !failed;
  const visible = () => doc.visibilityState === 'visible' && !media.matches;
  const hide = slot => { slot.hidden = true; slot.removeAttribute('data-reserve'); };

  // A portrait hero can fill an entire phone screen. Pick a break beside
  // that introduction once, before creating the ins or requesting the ad.
  // Never move a rendered creative or insert one in a control or heading.
  function placeLead(slot) {
    // Modern templates reserve the lead in its final position at first paint.
    // Keep the old positioning only for cached, auto-sized templates.
    if (slot !== units[0] || slot.dataset.positioned || slot.hasAttribute?.('data-stable-banner')) return;
    slot.dataset.positioned = 'true';
    const previous = slot.previousElementSibling;
    const intro = previous?.matches('.share-content-row') ? previous.previousElementSibling : previous;
    if (!intro?.matches('header, .home-hero, .print-library-hero') || !intro.querySelector('h1')) return;
    const y = slot.getBoundingClientRect().top + win.scrollY;
    // Allow for the label, its margin and at least half of a 280px unit
    // even on desktop, where AdSense can also choose a large rectangle.
    if (y > win.innerHeight - 180) intro.before(slot);
  }

  function enqueue(slot) {
    if (!permitted() || !visible() || !loaded || slot.hidden || requested.has(slot)) return;
    if (slot.clientWidth < 240) { resize?.observe(slot); return; }
    // A tab or collapsed panel can shorten the article after rendering.
    // Only request the follow-up unit when there is real separation on screen.
    if (slot.dataset.advertisingSlot === 'continuation') {
      const first = units[0];
      const gap = slot.getBoundingClientRect().top - first.getBoundingClientRect().bottom;
      if (!first.hidden && gap < Math.min(640, win.innerHeight * 0.7)) {
        nearby?.unobserve(slot);
        requested.add(slot);
        hide(slot);
        return;
      }
    }
    const ins = slot.querySelector('template')?.content.querySelector('ins.adsbygoogle')?.cloneNode(true);
    if (!ins || ins.dataset.adClient !== client || !/^\d{10}$/.test(ins.dataset.adSlot)) {
      hide(slot); return;
    }
    requested.add(slot);
    nearby?.unobserve(slot);
    resize?.unobserve(slot);
    const status = new win.MutationObserver(() => {
      const state = ins.getAttribute('data-ad-status');
      if (state === 'unfilled') hide(slot);
      if (state === 'filled') slot.removeAttribute('data-reserve');
      if (state === 'filled' || state === 'unfilled') status.disconnect();
    });
    status.observe(ins, { attributes: true, attributeFilter: ['data-ad-status'] });
    slot.append(ins);
    try {
      (win.adsbygoogle = win.adsbygoogle || []).push({});
    } catch {
      status.disconnect();
      ins.remove();
      hide(slot);
    }
  }
  if (win.IntersectionObserver) {
    nearby = new win.IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) enqueue(entry.target);
    }, { rootMargin: '480px 0px' });
  }
  if (win.ResizeObserver) {
    resize = new win.ResizeObserver(entries => {
      for (const {target} of entries) if (target.clientWidth >= 240) enqueue(target);
    });
  }

  function loadProvider() {
    // Keep the existing non-personalized request on contextual-only pages.
    if (bootstrap.dataset.contextOnly === 'true') {
      (win.adsbygoogle = win.adsbygoogle || []).requestNonPersonalizedAds = 1;
    }
    library = doc.createElement('script');
    library.async = true;
    library.crossOrigin = 'anonymous';
    library.nonce = bootstrap.nonce;
    library.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + client;
    // Do not leave a reserved rectangle when the network never completes.
    const timeout = win.setTimeout(() => { failed = true; update(); }, 15000);
    library.onload = () => { win.clearTimeout(timeout); loaded = true; update(); };
    library.onerror = () => { win.clearTimeout(timeout); failed = true; update(); };
    doc.head.append(library);
  }

  function clearUnits() {
    nearby?.disconnect();
    resize?.disconnect();
    for (const slot of units) {
      hide(slot);
      slot.querySelector('ins.adsbygoogle')?.remove();
    }
  }

  function update() {
    if (!permitted()) { clearUnits(); return; }
    if (!visible()) return;
    if (!library) loadProvider();
    if (!loaded) return;
    for (const slot of units) {
      if (requested.has(slot)) continue;
      slot.setAttribute('data-reserve','');
      slot.hidden = false;
      placeLead(slot);
      // Start the lead unit immediately. Never refresh it on resize or tab focus.
      if (slot === units[0] || !nearby) enqueue(slot);
      else nearby.observe(slot);
    }
  }

  doc.addEventListener('visibilitychange', update);
  win.addEventListener('pageshow', update);
  win.addEventListener('hashchange', update);
  win.addEventListener('popstate', update);
  media.addEventListener?.('change', update);
  update();
}
if (typeof window !== 'undefined') mountAds(window);
