// tools/markings-yards.mjs — the asphalt off the mapped streets (yards, forecourts, drives, the strips between a car
// park and its street), for tools/markings-clean.mjs: the 0.1 m aerial crops read at 0.2 m into flags (grey and even:
// paved; dark without green: paved ground in shade; green; warm in tone or strewn with fragments of "paint": gravel, a
// building site), the paved ground closed over cars, paint and the gaps to the streets, car parks and houses round it,
// opened (no slivers), its edge smoothed and straightened. A yard reaches under what borders it (the streets, the houses'
// walls, the car parks), so that no strip of the photo stays between them and its soft edge lies hidden there; the cells'
// yards overlap at the cells' edges.
import { createRequire } from 'node:module';
import { components, componentPolygon } from './sports-fit.mjs';

const sharp = createRequire(import.meta.url)('sharp');
export const RES = 0.2;
const PAVED = 1, SHADE = 2, GREEN = 4, WARM = 8, SEEN = 16;
export const PAINT = 32;
export const isPaved = (flag) => (flag & (PAVED | SHADE)) > 0;
export const isSoft = (flag) => (flag & (GREEN | WARM)) > 0;
const MARGIN = 50; // px (10 m) of the neighbours round a cell

/** Mean over a (2r + 1)² window of `a` (w × h), the window cut at the edges */
function boxMean(a, w, h, r) {
  const W = w + 1, sum = new Float64Array(W * (h + 1)), out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += a[y * w + x]; sum[(y + 1) * W + x + 1] = sum[y * W + x + 1] + row; } }
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
      out[y * w + x] = (sum[y1 * W + x1] - sum[y0 * W + x1] - sum[y1 * W + x0] + sum[y0 * W + x0]) / ((x1 - x0) * (y1 - y0));
    }
  }
  return out;
}

/** The flags of a cell's crop (`img`, 0.1 m, `margin` m round the cell), at 0.2 m, without the margin: Uint8Array n × n */
export async function cellFlags(img, margin = 2) {
  const { data, info } = await sharp(img).raw().toBuffer({ resolveWithObject: true });
  const w = info.width >> 1, h = info.height >> 1, c = info.channels;
  const R = new Float32Array(w * h), G = new Float32Array(w * h), B = new Float32Array(w * h), S = new Float32Array(w * h), V = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let r = 0, g = 0, b = 0;
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const p = ((2 * y + j) * info.width + 2 * x + i) * c; r += data[p]; g += data[p + 1]; b += data[p + 2]; }
    r /= 1020; g /= 1020; b /= 1020;
    const k = y * w + x, v = Math.max(r, g, b);
    R[k] = r; G[k] = g; B[k] = b; V[k] = v; S[k] = v ? (v - Math.min(r, g, b)) / v : 0;
  }
  const r = boxMean(R, w, h, 3), g = boxMean(G, w, h, 3), b = boxMean(B, w, h, 3), s = boxMean(S, w, h, 3), v = boxMean(V, w, h, 3);
  const m = Math.round(margin / RES), W = w - 2 * m, H = h - 2 * m, out = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = (y + m) * w + x + m, warm = (r[k] - b[k]) / Math.max(v[k], 1e-3), green = (g[k] - (r[k] + b[k]) / 2) / Math.max(v[k], 1e-3);
    let f = SEEN;
    if (green > 0.075) f |= GREEN;
    else if (warm > 0.115 && v[k] > 0.25) f |= WARM;
    else if (s[k] < 0.2 && v[k] >= 0.2 && v[k] < 0.86) f |= PAVED;
    else if (v[k] < 0.26 && green < -0.045 && b[k] >= r[k] * 0.97) f |= SHADE; // (a lawn in shade keeps a tinge of green)
    out[y * W + x] = f;
  }
  return { flags: out, n: W };
}

/** Squared distances (px) to the nearest set pixel of `a` */
function distances(a, w, h) {
  const INF = 1e9, f = new Float64Array(Math.max(w, h)), d = new Float64Array(Math.max(w, h)), v = new Int32Array(Math.max(w, h)), z = new Float64Array(Math.max(w, h) + 1), out = new Float64Array(w * h);
  const line = (n) => {
    let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < n; q++) {
      let s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]);
      while (s <= z[k]) { k--; s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]); }
      v[++k] = q; z[k] = s; z[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) ** 2 + f[v[k]]; }
  };
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = a[y * w + x] ? 0 : INF; line(h); for (let y = 0; y < h; y++) out[y * w + x] = d[y]; }
  for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = out[y * w + x]; line(w); for (let x = 0; x < w; x++) out[y * w + x] = d[x]; }
  return out;
}
export const grown = (a, w, h, r) => { const d = distances(a, w, h), out = new Uint8Array(w * h), q = (r / RES) ** 2; for (let i = 0; i < out.length; i++) out[i] = d[i] <= q ? 1 : 0; return out; };
const inverse = (a) => { const out = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) out[i] = a[i] ? 0 : 1; return out; };
export const shrunk = (a, w, h, r) => inverse(grown(inverse(a), w, h, r));

/** A raster over [x0, z0] + n pixels of RES: fill(ring), stroke(pts, half) set its pixels */
export function raster(x0, z0, n) {
  const a = new Uint8Array(n * n);
  const fill = (rings, value = 1) => {
    const all = Array.isArray(rings[0]) ? rings : [rings];
    let zmin = Infinity, zmax = -Infinity;
    for (const r of all) for (let i = 1; i < r.length; i += 2) { zmin = Math.min(zmin, r[i]); zmax = Math.max(zmax, r[i]); }
    for (let y = Math.max(0, Math.floor((zmin - z0) / RES)); y <= Math.min(n - 1, Math.ceil((zmax - z0) / RES)); y++) {
      const z = z0 + (y + 0.5) * RES, xs = [];
      for (const r of all) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z)) xs.push(r[i] + ((z - r[i + 1]) / (r[j + 1] - r[i + 1])) * (r[j] - r[i]));
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.max(0, Math.ceil((xs[k] - x0) / RES - 0.5)); x <= Math.min(n - 1, Math.floor((xs[k + 1] - x0) / RES - 0.5)); x++) a[y * n + x] = value;
    }
  };
  const stroke = (p, half) => {
    for (let i = 2; i < p.length; i += 2) {
      const ax = p[i - 2], az = p[i - 1], bx = p[i], bz = p[i + 1], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9;
      for (let y = Math.max(0, Math.floor((Math.min(az, bz) - half - z0) / RES)); y <= Math.min(n - 1, Math.ceil((Math.max(az, bz) + half - z0) / RES)); y++) {
        for (let x = Math.max(0, Math.floor((Math.min(ax, bx) - half - x0) / RES)); x <= Math.min(n - 1, Math.ceil((Math.max(ax, bx) + half - x0) / RES)); x++) {
          const px = x0 + (x + 0.5) * RES, pz = z0 + (y + 0.5) * RES, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / L2));
          if (Math.hypot(ax + dx * t - px, az + dz * t - pz) <= half) a[y * n + x] = 1;
        }
      }
    }
  };
  return { a, fill, stroke };
}

const GAP = 1.5, SLIVER = 0.9, SEAM = 0.8;
/**
 * The yards of one cell: `box` its square, `flagsAt(i, j)` the flags of the cell i, j squares away (or null), and what
 * lies round it: roads, walks [{ pts, half }] (a road's piece beside it: { ring }), buildings, lots [ring], keepOut [rings] (sports grounds, water, the beds of
 * the railway as { pts, half }), bays [ring] (asphalt in any case), litter [[x, z] …] the fragments of false paint.
 * Returns [{ kind: 'yard', ring, holes }].
 */
export function cellYards({ box, flagsAt, roads, walks, buildings, lots, keepOut, bays, litter }) {
  const core = Math.round((box[2] - box[0]) / RES), n = core + 2 * MARGIN, x0 = box[0] - MARGIN * RES, z0 = box[1] - MARGIN * RES, N = n * n;
  const flags = new Uint8Array(N);
  for (const [i, j] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const f = flagsAt(i, j);
    if (!f) continue;
    const ox = MARGIN + i * core, oy = MARGIN + j * core;
    for (let y = Math.max(0, oy); y < Math.min(n, oy + core); y++) for (let x = Math.max(0, ox); x < Math.min(n, ox + core); x++) flags[y * n + x] = f[(y - oy) * core + x - ox];
  }
  const R = () => raster(x0, z0, n), road = R(), walk = R(), house = R(), lot = R(), out = R(), must = R();
  for (const r of roads) if (r.ring) road.fill(r.ring); else road.stroke(r.pts, r.half);
  for (const r of walks) walk.stroke(r.pts, r.half);
  for (const r of buildings) house.fill(r);
  for (const r of lots) lot.fill(r);
  for (const r of keepOut) if (r.pts) out.stroke(r.pts, r.half); else out.fill(r);
  for (const r of bays) must.fill(r);
  // (a building site, gravel: where the tracer saw fragments of paint in every direction, six and more within 5 m)
  const count = new Float32Array(N);
  for (const [x, z] of litter) { const i = Math.floor((x - x0) / RES), j = Math.floor((z - z0) / RES); if (i >= 0 && j >= 0 && i < n && j < n) count[j * n + i]++; }
  const litterMean = boxMean(count, n, n, 25), DENSE = 7 / (51 * 51);
  const solid = new Uint8Array(N), base = new Uint8Array(N), green = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    solid[i] = road.a[i] || house.a[i] || lot.a[i] ? 1 : 0;
    green[i] = flags[i] & (GREEN | WARM) && !must.a[i] ? 1 : 0;
    base[i] = must.a[i] || (flags[i] & (PAVED | SHADE) && litterMean[i] < DENSE && !out.a[i]) ? 1 : 0;
  }
  // the paved ground is paved in daylight somewhere: a patch of shade alone is none
  {
    const cc = components({ w: n, h: n, a: base, cell: RES, x0, z0 }), lit = new Map();
    for (let i = 0; i < N; i++) if (cc.labels[i] && flags[i] & PAVED) lit.set(cc.labels[i], (lit.get(cc.labels[i]) || 0) + 1);
    const size = new Map(cc.comps.map((c) => [c.id, c.n]));
    for (let i = 0; i < N; i++) { const l = cc.labels[i]; if (l && !must.a[i] && (lit.get(l) || 0) < size.get(l) * 0.25) base[i] = 0; }
  }
  // closed together with what stands round it (over cars, paint, kerbs and the gaps between), then opened
  let u = new Uint8Array(N);
  for (let i = 0; i < N; i++) u[i] = solid[i] || base[i];
  const closed = shrunk(grown(u, n, n, GAP), n, n, GAP);
  const byRoad = grown(road.a, n, n, GAP + 0.2), byLot = grown(lot.a, n, n, GAP + 0.2);
  for (let i = 0; i < N; i++) if (closed[i] && !u[i] && (out.a[i] || (green[i] && !(byRoad[i] && byLot[i])))) closed[i] = 0;
  // (a strip along a house alone must stand by itself; one along a street or a car park belongs to it)
  const open = new Uint8Array(N);
  for (let i = 0; i < N; i++) open[i] = closed[i] && (!house.a[i] || road.a[i] || lot.a[i] || must.a[i]) ? 1 : 0;
  const firm = grown(shrunk(open, n, n, SLIVER), n, n, SLIVER), byFirm = grown(firm, n, n, 0.8);
  for (let i = 0; i < N; i++) u[i] = firm[i] || (closed[i] && byFirm[i]) || house.a[i] ? 1 : 0;
  // the edge smoothed: what most of the 2 m round a point is
  const f = new Float32Array(N);
  for (let i = 0; i < N; i++) f[i] = u[i];
  const m1 = boxMean(f, n, n, 6), m2 = boxMean(m1, n, n, 4);
  const inner = { road: shrunk(road.a, n, n, 0.5), house: shrunk(house.a, n, n, 0.4), lot: shrunk(lot.a, n, n, 0.4), walk: walk.a };
  const yard = new Uint8Array(N), own = new Uint8Array(N), lo = MARGIN - Math.round(SEAM / RES), hi = MARGIN + core + Math.round(SEAM / RES);
  for (let y = lo; y < hi; y++) for (let x = lo; x < hi; x++) {
    const i = y * n + x;
    if (!(m2[i] > 0.5 || must.a[i]) || out.a[i] || inner.road[i] || inner.house[i] || inner.lot[i] || (inner.walk[i] && !must.a[i])) continue;
    yard[i] = 1;
    own[i] = solid[i] ? 0 : 1; // (really a yard's, not the edge under a street or a house)
  }
  const g = { w: n, h: n, a: yard, cell: RES, x0, z0 }, cc = components(g), area = new Map(), lotSide = new Map(), street = new Set(), seam = new Set();
  for (let y = lo; y < hi; y++) for (let x = lo; x < hi; x++) {
    const i = y * n + x, l = cc.labels[i];
    if (!l) continue;
    if (own[i]) { area.set(l, (area.get(l) || 0) + RES * RES); if (byRoad[i] || must.a[i]) street.add(l); if (byLot[i]) lotSide.set(l, (lotSide.get(l) || 0) + RES * RES); }
    if (x === lo || y === lo || x === hi - 1 || y === hi - 1) seam.add(l);
  }
  const result = [];
  for (const comp of cc.comps) {
    const a = area.get(comp.id) || 0, l = lotSide.get(comp.id) || 0;
    // (a patch no street or car park reaches is a terrace or a path's landing, no yard, unless it is large)
    if (a < (seam.has(comp.id) ? 5 : l > a * 0.5 ? 2 : street.has(comp.id) || l ? 18 : 80)) continue;
    const poly = componentPolygon(cc, g, comp, 0.5, 14);
    if (poly.ring && poly.ring.length >= 6) result.push({ kind: 'yard', ring: poly.ring, holes: poly.holes.map((h) => h.ring).filter((h) => h && h.length >= 6), area: a });
  }
  return result;
}
