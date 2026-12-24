import { msg } from './messages.js';
import { DETAIL_HOUSES, frame as houseFrame } from './detail-houses-data.js';
import {
  MASK_BLOCKED, MASK_MARGIN, MASK_TARGET, BLOWER, BLOWER_CARS, CAR_HALF,
  createBlowerRoute, createGrid, depositHeap, forCellsInBox, gridFraction, makeFrame, mulberry32, routePoint, touch
} from './missions-data-work.js';

// js/missions-data-snowwork.js
// Clearing snow by hand and with the rotary blower: the rules of both missions, three.js-free (js/missions-snowwork.js is
// their runtime, tests/missions-snowwork.test.mjs plays them with bots).
//
//   snow-shovel   Winter, on foot at Dischmastrasse 19. The scoop is always on the ground: walking fills it, a full one is
//                 heavy. Space throws the way one faces, held it throws further. Snow in the garden scores, more for a full
//                 scoop, and every good throw in time raises the multiplier; back on the path it is lost. Five good loads
//                 on the mark make the neighbour's child a snowman. Twice the roof lets go: it creaks first.
//   snow-blower   Winter, the Bündastrasse, out on one side and back on the other. The auger wants to be fed: at full load
//                 the multiplier climbs, too much (a drift at speed) jams it until one has backed off. V turns the chute
//                 away from what stands beside the road: windows, people, a parked car.
//
// Both are scored by points; one table each (SHOVEL_GAME, BLOWER_GAME) has every number.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const pct = (f) => `${Math.floor(f * 100)} %`;
const inBox = (b, u, v) => u >= b.u0 && u <= b.u1 && v >= b.v0 && v <= b.v1;

// =====================================================================================================================
// The multiplier both share: up with good work, gone with a mistake or when nothing comes for `holdS` seconds
export const createStreak = (max = 5, holdS = 7) => ({ level: 0, max, holdS, left: 0, best: 1 });
export const multiplier = (k) => Math.min(k.max, 1 + Math.floor(k.level));
export function raise(k, by = 1) { k.level = Math.min(k.max - 1, k.level + by); k.left = k.holdS; k.best = Math.max(k.best, multiplier(k)); }
export function lose(k) { const had = multiplier(k) > 1; k.level = 0; k.left = 0; return had; }
export function stepStreak(k, dt) { if (k.left > 0 && (k.left -= dt) <= 0) lose(k); }

// =====================================================================================================================
// 1. The snow shovel
const HOUSE = DETAIL_HOUSES.find((h) => h.id === 'dischmastrasse-19');
const HF = houseFrame(HOUSE);
const houseToWorld = (lx, lz) => ({ x: HF.cx + HF.u[0] * lx + HF.v[0] * lz, z: HF.cz + HF.u[1] * lx + HF.v[1] * lz });
// The house's frame: x along the ridge to the east, z south. The path runs south of it from the gate in the street fence to
// past the stair's foot; the map reaches further south, into the garden, where the snow goes
const WEST = -7.0, NORTH = 5.2; // (local x and z of the map's corner)
export const SHOVEL_GAME = {
  depth: 0.3, cell: 0.25,
  size: { u: 18, v: 10 }, // m of the map: along the house, away from it
  path: { u0: 0.6, u1: 14, v0: 1.1, v1: 4.3 }, // the path in it: 13.4 x 3.2 m
  frame: null,
  scoopHalfW: 0.42, scoopAhead: 0.72, scoopHalfL: 0.2,
  capacity: 0.36, // m³ on the scoop
  speed: 3.6, loaded: 1.9, garden: 2.2, // m/s: empty, full, through the deep snow beside the path
  accel: 16, turn: 11,
  throwS: 0.42, chargeS: 0.55, near: 1.5, far: 4.8, // s a throw takes, s to the longest; m it carries
  worth: 0.12, full: 0.8, // m³ below which a throw is nothing, the share that counts as a full scoop
  clearAt: 0.045, goal: 0.93,
  perFull: 0.5, // of a step on the multiplier a full scoop brings
  perLoad: 14, // points of a full scoop, before the multiplier
  snowman: { u: 10.6, v: 7.6, r: 1.15, loads: 5, points: 260 },
  // the roof: over the lean-to first, then the main eave; `at` the cleared share that sets it off
  slides: [{ at: 0.32, box: { u0: 2.4, u1: 7.5, v0: 1.1, v1: 3.1 } }, { at: 0.66, box: { u0: 7.6, u1: 12.6, v0: 1.1, v1: 3.1 } }],
  slideWarnS: 2.4, slideDepth: 0.34, stunS: 1.7, dodge: 60, nearDodge: 1.6,
  timePoints: 500, fastS: 110, slowS: 270, limitS: 330,
  streakS: 6.5
};
{
  const o = houseToWorld(WEST, NORTH);
  SHOVEL_GAME.frame = makeFrame(o.x, o.z, HF.u[0], HF.u[1], 0);
}
export const SHOVEL_SPAWN = { u: 1.6, v: 2.7 };
export const SHOVEL_START = (() => { const p = SHOVEL_GAME.frame.toWorld(SHOVEL_SPAWN.u, SHOVEL_SPAWN.v); return { x: +p.x.toFixed(2), z: +p.z.toFixed(2), heading: Math.atan2(HF.u[0], HF.u[1]) }; })();

export function createShovelGrid(S = SHOVEL_GAME) {
  const g = createGrid(Math.round(S.size.u / S.cell), Math.round(S.size.v / S.cell), S.cell);
  for (let j = 0; j < g.rows; j++) for (let i = 0; i < g.cols; i++) {
    const k = j * g.cols + i;
    g.mask[k] = inBox(S.path, (i + 0.5) * S.cell, (j + 0.5) * S.cell) ? MASK_TARGET : MASK_MARGIN;
    g.h[k] = S.depth;
  }
  return g;
}
export const shovelCleared = (g, S = SHOVEL_GAME) => gridFraction(g, (h) => h <= S.clearAt);

export function createShovelGame() {
  return {
    grid: createShovelGrid(), x: SHOVEL_SPAWN.u, y: SHOVEL_SPAWN.v, vx: 0, vy: 0, h: 0, // (the map's metres; h: 0 along the house, a quarter turn: into the garden)
    load: 0, charge: -1, throwT: 0, thrown: null, stun: 0, streak: createStreak(5, SHOVEL_GAME.streakS),
    cleared: 0, points: 0, throws: 0, good: 0, onPath: 0, man: 0, manDone: false,
    slides: SHOVEL_GAME.slides.map(() => ({ t: -1, done: false })), dodged: 0, buried: 0, t: 0, scrape: 0, events: []
  };
}
/** Where a throw of `power` 0..1 lands from where the player stands */
export function throwLanding(g, power, S = SHOVEL_GAME) {
  const d = S.near + (S.far - S.near) * clamp(power, 0, 1);
  return { u: clamp(g.x + Math.cos(g.h) * d, 0.3, S.size.u - 0.3), v: clamp(g.y + Math.sin(g.h) * d, 0.3, S.size.v - 0.3) };
}
export const chargeOf = (g, S = SHOVEL_GAME) => clamp(g.charge / S.chargeS, 0, 1);
const wrap = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;

/** One step. `input`: { x, y (the way to walk in the map, length 0..1), throw (held) }. What happened is in g.events */
export function stepShovelGame(g, dt, input, S = SHOVEL_GAME) {
  g.t += dt;
  stepStreak(g.streak, dt);
  const ev = (kind, o = {}) => g.events.push({ kind, ...o });
  // the snow in the air comes down
  if (g.thrown && (g.thrown.left -= dt) <= 0) { const th = g.thrown; g.thrown = null; land(g, th, ev, S); }
  stepSlides(g, dt, ev, S);
  g.scrape = 0;
  if (g.stun > 0) { g.stun -= dt; g.vx = g.vy = 0; g.charge = -1; return; }
  // walking: heavier with the load, slower through the garden; while the throw is wound up one plants the feet
  const want = Math.min(1, Math.hypot(input.x, input.y)), onPath = inBox(S.path, g.x, g.y);
  let top = onPath ? S.speed + (S.loaded - S.speed) * (g.load / S.capacity) : Math.min(S.garden, S.speed);
  if (g.charge >= 0 || g.throwT > 0) top *= 0.35;
  const L = Math.hypot(input.x, input.y) || 1, tx = (input.x / L) * want * top, ty = (input.y / L) * want * top, k = Math.min(1, S.accel * dt / Math.max(0.5, top));
  g.vx += (tx - g.vx) * k; g.vy += (ty - g.vy) * k;
  if (want > 0.15) g.h = wrap(g.h + clamp(wrap(Math.atan2(input.y, input.x) - g.h), -S.turn * dt, S.turn * dt));
  g.x = clamp(g.x + g.vx * dt, 0.35, S.size.u - 0.4); g.y = clamp(g.y + g.vy * dt, S.path.v0 + 0.1, S.size.v - 0.4);
  const v = Math.hypot(g.vx, g.vy), fu = Math.cos(g.h), fv = Math.sin(g.h);
  // the scoop takes the path's snow in front of the feet
  if (g.throwT > 0) g.throwT -= dt;
  else if (v > 0.25 && g.load < S.capacity && (g.vx * fu + g.vy * fv) > 0) {
    const area = S.cell * S.cell, before = g.load;
    forCellsInBox(g.grid, g.x + fu * S.scoopAhead, g.y + fv * S.scoopAhead, fu, fv, S.scoopHalfL + v * dt * 0.5, S.scoopHalfW, (c, i, j) => {
      const h = g.grid.h[c];
      if (g.grid.mask[c] !== MASK_TARGET || h <= 0) return;
      // (a crust too thin to matter goes with it)
      const take = Math.min(h, (S.capacity - g.load) / area);
      g.grid.h[c] = h - take < S.clearAt * 0.8 ? 0 : h - take;
      g.load += take * area;
      touch(g.grid, i, j);
    });
    g.scrape = v;
    if (before < S.capacity * S.full && g.load >= S.capacity * S.full) ev('full');
    g.cleared = shovelCleared(g.grid);
  }
  // the throw: wound up while the key is held, off when it is let go
  if (input.throw && g.throwT <= 0 && g.load > S.worth * 0.25) { if (g.charge < 0) g.charge = 0; g.charge += dt; } else if (g.charge >= 0) {
    const power = chargeOf(g), at = throwLanding(g, power);
    g.charge = -1;
    g.thrown = { ...at, volume: g.load, left: S.throwS * 0.45 + 0.28 + 0.25 * power, power };
    g.throwT = S.throwS; g.load = 0; g.throws++;
    ev('throw', { ...at, from: { u: g.x + fu * 0.7, v: g.y + fv * 0.7 }, power, flight: g.thrown.left });
  }
}

function land(g, th, ev, S) {
  const back = inBox(S.path, th.u, th.v), k = g.streak, full = th.volume >= S.capacity * S.full, small = th.volume < S.worth;
  const man = !g.manDone && Math.hypot(th.u - S.snowman.u, th.v - S.snowman.v) <= S.snowman.r;
  // (the snowman takes his; a heap grows broader rather than ever higher)
  const high = g.grid.h[Math.floor(th.v / S.cell) * g.grid.cols + Math.floor(th.u / S.cell)] || 0;
  if (!man) depositHeap(g.grid, th.u, back ? th.v : Math.max(th.v, S.path.v1 + 0.95), th.volume, back ? 0.8 : clamp(0.9 + Math.max(0, high - S.depth) * 1.6, 0.9, 1.9));
  if (back) { g.onPath++; g.cleared = shovelCleared(g.grid); return ev('back', { ...th, lost: lose(k) }); }
  if (small) return ev('small', th);
  g.good++;
  if (full) raise(k, S.perFull); else k.left = k.holdS;
  const got = Math.round(S.perLoad * Math.min(1, th.volume / S.capacity) * multiplier(k));
  g.points += got;
  ev('land', { ...th, got, full, mult: multiplier(k) });
  if (!man) return;
  g.man += Math.min(1, th.volume / (S.capacity * S.full));
  if (g.man < S.snowman.loads - 1e-6) return ev('man', { stage: g.man / S.snowman.loads });
  g.manDone = true; g.points += S.snowman.points;
  ev('manDone', { got: S.snowman.points });
}

/** The roof lets go: a creak and dust from the eave, then the slab on the path under it */
function stepSlides(g, dt, ev, S) {
  S.slides.forEach((d, i) => {
    const s = g.slides[i];
    if (s.done) return;
    if (s.t < 0) { if (g.cleared >= d.at && (i === 0 || g.slides[i - 1].done)) { s.t = 0; s.in = 0; ev('creak', { i }); } return; }
    if (inBox({ u0: d.box.u0 - S.nearDodge, u1: d.box.u1 + S.nearDodge, v0: d.box.v0, v1: d.box.v1 + S.nearDodge }, g.x, g.y)) s.in = 1;
    s.t += dt;
    if (s.t < S.slideWarnS) return;
    s.done = true;
    const c = g.grid;
    for (let j = 0; j < c.rows; j++) for (let k = 0; k < c.cols; k++) {
      const u = (k + 0.5) * S.cell, v = (j + 0.5) * S.cell;
      if (!inBox(d.box, u, v)) continue;
      // (deepest under the eave, ragged at its rim)
      const e = Math.min(u - d.box.u0, d.box.u1 - u, d.box.v1 - v) / 0.7;
      c.h[j * c.cols + k] += S.slideDepth * clamp(e, 0, 1) * (0.85 + 0.3 * Math.abs(Math.sin(u * 5.1 + v * 3.7)));
      touch(c, k, j);
    }
    g.cleared = shovelCleared(c);
    if (inBox({ u0: d.box.u0 - 0.2, u1: d.box.u1 + 0.2, v0: d.box.v0, v1: d.box.v1 + 0.2 }, g.x, g.y)) {
      g.stun = S.stunS; g.load = 0; g.buried++; ev('slide', { i, hit: true, lost: lose(g.streak) });
    } else {
      if (s.in) { g.dodged++; g.points += S.dodge; }
      ev('slide', { i, hit: false, dodged: !!s.in, got: s.in ? S.dodge : 0 });
    }
  });
}
export const shovelTimePoints = (s, S = SHOVEL_GAME) => Math.round(S.timePoints * clamp((S.slowS - s) / (S.slowS - S.fastS), 0, 1));
/** (the time counts once the path is clear) */
export const shovelScore = (g, S = SHOVEL_GAME) => g.points + (g.cleared >= S.goal ? shovelTimePoints(g.t) : 0);

const slideNow = (g) => g.slides.some((s) => s.t >= 0 && !s.done);
export const SNOW_SHOVEL_MISSION = {
  id: 'snow-shovel',
  board: 'snow-shovel-2', // (another game, a new list: supabase/migrations/20261224130000_snow_work_2.sql)
  rules: 2,
  title: 'Snow shovelling at Dischmastrasse',
  intro: 'Thirty centimetres of fresh snow overnight in Davos Dorf. Clear the path of the larch chalet at Dischmastrasse 19. Walk, and the scoop fills by itself; Space throws the snow the way you face, held it flies further. Full scoops into the garden, one after the other, raise the multiplier, snow back on the path loses it. Five good loads on the mark make the neighbour\'s child a snowman. And when the roof creaks, get away from the wall.',
  mode: 'person',
  season: 'winter',
  time: 'midday',
  features: ['shovel'],
  props: [],
  colour: '#5aa9e6',
  icon: 'shovel',
  scoreMode: true,
  scoreUnit: 'pts',
  medals: { gold: 2700, silver: 1800, bronze: 900 },
  finish: 'The path is clear down to the gravel, the heaps stand in the garden. A coffee in the Stube is earned.',
  start: SHOVEL_START,
  createState() { return { game: createShovelGame() }; },
  score: (state) => shovelScore(state.game),
  objectives: [0.5, SHOVEL_GAME.goal].map((goal, k) => ({
    id: k ? 'all' : 'half',
    title: k ? 'Clear the path' : 'Clear half of the path',
    check(ctx, state) {
      const g = state.game, S = SHOVEL_GAME;
      if (g.t > S.limitS) return { done: false, fail: 'Too slow: the postman has already slipped on the path.', text: '', progress: g.cleared, target: null, hint: null };
      const hint = ctx.mode !== 'person' ? 'On foot!' : slideNow(g) ? 'The roof is coming down: away from the wall!' : g.load >= S.capacity * S.full ? 'The scoop is full: face the garden, Space throws' : g.throws === 0 ? 'Walk: the scoop fills by itself' : null;
      return { done: g.cleared >= goal && (!k || !g.thrown), progress: g.cleared / S.goal, text: msg('Path cleared {a} of {b}', 'Weg geräumt: {a} von {b}', { a: pct(g.cleared), b: pct(S.goal) }), target: null, hint };
    }
  })),
  summary(state) {
    const g = state.game, S = SHOVEL_GAME;
    return [
      msg('{n} good throws · best multiplier ×{m} · {b} back on the path', '{n} gute Würfe · bester Multiplikator ×{m} · {b} zurück auf den Weg', { n: g.good, m: g.streak.best, b: g.onPath }),
      msg('Snowman {man} · {t} points for the time', (p) => `Schneemann ${p.done ? 'gebaut' : 'nicht fertig'} · ${p.t} Punkte für die Zeit`, { man: g.manDone ? 'built' : 'not finished', done: g.manDone, t: shovelTimePoints(g.t, S) })
    ];
  }
};

// =====================================================================================================================
// 2. The rotary snow blower on the Bündastrasse
export const BLOWER_GAME = {
  depth: 0.3,
  // the drifts across the road: the middle, half their length, their height over the rest (m)
  drifts: [{ s: 44, half: 7, h: 0.5 }, { s: 108, half: 8, h: 0.6 }, { s: 148, half: 6, h: 0.45 }, { s: 206, half: 9, h: 0.62 }, { s: 268, half: 8, h: 0.55 }],
  flow: 4.0, // m³/s the auger digests: 17 km/h in the ordinary snow, 6 in a drift
  green: 0.62, // of it: from here on it works at full load
  over: 1.2, // from here on it chokes: full throttle in the ordinary snow stays just below, in a drift far above
  jamRate: 1.5, coolRate: 0.6, // how fast an overload jams it (1 a second at two thirds too much), how fast it recovers
  freeM: 1.3, // m to back off to clear a jam
  fillS: 3.2, starveS: 2.5, slackS: 5, // s at full load for one more on the multiplier; s without snow until it starts to fall, s for one less at half load
  drag: 0.9, // m/s² the snow holds the machine back with, at full load
  throwSide: 7, throwAhead: 1.5, landR: 1.2,
  perM3: 1, perZone: 30, zoneCost: 60, zoneAfter: 0.35, // points: a m³, a stretch passed clean (both times the multiplier); s of snow on it that spoil it
  carHit: 120,
  goal: 0.8, // of the road, cleared
  clearPoints: 500, timePoints: 500, fastS: 175, slowS: 330, limitS: 600,
  endS: 291, homeS: 9
};
// What stands beside the road (+1: to the left going out): the snow must not land there. The houses are OSM's
export const BLOWER_ZONES = [
  { side: -1, s0: 10, s1: 32, kind: 'house' },
  { side: 1, s0: 48, s1: 62, kind: 'people' },
  { side: -1, s0: 74, s1: 88, kind: 'car' },
  { side: 1, s0: 98, s1: 112, kind: 'people' },
  { side: -1, s0: 121, s1: 148, kind: 'house' },
  { side: 1, s0: 166, s1: 187, kind: 'house' },
  { side: -1, s0: 195, s1: 206, kind: 'house' },
  { side: 1, s0: 213, s1: 227, kind: 'house' },
  { side: -1, s0: 240, s1: 254, kind: 'people' },
  { side: 1, s0: 263, s1: 276, kind: 'car' },
  { side: -1, s0: 284, s1: 297, kind: 'house' }
];
export const driftAt = (s, B = BLOWER_GAME) => B.drifts.reduce((h, d) => h + d.h * Math.max(0, 1 - ((s - d.s) / d.half) ** 2), 0);

export function createBlowerField(route = createBlowerRoute(), B = BLOWER_GAME) {
  const cell = BLOWER.cell, g = createGrid(Math.round(route.length / cell), Math.round((2 * BLOWER.half) / cell), cell), rnd = mulberry32(19);
  for (let j = 0; j < g.rows; j++) for (let i = 0; i < g.cols; i++) {
    const s = (i + 0.5) * cell, d = (j + 0.5) * cell - BLOWER.half, k = j * g.cols + i;
    g.h[k] = B.depth + driftAt(s + d * 0.9) * (0.92 + 0.16 * rnd()) + 0.03 * rnd(); // (the wind lays them a little aslant)
    g.mask[k] = Math.abs(d) <= BLOWER.clearHalf && s > 1 ? MASK_TARGET : MASK_MARGIN;
    for (const c of BLOWER_CARS) if (Math.abs(s - c.s) <= CAR_HALF.l + 0.4 && Math.abs(d - c.d) <= CAR_HALF.w + 0.35) g.mask[k] = MASK_BLOCKED;
  }
  return g;
}
export const fieldCleared = (g) => gridFraction(g, (h) => h <= BLOWER.clearAt);

export function createBlowerGame(route = createBlowerRoute()) {
  return {
    grid: createBlowerField(route), streak: createStreak(5, 1e9), side: 1, // (the chute: +1 to the machine's left)
    load: 0, heat: 0, jam: 0, fed: 0, starve: 0, s: 0, d: 0, points: 0, blown: 0, cleared: 0, clearT: 0, t: 0, jams: 0, hits: 0, clean: 0, spoilt: 0, out: false,
    zone: null, zoneT: 0, zoneBad: false, landing: null, bad: false, events: []
  };
}
/** Where the chute's snow comes down (s, d) for the blower at p = { s, d }, facing a off the road */
export function blowerLanding(p, a, side, B = BLOWER_GAME) {
  const c = Math.cos(a), s = Math.sin(a);
  return { s: p.s + c * B.throwAhead - s * side * B.throwSide, d: p.d + s * B.throwAhead + c * side * B.throwSide };
}
/** The stretch a landing at (s, d) would spoil, or null */
export const zoneHit = (at) => BLOWER_ZONES.find((z) => at.s >= z.s0 && at.s <= z.s1 && Math.sign(at.d) === z.side && Math.abs(at.d) > 3.4) || null;

/**
 * One step: the blower at p = { s, d }, facing `a` off the road, `speed` m/s. Returns the speed the snow leaves it.
 * What happened is in g.events
 */
export function stepBlowerGame(g, p, a, speed, dt, B = BLOWER_GAME) {
  const ev = (kind, o = {}) => g.events.push({ kind, ...o }), k = g.streak;
  g.t += dt; g.s = p.s; g.d = p.d;
  let vol = 0, demand = 0;
  if (g.jam > 0) {
    // jammed: backing off shakes it free, forwards the head only pushes against the snow
    if (speed < 0) g.jam -= -speed * dt;
    if (g.jam <= 0) { g.jam = 0; g.heat = 0; g.load = 0; ev('free'); }
  } else if (speed > 0.15) {
    const fu = Math.cos(a), fv = Math.sin(a), area = g.grid.cell ** 2;
    // the load: how deep it lies right before the auger, by how fast it comes
    let deep = 0, n = 0;
    forCellsInBox(g.grid, p.s + fu * (BLOWER.ahead + 0.75), p.d + BLOWER.half + fv * (BLOWER.ahead + 0.75), fu, fv, 0.4, BLOWER.workHalf, (c) => { deep += g.grid.h[c]; n++; });
    deep /= n || 1;
    demand = (deep * 2 * BLOWER.workHalf * speed) / B.flow;
    // up to a third too much it still gets through, of the rest it leaves its share lying
    const leave = demand > 1.3 ? deep * (1 - 1.3 / demand) : 0;
    forCellsInBox(g.grid, p.s + fu * BLOWER.ahead, p.d + BLOWER.half + fv * BLOWER.ahead, fu, fv, BLOWER.halfL + speed * dt * 0.5, BLOWER.workHalf, (c, i, j) => {
      const h = g.grid.h[c];
      if (h <= leave || h <= 0) return;
      const left = leave < BLOWER.clearAt * 0.8 ? 0 : leave;
      vol += (h - left) * area; g.grid.h[c] = left; touch(g.grid, i, j);
    });
  }
  g.load += (Math.min(2.2, demand) - g.load) * Math.min(1, dt / 0.3);
  g.heat = g.jam > 0 ? 1 : clamp(g.heat + (g.load > B.over ? (g.load - 1) * B.jamRate : -B.coolRate) * dt, 0, 1);
  if (g.heat >= 1 && g.jam <= 0) { g.jam = B.freeM; g.jams++; ev('jam', { lost: lose(k) }); }
  // the multiplier: at full load it climbs, idling it falls
  if (g.load >= B.green && g.load <= 1.08) { g.starve = 0; const was = multiplier(k); raise(k, dt / B.fillS); if (multiplier(k) > was) ev('mult', { mult: multiplier(k) }); } else if (g.load < 0.25) {
    if ((g.starve += dt) > B.starveS) { const was = multiplier(k); k.level = Math.max(0, k.level - dt / 1.6); if (was > 1 && multiplier(k) === 1) ev('starved'); }
  } else {
    g.starve = 0;
    if (g.load < B.green) k.level = Math.max(0, k.level - dt / B.slackS); // (half asleep: slowly down again)
  }
  // the stream
  const at = blowerLanding(p, a, g.side), hit = zoneHit(at);
  g.landing = at; g.bad = !!hit;
  if (vol > 0) { g.blown += vol; g.points += vol * B.perM3 * multiplier(k); }
  // the stretches beside the road, one at a time as the machine passes
  const z = BLOWER_ZONES.find((q) => at.s >= q.s0 && at.s <= q.s1) || null;
  if (z !== g.zone) {
    // (it counts when driven through and work was done on it; stood on its edge and turned round, it does not)
    if (g.zone && g.zoneT > 2 && !g.zoneBad && g.zoneVol > 6) { const got = B.perZone * multiplier(k); g.clean++; g.points += got; ev('clean', { got, zone: g.zone }); }
    g.zone = z; g.zoneT = 0; g.zoneBad = false; g.zoneOn = 0; g.zoneVol = 0;
  }
  if (z) {
    g.zoneT += dt; g.zoneVol += vol;
    if (hit && g.load > 0.12 && !g.zoneBad && (g.zoneOn += dt) > B.zoneAfter) { g.zoneBad = true; g.spoilt++; g.points = Math.max(0, g.points - B.zoneCost); ev('spoilt', { zone: z, cost: B.zoneCost, lost: lose(k) }); }
  }
  if (p.s >= B.endS && !g.out) { g.out = true; ev('turn'); }
  if ((g.clearT -= dt) <= 0) { g.clearT = 0.25; g.cleared = fieldCleared(g.grid); }
  // the snow holds the machine back; jammed, the head stands against it
  if (g.jam > 0 && speed > 0) return Math.max(0, speed - 9 * dt);
  return speed > 0 ? Math.max(Math.min(speed, 0.8), speed - B.drag * Math.min(2, g.load) * dt - clamp(g.load - 1, 0, 0.3) * 6.5 * dt) : speed;
}
export function hitParkedCar(g, B = BLOWER_GAME) { g.hits++; g.points = Math.max(0, g.points - B.carHit); g.events.push({ kind: 'car', cost: B.carHit, lost: lose(g.streak) }); }
export const blowerTimePoints = (s, B = BLOWER_GAME) => Math.round(B.timePoints * clamp((B.slowS - s) / (B.slowS - B.fastS), 0, 1));
export const blowerClearPoints = (f, B = BLOWER_GAME) => Math.round(B.clearPoints * clamp((f - B.goal) / (0.98 - B.goal), 0, 1));
export const blowerHome = (g, B = BLOWER_GAME) => g.out && g.s <= B.homeS && g.cleared >= B.goal;
export const blowerScore = (g) => Math.round(g.points + blowerClearPoints(g.cleared) + (blowerHome(g) ? blowerTimePoints(g.t) : 0));

/** What comes next on the way (js/missions-snowhud.js roadbook): [{ d (m ahead), kind, side (+1 left, -1 right, as the driver sees it) }] */
export function blowerAhead(g, up, reach = 62) {
  const dir = up ? 1 : -1, out = [], head = g.s + dir * BLOWER.ahead;
  for (const z of BLOWER_ZONES) { const from = up ? z.s0 : z.s1, to = up ? z.s1 : z.s0, d = (from - g.s) * dir; if ((to - g.s) * dir > 0 && d < reach) out.push({ d: Math.max(0, d), kind: z.kind, side: z.side * dir }); }
  for (const w of BLOWER_GAME.drifts) { const d = (w.s - head) * dir - w.half; if (d < reach && d > -w.half * 1.6) out.push({ d: Math.max(0, d), kind: 'drift', side: 0 }); }
  for (const c of BLOWER_CARS) { const d = (c.s - head) * dir - CAR_HALF.l; if (Math.sign(c.d) === -dir && d < 42 && d > -4.5) out.push({ d: Math.max(0, d), kind: 'block', side: 0 }); }
  return out.sort((a, b) => a.d - b.d);
}

const B_OVER = BLOWER_GAME.over;
function blowerHint(ctx, g, dir) {
  if (ctx.mode !== 'car') return 'Back into the blower';
  if (g.jam > 0) return 'Jammed: back off a little (S)';
  if (g.bad && g.load > 0.1) return 'V turns the chute: the snow must not go there!';
  if (g.load > B_OVER) return 'Too much at once: slow down, or it jams';
  if (dir) return dir;
  return g.t < 12 ? 'Full throttle until the needle is in the green' : null;
}
const blowerText = (g) => msg('Road cleared {a} of {b}', 'Strasse geräumt: {a} von {b}', { a: pct(g.cleared), b: pct(BLOWER_GAME.goal) });
const limit = (g) => (g.t > BLOWER_GAME.limitS ? { done: false, fail: 'The morning traffic is stuck in the snow: too slow.', text: '', progress: g.cleared, target: null, hint: null } : null);
const END = (() => { const r = createBlowerRoute(); return { far: routePoint(r, BLOWER_GAME.endS + 2), home: routePoint(r, BLOWER_GAME.homeS - 3) }; })();
export const SNOW_BLOWER_MISSION = {
  id: 'snow-blower',
  board: 'snow-blower-2',
  rules: 2,
  title: 'Snow blower on the Bündastrasse',
  intro: 'It has snowed and blown all night: the Werkhof sends you out with the rotary snow blower. Clear the Bündastrasse in Davos Dorf, out on one side, turn, and back on the other. Give the auger as much as it can take: with the needle in the green the multiplier climbs. In the drifts it needs you to slow down, or it jams and you have to back off. V turns the chute: not at the windows, the people or the parked cars.',
  mode: 'car',
  season: 'winter',
  time: 'midday',
  features: ['workVehicle', 'snowBlower'],
  props: [],
  vehicle: 'blower',
  colour: '#f28c28',
  icon: 'snowblower',
  scoreMode: true,
  scoreUnit: 'pts',
  medals: { gold: 4300, silver: 2900, bronze: 1600 },
  finish: 'The Bündastrasse is black again, the snow lies in the gardens and not on the cars. The first post bus can come.',
  get start() { const p = routePoint(createBlowerRoute(), 6, -1.25); return { x: +p.x.toFixed(2), z: +p.z.toFixed(2), heading: p.heading }; },
  createState() { return { game: createBlowerGame() }; },
  score: (state) => blowerScore(state.game),
  objectives: [
    {
      id: 'out',
      title: 'Clear one side to the end of the road',
      check(ctx, state) {
        const g = state.game;
        return limit(g) || { done: g.out, progress: clamp(g.s / BLOWER_GAME.endS, 0, 1), text: blowerText(g), target: { x: END.far.x, z: END.far.z, r: 5 }, hint: blowerHint(ctx, g) };
      }
    },
    {
      id: 'back',
      title: 'Turn, and clear the other side back',
      check(ctx, state) {
        const g = state.game, short = g.s <= BLOWER_GAME.homeS && g.cleared < BLOWER_GAME.goal;
        return limit(g) || { done: blowerHome(g), progress: clamp(1 - g.s / BLOWER_GAME.endS, 0, 1), text: blowerText(g), target: { x: END.home.x, z: END.home.z, r: 5 }, hint: blowerHint(ctx, g, short ? 'Too much snow left on the road: clear some more' : null) };
      }
    }
  ],
  summary(state) {
    const g = state.game;
    return [
      msg('{v} m³ blown · {p} of the road cleared · best multiplier ×{m}', '{v} m³ geschleudert · {p} der Strasse geräumt · bester Multiplikator ×{m}', { v: Math.round(g.blown), p: pct(g.cleared), m: g.streak.best }),
      msg('{c} stretches kept clean, {s} spoilt · jammed {j} × · {h} cars hit', (q) => `${q.c} Abschnitte sauber, ${q.s} getroffen · ${q.j} × verstopft · ${q.h} ${q.h === 1 ? 'Auto' : 'Autos'} angefahren`, { c: g.clean, s: g.spoilt, j: g.jams, h: g.hits })
    ];
  }
};

export const SNOWWORK_MISSIONS = [SNOW_SHOVEL_MISSION, SNOW_BLOWER_MISSION];
