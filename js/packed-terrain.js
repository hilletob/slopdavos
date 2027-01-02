// The terrain files as the published site sends them (tools/pack-terrain.mjs): every height as its difference from what its
// neighbours let expect, in one byte where it fits, so that the web server's gzip packs them to less than half. unpack()
// gives back the file byte for byte; a file that is not packed (in development) goes through as it is.
//
// 'PAK1', the file's length (u32), then its parts in order, each with a byte for its kind:
//   0  bytes as they are: length (u32), the bytes
//   1  the heights after a terrain header (js/terrain-grid.js; 'ZTR2': of its fields only): five weights (i16), a stream
//   2  the fine level's cells and residuals after its header: two streams
// A stream: two counts (u32), a byte per value (255: it is in the second list), the second list (u16; the cells' u32).
import { storedNodes } from './terrain-grid.js';

const NONE = 0x7fffffff;

/** Goes over the heights of a file whose header is in `view` at `base`: `each(at, expected)` returns the height at byte `at`; returns their end */
export function overHeights(view, base, weights, each) {
  const cols = view.getUint16(base + 4, true), rows = view.getUint16(base + 6, true), [wU, wUL, wUR, wLL, wUU] = weights;
  let at = base + 24, row = 0, cur = new Int32Array(cols).fill(NONE), up = cur.slice(), up2 = cur.slice();
  const run = (k0, k1) => {
    for (const j = Math.floor(k0 / cols); row < j; row++) { const t = up2; up2 = up; up = cur; cur = t.fill(NONE); }
    for (let i = k0 - row * cols, end = k1 - row * cols; i < end; i++, at += 2) {
      const L = i > 0 ? cur[i - 1] : NONE, U = up[i], UL = i > 0 ? up[i - 1] : NONE, UR = i + 1 < cols ? up[i + 1] : NONE, LL = i > 1 ? cur[i - 2] : NONE, UU = up2[i];
      let p;
      if (L === NONE) p = U === NONE ? 0 : U;
      else if (U === NONE || UL === NONE) p = L;
      else if (UR === NONE || LL === NONE || UU === NONE) p = L + U - UL;
      else p = L + ((wU * (U - L) + wUL * (UL - L) + wUR * (UR - L) + wLL * (LL - L) + wUU * (UU - L) + 128) >> 8);
      cur[i] = each(at, p);
    }
  };
  if (view.getUint8(base + 3) === 50) { // ('2')
    const n = view.getUint16(at, true), nx = view.getUint16(at + 2, true), nz = view.getUint16(at + 4, true);
    const on = new Uint8Array(view.buffer, view.byteOffset + at + 6, nx * nz);
    at += 6 + nx * nz + (nx * nz & 1);
    storedNodes({ n, nx, nz, on }, cols, rows, run);
  } else for (let j = 0; j < rows; j++) run(j * cols, (j + 1) * cols);
  return at;
}

/**
 * Goes over the fine level's residuals, whose header is in `view` at `base` and whose `count` cells follow it in rising
 * order: `each(at, expected, v, c)` returns the residual of vertex v of cell c at byte `at`. An edge shared with an
 * earlier cell is expected to be the same.
 */
export function overResiduals(view, base, cols, each) {
  const R = view.getUint16(base + 4, true), count = view.getUint32(base + 6, true), W = R + 1, V = W * W, key = (c) => view.getUint32(base + 10 + c * 4, true);
  const first = base + 10 + count * 4, res = new Int16Array(count * V);
  for (let c = 0, above = 0; c < count; c++) {
    const k = key(c), o = c * V, left = c > 0 && key(c - 1) === k - 1 ? o - V : -1;
    while (above < c && key(above) < k - cols) above++;
    const top = above < c && key(above) === k - cols ? above * V : -1;
    for (let j = 0, v = 0; j < W; j++) for (let i = 0; i < W; i++, v++) {
      let p;
      if (i === 0 && left >= 0) p = res[left + v + R];
      else if (j === 0 && top >= 0) p = res[top + R * W + i];
      else if (i && j) p = res[o + v - 1] + res[o + v - W] - res[o + v - W - 1];
      else p = i ? res[o + v - 1] : j ? res[o + v - W] : 0;
      res[o + v] = each(first + (o + v) * 2, p, v, c);
    }
  }
}

export const isPacked = (buffer) => buffer.byteLength > 8 && new DataView(buffer).getUint32(0, true) === 0x314b4150; // 'PAK1'

/** The file `buffer` was packed from (an ArrayBuffer); `buffer` itself if it is not packed */
export function unpack(buffer) {
  if (!isPacked(buffer)) return buffer;
  const from = new DataView(buffer), out = new ArrayBuffer(from.getUint32(4, true)), view = new DataView(out), bytes = new Uint8Array(out);
  let at = 8, to = 0, base = 0, cols = 0;
  const stream = (wide) => {
    const n = from.getUint32(at, true), m = from.getUint32(at + 4, true), low = new Uint8Array(buffer, at + 8, n), more = at + 8 + n;
    at = more + m * wide;
    return { low, more };
  };
  const signed = (z) => (z >> 1) ^ -(z & 1);
  while (at < buffer.byteLength) {
    const kind = from.getUint8(at++);
    if (kind === 0) {
      const n = from.getUint32(at, true);
      bytes.set(new Uint8Array(buffer, at + 4, n), to);
      base = to; at += 4 + n; to += n;
    } else if (kind === 1) {
      const weights = [0, 2, 4, 6, 8].map((o) => from.getInt16(at + o, true));
      at += 10;
      cols = view.getUint16(base + 4, true);
      const s = stream(2);
      let i = 0;
      to = overHeights(view, base, weights, (a, p) => {
        let z = s.low[i++];
        if (z === 255) { z = from.getUint16(s.more, true); s.more += 2; }
        const h = ((p + signed(z)) << 16) >> 16;
        view.setInt16(a, h, true);
        return h;
      });
    } else if (kind === 2) {
      const cells = stream(4), count = cells.low.length;
      for (let c = 0, k = 0; c < count; c++, to += 4) {
        let d = cells.low[c];
        if (d === 255) { d = from.getUint32(cells.more, true); cells.more += 4; }
        view.setUint32(to, k += d, true);
      }
      // (vertex after vertex, each of all cells: the values past a byte are found by their place first)
      const s = stream(2), n = s.low.length, diff = new Int16Array(n);
      for (let i = 0; i < n; i++) {
        let z = s.low[i];
        if (z === 255) { z = from.getUint16(s.more, true); s.more += 2; }
        diff[i] = signed(z);
      }
      overResiduals(view, base, cols, (a, p, v, c) => {
        const h = ((p + diff[v * count + c]) << 16) >> 16;
        view.setInt16(a, h, true);
        return h;
      });
      to += n * 2;
    } else throw new Error(`packed terrain: part ${kind}`);
  }
  if (to !== out.byteLength) throw new Error(`packed terrain: ${to} of ${out.byteLength} bytes`);
  return out;
}
