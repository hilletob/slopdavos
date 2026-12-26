import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { POSES, Poser, bakeFigure, firstSteps } from '../js/mission-people.js';
import { PersonRig } from '../js/pedestrians.js';
import { buildWinterSports } from '../js/winter-sports.js';
import { groundHeight } from '../js/terrain.js';
import { setSeason, setWinterBlend } from '../js/season.js';

// js/winter-sports.js (the skiers and snowboarders on the pistes) and what it takes from js/mission-people.js

const range = (list, k) => { let lo = Infinity, hi = -Infinity; for (let i = k; i < list.length; i += 3) { lo = Math.min(lo, list[i]); hi = Math.max(hi, list[i]); } return [lo, hi]; };

test('the frozen figures: a skier along the skis, a boarder across the board, on the snow and of a person\'s size', () => {
  for (const low of [false, true]) {
    const o = { detail: low ? 0 : 1, low };
    const ski = bakeFigure('rider', POSES.ski, { ...o, kinds: ['skis', 'poles'] }), board = bakeFigure('rider', POSES.board, { ...o, kinds: ['board'], yaw: -Math.PI / 2 });
    for (const [name, f] of [['skier', ski], ['boarder', board]]) {
      assert.equal(f.count % 3, 0);
      assert.equal(f.position.length, f.count * 3);
      assert.ok(f.position.every(Number.isFinite) && f.normal.every(Number.isFinite), `${name}: numbers`);
      const [y0, y1] = range(f.position, 1);
      assert.ok(y0 > -0.12 && y0 < 0.05, `${name}: on the snow, ${y0}`);
      assert.ok(y1 > 1.45 && y1 < 1.8, `${name}: crouched, ${y1} m tall`);
      // a role for everyone's colours: the jacket, the trousers, the accent, the goggles
      for (const role of [0, 1, 2, 4, 6]) assert.ok(f.role.includes(role), `${name}: role ${role}`);
      // the skis, the board: the accent's corners at the snow, 1.5 m long and more, along the way they go
      const low3 = []; for (let i = 0; i < f.count; i++) if (f.role[i] === 2 && f.position[i * 3 + 1] < 0.12) low3.push(...f.position.slice(i * 3, i * 3 + 3));
      const [z0, z1] = range(low3, 2), [x0, x1] = range(low3, 0);
      assert.ok(z1 - z0 > 1.4 && z1 - z0 < 1.8 && x1 - x0 < 0.55, `${name}: ${(z1 - z0).toFixed(2)} by ${(x1 - x0).toFixed(2)} m`);
      assert.ok(Math.abs(z0 + z1) < 0.4, `${name}: stands on their middle`);
    }
    // the poles: one each side, from the hand to the tip; a boarder has none
    assert.ok(ski.side.includes(1) && ski.side.includes(-1) && Math.max(...ski.along) > 0.95);
    assert.ok(board.side.every((s) => s === 0));
    // (a pole's every corner is told from the body's: the skier without poles hides them by it)
    for (let i = 0; i < ski.count; i++) assert.equal(ski.side[i] !== 0, ski.along[i] > 0.001);
    // cheap: both kinds' triangles go to the GPU for every figure of the near level
    const tris = (ski.count + board.count) / 3;
    assert.ok(tris < (low ? 4000 : 12000), `${tris} triangles`);
  }
});

test('a pose struck: the feet where the pose has them, the hands within the arms\' reach, turned and moved with the frame', () => {
  const p = new Poser(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.2, 1.1, 0.1));
  const at = (bone, rig) => { const o = bone * 8, a = rig.pose; return rig.bind[bone].clone().applyQuaternion(new THREE.Quaternion(a[o], a[o + 1], a[o + 2], a[o + 3])).multiplyScalar(rig.s).add(new THREE.Vector3(a[o + 4], a[o + 5], a[o + 6])); };
  for (const [name, pose] of Object.entries(POSES)) {
    p.strike(pose, 10, 5, -3, q);
    assert.ok(p.rig.pose.every(Number.isFinite), name);
    for (const [i, foot] of [[0, 9], [1, 13]]) {
      const want = new THREE.Vector3(...pose.feet[i]).applyQuaternion(q).add(new THREE.Vector3(10, 5, -3));
      assert.ok(at(foot, p.rig).distanceTo(want) < 0.05, `${name}: foot ${i} ${at(foot, p.rig).distanceTo(want).toFixed(3)} m off`);
    }
  }
});

test('setting off: no foot is left behind further than a leg reaches (js/mission-people.js firstSteps)', () => {
  const run = (quick) => {
    const rig = new PersonRig({}), g = () => 0, dt = 1 / 60;
    rig.reset(0, 0, 0, g);
    let z = 0, far = 0;
    for (let t = 0; t < 1.5; t += dt) {
      const v = Math.min(3.2, t * 6);
      z += v * dt;
      if (quick) firstSteps(rig, v, dt);
      rig.update(dt, 0, z, 0, g);
      for (const f of rig.feet) far = Math.max(far, rig.z - f.az);
    }
    return far;
  };
  assert.ok(run(false) > 0.95, 'without them');
  assert.ok(run(true) < 0.78, `${run(true).toFixed(2)} m`);
});

test('the riders on the runs: on the snow, leaning into their turns, the near and the far level drawn', () => {
  setSeason(true); setWinterBlend(1);
  const scene = new THREE.Scene(), W = buildWinterSports(scene), cam = new THREE.PerspectiveCamera(56, 1.6, 0.1, 3000);
  cam.position.set(443, groundHeight(443, 1184) + 3, 1184);
  cam.lookAt(600, groundHeight(600, 1300), 1300);
  cam.updateMatrixWorld(true);
  let leanL = 0, leanR = 0;
  for (let i = 0; i < 300; i++) {
    W.update(1 / 30, cam);
    for (const a of W.group.userData.riders) if (a.active && !a.board) { leanL = Math.max(leanL, a.lean); leanR = Math.min(leanR, a.lean); }
  }
  const s = W.stats(), on = W.group.userData.riders.filter((a) => a.active);
  assert.ok(on.length > 40, `${on.length} riders`);
  assert.equal(s.near + s.far + s.dressed <= on.length, true);
  assert.ok(leanL > 0.3 && leanR < -0.3, `leaning ${leanL.toFixed(2)}, ${leanR.toFixed(2)}`);
  for (const a of on) {
    // (never in the snow; over a dip, such as a road bed's edge, the stiff ski rests on its ends, js/snow-surface.js layOnSnow)
    const over = a.y - 0.24, l = Math.hypot(a.fx, a.fz) || 1, end = (d) => groundHeight(a.x + (a.fx / l) * d, a.z + (a.fz / l) * d);
    const mid = groundHeight(a.x, a.z), chord = Math.max(...[0.6, 0.75, 0.9].map((d) => (end(d) + end(-d)) / 2));
    assert.ok(over > mid - 0.06 && over < Math.max(mid, chord) + 0.06, `on the piste: ${(over - mid).toFixed(2)} m over it, its ends ${(chord - mid).toFixed(2)}`);
    // (the basis: right-handed, the lean's sign that of the frame's tilt to the rider's left)
    const left = new THREE.Vector3(a.fz, 0, -a.fx);
    if (Math.abs(a.lean) > 0.05) assert.ok(Math.sign(a.basis[1].dot(left)) === Math.sign(a.lean), 'tilted into the turn');
    assert.ok(a.basis[0].clone().cross(a.basis[1]).dot(a.basis[2]) > 0.999);
  }
});

test('at night nobody is on the runs: they leave where the camera does not see it, all at once when the clock jumps', () => {
  setSeason(true); setWinterBlend(1);
  const scene = new THREE.Scene(), W = buildWinterSports(scene), cam = new THREE.PerspectiveCamera(56, 1.6, 0.1, 3000), riders = W.group.userData.riders;
  cam.position.set(443, groundHeight(443, 1184) + 3, 1184);
  cam.lookAt(600, groundHeight(600, 1300), 1300);
  cam.updateMatrixWorld(true);
  const view = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  const on = () => riders.filter((a) => a.active), seen = (a) => Math.hypot(a.x - cam.position.x, a.z - cam.position.z) < 440 && view.containsPoint(new THREE.Vector3(a.x, a.y + 1, a.z));
  for (let i = 0; i < 60; i++) W.update(1 / 30, cam, [], 1);
  const day = on().length;
  assert.ok(day > 40);
  let out = 1, gone = 0;
  for (; out > 0; out = Math.max(0, out - 0.0005)) { // (dusk, a minute long)
    const before = on().filter((a) => seen(a) && a.s < a.p.length - 15);
    W.update(1 / 30, cam, [], out);
    gone += before.filter((a) => !a.active).length;
  }
  assert.equal(gone, 0, 'nobody vanished in view on the way down');
  for (let i = 0; i < 30 * 60; i++) W.update(1 / 30, cam, [], 0);
  assert.ok(on().every(seen) && on().length < day / 4, `${on().length} of ${day} still on their way`);
  W.update(1 / 30, cam, [], 1);
  assert.ok(on().length > 40, 'morning, by a jump of the clock: all there');
  W.update(1 / 30, cam, [], 0);
  assert.equal(on().length, 0, 'and night again');
});
