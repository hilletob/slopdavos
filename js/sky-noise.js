// js/sky-noise.js — the clouds' noise as one picture that repeats at its edges (no three.js here; js/sky-clouds.js draws with it).
// Red: the heaps, round and lumpy; green: the small curls at their edges; blue: the wide field that gathers them into banks;
// alpha: the high ice clouds' streaks. Red, blue and alpha are spread evenly over 0..1 (each value as often as any other), so
// that "above 1 - cover" really covers that share of the sky.

const hash = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 2246822519); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const wrap = (i, n) => ((i % n) + n) % n;
const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);

/** Gradient noise of nx × ny cells that repeats after them, at u, v in 0..1: about -0.7 .. 0.7. Returns the function of u, v
 *  (the lattice's directions worked out once: every pixel asks for the four round it, each a cosine and a sine) */
function gradient(nx, ny, seed) {
  const X = new Float64Array(nx * ny), Y = new Float64Array(nx * ny);
  for (let j = 0, k = 0; j < ny; j++) for (let i = 0; i < nx; i++, k++) { const a = hash(i, j, seed) * Math.PI * 2; X[k] = Math.cos(a); Y[k] = Math.sin(a); }
  return (u, v) => {
    const x = u * nx, y = v * ny, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    const i0 = wrap(x0, nx), i1 = wrap(x0 + 1, nx), j0 = wrap(y0, ny) * nx, j1 = wrap(y0 + 1, ny) * nx;
    const sx = ease(fx), a = X[j0 + i0] * fx + Y[j0 + i0] * fy, b = X[j0 + i1] * (fx - 1) + Y[j0 + i1] * fy;
    const c = X[j1 + i0] * fx + Y[j1 + i0] * (fy - 1), d = X[j1 + i1] * (fx - 1) + Y[j1 + i1] * (fy - 1);
    const top = a + (b - a) * sx, low = c + (d - c) * sx;
    return top + (low - top) * ease(fy);
  };
}
/** How near the nearest of the n × n scattered points is: 1 on it, 0 a cell away (round heaps). Returns the function of u, v */
function heaps(n, seed) {
  const X = new Float64Array(n * n), Y = new Float64Array(n * n);
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) { X[k] = hash(i, j, seed); Y[k] = hash(i, j, seed + 1); }
  return (u, v) => {
    const x = u * n, y = v * n, x0 = Math.floor(x), y0 = Math.floor(y);
    let best = 9;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const k = wrap(y0 + j, n) * n + wrap(x0 + i, n), dx = x0 + i + X[k] - x, dy = y0 + j + Y[k] - y, q = dx * dx + dy * dy;
      if (q < best) best = q;
    }
    return 1 - Math.min(1, Math.sqrt(best));
  };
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
  const g0 = gradient(4, 4, 1), g1 = gradient(9, 9, 2), g2 = gradient(19, 19, 3), g3 = gradient(90, 90, 31), g4 = gradient(3, 3, 41), g5 = gradient(7, 7, 43), g6 = gradient(3, 3, 53), g7 = gradient(3, 14, 59), g8 = gradient(6, 37, 61), g9 = gradient(13, 90, 67), g10 = gradient(3, 4, 71);
  const h0 = heaps(7, 11), h1 = heaps(15, 13), h2 = heaps(31, 17), h3 = heaps(24, 23), h4 = heaps(53, 29);
  for (let j = 0, k = 0; j < size; j++) for (let i = 0; i < size; i++, k++) {
    const u = i / size, v = j / size;
    const soft = g0(u, v) + g1(u, v) * 0.5 + g2(u, v) * 0.25;
    heap[k] = soft * 0.9 + h0(u, v) * 0.5 + h1(u, v) * 0.26 + h2(u, v) * 0.13;
    curl[k] = h3(u, v) * 0.55 + h4(u, v) * 0.3 + g3(u, v) * 0.2;
    field[k] = g4(u, v) + g5(u, v) * 0.4;
    // (streaks along u, bent by a slow wave)
    const bend = v + g6(u, v) * 0.09;
    ice[k] = g7(u, bend) + g8(u, bend) * 0.6 + g9(u, bend) * 0.35 + g10(u, v) * 1.1;
  }
  const out = new Uint8Array(n * 4), H = evened(heap), F = evened(field), I = evened(ice);
  for (let k = 0; k < n; k++) {
    out[k * 4] = H[k] * 255; out[k * 4 + 1] = Math.min(1, Math.max(0, curl[k])) * 255; out[k * 4 + 2] = F[k] * 255; out[k * 4 + 3] = I[k] * 255;
  }
  return out;
}
