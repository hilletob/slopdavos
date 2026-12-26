import { linePoint, makeLine } from './missions-data-sport.js';
import { msg } from './messages.js';

// js/missions-data-nordic.js
// Davos Nordic: the skating sprint of the Cross-Country World Cup, knock-out heats of six (js/missions-data.js spreads NORDIC_MISSIONS into
// MISSIONS; js/missions-nordic.js has the runtime). No three.js and no DOM in here (tests/missions-nordic.test.mjs races it with bots).
//
// The course is the official one: the organisers' site plan "Sprint, Stadion Start - Ziel" 1:1000 (November 2026, davosnordic.ch), laid
// over the houses of the game by eight of theirs (about a metre off): the finals' start on the Bünda, along the meadow, round the hut in
// the east, back along the foot of the slope and round the valley station of the drag lift, then the finishing straight. In reality it is
// skied twice (FIS: 2 laps of 592 m); the game skis it once, so that a heat stays short. The widths are the plan's. 15 m between the lowest and the highest point, a climb of 12 m; the
// best time of the qualification on 13 December 2025, over both laps, was 2:19.8.
//   the start    whoever pushes off with the gun gets away first; too early is a false start, the second one costs a second and a half
//   the wind     behind another skier it takes less strength
//   the strength one bar. A sprint (held) empties it within some twenty seconds; behind somebody or rolling it comes back
//   the bends    the skis hold a turn only so fast: from the outside to the inside of the bend more, in the tuck less
//   the knock-out quarter-final, semi-final, final: the first two go on, and the two quickest of the others ("lucky losers")
// The athletes, their nations and all figures for power are made up.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, k) => a + (b - a) * k;
export const NORDIC_ID = 'davos-nordic';

// --- The course: [x, z, how wide it is there], from the plan ------------------------------------------------------------------------------
const START = [[1135.1, -1402, 11.9], [1143.8, -1413.4, 11.9], [1150.8, -1422.5, 11.9], [1161.3, -1433.8, 12.9], [1177.7, -1450.3, 14], [1198.1, -1469.9, 14]];
const LAP = [
  [1217, -1486.6, 15.2], [1228.2, -1494.6, 15.7], [1238.9, -1501, 15.2], [1248.8, -1506.9, 14.8], [1265.8, -1521.9, 15.2], [1284.4, -1538.8, 15.5], [1299.8, -1549.8, 14.5], [1306.1, -1556.4, 13.5], [1313.2, -1560.7, 13.5], [1319.8, -1560.6, 14.0], [1323.7, -1556.0, 13.2], [1323.3, -1549.5, 10.9], [1319.6, -1540.9, 9.2],
  [1316.1, -1535.2, 8.6], [1307.1, -1521.4, 8.6], [1296.1, -1509.1, 8.2],
  [1282.7, -1498.6, 8.2], [1267.5, -1489.4, 9.1], [1250.1, -1482, 9.9], [1232, -1475.2, 11.5], [1212.1, -1465.5, 12.2], [1194.9, -1451.7, 12.9], [1181.5, -1439.1, 12.2],
  [1170.1, -1422.9, 11.2], [1161.1, -1404.9, 10.2], [1154.5, -1389.2, 8.9], [1148.7, -1373.9, 8.9], [1137, -1367.3, 8.7], [1125.5, -1367.8, 8.7], [1117.3, -1373.3, 9.1],
  [1112, -1381.9, 10.9], [1111.2, -1391.6, 12.9], [1114.4, -1400.2, 14.5]
];
const FINISH = [[1122.4, -1411.7, 14.8], [1143.3, -1439.3, 14.5], [1174.1, -1479.6, 14.5], [1192.3, -1503.4, 14.5]];
export const GATE = { x: 1143.8, z: -1413.4 }, FINISH_LINE = { x: 1174.1, z: -1479.6 };
/** What stands round it (the plan): the grandstand's two ends, the video wall */
export const STADIUM = { stand: [1126, -1437, 1158.5, -1479.5], wall: [1211.9, -1504.2] };
const HEIGHTS = [
  -1.5, -1.3, -1, -0.8, -0.6, -0.3, 0, 0.3, 0.7, 1.1, 1.1, 1.3, 1.6, 2, 2.3, 2.8, 2.9, 3.2, 3.2, 3.8, 4.2, 4.5, 4.6, 4.8,
  5.3, 5.8, 7, 8.9, 10.5, 11.6, 12.6, 13.1, 12.6, 11.4, 9.9, 8.2, 6.7, 4.9, 3.8, 2.9, 2, 1, 0.5, 0.2, 0, -0.1, -0.3, -0.5,
  -0.5, -0.6, -0.6, -0.9, -1.5, -1.8, -1.9, -2.1, -1.9, -1.9, -1.7, -1.4, -1.3, -1.1, -0.9, -0.7, -0.5, -0.3, 0.2, 0.3, 0.5, 1, 1.3
]; // every 10 m, the game's ground

const STEP = 2;
/** The whole race, a point every STEP metres: x, z, the direction, the bend (1/m, + to the left), half the width there is to ski on, the
 *  grade (rise over run), where the best line lies (m to the left of the middle) */
export const WAY = (() => {
  const nodes = [...START, ...LAP, ...FINISH], raw = makeLine(nodes.flatMap(([x, z]) => [x, z])), n = Math.floor(raw.length / STEP) + 1;
  const wide = (s) => { let i = 1; while (i < raw.cum.length - 1 && raw.cum[i] < s) i++; return lerp(nodes[i - 1][2], nodes[i][2], clamp((s - raw.cum[i - 1]) / (raw.cum[i] - raw.cum[i - 1] || 1), 0, 1)); };
  const p = Array.from({ length: n }, (_, i) => { const q = linePoint(raw, i * STEP); return [q.x, q.z]; });
  for (let k = 0; k < 14; k++) { const o = p.map((q) => q.slice()); for (let i = 1; i < n - 1; i++) for (const a of [0, 1]) p[i][a] = (o[i - 1][a] + 2 * o[i][a] + o[i + 1][a]) / 4; }
  const way = makeLine(p.flat()), m = Math.floor(way.length / STEP) + 1, A = () => new Float32Array(m), W = { line: way, length: way.length, n: m, k: A(), half: A(), grade: A(), best: A(), yaw: A() };
  const height = (s) => { if (!HEIGHTS.length) return 0; const i = clamp(s / 10, 0, HEIGHTS.length - 1.001), j = Math.floor(i); return lerp(HEIGHTS[j], HEIGHTS[j + 1], i - j); };
  for (let i = 0; i < m; i++) { const a = linePoint(way, i * STEP - 2), b = linePoint(way, i * STEP + 2); W.yaw[i] = Math.atan2(b.x - a.x, b.z - a.z); }
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), mean = (f, i, r) => { let t = 0, c = 0; for (let j = Math.max(0, i - r); j <= Math.min(m - 1, i + r); j++) { t += f(j); c++; } return t / c; };
  const bend = (i) => wrap(W.yaw[Math.min(m - 1, i + 1)] - W.yaw[Math.max(0, i - 1)]) / (2 * STEP);
  for (let i = 0; i < m; i++) {
    const s = i * STEP;
    W.k[i] = mean(bend, i, 2); W.half[i] = wide(s * raw.length / way.length) / 2 - 0.8; W.grade[i] = (height(s + 10) - height(s - 10)) / 20;
  }
  for (let i = 0; i < m; i++) W.best[i] = Math.tanh(28 * (mean((j) => W.k[j], i, 3) - 1.2 * mean((j) => W.k[j], i, 14))) * W.half[i] * 0.72;
  return W;
})();
const read = (a, s) => { const i = clamp(s / STEP, 0, a.length - 1.001), j = Math.floor(i); return a[j] + (a[j + 1] - a[j]) * (i - j); };
export const bendAt = (s) => read(WAY.k, s), halfAt = (s) => read(WAY.half, s), gradeAt = (s) => read(WAY.grade, s), bestAt = (s) => read(WAY.best, s);
/** The point of the world at s, `off` m to the left of the middle: { x, z, yaw } */
export function wayPoint(s, off = 0, out = {}) {
  const i = clamp(s / STEP, 0, WAY.n - 1.001), j = Math.floor(i), d = Math.atan2(Math.sin(WAY.yaw[j + 1] - WAY.yaw[j]), Math.cos(WAY.yaw[j + 1] - WAY.yaw[j]));
  const p = linePoint(WAY.line, s, out), yaw = WAY.yaw[j] + d * (i - j);
  out.x = p.x + Math.cos(yaw) * off; out.z = p.z - Math.sin(yaw) * off; out.yaw = yaw;
  return out;
}
/** How far (x, z) is outside the course's edge (m; below 0: on it) */
export const outside = (() => {
  const cells = new Map(), C = 24, pts = [];
  for (let s = 0; s <= WAY.length; s += STEP) { const p = linePoint(WAY.line, s); pts.push([p.x, p.z, halfAt(s) + 0.8]); }
  pts.forEach((p) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const k = `${Math.floor(p[0] / C) + i},${Math.floor(p[1] / C) + j}`; (cells.get(k) || cells.set(k, []).get(k)).push(p); } });
  return (x, z) => { let d = Infinity; for (const p of cells.get(`${Math.floor(x / C)},${Math.floor(z / C)}`) || []) d = Math.min(d, Math.hypot(p[0] - x, p[1] - z) - p[2]); return d; };
})();
function nearest(q, from, to) { let best = 0, d = Infinity; for (let s = from; s < to; s += 0.5) { const p = linePoint(WAY.line, s), e = Math.hypot(p.x - q.x, p.z - q.z); if (e < d) { d = e; best = s; } } return best; }
export const START_S = nearest(GATE, 0, 60), LINE_S = nearest(FINISH_LINE, WAY.length - 120, WAY.length);
/** Where the start's straight runs into the lap, and where the lap is over and the finishing straight begins */
export const LAP_S = (() => { const at = (q, from, to) => nearest({ x: q[0], z: q[1] }, from, to), first = at(LAP[0], 0, 300); return { first, last: at(LAP.at(-1), first + 300, WAY.length) }; })();

export const XC = {
  m: 76, roll: 23, drag: 0.36, tuck: 0.62, shelter: 0.46, // kg; N; N per (m/s)²; in the tuck; the share of the wind somebody ahead takes away
  brake: 4.2, steady: 480, bar: 10500, back: 1.3, // W one can keep up; J in the bar; how much quicker it comes back
  tempo: 560, follow: 760, attack: 1040, spin: 12.5, // W skating alone; at most behind somebody; sprinting; m/s from which the legs no longer keep up
  empty: 0.45, again: 0.12,
  grip: 4.1, line: 1.5, low: 1, // m/s² the edges hold; more of it on the best line; less in the tuck
  gap: 2.9, wheel: 9, wide: 1.1, // m from skier to skier; how far back and to the side one shelters
  turn: 1.35, help: 0.4, settle: 1.6, // rad/s the skis turn at most; the share of a bend they find by themselves; 1/s: with nothing steered they come round to the course's direction
  verge: 2.2, crash: 2.8, lanes: 1.85, corridor: 45, // m between the lanes of the start; m one stays in them
  rounds: [0.82, 0.88, 0.925], // the others hold back while they can
  wait: [2.2, 2], held: 1.5, limitS: 180, // s until the gun: at least, and up to this much more; s the second false start costs
  points: { final: [6000, 5000, 4300, 3700, 3200, 2700], semi: 2000, quarter: 900, bend: 40, quick: 100 }
};
export const ROUNDS = ['quarter', 'semi', 'final'];
/** The bends that count, from the course: { s0, s1, k (the tightest), side, v (m/s it takes on the best line) } */
export const BENDS = (() => {
  const out = [];
  let b = null;
  for (let s = START_S + 60; s < LINE_S - 25; s += STEP) {
    const k = bendAt(s);
    if (Math.abs(k) > 0.022) { if (!b || Math.sign(k) !== b.side || s - b.s1 > 14) out.push((b = { s0: s, s1: s, k, side: Math.sign(k) })); b.s1 = s; if (Math.abs(k) > Math.abs(b.k)) b.k = k; }
  }
  return out.filter((q) => Math.abs(q.k) > 0.034).map((q) => ({ ...q, v: Math.sqrt((XC.grip + XC.line * 0.75) / Math.abs(q.k)) }));
})();
// How fast the others take every metre: the bends, and braking in time for them
const PACE = (() => {
  const v = new Float32Array(WAY.n);
  for (let i = WAY.n - 1; i >= 0; i--) { const k = Math.abs(WAY.k[i]), own = k > 0.004 ? Math.sqrt(4.7 / k) : 40; v[i] = i === WAY.n - 1 ? own : Math.min(own, Math.sqrt(v[i + 1] ** 2 + 2 * 2.4 * STEP)); }
  return v;
})();
export const safeAt = (s) => read(PACE, s);

// --- The athletes -------------------------------------------------------------------------------------------------------------------------
const seeded = (seed) => { let s = seed | 0 || 1; return () => { s = Math.imul(s ^ (s >>> 15), 2246822519) + 1 | 0; s ^= s << 13; return (s >>> 0) / 4294967296; }; };
export const FIELD = [
  'Luca Brunner SUI', 'Erik Halvorsen NOR', 'Marco Rinaldi ITA', 'Karl Lindqvist SWE', 'Jules Moreau FRA', 'Tobias Huber AUT', 'Simon Caflisch SUI', 'Ole Bakken NOR', 'Mikko Laine FIN', 'Jonas Weber GER',
  'Pierre Girard FRA', 'Henrik Dahl NOR', 'Paolo Conti ITA', 'Nils Ekström SWE', 'Andri Barblan SUI', 'Tomáš Dvořák CZE', 'Antti Virtanen FIN', 'Ben Carter USA', 'Felix Koch GER', 'Sander Lie NOR',
  'Matej Kovač SLO', 'Gian Flütsch SUI', 'Viktor Berg SWE', 'James Reid GBR', 'Davide Ferri ITA', 'Lukas Gruber AUT', 'Tuomas Niemi FIN', 'Alex Martin CAN', 'Pau Serra ESP'
].map((t, i) => ({ name: t.slice(0, -4), nation: t.slice(-3), level: 1 - i / 28 }));

/** The whole competition: thirty athletes, the player one of them */
export function createCup(seed = 1) {
  const rand = seeded(seed * 7919 + 13), c = { seed, rand, round: 0, heat: null, stage: 'heat', result: null, rank: null, done: false, points: 0, style: 0, log: [], times: [], clean: 0, quick: 0 };
  // (the draw: every quarter-final gets one of the best six, one of the next, …)
  const pots = [0, 1, 2, 3, 4].map((k) => FIELD.slice(k * 6, k * 6 + 6));
  c.rivals = pots.map((p) => p[Math.floor(rand() * p.length)]);
  c.heat = createHeat(c);
  return c;
}
const skier = (i, off, extra) => ({ i, s: START_S, off, v: 0, u: 0, w: 1, blown: false, P: 0, shelter: 0, tuck: false, up: false, brake: 0, fin: null, slip: 0, ...extra });
export function createHeat(c) {
  const { rand } = c, lanes = [0, 1, 2, 3, 4, 5].sort(() => rand() - 0.5), at = (k) => (2.5 - k) * XC.lanes;
  const others = c.rivals.map((a, i) => { const q = a.level, f = XC.rounds[c.round]; return skier(i, at(lanes[i]), { ...a, lane: at(lanes[i]), steady: (408 + 66 * q + rand() * 14) * f, sprint: (830 + 160 * q + rand() * 40) * f, nerve: 0.8 + 0.2 * q + rand() * 0.3, bends: 0.92 + 0.06 * q + rand() * 0.02, react: 0.17 + rand() * 0.2 + (1 - q) * 0.08, bold: rand() }); });
  const me = skier('me', at(lanes[5]), { lane: at(lanes[5]), steady: XC.steady, down: 0, away: 0, react: null, yaw: 0, turn: 0 });
  return { t: 0, clock: -(XC.wait[0] + rand() * XC.wait[1]), me, others, all: [me, ...others], falses: 0, freed: 0, bends: BENDS.map(() => ({ over: 0, line: 0, n: 0, done: false, good: false })), clean: 0, events: [], place: null, after: 0, done: false, rand };
}
const say = (h, e) => h.events.push(e);
export const toGo = (h) => LINE_S - h.me.s;

function shelterOf(h, r) {
  let best = 0;
  for (const o of h.all) {
    const d = o.s - r.s, x = Math.abs(o.off - r.off);
    if (o === r || o.down > 0 || d < 1.2 || d > XC.wheel || x > XC.wide) continue;
    best = Math.max(best, (1 - clamp((d - 3.4) / (XC.wheel - 3.4), 0, 1)) * (1 - clamp((x - 0.45) / (XC.wide - 0.45), 0, 1)));
  }
  return best;
}
const wind = (r) => XC.drag * (r.tuck ? XC.tuck : 1) * (1 - XC.shelter * r.shelter);
const powerFor = (r, v, a = 0) => (wind(r) * v * v + XC.roll + XC.m * (9.81 * gradeAt(r.s) + a)) * Math.max(v, 1.8);
function glide(r, P, dt) {
  P *= clamp(1 - (r.v - XC.spin) / 2.5, 0, 1);
  if (r.blown) P = Math.min(P, r.steady * XC.empty);
  r.P = P;
  r.v = Math.max(0, r.v + ((P / Math.max(r.v, 1.8) - wind(r) * r.v * r.v - (r.v > 0.05 || P > 0 ? XC.roll : 0)) / XC.m - 9.81 * gradeAt(r.s) - r.brake * XC.brake) * dt);
  const over = P - r.steady;
  r.w = clamp(r.w - (over > 0 ? over : over * (r.blown ? 0.45 : XC.back)) * dt / XC.bar, 0, 1);
  if (r.w <= 0) r.blown = true; else if (r.blown && r.w >= XC.again) r.blown = false;
}
/** What the course asks of the edges at s, v; what they hold */
export const asked = (s, v) => v * v * Math.abs(bendAt(s));
export const onLine = (s, off) => 1 - clamp((Math.abs(off - bestAt(s)) - 0.6) / 2.4, 0, 1);
export const held = (s, off, tuck) => XC.grip + XC.line * onLine(s, off) - (tuck ? XC.low : 0);
/** The inside of a bend is the shorter way round it */
const shorter = (r) => 1 / clamp(1 - bendAt(r.s) * r.off, 0.72, 1.3);
/** rad/s the skis turn at most: what the edges hold at that speed */
export const turnMost = (r) => Math.min(XC.turn, held(r.s, r.off, r.tuck) / Math.max(r.v, 2.5));
/** How to steer to come to `off` m from the middle and stay there (bots) */
export const steerFor = (r, off) => { const s = r.s + r.v * 0.18, yaw = clamp((off - r.off) * 0.16, -0.32, 0.32); return clamp((bendAt(s) * r.v * (1 - XC.help) + (yaw - r.yaw) * 3.2) / turnMost(r), -1, 1); };
/** Away with the gun: the quicker the reaction, the harder the first push */
const away = (r, react) => { r.react = react; r.v = lerp(3.6, 1.4, clamp((react - 0.14) / 0.5, 0, 1)); };

// --- The others ---------------------------------------------------------------------------------------------------------------------------
function other(h, r, dt) {
  if (r.fin !== null) { r.v += (Math.max(0.6, 7 - (r.s - LINE_S) * 0.28) - r.v) * dt * 1.2; r.s = Math.min(r.s + r.v * dt, WAY.length - 3 - r.i * 0.8); r.up = false; r.tuck = false; return; }
  if (r.react === null) return;
  if (h.clock < r.react) return;
  if (!r.gone) { r.gone = true; away(r, r.react); }
  const left = LINE_S - r.s, run = r.s - START_S, hw = halfAt(r.s) - 0.3, limit = safeAt(r.s + 1.5) * r.bends;
  r.shelter = shelterOf(h, r); r.brake = 0; r.up = false; r.tuck = false;
  const front = h.all.filter((o) => o !== r && o.fin === null && !(o.down > 0) && o.s > r.s + 0.8 && o.s - r.s < 14 && Math.abs(o.off - r.off) < 1.2).sort((a, b) => a.s - b.s)[0];
  let P, want = run < XC.corridor ? r.lane : bestAt(r.s + 5) * 0.85 + (r.i - 2) * 0.32;
  if (r.final || left < 330 && left < r.w * XC.bar / (r.sprint - r.steady) * 11 * r.nerve) {
    // the last metres: a lane of one's own, everything that is left
    if (!r.final) { r.final = true; say(h, { kind: 'sprint', who: r.i }); }
    P = r.sprint * (0.76 + 0.24 * Math.min(1, r.w / 0.3)); r.up = !r.blown;
    if (left < 130) want = clamp((r.i - 2) * 1.9, -hw, hw);
  } else if (run < 60) { P = 860; r.up = true; }
  else if (front) {
    const d = front.s - r.s - XC.gap, a = clamp(d * 0.8 + (front.v - r.v) * 1.6, -3, 1.6);
    P = clamp(powerFor(r, r.v, a), 0, XC.follow); if (a < -0.5 && P <= 0) r.brake = clamp(-a / XC.brake, 0, 0.6);
    // (stuck behind somebody slower: past on the side with more room)
    r.stuck = r.w > 0.35 && front.v < limit - 0.8 && d < 1.5 ? (r.stuck || 0) + dt : Math.max(0, (r.stuck || 0) - dt);
    if (r.stuck > 2.4 - r.bold) { r.past = front.off > 0 ? -1 : 1; r.passT = 3.4; r.stuck = 0; }
    if (!(r.passT > 0)) want = lerp(want, front.off, 0.7);
  } else P = r.steady * (r.s < (START_S + LINE_S) / 2 ? 1.07 : 1.13) + 18;
  if (r.passT > 0) { r.passT -= dt; want = clamp((front ? front.off : r.off) + r.past * 1.7, -hw, hw); P = Math.max(P, 780); r.up = !r.blown; }
  if (!r.final && run > 60 && r.w < 0.3) P = Math.min(P, r.steady * 0.97); // (nobody runs dry before the end)
  if (gradeAt(r.s) < -0.05 && r.v > 8) { r.tuck = !r.up; if (!r.up) P = Math.min(P, 120); }
  if (r.v > limit) { r.brake = Math.max(r.brake, clamp((r.v - limit) * 0.7, 0, 0.85)); P = 0; }
  for (const o of h.all) if (o !== r && o.fin === null && !(o.down > 0)) { const d = o.s - r.s, x = o.off - r.off; if (d > 0 && d < 2.1 && Math.abs(x) < 0.7 && r.v > o.v) { r.brake = Math.max(r.brake, 0.5); P = Math.min(P, 150); want = clamp(r.off - (Math.sign(x) || 1) * 1.2, -hw, hw); } }
  glide(r, P, dt);
  r.u += (clamp((clamp(want, -hw, hw) - r.off) * 1.4, -1.5, 1.5) - r.u) * Math.min(1, dt * 4); r.off += r.u * dt; r.s += r.v * shorter(r) * dt;
}

// --- The player -----------------------------------------------------------------------------------------------------------------------------
/** input: { go (0..1), attack, tuck, brake (0..1), steer: -1 (right) .. 1 (left), push: the push-off pressed in this step } */
function player(h, input, dt) {
  const r = h.me;
  if (r.fin !== null) { r.v += (Math.max(0, 6 - (r.s - LINE_S) * 0.24) - r.v) * dt * 1.2; r.s = Math.min(r.s + r.v * dt, WAY.length - 8); r.up = r.tuck = false; r.P = 0; return; }
  if (r.react === null) {
    if (h.clock < 0) return;
    if (h.freed > 0) { h.freed -= dt; if (h.freed > 0) return; away(r, 0.6); return; }
    if (input.push) { away(r, h.clock); say(h, { kind: 'react', t: h.clock, quick: h.clock <= 0.3 }); if (h.clock <= 0.3) h.quick = true; }
    else if (h.clock > 0.9 && (input.go > 0.2 || input.attack)) { away(r, 0.9); say(h, { kind: 'react', t: 0.9 }); }
    return;
  }
  if (r.down > 0) { r.down -= dt; r.v = 0; r.slip = 0; if (r.down <= 0) { r.down = 0; r.v = 2.5; r.yaw = r.turn = 0; r.off = clamp(r.off, -halfAt(r.s) + 0.8, halfAt(r.s) - 0.8); say(h, { kind: 'up' }); } return; }
  r.shelter = shelterOf(h, r); r.brake = input.brake || 0; r.up = !!input.attack && !r.blown && !r.brake; r.tuck = !!input.tuck && !r.up;
  const front = h.all.filter((o) => o !== r && o.s > r.s + 1 && o.s - r.s < 7.5 && Math.abs(o.off - r.off) < 0.9).sort((a, b) => a.s - b.s)[0];
  let P = 0;
  if (r.brake) P = 0;
  else if (r.up) P = XC.attack * (0.7 + 0.3 * Math.min(1, r.w / 0.3));
  else if (r.tuck) P = 0;
  else if (input.go > 0) {
    P = XC.tempo * input.go;
    if (front) { const a = clamp((front.s - r.s - XC.gap) * 0.8 + (front.v - r.v) * 1.6, -2.4, 1.4); P = clamp(powerFor(r, r.v, a), 0, XC.follow * input.go); if (P <= 0 && a < -0.5) r.brake = clamp(-a / XC.brake, 0, 0.5); }
  }
  glide(r, P, dt);
  // the skis point where one steers them (r.yaw: off the course's own direction, + to the left) and glide that way; a bend has to be
  // steered, of itself the course turns them only a little. More than the edges hold they do not turn: too fast, and one is carried out
  const k = bendAt(r.s), hw = halfAt(r.s), most = turnMost(r), steer = clamp(input.steer || 0, -1, 1), free = Math.abs(steer) < 0.12;
  const want = steer * most + k * r.v * XC.help - (free ? r.yaw * XC.settle : 0);
  r.turn += (clamp(want, -most, most) - r.turn) * Math.min(1, dt * 9);
  r.yaw = clamp(r.yaw + (r.turn - k * r.v) * dt, -0.8, 0.8);
  const need = asked(r.s, r.v), over = need - held(r.s, r.off, r.tuck);
  r.slip = clamp((r.v * Math.abs(r.turn) / held(r.s, r.off, r.tuck) - 0.82) / 0.35, 0, 1);
  if (over > 0) r.v = Math.max(2.5, r.v - over * 0.6 * dt);
  r.u = r.v * Math.sin(r.yaw); r.off += r.u * dt;
  // beside the course: soft snow and the fence; too fast into it, and down one goes
  const beyond = Math.abs(r.off) - hw;
  if (beyond > 0) {
    r.v = Math.max(2, r.v - (2 + beyond * 6) * dt); r.away += dt;
    if (!r.rough) { r.rough = true; say(h, { kind: 'edge' }); }
    if (beyond > 0.5 && (over > 2 || Math.abs(r.u) > 4.2) || r.away > XC.verge && beyond > 0.55) { r.down = XC.crash; r.v = 0; r.away = 0; r.w = Math.max(0, r.w - 0.1); h.crashes = (h.crashes || 0) + 1; say(h, { kind: 'crash' }); }
    r.off = Math.sign(r.off) * (hw + Math.min(beyond, 0.7));
    if (r.yaw * Math.sign(r.off) > -0.06) r.yaw += (-0.06 * Math.sign(r.off) - r.yaw) * Math.min(1, dt * 5); // (the fence turns the skis along)
  } else { r.away = Math.max(0, r.away - dt); r.rough = false; }
  // skis and shoulders
  for (const o of h.others) {
    const d = o.s - r.s, x = r.off - o.off;
    if (d > 0 && d < 2.1 && Math.abs(x) < 0.55 && r.v > o.v) { const hit = r.v - o.v; r.v = Math.max(0, o.v - 0.2); if (hit > 1.2) { r.w = Math.max(0, r.w - 0.03); say(h, { kind: 'touch' }); } }
    else if (Math.abs(d) < 1.8 && Math.abs(x) < 0.85) { const p = (0.85 - Math.abs(x)) * (Math.sign(x) || 1); r.off += p * 0.5 * Math.min(1, dt * 10); o.off -= p * 0.5 * Math.min(1, dt * 10); }
  }
  r.s += r.v * Math.cos(r.yaw) * shorter(r) * dt;
}
function judge(h) {
  const r = h.me;
  BENDS.forEach((b, i) => {
    const q = h.bends[i];
    if (q.done || r.s < b.s0 - 5) return;
    if (r.s <= b.s1 + 4) { q.n++; q.line += onLine(r.s, r.off); q.over = Math.max(q.over, asked(r.s, r.v) - held(r.s, r.off, r.tuck), r.rough ? 1 : 0, r.down > 0 ? 9 : 0); return; }
    q.done = true;
    if (q.n && q.over <= 0 && q.line / q.n > 0.45) { q.good = true; h.clean++; say(h, { kind: 'bend', points: XC.points.bend }); }
  });
}
export const placeNow = (h) => h.place ?? 1 + h.others.filter((r) => (r.fin !== null ? 1e9 - r.fin : r.s) > h.me.s).length;

/** One step of a heat (at most 1/30 s) */
export function stepHeat(h, input, dt) {
  if (h.done || !(dt > 0)) return h;
  const before = h.clock;
  if (before < 0 && input.push) {
    // before the gun: the first time everybody goes back to the line, the second time one is held
    h.falses++; say(h, { kind: 'false', n: h.falses });
    if (h.falses === 1) { h.clock = -(XC.wait[0] + 1 + h.rand() * XC.wait[1]); return h; }
    h.freed = XC.held;
  }
  h.clock += dt;
  if (before < 0 && h.clock >= 0) say(h, { kind: 'gun' });
  h.t = Math.max(0, h.clock);
  player(h, input, dt);
  for (const r of h.others) other(h, r, dt);
  judge(h);
  for (const r of h.all) if (r.fin === null && r.s >= LINE_S) { r.fin = h.t - (r.s - LINE_S) / Math.max(1, r.v); if (r === h.me) say(h, { kind: 'home' }); }
  if (h.me.fin === null && h.t > XC.limitS) { h.me.fin = h.t; h.swept = true; }
  if (h.me.fin !== null && h.place === null) {
    h.place = 1 + h.others.filter((r) => r.fin !== null && r.fin < h.me.fin).length;
    say(h, { kind: 'finish', place: h.place, t: h.me.fin });
  }
  if (h.me.fin !== null && ((h.after += dt) > 2.5 && h.others.every((r) => r.fin !== null) || h.after > 9)) h.done = true;
  return h;
}

/** The heat is over: who goes on, and what became of the player */
export function settleHeat(c) {
  const h = c.heat, { rand } = c, me = h.me, name = ROUNDS[c.round], lastTime = Math.max(...h.all.map((r) => r.fin || 0));
  h.others.forEach((r, i) => { r.fin ??= lastTime + 1 + i; });
  const list = [...h.all].sort((a, b) => a.fin - b.fin), place = list.indexOf(me) + 1, best = list[0].fin;
  // the other heats of the round: their thirds and fourths, from about the same winning time
  const others = Array.from({ length: name === 'quarter' ? 4 : name === 'semi' ? 1 : 0 }, () => { const w = best - 0.6 + rand() * 2.4, third = w + 0.35 + rand() * 1.3; return [third, third + 0.15 + rand() * 1.2]; }).flat();
  const losers = [...others, ...list.slice(2, 4).map((r) => r.fin)].sort((a, b) => a - b), bar = losers[1];
  const through = name === 'final' ? false : place <= 2 || (place <= 4 && me.fin <= bar), lucky = through && place > 2;
  c.clean += h.clean; if (h.quick) c.quick++;
  c.style = c.clean * XC.points.bend + c.quick * XC.points.quick;
  c.times.push(me.fin);
  c.result = { round: name, place, time: me.fin, gap: me.fin - best, through, lucky, bar: place > 2 && name !== 'final' ? bar : null, list: list.map((r) => ({ me: r === me, name: r.name, nation: r.nation, t: r.fin })) };
  c.log.push(c.result); c.stage = 'result'; c.wait = 0;
  if (!through) {
    c.rank = name === 'final' ? place : name === 'semi' ? Math.min(12, 7 + Math.floor((place - 3) * 1.6) + (rand() < 0.5 ? 0 : 1)) : Math.min(30, 13 + Math.max(0, place - 3) * 5 + Math.floor(rand() * 4));
    const T = XC.points;
    c.points = (name === 'final' ? T.final[place - 1] : name === 'semi' ? T.semi - (c.rank - 7) * 100 : T.quarter - (c.rank - 13) * 40) + c.style;
  }
  return c.result;
}
/** On from the result: the next heat, against better ones, or the end */
export function nextHeat(c) {
  if (c.stage !== 'result') return c;
  if (!c.result.through) { c.done = true; c.stage = 'over'; return c; }
  c.round++; c.stage = 'heat';
  // (who else has come through: the better one is, the likelier)
  const pool = [...FIELD], n = c.round === 1 ? 14 : 8, out = [];
  while (out.length < 5) { const k = Math.floor(c.rand() * Math.min(n, pool.length)); out.push(pool.splice(k, 1)[0]); }
  c.rivals = out.sort((a, b) => b.level - a.level);
  c.heat = createHeat(c);
  return c;
}
/** One step of the competition; the result stands until `input.next` or a while */
export function stepCup(c, input, dt) {
  if (c.done) return c;
  if (c.stage === 'result') { c.wait += dt; if (c.wait > 14 || c.wait > 1.2 && input.next) nextHeat(c); return c; }
  stepHeat(c.heat, input, dt);
  if (c.heat.done) settleHeat(c);
  return c;
}
export const pointsNow = (c) => (c.points || (c.clean + c.heat.clean * (c.stage === 'heat' ? 1 : 0)) * XC.points.bend + (c.quick + (c.stage === 'heat' && c.heat.quick ? 1 : 0)) * XC.points.quick);
export function nextBend(h, far = 90) { const b = BENDS.find((q) => q.s1 > h.me.s); return b && b.s0 - h.me.s < far ? { d: Math.max(0, b.s0 - h.me.s), v: b.v, side: b.side } : null; }

// --- Words and the mission ------------------------------------------------------------------------------------------------------------------
const family = (e, c) => c.heat.others[e.who]?.name.split(' ').pop() || '';
const clock = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const NAMES = { quarter: ['Quarter-final', 'Viertelfinal'], semi: ['Semi-final', 'Halbfinal'], final: ['Final', 'Final'] };
export const NORDIC_TEXT = {
  round: (id) => msg(...NAMES[id]),
  clock,
  react: (e) => msg('Reaction {s} s', 'Reaktion {s} s', { s: e.t.toFixed(2) }),
  bend: (e) => msg('Clean line  +{p}', 'Saubere Linie  +{p}', { p: e.points }),
  sprint: (e, c) => msg('{who} opens the sprint!', '{who} eröffnet den Sprint!', { who: family(e, c) }),
  finish: (e) => msg('Place {n} · {t}', 'Rang {n} · {t}', { n: e.place, t: clock(e.t) }),
  far: (m) => `${Math.max(0, Math.round(m / 10) * 10)} m`,
  verdict: (r) => (r.round === 'final' ? (r.place === 1 ? msg('You have won the Davos sprint!', 'Du gewinnst den Sprint von Davos!') : r.place <= 3 ? msg('On the podium: place {n}', 'Auf dem Podest: Rang {n}', { n: r.place }) : msg('Place {n} in the final', 'Rang {n} im Final', { n: r.place }))
    : r.lucky ? msg('Through as a lucky loser', 'Weiter als Lucky Loser') : r.through ? msg('Through to the next round', 'Eine Runde weiter') : msg('Knocked out', 'Ausgeschieden'))
};
/** What to do right now, or null: words of js/i18n.js */
export function orderNow(c) {
  if (c.stage !== 'heat') return null;
  const h = c.heat, r = h.me, left = toGo(h), b = nextBend(h, 60);
  if (r.fin !== null) return null;
  if (h.clock < 0) return h.falses ? 'False start! Wait for the gun' : 'Wait for the gun, then push off at once';
  if (r.react === null) return 'Go!';
  if (r.down > 0) return 'Back on your feet …';
  if (b && r.v > b.v + 0.5) return 'Too fast for the bend: brake!';
  if (r.blown) return 'Empty: glide until the bar fills';
  if (left < 130) return r.w > 0.1 ? 'Sprint to the line!' : 'Everything you have!';
  if (left < 260) return 'Get ready: out of the last bend it is all or nothing';
  if (r.w > 0.9 && r.shelter > 0.6 && r.s - START_S > 200 && !b) return 'Strength to spare: pull out and pass';
  if (r.s - START_S > 70 && r.shelter < 0.2 && h.others.some((o) => o.fin === null && o.s > r.s + 2 && o.s - r.s < 25)) return 'Get behind somebody: it saves strength';
  if (gradeAt(r.s) > 0.08 && r.w > 0.45) return 'The climb: attack over the top!';
  if (gradeAt(r.s) < -0.05 && !b) return 'Downhill: into the tuck';
  return null;
}
const START_AT = (() => { const p = wayPoint(START_S); return { x: p.x, z: p.z, heading: p.yaw }; })();
const step = (id, title, round) => ({
  id, title,
  check(_ctx, { game: c }) {
    const h = c.heat, now = ROUNDS[c.round];
    return {
      done: c.done || c.round > round, progress: clamp((h.me.s - START_S) / (LINE_S - START_S), 0, 1), target: null,
      text: c.stage === 'heat' ? msg('{round|t} · {m} to go · place {n}', '{round|t} · noch {m} · Rang {n}', { round: NORDIC_TEXT.round(now), m: NORDIC_TEXT.far(toGo(h)), n: placeNow(h) }) : NORDIC_TEXT.verdict(c.result), hint: orderNow(c)
    };
  }
});
export const NORDIC_MISSION = {
  id: NORDIC_ID,
  rules: 3, board: 'davos-nordic-3',
  title: 'Davos Nordic: skating sprint',
  intro: 'The World Cup sprint on the Bünda, on the official course: one lap, six skiers a heat, quarter-final, semi-final, final. The first two go through, and the two quickest losers. Push off with the gun, tuck in behind somebody to save strength, take the bends from the outside to the inside, and keep something for the finishing straight.',
  mode: 'person',
  season: 'winter',
  time: 'midday',
  features: ['skiSprint'],
  scoreMode: true,
  score: (state) => pointsNow(state.game),
  medals: { gold: 6000, silver: 4300, bronze: 1500 },
  colour: '#e3262f',
  icon: 'xcski',
  finish: 'The crowd on the Bünda rings its cowbells until the snow falls off the grandstand.',
  start: START_AT,
  props: [],
  createState() { return { game: createCup(1) }; },
  summary(state) {
    const c = state.game, last = c.result;
    if (!last) return [];
    return [
      msg('{verdict|t} · overall place {n} · best time {t}', '{verdict|t} · Gesamtrang {n} · Bestzeit {t}', { verdict: NORDIC_TEXT.verdict(last), n: c.rank ?? '–', t: clock(Math.min(...c.times)) }),
      msg('{b} bends clean · {q} quick starts', '{b} Kurven sauber · {q} schnelle Starts', { b: c.clean, q: c.quick })
    ];
  },
  objectives: [step('quarter', 'Quarter-final', 0), step('semi', 'Semi-final', 1), step('final', 'Final', 2)]
};
export const NORDIC_MISSIONS = [NORDIC_MISSION];
