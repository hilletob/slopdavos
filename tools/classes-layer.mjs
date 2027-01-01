// tools/classes-layer.mjs — layer `classes` of tools/trace-ground.mjs: the town's open ground (what lies between the
// streets, the houses and the car parks, which are drawn as solids and overlays already) read from the local
// high-resolution orthophotos (data/hires/swissimage/, 0.25 m on the valley floor: npm run data:hires) by
// tools/ground-cover.mjs, into data/ground-classes/<tile>.webp. One picture per orthophoto tile, three stacked:
//   s × s   how hard the ground is (grey; the border between lawn and paving where it is half way)
//   s × s   what it is within that (grey: natural ground shrub – lawn – earth, hard ground asphalt – paving)
//   t × t   the natural ground's own colour, read at 2 m a pixel, without the photo's shadows, cars and roofs; written at
//           1 m, drawn at 2 m again (WebP's blocks of 8 and 16 pixels showed as squares in the lawns)
// js/swissimage.js draws a tile's chunk from it (js/ground-kinds.js groundCover) instead of the photograph
// (QUALITY.groundClasses). A shadow is not a class: the game casts its own, so the shade in the photo goes to the ground
// it falls on. Towards tiles without a picture the ground turns to the photo's own colour over the last FADE metres.
// Which tiles: every one of the 0.25 m floor with a house, the 0.5 m ones with minBuildings, and what lies between them
// (tools/data/ground-overrides.json `classes`).
// Afterwards: node tools/cover-edges.mjs (the pictures' edges towards the plain aerial picture).
// usage: node tools/trace-ground.mjs --layer classes [--only 704-576,768-640] [--review <folder>]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import sharp from 'sharp';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { PARKING_DATA } from '../js/parking-data.js';
import { STREAMS } from '../js/streams-data.js';
import { parseTerrain, gridHeight } from '../js/terrain-grid.js';
import { readCover, linearToSrgb, boxMean } from './ground-cover.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(DIR, '..');
const CONF = JSON.parse(fs.readFileSync(path.join(DIR, 'data', 'ground-overrides.json'), 'utf8')).classes;
const HIRES = path.join(ROOT, 'data', 'hires', 'swissimage');
const OUT = process.env.CLASSES_OUT || path.join(ROOT, 'data', 'ground-classes'); // (CLASSES_OUT: for a trial)
const PAD = 40, FADE = 90, TINT = 2, TINT_OUT = 1, QUALITY = 80; // (m: read beyond a tile; the outer edge's blend; a tint pixel read and written; WebP)
const STEEP = Math.tan(20 * Math.PI / 180), STEEPEST = Math.tan(28 * Math.PI / 180); // (no paving on steeper ground, streets and car parks apart: in the open, by a house)
const nameOf = (t) => t.f; // (<i0>-<j0>.webp, as the photo's)
const index = JSON.parse(fs.readFileSync(path.join(HIRES, 'index.json'), 'utf8'));
const M = index.margin, core = (t) => [t.x0 + M, t.z0 + M, t.x1 - M, t.z1 - M];
const byCell = new Map(index.tiles.map((t) => [`${t.i0}/${t.j0}`, t]));
const fieldRes = (t) => Math.max(0.5, t.res * 2); // (0.5 m from the 0.25 m photo, 1 m from the 0.5 m one)

/** The tiles whose ground is read: by their houses, then the holes and notches between them */
export function chosenTiles(conf = CONF) {
  const houses = new Map();
  for (const b of DAVOS_DATA.buildings) {
    const x = b.ring[0], z = b.ring[1], i = Math.floor((x - index.tiles[0].x0 - M) / 512) * 64, j = Math.floor((z - index.tiles[0].z0 - M) / 512) * 64;
    houses.set(`${i}/${j}`, (houses.get(`${i}/${j}`) || 0) + 1);
  }
  const want = new Set(index.tiles.filter((t) => { const n = houses.get(`${t.i0}/${t.j0}`) || 0; return t.res <= 0.25 ? n >= (conf.minBuildingsFloor ?? 1) : t.res <= 0.5 && n >= (conf.minBuildings ?? 3); }).map((t) => `${t.i0}/${t.j0}`));
  for (let round = 0; round < 2; round++) for (const t of index.tiles) {
    const k = `${t.i0}/${t.j0}`;
    if (want.has(k) || t.res > 0.5) continue;
    const near = [[64, 0], [-64, 0], [0, 64], [0, -64]].filter(([a, b]) => want.has(`${t.i0 + a}/${t.j0 + b}`)).length;
    if (near >= 3) want.add(k);
  }
  // (the phone draws 2 × 2 tiles as one chunk, from their ground cover only if all four have one: js/quality.js terrainChunk)
  const fours = new Map();
  for (const t of index.tiles) { const k = `${t.i0 >> 7}/${t.j0 >> 7}`; fours.set(k, [...(fours.get(k) || []), t]); }
  for (const four of fours.values()) if (four.filter((t) => want.has(`${t.i0}/${t.j0}`)).length >= 2 && four.every((t) => t.res <= 0.5)) for (const t of four) want.add(`${t.i0}/${t.j0}`);
  return index.tiles.filter((t) => want.has(`${t.i0}/${t.j0}`));
}

// --- The relief ----------------------------------------------------------------------------------------------------------
let relief = null;
const heightAt = (x, z) => { relief ??= parseTerrain(Uint8Array.from(fs.readFileSync(path.join(ROOT, 'data', 'davos-terrain.bin'))).buffer); return gridHeight(relief, x, z); };
/** How high a bridge stands (m): the deck, straight between its ends, over the deepest ground below it */
function bridgeHeight(p) {
  const n = p.length, a = heightAt(p[0], p[1]), b = heightAt(p[n - 2], p[n - 1]), L = [0];
  for (let i = 2; i < n; i += 2) L.push(L.at(-1) + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]));
  let h = 0;
  for (let i = 2; i < n; i += 2) for (let k = 0; k <= 8; k++) {
    const t = k / 8, s = L[i / 2 - 1] + (L[i / 2] - L[i / 2 - 1]) * t;
    h = Math.max(h, a + (b - a) * s / (L.at(-1) || 1) - heightAt(p[i - 2] + (p[i] - p[i - 2]) * t, p[i - 1] + (p[i + 1] - p[i - 1]) * t));
  }
  return h;
}

// --- One tile ----------------------------------------------------------------------------------------------------------
const boxOf = (a) => { const b = [Infinity, Infinity, -Infinity, -Infinity]; for (let i = 0; i < a.length; i += 2) { b[0] = Math.min(b[0], a[i]); b[1] = Math.min(b[1], a[i + 1]); b[2] = Math.max(b[2], a[i]); b[3] = Math.max(b[3], a[i + 1]); } return b; };
const overlaps = (a, b, p = 0) => a[0] - p < b[2] && a[2] + p > b[0] && a[1] - p < b[3] && a[3] + p > b[1];
const decoded = new Map(); // (the last few photographs, for the neighbours' strips)
async function photo(t) {
  if (!decoded.has(t.f)) {
    if (decoded.size > 9) decoded.delete(decoded.keys().next().value);
    decoded.set(t.f, await sharp(path.join(HIRES, t.f)).removeAlpha().raw().toBuffer({ resolveWithObject: true }));
  }
  return decoded.get(t.f);
}
async function readTile(t, chosen, review) {
  const res = Math.min(0.5, t.res), box = [t.x0 - PAD, t.z0 - PAD, t.x1 + PAD, t.z1 + PAD];
  const W = Math.round((box[2] - box[0]) / res), H = Math.round((box[3] - box[1]) / res), rgb = new Uint8Array(W * H * 3).fill(110);
  for (const n of index.tiles) {
    const whole = n === t ? [n.x0, n.z0, n.x1, n.z1] : [n.x0, n.z0, n.x1, n.z1], c = core(n);
    if (!overlaps(c, box) && !overlaps(whole, box)) continue;
    const { data, info } = await photo(n), nr = (n.x1 - n.x0) / info.width;
    // (each photograph over its own core; at the map's edge its margin too)
    const has = (dx, dz) => byCell.has(`${n.i0 + dx}/${n.j0 + dz}`);
    const x0 = has(-64, 0) ? c[0] : n.x0, x1 = has(64, 0) ? c[2] : n.x1, z0 = has(0, -64) ? c[1] : n.z0, z1 = has(0, 64) ? c[3] : n.z1;
    for (let y = Math.max(0, Math.round((z0 - box[1]) / res)); y < Math.min(H, Math.round((z1 - box[1]) / res)); y++) {
      const sy = Math.min(info.height - 1, Math.floor((box[1] + (y + 0.5) * res - n.z0) / nr));
      for (let x = Math.max(0, Math.round((x0 - box[0]) / res)); x < Math.min(W, Math.round((x1 - box[0]) / res)); x++) {
        const s = (sy * info.width + Math.min(info.width - 1, Math.floor((box[0] + (x + 0.5) * res - n.x0) / nr))) * 3, d = (y * W + x) * 3;
        rgb[d] = data[s]; rgb[d + 1] = data[s + 1]; rgb[d + 2] = data[s + 2];
      }
    }
  }
  const px = (a) => { const out = new Float32Array(a.length); for (let i = 0; i < a.length; i += 2) { out[i] = (a[i] - box[0]) / res; out[i + 1] = (a[i + 1] - box[1]) / res; } return out; };
  const near = (a, p) => overlaps(boxOf(a), box, p);
  const buildings = DAVOS_DATA.buildings.filter((b) => near(b.ring, 2)).map((b) => px(b.ring));
  const WALKS = new Set(['footway', 'path', 'track', 'cycleway', 'steps']);
  const streets = [], walks = [], rails = [], bridges = [], sealed = [];
  const bridge = (r, half) => { const h = bridgeHeight(r.pts); bridges.push({ pts: px(r.pts), half: half / res, reach: (h > 6 ? 10 + h * 0.6 : 0) / res }); };
  for (const r of DAVOS_DATA.roads) {
    if (r.tunnel || !near(r.pts, r.bridge ? 80 : 12)) continue;
    const side = r.sidewalk ? Math.max(r.sidewalk[0] || 0, r.sidewalk[1] || 0) : 0, half = (r.width || 3) / 2 + side;
    if (r.bridge) { bridge(r, half); continue; }
    const way = { pts: px(r.pts), half: half / res };
    (WALKS.has(r.kind) ? walks : streets).push(way);
    if (!WALKS.has(r.kind) || (r.kind === 'track' && /^p/.test(r.surface ?? r.sf ?? ''))) sealed.push(way);
  }
  for (const r of DAVOS_DATA.railways) if (!r.tunnel && near(r.pts, r.bridge ? 80 : 12)) { if (r.bridge) bridge(r, 2); else rails.push({ pts: px(r.pts), half: 1.6 / res }); }
  // (the slope over 16 m, every 4 m, and between: a yard's wall alone makes no slope)
  const steep = new Uint8Array(W * H), sw = Math.ceil((box[2] - box[0]) / 4) + 1, sh = Math.ceil((box[3] - box[1]) / 4) + 1, slope = new Float32Array(sw * sh);
  for (let k = 0; k < slope.length; k++) {
    const x = box[0] + (k % sw) * 4, z = box[1] + Math.floor(k / sw) * 4;
    slope[k] = Math.hypot(heightAt(x + 8, z) - heightAt(x - 8, z), heightAt(x, z + 8) - heightAt(x, z - 8)) / 16;
  }
  const even = boxMean(slope, sw, sh, 1);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x * res / 4, v = y * res / 4, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * sw + i;
    const slant = (even[k] * (1 - a) + even[k + 1] * a) * (1 - b) + (even[k + sw] * (1 - a) + even[k + sw + 1] * a) * b;
    steep[y * W + x] = slant > STEEPEST ? 2 : slant > STEEP ? 1 : 0;
  }
  const lots = PARKING_DATA.filter((l) => l.kind === 'surface' && near(l.ring, 0)).map((l) => px(l.ring));
  const water = DAVOS_DATA.water.filter((w) => near(w.ring, 0)).map((w) => px(w.ring));
  const streams = STREAMS.streams.filter((q) => near(q.pts, 8)).map((q) => ({ pts: px(q.pts), half: ((q.width || 2) / 2 + 1.5) / res }));
  // the outer edge: 0 at the border of a tile without a picture, 1 FADE metres inside
  const bare = [];
  for (let dj = -64; dj <= 64; dj += 64) for (let di = -64; di <= 64; di += 64) {
    const k = `${t.i0 + di}/${t.j0 + dj}`;
    if (!chosen.has(k)) { const c = core(t), w = 512; bare.push([c[0] + di / 64 * w, c[1] + dj / 64 * w, c[2] + di / 64 * w, c[3] + dj / 64 * w]); }
  }
  let fade = null;
  if (bare.length) {
    fade = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const wx = box[0] + (x + 0.5) * res, wz = box[1] + (y + 0.5) * res;
      let d = FADE;
      for (const b of bare) d = Math.min(d, Math.hypot(Math.max(b[0] - wx, 0, wx - b[2]), Math.max(b[1] - wz, 0, wz - b[3])));
      fade[y * W + x] = d / FADE;
    }
  }
  const tintStep = Math.round(TINT / res);
  const cover = readCover({ rgb, W, H, res, buildings, streets, walks, lots, water, streams, rails, bridges, sealed, steep, fade, tintStep });
  // --- stacked and written
  const fr = fieldRes(t), s = Math.round((t.x1 - t.x0) / fr), ts = Math.round((t.x1 - t.x0) / TINT_OUT), k = Math.round(fr / res), o = Math.round(PAD / res);
  const out = Buffer.alloc(s * (2 * s + ts) * 3, 128);
  for (const [n, f] of [[0, cover.hard], [1, cover.detail]]) for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    let a = 0;
    for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) a += f[(o + y * k + j) * W + o + x * k + i];
    out.fill(Math.max(0, Math.min(255, Math.round(a / (k * k) * 255))), ((n * s + y) * s + x) * 3, ((n * s + y) * s + x) * 3 + 3);
  }
  for (let y = 0; y < ts; y++) for (let x = 0; x < ts; x++) {
    const u = (PAD + (x + 0.5) * TINT_OUT) / TINT - 0.5, v = (PAD + (y + 0.5) * TINT_OUT) / TINT - 0.5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
    for (let c = 0; c < 3; c++) {
      const at = (dx, dy) => cover.tint[((j + dy) * cover.tw + i + dx) * 3 + c];
      out[((2 * s + y) * s + x) * 3 + c] = linearToSrgb((at(0, 0) * (1 - a) + at(1, 0) * a) * (1 - b) + (at(0, 1) * (1 - a) + at(1, 1) * a) * b);
    }
  }
  await sharp(out, { raw: { width: s, height: 2 * s + ts, channels: 3 } }).webp({ quality: QUALITY, smartSubsample: true, effort: 5 }).toFile(path.join(OUT, nameOf(t)));
  if (review) {
    // beside each other: the photo, and the cover in plain colours
    const pic = Buffer.alloc(W * 2 * H * 3), mix = (a, b, q) => a + (b - a) * q, ASPHALT = [62, 64, 68], PAVING = [140, 139, 135];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, d = (y * W * 2 + x) * 3, e = d + W * 3, h = Math.max(0, Math.min(1, (cover.hard[i] - 0.45) * 10));
      const ti = (Math.min(cover.th - 1, (y / tintStep) | 0) * cover.tw + Math.min(cover.tw - 1, (x / tintStep) | 0)) * 3, pv = Math.min(1, cover.detail[i] * 2);
      for (let c = 0; c < 3; c++) {
        pic[d + c] = rgb[i * 3 + c];
        pic[e + c] = mix(linearToSrgb(cover.tint[ti + c]), mix(ASPHALT[c], PAVING[c], pv), h);
      }
    }
    await sharp(pic, { raw: { width: W * 2, height: H, channels: 3 } }).jpeg({ quality: 85 }).toFile(path.join(review, t.f.replace('.webp', '.jpg')));
  }
  return fs.statSync(path.join(OUT, nameOf(t))).size;
}

// --- Run: a few tiles at a time in worker threads -----------------------------------------------------------------------
if (!isMainThread && workerData?.classesLayer) {
  const chosen = new Set(workerData.chosen);
  parentPort.on('message', async (cell) => {
    if (!cell) return process.exit(0);
    parentPort.postMessage({ cell, bytes: await readTile(byCell.get(cell), chosen, workerData.review) });
  });
}
export async function buildClasses({ only = null, review = null, log = (...a) => console.log('[trace-ground classes]', ...a) } = {}) {
  fs.mkdirSync(OUT, { recursive: true });
  if (review) fs.mkdirSync(review, { recursive: true });
  const tiles = chosenTiles(), chosen = tiles.map((t) => `${t.i0}/${t.j0}`);
  const todo = tiles.filter((t) => !only || only.includes(t.f.replace('.webp', ''))).map((t) => `${t.i0}/${t.j0}`);
  log(`${tiles.length} tiles, reading ${todo.length}`);
  let next = 0, done = 0;
  await Promise.all(Array.from({ length: Math.min(todo.length, 5, os.cpus().length - 2) }, () => new Promise((resolve, reject) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { classesLayer: true, chosen, review } });
    const feed = () => w.postMessage(next < todo.length ? todo[next++] : null);
    w.on('message', () => { if (++done % 20 === 0) log(`${done} / ${todo.length}`); feed(); });
    w.on('error', reject); w.on('exit', resolve);
    feed();
  })));
  const there = tiles.filter((t) => fs.existsSync(path.join(OUT, nameOf(t))));
  if (!only) for (const f of fs.readdirSync(OUT)) if (f !== 'index.json' && !there.some((t) => nameOf(t) === f)) fs.rmSync(path.join(OUT, f)); // (of an earlier choice)
  fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify({
    source: 'swisstopo SWISSIMAGE, read by tools/trace-ground.mjs --layer classes', made: new Date().toISOString().slice(0, 10),
    tint: TINT_OUT, tiles: there.map((t) => ({ f: nameOf(t), i0: t.i0, j0: t.j0, x0: t.x0, z0: t.z0, x1: t.x1, z1: t.z1, res: fieldRes(t) }))
  }));
  const bytes = there.reduce((a, t) => a + fs.statSync(path.join(OUT, nameOf(t))).size, 0);
  log(`${there.length} pictures, ${(bytes / 1048576).toFixed(1)} MB -> ${path.relative(process.cwd(), OUT)}`);
}
if (isMainThread && process.argv.includes('classes')) {
  if (!fs.existsSync(path.join(HIRES, 'index.json'))) throw new Error('no high-resolution orthophotos: npm run data:hires first');
  const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
  await buildClasses({ only: arg('--only')?.split(','), review: arg('--review') });
}
