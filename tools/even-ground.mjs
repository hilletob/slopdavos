// tools/even-ground.mjs — two small things over the finished data/davos-terrain.bin (after tools/rail-grade.mjs):
// 1. At a bridge's ends the ground, a grid of 4 m, often reaches a hand's breadth or two over the deck: grass on the rails. Under
//    every deck it comes down to just below it. (More than MOST m over it: no bridge over a hollow but a passage OpenStreetMap
//    draws straight from end to end; left alone, js/terrain.js knows its height.)
// 2. Streets with a step of metres in them, where the build laid two that meet at two heights (STREETS): an even ramp, level
//    across, from where the one is right to where the other is; the ground beside it goes along, to EASE m.
// Run once over a fresh build: a second run moves the slopes beside the ramps a little further. usage: node tools/even-ground.mjs [in.bin] [out.bin] [--list]
import fs from 'node:fs';
import path from 'node:path';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { deckHeight } from '../js/terrain.js';
import { cellAt, cutRegion, plainHeight } from '../js/terrain-grid.js';
import { readTerrain, terrainBytes } from './terrain-file.mjs';

/** (Not the Salzgäbastrasse at the Parsennbahn's lower station, 2 m under the survey: the funicular runs over it.) The ways of a ramp one after the other, `from` and `to` its ends; `y`: the heights there (as the ground had them, so that a second run finds the same) */
const STREETS = [
  { name: 'Via Visura, Filisur', ways: ['w330654841'], from: [-11108, 13828], to: [-11139, 13836], y: [-487.45, -482.87] },
  { name: 'Via Funtana and Bahnhofplatz, Filisur', ways: ['w690318936', 'w1098381417'], from: [-10701, 13690], to: [-10651, 13692.5], y: [-477.01, -482.5] },
  { name: 'service way below it', ways: ['w1263416034'], from: [-10677, 13690], to: [-10689, 13703], y: [-479.72, -480.95] },
  { name: 'Hofstrasse at the Bolgenstrasse', ways: ['w37335045'], from: [-751.5, 703], to: [-774, 719], y: [-22.35, -18.77] },
  { name: 'Grischunaweg over the bridge', ways: ['w98778124_1'], from: [-765.3, 651.6], to: [-760, 641], y: [-18, -17.9], ease: 0.1 } // (nothing beside it: there the Hofstrasse runs under it)
];
const MOST = 0.75, UNDER = 0.05, END = 4, BESIDE = 0.5, EASE = 6, CHUNK_LINE = 64;

const files = process.argv.slice(2).filter((a) => !a.startsWith('--')), LIST = process.argv.includes('--list');
const IN = files[0] || path.resolve(import.meta.dirname, '../data/davos-terrain.bin'), OUT = files[1] || IN;
const { raw, grid } = readTerrain(IN), { cols, cell, minX, minZ, heights, fine, channels } = grid, R = fine.R, V = R + 1, step = cell / R, FW = (cols - 1) * R + 1;
const px = (q) => minX + (q % FW) * step, pz = (q) => minZ + Math.floor(q / FW) * step;
const base = (H, k, a, b) => { const u = a / R, v = b / R, [h00, h10, h01, h11] = [H[k], H[k + 1], H[k + cols], H[k + cols + 1]]; return u >= v ? h00 + u * (h10 - h00) + v * (h11 - h10) : h00 + v * (h01 - h00) + u * (h11 - h01); };
/** The corners of the fine triangle (x, z) lies on */
const corners = (x, z) => { const u = (x - minX) / step, v = (z - minZ) / step, I = Math.floor(u), J = Math.floor(v), c = J * FW + I; return [c, c + FW + 1, u - I >= v - J ? c + 1 : c + FW]; };
const bare = { ...grid, channels: null }, ground = (x, z) => plainHeight(bare, x, z);

/** Gives the fine vertices of `to` (vertex → (its height, x, z) → its new height) their heights; the cells round them are all fine in the end */
function apply(to) {
  const cells = new Set(), around = (q) => { const I = q % FW, J = Math.floor(q / FW), out = new Set(); for (const j of [Math.floor((J - 1) / R), Math.floor(J / R)]) for (const i of [Math.floor((I - 1) / R), Math.floor(I / R)]) out.add(j * cols + i); return out; };
  for (const q of to.keys()) for (const k of around(q)) cells.add(k);
  for (const k of [...cells]) for (const d of [1, -1, cols, -cols]) cells.add(k + d);
  const isFine = (k) => !!(fine.mask[k >> 3] & (1 << (k & 7))), fresh = [...cells].filter((k) => !isFine(k));
  if (fresh.length) {
    const all = [...fine.slot.keys(), ...fresh].sort((p, q) => p - q), res = new Float32Array(all.length * V * V), slot = new Map();
    all.forEach((k, m) => { const o = fine.slot.get(k); if (o !== undefined) res.set(fine.res.subarray(o, o + V * V), m * V * V); slot.set(k, m * V * V); });
    for (const k of fresh) fine.mask[k >> 3] |= 1 << (k & 7);
    fine.res = res; fine.slot = slot; bare.fine = fine;
  }
  const now = new Map();
  for (const k of cells) { const o = fine.slot.get(k), c = fine.cuts?.get(k); now.set(k, { o, c, W: Array.from({ length: V * V }, (_, v) => base(heights, k, v % V, (v / V) | 0) + fine.res[o + v]), C: c && Array.from({ length: (V * V) << c.chords.length }, (_, v) => base(heights, k, v % V, ((v % (V * V)) / V) | 0) + fine.cutRes[c.at + v]) }); }
  let most = 0, n = 0;
  for (const [q, f] of to) if (q % FW % R === 0 && Math.floor(q / FW) % R === 0) { const k = (Math.floor(q / FW) / R) * cols + (q % FW) / R, h = now.get(k)?.W[0] ?? heights[k]; heights[k] = Math.round(f(h, px(q), pz(q)) * 10) / 10; }
  const seen = new Set();
  for (const [k, { o, c, W, C }] of now) {
    const i = k % cols, j = Math.floor(k / cols);
    for (let v = 0; v < V * V; v++) {
      const a = v % V, b = (v / V) | 0, q = (j * R + b) * FW + i * R + a, f = to.get(q), h = base(heights, k, a, b), y = f ? f(W[v], px(q), pz(q)) : W[v];
      const m = (j + (b === R ? 1 : 0)) * cols + i + (a === R ? 1 : 0), node = a % R === 0 && b % R === 0;
      // (on the line two of the terrain's chunks meet on, and beside a cell that is not fine, a vertex lies between its nodes)
      const plain = node ? !([m, m - 1, m - cols, m - cols - 1].every(isFine) && (i + a / R) % CHUNK_LINE && (j + b / R) % CHUNK_LINE)
        : (b === 0 && (!isFine(k - cols) || j % CHUNK_LINE === 0)) || (b === R && (!isFine(k + cols) || (j + 1) % CHUNK_LINE === 0)) || (a === 0 && (!isFine(k - 1) || i % CHUNK_LINE === 0)) || (a === R && (!isFine(k + 1) || (i + 1) % CHUNK_LINE === 0));
      if (f && !seen.has(q)) { seen.add(q); n++; most = Math.max(most, Math.abs(y - W[v])); }
      fine.res[o + v] = plain ? 0 : Math.round((y - h) * 100) / 100;
      if (C) for (let g = 0; g < 1 << c.chords.length; g++) { const e = g * V * V + v; fine.cutRes[c.at + e] = Math.round(((f && cutRegion(c, px(q), pz(q)) === g ? f(C[e], px(q), pz(q)) : C[e]) - h) * 100) / 100; }
    }
  }
  return { n, most };
}

// --- 0. A rail bridge's deck that ends lower than the track before it: the track comes down to it (the streets' js/terrain.js lays itself) ---
{
  const by = new Map();
  let n = 0;
  for (const r of DAVOS_DATA.railways) {
    if (!r.bridge || r.kind === 'funicular') continue;
    const P = r.pts, last = P.length - 2, half = 5, D = 14;
    for (const [e, i] of [[0, 2], [last, last - 2]]) {
      const L = Math.hypot(P[e] - P[i], P[e + 1] - P[i + 1]) || 1, ux = (P[e] - P[i]) / L, uz = (P[e + 1] - P[i + 1]) / L, x0 = P[e], z0 = P[e + 1];
      if (cellAt(grid, x0, z0) < 0 || cellAt(grid, x0 + ux * D, z0 + uz * D) < 0) continue;
      const d = ground(x0, z0) - deckHeight(x0 - ux * 0.3, z0 - uz * 0.3);
      if (!(d > 0.15 && d < MOST)) continue;
      n++;
      if (LIST) console.log(`end of ${r.id} at ${x0}, ${z0}: ${d.toFixed(2)} m`);
      for (let s = -3; s <= D; s += 1) for (let o = -half - 4; o <= half + 4; o += 1) for (const q of corners(x0 + ux * s - uz * o, z0 + uz * s + ux * o)) {
        const a = (px(q) - x0) * ux + (pz(q) - z0) * uz, b = Math.abs((px(q) - x0) * -uz + (pz(q) - z0) * ux), t = Math.max(0, Math.min(1, 1 - a / D)), w = Math.max(0, Math.min(1, 1 - (b - half) / 4)), down = d * t * t * (3 - 2 * t) * w;
        if (down > (by.get(q) || 0.01)) by.set(q, down);
      }
    }
  }
  const done = apply(new Map([...by].map(([q, d]) => [q, (y) => y - d])));
  console.log(`[even-ground] ${n} ends of bridges lay lower than the way before them: ${done.n} vertices, the most ${done.most.toFixed(2)} m`);
}

// --- 1. Under the decks ---
let decks = 0, lowered = 0, left = 0;
for (let round = 0; round < 4; round++) {
  const by = new Map();
  decks = 0; left = 0;
  for (const kind of ['railways', 'roads']) for (const r of DAVOS_DATA[kind]) {
    if (!r.bridge || r.kind === 'funicular') continue;
    const P = r.pts, half = kind === 'railways' ? 1.45 : (r.width || 2) / 2, last = P.length - 2, ends = [[0, 2], [last, last - 2]].map(([e, n]) => { const dx = P[n] - P[e], dz = P[n + 1] - P[e + 1], L = Math.hypot(dx, dz) || 1; return [P[e], P[e + 1], dx / L, dz / L]; });
    const poke = [], whole = P.reduce((t, _, i) => (i > 1 && i % 2 === 0 ? t + Math.hypot(P[i] - P[i - 2], P[i + 1] - P[i - 1]) : t), 0);
    let c = 0;
    for (let i = 2; i < P.length; i += 2) {
      const [ax, az, bx, bz] = P.slice(i - 2, i + 2), L = Math.hypot(bx - ax, bz - az) || 1, ux = (bx - ax) / L, uz = (bz - az) / L;
      for (let s = 0; s <= L; s += 0.5) for (const o of [-half, -half / 2, 0, half / 2, half]) {
        const x = ax + ux * s - uz * o, z = az + uz * s + ux * o, d = cellAt(grid, x, z) < 0 ? NaN : deckHeight(ax + ux * s, az + uz * s), e = ground(x, z) - d;
        // (not at its ends: js/terrain.js lays the deck on the ground there)
        if (e > -UNDER + 0.03 && Math.min(c + s, whole - c - s) > END) poke.push([x, z, e]);
      }
      c += L;
    }
    if (!poke.length || Math.max(...poke.map((p) => p[2])) > MOST) continue;
    decks++;
    for (const [x, z, e] of poke) for (const q of corners(x, z)) {
      // (none at the ends nor out on the way before or behind the bridge: that stays at the way's height)
      if (ends.some(([ex, ez, dx, dz]) => (px(q) - ex) * dx + (pz(q) - ez) * dz < END - 0.5)) { left = Math.max(left, e); continue; }
      by.set(q, Math.max(by.get(q) || 0, e + UNDER));
    }
  }
  if (!by.size) break;
  lowered += apply(new Map([...by].map(([q, d]) => [q, (y) => y - d]))).n;
  if (LIST) console.log(`round ${round + 1}: ${decks} decks, ${by.size} vertices`);
}
console.log(`[even-ground] under the decks: ${lowered} vertices lowered, ${decks} decks the ground still touches, the most ${left.toFixed(2)} m (at their very ends)`);

// --- 2. The ramps ---
for (const { name, ways, from, to, y, ease = EASE } of STREETS) {
  const line = [];
  let half = 2;
  for (const id of ways) { const r = DAVOS_DATA.roads.find((q) => q.id === id); half = (r.width || 3) / 2; const p = []; for (let i = 0; i < r.pts.length; i += 2) p.push([r.pts[i], r.pts[i + 1]]); if (line.length && Math.hypot(p.at(-1)[0] - line.at(-1)[0], p.at(-1)[1] - line.at(-1)[1]) < 1) p.reverse(); line.push(...p); }
  const pts = [];
  for (let i = 1; i < line.length; i++) { const [ax, az] = line[i - 1], [bx, bz] = line[i], L = Math.hypot(bx - ax, bz - az); for (let s = 0; s < L; s += 0.5) pts.push([ax + ((bx - ax) * s) / L, az + ((bz - az) * s) / L]); }
  const near = ([x, z]) => pts.reduce((m, p, i) => (Math.hypot(p[0] - x, p[1] - z) < Math.hypot(pts[m][0] - x, pts[m][1] - z) ? i : m), 0);
  let i0 = near(from), i1 = near(to), [y0, y1] = y;
  if (i0 > i1) [i0, i1, y0, y1] = [i1, i0, y1, y0];
  const at = pts.slice(i0, i1 + 1).map(([x, z], i) => ({ x, z, y: y0 + ((y1 - y0) * i) / (i1 - i0) })), wide = half + BESIDE, by = new Map(), on = new Set(at.flatMap((p) => [[0, 0], [half, 0], [-half, 0], [0, half], [0, -half]].flatMap(([a, b]) => corners(p.x + a, p.z + b))));
  const reach = wide + ease;
  for (const p of at) for (let J = Math.ceil((p.z - reach - minZ) / step); J <= (p.z + reach - minZ) / step; J++) for (let I = Math.ceil((p.x - reach - minX) / step); I <= (p.x + reach - minX) / step; I++) {
    const q = J * FW + I, d = Math.hypot(px(q) - p.x, pz(q) - p.z), o = by.get(q);
    if (d < reach && (!o || d < o.d)) by.set(q, { d, p });
  }
  const before = ground, edge = new Map();
  for (const [q, { d, p }] of by) {
    if (d <= wide || on.has(q)) { edge.set(q, () => p.y); continue; }
    const t = 1 - (d - wide) / ease, k = wide / d, was = before(p.x + (px(q) - p.x) * k, p.z + (pz(q) - p.z) * k), w = t * t * (3 - 2 * t);
    edge.set(q, (h) => h + (p.y - was) * w);
  }
  const { n, most } = apply(edge);
  console.log(`[even-ground] ${name}: ${((i1 - i0) / 2).toFixed(0)} m with ${((Math.abs(y1 - y0) / ((i1 - i0) / 2)) * 100).toFixed(1)} %, ${n} vertices, the most ${most.toFixed(2)} m`);
}
fs.writeFileSync(OUT, terrainBytes(raw, grid, channels?.list));
