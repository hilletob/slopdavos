import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import { picturesHash } from '../tools/small-ortho.mjs';

const read = (f) => JSON.parse(fs.readFileSync(new URL(`../data/${f}`, import.meta.url), 'utf8'));

test('the small aerial pictures: every chunk on a sheet, at an eighth of its size, none over another', () => {
  const { tiles } = read('swissimage/index.json'), small = read('swissimage-small/index.json'), on = small.sheets.map(() => []);
  assert.equal(small.scale, 1 / 8);
  for (const t of tiles) {
    const [sheet, x, y, w, h] = small.tiles[`${t.i0}-${t.j0}`];
    assert.equal(w, Math.round((t.x1 - t.x0) / t.res / 8)); assert.equal(h, Math.round((t.z1 - t.z0) / t.res / 8));
    for (const [a, b, c, d] of on[sheet]) assert.ok(x >= a + c || a >= x + w || y >= b + d || b >= y + h, t.f);
    on[sheet].push([x, y, w, h]);
  }
  let bytes = 0;
  for (const f of small.sheets) bytes += fs.statSync(new URL(`../data/swissimage-small/${f}`, import.meta.url)).size;
  assert.ok(bytes < 3.5e6, `${bytes} bytes`);
});

test('the small aerial pictures are those of the present large ones (else: node tools/small-ortho.mjs)', () => {
  assert.equal(read('swissimage-small/index.json').of, picturesHash(read('swissimage/index.json').tiles));
});
