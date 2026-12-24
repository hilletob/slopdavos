// js/missions-data-pischahorn.js
// The ski tour on the Pischahorn (js/missions-data.js spreads PISCHAHORN_MISSIONS into MISSIONS; js/missions-pischahorn.js has
// the runtime: the cabin, the figures, the skis, the snow, the panels). No three.js and no DOM in here
// (tests/missions-pischahorn.test.mjs plays the whole tour with bots on the real terrain).
//
// The place. The Pischabahn from Dörfji on the Flüelastrasse (1800 m) up to Pischa (2483 m), then the tour as it is really
// done: UP_ROUTE is the ski route of swisstopo and the SAC ("Von Dörfji, Flüelatal (Bergstation Pischa)", WS+, 1:30 h, 520 m
// up, 1180 m down; ch.swisstopo-karto.skitouren), from the station along the Pischagrat to the gap P. 2593, down into the flat
// basin Verborgen Pischa, over it to the steep slope below the north-west ridge, along the ridge to the summit (2979 m, LV95
// 2791425 / 1187717). DOWN_ROUTE is the map's other line: from the summit south-west into the Mattjisch Tälli and out over the
// Tschuggenmeder, the back between two deep gullies, to the Flüelastrasse. The words of the guides that shaped the rules
// (tourentipp.com, tour 1816): behind the gap keep your distance to the north-facing steep slopes; a short steep slope up to the
// north-west ridge; a broad ridge mostly blown bare to the summit, mind the cornices; the first slope down is very steep.
// Slopes and aspects are the game's terrain's, swissALTI3D, and agree with swisstopo's classes over 30° there.
// Made up: the friend Flurina, the bulletins (four, after real patterns; the real one is on slf.ch) and the two short lines
// (`direct`) beside the official one.
//
// The tour, in stages (STAGES); the long flat parts pass in a time lapse, the figures drawing their track across them:
//   ride     in the cabin you read the bulletin and mark which of the three key slopes lies in its core zone.
//   skins    the skins onto the skis: the needle in the middle, or there is snow under them and they hold less.
//   legs     on skins. The pulse follows the pace and the steepness of your own line: in the green the multiplier climbs, in
//            the red it is gone and the legs pay. A kick turn is two taps: lift the ski, and flick the heel at the right moment.
//            A key slope in the core zone wants the flat line round it; the others may be taken directly.
//   ridge    on foot, the skis on the pack: between the gusts you go, in them you stand (Space). Off the cornice!
//   down     powder: turns in an even rhythm raise the multiplier. The legs burn; at the two safe spots you stop, breathe and
//            wait for Flurina.
import { msg } from './messages.js';
import { slopeAt, slopeAlong, stepSkinner, kickTurnHeading, lineAlong, lineOffset } from './missions-data-splitboard.js';
import { SKI_PARAMS, createRider, lineLength, pointAt, riderSpeed, stepRider } from './missions-data-snow.js';

const TAU = Math.PI * 2, DEG = Math.PI / 180;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrapPi = (a) => { a %= TAU; if (a > Math.PI) a -= TAU; else if (a < -Math.PI) a += TAU; return a; };
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// --- The lines (world: x = E − 2782500, z = 1185500 − N) ------------------------------------------------------------------------
export const UP_ROUTE = [
  6811, -1738, 6830, -1735, 6850, -1733, 6896, -1737, 6932, -1749, 7004, -1775, 7072, -1800, 7151, -1823, 7259, -1844, 7300, -1856, 7327, -1871, 7348, -1881,
  7363, -1884, 7374, -1882, 7382, -1876, 7390, -1873, 7416, -1875, 7442, -1873, 7471, -1865, 7503, -1863, 7532, -1868, 7578, -1882, 7636, -1913, 7699, -1945,
  7781, -1994, 7849, -2024, 7891, -2036, 7973, -2050, 8067, -2062, 8190, -2066, 8223, -2080, 8258, -2107, 8306, -2157, 8337, -2195, 8353, -2224, 8375, -2241,
  8420, -2257, 8463, -2264, 8510, -2275, 8550, -2295, 8590, -2327, 8626, -2371, 8636, -2411, 8637, -2435, 8647, -2454, 8659, -2464, 8675, -2469, 8687, -2465,
  8709, -2440, 8736, -2421, 8771, -2402, 8815, -2386, 8841, -2370, 8864, -2356, 8892, -2336, 8913, -2322, 8923, -2315, 8925, -2298, 8924, -2275, 8923, -2237, 8925, -2217
];
export const DOWN_ROUTE = [
  8925, -2217, 8926, -2193, 8917, -2175, 8906, -2164, 8884, -2144, 8871, -2122, 8866, -2093, 8867, -2022, 8872, -1965, 8872, -1934, 8868, -1916, 8863, -1906,
  8843, -1886, 8806, -1857, 8742, -1811, 8706, -1789, 8674, -1780, 8609, -1781, 8582, -1777, 8562, -1766, 8529, -1724, 8485, -1669, 8431, -1607, 8370, -1540,
  8276, -1453, 8184, -1374, 8100, -1310, 8044, -1258, 7856, -1062, 7715, -929, 7642, -866, 7384, -598, 7254, -471, 7147, -393, 7095, -373, 7075, -362, 7062, -344,
  7052, -306, 7027, -245, 6979, -163, 6931, -82, 6891, 1, 6863, 75, 6834, 127, 6797, 169, 6758, 199, 6692, 232, 6621, 256, 6566, 270
];
export const PLACES = {
  valley: { x: 5050, z: -924 }, station: { x: 6798, z: -1748 }, gap: { x: 7500, z: -1865 }, summit: { x: 8925, z: -2217, ele: 2979 }, road: { x: 6566, z: 270 }
};
export const LIFT_ID = 'w32208734'; // the Pischabahn (js/bergbahnen-data.js)

/** The three slopes the tour turns on: `at` where it is steepest (the number on the map), `steep` its steepest (degrees),
 *  `safe` the official line past it and
 *  `direct` the short one, from `from` to `to`; `down`: skied. `core` below says when it is critical */
export const KEYS = [
  {
    id: 'gap', name: ['North slope behind the gap', 'Nordhang hinter der Lücke'], at: { x: 7690, z: -1850 }, aspect: 0, steep: 38, down: false, lane: 19,
    safe: [7503, -1863, 7532, -1874, 7575, -1902, 7640, -1935, 7730, -1968, 7781, -1994, 7825, -2014], direct: [7503, -1863, 7560, -1864, 7650, -1866, 7735, -1878, 7790, -1930, 7825, -2014]
  },
  {
    id: 'headwall', name: ['Steep slope to the ridge', 'Steilhang zum Grat'], at: { x: 8705, z: -2345 }, aspect: 255, steep: 37, down: false, lane: 30,
    safe: [8590, -2327, 8624, -2371, 8630, -2411, 8637, -2440, 8657, -2463, 8687, -2465, 8709, -2440, 8736, -2421, 8771, -2402], direct: [8590, -2327, 8640, -2313, 8692, -2303, 8727, -2322, 8750, -2368, 8771, -2402]
  },
  {
    id: 'summit', name: ['South-west slope of the summit', 'Südwesthang am Gipfel'], at: { x: 8932, z: -2125 }, aspect: 208, steep: 39, down: true, lane: 19,
    safe: [8925, -2217, 8926, -2193, 8906, -2164, 8884, -2144, 8871, -2122, 8866, -2093, 8867, -2022, 8872, -1965, 8868, -1916], direct: [8925, -2217, 8937, -2170, 8936, -2110, 8915, -2040, 8885, -1965, 8868, -1916]
  }
];

/** The bulletins: danger 3, wind slab above 2400 m; the core zone from `from` clockwise to `to` (degrees from north) and what
 *  loaded it. One of them is drawn a run */
export const BULLETINS = [
  { id: 'fohn', from: 300, to: 60, zone: ['NW – N – NE', 'NW – N – NO'], why: ['The Föhn has blown the new snow into the north slopes.', 'Der Föhn hat den Neuschnee in die Nordhänge geblasen.'] },
  { id: 'southeast', from: 235, to: 45, zone: ['W – N – NE', 'W – N – NO'], why: ['South-east wind: fresh drifts on every west and north slope.', 'Südostwind: frischer Triebschnee in allen West- und Nordhängen.'] },
  { id: 'northwest', from: 80, to: 235, zone: ['E – S – SW', 'O – S – SW'], why: ['The north-west storm has carried the snow over the ridges to the south.', 'Der Nordweststurm hat den Schnee über die Grate nach Süden getragen.'] },
  { id: 'northeast', from: 170, to: 300, zone: ['S – W – NW', 'S – W – NW'], why: ['The Bise has filled the slopes to the south and west.', 'Die Bise hat die Hänge nach Süden und Westen gefüllt.'] }
];
/** Whether an aspect (degrees from north, clockwise) lies in the bulletin's core zone */
export const inCore = (b, aspect) => { const a = ((aspect % 360) + 360) % 360; return b.from <= b.to ? a >= b.from && a <= b.to : a >= b.from || a <= b.to; };
/** The way a slope faces (degrees from north, clockwise) from its gradient (slopeAt) */
export const aspectOf = (s) => ((Math.atan2(-s.gx, s.gz) / DEG) + 360) % 360;
export const criticalKeys = (b) => KEYS.map((k) => inCore(b, k.aspect));

export const TOUR = {
  // on skins
  skin: { flat: 5, climb: 1.9, grip: 19 * DEG, slip: 29 * DEG, slideBack: 1.6, back: 0.9, turn: 1.6, steepTurn: 0.6, steep: 22 * DEG, kick: 0.9, stride: 1.25, glide: { mu: 0.1, drag: 0.014, max: 11 } },
  push: 1.35, // the pace with Shift held
  // the pulse: at rest, what the pace and the metres of height a second add, how slowly it follows; the green range, the red
  pulse: { rest: 82, flat: 42, climb: 27, lag: 3.4, green: [128, 162], red: 172, max: 192, calm: 160 },
  legs: { red: 0.07, turn: 0.0085, tuck: 0.008, rest: 0.4 }, // of the legs: a second in the red; in a turn at full load, in a tuck; what a safe spot gives back
  kick: { from: 9 * DEG, s: 1.2, window: [0.46, 0.74], stuck: 1.1 }, // from this slope on; s it takes, the moment of the heel's flick, s lost when it catches
  needle: { rate: 2.5, good: 0.24, ok: 0.55, slack: 1.6 * DEG, s: 1.1 }, // the skins: rad/s of the needle, how near the middle, what a bad one costs the grip
  // the snowpack: from `steep` on in the core zone, from `wild` on anywhere; s of load until it goes; `lane` m of a key's safe line are safe
  slab: { steep: 31 * DEG, wild: 42 * DEG, load: 2.6, wildLoad: 5.5, down: 1.7, decay: 0.4, whumpf: 0.42, cost: 450, caught: 3.2, above: 830 },
  // on foot: pace, the gusts (s until the first, between them, of warning, of blowing), how hard they push, the cornice
  foot: { v: 3.6, turn: 1.9, first: 4.5, gap: [6.4, 8.8], warn: 1.5, blow: 2.5, push: 1.5, tip: 0.8, down: 1.7, edge: 1.4, cost: 180 },
  // skiing: a turn from flat to flat between these s, leant at least so far; how alike two must be for the rhythm
  turns: { min: 0.55, max: 3.4, lean: 0.3, alike: [0.58, 1.72], speed: 5.5, idle: 4.2, up: 0.28 },
  spotR: 17, spotStop: 2.2, spotS: 1.6, // the safe spots
  off: { skin: 95, ski: 210 }, // m from both lines: lost, back to the line
  limitMs: 22 * 60 * 1000
};
export const POINTS = {
  key: 80, plan: 120, skin: [60, 30, 0], metre: 0.62, height: 1.1, kick: 24, chosen: 260, wise: 260, gust: 40, ridge: 1, turn: 9, spot: 140, crash: 80, time: 500, fast: 370, slow: 660
};
const MULT = 5;

// --- The stages -------------------------------------------------------------------------------------------------------------------
export const UP_LEN = lineLength(UP_ROUTE), DOWN_LEN = lineLength(DOWN_ROUTE);
/** m along UP_ROUTE / DOWN_ROUTE played, and the time lapses between them; `clock`: the minute of the day at the stage's end */
const CUT = { a: 125, gap: [640, 1085], wall: [1945, 2240], foot: [2338, 2512], valley: [0, 1210], meder: [2440, 3240] };
export const STAGES = [
  { id: 'valley', clock: 13 * 60 + 40 },
  { id: 'ride', clock: 13 * 60 + 52 },
  { id: 'skins', clock: 14 * 60 },
  { id: 'start', kind: 'skin', from: 0, to: CUT.a, clock: 14 * 60 + 4 },
  { id: 'lapse1', kind: 'lapse', from: CUT.a, to: CUT.gap[0], s: 5, clock: 14 * 60 + 20 },
  { id: 'gap', kind: 'skin', from: CUT.gap[0], to: CUT.gap[1], key: 0, clock: 14 * 60 + 36 },
  { id: 'lapse2', kind: 'lapse', from: CUT.gap[1], to: CUT.wall[0], s: 6, clock: 15 * 60 },
  { id: 'headwall', kind: 'skin', from: CUT.wall[0], to: CUT.wall[1], key: 1, clock: 15 * 60 + 18 },
  { id: 'pack', clock: 15 * 60 + 22 },
  { id: 'ridge', kind: 'foot', from: CUT.foot[0], to: CUT.foot[1], clock: 15 * 60 + 32 },
  { id: 'summit', clock: 15 * 60 + 38 },
  { id: 'taelli', kind: 'ski', from: CUT.valley[0], to: CUT.valley[1], key: 2, clock: 15 * 60 + 48 },
  { id: 'lapse3', kind: 'lapse', down: true, from: CUT.valley[1], to: CUT.meder[0], s: 4.5, clock: 15 * 60 + 54 },
  { id: 'meder', kind: 'ski', from: CUT.meder[0], to: CUT.meder[1], clock: 16 * 60 + 2 },
  { id: 'done', clock: 16 * 60 + 2 }
];
export const stageIndex = (id) => STAGES.findIndex((s) => s.id === id);
const AT = Object.fromEntries(STAGES.map((s, i) => [s.id, i]));
/** The safe spots on the way down: flat ground out of the line of the slopes above */
export const SPOTS = [505, 960].map((s) => { const p = pointAt(DOWN_ROUTE, s); return { s, x: p.x, z: p.z }; });

const along = (route, s) => { const p = pointAt(route, s); return { x: p.x, z: p.z, heading: Math.atan2(p.tx, p.tz) }; };
export const upAt = (s) => along(UP_ROUTE, s), downAt = (s) => along(DOWN_ROUTE, s);

// --- The game ---------------------------------------------------------------------------------------------------------------------
export function createTour(height, bulletin = BULLETINS[0], rnd = Math.random) {
  const g = {
    height, bulletin, rnd, critical: criticalKeys(bulletin), i: 0, t: 0, run: 0, clockT: 0, // (t: s in the stage; run: s of the whole tour)
    points: 0, level: 0, best: 1, events: [], failed: null,
    plan: { marks: [false, false, false], done: false, right: 0 },
    skins: { n: 0, needle: 0, rest: 0, grades: [] }, grip: 0,
    sk: { x: 0, z: 0, y: 0, heading: 0, speed: 0, kickT: 0, theta: 0, slope: 0, stride: 0, moved: 0, kicks: 0, slipping: false, gliding: false, slipT: 0 },
    kick: null, kicks: { clean: 0, stuck: 0 }, tapped: false,
    pulse: TOUR.pulse.rest, legs: 1, red: false, s: 0, furthest: 0, top: 0,
    slab: { load: 0, whumpf: false, exposed: false, n: 0, caught: 0, steepT: 0 }, choices: [null, null, null],
    foot: null, summitT: 0, hold: 0,
    r: null, turn: { side: 0, t: 0, peak: 0, last: 0, n: 0, clean: 0, idle: 0, best: 0, row: 0 }, spots: SPOTS.map(() => null), spotT: 0, topSpeed: 0, crashes: 0, lost: 0
  };
  return g;
}
export const stageOf = (g) => STAGES[g.i];
export const multiplier = (g) => Math.min(MULT, 1 + Math.floor(g.level));
const ev = (g, kind, o = {}) => g.events.push({ kind, ...o });
const give = (g, p, plain = false) => { const got = p * (plain ? 1 : multiplier(g)); g.points += got; return Math.round(got); };
function raise(g, by) { const was = multiplier(g); g.level = Math.min(MULT - 1, g.level + by); const m = multiplier(g); g.best = Math.max(g.best, m); if (m > was) ev(g, 'mult', { m }); }
function lower(g, by) { const was = multiplier(g); g.level = Math.max(0, g.level - by); return was > multiplier(g); }

/** On to the next stage (or to `i`), the figure where it begins */
export function advance(g, i = g.i + 1) {
  g.i = i; g.t = 0;
  const S = STAGES[i], sk = g.sk;
  g.kick = null; g.slab.load = 0; g.slab.whumpf = false; g.slab.steepT = 0; g.slab.exposed = false;
  if (S.kind === 'skin' || S.kind === 'foot') {
    const p = upAt(S.from);
    Object.assign(sk, { x: p.x, z: p.z, y: g.height(p.x, p.z), heading: p.heading, speed: S.kind === 'skin' && S.id !== 'start' ? 2 : 0, kickT: 0 });
    g.s = g.furthest = S.from; g.top = sk.y;
    if (S.kind === 'foot') g.foot = createFoot(g);
  } else if (S.kind === 'lapse') {
    const p = (S.down ? downAt : upAt)(S.from);
    Object.assign(sk, { x: p.x, z: p.z, y: g.height(p.x, p.z), heading: p.heading });
  } else if (S.kind === 'ski') {
    const p = downAt(S.from);
    g.r = createRider(p.x, g.height(p.x, p.z), p.z, p.heading);
    const v = S.id === 'meder' ? 9 : 2.6;
    g.r.vx = Math.sin(p.heading) * v; g.r.vz = Math.cos(p.heading) * v;
    g.s = g.furthest = S.from;
    Object.assign(g.turn, { side: 0, t: 0, peak: 0, last: 0, idle: 0, row: 0 });
  }
  ev(g, 'stage', { id: S.id });
  return g;
}

/** The plan in the cabin: a mark on or off a slope; then settled (Flurina corrects what is wrong, it only costs the points) */
export function toggleKey(g, k) { if (!g.plan.done && STAGES[g.i].id === 'ride') g.plan.marks[k] = !g.plan.marks[k]; }
export function settlePlan(g) {
  const P = g.plan;
  if (P.done) return;
  P.done = true;
  P.right = P.marks.reduce((n, m, k) => n + (m === g.critical[k] ? 1 : 0), 0);
  const got = P.right * POINTS.key + (P.right === KEYS.length ? POINTS.plan : 0);
  g.points += got;
  ev(g, 'plan', { right: P.right, got });
}

/**
 * One step of the tour. input: { steer (-1..1, + left), forward, back (0..1), push, hold (bools), tap (Space went down) }.
 * The ride itself is the runtime's (advance() on boarding and at the top). What happened is in g.events.
 */
export function stepTour(g, input, dt, T = TOUR) {
  const S = STAGES[g.i];
  if (S.id === 'done' || g.failed) return g;
  g.t += dt; g.run += dt;
  if (g.slab.caught > 0) return caught(g, dt);
  if (S.id === 'skins') stepSkins(g, input, dt, T);
  else if (S.kind === 'lapse') {
    const f = smooth(g.t / S.s), p = (S.down ? downAt : upAt)(S.from + (S.to - S.from) * f);
    Object.assign(g.sk, { x: p.x, z: p.z, y: g.height(p.x, p.z), heading: p.heading, speed: S.down ? 14 : 3.4 });
    g.s = S.from + (S.to - S.from) * f;
    g.pulse += (118 - g.pulse) * Math.min(1, dt / 2); g.legs = Math.min(1, g.legs + dt * 0.015);
    if (g.t >= S.s) advance(g);
  } else if (S.kind === 'skin') stepLeg(g, input, dt, S, T);
  else if (S.id === 'pack') { g.hold = input.hold ? g.hold + dt : Math.max(0, g.hold - 2 * dt); if (g.hold >= 1.5) { g.hold = 0; ev(g, 'packed'); advance(g); } } else if (S.kind === 'foot') stepFoot(g, input, dt, S, T);
  else if (S.id === 'summit') {
    g.hold = input.hold && g.t > 1.5 ? g.hold + dt : Math.max(0, g.hold - 2 * dt);
    g.legs = Math.min(1, g.legs + dt * 0.02); g.pulse += (96 - g.pulse) * Math.min(1, dt / 5);
    if (g.hold >= 2) { g.hold = 0; advance(g); }
  } else if (S.kind === 'ski') stepDown(g, input, dt, S, T);
  return g;
}

// --- The skins ----------------------------------------------------------------------------------------------------------------------
export const needleAt = (g) => Math.sin(g.skins.needle);
function stepSkins(g, input, dt, T) {
  const K = g.skins, N = T.needle;
  if (K.rest > 0) { K.rest -= dt; if (K.rest <= 0 && K.n >= 2) advance(g); return; }
  K.needle += N.rate * dt;
  if (!input.tap || g.t < 0.3) return;
  const off = Math.abs(needleAt(g)), grade = off <= N.good ? 0 : off <= N.ok ? 1 : 2;
  K.grades.push(grade); K.n++; K.rest = N.s;
  if (grade === 2) g.grip -= N.slack;
  if (grade === 0) raise(g, 0.5);
  ev(g, 'skin', { grade, got: give(g, POINTS.skin[grade], true) });
}

// --- On skins -----------------------------------------------------------------------------------------------------------------------
const _s = {};
/** Which key slope (x, z) belongs to (within 55 m of one of its lines), or -1 */
export const keyAt = (x, z) => KEYS.findIndex((k) => Math.hypot(k.at.x - x, k.at.z - z) < 420 && Math.min(lineOffset(k.direct, x, z), lineOffset(k.safe, x, z)) < 55);
/** How steep it is at (x, z), measured over 20 m, and whether that lies in the core zone (a key slope is judged as a whole) */
export function ground(g, x, z, out = _s) {
  slopeAt(g.height, x, z, out, 10);
  const k = keyAt(x, z);
  out.core = k >= 0 ? g.critical[k] : g.height(x, z) > TOUR.slab.above && inCore(g.bulletin, aspectOf(out));
  return out;
}
export function stepLeg(g, input, dt, S, T = TOUR) {
  const sk = g.sk, P = T.pulse, grip = T.skin.grip + g.grip, tired = g.legs < 0.12 ? 0.8 : 1;
  const G = ground(g, sk.x, sk.z);
  // a kick turn: the first tap lifts the ski round, the second flicks the heel so that the tip clears the snow
  const K = g.kick;
  if (K) {
    const k = K.t / T.kick.s, W = T.kick.window;
    if (input.tap && !K.said) {
      K.said = true;
      if (k >= W[0] && k <= W[1]) { K.clean = true; if (K.pays) { g.kicks.clean++; raise(g, 0.4); } ev(g, 'kick', { clean: true, got: K.pays ? give(g, POINTS.kick) : 0 }); } else catchTip(g, T);
    } else if (!K.said && k > W[1] + 0.12) { K.said = true; catchTip(g, T); }
    if (K.hang > 0) K.hang -= dt; else K.t += dt * (K.clean ? 1.7 : 1);
    sk.speed = 0; sk.slipping = sk.gliding = false;
    sk.heading = K.from + wrapPi(K.to - K.from) * smooth(K.t / T.kick.s);
    if (K.t >= T.kick.s) { sk.heading = K.to; g.kick = null; }
  } else if (input.tap && G.slope > T.kick.from) {
    g.kick = { t: 0, from: sk.heading, to: kickTurnHeading(sk.heading, G.up), said: false, clean: false, hang: 0, pays: sk.moved - (g.kickAt ?? -99) > 12 }; // (turning on the spot is no way up)
    g.kickAt = sk.moved; sk.speed = 0;
  } else {
    stepSkinner(sk, { forward: input.forward, back: input.back, steer: input.steer, pace: (input.push ? T.push : 1) * tired }, dt, g.height, { ...T.skin, grip, slip: T.skin.slip + g.grip });
    if (sk.slipping && !g.wasSlipping) ev(g, 'slip', { lost: lower(g, 1) });
    g.wasSlipping = sk.slipping;
  }
  // the pulse
  const v = sk.gliding ? 0.4 : Math.max(0, sk.speed), up = Math.max(0, v * Math.sin(sk.theta));
  stepPulse(g, P.rest + P.flat * (v / T.skin.flat) + P.climb * up, dt, v > 0.8, T);
  // on along the line: metres and height, once
  const s = lineAlong(UP_ROUTE, sk.x, sk.z);
  if (s > S.from - 30 && s < S.to + 60) g.s = s;
  if (g.s > g.furthest) { g.points += (g.s - g.furthest) * POINTS.metre * multiplier(g); g.furthest = g.s; }
  const y = g.height(sk.x, sk.z);
  if (y > g.top) { g.points += (y - g.top) * POINTS.height * multiplier(g); g.top = y; }
  if (S.key != null) stepSnow(g, sk.x, sk.z, G, false, dt, S, T);
  strayed(g, sk.x, sk.z, S, T.off.skin);
  const e = upAt(S.to);
  if (g.i === AT[S.id] && !g.slab.caught && (Math.hypot(e.x - sk.x, e.z - sk.z) < 13 || (g.furthest >= S.to - 1 && Math.hypot(e.x - sk.x, e.z - sk.z) < 40))) { if (S.key != null) settleKey(g, S.key); advance(g); }
}
function catchTip(g, T) { g.kick.hang = T.kick.stuck; g.kicks.stuck++; ev(g, 'kick', { clean: false, lost: lower(g, 1) }); }
function stepPulse(g, want, dt, moving, T) {
  const P = T.pulse;
  g.pulse += (clamp(want, P.rest, P.max) - g.pulse) * (1 - Math.exp(-dt / P.lag));
  if (g.pulse >= P.red) {
    if (!g.red) { g.red = true; ev(g, 'red', { lost: multiplier(g) > 1 }); g.level = 0; }
    g.legs = Math.max(0, g.legs - T.legs.red * dt);
  } else if (g.red && g.pulse < P.calm) g.red = false;
  if (!g.red && moving && g.pulse >= P.green[0] && g.pulse <= P.green[1]) raise(g, dt / 12);
}

// --- The snowpack ------------------------------------------------------------------------------------------------------------------
/** The load under you: it builds in the core zone's steep ground and in the very steep anywhere, but not on the official line */
function stepSnow(g, x, z, G, down, dt, S, T) {
  const L = g.slab, B = T.slab, key = S.key != null ? KEYS[S.key] : null;
  const inLane = key && lineOffset(key.safe, x, z) < key.lane;
  const core = G.core && G.slope >= B.steep;
  L.exposed = !inLane && (core || G.slope >= B.wild);
  if (key && !inLane && G.slope >= 29 * DEG && lineOffset(key.direct, x, z) < 45) L.steepT += dt;
  if (L.exposed) L.load += (dt / (core ? B.load : B.wildLoad)) * (down ? B.down : 1); else L.load = Math.max(0, L.load - B.decay * dt);
  if (L.load <= 0) L.whumpf = false;
  if (L.load >= B.whumpf && !L.whumpf) { L.whumpf = true; ev(g, 'whumpf', { lost: multiplier(g) > 1 }); g.level = 0; }
  if (L.load < 1) return;
  L.n++; L.load = 0; L.caught = B.caught; g.level = 0;
  g.points = Math.max(0, g.points - B.cost);
  if (key) g.choices[S.key] = 'slab';
  ev(g, 'slab', { x, z, up: G.up, cost: B.cost });
}
/** Carried down by the slab, the airbag open: back at the foot of the slope, the second time the tour is over */
function caught(g, dt) {
  const L = g.slab, S = STAGES[g.i];
  L.caught -= dt;
  const who = S.kind === 'ski' ? g.r : g.sk, sl = slopeAt(g.height, who.x, who.z, _s, 6);
  const v = Math.min(9, 14 * Math.sin(sl.slope)) * clamp(L.caught, 0, 1);
  who.x -= Math.sin(sl.up) * v * dt; who.z -= Math.cos(sl.up) * v * dt; who.y = g.height(who.x, who.z);
  g.sk.speed = v;
  if (L.caught > 0) return g;
  L.caught = 0;
  if (L.n > 1) { g.failed = 'slab'; return g; }
  if (S.kind === 'ski') { const s = Math.max(S.from, Math.min(S.to - 60, g.s)); putDown(g, s); } else { const s = S.id === 'gap' ? 690 : S.id === 'headwall' ? S.from : S.from, p = upAt(s); Object.assign(g.sk, { x: p.x, z: p.z, y: g.height(p.x, p.z), heading: p.heading, speed: 0 }); g.kick = null; }
  ev(g, 'free');
  return g;
}
function putDown(g, s) { const p = downAt(s); g.r = createRider(p.x, g.height(p.x, p.z), p.z, p.heading); g.r.vx = Math.sin(p.heading) * 3; g.r.vz = Math.cos(p.heading) * 3; g.turn.side = 0; g.turn.t = 0; }
/** A key slope is behind you: the short line where it was sound, the way round where it was not */
function settleKey(g, k) {
  if (g.choices[k]) return;
  const direct = g.slab.steepT > 1.6, critical = g.critical[k];
  g.choices[k] = direct ? 'direct' : 'safe';
  if (direct && !critical) ev(g, 'chosen', { k, how: 'direct', got: give(g, POINTS.chosen, true) });
  else if (!direct && critical) ev(g, 'chosen', { k, how: 'safe', got: give(g, POINTS.wise, true) });
  else ev(g, 'chosen', { k, how: direct ? 'lucky' : 'careful', got: 0 });
}
function strayed(g, x, z, S, most) {
  const off = Math.min(lineOffset(S.kind === 'ski' ? DOWN_ROUTE : UP_ROUTE, x, z), S.key != null ? lineOffset(KEYS[S.key].direct, x, z) : Infinity);
  g.astray = off > most * 0.6;
  if (off < most) return;
  g.lost++; g.level = 0;
  const s = clamp(g.furthest, S.from, S.to - 40);
  if (S.kind === 'ski') putDown(g, s); else { const p = upAt(s); Object.assign(g.sk, { x: p.x, z: p.z, y: g.height(p.x, p.z), heading: p.heading, speed: 0 }); g.kick = null; }
  ev(g, 'lost');
}

// --- On the ridge -------------------------------------------------------------------------------------------------------------------
/** The crest, sampled: at each metre of it how far to the lee (its north-east side) the ground breaks away */
let edges = null;
export function corniceEdges(height) {
  if (edges?.height === height) return edges;
  const F = STAGES[AT.ridge], out = [];
  for (let s = F.from - 10; s <= F.to; s += 2) {
    const p = upAt(s), lx = Math.cos(p.heading), lz = -Math.sin(p.heading); // (the left of the way up: the lee)
    // (a sharp crest: just beyond it; a shoulder: where it gets steep)
    let d = 0, top = height(p.x, p.z);
    for (let k = 0.5; k <= 10; k += 0.5) { const y = height(p.x + lx * k, p.z + lz * k); if (y > top + 0.05) { top = y; d = k; } }
    if (d > 0) d += 1.3;
    else { d = 3; while (d < 10 && (height(p.x + lx * d, p.z + lz * d) - height(p.x + lx * (d + 4), p.z + lz * (d + 4))) / 4 < 0.5) d += 0.3; }
    out.push({ s, x: p.x, z: p.z, lx, lz, d });
  }
  for (let k = 0; k < 4; k++) for (let i = 1; i < out.length - 1; i++) out[i].d = (out[i - 1].d + 2 * out[i].d + out[i + 1].d) / 4;
  out.height = height;
  return (edges = out);
}
const edgeAt = (list, s) => list[clamp(Math.round((s - list[0].s) / 2), 0, list.length - 1)];
/** Where (x, z) is: m along the ridge, m to the lee of its crest, m left to the edge */
export function onRidge(g, x, z) {
  const s = lineAlong(UP_ROUTE, x, z), e = edgeAt(corniceEdges(g.height), s), p = upAt(s), lee = (x - p.x) * e.lx + (z - p.z) * e.lz;
  return { s, lee, left: e.d - lee, e };
}
function createFoot(g) { return { next: TOUR.foot.first, gust: null, tip: 0, down: 0, braced: 0, blown: 0, held: 0, broke: 0, wind: 0, phase: 0 }; }
export function stepFoot(g, input, dt, S, T = TOUR) {
  const F = T.foot, f = g.foot, sk = g.sk;
  // the gusts: heard and seen coming, then there
  if (!f.gust) { if ((f.next -= dt) <= 0) { f.gust = { t: 0, steady: 0, moved: 0 }; ev(g, 'warn'); } } else {
    const u = f.gust;
    u.t += dt;
    if (u.t > F.warn && !u.on) { u.on = true; ev(g, 'gust'); }
    if (u.t > F.warn + F.blow) {
      if (u.steady > F.blow * 0.72 && !u.fell) { f.held++; raise(g, 1); ev(g, 'held', { got: give(g, POINTS.gust) }); }
      f.gust = null; f.next = F.gap[0] + (F.gap[1] - F.gap[0]) * g.rnd();
    }
  }
  const blowing = !!f.gust?.on, G = ground(g, sk.x, sk.z), braced = f.down <= 0 && (input.hold || false);
  f.wind += ((blowing ? 1 : f.gust ? 0.35 : 0.12) - f.wind) * Math.min(1, dt * 3);
  f.stand = braced;
  let v = 0;
  if (f.down > 0) f.down -= dt;
  else {
    sk.heading = wrapPi(sk.heading + clamp(input.steer || 0, -1, 1) * F.turn * dt);
    if (!braced) v = F.v * (input.forward || 0) * (1 - 1.1 * Math.max(0, Math.sin(slopeAlong(G, sk.heading)))) * (input.push && !blowing ? 1.25 : 1) - 0.8 * (input.back || 0);
  }
  sk.speed += clamp(v - sk.speed, -9 * dt, 6 * dt);
  sk.x += Math.sin(sk.heading) * sk.speed * dt; sk.z += Math.cos(sk.heading) * sk.speed * dt;
  let R = onRidge(g, sk.x, sk.z);
  if (blowing) {
    if (braced) { f.gust.steady += dt; f.tip = Math.max(0, f.tip - dt * 2); } else if (f.down <= 0) {
      sk.x += R.e.lx * F.push * dt; sk.z += R.e.lz * F.push * dt;
      f.tip += dt / F.tip * (Math.abs(sk.speed) > 0.5 ? 1 : 0.45);
      if (f.tip >= 1) { f.tip = 0; f.down = F.down; f.blown++; f.gust.fell = true; ev(g, 'blown', { lost: multiplier(g) > 1 }); g.level = 0; }
    }
    R = onRidge(g, sk.x, sk.z);
  } else f.tip = Math.max(0, f.tip - dt);
  f.left = R.left;
  if (R.left < F.edge && !(f.down > 0 && f.fell)) {
    // the cornice breaks off before you: a step back onto the crest, and a fright
    f.broke++; f.down = F.down; g.level = 0; g.points = Math.max(0, g.points - F.cost);
    ev(g, 'cornice', { x: R.e.x + R.e.lx * R.e.d, z: R.e.z + R.e.lz * R.e.d, lx: R.e.lx, lz: R.e.lz, cost: F.cost });
    sk.x = R.e.x - R.e.lx * 1.2; sk.z = R.e.z - R.e.lz * 1.2; sk.speed = 0;
  } else if (R.lee < -26) { sk.x += R.e.lx * 3 * dt; sk.z += R.e.lz * 3 * dt; } // (not down the flank)
  sk.y = g.height(sk.x, sk.z);
  sk.theta = slopeAlong(G, sk.heading);
  g.s = R.s;
  if (R.s > g.furthest) { g.points += (R.s - g.furthest) * POINTS.ridge * multiplier(g); g.furthest = R.s; }
  g.pulse += (138 + 14 * Math.abs(sk.speed) / F.v - g.pulse) * Math.min(1, dt / 6);
  if (Math.hypot(PLACES.summit.x - sk.x, PLACES.summit.z - sk.z) < 5 || R.s > S.to - 2) { ev(g, 'top'); advance(g); }
}

// --- Down ----------------------------------------------------------------------------------------------------------------------------
/** Knee-deep, soft and a little quicker to turn than the piste; the legs' state in the edges */
const POWDER = { ...SKI_PARAMS, mu: 0.025, turnRate: 2.2, maxSpeed: 25, snow: () => 0.85, edges: { ...SKI_PARAMS.edges, roll: 5, over: 1.18, deep: { mu: 0.018, drag: 0.0016, hold: 0.88, soft: 1.8 } } };
const TIRED = { ...POWDER, edges: { ...POWDER.edges, roll: 3.1, deep: { ...POWDER.edges.deep, hold: 0.62 } } };
export function stepDown(g, input, dt, S, T = TOUR) {
  const r = g.r, U = g.turn;
  const inp = { steer: input.steer || 0, tuck: input.forward || 0, brake: input.back || 0, spin: 0, flip: 0, grab: !!input.hold };
  let left = Math.min(dt, 0.1);
  while (left > 1e-6) {
    const h = Math.min(1 / 120, left), l = stepRider(r, inp, h, g.height, g.legs < 0.08 ? TIRED : POWDER);
    if (l && l.time > 0.25) { ev(g, 'land', { quality: l.quality, impact: l.impact }); if (l.quality === 'crash') { g.crashes++; g.points = Math.max(0, g.points - POINTS.crash); g.level = 0; ev(g, 'crash', { cost: POINTS.crash }); } }
    left -= h;
  }
  const v = riderSpeed(r), G = ground(g, r.x, r.z);
  g.topSpeed = Math.max(g.topSpeed, v);
  // the turns: from flat to flat; leant enough and like the one before, they come in a rhythm
  const lean = r.lean, side = Math.abs(lean) > 0.12 ? Math.sign(lean) : 0;
  U.t += dt; U.idle += dt;
  U.peak = Math.max(U.peak, side === U.side ? Math.abs(lean) : 0);
  if (side && side !== U.side) {
    const W = T.turns, good = U.side && U.t >= W.min && U.t <= W.max && U.peak >= W.lean && v > W.speed && !r.airborne;
    if (good) {
      const like = U.last ? U.t / U.last : 1, even = like >= W.alike[0] && like <= W.alike[1];
      U.n++; U.idle = 0;
      if (even) { U.clean++; U.row++; U.best = Math.max(U.best, U.row); raise(g, W.up); } else { U.row = 0; lower(g, 0.5); }
      const got = give(g, POINTS.turn * (0.7 + 0.5 * clamp((v - 6) / 10, 0, 1)) * (g.legs < 0.08 ? 0.5 : 1));
      ev(g, 'turn', { even, got, side: U.side, row: U.row });
      U.last = U.t;
    } else if (U.side) U.last = 0;
    U.side = side; U.t = 0; U.peak = Math.abs(lean);
  }
  if (U.idle > T.turns.idle && v > 3) { U.idle = 0; U.row = 0; U.last = 0; if (lower(g, 1)) ev(g, 'idle'); }
  g.legs = Math.max(0, g.legs - (T.legs.turn * Math.min(1.4, Math.abs(lean) / 0.7) + T.legs.tuck * inp.tuck + 0.008 * inp.brake) * dt);
  g.pulse += (118 + 48 * Math.min(1, Math.abs(lean) + 0.3 * inp.tuck) - g.pulse) * Math.min(1, dt / 6);
  // the safe spots: stop there, breathe, let Flurina come
  g.spotNear = null;
  if (S.id === 'taelli') SPOTS.forEach((p, k) => {
    if (g.spots[k]) return;
    const d = Math.hypot(p.x - r.x, p.z - r.z);
    if (d < T.spotR) { g.spotNear = k; if (v < T.spotStop) { U.idle = 0; if ((g.spotT += dt) >= T.spotS) { g.spots[k] = 'stopped'; g.spotT = 0; g.legs = Math.min(1, g.legs + T.legs.rest); ev(g, 'spot', { k, got: give(g, POINTS.spot, true) }); } } } else if (g.s > p.s + 45) g.spots[k] = 'passed';
  });
  const s = lineAlong(DOWN_ROUTE, r.x, r.z);
  if (s > S.from - 40 && s < S.to + 80) g.s = s;
  g.furthest = Math.max(g.furthest, g.s);
  if (S.key != null && g.s < 330) stepSnow(g, r.x, r.z, G, true, dt, S, T); else { if (S.key != null) settleKey(g, S.key); stepSnow(g, r.x, r.z, G, true, dt, {}, T); }
  if (g.slab.caught) return;
  strayed(g, r.x, r.z, S, T.off.ski);
  if (g.s >= S.to - 6) { if (S.id === 'meder') ev(g, 'home'); advance(g); }
}

export const timePoints = (g) => (STAGES[g.i].id === 'done' ? Math.round(POINTS.time * clamp((POINTS.slow - g.run) / (POINTS.slow - POINTS.fast), 0, 1)) : 0);
export const tourScore = (g) => Math.round(g.points + timePoints(g));
/** The minute of the day: from stage to stage, by the way made in it */
export function clockMinute(g) {
  const S = STAGES[g.i], a = STAGES[Math.max(0, g.i - 1)].clock, b = S.clock;
  const f = S.kind === 'lapse' ? smooth(g.t / S.s) : S.kind ? clamp((g.furthest - S.from) / (S.to - S.from), 0, 1) : clamp(g.t / 20, 0, 1);
  return a + (b - a) * f;
}

// --- What Flurina says --------------------------------------------------------------------------------------------------------------
export const SAY = {
  start: ['Slowly to begin with. If you can still talk, the pace is right.', 'Am Anfang langsam. Solange du noch reden kannst, stimmt das Tempo.'],
  gapCore: ['Behind the gap keep left, well out into the basin. The north slope on the right is loaded.', 'Hinter der Lücke links halten, weit ins Becken hinaus. Der Nordhang rechts ist geladen.'],
  gapFree: ['The slope on the right is fine today. Stay up in it and we save the climb back out.', 'Der Hang rechts geht heute. Bleib oben drin, dann sparen wir den Gegenanstieg.'],
  wallCore: ['Now the steep slope. Round to the left, where it is flattest, one at a time.', 'Jetzt der Steilhang. Links herum, wo er am flachsten ist, einzeln.'],
  wallFree: ['The steep slope is sound today: straight up to the ridge, with kick turns.', 'Der Steilhang hält heute: direkt zum Grat hinauf, mit Spitzkehren.'],
  pack: ['Blown bare up there. Skis on the pack!', 'Da oben ist alles abgeblasen. Ski auf den Rucksack!'],
  ridge: ['When a gust comes, stand still. And stay off the edge on the left: cornices!', 'Wenn eine Böe kommt, steh still. Und weg von der Kante links: Wechten!'],
  top: ['The Pischahorn! Look at that sea of fog.', 'Das Pischahorn! Schau dir dieses Nebelmeer an.'],
  downCore: ['Not straight in: the south-west slope is loaded. Over the shoulder on the right.', 'Nicht direkt hinein: Der Südwesthang ist geladen. Rechts über die Schulter.'],
  downFree: ['The south-west slope is sound. Straight in, one at a time. You first!', 'Der Südwesthang hält. Direkt hinein, einzeln. Du zuerst!'],
  spot: ['What snow! Breathe, then on down the Tälli.', 'Was für ein Schnee! Schnauf durch, dann weiter durchs Tälli.'],
  meder: ['The Tschuggenmeder. Stay on the back, there is a deep gully on both sides.', 'Der Tschuggenmeder. Bleib auf dem Rücken, links und rechts ist ein tiefes Tobel.'],
  whumpf: ['Did you hear that? Out of here!', 'Hast du das gehört? Raus hier!'],
  free: ['Are you all right? Good thing you had the airbag. We go the other way.', 'Alles gut? Zum Glück hattest du den Airbag. Wir gehen aussen herum.'],
  red: ['You are panting. A flatter track, shorter steps.', 'Du keuchst ja. Flachere Spur, kleinere Schritte.'],
  right: ['I see it the same way.', 'Das sehe ich genauso.'],
  wrong: ['Look at the aspects again. I have marked it properly.', 'Schau nochmals auf die Exposition. Ich habe es richtig eingezeichnet.']
};
export const says = ([en, de]) => msg(en, de);

// --- The bots (the calibration, the tests) ------------------------------------------------------------------------------------------
const aimAhead = (pts, x, z, d) => pointAt(pts, lineAlong(pts, x, z) + d);
/** On skins along `line`: as steep as `aim`, with kick turns; `skill` 0..1: how well the kick is timed and the pulse kept */
export function skinBot(g, line, { aim = 13 * DEG, skill = 1, wide = 15 } = {}) {
  const sk = g.sk, T = TOUR;
  if (g.kick) { const k = g.kick.t / T.kick.s; return { tap: !g.kick.said && k > (skill > 0.6 ? 0.55 : 0.85) }; }
  const e = aimAhead(line, sk.x, sk.z, 26), G = ground(g, sk.x, sk.z, {}), bearing = Math.atan2(e.x - sk.x, e.z - sk.z);
  let want = bearing;
  if (slopeAlong(G, bearing) > aim && G.slope > aim) {
    const a = Math.acos(clamp(Math.tan(aim) / Math.tan(G.slope), -1, 1)), side = Math.sign(wrapPi(bearing - G.up)) || 1, cur = Math.sign(wrapPi(sk.heading - G.up)) || side;
    const near = aimAhead(line, sk.x, sk.z, 0), off = (near.x - sk.x) * Math.cos(G.up) - (near.z - sk.z) * Math.sin(G.up);
    let use = cur !== side && Math.abs(off) > wide ? side : cur;
    if (use !== cur && sk.moved - (g.kickAt ?? -99) <= 14) use = cur;
    want = G.up + use * a;
    if (use !== cur && G.slope > T.kick.from && sk.moved - (g.kickAt ?? -99) > 14) return { tap: true };
  }
  const tooFast = g.pulse > (skill > 0.6 ? 160 : 186), lazy = skill > 0.6 && g.pulse < 138 && !g.red;
  return { forward: tooFast ? 0 : 1, push: lazy, steer: clamp(wrapPi(want - sk.heading) * 3, -1, 1), tap: false };
}
/** On the ridge: along the crest, a little to the windward side; standing in the gusts */
export function footBot(g, { skill = 1 } = {}) {
  const sk = g.sk, f = g.foot, R = onRidge(g, sk.x, sk.z), p = upAt(R.s + 9), w = 2.2;
  const brace = f.gust && f.gust.t > TOUR.foot.warn - (skill > 0.6 ? 0.25 : -0.7);
  return { forward: brace ? 0 : 1, hold: !!brace, steer: clamp(wrapPi(Math.atan2(p.x - R.e.lx * w - sk.x, p.z - R.e.lz * w - sk.z) - sk.heading) * 3, -1, 1) };
}
/** Skiing along `line` in turns of `period` s, `wide` rad either side; stops at the safe spots if `stops` */
export function skiBot(g, line, { period = 2.9, wide = 0.62, vmax = 15, stops = true } = {}) {
  const r = g.r, v = riderSpeed(r), s = lineAlong(line, r.x, r.z), e = pointAt(line, s + 14 + v * 1.1);
  const k = g.spots.findIndex((x) => !x), spot = stops && STAGES[g.i].id === 'taelli' && k >= 0 ? SPOTS[k] : null, d = spot ? Math.hypot(spot.x - r.x, spot.z - r.z) : Infinity;
  const travel = v > 0.8 ? Math.atan2(r.vx, r.vz) : r.heading;
  if (spot && d < 4 + v * v / 11 + 6) return { steer: d > 9 ? clamp(wrapPi(Math.atan2(spot.x - r.x, spot.z - r.z) - travel) * 2, -1, 1) : 0, back: d < 12 || v > 5 ? 1 : 0, forward: 0 };
  const swing = spot && d < 45 ? 0 : Math.sin((g.run / period) * TAU) * wide;
  return { steer: clamp(wrapPi(Math.atan2(e.x - r.x, e.z - r.z) + swing - travel) * 2.1, -1, 1), forward: v < 7 ? 1 : 0, back: v > vmax ? clamp((v - vmax) / 5, 0, 1) : 0 };
}

// --- The mission ----------------------------------------------------------------------------------------------------------------------
const fmt = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.max(0, Math.round(m / 10) * 10)} m`);
const masl = (g) => Math.round((stageOf(g).kind === 'ski' ? g.r.y : g.sk.y) + 1558);
/** The hint under the step: what matters most right now */
function hintOf(g) {
  const S = stageOf(g), L = g.slab;
  if (L.caught > 0) return msg('Caught by the slab, the airbag is open', 'Vom Schneebrett erfasst, der Airbag ist offen');
  if (L.exposed) return msg('Steep and loaded: get out of this slope!', 'Steil und geladen: Raus aus diesem Hang!');
  if (g.astray) return msg('Too far off: back to the line', 'Zu weit weg: zurück zur Linie');
  if (S.kind === 'skin') {
    if (g.kick) return msg('Once more, in the green: flick the heel', 'Nochmals drücken, wenn es grün ist: Ferse ausschlagen');
    if (g.sk.slipping) return msg('Too steep for the skins: across the slope', 'Zu steil für die Felle: quer zum Hang');
    if (g.red) return msg('Pulse in the red: a flatter track, or let go for a moment', 'Puls im roten Bereich: flachere Spur oder kurz loslassen');
    if (g.sk.slope > 17 * DEG && g.sk.theta > 15 * DEG) return msg('Steep: across it, with kick turns', 'Steil: quer hinauf, mit Spitzkehren');
    return null;
  }
  if (S.kind === 'foot') return g.foot.gust ? msg('Gust! Hold and stand still', 'Böe! Halten und stehen bleiben') : g.foot.left < 3 ? msg('Too close to the cornice: to the right!', 'Zu nah an der Wechte: nach rechts!') : null;
  if (S.kind === 'ski') {
    if (g.spotNear != null) return msg('Safe spot: stop and wait for Flurina', 'Sicherer Punkt: anhalten und auf Flurina warten');
    if (g.legs < 0.12) return msg('Your legs are burning: stop at the next safe spot', 'Die Beine brennen: Halt am nächsten sicheren Punkt');
  }
  return null;
}
const END = { start: upAt(CUT.a), gap: upAt(CUT.gap[1]), headwall: upAt(CUT.wall[1]), ridge: PLACES.summit, taelli: downAt(CUT.valley[1]), meder: downAt(CUT.meder[1]) };
/** The next place to make for: the safe spot, the end of the leg */
export function targetOf(g) {
  const S = stageOf(g);
  if (S.id === 'taelli') { const k = g.spots.findIndex((x) => !x); if (k >= 0) return { x: SPOTS[k].x, z: SPOTS[k].z, r: TOUR.spotR, style: 'plain' }; }
  const e = END[S.id];
  return e ? { x: e.x, z: e.z, r: S.kind === 'foot' ? 5 : 12, style: 'plain' } : null;
}
const step = (id, title, last, text, extra = {}) => ({
  id, title, allowModes: ['person', 'lift'], ...extra,
  check(ctx, state) {
    const g = state.game;
    if (g.failed) return { done: false, fail: 'A second slab. The airbag has kept you on top again, but here the tour ends: Flurina calls it off.', text: '', progress: null, target: null, hint: null };
    if (ctx.t > TOUR.limitMs) return { done: false, fail: 'The sun is gone behind the mountains: too late for the descent today.', text: '', progress: null, target: null, hint: null };
    const S = stageOf(g), first = stageIndex(id === 'gap' ? 'start' : id === 'headwall' ? 'lapse2' : id === 'ridge' ? 'pack' : id === 'meder' ? 'lapse3' : last), all = STAGES[AT[last]];
    const progress = S.kind && S.kind !== 'lapse' ? clamp((g.furthest - (STAGES[first].from ?? S.from)) / (all.to - (STAGES[first].from ?? S.from)), 0, 1) : null;
    return { done: g.i > AT[last], progress, text: text(g, S), target: targetOf(g), hint: hintOf(g) };
  }
});
const lapseText = (g) => msg('Time lapse · {t}', 'Zeitraffer · {t}', { t: `${Math.floor(clockMinute(g) / 60)}:${String(Math.floor(clockMinute(g) % 60)).padStart(2, '0')}` });
const wayText = (g, S) => {
  if (S.id === 'done') return msg('On the Flüelastrasse', 'An der Flüelastrasse');
  if (S.kind === 'lapse') return lapseText(g);
  const e = targetOf(g), w = S.kind === 'ski' ? g.r : g.sk;
  return msg('{h} m a.s.l. · {d} to go', '{h} m ü. M. · noch {d}', { h: masl(g), d: e ? fmt(Math.hypot(e.x - w.x, e.z - w.z)) : '' });
};

export const PISCHAHORN_MISSION = {
  id: 'pischahorn-skitour',
  title: 'Ski tour on the Pischahorn',
  intro: 'A cold clear afternoon above a sea of fog. With Flurina you take the Pischabahn up to 2483 m and go on skins to the Pischahorn (2979 m), then down the Mattjisch Tälli in the powder. In the cabin you read the avalanche bulletin: which of the three key slopes lies in its core zone? Those you go round, the others you may take directly. Up: keep the pulse in the green, Space is a kick turn, a second tap flicks the heel. On the ridge you stand still in the gusts. Down: even turns raise the multiplier.',
  mode: 'person',
  allowModes: ['person', 'lift'],
  season: 'winter',
  time: 'golden',
  weather: 'fogsea',
  features: ['pischahorn'],
  props: [],
  colour: '#2f7fd6',
  icon: 'skitour',
  scoreMode: true,
  scoreUnit: 'pts',
  medals: { gold: 11000, silver: 7500, bronze: 4000 },
  finish: 'At the Flüelastrasse, 1075 metres of powder below the summit. Your track shines up there in the last sun, and beside the road the skis run back to the Pischabahn by themselves.',
  start: { x: PLACES.valley.x + 7, z: PLACES.valley.z + 9, heading: Math.atan2(-7, -9) },
  pin: { x: PLACES.valley.x + 7, z: PLACES.valley.z + 9 },
  createState() { return { game: createTour(() => 860) }; }, // (the runtime makes its own, on the terrain)
  score: (state) => (state.game ? tourScore(state.game) : 0),
  objectives: [
    step('plan', 'Up with the Pischabahn', 'ride', (g, S) => (S.id === 'valley' ? msg('Get into the cabin', 'In die Kabine einsteigen') : g.plan.done ? msg('On the way up to Pischa, 2483 m', 'Unterwegs nach Pischa, 2483 m') : msg('Mark the slopes in the core zone', 'Markiere die Hänge in der Kernzone'))),
    step('skins', 'Skins on', 'skins', (g) => msg('Ski {i} of 2: tap when the needle is in the middle', 'Ski {i} von 2: Tippe, wenn der Zeiger in der Mitte ist', { i: Math.min(2, g.skins.n + 1) })),
    step('gap', 'Over the gap into the basin', 'gap', wayText),
    step('headwall', 'Up the steep slope to the ridge', 'headwall', wayText),
    step('ridge', 'On foot along the ridge', 'ridge', (g, S) => (S.id === 'pack' ? msg('Hold: skis on the pack', 'Halten: Ski auf den Rucksack') : wayText(g, S))),
    step('summit', 'On the summit', 'summit', () => msg('Look round, then hold: skins off, boots closed', 'Schau dich um, dann halten: Felle ab, Schuhe zu')),
    step('taelli', 'Down into the Mattjisch Tälli', 'taelli', wayText),
    step('meder', 'Over the Tschuggenmeder to the road', 'meder', wayText)
  ],
  summary(state) {
    const g = state.game;
    if (!g) return [];
    const good = g.choices.filter((c, k) => (c === 'direct' && !g.critical[k]) || (c === 'safe' && g.critical[k])).length;
    return [
      msg('{r} of 3 slopes read right · {c} of 3 taken the right way{s}', (p) => `${p.r} von 3 Hängen richtig eingeschätzt · ${p.c} von 3 richtig begangen${p.n ? ` · ${p.n} ${p.n === 1 ? 'Schneebrett' : 'Schneebretter'}` : ''}`, { r: g.plan.right, c: good, n: g.slab.n, s: g.slab.n ? ` · ${g.slab.n} slab` : '' }),
      msg('{k} clean kick turns, {b} caught · {h} gusts stood', '{k} saubere Spitzkehren, {b} verhängt · {h} Böen gestanden', { k: g.kicks.clean, b: g.kicks.stuck, h: g.foot?.held ?? 0 }),
      msg('{n} turns, {b} in one rhythm · top speed {v} km/h · {t} points for the time', '{n} Schwünge, {b} in einem Rhythmus · Höchsttempo {v} km/h · {t} Punkte für die Zeit', { n: g.turn.n, b: g.turn.best, v: Math.round(g.topSpeed * 3.6), t: timePoints(g) })
    ];
  }
};
export const PISCHAHORN_MISSIONS = [PISCHAHORN_MISSION];
