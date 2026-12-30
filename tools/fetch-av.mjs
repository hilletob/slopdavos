// tools/fetch-av.mjs — the official cadastral survey (amtliche Vermessung) in the frame, from the cantons' WFS at geodienste.ch, into
// tools/data/cache/av_<layer>.json (not committed): LCSF the ground cover's areas, SOLI / SOSF / SOPT the single objects' lines, areas and
// points (walls, stairs, avalanche barriers, fountains). In tiles, six at once; what crosses a tile's edge comes twice and is kept once.
// Each entry: { art, rings | line | point } in the world frame (m), flat [x, z, …]; the survey knows no heights.
// © Kanton Graubünden, amtliche Vermessung (geodienste.ch).
// usage: node tools/fetch-av.mjs [LCSF,SOLI,…] [--refresh]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FRAME, lv95ToWorld } from '../js/davos-frame.js';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'data', 'cache');
const URL_WFS = 'https://geodienste.ch/db/av_0/deu?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature';
const TILE = 1500, AT_ONCE = 6;
const layers = (process.argv.slice(2).find((a) => !a.startsWith('--')) || 'LCSF,SOLI,SOSF,SOPT').split(',');
const log = (...a) => console.log('[av]', ...a);
const CRS = 'urn:ogc:def:crs:EPSG::2056';
const query = (layer, box) => `${URL_WFS}&TYPENAMES=ms:${layer}&SRSNAME=${CRS}&BBOX=${box.join(',')},${CRS}`;

async function get(url, read) {
  for (let k = 0; ; k++) {
    try {
      const answer = await fetch(url, { signal: AbortSignal.timeout(60000) });
      if (!answer.ok) throw new Error(`HTTP ${answer.status}`);
      return await read(answer);
    } catch (error) {
      if (k >= 3) throw error;
      await new Promise((r) => setTimeout(r, 1000 * 2 ** k));
    }
  }
}
const matched = (layer, box) => get(`${query(layer, box)}&RESULTTYPE=hits`, async (a) => Number(/numberMatched="(\d+)"/.exec(await a.text())[1]));

const r2 = (v) => Math.round(v * 100) / 100;
const flat = (points) => points.flatMap(([E, N]) => { const p = lv95ToWorld(E, N); return [r2(p.x), r2(p.z)]; });
/** A feature's parts: a multi-part one as several of the same kind */
function parts({ geometry: g, properties: p }) {
  const art = p.Art, of = (type, c) => (type === 'Polygon' ? { art, rings: c.map(flat) } : type === 'LineString' ? { art, line: flat(c) } : { art, point: flat([c]) });
  return g.type.startsWith('Multi') ? g.coordinates.map((c) => of(g.type.slice(5), c)) : [of(g.type, g.coordinates)];
}

for (const layer of layers) {
  const file = path.join(DIR, `av_${layer.toLowerCase()}.json`);
  if (fs.existsSync(file) && !process.argv.includes('--refresh')) { log(`${layer}: there already (--refresh to fetch it again)`); continue; }
  const [E0, N0, E1, N1] = FRAME.lv95, tiles = [], found = new Map();
  for (let E = E0; E < E1; E += TILE) for (let N = N0; N < N1; N += TILE) tiles.push([E, N, Math.min(E + TILE, E1), Math.min(N + TILE, N1)]);
  let short = 0;
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    for (let box; (box = tiles.pop());) {
      const { features } = await get(`${query(layer, box)}&COUNT=20000&OUTPUTFORMAT=${encodeURIComponent('application/json; subtype=geojson')}`, (a) => a.json());
      // (a server that caps an answer: count what should have come)
      if (features.length >= 1000 && features.length % 500 === 0 && await matched(layer, box) !== features.length) short++;
      for (const f of features) if (f.geometry) found.set(`${f.properties.Art}|${JSON.stringify(f.geometry.coordinates)}`, f);
    }
  }));
  const all = await matched(layer, FRAME.lv95), out = [...found.values()].flatMap(parts);
  log(`${layer}: ${found.size} objects of ${all} (${out.length} parts)${short ? `, ${short} tiles cut short` : ''}`);
  if (short || Math.abs(found.size - all) > all * 0.002) throw new Error(`${layer}: ${found.size} objects, the server counts ${all}`);
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(file, JSON.stringify(out));
}
