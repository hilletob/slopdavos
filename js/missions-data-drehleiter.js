import { msg } from './messages.js';
import { clamp, driveLine, driveObjective, driveOf, driveState, share } from './missions-data-blaulicht.js';

// js/missions-data-drehleiter.js
// The turntable ladder (js/missions-data.js spreads DREHLEITER_MISSIONS into MISSIONS; js/missions-drehleiter.js is the
// runtime: the vehicle, the people, the basket's display). No three.js and no DOM in here: tests/missions-drehleiter.test.mjs
// plays it with bots.
//
//   feuerwehr-drehleiter   Evening in the Herti quarter: something smoulders in the cellar of a block of flats, the smoke
//                          has filled the stairwell, and the people stand on their balconies. The ladder goes from the
//                          depot in Platz down the Promenade, along the Talstrasse and into the Hertistrasse, 2.1 km. Where
//                          one stops it decides how far it reaches. Then the three levers: turn, extend, raise. The basket
//                          carries three; the more are in it, the less far out it may go before the safety cuts out. It
//                          swings when it is stopped hard, and in the gusts. Who climbs in needs it still, close to the
//                          railing and at its height. Each balcony's air runs out at its own rate, the top ones first.
//
// The block stands there (js/hertistrasse-data.js has its survey: the walls, the six rows of balconies on the street's
// side); that it burns in its cellar is made up. The ladder's numbers are those of its kind (30 m long, about 18 m out,
// less with more people in the basket), not of the one Davos has.

// --- The places --------------------------------------------------------------------------------------------------------------
export const DEPOT = { x: -870.2, z: 561.7, heading: Math.atan2(-0.857, -0.515) };
export const ROUTE_PTS = [
  -870.2, 561.7, -875.6, 562.6, -882.7, 573.9, -901, 597.9, -910.6, 607.9, -939.7, 633.6, -934.7, 636.4, -926.3, 637.9, -884.4, 629.1, -872.1, 629.3, -859, 634.5, -826.9, 658.5,
  -814.6, 666.1, -807, 666.4, -798.5, 662.5, -760.1, 586, -754.6, 578, -687.6, 498.5, -635, 420.3, -627.9, 413.5, -605.2, 396.1, -535, 333.9, -500.2, 308.3, -487.3, 293.4,
  -481.8, 283.7, -472.1, 259.5, -437.1, 150.4, -427.6, 128.6, -353.6, 10, -328.8, -22, -292.8, -62, -79, -288.9, -25.5, -323.1, 72, -374.6, 275.5, -493.8, 359.9, -433.4,
  370.4, -424.2, 376.2, -416.9, 382, -405.6, 386.7, -392.7, 396.1, -360.4, 399.4, -346, 400.6, -329.8, 401.6, -305
];
export const STOP = { x: 403, z: -300, r: 7 };
export const CLOSED = { x: 401, z: -302, near: 34, far: 56, cones: [{ x: 399.6, z: -343, a: 0 }, { x: 401.2, z: -262, a: 0 }] };

/** The side with the balconies: its three stacks one behind the other (from the south-west: A, B, C), each { o, u (along
 *  it), n (outwards), L }, as js/hertistrasse-data.js has them; a balcony stands DEPTH m out, its railing RAIL m high */
const front = (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L; return { o: { x: a[0], z: a[1] }, u: { x: ux, z: uz }, n: { x: -uz, z: ux }, L }; };
export const STACKS = { A: front([421.83, -309.5], [418.16, -298.98]), B: front([420.05, -298.33], [418.04, -292.56]), C: front([419.22, -292.15], [417.85, -288.23]) };
export const FLOORS = [-12.43, -9.44, -6.45, -3.46, -0.47, 2.52];
export const DEPTH = 1.4, RAIL = 1.0, ROOF = 5.78, GROUND = -15.7;
/** A point on a balcony: `s` m along its stack, `out` m from the wall */
export function balcony(stack, floor, s, out = 0.75) {
  const F = STACKS[stack];
  return { x: F.o.x + F.u.x * s + F.n.x * out, y: FLOORS[floor], z: F.o.z + F.u.z * s + F.n.z * out };
}
/** Where they gather: on the lawn past the engine's nose */
export const SAFE = { x: 408.5, z: -287.5 };

// --- The ladder and the people --------------------------------------------------------------------------------------------------
export const LADDER = {
  pivot: { y: 3.15, z: -2.35 }, // the turntable over the rear axle (in the vehicle's frame)
  min: 6.4, max: 30, low: -0.3, high: 1.27, rest: 0.02, // m long, rad up
  seat: 1.05, sill: 0.55, // the basket's middle ahead of the ladder's tip, its floor below it
  turn: 0.3, lift: 0.15, run: 1.9, tip: 3.1, // rad/s, rad/s, m/s; how fast the tip may go sideways
  start: 2.2, stop: 4.5, // 1/s: how fast the levers take hold and let go
  sway: { w: 2.5, damp: 0.24, push: 0.075, most: 1.1 },
  reach: [21.8, 20.8, 19.7, 18.6], // m out from the turntable's middle, by how many are in the basket
  seats: 3, half: 0.62, // people; the basket's half depth
  // getting in: how far off the railing, beside its middle, above the balcony's floor; how still
  gap: 1.05, side: 1.45, under: -0.35, over: 1.35, still: 0.42, calm: 0.34, boardS: 1.15,
  ground: 0.75, landS: 0.75, // the basket's floor over the ground to step out, s a head
  gust: { every: [10, 15], s: 2.4, push: 1.5, warn: 1.6 },
  cool: 2.6, hard: 0.75 // s before the next knock counts
};
export const GROUPS = [
  { id: 'couple', stack: 'A', floor: 2, s: 7.9, n: 2, rate: 0.3 },
  { id: 'family', stack: 'B', floor: 4, s: 3.0, n: 2, rate: 0.62 },
  { id: 'elder', stack: 'A', floor: 5, s: 3.0, n: 1, rate: 0.86, slow: 1.9 },
  { id: 'cat', stack: 'C', floor: 3, s: 2.0, n: 1, rate: 0.4, cat: true },
  { id: 'late', stack: 'A', floor: 4, s: 6.6, n: 1, rate: 0.8, from: 42 }
];
// Where it burns: `stack`, `s` m along it, `y` the flames' foot, `wide` m, `h` how high they stand (1: about 3 m), `out` m
// from the wall, `from`: s after the ladder has come. In the entrance and the cellar's windows at first, then in the flats
// on the ground floor, after the surge in the one above; never on a balcony with people, nor right under one
export const FIRES = [
  { stack: 'B', s: 3.06, y: GROUND + 0.1, wide: 1.5, h: 0.8, out: 0.25, from: -20 },
  { stack: 'A', s: 2.4, y: GROUND + 0.1, wide: 1.1, h: 0.5, out: 0.2, from: -20 },
  { stack: 'A', s: 8.4, y: GROUND + 0.1, wide: 1.1, h: 0.45, out: 0.2, from: -8 },
  { stack: 'B', s: 3.0, y: FLOORS[0] + 0.2, wide: 2.4, h: 0.75, out: 0.35, from: -4 },
  { stack: 'A', s: 3.0, y: FLOORS[0] + 0.2, wide: 2.0, h: 0.8, out: 0.35, from: 30 },
  { stack: 'B', s: 3.0, y: FLOORS[1] + 0.2, wide: 2.0, h: 0.8, out: 0.35, from: 62 },
  { stack: 'C', s: 2.0, y: FLOORS[0] + 0.2, wide: 1.8, h: 0.7, out: 0.35, from: 75 }
];
/** How high fire `f` stands now, 0-1: it rises within 8 s; `over`: s since everyone is down (the crew puts it out) */
export const fireAt = (f, g, over = 0) => clamp(((g.started ? g.t : 0) - f.from) / 8, 0, 1) * clamp(1 - over / 9, 0, 1);
export const PEOPLE = GROUPS.reduce((n, g) => n + g.n, 0);
export const SURGE = { at: 62, k: 1.4 }; // (s: the smoke comes through the doors of the upper floors)
export const POINTS = { drive: 300, driveFast: 125, driveSlow: 280, crash: 30, person: 120, air: 1.6, cat: 60, steady: 40, most: 4, knock: 40, time: 500, timeFast: 95, timeSlow: 330 };

export function createLadder() {
  return {
    started: false, done: false, t: 0, truck: null, yaw: 0, up: LADDER.rest, len: LADDER.min, vYaw: 0, vUp: 0, vLen: 0,
    sway: { s: 0, vs: 0, u: 0, vu: 0 }, tip: { x: 0, y: 0, z: 0 }, base: null, v: 0, limit: 0, cut: false,
    load: [], groups: GROUPS.map((q) => ({ ...q, air: 100, left: q.n, out: 0, here: !q.from, crew: false, got: 0 })),
    board: 0, at: -1, land: 0, onGround: false, saved: 0, streak: 0, steady: 0, clean: true, knocks: 0, cool: 0, gust: 0, gustDir: 1, nextGust: 9, surge: false, near: null, events: []
  };
}
/** The vehicle has stopped: from here on it stands on its outriggers. `truck`: { x, y, z, heading } */
export function park(g, truck) { g.truck = truck; g.started = true; place(g, 0); g.events.length = 0; }

const wrap = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
/** The turntable's middle in the world */
export function pivotOf(g, L = LADDER) { const q = g.truck, s = Math.sin(q.heading), c = Math.cos(q.heading); return { x: q.x + s * L.pivot.z, y: q.y + L.pivot.y, z: q.z + c * L.pivot.z }; }
/** The basket's floor for a pose of the levers, without the sway: { x, y, z, out } */
export function basketAt(g, yaw = g.yaw, up = g.up, len = g.len, L = LADDER) {
  const P = pivotOf(g, L), out = len * Math.cos(up) + L.seat, a = g.truck.heading + yaw;
  return { x: P.x + Math.sin(a) * out, y: P.y + len * Math.sin(up) - L.sill, z: P.z + Math.cos(a) * out, out };
}
/** The levers for the basket's floor at a point: { yaw, up, len } (beyond the reach: as near as it goes) */
export function leversFor(g, p, L = LADDER) {
  const P = pivotOf(g, L), out = Math.hypot(p.x - P.x, p.z - P.z) - L.seat, rise = p.y + L.sill - P.y;
  return { yaw: wrap(Math.atan2(p.x - P.x, p.z - P.z) - g.truck.heading), up: clamp(Math.atan2(rise, out), L.low, L.high), len: clamp(Math.hypot(out, rise), L.min, L.max) };
}
function place(g, dt, L = LADDER) {
  const b = basketAt(g), a = g.truck.heading + g.yaw, S = g.sway, old = g.tip;
  const x = b.x + Math.cos(a) * S.s, z = b.z - Math.sin(a) * S.s, y = b.y + S.u;
  g.v = dt > 0 ? Math.hypot(b.x - g.base.x, b.y - g.base.y, b.z - g.base.z) / dt : 0;
  g.base = b; g.tip = { x, y, z }; g.was = old;
  g.limit = b.out / L.reach[Math.min(L.reach.length - 1, g.load.length)];
}
/** How the basket stands to a balcony: { gap (m from the railing), side (m beside its middle), high (m over its floor) } */
export function standing(g, q, L = LADDER) {
  const F = STACKS[q.stack], dx = g.tip.x - F.o.x, dz = g.tip.z - F.o.z;
  return { gap: dx * F.n.x + dz * F.n.z - DEPTH - 0.06 - L.half, side: dx * F.u.x + dz * F.u.z - q.s, high: g.tip.y - FLOORS[q.floor] };
}
/** Still enough to climb in or out */
export const calm = (g, L = LADDER) => g.v < L.still && Math.hypot(g.sway.s, g.sway.u) < L.calm;
const fits = (d, L) => d.gap < L.gap && Math.abs(d.side) < L.side && d.high > L.under && d.high < L.over;

/**
 * One step. `input`: { turn (+ to the left), run (+ out), lift (+ up) }, each -1..1. What happened is in g.events.
 */
export function stepLadder(g, dt, input, L = LADDER) {
  if (!g.started || g.done) return;
  const ev = (kind, o = {}) => g.events.push({ kind, ...o });
  g.t += dt; g.cool = Math.max(0, g.cool - dt);
  // the levers: they take hold softly; far out the turntable turns slower, for the tip's sake
  const far = Math.max(6, g.base.out), top = { turn: Math.min(L.turn, L.tip / far), lift: Math.min(L.lift, L.tip / g.len), run: L.run };
  const ease = (v, want) => v + (want - v) * Math.min(1, dt * (Math.abs(want) > Math.abs(v) ? L.start : L.stop));
  const v0 = { t: g.vYaw * far, u: g.vUp * g.len };
  g.vYaw = ease(g.vYaw, clamp(input.turn || 0, -1, 1) * top.turn); g.vUp = ease(g.vUp, clamp(input.lift || 0, -1, 1) * top.lift); g.vLen = ease(g.vLen, clamp(input.run || 0, -1, 1) * top.run);
  const yaw = wrap(g.yaw + g.vYaw * dt), low = Math.abs(yaw) < 0.5 ? L.rest : L.low; // (not down onto its own cab)
  let up = clamp(g.up + g.vUp * dt, Math.min(low, g.up), L.high), len = clamp(g.len + g.vLen * dt, L.min, L.max);
  // the safety cuts out what would carry the basket further out than its load allows
  const most = L.reach[Math.min(L.reach.length - 1, g.load.length)], out = (u, l) => l * Math.cos(u) + L.seat;
  const over = out(up, len) > most;
  if (over && out(up, len) > out(g.up, g.len)) {
    if (out(g.up, len) > most && len > g.len) { len = g.len; g.vLen = 0; }
    if (out(up, len) > most && out(up, len) > out(g.up, len)) { up = g.up; g.vUp = 0; }
    if (!g.cut && g.t - (g.cutT ?? -9) > 5) { g.cutT = g.t; ev('cut'); }
    g.cut = true;
  } else if (out(up, len) < most - 0.4) g.cut = false;
  g.yaw = Math.abs(yaw) < 0.5 && up < L.rest - 0.005 ? g.yaw : yaw; g.up = up; g.len = len;
  // the sway: from the levers' jerks and the wind
  const S = g.sway, W = L.sway;
  if (g.gust > 0) g.gust -= dt; else if ((g.nextGust -= dt) <= 0) { g.gust = L.gust.s; g.gustDir = -g.gustDir; g.nextGust = L.gust.every[0] + ((g.t * 7.31) % 1) * (L.gust.every[1] - L.gust.every[0]); ev('gust'); }
  const blow = g.gust > 0 ? L.gust.push * g.gustDir * Math.sin(Math.PI * clamp(1 - g.gust / L.gust.s, 0, 1)) * clamp((g.tip.y - GROUND) / 16, 0.1, 1) : 0;
  const slack = 0.35 + 0.65 * (g.len / L.max), as = -(g.vYaw * far - v0.t) / dt, au = -(g.vUp * g.len - v0.u) / dt;
  S.vs += (-W.w * W.w * S.s - 2 * W.damp * W.w * S.vs + (as * W.push * 4 + blow) * slack) * dt; S.vu += (-W.w * W.w * 1.7 * S.u - 2 * W.damp * W.w * S.vu + au * W.push * 3 * slack) * dt;
  S.s = clamp(S.s + S.vs * dt, -W.most, W.most); S.u = clamp(S.u + S.vu * dt, -W.most, W.most);
  place(g, dt);
  keepOff(g, ev, L);
  people(g, dt, ev, L);
}
/** The basket against the house: pushed off, and a knock if it came fast */
function keepOff(g, ev, L) {
  const b = g.tip;
  if (b.y > ROOF + 0.3) return;
  for (const k of ['A', 'B', 'C']) {
    const F = STACKS[k], dx = b.x - F.o.x, dz = b.z - F.o.z, s = dx * F.u.x + dz * F.u.z, d = dx * F.n.x + dz * F.n.z - DEPTH - 0.06 - L.half;
    if (s < -0.7 || s > F.L + 0.7 || d > 0 || d < -4) continue;
    // (back to where the railing is, by the ladder's length)
    const hard = g.v, a = g.truck.heading + g.yaw, along = -(Math.sin(a) * F.n.x + Math.cos(a) * F.n.z) * Math.cos(g.up);
    if (along > 0.2) g.len = Math.max(L.min, g.len + (d - 0.02) / along); else g.yaw -= g.vYaw * 0.05;
    g.vLen = Math.min(0, g.vLen); g.vYaw *= 0.2; g.vUp *= 0.5;
    place(g, 0);
    if (hard > L.hard && g.cool <= 0) { g.cool = L.cool; g.knocks++; g.streak = 0; g.clean = false; g.sway.vs += 0.9 * Math.sign(g.sway.vs || 1); ev('knock'); }
    return;
  }
}
function people(g, dt, ev, L) {
  if (!g.surge && g.t > SURGE.at) { g.surge = true; ev('surge'); }
  for (const q of g.groups) {
    if (!q.here && q.from && g.t > q.from) { q.here = true; ev('late', { id: q.id }); }
    if (!q.here || !q.left || q.crew) continue;
    q.air = Math.max(0, q.air - q.rate * (g.surge && q.floor >= 3 ? SURGE.k : 1) * dt);
    if (q.air <= 0) { q.crew = true; ev('crew', { id: q.id, n: q.left }); q.gone = q.left; q.left = 0; }
  }
  const still = calm(g, L);
  // --- in from a balcony: one after the other while the basket stands still there
  let at = -1, best = 99;
  g.groups.forEach((q, i) => { if (!q.here || !q.left) return; const d = standing(g, q, L), m = Math.abs(d.side) + Math.abs(d.high - 0.4) + Math.max(0, d.gap); if (m < best) { best = m; at = i; } });
  const q = g.groups[at], d = q && standing(g, q, L);
  g.near = q && best < 13 ? { i: at, ...d, ok: fits(d, L), still } : null;
  if (q && fits(d, L) && g.load.length < L.seats) {
    if (g.at !== at) { g.at = at; g.board = 0; }
    if (still) g.board += dt / (L.boardS * (q.slow || 1));
    if (g.board >= 1) {
      g.board = 0; q.left--; q.out++;
      g.load.push({ i: at, k: q.out - 1, air: q.air, cat: q.cat && !q.left });
      ev('aboard', { id: q.id, load: g.load.length, left: q.left });
      if (!q.left) { g.streak = g.clean ? Math.min(POINTS.most, g.streak + 1) : 0; if (g.clean && g.streak) { g.steady += POINTS.steady * g.streak; ev('steady', { n: POINTS.steady * g.streak }); } g.clean = true; }
    }
  } else { if (q && fits(d, L) && still && g.load.length >= L.seats && !g.toldFull) { g.toldFull = true; ev('full'); } g.at = -1; g.board = Math.max(0, g.board - dt * 2); }
  // --- out at the ground, clear of the house and of the vehicle
  g.onGround = g.tip.y - (g.floor?.(g.tip.x, g.tip.z) ?? GROUND) < L.ground;
  if (g.onGround && g.load.length && still) {
    if ((g.land += dt) >= L.landS) {
      g.land = 0; g.toldFull = false;
      const p = g.load.shift(), G = g.groups[p.i];
      G.got++; g.saved++; g.air = (g.air || 0) + p.air; if (p.cat) g.cat = true;
      ev('landed', { i: p.i, k: p.k, id: G.id, air: p.air, left: g.load.length });
    }
  } else g.land = 0;
  if (!g.load.length && g.groups.every((o) => (o.here && !o.left))) { g.done = true; ev('done'); }
}

export const liftPoints = (g, P = POINTS) => Math.round(g.saved * P.person + (g.air || 0) * P.air + (g.cat ? P.cat : 0) + g.steady - g.knocks * P.knock + (g.done ? P.time * share(g.t, P.timeFast, P.timeSlow) : 0));

// --- The mission ---------------------------------------------------------------------------------------------------------------
const LIMIT = 13 * 60000;
const DRIVE = driveOf(ROUTE_PTS, STOP, POINTS);
export const ROUTE = DRIVE.route, ROUTE_LENGTH = DRIVE.length;
export const ladderScore = (st) => Math.max(0, DRIVE.score(st) + liftPoints(st.game));
const late = (ctx) => (ctx.t > LIMIT ? 'Too late: the neighbouring brigades have taken over.' : null);
/** What to do now, in the basket */
export function ladderHint(g, L = LADDER) {
  if (g.cut) return 'The safety cuts out: draw the ladder in, or raise it';
  if (g.gust > 0 && !calm(g, L)) return 'A gust: let the basket come to rest';
  if (g.load.length && g.onGround) return calm(g, L) ? 'They step out …' : 'Hold it still: they step out';
  if (g.load.length >= L.seats) return 'The basket is full: down to the lawn or the road';
  const d = g.near;
  if (d) {
    if (d.ok) return d.still ? 'Still! They climb in …' : 'There: let go of the levers, hold it still';
    if (d.gap < 5 && Math.abs(d.side) < 4) return d.high < L.under ? 'Higher: to the top of the railing' : d.high > L.over ? 'Lower: to the top of the railing' : Math.abs(d.side) > L.side ? 'Sideways: to the people' : 'Closer to the railing';
  }
  if (g.t < 9) return 'The top floor has the least air: begin there';
  return g.load.length ? 'Fetch more, or set them down on the lawn' : null;
}
const DREHLEITER_MISSION = {
  id: 'feuerwehr-drehleiter',
  title: 'Fire brigade: the turntable ladder',
  intro: 'Alarm in the evening: fire in the cellar of a block of flats in the Herti quarter. The flames are up to the ground floor, the stairwell is full of smoke, and the people stand on their balconies. Take the turntable ladder down the Promenade and along the Talstrasse to the Hertistrasse, blue light and siren on (K). Stop close to the house: that decides how far you reach. Then you work the ladder from the basket: A and D turn it, W and S run it out and in, Space raises it, Shift lowers it. Bring it still to the railing at the people\'s height, and they climb in. Three fit, but the more are aboard, the less far out it may go. Set them down on the lawn. The top floors have the least air, and the gusts make the basket swing.',
  mode: 'car',
  season: 'summer',
  time: 'twilight',
  features: ['workVehicle', 'turntableLadder'],
  props: [],
  vehicle: 'ladderEngine',
  colour: '#c81e1e',
  icon: 'ladder',
  scoreMode: true,
  scoreUnit: 'pts',
  medals: { gold: 2500, silver: 1900, bronze: 1100 },
  timeLimitMs: LIMIT,
  finish: 'Everyone is down, the fire is out, and nobody was hurt. The neighbours have already made up beds for the night.',
  start: { x: DEPOT.x, z: DEPOT.z, heading: DEPOT.heading },
  createState() { return { ...driveState(), game: createLadder() }; },
  score: ladderScore,
  objectives: [
    driveObjective(DRIVE, { title: 'Drive the ladder to the Hertistrasse', far: (d) => msg('{d} to the block of flats in the Herti quarter', '{d} bis zum Wohnblock im Herti-Quartier', { d }), stop: 'Stop beside the house, close to the lawn', late }),
    {
      id: 'rescue',
      title: 'Bring everyone down from the balconies',
      allowModes: ['person'],
      check(ctx, state) {
        const g = state.game, fail = late(ctx), up = g.groups.reduce((n, q) => n + q.left, 0);
        return { done: !fail && g.done, fail, progress: g.saved / PEOPLE, text: msg('{n} of {m} down · {u} still up there', '{n} von {m} unten · noch {u} oben', { n: g.saved, m: PEOPLE, u: up }), target: null, hint: g.started ? ladderHint(g) : null };
      }
    }
  ],
  summary(state) {
    const g = state.game, crew = g.groups.reduce((n, q) => n + (q.gone || 0), 0);
    return [
      driveLine(state),
      msg('{n} people brought down with {a} air on average', '{n} Personen heruntergeholt, im Schnitt mit {a} Luft', { n: g.saved, a: `${Math.round((g.air || 0) / Math.max(1, g.saved))} %` }),
      crew ? msg('{n} fetched through the stairwell by the crew with breathing apparatus', '{n} vom Atemschutztrupp durchs Treppenhaus geholt', { n: crew }) : msg('{k} knocks against the house, {t} s at the ladder', (p) => `${p.k} Mal an der Fassade angestossen, ${p.t} s an der Leiter`, { k: g.knocks, t: Math.round(g.t) })
    ];
  }
};
export { DREHLEITER_MISSION };
export const DREHLEITER_MISSIONS = [DREHLEITER_MISSION];
