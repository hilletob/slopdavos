// The gait without jerks: knees that do not lock and snap, ankles that bend no further than ankles do, and the feet on pedals
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { PersonRig } from '../js/pedestrians.js';

const DEG = 180 / Math.PI, flat = () => 0;
const quat = (rig, b) => new THREE.Quaternion().fromArray(rig.pose, b * 8);
/** How far the foot `f` is bent up towards the shin `s` (degrees) */
const ankle = (rig, s, f) => Math.asin(new THREE.Vector3(0, 0, 1).applyQuaternion(quat(rig, s).invert().multiply(quat(rig, f))).y) * DEG;
const LEGS = [[7, 8, 9], [11, 12, 13]];

test('walking: no bone of the leg jerks, no knee is locked as the foot comes off, no ankle bent too far', () => {
  for (const [speed, most] of [[1.0, 500], [1.38, 500], [2, 750]]) {
    const rig = new PersonRig({ seed: 0.4 }); rig.reset(0, 0, 0, flat);
    let z = 0, was = null, fast = 0, up = -90;
    for (let i = 0; i < 360; i++) {
      z += speed / 60; rig.update(1 / 60, 0, z, 0, flat);
      const now = LEGS.map(([t, s]) => [quat(rig, t), quat(rig, s)]);
      if (i > 150) {
        now.forEach((l, k) => l.forEach((q, j) => { fast = Math.max(fast, q.angleTo(was[k][j]) * DEG * 60); }));
        for (const [, s, f] of LEGS) up = Math.max(up, ankle(rig, s, f));
      }
      was = now;
    }
    assert.ok(fast < most, `${speed} m/s: ${fast.toFixed(0)} degrees a second`);
    assert.ok(up < 42, `${speed} m/s: an ankle bent up ${up.toFixed(0)} degrees`);
  }
});

test('pedalling: the heel comes up behind, no ankle is bent up too far all the way round', () => {
  const rig = new PersonRig({ seed: 0.4 }), root = new THREE.Object3D();
  const bike = { seat: new THREE.Vector3(0, 0.98, -0.28), bars: new THREE.Vector3(0, 1.02, 0.42), bracket: new THREE.Vector3(0, 0.29, 0) };
  let up = -90, down = 90;
  for (let a = 0; a < 48; a++) {
    rig.ride(root, (a / 48) * Math.PI * 2, bike);
    for (const [, s, f] of LEGS) { const x = ankle(rig, s, f); up = Math.max(up, x); down = Math.min(down, x); }
  }
  assert.ok(up < 42 && down > -60, `${down.toFixed(0)} to ${up.toFixed(0)} degrees`);
});
