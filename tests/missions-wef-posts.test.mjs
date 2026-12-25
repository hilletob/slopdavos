import assert from 'node:assert/strict';
import test from 'node:test';
import './helpers/dom-stub.mjs';

const { EventSet } = await import('../js/event-kit.js');
EventSet.prototype._atlasMaterial = () => null;
let people = [];
const part = EventSet.prototype.part;
EventSet.prototype.part = function () { people = this.crowd; return part.call(this); };
const { escortPosts, gateFrame } = await import('../js/missions-wef-posts.js');
const { wef } = await import('../js/event-wef.js');
const { touches } = await import('../js/event-world.js');
const { DAVOS_DATA } = await import('../js/davos-geodata.js');
const { ESCORT_LENGTH, ESCORT_ROUTE, ESCORT_START, DROPOFF, PICKUP, WEF_GATES, trailAt } = await import('../js/missions-data-wef.js');

// The escort's controls stand in the town's set of the WEF; the mission brings only a few people
const town = wef.build({ phase: 'on', winter: true }), posts = escortPosts();
const inRing = (r, x, z) => { let c = false; for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) if ((r[i + 1] > z) !== (r[k + 1] > z) && x < ((r[k] - r[i]) * (z - r[i + 1])) / (r[k + 1] - r[i + 1]) + r[i]) c = !c; return c; };

test('the motorcade\'s way is clear of everything solid in the town\'s set, from the start to the door', () => {
  for (let s = 0; s < ESCORT_LENGTH; s += 1) {
    const p = trailAt(ESCORT_ROUTE, s);
    for (const c of town.colliders) assert.ok(!touches(c, p.x, p.z, 2.3), `something solid within 2.3 m of the way at ${s} m (${p.x.toFixed(0)}, ${p.z.toFixed(0)})`);
  }
  for (const p of [ESCORT_START, PICKUP, DROPOFF]) for (const c of town.colliders) assert.ok(!touches(c, p.x, p.z, 3));
});

test('nobody of the town\'s set stands in the lane through the two controls or before the door', () => {
  for (const g of [...WEF_GATES, DROPOFF]) {
    const q = gateFrame(g), s = Math.sin(q.yaw), c = Math.cos(q.yaw);
    for (const p of people) { const dx = p.x - q.x, dz = p.z - q.z, across = dx * c - dz * s, along = dx * s + dz * c; assert.ok(Math.abs(along) > 25 || Math.abs(across) > 2.2, `${g.id || 'the door'}: somebody at ${across.toFixed(1)}, ${along.toFixed(1)}`); }
  }
});

test('the ring before the entrance is free of people', () => {
  for (const o of [...people, ...posts.flatMap((p) => p.spots)]) if (Math.abs(o.z - DROPOFF.z) < 5) assert.ok(Math.hypot(o.x - DROPOFF.x, o.z - DROPOFF.z) > DROPOFF.r, `somebody at ${o.x.toFixed(1)}, ${o.z.toFixed(1)}`);
});

test('the escort\'s people stand in no house, in nothing solid, on nobody\'s feet', () => {
  assert.deepEqual(posts.map((p) => p.id), [...WEF_GATES.map((g) => g.id), 'door']);
  for (const p of posts) for (const s of p.spots) {
    assert.ok(!town.colliders.some((k) => touches(k, s.x, s.z, 0.35)), `${p.id}: somebody stands in something`);
    assert.ok(!people.some((o) => Math.hypot(o.x - s.x, o.z - s.z) < 0.7), `${p.id}: somebody stands on somebody`);
    assert.ok(!DAVOS_DATA.buildings.some((b) => inRing(b.ring, s.x, s.z)), `${p.id}: somebody stands in a house`);
  }
});
