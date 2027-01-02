// js/terrain-around.js — the ground outside the mapped area: the height of the relief js/surroundings.js draws there
// (data/davos-surroundings.bin, a ring at 64 m and one at 256 m), on the very triangles it draws. Without it a place off
// the grid had the height of the grid's nearest edge: the railway to Arosa and the roads out of the valley lay up to 350 m
// over or under the land one sees.
// The file's numbers are read where they lie (int16), nothing is unpacked: 1.3 MB, which the surroundings are built from too.
// The mapped area (`hole`, the terrain grid) is a rectangle or, with `fields` (js/terrain-grid.js), some of its squares of 512 m.
import { SEAM, cellAt } from './terrain-grid.js';
const EARTH_RADIUS = 6371000, REFRACTION = 0.13;

/** How far the Earth's curvature (less refraction) lowers the relief at (x, z), `inner` m and less from the middle not at all */
export const curvatureDrop = (x, z, inner) => {
  const d = Math.max(0, Math.hypot(x, z) - inner);
  return (d * d * (1 - REFRACTION)) / (2 * EARTH_RADIUS);
};

/** How far out the land is level: to the mapped area's farthest corner, or the relief met it up to 0.9 m too low there */
export const levelRadius = (grid) => Math.hypot(Math.max(-grid.minX, grid.maxX), Math.max(-grid.minZ, grid.maxZ));

/** The mapped area `hole` ({ minX, maxX, minZ, maxZ }) in a ring's cells */
export const ringHole = ({ cell, minX, minZ }, hole) => ({
  i0: Math.round((hole.minX - minX) / cell), i1: Math.round((hole.maxX - minX) / cell), j0: Math.round((hole.minZ - minZ) / cell), j1: Math.round((hole.maxZ - minZ) / cell)
});
/** Whether cell (i, j) of a ring lies in the area `hole` that is drawn in more detail */
export function ringInHole(ring, hole) {
  const { i0, i1, j0, j1 } = ringHole(ring, hole), F = hole.fields, q = F && (F.n * hole.cell) / ring.cell;
  return (i, j) => i >= i0 && i < i1 && j >= j0 && j < j1 && (!F || F.on[Math.floor((j - j0) / q) * F.nx + Math.floor((i - i0) / q)] === 1);
}
/**
 * The relief's cells along the map's edge are drawn SEAM x SEAM times finer (js/terrain-grid.js), and bent: on the edge they take the mapped ground's own
 * heights, which gives way to the relief's plain triangle towards the cell's other side. With straight lines from node to
 * node there, every 64 m, an upright wall closed the gap to the ground inside: up to 57 m high across a ravine.
 */
/** Cell (i, j)'s sides on the map's edge as bits: 1 its left, 2 its right, 4 its upper (smaller z), 8 its lower one; 0 for the others. inHole: ringInHole() */
export const seamSides = (inHole, i, j) => (inHole(i, j) ? 0 : (inHole(i - 1, j) ? 1 : 0) | (inHole(i + 1, j) ? 2 : 0) | (inHole(i, j - 1) ? 4 : 0) | (inHole(i, j + 1) ? 8 : 0));

/**
 * Where a ring is cut into tiles (js/surroundings.js, tools/fetch-swissimage-around.mjs): each axis at a rectangular hole's edges,
 * then into near-equal runs of `tile` cells at most; round fields, whose outline no straight cuts follow, every `tile` cells (a
 * tile leaves out the cells in the map, so its edges must lie on the fields').
 */
export function ringCuts(ring, hole, tile = 96) {
  const { i0, i1, j0, j1 } = ringHole(ring, hole), cuts = (n, a, b) => {
    const out = [0];
    for (const [p, q] of hole.fields ? [[0, n]] : [[0, a], [a, b], [b, n]]) {
      const parts = Math.ceil((q - p) / tile);
      for (let k = 1; k <= parts; k++) out.push(Math.round(p + ((q - p) * k) / parts));
    }
    return [...new Set(out)].sort((p, q) => p - q);
  };
  return { xs: cuts(ring.cols - 1, i0, i1), zs: cuts(ring.rows - 1, j0, j1) };
}
/** Whether (x, z) lies in the area `hole` or on its edge */
export const onHole = (hole, x, z) => (hole.fields ? cellAt(hole, x, z) >= 0 : x >= hole.minX - 0.01 && x <= hole.maxX + 0.01 && z >= hole.minZ - 0.01 && z <= hole.maxZ + 0.01);

function rings(buffer) {
  const out = [];
  for (let at = 0; at < buffer.byteLength;) {
    const view = new DataView(buffer, at), cols = view.getUint16(4, true), rows = view.getUint16(6, true), cell = view.getFloat32(8, true), minX = view.getFloat32(12, true), minZ = view.getFloat32(16, true);
    out.push({ cols, rows, cell, minX, minZ, maxX: minX + (cols - 1) * cell, maxZ: minZ + (rows - 1) * cell, scale: view.getFloat32(20, true), raw: new Int16Array(buffer, at + 24, cols * rows) });
    at += 24 + cols * rows * 2;
  }
  return out;
}

/**
 * The height outside `grid` (js/terrain-grid.js), a function of (x, z). `inner(x, z)`: the grid's own surface; the ring's
 * nodes on its edge take it (the mapped ground and the relief meet there), those of the outer ring on the inner one's edge that one's.
 */
export function heightAround(grid, buffer, inner) {
  const [mid, far] = rings(buffer), level = levelRadius(grid), within = (g, x, z) => x >= g.minX && x <= g.maxX && z >= g.minZ && z <= g.maxZ;
  const sample = (g, x, z, hole, holeAt, drop = curvatureDrop) => {
    const u = Math.max(0, Math.min(g.cols - 1, (x - g.minX) / g.cell)), v = Math.max(0, Math.min(g.rows - 1, (z - g.minZ) / g.cell));
    const i = Math.min(g.cols - 2, Math.floor(u)), j = Math.min(g.rows - 2, Math.floor(v)), fu = u - i, fv = v - j;
    const node = (a, b) => {
      const nx = g.minX + (i + a) * g.cell, nz = g.minZ + (j + b) * g.cell;
      return (onHole(hole, nx, nz) ? holeAt(nx, nz) : g.raw[(j + b) * g.cols + i + a] * g.scale) - drop(nx, nz, level);
    };
    const h00 = node(0, 0), h11 = node(1, 1);
    if (fu >= fv) { const h10 = node(1, 0); return h00 + fu * (h10 - h00) + fv * (h11 - h10); }
    const h01 = node(0, 1);
    return h00 + fv * (h01 - h00) + fu * (h11 - h01);
  };
  // (on the map's edge: js/surroundings.js draws the same triangles)
  const inMap = ringInHole(mid, grid), last = { cols: mid.cols - 2, rows: mid.rows - 2 };
  const nodeOf = (i, j) => { const x = mid.minX + i * mid.cell, z = mid.minZ + j * mid.cell; return (onHole(grid, x, z) ? inner(x, z) : mid.raw[j * mid.cols + i] * mid.scale) - curvatureDrop(x, z, level); };
  const seam = (x, z) => {
    const u = (x - mid.minX) / mid.cell, v = (z - mid.minZ) / mid.cell, i = Math.min(last.cols, Math.floor(u)), j = Math.min(last.rows, Math.floor(v)), sides = seamSides(inMap, i, j);
    if (!sides) return null;
    const h00 = nodeOf(i, j), h10 = nodeOf(i + 1, j), h01 = nodeOf(i, j + 1), h11 = nodeOf(i + 1, j + 1);
    // (how far the mapped ground is off the straight line between the nodes, at the k-th part of a side)
    const off = (k, a, b, px, pz, dx, dz) => (k === 0 || k === SEAM ? 0 : inner(mid.minX + (px + dx * k / SEAM) * mid.cell, mid.minZ + (pz + dz * k / SEAM) * mid.cell) - curvatureDrop(mid.minX + (px + dx * k / SEAM) * mid.cell, mid.minZ + (pz + dz * k / SEAM) * mid.cell, level) - a - (b - a) * k / SEAM);
    const at = (a, b) => {
      const s = a / SEAM, t = b / SEAM;
      let h = s >= t ? h00 + s * (h10 - h00) + t * (h11 - h10) : h00 + t * (h01 - h00) + s * (h11 - h01);
      if (sides & 1 && a < SEAM) h += off(b, h00, h01, i, j, 0, 1) * (1 - s);
      if (sides & 2 && a > 0) h += off(b, h10, h11, i + 1, j, 0, 1) * s;
      if (sides & 4 && b < SEAM) h += off(a, h00, h10, i, j, 1, 0) * (1 - t);
      if (sides & 8 && b > 0) h += off(a, h01, h11, i, j + 1, 1, 0) * t;
      return h;
    };
    const p = (u - i) * SEAM, q = (v - j) * SEAM, a = Math.min(SEAM - 1, Math.floor(p)), b = Math.min(SEAM - 1, Math.floor(q)), fu = p - a, fv = q - b, c00 = at(a, b), c11 = at(a + 1, b + 1);
    if (fu >= fv) { const c10 = at(a + 1, b); return c00 + fu * (c10 - c00) + fv * (c11 - c10); }
    const c01 = at(a, b + 1);
    return c00 + fv * (c01 - c00) + fu * (c11 - c01);
  };
  const none = () => 0, midRaw = (x, z) => sample(mid, x, z, grid, inner, none); // (the outer ring's nodes are lowered once, as all are)
  return (x, z) => (within(mid, x, z) ? seam(x, z) ?? sample(mid, x, z, grid, inner) : sample(far, x, z, mid, midRaw));
}
