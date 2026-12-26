import { pointAt, lineLength, SNOW_GRAVITY } from './missions-data-snow.js';

// js/flow-line.js
// A line built for riding fast, and the riding on it: the bike's flow trail (js/missions-data-bike.js) and the horn sledges' run at the
// Rinerhorn (js/missions-data-rinerhorn.js). Three.js-free; js/flow-line-view.js draws it, the missions' tests ride it with bots.
//
// The line (createLine, trailSurface): a mapped way with its corners rounded; every bend a banked wall on its outside; on the
// straights rollers and tabletops (a lip, a level top, a landing). Its surface is one grid of heights along (s, m from the start) and
// across (d, m off the middle, + left): what is drawn is what is ridden.
//
// The riding (stepRide): on the line, not over the country: the rider has a speed along it and a place across it.
//   - Gravity along the real slope, the ground's drag and the air's, the legs (they are of use up to a certain speed).
//   - A bend throws the rider outwards, up its wall; the steeper the wall there, the more it holds. Too fast, and it goes over the
//     rim: beside the line, much too fast: a fall.
//   - Pressing down (Space): down the back of a roller that is speed (a pump); let go of on a lip it is a higher jump; held in the air
//     it is a style (let go of before the landing).
//   - Flow: pumps, clean landings, styles and bends ridden without the brakes fill it, a hard landing or the edge empty it. It makes
//     everything run easier and the legs last longer.
//   - A sensible line is kept by itself, with a little braking before a bend that would not hold.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrapPi = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// --- The trail in plan -------------------------------------------------------------------------------------------------
const rowsOf = (n, f) => { const a = new Float64Array(n); for (let i = 0; i < n; i++) a[i] = f(i); return a; };
function blur(a, r) {
  const n = a.length, out = new Float64Array(n);
  for (let i = 0; i < n; i++) { let sum = 0, w = 0; for (let j = Math.max(0, i - r); j <= Math.min(n - 1, i + r); j++) { const k = r + 1 - Math.abs(i - j); sum += a[j] * k; w += k; } out[i] = sum / w; }
  return out;
}
/** The line with its corners rounded until nothing turns tighter than `radius`: only where it does, points move towards the chord between their neighbours */
function roundLine(pts, { step, reach, passes, radius }) {
  let p = pts;
  const even = (q) => { const L = lineLength(q), n = Math.round(L / step), out = []; for (let i = 0; i <= n; i++) { const a = pointAt(q, (L * i) / n); out.push(a.x, a.z); } return out; };
  const pull = (q, r, share) => {
    const n = q.length / 2, out = q.slice();
    for (let i = 1; i < n - 1; i++) {
      const w = Math.min(r, i, n - 1 - i), k = share(q, i, w); // (the ends stay where they are)
      if (k > 0) for (const o of [0, 1]) out[i * 2 + o] += k * ((q[(i - w) * 2 + o] + q[(i + w) * 2 + o]) / 2 - q[i * 2 + o]);
    }
    return out;
  };
  p = even(p);
  for (let k = 0; k < 3; k++) for (let r = 1; r <= reach; r++) p = pull(p, r, () => 0.5);
  for (let k = 0; k < passes; k++) {
    let worst = 0;
    p = pull(even(p), reach, (q, i, w) => {
      const ax = q[i * 2] - q[(i - w) * 2], az = q[i * 2 + 1] - q[(i - w) * 2 + 1], bx = q[(i + w) * 2] - q[i * 2], bz = q[(i + w) * 2 + 1] - q[i * 2 + 1];
      const turn = Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz)) / (w * step), over = turn * radius;
      worst = Math.max(worst, over);
      return over > 0.9 ? Math.min(0.5, (over - 0.9) * 1.2) : 0;
    });
    if (worst < 1) break;
  }
  return even(p);
}

/** What stands on the straights: [{ kind: 'roller' | 'table', s0, s1, … }] in order */
function layFeatures(bank, T, roller, tables) {
  const step = T.step, [RUN_IN, SETTLE] = T.room ?? [9, 7], flat = T.flat ?? 0.06; // (m before a jump, m after it)
  const out = [], n = bank.length;
  let laid = 0;
  for (let i = 0; i < n; i++) {
    if (Math.abs(bank[i]) > flat) continue;
    let j = i;
    while (j + 1 < n && Math.abs(bank[j + 1]) <= flat) j++;
    let s = i * step + 1.5;
    const end = Math.min(j * step - 1.5, (n - 1) * step - 14); // (a level run-out at the finish)
    if (i * step < 20) s = Math.max(s, 16);
    for (let turn = 0; ; turn++) {
      const room = end - s, size = room > 90 ? 2 : room > 45 ? 1 : 0, J = tables[Math.min(size, laid)], long = J.lip + J.top + J.down;
      if (turn % 2 === 0 && room >= RUN_IN + long + SETTLE) {
        const s0 = s + RUN_IN;
        out.push({ kind: 'table', s0, s1: s0 + long, T: J });
        laid++;
        s = s0 + long + SETTLE;
      } else {
        const waves = Math.min(4, Math.floor(room / roller.long));
        if (waves < 1) break;
        for (let k = 0; k < waves; k++) out.push({ kind: 'roller', s0: s + k * roller.long, s1: s + (k + 1) * roller.long, high: roller.high });
        s += waves * roller.long + 2;
      }
    }
    i = j;
  }
  return out;
}
/** m a feature stands over the trail at `s` */
export function featureHeight(f, s) {
  const u = s - f.s0;
  if (u <= 0 || s >= f.s1) return 0;
  if (f.kind === 'roller') return (f.high / 2) * (1 - Math.cos((u / (f.s1 - f.s0)) * Math.PI * 2));
  const { lip, top, down, high } = f.T;
  if (u < lip) return high * (u / lip) ** 1.8;
  if (u < lip + top) return high;
  return high * (1 - smooth(0, 1, (u - lip - top) / down));
}

/** A line from above, built: { pts, length, n, k (curvature, + to the left), bank (-1..1, its sign the bend's), left, right (m of trail to either side), features };
 *  `T` its shape, `roller`, `tables` what stands on its straights, `ride` its rider's numbers (RIDE) */
export function createLine(way, { shape: T, roller, tables, ride = RIDE }) {
  const pts = roundLine(way, T.round), length = lineLength(pts), step = T.step, n = Math.floor(length / step) + 1;
  const P = Array.from({ length: n }, (_, i) => pointAt(pts, i * step)), far = Math.round(2 / step);
  const heading = rowsOf(n, (i) => { const a = P[Math.max(0, i - far)], b = P[Math.min(n - 1, i + far)]; return Math.atan2(b.x - a.x, b.z - a.z); });
  const k = blur(rowsOf(n, (i) => { const a = Math.max(0, i - 2), b = Math.min(n - 1, i + 2); return wrapPi(heading[b] - heading[a]) / ((b - a) * step); }), 3);
  // (the wall stands over the whole bend, and is let out before and behind it)
  const raw = rowsOf(n, (i) => Math.sign(k[i]) * smooth(...T.bend, Math.abs(k[i]))), [lead, soft] = T.lead ?? [2, 3], wide = Math.round(lead / step); // (m)
  const held = rowsOf(n, (i) => { let m = 0; for (let j = Math.max(0, i - wide); j <= Math.min(n - 1, i + wide); j++) if (Math.abs(raw[j]) > Math.abs(m)) m = raw[j]; return m; });
  const bank = blur(held, Math.round(soft / step));
  const left = rowsOf(n, (i) => T.half + T.wall * Math.max(0, -bank[i])), right = rowsOf(n, (i) => T.half + T.wall * Math.max(0, bank[i]));
  const bends = [];
  for (let i = 0; i < n; i++) {
    if (Math.abs(bank[i]) < 0.35) continue;
    const side = Math.sign(bank[i]); let j = i, tight = 0;
    while (j < n && bank[j] * side >= 0.35) { tight = Math.max(tight, Math.abs(k[j])); j++; }
    bends.push({ s0: i * step, s1: (j - 1) * step, side, radius: 1 / tight });
    i = j;
  }
  return { T, ride, roller, pts, length, n, step, x: rowsOf(n, (i) => P[i].x), z: rowsOf(n, (i) => P[i].z), heading, k, bank, left, right, bends, features: layFeatures(bank, T, roller, tables) };
}
/** A row's value at `s`, between two rows */
export function along(c, a, s) { const u = clamp(s / c.step, 0, c.n - 1.001), i = Math.floor(u), t = u - i; return a[i] + (a[i + 1] - a[i]) * t; }
export function headingOf(c, s) { const u = clamp(s / c.step, 0, c.n - 1.001), i = Math.floor(u); return c.heading[i] + wrapPi(c.heading[i + 1] - c.heading[i]) * (u - i); }
/** The place (s, d) in the world: { x, z, h } */
export function placeOn(c, s, d, out = {}) {
  const h = headingOf(c, s);
  out.x = along(c, c.x, s) + Math.cos(h) * d; out.z = along(c, c.z, s) - Math.sin(h) * d; out.h = h;
  return out;
}

/** Whether (x, z) lies within `reach` m of the line's middle; `not`: leaving out the 12 m either side of that s */
export function nearLine(c, x, z, reach, not = NaN) {
  const SIZE = 8, key = (a, b) => a * 65536 + b + 32768;
  if (!c.cells) {
    c.cells = new Map();
    for (let i = 0; i < c.n; i += 2) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const k = key(Math.floor(c.x[i] / SIZE) + a, Math.floor(c.z[i] / SIZE) + b);
      if (c.cells.has(k)) c.cells.get(k).push(i); else c.cells.set(k, [i]);
    }
  }
  const near = c.cells.get(key(Math.floor(x / SIZE), Math.floor(z / SIZE)));
  return !!near && near.some((i) => !(Math.abs(i * c.step - not) < 12) && (c.x[i] - x) ** 2 + (c.z[i] - z) ** 2 < reach * reach);
}

/** Where on the line the place (x, z) is, within some 8 m of it: { s, d }, or null; the nearer leg of two */
export function locate(c, x, z) {
  if (!c.cells) nearLine(c, x, z, 1);
  const near = c.cells.get(Math.floor(x / 8) * 65536 + Math.floor(z / 8) + 32768);
  if (!near) return null;
  let best = -1, least = Infinity;
  for (const i of near) { const q = (c.x[i] - x) ** 2 + (c.z[i] - z) ** 2; if (q < least) { least = q; best = i; } }
  // (between two rows: along the line's way there)
  const h = c.heading[best], dx = x - c.x[best], dz = z - c.z[best], f = clamp(dx * Math.sin(h) + dz * Math.cos(h), -c.step * 2, c.step * 2), s = clamp(best * c.step + f, 0, c.length);
  const at = headingOf(c, s), d = (x - along(c, c.x, s)) * Math.cos(at) - (z - along(c, c.z, s)) * Math.sin(at);
  return Math.abs(d) > 8 || Math.hypot(dx, dz) > 9 ? null : { s, d };
}
/** The height of the surface `S` at a place of the world, let down beside it to `ground(x, z)`; NaN farther off, and before and behind the line */
export function surfaceHeightAt(S, x, z, ground) {
  const { c } = S, q = locate(c, x, z);
  if (!q || q.s <= 0 || q.s >= c.length) return NaN;
  const edge = q.d < 0 ? along(c, c.right, q.s) : along(c, c.left, q.s), over = Math.abs(q.d) - edge;
  if (over <= 0) return S.at(q.s, q.d);
  const low = ground(x, z), high = S.at(q.s, Math.sign(q.d) * edge), foot = 0.3 + clamp((high - low) * 1.3, 0.5, 2.6);
  return over < foot && high > low ? high + (low - high) * (over / foot) : NaN;
}

// --- Its surface -------------------------------------------------------------------------------------------------------------
/** Arches along the line: every ~`every` m, each on level, straight trail nearby, the last at the finish: [{ i, x, z, tx, tz, s }] */
export function archesOn(c, every, first = 60) {
  const at = [], count = Math.round((c.length - first) / every);
  const level = (s) => Math.abs(along(c, c.bank, s)) < 0.12 && !c.features.some((f) => s > f.s0 - 2 && s < f.s1 + 2);
  for (let i = 0; i < count; i++) {
    const want = first + ((c.length - first) * i) / count;
    let s = want;
    for (let o = 0; o < first; o += 1) { if (level(want + o)) { s = want + o; break; } if (level(want - o)) { s = want - o; break; } }
    if (!at.length || s > at.at(-1) + every / 3) at.push(s);
  }
  if (c.length - at.at(-1) < every * 0.4) at.pop();
  at.push(c.length);
  return at.map((s, i) => { const h = headingOf(c, s); return { i, s, x: along(c, c.x, s), z: along(c, c.z, s), tx: Math.sin(h), tz: Math.cos(h) }; });
}
/** What stands within the next second and a half of the ride `r`: 'table' | 'roller' | null */
export const aheadOf = (c, r) => c.features.find((f) => f.s1 > r.s && f.s0 < r.s + Math.max(12, r.v * 1.6))?.kind ?? null;

/** The grid's columns: shares of the trail's width to that side */
export const COLUMNS = [-1, -0.85, -0.7, -0.5, -0.25, 0, 0.25, 0.5, 0.7, 0.85, 1];
const COLS = COLUMNS.length;
/** The wall's height at the share `u` (0 the middle, 1 the rim) of the trail's width on the outside */
const wallAt = (u) => Math.max(0, (u - 0.12) / 0.88) ** 1.75;
/**
 * The heights: `ground(x, z)` the country's. { c, y: Float32Array(n × COLUMNS), line (the middle without its features), at(s, d) }.
 * The line is the country's eased over ±6 m and never under it; whatever stands higher beside it (the slope it is cut into) stays.
 */
export function trailSurface(ground, c) {
  const { n, step, T } = c, q = {}, raw = rowsOf(n, (i) => { let m = -Infinity; for (const d of [-T.half * 0.66, 0, T.half * 0.66]) { placeOn(c, i * step, d, q); m = Math.max(m, ground(q.x, q.z)); } return m; });
  let line = raw;
  for (let pass = 0; pass < 12; pass++) { const b = blur(line, 10); line = rowsOf(n, (i) => Math.max(b[i], raw[i] - 0.12)); }
  line = blur(line, 6);
  const y = new Float32Array(n * COLS), bump = new Float64Array(n);
  for (const f of c.features) for (let i = Math.ceil(f.s0 / step); i <= Math.min(n - 1, Math.floor(f.s1 / step)); i++) bump[i] = featureHeight(f, i * step);
  for (let i = 0; i < n; i++) {
    const b = c.bank[i];
    for (let j = 0; j < COLS; j++) {
      const u = COLUMNS[j], d = u * (u < 0 ? c.right[i] : c.left[i]), outside = b > 0 ? -u : u;
      placeOn(c, i * step, d, q);
      const h = line[i] + 0.06 + 0.44 * (1 - smooth(9, 26, i * step)) + bump[i] + (outside > 0 ? Math.abs(b) * T.high * wallAt(outside) : 0);
      y[i * COLS + j] = Math.max(h, ground(q.x, q.z) + 0.05);
    }
  }
  const at = (s, d) => {
    const u = clamp(s / step, 0, n - 1.001), i = Math.floor(u), t = u - i, v = clamp(d / (d < 0 ? along(c, c.right, s) : along(c, c.left, s)), -1, 1);
    let j = 0; while (j < COLS - 2 && COLUMNS[j + 1] < v) j++;
    const w = (v - COLUMNS[j]) / (COLUMNS[j + 1] - COLUMNS[j]), a = i * COLS + j, b = a + COLS;
    return (y[a] + (y[a + 1] - y[a]) * w) * (1 - t) + (y[b] + (y[b + 1] - y[b]) * w) * t;
  };
  return { c, y, line, cols: COLS, at };
}

// --- The riding -------------------------------------------------------------------------------------------------------------------
/** A bike's numbers; the sledge's: js/missions-data-rinerhorn.js */
export const RIDE = {
  mu: 0.034, drag: 0.0052, ease: 0.3, // (roll and air; what a full flow takes off the air)
  pedal: 2.6, legs: 9.5, legsFlow: 2.5, // m/s², m/s up to which it helps
  brake: 6, assist: 3.4, assistPlan: 3, // m/s²: the brakes; what the bike brakes by itself, and the braking it plans with
  grip: 0.55, wall: 0.95, // (of g: level dirt; with each unit of slope of the wall)
  steer: 11, settle: 4.2, line: 7, rim: 15, // m/s² of the bars, 1/s, 1/s²: the way back to the line; m/s² back from the rim
  pump: 1.5, pop: 1.7, // m/s: what a pump gives; up off the lip
  soft: 3.4, hard: 6.5, // m/s into the ground at a landing
  crashOver: 1.45, crashS: 1.6 // (times as fast as the wall holds; s on the ground)
};
const G = SNOW_GRAVITY;
// (up at 0.8 of the way to the rim: as steep as the wall is there, and the bend that much wider)
const HIGH_UP = 0.8, wallSlope = (T) => ((T.high * 1.75) / (0.88 * (T.half + T.wall))) * ((HIGH_UP - 0.12) / 0.88) ** 0.75;
/** m/s the wall holds at `s` (Infinity on the straights) */
export function holds(c, s) {
  const { T, ride: R } = c;
  const k = Math.abs(along(c, c.k, s)), b = Math.abs(along(c, c.bank, s));
  return k < 1 / 60 ? Infinity : Math.sqrt(G * (R.grip + R.wall * wallSlope(T) * b) * (1 / k + HIGH_UP * (T.half + T.wall * b)));
}
/** The speed at every row from which the bike still comes down to what the bends ahead hold, braking as it plans to */
export function planSpeeds(c) {
  if (c.speeds) return c.speeds;
  const v = new Float64Array(c.n);
  v[c.n - 1] = 60;
  for (let i = c.n - 2; i >= 0; i--) v[i] = Math.min(60, holds(c, i * c.step), Math.sqrt(v[i + 1] ** 2 + 2 * c.ride.assistPlan * c.step));
  return (c.speeds = v);
}

export function createRide(surface, s = 0) {
  return {
    s, d: 0, v: 0, dv: 0, y: surface.at(s, 0), vy: 0, air: false, airT: 0, popped: false, style: 0, styled: 0, press: false, pressT: 0, off: false, crashT: 0, side: 1, slope: 0, latG: 0, over: 0,
    flow: 0, top: 0, crashes: 0, jumps: 0, pumps: 0, styles: 0, clean: 0, best: 0, bend: null, wave: null, events: []
  };
}
const say = (r, kind, o = {}) => r.events.push({ kind, ...o });
const gain = (r, v) => { r.flow = clamp(r.flow + v, 0, 1); };
export const stateAt = (c, s) => ({ feature: c.features.find((f) => s >= f.s0 && s < f.s1) || null, bend: c.bends.find((b) => s >= b.s0 && s < b.s1) || null });

/** One step of `dt` s; `input` { pedal 0..1, brake 0..1, steer -1..1 (+ left), press } */
export function stepRide(r, input, dt, surface) {
  const c = surface.c, R = c.ride, H = surface.at, pedal = input.pedal || 0, brake = input.brake || 0, steer = clamp(input.steer || 0, -1, 1), press = !!input.press;
  if (r.crashT > 0) {
    r.crashT -= dt; r.v = 0; r.dv = 0;
    if (r.crashT <= 0) { r.crashT = 0; r.d = 0; r.off = false; r.y = H(r.s, 0); say(r, 'up'); }
    return r;
  }
  const { feature: f, bend } = stateAt(c, r.s), k = along(c, c.k, r.s), b = along(c, c.bank, r.s), was = r.s;
  // --- along the trail
  const slope = (H(r.s + 0.5, r.d) - H(r.s - 0.5, r.d)) / 1, cos = 1 / Math.hypot(1, slope), legs = R.legs + R.legsFlow * r.flow;
  let a = -R.drag * (1 - R.ease * r.flow) * (1 - (R.duck || 0) * pedal) * r.v * r.v; // (duck: who has no pedals makes themselves small)
  if (!r.air) {
    const want = planSpeeds(c)[Math.min(c.n - 1, Math.round(r.s / c.step))];
    a += -G * slope * cos - (r.v > 0.05 ? R.mu * G * cos : 0) + pedal * R.pedal * Math.max(0, 1 - r.v / legs) - brake * (r.v > 0.05 ? R.brake : 0);
    r.over = r.v - want;
    if (r.over > 0.3 && !brake) a -= R.assist * smooth(0.3, 1.2, r.over);
    if (r.off) a -= r.v > 4 ? 6 : 1.5;
  }
  r.v = Math.max(0, r.v + a * dt);
  // (nobody stands still on it: a push off, unless the brakes are held)
  if (!r.air && r.v < 1.2 && pedal > 0.1 && !brake) r.v = Math.min(1.2, r.v + 3 * dt);
  // --- across it
  const out = (-r.v * r.v * k) / Math.max(0.4, 1 - k * r.d), wall = (H(r.s, r.d + 0.15) - H(r.s, r.d - 0.15)) / 0.3; // (m/s² to the left; the wall's slope there, + up to the left)
  const wing = r.d < 0 ? along(c, c.right, r.s) : along(c, c.left, r.s);
  if (r.air) r.dv += steer * 2.5 * dt;
  else {
    const grip = G * (R.grip + R.wall * Math.max(0, wall * Math.sign(out))), slip = out - clamp(out, -grip, grip), firm = Math.min(1, r.v / 4);
    r.latG = Math.abs(out) / G;
    // (its own line: out onto the wall as far as the speed carries it)
    const line = Math.abs(b) > 0.05 ? -Math.sign(b) * wing * Math.min(0.78, Math.abs(out) / (G * 1.6)) : 0;
    const own = steer ? 0.25 : 1, high = steer * r.d > 0 ? 0 : -Math.sign(r.d) * R.rim * smooth(0.6, 1, Math.abs(r.d) / wing); // (it does not go over the rim by itself)
    r.dv += (slip + (high + steer * R.steer + (line - r.d) * R.line * own - r.dv * R.settle) * firm) * dt;
  }
  r.d += r.dv * dt;
  r.s = Math.min(c.length, r.s + (r.v * dt) / Math.max(0.4, 1 - k * r.d));
  if (r.s >= c.length) r.v = Math.max(0, r.v - 9 * dt);
  r.top = Math.max(r.top, r.v);
  // over the rim, or off the edge
  const edge = r.d < 0 ? along(c, c.right, r.s) : along(c, c.left, r.s);
  if (Math.abs(r.d) > edge) {
    const side = Math.sign(r.d), outside = Math.abs(b) > 0.3 && side === -Math.sign(b);
    r.d = side * edge; r.side = side;
    if (r.dv * side > 0) r.dv = 0;
    if (!r.off && !r.air) {
      r.off = true;
      if (outside && r.v > R.crashOver * holds(c, r.s) && r.v > 7) {
        r.crashes++; r.crashT = R.crashS; r.flow = 0; r.v = 0; r.dv = 0; r.press = false; r.air = false; r.wave = r.bend = null;
        r.y = H(r.s, r.d); say(r, 'crash');
        return r;
      }
      r.flow *= 0.35;
      say(r, 'grass');
    }
  } else if (r.off && Math.abs(r.d) < edge - 0.25) r.off = false;
  // --- up and down
  const floor = H(r.s, r.d);
  r.pressT = press ? r.pressT + dt : r.press ? r.pressT : 0; // (how long it was held, kept for the step it is let go of in)
  const released = r.press && !press;
  if (r.air) {
    r.airT += dt; r.vy -= G * dt; r.y += r.vy * dt;
    if (press) r.style += dt; else if (r.style > 0) { r.styled = Math.max(r.styled, r.style); r.style = 0; }
    if (r.y <= floor) land(r, surface, press);
  } else {
    const vy = (floor - r.y) / dt, table = f?.kind === 'table' ? f : null, lip = table ? table.s0 + table.T.lip : 0;
    if (table && released && r.pressT > 0.12 && lip - r.s < 0.45 * r.v && r.s <= lip) r.popped = true;
    if (table && was < lip && r.s >= lip && r.v > 4.5) {
      r.air = true; r.airT = 0; r.style = r.styled = 0;
      r.vy = r.v * ((H(lip - 0.05, r.d) - H(lip - 0.75, r.d)) / 0.7) + (r.popped ? R.pop : 0);
      r.y = H(lip, r.d) + 0.01; r.jumps++;
      say(r, 'air', { pop: r.popped });
      r.popped = false;
    } else { r.vy = clamp(vy, -20, 20); r.y = floor; }
  }
  r.slope = r.air ? r.vy / Math.max(3, r.v) : slope;
  r.press = press;
  // --- the rollers: pressed down their backs, light over their faces
  const wave = !r.air && f?.kind === 'roller' ? f : null;
  if (r.wave && r.wave.f !== wave) {
    const w = r.wave, q = (w.downT > 0 ? w.down / w.downT : 0) - (w.upT > 0 ? w.up / w.upT : 0);
    r.wave = null;
    if (q > 0.45 && r.v > 2.5) { r.v += R.pump * q * (1 - Math.min(0.75, r.v / 22)); r.pumps++; gain(r, 0.06 * q); say(r, 'pump', { q }); }
  }
  if (wave) {
    if (r.wave?.f !== wave) r.wave = { f: wave, up: 0, upT: 0, down: 0, downT: 0 };
    const w = r.wave, back = r.s - wave.s0 > c.roller.long / 2;
    if (back) { w.downT += dt; if (press) w.down += dt; } else { w.upT += dt; if (press) w.up += dt; }
  }
  // --- the bends: through without the brakes and at speed
  if (bend && !r.air) {
    if (r.bend?.b !== bend) r.bend = { b: bend, ok: true, min: r.v, g: 0 };
    const t = r.bend; t.min = Math.min(t.min, r.v); t.g = Math.max(t.g, r.latG);
    if (r.off || brake > 0.3) t.ok = false;
  } else if (r.bend && !bend) {
    const t = r.bend; r.bend = null;
    if (t.ok && t.g > 0.75) { r.clean++; gain(r, 0.07); say(r, 'rail', { g: t.g }); }
  }
  r.flow = clamp(r.flow - (r.off ? 0.5 : brake > 0.3 ? 0.05 : 0.009) * dt, 0, 1);
  return r;
}
function land(r, surface, press) {
  const R = surface.c.ride;
  const slope = (surface.at(r.s + 0.4, r.d) - surface.at(r.s - 0.4, r.d)) / 0.8, into = r.v * slope - r.vy;
  r.air = false; r.y = surface.at(r.s, r.d); r.best = Math.max(r.best, r.airT);
  const styled = r.styled > 0.3, late = press && r.style > 0.15;
  const quality = late ? 'loose' : into > R.hard ? 'hard' : into > R.soft ? 'ok' : 'soft';
  if (quality === 'soft') { r.v += 0.6; gain(r, 0.1); } else if (quality === 'ok') gain(r, 0.03);
  else { r.v *= quality === 'hard' ? 0.8 : 0.72; r.flow *= 0.6; }
  if (styled && !late) { r.styles++; gain(r, 0.12); }
  say(r, 'land', { quality, into, time: r.airT, styled: styled && !late });
  r.vy = 0; r.style = r.styled = 0; r.airT = 0;
}

/** A rider for the tests and the medals: `skill` 0 (W held, nothing else) … 1 (pumps, pops, styles, steers in, brakes late) */
export function rideBot(r, surface, skill = 1) {
  const c = surface.c, { feature: f } = stateAt(c, r.s), input = { pedal: 1, brake: 0, steer: 0, press: false };
  if (skill <= 0) return input;
  const u = f ? r.s - f.s0 : 0;
  if (f?.kind === 'roller') input.press = u > c.roller.long * 0.5 && u < c.roller.long * (0.5 + 0.48 * skill);
  if (f?.kind === 'table') input.press = r.air ? r.airT > 0.05 && r.airT < 0.1 + 0.35 * skill : u < f.T.lip - 0.1 * r.v;
  if (r.over > 2.4 - 1.5 * skill) input.brake = 1;
  const h = holds(c, r.s);
  if (h < Infinity && r.v > h * 0.95) input.steer = Math.sign(along(c, c.k, r.s));
  return input;
}

