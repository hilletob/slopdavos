import assert from 'node:assert/strict';
import test from 'node:test';

// A car park of the town with its cars as built, a street made up beside one of its bays, and a pool of three cars
test('a parked car pulls out onto the street, another one comes along and parks, and stands there', async () => {
  const THREE = await import('three/webgpu');
  const { buildParking, lotCars } = await import('../js/parking.js');
  const { createParkingTraffic } = await import('../js/parking-traffic.js');
  buildParking(new THREE.Scene(), { all: false, owns: (x, z) => Math.hypot(x + 660, z - 442) < 250 });
  const cars = [...lotCars.all()], LEN = 200, e = { len: LEN, lanes: [0] };
  let fx, fz, dx, dz;
  // the street runs across the bay's nose, 7 m before it
  const streetBefore = (car) => {
    fx = Math.sin(car.heading); fz = Math.cos(car.heading); dx = -fz; dz = fx;
    Object.assign(e, { sx: car.x + fx * 7 - dx * 100, sz: car.z + fz * 7 - dz * 100, dx, dz, rx: fx, rz: fz });
  };
  const place = (s) => ({ e, lane: 0, s, x: e.sx + dx * s, z: e.sz + dz * s, dx, dz });
  const kerb = {
    laneNear(x, z, reach) { const s = (x - e.sx) * dx + (z - e.sz) * dz, p = place(s), d = Math.hypot(p.x - x, p.z - z); return d < reach ? { ...p, d } : null; },
    edgesNear: () => [e], follow: (at, ds) => [at, place(at.s + ds)],
    upTo: (v, to, reach) => (to.s >= v.s && to.s - v.s <= reach ? { points: [place(v.s), place(to.s)], run: to.s - v.s } : null),
    waysTo: () => new Map([[e, { move: null, left: 0 }]]), lead: (v, ways) => { v.ways = ways; }, laneFree: () => true, seen: () => false,
    join(v, edge, lane, s, speed) { Object.assign(v, { held: false, parked: false, edge, lane, s, speed, ways: null }); }
  };
  const pool = Array.from({ length: 3 }, (_, i) => ({ bodyType: 'sedan', half: 2.3, halfWidth: 0.9, axle: 1.3, edge: null, conn: null, dl: 0, impactTime: 0, speed: 0, steer: 0, wait: 0, slow: Infinity, paint: [i / 4, 0.5, 0.25] }));
  const cm = { nearColliders: () => [], boxContact: () => false, addColliders() {}, removeColliders() {}, rebucketCollider: (c, move) => move() };
  const bodies = [], pt = createParkingTraffic({ traffic: { cars: pool, peds: [], bikes: [], kerb }, cm, trafficBodies: bodies });
  const car = cars.find((c) => { if (c.kind !== 'sedan' || c.stays) return false; streetBefore(c); const search = pt.findWay(c); while (!search.next().done); const w = pt.ways.get(c.key); return w.out && w.into; });
  assert.ok(car, 'a parked sedan with a way out and in');
  for (const c of cars) if (c !== car) c.stays = true; // (whatever else stands there is left out of the test)
  const player = { x: car.x - fx * 30, y: car.y, z: car.z - fz * 30 }, own = [...car.paint];
  const run = (until) => {
    for (let t = 0; t < 120; t += 1 / 30) {
      if (until()) return t;
      for (const v of pool) if (v.edge) { v.speed = Math.min(8, v.slow); v.s += v.speed / 30; Object.assign(v, { x: place(v.s).x, z: place(v.s).z, yaw: Math.atan2(dx, dz) }); if (v.s > LEN) v.edge = null; }
      pt.update(1 / 30, player);
    }
    return Infinity;
  };
  // (while a mission has the car parks nobody pulls out)
  for (let t = 0; t < 60; t += 1 / 30) pt.update(1 / 30, player, true);
  assert.equal(pt.moves.length, 0, 'quiet');
  assert.ok(run(() => pt.moves.length) < 40, 'one sets off');
  const out = pt.moves[0];
  assert.ok(out.leaving && car.taken && lotCars.isTaken(car.key) && bodies.length === 1, 'its bay is empty');
  assert.deepEqual(out.v.paint, own, 'in its own paint');
  run(() => !pt.moves.length);
  assert.equal(out.v.edge, e, 'it drives on as traffic');
  assert.equal(bodies.length, 0);
  assert.ok(run(() => pt.moves.length) < 60, 'another one comes');
  const into = pt.moves[0];
  assert.ok(!into.leaving);
  run(() => !pt.moves.length);
  assert.ok(!car.taken && !lotCars.isTaken(car.key) && lotCars.get(car.key) === car, 'and stands in the bay');
  assert.deepEqual([...car.paint], into.v.paint.map(Math.fround));
  assert.equal(into.v.edge, null, 'the pool has its car back');
  assert.equal(pt.empty.size, 0);
});
