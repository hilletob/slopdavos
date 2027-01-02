// tools/pack-terrain.mjs
// The terrain files (data/davos-terrain.bin, data/davos-surroundings.bin) packed for the published site only
// (.github/workflows/pages.yml): 11 MB over the network become 5, the same heights to the last bit (js/packed-terrain.js).
// They lie beside the plain ones, which pages opened before a deploy still ask for; js/terrain.js gets their addresses with
// the content's hash, and play.html fetches them ahead. Before tools/small-js.mjs.
//   node tools/pack-terrain.mjs _site
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { overHeights, overResiduals, unpack } from '../js/packed-terrain.js';

// What the next height is made of beside the one before it: above, above left, above right, two before, two above; in
// 1/256, fitted to each file's heights (least squares weighted towards the small errors)
const WEIGHTS = { 'davos-terrain.bin': [128, -64, 73, -45, -66], 'davos-surroundings.bin': [145, -77, 60, -51, -57] };

const u32 = (...v) => Buffer.from(Uint32Array.from(v).buffer);
const zigzag = (v) => { v = (v << 16) >> 16; return ((v << 1) ^ (v >> 31)) & 0xffff; };
function stream(values, Wide) {
  const more = values.filter((z) => z >= 255);
  return [u32(values.length, more.length), Buffer.from(Uint8Array.from(values, (z) => Math.min(z, 255))), Buffer.from(Wide.from(more).buffer)];
}

/** `file` (a Buffer: one terrain grid or several after each other) packed */
export function pack(file, weights) {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength), out = [Buffer.from('PAK1'), u32(file.length)];
  const word = (at) => (at + 4 <= file.length ? file.toString('latin1', at, at + 4) : ''), raw = (a, b) => out.push(Buffer.from([0]), u32(b - a), file.subarray(a, b));
  let at = 0;
  while (/^ZTR[12]$/.test(word(at))) {
    const base = at, cols = view.getUint16(at + 4, true), heights = [];
    let first = -1;
    at = overHeights(view, base, weights, (a, p) => { if (first < 0) first = a; const h = view.getInt16(a, true); heights.push(zigzag(h - p)); return h; });
    raw(base, first);
    out.push(Buffer.from([1]), Buffer.from(Int16Array.from(weights).buffer), ...stream(heights, Uint16Array));
    if (word(at) !== 'FIN1') continue;
    const V = (view.getUint16(at + 4, true) + 1) ** 2, count = view.getUint32(at + 6, true), steps = [];
    for (let c = 0, k = 0; c < count; c++) { const next = view.getUint32(at + 10 + c * 4, true); steps.push(next - k); k = next; }
    if (steps.some((d) => d < 0)) break; // (not in order: the rest goes as it is)
    const diff = new Array(count * V);
    overResiduals(view, at, cols, (a, p, v, c) => { const h = view.getInt16(a, true); diff[v * count + c] = zigzag(h - p); return h; });
    raw(at, at + 10);
    out.push(Buffer.from([2]), ...stream(steps, Uint32Array), ...stream(diff, Uint16Array));
    at += 10 + count * 4 + count * V * 2;
  }
  if (at < file.length) raw(at, file.length);
  return Buffer.concat(out);
}

const own = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const site = process.argv[2], put = (file, edit) => { const was = readFileSync(join(site, file), 'utf8'), now = edit(was); if (now === was) throw new Error(`${file}: nothing to replace`); writeFileSync(join(site, file), now); };
  const links = [];
  for (const [name, weights] of Object.entries(WEIGHTS)) {
    const file = readFileSync(join(site, 'data', name)), packed = pack(file, weights), to = name.replace('.bin', '-packed.bin');
    if (!Buffer.from(unpack(own(packed))).equals(file)) throw new Error(`${name} does not come back as it was`);
    writeFileSync(join(site, 'data', to), packed);
    const url = `data/${to}?v=${createHash('sha256').update(packed).digest('hex').slice(0, 10)}`;
    put('js/terrain.js', (s) => s.replace(`'../data/${name}'`, `'../${url}'`));
    links.push(`<link rel="preload" as="fetch" crossorigin href="${url}">`);
    console.log(`[pack-terrain] ${name}: ${file.length} -> ${packed.length} bytes`);
  }
  put('play.html', (s) => s.replace('</head>', `${links.join('\n')}\n</head>`));
}
