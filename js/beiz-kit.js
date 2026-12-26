import { onWall, wallFrame } from './spital-data.js';

// js/beiz-kit.js
// The pieces the mountain restaurants are put together from (js/gueggel.js, js/bergbeizen.js) over the engine's houses
// (js/house-group.js, `hand` with `extra`): log and board walls, windows, the logs' crossed ends, field stones, terraces of
// larch with their rails, tables, parasols, bars, huts, deck chairs, palms, flags.

export const LOG = [0.2, 0.108, 0.055], LOG_END = [0.3, 0.19, 0.1], OLD = [0.13, 0.085, 0.055], BOARD = [0.34, 0.245, 0.165], RAIL = [0.2, 0.135, 0.088], TABLE = [0.4, 0.27, 0.15];
export const WHITE = [0.68, 0.68, 0.65], FRAME = [0.36, 0.22, 0.11], DARK = [0.02, 0.019, 0.018], RED = [0.5, 0.025, 0.025], BLACK = [0.035, 0.035, 0.037], CLOTH = [0.62, 0.58, 0.5], TEAL = [0.05, 0.16, 0.2], FASCIA = [0.16, 0.155, 0.15], STEEL = [0.36, 0.38, 0.39];
export const STONES = [[0.2, 0.18, 0.15], [0.27, 0.245, 0.205], [0.15, 0.14, 0.125], [0.23, 0.2, 0.16]];


/** A thin box along a line between two heights: what stops one at a rail (js/buildings.js) */
export function thinWall([ax, az], [bx, bz], y0, y1) {
  const len = Math.hypot(bx - ax, bz - az), cs = (bx - ax) / len, sn = -(bz - az) / len, cx = (ax + bx) / 2, cz = (az + bz) / 2, hx = len / 2, hz = 0.08, ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
  return { minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: y0, minY: y0, maxY: y1, obb: { cx, cz, hx, hz, cs, sn } };
}

export const at = (F, s, o, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };

/** The pieces the houses are drawn with; `skin`: js/house-group.js' */
export function tools(B, skin) {
  const box = (F, s0, s1, o0, o1, y0, y1, c) => B.box('trim', F, s0, s1, o0, o1, y0, y1, c);
  const face = (F, bucket, s0, s1, o, y0, yl, yr, opt, uvs) => B.quad(bucket, at(F, s0, o, y0), at(F, s1, o, y0), at(F, s1, o, yr), at(F, s0, o, yl), uvs, opt);
  const logs = (F, s0, s1, o, y0, yl, yr, c = LOG) => face(F, 'walls', s0, s1, o, y0, yl, yr, { colour: c }, skin.logs([s0, s1], [y0, y0, yr, yl]));
  const render = (F, s0, s1, o, y0, yl, yr = yl) => face(F, 'walls', s0, s1, o, y0, yl, yr, { colour: WHITE }, skin.render([s0, s1], [y0, y0, yr, yl]));
  const upright = (F, s0, s1, o, y0, yl, yr, c = OLD) => face(F, 'walls', s0, s1, o, y0, yl, yr, { colour: c }, [s0, s1, s1, s0].map((s) => [0, skin.logs([0, 0], [s, 0, 0, 0])[0][1]]));
  const win = (F, s0, s1, y0, y1, { n = 2, o = 0, frame = FRAME } = {}) => {
    face(F, 'trim', s0 - 0.09, s1 + 0.09, o + 0.03, y0 - 0.09, y1 + 0.09, y1 + 0.09, { colour: frame }); face(F, 'glass', s0, s1, o + 0.06, y0, y1, y1);
    for (let i = 1; i < n; i++) { const s = s0 + ((s1 - s0) * i) / n; face(F, 'trim', s - 0.03, s + 0.03, o + 0.08, y0, y1, y1, { colour: frame }); }
    face(F, 'trim', s0, s1, o + 0.08, y0 + (y1 - y0) * 0.6, y0 + (y1 - y0) * 0.6 + 0.05, y0 + (y1 - y0) * 0.6 + 0.05, { colour: frame });
    box(F, s0 - 0.14, s1 + 0.14, o, o + 0.15, y0 - 0.17, y0 - 0.09, OLD);
  };
  const door = (F, s0, s1, y0, y1, c = OLD) => { box(F, s0 - 0.1, s1 + 0.1, 0, 0.05, y0, y1 + 0.1, FRAME); upright(F, s0, s1, 0.07, y0, y1, y1, c); };
  // the logs' ends crossed at a corner
  const ends = (F, s, y0, y1) => { for (let y = y0, i = 0; y < y1; y += 0.3, i++) box(F, s - 0.13, s + 0.13, 0, i % 2 ? 0.14 : 0.24, y + 0.02, y + 0.28, i % 2 ? LOG : LOG_END); };
  // field stones in courses, each a little out of line; `top(s)` cuts them off along a slope
  const stones = (F, s0, s1, y0, y1, o = 0.03, top = null) => {
    const rows = Math.max(1, Math.round((y1 - y0) / 0.38)), h = (y1 - y0) / rows;
    face(F, 'trim', s0, s1, o - 0.005, y0, top ? Math.min(y1, top(s0)) : y1, top ? Math.min(y1, top(s1)) : y1, { colour: DARK });
    for (let r = 0; r < rows; r++) {
      const n = Math.max(1, Math.round((s1 - s0) / 0.72)), w = (s1 - s0) / n, off = r % 2 && n > 1 ? w / 2 : 0;
      for (let k = 0; k < n + (off ? 1 : 0); k++) {
        const a = Math.max(s0, s0 + k * w - off), b = Math.min(s1, s0 + (k + 1) * w - off), j = (k * 7 + r * 5) % 11, y = y0 + r * h;
        if (top && y + h > top((a + b) / 2)) continue;
        face(F, 'trim', a + 0.02, b - 0.02, o + 0.012 + j * 0.005, y + 0.02, y + h - 0.015, y + h - 0.015, { colour: STONES[j % 4] });
      }
    }
  };
  // a level floor of larch planks (their joints along x), its edge down to the ground
  const planks = (ring, y, foot = 1.8) => {
    const n = ring.length, uv = (p) => [p[0], skin.logs([0, 0], [p[1], 0, 0, 0])[0][1]];
    // (a fan from its first corner that sees all the others: the rings are drawn so)
    const c = [ring.reduce((m, p) => m + p[0], 0) / n, ring.reduce((m, p) => m + p[1], 0) / n];
    for (let i = 0; i < n; i++) {
      let a = ring[i], b = ring[(i + 1) % n];
      const turn = (a[1] - c[1]) * (b[0] - c[0]) - (a[0] - c[0]) * (b[1] - c[1]); if (turn < 0) [a, b] = [b, a];
      B.tri('walls', [c[0], y, c[1]], [a[0], y, a[1]], [b[0], y, b[1]], [uv(c), uv(a), uv(b)], { colour: BOARD });
      const F = wallFrame(b, a), m = onWall(F, F.len / 2, 0.1), out = (m[0] - c[0]) * F.n[0] + (m[1] - c[1]) * F.n[1] > 0 ? F : wallFrame(a, b);
      upright(out, 0, out.len, 0, y - foot, y, y, OLD);
    }
  };
  const rail = ([a, b, y, kind]) => {
    const F = wallFrame(a, b), n = Math.max(1, Math.round(F.len / 1.9)), h = kind === 'wall' ? 1.05 : 1;
    for (let i = 0; i <= n; i++) { const s = (F.len * i) / n; box(F, s - 0.07, s + 0.07, -0.07, 0.07, y - 0.2, y + h, OLD); }
    if (kind === 'wall') { box(F, 0, F.len, -0.04, 0.04, y - 0.3, y + h - 0.05, RAIL); } else for (const q of [0.22, 0.56]) box(F, 0, F.len, -0.03, 0.03, y + q, y + q + 0.17, RAIL);
    box(F, -0.08, F.len + 0.08, -0.13, 0.13, y + h - 0.05, y + h + 0.03, RAIL);
  };
  /** Four steps down from `y1` to `y0` along the line a-b, to the side `out` ([x, z]) */
  const steps = (a, b, out, y0, y1) => {
    const F0 = wallFrame(a, b), F = F0.n[0] * out[0] + F0.n[1] * out[1] > 0 ? F0 : wallFrame(b, a), n = Math.max(2, Math.round((y1 - y0) / 0.2));
    for (let i = 0; i < n - 1; i++) box(F, 0, F.len, 0, 0.32 * (n - 1 - i), y0 - 0.1, y0 + ((y1 - y0) * (i + 1)) / n, i % 2 ? BOARD : RAIL);
  };
  /** A table between its two benches along the x axis, turned by `a`; `cloth` its cover's colour */
  const table = (x, z, y, a = 0, cloth = null, half = 1) => {
    const u = [Math.cos(a) * half, Math.sin(a) * half], F = wallFrame([x - u[0], z - u[1]], [x + u[0], z + u[1]]), L = F.len;
    box(F, 0, L, -0.36, 0.36, y + 0.7, y + 0.76, cloth || TABLE); for (const o of [-0.85, 0.57]) box(F, 0, L, o, o + 0.28, y + 0.4, y + 0.46, TABLE);
    for (const s of [0.25, L - 0.35]) box(F, s, s + 0.1, -0.7, 0.7, y, y + 0.4, OLD);
  };
  const parasol = (x, z, y, r = 1.55, c0 = RED, c1 = [0.4, 0.018, 0.02]) => {
    const N = 10, P = (i) => [x + Math.cos((i * 2 * Math.PI) / N) * r, y + 2.2, z + Math.sin((i * 2 * Math.PI) / N) * r];
    box(wallFrame([x - 0.03, z], [x + 0.03, z]), 0, 0.06, -0.03, 0.03, y, y + 2.75, TABLE);
    for (let i = 0; i < N; i++) {
      const a = P(i), b = P(i + 1), c = i % 2 ? c0 : c1, dn = (p) => [p[0], p[1] - 0.2, p[2]];
      B.tri('trim', [x, y + 2.8, z], b, a, undefined, { colour: c }); B.tri('trim', [x, y + 2.78, z], a, b, undefined, { colour: c }); B.quad('trim', dn(b), dn(a), a, b, undefined, { colour: CLOTH });
    }
  };
  const flag = (x, z, y, c, h = 6.6) => {
    box(wallFrame([x - 0.04, z], [x + 0.04, z]), 0, 0.08, -0.04, 0.04, y, y + h, OLD);
    const P = [[x + 0.05, y + h - 2.2, z], [x + 0.95, y + h - 2.2, z], [x + 0.95, y + h - 0.1, z], [x + 0.05, y + h - 0.1, z]];
    B.fly(...P, null, { pole: 1, colour: c }); B.fly(P[1], P[0], P[3], P[2], null, { pole: -1, colour: c });
  };
  const stools = (list, y) => { for (const [x, z] of list) { const F = wallFrame([x - 0.18, z], [x + 0.18, z]); box(F, 0, 0.36, -0.18, 0.18, y + 0.68, y + 0.76, CLOTH); box(F, 0.13, 0.23, -0.05, 0.05, y, y + 0.68, TABLE); } };
  /** A bar's counter along the points `pts` (the guests on the right-hand side of the way they are given in) with stools before it */
  const counter = (pts, y, { front = OLD, top = TABLE, seats = true } = {}) => {
    for (let i = 0; i + 1 < pts.length; i++) {
      const F = wallFrame(pts[i], pts[i + 1]); box(F, 0, F.len, -0.12, 0, y, y + 1.05, front); box(F, -0.1, F.len + 0.1, -0.5, 0.2, y + 1.05, y + 1.12, top);
      if (seats) stools(Array.from({ length: Math.floor(F.len / 0.75) }, (_, k) => onWall(F, 0.45 + k * 0.75, 0.62)), y);
    }
  };
  /** A small house of boards: walls, a saddle roof along its length (a-b its long front), a hatch in the front */
  const hut = (a, b, depth, y, h, { colour = OLD, hatch = true } = {}) => {
    const F = wallFrame(a, b), L = F.len; box(F, 0, L, -depth, 0, y, y + h, colour); if (hatch) { box(F, 0.25, L - 0.25, 0, 0.03, y + 1, y + h - 0.25, DARK); box(F, 0.1, L - 0.1, 0, 0.35, y + 0.95, y + 1.02, TABLE); }
    const m = -depth / 2, pk = y + h + depth * 0.2, w = depth / 2 + 0.45, ed = y + h - 0.12;
    for (const e of [-1, 1]) {
      const R = [at(F, -0.4, m, pk), at(F, L + 0.4, m, pk), at(F, L + 0.4, m + e * w, ed), at(F, -0.4, m + e * w, ed)], D = R.map(([x, yy, z]) => [x, yy - 0.1, z]), q = (v) => (e > 0 ? v : [v[0], v[3], v[2], v[1]]);
      B.quad('roof', ...q([R[0], R[3], R[2], R[1]])); B.quad('trim', ...q([D[0], D[1], D[2], D[3]]), undefined, { colour: LOG_END }); B.quad('trim', ...q([D[3], D[2], R[2], R[3]]), undefined, { colour: FASCIA });
      for (const [i, j] of [[3, 0], [1, 2]]) { B.quad('trim', D[i], D[j], R[j], R[i], undefined, { colour: FRAME }); B.quad('trim', D[j], D[i], R[i], R[j], undefined, { colour: FRAME }); }
    }
    for (const s of [0, L]) { const G = s ? wallFrame(b, [b[0] - F.n[0] * depth, b[1] - F.n[1] * depth]) : wallFrame([a[0] - F.n[0] * depth, a[1] - F.n[1] * depth], a), p = [at(G, 0, 0.01, y + h), at(G, G.len, 0.01, y + h), at(G, G.len / 2, 0.01, pk - 0.1)]; B.tri('trim', p[0], p[1], p[2], undefined, { colour }); B.tri('trim', p[1], p[0], p[2], undefined, { colour }); }
  };
  /** A gable's front over a wall between s0 and s1, its little saddle roof running `depth` m back into the house's */
  const gable = (F, s0, s1, depth, foot, eave, peak, c = LOG) => {
    const m = (s0 + s1) / 2, w = (s1 - s0) / 2 + 0.35, dip = ((peak - eave) * 0.35) / (w - 0.35);
    logs(F, s0, m, 0.01, foot, eave, peak - 0.1, c); logs(F, m, s1, 0.01, foot, peak - 0.1, eave, c);
    for (const e of [-1, 1]) {
      const R = [at(F, m, 0.55, peak), at(F, m, -depth, peak), at(F, m + e * w, -depth, eave - dip), at(F, m + e * w, 0.55, eave - dip)], D = R.map(([x, y, z]) => [x, y - 0.16, z]), q = (v) => (e > 0 ? v : [v[0], v[3], v[2], v[1]]);
      B.quad('roof', ...q([R[0], R[3], R[2], R[1]])); B.quad('trim', ...q([D[0], D[1], D[2], D[3]]), undefined, { colour: LOG_END });
      B.quad('trim', ...q([D[0], D[3], R[3], R[0]]), undefined, { colour: FRAME }); B.quad('trim', ...q([D[3], D[2], R[2], R[3]]), undefined, { colour: FASCIA });
    }
  };
  /** A deck chair looking along `yaw` */
  const chair = (x, z, y, yaw, c = CLOTH) => {
    const d = [Math.sin(yaw), Math.cos(yaw)], F = wallFrame([x - d[0] * 0.75, z - d[1] * 0.75], [x + d[0] * 0.75, z + d[1] * 0.75]), P = (s, o, yy) => at(F, s, o, y + yy);
    const lie = [[P(0, 0.3, 0.85), P(0, -0.3, 0.85), P(0.65, -0.3, 0.32), P(0.65, 0.3, 0.32)], [P(0.65, 0.3, 0.32), P(0.65, -0.3, 0.32), P(1.5, -0.3, 0.42), P(1.5, 0.3, 0.42)]];
    for (const q of lie) { B.quad('trim', ...q, undefined, { colour: c }); B.quad('trim', q[3], q[2], q[1], q[0], undefined, { colour: c }); }
    box(F, 0.1, 1.4, -0.32, -0.26, 0 + y + 0.18, y + 0.24, TABLE); box(F, 0.1, 1.4, 0.26, 0.32, y + 0.18, y + 0.24, TABLE); for (const s of [0.2, 1.25]) box(F, s, s + 0.06, -0.3, 0.3, y, y + 0.3, TABLE);
  };
  /** A palm in a tub */
  const palm = (x, z, y, h = 2.5) => {
    box(wallFrame([x - 0.3, z], [x + 0.3, z]), 0, 0.6, -0.3, 0.3, y, y + 0.5, OLD); box(wallFrame([x - 0.08, z], [x + 0.08, z]), 0, 0.16, -0.08, 0.08, y + 0.5, y + h, [0.2, 0.13, 0.07]);
    for (let i = 0; i < 9; i++) {
      const a = (i * 2 * Math.PI) / 9, c = [Math.cos(a), Math.sin(a)], w = [-c[1] * 0.16, c[0] * 0.16], M = [x + c[0] * 0.65, y + h + 0.28, z + c[1] * 0.65], T = [x + c[0] * 1.3, y + h - 0.35, z + c[1] * 1.3], K = [x, y + h, z], g = { colour: i % 2 ? [0.1, 0.2, 0.05] : [0.14, 0.26, 0.07] };
      const l = [M[0] + w[0], M[1], M[2] + w[1]], r = [M[0] - w[0], M[1], M[2] - w[1]];
      for (const [p, q, s] of [[K, l, r], [l, T, r]]) { B.tri('trim', p, q, s, undefined, g); B.tri('trim', p, s, q, undefined, g); }
    }
  };
  return { box, face, logs, render, upright, win, door, ends, stones, planks, rail, steps, table, parasol, flag, stools, counter, hut, gable, chair, palm };
}
