// tools/surface.mjs — reads the surface model's tiles that tools/fetch-surface.py keeps
import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import path from 'node:path';

const CACHE = path.resolve(import.meta.dirname, 'data/cache/surface'), tiles = new Map();
/** The surface's height at a world point in the world frame (m a.s.l. − 1558), or null */
export function surfaceAt(x, z) {
  const E = 2782500 + x, N = 1185500 - z, e = Math.floor(E / 1000), n = Math.floor(N / 1000), k = `${e}-${n}`;
  if (!tiles.has(k)) {
    const f = path.join(CACHE, `${k}.u16.gz`), b = existsSync(f) ? gunzipSync(readFileSync(f)) : null;
    tiles.set(k, b && new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)));
  }
  const t = tiles.get(k), v = t ? t[Math.floor(((n + 1) * 1000 - N) * 2) * 2000 + Math.floor((E - e * 1000) * 2)] : 0;
  return v > 1 ? v / 20 - 1558 : null;
}
