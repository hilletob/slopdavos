// tools/smooth-carriageway.mjs — the main road down the valley even where it is squeezed between the RhB's track and the
// Landwasser: a step over the finished data/davos-terrain.bin (after tools/smooth-teeth.mjs; tools/build-davos-terrain.mjs
// calls it). The street beds of the build are laid node by node against what else pulls at the ground there (the track's bed,
// the river's bank, a pond's wall), and single vertices are left half a metre over or under the road: waves in the asphalt.
//
// Along each of ROADS the height of the middle line (the mean across the carriageway) is smoothed over ±2 SIGMA m and
// every corner of every triangle under the carriageway is laid onto it, level across but for the evened crossfall. What
// belongs to another street, the track's own bed and the heads of bridges and tunnels stay; towards them the change fades.
// At a retaining wall only the road's side moves. Running it twice changes next to nothing.
//
// `tracks`: the same for the railway's bed (js/trams.js lays ballast and rails on the ground): level across for the ballast's
// whole width and without humps, where the 8 m grid drew the bank beside it up over the sleepers. Only round the places that
// lie more than OFF_BY m off; streets, other than the track's own, and bridges stay as they are. Where a track leaves the map the
// relief beyond (js/terrain-around.js, 50 m) knows no cutting: over the last RAMP m the bed goes evenly over to its height.
// usage: node tools/smooth-carriageway.mjs [in.bin] [out.bin] [tracks [edge]]   (`edge`: those last metres only)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { cellAt, cutRegion, plainHeight } from '../js/terrain-grid.js';
import { fillStreetHoles } from './street-holes.mjs';
import { readTerrain, terrainBytes } from './terrain-file.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const IN = process.argv[2] || path.join(DIR, '..', 'data', 'davos-terrain.bin'), OUT = process.argv[3] || IN;
const TRACKS = process.argv[4] === 'tracks', EDGE_ONLY = process.argv[5] === 'edge', BALLAST = 2.8, OFF_BY = 0.07, ROUND = 8;
const ROADS = (r) => r.name === 'Landwasserstrasse' && /^(primary|secondary)$/.test(r.kind) && !r.bridge && !r.tunnel;
const SIGMA = 9, STEP = TRACKS ? 1 : 2, SPAN = 28 / STEP, OVER = TRACKS ? 0.3 : 0.6, HEAD = TRACKS ? 3 : 14, FADE = TRACKS ? 8 : 16, RAMP = 48, AROUND = 64, TRACK = 2.2, MOST = TRACKS ? 2.6 : 1.6; // m
const DRIVE = /^(motorway|trunk|primary|secondary|tertiary)(_link)?$|^(residential|unclassified|living_street|service)$/;

const { raw, grid } = readTerrain(IN), { cols, cell, minX, minZ, heights, fine, channels } = grid, R = fine.R, V = R + 1, step = cell / R, CHUNK_LINE = 64;
const bare = { ...grid, channels: null }, surf = (x, z) => plainHeight(bare, x, z);
const isFine = (k) => !!(fine.mask[k >> 3] & (1 << (k & 7))), cutAt = (k) => (fine.cutMask && fine.cutMask[k >> 3] & (1 << (k & 7)) ? fine.cuts.get(k) : null);
const base = (k, a, b) => { const h00 = heights[k], h10 = heights[k + 1], h01 = heights[k + cols], h11 = heights[k + cols + 1], u = a / R, v = b / R; return u >= v ? h00 + u * (h10 - h00) + v * (h11 - h10) : h00 + v * (h01 - h00) + u * (h11 - h01); };
const FW = (cols - 1) * R + 1, vert = (k, a, b) => ((((k / cols) | 0) * R + b) * FW + (k % cols) * R + a);
const px = (q) => minX + (q % FW) * step, pz = (q) => minZ + Math.floor(q / FW) * step;

// The other things near a road, by cells of 32 m: { pts, r }: a point within r of the line is theirs
const near = new Map(), put = (pts, r, id) => { for (let i = 0; i + 3 < pts.length; i += 2) { const [ax, az, bx, bz] = pts.slice(i, i + 4); for (let c = Math.floor((Math.min(ax, bx) - r) / 32); c <= Math.floor((Math.max(ax, bx) + r) / 32); c++) for (let d = Math.floor((Math.min(az, bz) - r) / 32); d <= Math.floor((Math.max(az, bz) + r) / 32); d++) { const k = `${c},${d}`; if (!near.has(k)) near.set(k, []); near.get(k).push({ ax, az, bx, bz, r, id }); } } };
const toSeg = (s, x, z) => { const dx = s.bx - s.ax, dz = s.bz - s.az, t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1e-9))); return Math.hypot(s.ax + dx * t - x, s.az + dz * t - z); };
/** The tracks on the ground, the pieces that follow one another put together */
function trackLines() {
  const lines = DAVOS_DATA.railways.filter((r) => r.kind === 'narrow_gauge' && !r.bridge && !r.tunnel).map((r) => ({ id: r.id, width: BALLAST, pts: [...r.pts] }));
  const head = (l, end) => (end ? l.pts.slice(-2) : l.pts.slice(0, 2)).map((v) => v.toFixed(2)).join(), turned = (l) => { const o = []; for (let i = l.pts.length - 2; i >= 0; i -= 2) o.push(l.pts[i], l.pts[i + 1]); l.pts = o; };
  for (let again = true; again;) {
    again = false;
    const at = new Map();
    for (const l of lines) for (const e of [0, 1]) { const k = head(l, e); at.set(k, [...(at.get(k) || []), [l, e]]); }
    for (const two of at.values()) {
      if (two.length !== 2 || two[0][0] === two[1][0]) continue; // (at a switch three meet: each ends there)
      const [[a, ea], [b, eb]] = two;
      if (!ea) turned(a);
      if (eb) turned(b);
      a.pts.push(...b.pts.slice(2)); lines.splice(lines.indexOf(b), 1); again = true;
      break;
    }
  }
  return lines;
}
const roads = TRACKS ? trackLines() : DAVOS_DATA.roads.filter(ROADS), own = new Set(roads.map((r) => r.id));
for (const r of DAVOS_DATA.roads) if (r.bridge || r.tunnel) put(r.pts, HEAD, r.id); else if (DRIVE.test(r.kind) && !own.has(r.id)) put(r.pts, r.width / 2 + 1, r.id);
for (const r of DAVOS_DATA.railways) if (!TRACKS || r.bridge || r.tunnel) put(r.pts, r.bridge || r.tunnel ? HEAD : TRACK, r.id);
// (a path up in the bank by the track keeps its bed, but for the corners right beside the ballast)
if (TRACKS) for (const r of DAVOS_DATA.roads) if (!r.bridge && !r.tunnel && !DRIVE.test(r.kind)) put(r.pts, (r.width || 1.5) / 2 + 1, 'path');
/** How far (x, z) is from the nearest place that is not the road's own (0: on it) */
const clear = (x, z, reach, paths = true) => { let d = reach; for (const s of near.get(`${Math.floor(x / 32)},${Math.floor(z / 32)}`) || []) if (paths || s.id !== 'path') d = Math.min(d, Math.max(0, toSeg(s, x, z) - s.r)); return d; };

// The height of each road's middle line, smoothed
const lines = [];
for (const r of roads) {
  const P = [], half = r.width / 2;
  let s0 = 0;
  for (let i = 0; i + 3 < r.pts.length; i += 2) {
    const [ax, az, bx, bz] = r.pts.slice(i, i + 4), L = Math.hypot(bx - ax, bz - az);
    for (let s = Math.ceil(s0 / STEP) * STEP - s0; s < L; s += STEP) P.push({ x: ax + ((bx - ax) * s) / L, z: az + ((bz - az) * s) / L, ux: (bx - ax) / L, uz: (bz - az) / L });
    s0 += L;
  }
  // (the Arosa line leaves the grid: not out there)
  const all = [...P];
  if (TRACKS) { const w = 2 * cell, on = P.filter((p) => [-w, w].every((a) => [-w, w].every((b) => cellAt(grid, p.x + a, p.z + b) >= 0))); P.length = 0; P.push(...on); }
  if (P.length < 8) continue;
  const at = (p, o) => surf(p.x - p.uz * o, p.z + p.ux * o);
  for (const p of P) { const h = [-0.7, -0.35, 0, 0.35, 0.7].map((o) => at(p, o * half)).sort((a, b) => a - b); p.y = (h[1] + h[2] + h[3]) / 3; p.fall = Math.max(-0.05, Math.min(0.05, (at(p, 0.7 * half) - at(p, -0.7 * half)) / (1.4 * half))); }
  // (twice, the tracks' oftener: the pits and lumps left out of the mean the second time)
  const smooth = (key, val, near = 0.12) => P.map((_, i) => { let n = 0, sum = 0, slope = 0, nn = 0; for (let j = Math.max(0, i - SPAN); j <= Math.min(P.length - 1, i + SPAN); j++) { const t = (j - i) * STEP, w = Math.exp((-t * t) / (2 * SIGMA * SIGMA)) * (val ? 1 / (1 + ((P[j][key] - val[j]) / near) ** 2) : 1); n += w; sum += w * P[j][key]; slope += w * t; nn += w * t * t; } const mean = sum / n, tm = slope / n; let c = 0; for (let j = Math.max(0, i - SPAN); j <= Math.min(P.length - 1, i + SPAN); j++) { const t = (j - i) * STEP, w = Math.exp((-t * t) / (2 * SIGMA * SIGMA)) * (val ? 1 / (1 + ((P[j][key] - val[j]) / near) ** 2) : 1); c += w * (t - tm) * (P[j][key] - mean); } const v = nn - n * tm * tm; return mean - tm * (v > 1e-6 ? c / v : 0); });
  let y = smooth('y');
  for (const near of TRACKS ? [0.5, 0.35, 0.25, 0.17, 0.12] : [0.12]) y = smooth('y', y, near);
  lines.push({ r, P, all, half, at, y, smooth });
}
// (where tracks run together at a yard's switches they come to one height, or the step between them lies across both beds: in
// Filisur, FILISUR; the stations up the valley lie right, and platforms and houses stand on their ground)
if (TRACKS && !EDGE_ONLY) {
  const cells = new Map(), key = (x, z) => `${Math.floor(x / 5)},${Math.floor(z / 5)}`, APART = 8, ONE = 5.5, FILISUR = -9000;
  lines.forEach((l) => l.P.forEach((p, i) => { const k = key(p.x, p.z); if (!cells.has(k)) cells.set(k, []); cells.get(k).push({ l, i, p }); }));
  for (const l of lines) l.beside = l.P.map((p) => {
    if (p.x > FILISUR) return null;
    let best = null, bd = APART;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const o of cells.get(key(p.x + a * 5, p.z + b * 5)) || []) if (o.l !== l) { const d = Math.hypot(o.p.x - p.x, o.p.z - p.z); if (d < bd) { bd = d; best = o; } }
    return best && { l: best.l, i: best.i, w: Math.min(1, (APART - bd) / (APART - ONE)) / 2 };
  });
  for (let n = 0; n < 24; n++) {
    const next = lines.map((l) => l.y.map((y, i) => { const o = l.beside[i], e = o ? o.l.y[o.i] - y : 0; return Math.abs(e) < 1.5 ? y + o?.w * e || y : y; })); // (more than that: a track on a level of its own)
    lines.forEach((l, m) => { const v = next[m]; if (l.beside.some(Boolean)) l.y = v.map((y, i) => (v[Math.max(0, i - 3)] + 2 * y + v[Math.min(v.length - 1, i + 3)]) / 4); });
  }
}
for (const { r, P, all, half, at, y, smooth } of lines) {
  const fall = TRACKS ? P.map(() => 0) : smooth('fall');
  // (the tracks only where they lie off it, and ROUND m before and after)
  if (TRACKS) {
    const off = P.map((p, i) => [-1, -0.5, 0, 0.5, 1].some((o) => Math.abs(at(p, o * half) - y[i]) > OFF_BY));
    P.forEach((p, i) => { let d = Infinity; for (let j = Math.max(0, i - 2 * ROUND); j <= Math.min(P.length - 1, i + 2 * ROUND); j++) if (off[j]) d = Math.min(d, Math.abs(i - j) * STEP); p.part = Math.max(0, Math.min(1, 2 - d / ROUND)); });
  }
  // (out over the map's edge)
  if (EDGE_ONLY) for (const p of P) p.part = 0;
  if (process.env.WEST_OF) for (const p of P) if (p.x > +process.env.WEST_OF) p.part = 0; // (a second run over one part of the map only)
  if (TRACKS) {
    const inMap = (p) => cellAt(grid, p.x, p.z) >= 0; // (the fields', on the file that has them: run it on the finished one, `edge`)
    for (const dir of [-1, 1]) {
      const last = dir < 0 ? 0 : P.length - 1, rest = [];
      for (let i = all.indexOf(P[last]) + dir; all[i] && inMap(all[i]); i += dir) rest.push(all[i]);
      const k = all.indexOf(P[last]) + dir * (rest.length + 1);
      if (!all[k] || rest.length * STEP > 60) continue; // (ends within the map)
      const e = rest[rest.length - 1] || P[last], F = (grid.fields ? grid.fields.n : 1) * cell, line = (v, o) => o + Math.round((v - o) / F) * F, X = line(e.x, minX), Z = line(e.z, minZ), along = Math.abs(e.x - X) > Math.abs(e.z - Z);
      // (the relief's edge: a line from one of its nodes to the next, both on the map's own ground)
      const t = along ? (e.x - minX) / AROUND : (e.z - minZ) / AROUND, f = Math.floor(t);
      const edge = (m) => (along ? surf(minX + m * AROUND, Z) : surf(X, minZ + m * AROUND)), out = edge(f) + (t - f) * (edge(f + 1) - edge(f));
      const inner = P.map((_, i) => i).filter((i) => Math.abs(i - last) * STEP <= RAMP - rest.length * STEP), from = y[(dir < 0 ? inner[inner.length - 1] : inner[0]) ?? last];
      const ramp = (d) => { const w = Math.max(0, Math.min(1, 1 - d / RAMP)); return from + (out - from) * w; };
      const off = Math.max(...[...inner.map((i) => P[i]), ...rest].map((p, i) => Math.abs(at(p, 0) - ramp(i < inner.length ? rest.length * STEP + Math.abs(inner[i] - last) * STEP : (rest.length - 1 - (i - inner.length)) * STEP))));
      console.log(`[tracks] ${r.id} over the map's edge at ${e.x.toFixed(0)} ${e.z.toFixed(0)}: bed ${from.toFixed(1)}, outside ${out.toFixed(1)}, up to ${off.toFixed(1)} m off an even way`);
      if (off < 1.45) continue; // (a small step is left: the ramp would pull the siding beside it aslant)
      for (const i of inner) { y[i] = ramp(rest.length * STEP + Math.abs(i - last) * STEP); P[i].part = 1; P[i].free = true; }
      const more = rest.map((p, i) => Object.assign(p, { part: 1, free: true, h: ramp((rest.length - 1 - i) * STEP) }));
      if (dir < 0) { more.reverse(); P.unshift(...more); y.unshift(...more.map((p) => p.h)); fall.unshift(...more.map(() => 0)); } else { P.push(...more); y.push(...more.map((p) => p.h)); fall.push(...more.map(() => 0)); }
    }
  }
  r.profile = { P, y, fall, half };
}

// The fine level reaches a cell beyond the carriageway's edges: where it ended there, the edge hung on the line between two
// nodes of the 8 m grid, one on the road and one up the bank, and came out in teeth.
let added = 0;
{
  const add = new Set();
  const reach = (r, x, z, ux, uz) => {
    const w = r.width / 2 + OVER + step;
    for (let o = -1; o <= 1; o += 0.25) {
      const i = Math.floor((x - uz * o * w - minX) / cell), k = Math.floor((z + ux * o * w - minZ) / cell) * cols + i;
      if (i >= 0 && i < cols - 1 && k >= 0 && k < cols * grid.rows && !isFine(k)) add.add(k);
    }
  };
  if (TRACKS) { for (const r of roads) for (const p of r.profile?.P || []) if (p.part > 0) reach(r, p.x, p.z, p.ux, p.uz); }
  else for (const r of roads) for (let i = 0; i + 3 < r.pts.length; i += 2) {
    const [ax, az, bx, bz] = r.pts.slice(i, i + 4), L = Math.hypot(bx - ax, bz - az) || 1, n = Math.ceil(L / 2);
    for (let m = 0; m <= n; m++) reach(r, ax + ((bx - ax) * m) / n, az + ((bz - az) * m) / n, (bx - ax) / L, (bz - az) / L);
  }
  if (add.size) {
    const cells = [...fine.slot.keys(), ...add].sort((p, q) => p - q), res = new Float32Array(cells.length * V * V), slot = new Map();
    cells.forEach((k, m) => { const o = fine.slot.get(k); if (o !== undefined) res.set(fine.res.subarray(o, o + V * V), m * V * V); slot.set(k, m * V * V); });
    for (const k of add) fine.mask[k >> 3] |= 1 << (k & 7);
    fine.res = res; fine.slot = slot; added = add.size;
  }
}
const want = new Map(), region = new Map(); // vertex -> { d, y } (from the nearest place of a road); `cell/region/vertex of the cell` -> the same, in a retaining wall's cell
const take = (map, key, d, y, part, off, free) => { const o = map.get(key); if (!o || d < o.d) map.set(key, { d, y, part, off, free }); };
for (const r of roads) {
  const { P, y, fall, half } = r.profile || {};
  if (!P) continue;
  P.forEach((p, i) => {
    if (TRACKS && !(p.part > 0)) return;
    // (towards the ends the road goes over into the next piece, one of ROADS too, or into a bridge)
    const n = Math.max(2, Math.ceil(half));
    for (let o = -n; o <= n; o++) for (const along of [0, 1]) {
      const off = (o / n) * (half + OVER), x = p.x - p.uz * off + p.ux * along, z = p.z + p.ux * off + p.uz * along;
      const I = Math.floor((x - minX) / step), J = Math.floor((z - minZ) / step), u = (x - minX) / step - I, v = (z - minZ) / step - J, k = Math.floor(J / R) * cols + Math.floor(I / R);
      if (I < 0 || J < 0 || I >= FW - 1 || J >= (grid.rows - 1) * R || !isFine(k)) continue; // (past the map's edge a cell would be one of the other side)
      const c = cutAt(k), g = c ? cutRegion(c, x, z) : 0, a = I % R, b = J % R;
      for (const [da, db] of [[0, 0], [1, 1], u >= v ? [1, 0] : [0, 1]]) {
        const q = vert(k, a + da, b + db), vx = px(q), vz = pz(q), t = (vx - p.x) * p.ux + (vz - p.z) * p.uz, side = (vx - p.x) * -p.uz + (vz - p.z) * p.ux;
        const d = Math.hypot(vx - p.x, vz - p.z), j = Math.max(0, Math.min(P.length - 1, i + Math.round(t / STEP))), h = y[j] + fall[j] * Math.max(-half, Math.min(half, side));
        if (!c || cutRegion(c, vx, vz) === g) take(want, q, d, h, p.part ?? 1, Math.abs(side), p.free);
        if (c) take(region, `${k}/${g}/${(b + db) * V + a + da}`, d, h, p.part ?? 1, 0, p.free);
      }
    }
  });
}
// How much of it: none on what is another's, all of it FADE m away from a bridge's or a tunnel's head
const ends = DAVOS_DATA.roads.concat(DAVOS_DATA.railways).filter((r) => r.bridge || r.tunnel);
const toEnd = (x, z) => { let d = Infinity; for (const r of ends) for (let i = 0; i + 3 < r.pts.length; i += 2) { const [ax, az, bx, bz] = r.pts.slice(i, i + 4); if (Math.min(ax, bx) - x > 40 || x - Math.max(ax, bx) > 40 || Math.min(az, bz) - z > 40 || z - Math.max(az, bz) > 40) continue; d = Math.min(d, toSeg({ ax, az, bx, bz }, x, z)); } return d; };
// (under the tracks: every corner of a triangle their rails lie on)
const share = new Map();
if (!TRACKS) for (const r of DAVOS_DATA.railways) for (let i = 0; i + 3 < r.pts.length; i += 2) {
  const [ax, az, bx, bz] = r.pts.slice(i, i + 4), L = Math.hypot(bx - ax, bz - az) || 1, n = Math.ceil(L / 0.8);
  for (let m = 0; m <= n; m++) for (const o of [-1.1, 0, 1.1]) {
    const x = ax + ((bx - ax) * m) / n - ((bz - az) / L) * o, z = az + ((bz - az) * m) / n + ((bx - ax) / L) * o, k = Math.floor((z - minZ) / cell) * cols + Math.floor((x - minX) / cell), w = isFine(k) ? step : cell;
    const u = (x - minX) / w, v = (z - minZ) / w, I = Math.floor(u), J = Math.floor(v), f = w / step, q = J * f * FW + I * f;
    for (const p of [q, q + f * (FW + 1), u - I >= v - J ? q + f : q + f * FW]) share.set(p, 0);
  }
}
const BESIDE = 3; // m from the track's middle: its own, whatever path runs by
const shareAt = (q) => { let w = share.get(q); if (w === undefined) { const x = px(q), z = pz(q); share.set(q, (w = Math.min(1, clear(x, z, 3, !(want.get(q)?.off < BESIDE)) / 1.5) * Math.max(0, Math.min(1, (toEnd(x, z) - HEAD) / FADE)))); } return w; };
const moved = (was, o, q) => o.free ? o.y : was + Math.max(-MOST, Math.min(MOST, o.y - was)) * shareAt(q) * o.part;

// Into the grid: the absolute heights of every cell touched, the nodes that cannot carry a residual moved themselves
const dirty = new Set();
for (const q of want.keys()) { const I = q % FW, J = Math.floor(q / FW); for (const j of [Math.floor((J - 1) / R), Math.floor(J / R)]) for (const i of [Math.floor((I - 1) / R), Math.floor(I / R)]) dirty.add(j * cols + i); }
const abs = new Map();
let count = 0, sum = 0, most = 0;
const seen = new Set();
for (const k of dirty) {
  if (!isFine(k)) continue;
  const o = fine.slot.get(k), c = cutAt(k), W = Float64Array.from({ length: V * V }, (_, i) => base(k, i % V, (i / V) | 0) + fine.res[o + i]);
  const C = c ? Float64Array.from({ length: (V * V) << c.chords.length }, (_, i) => base(k, i % V, ((i % (V * V)) / V) | 0) + fine.cutRes[c.at + i]) : null;
  for (let i = 0; i < V * V; i++) { const q = vert(k, i % V, (i / V) | 0), w = want.get(q); if (!w) continue; const y = moved(W[i], w, q), d = Math.abs(y - W[i]); if (!seen.has(q)) { seen.add(q); if (d > 0.02) { count++; sum += d; most = Math.max(most, d); } } W[i] = y; }
  if (C) for (let i = 0; i < C.length; i++) { const q = vert(k, i % V, ((i % (V * V)) / V) | 0), g = (i / (V * V)) | 0, mine = cutRegion(c, px(q), pz(q)) === g, w = mine ? want.get(q) : region.get(`${k}/${g}/${i % (V * V)}`); if (w) C[i] = moved(C[i], w, q); }
  abs.set(k, { W, C, o, c });
}
for (const q of want.keys()) {
  const I = q % FW, J = Math.floor(q / FW);
  if (I % R || J % R) continue;
  const i = I / R, j = J / R, n = j * cols + i;
  if ([n, n - 1, n - cols, n - cols - 1].every(isFine) && i % CHUNK_LINE && j % CHUNK_LINE) continue;
  const k = [[n, 0], [n - 1, R], [n - cols, R * V], [n - cols - 1, R * V + R]].find(([m]) => abs.has(m));
  if (k) heights[n] = Math.round(abs.get(k[0]).W[k[1]] * 10) / 10;
}
for (const [k, { W, C, o, c }] of abs) {
  const i = k % cols, j = (k - i) / cols;
  for (let v = 0; v < V * V; v++) {
    const a = v % V, b = (v / V) | 0, n = (j + b / R) * cols + i + a / R;
    // (on an edge towards a plain cell, or where the terrain's chunks meet: on the line between the nodes)
    const node = a % R === 0 && b % R === 0, plain = node ? !([n, n - 1, n - cols, n - cols - 1].every(isFine) && (i + a / R) % CHUNK_LINE && (j + b / R) % CHUNK_LINE)
      : (b === 0 && (!isFine(k - cols) || j % CHUNK_LINE === 0)) || (b === R && (!isFine(k + cols) || (j + 1) % CHUNK_LINE === 0)) || (a === 0 && (!isFine(k - 1) || i % CHUNK_LINE === 0)) || (a === R && (!isFine(k + 1) || (i + 1) % CHUNK_LINE === 0));
    const h = base(k, a, b);
    fine.res[o + v] = plain ? 0 : Math.round((W[v] - h) * 100) / 100;
    if (C) for (let g = 0; g < 1 << c.chords.length; g++) fine.cutRes[c.at + g * V * V + v] = Math.round((C[g * V * V + v] - h) * 100) / 100;
  }
}
// (the crossfall is evened out: where a bank reached into the carriageway a pit may be left, filled as in the build before)
const bytes = terrainBytes(raw, grid, channels?.list), filled = EDGE_ONLY || process.argv.includes('--packed') ? {} : fillStreetHoles(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)); // (not on the packed file)
fs.writeFileSync(OUT, filled.moved ? Buffer.from(filled.buffer) : bytes);
console.log(`[${TRACKS ? 'tracks' : 'carriageway'}] ${roads.length} pieces, ${added} cells made fine, ${want.size} vertices under them, ${count} moved (mean ${(sum / Math.max(1, count)).toFixed(2)} m, the most ${most.toFixed(2)} m); wrote ${OUT}`);
