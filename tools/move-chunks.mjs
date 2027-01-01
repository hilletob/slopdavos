// tools/move-chunks.mjs — run once after the map's rectangle has grown to the north or the west (js/davos-frame.js): the ground's
// pictures are named by their chunk's place in the terrain grid (data/swissimage, data/ortho-fine, data/ground-classes: <i0>-<j0>.webp),
// which the new corner shifts. Renames them and their index entries, drops those off the mapped fields and those of a chunk that
// was cut short at the old edge. Then: node tools/fetch-swissimage.mjs --missing.
// usage: node tools/move-chunks.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FRAME, FIELD, WORLD_BOUNDS, inMap } from '../js/davos-frame.js';

const DATA = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data'), MARGIN = 32, SIDE = FIELD + 2 * MARGIN;
for (const name of ['swissimage', 'ortho-fine', 'ground-classes']) {
  const dir = path.join(DATA, name), file = path.join(dir, 'index.json'), index = JSON.parse(fs.readFileSync(file, 'utf8')), kept = [], moves = [];
  for (const t of index.tiles) {
    const i0 = (t.x0 + MARGIN - WORLD_BOUNDS[0]) / FRAME.terrainCell, j0 = (t.z0 + MARGIN - WORLD_BOUNDS[1]) / FRAME.terrainCell, whole = t.x1 - t.x0 === SIDE && t.z1 - t.z0 === SIDE;
    if (!whole || !inMap(t.x0 + SIDE / 2, t.z0 + SIDE / 2)) { fs.rmSync(path.join(dir, t.f), { force: true }); continue; }
    const f = `${i0}-${j0}.webp`;
    moves.push([t.f, f]);
    kept.push({ ...t, f, i0, j0 });
  }
  // (by way of a name of its own: the new name of one may be the old one of another)
  for (const [a] of moves) fs.renameSync(path.join(dir, a), path.join(dir, `moving-${a}`));
  for (const [a, b] of moves) fs.renameSync(path.join(dir, `moving-${a}`), path.join(dir, b));
  fs.writeFileSync(file, JSON.stringify({ ...index, tiles: kept }));
  console.log(`[move-chunks] ${name}: ${kept.length} of ${index.tiles.length} pictures kept`);
}
