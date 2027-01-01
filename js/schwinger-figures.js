import * as THREE from 'three/webgpu';
import { ACCENT, BONES as B, OUTFITS, boxOf, part, rings } from './mission-people.js';

// js/schwinger-figures.js
// Two Swiss wrestlers and what they do to each other: the bodies for the mission (js/missions-schwinget.js) and for the
// pairs in the other rings of the Sertig Schwinget (js/event-schwinget.js), after the pictures of the feast in the
// Sertig and the ESV's leaflet on the main swings.
//
//   A body's state  { p: the pelvis, r: its turns [pitch, yaw, roll], s: the spine's on it, h: the head's, f: the feet,
//                   g: the hands } in the pair's frame: the ring's middle between them, A at −z looking to +z, B at +z
//                   looking to −z, +x to A's left, metres. A foot: [x, z, y, pitch, yaw] on the ground (its ankle at y, 0.08
//                   when flat, the yaw against the body's), or { b: [x, y, z], k } hanging from the pelvis, k its pitch.
//                   A hand: a point of the other's body (HOLD), { b: [x, y, z] } of its own pelvis' frame, or [x, y, z].
//   MOVES           a swing as keys over time for both; the limbs between them are solved (js/mission-people.js Poser), the
//                   hands on the other's breeches wherever he goes.
//   PairPoser       lays the states on two figures.
//   PairMotion      what the two do now, blended out of what they did before: a stance, a swing, the fight on the ground, the
//                   way up again; `swap`: B throws, A is thrown. Its frame wanders with them over the sawdust.
//   ringPair        a pair that wrestles by itself, for the rings nobody plays in.
// The breeches are the lower part of the outfit's `top` (top2 below `split`, js/mission-people.js), the belt, the rolled
// legs and the sawdust on the back are gear.

const PI = Math.PI;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// --- The clothes ------------------------------------------------------------------------------------------------------------
const LEATHER = 0x3c2618, BUCKLE = 0xc9b06a, DUST = 0xf0d9ae;
/** The belt round the waist, the rolled legs of the breeches, and (kinds 5 and 4) the sawdust on the back, above and below */
const breeches = (hex) => (h) => {
  const w = h.female ? 0.166 : 0.177, d = h.female ? 0.128 : 0.137, low = !!h.low, seg = low ? 10 : 22;
  const hoop = (y, k) => (a) => [Math.cos(a) * (w + k), y - 0.012 * Math.sin(a), Math.sin(a) * (d + k) + 0.004];
  const list = [part(rings([hoop(0.972, 0.004), hoop(0.976, 0.016), hoop(1.012, 0.018), hoop(1.017, 0.004)], seg), LEATHER, B.PELVIS), part(boxOf(0.05, 0.05, 0.016, 0.02, 0.982, d + 0.024), BUCKLE, B.PELVIS)];
  for (const s of [1, -1]) {
    const cuff = (y, k) => (a) => [s * 0.096 + Math.cos(a) * (0.086 + k), y + 0.01 * Math.sin(a * 2), Math.sin(a) * (0.09 + k) - 0.002];
    list.push(part(rings([cuff(0.628, -0.004), cuff(0.632, 0.014), cuff(0.6, 0.02), cuff(0.572, 0.014), cuff(0.576, -0.006)], low ? 8 : 16), hex, s > 0 ? B.THIGH_L : B.THIGH_R));
  }
  if (low) return list;
  let seed = 5;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 230; i++) {
    const upper = i % 5 < 3, y = upper ? 1.17 + rnd() * 0.27 : 0.99 + rnd() * 0.17, x = (rnd() - 0.5) * (upper ? 0.3 : 0.25), c = 0.005 + rnd() * rnd() * 0.018;
    const z = -Math.sqrt(Math.max(0, 1 - (x / 0.2) ** 2)) * (upper ? 0.128 : 0.112) - 0.024;
    list.push(part(boxOf(c * 1.6, c, 0.006, x, y, z + 0.03 * (x / 0.17) ** 2, rnd() - 0.5, x * -3, rnd() * 3), rnd() < 0.6 ? DUST : 0xe2bf8b, upper || y > 1.1 ? B.CHEST : B.PELVIS, upper ? 5 : 4));
  }
  return list;
};
const dressed = (top, zwilch, legs, more = {}) => ({ top, top2: zwilch, split: 0.985, hem: 0.6, puff: 0.007, puff2: 0.02, sleeves: false, legs, shoes: 0xe9e9e6, gear: breeches(zwilch), ...more });
// The Sennen in the blue shirt and dark trousers, the Turner in white, both under breeches of drill
OUTFITS.schwSenn ??= dressed(0x7d9cc4, 0xc4b08c, 0x1c1e23);
OUTFITS.schwSenn2 ??= dressed(0x5f7f86, 0x5a3a2a, 0x23262b, { shoes: 0x2a2c30 });
OUTFITS.schwTurner ??= dressed(0xf1f1ee, 0xcdbb97, 0xe9e8e3);
OUTFITS.schwTurner2 ??= dressed(0xf1f1ee, 0x6a4630, 0xe9e8e3);
OUTFITS.schwGreen ??= dressed(0x2f7f6c, 0xc4b08c, 0x1c1e23, { shoes: 0xc9443a });
OUTFITS.schwKing ??= dressed(0x8a96a8, 0x4d3223, 0x17181c, { belly: 0.03, shoes: 0x2a2c30 });
// (the tattooed one's forearms painted over)
for (const id of ['schwSenn', 'schwSenn2', 'schwTurner', 'schwTurner2', 'schwGreen', 'schwKing']) OUTFITS[`${id}B`] ??= { ...OUTFITS[id], bare: 0x8a5c41 };
OUTFITS.schwCrowd ??= { ...dressed(0xffffff, 0xffffff, 0xffffff), gear: (h) => breeches(ACCENT)({ ...h, low: true }) };

// --- Points to hold -----------------------------------------------------------------------------------------------------------
// [bone, x, y, z] in the bind pose of the other's body (x to his left)
export const HOLD = {
  belt: [B.PELVIS, 0.03, 0.995, -0.15], beltL: [B.PELVIS, 0.15, 0.995, -0.08], beltR: [B.PELVIS, -0.15, 0.995, -0.08], beltF: [B.PELVIS, 0, 0.995, 0.15],
  legR: [B.THIGH_R, -0.13, 0.61, 0.1], legL: [B.THIGH_L, 0.13, 0.61, 0.1], legBack: [B.THIGH_R, -0.12, 0.61, -0.1], kneeR: [B.SHIN_R, -0.11, 0.46, -0.06],
  back: [B.CHEST, 0, 1.27, -0.16], backUp: [B.CHEST, 0.02, 1.38, -0.15], armL: [B.UPPER_ARM_L, 0.25, 1.27, 0], armR: [B.UPPER_ARM_R, -0.25, 1.27, 0], shoulder: [B.CHEST, 0.12, 1.45, -0.1], shoulderR: [B.CHEST, -0.14, 1.44, -0.09], chest: [B.CHEST, 0.02, 1.3, 0.15]
};

// --- States -------------------------------------------------------------------------------------------------------------------
/** The same state for the one opposite: half a turn round the middle */
const flipFoot = (f) => (f.b ? f : [-f[0], -f[1], ...f.slice(2)]);
export const across = (S) => ({ ...S, p: [-S.p[0], S.p[1], -S.p[2]], r: [S.r[0], S.r[1] + PI, S.r[2]], f: S.f.map(flipFoot), g: S.g.map((h) => (Array.isArray(h) ? [-h[0], h[1], -h[2]] : h)) });
const FREE = [{ b: [0.27, -0.1, 0.08] }, { b: [-0.27, -0.1, 0.08] }];

/** The hold: bent, right shoulder to right shoulder, the right hand on the back of his belt, the left on his rolled leg */
export const GRIP = { p: [0.16, 0.79, -0.42], r: [0.62, -0.06, 0.05], s: [0.62, -0.16, 0.12], h: [-0.35, 0.1, 0], f: [[0.27, -0.42, 0.08, 0, 0.25], [-0.12, -0.72, 0.1, 0.25, -0.3]], g: ['legR', 'belt'] };
// What he gives away before the player swings, and before he swings himself: the weight, the feet, the back
export const STANCES = {
  // upright, the legs straight, the hips high: he can be lifted (Kurz)
  high: { ...GRIP, p: [0.16, 0.9, -0.47], r: [0.36, -0.04, 0], s: [0.42, -0.14, 0.12], h: [0.05, 0.05, 0], f: [[0.24, -0.46, 0.08, 0, 0.15], [0.02, -0.56, 0.08, 0, -0.2]], g: ['shoulderR', 'back'] },
  // he pushes: his weight far ahead over the toes, the legs behind him (Hüfter)
  push: { ...GRIP, p: [0.19, 0.74, -0.5], r: [0.86, -0.02, 0], s: [0.5, -0.12, 0.1], h: [-0.1, 0.1, 0], f: [[0.24, -0.94, 0.13, 0.55, 0.1], [-0.12, -1.12, 0.14, 0.6, -0.1]] },
  // he sits back: the hips low and far behind, on his heels (Übersprung)
  back: { ...GRIP, p: [0.17, 0.62, -0.54], r: [0.66, -0.05, 0.03], s: [0.55, -0.12, 0.1], h: [-0.6, 0.05, 0], f: [[0.3, -0.36, 0.08, -0.1, 0.35], [-0.16, -0.4, 0.08, -0.1, -0.35]] },
  // the right leg far ahead and all his weight on it (Brienzer)
  step: { ...GRIP, p: [0.12, 0.72, -0.38], r: [0.55, 0.24, -0.16], s: [0.62, -0.3, 0.2], h: [-0.3, -0.2, 0], f: [[0.34, -0.86, 0.12, 0.45, 0.45], [-0.1, -0.12, 0.08, 0, 0.05]] },
  // gathering for a swing of his own: low, coiled, the left hip already turning in
  coil: { ...GRIP, p: [0.13, 0.66, -0.4], r: [0.6, -0.46, 0.14], s: [0.5, 0.2, 0.05], h: [-0.55, 0.5, 0], f: [[0.24, -0.24, 0.08, 0, -0.1], [-0.26, -0.62, 0.11, 0.35, -0.5]] },
  // braced against one: wide and low
  brace: { ...GRIP, p: [0.18, 0.64, -0.48], r: [0.78, 0, 0], s: [0.5, -0.1, 0.1], h: [-0.45, 0, 0], f: [[0.42, -0.62, 0.08, 0, 0.5], [-0.28, -0.86, 0.1, 0.2, -0.5]] }
};
// How the other one's hands and hips follow them
export const ANSWERS = {
  high: { ...GRIP, p: [0.16, 0.76, -0.4], g: ['legR', 'belt'] },
  push: { ...GRIP, p: [0.16, 0.8, -0.46], r: [0.5, -0.06, 0.05], g: ['armR', 'belt'] },
  back: { ...GRIP, p: [0.16, 0.76, -0.36], r: [0.7, -0.06, 0.05] },
  step: GRIP, coil: GRIP, brace: { ...GRIP, p: [0.16, 0.77, -0.38], r: [0.68, -0.06, 0.05], g: ['armR', 'belt'] }
};

// Before and after: standing apart, the hand held out, on the back, on the knees over him
const OPEN = [[0.13, -0.75, 0.08, 0, 0.15], [-0.13, -0.75, 0.08, 0, -0.15]];
export const STAND = { p: [0, 0.95, -0.75], r: [0.03, 0, 0], s: [0.03, 0, 0], h: [0, 0, 0], f: OPEN, g: FREE };
export const SHAKE = { p: [0.06, 0.94, -0.42], r: [0.07, 0.05, 0], s: [0.08, 0.22, 0], h: [0.05, -0.1, 0], f: [[0.2, -0.46, 0.08, 0, 0.2], [-0.06, -0.3, 0.08, 0, 0]], g: [{ b: [0.27, -0.1, 0.06] }, [0, 1.06, 0]] };
/** Reaching over to take the hold: the hands open before the other */
export const REACH = { p: [0.1, 0.86, -0.62], r: [0.4, -0.05, 0], s: [0.5, -0.1, 0.05], h: [-0.45, 0, 0], f: [[0.26, -0.56, 0.08, 0, 0.25], [-0.14, -0.86, 0.09, 0.15, -0.25]], g: [[0.22, 0.86, 0.02], [-0.06, 1.05, 0.06]] };

/** He sits in the sawdust and gets a hand, the other one bent at his side; and up again, a quarter turn round */
const HELP = { p: [-0.66, 0.84, 0.3], r: [0.5, PI / 2, 0], s: [0.35, 0, 0], h: [-0.1, 0, 0], f: [[-0.55, 0.08, 0.08, 0, 0.1], [-0.76, 0.48, 0.08, 0, -0.2]], g: [{ b: [0.27, -0.12, 0.1] }, [-0.14, 0.72, 0.2]] };
const SIT = { p: [0.02, 0.15, 0.5], r: [-0.25, PI, 0], s: [0.45, 0, 0], h: [-0.1, 0.4, 0], f: [[-0.16, -0.06, 0.08, 0, 0.1], [0.2, 0.0, 0.08, 0, -0.1]], g: [[-0.12, 0.06, 0.86], [-0.14, 0.72, 0.2]] };
/** The winner behind him, wiping the sawdust off his back */
const WIPER = { p: [0.1, 0.92, -0.42], r: [0.12, 0, 0], s: [0.16, 0, 0], h: [0.15, -0.1, 0], f: [[0.24, -0.4, 0.08, 0, 0.15], [-0.04, -0.62, 0.08, 0, -0.15]], g: [{ b: [0.27, -0.1, 0.1] }, 'back'] };
const WIPED = { p: [0, 0.92, 0.18], r: [0.18, 0, 0], s: [0.2, 0, 0], h: [0.1, 0, 0], f: [[0.13, 0.16, 0.08, 0, 0.12], [-0.13, 0.2, 0.08, 0, -0.12]], g: [{ b: [0.2, -0.32, 0.2] }, { b: [-0.2, -0.32, 0.2] }] };

const LAID = { p: [0.02, 0.135, 0.42], r: [-PI / 2, PI, 0], s: [0.05, 0, 0], h: [0.2, 0, 0], f: [[-0.22, 0.02, 0.08, 0, 0.1], [0.2, -0.22, 0.09, -0.6, -0.1]], g: ['back', { b: [-0.42, 0.42, -0.05] }] };
/** Over him, chest on chest, both hands still on the breeches */
const OVER = { p: [0.03, 0.43, 0.08], r: [1.28, 0, 0], s: [0.24, 0, 0], h: [-0.35, 0.5, 0], f: [[0.32, -0.52, 0.15, 1.0, 0.2], [-0.3, -0.66, 0.15, 1.05, -0.2]], g: ['beltR', 'beltL'] };

// --- The swings ---------------------------------------------------------------------------------------------------------------
// t: s. `turn`: how far the pair has turned about its middle (rad, + to A's left). `hit`: when he lands. `lift`: the way
// back for one that did not go through runs from there.
const key = (t, a, b, turn = 0) => ({ t, a, b, turn });
const G2 = across(GRIP);
export const MOVES = {
  // Kurz: a quarter turn, the left hip deep under him, up with arms, hip and leg, on round and down under oneself
  kurz: {
    hit: 1.2, lift: 0.62, keys: [
      key(0, GRIP, G2),
      key(0.28, { p: [0.1, 0.66, -0.2], r: [0.3, -0.75, 0.1], s: [0.3, 0.3, 0], h: [-0.3, 0.5, 0], f: [[0.02, 0.04, 0.08, 0, -0.1], [-0.12, -0.52, 0.09, 0.1, -0.4]], g: ['beltR', 'belt'] },
        { ...G2, p: [-0.06, 0.86, 0.26], r: [0.36, PI - 0.1, 0], s: [0.55, 0, 0.06], f: [[-0.3, 0.36, 0.09, 0.1, 0.2], [0.18, 0.44, 0.12, 0.4, -0.2]], g: ['back', 'belt'] }, -0.15),
      key(0.62, { p: [0.05, 0.88, -0.14], r: [-0.12, -0.85, 0.06], s: [-0.1, 0.25, 0], h: [0.1, 0.3, 0], f: [[0.02, 0.06, 0.08, 0, -0.1], [-0.14, -0.36, 0.08, 0, -0.3]], g: ['beltR', 'belt'] },
        { p: [0.0, 1.17, 0.17], r: [0.3, PI - 0.2, 0.05], s: [0.45, 0, 0], h: [0.1, 0, 0], f: [{ b: [0.2, -0.7, -0.3], k: 0.7 }, { b: [-0.2, -0.72, -0.12], k: 0.6 }], g: ['back', 'shoulder'] }, -0.6),
      key(0.92, { p: [0.04, 0.78, -0.02], r: [0.42, -0.7, 0], s: [0.3, 0.3, 0], h: [0, 0.3, 0], f: [[0.06, 0.1, 0.08, 0, 0], [-0.18, -0.34, 0.1, 0.3, -0.3]], g: ['beltR', 'belt'] },
        { p: [0.05, 0.92, 0.36], r: [-0.75, PI - 0.1, 0.1], s: [0.1, 0, 0], h: [0.3, 0, 0], f: [{ b: [0.18, -0.62, 0.34], k: 0.2 }, { b: [-0.2, -0.7, 0.2], k: 0.4 }], g: ['back', { b: [-0.45, 0.3, 0.2] }] }, -1.35),
      key(1.2, { ...OVER, p: [0.05, 0.5, 0.02], r: [1.05, -0.2, 0], f: [[0.26, -0.3, 0.1, 0.9, 0.2], [-0.24, -0.56, 0.11, 1.05, -0.2]] }, { ...LAID, p: [0.02, 0.15, 0.44], f: [{ b: [0.2, -0.45, 0.42], k: 0 }, { b: [-0.18, -0.6, 0.3], k: 0.2 }] }, -1.8),
      key(1.5, OVER, LAID, -1.95)
    ]
  },
  // Übersprung: a feint to the right, then to the left in a flash, the right leg deep behind his right one, over backwards
  uebersprung: {
    hit: 1.02, lift: 0.52, keys: [
      key(0, GRIP, G2),
      key(0.2, { ...GRIP, p: [0.12, 0.7, -0.4], r: [0.5, -0.4, 0.1], s: [0.5, 0, 0.1] }, G2, -0.12),
      key(0.52, { p: [0.17, 0.76, -0.06], r: [0.42, 0.5, -0.05], s: [0.36, 0.05, 0], h: [-0.2, -0.2, 0], f: [[0.2, -0.5, 0.11, 0.35, 0.2], [0.24, 0.38, 0.09, 0.1, -0.1]], g: ['beltR', 'back'] },
        { ...G2, p: [-0.04, 0.82, 0.32], r: [0.02, PI + 0.1, 0.1], s: [0.2, 0, 0], h: [0.1, 0, 0], f: [[-0.24, 0.4, 0.08, 0, 0.2], [0.12, 0.18, 0.09, -0.1, -0.2]], g: ['back', 'belt'] }, 0.15),
      key(0.8, { p: [0.14, 0.6, 0.12], r: [0.8, 0.3, 0], s: [0.3, 0, 0], h: [-0.2, 0, 0], f: [[0.22, -0.52, 0.12, 0.6, 0.2], [0.27, 0.34, 0.1, 0.3, 0]], g: ['beltR', 'shoulderR'] },
        { p: [0.0, 0.5, 0.52], r: [-0.95, PI + 0.05, 0.12], s: [0.15, 0, 0], h: [0.35, 0, 0], f: [[-0.24, 0.14, 0.1, -0.4, 0.1], { b: [-0.36, -0.6, 0.36], k: -0.1 }], g: ['back', { b: [-0.5, 0.3, 0.1] }] }, 0.3),
      key(1.02, { ...OVER, p: [0.08, 0.42, 0.14], r: [1.16, 0.1, 0], f: [[0.3, -0.44, 0.11, 0.95, 0.2], [-0.28, -0.42, 0.11, 1.0, -0.2]] }, { ...LAID, p: [0.01, 0.145, 0.5], f: [[-0.26, 0.06, 0.09, -0.3, 0.1], { b: [-0.4, -0.5, 0.45], k: 0 }] }, 0.38),
      key(1.3, { ...OVER, p: [0.03, 0.43, 0.15] }, { ...LAID, p: [0.02, 0.135, 0.49], f: [[-0.28, 0.02, 0.08, 0, 0.1], [0.46, -0.1, 0.09, -0.5, -0.2]] }, 0.4)
    ]
  },
  // Hüfter: the left hip deep before his, the legs stretched, a deep bow: head over heels over the hip
  huefter: {
    hit: 1.22, lift: 0.56, keys: [
      key(0, GRIP, G2),
      key(0.3, { p: [0.04, 0.62, 0.02], r: [0.35, -1.9, 0.05], s: [0.2, 0.1, 0], h: [-0.2, 0.2, 0], f: [[0.16, 0.06, 0.08, 0, 0.1], [-0.2, -0.14, 0.09, 0, -0.1]], g: ['belt', 'armL'] },
        { ...G2, p: [-0.02, 0.86, 0.32], r: [0.42, PI, 0], s: [0.4, 0, 0], h: [0.1, 0, 0], f: [[-0.24, 0.5, 0.11, 0.35, 0.1], [0.16, 0.56, 0.13, 0.5, -0.1]], g: ['shoulderR', 'beltL'] }, 0),
      key(0.56, { p: [0.0, 0.8, 0.0], r: [0.85, -2.7, 0], s: [0.35, 0, 0], h: [0, 0, 0], f: [[0.2, 0.0, 0.08, 0, 0], [-0.2, -0.02, 0.08, 0, 0]], g: ['belt', 'armL'] },
        { p: [0.0, 1.13, 0.17], r: [1.35, PI, 0], s: [0.3, 0, 0], h: [0.1, 0, 0], f: [{ b: [0.2, -0.72, -0.2], k: 0.8 }, { b: [-0.18, -0.6, -0.36], k: 0.8 }], g: ['chest', 'beltL'] }, 0),
      key(0.86, { p: [0.0, 0.8, 0.1], r: [1.35, -3.0, 0], s: [0.4, 0, 0], h: [-0.2, 0, 0], f: [[0.2, 0.06, 0.08, 0, 0], [-0.2, 0.0, 0.08, 0, 0]], g: ['belt', 'armL'] },
        { p: [0.1, 1.04, -0.46], r: [3.1, PI, 0], s: [0.25, 0, 0], h: [0.5, 0, 0], f: [{ b: [0.18, -0.62, 0.2], k: 0.4 }, { b: [-0.2, -0.7, -0.05], k: 0.6 }], g: ['chest', { b: [-0.4, 0.2, 0.3] }] }, 0),
      key(1.22, { p: [-0.04, 0.62, -0.2], r: [1.2, -3.5, 0], s: [0.3, 0, 0], h: [-0.1, 0, 0], f: [[0.12, 0.06, 0.12, 0.4, 0], [-0.4, -0.36, 0.08, 0, 0]], g: ['belt', 'shoulderR'] },
        { p: [0.2, 0.15, -1.18], r: [4.6, PI, 0], s: [0.12, 0, 0], h: [0.3, 0, 0], f: [{ b: [0.2, -0.5, 0.4], k: 0 }, { b: [-0.2, -0.62, 0.3], k: 0.2 }], g: [{ b: [0.42, 0.42, 0.05] }, { b: [-0.45, 0.4, 0] }] }, 0),
      key(1.72, { p: [-0.36, 0.46, -0.92], r: [1.2, -PI * 1.5, 0], s: [0.3, 0, 0], h: [-0.3, 0.2, 0], f: [[-0.92, -1.12, 0.15, 1.0, 0.1], [-1.0, -0.66, 0.15, 1.05, -0.1]], g: ['beltL', 'shoulder'] },
        { p: [0.2, 0.135, -1.16], r: [PI * 1.5, PI, 0], s: [0.05, 0, 0], h: [0.2, 0, 0], f: [[0.02, -1.66, 0.08, 0, 0.1], [0.36, -1.84, 0.08, -0.3, -0.1]], g: [{ b: [0.42, 0.42, -0.02] }, { b: [-0.42, 0.36, -0.02] }] }, 0)
    ]
  },
  // Brienzer: the arm over his back to the far leg, the left leg hooks his right one from inside and swings up: head over heels
  brienzer: {
    hit: 1.16, lift: 0.52, keys: [
      key(0, GRIP, G2),
      key(0.26, { p: [0.12, 0.74, -0.1], r: [0.5, -0.95, 0.1], s: [0.3, 0.1, 0], h: [-0.2, 0.2, 0], f: [[0.14, 0.12, 0.1, 0.2, 0], [-0.1, -0.36, 0.08, 0, -0.1]], g: ['belt', 'legR'] },
        { ...G2, p: [-0.05, 0.84, 0.28], r: [0.55, PI, 0], s: [0.5, 0, 0], h: [0.1, 0, 0], g: ['beltR', 'belt'] }, 0),
      key(0.52, { p: [0.06, 0.8, -0.12], r: [0.95, -1.5, 0.15], s: [0.3, 0, 0], h: [-0.1, 0.2, 0], f: [{ b: [0.12, -0.7, -0.42], k: 0.6 }, [-0.02, -0.26, 0.08, 0, 0]], g: ['belt', 'legR'] },
        { p: [-0.02, 1.02, 0.16], r: [1.2, PI + 0.2, -0.1], s: [0.35, 0, 0], h: [0.1, 0, 0], f: [{ b: [0.18, -0.68, -0.25], k: 0.7 }, { b: [-0.24, -0.62, -0.32], k: 0.8 }], g: ['beltR', 'belt'] }, -0.2),
      key(0.82, { p: [0.02, 0.72, -0.1], r: [1.4, -1.9, 0.1], s: [0.3, 0, 0], h: [-0.1, 0.2, 0], f: [{ b: [0.14, -0.6, -0.55], k: 0.6 }, [-0.02, -0.14, 0.08, 0, 0]], g: ['belt', 'shoulder'] },
        { p: [0.08, 0.96, -0.42], r: [2.9, PI + 0.2, 0], s: [0.25, 0, 0], h: [0.5, 0, 0], f: [{ b: [0.2, -0.6, 0.1], k: 0.5 }, { b: [-0.24, -0.64, 0.22], k: 0.4 }], g: ['chest', { b: [-0.4, 0.2, 0.3] }] }, -0.5),
      key(1.16, { p: [-0.02, 0.6, -0.24], r: [1.2, -3.3, 0], s: [0.3, 0, 0], h: [-0.1, 0, 0], f: [[0.1, 0.1, 0.13, 0.5, 0], [-0.4, -0.36, 0.08, 0, 0]], g: ['belt', 'shoulderR'] },
        { p: [0.2, 0.15, -1.18], r: [4.6, PI, 0], s: [0.12, 0, 0], h: [0.3, 0, 0], f: [{ b: [0.2, -0.5, 0.4], k: 0 }, { b: [-0.2, -0.62, 0.3], k: 0.2 }], g: [{ b: [0.42, 0.42, 0.05] }, { b: [-0.45, 0.4, 0] }] }, -0.7),
      key(1.64, { p: [-0.36, 0.46, -0.92], r: [1.2, -PI * 1.5, 0], s: [0.3, 0, 0], h: [-0.3, 0.2, 0], f: [[-0.92, -1.12, 0.15, 1.0, 0.1], [-1.0, -0.66, 0.15, 1.05, -0.1]], g: ['beltL', 'shoulder'] },
        { p: [0.2, 0.135, -1.16], r: [PI * 1.5, PI, 0], s: [0.05, 0, 0], h: [0.2, 0, 0], f: [[0.02, -1.66, 0.08, 0, 0.1], [0.36, -1.84, 0.08, -0.3, -0.1]], g: [{ b: [0.42, 0.42, -0.02] }, { b: [-0.42, 0.36, -0.02] }] }, -0.75)
    ]
  }
};
export const SWINGS = ['kurz', 'huefter', 'uebersprung', 'brienzer'];

// --- Between the keys -----------------------------------------------------------------------------------------------------------
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _o = new THREE.Vector3();
const euler = (r, out) => out.setFromEuler(_e.set(r[0], r[1], r[2], 'YXZ'));

/** A state worked out: vectors and quaternions in the pair's frame, the hands as weighted holds */
const blank = () => ({ p: new THREE.Vector3(), q: new THREE.Quaternion(), s: [0, 0, 0], h: [0, 0, 0], feet: [0, 1].map(() => ({ p: new THREE.Vector3(), q: new THREE.Quaternion() })), hands: [[], []] });
function setFoot(out, f, i, S, p, q) {
  if (f.b) { out.p.set(f.b[0], f.b[1], f.b[2]).applyQuaternion(q).add(p); euler([f.k || 0, 0, 0], _q2); out.q.copy(q).multiply(_q2); return out; }
  out.p.set(f[0], Math.max(f[2] ?? 0.08, f[3] > 0 ? 0.055 + 0.125 * Math.sin(Math.min(f[3], 0.8)) : 0), f[1]);
  euler([f[3] || 0, (S.r[1] || 0) + (f[4] ?? 0), 0], out.q);
  return out;
}
export function resolve(S, out = blank()) {
  out.p.set(...S.p); euler(S.r, out.q);
  for (let i = 0; i < 3; i++) { out.s[i] = S.s[i]; out.h[i] = S.h[i]; }
  S.f.forEach((f, i) => setFoot(out.feet[i], f, i, S, out.p, out.q));
  S.g.forEach((h, i) => { out.hands[i].length = 0; out.hands[i].push([h, 1]); });
  return out;
}
const _mq = new THREE.Quaternion(), _mf = [new THREE.Quaternion(), new THREE.Quaternion()];
/** a towards b by k (into a) */
export function mix(a, b, k) {
  if (k <= 0) return a;
  // (who turns round on his feet: the feet go the same way round as the hips, half a turn has two)
  const up = (q) => 1 - 2 * (q.x * q.x + q.z * q.z), onFeet = up(a.q) > 0.7 && up(b.q) > 0.7;
  if (onFeet) for (let i = 0; i < 2; i++) { a.feet[i].q.premultiply(_mq.copy(a.q).invert()); _mf[i].copy(b.q).invert().multiply(b.feet[i].q); }
  a.p.lerp(b.p, k); a.q.slerp(b.q, k);
  for (let i = 0; i < 3; i++) { a.s[i] = lerp(a.s[i], b.s[i], k); a.h[i] = lerp(a.h[i], b.h[i], k); }
  for (let i = 0; i < 2; i++) {
    a.feet[i].p.lerp(b.feet[i].p, k);
    if (onFeet) a.feet[i].q.slerp(_mf[i], k).premultiply(a.q); else a.feet[i].q.slerp(b.feet[i].q, k);
    const list = a.hands[i];
    for (const h of list) h[1] *= 1 - k;
    for (const [spec, w] of b.hands[i]) { const same = list.find((h) => h[0] === spec); if (same) same[1] += w * k; else list.push([spec, w * k]); }
    for (let j = list.length - 1; j >= 0; j--) if (list[j][1] < 0.01) list.splice(j, 1);
  }
  return a;
}
// (a curve through the keys that never swings past them)
function curve(ks, i, u, get) {
  const v1 = get(ks[i]), v2 = get(ks[i + 1]), h = ks[i + 1].t - ks[i].t, d = (v2 - v1) / h;
  const slope = (j) => {
    if (j <= 0 || j >= ks.length - 1) return 0;
    const l = (get(ks[j]) - get(ks[j - 1])) / (ks[j].t - ks[j - 1].t), r = (get(ks[j + 1]) - get(ks[j])) / (ks[j + 1].t - ks[j].t);
    return l * r <= 0 ? 0 : 2 * l * r / (l + r);
  };
  const m1 = slope(i) * h, m2 = slope(i + 1) * h, u2 = u * u, u3 = u2 * u;
  return d === 0 && !m1 && !m2 ? v1 : v1 * (2 * u3 - 3 * u2 + 1) + m1 * (u3 - 2 * u2 + u) + v2 * (3 * u2 - 2 * u3) + m2 * (u3 - u2);
}
const _s = { p: [0, 0, 0], r: [0, 0, 0], s: [0, 0, 0], h: [0, 0, 0], f: null, g: null }, _f1 = { p: new THREE.Vector3(), q: new THREE.Quaternion() }, _f2 = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
/** One body of a move at t: into `out`; returns how far the pair has turned */
export function moveAt(move, t, who, out) {
  const ks = move.keys, n = ks.length;
  t = clamp(t, 0, ks[n - 1].t);
  let i = 0;
  while (i < n - 2 && t > ks[i + 1].t) i++;
  const k0 = ks[i], k1 = ks[i + 1], u = (t - k0.t) / (k1.t - k0.t), e = smooth(u);
  for (const part of ['p', 'r', 's', 'h']) for (let c = 0; c < 3; c++) _s[part][c] = curve(ks, i, u, (k) => k[who][part][c]);
  out.p.set(..._s.p); euler(_s.r, out.q);
  for (let c = 0; c < 3; c++) { out.s[c] = _s.s[c]; out.h[c] = _s.h[c]; }
  for (let j = 0; j < 2; j++) {
    const a = k0[who], b = k1[who], fa = setFoot(_f1, a.f[j], j, a, out.p, out.q), fb = setFoot(_f2, b.f[j], j, b, out.p, out.q), F = out.feet[j];
    F.p.copy(fa.p).lerp(fb.p, e); F.q.copy(fa.q).slerp(fb.q, e);
    // (a foot set elsewhere is lifted on its way)
    if (!a.f[j].b && !b.f[j].b) F.p.y += Math.min(0.1, Math.hypot(fa.p.x - fb.p.x, fa.p.z - fb.p.z) * 0.3) * Math.sin(u * PI);
    const H = out.hands[j];
    H.length = 0;
    if (a.g[j] === b.g[j] || e < 0.01) H.push([a.g[j], 1]); else if (e > 0.99) H.push([b.g[j], 1]); else H.push([a.g[j], 1 - e], [b.g[j], e]);
  }
  return curve(ks, i, u, (k) => k.turn);
}

// --- On the ground: the Bur ---------------------------------------------------------------------------------------------------
// He lies on his front across the pair, A over him from the side; `u` 0: on the front, 1: on the back
const PRONE = { p: [0.0, 0.2, 0.3], r: [1.5, PI / 2, 0], s: [0.05, 0, 0], h: [-0.35, 0.4, 0], f: [{ b: [0.16, -0.82, -0.04], k: 1.1 }, { b: [-0.22, -0.8, -0.02], k: 1.0 }], g: [[0.72, 0.06, 0.62], [0.68, 0.06, 0.06]] };
const TURNED = { p: [0.0, 0.14, 0.44], r: [-1.5, -PI / 2, 0], s: [0.05, 0, 0], h: [0.25, 0, 0], f: [{ b: [0.16, -0.72, 0.2], k: 0 }, { b: [-0.18, -0.78, 0.04], k: 0.3 }], g: ['shoulderR', { b: [-0.42, 0.4, 0] }] };
const PIN = { p: [0.02, 0.45, -0.22], r: [1.05, 0.05, 0], s: [0.35, 0.1, 0], h: [-0.35, 0, 0], f: [[0.3, -0.72, 0.15, 1.0, 0.1], [-0.26, -0.86, 0.15, 1.05, -0.1]], g: ['beltL', 'kneeR'] };
const PIN2 = { p: [0.26, 0.45, 0.0], r: [1.2, 0, 0], s: [0.3, 0, 0], h: [-0.3, 0.3, 0], f: [[0.5, -0.56, 0.15, 1.0, 0.2], [-0.02, -0.66, 0.15, 1.05, -0.2]], g: ['chest', 'beltL'] };
const pinned = [resolve(PIN), resolve(PIN2)];
export function groundState(who, u, heave, out) {
  if (who === 'a') { mix(copy(out, pinned[0]), pinned[1], smooth(u)); out.p.y += heave * 0.09; return out; }
  // (he rolls about his own length: the head stays at +x, from the front over the side onto the back)
  const roll = smooth(u) * PI, side = Math.sin(roll);
  resolve(u < 0.5 ? PRONE : TURNED, out);
  out.p.set(0, lerp(PRONE.p[1], TURNED.p[1], u) + side * 0.07 + heave * 0.12, lerp(PRONE.p[2], TURNED.p[2], u));
  euler([PI / 2 - heave * 0.25 * Math.cos(roll), PI / 2, 0], _q2);
  out.q.setFromAxisAngle(_v.set(1, 0, 0), roll).multiply(_q2);
  for (let i = 0; i < 2; i++) {
    const a = PRONE.f[i], b = TURNED.f[i], x = [0, 1, 2].map((c) => lerp(a.b[c], b.b[c], u));
    setFoot(out.feet[i], { b: x, k: lerp(a.k, b.k, u) }, i, PRONE, out.p, out.q);
    out.feet[i].p.y = Math.max(0.07, out.feet[i].p.y);
    out.hands[i].length = 0; out.hands[i].push([PRONE.g[i], 1 - smooth(u * 2)], [TURNED.g[i], smooth(u * 2)]);
  }
  out.s[0] = 0.05 - heave * 0.3; out.h[0] = lerp(-0.35, 0.25, u); out.h[1] = lerp(0.4, 0, u);
  return out;
}
export function copy(out, S) {
  out.p.copy(S.p); out.q.copy(S.q);
  for (let i = 0; i < 3; i++) { out.s[i] = S.s[i]; out.h[i] = S.h[i]; }
  for (let i = 0; i < 2; i++) { out.feet[i].p.copy(S.feet[i].p); out.feet[i].q.copy(S.feet[i].q); out.hands[i].length = 0; for (const [h, w] of S.hands[i]) out.hands[i].push([h, w]); }
  return out;
}
export const state = blank;

// --- On the figures -------------------------------------------------------------------------------------------------------------
const pose = { hip: [0, 0, 0], hipR: [0, 0, 0], spine: null, head: null, hands: [[0.3, -0.1, 0.1], [-0.3, -0.1, 0.1]], elbows: [[0.7, -0.5, -0.5], [-0.7, -0.5, -0.5]], feet: [[0, 0, 0], [0, 0, 0]], feetR: [[0, 0, 0], [0, 0, 0]], knees: [[0, 0, 1], [0, 0, 1]] };
const IDENTITY = new THREE.Quaternion(), _yaw = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), _t = new THREE.Vector3(), _pw = new THREE.Vector3(), _qw = new THREE.Quaternion(), _hand = new THREE.Vector3(), _pole = new THREE.Vector3();

/** A point of the bind pose on the bone of a rig, in the world */
export function bonePoint(rig, [bone, x, y, z], out) {
  const a = rig.pose, o = bone * 8;
  return out.set(x, y, z).applyQuaternion(_q.set(a[o], a[o + 1], a[o + 2], a[o + 3])).multiplyScalar(rig.s).add(_o.set(a[o + 4], a[o + 5], a[o + 6]));
}
const ARMS = [[B.UPPER_ARM_L, B.FOREARM_L], [B.UPPER_ARM_R, B.FOREARM_R]], FASTEST = 11, _qc = new THREE.Quaternion(), _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _root = new THREE.Vector3(), _mid = new THREE.Vector3(), _cj = new THREE.Vector3();
/** No arm turns faster than FASTEST (rad/s) against the body: an elbow would else flip over where the arm points the way it bends */
function calmArms(who, dt) {
  const { rig } = who, a = rig.pose, j = rig.bind, s = rig.s, c = B.CHEST * 8, was = who.armsWere ??= [0, 1, 2, 3].map(() => new THREE.Quaternion()), on = who.armsKnown && dt > 0 && dt < 0.12;
  _qc.set(a[c], a[c + 1], a[c + 2], a[c + 3]);
  _cj.copy(j[B.CHEST]).applyQuaternion(_qc).multiplyScalar(s).add(_v.set(a[c + 4], a[c + 5], a[c + 6]));
  ARMS.forEach(([upper, fore], i) => {
    const turned = (b) => _qb.set(a[b * 8], a[b * 8 + 1], a[b * 8 + 2], a[b * 8 + 3]), keep = (q, k) => { const d = q.angleTo(was[k]), most = FASTEST * dt; if (on && d > most) q.copy(_q.copy(was[k]).slerp(q, most / d)); was[k].copy(q); return on && d > most; };
    const U = _qa.copy(_qc).invert().multiply(turned(upper)).clone(), F = _qa.copy(turned(upper)).invert().multiply(turned(fore)).clone();
    const slow = keep(U, i * 2), slower = keep(F, i * 2 + 1);
    if (!slow && !slower) return;
    U.premultiply(_qc); F.premultiply(U);
    _root.copy(j[upper]).sub(j[B.CHEST]).multiplyScalar(s).applyQuaternion(_qc).add(_cj);
    rig.writeBone(upper, U, _root);
    rig.writeBone(fore, F, _mid.copy(j[fore]).sub(j[upper]).multiplyScalar(s).applyQuaternion(U).add(_root));
  });
  who.armsKnown = true;
}
/** Two figures in one hold. at: { x, y, z, yaw }: the pair's middle on the ground and which way its +z looks */
export class PairPoser {
  constructor() { this.a = blank(); this.b = blank(); }
  /** One body of a state onto a Poser, without its hands on the other */
  body(who, S, at, turn = 0) {
    const s = who.rig.s, yaw = _yaw.setFromAxisAngle(UP, at.yaw + turn);
    _pw.set(S.p.x, S.p.y * s, S.p.z).applyQuaternion(yaw); _pw.x += at.x; _pw.y += at.y; _pw.z += at.z;
    _qw.copy(yaw).multiply(S.q);
    pose.spine = S.s; pose.head = S.h;
    for (let i = 0; i < 2; i++) {
      const F = S.feet[i];
      _t.set(F.p.x, F.p.y * s, F.p.z).applyQuaternion(yaw); _t.x += at.x - _pw.x; _t.y += at.y - _pw.y; _t.z += at.z - _pw.z;
      pose.feet[i][0] = _t.x / s; pose.feet[i][1] = _t.y / s; pose.feet[i][2] = _t.z / s;
      _e.setFromQuaternion(_q.copy(yaw).multiply(F.q), 'YXZ');
      pose.feetR[i][0] = _e.x; pose.feetR[i][1] = _e.y; pose.feetR[i][2] = _e.z;
      // (the knee: between where the hips and the foot look)
      _t.set(i ? -0.22 : 0.22, 0.1, 1).applyQuaternion(_qw).addScaledVector(_v.set(0, 0, 1).applyQuaternion(_q), 0.7);
      pose.knees[i][0] = _t.x; pose.knees[i][1] = _t.y; pose.knees[i][2] = _t.z;
    }
    who.strike(pose, _pw.x, _pw.y, _pw.z, IDENTITY, { lean: _qw });
  }
  hands(who, S, other, at, turn = 0) {
    const s = who.rig.s, a = who.rig.pose;
    _yaw.setFromAxisAngle(UP, at.yaw + turn);
    for (let i = 0; i < 2; i++) {
      _hand.set(0, 0, 0);
      let sum = 0;
      for (const [spec, w] of S.hands[i]) {
        if (typeof spec === 'string') bonePoint(other.rig, HOLD[spec], _w);
        else if (spec.b) bonePoint(who.rig, [B.PELVIS, spec.b[0], 0.96 + spec.b[1], spec.b[2]], _w);
        else { _w.set(spec[0], spec[1] * s, spec[2]).applyQuaternion(_yaw); _w.x += at.x; _w.y += at.y; _w.z += at.z; }
        _hand.addScaledVector(_w, w); sum += w;
      }
      _hand.multiplyScalar(1 / (sum || 1));
      const o = B.CHEST * 8;
      _q.set(a[o], a[o + 1], a[o + 2], a[o + 3]);
      const lying = clamp(_t.set(0, 0, 1).applyQuaternion(_q).y * 1.6, 0, 1); // (on the back the elbows lie beside him, not under)
      const over = S.hands[i].reduce((v, [h, w]) => v + (h === 'belt' || h === 'back' ? w : 0), 0) / (sum || 1); // (the arm that goes over his back: the elbow up)
      _pole.set((i ? -1 : 1) * lerp(1, 0.55, over), lerp(-0.35, 0.1, over), lerp(lerp(-0.35, -1, over), 0.3, lying)).applyQuaternion(_q);
      who.reach(i, _hand, _pole);
      if (this.gaps) this.gaps.push(_hand.distanceTo(who.palm ? who.palm(i, _w) : bonePoint(who.rig, [i ? B.FOREARM_R : B.FOREARM_L, (i ? -1 : 1) * 0.272, 0.811, -0.015], _w)));
    }
  }
  /** Both from this.a and this.b (js: fill them with moveAt, resolve, mix ... first); `swap`: figure A plays b */
  strike(A, C, at, turn = 0, swap = false) {
    const [x, y] = swap ? [C, A] : [A, C];
    this.body(x, this.a, at, turn); this.body(y, this.b, at, turn);
    this.hands(x, this.a, y, at, turn); this.hands(y, this.b, x, at, turn);
  }
}

// --- What they do now -----------------------------------------------------------------------------------------------------------
/** A state worked out seen from a frame moved by (dx, dz) and turned by `turn` */
function reframe(S, dx, dz, turn) {
  _q2.setFromAxisAngle(UP, -turn);
  const move = (v) => { v.x -= dx; v.z -= dz; v.applyQuaternion(_q2); };
  move(S.p); S.q.premultiply(_q2);
  for (const f of S.feet) { move(f.p); f.q.premultiply(_q2); }
  for (const list of S.hands) for (const h of list) if (Array.isArray(h[0])) { _v.set(...h[0]); move(_v); h[0] = [_v.x, _v.y, _v.z]; }
  return S;
}
const POSED = {
  stand: [STAND, STAND], shake: [SHAKE, SHAKE], reach: [REACH, REACH], grip: [GRIP, GRIP], help: [HELP, null], wipe: [WIPER, null]
};
const SITS = resolve(SIT), WIPES = resolve(WIPED);
const WAY_BACK = { huefter: -1.65, brienzer: -1.65 }; // the thrown one lies behind the thrower there
export class PairMotion {
  constructor(at) {
    this.at = { x: 0, y: 0, z: 0, yaw: 0, ...at };
    this.poser = new PairPoser();
    this.from = [blank(), blank()]; this.now = [this.poser.a, this.poser.b];
    this.clip = { kind: 'pose', id: 'stand' }; this.t = 0; this.turn = 0; this.fade = 0; this.k = 1; this.clock = 0;
    this.u = 0; this.heave = 0; this.strain = 0.4; this.step = null; this.dust = 0;
    this._fill(this.now);
  }
  _begin(clip, fade) {
    copy(this.from[0], this.now[0]); copy(this.from[1], this.now[1]);
    this.at.yaw += this.turn; this.turn = 0; this.step = null;
    this.clip = clip; this.t = 0; this.fade = fade; this.k = fade > 0 ? 0 : 1;
    return this;
  }
  /** Moves the frame under the two without moving them */
  rebase(dx, dz, turn) {
    const s = Math.sin(this.at.yaw + this.turn), c = Math.cos(this.at.yaw + this.turn);
    this.at.x += dx * c + dz * s; this.at.z += -dx * s + dz * c; this.at.yaw += turn;
    for (const S of [...this.now, ...this.from]) reframe(S, dx, dz, turn);
  }
  /** 'stand', 'shake', 'reach', 'grip'; or a stance (STANCES) of one of them, who: 'b' or 'a' */
  pose(id, { who = 'b', fade = 0.35 } = {}) { return this._begin({ kind: 'pose', id, who }, fade); }
  /** A swing (MOVES); `until`: how far it gets, `speed` */
  move(id, { swap = false, fade = 0.14, speed = 1, until = Infinity } = {}) { return this._begin({ kind: 'move', id, swap, speed, until }, fade); }
  /** On the ground: this.u (0 on the front … 1 on the back) and this.heave (how he bridges) from outside */
  ground({ swap = false, fade = 0.4 } = {}) {
    if (this.clip.kind === 'move') this._behind();
    return this._begin({ kind: 'ground', id: 'bur', swap }, fade);
  }
  _behind() { const d = WAY_BACK[this.clip.id]; if (d) { copy(this.from[0], this.now[0]); copy(this.from[1], this.now[1]); this.at.yaw += this.turn; this.turn = 0; this.rebase(0, this.clip.swap ? -d : d, 0); } }
  /** The thrower gives him a hand; up(): both on their feet, face to face */
  help({ fade = 0.7 } = {}) { const swap = !!this.clip.swap; if (this.clip.kind === 'move') this._behind(); return this._begin({ kind: 'pose', id: 'help', swap }, fade); }
  up({ fade = 0.65 } = {}) { const swap = !!this.clip.swap; this._begin({ kind: 'pose', id: 'stand', swap }, fade); this.rebase(0, swap ? -0.3 : 0.3, PI / 2); return this; }
  wipe({ fade = 0.6 } = {}) { return this._begin({ kind: 'pose', id: 'wipe', swap: !!this.clip.swap }, fade); }
  /** A step round in the hold (rad) */
  circle(turn, time = 0.7) { if (!this.step && this.clip.kind === 'pose') this.step = { t: 0, time, from: this.turn, by: turn }; }
  get landed() { return this.clip.kind === 'move' && this.t >= MOVES[this.clip.id].hit; }
  get done() { return this.clip.kind === 'move' && this.t >= Math.min(this.clip.until, MOVES[this.clip.id].keys.at(-1).t); }

  _fill([A, C]) {
    const c = this.clip;
    let turn = null;
    if (c.kind === 'move') {
      const [a, b] = c.swap ? [C, A] : [A, C];
      turn = moveAt(MOVES[c.id], this.t, 'a', a); moveAt(MOVES[c.id], this.t, 'b', b);
    } else if (c.kind === 'ground') { const [a, b] = c.swap ? [C, A] : [A, C]; groundState('a', this.u, this.heave, a); groundState('b', this.u, this.heave, b); } else if (STANCES[c.id]) {
      const [a, b] = c.who === 'b' ? [A, C] : [C, A];
      resolve(ANSWERS[c.id], a); resolve(STANCES[c.id], b); reframe(b, 0, 0, PI);
      if (c.who !== 'b') { reframe(a, 0, 0, PI); reframe(b, 0, 0, PI); }
      return turn;
    } else if (c.id === 'help' || c.id === 'wipe') { const [a, b] = c.swap ? [C, A] : [A, C]; resolve(POSED[c.id][0], a); copy(b, c.id === 'help' ? SITS : WIPES); } else { resolve(POSED[c.id][0], A); reframe(resolve(POSED[c.id][1], C), 0, 0, PI); }
    if (c.swap && (c.kind !== 'pose' || c.id === 'help' || c.id === 'wipe')) { reframe(A, 0, 0, PI); reframe(C, 0, 0, PI); }
    return turn;
  }
  update(dt) {
    const c = this.clip;
    this.clock += dt;
    if (c.kind === 'move') this.t = Math.min(this.t + dt * c.speed, c.until, MOVES[c.id].keys.at(-1).t); else this.t += dt;
    const turn = this._fill(this.now);
    if (turn !== null) this.turn = turn;
    const st = this.step, held = c.kind === 'pose' && (c.id === 'grip' || STANCES[c.id]);
    if (st) {
      st.t += dt / st.time;
      this.turn = st.from + st.by * smooth(st.t);
      // (one foot of each at a time stays where it stands)
      this.now.forEach((S, w) => S.feet.forEach((f, i) => {
        const own = clamp(st.t * 2 - ((i + w) % 2), 0, 1);
        _q2.setFromAxisAngle(UP, st.by * (smooth(own) - smooth(st.t)));
        f.p.applyQuaternion(_q2); f.p.y += Math.sin(own * PI) * 0.06; f.q.premultiply(_q2);
      }));
      if (st.t >= 1) this.step = null;
    }
    // they breathe and pull at one another
    if (held) for (let w = 0; w < 2; w++) {
      const S = this.now[w], a = this.clock * 2.3 + w * 1.3, k = this.strain;
      S.p.x += Math.sin(a * 0.9) * 0.012 * k; S.p.z += Math.sin(a * 1.37 + 0.6) * 0.02 * k; S.p.y += Math.sin(a * 1.9) * 0.008 * k;
      S.s[1] += Math.sin(a * 1.1) * 0.05 * k; S.s[0] += Math.sin(a * 0.8 + w) * 0.03 * k;
    } else if (c.id === 'wipe') { const S = this.now[c.swap ? 1 : 0], w = 0.5 + 0.5 * Math.sin(this.t * 11); S.hands[1].length = 0; S.hands[1].push(['backUp', w], ['belt', 1 - w]); } else if (c.id === 'shake') for (const S of this.now) S.hands[1][0][0] = [0, 1.06 + Math.sin(this.t * 13) * 0.03, 0];
    if (this.k < 1) {
      this.k = Math.min(1, this.k + dt / this.fade);
      const e = smooth(this.k);
      for (let w = 0; w < 2; w++) {
        const S = copy(this._mix ??= blank(), this.from[w]);
        mix(S, this.now[w], e);
        for (let i = 0; i < 2; i++) { const f = this.from[w].feet[i].p, g = this.now[w].feet[i].p; if (f.y < 0.22 && g.y < 0.22) S.feet[i].p.y += Math.min(0.11, Math.hypot(f.x - g.x, f.z - g.z) * 0.32) * Math.sin(e * PI); }
        copy(this.now[w], S);
      }
    }
    return this;
  }
  strike(A, C) {
    this.poser.strike(A, C, this.at, this.turn);
    const dt = this.clock - (this.struck ?? -1); this.struck = this.clock;
    for (const who of [A, C]) calmArms(who, dt);
  }
  /** Where figure 0 or 1 stands now, and looks: { x, z, yaw } */
  spot(w, out = {}) {
    const S = this.now[w], a = this.at.yaw + this.turn, s = Math.sin(a), c = Math.cos(a);
    out.x = this.at.x + S.p.x * c + S.p.z * s; out.z = this.at.z - S.p.x * s + S.p.z * c;
    _v.set(0, 0, 1).applyQuaternion(S.q); out.yaw = a + Math.atan2(_v.x, _v.z);
    return out;
  }
}

/** Two who wrestle by themselves: update(dt) runs their bouts over and over; { motion, down: who lies } */
export function ringPair(at, rand) {
  const m = new PairMotion(at), home = { ...m.at };
  let wait = 0, swap = false, todo = 0, id = 'kurz', time = Math.floor(rand() * 240), fights = false; // (time: of the bout, s)
  const next = {
    stand: () => { time = 0; m.pose('shake', { fade: 0.6 }); return [1.4, 'reach']; },
    reach: () => { m.pose('reach', { fade: 0.6 }); return [0.9, 'hold']; },
    hold: () => { fights = true; m.pose('grip', { fade: 0.5 }); todo = 2 + Math.floor(rand() * 4); return [1.6, 'feel']; },
    feel: () => {
      if (todo-- <= 0) return next.swing();
      const r = rand();
      if (r < 0.45) { m.circle((rand() - 0.5) * 0.7, 0.8); return [1 + rand(), 'feel']; }
      if (r < 0.75) { m.pose(['high', 'push', 'back', 'step', 'brace'][Math.floor(rand() * 5)], { who: rand() < 0.5 ? 'a' : 'b', fade: 0.5 }); return [1.1 + rand(), 'calm']; }
      // one that comes to nothing
      id = SWINGS[Math.floor(rand() * 4)]; m.move(id, { swap: rand() < 0.5, until: MOVES[id].keys[1].t, speed: 0.8 });
      return [0.75, 'calm'];
    },
    calm: () => { m.pose('grip', { fade: 0.45 }); return [0.8 + rand(), 'feel']; },
    swing: () => { id = SWINGS[Math.floor(rand() * 4)]; swap = rand() < 0.5; m.move(id, { swap, speed: 0.92 }); return [MOVES[id].keys.at(-1).t + 1.6, 'help']; },
    help: () => { fights = false; m.help({ fade: 0.9 }); return [1.1, 'rise']; },
    rise: () => { m.up({ fade: 0.8 }); return [0.9, 'wipe']; },
    wipe: () => { m.wipe(); return [2.4, 'away']; },
    away: () => { m.pose('stand', { fade: 0.9 }); return [3 + rand() * 4, 'stand']; }
  };
  let state = 'stand';
  wait = rand() * 3;
  return { motion: m, get time() { return time; }, update(dt) {
    if (fights) time += dt;
    if ((wait -= dt) <= 0) {
      [wait, state] = next[state]();
    }
    // (and drift back towards the middle)
    if (state !== 'help') { const k = Math.min(1, dt * 0.05); m.at.x += (home.x - m.at.x) * k; m.at.z += (home.z - m.at.z) * k; }
    m.update(dt);
  } };
}
