// tools/rail-grade.mjs — stretches where the railway's bed has steps in its grade that no railway has: the build lays it on swisstopo's 2 m
// model along OpenStreetMap's line, and on a narrow ledge over the Landwasser that line strays off the real one onto its banks
// (7 % down, then level, on a line that falls evenly with 3.5 %). Here the bed falls evenly from one end of the stretch to the
// other; the ground beside it goes along, less and less, to `EASE` m. A step over the finished data/davos-terrain.bin (after
// tools/smooth-carriageway.mjs); a second run finds nothing to do.
// usage: node tools/rail-grade.mjs [in.bin] [out.bin]
import fs from 'node:fs';
import path from 'node:path';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { plainHeight } from '../js/terrain-grid.js';
import { buildLine, routePoint, project } from '../js/rhb-route.js';
import { readTerrain, terrainBytes } from './terrain-file.mjs';

/** The ends of the stretches, on the southbound track */
const STRETCHES = [
  { from: [-10492.8, 12869.6], to: [-10664.1, 12971.8] }, { from: [-10679.9, 12984.1], to: [-10838.4, 13105.9] }, // between the tunnels and Filisur, over the Landwasser
  { from: [-11093.8, 13773.5], to: [-10993.5, 13725.4] }, // down into the station of Filisur
  { from: [3349, -5981], to: [3269, -5987] }, // up to the platforms of Laret (tools/laret-ground.mjs)
  { from: [-5113, 9418], to: [-5137.2, 9552], end: 0.035 } // over the gully before the tunnel south of Monstein: the line falls on with 3.5 %
];
const BED = 4, EASE = 13, STEP = 2; // m

const IN = process.argv[2] || path.resolve(import.meta.dirname, '../data/davos-terrain.bin'), OUT = process.argv[3] || IN;
const { raw, grid } = readTerrain(IN), { cols, cell, minX, minZ, heights, fine, channels } = grid, R = fine.R, V = R + 1, step = cell / R;
const line = buildLine(DAVOS_DATA.railways, DAVOS_DATA.stations).south, was = heights.slice();
const old = { ...grid, heights: was, fine: { ...fine, res: fine.res.slice() } };
const base = (H, k, a, b) => { const u = a / R, v = b / R, [h00, h10, h01, h11] = [H[k], H[k + 1], H[k + cols], H[k + cols + 1]]; return u >= v ? h00 + u * (h10 - h00) + v * (h11 - h10) : h00 + v * (h01 - h00) + u * (h11 - h01); };
let most = 0, cells = 0;
const moved = [];
for (const { from, to, end } of STRETCHES) {
  const s0 = project(line, ...from).s, s1 = project(line, ...to).s, at = (s) => { const p = routePoint(line, s, {}); return plainHeight(old, p.x, p.z); }, y0 = at(s0), y1 = end ? y0 - end * (s1 - s0) : at(s1);
  const pts = Array.from({ length: Math.floor((s1 - s0) / STEP) + 1 }, (_, i) => { const s = s0 + i * STEP, p = routePoint(line, s, {}); return { x: p.x, z: p.z, d: y0 + ((y1 - y0) * (s - s0)) / (s1 - s0) - at(s) }; });
  console.log(`${Math.round(s0)}–${Math.round(s1)}: ${((y0 - y1) / (s1 - s0) * 1000).toFixed(1)} ‰, moved by up to ${Math.max(...pts.map((p) => Math.abs(p.d))).toFixed(2)} m`);
  moved.push(...pts);
}
/** How far the ground at (x, z) goes up or down with the bed */
const shift = (x, z) => {
  let best = EASE * EASE, d = 0;
  for (const p of moved) { const q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < best) { best = q; d = p.d; } }
  const r = Math.sqrt(best), w = r <= BED ? 1 : Math.max(0, (EASE - r) / (EASE - BED));
  return d * w * w * (3 - 2 * w);
};
const touched = new Set();
for (const p of moved) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) touched.add((Math.floor((p.z - minZ) / cell) + j) * cols + Math.floor((p.x - minX) / cell) + i);
for (const k of touched) { const d = shift(minX + (k % cols) * cell, minZ + Math.floor(k / cols) * cell); if (d) heights[k] = Math.round((was[k] + d) * 10) / 10; }
for (const k of touched) {
  const o = fine.slot.get(k), cut = fine.cuts.get(k), i = k % cols, j = Math.floor(k / cols);
  if (o === undefined) continue;
  cells++;
  for (let v = 0; v < V * V; v++) {
    const a = v % V, b = Math.floor(v / V), d = shift(minX + i * cell + a * step, minZ + j * cell + b * step) + base(was, k, a, b) - base(heights, k, a, b);
    most = Math.max(most, Math.abs(d));
    fine.res[o + v] = Math.round((fine.res[o + v] + d) * 100) / 100;
    if (cut) for (let g = 0; g < 1 << cut.chords.length; g++) fine.cutRes[cut.at + g * V * V + v] = Math.round((fine.cutRes[cut.at + g * V * V + v] + d) * 100) / 100;
  }
}
fs.writeFileSync(OUT, terrainBytes(raw, grid, channels?.list));
console.log(`${cells} fine cells of ${touched.size} laid anew`);
