import assert from 'node:assert/strict';
import test from 'node:test';
import { IntMap } from '../js/int-map.js';
import { tidies, tidyMemory, tidyStats } from '../js/tidy-memory.js';

test('IntMap holds what a Map holds, through growth and deletions', () => {
  const a = new IntMap(), b = new Map();
  let r = 7;
  const next = (n) => { r = (Math.imul(r, 48271) >>> 0) % 2147483647; return r % n; };
  for (let i = 0; i < 60000; i++) {
    const k = (next(300) - 150) * 65536 + next(40) - 20;
    if (next(3)) { a.set(k, i); b.set(k, i); } else assert.equal(a.delete(k), b.delete(k));
  }
  assert.equal(a.size, b.size);
  for (const [k, v] of b) { assert.equal(a.get(k), v); assert.ok(a.has(k)); }
  for (let k = -5; k < 5; k++) assert.equal(a.get(k * 99991), b.get(k * 99991));
  assert.deepEqual([...a.keys()], [...b.keys()].sort((p, q) => p - q));
  assert.equal(new IntMap().get(0), undefined);
});

test('the clear-up allocates until an old object has gone, once at a time, and gives up in the end', async () => {
  let made = 0, left = 3;
  class Ref { deref() { return --left > 0 ? {} : undefined; } }
  const o = { Ref, wait: async () => {}, make: () => { made++; return new ArrayBuffer(8); } };
  const first = tidyMemory(o);
  assert.equal(tidyMemory(o), first);
  assert.equal(await first, true);
  assert.equal(made, 24);
  assert.equal(await tidyMemory({ ...o, Ref: class { deref() { return {}; } } }), false);
  assert.equal(await tidyMemory({ ...o, make: () => { throw new RangeError('no room'); } }), false);
  assert.deepEqual([tidyStats().runs, tidyStats().done], [3, 1]);
});

test('only Safari\'s engine is helped along', () => {
  assert.ok(tidies({ navigator: { vendor: 'Apple Computer, Inc.' }, WeakRef }));
  assert.ok(!tidies({ navigator: { vendor: 'Google Inc.' }, WeakRef }));
  assert.ok(!tidies({ navigator: { vendor: 'Apple Computer, Inc.' } }));
});
