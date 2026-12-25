// The pedestrians' leap out of a car's way (js/pedestrian-system.js leapAside)
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = readFileSync(join(__dirname, '../js/pedestrian-system.js'), 'utf8');
function setup({ solidAt = null, y = -46, speed = 12 } = {}) {
  const player = { x: 0, z: 0, vx: 0, vz: speed, halfW: 0.9, halfL: 2.3, entity: { position: { y } } };
  const context = { player, clock: 10, pedRange: 30, PEDESTRIAN_DIVE_DURATION: 2.5, LEAP_TIME: 0.95, LEAP_MAX: 3.6, solidAt, onLeap: null, endConversation() {} };
  context.otherLevel = (p) => vm.runInNewContext(source.match(/const otherLevel = (.*);\n/)[1], context)(p);
  return vm.runInNewContext(`(${source.match(/ {2}function leapAside\([^]*?\n {2}\}/)[0].trim()})`, context);
}
const person = (x, z, more) => ({ x, z, ux: 1, uz: 0, dir: 1, t: 5, v: 0, dodge: 0, dodgeTarget: 0, diveStart: -Infinity, surfaceY: -46, restTime: 0, socialTime: 0, ...more });

test('in the way of a car, low down in the valley too: they leap clear of it, to the nearer side', () => {
  for (const x of [0.3, -0.3]) {
    const p = person(x, 10);
    assert.equal(setup()(p), true);
    assert.equal(p.diveStart, 10);
    const end = x + p.leap.x1;
    assert.ok(Math.sign(end) === Math.sign(x) && Math.abs(end) >= 0.9 + 1, `${end}`);
    assert.ok(Math.abs(p.leap.z1) < 1e-9, 'across its way');
  }
});

test('a wall on the nearer side: they take the other one; walls on both: they stay to their walking', () => {
  const p = person(0.3, 10);
  assert.equal(setup({ solidAt: (x) => x > 1 })(p), true);
  assert.ok(p.leap.x1 < 0);
  assert.equal(setup({ solidAt: () => true })(person(0.3, 10)), false);
});

test('nobody leaps from a car that misses them, is far off, crawls, has passed or drives in the tunnel below', () => {
  assert.equal(setup()(person(2.5, 10)), false);
  assert.equal(setup()(person(0, 25)), false);
  assert.equal(setup({ speed: 2 })(person(0, 4)), false);
  assert.equal(setup()(person(0, -5)), false);
  assert.equal(setup({ y: -60 })(person(0, 10)), false);
  assert.equal(setup()(person(0, 10, { diveStart: 9 })), false, 'already on the ground');
});
