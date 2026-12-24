import { DUTY, MINE, airBusy, createDuty, nextJob, offer, press, spotOf, stepDuty } from '../../js/missions-data-heliport.js';

// tests/helpers/heliport-bots.mjs — marshallers of different skill on the heliport by the lake (js/missions-data-heliport.js)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const seeded = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
/**
 * `pace` m/s on foot; `react` s until an eye sees and an arm moves; `exact` m from the middle at which the signal for down is
 * given; `hasty`: clears a take-off whatever is in the air; `dither` s of thinking before each job; `idle`: stands about
 */
export function duty({ pace = 5, react = 0.15, exact = 0.8, hasty = false, dither = 0.3, ahead = 0.8, idle = false, seed = 7, trace = null } = {}) {
  const g = createDuty(seeded(seed)), p = { ...spotOf(MINE[1]) }, dt = 1 / 30, seen = [], sig = { x: 0, y: 0, down: 0 };
  let last = '', wait = 0;
  while (!g.done) {
    Object.assign(sig, { x: 0, y: 0, down: 0 });
    if (!idle) {
      const n = nextJob(g), key = `${n.kind}${n.flight?.i}`, f = g.guiding;
      if (key !== last) { last = key; wait = dither; trace?.(g, n); }
      wait -= dt;
      if (f) {
        seen.push([f.u + f.vu * ahead, f.v + f.vv * ahead, Math.hypot(f.u, f.v)]);
        const [u, v, d] = seen.length > react / dt ? seen.shift() : seen[0];
        sig.x = clamp(u * 0.9, -1, 1); sig.y = clamp(-v * 0.9, -1, 1); sig.down = d < exact ? 1 : 0;
      } else {
        seen.length = 0;
        if (wait <= 0) {
          let to = n;
          // (round the nose, not past the tail)
          if (n.kind === 'door' && Math.abs(p.t - n.t) > 6 && p.s > MINE[0].s - 9) to = { t: p.t, s: MINE[0].s - 10 }; else if (n.kind === 'door' && Math.abs(p.t - n.t) > 2) to = { t: n.t, s: Math.min(p.s, MINE[0].s - 9) };
          const dx = to.t - p.t, dz = to.s - p.s, d = Math.hypot(dx, dz), v = n.kind === 'car' ? Math.min(pace, DUTY.pace * 0.85) : pace;
          if (d > 0.4) { p.t += dx / d * Math.min(d, v * dt); p.s += dz / d * Math.min(d, v * dt); }
          const o = offer(g);
          if (o && (o.kind === 'call' || (o.kind === 'off' && (hasty || !airBusy(g, o.flight))))) press(g);
        }
      }
    }
    stepDuty(g, p, sig, dt); g.events.length = 0;
  }
  return g;
}
