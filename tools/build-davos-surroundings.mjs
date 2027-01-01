// tools/build-davos-surroundings.mjs — writes data/davos-surroundings.bin: the relief around the mapped city, from
// swisstopo swissALTIRegio (10 m, one cloud-optimised GeoTIFF for Switzerland and its borders, read from the
// overview matching each ring with HTTP range requests). Two square rings, whose grids line up with each other and with the
// mapped fields' edges (js/davos-frame.js FIELDS, 512 m; js/surroundings.js stitches them):
//   mid: 30.7 km at 64 m, 3 km and more round the mapped area (the Weissfluh, the Ducan, the Pischa, the Flüela peaks)
//   far: 170 km at 256 m (the Silvretta, the Albula Alps, the Bernina, the Rätikon on the horizon)
// File layout (little endian), per ring: 'ZTR1' header and int16 heights as in data/davos-terrain.bin (scale 0.2 m),
// the mid ring first.
// usage: node tools/build-davos-surroundings.mjs [out.bin]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fromUrl } from 'geotiff';
import { FRAME, FIELD, WORLD_BOUNDS } from '../js/davos-frame.js';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.argv[2] || path.join(DIR, '..', 'data', 'davos-surroundings.bin');
const COG = 'https://data.geo.admin.ch/ch.swisstopo.swissaltiregio/swissaltiregio/swissaltiregio_2056_5728.tif';
// (six fields beyond the map on the north and the west; the far ring's nodes lie on the mid ring's edge)
const MID = { name: 'mid', minX: WORLD_BOUNDS[0] - 6 * FIELD, minZ: WORLD_BOUNDS[1] - 6 * FIELD, size: 60 * FIELD, cell: 64 };
const RINGS = [MID, { name: 'far', minX: MID.minX - 272 * 256, minZ: MID.minZ - 272 * 256, size: MID.size + 544 * 256, cell: 256 }];
const SCALE = 0.2;
const log = (...a) => console.log('[davos-surroundings]', ...a);

const tiff = await fromUrl(COG);
const images = [];
for (let i = 0; i < await tiff.getImageCount(); i++) images.push(await tiff.getImage(i));
const [x0, , x1, y1] = images[0].getBoundingBox();
const nodata = images[0].getGDALNoData();
const buffers = [];
for (const { name, minX, minZ, size, cell } of RINGS) {
  const n = Math.round(size / cell) + 1, W = FRAME.E0 + minX, N = FRAME.N0 - minZ;
  // The coarsest overview still at least as fine as the ring, read over the ring's extent (plus a margin)
  const image = images.filter((im) => (x1 - x0) / im.getWidth() <= cell).at(-1);
  const res = (x1 - x0) / image.getWidth();
  const E0 = W - 2 * cell, N1 = N + 2 * cell, E1 = W + size + 2 * cell, N0 = N - size - 2 * cell;
  const win = [Math.max(0, Math.floor((E0 - x0) / res)), Math.max(0, Math.floor((y1 - N1) / res)),
    Math.min(image.getWidth(), Math.ceil((E1 - x0) / res)), Math.min(image.getHeight(), Math.ceil((y1 - N0) / res))];
  const [raster] = await image.readRasters({ window: win });
  const w = win[2] - win[0], h = win[3] - win[1];
  const sample = (E, N) => {
    // bilinear between pixel centres
    const u = (E - x0) / res - win[0] - 0.5, v = (y1 - N) / res - win[1] - 0.5;
    const i = Math.max(0, Math.min(w - 2, Math.floor(u))), j = Math.max(0, Math.min(h - 2, Math.floor(v)));
    const fu = Math.min(1, Math.max(0, u - i)), fv = Math.min(1, Math.max(0, v - j));
    const at = (a, b) => { const z = raster[b * w + a]; return z === nodata || z < -100 || z > 9000 ? NaN : z; };
    const z = (at(i, j) * (1 - fu) + at(i + 1, j) * fu) * (1 - fv) + (at(i, j + 1) * (1 - fu) + at(i + 1, j + 1) * fu) * fv;
    return Number.isFinite(z) ? z : FRAME.H0; // beyond the survey (far corners abroad): lake level, under the haze
  };
  const heights = new Int16Array(n * n);
  let lo = Infinity, hi = -Infinity;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    // Rows run from north to south, like the terrain grid
    const H = sample(W + i * cell, N - j * cell);
    lo = Math.min(lo, H); hi = Math.max(hi, H);
    heights[j * n + i] = Math.round((H - FRAME.H0) / SCALE);
  }
  const header = Buffer.alloc(24);
  header.write('ZTR1', 0, 'ascii');
  header.writeUInt16LE(n, 4); header.writeUInt16LE(n, 6);
  header.writeFloatLE(cell, 8);
  header.writeFloatLE(minX, 12); header.writeFloatLE(minZ, 16);
  header.writeFloatLE(SCALE, 20);
  buffers.push(header, Buffer.from(heights.buffer));
  log(`${name}: ${n}x${n} @ ${cell} m from the ${res} m overview, heights ${lo.toFixed(0)}..${hi.toFixed(0)} m a.s.l.`);
}
fs.writeFileSync(OUT, Buffer.concat(buffers));
log(`wrote ${OUT} (${(fs.statSync(OUT).size / 1048576).toFixed(2)} MB)`);
