// tools/terrain-file.mjs — what the steps over the finished terrain (tools/build-channels.mjs, tools/smooth-teeth.mjs) share:
// swisstopo's 2 m model from the local cache, and the terrain file (data/davos-terrain.bin) read for editing and written
// back, section by section as js/terrain-grid.js parseTerrain reads it.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fromArrayBuffer } from 'geotiff';
import { FRAME, FIELD, FIELDS, inMap } from '../js/davos-frame.js';
import { parseTerrain, plainHeight, storedNodes, cellOn, WALL_KINDS } from '../js/terrain-grid.js';
import { heightAround } from '../js/terrain-around.js';
import { encodeChannels, makeChannel } from '../js/channels.js';

const DIR = path.dirname(fileURLToPath(import.meta.url)), CACHE = path.join(DIR, 'data', 'cache', 'swissalti3d');

// --- The 2 m model (tools/data/cache/swissalti3d, the latest flight of each kilometre) ---------------------------------------
const TILES = new Map(), loaded = new Map();
{
  const latest = new Map();
  for (const f of fs.existsSync(CACHE) ? fs.readdirSync(CACHE) : []) { const m = /_(\d{4})_(\d{4})-(\d{4})_/.exec(f); if (m && (!latest.has(`${m[2]}-${m[3]}`) || latest.get(`${m[2]}-${m[3]}`).year < +m[1])) latest.set(`${m[2]}-${m[3]}`, { f, year: +m[1] }); }
  for (const [k, { f }] of latest) TILES.set(k, f);
}
/** Loads the model's tiles over a box of the world, before model() is asked there */
export async function loadModel(x0, x1, z0, z1) {
  for (let e = Math.floor((x0 + FRAME.E0 - 3) / 1000); e <= Math.floor((x1 + FRAME.E0 + 3) / 1000); e++) for (let n = Math.floor((FRAME.N0 - z1 - 3) / 1000); n <= Math.floor((FRAME.N0 - z0 + 3) / 1000); n++) {
    const k = e * 10000 + n;
    if (loaded.has(k)) continue;
    const f = TILES.get(`${e}-${n}`);
    if (!f) { loaded.set(k, null); continue; }
    const b = fs.readFileSync(path.join(CACHE, f)), image = await (await fromArrayBuffer(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))).getImage();
    loaded.set(k, { w: image.getWidth(), h: image.getHeight(), d: (await image.readRasters())[0], nodata: image.getGDALNoData() });
  }
}
function pixel(e, n) {
  const E = Math.floor(e / 1000), N = Math.floor(n / 1000), t = loaded.get(E * 10000 + N);
  if (!t) return NaN;
  const i = Math.floor((e - E * 1000) / 1000 * t.w), j = Math.min(t.h - 1, Math.floor((N * 1000 + 1000 - n) / 1000 * t.h)), v = t.d[j * t.w + i];
  return v === t.nodata || v < -1000 ? NaN : v;
}
/** The model's height at a world point, over FRAME.H0, bilinear between its pixels (NaN off it) */
export function model(x, z) {
  const e = FRAME.E0 + x, n = FRAME.N0 - z, e0 = Math.floor((e - 1) / 2) * 2 + 1, n0 = Math.floor((n - 1) / 2) * 2 + 1, u = (e - e0) / 2, v = (n - n0) / 2;
  return (pixel(e0, n0) * (1 - u) + pixel(e0 + 2, n0) * u) * (1 - v) + (pixel(e0, n0 + 2) * (1 - u) + pixel(e0 + 2, n0 + 2) * u) * v - FRAME.H0;
}

// --- The terrain file ----------------------------------------------------------------------------------------------------------
/** A terrain file for editing: { raw (its bytes), grid (js/terrain-grid.js, its heights and residuals to be changed in place) } */
export function readTerrain(file) {
  const raw = fs.readFileSync(file);
  return { raw, grid: parseTerrain(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)) };
}
/** The game's ground for reading heights only: data/davos-terrain.bin with the relief of data/davos-surroundings.bin off the mapped fields */
export function gameGround() {
  const bytes = (f) => { const b = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data', f)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
  const grid = parseTerrain(bytes('davos-terrain.bin'));
  grid.around = heightAround(grid, bytes('davos-surroundings.bin'), (x, z) => plainHeight(grid, x, z));
  grid.aroundCell = 64;
  return grid;
}
/** The mapped fields (js/davos-frame.js FIELDS) as js/terrain-grid.js grid.fields has them */
export const mapFields = () => ({ n: FIELD / FRAME.terrainCell, nx: FIELDS[0].length, nz: FIELDS.length, on: Uint8Array.from(FIELDS.join(''), (c) => +(c === '#')) });
/**
 * `grid` with the mapped fields only, as the game has it: its fine cells and cuts off them dropped, its channels ended there
 * (the build works on the whole rectangle, this is its last step). Returns the channels.
 */
export function keepFields(grid, channels) {
  grid.fields = mapFields();
  const { cols, fine } = grid, on = (k) => cellOn(grid, k % cols, Math.floor(k / cols));
  for (const k of [...fine.slot.keys()]) if (!on(k)) { fine.slot.delete(k); fine.mask[k >> 3] &= ~(1 << (k & 7)); fine.cuts?.delete(k); }
  const out = [];
  for (const c of channels || []) {
    const inside = Array.from({ length: c.n }, (_, i) => inMap(c.x[i], c.z[i]));
    for (let i = 0; i < c.n; i++) {
      if (!inside[i]) continue;
      let e = i;
      while (e + 1 < c.n && inside[e + 1]) e++;
      if (e - i >= 2) {
        const d = makeChannel(e - i + 1, c.tier, c.flags);
        for (const f of Object.keys(d)) if (ArrayBuffer.isView(d[f])) d[f].set(c[f].subarray(i, e + 1));
        out.push(d);
      }
      i = e;
    }
  }
  return channels ? out : null;
}
// (the heights with their header: every node, or with fields theirs only, js/terrain-grid.js parseTerrain)
function heightBytes(raw, { cols, rows, heights, fields }) {
  const head = Buffer.from(raw.subarray(0, 24)), at = (h) => Math.round(h / 0.1);
  head.write(fields ? 'ZTR2' : 'ZTR1', 0, 'ascii');
  if (!fields) return [head, Buffer.from(Int16Array.from(heights, at).buffer)];
  const f = Buffer.alloc(6 + fields.on.length + (fields.on.length & 1)), H = [];
  f.writeUInt16LE(fields.n, 0); f.writeUInt16LE(fields.nx, 2); f.writeUInt16LE(fields.nz, 4); f.set(fields.on, 6);
  storedNodes(fields, cols, rows, (k0, k1) => { for (let k = k0; k < k1; k++) H.push(at(heights[k])); });
  return [head, f, Buffer.from(Int16Array.from(H).buffer)];
}
/** The bytes of `grid` as a terrain file (`raw`: the file it came from, for its header; `channels`: js/channels.js, or null) */
export function terrainBytes(raw, grid, channels) {
  const { fine } = grid, R = fine.R, out = heightBytes(raw, grid);
  const cells = [...fine.slot.keys()], head = Buffer.alloc(10), VV = (R + 1) * (R + 1);
  head.write('FIN1', 0, 'ascii'); head.writeUInt16LE(R, 4); head.writeUInt32LE(cells.length, 6);
  const res = new Int16Array(cells.length * VV);
  cells.forEach((k, m) => { const o = fine.slot.get(k); for (let v = 0; v < VV; v++) res[m * VV + v] = Math.round(fine.res[o + v] * 100); });
  out.push(head, Buffer.from(Uint32Array.from(cells).buffer), Buffer.from(res.buffer));
  if (fine.cuts?.size) {
    const h = Buffer.alloc(8); h.write('CUT2', 0, 'ascii'); h.writeUInt32LE(fine.cuts.size, 4); out.push(h);
    for (const c of fine.cuts.values()) {
      const m = c.chords.length, b = Buffer.alloc(5 + m * 20 + 1 + (VV << m) * 2);
      b.writeUInt32LE(c.k, 0); b.writeUInt8(m, 4);
      let kinds = 0;
      c.chords.forEach((ch, i) => { const o = 5 + i * 20; b.writeFloatLE(ch.ax, o); b.writeFloatLE(ch.az, o + 4); b.writeFloatLE(ch.bx, o + 8); b.writeFloatLE(ch.bz, o + 12); b.writeUInt16LE(ch.wall, o + 16); b.writeUInt16LE(ch.seq | (ch.left ? 0x4000 : 0), o + 18); kinds |= WALL_KINDS.indexOf(ch.kind) << (i * 2); });
      b.writeUInt8(kinds, 5 + m * 20);
      for (let v = 0; v < VV << m; v++) b.writeInt16LE(Math.round(fine.cutRes[c.at + v] * 100), 6 + m * 20 + v * 2);
      out.push(b);
    }
  }
  if (channels) out.push(Buffer.from(encodeChannels(channels)));
  return Buffer.concat(out);
}
