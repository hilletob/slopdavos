// The streams' channels (grid.channels, the 'CHN1' section of data/davos-terrain.bin, tools/build-channels.mjs): the
// Landwasser, the larger streams and the torrents through the villages lie in a bed of their own, cut into the ground.
//
// The terrain's 8 m cells (4 m in the fine level) cannot hold a trapezoid 6 m wide at the bottom: they made it a shallow
// bowl with the water flush with the meadow. So the grid keeps the ground outside, up to the rims and level from rim to
// rim, and the channel is a strip of cross-sections every ~5 m along the stream, read from swisstopo's 2 m model:
//
//      rim ______                                      ______ rim      (on the grid: its height there is the grid's)
//                \____                          ____/
//                     \_ knee            knee _/                       (the top of the stones, half a metre over the water)
//                       \~~~~~~~~ water ~~~~~~/
//                        \_foot________foot_/                          (the bed, level across)
//
// gridHeight() (js/terrain-grid.js) gives a point in a channel the strip's height, so the ground queries, whoever walks
// or drives, what is laid on the ground and the terrain's mesh (js/terrain.js refineChunk: its triangles cut along the
// rims, the strip put in) all agree. A stream's mouth in a larger one: the channels are carved one after the other in
// the order of the list, each into the ground with those before it, so a tributary's rims run down the river's bank.
//
// Pure functions (no three.js), shared by the data tool, the browser and the tests.

import { CellLists } from './cell-lists.js';

export const MOUTH = 4, CULVERT_IN = 1, CULVERT_OUT = 2; // a channel's flags: its lower end open into another channel; its ends in a culvert
export const WALL_L = 1, WALL_R = 2, SILL = 4, BRIDGED = 8; // a section's flags: a wall for a bank; a step in the bed; under a bridge

const HEAD = 20, SECTION = 16;
const FIELDS = ['x', 'z', 'nx', 'nz', 'bed', 'depth', 'rl', 'kl', 'fl', 'fr', 'kr', 'rr', 'hl', 'hr'];

/** An empty channel of `n` sections: arrays x, z (the bed's middle), nx, nz (across, to the right going downstream), bed,
 *  depth (the water over it), and per side (l, r) the offsets of rim, knee and foot and the knee's height over the bed */
export function makeChannel(n, tier, flags = 0) {
  const c = { n, tier, flags, marks: new Uint8Array(n) };
  for (const f of FIELDS) c[f] = new Float32Array(n);
  return c;
}
/** The directions across from the sections' middles */
export function orient(c) {
  for (let i = 0; i < c.n; i++) {
    const a = Math.max(0, i - 1), b = Math.min(c.n - 1, i + 1), dx = c.x[b] - c.x[a], dz = c.z[b] - c.z[a], l = Math.hypot(dx, dz) || 1;
    c.nx[i] = -dz / l; c.nz[i] = dx / l;
  }
  return c;
}

/** The bytes of the 'CHN1' section */
export function encodeChannels(list) {
  const size = 8 + list.reduce((s, c) => s + HEAD + c.n * SECTION, 0), buffer = new ArrayBuffer(size), v = new DataView(buffer);
  'CHN1'.split('').forEach((ch, i) => v.setUint8(i, ch.charCodeAt(0)));
  v.setUint32(4, list.length, true);
  let at = 8;
  for (const c of list) {
    v.setUint16(at, c.n, true); v.setUint8(at + 2, c.tier); v.setUint8(at + 3, c.flags);
    v.setFloat32(at + 4, c.x[0], true); v.setFloat32(at + 8, c.z[0], true); v.setFloat32(at + 12, c.bed[0], true);
    at += HEAD;
    // (millimetres and centimetres from section to section, the rounding carried along)
    let px = 0, pz = 0, pb = 0;
    for (let i = 0; i < c.n; i++, at += SECTION) {
      const X = Math.round((c.x[i] - c.x[0]) * 1000), Z = Math.round((c.z[i] - c.z[0]) * 1000), B = Math.round((c.bed[i] - c.bed[0]) * 100);
      v.setInt16(at, X - px, true); v.setInt16(at + 2, Z - pz, true); v.setInt16(at + 4, B - pb, true);
      px = X; pz = Z; pb = B;
      ['rl', 'kl', 'fl', 'fr', 'kr', 'rr'].forEach((f, m) => v.setUint8(at + 6 + m, Math.max(0, Math.min(255, Math.round(c[f][i] * 10)))));
      v.setUint8(at + 12, Math.max(0, Math.min(255, Math.round(c.depth[i] * 100))));
      v.setUint8(at + 13, Math.max(0, Math.min(255, Math.round(c.hl[i] * 50)))); v.setUint8(at + 14, Math.max(0, Math.min(255, Math.round(c.hr[i] * 50))));
      v.setUint8(at + 15, c.marks[i]);
    }
  }
  return new Uint8Array(buffer);
}

/** Reads the 'CHN1' section at `at` of `view`: the list of channels, or null */
export function decodeChannels(view, at) {
  if (view.byteLength < at + 8 || String.fromCharCode(view.getUint8(at), view.getUint8(at + 1), view.getUint8(at + 2), view.getUint8(at + 3)) !== 'CHN1') return null;
  const count = view.getUint32(at + 4, true), list = [];
  at += 8;
  for (let m = 0; m < count; m++) {
    const c = makeChannel(view.getUint16(at, true), view.getUint8(at + 2), view.getUint8(at + 3));
    const x0 = view.getFloat32(at + 4, true), z0 = view.getFloat32(at + 8, true), b0 = view.getFloat32(at + 12, true);
    at += HEAD;
    let X = 0, Z = 0, B = 0;
    for (let i = 0; i < c.n; i++, at += SECTION) {
      X += view.getInt16(at, true); Z += view.getInt16(at + 2, true); B += view.getInt16(at + 4, true);
      c.x[i] = x0 + X / 1000; c.z[i] = z0 + Z / 1000; c.bed[i] = b0 + B / 100;
      ['rl', 'kl', 'fl', 'fr', 'kr', 'rr'].forEach((f, q) => { c[f][i] = view.getUint8(at + 6 + q) / 10; });
      c.depth[i] = view.getUint8(at + 12) / 100; c.hl[i] = view.getUint8(at + 13) / 50; c.hr[i] = view.getUint8(at + 14) / 50; c.marks[i] = view.getUint8(at + 15);
    }
    list.push(orient(c));
  }
  return list;
}

/** The corners of a channel's stretch from section i to the next: left rim i, left rim i + 1, right rim i + 1, right rim i */
export function stretchCorners(c, i) {
  const j = i + 1;
  return [
    [c.x[i] - c.nx[i] * c.rl[i], c.z[i] - c.nz[i] * c.rl[i]], [c.x[j] - c.nx[j] * c.rl[j], c.z[j] - c.nz[j] * c.rl[j]],
    [c.x[j] + c.nx[j] * c.rr[j], c.z[j] + c.nz[j] * c.rr[j]], [c.x[i] + c.nx[i] * c.rr[i], c.z[i] + c.nz[i] * c.rr[i]]
  ];
}

/** The channels with the grid's cells they lie in: { list, mask (a bit per cell), cells: cell -> [channel * 65536 + section, …] ascending, js/cell-lists.js } */
export function indexChannels(grid, list) {
  const { cols, rows, cell, minX, minZ } = grid, mask = new Uint8Array((cols * rows + 7) >> 3);
  const cells = new CellLists((put) => list.forEach((c, o) => {
    for (let i = 0; i + 1 < c.n; i++) {
      const q = stretchCorners(c, i), xs = q.map((p) => p[0]), zs = q.map((p) => p[1]);
      const i0 = Math.max(0, Math.floor((Math.min(...xs) - minX) / cell)), i1 = Math.min(cols - 2, Math.floor((Math.max(...xs) - minX) / cell));
      const j0 = Math.max(0, Math.floor((Math.min(...zs) - minZ) / cell)), j1 = Math.min(rows - 2, Math.floor((Math.max(...zs) - minZ) / cell));
      for (let cj = j0; cj <= j1; cj++) for (let ci = i0; ci <= i1; ci++) {
        const k = cj * cols + ci;
        // (a cell the stretch's box touches but not the stretch: left out)
        if (!touches(q, minX + ci * cell, minZ + cj * cell, cell)) continue;
        mask[k >> 3] |= 1 << (k & 7);
        put(k, o * 65536 + i);
      }
    }
  }));
  return { list, mask, cells };
}
// (separating axes: the convex quad's edges against the square's corners)
function touches(q, x, z, s) {
  let area = 0;
  for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) & 3]; area += a[0] * b[1] - b[0] * a[1]; }
  const sign = area > 0 ? 1 : -1;
  for (let i = 0; i < 4; i++) {
    const a = q[i], b = q[(i + 1) & 3], ex = b[0] - a[0], ez = b[1] - a[1];
    let out = true;
    for (let c = 0; c < 4; c++) { const px = c & 1 ? x + s : x, pz = c & 2 ? z + s : z; if ((ex * (pz - a[1]) - ez * (px - a[0])) * sign > -1e-6) { out = false; break; } }
    if (out) return false;
  }
  return true;
}

const cellAt = (grid, x, z) => {
  const i = Math.floor((x - grid.minX) / grid.cell), j = Math.floor((z - grid.minZ) / grid.cell);
  return i < 0 || j < 0 || i > grid.cols - 2 || j > grid.rows - 2 ? -1 : j * grid.cols + i;
};

const _at = { o: 0, i: 0, u: 0, d: 0 }; // (the last find: the channel, the stretch, how far along it, metres across it, + to the right)
function find(C, k, x, z, below) {
  const { start, values } = C.cells, s = C.cells.slot(k);
  if (s < 0) return false;
  for (let m = start[s + 1] - 1; m >= start[s]; m--) {
    const o = Math.floor(values[m] / 65536), i = values[m] % 65536;
    if (o >= below) continue;
    const c = C.list[o], j = i + 1;
    // (how far along: by the distances from the two sections' lines, 0 on the one, 1 on the other, so that neighbouring
    // stretches meet on them)
    const a = (x - c.x[i]) * c.nz[i] - (z - c.z[i]) * c.nx[i], b = (c.x[j] - x) * c.nz[j] - (c.z[j] - z) * c.nx[j];
    if (a < 0 || b < 0 || a + b < 1e-9) continue;
    const u = a / (a + b);
    // the two rims' points there, and the place between them
    const lx = c.x[i] - c.nx[i] * c.rl[i], lz = c.z[i] - c.nz[i] * c.rl[i], rx = c.x[i] + c.nx[i] * c.rr[i], rz = c.z[i] + c.nz[i] * c.rr[i];
    const Lx = lx + (c.x[j] - c.nx[j] * c.rl[j] - lx) * u, Lz = lz + (c.z[j] - c.nz[j] * c.rl[j] - lz) * u;
    const Rx = rx + (c.x[j] + c.nx[j] * c.rr[j] - rx) * u, Rz = rz + (c.z[j] + c.nz[j] * c.rr[j] - rz) * u;
    const wx = Rx - Lx, wz = Rz - Lz, W2 = wx * wx + wz * wz;
    const v = W2 > 1e-9 ? ((x - Lx) * wx + (z - Lz) * wz) / W2 : 0.5;
    if (v < 0 || v > 1) continue;
    const rl = c.rl[i] + (c.rl[j] - c.rl[i]) * u, rr = c.rr[i] + (c.rr[j] - c.rr[i]) * u;
    _at.o = o; _at.i = i; _at.u = u; _at.d = v * (rl + rr) - rl;
    return true;
  }
  return false;
}

/** Whether (x, z), in cell k, lies in a channel */
export const inChannel = (grid, k, x, z) => find(grid.channels, k, x, z, Infinity);
/** The channel at (x, z), or null: { c, o, i, u, d (metres from the bed's middle, + to the right), wet (within the water), bank (0 at the foot, 1 at the rim) } */
export function channelAt(grid, x, z) {
  const C = grid.channels, k = C ? cellAt(grid, x, z) : -1;
  if (k < 0 || !(C.mask[k >> 3] & (1 << (k & 7))) || !find(C, k, x, z, Infinity)) return null;
  const { o, i, u, d } = _at, c = C.list[o], L = (A) => A[i] + (A[i + 1] - A[i]) * u, a = Math.abs(d);
  const f = L(d < 0 ? c.fl : c.fr), n = L(d < 0 ? c.kl : c.kr), r = L(d < 0 ? c.rl : c.rr), h = L(d < 0 ? c.hl : c.hr), depth = L(c.depth);
  return { c, o, i, u, d, wet: a <= f + ((n - f) * Math.min(1, depth / Math.max(0.05, h))), bank: Math.max(0, Math.min(1, (a - f) / Math.max(0.05, r - f))), water: L(c.bed) + depth };
}

/**
 * The height of the channels' ground at (x, z) in cell k of `grid`, or NaN off them. `plain(x, z)`: the grid's own surface
 * without the channels; `below`: only the channels before that one in the list.
 */
export function channelHeight(grid, k, x, z, plain, below = Infinity) {
  if (!find(grid.channels, k, x, z, below)) return NaN;
  const { o, i, u, d } = _at, c = grid.channels.list[o], j = i + 1, a = d < 0 ? -d : d, side = d < 0 ? -1 : 1;
  const R = side < 0 ? c.rl : c.rr, K = side < 0 ? c.kl : c.kr, F = side < 0 ? c.fl : c.fr, H = side < 0 ? c.hl : c.hr;
  const bed = c.bed[i] + (c.bed[j] - c.bed[i]) * u, f = F[i] + (F[j] - F[i]) * u;
  if (a <= f) return bed;
  const rx = c.x[i] + side * c.nx[i] * R[i], rz = c.z[i] + side * c.nz[i] * R[i];
  const top = surfaceBelow(grid, rx + (c.x[j] + side * c.nx[j] * R[j] - rx) * u, rz + (c.z[j] + side * c.nz[j] * R[j] - rz) * u, plain, o);
  const n = K[i] + (K[j] - K[i]) * u, r = R[i] + (R[j] - R[i]) * u, knee = Math.min(bed + H[i] + (H[j] - H[i]) * u, top);
  return a < n ? bed + (knee - bed) * ((a - f) / (n - f)) : r - n < 1e-3 ? top : knee + (top - knee) * Math.min(1, (a - n) / (r - n));
}
const inChannelBelow = (grid, x, z, o) => {
  const C = grid.channels, k = cellAt(grid, x, z);
  return k >= 0 && !!(C.mask[k >> 3] & (1 << (k & 7))) && find(C, k, x, z, o);
};
/** The ground at (x, z) with the channels before number `o` */
export function surfaceBelow(grid, x, z, plain, o) {
  if (o > 0) {
    const C = grid.channels, k = cellAt(grid, x, z);
    if (k >= 0 && C.mask[k >> 3] & (1 << (k & 7))) { const h = channelHeight(grid, k, x, z, plain, o); if (h === h) return h; }
  }
  return plain(x, z);
}

/** The profile of section `i` of channel number `o`: [[x, z, y], …] left rim, knee, foot, right foot, knee, rim */
export function profileAt(grid, o, i, plain) {
  const c = grid.channels.list[o], at = (d, y) => [c.x[i] + c.nx[i] * d, c.z[i] + c.nz[i] * d, y];
  const L = at(-c.rl[i], 0), R = at(c.rr[i], 0), bed = c.bed[i];
  L[2] = surfaceBelow(grid, L[0], L[1], plain, o); R[2] = surfaceBelow(grid, R[0], R[1], plain, o);
  return [L, at(-c.kl[i], Math.min(bed + c.hl[i], L[2])), at(-c.fl[i], bed), at(c.fr[i], bed), at(c.kr[i], Math.min(bed + c.hr[i], R[2])), R];
}

// --- Cutting polygons ------------------------------------------------------------------------------------------------------
// The part of a convex polygon (corners [x, z, …values]) where a·x + b·z + c >= 0
function clip(poly, a, b, c) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length], dp = a * p[0] + b * p[1] + c, dq = a * q[0] + b * q[1] + c;
    if (dp >= -1e-7) out.push(p); // (on the line: in, on either side of it)
    if ((dp > 1e-7 && dq < -1e-7) || (dp < -1e-7 && dq > 1e-7)) {
      const t = dp / (dp - dq), v = new Array(p.length);
      for (let m = 0; m < p.length; m++) v[m] = p[m] + (q[m] - p[m]) * t;
      out.push(v);
    }
  }
  return out;
}
const areaOf = (poly) => { let s = 0; for (let i = 2; i < poly.length; i++) s += Math.abs((poly[i - 1][0] - poly[0][0]) * (poly[i][1] - poly[0][1]) - (poly[i - 1][1] - poly[0][1]) * (poly[i][0] - poly[0][0])); return s / 2; };
/** The parts of the convex polygons `pieces` (corners [x, z, …values]) outside the convex quads `quads` (stretchCorners) */
export function subtractQuads(pieces, quads) {
  for (const q of quads) {
    let area = 0, x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < 4; i++) {
      const a = q[i], b = q[(i + 1) & 3];
      area += a[0] * b[1] - b[0] * a[1];
      x0 = Math.min(x0, a[0]); x1 = Math.max(x1, a[0]); z0 = Math.min(z0, a[1]); z1 = Math.max(z1, a[1]);
    }
    const s = area > 0 ? 1 : -1, next = [];
    for (const piece of pieces) {
      if (piece.every((p) => p[0] <= x0) || piece.every((p) => p[0] >= x1) || piece.every((p) => p[1] <= z0) || piece.every((p) => p[1] >= z1)) { next.push(piece); continue; }
      // (peeled edge by edge: what lies outside one is kept, what is left lies inside; the rims first)
      const kept = [];
      let rest = piece;
      for (const e of [0, 2, 1, 3]) {
        const a = q[e], b = q[(e + 1) & 3], ex = b[0] - a[0], ez = b[1] - a[1], l = Math.hypot(ex, ez);
        if (l < 1e-6) continue;
        const A = (-ez / l) * s, B = (ex / l) * s, D = -(A * a[0] + B * a[1]);
        const out = clip(rest, -A, -B, -D);
        if (out.length > 2 && areaOf(out) > 1e-5) kept.push(out);
        rest = clip(rest, A, B, D);
        if (rest.length < 3) break;
      }
      if (rest.length > 2 && areaOf(rest) > 1e-5) next.push(...kept); else next.push(piece); // (nothing inside: as it was)
    }
    pieces = next;
  }
  return pieces;
}

/** Where the segment (ax, az)–(bx, bz) crosses the lines of the grid's triangles (steps of `step` m): shares along it, ascending, without its ends */
export function crossings(grid, ax, az, bx, bz, step) {
  const out = [], { minX, minZ } = grid;
  const add = (p, q) => {
    if (Math.abs(q - p) < 1e-9) return;
    for (let m = Math.ceil(Math.min(p, q)); m <= Math.max(p, q); m++) { const t = (m - p) / (q - p); if (t > 1e-4 && t < 1 - 1e-4) out.push(t); }
  };
  const u0 = (ax - minX) / step, u1 = (bx - minX) / step, v0 = (az - minZ) / step, v1 = (bz - minZ) / step;
  add(u0, u1); add(v0, v1); add(u0 - v0, u1 - v1);
  out.sort((p, q) => p - q);
  return out.filter((t, i) => !i || t - out[i - 1] > 1e-4);
}

/**
 * The channels' ground in a block of cells (i0, j0, `nc` × `nr` nodes): the stretches whose middle lies in it, as
 * triangles facing up. `drawn(x, z)`: the drawn height of the grid's own surface (the roads' carving in it); `emit(poly)`:
 * takes each convex polygon, corners [x, z, y, nx, ny, nz].
 */
export function channelGround(grid, i0, j0, nc, nr, drawn, plain, emit) {
  const C = grid.channels, { cols, cell, minX, minZ, fine } = grid, seen = new Set();
  const x0 = minX + i0 * cell, z0 = minZ + j0 * cell, x1 = x0 + (nc - 1) * cell, z1 = z0 + (nr - 1) * cell;
  for (let j = j0; j < j0 + nr - 1; j++) for (let i = i0; i < i0 + nc - 1; i++) {
    const k = j * cols + i;
    if (!(C.mask[k >> 3] & (1 << (k & 7)))) continue;
    for (const code of C.cells.get(k)) seen.add(code);
  }
  for (const code of seen) {
    const o = Math.floor(code / 65536), i = code % 65536, c = C.list[o], j = i + 1;
    const mx = (c.x[i] + c.x[j]) / 2, mz = (c.z[i] + c.z[j]) / 2;
    if (mx < x0 || mx >= x1 || mz < z0 || mz >= z1) continue;
    const above = quadsOver(C, grid, o, i);
    const put = (poly) => { for (const p of above.length ? subtractQuads([poly], above) : [poly]) emit(facing(p, 0, 1, 0)); };
    const top = (x, z) => surfaceBelow(grid, x, z, drawn, o);
    const A = profileAt(grid, o, i, plain), B = profileAt(grid, o, j, plain);
    for (const [P, s] of [[A, i], [B, j]]) {
      P[0][2] = top(P[0][0], P[0][1]); P[5][2] = top(P[5][0], P[5][1]);
      P[1][2] = Math.min(P[1][2], P[0][2]); P[4][2] = Math.min(P[4][2], P[5][2]);
      // (the bank's slope across, for the shading)
      P.normals = [[0, 1, -1], [1, 2, -1], [2, 3, 0], [3, 4, 1], [4, 5, 1]].map(([p, q, side]) => {
        const w = Math.hypot(P[q][0] - P[p][0], P[q][1] - P[p][1]), g = side ? Math.min(6, (side < 0 ? P[p][2] - P[q][2] : P[q][2] - P[p][2]) / Math.max(0.02, w)) : 0;
        const l = Math.hypot(g, 1);
        return [(-g * side * c.nx[s]) / l, 1 / l, (-g * side * c.nz[s]) / l];
      });
    }
    const corner = (P, m, strip) => [P[m][0], P[m][1], P[m][2], ...P.normals[strip]];
    // the bed and the stones
    for (const strip of [1, 2, 3]) {
      const a = corner(A, strip, strip), b = corner(A, strip + 1, strip), d = corner(B, strip, strip), e = corner(B, strip + 1, strip);
      put([a, d, e]); put([a, e, b]);
    }
    // the banks: along the rim a corner wherever it crosses into the ground's next triangle, so that the two meet
    for (const [rim, knee, strip] of [[0, 1, 0], [5, 4, 4]]) {
      const p = A[rim], q = B[rim], k = cellAt(grid, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
      const isFine = fine && k >= 0 && [k, cellAt(grid, p[0], p[1]), cellAt(grid, q[0], q[1])].some((m) => m >= 0 && fine.mask[m >> 3] & (1 << (m & 7)));
      const ts = crossings(grid, p[0], p[1], q[0], q[1], isFine ? cell / fine.R : cell);
      // (in the bank of the channel it comes out in: its breaks are followed)
      if (o > 0) for (const t of [0.17, 0.33, 0.5, 0.67, 0.83]) if (inChannelBelow(grid, p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, o)) ts.push(t);
      ts.sort((a, b) => a - b);
      const na = A.normals[strip], nb = B.normals[strip];
      const line = [corner(A, rim, strip), ...ts.map((t) => { const x = p[0] + (q[0] - p[0]) * t, z = p[1] + (q[1] - p[1]) * t; return [x, z, top(x, z), na[0] + (nb[0] - na[0]) * t, na[1] + (nb[1] - na[1]) * t, na[2] + (nb[2] - na[2]) * t]; }), corner(B, rim, strip)];
      const a = corner(A, knee, strip), b = corner(B, knee, strip), half = line.length >> 1;
      for (let m = 1; m < line.length; m++) {
        if (m === half) put([a, line[m - 1], b]);
        put([m < half ? a : b, line[m - 1], line[m]]);
      }
    }
    // the ends: a wall from the bed up to the ground (a culvert's head, a channel's beginning)
    for (const [s, P, out] of [[i, A, 0], [j, B, c.n - 1]]) {
      if (s !== out || (out && c.flags & MOUTH)) continue;
      const w = P[0], e = P[5], ts = crossings(grid, w[0], w[1], e[0], e[1], fine ? cell / fine.R : cell);
      const rim = [w, ...ts.map((t) => { const x = w[0] + (e[0] - w[0]) * t, z = w[1] + (e[1] - w[1]) * t; return [x, z, top(x, z)]; }), e];
      const dir = out ? -1 : 1, n = [dir * c.nz[s], 0, -dir * c.nx[s]], m = (P[2][0] + P[3][0]) / 2, mzz = (P[2][1] + P[3][1]) / 2;
      const lower = [P[1], P[2], P[3], P[4]].map((q) => [q[0], q[1], q[2], ...n]);
      const upper = rim.map((q) => [q[0], q[1], q[2], ...n]), mid = [m, mzz, c.bed[s] + 0.05, ...n];
      const ring = [...upper, ...lower.reverse()];
      for (let r = 0; r < ring.length; r++) { const f = ring[r], g = ring[(r + 1) % ring.length]; emit(facing([mid, f, g], ...n)); }
    }
  }
}
// A triangle or convex polygon wound to face (nx, ny, nz)
function facing(p, nx, ny, nz) {
  const [a, b, c] = p, ux = b[0] - a[0], uy = b[2] - a[2], uz = b[1] - a[1], vx = c[0] - a[0], vy = c[2] - a[2], vz = c[1] - a[1];
  return (uy * vz - uz * vy) * nx + (uz * vx - ux * vz) * ny + (ux * vy - uy * vx) * nz < 0 ? p.reverse() : p;
}
// The later channels' stretches over stretch i of channel o (a tributary's mouth in its bank)
function quadsOver(C, grid, o, i) {
  const out = new Map(), q = stretchCorners(C.list[o], i), xs = q.map((p) => p[0]), zs = q.map((p) => p[1]), { cols, cell, minX, minZ } = grid;
  for (let cj = Math.floor((Math.min(...zs) - minZ) / cell); cj <= Math.floor((Math.max(...zs) - minZ) / cell); cj++) for (let ci = Math.floor((Math.min(...xs) - minX) / cell); ci <= Math.floor((Math.max(...xs) - minX) / cell); ci++) {
    for (const code of C.cells.get(cj * cols + ci) || []) { const p = Math.floor(code / 65536); if (p > o && !out.has(code)) out.set(code, stretchCorners(C.list[p], code % 65536)); }
  }
  return [...out.values()];
}
export const quadsAbove = (grid, o, i) => quadsOver(grid.channels, grid, o, i);
