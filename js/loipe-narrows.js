// js/loipe-narrows.js
// Where a Loipe goes through an underpass narrower than it is groomed (js/subways-data.js `trail`: the two ends of the opening on its
// line): it closes up before it, both classic tracks and the skating lane between them, and opens out again behind it. For whoever draws
// the trail (js/loipen.js, js/loipe-walls.js, js/snow-surface.js) and whoever skis it (js/cross-country-routes.js). Pure, tests/loipe-narrows.test.mjs.
import { SUBWAYS } from './subways-data.js';

const BEFORE = 14, EDGE = 0.06; // m: along the way in which it closes up; between its edge and the wall
// (a trail for both styles, js/loipen.js LAYOUT: the classic track's zone keeps its width, or its grooves would close up too)
const WIDE = [0, 2.25, 2.95, 3.25];
export const NARROWS = SUBWAYS.filter((s) => s.trail).map(({ trail: [[ax, az], [bx, bz]], legs: [leg] }) => {
  const len = Math.hypot(bx - ax, bz - az), half = leg.half - EDGE;
  return { ax, az, ux: (bx - ax) / len, uz: (bz - az) / len, len, half, tight: [0, half - 0.9, half - 0.2, half], minX: Math.min(ax, bx) - 20, maxX: Math.max(ax, bx) + 20, minZ: Math.min(az, bz) - 20, maxZ: Math.max(az, bz) + 20 };
});

/** The narrows near (x, z) and how far the trail is closed up there: 1 in the opening, 0 from BEFORE m outside it; null: none */
export function narrowAt(x, z) {
  for (const n of NARROWS) {
    if (x < n.minX || x > n.maxX || z < n.minZ || z > n.maxZ) continue;
    const along = (x - n.ax) * n.ux + (z - n.az) * n.uz, a = Math.max(0, Math.min(n.len, along)), d = Math.hypot(x - n.ax - n.ux * a, z - n.az - n.uz * a);
    // (beside the way in the opening it is as closed up as in its middle)
    const out = along >= 0 && along <= n.len ? Math.max(0, d - 4) : d, t = 1 - Math.min(1, out / BEFORE);
    if (t > 0) return { ...n, k: t * t * (3 - 2 * t) };
  }
  return null;
}
/** What lies `offset` m beside the middle of a trail `half` m wide to either side, at the place (x, z) of its middle */
export function closedUp(offset, half, x, z) {
  const n = narrowAt(x, z);
  if (!n || half <= n.half) return offset;
  const o = Math.abs(offset), scale = half / WIDE[3];
  let i = 1; while (i < 3 && o > WIDE[i] * scale) i++;
  const a = WIDE[i - 1] * scale, b = WIDE[i] * scale, to = n.tight[i - 1] + ((o - a) / (b - a)) * (n.tight[i] - n.tight[i - 1]);
  return Math.sign(offset) * (o + (to - o) * n.k);
}
/** The places across a trail of `width` m (-1 … 1) between which closedUp() runs straight */
export const ACROSS = [-1, -WIDE[2] / WIDE[3], -WIDE[1] / WIDE[3], WIDE[1] / WIDE[3], WIDE[2] / WIDE[3], 1];
