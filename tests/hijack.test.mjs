import assert from 'node:assert/strict';
import test from 'node:test';
import {
  findTakeableCar, findTakeableBike, findTakeableBus, findStoppableBus, HAIL, HAIL_REACH, hailStep, holdVehicle, parkVehicle, releaseVehicle, inService, shouldRelease,
  missionAllowsTakeover, driveFor, trafficLabel, TAKE_RADIUS, TAKE_MAX_SPEED, RELEASE_DISTANCE,
  bayKey, createLotRegistry, pickPoolCar, borrowVehicle, endBorrow, bayIsClear, BAY_RETURN_DISTANCE
} from '../js/hijack.js';
import {
  clipTriangles, roundedRectProfile, bellowsPositions, bellowsIndex, bellowsRingCount, trailerYaw, solveTrailerAxle, MAX_BEND
} from '../js/bus-joint.js';
import { exitSpots } from '../js/vehicle-depots.js';

// A traffic car as js/traffic.js has it: heading east (yaw pi/2), 4.5 m long, 1.8 m wide
const car = (over = {}) => ({ bodyType: 'sedan', isPolice: false, half: 2.25, halfWidth: 0.9, x: 0, z: 0, y: 0, yaw: Math.PI / 2, yawOffset: 0, speed: 0, edge: {}, ...over });

test('a car of the traffic is taken only standing or crawling, from beside it', () => {
  const c = car();
  // 2 m beside its flank (north of it): in reach; 4 m: not
  assert.equal(findTakeableCar({ x: 0, z: -(0.9 + 2), y: 0 }, [c])?.car, c);
  assert.equal(findTakeableCar({ x: 0, z: -(0.9 + 4), y: 0 }, [c]), null);
  // off its nose (east): the outline counts, not the centre
  assert.equal(findTakeableCar({ x: 2.25 + 2.5, z: 0 }, [c])?.car, c);
  // moving at 4 m/s or more: no
  assert.equal(findTakeableCar({ x: 0, z: -2 }, [car({ speed: TAKE_MAX_SPEED.car })]), null);
  assert.ok(findTakeableCar({ x: 0, z: -2 }, [car({ speed: 3.5 })]));
  // not on a road (waiting in the pool), held by the player, a bike, a bus: no
  for (const o of [{ edge: null }, { held: true }, { bike: true }, { bus: true }]) assert.equal(findTakeableCar({ x: 0, z: -2 }, [car(o)]), null);
  // on a bridge above / a street below: no
  assert.equal(findTakeableCar({ x: 0, z: -2, y: 6 }, [c]), null);
  // the nearest of two
  const far = car({ x: 0, z: -4 });
  assert.equal(findTakeableCar({ x: 0, z: -2.2 }, [far, c]).car, far);
  assert.equal(TAKE_RADIUS.car, 3);
});

test('a car left standing by the player is found again (parked), and only then', () => {
  const c = parkVehicle(car(), { x: 10, z: 0, yaw: 0 });
  assert.equal(findTakeableCar({ x: 10 + 0.9 + 1, z: 0 }, [c]), null, 'not as a car on the road');
  assert.equal(findTakeableCar({ x: 10 + 0.9 + 1, z: 0 }, [c], { parked: true, maxSpeed: Infinity }).car, c);
});

test('the traffic pool keeps a taken car\'s slot: held, parked, back in service', () => {
  const c = car({ conn: {}, move: {}, speed: 3, blink: 1 });
  assert.ok(inService(c));
  holdVehicle(c);
  assert.equal(c.edge, null, 'off its lane (occupancy is rebuilt from the edges)');
  assert.equal(c.conn, null);
  assert.ok(c.held && !inService(c), 'the pool does not spawn it elsewhere');
  parkVehicle(c, { x: 5, z: 6, yaw: 1 });
  assert.ok(c.parked && !c.held && !inService(c));
  assert.deepEqual([c.x, c.z, c.prevX, c.prevZ, c.speed, c.blink], [5, 6, 5, 6, 0, 0]);
  assert.ok(Math.abs(c.tx - Math.sin(1)) < 1e-12 && Math.abs(c.tz - Math.cos(1)) < 1e-12);
  releaseVehicle(c);
  assert.ok(inService(c) && c.edge === null, 'back in the pool, to be spawned like any car that left the area');
  // the pool's size never changes: the same objects
  const pool = [car(), car(), car()];
  holdVehicle(pool[1]);
  assert.equal(pool.length, 3);
  assert.deepEqual(pool.map(inService), [true, false, true]);
});

test('vehicles left standing go back into service beyond RELEASE_DISTANCE', () => {
  assert.equal(RELEASE_DISTANCE, 600);
  assert.equal(shouldRelease({ x: 0, z: 0 }, 400, 400), false);
  assert.equal(shouldRelease({ x: 0, z: 0 }, 500, 400), true);
});

test('bikes are taken only standing', () => {
  const b = { bike: true, edge: {}, x: 0, z: 0, yaw: 0, half: 0.9, halfWidth: 0.3, speed: 0 };
  assert.equal(findTakeableBike({ x: 1.5, z: 0 }, [b]).bike, b);
  assert.equal(findTakeableBike({ x: 1.5, z: 0 }, [{ ...b, speed: 4 }]), null);
});

test('a bus is driven off wherever it stands: at a stop, in the traffic, at its terminus, where the player left it', () => {
  const bodies = [{ x: 0, z: 0, y: 0, sin: 0, cos: 1, halfW: 1.275, halfL: 6 }];
  const at = { x: 3, z: 3, y: 0 }; // (1.7 m from its side)
  for (const [bus, why] of [[{ dwell: 8, speed: 0 }, 'at a stop'], [{ dwell: 0, speed: 0 }, 'held up in the traffic'], [{ dwell: 0, parked: true }, 'left standing']]) assert.ok(findTakeableBus(at, [bus], bodies), why);
  assert.ok(findTakeableBus({ x: 0, z: 10, y: 0 }, [{ dwell: 0, speed: 0 }], bodies), 'before its front, where it stops for a pedestrian (4 m)');
  assert.equal(findTakeableBus(at, [{ dwell: 0, speed: 6 }], bodies), null, 'driving: it has to stop first');
  assert.equal(findTakeableBus(at, [{ dwell: 8, held: true }], bodies), null, 'the player\'s');
  assert.equal(findTakeableBus(at, [{ dwell: 8, speed: 0, diverted: true }], bodies), null, 'off the closed street');
  assert.equal(findTakeableBus({ x: 8, z: 3 }, [{ dwell: 8, speed: 0 }], bodies), null, 'too far');
  assert.equal(findTakeableBus({ ...at, y: 6 }, [{ dwell: 8, speed: 0 }], bodies), null, 'on the bridge over it');
});

test('a bus coming along can be flagged down from far enough to do it, not one standing at a stop or at another height', () => {
  for (const halfL of [6, 9.3]) {
    const bodies = [{ x: 0, z: 0, y: 0, sin: 0, cos: 1, halfW: 1.275, halfL }], find = (x, z, bus = { dwell: 0, speed: 12 }, y = 0) => findStoppableBus({ x, z, y }, [bus], bodies);
    // on the kerb ahead of it: seen in time (2.5 s and more at 45 km/h before it is there)
    assert.ok(find(3.5, halfL + 32), 'coming along');
    assert.equal(find(3.5, halfL + 60), null, 'still far away');
    assert.equal(find(3.5, halfL + 32, { dwell: 0, speed: 2 }), null, 'a slow one from nearer');
    assert.ok(find(3.5, halfL + 12, { dwell: 0, speed: 2 }));
    assert.ok(find(-4, 0), 'passing, on either side');
    assert.ok(find(3.5, -halfL - 3), 'its tail just past');
    assert.equal(find(3.5, -halfL - HAIL_REACH.behind - 2), null, 'gone');
    assert.equal(find(20, 5), null, 'in the next street');
    assert.ok(find(8, 0, { dwell: 0, speed: 0 }), 'held up at a signal, too far to get in');
    for (const bus of [{ dwell: 5, speed: 0 }, { speed: 12, held: true }, { speed: 0, parked: true }, { speed: 9, diverted: true }]) assert.equal(find(3.5, 4, bus), null);
    assert.equal(find(3.5, 2, undefined, 6), null, 'the viaduct over it');
    assert.ok(find(3.5, halfL + 30, undefined, 4.5), 'a steep street is no other height');
  }
});

test('flagged down: in as soon as it stands, let go when the player walks off, cannot, or it takes too long', () => {
  const body = { x: 0, z: 0, y: 0, sin: 0, cos: 1, halfW: 1.275, halfL: 6 }, dt = 0.05;
  const ask = { x: 3.5, z: 20 }, run = (h, player, bus, seconds, step = () => {}) => {
    for (let t = 0; t < seconds; t += dt) { step(dt); const r = hailStep(h, typeof player === 'function' ? player(t) : player, bus, body, dt); if (r !== 'wait') return [r, t]; }
    return ['wait', seconds];
  };
  // it brakes to a stand beside them
  body.z = 0;
  const bus = { hailed: true, speed: 8 };
  const [end, t] = run({ ...ask }, { ...ask, y: 0 }, bus, 20, (d) => { bus.speed = Math.max(0, bus.speed - 4 * d); body.z += bus.speed * d; });
  assert.equal(end, 'board');
  assert.ok(t > 2 && t < 3.2, `in after ${t} s: the stop and the door`);
  // held up out of reach: not yet
  body.z = -40;
  assert.equal(run({ ...ask }, { ...ask, y: 0 }, { hailed: true, speed: 0 }, 5)[0], 'wait');
  assert.deepEqual(run({ ...ask }, { ...ask, y: 0 }, { hailed: true, speed: 0 }, 60)[0], 'gone', 'not for ever');
  // walking away from it; towards it is fine
  assert.equal(run({ ...ask }, (s) => ({ x: 3.5, z: 20 + s * 2, y: 0 }), { hailed: true, speed: 5 }, 10)[0], 'gone');
  assert.equal(run({ ...ask }, (s) => ({ x: 3.5, z: 20 - s * 2, y: 0 }), { hailed: true, speed: 5 }, 10)[0], 'wait');
  // no player on foot any more, a bus no longer there
  assert.equal(hailStep({ ...ask }, null, { hailed: true, speed: 5 }, body, dt), 'gone');
  for (const b of [{ hailed: false }, { hailed: true, held: true }, { hailed: true, diverted: true }]) assert.equal(hailStep({ ...ask }, { ...ask, y: 0 }, { speed: 5, ...b }, body, dt), 'gone');
  assert.ok(HAIL.keep >= 20, 'nobody has to run after it');
});

test('during a mission vehicles are taken only where it allows it', () => {
  assert.equal(missionAllowsTakeover(null), true);
  assert.equal(missionAllowsTakeover({ phase: 'running', def: {}, index: 0 }), false);
  assert.equal(missionAllowsTakeover({ phase: 'running', def: { allowTakeover: true }, index: 0 }), true);
  assert.equal(missionAllowsTakeover({ phase: 'running', def: { objectives: [{ allowTakeover: true }] }, index: 0 }), true);
  assert.equal(missionAllowsTakeover({ phase: 'intro', def: { allowTakeover: true }, index: 0 }), false);
});

test('the taken bodies drive with their own handling: the bus slow, wide-turning', () => {
  const sedan = driveFor('car', { wheelbase: 2.76 }), bus = driveFor('bus', { wheelbase: 5.9 });
  for (const d of [sedan, bus]) for (const k of ['speed', 'reverseSpeed', 'acceleration', 'rolling', 'drag', 'coast', 'brake', 'wheelbase', 'grip', 'cornering']) assert.ok(d[k] > 0, k);
  assert.ok(bus.speed < sedan.speed && bus.acceleration < sedan.acceleration);
  // the turning circle at parking speed grows with the wheelbase (atan(L * a / v^2) capped at 0.6 rad): R = L / tan(0.6)
  assert.ok(bus.wheelbase / Math.tan(0.6) > 2 * sedan.wheelbase / Math.tan(0.6));
  assert.equal(trafficLabel({ bodyType: 'suv' }), 'SUV');
  assert.equal(trafficLabel({ bodyType: 'sedan', isPolice: true }), 'patrol car');
});

test('the pedestrian gets out beside a taken bus, not inside it', () => {
  const spots = exitSpots('car', 0, 0, 0, { halfW: 1.28, halfL: 6, door: 4.6 });
  assert.ok(Math.abs(spots[0].x) > 1.28 + 0.5, 'beside its flank');
  assert.ok(Math.abs(spots[0].z - 4.6) < 1e-9, 'by the front door');
});

// --- The articulated bus's joint ---------------------------------------------------------------------------------------
test('the cars are cut cleanly at the plane: nothing beyond it, the crossing triangles clipped', () => {
  // one triangle across z = 0, one wholly behind it
  const position = new Float32Array([0, 0, -1, 1, 0, 1, 0, 1, 1, 0, 0, -3, 1, 0, -2, 0, 1, -2]);
  const normal = new Float32Array(18).fill(0).map((_, i) => (i % 3 === 0 ? 1 : 0));
  const part = new Float32Array(6);
  const front = clipTriangles(position, normal, part, 0, 1);
  const zs = []; for (let i = 2; i < front.position.length; i += 3) zs.push(front.position[i]);
  assert.ok(zs.every((z) => z >= 0), 'all on the front side');
  assert.ok(zs.filter((z) => z === 0).length >= 2, 'the cut edge lies on the plane');
  const rear = clipTriangles(position, normal, part, 0, -1);
  const rz = []; for (let i = 2; i < rear.position.length; i += 3) rz.push(rear.position[i]);
  assert.ok(rz.every((z) => z <= 0));
  assert.equal(rear.position.length / 9, 2, 'the whole triangle behind and the clipped corner');
});

test('the bellows close the gap between the end walls, straight and in a bend, and fold inside, stretch outside', () => {
  const profile = roundedRectProfile(1.2, 0.35, 3.0, 0.26, 0.05, 4);
  const n = profile.length, rings = bellowsRingCount(), gap = 0.9;
  assert.equal(bellowsIndex(rings, n).length, (rings - 1) * n * 6);
  for (const bend of [0, 0.35, -MAX_BEND]) {
    const p = bellowsPositions(bend, gap, profile);
    // the first ring on the front car's end wall (z = gap/2), the last on the rear car's (turned by `bend`)
    for (let k = 0; k < n; k++) {
      assert.ok(Math.abs(p[k * 3 + 2] - gap / 2) < 1e-5);
      assert.ok(Math.abs(p[k * 3] - profile[k][0]) < 1e-5);
      const o = ((rings - 1) * n + k) * 3, [x] = profile[k];
      // on the rear wall: local (x, -gap/2) turned by bend
      const ex = x * Math.cos(bend) - gap / 2 * Math.sin(bend), ez = -x * Math.sin(bend) - gap / 2 * Math.cos(bend);
      assert.ok(Math.abs(p[o] - ex) < 1e-5 && Math.abs(p[o + 2] - ez) < 1e-5, `rear ring at bend ${bend}`);
    }
  }
  // bent (the rear car turned positive): one side folds up, the other stretches, against the straight bellows
  const k = profile.findIndex(([x]) => x > 1.19), kk = profile.findIndex(([x, y]) => Math.abs(x + profile[k][0]) < 1e-6 && Math.abs(y - profile[k][1]) < 1e-6);
  const span = (pos, k0) => { let L = 0; for (let r = 1; r < rings; r++) { const a = ((r - 1) * n + k0) * 3, b = (r * n + k0) * 3; L += Math.hypot(pos[b] - pos[a], pos[b + 2] - pos[a + 2]); } return L; };
  const straight = bellowsPositions(0, gap, profile), bent = bellowsPositions(0.4, gap, profile);
  assert.ok(Math.abs(span(straight, k) - span(straight, kk)) < 1e-4);
  const [inner, outer] = [span(bent, k), span(bent, kk)].sort((a, b) => a - b);
  assert.ok(inner < span(straight, k) && outer > span(straight, k), 'one side folded up, the other stretched');
});

test('the rear car follows its hinge: it straightens out driving on, never bends beyond MAX_BEND', () => {
  let rear = 0;
  // the front car turned to 0.5 rad, driving on at 5 m/s: the rear car comes round
  for (let i = 0; i < 400; i++) rear = trailerYaw(rear, 0.5, 5, 0.02, 5);
  assert.ok(Math.abs(rear - 0.5) < 0.01);
  // a sharp turn at once: held at MAX_BEND
  assert.ok(Math.abs(trailerYaw(0, 1.5, 0, 0.02, 5) - (1.5 - MAX_BEND)) < 1e-9);
  // along a route: the axle on the route `arm` m from the hinge (a straight route: exactly arm behind)
  const line = (s) => ({ x: s, z: 0 });
  const s = solveTrailerAxle(line, 100, { x: 100, z: 0 }, 5);
  assert.ok(Math.abs(s - 95) < 1e-3);
  // a circle of radius 20: the chord from the hinge is arm long
  const R = 20, circle = (q) => ({ x: R * Math.sin(q / R), z: R - R * Math.cos(q / R) });
  const h = circle(50), q = solveTrailerAxle(circle, 50, h, 5), a = circle(q);
  assert.ok(Math.abs(Math.hypot(a.x - h.x, a.z - h.z) - 5) < 1e-3);
});

// --- The cars of the car parks (js/parking.js) --------------------------------------------------------------------------
// A parked car as js/parking.js has it: heading east, 4.6 m long
const parkedCar = (over = {}) => {
  const x = over.x ?? 0, z = over.z ?? 0;
  return { key: bayKey(x, z), kind: 'sedan', x, y: 0, z, heading: Math.PI / 2, half: 2.3, halfWidth: 0.95, paint: [0.1, 0.2, 0.3], ...over };
};

test('a parked car is found from beside it, by its outline, at its height, and the nearest of several', () => {
  const lots = createLotRegistry(), c = parkedCar(), other = parkedCar({ x: 0, z: -6 });
  lots.add(c); lots.add(other);
  assert.equal(lots.size, 2);
  assert.equal(lots.find({ x: 0, z: 0.95 + 2, y: 0 })?.car, c);
  assert.ok(Math.abs(lots.find({ x: 0, z: 0.95 + 2 }).distance - 2) < 1e-9);
  assert.equal(lots.find({ x: 0, z: 0.95 + TAKE_RADIUS.car + 0.5 }), null, 'out of reach');
  assert.equal(lots.find({ x: 2.3 + 2.5, z: 0 })?.car, c, 'off its nose: the outline counts, not the centre');
  assert.equal(lots.find({ x: 0, z: 2, y: 6 }), null, 'a street above');
  assert.equal(lots.find({ x: 0, z: -2.5 })?.car, c, 'the nearer one');
  assert.equal(lots.find({ x: 0, z: -3.6 })?.car, other);
});

test('the lookup sees across the cells of its grid', () => {
  // the car's centre in one 16 m cell, the player in the next, on either side of a border and across the origin
  for (const [cx, px] of [[15.5, 19], [-0.5, 2.5], [0.5, -2.5], [16.5, 13]]) {
    const lots = createLotRegistry({ cell: 16 }), c = parkedCar({ x: cx, z: 0, heading: 0, half: 2.3, halfWidth: 0.95 });
    lots.add(c);
    assert.equal(lots.find({ x: px, z: 0 })?.car, c, `car at ${cx}, player at ${px}`);
  }
});

test('a taken bay stays empty when its cell is torn down and built anew, until it is given back', () => {
  const lots = createLotRegistry(), c = parkedCar();
  lots.add(c);
  lots.take(c.key);
  assert.equal(lots.find({ x: 0, z: 2 }), null, 'no prompt for the car in use');
  lots.remove(c);
  assert.equal(lots.get(c.key), null);
  assert.equal(lots.size, 0);
  assert.ok(lots.isTaken(c.key), 'the bay outlives the cell');
  const rebuilt = parkedCar();
  assert.equal(rebuilt.key, c.key, 'the same bay gets the same key');
  lots.add(rebuilt);
  assert.equal(lots.get(c.key), rebuilt);
  assert.equal(lots.find({ x: 0, z: 2 }), null);
  lots.give(c.key);
  assert.equal(lots.find({ x: 0, z: 2 })?.car, rebuilt);
  // the old cell going after the new one came does not take the new car with it
  lots.remove(c);
  assert.equal(lots.get(rebuilt.key), rebuilt);
});

test('a parked car borrows a plain car of its kind from the pool: an idle one, else the farthest', () => {
  const idle = car({ edge: null, x: 5, z: 0 }), near = car({ x: 10, z: 0 }), far = car({ x: 900, z: 0 });
  assert.equal(pickPoolCar([near, far, idle], 'sedan', 0, 0), idle);
  assert.equal(pickPoolCar([near, far], 'sedan', 0, 0), far);
  assert.equal(pickPoolCar([near, far], 'suv', 0, 0), null);
  for (const o of [{ isPolice: true }, { isTaxi: true }, { held: true }, { parked: true }, { bus: true }, { bike: true }]) {
    assert.equal(pickPoolCar([car(o)], 'sedan', 0, 0), null, JSON.stringify(o));
  }
});

test('the borrowed car wears the parked car\'s paint, and gets its own back with its bay handed over', () => {
  const own = [0.9, 0.9, 0.9], v = car({ paint: own, conn: {} });
  borrowVehicle(v, { key: '1,2', paint: [0.1, 0.2, 0.3] });
  assert.ok(v.held && !v.edge && !inService(v), 'held like a taken car');
  assert.deepEqual(v.paint, [0.1, 0.2, 0.3]);
  // it stands and is found again like any car left by the player, still knowing its bay
  parkVehicle(v, { x: 10, z: 0, yaw: 0 });
  assert.equal(findTakeableCar({ x: 10 + 0.9 + 1, z: 0 }, [v], { parked: true, maxSpeed: Infinity }).car, v);
  holdVehicle(v);
  parkVehicle(v, { x: 10, z: 0, yaw: 0 });
  assert.equal(v.lotBay, '1,2');
  assert.equal(endBorrow(v), '1,2');
  assert.equal(v.paint, own);
  assert.equal(endBorrow(v), null, 'once');
  assert.equal(endBorrow(car()), null, 'a plain traffic car has no bay');
});

test('a bay gets its car back with the player away and nothing standing in it', () => {
  const bay = { x: 0, z: 0 };
  assert.ok(bayIsClear(bay, { x: BAY_RETURN_DISTANCE + 1, z: 0 }));
  assert.ok(!bayIsClear(bay, { x: 5, z: 0 }), 'not under the player\'s nose');
  const away = { x: 500, z: 0 };
  assert.ok(!bayIsClear(bay, away, [{ position: { x: 1, z: 1 } }]), 'a stand-in or left car in the bay');
  assert.ok(!bayIsClear(bay, away, [{ x: 1, z: 1 }]));
  assert.ok(bayIsClear(bay, away, [{ position: { x: 9, z: 1 } }]), 'in the next bay but two');
});

