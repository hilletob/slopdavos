import { SK, createDuel, inBend, laneAt, needle, nextChange, stepDuel } from '../../js/missions-data-skating.js';

// tests/helpers/skating-bots.mjs — skaters of different skill on the 1000 m: `jitter` (of the stroke's period) how far off the
// mark they push, `react` s at the gun, `out` the share of the legs they spend going all out, `lean` whether they lean in
const gauss = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
function rng(seed) { let a = seed >>> 0; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; }

export function skate({ seed = 1, jitter = 0, react = 0.2, reserve = 0.35, lean = true, change = true, wait = true, jump = false, onStep = null } = {}) {
  const g = createDuel(seed), rand = rng(seed * 91 + 7), dt = 1 / 60;
  let at = 1 + gauss(rand) * jitter, seen = null, gun = null, n = 0;
  while (!g.over && n++ < 60 * 300) {
    const k = g.me, input = { push: false, allOut: false, brake: 0, steer: 0 };
    if (g.phase === 'wait') input.any = true;
    else if (g.phase === 'ready' && jump) input.push = true;
    else if (g.phase === 'race') {
      gun ??= g.t;
      if (g.reaction === null) input.push = g.t >= react;
      else {
        if (seen !== k.strokes) { seen = k.strokes; at = Math.max(0.5, 1 + gauss(rand) * jitter); }
        if (k.last === 'early' && k.lastAge < 0.02) at = Math.max(0.7, 1 + gauss(rand) * jitter);
        input.push = needle(k) >= at - 0.01;
        // (all out while the legs last to the end: more of them than of the way is left)
        input.allOut = k.legs - reserve * 0.4 > (1 - (k.dist / 1000)) * 0.62 && k.legs > 0.12;
      }
      const c = nextChange(g);
      if (inBend(k.s)) { const e = k.off - k.lane; input.steer = lean ? (e > 0.05 ? 0.75 : e < -0.45 ? 0 : 0.45) : 0; } else if (change && c && c.d <= 0 && !c.done) {
        const gap = g.rival.s - k.s;
        // (the first change: behind him or well ahead of him)
        if (wait && c.i === 0 && Math.abs(gap) < SK.crash.along + 0.6) { if (gap > -0.4) input.brake = gap < 2.4 ? 0.25 : 0; } else input.steer = c.side > 0 ? -1 : 1;
      } else if (Math.abs(k.off - laneAt(k.s, true)) > 0.4 && !c) input.steer = 0;
    }
    stepDuel(g, input, dt);
    onStep?.(g);
    g.events.length = 0;
  }
  return { g, ms: g.me.done === null ? null : g.me.done * 1000 + g.penaltyMs };
}
