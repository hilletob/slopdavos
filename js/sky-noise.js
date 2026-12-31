// js/sky-noise.js — the clouds' noise as one picture that repeats at its edges (no three.js here; js/sky-clouds.js draws with it).
// Red: the heaps, round and lumpy; green: the small curls at their edges; blue: the wide field that gathers them into banks;
// alpha: the high ice clouds' streaks. Red, blue and alpha are spread evenly over 0..1 (each value as often as any other), so
// that "above 1 - cover" really covers that share of the sky.

const hash = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 2246822519); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const wrap = (i, n) => ((i % n) + n) % n;
const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);

/** Gradient noise of nx × ny cells that repeats after them, at u, v in 0..1: about -0.7 .. 0.7 */
function gradient(u, v, nx, ny, seed) {
  const x = u * nx, y = v * ny, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const at = (i, j) => { const a = hash(wrap(x0 + i, nx), wrap(y0 + j, ny), seed) * Math.PI * 2; return Math.cos(a) * (fx - i) + Math.sin(a) * (fy - j); };
  const sx = ease(fx), a = at(0, 0), b = at(1, 0), c = at(0, 1), d = at(1, 1);
  const top = a + (b - a) * sx, low = c + (d - c) * sx;
  return top + (low - top) * ease(fy);
}
/** How near the nearest of the n × n scattered points is: 1 on it, 0 a cell away (round heaps) */
function heaps(u, v, n, seed) {
  const x = u * n, y = v * n, x0 = Math.floor(x), y0 = Math.floor(y);
  let best = 9;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = wrap(x0 + i, n), cy = wrap(y0 + j, n), dx = x0 + i + hash(cx, cy, seed) - x, dy = y0 + j + hash(cx, cy, seed + 1) - y;
    best = Math.min(best, dx * dx + dy * dy);
  }
  return 1 - Math.min(1, Math.sqrt(best));
}
/** The values of `a` replaced by their rank among them, 0..1 */
function evened(a) {
  let lo = Infinity, hi = -Infinity;
  for (const v of a) { if (v < lo) lo = v; if (v > hi) hi = v; }
  const BINS = 4096, k = (BINS - 1) / Math.max(1e-9, hi - lo), count = new Float64Array(BINS);
  for (const v of a) count[Math.round((v - lo) * k)]++;
  for (let i = 1; i < BINS; i++) count[i] += count[i - 1];
  return a.map((v) => count[Math.round((v - lo) * k)] / a.length);
}

/** The picture, size × size, as RGBA bytes */
export function cloudNoise(size) {
  const n = size * size, heap = new Float32Array(n), curl = new Float32Array(n), field = new Float32Array(n), ice = new Float32Array(n);
  for (let j = 0, k = 0; j < size; j++) for (let i = 0; i < size; i++, k++) {
    const u = i / size, v = j / size;
    const soft = gradient(u, v, 4, 4, 1) + gradient(u, v, 9, 9, 2) * 0.5 + gradient(u, v, 19, 19, 3) * 0.25;
    heap[k] = soft * 0.9 + heaps(u, v, 7, 11) * 0.5 + heaps(u, v, 15, 13) * 0.26 + heaps(u, v, 31, 17) * 0.13;
    curl[k] = heaps(u, v, 24, 23) * 0.55 + heaps(u, v, 53, 29) * 0.3 + gradient(u, v, 90, 90, 31) * 0.2;
    field[k] = gradient(u, v, 3, 3, 41) + gradient(u, v, 7, 7, 43) * 0.4;
    // (streaks along u, bent by a slow wave)
    const bend = v + gradient(u, v, 3, 3, 53) * 0.09;
    ice[k] = gradient(u, bend, 3, 14, 59) + gradient(u, bend, 6, 37, 61) * 0.6 + gradient(u, bend, 13, 90, 67) * 0.35 + gradient(u, v, 3, 4, 71) * 1.1;
  }
  const out = new Uint8Array(n * 4), H = evened(heap), F = evened(field), I = evened(ice);
  for (let k = 0; k < n; k++) {
    out[k * 4] = H[k] * 255; out[k * 4 + 1] = Math.min(1, Math.max(0, curl[k])) * 255; out[k * 4 + 2] = F[k] * 255; out[k * 4 + 3] = I[k] * 255;
  }
  return out;
}
