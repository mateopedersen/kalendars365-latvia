// Only the edge's region, never a URL parameter, cookie or supplied header,
// can select the site's published Google European regulations message.
// Do not expose or store a visitor's country in the document or in a cookie.
const europeanMessageCountries = new Set((
  'AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE ' +
  'IS LI NO GB CH'
).split(' '));

// Only public HTML with a verified placement gets ad permissions. All other
// responses, including the API, private query URLs and downloads, pass through.
export function advertisingCandidate(request, paths, hosts) {
  const u = new URL(request.url);
  return request.method === 'GET' && u.protocol === 'https:' && !u.port &&
    !u.search && hosts.includes(u.hostname) && paths.has(u.pathname);
}

export function advertisingCsp(original, nonce) {
  if (!original || !/^[A-Za-z0-9+/]{22,}={0,2}$/.test(nonce || '')) return null;
  const directives = new Map(original.split(';').map(row => row.trim().split(/\s+/))
    .filter(([key]) => key).map(([key, ...values]) => [key, values]));
  if (!directives.has('script-src')) return null;
  function allow(key, values) {
    const current = directives.get(key) || directives.get('default-src') || [];
    directives.set(key, [...new Set([...current.filter(v => v !== "'none'"), ...values])]);
  }
  const googleAds = ['https://*.googlesyndication.com','https://*.doubleclick.net',
    'https://*.googleadservices.com','https://*.adtrafficquality.google',
    'https://fundingchoicesmessages.google.com','https://www.google.com','https://www.google.lv'];
  // Modern browsers trust only our nonced scripts and scripts they load.
  // Do not grant inline script execution, event handlers or eval.
  allow('script-src', ["'nonce-" + nonce + "'", "'strict-dynamic'", ...googleAds]);
  directives.delete('script-src-elem');
  directives.set('script-src-attr', ["'none'"]);
  directives.set('base-uri', ["'none'"]);
  allow('connect-src', [...googleAds, 'https://*.googleapis.com', 'https://*.gstatic.com']);
  allow('frame-src', [...googleAds, 'https://*.googleusercontent.com']);
  allow('img-src', [...googleAds, 'https://*.gstatic.com', 'https://*.googleusercontent.com']);
  allow('style-src', ['https://fonts.googleapis.com']);
  allow('font-src', ['https://fonts.gstatic.com']);
  return [...directives].map(([key, values]) => [key, ...values].join(' ')).join('; ');
}

export async function advertisingResponse(context, paths, hosts) {
  const response = await context.next();
  if (!advertisingCandidate(context.request, paths, hosts) || response.status !== 200 ||
      !/^text\/html(?:;|$)/i.test(response.headers.get('Content-Type') || '')) return response;

  const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18))));
  const csp = advertisingCsp(response.headers.get('Content-Security-Policy'), nonce);
  if (!csp) return response;
  const html = await response.clone().text();
  if (!html.includes('data-advertising-slot="') || !html.includes('data-k365-ad-client="')) return response;
  const europeanMessage = europeanMessageCountries.has(context.request.cf?.country);
  // The site is statically generated. Restrict nonces to its own external
  // scripts; never bless arbitrary inline or externally supplied executable text.
  const output = html.replace(/<script\b[^>]*>/gi, tag => {
    if (!/\ssrc="\/assets\/[a-z0-9._/-]+\.m?js(?:\?v=[a-z0-9._-]+)?"/i.test(tag) &&
        !/\stype="application\/ld\+json"/i.test(tag)) return tag;
    const choice = europeanMessage && tag.includes(' data-k365-ad-client="') &&
      tag.includes(' src="/assets/advertising.mjs') ? ' data-ad-cmp="google"' : '';
    return tag.replace(/^<script/i, '<script nonce="' + nonce + '"' + choice);
  });
  const headers = new Headers(response.headers);
  headers.set('Content-Security-Policy', csp);
  headers.set('Cache-Control', 'private, no-store');
  headers.set('CDN-Cache-Control', 'no-store');
  for (const key of ['Content-Length','ETag','Last-Modified','Content-Encoding']) headers.delete(key);
  return new Response(output, {status: response.status, statusText: response.statusText, headers});
}
