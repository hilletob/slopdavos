import { act, createBrain, createContest, stepContest, think } from '../../js/missions-data-waterslide.js';

// tests/helpers/waterslide-bots.mjs — somebody plays the waterslide contest (js/missions-data-waterslide.js)
export const seeded = (seed) => { let s = seed | 0 || 1; return () => { s = Math.imul(s ^ (s >>> 15), 2246822519) + 1 | 0; s ^= s << 13; return (s >>> 0) / 4294967296; }; };
export function contest({ skill = 0.7, wave = false, tuck = true, dev = 0, costume = 0, idle = false, seed = 1 } = {}) {
  const g = createContest(seeded(seed * 7919)), b = createBrain({ skill, wave, tuck, rand: seeded(seed * 104729 + 3) }), DT = 1 / 60, none = { x: 0, y: 0, wave: false };
  g.dev = dev; g.costume = costume;
  for (let t = 0; t < 900 && !g.done; t += DT) {
    if (g.phase === 'pick') act(g);
    if (g.phase === 'mine' && !idle) stepContest(g, think(b, g.ride, DT), DT); else stepContest(g, none, DT);
  }
  return g;
}
