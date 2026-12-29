import { finishedPicture } from './gpu-memory.js';
import * as THREE from 'three/webgpu';
import { KIND, Kit, STEEL, paint } from './lift-parts.js';
import { QUALITY } from './quality.js';
import { POSES, bakeFigure } from './mission-people.js';
import { bodies, coarse, intoKit, twice } from './character/baked.js';

// js/funicular-cars.js
// The funiculars' cars after photographs (bergbahnen.org, Garaventa / Gangloff, 2010 to 2023):
//  - the Parsennbahn's, eight-sided red bodies with a leaning windscreen in a black frame, the blue, white and yellow
//    DAVOS under it, tall glazed doors and windows between red posts, PARSENN and the train's number up the ends' flanks.
//    The lower section runs trains of two of them, a driving end each and a bellows between; the upper section one long car,
//    its flanks white and pale blue with a drawn winter's day (no advertisements);
//  - the Schatzalpbahn's, blue over yellow: big panes all round, the jagged crest between the colours, SCHATZALP and the
//    disc on the flanks and the ends, the ski box before the ends, «Zauberberg» over the windows.
// Built level: z along the car, +z uphill, the origin on the track's line under its middle. js/bergbahnen.js shears each
// car to the grade under it, so that sills and roofs lie along the track and the ends stand plumb; the steps of the floors
// inside are built against `grade`, level once the car stands on it. carKit(id, near): the far shape ≤ 300 triangles.

const FINE = !QUALITY.mobile;
const W = 2048, H = 1024, SANS = '"Helvetica Neue", Arial, sans-serif', NARROW = '"DIN Condensed", "Arial Narrow", Arial, sans-serif';
const CELLS = {
  crest: [0, 0, 2048, 250], front: [0, 256, 512, 256], name: [512, 256, 512, 72], mark: [1024, 392, 512, 100], davos: [1024, 256, 512, 128],
  upright: [1536, 256, 64, 256], count: [1664, 256, 96, 112], winter: [0, 520, 2048, 230]
};
export const cell = (id) => { const [x, y, w, h] = CELLS[id]; return [(x + 1.5) / W, 1 - (y + h - 1.5) / H, (x + w - 1.5) / W, 1 - (y + 1.5) / H]; };

const red = paint(0xcf1c20, 0.28, 0.1), redDeep = paint(0x8f1418, 0.5, 0.05), black = paint(0x101214, 0.3, 0.15), dark = paint(0x24272a, 0.75, 0.15), chassis = paint(0x1b1d1f, 0.8, 0.2);
const blue = paint(0x1f58b4, 0.3, 0.08), yellow = paint(0xf4d010, 0.35, 0.05), alu = paint(0xc3c8cb, 0.4, 0.5), roofGrey = paint(0xcdd1d3, 0.55, 0.15), white = paint(0xe8ebec, 0.35, 0.05);
// (the flanks' panes glow at night, the car's lamps behind them: KIND.PANES drawn at one point of a pane, LIT)
const glass = paint(0x1c2830, 0.08, 0.25, KIND.PANES, 0.5), LIT = [[0.5, 0.5], [0.5, 0.5], [0.5, 0.5], [0.5, 0.5]], tinted = paint(0x141c22, 0.06, 0.3, KIND.PLAIN, 0.58), lamp = paint(0xfff3d8, 0.3, 0, KIND.NIGHT), headlamp = paint(0xfff6e2, 0.2, 0, KIND.LAMP);
const floorGrey = paint(0x6a6f73, 0.8, 0.05, KIND.LIT), riser = paint(0x45494c, 0.8, 0.05, KIND.LIT), seat = paint(0x2b5aa8, 0.7, 0, KIND.LIT), clear = { ...black, o: 0 };
const cloth = (r) => ({ ...paint(0xff0000, 0.8, 0, KIND.CLOTH), rgb: [r, 0, 0] }), skin = paint(0xc98f6d, 0.7);

/** Quads on both flanks: at x = ±half from z0 to z1, y0 to y1 */
function flank(k, half, z0, z1, y0, y1, m, out = 0) {
  k.face([[half + out, y0, z1], [half + out, y0, z0], [half + out, y1, z0], [half + out, y1, z1]], m, LIT);
  k.face([[-half - out, y0, z0], [-half - out, y0, z1], [-half - out, y1, z1], [-half - out, y1, z0]], m, LIT);
}
/** Lettering on both flanks, readable from outside on each */
function flankSign(k, half, z0, z1, y0, y1, id, m, lift = 0.02) {
  k.sign([[half, y0, z1], [half, y0, z0], [half, y1, z0], [half, y1, z1]], cell(id), m, { lift });
  k.sign([[-half, y0, z0], [-half, y0, z1], [-half, y1, z1], [-half, y1, z0]], cell(id), m, { lift });
}
let standing = null; // (a man and a woman in caps, a woman without one)
/** Someone standing in the car: a low shape, dressed by the instance's number and `n` */
function passenger(k, x, y, z, n) {
  const j = cloth(0.2 + ((n * 0.37) % 0.75)), t = cloth(0.1 + ((n * 0.61) % 0.6)), s = FINE ? 5 : 4;
  if (bodies()) {
    standing ??= [['greenJacket', false], ['greenJacket', true], ['own', true]].map(([o, woman]) => coarse(bakeFigure(o, { ...POSES.stand, hands: [[0.24, 0.9, 0.1], [-0.2, 1.12, 0.22]] }, { low: true, far: true, woman }), FINE ? 0.08 : 0.12));
    intoKit(k, standing[n % 3], [j, t, j, skin, dark, dark, dark], [x, y, z]);
    return;
  }
  k.tube([[x, y, z], [x, y + 0.82, z]], [0.12, 0.17], t, { sides: s }); k.tube([[x, y + 0.8, z], [x, y + 1.42, z]], [0.2, 0.17], j, { sides: s, caps: true });
  k.tube([[x, y + 1.42, z], [x, y + 1.72, z]], [0.09, 0.1], skin, { sides: s }); k.tube([[x, y + 1.62, z], [x, y + 1.78, z]], [0.115, 0.07], t, { sides: s, caps: true });
}
/** The stepped floor, its risers and the passengers; level once sheared by `grade` */
function inside(k, half, z0, z1, n, y, grade, { people = 1, first = 0, seats = seat } = {}) {
  const l = (z1 - z0) / n;
  for (let i = 0; i < n; i++) {
    const a = z0 + l * i, b = a + l, tread = (z) => y - grade * (z - (a + b) / 2);
    k.face([[-half, tread(b), b], [half, tread(b), b], [half, tread(a), a], [-half, tread(a), a]], floorGrey);
    if (i) k.face([[-half, y - grade * l / 2, a], [half, y - grade * l / 2, a], [half, y + grade * l / 2, a], [-half, y + grade * l / 2, a]].map((p, q, P) => (grade > 0 ? P[3 - q] : p)), riser);
    if (seats && i % 2) k.box(half * 1.5, 0.42, 0.34, 0, y + 0.28 - grade * (b - 0.25 - (a + b) / 2), b - 0.25, seats);
    if (!(i % 2)) for (const e of [-1, 1]) k.bar([e * half * 0.45, tread(a + 0.3), a + 0.3], [e * half * 0.45, y + 2.1 - grade * (a + 0.3 - (a + b) / 2), a + 0.3], 0.035, 0.035, alu);
    for (let p = 0; p < people; p++) { const q = first + i * 3 + p, u = ((q * 0.618) % 1) * 1.3 - 0.65, z = a + l * (0.3 + 0.35 * p); if ((q * 7) % 5) passenger(k, u * half, tread(z), z, q); }
  }
}

// --- The Parsennbahn ----------------------------------------------------------------------------------------------------------------
// Half the cross-section from the sill up: [x short of the half width, y]
const HULL = [[0.24, 0.62], [0.0, 1.02], [0.0, 2.72], [0.4, 3.24], [0.44, 3.34]];
const LEAN = [-0.42, 0, -0.2, -0.42, -0.6]; // how far each of them stands back at a driving end
function parsenn(near, { length: L, width, cabs, winter = false, grade = 0.33 }) {
  const k = new Kit(), X = width / 2, c = near ? 0 : 0.02, pts = HULL.map(([d, y]) => [X - d - c, y]);
  const cabin = 0.95, z0 = -L / 2 + (cabs[0] ? cabin : 0.05), z1 = L / 2 - (cabs[1] ? cabin : 0.05), side = winter ? white : red;
  // The skins that run the car's length: the sill's bevel, the roof's bevels, the roof
  const run = (a, b, m) => { k.face([[a[0], a[1], z1], [a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1]], m); k.face([[-a[0], a[1], z0], [-a[0], a[1], z1], [-b[0], b[1], z1], [-b[0], b[1], z0]], m); };
  run(pts[0], pts[1], side); run(pts[2], pts[3], red); run(pts[3], pts[4], red);
  k.face([[-pts[4][0], pts[4][1], z1], [pts[4][0], pts[4][1], z1], [pts[4][0], pts[4][1], z0], [-pts[4][0], pts[4][1], z0]], red);
  k.box(width - 0.55, 0.34, L - 1.1, 0, 0.47, 0, chassis);
  for (const e of [-1, 1]) k.box(1.7, 0.3, 2.2, 0, 0.3, e * (L / 2 - 2.4), chassis);
  // A driving end: the skins closing in, the windscreen in its frame, the panel with DAVOS, the chin
  for (const [on, e] of [[cabs[0], -1], [cabs[1], 1]]) {
    const zb = e < 0 ? z0 : z1, zf = e * L / 2;
    if (!on) {
      const F = [...pts.map(([x, y]) => [x, y, zb]), ...[...pts].reverse().map(([x, y]) => [-x, y, zb])];
      k.face(e > 0 ? F : F.reverse(), redDeep);
      if (near) { k.box(1.7, 2.35, 0.34, 0, 1.95, zb + e * 0.14, STEEL.dark); for (let i = 0; i < 3; i++) k.box(1.78, 2.42, 0.05, 0, 1.95, zb + e * (0.05 + i * 0.1), STEEL.rubber); }
      continue;
    }
    const S = 0.93, B = pts.map(([x, y]) => [x, y, zb]), G = pts.map(([x, y], i) => [x * S, y, zf + e * LEAN[i]]), O = (P, m) => k.face(e > 0 ? P : [...P].reverse(), m);
    for (let i = 0; i < 4; i++) {
      const m = i === 1 && winter ? white : i === 0 ? red : red;
      O([B[i], G[i], G[i + 1], B[i + 1]].map(([x, y, z]) => [x, y, z]).reverse(), m); O([B[i], G[i], G[i + 1], B[i + 1]].map(([x, y, z]) => [-x, y, z]), m);
    }
    O([[-B[4][0], B[4][1], zb], [B[4][0], B[4][1], zb], [G[4][0], G[4][1], G[4][2]], [-G[4][0], G[4][1], G[4][2]]].reverse(), red);
    const across = (i, j, m) => O([[-G[i][0], G[i][1], G[i][2]], [G[i][0], G[i][1], G[i][2]], [G[j][0], G[j][1], G[j][2]], [-G[j][0], G[j][1], G[j][2]]], m);
    across(0, 1, red); across(3, 4, red);
    // (the leaning face from the belt to the brow: at height y it stands back as the corners do)
    const face = (x, y, o = 0) => { const t = y < HULL[2][1] ? (y - HULL[1][1]) / (HULL[2][1] - HULL[1][1]) : 1 + (y - HULL[2][1]) / (HULL[3][1] - HULL[2][1]), i = t < 1 ? 1 : 2, q = t < 1 ? t : t - 1; return [x, y, G[i][2] + (G[i + 1][2] - G[i][2]) * q + e * o]; };
    const wide = (y) => { const t = Math.max(0, (y - HULL[2][1]) / (HULL[3][1] - HULL[2][1])); return (G[2][0] + (G[3][0] - G[2][0]) * t); };
    const edge = 0.1, y0 = 1.12, yb = 1.56, yt = 3.12, ym = HULL[2][1];
    const ring = (d) => [[-wide(1.2) + d + 0.14, y0 + d], [wide(1.2) - d - 0.14, y0 + d], [wide(1.2) - d, y0 + d + 0.16], [wide(ym) - d, ym - d * 0.3], [wide(yt) - d, yt - d], [-wide(yt) + d, yt - d], [-wide(ym) + d, ym - d * 0.3], [-wide(1.2) + d, y0 + d + 0.16]];
    // red round the frame, the black frame, the glass, the dark panel
    const corner = [[-G[1][0], G[1][1]], [G[1][0], G[1][1]], [G[1][0], G[1][1] + 0.02], [G[2][0], G[2][1]], [G[3][0], G[3][1]], [-G[3][0], G[3][1]], [-G[2][0], G[2][1]], [-G[1][0], G[1][1] + 0.02]], R0 = ring(0), R1 = ring(edge);
    for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; O([face(...corner[i]), face(...corner[j]), face(...R0[j]), face(...R0[i])], red); O([face(...R0[i], 0.005), face(...R0[j], 0.005), face(...R1[j], 0.005), face(...R1[i], 0.005)], black); }
    O([face(...R1[7]), face(...R1[0]), face(...R1[1]), face(...R1[2]), face(wide(1.2) - edge, yb), face(-wide(1.2) + edge, yb)], paint(0x1f2930, 0.35, 0.1));
    if (!near) { O([face(-wide(1.2) + edge, yb), face(wide(1.2) - edge, yb), face(...R1[3]), face(...R1[4]), face(...R1[5]), face(...R1[6])], { ...tinted, o: 1 }); continue; }
    const s = e > 0 ? 1 : -1;
    k.sign([face(-s * 0.98, y0 + 0.13, 0.01), face(s * 0.98, y0 + 0.13, 0.01), face(s * 0.98, yb - 0.02, 0.01), face(-s * 0.98, yb - 0.02, 0.01)], cell('davos'), paint(0x1f2930, 0.35, 0.1), { lift: 0.012 });
    k.bar(face(-0.55 * s, yb + 0.08, 0.03), face(0.35 * s, yb + 0.3, 0.03), 0.03, 0.03, black); // the wiper
    for (const x of [-1, 1]) { k.wheel([x * (wide(ym) - 0.32), ym + 0.05, zf + e * -0.32], 0.04, 0.085, headlamp, { seg: 9, along: 'z' }); k.box(0.24, 0.12, 0.05, x * 0.78, 0.86, zf - e * 0.13, headlamp, { rx: -e * 0.45 }); }
    k.box(1.5, 0.3, 0.3, 0, 0.42, zf - e * 0.55, chassis); k.box(0.22, 0.18, 0.4, 0, 0.42, zf - e * 0.32, STEEL.dark);
    // the driver's desk behind the glass
    k.box(width * 0.72, 0.12, 0.5, 0, 1.5, zf - e * 0.72, redDeep, { rx: e * 0.12 }); k.box(0.42, 0.3, 0.05, -0.5 * s, 1.72, zf - e * 0.75, dark, { rx: e * 0.3 }); k.box(0.3, 0.24, 0.05, 0.1 * s, 1.7, zf - e * 0.75, dark, { rx: e * 0.3 });
    // PARSENN and the number up the flank
    const half = X * (1 + S) / 2 + 0.008, zc = (zb + zf) / 2 - e * 0.12;
    flankSign(k, half, zc - 0.17, zc + 0.17, 1.15, 2.4, 'upright', winter ? white : red, 0.03);
    for (const x of [1, -1]) { const h = x * (half + 0.03), a = zc + x * 0.13, b = zc - x * 0.13; const [u0, v0, u1, v1] = cell('count'); k.face([[h, 2.42, a], [h, 2.42, b], [h, 2.76, b], [h, 2.76, a]], { ...(winter ? white : red), k: KIND.COUNT }, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]); }
  }
  // The flanks: a pair of tall door leaves and a window a compartment, red posts between them
  const usable = z1 - z0, n = Math.max(2, Math.round(usable / 2.55)), seg = usable / n, yS = HULL[1][1], yT = HULL[2][1], panes = [];
  if (!near) {
    flank(k, X - c, z0, z1, yS, 1.6, side); flank(k, X - c, z0, z1, 1.6, 2.6, { ...tinted, o: 1 }); flank(k, X - c, z0, z1, 2.6, yT, red);
    return k;
  }
  flank(k, X, z0, z1, yS, 1.1, side); flank(k, X, z0, z1, 2.62, yT, red);
  for (let i = 0; i < n; i++) {
    const a = z0 + seg * i, d0 = a + 0.1, d1 = d0 + 1.24, w0 = d1 + 0.12, w1 = a + seg - 0.02;
    flank(k, X, a, d0, 1.1, 2.62, side); flank(k, X, d1, w0, 1.1, 2.62, side); flank(k, X, w1, a + seg, 1.1, 2.62, side); flank(k, X, w0, w1, 1.1, 1.62, side);
    for (const e of [-1, 1]) {
      const x = e * (X + 0.004), B = (p, q, w, h, m = black) => k.bar([x, ...p], [x, ...q], w, h, m);
      for (const z of [d0, (d0 + d1) / 2, d1]) B([1.08, z], [2.64, z], 0.03, z === d0 || z === d1 ? 0.07 : 0.09);
      for (const y of [1.1, 2.62]) B([y, d0], [y, d1], 0.03, 0.06);
      for (const z of [w0, w1]) B([1.6, z], [2.64, z], 0.03, 0.06);
      for (const y of [1.62, 2.3, 2.62]) B([y, w0], [y, w1], 0.03, y === 2.3 ? 0.035 : 0.06);
    }
    panes.push([d0, d1, 1.1, 2.62], [w0, w1, 1.62, 2.62]);
  }
  if (winter) flankSign(k, X, z0 + 0.02, z1 - 0.02, 0.98, 1.98, 'winter', { ...white, o: 0 }, 0.045);
  else flankSign(k, X, z0 + seg * Math.floor(n / 2) - seg + 1.5, z0 + seg * Math.floor(n / 2) - 0.1, 1.2, 1.42, 'mark', red, 0.012);
  k.box(width + 0.03, 0.07, usable, 0, 0.66, 0, alu, { skip: 'fk' });
  // Inside: the stepped floor, benches, poles, people, the lamps along the ceiling
  inside(k, X - 0.26, z0 + 0.05, z1 - 0.05, n * 2, 1.02, grade, { first: cabs[0] ? 0 : 5 });
  k.box(width - 1.1, 0.04, usable - 0.4, 0, 3.2, 0, { ...roofGrey, k: KIND.LIT }); k.box(0.24, 0.05, usable - 1.2, 0, 3.16, 0, lamp);
  // On the roof: the radio's box, the hatches
  k.box(0.6, 0.14, 0.8, 0.3, HULL[4][1] + 0.06, z1 - 1.4, dark); k.wheel([-0.35, HULL[4][1] + 0.1, z1 - 0.9], 0.08, 0.12, dark, { seg: 8 });
  for (const [a, b, y0, y1] of panes) flank(k, X - 0.015, a, b, y0, y1, glass);
  for (const [on, e] of [[cabs[0], -1], [cabs[1], 1]]) if (on) k.face(screen(X, L, e), tinted);
  return k;
}
// The windscreen's glass
function screen(X, L, e) {
  const S = 0.93, G = HULL.map(([d, y], i) => [(X - d) * S, y, e * L / 2 + e * LEAN[i]]), d = 0.1, z = (y) => { const [a, b] = y < HULL[2][1] ? [1, 2] : [2, 3], t = (y - HULL[a][1]) / (HULL[b][1] - HULL[a][1]); return G[a][2] + (G[b][2] - G[a][2]) * t - e * 0.01; };
  const w = (y) => (y < HULL[2][1] ? G[2][0] : G[2][0] + ((G[3][0] - G[2][0]) * (y - HULL[2][1])) / (HULL[3][1] - HULL[2][1])) - d, P = [[-w(1.6), 1.56], [w(1.6), 1.56], [w(2.69), 2.69], [w(3.02), 3.02], [-w(3.02), 3.02], [-w(2.69), 2.69]].map(([x, y]) => [x, y, z(y)]);
  return e > 0 ? P : P.reverse();
}

// --- The Schatzalpbahn ----------------------------------------------------------------------------------------------------------------
function schatzalp(near, { length: L, grade = 0.45 }) {
  const k = new Kit(), X = 1.2, c = near ? 0 : 0.02, z = L / 2 - 0.12, r = 0.16, yb = 0.42, yw = 1.62, yt = 2.98, top = 3.36, half = X - c;
  // The body's ring at a height: rounded corners in two facets; the bands from the floor to the roof
  const ring = (y, d = 0) => { const x = half - d, q = z - d; return [[-x + r, y, q], [x - r, y, q], [x, y, q - r], [x, y, -q + r], [x - r, y, -q], [-x + r, y, -q], [-x, y, -q + r], [-x, y, q - r]]; };
  const skinBand = (a, b, m, skip = () => false) => { for (let j = 0; j < 8; j++) if (!skip(j)) k.face([a[j], a[(j + 1) % 8], b[(j + 1) % 8], b[j]], m); };
  skinBand(ring(yb, 0.1), ring(0.6), yellow); skinBand(ring(0.6), ring(yw), yellow);
  skinBand(ring(yt), ring(top - 0.08), blue); skinBand(ring(top - 0.08), ring(top, 0.14), blue);
  k.face(ring(top, 0.14), near ? paint(0x2a63b8, 0.45, 0.1) : blue);
  k.box(2.0, 0.34, L - 0.5, 0, 0.28, 0, chassis); for (const e of [-1, 1]) k.box(1.6, 0.3, 1.5, 0, 0.18, e * (L / 2 - 1.7), chassis);
  if (!near) {
    skinBand(ring(yw), ring(yt), { ...tinted, o: 1 });
    flank(k, half, -z + r, z - r, 1.42, yw + 0.06, blue, 0.01);
    for (const e of [-1, 1]) k.box(1.9, 0.5, 0.4, 0, 0.72, e * (L / 2 + 0.05), yellow);
    k.box(1.5, 0.24, 1.9, 0, top + 0.1, z - 1.3, roofGrey);
    return k;
  }
  // The flanks' crest, the frieze with the name; the ends' panel with its own crest
  flankSign(k, half, -z + r, z - r, 0.6, yw + 0.02, 'crest', yellow, 0.014);
  flankSign(k, half, -1.5, 1.5, 3.0, 3.26, 'name', blue, 0.014);
  for (const e of [-1, 1]) {
    const q = e * (L / 2 - 0.12), P = (x, y, o) => [e * x, y, q + e * o];
    k.face([P(-half + r, yw, 0.004), P(half - r, yw, 0.004), P(half - r, yw + 0.2, 0.004), P(-half + r, yw + 0.2, 0.004)], blue);
    k.sign([P(-half + r, 0.62, 0), P(half - r, 0.62, 0), P(half - r, yw + 0.2, 0), P(-half + r, yw + 0.2, 0)], cell('front'), blue, { lift: 0.014 });
    // the ski box: its yellow front with the aluminium edge, the bar under it, the buffers
    k.box(2.02, 0.5, 0.42, 0, 0.86, q + e * 0.2, yellow); k.box(2.06, 0.05, 0.46, 0, 0.6, q + e * 0.2, alu); k.box(1.9, 0.16, 0.3, 0, 0.47, q + e * 0.12, dark); k.box(2.0, 0.2, 0.36, 0, 0.32, q + e * 0.12, yellow);
    k.sign([P(-0.86, 0.68, 0.41), P(0.86, 0.68, 0.41), P(0.86, 1.06, 0.41), P(-0.86, 1.06, 0.41)], boxName(), yellow, { lift: 0.01 });
    for (const x of [-0.7, 0.7]) k.wheel([x, 0.42, q + e * 0.36], 0.07, 0.075, alu, { seg: 9, along: 'z' });
    // the windscreen's black frame, the wiper, the lamps, the number in its corner
    const F = [[-half + r + 0.02, yw + 0.2], [half - r - 0.02, yw + 0.2], [half - r - 0.02, yt - 0.02], [-half + r + 0.02, yt - 0.02]];
    for (let i = 0; i < 4; i++) k.bar(P(...F[i], 0.01), P(...F[(i + 1) % 4], 0.01), 0.09, 0.09, black);
    k.bar(P(-0.4, yw + 0.3, 0.05), P(0.5, yw + 0.36, 0.05), 0.03, 0.03, black);
    for (const x of [-0.72, 0.72]) k.box(0.26, 0.1, 0.05, e * x, 3.14, q + e * 0.02, headlamp);
    const [u0, v0, u1, v1] = cell('count'), nx = -0.8; k.face([P(nx - 0.09, 2.62, 0.03), P(nx + 0.09, 2.62, 0.03), P(nx + 0.09, 2.86, 0.03), P(nx - 0.09, 2.86, 0.03)], { ...clear, k: KIND.COUNT }, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
    k.box(1.6, 0.1, 0.4, 0, 1.72, q - e * 0.4, dark); k.box(0.62, 0.34, 0.05, 0.1, 1.98, q - e * 0.22, paint(0x4f8fd0, 0.4));
  }
  // The posts between the panes: five panes a flank, a narrow one at each end
  const n = 6, step = (2 * z - 2 * r) / n;
  for (const e of [-1, 1]) {
    for (let i = 0; i <= n; i++) k.bar([e * (half - 0.03), yw, -z + r + i * step], [e * (half - 0.03), yt, -z + r + i * step], 0.07, i % 2 ? 0.07 : 0.12, blue);
    for (let i = 0; i < n; i++) k.bar([e * (half - 0.02), 2.52, -z + r + i * step], [e * (half - 0.02), 2.52, -z + r + (i + 1) * step], 0.04, 0.03, black);
    for (const y of [yw, yt]) k.bar([e * (half - 0.03), y, -z + r], [e * (half - 0.03), y, z - r], 0.07, 0.07, blue);
    for (const s of [-1, 1]) k.bar([e * (half - 0.07), yw, s * (z - 0.07)], [e * (half - 0.07), yt, s * (z - 0.07)], 0.14, 0.14, blue);
  }
  inside(k, half - 0.14, -z + 0.1, z - 0.1, 9, 0.98, grade, { seats: paint(0x9a6b3a, 0.7, 0, KIND.LIT) });
  k.box(1.7, 0.04, L - 1, 0, top - 0.14, 0, { ...roofGrey, k: KIND.LIT }); k.box(0.2, 0.05, L - 1.8, 0, top - 0.18, 0, lamp);
  // On the roof: the grey box at the upper end, the aerial's bow
  k.box(1.5, 0.24, 1.9, 0, top + 0.1, z - 1.3, roofGrey); k.bar([-0.5, top, -z + 1], [-0.5, top + 0.35, -z + 1], 0.04, 0.04, dark); k.bar([-0.5, top + 0.35, -z + 1], [0.5, top + 0.35, -z + 1], 0.03, 0.03, dark);
  const A = ring(yw, 0.05), B = ring(yt, 0.05);
  for (let j = 0; j < 8; j++) k.face([A[j], A[(j + 1) % 8], B[(j + 1) % 8], B[j]], j % 4 === 0 ? tinted : glass, LIT);
  return k;
}
// (the name out of the ends' picture: its lower half)
const boxName = () => { const [u0, v0, u1, v1] = cell('front'); return [u0 + (u1 - u0) * 0.04, v0 + (v1 - v0) * 0.03, u1 - (u1 - u0) * 0.04, v0 + (v1 - v0) * 0.44]; };

export const carKit = (id, near = true, opt = {}) => (near && !bodies() ? twice(makeCar(id, near, opt), () => makeCar(id, near, opt)) : makeCar(id, near, opt));
const makeCar = (id, near, opt) => (id === 'schatzalp' ? schatzalp(near, { length: 10.5, ...opt }) : parsenn(near, { length: id === 'parsennUpper' ? 19 : 12.5, width: id === 'parsennUpper' ? 2.45 : 2.7, cabs: id === 'parsennUpper' ? [true, true] : [false, true], winter: id === 'parsennUpper', ...opt }));

// --- The canvas -------------------------------------------------------------------------------------------------------------------------
function draw(g) {
  g.clearRect(0, 0, W, H);
  const cut = (id, paint2) => { const [x, y, w, h] = CELLS[id]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); paint2(w, h); g.restore(); };
  const peaks = (w, y0, h, n, seed) => { g.beginPath(); g.moveTo(0, 2000); g.lineTo(0, y0); for (let i = 0; i < n; i++) { const a = (i / n) * w, s = w / n; g.lineTo(a + s * 0.5, y0 - h * (0.55 + 0.45 * Math.abs(Math.sin(i * 2.7 + seed)))); g.lineTo(a + s, y0 - h * 0.12 * (i % 3)); } g.lineTo(w, 2000); g.closePath(); g.fill(); };
  const disc = (x, y, r) => { // (the disc with its winding way)
    g.fillStyle = '#1f58b4'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.fillStyle = '#f4d010'; g.beginPath(); g.moveTo(x + r * 0.15, y - r); g.bezierCurveTo(x - r * 0.75, y - r * 0.35, x + r * 0.75, y - r * 0.05, x - r * 0.05, y + r * 0.35); g.bezierCurveTo(x - r * 0.4, y + r * 0.6, x - r * 0.2, y + r, x, y + r); g.lineTo(x + r * 0.55, y + r); g.bezierCurveTo(x + r * 0.1, y + r * 0.5, x + r * 0.9, y + r * 0.2, x + r * 0.5, y - r * 0.15); g.bezierCurveTo(x + r * 0.2, y - r * 0.4, x - r * 0.05, y - r * 0.6, x + r * 0.35, y - r); g.closePath(); g.fill();
  };
  cut('crest', (w, h) => {
    g.fillStyle = '#1f58b4'; g.fillRect(0, 0, w, h); g.fillStyle = '#f4d010'; peaks(w, 78, 60, 26, 1);
    for (const x of [190, w - 190]) { g.fillStyle = '#f4d010'; g.beginPath(); g.moveTo(x - 110, 90); g.lineTo(x, 2); g.lineTo(x + 110, 90); g.fill(); disc(x, 142, 84); }
    g.fillStyle = '#1f58b4'; g.textBaseline = 'middle'; g.textAlign = 'right'; g.font = `600 44px ${SANS}`; g.fillText('DAVOS', 600, 198);
    g.textAlign = 'left'; g.font = '900 142px "Arial Black", Impact, sans-serif'; g.fillText('SCHATZALP', 622, 168);
  });
  cut('front', (w, h) => {
    g.fillStyle = '#1f58b4'; g.fillRect(0, 0, w, h); g.fillStyle = '#f4d010'; peaks(w, 92, 52, 9, 2); g.beginPath(); g.moveTo(w / 2 - 120, 92); g.lineTo(w / 2, 6); g.lineTo(w / 2 + 120, 92); g.fill(); disc(w / 2, 86, 60);
    g.fillStyle = '#f4d010'; g.fillRect(0, 132, w, 200); g.fillStyle = '#1f58b4'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 82px "Arial Black", Impact, sans-serif';
    const s = Math.min(1, (w - 30) / g.measureText('SCHATZALP').width); g.translate(w / 2, 198); g.scale(s, 1); g.fillText('SCHATZALP', 0, 0);
  });
  cut('name', (w, h) => { g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 52px ${SANS}`; g.fillText('«ZAUBERBERG»', w / 2, h / 2 + 3); });
  cut('mark', (w, h) => { g.fillStyle = '#f2c200'; g.beginPath(); g.arc(60, h / 2, 42, 0, 7); g.fill(); g.fillStyle = '#20262c'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = `700 74px ${NARROW}`; g.fillText('PARSENN', 118, h / 2 + 4); });
  cut('davos', (w, h) => {
    // thin white capitals, the A a blue triangle, the O a yellow disc
    g.strokeStyle = '#ffffff'; g.lineWidth = 7; g.lineJoin = 'miter'; const y0 = 20, y1 = h - 18, m = (y0 + y1) / 2;
    g.beginPath(); g.moveTo(42, y0); g.lineTo(42, y1); g.lineTo(66, y1); g.bezierCurveTo(140, y1, 140, y0, 66, y0); g.closePath(); g.stroke();
    g.fillStyle = '#2f94e8'; g.beginPath(); g.moveTo(130, y1); g.lineTo(178, y0); g.lineTo(226, y1); g.closePath(); g.fill(); g.lineWidth = 4; g.stroke(); g.lineWidth = 7;
    g.beginPath(); g.moveTo(224, y0); g.lineTo(264, y1); g.lineTo(304, y0); g.stroke();
    g.fillStyle = '#f7e017'; g.beginPath(); g.arc(356, m, (y1 - y0) / 2, 0, 7); g.fill();
    g.beginPath(); g.moveTo(474, y0 + 6); g.bezierCurveTo(410, y0 - 16, 410, m, 446, m); g.bezierCurveTo(494, m, 490, y1 + 16, 420, y1 - 6); g.stroke();
  });
  cut('upright', (w, h) => { g.translate(w / 2, h / 2); g.rotate(-Math.PI / 2); g.fillStyle = '#23292f'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `italic 700 66px ${NARROW}`; const s = (h - 8) / g.measureText('PARSENN').width; g.scale(s, 1); g.fillText('PARSENN', 0, 3); });
  for (let i = 0; i < 4; i++) { g.fillStyle = i < 2 ? '#8d949a' : '#23292f'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `italic 700 104px ${NARROW}`; g.fillText(String(i + 1), 1664 + 96 * i + 48, 256 + 60); }
  cut('winter', (w, h) => winterDay(g, w, h));
}
// The upper section's flanks: a winter's day drawn from Davos's own things: pale sky, the ranges, snow in soft waves with
// firs, a row of huts, skiers and their tracks
function winterDay(g, w, h) {
  const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#9cc8e4'); sky.addColorStop(1, '#e4f1f8'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
  const range = (y, a, f, s, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) g.lineTo(x, y - a * Math.abs(Math.sin(x * f + s)) - a * 0.35 * Math.abs(Math.sin(x * f * 2.7 + s * 3))); g.lineTo(w, h); g.fill(); };
  range(130, 84, 0.0071, 0.4, '#b9d6e8'); range(150, 62, 0.0098, 2.1, '#d6e8f3');
  const hill = (x) => 158 + 22 * Math.sin(x * 0.006) + 9 * Math.sin(x * 0.017 + 2);
  g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) g.lineTo(x, hill(x)); g.lineTo(w, h); g.fill();
  for (let i = 0; i < 46; i++) { const x = (i * 397) % w, y = hill(x) + 4 + ((i * 53) % 24), s = 13 + ((i * 29) % 17); g.fillStyle = i % 3 ? '#3f6f78' : '#6c98a4'; for (let t = 0; t < 3; t++) { g.beginPath(); g.moveTo(x - s * (0.32 + t * 0.12), y - s * (1.15 - t * 0.52)); g.lineTo(x, y - s * (2.1 - t * 0.5)); g.lineTo(x + s * (0.32 + t * 0.12), y - s * (1.15 - t * 0.52)); g.fill(); } }
  for (const x of [360, 1130, 1720]) { const y = hill(x) + 10; g.fillStyle = '#7a4a2c'; g.fillRect(x, y - 24, 52, 24); g.fillStyle = '#ffffff'; g.strokeStyle = '#c9dce8'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 8, y - 22); g.lineTo(x + 26, y - 44); g.lineTo(x + 60, y - 22); g.closePath(); g.fill(); g.stroke(); }
  g.strokeStyle = '#b5d2e4'; g.lineWidth = 3; for (let i = 0; i < 9; i++) { const x = 120 + i * 225; g.beginPath(); g.moveTo(x, hill(x) + 6); g.bezierCurveTo(x + 60, 188, x - 40, 200, x + 50, h); g.stroke(); }
  for (let i = 0; i < 9; i++) { const x = 210 + i * 222, y = 194 + (i % 3) * 9; g.strokeStyle = '#22303a'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 22, y + 13); g.lineTo(x + 24, y + 7); g.stroke(); g.fillStyle = ['#d3202a', '#1f58b4', '#f0a51e'][i % 3]; g.fillRect(x - 5, y - 18, 11, 15); g.fillStyle = '#22303a'; g.fillRect(x - 5, y - 4, 5, 14); g.fillRect(x + 2, y - 4, 5, 13); g.beginPath(); g.arc(x + 2, y - 23, 5, 0, 7); g.fill(); }
}
let map = null;
/** The cars' canvas for js/lift-parts.js liftMaterial */
export const CAR_SHEET = { key: 'funicular', map() {
  if (map) return map;
  const c = document.createElement('canvas'), s = QUALITY.mobile ? 0.5 : 1;
  c.width = W * s; c.height = H * s;
  const g = c.getContext('2d', QUALITY.softCanvases ? { willReadFrequently: true } : undefined);
  g.scale(s, s); draw(g);
  map = finishedPicture(new THREE.CanvasTexture(c));
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = QUALITY.mobile ? 1 : 8;
  return map;
} };
