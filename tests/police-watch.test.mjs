import assert from 'node:assert/strict';
import test from 'node:test';
import { WATCH, createWatch, witness } from '../js/police-watch.js';

const car = (x, z, yaw) => ({ x, z, yaw });

test('a patrol car sees what lies before it, and all round close by; not through a house', () => {
  assert.ok(witness([car(0, 0, 0)], { x: 5, z: 60 }));
  assert.equal(witness([car(0, 0, 0)], { x: 5, z: -60 }), null);
  assert.ok(witness([car(0, 0, 0)], { x: 5, z: -15 }));
  assert.equal(witness([car(0, 0, 0)], { x: 0, z: WATCH.sight + 5 }), null);
  assert.equal(witness([car(0, 0, 0)], { x: 5, z: 40 }, () => false), null);
});
test('the nearest one comes', () => assert.equal(witness([car(0, 0, 0), car(0, 30, 0)], { x: 0, z: 50 }).z, 30));
test('something seen a moment later still counts, much later it does not', () => {
  for (const [wait, seen] of [[1, true], [2.5, false]]) {
    const w = createWatch(); w.note('people', 0, 0);
    let got = null;
    for (let t = 0; t < 4 && !got; t += 1 / 60) got = w.step(1 / 60, () => (t > wait ? [car(0, -20, 0)] : []), () => true);
    assert.equal(!!got, seen);
    if (got) assert.equal(got.cause, 'people');
  }
});
test('a touch in the queue, or being run into while standing, is nobody\'s danger', () => {
  const w = createWatch();
  assert.equal(w.note('car', 0, 0, { blow: 1, own: 9 }), false); assert.equal(w.note('car', 0, 0, { blow: 8, own: 0.3 }), false);
  assert.equal(w.step(0.1, () => [car(0, -9, 0)], () => true), null);
  assert.equal(w.note('car', 0, 0, { blow: 5, own: 9 }), true);
});
