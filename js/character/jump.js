// js/character/jump.js
// A jump on foot, for js/pedestrians.js PersonRig: from standing off both feet, the knees drawn up at the top; out of a run
// off one foot, a long step through the air onto the other; down onto the balls of the feet, the knees and the hips taking
// the landing, the arms with it. Only numbers here: where a foot is under the body, how far a joint is bent.
import { flow } from './moves.js';

const RISE = 5.2; // m/s: what a jump goes off with (js/controllers.js updatePerson)
const clamp01 = (x) => Math.min(1, Math.max(0, x)), smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, k) => a + (b - a) * k;

// Along the flight (u 0 … 1, the top at 0.5), a foot: ahead of the hips (m) · over where it stands · its pitch (+ the toes down)
const BOTH = [[0, -0.05, 0, 0.95], [0.14, -0.1, 0.02, 1.0], [0.34, -0.17, 0.17, 0.85], [0.52, -0.1, 0.25, 0.5], [0.72, 0.05, 0.16, 0.3], [0.9, 0.09, 0.03, 0.3], [1, 0.07, 0, 0.22]];
const LEAD = [[0, 0.1, 0.3, 0.3], [0.16, 0.26, 0.42, 0.1], [0.36, 0.42, 0.42, -0.05], [0.56, 0.5, 0.32, -0.12], [0.78, 0.44, 0.12, -0.1], [1, 0.27, 0, 0.02]];
const REAR = [[0, -0.42, 0, 1.0], [0.16, -0.6, 0.12, 1.2], [0.36, -0.62, 0.27, 1.25], [0.56, -0.56, 0.32, 1.2], [0.78, -0.42, 0.32, 1.1], [1, -0.24, 0.3, 0.9]];
// ... the body: hips up (m) · their tilt · the chest's · the head's
const BODY_BOTH = [[0, 0.09, 0.02, -0.08, -0.12], [0.2, 0.09, 0.06, -0.02, -0.06], [0.5, 0, 0.3, 0.2, 0.02], [0.8, 0, 0.16, 0.16, 0.12], [1, 0, 0.16, 0.14, 0.14]];
const BODY_STEP = [[0, 0.08, 0.06, 0.0, -0.05], [0.3, 0.05, 0.1, 0.04, -0.02], [0.6, 0.02, 0.14, 0.1, 0.02], [1, -0.03, 0.16, 0.16, 0.08]];
// ... an arm: raised to the front (rad from hanging) · out to the side · the elbow
const ARMS_BOTH = [[0, 1.35, 0.2, 0.75], [0.16, 1.95, 0.3, 0.55], [0.42, 1.5, 0.55, 0.6], [0.68, 0.85, 0.75, 0.55], [1, 0.3, 0.5, 0.6]];
const ARM_AHEAD = [[0, 0.75, 0.15, 1.5], [0.25, 1.35, 0.25, 1.15], [0.6, 1.05, 0.5, 0.8], [1, 0.45, 0.4, 1.0]];
const ARM_BEHIND = [[0, -0.7, 0.25, 0.9], [0.25, -0.75, 0.5, 0.55], [0.6, -0.5, 0.75, 0.45], [1, -0.35, 0.45, 0.8]];

/** The way one is on their way through the air: 0 off the ground … 0.5 the top … 1 down again, by the speed up `v` (m/s) and the height `air` (m) */
export function flight(was, v, air) {
  if (v > 0) return Math.max(was, 0.5 - 0.5 * Math.min(1, v / RISE));
  const soon = air / Math.max(0.5, -v); // (s to the ground: from a wall the legs wait for it)
  return Math.max(was, Math.min(0.5 + 0.5 * Math.min(1, -v / RISE), 0.76 + 0.24 * (1 - clamp01(soon / 0.17))));
}

/**
 * A body in the air at `u`; run 0 … 1: from standing … out of a run; lead: the foot that goes ahead (0 left, 1 right); high 0 … 1: how
 * much of a jump it is (a hop to music hardly bends a knee). → { feet: [[ahead, up, pitch] …], body: [up, tilt, chest, head], arms: [[raised, out, elbow] …] }
 */
export function inTheAir(u, run, lead, high = 1) {
  const both = flow(BOTH, u), blend = (a, b) => a.map((x, i) => mix(x, b[i], run));
  const small = (a, to) => a.map((x, i) => mix(to[i], x, high));
  const feet = [0, 1].map((i) => small(blend(both, flow(i === lead ? LEAD : REAR, u)), [0, 0, 0.25]));
  if (run < 0.5) feet[1 - lead][0] -= 0.05 * high * (1 - run); // (never quite side by side)
  const arms = [0, 1].map((i) => small(blend(flow(ARMS_BOTH, u), flow(i === lead ? ARM_BEHIND : ARM_AHEAD, u)), [0.15, 0.2, 0.4]));
  return { feet, arms, body: small(blend(flow(BODY_BOTH, u), flow(BODY_STEP, u)), [0, 0.04, 0.02, 0]) };
}

/**
 * Down again, `t` s ago, hit the ground with `hard` (1: from a jump on the flat): → { dip: how far the hips sink (m), tilt, chest, back:
 * the hips behind the feet (m), arm: how much of the arms' balance is left 0 … 1 } or null once it is over
 */
export function landing(t, hard, run) {
  if (t > 0.75) return null;
  const T = mix(0.13, 0.085, run), x = t / T, k = x * Math.exp(1 - x) * hard;
  return { dip: k * mix(0.24, 0.05, run), tilt: k * mix(0.34, 0.05, run), chest: k * mix(0.26, 0.12, run), back: k * mix(0.1, 0, run), arm: 1 - smooth(0.05, mix(0.5, 0.28, run), t) };
}
