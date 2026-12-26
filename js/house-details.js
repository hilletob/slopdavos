import { groundHeight } from './terrain.js';
import { onWall, wallFrame } from './spital-data.js';

// The joinery of the houses modelled piece by piece after a photograph (the two houses by the level crossing in
// js/dischma-crossing.js, the Walserhuus in js/walserhuus.js), where the windows a wall's material draws in even bays are not
// good enough: casement windows with their casing, sashes, shutters and flower boxes, panelled and glazed doors, wrought
// grilles, rafters and scrolled brackets under the eaves, flights of steps, picket fences, dry stone walls. Everything goes
// into the buckets a Builder (js/building-kit.js) has anyway, the vertex-coloured 'trim' and the 'glass' lit at night, so a
// house in this detail costs triangles and no draw call. Only the faces that are seen are drawn.
//
// `F` is a wall's frame (js/spital-data.js wallFrame: `s` along it with 0 on the left of someone standing before it, `o` out
// of it); heights are the world's.

/** The world point [x, y, z] at (s, o, y) of a wall's frame */
export const at = (F, s, o, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };

/**
 * A box in a wall's frame with only the faces that are seen: `faces` a string of f (the front, out of the wall), k (the
 * back), e (the two ends), t (the top), u (the underside)
 */
export function piece(B, F, s0, s1, o0, o1, y0, y1, colour, faces = 'fetu', bucket = 'trim') {
  const P = (s, o, y) => at(F, s, o, y), opt = { colour };
  if (faces.includes('f')) B.quad(bucket, P(s0, o1, y0), P(s1, o1, y0), P(s1, o1, y1), P(s0, o1, y1), undefined, opt);
  if (faces.includes('k')) B.quad(bucket, P(s1, o0, y0), P(s0, o0, y0), P(s0, o0, y1), P(s1, o0, y1), undefined, opt);
  if (faces.includes('e')) {
    B.quad(bucket, P(s0, o0, y0), P(s0, o1, y0), P(s0, o1, y1), P(s0, o0, y1), undefined, opt);
    B.quad(bucket, P(s1, o1, y0), P(s1, o0, y0), P(s1, o0, y1), P(s1, o1, y1), undefined, opt);
  }
  if (faces.includes('t')) B.quad(bucket, P(s0, o1, y1), P(s1, o1, y1), P(s1, o0, y1), P(s0, o0, y1), undefined, opt);
  if (faces.includes('u')) B.quad(bucket, P(s0, o0, y0), P(s1, o0, y0), P(s1, o1, y0), P(s0, o1, y0), undefined, opt);
}

/** A flat face before a wall, `o` out of it */
export const pane = (B, F, s0, s1, o, y0, y1, colour = null, bucket = 'glass') =>
  B.quad(bucket, at(F, s0, o, y0), at(F, s1, o, y0), at(F, s1, o, y1), at(F, s0, o, y1), undefined, { colour });

/** A beam from a to b ([x, y, z], the middle of its top face), `w` wide and `h` deep; its ends only where `ends` */
export function beam(B, a, b, w, h, colour, { ends = true, top = true } = {}) {
  const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1;
  const nx = (-dz / l) * (w / 2), nz = (dx / l) * (w / 2), opt = { colour };
  const [A, C, D, E] = [[a, 1], [b, 1], [b, -1], [a, -1]].map(([p, k]) => [p[0] + nx * k, p[1], p[2] + nz * k]);
  const low = (p) => [p[0], p[1] - h, p[2]];
  if (top) B.quad('trim', A, C, D, E, undefined, opt);
  B.quad('trim', low(A), low(C), C, A, undefined, opt);
  B.quad('trim', low(D), low(E), E, D, undefined, opt);
  B.quad('trim', low(E), low(D), low(C), low(A), undefined, opt);
  if (ends) {
    B.quad('trim', low(E), low(A), A, E, undefined, opt);
    B.quad('trim', low(C), low(D), D, C, undefined, opt);
  }
}

/**
 * A casement window: its casing round it, the sashes (`leaves` side by side) with their bars, the panes lit at night.
 * W = { s (its middle), w, y0, y1, leaves, rails ([shares of the height]), sash, casing (its colour; none: the wall runs up
 * to the sash), rim (the casing's width), hood (a drip board over it), sill, shutters (their colour: open, flat on the wall),
 * flowers (their colour: a box before it) }
 */
export function casement(B, F, W) {
  const { s, w, y0, y1, leaves = 2, rails = [], sash = [0.6, 0.59, 0.55], casing = null, rim = 0.1, bar = 0.035 } = W;
  const a = s - w / 2, b = s + w / 2;
  if (casing) piece(B, F, a - rim, b + rim, 0, 0.05, y0 - rim, y1 + rim, casing, 'fetu');
  pane(B, F, a, b, 0.075, y0, y1, sash, 'trim');
  const lw = (b - a) / leaves, ys = [0, ...rails, 1].map((f) => y0 + (y1 - y0) * f), rows = ys.length - 1;
  for (let i = 0; i < leaves; i++) for (let k = 0; k < rows; k++) {
    pane(B, F, a + lw * i + bar * 1.5, a + lw * (i + 1) - bar * 1.5, 0.1, ys[k] + (k ? bar * 0.6 : bar * 1.8), ys[k + 1] - (k === rows - 1 ? bar * 1.8 : bar * 0.6));
  }
  if (W.hood) piece(B, F, a - rim - 0.08, b + rim + 0.08, 0, 0.17, y1 + rim, y1 + rim + 0.06, W.hood, 'fetu');
  if (W.sill) piece(B, F, a - rim, b + rim, 0, 0.16, y0 - 0.09, y0 - 0.02, W.sill, 'fetu');
  if (W.shutters) {
    const sw = W.shutterWidth || (w / 2) * 0.92;
    for (const [c, d] of [[a - rim - sw, a - rim - 0.02], [b + rim + 0.02, b + rim + sw]]) {
      piece(B, F, c, d, 0.02, 0.07, y0 - 0.06, y1 + 0.06, W.shutters, 'fet');
      for (const f of [0.18, 0.82]) piece(B, F, c + 0.04, d - 0.04, 0.07, 0.1, y0 + (y1 - y0) * f - 0.05, y0 + (y1 - y0) * f + 0.05, W.shutters.map((v) => v * 0.8), 'f');
    }
  }
  if (W.flowers) flowerBox(B, F, a, b, y0 - 0.12, W.flowers);
}

/** A flower box before a wall under `y`, its flowers a row of tufts over it */
export function flowerBox(B, F, s0, s1, y, colour, o = 0.06) {
  piece(B, F, s0, s1, o, o + 0.2, y - 0.2, y, [0.1, 0.055, 0.03], 'fetu');
  const n = Math.max(2, Math.round((s1 - s0) / 0.24)), d = (s1 - s0) / n;
  for (let i = 0; i < n; i++) {
    const m = s0 + (i + 0.5) * d, h = 0.13 + 0.08 * ((i * 7) % 3) * 0.5, c = i % 3 === 1 ? [0.05, 0.12, 0.03] : colour;
    piece(B, F, m - d * 0.55, m + d * 0.55, o - 0.02, o + 0.24, y, y + h, c, 'fet');
  }
}

/** A wrought grille standing out before a window: upright bars, two rails, its feet curled back to the wall */
export function grille(B, F, s0, s1, y0, y1, colour = [0.025, 0.025, 0.028]) {
  const n = Math.max(3, Math.round((s1 - s0) / 0.15)), o = 0.2;
  for (let i = 0; i <= n; i++) {
    const s = s0 + ((s1 - s0) * i) / n;
    piece(B, F, s - 0.012, s + 0.012, o, o + 0.024, y0, y1 + (i % 2 ? 0.1 : 0.03), colour, 'fe');
  }
  for (const y of [y0 + 0.12, (y0 + y1) / 2, y1 - 0.1]) piece(B, F, s0, s1, o - 0.005, o + 0.03, y - 0.014, y + 0.014, colour, 'ftu');
  for (const s of [s0, s1]) for (const y of [y0 + 0.12, y1 - 0.1]) piece(B, F, s - 0.014, s + 0.014, 0, o, y - 0.014, y + 0.014, colour, 'etu');
}

/** A leaf (a door's, a garage's) with panels raised on it: `cols` by the shares `rows` (each its height's part) */
export function panelledLeaf(B, F, s0, s1, y0, y1, colour, { cols = 2, rows = [0.33, 0.33, 0.34], o = 0.05, gap = 0.1 } = {}) {
  piece(B, F, s0, s1, 0, o, y0, y1, colour, 'fet');
  const w = (s1 - s0 - gap) / cols, H = y1 - y0 - gap, dark = colour.map((v) => v * 0.55), light = colour.map((v) => v * 1.18);
  let y = y0 + gap;
  for (const r of rows) {
    const h = H * r - gap;
    for (let i = 0; i < cols; i++) {
      const a = s0 + gap + w * i, b = a + w - gap;
      // (the panel's shadowed edge, the panel over it)
      pane(B, F, a, b, o + 0.012, y, y + h, dark, 'trim');
      pane(B, F, a + 0.025, b - 0.012, o + 0.026, y + 0.012, y + h - 0.03, light, 'trim');
    }
    y += h + gap;
  }
}

/** Rafters under a flat eave: from the wall `out` m to the edge, their tops at `y`, `pitch` m apart between s0 and s1 */
export function rafters(B, F, s0, s1, out, y, colour, { pitch = 0.95, w = 0.11, h = 0.17, tip = 0.08 } = {}) {
  const n = Math.max(1, Math.round((s1 - s0) / pitch));
  for (let i = 0; i <= n; i++) {
    const s = s0 + ((s1 - s0) * i) / n, a = s - w / 2, b = s + w / 2, P = (q, o, yy) => at(F, q, o, yy), opt = { colour };
    // (their undersides run up towards the edge)
    B.quad('trim', P(a, 0, y - h), P(b, 0, y - h), P(b, out, y - tip), P(a, out, y - tip), undefined, opt);
    B.quad('trim', P(a, 0, y - h), P(a, out, y - tip), P(a, out, y), P(a, 0, y), undefined, opt);
    B.quad('trim', P(b, out, y - tip), P(b, 0, y - h), P(b, 0, y), P(b, out, y), undefined, opt);
    B.quad('trim', P(a, out, y - tip), P(b, out, y - tip), P(b, out, y), P(a, out, y), undefined, opt);
  }
}

/** A purlin's bracket: beams corbelled out over each other, each a step shorter than the one over it and rounded off at its
 *  end; its top at `y`, `out` m long */
export function bracket(B, F, s, out, y, colour, { w = 0.2, steps = 3, h = 0.24 } = {}) {
  for (let k = 0; k < steps; k++) {
    const l = out * (1 - (k * 0.62) / steps), y1 = y - k * h, y0 = y1 - h;
    const P = (q, o, yy) => at(F, q, o, yy), opt = { colour: colour.map((v) => v * (1 - k * 0.1)) }, c = Math.min(0.16, l * 0.3);
    for (const [q, dir] of [[s - w / 2, 1], [s + w / 2, -1]]) {
      const side = [P(q, 0, y0), P(q, l - c, y0), P(q, l, y0 + h * 0.55), P(q, l, y1), P(q, 0, y1)];
      const pts = dir > 0 ? side : [...side].reverse();
      for (let i = 1; i + 1 < pts.length; i++) B.tri('trim', pts[0], pts[i], pts[i + 1], undefined, opt);
    }
    B.quad('trim', P(s - w / 2, l, y0 + h * 0.55), P(s + w / 2, l, y0 + h * 0.55), P(s + w / 2, l, y1), P(s - w / 2, l, y1), undefined, opt);
    B.quad('trim', P(s - w / 2, l - c, y0), P(s + w / 2, l - c, y0), P(s + w / 2, l, y0 + h * 0.55), P(s - w / 2, l, y0 + h * 0.55), undefined, opt);
    B.quad('trim', P(s - w / 2, 0, y0), P(s + w / 2, 0, y0), P(s + w / 2, l - c, y0), P(s - w / 2, l - c, y0), undefined, opt);
  }
}

/**
 * A flight of steps along a wall from (s0, y0), its top, to (s1, y1), its foot, between o0 and o1 out of it: open treads
 * between two strings (`open`), or solid steps down to `foot(s)`
 */
export function flight(B, F, s0, y0, s1, y1, o0, o1, { tread, string = tread, open = false, foot = null }) {
  const n = Math.max(1, Math.round((y0 - y1) / 0.18)), dy = (y0 - y1) / n, ds = (s1 - s0) / n;
  for (let i = 0; i < n; i++) {
    const y = y0 - dy * (i + 1), a = Math.min(s0 + ds * i, s0 + ds * (i + 1)), b = a + Math.abs(ds);
    if (open) piece(B, F, a - 0.02, b + 0.02, o0 + 0.05, o1 - 0.05, y - 0.05, y, tread, 'ketuf');
    else piece(B, F, a, b, o0, o1, foot(a + (b - a) / 2), y, tread, 'fet');
  }
  if (!open) return;
  for (const o of [o0 + 0.04, o1 - 0.04]) beam(B, at(F, s0, o, y0 + 0.02), at(F, s1, o, y1 + 0.06), 0.06, 0.26, string);
}

/** A parapet of upright boards between two points of a wall's frame, its foot and top sloped from y0 to y1 */
export function boards(B, F, [sa, oa, ya], [sb, ob, yb], h, colour, { pitch = 0.16, rail = colour.map((v) => v * 0.8) } = {}) {
  const l = Math.hypot(sb - sa, ob - oa), n = Math.max(1, Math.round(l / pitch));
  const p = (f, dy) => at(F, sa + (sb - sa) * f, oa + (ob - oa) * f, ya + (yb - ya) * f + dy);
  for (let i = 0; i < n; i++) {
    const a = (i + 0.06) / n, b = (i + 0.94) / n, c = colour.map((v) => v * (0.82 + 0.36 * (((i * 37) % 11) / 11)));
    B.quad('trim', p(a, 0), p(b, 0), p(b, h), p(a, h), undefined, { colour: c });
    B.quad('trim', p(b, 0), p(a, 0), p(a, h), p(b, h), undefined, { colour: c });
  }
  beam(B, p(0, h + 0.05), p(1, h + 0.05), 0.12, 0.07, rail);
  beam(B, p(0, 0.08), p(1, 0.08), 0.08, 0.1, rail);
}

/** A thin oriented box collider at world heights along a → b, `w` wide (js/buildings.js) */
export function barrier(a, b, w, y0, y1) {
  const F = wallFrame(a, b), cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2, hx = F.len / 2, hz = w / 2, cs = F.u[0], sn = -F.u[1];
  const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
  return { minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: y0, minY: y0, maxY: y1, obb: { cx, cz, hx, hz, cs, sn } };
}

/** A picket fence along the points [x, z]: pointed pales on two rails between posts, on `foot(x, z)` (the ground,
 *  the posts `sunk` m into it) */
export function picketFence(B, pts, { h = 0.85, pitch = 0.17, foot = groundHeight, sunk = 0.4, colour = [0.13, 0.115, 0.1] } = {}) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const F = wallFrame(pts[i], pts[i + 1]), g = (s) => foot(...onWall(F, s)), n = Math.max(1, Math.round(F.len / pitch));
    for (let k = 0; k < n; k++) {
      const s = (F.len * (k + 0.5)) / n, y = g(s) + 0.08, c = { colour: colour.map((v) => v * (0.8 + 0.4 * (((k * 29) % 7) / 7))) };
      const P = (q, o, yy) => at(F, q, o, yy), a = s - 0.04, b = s + 0.04, t = y + h;
      B.quad('trim', P(a, 0.05, y), P(b, 0.05, y), P(b, 0.05, t), P(a, 0.05, t), undefined, c);
      B.tri('trim', P(a, 0.05, t), P(b, 0.05, t), P(s, 0.05, t + 0.07), undefined, c);
      B.quad('trim', P(b, 0.02, y), P(a, 0.02, y), P(a, 0.02, t), P(b, 0.02, t), undefined, c);
      B.tri('trim', P(b, 0.02, t), P(a, 0.02, t), P(s, 0.02, t + 0.07), undefined, c);
    }
    const m = Math.max(1, Math.round(F.len / 2.2));
    for (let k = 0; k <= m; k++) { const s = (F.len * k) / m, y = g(s); piece(B, F, s - 0.06, s + 0.06, -0.1, 0.02, y - sunk, y + h + 0.12, colour, 'fket'); }
    for (let k = 0; k < m; k++) for (const y of [0.28, h - 0.12]) {
      const s0 = (F.len * k) / m, s1 = (F.len * (k + 1)) / m;
      beam(B, at(F, s0, -0.02, g(s0) + y + 0.08), at(F, s1, -0.02, g(s1) + y + 0.08), 0.05, 0.08, colour, { ends: false });
    }
  }
}

/**
 * A low dry wall of gneiss along the points [x, z], `w` thick, from under the ground up to `top(x, z)`: its stones in courses,
 * each a grey of its own, on both faces and the ends; its coping in `cap` (the snow lies on a roof's skin)
 */
export function dryWall(B, pts, top, { w = 0.36, cap = 'roof', foot = groundHeight, course = 0.17 } = {}) {
  const tones = [[0.13, 0.14, 0.135], [0.2, 0.205, 0.19], [0.165, 0.16, 0.145], [0.1, 0.108, 0.108], [0.235, 0.23, 0.205], [0.15, 0.135, 0.115], [0.18, 0.19, 0.185]];
  // (which stone lies where: neither the rows nor the walls repeat)
  const pick = (r, k) => { const n = Math.sin(r * 12.9898 + k * 78.233) * 43758.5453; return n - Math.floor(n); };
  for (let i = 0; i + 1 < pts.length; i++) {
    const F = wallFrame(pts[i], pts[i + 1]), T = (s) => top(...onWall(F, s)), G = (s) => foot(...onWall(F, s)) - 0.25;
    const face = (Q, L, y0At, y1At, o, seed) => {
      const high = Math.max(y1At(0) - y0At(0), y1At(L) - y0At(L), y1At(L / 2) - y0At(L / 2)), rows = Math.max(1, Math.ceil(high / course));
      for (let r = 0; r < rows; r++) {
        let s = 0, k = 0;
        while (s < L - 1e-3) {
          const l = 0.24 + 0.5 * pick(r + seed * 7, k), e = L - s - l < 0.2 ? L : s + l, c = { colour: tones[Math.floor(pick(k + 3, r * 5 + seed) * tones.length)] };
          // (the courses run along the coping, the lowest ones into the ground)
          const y = (q, f) => Math.max(y1At(q) - course * f, y0At(q));
          const [a1, b1, a0, b0] = [y(s, r), y(e, r), y(s, r + 1), y(e, r + 1)];
          if (a1 - a0 > 0.005 || b1 - b0 > 0.005) {
            // (the joints: the dark behind the stones, each stone a finger inside its place)
            B.quad('trim', at(Q, s, o, a0), at(Q, e, o, b0), at(Q, e, o, b1), at(Q, s, o, a1), undefined, { colour: [0.045, 0.045, 0.042] });
            const j = Math.min(0.012, (a1 - a0) / 4, (b1 - b0) / 4), out = o + 0.015 + 0.02 * pick(k, r + 11);
            B.quad('trim', at(Q, s + 0.012, out, a0 + j), at(Q, e - 0.012, out, b0 + j), at(Q, e - 0.012, out, b1 - j), at(Q, s + 0.012, out, a1 - j), undefined, c);
          }
          s = e; k++;
        }
      }
    };
    face(F, F.len, G, T, w / 2, i);
    const back = wallFrame(pts[i + 1], pts[i]);
    face(back, F.len, (s) => G(F.len - s), (s) => T(F.len - s), w / 2, i + 2);
    for (const [Q, s] of [[wallFrame(onWall(F, 0, -w / 2), onWall(F, 0, w / 2)), 0], [wallFrame(onWall(F, F.len, w / 2), onWall(F, F.len, -w / 2)), F.len]]) face(Q, w, () => G(s), () => T(s), 0, i + 4);
    const n = Math.max(1, Math.round(F.len / 1.5));
    for (let k = 0; k < n; k++) {
      const s0 = (F.len * k) / n, s1 = (F.len * (k + 1)) / n, y0 = T(s0) + 0.01, y1 = T(s1) + 0.01;
      B.quad(cap, at(F, s0, w / 2 + 0.03, y0), at(F, s1, w / 2 + 0.03, y1), at(F, s1, -w / 2 - 0.03, y1), at(F, s0, -w / 2 - 0.03, y0));
    }
  }
}

/** A level (or evenly sloped) face over a convex outline [[x, z], …], facing up or down: `y` a height or y(x, z) */
export function level(B, ring, y, { up = true, bucket = 'trim', colour = null } = {}) {
  const Y = typeof y === 'function' ? y : () => y, p = ring.map(([x, z]) => [x, Y(x, z), z]);
  for (let i = 1; i + 1 < p.length; i++) {
    const [a, b, c] = [p[0], p[i], p[i + 1]], ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    if (Math.abs(ny) < 1e-6) continue;
    B.tri(bucket, ...((ny > 0) === up ? [a, b, c] : [a, c, b]), [[a[0], a[2]], [b[0], b[2]], [c[0], c[2]]], { colour });
  }
}

/** A wall's frame moved `o` m out of it */
export const shifted = (F, o) => ({ ...F, a: onWall(F, 0, o) });

/** A convex ring with its corners rounded off: the polyline [[x, z], …] round it (`r` m radius, `n` chords a corner) */
export function roundedRing(ring, r, n = 5) {
  const out = [], N = ring.length;
  for (let i = 0; i < N; i++) {
    const p = ring[i], A = wallFrame(p, ring[(i + N - 1) % N]), C = wallFrame(p, ring[(i + 1) % N]);
    const half = Math.acos(Math.max(-1, Math.min(1, A.u[0] * C.u[0] + A.u[1] * C.u[1]))) / 2, d = r / Math.tan(half);
    const b = [A.u[0] + C.u[0], A.u[1] + C.u[1]], l = Math.hypot(...b), m = [p[0] + (b[0] / l) * (r / Math.sin(half)), p[1] + (b[1] / l) * (r / Math.sin(half))];
    const s = [p[0] + A.u[0] * d, p[1] + A.u[1] * d], e = [p[0] + C.u[0] * d, p[1] + C.u[1] * d];
    const a0 = Math.atan2(s[1] - m[1], s[0] - m[0]);
    let da = Math.atan2(e[1] - m[1], e[0] - m[0]) - a0;
    da = Math.atan2(Math.sin(da), Math.cos(da));
    for (let k = 0; k <= n; k++) out.push([m[0] + Math.cos(a0 + (da * k) / n) * r, m[1] + Math.sin(a0 + (da * k) / n) * r]);
  }
  return out;
}
