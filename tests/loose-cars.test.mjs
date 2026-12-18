import assert from 'node:assert/strict';
import test from 'node:test';
import { createLooseCars, LOOSE_MASS } from '../js/loose-cars.js';

const car = (x, z, heading = 0) => ({ x, z, heading, half: 2.2, halfWidth: 0.95, top: 1.5, mass: LOOSE_MASS.sedan, collider: { loose: null } });
const player = (z, speed, mass = 1700) => ({ x: 0, z, sin: 0, cos: 1, halfW: 0.93, halfL: 2.33, mass, vx: 0, vz: speed, angularVel: 0 });
// A world of parked cars and one wall across z = wallZ (the cars come from the south)
function world(cars, wallZ = Infinity) {
  const sim = createLooseCars();
  const wall = {};
  for (const c of cars) c.collider.loose = c;
  let moves = 0;
  sim.env = {
    leave() {}, moved() { moves++; },
    near: (c) => [...cars.filter((o) => o !== c).map((o) => o.collider), wall, c.collider],
    contact(collider, c, out) {
      const depth = c.z + c.half - wallZ; // (headings 0 here: the nose is the car's half length ahead)
      if (collider !== wall || depth <= 0) return false;
      out.nx = 0; out.nz = -1; out.depth = depth;
      return true;
    }
  };
  const run = (seconds) => { for (let t = 0; t < seconds; t += 1 / 60) sim.step(1 / 60); };
  return { sim, run, moves: () => moves };
}

test('a parked car struck from behind is shoved forward, the striker keeps part of its speed, and the car comes to rest', () => {
  const c = car(0, 4.4);
  const { sim, run } = world([c]);
  const a = player(0, 10); // nose at 2.33, the car's tail at 2.2: 0.13 m deep
  const hit = sim.strike(a, c);
  assert.ok(hit && hit.speed > 9 && hit.share > 0.4 && hit.share < 0.6);
  assert.ok(a.vz > 4 && a.vz < 6.5, `the striker keeps ${a.vz} m/s`);
  assert.ok(c.vz > 4.5, `the car leaves at ${c.vz} m/s`);
  assert.ok(sim.awake.has(c));
  run(6);
  assert.ok(!sim.awake.has(c), 'asleep again');
  assert.ok(c.z > 6.5 && c.z < 12, `slid to z = ${c.z}`);
  assert.equal(c.vz, 0); assert.equal(c.pitch, 0);
  assert.ok(Math.abs(c.x) < 0.05 && Math.abs(c.heading) < 0.02, 'a centred blow does not turn it');
});

test('an off-centre blow turns the car; a blow across it moves it less far than one along it', () => {
  const c = car(1.1, 4.4);
  const { sim, run } = world([c]);
  sim.strike(player(0, 10), c);
  run(6);
  assert.ok(Math.abs(c.heading) > 0.05, `turned by ${c.heading}`);
  const along = car(0, 4.4), across = car(0, 3.2, Math.PI / 2);
  const w1 = world([along]), w2 = world([across]);
  w1.sim.strike(player(0, 8), along); w1.run(6);
  w2.sim.strike(player(0, 8), across); w2.run(6);
  assert.ok(across.z - 3.2 < (along.z - 4.4) * 0.8, `across ${across.z - 3.2} m, along ${along.z - 4.4} m`);
});

test('a shoved car pushes the next one on; against a wall the row stands and the striker is held', () => {
  const first = car(0, 4.4), second = car(0, 9.4);
  const { sim, run } = world([first, second]);
  sim.strike(player(0, 14), first);
  run(6);
  assert.ok(second.z > 9.6, `the second car moved to ${second.z}`);
  assert.ok(first.z + first.half <= second.z - second.half + 0.02, 'they do not overlap');

  const pinned = car(0, 4.4);
  const w = world([pinned], 6.7); // a wall 0.1 m ahead of its nose
  w.sim.strike(player(0, 6), pinned);
  w.run(1);
  assert.ok(pinned.z + pinned.half <= 6.7 + 1e-6, 'stopped at the wall');
  w.sim.strike(player(pinned.z - 4.4, 1), pinned); // pushed again at once (the wall is remembered for a moment)
  w.run(0.1);
  const a = player(pinned.z - 4.4, 6);
  const hit = w.sim.strike(a, pinned);
  assert.equal(hit.share, 1, 'the striker backs out alone');
  assert.ok(a.vz <= 0.01, `the striker is stopped (${a.vz} m/s)`);
});

test('a car taken out of its bay while sliding is dropped from the moving ones', () => {
  const c = car(0, 4.4);
  const { sim, moves, run } = world([c]);
  sim.strike(player(0, 10), c);
  sim.drop(c);
  const n = moves();
  run(1);
  assert.equal(moves(), n);
  assert.equal(c.vz, 0);
});
