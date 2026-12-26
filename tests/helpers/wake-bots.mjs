import { createWakeRider, stepWake, thinkWake, wakeBot } from '../../js/wake-ride.js';
import { createWakeContest, stepWakeContest } from '../../js/missions-data-wake.js';

// tests/helpers/wake-bots.mjs — riders on the wakeboard cable for tests/wake-ride.test.mjs
export const seeded = (k) => { let a = k * 7919 + 13; return () => { a = Math.imul(a ^ (a >>> 15), 2246822507) + 0x9e3779b9 | 0; let t = a ^ (a >>> 13); t = Math.imul(t, 3266489909); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; }; };
/** One run of `lengths`: the rider at its end, every event in `log` */
export function wakeRun(skill, seed, lengths = 4, log = []) {
  const r = createWakeRider(), b = wakeBot({ skill, rand: seeded(seed) }); r.of = lengths;
  for (let i = 0; i < 60 * 240 && r.mode !== 'done'; i++) { stepWake(r, thinkWake(b, r), 1 / 60); log.push(...r.events.splice(0)); }
  return r;
}
export function wakeContest(skill, seed) {
  const g = createWakeContest(); let b = wakeBot({ skill, rand: seeded(seed) }), run = 0;
  for (let i = 0; i < 60 * 500 && !g.done; i++) { if (g.run !== run) { run = g.run; b = wakeBot({ skill, rand: seeded(seed + 500) }); } stepWakeContest(g, thinkWake(b, g.rider), 1 / 60); g.events.length = 0; }
  return g;
}
/** Hands that follow a script: act(r, t) → input, until `end(r)` */
export function byHand(act, end, seconds = 60) { const r = createWakeRider(), log = []; for (let i = 0; i < seconds * 60 && !end(r, log); i++) { stepWake(r, { steer: 0, y: 0, act: false, ...act(r, i / 60) }, 1 / 60); log.push(...r.events.splice(0)); } return { r, log }; }
