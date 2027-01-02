import { KIND, Kit, STEEL, paint } from './lift-parts.js';
import { QUALITY } from './quality.js';

// js/jakobshornbahn.js
// The Jakobshornbahn's stations after photographs of 2015 to 2024 (its cabins: js/lift-cabins.js):
//  - the valley station in Davos Platz: a shell of big sage-green sheets that swells from its low back to the huge mouth in
//    its glossy red rounded frame, on a grey foot with doors; in the mouth the steelwork: the slanting saddle girders the
//    track ropes come in over, the two red wheels, columns, platforms with their rails, a red corrugated wall behind; at its
//    side the white wing with the red entrance, the framed window, three flags;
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
  const zf = 4.4, zb = -17.2, y0 = 1.7, top = H + 6.2, hw = 8.6, floor = H - 8.85; // (the cabins are 3.4 m wide at 5 m from the middle: 7.35 m of mouth either side)
  const outer = rounded(-hw + c, y0 + c, hw - c, top - c, 2.7, seg), hole = rounded(-hw + 1.25, y0 + 1.15, hw - 1.25, top - 1.5, 1.3, seg), inner = rounded(-hw + 1.4, y0 + 1.3, hw - 1.4, top - 1.75, 1.15, seg);
  const rear = rounded(-hw + 0.4 + c, y0 + c, hw - 0.4 - c, 9.6 - c, 2.2, seg), mid = outer.map(([x, y], i) => [x + (rear[i][0] - x) * 0.42, y + (rear[i][1] - y) * 0.34]);
  const m = near ? sage : plain(sage);
  // The shell: its edge at the frame, swelling back; the back wall
  band(k, at(outer, zf - 0.9 - c), at(mid, -5), m, false, 10);
  band(k, at(mid, -5), at(rear, zb + c), m, false, 12);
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
  band(k, at(inner, zf - 1.5), at(deep, -8.2), ribbed, true, 1);
  k.face(at(deep, -8.2), dark);
  // The floor: the platform between and beside the lanes, red to the front; the stairs' flight at the back
  for (const [a, b] of [[-hw + 1.4, -R - 1.95], [-R + 1.95, R - 1.95], [R + 1.95, hw - 1.4]]) if (b - a > 0.2) { k.box(b - a, 0.25, 11, (a + b) / 2, floor - 0.12, -2.6, grey); }
  k.box(2 * hw - 3.4, 0.9, 0.25, 0, floor - 0.75, zf - 1.6, redMatt);
  machinery(k, { R, H, zb: -7.9, zf: zf - 0.6, floor, top: 13, slope: 0.18, half: hw - 1.6, horn: false });
  // the name on the frame's sill, the doors in the foot
  k.sign([[-2.6, y0 + 0.2, zf], [2.6, y0 + 0.2, zf], [2.6, y0 + 1.05, zf], [-2.6, y0 + 1.05, zf]], 'jakobshornSolid', red, { lift: 0.02 });
  const zd = zf - 1.68;
  for (const x of [-4.6, 1.2]) k.box(2.3, 2.1, 0.08, x, low + 0.8 + 1.05, zd, STEEL.grate);
  k.box(2.6, 1.0, 0.08, 4.6, low + 2.0, zd, pane);
  wings(k, H, ground, near);
  return k;
}
// The white wing with the red entrance and the framed window over it on the shell, the garage behind on the other side
function wings(k, H, ground, near) {
  const c = near ? 0 : 0.12, box = (x0, x1, z0, z1, h, m, roof) => { const f = Math.min(ground(x0, z0), ground(x1, z0), ground(x0, z1), ground(x1, z1), 0) - 0.8; k.box(x1 - x0 - c, h - f - c, z1 - z0 - c, (x0 + x1) / 2, (h + f) / 2, (z0 + z1) / 2, m, { skip: 'b' }); k.box(x1 - x0 + 0.5 - c, 0.28, z1 - z0 + 0.5 - c, (x0 + x1) / 2, h + 0.06, (z0 + z1) / 2, roof); };
  const roof = near ? paint(0x9b9e9c, 0.8, 0.05, KIND.SNOWED) : paint(0xb5b7b6, 0.8);
  box(-14.6, -7.4, -16.6, 0.4, 4.1, white, roof);
  box(7.4, 20.3, -16.8, 0.4, 4.3, grey, roof);
  if (!near) return;
  const y = Math.max(0, ground(-11, 1)) + 0.02, z = 0.42, F = rounded(-13.3, y - 0.5, -8.7, y + 3.5, 0.02, 1), I = rounded(-12.75, y - 0.5, -9.25, y + 2.95, 0.45, FINE ? 4 : 2);
  k.box(4.6, 4.0, 0.5, -11, y + 1.5, z - 0.05, red);
  k.face(at(I, z + 0.21), pane, I.map(([px, py]) => [(px + 12.75) / 0.875, (py - y + 0.5) / 3.45]));
  for (let i = 0; i < F.length; i++) if (i % 2) k.bar([...F[i], z + 0.22], [...F[(i + 1) % F.length], z + 0.22], 0.1, 0.1, red);
  k.sign([[-13, 4.2, z + 0.1], [-9, 4.2, z + 0.1], [-9, 5.3, z + 0.1], [-13, 5.3, z + 0.1]], 'jakobshornSolid', paint(0x9f141b, 0.5), { lift: 0.02 });
  for (const x of [-13.9, -8.1]) k.box(0.5, 0.12, 0.2, x, y + 2.7, z + 0.1, lamp);
  // the framed window on the shell's flank (photograph 074)
  const bx = -8.62;
  k.box(0.3, 3.4, 2.6, bx, 7.6, -1.4, red); k.box(0.34, 2.6, 1.8, bx - 0.02, 7.6, -1.4, paint(0x35536f, 0.3, 0.1));
  // three flags, beside the entrance (not before the mouth: the cabins of the left lane came out through them)
  for (const [x, m] of [[-17.2, paint(0x27437a, 0.8)], [-15.2, paint(0xd8627c, 0.8)], [-13.2, paint(0x27437a, 0.8)]]) {
    const gz = 9, g = ground(x, gz);
    k.tube([[x, g - 0.3, gz], [x, g + 7.2, gz]], [0.06, 0.045], STEEL.white, { sides: 6 });
    k.box(1.25, 4.2, 0.03, x + 0.72, g + 4.9, gz, m);
    k.sign([[x + 1.05, g + 3.3, gz + 0.02], [x + 1.05, g + 6.7, gz + 0.02], [x + 0.35, g + 6.7, gz + 0.02], [x + 0.35, g + 3.3, gz + 0.02]], 'jakobshornSolid', m, { lift: 0.01 });
  }
}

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
