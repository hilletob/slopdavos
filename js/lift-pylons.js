import { KIND, Kit, STEEL, paint } from './lift-parts.js';
import { QUALITY } from './quality.js';

// js/lift-pylons.js
// The pylons of Davos's lifts after photographs. Origin half-way between the two ropes at their height, y up, +z up the
// line; the foot reaches 2.5 m under the ground of the data (a slope's), the ropes lie at x = ±gauge / 2.
//  - the chair lifts': a tapering steel tube on a concrete foot, the cross arm with its walkways, over it the maintenance
//    beam on two splayed struts, a ladder up one side, the number; on the pistes the foot in its orange mat in winter;
//  - Rinerhornbahn, Schiferbahn 2 and the Schatzalp's chair lift: slim lattice masts with the same head;
//  - the T-bars: small lattice masts, the foot in a yellow mat in winter;
//  - the Juonli's and the Nüllisch's twin T-bars: one portal over both lines on splayed legs (its origin half-way between
//    the two, which run `gauge` apart as it is built: js/lift-lines.js stretches it to each place);
//  - the aerial tramways: tall lattice towers with a splayed foot, a narrow neck and the ropes' saddles on their arms.
// The rollers are pieces of their own, half a train each (trainKit), so that each lies along its rope as it comes in and
// goes out: under the rope ('support'), or over it where the line dips ('hold').

const FINE = !QUALITY.mobile;
const plate = paint(0xffffff, 0.5, 0, KIND.PLATE);
export const PYLONS = {
  tube6: { h: 11, gauge: 6, mast: 'tube', steel: STEEL.mast, arm: STEEL.galv, pad: STEEL.orange },
  tube4: { h: 11, gauge: 5.2, mast: 'tube', steel: STEEL.mast, arm: STEEL.galv, pad: STEEL.orange },
  tube2: { h: 11, gauge: 4.4, mast: 'tube', steel: STEEL.mast, arm: STEEL.galv },
  schatz: { h: 11, gauge: 4.4, mast: 'lattice', foot: 1.5, top: 0.62, panels: 9, steel: STEEL.galv, arm: STEEL.galv },
  gondola: { h: 16, gauge: 5.6, mast: 'lattice', foot: 2.1, top: 0.72, panels: 11, steel: paint(0x768087, 0.5, 0.4), arm: paint(0x69747a, 0.5, 0.4) },
  tbar: { h: 7.5, gauge: 2.6, mast: 'lattice', foot: 0.95, top: 0.42, panels: 7, steel: paint(0x9da49a, 0.5, 0.35), arm: paint(0x9da49a, 0.5, 0.35), pad: STEEL.yellow },
  buenda: { h: 7.5, gauge: 2.6, mast: 'lattice', foot: 0.95, top: 0.42, panels: 7, steel: paint(0x9da49a, 0.5, 0.35), arm: paint(0x9da49a, 0.5, 0.35), pad: STEEL.orange },
  portal: { h: 7.5, gauge: 8, mast: 'portal', steel: paint(0x8b9296, 0.5, 0.45), arm: STEEL.galv },
  tower: { h: 28, gauge: 10, mast: 'tower', steel: paint(0xa7adb1, 0.45, 0.45), arm: STEEL.galv }
};
export const pylonType = (r) => (r.kind === 'cable_car' ? 'tower' : r.kind === 'gondola' || r.kind === 'mixed_lift' ? 'gondola' : r.kind !== 'chair_lift' ? (r.name === 'Bünda' ? 'buenda' : 'tbar')
  : /Schatzalp/.test(r.name) ? 'schatz' : (r.occupancy || 2) >= 6 ? 'tube6' : (r.occupancy || 2) >= 4 ? 'tube4' : 'tube2');

const DEEP = 2.5;
/** A kind of pylon by its name, or as tall as the place needs it: 'tbar@9' is a tbar's of 9 m */
export function pylonSpec(id) {
  const [kind, h] = id.split('@'), p = PYLONS[kind];
  return h ? { ...p, h: +h, ...(p.panels ? { panels: Math.max(4, Math.round(p.panels * h / p.h)) } : null) } : p;
}
export function pylonKit(id, near = true) {
  const p = pylonSpec(id), k = new Kit();
  if (p.mast === 'tower') return tower(p, k, near);
  if (p.mast === 'portal') return portal(p, k, near);
  const G = p.gauge / 2, small = p.gauge < 3, arm = small ? -0.42 : -0.62, y0 = -p.h, hi = small ? 0.75 : 1.2, S = p.steel, A = p.arm;
  if (!near) {
    if (p.mast === 'tube') k.tube([[0, y0 - DEEP, 0], [0, arm, 0]], [0.46, 0.3], S, { sides: 5 });
    else for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.bar([a * p.foot / 2, y0 - 0.5, b * p.foot / 2], [a * p.top / 2, arm, b * p.top / 2], small ? 0.1 : 0.17, small ? 0.1 : 0.17, S);
    k.box(p.gauge + 0.2, small ? 0.16 : 0.34, small ? 0.2 : 0.5, 0, arm + 0.1, 0, A);
    k.box(p.gauge * 0.95, small ? 0.08 : 0.16, small ? 0.1 : 0.2, 0, hi, 0, A, { skip: 'lr' });
    if (p.mast === 'tube') for (const e of [-1, 1]) k.bar([e * G * 0.55, arm, 0], [e * G * 0.86, hi, 0], 0.14, 0.14, A);
    return k;
  }
  // The foot and the mast
  if (p.mast === 'tube') {
    k.box(1.7, DEEP, 1.7, 0, y0 - DEEP / 2 + 0.06, 0, STEEL.concrete, { skip: 'b' });
    k.tube([[0, y0, 0], [0, y0 + p.h * 0.5, 0], [0, arm, 0]], [0.48, 0.31], S, { sides: FINE ? 14 : 8 });
    k.drum([0, y0 + 0.06, 0], [[0, 0.72], [0.09, 0.72], [0.09, 0.45]], S, { axis: 'y', seg: FINE ? 14 : 8 });
    if (FINE) k.drum([0, y0 + p.h * 0.5, 0], [[-0.07, 0.42], [-0.07, 0.47], [0.07, 0.47], [0.07, 0.4]], S, { axis: 'y', seg: 14 });
    ladder(k, [0, y0 + 1.6, -0.62], [0, arm - 0.1, -0.44], FINE ? 13 : 0, S);
  } else {
    lattice(k, p.foot, p.top, y0 - 0.4, arm, FINE ? p.panels : Math.ceil(p.panels / 2), small ? 0.07 : 0.11, small ? 0.045 : 0.065, S);
    k.box(p.foot + 0.5, DEEP, p.foot + 0.5, 0, y0 - DEEP / 2, 0, STEEL.concrete, { skip: 'b' });
    if (!small) ladder(k, [p.foot / 2 + 0.12, y0 + 1.4, 0], [p.top / 2 + 0.12, arm - 0.1, 0], FINE ? 14 : 0, S, true);
  }
  // The cross arm, haunched at the mast; the struts and the maintenance beam over it
  const t = small ? 0.16 : 0.3;
  k.box(p.gauge - 0.5, t, t * 1.1, 0, arm, 0, A);
  if (!small) k.box(1.5, t * 0.8, t * 1.3, 0, arm - t * 0.75, 0, A, { skip: 't' });
  for (const e of [-1, 1]) {
    k.bar([e * G * 0.5, arm, 0], [e * G * 0.84, hi, 0], t * 0.62, t * 0.75, A);
    k.box(0.12, 0.2, small ? 0.5 : 0.9, e * (G - 0.2), arm + 0.06, 0, A); // (what carries the rollers)
    if (small) continue;
    // the walkway beside the rollers and its rail
    const wx = e * (G - 0.52);
    k.box(0.5, 0.05, FINE ? 4.0 : 3.0, wx, arm - 0.24, 0, STEEL.grate);
    const rx = e * (G - 0.78);
    for (const z of [-1.9, -0.7, 0.7, 1.9]) k.bar([rx, arm - 0.24, z], [rx, arm + 0.72, z], 0.035, 0.035, A);
    for (const d of [-1, 1]) { k.bar([rx, arm + 0.72, d * 0.7], [rx, arm + 0.72, d * 1.9], 0.035, 0.035, A); k.bar([rx, arm + 0.28, d * 0.7], [rx, arm + 0.28, d * 1.9], 0.025, 0.025, A); }
  }
  k.box(p.gauge * 0.96, t * 0.6, t * 0.62, 0, hi, 0, A);
  if (p.mast === 'lattice' && !small) for (const e of [-1, 1]) k.bar([e * 0.12, arm, 0], [e * G * 0.42, hi, 0], 0.09, 0.09, A); // (the truss of the photographs)
  for (const e of [-1, 1]) k.box(0.07, small ? 0.1 : 0.24, 0.07, e * G * 0.93, hi + (small ? 0.08 : 0.16), 0, A);
  // The number on both sides
  const nx = small ? 0.17 : 0.27, ny = y0 + p.h * (small ? 0.62 : 0.55), nz = p.mast === 'tube' ? 0.43 : (p.foot + (p.top - p.foot) * 0.55) / 2 + 0.07;
  const U = [[0, 1 - 880 / 1024], [51 / 1024, 1 - 880 / 1024], [51 / 1024, 1 - 832 / 1024], [0, 1 - 832 / 1024]];
  for (const e of [-1, 1]) k.face([[-nx * e, ny - nx, nz * e], [nx * e, ny - nx, nz * e], [nx * e, ny + nx, nz * e], [-nx * e, ny + nx, nz * e]], plate, U);
  // The mat round the foot comes last: left out in summer (`solid`: the index up to it)
  k.solid = k.index.length;
  if (p.pad) {
    const seg = p.mast === 'tube' ? (FINE ? 14 : 8) : 4, f = p.mast === 'tube' ? 0 : 0.125, r = p.mast === 'tube' ? 0.95 : p.foot * 0.78, /* (the riders on a T-bar pass 0.6 m from its middle) */ c = Array.from({ length: seg }, (_, i) => { const q = (i / seg + f) * Math.PI * 2; return [Math.sin(q), Math.cos(q)]; });
    const R = [[-0.8, r * 1.12], [0.35, r], [small ? 2.1 : 1.95, r * (small ? 0.86 : 0.72)], [small ? 2.15 : 2.0, r * 0.4]];
    for (let i = 0; i < 3; i++) for (let j = 0; j < seg; j++) { const a = c[j], b = c[(j + 1) % seg], at = (q, [y, q1]) => [q[0] * q1, y0 + y, q[1] * q1]; k.face([at(a, R[i]), at(b, R[i]), at(b, R[i + 1]), at(a, R[i + 1])], p.pad); }
  }
  return k;
}

function ladder(k, a, b, rungs, m, side = false) {
  const o = side ? [0, 0, 0.19] : [0.19, 0, 0], at = (p, s) => p.map((v, i) => v + o[i] * s), L = (t, s) => at(a.map((v, i) => v + (b[i] - v) * t), s);
  for (const s of [-1, 1]) k.bar(at(a, s), at(b, s), 0.045, 0.045, m);
  for (let i = 1; i <= rungs; i++) k.face([L(i / (rungs + 1), -1), L(i / (rungs + 1), 1), L(i / (rungs + 1), 1).map((v, c) => (c === 1 ? v + 0.05 : v)), L(i / (rungs + 1), -1).map((v, c) => (c === 1 ? v + 0.05 : v))], m).face([L(i / (rungs + 1), 1), L(i / (rungs + 1), -1), L(i / (rungs + 1), -1).map((v, c) => (c === 1 ? v + 0.05 : v)), L(i / (rungs + 1), 1).map((v, c) => (c === 1 ? v + 0.05 : v))], m);
}
// A square lattice mast from y0 (side `a`) to y1 (side `b`): four corner posts, a zigzag on each side
function lattice(k, a, b, y0, y1, n, post, brace, m, level = false) {
  const C = [[-1, 1], [1, 1], [1, -1], [-1, -1]], at = (i, t) => { const s = (a + (b - a) * t) / 2, [x, z] = C[i % 4]; return [x * s, y0 + (y1 - y0) * t, z * s]; };
  // (the panels shorten upwards with the width: the zigzag keeps its slope)
  const T = [0]; for (let j = 0; j < n; j++) T.push(T[j] + (a + (b - a) * (j / n)) + 0.35 * a);
  const u = T.map((v) => v / T[n]);
  for (let i = 0; i < 4; i++) {
    k.bar(at(i, 0), at(i, 1), post, post, m);
    for (let j = 0; j < n; j++) {
      k.bar(at(i + (j % 2), u[j]), at(i + 1 - (j % 2), u[j + 1]), brace, brace, m);
      if (level) k.bar(at(i, u[j + 1]), at(i + 1, u[j + 1]), brace, brace, m);
    }
  }
}

// (its beam carries a walkway with a railing; the rollers hang under it by the ropes, 4 m to either side)
function portal(p, k, near) {
  const y0 = -p.h - 1.4, y = 0.75, x = 6.2, S = p.steel, r = near ? 0.13 : 0.12, sides = near ? (FINE ? 8 : 5) : 3;
  k.box(2 * x + 0.8, 0.3, 0.34, 0, y, 0, S);
  if (!near) { for (const e of [-1, 1]) for (const d of [-1, 1]) k.bar([e * x, y, 0], [e * x, y0, d * 1.7], 0.24, 0.24, S); return k; }
  for (const e of [-1, 1]) {
    for (const d of [-1, 1]) { k.tube([[e * x, y - 0.05, d * 0.1], [e * x, y0, d * 1.9]], r, S, { sides }); k.box(0.8, 1.6, 0.8, e * x, y0 + 0.75, d * 1.8, STEEL.concrete, { skip: 'b' }); }
    k.bar([e * x, y - 3.4, -0.85], [e * x, y - 3.4, 0.85], 0.1, 0.1, S);
    k.tube([[0, y - 0.05, 0], [e * 2.6, y0, 0]], r, S, { sides }); k.box(0.8, 1.6, 0.8, e * 2.5, y0 + 0.75, 0, STEEL.concrete, { skip: 'b' }); // (the V in the middle)
    for (const s of [-1, 1]) k.box(0.1, 0.62, 0.5, e * 4 + s * 1.12, y - 0.42, 0, S);
  }
  k.box(2 * x, 0.05, 0.6, 0, y + 0.2, 0.42, STEEL.grate);
  for (let i = 0; i <= 8; i++) k.bar([-x + (i * 2 * x) / 8, y + 0.2, 0.7], [-x + (i * 2 * x) / 8, y + 1.2, 0.7], 0.04, 0.04, STEEL.galv);
  for (const h of [0.7, 1.2]) k.bar([-x, y + h, 0.7], [x, y + h, 0.7], 0.04, 0.04, STEEL.galv);
  ladder(k, [x + 0.3, y0 + 2, 0], [x + 0.3, y, 0], FINE ? 12 : 0, S, true);
  const U = [[0, 1 - 880 / 1024], [51 / 1024, 1 - 880 / 1024], [51 / 1024, 1 - 832 / 1024], [0, 1 - 832 / 1024]];
  for (const e of [-1, 1]) k.face([[-0.2 * e, y - 0.2, 0.2 * e], [0.2 * e, y - 0.2, 0.2 * e], [0.2 * e, y + 0.2, 0.2 * e], [-0.2 * e, y + 0.2, 0.2 * e]], plate, U);
  k.solid = k.index.length;
  return k;
}

function tower(p, k, near) {
  const y0 = -p.h, neck = -9, S = p.steel, G = p.gauge / 2, arm = -0.9;
  if (!near) {
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.bar([a * 3.4, y0 - 1.5, b * 3.4], [a * 0.95, arm, b * 0.95], 0.34, 0.34, S);
    k.box(p.gauge + 0.8, 0.5, 1.8, 0, arm, 0, S);
    k.box(2.6, 0.2, 2.6, 0, neck, 0, S, { skip: 'tb' });
    return k;
  }
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.box(1.6, 3.2, 1.6, a * 3.4, y0 - 1.0, b * 3.4, STEEL.concrete, { skip: 'b' });
  const body = (a, b, y, y1, n, post, br, level) => lattice(k, a, b, y, y1, n, post, br, S, level);
  body(6.8, 2.0, y0 + 0.4, neck, FINE ? 6 : 4, 0.26, 0.13, FINE);
  body(2.0, 1.8, neck, arm, FINE ? 6 : 4, 0.2, 0.1, false);
  // The arms: a truss of two beams, the saddles the track ropes lie in, the platforms with their rails, the haul rope's rollers
  for (const z of [-0.8, 0.8]) { k.box(p.gauge + 1.2, 0.34, 0.24, 0, arm + 0.15, z, p.arm); k.box(p.gauge * 0.6, 0.16, 0.16, 0, 1.5, z, p.arm); }
  for (const e of [-1, 1]) {
    for (const z of [-0.8, 0.8]) { k.bar([e * 0.9, arm - 1.8, z], [e * (G - 0.4), arm, z], 0.16, 0.16, p.arm); k.bar([e * 0.9, 1.5, z], [e * (G - 0.2), arm + 0.2, z], 0.12, 0.12, p.arm); }
    for (const x of [-0.35, 0.35]) for (const d of [-1, 1]) k.bar([e * G + x, -0.1, 0], [e * G + x, -0.42, d * 2.4], 0.14, 0.22, STEEL.galv, { caps: true });
    k.box(0.9, 0.5, 0.5, e * G, arm + 0.45, 0, STEEL.dark);
    const ox = e * (G + 0.95);
    k.box(0.6, 0.05, 4.4, ox, arm - 0.05, 0, STEEL.grate);
    for (const z of [-2.1, 0, 2.1]) k.bar([ox + e * 0.28, arm, z], [ox + e * 0.28, arm + 1, z], 0.04, 0.04, STEEL.galv);
    for (const y of [0.5, 1]) k.bar([ox + e * 0.28, arm + y, -2.1], [ox + e * 0.28, arm + y, 2.1], 0.03, 0.03, STEEL.galv);
  }
  ladder(k, [3.45, y0 + 1, 0], [1.05, neck, 0], FINE ? 16 : 0, S, true);
  const U = [[0, 1 - 880 / 1024], [51 / 1024, 1 - 880 / 1024], [51 / 1024, 1 - 832 / 1024], [0, 1 - 832 / 1024]];
  for (const e of [-1, 1]) k.face([[-0.5 * e, neck + 1.2, 1.03 * e], [0.5 * e, neck + 1.2, 1.03 * e], [0.5 * e, neck + 2.2, 1.03 * e], [-0.5 * e, neck + 2.2, 1.03 * e]], plate, U);
  k.solid = k.index.length;
  return k;
}

/** Half a train of rollers from the pylon's middle out along +z, under the rope or over it ('hold') */
export const TRAIN = { half: 2.0, radius: 0.2 };
export function trainKit(kind, small = false) {
  const k = new Kit(), e = kind === 'hold' ? 1 : -1, r = small ? 0.14 : TRAIN.radius, y = e * (r + 0.03), n = small ? 2 : 4, step = small ? 0.42 : 0.47;
  for (let i = 0; i < n; i++) k.wheel([0, y, 0.24 + i * step], 0.05, r, STEEL.rubber, { seg: FINE ? 10 : 6, side: STEEL.rim });
  // the rockers: a pair of wheels on each, the pairs on a beam
  for (let i = 0; i < n; i += 2) k.box(0.15, 0.09, step + 0.1, 0, y + e * 0.02, 0.24 + (i + 0.5) * step, STEEL.galv);
  if (!small) k.box(0.1, 0.12, step * 2 + 0.2, 0, y + e * 0.2, 0.24 + 1.5 * step, STEEL.galv);
  k.bar([0, e < 0 ? -0.55 : 0.55, 0], [0, y + e * 0.18, 0.24 + (n - 1) * step * 0.5], 0.09, 0.09, STEEL.galv);
  return k;
}
