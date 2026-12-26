import { DAVOS_DATA } from './davos-geodata.js';

// js/loipe-paths.js
// The Loipen as the groomer drives them: OpenStreetMap's lines with their corners rounded, for whoever draws them
// (js/loipen.js) and whoever skis along them (js/cross-country.js). Pure, tests/loipe-paths.test.mjs.

const REACH = 9, SHARE = 0.46, STRAIGHT = 0.05; // m from the corner at most, as a share of the shorter side; rad: no corner

/** A flat line [x, z, …] with its corners rounded; its ends stay where they are, and the corners `fixed(x, z)` holds */
export function roundCorners(pts, fixed = () => false) {
  const n = pts.length / 2, out = [pts[0], pts[1]];
  for (let i = 1; i < n - 1; i++) {
    const [ax, az, x, z, bx, bz] = pts.slice(i * 2 - 2, i * 2 + 4), la = Math.hypot(ax - x, az - z), lb = Math.hypot(bx - x, bz - z);
    if (la < 0.05 || lb < 0.05) continue;
    const turn = Math.abs(Math.atan2((x - ax) * (bz - z) - (z - az) * (bx - x), (x - ax) * (bx - x) + (z - az) * (bz - z)));
    if (turn < STRAIGHT || fixed(x, z)) { out.push(x, z); continue; }
    const d = Math.min(REACH, SHARE * Math.min(la, lb)), px = x + ((ax - x) / la) * d, pz = z + ((az - z) / la) * d, qx = x + ((bx - x) / lb) * d, qz = z + ((bz - z) / lb) * d;
    const steps = Math.max(2, Math.min(8, Math.ceil(turn / 0.14)));
    for (let k = 0; k <= steps; k++) { const t = k / steps, u = 1 - t; out.push(u * u * px + 2 * u * t * x + t * t * qx, u * u * pz + 2 * u * t * z + t * t * qz); }
  }
  out.push(pts.at(-2), pts.at(-1));
  return out;
}

// (where trails meet the lines stay as mapped: the skiers' lanes join there, js/cross-country-routes.js)
const JUNCTION = 45, ends = (DAVOS_DATA.loipen || []).flatMap(({ pts }) => [[pts[0], pts[1]], [pts.at(-2), pts.at(-1)]]);
const atJunction = (x, z) => ends.some(([ex, ez]) => Math.hypot(ex - x, ez - z) < JUNCTION);
export const LOIPEN = (DAVOS_DATA.loipen || []).map((t) => ({ ...t, pts: roundCorners(t.pts, atJunction) }));
