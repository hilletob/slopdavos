// The side valleys' houses (js/swissbuildings3d.js bakeTile): outside the town of Davos Platz and Dorf the streamed
// swissBUILDINGS3D houses take the Walser look — dark, weathered log upper storeys over a whitewashed or rubble-stone
// ground floor, small windows in white frames, shutters, flower boxes; barns and stables dark log on a stone base — and
// the small ones whose survey has only a flat roof (Davos' 2014 capture: mostly flat, even where the house has a pitched
// one) get a low saddle roof along their longer side with deep eaves. Pure maths, no three.js (tests/rural-houses.test.mjs).
import { FACADE } from './gwr.js';

// The town: a capsule along the valley from the Spital end of Davos Platz to the lake end of Davos Dorf (world frame,
// js/davos-frame.js: x east, z south). Within CORE_INNER of its axis everything stays town; beyond CORE_OUTER all is
// rural; in between a growing share of the houses (by each one's random number). Frauenkirch, Clavadel, Glaris,
// Monstein, Wiesen, Sertig, Dischma, the Flüela valley, Wolfgang and Laret all lie well outside.
export const TOWN_AXIS = Object.freeze({ ax: -1250, az: 1050, bx: 1250, bz: -2050 });
export const CORE_INNER = 600, CORE_OUTER = 950;
// The flag added to the facade kind in aStyle.z for the shader (kinds are 0–8)
export const RURAL_FLAG = 16;

/** Distance (m) from (x, z) to the town's axis */
export function townDistance(x, z) {
  const { ax, az, bx, bz } = TOWN_AXIS, dx = bx - ax, dz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}

/** How rural (x, z) is: 0 in town, 1 in the side valleys, smooth in between */
export function ruralness(x, z) {
  const t = Math.max(0, Math.min(1, (townDistance(x, z) - CORE_INNER) / (CORE_OUTER - CORE_INNER)));
  return t * t * (3 - 2 * t);
}

/** Whether a building centred at (x, z) with the random number `rand` in [0, 1) takes the rural look */
export const isRural = (x, z, rand) => rand < ruralness(x, z);

/**
 * The facade kind of a rural building: the register's or the photographs' kind, leaning to the farmhouse.
 * `kind` (js/gwr.js FACADE), `height` (m, foot to top: the roof and, on a slope, the downhill plinth included),
 * `area` (m², its roof seen from above), `rand` in [0, 1), `plastered`: street-level images say plaster (keeps a town
 * house), `hinted`: a look read from photos (kept as it is).
 */
export function ruralKind(kind, height, area, rand, { plastered = false, hinted = false } = {}) {
  if (hinted || height > 18.5 || area > 600) return kind;
  switch (kind) {
    case FACADE.UNKNOWN:
      // (no register entry: a small low one is a barn or stable, the rest farmhouses)
      return area < 90 && height < 8.5 && rand < 0.75 ? FACADE.BARN : FACADE.CHALET;
    case FACADE.CHALET: return kind;
    case FACADE.TOWNHOUSE: return plastered || rand > 0.85 ? kind : FACADE.CHALET; // (a few modern plastered ones)
    case FACADE.SHOPS: return plastered || rand > 0.7 ? kind : FACADE.CHALET; // (the inn: a farmhouse too)
    // (the register's "partly residential" farm buildings and small works in a hamlet: farmhouses, the school too)
    case FACADE.PLAIN: return !plastered && height < 15 && rand < 0.75 ? FACADE.CHALET : kind;
    case FACADE.SHED: return height < 12.5 && rand < 0.8 ? FACADE.BARN : kind; // (Ställe registered as stores)
    default: return kind;
  }
}

// --- Rectangles -------------------------------------------------------------------------------------------------------

/** Convex hull of [x, z] points (counter-clockwise in x/z, monotone chain) */
export function convexHull(points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [], upper = [];
  for (const q of p) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 1e-9) lower.pop(); lower.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 1e-9) upper.pop(); upper.push(q); }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}

/**
 * The smallest rectangle round [x, z] points (one side along a hull edge): { cx, cz (centre), ux, uz (unit, along the
 * longer side), hl, hw (half length, half width; hl >= hw), area }, or null for fewer than three distinct points
 */
export function minAreaRect(points) {
  const hull = convexHull(points);
  if (hull.length < 3) return null;
  let best = null;
  for (let i = 0; i < hull.length; i++) {
    const a = hull[i], b = hull[(i + 1) % hull.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 1e-6) continue;
    const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
    let s0 = Infinity, s1 = -Infinity, t0 = Infinity, t1 = -Infinity;
    for (const [x, z] of hull) {
      const s = x * ux + z * uz, t = -x * uz + z * ux;
      if (s < s0) s0 = s; if (s > s1) s1 = s; if (t < t0) t0 = t; if (t > t1) t1 = t;
    }
    const area = (s1 - s0) * (t1 - t0);
    if (!best || area < best.area) {
      const sc = (s0 + s1) / 2, tc = (t0 + t1) / 2;
      best = { cx: sc * ux - tc * uz, cz: sc * uz + tc * ux, ux, uz, hl: (s1 - s0) / 2, hw: (t1 - t0) / 2, area };
    }
  }
  if (best && best.hw > best.hl) { // the longer side along u
    const { ux, uz, hl, hw } = best;
    Object.assign(best, { ux: -uz, uz: ux, hl: hw, hw: hl });
  }
  return best;
}

// --- The saddle roof --------------------------------------------------------------------------------------------------

/**
 * Which flat-roofed buildings get a saddle roof: rural, small (roof area ≤ 400 m², at most 14 m tall), one flat roof
 * level at the top, no surveyed pitched roof to speak of, and a footprint that fills its rectangle.
 * `b`: { flatArea, pitchedArea (m², seen from above), flatSpread (m, the flat roof's height range), height, rect (from
 * minAreaRect, or null), topGap (m, building top minus flat roof) }
 */
export function wantsSaddleRoof(b) {
  if (!b.rect || b.rect.hw < 1.6 || b.rect.hl > 30) return false;
  if (b.flatArea < 18 || b.flatArea > 400 || b.height > 14 || b.height < 2.5) return false;
  if (b.pitchedArea > 0.15 * (b.flatArea + b.pitchedArea)) return false; // (a real roof in the survey)
  if (b.flatSpread > 0.6 || b.topGap > 0.4) return false; // (stepped roofs, a tower, a chimney block)
  return b.flatArea / b.rect.area >= 0.8; // (L-shapes and courtyards keep their flat roofs)
}

/** The roof's measures for a rectangle and a random number: pitch (rad), eave and gable overhangs, slab thickness (m) */
export function roofParams(rect, rand) {
  const pitch = (20 + rand * 9) * Math.PI / 180;
  // (a barn's eaves less deep; never more than half the house's width)
  const eave = Math.min(0.8 + rand * 0.5, rect.hw * 0.45), gable = Math.min(0.6 + rand * 0.4, rect.hl * 0.25);
  return { pitch, eave, gable, thick: 0.22 };
}

/**
 * A low saddle roof over `rect` (minAreaRect) whose walls end at height `y`: the ridge along the longer side, eaves
 * overhanging by `eave`, the gables by `gable`. Two closed solids, each wound counter-clockwise seen from outside:
 *  - the roof slab: the chevron section (its underside through the wall tops) swept over the length with overhangs;
 *  - the gable infill: the triangle between the wall tops and the underside, flush with the end walls.
 * Returns { positions: Float32Array (x, y, z per vertex, three per triangle), part: Uint8Array per triangle
 * (0 slab top, 1 slab underside / eave edge / gable edge, 2 gable infill end, 3 gable infill hidden), ridge (m above y) }
 */
export function saddleRoof(rect, y, { pitch = 0.42, eave = 1, gable = 0.7, thick = 0.22 } = {}) {
  const { cx, cz, ux, uz, hl, hw } = rect;
  const k = Math.tan(pitch), th = thick / Math.cos(pitch);
  // (s along the ridge, t across, h up) -> world; right-handed like the world (u × w = up)
  const P = (s, t, h) => [cx + ux * s + uz * t, y + h, cz + uz * s - ux * t];
  const T = hw + eave, S = hl + gable;
  const yb = (t) => k * (hw - Math.abs(t)); // underside (through the wall tops at |t| = hw)
  const out = [], part = [];
  const tri = (a, b, c, p) => { out.push(...P(...a), ...P(...b), ...P(...c)); part.push(p); };
  const quad = (a, b, c, d, p) => { tri(a, b, c, p); tri(a, c, d, p); };
  // Slab section, counter-clockwise in (t, h): eave left bottom, eave right bottom ... as a ring
  const sec = [[-T, yb(-T)], [0, yb(0)], [T, yb(T)], [T, yb(T) + th], [0, yb(0) + th], [-T, yb(-T) + th]];
  const secPart = [1, 1, 1, 0, 0, 1]; // edge i (sec[i] -> sec[i + 1]): underside, underside, eave edge, top, top, eave edge
  sweep(sec, secPart, -S, S, 1);
  // Gable infill: wall tops to the underside, over the house's own length
  const gab = [[-hw, 0], [hw, 0], [0, yb(0)]];
  sweep(gab, [3, 3, 3], -hl, hl, 2);
  return { positions: new Float32Array(out), part: Uint8Array.from(part), ridge: yb(0) + th };

  // A prism: the section ring (counter-clockwise in t, h) from s0 to s1; caps triangulated as a fan from the section's
  // reflex-safe vertex 1 (the chevron's inner corner sees every other vertex)
  function sweep(ring, edgePart, s0, s1, capPart) {
    const n = ring.length;
    for (let i = 0; i < n; i++) {
      const [t0, h0] = ring[i], [t1, h1] = ring[(i + 1) % n];
      quad([s0, t0, h0], [s0, t1, h1], [s1, t1, h1], [s1, t0, h0], edgePart[i]);
    }
    for (let i = 2; i < n; i++) {
      const a = ring[1], b = ring[i], c = ring[(i + 1) % n];
      tri([s1, ...a], [s1, ...b], [s1, ...c], capPart); // the cap at s1 (facing +s)
      tri([s0, ...a], [s0, ...c], [s0, ...b], capPart); // the cap at s0 (facing -s)
    }
  }
}

/** Unit normal of triangle i in a positions array (three vertices of x, y, z) */
export function triangleNormal(pos, i) {
  const o = i * 9;
  const ax = pos[o + 3] - pos[o], ay = pos[o + 4] - pos[o + 1], az = pos[o + 5] - pos[o + 2];
  const bx = pos[o + 6] - pos[o], by = pos[o + 7] - pos[o + 1], bz = pos[o + 8] - pos[o + 2];
  const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, L = Math.hypot(nx, ny, nz);
  return L > 0 ? [nx / L, ny / L, nz / L] : [0, 0, 0];
}
