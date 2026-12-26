import { pointAt, lineLength, updateCheckpoints, SNOW_GRAVITY } from './missions-data-snow.js';
import { msg } from './messages.js';

// js/missions-data-bike.js
// The bike race down the Chüggelibahn and the Bolgen Trail (mtb-race): the trail as a machine has built it and the riding
// on it, three.js-free (js/missions-bike.js draws and runs it, tests/missions-bike.test.mjs rides it with bots).
//
// The trail (flowCourse, trailSurface): the mapped line with its corners rounded; every bend a banked wall on its
// outside; on the straights rollers and tabletops (a lip, a level top, a landing). Its surface is one grid of heights along (s, m
// from the start) and across (d, m off the middle, + left): what is drawn is what is ridden.
//
// The riding (stepRide): on the trail, not over the country: the rider has a speed along it and a place across it.
//   - Gravity along the real slope, the dirt's drag and the air's, the pedals (they are of use up to some 35 km/h).
//   - A bend throws the bike outwards, up its wall; the steeper the wall there, the more it holds. Too fast, and it goes over the
//     rim: into the grass, much too fast: a fall.
//   - Space presses the bike into the trail. Down the back of a roller that is speed (a pump); let go of on a lip it
//     is a higher jump; held in the air it is a style (let go of before the landing).
//   - Flow: pumps, clean landings, styles and bends ridden without the brakes fill it, a hard landing or the grass empty it. It
//     makes the bike run easier and the legs last longer.
//   - The bike keeps a sensible line by itself and brakes a little before a bend it could not hold: W alone gets down.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrapPi = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// The Chüggelibahn (OSM w1424744532, w1427914213, w424165931) from the Ischalp middle station's meadow and the Bolgen
// Trail (w973018088) down to Bolgen Plaza, 2.75 km, ~390 m of drop, simplified to 1.2 m
export const MTB_TRAIL = [
  270.2,924.2,278.3,917.2,278.8,912.9,268.6,909.4,256.4,910.8,251.7,908.5,252.9,903.4,261.7,899.7,262.9,896.6,253.7,
  894.4,250.1,895.9,245.5,901.4,242.8,901.8,240,899.5,243,887,249.4,882,258.1,881,259.5,879.2,258.3,876.3,247.7,874,
  236.1,880.8,228.2,882.5,227.3,880.4,229.6,876.6,235.4,871.5,241.4,869.7,243,866,239.2,865,223.1,869.3,219.9,867.3,
  219.7,862.4,231.1,855.6,237.2,855.3,237.5,852.9,232.4,849.9,208.4,845.8,220.7,836.9,230.5,834,229.7,831.5,225.5,
  830.2,211.3,832,208.1,829.9,207.8,821.6,212.8,816.7,207.2,812.1,207.6,809.7,215.8,806.8,229.7,809.6,233,808.3,228.8,
  803.6,216.5,798,215.2,793.5,219.6,792.8,234.3,800.7,240.2,799.9,239.4,796.8,232,790.6,224.7,780.2,198,772.2,182.3,
  775.4,172.7,781.5,142.1,792,139.9,797,142.9,809.2,140.3,815.4,135.3,820.3,128.9,823,123.9,822.7,123.1,819.7,126.9,
  812.8,126,810.8,122.8,810.8,112.4,824.1,101.8,829.2,94.2,835.7,85.6,836.7,78.7,840.2,73.9,839.2,44,851.1,46.4,838.3,
  53,826.5,76.1,808.8,71.9,805.5,57.7,810.6,41.2,812.7,4.7,833.1,2.7,844.7,-6.7,868.3,-25.6,888,-38.3,907.8,-52.2,923,
  -68.7,949.9,-75.3,964.9,-78,992.7,-77.5,1003.7,-68,1027.5,-68.9,1033.7,-71.4,1034,-80.9,1026.3,-95.3,999.9,-101.1,
  971.9,-95.1,942.8,-95.9,939.7,-99.6,939.3,-102.7,944.6,-109.6,963.4,-113.2,987.2,-121.8,993.2,-128.9,982.8,-133.4,
  966.8,-131.4,919.7,-127,908.2,-125.9,893.6,-119.1,879.9,-118.7,874.2,-121.8,867.5,-122.4,859.6,-111,835.4,-113.2,
  824.2,-109.9,811.1,-104.1,805.6,-100.5,797.7,-100.2,787.3,-92.3,762.9,-87.4,752.6,-73.1,739.8,-63.7,725.9,-51.8,
  714.3,-48.8,677.5,-43.3,659.5,-31.2,640.8,-20.6,617.9,-18.4,609.1,-11.1,598.9,-12.6,596.8,-15.6,597.6,-46.2,628.3,
  -61.5,637.4,-77.3,656.1,-96,686.1,-108.3,694,-117.8,705.7,-130.4,715.2,-153.8,746,-156.7,747.4,-159,746.5,-159.1,
  743.1,-139.7,700.6,-133.1,675.9,-124.1,652.6,-123.8,625.7,-116.6,598.4,-119.2,597.4,-143.5,622.1,-149.1,632.5,-150.4,
  648.5,-181,695.1,-190.2,704.2,-193.6,703.6,-194.2,701.6,-192.6,696.4,-194.2,690.8,-202.6,690.4,-208.7,686.1,-211.5,
  674.7,-207.5,662.5,-209.6,658.7,-215.1,660.5,-223.3,670.5,-227.9,671.1,-230.1,667.6,-227.2,653.8,-230.6,650.7,-237.3,
  657.2,-248.1,660.7,-254.4,669.2,-257.5,668.4,-251.9,650.7,-246,642.6,-247.1,640,-258.7,644.3,-264.9,644.5,-282.9,
  659.4,-287.6,670.9,-289.4,668.7,-284.5,656.3,-287.6,655.3,-296.4,666.3,-329.1,689.3,-342.1,701.8,-344.1,697.3,-341,
  685,-342.8,681.6,-361.3,691.8,-363.7,691.6,-364.8,689.3,-360.3,677.5,-361.4,674.6,-370.6,677.6,-378.4,682.5,-382.8,
  682.8,-382.5,676.1,-374.6,664.1,-376.3,659.7,-379.8,659.5,-401.7,672.4,-403.4,668.9,-395.9,657.7,-397.2,655.3,-413.6,
  659.7,-423.1,660.4,-458.7,642.2,-476.3,644,-489.4,640.9,-498.5,629.4
];

// --- The trail in plan -------------------------------------------------------------------------------------------------
export const TRAIL = {
  step: 0.5, // m between two rows of the grid
  round: { step: 1, reach: 3, passes: 400, radius: 3.3 }, // (the corners)
  half: 1.5, // m of level trail either side of the middle
  wall: 1.5, // m more on the outside of a bend, all of it wall
  high: 1.6, // m: the wall's rim over the trail
  bend: [1 / 30, 1 / 10] // curvature at which the wall begins, and has its full height
};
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

/** Rollers: `n` waves of `long` m; a table: up its lip, over its top, down its landing */
export const ROLLER = { long: 6.6, high: 0.42 };
export const TABLES = [
  { lip: 5, top: 4.5, down: 10, high: 0.8 },
  { lip: 5.5, top: 6, down: 12, high: 1.05 },
  { lip: 6, top: 7.5, down: 13, high: 1.3 }
];
const RUN_IN = 9, SETTLE = 7;
/** What stands on the straights: [{ kind: 'roller' | 'table', s0, s1, … }] in order */
function layFeatures(bank, step) {
  const out = [], n = bank.length;
  let tables = 0;
  for (let i = 0; i < n; i++) {
    if (Math.abs(bank[i]) > 0.06) continue;
    let j = i;
    while (j + 1 < n && Math.abs(bank[j + 1]) <= 0.06) j++;
    let s = i * step + 1.5;
    const end = Math.min(j * step - 1.5, (n - 1) * step - 14); // (a level run-out at the finish)
    if (i * step < 20) s = Math.max(s, 16);
    for (let turn = 0; ; turn++) {
      const room = end - s, size = room > 90 ? 2 : room > 45 ? 1 : 0, T = TABLES[Math.min(size, tables)], long = T.lip + T.top + T.down;
      if (turn % 2 === 0 && room >= RUN_IN + long + SETTLE) {
        const s0 = s + RUN_IN;
        out.push({ kind: 'table', s0, s1: s0 + long, T });
        tables++;
        s = s0 + long + SETTLE;
      } else {
        const waves = Math.min(4, Math.floor(room / ROLLER.long));
        if (waves < 1) break;
        for (let k = 0; k < waves; k++) out.push({ kind: 'roller', s0: s + k * ROLLER.long, s1: s + (k + 1) * ROLLER.long });
        s += waves * ROLLER.long + 2;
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
  if (f.kind === 'roller') return (ROLLER.high / 2) * (1 - Math.cos((u / ROLLER.long) * Math.PI * 2));
  const { lip, top, down, high } = f.T;
  if (u < lip) return high * (u / lip) ** 1.8;
  if (u < lip + top) return high;
  return high * (1 - smooth(0, 1, (u - lip - top) / down));
}

let plan = null;
/** The trail from above: { pts, length, n, k (curvature, + to the left), bank (-1..1, its sign the bend's), left, right (m of trail to either side), features } */
export function flowCourse() {
  if (plan) return plan;
  const pts = roundLine(MTB_TRAIL, TRAIL.round), length = lineLength(pts), step = TRAIL.step, n = Math.floor(length / step) + 1;
  const P = Array.from({ length: n }, (_, i) => pointAt(pts, i * step)), far = Math.round(2 / step);
  const heading = rowsOf(n, (i) => { const a = P[Math.max(0, i - far)], b = P[Math.min(n - 1, i + far)]; return Math.atan2(b.x - a.x, b.z - a.z); });
  const k = blur(rowsOf(n, (i) => { const a = Math.max(0, i - 2), b = Math.min(n - 1, i + 2); return wrapPi(heading[b] - heading[a]) / ((b - a) * step); }), 3);
  // (the wall stands over the whole bend, and is let out before and behind it)
  const raw = rowsOf(n, (i) => Math.sign(k[i]) * smooth(...TRAIL.bend, Math.abs(k[i]))), wide = Math.round(2 / step);
  const held = rowsOf(n, (i) => { let m = 0; for (let j = Math.max(0, i - wide); j <= Math.min(n - 1, i + wide); j++) if (Math.abs(raw[j]) > Math.abs(m)) m = raw[j]; return m; });
  const bank = blur(held, Math.round(3 / step));
  const left = rowsOf(n, (i) => TRAIL.half + TRAIL.wall * Math.max(0, -bank[i])), right = rowsOf(n, (i) => TRAIL.half + TRAIL.wall * Math.max(0, bank[i]));
  const bends = [];
  for (let i = 0; i < n; i++) {
    if (Math.abs(bank[i]) < 0.35) continue;
    const side = Math.sign(bank[i]); let j = i, tight = 0;
    while (j < n && bank[j] * side >= 0.35) { tight = Math.max(tight, Math.abs(k[j])); j++; }
    bends.push({ s0: i * step, s1: (j - 1) * step, side, radius: 1 / tight });
    i = j;
  }
  return (plan = { pts, length, n, step, x: rowsOf(n, (i) => P[i].x), z: rowsOf(n, (i) => P[i].z), heading, k, bank, left, right, bends, features: layFeatures(bank, step) });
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

let cells = null;
/** Whether (x, z) lies on the trail or within `NEAR` m of its middle (js/city-grid.js: no trees on it); `not`: leaving out the 12 m either side of that s */
export function nearFlowTrail(x, z, NEAR = 4.2, not = NaN) {
  if (x < -560 || x > 330 || z < 560 || z > 1090) return false;
  const SIZE = 8, key = (a, b) => a * 4096 + b;
  if (!cells) {
    const c = flowCourse(); cells = new Map();
    for (let i = 0; i < c.n; i += 2) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const k = key(Math.floor(c.x[i] / SIZE) + a + 512, Math.floor(c.z[i] / SIZE) + b + 512);
      if (cells.has(k)) cells.get(k).push(i); else cells.set(k, [i]);
    }
  }
  const c = flowCourse(), near = cells.get(key(Math.floor(x / SIZE) + 512, Math.floor(z / SIZE) + 512));
  return !!near && near.some((i) => !(Math.abs(i * c.step - not) < 12) && (c.x[i] - x) ** 2 + (c.z[i] - z) ** 2 < NEAR * NEAR);
}

// --- Its surface -------------------------------------------------------------------------------------------------------------
/** The grid's columns: shares of the trail's width to that side */
export const COLUMNS = [-1, -0.85, -0.7, -0.5, -0.25, 0, 0.25, 0.5, 0.7, 0.85, 1];
const COLS = COLUMNS.length;
/** The wall's height at the share `u` (0 the middle, 1 the rim) of the trail's width on the outside */
const wallAt = (u) => Math.max(0, (u - 0.12) / 0.88) ** 1.75;
/**
 * The heights: `ground(x, z)` the country's. { c, y: Float32Array(n × COLUMNS), line (the middle without its features), at(s, d) }.
 * The line is the country's eased over ±6 m and never under it; whatever stands higher beside it (the slope it is cut into) stays.
 */
export function trailSurface(ground, c = flowCourse()) {
  const { n, step } = c, q = {}, raw = rowsOf(n, (i) => { let m = -Infinity; for (const d of [-1, 0, 1]) { placeOn(c, i * step, d, q); m = Math.max(m, ground(q.x, q.z)); } return m; });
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
      const h = line[i] + 0.06 + 0.44 * (1 - smooth(9, 26, i * step)) + bump[i] + (outside > 0 ? Math.abs(b) * TRAIL.high * wallAt(outside) : 0);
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
export const MTB_CRASH_MS = 5000;
const G = SNOW_GRAVITY;
// (up at 0.8 of the way to the rim: as steep as the wall is there, and the bend that much wider)
const HIGH_UP = 0.8, WALL_SLOPE = ((TRAIL.high * 1.75) / (0.88 * (TRAIL.half + TRAIL.wall))) * ((HIGH_UP - 0.12) / 0.88) ** 0.75;
/** m/s the wall holds at `s` (Infinity on the straights) */
export function holds(c, s) {
  const k = Math.abs(along(c, c.k, s)), b = Math.abs(along(c, c.bank, s));
  return k < 1 / 60 ? Infinity : Math.sqrt(G * (RIDE.grip + RIDE.wall * WALL_SLOPE * b) * (1 / k + HIGH_UP * (TRAIL.half + TRAIL.wall * b)));
}
let speeds = null;
/** The speed at every row from which the bike still comes down to what the bends ahead hold, braking as it plans to */
export function planSpeeds(c = flowCourse()) {
  if (speeds) return speeds;
  const v = new Float64Array(c.n);
  v[c.n - 1] = 60;
  for (let i = c.n - 2; i >= 0; i--) v[i] = Math.min(60, holds(c, i * c.step), Math.sqrt(v[i + 1] ** 2 + 2 * RIDE.assistPlan * c.step));
  return (speeds = v);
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
  const c = surface.c, H = surface.at, pedal = input.pedal || 0, brake = input.brake || 0, steer = clamp(input.steer || 0, -1, 1), press = !!input.press;
  if (r.crashT > 0) {
    r.crashT -= dt; r.v = 0; r.dv = 0;
    if (r.crashT <= 0) { r.crashT = 0; r.d = 0; r.off = false; r.y = H(r.s, 0); say(r, 'up'); }
    return r;
  }
  const { feature: f, bend } = stateAt(c, r.s), k = along(c, c.k, r.s), b = along(c, c.bank, r.s), was = r.s;
  // --- along the trail
  const slope = (H(r.s + 0.5, r.d) - H(r.s - 0.5, r.d)) / 1, cos = 1 / Math.hypot(1, slope), legs = RIDE.legs + RIDE.legsFlow * r.flow;
  let a = -RIDE.drag * (1 - RIDE.ease * r.flow) * r.v * r.v;
  if (!r.air) {
    const want = planSpeeds(c)[Math.min(c.n - 1, Math.round(r.s / c.step))];
    a += -G * slope * cos - (r.v > 0.05 ? RIDE.mu * G * cos : 0) + pedal * RIDE.pedal * Math.max(0, 1 - r.v / legs) - brake * (r.v > 0.05 ? RIDE.brake : 0);
    r.over = r.v - want;
    if (r.over > 0.3 && !brake) a -= RIDE.assist * smooth(0.3, 1.2, r.over);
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
    const grip = G * (RIDE.grip + RIDE.wall * Math.max(0, wall * Math.sign(out))), slip = out - clamp(out, -grip, grip), firm = Math.min(1, r.v / 4);
    r.latG = Math.abs(out) / G;
    // (its own line: out onto the wall as far as the speed carries it)
    const line = Math.abs(b) > 0.05 ? -Math.sign(b) * wing * Math.min(0.78, Math.abs(out) / (G * 1.6)) : 0;
    const own = steer ? 0.25 : 1, high = steer * r.d > 0 ? 0 : -Math.sign(r.d) * RIDE.rim * smooth(0.6, 1, Math.abs(r.d) / wing); // (it does not go over the rim by itself)
    r.dv += (slip + (high + steer * RIDE.steer + (line - r.d) * RIDE.line * own - r.dv * RIDE.settle) * firm) * dt;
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
      if (outside && r.v > RIDE.crashOver * holds(c, r.s) && r.v > 7) {
        r.crashes++; r.crashT = RIDE.crashS; r.flow = 0; r.v = 0; r.dv = 0; r.press = false; r.air = false; r.wave = r.bend = null;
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
      r.vy = r.v * ((H(lip - 0.05, r.d) - H(lip - 0.75, r.d)) / 0.7) + (r.popped ? RIDE.pop : 0);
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
    if (q > 0.45 && r.v > 2.5) { r.v += RIDE.pump * q * (1 - Math.min(0.75, r.v / 22)); r.pumps++; gain(r, 0.06 * q); say(r, 'pump', { q }); }
  }
  if (wave) {
    if (r.wave?.f !== wave) r.wave = { f: wave, up: 0, upT: 0, down: 0, downT: 0 };
    const w = r.wave, back = r.s - wave.s0 > ROLLER.long / 2;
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
  const slope = (surface.at(r.s + 0.4, r.d) - surface.at(r.s - 0.4, r.d)) / 0.8, into = r.v * slope - r.vy;
  r.air = false; r.y = surface.at(r.s, r.d); r.best = Math.max(r.best, r.airT);
  const styled = r.styled > 0.3, late = press && r.style > 0.15;
  const quality = late ? 'loose' : into > RIDE.hard ? 'hard' : into > RIDE.soft ? 'ok' : 'soft';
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
  if (f?.kind === 'roller') input.press = u > ROLLER.long * 0.5 && u < ROLLER.long * (0.5 + 0.48 * skill);
  if (f?.kind === 'table') input.press = r.air ? r.airT > 0.05 && r.airT < 0.1 + 0.35 * skill : u < f.T.lip - 0.1 * r.v;
  if (r.over > 2.4 - 0.8 * skill) input.brake = 1;
  const h = holds(c, r.s);
  if (h < Infinity && r.v > h * 0.95) input.steer = Math.sign(along(c, c.k, r.s));
  return input;
}

// --- The race ----------------------------------------------------------------------------------------------------------------
const fmtDist = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`);
/** m along the trail where the Chüggelibahn ends and the Bolgen Trail begins */
export const BOLGEN_TRAIL_S = () => flowCourse().length - 545;
let gates = null;
/** The arches: every ~150 m, each on level, straight trail nearby, the last at the finish: [{ i, x, z, tx, tz, s }] */
export function mtbCheckpoints() {
  if (!gates) {
    const c = flowCourse(), at = [], count = Math.round((c.length - 60) / 150);
    const level = (s) => Math.abs(along(c, c.bank, s)) < 0.12 && !c.features.some((f) => s > f.s0 - 2 && s < f.s1 + 2);
    for (let i = 0; i < count; i++) {
      const want = 60 + ((c.length - 60) * i) / count;
      let s = want;
      for (let o = 0; o < 60; o += 1) { if (level(want + o)) { s = want + o; break; } if (level(want - o)) { s = want - o; break; } }
      if (!at.length || s > at.at(-1) + 50) at.push(s);
    }
    if (c.length - at.at(-1) < 60) at.pop();
    at.push(c.length);
    gates = at.map((s, i) => { const h = headingOf(c, s); return { i, s, x: along(c, c.x, s), z: along(c, c.z, s), tx: Math.sin(h), tz: Math.cos(h) }; });
  }
  return gates.map((g) => ({ ...g }));
}

/** What to do now, for whoever rides it for the first time */
export function rideHint(r) {
  if (!r) return null;
  if (r.crashT > 0) return msg('Crash! +{s} s', 'Sturz! +{s} s', { s: MTB_CRASH_MS / 1000 });
  if (r.off) return 'In the grass: steer back onto the trail';
  if (r.over > 1.8) return 'Too fast for the bend: brake (S)';
  const c = flowCourse(), next = c.features.find((f) => f.s1 > r.s && f.s0 < r.s + Math.max(12, r.v * 1.6));
  if (r.air) return 'In the air: hold Space for a style, let go before the landing';
  if (next?.kind === 'table') return 'A jump: hold Space, let go on the lip';
  if (next?.kind === 'roller') return 'Waves: press Space down each back';
  return null;
}
const mtbSection = (id, title, toS) => ({
  id, title,
  check(ctx, state) {
    const end = toS(), last = state.cps.reduce((q, cp, i) => (cp.s <= end + 1 ? i : q), 0), n = state.cps.length, cp = state.cps[state.next], c = state.crashes, s = (c * MTB_CRASH_MS) / 1000;
    const text = msg('Arch {n}/{of} · {d}{pen}', (p) => `Bogen ${p.n}/${p.of} · ${p.d}${p.c ? ` · ${p.c} ${p.c === 1 ? 'Sturz' : 'Stürze'} (+${p.s} s)` : ''}`,
      { n: Math.min(n, state.next + 1), of: n, d: cp ? fmtDist(Math.hypot(cp.x - ctx.x, cp.z - ctx.z)) : '', pen: c ? ` · ${c} ${c === 1 ? 'crash' : 'crashes'} (+${s} s)` : '', c, s });
    const hint = ctx.mode !== 'cyclist' ? 'Back onto the bike' : state.ride && state.ride.s < 700 || state.ride?.crashT > 0 || state.ride?.off || state.ride?.over > 1.8 ? rideHint(state.ride) : null;
    return { done: state.next > last, progress: state.next / n, text, target: cp ? { x: cp.x, z: cp.z, r: 6, style: 'plain' } : null, hint };
  }
});

export const MTB_MISSION = {
  id: 'mtb-race',
  board: 'mtb-race-2',
  title: 'Downhill race: Ischalp to Bolgen',
  intro: 'The bike race of the summer: from the Ischalp down the Chüggelibahn flow trail and the Bolgen Trail to Bolgen Plaza, 2.6 km and almost 400 m of drop. The banked walls carry you through the bends: the faster, the higher up. Hold Space down the back of each wave for speed, and let go of it on the lip of a jump to fly further. Too fast over a rim: a fall, 5 s.',
  mode: 'cyclist',
  season: 'summer',
  time: 'midday',
  features: ['mtb'],
  // (tests/missions-bike.test.mjs's riders on the real slope: W held and nothing else 218 s; the pumps found, no styles 210 s; everything 205 s)
  bonusMs: 214000,
  medals: { gold: 214000, silver: 232000, bronze: 320000 },
  colour: '#2fb344',
  icon: 'bike',
  finish: 'Bolgen Plaza: dusty, muddy, done. The bike gets a wash.',
  pin: { x: -486, z: 618 },
  get start() { const p = placeOn(flowCourse(), 0, 0); return { x: p.x, z: p.z, heading: p.h }; },
  props: [],
  createState() { return { cps: mtbCheckpoints(), next: 0, skipped: null, crashes: 0, penaltyMs: 0, ride: null }; },
  update(ctx, state) {
    if (ctx.mode === 'cyclist') updateCheckpoints(state, ctx.x, ctx.z, 8);
  },
  summary(state) {
    const r = state.ride || {};
    return [
      msg('{n} {crashes}{pen} · top speed {v} km/h', (q) => `${q.n} ${q.n === 1 ? 'Sturz' : 'Stürze'}${q.pen} · Höchsttempo ${q.v} km/h`,
        { n: state.crashes, crashes: state.crashes === 1 ? 'crash' : 'crashes', pen: state.crashes ? ` (+${(state.crashes * MTB_CRASH_MS) / 1000} s)` : '', v: Math.round((r.top || 0) * 3.6) }),
      msg('{p} waves pumped · {j} jumps, longest {t} s · {b} bends without the brakes', '{p} Wellen gepumpt · {j} Sprünge, längster {t} s · {b} Kurven ohne Bremse', { p: r.pumps || 0, j: r.jumps || 0, t: (r.best || 0).toFixed(1), b: r.clean || 0 })
    ];
  },
  objectives: [
    mtbSection('chueggelibahn', 'Down the Chüggelibahn', BOLGEN_TRAIL_S),
    mtbSection('bolgen', 'Bolgen Trail to the finish', () => Infinity)
  ]
};
export const BIKE_MISSIONS = [MTB_MISSION];
