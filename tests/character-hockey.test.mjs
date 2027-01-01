// tests/character-hockey.test.mjs
// The hockey players' movements (js/character/hockey.js): both hands on the stick, the skates on the ice, nothing that jumps.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
globalThis.self ??= globalThis;
const { SHAFT, hockeyPose, poseHockeyPlayer } = await import('../js/character/hockey.js');
const { Poser } = await import('../js/mission-people.js');
const { PERSON_BONES: B } = await import('../js/pedestrians.js');

const AT = new THREE.Vector3(3, 1.2, -4), YAW = 0.8;
const player = () => Object.assign(new Poser({}), { blade: new THREE.Vector3(1e6, 0, 0) });
const point = (rig, b, v) => { const a = rig.pose, o = b * 8; return v.clone().multiplyScalar(rig.s).applyQuaternion(new THREE.Quaternion(a[o], a[o + 1], a[o + 2], a[o + 3])).add(new THREE.Vector3(a[o + 4], a[o + 5], a[o + 6])); };
const palm = (rig, i) => { const b = i ? B.FOREARM_R : B.FOREARM_L, j = rig.bind[b], L = 0.325, s = i ? -1 : 1; return point(rig, b, new THREE.Vector3(j.x + s * Math.sin(0.14) * L, j.y - Math.cos(0.14) * L, j.z)); };
const foot = (rig, i) => { const b = i ? B.FOOT_R : B.FOOT_L; return point(rig, b, rig.bind[b]); };
/** The world's place of [left, ahead] metres before the player */
const before = (x, z) => new THREE.Vector3(AT.x + x * Math.cos(YAW) + z * Math.sin(YAW), AT.y + 0.03, AT.z - x * Math.sin(YAW) + z * Math.cos(YAW));
const offLine = (p, a, b) => { const d = b.clone().sub(a), k = p.clone().sub(a).dot(d) / d.lengthSq(); return p.distanceTo(a.clone().addScaledVector(d, k)); };
const play = (f, o, puck = null, n = 40) => { let r; for (let k = 0; k < n; k++) r = poseHockeyPlayer(f, AT.x, AT.y, AT.z, YAW, o, puck, 1 / 60); assert.ok(f.rig.pose.every(Number.isFinite)); return r; };

test('both hands are on the stick, and the stick is on the puck, forehand and backhand', () => {
  for (const x of [-0.65, -0.3, 0, 0.3, 0.6]) for (const phase of [0, 1.6, 3.1, 4.7]) {
    const f = player(), puck = before(x, 1 - 0.35 * Math.abs(x)), s = play(f, { phase, push: 0.8, speed: 0.7 }, puck);
    assert.ok(Math.abs(s.blade.distanceTo(puck) - 0.172) < 0.02, 'the puck at the middle of the blade');
    for (let i = 0; i < 2; i++) assert.ok(offLine(palm(f.rig, i), s.blade, s.top) < 0.065, `hand ${i} at ${x} m: ${offLine(palm(f.rig, i), s.blade, s.top).toFixed(3)} m off the shaft`);
    assert.ok(s.top.distanceTo(s.blade) < SHAFT + 0.12); assert.ok(s.top.distanceTo(s.blade) > SHAFT - 0.24, `puck at ${x} m: ${(SHAFT - s.top.distanceTo(s.blade)).toFixed(2)} m of the stick behind the hand`);
  }
});

test('the wind-up goes back and up, the shot through and up on the other side', () => {
  const back = hockeyPose({ wind: 1 }), hit = hockeyPose({ swing: 0.82, power: 1 }), after = hockeyPose({ swing: 0.5, power: 1 }), ready = hockeyPose({});
  assert.ok(back.blade[1] > 0.9 && back.blade[2] < 0 && back.blade[0] < -0.5);
  assert.ok(hit.blade[1] < 0.2 && hit.blade[2] > 0.8, 'through the puck on the ice');
  assert.ok(after.blade[0] > 0.3 && after.blade[1] > 0.7);
  assert.ok(back.spine[1] < ready.spine[1] - 0.4 && after.spine[1] > ready.spine[1] + 0.3, 'the shoulders with it');
  assert.ok(Math.abs(back.hipR[1] + back.spine[1] + back.head[1]) < 0.35, 'the eyes stay at the goal');
});

test('the skates stay on the ice, also leaning into a turn', () => {
  for (const lean of [-0.45, 0, 0.45]) for (let phase = 0; phase < 6.28; phase += 0.4) {
    const f = player(); play(f, { phase, push: 1, speed: 1, lean }, null, 2);
    const h = [0, 1].map((i) => foot(f.rig, i).y - AT.y); assert.ok(Math.min(...h) > 0.1 && Math.min(...h) < 0.21, `a skate carries: ${h.map((v) => v.toFixed(2))}`); assert.ok(Math.max(...h) < 0.4, `lean ${lean} phase ${phase.toFixed(1)}: ${h.map((v) => v.toFixed(2))}`);
  }
});

test('from stroke to stroke and into the poke, the stop and the check nothing jumps', () => {
  const f = player(); let was = null;
  for (let t = 0; t < 6; t += 1 / 60) {
    const up = (a, b) => Math.max(0, Math.min(1, (t - a) / 0.2)) * Math.max(0, Math.min(1, (b - t) / 0.2));
    poseHockeyPlayer(f, AT.x, AT.y, AT.z, YAW, { phase: t * 4, push: 1, speed: 0.8, lean: 0.4 * up(0.5, 2), poke: up(2.2, 2.8), turn: -1.15 * up(3, 4), fall: up(4.4, 5.4), t }, null, 1 / 60);
    const now = [B.HEAD, B.CHEST, B.PELVIS].map((b) => point(f.rig, b, f.rig.bind[b])).concat([0, 1].map((i) => palm(f.rig, i)));
    if (was) now.forEach((p, i) => assert.ok(p.distanceTo(was[i]) < (i > 2 ? 0.17 : 0.08), `part ${i} at ${t.toFixed(2)} s: ${p.distanceTo(was[i]).toFixed(3)} m`));
    was = now;
  }
});

test('the stick does not stand out behind the upper hand', () => {
  for (const o of [{}, { push: 1, speed: 1 }, { wind: 1 }, ...[0.95, 0.8, 0.65, 0.5].map((swing) => ({ swing, power: 1 })), { party: 1 }, { party: 3.5 }]) {
    const s = play(player(), o), long = s.top.distanceTo(s.blade);
    assert.ok(long > 1.05, `${JSON.stringify(o)}: ${(SHAFT - long).toFixed(2)} m behind the hand`);
  }
});

test('from the wind-up through the shot no arm flips over', () => {
  const turned = (rig, b) => new THREE.Quaternion().fromArray(rig.pose, b * 8), arms = [B.UPPER_ARM_L, B.FOREARM_L, B.UPPER_ARM_R, B.FOREARM_R];
  for (const power of [0.15, 0.6, 1]) {
    const f = player(), puck = before(-0.3, 0.95), held = 30 + Math.round(45 * power) + 6; let wind = 0, swing = 0, was = null;
    for (let i = 0; i < 140; i++) { // (as poseHockey in js/missions-hockey.js winds up and lets go)
      if (i === held) swing = 1;
      const pull = i >= 30 && i < held ? Math.max(0, Math.min(1, ((i - 30) / 60 - 0.05) / 0.75)) : 0;
      wind += (pull - wind) * Math.min(1, (swing > 0 ? 34 : 14) / 60);
      poseHockeyPlayer(f, AT.x, AT.y, AT.z, YAW, { phase: i / 30, push: 0.6, speed: 0.6, wind, swing, power, t: i / 60 }, i < held ? puck : null, 1 / 60);
      const now = arms.map((b) => turned(f.rig, b));
      if (was && i > 5) now.forEach((q, n) => { const d = q.angleTo(was[n]) * 180 / Math.PI; assert.ok(d < 45, `power ${power}, frame ${i}: arm ${n} turns ${d.toFixed(0)}° in one picture`); });
      was = now; if (i >= held) swing = Math.max(0, swing - 2.6 / 60);
    }
  }
});
