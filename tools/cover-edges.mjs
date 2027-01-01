// tools/cover-edges.mjs — where the ground cover (data/ground-classes, tools/classes-layer.mjs) meets the plain aerial picture:
// a straight line ran across the slopes there, the cover's cleared, soft ground on one side and the photographed one on the
// other (beside the Wiesen viaduct). Two steps, after every run of classes-layer.mjs:
//  1. pictures without a hard surface go: they showed the aerial picture, only softer. (But where the phone needs them: it draws
//     2 x 2 tiles as one chunk, from their cover only if all four have one.)
//  2. towards a tile without a cover the natural ground's colour turns into the aerial picture's within WIDE metres.
// Idempotent: the index keeps which neighbours a tile was blended towards (`bare`).
// usage: node tools/cover-edges.mjs [--dry]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const DATA = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data'), dry = process.argv.includes('--dry');
const WIDE = 60, MARGIN = 32, HARD = 30, QUALITY = 80; // (m; m; m² of hard ground that make a picture worth it)
const read = (dir) => JSON.parse(fs.readFileSync(path.join(DATA, dir, 'index.json'), 'utf8'));
const index = read('ground-classes'), photos = new Map(read('swissimage').tiles.map((t) => [`${t.i0}/${t.j0}`, t]));
const key = (t) => `${t.i0}/${t.j0}`, four = (t) => `${t.i0 >> 7}/${t.j0 >> 7}`, file = (t) => path.join(DATA, 'ground-classes', t.f);
const all = async (list, work) => { let n = 0; await Promise.all(Array.from({ length: 5 }, async () => { while (n < list.length) await work(list[n++]); })); };

const hard = new Map();
await all(index.tiles, async (t) => {
  const s = Math.round((t.x1 - t.x0) / t.res), { data, info } = await sharp(file(t)).extract({ left: 0, top: 0, width: s, height: s }).raw().toBuffer({ resolveWithObject: true });
  let n = 0;
  for (let i = 0; i < data.length; i += info.channels) if (data[i] > 128) n++;
  hard.set(key(t), n * t.res * t.res);
});
const fours = new Map();
for (const t of index.tiles) fours.set(four(t), [...(fours.get(four(t)) || []), t]);
const phone = (t) => { const f = fours.get(four(t)); return f.length === 4 && f.some((q) => hard.get(key(q)) >= HARD); };
const gone = index.tiles.filter((t) => hard.get(key(t)) < HARD && !phone(t)), kept = index.tiles.filter((t) => !gone.includes(t));
console.log(`[cover-edges] ${index.tiles.length} pictures, ${gone.length} without hard ground go, ${kept.length} stay`);

const have = new Set(kept.map(key)), todo = [];
for (const t of kept) {
  const bare = [];
  for (const dj of [-1, 0, 1]) for (const di of [-1, 0, 1]) { const k = `${t.i0 + di * 64}/${t.j0 + dj * 64}`; if ((di || dj) && !have.has(k) && photos.has(k)) bare.push([di, dj]); }
  const before = new Set((t.bare || []).map(String));
  if (bare.some((b) => !before.has(String(b)))) todo.push({ t, fresh: bare.filter((b) => !before.has(String(b))) });
  t.bare = bare.length ? bare : undefined;
}
console.log(`[cover-edges] ${todo.length} pictures blended towards their neighbours`);
if (dry) process.exit(0);
await all(todo, async ({ t, fresh }) => {
  const { data, info } = await sharp(file(t)).raw().toBuffer({ resolveWithObject: true }), C = info.channels, W = info.width;
  const s = Math.round((t.x1 - t.x0) / t.res), ts = Math.round((t.x1 - t.x0) / index.tint), side = t.x1 - t.x0 - 2 * MARGIN;
  const photo = await sharp(path.join(DATA, 'swissimage', photos.get(key(t)).f)).removeAlpha().resize(ts, ts, { fit: 'fill' }).raw().toBuffer();
  for (let y = 0; y < ts; y++) for (let x = 0; x < ts; x++) {
    const px = (x + 0.5) * index.tint - MARGIN, pz = (y + 0.5) * index.tint - MARGIN;
    let d = WIDE;
    for (const [di, dj] of fresh) d = Math.min(d, Math.hypot(Math.max(di * side - px, 0, px - (di + 1) * side), Math.max(dj * side - pz, 0, pz - (dj + 1) * side)));
    if (d >= WIDE) continue;
    const u = d / WIDE, a = 1 - u * u * (3 - 2 * u), o = ((2 * s + y) * W + x) * C, p = (y * ts + x) * 3;
    for (let c = 0; c < 3; c++) data[o + c] = Math.round(data[o + c] + (photo[p + c] - data[o + c]) * a);
  }
  await sharp(data, { raw: { width: W, height: info.height, channels: C } }).webp({ quality: QUALITY, smartSubsample: true, effort: 5 }).toFile(file(t) + '.new');
  fs.renameSync(file(t) + '.new', file(t));
});
for (const t of gone) fs.rmSync(file(t));
index.tiles = kept;
fs.writeFileSync(path.join(DATA, 'ground-classes', 'index.json'), JSON.stringify(index));
console.log(`[cover-edges] ${(kept.reduce((a, t) => a + fs.statSync(file(t)).size, 0) / 1048576).toFixed(1)} MB`);
