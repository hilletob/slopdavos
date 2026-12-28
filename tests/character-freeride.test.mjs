// tests/character-freeride.test.mjs
// Skiers and snowboarders beyond carving (js/character/freeride.js): the tuck through a turn, turns and somersaults in the air.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
globalThis.self ??= globalThis;
const { boarderAloft, ducked, flying, skierAloft, tucking } = await import('../js/character/freeride.js');
const { Poser } = await import('../js/mission-people.js');
const { PERSON_BONES: B } = await import('../js/pedestrians.js');
const { boarderPose, skierPose } = await import('../js/winter-sports.js');

const Q = new THREE.Quaternion(), finite = (p) => JSON.stringify(p, (k, v) => { if (typeof v === 'number') assert.ok(Number.isFinite(v), k); return v; });
const joint = (rig, b, v) => { const a = rig.pose, o = b * 8, q = new THREE.Quaternion(a[o], a[o + 1], a[o + 2], a[o + 3]); return v.clone().multiplyScalar(rig.s).applyQuaternion(q).add(new THREE.Vector3(a[o + 4], a[o + 5], a[o + 6])); };
const at = (poser, b) => joint(poser.rig, b, poser.rig.bind[b]);
const carved = (lean = 0) => skierPose({ lean, plant: 0, turn: 0, t: 1, style: 'carve', skill: 1 });
/** Struck, both feet where the pose has them */
function stands(p, what) {
  finite(p); const poser = new Poser({}); poser.strike(p, 0, 0, 0, Q);
  p.feet.forEach((f, i) => assert.ok(at(poser, i ? B.FOOT_R : B.FOOT_L).distanceTo(new THREE.Vector3(...f).multiplyScalar(poser.rig.s)) < 0.02, `${what}: the leg ${i} reaches`));
  return poser;
}
/** A jump of 1.4 s with what the keys make of it, the body at `u` 0 … 1 of it */
function aloft(air, u, dt = 1 / 60) {
  const m = {}, T = 1.4; for (let t = 0; t <= u * T + 1e-6; t += dt) { const vy = 9.81 * (T / 2 - t); flying(m, { airborne: true, air, vy }, Math.max(0, (9.81 / 2) * t * (T - t)), dt); }
  return m;
}

test('the tuck turns with the turn: the outer leg long, the shoulders back towards level, the eyes into it', () => {
  for (const s of [1, -1]) {
    const straight = tucking(0), turn = tucking(0.7 * s), outer = s > 0 ? 1 : 0, bank = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -Math.atan(0.7 * s));
    const shoulders = (p) => { const poser = new Poser({}); poser.strike(p, 0, 0, 0, bank); const d = at(poser, B.UPPER_ARM_L).sub(at(poser, B.UPPER_ARM_R)); return Math.abs(Math.atan2(d.y, Math.hypot(d.x, d.z))); };
    assert.ok(shoulders(turn) < shoulders(straight) * 0.7, `${shoulders(turn).toFixed(2)} against ${shoulders(straight).toFixed(2)} rad`);
    assert.ok(turn.head[1] * s > 0.25 && turn.hands[0][0] + turn.hands[1][0] !== 0);
    // (as the game lays the skis: each on the snow, which the leaning frame cuts)
    const poser = stands({ ...turn, feet: turn.feet.map((f) => [f[0], f[1] + Math.max(-0.2, Math.min(0.2, f[0] * 0.7 * s)), f[2]]) }, `lean ${s}`), knee = (i) => { const [a, b, c] = (i ? [B.THIGH_R, B.SHIN_R, B.FOOT_R] : [B.THIGH_L, B.SHIN_L, B.FOOT_L]).map((x) => at(poser, x)); return a.sub(b).angleTo(c.sub(b)); };
    assert.ok(knee(outer) > knee(1 - outer), 'the outer leg is the longer one');
  }
  // from one edge to the other nothing jumps
  for (let l = -0.9; l < 0.9; l += 0.02) { const a = tucking(l), b = tucking(l + 0.02); for (const k of ['hip', 'hipR', 'spine', 'head']) a[k].forEach((v, i) => assert.ok(Math.abs(v - b[k][i]) < 0.03, `${k} at ${l.toFixed(2)}`)); }
});

test('in the air the head and the chest go ahead of the skis, a somersault makes a ball, the landing is stretched', () => {
  for (const s of [1, -1]) {
    const p = skierAloft(carved(), aloft({ spinRate: 6 * s, flipRate: 0 }, 0.5)); stands(p, 'turning');
    assert.ok(p.spine[1] * s > 0.4 && p.head[1] * s > 0.6, 'ahead of the skis');
    assert.ok(p.hands[s > 0 ? 0 : 1][2] < 0 && p.hands[s > 0 ? 1 : 0][2] > 0.2, 'one arm behind, the other across');
    const b = boarderAloft(boarderPose({ phase: 0 }, 0, 1), aloft({ spinRate: 6 * s, flipRate: 0 }, 0.5)); stands(b, 'a board turning');
    assert.ok((b.head[1] - 0.66) * s > 0.3);
  }
  const float = skierAloft(carved(), aloft({ spinRate: 0, flipRate: 0 }, 0.5)), ball = skierAloft(carved(), aloft({ spinRate: 0, flipRate: 5 }, 0.5)), back = skierAloft(carved(), aloft({ spinRate: 0, flipRate: -5 }, 0.5)), ready = skierAloft(carved(), aloft({ spinRate: 0, flipRate: 0 }, 0.97));
  for (const p of [float, ball, back, ready]) stands(p, 'in the air');
  assert.ok(ball.hip[1] < float.hip[1] - 0.15 && back.hip[1] < float.hip[1] - 0.1 && ready.hip[1] > float.hip[1] + 0.05);
  assert.ok(back.head[0] < ball.head[0] - 0.5, 'backwards one looks for the snow over the head');
});

test('a landing gives way and comes up again; a bump is no jump; nothing jumps from frame to frame', () => {
  const m = {}, dt = 1 / 60, H = []; let was = null;
  for (let t = 0; t < 4; t += dt) {
    const up = t > 0.5 && t < 1.9, vy = 9.81 * (1.2 - t); flying(m, { airborne: up, air: { spinRate: t > 0.6 && t < 1.5 ? 6 : 0, flipRate: 0 }, vy }, up ? 4.9 * (t - 0.5) * (1.9 - t) : 0, dt);
    const p = skierAloft(carved(), m); H.push(p.hip[1]);
    if (was) for (const k of ['hip', 'spine', 'head']) p[k].forEach((v, i) => assert.ok(Math.abs(v - was[k][i]) < 0.16, `${k} at ${t.toFixed(2)} s`));
    was = p;
  }
  const at0 = H[0], after = Math.min(...H.slice(115, 150)); assert.ok(after < at0 - 0.08, `sinks to ${after.toFixed(2)}`); assert.ok(Math.abs(H.at(-1) - at0) < 0.01, 'and stands again');
  const hop = {}; for (let t = 0; t < 0.05; t += dt) flying(hop, { airborne: true, air: null, vy: 0 }, 0.02, dt); assert.ok(hop.k < 0.2);
  const p = boarderPose({ phase: 0 }, 0, 1), low = ducked(p, 1); assert.ok(low.hip[1] < p.hip[1] - 0.1); stands(low, 'ducked');
});

test('a clock that is none leaves the skier where they are', () => { // (free skiing once had no speed to run it with: the skis went down without anybody on them)
  for (const t of [undefined, NaN]) stands(tucking(0.4, t), `the clock ${t}`);
});
