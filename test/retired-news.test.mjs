import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { places } from '../lib/lv-weather/places.mjs';

test('retired news, sitemap and feed addresses have no Pages Function', () => {
  for (const path of ['functions/zinas.js', 'functions/zinas/[[path]].js', 'functions/api/zinas.js',
    'assets/zinas', 'generated/zinas', '_site/zinas']) {
    assert.equal(existsSync(path), false, path);
  }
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
