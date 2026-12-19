const test = require('node:test');
const assert = require('node:assert/strict');
const { monthLabelList } = require('../assets/app.js');
const snapshots = require('../_data/calendar-ssr.json').pages;

test('narrow month cells keep the date, all names and safe text together', () => {
  const labels = monthLabelList(['2028-02-29', '2028-03-01'], date =>
    date === '2028-02-29' ? [{title: 'A & B'}, {title: '<C>'}] : []);
  assert.match(labels, /<time datetime="2028-02-29">29\.02\.<\/time>/);
  assert.match(labels, /A &amp; B · &lt;C&gt;/);
  assert.doesNotMatch(labels, /03-01|<C>/);
  assert.equal(monthLabelList(['2028-02-29'], () => []), '');
});

test('month snapshots list public holidays with the same dates as their day buttons', () => {
  const routes = Object.entries(snapshots).filter(([url]) => /^\/kalendars\/20(?:2[789]|30)\/[^/]+\/$/.test(url));
  assert.equal(routes.length, 48);
  for (const [url, {markup}] of routes) {
    const dates = [...markup.matchAll(/<time datetime="(\d{4}-\d\d-\d\d)">/g)].map(match => match[1]);
    assert.equal(new Set(dates).size, dates.length, url);
    for (const date of dates) assert.ok(markup.includes('data-date="' + date + '"'), url + ' ' + date);
  }
  assert.match(snapshots['/kalendars/2027/maijs/'].markup, /<time datetime="2027-05-16">16\.05\.<\/time><span>Vasarsvētki<\/span>/);
});
