import test from 'node:test';
import assert from 'node:assert/strict';
import { skiersOut } from '../js/day-cycle.js';

test('nobody is on skis at night; the pistes empty before the Loipen do', () => {
  for (const loipe of [false, true]) {
    for (const minute of [0, 3 * 60, 6 * 60, 19 * 60, 23 * 60]) assert.equal(skiersOut(minute, 1, loipe), 0, `${minute} ${loipe}`);
    assert.equal(skiersOut(12 * 60 + 30, 1, loipe), 1);
    let last = 1; // (from noon on only ever fewer)
    for (let m = 13 * 60; m < 24 * 60; m += 5) { const n = skiersOut(m, 1, loipe); assert.ok(n <= last + 1e-9 && n >= 0); last = n; }
  }
  const empty = (loipe) => { let m = 13 * 60; while (skiersOut(m, 1, loipe) > 0) m++; return m; };
  assert.ok(empty(true) > empty(false) + 10, `pistes ${empty(false)}, Loipen ${empty(true)}`);
});
