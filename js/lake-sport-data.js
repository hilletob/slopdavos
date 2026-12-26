import { LAKE_RING, inLake } from './davos-lake.js';
import { minuteOfDay } from './game-clock.js';

// js/lake-sport-data.js
// The Davosersee's summer: the Strandbad's jetties, the boats at their moorings, the wakeboard cable across the Salezerbucht and
// the wind over the water. No three.js in here (js/lake-sport.js, js/wake-world.js draw it, tests/lake-sport.test.mjs).
//
// Measured on swisstopo's aerial picture (swissimage, 20 cm a pixel), which happens to show the cable with its obstacles in the
// water: the jetties, the raft, the moorings, both ends of the cable, the four obstacles and the line of yellow floats that keeps
// everybody else out. The surf centre and the sailing school are in the Strandbad's buildings (davossurf.ch, dssc.ch: Lasers, 420s,
// Fireballs, Optimists). The cable: a "System 2.0" on two masts, 184 m to ride, about 30 km/h, one rider at a time (wakeweeks.ch,
// Davoser Zeitung 12.9.2024); its masts' height and the obstacles' heights are judged from photographs.
// The wind: in fine summer weather a thermal wind gets up every day, steady enough for beginners; with föhn, bise or a west wind
// it blows 4 to 5 Beaufort (davossurf.ch). That it comes down the lake from the north, a little east, is what js/missions-data-oelwehr.js
// goes by too; the hours and the strengths are the game's.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const WATER_Y = 0.44; // (the lake's mesh, full: js/city-grid.js)
export const DECK_Y = 1.15;

/** The jetties: { a: [x, z], b: [x, z], half } */
export const JETTIES = [
  { a: [1672.2, -2263.2], b: [1640.6, -2292.6], half: 1.2 }, // the long one
  { a: [1652.9, -2248.4], b: [1635.6, -2262], half: 1 }, { a: [1635.6, -2262], b: [1626.4, -2251.2], half: 1 }, { a: [1626.4, -2251.2], b: [1632, -2246], half: 1 }, // the bathers' corner
  { a: [1682.4, -2271.4], b: [1669.6, -2283], half: 0.8 }, // the motor boat's
  { a: [1680.8, -2327.4], b: [1665, -2329], half: 0.9 } // the pedal boats'
];
export const RAFT = { x: 1622.6, z: -2262, yaw: 0.7, half: 2.4 };
/** The boats at the wall north of the jetties: { x, z, yaw (the bow's way), kind } */
export const MOORED = [
  [1675.6, -2308.6, 'dinghy'], [1677.6, -2302, 'dinghy'], [1678.8, -2298, 'keel'], [1680.4, -2295.4, 'dinghy'], [1681, -2291.2, 'dinghy'], [1683.4, -2288.6, 'dinghy']
].map(([x, z, kind]) => ({ x, z, yaw: -1.35, kind }));
/** The rack on the concrete before the surf centre, and where one sets off: in the lee of the long jetty */
export const RACK = { x: 1675.2, z: -2254.6, yaw: 0.66 };
export const LAUNCH = { x: 1661, z: -2283, heading: -2.3 };
export const DINGHY_RACK = { x: 1684.4, z: -2263, yaw: 0.2 };

/** The buoys one can race round, in this order: out before the jetties, clear of the shore and the cable; r: how near counts */
export const BUOYS = { r: 9, at: [[1640, -2360], [1560, -2330], [1600, -2440]] };
/** Round the buoys: `c` { next, from (s, when the first was passed), last, best }, moved on in place at the time t; → 'start' | 'mark' | 'lap' | null */
export function rounding(c, x, z, t) {
  const [bx, bz] = BUOYS.at[c.next];
  if (Math.hypot(bx - x, bz - z) > BUOYS.r) return null;
  const first = c.next === 0; c.next = (c.next + 1) % BUOYS.at.length;
  if (!first) return 'mark';
  const lap = c.from === null ? null : t - c.from; c.from = t;
  if (lap === null) return 'start';
  c.last = lap; c.record = c.best === null || lap < c.best; if (c.record) c.best = lap;
  return 'lap';
}

// --- The cable ------------------------------------------------------------------------------------------------------------------
const N = [1210.4, -2366], S = [1277.2, -2176.4], LEN = Math.hypot(S[0] - N[0], S[1] - N[1]), DX = (S[0] - N[0]) / LEN, DZ = (S[1] - N[1]) / LEN;
/** The line from the start dock (s 0) south across the bay; u: metres beside it, + to the east (the open lake) */
export const CABLE = {
  x: N[0], z: N[1], dx: DX, dz: DZ, heading: Math.atan2(DX, DZ), length: LEN, height: 10, from: 9, to: 187, // (what is ridden: 178 m and the turns)
  north: -9, south: LEN, // the masts along it
  anchor: [1282.2, -2162.4]
};
export const cableAt = (s, u = 0, out = {}) => { out.x = CABLE.x + DX * s + DZ * u; out.z = CABLE.z + DZ * s - DX * u; return out; };
export const toCable = (x, z, out = {}) => { const a = x - CABLE.x, b = z - CABLE.z; out.s = a * DX + b * DZ; out.u = a * DZ - b * DX; return out; };
/** The start dock, along the shore */
export const DOCK = { x: 1211, z: -2368.4, yaw: CABLE.heading, w: 5.4, d: 3, y: 0.95 };
/** The obstacles, s and u their middles: `ramp` metres of slope at the ends, `half` their width; a kicker rises to the south only */
export const OBSTACLES = [
  { id: 'kicker', kind: 'kicker', name: ['The Kicker', 'The Kicker'], s: 57, u: 5.8, length: 7.4, half: 1.9, h: 1.65, ramp: 7.4 },
  { id: 'box', kind: 'box', name: ['Flat box', 'Flache Box'], s: 64.2, u: -6.9, length: 15.8, half: 0.95, h: 0.55, ramp: 2.4, tip: 5.2, worth: 1 },
  { id: 'rooftop', kind: 'rooftop', name: ['The Rooftop', 'The Rooftop'], s: 124, u: -6.6, length: 20, half: 1.45, h: 1.35, ramp: 4.6, tip: 8, worth: 1.5 },
  { id: 'tube', kind: 'tube', name: ['The Tube', 'The Tube'], s: 123, u: 6.5, length: 15.6, half: 0.8, h: 0.95, ramp: 3, tip: 10, worth: 1.8 }
];
/** The yellow floats on their rope */
export const FLOATS = { a: [1225, -2385], b: [1307, -2204], at: [[1234.4, -2362], [1242, -2344.6], [1253, -2320], [1272.4, -2276.8], [1284.4, -2251], [1291.4, -2235.4]] };
/** The two shipping containers clad in timber with the terrace on their roof (Seeparkplatz) */
export const LOUNGE = { x: 1213.6, z: -2386.6, yaw: 2.426, w: 12.2, d: 5.2, h: 2.7 };

/** An obstacle's top at (s, u) over the water, or NaN beside it; `dir` the rider's way: a kicker is a wall from behind */
export function obstacleTop(o, s, u) {
  const a = s - o.s + o.length / 2, v = Math.abs(u - o.u);
  if (a < 0 || a > o.length || v > o.half) return NaN;
  if (o.kind === 'kicker') { const k = a / o.length; return o.h * k * (0.55 + 0.45 * k); }
  const end = Math.min(a, o.length - a), k = Math.min(1, end / o.ramp);
  return o.h * (o.kind === 'tube' ? Math.sqrt(1 - (1 - k) ** 2) : k);
}

// --- What a hull stops at ----------------------------------------------------------------------------------------------------------
const SOLIDS = [
  ...JETTIES.map((j) => ({ ax: j.a[0], az: j.a[1], bx: j.b[0], bz: j.b[1], r: j.half })),
  { ax: RAFT.x, az: RAFT.z, bx: RAFT.x, bz: RAFT.z, r: RAFT.half + 0.4 },
  { ax: 1675.6, az: -2308.6, bx: 1683.4, bz: -2288.6, r: 2.6 },
  { ax: FLOATS.a[0], az: FLOATS.a[1], bx: FLOATS.b[0], bz: FLOATS.b[1], r: 0.6, floats: true }
];
const _n = { x: 0, z: 0, d: 0 };
/** The shore nearest (x, z): { x, z, d } */
export function nearestShore(x, z, out = _n) {
  const r = LAKE_RING;
  let best = Infinity;
  for (let i = 0; i < r.length; i += 2) {
    const j = (i + 2) % r.length, ax = r[i], az = r[i + 1], dx = r[j] - ax, dz = r[j + 1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    const px = ax + dx * t, pz = az + dz * t, d = (px - x) ** 2 + (pz - z) ** 2;
    if (d < best) { best = d; out.x = px; out.z = pz; }
  }
  out.d = Math.sqrt(best);
  return out;
}
const _k = { x: 0, z: 0, hit: 0, what: null };
/** Keeps a hull of radius `r` afloat: { x, z, hit: how far it was pushed, what: 'shore' | 'jetty' | 'floats' | null }; `others`: hulls [{ x, z, r }] */
export function keepAfloat(x, z, r, others = null) {
  const k = _k;
  k.hit = 0; k.what = null;
  const push = (px, pz, need, what) => {
    let dx = x - px, dz = z - pz, d = Math.hypot(dx, dz);
    if (d >= need) return;
    if (d < 1e-6) { dx = 0; dz = -1; d = 1; }
    x = px + dx / d * need; z = pz + dz / d * need; k.hit += need - Math.min(need, Math.hypot(dx, dz)); k.what = what;
  };
  for (const s of SOLIDS) {
    const dx = s.bx - s.ax, dz = s.bz - s.az, t = clamp(((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    push(s.ax + dx * t, s.az + dz * t, s.r + r, s.floats ? 'floats' : 'jetty');
  }
  if (others) for (const o of others) push(o.x, o.z, o.r + r, 'boat');
  // (in among the obstacles: back over the line of floats)
  if (inWakeZone(x, z)) { const { a, b } = FLOATS, dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1), L = Math.hypot(dx, dz); x = a[0] + dx * t + dz / L * (r + 0.6); z = a[1] + dz * t - dx / L * (r + 0.6); k.hit += 0.5; k.what = 'floats'; }
  const n = nearestShore(x, z), wet = inLake(x, z);
  if (!wet || n.d < r) {
    const s = wet ? 1 : -1, d = n.d || 1e-6, nx = (x - n.x) / d * s, nz = (z - n.z) / d * s;
    k.hit += wet ? r - n.d : r + n.d; k.what = 'shore';
    x = n.x + nx * r; z = n.z + nz * r;
  }
  k.x = x; k.z = z;
  return k;
}
/** Beside the cable's lane, inside the yellow floats */
export function inWakeZone(x, z) { const { a, b } = FLOATS; return (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]) > 0 && x < b[0] + 5 && z > a[1] && z < -2140; }

// --- The wind ---------------------------------------------------------------------------------------------------------------------
export const WIND = {
  from: 0.26, // rad east of north
  thermal: 6.6, rise: [10 * 60, 13 * 60], fall: [17 * 60, 19 * 60 + 30], // m/s at its best; when it gets up and dies away
  strong: 11, night: 0.9, veer: 0.16,
  gusts: 7, gustR: 46, gust: 0.42 // the dark patches running over the water: how many, how wide (m), how much more it blows in them
};
const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
/** The thermal wind's share (0 … 1) at the minute of the day */
export const thermalAt = (m) => smooth((m - WIND.rise[0]) / (WIND.rise[1] - WIND.rise[0])) * (1 - smooth((m - WIND.fall[0]) / (WIND.fall[1] - WIND.fall[0])));
/** The steady wind over the lake at the game clock's `total` in `weather` (js/weather.js): { x, z: where it blows to, m/s; speed; thermal } */
export function lakeWind(total, weather, out = {}) {
  const w = weather || {}, th = WIND.thermal * thermalAt(minuteOfDay(total)) * (1 - 0.75 * (w.overcast || 0)) * (1 - (w.storm || 0));
  const big = WIND.strong * Math.pow(w.wind ?? 0.2, 1.6), speed = Math.max(WIND.night, Math.max(th, big) + 0.35 * Math.min(th, big));
  out.speed = speed; out.thermal = th; out.dir = WIND.from + Math.PI; // (the bearing it blows to: 0 north, a quarter turn east)
  out.x = Math.sin(out.dir) * speed; out.z = -Math.cos(out.dir) * speed;
  return out;
}
const SPAN = 1500, wrap = (v, n) => ((v % n) + n) % n;
/** The gust patch `i` at the time t (s): { x, z, r, k: how strong now } */
export function gustPatch(i, t, wind, out = {}) {
  const ux = wind.x / wind.speed, uz = wind.z / wind.speed, v = wind.speed * 0.8 + 1, seed = i * 0.618034;
  const along = wrap(seed * SPAN * 1.7 + v * t, SPAN) - SPAN / 2, across = ((seed * 7.13) % 1 - 0.5) * 760;
  out.x = 1660 + ux * along + uz * across; out.z = -2720 + uz * along - ux * across;
  out.r = WIND.gustR * (0.75 + 0.5 * ((seed * 3.7) % 1));
  out.k = 0.75 + 0.25 * Math.sin(t * 0.3 + i * 2);
  return out;
}
const _g = {};
/** The wind at (x, z) and the time t: the steady one, wavering, stronger in the patches: { x, z, speed, gust 0 … 1 } */
export function windHere(x, z, t, wind, out = {}) {
  let g = 0;
  for (let i = 0; i < WIND.gusts; i++) { const p = gustPatch(i, t, wind, _g), d = Math.hypot((x - p.x), (z - p.z)) / p.r; if (d < 1) g = Math.max(g, p.k * smooth(1 - d)); }
  const a = WIND.veer * (Math.sin(t * 0.09 + x * 0.004) * 0.7 + Math.sin(t * 0.23) * 0.3), k = 1 + 0.07 * Math.sin(t * 0.5) + 0.05 * Math.sin(t * 1.3 + 1) + WIND.gust * g;
  const c = Math.cos(a), s = Math.sin(a);
  out.x = (wind.x * c - wind.z * s) * k; out.z = (wind.x * s + wind.z * c) * k; out.speed = wind.speed * k; out.gust = g;
  return out;
}
export const beaufort = (v) => { const L = [0.3, 1.6, 3.4, 5.5, 8, 10.8, 13.9, 17.2]; let b = 0; while (b < L.length && v >= L[b]) b++; return b; };
/** Is there sailing now? Not while a thunderstorm is over the lake: the storm lamp turns */
export const stormWarning = (weather) => (weather?.storm || 0) > 0.35;
