import * as THREE from 'three/webgpu';
import { float, vec2, vec3, color, attribute, texture, time, userData, abs, atan, cos, sin, floor, fract, max, clamp, mix, step, smoothstep, length } from 'three/tsl';
import { cityUniforms } from './tsl-materials.js';
import { plateAtlasTexture, PLATE_ATLAS, PLATE_COUNT, POLICE_PLATE, ownPlate } from './plates.js';
import { Hull, both, smooth, cov, line, rect, path, convex, curve } from './vehicle-kit.js';
import { CAB, LORRY, LORRY_WHEEL, PLOUGH_LORRY, BIO_LORRY } from './lorry-shape.js';
import { LORRY_COCKPIT } from './cockpit-specs.js';
import { CAB_GLASS, ROW, behindGlass, driverSeen } from './driver-glass.js';
import { mirrorsSurround, vehicleMaterial } from './surround-reflections.js';

// js/lorry.js
// The lorries with a cab of their own, built in code after photographs of a modern 12-tonne distribution lorry (no
// maker's name): the box lorry of the traffic (js/traffic.js, js/gta-takeover.js; three finishes, js/lorry-shape.js
// finishOf), the municipal snow plough (js/missions-plough.js) and the green-waste lorry (js/missions-rural.js).
// The cab is one smooth skin round a bowed plan, painted by the position (windscreen in its black frame, grille, doors,
// seams, stripes); the bumper with the lamps, the visor, the mirrors, the wheel arches, the chassis and what each
// lorry carries are put on it (js/vehicle-kit.js). One TSL material paints all of them, near and far, wheels and blade:
// a vertex names its part (PART) in its tint; the colour and the lamps come with the instance (`paintColor`; `carState`:
// brake, left, right, js/lorry-shape.js lorryLamps()); where the cab stands and which livery it has with the mesh
// (userData.lorry: the cab's z, its lift, LIVERY, 1 + its number plate or 0 for one by the colour).

const PART = {
  TINT: 0, PAINT: 1, METAL: 2, MATTE: 3, FRONT: 4, SIDE: 5, BUMPER: 6, BOX: 7, GLASS: 8, TYRE: 9, RIM: 10, HEAD: 11, TAIL: 12, TURN: 13, REVERSE: 14,
  BEACON: 15, WORK: 16, PLATE_R: 17, PLATE_F: 18, STRIPES: 19, REAR: 20, SLATS: 21
};
const LIVERY = { TRAFFIC: 0, PLOUGH: 1, BIO: 2 };
const DARK = 0x17191c, PLASTIC = 0x3a3f45, FRAME = 0x26292d, STEEL = 0x8d949b, ALU = 0xc4c9cd, RUBBER = 0x141517;
const UPWARDS = [0, 1, 0];

// ---- The cab -----------------------------------------------------------------------------------------------------------
const FRONT_SHARE = 0.94; // (of the half width: from there on the corner belongs to the side)
const ROUND = 0.13, WALL = CAB.roof - ROUND - 0.03;
/** Half the cab's width at height y, and z of its front there at the share s of it (the windscreen leans back) */
const wide = (y) => CAB.halfW - 0.075 * smooth(1.5, 2.9, y);
const lean = (y) => (y > 1.5 ? -0.15 * (y - 1.5) - 0.05 * Math.max(0, y - 2.3) : -0.05 * (1.5 - y) ** 2);
const bow = (s) => -0.3 * (1 - Math.sqrt(Math.max(0, 1 - Math.min(1, s) ** 4)));
export const cabFront = (s, y) => lean(y) + bow(s);

function cab(K, { cabZ, lift }, far = false) {
  const backs = far ? [-CAB.back] : [-0.42, -0.9, -CAB.back + 0.05, -CAB.back];
  // (a point of the plan at height y; from the corner back along the side by the numbers in `backs`)
  const plan = (u, y) => {
    if (u <= 1) return [u * wide(y), cabFront(u, y)];
    const i = Math.min(backs.length - 1, Math.floor(u - 1)), a = i ? backs[i - 1] : cabFront(1, y);
    return [wide(y) - (i === backs.length - 1 && !far ? 0.03 * (u - 1 - i) : 0), a + (backs[i] - a) * (u - 1 - i)];
  };
  const S = (u, v) => {
    const y = Math.min(v, WALL), [x, z] = plan(u, y);
    if (v <= WALL) return [x, y + lift, z + cabZ];
    // over the edge into the roof, inwards along the plan's normal
    const e = 0.004, a = plan(Math.max(0, u - e), y), b = plan(Math.min(backs.length + 1, u + e), y), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const t = ((v - WALL) * Math.PI) / 2, k = ROUND * (1 - Math.cos(t));
    return [Math.max(0, x + ((b[1] - a[1]) / l) * k), y + ROUND * Math.sin(t) + lift, z - ((b[0] - a[0]) / l) * k + cabZ];
  };
  const us = [...(far ? [0, 0.7, FRONT_SHARE, 1] : [0, 0.25, 0.5, 0.7, 0.84, FRONT_SHARE, 0.975, 0.993, 1]), ...backs.map((_, i) => 2 + i)];
  const vs = far ? [CAB.sill, 1.5, WALL, WALL + 1] : [CAB.sill, 1.1, 1.47, 1.53, 1.9, 2.25, WALL, WALL + 0.33, WALL + 0.66, WALL + 1];
  const middle = [0, 1.6 + lift, cabZ - 0.9];
  K.surface(S, us, vs, { both: true, out: (p) => [p[0] - middle[0], (p[1] - middle[1]) * 0.6, p[2] - middle[2]], part: (u) => (u < FRONT_SHARE ? PART.FRONT : PART.SIDE) });
  // the roof across, its back wall, its underside
  K.as(PART.PAINT);
  const top = us.map((u) => S(u, WALL + 1)), crown = (p, k) => [p[0] * k, p[1] + 0.03 * (1 - k * k), p[2]];
  for (let i = 0; i + 1 < top.length; i++) both((s) => {
    const [a, b] = [top[i], top[i + 1]];
    K.quad(crown(a, 0), crown(b, 0), crown(b, s), crown(a, s), UPWARDS);
  });
  const w = CAB.halfW - 0.04;
  K.box(2 * w - 0.05, CAB.roof - CAB.sill - 0.16, 0.02, 0, (CAB.roof + CAB.sill) / 2 + lift - 0.02, cabZ - CAB.back + 0.005);
  K.as(PART.MATTE, DARK).quad([-w, CAB.sill + lift, cabZ - 0.1], [w, CAB.sill + lift, cabZ - 0.1], [w, CAB.sill + lift, cabZ - CAB.back], [-w, CAB.sill + lift, cabZ - CAB.back], [0, -1, 0]);
}

/** The bumper with the lamps, standing out before the cab, its ends round to the steps */
function bumper(K, { cabZ, lift }, far = false) {
  const y0 = 0.32, y1 = CAB.sill + 0.03, end = -0.46;
  const out = (y) => CAB.bumper * (y > y1 - 0.02 ? 0.3 : 1) - 0.35 * Math.max(0, 0.46 - y);
  const S = (u, y) => {
    const o = out(y), W = CAB.halfW + 0.02 + o * 0.4;
    if (u <= 1) return [u * W, y + lift, cabZ + bow(u) + o - 0.02];
    const a = bow(1) + o - 0.02;
    return [W, y + lift, cabZ + a + (end - a) * (u - 1)];
  };
  const us = far ? [0, 0.7, 0.94, 1, 2] : [0, 0.35, 0.6, 0.76, 0.88, 0.95, 0.985, 1, 2], vs = far ? [y0, y1] : [y0, 0.42, 0.47, 0.6, y1 - 0.05, y1 - 0.015, y1];
  K.as(PART.BUMPER, PLASTIC).surface(S, us, vs, { both: true, out: (p) => [p[0], 0, p[2] - cabZ + 0.6] });
  if (far) return;
  // its upper edge and its ends
  K.as(PART.MATTE, PLASTIC);
  for (let i = 0; i + 1 < us.length; i++) both((s) => {
    const a = S(us[i], y1), b = S(us[i + 1], y1), f = ([x, y, z], k) => [s * x * k, y, cabZ - (cabZ - z) * (k < 1 ? 1.4 : 1) - (k < 1 ? 0.05 : 0)];
    K.quad(f(a, 1), f(b, 1), f(b, 0.93), f(a, 0.93), UPWARDS);
  });
  // the steps up to the door, between the bumper and the wheel
  both((s) => {
    K.as(PART.MATTE, DARK).box(0.03, 0.5, 0.3, s * 0.86, 0.6 + lift, cabZ + end - 0.12);
    for (const [y, x] of [[0.38, 0.99], [0.63, 0.99]]) K.as(PART.MATTE, PLASTIC).box(0.28, 0.05, 0.27, s * x, y + lift, cabZ + end - 0.12).as(PART.METAL, STEEL).box(0.22, 0.008, 0.2, s * x, y + 0.03 + lift, cabZ + end - 0.12);
  });
}

/** The wheel arch over the front wheel with its flap, the lamps on it; the mirrors on their arms; the visor (it goes with
 *  `shade`, the cab, where that is hidden from the seat) */
function cabFittings(K, { cabZ, lift, wheelRadius: R }, { shade = K, wide: edge = 1.17 } = {}) {
  const axle = cabZ - CAB.axle, r = R + 0.11;
  both((s) => {
    K.as(PART.MATTE, PLASTIC).mudguard(R, axle, r, 0.045, s * 0.72, s * edge, 8, 168, 12);
    K.as(PART.MATTE, PLASTIC).box(0.36, 0.42, 0.03, s * 0.96, R + 0.04, axle - r - 0.03);
    K.as(PART.MATTE, RUBBER).box(0.34, 0.26, 0.012, s * 0.96, R - 0.2, axle - r - 0.03);
    K.as(PART.TURN, 0xd87414).box(0.012, 0.05, 0.1, s * (edge + 0.004), 0.7 + lift, cabZ - 0.36);
  });
  const Z = (s, y) => cabZ + cabFront(s, y);
  // (a smoked shade over the windscreen's head, a hand's breadth before it, its two lamps in it)
  const S = (u, v) => { const y = 2.66 - 0.26 * v; return [u * (wide(y) + 0.005), y + lift, Z(u, y) + 0.035 + 0.13 * v ** 0.8]; };
  const T = (u, v) => { const p = S(u, v); return [p[0], p[1] - 0.012, p[2] - 0.012]; };
  const us = [0, 0.3, 0.6, 0.82, 0.94];
  shade.as(PART.GLASS, 0x23282d).surface(S, us, [0, 0.35, 0.7, 1], { both: true, out: () => [0, 0.6, 1] });
  shade.surface(T, us, [0, 1], { both: true, out: () => [0, -0.6, -1] });
  both((s) => shade.as(PART.TINT, 0xe8ecee).box(0.12, 0.03, 0.02, s * 0.78, 2.575 + lift, Z(0.7, 2.575) + 0.11, -0.5));
  both((s) => {
    // the big mirror with the wide-angle one under it, held at the door's upper and lower front corner
    const x = s * (wide(2) + 0.29), z = cabZ - 0.3, turn = s * 0.14;
    K.as(PART.MATTE, 0x24282c).soft(0.25, 0.46, 0.13, 0.05, x, 2.14 + lift, z, 0, turn, 0);
    K.soft(0.25, 0.2, 0.13, 0.045, x, 1.79 + lift, z, 0, turn, 0);
    K.tube([[s * (wide(2.4) - 0.02), 2.44 + lift, cabZ - 0.36], [x - s * 0.1, 2.45 + lift, z + 0.03], [x, 2.36 + lift, z + 0.03]], 0.02, { round: 5 });
    K.tube([[s * (wide(1.6) - 0.02), 1.56 + lift, cabZ - 0.36], [x - s * 0.12, 1.6 + lift, z + 0.02], [x, 1.72 + lift, z + 0.02]], 0.03, { round: 5 });
    for (const [y, h] of [[2.14, 0.38], [1.79, 0.13]]) {
      const c = Math.cos(turn), n = Math.sin(turn), p = (a, b) => [x + a * c - 0.068 * n, y + b + lift, z - a * n - 0.068 * c];
      K.as(PART.GLASS, 0x6f7f8a).quad(p(-0.1, -h / 2), p(0.1, -h / 2), p(0.1, h / 2), p(-0.1, h / 2), [-n, 0, -c]);
      K.as(PART.MATTE, 0x24282c);
    }
  });
  // the kerb mirror looking down over the windscreen's corner
  K.soft(0.2, 0.16, 0.09, 0.035, -0.98, 2.42 + lift, Z(0.95, 2.42) + 0.26, 0.5);
  K.tube([[-1.0, 2.5 + lift, Z(0.98, 2.5)], [-1.02, 2.54 + lift, Z(0.98, 2.5) + 0.16], [-0.98, 2.47 + lift, Z(0.95, 2.42) + 0.26]], 0.015, { round: 5 });
  // the cab's aerial, the wipers on the windscreen's foot
  K.as(PART.MATTE, DARK).rod([0.72, 2.68 + lift, cabZ - 0.42], [0.74, 3.02 + lift, cabZ - 0.6], 0.005, 4);
  for (const x of [-0.62, 0.1]) {
    const a = [x, 1.47 + lift, Z(Math.abs(x) / 1.12, 1.47) + 0.03], b = [x + 0.44, 1.67 + lift, Z(Math.abs(x + 0.44) / 1.1, 1.67) + 0.03], q = [x + 0.12, 1.79 + lift, Z(Math.abs(x + 0.12) / 1.1, 1.79) + 0.022], e = [x + 0.72, 1.56 + lift, Z(Math.abs(x + 0.72) / 1.1, 1.56) + 0.022];
    K.bar(a, b, 0.02, 0.014).bar(q, e, 0.018, 0.012);
  }
}

/** What stands under a lorry: the frame's rails and cross members, the wheelhouses' dark, the axles */
function chassis(K, { cabZ, lift, axles, wheelRadius: R, zRear }, y) {
  const z1 = cabZ - 0.15, L = z1 - zRear - 0.12;
  K.as(PART.MATTE, FRAME);
  both((s) => K.box(0.08, 0.2, L, s * 0.42, y, (z1 + zRear + 0.12) / 2));
  for (let z = zRear + 0.3; z < cabZ - 2; z += 1.1) K.box(0.8, 0.14, 0.08, 0, y, z);
  K.box(1.3, 0.42, 1.25, 0, 0.62 + lift, cabZ - 0.86); // (the engine's underside)
  K.cyl(0.07, 1.6, 'x', 0, R, axles[1], 7).cyl(0.17, 0.3, 'x', 0, R, axles[1], 9).cyl(0.05, 1.5, 'x', 0, R - 0.04, axles[0], 6);
  both((s) => K.box(0.07, 0.05, 1.2, s * 0.52, R + 0.12, axles[1]).box(0.07, 0.05, 1.1, s * 0.52, R + 0.1, axles[0]));
}

/** The guard along the side between the wheels: two aluminium planks on their posts */
function sideGuard(K, s, z0, z1, x, ys, top) {
  for (const y of ys) K.as(PART.METAL, ALU).box(0.03, 0.1, z1 - z0, s * x, y, (z0 + z1) / 2);
  const n = Math.max(2, Math.round((z1 - z0) / 1.1));
  for (let i = 0; i <= n; i++) K.box(0.03, top - ys[0], 0.05, s * (x - 0.03), (top + ys[0]) / 2, z0 + 0.06 + ((z1 - z0 - 0.12) * i) / n);
}

/** The lamps behind on their bar, the plate between them */
function tail(K, z, y, x = 0.93, plateX = 0) {
  K.as(PART.MATTE, FRAME).box(2.3, 0.1, 0.08, 0, y - 0.13, z + 0.06);
  both((s) => {
    const lamp = (part, hex, w, at) => K.as(part, hex).box(w, 0.13, 0.03, s * (x + at), y, z + 0.005);
    K.as(PART.MATTE, DARK).box(0.44, 0.17, 0.07, s * x, y, z + 0.045);
    lamp(PART.TURN, 0xd87414, 0.1, 0.15); lamp(PART.TAIL, 0xb00f14, 0.18, 0.005); lamp(PART.REVERSE, 0xd9dee1, 0.09, -0.14);
  });
  plate(K, PART.PLATE_R, plateX, y, z, 0.5, 0.11, -1);
}
/** A number plate's quad; its tint holds the place on the plate */
function plate(K, part, x, y, z, w, h, facing) {
  const a = facing * w / 2;
  K.as(part).quad([x - a, y - h / 2, z], [x + a, y - h / 2, z], [x + a, y + h / 2, z], [x - a, y + h / 2, z], [0, 0, facing], [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]]);
}
/** Red and white warning stripes on a rectangle in the plane across (nz = ±1) or along (nx = ±1), leaning by `up` */
function stripes(K, [a, b, c, d], n, w, h, up = 1, pitch = 0.14) {
  const f = (u, v) => [((u + (up * v + (up < 0 ? h : 0))) / pitch) / 32, 0, 0];
  K.as(PART.STRIPES).quad(a, b, c, d, n, [f(0, 0), f(w, 0), f(w, h), f(0, h)]);
}

// ---- The wheels ----------------------------------------------------------------------------------------------------------
/** The single front wheel, its hub standing out, or the twins behind with their deep rim; about their own middle */
function buildWheel(rear, side) {
  const K = new Hull(), R = LORRY_WHEEL, T = [PART.TYRE, RUBBER], M = [PART.RIM, 0xb9bec2], H = [PART.RIM, 0x8c9296];
  const seg = 22;
  const tyre = (c, out) => K.turned([[c - 0.112, 0.26], [c - 0.095, R], [c + 0.095, R], ...(out ? [[c + 0.118, R - 0.035], [c + 0.112, 0.27], [c + 0.1, 0.235]] : [[c + 0.112, 0.3]])], [T, T, T, T, T], side, 0, 0, 0, seg);
  if (rear) {
    tyre(-0.145, false); tyre(0.145, true);
    K.turned([[0.245, 0.238], [0.225, 0.215], [0.06, 0.2], [0.05, 0.12], [0.13, 0.105], [0.21, 0.085], [0.215, 0]], [M, M, M, M, H, H], side, 0, 0, 0, seg);
  } else {
    tyre(0, true);
    K.turned([[0.1, 0.238], [0.075, 0.215], [0.06, 0.2], [0.115, 0.135], [0.125, 0.09], [0.165, 0.075], [0.17, 0]], [M, M, M, M, H, H], side, 0, 0, 0, seg);
  }
  return K.geometry();
}

// ---- The box lorry ---------------------------------------------------------------------------------------------------------
function boxLorry(far = false) {
  const K = new Hull(), L = LORRY, B = L.box, W = 1.235, R = L.wheelRadius, zm = (B.z0 + B.z1) / 2, len = B.z1 - B.z0;
  cab(K, L, far);
  bumper(K, L, far);
  // the box: its walls (their finish in the paint), its roof
  const p = (x, y, z) => [x, y, z], cuts = far ? [B.z0, B.z1] : [B.z0, zm, B.z1];
  both((s) => { for (let i = 0; i + 1 < cuts.length; i++) K.as(PART.BOX).quad(p(s * W, B.y0, cuts[i]), p(s * W, B.y0, cuts[i + 1]), p(s * W, B.y1, cuts[i + 1]), p(s * W, B.y1, cuts[i]), [s, 0, 0]); });
  K.as(PART.BOX).quad(p(-W, B.y0, B.z1), p(W, B.y0, B.z1), p(W, B.y1, B.z1), p(-W, B.y1, B.z1), [0, 0, 1]);
  K.as(PART.REAR).quad(p(-W, B.y0, B.z0), p(W, B.y0, B.z0), p(W, B.y1, B.z0), p(-W, B.y1, B.z0), [0, 0, -1]);
  K.as(PART.TINT, 0xdfe2e3).quad(p(-W, B.y1, B.z0), p(W, B.y1, B.z0), p(W, B.y1, B.z1), p(-W, B.y1, B.z1), UPWARDS);
  K.as(PART.MATTE, DARK).quad(p(-W, B.y0, B.z0), p(W, B.y0, B.z0), p(W, B.y0, B.z1), p(-W, B.y0, B.z1), [0, -1, 0]);
  if (far) {
    K.box(2.2, 0.3, len + 0.6, 0, 0.78, zm + 0.4);
    both((s) => {
      for (const z of L.axles) K.as(PART.TINT, 0x17181a).cyl(R, 0.5, 'x', s * 0.95, R, z, 8, R, true).as(PART.TINT, 0x5d6266).add(new THREE.CircleGeometry(R, 8), s * 1.201, R, z, 0, (s * Math.PI) / 2);
      K.as(PART.TAIL, 0xb00f14).box(0.3, 0.12, 0.03, s * 0.93, 0.62, -3.93);
      K.as(PART.MATTE, 0x24282c).box(0.22, 0.6, 0.1, s * 1.38, 2.05, 3.65);
    });
    deflector(K, L, true);
    return K.geometry();
  }
  // its aluminium frame: the rails along the foot and the head, the corner posts, rounded off a little
  K.as(PART.METAL, ALU);
  both((s) => {
    K.bar(p(s * (W + 0.002), B.y0 + 0.05, B.z0), p(s * (W + 0.002), B.y0 + 0.05, B.z1), 0.035, 0.12).bar(p(s * W, B.y1, B.z0), p(s * W, B.y1, B.z1), 0.045, 0.075);
    for (const z of [B.z0, B.z1]) K.soft(0.075, B.y1 - B.y0 + 0.03, 0.075, 0.022, s * (W - 0.018), (B.y0 + B.y1) / 2 + 0.005, z, 0, 0, 0, 1);
  });
  for (const z of [B.z0, B.z1]) K.bar(p(-W, B.y1, z), p(W, B.y1, z), 0.045, 0.075).bar(p(-W, B.y0 + 0.04, z), p(W, B.y0 + 0.04, z), 0.035, 0.1);
  both((s) => { // (the marker lamps and the reflecting tape at the corners behind)
    for (const z of [B.z1 - 0.3, 0.1, -1.9, B.z0 + 0.3]) K.as(PART.TURN, 0xd87414).box(0.012, 0.035, 0.09, s * (W + 0.022), B.y0 + 0.05, z);
    K.as(PART.TINT, 0xc41a1a).box(0.045, 0.5, 0.01, s * (W - 0.02), 1.75, B.z0 - 0.042).box(0.045, 0.5, 0.01, s * (W - 0.02), 2.95, B.z0 - 0.042);
  });
  deflector(K, L);
  cabFittings(K, L);
  chassis(K, L, 0.8);
  // between the wheels: the tanks, the battery's box, the guards
  K.as(PART.METAL, 0xb4babf).soft(0.5, 0.46, 1.05, 0.09, -0.83, 0.66, 0.85);
  K.as(PART.MATTE, DARK).cyl(0.05, 0.05, 'y', -0.86, 0.91, 1.15, 8);
  for (const z of [0.55, 1.15]) K.as(PART.MATTE, FRAME).box(0.53, 0.49, 0.03, -0.83, 0.66, z);
  K.as(PART.MATTE, DARK).soft(0.46, 0.42, 0.66, 0.04, 0.85, 0.68, 1.2, 0, 0, 0, 1);
  K.as(PART.METAL, STEEL).cyl(0.13, 0.7, 'z', 0.9, 0.72, 0.3, 9).cyl(0.13, 0.7, 'z', 0.62, 0.72, 0.3, 9);
  both((s) => {
    sideGuard(K, s, -1.05, 1.95, 1.17, [0.47, 0.74], 0.98);
    K.as(PART.MATTE, DARK).mudguard(R, L.axles[1], R + 0.07, 0.03, s * 0.64, s * 1.215, -6, 186, 10);
    K.as(PART.MATTE, RUBBER).box(0.56, 0.42, 0.015, s * 0.93, 0.42, L.axles[1] - R - 0.12);
    K.as(PART.METAL, ALU).box(0.04, 0.1, 0.9, s * 1.17, 0.62, -2.85).box(0.03, 0.36, 0.05, s * 1.14, 0.8, -3.2).box(0.03, 0.36, 0.05, s * 1.14, 0.8, -2.5);
    // the tail lift's arms
    K.as(PART.MATTE, DARK).bar([s * 0.55, 0.72, -3.1], [s * 0.55, 0.55, -3.9], 0.07, 0.12);
    K.as(PART.METAL, STEEL).rod([s * 0.68, 0.66, -3.05], [s * 0.68, 0.62, -3.85], 0.035, 6);
  });
  K.as(PART.MATTE, DARK).cyl(0.09, 1.9, 'x', 0, 0.72, -3.15, 8);
  tail(K, -3.99, 0.62);
  // the platform, folded up before the doors, with its edge, its two flags of warning stripes
  K.as(PART.SLATS, 0x9aa0a5).box(2.36, 1.42, 0.045, 0, 1.76, B.z0 - 0.09);
  K.as(PART.METAL, ALU).box(2.4, 0.09, 0.07, 0, 2.48, B.z0 - 0.09).box(2.4, 0.1, 0.09, 0, 1.02, B.z0 - 0.08);
  both((s) => {
    const x0 = s * 0.98 - 0.13, x1 = x0 + 0.26, z = B.z0 - 0.118;
    stripes(K, [p(x1, 1.75, z), p(x0, 1.75, z), p(x0, 2.35, z), p(x1, 2.35, z)], [0, 0, -1], 0.26, 0.6, s, 0.15);
    for (const x of [0.35, 0.85]) K.as(PART.METAL, STEEL).rod(p(s * x, 2.5, B.z0 - 0.03), p(s * x, B.y1 - 0.06, B.z0 - 0.03), 0.014, 5);
  });
  return K.geometry();
}

/** The roof's deflector, from behind the visor up to the box's head */
function deflector(K, { cabZ, lift }, far = false) {
  const z0 = cabZ - 0.42, z1 = cabZ - 1.66, foot = CAB.roof - 0.03 + lift;
  const S = (u, v) => {
    const h = 0.02 + 0.66 * (1 - (1 - v) ** 2.1), w = 0.9 + 0.1 * v, t = (u * Math.PI) / 2, q = 0.42;
    return [w * Math.sin(t) ** q, foot + h * Math.cos(t) ** q, z0 + (z1 - z0) * v - 0.25 * (1 - v) * Math.sin(t) ** 3];
  };
  const us = far ? [0, 0.5, 1] : [0, 0.12, 0.28, 0.45, 0.62, 0.8, 1], vs = far ? [0, 0.4, 1] : [0, 0.08, 0.2, 0.38, 0.6, 0.8, 1];
  K.as(PART.PAINT).surface(S, us, vs, { both: true, out: (p) => [p[0], p[1] - foot + 0.1, (p[2] - z1) * 0.3] });
  if (!far) K.as(PART.MATTE, 0x2b2f33).box(1.7, 0.6, 0.02, 0, foot + 0.3, z1 + 0.05);
}

// ---- The snow plough ---------------------------------------------------------------------------------------------------------
/** The cab with its bumper (what is hidden from the seat), and the rest: chassis, spreader, push frame, lamps */
function ploughLorry() {
  const L = PLOUGH_LORRY, C = new Hull(), K = new Hull(), R = L.wheelRadius, up = L.lift, Z = L.cabZ, p = (x, y, z) => [x, y, z];
  cab(C, L);
  bumper(C, L);
  // (the stripes under the windscreen, to either side of the plate)
  const face = (x, y) => Z + cabFront(Math.abs(x) / wide(y), y) + 0.006;
  both((s) => {
    for (const [a, b] of [[0.3, 0.55], [0.55, 0.8], [0.8, 0.96]]) {
      const q = (x, y) => p(s * x, y + up, face(x, y)), d = b - a, o = a - 0.3;
      const f = (u, v) => [((u + v) / 0.17) / 32, 0, 0];
      C.as(PART.STRIPES).quad(q(a, 1.3), q(b, 1.3), q(b, 1.43), q(a, 1.43), [0, 0, 1], [f(o, 0), f(o + d, 0), f(o + d, 0.13), f(o, 0.13)]);
    }
  });
  cabFittings(K, L, { wide: 1.2, shade: C });
  chassis(K, L, 0.98);
  // the light bar on the roof with a beacon at either end, the work lamps on it
  const roof = CAB.roof + up;
  K.as(PART.MATTE, DARK).soft(1.5, 0.07, 0.2, 0.03, 0, roof + 0.07, Z - 0.62, 0, 0, 0, 1);
  both((s) => {
    K.as(PART.MATTE, DARK).cyl(0.085, 0.07, 'y', s * 0.78, roof + 0.06, Z - 0.62, 12);
    K.as(PART.BEACON, 0xff9417).cyl(0.07, 0.16, 'y', s * 0.78, roof + 0.17, Z - 0.62, 12, 0.08);
    K.as(PART.MATTE, DARK).cyl(0.075, 0.07, 'z', s * 0.34, roof + 0.17, Z - 0.6, 10);
    K.as(PART.WORK, 0xe6eaec).cyl(0.062, 0.02, 'z', s * 0.34, roof + 0.17, Z - 0.56, 10);
    // the plough lamps on their brackets at the windscreen's foot, clear of the blade
    const [x, y] = L.lamps.headlight, z = L.lamps.zFront;
    K.as(PART.MATTE, DARK).tube([p(s * 0.96, y - 0.24, Z - 0.1), p(s * 1.0, y - 0.18, z - 0.06), p(s * x, y - 0.1, z - 0.06)], 0.018, { round: 5 });
    K.soft(0.23, 0.17, 0.13, 0.05, s * x, y, z - 0.07);
    K.as(PART.HEAD, 0xe9edf0).soft(0.18, 0.12, 0.02, 0.035, s * x, y, z);
    K.as(PART.TURN, 0xd87414).box(0.05, 0.1, 0.05, s * (x + 0.145), y, z - 0.05);
  });
  // the bed's frame over the chassis and the spreader on it: orange posts and walls, the blue panels between them, the
  // hopper's grid and the salt in it
  const y0 = 1.17, z0 = -2.72, z1 = 0.92, H = 2.52, W = 1.12, blue = 0x1f5cab;
  K.as(PART.MATTE, FRAME).box(1.9, 0.12, z1 - z0, 0, y0 - 0.02, (z0 + z1) / 2);
  K.as(PART.PAINT).box(2 * W + 0.04, 0.12, z1 - z0 + 0.06, 0, y0 + 0.1, (z0 + z1) / 2);
  both((s) => {
    const X = s * (W - 0.03);
    for (const z of [z0 + 0.06, -0.62, z1 - 0.06]) K.as(PART.PAINT).box(0.11, H - y0 - 0.1, 0.12, X, (H + y0) / 2 + 0.05, z);
    K.box(0.12, 0.12, z1 - z0 + 0.04, X, H, (z0 + z1) / 2);
    K.box(0.06, 0.3, 1.42, X, y0 + 0.3, 0.12); // (ahead: plain orange with the pump's flap, behind: the brine tank's blue)
    K.box(0.05, H - y0 - 0.3, 1.36, X - s * 0.02, (H + y0) / 2 + 0.1, 0.12);
    K.as(PART.MATTE, blue).soft(1.92, 0.62, 0.09, 0.06, X, 2.14, -1.63, 0, (s * Math.PI) / 2).soft(1.92, 0.52, 0.09, 0.06, X, 1.54, -1.63, 0, (s * Math.PI) / 2);
    for (const z of [-2.2, -1.63, -1.06]) K.as(PART.MATTE, 0x184b8f).box(0.02, 0.3, 0.12, X + s * 0.05, 1.54, z);
    K.as(PART.METAL, ALU).box(0.025, 0.07, 1.9, X + s * 0.055, 1.84, -1.63);
    // the flap with its louvres
    K.as(PART.MATTE, DARK).box(0.02, 0.34, 0.5, X + s * 0.01, 1.98, 0.3);
    for (let i = 0; i < 5; i++) K.as(PART.PAINT).box(0.02, 0.03, 0.46, X + s * 0.02, 1.85 + i * 0.065, 0.3);
    // the guards over the twins, the flaps; between the wheels the tank and the chest in chequered aluminium
    K.as(PART.MATTE, DARK).mudguard(R, L.axles[1], R + 0.08, 0.03, s * 0.58, s * 1.19, -4, 184, 10);
    K.as(PART.MATTE, RUBBER).box(0.6, 0.4, 0.015, s * 0.88, 0.5, L.axles[1] - R - 0.13);
    K.as(PART.METAL, 0xaab0b5).soft(0.44, 0.5, 1.0, 0.04, s * 0.92, 0.78, -0.42, 0, 0, 0, 1);
    K.as(PART.METAL, 0x8f969c).box(0.012, 0.06, 0.9, s * 1.142, 0.88, -0.42).box(0.012, 0.03, 0.9, s * 1.142, 0.66, -0.42);
    K.as(PART.METAL, STEEL).cyl(0.12, 0.42, 'z', s * 0.95, 0.84, 0.36, 9);
  });
  K.as(PART.PAINT).box(2 * W, H - y0 - 0.05, 0.06, 0, (H + y0) / 2, z1 - 0.02).box(2 * W, H - y0 - 0.05, 0.06, 0, (H + y0) / 2, z0 + 0.02);
  K.as(PART.TINT, 0xe2e6e8).add(new THREE.BoxGeometry(2 * W - 0.2, 0.02, z1 - z0 - 0.14), 0, H - 0.12, (z0 + z1) / 2);
  K.as(PART.MATTE, DARK);
  for (let i = 1; i < 8; i++) K.box(0.025, 0.025, z1 - z0 - 0.1, -W + (i * 2 * W) / 8, H, (z0 + z1) / 2);
  for (let i = 1; i < 6; i++) K.box(2 * W - 0.1, 0.025, 0.025, 0, H, z0 + (i * (z1 - z0)) / 6);
  // behind: the ladder, the chute down to the spinner, the lamps, the stripes, an amber lamp on either post
  K.as(PART.METAL, STEEL);
  for (const x of [0.5, 0.86]) K.rod(p(x, 1.1, z0 - 0.06), p(x, H + 0.05, z0 - 0.06), 0.014, 5);
  for (let i = 0; i < 5; i++) K.rod(p(0.5, 1.25 + i * 0.28, z0 - 0.06), p(0.86, 1.25 + i * 0.28, z0 - 0.06), 0.012, 5);
  K.as(PART.PAINT).box(0.06, H - y0 - 0.1, 0.06, 0, (H + y0) / 2, z0 - 0.02).box(2 * W - 0.1, 0.07, 0.05, 0, 1.52, z0 - 0.02).box(2 * W - 0.1, 0.07, 0.05, 0, H - 0.04, z0 - 0.02);
  K.as(PART.MATTE, DARK).box(0.66, 0.5, 0.02, -0.6, 1.98, z0 - 0.02).as(PART.PAINT).box(0.6, 0.44, 0.03, -0.6, 1.98, z0 - 0.022);
  K.as(PART.METAL, 0x9ba1a6).soft(0.42, 0.5, 0.36, 0.03, -0.12, 1.0, z0 - 0.17, 0, 0, 0, 1);
  K.as(PART.MATTE, DARK).cyl(0.1, 0.32, 'y', -0.12, 0.68, z0 - 0.27, 9, 0.16);
  both((s) => {
    stripes(K, [p(s * 0.62 + 0.42, 1.25, z0 - 0.02), p(s * 0.62 - 0.42, 1.25, z0 - 0.02), p(s * 0.62 - 0.42, 1.42, z0 - 0.02), p(s * 0.62 + 0.42, 1.42, z0 - 0.02)], [0, 0, -1], 0.84, 0.17, s, 0.2);
    K.as(PART.BEACON, 0xff9417).cyl(0.055, 0.12, 'y', s * 1.0, H + 0.13, z0 + 0.05, 10, 0.065);
    K.as(PART.WORK, 0xe6eaec).box(0.1, 0.08, 0.05, s * 0.8, 2.3, z0 - 0.04);
  });
  K.as(PART.MATTE, DARK).box(0.54, 0.14, 0.02, 0.43, 0.78, L.zRear + 0.06);
  tail(K, L.zRear + 0.04, 0.78, 0.94, 0.43);
  // the plough's mounting plate on the bumper, its frame: the arms to the blade's pivot, the ram between them, the hoses
  K.as(PART.MATTE, DARK).box(1.0, 0.52, 0.1, 0, 0.78, Z + 0.1);
  K.as(PART.PAINT);
  both((s) => {
    K.bar(p(s * 0.42, 0.62, Z + 0.12), p(s * 0.3, 0.45, 3.36), 0.1, 0.12);
    K.bar(p(s * 0.42, 0.98, Z + 0.12), p(s * 0.42, 0.55, Z + 0.12), 0.09, 0.09);
  });
  K.box(0.86, 0.1, 0.12, 0, 0.98, Z + 0.17).box(0.8, 0.12, 0.12, 0, 0.46, 3.36);
  K.as(PART.METAL, 0xc9cfd4).rod(p(0, 0.98, Z + 0.2), p(0, 0.55, 3.34), 0.028, 7);
  K.as(PART.MATTE, DARK).rod(p(0, 0.98, Z + 0.2), p(0, 0.78, 3.06), 0.05, 8);
  both((s) => K.tube([p(s * 0.12, 0.8, Z + 0.15), p(s * 0.2, 0.98, Z + 0.36), p(s * 0.16, 0.62, 3.3)], 0.014, { round: 4 }));
  // (the plate up over the frame, where the blade does not hide it)
  plate(C, PART.PLATE_F, 0, 1.365 + up, face(0, 1.365) + 0.01, 0.34, 0.09, 1);
  return { cab: C.geometry(), rest: K.geometry() };
}

/** The reversible blade, its cutting edge's middle at the origin: the curved mouldboard with its rubber hood and the wear
 *  strip along its foot, the ribs and the turntable behind, the end plates, the flags at its ends. `half`: half its width */
function buildBlade(half) {
  const K = new Hull(), n = 8, p = (x, y, z) => [x, y, z];
  // (the profile from the foot up: y, z)
  const prof = [[0.12, 0.16], [0.22, 0.05], [0.36, -0.07], [0.55, -0.16], [0.75, -0.18], [0.93, -0.12], [1.06, 0], [1.13, 0.14]];
  const yz = (v) => { const i = Math.min(prof.length - 2, Math.floor(v)), t = v - i; return [prof[i][0] + (prof[i + 1][0] - prof[i][0]) * t, prof[i][1] + (prof[i + 1][1] - prof[i][1]) * t]; };
  const S = (back) => (u, v) => { const [y, z] = yz(v), e = 0.5, a = yz(Math.max(0, v - e)), b = yz(Math.min(prof.length - 1, v + e)), l = Math.hypot(b[0] - a[0], b[1] - a[1]); return p(u, y + (back * (b[1] - a[1])) / l, z - (back * (b[0] - a[0])) / l); };
  const us = Array.from({ length: 3 }, (_, i) => -half + i * half), vs = prof.map((_, i) => i);
  K.as(PART.PAINT).surface(S(0), us, vs, { out: () => [0, 0.05, 1] }).surface(S(0.03), us, vs, { out: () => [0, -0.05, -1] });
  // the joints of its four sections, the steel strip with the rubber edge under it, the bolts
  for (const x of [-half / 2, 0, half / 2]) for (let i = 0; i < prof.length - 1; i++) K.as(PART.MATTE, 0x9c4a0c).bar(p(x, prof[i][0], prof[i][1] + 0.004), p(x, prof[i + 1][0], prof[i + 1][1] + 0.004), 0.012, 0.006);
  K.as(PART.METAL, 0x6d7277).bar(p(-half, 0.13, 0.165), p(half, 0.13, 0.165), 0.02, 0.12);
  K.as(PART.MATTE, RUBBER).bar(p(-half, 0.055, 0.19), p(half, 0.055, 0.19), 0.035, 0.1);
  for (let i = 0; i < 14; i++) K.as(PART.METAL, 0xb7bdc2).box(0.03, 0.03, 0.012, -half + 0.15 + (i * (2 * half - 0.3)) / 13, 0.145, 0.18);
  // the hood of black rubber over the upper edge, hanging forward
  K.as(PART.MATTE, 0x1d2023);
  for (let i = 0; i < 4; i++) {
    const a = -half + (i * half) / 2 + 0.012, b = a + half / 2 - 0.024, lip = [[1.12, 0.06], [1.17, 0.2], [1.13, 0.36], [1.03, 0.45]];
    for (let j = 0; j < 3; j++) for (const s of [1, -1]) {
      const [q, r] = [lip[j], lip[j + 1]], o = s < 0 ? 0.012 : 0;
      K.quad(p(a, q[0] - o, q[1] - o), p(b, q[0] - o, q[1] - o), p(b, r[0] - o, r[1] - o), p(a, r[0] - o, r[1] - o), [0, s, s * (0.2 + j * 0.45)]);
    }
  }
  // behind: the ribs, the two beams, the turntable and its rams
  K.as(PART.PAINT);
  for (let i = 0; i <= n; i++) {
    const x = -half + 0.03 + (i * (2 * half - 0.06)) / n;
    [[0.2, -0.05], [0.36, -0.17], [0.55, -0.265], [0.93, -0.225], [1.06, -0.1]].reduce((a, b) => { K.bar(p(x, ...a), p(x, ...b), 0.035, 0.1); return b; });
  }
  K.box(2 * half, 0.09, 0.1, 0, 0.42, -0.24).box(2 * half * 0.8, 0.09, 0.1, 0, 0.82, -0.28);
  K.box(0.9, 0.16, 0.22, 0, 0.48, -0.42).as(PART.MATTE, DARK).cyl(0.17, 0.2, 'y', 0, 0.48, -0.5, 10);
  both((s) => {
    K.as(PART.METAL, 0xc9cfd4).rod(p(s * 0.3, 0.52, -0.5), p(s * 0.95, 0.5, -0.3), 0.025, 6);
    K.as(PART.MATTE, DARK).rod(p(s * 0.3, 0.52, -0.5), p(s * 0.62, 0.51, -0.4), 0.042, 7);
    // the end plates, the skids, the flags on their rods
    const X = s * (half + 0.01);
    for (let i = 0; i < prof.length - 1; i++) { const [a, b] = [prof[i], prof[i + 1]]; K.as(PART.MATTE, 0x1d2023).bar(p(X, a[0], a[1]), p(X, b[0], b[1]), 0.03, 0.1); }
    K.as(PART.MATTE, DARK).box(0.12, 0.08, 0.34, s * (half - 0.25), 0.05, -0.3).box(0.06, 0.4, 0.06, s * (half - 0.25), 0.25, -0.26);
    const F = s * (half - 0.12);
    K.as(PART.TINT, 0xe9ebec).rod(p(F, 1.0, -0.12), p(F, 1.95, -0.12), 0.011, 5);
    for (const f of [1, -1]) stripes(K, [p(F + f * 0.013, 1.56, -0.12), p(F + f * 0.013, 1.6, -0.46), p(F + f * 0.013, 1.86, -0.44), p(F + f * 0.013, 1.93, -0.12)], [f, 0, 0], 0.32, 0.36, 1, 0.26);
  });
  return K.geometry();
}

/** The salt spreader's disc with its vanes, about its own axle */
function buildSpinner() {
  const K = new Hull();
  K.as(PART.METAL, 0xaab0b5).cyl(0.3, 0.025, 'y', 0, 0, 0, 18);
  for (let i = 0; i < 6; i++) K.as(PART.METAL, 0x7d848a).box(0.02, 0.06, 0.24, Math.sin(i * Math.PI / 3) * 0.17, 0.04, Math.cos(i * Math.PI / 3) * 0.17, 0, i * Math.PI / 3);
  return K.as(PART.MATTE, DARK).cyl(0.06, 0.12, 'y', 0, 0.06, 0, 8).geometry();
}

// ---- The green-waste lorry -------------------------------------------------------------------------------------------------
/** The cab, and the dropside behind it; `bed` { y, z0, z1 }: the floor the barrels stand on (js/missions-data-rural.js BIO_BED) */
function bioLorry(bed) {
  const L = BIO_LORRY, C = new Hull(), K = new Hull(), R = L.wheelRadius, Z = L.cabZ, p = (x, y, z) => [x, y, z];
  cab(C, L);
  bumper(C, L);
  plate(C, PART.PLATE_F, 0, 0.66, Z + 0.036, 0.34, 0.09, 1);
  cabFittings(K, L, { shade: C });
  chassis(K, L, 0.78);
  const roof = CAB.roof, X = 1.12, h = 0.42, y0 = bed.y, zt = bed.z0 - 0.05, zh = bed.z1 + 0.03, len = zh - zt, zm = (zt + zh) / 2, green = 0x2f9a3c, ribs = 0x25812f;
  K.as(PART.MATTE, DARK).cyl(0.085, 0.06, 'y', 0.0, roof + 0.05, Z - 0.72, 12).as(PART.BEACON, 0xff9417).cyl(0.07, 0.15, 'y', 0, roof + 0.15, Z - 0.72, 12, 0.08);
  // the floor on its frame
  K.as(PART.METAL, 0x9aa0a5).box(2 * X, 0.1, len, 0, y0 - 0.07, zm);
  K.as(PART.MATTE, 0x6a5440).box(2 * X - 0.04, 0.02, len - 0.04, 0, y0 - 0.01, zm);
  for (let i = 1; i < 7; i++) K.as(PART.MATTE, 0x43352a).box(2 * X - 0.06, 0.004, 0.012, 0, y0 + 0.001, zt + (len * i) / 7);
  // the sides: green boards in an aluminium frame, two flaps to either side, hinges at the foot, locks at the posts
  both((s) => {
    for (const [a, b] of [[zt + 0.05, zm - 0.04], [zm + 0.04, zh - 0.05]]) {
      const c = (a + b) / 2, l = b - a;
      K.as(PART.TINT, green).box(0.026, h - 0.02, l, s * X, y0 + h / 2 + 0.01, c);
      for (const y of [0.13, 0.26]) K.as(PART.TINT, ribs).box(0.012, 0.022, l - 0.04, s * (X + 0.016), y0 + y, c);
      K.as(PART.METAL, ALU).box(0.045, 0.04, l, s * X, y0 + h + 0.01, c).box(0.04, 0.035, l, s * X, y0 + 0.015, c);
      for (const z of [a + 0.3, c, b - 0.3]) K.as(PART.METAL, STEEL).cyl(0.02, 0.12, 'z', s * (X + 0.025), y0 - 0.02, z, 6);
      for (const [z, d] of [[a, 1], [b, -1]]) K.as(PART.METAL, 0xe3e6e8).box(0.03, 0.1, 0.045, s * (X + 0.018), y0 + h - 0.08, z + d * 0.07);
    }
    for (const z of [zt + 0.02, zm, zh]) K.as(PART.METAL, 0x9aa0a5).box(0.07, h + 0.1, 0.075, s * X, y0 + h / 2 - 0.02, z);
    for (const z of [-2.2, -0.75, 0.8]) K.as(PART.TURN, 0xd87414).box(0.012, 0.04, 0.09, s * (X + 0.004), y0 - 0.07, z);
    // under it: the guards, the chest, the tank; the twins' mudguards
    sideGuard(K, s, -0.88, 0.92, 1.08, [0.45, 0.66], y0 - 0.1);
    K.as(PART.MATTE, DARK).mudguard(R, L.axles[1], R + 0.05, 0.025, s * 0.62, s * 1.17, 4, 176, 10);
    K.as(PART.MATTE, RUBBER).box(0.54, 0.36, 0.015, s * 0.9, 0.4, L.axles[1] - R - 0.09);
  });
  K.as(PART.METAL, 0xb4babf).soft(0.4, 0.38, 0.9, 0.07, -0.78, 0.62, 0.2);
  K.as(PART.METAL, 0xa7adb2).soft(0.4, 0.4, 0.7, 0.03, 0.78, 0.62, 0.3, 0, 0, 0, 1);
  // the tailboard, the headboard with the grid before the cab's rear wall
  K.as(PART.TINT, green).box(2 * X - 0.06, h - 0.02, 0.026, 0, y0 + h / 2 + 0.01, zt);
  for (const y of [0.13, 0.26]) K.as(PART.TINT, ribs).box(2 * X - 0.1, 0.022, 0.012, 0, y0 + y, zt - 0.016);
  K.as(PART.METAL, ALU).box(2 * X - 0.06, 0.04, 0.045, 0, y0 + h + 0.01, zt).box(2 * X - 0.06, 0.035, 0.04, 0, y0 + 0.015, zt);
  both((s) => stripes(K, [p(s * 0.78 + 0.22, y0 + 0.29, zt - 0.03), p(s * 0.78 - 0.22, y0 + 0.29, zt - 0.03), p(s * 0.78 - 0.22, y0 + 0.4, zt - 0.03), p(s * 0.78 + 0.22, y0 + 0.4, zt - 0.03)], [0, 0, -1], 0.44, 0.11, s, 0.13));
  K.as(PART.TINT, green).box(2 * X, 0.72, 0.03, 0, y0 + 0.36, zh);
  K.as(PART.MATTE, 0x34393e);
  both((s) => K.box(0.06, 1.62, 0.06, s * (X - 0.05), y0 + 0.81, zh));
  for (const y of [0.74, 1.6]) K.box(2 * X - 0.1, 0.05, 0.05, 0, y0 + y, zh);
  for (let i = -5; i <= 5; i++) K.box(0.018, 0.84, 0.018, i * 0.18, y0 + 1.17, zh);
  for (const y of [1.02, 1.31]) K.box(2 * X - 0.12, 0.018, 0.018, 0, y0 + y, zh);
  tail(K, L.zRear + 0.02, 0.66, 0.86);
  return { cab: C.geometry(), rest: K.geometry() };
}

// ---- The meshes ------------------------------------------------------------------------------------------------------------
const instanced = (n, size) => new THREE.InstancedBufferAttribute(new Float32Array(n * size), size);
const geometries = new Map();
const once = (key, make) => { if (!geometries.has(key)) geometries.set(key, make()); return geometries.get(key); };
/** `count` of the vertices `shared` in one instanced draw, their colours and lamps in `with` { paint, state } (else its own) */
function draw(shared, count, { cabZ = 0, lift = 0, livery = LIVERY.TRAFFIC, plateIndex = -1, paint = null, state = null } = {}) {
  const n = Math.max(1, count), g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(shared.attributes)) g.setAttribute(name, a);
  g.setIndex(shared.index);
  g.setAttribute('paintColor', paint || instanced(n, 3));
  g.setAttribute('carState', state || instanced(n, 4));
  g.boundingBox = shared.boundingBox; g.boundingSphere = shared.boundingSphere.clone();
  g.dispose = () => {}; // (what goes must not take the vertices the others draw)
  const mesh = new THREE.InstancedMesh(g, createLorryMaterial(), n);
  mesh.userData.keepCpu = true;
  mesh.userData.lorry = new THREE.Vector4(cabZ, lift, livery, plateIndex + 1);
  return mesh;
}
/** The traffic's box lorry, `lod` 'near' (the wheels drawn apart) | 'far' */
export function createLorryMesh(lod, count) {
  const mesh = draw(once(lod, () => boxLorry(lod === 'far')), count, LORRY);
  mesh.name = `Lorry ${lod}`;
  return mesh;
}
/** `count` wheels about their own axles, LORRY_WHEEL m of radius: the front ones or the twins, facing `side` (1 left, -1 right) */
export const createLorryWheels = (rear, side, count = 1) => draw(once(`wheel|${rear}|${side}`, () => buildWheel(rear, side)), count);

/** One lorry of these parts under a group, all with one paint and one set of lamps: { group, meshes, paint, state, wheels } */
function assemble(spec, livery, hex, parts, name, plateIndex) {
  const group = new THREE.Group(), paint = instanced(1, 3), state = instanced(1, 4), unmoved = new THREE.Matrix4();
  group.name = name;
  new THREE.Color(hex).toArray(paint.array);
  const add = (geometry, parent = group) => {
    const mesh = draw(geometry, 1, { ...spec, livery, plateIndex, paint, state });
    mesh.setMatrixAt(0, unmoved);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    parent.add(mesh);
    return mesh;
  };
  const meshes = parts.map((g) => add(g)), scale = spec.wheelRadius / LORRY_WHEEL, wheels = [];
  for (const side of [-1, 1]) for (const rear of [false, true]) {
    const mesh = add(once(`wheel|${rear}|${side}`, () => buildWheel(rear, side)));
    mesh.scale.setScalar(scale);
    mesh.rotation.order = 'YXZ'; // (the spin about the axle, then the steer)
    mesh.position.set(side * (rear ? spec.twinX : spec.wheelX), spec.wheelRadius, spec.axles[rear ? 1 : 0]);
    wheels.push({ mesh, r: spec.wheelRadius, front: !rear });
  }
  /** The lamps: brake, left, right, js/lorry-shape.js lorryLamps() */
  const light = (x, y, z, w) => { const a = state.array; if (a[0] !== x || a[1] !== y || a[2] !== z || a[3] !== w) { a[0] = x; a[1] = y; a[2] = z; a[3] = w; state.needsUpdate = true; } };
  return { group, meshes, wheels, add, light };
}
/** The snow plough (its cab the first mesh): { group, wheels, light, blade, spinner }; `bladeZ`, `bladeHalf`: where the
 *  blade's cutting edge stands ahead of the lorry's middle, half its width */
export function createPloughLorry({ bladeZ, bladeHalf }) {
  const { cab: front, rest } = once('plough', ploughLorry), m = assemble(PLOUGH_LORRY, LIVERY.PLOUGH, 0xf2790f, [front, rest], 'PloughLorry', ownPlate(17));
  const blade = new THREE.Group(), turned = new THREE.Group();
  blade.position.set(0, 0, bladeZ);
  m.add(once('blade', () => buildBlade(bladeHalf)), blade);
  turned.position.set(-0.12, 0.5, PLOUGH_LORRY.zRear + 0.06);
  m.add(once('spinner', buildSpinner), turned);
  m.group.add(blade, turned);
  return { ...m, blade, spinner: turned };
}
/** The green-waste lorry (its cab the first mesh); `bed`: js/missions-data-rural.js BIO_BED */
export function createBioLorry(bed) {
  const { cab: front, rest } = once('bio', () => bioLorry(bed));
  return assemble(BIO_LORRY, LIVERY.BIO, 0xf3f5f3, [front, rest], 'GreenWasteTransporter', ownPlate(18));
}

/** What another lorry on this cab is built with (js/fire-engine.js): the parts' names, the cab and what is put on it, and
 *  the meshes of it all under one group, painted `hex` by the one material */
export const LORRY_KIT = { PART, cab, bumper, cabFittings, chassis, sideGuard, tail, plate, stripes, once, assemble: (spec, hex, parts, name, plateIndex) => assemble(spec, 3, hex, parts, name, plateIndex) };

// ---- The paint ---------------------------------------------------------------------------------------------------------------
let material = null;
/** The one material of all the lorries (see above) */
export function createLorryMaterial() {
  if (material) return material;
  const one = float(1), p = attribute('position', 'vec3'), tint = attribute('tint', 'vec4'), raw = tint.xyz, own = raw.mul(raw), partId = tint.w.mul(255);
  const state = attribute('carState', 'vec4'), paint = attribute('paintColor', 'vec3'), at = userData('lorry', 'vec4');
  const isPart = (id) => step(abs(partId.sub(id)), 0.4);
  const is = Object.fromEntries(Object.entries(PART).map(([k, id]) => [k, isPart(id)]));
  const x = p.x, ax = abs(x), y = p.y.sub(at.y), z = p.z.sub(at.x), d = z.negate();
  const isLivery = (id) => step(abs(at.z.sub(id)), 0.4), plough = isLivery(LIVERY.PLOUGH), bio = isLivery(LIVERY.BIO), traffic = isLivery(LIVERY.TRAFFIC);

  // ---- The cab's front ---------------------------------------------------------------------------------------------------
  const screen = cov(rect(x, y.sub(2.03), 1.02, 0.54, 0.09)).mul(is.FRONT), pane = cov(rect(x, y.sub(2.05), 0.965, 0.47, 0.07)).mul(is.FRONT);
  const hood = [[-0.4, 0.85], [0.52, 0.85], [0.62, 1.0], [0.72, 1.33], [0.69, 1.375], [-0.4, 1.4]];
  const mask = cov(convex(ax, y, hood)).mul(is.FRONT), rim = line(convex(ax, y, hood), 0.008).mul(is.FRONT);
  const bright = cov(path(ax, y, [[-0.3, 1.332], [0.63, 1.318]]).sub(curve(ax, [[0.3, 0.026], [0.63, 0.014]]))).mul(is.FRONT);
  const slatRow = fract(y.sub(0.9).div(0.075)), slat = smoothstep(0.1, 0.3, slatRow).mul(smoothstep(0.95, 0.75, slatRow));
  const mesh = cov(convex(ax, y, [[-0.4, 0.9], [0.49, 0.9], [0.58, 1.02], [0.63, 1.22], [-0.4, 1.25]])).mul(is.FRONT);
  const slit = cov(convex(ax, y, [[0.965, 0.93], [1.02, 0.95], [1.05, 1.44], [1.025, 1.46]])).mul(is.FRONT);
  const flap = max(line(path(ax, y, [[0, 1.455], [0.9, 1.452], [0.925, 1.4], [0.87, 0.86]]), 0.004), line(rect(ax.sub(0.46), y.sub(1.49), 0.05, 0.008, 0.004), 0.004).mul(0.5)).mul(is.FRONT);

  // ---- The cab's side: the door with its window, its sill dipping ahead ---------------------------------------------------
  const sill = curve(d, [[0.4, 1.62], [0.82, 1.8]]), ahead = curve(y, [[1.6, 0.38], [2.5, 0.52]]);
  const opening = (e) => cov(max(max(sill.sub(e).sub(y), y.sub(2.45 + e)), max(ahead.sub(e).sub(d), d.sub(1.4 + e)))).mul(is.SIDE);
  const windowEdge = opening(0.035), window = opening(0);
  const seam = line(path(d, y, [[1.5, 0.86], [1.5, 2.46], [1.44, 2.53], [0.5, 2.53], [0.36, 1.66], [0.36, 0.86]]), 0.0045).mul(is.SIDE);
  const grip = cov(rect(d.sub(1.38), y.sub(1.36), 0.075, 0.05, 0.03)).mul(is.SIDE), crease = line(y.sub(1.15), 0.004).mul(step(0.36, d)).mul(step(d, 1.5)).mul(is.SIDE);
  // the plough's reflecting white stripes across the door's foot; the green-waste lorry's band
  const slope = d.sub(y.mul(0.95)), low = cov(max(y.sub(1.42), max(float(0.9).sub(y), max(float(0.42).sub(d), d.sub(1.46)))));
  const white = cov(abs(fract(slope.div(0.3)).sub(0.5)).sub(0.24).mul(0.3)).mul(low).mul(step(d, y.mul(0.95).add(0.12))).mul(is.SIDE).mul(plough);
  const band = cov(max(y.sub(1.06), float(0.9).sub(y))).mul(is.SIDE).mul(bio);

  // ---- The bumper: the lamp units, the fog lamps, the intake, the plate's field ---------------------------------------------
  const unit = convex(ax, y, [[0.66, 0.585], [0.98, 0.535], [1.08, 0.575], [1.09, 0.8], [0.72, 0.77]]);
  const lampFace = cov(unit).mul(is.BUMPER), lampEdge = line(unit, 0.007).mul(is.BUMPER);
  const eye = (cx, cy, r) => length(vec2(ax.sub(cx), y.sub(cy))).sub(r);
  const lens = max(cov(eye(0.82, 0.672, 0.045)), cov(eye(0.945, 0.665, 0.04))).mul(is.BUMPER), rings = max(line(eye(0.82, 0.672, 0.064), 0.008), line(eye(0.945, 0.665, 0.057), 0.008)).mul(is.BUMPER);
  const guide = cov(path(ax, y, [[0.7, 0.606], [0.97, 0.562], [1.045, 0.6], [1.055, 0.76]]).sub(0.011)).mul(is.BUMPER);
  const turnLamp = cov(path(ax, y, [[0.76, 0.75], [1.0, 0.772]]).sub(0.012)).mul(is.BUMPER);
  const fog = cov(eye(0.86, 0.445, 0.042)).mul(is.BUMPER), fogRing = line(eye(0.86, 0.445, 0.05), 0.008).mul(is.BUMPER);
  const intake = cov(rect(x, y.sub(0.475), 0.5, 0.065, 0.03)).mul(is.BUMPER).mul(one.sub(plough)), field = cov(rect(x, y.sub(0.665), 0.29, 0.065, 0.01)).mul(is.BUMPER);
  const number = cov(rect(x, y.sub(0.665), 0.15, 0.04, 0.004)).mul(is.BUMPER).mul(traffic);

  // ---- The box ---------------------------------------------------------------------------------------------------------------
  const finish = floor(fract(paint.r.mul(5).add(paint.g.mul(11)).add(paint.b.mul(3)).add(0.21)).mul(3)), painted = step(abs(finish.sub(1)), 0.4), curtain = step(1.5, finish);
  const B = LORRY.box, along = p.z, wall = is.BOX.mul(step(1.2, ax));
  const cloth = wall.mul(curtain), strap = abs(fract(along.sub(B.z0).div(0.6)).sub(0.5)).mul(0.6), hem = cov(y.sub(1.24));
  const pleat = sin(along.mul(9)).mul(0.5).add(sin(along.mul(23.3)).mul(0.25)).mul(smoothstep(3.3, 1.2, y)).mul(0.05);
  const strapLine = max(cov(strap.sub(0.014)).mul(hem), cov(rect(strap, y.sub(1.16), 0.022, 0.045, 0.005))).mul(cloth), hemLine = line(y.sub(1.25), 0.012).mul(cloth);
  const curtainRail = cov(float(3.29).sub(y)).mul(cloth);
  const joint = line(abs(fract(along.sub(B.z0).div(2)).sub(0.5)).mul(2).sub(1), 0.006).mul(wall).mul(one.sub(curtain));
  const doorLine = max(line(ax, 0.006), line(rect(x, y.sub(2.2), 1.14, 1.14, 0.02), 0.006)).mul(is.REAR);

  // ---- Plates (js/plates.js), by the colour as the traffic's cars' are ---------------------------------------------------------
  const hashed = floor(fract(paint.r.mul(7).add(paint.g.mul(13)).add(paint.b.mul(17)).add(0.37)).mul(PLATE_COUNT)), index = mix(hashed.add(step(abs(hashed.sub(POLICE_PLATE)), 0.5)), at.w.sub(1), step(0.5, at.w)).toVar();
  const row = floor(index.div(PLATE_ATLAS.cols)), col4 = index.sub(row.mul(PLATE_ATLAS.cols));
  const cell = (u, v, top, h) => vec2(col4.add(clamp(u, 0.004, 0.996)).div(PLATE_ATLAS.cols), one.sub(row.add(one.sub(clamp(v, 0.01, 0.99))).mul(h).add(top).div(PLATE_ATLAS.size)));
  const front = cell(mix(raw.x, x.div(0.3).add(0.5), is.BUMPER), mix(raw.y, y.sub(0.665).div(0.08).add(0.5), is.BUMPER), PLATE_ATLAS.frontY, PLATE_ATLAS.frontH);
  const plates = max(max(is.PLATE_F, is.PLATE_R), number), plateColour = texture(plateAtlasTexture(), mix(front, cell(raw.x, raw.y, 0, PLATE_ATLAS.rearH), is.PLATE_R)).rgb;

  // ---- The wheels ----------------------------------------------------------------------------------------------------------------
  const wr = length(vec2(p.z, p.y)), turn = atan(p.y, p.z).div(2 * Math.PI), sector = (n, shift = 0) => fract(turn.mul(n).add(shift)).sub(0.5).mul((2 * Math.PI) / n);
  const hole = sector(10), nut = sector(10, 0.5), holes = cov(length(vec2(wr.mul(cos(hole)).sub(0.172), wr.mul(sin(hole)))).sub(0.021)), nuts = cov(length(vec2(wr.mul(cos(nut)).sub(0.112), wr.mul(sin(nut)))).sub(0.0105));

  // ---- Colour -----------------------------------------------------------------------------------------------------------------------
  const boxWhite = color(0xe9ecec), green = color(0x3aa62b), glassCol = mix(color(0x0b1115), color(0x25323a), smoothstep(1.55, 2.5, y));
  let c = own;
  const bodywork = max(is.PAINT, max(is.FRONT, is.SIDE));
  c = mix(c, paint.mul(smoothstep(0.7, 1.5, p.y).mul(0.1).add(0.9)), bodywork);
  c = mix(c, color(0xf1f3f2), white);
  c = mix(c, color(0x2f9a3c), band);
  c = mix(c, color(0x101316), max(max(seam, flap).mul(0.8), crease.mul(0.25)));
  c = mix(c, color(0x0b0d0f), max(max(screen, windowEdge), max(mask, max(rim, slit))));
  const [ex, ey, ez] = LORRY_COCKPIT.seat, driver = driverSeen({ at: vec3(x, y, z), eye: [ex, ey, ez - LORRY.cabZ], row: ROW.arbeit, board: 0.36 });
  c = mix(c, behindGlass(glassCol, driver, step(0.25, fract(state.w.add(0.01).mul(0.5))), CAB_GLASS), max(pane, window));
  c = mix(c, mix(color(0x08090a), color(0x33383d), slat), mesh);
  c = mix(c, color(0xb5bcc1), bright);
  c = mix(c, color(0x1a1d20), grip);
  // the bumper
  c = mix(c, color(0x0c0e10), max(max(intake, field), max(fogRing, lampEdge)));
  c = mix(c, color(0x262b30), intake.mul(smoothstep(0.35, 0.6, abs(fract(y.div(0.032)).sub(0.5)).mul(2))));
  c = mix(c, color(0x3f474d), lampFace);
  c = mix(c, color(0xa9b1b6), rings);
  c = mix(c, color(0xe6ebee), max(max(lens, guide), fog));
  c = mix(c, color(0xb9854a), turnLamp);
  // the box
  const panels = mix(mix(boxWhite, paint, painted), green.mul(pleat.add(1)), cloth);
  c = mix(c, panels.mul(smoothstep(0.95, 1.3, y).mul(0.08).add(0.92)), is.BOX);
  c = mix(c, color(0x9ea4a7), joint.mul(0.6));
  c = mix(c, green.mul(0.72), hemLine);
  c = mix(c, color(0x1a1c1e), max(strapLine, curtainRail));
  c = mix(c, mix(color(0xc9cdcf), paint, painted.mul(0.85)), is.REAR);
  c = mix(c, color(0x23272a), doorLine);
  c = mix(c, own.mul(smoothstep(0.1, 0.35, abs(fract(y.div(0.13)).sub(0.5)).mul(2)).mul(0.25).add(0.75)), is.SLATS);
  // stripes, plates, wheels
  c = mix(c, mix(color(0xeeeeea), color(0xc81a1c), cov(abs(fract(raw.x.mul(32)).sub(0.5)).sub(0.25).mul(0.2))), is.STRIPES);
  c = mix(c, plateColour, plates);
  c = mix(c, mix(own, color(0x0b0c0d), max(holes, line(wr.sub(0.218), 0.005).mul(0.7))).mul(one.sub(nuts.mul(0.45))), is.RIM);
  c = mix(c, own.mul(smoothstep(0.28, 0.33, wr).mul(0.35).add(0.85)).mul(one.sub(line(wr.sub(0.335), 0.004).mul(0.4))), is.TYRE);

  // ---- Roughness & metalness ---------------------------------------------------------------------------------------------------------
  const glazed = max(max(max(screen, windowEdge), is.GLASS), max(lampFace, max(max(is.HEAD, is.TAIL), max(is.BEACON, is.WORK))));
  let rough = float(0.32);
  rough = mix(rough, float(0.42), max(max(is.METAL, is.SLATS), max(is.TINT, is.RIM)));
  rough = mix(rough, float(0.62), max(max(is.BUMPER, cloth), max(is.MATTE, mask)));
  rough = mix(rough, float(0.9), is.TYRE);
  rough = mix(rough, float(0.08), glazed);
  rough = mix(rough, float(0.25), bright);
  const metal = mix(float(0.06), float(0.6), max(max(is.METAL, is.SLATS), max(bright, is.RIM.mul(one.sub(holes))))).mul(one.sub(max(plates, is.TYRE)));

  // ---- Lamps lit -----------------------------------------------------------------------------------------------------------------------
  const night = smoothstep(0.6, 1.15, cityUniforms.uInteriorGlow), bit = (k) => step(0.5, fract(floor(state.w.add(0.01).div(k)).div(2)).mul(2));
  const on = bit(1), high = bit(2), reversing = bit(4), beacons = bit(8), working = bit(16);
  const blink = max(state.y.mul(step(0, x)), state.z.mul(step(x, 0)));
  const head = color(0xf4f7ff).mul(on).mul(guide.mul(night.mul(1.2).add(0.9)).add(max(lens, is.HEAD.mul(0.6)).mul(night).mul(high.mul(2.4).add(2.6))).add(is.HEAD.mul(working).mul(night.mul(3).add(0.8))));
  const red = color(0xff0a12).mul(is.TAIL).mul(state.x.mul(2.1).add(night.mul(on).mul(0.55)));
  const amber = color(0xff8f12).mul(max(is.TURN.mul(blink.mul(2.6).add(night.mul(on).mul(step(1, ax)).mul(0.25))), turnLamp.mul(blink).mul(3)));
  // (a beacon's reflector going round: a short bright flash, each half of the lorry in its turn)
  const round = max(sin(time.mul(7.2).add(step(0, x).mul(Math.PI))), 0.0).pow(8);
  const turning = color(0xff8a10).mul(is.BEACON).mul(beacons).mul(round.mul(night.mul(4).add(3.4)).add(0.35));
  const lit = vec3(0.95, 0.97, 1).mul(is.REVERSE.mul(reversing).mul(1.8).add(is.WORK.mul(working).mul(night.mul(3.5).add(0.6)))).add(plateColour.mul(is.PLATE_R).mul(night).mul(on).mul(0.3));

  const m = vehicleMaterial();
  m.colorNode = c;
  m.roughnessNode = rough;
  m.metalnessNode = metal;
  mirrorsSurround(m);
  m.aoNode = one.sub(max(screen, window).mul(0.35));
  m.emissiveNode = head.add(red).add(amber).add(turning).add(lit);
  m.name = 'Lorry';
  m.userData.shared = true; // (the traffic's and the missions': nobody's to dispose)
  material = m;
  return m;
}
