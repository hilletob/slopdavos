// The terrain height grid (data/davos-terrain.bin, written by tools/build-davos-terrain.mjs) and its exact surface.
// Pure functions shared by the data tools and the browser: no I/O here.
//
// The surface is piecewise planar: every grid cell is split into two triangles along the diagonal from node (i, j) to
// node (i + 1, j + 1). The rendered terrain mesh uses the same triangulation, so groundHeight() is exactly the height
// of the drawn ground.

// The fine level (grid.fine, optional: the file's 'FIN1' section, tools/build-davos-terrain.mjs fineLevel): some cells
// are split R × R finer, in the same diagonal direction, the fine vertices carrying a residual over the 8 m surface
// (zero at the cell's corners, unless every cell round the node is fine). The coarse diagonal runs along fine diagonals, so the surface stays planar per fine
// triangle. Residuals belong to vertices: a vertex shared by two cells has the same residual in both, and a cell drawn
// coarse has none on its edges, so fine and coarse cells meet without cracks. { R, mask (a bit per cell), slot (cell ->
// offset into res), res (Float32Array, (R + 1)² per cell, rows of z), cuts }.
//
// The cuts (fine.cuts, optional: the 'CUT2' section after the fine level's): the fine cells retaining walls run through
// (tools/street-walls.mjs, js/street-walls.js), one or two of them. A wall crosses such a cell as a chord, from where it
// enters the cell to where it leaves (the point shared with the wall's next cell, so that the two cut alike); the chords
// part the cell into regions (by the side of each chord a point lies on), and each region has a surface of its own,
// residuals as the fine level's: the ground at a wall's foot on one side of its chord, the ground at its top on the
// other, so that the ground steps vertically along the wall instead of banking across the cell. A vertex has in its own
// region's surface the residual it has in `res` (what the cells round it draw), so the cut cells meet their
// neighbours without cracks; where a wall ends the surfaces on its two sides meet. Map cell -> { k, chords: [{ ax, az,
// bx, bz, left (whether the wall's top lies to the left of a→b), wall, seq (the cell's place along it), kind }], at
// (the offset of its surfaces in fine.cutRes: one per region, (R + 1)² each, the region's index a bit per chord, set
// on the chord's left) }.
//
// The channels (grid.channels, optional: the 'CHN1' section after those): the streams' beds cut into this surface
// (js/channels.js). gridHeight() and gridNormal() have them in; plainHeight() is the surface without.
//
// The fields (grid.fields, optional: a file beginning 'ZTR2' instead of 'ZTR1'): the mapped area is not the whole rectangle
// but some of its squares of `n` cells (js/davos-frame.js FIELDS); only their nodes and one more all round are in the file.
// { n, nx, nz, on (a byte per field, row after row) }. Off them the ground is the relief drawn round the map (grid.around).
import { IntMap } from './int-map.js';
/** How many times finer the relief round the map is drawn in its cells along the map's edge (js/terrain-around.js seamSides) */
export const SEAM = 8;
import { decodeChannels, indexChannels, channelHeight, inChannel } from './channels.js';
export const WALL_KINDS = ['concrete', 'rubble', 'rock'];
export function parseTerrain(buffer) {
  const view = new DataView(buffer);
  const magic = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3));
  if (magic !== 'ZTR1' && magic !== 'ZTR2') throw new Error(`not a terrain grid (${magic})`);
  const cols = view.getUint16(4, true), rows = view.getUint16(6, true);
  const cell = view.getFloat32(8, true), minX = view.getFloat32(12, true), minZ = view.getFloat32(16, true);
  const scale = view.getFloat32(20, true);
  const heights = new Float32Array(cols * rows);
  let fields = null, at = 24;
  if (magic === 'ZTR2') {
    fields = { n: view.getUint16(24, true), nx: view.getUint16(26, true), nz: view.getUint16(28, true), on: null };
    fields.on = new Uint8Array(buffer.slice(30, 30 + fields.nx * fields.nz));
    at = 30 + fields.nx * fields.nz + (fields.nx * fields.nz & 1);
    const raw = new Int16Array(buffer, at, (buffer.byteLength - at) >> 1);
    let n = 0;
    storedNodes(fields, cols, rows, (k0, k1) => { for (let k = k0; k < k1; k++) heights[k] = raw[n++] * scale; });
    at += n * 2;
  } else {
    const raw = new Int16Array(buffer, 24, cols * rows);
    for (let i = 0; i < heights.length; i++) heights[i] = raw[i] * scale;
    at += cols * rows * 2;
  }
  const grid = { cols, rows, cell, minX, minZ, maxX: minX + (cols - 1) * cell, maxZ: minZ + (rows - 1) * cell, heights, fields, fine: null, channels: null };
  if (buffer.byteLength >= at + 10 && String.fromCharCode(view.getUint8(at), view.getUint8(at + 1), view.getUint8(at + 2), view.getUint8(at + 3)) === 'FIN1') {
    const R = view.getUint16(at + 4, true), count = view.getUint32(at + 6, true), V = (R + 1) * (R + 1);
    at += 10;
    const fine = { R, mask: new Uint8Array((cols * rows + 7) >> 3), slot: new IntMap(count), res: new Float32Array(count * V) };
    for (let c = 0; c < count; c++) {
      const k = view.getUint32(at + c * 4, true);
      fine.mask[k >> 3] |= 1 << (k & 7);
      fine.slot.set(k, c * V);
    }
    at += count * 4;
    for (let v = 0; v < count * V; v++) fine.res[v] = view.getInt16(at + v * 2, true) / 100;
    at += count * V * 2;
    grid.fine = fine;
    if (buffer.byteLength >= at + 8 && String.fromCharCode(view.getUint8(at), view.getUint8(at + 1), view.getUint8(at + 2), view.getUint8(at + 3)) === 'CUT2') {
      const n = view.getUint32(at + 4, true), vals = [];
      at += 8;
      fine.cuts = new Map(); fine.cutMask = new Uint8Array(fine.mask.length);
      for (let c = 0; c < n; c++) {
        const k = view.getUint32(at, true), m = view.getUint8(at + 4), chords = [];
        at += 5;
        for (let i = 0; i < m; i++, at += 20) {
          chords.push({
            ax: view.getFloat32(at, true), az: view.getFloat32(at + 4, true), bx: view.getFloat32(at + 8, true), bz: view.getFloat32(at + 12, true),
            wall: view.getUint16(at + 16, true), seq: view.getUint16(at + 18, true) & 0x3fff, left: !!(view.getUint16(at + 18, true) & 0x4000)
          });
        }
        const kinds = view.getUint8(at);
        chords.forEach((ch, i) => { ch.kind = WALL_KINDS[(kinds >> (i * 2)) & 3] || 'concrete'; });
        at += 1;
        fine.cuts.set(k, { k, chords, at: vals.length });
        fine.cutMask[k >> 3] |= 1 << (k & 7);
        for (let v = 0; v < (V << m); v++) vals.push(view.getInt16(at + v * 2, true) / 100);
        at += (V << m) * 2;
      }
      fine.cutRes = Float32Array.from(vals);
    }
  }
  const channels = decodeChannels(view, at);
  if (channels) grid.channels = indexChannels(grid, channels);
  return grid;
}

/** Calls `run(k0, k1)` for every stretch of nodes [k0, k1) a file with `fields` holds, row after row: the fields' and one more all round */
export function storedNodes({ n, nx, nz, on }, cols, rows, run) {
  for (let j = 0; j < rows; j++) {
    const f0 = Math.max(0, Math.floor((j - 2) / n)), f1 = Math.min(nz - 1, Math.floor((j + 1) / n));
    let from = -1, to = -1;
    for (let f = 0; f < nx; f++) {
      if (!on[f0 * nx + f] && !on[f1 * nx + f]) continue;
      const a = Math.max(0, f * n - 1), b = Math.min(cols, (f + 1) * n + 2);
      if (a > to) { if (from >= 0) run(j * cols + from, j * cols + to); from = a; }
      to = b;
    }
    if (from >= 0) run(j * cols + from, j * cols + to);
  }
}
/** Whether cell (i, j) of `grid` is mapped */
export const cellOn = ({ fields: F, cols, rows }, i, j) => i >= 0 && j >= 0 && i < cols - 1 && j < rows - 1 && (!F || F.on[Math.floor(j / F.n) * F.nx + Math.floor(i / F.n)] === 1);
/** The mapped cell (x, z) lies in, or on whose edge, as its index; -1: off the map */
export function cellAt(grid, x, z) {
  const { cols, rows, cell, minX, minZ, fields } = grid, u = (x - minX) / cell, v = (z - minZ) / cell;
  if (!(u >= 0 && v >= 0 && u <= cols - 1 && v <= rows - 1)) return -1;
  let i = Math.floor(u), j = Math.floor(v);
  if (i >= cols - 1) i = cols - 2;
  if (j >= rows - 1) j = rows - 2;
  if (!fields || cellOn(grid, i, j)) return j * cols + i;
  if (u === i && cellOn(grid, i - 1, j)) return j * cols + i - 1;
  if (v === j && cellOn(grid, i, j - 1)) return (j - 1) * cols + i;
  if (u === i && v === j && cellOn(grid, i - 1, j - 1)) return (j - 1) * cols + i - 1;
  return -1;
}

/** Whether (x, z) lies to the left of chord `c` (a → b) */
export const chordLeft = (c, x, z) => (c.bx - c.ax) * (z - c.az) - (c.bz - c.az) * (x - c.ax) > 0;
/** The region of cut `cut` that (x, z) lies in: a bit per chord, set on its left */
export function cutRegion(cut, x, z) {
  let r = 0;
  for (let i = 0; i < cut.chords.length; i++) if (chordLeft(cut.chords[i], x, z)) r |= 1 << i;
  return r;
}
/** The cut through cell k of `grid`, or null */
export function cutOf(grid, k) {
  const f = grid.fine;
  return f && f.cutMask && f.cutMask[k >> 3] & (1 << (k & 7)) ? f.cuts.get(k) : null;
}

/** Whether a fine cell of `grid` overlaps the box (world x0..x1, z0..z1) */
export function fineIn(grid, x0, x1, z0, z1) {
  const f = grid.fine;
  if (!f) return false;
  const { cols, rows, cell, minX, minZ } = grid;
  const i0 = Math.max(0, Math.floor((x0 - minX) / cell)), i1 = Math.min(cols - 2, Math.floor((x1 - minX) / cell));
  const j0 = Math.max(0, Math.floor((z0 - minZ) / cell)), j1 = Math.min(rows - 2, Math.floor((z1 - minZ) / cell));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * cols + i; if (f.mask[k >> 3] & (1 << (k & 7))) return true; }
  return false;
}

/** The offset of cell k's residuals in grid.fine.res, or -1 (a plain cell) */
export function fineSlot(grid, k) {
  const f = grid.fine;
  if (!f || !(f.mask[k >> 3] & (1 << (k & 7)))) return -1;
  return f.slot.get(k);
}

/**
 * Drops the fine level's residuals of the vertices in the box (world x0..x1, z0..z1): where a module reshapes the 8 m
 * nodes at load (a level car park, a lowered forecourt), the surface there is theirs. Every cell holding such a vertex
 * loses it, so neighbours stay crack-free; a cell left with none is drawn plain again.
 */
export function clearFine(grid, x0, x1, z0, z1) {
  const f = grid.fine;
  if (!f) return 0;
  const { cols, cell, minX, minZ } = grid, R = f.R, V = R + 1;
  let cleared = 0;
  // (the cells holding a vertex in the box: a vertex on a cell's line belongs to the cells on both sides of it)
  for (let j = Math.max(0, Math.ceil((z0 - minZ) / cell) - 1); j <= Math.min(grid.rows - 2, Math.floor((z1 - minZ) / cell)); j++) {
    for (let i = Math.max(0, Math.ceil((x0 - minX) / cell) - 1); i <= Math.min(cols - 2, Math.floor((x1 - minX) / cell)); i++) {
      const k = j * cols + i, o = fineSlot(grid, k);
      if (o < 0) continue;
      let any = false;
      for (let b = 0; b <= R; b++) for (let a = 0; a <= R; a++) {
        const x = minX + (i + a / R) * cell, z = minZ + (j + b / R) * cell;
        if (x >= x0 && x <= x1 && z >= z0 && z <= z1) { if (f.res[o + b * V + a]) cleared++; f.res[o + b * V + a] = 0; }
        if (f.res[o + b * V + a]) any = true;
      }
      // (a cut there is gone with it: the cell keeps the surface its vertices' own residuals give)
      if (cutOf(grid, k)) {
        let inBox = false;
        for (let b = 0; b <= R; b++) for (let a = 0; a <= R; a++) {
          const x = minX + (i + a / R) * cell, z = minZ + (j + b / R) * cell;
          if (x >= x0 && x <= x1 && z >= z0 && z <= z1) inBox = true;
        }
        if (inBox) { f.cuts.delete(k); f.cutMask[k >> 3] &= ~(1 << (k & 7)); }
      }
      if (!any && !cutOf(grid, k)) { f.mask[k >> 3] &= ~(1 << (k & 7)); f.slot.delete(k); }
    }
  }
  return cleared;
}

/**
 * Lowers the ground in the box to `limit(x, z)` where it lies higher (Infinity: as it is): the 8 m nodes and the fine level's
 * vertices, each to its own limit. A vertex on the edge of a plain cell stays on that edge, so nothing cracks; the cells a wall
 * cuts keep their shapes. Returns the number of points lowered.
 */
export function lowerGround(grid, x0, x1, z0, z1, limit) {
  const { cols, rows, cell, minX, minZ, heights } = grid, f = grid.fine;
  const i0 = Math.max(1, Math.ceil((x0 - minX) / cell)), i1 = Math.min(cols - 2, Math.floor((x1 - minX) / cell));
  const j0 = Math.max(1, Math.ceil((z0 - minZ) / cell)), j1 = Math.min(rows - 2, Math.floor((z1 - minZ) / cell));
  const R = f?.R || 1, V = R + 1, kept = [];
  // (what the fine cells round the box's nodes stand at now)
  if (f) for (let j = Math.max(0, j0 - 2); j <= Math.min(rows - 2, j1 + 1); j++) for (let i = Math.max(0, i0 - 2); i <= Math.min(cols - 2, i1 + 1); i++) {
    const k = j * cols + i, o = fineSlot(grid, k);
    if (o < 0 || cutOf(grid, k)) continue;
    for (let b = 0; b <= R; b++) for (let a = 0; a <= R; a++) kept.push({ i, j, a, b, at: o + b * V + a, h: coarseAt(grid, i, j, a / R, b / R) + f.res[o + b * V + a] });
  }
  let n = 0;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const k = j * cols + i, top = limit(minX + i * cell, minZ + j * cell);
    // (a node's own residual, where every cell round it is fine, goes with it)
    const o = f ? fineSlot(grid, k) : -1, own = o >= 0 ? f.res[o] : 0;
    if (heights[k] + own > top) { heights[k] = top - own; n++; }
  }
  const plain = (i, j) => i < 0 || j < 0 || fineSlot(grid, j * cols + i) < 0;
  for (const q of kept) {
    const { i, j, a, b } = q, di = a === 0 ? -1 : a === R ? 1 : 0, dj = b === 0 ? -1 : b === R ? 1 : 0;
    if ((di && plain(i + di, j)) || (dj && plain(i, j + dj)) || (di && dj && plain(i + di, j + dj))) continue;
    const top = limit(minX + (i + a / R) * cell, minZ + (j + b / R) * cell);
    if (q.h > top) n++;
    f.res[q.at] = Math.min(q.h, top) - coarseAt(grid, i, j, a / R, b / R);
  }
  return n;
}
function coarseAt({ cols, heights }, i, j, fu, fv) {
  const k = j * cols + i, h00 = heights[k], h10 = heights[k + 1], h01 = heights[k + cols], h11 = heights[k + cols + 1];
  return fu >= fv ? h00 + fu * (h10 - h00) + fv * (h11 - h10) : h00 + fv * (h01 - h00) + fu * (h11 - h01);
}

/** The fine level's residual at (fu, fv) in cell k (offset o), and its slopes per cell along u and v (into `out`) */
function fineResidual(f, o, fu, fv, out, res = f.res) {
  const R = f.R, V = R + 1;
  let a = Math.floor(fu * R), b = Math.floor(fv * R);
  if (a >= R) a = R - 1;
  if (b >= R) b = R - 1;
  const su = fu * R - a, sv = fv * R - b, p = o + b * V + a;
  const r00 = res[p], r10 = res[p + 1], r01 = res[p + V], r11 = res[p + V + 1];
  if (su >= sv) {
    if (out) { out.su = (r10 - r00) * R; out.sv = (r11 - r10) * R; }
    return r00 + su * (r10 - r00) + sv * (r11 - r10);
  }
  if (out) { out.su = (r11 - r01) * R; out.sv = (r01 - r00) * R; }
  return r00 + sv * (r01 - r00) + su * (r11 - r01);
}
const _slope = { su: 0, sv: 0 };

// Height of the triangulated surface of `grid` (a parsed terrain, or any { cols, rows, cell, minX, minZ, heights })
export const gridHeight = (grid, x, z) => gridHeightOn(grid, x, z, x, z);
// The same, where a cut (a retaining wall) runs through the cell: the surface on the side of (sx, sz) (on the wall's line
// itself the side meant, a point a little off it)
export function gridHeightOn(grid, x, z, sx, sz) {
  const C = grid.channels, F = grid.fields, u = (x - grid.minX) / grid.cell, v = (z - grid.minZ) / grid.cell, i = Math.floor(u), j = Math.floor(v);
  if (i >= 0 && j >= 0 && i < grid.cols - 1 && j < grid.rows - 1) {
    const k = j * grid.cols + i;
    if (C && C.mask[k >> 3] & (1 << (k & 7))) {
      const h = channelHeight(grid, k, x, z, (px, pz) => plainHeightOn(grid, px, pz, px, pz));
      if (h === h) return h;
    }
    // (a mapped cell, as nearly all that is asked: what plainHeightOn would come to; three million times while the town is built)
    if (!F || F.on[((j / F.n) | 0) * F.nx + ((i / F.n) | 0)] === 1) return cellHeight(grid, k, u - i, v - j, sx, sz);
  }
  return plainHeightOn(grid, x, z, sx, sz);
}
/** The surface without the streams' channels (level from rim to rim over them) */
export const plainHeight = (grid, x, z) => plainHeightOn(grid, x, z, x, z);
export function plainHeightOn(grid, x, z, sx, sz) {
  const { cols, rows, cell, minX, minZ } = grid;
  let u = (x - minX) / cell, v = (z - minZ) / cell;
  let i, j;
  const on = grid.fields || grid.around ? cellAt(grid, x, z) : 0;
  // (off the map: the relief drawn round it, js/terrain-around.js; a grid without one goes on level from its edge)
  if (on < 0 && grid.around) return grid.around(x, z);
  if (on > 0) { i = on % cols; j = (on - i) / cols; } else {
    u = u < 0 ? 0 : u > cols - 1 ? cols - 1 : u;
    v = v < 0 ? 0 : v > rows - 1 ? rows - 1 : v;
    i = Math.floor(u); j = Math.floor(v);
    if (i >= cols - 1) i = cols - 2;
    if (j >= rows - 1) j = rows - 2;
  }
  return cellHeight(grid, j * cols + i, u - i, v - j, sx, sz);
}
// (at (fu, fv) in cell k)
function cellHeight(grid, k, fu, fv, sx, sz) {
  const { heights, cols } = grid;
  const h00 = heights[k], h10 = heights[k + 1], h01 = heights[k + cols], h11 = heights[k + cols + 1];
  const h = fu >= fv ? h00 + fu * (h10 - h00) + fv * (h11 - h10) : h00 + fv * (h01 - h00) + fu * (h11 - h01);
  const f = grid.fine;
  if (f && f.mask[k >> 3] & (1 << (k & 7))) {
    if (f.cutMask && f.cutMask[k >> 3] & (1 << (k & 7))) {
      const c = f.cuts.get(k), V = (f.R + 1) * (f.R + 1);
      return h + fineResidual(f, c.at + cutRegion(c, sx, sz) * V, fu, fv, null, f.cutRes);
    }
    return h + fineResidual(f, f.slot.get(k), fu, fv, null);
  }
  return h;
}

// Unit normal of the surface triangle under (x, z), written into `out` ({ x, y, z })
export function gridNormal(grid, x, z, out = { x: 0, y: 1, z: 0 }) {
  const { cols, rows, cell, minX, minZ, heights } = grid;
  let u = (x - minX) / cell, v = (z - minZ) / cell;
  if (grid.around && !cellOn(grid, Math.floor(u), Math.floor(v)) && cellAt(grid, x, z) < 0) {
    const e = 0.25, nx = (grid.around(x - e, z) - grid.around(x + e, z)) / (2 * e), nz = (grid.around(x, z - e) - grid.around(x, z + e)) / (2 * e), l = Math.hypot(nx, 1, nz);
    out.x = nx / l; out.y = 1 / l; out.z = nz / l;
    return out;
  }
  u = u < 0 ? 0 : u > cols - 1 ? cols - 1 : u;
  v = v < 0 ? 0 : v > rows - 1 ? rows - 1 : v;
  let i = Math.floor(u), j = Math.floor(v);
  if (i >= cols - 1) i = cols - 2;
  if (j >= rows - 1) j = rows - 2;
  const k = j * cols + i;
  // (in a channel: the slope of its bank, read a few centimetres round the point)
  if (grid.channels && grid.channels.mask[k >> 3] & (1 << (k & 7)) && inChannel(grid, k, x, z)) {
    const e = 0.1, nx = (gridHeight(grid, x - e, z) - gridHeight(grid, x + e, z)) / (2 * e), nz = (gridHeight(grid, x, z - e) - gridHeight(grid, x, z + e)) / (2 * e), l = Math.hypot(nx, 1, nz);
    out.x = nx / l; out.y = 1 / l; out.z = nz / l;
    return out;
  }
  const h00 = heights[k], h10 = heights[k + 1], h01 = heights[k + cols], h11 = heights[k + cols + 1];
  // Slopes dh/dx, dh/dz of the plane through the three corners of the triangle (and of the fine level's, where it is)
  const upper = u - i >= v - j;
  let sx = (upper ? h10 - h00 : h11 - h01) / cell;
  let sz = (upper ? h11 - h10 : h01 - h00) / cell;
  const f = grid.fine;
  if (f && f.mask[k >> 3] & (1 << (k & 7))) {
    const c = f.cutMask && f.cutMask[k >> 3] & (1 << (k & 7)) ? f.cuts.get(k) : null;
    if (c) fineResidual(f, c.at + cutRegion(c, x, z) * (f.R + 1) * (f.R + 1), u - i, v - j, _slope, f.cutRes);
    else fineResidual(f, f.slot.get(k), u - i, v - j, _slope);
    sx += _slope.su / cell; sz += _slope.sv / cell;
  }
  const n = Math.hypot(sx, 1, sz);
  out.x = -sx / n; out.y = 1 / n; out.z = -sz / n;
  return out;
}

// Fills the pits of `grid` along `corridors` ([{ pts: flat [x, z, …], half }]), in place: the trenches that a 4 m grid
// turns into lumpy slopes under the streets drawn along them. A node within `half` of a corridor (unless `skip(x, z)`) is
// a pit when it lies `depth` or more under the median of the ground `ring` metres around it (other corridor nodes left
// out, so that the hills over a tunnel stay); the pits, grown by a node so that their slopes go too, are raised by
// harmonic interpolation from the ground around them. With `seeds` ([{ x, z, r }]), only the pits joined (node to node)
// to one within a seed's radius are filled: the trench leading to a tunnel mouth, not the hollows beyond where it ends.
// Returns the number of nodes filled.
export function fillCuts(grid, corridors, { skip = () => false, depth = 0.8, ring = [12, 24], iterations = 400, seeds = null } = {}) {
  const { cols, rows, cell, minX, minZ, heights } = grid;
  const candidate = new Uint8Array(cols * rows);
  let iMin = cols, iMax = -1, jMin = rows, jMax = -1; // (the nodes the corridors reach: the map has five million more)
  for (const { pts, half } of corridors) {
    for (let k = 2; k < pts.length; k += 2) {
      const ax = pts[k - 2], az = pts[k - 1], dx = pts[k] - ax, dz = pts[k + 1] - az, L2 = dx * dx + dz * dz || 1e-9;
      const i0 = Math.max(0, Math.ceil((Math.min(ax, pts[k]) - half - minX) / cell)), i1 = Math.min(cols - 1, Math.floor((Math.max(ax, pts[k]) + half - minX) / cell));
      const j0 = Math.max(0, Math.ceil((Math.min(az, pts[k + 1]) - half - minZ) / cell)), j1 = Math.min(rows - 1, Math.floor((Math.max(az, pts[k + 1]) + half - minZ) / cell));
      iMin = Math.min(iMin, i0); iMax = Math.max(iMax, i1); jMin = Math.min(jMin, j0); jMax = Math.max(jMax, j1);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = minX + i * cell, z = minZ + j * cell, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
        if (!candidate[j * cols + i] && Math.hypot(ax + t * dx - x, az + t * dz - z) <= half && !skip(x, z)) candidate[j * cols + i] = 1;
      }
    }
  }
  const [r0, r1] = ring, reach = Math.ceil(r1 / cell);
  const pit = new Uint8Array(cols * rows);
  const around = [];
  for (let j = jMin; j <= jMax; j++) for (let i = iMin; i <= iMax; i++) {
    const k = j * cols + i;
    if (!candidate[k]) continue;
    around.length = 0;
    for (let dj = -reach; dj <= reach; dj++) for (let di = -reach; di <= reach; di++) {
      const r = Math.hypot(di, dj) * cell, ii = i + di, jj = j + dj;
      if (r >= r0 && r <= r1 && ii >= 0 && jj >= 0 && ii < cols && jj < rows && !candidate[jj * cols + ii]) around.push(heights[jj * cols + ii]);
    }
    if (around.length < 8) continue;
    around.sort((p, q) => p - q);
    if (heights[k] < around[around.length >> 1] - depth) pit[k] = 1;
  }
  if (seeds) {
    const joined = new Uint8Array(cols * rows), stack = [];
    for (const { x, z, r } of seeds) {
      for (let j = Math.max(0, Math.ceil((z - r - minZ) / cell)); j <= Math.min(rows - 1, Math.floor((z + r - minZ) / cell)); j++) {
        for (let i = Math.max(0, Math.ceil((x - r - minX) / cell)); i <= Math.min(cols - 1, Math.floor((x + r - minX) / cell)); i++) {
          const k = j * cols + i;
          if (pit[k] && !joined[k] && Math.hypot(minX + i * cell - x, minZ + j * cell - z) <= r) { joined[k] = 1; stack.push(k); }
        }
      }
    }
    while (stack.length) {
      const k = stack.pop(), i = k % cols, j = (k - i) / cols;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const ii = i + di, jj = j + dj, nk = jj * cols + ii;
        if (ii >= 0 && jj >= 0 && ii < cols && jj < rows && pit[nk] && !joined[nk]) { joined[nk] = 1; stack.push(nk); }
      }
    }
    pit.set(joined);
  }
  const filled = [];
  for (let j = Math.max(1, jMin); j <= Math.min(rows - 2, jMax); j++) for (let i = Math.max(1, iMin); i <= Math.min(cols - 2, iMax); i++) {
    const k = j * cols + i;
    if (pit[k] || (candidate[k] && (pit[k - 1] || pit[k + 1] || pit[k - cols] || pit[k + cols]))) filled.push(k);
  }
  for (let iter = 0; iter < iterations; iter++) {
    for (const k of filled) heights[k] = Math.max(heights[k], (heights[k - 1] + heights[k + 1] + heights[k - cols] + heights[k + cols]) / 4);
  }
  return filled.length;
}

// Splits triangles until no edge is longer than `maxEdge` (in x/z), by bisecting the longest edge, so that a flat layer
// can follow the terrain closely once each vertex is lifted onto it. `positions` is a flat [x, y, z, ...] triangle
// list; returns { positions, weights, sources }: the new triangle list (y interpolated), and for every new vertex the
// barycentric weights (3 per vertex) on the vertices of its source triangle (`sources`: source triangle index per new
// vertex), so that any other attribute can be carried over. `finer` ({ edge, test(x0, x1, z0, z1) }, optional): the
// triangles over which test() holds (the fine level of the terrain under them) are split further, to `edge`.
export function subdivideTriangles(positions, maxEdge, finer = null) {
  // (flat typed buffers, no array per vertex: drapeOverlay splits millions of triangles at the start, and the arrays
  // were most of the start's garbage; the same triangles in the same order as bisecting them one by one)
  const max2 = maxEdge * maxEdge, fine2 = finer ? finer.edge * finer.edge : Infinity;
  let cap = Math.max(64, positions.length * 2), n = 0;
  let outPos = new Float32Array(cap), outW = new Float32Array(cap), outSrc = new Uint32Array(cap / 3);
  const grow = () => {
    cap *= 2;
    const p = new Float32Array(cap), w = new Float32Array(cap), q = new Uint32Array(cap / 3);
    p.set(outPos); w.set(outW); q.set(outSrc);
    outPos = p; outW = w; outSrc = q;
  };
  // the stack: triangles of three vertices of 6 values (x, y, z and the weights on the source's corners)
  let stack = new Float64Array(18 * 64), top = 0;
  const push = (A, B, C) => { // (offsets of three 6-value vertices in `tmp`)
    if (top + 18 > stack.length) { const s = new Float64Array(stack.length * 2); s.set(stack); stack = s; }
    for (let i = 0; i < 6; i++) { stack[top + i] = tmp[A + i]; stack[top + 6 + i] = tmp[B + i]; stack[top + 12 + i] = tmp[C + i]; }
    top += 18;
  };
  const tmp = new Float64Array(24); // a, b, c, m
  for (let t = 0, tri = 0; t < positions.length; t += 9, tri++) {
    for (let k = 0; k < 3; k++) {
      tmp[k * 6] = positions[t + k * 3]; tmp[k * 6 + 1] = positions[t + k * 3 + 1]; tmp[k * 6 + 2] = positions[t + k * 3 + 2];
      tmp[k * 6 + 3] = k === 0 ? 1 : 0; tmp[k * 6 + 4] = k === 1 ? 1 : 0; tmp[k * 6 + 5] = k === 2 ? 1 : 0;
    }
    push(0, 6, 12);
    while (top) {
      top -= 18;
      for (let i = 0; i < 18; i++) tmp[i] = stack[top + i];
      const ab = (tmp[0] - tmp[6]) ** 2 + (tmp[2] - tmp[8]) ** 2, bc = (tmp[6] - tmp[12]) ** 2 + (tmp[8] - tmp[14]) ** 2, ca = (tmp[12] - tmp[0]) ** 2 + (tmp[14] - tmp[2]) ** 2;
      const longest = Math.max(ab, bc, ca);
      if (longest > max2 || (longest > fine2 && finer.test(Math.min(tmp[0], tmp[6], tmp[12]), Math.max(tmp[0], tmp[6], tmp[12]), Math.min(tmp[2], tmp[8], tmp[14]), Math.max(tmp[2], tmp[8], tmp[14])))) {
        // Bisect the longest edge, keeping the winding
        const mid = (P, Q) => { for (let i = 0; i < 6; i++) tmp[18 + i] = (tmp[P + i] + tmp[Q + i]) / 2; };
        if (longest === ab) { mid(0, 6); push(0, 18, 12); push(18, 6, 12); }
        else if (longest === bc) { mid(6, 12); push(0, 6, 18); push(0, 18, 12); }
        else { mid(12, 0); push(0, 6, 18); push(18, 6, 12); }
        continue;
      }
      if (n + 9 > cap) grow();
      for (let k = 0; k < 3; k++) {
        outPos[n] = tmp[k * 6]; outPos[n + 1] = tmp[k * 6 + 1]; outPos[n + 2] = tmp[k * 6 + 2];
        outW[n] = tmp[k * 6 + 3]; outW[n + 1] = tmp[k * 6 + 4]; outW[n + 2] = tmp[k * 6 + 5];
        outSrc[n / 3] = tri;
        n += 3;
      }
    }
  }
  return { positions: outPos.slice(0, n), weights: outW.slice(0, n), sources: outSrc.slice(0, n / 3) };
}

/**
 * Cuts a flat triangle list along the terrain's own triangles (the cells of `grid`, or their R × R fine ones, and their
 * diagonals), so that a layer lifted onto the ground vertex by vertex lies on it everywhere: no crest of the ground
 * comes through between two vertices, no hollow is bridged (subdivideTriangles, which only keeps the edges short, left
 * the streets' edges on a slope nibbled by the meadow). The same output as subdivideTriangles.
 */
// (its buffers are kept between the calls: the town's start cuts ~90,000 pieces)
const S = 6, stages = Array.from({ length: 7 }, () => new Float64Array(S * 12)), counts = new Int32Array(7), kept = new Float64Array(S * 12), whole = new Float64Array(S * 12);
let cutCap = 3 << 12, outPos = new Float32Array(cutCap), outW = new Float32Array(cutCap), outSrc = new Uint32Array(cutCap / 3);
function growCut() {
  cutCap *= 2;
  const p = new Float32Array(cutCap), w = new Float32Array(cutCap), q = new Uint32Array(cutCap / 3);
  p.set(outPos); w.set(outW); q.set(outSrc);
  outPos = p; outW = w; outSrc = q;
}
/** Lets go of them again (14 MB after the start; a street built later needs a fraction) */
export function releaseCutBuffers() {
  cutCap = 3 << 12; outPos = new Float32Array(cutCap); outW = new Float32Array(cutCap); outSrc = new Uint32Array(cutCap / 3);
}
/** Whole numbers for `n` places nearly all of which stay 0: memory only for the stretches of 128 that hold something */
export function sparseArray(Type, n) {
  const parts = new Array((n >> 7) + 1).fill(null);
  return {
    get(k) { const p = parts[k >> 7]; return p === null ? 0 : p[k & 127]; },
    set(k, v) { const p = parts[k >> 7] || (v ? (parts[k >> 7] = new Type(128)) : null); if (p) p[k & 127] = v; }
  };
}
export function cutToGrid(grid, positions) {
  const { cols, rows, cell, minX, minZ, fine, fields } = grid;
  const allOn = (i0, i1, j0, j1) => {
    const N = fields.n;
    for (let j = Math.floor(j0 / N); j <= Math.floor(j1 / N); j++) for (let i = Math.floor(i0 / N); i <= Math.floor(i1 / N); i++) if (!fields.on[j * fields.nx + i]) return false;
    return true;
  };
  let n = 0;
  // polygons of up to 12 corners of 6 values (x, y, z and the weights on the source's corners), one buffer a stage
  // `from` cut to where a·x + b·z + c >= 0, into the next stage; gives back whether anything is left
  const clip = (from, a, b, c) => {
    const P = stages[from], Q = stages[from + 1], m = counts[from];
    let k = 0;
    for (let i = 0; i < m; i++) {
      const p = i * S, q = ((i + 1) % m) * S, dp = a * P[p] + b * P[p + 2] + c, dq = a * P[q] + b * P[q + 2] + c;
      if (dp >= 0) { for (let v = 0; v < S; v++) Q[k * S + v] = P[p + v]; k++; }
      if ((dp > 0 && dq < 0) || (dp < 0 && dq > 0)) { const t = dp / (dp - dq); for (let v = 0; v < S; v++) Q[k * S + v] = P[p + v] + (P[q + v] - P[p + v]) * t; k++; }
    }
    counts[from + 1] = k;
    return k > 2;
  };
  const emit = (stage, tri) => {
    const P = stages[stage], m = counts[stage];
    for (let i = 2; i < m; i++) {
      const b = (i - 1) * S, c = i * S;
      if (Math.abs((P[b] - P[0]) * (P[c + 2] - P[2]) - (P[b + 2] - P[2]) * (P[c] - P[0])) < 2e-6) continue; // (a sliver of nothing)
      if (n + 9 > cutCap) growCut();
      for (let e = 0; e < 3; e++) {
        const o = e === 0 ? 0 : e === 1 ? b : c;
        outPos[n] = P[o]; outPos[n + 1] = P[o + 1]; outPos[n + 2] = P[o + 2];
        outW[n] = P[o + 3]; outW[n + 1] = P[o + 4]; outW[n + 2] = P[o + 5];
        outSrc[n / 3] = tri;
        n += 3;
      }
    }
  };
  const isFine = (k) => fine && fine.mask[k >> 3] & (1 << (k & 7));
  for (let t = 0, tri = 0; t < positions.length; t += 9, tri++) {
    const P = stages[0];
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let k = 0; k < 3; k++) {
      const x = positions[t + k * 3], z = positions[t + k * 3 + 2];
      P[k * S] = x; P[k * S + 1] = positions[t + k * 3 + 1]; P[k * S + 2] = z;
      P[k * S + 3] = k === 0 ? 1 : 0; P[k * S + 4] = k === 1 ? 1 : 0; P[k * S + 5] = k === 2 ? 1 : 0;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
    }
    counts[0] = 3;
    whole.set(P);
    const i0 = Math.floor((x0 - minX) / cell), i1 = Math.floor((x1 - minX) / cell), j0 = Math.floor((z0 - minZ) / cell), j1 = Math.floor((z1 - minZ) / cell);
    if (i0 < 0 || j0 < 0 || i1 > cols - 2 || j1 > rows - 2 || (fields && !allOn(i0, i1, j0, j1))) { // (off the map)
      const C = grid.aroundCell;
      if (!C) { emit(0, tri); continue; }
      // (along the triangles of the relief drawn round it, js/surroundings.js; what lies on the grid as everywhere, below)
      const q = C / cell, mapped = (i, j) => cellOn(grid, i * q, j * q);
      for (let j = Math.floor((z0 - minZ) / C); j <= Math.floor((z1 - minZ) / C); j++) for (let i = Math.floor((x0 - minX) / C); i <= Math.floor((x1 - minX) / C); i++) {
        if (mapped(i, j)) continue;
        // (a few millimetres off the grid's edge: on it a corner would take the ground of the grid, which runs up and down
        // between two of the relief's nodes, and pull a piece of the relief's 64 m down with it)
        const xa = minX + i * C, za = minZ + j * C, e = 0.004;
        const xl = xa + (mapped(i - 1, j) ? e : 0), xh = xa + C - (mapped(i + 1, j) ? e : 0), zl = za + (mapped(i, j - 1) ? e : 0), zh = za + C - (mapped(i, j + 1) ? e : 0);
        if (!clip(0, 1, 0, -xl) || !clip(1, -1, 0, xh) || !clip(2, 0, 1, -zl) || !clip(3, 0, -1, zh)) continue;
        if (!mapped(i - 1, j) && !mapped(i + 1, j) && !mapped(i, j - 1) && !mapped(i, j + 1)) {
          if (clip(4, 1, -1, za - xa)) emit(5, tri);
          if (clip(4, -1, 1, xa - za)) emit(5, tri);
          continue;
        }
        // (a cell on the edge: along its SEAM x SEAM finer ones)
        const m = counts[4], part = C / SEAM;
        kept.set(stages[4]);
        for (let b = 0; b < SEAM; b++) for (let a = 0; a < SEAM; a++) {
          const xs = xa + a * part, zs = za + b * part;
          if (xs > x1 || xs + part < x0 || zs > z1 || zs + part < z0) continue;
          stages[0].set(kept); counts[0] = m;
          if (!clip(0, 1, 0, -xs) || !clip(1, -1, 0, xs + part) || !clip(2, 0, 1, -zs) || !clip(3, 0, -1, zs + part)) continue;
          if (clip(4, 1, -1, zs - xs)) emit(5, tri);
          if (clip(4, -1, 1, xs - zs)) emit(5, tri);
        }
        stages[0].set(whole); counts[0] = 3;
      }
    }
    for (let j = Math.max(0, j0); j <= Math.min(rows - 2, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(cols - 2, i1); i++) {
      if (fields && !cellOn(grid, i, j)) continue;
      const R = isFine(j * cols + i) ? fine.R : 1, step = cell / R, ox = minX + i * cell, oz = minZ + j * cell;
      for (let b = 0; b < R; b++) for (let a = 0; a < R; a++) {
        const xa = ox + a * step, za = oz + b * step;
        if (xa > x1 || xa + step < x0 || za > z1 || za + step < z0) continue;
        if (!clip(0, 1, 0, -xa) || !clip(1, -1, 0, xa + step) || !clip(2, 0, 1, -za) || !clip(3, 0, -1, za + step)) continue;
        if (clip(4, 1, -1, za - xa)) emit(5, tri);
        if (clip(4, -1, 1, xa - za)) emit(5, tri);
      }
    }
  }
  return { positions: outPos.slice(0, n), weights: outW.slice(0, n), sources: outSrc.slice(0, n / 3) };
}

/**
 * Splits a flat triangle list (subdivideTriangles' output: `positions`, `weights`, `sources` per vertex) along the chords
 * of the cuts under it (grid.fine.cuts: the retaining walls), so that a layer draped over a wall's line steps with the
 * ground instead of stretching a slope from its foot to its top across the wall's face. Returns null where no cut lies
 * under the list, else { positions, weights, sources, nudge }: `nudge` (x, z per vertex) a centimetre into the side of
 * the wall a vertex on its line belongs to (zero elsewhere), where the ground under it is to be read.
 */
export function splitAtCuts(grid, positions, weights, sources) {
  const f = grid.fine;
  if (!f || !f.cuts || !f.cuts.size) return null;
  const { cols, rows, cell, minX, minZ } = grid;
  // (nearly every list lies clear of the walls: that is seen without taking it apart)
  let any = false;
  for (let t = 0; t < positions.length && !any; t += 9) {
    const ax = positions[t], bx = positions[t + 3], cx = positions[t + 6], az = positions[t + 2], bz = positions[t + 5], cz = positions[t + 8];
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - minX) / cell)), i1 = Math.min(cols - 2, Math.floor((Math.max(ax, bx, cx) - minX) / cell));
    const j0 = Math.max(0, Math.floor((Math.min(az, bz, cz) - minZ) / cell)), j1 = Math.min(rows - 2, Math.floor((Math.max(az, bz, cz) - minZ) / cell));
    for (let j = j0; j <= j1 && !any; j++) for (let i = i0; i <= i1; i++) if (cutOf(grid, j * cols + i)) { any = true; break; }
  }
  if (!any) return null;
  const P = [], Wt = [], S = [], N = [];
  let split = 0;
  const emit = (v, src) => { P.push(v[0], v[1], v[2]); Wt.push(v[3], v[4], v[5]); S.push(src); N.push(v[6], v[7]); };
  for (let t = 0; t < positions.length; t += 9) {
    const src = sources[t / 3];
    const x0 = Math.min(positions[t], positions[t + 3], positions[t + 6]), x1 = Math.max(positions[t], positions[t + 3], positions[t + 6]);
    const z0 = Math.min(positions[t + 2], positions[t + 5], positions[t + 8]), z1 = Math.max(positions[t + 2], positions[t + 5], positions[t + 8]);
    let cuts = null;
    for (let j = Math.max(0, Math.floor((z0 - minZ) / cell)); j <= Math.min(rows - 2, Math.floor((z1 - minZ) / cell)); j++) {
      for (let i = Math.max(0, Math.floor((x0 - minX) / cell)); i <= Math.min(cols - 2, Math.floor((x1 - minX) / cell)); i++) {
        const c = cutOf(grid, j * cols + i);
        if (c) (cuts ??= []).push(c);
      }
    }
    if (!cuts) { // (as nearly every triangle: taken over without a list for each corner)
      for (let o = t; o < t + 9; o += 3) { P.push(positions[o], positions[o + 1], positions[o + 2]); Wt.push(weights[o], weights[o + 1], weights[o + 2]); S.push(src); N.push(0, 0); }
      continue;
    }
    let pieces = [[0, 1, 2].map((k) => [positions[t + k * 3], positions[t + k * 3 + 1], positions[t + k * 3 + 2], weights[t + k * 3], weights[t + k * 3 + 1], weights[t + k * 3 + 2], 0, 0])];
    for (const c of cuts.flatMap((cut) => cut.chords.map((ch) => ({ ...ch, k: cut.k })))) {
      const dx = c.bx - c.ax, dz = c.bz - c.az, L = Math.hypot(dx, dz) || 1e-9, lx = -dz / L, lz = dx / L;
      const ci = c.k % cols, cj = (c.k - ci) / cols, bx0 = minX + ci * cell - 0.01, bx1 = bx0 + cell + 0.02, bz0 = minZ + cj * cell - 0.01, bz1 = bz0 + cell + 0.02;
      const next = [];
      for (const piece of pieces) {
        const d = piece.map((p) => (p[0] - c.ax) * lx + (p[2] - c.az) * lz);
        if (d.every((v) => v >= -1e-6) || d.every((v) => v <= 1e-6)) { next.push(piece); continue; }
        // (only where the line crosses the piece within the cut's cell: beyond it the wall does not run)
        let inside = false;
        for (let a = 0; a < piece.length; a++) {
          const b = (a + 1) % piece.length;
          if ((d[a] > 0) === (d[b] > 0)) continue;
          const u = d[a] / (d[a] - d[b]), x = piece[a][0] + (piece[b][0] - piece[a][0]) * u, z = piece[a][2] + (piece[b][2] - piece[a][2]) * u;
          if (x >= bx0 && x <= bx1 && z >= bz0 && z <= bz1) inside = true;
        }
        if (!inside) { next.push(piece); continue; }
        split++;
        for (const sign of [1, -1]) {
          const out = [];
          for (let a = 0; a < piece.length; a++) {
            const b = (a + 1) % piece.length, da = d[a] * sign, db = d[b] * sign;
            if (da >= 0) out.push(piece[a]);
            if ((da > 0 && db < 0) || (da < 0 && db > 0)) {
              const u = da / (da - db), v = piece[a].map((q, m) => q + (piece[b][m] - q) * u);
              v[6] = lx * 0.01 * sign; v[7] = lz * 0.01 * sign;
              out.push(v);
            }
          }
          for (let m = 2; m < out.length; m++) next.push([out[0], out[m - 1], out[m]]);
        }
      }
      pieces = next;
    }
    for (const piece of pieces) for (const v of piece) emit(v, src);
  }
  if (!split) return null;
  return { positions: Float32Array.from(P), weights: Float32Array.from(Wt), sources: Uint32Array.from(S), nudge: Float32Array.from(N) };
}

// --- Levels of detail for a block of grid nodes --------------------------------------------------------------------------
// The index lists of a block of (nx + 1) x (nz + 1) nodes (row-major, z rows of x) at coarser and coarser `steps`
// (1: every node; 2: every other one, …), one after the other in a single index array. The block's border keeps every
// node at every level: the cells of a coarse level along it are fanned from their inner corner to the border's nodes,
// so that two neighbouring blocks at any levels share exactly the same edge (no cracks, no skirts). Level 1 uses the
// diagonal of the full grid (gridHeight). `ys`: the nodes' heights, for each level's error (the largest height
// difference at a node between the full grid and the level's surface, the fans counted as plain coarse cells).
// `quantile` < 1: the error is the height difference that this share of the nodes stays within instead (a lone spike
// of a rough relief left out). `secondary(a, b, c)`: full-detail triangles to set aside in a list of their own (the
// lakes), only for step 1.
// `fine(i0, i1, j0, j1)`: whether a coarse level draws these cells in full all the same (something lies on them); the
// coarse cells beside them are fanned to their nodes as along the border.
// `hole(i0, i1, j0, j1)`: whether these cells are left out (they lie in the map, or off it: js/surroundings.js, js/terrain.js);
// the cells beside them keep every node on that side, as along the border. The holes' edges must lie on lines of every step.
// `skip(i, j)`: a single cell drawn by somebody else, in every level (`fine` must be true of it)
// Returns { index (Uint16Array when the nodes allow it), levels: [{ step, start, count, error }], secondary: [] }.
// (the index list grows in a scratch buffer kept between calls: the terrain's ~570 chunks at the start built theirs in
// plain arrays, ~270 MB of garbage)
let levelScratch = new Uint32Array(1 << 16);
/** The value at place k of `a` in order (a is left half sorted: only the part with that place is gone into) */
function ranked(a, k) {
  for (let lo = 0, hi = a.length - 1; lo < hi;) {
    const pivot = a[(lo + hi) >> 1];
    let i = lo, j = hi;
    while (i <= j) {
      while (a[i] < pivot) i++;
      while (a[j] > pivot) j--;
      if (i <= j) { const t = a[i]; a[i] = a[j]; a[j] = t; i++; j--; }
    }
    if (k <= j) hi = j; else if (k >= i) lo = i; else break;
  }
  return a[k];
}
// `view`: the index as a view of that scratch buffer (no copy; valid until the next call: for a caller that only reads it)
export function gridLevels(nx, nz, ys, steps = [1, 2, 4, 8], { secondary = null, quantile = 1, view = false, fine = null, hole = null, skip = null } = {}) {
  const W = nx + 1, at = (i, j) => j * W + i;
  const levels = [], aside = [];
  let out = levelScratch, n = 0;
  const emit = (a, b, c) => {
    if (n + 3 > out.length) { const grown = new Uint32Array(out.length * 2); grown.set(out); out = levelScratch = grown; }
    out[n] = a; out[n + 1] = b; out[n + 2] = c; n += 3;
  };
  const lines = (n, s) => { const l = []; for (let k = 0; k < n; k += s) l.push(k); l.push(n); if (l.length > 2 && n - l[l.length - 2] < s / 2) l.splice(l.length - 2, 1); return l; };
  const push = (a, b, c, step) => { if (step === 1 && secondary && secondary(a, b, c)) aside.push(a, b, c); else emit(a, b, c); };
  const fineCell = (i0, i1, j0, j1, step) => {
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
      if (skip?.(i, j)) continue;
      const a = at(i, j);
      push(a, a + W + 1, a + 1, step); push(a, a + W, a + W + 1, step);
    }
  };
  for (const step of steps) {
    const start = n;
    const xs = lines(nx, step), zs = lines(nz, step);
    let error = 0;
    const errors = quantile < 1 && step > 1 && ys ? new Float32Array(W * (nz + 1)) : null;
    const C = xs.length - 1, R = zs.length - 1, full = (fine || hole) && step > 1 ? new Uint8Array(C * R) : null;
    const isFull = (ci, cj) => full !== null && ci >= 0 && cj >= 0 && ci < C && cj < R && full[cj * C + ci] > 0; // (1: in full, 2: a hole)
    // (the sides of a cell on which every node stays: the block's border, and a neighbour in full)
    const leftOf = (ci, cj) => ci === 0 || isFull(ci - 1, cj), rightOf = (ci, cj) => ci === C - 1 || isFull(ci + 1, cj), below = (ci, cj) => cj === 0 || isFull(ci, cj - 1), above = (ci, cj) => cj === R - 1 || isFull(ci, cj + 1);
    if (full) {
      for (let cj = 0; cj < R; cj++) for (let ci = 0; ci < C; ci++) {
        const cells = [xs[ci], xs[ci + 1], zs[cj], zs[cj + 1]];
        if (hole?.(...cells)) full[cj * C + ci] = 2; else if (fine?.(...cells)) full[cj * C + ci] = 1;
      }
      // (and a cell between two of them, with no corner left to fan from)
      for (let more = true; more;) {
        more = false;
        for (let cj = 0; cj < R; cj++) for (let ci = 0; ci < C; ci++) {
          if (!isFull(ci, cj) && ((leftOf(ci, cj) && rightOf(ci, cj)) || (below(ci, cj) && above(ci, cj)))) { full[cj * C + ci] = 1; more = true; }
        }
      }
    }
    for (let cj = 0; cj + 1 < zs.length; cj++) for (let ci = 0; ci + 1 < xs.length; ci++) {
      const x0 = xs[ci], x1 = xs[ci + 1], z0 = zs[cj], z1 = zs[cj + 1];
      if (full ? full[cj * C + ci] === 2 : hole?.(x0, x1, z0, z1)) continue;
      if (step > 1 && ys) {
        // The level's error over the cell's nodes (its two triangles split along the diagonal)
        const h00 = ys[at(x0, z0)], h10 = ys[at(x1, z0)], h01 = ys[at(x0, z1)], h11 = ys[at(x1, z1)];
        for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) {
          const fu = (i - x0) / (x1 - x0), fv = (j - z0) / (z1 - z0);
          const h = fu >= fv ? h00 + fu * (h10 - h00) + fv * (h11 - h10) : h00 + fv * (h01 - h00) + fu * (h11 - h01);
          const e = Math.abs(ys[at(i, j)] - h);
          if (e > error) error = e;
          if (errors) errors[at(i, j)] = e;
        }
      }
      if (isFull(ci, cj)) { fineCell(x0, x1, z0, z1, step); continue; }
      const left = leftOf(ci, cj), right = rightOf(ci, cj), bottom = below(ci, cj), top = above(ci, cj);
      if (x1 - x0 === 1 && z1 - z0 === 1 || !(left || right || bottom || top)) {
        if (x1 - x0 === 1 && z1 - z0 === 1 && skip?.(x0, z0)) continue;
        const a = at(x0, z0), b = at(x1, z0), c = at(x0, z1), d = at(x1, z1);
        push(a, d, b, step); push(a, c, d, step);
        continue;
      }
      // A border cell: its outline (every node along the block's border, the corners elsewhere), in the triangles' winding
      const ring = [];
      for (let j = z0; j < z1; j++) if (left || j === z0) ring.push(at(x0, j));
      for (let i = x0; i < x1; i++) if (top || i === x0) ring.push(at(i, z1));
      for (let j = z1; j > z0; j--) if (right || j === z1) ring.push(at(x1, j));
      for (let i = x1; i > x0; i--) if (bottom || i === x1) ring.push(at(i, z0));
      // fanned from a corner off the border (none: a cell spanning the block, drawn in full)
      const apex = !left && !bottom ? at(x0, z0) : !left && !top ? at(x0, z1) : !right && !top ? at(x1, z1) : !right && !bottom ? at(x1, z0) : -1;
      if (apex < 0) { fineCell(x0, x1, z0, z1, step); continue; }
      const k0 = ring.indexOf(apex);
      for (let k = 1; k + 1 < ring.length; k++) push(apex, ring[(k0 + k) % ring.length], ring[(k0 + k + 1) % ring.length], step);
    }
    if (errors) error = ranked(errors, Math.min(errors.length - 1, Math.floor(errors.length * quantile)));
    levels.push({ step, start, count: n - start, error });
  }
  const big = W * (nz + 1) > 65535;
  return { index: view ? out.subarray(0, n) : big ? out.slice(0, n) : Uint16Array.from(out.subarray(0, n)), levels, secondary: aside };
}

/**
 * The level of `levels` (gridLevels) to draw for a block in `box` ({ min, max } world box) seen by `camera`: the
 * coarsest whose error stays under `tolerance` pixels on a viewport `height` px tall (the error's projected size at the
 * box's nearest point).
 */
export function pickLevel(levels, box, camera, height, tolerance = 1) {
  const e = camera.matrixWorld.elements, cx = e[12], cy = e[13], cz = e[14];
  const dx = Math.max(box.min.x - cx, 0, cx - box.max.x), dy = Math.max(box.min.y - cy, 0, cy - box.max.y), dz = Math.max(box.min.z - cz, 0, cz - box.max.z);
  const d = Math.hypot(dx, dy, dz);
  const k = camera.projectionMatrix.elements[5] * height / 2; // pixels per metre at 1 m
  let pick = 0;
  for (let l = 1; l < levels.length; l++) if (levels[l].error * k <= tolerance * d) pick = l; else break;
  return pick;
}

/**
 * Cuts rectangles { ax, az, bx, bz, half } (a centre line and half its width) out of the triangles `index[start .. start
 * + count]` of a surface: a heightfield has no holes, so a tunnel's mouth is opened this way. Triangles overlapping a
 * rectangle are split along its edges (the new vertices lie in their plane) and the part inside is dropped; the winding
 * is kept. Returns { positions, normals, index } with the new vertices appended, of the same array types.
 */
export function cutTriangles(...args) {
  const steps = cutSteps(...args);
  for (;;) { const { done, value } = steps.next(); if (done) return value; }
}
/** The same, in steps of 1500 triangles at most (js/terrain.js builds a chunk over several frames) */
export function* cutSteps(positions, normals, index, start, count, rects) {
  const extra = [];
  let next = positions.length / 3, tris = new Uint32Array(count + 3000), nt = 0;
  const put = (a, b, c) => {
    if (nt + 3 > tris.length) { const grown = new Uint32Array(tris.length * 2); grown.set(tris); tris = grown; }
    tris[nt] = a; tris[nt + 1] = b; tris[nt + 2] = c; nt += 3;
  };
  const vertex = (a) => [positions[a * 3], positions[a * 3 + 1], positions[a * 3 + 2], normals[a * 3], normals[a * 3 + 1], normals[a * 3 + 2], a];
  // The part of a polygon where f(x, z) >= 0 (Sutherland–Hodgman)
  const clip = (poly, f) => {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length], fp = f(p), fq = f(q);
      if (fp >= 0) out.push(p);
      if ((fp > 0 && fq < 0) || (fp < 0 && fq > 0)) {
        const t = fp / (fp - fq), v = new Array(7);
        for (let k = 0; k < 6; k++) v[k] = p[k] + (q[k] - p[k]) * t;
        v[6] = -1;
        out.push(v);
      }
    }
    return out;
  };
  const planes = rects.map((r) => {
    // (`ring`: any convex quad, js/subways.js)
    if (r.ring) {
      const xs = r.ring.map((p) => p[0]), zs = r.ring.map((p) => p[1]);
      let area = 0; r.ring.forEach((a, i) => { const b = r.ring[(i + 1) % r.ring.length]; area += a[0] * b[1] - b[0] * a[1]; });
      const sgn = area < 0 ? 1 : -1;
      return { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs),
        outside: r.ring.map((a, i) => { const b = r.ring[(i + 1) % r.ring.length]; return (p) => sgn * ((b[0] - a[0]) * (p[2] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])); }) };
    }
    const dx = r.bx - r.ax, dz = r.bz - r.az, len = Math.hypot(dx, dz) || 1, ux = dx / len, uz = dz / len;
    const along = (p) => (p[0] - r.ax) * ux + (p[2] - r.az) * uz, across = (p) => (p[0] - r.ax) * -uz + (p[2] - r.az) * ux;
    // (the box round the rectangle itself: one as wide as it is long had every triangle beside a slanting line of them cut up)
    const wx = Math.abs(uz) * r.half + 0.01, wz = Math.abs(ux) * r.half + 0.01;
    return { minX: Math.min(r.ax, r.bx) - wx, maxX: Math.max(r.ax, r.bx) + wx, minZ: Math.min(r.az, r.bz) - wz, maxZ: Math.max(r.az, r.bz) + wz,
      outside: [(p) => -along(p), (p) => along(p) - len, (p) => -across(p) - r.half, (p) => across(p) - r.half] };
  });
  let allX0 = Infinity, allX1 = -Infinity, allZ0 = Infinity, allZ1 = -Infinity; // (the box round them all)
  for (const r of planes) { allX0 = Math.min(allX0, r.minX); allX1 = Math.max(allX1, r.maxX); allZ0 = Math.min(allZ0, r.minZ); allZ1 = Math.max(allZ1, r.maxZ); }
  // (the rectangles by strips from west to east: a triangle asks those of its own strip only, in the same order)
  const STRIPS = planes.length > 4 ? 64 : 1, wide = (allX1 - allX0) / STRIPS || 1, strips = Array.from({ length: STRIPS }, () => []);
  const strip = (x) => Math.max(0, Math.min(STRIPS - 1, Math.floor((x - allX0) / wide)));
  for (const r of planes) for (let i = strip(r.minX), e = strip(r.maxX); i <= e; i++) strips[i].push(r);
  const id = (v) => {
    if (v[6] >= 0) return v[6];
    extra.push(v);
    v[6] = next++;
    return v[6];
  };
  for (let t = start; t < start + count; t += 3) {
    if (t > start && (t - start) % 4500 === 0) yield;
    const a = index[t] * 3, b = index[t + 1] * 3, c = index[t + 2] * 3;
    const minX = Math.min(positions[a], positions[b], positions[c]), maxX = Math.max(positions[a], positions[b], positions[c]);
    const minZ = Math.min(positions[a + 2], positions[b + 2], positions[c + 2]), maxZ = Math.max(positions[a + 2], positions[b + 2], positions[c + 2]);
    if (maxX < allX0 || minX > allX1 || maxZ < allZ0 || minZ > allZ1) { put(index[t], index[t + 1], index[t + 2]); continue; }
    let pieces = null; // (most triangles lie clear of every rectangle and stay as they are)
    const from = strip(minX);
    for (const r of from === strip(maxX) ? strips[from] : planes) {
      if (maxX < r.minX || minX > r.maxX || maxZ < r.minZ || minZ > r.maxZ) continue;
      pieces ??= [[vertex(index[t]), vertex(index[t + 1]), vertex(index[t + 2])]];
      const kept = [];
      for (const piece of pieces) {
        let rest = piece; // (peeled plane by plane: what lies outside one is kept, what is left at the end is inside)
        for (const f of r.outside) {
          const out = clip(rest, f);
          if (out.length >= 3) kept.push(out);
          rest = clip(rest, (p) => -f(p));
          if (rest.length < 3) break;
        }
      }
      pieces = kept;
    }
    if (!pieces) { put(index[t], index[t + 1], index[t + 2]); continue; }
    for (const poly of pieces) for (let k = 1; k + 1 < poly.length; k++) put(id(poly[0]), id(poly[k]), id(poly[k + 1]));
  }
  const total = positions.length + extra.length * 3;
  const outPos = new positions.constructor(total), outNor = new normals.constructor(total);
  outPos.set(positions); outNor.set(normals);
  extra.forEach((v, i) => {
    const a = positions.length + i * 3;
    outPos[a] = v[0]; outPos[a + 1] = v[1]; outPos[a + 2] = v[2];
    outNor[a] = Math.round(v[3]); outNor[a + 1] = Math.round(v[4]); outNor[a + 2] = Math.round(v[5]);
  });
  return { positions: outPos, normals: outNor, index: tris.slice(0, nt) };
}
