// Only public HTML with a verified placement gets ad permissions. All other
// responses, including the API, private query URLs and downloads, pass through.
export function advertisingCandidate(request, paths, hosts) {
  const u = new URL(request.url);
  return request.method === 'GET' && u.protocol === 'https:' && !u.port &&
    !u.search && hosts.includes(u.hostname) && (paths.has(u.pathname) ||
      /^\/(?:laikapstakli\/[a-z-]+|zinas(?:\/[a-z0-9-]+){1,3})\/$/.test(u.pathname));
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

// Pages shares context.data only within the current request. The section
// handlers already hold the HTML as text, so apply the same CSP here before
// encoding it. Static pages keep the response-based path below.
const renderKey = Symbol('edition HTML');

export function htmlResponse(context, html, headers) {
  const render = context.data?.[renderKey];
  return render && html !== null ? render(html, headers) : new Response(html, {headers});
}

export async function advertisingResponse(context, paths, hosts) {
  if (!advertisingCandidate(context.request, paths, hosts)) return context.next();
  let rendered = false;
  if (context.data) {
    context.data[renderKey] = (html, headers) => {
      const result = withAds(html, headers) || new Response(html, {headers});
      rendered = true;
      return result;
    };
  }
  let response;
  try {
    response = await context.next();
  } finally {
    if (context.data) delete context.data[renderKey];
  }
  if (rendered || response.status !== 200 ||
      !/^text\/html(?:;|$)/i.test(response.headers.get('Content-Type') || '') ||
      !response.headers.has('Content-Security-Policy')) return response;
  return withAds(await response.clone().text(), response.headers, response.statusText) || response;
}

function withAds(html, original, statusText) {
  if (!html.includes('data-advertising-slot="') || !html.includes('data-k365-ad-client="')) return null;
  const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18))));
  const csp = advertisingCsp(original.get('Content-Security-Policy'), nonce);
  if (!csp) return null;
  // The site is statically generated. Restrict nonces to its own external
  // scripts; never bless arbitrary inline or externally supplied executable text.
  const output = html.replace(/<script\b[^>]*>/gi, tag => {
    if (!/\ssrc="\/assets\/[a-z0-9._/-]+\.m?js(?:\?v=[a-z0-9._-]+)?"/i.test(tag) &&
        !/\stype="application\/ld\+json"/i.test(tag)) return tag;
    return tag.replace(/^<script/i, '<script nonce="' + nonce + '"');
  });
  const headers = new Headers(original);
  headers.set('Content-Security-Policy', csp);
  headers.set('Cache-Control', 'private, no-store');
  headers.set('CDN-Cache-Control', 'no-store');
  for (const key of ['Content-Length','ETag','Last-Modified','Content-Encoding']) headers.delete(key);
  return new Response(output, {statusText, headers});
}
