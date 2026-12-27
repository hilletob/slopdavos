import assert from 'node:assert/strict';
import test from 'node:test';
import { HURRY, LAPSE, hurry, lapsePace, stepPace } from '../js/rhb-pace.js';
import { trainHolds } from '../js/level-crossings.js';

const V = 22.2;
/** A leg of `len` m, braked at `brake` m/s²: the seconds it takes, the pace where the braking begins and at the stop */
function leg(len, { on, driving = false, brake = 0.7 }) {
  let s = 0, v = 0, pace = 1, t = 0, atBrake = null;
  for (; s < len - 0.5 && t < 2000; t += 1 / 60) {
    pace = stepPace(pace, lapsePace({ on, speed: v, left: len - s, driving }), 1 / 60);
    const dt = pace / 60, most = Math.sqrt(2 * brake * Math.max(0, len - s));
    if (most < V && atBrake === null) atBrake = pace;
    v = Math.min(most, V, v + 0.55 * dt);
    s += Math.max(v, 0.3) * dt;
  }
  return { t, atBrake, pace };
}

test('the time lapse shortens a leg to a third and less, and is over before the stop', () => {
  const plain = leg(3635, { on: false }), fast = leg(3635, { on: true }), drive = leg(3635, { on: true, driving: true });
  assert.ok(fast.t < plain.t / 3, `${fast.t.toFixed(0)} s instead of ${plain.t.toFixed(0)} s`);
  assert.ok(drive.t < plain.t / 2.5);
  assert.equal(fast.pace, 1);
  assert.equal(drive.atBrake, 1, 'the driver brakes at the usual pace');
});

test('it only runs under way, never over its most, and is off when it is off', () => {
  assert.equal(lapsePace({ on: true, speed: 0, left: 5000 }), 1);
  assert.equal(lapsePace({ on: false, speed: V, left: 5000 }), 1);
  assert.equal(lapsePace({ on: true, speed: V, left: Infinity }), LAPSE.most);
  assert.equal(lapsePace({ on: true, speed: V, left: 50 }), 1);
});

test('a level crossing shuts earlier for a train in the time lapse', () => {
  const c = { south: 2000 }, t = { off: 0, dir: 'south', s: 1000, speed: V, block: 1, dwell: 0, nextStop: 5000 };
  assert.equal(trainHolds(c, t), false);
  assert.equal(trainHolds(c, { ...t, pace: LAPSE.most }), true);
});

test('the train the driver waits for hurries out of sight only', () => {
  assert.equal(hurry(1000, HURRY.sight + 1), HURRY.most);
  assert.equal(hurry(1000, HURRY.sight - 1), 1, 'in sight it runs as ever');
  assert.equal(hurry(HURRY.reach + 1, 5000), 1, 'the driver is still far from the loop');
});
