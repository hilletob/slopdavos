// Players of different skill at the drone show's desk (js/missions-data-drones.js): `sd` s how far off the beat they send, `lag` s how late
// they see the wind, `hand` how well they hold against it, `keys` whether only with full keys, `think`: whether they weigh
// the figures, the wishes and the wind, `swap`: at what charge they exchange a group (0: never), `every` bars a figure
import { ACCENTS, END, FINALE, SHOW, barTime, createShow, flash, flying, launch, mark, stepShow } from '../../js/missions-data-drones.js';
import { FIGURES } from '../../js/drone-show-data.js';

export const random = (seed) => { let s = seed >>> 0 || 1; return () => { s = Math.imul(s ^ (s >>> 15), 2246822519) + 1 | 0; s ^= s << 13; return (s >>> 0) / 4294967296; }; };
export const BOTS = {
  good: { sd: 0.045, lag: 0.22, hand: 1, think: true, swap: 0.42, every: 4 },
  keys: { sd: 0.06, lag: 0.25, hand: 1, keys: true, think: true, swap: 0.4, every: 4 },
  middling: { sd: 0.1, lag: 0.4, hand: 0.8, think: true, swap: 0.24, every: 5 },
  weak: { sd: 0.24, lag: 0.7, hand: 0.45, think: false, swap: 0.08, every: 7 },
  masher: { sd: 9, lag: 9, hand: 0, think: false, swap: 0, every: 1 },
  idle: null
};
export function play(bot, seed = 1, dt = 1 / 30) {
  const rand = random(seed), noise = random(seed * 7 + 3), g = createShow(rand), normal = () => Math.sqrt(-2 * Math.log(noise() + 1e-9)) * Math.cos(noise() * 6.283);
  let next = bot ? barTime(0) + normal() * Math.min(bot.sd, 1) : Infinity, bar = 0, seen = [], taps = bot ? ACCENTS.map((t) => t + normal() * Math.min(1, bot.sd)).filter(() => noise() > bot.sd) : [];
  for (let t = dt; !g.done && t < END + 5; t += dt) {
    let stick = { x: 0, y: 0 };
    if (bot && bot.hand) {
      seen.push([t, g.off.x, g.off.y]); while (seen.length > 1 && seen[0][0] < t - bot.lag) seen.shift();
      const [, x, y] = seen[0], d = Math.hypot(x, y);
      if (bot.keys) stick = { x: Math.abs(x) > 0.16 ? -Math.sign(x) : 0, y: Math.abs(y) > 0.16 ? -Math.sign(y) : 0 };
      else if (d > 0.1) stick = { x: -Math.max(-1, Math.min(1, x * 2.6)) * bot.hand, y: -Math.max(-1, Math.min(1, y * 2.6)) * bot.hand };
    }
    stepShow(g, t, stick);
    if (!bot) continue;
    if (bot.swap && !g.finale && g.spares > g.marked.length && g.marked.length < SHOW.marks) { const low = g.packs.filter((c, k) => c < bot.swap && !g.marked.includes(k)).length; if (low) mark(g); }
    if (t >= next && !g.finale) {
      let i = Math.floor(noise() * 3);
      if (bot.think) { const windy = Math.hypot(g.wind.x, g.wind.y) > 0.5, worth = (id) => SHOW.worth[FIGURES[id].value] * SHOW.again[Math.min(3, g.shown[id] || 0)] * (g.wish?.id === id ? 2 : 1) * (windy ? 1.4 - 0.4 * FIGURES[id].sail : 1); i = [0, 1, 2].sort((a, b) => worth(g.cards[b]) - worth(g.cards[a]))[0]; }
      launch(g, i, t);
      bar += bot.every; next = bot.sd > 1 ? t + 0.4 : barTime(bar) + normal() * bot.sd;
    }
    while (taps.length && t >= taps[0]) { taps.shift(); flash(g, t); }
  }
  return { points: Math.round(g.points), launches: g.launches, perfect: g.perfect, wishes: g.wishes, flashes: g.flashes, lost: g.lost, exchanged: g.exchanged, best: g.best, flying: flying(g), done: g.done, FINALE };
}
