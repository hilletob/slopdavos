import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { TBAR_BOX, TBAR_REST, TBAR_STEM } from '../js/lift-chairs.js';
import { APART, LEAD, SEAT_Y, atRest, barMatrices, towLine, towParty, towRide } from '../js/lift-tows.js';
import { groundHeight } from '../js/terrain.js';

// tests/lift-tows.test.mjs — the T-bars at work (js/lift-tows.js): the bar and its cord, who waits, who is pulled, who gets off

const X = -2255, Z = -3220, at = (s, out = {}) => Object.assign(out, { x: X, z: Z - s, y: groundHeight(X, Z - s) + 6.5, dx: 0, dy: 0, dz: -1 }); // (a line up the Hauptertäli's valley, the rope 6.5 m over the snow)
const line = towLine({ kind: 't-bar' }, { up: 400, len: 820, spacing: 20, at });
/** A hanger `u` m along the loop: its bar and its riders */
const ride = (u, riders = 2) => { const en = { number: 3, riders }, people = []; towRide(line, en, u, (x, y, z, yaw, pitch, side) => people.push({ x, y, z, yaw, pitch, side })); return { bar: en.bar, people }; };

test('the cord runs from the box to the stem, the stem stands on the T, whatever way the hanger leans', () => {
  const hanger = new THREE.Matrix4().compose(new THREE.Vector3(10, 20, 30), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.3, 0.7, 0, 'YXZ')), new THREE.Vector3(1, 1, 1));
  const bar = { x: 8, y: 14.6, z: 27.5, yaw: 0.7, twist: 0.3 }, b = new THREE.Matrix4(), c = new THREE.Matrix4();
  barMatrices(hanger, bar, b, c);
  const box = new THREE.Vector3(0, -TBAR_BOX, 0).applyMatrix4(hanger), end = new THREE.Vector3(0, 1, 0).applyMatrix4(c), foot = new THREE.Vector3().applyMatrix4(c), top = new THREE.Vector3(0, TBAR_STEM, 0).applyMatrix4(b);
  assert.ok(end.distanceTo(box) < 1e-3 && foot.distanceTo(top) < 1e-3);
  assert.ok(new THREE.Vector3().applyMatrix4(b).distanceTo(new THREE.Vector3(bar.x, bar.y, bar.z)) < 1e-6);
  const r = atRest({}, 1, 10, 2, 0); assert.deepEqual([r.x, r.y, r.z], [1, 10 - TBAR_REST, 2]);
});

test('on the track the hanger is ahead of its two, the cord 30 to 45 degrees off the vertical, the bar at their thighs', () => {
  for (const u of [40, 150, 260]) {
    const { bar, people } = ride(u), [a, b] = people, q = at(u);
    assert.equal(people.length, 2);
    assert.ok(Math.abs(Math.hypot(a.x - b.x, a.z - b.z) - 2 * APART) < 1e-6, 'side by side, the stem between them');
    assert.ok(Math.abs((a.z - q.z) - LEAD) < 0.01, 'a cord\'s length behind it');
    assert.ok(Math.abs(bar.y - groundHeight(bar.x, a.z) - SEAT_Y) < 0.1 && bar.z > a.z, 'behind them');
    const lean = Math.atan2(Math.hypot(bar.x - q.x, bar.z - q.z), q.y - TBAR_BOX - bar.y) * 57.3;
    assert.ok(lean > 30 && lean < 46, `${lean}`);
  }
});

test('they wait beside the track with the bar wound up, stand on the spot as it comes down, and let go at the top', () => {
  const wait = ride(820 - 14), stand = ride(8.6), off = ride(line.top + 8), gone = ride(line.top + 40), down = ride(600);
  assert.ok(wait.bar === null && wait.people.every((p) => Math.abs(p.x - X) > 2));
  assert.ok(stand.bar.y < at(8.6).y - TBAR_REST && stand.people.every((p) => Math.abs(p.x - X) < APART + 0.01));
  assert.ok(off.bar === null && off.people.length === 2);
  for (const r of [gone, down, ride(100, 0)]) assert.deepEqual([r.bar, r.people.length], [null, 0]);
  assert.equal(ride(100, 1).people.length, 1); assert.ok(ride(100, 1).bar.twist > 0, 'one alone turns it');
});

test('who rides: some bars empty, some with one; nobody at night; no riders on the practice lifts', () => {
  const n = Array.from({ length: 200 }, (_, i) => towParty({ number: i + 1 }, 1)), share = (k) => n.filter((v) => v === k).length / 200;
  assert.ok(share(0) > 0.2 && share(0) < 0.4 && share(1) > 0.08 && share(2) > 0.45);
  assert.equal(towParty({ number: 5 }, 0), 0);
  assert.equal(towLine({ kind: 'drag_lift' }, { up: 300, spacing: 20, at }), null);
  assert.equal(towLine({ kind: 't-bar' }, { up: 60, spacing: 20, at }), null);
});
