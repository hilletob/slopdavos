import assert from 'node:assert/strict';
import test from 'node:test';
import './helpers/dom-stub.mjs';
import * as THREE from 'three/webgpu';

const { Actor } = await import('../js/event-people.js');
const { crowdMeshes, somebody } = await import('../js/event-crowd.js');

const people = (list) => { let s = 0; const rand = () => ((s += 0.37) % 1); return list.map((o) => ({ ...somebody(rand, 'winter'), x: 0, y: 0, z: 0, yaw: 0, ...o })); };
const scaleOf = (p) => { const m = new THREE.Matrix4(); p.mesh.getMatrixAt(p.slot, m); return m.getMaxScaleOnAxis(); };
const live = (p) => { const a = new Actor(1); a.take(p, { scale: 1, female: false }, () => 0); return a; };
const run = (a, seconds, cars, me = null, solid = () => false) => { for (let t = 0; t < seconds; t += 1 / 60) { for (const c of cars) { c.x += c.vx / 60; c.z += c.vz / 60; } a.step(1 / 60, cars, me, solid, null); } };

test('whoever comes to life leaves the frozen crowd and freezes there again', () => {
  const [p, q] = people([{ pose: 'stand' }, { pose: 'stand', x: 3 }]); crowdMeshes([p, q]);
  const a = live(p);
  assert.equal(scaleOf(p), 0); assert.ok(scaleOf(q) > 0.5);
  a.drop();
  assert.ok(scaleOf(p) > 0.5); assert.equal(p.actor, null);
});
for (const pose of ['stand', 'drink', 'cheer', 'phone']) test(`a car at 14 m/s does not touch somebody (${pose}), and they walk back afterwards`, () => {
  const [p] = people([{ pose, x: 0.3 }]); crowdMeshes([p]);
  const a = live(p), car = { x: 0, z: -40, vx: 0, vz: 14, halfW: 0.95, halfL: 2.3 };
  let least = 9;
  for (let t = 0; t < 6; t += 1 / 60) { run(a, 1 / 60, [car]); if (Math.abs(a.z - car.z) < car.halfL + 0.2) least = Math.min(least, Math.abs(a.x - car.x) - car.halfW); }
  assert.ok(least > 0.25, `${least.toFixed(2)} m from its side`);
  run(a, 12, [car]);
  assert.ok(a.home, `${a.x.toFixed(2)}, ${a.z.toFixed(2)}`); assert.equal(a.busy, false);
});
test('nobody leaps off a stage', () => {
  const [p] = people([{ pose: 'stand', y: 1.2, fixed: true }]); crowdMeshes([p]);
  const a = live(p); run(a, 3, [{ x: 0, z: -10, vx: 0, vz: 9, halfW: 1, halfL: 2.3 }]);
  assert.equal(a.x, 0); assert.equal(a.z, 0);
});
test('somebody on foot who walks into them is let past', () => {
  const [p] = people([{ pose: 'stand' }]); crowdMeshes([p]);
  const a = live(p); run(a, 1, [], { x: 0, y: 0, z: -0.4, speed: 1.4 });
  assert.ok(Math.hypot(a.x, a.z) > 0.4);
});

test('two sets at once: each has figures of its own to show, and gives them back when it goes', async () => {
  const { LivePeople } = await import('../js/event-people.js');
  const set = () => { const crowd = people([{ pose: 'stand' }]); crowdMeshes(crowd); return new LivePeople({ name: 'x', crowd, ground: () => 0 }); };
  const a = set(), b = set(), crowd = () => ({ mesh: new THREE.Mesh(new THREE.BufferGeometry(), { userData: { lit: { value: 0 } } }), begin() {}, end() {} });
  // (the figures themselves come over the network: their draws stand in here)
  for (const l of [a, b]) { const d = { crowd: crowd(), set: l }; l.group.add(d.crowd.mesh); l.draws.set('evWinter|0', d); }
  assert.notEqual(a.crowds()[0], b.crowds()[0]); assert.equal(a.crowds()[0].mesh.parent, a.group);
  const d = a.draws.get('evWinter|0'); a.release(); assert.equal(d.set, null); assert.equal(a.draws.size, 0); assert.equal(b.crowds().length, 1);
});
