import assert from 'node:assert/strict';
import test from 'node:test';
import { aside, gone, passing } from '../js/step-aside.js';

const car = (v, o = {}) => ({ x: 0, z: 0, vx: 0, vz: v, halfW: 0.95, halfL: 2.3, ...o });
/** m between a car driving on along +z and somebody at (x, z) sideways, as it passes */
const side = (p) => Math.abs(p.x) - 0.95;

test('a quick car: they leap clear of it, to the nearer side', () => {
  for (const v of [5, 12, 25]) for (const x of [-0.9, -0.2, 0.3, 1.2]) {
    const z = 2.7 + v * 0.8, p = aside(car(v), x, z);
    assert.ok(p?.leap, `${v} m/s, ${x} m off`);
    assert.ok(side(p) > 1, `${side(p)} m beside it`); assert.equal(Math.sign(p.x), Math.sign(x));
  }
});
test('early enough for the half second in the air, not from far off', () => {
  assert.equal(aside(car(15), 0.2, 70), null);
  assert.equal(aside(car(15), 0.2, 30)?.leap, false); // (a few quick steps while there is time)
  assert.ok(passing(car(15), 0.2, 2.7 + 15 * 0.8).t > 0.5);
});
test('beside its way, behind it or before a car that stands nobody moves', () => {
  assert.equal(aside(car(12), 4, 9), null); assert.equal(aside(car(12), 0, -6), null); assert.equal(aside(car(0), 0.4, 3), null);
});
test('a slow car: they step back', () => {
  const p = aside(car(1.5), 0.5, 4);
  assert.equal(p.leap, false); assert.ok(side(p) > 0.8);
});
test('a wall on the near side: the other one; walls on both: as far as there is room', () => {
  const p = aside(car(10), 0.4, 9, (x) => x > 0.9);
  assert.ok(p.leap && p.x < -1.9);
  const q = aside(car(10), 0.4, 9, (x) => Math.abs(x) > 1.6);
  assert.ok(q.x > 1 && q.x <= 1.6);
  assert.equal(aside(car(10), 0.4, 9, () => true), null);
});
test('they come back once it has gone past or stands away from there', () => {
  assert.equal(gone(car(8), 0, 12), false); assert.equal(gone(car(0), 0, 2), false);
  assert.equal(gone(car(8), 0, -7), true); assert.equal(gone(car(0), 0, 9), true);
});
