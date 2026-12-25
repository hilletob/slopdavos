import { linePoint, makeLine } from './missions-data-sport.js';
import { msg } from './messages.js';

// js/missions-data-tourdesuisse.js
// The last kilometres of a stage of the Tour de Suisse (js/missions-data.js spreads TOUR_MISSIONS into MISSIONS;
// js/missions-tourdesuisse.js has the runtime, js/event-tour.js the finish it leads to). No three.js and no DOM in here
// (tests/missions-tourdesuisse.test.mjs rides it with bots).
//
// Five riders are away, the player among them: down the Flüela road into Davos Dorf, along the Promenade to Platz, down the
// Guggerbachstrasse and up the Talstrasse to the line. Behind them the field, a little quicker than five can be.
//   the wind    whoever rides in front pays for it, behind a wheel it costs half. The five take turns: a rider pulls, swings
//               off, falls back to the last wheel. Whoever never pulls saves strength, but the five get slower (and say so)
//   the strength  one bar. Pedalling in front drains it slowly, an attack (held) within seconds; behind a wheel or rolling
//               it comes back. Empty, the legs give out until a little of it is back
//   the descent  the tyres hold a turn only so fast: from the outside to the inside of the bend more, bent low over the bars
//               less. Too fast: it carries one outwards, off the road, onto the ground
//   the field   its lead is counted in seconds; caught, one is one of fifty
//   the sprint  the bar lasts for some 300 m, from the last bend: who goes too early is passed again, who goes too late does not get past
// Points for the place, for the lead over the field, for turns pulled and bends taken well.
//
// The way is the mapped roads' (OSM, js/davos-geodata.js), its heights the game's ground. The riders, their teams and all
// figures for power are made up, of the size a racing cyclist has.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, k) => a + (b - a) * k;
export const TDS_ID = 'tour-de-suisse';

// --- The way: the roads' middle from above the Flüelastrasse's first houses to past the line; [from s, the road's width]; every 40 m the height ---
const NODES = [
  3329.9, -1468.7, 3275.8, -1475.8, 3261.2, -1475.8, 3254.1, -1474.8, 3245.5, -1473.2, 3241.2, -1472.2, 3220, -1465, 3206.4, -1461.9, 3197.7, -1460.9, 3190.2, -1460.6, 3181.6, -1460.7, 3175.5,
  -1461.4, 3166.7, -1463.3, 3159.7, -1465.3, 3137.1, -1473.1, 3124.9, -1476.2, 3117.2, -1477.2, 3086, -1479.6, 3056.3, -1483.2, 3030.5, -1488.1, 3020.2, -1490.7, 2986.2, -1501.4, 2977.2,
  -1503.4, 2969.5, -1504.6, 2960.3, -1505.1, 2951.1, -1504.9, 2946.5, -1504.4, 2927.3, -1501.3, 2881.4, -1492.2, 2873.3, -1490.9, 2856.4, -1489, 2844.8, -1488, 2821.2, -1487.1, 2800.6, -1487.5,
  2785.5, -1488.5, 2770.8, -1489.9, 2726.4, -1496.4, 2714.7, -1498.5, 2692.5, -1503.9, 2676.7, -1508.9, 2664.2, -1513.5, 2645.2, -1522.1, 2604, -1543.8, 2568, -1564.5, 2525.1, -1593.5, 2496,
  -1612.5, 2483.1, -1619.9, 2476.6, -1623.1, 2454.3, -1632.4, 2396.1, -1655.7, 2381.7, -1660, 2377.6, -1660.9, 2365.8, -1662.8, 2279.2, -1667, 2270.1, -1668, 2263, -1669.5, 2258.5, -1670.7,
  2252, -1673, 2248.1, -1674.7, 2236, -1681.3, 2181.5, -1719.5, 2173.8, -1724.2, 2162.7, -1729.4, 2157.4, -1731.1, 2026.9, -1764.9, 2009.4, -1768.2, 1996.6, -1769.2, 1733.2, -1765, 1715.1,
  -1765.4, 1692.1, -1766.9, 1658.8, -1771.2, 1640.1, -1774.8, 1565.7, -1793, 1387.3, -1841, 1361.9, -1845.4, 1293.3, -1848.2, 1284.3, -1847.7, 1273.5, -1846.1, 1252.8, -1840.4, 1176.7, -1815,
  1101.8, -1788.8, 1070.6, -1774.9, 1036.6, -1760.8, 1033.3, -1759.6, 1029.9, -1758.7, 1026.4, -1758, 1024.4, -1757.8, 1021.3, -1758.7, 1018.5, -1760.2, 1007.4, -1746.3, 971.5, -1703.5, 916.3,
  -1642.7, 901, -1625.1, 888.5, -1610.1, 832.4, -1538.5, 792.8, -1487.3, 785.2, -1476.9, 781.9, -1473.3, 777.9, -1470.6, 772.7, -1468.1, 768.5, -1467.7, 762.9, -1468, 760.2, -1468.6, 755.6,
  -1470.4, 751.9, -1472.7, 735.2, -1484.7, 732, -1486.3, 730.8, -1486.7, 728, -1487.4, 725.1, -1487.8, 722.2, -1488, 719.3, -1487.8, 716.5, -1487.3, 709.9, -1484.6, 690, -1458.8, 668.4,
  -1426.3, 642.7, -1390.1, 630.1, -1371.3, 628.6, -1368.8, 618.8, -1348.2, 608.4, -1325.1, 594.2, -1287.6, 590.8, -1277.8, 578.6, -1217.6, 577, -1205.8, 558.6, -1101.5, 553.1, -1071.4, 544.3,
  -1029, 533.9, -985.5, 515.2, -915.3, 501.9, -871.9, 493.9, -841.5, 491, -831.8, 489.3, -827.1, 485.4, -818.5, 479.5, -807.9, 471.1, -795.7, 462.4, -785.4, 459.8, -783, 437.7, -764.3, 420.2,
  -749, 312.5, -658.2, 304.1, -652.2, 298.4, -649.1, 294.8, -647.6, 290.1, -646.1, 280.4, -643.5, 269.4, -642.7, 206.1, -640.6, 86, -635.7, -20.6, -631.6, -60.6, -629.5, -70.9, -628.5, -93.1,
  -623.3, -105.3, -619.3, -122.3, -611.6, -134.9, -604.9, -144.2, -598.9, -152.1, -592.5, -154.4, -590.4, -158.8, -585.8, -163.3, -579.3, -177.1, -554.3, -180.4, -548.9, -182.9, -545.3, -186,
  -542, -192.2, -536.5, -197.5, -533, -244.4, -506.9, -274, -489.6, -289.3, -477.8, -291.8, -475.3, -370.5, -390.6, -390.9, -370.1, -430.3, -326.4, -452.7, -302.5, -471.9, -281.5, -477.2,
  -276.5, -480.1, -273.9, -487.9, -268.7, -491.3, -266.8, -494.9, -265.1, -515.2, -257.4, -518.8, -255.8, -522.3, -253.8, -525.7, -251.7, -532.9, -245.9, -535.5, -243.6, -537.9, -241.1, -540.1,
  -238.4, -543.7, -233.1, -545.5, -229.6, -547, -226, -560.4, -187.8, -573.9, -137.5, -581, -114.5, -607.1, -23.7, -619.3, 20.3, -620.5, 25.7, -570, 45.9, -550.3, 52.6, -546.2, 53.7, -529,
  59.6, -514.3, 65.4, -509.8, 67.7, -505.8, 70.6, -493.1, 81.4, -470.8, 100.9, -454.5, 114.2, -444.2, 120.8, -431.5, 127.2, -427.6, 128.6, -422.3, 121, -396.1, 77.2, -353.6, 10, -328.8, -22,
  -310.3, -42.8, -292.8, -62, -256.7, -100.3, -206.7, -152.6, -181.1, -180.8, -143.7, -221.1, -127.6, -237.8, -105.1, -260.6
];
const WIDTHS = [[0, 10], [2319, 8], [2792, 6.5], [5096, 6], [5318, 6.5]];
const HEIGHTS = [
  117, 114.9, 112.6, 110.1, 107.7, 105.4, 102.9, 100.6, 98.1, 95.8, 93.5, 91.1, 88.7, 86.4, 84, 81.7, 79.3, 76.8, 74.1, 71.6, 69.1, 66.7, 64.4, 62, 59.6, 57.1, 54.7, 52.2, 49.5, 46.7, 43.7,
  40.6, 37.3, 33.9, 30.5, 27.3, 24.1, 21.5, 19.4, 18.1, 17.2, 16.2, 15.1, 14.1, 12.9, 12.3, 11.6, 10.6, 9.7, 8.8, 8, 7, 6.2, 5.5, 4.7, 4.1, 3.6, 3.1, 2.6, 2.4, 2.1, 2.3, 2.6, 1.7, 1.4, 1.3,
  1.4, 1.5, 1.2, 0.5, 0.1, 0.2, -0.9, -2.4, -3.3, -3.4, -3.6, -3.8, -3.6, -2.9, -1.3, -0.4, 0.9, 2, 3.1, 3.5, 4.1, 4.3, 4.2, 4.5, 4.1, 3.5, 2.5, 1.7, 0.9, 0.1, -0.6, -1.4, -2.1, -3, -3.7, -4.3,
  -5.1, -5.6, -6, -6.8, -6.8, -6.6, -6.6, -6.1, -5.7, -4.7, -3.5, -4.4, -4.7, -4.5, -4.3, -4.1, -3.9, -3.3, -3.2, -3, -3.3, -2.4, -2.1, -1.8, -1.6, -1.4, -3.3, -7.2, -10.6, -13.7, -16.7, -20.2,
  -20.8, -21.3, -21.5, -21.5, -21.5, -21.4, -21.3, -21.1, -21, -20.9, -20.7, -20.5
];

/** The way, a point every STEP metres, the corners of the mapping rounded off: x, z, the direction, the bend (1/m, + to the left), half the
 *  width there is to ride on, the grade (rise over run), where the best line lies (m to the left of the middle) */
const STEP = 4;
export const WAY = (() => {
  const line = makeLine(NODES), n = Math.floor(line.length / STEP) + 1, p = Array.from({ length: n }, (_, i) => { const q = linePoint(line, i * STEP); return [q.x, q.z]; });
  for (let k = 0; k < 5; k++) { const o = p.map((q) => q.slice()); for (let i = 1; i < n - 1; i++) for (const a of [0, 1]) p[i][a] = (o[i - 1][a] + 2 * o[i][a] + o[i + 1][a]) / 4; }
  const way = makeLine(p.flat()), m = Math.floor(way.length / STEP) + 1, W = { line: way, length: way.length, n: m, k: new Float32Array(m), half: new Float32Array(m), grade: new Float32Array(m), best: new Float32Array(m), yaw: new Float32Array(m) };
  const width = (s) => WIDTHS.reduce((w, [from, v]) => (s >= from ? v : w), WIDTHS[0][1]);
  const height = (s) => { const i = clamp(s / 40, 0, HEIGHTS.length - 1.001), j = Math.floor(i); return lerp(HEIGHTS[j], HEIGHTS[j + 1], i - j); };
  for (let i = 0; i < m; i++) { const a = linePoint(way, i * STEP - 4), b = linePoint(way, i * STEP + 4); W.yaw[i] = Math.atan2(b.x - a.x, b.z - a.z); }
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), mean = (f, i, r) => { let t = 0, c = 0; for (let j = Math.max(0, i - r); j <= Math.min(m - 1, i + r); j++) { t += f(j); c++; } return t / c; };
  const raw = (i) => wrap(W.yaw[Math.min(m - 1, i + 1)] - W.yaw[Math.max(0, i - 1)]) / (2 * STEP);
  for (let i = 0; i < m; i++) {
    const s = i * STEP;
    W.k[i] = mean(raw, i, 1);
    W.half[i] = mean((j) => width(j * STEP), i, 5) / 2 - 0.75;
    W.grade[i] = (height(s + 30) - height(s - 30)) / 60;
  }
  // the best line: inside where it bends most, outside before and after
  for (let i = 0; i < m; i++) W.best[i] = Math.tanh(70 * (mean((j) => W.k[j], i, 3) - 1.25 * mean((j) => W.k[j], i, 13))) * W.half[i] * 0.8;
  return W;
})();
const read = (a, s) => { const i = clamp(s / STEP, 0, a.length - 1.001), j = Math.floor(i); return a[j] + (a[j + 1] - a[j]) * (i - j); };
export const bendAt = (s) => read(WAY.k, s), halfAt = (s) => read(WAY.half, s), gradeAt = (s) => read(WAY.grade, s), bestAt = (s) => read(WAY.best, s);
/** The point of the world at s, `off` m to the left of the middle: { x, z, yaw } */
export function wayPoint(s, off = 0, out = {}) {
  const i = clamp(s / STEP, 0, WAY.n - 1.001), j = Math.floor(i), t = i - j, d = Math.atan2(Math.sin(WAY.yaw[j + 1] - WAY.yaw[j]), Math.cos(WAY.yaw[j + 1] - WAY.yaw[j]));
  const p = linePoint(WAY.line, s, out), yaw = WAY.yaw[j] + d * t;
  out.x = p.x + Math.cos(yaw) * off; out.z = p.z - Math.sin(yaw) * off; out.yaw = yaw;
  return out;
}
/** s of the point of the way nearest to (x, z) */
function nearest(x, z) { let best = 0, d = Infinity; for (let s = 0; s < WAY.length; s += 1) { const p = linePoint(WAY.line, s), q = Math.hypot(p.x - x, p.z - z); if (q < d) { d = q; best = s; } } return best; }
export const LINE_S = nearest(-210, -149.15); // (js/event-tour.js FINISH)
export const START_S = 150;
/** The race's time on the clock over the finish (js/event-tour.js), s: null while nobody rides it; how long the stage has been under way at the start */
export const raceClock = { at: null };
export const RACE_BEFORE = 3 * 3600 + 6 * 60;

export const TDS = {
  m: 78, roll: 3.06, drag: 0.117, tuck: 0.72, shelter: 0.5, // kg; N; N per (m/s)²; bent low; the share of the wind a wheel takes away
  lively: 1.6, brake: 5.2, // (quicker off the mark than a real bike)
  steady: 300, bar: 10000, back: 1.35, // W one can ride all day; J in the bar; how much quicker it comes back
  tempo: 420, follow: 620, attack: 1040, spin: 21, // W pedalling alone; at most behind a wheel; attacking; m/s from which the legs no longer keep up
  empty: 0.5, again: 0.14, // the share of `steady` with the bar empty, until this much is back
  grip: 5.1, line: 1.5, low: 1.35, // m/s² the tyres hold; more of it on the best line; less bent low
  gap: 2.35, wheel: 9, wide: 0.95, // m from bike to bike in a line; how far back and to the side a wheel shelters
  across: [3.3, 1.8], // m/s to the side with the bars hard over; bent low
  verge: 2.4, crash: 3.2, // s beside the road until one falls; s on the ground
  lead: 31, // s the field is behind at the start
  points: { place: [6000, 4200, 3500, 2900, 2400], field: 600, second: 45, most: 20, turn: 90, turns: 6, bend: 60 },
  turnS: 6, limitS: 720
};
/** Those who are away with the player (js/event-tour.js has the coaches of their teams): the sprint's W and where it begins, how strong they still are */
export const RIDERS = [
  { name: 'Beat Wadenbeiss', team: 'Gipfeli-Express', sprint: 840, from: 265, steady: 312, colour: 0xe98a2d, bike: 0x7a3f14, bends: 1 },
  { name: 'Gino Volata', team: 'Gelato Volante', sprint: 940, from: 175, steady: 286, colour: 0xf1f2f0, bike: 0x1f8f6a, bends: 0.97 },
  { name: 'Joost Tegenwind', team: 'Polder Pannenkoek', sprint: 820, from: 230, steady: 316, colour: 0x1b5fa8, bike: 0xf27a1a, bends: 0.94 },
  { name: 'Pepe Bajada', team: 'Churros Cumbre', sprint: 865, from: 205, steady: 296, colour: 0xc3202b, bike: 0x17181a, bends: 1.06 }
];
/** The bends that count, from the way: { s0, s1, k (the tightest), side } */
export const BENDS = (() => {
  const out = [];
  let b = null;
  for (let s = START_S + 60; s < LINE_S - 20; s += STEP) {
    const k = bendAt(s);
    if (Math.abs(k) > 0.0085) { if (!b || Math.sign(k) !== b.side || s - b.s1 > 30) out.push((b = { s0: s, s1: s, k, side: Math.sign(k) })); b.s1 = s; if (Math.abs(k) > Math.abs(b.k)) b.k = k; }
  }
  return out.filter((q) => Math.abs(q.k) > 0.0105).map((q) => ({ ...q, v: Math.sqrt((TDS.grip + TDS.line * 0.75) / Math.abs(q.k)) }));
})();
// How fast the others take every metre of the way: the bends, and braking in time for them
const PACE = (() => {
  const v = new Float32Array(WAY.n);
  for (let i = WAY.n - 1; i >= 0; i--) { const k = Math.abs(WAY.k[i]), own = k > 0.002 ? Math.sqrt(5.5 / k) : 40; v[i] = i === WAY.n - 1 ? own : Math.min(own, Math.sqrt(v[i + 1] ** 2 + 2 * 3.1 * STEP)); }
  return v;
})();
export const safeAt = (s) => read(PACE, s);

// --- The race -----------------------------------------------------------------------------------------------------------------------------
const seeded = (seed) => { let s = seed | 0 || 1; return () => { s = Math.imul(s ^ (s >>> 15), 2246822519) + 1 | 0; s ^= s << 13; return (s >>> 0) / 4294967296; }; };
const rider = (i, s, off, extra) => ({ i, s, off, v: 15, u: 0, w: 1, blown: false, P: 0, a: 0, shelter: 0, tuck: false, up: false, brake: 0, mode: 'group', lead: 0, swing: 0, fin: null, slip: 0, ...extra });

export function createRace(seed = 1) {
  const rand = seeded(seed * 7919 + 13), order = [0, 1, 2, 3].sort(() => rand() - 0.5);
  const others = RIDERS.map((r, i) => rider(i, 0, 0, { ...r, steady: r.steady * (0.98 + rand() * 0.04), sprint: r.sprint * (0.98 + rand() * 0.04), from: r.from * (0.93 + rand() * 0.14), turn: 9 + rand() * 5, w: 0.92, bar: 15000 }));
  order.forEach((k, n) => { others[k].s = START_S + 9 - (n + (n > 1 ? 1 : 0)) * TDS.gap; });
  const me = rider('me', START_S + 9 - 2 * TDS.gap, 0, { steady: TDS.steady, turn: 0, away: 0, down: 0 });
  // (two of them try it alone, where and who the day decides)
  const tries = [{ who: rand() < 0.5 ? 2 : 0, at: 2150 + rand() * 500, done: false }, { who: rand() < 0.6 ? 3 : 2, at: 620 + rand() * 140, done: false }];
  return {
    t: 0, me, others, all: [me, ...others], tries, rand,
    field: START_S - TDS.lead * 15, fieldV: 15, gapS: TDS.lead, caught: false,
    work: 0, turns: 0, coop: 1, slow: 0, nag: 25,
    bends: BENDS.map(() => ({ seen: false, over: 0, line: 0, n: 0, done: false, good: false })), clean: 0,
    events: [], place: null, bonus: 0, points: 0, done: false, after: 0
  };
}
const say = (g, e) => g.events.push(e);
export const toGo = (g) => LINE_S - g.me.s;

/** How much of the wind rider r is spared (0..1): the nearest wheel ahead, or the field about him */
function shelterOf(g, r) {
  let best = 0;
  for (const o of g.all) {
    const d = o.s - r.s, x = Math.abs(o.off - r.off);
    if (o === r || o.down > 0 || d < 1.4 || d > TDS.wheel || x > TDS.wide) continue;
    best = Math.max(best, (1 - clamp((d - 2.8) / (TDS.wheel - 2.8), 0, 1)) * (1 - clamp((x - 0.35) / (TDS.wide - 0.35), 0, 1)));
  }
  if (g.field - r.s > 0.5) best = Math.max(best, clamp((g.field - r.s) / 3, 0, 1));
  return best;
}
const wind = (r) => TDS.drag * (r.tuck ? TDS.tuck : 1) * (1 - TDS.shelter * r.shelter);
/** The power that holds the speed v (with an acceleration a) */
const powerFor = (r, v, a = 0) => (wind(r) * v * v + TDS.roll + TDS.m * (9.81 * gradeAt(r.s) + a / TDS.lively)) * v;
/** One step of a bike along the way with the power P */
function roll(r, P, dt) {
  const spin = clamp(1 - (r.v - TDS.spin) / 4, 0, 1);
  P *= spin;
  if (r.blown) P = Math.min(P, r.steady * TDS.empty);
  r.P = P;
  const a = ((P / Math.max(r.v, 3.2) - wind(r) * r.v * r.v - TDS.roll) / TDS.m - 9.81 * gradeAt(r.s)) * TDS.lively - r.brake * TDS.brake;
  r.a = a; r.v = Math.max(0, r.v + a * dt);
  const over = P - r.steady;
  r.w = clamp(r.w - (over > 0 ? over : over * TDS.back) * dt / (r.bar || TDS.bar), 0, 1);
  if (r.w <= 0) r.blown = true; else if (r.blown && r.w >= TDS.again) r.blown = false;
}
/** What the way asks of the tyres at s, off, v; what they hold */
export const asked = (s, _off, v) => v * v * Math.abs(bendAt(s)); // (the best line, cut through the bend, is no tighter than the road's middle)
export const onLine = (s, off) => 1 - clamp((Math.abs(off - bestAt(s)) - 0.5) / 2.2, 0, 1);
export const held = (s, off, tuck) => TDS.grip + TDS.line * onLine(s, off) - (tuck ? TDS.low : 0);

// --- The others ---------------------------------------------------------------------------------------------------------------------------
/** The riders in one line with the first of them: from the front, those less than 11 m behind the one before */
export function lineOf(g) {
  const list = g.all.filter((r) => r.fin === null && !r.swing && !(r.down > 0) && r.mode === 'group' && r.s > g.field + 0.5).sort((a, b) => b.s - a.s);
  return list;
}
const pace = (g, r) => lerp(290, 440, g.coop) + (r.steady - 300) * 0.8;
function other(g, r, dt) {
  const left = LINE_S - r.s, line = g.line, at = line.indexOf(r), G = TDS.gap;
  r.shelter = shelterOf(g, r); r.brake = 0; r.up = false; r.tuck = false;
  let P = 0, want = r.off, limit = safeAt(r.s + 2) * r.bends;
  if (r.fin !== null) { r.v += (Math.max(3, 11 - (r.s - LINE_S) * 0.2) - r.v) * dt * 0.8; r.s += r.v * dt; r.up = false; return; }
  if (left < r.from && r.mode !== 'sprint') { r.mode = 'sprint'; r.swing = 0; r.lane = (r.i % 2 ? 1 : -1) * (0.5 + (r.i % 3) * 0.75); say(g, { kind: 'sprint', who: r.i }); }
  const swept = r.s < g.field - 1 && left > 60;
  if (r.mode === 'sprint') {
    P = r.sprint * (0.72 + 0.28 * Math.min(1, r.w / 0.3)); r.up = !r.blown; want = clamp(r.lane, -halfAt(r.s) + 0.3, halfAt(r.s) - 0.3);
  } else if (swept) { // (in the field: with it)
    r.v += (g.fieldV - r.v) * dt * 2; r.s += r.v * dt; P = 260; r.P = P; r.w = Math.min(1, r.w + dt * 0.004); r.off += (clamp(r.off, -2, 2) - r.off) * dt; return;
  } else if (r.mode === 'away') {
    P = r.burst > 0 ? 900 : 440; r.up = r.burst > 0 && !r.blown; r.burst -= dt; want = bestAt(r.s) * 0.8;
    // (back with the others once they are on his wheel)
    const next = g.all.find((o) => o !== r && o.fin === null && o.s < r.s && r.s - o.s < 4);
    if (r.burst < -3 && next) { r.mode = 'group'; r.lead = r.turn; say(g, { kind: 'back', who: r.i }); }
  } else if (r.swing) {
    // off the front, beside the line, to its last wheel
    const last = line[line.length - 1];
    want = clamp(r.side * 1.55 + (last ? last.off : 0) * 0.5, -halfAt(r.s), halfAt(r.s));
    const v = (last?.v ?? r.v) - 1.6; P = clamp(powerFor(r, v, (v - r.v) * 1.2), 0, 300); if (r.v > v + 0.3) r.brake = clamp((r.v - v) * 0.25, 0, 0.5);
    if (!last || r.s < last.s - G * 0.7) { r.swing = 0; r.lead = 0; }
  } else if (at === 0) {
    r.lead += dt; want = bestAt(r.s) * 0.75;
    const chase = g.others.some((o) => o.mode === 'away' && o.s > r.s && o.s - r.s < 160);
    P = pace(g, r) + (chase ? 90 : 0); if (line[1] && !chase && left > 700) { const d = r.s - line[1].s; if (d > 4.5 && d < 60) { P *= clamp(1.25 - d / 18, 0.25, 1); if (d > 9 && r.v > line[1].v) r.brake = 0.2; } } r.tuck = gradeAt(r.s) < -0.045 && Math.abs(bendAt(r.s + 25)) < 0.004;
    if ((r.lead > r.turn || (r.blown || r.w < 0.12) && r.lead > 1) && line[1] && r.s - line[1].s < 6 && left > 420 && Math.abs(bendAt(r.s + 30)) < 0.008) { r.swing = 1; r.side = want > 0.2 ? -1 : want < -0.2 ? 1 : g.rand() < 0.5 ? 1 : -1; r.turn = 9 + g.rand() * 5; say(g, { kind: 'swing', who: r.i, next: line[1] === g.me }); }
  } else {
    // behind a wheel; past the player who has let the wheel before him go
    let front = line[at - 1];
    const pass = front === g.me && g.slow > 1.6;
    if (pass) { r.past ||= g.me.off > 0 ? -1.35 : 1.35; want = clamp(g.me.off + r.past, -halfAt(r.s), halfAt(r.s)); front = line[at - 2] || null; }
    else { r.past = 0; if (front) want = front.off; }
    if (front && front.s - r.s < 40) { const d = front.s - r.s - G, a = clamp(d * 0.9 + (front.v - r.v) * 1.7, -4, 2.2); P = clamp(powerFor(r, r.v, a), 0, TDS.follow); if (a < -0.4 && P <= 0) r.brake = clamp(-a / TDS.brake, 0, 0.8); }
    else P = pace(g, r) + (pass ? 130 : 60);
    // (a gap opens before him: he goes past whoever lets it open, and closes it)
    if (front && !pass && front.s - r.s > 5.5 && front.s - r.s < 130 && r.w > 0.2) P = Math.max(P, 640);
  }
  if (r.v > limit) { r.brake = Math.max(r.brake, clamp((r.v - limit) * 0.7, 0, 0.85)); P = 0; }
  // nobody rides into the one before him
  for (const o of g.all) if (o !== r && o.fin === null && !(o.down > 0)) { const d = o.s - r.s, x = o.off - r.off; if (d > 0 && d < 2 && Math.abs(x) < 0.55 && r.v > o.v) { r.brake = Math.max(r.brake, 0.5); P = Math.min(P, 150); if (r.mode === 'sprint' || r.mode === 'away') want = r.off - (x || 0.1) * 3; } else if (Math.abs(d) < 1.8 && Math.abs(x) < 0.62) want = r.off - (Math.sign(x) || 1) * 0.6; }
  roll(r, P, dt);
  const h = halfAt(r.s), u = clamp((clamp(want, -h, h) - r.off) * 1.7, -1.7, 1.7);
  r.u += (u - r.u) * Math.min(1, dt * 5); r.off += r.u * dt; r.s += r.v * dt;
}

// --- The player -----------------------------------------------------------------------------------------------------------------------------
/** input: { pedal: 0..1, attack, tuck, brake: 0..1, steer: -1 (right) .. 1 (left) } */
function player(g, input, dt) {
  const r = g.me;
  if (r.down > 0) { r.down -= dt; r.v = 0; r.slip = 0; if (r.down <= 0) { r.down = 0; r.v = 4; r.off = clamp(r.off, -halfAt(r.s) + 0.8, halfAt(r.s) - 0.8); say(g, { kind: 'up' }); } return; }
  if (r.fin !== null) { r.v += (4 - r.v) * dt * 0.5; r.s += r.v * dt; r.off += (0 - r.off) * dt * 0.4; r.up = false; r.tuck = false; r.P = 0; r.a = -0.5; return; }
  r.shelter = shelterOf(g, r); r.brake = input.brake || 0; r.up = !!input.attack && !r.blown && !r.brake; r.tuck = !!input.tuck && !r.up;
  const front = g.all.filter((o) => o !== r && o.s > r.s + 1 && o.s - r.s < 7 && Math.abs(o.off - r.off) < 0.8 && !(o.down > 0) && !o.swing).sort((a, b) => a.s - b.s)[0];
  let P = 0;
  if (r.brake) P = 0;
  else if (r.up) P = TDS.attack * (0.68 + 0.32 * Math.min(1, r.w / 0.3));
  else if (input.pedal > 0) {
    P = TDS.tempo * input.pedal;
    // (on a wheel the legs find its pace by themselves)
    if (front) { const a = clamp((front.s - r.s - TDS.gap) * 0.9 + (front.v - r.v) * 1.7, -3, 1.6); P = clamp(powerFor(r, r.v, a), 0, TDS.follow * input.pedal); if (P <= 0 && a < -0.6) r.brake = clamp(-a / TDS.brake, 0, 0.5); }
    if (r.tuck) P = Math.min(P, 250);
  }
  roll(r, P, dt);
  // the way across the road: the bars, the wheel ahead that draws one in, the bend that carries one out
  const k = bendAt(r.s), h = halfAt(r.s), need = asked(r.s, r.off, r.v), grip = held(r.s, r.off, r.tuck), out = -Math.sign(k), over = need - grip, steer = clamp(input.steer || 0, -1, 1);
  let u = steer * (r.tuck ? TDS.across[1] : TDS.across[0]) * clamp(r.v / 6, 0.2, 1);
  if (Math.abs(steer) < 0.15 && front && front.s - r.s < 5) u += clamp((front.off - r.off) * 1.2, -0.7, 0.7);
  if (need > 1.2) u += out * Math.min(0.75, need * 0.11);
  r.slip = clamp((need / grip - 0.82) / 0.35, 0, 1);
  if (Math.abs(r.off) > h && Math.abs(steer) < 0.15) u -= Math.sign(r.off) * 1.6; // (back onto the road by oneself)
  if (over > 0) { u += out * Math.min(5, over * 1.5); r.v = Math.max(3, r.v - over * 0.55 * dt); }
  r.u += (u - r.u) * Math.min(1, dt * 9); r.off += r.u * dt;
  // the edge of the road: the verge, the kerb; too far or too fast over it, and down he goes
  const beyond = Math.abs(r.off) - h;
  if (beyond > 0) {
    r.v = Math.max(3, r.v - (2.5 + beyond * 7) * dt); r.away += dt;
    if (!r.rough) { r.rough = true; say(g, { kind: 'edge' }); }
    if (beyond > 0.55 && (over > 2.2 || Math.abs(r.u) > 4.2) || r.away > TDS.verge && beyond > 0.6) { r.down = TDS.crash; r.v = 0; r.away = 0; r.w = Math.max(0, r.w - 0.12); g.crashes = (g.crashes || 0) + 1; say(g, { kind: 'crash' }); }
    r.off = Math.sign(r.off) * (h + Math.min(beyond, 0.75));
    if (steer * Math.sign(r.off) >= 0) r.u *= 1 - Math.min(1, dt * 3);
  } else { r.away = Math.max(0, r.away - dt); r.rough = false; }
  // wheels and shoulders
  for (const o of g.all) if (o !== r) {
    const d = o.s - r.s, x = r.off - o.off;
    if (d > 0 && d < 1.85 && Math.abs(x) < 0.5 && r.v > o.v) { const hit = r.v - o.v; r.v = Math.max(0, o.v - 0.2); if (hit > 1.4) { r.w = Math.max(0, r.w - 0.03); say(g, { kind: 'touch' }); } }
    else if (Math.abs(d) < 1.7 && Math.abs(x) < 0.6) { const p = (0.6 - Math.abs(x)) * (Math.sign(x) || 1); r.off += p * 0.5 * Math.min(1, dt * 12); o.off -= p * 0.5 * Math.min(1, dt * 12); }
  }
  r.s += r.v * dt;
}

/** The bends that count: how one came through each */
function judge(g) {
  const r = g.me;
  BENDS.forEach((b, i) => {
    const q = g.bends[i];
    if (q.done || r.s < b.s0 - 8) return;
    if (r.s <= b.s1 + 6) { q.n++; q.line += onLine(r.s, r.off); q.over = Math.max(q.over, asked(r.s, r.off, r.v) - held(r.s, r.off, r.tuck), r.rough ? 1 : 0); q.v = Math.max(q.v || 0, r.v); if (r.down > 0) q.over = 9; return; }
    q.done = true;
    // (well taken: not too fast, near the line, and no slower than need be)
    if (q.n && q.over <= 0 && q.line / q.n > 0.45) { q.good = true; g.clean++; say(g, { kind: 'bend', points: TDS.points.bend }); }
  });
}

/** One step (at most 1/30 s) */
export function stepRace(g, input, dt) {
  if (g.done || !(dt > 0)) return g;
  g.t += dt;
  const me = g.me;
  g.line = lineOf(g);
  const first = g.line[0], behind = g.line[1];
  // the player's turn in front: counted while somebody sits on his wheel
  const pulls = first === me && behind && me.s - behind.s < 8 && me.mode === 'group';
  if (pulls) { me.lead += dt; g.work += dt; const want = pace(g, me) * 0.86; g.slow = me.P < want && me.v < safeAt(me.s) - 1 && gradeAt(me.s) > -0.035 ? g.slow + dt : Math.max(0, g.slow - dt * 2); if (me.lead >= TDS.turnS && !me.told) { me.told = true; say(g, { kind: 'enough' }); } }
  else if (first !== me) {
    if (me.lead >= TDS.turnS) { g.turns++; say(g, { kind: 'turn', points: g.turns <= TDS.points.turns ? TDS.points.turn : 0 }); }
    me.lead = 0; me.told = false; g.slow = 0;
  }
  g.coop += (clamp((g.work + 9) / (g.t * 0.15 + 9), 0, 1) - g.coop) * Math.min(1, dt * 0.5);
  if (!g.caught && toGo(g) > 500 && g.coop < 0.62 && first !== me && (g.nag -= dt) <= 0) { g.nag = 24; say(g, { kind: 'nag', who: g.others.indexOf(first) }); }
  // somebody tries it alone
  for (const a of g.tries) if (!a.done && toGo(g) < a.at) { a.done = true; const r = g.others[a.who]; if (r.mode === 'group' && r.s > g.field + 3 && r.w > 0.35 && me.s - r.s < 40) { r.mode = 'away'; r.burst = 6.5; r.swing = 0; r.off += 0.4; say(g, { kind: 'attack', who: a.who }); } }
  player(g, input, dt);
  for (const r of g.others) other(g, r, dt);
  // the field: quicker than the five, a little less so once it has them before its eyes; at the end it sprints too
  const head = Math.max(me.fin === null ? me.s : -1e9, ...g.others.filter((r) => r.fin === null).map((r) => r.s)), sight = clamp((head - g.field) / 260, 0, 1), left = LINE_S - g.field;
  const P = left < 230 ? 800 : lerp(455, 575, sight), v = Math.cbrt(P / TDS.drag), goal = Math.min(safeAt(g.field) * 0.98, v * clamp(1 - gradeAt(g.field) * 4.4, 0.6, 1.5) * 0.94, 23);
  g.fieldV += clamp(goal - g.fieldV, -3.2 * dt, 1.1 * dt); g.field += g.fieldV * dt;
  g.gapS = (me.s - g.field) / Math.max(6, g.fieldV);
  if (!g.caught && me.fin === null && g.field > me.s - 1) { g.caught = true; say(g, { kind: 'caught' }); }
  else if (g.caught && me.fin === null && me.s > g.field + 8) g.caught = false;
  judge(g);
  // over the line
  for (const r of g.all) if (r.fin === null && r.s >= LINE_S) {
    r.fin = g.t - (r.s - LINE_S) / Math.max(1, r.v);
    if (r !== me) { if (me.fin === null) say(g, { kind: 'home', who: r.i }); continue; }
    settle(g);
  }
  // (the broom wagon: hopelessly behind the field)
  if ((g.gapS < -75 || g.t > TDS.limitS) && me.fin === null) { g.swept = true; me.fin = g.t; settle(g); g.done = true; }
  if (me.fin !== null) { g.after += dt; if (g.after > 4.5) g.done = true; }
  return g;
}
/** The place and the points, as the player crosses the line */
function settle(g) {
  const me = g.me, before = g.others.filter((r) => r.fin !== null && r.fin < me.fin).length, inside = g.field > me.s ? clamp(Math.round((g.field - me.s) * 1.9), 1, 55) : 0;
  g.place = 1 + before + inside;
  const T = TDS.points, safe = g.place <= 5 && !inside && me.s >= LINE_S;
  g.lead = safe ? clamp(g.gapS, 0, T.most) : 0;
  g.points = Math.round((safe ? T.place[g.place - 1] : me.s >= LINE_S ? T.field : 0) + g.lead * T.second) + style(g);
  say(g, { kind: 'finish', place: g.place, points: g.points });
}
export const style = (g) => Math.min(g.turns, TDS.points.turns) * TDS.points.turn + g.clean * TDS.points.bend;
/** The points as the display shows them on the way */
export const pointsNow = (g) => (g.place ? g.points : style(g));
/** The player's place on the road now (the field as one) */
export const placeNow = (g) => g.place ?? 1 + g.others.filter((r) => (r.fin !== null ? 1e9 : r.s) > g.me.s).length;
/** The next bend that counts: { d (m to it), v (m/s it can be taken at), side } */
export function nextBend(g, far = 170) { const b = BENDS.find((q) => q.s1 > g.me.s); return b && b.s0 - g.me.s < far ? { d: Math.max(0, b.s0 - g.me.s), v: b.v, side: b.side } : null; }

// --- Words and the mission ------------------------------------------------------------------------------------------------------------------
const who = (e) => RIDERS[e.who]?.name.split(' ').pop() || '';
export const TDS_TEXT = {
  bend: (e) => msg('Clean line  +{p}', 'Saubere Linie  +{p}', { p: e.points }),
  turn: (e) => (e.points ? msg('Good turn  +{p}', 'Gut geführt  +{p}', { p: e.points }) : msg('Good turn', 'Gut geführt')),
  attack: (e) => msg('{who} attacks!', '{who} greift an!', { who: who(e) }),
  back: (e) => msg('{who} is caught', '{who} ist gestellt', { who: who(e) }),
  nag: (e) => msg('{who}: «Come and pull, will you!»', '{who}: «Führ auch mal!»', { who: who(e) }),
  sprint: (e) => msg('{who} opens the sprint!', '{who} eröffnet den Sprint!', { who: who(e) }),
  finish: (e) => (e.place === 1 ? msg('Stage win in Davos!', 'Etappensieg in Davos!') : msg('Place {n}', 'Rang {n}', { n: e.place })),
  gap: (g) => (g.caught ? msg('in the field', 'im Feld') : msg('{s} s', '{s} s', { s: Math.max(0, Math.round(g.gapS)) })),
  far: (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.max(0, Math.round(m / 10) * 10)} m`)
};
/** What to do right now, or null: words of js/i18n.js */
export function orderNow(g) {
  const r = g.me, left = toGo(g), b = nextBend(g, 120), first = g.line?.[0];
  if (r.fin !== null) return null;
  if (r.down > 0) return 'Back on the bike …';
  if (b && r.v > b.v + 0.8 && b.d < 95) return 'Too fast for the bend: brake!';
  if (r.blown) return 'Empty: roll until the bar fills';
  if (left < 330) return r.w > 0.12 ? 'Sprint! Hold Attack to the line' : 'Everything you have!';
  if (left < 560) return 'Stay on a wheel: after the last bend it is all or nothing';
  if (g.caught) return 'In the field: stay in the wheels, wait for the sprint';
  if (first === r && r.lead >= TDS.turnS) return 'Turn done: steer aside and let the next one through';
  if (first === r) return 'You are in front: pull for a few seconds';
  if (r.shelter < 0.25 && g.others.some((o) => o.s > r.s + 9)) return 'Close the gap: attack to the wheel ahead';
  if (r.shelter < 0.25) return 'Get behind a wheel: it saves half your strength';
  if (gradeAt(r.s) < -0.045 && !b && r.v > 15) return 'Straight on downhill: get low';
  return null;
}
const step = (id, title, from) => ({
  id, title,
  check(_ctx, state) {
    const g = state.game, left = toGo(g), last = from === null;
    return {
      done: last ? g.done : LINE_S - left >= from, progress: clamp((g.me.s - START_S) / (LINE_S - START_S), 0, 1), target: null,
      text: g.place ? TDS_TEXT.finish({ place: g.place }) : msg('{km} to go · field {gap|t}', 'Noch {km} · Feld {gap|t}', { km: TDS_TEXT.far(left), gap: TDS_TEXT.gap(g) }), hint: orderNow(g)
    };
  }
});
const START = (() => { const p = wayPoint(START_S + 9 - 2 * TDS.gap); return { x: p.x, z: p.z, heading: p.yaw }; })();
const DORF_S = nearest(1018.5, -1760), DOWN_S = nearest(-620.5, 25.7);
export const TDS_MISSION = {
  id: TDS_ID,
  board: 'tour-de-suisse-1',
  title: 'Breakaway at the Tour de Suisse',
  intro: 'Five riders are away on the Flüela, and you are one of them. The finish is on the Talstrasse in Davos, the field half a minute behind and faster than you. Sit on a wheel: it saves half your strength. Take your turn in front, or the group slows down. Brake before the bends and cut them from the outside to the inside. Save your bar for the last 300 metres, after the last bend, then hold Attack to the line.',
  mode: 'cyclist',
  season: 'summer',
  time: 'midday',
  event: 'tour',
  features: ['breakaway'],
  scoreMode: true,
  score: (state) => state.game.points,
  medals: { gold: 6300, silver: 4000, bronze: 2400 },
  colour: '#f5dc1e',
  icon: 'bike',
  finish: 'The commentator is hoarse, the marmots on the boards are cheering, and somebody presses a bunch of flowers into your hand.',
  start: START,
  pin: { x: -196, z: -178 },
  props: [],
  createState() { return { game: createRace(1) }; },
  summary(state) {
    const g = state.game;
    return [msg('{place|t} · {s} s ahead of the field · {n} turns in front · {b} of {of} bends clean', '{place|t} · {s} s vor dem Feld · {n} Führungen · {b} von {of} Kurven sauber',
      { place: g.place === 1 ? msg('Stage win', 'Etappensieg') : msg('Place {n}', 'Rang {n}', { n: g.place }), s: Math.round(g.lead || 0), n: g.turns, b: g.clean, of: BENDS.length })];
  },
  objectives: [step('descent', 'Down the Flüela to Davos Dorf', DORF_S), step('promenade', 'Along the Promenade to Platz', DOWN_S), step('sprint', 'Guggerbachstrasse, Talstrasse, sprint', null)]
};
export const TOUR_MISSIONS = [TDS_MISSION];
