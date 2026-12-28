// js/character/headwear.js
// Caps, helmets, goggles and glasses, made to the measure of the head they sit on; hair is pressed under them.
// Each part: { pos, idx, slot: 0 | 1 (the hat's two colours) | hex, rough }; the head's bone carries them.
const ramp = (x, a, b) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** The skull: middle, half axes and how far down from the crown the eyes are (rad); from the head's vertices and the eyes' joint */
export function measureHead(pos, n, eye, scale) {
  let top = -9, front = -9, back = 9, half = 0;
  for (let i = 0; i < n; i++) { const x = Math.abs(pos[i * 3]), y = pos[i * 3 + 1], z = pos[i * 3 + 2]; if (y > eye[1] + 0.02 * scale) { top = Math.max(top, y); back = Math.min(back, z); if (y < eye[1] + 0.075 * scale) half = Math.max(half, x); if (y > eye[1] + 0.035 * scale && x < 0.03 * scale) front = Math.max(front, z); } }
  const ry = 0.105 * scale, y = top - ry;
  return { x: 0, y, z: (front + back) / 2, rx: half, ry, rz: (front - back) / 2, pos, n, eyes: Math.acos(Math.max(-0.7, Math.min(0.7, (eye[1] - y) / ry))), s: scale, eye };
}
/** How far a hair vertex may stand off under a hat: pulled in to `most` times the skull, less towards the rim */
export function press(pos, o, h, most, rim) {
  const ex = (pos[o] - h.x) / h.rx, ey = (pos[o + 1] - h.y) / h.ry, ez = (pos[o + 2] - h.z) / h.rz, r = Math.hypot(ex, ey, ez) || 1, phi = Math.acos(Math.max(-1, Math.min(1, ey / r))), a = Math.atan2(ez, ex), k = (most + 0.5 * ramp(phi, rim(a) - 0.05, rim(a) + 0.35)) / r;
  if (k < 1) { pos[o] = h.x + ex * k * h.rx; pos[o + 1] = h.y + ey * k * h.ry; pos[o + 2] = h.z + ez * k * h.rz; }
}
const point = (h, a, phi, o, dy = 0) => { const s = Math.sin(phi); return [h.x + Math.cos(a) * s * (h.rx + o), h.y + dy + Math.cos(phi) * (h.ry + o), h.z + Math.sin(a) * s * (h.rz + o)]; };
let COARSE = 1; // (every so many-th row and column, for somebody further away)
const every = (n, k) => { const out = []; for (let i = 0; i < n; i += k) out.push(i); return [...out, n]; };
/** A grid of points `at(i, j)` as a surface; closed: the last column joins the first */
function grid(rowsAll, colsAll, point, closed = true) {
  const R = every(rowsAll, COARSE), C = every(colsAll, Math.min(COARSE, Math.ceil(colsAll / 4))), rows = R.length - 1, cols = C.length - 1, at = (i, j) => point(R[i], C[j]);
  const pos = [], idx = [], c = closed ? cols : cols + 1;
  for (let i = 0; i <= rows; i++) for (let j = 0; j < c; j++) pos.push(...at(i, j));
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = i * c + j, b = i * c + ((j + 1) % c), d = a + c, e = b + c; idx.push(a, b, d, b, e, d); }
  return { pos, idx };
}
/** A shell from the crown to `rim(a)`, `off` off the head, its edge turned in; bulge(a, t): more of it here and there */
function shell(h, off, rim, { seg = 24, rows = 9, bulge = () => 0, thick = 0.7 } = {}) {
  return grid(rows + 2, seg, (i, j) => { const a = (j / seg) * Math.PI * 2; if (i > rows) return point(h, a, rim(a) * (i === rows + 1 ? 1.01 : 0.92), off * (1 - thick)); const t = Math.max(0.002, i / rows); return point(h, a, rim(a) * t, off + bulge(a, t)); });
}
/** A band round the head between two heights (rad), over the angles from … to */
function band(h, lo, hi, off, from, to, seg, inner = 0.4) {
  return grid(3, seg, (i, j) => { const a = from + ((to - from) * j) / seg, f = typeof lo === 'function' ? [lo(a), hi(a)] : [lo, hi]; return point(h, a, [f[0], f[0], f[1], f[1]][i], [off * inner, off, off, off * inner][i]); }, false);
}
const aim = (a, phi) => [Math.cos(a) * Math.sin(phi), Math.cos(phi), Math.sin(a) * Math.sin(phi)];
const along = (h, d, o) => [h.x + d[0] * (h.rx + o), h.y + d[1] * (h.ry + o), h.z + d[2] * (h.rz + o)];
/** Openings in a helmet, each on both sides: [how far aside (rad from the crown), half its width, how far ahead (rad), half its length, leaning outwards ahead by, wider ahead by] */
const ROAD = [[0, 0.1, 0.62, 0.36, 0, 0.3], [0, 0.1, -0.24, 0.3, 0, 0], [0.35, 0.1, 0.62, 0.36, 0.1, 0.35], [0.37, 0.105, -0.14, 0.27, 0.12, 0], [0.33, 0.1, -0.84, 0.3, -0.12, -0.2], [0.71, 0.1, 0.46, 0.4, 0.14, -0.3], [0.73, 0.115, -0.56, 0.42, -0.1, 0.3]];
const TRAIL = [[0.15, 0.085, 0.6, 0.33, 0.06, 0.25], [0.5, 0.1, 0.56, 0.34, 0.16, 0.2], [0.88, 0.095, 0.36, 0.3, 0.3, -0.2], [0.17, 0.09, -0.32, 0.27, 0, -0.2], [0.62, 0.12, -0.34, 0.25, 0.25, 0.3], [0.2, 0.1, -0.98, 0.2, 0, -0.2], [0.72, 0.13, -0.92, 0.2, -0.2, 0.2]];
const ALPINE = [[0.2, 0.045, 0.02, 0.2, 0.06, 0], [0.5, 0.05, -0.02, 0.19, 0.12, 0], [0.24, 0.05, -0.72, 0.17, -0.05, 0]];
const SLOTS = [[0.24, 0.07, 0.52, 0.24, 0.1, -0.2], [0.82, 0.1, 0.36, 0.26, 0.3, -0.5], [0.24, 0.07, -0.72, 0.19, 0, 0], [0.8, 0.12, -0.62, 0.26, -0.35, 0.5]];
/** > 0 on the shell, < 0 in an opening, in the direction d from the middle of the head */
const vents = (d, list) => { const x = Math.abs(Math.atan2(d[0], d[1])), z = Math.atan2(d[2], Math.hypot(d[0], d[1])); let m = 9; for (const [x0, w, z0, l, lean, taper] of list) { const q = (z - z0) / l; m = Math.min(m, (Math.abs((x - x0 - lean * (z - z0)) / (w * Math.max(0.3, 1 + taper * q))) ** 3 + Math.abs(q) ** 3) ** (1 / 3) - 1); } return m; };
/** A shell with openings: kept where keep(d) > 0, cut exactly along its zero line, with walls `deep` (m off the head) at every edge → [outside, walls] */
function carve(h, rim, off, { keep, deep, seg, rows }) {
  const P = [], at = [], tri = [], wall = { pos: [], idx: [] }, put = (d) => { P.push(d); at.push(...along(h, d, off(d, Math.min(1, Math.acos(Math.max(-1, Math.min(1, d[1]))) / rim(Math.atan2(d[2], d[0])))))); return P.length - 1; }, seen = new Map(), unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
  const side = (p, q) => { const n = wall.pos.length / 3; for (const k of [p, q]) wall.pos.push(at[k * 3], at[k * 3 + 1], at[k * 3 + 2], ...along(h, P[k], deep)); wall.idx.push(n, n + 1, n + 2, n + 2, n + 1, n + 3); };
  for (let i = 0; i <= rows; i++) for (let j = 0; j < seg; j++) { const a = (j / seg) * Math.PI * 2; put(aim(a, rim(a) * Math.max(0.002, i / rows))); }
  const v = P.map((d) => (keep ? keep(d) : 1)), cross = (p, q) => { // (where the edge p–q meets the line)
    const key = p < q ? `${p} ${q}` : `${q} ${p}`; if (seen.has(key)) return seen.get(key);
    let a = P[p], b = P[q], m = a; if (v[p] < 0) [a, b] = [b, a]; for (let k = 0; k < 7; k++) { m = unit(a.map((x, n) => x + b[n])); if (keep(m) > 0) a = m; else b = m; }
    const id = put(m); seen.set(key, id); return id;
  };
  const half = new Map(), split = (p, q) => { // (an edge with both ends on the shell, or both in the opening, but not its middle)
    const key = p < q ? `${p} ${q}` : `${q} ${p}`; if (half.has(key)) return half.get(key);
    const m = unit(P[p].map((x, n) => x + P[q][n])), k = keep(m); let id = -1; if (v[p] > 0 === v[q] > 0 && k > 0 !== v[p] > 0) { id = put(m); v[id] = k; } half.set(key, id); return id;
  };
  const face = (t, deeper = 0) => {
    if (keep && deeper < 6) for (let k = 0; k < 3; k++) { const p = t[k], q = t[(k + 1) % 3], o = t[(k + 2) % 3], m = split(p, q); if (m >= 0) { face([p, m, o], deeper + 1); face([m, q, o], deeper + 1); return; } }
    const poly = [], cut = []; for (let k = 0; k < 3; k++) { const p = t[k], q = t[(k + 1) % 3]; if (v[p] > 0) poly.push(p); if (v[p] > 0 !== v[q] > 0) { const c = cross(p, q); poly.push(c); cut.push([c, v[p] > 0]); } }
    for (let k = 1; k + 1 < poly.length; k++) tri.push(poly[0], poly[k], poly[k + 1]);
    if (cut.length === 2) { const [out, back] = cut[0][1] ? [cut[0][0], cut[1][0]] : [cut[1][0], cut[0][0]]; side(out, back); }
  };
  for (let i = 0; i < rows; i++) for (let j = 0; j < seg; j++) { const a = i * seg + j, b = i * seg + ((j + 1) % seg), d = a + seg, e = b + seg; face([a, b, d]); face([b, e, d]); if (i === rows - 1 && v[d] > 0 && v[e] > 0) side(e, d); }
  const used = new Map(), pos = [], idx = tri.map((k) => { if (!used.has(k)) { used.set(k, pos.length / 3); pos.push(at[k * 3], at[k * 3 + 1], at[k * 3 + 2]); } return used.get(k); });
  return [{ pos, idx }, wall];
}
/** A flat strap through points */
function strap(h, way, wide) {
  const s = h.s, n = way.length - 1;
  return grid(n, 4, (i, j) => { const p = way[i], q = way[Math.min(n, i + 1)], o = way[Math.max(0, i - 1)], t = [q[1] - o[1], q[0] - o[0]], l = Math.hypot(...t) || 1, [u, k] = [[1, 1], [-1, 1], [-1, -1], [1, -1]][j % 4]; return [p[0] + (k * 0.0012 * s * t[0]) / l, p[1] - (k * 0.0012 * s * t[1]) / l, p[2] + u * wide * s]; });
}
/** The point on the side `x` (1, -1) of the head, `y` up from the eyes and `z` ahead of its middle (m), a little off the skin; not round the ear */
function touch(h, x, y, z, more = 0.002) {
  const s = h.s, Y = h.eye[1] + y * s, Z = h.z + z * s; let most = 0;
  for (const r of [0.009, 0.018, 0.03]) { for (let i = 0; i < h.n; i++) if (h.pos[i * 3] * x > 0 && Math.hypot(h.pos[i * 3 + 1] - Y, h.pos[i * 3 + 2] - Z) < r * s) most = Math.max(most, Math.abs(h.pos[i * 3])); if (most) break; }
  return [x * (Math.min(most || h.rx * 0.9, h.rx * 1.02) + more * s), Y, Z];
}
/** The way of a strap from below the one ear under the chin to the other */
function underChin(h, from = 0.012, more = -0.046) {
  const s = h.s; let low = 9; for (let i = 0; i < h.n; i++) if (Math.abs(h.pos[i * 3]) < 0.014 * s && h.pos[i * 3 + 2] > h.eye[2] - 0.022 * s) low = Math.min(low, h.pos[i * 3 + 1]);
  const y = (low - h.eye[1]) / s, half = [more, -0.06, -0.078, y + 0.016].map((q, k) => touch(h, 1, q, from + (0.034 - from) * (k / 3))), end = half[3][0];
  half.push([end * 0.8, low + 0.003 * s, h.z + 0.036 * s], [end * 0.45, low - 0.003 * s, h.z + 0.038 * s]);
  return [...half, [0, low - 0.004 * s, h.z + 0.04 * s], ...half.reverse().map(([a, b, c]) => [-a, b, c])];
}
const FRONT = Math.PI / 2;
const beanieRim = (h) => (a) => h.eyes - 0.32 - 0.05 * Math.max(0, Math.sin(a)) + 0.42 * Math.max(0, -Math.sin(a)) + 0.26 * (1 - Math.abs(Math.sin(a)));
const helmetRim = (h) => (a) => h.eyes - 0.38 * Math.max(0, Math.sin(a)) ** 1.5 + 0.34 * Math.max(0, -Math.sin(a) + 0.3) ** 0.8 + 0.1 * (1 - Math.abs(Math.sin(a)));
const shellRim = (h) => (a) => h.eyes - 0.38 * Math.max(0, Math.sin(a)) ** 1.5 - 0.03 * (1 - Math.abs(Math.sin(a))) + 0.36 * ramp(-Math.sin(a), 0.1, 0.8); // (a ski helmet's hard shell)
const bikeRim = (h) => (a) => h.eyes - 0.33 + 0.05 * ramp(-Math.sin(a), -0.85, -0.4) - 0.06 * Math.exp(-(((Math.sin(a) + 0.05) / 0.25) ** 2)) + 0.2 * ramp(-Math.sin(a), 0.1, 0.8);
const trailRim = (h) => (a) => h.eyes - 0.33 + 0.17 * ramp(-Math.sin(a), -0.8, -0.42) - 0.14 * ramp(Math.sin(a), -0.45, -0.15) * ramp(-Math.sin(a), -0.4, -0.1) + 0.4 * ramp(-Math.sin(a), 0.15, 0.6);
const hockeyRim = (h) => (a) => { const z = Math.sin(a); return h.eyes - 0.29 + 0.27 * ramp(-z, -0.78, -0.45) - 0.19 * ramp(z, -0.42, -0.28) * ramp(-z, -0.38, -0.24) + 0.43 * ramp(-z, 0.2, 0.5); };
const fireRim = (h) => (a) => h.eyes - 0.4 + 1.02 * ramp(-Math.sin(a), -0.6, -0.3) - 0.04 * ramp(-Math.sin(a), 0.3, 1);
const capRim = (h) => (a) => h.eyes - 0.38 + 0.26 * Math.max(0, -Math.sin(a)) + 0.03 * (1 - Math.abs(Math.sin(a)));

/** A knot of hair at the back of the head, lower down under a cap */
export function bun(h, level, under) {
  COARSE = [1, 1, 2, 4][level];
  const s = h.s, r = 0.037 * s, y = h.y + (under ? -0.055 : 0.04) * s, z = h.z - h.rz * (under ? 0.86 : 0.98) - 0.014 * s;
  return grid(10, 18, (i, j) => { const p = (i / 10) * Math.PI, a = (j / 18) * Math.PI * 2, k = r * (1 + 0.07 * Math.sin(a * 3 + p * 5) * Math.sin(p)); return [Math.cos(a) * Math.sin(p) * k * 1.12, y + Math.sin(a) * Math.sin(p) * k, z - Math.cos(p) * k * 0.82]; });
}
/** A mohawk: tufts of hair standing up in a narrow strip from the forehead over the crown to the nape, each a little its own way */
export function crest(h, level) {
  const s = h.s, n = [30, 18, 9, 5][level], rows = level < 2 ? [-1, 0, 1] : [0], sides = [6, 5, 4, 3][level], pos = [], idx = [], r = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5; return x - Math.floor(x) - 0.5; };
  const at = (a, x, o) => [h.x + x, h.y + Math.cos(a) * (h.ry + o), h.z + Math.sin(a) * (h.rz + o)];
  for (let i = 0; i < n; i++) for (const row of rows) {
    const id = i * 3 + row, t = (i + (row ? 0.5 : 0) + r(id, 1) * 0.5) / n, a = 1.0 - 2.7 * t, long = 0.074 * Math.min(1, 0.42 + 1.9 * t, 0.3 + 1.7 * (1 - t)) * (1 + 0.3 * r(id, 2)) * (row ? 0.86 : 1), x0 = row * 0.0105, wide = [0.0125, 0.0165, 0.028, 0.045][level] * (row ? 1 : 1.1);
    const lean = -0.13 + 0.2 * r(id, 3), aside = row * 0.004 + 0.012 * r(id, 4), first = pos.length / 3, rings = [[-0.004, 1], [0.35, 0.95], [0.72, 0.6]];
    for (const [k, w] of rings) for (let c = 0; c < sides; c++) { const b = (c / sides) * Math.PI * 2, q = a + lean * k * k + (Math.cos(b) * wide * w) / h.rz; pos.push(...at(q, (x0 + aside * k * k + Math.sin(b) * 0.0085 * w * (level > 1 ? 1.8 : 1)) * s, k * long * s)); }
    pos.push(...at(a + lean, (x0 + aside) * s, long * s)); const tip = first + rings.length * sides;
    for (let k = 0; k < rings.length; k++) for (let c = 0; c < sides; c++) { const u = first + k * sides + c, v = first + k * sides + ((c + 1) % sides); if (k === rings.length - 1) idx.push(u, v, tip); else idx.push(u, v, u + sides, v, v + sides, u + sides); }
  }
  return { pos, idx };
}
/** { parts, rim(a): below which angle the hair is free, most: how far the hair under it stands off (of the skull) } */
export function hat(kind, h, level = 0) {
  COARSE = [1, 2, 3, 5][level];
  const s = h.s, parts = [], add = (g, slot, rough = 0.85) => parts.push({ ...g, slot, rough });
  if (kind === 'beanie' || kind === 'pompom') {
    const rim = beanieRim(h), H = { ...h, ry: h.ry + 0.012 * s };
    add(shell(H, 0.014 * s, rim, { bulge: (a, t) => 0.0025 * s * Math.sin(a * 26) * t }), 0, 0.95);
    add(grid(4, 26, (i, j) => { const a = (j / 26) * Math.PI * 2, [d, o] = [[-0.42, 0.013], [-0.38, 0.021], [-0.2, 0.024], [-0.02, 0.022], [0.03, 0.008]][i]; return point(H, a, rim(a) + d, o * s); }), kind === 'pompom' ? 1 : 0, 0.95);
    if (kind === 'pompom') { const y = H.y + H.ry + 0.04 * s; add(grid(6, 10, (i, j) => { const p = (i / 6) * Math.PI, a = (j / 10) * Math.PI * 2, r = 0.034 * s * (1 + 0.12 * Math.sin(a * 5 + i * 2)); return [Math.cos(a) * Math.sin(p) * r, y + Math.cos(p) * r, h.z + Math.sin(a) * Math.sin(p) * r]; }), 1, 1); }
    return { parts, rim, most: 1.05 };
  }
  if (kind === 'headband') { const c = (a) => h.eyes - 0.52 + 0.42 * Math.max(0, -Math.sin(a)) + 0.3 * (1 - Math.abs(Math.sin(a))); 
    const skull = (a, phi) => { const d = aim(a, phi); let k = 0; for (const [q, r] of dirs) if (q[0] * d[0] + q[1] * d[1] + q[2] * d[2] > 0.97) k = Math.max(k, r); return k || 1; };
    const dirs = []; for (let i = 0; i < h.n; i++) { const q = [(h.pos[i * 3] - h.x) / h.rx, (h.pos[i * 3 + 1] - h.y) / h.ry, (h.pos[i * 3 + 2] - h.z) / h.rz], r = Math.hypot(...q); if (r > 0.75 && r < 1.05) dirs.push([q.map((x) => x / r), r]); } // (without the ears)
    add(grid(4, 26, (i, j) => { const a = (j / 26) * Math.PI * 2, phi = c(a) + [-0.27, -0.25, -0.03, 0.18, 0.2][i], k = skull(a, phi), o = [0.003, 0.012, 0.0135, 0.012, 0.003][i] * s, q = aim(a, phi); return [h.x + q[0] * (h.rx * k + o), h.y + q[1] * (h.ry * k + o), h.z + q[2] * (h.rz * k + o)]; }), 0, 0.9); // (on the skull itself: on the round shape it stood off below like a lampshade)
    return { parts, rim: () => 9, most: 1.12, banded: c };
  }
  if (kind === 'cap') {
    const rim = capRim(h);
    add(shell(h, 0.015 * s, rim, { bulge: (a, t) => 0.006 * s * Math.max(0, Math.sin(a)) * (1 - t) }), 0, 0.85);
    add(grid(5, 14, (i, j) => { const u = (j / 14) * 2 - 1, a = FRONT + u * 0.98, p = point(h, a, rim(a) - 0.03, 0.014 * s), k = [0, 0.5, 1, 1, 0.5, 0][i] * (1 - u * u) ** 0.45; return [p[0] * (1 + 0.05 * k), p[1] - 0.014 * s * k * (1 - 0.4 * u * u) - (i > 2 ? 0.004 * s : 0) - 0.01 * s * Math.abs(u) ** 2 * k, p[2] + 0.068 * s * k]; }, false), 0, 0.85);
    return { parts, rim, most: 1.05 };
  }
  if (kind === 'skiHelmet' || kind === 'skiHelmetUp') {
    // A hard shell down to the ears with a few openings, its edge rolled, soft pads over the ears, a strap under the chin; the goggles
    // on the eyes or (…Up) pushed up on the shell
    const up = kind === 'skiHelmetUp', rim = helmetRim(h), hard = shellRim(h), fine = level < 2, edge0 = (d) => vents(d, ALPINE);
    const off = (d, t) => (0.0275 + 0.006 * ramp(-d[2], 0, 0.9) * ramp(d[1], -0.3, 0.4) + 0.003 * Math.sin(Math.min(1, t) * Math.PI) - 0.004 * ramp(t, 0.86, 1) - (fine ? 0.0025 * (1 - ramp(edge0(d), 0, 0.5)) : 0)) * s;
    for (const g of carve(h, hard, off, { keep: fine ? edge0 : null, deep: 0.013 * s, seg: [36, 24, 12, 7][level], rows: [11, 8, 4, 2][level] })) add(g, 0, 0.32);
    if (fine) add(shell(h, 0.0125 * s, (a) => hard(a) - 0.05, { seg: 24, rows: 6, thick: 0.3 }), 0x17181b, 0.9);
    if (fine) { const m = [44, 28][level]; add(grid(3, m, (i, j) => { const a = (j / m) * Math.PI * 2; return point(h, a, hard(a) + [-0.045, 0.004, 0.022, 0.004][i], [0.0245 + 0.004 * ramp(-Math.sin(a), 0, 0.9), 0.0285, 0.02, 0.008][i] * s); }), 0x17181b, 0.75); }
    if (level < 3) for (const c of [-0.08, Math.PI + 0.08]) { const m = [12, 8, 5, 4][level]; add(grid(4, m, (i, j) => { const q = (j / m) * 2 - 1, a = c + q * 0.52, l = 0.06 + 0.33 * Math.sqrt(Math.max(0, 1 - Math.abs(q) ** 2.6)); return point(h, a, hard(a) + [-0.05, 0.04, 0.6 * l, l, l][i], [0.014, 0.025, 0.028, 0.021, 0.006][i] * s); }, false), 0x1b1d21, 0.95); }
    if (fine) add(strap(h, underChin(h), 0.007), 0x17181b, 0.8);
    // (one bulging pane, cut out over the nose, in a padded frame, its band round the shell)
    const mid = up ? hard(FRONT) - 0.36 : h.eyes - 0.01, more = up ? 0.024 : 0, half = 0.98, nu = [22, 14, 8, 6][level], nv = [5, 3, 2, 1][level], edge = (u, k) => { const r = 0.29 * Math.max(0.42, (1 - Math.abs(u) ** 5) ** 0.45) * k; return [mid - r, mid + r - 0.15 * k * Math.exp(-((u / 0.17) ** 2))]; };
    const from = Math.PI * (up ? 0.74 : 0.86), to = Math.PI * (up ? 2.26 : 2.14), low = (a) => (up ? mid + 0.32 * ramp(-Math.sin(a), -0.7, 0.9) : h.eyes - 0.11); add(band(h, (a) => low(a) - 0.1, (a) => low(a) + 0.1, (up ? 0.0445 : 0.039) * s, from, to, 24), 0x17181b, 0.8);
    const n = nu, ring = [...Array(n + 1).keys()].map((i) => [(i / n) * 2 - 1, 0]).concat([...Array(n + 1).keys()].map((i) => [1 - (i / n) * 2, 1])); ring.push(ring[0]); COARSE = 1;
    add(grid(ring.length - 1, 2, (i, j) => { const [u, low] = ring[i], [k, o] = [[1.17, 0.012], [1.15, 0.044], [0.97, 0.045]][j]; return point(h, FRONT - half * u * (1 + (k - 1) * 0.5), edge(u, k)[low], (o + more + (j ? 0.004 * (1 - u * u) : 0)) * s); }, false), 0x17181b, 0.7);
    add(grid(nu, nv, (i, j) => { const u = (i / nu) * 2 - 1, v = j / nv, [a, b] = edge(u, 1); return point(h, FRONT - half * u, a + (b - a) * v, (0.04 + more + 0.013 * (1 - u * u) * (0.35 + 2.6 * v * (1 - v))) * s); }, false), 1, 0.08);
    return { parts, rim, most: 1.02, goggles: !up };
  }
  if (kind === 'bikeHelmet' || kind === 'mtbHelmet') {
    // On the road: a glossy shell with slanting openings over dark foam, running out into a tail. On the trail: one deep, smooth
    // dome with few openings, a bumper along the edge and a peak whose arms reach back to the temples
    const trail = kind === 'mtbHelmet', rim = (trail ? trailRim : bikeRim)(h), fine = level < 2, open = trail ? TRAIL : ROAD, edge = (d) => vents(d, open), T = (d) => (trail ? 0.965 : 0.86 + 0.09 * ramp(d[2], 0.45, 0.9) + 0.04 * ramp(-d[2], 0.5, 0.95));
    const low = (d) => Math.acos(Math.max(-1, Math.min(1, d[1]))) / rim(Math.atan2(d[2], d[0])), tail = (d) => ramp(-d[2], 0.35, 1) * Math.exp(-(((d[1] - 0.12) / 0.38) ** 2));
    const body = (d, t) => (trail ? 0.026 + 0.017 * ramp(-d[2], 0.1, 0.95) * ramp(d[1], -0.7, 0.1) + 0.012 * ramp(d[2], 0.2, 0.95) : 0.024 + 0.008 * ramp(-d[2], 0.05, 0.7) + 0.02 * tail(d) + 0.007 * ramp(d[2], 0.1, 0.95)) - (trail ? 0.006 : 0.009) * ramp(t, 0.82, 1); // (drawn in towards its edge)
    const off = (d, t) => (body(d, t) - (fine ? 0.0025 * (1 - ramp(edge(d), 0, 0.4)) : 0)) * s; // (the openings' lips are rounded)
    const size = { seg: [40, 24, 12, 8][level], rows: [12, 7, 4, 3][level], deep: 0.009 * s };
    for (const g of carve(h, rim, off, { keep: fine ? (d) => Math.min(edge(d), (T(d) - low(d)) * 6) : null, ...size })) add(g, 0, 0.3);
    if (fine) {
      const m = [48, 28][level]; add(grid(4, m, (i, j) => { const a = (j / m) * Math.PI * 2, f = T(aim(a, rim(a))), t = [f - 0.015, f, 1, 1, 0.96][i], d = aim(a, rim(a) * t); return along(h, d, (i === 4 ? 0.008 : body(d, t) + (trail ? [0, 0.0015, 0.0015, -0.002][i] : -0.002)) * s); }), trail ? 1 : 0x17181b, 0.8); // (the edge; the foam under the shell)
      add(shell(h, 0.0085 * s, (a) => rim(a) - 0.05, { seg: 24, rows: 7, thick: 0.2 }), 0x17181b, 0.8); // (the dark pads one sees through the openings)
      add(band(h, h.eyes + 0.1, h.eyes + 0.2, 0.007 * s, Math.PI * 1.12, Math.PI * 1.88, 14, 0.1), 0x17181b, 0.6); // (the cradle at the back, with its wheel)
      add(grid(2, 12, (i, j) => { const a = (j / 12) * Math.PI * 2, r = [0.011, 0.011, 0.0001][i] * s, p = point(h, -FRONT, h.eyes + 0.15, [0.003, 0.014, 0.016][i] * s); return [p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r, p[2]]; }), 0x17181b, 0.5);
      for (const x of [1, -1]) for (const z of [0.036, -0.036]) add(strap(h, [0.05, 0.03, 0.01, -0.01, -0.03, -0.046].map((y, k) => touch(h, x, y, z + ((0.012 - z) * k) / 5)), 0.0055), 0x17181b, 0.8);
      add(strap(h, underChin(h), 0.0065), 0x17181b, 0.8);
    }
    if (trail) {
      const R = rim(FRONT), at = (u, k) => aim(FRONT + u * 1.05, R - 0.27 + 0.13 * u * u + (0.17 - 0.07 * u * u) * k), on = (d, o) => along(h, d, (body(d, 0.7) + o) * s);
      add(grid(5, 24, (i, j) => { // (from the shell out to the tip and back under it; pointed, a fold along the middle)
        const u = (j / 24) * 2 - 1, k = [0, 0.3, 0.72, 0.78, 1, 1][i], p = on(at(u, k), [-0.003, 0.002, 0.002, 0.002, 0.001, -0.004][i]), e = [0, 0.4, 1, 1, 0.12, 0][i] * (1 - Math.abs(u) ** 1.8) ** 1.25;
        return [p[0] * (1 - 0.12 * e), p[1] + (0.003 * e * (1 - Math.min(1, Math.abs(u) * 3)) - 0.012 * e * e + (i === 3 ? -0.0025 : 0)) * s, p[2] + 0.047 * s * e];
      }, false), 0, 0.3);
      if (fine) for (const x of [1, -1]) { const d = at(x * 0.9, 0.5), p = on(d, 0.002); add(grid(2, 10, (i, j) => { const a = (j / 10) * Math.PI * 2, r = [0.006, 0.0055, 0.0001][i] * s; return [p[0] + x * [0, 0.0018, 0.0018][i] * s, p[1] + Math.sin(a) * r, p[2] + Math.cos(a) * r * x]; }), 0x17181b, 0.5); }
    }
    return { parts, rim, most: 1.03 };
  }
  if (kind === 'hockeyHelmet') {
    // Two close shells, the front one lapping over the back one along a line from the ear up and back; a square window for the ear with
    // a clear guard, slots, a crease along the side, a strap, a clear visor on the brow
    const rim = hockeyRim(h), fine = level < 2, seam = (d) => d[2] + 0.52 * Math.max(-0.2, d[1]) - 0.02, side = (d) => Math.abs(Math.atan2(d[0], Math.max(0.02, d[1])));
    const body = (d) => 0.021 - 0.003 * ramp(d[1], 0.75, 1) + 0.003 * ramp(side(d), 0.62, 0.42) * ramp(d[2], 0.97, 0.6) + 0.004 * ramp(side(d), 0.95, 1.2) + 0.012 * ramp(-d[2], 0.2, 0.9) * ramp(d[1], -0.75, 0) + 0.004 * ramp(d[2], 0.3, 0.95);
    if (fine) {
      const size = { seg: [44, 24][level], rows: [12, 7][level] };
      for (const g of carve(h, rim, (d) => (body(d) + 0.0016 - 0.0009 * ramp(d[1], 0.45, 0.8)) * s, { keep: (d) => Math.min(seam(d) * 6, vents(d, SLOTS)), deep: 0.014 * s, ...size })) add(g, 0, 0.3);
      for (const g of carve(h, rim, (d) => body(d) * s, { keep: (d) => Math.min((0.1 - seam(d)) * 6, vents(d, SLOTS)), deep: 0.012 * s, ...size })) add(g, 0, 0.3);
      add(shell(h, 0.0105 * s, (a) => rim(a) - 0.04, { seg: 28, rows: 7, thick: 0.2 }), 0x17181b, 0.8);
      for (const x of [1, -1]) {
        add(grid(20, 3, (i, j) => { const a = (i / 20) * Math.PI * 2, r = 1 / (Math.abs(Math.cos(a)) ** 4 + Math.abs(Math.sin(a)) ** 4) ** 0.25, c = [1, 0.97, 0.6, 0.57][j], y = Math.sin(a) * r * c; return [x * (h.rx + [0.011, 0.0165, 0.0165, 0.013][j] * s), h.eye[1] + (-0.004 + y * 0.036) * s, h.z + (-0.006 + Math.cos(a) * r * c * (0.029 + 0.005 * y)) * s]; }, false), 0xb9c8d2, 0.05); parts.at(-1).glass = true; // (the clear guard)
        for (const z of [0.034, -0.036]) add(strap(h, [-0.012, -0.03, -0.048].map((y, k) => touch(h, x, y - 0.008 * k, z + ((0.014 - z) * k) / 2)), 0.006), 0x17181b, 0.8);
      }
      add(strap(h, underChin(h, 0.014, -0.06), 0.0075), 0x17181b, 0.8);
    } else for (const g of carve(h, rim, (d) => (body(d) + 0.001) * s, { deep: 0.012 * s, seg: [0, 0, 12, 8][level], rows: [0, 0, 4, 3][level] })) add(g, 0, 0.3);
    // (the visor: screwed to the brow, round the face to the temples, open below the nose)
    const brow = (u) => { const a = FRONT + u * 1.08, f = rim(FRONT) - 0.13 + 0.03 * u * u; return [a, f, body(aim(a, f)) + 0.0048]; };
    add(grid(5, 20, (i, j) => { const u = (j / 20) * 2 - 1, [a, f, o] = brow(u), k = i / 5; return point(h, a, f + (0.74 - 0.36 * Math.abs(u) ** 3.5) * k, (o + 0.016 * Math.sin(k * 1.9) * (1 - 0.6 * u * u)) * s); }, false), 0xb9c8d2, 0.05); // (clear: its own mesh near by, js/character/figure.js)
    parts.at(-1).glass = true;
    if (fine) for (const u of [-0.98, -0.3, 0.3, 0.98]) { const [a, f, o] = brow(u), d = aim(a, f + 0.03), p = along(h, d, o * s), U = [-d[2], 0, d[0]], l = Math.hypot(...U); add(grid(2, 10, (i, j) => { const b = -(j / 10) * Math.PI * 2, q = [0.0055, 0.005, 0.0001][i] * s; return [p[0] + (U[0] / l) * Math.cos(b) * q + d[0] * [0, 0.002, 0.002][i] * s, p[1] + Math.sin(b) * q, p[2] + (U[2] / l) * Math.cos(b) * q + d[2] * [0, 0.002, 0.002][i] * s]; }), 0x17181b, 0.5); } // (its screws)
    return { parts, rim, most: 1.02 };
  }
  if (kind === 'fireHelmet') {
    // The fire brigades' full shell (seen on photographs of the Gallet F1's kind): down over the ears and the nape, a broad ridge from
    // the brow over the crown, a badge plate over the forehead, a clear visor down to the chin, black fittings at the temples with a
    // lamp on the left one, a cloth over the nape
    const rim = fireRim(h), fine = level < 2, straight = (d) => 1 / Math.max(0.6, Math.hypot(d[0], d[2])) - 1; // (below the ears the walls go straight down instead of in again)
    const body = (d) => 0.026 + 0.075 * (d[1] < 0 ? straight(d) : 0) + 0.0085 * ramp(Math.abs(d[0]), 0.27, 0.15) * ramp(d[1], -0.35, 0.05) - 0.003 * ramp(Math.abs(d[0]), 0.13, 0.03) * ramp(d[1], -0.35, 0.05) + 0.017 * ramp(-d[2], 0.15, 0.95) * ramp(d[1], -0.9, 0.1) + 0.012 * ramp(d[2], 0.62, 0.98) * ramp(d[1], 0.55, 0.15);
    const on = (a, phi, o) => { const d = aim(a, phi); return along(h, d, (body(d) + o) * s); };
    for (const g of carve(h, rim, (d) => body(d) * s, { deep: 0.012 * s, seg: [56, 32, 14, 8][level], rows: [16, 9, 5, 3][level] })) add(g, 0, 0.28);
    // (the badge plate: pointed over the ridge, its wings running out along the edge of the opening)
    const m = [28, 18, 8, 4][level];
    add(grid(4, m, (i, j) => { const u = (j / m) * 2 - 1, a = FRONT + u * 0.86, low = rim(FRONT) - 0.035 + 0.05 * u * u, high = low - 0.05 - 0.44 * (1 - Math.abs(u)) ** 1.25, k = [0, 0.04, 0.5, 0.96, 1][i]; return on(a, low + (high - low) * k, i % 4 ? 0.0038 : 0); }, false), 1, 0.3);
    // (the visor, pivoting under the fittings)
    const glass = (u, k) => { const phi = rim(FRONT) - 0.05 + (1.3 - 0.62 * Math.abs(u) ** 3) * k, d = aim(FRONT + u * 1.16, phi); return along(h, d, (0.03 + 0.017 * Math.sin(Math.min(1, k * 1.2) * 1.7) * (1 - 0.7 * u * u) + (d[1] < 0 ? 0.07 * straight(d) : 0)) * s); };
    add(grid(8, 22, (i, j) => glass((j / 22) * 2 - 1, i / 8), false), 0xb9c8d2, 0.05); parts.at(-1).glass = true;
    if (!fine) return { parts, rim, most: 1.02 };
    add(grid(3, 44, (i, j) => { const a = (j / 44) * Math.PI * 2, R = rim(a); return on(a, R + [-0.05, -0.04, 0.025, 0.02][i], [0, 0.0052, 0.0048, -0.013][i]); }), 0x17181b, 0.8); // (the rubber along the edge)
    add(grid(1, 22, (i, j) => glass((j / 22) * 2 - 1, [0.965, 1][i]).map((v, k) => (k === 2 ? v + 0.0008 * s : v)), false), 0x17181b, 0.6); // (the visor's lower edge)
    add(shell(h, 0.0105 * s, (a) => Math.min(rim(a) - 0.06, h.eyes + 0.05), { seg: 24, rows: 7, thick: 0.2 }), 0x17181b, 0.8); // (its lining)
    for (const x of [1, -1]) {
      const mid = x > 0 ? 0.3 : Math.PI - 0.3, plate = (c, y, r, o) => { const a = mid + x * c * r[0], phi = h.eyes + 0.1 - y * r[1] + 0.3 * c * r[0]; return on(a, phi, o); };
      add(grid(4, 20, (i, j) => { const b = -x * (j / 20) * Math.PI * 2, q = 1 / (Math.abs(Math.cos(b)) ** 5 + Math.abs(Math.sin(b)) ** 5) ** 0.2, c = [1, 1, 0.9, 0.5, 0.001][i] * q; return plate(Math.cos(b) * c, Math.sin(b) * c, [0.27, 0.29], [0, 0.007, 0.0105, 0.0115, 0.0115][i]); }), 0x17181b, 0.55);
      add(grid(3, 14, (i, j) => { const b = -x * (j / 14) * Math.PI * 2, c = [1, 1, 0.85, 0.001][i]; return plate(Math.cos(b) * c, Math.sin(b) * c + 0.6, [0.1, 0.1], [0.01, 0.018, 0.0195, 0.0195][i]); }), 0x17181b, 0.4); // (the knob of the visor)
      for (const [a0, a1, y] of [[-0.55, -0.15, -0.3], [-1.3, -0.95, -0.3]]) add(grid(3, 6, (i, j) => { const a = x > 0 ? a0 + ((a1 - a0) * j) / 6 : Math.PI - a0 - ((a1 - a0) * j) / 6; return on(a, h.eyes + y + [0, 0, 0.13, 0.13][i], [0, 0.0016, 0.0016, 0][i]); }, false), 1, 0.35); // (the bright strips)
      add(strap(h, [0.02, -0.005, -0.03, -0.05].map((y, k) => touch(h, x, y, 0.03 - 0.006 * k)), 0.007), 0x17181b, 0.8);
    }
    { // (the lamp on the left, looking ahead)
      const p = on(0.52, h.eyes - 0.3, 0.013), r = 0.0125 * s, along0 = [-0.03, -0.03, -0.024, 0.026, 0.032, 0.032, 0.029], wide = [0.001, 0.8, 1, 1, 1.12, 0.95, 0.9];
      add(grid(6, 14, (i, j) => { const b = (j / 14) * Math.PI * 2; return [p[0] + Math.cos(b) * r * wide[i], p[1] + Math.sin(b) * r * wide[i], p[2] + along0[i] * s]; }), 0x17181b, 0.45);
      add(grid(1, 14, (i, j) => { const b = (j / 14) * Math.PI * 2, q = [0.9, 0.001][i]; return [p[0] + Math.cos(b) * r * q, p[1] + Math.sin(b) * r * q, p[2] + 0.0295 * s]; }), 1, 0.1);
    }
    // (the cloth over the nape, from ear to ear, falling out over the collar)
    add(grid(5, 26, (i, j) => { const u = (j / 26) * 2 - 1, a = -FRONT + u * 1.62, q = on(a, rim(a) - 0.02, -0.006), k = i / 5, f = 1 + 0.018 * Math.sin(j * 1.9) * k; return [q[0] * (1 + 0.05 * k) * f, q[1] - 0.078 * s * k * (1 - 0.35 * u ** 6), q[2] - 0.016 * s * k * Math.max(0, -Math.sin(a)) * f]; }, false), 0x17181b, 0.95);
    add(strap(h, underChin(h, 0.014, -0.05), 0.0085), 0x17181b, 0.8);
    return { parts, rim, most: 1.02 };
  }
  if (kind === 'sunglasses') {
    for (const x of [1, -1]) {
      add(grid(5, 10, (i, j) => { const r = i / 5, a = (j / 10) * Math.PI * 2, q = 1 / Math.max(Math.abs(Math.cos(a)) ** 1.2, Math.abs(Math.sin(a)) ** 1.2, 0.72) ** 0.7, X = Math.cos(a) * r * q * 0.024, Y = Math.sin(a) * r * q * 0.018; return [x * (h.eye[0] + 0.003 * s) + X * s, h.eye[1] - 0.002 * s + Y * s, h.eye[2] + (0.034 - 0.35 * Math.abs(X + x * 0.004) ** 1.1) * s]; }), 0, 0.08);
      add(grid(6, 4, (i, j) => { const t = i / 6, a = (j / 4) * Math.PI * 2 + 0.78; return [x * (h.eye[0] + 0.027 * s + (h.rx + 0.004 * s - h.eye[0] - 0.027 * s) * Math.min(1, t * 1.6)) + Math.cos(a) * 0.0018 * s, h.eye[1] + 0.006 * s + Math.sin(a) * 0.003 * s, h.eye[2] + (0.022 - 0.115 * t) * s]; }), 1, 0.4);
    }
    add(grid(1, 4, (i, j) => { const a = (j / 4) * Math.PI * 2; return [(i * 2 - 1) * 0.008 * s, h.eye[1] + 0.004 * s + Math.cos(a) * 0.002 * s, h.eye[2] + 0.031 * s + Math.sin(a) * 0.002 * s]; }), 1, 0.4);
    return { parts, rim: () => 9, most: 9 };
  }
  return null;
}
