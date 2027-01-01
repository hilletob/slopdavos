// js/character/hockey.js
// An ice hockey player's movements, for the match (js/missions-hockey.js) and the studio: the skating stroke with crossovers in
// a turn, the puck led with the shoulders turning after the hands, the wind-up and the shot out of the hips, the poke with one
// hand, the stop with the skates across, a check taken, the cheer. They all shoot from the right: the left hand on the
// stick's end, the right one down the shaft; on the backhand the hands stay and the trunk turns.
import * as THREE from 'three/webgpu';
import { bladeWay } from './hockey-stick.js';
import { softReach, strokes } from './moves.js';

const { sin, cos, PI, max, min, abs } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); }, mix = (a, b, k) => a + (b - a) * k;
const FOOT = 0.17; // m: the ankle over the ice, on the skate's blade
export const SHAFT = 1.3; // m from the blade's heel to the upper hand

/**
 * The body and where the blade goes, in the player's own frame (+x their left, +z ahead, on the ice). `o`: { phase (rad) and push 0 … 1 of
 * the stroke, speed 0 … 1, lean (rad, + left), turn (rad: the skates across, stopping), wind 0 … 1, swing 1 … 0 through the shot and its
 * power, poke 0 … 1, fall 0 … 1, party (s) or null, blade: [x, z] with the puck on it, else null, t: any clock }
 */
export function hockeyPose({ phase = 0, push = 0, speed = 0, lean = 0, turn = 0, wind = 0, swing = 0, power = 0.5, poke = 0, fall = 0, party = null, blade = null, t = 0 }) {
  const go = push * (1 - abs(turn) * 0.8) * (1 - fall), w = sin(phase) * go, v = sin(phase - 0.35) * go, bob = 0.03 * cos(2 * phase) * go, hurry = speed * go;
  const p = { hip: [0, 0, 0], hipR: [0, 0, 0], spine: [0, 0, 0], head: [0, 0, 0], hands: [[0, 0, 0], [0, 0, 0]], elbows: [[0.85, -0.3, -0.5], [-0.9, 0.0, -0.6]], feet: [[0, 0, 0], [0, 0, 0]], feetR: [[0, 0, 0], [0, 0, 0]], knees: [[0, 0, 1], [0, 0, 1]] };
  strokes(p, phase, 0.46);
  // (standing: the skates a little apart, the more they push the more of the stroke; into a turn the outer skate steps over the inner one)
  const cross = ease((abs(lean) - 0.14) / 0.25) * go, inner = lean > 0 ? 0 : 1;
  for (let i = 0; i < 2; i++) {
    const s = i ? -1 : 1, rest = [s * 0.15, FOOT, s * 0.05], q = phase + (i ? PI : 0), over = i !== inner ? max(0, -sin(q)) : 0, f = p.feet[i];
    for (let k = 0; k < 3; k++) { f[k] = mix(rest[k], f[k], go); p.feetR[i][k] *= go; }
    f[0] += cross * over * (lean > 0 ? 1 : -1) * 0.24; f[2] += cross * over * 0.14; f[1] += cross * max(0, sin(2 * q - PI)) * over * 0.1;
    p.feetR[i][1] += s * 0.12 * (1 - go); p.knees[i][0] = mix(s * 0.22, p.knees[i][0], go);
  }
  const low = 0.03 * speed + 0.05 * wind + 0.08 * abs(turn), led = blade ? clamp(blade[0] / 0.6, -1, 1) : -0.45, out = -led; // (out: the puck on the forehand, + to the right)
  p.hip = [-0.1 * w - 0.05 * led * (blade ? 1 : 0), 0.79 - low + bob, -0.12 - 0.02 * speed];
  p.hipR = [0.46 + 0.12 * speed, 0.12 * w - 0.08 * out, 0.08 * w];
  p.spine = [0.36 + 0.06 * speed + 0.04 * cos(2 * phase) * go, 0.2 - 0.34 * out - 0.24 * v, 0.1 * out - 0.12 * v];
  p.head = [-0.52 - 0.1 * speed + (blade ? 0.1 * (0.5 + 0.5 * sin(t * 0.9)) : 0), -0.12 + 0.36 * out + 0.12 * v, 0.03 * v]; // (now and then a glance down at the puck)
  // the blade: on the puck; else held ready ahead, going along with the stroke
  let b = blade ? [blade[0], 0.03, blade[1]] : [-0.32 - 0.2 * v * hurry - 0.04 * sin(t * 1.3), 0.03 + 0.05 * hurry * max(0, v), 1.06 + 0.06 * cos(phase) * hurry], top = blade ? [0.14 + (out > 0 ? 0.2 : 0.1) * out, 1.05 + 0.1 * max(0, led) - low, 0.25 + 0.03 * abs(led) + 0.15 * max(0, led)] : [0.18, 0.99 - low, 0.3], grip = 0.42; // (grip: the lower hand's way from the upper one, m)
  const free = [-0.5, 0.7, -0.1]; let off = 0;

  if (abs(turn) > 0.02) { // the skates across, the shoulders stay with the way; the weight back over them, the front leg bent
    const k = min(1, abs(turn) / 1.15), s = Math.sign(turn);
    p.spine[1] -= 0.5 * turn; p.head[1] -= 0.35 * turn; p.hip[1] -= 0.05 * k; p.hipR[0] -= 0.12 * k; p.hipR[2] += 0.12 * turn;
    for (let i = 0; i < 2; i++) { p.feet[i][0] += (i ? -1 : 1) * 0.07 * k; p.feet[i][2] += (i ? 1 : -1) * s * 0.1 * k; }
    if (!blade) { const c = cos(-turn * 0.8), n = sin(-turn * 0.8); b = [b[0] * c + b[2] * n, b[1], b[2] * c - b[0] * n]; }
  }
  if (wind > 0.01) { // drawn back: the shoulders away from the goal, the weight on the rear leg, the eyes stay ahead
    const e = ease(wind), a = -0.25 - 1.75 * e; b = [0.05 + sin(a) * mix(0.95, 0.98, e), 0.03 + 1.02 * e * e, cos(a) * mix(0.95, 0.9, e)];
    p.hip[0] -= 0.07 * e; p.hip[2] -= 0.03 * e; p.hipR[1] -= 0.34 * e; p.spine[1] -= 0.62 * e; p.spine[2] -= 0.1 * e; p.spine[0] -= 0.06 * e; p.head[1] += 0.92 * e; p.head[2] += 0.08 * e;
    top = [mix(top[0], 0.02, e), mix(top[1], 1.13, e), mix(top[2], 0.3, e)]; grip = mix(grip, 0.6, e);
    p.feet[0][2] += 0.12 * e; p.feet[1][2] -= 0.1 * e; p.feet[0][0] += 0.05 * e; p.feet[1][0] -= 0.05 * e;
    p.elbows[0] = [mix(p.elbows[0][0], 0.75, e), mix(p.elbows[0][1], -0.9, e), mix(p.elbows[0][2], 0.25, e)]; // (the arm lies across the chest: its elbow hangs down)
  }
  if (swing > 0.01) { // through the puck and up after it, the weight onto the front leg, the rear skate leaves the ice
    const e = 1 - swing, k = 0.35 + 0.65 * power, on = ease(e / 0.45), hold = (1 - ease((e - 0.55) / 0.45)) * (1 - ease(wind)), // (out of what is left of the wind-up)
      a = mix(-1.1 * k, 0.5 * k, on), far = 1.04 + 0.86 * k * ease((e - 0.04) / 0.3), rise = (0.12 + 0.95 * k) * ease((e - 0.16) / 0.45) * hold;
    b = [mix(b[0], sin(a) * far, hold), 0.03 + rise, mix(b[2], cos(a) * far, hold)]; // (the arms and the stick reach out after the puck)
    const h = hold * k;
    p.hip[0] += 0.08 * on * h; p.hip[2] += 0.07 * on * h; p.hipR[1] += mix(-0.3, 0.38, on) * h; p.spine[1] += mix(-0.6, 0.62, on) * h; p.spine[2] += 0.12 * on * h; p.head[1] -= mix(-0.8, 0.8, on) * h;
    top = [mix(top[0], 0.2, on * hold), top[1] + 0.02 * rise, mix(top[2], 0.62, on * hold)]; grip = mix(grip, 0.44, hold);
    p.feet[0][2] += 0.12 * h; p.feet[1][2] -= 0.24 * on * h; p.feet[1][1] += 0.2 * on * h * power; p.feetR[1][0] += 0.7 * on * h * power;
  }
  if (poke > 0.01) { // one hand and the whole length of the stick
    const e = ease(poke); b = [mix(b[0], -0.12, e), 0.03, mix(b[2], 2.05, e)]; top = [mix(top[0], 0.16, e), mix(top[1], 0.76, e), mix(top[2], 0.74, e)]; off = e;
    p.hip[1] -= 0.09 * e; p.hip[2] += 0.05 * e; p.hipR[0] += 0.12 * e; p.hipR[1] -= 0.2 * e; p.spine[0] += 0.16 * e; p.spine[1] -= 0.3 * e; p.head[0] -= 0.22 * e; p.head[1] += 0.45 * e; p.feet[0][2] += 0.2 * e; p.feet[1][2] -= 0.22 * e;
  }
  if (fall > 0.01) { // a check taken: down on one knee, a hand on the ice
    const e = ease(fall), r = 0.05 * sin(t * 9) * e; p.hip = [mix(p.hip[0], 0.04, e), mix(p.hip[1], 0.5, e), mix(p.hip[2], -0.08, e)]; p.hipR = [mix(p.hipR[0], 0.5, e), p.hipR[1] * (1 - e), 0.12 * e + r]; p.spine = [mix(p.spine[0], 0.55, e), mix(p.spine[1], -0.25, e), 0.14 * e + r]; p.head = [mix(p.head[0], -0.1, e), p.head[1] * (1 - e), -0.15 * e];
    p.feet[0] = [mix(p.feet[0][0], 0.2, e), FOOT, mix(p.feet[0][2], 0.26, e)]; p.feet[1] = [mix(p.feet[1][0], -0.13, e), mix(p.feet[1][1], 0.15, e), mix(p.feet[1][2], -0.5, e)]; p.feetR[1] = [mix(p.feetR[1][0], 1.0, e), 0, 0]; p.knees[1] = [-0.1, -0.5 * e, 1];
    b = [mix(b[0], 0.62, e), 0.03, mix(b[2], 0.95, e)]; top = [mix(top[0], 0.4, e), mix(top[1], 0.55, e), mix(top[2], 0.35, e)]; off = max(off, e); free[0] = mix(free[0], -0.36, e); free[1] = mix(free[1], 0.1, e); free[2] = mix(free[2], 0.42, e);
  }
  if (party !== null) { // gliding on both skates, the stick up in both hands, a jump of joy now and then
    const j = max(0, sin(party * 1.1)) ** 4; p.hip = [0.02 * sin(party), 0.93 + 0.05 * j, -0.02]; p.hipR = [0.05 - 0.08 * j, 0.1 * sin(party * 0.55), 0]; p.spine = [-0.1 - 0.06 * j, 0.14 * sin(party * 0.55), 0.05 * sin(party)]; p.head = [-0.22, 0, 0];
    p.feet = [[0.14, FOOT + 0.05 * j, 0.05], [-0.14, FOOT + 0.05 * j, -0.05]]; p.feetR = [[0.25 * j, 0.1, 0], [0.25 * j, -0.1, 0]]; p.elbows = [[1, 0.1, 0.3], [-1, 0.1, 0.3]];
    const y = 1.86 + 0.08 * sin(party * 2) + 0.05 * j; top = [0.36, y + 0.04, 0.16]; b = [-1.0, y + 0.08, 0.18]; grip = 0.64;
  }
  // (one skate always carries; the frame leans, the ice does not)
  const over = party === null ? min(p.feet[0][1], p.feet[1][1]) - (fall > 0.01 ? min(FOOT, p.feet[1][1]) : FOOT) : 0;
  for (const f of p.feet) f[1] = (f[1] - over + f[0] * sin(lean)) / cos(lean);
  return { ...p, blade: b, top, grip, off, free };
}

const toward = (a, b, k) => (Array.isArray(b) ? b.map((v, i) => toward(a[i], v, k)) : a + (b - a) * k);
/** The pose `p` a moment after the one before (kept in `f`): no wind-up, shot or cheer sets in from one picture to the next */
function eased(f, p, party, dt) {
  const { blade, ...body } = p, m = f.eased; // (the blade has its own pace)
  if (!m || !(dt > 0) || dt > 0.25) { f.eased = { body, party, since: 9 }; return p; }
  m.since = m.party === party ? m.since + dt : 0; m.party = party;
  const k = 1 - Math.exp(-dt / (0.035 + 0.1 * (1 - ease(m.since / 0.6)))), out = {};
  for (const key of Object.keys(body)) out[key] = toward(m.body[key], body[key], k);
  m.body = out;
  return { ...out, blade };
}

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _t = new THREE.Vector3(), _e = new THREE.Vector3(), _d = new THREE.Vector3(), _b = new THREE.Vector3(), _w = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), AHEAD = new THREE.Vector3(0, 0, 1);
/**
 * `f` (a js/mission-people.js Poser with { blade: Vector3 }) posed at (x, y: the ice, z), looking `yaw`, as hockeyPose(o). `puck`: where the blade
 * is held to (world), else it goes where the pose has it, `quick` 1/s. → the stick: { blade, top } (world), rig.extra: the gloves round it
 */
export function poseHockeyPlayer(f, x, y, z, yaw, o, puck, dt, quick = 26) {
  const { rig } = f, s = rig.s, c = cos(yaw), n = sin(yaw), turn = o.turn || 0;
  // (the puck in the frame of the way they look, not of the skates that go across)
  const local = puck ? [((puck.x - x) * c - (puck.z - z) * n) / s, ((puck.x - x) * n + (puck.z - z) * c) / s] : null;
  const p = eased(f, hockeyPose({ ...o, blade: local }), (o.party ?? null) !== null, dt);
  Object.assign(rig, { x, z, yaw, placed: true, gait: 0, run: 0, speed: 0, gaze: false }); // (the eyes: on the puck and the goal, as the pose has them)
  _q.setFromAxisAngle(UP, yaw); _q2.copy(_q);
  _q.setFromAxisAngle(UP, yaw + turn).multiply(_q3.setFromAxisAngle(AHEAD, -(o.lean || 0)));
  f.strike(p, x, y, z, _q); rig.pelvisY = y + p.hip[1] * s;
  const at = (v, out) => out.set(v[0] * s, v[1], v[2] * s).applyQuaternion(_q2).add(_w.set(x, y, z));
  if (puck && !(o.wind > 0.05) && !(o.poke > 0)) { // (the puck at the middle of the blade, before its hollow side on the forehand, behind it on the backhand)
    at([p.top[0], p.top[1] * s, p.top[2]], _t); bladeWay(puck, _t, n, c, _d); const face = 0.042 * Math.tanh((0.15 - local[0]) * 9);
    _b.copy(puck).addScaledVector(_d, -0.17); _b.x -= _d.z * face; _b.z += _d.x * face;
  } else at(p.blade, _b);
  // (a puck come to them or gone: the stick sets off after it; out of the wind-up it gathers way as well)
  const back = o.wind > 0.01; if (f.led !== !!puck) { f.led = !!puck; f.ledFor = 0; } else if (f.drawn && !back) f.ledFor = 0.09; else f.ledFor += dt; f.drawn = back;
  quick *= 0.12 + 0.88 * ease(min(1, f.ledFor / 0.3));
  if (f.blade.distanceToSquared(_b) > 9) f.blade.copy(_b); else f.blade.lerp(_b, min(1, dt * quick));
  // the upper hand on the line, as far from the blade as the stick is long (no further than the arm gives), the lower one down the shaft
  const top = at([p.top[0], p.top[1] * s, p.top[2]], _t); _d.subVectors(top, f.blade); const L = min(SHAFT, _d.length()); _d.normalize(); top.copy(f.blade).addScaledVector(_d, L);
  const a = f.stick ??= { blade: f.blade, top: new THREE.Vector3(), along: [0, 1, 0] };
  a.top.copy(softReach(f, 0, top, _e.set(...p.elbows[0]).applyQuaternion(_q2)));
  _d.subVectors(a.top, f.blade).normalize(); a.along[0] = _d.x; a.along[1] = _d.y; a.along[2] = _d.z;
  const lower = _t.copy(a.top).addScaledVector(_d, -p.grip); if (p.off > 0.001) lower.lerp(at([p.free[0], p.free[1] * s, p.free[2]], _e), p.off);
  softReach(f, 1, lower, _e.set(...p.elbows[1]).applyQuaternion(_q2));
  // (both thumbs towards the blade; the free hand open)
  const round = { along: a.along, bend: 0.55 }, open = p.off > 0.5; rig.extra = { hand: [round, open ? null : round], curl: [0.92, open ? 0.3 : 0.92], thumb: [0.7, open ? 0.2 : 0.7] };
  return a;
}
