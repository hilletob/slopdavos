// tools/fetch-swissimage-around.mjs — writes data/swissimage-around/: the aerial picture of the land round the mapped area, one
// image per tile of the relief's inner ring (js/surroundings.js, js/terrain-around.js ringCuts) that the map does not cover
// wholly, 5 m a pixel where the tile comes up to the map and 10 m elsewhere, and index.json
// ({ tiles: [{ f, i0, j0, x0, z0, x1, z1, res }] }, as data/swissimage/index.json).
// Source: swisstopo SWISSIMAGE (open government data) from the WMS at twice that and scaled down, cached in
// tools/data/cache/swissimage-around/ by its extent.
// usage: node tools/fetch-swissimage-around.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { worldToLv95, inMap, nearMap } from '../js/davos-frame.js';
import { parseTerrain } from '../js/terrain-grid.js';
import { ringCuts } from '../js/terrain-around.js';

const DIR = path.dirname(fileURLToPath(import.meta.url)), DATA = path.join(DIR, '..', 'data'), OUT = path.join(DATA, 'swissimage-around'), CACHE = path.join(DIR, 'data', 'cache', 'swissimage-around');
const NEAR = 5, FAR = 10, REACH = 800, MARGIN = 40, QUALITY = 68;
fs.mkdirSync(CACHE, { recursive: true });
const bin = (f) => { const b = fs.readFileSync(path.join(DATA, f)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const T = parseTerrain(bin('davos-terrain.bin')), v = new DataView(bin('davos-surroundings.bin'));
const ring = { cols: v.getUint16(4, true), rows: v.getUint16(6, true), cell: v.getFloat32(8, true), minX: v.getFloat32(12, true), minZ: v.getFloat32(16, true) };
const { xs, zs } = ringCuts(ring, T), tiles = [];

// (a tile's points, every 128 m)
const some = (t, test) => { for (let x = t.x0 + 64; x < t.x1; x += 128) for (let z = t.z0 + 64; z < t.z1; z += 128) if (test(x, z)) return true; return false; };
for (let tj = 0; tj + 1 < zs.length; tj++) for (let ti = 0; ti + 1 < xs.length; ti++) {
  const t = { i0: xs[ti], j0: zs[tj], x0: ring.minX + xs[ti] * ring.cell, z0: ring.minZ + zs[tj] * ring.cell, x1: ring.minX + xs[ti + 1] * ring.cell, z1: ring.minZ + zs[tj + 1] * ring.cell };
  if (!some(t, (x, z) => !inMap(x, z))) continue;
  const res = some(t, (x, z) => nearMap(x, z, REACH)) ? NEAR : FAR;
  // (MARGIN m over its edges, so that two neighbours are filtered alike there)
  tiles.push({ i0: t.i0, j0: t.j0, x0: t.x0 - MARGIN, z0: t.z0 - MARGIN, x1: t.x1 + MARGIN, z1: t.z1 + MARGIN, f: `${t.i0}-${t.j0}.webp`, res });
}

async function picture(t) {
  const src = t.res / 2, file = path.join(CACHE, `${t.x0}-${t.z0}-${t.x1}-${t.z1}-${src}.jpg`);
  for (let k = 1; !fs.existsSync(file); k++) {
    const sw = worldToLv95(t.x0, t.z1), ne = worldToLv95(t.x1, t.z0), q = new URLSearchParams({ SERVICE: 'WMS', VERSION: '1.3.0', REQUEST: 'GetMap', LAYERS: 'ch.swisstopo.swissimage', STYLES: '', CRS: 'EPSG:2056',
      BBOX: `${sw.E},${sw.N},${ne.E},${ne.N}`, WIDTH: String(Math.round((t.x1 - t.x0) / src)), HEIGHT: String(Math.round((t.z1 - t.z0) / src)), FORMAT: 'image/jpeg' });
    const answer = await fetch(`https://wms.geo.admin.ch/?${q}`).catch(() => null);
    if (answer?.ok && /^image\//.test(answer.headers.get('content-type') || '')) fs.writeFileSync(file, Buffer.from(await answer.arrayBuffer()));
    else if (k === 4) throw new Error(`${t.f}: ${answer?.status}`);
    else await new Promise((r) => setTimeout(r, k * 2000));
  }
  return file;
}
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
let bytes = 0, next = 0;
await Promise.all([0, 1, 2, 3].map(async () => {
  while (next < tiles.length) {
    const t = tiles[next++], out = await sharp(await picture(t)).resize(Math.round((t.x1 - t.x0) / t.res), Math.round((t.z1 - t.z0) / t.res), { fit: 'fill' }).webp({ quality: QUALITY, effort: 6 }).toBuffer();
    fs.writeFileSync(path.join(OUT, t.f), out);
    bytes += out.length;
  }
}));
fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify({ source: 'swisstopo SWISSIMAGE (WMS ch.swisstopo.swissimage)', fetched: new Date().toISOString().slice(0, 10), tiles }));
console.log(`[around] ${tiles.length} tiles (${tiles.filter((t) => t.res === NEAR).length} at ${NEAR} m), ${(bytes / 1e6).toFixed(1)} MB in ${path.relative(process.cwd(), OUT)}, ${(tiles.reduce((n, t) => n + (t.x1 - t.x0) * (t.z1 - t.z0) / t.res / t.res, 0) / 1e6).toFixed(1)} Mpx`);
