import { KIND, Kit, STEEL, paint } from './lift-parts.js';
import { QUALITY } from './quality.js';

// js/jakobshornbahn.js
// The Jakobshornbahn's stations after photographs of 2015 to 2024 (its cabins: js/lift-cabins.js):
//  - the valley station in Davos Platz: a shell of big sage-green sheets that swells from its low back to the huge mouth in
//    its glossy red rounded frame, on a grey foot with doors; in the mouth the steelwork: the slanting saddle girders the
//    track ropes come in over, the two red wheels, columns, platforms with their rails, a red corrugated wall behind; round it
//    the houses it grew into, the entrance in its red frame to the town (`wings`);
//  - the machinery in the halls of Jschalp (js/jschalp.js), the red edge and the name on its old tower to the top.
// In the terminals' frame (js/lift-terminals.js): the origin on the ground under the ropes' end, z along them outwards, x
// across, `H` the ropes.

const FINE = !QUALITY.mobile;
const red = paint(0xd1121c, 0.22, 0.08), redMatt = paint(0xa8131b, 0.55, 0.05), sage = paint(0x87917f, 0.42, 0.3, KIND.TILES), grey = paint(0x83878a, 0.85, 0.05), white = paint(0xe3e3df, 0.75, 0.02);
const ribbed = paint(0xb1141c, 0.5, 0.1, KIND.LITSHEET), dark = paint(0x1b1d1f, 0.85, 0.1), steel = paint(0x9da3a6, 0.45, 0.45, KIND.LIT), pane = paint(0x1c2830, 0.1, 0.3, KIND.PANES), lamp = paint(0xfff0d2, 0.4, 0, KIND.NIGHT);
const plain = (m) => ({ ...m, k: KIND.PLAIN });

/** The corners of a rounded rectangle, counter-clockwise from the lower right as one looks at it from +z: [x, y] */
function rounded(x0, y0, x1, y1, r, seg) {
  const out = [];
  for (const [cx, cy, a] of [[x1 - r, y0 + r, -90], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, 90], [x0 + r, y0 + r, 180]]) for (let i = 0; i <= seg; i++) { const q = ((a + (90 * i) / seg) * Math.PI) / 180; out.push([cx + Math.cos(q) * r, cy + Math.sin(q) * r]); }
  return out;
}
const at = (ring, z) => ring.map(([x, y]) => [x, y, z]);
/** The band between two rings of as many corners (outwards; `flip`: seen from the inside), u along it, v from a to b */
function band(k, a, b, m, flip = false, depth = 1) {
  let u = 0;
  for (let i = 0; i < a.length; i++) {
    const j = (i + 1) % a.length, l = Math.hypot(a[j][0] - a[i][0], a[j][1] - a[i][1]), P = [a[i], a[j], b[j], b[i]], U = [[u, depth], [u + l, depth], [u + l, 0], [u, 0]];
    if (l > 1e-4) k.face(flip ? P : P.reverse(), m, flip ? U : U.reverse());
    u += l;
  }
}

function rail(k, a, b, y, m = STEEL.galv) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 1.5));
  for (let i = 0; i <= n; i++) { const t = i / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; k.bar([x, y, z], [x, y + 1.05, z], 0.05, 0.05, m); }
  for (const h of [0.35, 0.7, 1.05]) k.bar([a[0], y + h, a[1]], [b[0], y + h, b[1]], h > 1 ? 0.06 : 0.03, 0.05, m);
}

/**
 * The steelwork in a mouth: over each lane the pair of saddle girders the track ropes lie in, slanting as the rope leaves
 * (`slope`), with their rows of rollers at the end, the red wheel at the back, the columns and cross beams, the lamps; the
 * lanes' guides and the platform's rails. `zb` the back, `zf` the mouth, `floor` the cabins' floor, `top` the ceiling (or its height over z)
 */
function machinery(k, { R, H, zb, zf, floor, top, slope = 0, half = R + 1.5, wheel = true, lane = 1.95, horn = true }) {
  const y = (z) => H + Math.max(0, z) * slope, under = typeof top === 'function' ? top : () => top;
  for (const e of [-1, 1]) {
    const x = e * R;
    for (const o of [-0.35, 0.35]) {
      k.bar([x + o, y(zb + 2) - 0.12, zb + 2], [x + o, y(zf - 1) - 0.12, zf - 1], 0.14, 0.24, steel);
      // (the girder under the rope hangs from a deeper one by a zigzag)
      k.bar([x + o, y(zb + 2) + 1.05, zb + 2], [x + o, y(zf - 2.4) + 0.9, zf - 2.4], 0.14, 0.18, steel);
      const n = FINE ? 7 : 4, z = (i) => zb + 2 + ((zf - 4.4 - zb) * i) / n;
      for (let i = 0; i < n; i++) k.bar([x + o, y(z(i + (i % 2))) - 0.05, z(i + (i % 2))], [x + o, y(z(i + 1 - (i % 2))) + 1, z(i + 1 - (i % 2))], 0.09, 0.09, steel);
    }
    for (let i = 0; i < (FINE ? 7 : 4); i++) k.wheel([x, y(zf - 1 - i * 0.55) - 0.28, zf - 1 - i * 0.55], 0.26, 0.15, STEEL.rubber, { seg: FINE ? 9 : 6, side: STEEL.rim });
    k.box(1.3, 0.05, 3.4, x - e * 1.15, y(zf - 3) - 0.6, zf - 3, STEEL.grate, { rx: -Math.atan(slope) });
    if (wheel) { // the big red wheel with its spokes, lying in the lane's plane
      const zc = zb + 3.4, yc = H + 0.4, r = 1.55, seg = FINE ? 24 : 14;
      k.drum([x * 0.62, yc, zc], [[-0.16, r - 0.2], [-0.16, r], [0.16, r], [0.16, r - 0.2], [-0.16, r - 0.2]], red, { seg });
      for (let i = 0; i < 6; i++) { const q = (i / 6) * Math.PI * 2; k.bar([x * 0.62, yc + Math.sin(q) * 0.2, zc + Math.cos(q) * 0.2], [x * 0.62, yc + Math.sin(q) * (r - 0.1), zc + Math.cos(q) * (r - 0.1)], 0.16, 0.12, red); }
      k.wheel([x * 0.62, yc, zc], 0.24, 0.26, dark, { seg: 10 });
    }
    // the lane's guides, bent outwards at the mouth
    for (const s of [-1, 1]) {
      const g = x + s * lane;
      k.tube([...(horn ? [[g + s * 0.75, floor - 0.35, zf + 2.4], [g + s * 0.3, floor + 0.7, zf + 1.4]] : []), [g, floor + 1.15, zf - 0.6], [g, floor + 1.15, zb + 4]], 0.065, STEEL.white, { sides: 6, smooth: FINE ? 2 : 0 });
      for (const z of [zf - 0.8, (zf + zb) / 2, zb + 4.4]) k.bar([g, floor - 0.2, z], [g, floor + 1.15, z], 0.08, 0.08, STEEL.white);
    }
  }
  // Columns between the lanes and at the walls, the beams across, braces
  for (const z of [zb + 1, (zb + zf) / 2, zf - 2.2]) {
    k.box(half * 2, 0.42, 0.34, 0, Math.min(under(z) - 0.35, y(z) + 1.45), z, steel);
    for (const x of [-1.6, 1.6]) k.box(0.3, Math.min(under(z) - 0.5, y(z) + 1.3) - floor, 0.3, x, (Math.min(under(z) - 0.5, y(z) + 1.3) + floor) / 2, z, steel);
  }
  if (FINE) for (const e of [-1, 1]) k.bar([e * 1.6, floor + 0.4, zf - 2.2], [e * 1.6, y(zb + 1) + 0.6, zb + 1], 0.14, 0.14, steel);
  rail(k, [-R + lane + 0.1, zf - 0.7], [R - lane - 0.1, zf - 0.7], floor);
  for (const e of [-1, 1]) rail(k, [e * (R - lane - 0.05), zf - 0.7], [e * (R - lane - 0.05), zb + 5], floor);
  for (const x of [-R, 0, R]) for (const z of [zf - 2, (zb + zf) / 2]) k.box(1.5, 0.08, 0.28, x, under(z) - 0.2, z, lamp);
}

/** The valley station */
export function jakobshornValley(t, { H, R, ground, near }) {
  const k = new Kit(), c = near ? 0 : 0.14, seg = near ? (FINE ? 6 : 3) : 2, low = Math.min(ground(-7, 3), ground(7, 3), ground(-7, -16), ground(7, -16), 0) - 0.8;
  const zf = 11.3, zb = -2.6, y0 = 1.7, top = H + 6.2, hw = 8.6, floor = H - 8.85; // (the cabins are 3.4 m wide at 5 m from the middle: 7.35 m of mouth either side)
  const outer = rounded(-hw + c, y0 + c, hw - c, top - c, 2.7, seg), hole = rounded(-hw + 1.25, y0 + 1.15, hw - 1.25, top - 1.5, 1.3, seg), inner = rounded(-hw + 1.4, y0 + 1.3, hw - 1.4, top - 1.75, 1.15, seg);
  const rear = rounded(-hw + 0.4 + c, y0 + c, hw - 0.4 - c, 13.1 - c, 2.5, seg); // (its roof falls straight to the houses behind: 0.37 m a metre in the survey)
  const m = near ? sage : plain(sage);
  // The shell: its edge at the frame, swelling back; the back wall
  band(k, at(outer, zf - 0.9 - c), at(rear, zb + c), m, false, 13);
  k.face(at(rear, zb + c).reverse(), m, rear.map(([x, y]) => [x, y]).reverse());
  // The foot under it, doors and a window band in its front
  k.box(2 * hw - 1.6 - c, y0 + 0.3 - low, zf - zb - 2.6, 0, (y0 + 0.3 + low) / 2, (zf + zb) / 2 - 0.4, grey, { skip: 'tb' });
  if (!near) {
    band(k, at(outer, zf - c), at(outer, zf - 0.9 - c), plain(red));
    k.face(at(outer, zf - 0.55), plain(redMatt)); // (behind the near frame's face; the mouth, dark, before it)
    k.face(at(hole, zf - 0.5), dark);
    wings(k, H, ground, near);
    return k;
  }
  // The frame: glossy red, its face, its flank and the reveal running in
  band(k, at(outer, zf), at(outer, zf - 0.9), red);
  for (let i = 0; i < outer.length; i++) { const j = (i + 1) % outer.length; k.face([[...outer[i], zf], [...outer[j], zf], [...hole[j], zf], [...hole[i], zf]], red); }
  band(k, at(hole, zf), at(inner, zf - 1.5), red, true);
  const deep = rounded(-hw + 1.55, y0 + 1.3, hw - 1.55, 12.8, 1.25, seg); // (the ceiling falls with the shell)
  band(k, at(inner, zf - 1.5), at(deep, -2.2), ribbed, true, 1);
  band(k, at(deep, -2.2), at(deep, -8.2), ribbed, true, 1); // (on into the houses)
  k.face(at(deep, -8.2), dark);
  // The floor: the platform between and beside the lanes, red to the front; the stairs' flight at the back
  for (const [a, b] of [[-hw + 1.4, -R - 1.95], [-R + 1.95, R - 1.95], [R + 1.95, hw - 1.4]]) if (b - a > 0.2) { k.box(b - a, 0.25, 17.9, (a + b) / 2, floor - 0.12, 0.85, grey); }
  k.box(2 * hw - 3.4, 0.9, 0.25, 0, floor - 0.75, zf - 1.6, redMatt);
  machinery(k, { R, H, zb: -7.9, zf: zf - 0.6, floor, top: (z) => 12.6 + Math.max(0, z + 2.2) * 0.28, slope: 0.18, half: hw - 1.6, horn: false });
  // the name on the frame's sill, the doors in the foot
  k.sign([[-2.6, y0 + 0.2, zf], [2.6, y0 + 0.2, zf], [2.6, y0 + 1.05, zf], [-2.6, y0 + 1.05, zf]], 'jakobshornSolid', red, { lift: 0.02 });
  const zd = zf - 1.68;
  for (const x of [-4.6, 1.2]) k.box(2.3, 2.1, 0.08, x, low + 0.8 + 1.05, zd, STEEL.grate);
  k.box(2.6, 1.0, 0.08, 4.6, low + 2.0, zd, pane);
  wings(k, H, ground, near);
  return k;
}
// What stands round the shell, on the survey's outlines and at the roof heights of swissSURFACE3D (2020), after photographs of
// 2013 and 2021: to the town the glazed entrance in its tall red frame before the drive's block; beside it the house of dark
// boards with the name on it and the ticket window under two little gables; on the other side the railway's offices, five
// storeys of boarded bands between pink posts, a shop under a red band at their foot, a light wall and the stairs to the town.
const boards = paint(0x5a3a26, 0.85, 0, KIND.SHEET), pink = paint(0xc08a80, 0.85), cream = paint(0xd9c6b8, 0.9), stone = paint(0x8d8a84, 0.95, 0), eaves = paint(0x4a3526, 0.85), board = paint(0x7a7c7c, 0.8, 0.05, KIND.SNOWED);
const OFFICE = { roof: 14.8, floors: [3.0, 5.9, 8.8, 11.7] };
function wings(k, H, ground, near) {
  const c = near ? 0 : 0.12, flat = (m) => (near ? m : plain(m));
  const wall = (a, b, y0, y1, m) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); k.face([[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], flat(m), [[0, 0], [l, 0], [l, 1], [0, 1]]); };
  // (`plan` counter-clockwise from above, +x to the right and -z up; the roof slab `o` over the walls)
  const block = (plan, top, m, o, lid = board, edge = eaves) => {
    const f = Math.min(...plan.map(([x, z]) => ground(x, z)), 0) - 0.8, n = plan.length, xs = plan.map((p) => p[0]), zs = plan.map((p) => p[1]), mx = (Math.min(...xs) + Math.max(...xs)) / 2, mz = (Math.min(...zs) + Math.max(...zs)) / 2;
    const grown = (d) => plan.map(([x, z]) => [x + Math.sign(x - mx) * d, z + Math.sign(z - mz) * d]), P = grown(-c), R = grown(o - c), t = top - c;
    for (let i = 0; i < n; i++) wall(P[i], P[(i + 1) % n], f, t - 0.3, typeof m === 'function' ? m(i) : m);
    k.face(R.map(([x, z]) => [x, t, z]), flat(lid));
    for (let i = 0; i < n; i++) { const a = R[i], b = R[(i + 1) % n]; k.face([[a[0], t - 0.3, a[1]], [b[0], t - 0.3, b[1]], [b[0], t, b[1]], [a[0], t, a[1]]], edge); }
    if (o > 0.1) k.face([...R].reverse().map(([x, z]) => [x, t - 0.3, z]), edge);
  };
  /** A pane (or anything flat) `out` before the wall from a to b: from s0 to s1 along it, y0 to y1 */
  const on = (a, b, s0, s1, y0, y1, m, { out = 0.05, n = 0, sign = null } = {}) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, P = [[s0, y0], [s1, y0], [s1, y1], [s0, y1]].map(([q, y]) => [a[0] + ux * q - uz * out, y, a[1] + uz * q + ux * out]);
    if (sign) k.sign(P, sign, m, { lift: 0.01 }); else k.face(P, m, [[0, 0], [n || 1, 0], [n || 1, 1], [0, 1]]);
  };
  // The drive's block behind the shell
  block([[-4.4, -2.6], [4.4, -2.6], [4.4, -17.7], [-4.4, -17.7]], 16.5, grey, 0, board, redMatt);
  // The boarded house
  const TIMBER = [[-8.3, -2.6], [-4.4, -2.6], [-4.4, -16.7], [-12.9, -16.5], [-12.9, -8.8], [-10.3, -8.7], [-10.3, -2.6]];
  block(TIMBER, 14.3, boards, 0.55);
  // The offices, the stairs, the terrace before them on the town's side, the shop
  block([[4.4, -0.9], [20.9, -0.9], [20.9, -13.3], [13.5, -13.3], [13.5, -15.7], [4.4, -15.7]], OFFICE.roof, (i) => (i === 0 || i === 1 || i === 2 ? boards : cream), 0.5);
  block([[11.1, -15.6], [13.5, -15.6], [13.5, -17.8], [11.1, -17.8]], 15.5, cream, 0.25);
  block([[13.5, -13.3], [20.9, -13.3], [20.9, -17.5], [13.5, -17.5]], 3.75, stone, 0, board, stone);
  block([[9, 3.3], [20.8, 3.3], [20.8, -0.9], [9, -0.9]], 3.0, pink, 0.35, board, redMatt);
  // (the garage under the yard on the other side, its front to the car park)
  block([[-15.4, 1.0], [-8.3, 1.0], [-8.3, -2.6], [-15.4, -2.6]], 3.62, white, 0, board, white);
  // The entrance: the red frame, standing out from the block
  const gl = Math.max(ground(0, -18.4), ground(-4, -18.4), ground(4, -18.4)), zo = -18.55, zi = -18.05, y1 = 17, seg = FINE ? 5 : 2;
  const F = rounded(-4.55 + c, gl - 1, 4.55 - c, y1 - c, 1.05, near ? seg : 1), I = rounded(-3.5, gl - 1, 3.5, y1 - 1.05, 0.45, near ? seg : 1);
  band(k, at(F, -17.6), at(F, zo + c), flat(red));
  for (let i = 0; i < F.length; i++) { const j = (i + 1) % F.length; k.face([[...I[i], zo + c], [...I[j], zo + c], [...F[j], zo + c], [...F[i], zo + c]], flat(red)); }
  k.face([[3.5, gl - 1, zi], [-3.5, gl - 1, zi], [-3.5, y1 - 1.05, zi], [3.5, y1 - 1.05, zi]], near ? pane : dark, [[0, 0], [4, 0], [4, 1], [0, 1]]);
  // (the offices' bands of windows, near and far: they make the house)
  const pillars = (a, b, n, floors) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), w = l / n;
    for (const y of floors) for (let i = 0; i < n; i++) on(a, b, i * w + 0.25, (i + 1) * w - 0.25, y + 1.15, y + 2.55, near ? pane : dark, { n: 3, out: near ? 0.05 : 0.02 });
    if (near) for (let i = 0; i <= n; i++) { const q = Math.max(0.15, Math.min(l - 0.15, i * w)) / l, x = a[0] + (b[0] - a[0]) * q, z = a[1] + (b[1] - a[1]) * q, f = Math.min(ground(x, z), 0) - 0.8; k.box(0.36, OFFICE.roof - 0.3 - f, 0.36, x, (OFFICE.roof - 0.3 + f) / 2, z, pink, { skip: 'tb' }); }
  };
  pillars([8.9, -0.9], [20.9, -0.9], 3, OFFICE.floors);
  pillars([20.9, -0.9], [20.9, -13.3], 3, OFFICE.floors);
  pillars([20.9, -13.3], [13.5, -13.3], 2, OFFICE.floors.slice(0));
  if (!near) return;
  // The glazing's bars, the plan of the runs on its board, the doors, the name
  for (let i = 1; i < 4; i++) k.box(0.09, y1 - 1.05 - gl - 4.7, 0.08, -3.5 + i * 1.75, (y1 - 1.05 + gl + 4.7) / 2, zi - 0.03, dark, { skip: 'tb' });
  for (let i = 0; i < 6; i++) k.box(7, 0.09, 0.08, 0, gl + 4.7 + (i * (y1 - 1.05 - gl - 4.7)) / 6, zi - 0.03, dark);
  const E0 = [3.5, zi], E1 = [-3.5, zi];
  on(E0, E1, 0, 7, gl + 4.75, gl + 6.2, dark, { out: 0.09 }); on(E0, E1, 0.5, 6.5, gl + 4.85, gl + 6.1, dark, { out: 0.1, sign: 'jakobshornSolid' });
  on(E0, E1, 0, 7, gl + 2.95, gl + 4.7, dark, { out: 0.1 }); on(E0, E1, 1.5, 5.3, gl + 3.1, gl + 4.55, paint(0x8fb4cf, 0.4), { out: 0.13 });
  for (const q of [1.75, 3.5, 5.25]) k.box(0.1, 2.95, 0.1, 3.5 - q, gl + 1.47, zi - 0.04, dark);
  for (const x of [-2.4, 0, 2.4]) k.box(0.7, 0.07, 0.25, x, gl + 2.88, zi - 0.3, lamp);
  // The boarded house to the town: a stone foot, a red door, the windows one over the other beside the frame, the name, the tickets
  const T0 = [-4.55, -16.7], T1 = [-12.9, -16.5], gt = Math.max(ground(-8, -17), ground(-12, -17));
  on(T0, T1, 0, 8.35, gt - 0.8, gt + 2.6, stone, { out: 0.04 }); on(T0, T1, 0.15, 1.85, gt, gt + 2.7, red, { out: 0.07 }); on(T0, T1, 0.35, 1.65, gt + 0.15, gt + 2.1, pane, { out: 0.09, n: 2 });
  for (let i = 0; i < 4; i++) { const y = gt + 3.3 + i * 1.75; on(T0, T1, 0.15, 2.05, y - 0.1, y + 1.1, STEEL.white, { out: 0.05 }); on(T0, T1, 0.27, 1.93, y, y + 1.0, pane, { out: 0.07, n: 2 }); }
  on(T0, T1, 2.6, 8.0, 12.35, 13.3, { ...boards, k: 0 }, { out: 0.06, sign: 'jakobshornFront' });
  for (const [a, b, n] of [[TIMBER[3], TIMBER[4], 2], [TIMBER[5], TIMBER[6], 2], [TIMBER[4], TIMBER[5], 1]]) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) / n, g = Math.max(ground(a[0] - 0.3, a[1]), ground(b[0] - 0.3, b[1]));
    for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const y = g + 1.0 + j * 2.6; on(a, b, (i + 0.5) * l - 0.75, (i + 0.5) * l + 0.75, y - 0.08, y + 1.28, STEEL.white, { out: 0.04 }); on(a, b, (i + 0.5) * l - 0.65, (i + 0.5) * l + 0.65, y, y + 1.2, pane, { out: 0.06, n: 2 }); }
  }
  // (the ticket window under its two gables)
  k.box(4.3, 3.2, 1.7, -10.5, gt + 0.8, -17.35, stone, { skip: 'bf' }); k.box(3.7, 1.15, 0.06, -10.5, gt + 1.65, -18.23, pane, { skip: 'f' }); k.box(4.1, 0.1, 0.5, -10.5, gt + 1.02, -18.35, grey);
  for (const e of [-1, 1]) {
    const x = -10.5 + e * 1.15, y = gt + 2.45, top = gt + 3.6, z0 = -18.75, z2 = -16.6;
    k.face([[x + 1.15, y, z0 + 0.3], [x - 1.15, y, z0 + 0.3], [x, top - 0.08, z0 + 0.3]], boards, [[0, 0], [2.3, 0], [1.15, 1]]);
    for (const q of [-1, 1]) { const P = [[x + q * 1.3, y - 0.13, z2], [x + q * 1.3, y - 0.13, z0], [x, top, z0], [x, top, z2]]; k.face(q > 0 ? P : [...P].reverse(), board); k.face((q > 0 ? [...P].reverse() : P).map(([a, b, d]) => [a, b - 0.1, d]), eaves); }
  }
  // The light wall's and the stairs' few windows, the offices' door on the terrace
  for (const y of [5.6, 8.5, 11.4]) { on([11.1, -15.7], [4.4, -15.7], 2.2, 3.5, y, y + 1.3, pane, { n: 2 }); on([13.5, -17.8], [11.1, -17.8], 0.8, 1.6, y + 0.9, y + 2.1, pane); }
  // The shop's windows under the red band, its name
  on([9, 3.3], [20.8, 3.3], 0.4, 11.4, 0.25, 2.25, pane, { n: 8 }); on([20.8, 3.3], [20.8, -0.9], 0.4, 3.8, 0.25, 2.25, pane, { n: 3 });
  k.box(12.7, 0.62, 0.12, 14.9, 2.78, 3.72, red); on([9, 3.72], [20.8, 3.72], 4.4, 7.4, 2.5, 3.05, red, { out: 0.08, sign: 'skiRent' });
  on([-15.4, 1.0], [-8.3, 1.0], 1.0, 6.0, 2.2, 2.9, pane, { n: 5 });
  // three flags, beside the shell (not before the mouth: the cabins of the left lane came out through them)
  for (const [x, m] of [[-17.2, paint(0x27437a, 0.8)], [-15.2, paint(0xd8627c, 0.8)], [-13.2, paint(0x27437a, 0.8)]]) {
    const gz = 9, g = ground(x, gz);
    k.tube([[x, g - 0.3, gz], [x, g + 7.2, gz]], [0.06, 0.045], STEEL.white, { sides: 6 });
    k.box(1.25, 4.2, 0.03, x + 0.72, g + 4.9, gz, m);
    k.sign([[x + 1.05, g + 3.3, gz + 0.02], [x + 1.05, g + 6.7, gz + 0.02], [x + 0.35, g + 6.7, gz + 0.02], [x + 0.35, g + 3.3, gz + 0.02]], 'jakobshornSolid', m, { lift: 0.01 });
  }
}
/** What the player walks against, in the station's frame: the outlines of the houses, the shell's foot */
export const JAKOBSHORN_VALLEY = [
  [[-4.55, -18.5], [4.55, -18.5], [4.4, -15.7], [11.1, -15.7], [11.1, -17.8], [13.5, -17.8], [13.5, -17.5], [20.9, -17.5], [20.9, 3.3], [9, 3.3], [9, -0.9], [7.9, -0.9], [7.9, 9.6], [-7.9, 9.6], [-7.9, -2.6], [-10.3, -2.6], [-10.3, -8.7], [-12.9, -8.8], [-12.9, -18.2], [-8.3, -18.2], [-8.3, -16.7], [-4.55, -16.7]]
];

/** Jschalp, Sektion 1's end: the steelwork in the hall behind its red portal (js/jschalp.js) */
export function jschalpTop(t, { H, R, near }) {
  const k = new Kit();
  if (near) machinery(k, { R, H, zb: 0, zf: 13.4, floor: H - 8.75, top: 12.3, slope: -0.21, half: R + 1.9 });
  return k;
}
/** Jschalp, Sektion 2's start: the steelwork in the old tower, the red edge round its mouth, the name over and under it */
export function jschalpValley(t, { H, R, near }) {
  const k = new Kit();
  if (!near) return k;
  const z = 7.62, x = 7.05, y0 = 5.0, y1 = 15.1;
  machinery(k, { R, H, zb: -3, zf: 7.2, floor: H - 7.2, top: (q) => 14.4 + 0.325 * q, slope: 0.19, half: R + 1.8 });
  for (const e of [-1, 1]) k.box(0.42, y1 - y0 + 2, 0.5, e * (x + 0.12), (y0 + y1) / 2 + 0.9, z + 0.05, redMatt);
  k.box(2 * x + 0.66, 0.9, 0.5, 0, y1 + 1.5, z + 0.05, redMatt);
  k.sign([[-2.2, y1 + 1.15, z + 0.3], [2.2, y1 + 1.15, z + 0.3], [2.2, y1 + 1.85, z + 0.3], [-2.2, y1 + 1.85, z + 0.3]], 'jakobshornSolid', redMatt, { lift: 0.02 });
  k.sign([[-3.6, 2.6, z], [3.6, 2.6, z], [3.6, 4.4, z], [-3.6, 4.4, z]], 'jakobshornSolid', paint(0x963c4b, 0.6, 0.2), { lift: 0.03 });
  return k;
}
