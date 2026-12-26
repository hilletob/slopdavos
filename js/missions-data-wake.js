import { msg } from './messages.js';
import { DOCK } from './lake-sport-data.js';
import { chainWorth, createWakeRider, stepWake } from './wake-ride.js';

// js/missions-data-wake.js
// The contest of the Wake Weeks in the Salezerbucht (js/event-wakeweeks.js has the place, js/missions-wake.js the runtime). The rules,
// without three.js: two runs on the cable of four lengths each, the better one counts (js/wake-ride.js: how one rides, what a trick is
// worth, the chain that is banked at the turn). Five from the club ride as well; what they reach and the medals are set by the bots
// of tests/wake-ride.test.mjs. Contests are held on such cables; that there is one at the Davos Wake Weeks is the game's own idea.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const WAKE_CONTEST = { runs: 2, lengths: 4, showS: 4, setS: 20 };
/** The others: what their two runs come to */
export const WAKE_RIVALS = [
  { name: 'Livia', runs: [11900, 15600] }, { name: 'Nico', runs: [12700, 9200] }, { name: 'Andrin', runs: [6400, 10300] }, { name: 'Selina', runs: [7900, 7100] }, { name: 'Flurin', runs: [3800, 5200] }
];
export const WAKE_MEDALS = { gold: 13500, silver: 8500, bronze: 4000 };

export const createWakeContest = () => ({ phase: 'ride', run: 0, T: 0, rider: contestant(), results: [], best: 0, place: 0, falls: 0, tricks: 0, bestTrick: 0, bestChain: 0, events: [], done: false });
function contestant() { const r = createWakeRider(); r.of = WAKE_CONTEST.lengths; return r; }
/** The best so far of a rival after `n` runs of theirs */
export const rivalBest = (r, n) => Math.max(0, ...r.runs.slice(0, n));
export const standings = (g) => WAKE_RIVALS.map((r) => ({ name: r.name, points: rivalBest(r, Math.min(g.results.length + (g.phase === 'ride' ? 1 : 0), WAKE_CONTEST.runs)) })).concat({ me: true, points: g.best }).sort((a, b) => b.points - a.points);
const points = (g) => Math.max(g.best, g.phase === 'ride' ? g.rider.total : 0);
export { points as contestPoints };

export function stepWakeContest(g, input, dt) {
  if (g.done) return g;
  g.T += dt;
  if (g.phase === 'ride') {
    const r = g.rider;
    stepWake(r, r.mode === 'dock' && g.T > WAKE_CONTEST.setS ? { ...input, act: true } : input, dt); // (somebody waits: off with you)
    for (const e of r.events.splice(0)) g.events.push(e);
    if (r.mode === 'done' && r.T > 1.4) {
      const before = g.best;
      g.results.push(r.total); g.best = Math.max(g.best, r.total); g.falls += r.falls; g.tricks += r.tricks; g.bestTrick = Math.max(g.bestTrick, r.best); g.bestChain = Math.max(g.bestChain, r.bestChain);
      g.phase = 'show'; g.T = 0; g.place = 1 + standings(g).findIndex((q) => q.me);
      g.events.push({ kind: 'result', points: r.total, better: r.total > before, run: g.run + 1, place: g.place });
    }
  } else if (g.T > WAKE_CONTEST.showS || (g.T > 1 && input.act)) {
    if (g.results.length >= WAKE_CONTEST.runs) { g.phase = 'done'; g.done = true; g.events.push({ kind: 'final', place: g.place }); } else { g.run++; g.rider = contestant(); g.phase = 'ride'; g.T = 0; g.events.push({ kind: 'next' }); }
  }
  return g;
}

const HINT = {
  dock: 'The operator is ready: start when you are', ride: 'Cut out to the side, hold the jump and let go: a loaded rope throws you high', kicker: 'Kicker: hold the jump, let go at the lip', air: 'Spin to the sides, roll forward and back. Land pointing along',
  rail: 'Hold the balance with the sides · back: board across', swim: 'The handle is on its way', turn: 'The chain is banked, the cable turns round', done: 'Let go and glide out', show: 'The next run in a moment'
};
export const wakeDoing = (g) => (g.phase !== 'ride' ? 'show' : g.rider.onKicker ? 'kicker' : g.rider.mode === 'start' ? 'ride' : g.rider.mode);
const step = (id, title, passed) => ({
  id, title,
  check(_ctx, state) {
    const g = state.game, r = g.rider;
    return { done: g.done || passed(g), progress: clamp((g.results.length + (g.phase === 'ride' ? r.passes / WAKE_CONTEST.lengths : 0)) / WAKE_CONTEST.runs, 0, 1), target: null, hint: HINT[wakeDoing(g)],
      text: msg('Run {r} of {n} · length {l} of {m} · chain {c}', 'Lauf {r} von {n} · Länge {l} von {m} · Kette {c}', { r: g.run + 1, n: WAKE_CONTEST.runs, l: Math.min(r.passes + 1, WAKE_CONTEST.lengths), m: WAKE_CONTEST.lengths, c: chainWorth(r) }) };
  }
});
export const WAKE_MISSION = {
  id: 'wake-weeks', rules: 1, board: 'wake-weeks-1',
  title: 'Contest at the Wake Weeks',
  intro: 'The cable hums across the Salezerbucht, two hundred people sit on the bank, and you are on the start list. Two runs of four lengths, the better one counts. Cut out to the side to load the rope, hold Space and let go to jump; off the kicker let go right at its lip. In the air the sides spin you, forward and back roll, Space grabs. On the obstacles hold the balance with the sides, and pull back to slide across. Every different trick raises the multiplier of your chain, and the chain is banked at the turn. Fall before it, and it is gone.',
  mode: 'person', season: 'summer', event: 'wakeweeks', time: 'midday', features: ['cable'],
  scoreMode: true, scoreUnit: 'pts', score: (state) => points(state.game),
  medals: WAKE_MEDALS, colour: '#1595b8', icon: 'slide',
  finish: 'The operator slaps your wet shoulder, somebody hands you a towel and a slice of pizza. The cable hums on: the next one is already sitting on the dock.',
  start: { x: DOCK.x - Math.sin(DOCK.yaw) * 0.4, z: DOCK.z - Math.cos(DOCK.yaw) * 0.4, heading: DOCK.yaw }, props: [],
  createState() { return { game: createWakeContest(), input: { steer: 0, y: 0, act: false } }; },
  update(ctx, state) {
    if (ctx.mode !== 'person' || !(ctx.t > 0)) return;
    let left = Math.min(ctx.dt || 0, 0.1);
    while (left > 1e-6) { const h = Math.min(1 / 90, left); stepWakeContest(state.game, state.input, h); left -= h; }
  },
  summary(state) {
    const g = state.game;
    return [
      msg('Place {p} of {n} · runs: {r}', 'Rang {p} von {n} · Läufe: {r}', { p: g.place || '–', n: WAKE_RIVALS.length + 1, r: g.results.join(' / ') || '–' }),
      msg('{t} tricks, the best worth {b} · best chain {c} · {f} falls', '{t} Tricks, der beste mit {b} Punkten · beste Kette {c} · {f} Stürze', { t: g.tricks, b: g.bestTrick, c: g.bestChain, f: g.falls })
    ];
  },
  objectives: [step('first', 'The first run', (g) => g.results.length >= 1), step('second', 'The second run', () => false)]
};
export const WAKE_MISSIONS = [WAKE_MISSION];
