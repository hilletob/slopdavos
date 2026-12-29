// js/character/library.js
// The people's pieces (assets/models/character/, tools/build-character.mjs): geometry, joints, faces and expressions as
// typed arrays, and their pictures in one texture array that every figure shares (one material, one draw a figure).
import * as THREE from 'three/webgpu';
import { releaseImageAfterUpload } from '../gpu-memory.js';

const HOME = new URL('../../assets/models/character/', import.meta.url);

/** people.bin unpacked → { ...header, piece(name) } */
export function readPeople(buffer) {
  const len = new DataView(buffer).getUint32(0, true), header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, len))), start = Math.ceil((4 + len) / 4) * 4;
  const cache = new Map();
  const piece = (name) => {
    if (cache.has(name)) return cache.get(name);
    const e = header.pieces[name];
    if (!e) throw new Error(`[character] no piece ${name}`);
    const n = e.verts[0], back = (at) => { const b = new Uint8Array(buffer, start + at, n * 2), out = new Uint16Array(n); for (let i = 0; i < n; i++) out[i] = i - (b[i] | (b[n + i] << 8)); return out; }, near = back(e.near);
    const strip = (o, l) => { // (the build's strip(): triangles along shared edges)
      const t = e.tris[l], out = new Uint16Array(t * 3);
      if (!o) return out;
      const code = new Uint8Array(buffer, start + o.at, t + o.refs * 2); let r = t, high = e.verts[l + 1] || 0;
      const next = () => { const d = code[r] | (code[r + o.refs] << 8); r++; return d ? high - d : high++; };
      for (let i = 0; i < t; i++) { const k = i * 3, c = code[i]; if (c === 3) { out[k] = next(); out[k + 1] = next(); } else { out[k] = out[k - 3 + [2, 0, 1][c]]; out[k + 1] = out[k - 3 + [1, 2, 0][c]]; } out[k + 2] = next(); }
      return out;
    };
    const open = (at, out, c) => { // (tools/build-character.mjs packed())
      const two = out.BYTES_PER_ELEMENT === 2, b = new Uint8Array(buffer, start + at, n * c * (two ? 2 : 1));
      for (let k = 0; k < c; k++) for (let i = 0; i < n; i++) out[i * c + k] = (two ? b[k * 2 * n + i] | (b[(k * 2 + 1) * n + i] << 8) : b[k * n + i]) + (i ? out[near[i] * c + k] : 0);
      return out;
    };
    const bytes = (o) => (o ? { d: open(o.at, new Int8Array(n * 3), 3), k: o.k / 127 } : null);
    const p = {
      ...e, name, n,
      pos: open(e.pos, new Int16Array(n * 3), 3), twin: back(e.twin), uv: open(e.uv, new Uint16Array(n * 2), 2),
      boneAt: open(e.boneAt, new Uint8Array(n * 4), 4), weight: open(e.weight, new Uint8Array(n * 4), 4), zone: new Uint8Array(buffer, start + e.zone, n),
      index: e.index.map(strip), bodies: e.bodies.map(bytes),
      faces: e.faces ? Object.fromEntries(Object.entries(e.faces).map(([k, l]) => [k, l.map(bytes)])) : null, expressions: e.expressions ? e.expressions.map(bytes) : null
    };
    cache.set(name, p);
    return p;
  };
  return { ...header, piece };
}

export const TILE = 512;
/** Where a grey tile lies in the texture array: { layer, x, y: its quarter, channel } */
export const greyPlace = (i) => ({ layer: i >> 4, channel: i % 4, x: (i >> 2) & 1, y: (i >> 3) & 1 });
export const skinPlace = (lib, i) => ({ layer: Math.ceil(lib.greyTiles / 16) + (i >> 2), channel: 4, x: i & 1, y: (i >> 1) & 1 });

async function picture(name, scale) {
  const r = await fetch(new URL(name, HOME));
  if (!r.ok) throw new Error(`[character] ${name} ${r.status}`);
  const b = await r.blob(), full = await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const w = full.width * scale, h = full.height * scale, c = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
  const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high'; g.drawImage(full, 0, 0, w, h); full.close?.();
  const d = g.getImageData(0, 0, w, h).data;
  c.width = c.height = 0; // (a phone keeps a canvas's memory until it is told)
  return { d, w };
}
/** The pictures in one array of layers 2 × 2 tiles large: the grey tiles four to a layer's quarter (r, g, b, a), then the colours */
async function pictures(lib, scale) {
  const t = TILE * scale, side = t * 2, greyLayers = Math.ceil(lib.greyTiles / 16), layers = greyLayers + 2, data = new Uint8Array(side * side * 4 * layers);
  // (rows turned over: v runs up)
  const tile = (src, w, sx, sy, p, put) => { for (let y = 0; y < t; y++) for (let x = 0; x < t; x++) put(((p.layer * side + (p.y * t + t - 1 - y)) * side + p.x * t + x) * 4, ((sy * t + y) * w + sx * t + x) * 4, src); };
  const jobs = [];
  for (let s = 0; s * lib.strip < lib.greyTiles; s++) jobs.push(picture(`grey-${s}.webp`, scale).then(({ d, w }) => { for (let k = 0; k < lib.strip && s * lib.strip + k < lib.greyTiles; k++) { const p = greyPlace(s * lib.strip + k); tile(d, w, k % 4, k >> 2, p, (o, i) => { data[o + p.channel] = d[i]; }); } }));
  jobs.push(picture('skin.webp', scale).then(({ d, w }) => { for (let k = 0; k < 8; k++) tile(d, w, k % 4, k >> 2, skinPlace(lib, k), (o, i) => { data[o] = d[i]; data[o + 1] = d[i + 1]; data[o + 2] = d[i + 2]; data[o + 3] = 255; }); }));
  await Promise.all(jobs);
  const map = new THREE.DataArrayTexture(data, side, side, layers);
  map.format = THREE.RGBAFormat; map.type = THREE.UnsignedByteType; map.colorSpace = THREE.NoColorSpace;
  map.minFilter = THREE.LinearMipmapLinearFilter; map.magFilter = THREE.LinearFilter; map.generateMipmaps = true; map.anisotropy = 4; map.needsUpdate = true;
  return map;
}

let library = null;
/** Everything, once (a promise): the pieces, and `map`, their pictures (`scale` 0.5: a phone's) */
export function loadPeople({ scale = 1 } = {}) {
  library ??= (async () => {
    const r = await fetch(new URL('people.bin.gz', HOME));
    if (!r.ok) throw new Error(`[character] people ${r.status}`);
    // (a server that unpacks .gz itself hands over the plain bytes)
    let raw = await r.arrayBuffer(); const h = new Uint8Array(raw, 0, 2);
    if (h[0] === 0x1f && h[1] === 0x8b) raw = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const lib = readPeople(raw);
    lib.map = await pictures(lib, scale);
    if (scale < 1) releaseImageAfterUpload(lib.map); // (a phone: its 6 MB of pixels once more in the page)
    return lib;
  })().catch((e) => { library = null; throw e; });
  return library;
}
