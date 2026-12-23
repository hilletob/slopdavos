import test from 'node:test';
import assert from 'node:assert/strict';
import { startFall, stepFall, LIE } from '../js/bike-fall.js';

const bike = { x: 10, z: 5, yaw: 0 };
function run(f, dt, at = bike) {
  let t = 0, most = 0, far = 0;
  while (stepFall(f, at, dt) && t < 60) { t += dt; most = Math.max(most, Math.abs(f.bank)); far = Math.max(far, Math.hypot(f.x - at.x, f.z - at.z)); }
  return { t, most, far };
}

test('a touch does not throw the rider, a blow does', () => {
  assert.equal(startFall(bike, 1, 0, 1), null);
  assert.ok(startFall(bike, 1, 0, 6));
});

test('the bike falls the way it is pushed', () => {
  const left = startFall(bike, 1, 0, 6), right = startFall(bike, -1, 0, 6); // (heading 0: the left is +x)
  for (let i = 0; i < 60; i++) { stepFall(left, bike, 1 / 60); stepFall(right, bike, 1 / 60); }
  assert.ok(Math.abs(left.bank + LIE) < 1e-9 && Math.abs(right.bank - LIE) < 1e-9); // (a roll of -: the top goes to +x)
  assert.ok(left.x > 11 && right.x < 9);
});

test('the rider lies clear of the bike, gets up and rides on, whatever the frame rate', () => {
  const at = [30, 60, 120].map((hz) => run(startFall(bike, 0, 1, 12), 1 / hz));
  for (const r of at) {
    assert.ok(r.t > 4 && r.t < 10, `${r.t} s`);
    assert.ok(r.far > 1.5 && r.far <= 2.4 + 1e-9);
    assert.ok(Math.abs(r.most - LIE) < 1e-9);
  }
  assert.ok(Math.abs(at[0].t - at[2].t) < 0.15);
});

test('a harder blow keeps the rider down for longer', () => {
  assert.ok(run(startFall(bike, 0, 1, 14), 1 / 60).t > run(startFall(bike, 0, 1, 3), 1 / 60).t + 1);
});

test('the bike pushed away while the rider is up: they walk after it', () => {
  const f = startFall(bike, 0, 1, 5), moved = { x: 16, z: 5, yaw: 1 };
  const r = run(f, 1 / 60, moved);
  assert.ok(r.t < 20 && Math.hypot(f.x - moved.x, f.z - moved.z) < 0.6);
});
