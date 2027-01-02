// The ways on foot and the farm and forest tracks as level benches in the slope.
//
// A path draped on the terrain takes the cross fall of the hillside it crosses: a metre of trodden ground leaning 35°
// (measured over the map: paths 35 % across on average, tracks 33 %, three quarters of their length over 15 %). A real
// path is a bench: level across, cut into the slope on the uphill side and filled on the downhill one. The 8 m terrain
// grid cannot carry a bench a metre wide, so the bench is drawn on top of it (js/city-grid.js: the surface and the fill
// slope down to the ground) and never cut: its height at a point of the way is the HIGHEST ground across its width, so
// the uphill edge lies on the slope and the downhill edge stands on its fill.
//
// Pure functions of the roads and the terrain grid (no three.js): shared by the renderer, by whatever stands or drives
// on a path (js/terrain.js surfaceHeight) and by the tests.
import { CellLists } from './cell-lists.js';
import { gridHeight } from './terrain-grid.js';

const BENCH_KINDS = new Set(['footway', 'path', 'track', 'cycleway', 'pedestrian', 'steps']);
/** Whether the way `r` (a record of DAVOS_DATA.roads) is laid as a bench: the ways off the carriageways, on the ground */
// (`noBench`: a way a hand-built module lays itself, js/post-coop.js the Silvrettaplatz on its slab)
export const isBenched = (r) => BENCH_KINDS.has(r.kind) && !r.bridge && !r.tunnel && !r.sidewalkWay && !r.noBench && !!r.pts && r.pts.length >= 4;
/** Half the width of the bench of way `r` (m) */
export const benchHalf = (r) => Math.max(0.3, (r.width || 2) / 2);

const CELL = 32;
const DENSE = 1; // m between the samples of the ground along a way
const TOLERANCE = 0.04; // m the drawn profile may lie under the sampled one (js/city-grid.js lifts the bench further)
const MAX_STEP = 8; // m between the kept samples at most
const JOIN = 6; // m over which a way's end takes the height of the bench it meets
const MITER_MAX = 1.8;
const JUNCTION = 12; // m round a way's end in which a wider bench cuts it off (widerAt)
const SHOWS = 0.03; // m the ground may stand over a bench's profile and the bench still show (js/city-grid.js lifts it 0.07)
const STEEP = 0.3, MOUTH = 0.4; // m of cross fall from which the narrow way opens that far through the uphill verge (the drawn hillside covers it)
const OVERLAP = 0.04; // m the narrower way still reaches in over the wider one's edge
const REACH = 2; // m beyond a bench's edge that heightAt's `pad` may ask for
const LINES = 48; // ways whose samples' places are kept at once
// On the steepest slopes the fill would stand as a wall (a metre-wide path across a 40° face: 0.85 m, a track 2 m and
// more): the bench's downhill edge stands no higher than this over its ground — [a base, per metre of width]: 1.1 m for
// a track — and the slope takes the bench's uphill edge back instead (the way narrows). A path up to NARROW m wide is
// trodden into the slope rather than built on it: it leans with the hillside, its uphill edge on the ground and its
// downhill one TRODDEN_FILL m over it. A farm or forest track up to WIDE m wide has its bed in the terrain (tools/
// build-davos-terrain.mjs, 4 m cells): what cross fall those leave it takes the same way over TRACK_FILL m
// (not the LEVEL ones: the Schatzalp's sled run goes down it, its times are tuned to the level benches)
const MAX_FILL = [0.3, 0.32], NARROW = 1.6, TRODDEN_FILL = 0.16, WIDE = 4, TRACK_FILL = 0.3, LEVEL = new Set(['Schatzalpstrasse']);

/**
 * The benches of `roads` on `grid` (a parsed terrain). Profiles are made when first asked for.
 *  - profile(r): the bench of way `r`, or null: { n, x, z, h (the bench's height), nx, nz (the vector from the centre
 *    line to the left edge per metre of half width, mitered at the bends), lean (its rise per metre to the left: 0 but
 *    on a trodden path or a track), s (metres along), seg (the index of the
 *    way's segment that the stretch from this sample to the next lies on), half }
 *  - heightAt(x, z, pad = 0): the height of the bench under (x, z), or within `pad` m (2 at most) of its edge: what is
 *    laid along a path wider than its bench (a groomed winter trail) lies level with it; NaN off the benches
 */
export function createBenches(roads, grid) {
  const benched = roads.filter(isBenched), SEGS = 65536;
  // cell -> the ways' segments near it (way's number * SEGS + segment)
  const index = new CellLists((put) => benched.forEach((r, way) => {
    const pad = benchHalf(r) + REACH, p = r.pts;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const x0 = Math.floor((Math.min(p[i], p[i + 2]) - pad) / CELL), x1 = Math.floor((Math.max(p[i], p[i + 2]) + pad) / CELL);
      const z0 = Math.floor((Math.min(p[i + 1], p[i + 3]) - pad) / CELL), z1 = Math.floor((Math.max(p[i + 1], p[i + 3]) + pad) / CELL);
      for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
        put(cx * 65536 + cz, way * SEGS + (i >> 1));
      }
    }
  }));

  // The samples of a way, every DENSE m along it and at its vertices: where they lie (line), and the highest ground across
  // the way there (raw). The heights are kept, the places only of the ways last asked for (a phone sits at its limit, and
  // everything for the whole valley was 90 MB): they are quickly made again, and the same
  const raws = new Map(), lines = new Map();
  const line = (r) => {
    if (!lines.has(r)) sample(r, !raws.has(r));
    return lines.get(r);
  };
  const raw = (r) => {
    if (!raws.has(r)) sample(r, true);
    return raws.get(r);
  };
  const sample = (r, ground) => {
    const p = r.pts, half = benchHalf(r), X = [], Z = [], H = [], S = [], SEG = [], first = [];
    const fill = r.kind === 'path' && half * 2 <= NARROW ? TRODDEN_FILL : r.kind === 'track' && half * 2 <= WIDE && !LEVEL.has(r.name) ? TRACK_FILL : 0, maxFill = MAX_FILL[0] + MAX_FILL[1] * half * 2, T = [];
    let lean = 0; // (of the cross section last read: its rise per metre to the left)
    const across = half > 1 ? [-1, -0.5, 0, 0.5, 1] : [-1, 0, 1];
    const top = (x, z, ux, uz) => {
      if (!ground) return 0;
      if (fill) {
        const l = gridHeight(grid, x - uz * half, z + ux * half), q = gridHeight(grid, x + uz * half, z - ux * half);
        lean = (Math.sign(l - q) * Math.max(0, Math.abs(l - q) - fill)) / (2 * half);
        let h = -Infinity;
        for (const o of across) h = Math.max(h, (o === 1 ? l : o === -1 ? q : gridHeight(grid, x - uz * o * half, z + ux * o * half)) - o * lean * half);
        return h;
      }
      let h = -Infinity, low = Infinity;
      for (const o of across) { const g = gridHeight(grid, x - uz * o * half, z + ux * o * half); if (g > h) h = g; if (g < low) low = g; }
      return Math.min(h, low + maxFill);
    };
    let s = 0, lastU = null;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const ax = p[i], az = p[i + 1], bx = p[i + 2], bz = p[i + 3], L = Math.hypot(bx - ax, bz - az);
      first.push(Math.max(0, X.length - 1));
      if (L < 1e-3) continue;
      const ux = (bx - ax) / L, uz = (bz - az) / L, n = Math.max(1, Math.ceil(L / DENSE));
      // (the vertex shared with the segment before: the higher of the two cross sections)
      if (X.length) { H[X.length - 1] = Math.max(H[X.length - 1], top(ax, az, ux, uz)); T[X.length - 1] = (T[X.length - 1] + lean) / 2; }
      else { X.push(ax); Z.push(az); H.push(top(ax, az, ux, uz)); T.push(lean); S.push(0); SEG.push(i >> 1); }
      first[first.length - 1] = X.length - 1;
      SEG[X.length - 1] = i >> 1;
      for (let m = 1; m <= n; m++) {
        const x = ax + ((bx - ax) * m) / n, z = az + ((bz - az) * m) / n;
        X.push(x); Z.push(z); H.push(top(x, z, ux, uz)); T.push(lean); S.push(s + (L * m) / n); SEG.push(i >> 1);
      }
      s += L; lastU = [ux, uz];
    }
    if (ground) raws.set(r, { H: Float32Array.from(H), T: T.some((v) => v !== 0) ? Float32Array.from(T) : null, first: Uint32Array.from(first), half });
    if (lines.size >= LINES) lines.delete(lines.keys().next().value);
    lines.set(r, { X, Z, S, SEG, first, half, ok: !!lastU });
  };
  // The sampled height of way r's bench at the foot of (x, z) on its segment `seg`, or NaN beyond its width (+ pad);
  // `R`: its heights, raw(r) or laid(r)
  const rawAt = (r, seg, x, z, pad, R) => {
    const p = r.pts, i = seg * 2, ax = p[i], az = p[i + 1], dx = p[i + 2] - ax, dz = p[i + 3] - az, L2 = dx * dx + dz * dz;
    if (L2 < 1e-6) return NaN;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
    const d = Math.hypot(ax + t * dx - x, az + t * dz - z);
    if (d > R.half + pad) return NaN;
    const H = R.H;
    // (the samples of a segment are evenly spaced from its start)
    const k0 = R.first[seg], k1 = seg + 1 < R.first.length ? R.first[seg + 1] : H.length - 1;
    const f = t * (k1 - k0), m = Math.min(k1 - k0 - 1, Math.floor(f)), k = k0 + m;
    rawAt.d = d;
    if (k1 <= k0) return H[k0];
    const lean = R.T ? R.T[k] + (R.T[k + 1] - R.T[k]) * (f - m) : 0;
    const left = lean ? Math.max(-R.half, Math.min(R.half, ((z - az) * dx - (x - ax) * dz) / Math.sqrt(L2))) : 0;
    return H[k] + (H[k + 1] - H[k]) * (f - m) + lean * left;
  };
  const near = (x, z, visit) => {
    const s = index.slot(Math.floor(x / CELL) * 65536 + Math.floor(z / CELL));
    if (s >= 0) for (let k = index.start[s]; k < index.start[s + 1]; k++) { const v = index.values[k]; visit(benched[Math.floor(v / SEGS)], v % SEGS); }
  };

  // The sampled profile with the way's ends raised to the benches they meet (never lowered: the bench stays on the
  // highest ground across it), eased back over JOIN m: as raw(r)
  const laids = new Map();
  const laid = (r) => {
    let out = laids.get(r);
    if (out) return out;
    out = raw(r);
    const R = line(r), low = out.H;
    if (R.ok && R.X.length > 1) {
      for (const end of [0, R.X.length - 1]) {
        let meet = out.H[end];
        near(R.X[end], R.Z[end], (o, seg) => {
          if (o === r) return;
          const h = rawAt(o, seg, R.X[end], R.Z[end], R.half, raw(o));
          if (h > meet) meet = h;
        });
        const rise = meet - low[end];
        if (!(rise > 0.005)) continue;
        if (out.H === low) out = { ...out, H: low.slice() };
        const { H } = out;
        for (let k = 0; k < R.X.length; k++) {
          const d = Math.abs(R.S[k] - R.S[end]);
          if (d < JOIN) H[k] = Math.max(H[k], low[k] + rise * (1 - d / JOIN));
        }
      }
    }
    laids.set(r, out);
    return out;
  };

  const profiles = new Map();
  const profile = (r) => {
    if (!isBenched(r)) return null;
    let P = profiles.get(r);
    if (P !== undefined) return P;
    const { H, T } = laid(r), R = line(r), N = R.X.length, leanAt = (k) => (T ? T[k] : 0);
    if (!R.ok || N < 2) { profiles.set(r, null); return null; }
    // Kept: the way's vertices, and between them whatever the straight line between kept samples would miss by more
    // than TOLERANCE (the terrain's 8 m facets make a few metres of even grade at a time), no more than MAX_STEP m apart
    const keep = new Uint8Array(N);
    const refine = (a, b) => {
      if (b - a < 2) return;
      let worst = 0, at = -1;
      for (let k = a + 1; k < b; k++) {
        const f = (R.S[k] - R.S[a]) / (R.S[b] - R.S[a]);
        const e = Math.abs(H[k] - (H[a] + (H[b] - H[a]) * f)) + Math.abs(leanAt(k) - (leanAt(a) + (leanAt(b) - leanAt(a)) * f)) * R.half;
        if (e > worst) { worst = e; at = k; }
      }
      if (worst <= TOLERANCE) {
        if (R.S[b] - R.S[a] <= MAX_STEP) return;
        at = (a + b) >> 1;
      }
      keep[at] = 1; refine(a, at); refine(at, b);
    };
    const corners = [...new Set(R.first)].filter((k) => k < N - 1);
    corners.push(N - 1);
    for (let c = 0; c < corners.length; c++) { keep[corners[c]] = 1; if (c) refine(corners[c - 1], corners[c]); }
    const idx = [];
    for (let k = 0; k < N; k++) if (keep[k]) idx.push(k);
    const n = idx.length;
    P = { n, half: R.half, x: new Float32Array(n), z: new Float32Array(n), h: new Float32Array(n), lean: new Float32Array(n), nx: new Float32Array(n), nz: new Float32Array(n), s: new Float32Array(n), seg: new Uint16Array(n) };
    for (let m = 0; m < n; m++) {
      const k = idx[m];
      P.x[m] = R.X[k]; P.z[m] = R.Z[k]; P.h[m] = H[k]; P.lean[m] = leanAt(k); P.s[m] = R.S[k]; P.seg[m] = R.SEG[k];
    }
    // The edges: square to the way, mitered where it bends
    const dir = (a, b) => { const dx = P.x[b] - P.x[a], dz = P.z[b] - P.z[a], L = Math.hypot(dx, dz) || 1; return [dx / L, dz / L]; };
    for (let m = 0; m < n; m++) {
      const u = m > 0 ? dir(m - 1, m) : dir(0, 1), v = m < n - 1 ? dir(m, m + 1) : u;
      let mx = -u[1] - v[1], mz = u[0] + v[0];
      const ml = Math.hypot(mx, mz);
      if (ml < 0.3) { mx = -v[1]; mz = v[0]; } // (a hairpin folding back on itself: the edge of the leg leaving it)
      else { const k = Math.min(MITER_MAX, 1 / Math.max(1e-3, (mx / ml) * -u[1] + (mz / ml) * u[0])); mx = (mx / ml) * k; mz = (mz / ml) * k; }
      P.nx[m] = mx; P.nz[m] = mz;
    }
    profiles.set(r, P);
    return P;
  };

  const heightAt = (x, z, pad = 0) => {
    const s = index.slot(Math.floor(x / CELL) * 65536 + Math.floor(z / CELL));
    if (s < 0) return NaN;
    let best = Infinity, h = NaN;
    for (let k = index.start[s], end = index.start[s + 1]; k < end; k++) {
      const c = index.values[k], r = benched[Math.floor(c / SEGS)], v = rawAt(r, c % SEGS, x, z, pad, laid(r));
      if (v === v && rawAt.d < best) { best = rawAt.d; h = v; }
    }
    return h;
  };

  // Where an end of way `r` lies on a wider way's bench: the footprint of that bench round it, as the wider way is drawn
  // (the quads of its profile, OVERLAP m in from its edges), [[x, z] × 4, …] each. What js/city-grid.js draws of `r`
  // stops at them: drawn on to its end, the narrow way's edges and its fill slope cut through the wider one as splinters
  // (`skip(x, z)`: the wider bench itself is not drawn there)
  const widerAt = (r, skip = () => false) => {
    const R = line(r), out = [];
    if (!R.ok || R.X.length < 2) return out;
    for (const end of [0, R.X.length - 1]) {
      const x = R.X[end], z = R.Z[end], wider = new Set();
      near(x, z, (o, seg) => { if (o !== r && benchHalf(o) > R.half + 0.01 && !Number.isNaN(rawAt(o, seg, x, z, 0, raw(o)))) wider.add(o); });
      const quads = [];
      for (const o of wider) {
        const P = profile(o), half = P ? P.half - OVERLAP : 0;
        for (let m = 1; P && m < P.n; m++) {
          const dx = P.x[m] - P.x[m - 1], dz = P.z[m] - P.z[m - 1], t = Math.max(0, Math.min(1, ((x - P.x[m - 1]) * dx + (z - P.z[m - 1]) * dz) / (dx * dx + dz * dz || 1)));
          if (Math.hypot(P.x[m - 1] + t * dx - x, P.z[m - 1] + t * dz - z) > JUNCTION || skip((P.x[m - 1] + P.x[m]) / 2, (P.z[m - 1] + P.z[m]) / 2)) continue;
          // (metre by metre, each edge only as far out as the bench shows: on a steep slope the uphill one lies in the
          // hillside, MAX_FILL, and the narrow way goes on over that strip)
          const n = Math.max(1, Math.ceil(P.s[m] - P.s[m - 1]));
          const at = (i, sgn) => {
            const f = i / n, mix = (v) => v[m - 1] + (v[m] - v[m - 1]) * f, cx = mix(P.x), cz = mix(P.z), h = mix(P.h) + SHOWS, ox = sgn * mix(P.nx), oz = sgn * mix(P.nz);
            const ground = (o) => gridHeight(grid, cx + ox * o, cz + oz * o);
            let out = half;
            while (out > 0 && ground(out) > h + sgn * mix(P.lean) * out) out -= 0.1;
            if (ground(half) - ground(-half) - 2 * sgn * mix(P.lean) * half > STEEP) out -= MOUTH;
            return [cx + ox * Math.max(0, out), cz + oz * Math.max(0, out)];
          };
          for (let i = 1; i <= n; i++) quads.push([at(i - 1, 1), at(i, 1), at(i, -1), at(i - 1, -1)]);
        }
      }
      if (quads.length) out.push({ x, z, quads });
    }
    return out;
  };

  return { profile, heightAt, widerAt, count: benched.length };
}

const extent = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[2] - q[0] * p[i][2]; } return Math.abs(a) / 2; }; // m² from above
/**
 * A polygon ([[x, y, z, …]], any further values are interpolated with it) without what lies over the convex `quads`
 * ([x, z] corners, four or three): the pieces left, seen from above
 */
export function outsideQuads(polygon, quads) {
  let pieces = [polygon];
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const p of polygon) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[2] < z0) z0 = p[2]; if (p[2] > z1) z1 = p[2]; }
  for (const quad of quads) {
    // (most of a junction's quads lie clear of the one triangle: it stays as it is)
    let qx0 = Infinity, qx1 = -Infinity, qz0 = Infinity, qz1 = -Infinity;
    for (const q of quad) { if (q[0] < qx0) qx0 = q[0]; if (q[0] > qx1) qx1 = q[0]; if (q[1] < qz0) qz0 = q[1]; if (q[1] > qz1) qz1 = q[1]; }
    if (qx0 > x1 || qx1 < x0 || qz0 > z1 || qz1 < z0) continue;
    let area = 0;
    for (let i = 0; i < quad.length; i++) { const a = quad[i], b = quad[(i + 1) % quad.length]; area += a[0] * b[1] - b[0] * a[1]; }
    if (Math.abs(area) < 1e-6) continue;
    const next = [];
    for (const piece of pieces) {
      const kept = [];
      let rest = piece;
      for (let i = 0; i < quad.length && rest.length; i++) {
        const a = quad[i], b = quad[(i + 1) % quad.length], sgn = Math.sign(area), inner = [], outer = [];
        const side = (p) => sgn * ((b[0] - a[0]) * (p[2] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]));
        for (let k = 0; k < rest.length; k++) {
          const p = rest[k], q = rest[(k + 1) % rest.length], dp = side(p), dq = side(q);
          if (dp >= 0) inner.push(p);
          if (dp <= 0) outer.push(p);
          if ((dp > 0 && dq < 0) || (dp < 0 && dq > 0)) { const t = dp / (dp - dq), c = p.map((v, j) => v + (q[j] - v) * t); inner.push(c); outer.push(c); }
        }
        if (extent(outer) > 1e-5) kept.push(outer); // (not the seam between two quads)
        rest = extent(inner) > 1e-5 ? inner : [];
      }
      if (rest.length) next.push(...kept); else next.push(piece); // (nothing of it over the quad: left whole)
    }
    pieces = next;
  }
  return pieces;
}
