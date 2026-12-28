// tools/build-character.mjs — npm run build:character
// The game's people, one figure for everybody (js/character/): bodies from child to old, faces, expressions, hair, clothes, in
// four levels of detail, into assets/models/character/: people.bin.gz (geometry), skin.webp (colours: heads, limbs, eyes,
// teeth), grey-<n>.webp (one channel each: the relief of the clothes, hair and its outline).
//
// Source: MakeHuman (http://www.makehumancommunity.org), base mesh, targets, rig and system assets, and its asset pack
// "faceunits01", all CC0; the winter, sport and work clothes are cut here (tools/character/garments.mjs). Fetched once into
// tools/data/cache/makehuman (tools/character/fetch.py). SOURCES.md beside the files says the same.
//
// No figure is ever without clothes: of the skin only head and neck, hands, arms and lower legs are written.
//
// people.bin.gz, unpacked: u32 length of the header, the header (JSON), then its arrays (each on 4 bytes). A piece's
// vertices are ordered so that every level uses the first `verts[level]` of them. Positions: int16, metres / 16000, of the
// man; the other bodies, the faces and the expressions as int8 offsets, each with the metres of its 127. Every value is kept
// as what it differs by from the nearest vertex before it (`near`), component after component: they pack to half the size.
//
// `node tools/build-character.mjs geometry` and `… pictures` make one half each (side by side: npm run build:character).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { MeshoptSimplifier } from 'meshoptimizer';
import { CACHE } from './character/mh.mjs';
import { CLS, EXPRESSIONS, FACES, bodies, boundPieces, expressionOffsets, faceOffsets, normalsOf, ownPieces, skinPieces } from './character/pieces.mjs';
import { tile as drawTile } from './character/garments.mjs';
import { BONES } from '../js/character/skeleton.js';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../assets/models/character');
fs.mkdirSync(OUT, { recursive: true });
const WHAT = process.argv[2] || 'all', PICTURES = WHAT !== 'geometry', GEOMETRY = WHAT !== 'pictures';
await MeshoptSimplifier.ready;
const T = 512; // px of a tile
const src = (p) => path.join(CACHE, p);

// --- triangles at the four levels (0 the player, 1 near, 2 the street, 3 far) ----------------------------------------------
const LEVELS = {
  head: [3500, 1400, 380, 110], hand: [620, 190, 44, 12], arm: [360, 160, 40, 12], leg: [360, 160, 40, 12], eyes: [172, 60, 0, 0], teeth: [1100, 0, 0, 0], lashes: [220, 0, 0, 0], brows: [160, 40, 0, 0],
  hair: [1950, 850, 220, 48], top: [2400, 1150, 330, 116], bottom: [1500, 620, 200, 70], full: [3900, 1700, 520, 180], shoes: [1250, 440, 120, 32]
};
const FULL = new Set(['raceSuit', 'wetsuit', 'dungarees']), BOTTOM = new Set(['jeans', 'sportPants', 'suitTrousers', 'skirt', 'skiPants', 'tights', 'shorts', 'hockeyPants']), SHOES = new Set(['leatherShoes', 'sneakers', 'hikingShoes', 'bootLegs']);
const kindOf = (p) => (/^(head|eyes|teeth|lashes)$/.test(p.name) ? p.name : /^(hand|arm|leg)[LR]$/.test(p.name) ? p.name.slice(0, -1) : p.name.startsWith('brows') ? 'brows' : p.cls === CLS.hair ? 'hair' : FULL.has(p.name) ? 'full' : BOTTOM.has(p.name) ? 'bottom' : SHOES.has(p.name) ? 'shoes' : 'top');

// --- textures ---------------------------------------------------------------------------------------------------------------
const pixels = async (file, w, h = w, channels = 3) => { const s = sharp(file).resize(w, h, { fit: 'fill' }); return (channels === 4 ? s.ensureAlpha() : s.removeAlpha()).toColourspace('srgb').raw().toBuffer(); };
const suit = await pixels(src('clothes/male_elegantsuit01/male_elegantsuit01_diffuse.png'), 512);
const sampleSuit = ([u, v]) => { const x = Math.min(511, Math.max(0, Math.floor(u * 512))), y = Math.min(511, Math.max(0, Math.floor((1 - v) * 512))), o = (y * 512 + x) * 3, l = (suit[o] + suit[o + 1] + suit[o + 2]) / 3, sat = Math.max(suit[o], suit[o + 1], suit[o + 2]) - Math.min(suit[o], suit[o + 1], suit[o + 2]); return l > 150 ? 1 : sat > 16 && l > 40 ? 2 : 0; };
const pieces = [...skinPieces(), ...boundPieces(sampleSuit), ...ownPieces()];
const byName = Object.fromEntries(pieces.map((p) => [p.name, p]));

/** The uv islands of skin pieces packed anew into one tile: { [piece]: uv }, and how to copy the texture: [[sx, sy, w, h, dx, dy, dw, dh]] (parts of 1) */
function repack(list, weight) {
  const isles = [];
  for (const p of list) {
    const key = p.uv.map((u) => `${u[0].toFixed(5)},${u[1].toFixed(5)}`), first = new Map(), par = p.uv.map((_, i) => { if (!first.has(key[i])) first.set(key[i], i); return first.get(key[i]); }), root = (i) => { while (par[i] !== i) i = par[i]; return i; };
    for (const [a, b, c] of p.tri) { par[root(b)] = root(a); par[root(c)] = root(a); }
    const m = new Map();
    p.uv.forEach((u, i) => { const r = root(i); if (!m.has(r)) m.set(r, { p, at: [], box: [9, 9, -9, -9] }); const q = m.get(r); q.at.push(i); q.box = [Math.min(q.box[0], u[0]), Math.min(q.box[1], u[1]), Math.max(q.box[2], u[0]), Math.max(q.box[3], u[1])]; });
    isles.push(...m.values());
  }
  // (islands lying on each other, left and right, share their place)
  const places = [];
  for (const i of isles.sort((a, b) => (b.box[2] - b.box[0]) * (b.box[3] - b.box[1]) - (a.box[2] - a.box[0]) * (a.box[3] - a.box[1]))) {
    const host = places.find((q) => i.box[0] >= q.box[0] - 0.004 && i.box[1] >= q.box[1] - 0.004 && i.box[2] <= q.box[2] + 0.004 && i.box[3] <= q.box[3] + 0.004);
    if (host) host.isles.push(i); else places.push({ box: [...i.box], isles: [i], k: weight(i) });
  }
  const pad = 0.008, lay = (s) => {
    let x = pad, y = pad, row = 0;
    for (const q of [...places].sort((a, b) => (b.box[3] - b.box[1]) * b.k - (a.box[3] - a.box[1]) * a.k)) {
      const w = (q.box[2] - q.box[0]) * q.k * s, h = (q.box[3] - q.box[1]) * q.k * s;
      if (x + w + pad > 1) { x = pad; y += row + pad; row = 0; }
      if (x + w + pad > 1 || y + h + pad > 1) return false;
      q.to = [x, y, w, h]; x += w + pad; row = Math.max(row, h);
    }
    return true;
  };
  let lo = 0.1, hi = 12; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (lay(m)) lo = m; else hi = m; } lay(lo);
  const copies = [];
  for (const q of places) {
    const sx = q.to[2] / Math.max(1e-6, q.box[2] - q.box[0]), sy = q.to[3] / Math.max(1e-6, q.box[3] - q.box[1]);
    for (const { p, at } of q.isles) for (const i of at) p.uv[i] = [q.to[0] + (p.uv[i][0] - q.box[0]) * sx, q.to[1] + (p.uv[i][1] - q.box[1]) * sy];
    copies.push({ box: q.box, to: q.to });
  }
  return copies;
}
/** A 512 px tile (rgb) of a skin with its islands moved, each a little over its edge; the colours divided by the skin's own mean */
async function skinTile(file, copies, mean = null) {
  const S = 2048, tex = await pixels(file, S), out = Buffer.alloc(T * T * 3, 178), pad = 3;
  const sample = (u, v, k) => { const x = Math.max(0, Math.min(S - 1.001, u * S - 0.5)), y = Math.max(0, Math.min(S - 1.001, (1 - v) * S - 0.5)), i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, at = (a, b) => tex[(b * S + a) * 3 + k]; return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g; };
  const got = [];
  for (const { box, to } of copies) {
    const x0 = Math.floor(to[0] * T) - pad, x1 = Math.ceil((to[0] + to[2]) * T) + pad, y0 = Math.floor(to[1] * T) - pad, y1 = Math.ceil((to[1] + to[3]) * T) + pad, n = Math.max(1, Math.round(((box[2] - box[0]) * S) / (to[2] * T)));
    for (let y = Math.max(0, y0); y < Math.min(T, y1); y++) for (let x = Math.max(0, x0); x < Math.min(T, x1); x++) {
      const c = [0, 0, 0];
      for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { const u = box[0] + (((x + (a + 0.5) / n) / T - to[0]) / to[2]) * (box[2] - box[0]), v = box[1] + (((y + (b + 0.5) / n) / T - to[1]) / to[3]) * (box[3] - box[1]); for (let k = 0; k < 3; k++) c[k] += sample(u, v, k) / (n * n); }
      got.push([(T - 1 - y) * T + x, c]);
    }
  }
  const mid = (k) => { const l = got.map((g) => g[1][k]).sort((a, b) => a - b); return l[Math.floor(l.length * 0.55)]; }, m = mean || [mid(0), mid(1), mid(2)];
  for (const [i, c] of got) for (let k = 0; k < 3; k++) out[i * 3 + k] = Math.max(0, Math.min(255, Math.round((c[k] / m[k]) * 178)));
  return out;
}
const eyeY = bodies.man.joints[5 * 3 + 1];
const headCopies = repack([byName.head], (i) => { const m = i.at.reduce((s, v) => s + bodies.man.pos[byName.head.src[v] * 3 + 2], 0) / i.at.length, y = i.at.reduce((s, v) => s + bodies.man.pos[byName.head.src[v] * 3 + 1], 0) / i.at.length; return y < 1.5 ? 0.55 : m > 0.02 && i.at.length > 500 && Math.abs(y - eyeY) < 0.12 ? 1 : 0.45; });
const limbCopies = repack(['handL', 'handR', 'armL', 'armR', 'legL', 'legR'].map((n) => byName[n]), (i) => (i.p.name.startsWith('hand') ? 1.5 : 0.7));
const skinSheet = [];
const skins = { man: 'young_caucasian_male/young_lightskinned_male_diffuse', woman: 'young_caucasian_female/young_lightskinned_female_diffuse', oldMan: 'old_caucasian_male/old_lightskinned_male_diffuse', oldWoman: 'old_caucasian_female/old_lightskinned_female_diffuse' };
const SKIN_TILES = {};
const skinned = PICTURES ? skinTile : () => null;
for (const [n, f] of Object.entries(skins)) { SKIN_TILES[n] = skinSheet.length; skinSheet.push(await skinned(src(`skins/${f}.png`), headCopies)); }
SKIN_TILES.limb = skinSheet.length; skinSheet.push(await skinned(src(`skins/${skins.woman}.png`), limbCopies));
// eyes: four colours, a quarter each; teeth
{
  const t = Buffer.alloc(T * T * 3), names = ['brown', 'blue', 'green', 'grey'];
  if (PICTURES) for (let i = 0; i < 4; i++) { const e = await pixels(src(`eyes/materials/${names[i]}_eye.png`), T / 2); for (let y = 0; y < T / 2; y++) e.copy(t, ((y + (i >> 1) * T / 2) * T + (i & 1) * T / 2) * 3, y * T / 2 * 3, (y + 1) * T / 2 * 3); }
  SKIN_TILES.eyes = skinSheet.length; skinSheet.push(t);
  byName.eyes.uv = byName.eyes.uv.map(([u, v]) => [Math.min(1, Math.max(0, u)) * 0.5, 0.5 + Math.min(1, Math.max(0, v)) * 0.5]); // (brown's quarter; the others lie half a tile on)
  SKIN_TILES.teeth = skinSheet.length; skinSheet.push(await pixels(src('teeth/teeth_base/teeth.png'), T));
}
while (skinSheet.length < 8) skinSheet.push(Buffer.alloc(T * T * 3, 128));
const sheet = async (tiles, cols, channels, file, options) => { const rows = Math.ceil(tiles.length / cols); await sharp({ create: { width: cols * T, height: rows * T, channels: 3, background: '#808080' } }).composite(tiles.map((input, i) => ({ input, raw: { width: T, height: T, channels }, left: (i % cols) * T, top: Math.floor(i / cols) * T }))).toColourspace(channels === 1 ? 'b-w' : 'srgb').webp(options).toFile(file); };
if (PICTURES) await sheet(skinSheet, 4, 3, path.join(OUT, 'skin.webp'), { quality: 84, smartSubsample: true });

// grey tiles
const grey = [], GREY = {};
const put = (name, buf) => { GREY[name] = grey.length; grey.push(buf); };
/** MakeHuman's cloth in grey: how bright it is against its surroundings (its own colour left out), times its shadows and folds */
async function clothTile(dir, name, { diffuseShare = 1, normal = null, ao = null } = {}) {
  if (!PICTURES) return null;
  const read = async (f) => (f && fs.existsSync(src(f)) ? sharp(src(f)).removeAlpha().resize(T, T, { fit: 'fill' }).toColourspace('srgb').raw().toBuffer() : null);
  const d = await read(`${dir}/${name}_diffuse.png`), wide = await sharp(src(`${dir}/${name}_diffuse.png`)).removeAlpha().resize(T, T, { fit: 'fill' }).blur(26).toColourspace('srgb').raw().toBuffer(), n = await read(normal), a = await read(ao), out = Buffer.alloc(T * T);
  for (let i = 0; i < T * T; i++) {
    const L = (b) => (b[i * 3] + b[i * 3 + 1] + b[i * 3 + 2]) / 3 + 6;
    let g = 0.62 * (1 + (L(d) / L(wide) - 1) * diffuseShare);
    if (n) g *= 1 + (((n[i * 3] - 128) * 0.35 + (n[i * 3 + 1] - 128) * 0.55) / 128) * 0.9;
    if (a) g *= 0.55 + 0.45 * Math.min(1, (a[i * 3] / 255) * 1.12);
    out[i] = Math.round(Math.max(0, Math.min(1, g)) * 255);
  }
  return out;
}
const suits = (n) => [`clothes/${n}`, n, { normal: `clothes/${n}/${n}_normal.png`, ao: `clothes/${n}/${n}_ao.png` }], M = (n, more) => { const [d, f, o] = suits(n); return clothTile(d, f, { ...o, ...more }); };
put('tee', await M('male_casualsuit04', { diffuseShare: 0 })); put('jeans', await M('male_casualsuit04', { diffuseShare: 0.9 }));
put('longsleeve', await M('male_casualsuit02', { diffuseShare: 0 })); put('shirt', await M('male_casualsuit03', { diffuseShare: 0.4 })); put('fieldJacket', await M('male_casualsuit05'));
put('sportPants', await M('female_sportsuit01')); put('suit', await M('male_elegantsuit01')); put('work', await M('male_worksuit01')); put('blouse', await M('female_elegantsuit01', { diffuseShare: 0.35 }));
for (const n of ['leatherShoes', 'sneakers', 'hikingShoes']) { const f = { leatherShoes: 'shoes01', sneakers: 'shoes02', hikingShoes: 'shoes03' }[n]; put(n, await M(f)); }
for (const p of pieces) if (p.own) put(p.tile, PICTURES && Buffer.from(drawTile(p.own.layout, p.own.draw, T, p.own.soft ?? 1)));
// hair: its brightness and its outline
for (const p of pieces) {
  if (p.cls !== CLS.hair || GREY[p.tile] !== undefined) continue;
  if (!PICTURES) { put(p.tile, null); put(`${p.tile}:alpha`, null); continue; }
  const b = await pixels(p.texture, T, T, 4), g = Buffer.alloc(T * T), a = Buffer.alloc(T * T), l = [];
  for (let i = 0; i < T * T; i++) if (b[i * 4 + 3] > 128) l.push((b[i * 4] + b[i * 4 + 1] + b[i * 4 + 2]) / 3);
  l.sort((x, y) => x - y); const mean = l[Math.floor(l.length * 0.5)] || 40;
  for (let i = 0; i < T * T; i++) { g[i] = Math.max(0, Math.min(255, Math.round(120 * Math.sqrt(((b[i * 4] + b[i * 4 + 1] + b[i * 4 + 2]) / 3) / mean)))); a[i] = b[i * 4 + 3]; }
  put(p.tile, g); put(`${p.tile}:alpha`, a);
}
if (PICTURES) for (const f of fs.readdirSync(OUT)) if (/^grey-\d+\.webp$/.test(f)) fs.unlinkSync(path.join(OUT, f));
// what no triangle lies on gets the grey of what is nearest: far away, coarse triangles reach over the islands' edges
function filled(buf, list) {
  const on = new Uint8Array(T * T);
  for (const p of list) for (const t of p.tri) {
    const [a, b, c] = t.map((v) => [p.uv[v][0] * T - 0.5, (1 - p.uv[v][1]) * T - 0.5]), d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    if (!d) continue;
    for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))); y <= Math.min(T - 1, Math.ceil(Math.max(a[1], b[1], c[1]))); y++) for (let x = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))); x <= Math.min(T - 1, Math.ceil(Math.max(a[0], b[0], c[0]))); x++) {
      const u = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / d, v = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / d;
      if (u >= -0.02 && v >= -0.02 && u + v <= 1.02) on[y * T + x] = 1;
    }
  }
  const out = Buffer.from(buf); let sum = 0, n = 0, edge = []; for (let i = 0; i < T * T; i++) if (on[i]) { sum += buf[i]; n++; edge.push(i); }
  const mean = sum / Math.max(1, n);
  for (let r = 1; edge.length; r++) { const next = []; for (const i of edge) for (const j of [i % T ? i - 1 : -1, i % T < T - 1 ? i + 1 : -1, i - T, i + T]) if (j >= 0 && j < T * T && !on[j]) { on[j] = 1; const k = Math.min(1, r / 24); out[j] = Math.round(out[i] + (mean - out[i]) * k); next.push(j); } edge = next; }
  return out;
}
if (PICTURES) for (const [name, i] of Object.entries(GREY)) { const on = pieces.filter((p) => p.tile === name && p.cls !== CLS.hair); if (on.length) grey[i] = filled(grey[i], on); }
const STRIP = 8; if (PICTURES) for (let i = 0; i * STRIP < grey.length; i++) await sheet(grey.slice(i * STRIP, (i + 1) * STRIP), 4, 1, path.join(OUT, `grey-${i}.webp`), { quality: 76 });

// --- geometry ---------------------------------------------------------------------------------------------------------------
const blobs = [], header = { scale: 16000, bones: BONES, shapes: Object.keys(bodies), female: Object.values(bodies).map((b) => b.female), expressions: Object.keys(EXPRESSIONS), faces: Object.fromEntries(Object.entries(FACES).map(([k, v]) => [k, v.length])), skinTiles: SKIN_TILES, grey: GREY, greyTiles: grey.length, strip: STRIP, pieces: {} };
let size = 0;
const spent = {}; let what = '';
const blob = (a) => { spent[what] = (spent[what] || 0) + zlib.deflateSync(Buffer.from(a.buffer, a.byteOffset, a.byteLength)).length; const at = size, b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = (4 - (b.length % 4)) % 4; blobs.push(b, Buffer.alloc(pad)); size += b.length + pad; return at; };
header.joints = Object.values(bodies).map((b) => [...b.joints].map((x) => +x.toFixed(5)));
header.headScale = Object.values(bodies).map((b) => +(b.g / bodies.man.g).toFixed(4));
/** The same triangles, one after the other over their shared edges, each turned so that it begins with the edge */
function walked(idx) {
  const n = idx.length / 3, at = new Map(), done = new Uint8Array(n), out = []; let next = 0;
  for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) { const e = idx[t * 3 + k] * 65536 + idx[t * 3 + ((k + 1) % 3)]; if (!at.has(e)) at.set(e, t); }
  let last = null;
  for (let c = 0; c < n; c++) {
    let t = -1, turn = 0;
    if (last) for (const [a, b] of [[last[2], last[1]], [last[0], last[2]], [last[1], last[0]]]) { const q = at.get(a * 65536 + b); if (q !== undefined && !done[q]) { t = q; turn = [0, 1, 2].find((k) => idx[q * 3 + k] === a && idx[q * 3 + ((k + 1) % 3)] === b); break; } }
    if (t < 0) { while (done[next]) next++; t = next; }
    done[t] = 1; last = [0, 1, 2].map((k) => idx[t * 3 + ((turn + k) % 3)]); out.push(...last);
  }
  return Uint32Array.from(out);
}
/** Triangles walked() and numbered by first use: per triangle the edge of the last one it lies on (0 … 2, 3: none), per vertex not on it 0: the next new one, else how far behind that it is */
function strip(idx, known) {
  const code = [], ref = []; let high = known, last = null;
  const put = (v) => { if (v === high) { ref.push(0); high++; } else ref.push(high - v); };
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = idx.subarray(i, i + 3), e = last ? [[last[2], last[1]], [last[0], last[2]], [last[1], last[0]]].findIndex(([x, y]) => x === a && y === b) : -1;
    if (e < 0) { code.push(3); put(a); put(b); } else code.push(e);
    put(c); last = [a, b, c];
  }
  return { at: blob(Uint8Array.from([...code, ...ref.map((x) => x & 255), ...ref.map((x) => x >> 8)])), refs: ref.length };
}
let near = null; // (of the piece in hand: per vertex the nearest one before it, itself at the first)
/** Indices of vertices before the i-th, as how far before */
const back = (a) => { const n = a.length, out = new Uint8Array(n * 2); for (let i = 0; i < n; i++) { const d = i - a[i]; out[i] = d & 255; out[n + i] = d >> 8; } return blob(out); };
/** `a` (n vertices, c components) as differences to the nearest vertex before, a component after the other; 16 bit: low bytes, high bytes */
function packed(a, c) {
  const n = a.length / c, two = a.BYTES_PER_ELEMENT === 2, out = new Uint8Array(n * c * (two ? 2 : 1));
  for (let k = 0; k < c; k++) for (let i = 0; i < n; i++) { const d = a[i * c + k] - (i ? a[near[i] * c + k] : 0); if (two) { out[(k * 2) * n + i] = d & 255; out[(k * 2 + 1) * n + i] = (d >> 8) & 255; } else out[k * n + i] = d & 255; }
  return blob(out);
}
/** Offsets as bytes: { at, k: metres of 127 } or null when nothing moves */
const offsets = (d, least = 0) => { const top = d.reduce((m, x) => Math.max(m, Math.abs(x)), 0), most = Math.max(top, least); return top < 1e-4 ? null : { at: packed(Int8Array.from(d, (x) => Math.round((x / most) * 127)), 3), k: +most.toFixed(6) }; };
let total = 0;
for (const p of GEOMETRY ? pieces : []) {
  const kind = kindOf(p), P0 = p.at(bodies.man), pf = Float32Array.from(P0), n = pf.length / 3, N = normalsOf(P0, p.tri);
  // (how the other bodies differ counts too: what is flat on the man may be a curve on them)
  const others = ['woman', 'boy', 'broadWoman'].map((k) => p.at(bodies[k])), A = 6 + others.length * 3, attr = new Float32Array(n * A);
  for (let i = 0; i < n; i++) attr.set([N[i * 3], N[i * 3 + 1], N[i * 3 + 2], p.uv[i][0], p.uv[i][1], p.zone[i], ...others.flatMap((o) => [0, 1, 2].map((k) => (o[i * 3 + k] - P0[i * 3 + k]) * 10))], i * A);
  // a triangle folded over on another body, or nearly: its normal against the man's
  const folded = (out) => { let bad = 0; const nor = (P, t) => { const [a, b, c] = [0, 1, 2].map((k) => out[t + k] * 3), u = [0, 1, 2].map((k) => P[b + k] - P[a + k]), v = [0, 1, 2].map((k) => P[c + k] - P[a + k]), x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...x) || 1; return [x[0] / l, x[1] / l, x[2] / l, l]; }; for (let t = 0; t < out.length; t += 3) { const m = nor(P0, t); if (others.some((o) => { const q = nor(o, t); return q[3] > 4e-5 && m[0] * q[0] + m[1] * q[1] + m[2] * q[2] < 0; })) bad++; } return bad; };
  const levels = [];
  let from = Uint32Array.from(p.tri.flat());
  LEVELS[kind].forEach((want, l) => {
    if (!want) { levels.push(new Uint32Array(0)); return; }
    let out = from;
    if (from.length / 3 > want) {
      const more = others.flatMap(() => (l < 2 ? [0.6, 0.6, 0.6] : [0.2, 0.2, 0.2])), w = l < 2 ? [0.5, 0.5, 0.5, 0.6, 0.6, 1.5] : l === 2 ? [0.15, 0.15, 0.15, 0.7, 0.7, 1.2] : [0.15, 0.15, 0.15, 0.3, 0.3, 0.8];
      [out] = MeshoptSimplifier.simplifyWithAttributes(from, pf, 3, attr, A, [...w, ...more], null, want * 3, 1, l > 1 ? ['Permissive'] : []);
      if (out.length / 3 > want * 1.5 && l > 1) [out] = MeshoptSimplifier.simplifySloppy(from, pf, 3, null, want * 3, 1);
    }
    levels.push(out); from = out.length ? out : from;
  });
  // the coarsest level's vertices first
  const order = [], place = new Map(), verts = [0, 0, 0, 0];
  for (let l = 3; l >= 0; l--) { levels[l] = walked(levels[l]); for (const v of levels[l]) if (!place.has(v)) { place.set(v, order.length); order.push(v); } verts[l] = order.length; }
  const pick = (a) => Float64Array.from(order.flatMap((v) => [a[v * 3], a[v * 3 + 1], a[v * 3 + 2]])), base = pick(P0), m = order.length;
  near = new Uint16Array(m);
  for (let i = 1; i < m; i++) { let best = Infinity; for (let j = 0; j < i; j++) { const x = base[i * 3] - base[j * 3], y = base[i * 3 + 1] - base[j * 3 + 1], z = base[i * 3 + 2] - base[j * 3 + 2], d = x * x + y * y + z * z; if (d < best) { best = d; near[i] = j; } } }
  const twin = new Uint16Array(m), first = new Map(); order.forEach((v, i) => { const k = p.src[v]; if (!first.has(k)) first.set(k, i); twin[i] = first.get(k); });
  const uv = new Uint16Array(m * 2), bones = new Uint8Array(m * 4), weights = new Uint8Array(m * 4), zone = new Uint8Array(m);
  order.forEach((v, i) => {
    uv[i * 2] = Math.round(Math.min(1, Math.max(0, p.uv[v][0])) * 65535); uv[i * 2 + 1] = Math.round(Math.min(1, Math.max(0, p.uv[v][1])) * 65535); zone[i] = p.zone[v];
    let left = 255; p.weights[v].forEach(([b, w], k) => { bones[i * 4 + k] = b; const x = Math.min(left, Math.round(w * 255)); weights[i * 4 + k] = x; left -= x; }); weights[i * 4] += left;
  });
  const e = { cls: p.cls, kind, tile: p.tile, verts, tris: levels.map((l) => l.length / 3) };
  what = 'near'; e.near = back(near); what = 'pos'; e.pos = packed(Int16Array.from(base, (x) => Math.round(x * header.scale)), 3); what = 'twin'; e.twin = back(twin); what = 'uv'; e.uv = packed(uv, 2); what = 'bones'; e.boneAt = packed(bones, 4); e.weight = packed(weights, 4); e.zone = blob(zone); what = 'index';
  e.index = levels.map((l, i) => (l.length ? strip(Uint16Array.from(l, (v) => place.get(v)), verts[i + 1] || 0) : null));
  what = 'bodies';
  e.bodies = Object.entries(bodies).map(([k, b]) => (k === 'man' ? null : offsets(pick(p.at(b)).map((x, i) => x - base[i]), 0.11))); // (steps of 0.9 mm)
  if (/^(head|eyes|teeth|lashes|brows)$/.test(kind)) {
    what = 'faces';
    e.faces = Object.fromEntries(Object.entries(FACES).map(([shape, list]) => [shape, list.map((r) => { const d = faceOffsets(p, shape, r); return d ? offsets(pick(d)) : null; })]));
    e.expressions = Object.values(EXPRESSIONS).map((u) => offsets(pick(expressionOffsets(p, u))));
  }
  header.pieces[p.name] = e; total += m;
  console.log(p.name.padEnd(14), kind.padEnd(7), e.tris.join('/').padEnd(20), verts.join('/'), 'folded', [Uint32Array.from(p.tri.flat()), ...levels.slice(0, 2)].map((l) => `${folded(l)} of ${l.length / 3}`).join(', '));
}
if (GEOMETRY) {
  const json = Buffer.from(JSON.stringify(header)), len = Buffer.alloc(4); len.writeUInt32LE(json.length);
  const raw = Buffer.concat([len, json, Buffer.alloc((4 - ((4 + json.length) % 4)) % 4), ...blobs]);
  fs.writeFileSync(path.join(OUT, 'people.bin.gz'), zlib.gzipSync(raw, { level: 9 }));
  console.log(`${pieces.length} pieces, ${total} vertices, ${(raw.length / 1e6).toFixed(2)} MB unpacked, ${grey.length} grey tiles`, spent);
}
let sum = 0; for (const f of fs.readdirSync(OUT)) { const s = fs.statSync(path.join(OUT, f)).size; sum += s; console.log(' ', f, `${Math.round(s / 1024)} KB`); }
console.log('  together', `${(sum / 1e6).toFixed(2)} MB`);
