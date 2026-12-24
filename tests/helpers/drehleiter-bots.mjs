import { DEPTH, FLOORS, GROUND, LADDER, STACKS, basketAt, createLadder, leversFor, park, pivotOf, stepLadder } from '../../js/missions-data-drehleiter.js';

// Players for the turntable ladder: `skill` 0..1 (how exactly they steer, how early they let go, what they do first)
const DT = 1 / 60, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function ladderBot(g, skill = 1, { rnd = Math.random } = {}) {
  let goal = null, wait = 0, off = { s: 0, h: 0 };
  const L = LADDER;
  const choose = () => {
    const open = g.groups.map((q, i) => ({ q, i })).filter(({ q }) => q.here && q.left);
    if (g.load.length >= L.seats || (g.load.length && !open.length)) return { down: true };
    if (!open.length) return null;
    // (a good one: who has the least time left; a poor one: the lowest first)
    const key = ({ q }) => (skill > 0.5 ? q.air / q.rate : q.floor * 10 + q.s * 0.1);
    const room = L.seats - g.load.length, fit = open.filter(({ q }) => q.left <= room);
    const list = skill > 0.5 && g.load.length && fit.length ? fit : open;
    list.sort((a, b) => key(a) - key(b));
    if (g.load.length && skill > 0.5 && !fit.length) return { down: true };
    return { i: list[0].i };
  };
  const steer = (p) => {
    const w = leversFor(g, p), now = basketAt(g), far = Math.max(6, now.out);
    const e = { yaw: w.yaw - g.yaw, up: w.up - g.up, len: w.len - g.len };
    const near = Math.hypot(p.x - now.x, p.y - now.y, p.z - now.z), soft = 0.35 + 0.65 * skill;
    return { near, turn: clamp((e.yaw * far) / (1.4 + 1.2 * (1 - skill)), -1, 1) * soft, lift: clamp((e.up * g.len) / 1.4, -1, 1) * soft, run: clamp(e.len / 1.2, -1, 1) * soft };
  };
  return () => {
    const none = { turn: 0, run: 0, lift: 0 };
    if (wait > 0) { wait -= DT; return none; }
    if (!goal || (goal.down ? !g.load.length : !g.groups[goal.i].left || g.load.length >= L.seats)) { goal = choose(); wait = 0.3 + (1 - skill) * 2; off = { s: (rnd() - 0.5) * 1.6 * (1 - skill), h: (rnd() - 0.5) * 1.0 * (1 - skill) }; if (!goal) return none; }
    let p;
    if (goal.down) {
      // (down on the lawn before the house, on the vehicle's side)
      const P = pivotOf(g), F = STACKS.B, q = { x: P.x - F.n.x * 10.6, z: P.z - F.n.z * 10.6 };
      const now = basketAt(g), high = now.y - GROUND;
      p = { ...q, y: Math.max(GROUND + 0.35, high > 5 && Math.hypot(now.x - q.x, now.z - q.z) > 4 ? now.y - 3 : -1e3) };
      if (g.onGround) return none;
    } else {
      const q = g.groups[goal.i], F = STACKS[q.stack], n = g.near, there = n && n.i === goal.i;
      if (there && n.ok && Math.abs(n.side) < 1.1) return none;
      const now = basketAt(g), d = (now.x - F.o.x) * F.n.x + (now.z - F.o.z) * F.n.z, s = (now.x - F.o.x) * F.u.x + (now.z - F.o.z) * F.u.z;
      // (first before the house, up to the height, then in)
      const lined = Math.abs(s - q.s - off.s) < 1.3 && Math.abs(now.y - FLOORS[q.floor] - 0.55) < 0.9, out = DEPTH + L.half + (lined ? 0.42 : 2.3 + (d < 2.6 ? 0.6 : 0));
      p = { x: F.o.x + F.u.x * (q.s + off.s) + F.n.x * out, y: FLOORS[q.floor] + 0.55 + off.h, z: F.o.z + F.u.z * (q.s + off.s) + F.n.z * out };
    }
    const c = steer(p);
    if (g.cut) { c.run = Math.min(c.run, -0.6); c.lift = Math.max(c.lift, 0.3); }
    return c;
  };
}
/** The whole rescue, from where the vehicle stands */
export function playLadder(skill = 1, { x = 403, z = -301, heading = 0.02, limit = 500, rnd = Math.random } = {}) {
  const g = createLadder(), log = {};
  park(g, { x, y: GROUND, z, heading });
  const bot = ladderBot(g, skill, { rnd });
  while (!g.done && g.t < limit) {
    stepLadder(g, DT, bot());
    for (const e of g.events) log[e.kind] = (log[e.kind] || 0) + 1;
    g.events.length = 0;
  }
  return { g, log };
}
