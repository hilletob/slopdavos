import { lineLength, pointAt, updateCheckpoints } from './missions-data-snow.js';
import { HORN_RUN, HORN_SLEDGE_ID } from './missions-data-sledge.js';
import { RIDE, aheadOf, archesOn, createLine, nearLine, placeOn } from './flow-line.js';
import { msg } from './messages.js';

// js/missions-data-rinerhorn.js
// The horn sledge race at the Rinerhorn: the sled run from the Jatzmeder through the forest towards Glaris (HORN_RUN, 2 km and 350 m of
// drop), prepared as a race run: snow walls in the bends, waves, jumps. Built and ridden by js/flow-line.js as the bike's flow trail is,
// with a sledge's numbers: heavier, faster, nothing to pedal; js/missions-rinerhorn.js runs it, tests/missions-rinerhorn.test.mjs rides
// it with bots on the real slope. (The Fondue Night's ride is another one: js/missions-data-sledge.js stepSledge.)

export const HORN_SHAPE = {
  step: 0.5, round: { step: 1, reach: 4, passes: 400, radius: 6.5 },
  half: 2, wall: 2, high: 1.9, bend: [1 / 95, 1 / 28], lead: [5, 6], flat: 0.17,
  room: [12, 9] // m before a jump and after it
};
export const HORN_WAVES = { long: 9.5, high: 0.5 };
export const HORN_JUMPS = [
  { lip: 5.5, top: 5, down: 16, high: 0.62 },
  { lip: 7.5, top: 9, down: 24, high: 1 },
  { lip: 8.5, top: 11, down: 28, high: 1.25 }
];
export const HORN_RIDE = {
  ...RIDE,
  mu: 0.045, drag: 0.0042, ease: 0.42, duck: 0.3, // (duck: how much of the air W takes off)
  pedal: 3.2, legs: 3.6, legsFlow: 0, // a push off, and no more
  brake: 6.5, assist: 1.7, assistPlan: 3,
  grip: 0.5, wall: 0.95, steer: 9.5, settle: 4, line: 6, rim: 8,
  pump: 2.9, pop: 1.6, soft: 4.5, hard: 9.5, crashOver: 1.45, crashS: 1.8
};
// A pylon of the Rinerhornbahn stands on the mapped line: the run swings out round it. [x, z, m aside (+ left), m either way]
const PYLON = [-2461.1, 5750.6, 6.4, 46];
function hornWay() {
  const L = lineLength(HORN_RUN), n = Math.round(L / 4), out = [];
  let at = 0, near = Infinity;
  for (let i = 0; i <= n; i++) { const p = pointAt(HORN_RUN, (L * i) / n), d = Math.hypot(p.x - PYLON[0], p.z - PYLON[1]); if (d < near) { near = d; at = (L * i) / n; } }
  for (let i = 0; i <= n; i++) {
    const s = (L * i) / n, p = pointAt(HORN_RUN, s), u = Math.min(1, Math.abs(s - at) / PYLON[3]), off = PYLON[2] * (0.5 + 0.5 * Math.cos(u * Math.PI));
    out.push(p.x + p.tz * off, p.z - p.tx * off);
  }
  return out;
}
let run = null;
export const hornLine = () => (run ??= createLine(hornWay(), { shape: HORN_SHAPE, roller: HORN_WAVES, tables: HORN_JUMPS, ride: HORN_RIDE }));
/** Whether (x, z) lies on the run or close beside it (js/city-grid.js: no trees on it) */
export const nearHornRun = (x, z, reach = 5.4) => x > -2900 && x < -1860 && z > 5660 && z < 6140 && nearLine(hornLine(), x, z, reach);
export const HORN_CRASH_MS = 5000;

let gates = null;
export const hornArches = () => (gates ??= archesOn(hornLine(), 160, 70)).map((g) => ({ ...g }));
const fmtDist = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`);

/** What to do now, for whoever is on a sledge for the first time */
export function hornHint(r) {
  if (!r) return null;
  if (r.crashT > 0) return msg('Tipped over! +{s} s', 'Umgekippt! +{s} s', { s: HORN_CRASH_MS / 1000 });
  if (r.off) return 'Deep snow: steer back onto the run';
  if (r.over > 2) return 'Too fast for the bend: brake (S)';
  if (r.air) return 'In the air: hold Space for a style, let go before the landing';
  const next = aheadOf(hornLine(), r);
  if (next === 'table') return 'A jump: hold Space, let go on the lip';
  if (next === 'roller') return 'Waves: press Space down each back';
  return r.v < 3 ? 'Push off and duck low (W)' : null;
}
const section = (id, title, share) => ({
  id, title,
  check(ctx, state) {
    const end = hornLine().length * share, last = state.cps.reduce((q, cp, i) => (cp.s <= end + 1 ? i : q), 0), n = state.cps.length, cp = state.cps[state.next], c = state.crashes, s = (c * HORN_CRASH_MS) / 1000, r = state.ride;
    const text = msg('Arch {n}/{of} · {d}{pen}', (p) => `Bogen ${p.n}/${p.of} · ${p.d}${p.c ? ` · ${p.c} ${p.c === 1 ? 'Sturz' : 'Stürze'} (+${p.s} s)` : ''}`,
      { n: Math.min(n, state.next + 1), of: n, d: cp ? fmtDist(Math.hypot(cp.x - ctx.x, cp.z - ctx.z)) : '', pen: c ? ` · ${c} ${c === 1 ? 'crash' : 'crashes'} (+${s} s)` : '', c, s });
    const hint = r && (r.s < 700 || r.crashT > 0 || r.off || r.over > 2) ? hornHint(r) : null;
    return { done: state.next > last, progress: state.next / n, text, target: cp ? { x: cp.x, z: cp.z, r: 6, style: 'plain' } : null, hint };
  }
});

export const HORN_SLEDGE_MISSION = {
  id: HORN_SLEDGE_ID,
  board: 'horn-sledge-rinerhorn-2',
  title: 'Horn sledge race at the Rinerhorn',
  intro: 'The horn sledge race of the winter: two on an old Grisons horn sledge, down the Rinerhorn from the Jatzmeder through the forest towards Glaris, 2 km and 350 m of drop. The snow walls carry you through the bends: the faster, the higher up. Hold Space down the back of each wave for speed, and let go of it on the lip of a jump to fly further. Too fast over a wall: you tip over, 5 s.',
  mode: 'person',
  season: 'winter',
  time: 'midday',
  features: ['rinerhorn'],
  // (tests/missions-rinerhorn.test.mjs's riders on the real slope)
  // (W held and nothing else 119 s; the waves pumped, the lips let go of, braking a little late 114 s)
  bonusMs: 117500,
  medals: { gold: 117500, silver: 130000, bronze: 175000 },
  colour: '#b5652b',
  icon: 'sledge',
  finish: 'Glaris in sight: the sledge glides out, the partner behind lets go of the brake chain. A hot Bündner Nusstorte at the Rinerhorn hut is earned.',
  pin: { x: -1872, z: 5752 },
  get start() { const p = placeOn(hornLine(), 0, 0); return { x: p.x, z: p.z, heading: p.h }; },
  props: [],
  createState() { return { cps: hornArches(), next: 0, skipped: null, crashes: 0, penaltyMs: 0, ride: null }; },
  update(ctx, state) { if (ctx.mode === 'person') updateCheckpoints(state, ctx.x, ctx.z, 9); },
  summary(state) {
    const r = state.ride || {};
    return [
      msg('{n} {crashes}{pen} · top speed {v} km/h', (q) => `${q.n} ${q.n === 1 ? 'Sturz' : 'Stürze'}${q.pen} · Höchsttempo ${q.v} km/h`,
        { n: state.crashes, crashes: state.crashes === 1 ? 'crash' : 'crashes', pen: state.crashes ? ` (+${(state.crashes * HORN_CRASH_MS) / 1000} s)` : '', v: Math.round((r.top || 0) * 3.6) }),
      msg('{p} waves pumped · {j} jumps, longest {t} s · {b} bends without the brakes', '{p} Wellen gepumpt · {j} Sprünge, längster {t} s · {b} Kurven ohne Bremse', { p: r.pumps || 0, j: r.jumps || 0, t: (r.best || 0).toFixed(1), b: r.clean || 0 })
    ];
  },
  objectives: [section('jatzmeder', 'Down from the Jatzmeder', 0.32), section('hairpins', 'The hairpins in the forest', 0.72), section('finish', 'Down to the finish', 2)]
};
