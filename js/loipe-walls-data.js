// js/loipe-walls-data.js
// Where the walls of broken snow stand along the Loipen (js/loipe-walls.js draws them). Pure, tests/loipe-walls.test.mjs.

import { closedUp } from './loipe-narrows.js';

export const WALL = { length: 2.4, height: 0.34, out: 0.28 }; // m: a piece, its crest, its middle outside the trail's edge
const CELL = 60;

/** The trails' segments by square: { trails, cells: Map 'i,j' → [segment] } */
export function trailGrid(trails) {
  const cells = new Map();
  trails.forEach((trail, t) => {
    let s = 0;
    for (let i = 2; i < trail.pts.length; i += 2) {
      const [ax, az, bx, bz] = trail.pts.slice(i - 2, i + 2), len = Math.hypot(bx - ax, bz - az);
      if (len < 0.05) continue;
      const seg = { t, ax, az, ux: (bx - ax) / len, uz: (bz - az) / len, len, s, half: trail.half };
      s += len;
      const pad = trail.half + 1;
      for (let u = Math.floor((Math.min(ax, bx) - pad) / CELL); u <= Math.floor((Math.max(ax, bx) + pad) / CELL); u++) for (let v = Math.floor((Math.min(az, bz) - pad) / CELL); v <= Math.floor((Math.max(az, bz) + pad) / CELL); v++) {
        const key = `${u},${v}`;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(seg);
      }
    }
  });
  return { trails, cells };
}

/** Whether (x, z) lies on a trail, or within `gap` m of its edge */
export function onTrail(grid, x, z, gap = 0) {
  for (const q of grid.cells.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) || []) {
    const a = Math.max(0, Math.min(q.len, (x - q.ax) * q.ux + (z - q.az) * q.uz));
    if (Math.hypot(x - q.ax - q.ux * a, z - q.az - q.uz * a) < closedUp(q.half, q.half, q.ax + q.ux * a, q.az + q.uz * a) + gap) return true;
  }
  return false;
}

/** The pieces within `far` m of (x, z), the nearest first: { x, z, cx, cz (the trail's middle there), ux, uz (its way), side, shape } */
export function wallSites(grid, x, z, far) {
  const found = [], seen = new Set();
  for (let u = Math.floor((x - far) / CELL); u <= Math.floor((x + far) / CELL); u++) for (let v = Math.floor((z - far) / CELL); v <= Math.floor((z + far) / CELL); v++) {
    for (const q of grid.cells.get(`${u},${v}`) || []) {
      if (seen.has(q)) continue;
      seen.add(q);
      // (at whole steps of the trail's length, so that the pieces stay where they are)
      for (let k = Math.ceil(q.s / WALL.length); k * WALL.length < q.s + q.len; k++) {
        const a = k * WALL.length - q.s, cx = q.ax + q.ux * a, cz = q.az + q.uz * a;
        for (const side of [1, -1]) {
          const o = (closedUp(q.half, q.half, cx, cz) + WALL.out) * side, px = cx - q.uz * o, pz = cz + q.ux * o, d = Math.hypot(px - x, pz - z);
          if (d > far || onTrail(grid, px, pz, WALL.out - 0.1)) continue; // (not into a trail that joins, nor in the inside of a bend)
          found.push({ x: px, z: pz, cx, cz, ux: q.ux, uz: q.uz, side, shape: (k * 7 + (side > 0 ? 0 : 1) + q.t) >>> 0, d });
        }
      }
    }
  }
  return found.sort((a, b) => a.d - b.d);
}
