// js/character/moves.js
// Movements of the people beyond the gaits of PersonRig: poses for sports and moments as functions of time, in the terms of
// js/mission-people.js POSES (hip, trunk, hands, feet as targets, struck with a Poser), and Life: what a body does by
// itself on top of any pose: breathing, wrists that lag behind the arms, fingers that open and close.
import { CONTROL, qaxis, qinv, qlerp, qmul, qrot } from './skeleton.js';

const { sin, cos, PI, max, min, abs, floor } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); }, mix = (a, b, k) => a + (b - a) * k;
/** Between keys [[time, value] …] (value: number or list), eased; repeats after `loop` seconds */
export function keyed(list, t, loop = 0) {
  const T = loop ? ((t % loop) + loop) % loop : t;
  let i = 0; while (i < list.length - 2 && T > list[i + 1][0]) i++;
  const [a, x] = list[i], [b, y] = list[i + 1], k = smooth((T - a) / (b - a || 1)), at = (p, q) => (Array.isArray(p) ? p.map((v, n) => at(v, q[n])) : mix(p, q, k));
  return at(x, y);
}
/** Through keys [[time, …numbers] …] without a stop at any of them, and without overshooting; held before and after */
export function flow(list, t) {
  const n = list.length, last = list[n - 1]; if (t <= list[0][0]) return list[0].slice(1); if (t >= last[0]) return last.slice(1);
  let i = 0; while (t > list[i + 1][0]) i++;
  const h = list[i + 1][0] - list[i][0], u = (t - list[i][0]) / h, slope = (k, c) => (list[k + 1][c] - list[k][c]) / (list[k + 1][0] - list[k][0]);
  const at = (k, c) => { if (k === 0 || k === n - 1) return 0; const a = slope(k - 1, c), b = slope(k, c); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); };
  return list[i].slice(1).map((y, k) => { const c = k + 1, y1 = list[i + 1][c]; return y + (y1 - y) * u * u * (3 - 2 * u) + h * u * (1 - u) * (at(i, c) * (1 - u) - at(i + 1, c) * u); });
}
const base = () => ({ hip: [0, 0.94, 0], hipR: [0.03, 0, 0], spine: [0.03, 0, 0], head: [0, 0, 0], hands: [[0.27, 0.86, 0.08], [-0.27, 0.86, 0.08]], elbows: [[0.4, -0.2, -1], [-0.4, -0.2, -1]], feet: [[0.11, 0.08, 0], [-0.11, 0.08, 0]], feetR: [[0, 0.14, 0], [0, -0.14, 0]], knees: [[0.12, 0, 1], [-0.12, 0, 1]] });

/** On a skateboard, facing across it (the way they go: +x): pumping, crouching, now and then an ollie. → { …pose, lift, tilt } */
export function skateboarding(t) {
  const u = (t % 5) / 5 * 5, crouch = keyed([[0, 0.25], [1.6, 0.3], [2.35, 1], [2.55, 0], [2.9, 0.75], [3.35, 0.5], [3.8, 0.25], [5, 0.25]], u), lift = u > 2.5 && u < 3.12 ? 4 * 0.46 * ((u - 2.5) / 0.62) * (1 - (u - 2.5) / 0.62) : 0, tilt = keyed([[0, 0], [2.42, 0], [2.6, 0.55], [2.82, 0], [3.0, -0.06], [3.2, 0], [5, 0]], u);
  const sway = sin(t * 2.1) * 0.05, up = lift > 0 ? 0.3 * sin(((u - 2.5) / 0.62) * PI) : 0, p = base(), y = 0.105 + 0.08;
  p.hip = [0.01 + sway * 0.4, y + 0.76 - 0.24 * crouch - up * 0.5, -0.06 - 0.08 * crouch]; p.hipR = [0.12 + 0.45 * crouch, 0.34, sway]; p.spine = [0.1 + 0.3 * crouch, 0.3, -sway]; p.head = [-0.05 - 0.42 * crouch, 0.72, 0];
  p.hands = [[0.56, 1.12 + up * 0.7 - 0.1 * crouch + sway, 0.16], [-0.52, 1.1 + up * 0.8 - 0.16 * crouch - sway, 0.2]]; p.elbows = [[0.4, -0.8, -0.4], [-0.4, -0.8, -0.4]];
  p.feet = [[0.23, y + tilt * 0.2, 0.0], [-0.27, y - tilt * 0.12, 0.01]]; p.feetR = [[0, 0.3, tilt * 0.6], [0.12 * crouch, -0.05, tilt * 0.6]]; p.knees = [[0.35, 0, 1], [-0.28, 0, 1]];
  return { ...p, lift, tilt };
}
/** On a sledge, steering with the feet, leaning back; `turn`: -1 … 1 */
export function sledging(t) {
  const turn = sin(t * 0.9), j = 0.008 * sin(t * 23) + 0.006 * sin(t * 31), p = base();
  p.hip = [0, 0.4 + j, -0.12]; p.hipR = [-0.34, 0, -turn * 0.1]; p.spine = [0.3, turn * 0.16, -turn * 0.08]; p.head = [0.02, turn * 0.2, turn * 0.06];
  p.hands = [[0.2, 0.33 + j, -0.18], [-0.2, 0.33 + j, -0.18]]; p.elbows = [[0.8, 0.1, -0.7], [-0.8, 0.1, -0.7]];
  const dig = [max(0, turn), max(0, -turn)]; p.feet = [0, 1].map((i) => { const s = i ? -1 : 1; return [s * (0.2 + 0.05 * dig[i]), 0.19 - 0.09 * dig[i], 0.62 - 0.05 * dig[i]]; }); p.feetR = [[-0.5, 0.2, 0], [-0.5, -0.2, 0]]; p.knees = [[0.35, 1, 0.3], [-0.35, 1, 0.3]];
  return { ...p, turn };
}
/** The crawl, face down along +z, the water's surface at `y` */
export function swimming(t, y = 1) {
  const w = t * 2 * PI * 0.62, roll = -0.55 * sin(w - 0.2), p = base(), breath = clamp(-sin(w - 0.5) * 1.8 - 0.6, 0, 1) * smooth(2 * sin(w / 2 + 0.4) + 0.2);
  p.hip = [0, y - 0.1, -0.1]; p.hipR = [PI / 2 - 0.06, roll * 0.35, 0]; p.spine = [-0.1, roll * 0.6, 0.06 * cos(w)]; p.head = [-0.22, breath * 1.05 - roll * 0.7, 0];
  // each hand in at the front, down and back under the body, out by the hip and forward over the water, the elbow high
  p.hands = [0, 1].map((i) => { const s = i ? -1 : 1, a = w + (i ? PI : 0), c = cos(a), h = -sin(a); return [s * (0.2 + 0.34 * max(0, h) - 0.1 * max(0, -h)), y - 0.03 + (h > 0 ? 0.17 * h : 0.5 * h), 0.42 + 0.62 * c + 0.06 * max(0, h)]; });
  p.elbows = [0, 1].map((i) => { const s = i ? -1 : 1, up = -sin(w + (i ? PI : 0)); return [s, 0.5 + 0.9 * smooth(up * 1.2 + 0.4), -0.1]; });
  p.feet = [0, 1].map((i) => [i ? -0.07 : 0.07, y - 0.13 + 0.12 * sin(w * 3 + (i ? PI : 0)), -0.93]); p.feetR = [[PI / 2 + 0.85, 0, 0], [PI / 2 + 0.85, 0, 0]]; p.knees = [[0.05, -1, 0], [-0.05, -1, 0]];
  return p;
}
/** On a wakeboard behind the boat: across the board, leaning against the line, cutting left and right */
export function wakeboarding(t) {
  const cutT = sin(t * 1.1), low = 0.5 + 0.3 * cos(t * 2.2), p = base(), y = 0.13;
  p.hip = [-0.14, y + 0.68 - 0.12 * low, -0.1 - 0.12 * cutT]; p.hipR = [0.12 - 0.1 * cutT, 0.5, 0.2]; p.spine = [0.16, 0.42, 0.03]; p.head = [-0.08, 0.5, -0.12];
  p.hands = [[0.42, 0.98, 0.2], [0.34, 0.97, 0.36]]; p.elbows = [[0.1, -1, -0.5], [-0.2, -1, 0.4]];
  p.feet = [[0.28, y, 0], [-0.28, y, 0]]; p.feetR = [[0, 0.25, 0], [0, -0.15, 0]]; p.knees = [[0.3, 0, 1], [-0.22, 0, 1]];
  return { ...p, cut: cutT };
}
/** Dancing on the spot, 116 beats a minute */
export function dancing(t) {
  const b = t * 116 / 60, w = b * PI, side = sin(w), dip = abs(cos(w)), bar = floor(b / 8) % 3, p = base(), step = sin(w / 2);
  p.hip = [0.075 * side, 0.925 - 0.05 * dip, 0]; p.hipR = [0.05, 0.22 * side, -0.12 * side]; p.spine = [0.06 + 0.05 * dip, -0.42 * side, 0.16 * side]; p.head = [0.05 * cos(w * 2), 0.2 * side, -0.06 * side];
  const up = [[[0.36, 1.12, 0.26], [-0.36, 1.12, 0.26]], [[0.42, 1.66, 0.14], [-0.42, 1.66, 0.14]], [[0.46, 1.3, 0.2], [-0.3, 1.0, 0.28]]][bar], next = [[[0.42, 1.66, 0.14], [-0.42, 1.66, 0.14]], [[0.46, 1.3, 0.2], [-0.3, 1.0, 0.28]], [[0.36, 1.12, 0.26], [-0.36, 1.12, 0.26]]][bar], k = smooth(((b % 8) - 7));
  p.hands = up.map((h, i) => h.map((v, n) => mix(v, next[i][n], k) + [0.09 * side, 0.09 * sin(w + (i ? PI : 0)), 0.07 * cos(w + i)][n])); p.elbows = [[0.8, -0.7, -0.3], [-0.8, -0.7, -0.3]];
  const lift = [max(0, -step), max(0, step)].map((x) => x ** 2);
  p.feet = [[0.17 + 0.05 * side, 0.08 + 0.07 * lift[0], 0.04 * side], [-0.17 + 0.05 * side, 0.08 + 0.07 * lift[1], -0.04 * side]]; p.feetR = [[0.2 * lift[0], 0.25, 0], [0.2 * lift[1], -0.25, 0]]; p.knees = [[0.25, 0, 1], [-0.25, 0, 1]];
  return p;
}
/** Jumping for joy, the arms up */
export function cheering(t) {
  const u = t % 0.86 / 0.86, air = u > 0.32 ? sin(((u - 0.32) / 0.68) * PI) : 0, low = u < 0.32 ? sin((u / 0.32) * PI) : 0, p = base(), y = 0.2 * air;
  p.hip = [0, 0.94 - 0.15 * low + y, -0.05 * low]; p.hipR = [0.05 + 0.25 * low, 0, 0]; p.spine = [-0.06 + 0.12 * low, 0.08 * sin(t * 2), 0]; p.head = [-0.18, 0, 0];
  const arm = 0.5 - 0.5 * cos((u - 0.2) * 2 * PI), aside = sin(t * 2.6);
  p.hands = [[0.36 - 0.05 * aside, 1.66 + 0.26 * arm + y, 0.14 - 0.05 * arm], [-0.36 - 0.05 * aside, 1.7 + 0.22 * arm + y, 0.16 - 0.05 * arm]]; p.elbows = [[1, 0, 0.1], [-1, 0, 0.1]];
  p.feet = [[0.13, 0.08 + y + 0.03 * air, -0.05 * air], [-0.13, 0.08 + y + 0.05 * air, -0.1 * air]]; p.feetR = [[0.6 * air, 0.15, 0], [0.7 * air, -0.15, 0]];
  return p;
}
/** Waving with the right hand */
export function waving(t, up = smooth(t * 2.2)) {
  const p = base(), w = sin(t * 8.4), in1 = smooth(up);
  const slow = sin(t * 1.9), late = sin(t * 8.4 - 0.7);
  p.hip = [(0.045 + 0.012 * slow) * in1, 0.938, 0]; p.hipR = [0.02, 0.05 * slow * in1, (-0.05 - 0.012 * slow) * in1]; p.spine = [0.02 * slow * in1, (0.12 + 0.05 * late) * in1, (0.1 + 0.035 * late) * in1]; p.head = [-0.05 * in1, (-0.08 - 0.03 * slow) * in1, (-0.03 - 0.03 * late) * in1]; p.hands[0][2] += 0.03 * late * in1; p.knees[0] = [0.2, 0, 1];
  p.hands[1] = [mix(-0.27, -0.4 - 0.075 * w, in1), mix(0.86, 1.72, in1), mix(0.08, 0.17, in1) + 0.12 * in1 * (1 - in1) * 4]; p.elbows[1] = [-1, -0.7, mix(-1, 0, in1)];
  return { ...p, w };
}
/** On a chair, now and then moving a little */
export function sitting(t) {
  const p = base(), l = sin(t * 0.5) * 0.02, fore = keyed([[0, 0], [4, 0], [5.2, 1], [9, 1], [10.2, 0], [15, 0]], t, 15), look = keyed([[0, 0], [2, 0.45], [4, 0.4], [5, -0.1], [8, -0.4], [9.6, -0.35], [10.6, 0.1], [15, 0]], t, 15), hand = keyed([[0, 0], [11, 0], [11.8, 1], [13.2, 1], [14, 0], [15, 0]], t, 15);
  p.hip = [l, 0.545, -0.08]; p.hipR = [-0.06 + 0.12 * fore, 0, 1.5 * l]; p.spine = [0.1 + 0.16 * fore + 0.02 * sin(t * 1.4), 0.22 * look, -2.4 * l]; p.head = [0.02 - 0.2 * fore + 0.03 * sin(t * 0.9), 0.8 * look, 1.5 * l];
  p.hands = [[0.12 - 0.03 * fore, 0.62 + 0.012 * sin(t * 1.1), 0.3 + 0.07 * fore], [-0.13 - 0.09 * hand, 0.62 + 0.2 * hand + 0.03 * hand * sin(t * 6), 0.28 + 0.06 * fore + 0.08 * hand]]; p.elbows = [[0.8, -0.3, -0.7], [-0.8, -0.3, -0.7]]; p.feet = [[0.13, 0.08, 0.4], [-0.14, 0.08, 0.34]]; p.feetR = [[0, 0.16, 0], [0, -0.16, 0]]; p.knees = [[0.12, 1, 0.8], [-0.12, 1, 0.8]];
  return p;
}
/** The head of a posed rig turned as the quaternion `q` (world), on the neck where it is */
export function headTo(poser, q) {
  const rig = poser.rig, a = rig.pose, o = CONTROL.HEAD * 8, j = rig.bind[CONTROL.HEAD], J = [j.x, j.y, j.z], was = qrot([...a.subarray(o, o + 4)], J), now = qrot(q, J);
  a.set(q, o); for (let k = 0; k < 3; k++) a[o + 4 + k] += (was[k] - now[k]) * rig.s;
}
const SWING = [ // s · the hands · the club's way · the pelvis' and the chest's turn · bent forward · the hips aside and up · the back heel
  [1.1, 0.03, 0.72, 0.37, 0.05, -0.66, 0.75, 0, 0, 0.44, 0, 0.855, 0], [1.55, -0.42, 0.9, 0.42, -0.98, -0.05, 0.2, -0.16, -0.55, 0.44, -0.02, 0.855, 0], [1.86, -0.6, 1.24, 0.3, -0.3, 0.94, 0.02, -0.42, -1.1, 0.43, -0.035, 0.855, 0], [2.2, -0.37, 1.63, 0.02, 0.86, 0.12, -0.45, -0.72, -1.55, 0.42, -0.04, 0.86, 0],
  [2.3, -0.4, 1.6, 0.03, 0.84, 0.2, -0.46, -0.55, -1.5, 0.42, -0.01, 0.855, 0], [2.43, -0.5, 1.17, 0.26, -0.45, 0.85, -0.2, -0.08, -0.95, 0.44, 0.04, 0.845, 0.05], [2.51, -0.24, 0.82, 0.38, -0.96, -0.12, 0.18, 0.25, -0.35, 0.45, 0.06, 0.85, 0.15], [2.56, 0.05, 0.73, 0.38, 0.03, -0.67, 0.74, 0.5, 0.05, 0.44, 0.07, 0.865, 0.25],
  [2.63, 0.4, 0.86, 0.42, 0.92, -0.25, 0.28, 0.75, 0.5, 0.4, 0.085, 0.875, 0.4], [2.76, 0.6, 1.26, 0.3, 0.4, 0.9, 0.05, 1.05, 1.05, 0.3, 0.1, 0.89, 0.7], [2.98, 0.47, 1.62, 0.06, -0.55, 0.45, -0.7, 1.35, 1.55, 0.14, 0.12, 0.915, 0.95], [3.25, 0.42, 1.65, -0.03, -0.62, -0.28, -0.72, 1.45, 1.7, 0.08, 0.13, 0.925, 1], [4.5, 0.42, 1.64, -0.03, -0.62, -0.28, -0.72, 1.42, 1.66, 0.08, 0.13, 0.925, 1],
  [5.2, 0.34, 1.12, 0.4, 0.1, 0.8, 0.6, 0.6, 0.6, 0.2, 0.06, 0.91, 0.3], [5.75, 0.03, 0.74, 0.37, 0.05, -0.62, 0.78, 0, 0, 0.42, 0, 0.86, 0], [6, 0.03, 0.72, 0.37, 0.05, -0.66, 0.75, 0, 0, 0.44, 0, 0.855, 0]
];
const FACE = [[1.1, 1, 0, 0], [1.55, 0.15, 0.2, 1], [1.86, 0.25, 0.1, 1], [2.2, 0.31, 0.58, 0.75], [2.3, 0.31, 0.58, 0.75], [2.43, 0.25, 0.1, 1], [2.5, 0.35, 0.1, 0.95], [2.56, 1, 0, 0], [2.63, 0.35, 0.1, -0.95], [2.76, 0.1, 0.05, -1], [2.98, 0.09, -0.81, -0.59], [3.25, 0.49, -0.86, -0.09], [4.5, 0.49, -0.86, -0.09], [5.2, 0.7, -0.3, -0.6], [5.75, 1, 0, 0], [6, 1, 0, 0]]; // where the club's face looks
/** A golfer's full swing, facing +z, the target on their left (struck at 2.56 of 6 s): → { pose, lean, head: quaternions, hands: [l, r], dir: the club's } */
export function golfing(time) {
  const t = time % 6, [gx, gy, gz, dx, dy, dz, turnP, turnC, bend, aside, high, heel] = flow(SWING, t), l = Math.hypot(dx, dy, dz), dir = [dx / l, dy / l, dz / l], face = flow(FACE, t), waggle = t < 1 ? 0.035 * sin(t * 7) * sin(t * PI) : 0;
  const lean = qaxis([1, 0, 0], bend), p = base(), after = smooth((t - 2.62) / 0.5) * (1 - smooth((t - 4.7) / 0.7));
  p.hip = qrot(qinv(lean), [aside, high, -0.13 + 0.2 * (0.44 - bend)]); p.hipR = [0, turnP, 0]; p.spine = [0.2 * (1 - min(1, abs(turnC))), turnC - turnP, 0.05 * after];
  p.feet = [[0.21, 0.08, 0], [-0.21 + 0.05 * heel, 0.08 + 0.09 * heel, 0.02 + 0.04 * heel]]; p.feetR = [[0, 0.3, 0], [0.95 * heel, -0.12 + 0.75 * heel, 0]]; p.knees = [[0.2, 0, 1], [-0.2 + 0.7 * heel, 0, 1]]; 
  // (the elbows go round with the chest, the one whose arm crosses it held out before it)
  p.elbows = [1, -1].map((k) => { const x = k * 0.35, z = -0.1 + 1.0 * smooth((-k * turnC) / 1.1), c = cos(turnC), n = sin(turnC); return qrot(qinv(lean), [x * c + z * n, -0.9, -x * n + z * c]); });
  const grip = [gx + waggle, gy, gz], hands = [-0.02, 0.075].map((k) => grip.map((x, n) => x + dir[n] * k));
  // the eyes on the ball until it is gone, then after it
  return { ...p, lean, hands, dir, face, look: qmul(qaxis([0, 1, 0], mix(max(-0.3, turnC * 0.2), 1.35, after)), qaxis([1, 0, 0], mix(0.72, -0.1, after))) };
}
/** Under a paraglider, the frame at the carabiners: shifting their weight into the turn `b` (rad), the inner brake pulled, looking where it goes, the legs swinging behind */
export function gliding(t, b, late) {
  const k = clamp(b / 0.3, -1, 1), p = base(), up = keyed([[0, 0], [6, 0], [7, 1], [9, 1], [10, 0], [17, 0]], t, 17), down = keyed([[0, 0], [11, 0], [12, 1], [14.5, 1], [15.5, 0], [17, 0]], t, 17), swing = b - late, kick = sin(t * 1.15) * 0.05 + sin(t * 2.7) * 0.015;
  p.hip = [0.05 * k, -0.42 + 0.008 * sin(t * 2.1), -0.05]; p.hipR = [-0.34 + 0.04 * sin(t * 0.8), 0.1 * k, -0.2 * k]; p.spine = [0.12 + 0.05 * sin(t * 0.8 + 1) + 0.1 * down - 0.12 * up, 0.24 * k, -0.16 * k]; p.head = [0.14 - 0.72 * up + 0.42 * down, 0.75 * k * (1 - 0.5 * up), -0.12 * k];
  const pull = [1, -1].map((s) => clamp(0.24 + 0.72 * max(0, s * k) - 0.12 * max(0, -s * k) + 0.07 * sin(t * 1.9 + s) + 0.03 * sin(t * 4.3 + s * 2)));
  p.hands = [1, -1].map((s, i) => [s * (0.27 + 0.05 * pull[i]), 0.34 - 0.5 * pull[i], 0.14 + 0.05 * sin(pull[i] * PI)]); p.elbows = [[1, -0.55, -0.35], [-1, -0.55, -0.35]];
  p.feet = [1, -1].map((s) => [s * 0.11 + swing * 1.1 + 0.02 * k, -0.86 + s * kick * 0.5, 0.45 + s * kick]); p.feetR = [1, -1].map((s) => [-0.35 + s * kick * 2, s * 0.1, 0]); p.knees = [[0.12, 1, 0.8], [-0.12, 1, 0.8]];
  return { ...p, pull };
}
/** Carving on skis, `lean`: tan of the angle on the edges (+ to the left), `plant` -1 … 1 the pole, `turn`: how far the skis point off the fall line (rad, + left; the hips and the shoulders go with them and lead into the turn, the eyes further still; the planted pole's shoulder ahead): both skis cut the snow at the same angle, the inner knee bent away, the shoulders level; `poles`: which way they go from the hands. For Poser.strike with the frame tipped by that angle */
export function carving(lean, plant = 0, t = 0, turn = 0) {
  const A = Math.atan(lean), k = min(1, abs(A) / 0.65), sA = sin(A), cA = cos(A), p = base(), BOOT = 0.13, EDGE = 0.045; p.poles = [0, 0]; const chop = 0.006 * sin(t * 19) + 0.005 * sin(t * 13.3);
  // the hips over the feet, not behind them: tall between the turns, in the turn as low as the inner knee bends while the outer leg stays long
  p.hip = [0.05 * lean, 0.865 + chop - 0.07 * k + 0.02 * k * k, -0.055 - 0.02 * k]; p.hipR = [0.27 + 0.1 * k, 0.08 * lean - 0.12 * turn, 0.3 * A]; p.spine = [0.2 + 0.08 * k + chop * 2, 0.42 * lean - 0.06 * turn - 0.12 * plant, 0.36 * A]; p.head = [-0.3 - 0.1 * k, 0.32 * lean - 0.4 * turn + 0.1 * plant, 0.2 * A];
  for (let i = 0; i < 2; i++) {
    const s = i ? -1 : 1, inner = max(0, s * lean), pl = max(0, s * plant), x = s * (0.13 + 0.12 * k) + BOOT * sA, y = 0.006 + EDGE * abs(sA) + BOOT * cA;
    p.feet[i] = [x * cA - y * sA, x * sA + y * cA, 0.12 * inner - 0.03 * max(0, -s * lean)]; p.feetR[i] = [0, 0, 0]; p.knees[i] = [s * 0.05 + 0.3 * lean, 0, 1];
    p.hands[i] = [s * (0.36 - 0.04 * pl), 1.0 - 0.05 * k + s * lean * 0.2 + 0.08 * pl, 0.36 + 0.16 * pl - 0.04 * inner]; p.elbows[i] = [s * 0.8, -0.6, -0.6]; p.poles[i] = [s * 0.2, -0.75, -0.72 + 0.6 * pl];
  }
  return p;
}
const ICE = 0.09; // m from the ice up to the boot's sole
/** The feet of a skater's stroke at the phase `a` (rad): pushed out over the edge, lifted back in, gliding under the body */
export function strokes(p, a, wide) {
  for (let i = 0; i < 2; i++) {
    const s = i ? -1 : 1, q = a + (i ? PI : 0), sn = max(0, sin(q)), out = sn ** 1.3, lift = sin(q) > 0 && cos(q) < 0 ? max(0, sin(2 * q - PI)) * 0.07 : 0, glide = max(0, -sin(q));
    p.feet[i] = [s * (0.12 + wide * out - 0.05 * glide), ICE + 0.08 + lift, 0.06 - 0.3 * out + 0.08 * glide]; p.feetR[i] = [lift * 2.5, s * (0.08 + 0.5 * out), s * 0.34 * out]; p.knees[i] = [s * (0.12 + 0.35 * out), 0, 1];
  }
}
/** Skating forward with free arms: the weight goes over the gliding foot, the shoulders turn against the legs, the arms swing with them */
export function skating(t) {
  const a = t * 3.1, w = sin(a), v = sin(a - 0.35), p = base(), aside = keyed([[0, 0], [4, 0], [5, 0.5], [6.6, 0.45], [7.6, 0], [11, 0], [12, -0.4], [13, 0], [14, 0]], t, 14); strokes(p, a, 0.42);
  p.hip = [-0.12 * w, ICE + 0.77 + 0.035 * cos(2 * a), -0.09]; p.hipR = [0.4, 0.14 * w, 0.1 * w]; p.spine = [0.34 + 0.05 * cos(2 * a), -0.52 * v, -0.2 * v]; p.head = [-0.52, 0.3 * v + aside, 0.06 * v];
  for (let i = 0; i < 2; i++) { const s = i ? -1 : 1, f = s * v, on = max(0, f), off = max(0, -f); p.hands[i] = [s * (0.3 - 0.16 * on + 0.1 * off) - 0.1 * w, ICE + 0.64 + 0.32 * on ** 1.5 + 0.14 * off, 0.24 + 0.36 * f - 0.06 * off]; p.elbows[i] = [s * 0.8, -0.35, -0.8]; }
  return p;
}
/** Skating with the puck on the stick, which is shot from the left: → { …pose, blade, top, dir: the stick's way down to the blade } */
export function stickhandling(t) {
  const a = t * 2.9, w = sin(a), wide = 0.5 + 0.5 * sin(t * 0.8), u = sin(t * 4.6) * (0.55 + 0.45 * wide), soon = sin(t * 4.6 - 0.45) * (0.55 + 0.45 * wide), p = base(), up = keyed([[0, 0], [1.6, 0], [2.1, 1], [3.6, 1], [4.1, 0], [6, 0]], t, 6); strokes(p, a, 0.34);
  const blade = [0.26 + 0.38 * u, 0.03, 0.98 - 0.1 * u * u], top = [-0.13 + 0.12 * soon, ICE + 0.8 + 0.03 * u, 0.36 - 0.03 * soon], d = [0, 1, 2].map((k) => blade[k] - top[k]), l = Math.hypot(...d), dir = d.map((x) => x / l);
  p.hip = [-0.09 * w + 0.05 * soon, ICE + 0.7 + 0.03 * cos(2 * a), -0.13]; p.hipR = [0.5, 0.1 * w + 0.08 * soon, 0.07 * w]; p.spine = [0.42 + 0.04 * cos(2 * a) - 0.06 * up, -0.3 + 0.28 * soon - 0.1 * w, -0.13 * soon - 0.08 * w]; p.head = [-0.36 - 0.34 * up, 0.26 + (1 - up) * 0.2 * u - 0.16 * soon, 0.05 * soon];
  p.hands = [top.map((x, k) => x + dir[k] * 0.29), top]; p.elbows = [[1, -0.35, -0.35], [-1, 0.05, -0.6]];
  return { ...p, blade, top, dir, long: l };
}

const PALM = 0.07; // (js/mission-people.js: from the wrist to the middle of the hand)
/** A hand `t` [x, y, z] (world) kept out of the hips and the thighs of the posed rig: from a little off them on it slides round their outside */
function clear(rig, i, t) {
  const a = rig.pose, s = rig.s, C = CONTROL, side = i ? -1 : 1, J = (b) => [rig.bind[b].x, rig.bind[b].y, rig.bind[b].z], Q = (b) => [...a.subarray(b * 8, b * 8 + 4)], at = (b, x) => qrot(Q(b), x).map((v, k) => v * s + a[b * 8 + 4 + k]);
  const out = qrot(Q(C.PELVIS), [side, 0, 0]), off = (d, R) => { const m = 0.05 * s, l = Math.hypot(...d) || 1e-6; return l > R + m ? 0 : (R + m * Math.exp((l - R - m) / m)) / l - 1; };
  for (const [th, sh] of [[C.THIGH_L, C.SHIN_L], [C.THIGH_R, C.SHIN_R]]) {
    const A = at(th, J(th)), K = at(sh, J(sh)), v = K.map((x, k) => x - A[k]), u = v.reduce((n, x, k) => n + x * (t[k] - A[k]), 0) / v.reduce((n, x) => n + x * x, 0), e = clamp(u), d = t.map((x, k) => x - A[k] - v[k] * e + out[k] * 0.03 * s), k = off(d, (0.156 - 0.03 * e) * s);
    if (k > 0) t = t.map((x, n) => x + d[n] * k);
  }
  const m = C.PELVIS * 8, l = qrot(qinv(Q(C.PELVIS)), t.map((x, k) => (x - a[m + 4 + k]) / s)), low = smooth((l[1] - 0.76) / 0.08) * smooth((1.16 - l[1]) / 0.08); if (low <= 0) return t;
  const g = l[2] > 0 ? 0.17 : 0.19, e = [l[0] + side * 0.02, 0, (l[2] * 0.215) / g], k = off(e.map((x) => x * s), 0.215 * s) * low; if (k <= 0) return t;
  return at(C.PELVIS, [l[0] + e[0] * k, l[1], l[2] + l[2] * k]);
}
/** A hand to `target` (world) with the elbow towards `pole` (null: where it hangs by itself), never quite at the arm's full length (there an elbow would snap from bent to straight) nor closer to the shoulder than `least` */
export function softReach(poser, i, target, pole, least = 0) {
  const rig = poser.rig, a = rig.pose, s = rig.s, b = i ? CONTROL.UPPER_ARM_R : CONTROL.UPPER_ARM_L, o = b * 8, j = rig.bind[b], r = qrot([...a.subarray(o, o + 4)], [j.x, j.y, j.z]), S = [0, 1, 2].map((k) => r[k] * s + a[o + 4 + k]);
  const full = (0.3 + 0.255 + PALM) * s, soft = 0.07 * s, from = full - soft, d = [target.x - S[0], target.y - S[1], target.z - S[2]], l = Math.hypot(...d) || 1, to = l > from ? full * 0.996 - (soft - full * 0.004) * Math.exp(-(l - from) / soft) : max(least * s, l), k = to / l;
  target.set(S[0] + d[0] * k, S[1] + d[1] * k, S[2] + d[2] * k);
  target.set(...clear(rig, i, [target.x, target.y, target.z]));
  if (pole) pole = pole.clone(); else { const c = cos(rig.yaw), n = sin(rig.yaw), f = (d[0] * n + d[2] * c) / l, y = d[1] / l, o = i ? -0.4 : 0.4; pole = target.clone().set(o * c + y * n, -f, -o * n + y * c); } // (square to the arm wherever it hangs: down for one held out in front, back for one that hangs)
  poser.reach(i, target, pole);
  return target;
}
/**
 * The trunk moved on top of a posed rig: `chest` [pitch, yaw, roll] (rad, in the chest's own axes); the head follows by
 * `follow` and turns by `look` [pitch, yaw, roll]. hold: the hands stay where they are (on a handlebar), else the arms go along.
 */
export function trunk(poser, chest, { hold = false, follow = 0.25, look = [0, 0, 0] } = {}) {
  const rig = poser.rig, a = rig.pose, s = rig.s, J = (b) => [rig.bind[b].x, rig.bind[b].y, rig.bind[b].z], Q = (b) => [...a.subarray(b * 8, b * 8 + 4)], C = CONTROL;
  const at = (b, x) => { const r = qrot(Q(b), x); return [0, 1, 2].map((k) => r[k] * s + a[b * 8 + 4 + k]); };
  const set = (b, q, p) => { const r = qrot(q, J(b)), o = b * 8; a.set(q, o); for (let k = 0; k < 3; k++) a[o + 4 + k] = p[k] - r[k] * s; };
  const euler = ([x, y, z]) => qmul(qaxis([0, 1, 0], y), qmul(qaxis([1, 0, 0], x), qaxis([0, 0, 1], z)));
  const arms = [[C.UPPER_ARM_L, C.FOREARM_L], [C.UPPER_ARM_R, C.FOREARM_R]].map(([u, f], i) => {
    const e = J(f), up = J(u), d = e.map((x, k) => x - up[k]), l = Math.hypot(...d), hand = at(f, e.map((x, k) => x + d[k] / l * (0.255 + PALM))), S = at(u, up), E = at(f, e);
    return { i, u, f, hand, pole: E.map((x, k) => x - (S[k] + hand[k]) / 2 + [i ? -0.03 : 0.03, 0.006, -0.03][k]) }; // (a straight arm's elbow: back and out)
  });
  const old = Q(C.CHEST), q = qmul(old, euler(chest)), delta = qmul(q, qinv(old)), joint = at(C.CHEST, J(C.CHEST)), head = Q(C.HEAD);
  set(C.CHEST, q, joint);
  set(C.HEAD, qmul(qlerp(head, qmul(delta, head), follow), euler(look)), at(C.CHEST, J(C.HEAD)));
  for (const { i, u, f, hand, pole } of arms) {
    if (hold) { softReach(poser, i, rig.bind[0].clone().set(...hand), rig.bind[0].clone().set(...pole)); continue; }
    const qu = qmul(delta, Q(u)), qf = qmul(delta, Q(f)); set(u, qu, at(C.CHEST, J(u))); set(f, qf, at(u, J(f)));
  }
}

/** Both poles at once, `u` 0 … 1 (planted at 0, the push over at 0.36): a hand from its shoulder [out, up, ahead] (m): high in front with bent elbows, pressed down past the hip, the arm let out straight behind, then loose and low forward again */
export const poling = (u) => flow([[-0.1, 0.02, -0.17, 0.42], [0, 0.0, 0.0, 0.42], [0.1, 0.02, -0.2, 0.39], [0.2, 0.1, -0.44, 0.18], [0.29, 0.15, -0.5, -0.14], [0.38, 0.11, -0.45, -0.4], [0.46, 0.11, -0.42, -0.42], [0.6, 0.19, -0.51, -0.14], [0.76, 0.15, -0.42, 0.22], [0.9, 0.02, -0.17, 0.42], [1, 0.0, 0.0, 0.42], [1.1, 0.02, -0.2, 0.39]], ((u % 1) + 1) % 1);

const STROKE = [ // a leg's part of the skating stroke: out from under the hips · back · off the snow · on the edge · the heel up
  [-0.06, 0.04, 0.04, 0.02, 0, 0], [0, 0.03, 0.06, 0, 0, 0], [0.2, 0.05, 0.03, 0, 0.02, 0], [0.36, 0.1, 0, 0, 0.1, 0], [0.47, 0.32, -0.06, 0, 0.27, 0.03], [0.57, 0.54, -0.13, 0, 0.42, 0.18], [0.62, 0.59, -0.17, 0.015, 0.42, 0.3], [0.7, 0.48, -0.22, 0.1, 0.25, 0.3], [0.82, 0.2, -0.13, 0.1, 0.06, 0.12], [0.94, 0.04, 0.04, 0.02, 0, 0], [1, 0.03, 0.06, 0, 0, 0], [1.2, 0.05, 0.03, 0, 0.02, 0]];
/** Cross-country skating (`u` 0 … 1: a push of both legs), a stroke of the poles to each of them or, `every` 1, to every other one: the
 *  weight glides on one ski, sinks into the knee and is pushed over to the other, the leg stretching out over the edge; `open`: how much
 *  wider the skis' V is (rad, uphill); → { …pose, skis: [{ p, q, r: its turns, heel }], reach, push } */
export function snowSkating(u, every = 2, open = 0) {
  const a = u * 2 * PI, sway = sin(a + 0.2), p = base(), b = ((u * every) % 1 + 1) % 1, beat = every > 1 ? b : b < 0.3 ? b * 1.5 : 0.45 + (b - 0.3) * 0.786, arm = poling(beat), push = beat > 0 && beat < 0.42, bow = flow([[-0.1, 0.05], [0, 0], [0.36, 1], [0.5, 0.95], [0.9, 0.05], [1, 0], [1.1, 0.2]], beat)[0], skis = [];
  p.hip = [0.15 * sway, 0.885 + 0.035 * cos(2 * a - PI - 0.3) - 0.03 * bow, -0.05 - 0.03 * bow]; p.hipR = [0.3 + 0.1 * bow, 0.1 * sway, -0.07 * sway]; p.spine = [0.14 + 0.32 * bow, -0.14 * sway, -0.03 * sway]; p.head = [-0.36 - 0.3 * bow, 0.04 * sway, 0.08 * sway];
  for (let i = 0; i < 2; i++) {
    const s = i ? -1 : 1, w = ((u + (i ? 0.5 : 0)) % 1 + 1) % 1, [out, on, off, edge, heel] = flow(STROKE, w), r = [-off * 0.9, s * (0.2 + open + 0.08 * smooth(out * 2)), s * edge], q = qmul(qaxis([0, 1, 0], r[1]), qmul(qaxis([1, 0, 0], r[0]), qaxis([0, 0, 1], r[2]))), foot = qmul(q, qaxis([1, 0, 0], heel));
    const at = [p.hip[0] + s * out, 0.012 + off + 0.02 * sin(edge), on - 0.04], toe = qrot(q, [0, 0.045, 0.06]), heelTo = qrot(foot, [0, 0.06, -0.135]);
    skis.push({ p: at, q, r, heel }); p.feet[i] = at.map((x, k) => x + toe[k] + heelTo[k]); p.feetR[i] = [r[0] + heel, r[1], r[2]]; p.knees[i] = [s * (0.12 + 0.35 * out), 0, 1];
  }
  return { ...p, skis, reach: [arm, arm], push: [push, push] };
}

const KICK = [ // a leg's part of the diagonal stride: ahead · the binding off the snow · the heel up
  [-0.1, 0.17, 0.02, 0.05], [0, 0.26, 0, 0], [0.12, 0.25, 0, 0], [0.26, 0.17, 0, 0], [0.38, 0.04, 0, 0.02], [0.47, -0.24, 0.01, 0.3], [0.56, -0.57, 0.08, 0.5], [0.64, -0.68, 0.13, 0.56], [0.72, -0.55, 0.11, 0.5], [0.82, -0.18, 0.05, 0.28], [0.9, 0.17, 0.02, 0.05], [1, 0.26, 0, 0], [1.12, 0.25, 0, 0]];
const ARM = [ // an arm's: from its shoulder out · up · ahead; planted at 0, let go behind at 0.5
  [-0.08, 0, -0.13, 0.5], [0, 0, -0.12, 0.5], [0.12, 0.03, -0.27, 0.37], [0.26, 0.08, -0.48, 0.08], [0.38, 0.1, -0.5, -0.22], [0.49, 0.1, -0.4, -0.43], [0.57, 0.1, -0.37, -0.46], [0.68, 0.11, -0.47, -0.26], [0.8, 0.08, -0.5, 0.1], [0.92, 0, -0.13, 0.5], [1, 0, -0.12, 0.5], [1.12, 0.03, -0.27, 0.37]];
/** The diagonal stride on classic skis (`u` 0 … 1: a kick of both legs), never standing still: glide on the one ski, a quick
 *  kick back, the leg swinging out behind and forward again, the other side's arm with it; → { …pose, skis, reach: the hands from their shoulders, push: a pole in the snow } */
export function diagonalStride(u) {
  const a = u * 2 * PI, p = base(), skis = [], reach = [], push = [], sway = sin(a + 0.35), go = cos(a), dip = cos(2 * a - 4.9);
  p.hip = [0.025 * sway, 0.865 - 0.022 * dip, 0.02 + 0.02 * sin(2 * a)]; p.hipR = [0.36 + 0.03 * dip, -0.12 * go, 0.02 * sway]; p.spine = [0.24 + 0.05 * dip, 0.23 * go, -0.05 * go]; p.head = [-0.44 - 0.05 * dip, -0.1 * go, 0.02 * go];
  for (let i = 0; i < 2; i++) {
    const s = i ? -1 : 1, w = ((u + (i ? 0.5 : 0)) % 1 + 1) % 1, [on, off, heel] = flow(KICK, w), tilt = Math.asin(off / 1.05), q = qaxis([1, 0, 0], tilt), foot = qaxis([1, 0, 0], tilt + heel); // (the ski's tip stays on the snow)
    const at = [s * 0.11, 0.012 + off, on], toe = qrot(q, [0, 0.045, 0.06]), heelTo = qrot(foot, [0, 0.06, -0.135]);
    skis.push({ p: at, q, r: [tilt, 0, 0], heel }); p.feet[i] = at.map((x, k) => x + toe[k] + heelTo[k]); p.feetR[i] = [tilt + heel, 0, 0]; p.knees[i] = [s * 0.06, 0, 1]; reach.push(flow(ARM, (w + 0.5) % 1)); push.push((w + 0.5) % 1 < 0.5);
  }
  return { ...p, skis, reach, push };
}

const BEND = [ // double poling: the hips' height · ahead · their tilt · the chest's · the head's · the heels up
  [-0.14, 0.905, 0.08, 0.2, 0.12, -0.2, 0.2], [0, 0.915, 0.12, 0.22, 0.16, -0.24, 0.28], [0.12, 0.885, 0.07, 0.36, 0.34, -0.42, 0.12], [0.24, 0.84, -0.03, 0.56, 0.52, -0.62, 0], [0.38, 0.815, -0.1, 0.68, 0.56, -0.68, 0], [0.5, 0.82, -0.1, 0.62, 0.5, -0.62, 0], [0.7, 0.865, -0.03, 0.36, 0.28, -0.4, 0], [0.86, 0.905, 0.08, 0.2, 0.12, -0.2, 0.2], [1, 0.915, 0.12, 0.22, 0.16, -0.24, 0.28], [1.12, 0.885, 0.07, 0.36, 0.34, -0.42, 0.12]];
/** Double poling (`u` 0 … 1: a push): up on the toes and falling onto both poles, the trunk pressing them down, then tall again; the skis glide side by side, `wide` m from the middle */
export function doublePoling(u, wide = 0.11) {
  u = ((u % 1) + 1) % 1;
  const [high, on, tilt, chest, head, heel] = flow(BEND, u), p = base(), arm = poling(u), push = u < 0.42;
  p.hip = [0, high, on]; p.hipR = [tilt, 0, 0]; p.spine = [chest, 0, 0]; p.head = [head, 0, 0]; p.knees = [[0.05, 0, 1], [-0.05, 0, 1]];
  return { ...p, skis: [1, -1].map((s) => ({ p: [s * wide, 0.012, s * 0.02], r: [0, 0, 0], heel })), reach: [arm, arm], push: [push, push] };
}
/** Up a steep slope on classic skis: in a V on their inner edges, step by step without a glide, a pole behind with each (`u` 0 … 1: a step of both); `open`: half the V (rad) */
export function herringbone(u, open = 0.42) {
  const a = u * 2 * PI, p = base(), skis = [], reach = [], push = [];
  p.hip = [0.1 * sin(a), 0.88 + 0.015 * cos(2 * a), 0.07]; p.hipR = [0.3, 0.1 * cos(a), -0.05 * sin(a)]; p.spine = [0.2, -0.2 * cos(a), 0.05 * sin(a)]; p.head = [-0.3, 0.1 * cos(a), 0];
  for (let i = 0; i < 2; i++) {
    const s = i ? -1 : 1, w = ((u + (i ? 0.5 : 0)) % 1 + 1) % 1, on = w < 0.56, e = on ? w / 0.56 : smooth((w - 0.56) / 0.44), air = on ? 0 : sin(PI * (w - 0.56) / 0.44), front = -cos(a) * s;
    skis.push({ p: [s * (0.17 + 0.06 * air), 0.012 + 0.13 * air, on ? mix(0.2, -0.24, e) : mix(-0.24, 0.2, e)], r: [-0.05 * air, s * open, s * 0.2 * (1 - air)], heel: on ? 0.35 * smooth((w - 0.35) / 0.21) : 0.35 * (1 - e) });
    p.knees[i] = [s * 0.4, 0, 1]; reach.push([0.1, -0.42 + 0.12 * max(0, front), 0.06 + 0.32 * front]); push.push(sin(a) * s < 0);
  }
  return { ...p, skis, reach, push };
}
/** Downhill on cross-country skis: low, the poles under the arms; `t`: any clock */
export function nordicTuck(t, wide = 0.11) {
  const p = base(), j = 0.012 * sin(t * 6.3) + 0.006 * sin(t * 12.6 + 1), w = sin(t * 3.15);
  p.hip = [0.02 * w, 0.68 + j, -0.17]; p.hipR = [0.72 - j, 0.03 * w, 0.03 * w]; p.spine = [0.46 + 1.6 * j, -0.05 * w, -0.03 * w]; p.head = [-0.86 - j, 0.06 * w, 0]; p.knees = [[0.08, 0, 1], [-0.08, 0, 1]];
  return { ...p, skis: [1, -1].map((s) => ({ p: [s * wide, 0.012, s * 0.03], r: [0, 0, 0], heel: 0 })), reach: [[-0.06, -0.2 + j, 0.36], [-0.06, -0.2 - j, 0.36]], push: [false, false], under: true };
}
/** Waiting on them, the weight going from one leg to the other (`u` 0 … 1), the poles beside the bindings */
export function nordicStand(u, wide = 0.11) {
  const p = base(), w = sin(u * 2 * PI);
  p.hip = [0.045 * w, 0.91, 0]; p.hipR = [0.08, 0.08 * w, 0.05 * w]; p.spine = [0.08 + 0.03 * sin(u * 4 * PI), -0.1 * w, -0.07 * w]; p.head = [-0.08, 0.2 * sin(u * 2 * PI + 0.8), 0];
  return { ...p, skis: [1, -1].map((s) => ({ p: [s * wide, 0.012, s * 0.05], r: [0, 0, 0], heel: 0 })), reach: [[0.04, -0.27 + 0.01 * w, 0.34], [0.04, -0.27 - 0.01 * w, 0.34]], push: [false, false] };
}

/** What a body does by itself: step() after the rig is posed → an `extra` for FullPose.expand(), `more` laid over it */
export class Life {
  constructor(seed = 0.3) { this.t = seed * 50; this.breath = this.t * 1.5; this.arms = [0, 1].map(() => ({ q: null, flex: 0, side: 0, vf: 0, vs: 0 })); this.extra = { hand: [{ flex: 0, side: 0 }, { flex: 0, side: 0 }], curl: [0.25, 0.25], thumb: [0.2, 0.2], shrug: [0, 0] }; this.effort = 0; }
  step(full, rig, dt, more = null) {
    this.t += dt;
    const fast = clamp(rig.speed / 5), effort = max(fast, this.effort), E = this.extra;
    // Speed changes the breathing rate without skipping ahead in the breath.
    this.breath += dt * mix(1.5, 4.2, effort);
    const breath = sin(this.breath) * mix(0.05, 0.12, effort);
    for (let i = 0; i < 2; i++) {
      const a = this.arms[i], q = full.arms[i].qf, held = more?.hand?.[i];
      let wf = 0, ws = 0;
      if (a.q && q && dt > 0) { const d = qmul(q, qinv(a.q)), k = 2 * (d[3] < 0 ? -1 : 1) / max(dt, 0.008), arm = full.arms[i], lay = qmul(q, arm.fore), v = [d[0] * k, d[1] * k, d[2] * k], along = (x) => { const r = qrot(lay, x); return r[0] * v[0] + r[1] * v[1] + r[2] * v[2]; }; wf = clamp(along(arm.wrist), -14, 14); ws = clamp(along(arm.palm), -14, 14); }
      a.q = q;
      const pull = (x, v, to) => (to - x) * 160 - v * 17, n = min(0.03, dt);
      a.vf += pull(a.flex, a.vf, -wf * 0.05) * n; a.flex = clamp(a.flex + a.vf * n, -0.7, 0.7); a.vs += pull(a.side, a.vs, -ws * 0.025) * n; a.side = clamp(a.side + a.vs * n, -0.3, 0.3);
      E.hand[i] = held ? held : { flex: a.flex + 0.04 * sin(this.t * 0.7 + i), side: a.side };
      E.curl[i] = more?.curl?.[i] ?? mix(0.24, 0.62, fast) + 0.05 * sin(this.t * 0.43 + i * 2); E.thumb[i] = more?.thumb?.[i] ?? mix(0.2, 0.6, fast); E.shrug[i] = (more?.shrug?.[i] || 0) + breath;
    }
    return more ? { ...more, ...E } : E;
  }
}
