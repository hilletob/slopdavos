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

/** Walks at vel(t) towards head(t) down `slope`; the most a leg's bone changes its turning speed within a frame (degrees a second), and the chest's lean */
function goes({ T, vel, head = () => 0, slope = 0, from = 0.6 }) {
  const ground = (_o, _x, z) => z * slope, rig = new PersonRig({ seed: 0.4 }); rig.reset(0, 0, 0, ground);
  let x = 0, z = 0, was = null, w0 = null, jerk = 0; const lean = [];
  for (let i = 0; i < T * 60; i++) {
    const t = i / 60, h = head(t), v = vel(t); x += Math.sin(h) * v / 60; z += Math.cos(h) * v / 60; rig.update(1 / 60, x, z, h, ground);
    const now = LEGS.flat().map((b) => quat(rig, b)), w = was && now.map((q, k) => q.angleTo(was[k]) * DEG * 60);
    if (w0 && t > from) w.forEach((a, k) => { jerk = Math.max(jerk, Math.abs(a - w0[k])); });
    was = now; w0 = w;
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(quat(rig, 1)); lean.push(Math.atan2(up.x * Math.sin(rig.yaw) + up.z * Math.cos(rig.yaw), up.y) * DEG);
  }
  return { jerk, lean: (t) => lean[Math.round(t * 60)] };
}

test('running, turning round and going down a steep slope: no leg whips round', () => {
  for (const [what, o, most] of [
    ['running', { T: 4, vel: () => 4 }, 600],
    ['turning round at a walk', { T: 4, vel: (t) => (t > 2 && t < 2.45 ? 0.3 : 1.4), head: (t) => (t > 2 ? Math.PI : 0) }, 1000],
    ['turning round at a run', { T: 4, vel: (t) => (t > 2 && t < 2.35 ? 1 : 5), head: (t) => (t > 2 ? Math.PI : 0) }, 1100],
    ['walking down 30 degrees', { T: 5, vel: () => 1.4, slope: -Math.tan(30 / DEG) }, 700],
    ['running down 30 degrees', { T: 5, vel: () => 3.5, slope: -Math.tan(30 / DEG) }, 1300]
  ]) { const { jerk } = goes(o); assert.ok(jerk < most, `${what}: ${jerk.toFixed(0)} degrees a second within a frame`); }
});

test('setting off one leans into it, braking one leans back', () => {
  const { lean } = goes({ T: 5, vel: (t) => Math.max(0, Math.min(6, (t - 1) * 5.5, 6 - (t - 3) * 12)) });
  assert.ok(lean(1.5) > lean(0.9) + 9, `${lean(0.9)} → ${lean(1.5)}`);
  assert.ok(lean(3.45) < lean(2.9) - 12, `${lean(2.9)} → ${lean(3.45)}`);
  assert.ok(Math.abs(lean(4.9) - lean(0.9)) < 3);
});

test('hands kept in the pockets get there softly, stay while walking, and hang again on the run', () => {
  const rig = new PersonRig({ seed: 0.4 }); rig.reset(0, 0, 0, flat); rig.setHabits(['pockets']); rig.holdT = 0.01;
  const wrist = (k) => { const q = quat(rig, k ? 6 : 4), o = (k ? 6 : 4) * 8, j = rig.bind[k ? 6 : 4]; return new THREE.Vector3(j.x, j.y - 0.32, j.z).applyQuaternion(q).add(new THREE.Vector3(rig.pose[o + 4], rig.pose[o + 5], rig.pose[o + 6])); };
  let was = null, most = 0, z = 0;
  for (let i = 0; i < 180; i++) { rig.holdT = Math.max(rig.holdT, i > 1 ? 5 : 0); rig.update(1 / 60, 0, 0, 0, flat); const w = wrist(0); if (was) most = Math.max(most, w.distanceTo(was) * 60); was = w; }
  assert.equal(rig.hold, 'pockets'); assert.ok(rig.holdW > 0.99); assert.ok(most < 1.6, `${most} m/s`);
  assert.ok(Math.abs(was.x) < 0.2 && was.z > 0, `${was.toArray()}`);
  for (let i = 0; i < 120; i++) { rig.holdT = 5; z += 1.3 / 60; rig.update(1 / 60, 0, z, 0, flat); } assert.ok(rig.holdW > 0.99);
  for (let i = 0; i < 180; i++) { z += 4 / 60; rig.update(1 / 60, 0, z, 0, flat); } assert.ok(rig.holdW < 0.01, `${rig.holdW}`);
});

test('sprinting: the trailing heel folds up and the knee comes through before the foot reaches out', () => {
  for (const scale of [0.75, 1, 1.1]) {
    const rig = new PersonRig({ scale });
    rig.reset(0, 0, 0, flat);
    let heel = 0, knee = 0, miss = 0;
    for (let i = 1; i <= 240; i++) {
      rig.reachError = 0;
      rig.update(1 / 60, 0, i * 6.5 / 60, 0, flat);
      if (i < 150) continue;
      miss = Math.max(miss, rig.reachError / scale);
      for (const [j, [, shin, foot]] of LEGS.entries()) {
        const f = rig.feet[j];
        if (!f.swing) continue;
        const height = (b) => rig.bind[b].clone().applyQuaternion(quat(rig, b)).y + rig.pose[b * 8 + 5] / scale;
        if (f.w < 0.5) heel = Math.max(heel, height(foot));
        if (f.w < 0.75) knee = Math.max(knee, height(shin));
      }
    }
    assert.ok(heel > 0.5 && knee > 0.7, `scale ${scale}: heel ${heel}, knee ${knee}`);
    assert.ok(miss < 0.15, `scale ${scale}: ankle target ${miss} m out of reach`);
  }
});

test('jumping between strides keeps the leading leg and resumes the run without a snap', () => {
  for (const fps of [30, 60, 120]) for (const speed of [4.6, 8.2]) {
    const rig = new PersonRig({}), dt = 1 / fps;
    rig.reset(0, 0, 0, flat);
    let z = 0;
    const step = (air) => { z += speed * dt; rig.update(dt, 0, z, 0, flat, null, air); };
    for (let i = 0; i < fps * 2; i++) step(0);
    for (const lead of [0, 1]) {
      for (let i = 0; i < fps; i++) {
        if (rig.feet.every((f) => f.swing) && rig.feet[lead].az > rig.feet[1 - lead].az) break;
        step(0);
      }
      assert.ok(rig.feet.every((f) => f.swing));
      const bones = LEGS.flat();
      let last = bones.map((b) => quat(rig, b)), fastest = 0;
      for (let i = 1; i <= fps; i++) {
        const t = i * dt;
        step(Math.max(0, 5.2 * t - 7.25 * t * t));
        if (t > 0.05 && t < 0.68) assert.equal(rig.leap.lead, lead);
        const now = bones.map((b) => quat(rig, b));
        now.forEach((q, j) => { fastest = Math.max(fastest, last[j].angleTo(q) * DEG * fps); });
        last = now;
      }
      assert.ok(fastest < 1250, `${speed} m/s, ${fps} fps: ${fastest.toFixed(0)} degrees/s`);
    }
  }
});

test('in a bend every foot stays on its own side, walking and running, to the left and to the right', () => {
  for (const [speed, spin, least] of [[1.4, 1.2, 0.07], [1.4, 2.6, 0.07], [2.2, 2.6, 0.03], [5.5, 1.2, 0.05], [5.5, 2, -0.02]]) for (const side of [1, -1]) {
    const rig = new PersonRig({ seed: 0.4 }); rig.reset(0, 0, 0, flat);
    let x = 0, z = 0, h = 0, gap = 9;
    for (let i = 0; i < 360; i++) {
      if (i > 90) h += side * spin / 60;
      x += Math.sin(h) * speed / 60; z += Math.cos(h) * speed / 60; rig.update(1 / 60, x, z, h, flat);
      const [l, r] = rig.feet.map((f) => (f.ax - x) * Math.cos(rig.yaw) - (f.az - z) * Math.sin(rig.yaw));
      if (i > 150) gap = Math.min(gap, l - r);
    }
    assert.ok(gap > least, `${speed} m/s, ${side * spin} rad/s: ${(gap * 100).toFixed(0)} cm`);
  }
});

test('up a steep slope one climbs on the ball: no ankle folded; down it no leg is left up behind', () => {
  for (const [k, speed] of [[0.2, 1.4], [0.35, 1.4], [0.5, 1.4], [-0.2, 1.4], [-0.4, 1.4]]) {
    const ground = (_o, _x, z) => z * k, rig = new PersonRig({ seed: 0.4 }); rig.reset(0, 0, 0, ground);
    let up = -90, knee = 0;
    for (let i = 0; i < 300; i++) {
      rig.update(1 / 60, 0, i * speed / 60, 0, ground);
      if (i > 90) for (const [t, s, f] of LEGS) { up = Math.max(up, ankle(rig, s, f)); knee = Math.max(knee, quat(rig, t).angleTo(quat(rig, s)) * DEG); }
    }
    assert.ok(up < 40, `slope ${k}: an ankle bent up ${up.toFixed(0)} degrees`);
    if (k < 0) assert.ok(knee < 82, `slope ${k}: a knee bent ${knee.toFixed(0)} degrees`);
  }
});
