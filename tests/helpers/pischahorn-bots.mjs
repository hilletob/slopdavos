import {
  DOWN_ROUTE, KEYS, UP_ROUTE, advance, createTour, footBot, multiplier, needleAt, settlePlan, skiBot, skinBot, stageOf, stepTour, toggleKey, tourScore, upAt
} from '../../js/missions-data-pischahorn.js';

// tests/helpers/pischahorn-bots.mjs
// The whole ski tour on the Pischahorn played by a bot, for tests/missions-pischahorn.test.mjs.

const seeded = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
/** The best line of each kind: `skill` 1 plays it as well as it goes; `marks`: the plan (null: the right one), `way(k)`: 'safe' |
 *  'direct' for a key slope (else what the bulletin asks for), `look`: s on the summit, `ski`: skiBot's own */
export function playTour(height, bulletin, { skill = 1, marks = null, way = null, look = 6, seed = 7, limit = 900, ski = {}, skin = {}, sloppy = 0, until = 'done' } = {}) {
  const g = createTour(height, bulletin, seeded(seed)), dt = 1 / 60, log = [], times = {}, rnd = seeded(seed + 4);
  advance(g);
  (marks ?? g.critical).forEach((m, k) => { if (m) toggleKey(g, k); });
  settlePlan(g);
  advance(g);
  const choose = (k) => (way?.[k]) ?? (g.critical[k] ? 'safe' : 'direct'), lineOf = (S) => { const a = upAt(S.from), e = upAt(S.to); return S.key == null ? UP_ROUTE : [a.x, a.z, ...KEYS[S.key][choose(S.key)], e.x, e.z]; };
  let last = stageOf(g), from = 0, lapse = 0, pulse = 0, n = 0, most = 1;
  while (stageOf(g).id !== until && !g.failed && g.run < limit) {
    const S = stageOf(g);
    let input = {};
    if (S.id === 'skins') input = { tap: g.skins.rest <= 0 && Math.abs(needleAt(g)) < (skill > 0.6 ? 0.2 : 0.9) && g.t > 0.6 };
    else if (S.kind === 'skin') { input = skinBot(g, lineOf(S), { skill, ...skin }); pulse += g.pulse; n++; } else if (S.id === 'pack') input = { hold: true };
    else if (S.id === 'summit') input = { hold: g.t > look };
    else if (S.kind === 'foot') input = footBot(g, { skill });
    else if (S.kind === 'ski') input = skiBot(g, S.id === 'taelli' ? [...KEYS[2][choose(2)], ...DOWN_ROUTE.slice(22)] : DOWN_ROUTE, ski);
    // (a player is not a clock: now and then nothing is done, or the turn comes late)
    if (sloppy && (lapse > 0 || rnd() < sloppy * dt)) { lapse = lapse > 0 ? lapse - dt : 0.8; input = { ...input, steer: 0, tap: false }; }
    stepTour(g, input, dt);
    most = Math.max(most, multiplier(g));
    log.push(...g.events.splice(0));
    if (stageOf(g) !== last) { times[last.id] = g.run - from; from = g.run; last = stageOf(g); }
  }
  return { g, log, times, most, score: tourScore(g), pulse: pulse / Math.max(1, n) };
}
