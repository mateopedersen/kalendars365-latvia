// The AdSense tag delivers this publisher's European regulations message.
// googlefc provides the TCF API, not an advertising grant. Only a completed
// affirmative Google Advertising Products decision can start the ad units.
const GOOGLE_VENDOR = 755;
function approved(data, success) {
  if (success !== true || data?.gdprApplies !== true || data.cmpStatus !== 'loaded' ||
      !(data.cmpId > 0) || !['tcloaded','useractioncomplete'].includes(data.eventStatus) ||
      typeof data.tcString !== 'string' || !data.tcString.trim()) return false;
  const restriction = purpose => data.publisher?.restrictions?.[purpose]?.[GOOGLE_VENDOR];
  const consent = purpose => data.vendor?.consents?.[GOOGLE_VENDOR] === true &&
    data.purpose?.consents?.[purpose] === true;
  if (!consent(1) || ![undefined, 1].includes(restriction(1))) return false;
  // Google's basic ad purposes require a legal basis as well as storage
  // permission. Leave personalization and individual vendors to the CMP.
  return [2,7,9,10].every(purpose => {
    const basis = restriction(purpose);
    if (basis === 1) return consent(purpose);
    return (basis === undefined || basis === 2) &&
      data.vendor?.legitimateInterests?.[GOOGLE_VENDOR] === true &&
      data.purpose?.legitimateInterests?.[purpose] === true;
  });
}

function watchEuropeanMessage(win, changed) {
  const fc = win.googlefc = win.googlefc || {};
  fc.callbackQueue = fc.callbackQueue || [];
  let listening = false;
  function listen() {
    if (listening || typeof win.__tcfapi !== 'function') return;
    listening = true;
    try {
      win.__tcfapi('addEventListener', 2, (data, success) => {
        // Never copy, log or synthesize the TC string.
        changed(approved(data, success), success === true && data?.eventStatus === 'cmpuishown');
      });
    } catch {
      changed(false);
    }
  }
  fc.callbackQueue.push({CONSENT_API_READY:listen});
  fc.callbackQueue.push({CONSENT_DATA_READY:listen});
}

export function mountAds(win) {
  const doc = win.document;
  const bootstrap = doc.querySelector('script[data-k365-ad-client]');
  const choice = win.K365AdChoice;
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
  if (!choice || !bootstrap?.nonce || !/^ca-pub-\d{16}$/.test(client) ||
      !units.length || !publicPage() || bootstrap.dataset.mounted) return;
  bootstrap.dataset.mounted = 'true';

  const requested = new Set();
  const media = win.matchMedia('print');
  const managed = choice.managed === true && bootstrap.dataset.adCmp === 'google';
  let decisionReady = false, messageReady = false;
  let loaded = false, failed = false, library, nearby, resize;
  const permitted = () => publicPage() && !failed && (managed ?
    choice.siteBlocked() === false : choice.allowed());
  const visible = () => doc.visibilityState === 'visible' && !media.matches;
  const ready = () => permitted() && visible() && (!managed || decisionReady);
  const hide = slot => { slot.hidden = true; slot.removeAttribute('data-reserve'); };

  // A portrait hero can fill an entire phone screen. Pick a break beside
  // that introduction once, before creating the ins or requesting the ad.
  // Never move a rendered creative or insert one in a control or heading.
  function placeLead(slot) {
    if (slot !== units[0] || slot.dataset.positioned) return;
    slot.dataset.positioned = 'true';
    const previous = slot.previousElementSibling;
    const intro = previous?.matches('.share-content-row') ? previous.previousElementSibling : previous;
    if (!intro?.matches('header, .home-hero, .print-library-hero') || !intro.querySelector('h1')) return;
    const y = slot.getBoundingClientRect().top + win.scrollY;
    const reserve = win.innerWidth < 1000 ? 168 : 100;
    if (y > win.innerHeight - reserve) intro.before(slot);
  }

  function enqueue(slot) {
    if (!ready() || !loaded || slot.hidden || requested.has(slot)) return;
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
    // Contextual targeting never replaces the need for a valid decision.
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
    if (managed) watchEuropeanMessage(win, (accepted, reviewing) => {
      messageReady = true;
      decisionReady = accepted;
      if (!accepted && !reviewing) clearUnits();
      update();
    });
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
    // Pausing before the API initializes would also suppress Google's
    // own consent dialog. No manual unit is created during that interval.
    if (win.adsbygoogle && library && loaded && (!managed || messageReady || !permitted())) {
      win.adsbygoogle.pauseAdRequests = permitted() && (!managed || decisionReady) ? 0 : 1;
    }
    if (!permitted()) { clearUnits(); return; }
    if (!visible()) return;
    if (!library) loadProvider();
    if (!ready() || !loaded) return;
    for (const slot of units) {
      if (requested.has(slot)) continue;
      slot.setAttribute('data-reserve','');
      slot.hidden = false;
      placeLead(slot);
      // Start the lead unit immediately. No re-request on a consent event,
      // resize, tab switch, or scroll back into view.
      if (slot === units[0] || !nearby) enqueue(slot);
      else nearby.observe(slot);
    }
  }

  choice.subscribe(update);
  doc.addEventListener('visibilitychange', update);
  win.addEventListener('pageshow', update);
  win.addEventListener('hashchange', update);
  win.addEventListener('popstate', update);
  media.addEventListener?.('change', update);
  update();
}
if (typeof window !== 'undefined') mountAds(window);
