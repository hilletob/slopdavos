import { SKI_PISTES } from './ski-pistes-data.js';
import { LIFT_EXITS } from './lift-exits-data.js';

// js/lift-exits.js
// From the lift onto the run: the ways skiers take from where a chair or a T-bar lets go of them to the pistes that begin
// there (js/ski-pistes-data.js). tools/build-lift-exits.mjs looks for them round what stands there (exitWays) and keeps their
// few knots (js/lift-exits-data.js); js/lift-lines.js says who gets off, js/winter-sports.js has its skiers ride them, and a T-bar
// sets the player down on one (js/lift-rides.js). No three.js in here (tests/lift-exits.test.mjs).
//
// A way: { pts [x, z, …] a point every STEP m, len, wide (m either side of it that are free, for the group waiting there), run (its
// index in SKI_PISTES.runs), s (m down it, where the way joins) }, starting straight on from the lift, out of the next chair's way.

const STEP = 1, REACH = 85; // m; how far off a run may begin
const MARGIN = 1.1; // m the ways keep from what stands about
const TIGHT = 3; // m: the tightest turn at that pace
const rev = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;

/** The runs that begin (or pass) near (x, z): { run, s, d, pts, cum, length }, the nearest first */
export function runsNear(x, z, reach = REACH, runs = SKI_PISTES.runs) {
  const out = [];
  runs.forEach((r, run) => {
    const cum = [0];
    let d = Infinity, s = 0;
    for (let i = 2; i < r.pts.length; i += 2) {
      const ax = r.pts[i - 2], az = r.pts[i - 1], dx = r.pts[i] - ax, dz = r.pts[i + 1] - az, l = Math.hypot(dx, dz) || 1e-6;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (l * l))), e = Math.hypot(ax + dx * t - x, az + dz * t - z);
      if (e < d - 1e-6) { d = e; s = cum.at(-1) + t * l; }
      cum.push(cum.at(-1) + l);
    }
    const length = cum.at(-1);
    if (d < reach && length - s > 90) out.push({ run, s, d, pts: r.pts, cum, length });
  });
  return out.sort((a, b) => a.d - b.d);
}
function on(r, s) {
  let i = 1;
  while (i < r.cum.length - 1 && r.cum[i] < s) i++;
  const l = r.cum[i] - r.cum[i - 1] || 1, t = (s - r.cum[i - 1]) / l, dx = (r.pts[i * 2] - r.pts[i * 2 - 2]) / l, dz = (r.pts[i * 2 + 1] - r.pts[i * 2 - 1]) / l;
  return { x: r.pts[i * 2 - 2] + dx * t * l, z: r.pts[i * 2 - 1] + dz * t * l, dx, dz };
}

/** Points every STEP m along Hermite curves through `knots` { x, z, dx, dz } (unit directions) */
function curve(knots) {
  const raw = [];
  for (let i = 1; i < knots.length; i++) {
    const a = knots[i - 1], b = knots[i], L = Math.hypot(b.x - a.x, b.z - a.z), back = 1 - (a.dx * b.dx + a.dz * b.dz), m = L * (1 + 0.25 * back), n = Math.max(4, Math.ceil(L * 2));
    for (let k = i === 1 ? 0 : 1; k <= n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t, h0 = 2 * t3 - 3 * t2 + 1, h1 = t3 - 2 * t2 + t, h2 = 3 * t2 - 2 * t3, h3 = t3 - t2;
      raw.push(h0 * a.x + h1 * m * a.dx + h2 * b.x + h3 * m * b.dx, h0 * a.z + h1 * m * a.dz + h2 * b.z + h3 * m * b.dz);
    }
  }
  const pts = [raw[0], raw[1]];
  let since = 0;
  for (let i = 2; i < raw.length; i += 2) {
    let x = raw[i - 2], z = raw[i - 1], l = Math.hypot(raw[i] - x, raw[i + 1] - z);
    while (since + l >= STEP) { const t = (STEP - since) / l; x += (raw[i] - x) * t; z += (raw[i + 1] - z) * t; pts.push(x, z); l = Math.hypot(raw[i] - x, raw[i + 1] - z); since = 0; }
    since += l;
  }
  return pts;
}
/** The price of a way: its length, its turns, what is climbed on it; Infinity where something stands or it turns too tightly */
function price(pts, free, height) {
  let cost = pts.length / 2, up = 0;
  for (let i = 0; i < pts.length; i += 2) {
    if (!free(pts[i], pts[i + 1], MARGIN)) return Infinity;
    if (i < 2) continue;
    up += Math.max(0, height(pts[i], pts[i + 1]) - height(pts[i - 2], pts[i - 1]));
    if (i < 4) continue;
    const turn = Math.abs(rev(Math.atan2(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]) - Math.atan2(pts[i - 2] - pts[i - 4], pts[i - 1] - pts[i - 3])));
    if (turn > STEP / TIGHT) return Infinity;
    cost += turn * 4;
  }
  return cost + up * 12;
}

/**
 * The ways from (x, z), where one is let go of in the direction (dx, dz): straight on for `on` m, then round what stands
 * there to the runs, two or three of them, the easiest first. `free(x, z, margin)`: nothing stands there; `height(x, z)`.
 */
export function exitWays({ x, z, dx, dz, on: ahead = 5 }, { free, height, runs = SKI_PISTES.runs }) {
  const start = { x, z, dx, dz }, off = { x: x + dx * ahead, z: z + dz * ahead, dx, dz }, found = [];
  for (const r of runsNear(off.x, off.z, REACH, runs).slice(0, 6)) {
    let best = null;
    for (const on1 of [8, 16, 28, 44]) {
      const s = Math.min(r.length - 60, r.s + on1), J = on(r, s), l = Math.hypot(J.x - off.x, J.z - off.z);
      if (l < 6) continue;
      const tries = [[start, off, J]];
      for (const d of [9, 15, 23]) for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2, W = { x: off.x + Math.sin(a) * d, z: off.z + Math.cos(a) * d };
        if (Math.hypot(J.x - W.x, J.z - W.z) < 6 || !free(W.x, W.z, MARGIN)) continue;
        const ux = J.x - off.x, uz = J.z - off.z, v = Math.hypot(ux, uz) || 1; // (at the point between: the way it goes on the whole)
        tries.push([start, off, { ...W, dx: ux / v, dz: uz / v }, J]);
      }
      for (const knots of tries) {
        const pts = curve(knots), cost = price(pts, free, height) + on1 * 0.3;
        if (cost < (best?.cost ?? Infinity)) best = { pts, knots, cost, run: r.run, s };
      }
    }
    if (best) found.push(best);
  }
  found.sort((a, b) => a.cost - b.cost);
  return found.filter((w) => w.cost < found[0].cost * 1.8 + 15).slice(0, 3).map((w) => {
    const n = w.pts.length / 2;
    let wide = 3;
    for (let i = 8; i < n - 1; i++) {
      const tx = w.pts[i * 2 + 2] - w.pts[i * 2 - 2], tz = w.pts[i * 2 + 3] - w.pts[i * 2 - 1], l = Math.hypot(tx, tz) || 1;
      while (wide > 0 && ![-1, 1].every((e) => free(w.pts[i * 2] - (tz / l) * wide * e, w.pts[i * 2 + 1] + (tx / l) * wide * e, 0.6))) wide -= 0.5;
    }
    return { knots: w.knots, pts: w.pts, wide: Math.max(0, wide), run: w.run, s: w.s };
  });
}

/** Which of the runs with its id (some of OpenStreetMap's ways come in pieces) run `i` is */
export const partOf = (i) => SKI_PISTES.runs.slice(0, i).filter((r) => r.id === SKI_PISTES.runs[i].id).length;
const laid = new Map();
/** Lift `id`'s ways ([] : no run begins near its top) */
export function waysOf(id) {
  if (!laid.has(id)) laid.set(id, (LIFT_EXITS[id] || []).map(({ knots, run: [of, part], s, wide }) => {
    const run = SKI_PISTES.runs.findIndex((r, i) => r.id === of && partOf(i) === part);
    const pts = curve(Array.from({ length: knots.length / 4 }, (_, i) => ({ x: knots[i * 4], z: knots[i * 4 + 1], dx: knots[i * 4 + 2], dz: knots[i * 4 + 3] })));
    return { pts, len: (pts.length / 2 - 1) * STEP, wide, run, s };
  }).filter((w) => w.run >= 0));
  return laid.get(id);
}

/** Where a way is after `d` m, `u` m to its right: { x, z, tx, tz, bend (1/m, + to the right) } */
export function onWay(w, d, u, out) {
  const n = w.pts.length / 2, q = Math.max(0, Math.min(w.len, d)) / STEP, i = Math.min(n - 2, Math.floor(q)), t = q - i, dir = (k) => { k = Math.max(0, Math.min(n - 2, k)); return Math.atan2(w.pts[k * 2 + 2] - w.pts[k * 2], w.pts[k * 2 + 3] - w.pts[k * 2 + 1]); };
  // (the direction from piece to piece without a kink)
  const a = dir(i), b = t < 0.5 ? dir(i - 1) : dir(i + 1), k = Math.abs(t - 0.5), yaw = a + rev(b - a) * k;
  out.tx = Math.sin(yaw); out.tz = Math.cos(yaw);
  out.bend = -rev(dir(i + 1) - dir(i - 1)) / (2 * STEP);
  out.x = w.pts[i * 2] + (w.pts[i * 2 + 2] - w.pts[i * 2]) * t - out.tz * u;
  out.z = w.pts[i * 2 + 1] + (w.pts[i * 2 + 3] - w.pts[i * 2 + 1]) * t + out.tx * u;
  return out;
}

// The riders' clothes by their number, as js/lift-parts.js liftMaterial paints them (KIND.CLOTH) on js/lift-chairs.js riderKit
// and js/lift-tows.js towedKit: whoever gets up from the chair rides on in the same jacket
const fract = (v) => v - Math.floor(v);
function cloth(n, red) {
  const h = fract(n * 0.618 + red * 2.7), v = fract(n * 0.377 + Math.sqrt(red) * 3.1);
  if (v < 0.45) return 0x31343a;
  const hue = [0, 0.33, 0.67].map((o) => (Math.cos((h + o) * 6.283) * 0.5 + 0.5) ** 1.6), grey = (hue[0] + hue[1] + hue[2]) * 0.33;
  return hue.reduce((c, q) => c * 256 + Math.round(255 * ((q + (grey - q) * 0.38) * 0.42 + 0.02) ** (1 / 2.2)), 0);
}
export const riderClothes = (n) => ({ jacket: cloth(n, 1), pants: cloth(n, 0.45), accent: cloth(n, 0.12) });
