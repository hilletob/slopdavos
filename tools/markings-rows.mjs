// tools/markings-rows.mjs — the rows of parking bays (tools/markings-clean.mjs), each a straight row of equal bays:
// { x, z (the first bay's middle), dx, dz (from one bay to the next), angle (out of the bay, onto the aisle), w, l, n, c }.
//  - combRows: the rows the photograph shows. The traced strokes hold their separators, but broken, hidden by the parked
//    cars and among glints: a row is a comb, a spacing and a slant that the strokes of one direction fall on. The combs
//    that the most strokes agree on are taken, best first, from the first to the last tooth seen, the hidden teeth between
//    them filled in; noise (strokes of every direction, a building site) makes no comb;
//  - layoutLot: the rows of a car park whose bays the photo does not show: along its mapped aisles, else in double rows
//    with aisles between, laid along its longest side where the most bays fit.
import { pointInRing } from '../js/ground-geometry.js';

const COS = Math.cos((7 * Math.PI) / 180);
export const rowBays = (r) => Array.from({ length: r.n }, (_, k) => ({ x: r.x + r.dx * k, z: r.z + r.dz * k, angle: r.angle, w: r.w, l: r.l }));
/** The corners of a bay, `pad` m wider all round */
export function bayRing(b, pad = 0) {
  const ux = Math.sin(b.angle), uz = Math.cos(b.angle), vx = -uz, vz = ux, out = [];
  for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) out.push(b.x + ux * a * (b.l / 2 + pad) + vx * c * (b.w / 2 + pad), b.z + uz * a * (b.l / 2 + pad) + vz * c * (b.w / 2 + pad));
  return out;
}
/** Whether two bays lie over each other by more than `slack` m */
export function overlap(a, b, slack = 0.35) {
  const dx = b.x - a.x, dz = b.z - a.z;
  if (Math.hypot(dx, dz) > (Math.hypot(a.l, a.w) + Math.hypot(b.l, b.w)) / 2) return false;
  for (const [p, q] of [[a, b], [b, a]]) {
    const ux = Math.sin(p.angle), uz = Math.cos(p.angle), t = q.angle - p.angle, c = Math.abs(Math.cos(t)), s = Math.abs(Math.sin(t));
    if (Math.abs(dx * ux + dz * uz) > (p.l + c * q.l + s * q.w) / 2 - slack) return false;
    if (Math.abs(dx * uz - dz * ux) > (p.w + s * q.l + c * q.w) / 2 - slack) return false;
  }
  return true;
}

/**
 * `strokes`: the traced ones; `free(bay)`: may a bay lie there?; `paint(x, z)`: is there paint on the photo (to follow a
 * row on past its last whole stroke)?; `fair(bays)`: is it ground for a row? Returns the rows
 */
export function combRows(strokes, { free = () => true, paint = () => false, fair = () => true } = {}) {
  const bars = [];
  for (const s of strokes) {
    const n = s.pts.length;
    if (s.w > 0.4) continue;
    const ax = s.pts[0], az = s.pts[1], bx = s.pts[n - 2], bz = s.pts[n - 1], L = Math.hypot(bx - ax, bz - az);
    if (L < 0.3 || L > 12) continue;
    const f = bx < ax || (bx === ax && bz < az) ? -1 : 1;
    bars.push({ x: (ax + bx) / 2, z: (az + bz) / 2, dx: (f * (bx - ax)) / L, dz: (f * (bz - az)) / L, L, c: s.c, used: false });
  }
  const G = 8, grid = new Map();
  for (const b of bars) { const k = `${Math.floor(b.x / G)},${Math.floor(b.z / G)}`; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(b); }
  const near = (x, z, r, all = false) => { const out = []; for (let i = Math.floor((x - r) / G); i <= Math.floor((x + r) / G); i++) for (let j = Math.floor((z - r) / G); j <= Math.floor((z + r) / G); j++) for (const b of grid.get(`${i},${j}`) || []) if (all || (!b.used && b.L >= 0.9)) out.push(b); return out; };
  // The comb through bar `a`: direction its own, teeth every S across it, sliding `shear` along it from tooth to tooth
  const comb = (a, S, shear, u0, dx, dz) => {
    const px = -dz, pz = dx; // (across the bars, along the row)
    const tooth = (k) => {
      const cx = a.x + px * S * k + dx * (u0 + shear * k), cz = a.z + pz * S * k + dz * (u0 + shear * k);
      let on = 0, t = 0;
      const hit = [];
      for (const b of near(cx, cz, 4)) {
        if (Math.abs(b.dx * dx + b.dz * dz) < COS || b.L > 6.8) continue;
        const rx = b.x - cx, rz = b.z - cz, across = rx * px + rz * pz, along = rx * dx + rz * dz;
        if (Math.abs(across) > 0.4) continue;
        const lap = Math.min(2.6, along + b.L / 2) - Math.max(-2.6, along - b.L / 2);
        if (lap < 0.7) continue;
        on += lap; t += across * lap; hit.push(b);
      }
      return on > 0.7 ? { k, on: Math.min(5, on), t: t / on, hit } : null;
    };
    const teeth = [];
    const zero = tooth(0);
    if (zero) teeth.push(zero);
    for (const dir of [1, -1]) for (let k = dir, miss = 0; Math.abs(k) < 60 && miss < 3; k += dir) { const t = tooth(k); if (t) { teeth.push(t); miss = 0; } else miss++; }
    return teeth.sort((p, q) => p.k - q.k);
  };
  const rows = [], seeds = bars.filter((b) => b.L >= 1.8 && b.L <= 6.5).sort((a, b) => b.L - a.L);
  const candidates = [];
  for (const a of seeds) {
    let best = null;
    for (const b of near(a.x, a.z, 4.5)) {
      if (b === a || Math.abs(a.dx * b.dx + a.dz * b.dz) < COS) continue;
      const rx = b.x - a.x, rz = b.z - a.z, across = -rx * a.dz + rz * a.dx, along = rx * a.dx + rz * a.dz, S = Math.abs(across);
      if (S < 2.15 || S > 3.2 || Math.abs(along) > 4) continue;
      // (square rows, and slanting ones: the slide along the bars from one to the next, when both are nearly whole)
      const slides = [0];
      if (a.L > 3.2 && b.L > 3.2 && Math.abs(along) > 0.5) slides.push(along * Math.sign(across));
      const [dx, dz] = a.L >= b.L ? [a.dx, a.dz] : [b.dx, b.dz];
      for (const shear of slides) {
        const teeth = comb(a, S, shear, 0, dx, dz);
        if (teeth.length < 3) continue;
        const span = teeth[teeth.length - 1].k - teeth[0].k, score = teeth.reduce((x, t) => x + t.on, 0) * (teeth.length / (span + 1));
        if (!best || score > best.score) best = { a, S, shear, dx, dz, teeth, score };
      }
    }
    if (best) candidates.push(best);
  }
  candidates.sort((p, q) => q.score - p.score);
  const taken = [];
  for (const cand of candidates) {
    if (cand.a.used) continue;
    const { a, dx, dz, shear } = cand;
    let S = cand.S;
    // the spacing and the first tooth by least squares over the teeth seen, twice
    let t0 = 0, teeth = comb(a, S, shear, 0, dx, dz);
    if (teeth.length < 3) continue;
    for (let round = 0; round < 2; round++) {
      let n = 0, sk = 0, st = 0, skk = 0, skt = 0;
      for (const t of teeth) { const w = t.on, at = t0 + S * t.k + t.t; n += w; sk += w * t.k; st += w * at; skk += w * t.k * t.k; skt += w * t.k * at; }
      const den = n * skk - sk * sk;
      if (Math.abs(den) < 1e-6) break;
      const S1 = (n * skt - sk * st) / den, T = (st - S1 * sk) / n;
      if (S1 < 2.1 || S1 > 3.3 || round) { S = S1; t0 = T; break; }
      teeth = comb({ x: a.x - dz * T, z: a.z + dx * T }, S1, shear, 0, dx, dz);
      S = S1; t0 = 0; a.x += -dz * T; a.z += dx * T;
      if (teeth.length < 3) break;
    }
    if (teeth.length < 3 || S < 2.2 || S > 3.2) continue;
    const span = teeth[teeth.length - 1].k - teeth[0].k, support = teeth.length / (span + 1);
    if (support < 0.5 || teeth.reduce((x, t) => x + t.on, 0) < 5.5) continue;
    // the bays' length and place along the bars: the span the teeth cover
    const px = -dz, pz = dx, ends = [];
    for (const t of teeth) for (const b of t.hit) {
      const u = (b.x - a.x) * dx + (b.z - a.z) * dz - shear * t.k;
      ends.push([u - b.L / 2, u + b.L / 2]);
    }
    ends.sort((p, q) => p[0] - q[0]);
    const lo = ends[Math.floor(ends.length * 0.15)][0], hi = ends.map((e) => e[1]).sort((p, q) => q - p)[Math.floor(ends.length * 0.15)];
    const l = Math.max(4.6, Math.min(5.6, hi - lo)), u = (lo + hi) / 2;
    // noise: in a true row most of the paint round it runs along the bars or square to them
    let k0 = teeth[0].k, k1 = teeth[teeth.length - 1].k;
    // (on past both ends: a tooth is there too when half of its line is paint)
    const painted = (k) => {
      let best = 0;
      for (let o = -0.4; o <= 0.41; o += 0.1) { let on = 0; for (let q = -9; q <= 9; q++) { const v = u + shear * k + (q * l) / 22, w = S * k + t0 + o; if (paint(a.x + px * w + dx * v, a.z + pz * w + dz * v)) on++; } best = Math.max(best, on / 19); }
      return best >= 0.5;
    };
    for (let k = k0 - 1, miss = 0; miss < 3 && k0 - k < 40; k--) if (painted(k)) { k0 = k; miss = 0; } else miss++;
    for (let k = k1 + 1, miss = 0; miss < 3 && k - k1 < 40; k++) if (painted(k)) { k1 = k; miss = 0; } else miss++;
    const mid = (k0 + k1) / 2, cx = a.x + px * (S * mid + t0) + dx * (u + shear * mid), cz = a.z + pz * (S * mid + t0) + dz * (u + shear * mid);
    let good = 0, all = 0, bad = 0;
    for (const b of near(cx, cz, ((k1 - k0) * S) / 2 + 3, true)) {
      const rx = b.x - cx, rz = b.z - cz;
      if (Math.abs(rx * px + rz * pz) > ((k1 - k0) * S) / 2 + 2 || Math.abs(rx * dx + rz * dz) > l / 2 + 1 + Math.abs(shear * (k1 - k0)) / 2) continue;
      const cos = Math.abs(b.dx * dx + b.dz * dz);
      all += b.L; if (cos > 0.97 || cos < 0.25) good += b.L; else bad++;
    }
    if (good < all * 0.7 || bad > 3 + 2.5 * (k1 - k0)) continue;
    if (!fair(Array.from({ length: k1 - k0 }, (_, i) => ({ x: a.x + px * t0 + dx * u + (px * S + dx * shear) * (k0 + i + 0.5), z: a.z + pz * t0 + dz * u + (pz * S + dz * shear) * (k0 + i + 0.5), angle: Math.atan2(dx, dz), w: S, l })))) continue;
    let colour = 0;
    for (const t of teeth) for (const b of t.hit) { colour += b.c === 'y' ? b.L : -b.L; b.used = true; }
    // the runs of bays between the teeth that may lie there
    const angle = Math.atan2(dx, dz), step = { dx: px * S + dx * shear, dz: pz * S + dz * shear };
    let run = null;
    for (let k = k0; k <= k1; k++) {
      const kk = k + 0.5, bay = { x: a.x + px * t0 + dx * u + step.dx * kk, z: a.z + pz * t0 + dz * u + step.dz * kk, angle, w: S, l };
      const ok = k < k1 && free(bay) && !taken.some((o) => overlap(o, bay));
      if (ok) { if (!run) rows.push((run = { x: bay.x, z: bay.z, ...step, angle, w: S, l, n: 0, c: colour > 0 ? 'y' : 'w', teeth: teeth.length })); run.n++; run.last = bay; } else run = null;
    }
    for (const r of rows) if (!r.counted) { r.counted = true; taken.push(...rowBays(r)); }
  }
  return rows.map(({ x, z, dx, dz, angle, w, l, n, c }) => ({ x, z, dx, dz, angle, w, l, n, c }));
}

const BAY_W = 2.5, BAY_D = 5, AISLE = 6, PARALLEL_L = 6, PARALLEL_W = 2.3;
/**
 * The bays of the car park `poly` ([{ x, z }]) laid out by rule: `blocked(x, z)` where none may lie (buildings, water,
 * the streets and aisles with a little to spare), `aisles` the mapped ways through it [{ pts, half }], `standing` the bays
 * mapped one by one in it, `street(x, z)` whether a street lies there.
 */
export function layoutLot(ring, { blocked, aisles, standing = [], street = () => false }) {
  const n = ring.length / 2, inside = (x, z) => pointInRing(ring, x, z);
  const fits = (b, pad = 0.2) => { const r = bayRing(b, -pad); for (let i = 0; i < 8; i += 2) if (!inside(r[i], r[i + 1]) || blocked(r[i], r[i + 1])) return false; return inside(b.x, b.z) && !blocked(b.x, b.z); };
  const clash = (list, b) => list.some((o) => overlap(o, b, 0.1));
  // a straight line of bays from (x, z) along u, their long axis along v: the runs that fit
  const line = (x, z, ux, uz, vx, vz, len, taken, minRun) => {
    const rows = [], angle = Math.atan2(vx, vz);
    let best = [], bestN = 0;
    for (let off = 0; off < BAY_W; off += 0.5) {
      const runs = [];
      let run = null, count = 0;
      for (let t = off + BAY_W / 2; t <= len - BAY_W / 2 + 0.01; t += BAY_W) {
        const b = { x: x + ux * t, z: z + uz * t, angle, w: BAY_W, l: BAY_D };
        if (fits(b) && !clash(taken, b)) { if (!run) runs.push((run = { x: b.x, z: b.z, dx: ux * BAY_W, dz: uz * BAY_W, angle, w: BAY_W, l: BAY_D, n: 0 })); run.n++; } else run = null;
      }
      const kept = runs.filter((r) => r.n >= minRun);
      for (const r of kept) count += r.n;
      if (count > bestN) { best = kept; bestN = count; }
    }
    for (const r of best) { rows.push(r); taken.push(...rowBays(r)); }
    return rows;
  };
  const total = (rows) => rows.reduce((a, r) => a + r.n, 0);
  // Along the mapped aisles, both sides (round their bends, each bay square to the aisle where it lies), then along the
  // lot's own edges where a car still gets in
  const byAisle = [], taken = [...standing];
  for (const { pts, half } of aisles) {
    const cum = [0];
    for (let i = 2; i < pts.length; i += 2) cum.push(cum[cum.length - 1] + Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]));
    const L = cum[cum.length - 1];
    if (L < 5) continue;
    const at = (t) => { let k = 1; while (k < cum.length - 1 && cum[k] < t) k++; const l = cum[k] - cum[k - 1] || 1e-6, f = (t - cum[k - 1]) / l, ux = (pts[2 * k] - pts[2 * k - 2]) / l, uz = (pts[2 * k + 1] - pts[2 * k - 1]) / l; return { x: pts[2 * k - 2] + ux * l * f, z: pts[2 * k - 1] + uz * l * f, ux, uz }; };
    // (the heading at a bend: the mean over a bay's width)
    const heading = (t) => { const p = at(Math.max(0, t - 1.25)), q = at(Math.min(L, t + 1.25)), x = p.ux + q.ux, z = p.uz + q.uz, l = Math.hypot(x, z) || 1; return [x / l, z / l]; };
    for (const s of [-1, 1]) {
      const o = half + 0.35 + BAY_D / 2, runs = [];
      let run = null, t = BAY_W / 2, last = null;
      while (t <= L - BAY_W / 2 + 0.01) {
        const p = at(t), [ux, uz] = heading(t), vx = -uz * s, vz = ux * s, b = { x: p.x + vx * o, z: p.z + vz * o, angle: Math.atan2(-vx, -vz), w: BAY_W, l: BAY_D, step: BAY_W };
        // (none at a hairpin, where they would fan out over each other)
        const q0 = at(Math.max(0, t - 3)), q1 = at(Math.min(L, t + 3));
        if (q0.ux * q1.ux + q0.uz * q1.uz < 0.9) { run = null; last = null; t += 0.5; continue; }
        if (last && overlap(last, b, 0.04)) { t += 0.05; continue; } // (on the inside of a bend: on until the bays clear)
        if (fits(b) && !clash(taken, b) && !runs.some((q) => clash(q, b))) { if (!run) runs.push((run = [])); run.push(b); last = b; t += BAY_W; } else { run = null; last = null; t += 0.5; }
      }
      for (const r of runs) if (r.length >= 3) { taken.push(...r); byAisle.push(...asRows(r)); }
    }
  }
  if (byAisle.length) for (let i = 0; i < n; i++) {
    const ax = ring[2 * i], az = ring[2 * i + 1], bx = ring[(2 * i + 2) % ring.length], bz = ring[(2 * i + 3) % ring.length], L = Math.hypot(bx - ax, bz - az);
    if (L < 6) continue;
    const ux = (bx - ax) / L, uz = (bz - az) / L, s = inside((ax + bx) / 2 - uz * 0.5, (az + bz) / 2 + ux * 0.5) ? 1 : -1, vx = -uz * s, vz = ux * s;
    const front = taken.length;
    for (const r of line(ax + vx * (BAY_D / 2 + 0.2), az + vz * (BAY_D / 2 + 0.2), ux, uz, vx, vz, L, taken, 3)) {
      // (a way in: 4 m free before the row's middle bay)
      const m = rowBays(r)[r.n >> 1], fx = m.x + vx * (BAY_D / 2 + 3), fz = m.z + vz * (BAY_D / 2 + 3);
      const walled = taken.slice(0, front).some((o) => pointInRing(bayRing(o), fx, fz)) || (!inside(fx, fz) && !blocked(fx, fz));
      if (!walled) byAisle.push(r);
    }
  }
  // Double rows with aisles, along the longest edges, from the offset that takes the most bays, clear of `standing`
  const dirs = [];
  for (let i = 0; i < n; i++) { const dx = ring[(2 * i + 2) % ring.length] - ring[2 * i], dz = ring[(2 * i + 3) % ring.length] - ring[2 * i + 1], L = Math.hypot(dx, dz); if (L > 5) dirs.push({ L, ux: dx / L, uz: dz / L }); }
  dirs.sort((p, q) => q.L - p.L);
  const doubleRows = (keep) => {
    let most = [];
    for (const { ux, uz } of dirs.slice(0, 3)) {
      const nx = -uz, nz = ux;
      let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
      for (let i = 0; i < n; i++) { const u = ring[2 * i] * ux + ring[2 * i + 1] * uz, v = ring[2 * i] * nx + ring[2 * i + 1] * nz; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
      for (let shift = 0; shift < (v1 - v0 > 20 ? 16 : Math.max(0.1, v1 - v0 - BAY_D)); shift += 2) for (const first of [0, 1]) {
        const rows = [], used = [...keep];
        for (let v = v0 + 0.1 + shift - 16, k = first; v + BAY_D <= v1; k++) {
          if (v >= v0) { const c = v + BAY_D / 2, s = k % 2 ? -1 : 1; rows.push(...line(ux * u0 + nx * c, uz * u0 + nz * c, ux, uz, nx * s, nz * s, u1 - u0, used, 3)); }
          v += BAY_D + (k % 2 ? 0 : AISLE);
        }
        if (total(rows) > total(most) + (most.length ? 2 : 0)) most = rows;
      }
    }
    return most;
  };
  let grid = doubleRows(standing);
  // (and in the open middle the aisles and the edges leave, clear of the way out of every bay there)
  if (byAisle.length) byAisle.push(...doubleRows([...standing, ...byAisle.flatMap(rowBays).map((b) => ({ ...b, x: b.x + Math.sin(b.angle) * 2.9, z: b.z + Math.cos(b.angle) * 2.9, l: b.l + 5.8 }))]));
  let best = byAisle.length && total(byAisle) >= total(grid) * 0.6 ? byAisle : grid;
  // (a long lot too shallow for that, a lay-by: parallel bays along its longest edges)
  let area = 0;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) area += ring[j] * ring[i + 1] - ring[i] * ring[j + 1];
  if (total(best) < Math.abs(area / 2) / 120) {
    const used = [...standing], rows = [], byStreet = (i) => { const x = (ring[2 * i] + ring[(2 * i + 2) % ring.length]) / 2, z = (ring[2 * i + 1] + ring[(2 * i + 3) % ring.length]) / 2; return [1.5, 3].some((r) => [0, 1, 2, 3, 4, 5, 6, 7].some((k) => street(x + Math.cos((k * Math.PI) / 4) * r, z + Math.sin((k * Math.PI) / 4) * r))) ? 1 : 0; };
    for (const i of Array.from({ length: n }, (_, k) => k).sort((p, q) => byStreet(q) - byStreet(p))) { // (the side at the street first)
      const ax = ring[2 * i], az = ring[2 * i + 1], bx = ring[(2 * i + 2) % ring.length], bz = ring[(2 * i + 3) % ring.length], L = Math.hypot(bx - ax, bz - az);
      if (L < PARALLEL_L) continue;
      const ux = (bx - ax) / L, uz = (bz - az) / L, s = inside((ax + bx) / 2 - uz * 0.5, (az + bz) / 2 + ux * 0.5) ? 1 : -1, o = PARALLEL_W / 2 + 0.2, bays = [];
      for (let t = PARALLEL_L / 2; t <= L - PARALLEL_L / 2 + 0.01; t += PARALLEL_L) {
        const b = { x: ax + ux * t - uz * s * o, z: az + uz * t + ux * s * o, angle: Math.atan2(ux, uz), w: PARALLEL_W, l: PARALLEL_L, step: PARALLEL_L };
        // (a way in: from the street at its side, or over 2.8 m of the lot left free)
        const out = PARALLEL_W / 2 + 1.4, x1 = b.x + uz * s * out, z1 = b.z - ux * s * out, x2 = b.x - uz * s * (out + 1.4), z2 = b.z + ux * s * (out + 1.4);
        const open = [0, 1.5, 3].some((far) => street(x1 + uz * s * far, z1 - ux * s * far)) || (inside(x2, z2) && !used.some((o) => pointInRing(bayRing(o), x2, z2) || pointInRing(bayRing(o), (x2 + b.x) / 2, (z2 + b.z) / 2)));
        if (open && fits(b) && !clash(used, b)) { bays.push(b); used.push(b); }
      }
      rows.push(...asRows(bays));
    }
    if (total(rows) > total(best)) best = rows;
  }
  if (best.length || n < 3) return best;
  // (a small forecourt: whatever bays fit along its longest edge)
  for (const { ux, uz } of dirs.slice(0, 2)) for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
    const rows = line(ring[2 * i] - uz * s * 2.7 - ux * 30, ring[2 * i + 1] + ux * s * 2.7 - uz * 30, ux, uz, -uz * s, ux * s, 60, [...standing], 1);
    if (total(rows) > total(grid)) grid = rows;
  }
  return grid;
}

/** Bays one by one as rows: neighbours in line with the same step */
export function asRows(bays) {
  const rows = [];
  for (const b of bays) {
    const r = rows[rows.length - 1];
    if (r && Math.abs(r.angle - b.angle) < 1e-3 && r.w === b.w && r.l === b.l) {
      const dx = b.x - (r.x + r.dx * (r.n - 1)), dz = b.z - (r.z + r.dz * (r.n - 1));
      if (r.n === 1 ? Math.abs(Math.hypot(dx, dz) - r.step) < 0.02 : Math.hypot(dx - r.dx, dz - r.dz) < 0.02) { r.dx = dx; r.dz = dz; r.n++; continue; }
    }
    rows.push({ x: b.x, z: b.z, dx: 0, dz: 0, angle: b.angle, w: b.w, l: b.l, step: b.step, n: 1 });
  }
  return rows.map(({ x, z, dx, dz, angle, w, l, n }) => ({ x, z, dx, dz, angle, w, l, n }));
}

/**
 * The plain layout: a single bay (kind 'space'), parallel bays along a lot under 3.8 m deep (street-side parking), else
 * perpendicular rows either side of 6 m aisles along the longest edge.
 */
export function simpleRows(ring, kind, blocked) {
  const poly = [];
  for (let i = 0; i < ring.length; i += 2) poly.push({ x: ring[i], z: ring[i + 1] });
  let d = { x: 1, z: 0 }, best = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], L = Math.hypot(b.x - a.x, b.z - a.z);
    if (L > best) { best = L; d = { x: (b.x - a.x) / L, z: (b.z - a.z) / L }; }
  }
  const n = { x: -d.z, z: d.x };
  const us = poly.map((p) => p.x * d.x + p.z * d.z), vs = poly.map((p) => p.x * n.x + p.z * n.z);
  const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs), depth = v1 - v0;
  const at = (u, v) => ({ x: d.x * u + n.x * v, z: d.z * u + n.z * v });
  const fits = (u, v, hu, hv) => {
    for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) {
      const p = at(u + su * hu, v + sv * hv);
      if (!pointInRing(ring, p.x, p.z) || blocked(p.x, p.z)) return false;
    }
    return true;
  };
  const bays = [];
  if (kind === 'space') {
    const long = u1 - u0 >= depth;
    bays.push({ ...at((u0 + u1) / 2, (v0 + v1) / 2), angle: long ? Math.atan2(d.x, d.z) : Math.atan2(n.x, n.z), w: long ? depth : u1 - u0, l: long ? u1 - u0 : depth, step: 0 });
  } else if (depth < 3.8) {
    const v = (v0 + v1) / 2;
    for (let u = u0 + PARALLEL_L / 2 + 0.3; u <= u1 - PARALLEL_L / 2; u += PARALLEL_L) {
      if (fits(u, v, PARALLEL_L / 2 - 0.4, Math.min(PARALLEL_W, depth) / 2 - 0.2)) bays.push({ ...at(u, v), angle: Math.atan2(d.x, d.z), w: PARALLEL_W, l: PARALLEL_L, step: PARALLEL_L });
    }
  } else {
    const rows = [];
    for (let v = v0; v + BAY_D <= v1 + 0.01;) {
      rows.push({ v: v + BAY_D / 2, dir: 1 });
      v += BAY_D;
      if (v + AISLE + BAY_D > v1 + 0.01) break;
      v += AISLE;
      rows.push({ v: v + BAY_D / 2, dir: -1 });
      v += BAY_D;
    }
    for (const row of rows) for (let u = u0 + BAY_W / 2 + 0.3; u <= u1 - BAY_W / 2; u += BAY_W) {
      if (fits(u, row.v, BAY_W / 2 - 0.15, BAY_D / 2 - 0.3)) bays.push({ ...at(u, row.v), angle: Math.atan2(n.x * row.dir, n.z * row.dir), w: BAY_W, l: BAY_D, step: BAY_W });
    }
  }
  return asRows(bays);
}
