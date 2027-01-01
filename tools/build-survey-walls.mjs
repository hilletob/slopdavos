// tools/build-survey-walls.mjs — writes data/survey-walls.bin (js/survey-walls-data.js): the walls and outdoor stairs of the
// cadastral survey (npm run data:av) in the whole map, for js/survey-walls.js to stand on the ground as it is. The terrain is not cut for them: tools/street-walls.mjs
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
import { groundHeight, streamAt, TERRAIN } from '../js/terrain.js';
import { wallLines } from '../js/street-walls-data.js';
import { POST_BOXES } from '../js/missions-data-post.js';
import { STOPS as REFUSE_STOPS } from '../js/missions-data-refuse.js';
import { GIPFELI_STOPS } from '../js/missions-data-gipfeli.js';
import { KITCHENS } from '../js/missions-data-bio.js';
import { BARN } from '../js/missions-data-feuerwehr.js';
import { FORKS } from '../js/missions-data-polizei.js';
import { CRASH, SPOTS } from '../js/missions-data-toeff.js';
import { BIO_ROUTE, QUAD_BUMPS, QUAD_GATE_LIST } from '../js/missions-data-rural.js';
import { SNOWFARM_LOOP } from '../js/missions-data-snowfarm.js';
import { FALSE_END, TRAILS as SNOWSHOE_TRAILS } from '../js/missions-data-snowshoe.js';
import { LOIPEN } from '../js/loipe-paths.js';
import { SKI_PISTES } from '../js/ski-pistes-data.js';
import { encodeSurveyWalls } from '../js/survey-walls-data.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { wellInMap } from '../js/davos-frame.js';
import { inParkingBay } from '../js/ground-markings-area.js';
import { wef } from '../js/event-wef.js';
import { COURSE } from '../js/event-xtrails.js';
import { levelLot, wallRuns } from '../js/level-lots.js';
import { PARKING_DATA } from '../js/parking-data.js';
import { LIFT_STOPS } from '../js/lift-stops-data.js';
import { MISSIONS } from '../js/missions-data.js';
import { PFADI_ROUTE } from '../js/missions-data-pfadi.js';
import { TOUR_ROUTES } from '../js/tour-routes-data.js';
import { WINTER_HIKES } from '../js/winter-hikes-data.js';
import { loadModel, model } from './terrain-file.mjs';

const EDGE = 60; // (nothing at the map's very edge)
const EVEN = 5, TURN = 0.85;
const PARAPET = 1.1, LOW = 0.25, PIECE = 3, STEP = 0.32, ALONE = 4;
const DIR = path.dirname(fileURLToPath(import.meta.url)), log = (...a) => console.log('[survey-walls]', ...a);
const read = (l) => JSON.parse(fs.readFileSync(path.join(DIR, 'data', 'cache', `av_${l}.json`), 'utf8'));
const inQuarter = (x, z) => wellInMap(x, z, EDGE);
/** Things by the cells of 32 m their boxes touch: near(x, z) → those of the cell */
const indexed = () => {
  const cells = new Map(), C = 32;
  return {
    add(item, x0, z0, x1, z1) { for (let a = Math.floor(x0 / C); a <= Math.floor(x1 / C); a++) for (let b = Math.floor(z0 / C); b <= Math.floor(z1 / C); b++) { const k = a * 65536 + b; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(item); } },
    near: (x, z) => cells.get(Math.floor(x / C) * 65536 + Math.floor(z / C)) || []
  };
};
const boxOf = (q) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let i = 0; i < q.length; i += 2) { a = Math.min(a, q[i]); c = Math.max(c, q[i]); b = Math.min(b, q[i + 1]); d = Math.max(d, q[i + 1]); } return [a, b, c, d]; };
const r2 = (v) => Math.round(v * 100) / 100;

const areas = read('sosf').filter((f) => /^(Mauer|wichtige_Treppe)$/.test(f.art) && inQuarter(f.rings[0][0], f.rings[0][1]));
const lines = read('soli').filter((f) => f.art === 'Mauer' && inQuarter(f.line[0], f.line[1]));
{
  const boxes = [...areas.map((f) => f.rings[0]), ...lines.map((f) => f.line)].flatMap((q) => { const o = []; for (let i = 2; i < q.length; i += 2) o.push([Math.min(q[i - 2], q[i]) - 2, Math.min(q[i - 1], q[i + 1]) - 2, Math.max(q[i - 2], q[i]) + 2, Math.max(q[i - 1], q[i + 1]) + 2]); return o; });
  const run = spawnSync('python3', [path.join(DIR, 'fetch-surface.py')], { input: JSON.stringify(boxes), stdio: ['pipe', 'inherit', 'inherit'] });
  if (run.status) throw new Error('fetch-surface.py failed');
}
const { surfaceAt } = await import('./surface.mjs');
{
  const km = new Set([...areas.map((f) => f.rings[0]), ...lines.map((f) => f.line)].flatMap((q) => { const [a, b, c, d] = boxOf(q); return [[a, b], [c, b], [a, d], [c, d]].map(([x, z]) => `${Math.floor(x / 500)},${Math.floor(z / 500)}`); }));
  for (const k of km) { const [i, j] = k.split(',').map(Number); await loadModel(i * 500 - 5, i * 500 + 505, j * 500 - 5, j * 500 + 505); }
}

// --- What they keep clear of -------------------------------------------------------------------------------------------------------------
const inRing = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
const toSegment = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(ax + dx * t - x, az + dz * t - z); };
const toRing = (r, x, z) => { if (inRing(r, x, z)) return 0; let d = Infinity; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) d = Math.min(d, toSegment(x, z, r[j], r[j + 1], r[i], r[i + 1])); return d; };
const houses = [...DAVOS_DATA.buildings.map((b) => b.ring), ...read('lcsf').filter((f) => f.art === 'Gebaeude').map((f) => f.rings[0])], houseAt = indexed();
const BY_HOUSE = 9; // m: a wall nearer than that is of concrete
for (const h of houses) { const [a, b, c, d] = boxOf(h); houseAt.add(h, a - BY_HOUSE, b - BY_HOUSE, c + BY_HOUSE, d + BY_HOUSE); }
const wayAt = indexed(), ways = { push(w) { const g = w[4] + Math.max(w[5], w[6]) + 1; wayAt.add(w, Math.min(w[0], w[2]) - g, Math.min(w[1], w[3]) - g, Math.max(w[0], w[2]) + g, Math.max(w[1], w[3]) + g); } };
const PATH = /^(footway|path|cycleway|steps|track|pedestrian)$/;
for (const r of DAVOS_DATA.roads) if (!r.tunnel && !r.bridge) for (let i = 2; i < r.pts.length; i += 2) {
  // (on a pavement a wall at its back edge may reach in by a third)
  const [left, right] = r.sidewalk || [0, 0];
  ways.push([...r.pts.slice(i - 2, i + 2), PATH.test(r.kind) ? r.width / 2 - 0.1 : r.width / 2 + 0.25, left * 0.65, right * 0.65, PATH.test(r.kind)]);
}
for (const r of DAVOS_DATA.railways) if (!r.tunnel) for (let i = 2; i < r.pts.length; i += 2) ways.push([...r.pts.slice(i - 2, i + 2), 2, 0, 0, false]);
const onWay = (x, z, paths = true) => wayAt.near(x, z).some(([ax, az, bx, bz, half, left, right, isPath]) => {
  if (isPath && !paths) return false;
  const d = toSegment(x, z, ax, az, bx, bz);
  return d < half + ((bx - ax) * (z - az) - (bz - az) * (x - ax) > 0 ? right : left);
});
// (and of the game's own places: courses that run over the meadows, the lifts' doors, where missions begin)
const towardAt = indexed(), toward = { push(t) { const g = t[4]; towardAt.add(t, Math.min(t[0], t[2]) - g, Math.min(t[1], t[3]) - g, Math.max(t[0], t[2]) + g, Math.max(t[1], t[3]) + g); } };
const pairs = (p) => (typeof p[0] === 'number' ? Array.from({ length: p.length / 2 }, (_, i) => [p[2 * i], p[2 * i + 1]]) : p.map((q) => (Array.isArray(q) ? q : [q.x, q.z])));
for (const [r, ...lines] of [[2.5, COURSE.pts, PFADI_ROUTE], [1.2, ...[...TOUR_ROUTES.hiking, ...WINTER_HIKES.trails].map((h) => h.pts)]]) {
  for (const c of lines) { const p = pairs(c); for (let i = 1; i < p.length; i++) toward.push([...p[i - 1], ...p[i], r]); }
}
const place = (v, depth = 0) => { if (!v || typeof v !== 'object' || depth > 4) return; if (Array.isArray(v) && Number.isFinite(v[0]) && Number.isFinite(v[1])) { toward.push([v[0], v[1], v[0], v[1], 4]); return; } if (Number.isFinite(v.x) && Number.isFinite(v.z)) toward.push([v.x, v.z, v.x, v.z, 4]); else for (const k of Object.values(v)) place(k, depth + 1); };
place(LIFT_STOPS); place(wef.houses); place(MISSIONS.map((m) => [m.start, m.pin]));
// (the stops, gates and trails of the missions; the cross-country trails and the ski runs, groomed in winter)
place([wef.places, POST_BOXES, REFUSE_STOPS, GIPFELI_STOPS, KITCHENS, BARN, FORKS, SPOTS, CRASH]);
for (const g of [...QUAD_GATE_LIST, ...QUAD_BUMPS].map((q) => (Array.isArray(q) ? q : [q.x, q.z]))) toward.push([g[0], g[1], g[0], g[1], 6]);
{ const p = pairs(QUAD_GATE_LIST); for (let i = 1; i < p.length; i++) toward.push([...p[i - 1], ...p[i], 3]); }
for (const [r, ...lines] of [[3, ...LOIPEN.map((l) => l.pts), BIO_ROUTE, SNOWFARM_LOOP, FALSE_END.pts, ...SNOWSHOE_TRAILS.map((t) => t.route.pts)], [6, ...SKI_PISTES.runs.map((l) => l.pts)]]) {
  for (const c of lines) { const p = pairs(c); for (let i = 1; i < p.length; i++) toward.push([...p[i - 1], ...p[i], r]); }
}
const slopes = SKI_PISTES.areas.map((a) => ({ ...a, box: boxOf(a.ring) }));
const onSlope = (x, z) => slopes.some(({ ring, holes, box }) => x > box[0] && x < box[2] && z > box[1] && z < box[3] && inRing(ring, x, z) && !(holes || []).some((h) => inRing(h, x, z)));
const inTheWay = (x, z) => onSlope(x, z) || towardAt.near(x, z).some(([ax, az, bx, bz, r]) => toSegment(x, z, ax, az, bx, bz) < r);
const inHouse = (x, z) => houseAt.near(x, z).some((r) => inRing(r, x, z));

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
const kept = [], keptAt = indexed();
let twice = 0;
const keep = (k, own = true) => { if (own) kept.push(k); keptAt.add(k, Math.min(k.ax, k.bx) - 2, Math.min(k.az, k.bz) - 2, Math.max(k.ax, k.bx) + 2, Math.max(k.az, k.bz) + 2); };
// (first the streets' retaining walls, which stand in cuts of the terrain: js/street-walls.js)
for (const { pts } of wallLines(TERRAIN)) for (let i = 1; i < pts.length; i++) if (Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z) > 0.05) keep({ ax: pts[i - 1].x, az: pts[i - 1].z, bx: pts[i].x, bz: pts[i].z, t: 1.6 }, false);
// (… and the walls of the level car parks, js/level-lots.js)
for (const lot of PARKING_DATA.filter((l) => levelLot(l.id))) for (const { pts } of wallRuns(lot)) keep({ ax: pts[0].x, az: pts[0].z, bx: pts.at(-1).x, bz: pts.at(-1).z, t: 2 }, false);
for (const w of pieces.sort((a, b) => Math.hypot(b.bx - b.ax, b.bz - b.az) - Math.hypot(a.bx - a.ax, a.bz - a.az))) {
  const L = Math.hypot(w.bx - w.ax, w.bz - w.az), ux = (w.bx - w.ax) / L, uz = (w.bz - w.az) / L;
  let free = [[0, L]];
  const by = new Set(); // (those along it)
  for (let s = 0; s <= L + 8; s += 8) for (const k of keptAt.near(w.ax + ux * Math.min(s, L), w.az + uz * Math.min(s, L))) by.add(k);
  for (const k of by) {
    const K = Math.hypot(k.bx - k.ax, k.bz - k.az);
    if (Math.abs(((k.bx - k.ax) * ux + (k.bz - k.az) * uz) / K) < 0.94) continue;
    const s = [(k.ax - w.ax) * ux + (k.az - w.az) * uz, (k.bx - w.ax) * ux + (k.bz - w.az) * uz].sort((p, q) => p - q);
    const o = Math.max(0, s[0]), e = Math.min(L, s[1]), m = (o + e) / 2;
    if (e - o < 0.05 || toSegment(w.ax + ux * m, w.az + uz * m, k.ax, k.az, k.bx, k.bz) > (k.t + w.t) / 2 + 0.1) continue;
    free = free.flatMap(([p, q]) => [[p, Math.min(q, s[0])], [Math.max(p, s[1]), q]].filter(([u, v]) => v - u > 0.3));
  }
  twice += L - free.reduce((t, [p, q]) => t + q - p, 0);
  for (const [p, q] of free) keep({ ax: w.ax + ux * p, az: w.az + uz * p, bx: w.ax + ux * q, bz: w.az + uz * q, t: w.t });
}
pieces.splice(0, pieces.length, ...kept);

// --- Heights, and the pieces cut where something is in the way -----------------------------------------------------------------------------------
const median = (a) => a.sort((p, q) => p - q)[a.length >> 1];
const parts = [], left = { stream: 0, way: 0, house: 0, low: 0 };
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
    // (the streams' banks: js/streams.js walls them itself)
    if (streamAt(x, z) || side(1, streamAt).some(Boolean)) { left.stream += step; close(); continue; }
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
const partAt = indexed();
for (const p of parts) { const x = (p.ax + p.bx) / 2, z = (p.az + p.bz) / 2; partAt.add(p, x - 5, z - 5, x + 5, z + 5); }
const near = (x, z) => partAt.near(x, z).filter((p) => Math.hypot((p.ax + p.bx) / 2 - x, (p.az + p.bz) / 2 - z) < 5);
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

// The top of a wall runs as a mason lays it, not up and down with the 4 m triangles of the ground beside it: along every line of pieces
// that go on straight (TURN), an even line through the heights there, EVEN m wide, lifted by what the ground rises over it beside it
{
  const key = (x, z) => `${Math.round(x / 0.4)},${Math.round(z / 0.4)}`, ends = new Map(), around = (x, z) => [-1, 0, 1].flatMap((a) => [-1, 0, 1].flatMap((b) => ends.get(`${Math.round(x / 0.4) + a},${Math.round(z / 0.4) + b}`) || [])).filter((e) => Math.hypot(e.x - x, e.z - z) < 0.35);
  rows.forEach((r, i) => { const L = Math.hypot(r[2] - r[0], r[3] - r[1]) || 1, ux = (r[2] - r[0]) / L, uz = (r[3] - r[1]) / L; for (const e of [0, 1]) { const x = r[e * 2], z = r[e * 2 + 1], k = key(x, z), o = { i, e, x, z, L, ux: e ? -ux : ux, uz: e ? -uz : uz, y: r[5 + e] }; if (!ends.has(k)) ends.set(k, []); ends.get(k).push(o); } });
  // (from an end along its piece and on: [metres off, height] up to FAR)
  const FAR = EVEN * 2.5, walk = (from) => { const out = []; let s = 0, at = from; for (let n = 0; n < 60 && s < FAR; n++) { s += at.L; const r = rows[at.i], x = r[(1 - at.e) * 2], z = r[(1 - at.e) * 2 + 1], y = r[5 + 1 - at.e]; out.push([s, y]); const next = around(x, z).filter((e) => e.i !== at.i && e.ux * at.ux + e.uz * at.uz > TURN).sort((p, q) => (q.ux * at.ux + q.uz * at.uz) - (p.ux * at.ux + p.uz * at.uz))[0]; if (!next || next.i === from.i) break; at = next; } return out; };
  const now = rows.map((r) => [r[5], r[6]]);
  for (const list of ends.values()) for (const e of list) {
    const back = around(e.x, e.z).filter((o) => o.i !== e.i && o.ux * e.ux + o.uz * e.uz < -TURN)[0], P = [[0, e.y], ...walk(e), ...(back ? [[0, back.y], ...walk(back).map(([s, y]) => [-s, y])] : [])];
    let w0 = 0, w1 = 0, w2 = 0, h0 = 0, h1 = 0;
    for (const [s, y] of P) { const w = Math.exp((-s * s) / (2 * EVEN * EVEN)); w0 += w; w1 += w * s; w2 += w * s * s; h0 += w * y; h1 += w * s * y; }
    const det = w0 * w2 - w1 * w1, fit = det > 1e-6 && P.length > 2, slope = fit ? (w0 * h1 - w1 * h0) / det : 0, y = fit ? (h0 * w2 - h1 * w1) / det : e.y;
    const over = fit ? P.filter(([s]) => Math.abs(s) < EVEN).reduce((m, [s, h]) => Math.max(m, h - y - slope * s), 0) : 0;
    now[e.i][e.e] = Math.min(e.y + 0.8, Math.max(e.y, groundHeight(e.x, e.z) + 6.2), y + Math.min(0.5, over * 0.6));
  }
  // (and every joint at one height)
  for (const list of ends.values()) for (const e of list) { const all = around(e.x, e.z); rows[e.i][5 + e.e] = r2(all.reduce((t, o) => t + now[o.i][o.e], 0) / all.length); }
}

// (what stands alone and short — a remainder between two obstacles, a plinth — would be a block in the grass)
{
  const group = rows.map((_, i) => i), root = (i) => { while (group[i] !== i) i = group[i] = group[group[i]]; return i; };
  const touch = (a, b) => [[a[0], a[1], b], [a[2], a[3], b], [b[0], b[1], a], [b[2], b[3], a]].some(([x, z, o]) => toSegment(x, z, o[0], o[1], o[2], o[3]) < 0.5);
  const rowAt = indexed();
  rows.forEach((r, i) => { for (const j of rowAt.near((r[0] + r[2]) / 2, (r[1] + r[3]) / 2)) if (Math.abs(r[0] - rows[j][0]) < 9 && Math.abs(r[1] - rows[j][1]) < 9 && touch(r, rows[j])) group[root(i)] = root(j); rowAt.add(i, Math.min(r[0], r[2]) - 9, Math.min(r[1], r[3]) - 9, Math.max(r[0], r[2]) + 9, Math.max(r[1], r[3]) + 9); });
  const long = new Map(), len = (r) => Math.hypot(r[2] - r[0], r[3] - r[1]);
  rows.forEach((r, i) => long.set(root(i), (long.get(root(i)) || 0) + len(r)));
  // (one wall, one stone: concrete among the houses, rubble out on the slope and for the low garden walls)
  const by = new Map();
  rows.forEach((r, i) => { const x = (r[0] + r[2]) / 2, z = (r[1] + r[3]) / 2, k = root(i); by.set(k, (by.get(k) || 0) + len(r) * (r[7] || houseAt.near(x, z).every((h) => toRing(h, x, z) > BY_HOUSE) ? 1 : -1)); });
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
  if (houseAt.near(x, z).some((h) => toRing(h, x, z) < Math.min(a1 - a0, b1 - b0) / 2 + 0.6)) { why.house++; continue; }
  if (onWay(x, z, false) || inTheWay(x, z)) { why.way++; continue; }
  const rise = (dx, dz, L) => model(x + dx * L / 2, z + dz * L / 2) - model(x - dx * L / 2, z - dz * L / 2), ra = rise(ux, uz, a1 - a0) , rb = rise(-uz, ux, b1 - b0);
  const [dx, dz, L, W, up] = Math.abs(ra) >= Math.abs(rb) ? [ux, uz, a1 - a0, b1 - b0, ra] : [-uz, ux, b1 - b0, a1 - a0, rb], sg = Math.sign(up) || 1;
  const game = groundHeight(x + dx * sg * L / 2, z + dz * sg * L / 2) - groundHeight(x - dx * sg * L / 2, z - dz * sg * L / 2);
  if (L < 0.6 || W < 0.7 || game < 0.3 || game > L * 1.1) { why.flat++; continue; }
  flights.push([x, z, Math.atan2(dz * sg, dx * sg), L, W, Math.max(2, Math.round(L / STEP))].map(r2));
}
log(`${pieces.length} pieces of ${areas.filter((f) => f.art === 'Mauer').length + lines.length} walls, ${Math.round(metres)} m in ${rows.length}; left out ${Object.entries(left).map(([k, v]) => `${k} ${Math.round(v)} m`).join(', ')}`);
log(`${flights.length} stairs; left out ${JSON.stringify(why)}`);
const bytes = encodeSurveyWalls(rows, flights);
fs.writeFileSync(path.join(DIR, '..', 'data', 'survey-walls.bin'), bytes);
log(`wrote data/survey-walls.bin: ${(bytes.length / 1024).toFixed(0)} KB`);
