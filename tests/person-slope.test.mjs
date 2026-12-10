import test from 'node:test';
import assert from 'node:assert/strict';
import { PersonRig } from '../js/pedestrians.js';

// The walk on a slope (js/pedestrians.js PersonRig): planted feet lie along the ground (neither the toes in the hill nor
// the heel in the air), the legs reach the feet, the hips keep their height over the ground, the swing stays low.
const ANKLE_H = 0.08;
const SOLE = [-0.07, 0.135]; // heel and ball, along the foot from under the ankle

function walk(deg, speed, dir = 1) {
  const k = Math.tan(deg * Math.PI / 180);
  const ground = (_owner, _x, z) => z * k;
  const rig = new PersonRig({ seed: 3 });
  const yaw = dir > 0 ? 0 : Math.PI;
  const dt = 1 / 60;
  let z = 0;
  rig.reset(0, z, yaw, ground);
  const out = { reach: 0, stanceReach: 0, sink: 0, float: 0, pitch: 0, pelvisMin: Infinity, pelvisMax: -Infinity, swingTop: 0 };
  for (let i = 0; i < 600; i++) {
    z += dir * Math.min(speed, speed * i / 60) * dt;
    rig.reachError = rig.stanceReachError = 0;
    rig.update(dt, 0, z, yaw, ground);
    if (i < 180) continue;
    out.reach = Math.max(out.reach, rig.reachError);
    out.stanceReach = Math.max(out.stanceReach, rig.stanceReachError);
    const pelvis = rig.pelvisY - ground(null, 0, z);
    out.pelvisMin = Math.min(out.pelvisMin, pelvis);
    out.pelvisMax = Math.max(out.pelvisMax, pelvis);
    for (const f of rig.feet) {
      if (f.swing) {
        out.swingTop = Math.max(out.swingTop, f.ay - ground(null, 0, f.az));
        continue;
      }
      if (f.contact < 0.97) continue;
      // the sole's heel and ball, the foot pitched by f.pitch (+ toes down) heading f.yaw
      let low = Infinity;
      for (const d of SOLE) {
        const y = f.ay - ANKLE_H * Math.cos(f.pitch) - d * Math.sin(f.pitch);
        const zz = f.az + Math.cos(f.yaw) * (-ANKLE_H * Math.sin(f.pitch) + d * Math.cos(f.pitch));
        const h = y - ground(null, 0, zz);
        out.sink = Math.max(out.sink, -h);
        low = Math.min(low, h);
      }
      out.float = Math.max(out.float, low);
      // flat on the sole (mid-stance): the foot's pitch against the slope along it
      if (Math.abs(f.pitch - f.gp) < 1e-6) out.pitch = Math.max(out.pitch, Math.abs(f.pitch + Math.atan(k * Math.cos(f.yaw))));
    }
  }
  return out;
}

test('planted feet lie along the slope, up and down, walking and running', () => {
  for (const deg of [0, 15, 25]) {
    for (const speed of [1.5, 4]) {
      for (const dir of [1, -1]) {
        const r = walk(deg, speed, dir);
        const what = `${deg}° ${speed} m/s ${dir > 0 ? 'up' : 'down'}`;
        assert.ok(r.sink < 0.015, `${what}: sole ${r.sink.toFixed(3)} m in the ground`);
        assert.ok(r.float < 0.015, `${what}: planted sole ${r.float.toFixed(3)} m over the ground`);
        assert.ok(r.stanceReach < 0.01, `${what}: a planted leg misses its foot by ${r.stanceReach.toFixed(3)} m`);
        assert.ok(r.pitch < 0.03, `${what}: foot pitched ${r.pitch.toFixed(3)} rad off the slope`);
      }
    }
  }
});

test('the legs reach the feet and the hips ride level up a steep slope', () => {
  const flat = walk(0, 4);
  for (const deg of [15, 30]) {
    for (const speed of [1.5, 4]) {
      const r = walk(deg, speed);
      const what = `${deg}° ${speed} m/s up`;
      assert.ok(r.reach < 0.2, `${what}: a leg misses its foot by ${r.reach.toFixed(3)} m`);
      assert.ok(r.pelvisMax - r.pelvisMin < 0.25, `${what}: the hips bob ${(r.pelvisMax - r.pelvisMin).toFixed(3)} m`);
      assert.ok(r.pelvisMin > 0.6, `${what}: the hips sink to ${r.pelvisMin.toFixed(3)} m`);
      assert.ok(r.swingTop < flat.swingTop + 0.25, `${what}: a swinging foot rises ${r.swingTop.toFixed(3)} m over the ground`);
    }
  }
});

test('the steepest hill: feet on their balls, not into the ground', () => {
  const r = walk(35, 1.5);
  assert.ok(r.sink < 0.015, `sole ${r.sink.toFixed(3)} m in the ground`);
  assert.ok(r.stanceReach < 0.01, `a planted leg misses its foot by ${r.stanceReach.toFixed(3)} m`);
});

test('setting off up a steep slope, the hips do not drop to a crouch', () => {
  for (const deg of [20, 30]) {
    const k = Math.tan(deg * Math.PI / 180);
    // up to the player's top speed on that slope (js/controllers.js updatePerson)
    for (const speed of [3, 8.2 * Math.max(0.4, 1 - 0.9 * k)]) {
      const ground = (_owner, _x, z) => z * k;
      const rig = new PersonRig({ seed: 3 });
      const dt = 1 / 60;
      let z = 0;
      rig.reset(0, 0, 0, ground);
      let low = Infinity, feetOver = -Infinity;
      for (let i = 0; i < 300; i++) {
        z += Math.min(speed, speed * i / 40) * dt; // (the player's acceleration)
        rig.update(dt, 0, z, 0, ground);
        low = Math.min(low, rig.pelvisY - ground(null, 0, z));
        for (const f of rig.feet) feetOver = Math.max(feetOver, f.ay - rig.pelvisY);
      }
      assert.ok(low > 0.6, `${deg}° ${speed.toFixed(1)} m/s: the hips drop to ${low.toFixed(2)} m over the ground`);
      assert.ok(feetOver < -0.1, `${deg}° ${speed.toFixed(1)} m/s: a foot comes up to ${feetOver.toFixed(2)} m from the hips`);
    }
  }
});
