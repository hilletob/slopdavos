import * as THREE from 'three/webgpu';
import { Hull, both, smooth, through } from './vehicle-kit.js';
import { T3_MIRROR } from './vehicle-specs.js';

// js/vw-t3-body.js
// The shape of the VW T3 (js/vw-t3.js draws and paints it), built in code after photographs: the measures are read off a
// side view (axles, seams, windows, louvres), front and rear views and the known length, width and wheelbase. No maker's
// badge or name is on it, only a plain round emblem.
//
// The skin is one surface round the van, P(u, y): u runs from the middle of the nose round its corner, along the flank and
// round to the middle of the tail, y is the height. The nose leans back above its crease at the lamps' upper edge, the
// flanks lean in above the groove round the waist, the tail above its knee; the roof stands on the gutter. The windows are
// not cut into the triangles: the paint leaves them out (js/vw-t3.js), so that their corners are round and their rubber
// seals sharp. Behind them is an inner skin and the interior, before them one mesh of panes.
// Space: origin on the ground under the middle of the van, z ahead, y up, x to the left, metres.

/** Dimensions and places, for everyone who asks (js/traffic.js, js/controllers.js, js/gta-takeover.js, js/vehicle-lights.js) */
export const T3 = {
  name: 'vw-t3',
  label: 'VW T3',
  chase: [9, 1.9], // the chase camera: a little further back and flatter than the bike's (the van is long and its roof is high)
  zFront: 2.285,
  zRear: -2.285,
  halfWidth: 0.925,
  height: 1.955,
  wheelRadius: 0.325,
  wheelX: 0.785,
  axles: [1.128, -1.319], // front / rear axle
  wheelbase: 2.447,
  headlight: [0.73, 0.967], // the lamps' centre |x|, y (used by placeVehicleHeadlight)
  taillight: [0.68, 0.662],
  plates: [0.472, 0.645] // the front plate on the bumper, the rear one in the recess under the tailgate
};
T3.wheelZ = T3.axles[0];
T3.lamps = [T3.headlight[1], T3.taillight[1]];
T3.lampX = [T3.headlight[0], T3.taillight[0]];

/**
 * The vans there are, one body for all: what differs goes by the paint (`paint`, the colour below; js/vw-t3.js finds the
 * look by it), so that whoever hands on the colour hands on the whole van.
 *   upper    the second colour: from the waist up (`split`: 'waist') or only the roof (else); none: one colour all over
 *   square   the late model's twin rectangular lamps; plastic: its black cladding along the foot, with the bumpers' ends
 *   bumper   'chrome' with black ends, or black
 *   camper   the pop-up roof (closed; raised for the night: js/camper-roof.js; the paints also in js/camper-sleep.js), curtains, the sockets on the left; `sockets`, `louvre`: only those, the louvred window
 *   rims     the steel wheels in the paint; caps: chrome hub caps, or the late model's silver ones
 *   rack     carries skis on its roof in winter
 */
export const T3_LOOKS = [
  { paint: 0x2c38b2, upper: 0xe9ebe6, bumper: 'black', sockets: true, louvre: true }, // the player's: royal blue under a white roof
  { paint: 0x26703a, upper: 0xbccb9d, split: 'waist', bumper: 'chrome', camper: true },
  { paint: 0x954c29, upper: 0xdfc7a4, split: 'waist', bumper: 'chrome' },
  { paint: 0xe2a116, upper: 0xe9e7dc, bumper: 'chrome', camper: true },
  { paint: 0x9c1a1f, upper: 0xe8e1cc, split: 'waist', bumper: 'chrome', rack: true },
  { paint: 0x1a4459, bumper: 'black', square: true, plastic: true, camper: true },
  { paint: 0x4a7ba6, upper: 0xe9e4d3, split: 'waist', bumper: 'black' },
  { paint: 0xe7e5da, upper: 0xeceae1, bumper: 'black', square: true, plastic: true, camper: true },
  { paint: 0x2a629a, bumper: 'black', rims: true, rack: true },
  { paint: 0xbfa06b, bumper: 'chrome' }
];

/** What a vertex belongs to (the fourth number of its tint; its three colours are its own, or 1: a skin with real openings) */
export const PART = {
  TINT: 0, PAINT: 1, UPPER: 2, FRONT: 3, SIDE: 4, BACK: 5, LINING: 6, INSIDE: 7, GUY: 8, CURTAIN: 9, METAL: 10, MATTE: 11,
  BUMPER: 12, ROUND: 13, SQUARE: 14, TURN: 15, TAIL: 16, PLATE_F: 17, PLATE_R: 18, MIRROR: 19, TYRE: 20, RIM: 21, CAP: 22,
  POPTOP: 23, SOCKET: 24, RACK: 25, SKIS: 26, FARWHEEL: 27
};
const BLACK = 0x1b1d20, RUBBER = 0x141517, GRILLE = 0x24272a, CHROME = 0xc9ced2;
const EDGE = 1.8, CREASE = 1.1, FOOT = 0.336; // the gutter, the nose's crease, the sill
export const GROOVE = [1.022, 1.032, 1.08, 1.09];

// ---- The skin --------------------------------------------------------------------------------------------------------------
const WIDTH = [[0.3, 0.866], [FOOT, 0.875], [0.46, 0.897], [0.57, 0.906], [0.583, 0.915], [0.8, 0.9215], [1.022, 0.924], [1.09, 0.922], [1.2, 0.907], [1.29, 0.89], [1.45, 0.858], [1.6, 0.823], [1.76, 0.783], [EDGE, 0.772]];
const NOSE = [[0.3, 2.15], [FOOT, 2.158], [0.46, 2.172], [0.6, 2.186], [0.83, 2.205], [1.08, 2.221], [1.12, 2.209], [1.2, 2.143], [1.31, 2.053], [1.55, 1.853], [1.79, 1.655], [EDGE, 1.647]];
const TAIL = [[0.3, -2.14], [0.39, -2.185], [0.55, -2.221], [0.76, -2.232], [1.022, -2.238], [1.13, -2.237], [1.17, -2.224], [1.25, -2.19], [1.5, -2.085], [1.785, -1.967], [EDGE, -1.96]];
const dent = (y) => through([[GROOVE[0], 0], [GROOVE[1], 0.0125], [GROOVE[2], 0.0125], [GROOVE[3], 0]], y);
const REAR_BOW = 0.025, NOSE_R = [[1.05, 0.105], [1.3, 0.078], [EDGE, 0.045]], TAIL_R = 0.085, bow = (y) => through([[1.1, 0.045], [EDGE, 0.03]], y);
const ARCH = { half: 0.4, rise: 0.385, y: 0.3, n: 2.8 }; // the wheel arches: a flattened circle over the axle's height
const noseEnd = (y) => through(NOSE, y) - bow(y) - 1.5 * through(NOSE_R, y), tailEnd = (y) => through(TAIL, y) + REAR_BOW + 1.1 * TAIL_R;
const B_POST = 0.62, C_POST = -0.64;

/** How high a wheel arch opens at z (0: no arch there) */
export const archAt = (z) => {
  for (const a of T3.axles) { const d = Math.abs(z - a) / ARCH.half; if (d < 1) return ARCH.y + ARCH.rise * (1 - d ** ARCH.n) ** (1 / ARCH.n); }
  return 0;
};

/** The van's skin with the flank's columns at `zs` (z falling): P(u, y) → [x, y, z]; ends: the u where nose, corner,
 *  flank, corner and tail end */
function skinOf(zs) {
  const L = zs.length + 1; // (columns: the nose's corner, zs, the tail's corner)
  const column = (i, y) => {
    if (i <= 0) return noseEnd(y);
    if (i >= L) return tailEnd(y);
    const z = zs[i - 1];
    if (y <= CREASE) return z;
    // (over the waist the pillars lean: the columns with them)
    if (z > B_POST) return B_POST + ((z - B_POST) * (noseEnd(y) - B_POST)) / (noseEnd(CREASE) - B_POST);
    if (z < C_POST) return C_POST + ((z - C_POST) * (tailEnd(y) - C_POST)) / (tailEnd(CREASE) - C_POST);
    return z;
  };
  const P = (u, y) => {
    const w = through(WIDTH, y);
    if (u < 2) {
      const r = through(NOSE_R, y), z = through(NOSE, y), b = bow(y);
      if (u <= 1) return [u * (w - r), y, z - b * u * u];
      const t = ((u - 1) * Math.PI) / 2;
      return [w - r + r * Math.sin(t), y, z - b - 1.5 * r * (1 - Math.cos(t))];
    }
    const g = dent(y);
    if (u <= 2 + L) { const i = Math.min(L - 1, Math.floor(u - 2)), a = column(i, y); return [w - g, y, a + (column(i + 1, y) - a) * (u - 2 - i)]; }
    const z = through(TAIL, y) + g, v = u - 2 - L;
    if (v <= 1) { const t = (v * Math.PI) / 2; return [w - g - TAIL_R * (1 - Math.cos(t)), y, z + REAR_BOW + 1.1 * TAIL_R * (1 - Math.sin(t))]; }
    const k = Math.max(0, 2 - v);
    return [k * (w - g - TAIL_R), y, z + REAR_BOW * k * k];
  };
  return { P, ends: [1, 2, 2 + L, 3 + L, 4 + L] };
}

const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((c) => c / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** The surface P over the grid us by ys, `off` m before it, both sides; `low(u)`: where it begins at the least (the
 *  arches); `inside`: looking inwards; `part(u)`: its part there; `tint`: a skin with openings is 1, 1, 1 */
function lay(K, P, us, ys, { off = 0, low = null, inside = false, part = null, hex = 0, out = (p) => [p[0], (p[1] - 1.1) * 0.5, p[2] * 0.5] } = {}) {
  const e = 1e-3, [u0, u1] = [us[0], us[us.length - 1]], [y0, y1] = [ys[0], ys[ys.length - 1]], to = (v, a, b) => Math.max(a, Math.min(b, v));
  const at = (u, v) => {
    const y = low ? Math.max(v, low(u)) : v, p = P(u, y);
    const a = P(to(u + e, u0, u1), y), b = P(to(u - e, u0, u1), y), c = P(u, to(y + e, y0, Math.max(y, y1))), d = P(u, to(y - e, y0, Math.max(y, y1)));
    let n = unit(cross(a.map((q, i) => q - b[i]), c.map((q, i) => q - d[i])));
    const o = out(p);
    if (n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0) n = n.map((q) => -q);
    return { p: p.map((q, i) => q + n[i] * off), n: inside ? n.map((q) => -q) : n };
  };
  const grid = us.map((u) => ys.map((y) => at(u, y))), mirror = ([x, y, z]) => [-x, y, z];
  for (let i = 0; i + 1 < us.length; i++) for (let j = 0; j + 1 < ys.length; j++) {
    if (part) K.as(part((us[i] + us[i + 1]) / 2), hex);
    const c = [grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]];
    K.quad(...c.map((q) => q.p), c.map((q) => q.n));
    K.quad(...c.map((q) => mirror(q.p)), c.map((q) => mirror(q.n)));
  }
}

// How finely: 0 near, 1 near on the phones, 2 far away
const LOD = [
  { arch: [1, 0.955, 0.82, 0.55, 0.2, -0.2, -0.55, -0.82, -0.955, -1], nose: [0, 0.35, 0.7, 1], turn: [1.2, 1.4, 1.6, 1.8, 2], tail: [0.25, 0.5, 0.75, 1, 1.5, 2],
    ys: [[FOOT, 0.46, 0.57], [0.57, 0.583], [0.583, 0.7, 0.83, 1.022], [1.022, 1.032], [1.032, 1.08], [1.08, 1.09], [1.09, 1.2, 1.29, 1.45, 1.6, EDGE]], front: [[FOOT, 0.57, 0.83, 1.06, 1.085, CREASE, 1.115, 1.14, 1.31, 1.55, EDGE]] },
  { arch: [1, 0.93, 0.7, 0.25, -0.25, -0.7, -0.93, -1], nose: [0, 0.6, 1], turn: [1.33, 1.67, 2], tail: [0.33, 0.67, 1, 2],
    ys: [[FOOT, 0.576], [0.576, 0.76, 1.022], [1.022, 1.036], [1.036, 1.08], [1.08, 1.09], [1.09, 1.29, EDGE]], front: [[FOOT, 0.6, 1.075, CREASE, 1.13, 1.31, EDGE]] },
  { arch: [1, 0.8, -0.8, -1], nose: [0, 1], turn: [1.5, 2], tail: [0.5, 1, 2], ys: [[FOOT, 1.056], [1.056, EDGE]], front: [[FOOT, CREASE], [CREASE, EDGE]] }
];
function skin(K, lod, open) {
  const q = LOD[lod], [a, b] = T3.axles, at = (z) => q.arch.map((k) => +(z + k * ARCH.half).toFixed(4));
  const zs = [...at(a), B_POST, ...(lod === 2 ? [] : [C_POST]), ...at(b)], S = skinOf(zs), { P, ends } = S;
  const flank = Array.from({ length: zs.length + 2 }, (_, i) => 2 + i), tail = q.tail.map((k) => ends[2] + k);
  const low = (u) => (u >= 2 && u <= ends[2] ? archAt(P(u, 0.5)[2]) : 0), tone = open ? 0xffffff : 0x000000;
  const beside = (u) => (u < 1.5 ? PART.FRONT : u > ends[2] + 0.5 ? PART.BACK : PART.SIDE);
  for (const ys of q.front) lay(K, P, [...q.nose, ...q.turn], ys, { part: beside, hex: tone });
  // (the flank begins a finger's width in the nose's corner: no gap where their rows differ, and the groove runs out)
  for (const ys of q.ys) lay(K, P, [1.95, ...flank, ...tail], ys, { low, part: beside, hex: tone });
  // the roof: over the gutter round and in, then across, higher in the middle
  const inward = (u) => { const e = 0.004, m = P(Math.max(0, u - e), EDGE), n = P(Math.min(ends[4], u + e), EDGE), l = Math.hypot(n[0] - m[0], n[2] - m[2]) || 1; return [(n[2] - m[2]) / l, -(n[0] - m[0]) / l]; };
  const crown = (z) => 0.067 * smooth(1.5, 0.9, z) * smooth(-1.84, -1.2, z);
  const R = (u, v) => {
    const t = (Math.min(v, 1) * Math.PI) / 2, p = P(u, EDGE), d = inward(u), k = 0.17 * (1 - Math.cos(t)), rim = [Math.max(0, p[0] + d[0] * k), EDGE + 0.088 * Math.sin(t), p[2] + d[1] * k];
    if (v <= 1) return rim;
    const s = 2 - v;
    return [rim[0] * s, rim[1] + crown(rim[2]) * (1 - s * s), rim[2]];
  };
  const us = [...q.nose, ...q.turn, ...flank.slice(1), ...tail];
  lay(K, R, us, [[0, 0.33, 0.66, 1, 1.3, 1.65, 2], [0, 0.5, 1, 1.5, 2], [0, 1, 2]][lod], { part: () => PART.UPPER, hex: 0xffffff, out: (p) => [p[0], 0.6, p[2] * 0.2] });
  return { ...S, us, flank, tail };
}
/** The flank's half width at height y, further aft into the tail's corner */
const flankX = (z, y) => { const w = through(WIDTH, y), d = (tailEnd(y) - z) / (1.1 * TAIL_R); return w - (d > 0 ? TAIL_R * (1 - Math.sqrt(Math.max(0, 1 - Math.min(1, d) ** 2))) : 0); };
/** The nose's z at (x, y) */
const noseZ = (x, y) => { const w = through(WIDTH, y), r = through(NOSE_R, y), k = Math.abs(x) / (w - r), z = through(NOSE, y); return k <= 1 ? z - bow(y) * k * k : z - bow(y) - 1.5 * r * (1 - Math.sqrt(Math.max(0, 1 - Math.min(1, (Math.abs(x) - w + r) / r) ** 2))); };

// ---- What is put on it -------------------------------------------------------------------------------------------------------
/** The arch's outline over an axle, `grow` m outside the opening, as [z, y] from its foot ahead round to its foot behind */
function archLine(axle, grow, n) {
  const out = [], a = ARCH.half + grow, h = ARCH.rise + grow, foot = Math.asin(Math.min(1, ((FOOT - ARCH.y) / h) ** (ARCH.n / 2)));
  for (let i = 0; i <= n; i++) { const t = foot + ((Math.PI - 2 * foot) * i) / n, c = Math.cos(t), s = Math.sin(t); out.push([axle + a * Math.sign(c) * Math.abs(c) ** (2 / ARCH.n), ARCH.y + h * s ** (2 / ARCH.n)]); }
  return out;
}
/** The flat lips round the wheel arches, the dark houses behind them */
function arches(K, n) {
  for (const axle of T3.axles) {
    const rings = [[0, -0.03], [0, 0.011], [0.042, 0.011], [0.054, -0.002]].map(([grow, up]) => archLine(axle, grow, n).map(([z, y]) => [through(WIDTH, y) + up, y, z]));
    const away = (p) => unit([0, p[1] - ARCH.y - 0.1, p[2] - axle]);
    both((s) => {
      const m = ([x, y, z]) => [s * x, y, z];
      K.as(PART.PAINT);
      for (let i = 0; i < n; i++) {
        const [a, b, c, d] = rings.map((r) => [r[i], r[i + 1]]);
        const back = (p) => { const o = away(p); return [0, -o[1], -o[2]]; }, bevel = (p) => { const o = away(p); return unit([s * 0.8, o[1], o[2]]); };
        K.quad(m(a[0]), m(a[1]), m(b[1]), m(b[0]), [back(a[0]), back(a[1]), back(a[1]), back(a[0])]);
        K.quad(m(b[0]), m(b[1]), m(c[1]), m(c[0]), [s, 0, 0]);
        K.quad(m(c[0]), m(c[1]), m(d[1]), m(d[0]), [bevel(c[0]), bevel(c[1]), bevel(c[1]), bevel(c[0])]);
      }
      K.as(PART.MATTE, 0x0b0c0d);
      const line = archLine(axle, 0, Math.min(n, 8)), foot = [axle, 0.3], X = 0.52;
      for (let i = 0; i + 1 < line.length; i++) {
        const [[z0, y0], [z1, y1]] = [line[i], line[i + 1]], q = (x, y, z) => [s * x, y, z];
        K.quad(q(0.89, y0, z0), q(0.89, y1, z1), q(X, y1, z1), q(X, y0, z0), unit([0, 0.35 - (y0 + y1) / 2, axle - (z0 + z1) / 2]));
        K.tri(q(X, y0, z0), q(X, y1, z1), q(X, foot[1], foot[0]), [s, 0, 0]);
      }
    });
  }
}
/** A bumper: the profile `section` ([out, y] from its upper edge down) carried round `plan` ([x, z, nx, nz] from the middle to
 *  its end on the flank) */
function bumper(K, end, lod) {
  const plan = (lod === 2 ? [[0, 0], [0.8, 0.036], [0.94, 0.2], [0.945, 0.3]] : [[0, 0], [0.5, 0.012], [0.8, 0.034], [0.8, 0.034], [0.885, 0.06], [0.925, 0.1], [0.943, 0.17], [0.946, 0.285]]).map(([x, back]) => [x, end * (T3.zFront - back)]);
  const section = lod === 2 ? [[-0.07, 0.56], [0, 0.55], [0, 0.4], [-0.07, 0.388]] : [[-0.085, 0.565], [-0.016, 0.561], [0, 0.545], [0, 0.415], [-0.012, 0.397], [-0.085, 0.388]];
  const normal = (i) => { const a = plan[Math.max(0, i - 1)], b = plan[Math.min(plan.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return i ? [Math.abs(b[1] - a[1]) / l, (end * (b[0] - a[0])) / l] : [0, end]; };
  K.as(PART.BUMPER);
  both((s) => {
    const at = (i, [o, y]) => { const [x, z] = plan[i], [nx, nz] = normal(i), k = i && i === plan.length - 1 && lod < 2 ? -0.018 : 0; return [s * (x + nx * (o + k)), y, z + nz * o]; };
    for (let i = 0; i + 1 < plan.length; i++) for (let j = 0; j + 1 < section.length; j++) {
      const [a, b] = [section[j], section[j + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), up = (b[0] - a[0]) / l, out = (a[1] - b[1]) / l, n = (k) => { const [nx, nz] = normal(k); return [s * nx * out, up, nz * out]; };
      K.quad(at(i, a), at(i + 1, a), at(i + 1, b), at(i, b), [n(i), n(i + 1), n(i + 1), n(i)]);
    }
  });
}
const PLATE_AT = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]];
function plate(K, part, y, z, w, h, facing) { const a = (facing * w) / 2; K.as(part).quad([-a, y - h / 2, z], [a, y - h / 2, z], [a, y + h / 2, z], [-a, y + h / 2, z], [0, 0, facing], PLATE_AT); }

/** The nose: lamps, slats, emblem, the lower grille, the indicators round the corners, the bumper with the plate */
function nose(K, P, lod) {
  const [lx, ly] = T3.headlight, seg = lod ? 12 : 20;
  // (a round lamp: the chrome ring, the domed lens; the late model's twin rectangles)
  both((s) => {
    const z = noseZ(lx, ly) + 0.01, lathe = (pts) => new THREE.LatheGeometry(pts.map(([r, d]) => new THREE.Vector2(r, d)), seg).rotateX(Math.PI / 2);
    K.as(PART.ROUND, CHROME).add(facingOut(lathe([[0.092, 0.002], [0.103, 0], [0.107, -0.03]])), s * lx, ly, z, 0, s * 0.11);
    K.as(PART.ROUND, 0xffffff).add(facingOut(lathe([[0.001, 0.022], [0.045, 0.016], [0.075, 0.006], [0.093, -0.008]])), s * lx, ly, z, 0, s * 0.11);
    for (const [x, w] of [[0.775, 0.2], [0.606, 0.112]]) K.as(PART.SQUARE, w > 0.15 ? 0xffffff : 0xfefefe).soft(w, 0.148, 0.03, 0.014, s * x, ly, noseZ(x, ly) - 0.002, 0, s * 0.12 * (x > 0.7 ? 1.6 : 1), 0, 1);
  });
  const slats = (half, y0, y1, n, out) => {
    const cols = [-1, -0.5, 0, 0.5, 1].map((k) => k * half), h = (y1 - y0) / n;
    K.as(PART.MATTE, GRILLE);
    for (let i = 0; i < n; i++) for (let j = 0; j + 1 < cols.length; j++) {
      const top = y0 + (i + 0.86) * h, foot = y0 + (i + 0.24) * h, q = (x, y, d) => [x, y, noseZ(x, y) + d], [a, b] = [cols[j], cols[j + 1]];
      K.quad(q(a, foot, out), q(b, foot, out), q(b, top, out * 0.8), q(a, top, out * 0.8), [0, 0.12, 1]);
      K.quad(q(a, top, out * 0.8), q(b, top, out * 0.8), q(b, top, 0), q(a, top, 0), [0, 1, 0.1]);
      K.quad(q(a, foot, out), q(b, foot, out), q(b, foot, 0), q(a, foot, 0), [0, -1, 0.1]);
    }
  };
  if (!lod) {
    slats(0.605, 0.862, 1.07, 8, 0.016);
    slats(0.62, 0.61, 0.738, 5, 0.018);
    // the lower grille's frame
    for (const y of [0.601, 0.747]) for (const [a, b] of [[-0.636, 0], [0, 0.636]]) K.bar([a, y, noseZ(a, y) + 0.008], [b, y, noseZ(b, y) + 0.008], 0.024, 0.02);
    both((s) => K.bar([s * 0.63, 0.601, noseZ(0.63, 0.6) + 0.008], [s * 0.63, 0.747, noseZ(0.63, 0.747) + 0.008], 0.022, 0.022));
  }
  const em = noseZ(0, 0.966) + 0.02;
  K.as(PART.METAL, CHROME).add(new THREE.TorusGeometry(0.06, 0.0075, lod ? 4 : 6, lod ? 12 : 22), 0, 0.966, em);
  K.as(PART.METAL, 0x8b9196).add(facingOut(new THREE.LatheGeometry([[0.001, 0.006], [0.03, 0.004], [0.056, -0.004]].map((q) => new THREE.Vector2(...q)), lod ? 10 : 20).rotateX(Math.PI / 2)), 0, 0.966, em);
  // (from the front's edge round onto the flank)
  lay(K, P, lod ? [1, 1.3, 1.62] : [0.985, 1.15, 1.3, 1.45, 1.6], [0.622, 0.746], { off: 0.013, part: () => PART.TURN, hex: 0xe07a18 });
  bumper(K, 1, lod);
  plate(K, PART.PLATE_F, T3.plates[0], T3.zFront + 0.006, 0.3, 0.08, 1);
  // the black spoiler under it
  K.as(PART.MATTE, BLACK);
  both((s) => K.quad([0, 0.4, 2.215], [s * 0.62, 0.4, 2.185], [s * 0.6, 0.27, 2.14], [0, 0.27, 2.15], [s * 0.05, -0.2, 1]).quad([s * 0.62, 0.4, 2.185], [s * 0.9, 0.4, 2.115], [s * 0.875, 0.27, 2.08], [s * 0.6, 0.27, 2.14], [s * 0.3, -0.2, 1]).quad([s * 0.9, 0.4, 2.115], [s * 0.89, 0.37, 1.58], [s * 0.87, 0.29, 1.58], [s * 0.875, 0.27, 2.08], [s, -0.2, 0.1]));
}
function facingOut(g) {
  const n = g.attributes.normal;
  let sum = 0;
  for (let i = 0; i < n.count; i++) sum += n.getZ(i);
  if (sum < 0) for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  return g;
}
/** The tail: the lamps, the plate in its recess, handle and lock, the wiper, the bumper, the exhaust */
function tail(K, lod) {
  const [lx, ly] = T3.taillight, z = through(TAIL, ly);
  both((s) => K.as(PART.TAIL, 0xffffff).soft(0.33, 0.128, 0.05, 0.01, s * lx, ly, z + 0.014, 0, s * -0.03, 0, 1));
  bumper(K, -1, lod);
  plate(K, PART.PLATE_R, T3.plates[1], z - 0.008, 0.5, 0.11, -1);
  K.as(PART.MATTE, BLACK).box(0.16, 0.022, 0.03, 0, 0.722, z - 0.008);
  K.as(PART.METAL, CHROME).cyl(0.021, 0.022, 'z', 0, 0.805, through(TAIL, 0.8) - 0.008, lod ? 8 : 12);
  K.as(PART.METAL, 0x9b9791).tube([[-0.36, 0.33, -1.98], [-0.52, 0.31, -2.1], [-0.55, 0.28, -2.27]], 0.024, { round: lod ? 5 : 8 });
  if (!lod) {
    K.as(PART.MATTE, 0x0b0c0d).cyl(0.021, 0.004, 'z', -0.551, 0.279, -2.272, 8);
    K.as(PART.MATTE, 0x3b3937).cyl(0.075, 0.75, 'x', 0.0, 0.32, -1.98, 10); // (the silencer across, under the engine)
  }
  // the wiper, parked across the window's foot
  const on = (x, y, d = 0.014) => [x, y, through(TAIL, y) - d];
  K.as(PART.MATTE, BLACK).cyl(0.018, 0.04, 'z', 0.1, 1.175, through(TAIL, 1.175) - 0.008, 6).bar(on(0.1, 1.175, 0.028), on(-0.16, 1.315, 0.03), 0.016, 0.012).bar(on(0.02, 1.292, 0.02), on(-0.36, 1.338, 0.02), 0.018, 0.012);
}
/** The flanks: gutter, handles, fuel cap, mirrors, mud flaps; louvres, sockets */
function flanks(K, S, lod) {
  // the gutter: a ledge of its own along the roof's edge
  const us = lod ? [2, ...S.flank.slice(-1)] : [1.6, 2, ...S.flank.slice(-1), S.ends[2] + 0.4], top = (u, d, y) => { const p = S.P(u, EDGE); return [p[0] + d, y, p[2]]; };
  both((s) => {
    const m = ([x, y, z]) => [s * x, y, z];
    for (let i = 0; i + 1 < us.length; i++) {
      const [a, b] = [us[i], us[i + 1]];
      K.as(PART.UPPER, 0xffffff).quad(m(top(a, 0.017, 1.807)), m(top(b, 0.017, 1.807)), m(top(b, 0.017, 1.822)), m(top(a, 0.017, 1.822)), [s, 0, 0]);
      K.quad(m(top(a, 0.017, 1.822)), m(top(b, 0.017, 1.822)), m(top(b, -0.003, 1.824)), m(top(a, -0.003, 1.824)), [0, 1, 0]);
      K.as(PART.MATTE, 0x0d0e10).quad(m(top(a, 0.017, 1.807)), m(top(b, 0.017, 1.807)), m(top(b, -0.004, 1.796)), m(top(a, -0.004, 1.796)), [s * 0.4, -1, 0]);
    }
  });
  // the handles: a bar on two feet in the groove, its button at one end
  const handle = (s, z0, z1) => {
    const x = through(WIDTH, 1.05), y = 1.058, zm = (z0 + z1) / 2;
    K.as(PART.MATTE, BLACK).soft(0.026, 0.026, z1 - z0, 0.008, s * (x + 0.016), y, zm, 0, 0, 0, 1).box(0.03, 0.03, 0.034, s * x, y, z0 + 0.018).box(0.03, 0.026, 0.02, s * x, y, z1 - 0.012);
  };
  handle(1, 0.735, 0.94); handle(-1, 0.735, 0.94); handle(-1, 0.355, 0.54);
  // (the fuel's cap in the B post's foot, on the right)
  K.as(PART.MATTE, 0x101113).cyl(0.062, 0.02, 'x', -0.9195, 0.672, 0.69, lod ? 10 : 18).as(PART.MATTE, 0x2a2d30).cyl(0.045, 0.012, 'x', -0.931, 0.672, 0.69, lod ? 8 : 16);
  mirrors(K, lod);
  both((s) => K.as(PART.MATTE, RUBBER).box(0.2, 0.25, 0.014, s * 0.8, 0.27, T3.axles[1] - 0.45, 0.12));
  // the wipers at the windscreen's foot, both to one side
  for (const x of [0.62, -0.1]) {
    const on = (px, y, d) => [px, y, noseZ(px, y) + d];
    K.as(PART.MATTE, BLACK).bar(on(x, 1.292, 0.02), on(x - 0.24, 1.362, 0.032), 0.016, 0.012).bar(on(x + 0.02, 1.352, 0.018), on(x - 0.5, 1.372, 0.018), 0.018, 0.012);
    if (!lod) K.cyl(0.018, 0.03, 'z', ...on(x, 1.292, 0.006), 8);
  }
  if (lod) return;
  // the louvres that feed the engine, behind the last window: dark behind slanting slats
  const at = (k, t, off) => { const y = 1.7 - 0.4 * t, z = -1.79 - 0.128 * t - (0.142 + 0.028 * t) * k; return [flankX(z, y) + off, y, z]; };
  both((s) => {
    const m = ([x, y, z]) => [s * x, y, z];
    for (let i = 0; i < 14; i++) {
      const t0 = i / 14, t1 = (i + 0.62) / 14;
      K.as(PART.MATTE, 0x2b2e31);
      for (const [k0, k1] of [[0, 0.5], [0.5, 1]]) K.quad(m(at(k0, t0, 0.001)), m(at(k1, t0, 0.001)), m(at(k1, t1, 0.007)), m(at(k0, t1, 0.007)), [s * 0.85, 0.5, 0]);
    }
  });
  // the camper's: the flap of the gas, the vent of the cooler, the water's and the socket's round caps
  const x = through(WIDTH, 0.9);
  K.as(PART.SOCKET, 0x17191b).soft(0.018, 0.17, 0.09, 0.006, x + 0.004, 0.94, -0.33, 0, 0, 0, 1).cyl(0.05, 0.02, 'x', x + 0.004, 0.94, -0.47, 16).cyl(0.05, 0.02, 'x', x + 0.004, 0.94, -0.6, 16);
  K.as(PART.SOCKET, 0x3a3e41).cyl(0.034, 0.012, 'x', x + 0.012, 0.94, -0.47, 14).cyl(0.036, 0.012, 'x', x + 0.012, 0.94, -0.6, 14);
  K.as(PART.SOCKET, 0x17191b).box(0.02, 0.07, 0.07, through(WIDTH, 1.15), 1.15, -0.2);
}
/** The tall black mirrors on their arms (js/vehicle-specs.js T3_MIRROR), the glass in the housing's back */
function mirrors(K, lod) {
  const { at: [x, y, z], size: [w, h, d], turn, arm: [from, to] } = T3_MIRROR;
  both((s) => {
    K.as(PART.MATTE, BLACK).soft(w, h, d, 0.03, s * x, y, z, 0, s * turn, 0, lod ? 1 : 2);
    const c = Math.cos(s * turn), n = Math.sin(s * turn), back = -d / 2 - 0.002, p = (u, v) => [s * x + u * c + back * n, y + v, z - u * n + back * c], u = w / 2 - 0.015, v = h / 2 - 0.015;
    K.as(PART.MIRROR, 0x7c8a94).quad(p(-u, -v), p(u, -v), p(u, v), p(-u, v), [-n, 0, -c]);
    K.as(PART.MATTE, BLACK).tube([[s * from[0], from[1], from[2]], [s * (from[0] + 0.03), from[1] + 0.005, from[2]], [s * to[0], to[1], to[2]]], 0.0135, { round: 5, along: lod ? 2 : 5 }).box(0.03, 0.05, 0.07, s * from[0], from[1], from[2]);
  });
}
/** Under it: the floor's dark, the sill's rails, the engine's tray */
function under(K, lod) {
  const [a, b] = T3.axles, W = 0.86, y = FOOT + 0.004, p = (x, z) => [x, y, z], down = [0, -1, 0];
  K.as(PART.MATTE, 0x101113);
  for (const [z0, z1] of [[2.1, a + 0.4], [a - 0.4, b + 0.4], [b - 0.4, -2.15]]) K.quad(p(-W, z0), p(W, z0), p(W, z1), p(-W, z1), down);
  for (const z of [a, b]) K.quad(p(-0.52, z + 0.4), p(0.52, z + 0.4), p(0.52, z - 0.4), p(-0.52, z - 0.4), down);
  if (lod) return;
  K.box(0.7, 0.07, 0.8, 0, 0.31, -1.62).cyl(0.045, 1.2, 'x', 0, 0.32, a, 6).cyl(0.045, 1.2, 'x', 0, 0.32, b, 6).box(0.3, 0.1, 2.2, 0, 0.3, 0.05);
}

// ---- Inside -------------------------------------------------------------------------------------------------------------------
const CLOTH = 0x6d6253, PANEL = 0x83786a, LINER = 0xc9c1ae, DASH = 0x33343a;
/** Round rings [x, y, z, half width, half depth] up from one to the next: a trunk, a head */
function body(K, rings, seg = 10, tilt = 0) {
  const at = (k) => { const i = Math.min(rings.length - 2, Math.floor(k)), t = k - i; return rings[i].map((v, c) => v + (rings[i + 1][c] - v) * t); };
  K.surface((u, v) => { const [x, y, z, w, d] = at(v), a = u * 2 * Math.PI; return [x + w * Math.cos(a), y - tilt * d * Math.sin(a), z + d * Math.sin(a)]; }, Array.from({ length: seg + 1 }, (_, i) => i / seg), rings.map((_, i) => i), { out: (p) => { const m = rings.reduce((s, r) => (Math.abs(r[1] - p[1]) < Math.abs(s[1] - p[1]) ? r : s)); return [p[0] - m[0], p[1] - rings[0][1] - (rings.at(-1)[1] - rings[0][1]) * 0.45, p[2] - m[2]]; } });
}
/** Where the driver sits, the wheel's middle and its rake */
const SEAT = [0.42, 0.86, 1.06], WHEEL = { at: [0.42, 1.205, 1.6], r: 0.2, rake: 0.9 };
/** The driver: a jacket, both hands on the wheel, looking ahead */
function driver(K) {
  const [x, y, z] = SEAT, JACKET = 0x2f4254, SKIN = 0xc98f6d, HAIR = 0x35261b, JEANS = 0x27303f;
  K.as(PART.GUY, JACKET);
  body(K, [[x, y - 0.02, z, 0.02, 0.02], [x, y, z, 0.165, 0.125], [x, y + 0.2, z - 0.02, 0.165, 0.12], [x, y + 0.36, z - 0.02, 0.2, 0.125], [x, y + 0.45, z - 0.015, 0.175, 0.095], [x, y + 0.5, z, 0.07, 0.065], [x, y + 0.505, z, 0.02, 0.02]], 12);
  const up = [Math.cos(WHEEL.rake), Math.sin(WHEEL.rake)];
  both((s) => {
    const hand = [x + s * WHEEL.r * 0.96, WHEEL.at[1] + 0.06 * up[0] + 0.012, WHEEL.at[2] + 0.06 * up[1] - 0.012];
    K.as(PART.GUY, JACKET).tube([[x + s * 0.175, y + 0.42, z - 0.01], [x + s * 0.25, y + 0.28, z + 0.08], [x + s * 0.27, y + 0.2, z + 0.24], [hand[0] + s * 0.01, hand[1] - 0.02, hand[2] - 0.1]], 0.052, { round: 7, along: 8 });
    K.as(PART.GUY, SKIN).soft(0.06, 0.055, 0.1, 0.02, ...hand, -0.5, 0, s * 0.3, 1);
    K.as(PART.GUY, JEANS).tube([[x + s * 0.09, y + 0.02, z + 0.02], [x + s * 0.12, y + 0.05, z + 0.42], [x + s * 0.11, y - 0.22, z + 0.62]], 0.072, { round: 7, along: 5 });
  });
  const h = y + 0.65, f = z + 0.03;
  K.as(PART.GUY, SKIN);
  body(K, [[x, y + 0.47, z + 0.005, 0.052, 0.055], [x, h - 0.1, f - 0.005, 0.05, 0.055], [x, h - 0.095, f + 0.02, 0.045, 0.062], [x, h - 0.04, f + 0.01, 0.066, 0.088], [x, h + 0.03, f, 0.074, 0.095], [x, h + 0.09, f - 0.005, 0.062, 0.082], [x, h + 0.12, f - 0.01, 0.02, 0.03]], 12);
  K.soft(0.026, 0.04, 0.03, 0.01, x, h - 0.01, f + 0.1);
  both((s) => K.as(PART.GUY, 0x1a1512).box(0.02, 0.009, 0.01, x + s * 0.03, h + 0.022, f + 0.083, 0, s * 0.5).box(0.028, 0.006, 0.01, x + s * 0.032, h + 0.042, f + 0.079, 0, s * 0.5));
  K.as(PART.GUY, 0x8d5142).box(0.04, 0.007, 0.01, x, h - 0.045, f + 0.093);
  K.as(PART.GUY, HAIR);
  body(K, [[x, h - 0.05, f - 0.055, 0.05, 0.045], [x, h + 0.02, f - 0.03, 0.082, 0.082], [x, h + 0.06, f - 0.018, 0.08, 0.094], [x, h + 0.105, f - 0.012, 0.062, 0.078], [x, h + 0.133, f - 0.015, 0.015, 0.02]], 12);
}
function interior(K, S) {
  const { P, ends } = S, box = (hex, w, h, l, r, ...at) => K.as(PART.INSIDE, hex).soft(w, h, l, r, ...at);
  // the inner skin with the windows' openings, ceiling, floor, the engine's cover behind
  const us = [0, 0.7, 1, 1.5, 2, ...S.flank.slice(1).filter((_, i) => i % 3 === 2), ends[2], ends[2] + 0.5, ends[3], ends[4]];
  lay(K, P, us, [0.7, 1.29], { off: -0.035, inside: true, part: () => PART.LINING, hex: PANEL });
  lay(K, P, us, [1.29, 1.55, EDGE], { off: -0.035, inside: true, part: () => PART.LINING, hex: LINER });
  const flat = (hex, y, z0, z1, w, up) => K.as(PART.INSIDE, hex).quad([-w, y, z0], [w, y, z0], [w, y, z1], [-w, y, z1], [0, up, 0]);
  flat(LINER, EDGE + 0.012, 1.63, -1.94, 0.76, -1);
  flat(0x2c2a28, 0.71, 2.1, -1.1, 0.88, 1);
  box(0x4a4641, 1.74, 0.36, 1.1, 0.03, 0, 0.8, -1.62);
  // the dash: its shelf up to the windscreen, the face, the binnacle before the driver
  box(DASH, 1.7, 0.3, 0.3, 0.03, 0, 1.12, 1.9);
  K.as(PART.INSIDE, 0x47484e).quad([-0.83, 1.272, 1.76], [0.83, 1.272, 1.76], [0.8, 1.3, 2.03], [-0.8, 1.3, 2.03], [0, 1, -0.1]);
  box(DASH, 0.5, 0.13, 0.2, 0.025, 0.42, 1.315, 1.85, -0.16);
  const [wx, wy, wz] = WHEEL.at, up = [Math.cos(WHEEL.rake), Math.sin(WHEEL.rake)];
  K.as(PART.INSIDE, 0x17181a).add(new THREE.TorusGeometry(WHEEL.r, 0.014, 6, 22), wx, wy, wz, WHEEL.rake);
  K.bar([wx - 0.19, wy, wz], [wx + 0.19, wy, wz], 0.055, 0.02).rod([wx, wy, wz], [wx, wy - 0.24 * up[1], wz + 0.24 * up[0]], 0.03, 6);
  // the seats ahead, the two benches, their headrests
  both((s) => {
    box(0x3b3833, 0.5, 0.16, 0.5, 0.02, s * 0.42, 0.74, 1.08);
    box(CLOTH, 0.5, 0.13, 0.52, 0.045, s * 0.42, 0.815, 1.1);
    box(CLOTH, 0.48, 0.6, 0.13, 0.05, s * 0.42, 1.12, 0.84, -0.13);
    box(CLOTH, 0.27, 0.16, 0.085, 0.035, s * 0.42, 1.49, 0.79, -0.1);
  });
  for (const [z, w, x] of [[-0.62, 1.28, 0.12], [-1.38, 1.56, 0]]) {
    box(CLOTH, w, 0.13, 0.5, 0.045, x, 0.95, z + 0.3).box(w - 0.1, 0.24, 0.4, x, 0.8, z + 0.28);
    box(CLOTH, w, 0.46, 0.12, 0.045, x, 1.18, z, -0.13);
    for (const k of [-0.32, 0.32]) box(CLOTH, 0.26, 0.15, 0.08, 0.03, x + k * w, 1.48, z - 0.05, -0.1);
  }
  K.as(PART.INSIDE, 0x15171a).soft(0.25, 0.07, 0.02, 0.012, 0, 1.7, 1.66, 0, 0, 0, 1).rod([0, 1.72, 1.66], [0, 1.79, 1.67], 0.007, 4);
  // the camper's: curtains drawn back beside the windows and behind, the cupboards along the left
  const drape = ([ax, az], [bx, bz], n = 6) => { // (hanging along the leaning windows)
    const l = Math.hypot(bx - ax, bz - az), nx = (bz - az) / l, nz = (ax - bx) / l;
    const at = (i, y) => { const k = (i / n) * (1 - 0.4 * smooth(1.77, 1.45, y) + 0.2 * smooth(1.45, 1.27, y)), f = (i % 2) * 0.03; return [(ax + (bx - ax) * k) * (ax === bx ? through(WIDTH, y) - 0.05 : 1) + nx * f, y, az + (bz - az) * k + nz * f + (ax === bx ? 0 : through(TAIL, y))]; };
    for (let i = 0; i < n; i++) for (const [y0, y1] of [[1.27, 1.45], [1.45, 1.8]]) for (const f of [1, -1]) {
      const t = (i % 2 ? 1 : -1) * 0.7;
      K.as(PART.CURTAIN, 0xd3c29b).quad(at(i, y0), at(i + 1, y0), at(i + 1, y1), at(i, y1), unit([f * nx + (f * t * (bx - ax)) / l, 0, f * nz + (f * t * (bz - az)) / l]));
    }
  };
  both((s) => {
    for (const [a, b] of [[0.52, 0.3], [-0.54, -0.32], [-0.74, -0.96], [-1.7, -1.46]]) drape([s, a], [s, b]);
    drape([s * 0.69, 0.09], [s * 0.44, 0.085]);
  });
  K.as(PART.CURTAIN, 0xb79a6c).box(0.36, 0.42, 1.0, 0.63, 0.98, -0.02).as(PART.CURTAIN, 0x8f7750).box(0.36, 0.02, 1.0, 0.63, 1.2, -0.02).box(0.3, 0.28, 0.34, 0.56, 1.5, -1.6);
  driver(K);
}

// ---- On the roof ------------------------------------------------------------------------------------------------------------------
/** The pop-up roof, closed: a pale shell over the gutters, higher behind, its tray for luggage ahead of a dark joint */
function popTop(K, lod) {
  const base = 1.838, top = (z) => 0.165 + 0.02 * smooth(1.0, -0.8, z), half = (z) => 0.745 - 0.03 * smooth(1.0, 1.5, z);
  const shell = (z0, z1, part) => {
    const zm = (z0 + z1) / 2, l = (z1 - z0) / 2, n = lod === 2 ? [0, 0.5, 1] : lod ? [0, 0.3, 0.5, 0.7, 1] : [0, 0.22, 0.34, 0.44, 0.5, 0.56, 0.66, 0.78, 1];
    const S = (u, v) => {
      // (round a quarter of the plan, a rectangle with its corners off; up the leaning wall, over its edge, in to the middle)
      const a = (u * Math.PI) / 2, e = 0.24, c = Math.cos(a) ** e, s = Math.sin(a) ** e, inn = v <= 1 ? 0.055 * v : v <= 2 ? 0.055 + 0.06 * (v - 1) : 0.115, k = v <= 2 ? 1 : 3 - v; // (across: straight in to the middle line)
      const z = (l - inn * 1.1) * s, x = (half(zm + z) - inn) * c * k, h = top(zm);
      return [x, base + (v <= 1 ? h * 0.8 * v : v <= 2 ? h * (0.8 + 0.2 * (1 - (2 - v) ** 2)) : h + 0.028 * (1 - k * k)), z];
    };
    for (const f of [1, -1]) K.as(part).surface((u, v) => { const p = S(u, v); return [p[0], p[1], zm + f * p[2]]; }, n, lod === 2 ? [0, 1, 3] : [0, 1, 1.5, 2, 3], { both: true, out: (p) => [p[0], (p[1] - base) * 3, p[2] - zm] });
  };
  shell(-1.93, 0.86, PART.POPTOP);
  shell(0.89, 1.56, PART.POPTOP);
}
/** Two bars across the roof on feet in the gutters, three pairs of skis on them */
function rack(K, lod) {
  for (const z of [0.95, -0.95]) {
    K.as(PART.RACK, 0x24272a).box(1.5, 0.028, 0.04, 0, 1.985, z);
    both((s) => K.box(0.035, 0.17, 0.06, s * 0.755, 1.9, z));
  }
  [[-0.42, 0xc8281e], [-0.05, 0xe8e6df], [0.34, 0x1f6fb5]].forEach(([x, hex], i) => {
    for (const k of [-0.055, 0.055]) {
      const at = x + k, l = 0.86 + 0.05 * i;
      K.as(PART.SKIS, hex).box(0.078, 0.02, 2 * l - 0.16, at, 2.012, -0.05 - 0.02 * i).bar([at, 2.012, l - 0.16], [at, 2.075, l + 0.05], 0.074, 0.016);
      if (!lod) K.as(PART.SKIS, 0x202226).box(0.06, 0.05, 0.3, at, 2.045, -0.12);
    }
  });
}

// ---- The wheels -------------------------------------------------------------------------------------------------------------------
/** A wheel about its own axle, facing `side`: the tyre, the steel rim with its ring of holes (painted), the hub cap */
function buildWheel(side, lod) {
  const K = new Hull(), R = T3.wheelRadius, T = [PART.TYRE, 0x191b1d], M = [PART.RIM, 0xb9bdbf], C = [PART.CAP, CHROME], D = [PART.MATTE, 0x0b0c0d], seg = lod ? 16 : 26;
  const rings = lod
    ? [[-0.09, 0.2, D], [-0.092, R - 0.03, T], [-0.07, R, T], [0.07, R, T], [0.092, R - 0.03, T], [0.088, 0.205, M], [0.05, 0.175, M], [0.06, 0.122, C], [0.1, 0.09, C], [0.112, 0]]
    : [[-0.088, 0.19, D], [-0.096, 0.25, T], [-0.09, R - 0.022, T], [-0.066, R, T], [0.066, R, T], [0.09, R - 0.022, T], [0.097, 0.258, T], [0.09, 0.208, M], [0.086, 0.196, M], [0.05, 0.186, M], [0.042, 0.176, M], [0.06, 0.15, M], [0.064, 0.13, C], [0.082, 0.124, C], [0.1, 0.1, C], [0.112, 0.055, C], [0.115, 0]];
  K.turned(rings.map(([d, r]) => [d, r]), rings.map((r) => r[2]), side, 0, 0, 0, seg);
  K.as(...D).add(new THREE.CircleGeometry(0.2, lod ? 10 : 16), -side * 0.07, 0, 0, 0, (-side * Math.PI) / 2);
  return K.geometry();
}

// ---- The panes ----------------------------------------------------------------------------------------------------------------------
/** The glass of all the windows, a little behind the skin (the paint's openings show it; js/vw-t3.js createGlassMaterial) */
function buildPanes() {
  const K = new Hull(), { P, ends } = skinOf([0.62, -0.64]), L = ends[2];
  lay(K, P, [0, 0.4, 0.75, 1, 1.25], [1.29, 1.45, 1.62, 1.79], { off: -0.008 });
  lay(K, P, [2, 3], [1.29, 1.77], { off: -0.008 });
  lay(K, P, [3, 4], [1.29, 1.77], { off: -0.008 });
  lay(K, P, [4, L], [1.27, 1.77], { off: -0.008 });
  lay(K, P, [L + 0.7, L + 1, L + 1.5, L + 2], [1.23, 1.5, 1.78], { off: -0.008 });
  return K.geometry();
}

const made = new Map();
const once = (key, make) => { if (!made.has(key)) made.set(key, make()); return made.get(key); };
/** The van's body without its wheels, `lod` 0 near, 1 near on the phones (its panes painted, nothing inside) */
export const t3Body = (lod) => once(`body${lod}`, () => {
  const K = new Hull(), S = skin(K, lod, !lod);
  arches(K, lod ? 8 : 14);
  nose(K, S.P, lod);
  tail(K, lod);
  flanks(K, S, lod);
  under(K, lod);
  popTop(K, lod);
  rack(K, lod);
  if (!lod) interior(K, S);
  return K.geometry();
});
/** The van far away: a few columns, its details painted, blocks for the wheels */
export const t3Far = () => once('far', () => {
  const K = new Hull();
  skin(K, 2, false);
  bumper(K, 1, 2); bumper(K, -1, 2);
  under(K, 2);
  popTop(K, 2);
  plate(K, PART.PLATE_F, T3.plates[0], T3.zFront + 0.02, 0.3, 0.08, 1);
  plate(K, PART.PLATE_R, T3.plates[1], through(TAIL, T3.plates[1]) - 0.02, 0.5, 0.11, -1);
  const R = T3.wheelRadius, { at: [x, y, z], size: [w, h, d] } = T3_MIRROR;
  both((s) => {
    for (const a of T3.axles) K.as(PART.FARWHEEL).cyl(R, 0.2, 'x', s * (T3.wheelX + 0.01), R, a, 8);
    K.as(PART.MATTE, BLACK).box(w, h, d, s * x, y, z);
  });
  return K.geometry();
});
export const t3Wheel = (side, lod) => once(`wheel${side}${lod}`, () => buildWheel(side, lod));
export const t3Panes = () => once('panes', buildPanes);
