// Players of different skill at the drone show's desk (js/missions-data-drones.js): `lag` s how late they see the wind, `hand` how well
// they hold against it, `keys` whether only with full keys, `react` s until they tap a group that blinks (Infinity: never), `mash`: E all the time
import { END, SHOW, calls, createShow, exchange, stepShow } from '../../js/missions-data-drones.js';

export const random = (seed) => { let s = seed >>> 0 || 1; return () => { s = Math.imul(s ^ (s >>> 15), 2246822519) + 1 | 0; s ^= s << 13; return (s >>> 0) / 4294967296; }; };
export const BOTS = {
  good: { lag: 0.22, hand: 1, react: 1.5 },
  keys: { lag: 0.25, hand: 1, keys: true, react: 2.5 },
  middling: { lag: 0.55, hand: 0.55, react: 9 },
  weak: { lag: 0.8, hand: 0.25, react: 26 },
  windOnly: { lag: 0.22, hand: 1, react: Infinity },
  masher: { lag: 9, hand: 0, react: Infinity, mash: true },
  idle: null
};
export function play(bot, seed = 1, dt = 1 / 30) {
  const g = createShow(random(seed)), seen = [], since = g.packs.map(() => 0);
  for (let t = dt; !g.done && t < END + 5; t += dt) {
    let stick = { x: 0, y: 0 };
    if (bot?.hand) {
      seen.push([t, g.off.x, g.off.y]); while (seen.length > 1 && seen[0][0] < t - bot.lag) seen.shift();
      const [, x, y] = seen[0], d = Math.hypot(x, y);
      if (bot.keys) stick = { x: Math.abs(x) > 0.16 ? -Math.sign(x) : 0, y: Math.abs(y) > 0.16 ? -Math.sign(y) : 0 };
      else if (d > 0.1) stick = { x: -Math.max(-1, Math.min(1, x * 2.6)) * bot.hand, y: -Math.max(-1, Math.min(1, y * 2.6)) * bot.hand };
    }
    stepShow(g, t, stick);
    if (!bot) continue;
    if (bot.mash && Math.floor(t * 4) !== Math.floor((t - dt) * 4)) exchange(g);
    g.packs.forEach((_c, k) => { since[k] = calls(g, k) ? since[k] + dt : 0; if (since[k] > bot.react) exchange(g, k); });
  }
  return { points: Math.round(g.points), figures: g.figures, lost: g.lost, exchanged: g.exchanged, wasted: g.wasted, done: g.done, low: SHOW.low };
}
