// tools/streets-onto-survey.mjs — streets the build laid metres over or under where they run, onto swisstopo's 2 m model: a step over
// the finished data/davos-terrain.bin (before tools/smooth-carriageway.mjs; tools/build-davos-terrain.mjs calls it).
// The beds of the build give way where a node of the 8 m grid is held by a track, a house or a river (MAX_GIVE, 3 m): the
// Landwasserstrasse lay level with the railway that runs 3 m over it. Here every stretch more than OFF m off is laid on the
// model's own height, even along and across; the ground beside it, SIDE m out, goes over to the model's with it (the bank up to
// the railway, down to the river). The track's own ground, a stream's bed and the heads of bridges and tunnels stay. A
// stretch that comes out rougher than it was is left as the build had it (squeezed between a track and a river at another
// height it wants a wall, which tools/part-streets.mjs cuts), and so is one whose ground a house stands on.
// usage: node tools/streets-onto-survey.mjs [in.bin] [out.bin] [--list] [--area=x0,z0,x1,z1 (only there)] [--houses (not minding them: where none is
// built by hand on the ground as it was)] [--all (every stretch, however rough: a whole village at once meets itself)]
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { channelAt } from '../js/channels.js';
import { cutRegion, plainHeight } from '../js/terrain-grid.js';
import { loadModel, model, readTerrain, terrainBytes } from './terrain-file.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url)), LIST = process.argv.includes('--list'), HOUSES = process.argv.includes('--houses'), ALL = process.argv.includes('--all'), AREA = process.argv.find((a) => a.startsWith('--area='))?.slice(7).split(',').map(Number), files = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const IN = files[0] || path.join(DIR, '..', 'data', 'davos-terrain.bin'), OUT = files[1] || IN;
const DRIVE = /^(motorway|trunk|primary|secondary|tertiary)(_link)?$|^(residential|unclassified|living_street|service)$/;
const STEP = 2, OFF = 1, STILL_OFF = 0.5, LEAST = 12, PART = 50, ROUND = 30, JOINT = 0.9, FOOT = 0.25, WILD = 7, EVEN = 0.45, SIGMA = 7, EASE = 26, SIDE = 13, OVER = 0.6, CROSSFALL = 0.05, HEAD = 10, HEAD_EASE = 14, BALLAST = 2.3, SLEEPERS = 1.2, CHUNK_LINE = 64, WORSE = 4, WORSE_PART = 0.06; // m

const cellsOf = (size) => { const map = new Map(), key = (x, z) => `${Math.floor(x / size)},${Math.floor(z / size)}`; return { add: (x, z, v) => { const k = key(x, z); if (!map.has(k)) map.set(k, []); map.get(k).push(v); }, near: function* (x, z) { const i = Math.floor(x / size), j = Math.floor(z / size); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) yield* map.get(`${i + a},${j + b}`) || []; } }; };
const ease = (t) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };
/** A line every STEP m: { x, z, ux, uz } */
function along(pts, every = STEP) {
  const P = [];
  let s0 = 0;
  for (let i = 0; i + 3 < pts.length; i += 2) {
    const [ax, az, bx, bz] = pts.slice(i, i + 4), L = Math.hypot(bx - ax, bz - az);
    for (let s = Math.ceil(s0 / every) * every - s0; s < L; s += every) P.push({ x: ax + ((bx - ax) * s) / L, z: az + ((bz - az) * s) / L, ux: (bx - ax) / L, uz: (bz - az) / L });
    s0 += L;
  }
  return P;
}
/** `key` of P as an even line along it (a Gaussian-weighted local line, the lumps left out the second time) */
function even(P, key) {
  const n = Math.ceil((3 * SIGMA) / STEP);
  let was = null;
  for (let round = 0; round < 3; round++) {
    was = P.map((_, i) => {
      let w0 = 0, w1 = 0, w2 = 0, h0 = 0, h1 = 0;
      for (let j = Math.max(0, i - n); j <= Math.min(P.length - 1, i + n); j++) {
        if (!Number.isFinite(P[j][key])) continue;
        const t = (j - i) * STEP, w = Math.exp((-t * t) / (2 * SIGMA * SIGMA)) * (was ? 1 / (1 + ((P[j][key] - was[j]) / 0.3) ** 2) : 1);
        w0 += w; w1 += w * t; w2 += w * t * t; h0 += w * P[j][key]; h1 += w * t * P[j][key];
      }
      const det = w0 * w2 - w1 * w1;
      return det > 1e-6 ? (h0 * w2 - h1 * w1) / det : h0 / w0;
    });
  }
  return was;
}
const mid = (list) => { const s = list.filter(Number.isFinite).sort((a, b) => a - b); return s.length ? s[s.length >> 1] : NaN; };

const first = readTerrain(IN), B = first.grid, edge = 4 * B.cell, inside = (p) => p.x > B.minX + edge && p.z > B.minZ + edge && p.x < B.minX + (B.cols - 1) * B.cell - edge && p.z < B.minZ + (B.rows - 1) * B.cell - edge;
await loadModel(B.minX, B.minX + (B.cols - 1) * B.cell, B.minZ, B.minZ + (B.rows - 1) * B.cell);

// The streets: their height as built, and in the model
const bare = { ...B, channels: null }, streets = [], built = (p, o = 0) => plainHeight(bare, p.x - p.uz * o, p.z + p.ux * o);
for (const r of DAVOS_DATA.roads) {
  if (!DRIVE.test(r.kind) || r.bridge || r.tunnel) continue;
  const half = r.width / 2, P = along(r.pts).filter(inside);
  if (AREA && !P.some((p) => p.x > AREA[0] && p.z > AREA[1] && p.x < AREA[2] && p.z < AREA[3])) continue;
  if (P.length < 4) continue;
  for (const p of P) {
    p.half = half; p.was = mid([-0.6, -0.3, 0, 0.3, 0.6].map((o) => built(p, o * half)));
    const m = [-0.6, -0.3, 0, 0.3, 0.6].map((o) => model(p.x - p.uz * o * half, p.z + p.ux * o * half));
    p.survey = mid(m); p.across = (m[4] - m[0]) / (1.2 * half);
  }
  const s = even(P, 'survey'), e = even(P, 'was'), f = even(P, 'across');
  P.forEach((p, i) => { p.lump = Math.abs(p.survey - s[i]); p.s = s[i]; p.e = e[i]; p.f = Math.max(-CROSSFALL, Math.min(CROSSFALL, f[i])); });
  streets.push({ id: r.id, name: r.name || r.kind, P });
}
// The stretches off it, where the model shows an even road
const runs = [];
for (const { id, name, P } of streets) for (let i = 0; i < P.length; i++) {
  const d = (p) => p.e - p.s;
  if (!(Math.abs(d(P[i])) > OFF)) continue;
  let a = i, b = i;
  while (a > 0 && Math.abs(d(P[a - 1])) > STILL_OFF && d(P[a - 1]) * d(P[i]) > 0) a--;
  while (b + 1 < P.length && Math.abs(d(P[b + 1])) > STILL_OFF && d(P[b + 1]) * d(P[i]) > 0) b++;
  const part = P.slice(a, b + 1), worst = Math.max(...part.map((p) => Math.abs(d(p)))), lump = [...part].map((p) => p.lump).sort((u, v) => u - v)[Math.floor(part.length * 0.8)];
  // (a long one in parts of PART m, each laid or left for itself)
  const parts = Math.max(1, Math.round((part.length * STEP) / PART));
  if (part.length * STEP >= LEAST && worst < WILD && lump < EVEN) for (let n = 0; n < parts; n++) {
    const from = a + Math.round((n * part.length) / parts), to = a + Math.round(((n + 1) * part.length) / parts) - 1;
    runs.push({ id, name, P, a: from, b: to, worst: P.slice(from, to + 1).reduce((m, p) => (Math.abs(d(p)) > Math.abs(d(m)) ? p : m)) });
  }
  i = b;
}

// What stays: the ground under the tracks, the heads of bridges and tunnels
const heads = cellsOf(32), rails = cellsOf(16);
for (const r of [...DAVOS_DATA.roads, ...DAVOS_DATA.railways]) if (r.bridge || r.tunnel) for (const p of along(r.pts, 4)) heads.add(p.x, p.z, p);
for (const r of DAVOS_DATA.railways) if (!r.bridge && !r.tunnel) for (const p of along(r.pts, 1)) rails.add(p.x, p.z, p);
const nearest = (set, x, z) => { let d = Infinity; for (const p of set.near(x, z)) d = Math.min(d, Math.hypot(p.x - x, p.z - z)); return d; };
const headShare = (x, z) => ease((nearest(heads, x, z) - HEAD) / HEAD_EASE);

/** The terrain with `take` of the runs laid: { raw, grid } */
function lay(take) {
  const { raw, grid } = readTerrain(IN), { cols, cell, minX, minZ, heights, fine } = grid, R = fine.R, V = R + 1, step = cell / R, FW = (cols - 1) * R + 1;
  const isFine = (k) => !!(fine.mask[k >> 3] & (1 << (k & 7))), vert = (k, a, b) => (((k / cols) | 0) * R + b) * FW + (k % cols) * R + a, px = (q) => minX + (q % FW) * step, pz = (q) => minZ + Math.floor(q / FW) * step;
  const base = (k, a, b) => { const h00 = heights[k], h10 = heights[k + 1], h01 = heights[k + cols], h11 = heights[k + cols + 1], u = a / R, v = b / R; return u >= v ? h00 + u * (h10 - h00) + v * (h11 - h10) : h00 + v * (h01 - h00) + u * (h11 - h01); };
  const cutAt = (k) => (fine.cutMask && fine.cutMask[k >> 3] & (1 << (k & 7)) ? fine.cuts.get(k) : null);
  // (how much of the survey at a place: all of it on a stretch, none EASE m off it, whatever street it is on: they meet evenly)
  const on = cellsOf(32);
  for (const r of take) for (let i = r.a; i <= r.b; i++) on.add(r.P[i].x, r.P[i].z, r.P[i]);
  const want = new Map(), beside = new Map();
  for (const { P } of streets) for (const p of P) {
    const w = ease(1 - nearest(on, p.x, p.z) / EASE) * headShare(p.x, p.z);
    if (!(w > 0) || Math.abs(p.e - p.s) > WILD) continue;
    const at = (x, z) => { const side = (x - p.x) * -p.uz + (z - p.z) * p.ux; return p.e + (p.s + p.f * Math.max(-p.half, Math.min(p.half, side)) - p.e) * w; };
    const n = Math.ceil(p.half) + 1;
    for (let o = -n; o <= n; o++) for (const t of [0, 1]) {
      const off = (o / n) * (p.half + OVER), x = p.x - p.uz * off + p.ux * t, z = p.z + p.ux * off + p.uz * t, I = Math.floor((x - minX) / step), J = Math.floor((z - minZ) / step), u = (x - minX) / step - I, v = (z - minZ) / step - J;
      for (const q of [J * FW + I, (J + 1) * FW + I + 1, u >= v ? J * FW + I + 1 : (J + 1) * FW + I]) { const d = Math.hypot(px(q) - p.x, pz(q) - p.z), o2 = want.get(q); if (!o2 || d < o2.d) want.set(q, { d, y: at(px(q), pz(q)) }); }
    }
    const reach = p.half + SIDE;
    for (let J = Math.ceil((p.z - reach - minZ) / step); J <= (p.z + reach - minZ) / step; J++) for (let I = Math.ceil((p.x - reach - minX) / step); I <= (p.x + reach - minX) / step; I++) {
      const q = J * FW + I, d = Math.hypot(px(q) - p.x, pz(q) - p.z), s = w * (1 - ease((d - p.half - 3) / (SIDE - 3)));
      if (s > (beside.get(q) || 0)) beside.set(q, s);
    }
  }
  // (under the tracks every corner of a triangle the ballast lies on; the cells round a stretch are all fine in the end; where a
  // carriageway comes that near, only of those its sleepers lie on)
  const track = new Set(), ballast = new Set();
  for (const q of beside.keys()) for (const p of rails.near(px(q), pz(q))) {
    if (Math.hypot(p.x - px(q), p.z - pz(q)) > 7) continue;
    for (const o of [-BALLAST, -SLEEPERS, 0, SLEEPERS, BALLAST]) {
      const to = Math.abs(o) > SLEEPERS ? ballast : track;
      const x = p.x - p.uz * o, z = p.z + p.ux * o, u = (x - minX) / step, v = (z - minZ) / step, I = Math.floor(u), J = Math.floor(v), c = J * FW + I;
      to.add(c); to.add(c + FW + 1); to.add(u - I >= v - J ? c + 1 : c + FW);
    }
  }
  const target = new Map();
  for (const [q, s] of beside) {
    if (track.has(q)) continue;
    const x = px(q), z = pz(q), c = want.get(q);
    if (c) { target.set(q, () => c.y); continue; }
    if (ballast.has(q)) continue;
    if (channelAt(grid, x, z)) continue;
    const m = model(x, z), w = s * headShare(x, z);
    if (Number.isFinite(m) && w > 0) target.set(q, (was) => was + (Math.max(-WILD, Math.min(WILD, m - was))) * w);
  }
  // Every cell touched fine, its absolute heights, the nodes, and what the vertices lie over them
  const touched = new Set(), cellsAt = (q) => { const I = q % FW, J = Math.floor(q / FW), out = []; for (const j of [Math.floor((J - 1) / R), Math.floor(J / R)]) for (const i of [Math.floor((I - 1) / R), Math.floor(I / R)]) out.push(j * cols + i); return [...new Set(out)]; };
  for (const q of target.keys()) for (const k of cellsAt(q)) touched.add(k);
  for (const k of [...touched]) for (const d of [1, -1, cols, -cols]) touched.add(k + d);
  const fresh = [...touched].filter((k) => !isFine(k));
  if (fresh.length) {
    const cells = [...fine.slot.keys(), ...fresh].sort((p, q) => p - q), res = new Float32Array(cells.length * V * V), slot = new Map();
    cells.forEach((k, m) => { const o = fine.slot.get(k); if (o !== undefined) res.set(fine.res.subarray(o, o + V * V), m * V * V); slot.set(k, m * V * V); });
    for (const k of fresh) fine.mask[k >> 3] |= 1 << (k & 7);
    fine.res = res; fine.slot = slot;
  }
  const abs = new Map(), moved = new Map();
  for (const k of touched) {
    const o = fine.slot.get(k), c = cutAt(k), W = Float64Array.from({ length: V * V }, (_, i) => base(k, i % V, (i / V) | 0) + fine.res[o + i]), C = c ? Float64Array.from({ length: (V * V) << c.chords.length }, (_, i) => base(k, i % V, ((i % (V * V)) / V) | 0) + fine.cutRes[c.at + i]) : null;
    for (let i = 0; i < V * V; i++) { const q = vert(k, i % V, (i / V) | 0), t = target.get(q); if (t) { const y = t(W[i]); moved.set(q, y - W[i]); W[i] = y; } }
    // (at a retaining wall the vertex's own side only)
    if (C) for (let i = 0; i < C.length; i++) { const q = vert(k, i % V, ((i % (V * V)) / V) | 0), t = target.get(q); if (t && cutRegion(c, px(q), pz(q)) === ((i / (V * V)) | 0)) C[i] = t(C[i]); }
    abs.set(k, { W, C, o, c });
  }
  for (const q of target.keys()) { const I = q % FW, J = Math.floor(q / FW); if (I % R || J % R) continue; const n = (J / R) * cols + I / R, k = [[n, 0], [n - 1, R], [n - cols, R * V], [n - cols - 1, R * V + R]].find(([m]) => abs.has(m)); heights[n] = Math.round(abs.get(k[0]).W[k[1]] * 10) / 10; }
  for (const [k, { W, C, o, c }] of abs) {
    const i = k % cols, j = (k - i) / cols;
    for (let v = 0; v < V * V; v++) {
      const a = v % V, b = (v / V) | 0, n = (j + (b === R ? 1 : 0)) * cols + i + (a === R ? 1 : 0), node = a % R === 0 && b % R === 0;
      const plain = node ? !([n, n - 1, n - cols, n - cols - 1].every(isFine) && (i + a / R) % CHUNK_LINE && (j + b / R) % CHUNK_LINE)
        : (b === 0 && (!isFine(k - cols) || j % CHUNK_LINE === 0)) || (b === R && (!isFine(k + cols) || (j + 1) % CHUNK_LINE === 0)) || (a === 0 && (!isFine(k - 1) || i % CHUNK_LINE === 0)) || (a === R && (!isFine(k + 1) || (i + 1) % CHUNK_LINE === 0));
      const h = base(k, a, b);
      fine.res[o + v] = plain ? 0 : Math.round((W[v] - h) * 100) / 100;
      if (C) for (let g = 0; g < 1 << c.chords.length; g++) fine.cutRes[c.at + g * V * V + v] = Math.round((C[g * V * V + v] - h) * 100) / 100;
    }
  }
  return { raw, grid, moved, fresh: fresh.length };
}
/** How rough the streets lie within ROUND m of a stretch, m of it: waves along, a lean across; and how far off the survey the stretch is */
const samples = cellsOf(ROUND);
for (const { P } of streets) P.forEach((p, i) => { p.P = P; p.i = i; if (i > 1 && i < P.length - 2) samples.add(p.x, p.z, p); });
function rough(grid, r) {
  const g = { ...grid, channels: null }, h = (p, o = 0) => plainHeight(g, p.x - p.uz * o, p.z + p.ux * o);
  if (!r.round) { r.round = new Set(); for (let i = r.a; i <= r.b; i += 4) for (const p of samples.near(r.P[i].x, r.P[i].z)) if (Math.hypot(p.x - r.P[i].x, p.z - r.P[i].z) < ROUND) r.round.add(p); }
  let waves = 0, lean = 0, off = 0;
  for (const p of r.round) { const o = p.half * 0.8; if (Math.abs(h(p.P[p.i - 2]) - 2 * h(p) + h(p.P[p.i + 2])) / 4 > 0.08) waves += STEP; if (Math.abs(h(p, o) - h(p, -o)) / (2 * o) > 0.1) lean += STEP; }
  for (let i = r.a; i <= r.b; i++) off += Math.abs(h(r.P[i]) - r.P[i].s);
  return { rough: waves + lean, off: off / (r.b - r.a + 1) };
}
const metres = (l) => l.reduce((s, r) => s + (r.b - r.a + 1) * STEP, 0);
// (the houses were built on the ground as it was: a stretch whose ground would take a house's foot with it stays until the
// house is set anew)
const feet = cellsOf(32);
for (const b of DAVOS_DATA.buildings) for (const p of along([...b.ring, b.ring[0], b.ring[1]], 3)) feet.add(p.x, p.z, { x: p.x, z: p.z, was: plainHeight(bare, p.x, p.z) });
const pulls = (grid, r) => { const g = { ...grid, channels: null }; for (let i = r.a; i <= r.b; i += 3) for (const f of feet.near(r.P[i].x, r.P[i].z)) if (Math.hypot(f.x - r.P[i].x, f.z - r.P[i].z) < 24 && Math.abs(plainHeight(g, f.x, f.z) - f.was) > FOOT) return true; return false; };
let take = runs, out = null;
const before = new Map(runs.map((r) => [r, rough(B, r)])), left = [];
for (let round = 0; round < 8; round++) {
  out = lay(take);
  if (ALL) { for (const q of take) q.now = rough(out.grid, q); break; }
  const bad = take.filter((r) => { const now = rough(out.grid, r), was = before.get(r); r.now = now; return now.rough > was.rough + Math.max(WORSE, WORSE_PART * metres([r])) || now.off > was.off - 0.2 || (!HOUSES && pulls(out.grid, r)); });
  if (!bad.length) break;
  // (nor a part beside one that is left where they would meet in a ramp)
  for (let i = 0; i < bad.length; i++) for (const r of take) if (r.P === bad[i].P && !bad.includes(r)) {
    const joint = r.b + 1 === bad[i].a ? r.P[r.b] : bad[i].b + 1 === r.a ? r.P[r.a] : null;
    if (joint && Math.abs(joint.e - joint.s) > JOINT) bad.push(r);
  }
  left.push(...bad); take = take.filter((r) => !bad.includes(r));
}
if (LIST) for (const [what, l] of [['laid', take], ['left', left]]) for (const r of [...l].sort((p, q) => metres([q]) - metres([p]))) console.log(what, r.id, r.name, `${metres([r])} m`, `at ${r.worst.x.toFixed(0)},${r.worst.z.toFixed(0)}`, `${(r.worst.e - r.worst.s).toFixed(1)} m off`, `mean ${before.get(r).off.toFixed(1)} -> ${r.now.off.toFixed(1)}`, `rough ${before.get(r).rough} -> ${r.now.rough} m`);
const far = [...out.moved.values()].map(Math.abs);
fs.writeFileSync(OUT, terrainBytes(out.raw, out.grid, out.grid.channels?.list));
console.log(`[survey] ${runs.length} stretches over ${OFF} m off (${metres(runs)} m), ${take.length} laid (${metres(take)} m), ${left.length} left; ${far.filter((d) => d > 0.05).length} vertices moved, the most ${far.reduce((a, b) => Math.max(a, b), 0).toFixed(1)} m, ${out.fresh} cells made fine; wrote ${OUT}`);
