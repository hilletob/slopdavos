// js/missions-data-local.js
// Eight missions at real places of Davos (js/missions-data.js spreads LOCAL_MISSIONS into MISSIONS; js/missions-local.js
// has their runtime: the props, the mini games' input, camera, HUD). Like js/missions-data.js: no three.js and no DOM in
// here, so that tests/missions-local.test.mjs drives the games' logic with synthetic frames. (Nothing is imported from
// js/missions-data.js: it imports this module, and a cycle would leave LOCAL_MISSIONS undefined there.)
//
//  - beer-delivery: crates of the Davoser Craft Beer GmbH (Bolgenstrasse 1, Davos Platz) loaded into the VW T3 and
//    carried into five bars of Davos (Rot Liechtli, Ex Bar, La Onda, Dorfkeller, BOX). By time.
//  - gipfeli-weber, raclette-kaech: js/missions-data-gipfeli.js, js/missions-data-raclette.js have them
//  - tennis-hall: a tiebreak against the club's coach in the Sporthalle Färbi (Clavadelerstrasse 5). By points.
//  - waterslide-race: the eau-là-là's slide, ridden against the clock: lean into the bends (too high on the wall
//    brakes). By time.
//  - paint-kirchner: an easel in front of the Kirchner Museum: paint the view in the expressionist palette, 3 minutes;
//    scored by likeness to a posterised template, colour and contours. By points.
// The world frame is js/davos-frame.js: x = E − 2782500, z = 1185500 − N; heading = atan2(dx, dz) (0: +z, south).

import { msg } from './messages.js';
import { GIPFELI_MISSION } from './missions-data-gipfeli.js';
import { RACLETTE_MISSION } from './missions-data-raclette.js';
import { stepRide } from './missions-data-ambulance.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const fmtDist = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.max(0, Math.round(m))} m`);
const fmtClock = (s) => { const v = Math.max(0, Math.ceil(s)); return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`; };
export const LOCAL_SCORE_MODE = 'points';

/** A small seeded random generator (mulberry32) */
export function seededRandom(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The "walk to the door" step: `to` the place's German after "bis" */
function walkTo(spot, title, label, to, id = 'enter') {
  return {
    id,
    title,
    allowModes: ['person'],
    check(ctx) {
      const d = Math.hypot(ctx.x - spot.x, ctx.z - spot.z);
      const onFoot = ctx.mode === 'person';
      const text = !onFoot ? 'Get off (F) and walk in' : msg('{d} to {where}', '{d} bis {to}', { d: fmtDist(d), where: label, to });
      return { done: onFoot && d < spot.r, progress: null, text, target: { ...spot, style: 'plain' }, hint: onFoot ? null : 'F: get off' };
    }
  };
}

// =====================================================================================================================
// 1. Beer delivery for the Davoser Craft Beer
// =====================================================================================================================
// The brewery: Bolgenstrasse 1 (OSM n10834095305 "Davoser Craft Beer GmbH"), the old slaughterhouse behind the station
// (js/bolgenstrasse-data.js; the gate in its west end js/craft-beer-brewery.js). The crates stand in the gate, the van on the yard's
// lane before it. The bars: OSM (js/shops-data.js), each door where its wall faces the nearest road, the parking zone on
// that road. What each has ordered is one of the brewery's bottles (blog.brunnenbraeu.eu, 2023), the caps in its label's colour.
export const BREWERY = { name: 'Davoser Craft Beer', door: { x: -680.5, z: 637.1, r: 2.2 }, facing: -0.69, van: { x: -684.9, z: 646.0, heading: -0.07 } };
export const BEERS = {
  red: { name: 'Red Ale', colour: '#d8412f' },
  ipa: { name: 'IPA', colour: '#f3d54e' },
  blonde: { name: 'Blonde', colour: '#dba63c' },
  pearl: { name: 'Black Pearl Porter', colour: '#e9ecef' },
  galactic: { name: 'Galactic Pale Ale', colour: '#9b7ad6' }
};
export const BEER_STOPS = [
  { id: 'rotliechtli', name: 'Rot Liechtli', beer: 'red', crates: 1, door: { x: -588.8, z: 284.9 }, road: { x: -586.1, z: 282.3 } },
  { id: 'exbar', name: 'Ex Bar', beer: 'ipa', crates: 1, door: { x: -582.0, z: -139.6 }, road: { x: -581.5, z: -140.4 } },
  { id: 'laonda', name: 'Bar La Onda', beer: 'blonde', crates: 1, door: { x: -486.7, z: -308.9 }, road: { x: -484.7, z: -304.2 } },
  { id: 'dorfkeller', name: 'Dorfkeller', beer: 'pearl', crates: 1, door: { x: 561.2, z: -1020.3 }, road: { x: 561.6, z: -1020.6 } },
  { id: 'box', name: 'BOX Davos', beer: 'galactic', crates: 2, door: { x: 1014.4, z: -1830.1 }, road: { x: 1016.8, z: -1829.9 } }
];
/** The crates of the round in the order they are delivered (each a beer's key) */
export const BEER_CRATES = BEER_STOPS.flatMap((s) => Array(s.crates).fill(s.beer));
export const BEER = {
  loads: 2, // trips from the brewery's door to the van (two stacks of crates)
  doorR: 2.4, // m: the delivery spot at a door
  vanR: 3.6, // m: close enough to the van to take or stow a crate
  carryMax: 45, // m: the van must stand within this of the door (no carrying crates across town)
  handover: 1.0, // s at the door (the landlord signs)
  bottles: 24, // in a crate
  bottleMs: 1500, // a broken bottle on the clock
  hopBreaks: 2 // bottles gone when one jumps with a crate in one's arms
};
// What the crates on the roof bear (stepRide, js/missions-data-ambulance.js, whose patient is the bottles here): the van's
// everyday braking and bends cost nothing, a full stop from speed or a bend on the tyres' limit a bottle or two, a
// collision a good handful
export const BEER_CARE = {
  comfort: BEER.bottles * BEER_CRATES.length, brakeFree: 6.8, brakeRate: 0.8, walk: 2.2, latFree: 6, latRate: 0.8, smooth: 0.22,
  joltDv: 0.8, joltAcc: 11, jolt: { base: 2, per: 1, max: 14 }, joltPause: 1, pointMs: BEER.bottleMs, crashMs: 0
};

export const createBeerState = () => ({ phase: 'load', loaded: 0, carrying: false, delivered: 0, doorT: 0, van: null, log: [] });
/** The bottles of the round: `comfort` counts them down (stepRide's name for it), `broken` whole ones; `empties` the crates
 *  of empties taken back */
export const createBeerCare = () => ({
  comfort: BEER_CARE.comfort, crashes: 0, penaltyMs: 0, loaded: false, rough: 0, roughKind: null, broken: 0, hop: false,
  empties: 0, carryEmpty: false, ride: { has: false, vx: 0, vz: 0, long: 0, lat: 0, cool: 0 }
});
/** How many crates have been handed over: the stops done, those of the stop under way */
export const cratesGone = (st) => BEER_STOPS.slice(0, st.delivered).reduce((n, s) => n + s.crates, 0) + (st.part || 0);

/** One frame of the crate handling: ctx (player), van { x, z } (the T3, js/missions-local.js writes it), the current
 *  stop (null while loading; `crates` it has ordered, one unless it says so). Returns what happened: 'pick' | 'stow' |
 *  'part' (a crate of several) | 'deliver' | null */
export function beerStep(st, ctx, van, stop) {
  const onFoot = ctx.mode === 'person';
  if (!onFoot || !van) { st.doorT = 0; return null; }
  const p = { x: ctx.x, z: ctx.z };
  const nearVan = dist(p, van) < BEER.vanR;
  if (st.phase === 'load') {
    if (!st.carrying && dist(p, BREWERY.door) < BREWERY.door.r + 0.6) { st.carrying = true; return 'pick'; }
    if (st.carrying && nearVan) { st.carrying = false; st.loaded++; if (st.loaded >= BEER.loads) st.phase = 'deliver'; return 'stow'; }
    return null;
  }
  if (!stop) return null;
  if (!st.carrying && nearVan && dist(van, stop.door) < BEER.carryMax) { st.carrying = true; return 'pick'; }
  if (st.carrying && dist(p, stop.door) < BEER.doorR) {
    st.doorT += ctx.dt || 0;
    if (st.doorT >= BEER.handover) {
      st.carrying = false; st.doorT = 0;
      if ((st.part || 0) + 1 < (stop.crates || 1)) { st.part = (st.part || 0) + 1; return 'part'; }
      st.part = 0; st.delivered++; st.log.push({ id: stop.id, t: ctx.t || 0 });
      return 'deliver';
    }
  } else st.doorT = 0;
  return null;
}

/** The bottles: a frame of the drive with crates on the roof (`vel` { vx, vz, heading } of the van) and of walking with one
 *  in the arms (a jump). Returns how many broke in it */
export function beerCareStep(care, st, ctx, vel, dt) {
  const left = BEER.bottles * (BEER_CRATES.length - cratesGone(st));
  care.loaded = st.phase === 'deliver' && ctx.mode === 'car';
  if (ctx.mode === 'car') {
    const r = stepRide(care, vel, dt, BEER_CARE);
    if (r.kind) care.kind = r.kind;
  } else {
    care.ride.has = false;
    const up = (ctx.agl || 0) > 0.3;
    if (up && !care.hop && st.carrying) { care.comfort -= BEER.hopBreaks; care.kind = 'hop'; }
    care.hop = up;
  }
  const broken = Math.min(care.broken + left, Math.floor(BEER_CARE.comfort - care.comfort + 1e-9)), now = Math.max(0, broken - care.broken);
  care.broken += now;
  care.penaltyMs = care.broken * BEER.bottleMs;
  return now;
}

function beerDeliverObjective(stop, i) {
  const beer = BEERS[stop.beer].name;
  return {
    id: `deliver-${stop.id}`,
    title: stop.name, // (the bar's name alone: the phone's strip has room for some 20 letters),
    allowModes: ['car', 'person'],
    check(ctx, state) {
      const st = state.beer;
      const done = st.delivered > i;
      const van = st.van;
      const vanD = van ? dist(van, stop.door) : Infinity;
      let text, target, hint = null;
      if (ctx.mode === 'car') {
        text = vanD < BEER.carryMax ? msg('Park here and get out (F) · {stop}', 'Hier parken und aussteigen (F) · {stop}', { stop: stop.name })
          : msg('{d} to {where}', '{d} bis {where}', { d: fmtDist(dist(ctx, stop.road)), where: stop.name });
        target = vanD < BEER.carryMax ? { ...stop.door, r: BEER.doorR, style: 'plain' } : { ...stop.road, r: 8, style: 'plain' };
        if (vanD < BEER.carryMax && Math.abs(ctx.speed) < 0.6) hint = 'F: get out';
      } else if (vanD > BEER.carryMax && dist(ctx, van || ctx) < 40) {
        text = msg('Back to the van (F) and on to {where}', 'Zurück zum Bus (F) und weiter · {where}', { where: stop.name });
        target = van ? { ...van, r: BEER.vanR, style: 'plain' } : null;
        hint = 'F: get in';
      } else if (vanD > BEER.carryMax) {
        text = msg('The van is {d} away: drive closer to {where}', 'Der Bus ist {d} weg: fahr näher heran · {where}', { d: fmtDist(vanD), where: stop.name });
        target = van ? { ...van, r: BEER.vanR, style: 'plain' } : null;
        hint = 'F: get in';
      } else if (!st.carrying) {
        text = stop.crates > 1 ? msg('Take a crate of {beer} off the van ({n}/{of})', 'Nimm eine Kiste {beer} vom Bus ({n}/{of})', { beer, n: (st.part || 0) + 1, of: stop.crates })
          : msg('Take the crate of {beer} off the van', 'Nimm die Kiste {beer} vom Bus', { beer });
        target = van ? { ...van, r: BEER.vanR, style: 'plain' } : null;
      } else {
        text = st.doorT > 0 ? msg('Handing over … {stop}', 'Übergabe … {stop}', { stop: stop.name }) : msg('Carry the crate to the door · {d}', 'Trag die Kiste zur Tür · {d}', { d: fmtDist(dist(ctx, stop.door)) });
        target = { ...stop.door, r: BEER.doorR, style: 'plain' };
      }
      return { done, progress: st.doorT > 0 ? st.doorT / BEER.handover : null, text, target, hint };
    }
  };
}

export const BEER_MISSION = {
  id: 'beer-delivery',
  board: 'beer-delivery-2', // (js/leaderboard.js: broken bottles cost time, the BOX takes two crates, the start moved to the gate)
  title: 'Beer run for the Davoser Craft Beer',
  intro: 'The Davoser Craft Beer has rolled up its gate in the old slaughterhouse behind the station: five bars have ordered. Get out of the VW T3 (F) and carry two stacks of crates from the gate to the van, then drive to Rot Liechtli, Ex Bar, La Onda, Dorfkeller and the BOX. At each one park close by, take the right crate off the roof and carry it to the landlord. The bottles are glass: every one you break by a crash, a full stop or a hop costs a second and a half.',
  mode: 'car',
  allowModes: ['car', 'person'],
  season: 'summer',
  time: 'midday', // (at golden hour the yard behind the station lies in the mountain's shade)
  features: ['beerVan'],
  bonusMs: 530000,
  medals: { gold: 530000, silver: 680000, bronze: 920000 },
  colour: '#f5c518',
  icon: 'beer',
  finish: 'The last crate is in the BOX: the brewers raise a glass to you.',
  start: { ...BREWERY.van },
  pin: { x: -679.5, z: 641.5 },
  props: [],
  createState() { return { beer: createBeerState(), care: createBeerCare(), get penaltyMs() { return this.care.penaltyMs; } }; },
  update() {},
  summary(state) {
    const b = state.beer, n = state.care.broken;
    return [
      msg('{a} of {b} bars served', '{a} von {b} Bars beliefert', { a: b.delivered, b: BEER_STOPS.length }),
      n ? msg('Broken bottles: {n} (+{s} s)', 'Kaputte Flaschen: {n} (+{s} s)', { n, s: Math.round(state.care.penaltyMs / 1000) }) : msg('Not a single bottle broken', 'Keine einzige Flasche kaputt')
    ];
  },
  objectives: [
    {
      id: 'load',
      title: 'Load the crates',
      allowModes: ['car', 'person'],
      check(ctx, state) {
        const st = state.beer;
        let text, target;
        if (ctx.mode !== 'person') { text = 'Get out (F) and load the crates'; target = { ...BREWERY.door, style: 'plain' }; }
        else if (!st.carrying) { text = msg('Fetch crates at the brewery gate ({n}/{of})', 'Hol Kisten am Brauereitor ({n}/{of})', { n: st.loaded, of: BEER.loads }); target = { ...BREWERY.door, style: 'plain' }; }
        else { text = msg('Put them on the van from behind ({n}/{of})', 'Lad sie hinten auf den Bus ({n}/{of})', { n: st.loaded, of: BEER.loads }); target = st.van ? { ...st.van, r: BEER.vanR, style: 'plain' } : null; }
        return { done: st.phase !== 'load', progress: st.loaded / BEER.loads, text, target, hint: ctx.mode === 'person' ? null : 'F: get out' };
      }
    },
    ...BEER_STOPS.map(beerDeliverObjective)
  ]
};

// =====================================================================================================================
// 6. Tennis in the Sporthalle Färbi
// =====================================================================================================================
// The Sporthalle Färbi, Clavadelerstrasse 5, Davos Platz (OSM w110598078: leisure=sports_hall, sport=tennis;…), the
// tennis halls of Davos Klosters (davos.ch). The court in metres: x across (singles sidelines ±4.115), z along (the
// player's baseline at +11.885, the coach's at −11.885), y up; the net 0.914 m in the middle.
export const FAERBI = { door: { x: -1206.5, z: 1387.9, r: 2.4 }, start: { x: -1209.8, z: 1393.0, heading: 0.55 } };
export const COURT = { halfW: 4.115, halfL: 11.885, service: 6.40, net: 0.914, ball: 0.033 };
export const TENNIS = {
  g: 9.81, bounce: 0.74, roll: 0.8, drag: 0.012,
  reach: 2.1, ideal: 0.9, height: [0.1, 2.8],
  run: 6.0, aiRun: 4.4,
  speed: [15, 24], // m/s of a stroke, by its quality
  serveSpeed: 21,
  arm: 0.9, // s: a swing pressed early waits this long for the ball (the stroke goes when the ball is best placed)
  assist: 0.75, // the player's legs run to the ball on their own (× run) while the stick is left alone
  coachMiss: 0.1, // the coach's unforced errors per stroke
  winBy: 2, target: 7
};

export function createTennis(seed = 5) {
  const t = {
    rand: seededRandom(seed),
    p: { x: 0.5, z: COURT.halfL + 0.8, swing: 0, swingAt: -9, armed: 0 }, a: { x: -0.5, z: -COURT.halfL - 0.8, swing: 0, react: 0 },
    ball: { x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0, live: false, bounces: 0, side: 0, lastHit: null, served: false },
    score: { p: 0, a: 0 }, server: 'p', fault: 0, phase: 'serve', toss: null, wait: 0, t: 0, done: false, winner: null,
    rally: 0, last: null, points: [], aces: 0, winners: 0, errors: 0
  };
  placeServe(t);
  return t;
}

/** Who serves the n-th point of a tiebreak (0-based): the first serves one, then two each */
export const tiebreakServer = (n, first = 'p') => { const k = Math.floor((n + 1) / 2) % 2; return k === 0 ? first : first === 'p' ? 'a' : 'p'; };

function placeServe(t) {
  const n = t.score.p + t.score.a;
  t.server = tiebreakServer(n);
  const deuce = n % 2 === 0; // the deuce court (right of the server) on even points
  const sx = (deuce ? 1 : -1) * 0.8;
  if (t.server === 'p') { t.p.x = sx; t.p.z = COURT.halfL + 0.3; t.a.x = -sx * 2.5; t.a.z = -COURT.halfL - 0.5; }
  else { t.a.x = -sx; t.a.z = -COURT.halfL - 0.3; t.p.x = sx * 2.5; t.p.z = COURT.halfL + 0.5; }
  const b = t.ball;
  Object.assign(b, { live: false, bounces: 0, side: 0, lastHit: null, served: false, vx: 0, vy: 0, vz: 0 });
  t.phase = 'serve'; t.toss = null; t.wait = t.server === 'a' ? 1.2 : 0;
  t.p.armed = 0; t.p.steer = null;
  syncBallToServer(t);
}
function syncBallToServer(t) {
  const s = t.server === 'p' ? t.p : t.a;
  Object.assign(t.ball, { x: s.x + 0.3, y: 1.0, z: s.z + (t.server === 'p' ? -0.2 : 0.2) });
}

/** The landing target and the velocity to get there in a flight of the given horizontal speed, clearing the net */
export function aimShot(from, to, speed, { net = COURT.net + 0.25, g = TENNIS.g } = {}) {
  const dx = to.x - from.x, dz = to.z - from.z, L = Math.hypot(dx, dz) || 1;
  let T = L / speed;
  let vy = 0;
  for (let k = 0; k < 12; k++) {
    vy = (0.03 - from.y + 0.5 * g * T * T) / T;
    // height at the net
    const tn = from.z !== 0 && Math.sign(from.z) !== Math.sign(to.z) ? (Math.abs(from.z) / Math.abs(dz)) * T : -1;
    const yn = tn > 0 ? from.y + vy * tn - 0.5 * g * tn * tn : Infinity;
    if (yn >= net) break;
    T *= 1.12; // slower and higher
  }
  return { vx: dx / T, vy, vz: dz / T };
}

/** The serve: into the diagonal service box, with an error by `quality` (0-1) */
function serveBall(t, who, quality) {
  const n = t.score.p + t.score.a, deuce = n % 2 === 0;
  const dirZ = who === 'p' ? -1 : 1;
  // the receiver's service box: diagonal from the server
  const boxX = (who === 'p' ? (deuce ? -1 : 1) : (deuce ? 1 : -1)) * COURT.halfW * 0.5;
  const err = (1 - quality) * (who === 'p' ? 1.3 : 2.4);
  const target = { x: boxX + (t.rand() - 0.5) * err * 1.6, z: dirZ * (COURT.service - 1.0 + (t.rand() - 0.3) * err) };
  const b = t.ball;
  Object.assign(b, aimShot(b, target, TENNIS.serveSpeed * (0.8 + 0.25 * quality) * (who === 'a' ? 0.85 : 1), { net: COURT.net + 0.12 }));
  b.live = true; b.bounces = 0; b.side = 0; b.lastHit = who; b.served = true;
  t.phase = 'rally'; t.rally = 0;
}

/** A stroke by `who` at quality q (0-1) towards the other side; `steer` -1..1 picks the side (player), else random */
function strokeBall(t, who, q, steer = null) {
  const dirZ = who === 'p' ? -1 : 1;
  const side = steer !== null ? steer : (t.rand() * 2 - 1);
  const err = (1 - q) * 3.2;
  const target = {
    x: clamp(side * COURT.halfW * 0.72, -COURT.halfW, COURT.halfW) + (t.rand() - 0.5) * err,
    z: dirZ * (COURT.halfL * (0.62 + 0.25 * q) + (t.rand() - 0.5) * err * 1.2)
  };
  const speed = TENNIS.speed[0] + (TENNIS.speed[1] - TENNIS.speed[0]) * q;
  const b = t.ball;
  if (b.y < 0.4) b.y = 0.4;
  Object.assign(b, aimShot(b, target, speed, { net: COURT.net + 0.15 + (1 - q) * 0.2 }));
  // a mistimed stroke: the net or long
  if (q < 0.25) { b.vy *= 0.55 + t.rand() * 0.9; }
  b.bounces = 0; b.side = 0; b.lastHit = who;
  t.rally++;
}

/** Where the ball is relative to a player: { ahead (m in front, towards the net), side, height, d } */
export function contact(t, who) {
  const s = who === 'p' ? t.p : t.a, b = t.ball, f = who === 'p' ? -1 : 1;
  return { ahead: (b.z - s.z) * f, side: b.x - s.x, height: b.y, d: Math.hypot(b.x - s.x, b.z - s.z) };
}

/** The quality of a swing now (0 = a miss): the ball in reach, in front, at a hittable height */
export function swingQuality(t, who) {
  const b = t.ball;
  if (!b.live || b.lastHit === who) return 0;
  const c = contact(t, who);
  if (c.d > TENNIS.reach || c.height < TENNIS.height[0] || c.height > TENNIS.height[1]) return 0;
  if (b.bounces === 0 && b.served) return 0; // (a serve must bounce first)
  const dIdeal = Math.abs(c.d - TENNIS.ideal) / TENNIS.reach;
  const front = clamp((c.ahead + 0.4) / 0.9, 0, 1);
  return clamp(1 - dIdeal * 1.4, 0, 1) * (0.45 + 0.55 * front);
}

function pointTo(t, who, why) {
  t.score[who]++;
  t.points.push({ who, why });
  t.last = { who, why, at: t.t };
  if (why === 'ace' && who === 'p') t.aces++;
  if (why === 'winner' && who === 'p') t.winners++;
  if (who === 'a' && (why === 'net' || why === 'out' || why === 'double fault')) t.errors++;
  const { p, a } = t.score;
  if ((p >= TENNIS.target || a >= TENNIS.target) && Math.abs(p - a) >= TENNIS.winBy) { t.done = true; t.winner = p > a ? 'p' : 'a'; t.phase = 'over'; return; }
  t.phase = 'between'; t.wait = 1.6;
}

/**
 * One step of the game. `input`: { x, z (-1..1: the player's move, z negative towards the net), swing (pressed this
 * frame), steer (-1..1 at the swing) }
 */
export function stepTennis(t, input, dt) {
  if (t.done) return t;
  t.t += dt;
  const P = t.p, A = t.a, b = t.ball;
  // the player runs on their half
  const mx = clamp(input.x || 0, -1, 1), mz = clamp(input.z || 0, -1, 1), ml = Math.hypot(mx, mz) || 1;
  const k = Math.min(1, Math.hypot(mx, mz));
  if (t.phase !== 'serve' || t.server !== 'p') {
    if (k > 0.1 && !(P.armed > 0 && t.phase === 'rally')) { // (A/D held with a swing waiting: the aim, the legs keep running)
      P.x = clamp(P.x + (mx / ml) * k * TENNIS.run * dt, -COURT.halfW - 3, COURT.halfW + 3);
      P.z = clamp(P.z + (mz / ml) * k * TENNIS.run * dt, 1.2, COURT.halfL + 4);
    } else if (TENNIS.assist > 0 && t.phase === 'rally') {
      // the legs run on their own: to the ball's forehand side where it will come down after its bounce, or back to the
      // middle of the baseline while the coach has it
      let tx = 0, tz = COURT.halfL + 0.6;
      if (b.live && b.lastHit === 'a' && b.vz > 0) {
        const pr = interceptPoint(t, TENNIS.run * TENNIS.assist);
        if (pr) { tx = pr.x; tz = pr.z; }
      }
      const dx = tx - P.x, dz = tz - P.z, d = Math.hypot(dx, dz);
      if (d > 0.05) { const s = Math.min(d, TENNIS.run * TENNIS.assist * dt); P.x += (dx / d) * s; P.z += (dz / d) * s; }
      P.x = clamp(P.x, -COURT.halfW - 3, COURT.halfW + 3); P.z = clamp(P.z, 1.2, COURT.halfL + 4);
    }
  }
  P.swing = Math.max(0, P.swing - dt); A.swing = Math.max(0, A.swing - dt);
  if (t.phase === 'between') { t.wait -= dt; if (t.wait <= 0) placeServe(t); return t; }
  if (t.phase === 'serve') {
    if (t.server === 'p') {
      if (input.swing && !t.toss) { t.toss = { t: 0 }; b.vy = 5.2; b.y = 1.2; }
      else if (t.toss) {
        t.toss.t += dt;
        b.vy -= TENNIS.g * dt; b.y += b.vy * dt;
        if (input.swing && t.toss.t > 0.15) {
          // best at the top of the toss (~0.53 s)
          const q = clamp(1 - Math.abs(t.toss.t - 0.53) * 1.2, 0.35, 1);
          P.swing = 0.3;
          serveBall(t, 'p', q);
          return t;
        }
        if (b.y < 0.6) { t.toss = null; syncBallToServer(t); } // (let it drop: toss again)
      }
      return t;
    }
    t.wait -= dt;
    if (t.wait <= 0) { A.swing = 0.3; b.y = 2.5; serveBall(t, 'a', 0.55 + t.rand() * 0.4); }
    return t;
  }
  // the rally: the ball flies, bounces, meets the net
  const prevZ = b.z;
  b.vy -= TENNIS.g * dt;
  b.vx *= 1 - TENNIS.drag * dt; b.vz *= 1 - TENNIS.drag * dt;
  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  if (Math.sign(prevZ) !== Math.sign(b.z) && prevZ !== 0) {
    if (b.y < COURT.net) { b.vz *= -0.15; b.vx *= 0.3; b.z = prevZ; pointTo(t, b.lastHit === 'p' ? 'a' : 'p', 'net'); return t; }
  }
  if (b.y <= COURT.ball) {
    b.y = COURT.ball;
    b.vy = -b.vy * TENNIS.bounce; b.vx *= TENNIS.roll; b.vz *= TENNIS.roll;
    const sideHit = b.z > 0 ? 'p' : 'a';
    const hitter = b.lastHit;
    if (b.bounces === 0) {
      // the first bounce: in?
      let inside = Math.abs(b.x) <= COURT.halfW + 0.03 && Math.abs(b.z) <= COURT.halfL + 0.03 && sideHit !== hitter;
      if (b.served && t.rally === 0) {
        const n = t.score.p + t.score.a, deuce = n % 2 === 0;
        const boxSign = hitter === 'p' ? (deuce ? -1 : 1) : (deuce ? 1 : -1);
        inside = sideHit !== hitter && Math.abs(b.z) <= COURT.service + 0.03 && Math.sign(b.x || boxSign) === boxSign && Math.abs(b.x) <= COURT.halfW + 0.03;
        if (!inside) {
          t.fault++;
          if (t.fault >= 2) { t.fault = 0; pointTo(t, hitter === 'p' ? 'a' : 'p', 'double fault'); return t; }
          t.last = { who: null, why: 'fault', at: t.t };
          const keep = t.server; placeServe(t); t.server = keep; t.wait = keep === 'a' ? 1.0 : 0; return t;
        }
      }
      if (!inside) { pointTo(t, hitter === 'p' ? 'a' : 'p', 'out'); return t; }
      b.bounces = 1; b.side = sideHit;
    } else {
      // a second bounce: the hitter wins the point
      t.fault = 0;
      pointTo(t, hitter, b.served && t.rally === 0 ? 'ace' : 'winner');
      return t;
    }
  }
  if (Math.abs(b.z) > COURT.halfL + 9 || Math.abs(b.x) > COURT.halfW + 9) {
    pointTo(t, b.bounces ? b.lastHit : (b.lastHit === 'p' ? 'a' : 'p'), b.bounces ? 'winner' : 'out');
    return t;
  }
  // the player's swing: pressed a little early it waits for the ball (armed) and goes when the ball is well placed, or
  // as it is about to pass; pressed with nothing in reach it is a swing into the air
  if (input.swing && P.swing <= 0 && P.armed <= 0) { P.armed = TENNIS.arm; if (input.steer != null) P.steer = input.steer; else P.steer = null; }
  if (input.steer) P.steer = input.steer;
  if (P.armed > 0) {
    P.armed -= dt;
    const q = swingQuality(t, 'p');
    const passing = q > 0 && contact(t, 'p').ahead < 0.1;
    if (q >= 0.6 || passing || (q > 0 && P.armed <= 0)) {
      P.armed = 0; P.swing = 0.35; t.fault = 0;
      // (no aim held: away from the coach)
      strokeBall(t, 'p', Math.max(q, 0.3), clamp(P.steer ?? (A.x > 0 ? -0.75 : 0.75), -1, 1));
    } else if (P.armed <= 0) { P.armed = 0; P.swing = 0.35; }
  }
  // the coach: runs to where the ball will come down on his side and plays it
  if (b.lastHit === 'p' && b.vz < 0) {
    const pred = predictBall(b, -COURT.halfL * 0.85);
    const tx = pred ? pred.x : b.x, tz = clamp(pred ? pred.z - 0.3 : -COURT.halfL, -COURT.halfL - 3, -3);
    const dx = tx - A.x, dz = tz - A.z, d = Math.hypot(dx, dz);
    if (d > 0.1) { const s = Math.min(d, TENNIS.aiRun * dt); A.x += (dx / d) * s; A.z += (dz / d) * s; }
    if (b.bounces === 1 && A.swing <= 0) {
      const q = swingQuality(t, 'a');
      if (q > 0.35 || (q > 0 && contact(t, 'a').ahead < 0.1)) {
        A.swing = 0.35; t.fault = 0;
        // a club coach, not a pro: middling pace, mostly inside the lines, now and then one into the net or long
        const miss = t.rand() < TENNIS.coachMiss + 0.015 * Math.min(t.rally, 8);
        strokeBall(t, 'a', miss ? 0.12 : clamp(q * (0.45 + t.rand() * 0.45), 0.25, 0.85), (t.rand() * 2 - 1) * 0.65);
      }
    }
  } else {
    // back to the middle of the baseline
    const dx = -A.x * 0.6, dz = -COURT.halfL - 0.8 - A.z, d = Math.hypot(dx, dz);
    if (d > 0.1) { const s = Math.min(d, TENNIS.aiRun * 0.6 * dt); A.x += (dx / d) * s; A.z += (dz / d) * s; }
  }
  return t;
}

/**
 * Where the player should stand to meet the ball: along its flight after the bounce (on their side, at a hittable
 * height), the first place they can reach in time running at `speed`, with the ball at their forehand (+x, `ideal`
 * away) and a little in front; or the nearest miss when none can be reached
 */
export function interceptPoint(t, speed) {
  const P = t.p, b = t.ball, h = 1 / 60;
  let { x, y, z, vx, vy, vz } = b, bounces = b.bounces, best = null, bestLag = Infinity;
  for (let i = 1; i < 240; i++) {
    vy -= TENNIS.g * h; x += vx * h; y += vy * h; z += vz * h;
    if (y <= COURT.ball) { y = COURT.ball; vy = -vy * TENNIS.bounce; vx *= TENNIS.roll; vz *= TENNIS.roll; if (++bounces > 1) break; }
    if (bounces < 1 || z < 1.5 || y < 0.35 || y > 1.9) continue;
    const sx = x - TENNIS.ideal, sz = clamp(z + 0.25, 1.2, COURT.halfL + 4);
    const lag = Math.hypot(sx - P.x, sz - P.z) / speed - i * h; // s late (> 0) or early
    if (lag <= 0) return { x: sx, z: sz };
    if (lag < bestLag) { bestLag = lag; best = { x: sx, z: sz }; }
  }
  return best;
}

/** Where the ball will be after its next bounce when it is about `z` along: a rough look ahead */
export function predictBall(b, z) {
  let { x, y, vx, vy } = b, zz = b.z, vz = b.vz, bounces = b.bounces;
  for (let i = 0; i < 300; i++) {
    const h = 1 / 60;
    vy -= TENNIS.g * h; x += vx * h; y += vy * h; zz += vz * h;
    if (y <= COURT.ball) { y = COURT.ball; vy = -vy * TENNIS.bounce; vx *= TENNIS.roll; vz *= TENNIS.roll; bounces++; }
    if (bounces >= 1 && y > 0.5 && y < 1.4 && vy < 0) return { x, z: zz };
    if ((vz < 0 && zz < z) || (vz > 0 && zz > z)) { if (bounces >= 1) return { x, z: zz }; }
  }
  return { x, z: zz };
}

/** Where the ball comes down next (its next bounce), for the marker on the court; null when it isn't flying */
export function nextBounce(b) {
  if (!b.live) return null;
  let { x, y, z, vx, vy, vz } = b;
  for (let i = 0; i < 240; i++) {
    const h = 1 / 60;
    vy -= TENNIS.g * h; x += vx * h; y += vy * h; z += vz * h;
    if (y <= COURT.ball) return { x, z, t: i * h };
  }
  return null;
}

export const tennisScore = (t) => {
  if (!t) return 0;
  const { p, a } = t.score;
  if (t.winner === 'p') return Math.max(400, 1000 - 80 * a);
  return Math.min(300, 50 * p);
};

export const TENNIS_MISSION = {
  id: 'tennis-hall',
  title: 'Tiebreak in the Färbi tennis hall',
  intro: 'The coach of the tennis club challenges you to a tiebreak in the Sporthalle Färbi: first to seven points, two clear. Your legs find the ball on their own (the yellow ring: where it comes down); press Space, click or tap Hit as it comes, the swing waits for it and goes when the ball is beside you. W A S D (the joystick) to run yourself, A/D held at the swing aims left or right. To serve: Space tosses the ball, Space again near the top hits it.',
  mode: 'person',
  season: null,
  time: 'midday',
  features: ['tennis'],
  scoreMode: LOCAL_SCORE_MODE,
  medals: { gold: 760, silver: 600, bronze: 400 },
  colour: '#c6e33b',
  icon: 'tennis',
  finish: 'Game, set … well, tiebreak. The coach shakes your hand at the net.',
  start: { ...FAERBI.start },
  props: [],
  createState() { return { game: null }; },
  score: (state) => tennisScore(state.game),
  summary(state) {
    const g = state.game;
    return g ? [msg('Tiebreak {p} : {a} · {aces} aces · {w} winners', 'Tiebreak {p} : {a} · {aces} Asse · {w} Winner', { p: g.score.p, a: g.score.a, aces: g.aces, w: g.winners })] : [];
  },
  objectives: [
    walkTo(FAERBI.door, 'Go into the Sporthalle Färbi', 'the tennis hall', 'zur Tennishalle'),
    {
      id: 'tiebreak',
      title: 'Play the tiebreak (first to 7)',
      allowModes: ['person'],
      check(ctx, state) {
        const g = state.game;
        if (!g) return { done: false, progress: 0, text: 'Warming up …', target: null, hint: null };
        return { done: g.done, progress: Math.max(g.score.p, g.score.a) / TENNIS.target, text: msg('You {p} : {a} Coach{serve}', (q) => `Du ${q.p} : ${q.a} Trainer${{ p: ' · dein Aufschlag', a: ' · Trainer schlägt auf' }[q.server] || ''}`,
          { p: g.score.p, a: g.score.a, serve: g.phase === 'serve' ? (g.server === 'p' ? ' · your serve' : ' · coach serves') : '', server: g.phase === 'serve' ? g.server : '' }), target: null, hint: 'Space / click as the ball comes: swing · A/D at the swing: aim' };
      }
    }
  ]
};

// =====================================================================================================================
// 7. The eau-là-là slide, against the clock
// =====================================================================================================================
// The eau-là-là (Promenade 90): the slide's tower beside the pool hall (js/landmark-buildings-data.js KONGRESS.slide).
// The ride: a tube of segments { len (m), curve (1/m, + to the left), slope (drop per m) } — the "Black Hole", longer
// than the helix seen from outside (most of it runs through the hall). The rider sits at angle θ in the tube (0 at the
// bottom, + up the outer wall of a bend): the bend pushes him up the wall to θeq = atan(v²κ/g); leaning (steer) holds
// him lower (a shorter line) or lets him climb. Too high on the wall rubs and brakes; flat across a bend is a jolt.
// (the start on the pool terrace, the slide's entrance by the pool: both clear of the hall's walls)
export const EAU = { stairs: { x: 103, z: -514, r: 2.6 }, start: { x: 95, z: -507, heading: 2.29 }, slide: { x: 119.5, z: -515.5 } };
export const SLIDE = {
  tube: 0.65, g: 9.81, mu: 0.035, drag: 0.012,
  lean: 0.35, // rad the rider's lean shifts θ (a key held: all of it)
  over: 1.3, // left alone, the rider's momentum carries him this much past θeq
  follow: 4, // 1/s: θ settles this fast
  rub: 14, // braking per rad² above θeq + rubFree
  rubFree: 0.08,
  jolt: 8, // braking per rad² below θeq − joltFree
  joltFree: 0.3,
  flip: 1.45, // rad: higher than this the rider flips (a big brake)
  // the lights in the tube: s (m) and where on the wall (rad, as θ); ridden over, the water jet behind it pushes. They lie
  // beside the ideal line, two of them high on the wall where it rubs: worth it or not is the rider's choice
  jet: 1.7, reach: 0.12,
  lights: [{ s: 17, a: 0.76 }, { s: 38, a: 0.19 }, { s: 53, a: -0.52 }, { s: 70, a: 0.7 }, { s: 82, a: -0.19 }, { s: 99, a: -0.54 }, { s: 111, a: -0.88 }, { s: 122, a: 0.34 }, { s: 138, a: -0.52 }, { s: 149, a: 0.19 }, { s: 164, a: 0.9 }, { s: 173, a: 0.56 }],
  segments: [
    { len: 8, curve: 0, slope: 0.22 },
    { len: 24, curve: 1 / 5, slope: 0.12 },
    { len: 10, curve: 0, slope: 0.16 },
    { len: 20, curve: -1 / 6, slope: 0.11 },
    { len: 14, curve: 1 / 4.5, slope: 0.12 },
    { len: 12, curve: 0, slope: 0.18 },
    { len: 26, curve: -1 / 5, slope: 0.1 },
    { len: 10, curve: 1 / 7, slope: 0.12 },
    { len: 18, curve: -1 / 4, slope: 0.13 },
    { len: 12, curve: 0, slope: 0.2 },
    { len: 22, curve: 1 / 5.5, slope: 0.1 },
    { len: 8, curve: 0, slope: 0.06 }
  ]
};
export const slideLength = (segs = SLIDE.segments) => segs.reduce((a, s) => a + s.len, 0);
export function slideAt(s, segs = SLIDE.segments) {
  let acc = 0;
  for (let i = 0; i < segs.length; i++) {
    if (s < acc + segs[i].len || i === segs.length - 1) return { ...segs[i], i, along: s - acc };
    acc += segs[i].len;
  }
  return { ...segs[segs.length - 1], i: segs.length - 1, along: 0 };
}
/** The tube's centreline as points every `step` m: { x, y, z, heading } from (0, 0, 0) heading 0 (local frame) */
export function slideCenterline(step = 1, segs = SLIDE.segments) {
  const out = [];
  let x = 0, y = 0, z = 0, h = 0;
  const L = slideLength(segs);
  for (let s = 0; s <= L + 1e-6; s += step) {
    out.push({ x, y, z, heading: h, s });
    const seg = slideAt(s, segs);
    const run = step / Math.sqrt(1 + seg.slope * seg.slope);
    h += seg.curve * step;
    x += Math.sin(h) * run; z += Math.cos(h) * run; y -= seg.slope * run;
  }
  return out;
}

export const createRider = () => ({ s: 0, v: 1.2, theta: 0, t: 0, done: false, rubT: 0, joltT: 0, flips: 0, top: 0, next: 0, lit: 0, hits: [], litT: -9 });

/** The equilibrium angle on the wall for speed v in a bend of curvature κ (signed: + up the outer wall of a left bend) */
export const thetaEq = (v, curve) => Math.atan((v * v * curve) / SLIDE.g);

/** One step of the ride; steer −1..1 (positive: lean to the left, i.e. down the wall of a left bend's outer side) */
export function stepRider(r, steer, dt, segs = SLIDE.segments) {
  if (r.done) return r;
  r.t += dt;
  const seg = slideAt(r.s, segs);
  const eq = thetaEq(r.v, seg.curve);
  // leaning to the inside of the bend holds the rider lower: steer in the bend's direction lowers |θ|
  const target = eq * SLIDE.over - clamp(steer, -1, 1) * SLIDE.lean * (seg.curve === 0 ? 0.6 : 1);
  r.theta += (target - r.theta) * Math.min(1, dt * SLIDE.follow);
  const dev = (r.theta - eq) * Math.sign(seg.curve || 1);
  let brake = 0;
  if (seg.curve !== 0) {
    if (dev > SLIDE.rubFree) { brake += SLIDE.rub * (dev - SLIDE.rubFree) ** 2 * r.v; r.rubT += dt; }
    if (dev < -SLIDE.joltFree && steer * seg.curve > 0) { brake += SLIDE.jolt * (-dev - SLIDE.joltFree) ** 2 * r.v; r.joltT += dt; } // (leant too far in: the bumps of the inner wall)
  } else if (Math.abs(r.theta) > 0.6) brake += 0.5 * (Math.abs(r.theta) - 0.6) * r.v;
  if (Math.abs(r.theta) > SLIDE.flip) { brake += 3 * r.v; r.flips += dt; }
  const slope = seg.slope / Math.sqrt(1 + seg.slope * seg.slope);
  const normal = Math.hypot(SLIDE.g, r.v * r.v * seg.curve); // (the bend presses the rider into the tube)
  const acc = SLIDE.g * slope - SLIDE.mu * normal - SLIDE.drag * r.v * r.v - brake;
  r.v = Math.max(0.6, r.v + acc * dt);
  r.top = Math.max(r.top, r.v);
  // the line: high on the outer wall is longer than the centreline (radius R + tube·sin θ)
  const k = seg.curve;
  const lineFactor = k !== 0 ? 1 + Math.abs(k) * SLIDE.tube * Math.sin(Math.abs(r.theta)) * Math.sign(r.theta * k) : 1;
  r.s += (r.v * dt) / Math.max(0.6, lineFactor);
  const light = segs === SLIDE.segments ? SLIDE.lights[r.next] : null;
  if (light && r.s >= light.s) {
    const on = Math.abs(r.theta - light.a) <= SLIDE.reach;
    r.hits.push(on); r.next++;
    if (on) { r.v += SLIDE.jet; r.lit++; r.litT = r.t; }
  }
  if (r.s >= slideLength(segs)) { r.s = slideLength(segs); r.done = true; }
  return r;
}

/** A good rider: leans just enough to stay a little below the equilibrium */
export function idealSteer(r, segs = SLIDE.segments) {
  const seg = slideAt(r.s, segs);
  if (seg.curve === 0) return clamp(r.theta * 2, -1, 1);
  const eq = thetaEq(r.v, seg.curve);
  return clamp((eq * (SLIDE.over - 1) + 0.04 * Math.sign(seg.curve)) / SLIDE.lean, -1, 1);
}

/** A rider who goes for the lights: early enough over to the next one, on the ideal line between them */
export function lightSteer(r, ahead = 4) {
  const l = SLIDE.lights[r.next], seg = slideAt(r.s);
  if (!l || l.s - r.s > ahead || l.s < r.s) return idealSteer(r);
  const at = slideAt(l.s), curve = seg.curve;
  if (Math.sign(at.curve) !== Math.sign(curve) && l.s - r.s > 2.5) return idealSteer(r);
  return clamp((thetaEq(r.v, curve) * SLIDE.over - l.a) / (SLIDE.lean * (curve === 0 ? 0.6 : 1)), -1, 1);
}

export const WATERSLIDE_MISSION = {
  id: 'waterslide-race',
  rules: 2, board: 'waterslide-race-2',
  title: 'Slide race at the eau-là-là',
  intro: 'The eau-là-là\'s slide against the clock. Climb the tower and go: in the bends the speed pushes you up the wall; lean with A / D (← / →, or the joystick) to hold the ideal line just below that. Too high on the wall rubs and brakes, too low jolts you. Ride over the lights in the tube and the jet behind them pushes you on; two of them lie high up. Splash down in the pool as fast as you can.',
  mode: 'person',
  season: 'summer',
  time: 'midday',
  features: ['waterslide'],
  bonusMs: 38000,
  medals: { gold: 38000, silver: 41000, bronze: 48000 }, // (some 7 s with the fall into the pool, up to the start; gold wants the lights, the ideal line alone is silver, no steering bronze)
  colour: '#2fd0e0',
  icon: 'slide',
  finish: 'Splash! Into the pool at full speed.',
  start: { ...EAU.start },
  props: [],
  createState() { return { rider: null }; },
  summary(state) {
    const r = state.rider;
    return r ? [msg('{l} of {n} lights · top speed {v} km/h · on the wall {a} s · jolts {b} s', '{l} von {n} Lichtern · Höchsttempo {v} km/h · an der Wand {a} s · Schläge {b} s', { l: r.lit, n: SLIDE.lights.length, v: (r.top * 3.6).toFixed(0), a: r.rubT.toFixed(1), b: r.joltT.toFixed(1) })] : [];
  },
  objectives: [
    walkTo(EAU.stairs, 'Up the slide tower', 'the slide tower', 'zum Rutschbahnturm'),
    {
      id: 'slide',
      title: 'Slide down!',
      allowModes: ['person'],
      check(ctx, state) {
        const r = state.rider;
        if (!r) return { done: false, progress: 0, text: 'Sit down at the top …', target: null, hint: null };
        return { done: r.done && r.landed !== false, progress: r.s / slideLength(), text: msg('{v} km/h · {d} to the pool', '{v} km/h · noch {d} bis zum Becken', { v: (r.v * 3.6).toFixed(0), d: fmtDist(slideLength() - r.s) }), target: null, hint: msg('Lean into the bends (A / D)', 'Lehn dich in die Kurven (A / D)') };
      }
    }
  ]
};

// =====================================================================================================================
// 8. Paint a Kirchner
// =====================================================================================================================
// Ernst Ludwig Kirchner lived in Davos from 1917 to his death in 1938 and painted its mountains and villages in strong,
// flat colours with black outlines. The Kirchner Museum (Promenade 82, Davos Platz; js/city-config.js teleport
// 'kirchner'): an easel on the forecourt facing the valley. The painting is judged on a coarse grid: its colours against
// a posterised template of the view (the renderer's picture mapped to the palette), how much strong colour it has, and
// whether the template's edges got a black contour. (Only the palette and the style: no artwork is reproduced.)
export const KIRCHNER = {
  easel: { x: -231.4, z: -504.8, r: 2.4 },
  start: { x: -235.6, z: -511.8, heading: 0.7 },
  view: { heading: -0.3, pitch: 0.02, height: 22 }, // the view from above the museum: down the valley to the south, the Jakobshorn on the left, the Schatzalp side on the right
  length: 180,
  grid: [24, 16],
  points: { likeness: 600, colour: 200, contour: 200 }
};
export const KIRCHNER_PALETTE = [
  { id: 'ultramarine', name: 'Ultramarine', hex: '#1f3fbf', family: 'blue' },
  { id: 'cobalt', name: 'Cobalt', hex: '#2f86d6', family: 'blue' },
  { id: 'emerald', name: 'Emerald', hex: '#13a36b', family: 'green' },
  { id: 'vermilion', name: 'Vermilion', hex: '#e2401f', family: 'red' },
  { id: 'pink', name: 'Pink', hex: '#ef7fb4', family: 'red' },
  { id: 'yellow', name: 'Yellow', hex: '#f5cf1d', family: 'warm' },
  { id: 'violet', name: 'Violet', hex: '#7a3fa6', family: 'dark' },
  { id: 'black', name: 'Black', hex: '#141014', family: 'dark' }
];
const hexRgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export const PALETTE_RGB = KIRCHNER_PALETTE.map((p) => hexRgb(p.hex));

/** RGB (0-255) → HSV (h 0-360, s and v 0-1) */
export function rgbToHsv(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d > 1e-6) h = mx === r ? 60 * (((g - b) / d) % 6) : mx === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4);
  if (h < 0) h += 360;
  return { h, s: mx > 0 ? d / mx : 0, v: mx };
}

/** A pixel of the view (the renderer's picture) as Kirchner might paint it: the palette index (stylised: the sky
 *  ultramarine / cobalt, the meadows and woods emerald, the shadows violet, the light yellow / pink, roofs vermilion) */
export function kirchnerIndex(r, g, b) {
  const { h, s, v } = rgbToHsv(r, g, b);
  if (v < 0.08) return 7; // black
  if (h >= 70 && h < 190 && s > 0.2 && v >= 0.12) return v > 0.75 && h < 95 ? 5 : 2; // the woods, dark as they are: emerald
  if (v < 0.25) return 6; // violet shadow
  if (s < 0.14) return v > 0.82 ? 4 : v > 0.55 ? 1 : 6; // snow and cloud pink, grey cobalt, dark violet
  if (h >= 190 && h < 255) return v > 0.7 ? 1 : 0;
  if (h >= 255 && h < 320) return 6;
  if (h >= 70 && h < 190) return v > 0.75 && h < 95 ? 5 : 2;
  if (h >= 40 && h < 70) return 5;
  if (h >= 320 || h < 15) return v > 0.75 && s < 0.5 ? 4 : 3;
  return v > 0.65 ? 5 : 3; // 15-40: orange: yellow in the light, vermilion else
}

/** The nearest palette colour of a painted pixel (the painting only has palette colours, blended at the edges) */
export function nearestPalette(r, g, b) {
  let best = 0, bd = Infinity;
  PALETTE_RGB.forEach(([pr, pg, pb], i) => { const d = (pr - r) ** 2 + (pg - g) ** 2 + (pb - b) ** 2; if (d < bd) { bd = d; best = i; } });
  return best;
}

/** How alike two palette colours are: 1 the same, 0.5 the same family, 0 else */
export function paletteMatch(a, b) {
  if (a < 0 || b < 0) return 0;
  if (a === b) return 1;
  return KIRCHNER_PALETTE[a].family === KIRCHNER_PALETTE[b].family ? 0.5 : 0;
}

/**
 * Scores a painting: `template` and `painted` are { cells: Int8Array (palette index a cell, −1 empty), edges:
 * Uint8Array (1: an edge / a black contour in the cell) } on the same grid. Returns { likeness, colour, contour,
 * coverage (0-1 each), points }
 */
export function scorePainting(template, painted) {
  const n = template.cells.length;
  let like = 0, filled = 0, strong = 0, edgeCells = 0, contoured = 0;
  for (let i = 0; i < n; i++) {
    const p = painted.cells[i];
    if (p >= 0) { filled++; if (p !== 7) strong++; }
    like += paletteMatch(template.cells[i], p);
    if (template.edges[i]) { edgeCells++; if (painted.edges[i] || p === 7) contoured++; }
  }
  const coverage = filled / n;
  const likeness = like / n;
  const colour = filled ? (strong / filled) * coverage : 0;
  const contour = edgeCells ? Math.min(1, (contoured / edgeCells) * 1.25) : 0;
  // (contours drawn over an empty canvas earn nothing: the outlines count with the painting under them)
  const P = KIRCHNER.points;
  const points = Math.round(P.likeness * likeness + P.colour * colour + P.contour * contour * Math.min(1, coverage * 1.5));
  return { likeness, colour, contour, coverage, points };
}

/** The template's edges: a cell is an edge when its colour differs from its right or lower neighbour's family */
export function templateEdges(cells, cols, rows) {
  const e = new Uint8Array(cells.length);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const i = y * cols + x, c = cells[i];
    if (x + 1 < cols && paletteMatch(c, cells[i + 1]) < 1 && KIRCHNER_PALETTE[c].family !== KIRCHNER_PALETTE[cells[i + 1]].family) e[i] = 1;
    if (y + 1 < rows && KIRCHNER_PALETTE[c].family !== KIRCHNER_PALETTE[cells[i + cols]].family) e[i] = 1;
  }
  return e;
}

/** The dominant value of each grid cell of an index image (w × h, values −1..7) */
export function gridMode(img, w, h, cols, rows, { ignore = -1 } = {}) {
  const out = new Int8Array(cols * rows).fill(-1);
  const counts = new Uint32Array(9);
  for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < cols; cx++) {
    counts.fill(0);
    const x0 = Math.floor((cx * w) / cols), x1 = Math.floor(((cx + 1) * w) / cols), y0 = Math.floor((cy * h) / rows), y1 = Math.floor(((cy + 1) * h) / rows);
    let total = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const v = img[y * w + x]; counts[v + 1]++; total++; }
    let best = -1, bc = 0;
    for (let v = 0; v < 8; v++) if (counts[v + 1] > bc) { bc = counts[v + 1]; best = v; }
    // a cell counts as painted once a quarter of it is
    out[cy * cols + cx] = bc >= Math.max(1, total * 0.25) || ignore !== -1 ? best : -1;
  }
  return out;
}

export const KIRCHNER_MISSION = {
  id: 'paint-kirchner',
  title: 'Paint a Kirchner',
  intro: 'Ernst Ludwig Kirchner painted Davos in blazing colours: blue mountains, green slopes, pink snow, black outlines. Set up the easel in front of the Kirchner Museum and paint the view in his palette: pick a colour and a brush and paint with the mouse or a finger, outline with black. "Template" lays a posterised version of the view over the canvas. Three minutes; the likeness, the strong colours and the contours count. Your picture can be saved.',
  mode: 'person',
  season: 'summer',
  time: 'midday', // (at golden hour the valley lies in the mountains' shade and has no colours to paint)
  features: ['kirchner'],
  scoreMode: LOCAL_SCORE_MODE,
  medals: { gold: 620, silver: 450, bronze: 280 },
  colour: '#e2401f',
  icon: 'brush',
  finish: 'The paint is still wet: an expressionist view of Davos.',
  start: { ...KIRCHNER.start },
  props: [],
  createState() { return { paint: null }; },
  score: (state) => state.paint?.result?.points ?? 0,
  summary(state) {
    const r = state.paint?.result;
    return r ? [msg('Likeness {a} % · colour {b} % · contours {c} %', 'Ähnlichkeit {a} % · Farbe {b} % · Konturen {c} %', { a: Math.round(r.likeness * 100), b: Math.round(r.colour * 100), c: Math.round(r.contour * 100) })] : [];
  },
  objectives: [
    walkTo(KIRCHNER.easel, 'Go to the easel at the Kirchner Museum', 'the easel', 'zur Staffelei'),
    {
      id: 'paint',
      title: 'Paint the view (3 min)',
      allowModes: ['person'],
      check(ctx, state) {
        const p = state.paint;
        if (!p) return { done: false, progress: 0, text: 'Setting up the easel …', target: null, hint: null };
        return { done: !!p.result, progress: Math.min(1, p.t / KIRCHNER.length), text: p.result ? 'Finished' : msg('{clock} left', 'noch {clock}', { clock: fmtClock(KIRCHNER.length - p.t) }), target: null, hint: 'Paint with the mouse / a finger · Done when you are happy' };
      }
    }
  ]
};

export const LOCAL_MISSIONS = [BEER_MISSION, GIPFELI_MISSION, RACLETTE_MISSION, TENNIS_MISSION, WATERSLIDE_MISSION, KIRCHNER_MISSION];
