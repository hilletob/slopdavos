import assert from 'node:assert/strict';
import test from 'node:test';
import './helpers/dom-stub.mjs';
import { MINUTES_PER_DAY } from '../js/game-clock.js';

const { createEventWorld, placeBeside, touches } = await import('../js/event-world.js');
const day = (d, h = 10) => (d * 24 + h) * 60;
const box = (cx, cz, hx, hz, a = 0) => ({ minY: -1, maxY: 3, minX: cx - 9, maxX: cx + 9, minZ: cz - 9, maxZ: cz + 9, obb: { cx, cz, hx, hz, cs: Math.cos(a), sn: Math.sin(a) } });

test('a circle against a turned box, and the nearest free place beside it', () => {
  const c = box(0, 0, 5, 1, Math.PI / 2); // (turned by 90 degrees: long along z)
  assert.ok(touches(c, 0, 4, 0.5) && !touches(c, 4, 0, 0.5));
  assert.ok(!touches(c, 0, 0, 0.5, 5), 'over it');
  const p = placeBeside([c], 0, 0, 0.6);
  assert.ok(!touches(c, p.x, p.z, 0.6) && Math.hypot(p.x, p.z) < 4);
  assert.deepEqual(placeBeside([c], 30, 0, 1), { x: 30, z: 0 });
  assert.equal(placeBeside([c], 0, 0, 1, () => false), null);
});

function world() {
  const log = [], colliders = new Set(), children = new Set();
  const group = () => ({ visible: true, children: [], traverse() {} });
  const set = (id) => ({
    build: ({ phase }) => { log.push(`build ${id} ${phase}`); return { group: group(), colliders: [box(0, 0, 3, 3)], update() { log.push('step'); }, dispose() { log.push(`dispose ${id}`); } }; },
    closures: (phase) => (phase === 'on' ? [{ street: 'S', pts: [{ x: 0, z: 0 }, { x: 90, z: 0 }] }] : [])
  });
  const controllers = {
    activeMode: 'person', entities: { person: { position: { x: 0, y: 0, z: 0 }, heading: 1 }, car: { position: { x: 1, y: 0, z: 1 }, heading: 0 }, rhb: { position: { x: 0, y: 0, z: 0 } } },
    addColliders(l) { for (const c of l) colliders.add(c); }, removeColliders(l) { for (const c of l) colliders.delete(c); },
    isSpotClear: () => true,
    teleportActiveTo(x, z) { Object.assign(this.entities.person.position, { x, z }); }, placeEntity(m, x, z) { Object.assign(this.entities[m].position, { x, z }); }
  };
  const closed = [];
  const w = createEventWorld({
    scene: { add: (o) => children.add(o), remove: (o) => children.delete(o) }, sets: { spengler: set('spengler'), wef: set('wef') }, roads: [], controllers,
    traffic: { setClosures: (l) => closed.push(l.length) }, vbd: { setDetours() {} }
  });
  return { w, log, colliders, children, controllers, closed };
}

test('a set stands on its days only, one at a time, and leaves nothing behind', () => {
  const { w, log, colliders, children, closed } = world();
  assert.equal(w.due(day(0)), false);
  assert.ok(w.due(day(9))); w.apply(day(9));
  assert.ok(!w.due(day(10)), 'the second day is the same');
  assert.deepEqual([children.size, colliders.size, closed.at(-1)], [1, 1, 1]);
  w.update(0.1, {}); assert.equal(log.at(-1), 'step');
  // (being built: other parts, no closures)
  assert.ok(w.due(day(11))); w.apply(day(11));
  assert.deepEqual([children.size, colliders.size, closed.at(-1)], [1, 1, 0]);
  w.apply(day(12)); assert.equal(closed.at(-1), 1);
  // (an event without a set, a day without an event)
  w.apply(day(15)); w.apply(day(16));
  assert.deepEqual([children.size, colliders.size, closed.at(-1), w.now, w.part], [0, 0, 0, null, null]);
  assert.deepEqual(log.filter((l) => l !== 'step'), ['build spengler on', 'dispose spengler', 'build wef before', 'dispose wef', 'build wef on', 'dispose wef']);
  assert.equal(day(16) % MINUTES_PER_DAY, 600);
});

test('whoever stands where something is put up stands beside it', () => {
  const { w, controllers, colliders } = world();
  w.apply(day(9));
  const [c] = colliders, { person, car } = controllers.entities;
  assert.ok(!touches(c, person.position.x, person.position.z, 0.6) && !touches(c, car.position.x, car.position.z, 2.7));
});

test('a mission of the everyday town has it to itself, its set comes back afterwards', () => {
  const { w, colliders, closed, log } = world();
  w.apply(day(9));
  w.suspend(true);
  assert.deepEqual([colliders.size, closed.at(-1), w.now], [0, 0, null]);
  w.suspend(true); w.suspend(false);
  assert.deepEqual([colliders.size, closed.at(-1), w.now.event.id], [1, 1, 'spengler']);
  assert.equal(log.filter((l) => l.startsWith('build')).length, 1, 'not built anew');
  // (the event ends while the mission runs)
  w.suspend(true); w.apply(day(12)); assert.equal(colliders.size, 0);
  w.suspend(false); assert.equal(w.now.event.id, 'wef');
});
