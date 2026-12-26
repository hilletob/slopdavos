import { GUARD, KINDS, aimAt, createGuard, leadOf, pressNet, stepGuard } from '../../js/missions-data-airguard.js';

// tests/helpers/airguard-bots.mjs — bots at the drone post: `turn` rad/s they swing round, `noise` rad their hand is off, `think` s before
// each new target, `looks` whether they look before they act, `green` how often they load in the green moment, `net` / `jam`: what they use
const wrap = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
function rng(seed) { let a = seed >>> 0; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; }

const due = (d) => (d.K.boss && d.ahead > d.K.reach ? 90 : d.ahead / d.K.v);

export function playGuard(groundAt, { seed = 1, turn = 1.4, noise = 0.012, think = 0.4, looks = true, green = 0.7, net = true, jam = true, idle = false } = {}) {
  const g = createGuard(groundAt, seed), r = rng(seed * 131 + 7), dt = 1 / 30, log = {};
  let yaw = -0.17, elev = 0.1, goal = null, wait = 0, nx = 0, ny = 0, jitter = 0, tries = false, spare = false;
  while (!g.over && g.t < 600) {
    const live = g.drones.filter((d) => d.state === 'in' && !(looks && d.known && d.K.friend));
    if (goal?.K.boss && !(goal.stun > 0) && (goal.d > goal.K.reach || live.some((d) => d !== goal && d.ahead / d.K.v < 7))) goal = null; // (first what is nearer)
    if (!live.includes(goal)) { goal = null; if (live.length && !idle) { wait -= dt; if (wait <= 0) { goal = live.reduce((a, b) => (due(a) < due(b) ? a : b)); wait = think; } } }
    if ((jitter -= dt) <= 0) { jitter = 0.35; nx = (r() - 0.5) * 2 * noise; ny = (r() - 0.5) * 2 * noise; }
    let hold = false;
    if (g.power < 0.08) spare = true; else if (g.power > 0.5) spare = false; // (the battery left to charge, the net meanwhile)
    if (goal) {
      const wantsNet = net && (goal.K.jam === null || (goal.K.boss && goal.stun > 0) || (spare && !goal.K.boss) || !jam || goal.kind === 'mini'), lead = wantsNet && g.loaded ? leadOf(g, goal) : null;
      const at = aimAt(g, lead || goal), e = 1 - Math.exp(-dt * 7), dy = wrap(at.yaw + nx - yaw) * e, de = (at.elev + ny - elev) * e;
      yaw += Math.max(-turn * dt, Math.min(turn * dt, dy)); elev += Math.max(-turn * dt, Math.min(turn * dt, de));
      const ready = goal.known || !looks, close = Math.hypot(wrap(at.yaw - yaw), at.elev - elev);
      if (ready && lead && close < 0.022 && g.nets.length <= (goal.stun > 0 ? 1 : 0)) { pressNet(g, yaw, elev); tries = r() < green; }
      else if (ready && jam && goal.d < (goal.K.reach || GUARD.jam.reach) && !wantsNet && close < GUARD.cone && !(goal.stun > 0)) hold = !spare;
    }
    if (!g.loaded && !g.load.tried && tries && g.load.k > g.load.from + 0.05) pressNet(g, yaw, elev);
    stepGuard(g, dt, { yaw, elev, jam: hold, zoom: false });
    for (const e of g.events.splice(0)) log[e.kind] = (log[e.kind] || 0) + 1;
  }
  return { g, log };
}
export { KINDS };
