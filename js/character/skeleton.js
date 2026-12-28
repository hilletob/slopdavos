// js/character/skeleton.js
// The people's full skeleton: 60 bones (spine, ribs, neck, collarbones, twist in the arms, wrists, every finger, eyes, a jacket's laps), driven by
// the 15 bones js/pedestrians.js PersonRig poses. The 15 stay what every gait, pose and mission writes; FullPose.expand()
// makes the 60 of them, and of what a pose may say beyond them (`extra`: wrists, fingers, shoulders, eyes).
//
// Two resting poses: PersonRig's bind pose (arms hanging, straight legs: its 15 matrices map from there) and the one the
// people are modelled in (arms away from the body, elbows a little bent, js/character/body.js), which bends better at the
// shoulders and elbows. The joints of the latter belong to a body (a woman's fingers are not a child's), so they are given.
// Plain numbers, no three.js: the build tools and the tests use it as well.

export const CONTROL = { PELVIS: 0, CHEST: 1, HEAD: 2, UPPER_ARM_L: 3, FOREARM_L: 4, UPPER_ARM_R: 5, FOREARM_R: 6, THIGH_L: 7, SHIN_L: 8, FOOT_L: 9, TOE_L: 10, THIGH_R: 11, SHIN_R: 12, FOOT_R: 13, TOE_R: 14 };
const FINGER_BONES = [1, 2, 3, 4, 5].flatMap((f) => [1, 2, 3].map((j) => `finger${f}${j}`));
const ARM_NAMES = ['clavicle', 'upperArm', 'upperArmTwist', 'forearm', 'forearmTwist', 'hand', ...FINGER_BONES];
const LEG_NAMES = ['thigh', 'shin', 'foot', 'toe'];
export const BONE_NAMES = ['pelvis', 'spine', 'chest', 'neck', 'head', 'eyeL', 'eyeR', ...['L', 'R'].flatMap((s) => ARM_NAMES.map((n) => n + s)), ...['L', 'R'].flatMap((s) => LEG_NAMES.map((n) => n + s)), 'lapL', 'lapR', 'ribs'];
export const BONES = BONE_NAMES.length;
export const B = Object.fromEntries(BONE_NAMES.map((n, i) => [n, i]));
const PARENT_NAME = (n) => {
  if (n === 'pelvis') return null;
  if (n === 'spine') return 'pelvis';
  if (n === 'ribs') return 'spine';
  if (n === 'chest') return 'spine'; // (the ribs lie between the two, but come after them in the list)
  if (n === 'neck') return 'chest';
  if (n === 'head') return 'neck';
  if (n.startsWith('eye')) return 'head';
  const s = n.at(-1), k = n.slice(0, -1);
  const f = /^finger(\d)(\d)$/.exec(k);
  if (f) return f[2] === '1' ? `hand${s}` : `finger${f[1]}${+f[2] - 1}${s}`;
  const up = { clavicle: 'chest', upperArm: `clavicle${s}`, upperArmTwist: `upperArm${s}`, forearm: `upperArm${s}`, forearmTwist: `forearm${s}`, hand: `forearm${s}`, thigh: 'pelvis', lap: 'pelvis', shin: `thigh${s}`, foot: `shin${s}`, toe: `foot${s}` };
  return up[k];
};
export const PARENTS = BONE_NAMES.map((n) => { const p = PARENT_NAME(n); return p ? B[p] : -1; });

/** Which of the 15 control bones a full bone goes with (for the bodies drawn far away with 15 bones) */
export const CONTROL_OF = BONE_NAMES.map((n) => {
  if (n === 'pelvis' || n === 'spine') return CONTROL.PELVIS;
  if (n === 'chest' || n === 'ribs' || n.startsWith('clavicle')) return CONTROL.CHEST;
  if (n === 'neck' || n === 'head' || n.startsWith('eye')) return CONTROL.HEAD;
  const s = n.at(-1), k = n.slice(0, -1);
  if (k === 'lap') return CONTROL.PELVIS; // (crowd.js shares it out between the hips and the thighs)
  if (k.startsWith('upperArm')) return CONTROL[`UPPER_ARM_${s}`];
  if (LEG_NAMES.includes(k)) return CONTROL[`${k.toUpperCase()}_${s}`];
  return CONTROL[`FOREARM_${s}`];
});

// PersonRig's bind pose (js/pedestrians.js bindJoints)
export const HANG = 0.14, UPPER_ARM = 0.3, FOREARM = 0.255, THIGH = 0.42, SHIN = 0.42, ANKLE = 0.08, HIP_X = 0.09, HIP_Y = 0.92;
export const SHOULDER = [[0.185, 1.43, -0.015], [0.165, 1.415, -0.015]];
export const HEAD_JOINT = [0, 1.52, -0.012], CHEST_JOINT = [0, 1.12, -0.01], PELVIS_JOINT = [0, 0.96, 0], TOE = [0.02, 0.135];
// The back between the hips and the shoulder blades (m, the bind pose): one curve, not a hinge at the waist with a board on it. The spine's
// and the ribs' part of it: the middle of what goes with them, and how far they have turned from the hips' way into the chest's
export const BACK = { low: 0.96, high: 1.36, parts: [['spine', 1.08, 0.3], ['ribs', 1.24, 0.72]] };
/** The joints of a modelled body (59, as the library has them) with the ribs' one, between the chest's and the neck's */
export const withRibs = (j) => { if (j.length >= BONES * 3) return j; const out = new Float32Array(BONES * 3); out.set(j); for (let k = 0; k < 3; k++) out[B.ribs * 3 + k] = j[B.chest * 3 + k] * 0.8 + j[B.neck * 3 + k] * 0.2; return out; };
const PALM_BACK = 0.45; // rad: PersonRig's hands hang with the palms turned from the thighs a little to the back

// --- vectors & quaternions, [x, y, z, w] ----------------------------------------------------------------------------------
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };
export const qmul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]
];
export const qaxis = (v, a) => { const s = Math.sin(a / 2); return [v[0] * s, v[1] * s, v[2] * s, Math.cos(a / 2)]; };
export const qinv = (q) => [-q[0], -q[1], -q[2], q[3]];
export const qrot = (q, v) => {
  const x = q[1] * v[2] - q[2] * v[1] + q[3] * v[0], y = q[2] * v[0] - q[0] * v[2] + q[3] * v[1], z = q[0] * v[1] - q[1] * v[0] + q[3] * v[2];
  return [v[0] + 2 * (q[1] * z - q[2] * y), v[1] + 2 * (q[2] * x - q[0] * z), v[2] + 2 * (q[0] * y - q[1] * x)];
};
export function qlerp(a, b, k) {
  const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -k : k, q = [0, 1, 2, 3].map((i) => a[i] * (1 - k) + b[i] * s), l = Math.hypot(...q) || 1;
  return q.map((x) => x / l);
}
/** The rotation that turns the frame (along a, across b) onto (along c, across d) */
export function qframe(a, b, c, d) {
  const f = (u, v) => { const x = unit(u), z = unit(cross(u, v)), y = cross(z, x); return [x, y, z]; };
  const P = f(a, b), Q = f(c, d), m = [];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) m.push(Q[0][i] * P[0][j] + Q[1][i] * P[1][j] + Q[2][i] * P[2][j]);
  const [a0, a1, a2, b0, b1, b2, c0, c1, c2] = m, t = a0 + b1 + c2;
  let q;
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(c1 - b2) / s, (a2 - c0) / s, (b0 - a1) / s, s / 4]; } else if (a0 > b1 && a0 > c2) { const s = Math.sqrt(1 + a0 - b1 - c2) * 2; q = [s / 4, (a1 + b0) / s, (a2 + c0) / s, (c1 - b2) / s]; } else if (b1 > c2) { const s = Math.sqrt(1 + b1 - a0 - c2) * 2; q = [(a1 + b0) / s, s / 4, (b2 + c1) / s, (a2 - c0) / s]; } else { const s = Math.sqrt(1 + c2 - a0 - b1) * 2; q = [(a2 + c0) / s, (b2 + c1) / s, s / 4, (b0 - a1) / s]; }
  return unit4(q);
}
const unit4 = (q) => { const l = Math.hypot(...q) || 1; return q.map((x) => x / l); };
/** The part of `q` that turns about the unit axis `v` */
export function twistOf(q, v) {
  const d = q[0] * v[0] + q[1] * v[1] + q[2] * v[2], t = [v[0] * d, v[1] * d, v[2] * d, q[3]];
  return Math.hypot(...t) < 1e-6 ? [0, 0, 0, 1] : unit4(t);
}

const ACROSS = [-1, 0, 0]; // (the elbow's hinge in the bind pose)
/** The shortest turn from the unit vector a to b */
const arc = (a, b) => { const c = cross(a, b), w = 1 + dot(a, b); return w < 1e-5 ? [0, 1, 0, 0] : unit4([c[0], c[1], c[2], w]); };
/** An angle as it is up to `m`, from there back to nothing at half a turn: what a joint gives, without a jump anywhere */
const fold = (a, m) => (Math.abs(a) <= m ? a : (Math.sign(a) * (Math.PI - Math.abs(a)) * m) / (Math.PI - m));
const angle = (a, b, about) => Math.atan2(dot(cross(a, b), about), dot(a, b)); // from a to b about the axis square to both

const CURL = [1.25, 1.55, 0.95]; // rad at a finger's three joints for a closed fist

export class FullPose {
  /**
   * `joints`: the joints of the modelled body, flat (m); `female`: whose bind pose the rig uses
   */
  constructor(joints, female = false) {
    this.joints = joints = withRibs(joints);
    this.female = female ? 1 : 0;
    this.j = Array.from({ length: BONES }, (_, b) => [joints[b * 3], joints[b * 3 + 1], joints[b * 3 + 2]]);
    this.arms = [1, -1].map((side, i) => this.arm(side, i));
    this.m = Array.from({ length: BONES }, () => ({ q: [0, 0, 0, 1], t: [0, 0, 0] }));
  }

  // How an arm's modelled pose turns onto the bind pose's hanging one, and what its fingers bend about
  arm(side, i) {
    const s = 'LR'[i], J = (n) => this.j[B[n + s]], sh = SHOULDER[this.female];
    const S = [side * sh[0], sh[1], sh[2]], down = [side * Math.sin(HANG), -Math.cos(HANG), 0], E = [0, 1, 2].map((k) => S[k] + down[k] * UPPER_ARM), W = [0, 1, 2].map((k) => E[k] + down[k] * FOREARM);
    const u = unit(sub(J('forearm'), J('upperArm'))), f = unit(sub(J('hand'), J('forearm')));
    // (the elbow's hinge: the forearm comes forward about it, in the bind pose about the x axis)
    const hinge = unit(cross(u, f)), across = [-1, 0, 0];
    const upper = qframe(u, hinge, down, across);
    let fore = qframe(f, hinge, down, across);
    // the palm: which way it looks with the forearm so turned, and how it should
    const knuckles = unit(sub(J('finger51'), J('finger21'))), along = unit(sub(J('finger31'), J('hand')));
    const palm = unit(cross(along, knuckles).map((x) => -x * side)); // out of the palm
    const to = unit([-side * Math.cos(PALM_BACK), 0, -Math.sin(PALM_BACK)]), now = qrot(fore, palm);
    const flat = (v) => unit(sub(v, down.map((x) => x * dot(v, down)))), a = flat(now), b = flat(to);
    const roll = Math.atan2(dot(cross(a, b), down), dot(a, b)); // (about the arm: shared out over the forearm)
    const fingers = [2, 3, 4, 5].map((n) => {
      const d = unit(sub(J(`finger${n}2`), J(`finger${n}1`)));
      return { axis: unit(cross(d, palm)), n };
    });
    const td = unit(sub(J('finger13'), J('finger11'))), mid = sub(J('finger31').map((x, k) => (x + J('finger41')[k]) / 2 + palm[k] * 0.03), J('finger12'));
    const ease = unit([side * 0.6, 0.05, 0.8]); // (an arm's middle: opposite to it, across behind the back, no arm goes)
    return { side, S, E, W, down, ease, lift: arc(down, ease), qf: null, upper, fore, roll, palm, along, knuckles, fingers, thumb: unit(cross(td, mid)), wrist: unit(cross(along, palm)) };
  }

  // Bone `b` turned as `q` with its joint carried to `p` (world), `s` the figure's scale
  set(b, q, p, s) {
    const r = qrot(q, this.j[b]), m = this.m[b];
    m.q = q; m.t = [p[0] - r[0] * s, p[1] - r[1] * s, p[2] - r[2] * s];
  }

  /** Where bone `b` puts the point `x` of the modelled pose */
  at(b, x, s) { const m = this.m[b], r = qrot(m.q, x); return [r[0] * s + m.t[0], r[1] * s + m.t[1], r[2] * s + m.t[2]]; }

  /** After expand(): the middle of the closed hand (0 left, 1 right) and which way a stick in it runs, in the world */
  grip(i, s) {
    const arm = this.arms[i], b = B[`hand${'LR'[i]}`], H = this.j[b], K = this.j[B[`finger31${'LR'[i]}`]];
    return { p: this.at(b, [0, 1, 2].map((k) => H[k] + (K[k] - H[k]) * 0.92 + arm.palm[k] * 0.026), s), along: qrot(this.m[b].q, arm.knuckles) };
  }

  /**
   * The 60 bones of the pose `c` (PersonRig.pose: 15 times quaternion, translation & scale) into `out` at `o`, in the same
   * form, mapping from the modelled pose. extra (all optional): hand: [left, right] each { flex, side, roll } (rad) or { along: [x, y, z],
   * bend, either, palm } (the way a held stick runs, from the thumb's side to the little finger's, or either way for a bar; bend: the most the wrist gives, rad; palm: where the palm looks), curl:
   * [l, r] 0 open … 1 a fist (0.22 at rest), thumb: [l, r], shrug: [l, r] 0 … 1, eyes: [yaw, pitch] (rad)
   */
  expand(c, extra = null, out = new Float32Array(BONES * 8), o = 0) {
    const Q = (b) => [c[b * 8], c[b * 8 + 1], c[b * 8 + 2], c[b * 8 + 3]], T = (b) => [c[b * 8 + 4], c[b * 8 + 5], c[b * 8 + 6]];
    const s = c[7];
    const map = (q, t, x) => { const r = qrot(q, x); return [r[0] * s + t[0], r[1] * s + t[1], r[2] * s + t[2]]; };
    const direct = (b, k) => { const m = this.m[b]; m.q = Q(k); m.t = T(k); };
    const mix = (b, a, d, k) => { // between two bones: half the turn, its joint between where they carry it
      const x = this.j[b], p = this.at(a, x, s), r = this.at(d, x, s);
      this.set(b, qlerp(this.m[a].q, this.m[d].q, k), [0, 1, 2].map((i) => p[i] + (r[i] - p[i]) * k), s);
    };
    direct(B.pelvis, CONTROL.PELVIS); direct(B.chest, CONTROL.CHEST); direct(B.head, CONTROL.HEAD);
    mix(B.neck, B.chest, B.head, 0.5);
    { // the back's curve: out of the hips the way they stand, into the shoulder blades the way those do
      const z = -0.02, P = this.at(B.pelvis, [0, BACK.low, z], s), C = this.at(B.chest, [0, BACK.high, z], s), long = (BACK.high - BACK.low) * s, p = qrot(this.m[B.pelvis].q, [0, long, 0]), c = qrot(this.m[B.chest].q, [0, long, 0]);
      for (const [n, y, k] of BACK.parts) {
        const u = (y - BACK.low) / (BACK.high - BACK.low), a = u * u * (3 - 2 * u), h0 = u * (1 - u) * (1 - u), h1 = u * u * (u - 1), m = this.m[B[n]], q = m.q = qlerp(this.m[B.pelvis].q, this.m[B.chest].q, k), r = qrot(q, [0, y, z]);
        m.t = [0, 1, 2].map((i) => P[i] * (1 - a) + C[i] * a + p[i] * h0 + c[i] * h1 - r[i] * s);
      }
    }
    const eyes = extra?.eyes, look = eyes ? qmul(qaxis([0, 1, 0], eyes[0]), qaxis([1, 0, 0], eyes[1])) : null;
    for (const b of [B.eyeL, B.eyeR]) { if (look) this.set(b, qmul(this.m[B.head].q, look), this.at(B.head, this.j[b], s), s); else { this.m[b].q = this.m[B.head].q; this.m[b].t = this.m[B.head].t; } }
    for (let i = 0; i < 2; i++) {
      const L = 'LR'[i], arm = this.arms[i], ku = i ? CONTROL.UPPER_ARM_R : CONTROL.UPPER_ARM_L, kf = i ? CONTROL.FOREARM_R : CONTROL.FOREARM_L;
      const S = map(Q(ku), T(ku), arm.S), E = map(Q(kf), T(kf), arm.E), W = map(Q(kf), T(kf), arm.W), along = unit(sub(E, S)), ahead1 = unit(sub(W, E));
      // the collarbone goes up with the arm (its joint stays on the chest)
      const qc = this.m[B.chest].q, dir = qrot(qinv(qc), along), up = Math.max(0, dir[1] + 0.35) * 0.32 + (extra?.shrug?.[i] || 0) * 0.3, ahead = Math.max(-0.12, Math.min(0.3, dir[2] * 0.22));
      this.set(B[`clavicle${L}`], qmul(qc, qmul(qaxis([0, 0, 1], arm.side * up), qaxis([0, 1, 0], -arm.side * ahead))), this.at(B.chest, this.j[B[`clavicle${L}`]], s), s);
      // How the arm is turned about itself comes from where the elbow and the wrist are, not from the 15 bones (each pose
      // has its own idea of that, and turns over where an arm passes it): the elbow's hinge, and for a straight arm the way
      // it would be carried there from out in front
      const nat = qmul(qc, qmul(arc(arm.ease, dir), arm.lift)), h0 = qrot(nat, ACROSS), h1 = cross(along, ahead1), bent = Math.min(1, Math.max(0, (Math.hypot(...h1) - 0.08) / 0.5)), hw = bent * bent * (3 - 2 * bent);
      let phi = 0; if (hw > 0) { const h2 = unit(h1), mixed = unit(h0.map((x, k) => x * (1 - hw) + h2[k] * hw)); phi = angle(h0, mixed, along); }
      const hinge = qrot(qaxis(along, phi), h0), qf = arm.qf = qframe(arm.down, ACROSS, ahead1, unit(sub(hinge, ahead1.map((x) => x * dot(hinge, ahead1))))), natural = qmul(nat, arm.upper);
      this.set(B[`upperArm${L}`], qmul(qaxis(along, fold(phi, 2.2) * 0.4), natural), S, s);
      this.set(B[`upperArmTwist${L}`], qmul(qaxis(along, phi), natural), this.at(B[`upperArm${L}`], this.j[B[`upperArmTwist${L}`]], s), s);
      // the forearm: the hand's turn grows from the elbow to the wrist
      const h = extra?.hand?.[i], roll = arm.roll + (h?.roll || 0), lay = (k) => qmul(qf, qmul(qaxis(arm.down, roll * k), arm.fore));
      this.set(B[`forearm${L}`], lay(0.12), E, s);
      const wristQ = lay(1), hb = B[`hand${L}`];
      this.set(B[`forearmTwist${L}`], lay(0.62), this.at(B[`forearm${L}`], this.j[B[`forearmTwist${L}`]], s), s);
      let hq = wristQ;
      let slack = 0;
      if (h?.palm) { // (both given, the way what it holds runs and where the palm looks: the hand lies so, as far as the wrist bends)
        const k = unit(h.along), look = unit(h.palm.map((x, n) => x - k[n] * dot(h.palm, k))), fa = unit(qrot(qf, arm.down)); let want = qframe(arm.knuckles, arm.palm, k, look);
        const out = qrot(want, arm.along), ang = Math.acos(Math.max(-1, Math.min(1, dot(out, fa)))), over = ang - (h.bend ?? 0.8); if (over > 0) want = qmul(qaxis(unit(cross(out, fa)), over), want);
        const d = qmul(want, qinv(hq)), t = fold(2 * Math.atan2(dot(d, fa) * Math.sign(d[3] || 1), Math.abs(d[3])), 2.2);
        this.set(B[`forearm${L}`], qmul(qaxis(fa, t * 0.2), lay(0.12)), E, s);
        this.set(B[`forearmTwist${L}`], qmul(qaxis(fa, t * 0.65), lay(0.62)), this.at(B[`forearm${L}`], this.j[B[`forearmTwist${L}`]], s), s);
        hq = want;
      } else if (h?.along) {
        // what the hand holds runs along `along` (world), out at the little finger's side. The forearm turns about itself
        // as far as arms do, the wrist gives a little, and what is left the grip lets the stick turn in the hand
        const to = unit(h.along), fa = unit(qrot(qf, arm.down)), k = qrot(hq, arm.knuckles), off = (v) => { const d = dot(v, fa); return v.map((x, n) => x - d * fa[n]); }, a = unit(off(k)), b0 = off(to);
        const either = h.either && dot(a, b0) < 0 ? -1 : 1, b = b0.map((x) => x * either), aim = to.map((x) => x * either);
        // (a little of the way it lies by itself mixed in: a stick along the arm asks for no turn)
        const turn = fold(angle(a, b.map((x, n) => x + a[n] * 0.32), fa), 1.7);
        const t = qaxis(fa, turn); hq = qmul(t, hq);
        this.set(B[`forearm${L}`], qmul(qaxis(fa, turn * 0.15), lay(0.12)), E, s);
        this.set(B[`forearmTwist${L}`], qmul(qaxis(fa, turn * 0.62), lay(0.62)), this.at(B[`forearm${L}`], this.j[B[`forearmTwist${L}`]], s), s);
        const now = qrot(hq, arm.knuckles), ax = cross(now, aim), l = Math.hypot(...ax), bend = Math.atan2(l, dot(now, aim)), most = h.bend ?? 0.42, give = (bend < most * 0.6 ? bend : most * (0.6 + 0.4 * Math.tanh((bend - most * 0.6) / (most * 0.8)))) * Math.min(1, (Math.PI - bend) / 0.9);
        slack = bend - give;
        if (l > 1e-4) hq = qmul(qaxis(ax.map((x) => x / l), give), hq);
      }
      if (h && (h.flex || h.side)) hq = qmul(hq, qmul(qaxis(arm.wrist, h.flex || 0), qaxis(arm.palm, h.side || 0)));
      this.set(hb, hq, W, s);
      // the fingers, each joint on the one before
      const loose = Math.min(1, Math.max(0, (slack - 0.35) / 0.8)), held = extra?.curl?.[i] ?? 0.22, curl = held + (Math.min(held, 0.42) - held) * loose, thumb = extra?.thumb?.[i] ?? curl;
      for (const { axis, n } of arm.fingers) {
        let q = hq, from = hb;
        const c1 = Math.max(-0.12, curl * (0.9 + 0.06 * n) - 0.12);
        for (let k = 1; k <= 3; k++) {
          const b = B[`finger${n}${k}${L}`];
          q = qmul(q, qaxis(axis, c1 * CURL[k - 1]));
          this.set(b, q, this.at(from, this.j[b], s), s);
          from = b;
        }
      }
      let q = hq, from = hb;
      for (let k = 1; k <= 3; k++) {
        const b = B[`finger1${k}${L}`];
        q = qmul(q, qaxis(arm.thumb, Math.max(-0.1, thumb - 0.15) * [0.35, 0.6, 0.8][k - 1]));
        this.set(b, q, this.at(from, this.j[b], s), s);
        from = b;
      }
      const leg = i ? [CONTROL.THIGH_R, CONTROL.SHIN_R, CONTROL.FOOT_R, CONTROL.TOE_R] : [CONTROL.THIGH_L, CONTROL.SHIN_L, CONTROL.FOOT_L, CONTROL.TOE_L];
      LEG_NAMES.forEach((n, k) => direct(B[n + L], leg[k]));
    }
    // A jacket's front below the hips (laps): it turns forward about the hip with the thigh under it, and with most of what the
    // other thigh lifts, so that it stays one cloth over both; a leg going back it lets go
    const qp = this.m[B.pelvis].q, legs = [B.thighL, B.thighR].map((b) => { const d = qrot(qmul(qinv(qp), this.m[b].q), [0, -1, 0]); return { up: Math.atan2(d[2], Math.max(0.02, -d[1])), out: Math.asin(Math.max(-0.7, Math.min(0.7, d[0]))) }; });
    for (let i = 0; i < 2; i++) {
      const own = legs[i], other = legs[1 - i], lift = (a) => (a > 0 ? a : a * 0.25), a = lift(own.up), up = a + Math.max(0, lift(other.up) - a) * 0.6, b = B[`lap${'LR'[i]}`];
      this.set(b, qmul(qp, qmul(qaxis([0, 0, 1], own.out * 0.6), qaxis([1, 0, 0], -up))), this.at(B.pelvis, this.j[b], s), s);
    }
    for (let b = 0; b < BONES; b++) {
      const { q, t } = this.m[b], k = o + b * 8;
      out[k] = q[0]; out[k + 1] = q[1]; out[k + 2] = q[2]; out[k + 3] = q[3];
      out[k + 4] = t[0]; out[k + 5] = t[1]; out[k + 6] = t[2]; out[k + 7] = s;
    }
    return out;
  }
}

/** PersonRig's bind pose as its own 15 matrices would give it (nothing turned): for the bodies baked into it */
export function bindPose(scale = 1) {
  const c = new Float32Array(31 * 4);
  for (let b = 0; b < 15; b++) { c[b * 8 + 3] = 1; c[b * 8 + 7] = scale; }
  return c;
}
