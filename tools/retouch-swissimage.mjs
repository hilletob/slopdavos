// tools/retouch-swissimage.mjs — paints js/ortho-retouch.js ORTHO_RETOUCH's blemishes out of the orthophoto images in
// data/swissimage/ and (when generated) data/hires/swissimage/, in place (decoded and re-encoded with sharp at the
// fetch's quality). Run by tools/fetch-swissimage.mjs after each fetch; idempotent (a painted blemish has nothing left
// to change but its grain).
// usage: node tools/retouch-swissimage.mjs [--hires]   (default: both profiles that exist)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { blemishesIn, retouch } from '../js/ortho-retouch.js';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const QUALITY = 65;
const only = process.argv.includes('--hires') ? ['hires'] : process.argv.includes('--light') ? ['light'] : ['light', 'hires'];
const profiles = { light: path.join(DIR, '..', 'data', 'swissimage'), hires: path.join(DIR, '..', 'data', 'hires', 'swissimage') };

for (const name of only) {
  const dir = profiles[name], indexFile = path.join(dir, 'index.json');
  if (!fs.existsSync(indexFile)) continue;
  const index = JSON.parse(fs.readFileSync(indexFile, 'utf8'));
  for (const tile of index.tiles) {
    if (!blemishesIn(tile).length) continue;
    const file = path.join(dir, tile.f);
    const { data, info } = await sharp(file).raw().toBuffer({ resolveWithObject: true });
    const n = retouch(data, info.width, info.height, info.channels, tile);
    if (!n) continue;
    const out = await sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels } }).webp({ quality: QUALITY, effort: 6 }).toBuffer();
    fs.writeFileSync(file, out);
    console.log(`[retouch] ${name} ${tile.f}: ${n} px`);
  }
}
