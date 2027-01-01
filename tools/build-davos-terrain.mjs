// tools/build-davos-terrain.mjs — writes data/davos-terrain.bin from swisstopo swissALTI3D (2 m cloud-optimised GeoTIFFs)
// The digital terrain model (bare earth: no buildings, no bridges) is resampled onto the world frame's terrain grid
// (js/davos-frame.js: FRAME.terrainCell metres) and stored as heights above FRAME.H0 in decimetres (int16: ±3.2 km around the lake, enough for the Alps).
//
// The bare-earth model keeps the open cuts that lead underground (the Bahnhofquai underpass, the ramps to the HB's
// underground stations and car parks, ShopVille's stairs): narrow trenches between retaining walls that a 4 m grid
// turns into lumps under the streets drawn over them. The engine has no underground, so these pits are filled from the
// ground around them (OSM ways in tunnels or below ground, tools/data/cache/osm_davos.json).
//
// File layout (little endian): 'ZTR1', uint16 cols, uint16 rows, float32 cell (m), float32 minX, float32 minZ,
// float32 scale (m per unit), then int16 heights row-major, row j at z = minZ + j * cell, column i at x = minX + i * cell.
// usage: node tools/build-davos-terrain.mjs [out.bin]
import { fillStreetHoles } from './street-holes.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { fromArrayBuffer } from 'geotiff';
import { FRAME, WORLD_BOUNDS, worldToLv95, lonLatToWorld, inMap } from '../js/davos-frame.js';
import { parseTerrain, gridHeight } from '../js/terrain-grid.js';
import { readTerrain, terrainBytes, keepFields } from './terrain-file.mjs';
import { polygons, bbox as ringBox } from './osm-geometry.mjs';
import { lv95ToWgs84 } from '../js/swiss-projection.js';
import { buildLine, routePoint } from '../js/rhb-route.js';
import { findUnderpasses, approachFrom, findRailOverpasses, overpassFrame, RAIL_OVERPASS } from './underpass.mjs';
import { STREET_KINDS, isBedded, isForestRoad, streetWidth } from './road-widths.mjs';
import { detectStreetWalls, segIndex, WALLS } from './street-walls.mjs';
import { SKI_PISTES } from '../js/ski-pistes-data.js';
import { schlittelCourse } from '../js/missions-data-fondue.js';
import { flowCourse } from '../js/missions-data-bike.js';
import { hornLine } from '../js/missions-data-rinerhorn.js';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.argv[2] || path.join(DIR, '..', 'data', 'davos-terrain.bin');
const CACHE = path.join(DIR, 'data', 'cache', 'swissalti3d');
const STAC = 'https://data.geo.admin.ch/api/stac/v1/collections/ch.swisstopo.swissalti3d/items';
const log = (...a) => console.log('[davos-terrain]', ...a);
fs.mkdirSync(CACHE, { recursive: true });
fs.mkdirSync(path.dirname(OUT), { recursive: true });

// --- 1 km tiles covering the frame (latest acquisition of each), 2 m resolution ----------------------------------------
const [minE, minN, maxE, maxN] = FRAME.lv95;
// Bilinear sampling at an exact kilometre boundary needs the previous tile's last pixel.
const corners = [[minE - 2, minN - 2], [maxE + 2, minN - 2], [minE - 2, maxN + 2], [maxE + 2, maxN + 2]].map(([e, n]) => lv95ToWgs84(e, n));
const bbox = [
  Math.min(...corners.map((c) => c.lon)), Math.min(...corners.map((c) => c.lat)),
  Math.max(...corners.map((c) => c.lon)), Math.max(...corners.map((c) => c.lat))
].join(',');
const latest = new Map();
// (TERRAIN_OFFLINE=1: the newest of each tile that is in the cache already, nothing asked or fetched)
if (process.env.TERRAIN_OFFLINE) for (const name of fs.readdirSync(CACHE)) {
  const m = /_(\d{4})_(\d{4})-(\d{4})_2_2056_5728\.tif$/.exec(name), key = m && `${m[2]}-${m[3]}`;
  if (!m || +m[2] * 1000 + 1000 < minE || +m[2] * 1000 > maxE || +m[3] * 1000 + 1000 < minN || +m[3] * 1000 > maxN) continue;
  if (!latest.has(key) || latest.get(key).year < +m[1]) latest.set(key, { year: +m[1], e: +m[2], n: +m[3], href: `https://cached/${name}` });
}
for (let url = process.env.TERRAIN_OFFLINE ? null : `${STAC}?bbox=${bbox}&limit=100`; url;) {
  const page = await (await fetch(url)).json();
  for (const f of page.features) {
    const m = /_(\d{4})_(\d{4})-(\d{4})$/.exec(f.id);
    if (!m) continue;
    const [, year, e, n] = m;
    if (+e * 1000 + 1000 < minE || +e * 1000 > maxE || +n * 1000 + 1000 < minN || +n * 1000 > maxN) continue;
    const asset = Object.entries(f.assets).find(([k]) => /_2_2056_5728\.tif$/.test(k));
    const key = `${e}-${n}`;
    if (asset && (!latest.has(key) || latest.get(key).year < +year)) latest.set(key, { year: +year, e: +e, n: +n, href: asset[1].href });
  }
  url = page.links?.find((l) => l.rel === 'next')?.href;
}
log(`${latest.size} tiles:`, [...latest].map(([k, t]) => `${k}@${t.year}`).join(' '));

// --- Decode every tile into one 2 m mosaic (pixel centres at odd metres) -----------------------------------------------
const tiles = new Map();
for (const [key, t] of latest) {
  const file = path.join(CACHE, path.basename(new URL(t.href).pathname));
  if (!fs.existsSync(file)) {
    const res = await fetch(t.href);
    if (!res.ok) throw new Error(`${t.href}: ${res.status}`);
    fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  }
  const buf = fs.readFileSync(file);
  const tiff = await fromArrayBuffer(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  const image = await tiff.getImage();
  const [x0, y0, x1, y1] = image.getBoundingBox();
  const [raster] = await image.readRasters();
  tiles.set(key, { x0, y0, x1, y1, w: image.getWidth(), h: image.getHeight(), raster, nodata: image.getGDALNoData() });
}
function sample2m(e, n) {
  const t = tiles.get(`${Math.floor(e / 1000)}-${Math.floor(n / 1000)}`);
  if (!t) return NaN;
  const res = (t.x1 - t.x0) / t.w;
  const i = Math.min(t.w - 1, Math.max(0, Math.floor((e - t.x0) / res)));
  const j = Math.min(t.h - 1, Math.max(0, Math.floor((t.y1 - n) / res)));
  const v = t.raster[j * t.w + i];
  return v === t.nodata || v < -1000 ? NaN : v;
}
// Bilinear between the four nearest 2 m pixel centres
function modelAt(e, n) {
  const fe = e - 1, fn = n - 1;
  const e0 = Math.floor(fe / 2) * 2 + 1, n0 = Math.floor(fn / 2) * 2 + 1;
  const te = (e - e0) / 2, tn = (n - n0) / 2;
  const h00 = sample2m(e0, n0), h10 = sample2m(e0 + 2, n0), h01 = sample2m(e0, n0 + 2), h11 = sample2m(e0 + 2, n0 + 2);
  return (h00 * (1 - te) + h10 * te) * (1 - tn) + (h01 * (1 - te) + h11 * te) * tn;
}

// (past the tiles, off the mapped fields of js/davos-frame.js: the relief round the map, tools/build-davos-surroundings.mjs, which
// is run first; it only carries the ways that leave the map on)
const AROUND = (() => { const b = fs.readFileSync(path.join(DIR, '..', 'data', 'davos-surroundings.bin')), n = 24 + b.readUInt16LE(4) * b.readUInt16LE(6) * 2; return parseTerrain(b.buffer.slice(b.byteOffset, b.byteOffset + n)); })();
function heightAt(e, n) {
  const h = modelAt(e, n);
  return Number.isFinite(h) ? h : FRAME.H0 + gridHeight(AROUND, e - FRAME.E0, FRAME.N0 - n);
}

// --- Resample onto the world grid ----------------------------------------------------------------------------------------
const cell = FRAME.terrainCell, scale = 0.1;
const [minX, minZ, maxX, maxZ] = WORLD_BOUNDS;
const cols = Math.round((maxX - minX) / cell) + 1, rows = Math.round((maxZ - minZ) / cell) + 1;
const H = new Float64Array(cols * rows);
let lo = Infinity, hi = -Infinity, missing = 0;
for (let j = 0; j < rows; j++) {
  for (let i = 0; i < cols; i++) {
    const { E, N } = worldToLv95(minX + i * cell, minZ + j * cell);
    const h = heightAt(E, N);
    if (inMap(minX + i * cell, minZ + j * cell) && !Number.isFinite(modelAt(E, N))) missing++;
    lo = Math.min(lo, h); hi = Math.max(hi, h);
    H[j * cols + i] = h;
  }
}
// (TERRAIN_STAGES=dir: the grid after each step as a terrain file, for tools/check-road-smoothness.mjs to tell which
// step made a bump)
// `fine` (the fine level at the houses' feet, below): appended after the heights as js/terrain-grid.js parseTerrain
// reads it — 'FIN1', the cells' subdivision R (uint16), their count (uint32), the cells' indices (uint32, ascending),
// then per cell its (R + 1)² vertices' residuals over the 8 m surface (int16, centimetres, rows of z)
const writeGrid = (file, src, fine = null) => {
  const heights = new Int16Array(cols * rows);
  for (let k = 0; k < heights.length; k++) heights[k] = Math.round((src[k] - FRAME.H0) / scale);
  const header = Buffer.alloc(24);
  header.write('ZTR1', 0, 'ascii');
  header.writeUInt16LE(cols, 4); header.writeUInt16LE(rows, 6);
  header.writeFloatLE(cell, 8); header.writeFloatLE(minX, 12); header.writeFloatLE(minZ, 16); header.writeFloatLE(scale, 20);
  const parts = [header, Buffer.from(heights.buffer)];
  if (fine) {
    const head = Buffer.alloc(10);
    head.write('FIN1', 0, 'ascii'); head.writeUInt16LE(fine.R, 4); head.writeUInt32LE(fine.cells.length, 6);
    parts.push(head, Buffer.from(Uint32Array.from(fine.cells).buffer), Buffer.from(fine.residuals.buffer));
    // (then the cuts, js/terrain-grid.js parseTerrain: 'CUT2', their count (uint32), per cut its cell (uint32), its
    // chords' count (uint8), per chord a → b (float32 ax, az, bx, bz), its wall (uint16) and its place along it (uint16,
    // 0x4000 set where the wall's top lies to the left of a→b), the walls' looks (uint8, two bits a chord), then per
    // region the residuals as the fine level's)
    if (fine.cuts?.length) {
      const V2 = (fine.R + 1) ** 2, bufs = [Buffer.alloc(8)];
      bufs[0].write('CUT2', 0, 'ascii'); bufs[0].writeUInt32LE(fine.cuts.length, 4);
      for (const c of fine.cuts) {
        const m = c.chords.length, b = Buffer.alloc(5 + m * 20 + 1 + (V2 << m) * 2);
        b.writeUInt32LE(c.k, 0); b.writeUInt8(m, 4);
        let kinds = 0;
        c.chords.forEach((ch, i) => {
          const o = 5 + i * 20;
          b.writeFloatLE(ch.ax, o); b.writeFloatLE(ch.az, o + 4); b.writeFloatLE(ch.bx, o + 8); b.writeFloatLE(ch.bz, o + 12);
          b.writeUInt16LE(ch.wall, o + 16); b.writeUInt16LE(ch.seq | (ch.left ? 0x4000 : 0), o + 18);
          kinds |= ch.kind << (i * 2);
        });
        b.writeUInt8(kinds, 5 + m * 20);
        for (let v = 0; v < c.blocks.length; v++) b.writeInt16LE(c.blocks[v], 6 + m * 20 + v * 2);
        bufs.push(b);
      }
      parts.push(...bufs);
    }
  }
  fs.writeFileSync(file, Buffer.concat(parts));
};
const stage = (name) => { if (process.env.TERRAIN_STAGES) writeGrid(path.join(process.env.TERRAIN_STAGES, `${name}.bin`), H); };
stage('0-model');
// (the model at the nodes, for the fine level at the houses' feet: what the 8 m sampling leaves out of it)
const MODEL = Float32Array.from(H);

// --- Fill the open cuts to the underground ----------------------------------------------------------------------------------
// Candidates: nodes within a few metres of a way in a tunnel or below ground, outside the rivers and the lake (the
// S-Bahn runs under the Sihl and the Limmat). A candidate is a pit when it lies 0.8 m or more under the median of the
// ground 12-24 m around it (so the hills over real tunnels stay); pits are filled by harmonic interpolation from the
// ground around them.
const osm = JSON.parse(fs.readFileSync(path.join(DIR, 'data', 'cache', 'osm_davos.json'), 'utf8'));
const water = [];
for (const e of osm.elements) {
  const t = e.tags || {};
  if (e.type === 'node' || !(t.natural === 'water' || /^(riverbank|dock)$/.test(t.waterway || ''))) continue;
  for (const p of polygons(e)) water.push({ ...p, box: ringBox(p.ring) });
}
const pip = (ring, x, z) => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    if ((ring[i][1] > z) !== (ring[j][1] > z) && x < ((ring[j][0] - ring[i][0]) * (z - ring[i][1])) / (ring[j][1] - ring[i][1]) + ring[i][0]) inside = !inside;
  }
  return inside;
};
const inWater = (x, z) => water.some((w) => x >= w.box.x0 && x <= w.box.x1 && z >= w.box.z0 && z <= w.box.z1 &&
  pip(w.ring, x, z) && !w.holes.some((h) => pip(h, x, z)));
const candidate = new Uint8Array(cols * rows);
for (const e of osm.elements) {
  const t = e.tags || {};
  if (e.type !== 'way' || !e.geometry || !(t.highway || t.railway)) continue;
  const below = (t.tunnel && t.tunnel !== 'no') || t.covered === 'yes' || t.location === 'underground' || parseFloat(t.layer) < 0;
  if (!below || (t.bridge && t.bridge !== 'no')) continue;
  const half = (parseFloat(t.width) || (t.railway ? 6 : t.highway === 'steps' || t.highway === 'footway' ? 3 : 8)) / 2 + 3;
  const pts = e.geometry.map((p) => lonLatToWorld(p.lon, p.lat));
  for (let k = 1; k < pts.length; k++) {
    const a = pts[k - 1], b = pts[k], dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz || 1e-9;
    const i0 = Math.max(0, Math.ceil((Math.min(a.x, b.x) - half - minX) / cell)), i1 = Math.min(cols - 1, Math.floor((Math.max(a.x, b.x) + half - minX) / cell));
    const j0 = Math.max(0, Math.ceil((Math.min(a.z, b.z) - half - minZ) / cell)), j1 = Math.min(rows - 1, Math.floor((Math.max(a.z, b.z) + half - minZ) / cell));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = minX + i * cell, z = minZ + j * cell, f = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / L2));
      if (!candidate[j * cols + i] && Math.hypot(a.x + f * dx - x, a.z + f * dz - z) <= half && !inWater(x, z)) candidate[j * cols + i] = 1;
    }
  }
}
const pit = new Uint8Array(cols * rows);
let pits = 0;
for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
  const k = j * cols + i;
  if (!candidate[k]) continue;
  const ring = [];
  for (let dj = -6; dj <= 6; dj++) for (let di = -6; di <= 6; di++) {
    const r = Math.hypot(di, dj) * cell, ii = i + di, jj = j + dj;
    if (r >= 12 && r <= 24 && ii >= 0 && jj >= 0 && ii < cols && jj < rows && !candidate[jj * cols + ii]) ring.push(H[jj * cols + ii]);
  }
  if (ring.length < 8) continue;
  ring.sort((p, q) => p - q);
  if (H[k] < ring[ring.length >> 1] - 0.8) { pit[k] = 1; pits++; }
}
// Grow the pits by a node so that their slopes go too, then fill them
const fill = Uint8Array.from(pit);
for (let j = 1; j < rows - 1; j++) for (let i = 1; i < cols - 1; i++) {
  const k = j * cols + i;
  if (!pit[k] && candidate[k] && (pit[k - 1] || pit[k + 1] || pit[k - cols] || pit[k + cols])) fill[k] = 1;
}
const filled = [];
for (let k = 0; k < fill.length; k++) if (fill[k]) filled.push(k);
for (let iter = 0; iter < 400; iter++) {
  for (const k of filled) {
    const i = k % cols, j = (k - i) / cols;
    let sum = 0, n = 0;
    for (const nk of [i > 0 ? k - 1 : -1, i < cols - 1 ? k + 1 : -1, j > 0 ? k - cols : -1, j < rows - 1 ? k + cols : -1]) if (nk >= 0) { sum += H[nk]; n++; }
    H[k] = Math.max(H[k], sum / n);
  }
}
log(`filled ${filled.length} nodes of open cuts to the underground (${pits} pits)`);
stage('1-cuts');

// --- A smooth bed for the rivers ------------------------------------------------------------------------------------------
// The Landwasser and the Flüelabach (OSM waterway=river, drawn by js/streams.js on the ground) lie in a channel that the
// 2 m model and the 8 m grid break into steps and bumps. Along each river way, in its direction of flow, the bed takes
// the lowest ground across the channel every 4 m, never rising downstream, Gaussian-smoothed over ~±40 m and made
// monotonic again; the ground is lowered to it (never raised) across the channel and eased up the banks. Done before
// the railway bed, which keeps the last word where the line runs along the bank.
// (per node in a river's channel — within its half width, or half a cell, of the centre line — the bed's height there,
// else NaN: the railway's and the streets' beds below leave these nodes where the river put them, and at the end of the
// build no node in a channel lies over its river's bed, except under the tracks)
const riverBed = new Float64Array(cols * rows).fill(NaN);
// (and on the banks too, eased up them: the height the river left a node at, which the ballast and the streets'
// embankments do not fill over; only the track itself and a carriageway do)
const riverBank = new Float64Array(cols * rows).fill(NaN);
// (for the fine level: the rivers' beds along their centre lines, per 8 m cell of a segment's middle:
// [ax, az, bx, bz, bed at a, bed at b, half width])
const RIVER_SEGS = new Map();
{
  const STEP = 4, SIGMA = 40, BANK = 7, MAX_CUT = 2.5;
  const isOn = (v) => !!v && v !== 'no';
  const widthOf = (t) => parseFloat(t.width) || (t.name === 'Landwasser' ? 10 : 6);
  const groundAt = (x, z) => { const { E, N } = worldToLv95(x, z); return heightAt(E, N); };
  const corridor = new Float64Array(cols * rows).fill(Infinity), target = new Float64Array(cols * rows), halfAt = new Float64Array(cols * rows);
  let rivers = 0, carved = 0;
  for (const e of osm.elements) {
    const t = e.tags || {};
    if (e.type !== 'way' || !e.geometry || t.waterway !== 'river' || isOn(t.tunnel)) continue;
    const half = widthOf(t) / 2;
    const pts = e.geometry.map((p) => lonLatToWorld(p.lon, p.lat)), S = [];
    for (let k = 1; k < pts.length; k++) {
      const a = pts[k - 1], b = pts[k], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / STEP));
      for (let m = k === 1 ? 0 : 1; m <= n; m++) S.push({ x: a.x + ((b.x - a.x) * m) / n, z: a.z + ((b.z - a.z) * m) / n });
    }
    // Only the part over the map (some river ways run on far beyond it)
    for (let k = S.length - 1; k >= 0; k--) if (S[k].x < minX || S[k].x > maxX || S[k].z < minZ || S[k].z > maxZ) S.splice(k, 1);
    if (S.length < 3) continue;
    // The lowest ground across the channel at each sample
    for (let k = 0; k < S.length; k++) {
      const a = S[Math.max(0, k - 1)], b = S[Math.min(S.length - 1, k + 1)], L = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const nx = -(b.z - a.z) / L, nz = (b.x - a.x) / L;
      let lo = Infinity;
      for (let o = -half; o <= half; o += 1) { const h = groundAt(S[k].x + nx * o, S[k].z + nz * o); if (Number.isFinite(h)) lo = Math.min(lo, h); }
      S[k].h = lo;
    }
    if (!S.every((p) => Number.isFinite(p.h))) continue;
    // Downstream: the way's own direction when its end lies lower (OSM draws rivers with the flow, but not always)
    const ends = (k0, k1) => { let a = 0; for (let k = k0; k < k1; k++) a += S[k].h; return a / (k1 - k0); };
    const span = Math.min(10, S.length >> 1);
    if (ends(0, span) < ends(S.length - span, S.length)) S.reverse();
    const monotone = (arr) => { for (let k = 1; k < arr.length; k++) arr[k] = Math.min(arr[k], arr[k - 1]); return arr; };
    const raw = monotone(S.map((p) => p.h));
    const smooth = raw.map((_, k) => {
      let sum = 0, wsum = 0;
      for (let m = Math.max(0, k - (3 * SIGMA) / STEP | 0); m < Math.min(raw.length, k + (3 * SIGMA) / STEP + 1); m++) {
        const d = (m - k) * STEP, w = Math.exp(-(d * d) / (2 * SIGMA * SIGMA));
        sum += raw[m] * w; wsum += w;
      }
      return Math.min(raw[k] + 0.05, sum / wsum); // (never above the channel's lowest ground, so only cutting)
    });
    // Monotonic again, but never more than MAX_CUT under the channel's lowest ground (a rock step stays a cascade)
    const prof = monotone(smooth).map((h, k) => Math.max(h, S[k].h - MAX_CUT));
    const reach = half + BANK;
    for (let k = 1; k < S.length; k++) {
      const c = Math.floor(((S[k - 1].z + S[k].z) / 2 - minZ) / cell) * cols + Math.floor(((S[k - 1].x + S[k].x) / 2 - minX) / cell);
      if (!RIVER_SEGS.has(c)) RIVER_SEGS.set(c, []);
      RIVER_SEGS.get(c).push([S[k - 1].x, S[k - 1].z, S[k].x, S[k].z, prof[k - 1], prof[k], half]);
    }
    for (let k = 1; k < S.length; k++) {
      const a = S[k - 1], b = S[k], dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz || 1e-9;
      const i0 = Math.max(0, Math.ceil((Math.min(a.x, b.x) - reach - minX) / cell)), i1 = Math.min(cols - 1, Math.floor((Math.max(a.x, b.x) + reach - minX) / cell));
      const j0 = Math.max(0, Math.ceil((Math.min(a.z, b.z) - reach - minZ) / cell)), j1 = Math.min(rows - 1, Math.floor((Math.max(a.z, b.z) + reach - minZ) / cell));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = minX + i * cell, z = minZ + j * cell, f = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / L2));
        const d = Math.hypot(a.x + f * dx - x, a.z + f * dz - z), q = j * cols + i;
        if (d < corridor[q]) { corridor[q] = d; target[q] = prof[k - 1] + (prof[k] - prof[k - 1]) * f; halfAt[q] = half; }
      }
    }
    rivers++;
  }
  for (let q = 0; q < H.length; q++) {
    const d = corridor[q], half = halfAt[q];
    if (!(d < half + BANK)) continue;
    // Full depth across the channel (a node within ~half a cell of it), then up the bank
    const u = Math.max(0, Math.min(1, (d - Math.max(half, cell * 0.7)) / BANK)), w = 1 - u * u * (3 - 2 * u);
    // (and no node more than MAX_CUT below its own ground: the channel's lowest 2 m sample may lie well under a node
    // of the 8 m grid that sits on the bank)
    const lowered = Math.max(H[q] + (target[q] - H[q]) * w, H[q] - MAX_CUT);
    if (lowered < H[q]) { H[q] = lowered; carved++; }
    if (u === 0) riverBed[q] = H[q];
    riverBank[q] = H[q];
  }
  log(`river beds: ${rivers} river ways smoothed (Landwasser, Flüelabach), ${carved} grid nodes lowered`);
}
stage('2-rivers');

// --- A smooth bed for the railway ----------------------------------------------------------------------------------------
// Rails climb in even gradients, but the 8 m grid gives the RhB's tracks the bumps of the ground beside them. The line
// through the valley (js/rhb-route.js: the tracks joined end to end, Wolfgang to Frauenkirch) takes one long profile: the
// ground sampled every 4 m from the 2 m model, off the bridges and tunnels, Gaussian-averaged over ~±75 m. Every
// metre-gauge track off the bridges and tunnels then takes that profile where it runs beside the line (the station
// tracks), else its own smoothed profile; the ground is set to it within 8 m of the track (the grid nodes of the
// triangles under it) and eased back to the terrain over the next 8 m. The drawn track, the trains and the overhead
// line follow it (js/terrain.js). Laid before the streets: the grid nodes of the triangles under the track itself
// (±TRACK m) are held there, the streets lay their beds around them (a level crossing takes the rails' height, a street
// beside the line keeps its own beyond the ballast); the rest of the 8 m strip is the streets' where they want it. (A
// node under both a track's and a carriageway's triangles stays the track's: given to the nearer centre line, the
// streets gained a tenth of their rough metres and the tracks got five times as many.)
// (the streets under a rail bridge, tools/underpass.mjs: the track's bed leaves the street's stretch there alone, the
// street keeps its surveyed level under the deck — the deck's height along the bridge between its ends' surveyed ones)
const RAIL_OVERPASSES = (() => {
  const decks = JSON.parse(fs.readFileSync(path.join(DIR, 'data', 'cache', 'bridge_decks.json'), 'utf8')).decks || {};
  const deckAt = (e, x, z) => {
    const ha = decks[e.nodes?.[0]], hb = decks[e.nodes?.at(-1)];
    if (!Number.isFinite(ha) || !Number.isFinite(hb)) return NaN;
    const pts = e.geometry.map((p) => lonLatToWorld(p.lon, p.lat));
    let total = 0, at = 0, best = Infinity;
    for (let k = 1; k < pts.length; k++) {
      const a = pts[k - 1], b = pts[k], L = Math.hypot(b.x - a.x, b.z - a.z), f = Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z)) / (L * L || 1e-9)));
      const d = Math.hypot(a.x + (b.x - a.x) * f - x, a.z + (b.z - a.z) * f - z);
      if (d < best) { best = d; at = total + L * f; }
      total += L;
    }
    return ha + (hb - ha) * (total ? at / total : 0);
  };
  const groundAt = (x, z) => { const { E, N } = worldToLv95(x, z); return heightAt(E, N); };
  const list = findRailOverpasses(osm, { deckAt, groundAt, widthOf: (t) => streetWidth(t) });
  for (const o of list) log(`rail overpass: ${o.road.tags.name || o.road.id} under the track ${o.rail.id} at ${o.x.toFixed(1)}, ${o.z.toFixed(1)} (along ${o.ux.toFixed(2)}, ${o.uz.toFixed(2)}, sin ${o.sin.toFixed(2)}, half ${o.half.toFixed(1)}), deck ${o.deck.toFixed(1)} m, street ${groundAt(o.x, o.z).toFixed(1)} m a.s.l.`);
  return list;
})();
// (a grid node in the street's stretch under one: the carriageway and a cell beyond, ALONG m either side)
const underRailBridge = (x, z) => RAIL_OVERPASSES.some((o) => {
  const { s, v } = overpassFrame(o, x, z);
  return Math.abs(s) <= RAIL_OVERPASS.ALONG && Math.abs(v) <= o.half + 1.5 + 8;
});
// (the street there and the abutments' ground beside it: the track's bed beyond them, on the embankment, stays its own)
const underRailAbutments = (x, z) => RAIL_OVERPASSES.some((o) => {
  const { s, v } = overpassFrame(o, x, z);
  return Math.abs(s) <= RAIL_OVERPASS.ALONG && Math.abs(v) <= o.half + RAIL_OVERPASS.VERGE + RAIL_OVERPASS.DEPTH;
});
// (a point on the street itself there, its carriageway and a metre: not by the tracks that end at the bridge's heads)
const onStreetUnderRail = (x, z) => RAIL_OVERPASSES.some((o) => {
  const { s, v } = overpassFrame(o, x, z);
  return Math.abs(s) <= RAIL_OVERPASS.ALONG && Math.abs(v) <= o.half + 1;
});
// (how far a point on such a street is the bridge's: 1 within ALONG - RAIL_EASE m of it, then down to 0 at ALONG — the
// street eases from its laid profile to its surveyed level beneath the deck, no step where the stretch begins)
const RAIL_EASE = 10;
// (the ways meeting such a street at a junction on its held stretch, RAIL_OVERPASS.JOIN_ROADS only, and the ways going
// on from them within JOIN m: they ease down to its level along themselves, see tools/underpass.mjs)
const RAIL_JOINED = new Map(RAIL_OVERPASSES.map((o) => {
  const ids = new Set();
  if (!RAIL_OVERPASS.JOIN_ROADS.includes(o.road.id)) return [o, ids];
  const ways = osm.elements.filter((e) => e.type === 'way' && e.geometry && e.nodes && e.tags?.highway && e.id !== o.road.id);
  const near = (e) => e.geometry.some((p) => {
    const w = lonLatToWorld(p.lon, p.lat), { s, v } = overpassFrame(o, w.x, w.z);
    return Math.abs(s) <= RAIL_OVERPASS.ALONG + RAIL_OVERPASS.JOIN && Math.abs(v) <= o.half + 1 + RAIL_OVERPASS.JOIN;
  });
  const junctions = new Set(o.road.nodes.filter((n, i) => {
    const w = lonLatToWorld(o.road.geometry[i].lon, o.road.geometry[i].lat);
    return Math.abs(overpassFrame(o, w.x, w.z).s) <= RAIL_OVERPASS.ALONG - RAIL_EASE;
  }));
  // (then the same street going on past a node of its own)
  for (let pass = 0; pass < 3; pass++) {
    const joined = ways.filter((e) => ids.has(e.id)), names = new Set(joined.map((e) => e.tags.name).filter(Boolean));
    const nodes = pass ? new Set(joined.flatMap((e) => e.nodes)) : junctions;
    for (const e of ways) if (!ids.has(e.id) && (!pass || names.has(e.tags.name)) && e.nodes.some((n) => nodes.has(n)) && near(e)) ids.add(e.id);
  }
  log(`rail overpass: ${o.road.tags.name || o.road.id} met by ${[...ids].join(', ') || 'none'}, eased down to it over ${RAIL_OVERPASS.JOIN} m`);
  return [o, ids];
}));
// (`id`: the way the point lies on; a joining way's weight falls off with the distance from the street's line)
const underRailWeight = (x, z, id) => RAIL_OVERPASSES.reduce((w, o) => {
  const { s, v } = overpassFrame(o, x, z);
  const along = Math.min(1, Math.max(0, (RAIL_OVERPASS.ALONG - Math.abs(s)) / RAIL_EASE));
  if (Math.abs(v) <= o.half + 1) return Math.max(w, along);
  if (!RAIL_JOINED.get(o).has(id)) return w;
  return Math.max(w, along * Math.max(0, 1 - (Math.abs(v) - o.half - 1) / RAIL_OVERPASS.JOIN));
}, 0);
const railHeld = new Uint8Array(cols * rows);
const TRACK_SEGS = new Map(); // (the tracks laid on the ground, per 8 m cell of a segment's middle: [ax, az, bx, bz, bed at a, bed at b])
{
  const STEP = 4, SIGMA = 25, CORE = 8, EASE = 8, NEAR_LINE = 12, TRACK = 2, RIVER_GAP = 6, APPROACH = 40;
  const flatPts = (e) => e.geometry.flatMap((p) => { const w = lonLatToWorld(p.lon, p.lat); return [w.x, w.z]; });
  const isOn = (v) => !!v && v !== 'no';
  const railWays = osm.elements.filter((e) => e.type === 'way' && e.geometry && e.tags?.railway === 'narrow_gauge');
  const railways = railWays.map((e) => ({ kind: 'narrow_gauge', pts: flatPts(e), tunnel: isOn(e.tags.tunnel), bridge: isOn(e.tags.bridge) }));
  const stations = osm.elements.filter((e) => e.type === 'node' && /^(station|halt)$/.test(e.tags?.railway || ''))
    .map((e) => ({ ...lonLatToWorld(e.lon, e.lat), name: e.tags.name || '', kind: e.tags.railway }));
  const smooth = (samples) => samples.map((p, k) => {
    // Gaussian average of the ground samples (bridges and tunnels left out: the valley under a span is not the bed)
    let sum = 0, wsum = 0;
    for (let m = Math.max(0, k - 3 * SIGMA / STEP | 0); m < Math.min(samples.length, k + 3 * SIGMA / STEP + 1); m++) {
      if (!samples[m].ground) continue;
      const d = (m - k) * STEP, w = Math.exp(-(d * d) / (2 * SIGMA * SIGMA));
      sum += samples[m].h * w; wsum += w;
    }
    return wsum ? sum / wsum : p.h;
  });
  const groundAt = (x, z) => { const { E, N } = worldToLv95(x, z); return heightAt(E, N); };
  // The line's profile
  const line = buildLine(railways, stations);
  const lineSamples = [];
  if (line) for (let s = 0; s <= line.south.len; s += STEP) {
    const p = routePoint(line.south, s);
    const h = groundAt(p.x, p.z);
    lineSamples.push({ x: p.x, z: p.z, h, ground: Number.isFinite(h) && !p.tunnel && !p.bridge });
  }
  // The bridges' ends: the track there meets the deck at its surveyed height (tools/data/cache/bridge_decks.json,
  // swissSURFACE3D), not the ground of the gorge below the abutment that the average above takes in; over the last
  // APPROACH m before a bridge the bed ramps to the deck
  const deckNodes = JSON.parse(fs.readFileSync(path.join(DIR, 'data', 'cache', 'bridge_decks.json'), 'utf8')).decks || {};
  const deckEnds = [];
  for (const e of railWays) {
    if (!isOn(e.tags.bridge) || isOn(e.tags.tunnel) || !e.nodes) continue;
    for (const k of [0, e.nodes.length - 1]) {
      const h = deckNodes[e.nodes[k]], p = e.geometry[k] && lonLatToWorld(e.geometry[k].lon, e.geometry[k].lat);
      if (Number.isFinite(h) && p) deckEnds.push({ x: p.x, z: p.z, h });
    }
  }
  const toDecks = (samples, prof) => prof.map((h, k) => {
    const p = samples[k];
    let best = null;
    for (const d of deckEnds) { const r = Math.hypot(d.x - p.x, d.z - p.z); if (r < APPROACH && (!best || r < best.r)) best = { r, h: d.h }; }
    if (!best) return h;
    const u = best.r / APPROACH, w = 1 - u * u * (3 - 2 * u);
    return h + (best.h - h) * w;
  });
  const lineProfile = toDecks(lineSamples, smooth(lineSamples));
  const LINE_CELL = 32, lineCells = new Map();
  lineSamples.forEach((p, k) => {
    const key = `${Math.floor(p.x / LINE_CELL)},${Math.floor(p.z / LINE_CELL)}`;
    if (!lineCells.has(key)) lineCells.set(key, []);
    lineCells.get(key).push(k);
  });
  const nearLine = (x, z) => {
    let best = -1, bd = NEAR_LINE;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      for (const k of lineCells.get(`${Math.floor(x / LINE_CELL) + i},${Math.floor(z / LINE_CELL) + j}`) || []) {
        const d = Math.hypot(lineSamples[k].x - x, lineSamples[k].z - z);
        if (d < bd) { bd = d; best = k; }
      }
    }
    return best;
  };

  const corridor = new Float64Array(cols * rows).fill(Infinity), target = new Float64Array(cols * rows);
  let tracks = 0;
  for (const e of railWays) {
    const t = e.tags;
    if (isOn(t.bridge) || isOn(t.tunnel) || (parseFloat(t.layer) || 0) < 0) continue;
    const pts = e.geometry.map((p) => lonLatToWorld(p.lon, p.lat)), S = [];
    for (let k = 1; k < pts.length; k++) {
      const a = pts[k - 1], b = pts[k], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / STEP));
      for (let m = k === 1 ? 0 : 1; m <= n; m++) S.push({ x: a.x + ((b.x - a.x) * m) / n, z: a.z + ((b.z - a.z) * m) / n });
    }
    if (S.length < 2) continue;
    for (const p of S) { p.h = groundAt(p.x, p.z); p.ground = Number.isFinite(p.h); }
    if (!S.every((p) => p.ground)) continue;
    const own = toDecks(S, smooth(S));
    const prof = S.map((p, k) => { const l = nearLine(p.x, p.z); return l >= 0 ? lineProfile[l] : own[k]; });
    const reach = CORE + EASE;
    for (let k = 1; k < S.length; k++) {
      const a = S[k - 1], b = S[k], dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz || 1e-9;
      const i0 = Math.max(0, Math.ceil((Math.min(a.x, b.x) - reach - minX) / cell)), i1 = Math.min(cols - 1, Math.floor((Math.max(a.x, b.x) + reach - minX) / cell));
      const j0 = Math.max(0, Math.ceil((Math.min(a.z, b.z) - reach - minZ) / cell)), j1 = Math.min(rows - 1, Math.floor((Math.max(a.z, b.z) + reach - minZ) / cell));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = minX + i * cell, z = minZ + j * cell, f = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / L2));
        const d = Math.hypot(a.x + f * dx - x, a.z + f * dz - z), q = j * cols + i;
        if (d < corridor[q]) { corridor[q] = d; target[q] = prof[k - 1] + (prof[k] - prof[k - 1]) * f; }
      }
    }
    for (let k = 1; k < S.length; k++) {
      const c = Math.floor(((S[k - 1].z + S[k].z) / 2 - minZ) / cell) * cols + Math.floor(((S[k - 1].x + S[k].x) / 2 - minX) / cell);
      if (!TRACK_SEGS.has(c)) TRACK_SEGS.set(c, []);
      TRACK_SEGS.get(c).push([S[k - 1].x, S[k - 1].z, S[k].x, S[k].z, prof[k - 1], prof[k]]);
    }
    // (the nodes of the triangles under the track, every metre along it)
    for (let k = 1; k < S.length; k++) {
      const a = S[k - 1], b = S[k], L = Math.hypot(b.x - a.x, b.z - a.z) || 1e-9, ux = (b.x - a.x) / L, uz = (b.z - a.z) / L;
      for (let f = 0; f < L; f += 1) for (let o = -TRACK; o <= TRACK + 1e-6; o += 1) {
        const u = (a.x + ux * f - uz * o - minX) / cell, v = (a.z + uz * f + ux * o - minZ) / cell, i = Math.floor(u), j = Math.floor(v);
        if (i < 0 || j < 0 || i >= cols - 1 || j >= rows - 1) continue;
        const q = j * cols + i, cx = a.x + ux * f, cz = a.z + uz * f;
        // (but a node in a river's channel RIVER_GAP m or more off the track stays the river's: the track's triangle
        // leans down to it, and the fine level lays the ground under the track back on its bed)
        for (const c of [q, q + cols + 1, u - i >= v - j ? q + 1 : q + cols]) {
          const ci = c % cols, cj = (c - ci) / cols;
          if (riverBed[c] === riverBed[c] && Math.hypot(minX + ci * cell - cx, minZ + cj * cell - cz) >= RIVER_GAP) continue;
          railHeld[c] = 1;
        }
      }
    }
    tracks++;
  }
  // (the street under a rail bridge keeps its own level: its nodes are not the track's — but a node within HOUSE_GAP m
  // of a house stays: the houses built by hand there stand on the ground the track left them)
  let freed = 0;
  const HOUSE_GAP = 2, houseRings = [];
  if (RAIL_OVERPASSES.length) for (const e of osm.elements) {
    if (e.type === 'node' || !e.tags?.building) continue;
    for (const { ring } of polygons(e)) {
      const b = ringBox(ring);
      if (RAIL_OVERPASSES.some((o) => o.x > b.x0 - 40 && o.x < b.x1 + 40 && o.z > b.z0 - 40 && o.z < b.z1 + 40)) houseRings.push({ ring, b });
    }
  }
  const byHouse = (x, z) => houseRings.some(({ ring, b }) => x > b.x0 - HOUSE_GAP && x < b.x1 + HOUSE_GAP && z > b.z0 - HOUSE_GAP && z < b.z1 + HOUSE_GAP &&
    [[0, 0], [HOUSE_GAP, 0], [-HOUSE_GAP, 0], [0, HOUSE_GAP], [0, -HOUSE_GAP]].some(([dx, dz]) => pip(ring, x + dx, z + dz)));
  if (RAIL_OVERPASSES.length) for (let q = 0; q < H.length; q++) {
    if (corridor[q] === Infinity && !railHeld[q]) continue;
    const i = q % cols, x = minX + i * cell, z = minZ + ((q - i) / cols) * cell;
    if (!underRailAbutments(x, z) || byHouse(x, z)) continue;
    corridor[q] = Infinity; railHeld[q] = 0; freed++;
  }
  if (freed) log(`railway bed: ${freed} grid nodes left to the streets under the rail bridges`);
  let set = 0;
  for (let q = 0; q < H.length; q++) {
    const d = corridor[q];
    if (d >= CORE + EASE) continue;
    const u = Math.max(0, Math.min(1, (d - CORE) / EASE)), w = 1 - u * u * (3 - 2 * u);
    H[q] += (target[q] - H[q]) * w;
    // (the ballast's embankment stops at the river: a node in its channel never rises over the bed, unless the
    // track itself runs over it)
    if (!railHeld[q] && H[q] > riverBed[q]) H[q] = riverBed[q];
    set++;
  }
  log(`railway bed: the line ${line ? Math.round(line.south.len) : 0} m, ${tracks} tracks laid on it or smoothed, ${set} grid nodes set`);
}
stage('3-railway');
if (process.env.TERRAIN_STAGES) fs.writeFileSync(path.join(process.env.TERRAIN_STAGES, 'railheld.bin'), railHeld);

// --- A smooth bed for the streets ----------------------------------------------------------------------------------------
// The streets are draped on the 8 m grid (js/terrain.js drapeOverlay), so on a hillside a carriageway takes the tilt of
// the 8 m triangles under it: the uphill node of a cell lies metres above the road, the downhill one metres below
// (retaining walls and embankments), and the street rolls and leans from cell to cell (the Obere Strasse above the
// Promenade, the Buol- and Schatzalpstrasse). Along every drivable way off the bridges and tunnels, the road's height is
// sampled every STEP m from the 2 m model (the median across the carriageway) and smoothed by a Gaussian-weighted local
// line over ~±2 SIGMA (a local line, not a plain average: no bias at the ends of a way on a grade, so ways meeting at a
// junction agree). Every grid node of a triangle under the carriageway (plus BANK) is set to that profile, level across;
// the nodes beyond are eased back to the terrain over EASE m (the embankment). Where streets meet, the nodes take the
// targets of the streets near them weighted by closeness to their carriageways (a street's over a service way's).
// Done after the railway bed, whose nodes under the track it leaves as they are (level crossings follow the rails),
// and never in the rivers or the lake. A node moves at most MAX_MOVE m, and at most MAX_CONFLICT m where it lies under
// streets more than CONFLICT m apart in height (the hairpins stacked on a steep slope, where an 8 m cell spans two legs
// of the road, keep some tilt rather than a cliff cut into the hill); the ground under a building rises by MAX_BUILDING m
// and falls by MAX_BUILDING_CUT m at most (js/swissbuildings3d.js sinks a house's floor to the ground under it, but not
// by more than a few metres: further, the house would float; raised much, the ground would bury it).
//
// Those limits are what is left of the bumps: in the built-up centre the nodes under a carriageway are the nodes under
// the houses on the kerb, so a street there cannot have the bed it wants, and the triangle it could not raise leaves a
// notch in the road (the Obere Strasse over the Promenade, where the houses stand in the wall between the two levels).
// Two things against that. A node under a carriageway may be cut to the full MAX_MOVE even under a house, because
// cutting costs a house nothing: swissBUILDINGS3D sets it on the HIGHEST ground under its floor, so the ground giving
// way on the street side only shows more of its plinth, while filling buries it — the fill stays tight (MAX_ROAD_FILL
// under a carriageway, MAX_BUILDING elsewhere). And the bed is laid ROUNDS times: after the first round a street is
// levelled against the ground it actually got rather than against the model, so where a node is held the profile gives
// way with it and is cut into the slope instead, which the ground can follow. Never more than MAX_GIVE m off the
// surveyed road (medianly the streets end up where they lie: half of them within 0.3 m, none more than 3 m off).
// (for the fine level at the houses' feet, below: the nodes the streets laid, and the last round's beds along the
// carriageways, per 8 m cell of a segment's middle: [ax, az, bx, bz, bed at a, bed at b, half width, way id])
let TOWN = null;
const BED_SEGS = new Map();
{
  const STEP = 2, SIGMA = 6, BANK = 1.5, EASE = 4, MAX_MOVE = 8, MAX_CONFLICT = 2.5, CONFLICT = 1.5, MAX_BUILDING = 2.5, MAX_BUILDING_CUT = 3;
  const ROUNDS = 16, MAX_GIVE = 3, MAX_ROAD_FILL = 4;
  const isOn = (v) => !!v && v !== 'no';
  const groundAt = (x, z) => { const { E, N } = worldToLv95(x, z); return heightAt(E, N); };
  const n = cols * rows;
  // (per node: the targets of the streets it lies under, else those of the streets whose embankment it is in)
  const blend = new Float32Array(n), tsum = new Float64Array(n), asum = new Float64Array(n), csum = new Float64Array(n), ccount = new Float64Array(n), crank = new Int8Array(n);
  const clo = new Float32Array(n).fill(Infinity), chi = new Float32Array(n).fill(-Infinity);
  const rankOf = (base) => (base === 'service' ? 1 : 2);
  // Under the buildings (OSM footprints, sampled every 2 m): per node, its largest share in the ground height at a point
  // of a footprint (the barycentric weight in the triangle there), so that the ground there moves by little
  const underBuilding = new Float32Array(n);
  for (const e of osm.elements) {
    if (e.type === 'node' || !e.tags?.building) continue;
    for (const { ring } of polygons(e)) {
      const b = ringBox(ring);
      if (b.x1 < minX || b.x0 > maxX || b.z1 < minZ || b.z0 > maxZ) continue;
      const markAt = (x, z) => {
        const u = (x - minX) / cell, v = (z - minZ) / cell, i = Math.floor(u), j = Math.floor(v);
        if (i < 0 || j < 0 || i >= cols - 1 || j >= rows - 1) return;
        const k = j * cols + i, fu = u - i, fv = v - j;
        const share = (q, w) => { if (w > underBuilding[q]) underBuilding[q] = w; };
        if (fu >= fv) { share(k, 1 - fu); share(k + 1, fu - fv); share(k + cols + 1, fv); }
        else { share(k, 1 - fv); share(k + cols, fv - fu); share(k + cols + 1, fu); }
      };
      for (let x = b.x0; x <= b.x1; x += 2) for (let z = b.z0; z <= b.z1; z += 2) if (pip(ring, x, z)) markAt(x, z);
      for (let k = 0; k < ring.length; k++) {
        const a = ring[k], c = ring[(k + 1) % ring.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]);
        for (let f = 0; f <= L; f += 2) markAt(a[0] + ((c[0] - a[0]) * f) / Math.max(L, 1e-9), a[1] + ((c[1] - a[1]) * f) / Math.max(L, 1e-9));
      }
    }
  }
  // The ground before the streets: every round lays the bed from it anew, so the rounds cannot pile up
  const H0 = Float64Array.from(H);
  // (per way the surveyed road height at its samples — the 2 m model does not change between the rounds)
  const surveyed = new Map();
  const HELD = { rail: 1, water: 2, stacked: 3, house: 4, limit: 5, junction: 6 }, held = new Uint8Array(n);
  let ways = 0, set = 0, cut = 0, fillUp = 0, big = 0;
  for (let round = 0; round < ROUNDS; round++) {
    ways = 0;
    blend.fill(0); tsum.fill(0); asum.fill(0); csum.fill(0); ccount.fill(0); crank.fill(0); clo.fill(Infinity); chi.fill(-Infinity);
    // The height of the ground laid so far at (x, z) — the same surface as js/terrain-grid.js gridHeight
    const laid = (x, z) => {
      const u = (x - minX) / cell, v = (z - minZ) / cell, i = Math.floor(u), j = Math.floor(v);
      if (i < 0 || j < 0 || i >= cols - 1 || j >= rows - 1) return NaN;
      const fu = u - i, fv = v - j, k = j * cols + i;
      return fu >= fv ? H[k] + fu * (H[k + 1] - H[k]) + fv * (H[k + cols + 1] - H[k + 1])
                      : H[k] + fv * (H[k + cols] - H[k]) + fu * (H[k + cols + 1] - H[k + cols]);
    };
    for (const e of osm.elements) {
      const t = e.tags || {};
      if (e.type !== 'way' || !e.geometry || !isBedded(t) || t.area === 'yes') continue;
      if (isOn(t.bridge) || (isOn(t.tunnel) && t.tunnel !== 'building_passage') || t.covered === 'yes' || (parseFloat(t.layer) || 0) < 0) continue;
      const base = t.highway.replace(/_link$/, '');
      // (a forest road's bed is the fine level's alone: on a hillside the 8 m nodes laid level for it took the slope beside
      // it metres off the survey)
      const forest = isForestRoad(t);
      if (forest && round < ROUNDS - 1) continue;
      const width = streetWidth(t, base);
      const half = width / 2, rank = rankOf(base);
      const pts = e.geometry.map((p) => lonLatToWorld(p.lon, p.lat)), S = [];
      let s = 0;
      for (let k = 1; k < pts.length; k++) {
        const a = pts[k - 1], b = pts[k], L = Math.hypot(b.x - a.x, b.z - a.z), m1 = Math.max(1, Math.ceil(L / STEP));
        if (L < 1e-3) continue;
        for (let m = S.length ? 1 : 0; m <= m1; m++) S.push({ x: a.x + ((b.x - a.x) * m) / m1, z: a.z + ((b.z - a.z) * m) / m1, s: s + (L * m) / m1, ux: (b.x - a.x) / L, uz: (b.z - a.z) / L });
        s += L;
      }
      if (S.length < 2 || S.every((p) => p.x < minX || p.x > maxX || p.z < minZ || p.z > maxZ)) continue;
      // The road's height at each sample: the median of the 2 m model across the carriageway
      let model = surveyed.get(e.id);
      if (!model) {
        model = S.map((p) => {
          const q = half * 0.6, hs = [-q, -q / 2, 0, q / 2, q].map((o) => groundAt(p.x - p.uz * o, p.z + p.ux * o)).filter(Number.isFinite).sort((u, v) => u - v);
          return hs.length ? hs[hs.length >> 1] : NaN;
        });
        surveyed.set(e.id, model);
      }
      // After the first round, the ground the street actually got, so that the profile gives way where a node is held
      for (let k = 0; k < S.length; k++) {
        const got = round && !forest ? laid(S[k].x, S[k].z) : NaN;
        // (but not under a rail bridge: the street keeps its surveyed level beneath the deck, eased into)
        const w = underRailWeight(S[k].x, S[k].z, e.id);
        S[k].h = Number.isFinite(got) && w < 1 ? Math.max(model[k] - MAX_GIVE, Math.min(model[k] + MAX_GIVE, got)) * (1 - w) + model[k] * w : model[k];
      }
      if (!S.every((p) => Number.isFinite(p.h))) continue;
      // Gaussian-weighted local line through the samples
      let first = 0;
      const prof = S.map((p) => {
        let w0 = 0, w1 = 0, w2 = 0, h0 = 0, h1 = 0;
        while (S[first].s < p.s - 3 * SIGMA) first++;
        for (let m = first; m < S.length; m++) {
          const d = S[m].s - p.s;
          if (d > 3 * SIGMA) break;
          const w = Math.exp(-(d * d) / (2 * SIGMA * SIGMA));
          w0 += w; w1 += w * d; w2 += w * d * d; h0 += w * S[m].h; h1 += w * d * S[m].h;
        }
        const det = w0 * w2 - w1 * w1;
        return det > 1e-6 ? (h0 * w2 - h1 * w1) / det : h0 / w0;
      });
      if (round === ROUNDS - 1) {
        for (let k = 1; k < S.length; k++) {
          const c = Math.floor(((S[k - 1].z + S[k].z) / 2 - minZ) / cell) * cols + Math.floor(((S[k - 1].x + S[k].x) / 2 - minX) / cell);
          if (!BED_SEGS.has(c)) BED_SEGS.set(c, []);
          BED_SEGS.get(c).push([S[k - 1].x, S[k - 1].z, S[k].x, S[k].z, prof[k - 1], prof[k], half, e.id, forest]);
        }
      }
      if (forest) continue;
      // Nodes of the triangles under the carriageway (the strip's points every metre, triangulated as terrain-grid.js)
      const core = new Set();
      const mark = (x, z) => {
        const u = (x - minX) / cell, v = (z - minZ) / cell, i = Math.floor(u), j = Math.floor(v);
        if (i < 0 || j < 0 || i >= cols - 1 || j >= rows - 1) return;
        const k = j * cols + i;
        core.add(k); core.add(k + cols + 1); core.add(u - i >= v - j ? k + 1 : k + cols);
      };
      const reachCore = half + BANK;
      for (let k = 1; k < S.length; k++) {
        const a = S[k - 1], b = S[k], L = Math.hypot(b.x - a.x, b.z - a.z);
        for (let f = 0; f < L; f += 1) {
          const x = a.x + (b.x - a.x) * f / L, z = a.z + (b.z - a.z) * f / L;
          for (let o = -reachCore; o <= reachCore + 1e-6; o += 1) mark(x - b.uz * o, z + b.ux * o);
        }
      }
      // Each node near the way: its distance and the profile at its foot on the way
      const reach = half + BANK + cell * 1.5 + EASE;
      const near = new Map();
      for (let k = 1; k < S.length; k++) {
        const a = S[k - 1], b = S[k], dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz || 1e-9;
        const i0 = Math.max(0, Math.ceil((Math.min(a.x, b.x) - reach - minX) / cell)), i1 = Math.min(cols - 1, Math.floor((Math.max(a.x, b.x) + reach - minX) / cell));
        const j0 = Math.max(0, Math.ceil((Math.min(a.z, b.z) - reach - minZ) / cell)), j1 = Math.min(rows - 1, Math.floor((Math.max(a.z, b.z) + reach - minZ) / cell));
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
          const x = minX + i * cell, z = minZ + j * cell, f = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / L2));
          const d = Math.hypot(a.x + f * dx - x, a.z + f * dz - z), q = j * cols + i;
          if (d < reach && !(near.get(q)?.d <= d)) near.set(q, { d, t: prof[k - 1] + (prof[k] - prof[k - 1]) * f });
        }
      }
      for (const [q, { d, t: target }] of near) {
        const u = Math.max(0, Math.min(1, (d - half - BANK) / (cell + EASE)));
        const w = core.has(q) ? 1 : 1 - u * u * (3 - 2 * u);
        if (w <= 0) continue;
        const e2 = (1 + Math.max(0, d - half)) ** 2, a = w / (e2 * e2);
        // (under a street and a drive, the street's level: the drive meets the street at its level)
        if (w === 1 && core.has(q)) { clo[q] = Math.min(clo[q], target); chi[q] = Math.max(chi[q], target); }
        if (w === 1 && core.has(q) && rank >= crank[q]) {
          if (rank > crank[q]) { crank[q] = rank; csum[q] = 0; ccount[q] = 0; }
          csum[q] += a * target; ccount[q] += a;
        }
        blend[q] = Math.max(blend[q], w); tsum[q] += a * target; asum[q] += a;
      }
      ways++;
    }
    set = 0; cut = 0; fillUp = 0; big = 0;
    held.fill(0);
    for (let q = 0; q < n; q++) {
      if (!(blend[q] > 0) || !(asum[q] > 0)) continue;
      const i = q % cols, j = (q - i) / cols;
      if (railHeld[q]) { held[q] = HELD.rail; continue; }
      // (a river's channel keeps its bed, unless a carriageway's triangles lie on the node: a street along the bank
      // keeps its level, the fine level carves the river beside it)
      if ((riverBed[q] === riverBed[q] && !(ccount[q] > 0)) || inWater(minX + i * cell, minZ + j * cell)) { held[q] = HELD.water; continue; }
      const cap = chi[q] - clo[q] > CONFLICT ? MAX_CONFLICT : MAX_MOVE;
      const house = Math.max(underBuilding[q], 1e-3);
      // Under a carriageway the street's bed wins over the house over it, downward without reserve and upward to
      // MAX_ROAD_FILL (cutting shows a house's plinth, filling buries it); beside one, the house keeps its ground.
      const down = ccount[q] > 0 ? Math.min(cap, MAX_MOVE) : Math.min(cap, MAX_BUILDING_CUT / house);
      const up = ccount[q] > 0 ? Math.max(Math.min(cap, MAX_BUILDING / house), Math.min(MAX_ROAD_FILL, MAX_MOVE)) : Math.min(cap, MAX_BUILDING / house);
      const want = ccount[q] > 0 ? csum[q] / ccount[q] : H0[q] + (tsum[q] / asum[q] - H0[q]) * blend[q];
      const dh = Math.max(-down, Math.min(up, want - H0[q]));
      H[q] = H0[q] + dh; set++;
      // (an embankment stops at a river's bank; a carriageway does not)
      // (nor where a house stands on it)
      if (!(ccount[q] > 0) && !(underBuilding[q] > 0.05) && H[q] > riverBank[q]) H[q] = Math.max(H0[q], riverBank[q]);
      if (dh < 0) cut -= dh; else fillUp += dh;
      if (dh <= -down || dh >= up) {
        big++;
        held[q] = cap === MAX_CONFLICT && (dh <= -cap || (dh >= cap && up === cap)) ? HELD.stacked : ccount[q] > 0 ? HELD.limit : underBuilding[q] > 0.05 ? HELD.house : HELD.limit;
      }
      if (!held[q] && chi[q] - clo[q] > CONFLICT) held[q] = HELD.junction;
    }
  }
  // (TERRAIN_STAGES: why a node near a street is not where the streets want it, for tools/check-road-smoothness.mjs)
  if (process.env.TERRAIN_STAGES) fs.writeFileSync(path.join(process.env.TERRAIN_STAGES, 'held.bin'), held);
  TOWN = Uint8Array.from(blend, (b) => (b > 0 ? 1 : 0));
  log(`street beds: ${ways} ways in ${ROUNDS} rounds, ${set} grid nodes set (mean cut ${(cut / set).toFixed(2)} m, fill ${(fillUp / set).toFixed(2)} m, ${big} held at their limit)`);
}
stage('4-streets');

// --- The trenches of the road underpasses -------------------------------------------------------------------------------
// tools/underpass.mjs. The 2 m model keeps the ramps and bridges the tunnel itself with the yard above. Done last: the
// pit filling and the railway bed have laid the ground over it. The road's height: the model along the ramps, a line
// between the two mouths through the tunnel, smoothed; the nodes under the carriageway sink to it (and never rise) —
// but not a node nearer a main road (tertiary and up) than the underpass's own way (the Hofstrasse's ramp runs 8 m
// beside the Tanzbühlstrasse, whose carriageway the trench pulled metres down with it: the main road keeps its bed,
// the wall between the two is a steep bank of a cell; the side streets meeting the ramp go down with it).
{
  const STEP = 2, SIGMA = 4, BANK = 1, APPROACH = 30, MOUTH = 6;
  const isOnTag = (v) => !!v && v !== 'no';
  const groundAt = (x, z) => { const { E, N } = worldToLv95(x, z); return heightAt(E, N); };
  for (const u of findUnderpasses(osm)) {
    const nodes = u.way.nodes, S = [];
    const lay = (pts, s0, sign) => {
      const out = [];
      let s = 0;
      for (let k = 1; k < pts.length; k++) {
        const a = pts[k - 1], b = pts[k], L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(L / STEP));
        for (let m = 1; m <= n; m++) out.push({ x: a.x + ((b.x - a.x) * m) / n, z: a.z + ((b.z - a.z) * m) / n, s: s0 + sign * (s + (L * m) / n) });
        s += L;
      }
      return out;
    };
    const before = lay(approachFrom(osm, u, nodes[0], APPROACH), 0, -1).reverse();
    const after = lay(approachFrom(osm, u, nodes[nodes.length - 1], APPROACH), u.len, 1);
    S.push(...before, { x: u.a.x, z: u.a.z, s: 0 }, ...lay([u.a, u.b], 0, 1), ...after);
    for (const p of S) p.h = groundAt(p.x, p.z);
    const lowest = (s0, s1) => Math.min(...S.filter((p) => p.s >= s0 && p.s <= s1).map((p) => p.h));
    const floorA = lowest(-4, MOUTH), floorB = lowest(u.len - MOUTH, u.len + 4);
    for (const p of S) if (p.s >= -2 && p.s <= u.len + 2) p.h = floorA + (floorB - floorA) * Math.max(0, Math.min(1, p.s / u.len));
    const prof = S.map((p) => {
      let sum = 0, w = 0;
      for (const q of S) { const d = q.s - p.s, g = Math.exp(-(d * d) / (2 * SIGMA * SIGMA)); sum += q.h * g; w += g; }
      return sum / w;
    });
    let set = 0;
    const done = new Set();
    const reach = u.half + BANK;
    // (the other drivable ways near the trench, as segments, and the distance of a point to the nearest of them and to
    // the trench's own line)
    const R = APPROACH + u.len + 40, cx = (u.a.x + u.b.x) / 2, cz = (u.a.z + u.b.z) / 2, others = [];
    for (const e of osm.elements) {
      const t = e.tags || {};
      if (e.type !== 'way' || !e.geometry || e === u.way || t.name === u.way.tags.name || !/^(motorway|trunk|primary|secondary|tertiary)(_link)?$/.test(t.highway || '')) continue;
      if (isOnTag(t.bridge) || isOnTag(t.tunnel)) continue;
      const pts = e.geometry.map((p) => lonLatToWorld(p.lon, p.lat));
      for (let k = 1; k < pts.length; k++) if (Math.hypot(pts[k].x - cx, pts[k].z - cz) < R || Math.hypot(pts[k - 1].x - cx, pts[k - 1].z - cz) < R) others.push([pts[k - 1], pts[k]]);
    }
    const segDist = (x, z, a, b) => {
      const dx = b.x - a.x, dz = b.z - a.z, f = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1e-9)));
      return Math.hypot(a.x + f * dx - x, a.z + f * dz - z);
    };
    const nearerOther = (q) => {
      const i = q % cols, x = minX + i * cell, z = minZ + ((q - i) / cols) * cell;
      let own = Infinity, other = Infinity;
      for (let k = 1; k < S.length; k++) own = Math.min(own, segDist(x, z, S[k - 1], S[k]));
      for (const [a, b] of others) other = Math.min(other, segDist(x, z, a, b));
      return other < own;
    };
    const kept = new Map();
    const sink = (x, z, target) => {
      const fu = (x - minX) / cell, fv = (z - minZ) / cell, i = Math.floor(fu), j = Math.floor(fv);
      if (i < 0 || j < 0 || i >= cols - 1 || j >= rows - 1) return;
      const k = j * cols + i;
      for (const q of [k, k + cols + 1, fu - i >= fv - j ? k + 1 : k + cols]) {
        if (!kept.has(q)) kept.set(q, nearerOther(q));
        if (kept.get(q)) continue;
        if (H[q] > target) { H[q] = target; if (!done.has(q)) { done.add(q); set++; } }
      }
    };
    for (let k = 1; k < S.length; k++) {
      const a = S[k - 1], b = S[k], L = Math.hypot(b.x - a.x, b.z - a.z) || 1e-6, ux = (b.x - a.x) / L, uz = (b.z - a.z) / L;
      for (let f = 0; f < L; f += 1) for (let o = -reach; o <= reach + 1e-6; o += 1) {
        sink(a.x + ux * f - uz * o, a.z + uz * f + ux * o, prof[k - 1] + ((prof[k] - prof[k - 1]) * f) / L);
      }
    }
    // (the streets' beds over the trench follow it down, so the fine level lays the ramp's carriageway smooth: the
    // point's height on the trench's profile, where it lies within its carriageway and no main road is nearer)
    let rebedded = 0;
    const profAt = (x, z) => {
      let best = Infinity, h = NaN;
      for (let k = 1; k < S.length; k++) {
        const a = S[k - 1], b = S[k], dx = b.x - a.x, dz = b.z - a.z, f = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1e-9)));
        const d = Math.hypot(a.x + f * dx - x, a.z + f * dz - z);
        if (d < best) { best = d; h = prof[k - 1] + (prof[k] - prof[k - 1]) * f; }
      }
      if (best > u.half + 0.5) return NaN;
      for (const [a, b] of others) if (segDist(x, z, a, b) < best) return NaN;
      return h;
    };
    for (const [c, list] of BED_SEGS) {
      const ci = c % cols, cx0 = minX + (ci + 0.5) * cell, cz0 = minZ + ((c - ci) / cols + 0.5) * cell;
      if (Math.hypot(cx0 - cx, cz0 - cz) > R) continue;
      for (const sg of list) for (const e of [0, 1]) {
        const h = profAt(sg[e * 2], sg[e * 2 + 1]);
        if (h < sg[4 + e]) { sg[4 + e] = h; rebedded++; }
      }
    }
    log(`underpass ${u.way.tags.name || u.way.id}: ${rebedded} street bed points laid on the trench's profile`);
    log(`underpass ${u.way.tags.name || u.way.id}: floor ${floorA.toFixed(1)}-${floorB.toFixed(1)} m a.s.l., ${set} grid nodes sunk, ${[...kept.values()].filter(Boolean).length} left to the main roads beside`);
  }
}

if (process.env.TERRAIN_STAGES) fs.writeFileSync(path.join(process.env.TERRAIN_STAGES, "beds.json"), JSON.stringify([...BED_SEGS.values()].flat()));
const FINE = fineLevel();
writeGrid(OUT, H, FINE);
{ // (the carriageways keep their level where a house's foot below them reaches in, tools/street-holes.mjs)
  const b = fs.readFileSync(OUT), { buffer, spots, moved } = fillStreetHoles(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
  if (moved) fs.writeFileSync(OUT, Buffer.from(buffer));
  log(`${spots.length} pits in the streets filled (${moved} vertices)`);
}
// (and the streams' channels, tools/build-channels.mjs)
if (process.env.TERRAIN_CHANNELS !== '0') execFileSync(process.execPath, [path.join(DIR, 'build-channels.mjs'), OUT, OUT], { stdio: 'inherit' });
// (then no cones of grass by the houses, tools/smooth-teeth.mjs)
if (process.env.TERRAIN_TEETH !== '0') execFileSync(process.execPath, [path.join(DIR, 'smooth-teeth.mjs'), OUT, OUT], { stdio: 'inherit' });
// (and the streets that lie metres off the survey, onto it, tools/streets-onto-survey.mjs: only when asked for, TERRAIN_SURVEY=1. It still leaves a wave in
// the track by Glaris, and most stretches wait for the houses beside them to be set on the new ground)
if (process.env.TERRAIN_SURVEY === '1') execFileSync(process.execPath, [path.join(DIR, 'streets-onto-survey.mjs'), OUT, OUT], { stdio: 'inherit' });
// (and the main road beside the RhB's track without waves, tools/smooth-carriageway.mjs)
if (process.env.TERRAIN_CARRIAGEWAY !== '0') execFileSync(process.execPath, [path.join(DIR, 'smooth-carriageway.mjs'), OUT, OUT], { stdio: 'inherit' });
// (and the railway's own bed level across, the same tool)
if (process.env.TERRAIN_TRACKS !== '0') execFileSync(process.execPath, [path.join(DIR, 'smooth-carriageway.mjs'), OUT, OUT, 'tracks'], { stdio: 'inherit' });
// (and the streets parted by a wall where the build laid two at one height, tools/part-streets.mjs)
if (process.env.TERRAIN_PARTED !== '0') execFileSync(process.execPath, [path.join(DIR, 'part-streets.mjs'), OUT, OUT], { stdio: 'inherit' });
// (and the ways under the bridges at Islen clear of the railway's bank, tools/ways-under-bridges.mjs)
if (process.env.TERRAIN_PASSAGES !== '0') execFileSync(process.execPath, [path.join(DIR, 'ways-under-bridges.mjs'), OUT, OUT], { stdio: 'inherit' });
// (and of all that the mapped fields only)
if (process.env.TERRAIN_WHOLE !== '1') { const { raw, grid } = readTerrain(OUT), channels = keepFields(grid, grid.channels?.list); fs.writeFileSync(OUT, terrainBytes(raw, grid, channels)); }
// (at last the railway's grade where it had steps no railway has, the ground off the bridges' decks and a few streets' steps, and the tracks level across once more)
if (process.env.TERRAIN_GRADES !== '0') {
  execFileSync(process.execPath, [path.join(DIR, 'rail-grade.mjs'), OUT, OUT], { stdio: 'inherit' });
  execFileSync(process.execPath, [path.join(DIR, 'even-ground.mjs'), OUT, OUT], { stdio: 'inherit' });
  execFileSync(process.execPath, [path.join(DIR, 'smooth-carriageway.mjs'), OUT, OUT, 'tracks', '--packed'], { stdio: 'inherit' });
}
log(`wrote ${OUT}: ${cols}x${rows} @ ${cell} m, ${(fs.statSync(OUT).size / 1048576).toFixed(2)} MB, ` +
  `heights ${lo.toFixed(1)}..${hi.toFixed(1)} m a.s.l., ${missing} missing`);

// --- The fine level at the houses' feet ----------------------------------------------------------------------------------
// The 8 m grid cannot hold a house front: its nodes stand under the houses at the model's height there (the bare earth
// interpolated under them), and the triangles from them to the street's nodes ramp the sidewalk up the walls; where a
// row of houses stands in the step between two streets on different levels (the Obere Strasse 8 m over the Promenade,
// 25 m off), the nodes between belong to both streets' beds and take a blend of the two, a slope through the houses that
// runs out under the lower street's arcades. So in the cells where that shows, the surface is drawn R × R finer
// (js/terrain-grid.js: the fine vertices' residuals over the 8 m surface, zero on the cells' corners and wherever a fine
// cell meets a plain one, so that the two meet without cracks). The fine vertices' heights:
//  - under a carriageway: the 8 m surface (the street keeps the bed the rounds above laid);
//  - outside the houses: the model's ground, i.e. the 8 m surface plus what its sampling left out there (by a wall, the
//    slope it drew from a node under the house), and within SIDE m of a kerb (fading over FADE m beyond) the kerb's
//    height plus the model's fall from the kerb, at most FALL per metre: the sidewalk and the forecourt lie level with
//    their street up to the house;
//  - in a house (OSM outlines, an arcade's floor with them): the height of the nearest vertex outside the houses (ties:
//    the lower), so that the house hides the step between its streets.
// Only in town cells near houses where some vertex outside the houses moves by PAYS m or more (and a cell round them,
// where the fine level eases out); not by bridges, tunnels and underpasses (their decks, bridgeheads and cut mouths are
// js/terrain.js's), not in the water or by the rails; the vertices on the lines where the terrain's chunks meet stay on
// the 8 m surface (a chunk's coarse levels keep only those). TERRAIN_FINE_R / _PAYS / _SIDE / _FALL: the parameters.
// Measured (R 2 against R 4, the sides and falls): tools' front metric — house fronts within 10 m of a carriageway, the
// ground 0.3 m before the wall against the kerb — climbing more than 1 m: 1385 m of fronts → 404 m, falling more than
// 1 m: 1251 → 686 m; 38k cells, 0.8 MB.
function fineLevel() {
  const R = +(process.env.TERRAIN_FINE_R || 2), V = R + 1, step = cell / R;
  const STREETS = process.env.TERRAIN_FINE_STREETS !== '0', BED_OFF = +(process.env.TERRAIN_FINE_BED_OFF || 3), SIDE_OPEN = +(process.env.TERRAIN_FINE_SIDE_OPEN || 4), KERB_EASE = 2, WALL_KEEP = +(process.env.TERRAIN_FINE_WALL_KEEP ?? 0);
  const RIVERS = process.env.TERRAIN_FINE_RIVERS !== '0', RIVER_REACH = 6, RIVER_BANK = 0.8, TRACK_KEEP = 6, RIVER_MAX_CUT = 3, STREET_BANK = 1.0;
  const DEBUG_AT = process.env.TERRAIN_DEBUG_AT ? process.env.TERRAIN_DEBUG_AT.split(',').map(Number) : null;
  const VERGE = +(process.env.TERRAIN_FINE_VERGE || 2.5); // (the verge's first metres lie full at the kerb's level)
  const CORNER_VERGE = process.env.TERRAIN_FINE_CORNER_VERGE !== '0';
  const UNDERPASS_KEEP = +(process.env.TERRAIN_FINE_UNDERPASS_KEEP || 8);
  const UNDERPASS_BARE = 40;
  const KEEP_BELOW = +(process.env.TERRAIN_FINE_KEEP_BELOW || 6);
  const CONFLICT_NEAREST = process.env.TERRAIN_FINE_CONFLICT !== 'keep';
  const RAILS = process.env.TERRAIN_FINE_RAILS !== '0', CORNERS = process.env.TERRAIN_FINE_CORNERS !== '0';
  const PAYS = +(process.env.TERRAIN_FINE_PAYS || 0.2), SIDE = +(process.env.TERRAIN_FINE_SIDE || 12), FADE = 4, FALL = +(process.env.TERRAIN_FINE_FALL || 0.04), FILL_REACH = 14, QUANTUM = 0.03, CHUNK_LINE = 64;
  const FOREST_BED = +(process.env.TERRAIN_FOREST_BED || 1.2), FOREST_BANK = +(process.env.TERRAIN_FOREST_BANK || 2), FOREST_HOUSE = 10, FOREST_RAIL = 11;
  const n = cols * rows;
  const Q = new Float64Array(n);
  for (let k = 0; k < n; k++) Q[k] = FRAME.H0 + Math.round((H[k] - FRAME.H0) / scale) * scale;
  const surf = (A, x, z) => {
    const u = (x - minX) / cell, v = (z - minZ) / cell;
    let i = Math.floor(u), j = Math.floor(v);
    if (i >= cols - 1) i = cols - 2;
    if (j >= rows - 1) j = rows - 2;
    const fu = u - i, fv = v - j, k = j * cols + i;
    return fu >= fv ? A[k] + fu * (A[k + 1] - A[k]) + fv * (A[k + cols + 1] - A[k + 1]) : A[k] + fv * (A[k + cols] - A[k]) + fu * (A[k + cols + 1] - A[k + cols]);
  };
  const model = (x, z) => { const { E, N } = worldToLv95(x, z); return heightAt(E, N); };
  const isOn = (v) => !!v && v !== 'no';
  // The houses
  const NO_WALLS = /^(roof|carport|canopy|construction|ruins|no)$/;
  const rings = [], HC = 32, hash = new Map();
  for (const e of osm.elements) {
    const t = e.tags || {};
    if (e.type === 'node' || !t.building || NO_WALLS.test(t.building) || (parseFloat(t.layer) || 0) < 0 || t.location === 'underground') continue;
    for (const { ring, holes } of polygons(e)) {
      const b = ringBox(ring);
      if (b.x1 < minX || b.x0 > maxX || b.z1 < minZ || b.z0 > maxZ) continue;
      const r = { ring, holes: holes || [], b };
      rings.push(r);
      for (let i = Math.floor(b.x0 / HC); i <= Math.floor(b.x1 / HC); i++) for (let j = Math.floor(b.z0 / HC); j <= Math.floor(b.z1 / HC); j++) {
        const k = i * 65536 + j;
        if (!hash.has(k)) hash.set(k, []);
        hash.get(k).push(r);
      }
    }
  }
  const inHouse = (x, z) => (hash.get(Math.floor(x / HC) * 65536 + Math.floor(z / HC)) || [])
    .some((r) => x >= r.b.x0 && x <= r.b.x1 && z >= r.b.z0 && z <= r.b.z1 && pip(r.ring, x, z) && !r.holes.some((h) => pip(h, x, z)));
  // The cells left alone: by the bridges, tunnels, covered and underground ways and the underpasses (12 m round them),
  // by the rails' held nodes, in the water
  const kept = new Uint8Array(n);
  const keepAlong = (pts, r) => {
    for (let k = 1; k < pts.length; k++) {
      const a = pts[k - 1], b = pts[k], L = Math.hypot(b.x - a.x, b.z - a.z);
      for (let f = 0; f <= L + 1e-6; f += 2) {
        const x = a.x + ((b.x - a.x) * f) / Math.max(L, 1e-9), z = a.z + ((b.z - a.z) * f) / Math.max(L, 1e-9);
        for (let j = Math.floor((z - r - minZ) / cell); j <= Math.floor((z + r - minZ) / cell); j++) for (let i = Math.floor((x - r - minX) / cell); i <= Math.floor((x + r - minX) / cell); i++) {
          if (i >= 0 && j >= 0 && i < cols - 1 && j < rows - 1) kept[j * cols + i] = 1;
        }
      }
    }
  };
  // (and within UNDERPASS_BARE m of one only the streets' cells away from the houses: the 2 m model keeps the
  // ramp's trench, which the houses beside it do not stand in)
  const trench = new Uint8Array(cols * rows);
  for (const u of findUnderpasses(osm)) keepAlong([u.a, u.b], UNDERPASS_BARE);
  for (let q = 0; q < kept.length; q++) if (kept[q]) { trench[q] = 1; kept[q] = 0; }
  for (const e of osm.elements) {
    const t = e.tags || {};
    if (e.type !== 'way' || !e.geometry || !(t.highway || t.railway)) continue;
    // (an arcade's covered footway, a building's passage: the ground they lie on is the fine level's)
    const carried = isOn(t.bridge) || (isOn(t.tunnel) && t.tunnel !== 'building_passage');
    const below = (t.location === 'underground' || (parseFloat(t.layer) || 0) < 0) && (t.railway || STREET_KINDS.test(t.highway || ''));
    // (12 m round a bridge, its heads; a tunnel's or a buried way's cut only KEEP_BELOW m: the streets over it and
    // beside it keep their fine level)
    // (not a rail bridge over a street: its abutments are walls along the street, cut in the fine level)
    if (carried && RAIL_OVERPASSES.some((o) => o.rail === e)) continue;
    if (carried || below) keepAlong(e.geometry.map((p) => lonLatToWorld(p.lon, p.lat)), isOn(t.bridge) ? 12 : KEEP_BELOW);
  }
  const keptBefore = Uint8Array.from(kept);
  for (const u of findUnderpasses(osm)) keepAlong([u.a, u.b], UNDERPASS_KEEP);
  // (the cells kept for the underpass only: a wall along its ramps may run into them)
  const underpassKept = Uint8Array.from(kept, (v, k) => (v && !keptBefore[k] ? 1 : 0));
  // (by the rails: in the town's cells there the fine vertices by a track lie on its bed, TRACK_KEEP below; without
  // TERRAIN_FINE_RAILS=0... the cells are left alone)
  const byRail = new Uint8Array(n);
  for (let q = 0; q < n; q++) {
    if (!railHeld[q]) continue;
    for (const c of [q, q - 1, q - cols, q - cols - 1]) if (c >= 0) { if (RAILS) byRail[c] = 1; else kept[c] = 1; }
  }
  // The candidate cells: within a cell of a house, a corner laid by the streets (nearHouse); and the cells under a
  // carriageway and its sidewalks (within a cell of a bed's segment), where the 8 m surface may leave the street's bed
  const candidate = new Uint8Array(n), nearHouse = new Uint8Array(n), wallCandidate = new Uint8Array(n);
  for (const { b } of rings) {
    for (let j = Math.max(0, Math.floor((b.z0 - minZ) / cell) - 1); j <= Math.min(rows - 2, Math.floor((b.z1 - minZ) / cell) + 1); j++) {
      for (let i = Math.max(0, Math.floor((b.x0 - minX) / cell) - 1); i <= Math.min(cols - 2, Math.floor((b.x1 - minX) / cell) + 1); i++) {
        const k = j * cols + i;
        if (kept[k] || !(TOWN[k] || TOWN[k + 1] || TOWN[k + cols] || TOWN[k + cols + 1])) continue;
        // (by an underpass's trench the houses keep the 8 m surface they were built on)
        if (trench[k] && [[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0.5]].some(([a, c]) => inHouse(minX + (i + a) * cell, minZ + (j + c) * cell))) { kept[k] = 1; continue; }
        candidate[k] = 1; nearHouse[k] = 1;
      }
    }
  }
  // (no forest road's cell with a house in it)
  const noForest = new Uint8Array(n);
  const bar = (i0, i1, j0, j1) => { for (let j = Math.max(0, j0); j <= Math.min(rows - 2, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(cols - 2, i1); i++) noForest[j * cols + i] = 1; };
  for (const { b } of rings) bar(Math.floor((b.x0 - minX) / cell), Math.floor((b.x1 - minX) / cell), Math.floor((b.z0 - minZ) / cell), Math.floor((b.z1 - minZ) / cell));
  if (STREETS) for (const [c, list] of BED_SEGS) {
    const ci = c % cols, cj = (c - ci) / cols;
    if (list.every((sg) => sg[8])) {
      // (a forest road: the cells its bed and the banks beside it reach into)
      for (const [ax, az, bx, bz, , , half] of list) {
        const r = half + FOREST_BED + FOREST_BANK;
        for (let j = Math.floor((Math.min(az, bz) - r - minZ) / cell); j <= Math.floor((Math.max(az, bz) + r - minZ) / cell); j++) for (let i = Math.floor((Math.min(ax, bx) - r - minX) / cell); i <= Math.floor((Math.max(ax, bx) + r - minX) / cell); i++) {
          const k = j * cols + i;
          if (i >= 0 && j >= 0 && i < cols - 1 && j < rows - 1 && !kept[k] && !byRail[k] && !noForest[k]) candidate[k] = 1;
        }
      }
      continue;
    }
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const i = ci + di, j = cj + dj, k = j * cols + i;
      if (i >= 0 && j >= 0 && i < cols - 1 && j < rows - 1 && !kept[k]) candidate[k] = 1;
    }
  }
  for (let k = 0; k < n; k++) {
    if (!candidate[k]) continue;
    const i = k % cols, j = (k - i) / cols, x = minX + i * cell, z = minZ + j * cell;
    if (inWater(x, z) || inWater(x + cell, z) || inWater(x, z + cell) || inWater(x + cell, z + cell) || inWater(x + cell / 2, z + cell / 2)) candidate[k] = 0;
  }
  // The rivers' channels (the cells within a cell of a river's centre line, by the rails and bridges too: the river
  // keeps its bed at 4 m where the 8 m nodes beside it are the track's or a street's)
  const byRiver = new Uint8Array(n);
  if (RIVERS) for (const c of RIVER_SEGS.keys()) {
    const ci = c % cols, cj = (c - ci) / cols;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const i = ci + di, j = cj + dj, k = j * cols + i;
      if (i >= 0 && j >= 0 && i < cols - 1 && j < rows - 1) { candidate[k] = 1; byRiver[k] = 1; }
    }
  }
  // The retaining walls along the streets (tools/street-walls.mjs): the steps in the 2 m model beside the carriageways,
  // cut into the ground (js/terrain-grid.js fine.cuts). A wall's line runs through the 8 m cells as one chord per cell,
  // from where it enters the cell to where it leaves it (the point shared with the next cell, so that the two cut the
  // same way); at its ends it is drawn on to the cell's edge. A cell takes two walls at most (the two sides of a narrow
  // trench, the Hofstrasse's ramp down to the underpass), not crossing each other; not where the cell is kept (bridges,
  // tunnels; the underpass's own cells do take the walls of its ramps), by a river, in the water, nor on the lines where
  // the terrain's chunks meet (their vertices stay on the 8 m surface): a wall stops before such a cell and goes on after
  // it. A vertex must lie clearly on one side of a wall's chord (a chord passing within centimetres of one slides a
  // little along its cell's edge) and on the same side in every cell of that wall. TERRAIN_WALLS=0: none.
  const WALLS_ON = process.env.TERRAIN_WALLS !== '0', WALL_PUSH = 2, WALL_NEAR = 5, WALL_FADE = 10, WALL_RING = 2, WALL_VERGE = 3, WALL_HOUSE = 8, WALL_LEVEL = process.env.TERRAIN_WALL_LEVEL !== '0', WALL_FOOT = 4, WALL_FOOT_MIN = 1.5, WALL_VERGE_TOP = 8, WALL_TOP_OFF = 7, WALL_HOUSE_GAP = 3, WALL_HOUSE_TOP = 3, WALL_HOUSE_CELLS = process.env.TERRAIN_WALL_HOUSE_CELLS === '1';
  // (the ski runs, the sled runs with their shortcuts and the flow trail: no forest road's wall stands across them. And
  // `acrossRun`: a road that crosses a ski run has no bed there, one the run follows has; nor has any on the Schatzalp's
  // sled run with its shortcuts, whose ride is tuned to its ground)
  const runs = segIndex(), sledRun = segIndex(), pistes = new Map(), PC = 64;
  const line = (p, r, to) => { for (let i = 0; i + 3 < p.length; i += 2) to({ x: p[i], z: p[i + 1] }, { x: p[i + 2], z: p[i + 3] }, r); };
  const toRuns = (a, b, r) => runs.add(a, b, r), toSled = (a, b, r) => { runs.add(a, b, r); sledRun.add(a, b, r); };
  const toPistes = (a, b, r) => {
    runs.add(a, b, r);
    const R0 = r + 4, L = Math.hypot(b.x - a.x, b.z - a.z) || 1, seg = [a.x, a.z, b.x - a.x, b.z - a.z, r, L];
    for (let i = Math.floor((Math.min(a.x, b.x) - R0) / PC); i <= Math.floor((Math.max(a.x, b.x) + R0) / PC); i++) for (let j = Math.floor((Math.min(a.z, b.z) - R0) / PC); j <= Math.floor((Math.max(a.z, b.z) + R0) / PC); j++) {
      const k = i * 65536 + j;
      if (!pistes.has(k)) pistes.set(k, []);
      pistes.get(k).push(seg);
    }
  };
  for (const r of SKI_PISTES.runs) line(r.pts, (r.w || 20) / 2 + 3, toPistes);
  for (const c of [schlittelCourse(), flowCourse(), hornLine()]) { line(c.pts, 8, c.lanes ? toSled : toRuns); for (const l of c.lanes || []) line([l.ax, l.az, l.bx, l.bz], 6, toSled); }
  const ALONG = Math.cos((40 * Math.PI) / 180);
  const offRuns = (x, z, ux, uz) => {
    if (sledRun.near(x, z)) return 0;
    let free = sledRun.near(x, z, -1, 3) ? 0.5 : 1;
    for (const [ax, az, dx, dz, r, L] of pistes.get(Math.floor(x / PC) * 65536 + Math.floor(z / PC)) || []) {
      if (Math.abs(dx * ux + dz * uz) / L > ALONG) continue;
      const f = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (L * L))), over = Math.hypot(ax + f * dx - x, az + f * dz - z) - r;
      if (over < 4) free = Math.min(free, Math.max(0, over / 4));
    }
    return free;
  };
  const DOWNHILL = (x, z) => runs.near(x, z);
  const found = WALLS_ON ? detectStreetWalls({ osm, model, inHouse, inWater, debugAt: DEBUG_AT, openAt: underRailBridge, downhill: DOWNHILL }) : [];
  // (but none the 2 m model shows round a rail bridge's abutments, whose own walls follow: the embankment's slope there,
  // read as a step, would stand a second wall beside them, a fin over the street — the found walls end at their reach)
  const byAbutments = (x, z) => RAIL_OVERPASSES.some((o) => {
    const { s, v } = overpassFrame(o, x, z), along = RAIL_OVERPASS.DECK_HALF / Math.max(0.3, o.sin) + RAIL_OVERPASS.WING + RAIL_OVERPASS.BANK;
    return Math.abs(s) <= along + 2 && Math.abs(v) <= o.half + RAIL_OVERPASS.VERGE + RAIL_OVERPASS.DEPTH + RAIL_OVERPASS.BANK;
  });
  // (nor one holding up a mound rather than a terrace: a cut whose top the ground MOUND_BACK m behind it falls well
  // below over most of its length — the 2 m model's hump on a bank, a ramp of a wall over it)
  const MOUND_BACK = 9, MOUND_DROP = 1.2;
  const mound = (w) => w.kind === 'cut' && w.pts.filter((p) => model(p.x + p.nx * MOUND_BACK, p.z + p.nz * MOUND_BACK) < p.top - MOUND_DROP).length > w.pts.length / 2;
  // (nor, away from the houses, a tall one at the foot of a bank that goes on rising BANK_RISE m and more over the next
  // MOUND_BACK m: the 2 m model's steep slope read as a step — cut, it stood as a ramp of concrete in the open slope)
  const BANK_RISE = 1, BANK_TALL = 4, BANK_SHORT = 22;
  const bank = (w) => w.kind === 'cut' && w.length < BANK_SHORT && Math.max(...w.pts.map((p) => p.top - p.foot)) >= BANK_TALL && !w.pts.some((p) => inHouse(p.x + p.nx * 4, p.z + p.nz * 4)) &&
    w.pts.filter((p) => model(p.x + p.nx * MOUND_BACK, p.z + p.nz * MOUND_BACK) > p.top + BANK_RISE).length === w.pts.length;
  const mounds = found.filter(mound).length, banks = found.filter(bank).length;
  if (mounds || banks) log(`street walls: ${mounds} over a mound, ${banks} at the foot of a rising bank left out`);
  const walls = [];
  for (const w of found) {
    if (mound(w) || bank(w)) continue;
    let run = [];
    const close = () => {
      const L = run.length > 1 ? run.reduce((a, p, k) => a + (k ? Math.hypot(p.x - run[k - 1].x, p.z - run[k - 1].z) : 0), 0) : 0;
      if (L >= WALLS.MIN_LENGTH) walls.push({ ...w, pts: run, length: L, id: walls.length });
      run = [];
    };
    for (const p of w.pts) { if (byAbutments(p.x, p.z)) close(); else run.push(p); }
    close();
  }
  // (and the abutments under a rail bridge over a street, which the 2 m model smooths away: a wall each side of the
  // street, where js/city-grid.js stands their concrete, from the street's level up to the deck — a cut, the street
  // below it, of concrete whatever its height)
  if (WALLS_ON) for (const o of RAIL_OVERPASSES) {
    const along = RAIL_OVERPASS.DECK_HALF / Math.max(0.3, o.sin) + RAIL_OVERPASS.WING + RAIL_OVERPASS.BANK, wall = o.half + RAIL_OVERPASS.VERGE;
    // (nor on into another street: a wing wall stops short of the carriageway of a road the street joins by the bridge,
    // ON_ROAD m off its edge — the ground behind the wall would be that road's asphalt)
    const onRoad = (x, z) => {
      const ci = Math.floor((x - minX) / cell), cj = Math.floor((z - minZ) / cell);
      for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) for (const [ax, az, bx, bz, , , half, id] of BED_SEGS.get((cj + dj) * cols + ci + di) || []) {
        if (id === o.road.id) continue;
        const dx = bx - ax, dz = bz - az, f = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1e-9)));
        if (Math.hypot(ax + f * dx - x, az + f * dz - z) <= half + RAIL_OVERPASS.ON_ROAD) return true;
      }
      return false;
    };
    for (const side of [-1, 1]) {
      const pts = [];
      let s0 = -along, s1 = along;
      const blockedAt = (s) => onRoad(o.x + o.ux * s - o.uz * side * (wall + 1), o.z + o.uz * s + o.ux * side * (wall + 1));
      for (let s = 0; s >= -along; s -= 1) if (blockedAt(s)) { s0 = s + 1; break; }
      for (let s = 0; s <= along; s += 1) if (blockedAt(s)) { s1 = s - 1; break; }
      if (s1 - s0 < 4) continue;
      for (let k = 0, n = Math.ceil((s1 - s0) / 2); k <= n; k++) {
        const s = s0 + ((s1 - s0) * k) / n;
        const x = o.x + o.ux * s - o.uz * side * wall, z = o.z + o.uz * s + o.ux * side * wall;
        pts.push({ x, z, foot: model(o.x + o.ux * s, o.z + o.uz * s), top: o.deck, nx: -o.uz * side, nz: o.ux * side });
      }
      walls.push({ way: o.road.id, kind: 'cut', concrete: true, pts, length: s1 - s0, id: walls.length });
    }
  }
  // (cell -> { k, chords }; `${fine vertex key}/${wall}` -> whether the vertex lies on the wall's top's side)
  const chains = [], cutCell = new Map(), vertSide = new Map();
  {
    const f32 = Math.fround, FW = (cols - 1) * R + 1;
    const cellOf = (x, z) => {
      const i = Math.floor((x - minX) / cell), j = Math.floor((z - minZ) / cell);
      return i < 0 || j < 0 || i >= cols - 1 || j >= rows - 1 ? -1 : j * cols + i;
    };
    // (to a cell's edge from p along u)
    const toEdge = (p, ux, uz) => {
      const i = Math.floor((p.x - minX) / cell), j = Math.floor((p.z - minZ) / cell), X0 = minX + i * cell, Z0 = minZ + j * cell;
      const tx = ux > 1e-9 ? (X0 + cell - p.x) / ux : ux < -1e-9 ? (X0 - p.x) / ux : Infinity, tz = uz > 1e-9 ? (Z0 + cell - p.z) / uz : uz < -1e-9 ? (Z0 - p.z) / uz : Infinity;
      const t = Math.min(tx, tz);
      return { x: p.x + ux * t, z: p.z + uz * t };
    };
    // (`chord`: the wall's piece in the cell — in a cell kept for an underpass, a house in the cell blocks it only within
    // WALL_HOUSE_GAP m of it, WALL_HOUSE_TOP m on the top's side: the vertices by a house keep their targets, below)
    const blocked = (k, chord = null, noHouses = false) => {
      if (k < 0) return true;
      const i = k % cols, j = (k - i) / cols;
      if (i < 1 || j < 1 || i >= cols - 2 || j >= rows - 2 || (kept[k] && !underpassKept[k]) || byRiver[k]) return true;
      if (i % CHUNK_LINE === 0 || (i + 1) % CHUNK_LINE === 0 || j % CHUNK_LINE === 0 || (j + 1) % CHUNK_LINE === 0) return true;
      const x = minX + i * cell, z = minZ + j * cell;
      if (inWater(x, z) || inWater(x + cell, z) || inWater(x, z + cell) || inWater(x + cell, z + cell)) return true;
      // (nor a cell a house stands in or within a couple of metres of: its fine vertices are the house's ground — but the
      // abutments under a rail bridge, noHouses, whose concrete stands there whatever is beside it)
      if (noHouses) return false;
      const nearChord = (px, pz) => {
        if (!chord) return true;
        const dx = chord.b.x - chord.a.x, dz = chord.b.z - chord.a.z, f = Math.max(0, Math.min(1, ((px - chord.a.x) * dx + (pz - chord.a.z) * dz) / (dx * dx + dz * dz || 1e-9)));
        // (on the top's side, whose ground the wall's top lifts, further: WALL_HOUSE m)
        const d = Math.hypot(chord.a.x + f * dx - px, chord.a.z + f * dz - pz), top = (px - chord.a.x) * chord.nx + (pz - chord.a.z) * chord.nz > 0;
        return d < (top ? WALL_HOUSE_TOP : WALL_HOUSE_GAP);
      };
      // (the gaps only by an underpass's ramp, whose walls run on between the houses to its mouth, and under a rail bridge;
      // elsewhere the cell)
      if (!underpassKept[k] && !underRailBridge(minX + (i + 0.5) * cell, minZ + (j + 0.5) * cell)) chord = null;
      if (!chord) for (let b = -1; b <= 2 * R + 1; b++) for (let a = -1; a <= 2 * R + 1; a++) {
        if (inHouse(x + (a * cell) / (2 * R), z + (b * cell) / (2 * R))) return true;
      }
      // (with the chord: the houses within the gaps of it, in this cell or beyond its edge)
      else {
        const dx = chord.b.x - chord.a.x, dz = chord.b.z - chord.a.z, L = Math.hypot(dx, dz) || 1e-9, ux = dx / L, uz = dz / L;
        for (let t = -1; t <= L + 1; t += 0.5) for (let o = -WALL_HOUSE_GAP; o <= WALL_HOUSE_TOP; o += 0.5) {
          // (o > 0 towards the top)
          const sg = Math.sign(chord.nx * -uz + chord.nz * ux) || 1, px = chord.a.x + ux * t - uz * o * sg, pz = chord.a.z + uz * t + ux * o * sg;
          if (inHouse(px, pz)) return true;
        }
        for (let b = -1; b <= 2 * R + 1; b++) for (let a = -1; a <= 2 * R + 1; a++) {
          const px = x + (a * cell) / (2 * R), pz = z + (b * cell) / (2 * R);
          if (inHouse(px, pz) && nearChord(px, pz)) return true;
        }
      }
      return false;
    };
    const lattice = (k) => {
      const i = k % cols, j = (k - i) / cols, out = [];
      for (let b = 0; b <= R; b++) for (let a = 0; a <= R; a++) out.push({ key: (j * R + b) * FW + i * R + a, x: minX + (i + a / R) * cell, z: minZ + (j + b / R) * cell });
      return out;
    };
    const cross = (v, x, z) => (v.b.x - v.a.x) * (z - v.a.z) - (v.b.z - v.a.z) * (x - v.a.x);
    const crosses = (p, q) => {
      const d1 = cross(p, q.a.x, q.a.z), d2 = cross(p, q.b.x, q.b.z), d3 = cross(q, p.a.x, p.a.z), d4 = cross(q, p.b.x, p.b.z);
      return d1 * d2 < 0 && d3 * d4 < 0;
    };
    const height = (w) => Math.max(...w.pts.map((p) => p.top - p.foot));
    for (const w of walls) {
      const pts = w.pts, n = pts.length;
      const u0 = { x: pts[1].x - pts[0].x, z: pts[1].z - pts[0].z }, u1 = { x: pts[n - 1].x - pts[n - 2].x, z: pts[n - 1].z - pts[n - 2].z };
      const l0 = Math.hypot(u0.x, u0.z), l1 = Math.hypot(u1.x, u1.z);
      const line = [toEdge(pts[0], -u0.x / l0, -u0.z / l0), ...pts.slice(1, -1).map((p) => ({ x: p.x, z: p.z })), toEdge(pts[n - 1], u1.x / l1, u1.z / l1)];
      // the cells along the line, and where it crosses from one to the next
      const visits = [];
      let entry = { x: f32(line[0].x), z: f32(line[0].z) }, cur = null;
      for (let s = 1; s < line.length; s++) {
        const P = line[s - 1], Q = line[s], dx = Q.x - P.x, dz = Q.z - P.z, L = Math.hypot(dx, dz);
        if (L < 1e-6) continue;
        if (cur === null) cur = cellOf(P.x + (dx / L) * 1e-3, P.z + (dz / L) * 1e-3);
        const ts = [];
        for (const [p, d, o] of [[P.x, dx, minX], [P.z, dz, minZ]]) {
          if (Math.abs(d) < 1e-9) continue;
          const a = (Math.min(p, p + d) - o) / cell, b = (Math.max(p, p + d) - o) / cell;
          for (let g = Math.ceil(a); g <= Math.floor(b); g++) { const t = (o + g * cell - p) / d; if (t > 1e-7 && t < 1 - 1e-7) ts.push(t); }
        }
        ts.sort((a, b) => a - b);
        for (const t of ts) {
          const X = { x: f32(P.x + dx * t), z: f32(P.z + dz * t) }, next = cellOf(P.x + dx * (t + 1e-4 / L), P.z + dz * (t + 1e-4 / L));
          if (next === cur) continue;
          visits.push({ k: cur, a: entry, b: X });
          entry = X; cur = next;
        }
      }
      const last = line[line.length - 1];
      visits.push({ k: cur, a: entry, b: { x: f32(last.x), z: f32(last.z) } });
      // (a crossing within 0.15 m of a fine vertex on the edge slides off it; a chord within 0.1 m of a vertex inside the
      // cell slides its far end by 0.3 m along the edge)
      const slide = (p, by) => {
        const onX = Math.abs((p.x - minX) / cell - Math.round((p.x - minX) / cell)) < 1e-4, along = onX ? 'z' : 'x';
        p[along] = f32(p[along] + by);
      };
      for (const v of visits) for (const p of [v.a, v.b]) {
        const onX = Math.abs((p.x - minX) / cell - Math.round((p.x - minX) / cell)) < 1e-4, along = onX ? 'z' : 'x', o = along === 'x' ? minX : minZ;
        const g = Math.round((p[along] - o) / step) * step + o;
        if (Math.abs(p[along] - g) < 0.15) p[along] = f32(g + (p[along] >= g ? 0.15 : -0.15));
      }
      for (const v of visits) {
        for (const by of [0.3, -0.6]) {
          const L = Math.hypot(v.b.x - v.a.x, v.b.z - v.a.z);
          if (v.k < 0 || L < 0.3 || !lattice(v.k).some((p) => Math.abs(cross(v, p.x, p.z)) / L < 0.1)) break;
          slide(v.b, by);
        }
      }
      // the wall's top at each visit (its normal at the nearest point of the line, towards the top), and the sides of
      // the cell's vertices
      const valid = visits.map((v) => {
        const L = Math.hypot(v.b.x - v.a.x, v.b.z - v.a.z), there = cutCell.get(v.k);
        const why = L < 0.3 ? 'short' : blocked(v.k, WALL_LEVEL ? { a: v.a, b: v.b, nx: w.pts[0].nx, nz: w.pts[0].nz } : null, !!w.concrete) ? 'blocked' : there && there.chords.length >= 2 ? 'full' : there && there.chords.some((c) => c.w === w.id || crosses(c, v)) ? 'crossing' : '';
        if (DEBUG_AT && Math.hypot(v.a.x - DEBUG_AT[0], v.a.z - DEBUG_AT[1]) < DEBUG_AT[2]) console.log('wall cell', w.id, v.k, v.a.x.toFixed(1), v.a.z.toFixed(1), why || 'ok', 'kept', kept[v.k], 'rail', byRail[v.k]);
        if (why) return false;
        const mx = (v.a.x + v.b.x) / 2, mz = (v.a.z + v.b.z) / 2;
        let best = pts[0];
        for (const p of pts) if (Math.hypot(p.x - mx, p.z - mz) < Math.hypot(best.x - mx, best.z - mz)) best = p;
        const hx = w.kind === 'cut' ? best.nx : -best.nx, hz = w.kind === 'cut' ? best.nz : -best.nz;
        v.left = (v.b.x - v.a.x) * hz - (v.b.z - v.a.z) * hx > 0;
        v.sides = [];
        for (const p of lattice(v.k)) {
          const d = cross(v, p.x, p.z) / L;
          if (Math.abs(d) < 0.05) return false;
          v.sides.push([`${p.key}/${w.id}`, (d > 0) === v.left]);
        }
        return true;
      });
      // the runs of usable cells, each a wall of its own (a cell's sides checked against the wall's cells so far)
      let run = [], runSide = new Map();
      // (a forest road's: rubble stone, and the rock itself where it is cut in deep)
      const kind = w.concrete ? 0 : w.forest ? (w.kind === 'cut' && height(w) >= 3 ? 2 : 1) : w.kind === 'cut' && height(w) >= 4 && !visits.some((v) => v.k >= 0 && nearHouse[v.k]) ? 2 : height(w) < 2.5 ? 1 : 0;
      const flush = () => {
        if (run.length >= 2 || (run.length === 1 && Math.hypot(run[0].b.x - run[0].a.x, run[0].b.z - run[0].a.z) >= 6)) {
          const id = chains.length;
          chains.push({ id, wall: w, kind, cells: run });
          run.forEach((v, s) => {
            Object.assign(v, { id, seq: s, kind, w: w.id });
            if (!cutCell.has(v.k)) cutCell.set(v.k, { k: v.k, chords: [] });
            cutCell.get(v.k).chords.push(v);
          });
          for (const [key, high] of runSide) vertSide.set(key, high);
        }
        run = []; runSide = new Map();
      };
      visits.forEach((v, s) => {
        const side = (key) => (vertSide.has(key) ? vertSide.get(key) : runSide.get(key));
        if (valid[s] && v.sides.every(([key, high]) => side(key) === undefined || side(key) === high) && !run.some((r) => r.k === v.k)) {
          for (const [key, high] of v.sides) runSide.set(key, high);
          run.push(v);
        } else flush();
      });
      flush();
    }
    // The cells round a wall's are drawn fine (two rings: the vertices of the ring next to it move with the wall's sides)
    for (const k of cutCell.keys()) kept[k] = 0;
    for (const k of cutCell.keys()) {
      const ci = k % cols, cj = (k - ci) / cols;
      for (let dj = -WALL_RING; dj <= WALL_RING; dj++) for (let di = -WALL_RING; di <= WALL_RING; di++) {
        const c = (cj + dj) * cols + ci + di, x = minX + (ci + di + 0.5) * cell, z = minZ + (cj + dj + 0.5) * cell;
        if (!kept[c] && !candidate[c] && !inWater(x, z)) { candidate[c] = 1; wallCandidate[c] = 1; }
      }
    }
    const metres = chains.reduce((s, c) => s + c.cells.reduce((t, v) => t + Math.hypot(v.b.x - v.a.x, v.b.z - v.a.z), 0), 0);
    log(`street walls: ${walls.length} found (${walls.reduce((s, w) => s + w.length, 0).toFixed(0)} m), ${chains.length} cut into ${cutCell.size} cells (${metres.toFixed(0)} m, ${[...cutCell.values()].filter((c) => c.chords.length > 1).length} cells with two)`);
    if (process.env.TERRAIN_STAGES) fs.writeFileSync(path.join(process.env.TERRAIN_STAGES, 'walls.json'), JSON.stringify(chains.map((c) => ({ id: c.id, way: c.wall.way, kind: c.kind, wallKind: c.wall.kind, cells: c.cells.map((v) => [v.k, v.a.x, v.a.z, v.b.x, v.b.z, v.left]) }))));
  }
  const nearSeg = (map, x, z) => {
    const ci = Math.floor((x - minX) / cell), cj = Math.floor((z - minZ) / cell);
    let best = null;
    for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
      for (const sg of map.get((cj + dj) * cols + ci + di) || []) {
        const [ax, az, bx, bz] = sg, dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9;
        const f = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)), d = Math.hypot(ax + f * dx - x, az + f * dz - z);
        if (!best || d < best.d) best = { d, f, sg };
      }
    }
    return best;
  };
  // The fine vertices of the candidate cells (global fine coordinates I, J; key J * W + I)
  const W = (cols - 1) * R + 1;
  const verts = new Map(); // key -> { x, z, inside, target }
  // (the nearest carriageway of a street other than `skip`, within 3 cells: { d, half, bed, id } or null)
  const otherBed = (x, z, skip) => {
    const ci = Math.floor((x - minX) / cell), cj = Math.floor((z - minZ) / cell);
    let best = null;
    for (let dj = -3; dj <= 3; dj++) for (let di = -3; di <= 3; di++) {
      for (const [ax, az, bx, bz, ha, hb, half, id] of BED_SEGS.get((cj + dj) * cols + ci + di) || []) {
        if (id === skip) continue;
        const dx = bx - ax, dz = bz - az, f = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1e-9)));
        const d = Math.hypot(ax + f * dx - x, az + f * dz - z);
        if (!best || d - half < best.d - best.half) best = { d, half, bed: ha + (hb - ha) * f, id };
      }
    }
    return best;
  };
  // (the nearest forest road within its bank's reach: { over (m beyond its edge), bed })
  const forestBed = (x, z) => {
    const ci = Math.floor((x - minX) / cell), cj = Math.floor((z - minZ) / cell);
    let best = null;
    for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) for (const [ax, az, bx, bz, ha, hb, half, , forest] of BED_SEGS.get((cj + dj) * cols + ci + di) || []) {
      if (!forest) continue;
      const dx = bx - ax, dz = bz - az, f = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1e-9)));
      const over = Math.hypot(ax + f * dx - x, az + f * dz - z) - half;
      if (over <= FOREST_BED + FOREST_BANK && (!best || over < best.over)) best = { over, bed: ha + (hb - ha) * f, ux: dx / (Math.hypot(dx, dz) || 1), uz: dz / (Math.hypot(dx, dz) || 1) };
    }
    return best;
  };
  // (0 within FOREST_HOUSE m of a house, 1 from twice that on)
  const freeOfHouses = (x, z) => {
    for (const r of [FOREST_HOUSE / 3, (FOREST_HOUSE * 2) / 3, FOREST_HOUSE, FOREST_HOUSE * 1.33, FOREST_HOUSE * 1.67, FOREST_HOUSE * 2]) for (let q = 0; q < 12; q++) {
      if (inHouse(x + Math.cos((q * Math.PI) / 6) * r, z + Math.sin((q * Math.PI) / 6) * r)) return Math.max(0, (r - FOREST_HOUSE) / FOREST_HOUSE);
    }
    return 1;
  };
  const nearestBed = (x, z) => {
    const ci = Math.floor((x - minX) / cell), cj = Math.floor((z - minZ) / cell);
    let best = null;
    const under = [];
    for (let dj = -3; dj <= 3; dj++) for (let di = -3; di <= 3; di++) {
      for (const sg of BED_SEGS.get((cj + dj) * cols + ci + di) || []) {
        const [ax, az, bx, bz, ha, hb, half, id, forest] = sg, dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9;
        if (forest) continue;
        const f = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
        const fx = ax + f * dx, fz = az + f * dz, d = Math.hypot(fx - x, fz - z), bed = ha + (hb - ha) * f;
        if (d <= half + 1) under.push([bed, id]);
        if (!best || d - half < best.d - best.half) best = { d, half, bed, fx, fz, id };
      }
    }
    if (best) {
      let lo = Infinity, hi = -Infinity;
      for (const [bed] of under) { lo = Math.min(lo, bed); hi = Math.max(hi, bed); }
      best.conflict = hi - lo > 0.3;
    }
    return best;
  };
  let candidates = 0;
  for (let k = 0; k < n; k++) {
    if (!candidate[k]) continue;
    candidates++;
    const i = k % cols, j = (k - i) / cols;
    for (let b = 0; b <= R; b++) for (let a = 0; a <= R; a++) {
      const I = i * R + a, J = j * R + b, key = J * W + I;
      if (verts.has(key)) continue;
      const x = minX + I * step, z = minZ + J * step, coarse = surf(Q, x, z);
      const v = { x, z, coarse, inside: inHouse(x, z), target: coarse };
      if (!v.inside) {
        // (the model's ground here rather than the slope the 8 m surface draws from a node under a house: what the 8 m
        // sampling left out, over the streets' changes to it — by the houses; away from them the 8 m surface stays)
        const detail = model(x, z) - surf(MODEL, x, z);
        if (Number.isFinite(detail) && nearHouse[k]) v.target = coarse + detail;
        const s = nearestBed(x, z);
        // A forest road: its bed, FOREST_BED m beyond its edges (the triangles under the carriageway reach that far), and
        // over FOREST_BANK m the bank to the ground as surveyed. The streets it meets are laid over it below.
        // (within FOREST_HOUSE m of a house the ground it was built on, eased into; the same by the railway)
        const lane = nearHouse[k] || !Number.isFinite(detail) ? null : forestBed(x, z);
        if (lane) {
          const w = Math.max(0, Math.min(1, 1 - (lane.over - FOREST_BED) / FOREST_BANK)), rail = nearSeg(TRACK_SEGS, x, z), free = freeOfHouses(x, z) * offRuns(x, z, lane.ux, lane.uz) * (rail ? Math.max(0, Math.min(1, (rail.d - FOREST_RAIL) / 4)) : 1);
          v.target = coarse + (detail + (lane.bed - coarse - detail) * w) * free;
          if (w * free === 1) v.street = true;
        }
        // The street's level there: its bed (the smoothed profile the rounds above wanted, which the 8 m nodes held by
        // a house, a hairpin or their limit could not take), at most BED_OFF m off the 8 m surface; where carriageways
        // at different levels overlap, the 8 m surface
        const bedAt = (h, c) => (!STREETS || (s.conflict && !CONFLICT_NEAREST) || !Number.isFinite(h) ? c : Math.max(c - BED_OFF, Math.min(c + BED_OFF, h)));
        // (the sidewalk and forecourt: up to the houses SIDE m from the kerb; away from houses the verge, SIDE_OPEN m)
        const side = nearHouse[k] ? SIDE : SIDE_OPEN;
        if (s && s.d <= s.half + 0.3) { v.target = bedAt(s.bed, coarse); v.street = true; }
        else if (s && s.d <= s.half + side) {
          // (from the kerb: the carriageway's level there, and the model's fall from the kerb to the vertex)
          const kx = s.fx + ((x - s.fx) * s.half) / s.d, kz = s.fz + ((z - s.fz) * s.half) / s.d, kerb = surf(Q, kx, kz);
          const run = s.d - s.half, fall = Math.max(-FALL * run, Math.min(FALL * run, model(x, z) - model(kx, kz)));
          // (by the houses the sidewalk keeps the kerb's level of the 8 m surface, taking the street's bed only over
          // the first KERB_EASE m from the kerb: the houses stand at the foot it gives them)
          const ease = nearHouse[k] ? Math.max(0, 1 - run / KERB_EASE) : 1;
          const tA = kerb + (bedAt(s.bed, kerb) - kerb) * ease + fall, w = Math.max(0, Math.min(1, (s.half + side - s.d) / Math.min(FADE, side - VERGE)));
          if (Number.isFinite(tA)) v.target += (tA - v.target) * w;
          // (the verge's first VERGE m are the street's: an 8 m node there may follow it)
          if (CORNER_VERGE && run <= VERGE && Number.isFinite(tA)) v.street = true;
        }
        // In a river's channel: its bed (the smooth profile, falling all the way, that the 8 m nodes by the tracks and
        // the streets could not keep), and up the banks no higher than RIVER_BANK per metre from it; at most
        // RIVER_MAX_CUT m under the 8 m surface or down to the 2 m model's ground (no trench where the mapped line runs up
        // a bank; the gorge where the model has it), and not under
        // a carriageway nor by a track (TRACK_KEEP m of its centre line)
        // At a house's foot (WALL_KEEP m of its walls) the ground as the 8 m surface and the kerb gave it before the
        // streets' beds, the rails and the rivers came into the fine level: the houses built by hand stand on it
        if (nearHouse[k] && WALL_KEEP > 0 && [[WALL_KEEP, 0], [-WALL_KEEP, 0], [0, WALL_KEEP], [0, -WALL_KEEP]].some(([dx, dz]) => inHouse(x + dx, z + dz))) {
          let t = Number.isFinite(detail) ? coarse + detail : coarse;
          if (s && s.d <= s.half + 0.3) t = coarse;
          else if (s && s.d <= s.half + SIDE) {
            const kx = s.fx + ((x - s.fx) * s.half) / s.d, kz = s.fz + ((z - s.fz) * s.half) / s.d;
            const run = s.d - s.half, fall = Math.max(-FALL * run, Math.min(FALL * run, model(x, z) - model(kx, kz)));
            const tA = surf(Q, kx, kz) + fall, w = Math.max(0, Math.min(1, (s.half + SIDE - s.d) / FADE));
            if (Number.isFinite(tA)) t += (tA - t) * w;
          }
          v.target = t; v.street = false;
          verts.set(key, v);
          continue;
        }
        const tr = nearSeg(TRACK_SEGS, x, z);
        // (by a track: the ballast's level — where the river took an 8 m node beside it, or a street's bed met it)
        if (tr && tr.d < TRACK_KEEP && !onStreetUnderRail(x, z)) v.target = tr.sg[4] + (tr.sg[5] - tr.sg[4]) * tr.f;
        else if (RIVERS && !(s && s.d <= s.half + 0.3)) {
          const r = nearSeg(RIVER_SEGS, x, z);
          if (r && r.d <= r.sg[6] + RIVER_REACH) {
            const bed = r.sg[4] + (r.sg[5] - r.sg[4]) * r.f, bank = bed + Math.max(0, r.d - r.sg[6]) * RIVER_BANK;
            // (deeper only where the 2 m model's ground there lies deeper: a gorge narrower than the 8 m grid)
            const floor = Math.min(coarse - RIVER_MAX_CUT, model(x, z));
            // (and never steeper than STREET_BANK per metre down from a carriageway's edge: a street beside the river,
            // or at a bridge's head, keeps its verge)
            const verge = s && s.d > s.half ? bedAt(s.bed, coarse) - (s.d - s.half) * STREET_BANK : -Infinity;
            if (r.d <= r.sg[6]) v.target = Math.max(verge, Number.isFinite(floor) ? floor : coarse - RIVER_MAX_CUT, Math.min(coarse + RIVER_MAX_CUT, bed));
            else if (bank < v.target && !nearHouse[k]) v.target = Math.max(verge, Number.isFinite(floor) ? floor : coarse - RIVER_MAX_CUT, bank);
            v.river = true;
          }
        }
      }
      if (DEBUG_AT && Math.hypot(x - DEBUG_AT[0], z - DEBUG_AT[1]) < DEBUG_AT[2]) console.log('vertex', x.toFixed(0), z.toFixed(0), 'corner', I % R === 0 && J % R === 0, 'coarse', v.coarse.toFixed(2), 'target', v.target.toFixed(2), v.inside ? 'inside' : '', v.street ? 'street' : '', v.river ? 'river' : '', 'cell', candidate[k], nearHouse[k]);
      verts.set(key, v);
    }
  }
  // The walls' sides. The vertices near a wall (within WALL_NEAR m of its line, fading out by WALL_FADE m) lie on the
  // ground of their own side: the model's, read WALL_PUSH m clear of the wall's line at least (the 2 m model draws the
  // wall's step over a pixel or two), or a street's bed where a carriageway on that side runs by (the streets beyond
  // the wall left out: a field below a road on its wall does not rise to the road's kerb). A cell a wall runs through
  // also has the ground of its other regions at each of its vertices: across the walls between, the ground of the far
  // side as it lies at the wall's line by the vertex — that region's surface drawn on to the chord. At a wall's ends,
  // the two vertices of the edge it ends on keep their own ground across it (the wall comes down to nothing there, and
  // the cell beyond, drawn whole, meets it); so do the vertices by a track (its ballast's level, TRACK_KEEP).
  const cutBlocks = new Map(); // (cell -> per region the heights of its vertices)
  if (cutCell.size) {
    const chords = [...cutCell.values()].flatMap((c) => c.chords);
    for (const v of chords) {
      const dx = v.b.x - v.a.x, dz = v.b.z - v.a.z, L = Math.hypot(dx, dz);
      v.ux = dx / L; v.uz = dz / L; v.L = L;
      v.hx = v.left ? -v.uz : v.uz; v.hz = v.left ? v.ux : -v.ux;
    }
    const signed = (v, x, z) => (x - v.a.x) * v.hx + (z - v.a.z) * v.hz; // (> 0 on the top's side)
    // (the nearest carriageway whose nearest point passes `accept`)
    // (`highest`: of the streets whose verge, `reach` m past the kerb, takes the point in, the one with the highest bed —
    // on a wall's top, the street up there rather than the ramp below whose curve the chord's line runs on beside; only
    // by an underpass's ramp (within two cells): elsewhere a higher street nearby is no street of the wall's)
    // (the cells within two of an underpass's kept ones)
    const byUnderpass = new Uint8Array(underpassKept.length);
    for (let k = 0; k < underpassKept.length; k++) if (underpassKept[k]) {
      const ci = k % cols, cj = (k - ci) / cols;
      for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) if (ci + di >= 0 && ci + di < cols && cj + dj >= 0 && cj + dj < rows) byUnderpass[(cj + dj) * cols + ci + di] = 1;
    }
    const bedWhere = (x, z, accept, highest = false, reach = 0) => {
      const ci = Math.floor((x - minX) / cell), cj = Math.floor((z - minZ) / cell);
      let best = null, top = null;
      for (let dj = -3; dj <= 3; dj++) for (let di = -3; di <= 3; di++) {
        for (const sg of BED_SEGS.get((cj + dj) * cols + ci + di) || []) {
          const [ax, az, bx, bz, ha, hb, half] = sg, dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9;
          const f = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)), fx = ax + f * dx, fz = az + f * dz, d = Math.hypot(fx - x, fz - z);
          if (!accept(fx, fz)) continue;
          const bed = ha + (hb - ha) * f;
          if (!best || d - half < best.d - best.half) best = { d, half, bed };
          if (highest && d <= half + reach && (!top || bed > top.bed)) top = { d, half, bed };
        }
      }
      return top || best;
    };
    const sideGround = (x, z, high, v) => {
      const d = signed(v, x, z), want = high ? Math.max(d, WALL_PUSH) : Math.min(d, -WALL_PUSH);
      let g = model(x + v.hx * (want - d), z + v.hz * (want - d));
      // (at the foot, the lowest of the model's ground over the next WALL_FOOT m out: a bank the 2 m model spreads over a
      // few metres in front of the wall is the wall's, the ground before it lies level)
      // (only before a wall of some height: by a low one the model's ground there is the street's own, dips and all)
      if (!high && WALL_LEVEL && model(x + v.hx * (WALL_PUSH - d), z + v.hz * (WALL_PUSH - d)) - g >= WALL_FOOT_MIN) for (let o = 1; o <= WALL_FOOT; o++) {
        const m = model(x + v.hx * (want - o - d), z + v.hz * (want - o - d));
        if (m < g) g = m;
      }
      const s = bedWhere(x, z, (fx, fz) => signed(v, fx, fz) > 0 === high, high && WALL_LEVEL && !!byUnderpass[v.k], WALL_VERGE_TOP);
      if (s && Number.isFinite(s.bed)) {
        // (the bed as the street's own vertices have it: no further than BED_OFF from the 8 m surface)
        // (past the verge, on a wall's top, as the street laid it: the 8 m surface there is the bank's)
        const c = surf(Q, x, z), off = s.d > s.half + WALL_VERGE ? WALL_TOP_OFF : BED_OFF;
        s.bed = Math.max(c - off, Math.min(c + off, s.bed));
        // (level with it out to WALL_VERGE m past its edge — the strip between a street and its wall is the street's
        // verge, and a fine cell's 4 m triangles reach that far into the carriageway — then on to the model's ground)
        // (on the top's side further, WALL_VERGE_TOP: the strip between a wall and the street up on it is the street's
        // sidewalk and verge, level with it, not a bank of the 2 m model's rising to it — the Tanzbühlstrasse over the
        // Hofstrasse's ramp)
        const verge = high && WALL_LEVEL ? WALL_VERGE_TOP : WALL_VERGE;
        if (s.d <= s.half + verge || !Number.isFinite(g)) g = s.bed;
        else if (s.d <= s.half + verge + 3) g = s.bed + ((g - s.bed) * (s.d - s.half - verge)) / 3;
      }
      return g;
    };
    // (each vertex round the walls: the nearest chord)
    const nearChord = new Map();
    for (const v of chords) {
      const ci = v.k % cols, cj = (v.k - ci) / cols;
      for (let J = Math.max(0, (cj - 2) * R); J <= Math.min((rows - 1) * R, (cj + 3) * R); J++) for (let I = Math.max(0, (ci - 2) * R); I <= Math.min(W - 1, (ci + 3) * R); I++) {
        const key = J * W + I, x = minX + I * step, z = minZ + J * step;
        const t = Math.max(0, Math.min(v.L, (x - v.a.x) * v.ux + (z - v.a.z) * v.uz)), dist = Math.hypot(v.a.x + v.ux * t - x, v.a.z + v.uz * t - z);
        const o = nearChord.get(key);
        if (!o || dist < o.dist) nearChord.set(key, { v, dist });
      }
    }
    // (the ends' edges, per wall)
    const pinned = new Set(), pinnedAt = new Set();
    for (const c of chains) {
      for (const p of [c.cells[0].a, c.cells[c.cells.length - 1].b]) {
        const fx = (p.x - minX) / step, fz = (p.z - minZ) / step;
        const keys = Math.abs(fx / R - Math.round(fx / R)) < 1e-4 ? [Math.floor(fz) * W + Math.round(fx), (Math.floor(fz) + 1) * W + Math.round(fx)] : [Math.round(fz) * W + Math.floor(fx), Math.round(fz) * W + Math.floor(fx) + 1];
        for (const key of keys) { pinned.add(`${key}/${c.id}`); pinnedAt.add(key); }
      }
    }
    const byHouse = (x, z) => inHouse(x, z) || [0, 1, 2, 3, 4, 5, 6, 7].some((q) => [2, WALL_HOUSE / 2, WALL_HOUSE].some((r) => inHouse(x + r * Math.cos(q * Math.PI / 4), z + r * Math.sin(q * Math.PI / 4))));
    // (a vertex of a cell within a cell of a house's outline box: the ground the houses built by hand were fitted to)
    const houseCell = (key) => {
      const I = key % W, J = (key - I) / W;
      for (const j of [Math.floor((J - 1) / R), Math.floor(J / R)]) for (const i of [Math.floor((I - 1) / R), Math.floor(I / R)]) if (nearHouse[j * cols + i]) return true;
      return false;
    };
    let moved = 0;
    const lowSide = new Map();
    for (const [key, { v, dist }] of nearChord) {
      const vert = verts.get(key);
      // (not the two at a wall's end: the edge it ends on is drawn whole, and the cell beyond it, on to the street
      // that may run on past the wall, keeps the ground it had)
      if (!vert || vert.inside || pinnedAt.has(key)) continue;
      const known = vertSide.get(`${key}/${v.w}`), high = known !== undefined ? known : signed(v, vert.x, vert.z) > 0;
      const dbg = DEBUG_AT && Math.hypot(vert.x - DEBUG_AT[0], vert.z - DEBUG_AT[1]) < DEBUG_AT[2] ? (...a) => console.log('wall move', vert.x.toFixed(0), vert.z.toFixed(0), high ? 'high' : 'low', vert.target.toFixed(2), ...a) : () => {};
      // (nor a carriageway's own vertices on its side of the wall: they keep its bed as the streets laid it — but one
      // the bed's band reaches over the wall with lies on the far side's ground)
      if (vert.street) {
        const by = bedWhere(vert.x, vert.z, (fx, fz) => signed(v, fx, fz) > 0 === high);
        if (by && by.d <= by.half + 0.3) { dbg('street'); continue; }
      }
      // (nor by a house: the houses built by hand stand on the ground the streets left them, their floors, plinths and
      // balconies measured against it)
      else if (byHouse(vert.x, vert.z) || ((high || WALL_HOUSE_CELLS) && houseCell(key))) { dbg('house', byHouse(vert.x, vert.z)); continue; }
      // (off the wall's cells, only beside its line: beyond its end no chord parts the two sides, and the ground lifted
      // or lowered there would slope across the street that runs on past the wall)
      const along = (vert.x - v.a.x) * v.ux + (vert.z - v.a.z) * v.uz;
      if (known === undefined && (along < 0 || along > v.L)) { dbg('beyond'); continue; }
      const tr = nearSeg(TRACK_SEGS, vert.x, vert.z);
      vert.track = !!(tr && tr.d < TRACK_KEEP) && !onStreetUnderRail(vert.x, vert.z);
      const w = vert.track ? 0 : known !== undefined ? 1 : 1 - Math.max(0, Math.min(1, (dist - WALL_NEAR) / (WALL_FADE - WALL_NEAR)));
      const own = sideGround(vert.x, vert.z, high, v);
      { const bb = bedWhere(vert.x, vert.z, (fx, fz) => signed(v, fx, fz) > 0 === high, high && WALL_LEVEL, WALL_VERGE_TOP); dbg('to', own?.toFixed(2), 'w', w.toFixed(2), vert.track ? 'track' : '', 'bed', bb && `${bb.bed.toFixed(2)} d ${bb.d.toFixed(1)} half ${bb.half}`, 'surf', surf(Q, vert.x, vert.z).toFixed(2)); }
      if (w > 0 && Number.isFinite(own)) { vert.unwalled = vert.target; vert.target += (own - vert.target) * w; vert.wall = true; moved++; if (!high) lowSide.set(key, v); }
    }
    // (before a tall wall, the ground at its foot smoothed: the 2 m model's humps and pits there — the bank it spread
    // over the step, the plinths of the houses beyond — stood in a row of spikes along the face; only among the low
    // side's own vertices, FOOT_SMOOTH rounds, not where the wall stands less than FOOT_TALL m)
    {
      const FOOT_SMOOTH = 3, FOOT_TALL = 3, soft = [];
      for (const [key, v] of lowSide) {
        const vert = verts.get(key), wall = walls[v.w];
        if (!vert || vert.street || !wall || Math.max(...wall.pts.map((p) => p.top - p.foot)) < FOOT_TALL) continue;
        soft.push([key, vert]);
      }
      for (let it = 0; it < FOOT_SMOOTH; it++) {
        const next = soft.map(([key, vert]) => {
          let sum = vert.target * 2, c = 2;
          for (const k of [key - 1, key + 1, key - W, key + W]) { const o2 = verts.get(k); if (o2 && lowSide.has(k) && !o2.street && !o2.inside) { sum += o2.target; c++; } }
          return sum / c;
        });
        soft.forEach(([, vert], i) => { vert.target = next[i]; });
      }
    }
    // (under a rail bridge over a street: behind each abutment's face, over the block js/city-grid.js stands there, the
    // ground lies level with the block's top, the deck's underside, and falls from it as an embankment all round (filled
    // up to it, RAIL_OVERPASS.BANK); in front of the faces, the street's)
    for (const o of RAIL_OVERPASSES) {
      const S = RAIL_OVERPASS.DECK_HALF / Math.max(0.3, o.sin) + RAIL_OVERPASS.WING, wall = o.half + RAIL_OVERPASS.VERGE;
      const top = o.deck - RAIL_OVERPASS.SLAB - 0.05, R = S + wall + RAIL_OVERPASS.DEPTH + RAIL_OVERPASS.BANK;
      // (the street's level along its line, from its own vertices: the wing walls' ends stand END_H m over it)
      const line = [];
      for (const vert of verts.values()) {
        if (vert.inside || Math.abs(vert.x - o.x) > R || Math.abs(vert.z - o.z) > R) continue;
        const { s: a, v } = overpassFrame(o, vert.x, vert.z);
        if (Math.abs(v) <= o.half && Number.isFinite(vert.target)) line.push([a, vert.target]);
      }
      const roadAt = (a) => { let best = null; for (const p of line) if (!best || Math.abs(p[0] - a) < Math.abs(best[0] - a)) best = p; return best ? best[1] : top - 4; };
      // (the walls end on the edge of the cell their last chord crosses: as far out as they reach, per end)
      const ends = { [-1]: S + RAIL_OVERPASS.BANK, 1: S + RAIL_OVERPASS.BANK }, crown = { [-1]: 0, 1: 0 };
      for (const c of chains) {
        if (!c.wall.concrete || c.wall.way !== o.road.id) continue;
        for (const p of [c.cells[0].a, c.cells[c.cells.length - 1].b]) {
          const { s: a, v } = overpassFrame(o, p.x, p.z);
          if (Math.abs(v) < wall + 2 && Math.abs(a) < S + RAIL_OVERPASS.BANK + 2 * cell) ends[a < 0 ? -1 : 1] = Math.max(ends[a < 0 ? -1 : 1], Math.abs(a));
        }
      }
      for (const sg of [-1, 1]) crown[sg] = Math.min(top, roadAt(sg * ends[sg]) + RAIL_OVERPASS.END_H);
      // (the crown behind the faces: level with the blocks' tops over them, then down along the wing walls, parallel
      // to the embankment behind them, to END_H m over the street at their blunt ends; behind it all the ground lies
      // level DEPTH m back and falls BANK_SLOPE m a metre from there — past the walls' ends as steep, a cone to the
      // street's verge)
      const crownAt = (a) => {
        const sg = a < 0 ? -1 : 1, as = Math.abs(a);
        const END = ends[sg];
        return as <= S ? top : as <= END ? top + ((crown[sg] - top) * (as - S)) / (END - S) : crown[sg] - (as - END) * RAIL_OVERPASS.BANK_SLOPE;
      };
      for (const vert of verts.values()) {
        if (Math.abs(vert.x - o.x) > R || Math.abs(vert.z - o.z) > R) continue;
        const { s: a, v } = overpassFrame(o, vert.x, vert.z);
        // (the track's own bed off the deck, TRACK_HALF m either side of it: its laid level, ramped to the deck's ends —
        // not the blocks' tops nor the embankment falling from them, which dropped the rails 0.8 m off the deck's end;
        // nor a house's floor where a shed's outline reaches the track, its triangles dipping under the ballast)
        if (Math.abs(v) > wall) {
          const tr = nearSeg(TRACK_SEGS, vert.x, vert.z);
          // (on past the bed's last segment as far as the deck's round end, 3 m, where the rails come off it on to the
          // bed — not on under the span itself: there the ground stays below the deck)
          const [ax, az, bx, bz] = tr?.sg || [], L = Math.hypot(bx - ax, bz - az) || 1;
          const past = tr ? Math.max(-((vert.x - ax) * (bx - ax) + (vert.z - az) * (bz - az)) / L, ((vert.x - bx) * (bx - ax) + (vert.z - bz) * (bz - az)) / L) : 0;
          if (tr && tr.d < RAIL_OVERPASS.TRACK_HALF && past < 3.5) {
            if (Math.abs(a) <= ends[a < 0 ? -1 : 1] + cell && Math.abs(v) <= wall + RAIL_OVERPASS.DEPTH + RAIL_OVERPASS.BANK) vert.track = false;
            vert.target = tr.sg[4] + (tr.sg[5] - tr.sg[4]) * tr.f; vert.wall = true; vert.bed = true;
            continue;
          }
        }
        // (a house drawn into the street's corridor stands on its verge's level: not over the opening)
        if (vert.inside && Math.abs(v) >= wall - 0.05) continue;
        // (a vertex on the track's bed by the walls keeps its level but is a wall's like the others: the street's side of
        // a cell it is a corner of takes the street's ground across the wall, not the ballast's)
        if (Math.abs(a) <= ends[a < 0 ? -1 : 1] + cell && Math.abs(v) <= wall + RAIL_OVERPASS.DEPTH + RAIL_OVERPASS.BANK) vert.track = false;
        // (between the carriageway and the faces, along the walls: the street's verge, level with it — the 2 m model's
        // bank there would stand in the opening as a shard)
        if (Math.abs(v) < wall - 0.05) {
          const nb = vert.street ? nearestBed(vert.x, vert.z) : null;
          if (Math.abs(v) > o.half && Math.abs(a) <= ends[a < 0 ? -1 : 1] && !(nb && nb.id !== o.road.id && nb.d <= nb.half + 0.3)) {
            const r = roadAt(a);
            if (vert.target > r) { vert.target = r; vert.wall = true; vert.track = false; }
          }
          continue;
        }
        if (Math.abs(v) <= wall + 0.01) continue;
        // (past the walls' ends, beside the street out to PAST_V m behind their line: lowered to the street's level — no
        // wedge of embankment running down to the carriageway by the blunt end)
        if (Math.abs(a) > ends[a < 0 ? -1 : 1] - 0.01 && Math.abs(a) <= ends[a < 0 ? -1 : 1] + cell && Math.abs(v) <= wall + RAIL_OVERPASS.PAST_V && !vert.inside && !vert.street) {
          const r = roadAt(a) + 0.05;
          if (vert.target > r) { vert.target = r; vert.wall = true; vert.track = false; }
          continue;
        }
        const inBlock = Math.abs(a) <= S && Math.abs(v) <= wall + RAIL_OVERPASS.DEPTH;
        let h = crownAt(a) - Math.max(0, Math.abs(v) - wall - RAIL_OVERPASS.DEPTH) * RAIL_OVERPASS.BANK_SLOPE;
        // (not over another street's carriageway, a side road joining by the bridge: the embankment ends at its edge,
        // and falls to it as steep as all round — not a bank's crown beside the carriageway, its nodes dragging the
        // street's own triangles up into a hump — a fine cell's width beside it level with it: the ways RAIL_JOINED
        // eases down to it)
        if (!inBlock) {
          const ob = otherBed(vert.x, vert.z, o.road.id);
          if (vert.street && ob && ob.d <= ob.half + 0.3) continue;
          if (ob && RAIL_JOINED.get(o).has(ob.id)) h = Math.min(h, ob.bed + Math.max(0, ob.d - ob.half - cell / 2) * RAIL_OVERPASS.BANK_SLOPE);
        }
        if (inBlock || h > vert.target) { vert.target = h; vert.track = false; vert.wall = true; vert.crown = Math.abs(a) <= ends[a < 0 ? -1 : 1] + 0.01; }
      }
      // (and round it all, out to SMOOTH m off the crossing, the ground beside the street smoothed: the 2 m model's
      // humps and pits between the street's walls, the embankment and the track's bed — its 8 m nodes too — eased
      // into one surface; not the blocks' tops, the track's own bed, nor by a house)
      const SM = RAIL_OVERPASS.SMOOTH, soft = [];
      for (const [key, vert] of verts) {
        if (vert.inside || vert.street || Math.abs(vert.x - o.x) > SM || Math.abs(vert.z - o.z) > SM || Math.hypot(vert.x - o.x, vert.z - o.z) > SM) continue;
        const { s: a, v } = overpassFrame(o, vert.x, vert.z);
        if (Math.abs(v) <= wall + 0.5) continue;
        if (Math.abs(a) <= S + 0.01 && Math.abs(v) <= wall + RAIL_OVERPASS.DEPTH + 0.01) continue;
        if (vert.crown) continue; // (nor the crown behind the wing walls)
        const tr = nearSeg(TRACK_SEGS, vert.x, vert.z);
        if (tr && tr.d < RAIL_OVERPASS.TRACK_HALF) continue;
        if (inHouse(vert.x, vert.z) || [0, 1, 2, 3, 4, 5, 6, 7].some((q) => inHouse(vert.x + 3 * Math.cos(q * Math.PI / 4), vert.z + 3 * Math.sin(q * Math.PI / 4)))) continue;
        soft.push([key, vert]);
      }
      for (let it = 0; it < 4; it++) {
        const next = soft.map(([key, vert]) => {
          let sum = vert.target * 2, c = 2;
          for (const k of [key - 1, key + 1, key - W, key + W]) { const o2 = verts.get(k); if (o2 && !o2.inside && !o2.street) { sum += o2.target; c++; } }
          return sum / c;
        });
        soft.forEach(([, vert], i) => { vert.target = next[i]; vert.track = false; vert.wall = true; });
      }
    }
    // (the ground across the walls `flips` from a vertex: the nearer wall first)
    const across = new Map();
    // (whether `other` lies across a wall `flips` does not part from `vert`: then its target is no ground of vert's side)
    const flipsAny = (other, vert, flips) => chords.some((c) => !flips.includes(c) && c.k === flips[0].k && (signed(c, other.x, other.z) > 0) !== (signed(c, vert.x, vert.z) > 0));
    const acrossFrom = (key, vert, flips) => {
      const id = `${key}/${flips.map((c) => `${c.id}:${c.seq}`).join(',')}`;
      if (across.has(id)) return across.get(id);
      let x = vert.x, z = vert.z, last = null;
      if (!vert.track) {
        for (const c of [...flips].sort((p, q) => Math.abs(signed(p, x, z)) - Math.abs(signed(q, x, z)))) {
          if (pinned.has(`${key}/${c.id}`)) continue;
          const d = signed(c, x, z), to = d > 0 ? -0.01 : 0.01;
          x += c.hx * (to - d); z += c.hz * (to - d); last = c;
        }
      }
      // (the ground of the vertex straight across the wall on that side, as its own target: the region's surface runs on
      // level from it to the wall's line, no slope up the wall's foot nor down from its top; else the side's ground)
      let g = NaN;
      if (last && WALL_LEVEL) {
        const side = signed(last, x, z) > 0 ? 1 : -1;
        for (const o of [0.5, 1, 1.5]) {
          const px = x + last.hx * side * o * step, pz = z + last.hz * side * o * step, I = Math.round((px - minX) / step), J = Math.round((pz - minZ) / step);
          const other = verts.get(J * W + I);
          if (!other || other.inside || side * signed(last, other.x, other.z) < 0.3 || flipsAny(other, vert, flips)) continue;
          g = other.target; break;
        }
      }
      if (!Number.isFinite(g)) g = last ? sideGround(x, z, signed(last, x, z) > 0, last) : vert.target;
      const out = Number.isFinite(g) ? g : vert.target;
      across.set(id, out);
      return out;
    };
    for (const cut of cutCell.values()) {
      const i = cut.k % cols, j = (cut.k - i) / cols, regions = 1 << cut.chords.length, blocks = [];
      for (let g = 0; g < regions; g++) {
        const vals = new Float64Array(V * V);
        for (let b = 0; b <= R; b++) for (let a = 0; a <= R; a++) {
          const key = (j * R + b) * W + i * R + a, vert = verts.get(key);
          if (!vert) { vals[b * V + a] = NaN; continue; }
          const flips = cut.chords.filter((c, ci) => (((c.b.x - c.a.x) * (vert.z - c.a.z) - (c.b.z - c.a.z) * (vert.x - c.a.x) > 0) ? 1 : 0) !== ((g >> ci) & 1));
          // (a house's vertex too by a rail bridge's abutments: the street's side of the wall there is the street's)
          vals[b * V + a] = flips.length && (!vert.inside || underRailAbutments(vert.x, vert.z)) ? acrossFrom(key, vert, flips) : vert.target;
          if (DEBUG_AT && Math.hypot(vert.x - DEBUG_AT[0], vert.z - DEBUG_AT[1]) < DEBUG_AT[2]) console.log('wall vertex', vert.x.toFixed(0), vert.z.toFixed(0), 'cell', cut.k, 'region', g, flips.length ? `across ${flips.map((c) => c.id).join(',')}` : 'own', vals[b * V + a].toFixed(2));
        }
        blocks.push(vals);
      }
      cutBlocks.set(cut.k, blocks);
    }
    log(`street walls: ${moved} fine vertices on their side's ground`);
  }
  // The houses' vertices: the nearest vertex outside (ties: the lower), within FILL_REACH m (as it lay before a wall
  // moved it: a house up the slope from a wall keeps the ground it was fitted to)
  const reach = Math.ceil(FILL_REACH / step);
  // (not those on a track's bed by a rail bridge, which keep it: see RAIL_OVERPASS.TRACK_HALF above)
  for (const [key, v] of verts) {
    if (!v.inside || v.bed) continue;
    const I = key % W, J = (key - I) / W;
    let best = Infinity, h = v.coarse;
    for (let r = 1; r <= reach && r <= best + 1; r++) {
      for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
        const o = verts.get((J + dj) * W + I + di);
        if (!o || o.inside) continue;
        const d = Math.hypot(di, dj);
        const ot = o.unwalled ?? o.target;
        if (d < best - 1e-6) { best = d; h = ot; } else if (d < best + 1e-6) h = Math.min(h, ot);
      }
    }
    v.fill = h;
  }
  for (const v of verts.values()) if (v.inside && !v.bed) v.target = v.fill;
  // The cells where it pays, and a cell round them
  const pays = new Uint8Array(n), region = new Uint8Array(n);
  for (let k = 0; k < n; k++) {
    if (!candidate[k]) continue;
    const i = k % cols, j = (k - i) / cols;
    for (let b = 0; b <= R && !pays[k]; b++) for (let a = 0; a <= R; a++) {
      const v = verts.get((j * R + b) * W + i * R + a);
      if (!v.inside && Math.abs(v.target - v.coarse) >= PAYS) { pays[k] = 1; break; }
    }
  }
  // (the region as it would be without the walls: beyond the cells a wall's ground reaches, the cells it alone drew
  // in keep the 8 m surface)
  const regionBase = new Uint8Array(n);
  for (let k = 0; k < n; k++) {
    if (!pays[k] || wallCandidate[k]) continue;
    const i = k % cols, j = (k - i) / cols;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const c = k + dj * cols + di;
      if (i + di >= 0 && j + dj >= 0 && i + di < cols - 1 && j + dj < rows - 1 && candidate[c] && !wallCandidate[c]) regionBase[c] = 1;
    }
  }
  // (a wall's cells and the ring round them, whatever their vertices move)
  for (const k of cutCell.keys()) for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if (candidate[k + dj * cols + di]) pays[k + dj * cols + di] = 1;
  for (let k = 0; k < n; k++) {
    if (!pays[k]) continue;
    const i = k % cols, j = (k - i) / cols;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const c = k + dj * cols + di;
      if (i + di >= 0 && j + dj >= 0 && i + di < cols - 1 && j + dj < rows - 1 && candidate[c]) region[c] = 1;
    }
  }
  // Residuals: zero on the region's border, on the coarse nodes and on the chunks' lines, quantized
  // (an 8 m node only under a carriageway or in a river, never at a house's foot: the houses built by hand stand on
  // the 8 m surface there)
  const cornerMoves = (v) => !!v && !v.inside && (v.street || v.river || v.wall);
  // (a cell's corners too, once every cell round the node is in the region: there the node is drawn as one of the fine
  // vertices, so a carriageway's node held by a house or a hairpin on the 8 m grid still lies on the street's bed)
  // (`at`: the height wanted, the vertex's target by default; a wall's cut cells their two sides' too)
  const residualAt = (I, J, at = (v) => v.target) => {
    if (I % R === 0 && J % R === 0 && !(CORNERS && cornerMoves(verts.get(J * W + I)))) return 0;
    if (I % (CHUNK_LINE * R) === 0 || J % (CHUNK_LINE * R) === 0) return 0;
    // (every cell holding the vertex must be in the region)
    const i0 = Math.floor((I - 1) / R), i1 = Math.floor(I / R), j0 = Math.floor((J - 1) / R), j1 = Math.floor(J / R);
    let base = true, cut = false;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      if (!region[j * cols + i]) return 0;
      if (!regionBase[j * cols + i]) base = false;
      if (cutCell.has(j * cols + i)) cut = true;
    }
    const v = verts.get(J * W + I);
    if (!base && !cut && !v.wall) return 0;
    const r = at(v) - v.coarse;
    return Math.abs(r) < QUANTUM || !Number.isFinite(r) ? 0 : Math.max(-327, Math.min(327, r));
  };
  const cells = [], res = [];
  let most = 0;
  for (let k = 0; k < n; k++) {
    if (!region[k]) continue;
    const i = k % cols, j = (k - i) / cols, block = new Int16Array(V * V);
    let any = false;
    for (let b = 0; b <= R; b++) for (let a = 0; a <= R; a++) {
      const r = residualAt(i * R + a, j * R + b);
      block[b * V + a] = Math.round(r * 100);
      if (block[b * V + a]) { any = true; most = Math.max(most, Math.abs(r)); }
    }
    if (any || cutCell.has(k)) { cells.push(k); res.push(block); }
  }
  const residuals = new Int16Array(cells.length * V * V);
  res.forEach((b, c) => residuals.set(b, c * V * V));
  log(`fine level: ${cells.length} cells at ${step} m (of ${candidates} candidates near houses, ${pays.reduce((s, p) => s + p, 0)} paying), largest residual ${most.toFixed(1)} m, ${((10 + cells.length * (4 + V * V * 2)) / 1024).toFixed(0)} KB`);
  // The walls' cells: a surface per region
  const cuts = [...cutCell.values()].sort((a, b) => a.k - b.k).map((c) => {
    const i = c.k % cols, j = (c.k - i) / cols, blocks = cutBlocks.get(c.k), out = new Int16Array((V * V) << c.chords.length);
    blocks.forEach((vals, g) => {
      for (let b = 0; b <= R; b++) for (let a = 0; a <= R; a++) out[g * V * V + b * V + a] = Math.round(residualAt(i * R + a, j * R + b, (v) => (Number.isFinite(vals[b * V + a]) ? vals[b * V + a] : v.target)) * 100);
    });
    return { k: c.k, chords: c.chords.map((v) => ({ ax: v.a.x, az: v.a.z, bx: v.b.x, bz: v.b.z, wall: v.id, seq: v.seq, left: v.left, kind: v.kind })), blocks: out };
  });
  return { R, cells, residuals, cuts };
}
