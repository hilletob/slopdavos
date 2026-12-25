import { POSES, between, ease } from './mission-people.js';

// js/nightlife-moves.js
// The dance moves of a night out (js/nightlife-dance.js strikes them, js/nightlife.js names them): each a few poses that
// follow one another on the beat, with a turn, a hop or a step aside. Everybody on the floor dances with the same ones.

// --- The moves (a figure's own frame, js/mission-people.js POSES: x to its left, z ahead) ------------------------------------------
const OUT = [[0.7, -0.8, -0.2], [-0.7, -0.8, -0.2]];
export const GROOVE = { ...POSES.stand, hip: [0, 0.9, 0], hipR: [0.03, 0, 0], spine: [0.06, 0, 0], head: [0, 0, 0], hands: [[0.28, 1.16, 0.3], [-0.28, 1.16, 0.3]], elbows: OUT, feet: [[0.17, 0.08, 0.02], [-0.17, 0.08, 0.02]], feetR: [[0, 0.25, 0], [0, -0.25, 0]], knees: [[0.25, 0, 1], [-0.25, 0, 1]] };
const pose = (over) => ({ ...GROOVE, ...over });
const flip = (v) => [-v[0], v[1], v[2]], back = (r) => [r[0], -r[1], -r[2]], swap = (p, f) => [f(p[1]), f(p[0])];
/** The same pose the other way round */
const mirror = (p) => ({ hip: flip(p.hip), hipR: back(p.hipR), spine: back(p.spine), head: back(p.head), hands: swap(p.hands, flip), elbows: swap(p.elbows, flip), feet: swap(p.feet, flip), feetR: swap(p.feetR, back), knees: swap(p.knees, flip) });

const STEP = pose({ hip: [0.07, 0.87, 0], hipR: [0, 0.18, -0.07], spine: [0.06, 0.22, -0.08], head: [0, -0.1, 0.05], hands: [[0.46, 1.12, 0.2], [-0.06, 1.24, 0.36]], feet: [[0.3, 0.08, 0.02], [-0.06, 0.11, -0.02]], feetR: [[0, 0.3, 0], [0.35, -0.1, 0]] });
const UPHANDS = pose({ hip: [0, 0.96, 0], spine: [-0.06, 0, 0], head: [-0.16, 0, 0], hands: [[0.3, 1.98, 0.1], [-0.3, 1.98, 0.1]], elbows: [[1, 0, -0.1], [-1, 0, -0.1]] });
const HALFHANDS = pose({ hip: [0.04, 0.85, -0.03], spine: [0.12, 0, -0.06], hands: [[0.34, 1.6, 0.26], [-0.34, 1.6, 0.26]], elbows: [[1, -0.3, 0], [-1, -0.3, 0]] });
const TWIST = pose({ hip: [0, 0.74, -0.06], hipR: [0.18, 0.55, 0], spine: [0.1, -0.95, 0], head: [-0.1, 0.4, 0], hands: [[0.3, 1.0, 0.32], [-0.42, 1.06, 0.12]], feet: [[0.18, 0.1, 0.03], [-0.18, 0.1, 0.03]], feetR: [[0.25, 0.75, 0], [0.25, 0.4, 0]], knees: [[0.5, 0, 1], [0.15, 0, 1]] });
const POINT = pose({ hip: [0.1, 0.92, 0], hipR: [0, 0, -0.12], spine: [-0.04, -0.2, 0.14], head: [-0.2, -0.5, 0], hands: [[0.24, 0.98, 0.08], [-0.6, 1.88, 0.2]], elbows: [[0.9, 0, -0.5], [-0.8, -0.4, -0.2]], feet: [[0.14, 0.08, 0], [-0.32, 0.08, 0.06]] });
const POINTDOWN = pose({ hip: [-0.05, 0.85, 0], hipR: [0, 0, 0.08], spine: [0.12, 0.3, -0.06], head: [0.2, 0.25, 0], hands: [[0.24, 0.98, 0.08], [0.2, 0.92, 0.32]], elbows: [[0.9, 0, -0.5], [-0.8, -0.4, 0.2]], feet: [[0.14, 0.08, 0], [-0.32, 0.08, 0.06]] });
const ROBOT = pose({ hip: [0, 0.92, 0], hipR: [0, 0, 0], spine: [0, 0.35, 0], head: [0, 0.6, 0], hands: [[0.34, 0.98, 0.36], [-0.34, 1.52, 0.3]], elbows: [[1, -0.2, -0.1], [-1, -0.2, -0.1]] });
const ROBOTBOW = pose({ hip: [0, 0.9, -0.06], hipR: [0.2, 0, 0], spine: [0.42, 0, 0], head: [-0.1, 0, 0], hands: [[0.3, 1.08, 0.52], [-0.3, 1.08, 0.52]], elbows: [[1, 0, -0.1], [-1, 0, -0.1]] });
const TUCK = pose({ hip: [0, 0.94, 0], spine: [0, 0, 0], hands: [[-0.05, 1.28, 0.26], [0.05, 1.22, 0.28]], elbows: [[0.8, -0.3, 0], [-0.8, -0.3, 0]], feet: [[0.06, 0.12, 0.02], [-0.06, 0.12, -0.02]], feetR: [[0.4, 0.1, 0], [0.4, -0.1, 0]] });
const TADA = pose({ hip: [0.05, 0.86, 0], spine: [-0.08, 0, -0.08], head: [-0.15, 0.15, 0], hands: [[0.68, 1.5, 0.16], [-0.68, 1.4, 0.16]], elbows: [[0, -1, -0.2], [0, -1, -0.2]], feet: [[0.26, 0.08, 0.08], [-0.2, 0.08, 0]] });
const WIDE = { feet: [[0.26, 0.08, 0.08], [-0.26, 0.08, -0.06]], knees: [[0.4, 0, 1], [-0.4, 0, 1]] };
const BANGDOWN = pose({ ...WIDE, hip: [0, 0.8, -0.14], hipR: [0.35, 0, 0], spine: [0.6, 0, 0], head: [0.55, 0, 0], hands: [[0.3, 0.86, 0.34], [-0.3, 0.86, 0.34]] });
const BANGUP = pose({ ...WIDE, hip: [0, 0.86, -0.04], hipR: [0.08, 0, 0], spine: [0.05, 0, 0], head: [-0.3, 0, 0], hands: [[0.3, 1.02, 0.34], [-0.3, 1.02, 0.34]] });
const STRUM = pose({ ...WIDE, hip: [0, 0.83, 0.02], hipR: [-0.1, -0.2, 0], spine: [-0.12, 0, 0.1], head: [0.2, 0.3, 0], hands: [[0.56, 1.3, 0.24], [-0.06, 1.04, 0.28]], elbows: [[0.4, -1, 0], [-0.9, 0.1, -0.4]] });
const STRUMDOWN = { ...STRUM, hip: [0, 0.78, 0.02], head: [0.42, 0.3, 0], hands: [[0.56, 1.24, 0.26], [-0.1, 0.84, 0.28]] };
const HOPDOWN = pose({ hip: [0, 0.84, -0.03], spine: [0.1, 0, 0], hands: [[0.32, 1.1, 0.26], [-0.32, 1.1, 0.26]] });
const HOPUP = pose({ hip: [0, 0.95, 0], spine: [-0.02, 0, 0], head: [-0.1, 0, 0], hands: [[0.3, 1.3, 0.24], [-0.34, 1.92, 0.14]], feet: [[0.12, 0.12, -0.04], [-0.12, 0.12, -0.04]], feetR: [[0.6, 0.1, 0], [0.6, -0.1, 0]] });
const NOD = pose({ hip: [0.03, 0.87, 0], hipR: [0, 0.06, -0.03], spine: [0.1, 0.05, 0], head: [0.14, 0, 0] });

const step4 = (b) => { const f = (b % 4) / 4; return ease(Math.min(1, f / 0.42)); };
// keys: the poses, `rate` of them a beat, each reached within `snap` of its time; turn, air, side: with the beats since the move began
const DANCE = {
  idle: { keys: [NOD, GROOVE, mirror(NOD), GROOVE], rate: 2, snap: 0.9 },
  step: { keys: [STEP, mirror(STEP)], rate: 1, snap: 0.55, side: (b) => 0.17 * Math.sin((b - 0.25) * Math.PI) },
  hands: { keys: [UPHANDS, HALFHANDS, UPHANDS, mirror(HALFHANDS)], rate: 2, snap: 0.8 },
  twist: { keys: [TWIST, mirror(TWIST)], rate: 1, snap: 0.7 },
  disco: { keys: [POINT, POINTDOWN, POINT, POINTDOWN, mirror(POINT), mirror(POINTDOWN), mirror(POINT), mirror(POINTDOWN)], rate: 1, snap: 0.4 },
  robot: { keys: [ROBOT, mirror(ROBOT), ROBOTBOW, mirror(ROBOT)], rate: 1, snap: 0.2, stiff: true },
  spin: { keys: [TUCK, TADA, STEP, mirror(STEP)], rate: 1, snap: 0.6, turn: (b) => Math.PI * 2 * step4(b), air: (b) => 0.1 * Math.max(0, Math.sin(Math.min(1, (b % 4) / 1.2) * Math.PI)) },
  bang: { keys: [BANGDOWN, BANGUP], rate: 2, snap: 0.75 },
  guitar: { keys: [STRUMDOWN, STRUM], rate: 2, snap: 0.6, turn: (b) => 0.3 * Math.sin(b * Math.PI / 4) },
  pogo: { keys: [HOPDOWN, HOPUP], rate: 2, snap: 0.8, air: (b) => 0.34 * Math.max(0, Math.sin(((b % 1) - 0.12) / 0.76 * Math.PI)) }
};
export const DANCE_IDS = Object.keys(DANCE);
/** The body `b` beats into the song (0: on the beat), `since` beats after the move began: { pose, air, turn, side } */
export function bodyAt(id, b, since = b) {
  const d = DANCE[id], n = d.keys.length, at = b * d.rate, i = Math.floor(at), k = ease(Math.min(1, (at - i) / d.snap));
  // (the pose of beat i is reached just after it: seen, the body lands on the beat)
  const p = between(d.keys[(((i - 1) % n) + n) % n], d.keys[((i % n) + n) % n], k);
  const bounce = d.stiff ? 0 : 0.035 * Math.max(0, Math.cos((b % 1) * Math.PI * 2));
  return { pose: bounce ? { ...p, hip: [p.hip[0], p.hip[1] - bounce, p.hip[2]] } : p, air: d.air?.(Math.max(0, since)) || 0, turn: d.turn?.(Math.max(0, since)) || 0, side: d.side?.(b) || 0 };
}
