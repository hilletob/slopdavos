// tools/small-ortho.mjs — the aerial pictures of data/swissimage/ at an eighth of their size, many on a sheet
// (data/swissimage-small/): what a terrain chunk shows from afar (js/swissimage.js, level 0). Without them the game fetched
// every picture of the map in full at the start, 55 MB, and threw 63 of 64 pixels away.
// A sheet holds the chunks of 8 × 8 (`BLOCK`); each picture lies in a cell of whole 16 px squares, its edge drawn out to the
// cell's, so that no neighbour shows through the compression. index.json: { scale, sheets: [file], tiles: { "<i0>-<j0>":
// [sheet, x, y, w, h] }, of: the pictures' hash (tests/small-ortho.test.mjs: run this again after a change to them) }.
//   node tools/small-ortho.mjs
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), IN = path.join(ROOT, 'data/swissimage'), OUT = path.join(ROOT, 'data/swissimage-small');
const SCALE = 1 / 8, BLOCK = 8 * 64, WIDTH = 1152;

/** One hash over all pictures of data/swissimage/, in the index's order */
export function picturesHash(tiles, dir = IN) {
  const h = createHash('sha256');
  for (const t of tiles) h.update(t.f).update(fs.readFileSync(path.join(dir, t.f)));
  return h.digest('hex').slice(0, 16);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const sharp = (await import('sharp')).default, { tiles } = JSON.parse(fs.readFileSync(path.join(IN, 'index.json'), 'utf8')), blocks = new Map();
  for (const t of tiles) {
    const key = `${Math.floor(t.i0 / BLOCK)}-${Math.floor(t.j0 / BLOCK)}`;
    if (!blocks.has(key)) blocks.set(key, []);
    blocks.get(key).push(t);
  }
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  const index = { scale: SCALE, sheets: [], tiles: {}, of: picturesHash(tiles) };
  let bytes = 0;
  for (const [key, list] of blocks) {
    const parts = await Promise.all(list.map(async (t) => {
      const w = Math.round((t.x1 - t.x0) / t.res * SCALE), h = Math.round((t.z1 - t.z0) / t.res * SCALE), W = Math.ceil(w / 16) * 16, H = Math.ceil(h / 16) * 16;
      const input = await sharp(path.join(IN, t.f)).resize(w, h, { fit: 'fill' }).removeAlpha().toBuffer().then((b) => sharp(b).extend({ right: W - w, bottom: H - h, extendWith: 'copy' }).png().toBuffer());
      return { t, w, h, W, H, input };
    }));
    parts.sort((a, b) => b.H - a.H); // (the large ones first: rows of one height)
    let x = 0, y = 0, row = 0;
    for (const p of parts) {
      if (x + p.W > WIDTH) { x = 0; y += row; row = 0; }
      p.x = x; p.y = y;
      x += p.W; row = Math.max(row, p.H);
      index.tiles[`${p.t.i0}-${p.t.j0}`] = [index.sheets.length, p.x, p.y, p.w, p.h];
    }
    const wide = Math.max(...parts.map((p) => p.x + p.W)), file = `${key}.webp`;
    const out = await sharp({ create: { width: wide, height: y + row, channels: 3, background: '#556040' } })
      .composite(parts.map((p) => ({ input: p.input, left: p.x, top: p.y }))).webp({ quality: 88, effort: 6, smartSubsample: true }).toBuffer();
    fs.writeFileSync(path.join(OUT, file), out);
    index.sheets.push(file);
    bytes += out.length;
  }
  fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(index));
  console.log(`[small-ortho] ${tiles.length} pictures on ${index.sheets.length} sheets, ${(bytes / 1e6).toFixed(2)} MB`);
}
