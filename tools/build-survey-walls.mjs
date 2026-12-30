// tools/build-survey-walls.mjs — writes js/survey-walls-data.js: the walls and outdoor stairs of the cadastral survey (npm run data:av) in
// the quarters of QUARTERS, for js/survey-walls.js to stand on the ground as it is. The terrain is not cut for them: tools/street-walls.mjs
// does that along the open streets, but no cell a house stands in or beside can be cut, and in the town that is nearly every one.
//   Walls: the survey's outlines taken apart into straight pieces, each between two edges that face each other (line, thickness), or
//   a surveyed line 0.3 m thick. The top is the surface model's there (swissSURFACE3D), no more than PARAPET over the higher ground
//   beside it in the 2 m model (what stands higher is a hedge or a car), and held to the game's own ground on both sides.
//   Stairs: the outlines that are one straight flight, with their direction and the number of steps.
// Left out: in houses, on carriageways and pavements, bays, tracks and paths; stairs at a house's wall (the houses have theirs), and
// what would stand less than LOW over the ground.
// © Kanton Graubünden, amtliche Vermessung (geodienste.ch); heights © swisstopo.
// usage: node tools/build-survey-walls.mjs   (after the terrain has changed too)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { groundHeight } from '../js/terrain.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { inParkingBay } from '../js/ground-markings-area.js';
import { wef } from '../js/event-wef.js';
import { COURSE } from '../js/event-xtrails.js';
import { LIFT_STOPS } from '../js/lift-stops-data.js';
import { MISSIONS } from '../js/missions-data.js';
import { PFADI_ROUTE } from '../js/missions-data-pfadi.js';
import { TOUR_ROUTES } from '../js/tour-routes-data.js';
import { WINTER_HIKES } from '../js/winter-hikes-data.js';
import { loadModel, model } from './terrain-file.mjs';

// [minX, minZ, maxX, maxZ] in the world: the slope between the Promenade and the Schatzalp
const QUARTERS = [[-900, -400, -200, 250]];
const PARAPET = 1.1, LOW = 0.25, PIECE = 3, STEP = 0.32, ALONE = 4;
const DIR = path.dirname(fileURLToPath(import.meta.url)), log = (...a) => console.log('[survey-walls]', ...a);
const read = (l) => JSON.parse(fs.readFileSync(path.join(DIR, 'data', 'cache', `av_${l}.json`), 'utf8'));
const inQuarter = (x, z) => QUARTERS.some((q) => x > q[0] && z > q[1] && x < q[2] && z < q[3]);
const r2 = (v) => Math.round(v * 100) / 100;

const areas = read('sosf').filter((f) => /^(Mauer|wichtige_Treppe)$/.test(f.art) && inQuarter(f.rings[0][0], f.rings[0][1]));
const lines = read('soli').filter((f) => f.art === 'Mauer' && inQuarter(f.line[0], f.line[1]));
{
  const boxes = [...areas.map((f) => f.rings[0]), ...lines.map((f) => f.line)].flatMap((q) => { const o = []; for (let i = 2; i < q.length; i += 2) o.push([Math.min(q[i - 2], q[i]) - 2, Math.min(q[i - 1], q[i + 1]) - 2, Math.max(q[i - 2], q[i]) + 2, Math.max(q[i - 1], q[i + 1]) + 2]); return o; });
  const run = spawnSync('python3', [path.join(DIR, 'fetch-surface.py')], { input: JSON.stringify(boxes), stdio: ['pipe', 'inherit', 'inherit'] });
  if (run.status) throw new Error('fetch-surface.py failed');
}
const { surfaceAt } = await import('./surface.mjs');
for (const q of QUARTERS) await loadModel(q[0] - 20, q[2] + 20, q[1] - 20, q[3] + 20);

// --- What they keep clear of -------------------------------------------------------------------------------------------------------------
const inRing = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
const toSegment = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(ax + dx * t - x, az + dz * t - z); };
const toRing = (r, x, z) => { if (inRing(r, x, z)) return 0; let d = Infinity; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) d = Math.min(d, toSegment(x, z, r[j], r[j + 1], r[i], r[i + 1])); return d; };
const here = (q, pad = 30) => { for (let i = 0; i < q.length; i += 2) if (QUARTERS.some((k) => q[i] > k[0] - pad && q[i] < k[2] + pad && q[i + 1] > k[1] - pad && q[i + 1] < k[3] + pad)) return true; return false; };
const houses = [...DAVOS_DATA.buildings.map((b) => b.ring), ...read('lcsf').filter((f) => f.art === 'Gebaeude').map((f) => f.rings[0])].filter((r) => here(r));
const ways = [];
const PATH = /^(footway|path|cycleway|steps|track|pedestrian)$/;
for (const r of DAVOS_DATA.roads) if (!r.tunnel && !r.bridge && here(r.pts)) for (let i = 2; i < r.pts.length; i += 2) {
  // (on a pavement a wall at its back edge may reach in by a third)
  const [left, right] = r.sidewalk || [0, 0];
  ways.push([...r.pts.slice(i - 2, i + 2), PATH.test(r.kind) ? r.width / 2 - 0.1 : r.width / 2 + 0.25, left * 0.65, right * 0.65, PATH.test(r.kind)]);
}
for (const r of DAVOS_DATA.railways) if (!r.tunnel && here(r.pts)) for (let i = 2; i < r.pts.length; i += 2) ways.push([...r.pts.slice(i - 2, i + 2), 2, 0, 0, false]);
const onWay = (x, z, paths = true) => ways.some(([ax, az, bx, bz, half, left, right, isPath]) => {
  if (isPath && !paths) return false;
  const d = toSegment(x, z, ax, az, bx, bz);
  return d < half + ((bx - ax) * (z - az) - (bz - az) * (x - ax) > 0 ? right : left);
});
// (and of the game's own places: courses that run over the meadows, the lifts' doors, where missions begin)
const toward = [];
const pairs = (p) => (typeof p[0] === 'number' ? Array.from({ length: p.length / 2 }, (_, i) => [p[2 * i], p[2 * i + 1]]) : p.map((q) => (Array.isArray(q) ? q : [q.x, q.z])));
for (const [r, ...lines] of [[2.5, COURSE.pts, PFADI_ROUTE], [1.2, ...[...TOUR_ROUTES.hiking, ...WINTER_HIKES.trails].map((h) => h.pts).filter((p) => here(p))]]) {
  for (const c of lines) { const p = pairs(c); for (let i = 1; i < p.length; i++) toward.push([...p[i - 1], ...p[i], r]); }
}
const place = (v, depth = 0) => { if (!v || typeof v !== 'object' || depth > 4) return; if (Number.isFinite(v.x) && Number.isFinite(v.z)) toward.push([v.x, v.z, v.x, v.z, 4]); else for (const k of Object.values(v)) place(k, depth + 1); };
place(LIFT_STOPS); place(wef.houses); place(MISSIONS.map((m) => [m.start, m.pin]));
const inTheWay = (x, z) => toward.some(([ax, az, bx, bz, r]) => toSegment(x, z, ax, az, bx, bz) < r);
const inHouse = (x, z) => houses.some((r) => inRing(r, x, z));

// --- The walls as straight pieces: { ax, az, bx, bz, t } ------------------------------------------------------------------------------------------
const pieces = [];
for (const { rings: [ring] } of areas.filter((f) => f.art === 'Mauer')) {
  const pts = []; for (let i = 0; i < ring.length; i += 2) if (!pts.length || Math.hypot(ring[i] - pts.at(-1)[0], ring[i + 1] - pts.at(-1)[1]) > 0.02) pts.push([ring[i], ring[i + 1]]);
  if (Math.hypot(pts[0][0] - pts.at(-1)[0], pts[0][1] - pts.at(-1)[1]) < 0.02) pts.pop();
  let turn = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; turn += p[0] * q[1] - q[0] * p[1]; });
  if (turn < 0) pts.reverse(); // (inside to the left of every edge: normal (−uz, ux))
  const edges = pts.map((p, i) => { const q = pts[(i + 1) % pts.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); return { x: p[0], z: p[1], ux: (q[0] - p[0]) / L, uz: (q[1] - p[1]) / L, L }; });
  for (let i = 0; i < edges.length; i++) for (let j = i + 1; j < edges.length; j++) {
    const a = edges[i], b = edges[j];
    if (a.ux * b.ux + a.uz * b.uz > -0.96) continue;
    const to = (x, z) => [(x - a.x) * a.ux + (z - a.z) * a.uz, -(x - a.x) * a.uz + (z - a.z) * a.ux];
    const [s1, d1] = to(b.x, b.z), [s0, d0] = to(b.x + b.ux * b.L, b.z + b.uz * b.L), t = (d0 + d1) / 2, from = Math.max(0, Math.min(s0, s1)), end = Math.min(a.L, Math.max(s0, s1));
    if (t < 0.08 || t > 1.4 || end - from < 0.3) continue;
    // (the mitred corners: half the thickness further)
    const o = Math.min(t / 2, 0.3), at = (s) => [a.x + a.ux * s - a.uz * (t / 2), a.z + a.uz * s + a.ux * (t / 2)];
    const [ax, az] = at(from - o * 0.5), [bx, bz] = at(end + o * 0.5);
    pieces.push({ ax, az, bx, bz, t: Math.max(0.18, t) });
  }
}
for (const { line } of lines) for (let i = 2; i < line.length; i += 2) if (Math.hypot(line[i] - line[i - 2], line[i + 1] - line[i - 1]) > 0.3) pieces.push({ ax: line[i - 2], az: line[i - 1], bx: line[i], bz: line[i + 1], t: 0.3 });

// (the same wall surveyed as an area and as a line, or between more than two edges: the longest piece stays, of the others what it leaves)
const kept = [];
let twice = 0;
for (const w of pieces.sort((a, b) => Math.hypot(b.bx - b.ax, b.bz - b.az) - Math.hypot(a.bx - a.ax, a.bz - a.az))) {
  const L = Math.hypot(w.bx - w.ax, w.bz - w.az), ux = (w.bx - w.ax) / L, uz = (w.bz - w.az) / L;
  let free = [[0, L]];
  for (const k of kept) {
    const K = Math.hypot(k.bx - k.ax, k.bz - k.az);
    if (Math.abs(((k.bx - k.ax) * ux + (k.bz - k.az) * uz) / K) < 0.94) continue;
    const s = [(k.ax - w.ax) * ux + (k.az - w.az) * uz, (k.bx - w.ax) * ux + (k.bz - w.az) * uz].sort((p, q) => p - q);
    const o = Math.max(0, s[0]), e = Math.min(L, s[1]), m = (o + e) / 2;
    if (e - o < 0.05 || toSegment(w.ax + ux * m, w.az + uz * m, k.ax, k.az, k.bx, k.bz) > (k.t + w.t) / 2 + 0.1) continue;
    free = free.flatMap(([p, q]) => [[p, Math.min(q, s[0])], [Math.max(p, s[1]), q]].filter(([u, v]) => v - u > 0.3));
  }
  twice += L - free.reduce((t, [p, q]) => t + q - p, 0);
  for (const [p, q] of free) kept.push({ ax: w.ax + ux * p, az: w.az + uz * p, bx: w.ax + ux * q, bz: w.az + uz * q, t: w.t });
}
pieces.splice(0, pieces.length, ...kept);

// --- Heights, and the pieces cut where something is in the way -----------------------------------------------------------------------------------
const median = (a) => a.sort((p, q) => p - q)[a.length >> 1];
const parts = [], left = { way: 0, house: 0, low: 0 };
let metres = 0;
for (const w of pieces) {
  const L = Math.hypot(w.bx - w.ax, w.bz - w.az), ux = (w.bx - w.ax) / L, uz = (w.bz - w.az) / L, n = Math.max(1, Math.ceil(L)), step = L / n;
  let run = [];
  const close = () => {
    if (run.length) {
      // (in stretches of PIECE m)
      const k = Math.max(1, Math.round(run.length * step / PIECE)), first = run[0].s - step / 2, all = run.length * step;
      for (let i = 0; i < k; i++) {
        const s0 = first + (all * i) / k, s1 = first + (all * (i + 1)) / k, own = run.filter((r) => r.s > s0 - 0.01 && r.s < s1 + 0.01);
        parts.push({ ax: w.ax + ux * s0, az: w.az + uz * s0, bx: w.ax + ux * s1, bz: w.az + uz * s1, t: w.t, want: median((own.length ? own : run).map((r) => r.want)), hold: median((own.length ? own : run).map((r) => r.hold)) });
      }
    }
    run = [];
  };
  for (let i = 0; i < n; i++) {
    const s = (i + 0.5) * step, x = w.ax + ux * s, z = w.az + uz * s, side = (d, f) => [f(x - uz * d, z + ux * d), f(x + uz * d, z - ux * d)];
    if (!inQuarter(x, z)) { close(); continue; } // (a long wall going on out of the quarter)
    if (inHouse(x, z)) { left.house += step; close(); continue; }
    if (onWay(x, z) || inTheWay(x, z) || inParkingBay(x, z, 0.1)) { left.way += step; close(); continue; }
    const far = w.t / 2 + 1.5, real = side(far, model), hi = Math.max(...real), lo = Math.min(...real), tops = [];
    for (const a of [-0.4, 0, 0.4]) { const v = surfaceAt(x + ux * a, z + uz * a); if (v !== null) tops.push(v); }
    const seen = tops.length ? median(tops) : -Infinity;
    // `want`: over the higher of the two sides; `hold`: the step it holds back
    run.push({ s, want: seen > hi + 2.2 ? 0.5 : Math.max(hi - lo > 0.6 ? 0.1 : 0.4, Math.min(PARAPET, seen - hi)), hold: hi - lo });
  }
  close();
}
// (neighbours within 3 m agree on their parapet; a corner's pieces meet at one height)
const near = (x, z) => parts.filter((p) => Math.hypot((p.ax + p.bx) / 2 - x, (p.az + p.bz) / 2 - z) < 5);
const rows = [];
for (const p of parts) {
  const L = Math.hypot(p.bx - p.ax, p.bz - p.az) || 1, ux = (p.bx - p.ax) / L, uz = (p.bz - p.az) / L;
  const around = near((p.ax + p.bx) / 2, (p.az + p.bz) / 2), over = around.reduce((a, q) => a + q.want, 0) / around.length, hold = median(around.map((q) => q.hold));
  // The game's ground lies smoothed over the step: the wall's top stands over the ground a little way up the slope, as the real one does
  const top = (x, z) => { let hi = -Infinity, lo = Infinity; for (const d of [-2.2, -1, 1, 2.2]) { const y = groundHeight(x - uz * d, z + ux * d); hi = Math.max(hi, y); lo = Math.min(lo, y); } return [Math.min(hi, lo + 4) + over, lo]; };
  const [ya, la] = top(p.ax, p.az), [yb, lb] = top(p.bx, p.bz);
  if (Math.max(ya - la, yb - lb) < LOW) { left.low += L; continue; }
  metres += L;
  rows.push([p.ax, p.az, p.bx, p.bz, p.t, ya, yb].map(r2).concat(hold > 0.6 || p.t > 0.45 ? 0 : 1));
}

// (what stands alone and short — a remainder between two obstacles, a plinth — would be a block in the grass)
{
  const group = rows.map((_, i) => i), root = (i) => { while (group[i] !== i) i = group[i] = group[group[i]]; return i; };
  const touch = (a, b) => [[a[0], a[1], b], [a[2], a[3], b], [b[0], b[1], a], [b[2], b[3], a]].some(([x, z, o]) => toSegment(x, z, o[0], o[1], o[2], o[3]) < 0.5);
  for (let i = 0; i < rows.length; i++) for (let j = 0; j < i; j++) if (Math.abs(rows[i][0] - rows[j][0]) < 9 && Math.abs(rows[i][1] - rows[j][1]) < 9 && touch(rows[i], rows[j])) group[root(i)] = root(j);
  const long = new Map(), len = (r) => Math.hypot(r[2] - r[0], r[3] - r[1]);
  rows.forEach((r, i) => long.set(root(i), (long.get(root(i)) || 0) + len(r)));
  // (one wall, one stone: concrete among the houses, rubble out on the slope and for the low garden walls)
  const by = new Map();
  rows.forEach((r, i) => { const x = (r[0] + r[2]) / 2, z = (r[1] + r[3]) / 2, k = root(i); by.set(k, (by.get(k) || 0) + len(r) * (r[7] || houses.every((h) => toRing(h, x, z) > 9) ? 1 : -1)); });
  rows.forEach((r, i) => { r[7] = by.get(root(i)) > 0 ? 1 : 0; });
  const stay = rows.filter((r, i) => long.get(root(i)) >= ALONE);
  left.alone = metres - stay.reduce((t, r) => t + len(r), 0); metres -= left.alone;
  rows.splice(0, rows.length, ...stay);
}
left.twice = twice;

// --- The stairs: one straight flight each -----------------------------------------------------------------------------------------------------
const flights = [], why = { shape: 0, house: 0, way: 0, flat: 0 };
for (const { rings: [r] } of areas.filter((f) => f.art === 'wichtige_Treppe')) {
  let area = 0, best = null;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) area += (r[j] * r[i + 1] - r[i] * r[j + 1]) / 2;
  for (let i = 2; i < r.length; i += 2) {
    const L = Math.hypot(r[i] - r[i - 2], r[i + 1] - r[i - 1]); if (L < 0.4) continue;
    const ux = (r[i] - r[i - 2]) / L, uz = (r[i + 1] - r[i - 1]) / L; let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (let k = 0; k < r.length; k += 2) { const a = r[k] * ux + r[k + 1] * uz, b = -r[k] * uz + r[k + 1] * ux; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
    const size = (a1 - a0) * (b1 - b0); if (!best || size < best.size) best = { size, ux, uz, a0, a1, b0, b1 };
  }
  if (!best || Math.abs(area) < best.size * 0.75) { why.shape++; continue; }
  const { ux, uz, a0, a1, b0, b1 } = best, ca = (a0 + a1) / 2, cb = (b0 + b1) / 2, x = ca * ux - cb * uz, z = ca * uz + cb * ux;
  if (houses.some((h) => toRing(h, x, z) < Math.min(a1 - a0, b1 - b0) / 2 + 0.6)) { why.house++; continue; }
  if (onWay(x, z, false) || inTheWay(x, z)) { why.way++; continue; }
  const rise = (dx, dz, L) => model(x + dx * L / 2, z + dz * L / 2) - model(x - dx * L / 2, z - dz * L / 2), ra = rise(ux, uz, a1 - a0) , rb = rise(-uz, ux, b1 - b0);
  const [dx, dz, L, W, up] = Math.abs(ra) >= Math.abs(rb) ? [ux, uz, a1 - a0, b1 - b0, ra] : [-uz, ux, b1 - b0, a1 - a0, rb], sg = Math.sign(up) || 1;
  const game = groundHeight(x + dx * sg * L / 2, z + dz * sg * L / 2) - groundHeight(x - dx * sg * L / 2, z - dz * sg * L / 2);
  if (L < 0.6 || W < 0.7 || game < 0.3 || game > L * 1.1) { why.flat++; continue; }
  flights.push([x, z, Math.atan2(dz * sg, dx * sg), L, W, Math.max(2, Math.round(L / STEP))].map(r2));
}
log(`${pieces.length} pieces of ${areas.filter((f) => f.art === 'Mauer').length + lines.length} walls, ${Math.round(metres)} m in ${rows.length}; left out ${Object.entries(left).map(([k, v]) => `${k} ${Math.round(v)} m`).join(', ')}`);
log(`${flights.length} stairs; left out ${JSON.stringify(why)}`);
const list = (a, k) => { const out = []; for (let i = 0; i < a.length; i += k) out.push(a.slice(i, i + k).map((v) => `[${v.join(',')}]`).join(',')); return out.join(',\n'); };
fs.writeFileSync(path.join(DIR, '..', 'js', 'survey-walls-data.js'), `// js/survey-walls-data.js — GENERATED by tools/build-survey-walls.mjs, do not edit by hand.
// Walls and outdoor stairs as surveyed, world frame of js/davos-frame.js. © Kanton Graubünden, amtliche Vermessung (geodienste.ch); heights © swisstopo.
// SURVEY_WALLS: [ax, az, bx, bz, thickness, top at a, top at b, kind (js/street-walls-data.js KIND: 0 concrete, 1 rubble stone)]
export const SURVEY_WALLS = [
${list(rows, 5)}
];
// SURVEY_STAIRS: [x, z of the middle, the way up (rad, 0 = +x, π/2 = +z), length, width, steps]
export const SURVEY_STAIRS = [
${list(flights, 6)}
];
`);
