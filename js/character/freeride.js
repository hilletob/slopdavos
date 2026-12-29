// js/character/freeride.js
// What a skier's or a snowboarder's body does beyond carving (js/character/moves.js): the tuck through a turn, and in the air
// the turns and the somersaults, stretched for the landing and giving way on it. Poses as js/mission-people.js POSES, in the
// frame of the skis or the board; only numbers here.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const mixed = (a, b, k) => (Array.isArray(a) ? a.map((v, i) => mixed(v, b[i], k)) : a + (b - a) * k);
/** `k` of the way from the pose a to b; what b doesn't say stays */
const toward = (a, b, k) => { if (k <= 0.001) return a; const out = { ...a }; for (const key of Object.keys(b)) out[key] = a[key] ? mixed(a[key], b[key], k) : b[key]; return out; };
const both = (f) => [f(1, 0), f(-1, 1)];

/**
 * The tuck, `lean` tan of the angle on the edges (+ to the left; the frame leans with it): the long outer leg takes the turn and the
 * inner knee comes up to the chest, the hips go in, the flat back turns until the shoulders are level again and stays over the outer
 * ski, the hands lead round the turn and the eyes further still. `t`: any clock (the snow comes up through the legs)
 */
export function tucking(lean, t = 0) {
  const l = clamp(lean, -1, 1), A = Math.atan(l), k = Math.min(1, Math.abs(l) / 0.6), chop = 0.007 * Math.sin((t || 0) * 21) + 0.005 * Math.sin((t || 0) * 13.7);
  return {
    hip: [0.07 * l, 0.62 + 0.06 * k + chop, -0.24 + 0.03 * k], hipR: [0.85 - 0.08 * k, 0.24 * A, 0.2 * A], spine: [0.45 - 0.04 * k - chop, 0.55 * A, 0.24 * A], head: [-1.0 + 0.06 * k, 0.5 * l, 0.1 * A],
    hands: both((s) => { const inner = Math.max(0, s * l), outer = Math.max(0, -s * l); return [s * (0.13 + 0.03 * k + 0.09 * outer) + 0.1 * l, 0.73 + 0.03 * k + s * l * 0.12, 0.43 + 0.05 * inner - 0.03 * outer]; }),
    elbows: both((s) => [s * (0.4 + 0.25 * k), -1, 0]), knees: both((s) => [s * 0.05 + 0.34 * l, 0, 1]), feetR: both(() => [0, 0, 0]),
    feet: both((s) => [s * (0.13 + 0.08 * k), 0.13, 0.13 * Math.max(0, s * l) - 0.03 * Math.max(0, -s * l)]), poles: both((s) => [s * 0.1 - 0.12 * l, -0.3, -0.95])
  };
}
/** A snowboarder's pose `p` ducked, `k` 0 … 1: low over the board, the hands drawn in */
export const ducked = (p, k) => toward(p, { hip: [p.hip[0], p.hip[1] - 0.17, p.hip[2] - 0.05], hipR: [p.hipR[0] + 0.3, p.hipR[1], p.hipR[2]], spine: [p.spine[0] + 0.12, p.spine[1], p.spine[2]], head: [p.head[0] - 0.3, p.head[1], p.head[2]], hands: p.hands.map((h) => [h[0] * 0.8, h[1] - 0.2, h[2] + 0.04]) }, k);

export const MIDDLE = 0.75; // m over the skis: what a somersault goes round
/** What a rider's air is like, kept from frame to frame in `m`: k how far they are in it, spin & flip -1 … 1 how fast (+ left, + forwards), near: the snow coming, sink: a landing just taken. `gap`: m over the snow */
export function flying(m, { airborne, air, vy = 0, crashed = false }, gap, dt) {
  const to = (key, v, rate) => { m[key] = (m[key] || 0) + (v - (m[key] || 0)) * (1 - Math.exp(-rate * dt)); }, up = airborne && !crashed;
  if (m.up && !up) m.sink = crashed ? 0 : clamp(m.fall / 7, 0.15, 1); // (the harder it came down)
  m.up = up; m.fall = up ? Math.max(0, -vy) : 0; m.time = up ? (m.time || 0) + dt : 0;
  // (a hop over a bump is no jump: the body only goes for it when it lasts)
  to('k', up ? ease(m.time / 0.16) : 0, up ? 16 : 9); to('spin', up ? clamp((air?.spinRate || 0) / 5, -1, 1) : 0, 11); to('flip', up ? clamp((air?.flipRate || 0) / 4, -1, 1) : 0, 11);
  to('near', up && vy < 0 && gap < -vy * 0.32 ? 1 : 0, 12); to('low', m.sink || 0, 13); m.sink = Math.max(0, (m.sink || 0) - dt * 3.2);
  return m;
}

/** What the eyes go by (js/character/gaze.js), of a rider `r` of js/missions-data-snow.js: how far they still turn before the snow is there (rad, + left; null: on it) */
export function turnToCome(r, height) {
  if (!r.airborne || !r.air) return null;
  let t = 0;
  for (let i = 0; i < 2; i++) { const gap = Math.max(0, r.y - height(r.x + r.vx * t, r.z + r.vz * t)); t = Math.min(4, (r.vy + Math.sqrt(r.vy * r.vy + 2 * 9.81 * gap)) / 9.81); if (!(t >= 0)) return null; }
  return r.air.spinRate * t;
}
/** 0 … 1 (`was` a moment later): do they ride backwards, the other end first */
export function backwards(was, r, dt) {
  const speed = Math.hypot(r.vx, r.vz), busy = r.airborne && Math.abs(r.air?.spinRate || 0) > 1.5;
  if (busy || speed < 1.2 || r.crashT > 0) return was;
  const to = Math.sin(r.heading) * r.vx + Math.cos(r.heading) * r.vz < -0.2 * speed ? 1 : 0;
  return was + (to - was) * (1 - Math.exp(-dt * 7));
}

// On skis in the air: light, the knees a little drawn up; ready for the snow; round a turn; over forwards; over backwards
const FLOAT = { hip: [0, 0.73, -0.12], hipR: [0.46, 0, 0], spine: [0.26, 0, 0], head: [-0.42, 0, 0], hands: both((s) => [s * 0.45, 0.93, 0.3]), elbows: both((s) => [s * 0.9, -0.5, -0.4]), poles: both((s) => [s * 0.35, -0.5, -0.8]) };
const READY = { hip: [0, 0.85, -0.05], hipR: [0.26, 0, 0], spine: [0.24, 0, 0], head: [-0.12, 0, 0], hands: both((s) => [s * 0.43, 1.0, 0.36]), poles: both((s) => [s * 0.25, -0.6, -0.75]) };
/** Turning to the side `w` (+ left): upright and narrow, the chest and the eyes ahead of the skis, one arm drawn round behind, the other across the body */
const turning = (w) => {
  const g = Math.sign(w) || 1;
  return {
    hip: [0.02 * g, 0.72, -0.08], hipR: [0.3, 0.16 * g, -0.1 * g], spine: [0.14, 0.62 * g, -0.05 * g], head: [-0.12, 0.85 * g, 0.06 * g],
    hands: both((s) => (s === g ? [s * 0.34, 0.9, -0.14] : [s * 0.05, 1.02, 0.36])), elbows: both((s) => (s === g ? [s * 0.8, -0.3, -0.9] : [s * 1, -0.35, 0.1])),
    feet: both((s) => [s * 0.115, 0.13, -0.05 * s * g]), poles: both((s) => (s === g ? [s * 0.2, -0.35, -0.9] : [s * 0.55, -0.3, -0.75]))
  };
};
const BALL = { hip: [0, 0.5, -0.2], hipR: [1.0, 0, 0], spine: [0.62, 0, 0], head: [0.12, 0, 0], hands: both((s) => [s * 0.25, 0.5, 0.2]), elbows: both((s) => [s * 0.9, -0.2, -0.3]), poles: both((s) => [s * 0.25, -0.2, -0.95]) };
const BACK = { hip: [0, 0.56, -0.16], hipR: [0.5, 0, 0], spine: [0.1, 0, 0], head: [-0.75, 0, 0], hands: both((s) => [s * 0.38, 0.84, 0.3]), elbows: both((s) => [s * 0.9, -0.4, -0.3]), poles: both((s) => [s * 0.4, -0.35, -0.85]) };

/** The skier's pose `p` as `m` (flying()) has it */
export function skierAloft(p, m) {
  if (m.k > 0.01) {
    let q = toward({ ...p, ...FLOAT, feet: both((s) => [s * 0.13, 0.13, 0]), feetR: both(() => [0, 0, 0]), knees: both((s) => [s * 0.06, 0, 1]) }, turning(m.spin), ease(Math.abs(m.spin)));
    q = toward(q, m.flip > 0 ? BALL : BACK, ease(Math.abs(m.flip)) * 0.95);
    p = toward(p, toward(q, READY, m.near * (1 - 0.75 * Math.abs(m.flip))), m.k);
  }
  return m.low > 0.01 ? toward(p, { hip: [p.hip[0], p.hip[1] - 0.2, p.hip[2] - 0.07], hipR: [p.hipR[0] + 0.32, p.hipR[1], p.hipR[2]], spine: [p.spine[0] + 0.16, p.spine[1], p.spine[2]], head: [p.head[0] - 0.36, p.head[1], p.head[2]], hands: p.hands.map((h, i) => [h[0] + (i ? -0.06 : 0.06), h[1] - 0.12, h[2] + 0.04]) }, m.low) : p;
}
/** The snowboarder's (they face across the board; `g`: 1 the left foot ahead, -1 the right) */
export function boarderAloft(p, m, g = 1) {
  if (m.k > 0.01) {
    const w = m.spin, a = 0.7 * w, c = Math.cos(a), s = Math.sin(a), n = Math.abs(w), low = { ...p, hip: [p.hip[0], 0.66, -0.1], hipR: [0.36, p.hipR[1], 0], spine: [0.26, p.spine[1], 0], head: [-0.24, p.head[1], 0] };
    // (the arms wound round with the turn and drawn in, the eyes ahead of the board as far as a neck goes)
    let q = toward(low, { hipR: [0.26, p.hipR[1] + 0.14 * w, 0], spine: [0.16, p.spine[1] + 0.55 * w, 0], head: [-0.1, clamp(p.head[1] + 0.6 * w, -1.15, 1.15), 0], hands: p.hands.map(([x, y, z]) => [(x * c + z * s) * (1 - 0.28 * n), y - 0.06, (z * c - x * s) * (1 - 0.28 * n) + 0.08 * n]) }, ease(n));
    q = toward(q, { hip: [0, 0.49, -0.2], hipR: [0.85, 0.1 * g, 0], spine: [0.55, 0.1 * g, 0], head: [-0.35, 0.5 * g, 0], hands: both((side) => [side * 0.4, 0.46, 0.16]) }, ease(Math.abs(m.flip)) * 0.95);
    p = toward(p, toward(q, { hip: [p.hip[0], 0.8, -0.04], hipR: [0.18, p.hipR[1], 0], spine: [0.2, p.spine[1], 0], head: [-0.05, p.head[1], 0], hands: p.hands }, m.near * (1 - 0.75 * Math.abs(m.flip))), m.k);
  }
  return m.low > 0.01 ? ducked(p, m.low * 1.15) : p;
}
