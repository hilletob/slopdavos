import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three/webgpu';
import { DOORS } from '../js/citaro.js';
import { PEOPLE, STOPS, TRAVELLERS, boardingOrder, createStopPeople, doorAt, waitingSpots } from '../js/stop-people.js';

// (the figures' models are not fetched in Node: the lofted stand-ins wait, walk and get in just the same)
console.warn = () => {};
const FRONT = { x: 100, z: 50, dx: 0, dz: 1 }; // the bus drives towards +z; its right, the sidewalk, is -x
const bus = (over = {}) => ({ x: 100, z: 44, y: 0, yaw: 0, half: 6, halfW: 1.3, speed: 0, bus: true, ...over });
const names = ['Postplatz', 'Stilli Park', 'Crestannes', 'Spital', 'Hertistrasse', 'Solaria', 'Glaris'];

test('where they wait: beside the bus, apart, clear of the doors, the same at every call and another at every stop', () => {
  const seen = new Set();
  for (const name of names) {
    const spots = waitingSpots(FRONT, name, 5, () => 1);
    assert.equal(spots.length, 5, name);
    assert.deepEqual(waitingSpots(FRONT, name, 5, () => 1), spots);
    for (const [i, p] of spots.entries()) {
      assert.ok(p.x < 100 - 2.1 && p.x > 100 - 6, `${name} off the roadway: ${p.x}`);
      if (p.out < 3.4) for (const d of DOORS.slice(0, 2)) assert.ok(Math.abs(p.along - (d.z - 6)) >= 0.6, 'the way in stays free');
      for (const q of spots.slice(i + 1)) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) >= 1);
    }
    const outs = spots.map((p) => p.out);
    assert.ok(Math.max(...outs) - Math.min(...outs) > 0.4, `${name}: not in a row`);
    seen.add(spots.map((p) => p.x.toFixed(1)).join());
  }
  assert.equal(seen.size, names.length);
});

test('the sidewalk first, nobody where there is no room', () => {
  const spots = waitingSpots(FRONT, 'Postplatz', 3, (x) => (x > 96.5 ? 2 : 1));
  assert.ok(spots.every((p) => p.x > 96.5));
  assert.deepEqual(waitingSpots(FRONT, 'Postplatz', 3, () => 0), []);
});

test('the doors: on the right of the bus, everyone to the nearer one, one after the other', () => {
  const b = bus(), front = doorAt(b, 0, 1.5), middle = doorAt(b, 1, 1.5);
  assert.ok(front.x < b.x && middle.x < b.x && front.z > middle.z);
  const order = boardingOrder([{ x: 97, z: 49 }, { x: 96, z: 50 }, { x: 97, z: 43 }], b);
  assert.equal(order.length, 3);
  assert.deepEqual(order.filter((o) => o.door === 0).map((o) => o.who), [0, 1]);
  assert.equal(order.find((o) => o.who === 2).door, 1);
  const [a, c] = order.filter((o) => o.door === 0);
  assert.ok(c.after - a.after >= STOPS.gap - 1e-9);
});

const stage = () => {
  const group = new THREE.Group();
  const people = createStopPeople({ group, groundAt: () => 0, fit: () => 1 });
  const run = (seconds, o, x = o?.x ?? 0, z = o?.z ?? 0) => { for (let t = 0; t < seconds; t += 1 / 60) people.update(1 / 60, o, x, z); };
  const states = () => people.all.map((p) => p.state).sort().join(' ');
  return { group, people, run, states };
};

test('at a stop: they gather, the doors open and all are in within a few seconds, one by one', () => {
  const { group, people, run } = stage();
  people.waitAt(FRONT, 'Postplatz');
  run(3, bus({ z: 0, speed: 8 }));
  const n = people.waiting;
  assert.ok(n >= 2 && n <= PEOPLE, `${n} wait`);
  assert.equal(group.children.length, people.all.length);
  assert.equal(new Set(people.all.map((p) => p.i)).size, people.all.length, 'everyone another figure');
  const yaws = people.all.filter((p) => p.state === 'wait').map((p) => p.home);
  assert.ok(new Set(yaws.map((y) => y.toFixed(2))).size > 1, 'not all facing one way');
  run(1, bus());
  people.board();
  assert.ok(people.boarding);
  let inside = [], t = 0;
  while (people.boarding && t < 8) {
    run(1 / 60, bus()); t += 1 / 60;
    const gone = people.all.filter((p) => p.state === 'free').length;
    while (inside.length < gone) inside.push(t);
  }
  assert.ok(!people.boarding && t < 5, `in after ${t.toFixed(1)} s`);
  assert.ok(new Set(inside.map((s) => s.toFixed(2))).size > 1, 'not all at once');
  assert.ok(inside[0] > 0.4, 'nobody vanishes on the spot');
  assert.ok(people.all.every((p) => !p.f.shown || p.state !== 'free'));
});

test('the bus drives off or past: who is left stays, looks after it, and is let go far away', () => {
  const { people, run, states } = stage();
  people.waitAt(FRONT, 'Postplatz');
  run(3, bus({ z: 0, speed: 8 }));
  const n = people.waiting;
  people.waitAt({ ...FRONT, z: 700 }, 'Stilli Park');
  assert.equal(people.waiting, 0);
  assert.equal(people.all.filter((p) => p.state === 'stay').length, n);
  run(3, bus({ z: 90, speed: 8 }));
  for (const p of people.all.filter((q) => q.state === 'stay')) assert.ok(Math.cos(p.f.yaw) > 0.7, 'turned after the bus');
  run(0.1, bus({ z: 200, speed: 8 }));
  assert.ok(!states().includes('stay'));
  // off with the doors just open
  people.clear();
  people.waitAt(FRONT, 'Postplatz');
  run(3, bus({ z: 44 }));
  people.board();
  run(0.3, bus());
  run(0.1, bus({ speed: 3 }));
  assert.ok(!people.boarding && states().includes('stay'));
});

test('the taxi: someone waves, gets in, and the same one gets out at the place', () => {
  const { people, run } = stage(), taxi = (o) => bus({ bus: false, half: 2.3, halfW: 0.95, z: 50, ...o });
  const p = people.hail({ x: 97, z: 50, yaw: Math.PI / 2 });
  run(1, taxi({ z: 10, speed: 9 }));
  assert.equal(p.state, 'hail');
  people.enter({ x: 100, z: 50, yaw: 0, halfW: 0.95, halfL: 2.3 });
  run(3.5, taxi());
  assert.equal(p.state, 'free');
  people.leave({ x: 500, z: 50, yaw: 0, halfW: 0.95, halfL: 2.3 });
  assert.equal(p.state, 'stay');
  assert.ok(p.f.x < 500 && p.f.x > 496);
  assert.ok(people.flee(20, 20, 1, 0));
  people.clear();
  assert.ok(people.all.every((q) => q.state === 'free' && !q.f.shown));
});

test('five people, with clothes for summer and winter', () => {
  assert.equal(TRAVELLERS.length, 5);
  assert.equal(new Set(TRAVELLERS.map((t) => t.model)).size, 5);
  for (const t of TRAVELLERS) for (const s of ['summer', 'winter']) assert.ok(t[s].tops.length && t[s].legs.length && t[s].outfit.gear);
  assert.ok(TRAVELLERS.some((t) => t.winter.carries.skis) && TRAVELLERS.every((t) => !t.summer.carries.skis));
});
