import * as THREE from 'three/webgpu';
import { abs, attribute, float, floor, fract, hash, mix, mx_noise_float, positionWorld, smoothstep, step, uv, vec3 } from 'three/tsl';
import { edgeFaces, inConvex } from './rooms.js';
import { upright } from './upright.js';
import { nightGlow } from './building-kit.js';
import { QUALITY } from './quality.js';

// js/room-builder.js
// Draws the rooms of js/rooms.js: floors (flights step by step, with a yellow edge), walls with their dado, ceilings with strip
// lights, railings at every drop, door frames, windows one looks out of (the houses' walls are drawn from outside only), and
// what stands in them. One mesh of vertex colours and one of lamps for a whole station. Also cuts the rooms out of a house
// built by hand (carveRooms), so that none of its walls stands in them.

const STEP = { h: 0.17, nose: 0.07, top: [0.36, 0.355, 0.34], face: [0.25, 0.245, 0.235], yellow: [0.62, 0.43, 0.03] };
const STEEL = [0.34, 0.36, 0.37], RAIL = 1.05, WALL = 0.2;
const FRAMES = { red: [0.42, 0.025, 0.02], glass: [0.07, 0.075, 0.08], wood: [0.24, 0.12, 0.05] };
const LOOK = { plain: 0, tiles: 1, boards: 2, wood: 3 }; // (the pattern: none, floor tiles, a wall's upright boards, a floor of planks)
const lerp = (a, b, t) => a + (b - a) * t, mixP = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
const shade = (c, k) => c.map((v) => v * k);

/** Collects faces: position, normal, colour, uv (metres), pattern */
export class Room3D {
  constructor() { this.p = []; this.n = []; this.c = []; this.uv = []; this.look = []; this.lamps = { p: [], n: [] }; this.decals = { p: [], n: [], uv: [] }; this.colliders = []; }
  /** a b c d round it ([x, y, z]), turned to face `out` */
  quad(a, b, c, d, out, colour, { look = 0, uvs = [[0, 0], [1, 0], [1, 1], [0, 1]], into = this } = {}) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let N = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    if (Math.hypot(...N) < 1e-9) N = [w[1] * v[2] - w[2] * v[1], w[2] * v[0] - w[0] * v[2], w[0] * v[1] - w[1] * v[0]];
    const l = Math.hypot(...N);
    if (l < 1e-9) return;
    const flip = N[0] * out[0] + N[1] * out[1] + N[2] * out[2] < 0, k = (flip ? -1 : 1) / l, P = [a, b, c, d];
    for (const i of flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) {
      into.p.push(...P[i]); into.n.push(N[0] * k, N[1] * k, N[2] * k);
      if (into.uv) into.uv.push(...uvs[i]);
      if (into === this) { this.c.push(...colour); this.look.push(look); }
    }
  }
  /** A box: from a to b (plan points) along its length, `w` wide (to both sides of the line), y0–y1 */
  box(a, b, w, y0, y1, colour, { look = 0, top = colour } = {}) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-u[1] * w / 2, u[0] * w / 2];
    const q = [[a[0] + n[0], a[1] + n[1]], [b[0] + n[0], b[1] + n[1]], [b[0] - n[0], b[1] - n[1]], [a[0] - n[0], a[1] - n[1]]], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    for (let i = 0; i < 4; i++) {
      const s = q[i], t = q[(i + 1) % 4], e = Math.hypot(t[0] - s[0], t[1] - s[1]);
      this.quad([s[0], y0, s[1]], [t[0], y0, t[1]], [t[0], y1, t[1]], [s[0], y1, s[1]], [(s[0] + t[0]) / 2 - m[0], 0, (s[1] + t[1]) / 2 - m[1]], colour, { look, uvs: [[0, y0], [e, y0], [e, y1], [0, y1]] });
    }
    for (const [y, o] of [[y1, 1], [y0, -1]]) this.quad(...q.map((s) => [s[0], y, s[1]]), [0, o, 0], top, { uvs: q.map((s) => [s[0], s[1]]) });
  }
  /** A bar between two points in the air */
  bar(a, b, w, colour) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d) || 1, up = Math.abs(d[1]) > 0.9 * L, h = Math.hypot(d[0], d[2]) || 1;
    const s = up ? [w / 2, 0, 0] : [(-d[2] / h) * w / 2, 0, (d[0] / h) * w / 2], t = up ? [0, 0, w / 2] : [(-d[0] * d[1]) / (h * L) * w / 2, (h / L) * w / 2, (-d[2] * d[1]) / (h * L) * w / 2];
    const at = (p, i, k) => [p[0] + s[0] * i + t[0] * k, p[1] + s[1] * i + t[1] * k, p[2] + s[2] * i + t[2] * k];
    for (const [i, k, j, l] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) {
      const o = [(i + j) * s[0] + (k + l) * t[0], (i + j) * s[1] + (k + l) * t[1], (i + j) * s[2] + (k + l) * t[2]];
      this.quad(at(a, i, k), at(b, i, k), at(b, j, l), at(a, j, l), o, colour);
    }
  }
  /** A railing along the floor's edge from p to q ([x, y, z]) */
  railing(p, q, { infill = 1 } = {}) {
    const L = Math.hypot(q[0] - p[0], q[2] - p[2]), n = Math.max(1, Math.round(L / 1.5)), up = (a, h) => [a[0], a[1] + h, a[2]];
    for (let i = 0; i <= n; i++) { const a = p.map((v, k) => lerp(v, q[k], i / n)); this.bar(a, up(a, RAIL), 0.04, STEEL); }
    for (const h of infill ? [RAIL, RAIL * 0.66, RAIL * 0.33] : [RAIL]) this.bar(up(p, h), up(q, h), h === RAIL ? 0.05 : 0.03, STEEL);
  }
  lamp(c, u, half, w = 0.09) {
    const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, k]) => [c[0] + u[0] * half * i - u[1] * w * k, c[1], c[2] + u[1] * half * i + u[0] * w * k]);
    this.box([c[0] - u[0] * (half + 0.03), c[2] - u[1] * (half + 0.03)], [c[0] + u[0] * (half + 0.03), c[2] + u[1] * (half + 0.03)], w * 2 + 0.05, c[1] + 0.005, c[1] + 0.08, [0.6, 0.6, 0.58]);
    this.quad(...q, [0, -1, 0], null, { into: this.lamps });
  }
  /** A sign: its middle `at` [x, z, y], facing `n`, one cell [u0, v0, u1, v1] of the atlas; `hang`: a board on two rods, to be read from this side */
  sign({ at, n, w, h, hang }, cell, ceil) {
    const l = Math.hypot(n[0], n[1]) || 1, f = [n[0] / l, n[1] / l], r = [f[1], -f[0]], [x, z, y] = at, o = hang ? 0.045 : 0.03;
    const q = (s, v, d) => [x + r[0] * s + f[0] * d, y + v, z + r[1] * s + f[1] * d], [u0, v0, u1, v1] = cell;
    this.quad(q(-w / 2, -h / 2, o), q(w / 2, -h / 2, o), q(w / 2, h / 2, o), q(-w / 2, h / 2, o), [f[0], 0, f[1]], null, { into: this.decals, uvs: [[u0, v0], [u1, v0], [u1, v1], [u0, v1]] });
    const A = q(-w / 2 - 0.03, 0, hang ? 0 : 0.01), B = q(w / 2 + 0.03, 0, hang ? 0 : 0.01);
    this.box([A[0], A[2]], [B[0], B[2]], hang ? 0.08 : 0.03, y - h / 2 - 0.03, y + h / 2 + 0.03, [0.05, 0.055, 0.06]);
    if (hang && ceil === ceil) for (const s of [-w * 0.4, w * 0.4]) this.bar(q(s, h / 2, 0), [q(s, 0, 0)[0], ceil, q(s, 0, 0)[2]], 0.025, STEEL);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('aLook', new THREE.Float32BufferAttribute(this.look, 1));
    return g;
  }
}
/** Faces without colours (lamps, decals) as a geometry */
export function plainGeometry({ p, n, uv: t }) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  if (t) g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2));
  return g;
}

// A piece of wall: a → b, its feet and heads, the dado's line over the floor (f0, f1)
function wallPiece(R, e, t0, t1, [lo0, lo1, hi0, hi1], L, holes = null) {
  const at = (t, y) => { const [x, z] = mixP(e.a, e.b, t); return [x, y, z]; }, into = [-e.n[0], 0, -e.n[1]], look = L.boards ? LOOK.boards : 0;
  const put = (s0, s1, a0, a1, b0, b1, colour) => { if (b0 - a0 > 1e-3 || b1 - a1 > 1e-3) R.quad(at(s0, a0), at(s1, a1), at(s1, b1), at(s0, b0), into, colour, { look, uvs: [[s0 * e.L, a0], [s1 * e.L, a1], [s1 * e.L, b1], [s0 * e.L, b0]] }); };
  const band = (s0, s1, a0, a1, b0, b1) => {
    const d = L.dado && L.dado[0], f = (s) => lerp(e.fa, e.fb, s) + d;
    if (!L.dado) { put(s0, s1, a0, a1, b0, b1, L.wall); return; }
    const m0 = Math.min(b0, Math.max(a0, f(s0))), m1 = Math.min(b1, Math.max(a1, f(s1)));
    put(s0, s1, a0, a1, m0, m1, L.dado[1]); put(s0, s1, m0, m1, b0, b1, L.wall);
  };
  let s = t0;
  for (const h of (holes || []).filter((q) => q.t0 >= t0 - 1e-6 && q.t1 <= t1 + 1e-6)) {
    band(s, h.t0, lo0, lo1, hi0, hi1);
    band(h.t0, h.t1, lo0, lo1, h.y0, h.y0); band(h.t0, h.t1, h.y1, h.y1, hi0, hi1);
    s = h.t1;
  }
  if (!holes || s === t0) band(t0, t1, lo0, lo1, hi0, hi1);
  else band(s, t1, lerp(lo0, lo1, (s - t0) / (t1 - t0)), lo1, lerp(hi0, hi1, (s - t0) / (t1 - t0)), hi1);
}

/** Builds a set (js/rooms.js layRooms) into R; `looks` the rooms' colours */
export function buildRooms(R, set, looks, { lamps = 3.4 } = {}) {
  for (const laid of set.rooms) {
    const { room, cells, edges } = laid, L = looks[room.look];
    for (const c of cells) {
      const C = c.ring.map(([x, z]) => [x, c.floor(x, z), z]), T = c.ring.map(([x, z]) => [x, c.ceil(x, z), z]), plan = c.ring.map(([x, z]) => [x, z]);
      const fan = (P, o, colour, look) => { for (let i = 1; i + 1 < P.length; i += 2) { const d = P[i + 2] || P[i + 1]; R.quad(P[0], P[i], P[i + 1], d === P[i + 1] ? P[0] : d, o, colour, { look, uvs: [plan[0], plan[i], plan[i + 1], plan[i + 2] || plan[0]] }); } };
      if (c.flight) {
        const { A, B } = c, rise = B.f - A.f, n = Math.max(1, Math.round(Math.abs(rise) / STEP.h)), sgn = Math.sign(rise), run = Math.hypot(B.p[0] - A.p[0], B.p[1] - A.p[1]) / n;
        const P = (t, k, y) => { const a = mixP(A.L, B.L, t), b = mixP(A.R, B.R, t), q = mixP(a, b, k); return [q[0], y, q[1]]; };
        for (let i = 0; i < n; i++) {
          const t0 = i / n, t1 = (i + 1) / n, y = A.f + rise * ((i + 0.5) / n), low = y - Math.abs(rise) / n, edge = sgn > 0 ? t0 : t1, k = Math.min(0.5, STEP.nose / run) / n, inner = edge + (sgn > 0 ? k : -k);
          const back = sgn > 0 ? t1 : t0, d = [A.p[0] - B.p[0], 0, A.p[1] - B.p[1]].map((v) => v * sgn), W = Math.hypot(A.R[0] - A.L[0], A.R[1] - A.L[1]);
          R.quad(P(inner, 0, y), P(back, 0, y), P(back, 1, y), P(inner, 1, y), [0, 1, 0], STEP.top, { uvs: [[0, 0], [0, run], [W, run], [W, 0]] });
          R.quad(P(edge, 0, y), P(inner, 0, y), P(inner, 1, y), P(edge, 1, y), [0, 1, 0], STEP.yellow);
          R.quad(P(edge, 0, low - 0.06), P(edge, 1, low - 0.06), P(edge, 1, y), P(edge, 0, y), d, STEP.face); // (a little lower: the next piece's steps may be less high)
          // (its two ends, where a pit or a lower room lies beside it)
          for (const s of [0, 1]) { const o = s ? [A.R[0] - A.L[0], 0, A.R[1] - A.L[1]] : [A.L[0] - A.R[0], 0, A.L[1] - A.R[1]]; const k = s ? 1 + 0.012 / W : -0.012 / W; R.quad(P(t0, k, low - 0.22), P(t1, k, low - 0.22), P(t1, k, y), P(t0, k, y), o, STEP.face); }
        }
      } else fan(C, [0, 1, 0], L.floor, L.boards ? LOOK.wood : L.tiles ? LOOK.tiles : 0);
      if (!room.sky) fan(T, [0, -1, 0], L.ceil, 0);
    }
    for (const e of edges) {
      const W = room.windows && room.windows.sides.includes(edges.indexOf(e)) ? windowsOf(room, e) : null;
      const F = edgeFaces(set, laid, e);
      for (const f of F) {
        const own = (t) => lerp(e.fa, e.fb, t), feet = (w) => (f.full || (w[0] < own(f.t0) + 0.02 && w[1] < own(f.t1) + 0.02) ? [w[0] - 0.3, w[1] - 0.3, w[2], w[3]] : w); // (down behind the steps)
        for (const w of f.walls) wallPiece(R, e, f.t0, f.t1, feet(w), L, f.full ? W : null);
        const a = mixP(e.a, e.b, f.t0), b = mixP(e.a, e.b, f.t1), out = (p, o) => [p[0] + e.n[0] * o, p[1] + e.n[1] * o];
        if (f.full) R.colliders.push(...collide(out(a, WALL / 2), out(b, WALL / 2), WALL, Math.min(f.walls[0][0], f.walls[0][1]) - 0.5, [f.walls[0][2], f.walls[0][3]], [f.walls[0][0], f.walls[0][1]]));
        if (f.drop) {
          const { lo, hi, into } = f.drop;
          R.colliders.push(upright(out(a, 0.02), out(b, 0.02), 0.1, Math.min(...lo) - 0.3, Math.max(...hi) + 1.1));
          if (!into.pit) R.railing([...out(a, -0.06).slice(0, 1), hi[0], out(a, -0.06)[1]], [out(b, -0.06)[0], hi[1], out(b, -0.06)[1]]);
        }
      }
      if (W && F.some((f) => f.full)) windowFrames(R, e, W, L);
      if (room.gate && (e.end === (room.open || [1])[0] || (!room.open && e.end === 1))) gate(R, e, room.gate);
      if (room.bar && e.open) { R.railing([e.a[0], e.fa, e.a[1]], [e.b[0], e.fb, e.b[1]]); R.colliders.push(upright(e.a, e.b, 0.12, e.fa - 0.3, e.fa + 1.1)); }
      // (the platforms' ends towards the tunnel or the slope: a gate in the railing nobody opens)
      if (room.platform && e.open) { R.railing([e.a[0], e.fa, e.a[1]], [e.b[0], e.fb, e.b[1]]); R.colliders.push(upright(e.a, e.b, 0.12, e.fa - 0.6, e.fa + 2.2)); }
      if (room.pit && e.open) R.colliders.push(upright(e.a, e.b, 0.12, e.fa - 0.6, e.fa + 3));
    }
    lights(R, laid, room.pit ? 0 : lamps);
  }
}
// A wall's colliders: in pieces where it climbs, so that none reaches over a lower floor's or under a higher one's people
function collide(a, b, w, base, [c0, c1], [f0, f1]) {
  const n = Math.max(1, Math.ceil(Math.abs(f1 - f0) / 1.2)), out = [];
  for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, y = n === 1 ? base : Math.min(lerp(f0, f1, t0), lerp(f0, f1, t1)) - 0.5; out.push(upright(mixP(a, b, t0), mixP(a, b, t1), w, y, Math.max(lerp(c0, c1, t0), lerp(c0, c1, t1)))); }
  return out;
}
function windowsOf({ windows: W }, e) {
  const n = Math.floor((e.L - 0.8) / W.every), at = (e.L - n * W.every) / 2;
  return Array.from({ length: n }, (_, i) => { const s = at + (i + 0.5) * W.every; return { t0: (s - W.half) / e.L, t1: (s + W.half) / e.L, y0: e.fa + W.sill, y1: e.fa + W.head }; });
}
function windowFrames(R, e, W, L) {
  const c = shade(L.dado ? L.dado[1] : L.wall, 0.8), P = (t, o = 0) => { const [x, z] = mixP(e.a, e.b, t); return [x - e.n[0] * o, z - e.n[1] * o]; };
  for (const h of W) {
    for (const t of [h.t0, (h.t0 + h.t1) / 2, h.t1]) { const d = 0.035 / e.L; R.box(P(t - d, 0.02), P(t + d, 0.02), 0.1, h.y0, h.y1, c); }
    for (const y of [h.y0, h.y1]) R.box(P(h.t0, 0.05), P(h.t1, 0.05), y === h.y0 ? 0.2 : 0.1, y - 0.04, y + 0.04, c);
  }
}
/** The frame round a way's end, and its door leaves pushed open to the sides */
function gate(R, e, kind) {
  const c = FRAMES[kind] || FRAMES.glass, P = (s, o) => [e.a[0] + (e.b[0] - e.a[0]) * (s / e.L) - e.n[0] * o, e.a[1] + (e.b[1] - e.a[1]) * (s / e.L) - e.n[1] * o], y = Math.min(e.fa, e.fb), top = Math.min(e.ca, e.cb);
  for (const s of [0.05, e.L - 0.05]) R.box(P(s, 0), P(s, 0.16), 0.1, y - 0.1, top, c);
  R.box(P(0, 0.08), P(e.L, 0.08), 0.16, top - 0.12, top, c);
  for (const [s, k] of [[0.14, 1], [e.L - 0.14, -1]]) { // (the leaf: a frame round the pane one sees through)
    const a = P(s, 0.1), b = P(s + k * 0.05, 0.85);
    for (const q of [a, b]) R.bar([q[0], y, q[1]], [q[0], top - 0.14, q[1]], 0.05, c);
    for (const h of [0.04, 1.0, top - y - 0.18]) R.bar([a[0], y + h, a[1]], [b[0], y + h, b[1]], 0.05, c);
  }
}
function lights(R, { room, cells }, every) {
  if (!every) return;
  const lampAt = (x, z, c, u, half) => R.lamp([x, c.ceil(x, z) - 0.09, z], u, half);
  if (room.path) {
    let left = every / 2;
    for (const c of cells) {
      const { A, B } = c, L = Math.hypot(B.p[0] - A.p[0], B.p[1] - A.p[1]), u = [(B.p[0] - A.p[0]) / L, (B.p[1] - A.p[1]) / L];
      for (; left < L; left += every) { const t = left / L, [x, z] = mixP(mixP(A.L, B.L, t), mixP(A.R, B.R, t), 0.5); lampAt(x, z, c, u, 0.6); }
      left -= L;
    }
    return;
  }
  const r = room.ring, k = r.reduce((best, p, i) => { const q = r[(i + 1) % r.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); return L > best.L ? { L, u: [(q[0] - p[0]) / L, (q[1] - p[1]) / L], p } : best; }, { L: 0 });
  for (let i = -20; i <= 20; i++) for (let j = -20; j <= 20; j++) {
    const s = (i + 0.5) * every, o = (j + 0.5) * every, x = k.p[0] + k.u[0] * s - k.u[1] * o, z = k.p[1] + k.u[1] * s + k.u[0] * o, c = cells.find((q) => inConvex(q.ring, x, z));
    if (c && [[0.7, 0], [-0.7, 0]].every(([a]) => cells.some((q) => inConvex(q.ring, x + k.u[0] * a, z + k.u[1] * a)))) lampAt(x, z, c, k.u, 0.6);
  }
}

let mats = null;
/** { rooms, lamps } */
export function roomMaterials() {
  if (mats) return mats;
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.85, metalness: 0 });
  m.name = 'Rooms'; m.shadowSide = THREE.DoubleSide;
  let c = attribute('color', 'vec3');
  if (!QUALITY.simpleMaterials) {
    const look = attribute('aLook', 'float'), is = (k) => step(k - 0.5, look).mul(step(look, k + 0.5)), U = uv().x, V = uv().y;
    const line = (x, size, w) => smoothstep(w, w * 0.4, abs(fract(x.div(size)).sub(0.5)).sub(0.5).abs().mul(size));
    const tiles = mix(float(1), float(0.72), line(U, 0.6, 0.012).max(line(V, 0.6, 0.012))).mul(hash(floor(U.div(0.6)).add(floor(V.div(0.6)).mul(57))).mul(0.1).add(0.95));
    const boards = mix(float(1), float(0.6), line(U, 0.14, 0.008)).mul(hash(floor(U.div(0.14))).mul(0.22).add(0.89));
    const wood = mix(float(1), float(0.62), line(U, 0.16, 0.006)).mul(hash(floor(U.div(0.16))).mul(0.2).add(0.9));
    c = c.mul(mix(mix(mix(float(1), tiles, is(1)), boards, is(2)), wood, is(3))).mul(mx_noise_float(positionWorld.mul(1.7)).mul(0.05).add(1));
  }
  m.colorNode = c.mul(0.42);
  // (lit by its lamps, by day and at night; of the sky's blue only what comes in by the doors)
  m.emissiveNode = c.mul(vec3(1, 0.93, 0.82)).mul(nightGlow().mul(0.1).add(0.4));
  const lamps = new THREE.MeshStandardNodeMaterial({ roughness: 0.5, metalness: 0 });
  lamps.name = 'Room lamps'; lamps.colorNode = vec3(0.85, 0.85, 0.82); lamps.emissiveNode = vec3(1, 0.97, 0.9).mul(1.6);
  return (mats = { rooms: m, lamps });
}

/**
 * Cuts the rooms out of a house's meshes: what of their triangles lies in a room goes, so that no wall, roof or floor of
 * the house stands in it. `skip(name)`: meshes left alone
 */
export function carveRooms(root, set, skip = () => false) {
  const cells = set.rooms.flatMap(({ cells: list, room }) => list.map((c) => {
    const ring = c.ring, xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]), m = [xs.reduce((a, b) => a + b) / xs.length, zs.reduce((a, b) => a + b) / zs.length];
    const sides = ring.map((a, i) => { const b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-4) return null; const nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L, s = (m[0] - a[0]) * nx + (m[1] - a[1]) * nz > 0 ? 1 : -1; return (v) => s * ((v[0] - a[0]) * nx + (v[2] - a[1]) * nz); }).filter(Boolean);
    const ys = ring.map((p) => c.floor(p[0], p[1])), ts = ring.map((p) => c.ceil(p[0], p[1]));
    return { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs), minY: Math.min(...ys) - 0.02, maxY: Math.max(...ts) + 0.02,
      planes: [...sides, (v) => v[1] - c.floor(v[0], v[2]) + 0.01, (v) => c.ceil(v[0], v[2]) + (room.gate ? 0 : 0.01) - v[1]] };
  }));
  root.traverse((mesh) => {
    if (!mesh.isMesh || mesh.isInstancedMesh || skip(mesh.name)) return;
    let g = mesh.geometry;
    if (!g?.attributes.position) return;
    if (g.index) g = g.toNonIndexed();
    const names = Object.keys(g.attributes).filter((k) => k !== 'position'), attrs = [g.attributes.position, ...names.map((k) => g.attributes[k])], width = attrs.reduce((s, a) => s + a.itemSize, 0), count = attrs[0].count;
    const out = [];
    let touched = false;
    const P = attrs[0].array;
    for (let t = 0; t < count; t += 3) {
      const k = t * 3, x0 = Math.min(P[k], P[k + 3], P[k + 6]), x1 = Math.max(P[k], P[k + 3], P[k + 6]), y0 = Math.min(P[k + 1], P[k + 4], P[k + 7]), y1 = Math.max(P[k + 1], P[k + 4], P[k + 7]), z0 = Math.min(P[k + 2], P[k + 5], P[k + 8]), z1 = Math.max(P[k + 2], P[k + 5], P[k + 8]);
      const near = cells.filter((c) => c.minX < x1 + 1e-4 && c.maxX > x0 - 1e-4 && c.minZ < z1 + 1e-4 && c.maxZ > z0 - 1e-4 && c.minY < y1 && c.maxY > y0);
      const tri = [t, t + 1, t + 2].map((i) => { const v = new Float64Array(width); let o = 0; for (const a of attrs) { for (let j = 0; j < a.itemSize; j++) v[o + j] = a.array[i * a.itemSize + j]; o += a.itemSize; } return v; });
      let polys = [tri];
      for (const c of near) {
        const next = [];
        for (const poly of polys) {
          let rest = poly; const keep = [];
          for (const f of c.planes) { const [inside, outside] = split(rest, f); if (outside.length > 2) keep.push(outside); rest = inside; if (rest.length < 3) break; }
          if (rest.length > 2 && big(rest)) { next.push(...keep); touched = true; } else next.push(poly);
        }
        polys = next;
      }
      out.push(...polys);
    }
    if (!touched) return;
    const flat = [];
    for (const poly of out) for (let i = 1; i + 1 < poly.length; i++) flat.push(poly[0], poly[i], poly[i + 1]);
    const h = new THREE.BufferGeometry();
    let o = 0;
    for (const [i, a] of attrs.entries()) {
      const array = new a.array.constructor(flat.length * a.itemSize);
      flat.forEach((v, n) => { for (let j = 0; j < a.itemSize; j++) array[n * a.itemSize + j] = v[o + j]; });
      h.setAttribute(i ? names[i - 1] : 'position', new THREE.BufferAttribute(array, a.itemSize, a.normalized));
      o += a.itemSize;
    }
    mesh.geometry.dispose(); mesh.geometry = h;
  });
}
function split(poly, f) {
  const a = [], b = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length], fp = f(p), fq = f(q);
    if (fp >= 0) a.push(p); if (fp <= 0) b.push(p);
    if ((fp > 0 && fq < 0) || (fp < 0 && fq > 0)) { const t = fp / (fp - fq), v = new Float64Array(p.length); for (let k = 0; k < p.length; k++) v[k] = p[k] + (q[k] - p[k]) * t; a.push(v); b.push(v); }
  }
  return [a, b];
}
const big = (poly) => { let s = 0; for (let i = 1; i + 1 < poly.length; i++) { const a = poly[0], b = poly[i], c = poly[i + 1], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; s += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; } return s > 1e-4; };
