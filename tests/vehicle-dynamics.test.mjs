// The forces on the open world's vehicles (js/vehicle-dynamics.js): the slope, the ground, the engine
import assert from 'node:assert/strict';
import test from 'node:test';
import { stepSpeed, groundOf, gripFor, crossPull, DRY_ROAD, takeOff, HOP, stepTip, tipHeight, TIP, tipKickOf, blowOver, digIn, swayed, rightTip, lyingPose } from '../js/vehicle-dynamics.js';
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
    const mass = dyn.mass || TRAFFIC_MASS[kind] || { police: 1600, bus: 19600, plough: 14000, quad: 340, pv5: 2200, hgv: 18000, ambulance: 3800, blower: 4800, mower: 380, resurfacer: 3400 }[kind];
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

test('over a crest a fast vehicle leaves the ground a little, on the flat, on an even slope and slowly it does not', () => {
  const at = (v, before, after) => takeOff(v, -before * v * HOP.look, 0, after * v * HOP.look);
  assert.equal(at(20, 0, 0), null);
  assert.equal(at(20, 0.12, 0.12), null, 'an even climb');
  assert.equal(at(20, -0.15, -0.15), null, 'an even descent');
  assert.equal(at(20, 0.02, -0.02), null, 'a slight crest');
  assert.equal(at(20, -0.1, 0.1), null, 'a dip');
  assert.equal(at(6, 0.3, -0.3), null, 'too slow');
  const v = at(20, 0.08, -0.08);
  assert.ok(v > 0.5 && v <= HOP.maxRise, `${v}`);
  // (never more than maxRise over the way the ground goes on)
  assert.ok(at(36, 0.3, -0.3) - -0.3 * 36 <= HOP.maxRise + 1e-9);
});
test('soft ground (the quad\'s mud) holds a vehicle back, and it still gets out', () => {
  const quad = { drive: LORRY, dyn: DYNAMICS.quad, mass: 340 };
  const mud = { ...quad, drive: { ...LORRY, sink: 1.4, drag: 0.02 } };
  assert.ok(run(mud) < run(quad) - 2);
  assert.ok(run(mud) > 3);
});

const tipping = (kind, wheelbase, halfW, pull, { bank = 0, seconds = 4, kick = 0, until = seconds } = {}) => {
  const tip = { a: 0, v: kick, down: 0, t: 0 }; let max = 0, over = false;
  for (let i = 0; i < seconds * 120; i++) {
    if (stepTip(tip, 1 / 120, i < until * 120 ? pull : 0, bank, halfW * 0.9, tipHeight(DYNAMICS[kind], wheelbase), true) === 'over') over = true;
    max = Math.max(max, Math.abs(tip.a));
  }
  return { tip, max, over };
};
test('tipping: not in an ordinary bend, over with too much; the low car holds longer than the van', () => {
  assert.equal(tipping('t3', 2.46, 0.93, 7).max, 0);
  assert.equal(tipping('t3', 2.46, 0.93, 9.4, { bank: 0.12 }).over, true, 'at the limit, the road falling away outwards');
  assert.equal(tipping('sport', 2.6, 0.95, 9.4, { bank: 0.12 }).max, 0);
  assert.equal(tipping('t3', 2.46, 0.93, 0, { bank: 0.7 }).max, 0, 'standing across a steep slope');
  assert.equal(tipping('t3', 2.46, 0.93, 9.4, { bank: -0.12 }).max, 0, 'a banked bend');
  assert.equal(tipping('quad', 1.3, 0.55, 7.6).max, 0);
});
test('tipping: on two wheels it comes back once the steering lets go, a hard blow throws it over', () => {
  const two = tipping('t3', 2.46, 0.93, 9.5, { bank: 0.12, until: 0.8 });
  assert.ok(two.max > 0.02 && !two.over && two.tip.a === 0, `${two.max}`);
  assert.ok(!tipping('t3', 2.46, 0.93, 0, { kick: 1.2 }).over);
  assert.ok(tipping('t3', 2.46, 0.93, 0, { kick: 2.6 }).over);
});
test('on its side a quad lies a moment and stands up again', () => {
  const tip = { a: 0, v: 3, down: 0, t: 0 }, said = [];
  for (let i = 0; i < 6 * 120; i++) { const s = stepTip(tip, 1 / 120, 0, 0, 0.84, 0.74, true); if (s) said.push(s); }
  assert.deepEqual(said, ['over', 'up']);
  assert.equal(tip.a, 0);
  assert.ok(TIP.side > 1.4);
});

test('on its side a car stays there until the tow truck puts it back up', () => {
  const tip = { a: 0, v: 3, down: 0, t: 0, stays: true }, said = [], run = (n) => { for (let i = 0; i < n * 120; i++) { const s = stepTip(tip, 1 / 120, 0, 0, 0.84, 0.74, true); if (s) said.push(s); } };
  run(60);
  assert.deepEqual(said, ['over']);
  assert.equal(Math.abs(tip.a), TIP.side);
  assert.equal(rightTip(tip), true);
  run(2);
  assert.deepEqual(said, ['over', 'up']);
  assert.ok(tip.a === 0 && !tip.down && !tip.rising);
  assert.equal(rightTip(tip), false, 'it stands');
});
test('a car on its side fills the box beside where it stood, on the side it fell to', () => {
  // heading 0 looks along +z, its left is +x: fallen onto the right (down 1) it lies towards -x, as wide as it was high
  const right = lyingPose(1, 0.9, 1.5, 0), left = lyingPose(-1, 0.9, 1.5, 0);
  assert.ok(right.box.dx < -1.2 && right.box.dx > -1.9, `${right.box.dx}`);
  assert.ok(Math.abs(right.box.dx + left.box.dx) < 1e-9);
  assert.equal(right.box.halfW, 0.75);
  assert.equal(right.box.top, 1.8);
  assert.ok(right.dy > 0.8);
});

test('tipping: sliding sideways the wheels dig into a meadow, not into a road or ice, less into snow', () => {
  const on = (surface, how) => digIn(10, groundOf(surface, how));
  assert.equal(on('road'), 0);
  assert.equal(on('ice'), 0);
  assert.equal(digIn(3, groundOf('grass')), 0, 'a slow slide');
  assert.ok(on('grass') > 12 && on('gravel') < on('grass') && on('grass', { winter: true }) < on('grass'));
  assert.equal(digIn(-10, groundOf('grass')), on('grass'), 'to either side');
});
test('tipping: the steering thrown over swings the body on top of the pull, a steady bend does not', () => {
  const tip = {};
  let steady = 0;
  for (let i = 0; i < 120; i++) steady = swayed(tip, 8, 1 / 120, 0.84, 0.74);
  assert.equal(steady, 8);
  assert.ok(swayed(tip, -8, 1 / 120, 0.84, 0.74) < -12);
  for (let i = 0; i < 240; i++) steady = swayed(tip, -8, 1 / 120, 0.84, 0.74);
  assert.equal(steady, -8, 'over once it leans the other way');
});
test('tipping: a hard blow in the flank throws the van over, away from the blow; a bump does not, nor one from behind', () => {
  const van = { x: 0, z: 0, sin: 0, cos: 1, halfW: 0.93 }, kick = tipKickOf(tipHeight(DYNAMICS.t3, 2.46));
  // (struck on its right side, pushed to the left: +x)
  const flank = (dv) => blowOver(van, { x: -0.93, z: 0, nx: 1, nz: 0 }, dv);
  assert.ok(flank(10) < 0, 'its right side comes up');
  assert.ok(tipping('t3', 2.46, 0.93, 0, { kick: Math.abs(flank(10)) * kick }).over);
  assert.ok(!tipping('t3', 2.46, 0.93, 0, { kick: Math.abs(flank(5)) * kick }).over);
  assert.equal(Math.abs(blowOver(van, { x: 0.5, z: -2.3, nx: 0, nz: 1 }, 12)), 0, 'from behind');
  assert.equal(Math.abs(blowOver(van, { x: 0, z: 2.3, nx: 0, nz: -1 }, 12)), 0, 'square on');
  assert.ok(blowOver(van, { x: 0.8, z: 2.3, nx: 0, nz: -1 }, 12) > 4, 'the left front corner: the left side climbs up');
  assert.ok(tipKickOf(0.45) < kick, 'a low car less');
});
