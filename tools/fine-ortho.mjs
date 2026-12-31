// tools/fine-ortho.mjs — data/ortho-fine/: the finer orthophotos the Ultra graphics show (js/quality.js ULTRA, js/swissimage.js), out of
// the local high-resolution set (npm run data:hires), without the tiles whose ground is drawn from its cover (data/ground-classes/:
// the town and the villages), where no photograph is seen near by. usage: node tools/fine-ortho.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DATA = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data'), FROM = path.join(DATA, 'hires', 'swissimage'), OUT = path.join(DATA, 'ortho-fine');
const read = (...p) => JSON.parse(fs.readFileSync(path.join(...p), 'utf8'));
const index = read(FROM, 'index.json'), covered = new Set(read(DATA, 'ground-classes', 'index.json').tiles.map((t) => `${t.i0}/${t.j0}`));
const tiles = index.tiles.filter((t) => !covered.has(`${t.i0}/${t.j0}`));
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
for (const t of tiles) fs.copyFileSync(path.join(FROM, t.f), path.join(OUT, t.f));
fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify({ ...index, tiles }));
console.log(`[fine-ortho] ${tiles.length} of ${index.tiles.length} tiles`);
