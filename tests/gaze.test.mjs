// Where somebody on the move looks (js/character/gaze.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { Gaze, NECK } from '../js/character/gaze.js';
import { Supple, facing } from '../js/character/supple.js';
import { qaxis, qmul } from '../js/character/skeleton.js';
import { backwards, turnToCome } from '../js/character/freeride.js';
import { FREE_BOARD_PARAMS, FREE_SKI_PARAMS, createRider, stepRider } from '../js/missions-data-snow.js';

const wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI, DT = 1 / 60;
/** The head's turn from the chest (rad, + left) through `seconds`; at(t) → what the body does */
const film = (seconds, at) => { const g = new Gaze(0.3), out = []; for (let t = 0; t < seconds; t += DT) { const o = at(t); out.push({ t, ...o, neck: wrap(o.head - o.chest) + g.step(DT, o) }); } return out; };
const mean = (l) => l.reduce((a, b) => a + b.neck, 0) / l.length;

test('standing, the pose keeps its own look', () => {
  assert.ok(film(3, () => ({ v: [0, 0], chest: 0.4, head: 0.9 })).every((f) => Math.abs(f.neck - 0.5) < 1e-6));
});

test('in a bend the head is round before the body, to both sides', () => {
  for (const s of [1, -1]) {
    const l = film(2, (t) => { const a = s * 0.8 * t; return { v: [Math.sin(a) * 10, Math.cos(a) * 10], chest: a, head: a, spin: s * 0.8 }; });
    assert.ok(s * mean(l.slice(60)) > 0.2, String(mean(l.slice(60))));
  }
});

test('a full turn in the air: over the leading shoulder, then the landing held while the body comes round', () => {
  for (const s of [1, -1]) {
    const T = 1.1, turned = (t) => { const e = Math.max(0, Math.min(1, (t - 1) / T)); return 2 * Math.PI * e * e * (3 - 2 * e); };
    const l = film(3, (t) => { const c = s * turned(t); return { v: [0, 11], chest: c, head: c, spin: (s * (turned(t + DT) - turned(t))) / DT }; });
    const when = (deg) => l.find((f) => turned(f.t) * 180 / Math.PI >= deg);
    assert.ok(s * when(120).neck > 0.8 && s * when(200).neck > 1.1, 'looks ahead of the turn');
    for (const deg of [310, 340, 359]) { const f = when(deg); assert.ok(Math.abs(wrap(f.chest + f.neck)) < 0.4, `${deg}: ${wrap(f.chest + f.neck)}`); }
    assert.ok(l.every((f) => Math.abs(f.neck) <= NECK + 1e-6));
    for (let i = 1; i < l.length; i++) assert.ok(Math.abs(l[i].neck - l[i - 1].neck) < 0.2, 'no jerk');
  }
});

test('carried along facing the other way (a train), nobody stares over the shoulder', () => {
  assert.ok(film(4, () => ({ v: [0, 15], chest: Math.PI, head: Math.PI })).every((f) => Math.abs(f.neck) < 0.01));
});

// A rider of the game's own physics off a drop, the key held until `turns` half turns are done; the chest of a skier faces
// along the skis, a boarder's towards the front foot (whichever end that is)
function jump(P, board, side, turns) {
  const slope = 0.3, height = (x, z) => (z < 30 ? -slope * z : -slope * z - 5 - 0.12 * Math.min(20, z - 30)), r = createRider(0, 0, 0, 0), g = new Gaze(0.3), out = [];
  r.vz = 13; r.vy = -13 * slope; let back = 0, was = r.heading, half = 0;
  for (let t = 0; t < 7; t += DT) {
    const spinning = r.airborne && r.air.time > 0.1 && Math.abs(r.air.spin) < turns * Math.PI - 0.75; if (r.airborne) half = Math.round(r.air.spin / Math.PI);
    for (let i = 0; i < 2; i++) stepRider(r, { steer: 0, tuck: 0, brake: 0, spin: spinning ? side : 0, flip: 0, grab: spinning }, DT / 2, height, P);
    assert.equal(r.crashT, 0, 'lands');
    back = backwards(back, r, DT);
    const chest = r.heading - (board ? 1.0 + 1.14 * back : 0), spin = (r.heading - was) / DT; was = r.heading;
    const neck = g.step(DT, { v: [r.vx, r.vz], chest, head: chest, spin, toTurn: turnToCome(r, height), riding: true });
    out.push({ t, up: r.airborne, air: r.air?.time || 0, neck, off: wrap(chest + neck - Math.atan2(r.vx, r.vz)) });
  }
  return { out, half: Math.abs(half), back };
}
for (const [name, P, board] of [['skis', FREE_SKI_PARAMS, false], ['a board', FREE_BOARD_PARAMS, true]]) for (const turns of [1, 2, 3]) {
  test(`${turns * 180}° on ${name} with the game's physics: the eyes on the landing as it comes, and down the way after it`, () => {
    for (const side of [1, -1]) {
      const { out, half, back } = jump(P, board, side, turns), air = out.filter((f) => f.up && f.air > 0.05), down = out.indexOf(air.at(-1)) + 1;
      assert.equal(half, turns, 'turned as far as meant'); assert.ok(Math.abs(back - (turns % 2)) < 0.05, 'backwards after an odd one');
      // (backwards on skis a neck gets no further than over the shoulder; nor at touch-down, the shoulders not round yet)
      const most = !board && turns % 2 ? Math.PI - NECK + 0.35 : 0.5;
      for (const f of [out[down - 1], ...out.slice(down + 40, down + 150)]) assert.ok(Math.abs(f.off) < most || (f === out[down - 1] && Math.abs(f.neck) > 1), `side ${side}, ${(f.t - out[down].t).toFixed(2)} s after: ${f.off.toFixed(2)} off the way, neck ${f.neck.toFixed(2)}`);
      const late = out.slice(down + 60, down + 150); assert.ok(late.every((f) => Math.sign(f.neck) === Math.sign(late[0].neck) || Math.abs(f.neck) < 0.4), 'over one shoulder, not to and fro');
      for (let i = 1; i < out.length; i++) assert.ok(Math.abs(out[i].neck - out[i - 1].neck) < 0.25, 'no jerk');
    }
  });
}

test('which way a chest faces holds from bent back to a deep tuck down a slope', () => {
  for (const yaw of [-2.5, 0.4, 3]) for (const pitch of [-0.8, 0, 1.2, 1.7, 1.95]) assert.ok(Math.abs(wrap(facing(qmul(qaxis([0, 1, 0], yaw), qaxis([1, 0, 0], pitch))) - yaw)) < 1e-6, `${yaw} ${pitch}`);
});

// A whole body that travels along +z, its pelvis bent forward by pitch(t) and everything facing `yaw` off the way; → where the head faces
function travel({ v, dts, pitch = () => 0, yaw = 0.6, look = 0 }) {
  const N = 15, bind = Array.from({ length: N }, (_, i) => ({ x: i > 2 ? 0.1 * (i % 2 ? 1 : -1) : 0, y: [0.96, 1.12, 1.52, 1.4, 1.15, 1.4, 1.15][i] ?? 0.4, z: 0 })), rig = { s: 1, bind, pose: new Float32Array(N * 8) }, S = new Supple(0.3), out = [];
  let z = 0, t = 0;
  for (const dt of dts) {
    z += v * dt; t += dt;
    for (let b = 0; b < N; b++) { // (the head level, the trunk bent)
      const q = b === 2 ? qaxis([0, 1, 0], yaw) : qmul(qaxis([0, 1, 0], yaw), qaxis([1, 0, 0], pitch(t))); rig.pose.set(q, b * 8);
      rig.pose.set([0, 0, z], b * 8 + 4);
    }
    rig.look = look; S.step(rig, dt); out.push(facing([...rig.pose.subarray(16, 20)]));
  }
  return out;
}
const steady = (n, dt = DT) => Array(n).fill(dt), jumps = (l) => Math.max(...l.slice(1).map((x, i) => Math.abs(wrap(x - l[i]))));

test('a frame that hangs, or few frames at speed, does not let go of the way', () => {
  const l = travel({ v: 20, dts: [...steady(120), 0.1, ...steady(30)] }); assert.ok(jumps(l.slice(100)) < 0.1, `jumps ${jumps(l.slice(100))}`);
  assert.ok(Math.abs(travel({ v: 32, dts: steady(80, 0.05) }).at(-1)) < 0.3);
});
test('in a tuck down a steep slope the eyes stay on the way; a somersault does not jerk the head', () => {
  for (const p of [1.2, 1.3, 1.45]) assert.ok(Math.abs(travel({ v: 20, dts: steady(180), pitch: () => p }).at(-1)) < 0.35, `bent ${p}`);
  const flip = travel({ v: 12, dts: steady(200), pitch: (t) => Math.max(0, Math.min(2 * Math.PI, (t - 1.5) * 6)) }); assert.ok(jumps(flip.slice(60)) < 0.25, `jumps ${jumps(flip.slice(60))}`);
});
test('who looks at somebody as they run keeps looking at them', () => {
  assert.ok(Math.abs(travel({ v: 5, dts: steady(180), look: 1 }).at(-1) - 0.6) < 0.08);
});
