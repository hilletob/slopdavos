// tools/fetch-swissimage-around.mjs — writes data/swissimage-around/: the aerial picture of the land round the mapped area, one
// image per tile of the relief's inner ring (js/surroundings.js, js/terrain-around.js ringCuts), 5 m a pixel, and index.json
// ({ tiles: [{ f, i0, j0, x0, z0, x1, z1, res }] }, as data/swissimage/index.json).
// Source: swisstopo SWISSIMAGE (open government data), its 2 m tiles of a square kilometre each (data.geo.admin.ch, ~47 MB in
// all), cached in tools/data/cache/swissimage-around/ and fetched only where they are missing.
// usage: node tools/fetch-swissimage-around.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { worldToLv95 } from '../js/davos-frame.js';
import { parseTerrain } from '../js/terrain-grid.js';
import { ringHole, ringCuts } from '../js/terrain-around.js';

const DIR = path.dirname(fileURLToPath(import.meta.url)), DATA = path.join(DIR, '..', 'data'), OUT = path.join(DATA, 'swissimage-around'), CACHE = path.join(DIR, 'data', 'cache', 'swissimage-around');
const STAC = 'https://data.geo.admin.ch/api/stac/v0.9/collections/ch.swisstopo.swissimage-dop10/items?bbox=9.65,46.66,10.00,46.91&limit=100';
const RES = 5, SRC = 2, KM = 1000 / SRC, MARGIN = 40, QUALITY = 68;
fs.mkdirSync(CACHE, { recursive: true });
const bin = (f) => { const b = fs.readFileSync(path.join(DATA, f)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const T = parseTerrain(bin('davos-terrain.bin')), v = new DataView(bin('davos-surroundings.bin'));
const ring = { cols: v.getUint16(4, true), rows: v.getUint16(6, true), cell: v.getFloat32(8, true), minX: v.getFloat32(12, true), minZ: v.getFloat32(16, true) };
const { i0: a, i1: b, j0: c, j1: d } = ringHole(ring, T), { xs, zs } = ringCuts(ring, T);

const cached = new Map(fs.readdirSync(CACHE).filter((f) => f.endsWith('.tif')).map((f) => [f.slice(0, -4), path.join(CACHE, f)]));
const origin = worldToLv95(0, 0); // (x = E - origin.E, z = origin.N - N)
const kmOf = (x, z) => `${Math.floor((origin.E + x) / 1000)}-${Math.floor((origin.N - z) / 1000)}`;
const tiles = [], need = new Set();
for (let tj = 0; tj + 1 < zs.length; tj++) for (let ti = 0; ti + 1 < xs.length; ti++) {
  if (xs[ti] >= a && xs[ti + 1] <= b && zs[tj] >= c && zs[tj + 1] <= d) continue;
  const t = { i0: xs[ti], j0: zs[tj], x0: ring.minX + xs[ti] * ring.cell, z0: ring.minZ + zs[tj] * ring.cell, x1: ring.minX + xs[ti + 1] * ring.cell, z1: ring.minZ + zs[tj + 1] * ring.cell };
  tiles.push(t);
  for (let x = t.x0 + 1; x < t.x1 + 1000; x += 1000) for (let z = t.z0 + 1; z < t.z1 + 1000; z += 1000) need.add(kmOf(Math.min(x, t.x1 - 1), Math.min(z, t.z1 - 1)));
}
const missing = [...need].filter((k) => !cached.has(k)), none = [];
if (missing.length) {
  const best = new Map();
  for (let url = STAC; url;) {
    const page = await (await fetch(url)).json();
    for (const f of page.features) {
      const [, year, k] = f.id.match(/_(\d{4})_(\d+-\d+)$/) || [], asset = Object.values(f.assets).find((s) => s['eo:gsd'] === SRC);
      if (k && asset && !(best.get(k)?.year >= year)) best.set(k, { year, href: asset.href });
    }
    url = page.links.find((l) => l.rel === 'next')?.href;
  }
  let next = 0;
  await Promise.all(Array.from({ length: 8 }, async () => {
    while (next < missing.length) {
      const k = missing[next++], from = best.get(k), res = from && await fetch(from.href);
      if (!res?.ok) { none.push(k); continue; }
      fs.writeFileSync(path.join(CACHE, `${k}.tif`), Buffer.from(await res.arrayBuffer()));
      cached.set(k, path.join(CACHE, `${k}.tif`));
    }
  }));
}
console.log(`[around] ${tiles.length} tiles from ${need.size} square kilometres (${missing.length - none.length} fetched${none.length ? `, ${none.length} without a picture: the southern edge's last 400 m, plain` : ''})`);

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
let bytes = 0;
await Promise.all([0, 1, 2, 3].map(async (n) => {
  for (const t of tiles.filter((_, i) => i % 4 === n)) {
    // (MARGIN m over its edges, so that two neighbours are filtered alike there; not towards the map where no picture was fetched)
    const have = (x, z) => cached.has(kmOf(x, z)), X = [t.x0 + 1, (t.x0 + t.x1) / 2, t.x1 - 1], Z = [t.z0 + 1, (t.z0 + t.z1) / 2, t.z1 - 1];
    const m = { x0: t.x0 - (Z.every((z) => have(t.x0 - 1, z)) ? MARGIN : 0), x1: t.x1 + (Z.every((z) => have(t.x1 + 1, z)) ? MARGIN : 0), z0: t.z0 - (X.every((x) => have(x, t.z0 - 1)) ? MARGIN : 0), z1: t.z1 + (X.every((x) => have(x, t.z1 + 1)) ? MARGIN : 0) };
    const W = (m.x1 - m.x0) / SRC, H = (m.z1 - m.z0) / SRC, layers = [];
    for (let E = Math.floor((origin.E + m.x0) / 1000); E * 1000 < origin.E + m.x1; E++) for (let N = Math.floor((origin.N - m.z1) / 1000); N * 1000 < origin.N - m.z0; N++) {
      const file = cached.get(`${E}-${N}`);
      if (!file) continue;
      // (the part of the square kilometre within the tile)
      const left = (E * 1000 - origin.E - m.x0) / SRC, top = (origin.N - (N + 1) * 1000 - m.z0) / SRC, l = Math.max(0, -left), u = Math.max(0, -top), w = Math.min(KM - l, W - Math.max(0, left)), h = Math.min(KM - u, H - Math.max(0, top));
      if (w > 0 && h > 0) layers.push({ input: await sharp(file).extract({ left: l, top: u, width: w, height: h }).removeAlpha().png().toBuffer(), left: Math.max(0, left), top: Math.max(0, top) });
    }
    const whole = await sharp({ create: { width: W, height: H, channels: 3, background: { r: 86, g: 100, b: 62 } } }).composite(layers).png({ compressionLevel: 1 }).toBuffer();
    const file = await sharp(whole).resize(Math.round(W * SRC / RES), Math.round(H * SRC / RES), { fit: 'fill' }).webp({ quality: QUALITY, effort: 6 }).toBuffer();
    Object.assign(t, m, { f: `${t.i0}-${t.j0}.webp`, res: RES });
    fs.writeFileSync(path.join(OUT, t.f), file);
    bytes += file.length;
  }
}));
fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify({ source: 'swisstopo SWISSIMAGE (2 m tiles, data.geo.admin.ch)', fetched: new Date().toISOString().slice(0, 10), tiles }));
console.log(`[around] ${(bytes / 1e6).toFixed(1)} MB in ${path.relative(process.cwd(), OUT)}, ${(tiles.reduce((n, t) => n + (t.x1 - t.x0) * (t.z1 - t.z0) / RES / RES, 0) / 1e6).toFixed(1)} Mpx`);
