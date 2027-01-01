// js/terrain-around.js — the ground outside the mapped area: the height of the relief js/surroundings.js draws there
// (data/davos-surroundings.bin, a ring at 64 m and one at 256 m), on the very triangles it draws. Without it a place off
// the grid had the height of the grid's nearest edge: the railway to Arosa and the roads out of the valley lay up to 350 m
// over or under the land one sees.
// The file's numbers are read where they lie (int16), nothing is unpacked: 1.3 MB, which the surroundings are built from too.
// The mapped area (`hole`, the terrain grid) is a rectangle or, with `fields` (js/terrain-grid.js), some of its squares of 512 m.
import { cellOn, cellAt } from './terrain-grid.js';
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
/** Whether (x, z) lies in the area `hole` or on its edge / in it and not on its edge */
export const onHole = (hole, x, z) => (hole.fields ? cellAt(hole, x, z) >= 0 : x >= hole.minX - 0.01 && x <= hole.maxX + 0.01 && z >= hole.minZ - 0.01 && z <= hole.maxZ + 0.01);
export const insideHole = (hole, x, z) => {
  if (!hole.fields) return x > hole.minX + 0.01 && x < hole.maxX - 0.01 && z > hole.minZ + 0.01 && z < hole.maxZ - 0.01;
  const i = Math.round((x - hole.minX) / hole.cell), j = Math.round((z - hole.minZ) / hole.cell);
  return cellOn(hole, i, j) && cellOn(hole, i - 1, j) && cellOn(hole, i, j - 1) && cellOn(hole, i - 1, j - 1);
};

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
  const none = () => 0, midRaw = (x, z) => sample(mid, x, z, grid, inner, none); // (the outer ring's nodes are lowered once, as all are)
  return (x, z) => (within(mid, x, z) ? sample(mid, x, z, grid, inner) : sample(far, x, z, mid, midRaw));
}
