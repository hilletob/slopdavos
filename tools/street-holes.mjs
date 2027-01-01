// tools/street-holes.mjs — the last step of tools/build-davos-terrain.mjs, over the finished terrain file: the
// carriageway keeps its level where the ground at a house's foot reaches into it. A house on a slope below a street
// (the hairpin of the Tanzbühlstrasse) stands metres lower, its front wall at the kerb; the fine level (4 m) lays the
// ground at that foot, and its slope up to the street ran across half the carriageway: a pit one drove into, with the
// meadow showing through the asphalt.
// Along every street the ground is read across the carriageway. Where it falls or rises by more than a cross slope
// does, over cells of the fine level, the vertices of the triangles under the carriageway are set to the street's own
// profile (its centre line, carried straight through the bad stretch), so that the drop begins beyond the kerb, in the
// house. By a retaining wall only the ground on the street's own side moves; vertices another street lies on are left alone. Running it again changes nothing.
// usage: node tools/street-holes.mjs [terrain.bin] [--dry]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseTerrain, gridHeight, cutOf, cutRegion, fineSlot } from '../js/terrain-grid.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { levelLot } from '../js/level-lots.js';
import { PARKING_DATA } from '../js/parking-data.js';

const KINDS = /^(primary|secondary|tertiary|residential|unclassified|living_street|service)(_link)?$/;
const ACROSS = [-0.95, -0.6, -0.3, 0, 0.3, 0.6, 0.95];
const EDGE = 0.4; // m beyond the carriageway's edge that keep its level too
const OFF = 0.25; // m a vertex may be off the profile before it is moved
const BRIDGEHEAD = 6; // m round a bridge or a track where nothing moves
const MARGIN = 5; // samples (m) the bad stretch is widened by at both ends

/** Whether the ground across a street `w` m wide is no cross slope any more */
export const brokenAcross = (row, w) => Math.max(...row) - Math.min(...row) > Math.max(0.7, 0.14 * w + 0.15);

/** A street's samples every metre: { x, z, nx, nz (across), row (the heights across), bad } */
// (a way over a level car park lies on its deck, whatever the ground under that does)
const decks = PARKING_DATA.filter((l) => levelLot(l.id)).map((l) => l.ring);
const onDeck = (x, z) => decks.some((r) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; });
function samplesOf(way, height) {
  const p = way.pts, h = way.width / 2, out = [];
  for (let i = 2; i < p.length; i += 2) {
    const dx = p[i] - p[i - 2], dz = p[i + 1] - p[i - 1], L = Math.hypot(dx, dz), n = Math.max(1, Math.round(L));
    if (L < 0.01) continue;
    for (let s = i === 2 ? 0 : 1; s <= n; s++) {
      const x = p[i - 2] + (dx * s) / n, z = p[i - 1] + (dz * s) / n, nx = -dz / L, nz = dx / L;
      const row = ACROSS.map((k) => height(x + nx * h * k, z + nz * h * k));
      out.push({ x, z, nx, nz, row, bad: brokenAcross(row, way.width) && !onDeck(x, z) });
    }
  }
  return out;
}

/** Where in the file each cut cell's surfaces begin (the walk of js/terrain-grid.js parseTerrain): cell -> byte offset */
function cutOffsets(view, g) {
  const out = new Map(), V2 = (g.fine.R + 1) ** 2;
  let at = 24 + g.heights.length * 2 + 10 + g.fine.res.length / V2 * 4 + g.fine.res.length * 2;
  if (!g.fine.cuts) return out;
  const n = view.getUint32(at + 4, true);
  at += 8;
  for (let c = 0; c < n; c++) {
    const k = view.getUint32(at, true), m = view.getUint8(at + 4);
    at += 5 + m * 20 + 1;
    out.set(k, at);
    at += (V2 << m) * 2;
  }
  return out;
}

// (read once as long as nobody writes in it: every stretch looks at the file four times, 130 MB of heights each)
const PARSED = new WeakMap();
const parsed = (buffer) => { let g = PARSED.get(buffer); if (!g) PARSED.set(buffer, (g = parseTerrain(buffer))); return g; };

/** The terrain file with the cells `add` drawn fine as well, their surface as it was (residuals zero) */
function withFineCells(buffer, add) {
  const g = parsed(buffer), V2 = (g.fine.R + 1) ** 2, count = g.fine.res.length / V2, b = Buffer.from(buffer);
  const headAt = 24 + g.heights.length * 2, listAt = headAt + 10, resAt = listAt + count * 4, size = V2 * 2;
  const cells = [];
  for (let c = 0; c < count; c++) cells.push({ k: b.readUInt32LE(listAt + c * 4), res: b.subarray(resAt + c * size, resAt + (c + 1) * size) });
  for (const k of add) if (fineSlot(g, k) < 0) cells.push({ k, res: Buffer.alloc(size) });
  if (cells.length === count) return buffer.slice(0);
  cells.sort((p, q) => p.k - q.k);
  const head = Buffer.from(b.subarray(0, listAt)), list = Buffer.alloc(cells.length * 4);
  head.writeUInt32LE(cells.length, headAt + 6);
  cells.forEach((c, i) => list.writeUInt32LE(c.k, i * 4));
  const out = Buffer.concat([head, list, ...cells.map((c) => c.res), b.subarray(resAt + count * size)]);
  return out.buffer.slice(out.byteOffset, out.byteOffset + out.length);
}

/**
 * Lays the streets' level over the pits in `file` (a terrain file's bytes, js/terrain-grid.js parseTerrain). Returns
 * { buffer (the new file), spots: [{ name, id, x, z, drop, metres }], moved (vertices) }. A vertex moves the ground 4 m
 * round it: where its cells are plain ones (8 m) they are drawn fine first, or a street below would rise with it.
 */
export function fillStreetHoles(file, roads = DAVOS_DATA.roads, rounds = 5) {
  const ways = drivable(roads), done = [];
  let buffer = file, moved = 0;
  // (one stretch at a time, the deepest first, and only where the streets round it are the better for it: at a junction
  // of two streets at different heights one's level is the other's pit)
  for (const spot of layStreets(file, roads, true).spots.sort((p, q) => q.drop - p.drop)) {
    const near = ways.filter((w) => { for (let i = 0; i < w.pts.length; i += 2) if (Math.hypot(w.pts[i] - spot.x, w.pts[i + 1] - spot.z) < ROUND + 60) return true; return false; });
    if (spot.metres > LONGEST) continue; // (no pit: a road along a steep hillside without a bed of its own)
    const plan = layStreets(buffer, roads, true, spot);
    if (!plan.cells.size) continue;
    const next = withFineCells(buffer, plan.cells), laid = layStreets(next, roads, false, spot);
    const was = broken(buffer, near, spot), is = broken(next, near, spot);
    if (is.sum > was.sum * BETTER || is.most > was.most + 0.05) continue;
    buffer = next;
    moved += laid.moved;
    done.push(spot);
  }
  if (!done.length || rounds <= 1) return { buffer, spots: done, moved };
  // (a stretch laid level can bring out the next one beside it)
  const rest = fillStreetHoles(buffer, roads, rounds - 1);
  return { buffer: rest.buffer, spots: [...done, ...rest.spots], moved: moved + rest.moved };
}
const ROUND = 45, BETTER = 0.6, LONGEST = 80;
// (In den Büelen: a retaining wall ends at the bad spot, and would stand free of the bank laid level)
const LEFT_ALONE = new Set(['w606814606']);
const drivable = (roads) => roads.filter((r) => !LEFT_ALONE.has(r.id) && KINDS.test(r.kind) && !r.bridge && !r.tunnel && r.width >= 2.8);
/** How broken the streets within ROUND m of `spot` are: the drops across, summed and the worst */
function broken(buffer, ways, spot) {
  const g = parsed(buffer);
  let sum = 0, most = 0;
  for (const w of ways) for (const q of samplesOf(w, (x, z) => gridHeight(g, x, z))) {
    if (!q.bad || Math.hypot(q.x - spot.x, q.z - spot.z) > ROUND) continue;
    const drop = Math.max(...q.row) - Math.min(...q.row);
    sum += drop;
    most = Math.max(most, drop);
  }
  return { sum, most };
}
/** The work of fillStreetHoles in `buffer`, in place; `plan`: only what would move ({ cells }); `only`: this stretch alone */
function layStreets(buffer, roads, plan, only = null) {
  const g = plan ? parsed(buffer) : parseTerrain(buffer), f = g.fine, spots = []; // (without `plan` it writes in the buffer)
  if (!f) return { spots, moved: 0, cells: new Set() };
  const { cols, cell, minX, minZ } = g, R = f.R, V = R + 1, step = cell / R, view = new DataView(buffer), scale = view.getFloat32(20, true);
  const height = (x, z) => gridHeight(g, x, z), plain = { ...g, fine: null };
  const isFine = (x, z) => fineSlot(g, Math.floor((z - minZ) / cell) * cols + Math.floor((x - minX) / cell)) >= 0;
  const ways = drivable(roads);
  const W = cols * R, target = new Map(); // (fine vertex -> the street's level there)
  for (const way of ways) {
    if (only && way.id !== only.id) continue;
    const s = samplesOf(way, height), reach = way.width / 2 + EDGE;
    for (let a = 0; a < s.length; a++) {
      if (!s[a].bad) continue;
      let b = a;
      for (let k = a + 1; k < s.length && k <= b + 2 * MARGIN; k++) if (s[k].bad) b = k;
      // (out in the valleys the grid is coarse and the hillside runs across the street: only where the houses' level is)
      if (!s.slice(a, b + 1).some((q) => ACROSS.some((k) => isFine(q.x + q.nx * reach * k, q.z + q.nz * reach * k)))) { a = b; continue; }
      const from = Math.max(0, a - MARGIN), to = Math.min(s.length - 1, b + MARGIN), mid = ACROSS.length >> 1;
      // (the profile: straight between the two ends of the stretch; a stretch reaching the way's end keeps the level of the good one)
      const h0 = a - MARGIN >= 0 ? s[from].row[mid] : s[to].row[mid], h1 = b + MARGIN < s.length ? s[to].row[mid] : h0;
      const drop = Math.max(...s.slice(a, b + 1).map((q) => Math.max(...q.row) - Math.min(...q.row)));
      if (only && Math.hypot(s[(a + b) >> 1].x - only.x, s[(a + b) >> 1].z - only.z) > 12) { a = b; continue; }
      spots.push({ name: way.name || way.kind, id: way.id, x: s[(a + b) >> 1].x, z: s[(a + b) >> 1].z, drop, metres: b - a + 1 });
      for (let k = from; k <= to; k++) {
        const level = h0 + ((h1 - h0) * (k - from)) / Math.max(1, to - from), q = s[k];
        for (let e = -reach; e <= reach; e += 0.4) {
          const x = q.x + q.nx * e, z = q.z + q.nz * e, u = (x - minX) / step, v = (z - minZ) / step, I = Math.floor(u), J = Math.floor(v);
          const tri = u - I >= v - J ? [[I, J], [I + 1, J], [I + 1, J + 1]] : [[I, J], [I, J + 1], [I + 1, J + 1]];
          for (const [i, j] of tri) {
            const key = j * W + i, d = Math.hypot(minX + i * step - q.x, minZ + j * step - q.z), t = target.get(key);
            if (!t || d < t.d) target.set(key, { i, j, level, d, id: way.id, x: q.x, z: q.z });
          }
        }
      }
      a = b;
    }
  }
  // Another street under or over the vertex keeps its own ground
  // (and the ground at a bridge, its deck's own height over it, and at the railway, which lies on its bed)
  const bridges = [...roads.filter((r) => r.bridge), ...(DAVOS_DATA.railways || []).filter((r) => !r.tunnel).map((r) => ({ id: r.id, pts: r.pts, width: 3, bridge: true }))];
  const others = [...ways, ...bridges].map((r) => {
    const box = [Infinity, -Infinity, Infinity, -Infinity], pad = r.width / 2 + Math.max(BRIDGEHEAD, 0.5) + 0.01;
    for (let i = 0; i < r.pts.length; i += 2) { box[0] = Math.min(box[0], r.pts[i] - pad); box[1] = Math.max(box[1], r.pts[i] + pad); box[2] = Math.min(box[2], r.pts[i + 1] - pad); box[3] = Math.max(box[3], r.pts[i + 1] + pad); }
    return { r, box };
  });
  const near = (x, z, id) => others.some(({ r, box }) => {
    if (x < box[0] || x > box[1] || z < box[2] || z > box[3]) return false;
    if (!r.bridge && (r.id === id || r.id?.split('_')[0] === id?.split('_')[0])) return false;
    const p = r.pts;
    for (let i = 2; i < p.length; i += 2) {
      const dx = p[i] - p[i - 2], dz = p[i + 1] - p[i - 1], t = Math.max(0, Math.min(1, ((x - p[i - 2]) * dx + (z - p[i - 1]) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(p[i - 2] + dx * t - x, p[i - 1] + dz * t - z) < r.width / 2 + (r.bridge ? BRIDGEHEAD : 0.5)) return true;
    }
    return false;
  });
  const cellsOf = (i, j) => { // (the 8 m cells a fine vertex belongs to)
    const out = [];
    for (const c of i % R ? [Math.floor(i / R)] : [i / R - 1, i / R]) for (const r of j % R ? [Math.floor(j / R)] : [j / R - 1, j / R]) if (c >= 0 && r >= 0 && c < cols - 1 && r < g.rows - 1) out.push(r * cols + c);
    return out;
  };
  // The heights of every vertex of the cells touched, as they are; then the moved ones; then the file's numbers again
  const cells = new Set(), abs = new Map();
  const moves = [...target.values()].filter(({ i, j, level, id, x: sx, z: sz }) => {
    const x = minX + i * step, z = minZ + j * step, all = cellsOf(i, j);
    if (Math.abs(height(x, z) - level) <= OFF || near(x, z, id)) return false;
    // (beyond a retaining wall: that side's ground is not the street's)
    if (all.some((k) => { const c = cutOf(g, k); return c && cutRegion(c, x, z) !== cutRegion(c, sx, sz); })) return false;
    return plan || all.every((k) => fineSlot(g, k) >= 0);
  });
  for (const m of moves) for (const k of cellsOf(m.i, m.j)) cells.add(k);
  if (plan) return { spots, moved: moves.length, cells };
  const vertices = (k) => { const c = k % cols, r = (k - c) / cols, out = []; for (let b = 0; b < V; b++) for (let a = 0; a < V; a++) out.push([c * R + a, r * R + b, b * V + a]); return out; };
  for (const k of cells) if (fineSlot(g, k) >= 0) for (const [i, j] of vertices(k)) abs.set(j * W + i, height(minX + i * step, minZ + j * step));
  // (the cells a wall runs through hold a surface for each of its sides: their heights too, read before anything moves)
  const cutAt = cutOffsets(view, g), sides = new Map(), moved = new Map(moves.map((m) => [m.j * W + m.i, m.level]));
  for (const k of cells) {
    const c = cutOf(g, k);
    if (c) sides.set(k, vertices(k).map(([i, j, v]) => Array.from({ length: 1 << c.chords.length }, (_, r) => gridHeight(plain, minX + i * step, minZ + j * step) + f.cutRes[c.at + r * V * V + v])));
  }
  for (const { i, j, level } of moves) {
    abs.set(j * W + i, level);
    if (i % R === 0 && j % R === 0) {
      const k = (j / R) * cols + i / R, raw = Math.round(level / scale);
      view.setInt16(24 + k * 2, raw, true);
      g.heights[k] = raw * scale;
    }
  }
  const count = view.getUint32(24 + g.heights.length * 2 + 6, true), resAt = 24 + g.heights.length * 2 + 10 + count * 4;
  for (const k of cells) {
    const slot = fineSlot(g, k);
    if (slot < 0) continue;
    for (const [i, j, v] of vertices(k)) {
      const corner = i % R === 0 && j % R === 0, whole = cellsOf(i, j).every((c) => fineSlot(g, c) >= 0);
      const r = corner || !whole ? 0 : Math.round((abs.get(j * W + i) - gridHeight(plain, minX + i * step, minZ + j * step)) * 100);
      view.setInt16(resAt + (slot + v) * 2, r, true);
    }
  }
  for (const [k, heights] of sides) {
    const c = cutOf(g, k);
    vertices(k).forEach(([i, j, v], n) => {
      const x = minX + i * step, z = minZ + j * step, own = cutRegion(c, x, z), level = moved.get(j * W + i);
      heights[n].forEach((h, r) => view.setInt16(cutAt.get(k) + (r * V * V + v) * 2, Math.round(((r === own && level !== undefined ? level : h) - gridHeight(plain, x, z)) * 100), true));
    });
  }
  return { spots, moved: moves.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), dry = args.includes('--dry');
  const file = args.find((a) => !a.startsWith('--')) || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data', 'davos-terrain.bin');
  const b = fs.readFileSync(file), { buffer, spots, moved } = fillStreetHoles(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
  for (const s of spots.sort((a, c) => c.drop - a.drop)) console.log(`${s.drop.toFixed(1)} m over ${s.metres} m at ${s.x.toFixed(0)}, ${s.z.toFixed(0)}  ${s.name} (${s.id})`);
  console.log(`${spots.length} spots, ${moved} vertices ${dry ? 'would be ' : ''}laid to the street`);
  if (!dry && moved) fs.writeFileSync(file, Buffer.from(buffer));
}
