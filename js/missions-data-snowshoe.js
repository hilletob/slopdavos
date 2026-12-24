import { msg } from './messages.js';
import { makeRoute, mulberry32, routePoint } from './missions-data-work.js';
import { createStreak, lose, multiplier, raise } from './missions-data-snowwork.js';

// js/missions-data-snowshoe.js
// Reading tracks on the Junkerboden, on snowshoes: the rules, three.js-free (js/missions-snowshoe.js is the runtime,
// tests/missions-snowshoe.test.mjs plays them with bots).
//
// The terrace at 1545 m above Frauenkirch (OSM: Junkerbodenstrasse w106409595) and its wooded slope, the morning after snow.
// Somewhere up there sits a mountain hare, white in winter but for the tips of its ears:
//   reading    five animals crossed the meadow. At a print one crouches and says whose it is, by the pictures of the field card
//   following  the fresh track, not the old one with snow in it. The hare walks back in its own track and leaps aside: where the
//              track ends one turns round and looks for the landing (hares do this: it throws the fox off the scent)
//   stalking   slow steps are quiet ones, a climb makes one pant. When it sits up, ears high, one stands still
//   the camera in the lens the white hare on white snow: its black ear tips, or that it moved. A calm breath, a calm picture
//   the zone   the track runs through a Wildruhezone. The hare may, one goes round it and finds the track again beyond
//
// The game's: the zone (the nearest real one is Eggenwald, Sertig, no. 198.0, 1.5 km east), where the tracks run.
// World frame: js/davos-frame.js; heading = atan2(dx, dz).

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const fmtDist = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.max(0, Math.round(m))} m`);
const dist = (x, z, p) => Math.hypot(x - p.x, z - p.z);

export const HARE = {
  start: { x: -1810, z: 3402, heading: Math.atan2(-1752 + 1810, 3428 - 3402) },
  finish: { x: -1905, z: 3555, r: 4.5 },
  zone: { x: -1860, z: 3610, r: 45 },
  // the walker
  walk: 3.5, sneak: 1.15, accel: 3.4, turn: 2, back: 0.8, climbLoss: 0.42, climbFull: 0.5, downGain: 0.45, tired: 0.6,
  breath: { level: 0.012, climb: 0.085, sneak: 0.35, rest: 0.13, heavy: 0.72 }, // a second: walking on the flat, up a full climb; sneaking takes this share of it
  reach: 1.5, step: 22, // m to a print one can read; m of the track a reward
  near: 2.8, // m beside the track that still counts as on it
  // the animals: how far a noise of 1 is heard, how quickly it tells, how it settles
  hear: 36, rate: 0.95, settle: 0.07, seen: 7, move: 0.25,
  feed: [3.2, 5.6], up: [1.5, 2.3], upGain: 3.4,
  click: 0.22, // what the shutter adds
  points: { read: 70, step: 20, leap: 140, again: 120, photo: 420, deer: 220, zone: 200, grouse: 60, time: 400 },
  fastS: 230, slowS: 480, limitS: 720
};
/** The five of the field card (js/missions-snowshoe.js draws their prints) */
export const SPECIES = { hare: ['Mountain hare', 'Schneehase'], fox: ['Fox', 'Fuchs'], roe: ['Roe deer', 'Reh'], squirrel: ['Squirrel', 'Eichhörnchen'], grouse: ['Black grouse', 'Birkhuhn'] };
export const speciesName = (id) => msg(...SPECIES[id]);

const R = (...p) => makeRoute(p);
/** The nearest place on a route within [from - back, from + ahead] m of it: out.s along it, out.d beside it */
export function project(route, x, z, from, back, ahead, out) {
  const { pts, cum } = route;
  let best = 1e9; out.d = 1e9; out.s = from;
  for (let i = 0; i < cum.length - 1; i++) {
    if (cum[i + 1] < from - back || cum[i] > from + ahead) continue;
    const ax = pts[i * 2], az = pts[i * 2 + 1], dx = pts[i * 2 + 2] - ax, dz = pts[i * 2 + 3] - az, L = cum[i + 1] - cum[i] || 1;
    const k = clamp(((x - ax) * dx + (z - az) * dz) / (L * L), clamp((from - back - cum[i]) / L, 0, 1), clamp((from + ahead - cum[i]) / L, 0, 1)), d = Math.hypot(x - ax - dx * k, z - az - dz * k);
    if (d < best) { best = d; out.d = d; out.s = cum[i] + k * L; }
  }
  return out;
}
// The hare's way: to the end of its false track (it goes back 14 m in it and leaps aside), on to where it sits; flushed, through the
// zone and out again to its second seat
export const FALSE_END = R(-1764, 3416, -1752, 3440, -1762, 3490, -1744, 3520, -1770, 3552, -1797, 3574, -1786, 3590);
const LEAP_BACK = 14, LEAP = 4.2;
const from = routePoint(FALSE_END, FALSE_END.length - LEAP_BACK, 0);
export const LANDING = { x: from.x + from.tz * LEAP, z: from.z - from.tx * LEAP };
export const TO_SEAT = R(LANDING.x, LANDING.z, -1778, 3566, -1757, 3578, -1749, 3590, -1756, 3603);
export const FLIGHT = R(-1756, 3603, -1772, 3606, -1792, 3613, -1812, 3619);
export const INSIDE = R(-1812, 3619, -1840, 3628, -1868, 3636, -1893, 3647);
export const BEYOND = R(-1893, 3647, -1908, 3657, -1922, 3655, -1933, 3664);
export const SEATS = [{ x: -1756.6, z: 3604.6, yaw: 2.6 }, { x: -1934.4, z: 3665.6, yaw: 0.4 }];
export const DEER = [{ x: -1846, z: 3699, yaw: 1.1 }, { x: -1851.5, z: 3702, yaw: -0.6 }];
export const GROUSE = [{ x: -1862, z: 3602 }, { x: -1838, z: 3625 }, { x: -1884, z: 3592 }];
/** The tracks of the others: { id, what, route, old } */
export const TRAILS = [
  { id: 'hare', what: 'hare', route: FALSE_END },
  { id: 'fox', what: 'fox', route: R(-1788, 3398, -1775, 3425, -1757, 3462, -1738, 3492, -1731, 3530, -1709, 3556) },
  { id: 'roe', what: 'roe', route: R(-1733, 3418, -1752, 3452, -1781, 3481, -1779, 3520, -1756, 3548, -1741, 3576) },
  { id: 'squirrel', what: 'squirrel', route: R(-1768, 3527, -1757, 3534, -1751, 3545, -1741, 3549) },
  { id: 'old', what: 'hare', old: true, route: R(-1766, 3547, -1783, 3548, -1801, 3556, -1812, 3549, -1808, 3535) },
  { id: 'grouse', what: 'grouse', route: R(-1800, 3640, -1808, 3646, -1822, 3647, -1829, 3640) },
  { id: 'deer2', what: 'roe', route: R(-1812, 3672, -1826, 3684, -1845, 3697) }
];
// (metres between two marks of a gait, half its straddle, the size of the mark: [across, along])
export const GAITS = { hare: { step: 1.45, half: 0, size: [0.42, 0.74] }, fox: { step: 0.38, half: 0.015, size: [0.13, 0.15] }, roe: { step: 0.52, half: 0.085, size: [0.13, 0.17] }, squirrel: { step: 0.62, half: 0, size: [0.26, 0.24] }, grouse: { step: 0.2, half: 0.045, size: [0.15, 0.16] } };
/** The marks along a route: [{ x, z, yaw, side }] */
export function marksAlong(route, what, seed = 1, s0 = 0, s1 = route.length) {
  const G = GAITS[what], rnd = mulberry32(seed), out = [];
  for (let s = s0, i = 0; s < s1; s += G.step * (0.9 + 0.2 * rnd()), i++) { const p = routePoint(route, s, (i % 2 ? 1 : -1) * G.half + (rnd() - 0.5) * 0.05); out.push({ x: p.x, z: p.z, yaw: p.heading + (rnd() - 0.5) * 0.12, side: i % 2 ? 1 : -1 }); }
  return out;
}

export const inZone = (x, z) => dist(x, z, HARE.zone) <= HARE.zone.r;
const animal = (p, first) => ({ ...p, x0: p.x, z0: p.z, alert: 0, up: false, t: first, state: 'rest', shot: false, gone: 0 });
export function createTracking(seed = Math.floor(Math.random() * 1e9)) {
  return {
    t: 0, seed, rnd: mulberry32(seed), points: 0, streak: createStreak(5, 1e9), read: {}, card: null, reads: 0, wrong: 0, leg: 0, s: 0, stepped: 0, lostT: 0, last: null,
    hare: animal(SEATS[0], 3), seat: 0, deer: DEER.map((d, i) => animal(d, 2 + i * 1.7)), birds: GROUSE.map((b) => ({ ...b, up: false })),
    walker: { heading: HARE.start.heading, speed: 0, breath: 0, blown: false, noise: 0 }, photos: [], shots: 0, blank: 0, fled: 0, inZone: false, zones: 0, zoneT: 0, found: false, home: 0, timePoints: 0, events: []
  };
}
const ev = (g, kind, o = {}) => g.events.push({ kind, ...o });
const earn = (g, n) => { const got = Math.round(n * multiplier(g.streak)); g.points += got; return got; };

/** One step of the walker. input { forward 0..1, back, steer, sneak }, env { grade } */
export function stepWalker(w, input, dt, env, H = HARE) {
  const f = clamp(input.forward || 0, 0, 1), up = clamp((env.grade || 0) / H.climbFull, 0, 1), sneaking = !!input.sneak;
  let v = f * (sneaking ? H.sneak : H.walk) * (1 - H.climbLoss * up + (sneaking ? 0 : H.downGain * clamp(-(env.grade || 0) / H.climbFull, 0, 1))) * (w.blown ? H.tired : 1);
  if (input.back && !f) v = -H.back * clamp(input.back, 0, 1);
  w.heading += (input.steer || 0) * H.turn * dt;
  w.speed += clamp(v - w.speed, -H.accel * 2.2 * dt, H.accel * dt);
  const B = H.breath, share = Math.abs(w.speed) / H.walk;
  if (share > 0.08) w.breath += (B.level + B.climb * up) * share * (sneaking ? B.sneak : 1) * dt - (sneaking ? 0.02 * dt : 0); else w.breath -= B.rest * dt;
  w.breath = clamp(w.breath, 0, 1);
  if (w.breath >= 1) w.blown = true; else if (w.breath < 0.6) w.blown = false;
  // (what is to be heard: the crunch of the step, the panting)
  w.noise = clamp(Math.pow(share, 1.5) + 0.22 * clamp((w.breath - B.heavy) / (1 - B.heavy), 0, 1), 0, 1.2);
  return w;
}

/** The nearest print one could read here: a trail not yet read, or null */
export function printHere(g, x, z, H = HARE) {
  let best = null, d = H.reach;
  const at = {};
  for (const tr of TRAILS) {
    if (g.read[tr.id] || (tr.id === 'deer2' && g.read.roe) || (tr.id === 'old' && !g.read.hare)) continue;
    project(tr.route, x, z, 0, 0, 1e9, at);
    if (Math.abs(at.d) < d) { d = Math.abs(at.d); best = { trail: tr, s: at.s }; }
  }
  return best;
}
/** Down to the print: the field card with four to choose from */
export function openCard(g, here) {
  if (!here || g.card) return;
  const p = routePoint(here.trail.route, here.s, 0), others = Object.keys(SPECIES).filter((s) => s !== here.trail.what), out = [here.trail.what];
  while (out.length < 4) out.splice(Math.floor(g.rnd() * (out.length + 1)), 0, others.splice(Math.floor(g.rnd() * others.length), 1)[0]);
  g.card = { trail: here.trail, s: here.s, x: p.x, z: p.z, heading: p.heading, choices: out, sel: 0, t: 0, answer: null };
  ev(g, 'card');
}
export const moveCard = (g, by) => { if (g.card && !g.card.answer) { g.card.sel = (g.card.sel + by + 4) % 4; ev(g, 'move'); } };
export function answerCard(g, i = g.card?.sel, H = HARE) {
  const c = g.card;
  if (!c || c.answer) return;
  c.sel = i; const what = c.trail.what, right = c.choices[i] === what;
  c.answer = { right, what }; c.t = 0; g.read[c.trail.id] = right ? 'right' : 'wrong';
  if (c.trail.id === 'deer2') g.read.roe ||= g.read.deer2;
  if (right) { g.reads++; raise(g.streak); ev(g, 'read', { what, got: earn(g, H.points.read), old: !!c.trail.old }); } else { g.wrong++; ev(g, 'misread', { what, lost: lose(g.streak) }); }
  // (whoever took it for another's is told whose it is: the way is known either way)
  if (c.trail.id === 'hare') { g.found = true; g.s = c.s; g.stepped = Math.floor(c.s / H.step); }
}

const LEGS = [FALSE_END, null, TO_SEAT, FLIGHT, null, BEYOND];
export const trailOf = (g) => LEGS[g.leg] || null;
const reach = {};
/** One step of the game. `me`: { x, z, lens (looking through it) } */
export function stepTracking(g, me, dt, H = HARE) {
  if (g.home) return;
  g.t += dt;
  const w = g.walker;
  if (g.card) { g.card.t += dt; if (g.card.answer && g.card.t > 1.9) { g.card = null; ev(g, 'cardShut'); } }
  // --- the track
  const route = trailOf(g);
  if (g.found && route) {
    project(route, me.x, me.z, g.s, 6, 14, reach);
    const on = Math.abs(reach.d) < H.near;
    if (on && reach.s > g.s) g.s = reach.s;
    if (on) { g.lostT = 0; const p = routePoint(route, g.s, 0); g.last = { x: p.x, z: p.z }; } else g.lostT += dt;
    if (Math.floor(g.s / H.step) > g.stepped) { g.stepped = Math.floor(g.s / H.step); raise(g.streak, 0.25); ev(g, 'spoor', { got: earn(g, H.points.step) }); }
    if (g.leg === 0 && g.s > route.length - 3) next(g, 1, 'ends');
    else if (g.leg === 3 && g.s > route.length - 5) next(g, 4, 'zoneAhead');
  } else if (g.leg === 1) {
    if (dist(me.x, me.z, LANDING) < 2) { raise(g.streak); const got = earn(g, H.points.leap); next(g, 2, 'leap', { got }); } else g.lostT += dt;
  } else if (g.leg === 4) {
    project(BEYOND, me.x, me.z, 0, 0, 1e9, reach);
    if (Math.abs(reach.d) < 2.6 && !inZone(me.x, me.z)) { raise(g.streak); const got = earn(g, H.points.again); next(g, 5, 'again', { got }); g.s = reach.s; } else g.lostT += dt;
  }
  // --- the zone
  const z = inZone(me.x, me.z);
  if (z && !g.inZone) { if (g.zoneT <= 0) { g.zones++; g.points = Math.max(0, g.points - H.points.zone); ev(g, 'zone', { cost: H.points.zone, lost: lose(g.streak) }); } g.zoneT = 6; }
  if (!z && g.zoneT > 0) g.zoneT -= dt;
  g.inZone = z;
  for (const b of g.birds) if (!b.up && dist(me.x, me.z, b) < 20) { b.up = true; g.points = Math.max(0, g.points - H.points.grouse); ev(g, 'grouse', { bird: b, cost: H.points.grouse }); }
  // --- the animals
  if (g.leg >= 2 && g.leg < 6) stepAnimal(g, g.hare, me, dt, H, () => flee(g, false));
  if (g.leg >= 3) for (const d of g.deer) stepAnimal(g, d, me, dt, H, () => { if (g.deer.some((q) => q.state === 'run')) return; for (const q of g.deer) { q.state = 'run'; q.run = 0; } g.fled++; g.streak.level = Math.max(0, g.streak.level - 1); ev(g, 'deerFled'); });
  if (g.hare.state === 'run') { g.hare.run += dt; if (g.hare.run > 3.4) { settle(g); } }
  void w;
}
function next(g, leg, kind, o = {}) { g.leg = leg; g.s = 0; g.stepped = 0; g.lostT = 0; ev(g, kind, o); }
function stepAnimal(g, a, me, dt, H, off) {
  if (a.state !== 'rest') return;
  const d = dist(me.x, me.z, a), w = g.walker, v = Math.abs(w.speed);
  a.t -= dt;
  if (a.t <= 0) { a.up = !a.up; const r = a.up ? H.up : H.feed; a.t = r[0] + (r[1] - r[0]) * g.rnd(); if (d < 60) ev(g, a.up ? 'up' : 'down', { a }); }
  const near = clamp(1 - d / H.hear, 0, 1);
  let gain = w.noise * near * H.rate;
  if (a.up && v > H.move) gain = gain * H.upGain + 0.25 * near;
  if (d < H.seen) gain += 0.9;
  a.alert = clamp(a.alert + (gain > 0.012 ? gain : -H.settle) * dt, 0, 1);
  if (a.alert >= 1) off();
}
/** The hare is up and away: along its track to the next seat, or for good */
function flee(g, shot) {
  const a = g.hare; if (a.state !== 'rest') return;
  a.state = 'run'; a.run = 0; a.alert = 0;
  if (!shot) { g.fled++; ev(g, 'fled', { lost: lose(g.streak) }); } else ev(g, 'off');
}
function settle(g) {
  if (g.seat === 0) { g.seat = 1; Object.assign(g.hare, animal(SEATS[1], 3)); next(g, 3, 'flight'); } else { g.hare.state = 'gone'; next(g, 6, 'homeward'); }
}
/** The shutter: `shot` { what: 'hare' | 'deer' | null, centre (0..1), far (m), still (0..1) } */
export function shutter(g, shot, H = HARE) {
  g.shots++;
  const list = [g.hare, ...g.deer], hit = shot.what === 'hare' ? g.hare : shot.what === 'deer' ? g.deer[0] : null;
  if (!hit || hit.shot || shot.centre < 0.12) { g.blank++; for (const a of list) if (a.state === 'rest') a.alert = Math.min(0.98, a.alert + H.click); ev(g, 'blank', { seen: !!hit && !hit.shot }); return null; }
  const size = clamp((46 - shot.far) / 32, 0.2, 1), q = clamp(shot.centre, 0, 1) * 0.4 + size * 0.35 + clamp(shot.still, 0, 1) * 0.25, full = shot.what === 'hare' ? H.points.photo : H.points.deer;
  hit.shot = true; raise(g.streak);
  const got = earn(g, full * q * (hit.up ? 1.12 : 1));
  g.photos.push({ what: shot.what, q, got }); ev(g, 'photo', { what: shot.what, q, got });
  if (shot.what === 'hare') flee(g, true); else for (const d of g.deer) d.shot = true;
  return q;
}
export function arrive(g, H = HARE) { if (g.home) return; g.home = g.t; g.timePoints = Math.round(H.points.time * clamp((H.slowS - g.t) / (H.slowS - H.fastS), 0, 1) * Math.min(1, (g.photos.length + 1) / 3)); g.points += g.timePoints; ev(g, 'home'); }
export const trackingScore = (g) => Math.round(g.points);

const late = (g) => (g.t > HARE.limitS ? { done: false, fail: 'The sun has gone behind the ridge: too late to go on alone in the forest.', text: '', progress: 0, target: null, hint: null } : null);
function hint(g) {
  if (g.inZone) return 'You are in the Wildruhezone: get out!';
  if (g.walker.blown) return 'Out of breath: stand still for a moment';
  const a = [g.hare, ...g.deer].filter((q) => q.state === 'rest' && q.alert > 0.35).sort((p, q) => q.alert - p.alert)[0];
  if (a) return a.up ? 'It has raised its head: stand still!' : 'It has heard something: slower';
  return null;
}
const back = (g) => (g.lostT > 14 && g.last ? { ...g.last, r: 2.2, style: 'plain' } : null);
export const SNOWSHOE_MISSION = {
  id: 'snowshoe-junkerboden',
  board: 'snowshoe-junkerboden-2', // (another game, a new list: supabase/migrations/20261224170000_outdoor_2.sql)
  rules: 2,
  title: 'On the hare\'s track: Junkerboden',
  intro: 'It snowed in the night, and five animals have crossed the Junkerboden above Frauenkirch. One of them is a mountain hare, white on white. Find its track, crouch at the prints with Space and read them with the field card. Follow the fresh one up the slope; hares walk back in their own track and leap aside. Close by, sneak with Q and stand still when it raises its head. C takes the camera up: look for the black tips of its ears, breathe out, Space. Round the Wildruhezone you walk, whatever the hare does.',
  mode: 'person',
  season: 'winter',
  time: 'midday',
  features: ['hareTrack'],
  props: [],
  colour: '#3e8e9e',
  icon: 'snowshoe',
  scoreMode: true,
  scoreUnit: 'pts',
  medals: { gold: 6800, silver: 4800, bronze: 2000 },
  finish: 'Back on the Junkerbodenstrasse. Behind you a line of snowshoes runs up the slope and down again, and somewhere up there a white hare settles into the snow.',
  start: { ...HARE.start },
  createState() { return { game: createTracking() }; },
  score: (state) => trackingScore(state.game),
  objectives: [
    {
      id: 'find', title: 'Find the hare\'s track',
      check(ctx, { game: g }) {
        return late(g) || { done: g.found && !g.card, progress: null, text: msg('{n} tracks read', '{n} Spuren gelesen', { n: g.reads }), target: null, hint: hint(g) || (g.card ? null : printHere(g, ctx.x, ctx.z) ? 'Prints: crouch with Space' : 'The tracks run over the meadow to the edge of the forest') };
      }
    },
    {
      id: 'follow', title: 'Follow the track up the slope',
      check(ctx, { game: g }) {
        const text = g.leg === 1 ? 'The track ends here' : g.leg === 2 ? 'It must be very near' : msg('{n} m followed', '{n} m gefolgt', { n: Math.round(g.s) });
        return late(g) || { done: g.leg >= 3, progress: g.leg === 0 ? g.s / FALSE_END.length : null, text, target: g.leg === 1 ? (g.lostT > 28 ? { ...LANDING, r: 1.6, style: 'plain' } : null) : back(g), hint: hint(g) || (g.leg === 1 ? 'It went back in its own track: look for where it leapt aside' : g.leg === 2 && dist(ctx.x, ctx.z, g.hare) < 32 ? 'Camera up [C]: look for the black ear tips' : null) };
      }
    },
    {
      id: 'round', title: 'Round the Wildruhezone, find the track again',
      check(ctx, { game: g }) {
        const text = g.leg === 3 ? msg('{n} m followed', '{n} m gefolgt', { n: Math.round(g.s) }) : g.leg === 4 ? 'The track goes into the Wildruhezone: round it, uphill' : 'It must be very near';
        return late(g) || { done: g.leg >= 6, progress: null, text, target: g.leg === 4 && g.lostT > 45 ? { x: -1897, z: 3650, r: 3, style: 'plain' } : back(g), hint: hint(g) || (g.leg === 5 && dist(ctx.x, ctx.z, g.hare) < 32 ? 'Camera up [C]: look for the black ear tips' : null) };
      }
    },
    {
      id: 'home', title: 'Down to the Junkerbodenstrasse',
      check(ctx, { game: g }) {
        const d = dist(ctx.x, ctx.z, HARE.finish), done = d < HARE.finish.r;
        if (done) arrive(g);
        return late(g) || { done, progress: null, text: msg('{d} to the road', '{d} bis zur Strasse', { d: fmtDist(d) }), target: { ...HARE.finish, style: 'plain' }, hint: hint(g) };
      }
    }
  ],
  summary({ game: g }) {
    const best = Math.max(0, ...g.photos.map((p) => p.q));
    return [
      msg('{r} tracks read, {w} wrongly · {p} photos, the best {q} % · best multiplier ×{m}', '{r} Spuren gelesen, {w} falsch · {p} Fotos, das beste {q} % · bester Multiplikator ×{m}', { r: g.reads, w: g.wrong, p: g.photos.length, q: Math.round(best * 100), m: g.streak.best }),
      msg('Startled {f} × · {z} × in the Wildruhezone · time +{t}', '{f} × aufgeschreckt · {z} × in der Wildruhezone · Zeit +{t}', { f: g.fled, z: g.zones, t: g.timePoints })
    ];
  }
};
export const SNOWSHOE_MISSIONS = [SNOWSHOE_MISSION];
