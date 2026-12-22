// tools/markings-layer.mjs — layer `markings` of tools/trace-ground.mjs: the paint on the ground of the town, read from the
// full-resolution SWISSIMAGE. The areas (tools/data/ground-overrides.json markings) are cut into square cells; per cell
// a 0.1 m crop, the mask the carriageways of DAVOS_DATA.roads and every other paved surface (yards, forecourts, the car
// parks, private ones too, which OSM mostly lacks), the paint in it classified (tools/ground-sports.py classify-roads).
// Crops and classes stay in tools/data/cache/ground-aerial/; tools/markings-clean.mjs then draws the streets' markings,
// the rows of bays and the yards from them, over all the cells at once.
// With --only <cell id>: that cell classified again, the data written for all.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { CACHE, bboxOf, cropJob, fetchCrops } from './ground-aerial.mjs';
import { PARKING_DATA } from '../js/parking-data.js';
import { TRAFFIC_SIGNS } from '../js/traffic-signs-data.js';
import { cleanMarkings } from './markings-clean.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const CONF = JSON.parse(fs.readFileSync(path.join(DIR, 'data', 'ground-overrides.json'), 'utf8')).markings;
const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const ONLY = arg('--only');
const log = (...a) => console.log('[trace-ground markings]', ...a);
const ROAD_KINDS = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street', 'service', 'pedestrian']);
const MARGIN = 2; // m round each cell (paint across its edge is cut where the cell owns it: by the blob's centre)

// The cells: the configured areas, and with `auto` every 120 m square of the town (four buildings and a street at least)
const cells = [];
const N = CONF.cell;
for (const area of CONF.areas || []) {
  const [ax0, az0, ax1, az1] = area.box;
  for (let z = az0; z < az1; z += N) for (let x = ax0; x < ax1; x += N) {
    cells.push({ id: `${area.id}-${Math.round(x)}_${Math.round(z)}`, area: area.id, box: [x, z, Math.min(x + N, ax1), Math.min(z + N, az1)] });
  }
}
if (CONF.auto) {
  const count = new Map(), key = (x, z) => `${Math.floor(x / N)},${Math.floor(z / N)}`;
  const bump = (k, f) => { const c = count.get(k) || { b: 0, r: 0 }; c[f]++; count.set(k, c); };
  for (const b of DAVOS_DATA.buildings) bump(key(b.ring[0], b.ring[1]), 'b');
  const STREETS = /^(primary|secondary|tertiary|residential|unclassified|living_street|service)$/;
  for (const r of DAVOS_DATA.roads) if (STREETS.test(r.kind) && !r.tunnel) for (let i = 0; i < r.pts.length; i += 2) bump(key(r.pts[i], r.pts[i + 1]), 'r');
  const taken = cells.map((c) => c.box);
  for (const [k, c] of count) {
    if (c.b < (CONF.minBuildings ?? 4) || !c.r) continue;
    const [i, j] = k.split(',').map(Number), box = [i * N, j * N, (i + 1) * N, (j + 1) * N];
    if (taken.some((b) => b[0] < box[2] && b[2] > box[0] && b[1] < box[3] && b[3] > box[1])) continue;
    cells.push({ id: `t${i}_${j}`, area: 'town', box });
  }
}
const todoCells = cells.filter((c) => !ONLY || c.id === ONLY || c.area === ONLY);
log(`${todoCells.length} cells`);
function makeJob(c) {
  const [x0, z0, x1, z1] = c.box;
  const j = cropJob(c.id, [x0 - MARGIN, z0 - MARGIN, x1 + MARGIN, z1 + MARGIN]);
  const near = (bb) => bb[2] > j.x0 - 10 && bb[0] < x1 + MARGIN + 10 && bb[3] > j.z0 - 10 && bb[1] < z1 + MARGIN + 10;
  j.roads = DAVOS_DATA.roads.filter((r) => ROAD_KINDS.has(r.kind) && !r.tunnel && !r.bridge && near(bboxOf(r.pts)))
    .map((r) => ({ pts: j.px(r.pts), w: Math.max(2, (r.width || 5) - 0.8) / j.res })); // (the curbs' bright stones left out)
  // the bus stops' zigzag bands with their BUS (js/traffic-signs.js draws them: the photo's zigzag is too broken to trace)
  j.exclude = TRAFFIC_SIGNS.signs.filter((s) => s.mark).map((s) => {
    const [ax, az, bx, bz] = s.mark, L = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / L, tz = (bz - az) / L, rx = -tz, rz = tx, e = 8; // (wide: the photo's zigzag may lie metres off the stop's data)
    const ring = [];
    for (const [u, v] of [[-e, -7], [L + e, -7], [L + e, 7], [-e, 7]]) ring.push(ax + tx * u + rx * v, az + tz * u + rz * v);
    return ring;
  }).filter((r) => near(bboxOf(r))).map((r) => j.px(r));
  j.pavedOff = true;
  j.walks = DAVOS_DATA.roads.filter((r) => /^(footway|path|pedestrian|steps|cycleway)$/.test(r.kind) && !r.tunnel && near(bboxOf(r.pts)))
    .map((r) => ({ pts: j.px(r.pts), w: Math.max(1.5, r.width || 2) / j.res }));
  j.lots = PARKING_DATA.filter((l) => l.kind !== 'space' && near(bboxOf(l.ring))).map((l) => j.px(l.ring));
  j.cls = j.cls.replace(/\.cls$/, '.roads.cls');
  return j;
}
const jobs = todoCells.map(makeJob);
const BATCH = 16;
const pyMtime = Math.max(...['ground-sports.py', 'markings-layer.mjs'].map((f) => fs.statSync(path.join(DIR, f)).mtimeMs)); // (the mask comes from here)
for (let b0 = 0; b0 < jobs.length; b0 += BATCH) {
  const batch = jobs.slice(b0, b0 + BATCH);
  await fetchCrops(batch, log);
  const todo = batch.filter((j) => ONLY || !fs.existsSync(j.cls) || fs.statSync(j.cls).mtimeMs < pyMtime);
  if (!todo.length) continue;
  log(`cells ${b0 + 1}–${b0 + batch.length} of ${jobs.length}`);
  const file = path.join(CACHE, 'markings-jobs.json');
  fs.writeFileSync(file, JSON.stringify(todo.map(({ px, url, ...j }) => j)));
  execFileSync('python3', ['-I', path.join(DIR, 'ground-sports.py'), 'classify-roads', file], { stdio: 'inherit' });
}
await cleanMarkings({ cells: cells.map(({ id, box }) => ({ id, box })) });
