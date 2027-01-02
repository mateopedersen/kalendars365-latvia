import assert from 'node:assert/strict';
import fs from 'node:fs';
import { onRequest as serveWeather } from '../functions/laikapstakli/[[path]].js';

const checked = new Set();
const siteOrigin = 'https://kalendars365.lv';

async function checkWeatherRoute(path, label) {
  const url = siteOrigin + path;
  const now = Date.parse('2027-01-02T08:00:00Z');
  const time = new Date(now).toISOString();
  const response = await serveWeather({
    request: new Request(url),
    now,
    env: {
      ASSETS: {
        fetch(request) {
          assert.equal(new URL(request.url).pathname, '/laikapstakli/');
          const html = fs.readFileSync('_site/laikapstakli/index.html', 'utf8');
          return new Response(html, { headers: { 'Content-Type': 'text/html' } });
        },
      },
    },
    http(input) {
      const provider = new URL(input);
      assert.equal(provider.hostname, 'api.met.no');
      const coordinates = ['lon', 'lat'].map(key => Number(provider.searchParams.get(key)));
      return Response.json({
        geometry: { coordinates },
        properties: {
          meta: { updated_at: time },
          timeseries: [{ time, data: {
            instant: { details: { air_temperature: 0 } },
            next_1_hours: { details: { precipitation_amount: 0 } },
            next_24_hours: { details: { air_temperature_min: -2, air_temperature_max: 2 } },
          } }],
        },
      });
    },
    next: () => new Response(null, { status: 404 }),
  });
  assert.equal(response.status, 200, label);
  const html = await response.text();
  assert(html.includes('rel="canonical" href="' + url + '"'), label + ' canonical');
  assert.equal((html.match(/<h1\b/g) || []).length, 1, label);
  assert(html.includes('id="weather-data"'), label + ' forecast');
}

export async function checkGuideLinks(page, origin) {
  for (const [, href] of page.matchAll(/<a\b[^>]*href="(\/(?!\/)[^"]*)"/g)) {
    const path = href.split(/[?#]/)[0];
    if (!path || checked.has(path)) continue;
    const file = '_site' + path + (path.endsWith('/') ? 'index.html' : '');
    const label = origin + ' ' + href;
    if (fs.existsSync(file)) {
      assert(fs.statSync(file).isFile(), label);
    } else {
      assert.match(path, /^\/laikapstakli\/[a-z-]+\/$/, label + ' broken link');
      await checkWeatherRoute(path, label);
    }
    checked.add(path);
  }
}
