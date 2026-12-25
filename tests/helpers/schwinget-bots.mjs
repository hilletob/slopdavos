import { FOR_STANCE, SWING, createSchwinget, gripAt, schwingetPoints, stepSchwinget } from '../../js/missions-data-schwinget.js';

// tests/helpers/schwinget-bots.mjs
// Wrestlers for js/missions-data-schwinget.js: `react` s until they see what he does, `right` how often they answer with the
// right swing, `guard` how often they brace in time, `beat` how well they find his breath on the ground, `fair`: the customs.
export const BOTS = {
  good: { react: 0.55, right: 0.92, guard: 0.92, beat: 0.92, fair: 1, counter: 0.3 },
  fair: { react: 0.78, right: 0.8, guard: 0.78, beat: 0.78, fair: 0.9, counter: 0.05 },
  weak: { react: 1.0, right: 0.55, guard: 0.45, beat: 0.5, fair: 0.6, counter: 0 },
  masher: { mash: true }, idle: { idle: true }
};
const DT = 1 / 60;
export function wrestle(bot, seed = 1, { max = 700 } = {}) {
  const g = createSchwinget(seed), log = [];
  let s = seed * 48271 % 2147483647;
  const rnd = () => { s = s * 16807 % 2147483647; return s / 2147483647; };
  let act = null, todo = null, t = 0, groundAt = 0;
  for (; t < max && !g.done; t += DT) {
    let key = null;
    if (bot.idle) key = null;
    else if (bot.mash) key = rnd() < 0.08 ? ['up', 'down', 'left', 'right', 'act'][Math.floor(rnd() * 5)] : null;
    else if (g.phase === 'hand' || g.phase === 'wipe') { if (!g.wait && todo !== g.phase + g.bout) { todo = g.phase + g.bout; if (rnd() < bot.fair) key = 'act'; } } else if (g.phase === 'grip') { if (!g.wait && gripAt(g.swingT) > 0.5 + bot.beat * 0.4 && rnd() < 0.4) key = 'act'; } else if (g.phase === 'ground') {
      groundAt -= DT;
      const slack = g.breath < 0.05, want = (g.side > 0) === slack;
      if (groundAt <= 0 && (want ? rnd() < bot.beat * 0.25 : rnd() < (1 - bot.beat) * 0.06)) { key = 'act'; groundAt = 0.3 + (1 - bot.beat) * 0.35; }
    } else if (g.phase === 'stand') {
      if (g.act !== act) { act = g.act; const at = bot.react * (0.8 + rnd() * 0.5); act.plan = act.kind === 'open' ? { at, key: rnd() < bot.right ? SWING[FOR_STANCE[act.stance]].key : rnd() < 0.5 ? null : ['up', 'down', 'left', 'right'][Math.floor(rnd() * 4)] } : act.kind === 'coil' ? (rnd() < bot.counter ? { at: Math.max(at, act.tell - 0.25), key: 'right' } : { at, key: rnd() < bot.guard ? 'act' : null }) : null; }
      const p = act?.plan;
      if (p && act.t >= p.at) { key = p.key; act.plan = null; }
    }
    stepSchwinget(g, { key }, DT);
    for (const e of g.events.splice(0)) log.push({ t, ...e });
  }
  return { g, t, log, points: schwingetPoints(g) };
}
