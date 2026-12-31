import * as THREE from 'three/webgpu';
import { float, vec2, vec3, color, attribute, texture, uniform, abs, atan, cos, sin, floor, fract, max, clamp, mix, step, smoothstep, length } from 'three/tsl';
import { cityUniforms } from './tsl-materials.js';
import { QUALITY } from './quality.js';
import { paintPlate, onPlateArms } from './plates.js';
import { AMBULANCE_COCKPIT } from './cockpit-specs.js';
import { ROW, behindGlass, driverSeen } from './driver-glass.js';
import { Hull, both, smooth, through, cov, line, rect, path, convex, curve } from './vehicle-kit.js';
import { mirrorsSurround, vehicleMaterial } from './surround-reflections.js';

// js/ambulance-body.js
// The outside of the ambulance of js/missions-ambulance.js, built in code after photographs of the rescue service's of the
// Spital Davos: a van's cab with its short bonnet, large lamps and raked windscreen (no maker's name), behind it the
// square treatment box standing higher, a fairing between the two. Sulphur yellow; on the box's sides the large blue star
// of life, "NOTRUF 144", slanting blocks in blue and red running on over the cab's door and the bonnet; the two rear
// doors in red and yellow chevrons with "RETTUNGSDIENST"; blue lamps in the bar over the cab, in the grille, at the box's
// corners. One material paints it all from the position (js/vehicle-kit.js), the lettering out of one small atlas; the
// body and what is put on it are two meshes, each rear door and each wheel one more. The compartment inside is js/ambulance-interior.js's: the
// openings for its rear doorway and side windows are cut there (openBody()).
// Frame: x to the left, y up, z ahead, the origin on the ground under the middle.

export const AMBULANCE_BODY = {
  zFront: 3.15, zRear: -3.1, boxZ: 0.82, boxTop: 2.72, halfW: 1.07, axles: [2.07, -1.82], wheelRadius: 0.36, wheelX: 0.86, twinX: 0.82,
  headlight: [0.72, 0.95], // (js/vehicle-lights.js: the beams start here)
  door: { w: 0.78, y0: 0.72, y1: 2.52, hinge: 0.8 } // a rear door's leaf
};
const A = AMBULANCE_BODY;
const YELLOW = 0xf2d500, RED = 0xd8261c, BLUE = 0x1b55ba, DARK = 0x17191c, PLASTIC = 0x25282c, RUBBER = 0x141517;
const PART = {
  TINT: 0, BODY: 1, MATTE: 2, METAL: 3, FRONT: 4, SIDE: 5, BOX: 6, REAR: 7, DOOR: 8, GLASS: 9, TYRE: 10, RIM: 11, TAIL: 12, TURN: 13, REVERSE: 14, BLUE: 15, SCENE: 16, PLATE: 17, FAIRING: 18, STEP: 19
};

// ---- The cab: horizontal slices, each a bowed outline ------------------------------------------------------------------------
const WALL = 2.2, ROUND = 0.1, SPLIT = 0.965;
/** How far the front stands back from the nose at height y, in the middle: bumper, grille, bonnet, windscreen */
const SETBACK = [[0.3, 0.12], [0.4, 0.03], [0.52, 0], [0.72, 0], [0.76, 0.02], [0.98, 0.05], [1.06, 0.1], [1.11, 0.2], [1.2, 0.46], [1.29, 0.74], [1.355, 0.95], [1.385, 1.03], [1.75, 1.4], [2.1, 1.71], [2.2, 1.83], [2.3, 2.0]];
const back = (y) => through(SETBACK, y);
const wide = (y) => 0.985 - 0.025 * Math.max(0, 0.6 - y) - 0.12 * Math.max(0, y - 1.25) - 0.02 * smooth(1.7, 2.2, y);
const bowed = (s, y) => (0.42 - 0.2 * smooth(1.2, 1.45, y)) * (1 - Math.max(0, 1 - Math.min(1, s) ** 2.8) ** 0.5);
export const noseZ = (s, y) => A.zFront - back(y) - bowed(s, y);
const ARCH = 0.45, ARCH_TOP = 0.87;

function cab(K) {
  const [zf] = A.axles, sides = [zf + ARCH, zf + 0.2, zf, zf - 0.2, zf - ARCH, 1.3, A.boxZ];
  const plan = (u, y) => {
    if (u <= 1) return [u * wide(y), noseZ(u, y)];
    const i = Math.min(sides.length - 1, Math.floor(u - 1)), z1 = noseZ(1, y), a = i ? Math.min(z1, sides[i - 1]) : z1;
    return [wide(y), a + (Math.min(z1 - 0.002 * (i + 1), sides[i]) - a) * (u - 1 - i)];
  };
  const S = (u, v) => {
    const y = Math.min(v, WALL), [x, z] = plan(u, y);
    if (v <= WALL) return [x, y, z];
    const e = 0.004, a = plan(Math.max(0, u - e), y), b = plan(Math.min(sides.length + 1, u + e), y), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, t = ((v - WALL) * Math.PI) / 2, k = ROUND * (1 - Math.cos(t));
    return [Math.max(0, x + ((b[1] - a[1]) / l) * k), y + ROUND * Math.sin(t), z - ((b[0] - a[0]) / l) * k];
  };
  const us = [0, 0.2, 0.4, 0.56, 0.7, 0.8, 0.88, 0.93, SPLIT, 0.988, 1, ...sides.map((_, i) => 2 + i)];
  const vs = [0.32, 0.42, 0.54, 0.7, 0.735, 0.77, ARCH_TOP, 0.98, 1.05, 1.09, 1.14, 1.2, 1.28, 1.345, 1.375, 1.4, 1.6, 1.85, 2.08, WALL, WALL + 0.35, WALL + 0.7, WALL + 1];
  const inArch = (u) => u > 2 && u < 6;
  K.surface(S, us, vs, { both: true, out: (p) => [p[0], (p[1] - 1.1) * 0.5 + 0.25, p[2] - 1.1], part: (u, v) => (inArch(u) && v < ARCH_TOP ? null : u < SPLIT ? PART.FRONT : PART.SIDE) });
  const top = us.map((u) => S(u, WALL + 1));
  K.as(PART.BODY);
  for (let i = 0; i + 1 < top.length; i++) both((s) => K.quad([0, top[i][1] + 0.02, top[i][2]], [0, top[i + 1][1] + 0.02, top[i + 1][2]], [s * top[i + 1][0], ...top[i + 1].slice(1)], [s * top[i][0], ...top[i].slice(1)], [0, 1, 0]));
  both((s) => arch(K, s, zf, wide(0.6), 0.32, 0.56, PART.SIDE));
  K.as(PART.MATTE, DARK).quad([-0.96, 0.33, 3], [0.96, 0.33, 3], [0.96, 0.33, A.boxZ], [-0.96, 0.33, A.boxZ], [0, -1, 0]);
}

/** A wheel's opening in a flank at x: the wall round it up to ARCH_TOP, its lining, the wall behind the wheel */
function arch(K, s, zc, X, foot, inner, part) {
  const n = 16, R = A.wheelRadius, r = ARCH - 0.005, pt = (k) => { const a = (k / n) * Math.PI; return [zc + r * Math.cos(a), R + (ARCH_TOP - R - 0.02) * Math.sin(a) + 0.01]; };
  for (let k = 0; k < n; k++) {
    const [z0, y0] = pt(k), [z1, y1] = pt(k + 1), nm = (z, y) => { const l = Math.hypot(z - zc, y - R) || 1; return [0, -(y - R) / l, -(z - zc) / l]; };
    K.as(part).quad([s * X, y0, z0], [s * X, y1, z1], [s * X, ARCH_TOP, z1], [s * X, ARCH_TOP, z0], [s, 0, 0]);
    K.as(PART.MATTE, RUBBER).quad([s * X, y0, z0], [s * X, y1, z1], [s * inner, y1, z1], [s * inner, y0, z0], [nm(z0, y0), nm(z1, y1), nm(z1, y1), nm(z0, y0)]);
    K.quad([s * inner, y0, z0], [s * inner, y1, z1], [s * inner, 0.3, z1], [s * inner, 0.3, z0], [s, 0, 0]);
  }
  for (const f of [-1, 1]) {
    const z = zc + f * ARCH;
    K.as(part).quad([s * X, foot, z - f * 0.006], [s * X, foot, z], [s * X, ARCH_TOP, z], [s * X, ARCH_TOP, z - f * 0.006], [s, 0, 0]);
    K.as(PART.MATTE, RUBBER).quad([s * X, foot, z], [s * X, R, z], [s * inner, R, z], [s * inner, foot, z], [0, 0, -f]);
  }
}

// ---- The box ---------------------------------------------------------------------------------------------------------------------
function box(K) {
  const W = A.halfW, T = A.boxTop, [, zr] = A.axles, y0 = 0.42, r = 0.05;
  const zs = [A.boxZ, zr + ARCH, zr - ARCH, A.zRear], ys = [y0, ARCH_TOP, T - r];
  both((s) => {
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) if (i !== 1 || j) K.as(PART.BOX).quad([s * W, ys[j], zs[i]], [s * W, ys[j], zs[i + 1]], [s * W, ys[j + 1], zs[i + 1]], [s * W, ys[j + 1], zs[i]], [s, 0, 0]);
    arch(K, s, zr, W, y0, 0.52, PART.BOX);
    // the roof's edge, rounded; the profiles at the box's corners
    K.as(PART.BODY);
    for (let k = 0; k < 3; k++) {
      const a = (k * Math.PI) / 6, b = ((k + 1) * Math.PI) / 6, p = (t, z) => [s * (W - r + r * Math.cos(t)), T - r + r * Math.sin(t), z], n = (t) => [s * Math.cos(t), Math.sin(t), 0];
      K.quad(p(a, A.boxZ), p(a, A.zRear), p(b, A.zRear), p(b, A.boxZ), [n(a), n(a), n(b), n(b)]);
    }
    K.as(PART.BODY).box(0.05, T - 0.5, 0.05, s * (W - 0.012), (T + 0.42) / 2 - 0.02, A.zRear + 0.018).box(0.04, T - 0.5, 0.04, s * (W - 0.012), (T + 0.42) / 2 - 0.02, A.boxZ - 0.018);
    // the corners of the side windows' rubbers, the locker's grip and the sliding rail of the side door on the kerb side
    for (const [z, y, dz, dy] of [[-0.32, 1.72, 1, 1], [0.5, 1.72, -1, 1], [0.5, 2.3, -1, -1], [-0.32, 2.3, 1, -1]]) K.as(PART.MATTE, DARK).tri([s * (W - 0.002), y, z], [s * (W - 0.002), y, z + dz * 0.07], [s * (W - 0.002), y + dy * 0.07, z], [s, 0, 0]);
    K.as(PART.MATTE, DARK).box(0.02, 0.17, 0.07, s * (W + 0.008), 1.28, -2.46);
    if (s < 0) K.box(0.04, 0.05, 1.25, s * (W + 0.02), 1.18, -1.1).box(0.025, 0.19, 0.075, s * (W + 0.01), 1.3, -0.3);
    // the marker lamps along the roof's edge, the lights that light the ground beside it
    for (const z of [0.55, -1.0, -2.75]) K.as(PART.TURN, 0xd87414).box(0.02, 0.035, 0.1, s * (W + 0.006), 0.66, z);
    for (const z of [0.2, -2.2]) K.as(PART.BODY).soft(0.05, 0.07, 0.24, 0.02, s * (W + 0.012), T - 0.13, z, 0, 0, 0, 1).as(PART.SCENE, 0xe8ecee).box(0.012, 0.035, 0.18, s * (W + 0.04), T - 0.14, z);
    // the blue lamps at the rear corners, set into the roof's edge; beside them the white ones over the doors
    K.as(PART.BLUE, 0x0f3c9a).soft(0.24, 0.17, 0.2, 0.03, s * (W - 0.11), T - 0.055, A.zRear + 0.06, 0, 0, 0, 1);
    K.as(PART.SCENE, 0xe3e8ea); for (const x of [0.76, 0.65]) K.cyl(0.043, 0.02, 'z', s * x, T - 0.085, A.zRear - 0.058, 12);
  });
  K.as(PART.BODY).quad([-W + r, T, A.zRear], [W - r, T, A.zRear], [W - r, T, A.boxZ], [-W + r, T, A.boxZ], [0, 1, 0]);
  K.quad([-W, y0, A.boxZ], [W, y0, A.boxZ], [W, T - r, A.boxZ], [-W, T - r, A.boxZ], [0, 0, 1]);
  K.quad([-W + 0.02, T - r, A.boxZ], [W - 0.02, T - r, A.boxZ], [W - r, T, A.boxZ - 0.01], [-W + r, T, A.boxZ - 0.01], [0, 0.5, 1]);
  K.as(PART.REAR).quad([-W, y0, A.zRear], [W, y0, A.zRear], [W, T - r, A.zRear], [-W, T - r, A.zRear], [0, 0, -1]);
  K.quad([-W, T - r, A.zRear], [W, T - r, A.zRear], [W - r, T, A.zRear], [-W + r, T, A.zRear], [0, 0, -1]);
  // the head over the doors stands out a little: the bar of amber and white lamps, the camera
  K.as(PART.BODY).soft(1.66, 0.16, 0.07, 0.03, 0, T - 0.09, A.zRear - 0.02, 0, 0, 0, 1);
  K.as(PART.MATTE, DARK).box(0.84, 0.06, 0.04, 0, T - 0.055, A.zRear - 0.062).box(0.12, 0.04, 0.05, 0, T - 0.135, A.zRear - 0.06);
  for (let i = 0; i < 6; i++) K.as(i % 5 ? PART.SCENE : PART.TURN, i % 5 ? 0xdfe5e8 : 0xe08a1c).box(0.1, 0.035, 0.01, -0.33 + i * 0.132, T - 0.055, A.zRear - 0.086);
  // on the roof the hatch, the air conditioning, the aerial
  K.as(PART.TINT, 0xe8eaea).soft(0.62, 0.62, 0.06, 0.05, 0, T + 0.025, -1.3, Math.PI / 2, 0, 0, 1).soft(1.0, 0.7, 0.13, 0.08, 0, T + 0.05, -0.3, Math.PI / 2, 0, 0, 1);
  K.as(PART.MATTE, DARK).rod([0.6, T, -2.5], [0.62, T + 0.6, -2.62], 0.008, 5);
}

/** The fairing from the cab's roof up to the box's, the light bar across its brow */
function fairing(K) {
  const T = A.boxTop, z1 = A.boxZ - 0.01, y0 = WALL + 0.02;
  const S = (u, v) => {
    const h = (T - 0.02 - y0) * Math.min(1, 1.16 * v) ** 0.8, t = (u * Math.PI) / 2, w = 0.83 + 0.22 * v, q = 0.3;
    return [w * Math.sin(t) ** q, y0 + h * Math.cos(t) ** q, 1.4 - (1.4 - z1) * v - 0.12 * (1 - v) * Math.sin(t) ** 4];
  };
  K.as(PART.FAIRING).surface(S, [0, 0.1, 0.25, 0.42, 0.6, 0.78, 0.9, 1], [0, 0.12, 0.3, 0.5, 0.7, 0.86, 0.93, 1], { both: true, out: (p) => [p[0], (p[1] - y0) * 1.5, p[2] - 0.6] });
  const y = T + 0.02, z = 0.99;
  K.as(PART.MATTE, DARK).soft(1.66, 0.05, 0.22, 0.02, 0, y - 0.045, z, 0, 0, 0, 1);
  for (const [x, w, id, hex] of [[0.62, 0.38, PART.BLUE, 0x0f3c9a], [0.25, 0.3, PART.BLUE, 0x0f3c9a], [0, 0.16, PART.TINT, 0xdfe5e8]]) for (const s of x ? [-1, 1] : [1]) K.as(id, hex).soft(w, 0.09, 0.2, 0.025, s * x, y + 0.02, z, 0, 0, 0, 1);
}

function fittings(K) {
  const Z = (x, y) => noseZ(Math.abs(x) / wide(y), y), R = A.wheelRadius;
  both((s) => {
    // the mirrors: a tall housing on its foot at the door's front corner, the wide-angle glass under the large one
    const x = s * 1.2, z = 1.86, turn = s * 0.16, c = Math.cos(turn), n = Math.sin(turn);
    K.as(PART.MATTE, PLASTIC).soft(0.21, 0.36, 0.13, 0.05, x, 1.55, z, 0, turn, 0).tube([[s * 0.93, 1.4, 1.84], [s * 1.04, 1.4, 1.87], [x - s * 0.05, 1.43, z]], 0.035, { round: 6 });
    for (const [y, h] of [[1.605, 0.2], [1.435, 0.08]]) { const p = (a, b) => [x + a * c - 0.067 * n, y + b, z - a * n - 0.067 * c]; K.as(PART.GLASS, 0x6f7f8a).quad(p(-0.085, -h / 2), p(0.085, -h / 2), p(0.085, h / 2), p(-0.085, h / 2), [-n, 0, -c]); }
    K.as(PART.TURN, 0xd87414).box(0.012, 0.035, 0.09, s * (wide(0.98) + 0.004), 0.98, 1.56).as(PART.BLUE, 0x0f3c9a).soft(0.03, 0.05, 0.1, 0.012, s * (wide(1.0) + 0.006), 1.0, 2.62 - 0.1, 0, 0, 0, 1);
    // the step at the cab's door and at the box's side door
    K.as(PART.METAL, 0xb4babf).box(0.14, 0.03, 0.55, s * 0.98, 0.33, 1.2);
    // behind: the lamps under the doors
    const lamp = (id, hex, w, x0) => K.as(id, hex).box(w, 0.13, 0.03, s * x0, 0.585, A.zRear - 0.02);
    K.as(PART.MATTE, DARK).box(0.35, 0.155, 0.03, s * 0.855, 0.585, A.zRear - 0.008);
    lamp(PART.TURN, 0xd87414, 0.07, 0.985); lamp(PART.TAIL, 0xb00f14, 0.17, 0.86); lamp(PART.REVERSE, 0xdfe3e5, 0.07, 0.735);
    K.as(PART.MATTE, RUBBER).box(0.36, 0.3, 0.012, s * 0.84, 0.34, A.axles[1] - ARCH - 0.03).box(0.24, 0.16, 0.012, s * 0.85, 0.36, A.axles[0] - ARCH - 0.02);
  });
  K.as(PART.METAL, 0xb4babf).box(0.22, 0.035, 0.95, -1.05, 0.38, 0.1); // (the folding step at the side door)
  // the rear step: chequered, a yellow tube along its edge, black rubber at its ends
  const y = 0.445, zs = A.zRear - 0.17;
  K.as(PART.STEP, 0x3a3f44).box(1.76, 0.05, 0.3, 0, y, zs);
  K.as(PART.TINT, 0xe6b800).rod([-0.86, y, zs - 0.16], [0.86, y, zs - 0.16], 0.028, 8);
  both((s) => K.as(PART.MATTE, DARK).tube([[s * 0.84, y, zs - 0.16], [s * 0.95, y, zs - 0.12], [s * 0.96, y, zs + 0.1], [s * 0.86, y, zs + 0.17]], 0.034, { round: 6 }));
  // the wipers, the frame and the axles under it all
  K.as(PART.MATTE, DARK);
  for (const [a, b] of [[[-0.62, 1.385], [-0.02, 1.47]], [[0.1, 1.385], [0.7, 1.47]]]) K.bar([a[0], a[1], Z(a[0], a[1]) + 0.02], [b[0], b[1], Z(b[0], b[1]) + 0.015], 0.02, 0.014);
  both((s) => K.box(0.08, 0.14, 5.4, s * 0.42, 0.42, -0.2));
  K.cyl(0.05, 1.5, 'x', 0, R, A.axles[1], 6).cyl(0.13, 0.26, 'x', 0, R, A.axles[1], 8).cyl(0.045, 1.4, 'x', 0, R - 0.03, A.axles[0], 6).box(1.2, 0.24, 1.0, 0, 0.42, 2.2).box(0.5, 0.22, 0.9, -0.62, 0.34, -0.9);
  // the plates ahead and behind (place in the atlas: the tint)
  for (const [f, w, h, yy, z] of [[1, 0.34, 0.09, 0.45, A.zFront + 0.022], [-1, 0.5, 0.11, 0.6, A.zRear - 0.012]]) K.as(PART.PLATE).quad([-f * w / 2, yy - h / 2, z], [f * w / 2, yy - h / 2, z], [f * w / 2, yy + h / 2, z], [-f * w / 2, yy + h / 2, z], [0, 0, f], [[0, 0, f > 0 ? 1 : 0], [1, 0, f > 0 ? 1 : 0], [1, 1, f > 0 ? 1 : 0], [0, 1, f > 0 ? 1 : 0]]);
  K.as(PART.MATTE, DARK).box(0.38, 0.13, 0.03, 0, 0.45, A.zFront + 0.004);
}

/** A rear door's outer face about its hinge (js/missions-ambulance.js hangs it there), `side` 1: the left one */
function doorLeaf(side) {
  const K = new Hull(), { w, y0, y1 } = A.door, H = y1 - y0, x = (u) => -side * u; // (u from the hinge towards the middle)
  const e = w + 0.013; // (a lip over the gap between the two)
  K.as(PART.DOOR).quad([x(0), -H / 2, -0.022], [x(e), -H / 2, -0.022], [x(e), H / 2, -0.022], [x(0), H / 2, -0.022], [0, 0, -1]);
  // the window in its rubber, standing out; the hinges' black straps; the grab rails, the lock, the buffer
  K.as(PART.GLASS, 0x0d1115).soft(0.47, 0.54, 0.024, 0.09, x(0.4), 0.42, -0.026, 0, 0, 0, 3);
  for (const y of [H / 2 - 0.13, -0.06, -H / 2 + 0.13]) K.as(PART.MATTE, DARK).soft(0.24, 0.09, 0.03, 0.012, x(0.085), y, -0.032, 0, 0, 0, 1).cyl(0.02, 0.13, 'y', x(-0.03), y, -0.025, 7);
  for (const y of [0.6, -0.55]) {
    K.as(PART.METAL, 0xb9bfc4).rod([x(0.17), y, -0.085], [x(0.63), y, -0.085], 0.017, 7).as(PART.MATTE, DARK);
    for (const u of [0.17, 0.63]) K.box(0.05, 0.05, 0.075, x(u), y, -0.06);
  }
  if (side < 0) K.as(PART.MATTE, DARK).soft(0.1, 0.19, 0.03, 0.02, x(0.68), -0.24, -0.03, 0, 0, 0, 1);
  K.as(PART.METAL, 0x8d949b).cyl(0.035, 0.05, 'z', x(0.68), -H / 2 + 0.16, -0.04, 9);
  K.as(PART.BODY).box(0.01, H, 0.01, x(e - 0.005), 0, -0.024);
  return K.geometry();
}

/** A wheel facing `side`, its rim dished behind (twins) or its cap standing out ahead */
function buildWheel(rear, side) {
  const K = new Hull(), R = A.wheelRadius, T = [PART.TYRE, RUBBER], M = [PART.RIM, 0x9aa0a5], C = [PART.RIM, 0x24272b], seg = 26;
  const tyre = (c, last) => K.turned([[c - 0.095, 0.23], [c - 0.08, R], [c + 0.08, R], ...(last ? [[c + 0.1, R - 0.03], [c + 0.095, 0.24], [c + 0.085, 0.215]] : [[c + 0.095, 0.27]])], [T, T, T, T, T], side, 0, 0, 0, seg);
  if (rear) { tyre(-0.125, false); tyre(0.125, true); K.turned([[0.21, 0.218], [0.19, 0.2], [0.07, 0.185], [0.06, 0.1], [0.12, 0.085], [0.125, 0]], [M, M, M, C, C], side, 0, 0, 0, seg); } else {
    tyre(0, true); K.turned([[0.085, 0.218], [0.065, 0.2], [0.055, 0.17], [0.085, 0.11], [0.1, 0.09], [0.105, 0]], [M, M, M, C, C], side, 0, 0, 0, seg);
  }
  return K.geometry();
}

// ---- The lettering -------------------------------------------------------------------------------------------------------------------
// One atlas (px, from the top): the two flanks from the tail to the nose, "RETTUNGSDIENST" for the rear doors, the emblems of
// their windows, the star for the fairing, the plate behind and ahead. Clear where the yellow shows.
const FLANK = { z0: -3.1, z1: 2.9, y0: 0.42, y1: 2.72 };
const ATLAS = { w: 1536, h: 1536, left: [0, 0, 1536, 589], right: [0, 595, 1536, 589], word: [0, 1200, 760, 96], phone: [0, 1310, 220, 150], shield: [230, 1306, 160, 200], star: [420, 1310, 180, 180], rear: [800, 1200, 500, 110], front: [800, 1320, 340, 90] };
const css = (hex) => `#${hex.toString(16).padStart(6, '0')}`;
/** The star of life about (cx, cy), `r` its half height: three bars crossed, a white line within their edge, the staff and its snake */
function starOfLife(c, cx, cy, r, blue, edge = '#ffffff') {
  const outline = (k) => { const a = 0.29 * r + (k - r), b = k; c.beginPath(); for (let i = 0; i < 6; i++) { const t = (i * Math.PI) / 3, cs = Math.cos(t), sn = Math.sin(t), p = (x, y) => [cx + x * cs - y * sn, cy + x * sn + y * cs], inner = Math.tan(Math.PI / 6); const n = a / inner; c[i ? 'lineTo' : 'moveTo'](...p(-a, -b)); c.lineTo(...p(a, -b)); c.lineTo(...p(a, -n)); } c.closePath(); };
  c.lineJoin = 'miter';
  outline(r); c.fillStyle = blue; c.fill();
  outline(r * 0.9); c.strokeStyle = edge; c.lineWidth = r * 0.035; c.stroke();
  c.lineCap = 'round'; c.strokeStyle = edge;
  c.lineWidth = r * 0.07; c.beginPath(); c.moveTo(cx, cy - r * 0.62); c.lineTo(cx, cy + r * 0.72); c.stroke();
  c.lineWidth = r * 0.06; c.beginPath();
  for (let i = 0; i <= 40; i++) { const t = i / 40, y = cy - r * 0.52 + t * r * 1.12, x = cx + Math.sin(t * Math.PI * 3.2 + 0.4) * r * 0.2 * (1 - t * 0.45); c[i ? 'lineTo' : 'moveTo'](x, y); }
  c.stroke();
  c.beginPath(); c.arc(cx + r * 0.1, cy - r * 0.55, r * 0.055, 0, 7); c.fillStyle = edge; c.fill();
}
function paintFlank(c, [ox, oy, w, h], left) {
  const S = w / (FLANK.z1 - FLANK.z0), X = (z) => ox + (left ? FLANK.z1 - z : z - FLANK.z0) * S, Y = (y) => oy + (FLANK.y1 - y) * S;
  c.save(); c.beginPath(); c.rect(ox, oy, w, h); c.clip();
  const shape = (pts, col) => { c.fillStyle = col; c.beginPath(); pts.forEach(([z, y], i) => c[i ? 'lineTo' : 'moveTo'](X(z), Y(y))); c.closePath(); c.fill(); };
  // a pale sweep from the tail's foot up to the box's head ahead
  shape([[-2.5, 0.42], [-1.75, 0.42], [0.75, 2.72], [0.3, 2.72]], 'rgba(226,230,226,0.85)');
  // the slanting blocks, blue with their red shadow, from the star over the cab's door to the wing, smaller ahead
  for (let i = 0; i < 9; i++) {
    const z = -0.62 + i * 0.36, k = 1 - i * 0.035, y0 = 0.74 + i * 0.012, y1 = y0 + 0.46 * k, b = 0.2 * k, lean = 0.13;
    shape([[z - 0.05, y0 - 0.05], [z + b - 0.05, y0 - 0.05], [z + b + lean - 0.05, y1 - 0.05], [z + lean - 0.05, y1 - 0.05]], css(RED));
    shape([[z, y0], [z + b, y0], [z + b + lean, y1], [z + lean, y1]], css(BLUE));
  }
  shape([[-3.0, 0.7], [-2.72, 0.7], [-2.5, 1.5], [-2.78, 1.5]], css(RED)); shape([[-2.94, 0.76], [-2.66, 0.76], [-2.42, 1.62], [-2.7, 1.62]], css(BLUE));
  starOfLife(c, X(-1.42), Y(1.62), 0.98 * S, css(BLUE));
  c.fillStyle = css(RED); c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  const word = (text, z, y, high, wide) => { c.save(); c.font = `800 ${Math.round(high * 1.38 * S)}px "Helvetica Neue", Helvetica, Inter, Arial, sans-serif`; const l = c.measureText(text).width; c.translate(X(z), Y(y)); c.scale((wide * S) / l, 1); c.fillText(text, 0, 0); c.restore(); };
  word('NOTRUF', 0.09, 2.39, 0.18, 0.88); word('144', 0.09, 1.4, 0.24, 0.56);
  c.restore();
}
export const AMBULANCE_PLATE = { kind: 'ch', canton: 'GR', number: '163631' };
let atlas = null;
function decals() {
  if (atlas || typeof document === 'undefined') return atlas;
  const k = Math.max(0.5, QUALITY.atlasScale), canvas = document.createElement('canvas');
  canvas.width = ATLAS.w * k; canvas.height = ATLAS.h * k;
  const c = canvas.getContext('2d'), sans = '"Helvetica Neue", Helvetica, Inter, Arial, sans-serif', gold = '#e8d21c';
  const draw = () => {
    c.setTransform(k, 0, 0, k, 0, 0);
    c.clearRect(0, 0, ATLAS.w, ATLAS.h);
    paintFlank(c, ATLAS.left, true); paintFlank(c, ATLAS.right, false);
    const fit = (text, [x, y, w, h], font, col, italic = 0) => { c.save(); c.font = font; c.fillStyle = col; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; const l = c.measureText(text).width; c.transform(1, 0, italic, 1, x - italic * (y + h), 0); c.translate(0, y + h); c.scale(w / l, 1); c.fillText(text, 0, 0); c.restore(); };
    fit('RETTUNGSDIENST', [ATLAS.word[0] + 8, ATLAS.word[1], ATLAS.word[2] - 16, ATLAS.word[3] - 14], `700 104px ${sans}`, '#2f7ed8');
    // the handset in its ring with the number; the service's shield
    const [px, py] = ATLAS.phone;
    c.strokeStyle = c.fillStyle = gold; c.lineWidth = 6; c.lineCap = 'round';
    c.beginPath(); c.arc(px + 50, py + 80, 40, 0.6, 5.4); c.stroke();
    c.lineWidth = 13; c.beginPath(); c.arc(px + 64, py + 80, 24, 2.1, 4.2); c.stroke();
    for (const s of [-1, 1]) { c.save(); c.translate(px + 58, py + 80 + s * 23); c.rotate(s * -0.5); c.fillRect(-11, -9, 24, 18); c.restore(); }
    fit('144', [px + 88, py + 40, 118, 74], `700 96px ${sans}`, gold, -0.18);
    const [sx, sy] = ATLAS.shield;
    c.lineWidth = 5; c.beginPath(); c.moveTo(sx + 12, sy + 14); c.quadraticCurveTo(sx + 80, sy + 2, sx + 148, sy + 14); c.lineTo(sx + 148, sy + 90); c.quadraticCurveTo(sx + 142, sy + 150, sx + 80, sy + 190); c.quadraticCurveTo(sx + 18, sy + 150, sx + 12, sy + 90); c.closePath(); c.stroke();
    fit('Rettungsdienst', [sx + 24, sy + 18, 112, 22], `700 24px ${sans}`, gold);
    starOfLife(c, sx + 80, sy + 92, 42, gold, '#101418');
    c.lineWidth = 4; c.strokeStyle = gold; c.beginPath(); [[38, 152], [66, 152], [74, 138], [84, 172], [92, 152], [122, 152]].forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](sx + x, sy + y)); c.stroke();
    starOfLife(c, ATLAS.star[0] + 90, ATLAS.star[1] + 90, 86, css(BLUE));
    paintPlate(c, AMBULANCE_PLATE, ...ATLAS.rear, true); paintPlate(c, AMBULANCE_PLATE, ...ATLAS.front, false);
  };
  draw();
  atlas = new THREE.CanvasTexture(canvas);
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = 8;
  onPlateArms(() => { draw(); atlas.needsUpdate = true; });
  return atlas;
}

// ---- The paint --------------------------------------------------------------------------------------------------------------------------
let paint = null;
/** { material, lamps (brake, left, right; w: 1 on, 2 high beam, +4 reversing), blue (x, y: how bright either half's blue lamps are) } */
function ambulancePaint() {
  if (paint) return paint;
  const lamps = uniform(new THREE.Vector4(0, 0, 0, 0)), blue = uniform(new THREE.Vector2(0, 0));
  const one = float(1), p = attribute('position', 'vec3'), tint = attribute('tint', 'vec4'), raw = tint.xyz, own = raw.mul(raw), partId = tint.w.mul(255);
  const is = Object.fromEntries(Object.entries(PART).map(([k, id]) => [k, step(abs(partId.sub(id)), 0.4)]));
  const { x, y, z } = p, ax = abs(x), left = step(0, x), d = float(A.zFront).sub(z);

  // --- the front: bumper, grille, lamps, bonnet, windscreen
  const F = is.FRONT, V = is.SIDE;
  const screenSide = curve(y, [[1.39, 0.9], [2.15, 0.79]]), screenD = max(ax.sub(screenSide), max(float(1.4).sub(y), y.sub(curve(ax, [[0, 2.14], [0.8, 2.11]]))));
  const screen = cov(screenD).mul(F), pane = cov(screenD.add(0.035)).mul(F), cowl = cov(max(abs(y.sub(1.37)).sub(0.022), ax.sub(0.9))).mul(F);
  const mouth = [[-0.3, 0.79], [0.4, 0.79], [0.5, 0.86], [0.53, 0.98], [0.47, 1.035], [-0.3, 1.05]], grilleD = convex(ax, y, mouth);
  const grille = cov(grilleD).mul(F), grilleRim = line(grilleD, 0.011).mul(F), rows = fract(y.sub(0.8).div(0.06)), slat = smoothstep(0.12, 0.32, rows).mul(smoothstep(0.98, 0.8, rows)).mul(step(grilleD, -0.03));
  const flasher = cov(rect(ax.sub(0.26), y.sub(0.92), 0.07, 0.022, 0.01)).mul(F);
  // (the lamps reach round the corner: on the side by the way back from the nose)
  const lampF = convex(ax, y, [[0.6, 0.86], [0.9, 0.93], [1.0, 1.0], [1.0, 1.1], [0.86, 1.1], [0.585, 0.985]]), lampS = convex(d, y, [[0.2, 0.92], [0.5, 1.0], [0.62, 1.1], [0.6, 1.12], [0.2, 1.1]]);
  const lamp = max(cov(lampF).mul(F), cov(lampS).mul(V)), lampEdge = max(line(lampF, 0.006).mul(F), line(lampS, 0.006).mul(V));
  const eye = length(vec2(ax.sub(0.7), y.sub(0.945))), eye2 = length(vec2(ax.sub(0.825), y.sub(0.985)));
  const lens = max(cov(eye.sub(0.042)), cov(eye2.sub(0.036))).mul(F), ring = max(line(eye.sub(0.058), 0.007), line(eye2.sub(0.05), 0.007)).mul(F);
  const guide = max(cov(path(ax, y, [[0.61, 0.975], [0.74, 1.035], [0.87, 1.082], [0.96, 1.085]]).sub(0.0095)).mul(F), cov(path(d, y, [[0.3, 1.083], [0.56, 1.092]]).sub(0.0095)).mul(V));
  const intake = cov(rect(x, y.sub(0.615), 0.44, 0.062, 0.03)).mul(F), corner = cov(convex(ax, y, [[0.6, 0.49], [0.88, 0.5], [0.9, 0.62], [0.62, 0.585]])).mul(F), fog = cov(length(vec2(ax.sub(0.75), y.sub(0.55))).sub(0.034)).mul(F);
  const lines = max(max(line(path(ax, y, [[0.55, 1.05], [0.72, 1.115], [0.87, 1.23], [0.9, 1.35]]), 0.004), line(path(ax, y, [[0.55, 0.78], [0.62, 0.84], [0.95, 0.86]]), 0.004)), max(line(y.sub(0.735), 0.005).mul(0.8), line(path(ax, y, [[0.3, 1.14], [0.42, 1.32]]), 0.012).mul(0.18))).mul(F);
  const vents = cov(rect(ax.sub(0.6), y.sub(1.315), 0.15, 0.014, 0.008)).mul(F);

  // --- the side: the door, its window leaning with the pillar
  const pillar = curve(y, [[1.36, 1.8], [2.12, 1.17]]), glassD = (e) => max(max(z.sub(pillar.add(e)), float(0.98 - e).sub(z)), max(y.sub(2.1 + e), curve(z, [[1.1, 1.38], [1.75, 1.31]]).sub(e).sub(y)));
  const frame = cov(glassD(0.03)).mul(V), side = cov(glassD(0)).mul(V), post = line(z.sub(1.5), 0.012).mul(side);
  const seam = max(line(path(z, y, [[0.905, 0.46], [0.905, 2.17], [1.12, 2.17], [1.87, 1.33], [1.72, 0.9], [1.6, 0.66], [1.6, 0.46]]), 0.0045), line(y.sub(0.455), 0.005).mul(step(z, 1.6)).mul(0.6)).mul(V);
  const grip = cov(rect(z.sub(1.02), y.sub(1.2), 0.085, 0.022, 0.02)).mul(V), trim = cov(rect(z.sub(1.24), y.sub(0.72), 0.34, 0.03, 0.02)).mul(V);
  const lip = line(length(vec2(z.sub(A.axles[0]), y.sub(A.wheelRadius))).sub(0.5), 0.012).mul(V).mul(step(0.4, y)).mul(0.25);

  // --- the box: its lockers, the side door, the dark line along its foot; the frame round the rear doors
  const B = is.BOX, kerb = one.sub(left);
  const seams = max(max(line(rect(z.add(2.66), y.sub(1.62), 0.33, 0.93, 0.02), 0.005), line(rect(z.sub(0.12), y.sub(1.56), 0.6, 0.99, 0.02), 0.006).mul(kerb)), line(rect(z.add(0.95), y.sub(0.8), 0.32, 0.24, 0.02), 0.005).mul(left)).mul(B);
  const foot = line(y.sub(0.735), 0.014).mul(B), rubber = line(rect(z.sub(0.09), y.sub(2.01), 0.435, 0.315, 0.06), 0.03).mul(B);
  const doorway = line(rect(x, y.sub(1.62), 0.805, 0.915, 0.02), 0.014).mul(is.REAR);

  // --- the rear doors: chevrons rising to the middle (from the leaf's hinge: the material sees the leaf's own frame)
  const leaf = A.door, across = ax, up = y.add((leaf.y1 - leaf.y0) / 2), chevron = cov(abs(fract(up.sub(across.mul(0.95)).div(0.27)).sub(0.5)).sub(0.25).mul(0.19)).mul(is.DOOR);
  const inset = cov(rect(across.sub(0.405), y, 0.36, 0.865, 0.01)), wordField = cov(rect(across.sub(0.51), y.sub(0.065), 0.34, 0.085, 0.005));

  // --- one look into the atlas
  const cell = ([cx, cy, cw, ch], s, t) => vec2(float(cx).add(clamp(s, 0.002, 0.998).mul(cw)).div(ATLAS.w), one.sub(float(cy).add(one.sub(clamp(t, 0.004, 0.996)).mul(ch)).div(ATLAS.h)));
  const flankT = y.sub(FLANK.y0).div(FLANK.y1 - FLANK.y0), flankS = z.sub(FLANK.z0).div(FLANK.z1 - FLANK.z0), flanks = max(B, V.mul(step(z, 2.72)));
  const side1 = mix(cell(ATLAS.right, flankS, flankT), cell(ATLAS.left, one.sub(flankS), flankT), left);
  // (from behind, the left leaf, side 1, whose x runs to -w, has the word's first half)
  const leftLeaf = step(x, 0);
// (its G ends on the left leaf, the S begins on the right one: the gap between them cuts no letter)
  const wide1 = 1.14, fromEdge = float(leaf.w + 0.003).sub(across), wordU = mix(fromEdge.div(wide1).add(0.533), float(0.52).sub(fromEdge.div(wide1)), leftLeaf), wordV = y.sub(0.065).div(0.15).add(0.5);
  const inWord = is.DOOR.mul(step(abs(wordV.sub(0.5)), 0.5)).mul(step(abs(wordU.sub(0.5)), 0.5));
  const emblemU = mix(float(0.4).sub(across), across.sub(0.4), leftLeaf), emblems = is.GLASS.mul(step(z, -0.03)).mul(step(-0.1, z));
  const phoneAt = [emblemU.div(0.36).add(0.5), y.sub(0.3).div(0.25).add(0.5)], shieldAt = [emblemU.div(0.26).add(0.5), y.sub(0.41).div(0.325).add(0.5)];
  const inPhone = emblems.mul(leftLeaf).mul(step(abs(phoneAt[0].sub(0.5)), 0.5)).mul(step(abs(phoneAt[1].sub(0.5)), 0.5)), inShield = emblems.mul(one.sub(leftLeaf)).mul(step(abs(shieldAt[0].sub(0.5)), 0.5)).mul(step(abs(shieldAt[1].sub(0.5)), 0.5));
  const starU = x.negate().div(0.24).add(0.5), starV = mix(d.sub(0.62).div(-0.42).add(0.5), y.sub(2.42).div(0.21).add(0.5), is.FAIRING), inStar = max(F, is.FAIRING).mul(step(abs(starU.sub(0.5)), 0.5)).mul(step(abs(starV.sub(0.5)), 0.5));
  let spot = vec2(0.999, 0.001);
  for (const [uv, hit] of [[side1, flanks], [cell(ATLAS.word, wordU, wordV), inWord], [cell(ATLAS.phone, ...phoneAt), inPhone], [cell(ATLAS.shield, ...shieldAt), inShield], [cell(ATLAS.star, starU, starV), inStar], [cell(ATLAS.rear, raw.x, raw.y), is.PLATE.mul(step(raw.z, 0.5))], [cell(ATLAS.front, raw.x, raw.y), is.PLATE.mul(step(0.5, raw.z))]]) spot = mix(spot, uv, hit);
  const look = texture(decals() || new THREE.Texture(), spot), hit = max(max(flanks, max(inWord, inStar)), max(max(inPhone, inShield), is.PLATE)), shown = look.a.mul(hit);

  // --- the bonnet's blocks: red and blue, slanting, to either side of the star
  const lean = ax.sub(d.sub(0.3).mul(0.35)), block = (a, b, d0, d1) => cov(max(max(float(a).sub(lean), lean.sub(b)), max(float(d0).sub(d), d.sub(d1)))).mul(F).mul(step(1.09, y));
  const redBlock = max(block(0.25, 0.42, 0.24, 0.42), block(0.42, 0.62, 0.42, 0.6)), blueBlock = max(block(0.42, 0.62, 0.24, 0.42), block(0.25, 0.42, 0.42, 0.6));

  // --- colour
  const yellow = color(YELLOW), red = color(RED), black = color(0x0b0d0f), glass = mix(color(0x0b1115), color(0x27353d), smoothstep(1.3, 2.2, y));
  const body = max(max(max(is.BODY, F), max(V, B)), max(is.REAR, max(is.FAIRING, is.DOOR)));
  let c = mix(own, yellow, body);
  c = mix(c, red, chevron.mul(inset).mul(one.sub(wordField)));
  c = mix(c, red, redBlock); c = mix(c, color(BLUE), blueBlock);
  c = mix(c, look.rgb, shown);
  c = mix(c, color(0x3d3a10), max(max(lines, seam), max(seams.mul(0.85), lip)));
  c = mix(c, color(0x1b1d20), max(max(foot, rubber), max(doorway, max(grip, trim))));
  c = mix(c, black, max(max(screen, cowl), max(max(frame, vents), max(grille, max(intake, corner)))));
  const driver = driverSeen({ at: p, eye: AMBULANCE_COCKPIT.seat, row: ROW.rettung });
  c = mix(c, behindGlass(glass, driver, step(0.5, lamps.w)), max(pane, side.mul(one.sub(post))));
  c = mix(c, color(0x3a4046), slat.mul(grille)); c = mix(c, color(0x6d757b), grilleRim);
  c = mix(c, color(0x40484e), lamp); c = mix(c, color(0xa9b1b6), ring); c = mix(c, color(0xe8edf0), max(max(lens, guide), fog)); c = mix(c, black, lampEdge);
  c = mix(c, color(0x0f3c9a), flasher);
  // (the wheels: steel with round holes, a black cap; the step's chequered plate)
  const wr = length(vec2(z, y)), turn = atan(y, z).div(2 * Math.PI), hole = fract(turn.mul(14)).sub(0.5).mul((2 * Math.PI) / 14), holes = cov(length(vec2(wr.mul(cos(hole)).sub(0.165), wr.mul(sin(hole)))).sub(0.017));
  c = mix(c, mix(own, black, holes), is.RIM);
  c = mix(c, own.mul(smoothstep(0.26, 0.31, wr).mul(0.35).add(0.85)), is.TYRE);
  c = mix(c, own.mul(step(0.35, abs(fract(x.mul(22).add(floor(z.mul(22)).mul(0.5))).sub(0.5)).mul(2)).mul(0.5).add(0.6)), is.STEP);

  // --- roughness & metalness
  const shine = max(max(max(screen, frame), max(is.GLASS, lamp)), max(is.BLUE, max(is.TAIL, is.SCENE)));
  let rough = mix(float(0.34), float(0.7), max(max(is.MATTE, is.STEP), max(grille.mul(one.sub(slat)), max(intake, corner))));
  rough = mix(rough, float(0.42), max(is.METAL, is.RIM)); rough = mix(rough, float(0.9), is.TYRE); rough = mix(rough, float(0.08), shine);
  const metal = mix(float(0.05), float(0.55), max(is.METAL, max(grilleRim, is.RIM.mul(step(0.11, wr)).mul(one.sub(holes)))));

  // --- lamps lit
  const night = smoothstep(0.6, 1.15, cityUniforms.uInteriorGlow), reversing = step(3.5, lamps.w), lit = lamps.w.sub(reversing.mul(4)), on = step(0.5, lit), high = step(1.5, lit);
  const blink = max(lamps.y.mul(step(0, x)), lamps.z.mul(step(x, 0)));
  // (the blue lamps: one half after the other; behind and in the wings the other way round than ahead)
  const ahead = step(0, z), half = mix(one.sub(left), left, ahead), flash = mix(blue.y, blue.x, half);
  const m = vehicleMaterial();
  m.colorNode = c; m.roughnessNode = rough; m.metalnessNode = metal;
  mirrorsSurround(m);
  m.aoNode = one.sub(max(screen, side).mul(0.35));
  m.emissiveNode = color(0xf4f7ff).mul(on).mul(guide.mul(night.mul(1.2).add(1)).add(lens.mul(night).mul(high.mul(2.4).add(2.8))))
    .add(color(0xff0a12).mul(is.TAIL).mul(lamps.x.mul(2.1).add(night.mul(on).mul(0.55))))
    .add(color(0xff8f12).mul(is.TURN).mul(blink.mul(2.6).mul(step(0.9, ax)).add(night.mul(on).mul(0.2))))
    .add(color(0x2a6cff).mul(max(is.BLUE, flasher)).mul(flash))
    .add(vec3(0.95, 0.97, 1).mul(is.REVERSE.mul(reversing).mul(1.8)))
    .add(look.rgb.mul(is.PLATE).mul(step(raw.z, 0.5)).mul(night).mul(on).mul(0.3));
  m.name = 'Ambulance';
  m.userData.shared = true;
  return (paint = { material: m, lamps: lamps.value, blue: blue.value });
}

// ---- The meshes ---------------------------------------------------------------------------------------------------------------------------
const geometries = new Map();
const once = (key, make) => { if (!geometries.has(key)) { const g = make(); g.dispose = () => {}; geometries.set(key, g); } return geometries.get(key); };
/**
 * The ambulance's outside: { group, body, leaf(side): a rear door's face, wheels, lamps, blue }; `open`: cuts the openings
 * into the body's geometry (js/ambulance-interior.js openBody)
 */
export function createAmbulanceBody({ open = null } = {}) {
  const P = ambulancePaint(), group = new THREE.Group();
  const mesh = (g) => { const m = new THREE.Mesh(g, P.material); m.castShadow = m.receiveShadow = true; m.userData.keepCpu = true; return m; };
  const body = mesh(once('body', () => { const K = new Hull(); cab(K); box(K); fairing(K); const g = K.geometry(); return open ? open(g) : g; }));
  // (the mirrors, the steps and what else is put on stay in view from the driver's seat, the first mesh does not)
  group.add(body, mesh(once('fittings', () => { const K = new Hull(); fittings(K); return K.geometry(); })));
  const wheels = [];
  for (const side of [-1, 1]) for (const rear of [false, true]) {
    const w = mesh(once(`wheel|${rear}|${side}`, () => buildWheel(rear, side)));
    w.rotation.order = 'YXZ'; // (the spin about the axle, then the steer)
    w.position.set(side * (rear ? A.twinX : A.wheelX), A.wheelRadius, A.axles[rear ? 1 : 0]);
    group.add(w);
    wheels.push({ mesh: w, r: A.wheelRadius, front: !rear });
  }
  return { group, body, wheels, leaf: (side) => mesh(once(`leaf|${side}`, () => doorLeaf(side))), lamps: P.lamps, blue: P.blue };
}
