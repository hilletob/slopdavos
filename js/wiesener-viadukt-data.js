import { DAVOS_DATA } from './davos-geodata.js';

// The Wiesener Viadukt of the Rhaetian Railway (Davos – Filisur, 1909): the highest and longest stone arch bridge of the
// RhB, 210 m long, the rails 88.9 m over the Landwasser, a main arch of 55 m and six side arches of 20 m, two on the
// Filisur side (west) and four on the Wiesen side (east), on slender, battered piers, its western arches on a curve.
// Built of limestone masonry (the arches' rings over a concrete core), a walkway on the south side towards Filisur.
// Pure data and functions here (js/wiesener-viadukt.js builds it), shared with the tests.
//
// The line: the OpenStreetMap way "Wiesner Viadukt" (narrow_gauge, bridge=viaduct, w31961398), which swissTLM3D's
// Eisenbahnnetz agrees with to a metre or two (its bridge runs 210 m from LV95 2773867.4 / 1173944.0). Its deck heights
// are the surveyed ones (tools/fetch-bridge-decks.mjs, swissSURFACE3D: 1189.6 m a.s.l. at the west end, 1196.4 m at the
// east end, 35 ‰ as the RhB has it), the very heights the rails, the overhead line and the trains follow (js/terrain.js
// deckHeight): the masonry's top is laid on them, so the track lies exactly on the viaduct. The walkway follows the
// footpath's own surveyed deck (w38021440, 2.4–3.3 m south of the track, 0.2–0.8 m below the rails).
//
// Distances `s` run along the way from its western end (s = 0, LV95 2773867.5 / 1173943.5) to the east (216 m, the
// bridgehead at the meadow below the station Davos Wiesen); offsets `o` are across, positive to the south (the left of
// the way's direction, the walkway's side).

export const RAIL_WAY = 'w31961398';
export const PATH_WAY = 'w38021440';

// The masonry's width (the arches' barrels and the spandrel walls), the deck slab's edges, the walkway's
export const WIDTH = 4.2;
export const DECK = { north: -2.45, walkway: 2.05, edge: 3.75, slab: 0.75, curb: 0.2, walkSlab: 0.35 };
// The railings: steel, 1.0 m over their curbs; the north one over the track's curb, the south one along the walkway's edge
export const RAILING = { north: -2.3, south: 3.62, height: 1.0, post: 2.0 };
// The batter of the piers (horizontal per vertical, each side): along the bridge and across it
export const BATTER = { along: 1 / 30, across: 1 / 24 };

// The arches from west to east: [from, to] in s, and their rise; `crown`: the crown's intrados under the rails
export const ARCHES = [
  { name: 'W1', from: 4, to: 24, rise: 10, crown: 2.0, ring: 0.9 },
  { name: 'W2', from: 27.5, to: 47.5, rise: 10, crown: 2.0, ring: 0.9 },
  { name: 'main', from: 53, to: 108, rise: 25, crown: 3.0, ring: 1.6 },
  { name: 'E1', from: 113.5, to: 133.5, rise: 10, crown: 2.0, ring: 0.9 },
  { name: 'E2', from: 137, to: 157, rise: 10, crown: 2.0, ring: 0.9 },
  { name: 'E3', from: 160.5, to: 180.5, rise: 10, crown: 2.0, ring: 0.9 },
  { name: 'E4', from: 184, to: 204, rise: 10, crown: 2.0, ring: 0.9 }
];
// The abutments: the masonry down into the slopes at either end (the west one a few metres back into the cutting)
export const ABUTMENTS = [{ from: -6, to: 4 }, { from: 204, to: 216 }];
// The piers between the arches (each one from the end of an arch to the start of the next)
export const PIERS = ARCHES.slice(1).map((a, i) => ({ from: ARCHES[i].to, to: a.from, main: a.name === 'main' || ARCHES[i].name === 'main' }));

// --- The line ------------------------------------------------------------------------------------------------------------
function polyline(flat, ys) {
  const pts = [], cum = [0];
  // (y read from the way's ys when asked: js/terrain.js sets the rail deck's ends on the track's bed once it loads)
  for (let i = 0; i < flat.length; i += 2) pts.push({ x: flat[i], z: flat[i + 1], get y() { return ys ? ys[i / 2] : 0; } });
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
  return { pts, cum, len: cum[cum.length - 1] };
}
function findWay(list, id, test) {
  return list.find((r) => r.id === id) || list.find(test) || null;
}

const railWay = findWay(DAVOS_DATA.railways || [], RAIL_WAY, (r) => r.bridge && /Wiesn?er Viadukt/i.test(r.name || ''));
const pathWay = railWay ? findWay(DAVOS_DATA.roads || [], PATH_WAY, (r) => r.bridge && r.kind === 'path' && Array.isArray(r.ys) &&
  Math.hypot(r.pts[0] - railWay.pts[0], r.pts[1] - railWay.pts[1]) < 8) : null;

/** The viaduct's line (null when the map has no such way): { pts, cum, len } with the surveyed deck heights */
export const LINE = railWay && Array.isArray(railWay.ys) ? polyline(railWay.pts, railWay.ys) : null;
const PATH = pathWay ? polyline(pathWay.pts, pathWay.ys) : null;
/** The OpenStreetMap ids of the bridge ways the viaduct carries (js/city-grid.js leaves their generic slabs, parapets and piers out) */
export const VIADUCT_WAYS = new Set([railWay?.id, pathWay?.id].filter(Boolean));

// The point at s along a polyline (extended straight beyond its ends) and the height there
function along(line, s) {
  const { pts, cum, len } = line;
  let i = 1;
  if (s >= len) i = pts.length - 1;
  else while (i < pts.length - 1 && cum[i] < s) i++;
  const a = pts[i - 1], b = pts[i], seg = cum[i] - cum[i - 1] || 1e-6, t = (s - cum[i - 1]) / seg;
  const tc = Math.max(0, Math.min(1, t));
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, y: a.y + (b.y - a.y) * tc };
}

/** The frame at s: the centreline's point, its unit tangent (tx, tz; smoothed over ±3 m round the way's bends) and the
 *  unit normal to the south (nx, nz: the left of the way's direction), and the rails' deck height y */
export function frameAt(s) {
  const p = along(LINE, s), a = along(LINE, s - 3), b = along(LINE, s + 3);
  const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
  const tx = dx / l, tz = dz / l;
  return { x: p.x, z: p.z, y: along(LINE, Math.max(0, Math.min(LINE.len, s))).y, tx, tz, nx: -tz, nz: tx };
}
/** The world point at s along, o across (to the south), height y */
export function place(s, o, y) {
  const f = frameAt(s);
  return [f.x + f.nx * o, y, f.z + f.nz * o];
}
/** The rails' deck height at s (the surveyed deck, constant beyond the ends) */
export const deckAt = (s) => along(LINE, Math.max(0, Math.min(LINE.len, s))).y;

/** The walkway's height at s: the footpath's surveyed deck where it runs beside the track (else 0.4 m under the rails) */
export function walkwayAt(s) {
  if (!PATH) return deckAt(s) - 0.4;
  const f = frameAt(s), x = f.x + f.nx * 2.8, z = f.z + f.nz * 2.8;
  let best = Infinity, y = NaN;
  const { pts } = PATH;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], ex = b.x - a.x, ez = b.z - a.z, L2 = ex * ex + ez * ez || 1e-9;
    const t = Math.max(0, Math.min(1, ((x - a.x) * ex + (z - a.z) * ez) / L2));
    const d = Math.hypot(a.x + ex * t - x, a.z + ez * t - z);
    if (d < best) { best = d; y = a.y + (b.y - a.y) * t; }
  }
  // (the walkway never stands over the rails, and not more than a metre under them)
  return Math.max(deckAt(s) - 1, Math.min(deckAt(s), best < 6 ? y : deckAt(s) - 0.4));
}

// --- The arches ----------------------------------------------------------------------------------------------------------
/** An arch's springing (the height its intrados starts from at both ends): its crown under the rails at mid-span, less its rise */
export function springOf(arch) {
  return deckAt((arch.from + arch.to) / 2) - arch.crown - arch.rise;
}
/** The intrados of `arch` at s (a semicircle for the side arches, a semi-ellipse for the main arch), or NaN outside it */
export function intrados(arch, s) {
  const half = (arch.to - arch.from) / 2, u = (s - (arch.from + arch.to) / 2) / half;
  if (u < -1 || u > 1) return NaN;
  return springOf(arch) + arch.rise * Math.sqrt(Math.max(0, 1 - u * u));
}
/** A pier's top: the lower of the two springings it carries */
export function pierTop(i) {
  return Math.min(springOf(ARCHES[i]), springOf(ARCHES[i + 1]));
}

/**
 * The bottom of the masonry along the bridge, as samples { s, b } from west to east (two at the same s where it steps):
 * the arches' intrados, the piers' tops (the piers themselves go down to the ground on their own), and the abutments'
 * foot `abutmentFoot(s)` (the ground, less a margin).
 */
export function bottomSamples(abutmentFoot, step = 1) {
  const out = [];
  const push = (s, b) => out.push({ s, b });
  const [west, east] = ABUTMENTS;
  for (let s = west.from; s < west.to; s += step) push(s, abutmentFoot(s));
  push(west.to, abutmentFoot(west.to));
  ARCHES.forEach((arch, i) => {
    // (finer near the springings, where the circle turns steep)
    const n = Math.max(12, Math.round((arch.to - arch.from) / step * 1.2));
    for (let k = 0; k <= n; k++) {
      const u = -Math.cos((Math.PI * k) / n), s = (arch.from + arch.to) / 2 + u * (arch.to - arch.from) / 2;
      push(s, intrados(arch, s));
    }
    if (i < PIERS.length) {
      const p = PIERS[i], top = pierTop(i);
      push(p.from, top);
      push(p.to, top);
    }
  });
  push(east.from, abutmentFoot(east.from));
  for (let s = east.from + step; s < east.to; s += step) push(s, abutmentFoot(s));
  push(east.to, abutmentFoot(east.to));
  return out;
}

/** The ring (pairs [x, z]) round the viaduct's footprint, `pad` metres out from the masonry: no tree grows in it */
export function footprintRing(pad = 3) {
  const left = [], right = [];
  for (let s = ABUTMENTS[0].from; s <= ABUTMENTS[1].to + 1e-6; s += 4) {
    const p = place(s, -WIDTH / 2 - pad - 1, 0), q = place(s, DECK.edge + pad, 0);
    left.push([p[0], p[2]]); right.push([q[0], q[2]]);
  }
  return [...left, ...right.reverse()];
}
