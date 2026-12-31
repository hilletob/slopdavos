import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { CHANGELOG } from '../js/changelog-data.js';
import { ENTRIES, PAGE_COUNT, PAGE_SIZE, findEntry, pageDays, pageNumber, pagerNumbers } from '../js/changelog-pages.js';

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
      for (const { file, name } of m.sounds || []) assert.ok(name.de && name.en && existsSync(at(`assets/sounds/${file}.mp3`)), `${m.id}: ${file}`);
      for (const id of [m.id, ...(m.shots || [])]) {
        assert.ok(!ids.has(id), `${id} twice`); ids.add(id);
        if (m.fresh === 'text') { assert.ok(!m.shots, m.id); continue; } // (a change without a picture)
        // (a new mission, `fresh`: one picture each, there is no before)
        for (const name of m.fresh ? [id] : [`${id}-before`, `${id}-after`]) for (const file of [`${name}.webp`, `small/${name}.webp`]) assert.ok(existsSync(at(`assets/changelog/${file}`)), `${file} (npm run build:changelog)`);
      }
    }
  }
});

test('the changelog is linked from the front page and published', () => {
  assert.match(readFileSync(at('index.html'), 'utf8'), /href="\.\/changelog\.html"/);
  assert.match(readFileSync(at('.github/workflows/pages.yml'), 'utf8'), /changelog\.html/);
});

test('the pages of the changelog: every entry on one of them, its address leads to it, the pager reaches all', () => {
  const pages = Array.from({ length: PAGE_COUNT }, (_, i) => pageDays(i + 1));
  assert.deepEqual(pages.flatMap((days) => days.flatMap((d) => d.models)), CHANGELOG.flatMap((d) => d.models));
  assert.ok(pages.every((days) => days.length && days.reduce((n, d) => n + d.models.length, 0) <= PAGE_SIZE));
  for (const { model } of ENTRIES) for (const id of [model.id, ...(model.shots || [])]) {
    const found = findEntry(id);
    assert.ok(found.id === model.id && pages[found.page - 1].some((d) => d.models.includes(model)), id);
  }
  assert.equal(findEntry('no-such-entry'), null);
  assert.deepEqual([null, 'x', '-3', '0', '2', '1e9'].map(pageNumber), [1, 1, 1, 1, 2, PAGE_COUNT]);
  assert.deepEqual(pagerNumbers(1, 13), [1, 2, 0, 13]);
  assert.deepEqual(pagerNumbers(4, 13), [1, 2, 3, 4, 5, 0, 13]);
  assert.deepEqual(pagerNumbers(7, 13), [1, 0, 6, 7, 8, 0, 13]);
  assert.deepEqual(pagerNumbers(1, 1), [1]);
});
