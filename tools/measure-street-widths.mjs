// tools/measure-street-widths.mjs — how wide the paving of the settlements' streets is on the local orthophotos
// (data/hires/swissimage/, 0.25 m: npm run data:hires), into tools/data/street-widths.json, for the streets swissTLM3D has as
// "3m Strasse" (2.8 to 4.2 m: tools/tlm-road-widths.mjs). Every 2 m a profile across the street: the widest run that is
// neither green nor coloured near its line. A street's width is the median over all its pieces: forecourts and cars at the
// edge make single profiles wider, trees and shadows narrower. Streets with too few clear profiles are left out.
// usage: node tools/measure-street-widths.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { geomPts } from './osm-geometry.mjs';
import { tlmRoadWidths } from './tlm-road-widths.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url)), HIRES = path.join(DIR, '..', 'data', 'hires', 'swissimage');
const cache = (name) => JSON.parse(fs.readFileSync(path.join(DIR, 'data', 'cache', name), 'utf8'));
const { tiles } = JSON.parse(fs.readFileSync(path.join(HIRES, 'index.json'), 'utf8'));
const STEP = 0.2, REACH = 40, ALONG = 2; // (m between a profile's samples, samples to each side, m between profiles)
const SOFT = 0.3; // m the run loses at its two edges, where the photo blurs paving and grass
const FEWEST = 12, CLEAR = 0.25; // profiles, and their share of all

const ways = cache('osm_davos.json').elements.filter((e) => e.type === 'way' && e.tags?.highway && e.geometry).map((e) => ({ id: e.id, name: e.tags.name, nodes: e.nodes, pts: geomPts(e.geometry) }));
const centre = ({ ring }) => { let x = 0, z = 0; for (let i = 0; i < ring.length; i += 2) { x += ring[i]; z += ring[i + 1]; } return [(2 * x) / ring.length, (2 * z) / ring.length]; };
const T = tlmRoadWidths(cache('geoadmin_tlm_strassen.json').results, ways, DAVOS_DATA.buildings.map(centre));

const open = new Map();
async function photo(t) {
  if (!open.has(t)) {
    const { data, info } = await sharp(path.join(HIRES, t.f)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    open.set(t, { data, w: info.width, res: (t.x1 - t.x0) / info.width });
    if (open.size > 30) open.delete(open.keys().next().value);
  }
  return open.get(t);
}
const tileAt = (x, z) => tiles.filter((t) => t.res <= 0.25 && x > t.x0 + 12 && x < t.x1 - 12 && z > t.z0 + 12 && z < t.z1 - 12)[0];

/** The paved run across the street at (x, z), which runs along (ux, uz): metres, or 0 where it has no clear edges */
function paved(t, g, x, z, ux, uz) {
  const ok = [];
  for (let k = -REACH; k <= REACH; k++) {
    const c = [0, 0, 0];
    for (const o of [-0.4, 0, 0.4]) {
      const px = Math.floor((x - uz * k * STEP + ux * o - t.x0) / g.res), pz = Math.floor((z + ux * k * STEP + uz * o - t.z0) / g.res);
      for (let j = 0; j < 3; j++) c[j] += g.data[(pz * g.w + px) * 3 + j] / 3;
    }
    const [r, gr, b] = c, most = Math.max(r, gr, b);
    ok.push((2 * gr - r - b) / ((r + gr + b) / 3 + 12) < 0.09 && (most - Math.min(r, gr, b)) / (most + 12) < 0.24);
  }
  for (let k = 1; k < ok.length - 1; k++) if (!ok[k] && ok[k - 1] && ok[k + 1]) ok[k] = true; // (a crack, a line)
  let from = -1, to = -2;
  for (let k = 0; k < ok.length; k++) {
    if (!ok[k]) continue;
    let e = k;
    while (ok[e + 1]) e++;
    if (k - REACH <= 7 && e - REACH >= -7 && e - k > to - from) { from = k; to = e; }
    k = e;
  }
  const width = (to - from + 1) * STEP;
  return from > 0 && to < 2 * REACH && width > 1.4 ? width : 0;
}

const streets = new Map();
for (const road of DAVOS_DATA.roads) {
  const id = Number(road.id.slice(1));
  if (road.tunnel || road.bridge || !/^(residential|unclassified|living_street|service)$/.test(road.kind)) continue;
  const m = T.match(id);
  if (m.cls !== 11 || !m.settled) continue;
  if (!streets.has(m.street)) streets.set(m.street, { ids: new Set(), widths: [], tried: 0 });
  const s = streets.get(m.street), p = road.pts;
  s.ids.add(id);
  for (let i = 2; i < p.length; i += 2) {
    const len = Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]), ux = (p[i] - p[i - 2]) / len, uz = (p[i + 1] - p[i - 1]) / len;
    for (let a = 1; a < len; a += ALONG) {
      const x = p[i - 2] + ux * a, z = p[i - 1] + uz * a, t = tileAt(x, z);
      s.tried++;
      const w = t && paved(t, await photo(t), x, z, ux, uz);
      if (w) s.widths.push(w);
    }
  }
}
const out = {};
for (const s of streets.values()) {
  if (s.widths.length < FEWEST || s.widths.length < CLEAR * s.tried) continue;
  s.widths.sort((a, b) => a - b);
  for (const id of s.ids) out[id] = +(s.widths[s.widths.length >> 1] + SOFT).toFixed(1);
}
fs.writeFileSync(path.join(DIR, 'data', 'street-widths.json'), `${JSON.stringify(out, null, 1)}\n`);
console.log(`[street-widths] ${Object.keys(out).length} of ${[...streets.values()].reduce((n, s) => n + s.ids.size, 0)} ways measured`);
