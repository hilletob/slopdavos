// The forces on the open world's vehicles (js/vehicle-dynamics.js): the slope, the ground, the engine
import assert from 'node:assert/strict';
import test from 'node:test';
import { stepSpeed, groundOf, gripFor, crossPull, DRY_ROAD } from '../js/vehicle-dynamics.js';
import { DYNAMICS, TRAFFIC_MASS, dynamicsKind } from '../js/vehicle-specs.js';

const T3 = { speed: 36, reverseSpeed: 10.5, brake: 9, coast: 0.6, grip: 9.5 };
const LORRY = { speed: 24, reverseSpeed: 5, brake: 7, coast: 0.6, grip: 7.5 };
const CAR = { speed: 41, reverseSpeed: 10, brake: 10, coast: 0.6, grip: 10.5 };
const t3 = { drive: T3, dyn: DYNAMICS.t3, mass: TRAFFIC_MASS.t3 };
const lorry = { drive: LORRY, dyn: DYNAMICS.truck, mass: TRAFFIC_MASS.truck };
const suv = { drive: CAR, dyn: DYNAMICS.suv, mass: TRAFFIC_MASS.suv };
const run = (of, { v = 0, throttle = 1, seconds = 60, hz = 120, ...more } = {}) => {
  for (let i = 0; i < seconds * hz; i++) v = stepSpeed(v, throttle, 1 / hz, { ...of, ...more });
  return v;
};
const stopping = (of, v, more = {}) => {
  let d = 0;
  for (let i = 0; i < 120 * 60 && v > 0; i++) { v = stepSpeed(v, -1, 1 / 120, { ...of, ...more }); if (v > 0) d += v / 120; }
  return d;
};
const snowRoad = groundOf('road', { winter: true });

test('a climb costs the T3 its speed, and leaves it drivable', () => {
  const [flat, ten, twenty] = [0, 0.1, 0.2].map((grade) => run(t3, { grade }) * 3.6);
  assert.ok(flat > 115 && flat <= 130, `flat ${flat}`);
  assert.ok(ten > 55 && ten < 95, `10 % ${ten}`);
  assert.ok(twenty > 28 && twenty < 60, `20 % ${twenty}`);
  assert.ok(run(t3, { grade: 0.2, ground: snowRoad }) > 2, '20 % in the snow');
});
test('every body climbs a road of 28 % at a walking pace, in winter and loaded too', () => {
  for (const [kind, dyn] of Object.entries(DYNAMICS)) {
    const mass = dyn.mass || TRAFFIC_MASS[kind] || { police: 1600, bus: 19600, plough: 14000, quad: 340, pv5: 2200 }[kind];
    assert.ok(run({ drive: LORRY, dyn, mass }, { grade: 0.28, ground: snowRoad }) > 1.2, kind);
  }
});
test('the vehicles differ: the four-wheel drive climbs better than the T3, the lorry worst', () => {
  const at = (of) => run(of, { grade: 0.15 });
  assert.ok(at(suv) > at(t3) * 1.4);
  assert.ok(at(lorry) < at(t3));
});
test('downhill it is faster and the brakes take longer', () => {
  assert.ok(run(t3, { grade: -0.1, seconds: 8 }) > run(t3, { seconds: 8 }) + 2);
  assert.ok(stopping(t3, 14, { grade: -0.15 }) > stopping(t3, 14) * 1.15);
  assert.ok(stopping(t3, 14, { ground: snowRoad }) > stopping(t3, 14) * 1.4);
  assert.ok(stopping(lorry, 14) > stopping(t3, 14) * 1.15);
});
test('without the pedal it stands on a road, and rolls out to a stand without swinging back', () => {
  for (const grade of [-0.28, -0.1, 0.1, 0.28]) assert.equal(run(t3, { grade, throttle: 0, seconds: 5, ground: snowRoad }), 0);
  assert.equal(run(t3, { v: 8, grade: 0.15, throttle: 0, seconds: 30 }), 0);
});
test('rolling back slowly on a climb it is caught, faster it coasts on; forwards it rolls down as it likes', () => {
  assert.equal(run(lorry, { v: -1.5, throttle: 0, grade: 0.11, seconds: 2 }), 0);
  assert.equal(run(t3, { v: -1.5, throttle: 0, grade: 0.2, ground: snowRoad, seconds: 2 }), 0);
  assert.ok(run(t3, { v: -4, throttle: 0, grade: 0.11, seconds: 2 }) < -4);
  assert.ok(run(t3, { v: 1.5, throttle: 0, grade: -0.11, seconds: 2 }) > 1.5);
  assert.ok(run(t3, { v: -1, throttle: -1, grade: 0.11, seconds: 3 }) < -4, 'reversing on purpose');
});

test('off the road what is too steep for the tyres takes it back down', () => {
  const snow = groundOf('grass', { winter: true });
  assert.ok(run(t3, { grade: 0.6, ground: snow, throttle: 0, seconds: 3 }) < -1);
  assert.ok(run(t3, { grade: 0.6, ground: snow, seconds: 3 }) < -0.5);
  const quad = { drive: LORRY, dyn: DYNAMICS.quad, mass: 420 };
  assert.ok(run(quad, { grade: 0.35, ground: groundOf('grass') }) > 3, 'the quad gets up a meadow');
});
test('the same at 30, 60 and 120 steps a second', () => {
  for (const grade of [0, 0.12, -0.08]) {
    const [a, b, c] = [30, 60, 120].map((hz) => run(t3, { grade, seconds: 6, hz }));
    assert.ok(Math.abs(a - c) < 0.25 && Math.abs(b - c) < 0.15, `${grade}: ${a} ${b} ${c}`);
  }
});
test('a wreck has no engine, damage takes power and brakes', () => {
  assert.equal(run(t3, { damage: { power: 0, brake: 1, dead: true }, seconds: 5 }), 0);
  assert.equal(run(t3, { v: 15, damage: { power: 0, brake: 1, dead: true } }), 0);
  assert.ok(run(t3, { grade: 0.1, damage: { power: 0.6, brake: 1 } }) < run(t3, { grade: 0.1 }) * 0.8);
  assert.ok(stopping(t3, 14, { damage: { power: 1, brake: 0.7 } }) > stopping(t3, 14) * 1.2);
});
test('grounds: wet and snow hold less, a cross slope draws down it', () => {
  const mu = (s, o) => groundOf(s, o).mu;
  assert.ok(mu('road') > mu('road', { wet: 1 }) && mu('road', { wet: 1 }) > mu('road', { winter: true }));
  assert.ok(mu('gravel') > mu('grass') && mu('gravel', { winter: true }) > mu('grass', { winter: true }));
  assert.equal(gripFor(9.5, DYNAMICS.t3, DRY_ROAD, 1), 9.5);
  assert.ok(crossPull(0.1, 10, 9) < 0 && crossPull(-0.1, 10, 9) > 0);
  assert.equal(crossPull(0.1, 0, 9), 0);
  assert.ok(crossPull(0.8, 0, 3) < -3);
});
test('kinds: every PV5 is one, an unknown body a saloon', () => {
  assert.equal(dynamicsKind('pv5-cargo'), 'pv5');
  assert.equal(dynamicsKind('t3'), 't3');
  assert.equal(dynamicsKind(undefined), 'sedan');
});
