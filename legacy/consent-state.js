// Read-only compatibility for previously cached HTML. Current pages do not
// import this file. Never grant consent, start a tracker or recreate a banner.
(function () {
  'use strict';
  if (window.K365BootstrapStore !== undefined) return;
  let record = null;
  try {
    const value = JSON.parse(localStorage.getItem('kalendars365.v1') || 'null');
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      record = { ...value, consent: window.K365PrivacyChoice?.normalize(value.consent) || null };
    }
  } catch {}
  window.K365BootstrapStore = record;
})();
