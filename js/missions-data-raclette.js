import { msg } from './messages.js';
import { createStreak, multiplier, raise } from './missions-data-snowwork.js';
import { seededRandom } from './missions-data-fun.js';

// js/missions-data-raclette.js
// Raclette at Käch (Gourmet Käch GmbH, Promenade 98, Davos Platz: OSM n5324586821, shop=cheese): the rules, three.js-free
// (js/missions-raclette.js is the runtime, tests/missions-counter.test.mjs plays them with bots). That the shop has a
// raclette counter with three half wheels is the game's invention.
//
//   the wheels    three half wheels, two places under the grill. Under it the face melts, each cheese at its own pace; beside
//                 it a melted face keeps for some seconds: what is ready early waits there
//   the knife     held down it goes over the face; the way it has gone is the portion: let go in the green
//   the guests    each wants one cheese, soft or crisp. Who comes together wants to eat together: the last plate soon after the
//                 first pays for the whole party
//   the crust     after four plates a wheel's rind stands over its face: the knife taken right through a crisp face lifts it off,
//                 "la religieuse", and the whole counter is patient again
// RACLETTE has every number.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const fmtDist = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.max(0, Math.round(m))} m`);
const fmtClock = (s) => { const v = Math.max(0, Math.ceil(s)); return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`; };

export const KAECH = { door: { x: 326.0, z: -664.9, r: 2.2 }, start: { x: 322.6, z: -669.0, heading: 0.69 } };
/** The three cheeses: how fast the face melts (a second under the grill) */
export const CHEESES = [
  { id: 'plain', name: 'Plain', rate: 0.115, colour: '#f3cf62' },
  { id: 'pepper', name: 'Pepper', rate: 0.14, colour: '#5d6b3a' },
  { id: 'smoked', name: 'Smoked', rate: 0.165, colour: '#a8622a' }
];
export const RACLETTE = {
  length: 120, doors: 106, last: 14, // s of service; no new guests after `doors`; what is still waiting gets `last` s more
  slots: 2, cool: 0.018, keep: 0.4, fresh: 0.1, // a face beside the grill loses this a second, down to `keep`; the new face
  soft: [0.5, 0.72], crisp: [0.78, 0.95], cold: 0.42, burnt: 1.05, middle: 0.55, // (the share of a window that is perfect)
  stroke: 0.95, portion: [0.5, 0.76], tiny: 0.18, through: 0.95, // s of the knife's way over a face; the green
  places: 4, patience: 25, gap: [6.6, 4], first: 0.8, walk: 1.5, // guests at the counter; s
  parties: [1, 1, 2, 1, 2, 2, 1, 3, 2, 1, 3, 2, 3, 2, 4],
  together: 9, // s between a party's first and its last plate
  crust: 4,
  points: { plate: 40, perfect: 70, near: 15, green: 1, small: 0.6, big: 0.8, tip: 20, party: 35, crust: 90, left: -30, burnt: -20 }
};

/** What a face at melt `m` is: 'cold' | 'warm' | 'soft' | 'between' | 'crisp' | 'dark' | 'burnt' */
export function meltOf(m, R = RACLETTE) {
  if (m >= R.burnt) return 'burnt';
  if (m > R.crisp[1]) return 'dark';
  if (m >= R.crisp[0]) return 'crisp';
  if (m > R.soft[1]) return 'between';
  if (m >= R.soft[0]) return 'soft';
  return m >= R.cold ? 'warm' : 'cold';
}
/** How right a face is for an order (0 not at all, 1 good, 2 perfect: the middle of its window) */
export function rightness(m, want, R = RACLETTE) {
  const [a, b] = R[want], c = (a + b) / 2, h = (b - a) / 2;
  if (m < a || m > b) return 0;
  return Math.abs(m - c) <= h * R.middle ? 2 : 1;
}
export const portionOf = (s, R = RACLETTE) => (s < R.portion[0] ? 'small' : s > R.portion[1] ? 'big' : 'green');

export function createCounter(seed = 7) {
  return {
    t: 0, rand: seededRandom(seed), points: 0, streak: createStreak(5, 1e9),
    wheels: CHEESES.map((c, i) => ({ i, id: c.id, melt: i < 2 ? 0.3 : RACLETTE.fresh, slot: i < 2 ? i : -1, plates: 0, smoke: 0 })),
    at: 0, knife: null, guests: [], parties: 0, nextParty: RACLETTE.first, ids: 0,
    plates: 0, perfect: 0, near: 0, left: 0, burnt: 0, together: 0, crusts: 0, done: false, events: []
  };
}
export const waiting = (g) => g.guests.filter((q) => q.state === 'wait');
const drop = (g) => { g.streak.level = Math.max(0, Math.floor(g.streak.level) - 1); };
const earn = (g, n) => { const got = Math.round(n * multiplier(g.streak)); g.points += got; return got; };

function newParty(g, R) {
  const free = [...Array(R.places).keys()].filter((p) => !g.guests.some((q) => q.place === p && q.state !== 'gone' && q.state !== 'leave'));
  const size = R.parties[g.parties % R.parties.length];
  if (free.length < size) return false;
  // (neighbours, if there is room for that)
  let from = 0;
  for (let i = 0; i + size <= free.length; i++) if (free[i + size - 1] - free[i] === size - 1) { from = i; break; }
  const party = { id: ++g.parties, size, served: 0, firstT: 0 };
  let was = -1;
  for (let i = 0; i < size; i++) {
    let c = Math.floor(g.rand() * 3);
    if (size > 1 && c === was && g.rand() < 0.75) c = (c + 1) % 3;
    was = c;
    g.guests.push({ id: ++g.ids, place: free[from + i], party, cheese: c, want: g.rand() < 0.42 ? 'crisp' : 'soft', state: 'come', t: -i * 0.35, wait: 0, got: null });
  }
  g.events.push({ kind: 'come', size });
  return true;
}

/** Beside the grill or under it (only two places) */
export function swing(g, i = g.at) {
  const w = g.wheels[i];
  if (!w || g.done || g.knife?.i === i) return false;
  if (w.slot >= 0) { w.slot = -1; g.events.push({ kind: 'out', i }); return true; }
  const used = g.wheels.map((q) => q.slot), slot = [0, 1].find((s) => !used.includes(s));
  if (slot === undefined) { g.events.push({ kind: 'full', i }); return false; }
  w.slot = slot;
  g.events.push({ kind: 'in', i });
  return true;
}
export function choose(g, i) { if (!g.done && !g.knife && g.wheels[i] && g.at !== i) { g.at = i; g.events.push({ kind: 'choose', i }); return true; } return false; }

/** Who gets the plate: the one it is right for and who has waited longest; else whoever wants this cheese */
export function guestFor(g, i, melt = g.wheels[i].melt) {
  let best = null, at = -1;
  for (const q of waiting(g)) {
    if (q.cheese !== i) continue;
    const v = (rightness(melt, q.want) ? 10 : 0) + q.wait / RACLETTE.patience;
    if (v > at) { at = v; best = q; }
  }
  return best;
}
/** The knife is set on the face of the wheel in front */
export function press(g, R = RACLETTE) {
  if (g.done || g.knife) return false;
  const w = g.wheels[g.at], kind = meltOf(w.melt, R);
  if (kind === 'cold') { g.events.push({ kind: 'cold', i: w.i }); return false; }
  g.knife = { i: w.i, s: 0, melt: w.melt };
  g.events.push({ kind: 'knife', i: w.i });
  return true;
}
/** ... and lifted off */
export function release(g, R = RACLETTE) {
  const k = g.knife;
  if (!k) return null;
  g.knife = null;
  const w = g.wheels[k.i], P = R.points, ev = (kind, o = {}) => { g.events.push({ kind, i: w.i, ...o }); return kind; };
  if (k.s < R.tiny) return null; // (only touched: nothing has gone)
  const kind = meltOf(k.melt, R), crust = w.plates >= R.crust && k.s >= R.through && kind === 'crisp';
  w.melt = R.fresh; w.smoke = 0;
  if (kind === 'burnt') { g.burnt++; g.points = Math.max(0, g.points + P.burnt); drop(g); return ev('waste', { n: -P.burnt }); }
  w.plates++;
  if (crust) {
    w.plates = 0; g.crusts++;
    for (const q of g.guests) q.wait = Math.max(0, q.wait - 9);
    raise(g.streak, 0.5);
    ev('crust', { got: earn(g, P.crust) });
  }
  const q = guestFor(g, w.i, k.melt);
  if (!q) return crust ? 'crust' : ev('spare');
  const r = rightness(k.melt, q.want, R), portion = crust ? 'green' : portionOf(k.s, R);
  q.state = 'eat'; q.t = 0; q.got = { r, portion };
  g.plates++;
  let got;
  if (!r) { g.near++; drop(g); got = earn(g, P.near); } else {
    if (r === 2 && portion === 'green') { g.perfect++; raise(g.streak, 0.34); } else if (portion === 'green') raise(g.streak, 0.17);
    got = earn(g, (r === 2 ? P.perfect : P.plate) * P[portion] + P.tip * (1 - q.wait / R.patience));
  }
  const p = q.party;
  p.served++;
  if (p.served === 1) p.firstT = g.t;
  ev('plate', { got, r, portion, id: q.id, place: q.place, want: q.want });
  if (p.size > 1 && p.served === p.size && g.t - p.firstT <= R.together) { g.together++; ev('together', { size: p.size, got: earn(g, P.party * p.size) }); }
  return 'plate';
}

/** One step; `hold`: the knife is held down */
export function stepCounter(g, dt, hold = false, R = RACLETTE) {
  if (g.done || dt <= 0) return g;
  g.t += dt;
  for (const w of g.wheels) {
    if (g.knife?.i === w.i) continue;
    if (w.slot >= 0) {
      const was = w.melt;
      w.melt = Math.min(1.25, w.melt + CHEESES[w.i].rate * dt);
      if (was < R.burnt && w.melt >= R.burnt) g.events.push({ kind: 'burning', i: w.i });
    } else if (w.melt > R.keep) w.melt = Math.max(R.keep, w.melt - R.cool * dt);
  }
  if (g.knife) { g.knife.s = Math.min(1, g.knife.s + dt / R.stroke); if (!hold || g.knife.s >= 1) release(g, R); }
  if (g.t < R.doors && (g.nextParty -= dt) <= 0) {
    if (newParty(g, R)) g.nextParty = (R.gap[0] + (R.gap[1] - R.gap[0]) * (g.t / R.doors)) * (0.6 + 0.4 * R.parties[(g.parties - 1) % R.parties.length]) * (0.9 + g.rand() * 0.2);
    else g.nextParty = 0.6;
  }
  for (const q of g.guests) {
    q.t += dt;
    if (q.state === 'come') { if (q.t >= R.walk) { q.state = 'wait'; q.t = 0; g.events.push({ kind: 'order', id: q.id }); } } else if (q.state === 'wait') {
      q.wait += dt;
      if (q.wait >= R.patience) { q.state = 'leave'; q.t = 0; g.left++; g.points = Math.max(0, g.points + R.points.left); drop(g); q.party.size--; g.events.push({ kind: 'left', id: q.id, n: -R.points.left }); }
    } else if (q.state === 'eat') { if (q.t > 1.7) { q.state = 'leave'; q.t = 0; } } else if (q.state === 'leave' && q.t > 3) q.state = 'gone';
  }
  if (g.guests.length > 24) g.guests = g.guests.filter((q) => q.state !== 'gone');
  if (g.t >= R.length + R.last || (g.t >= R.length && !g.guests.some((q) => q.state === 'come' || q.state === 'wait'))) { if (g.knife) release(g, R); g.done = true; g.events.push({ kind: 'closed' }); }
  return g;
}
export const counterPoints = (g) => (g ? Math.max(0, Math.round(g.points)) : 0);

export const RACLETTE_MISSION = {
  id: 'raclette-kaech',
  title: 'Raclette at Käch',
  rules: 2, board: 'raclette-kaech-2',
  get intro() { return msg('A full evening at the raclette counter of Gourmet Käch: three half wheels, two places under the grill, and every guest wants another cheese, soft or crisp. Choose a wheel (A, D or 1 to 3), swing it under the grill or beside it (E), hold Space to draw the knife over it and let go in the green. What is ready too early keeps for a few seconds beside the grill. Serve those who came together shortly after one another: a whole party pays extra. And after four plates take the knife right through a crisp face: the crust is the best part.', 'Ein voller Abend an der Raclette-Theke von Gourmet Käch: drei halbe Laibe, zwei Plätze unter dem Grill, und alle wollen einen anderen Käse, weich oder knusprig. Wähle einen Laib (A, D oder 1 bis 3), schwenk ihn unter den Grill oder daneben (E), halte die Leertaste, um das Messer darüberzuziehen, und lass im grünen Bereich los. Was zu früh fertig ist, hält sich neben dem Grill ein paar Sekunden. Bediene Leute, die zusammen gekommen sind, kurz nacheinander: Eine ganze Runde gibt Zuschlag. Und nach vier Tellern zieh das Messer ganz durch eine knusprige Fläche: Die Kruste ist das Beste daran.'); },
  mode: 'person',
  season: null,
  time: 'evening',
  features: ['raclette'],
  scoreMode: 'points',
  // (the bots of tests/helpers/counter-bots.mjs: a practised hand gold, a fair one silver, a slow one bronze)
  medals: { gold: 7500, silver: 4000, bronze: 1500 },
  colour: '#ffb627',
  icon: 'cheese',
  finish: 'The grill clicks as it cools. The last crust is yours.',
  start: { ...KAECH.start },
  interior: { door: KAECH.door },
  props: [],
  createState() { return { game: null }; },
  score: (state) => counterPoints(state.game),
  summary(state) {
    const g = state.game;
    return g ? [msg('{a} plates, {b} of them perfect · {c} parties served together · {d} crusts · {e} guests gone', '{a} Teller, {b} davon perfekt · {c} Tischrunden zusammen bedient · {d} Krusten · {e} Gäste gegangen',
      { a: g.plates, b: g.perfect, c: g.together, d: g.crusts, e: g.left })] : [];
  },
  objectives: [
    {
      id: 'enter', title: 'Go into Gourmet Käch',
      check(ctx) {
        const d = Math.hypot(ctx.x - KAECH.door.x, ctx.z - KAECH.door.z);
        return { done: d < KAECH.door.r, progress: null, text: msg('{d} to {where}', '{d} bis {to}', { d: fmtDist(d), where: 'Käch', to: 'Käch' }), target: { ...KAECH.door, style: 'plain' }, hint: null };
      }
    },
    {
      id: 'serve', title: 'An evening at the counter', allowModes: ['person'],
      check(ctx, state) {
        const g = state.game;
        if (!g) return { done: false, progress: 0, text: 'The grill is heating up …', target: null, hint: null };
        const left = RACLETTE.length - g.t;
        return { done: g.done, progress: clamp(g.t / RACLETTE.length, 0, 1), text: left > 0 ? msg('{n} plates · {clock}', '{n} Teller · {clock}', { n: g.plates, clock: fmtClock(left) }) : msg('{n} plates · last orders', '{n} Teller · letzte Bestellungen', { n: g.plates }), target: null, hint: null };
      }
    }
  ]
};
