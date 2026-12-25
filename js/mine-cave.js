// js/mine-cave.js
// A mine of our own for the Silberberg missions (js/missions-data-mine-ore.js, js/missions-data-mine-tour.js; drawn by
// js/mine-world.js): galleries and halls as rounded shapes, without three.js and the DOM, so that the tests and the
// bots walk the very same mine as the player.
//
// A shape is a gallery from `a` to `b` (each [x, z, y of the floor]) with half its width and its height at either end;
// a hall is a shape whose ends are the same. `walk: false` cuts the rock only (a shaft one looks down into), `carve:
// false` is walked on only (a bridge over that shaft). From them come
//   edge(x, z)         how far to the wall, seen from above: negative inside
//   floor(x, z), roof  the heights there
//   move(w, dx, dz)    a step that slides along the walls
//   build()            the rock as one closed mesh (surface nets over a grid of distances, the walls roughened outwards
//                      only: nobody ever stands in one) and field(x, y, z), the distances themselves, which the camera
//                      keeps clear of and the lanterns cast their shadows with
//   bakeLight(...)     the lanterns' light on every corner, so that forty of them cost nothing while playing

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, k) => a + (b - a) * k;
export const wrapPi = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
/** A small seeded random generator (mulberry32) */
export function mineRandom(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// --- The rock's roughness: value noise, 0..1 -----------------------------------------------------------------------------
const hash = (x, y, z) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let u = x - xi, v = y - yi, w = z - zi;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const c = (i, j, k) => hash(xi + i, yi + j, zi + k);
  return lerp(lerp(lerp(c(0, 0, 0), c(1, 0, 0), u), lerp(c(0, 1, 0), c(1, 1, 0), u), v), lerp(lerp(c(0, 0, 1), c(1, 0, 1), u), lerp(c(0, 1, 1), c(1, 1, 1), u), v), w);
}

const pair = (v) => (Array.isArray(v) ? v : [v, v]);
/** A gallery from a to b ([x, z, y]); r: half its width, h: its height (one number, or one for either end) */
export const gallery = (a, b, r, h, o = {}) => { const [r0, r1] = pair(r), [h0, h1] = pair(h); return { ax: a[0], az: a[1], ay: a[2] || 0, bx: b[0], bz: b[1], by: b[2] || 0, r0, r1, h0, h1, ...o }; };
/** A hall round c */
export const hall = (c, r, h, o = {}) => gallery(c, c, r, h, o);

export class Cave {
  /** `voxel`: the grid's step (m); `rough`: how far the walls are roughened (m) */
  constructor(shapes, { voxel = 0.5, rough = 0.55 } = {}) {
    this.shapes = shapes;
    for (const s of shapes) { s.dx = s.bx - s.ax; s.dz = s.bz - s.az; s.l2 = s.dx * s.dx + s.dz * s.dz; }
    this.paths = shapes.filter((s) => s.walk !== false);
    this.voxel = voxel; this.rough = rough;
  }
  /** Where along a shape (0..1) the point is nearest to it */
  static along(s, x, z) { return s.l2 ? clamp(((x - s.ax) * s.dx + (z - s.az) * s.dz) / s.l2, 0, 1) : 0; }

  /** The distance to the nearest wall in plan, negative inside */
  edge(x, z) {
    let best = Infinity;
    for (const s of this.paths) {
      const t = Cave.along(s, x, z), d = Math.hypot(x - s.ax - s.dx * t, z - s.az - s.dz * t) - (s.r0 + (s.r1 - s.r0) * t);
      if (d < best) best = d;
    }
    return best;
  }
  /** The floor's height: of the shapes one stands in, the more the deeper inside; `up` the room above it as well */
  floor(x, z, up = null) {
    let y = 0, h = 0, w = 0, near = Infinity, ny = 0, nh = 3;
    for (const s of this.paths) {
      const t = Cave.along(s, x, z), d = Math.hypot(x - s.ax - s.dx * t, z - s.az - s.dz * t) - (s.r0 + (s.r1 - s.r0) * t), fy = s.ay + (s.by - s.ay) * t, sh = s.h0 + (s.h1 - s.h0) * t;
      if (d < near) { near = d; ny = fy; nh = sh; }
      if (d < 0) { const k = d * d; y += fy * k; h += sh * k; w += k; }
    }
    if (up) up.h = w ? h / w : nh;
    return w ? y / w : ny;
  }
  /** The nearest point at least `r` m off the walls */
  settle(p, r = 0.45) {
    for (let i = 0; i < 5; i++) {
      const e = this.edge(p.x, p.z) + r;
      if (e <= 0) return p;
      const h = 0.05, gx = this.edge(p.x + h, p.z) - this.edge(p.x - h, p.z), gz = this.edge(p.x, p.z + h) - this.edge(p.x, p.z - h), l = Math.hypot(gx, gz) || 1;
      p.x -= (gx / l) * e; p.z -= (gz / l) * e;
    }
    return p;
  }
  /** A step of (dx, dz), sliding along the walls and round `solids` [{ x, z, r }] */
  move(p, dx, dz, r = 0.45, solids = null) {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.3));
    for (let i = 0; i < n; i++) {
      p.x += dx / n; p.z += dz / n;
      if (solids) for (const o of solids) { const ox = p.x - o.x, oz = p.z - o.z, d = Math.hypot(ox, oz), m = o.r + r; if (d < m) { const k = d > 1e-4 ? m / d : 0; p.x = o.x + (k ? ox * k : m); p.z = o.z + oz * k; } }
      this.settle(p, r);
    }
    return p;
  }

  // --- The rock ------------------------------------------------------------------------------------------------------------
  /** The distance of a point to a shape's rock (positive in the rock) */
  static depth(s, x, y, z, rough) {
    const t = Cave.along(s, x, z), d = Math.hypot(x - s.ax - s.dx * t, z - s.az - s.dz * t), r = s.r0 + (s.r1 - s.r0) * t + rough, h = s.h0 + (s.h1 - s.h0) * t + rough * 0.7;
    const v = y - (s.ay + (s.by - s.ay) * t), spring = h * 0.42;
    const wall = v < spring ? d - r * (1 - 0.05 * (1 - Math.max(0, v) / spring)) : (Math.hypot(d / r, (v - spring) / (h - spring)) - 1) * Math.min(r, h - spring);
    return Math.max(wall, -v);
  }
  build() {
    const V = this.voxel, cut = this.shapes.filter((s) => s.carve !== false), M = 2.2;
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    const boxOf = (s) => { const r = Math.max(s.r0, s.r1) + M; return [Math.min(s.ax, s.bx) - r, Math.min(s.ay, s.by) - M, Math.min(s.az, s.bz) - r, Math.max(s.ax, s.bx) + r, Math.max(s.ay + s.h0, s.by + s.h1) + M, Math.max(s.az, s.bz) + r]; };
    for (const s of cut) { const b = boxOf(s); for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], b[i]); hi[i] = Math.max(hi[i], b[i + 3]); } }
    const nx = Math.ceil((hi[0] - lo[0]) / V) + 2, ny = Math.ceil((hi[1] - lo[1]) / V) + 2, nz = Math.ceil((hi[2] - lo[2]) / V) + 2;
    const F = new Float32Array(nx * ny * nz).fill(1.5), at = (i, j, k) => i + nx * (j + ny * k);
    const K = 0.7; // (how softly two shapes run into each other)
    for (const s of cut) {
      const b = boxOf(s), rng = (q, o) => [Math.max(0, Math.floor((b[q] - lo[q]) / V)), Math.min(o - 1, Math.ceil((b[q + 3] - lo[q]) / V))];
      const [i0, i1] = rng(0, nx), [j0, j1] = rng(1, ny), [k0, k1] = rng(2, nz), big = Math.max(s.r0, s.r1) + 1.6;
      for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) {
        const x = lo[0] + i * V, z = lo[2] + k * V, t = Cave.along(s, x, z);
        if (Math.hypot(x - s.ax - s.dx * t, z - s.az - s.dz * t) > big) continue;
        for (let j = j0; j <= j1; j++) {
          const y = lo[1] + j * V, q = at(i, j, k);
          const n = this.rough * (0.72 * noise3(x * 0.42, y * 0.5, z * 0.42) + 0.28 * noise3(x * 1.15 + 7, y * 1.3, z * 1.15));
          const d = Cave.depth(s, x, y, z, n), f = F[q], h = clamp(0.5 + (f - d) / (2 * K), 0, 1);
          F[q] = Math.min(1.5, f + (d - f) * h - (f < 1.4 && d < 1.4 ? K * h * (1 - h) : 0));
        }
      }
    }
    // (a floor stays where it is: where two shapes meet, the soft edge would sink into it)
    this.grid = { F, nx, ny, nz, lo, V };
    return this.mesh = surfaceNets(this.grid);
  }
  /** The distance to the rock at a point, positive in it (after build()) */
  field(x, y, z) {
    const { F, nx, ny, nz, lo, V } = this.grid;
    const u = (x - lo[0]) / V, v = (y - lo[1]) / V, w = (z - lo[2]) / V, i = Math.floor(u), j = Math.floor(v), k = Math.floor(w);
    if (i < 0 || j < 0 || k < 0 || i >= nx - 1 || j >= ny - 1 || k >= nz - 1) return 1.5;
    const a = u - i, b = v - j, c = w - k, q = i + nx * (j + ny * k), Y = nx, Z = nx * ny;
    return lerp(lerp(lerp(F[q], F[q + 1], a), lerp(F[q + Y], F[q + Y + 1], a), b), lerp(lerp(F[q + Z], F[q + Z + 1], a), lerp(F[q + Y + Z], F[q + Y + Z + 1], a), b), c);
  }
  /** How far (m, at most `far`) one gets from (x, y, z) towards (dx, dy, dz) (unit) before coming within `gap` of the rock */
  reach(x, y, z, dx, dy, dz, far, gap = 0.4) {
    for (let d = 0.3; d < far; d += 0.25) if (this.field(x + dx * d, y + dy * d, z + dz * d) > -gap) return Math.max(0.2, d - 0.3);
    return far;
  }
  /** The wall a ray meets: { x, y, z, d } or null */
  hit(x, y, z, dx, dy, dz, far = 20) {
    for (let d = 0; d < far; d += 0.15) if (this.field(x + dx * d, y + dy * d, z + dz * d) > 0) return { x: x + dx * (d - 0.07), y: y + dy * (d - 0.07), z: z + dz * (d - 0.07), d };
    return null;
  }
}

/** Surface nets over a grid of distances: { position, normal (into the air), index } */
export function surfaceNets({ F, nx, ny, nz, lo, V }) {
  const pos = [], idx = [], ids = new Int32Array(nx * ny * nz).fill(-1), Y = nx, Z = nx * ny;
  const corner = [0, 1, Y, Y + 1, Z, Z + 1, Y + Z, Y + Z + 1], edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const q = i + Y * j + Z * k;
    let mask = 0;
    for (let c = 0; c < 8; c++) if (F[q + corner[c]] < 0) mask |= 1 << c;
    if (!mask || mask === 255) continue;
    let x = 0, y = 0, z = 0, n = 0;
    for (const [a, b] of edges) {
      if (((mask >> a) & 1) === ((mask >> b) & 1)) continue;
      const fa = F[q + corner[a]], t = fa / (fa - F[q + corner[b]]);
      x += (a & 1) + ((b & 1) - (a & 1)) * t; y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++;
    }
    ids[q] = pos.length / 3;
    pos.push(lo[0] + (i + x / n) * V, lo[1] + (j + y / n) * V, lo[2] + (k + z / n) * V);
  }
  const quad = (a, b, c, d, flip) => { if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const q = i + Y * j + Z * k, air = F[q] < 0;
    if (air !== F[q + 1] < 0) quad(ids[q - Y - Z], ids[q - Z], ids[q - Y], ids[q], air);
    if (air !== F[q + Y] < 0) quad(ids[q - 1 - Z], ids[q - 1], ids[q - Z], ids[q], air);
    if (air !== F[q + Z] < 0) quad(ids[q - 1 - Y], ids[q - Y], ids[q - 1], ids[q], air);
  }
  // the normals: the triangles' own, summed over each corner
  const position = new Float32Array(pos), normal = new Float32Array(pos.length), index = position.length / 3 > 65535 ? new Uint32Array(idx) : new Uint16Array(idx);
  normalsOf(position, index, normal);
  return { position, normal, index };
}
function normalsOf(P, I, N) {
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const q of [a, b, c]) { N[q] += nx; N[q + 1] += ny; N[q + 2] += nz; }
  }
  for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
}

/** What one lantern { x, y, z, c: [r, g, b], s: strength, r: m it reaches } gives at a point (n: its normal, or null) */
function lampAt(L, x, y, z, nx, ny, nz, field, out) {
  const dx = L.x - x, dy = L.y - y, dz = L.z - z, d2 = dx * dx + dy * dy + dz * dz;
  if (d2 > L.r * L.r) return 0;
  const d = Math.sqrt(d2) || 1e-3, wrap = nx === null ? 0.7 : (dx * nx + dy * ny + dz * nz) / d * 0.75 + 0.25;
  if (wrap <= 0) return 0;
  const win = 1 - (d2 / (L.r * L.r)) ** 2;
  let v = (L.s * wrap * win * win) / (1 + d2 * 0.16);
  // (in the shade: the rock between them, looked for at a few points)
  if (field && d > 1.4) { let shade = 1; for (let i = 1; i < 6; i++) { const k = i / 6; shade = Math.min(shade, clamp(0.55 - field(x + dx * k, y + dy * k, z + dz * k) * 1.6, 0, 1)); } v *= 0.06 + 0.94 * shade; }
  out[0] += L.c[0] * v; out[1] += L.c[1] * v; out[2] += L.c[2] * v;
  return v;
}
/**
 * The light on corners: `lit` a byte each for r, g, b (its square root, 4 the brightest) and the share of the sky of rock
 * they see (a), so that corners and cracks are darker whatever shines on them
 */
export function bakeLight(position, normal, lamps, field) {
  const n = position.length / 3, lit = new Uint8Array(n * 4), c = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const x = position[i * 3], y = position[i * 3 + 1], z = position[i * 3 + 2], nx = normal[i * 3], ny = normal[i * 3 + 1], nz = normal[i * 3 + 2];
    c[0] = c[1] = c[2] = 0;
    for (const L of lamps) lampAt(L, x + nx * 0.2, y + ny * 0.2, z + nz * 0.2, nx, ny, nz, field, c);
    let open = 1;
    if (field) { open = 0; for (const [d, k] of [[0.5, 0.45], [1.1, 0.35], [1.4, 0.2]]) open += k * clamp(-field(x + nx * d, y + ny * d, z + nz * d) / (d * 0.8), 0, 1); }
    for (let k = 0; k < 3; k++) lit[i * 4 + k] = Math.round(255 * Math.sqrt(Math.min(1, (c[k] * (0.45 + 0.55 * open)) / 4)));
    lit[i * 4 + 3] = Math.round(255 * (0.25 + 0.75 * open));
  }
  return lit;
}
/** The lanterns' light on something at a point: [r, g, b] */
export function probeLight(lamps, x, y, z, field = null, out = [0, 0, 0]) {
  out[0] = out[1] = out[2] = 0;
  for (const L of lamps) lampAt(L, x, y, z, null, 0, 0, field, out);
  return out;
}

// --- A way through the mine: the flights, the guide, the bots ---------------------------------------------------------------
/** A way through points [[x, z], ...]: { pts, length } */
export function wayOf(points) {
  let s = 0;
  const pts = points.map(([x, z], i) => { if (i) s += Math.hypot(x - points[i - 1][0], z - points[i - 1][1]); return { x, z, s }; });
  return { pts, length: s };
}
/** The way's point at s: { x, z, tx, tz } */
export function wayAt(way, s) {
  const P = way.pts;
  let i = 0;
  while (i < P.length - 2 && P[i + 1].s < s) i++;
  const a = P[i], b = P[i + 1], l = b.s - a.s || 1, t = clamp((s - a.s) / l, 0, 1);
  return { x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t), tx: (b.x - a.x) / l, tz: (b.z - a.z) / l };
}
/** How far along the way a point is: { s, d } */
export function wayOn(way, x, z, from = 0) {
  let best = { s: 0, d: Infinity };
  for (let i = 0; i + 1 < way.pts.length; i++) {
    const a = way.pts[i], b = way.pts[i + 1], dx = b.x - a.x, dz = b.z - a.z, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    const d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t), s = a.s + (b.s - a.s) * t;
    if (s >= from - 1 && d < best.d - 1e-6) best = { s, d };
  }
  return best;
}

// --- On foot -------------------------------------------------------------------------------------------------------------------
export const WALK = { run: 4.9, accel: 9, turn: 11, radius: 0.45 };
export const createWalker = (x, z, heading = 0) => ({ x, z, y: 0, heading, vx: 0, vz: 0, speed: 0, down: 0 });
/** A step of walking: `wish` { x, z } the way to go (its length 0..1); `w.down` s on the ground after a knock */
export function stepWalker(w, cave, wish, dt, { speed = 1, solids = null } = {}) {
  if (w.down > 0) { w.down = Math.max(0, w.down - dt); wish = { x: 0, z: 0 }; }
  const l = Math.hypot(wish.x, wish.z), k = l > 1 ? 1 / l : 1, top = WALK.run * speed, e = 1 - Math.exp(-WALK.accel * dt);
  w.vx += (wish.x * k * top - w.vx) * e; w.vz += (wish.z * k * top - w.vz) * e;
  const x0 = w.x, z0 = w.z;
  if (Math.hypot(w.vx, w.vz) > 0.02) cave.move(w, w.vx * dt, w.vz * dt, WALK.radius, solids);
  w.speed = Math.hypot(w.x - x0, w.z - z0) / Math.max(dt, 1e-4);
  if (l > 0.08) { const to = wrapPi(Math.atan2(wish.x, wish.z) - w.heading), most = WALK.turn * dt; w.heading = wrapPi(w.heading + clamp(to, -most, most)); }
  w.y = cave.floor(w.x, w.z);
  return w;
}
/** The wish that leads from w to (x, z), 0 within `stop` m */
export const wishTo = (w, x, z, stop = 0.3) => { const dx = x - w.x, dz = z - w.z, d = Math.hypot(dx, dz); return d < stop ? { x: 0, z: 0 } : { x: dx / d, z: dz / d }; };

// --- Falling stones, announced by their shadow -------------------------------------------------------------------------------
/** Rocks that come down: `add` one at (x, z) with a radius, `step` returns those that land { x, z, r, hit } */
export class Rockfall {
  constructor() { this.list = []; this.n = 0; }
  add(x, z, r = 1.1, warn = 1.25) { this.list.push({ id: this.n++, x, z, r, warn, t: 0 }); }
  step(dt, w) {
    const landed = [];
    for (const s of this.list) { s.t += dt; if (s.t >= s.warn && !s.down) { s.down = true; s.hit = !!w && Math.hypot(w.x - s.x, w.z - s.z) < s.r + 0.15; landed.push(s); } }
    if (this.list.some((s) => s.t > s.warn + 1.4)) this.list = this.list.filter((s) => s.t <= s.warn + 1.4);
    return landed;
  }
  /** The wish turned away from the shadows one is about to stand in (the bots; `care` 0..1) */
  dodge(w, wish, care = 1) {
    for (const s of this.list) {
      if (s.down || s.warn - s.t > 0.35 + 0.75 * care) continue;
      const px = w.x + wish.x * 1.6 * (s.warn - s.t), pz = w.z + wish.z * 1.6 * (s.warn - s.t), d = Math.hypot(px - s.x, pz - s.z);
      if (d > s.r + 0.5) continue;
      const ax = w.x - s.x, az = w.z - s.z, l = Math.hypot(ax, az) || 1;
      return { x: ax / l, z: az / l };
    }
    return wish;
  }
}
