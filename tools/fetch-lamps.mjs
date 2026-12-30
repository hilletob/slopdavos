// tools/fetch-lamps.mjs — the street lamps somebody has seen, into tools/data/cache/lamps_found.json (not committed): Mapillary's map
// features (object--street-light, found by its image recognition, CC BY-SA 4.0) and OpenStreetMap's highway=street_lamp (ODbL), one entry
// per lamp { x, z, src: 'm' | 'o' | 'mo', seen: year, id }. What Mapillary last saw before 2021 counts only where OSM or a newer find
// stands within 6 m. For tools/build-lamp-sites.mjs. The token as in tools/fetch-mapillary.mjs (.env.local).
// usage: node tools/fetch-lamps.mjs [--refresh]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { WORLD_BOUNDS, lonLatToWorld, worldToLonLat } from '../js/davos-frame.js';

const DIR = path.dirname(fileURLToPath(import.meta.url)), CACHE = path.join(DIR, 'data', 'cache'), log = (...a) => console.log('[lamps]', ...a);
const refresh = process.argv.includes('--refresh');
const osmFile = path.join(CACHE, 'osm_davos_lamps.json'), mapillaryFile = path.join(CACHE, 'mapillary', 'lamps.json');

if (refresh || !fs.existsSync(osmFile)) execFileSync('bash', [path.join(DIR, 'overpass.sh'), osmFile, path.join(DIR, 'data', 'q_davos_lamps.overpassql')], { stdio: 'inherit' });

if (refresh || !fs.existsSync(mapillaryFile)) {
  const token = (fs.readFileSync(path.join(DIR, '..', '.env.local'), 'utf8').match(/^MAPILLARY_TOKEN=(.*)$/m) || [])[1]?.trim();
  if (!token) throw new Error('MAPILLARY_TOKEN missing in .env.local');
  // (the token in a config on curl's stdin, never on the command line)
  const graph = (url) => new Promise((resolve) => {
    const p = spawn('curl', ['-s', '--max-time', '60', '-K', '-', url]);
    let out = '';
    p.stdout.on('data', (d) => { out += d; });
    p.on('close', () => { try { resolve(JSON.parse(out)); } catch { resolve(null); } });
    p.stdin.end(`header = "Authorization: OAuth ${token}"\n`);
  });
  const a = worldToLonLat(WORLD_BOUNDS[0], WORLD_BOUNDS[3]), b = worldToLonLat(WORLD_BOUNDS[2], WORLD_BOUNDS[1]), STEP = 0.015, boxes = [], found = new Map();
  for (let lon = a.lon; lon < b.lon; lon += STEP) for (let lat = a.lat; lat < b.lat; lat += STEP) boxes.push([lon, lat, lon + STEP, lat + STEP]);
  let failed = 0;
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let box; (box = boxes.pop());) {
      let answer = null;
      for (let k = 1; k <= 4 && !answer?.data; k++) {
        answer = await graph(`https://graph.mapillary.com/map_features?fields=id,geometry,first_seen_at,last_seen_at,object_value&object_values=object--street-light&limit=2000&bbox=${box.map((v) => v.toFixed(5)).join(',')}`);
        if (!answer?.data) await new Promise((r) => setTimeout(r, k * 2000));
      }
      if (!answer?.data) { failed++; continue; }
      // (a full answer may be cut: the box in four)
      if (answer.data.length >= 1990) { const [w, s, e, n] = box, m = (w + e) / 2, q = (s + n) / 2; boxes.push([w, s, m, q], [m, s, e, q], [w, q, m, n], [m, q, e, n]); continue; }
      for (const f of answer.data) found.set(f.id, f);
    }
  }));
  if (failed) throw new Error(`${failed} Mapillary tiles failed`);
  fs.writeFileSync(mapillaryFile, JSON.stringify([...found.values()]));
}

const inside = (p) => p.x >= WORLD_BOUNDS[0] && p.x <= WORLD_BOUNDS[2] && p.z >= WORLD_BOUNDS[1] && p.z <= WORLD_BOUNDS[3];
const osm = JSON.parse(fs.readFileSync(osmFile, 'utf8')).elements.map((e) => ({ ...lonLatToWorld(e.lon, e.lat), id: `n${e.id}`, tags: e.tags })).filter(inside);
const seen = JSON.parse(fs.readFileSync(mapillaryFile, 'utf8')).map((f) => ({ ...lonLatToWorld(...f.geometry.coordinates), id: f.id, year: new Date(f.last_seen_at).getFullYear() })).filter(inside);
const near = (list, p, r) => list.some((q) => q !== p && Math.hypot(q.x - p.x, q.z - p.z) < r);
const recent = seen.filter((f) => f.year >= 2021), old = seen.filter((f) => f.year < 2021);
const out = osm.map((o) => ({ x: o.x, z: o.z, src: near(seen, o, 6) ? 'mo' : 'o', seen: 0, id: o.id }));
// (one lamp is often found twice, a few metres apart: the newest stays)
for (const f of [...recent.sort((p, q) => q.year - p.year), ...old.filter((f) => near(recent, f, 6) || near(osm, f, 6))]) if (!near(out, f, 6)) out.push({ x: f.x, z: f.z, src: 'm', seen: f.year, id: f.id });
for (const l of out) { l.x = Math.round(l.x * 10) / 10; l.z = Math.round(l.z * 10) / 10; }
fs.writeFileSync(path.join(CACHE, 'lamps_found.json'), JSON.stringify(out));
log(`OSM ${osm.length}, Mapillary ${seen.length} (${recent.length} since 2021, ${old.length} older); together ${out.length} lamps`);
