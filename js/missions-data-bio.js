import { msg } from './messages.js';
import { mulberry32, routePoint, makeRoute } from './missions-data-work.js';
import { createStreak, lose, multiplier, raise } from './missions-data-snowwork.js';
import { BIO_HOPPER, BIO_ROUTE, BIO_START } from './missions-data-rural.js';

// js/missions-data-bio.js
// Kitchen waste to the biogas plant at the Duchli Ranch: the rules, three.js-free (js/missions-bio.js is the runtime,
// tests/missions-bio.test.mjs plays them with bots). The way and the plant are those of js/missions-data-rural.js.
//
//   the stop   the load bed right beside the barrel; the barrel goes up and over the grate
//   the grate  what the kitchens threw in slides past: peel, bread and tea bags may go on, plastic, foil and forks have to come out
//              before they fall. Every good grip lifts the multiplier, the next barrel runs faster
//   the drive  the barrels stand on the bed without a strap. A bend too fast, a stamp on the brakes, the handbrake, and one goes over
//   the plant  the digester wants to be fed evenly: the pressure follows the feed late. In the green it makes current, over it the flare
//              burns the gas off, under it the bacteria starve. What was left in the mash of plastic costs its share
//
// Real: Davos Biogas at the Duchli Ranch takes green waste; what does not rot stops its pumps. The game's: the round, the stops (no
// kitchen is named), the grate on the lorry, the numbers.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), share = (t, fast, slow) => clamp((slow - t) / (slow - fast), 0, 1);
const fmtDist = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.max(0, Math.round(m))} m`);
const LINE = makeRoute(BIO_ROUTE);

export const BIO2 = {
  rear: 0.75, reach: 5.6, still: 0.5, perfect: 0.8, good: 2, stopPoints: [10, 30, 60],
  liftS: 2.2, belt: { items: [8, 9, 10, 11, 12, 12], gap: [1.0, 0.62], window: [0.34, 0.8], ride: 2.1, bad: 0.38 }, // s: between two pieces (first, last barrel), the share of its way in which one can grip it, its way down
  // the barrels on the bed: m/s² across and along they stand at ease, and what sets one going; s until it is over
  side: 2.5, along: 3.1, over: 1.15, tipS: 0.85, calm: 1.6,
  plantR: 7.5, dose: { need: 13, rate: 0.72, lag: 1.0, leak: 0.46, band: [0.53, 0.77], over: 0.93 },
  points: { grip: 22, wrong: 15, missed: 30, spill: 90, whole: 80, dose: 450, time: 420 },
  fastS: 400, slowS: 720, limitS: 1080
};
/** The six stops: m along the way, the side (1 left, -1 right), the street */
const PLACES = [[27, -1, 'Bahnhofstrasse'], [292, 1, 'Bahnhofstrasse'], [531, 1, 'Promenade'], [792, -1, 'Promenade'], [1112, 1, 'Promenade'], [2227, 1, 'Dischmastrasse']];
export const KITCHENS = PLACES.map(([s, side, street], i) => { const p = routePoint(LINE, s, side * 4); return { i, s, side, street, x: +p.x.toFixed(1), z: +p.z.toFixed(1), heading: p.heading }; });
export const WAY = LINE;
export const DUCHLI_S = LINE.length;
/** What comes down the grate: true: it rots */
export const PIECES = { peel: true, lettuce: true, bread: true, banana: true, egg: true, teabag: true, bag: false, fork: false, foil: false, capsule: false, cork: false, jar: false };
const GOOD = Object.keys(PIECES).filter((k) => PIECES[k]), BAD = Object.keys(PIECES).filter((k) => !PIECES[k]);

export function createBio(seed = Math.floor(Math.random() * 1e9)) {
  const rnd = mulberry32(seed), stops = KITCHENS.map((k) => ({ ...k, done: false }));
  return { seed, rnd, t: 0, points: 0, streak: createStreak(4, 1e9), stops, at: null, belt: null, up: 0, barrels: [], spilled: 0, grips: 0, wrong: 0, missed: 0, foreign: 0, ride: { has: false, side: 0, along: 0, tip: 0 }, guide: 0, dose: null, timePoints: 0, done: false, late: false, events: [] };
}
const ev = (g, kind, o = {}) => g.events.push({ kind, ...o });
const earn = (g, n) => { const got = Math.round(n * multiplier(g.streak)); g.points += got; return got; };
const pay = (g, n) => { g.points = Math.max(0, g.points - n); return n; };
const bed = (t, B = BIO2) => ({ x: t.x - Math.sin(t.heading) * B.rear, z: t.z - Math.cos(t.heading) * B.rear });
export const nextStop = (g) => g.stops.find((s) => !s.done) || null;

/** The pieces of one barrel: [{ what, at (s after the start), out, gone }] */
export function fillBarrel(rnd, i, B = BIO2) {
  const n = B.belt.items[i], gap = B.belt.gap[0] + ((B.belt.gap[1] - B.belt.gap[0]) * i) / (KITCHENS.length - 1), list = []; let t = 0.5, bad = 0;
  for (let k = 0; k < n; k++) {
    const want = Math.max(2, Math.round(n * B.belt.bad)), left = n - k, isBad = rnd() < (want - bad) / left; if (isBad) bad++;
    const from = isBad ? BAD : GOOD; list.push({ what: from[Math.floor(rnd() * from.length)], at: t, out: false, gone: false, side: rnd() * 2 - 1, spin: rnd() * 6 }); t += gap * (0.82 + 0.4 * rnd());
  }
  return list;
}
/** How far down the grate a piece is (0..1), or null */
export const wayOf = (b, p, B = BIO2) => { const k = (b.t - p.at) / B.belt.ride; return k < 0 || k > 1 ? null : k; };
/** The hand on the grate: takes the one furthest down that is within reach */
export function grip(g, B = BIO2) {
  const b = g.belt; if (!b || b.t < 0 || b.cool > 0) return null;
  let best = null, bk = -1; for (const p of b.list) { if (p.out || p.gone) continue; const k = wayOf(b, p); if (k !== null && k >= B.belt.window[0] && k <= B.belt.window[1] && k > bk) { bk = k; best = p; } }
  b.cool = 0.16; if (!best) { ev(g, 'empty'); return null; }
  best.out = true; best.outK = bk; best.outT = 0;
  if (PIECES[best.what]) { g.wrong++; const had = lose(g.streak); ev(g, 'wrong', { p: best, cost: pay(g, B.points.wrong), lost: had }); return 'wrong'; }
  g.grips++; const got = earn(g, B.points.grip); raise(g.streak, 0.34); ev(g, 'grip', { p: best, got }); return 'grip';
}

/** One step. truck: { x, z, heading, speed, spin (rad/s), hand (the handbrake), feed (at the plant: the key held) } */
export function stepBio(g, truck, dt, B = BIO2) {
  if (g.done || g.late) return;
  g.t += dt; const at = bed(truck), v = Math.abs(truck.speed);
  if (g.t > B.limitS) { g.late = true; return; }
  // --- the grate
  if (g.belt) {
    const b = g.belt; b.t += dt; b.cool = Math.max(0, b.cool - dt);
    for (const p of b.list) { if (p.out) { p.outT += dt; continue; } if (!p.gone && b.t - p.at > B.belt.ride * B.belt.window[1]) { p.gone = true; if (!PIECES[p.what]) { g.missed++; g.foreign++; ev(g, 'missed', { p, cost: pay(g, B.points.missed), lost: lose(g.streak) }); } } }
    if (b.t > b.list.at(-1).at + B.belt.ride + 0.4) { b.stop.done = true; g.barrels.push({ i: b.stop.i, tip: 0, down: false }); g.belt = null; g.at = null; g.ride.has = false; ev(g, 'loaded', { n: g.barrels.length, all: !nextStop(g) }); }
    return;
  }
  // --- a stop
  const s = nextStop(g), d = s ? Math.hypot(s.x - at.x, s.z - at.z) : 1e9;
  if (s && d < B.reach && v < B.still) {
    // (beside it: how far the bed stands before or behind it, not how far off the kerb)
    const along = Math.abs((s.x - at.x) * Math.sin(truck.heading) + (s.z - at.z) * Math.cos(truck.heading)), q = along < B.perfect ? 2 : along < B.good ? 1 : 0;
    g.at = s; if (q === 2) raise(g.streak, 0.5); const got = earn(g, B.stopPoints[q]); ev(g, 'stop', { s, q, got, along }); g.belt = { stop: s, t: -B.liftS, list: fillBarrel(g.rnd, s.i), cool: 0 }; return;
  }
  // --- the barrels on the bed
  const R = g.ride;
  if (R.has && dt > 0) {
    const side = truck.spin * truck.speed, along = (truck.speed - R.v) / dt, e = 1 - Math.exp(-dt / 0.16);
    R.side += (side - R.side) * e; R.along += (clamp(along, -14, 14) - R.along) * e;
    const load = Math.hypot(R.side / B.side, R.along / B.along) * (truck.hand && v > 3 ? 1.25 : 1); R.load = load;
    R.tip = clamp(R.tip + (load > B.over ? (load - B.over + 0.25) * dt / B.tipS : -B.calm * dt), 0, 1);
    if (R.tip >= 1) { R.tip = 0.35; const b = g.barrels.filter((q) => !q.down).at(-1); if (b) { b.down = true; b.side = Math.sign(R.side) || 1; g.spilled++; ev(g, 'spill', { b, cost: pay(g, B.points.spill), lost: lose(g.streak) }); } }
  }
  R.has = true; R.v = truck.speed;
  // --- the plant
  if (!s) {
    const near = Math.hypot(at.x - BIO_HOPPER.x, at.z - BIO_HOPPER.z) < B.plantR;
    if (!g.dose && near && v < B.still) { const whole = g.barrels.filter((q) => !q.down).length; g.dose = { p: 0, feed: 0, fed: 0, good: 0, burnt: 0, t: 0, whole }; g.wholePoints = whole * B.points.whole; g.points += g.wholePoints; g.arrived = g.t; ev(g, 'plant', { whole, got: g.wholePoints }); }
    if (g.dose) stepDose(g, truck.feed ? 1 : 0, dt, B);
  }
}
function stepDose(g, key, dt, B) {
  const D = g.dose, C = B.dose;
  D.t += dt; if (D.t < 0.8) return;
  // (the auger runs up and down slowly, the bacteria slower still)
  D.feed += (key - D.feed) * Math.min(1, dt * 2.2);
  D.p = clamp(D.p + (D.feed * C.rate * (1 + 0.26 * Math.sin(D.t * 1.3) + 0.16 * Math.sin(D.t * 2.9 + 1)) - C.leak * D.p) * dt / C.lag * 1.35, 0, 1);
  const inside = D.p >= C.band[0] && D.p <= C.band[1];
  D.fed += dt; if (inside) D.good += dt; if (D.p > C.over) D.burnt += dt;
  D.inside = inside; D.flare = D.p > C.band[1] + 0.06;
  if (D.fed >= C.need + 3) {
    const clean = clamp(1 - g.foreign * 0.09, 0.3, 1), q = clamp(D.good / C.need, 0, 1); g.dosePoints = Math.round(B.points.dose * q * clean * (0.4 + 0.6 * D.whole / g.stops.length)); g.timePoints = Math.round(B.points.time * share(g.arrived, B.fastS, B.slowS));
    g.points += g.dosePoints + g.timePoints; g.clean = clean; g.even = q; g.done = true; ev(g, 'done', { got: g.dosePoints });
  }
}

const BIO_ID = 'bio-round';
export const BIO_MISSION = {
  id: BIO_ID,
  rules: 2,
  board: `${BIO_ID}-2`,
  title: 'Kitchen waste to the biogas plant',
  intro: 'Six kitchens in Davos Dorf and along the Promenade have a barrel ready for the biogas plant at the Duchli Ranch. Stop with the load bed right beside it, and its contents slide over the grate: Space grips whatever does not rot, plastic, foil, forks, and leaves the peel alone. The barrels then stand on the open bed without a strap, so corner gently and brake early. At the plant, hold Space to feed the digester: keep the pressure in the green. Too much, and the flare burns the gas off for nothing.',
  mode: 'car',
  season: null,
  time: 'midday',
  features: ['workVehicle', 'bioRound'],
  props: [],
  vehicle: 'bioTruck',
  colour: '#6a9c2f',
  icon: 'biogas',
  scoreMode: true,
  medals: { gold: 2700, silver: 1950, bronze: 1000 },
  finish: 'The digester rumbles contentedly. By tonight it is current and heat, and the flies stay at the plant.',
  start: BIO_START,
  createState() { return { game: createBio() }; },
  score: (state) => Math.max(0, Math.round(state.game.points)),
  objectives: [
    {
      id: 'collect', title: 'Fetch the six barrels',
      check(ctx, state) {
        const g = state.game, s = nextStop(g), n = g.stops.filter((q) => q.done).length;
        if (g.late) return { fail: 'The barrels ferment on the bed: too slow.', done: false, progress: null, text: '', target: null, hint: null };
        const d = s ? Math.hypot(s.x - ctx.x, s.z - ctx.z) : 0;
        return { done: !s, progress: n / g.stops.length, text: s ? msg('Barrel {n} of 6 · {street} · {d}', 'Fass {n} von 6 · {street} · {d}', { n: n + 1, street: s.street, d: fmtDist(d) }) : '', target: s && !g.belt ? { x: s.x, z: s.z, r: 2.5 } : null, hint: rideHint(ctx, g) || (g.belt ? (g.belt.t < 0 ? 'Up it goes: hand on the grate' : 'Space: grip what does not rot') : d < 22 ? 'Stop with the load bed beside the barrel' : null) };
      }
    },
    {
      id: 'plant', title: 'Feed the digester at the Duchli Ranch',
      check(ctx, state) {
        const g = state.game;
        if (g.late) return { fail: 'The barrels ferment on the bed: too slow.', done: false, progress: null, text: '', target: null, hint: null };
        if (g.dose) return { done: g.done, progress: clamp(g.dose.fed / (BIO2.dose.need + 3), 0, 1), text: msg('In the green for {s} s', 'Im Grünen seit {s} s', { s: g.dose.good.toFixed(1) }), target: null, hint: g.dose.flare ? 'Too much: let go, the flare burns' : 'Hold Space: feed evenly' };
        const p = g.guidePoint, left = Math.max(0, LINE.length - g.guide), d = Math.hypot(ctx.x - BIO_HOPPER.x, ctx.z - BIO_HOPPER.z), close = left < 90 && d < 60;
        return { done: g.done, progress: null, text: msg('To the hopper · {d}', 'Zum Annahmebunker · {d}', { d: fmtDist(p?.off ? d : left) }), target: close ? { x: BIO_HOPPER.x, z: BIO_HOPPER.z, r: BIO2.plantR, style: 'pad' } : p ? { x: p.x, z: p.z } : null, hint: rideHint(ctx, g) || (close ? 'Stop with the load bed beside the hopper' : p?.off ? 'Back to the way: the Dischmastrasse to the Duchli Ranch' : null) };
      }
    }
  ],
  summary(state) {
    const g = state.game;
    return [msg('{a} pieces taken out · {b} slipped through · {c} taken wrongly', '{a} Stücke herausgeholt · {b} durchgerutscht · {c} zu Unrecht', { a: g.grips, b: g.missed, c: g.wrong }),
      msg('{w} of 6 barrels arrived upright · digester in the green {p} % · time +{t}', '{w} von 6 Fässern heil angekommen · Fermenter {p} % im Grünen · Zeit +{t}', { w: g.barrels.filter((b) => !b.down).length, p: Math.round((g.even || 0) * 100), t: g.timePoints })];
  }
};
const rideHint = (ctx, g) => (ctx.mode !== 'car' ? 'Back into the truck' : g.barrels.length && g.ride.tip > 0.3 ? 'The barrels tip: gently!' : null);
export const BIO_MISSIONS = [BIO_MISSION];
