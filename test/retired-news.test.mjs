import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { retiredNews } from '../lib/retired-news.mjs';
import { places } from '../lib/lv-weather/places.mjs';

const origin = 'https://kalendars365.lv';
test('news pages, articles, feeds and API no longer serve content', async () => {
  for (const route of ['/zinas', '/zinas/', '/zinas/sports/', '/zinas/latvija/vecs-raksts/',
    '/zinas/karte.xml', '/zinas/jaunumi.xml', '/zinas/rss.xml', '/api/zinas?saturs=meklet']) {
    const response = retiredNews(new Request(origin + route));
    assert.equal(response.status, 410, route);
    assert.equal(response.headers.get('X-Robots-Tag'), 'noindex', route);
  }
  assert.equal(retiredNews(new Request(origin + '/zinas/', { method: 'HEAD' })).body, null);
});

test('home and sitemap discovery keep the public weather directory', () => {
  const home = readFileSync('_includes/app.html', 'utf8');
  const footer = readFileSync('_includes/footer.html', 'utf8');
  const robots = readFileSync('robots.txt', 'utf8');
  assert.match(home, /href="\/laikapstakli\/"/);
  assert.match(robots, /\/laikapstakli\/karte\.xml/);
  assert.doesNotMatch(home + footer + robots, /\/zinas\//);
  assert.ok(places.size >= 6800);
});
