import { msg } from './messages.js';
import { createStreak, multiplier, raise } from './missions-data-snowwork.js';
import { seededRandom } from './missions-data-fun.js';

// js/missions-data-exbar.js
// Flaming shots in the Ex Bar (Davos Platz; the door is the beer run's, js/missions-data-local.js BEER_STOPS): the rules,
// three.js-free (js/missions-exbar.js is the runtime, tests/missions-counter.test.mjs plays them with bots). The player
// stands behind the bar, at its end, the counter runs away from him, the guests stand along both its sides. That the bar has
// such a counter and slides its shots is the game's invention.
//
//   pour    hold: the glass fills, let go at the line; over the brim and the counter is wet, on which everything slides further
//   light   it burns from then on: the sooner it is with its guest, the better; too long and the glass cracks
//   slide   hold: the push swings up and down, the marks beside it are the guests who wait; let go. The glass runs along its
//           side of the counter and stops where it stops: with the one who ordered it, before him, or over the end
//   empties what has been drunk stands about for a while and stops the next glass on that side: far ones first
//   "ex!"   friends drink together: all their shots within a few seconds
// EXBAR has every number. d: metres along the counter from the player.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const fmtDist = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.max(0, Math.round(m))} m`);
const fmtClock = (s) => { const v = Math.max(0, Math.ceil(s)); return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`; };

export const DRINKS = [
  { id: 'cinnamon', name: 'Cinnamon', colour: '#e0452f' },
  { id: 'herbs', name: 'Herbs', colour: '#3fae5a' },
  { id: 'anise', name: 'Anise', colour: '#4aa3ff' }
];
export const EXBAR = {
  length: 110, doors: 98, last: 12,
  start: 0.3, end: 5.35, // m: where the glass is pushed off; the end of the counter, beyond it the glass falls
  // (the places along it: the side -1 left, 1 right; m from the player)
  spots: [{ side: -1, d: 1.55 }, { side: 1, d: 2.0 }, { side: -1, d: 2.65 }, { side: 1, d: 3.2 }, { side: -1, d: 3.8 }, { side: 1, d: 4.45 }],
  pour: 1.15, line: [0.76, 0.95], tiny: 0.12, // s to the brim; the green
  burn: 8, bright: 3.2, // s until the glass cracks; as quick as this and it still burns high
  push: 1.25, reach: [0.75, 5.95], slow: 2.15, // s of the push's way up; the metres it stands for; m/s² the counter brakes
  perfect: 0.13, good: 0.36, // m from the guest
  wet: 9, slick: 0.12, // s a spilt shot stays; so much further everything goes on it
  empty: 5.5, // s an empty glass stands about
  patience: 24, gap: [6.4, 3.9], first: 0.6, walk: 1.6, parties: [1, 1, 2, 1, 2, 1, 3, 2, 1, 2, 3, 2, 3, 2, 3],
  together: 8,
  points: { good: 40, perfect: 70, bright: 20, part: 0.6, party: 35, left: -30, lost: -20 }
};
/** The push (0..1) that carries a glass `d` metres on a dry counter, and back */
export const pushFor = (d, E = EXBAR) => clamp((d - E.reach[0]) / (E.reach[1] - E.reach[0]), 0, 1);
export const distOf = (p, E = EXBAR) => E.reach[0] + (E.reach[1] - E.reach[0]) * p;
/** Where the push stands `s` seconds after the hand was set to the glass: up, down, up */
export const pushAt = (s, E = EXBAR) => { const p = (s / E.push) % 2; return p < 1 ? p : 2 - p; };

export function createBar(seed = 11) {
  return {
    t: 0, rand: seededRandom(seed), points: 0, streak: createStreak(5, 1e9), drink: 0, side: -1,
    step: 'empty', // 'empty' | 'pour' | 'lit' | 'push'
    fill: 0, burn: 0, pushT: 0, glasses: [], guests: [], parties: 0, nextParty: EXBAR.first, ids: 0, wet: 0,
    served: 0, perfect: 0, lost: 0, left: 0, wrong: 0, toasts: 0, done: false, events: []
  };
}
export const barWaiting = (g) => g.guests.filter((q) => q.state === 'wait');
const drop = (g) => { g.streak.level = Math.max(0, Math.floor(g.streak.level) - 1); };
const earn = (g, n) => { const got = Math.round(n * multiplier(g.streak)); g.points += got; return got; };

function newParty(g, E) {
  const free = E.spots.map((_s, i) => i).filter((p) => !g.guests.some((q) => q.place === p && q.state !== 'gone' && q.state !== 'leave'));
  const size = E.parties[g.parties % E.parties.length];
  if (free.length < size) return false;
  const party = { id: ++g.parties, size, served: 0, firstT: 0 };
  // (friends like the same drink more often than not)
  const drink = Math.floor(g.rand() * 3);
  for (let i = 0; i < size; i++) {
    const place = free.splice(Math.floor(g.rand() * free.length), 1)[0];
    g.guests.push({ id: ++g.ids, place, party, drink: i && g.rand() < 0.45 ? (drink + 1 + Math.floor(g.rand() * 2)) % 3 : drink, state: 'come', t: -i * 0.3, wait: 0 });
  }
  g.events.push({ kind: 'come', size });
  return true;
}
export function chooseDrink(g, i) { if (g.step !== 'empty' || g.done || g.drink === i) return false; g.drink = ((i % 3) + 3) % 3; g.events.push({ kind: 'choose' }); return true; }
export function chooseSide(g, side) { if (g.done || g.step === 'push' || g.side === side) return false; g.side = side; g.events.push({ kind: 'side' }); return true; }
/** The hand goes down: the bottle tips, or the hand is set to the burning glass */
export function barPress(g) {
  if (g.done) return false;
  if (g.step === 'empty') { g.step = 'pour'; g.fill = 0; g.events.push({ kind: 'pour' }); return true; }
  if (g.step === 'lit') { g.step = 'push'; g.pushT = 0; return true; }
  return false;
}
/** ... and comes up: the shot is poured and lit, or it slides */
export function barRelease(g, E = EXBAR) {
  if (g.step === 'pour') {
    if (g.fill < E.tiny) { g.step = 'empty'; return null; }
    g.step = 'lit'; g.burn = 0; g.events.push({ kind: 'lit', full: g.fill >= E.line[0] });
    return 'lit';
  }
  if (g.step !== 'push') return null;
  const d = distOf(pushAt(g.pushT, E), E) * (g.wet > 0 ? 1 + E.slick : 1);
  g.glasses.push({ side: g.side, d: E.start, v: Math.sqrt(2 * E.slow * (d - E.start)), drink: g.drink, fill: g.fill, burn: g.burn, state: 'runs', t: 0 });
  g.step = 'empty'; g.fill = 0; g.burn = 0;
  g.events.push({ kind: 'slide' });
  return 'slide';
}
/** The guest a glass stands before: the one on its side within reach, best one who ordered this */
function guestAt(g, k, E) {
  let best = null, at = 1e9;
  for (const q of barWaiting(g)) { const s = E.spots[q.place]; if (s.side !== k.side) continue; const e = Math.abs(s.d - k.d) + (q.drink === k.drink ? 0 : 10); if (Math.abs(s.d - k.d) <= E.good && e < at) { at = e; best = q; } }
  return best;
}
function lands(g, k, E) {
  const P = E.points, q = guestAt(g, k, E);
  k.v = 0; k.t = 0;
  if (!q) { k.state = 'stray'; drop(g); g.lost++; g.events.push({ kind: 'stray', side: k.side, d: k.d }); return; }
  if (q.drink !== k.drink) { k.state = 'stray'; drop(g); g.wrong++; g.events.push({ kind: 'wrong', id: q.id }); return; }
  const e = Math.abs(E.spots[q.place].d - k.d), perfect = e <= E.perfect, full = k.fill >= E.line[0], bright = k.burn <= E.bright;
  k.state = 'drunk'; k.q = q; q.state = 'eat'; q.t = 0; q.wait = Math.min(q.wait, E.patience);
  g.served++;
  if (perfect) { g.perfect++; raise(g.streak, 0.34); } else raise(g.streak, 0.17);
  const got = earn(g, (perfect ? P.perfect : P.good) * (full ? 1 : P.part) + (bright ? P.bright : 0)), p = q.party;
  p.served++;
  if (p.served === 1) p.firstT = g.t;
  g.events.push({ kind: 'served', id: q.id, got, perfect, full, bright });
  if (p.size > 1 && p.served === p.size && g.t - p.firstT <= E.together) { g.toasts++; g.events.push({ kind: 'toast', size: p.size, party: p.id, got: earn(g, P.party * p.size) }); }
}

/** One step; `hold`: the hand is down */
export function stepBar(g, dt, hold = false, E = EXBAR) {
  if (g.done || dt <= 0) return g;
  g.t += dt; g.wet = Math.max(0, g.wet - dt);
  if (g.step === 'pour') {
    g.fill += dt / E.pour;
    if (g.fill >= 1) { g.step = 'empty'; g.fill = 0; g.wet = E.wet; drop(g); g.events.push({ kind: 'spilt' }); } else if (!hold) barRelease(g, E);
  } else if (g.step === 'lit' || g.step === 'push') {
    g.burn += dt;
    if (g.step === 'push') { g.pushT += dt; if (!hold) barRelease(g, E); }
    if (g.step !== 'empty' && g.burn >= E.burn) { g.step = 'empty'; g.fill = 0; g.burn = 0; g.lost++; drop(g); g.points = Math.max(0, g.points + E.points.lost); g.events.push({ kind: 'cracked', n: -E.points.lost }); }
  }
  for (const k of g.glasses) {
    k.t += dt;
    if (k.state === 'runs') {
      k.burn += dt;
      const was = k.d;
      k.v = Math.max(0, k.v - E.slow * dt); k.d += k.v * dt;
      const block = g.glasses.find((o) => o !== k && o.side === k.side && (o.state === 'stray' || o.state === 'drunk' && o.t > 0.9) && o.d - 0.09 >= was && o.d - 0.09 < k.d);
      if (block) { k.d = block.d - 0.09; k.v = 0; g.events.push({ kind: 'clink' }); }
      if (k.d > E.end) { k.state = 'falls'; k.t = 0; g.lost++; drop(g); g.points = Math.max(0, g.points + E.points.lost); g.events.push({ kind: 'falls', n: -E.points.lost }); } else if (k.v <= 0.001) lands(g, k, E);
    } else if (k.t > (k.state === 'falls' ? 1 : E.empty)) k.state = 'gone';
  }
  if (g.glasses.some((k) => k.state === 'gone')) g.glasses = g.glasses.filter((k) => k.state !== 'gone');
  if (g.t < E.doors && (g.nextParty -= dt) <= 0) {
    if (newParty(g, E)) g.nextParty = (E.gap[0] + (E.gap[1] - E.gap[0]) * (g.t / E.doors)) * (0.55 + 0.45 * E.parties[(g.parties - 1) % E.parties.length]) * (0.9 + g.rand() * 0.2);
    else g.nextParty = 0.6;
  }
  for (const q of g.guests) {
    q.t += dt;
    if (q.state === 'come') { if (q.t >= E.walk) { q.state = 'wait'; q.t = 0; g.events.push({ kind: 'order', id: q.id }); } } else if (q.state === 'wait') {
      q.wait += dt;
      if (q.wait >= E.patience) { q.state = 'leave'; q.t = 0; g.left++; q.party.size--; drop(g); g.points = Math.max(0, g.points + E.points.left); g.events.push({ kind: 'left', id: q.id, n: -E.points.left }); }
    } else if (q.state === 'eat') { if (q.t > 2.2) { q.state = 'leave'; q.t = 0; } } else if (q.state === 'leave' && q.t > 3) q.state = 'gone';
  }
  if (g.guests.length > 24) g.guests = g.guests.filter((q) => q.state !== 'gone');
  if (g.t >= E.length + E.last || (g.t >= E.length && !g.guests.some((q) => q.state === 'come' || q.state === 'wait') && !g.glasses.some((k) => k.state === 'runs'))) { g.done = true; g.events.push({ kind: 'closed' }); }
  return g;
}
export const barPoints = (g) => (g ? Math.max(0, Math.round(g.points)) : 0);

/** The mission, its door and start handed in by js/missions-data-gastro.js (the beer run's stop) */
export const barMission = ({ door, start }) => ({
  id: 'shots-ex-bar',
  title: 'Flaming shots in the Ex Bar',
  rules: 2, board: 'shots-ex-bar-2',
  intro: 'Tonight you stand behind the bar of the Ex Bar in Davos Platz, and everybody wants a flaming shot. Choose the bottle (1 to 3), hold Space to pour and let go at the line: it burns at once. Choose the side of the counter (A, D), hold Space again and let go when the push stands at your guest\'s mark: the glass slides down the counter to them. Empty glasses stand in the way for a while, so think about who comes first, and a spilt shot makes the counter slippery. Friends drink together: serve them within a few seconds of each other, and the whole bar shouts "ex!"',
  mode: 'person',
  season: null,
  time: 'midnight',
  features: ['exbar'],
  scoreMode: 'points',
  // (the bots of tests/helpers/counter-bots.mjs: a practised hand gold, a fair one silver, a slow one bronze)
  medals: { gold: 5000, silver: 2500, bronze: 900 },
  colour: '#2f6fd6',
  icon: 'flame',
  finish: 'Last orders. You wipe the counter, and it is as smooth as ever.',
  interior: { door },
  start: { ...start, heading: Math.atan2(door.x - start.x, door.z - start.z) },
  pin: { x: door.x, z: door.z },
  props: [],
  createState() { return { game: null }; },
  score: (state) => barPoints(state.game),
  summary(state) {
    const g = state.game;
    return g ? [msg('{a} shots served, {b} of them right to the hand · {c} toasts · {d} glasses lost · {e} guests gone', '{a} Shots serviert, {b} davon genau in die Hand · {c}-mal «Ex!» · {d} Gläser verloren · {e} Gäste gegangen',
      { a: g.served, b: g.perfect, c: g.toasts, d: g.lost, e: g.left })] : [];
  },
  objectives: [
    {
      id: 'enter', title: 'Go into the Ex Bar', allowModes: ['person'],
      check(ctx) {
        const d = Math.hypot(ctx.x - door.x, ctx.z - door.z);
        return { done: ctx.mode === 'person' && d < door.r, progress: null, text: msg('{d} to {where}', '{d} bis {to}', { d: fmtDist(d), where: 'the Ex Bar', to: 'zur Ex Bar' }), target: { ...door, style: 'plain' }, hint: null };
      }
    },
    {
      id: 'shots', title: 'A night behind the bar', allowModes: ['person'],
      check(ctx, state) {
        const g = state.game;
        if (!g) return { done: false, progress: 0, text: 'Behind the bar …', target: null, hint: null };
        const left = EXBAR.length - g.t;
        return { done: g.done, progress: clamp(g.t / EXBAR.length, 0, 1), text: left > 0 ? msg('{n} shots · {clock}', '{n} Shots · {clock}', { n: g.served, clock: fmtClock(left) }) : msg('{n} shots · last orders', '{n} Shots · letzte Bestellungen', { n: g.served }), target: null, hint: null };
      }
    }
  ]
});
