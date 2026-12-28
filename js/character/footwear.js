// js/character/footwear.js
// Ski boots, snowboard boots, skates and cross-country boots, made round the ankle's joint. A boot is a pile of outlines
// from the sole up; straps, buckles and laces lie on it. Hard shells are carried by the foot and the shin each on their own,
// soft ones bend between them, a cross-country boot also at the toes.
// Each part: { pos, idx, slot: 0 | 1 (the shoes' two colours) | 2 (dark), bones, weights }.
import { B } from './skeleton.js';
const PI = Math.PI, ramp = (x, a, b) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const SHELL = [[0.002, -0.08, 0.196, 0.049, 0.6], [0.028, -0.085, 0.2, 0.053, 0.62], [0.052, -0.086, 0.19, 0.054, 0.68], [0.072, -0.085, 0.164, 0.053, 0.74], [0.092, -0.083, 0.128, 0.052, 0.8], [0.115, -0.081, 0.1, 0.051, 0.86], [0.15, -0.078, 0.082, 0.05, 0.9]];
const CUFF = [[0.098, -0.087, 0.09, 0.0575, 0.8], [0.13, -0.091, 0.098, 0.058, 0.82], [0.18, -0.098, 0.092, 0.06, 0.86], [0.24, -0.106, 0.082, 0.063, 0.88], [0.3, -0.111, 0.076, 0.066, 0.9], [0.325, -0.112, 0.074, 0.066, 0.92]];
const SOFT = [[0.006, -0.076, 0.194, 0.053, 0.74], [0.034, -0.081, 0.197, 0.057, 0.76], [0.06, -0.08, 0.184, 0.057, 0.8], [0.082, -0.077, 0.154, 0.055, 0.84], [0.106, -0.076, 0.116, 0.053, 0.88], [0.14, -0.078, 0.092, 0.053, 0.92], [0.19, -0.086, 0.084, 0.056, 0.94], [0.25, -0.097, 0.077, 0.061, 0.95], [0.295, -0.104, 0.073, 0.064, 0.96]];
const SKATE = [[0, -0.072, 0.186, 0.041, 0.72], [0.024, -0.077, 0.19, 0.046, 0.72], [0.047, -0.077, 0.181, 0.048, 0.76], [0.066, -0.074, 0.152, 0.047, 0.8], [0.088, -0.071, 0.112, 0.045, 0.86], [0.12, -0.071, 0.083, 0.045, 0.9], [0.165, -0.078, 0.074, 0.05, 0.92], [0.205, -0.084, 0.07, 0.054, 0.94]];
const LIGHT = [[-0.004, -0.068, 0.19, 0.038, 0.74], [0.018, -0.072, 0.192, 0.044, 0.74], [0.038, -0.072, 0.18, 0.045, 0.78], [0.056, -0.07, 0.15, 0.044, 0.82], [0.08, -0.068, 0.112, 0.042, 0.88], [0.11, -0.067, 0.082, 0.041, 0.92], [0.15, -0.071, 0.07, 0.044, 0.94], [0.19, -0.077, 0.064, 0.048, 0.95], [0.215, -0.08, 0.062, 0.05, 0.95]];
const sole = (rows, y, h, out) => { const [, a, b, w, e] = rows[0]; return [[y, a - out * 0.6, b + out * 0.4, w + out * 0.4, e], [y + h * 0.3, a - out, b + out, w + out, e], [y + h, a - out, b + out, w + out, e]]; };

/** The outline at the height y: [back, front, half the width, how round] */
function outline(rows, y) {
  const n = rows.length - 1; let k = 0; while (k < n - 1 && rows[k + 1][0] < y) k++;
  const t = Math.max(0, Math.min(1, (y - rows[k][0]) / (rows[k + 1][0] - rows[k][0]))), P = (i, c) => rows[Math.max(0, Math.min(n, i))][c];
  return [1, 2, 3, 4].map((c) => { const p0 = P(k - 1, c), p1 = P(k, c), p2 = P(k + 1, c), p3 = P(k + 2, c), m1 = (p2 - p0) / 2, m2 = (p3 - p1) / 2, u = t * t, q = u * t; return p1 * (2 * q - 3 * u + 1) + m1 * (q - 2 * u + t) + p2 * (3 * u - 2 * q) + m2 * (q - u); });
}
/** A point of a pile of outlines: a: round it (0 the outer side, π/2 the front), `off` it (m); [out from the ankle's joint, up, ahead] */
function at(rows, y, a, off = 0) {
  const [back, front, wide, e] = outline(rows, y), c = Math.cos(a), s = Math.sin(a), z = (front + back) / 2 + ((front - back) / 2 + off) * Math.sign(s) * Math.abs(s) ** e, long = front > 0.13 ? 1 : 0;
  return [(wide * (1 - 0.13 * ramp(z, 0.03, -0.06)) + off) * Math.sign(c) * Math.abs(c) ** e - 0.006 * ramp(z, 0.08, 0.19) * long, y, z]; // (slimmer at the heel, the big toe's side longer)
}
/** Where a slanted cut (y0 at z0, rising `slope` ahead) meets the outline at the angle a */
function slanted(rows, y0, z0, slope, a, off) {
  let lo = rows[0][0], hi = rows.at(-1)[0]; for (let k = 0; k < 14; k++) { const y = (lo + hi) / 2, p = at(rows, y, a, off); if (y > y0 + slope * (p[2] - z0)) hi = y; else lo = y; } return at(rows, (lo + hi) / 2, a, off);
}

const stand = (y) => (y < 0.2 ? 0.025 + y * 0.875 : y); // (the sole's lowest point on the ground)
const SHAFT = { skiBoots: CUFF, snowboardBoots: SOFT, skates: SKATE, nordicBoots: LIGHT };
/** A trouser leg's or a stocking's vertex (pos at o) kept outside the boot's shaft (over it) or inside; high: how high the boot is */
export function fitShaft(kind, joints, pos, o, inside, high) {
  const rows = SHAFT[kind], left = pos[o] > 0, b = left ? B.footL : B.footR, x = pos[o] - joints[b * 3], z = pos[o + 2] - joints[b * 3 + 2], y = pos[o + 1] - joints[b * 3 + 1] + 0.08; if (y > high + 0.09) return;
  const [back, front, wide, e] = outline(rows, Math.max(0.13, Math.min(rows.at(-1)[0], y))), c = (back + front) / 2, h = (front - back) / 2, r = (Math.abs(x / wide) ** (2 / e) + Math.abs((z - c) / h) ** (2 / e)) ** (e / 2) || 1e-6;
  const k = inside ? (r > 0.84 ? 0.84 / r : 1) : r < 1.22 ? (1.22 + 0.25 * Math.max(0, r - 1)) / r : 1, f = inside ? 1 - ramp(y, high - 0.005, high + 0.03) : 1 - ramp(y, high + 0.03, high + 0.09);
  pos[o] += x * (k - 1) * f; pos[o + 2] += (z - c) * (k - 1) * f;
}

/** Both feet's parts. covered: under trousers, the shaft drawn in and without what nobody sees; near: with laces, buckles and straps */
export function footwear(kind, joints, level = 0, covered = false, near = level === 0) {
  const parts = [], seg = [24, 14, 8, 6][level], fine = near;
  for (const L of 'LR') {
    const side = L === 'L' ? 1 : -1, foot = B[`foot${L}`], shin = B[`shin${L}`], toe = B[`toe${L}`], x0 = joints[foot * 3], y0 = joints[foot * 3 + 1] - 0.08, z0 = joints[foot * 3 + 2];
    const FOOT = () => 0, SHIN = () => 1, BEND = (y) => ramp(y, 0.085, 0.165);
    const add = (rows, cols, point, slot, carry, { closed = false, toes = false } = {}) => {
      const pos = [], idx = [], bones = [], weights = [], c = closed ? cols : cols + 1;
      for (let i = 0; i <= rows; i++) for (let j = 0; j < c; j++) {
        const p = point(i, j), tight = covered ? 0.2 * ramp(p[1], 0.1, 0.14) : 0; p[0] *= 1 - tight; p[2] += (-0.005 - p[2]) * tight; const up = Math.round(255 * carry(p[1])), tip = toes ? Math.round(255 * ramp(p[2], 0.095, 0.15) * (1 - up / 255)) : 0;
        pos.push(x0 + side * p[0], y0 + stand(p[1]), z0 + p[2]); bones.push(foot, shin, toe, 0); weights.push(255 - up - tip, up, tip, 0);
      }
      for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = i * c + j, b = i * c + ((j + 1) % c), d = a + c, e = b + c; if (side > 0) idx.push(a, d, b, b, d, e); else idx.push(a, b, d, b, e, d); }
      if (covered && rows < 12 && !closed && Math.min(...pos.filter((_, k) => k % 3 === 1)) > y0 + 0.115) return;
      parts.push({ pos, idx, slot, bones, weights });
    };
    /** The pile itself, open or lidded at the top; tilt: the edge higher at the back by so much */
    const pile = (rows, slot, carry, { n = rows.length - 1, lip = 0.012, tilt = 0, toes, floor = false } = {}) => {
      const lo = rows[0][0], hi = rows.at(-1)[0], N = [rows.length > 4 ? Math.ceil(n * 1.5) : n, n, Math.max(2, Math.ceil(n * 0.6)), 2][level], extra = 2 + (floor ? 1 : 0);
      add(N + extra, seg, (i, j) => {
        const a = (j / seg) * PI * 2, k = i - (floor ? 1 : 0); if (k < 0) { const p = at(rows, lo, a, 0); return [p[0] * 0.02, p[1], p[2] * 0.02 + 0.05]; }
        const t = Math.min(1, k / N), p = at(rows, lo + (hi - lo) * t, a, k > N ? (k - N === 1 ? -lip * 0.5 : -lip) : 0); p[1] += tilt * Math.max(0, -Math.sin(a)) ** 1.5 * ramp(t, 0.6, 1) - (k > N + 1 ? Math.min(0.03, (hi - lo) * 0.5) : 0); return p;
      }, slot, carry, { closed: true, toes });
    };
    /** A strap over it, from angle a to b, `wide` (m), along a slanted cut */
    const over = (rows, [y1, z1, slope], from, to, wide, off, slot, carry, toes) => { const n = (wide < 0.008 ? [8, 3] : [12, 6])[level]; add(3, n, (i, j) => { const a = from + ((to - from) * j) / n, w = (i === 0 || i === 3 ? 0.5 : 0.42) * wide * (i < 2 ? -1 : 1), l = Math.hypot(1, slope), p = slanted(rows, y1 + (w * 1) * (slope > 0.4 ? slope / l + 0.25 : 1), z1 - (slope > 0.4 ? w / l : 0), slope, a, i === 0 || i === 3 ? 0.0004 : off); return p; }, slot, carry, { toes }); };
    /** A buckle's lever on the outer side */
    const lever = (rows, cut, a, long, slot, carry) => add(3, 4, (i, j) => { const q = a + (j / 4 - 0.5) * long, e = i === 0 || i === 3 ? 0.0005 : 0.0085 - 0.002 * (j / 4), h = (i < 2 ? -1 : 1) * 0.0055, p = slanted(rows, cut[0] + h, cut[1], cut[2], q, e); return p; }, slot, carry);
    const strip = (rows, y1, y2, half, off, slot, carry, { rise = 0, toes } = {}) => { const n = [10, 5][level]; add(n, 4, (i, j) => { const y = y1 + ((y2 - y1) * i) / n, u = j / 2 - 1, p = at(rows, Math.min(y, rows.at(-1)[0]), PI / 2, off * (1 - u ** 4)); const w = typeof half === 'function' ? half(i / n) : half, q = at(rows, Math.min(y, rows.at(-1)[0]), PI / 2 - Math.asin(Math.max(-1, Math.min(1, Math.sign(u) * (Math.abs(u * w) / outline(rows, Math.min(y, rows.at(-1)[0]))[2]) ** (1 / outline(rows, Math.min(y, rows.at(-1)[0]))[3])))), off * (Math.abs(u) === 1 ? 0.1 : 1)); return [u * w - (p[2] > 0.13 ? 0.004 : 0), q[1] + Math.max(0, y - rows.at(-1)[0]) + (rise ? rise * (i / n) ** 4 * (1 - 0.3 * u * u) : 0), q[2]]; }, slot, carry, { toes }); };
    const disc = (rows, y, a, r, slot, carry, more = 0) => { const c = at(rows, y, a, 0), n = at(rows, y, a, 0.01).map((x, k) => (x - c[k]) * 100), l = Math.hypot(...n), N = n.map((x) => x / l), U = [-N[2], 0, N[0]], u = Math.hypot(...U) || 1; add(2, 10, (i, j) => { const b = -(j / 10) * PI * 2, q = [r, r * 0.86, 0.0001][i], h = [-0.002, 0.008, 0.009][i] + more; return [c[0] + (U[0] / u) * Math.cos(b) * q + N[0] * h, c[1] + Math.sin(b) * q, c[2] + (U[2] / u) * Math.cos(b) * q + N[2] * h]; }, slot, carry, { closed: true }); };

    if (kind === 'skiBoots') {
      const F = SHELL, C = CUFF;
      pile(sole(F, -0.024, 0.026, 0.0015), 2, FOOT, { floor: true, lip: 0.004 }); pile(F, 0, FOOT); pile(C, 0, SHIN, { lip: 0.008 });
      if (fine) for (const [a, b] of [[0.148, 0.213], [-0.095, -0.025]]) pile([[-0.0245, a, b, 0.036, 0.42], [0.003, a, b - (b > 0 ? 0.002 : 0), 0.036, 0.42]], 2, FOOT, { lip: 0.002 }); // (the blocks the binding holds)
      if (fine) {
        pile([[0.3, -0.103, 0.066, 0.058, 0.92], [0.335, -0.106, 0.068, 0.059, 0.92], [0.358, -0.108, 0.072, 0.06, 0.92]], 2, SHIN, { tilt: 0.006 }); // (the liner)
        strip(F, 0.06, 0.112, 0.024, 0.004, 1, FOOT);
        for (const [cut, a, rows, carry] of [[[0.06, 0.168, 1.1], 0.62, F, FOOT], [[0.086, 0.13, 1], 0.55, F, FOOT], [[0.165, 0.09, 0.12], 0.62, C, SHIN], [[0.232, 0.085, 0.1], 0.62, C, SHIN]]) { over(rows, cut, 0.2, 2.35, 0.013, 0.0035, 2, carry); lever(rows, cut, a, 0.75, 1, carry); }
        over(C, [0.298, 0.07, 0], -0.6, PI + 0.6, 0.036, 0.004, 2, SHIN); // (the strap at the top)
        for (const s of [0, PI]) disc(C, 0.115, s, 0.013, 1, SHIN); // (the cuff's hinges)
      }
    } else if (kind === 'snowboardBoots') {
      const F = SOFT;
      pile(sole(F, -0.026, 0.016, 0.001), 2, FOOT, { floor: true, lip: 0.004 }); pile(sole(F, -0.011, 0.028, 0.004), 1, FOOT, { lip: 0.007 }); pile(F, 0, BEND, { lip: 0.014, tilt: 0.018 });
      if (fine) {
        strip(F, 0.075, 0.285, (t) => 0.022 + 0.012 * t, 0.007, 0, BEND, { rise: 0.03 });
        pile([[0.27, -0.094, 0.066, 0.055, 0.95], [0.3, -0.097, 0.067, 0.057, 0.95], [0.314, -0.098, 0.067, 0.057, 0.95]], 2, SHIN, { tilt: 0.014, lip: 0.014 }); // (the padded liner) // (the tongue)
        over(F, [0.036, 0.19, 0], -0.25, PI + 0.25, 0.03, 0.0022, 2, FOOT); // (the toe's cap)
        for (const y of [0.094, 0.118, 0.142, 0.172, 0.202, 0.232, 0.262]) over(F, [y, at(F, y, PI / 2)[2], y < 0.13 ? 0.9 : 0.1], 0.72, PI - 0.72, 0.0035, 0.0105, 1, BEND); // (the laces' steel rope)
        over(F, [0.155, 0.09, 0.55], -0.2, PI + 0.2, 0.026, 0.0035, 2, BEND);
        for (const [y, a] of [[0.235, 0.5], [0.105, 0.45]]) { disc(F, y, a, 0.0185, 2, BEND); disc(F, y, a, 0.011, 1, BEND, 0.0045); }
      }
    } else if (kind === 'skates') {
      const F = SKATE;
      pile(sole(F, -0.012, 0.014, 0.001), 2, FOOT, { floor: true, lip: 0.004 }); pile(F, 0, BEND, { lip: 0.01, tilt: 0.035 });
      if (fine) {
        pile([[0.001, 0.1, 0.189, 0.044, 0.72], [0.024, 0.104, 0.193, 0.049, 0.72], [0.045, 0.108, 0.184, 0.05, 0.76], [0.055, 0.116, 0.17, 0.044, 0.8]], 2, FOOT, { lip: 0.02 }); // (the hard toe)
        strip(F, 0.07, 0.205, (t) => 0.019 + 0.014 * t, 0.0075, 1, BEND, { rise: 0.045 }); // (the felt tongue)
        for (const y of [0.074, 0.086, 0.1, 0.116, 0.134, 0.153, 0.172, 0.19]) over(F, [y, at(F, y, PI / 2)[2], y < 0.12 ? 0.9 : 0.1], 0.7, PI - 0.7, 0.005, 0.0105, 1, BEND);
        for (const s of [0.06, PI - 0.06]) disc(F, 0.1, s, 0.011, 1, FOOT);
      }
    } else { // cross-country
      const F = LIGHT, up = (y) => ramp(y, 0.08, 0.14); // (one soft upper to above the ankle, a hard cuff and its strap over it, a coloured sole)
      pile(sole(F, -0.018, 0.02, 0.0015), 1, FOOT, { floor: true, lip: 0.004, toes: true }); pile(F, 0, up, { toes: true, lip: 0.007, tilt: 0.012 });
      if (fine) {
        pile([[0.03, -0.0745, 0.03, 0.0465, 0.8], [0.05, -0.0735, 0.018, 0.0455, 0.82], [0.066, -0.0715, 0, 0.0445, 0.86]], 1, FOOT, { lip: 0.004 }); // (the heel's cup)
        over(F, [0.135, 0.075, 0.12], -PI / 2, PI * 1.5, 0.036, 0.0035, 1, up); over(F, [0.142, 0.075, 0.1], -0.7, PI + 0.7, 0.02, 0.0085, 2, up);
        strip(F, 0.05, 0.112, (t) => 0.021 - 0.003 * t, 0.0025, 2, FOOT, { toes: true }); over(F, [0.052, 0.155, 1], 0.15, PI - 0.15, 0.007, 0.004, 1, FOOT, true); // (the cover over the laces)
        add(3, 1, (i, j) => [(j * 2 - 1) * 0.021, -0.02 + (i === 1 || i === 2 ? -0.005 : 0), 0.176 + (i - 1.5) * 0.003], 2, FOOT, { toes: true }); // (the bar the binding holds)
      }
    }
  }
  return parts;
}

/** How high the ankle's joint stands over the base of what is under the boot (m), the sole on its binding: a carving ski, a snowboard; the
 *  cross-country boot hangs by the bar at its toes: where that is from the ankle [up, ahead] */
export const STANDS = { ski: 0.13, board: 0.112, nordicBar: [-0.0725, 0.176] };
/**
 * What holds a snowboard boot besides the base plate, made round the boot itself: the heel's loop with the highback, a strap over the
 * instep and one over the toes. → [{ pos, idx }], the ankle's joint at (0, 0, 0), + ahead along z; the left foot's or, side -1, the right's
 */
export function softBinding(side = 1, detail = 2) {
  const F = SOFT, place = ([x, y, z]) => [side * x, stand(y) - 0.08, z], out = [];
  /** A sheet with its two faces and its rim: f(i, j, off) for i 0 … m, j 0 … n */
  const sheet = (m, n, f, near, far) => {
    const pos = [], idx = [], N = (m + 1) * (n + 1), id = (i, j, k) => k * N + i * (n + 1) + j, quad = (a, b, c, d) => { if (side > 0) idx.push(a, b, c, a, c, d); else idx.push(a, c, b, a, d, c); };
    for (const off of [far, near]) for (let i = 0; i <= m; i++) for (let j = 0; j <= n; j++) pos.push(...place(f(i / m, j / n, off)));
    for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { quad(id(i, j, 0), id(i + 1, j, 0), id(i + 1, j + 1, 0), id(i, j + 1, 0)); quad(id(i, j, 1), id(i, j + 1, 1), id(i + 1, j + 1, 1), id(i + 1, j, 1)); }
    for (let j = 0; j < n; j++) { quad(id(0, j, 0), id(0, j + 1, 0), id(0, j + 1, 1), id(0, j, 1)); quad(id(m, j, 0), id(m, j, 1), id(m, j + 1, 1), id(m, j + 1, 0)); }
    for (let i = 0; i < m; i++) { quad(id(i, 0, 0), id(i, 0, 1), id(i + 1, 0, 1), id(i + 1, 0, 0)); quad(id(i, n, 0), id(i + 1, n, 0), id(i + 1, n, 1), id(i, n, 1)); }
    out.push({ pos, idx });
  };
  const m = [1, 1, 5][detail], n = [3, 3, 12][detail], back = -PI / 2;
  // (it leans on the calf, a trouser leg over the boot between them)
  sheet(m, n, (t, u, off) => { const v = u * 2 - 1, y = 0.055 + (0.215 - 0.05 * v ** 4) * t, p = at(F, y, back + v * (1.12 - 0.3 * t), off + 0.012 * t); p[2] += 0.034 * t; return p; }, 0.009, 0.015);
  sheet(1, n, (t, u, off) => { const v = u * 2 - 1; return at(F, -0.024 + (0.03 + 0.052 * (1 - v * v)) * t, back + v * 1.5, off); }, 0.009, 0.0155);
  for (const [cut, wide, from, less] of [[[0.098, 0.112, 0.85], 0.05, -0.35, 0], [[0.03, 0.172, 0.95], 0.03, -0.1, 0.0045]]) sheet(1, n, (t, u, off) => slanted(F, cut[0] + (t - 0.5) * wide * 0.75, cut[1] - (t - 0.5) * wide * 0.65, cut[2], from + (PI - 2 * from) * u, off - less), 0.0075, 0.0135);
  return out;
}
