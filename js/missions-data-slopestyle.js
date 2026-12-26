import { msg } from './messages.js';
import { JATZ_PARK, parkFrame, placeOf } from './snow-park-data.js';
import { features, parkTrick } from './snow-park-ride.js';

// js/missions-data-slopestyle.js
// The slopestyle in the JatzPark: down the park's line (js/snow-park-data.js JATZ_PARK) over two pairs of rails and three kickers,
// two runs, the better one counts. Every obstacle scores once a run; a trick shown before in the same run is worth 60 % (the
// judges want to see something new), and five clean ones without a fall bring a bonus. Three.js-free; js/missions-snow.js has the
// runtime, js/snow-park-ride.js the rails.

export const SLOPESTYLE = { runs: 2, repeat: 0.6, flow: 25, backS: 4, off: 17 };
export const FEATURES = features(JATZ_PARK);

export const createRun = () => ({ tricks: FEATURES.map(() => null), bonus: 0, done: false });
export const runPoints = (run) => run.tricks.reduce((a, t) => a + (t?.points || 0), 0) + run.bonus;
export const bestRun = (state) => state.runs.reduce((a, r) => Math.max(a, runPoints(r)), 0);
const current = (state) => state.runs[state.runs.length - 1];

/** A landing scored into the run: the trick { index, points, name, quality, again (shown before in this run) } or null */
export function recordTrick(state, landing) {
  const run = current(state), t = !run.done && parkTrick(landing, [JATZ_PARK]);
  if (!t || t.index < 0 || run.tricks[t.index]) return null;
  const again = run.tricks.some((q) => q && q.points > 0 && q.name === t.name);
  const trick = { index: t.index, points: Math.round(t.points * (again ? SLOPESTYLE.repeat : 1)), name: t.name, quality: t.quality, again, fell: !!t.fell };
  run.tricks[t.index] = trick;
  return trick;
}
/** Over the line: the run is judged. The bonus it got, or null if it was over already */
export function finishRun(state) {
  const run = current(state);
  if (run.done) return null;
  run.done = true;
  if (run.tricks.every((t) => t && t.quality === 'clean' && t.points > 0)) run.bonus = SLOPESTYLE.flow;
  return run.bonus;
}

/** The obstacle ahead at u: its index, or -1 */
export const nextFeature = (u) => FEATURES.findIndex((f) => u < f.end);
const fmt = (m) => `${Math.max(0, Math.round(m))} m`;

export const SLOPESTYLE_MISSION = {
  id: 'slopestyle',
  title: 'Slopestyle in the JatzPark',
  intro: 'Two runs down the JatzPark, the better one counts. On the rails and boxes hold the balance with A/D; S turns the board across for more points, letting go of Space jumps off. Over the kickers spin with A/D, flip with W/S and hold Space to grab. Every obstacle scores once a run, a trick you have shown before is worth less, and five clean ones bring a bonus.',
  mode: 'person',
  season: 'winter',
  time: 'midday',
  features: ['board'],
  snowPark: JATZ_PARK, // (js/missions-snow.js: the rider on its snow and its rails)
  scoreMode: true,
  score: (state) => bestRun(state),
  bonusMs: 4 * 60 * 1000,
  medals: { gold: 260, silver: 170, bronze: 80 },
  colour: '#1fa2a6',
  icon: 'snowboard',
  finish: 'The JatzPark’s judges have added it up. The T-bar goes up again right beside.',
  get start() { return { ...placeOf(JATZ_PARK, 0), heading: JATZ_PARK.heading }; },
  props: [],
  createState() { return { runs: [createRun()], over: 0, u: 0, airborne: false, rail: false, note: null, penaltyMs: 0 }; },
  update() {},
  summary(state) { return state.runs.filter((r) => r.done).map((r, i) => msg('Run {n}: {pts} pts · {k} of {of} obstacles{b}', (p) => `Lauf ${p.n}: ${p.pts} Pkt. · ${p.k} von ${p.of} Hindernissen${p.b ? ' · Bonus' : ''}`, { n: i + 1, pts: runPoints(r), k: r.tricks.filter((t) => t?.points).length, of: FEATURES.length, b: r.bonus ? ' · bonus' : '' })); },
  objectives: Array.from({ length: SLOPESTYLE.runs }, (_, i) => ({
    id: `run${i + 1}`,
    title: `Run ${i + 1} of ${SLOPESTYLE.runs}`,
    titleText: () => msg('Run {n} of {of}', 'Lauf {n} von {of}', { n: i + 1, of: SLOPESTYLE.runs }),
    check(ctx, state) {
      const run = state.runs[i], { u } = parkFrame(JATZ_PARK, ctx.x, ctx.z), next = nextFeature(u), f = FEATURES[next], goal = f ? placeOf(JATZ_PARK, f.u, f.kind === 'rail' ? 0 : 0) : placeOf(JATZ_PARK, JATZ_PARK.finish);
      const pts = run ? runPoints(run) : 0;
      const text = f ? msg('{what} {n} of {of} in {d} · {pts} pts', '{what} {n} von {of} in {d} · {pts} Pkt.', { what: f.kind === 'rail' ? msg('Rails', 'Rails') : msg('Kicker', 'Kicker'), n: next + 1, of: FEATURES.length, d: fmt(f.u - u), pts })
        : msg('To the finish · {pts} pts', 'Ins Ziel · {pts} Pkt.', { pts });
      const hint = state.rail ? 'Balance with A/D · board across with S · let go of Space: jump off' : state.airborne ? 'Spin A/D · flip W/S · grab Space'
        : state.note || (f?.kind === 'rail' && f.u - u < 45 ? 'Straight up one of the two ramps: rail on the left, box on the right' : u < 25 ? 'Tuck (W) for speed' : null);
      return { done: state.over > i, progress: run ? run.tricks.filter(Boolean).length / FEATURES.length : 0, text, target: state.airborne || state.rail ? null : goal, hint };
    }
  }))
};
