import { inFlatRing as pointInRing } from './ring.js';
export { pointInRing };
// js/ground-geometry.js — the plain 2-D geometry of the vector ground (js/vector-ground.js): arcs sampled into polylines,
// polylines stroked into mitred strips with the road paint's attributes (js/parking.js bayLines: `paint` = metres along,
// period, duty; `side` = the vertex's offset from the line's centre, for the anti-aliased widening; `color`), and the share
// of a rectangle the surfaces cover (the orthophoto loader's coverage, js/swissimage.js). No three.js: shared by the
// browser, the data tool (tools/trace-ground.mjs) and the tests.
// World frame: x east, z south; angles a measured from +x towards +z (a point is cx + r·cos a, cz + r·sin a).

/** The arc [a0, a1] (radians, a0 < a1) as a flat [x, z, …] polyline whose chords stray at most `sagitta` metres */
export function sampleArc(cx, cz, r, a0, a1, sagitta = 0.015) {
  const step = r > sagitta ? 2 * Math.acos(1 - sagitta / r) : Math.PI / 4;
  const n = Math.max(2, Math.ceil((a1 - a0) / Math.min(step, Math.PI / 8)));
  const out = new Array((n + 1) * 2);
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out[2 * i] = cx + r * Math.cos(a);
    out[2 * i + 1] = cz + r * Math.sin(a);
  }
  if (a1 - a0 >= 2 * Math.PI - 1e-9) { out[2 * n] = out[0]; out[2 * n + 1] = out[1]; } // (a full circle closes exactly)
  return out;
}

/** The points of a line record ({ pts } or { arc: [cx, cz, r, a0, a1] }) */
export function linePoints(line, sagitta = 0.015) {
  return line.arc ? sampleArc(...line.arc, sagitta) : line.pts;
}

export function polylineLength(pts) {
  let L = 0;
  for (let i = 2; i < pts.length; i += 2) L += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]);
  return L;
}

const MITRE_LIMIT = 3;

/**
 * Strokes a polyline of `width` metres into a strip of quads (two triangles each, counter-clockwise seen from above),
 * mitred at the joints so that the corners neither gap nor double up (the mitre capped at MITRE_LIMIT half-widths).
 * A polyline whose last point is its first is closed. Appends to out = { positions, paint, side, color } (plain arrays).
 */
export function strokePolyline(pts, width, colour, out, maxPiece = Infinity) {
  // drop repeated points
  const p = [];
  for (let i = 0; i < pts.length; i += 2) {
    const n = p.length;
    if (n && Math.abs(p[n - 2] - pts[i]) < 1e-6 && Math.abs(p[n - 1] - pts[i + 1]) < 1e-6) continue;
    p.push(pts[i], pts[i + 1]);
  }
  let n = p.length / 2;
  const closed = n > 3 && Math.abs(p[0] - p[2 * n - 2]) < 1e-6 && Math.abs(p[1] - p[2 * n - 1]) < 1e-6;
  if (closed) { p.length -= 2; n--; }
  if (n < 2) return out;
  const hw = width / 2;
  const segs = closed ? n : n - 1;
  // unit normals (left of the direction of travel, (−dz, dx)) of each segment
  const nx = new Float64Array(segs), nz = new Float64Array(segs);
  for (let s = 0; s < segs; s++) {
    const a = s, b = (s + 1) % n;
    const dx = p[2 * b] - p[2 * a], dz = p[2 * b + 1] - p[2 * a + 1], L = Math.hypot(dx, dz) || 1;
    nx[s] = -dz / L; nz[s] = dx / L;
  }
  // the offset of each vertex (the mitre)
  const ox = new Float64Array(n), oz = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const sIn = closed ? (i - 1 + segs) % segs : i - 1, sOut = closed ? i % segs : i;
    const hasIn = sIn >= 0 && (closed || i > 0), hasOut = sOut < segs && (closed || i < n - 1);
    let mx, mz, k = hw;
    if (hasIn && hasOut) {
      mx = nx[sIn] + nx[sOut]; mz = nz[sIn] + nz[sOut];
      const m = Math.hypot(mx, mz);
      if (m < 1e-6) { mx = nx[sOut]; mz = nz[sOut]; } else {
        mx /= m; mz /= m;
        const cos = mx * nx[sOut] + mz * nz[sOut];
        k = Math.min(hw / Math.max(cos, 1e-6), hw * MITRE_LIMIT);
      }
    } else if (hasOut) { mx = nx[sOut]; mz = nz[sOut]; } else { mx = nx[sIn]; mz = nz[sIn]; }
    ox[i] = mx * k; oz[i] = mz * k;
  }
  let along = 0;
  for (let s = 0; s < segs; s++) {
    const a = s, b = (s + 1) % n;
    const ax = p[2 * a], az = p[2 * a + 1], bx = p[2 * b], bz = p[2 * b + 1];
    const L = Math.hypot(bx - ax, bz - az);
    // (in pieces of `maxPiece` at most: a draped layer is split where its edges are long, and a corner put on a quad's
    // diagonal would carry the mean of its two sides' offsets, nothing, which the paint's shader reads as no width)
    const k = Math.max(1, Math.ceil(L / maxPiece));
    for (let q = 0; q < k; q++) {
      const f0 = q / k, f1 = (q + 1) / k, lerp = (p0, p1, f) => p0 + (p1 - p0) * f;
      const px0 = lerp(ax, bx, f0), pz0 = lerp(az, bz, f0), px1 = lerp(ax, bx, f1), pz1 = lerp(az, bz, f1);
      const sx0 = lerp(ox[a], ox[b], f0), sz0 = lerp(oz[a], oz[b], f0), sx1 = lerp(ox[a], ox[b], f1), sz1 = lerp(oz[a], oz[b], f1);
      const A = along + L * f0, B = along + L * f1;
      // (a − o, b + o, b − o), (a − o, a + o, b + o): the order of js/parking.js bayLines, facing up
      const corners = [
        [px0 - sx0, pz0 - sz0, A, -sx0, -sz0], [px1 + sx1, pz1 + sz1, B, sx1, sz1], [px1 - sx1, pz1 - sz1, B, -sx1, -sz1],
        [px0 - sx0, pz0 - sz0, A, -sx0, -sz0], [px0 + sx0, pz0 + sz0, A, sx0, sz0], [px1 + sx1, pz1 + sz1, B, sx1, sz1]
      ];
      for (const [x, z, t, sx, sz] of corners) {
        out.positions.push(x, 0, z);
        out.paint.push(t, 1, 1);
        out.side.push(sx, sz);
        out.color.push(colour[0], colour[1], colour[2]);
      }
    }
    along += L;
  }
  return out;
}

// --- Areas -------------------------------------------------------------------------------------------------------------
export const pointInSurface = (s, x, z) => pointInRing(s.ring, x, z) && !(s.holes || []).some((h) => pointInRing(h, x, z));

export function ringBounds(ring) {
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < ring.length; i += 2) {
    b[0] = Math.min(b[0], ring[i]); b[1] = Math.min(b[1], ring[i + 1]); b[2] = Math.max(b[2], ring[i]); b[3] = Math.max(b[3], ring[i + 1]);
  }
  return b;
}

/** Distance from (x, z) to the nearest edge of a ring */
export function ringDistance(ring, x, z) {
  let d = Infinity;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const ax = ring[j], az = ring[j + 1], dx = ring[i] - ax, dz = ring[i + 1] - az, L2 = dx * dx + dz * dz;
    const t = L2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)) : 0;
    d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return d;
}

/** The share (0…1) of the rectangle [x0, z0, x1, z1] that the surfaces cover, sampled every `step` metres */
export function chunkCoverage(surfaces, [x0, z0, x1, z1], step = 2) {
  const near = surfaces.map((s) => ({ s, b: s.bounds || ringBounds(s.ring) })).filter(({ b }) => b[2] >= x0 && b[0] <= x1 && b[3] >= z0 && b[1] <= z1);
  if (!near.length) return 0;
  let hit = 0, total = 0;
  for (let z = z0 + step / 2; z < z1; z += step) for (let x = x0 + step / 2; x < x1; x += step) {
    total++;
    for (const { s, b } of near) if (x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3] && pointInSurface(s, x, z)) { hit++; break; }
  }
  return total ? hit / total : 0;
}

/**
 * A flat polygon (`rings`: its outline and holes, [x, z, …] each, even-odd) as triangles cut along a square grid and its
 * cells' diagonals (from the corner of the least x and z to the opposite one, as the terrain's own triangles run,
 * js/terrain-grid.js gridHeight): draped, every triangle lies flat on one of the terrain's, however large. A cell wholly
 * inside is two triangles; only the cells the outline passes through are cut finer, into strips between its corners.
 * grid: { minX, minZ, cell, parts(x0, z0) → into how many squares a side the cell at (x0, z0) is cut (the terrain's fine
 * level) }. Returns the positions (y 0), counter-clockwise seen from above.
 */
export function tiledPolygon(rings, { minX, minZ, cell, parts = () => 1 }) {
  const out = [], edges = [], rows = new Map();
  let bx0 = Infinity, bz0 = Infinity, bx1 = -Infinity, bz1 = -Infinity;
  for (const r of rings) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const ax = r[j], az = r[j + 1], bx = r[i], bz = r[i + 1];
    bx0 = Math.min(bx0, bx); bx1 = Math.max(bx1, bx); bz0 = Math.min(bz0, bz); bz1 = Math.max(bz1, bz);
    if (ax === bx && az === bz) continue;
    edges.push(az <= bz ? { ax, az, bx, bz } : { ax: bx, az: bz, bx: ax, bz: az });
  }
  const row = (z) => Math.floor((z - minZ) / cell);
  for (const e of edges) for (let j = row(e.az); j <= row(e.bz); j++) { if (!rows.has(j)) rows.set(j, []); rows.get(j).push(e); }
  const xAt = (e, z) => e.ax + ((e.bx - e.ax) * (z - e.az)) / (e.bz - e.az);
  const tri = (a, b, c) => { const cross = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (Math.abs(cross) < 1e-7) return; const [p, q] = cross > 0 ? [c, b] : [b, c]; out.push(a[0], 0, a[1], p[0], 0, p[1], q[0], 0, q[1]); };
  // a convex piece of the square at (x0, z0), cut along its diagonal
  const piece = (poly, x0, z0) => {
    const d = poly.map(([x, z]) => x - x0 - (z - z0));
    for (const sign of [1, -1]) {
      const part = [];
      for (let i = 0; i < poly.length; i++) {
        const j = (i + 1) % poly.length, a = d[i] * sign, b = d[j] * sign;
        if (a >= -1e-9) part.push(poly[i]);
        if ((a > 1e-9 && b < -1e-9) || (a < -1e-9 && b > 1e-9)) { const t = a / (a - b); part.push([poly[i][0] + (poly[j][0] - poly[i][0]) * t, poly[i][1] + (poly[j][1] - poly[i][1]) * t]); }
      }
      for (let i = 2; i < part.length; i++) tri(part[0], part[i - 1], part[i]);
    }
  };
  const square = (x0, z0, x1, z1, near) => {
    // (the heights where something changes: the corners in the square, and where an edge passes its sides)
    const zs = [z0, z1], here = [];
    for (const e of near) {
      if (e.bz <= z0 || e.az >= z1 || Math.max(e.ax, e.bx) <= x0 || Math.min(e.ax, e.bx) >= x1) { for (const z of [e.az, e.bz]) if (z > z0 && z < z1 && e.az === e.bz) zs.push(z); continue; }
      here.push(e);
      for (const z of [e.az, e.bz]) if (z > z0 && z < z1) zs.push(z);
      if (e.bx !== e.ax) for (const x of [x0, x1]) { const t = (x - e.ax) / (e.bx - e.ax), z = e.az + (e.bz - e.az) * t; if (t > 0 && t < 1 && z > z0 && z < z1) zs.push(z); }
    }
    const inside = (z) => { let on = false; for (const e of near) if (e.az <= z && e.bz > z && xAt(e, z) < x0 + 1e-9) on = !on; return on; };
    if (!here.length) { if (inside((z0 + z1) / 2)) piece([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], x0, z0); return; }
    zs.sort((a, b) => a - b);
    for (let i = 1; i < zs.length; i++) {
      const za = zs[i - 1], zb = zs[i];
      if (zb - za < 1e-4) continue;
      const zm = (za + zb) / 2, cuts = here.filter((e) => e.az <= zm && e.bz > zm).map((e) => ({ e, x: xAt(e, zm) })).filter((c) => c.x >= x0 + 1e-9 && c.x < x1).sort((a, b) => a.x - b.x);
      let on = inside(zm), left = [x0, x0];
      const clamp = (x) => Math.max(x0, Math.min(x1, x));
      for (const { e } of cuts) {
        const at = [clamp(xAt(e, za)), clamp(xAt(e, zb))];
        if (on) piece([[left[0], za], [at[0], za], [at[1], zb], [left[1], zb]], x0, z0);
        on = !on; left = at;
      }
      if (on) piece([[left[0], za], [x1, za], [x1, zb], [left[1], zb]], x0, z0);
    }
  };
  for (let j = row(bz0); j <= row(bz1); j++) {
    const near = rows.get(j) || [];
    for (let i = Math.floor((bx0 - minX) / cell); i <= Math.floor((bx1 - minX) / cell); i++) {
      const x = minX + i * cell, z = minZ + j * cell, k = Math.max(1, parts(x, z)), s = cell / k;
      for (let b = 0; b < k; b++) for (let a = 0; a < k; a++) square(x + a * s, z + b * s, x + (a + 1) * s, z + (b + 1) * s, near);
    }
  }
  return out;
}

/**
 * A polyline with a point more wherever it passes from one of the terrain's triangles into the next (the grid of
 * tiledPolygon, its diagonals too): a narrow strip stroked along it and draped point by point lies on the ground all the
 * way. (Cut across as a flat shape instead, terrain-grid.js cutToGrid, a strip gets corners on the diagonals of its
 * quads, whose offset from the strip's middle is about nothing, and the paint's shader reads that as no width.)
 */
export function cutAtGrid(pts, { minX, minZ, cell, parts = () => 1 }) {
  const out = [pts[0], pts[1]];
  for (let i = 2; i < pts.length; i += 2) {
    const ax = pts[i - 2], az = pts[i - 1], dx = pts[i] - ax, dz = pts[i + 1] - az, at = [];
    // where u = k / R passes along the line, u one of x, z, x − z in cells; between two lines of the grid only where
    // that cell is cut finer
    for (const [u0, du] of [[(ax - minX) / cell, dx / cell], [(az - minZ) / cell, dz / cell], [(ax - minX - (az - minZ)) / cell, (dx - dz) / cell]]) {
      if (Math.abs(du) < 1e-9) continue;
      const R = 4, k0 = Math.ceil(Math.min(u0, u0 + du) * R), k1 = Math.floor(Math.max(u0, u0 + du) * R); // (quarters: every fine level's lines are among them)
      for (let k = k0; k <= k1; k++) {
        const t = (k / R - u0) / du;
        if (t <= 1e-4 || t >= 1 - 1e-4) continue;
        const n = k % R === 0 ? 1 : parts(minX + Math.floor((ax + dx * t - minX) / cell) * cell, minZ + Math.floor((az + dz * t - minZ) / cell) * cell);
        if ((k * n) % R === 0) at.push(t);
      }
    }
    at.sort((p, q) => p - q);
    let last = 0;
    const L = Math.hypot(dx, dz);
    for (const t of at) if ((t - last) * L > 0.02 && (1 - t) * L > 0.02) { out.push(ax + dx * t, az + dz * t); last = t; }
    out.push(pts[i], pts[i + 1]);
  }
  return out;
}
