import assert from 'node:assert/strict';
import test from 'node:test';
import { checkGuideLinks } from './guide-links.mjs';

test('guide links resolve actual weather routes and reject retired news links', async () => {
  await checkGuideLinks('<a href="/laikapstakli/riga/">Rīga</a>', '/example/');
  await assert.rejects(checkGuideLinks('<a href="/zinas/">Ziņas</a>', '/example/'), /broken link/);
});
