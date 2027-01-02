const guide = '<!doctype html><html lang="lv"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Sadaļa vairs nav pieejama | Kalendārs365</title><main><h1>Ziņu sadaļa vairs nav pieejama</h1><p><a href="/laikapstakli/">Laikapstākļi Latvijā</a></p><p><a href="/">Kalendārs365 sākumlapa</a></p></main></html>';

export function retiredNews(request) {
  const pathname = new URL(request.url).pathname;
  const page = pathname === '/zinas' || pathname.startsWith('/zinas/');
  const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };
  if (page && !/\.[a-z0-9]+\/?$/i.test(pathname)) {
    headers['Content-Type'] = 'text/html; charset=utf-8';
    return new Response(request.method === 'HEAD' ? null : guide, { status: 410, headers });
  }
  return new Response(null, { status: 410, headers });
}
