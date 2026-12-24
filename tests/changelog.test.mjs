import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { CHANGELOG } from '../js/changelog-data.js';

const at = (path) => new URL(`../${path}`, import.meta.url);

test('the changelog: newest day first, every model with both languages and both pictures of every pair', () => {
  assert.deepEqual(CHANGELOG.map((d) => d.date), CHANGELOG.map((d) => d.date).sort().reverse());
  const ids = new Set();
  for (const { date, models } of CHANGELOG) {
    assert.match(date, /^\d{4}-\d\d-\d\d$/);
    assert.ok(models.length);
    for (const m of models) {
      for (const lang of ['de', 'en']) assert.ok(m.title[lang] && m.text[lang], `${m.id}: ${lang}`);
      assert.doesNotMatch(m.title.de + m.text.de, /ß/);
      for (const id of [m.id, ...(m.shots || [])]) {
        assert.ok(!ids.has(id), `${id} twice`); ids.add(id);
        // (a new mission, `fresh`: one picture each, there is no before)
        for (const name of m.fresh ? [id] : [`${id}-before`, `${id}-after`]) assert.ok(existsSync(at(`assets/changelog/${name}.webp`)), `${name}.webp`);
      }
    }
  }
});

test('the changelog is linked from the front page and published', () => {
  assert.match(readFileSync(at('index.html'), 'utf8'), /href="\.\/changelog\.html"/);
  assert.match(readFileSync(at('.github/workflows/pages.yml'), 'utf8'), /changelog\.html/);
});
