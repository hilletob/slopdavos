// js/character/supple.js
// What a pose leaves out: the trunk is no board. It lags when the hips set off, swings on when they stop, gives as the feet
// come down, goes with the breath and is never quite still. On top of any pose of a PersonRig's 15 bones; the hands stay where
// they are (on a stick, a bar, a rope), the elbows and the shoulders give. No three.js.
import { CONTROL as C, qaxis, qinv, qlerp, qmul, qrot } from './skeleton.js';

const clamp = (v, m) => Math.max(-m, Math.min(m, v)), len = (v) => Math.hypot(v[0], v[1], v[2]), sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** The shortest turn from one direction to another */
const arc = (a, b) => { const k = len(a) * len(b) || 1, c = cross(a, b), w = k + dot(a, b), l = Math.hypot(c[0], c[1], c[2], w) || 1; return [c[0] / l, c[1] / l, c[2] / l, w / l]; };
const ARMS = [[C.UPPER_ARM_L, C.FOREARM_L], [C.UPPER_ARM_R, C.FOREARM_R]], FORE = 0.255;

export class Supple {
  constructor(seed = 0.3) { this.t = seed * 40; this.x = [0, 0, 0]; this.v = [0, 0, 0]; this.at = null; this.out = [0, 0, 0, 0]; }

  /** After the rig is posed, once a frame; much: how much of it (0 … 1) */
  step(rig, dt, much = 1) {
    const a = rig.pose, s = rig.s, o = C.CHEST * 8;
    if (!(dt > 0) || (a[o] === this.out[0] && a[o + 1] === this.out[1] && a[o + 2] === this.out[2] && a[o + 3] === this.out[3])) return; // (the pose of the frame before: it has it already)
    const J = (b) => [rig.bind[b].x, rig.bind[b].y, rig.bind[b].z], Q = (b) => [a[b * 8], a[b * 8 + 1], a[b * 8 + 2], a[b * 8 + 3]];
    const at = (b, x) => { const r = qrot(Q(b), x); return [r[0] * s + a[b * 8 + 4], r[1] * s + a[b * 8 + 5], r[2] * s + a[b * 8 + 6]]; };
    const set = (b, q, p) => { const r = qrot(q, J(b)), k = b * 8; for (let i = 0; i < 4; i++) a[k + i] = q[i]; for (let i = 0; i < 3; i++) a[k + 4 + i] = p[i] - r[i] * s; };
    this.t += dt;
    const qp = Q(C.PELVIS), p = at(C.PELVIS, J(C.PELVIS)), ahead = qrot(qp, [0, 0, 1]), up = qrot(qp, [0, 1, 0])[1], yaw = Math.atan2(ahead[0], ahead[2]), flat = Math.hypot(ahead[0], ahead[2]);
    const stands = Math.max(0, Math.min(1, (up - 0.35) / 0.35)), move = this.at ? sub(p, this.at) : [9, 9, 9], h = Math.min(dt, 0.05);
    let to = [0, 0, 0];
    if (len(move) > 1.5 || flat < 0.3) { this.speed = this.turned = null; } else {
      // how the hips set off, stop and come down, softly (the frames are not even)
      const v = move.map((x) => clamp(x / dt, 60)), k = 1 - Math.exp(-dt / 0.06), was = this.speed || v, now = was.map((x, i) => x + (v[i] - x) * k), acc = now.map((x, i) => clamp((x - was[i]) / dt, 14));
      let d = yaw - this.yaw; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
      const rate = clamp(d / dt, 9), turn = (this.turned ?? rate) + (rate - (this.turned ?? rate)) * k, c = Math.cos(yaw), n = Math.sin(yaw);
      to = [clamp(-0.014 * (acc[0] * n + acc[2] * c) + 0.008 * acc[1], 0.13), clamp(-0.035 * turn, 0.16), clamp(0.013 * (acc[0] * c - acc[2] * n), 0.11)];
      this.speed = now; this.turned = turn;
    }
    this.at = p; this.yaw = yaw;
    for (let i = 0; i < 3; i++) for (let n = 0; n < 2; n++) { this.v[i] += ((to[i] - this.x[i]) * 115 - this.v[i] * 12.5) * h / 2; this.x[i] += this.v[i] * h / 2; }
    const k = much * stands, t = this.t, x = [this.x[0] * k - 0.011 * Math.sin(t * 1.55) * much, (this.x[1] + 0.014 * Math.sin(t * 0.61) + 0.008 * Math.sin(t * 1.37 + 1)) * k, (this.x[2] + 0.011 * Math.sin(t * 0.47 + 2) + 0.006 * Math.sin(t * 1.13)) * k];
    // the chest about its joint in its own axes, the head carried with it, looking where it did
    const old = Q(C.CHEST), joint = at(C.CHEST, J(C.CHEST)), q = qmul(old, qmul(qaxis([0, 1, 0], x[1]), qmul(qaxis([1, 0, 0], x[0]), qaxis([0, 0, 1], x[2])))), by = qmul(q, qinv(old)), head = Q(C.HEAD);
    const arms = ARMS.map(([u, f]) => { const S = J(u), E = J(f), l = len(sub(E, S)), W = E.map((e, i) => e + ((e - S[i]) / l) * FORE); return { u, f, S: at(u, S), E: at(f, E), W: at(f, W), l1: l * s }; });
    set(C.CHEST, q, joint);
    set(C.HEAD, qlerp(head, qmul(by, head), 0.3), at(C.CHEST, J(C.HEAD)));
    for (const { u, f, S, E, W, l1 } of arms) {
      const S1 = at(C.CHEST, J(u)), l2 = FORE * s, w = sub(W, S1), d = Math.min(len(w), (l1 + l2) * 0.9995) || 1e-6, n = w.map((e) => e / (len(w) || 1)), side = sub(E, S1.map((e, i) => (e + W[i]) / 2)), off = dot(side, n), out = side.map((e, i) => e - n[i] * off), m = len(out) || 1;
      const c = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))), g = Math.sqrt(1 - c * c), E1 = S1.map((e, i) => e + n[i] * l1 * c + (out[i] / m) * l1 * g), W1 = S1.map((e, i) => e + n[i] * d);
      set(u, qmul(arc(sub(E, S), sub(E1, S1)), Q(u)), S1); set(f, qmul(arc(sub(W, E), sub(W1, E1)), Q(f)), E1);
    }
    this.out = Q(C.CHEST);
  }
}
