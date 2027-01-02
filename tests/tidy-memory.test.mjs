import assert from 'node:assert/strict';
import test from 'node:test';
import { IntMap } from '../js/int-map.js';
import { tidies, tidyBetween, tidyIfDue, tidyMemory, tidyStats } from '../js/tidy-memory.js';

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
  let made = 0;
  const o = { watch: () => () => made >= 24, wait: async () => {}, make: () => { made++; return new ArrayBuffer(8); } };
  const first = tidyMemory(o);
  assert.equal(tidyMemory(o), first);
  assert.equal(await first, true);
  assert.equal(made, 24);
  assert.equal(await tidyMemory({ ...o, watch: () => () => false }), false);
  assert.equal(await tidyMemory({ ...o, make: () => { throw new RangeError('no room'); } }), false);
  assert.deepEqual([tidyStats().runs, tidyStats().done], [3, 1]);
});

test('while one plays nothing is cleared up that has just been', async () => {
  const asked = [], o = { clock: () => 9000, tidy: (how) => { asked.push(how); return Promise.resolve(true); } };
  assert.equal(await tidyIfDue(5, { ...o, last: () => 4500 }), false);
  assert.equal(asked.length, 0);
  assert.equal(await tidyIfDue(5, { ...o, last: () => 4000 }), true);
  assert.deepEqual(asked, [{ each: 1 }]); // (few buffers at once: the picture goes on meanwhile)
});

test('a builder\'s own calls bring the clear-up about, now and then, until it is stopped', () => {
  let now = 0, made = 0;
  const proto = { set(a, b) { return [this, a, b]; } }, own = proto.set;
  const o = tidyBetween(proto, 'set', { gap: 40, clock: () => now, make: () => { made++; return new ArrayBuffer(8); } });
  assert.deepEqual(proto.set(1, 2), [proto, 1, 2]);
  const once = made;
  assert.ok(once > 0);
  now = 39; proto.set(1, 2); o.nudge(); assert.equal(made, once);
  now = 40; o.nudge(); assert.equal(made, once * 2);
  o.stop();
  now = 200; proto.set(1, 2); o.nudge(); assert.equal(made, once * 2);
  assert.equal(proto.set, own);
});

test('only Safari\'s engine is helped along', () => {
  assert.ok(tidies({ navigator: { vendor: 'Apple Computer, Inc.' }, FinalizationRegistry }));
  assert.ok(!tidies({ navigator: { vendor: 'Google Inc.' }, FinalizationRegistry }));
  assert.ok(!tidies({ navigator: { vendor: 'Apple Computer, Inc.' } }));
});

test('the creeks built a few at a time are the ones built at once', async () => {
  const THREE = await import('three/webgpu'), { buildStreams, buildStreamsCalmly } = await import('../js/streams.js');
  const shape = (group) => group.children.map((m) => [m.name, m.geometry?.attributes.position.count]);
  let waits = 0;
  const calm = await buildStreamsCalmly(new THREE.Scene(), async () => { waits++; });
  assert.ok(waits > 5, `${waits} breaks`);
  assert.deepEqual(shape(calm), shape(buildStreams(new THREE.Scene())));
});
