// tools/markings-clean.mjs — the last step of the layer `markings` (tools/markings-layer.mjs runs it, and it runs by
// itself: node tools/markings-clean.mjs, three minutes): from what the tracer read in the aerial photo to what the game
// draws. The photo's paint comes in fragments (glints, kerbs, planks on a building site read as paint); nothing of it is
// drawn as traced any more, it is evidence for drawing anew by rule, over all cells alike:
//  - tools/markings-roads.mjs: the streets' centre and edge lines, crossings, give-way teeth, BUS;
//  - tools/markings-rows.mjs: the rows of parking bays, in the private car parks as photographed, in OSM's as
//    photographed where the photo shows them, else laid out by rule; js/parking.js draws their lines and parks the cars;
//  - tools/markings-kerbs.mjs: the parking bays beside the streets, along the kerb and square to it;
//  - tools/markings-yards.mjs: the asphalt off the streets.
// Reads the crops and their classified pixels in tools/data/cache/ground-aerial/ and the list of cells of
// js/ground-markings-data.js; writes data/ground-markings/<cell>.json and js/ground-markings-data.js. The same input
// gives the same output, however often it runs.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { PARKING_DATA } from '../js/parking-data.js';
import { GROUND_SPORTS } from '../js/ground-sports-data.js';
import { BASES } from '../js/homebase.js';
import { MARSHAL } from '../js/missions-data-resort.js';
import { SEEGALERIE_LOT_ID } from '../js/seegalerie-lot.js';
import { STREAMS } from '../js/streams-data.js';
import { CLEARED_SITES, inCleared } from '../js/cleared-sites.js';
import { TRAFFIC_SIGNS } from '../js/traffic-signs-data.js';
import { TERRAIN, groundHeight } from '../js/terrain.js';
import { wallLines } from '../js/street-walls-data.js';
import { pointInRing } from '../js/ground-geometry.js';
import { CACHE, bboxOf } from './ground-aerial.mjs';
import { fitMarkings } from './markings-fit.mjs';
import { onTrackBed, trackDistance } from './markings-rails.mjs';
import { chainAt, roadMarkings } from './markings-roads.mjs';
import { bayRing, combRows, layoutLot, overlap, rowBays, simpleRows } from './markings-rows.mjs';
import { kerbRows, placeKerbRows } from './markings-kerbs.mjs';
import { PAINT, RES, cellFlags, cellYards, isPaved, isSoft } from './markings-yards.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(DIR, '..');
const log = (...a) => console.log('[markings-clean]', ...a);
const r2 = (v) => Math.round(v * 100) / 100;
const CARRIAGEWAY = /^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street|service)$/;
const Q = 0.02;

/** A grid of boxes: items by the squares of `size` m their bounding box touches */
function index(items, box, size = 60) {
  const grid = new Map();
  for (const it of items) { const b = box(it); for (let i = Math.floor(b[0] / size); i <= Math.floor(b[2] / size); i++) for (let j = Math.floor(b[1] / size); j <= Math.floor(b[3] / size); j++) { const k = `${i},${j}`; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(it); } }
  return {
    at: (x, z) => grid.get(`${Math.floor(x / size)},${Math.floor(z / size)}`) || [],
    in: (b) => { const out = new Set(); for (let i = Math.floor(b[0] / size); i <= Math.floor(b[2] / size); i++) for (let j = Math.floor(b[1] / size); j <= Math.floor(b[3] / size); j++) for (const it of grid.get(`${i},${j}`) || []) out.add(it); return [...out]; }
  };
}
const segDistance = (p, x, z) => { let best = Infinity; for (let i = 2; i < p.length; i += 2) { const ax = p[i - 2], az = p[i - 1], dx = p[i] - ax, dz = p[i + 1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1e-9))); best = Math.min(best, Math.hypot(ax + dx * t - x, az + dz * t - z)); } return best; };
const openRing = (r) => (r.length > 6 && r[0] === r[r.length - 2] && r[1] === r[r.length - 1] ? r.slice(0, -2) : r);
function hash(n) {
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
// (not quite half the bays laid out by rule hold a car, as many cars in town as before every lot had its full rows: the parked cars
// are the phone's memory; seven in ten in the marshal's lot, whose free bays are the mission's, js/missions-resort.js)
const byChance = (b, share = 0.45) => (hash(Math.round(b.x * 10) * 73856093 ^ Math.round(b.z * 10) * 19349663) <= share ? 1 : 0);

// Bays a hand-built house, wall or porch reaches into, which the map's outlines do not know (js/landmarks.js SURVEYED_FOOTPRINTS
// and the modules' own colliders; found in the game: every parked car tried against the solid world): they stay empty
const WALLED = [[-273.7, -521.1], [-277.9, -518.3], [-290.3, -498.5], [-449.8, 221.7], [-449, 219.2], [-196.5, -276.3], [-771.6, 650.7], [-772.8, 652.9], [-1110.1, 884],
  [-1109.7, 886.5], [1114.2, -1534.5], [1063.8, -1643.1], [1289.8, -1899.6], [768.2, -1547], [825.6, -1490.2], [-37.6, -625.3], [-1275.5, 666.8], [-2091, 3075.4],
  [-465.6, 51.2], [-320.2, 6.6], [-190.7, -271.7],
  // (and those whose cars would reach into the traffic's lane, which cuts the street's bend there)
  [1203.5, -1763.5], [1205.9, -1763.9], [1208.4, -1764.3], [-5026, 8962.9], [-5019.5, 8952.2], [-5016.9, 8947.9], [-641.6, 659], [-957.3, 407.5]];

export async function cleanMarkings({ cells, data = path.join(ROOT, 'data', 'ground-markings'), out = path.join(ROOT, 'js', 'ground-markings-data.js') }) {
  const SIZE = cells[0].box[2] - cells[0].box[0];
  const crops = fs.readdirSync(CACHE);
  const byPlace = new Map();
  for (const c of cells) {
    c.key = `${Math.round(c.box[0] / SIZE)},${Math.round(c.box[1] / SIZE)}`;
    byPlace.set(c.key, c);
    const f = crops.find((n) => n.startsWith(`${c.id}-`) && n.endsWith('-0.100.roads.cls'));
    if (!f) throw new Error(`${c.id}: no classified crop in ${CACHE} (node tools/trace-ground.mjs --layer markings makes them)`);
    c.cls = path.join(CACHE, f);
    c.img = c.cls.replace(/\.roads\.cls$/, '.jpg');
  }
  const cellAt = (x, z) => byPlace.get(`${Math.floor(x / SIZE)},${Math.floor(z / SIZE)}`) || null;

  // --- The strokes as traced, off the railway
  const strokes = [], fills = [];
  let nRaw = 0, nFills = 0;
  for (const c of cells) {
    const [x0, z0, x1, z1] = c.box, w = Math.round((x1 - x0 + 4) * 10), h = Math.round((z1 - z0 + 4) * 10);
    const fit = fitMarkings({ cls: new Uint8Array(fs.readFileSync(c.cls)), yel: new Uint8Array(fs.readFileSync(`${c.cls}.yel`)), w, h, res: 0.1, x0: x0 - 2, z0: z0 - 2 });
    const owns = (p) => { let x = 0, z = 0; for (let i = 0; i < p.length; i += 2) { x += p[i]; z += p[i + 1]; } x /= p.length / 2; z /= p.length / 2; return x >= x0 && x < x1 && z >= z0 && z < z1; };
    for (const s of fit.strokes) if (owns(s.pts)) { nRaw++; if (!onTrackBed(s.pts)) strokes.push(s); }
    for (const f of fit.fills) if (owns(f.ring)) { nFills++; if (!onTrackBed(f.ring)) fills.push(f); }
  }
  log(`${cells.length} cells: ${nRaw} strokes and ${nFills} shapes traced`);

  // --- The streets
  const streets = roadMarkings({ strokes, fills, cellAt });
  log('streets', JSON.stringify(streets.stats));

  // --- The rows of bays
  const buildings = index(DAVOS_DATA.buildings.map((b) => ({ ring: b.ring, bb: bboxOf(b.ring) })), (b) => b.bb);
  const water = index(DAVOS_DATA.water.map((b) => ({ ring: b.ring, bb: bboxOf(b.ring) })), (b) => b.bb);
  const roads = index(DAVOS_DATA.roads.filter((r) => CARRIAGEWAY.test(r.kind) && !r.tunnel && !r.bridge).map((r) => ({ pts: r.pts, half: (r.width || 4) / 2, service: r.kind === 'service', bb: bboxOf(r.pts).map((v, i) => v + (i < 2 ? -8 : 8)) })), (r) => r.bb);
  const inside = (idx, x, z) => idx.at(x, z).some(({ ring, bb }) => x >= bb[0] && x <= bb[2] && z >= bb[1] && z <= bb[3] && pointInRing(ring, x, z));
  const built = (x, z) => inside(buildings, x, z) || inside(water, x, z);
  const onStreet = (x, z, pad = 0, service = true) => roads.at(x, z).some((r) => (service || !r.service) && segDistance(r.pts, x, z) < r.half + pad);
  const bars = index(strokes.filter((s) => s.w >= 0.42).map((s) => [(s.pts[0] + s.pts[2]) / 2, (s.pts[1] + s.pts[3]) / 2]), ([x, z]) => [x - 3, z - 3, x + 3, z + 3]);
  const free = (b) => {
    if (bars.at(b.x, b.z).some(([x, z]) => Math.hypot(x - b.x, z - b.z) < 3)) return false; // (the bars of a crossing)
    if (inCleared(b.x, b.z) || built(b.x, b.z) || onStreet(b.x, b.z) || trackDistance(b.x, b.z, 8) < 4.5) return false;
    const r = bayRing(b, -0.5);
    for (let i = 0; i < 8; i += 2) if (built(r[i], r[i + 1]) || onStreet(r[i], r[i + 1], 0, false) || onStreet(r[i], r[i + 1], -0.8)) return false;
    return true;
  };
  // (no bay across one of the streets' retaining walls, js/street-walls.js: a row it cuts goes on beyond it, or ends)
  const wallPoints = [];
  for (const w of wallLines(TERRAIN)) for (let i = 1; i < w.pts.length; i++) { const p = w.pts[i - 1], q = w.pts[i], L = Math.hypot(q.x - p.x, q.z - p.z); for (let t = 0; t <= L; t += 0.4) wallPoints.push([p.x + ((q.x - p.x) * t) / (L || 1), p.z + ((q.z - p.z) * t) / (L || 1)]); }
  const wallsAt = index(wallPoints, ([x, z]) => [x, z, x, z], 20);
  const walled = (b) => { const ring = bayRing(b, 0.25); return wallsAt.in(bboxOf(ring)).some(([x, z]) => pointInRing(ring, x, z)); };
  const clearOfWalls = (rows, least = 1) => rows.flatMap((r) => {
    const out = [], bays = rowBays(r);
    let run = [];
    const close = () => { if (run.length >= least) out.push(run.length === r.n ? r : { ...r, x: bays[run[0]].x, z: bays[run[0]].z, n: run.length, ...(r.seen ? { seen: run.map((k) => r.seen[k]) } : {}) }); run = []; };
    bays.forEach((b, k) => { if (walled(b)) close(); else run.push(k); });
    close();
    return out;
  });
  const osm = PARKING_DATA.map((l) => ({ lot: l, ring: openRing(l.ring), bb: bboxOf(l.ring) }));
  const lotAt = index(osm, (l) => l.bb);
  const inLot = (x, z) => lotAt.at(x, z).find((l) => l.lot.kind !== 'space' && pointInRing(l.ring, x, z)) || null;
  const midOf = (r) => ({ x: r.x + (r.dx * (r.n - 1)) / 2, z: r.z + (r.dz * (r.n - 1)) / 2 });
  // (the bays tools/detect-parking-bays.mjs found: their separators as strokes too)
  const known = [];
  for (const l of PARKING_DATA) for (const [x, z, angle, w, len] of l.bays || []) {
    const ux = Math.sin(angle), uz = Math.cos(angle);
    for (const s of [-1, 1]) known.push({ c: 'w', w: 0.12, pts: [x - uz * s * w / 2 - ux * len / 2, z + ux * s * w / 2 - uz * len / 2, x - uz * s * w / 2 + ux * len / 2, z + ux * s * w / 2 + uz * len / 2] });
  }
  for (const c of cells) {
    const { flags, n } = await cellFlags(c.img), cls = fs.readFileSync(c.cls), w = Math.round((SIZE + 4) * 10);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const p = (2 * y + 20) * w + 2 * x + 20; if ((cls[p] | cls[p + 1] | cls[p + w] | cls[p + w + 1]) & 48) flags[y * n + x] |= PAINT; }
    c.flags = flags;
  }
  const flagAt = (x, z) => { const c = cellAt(x, z), n = Math.round(SIZE / RES); return c ? c.flags[Math.min(n - 1, Math.floor((z - c.box[1]) / RES)) * n + Math.min(n - 1, Math.floor((x - c.box[0]) / RES))] : 0; };
  const pavedAt = (x, z) => !built(x, z) && isPaved(flagAt(x, z));
  // (a photographed row's bays open to the side with the more paved ground before it: the back line at the other)
  const turned = (r) => {
    const ux = Math.sin(r.angle), uz = Math.cos(r.angle);
    let score = 0;
    for (const b of rowBays(r)) for (const d of [1, 2.5, 4, 5.5]) for (const s of [1, -1]) { const x = b.x + ux * s * (r.l / 2 + d), z = b.z + uz * s * (r.l / 2 + d); if (pavedAt(x, z) || onStreet(x, z)) score += s; }
    if (score < 0) r.angle += r.angle > 0 ? -Math.PI : Math.PI;
    return r;
  };
  // (no row on a lawn, on gravel or on a building site's planks: most of the ground under it paved, or a car)
  const fair = (bays) => {
    let soft = 0, n = 0;
    for (const b of bays) for (const u of [-0.4, -0.2, 0, 0.2, 0.4]) for (const v of [-0.3, 0, 0.3]) { n++; if (isSoft(flagAt(b.x + Math.sin(b.angle) * u * b.l - Math.cos(b.angle) * v * b.w, b.z + Math.cos(b.angle) * u * b.l + Math.sin(b.angle) * v * b.w))) soft++; }
    return soft < n * 0.3;
  };
  const paint = (x, z) => (flagAt(x, z) & PAINT) > 0;
  const seen = clearOfWalls(combRows(strokes, { free, paint, fair }).map(turned), 2), before = combRows(known, { free }).map(turned);
  const total = (rows) => rows.reduce((a, r) => a + r.n, 0);
  // Beside the streets: the boxes along the kerbs, and the bays square to them (tools/markings-kerbs.mjs)
  const px = Math.round((SIZE + 4) * 10), pixels = new Map();
  const pixel = (x, z) => {
    const c = cellAt(x, z);
    if (!c) return 0;
    let a = pixels.get(c);
    if (!a) { a = fs.readFileSync(c.cls); pixels.set(c, a); if (pixels.size > 80) pixels.delete(pixels.keys().next().value); } // (1.5 MB a cell: the ones at hand)
    const v = a[Math.floor((z - c.box[1] + 2) * 10) * px + Math.floor((x - c.box[0] + 2) * 10)];
    return v & 32 ? 2 : v & 16 ? 1 : 0;
  };
  const footways = index(DAVOS_DATA.roads.filter((r) => /^(footway|path|steps|cycleway|track)$/.test(r.kind) && !r.sidewalkWay && !r.tunnel).map((r) => ({ pts: r.pts, bb: bboxOf(r.pts) })), (r) => r.bb);
  const kerbside = placeKerbRows(kerbRows(streets.chains.filter((c) => c.half[0] >= 1.5), pixel).filter((f) => {
    // (seen on paved ground)
    const bays = Array.from({ length: f.n }, (_, k) => { const p = chainAt(f.c, f.s0 + f.step * (k + 0.5)), d = f.side * (f.d + (f.kind === 'along' ? 0.95 : 2.2)); return { x: p.x - p.uz * d, z: p.z + p.ux * d, angle: Math.atan2(p.ux, p.uz), w: f.kind === 'along' ? 1.8 : 4.2, l: f.step }; });
    const m = bays[f.n >> 1];
    return fair(bays) && !inCleared(m.x, m.z) && inLot(m.x, m.z)?.lot.id !== MARSHAL.lot;
  }), {
    free: (x, z) => !built(x, z) && !inCleared(x, z) && trackDistance(x, z, 6) > 3.6 && !footways.at(x, z).some((r) => segDistance(r.pts, x, z) < 0.9),
    under: streets.under, crossings: streets.crossings, stops: TRAFFIC_SIGNS.signs.filter((q) => q.mark).map((q) => q.mark), height: groundHeight, walled
  });
  const lotRows = {}, stats = { photographed: 0, laidOut: 0, empty: [], bays: 0, tracedRows: 0, tracedBays: 0 };
  const osmRows = [], standing = [];
  for (const l of [...osm].sort((a, b) => (b.lot.kind === 'space') - (a.lot.kind === 'space'))) { // (the bays mapped one by one first)
    const { lot, ring } = l;
    if (lot.id === SEEGALERIE_LOT_ID) continue; // (laid out by hand)
    let rows, photo = false;
    const simple = () => simpleRows(ring, lot.kind, (x, z) => built(x, z) || (lot.kind === 'surface' && onStreet(x, z, 0.3)));
    // (the marshal's mission stands on the rows as they always were, js/missions-data-resort.js)
    const kerb = kerbside.rows.filter((r) => { const m = midOf(r); return pointInRing(ring, m.x, m.z); });
    if (lot.id === MARSHAL.lot || lot.kind !== 'surface') { photo = lot.kind === 'street' && total(kerb) >= 3; rows = photo ? kerb : simple(); } // (lots along a street: as photographed too)
    else {
      const here = (list) => list.filter((r) => { const m = midOf(r); return pointInRing(ring, m.x, m.z); });
      const shown = [here(seen), here(before), kerb].reduce((a, b) => (total(b) > total(a) + (b === kerb ? 1 : 0) ? b : a));
      const aisles = [];
      for (const r of roads.in(l.bb)) {
        let run = null;
        const step = (x, z) => { if (!pointInRing(ring, x, z)) { run = null; return; } if (!run) aisles.push((run = { pts: [], half: r.half })); run.pts.push(x, z); };
        for (let i = 2; i < r.pts.length; i += 2) {
          const [ax, az, bx, bz] = r.pts.slice(i - 2, i + 2), k = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az)));
          for (let j = i === 2 ? 0 : 1; j <= k; j++) step(ax + ((bx - ax) * j) / k, az + ((bz - az) * j) / k);
        }
      }
      const laid = layoutLot(ring, { blocked: (x, z) => built(x, z) || onStreet(x, z, 0.1), aisles, standing, street: (x, z) => onStreet(x, z) });
      photo = total(shown) >= Math.min(4, 3 + total(laid)) && total(shown) >= total(laid) * 0.36;
      rows = photo ? shown : laid;
      if (!photo && !total(laid)) rows = simple();
    }
    if (lot.id !== MARSHAL.lot) rows = clearOfWalls(rows);
    if (!total(rows)) stats.empty.push(lot.id);
    stats[photo ? 'photographed' : 'laidOut']++;
    stats.bays += total(rows);
    if (rows.length) osmRows.push({ lot, rows, photo });
    if (lot.kind === 'space') standing.push(...rows.flatMap(rowBays));
  }
  const taken = osmRows.flatMap((o) => o.rows.flatMap(rowBays));
  // All the rows off OSM's car parks: the boxes along the kerbs, then the longest first, each without the bays another holds
  const held = [...taken], holds = (b) => held.some((o) => overlap(o, b)), homeCar = (r) => BASES.some((h) => h.cars.some((q) => rowBays(r).some((b) => Math.hypot(b.x - q.x, b.z - q.z) < 0.6 && Math.abs(Math.sin(b.angle - q.heading)) < 0.12)));
  let traced = [];
  const off = (q) => !inLot(midOf(q).x, midOf(q).z);
  for (const r of [...kerbside.rows.filter((q) => q.along && off(q)), ...[...seen, ...kerbside.rows.filter((q) => !q.along)].filter(off).sort((a, b) => homeCar(b) - homeCar(a) || b.n - a.n)]) {
    let run = [];
    const bays = rowBays(r), close = () => {
      if (run.length >= (r.along ? 1 : 2)) { const { x, z } = bays[run[0]]; traced.push({ ...r, x, z, n: run.length, ...(r.seen ? { seen: run.map((k) => r.seen[k]) } : {}) }); held.push(...run.map((k) => bays[k])); }
      run = [];
    };
    bays.forEach((b, k) => { if (holds(b)) close(); else run.push(k); });
    close();
  }

  // The cars of the player's homes stand in bays of these car parks (js/homebase.js): where no row holds one, its own
  for (const base of BASES) for (const car of base.cars) {
    const at = () => traced.some((r) => rowBays(r).some((b) => Math.hypot(b.x - car.x, b.z - car.z) < 0.6 && Math.abs(Math.sin(b.angle - car.heading)) < 0.12));
    if (at()) continue;
    const own = { x: car.x, z: car.z, angle: car.heading, w: 2.5, l: 5 }, twin = base.cars.find((o) => o !== car && Math.hypot(o.x - car.x, o.z - car.z) < 3.2);
    traced = traced.filter((r) => !rowBays(r).some((b) => overlap(b, own)));
    if (twin) {
      const [a, b] = [car, twin], ux = Math.sin(a.heading), uz = Math.cos(a.heading);
      traced.push({ x: a.x, z: a.z, dx: b.x - a.x, dz: b.z - a.z, angle: a.heading, w: Math.abs((b.x - a.x) * uz - (b.z - a.z) * ux), l: 5, n: 2, c: 'y' });
    } else traced.push(turned({ x: car.x, z: car.z, dx: 2.5, dz: 0, angle: car.heading, w: 2.5, l: 5, n: 1, c: 'y' }));
    log(`${base.id}: a bay of its own at ${car.x}, ${car.z}`);
  }
  // --- Which bays hold a car: as photographed where the bays are, by chance in the others; none in the way of a mission
  const wanted = [...WALLED];
  const jobs = new Map();
  const ask = (row) => row.occupied = (row.seen || rowBays(row)).map((b) => { // (where the photo shows it)
    const c = cellAt(b.x, b.z);
    if (!c) return { v: byChance(b) };
    if (!jobs.has(c)) jobs.set(c, []);
    const q = bayRing(b), px = [];
    for (let i = 0; i < 8; i += 2) px.push([(q[i] - c.box[0] + 2) / 0.1, (q[i + 1] - c.box[1] + 2) / 0.1]);
    const slot = { v: 0 };
    jobs.get(c).push({ px, slot });
    return slot;
  });
  for (const r of traced) ask(r);
  for (const o of osmRows) for (const r of o.rows) if (o.photo) ask(r); else r.occupied = rowBays(r).map((b) => ({ v: byChance(b, o.lot.id === MARSHAL.lot ? 0.7 : 0.45) }));
  if (jobs.size) {
    const file = path.join(CACHE, 'markings-occ.json');
    fs.writeFileSync(file, JSON.stringify([...jobs].map(([c, list]) => ({ id: c.id, img: c.img, res: 0.1, bays: list.map((e) => e.px) }))));
    execFileSync('python3', ['-I', path.join(DIR, 'ground-sports.py'), 'occupancy', file], { stdio: 'inherit' });
    const occ = JSON.parse(fs.readFileSync(file.replace('.json', '-occ.json'), 'utf8'));
    for (const [c, list] of jobs) list.forEach((e, i) => { e.slot.v = occ[c.id]?.[i] ? 1 : 0; });
  }
  // (the spots the missions and homes name in their data: no parked car on them)
  for (const f of fs.readdirSync(path.join(ROOT, 'js'))) {
    if (!/^(missions|homebase|story|gta)/.test(f)) continue;
    const text = fs.readFileSync(path.join(ROOT, 'js', f), 'utf8');
    for (const m of text.matchAll(/\bx: ?(-?\d+(?:\.\d+)?), ?(?:y: ?-?[\d.]+, ?)?z: ?(-?\d+(?:\.\d+)?)/g)) wanted.push([+m[1], +m[2]]);
    for (const m of text.matchAll(/\[(-?\d+(?:\.\d+)?), ?(-?\d+(?:\.\d+)?)[\],]/g)) wanted.push([+m[1], +m[2]]);
  }
  for (const b of BASES) for (const c of b.cars) wanted.push([c.x, c.z]);
  // (nor on their ways: every line of points in the missions' data, a metre apart and as wide as the ambulance)
  for (const f of fs.readdirSync(path.join(ROOT, 'js'))) {
    if (!/^missions-data.*\.js$/.test(f)) continue;
    const seenObjects = new Set();
    const collect = (o) => {
      if (!o || typeof o !== 'object' || seenObjects.has(o)) return;
      seenObjects.add(o);
      const list = Array.isArray(o) && o.length > 1 ? o.every((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])) ? o : o.every((p) => Number.isFinite(p?.x) && Number.isFinite(p?.z)) ? o.map((p) => [p.x, p.z])
        : o.length >= 6 && o.length % 2 === 0 && o.every((v) => Number.isFinite(v) && Math.abs(v) > 10) ? Array.from({ length: o.length / 2 }, (_, i) => [o[2 * i], o[2 * i + 1]]) : null : null;
      if (!list) { for (const v of Object.values(o)) collect(v); return; }
      for (let i = 1; i < list.length; i++) {
        const [ax, az] = list[i - 1], [bx, bz] = list[i], L = Math.hypot(bx - ax, bz - az);
        if (L < 1 || L > 150) continue;
        const nx = (-(bz - az) / L) * 1.2, nz = ((bx - ax) / L) * 1.2;
        for (let q = 0; q <= L; q += 1) for (const k of [-1, 0, 1]) wanted.push([ax + ((bx - ax) * q) / L + nx * k, az + ((bz - az) * q) / L + nz * k]);
      }
    };
    collect({ ...(await import(pathToFileURL(path.join(ROOT, 'js', f)).href)) });
  }
  const spots = index(wanted, ([x, z]) => [x, z, x, z], 20);
  let cleared = 0;
  for (const r of [...traced, ...osmRows.filter((o) => o.lot.id !== MARSHAL.lot).flatMap((o) => o.rows)]) rowBays(r).forEach((b, i) => {
    if (!r.occupied[i].v) return;
    const ring = bayRing(b, 0.3);
    if (spots.in(bboxOf(ring)).some(([x, z]) => pointInRing(ring, x, z))) { r.occupied[i].v = 0; cleared++; }
  });
  const encode = (r) => [r2(r.x), r2(r.z), Math.round(r.dx * 1000) / 1000, Math.round(r.dz * 1000) / 1000, Math.round(r.angle * 1000) / 1000, r2(r.w), r2(r.l), r.occupied.map((o) => o.v).join('')];
  for (const { lot, rows, photo } of osmRows) lotRows[lot.id] = { ...(photo ? { c: total(rows.filter((r) => r.c === 'y')) * 2 > total(rows) ? 'y' : 'w' } : {}), rows: rows.map(encode) };
  for (const c of cells) c.lots = [];
  // (a photographed row may reach a bay beyond OSM's outline: asphalt under it as under the traced ones)
  for (const o of osmRows) if (o.photo) for (const b of o.rows.flatMap(rowBays)) { const c = cellAt(b.x, b.z); if (c) c.bays = [...(c.bays || []), b]; }
  let cars = 0;
  for (const r of traced) {
    const m = midOf(r), c = cellAt(m.x, m.z);
    if (!c) continue;
    const a = bayRing({ x: r.x, z: r.z, angle: r.angle, w: r.w, l: r.l }, 0.3), b = bayRing({ x: r.x + r.dx * (r.n - 1), z: r.z + r.dz * (r.n - 1), angle: r.angle, w: r.w, l: r.l }, 0.3);
    c.lots.push({ id: `${c.id}-p${c.lots.length}`, kind: 'traced', c: r.c, ...(r.along ? { kerb: r.bus ? 2 : 1 } : {}), ring: [b[0], b[1], b[2], b[3], a[4], a[5], a[6], a[7]].map(r2), rows: [encode(r)] });
    c.bays = [...(c.bays || []), ...rowBays(r)];
    stats.tracedRows++; stats.tracedBays += r.n; cars += r.occupied.filter((o) => o.v).length;
  }
  log(`car parks: ${osmRows.length} of OSM's with ${stats.bays} bays (${stats.photographed} as photographed; without: ${stats.empty.join(' ')}), ${stats.tracedRows} traced rows with ${stats.tracedBays} bays, ${cars} cars (${traced.filter((r) => r.along).reduce((a, r) => a + r.n, 0)} boxes along the kerbs, ${traced.filter((r) => r.seen && !r.along).reduce((a, r) => a + r.n, 0)} bays square to them); ${cleared} bays kept clear for the missions`);

  // --- The yards, and the strips between OSM's car parks outside the traced cells and their streets
  if (process.argv.includes('--rows')) { fs.writeFileSync(out, `export const GROUND_MARKINGS = ${JSON.stringify({ cells: cells.map((c) => ({ id: c.id, box: c.box, lots: c.lots })), lotRows, kerbs: kerbside.pieces })};\n`); return; } // (a look at the rows alone)
  const all = [...cells], have = new Set(byPlace.keys());
  for (const l of osm) for (let i = Math.floor((l.bb[0] - 2) / SIZE); i <= Math.floor((l.bb[2] + 2) / SIZE); i++) for (let j = Math.floor((l.bb[1] - 2) / SIZE); j <= Math.floor((l.bb[3] + 2) / SIZE); j++) {
    const key = `${i},${j}`;
    if (have.has(key)) continue;
    have.add(key);
    all.push({ id: `f${i}_${j}`, key, box: [i * SIZE, j * SIZE, (i + 1) * SIZE, (j + 1) * SIZE], fill: true, lots: [] });
  }
  const walks = index(DAVOS_DATA.roads.filter((r) => /^(footway|path|pedestrian|steps|cycleway|track)$/.test(r.kind) && !r.tunnel).map((r) => ({ pts: r.pts, half: Math.max(0.75, (r.width || 2) / 2) - 0.1, bb: bboxOf(r.pts).map((v, i) => v + (i < 2 ? -4 : 4)) })), (r) => r.bb);
  const pieces = index(kerbside.pieces.map(([ax, az, bx, bz, width]) => {
    const l = Math.hypot(bx - ax, bz - az), nx = (-(bz - az) / l) * width / 2, nz = ((bx - ax) / l) * width / 2;
    return { ring: [ax + nx, az + nz, bx + nx, bz + nz, bx - nx, bz - nz, ax - nx, az - nz] };
  }), (q) => bboxOf(q.ring));
  const keep = [];
  for (const s of GROUND_SPORTS.sites) for (const f of s.surfaces) keep.push({ ring: f.ring, bb: bboxOf(f.ring) });
  for (const w of DAVOS_DATA.water) keep.push({ ring: w.ring, bb: bboxOf(w.ring) });
  for (const r of CLEARED_SITES) keep.push({ ring: r.flat(), bb: bboxOf(r.flat()) });
  for (const w of STREAMS.streams) if (w.width >= 2) keep.push({ pts: w.pts, half: w.width / 2 + 0.4, bb: bboxOf(w.pts).map((v, i) => v + (i < 2 ? -12 : 12)) });
  for (const r of DAVOS_DATA.railways || []) if (!r.tunnel) keep.push({ pts: r.pts, half: 3, bb: bboxOf(r.pts).map((v, i) => v + (i < 2 ? -4 : 4)) });
  const keepOut = index(keep, (k) => k.bb);
  const litter = index(strokes.filter((s) => s.c === 'y' && s.pts.length === 4 && Math.hypot(s.pts[2] - s.pts[0], s.pts[3] - s.pts[1]) < 1.5).map((s) => [s.pts[0], s.pts[1]]), ([x, z]) => [x, z, x, z]);
  let nYards = 0, area = 0, bytes = 0, vertices = 0;
  fs.rmSync(data, { recursive: true, force: true });
  fs.mkdirSync(data, { recursive: true });
  const cellLines = new Map(), cellFills = new Map(), push = (m, k, v) => { if (!m.has(k)) m.set(k, []); m.get(k).push(v); };
  for (const l of streets.lines) push(cellLines, l.cell, l);
  for (const f of streets.fills) push(cellFills, f.cell, f);
  const index2 = [];
  for (const c of all) {
    const b = [c.box[0] - 11, c.box[1] - 11, c.box[2] + 11, c.box[3] + 11], [ci, cj] = c.key.split(',').map(Number);
    const yards = cellYards({
      box: c.box, flagsAt: (i, j) => byPlace.get(`${ci + i},${cj + j}`)?.flags || null,
      roads: [...roads.in(b), ...pieces.in(b)], walks: walks.in(b), buildings: buildings.in(b).map((x) => x.ring), lots: lotAt.in(b).map((l) => l.ring),
      keepOut: keepOut.in(b).map((k) => (k.pts ? k : k.ring)), litter: litter.in(b),
      bays: cells.filter((o) => Math.abs(o.box[0] - c.box[0]) <= SIZE && Math.abs(o.box[1] - c.box[1]) <= SIZE).flatMap((o) => o.bays || []).map((q) => bayRing(q, 0.5))
    });
    const [ox, oz] = c.box, enc = (flat) => flat.map((v, i) => Math.round((v - (i % 2 ? oz : ox)) / Q));
    const file = {
      o: [ox, oz], q: Q,
      surfaces: yards.map((f) => ({ kind: f.kind, ring: enc(f.ring), ...(f.holes.length ? { holes: f.holes.map(enc) } : {}) })),
      lines: (cellLines.get(c) || []).map((l) => ({ c: l.c, w: l.w, pts: enc(l.pts), ...(l.d ? { d: l.d } : {}) })),
      fills: (cellFills.get(c) || []).map((f) => ({ c: f.c, ring: enc(f.ring) }))
    };
    nYards += yards.length;
    for (const y of yards) { area += y.area; vertices += y.ring.length / 2 + y.holes.reduce((a, h) => a + h.length / 2, 0); }
    const some = file.surfaces.length || file.lines.length || file.fills.length;
    if (!some && c.fill) continue;
    if (some) { const text = JSON.stringify(file); bytes += text.length; fs.writeFileSync(path.join(data, `${c.id}.json`), text); }
    index2.push({ id: c.id, box: c.box, ...(some ? {} : { empty: 1 }), ...(c.fill ? { fill: 1 } : {}), lots: c.lots });
  }
  log(`${nYards} yards, ${Math.round(area)} m², ${vertices} corners; ${streets.lines.length} lines, ${streets.fills.length} shapes`);
  const text = { source: 'swisstopo SWISSIMAGE (road paint and yards read by tools/trace-ground.mjs --layer markings, drawn by rule by tools/markings-clean.mjs)', layer: 'markings', cell: SIZE, cells: index2, lotRows, kerbs: kerbside.pieces.map((q) => q.map(r2)) };
  fs.writeFileSync(out, `// js/ground-markings-data.js — GENERATED by tools/markings-clean.mjs (the last step of tools/trace-ground.mjs --layer markings), do not edit by hand.\n// The traced cells (their paint and yards in data/ground-markings/<id>.json; \`fill\`: no traced cell, only the strips round a car park), the car\n// parks read from the aerial photo and the rows of bays of OSM's car parks (lotRows, by js/parking-data.js id): each row\n// [x, z of its first bay, dx, dz to the next, angle, width, length, a digit per bay: 1 a car stands in it].\nexport const GROUND_MARKINGS = ${JSON.stringify(text)};\n`);
  log(`${index2.length} cells: ${(bytes / 1024).toFixed(0)} KB in ${path.relative(process.cwd(), data)}/, ${(fs.statSync(out).size / 1024).toFixed(1)} KB -> ${path.relative(process.cwd(), out)}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? path.resolve(process.argv[i + 1]) : undefined; };
  const file = path.join(ROOT, 'js', 'ground-markings-data.js');
  const { GROUND_MARKINGS } = await import(pathToFileURL(file).href);
  await cleanMarkings({ cells: GROUND_MARKINGS.cells.filter((c) => !c.fill).map(({ id, box }) => ({ id, box })), data: arg('--data'), out: arg('--out') });
}
