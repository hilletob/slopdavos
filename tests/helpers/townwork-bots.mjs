import { MOW, MOWING_MISSION, createMowGame, finishMow, gardenersEye, lawnEdge, mowScore, stepMow, toggleDeck } from '../../js/missions-data-mowing.js';
import { PARKED, REFUSE, REFUSE_MISSION, ROUND, STOPS, createRound, dockPose, nextStop, pressNow, refuseScore, stepRound } from '../../js/missions-data-refuse.js';
import { routePoint } from '../../js/missions-data-work.js';

// Players for the mower and the refuse truck, to try the rules and set the medals: `skill` 0..1

const DT = 1 / 60, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), wrap = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;

/** A front mower as js/controllers.js drives it, simply: the turn from the steering angle, slower with the deck down */
export function stepMachine(m, input, dt, down) {
  const top = down ? MOW.down.speed : MOW.up.speed, want = input.go * (input.go < 0 ? 1.9 : top);
  m.v += clamp(want - m.v, -(Math.sign(want) !== Math.sign(m.v) || want === 0 ? 4.5 : 2.5) * dt, 2.6 * dt);
  const { wheelbase: L, cornering } = down ? MOW.down : MOW.up, lock = Math.atan(Math.min(Math.tan(0.6), (L * cornering) / Math.max(1, m.v * m.v)));
  m.st = (m.st || 0) + (clamp(input.steer, -1, 1) - (m.st || 0)) * Math.min(1, dt * 10); m.w = (m.w || 0) + clamp(((m.v * Math.tan(m.st * lock)) / L - (m.w || 0)) * Math.min(1, dt * 5), -5.9 * dt, 5.9 * dt); // (the tyres' grip turns it no faster)
  m.a = wrap(m.a + m.w * dt);
  m.u += Math.cos(m.a) * m.v * dt; m.v2 = m.v; m.y += Math.sin(m.a) * m.v * dt;
}

export const TUNE = { lane: 0.45, k: 1.6, d: 0.45, out: 3.4, r: 1.5 };
/** The way over the lawn: lanes along u, from the north down; round the beds, to the trailer when the box will not hold another two lanes */
export function mowBot(g, skill = 1, rnd = Math.random) {
  const D = MOW.deck.half, spacing = 2 * D - 0.2 - (1 - skill) * 0.1, rows = [], lanes = [], err = () => (1 - skill) * (rnd() - 0.5) * 0.7;
  for (let v = D - 0.12; v < MOW.size.v - 0.3; v += spacing) rows.push(v);
  rows[rows.length - 1] = Math.min(rows.at(-1), MOW.size.v - D + 0.12);
  // (every second lane down the lawn, then the ones between back up: a turn as wide as the machine turns by itself)
  lanes.push(...rows.filter((_, k) => k % 2 === 0), ...rows.filter((_, k) => k % 2).reverse());
  // (what lies about the flower bed and the blanket comes last)
  const hard = (v) => Math.abs(v - MOW.beds[0].v) < MOW.beds[0].r + D; lanes.sort((a, b) => hard(a) - hard(b));
  const m = { u: -2.6, y: 0.7, a: 0, v: 0, w: 0 };
  let i = 0, dir = 1, mode = 'lane', off = err(), wait = 0, sweep = null, turned = true;
  const aim = (u, v, go) => { const a = Math.atan2(v - m.y, u - m.u); return { steer: clamp(wrap(a - m.a) * 2.2 - (m.w || 0) * 0.45, -1, 1), go, off: Math.abs(wrap(a - m.a)) }; };
  const dodge = (v) => { // (round a bed: the lane shifted aside while it is near)
    let y = v;
    for (const b of skill > 0.3 && g.picnic.state === 'there' ? [...MOW.beds, { u: MOW.picnic.u, v: MOW.picnic.v, r: 1.55 }] : MOW.beds) { const r = b.r + D + 0.3, f = (m.u - b.u) * dir, d = Math.max(0, -f - 3.2, f - 1.2), w = clamp(1 - d / 3.6, 0, 1), side = v < b.v ? -1 : 1; if (Math.abs(v - b.v) < r) y = v + (b.v + side * r - v) * w * w * (3 - 2 * w); }
    return y;
  };
  const input = () => {
    if (wait > 0) { wait -= DT; return { go: 0, steer: 0 }; }
    if (mode === 'tip') {
      if (g.box <= 4) { mode = 'lane'; return { go: 0, steer: 0 }; }
      const q = aim(-4.1, 8.1, 0.8);
      if (q.off > 0.5) q.go = 0.35;
      if (Math.hypot(m.u + 4.1, m.y - 8.1) < 0.9) { if (g.facing) return { go: 0.35, steer: 1 }; return { go: 0, steer: 0 }; }
      return q;
    }
    if (i >= lanes.length || mode === 'sweep') return leftovers();
    const v = lanes[i] + off, end = dir > 0 ? MOW.size.u : 0, past = (m.u + Math.cos(m.a) * MOW.deck.ahead - end) * dir;
    if (turned && past > 0.5) {
      i++; dir = -dir; off = err(); wait = (1 - skill) * rnd() * 0.8; turned = false;
      if (g.down) toggle();
      if (dir > 0 && g.box > MOW.box.room * (1 - 0.3)) mode = 'tip';
      return { go: 0.4, steer: 0 };
    }
    const y = dodge(v), lined = Math.abs(m.y - y) < 0.35 && Math.cos(m.a) * dir > 0.96, deck = lawnEdge(m.u + Math.cos(m.a) * MOW.deck.ahead, m.y + Math.sin(m.a) * MOW.deck.ahead), start = dir > 0 ? 0 : MOW.size.u;
    if (!turned) {
      // round beside the lawn: out, across, into the lane
      const dy = y - m.y, out = (start - m.u) * dir, R = TUNE.r, along = dir > 0 ? 0 : Math.PI;
      if (lined) turned = true;
      let want = along;
      if (Math.cos(m.a) * dir < -0.7 && out < TUNE.out) want = along + Math.PI; // (still on the way out)
      else if (Math.abs(dy) > R) want = Math.sign(dy) * (Math.PI / 2) + (out > 2.6 ? 0.25 : 0) * Math.sign(dy) * -dir;
      else want = Math.atan2(clamp(dy * 0.8, -1.1, 1.1), dir * 1.2);
      return { go: 0.52, steer: clamp(wrap(want - m.a) * 1.5 - (m.w || 0) * 0.55, -1, 1) };
    }
    if (!g.down && Math.cos(m.a) * dir > 0.95 && deck < 0.4) toggle();
    // (along the lane as one drives it: a small turn towards it, then the wheel let go)
    const lean = wrap(Math.atan2(clamp((y - m.y) * TUNE.lane, -0.6, 0.6), dir) - m.a), st = lean * TUNE.k - (m.w || 0) * TUNE.d;
    let go = 1;
    if (skill > 0.4 && g.load > 0.8) go = clamp(1 - (g.load - 0.8) * 1.6, 0.3, 1);
    if (skill > 0.4 && wetAhead()) go = Math.min(go, 0.55);
    if (skill > 0.3 && g.hog.state === 'out' && Math.hypot(m.u + dir * 1.35 - g.hog.u, m.y - g.hog.v) < 3 && (g.hog.u - m.u) * dir > 0) go = -0.6;
    return { go, steer: g.down && Math.abs(y - m.y) < 0.45 && Math.abs(lean) < 0.28 && y === v ? 0 : clamp(st, -1, 1) };
  };
  const wetAhead = () => MOW.hollows.some((h) => Math.abs(m.u + dir * 2.6 - h.u) < h.ru && Math.abs(m.y - h.v) < h.rv) && g.t < MOW.dryTo;
  /** What is left standing at the end: the row with the most of it, from its nearer end, the deck set down just before */
  function leftovers() {
    const G = g.grid;
    if (g.full && g.box > 4) { mode = 'tip'; if (g.down) toggle(); return { go: 0, steer: 0 }; }
    if (!sweep) {
      const count = new Map();
      for (let k = 0; k < G.h.length; k++) if (G.mask[k] === 1 && G.h[k] > 0.01) { const r = Math.round((Math.floor(k / G.cols) * G.cell) / 0.5), c = count.get(r) || { n: 0, a: 99, b: -1 }, u = (k % G.cols) * G.cell; c.n++; c.a = Math.min(c.a, u); c.b = Math.max(c.b, u); count.set(r, c); }
      let best = null;
      for (const [r, c] of count) { const n = c.n + (count.get(r + 1)?.n || 0) + (count.get(r - 1)?.n || 0); if (!best || n > best.n) best = { ...c, n, v: r * 0.5 + 0.25 }; }
      if (!best) return { go: 0, steer: 0 };
      const d = Math.abs(m.u - best.a) < Math.abs(m.u - best.b) ? 1 : -1;
      sweep = { v: clamp(best.v, D - 0.15, MOW.size.v - D + 0.15), from: d > 0 ? best.a : best.b, to: d > 0 ? best.b : best.a, d, on: false, t: 0 };
    }
    const S = sweep; S.t += DT; dir = S.d;
    if (!S.on) {
      const q = aim(S.from - S.d * 5, S.v, 0.6);
      if (q.off > 0.6) q.go = 0.35;
      if (Math.hypot(m.u - S.from + S.d * 5, m.y - S.v) < 0.8 || S.t > 14) S.on = true;
      return q;
    }
    const y = dodge(S.v), q = aim(m.u + S.d * 2.2, y, 0.7), front = (m.u + Math.cos(m.a) * MOW.deck.ahead - S.from) * S.d;
    if (Math.cos(m.a) * S.d < 0.6) q.go = 0.35; else if (!g.down && front > -0.8) toggle();
    if ((m.u + S.d - S.to) * S.d > 0 || S.t > 45) { sweep = null; if (g.down) toggle(); }
    return q;
  }
  const toggle = () => toggleDeck(g, { u: m.u, v: m.y, a: m.a });
  return { m, input, tip: () => { mode = 'tip'; if (g.down) toggle(); } };
}
export function playMow(skill = 1, { limit = 600, rnd = Math.random } = {}) {
  const g = createMowGame(), bot = mowBot(g, skill, rnd), { m } = bot, log = {};
  let hold = false;
  while (g.t < limit && !(g.mown && g.box <= 4 && g.tip <= 0)) {
    if (g.mown && !bot.last) { bot.last = true; bot.tip(); }
    const inp = bot.input();
    stepMachine(m, hold ? { go: 0, steer: 0 } : inp, DT, g.down);
    if (!inp.steer) m.a = wrap(m.a + gardenersEye(g, { u: m.u, v: m.y, a: m.a }, m.v, DT));
    hold = stepMow(g, { u: m.u, v: m.y, a: m.a }, m.v, DT).hold;
    for (const e of g.events) { const n = e.kind === 'lane' ? `lane${e.grade}` : e.kind; log[n] = (log[n] || 0) + 1; }
    g.events.length = 0;
  }
  finishMow(g);
  return { g, log, score: mowScore(g), ok: g.short >= MOW.goal, medals: MOWING_MISSION.medals };
}

// =====================================================================================================================
// The refuse round
/** A lorry as js/controllers.js drives it, simply; `go` -1..1, `brake` what it brakes with (m/s²) */
export function stepLorry(t, input, dt) {
  const D = { speed: 11, reverse: 2.6, acc: 1.5, brake: 6, base: 4.45 };
  let a = 0;
  if (input.go > 0) a = t.speed < 0 ? D.brake * input.go : D.acc * input.go * (1 - t.speed / D.speed); else if (input.go < 0) a = t.speed > 0 ? D.brake * input.go : t.speed > -D.reverse ? D.acc * input.go : 0;
  a -= Math.sign(t.speed) * Math.min(Math.abs(t.speed) / dt, input.go ? 0.25 : 0.6);
  t.speed += a * dt;
  if (!input.go && Math.abs(t.speed) < 0.05) t.speed = 0;
  t.steer = (t.steer || 0) + (clamp(input.steer, -1, 1) - (t.steer || 0)) * Math.min(1, dt * 6);
  const lock = Math.atan(Math.min(Math.tan(0.6), (D.base * 4.6) / Math.max(1, t.speed * t.speed)));
  t.heading = wrap(t.heading + (t.speed * Math.tan(t.steer * lock) / D.base) * dt);
  t.x += Math.sin(t.heading) * t.speed * dt; t.z += Math.cos(t.heading) * t.speed * dt;
}
const aimAt = (t, x, z) => wrap(Math.atan2(x - t.x, z - t.z) - t.heading);
/** The round's driver: skill 1 stops to the hand's breadth, presses with the hopper full, takes the corners at a walk */
export function refuseBot(g, skill = 1, rnd = Math.random) {
  const t = { x: REFUSE_MISSION.start.x, z: REFUSE_MISSION.start.z, heading: REFUSE_MISSION.start.heading, speed: 0 }, p = {}, miss = STOPS.map(() => (1 - skill) * (rnd() - 0.5) * 6), top = 7.2 + (1 - skill) * 2.2;
  let slack = 0, way, past = false;
  const parked = (s) => PARKED.reduce((d, c) => { const k = Math.abs(s - c.s); return k < 13 ? d - Math.sign(c.d) * (1 - Math.max(0, k - 7) / 6) * (Math.sign(c.d) > 0 ? 0.15 : 1.15) : d; }, -1.15);
  const input = () => {
    const S = g.s, next = nextStop(g);
    let want = top, press = false;
    if (g.dock) return backIn();
    // the way: a point ahead on the round, over to the free side beside a parked car
    const reach = 5 + Math.abs(t.speed) * 0.6, q = routePoint(ROUND, S + reach, parked(S + reach * 0.8), p);
    const bend = Math.abs(wrap(routePoint(ROUND, Math.min(ROUND.length, S + 11), 0, {}).heading - routePoint(ROUND, S + 1, 0, {}).heading));
    want = Math.min(want, bend > 0.7 ? 2.6 + (1 - skill) * 3 : bend > 0.25 ? 4.6 + (1 - skill) * 2.5 : 99);
    if (g.t < 1.5) want = 2;
    const home = !next && !g.at && g.emptied > 0;
    if (home && S > ROUND.length - 16) { // over the crossing and past the yard: then backwards
      const W = [[-1196, 1604], [-1204, 1615], [-1214.5, 1629.5]]; way ??= 0;
      if (way < 2 && Math.hypot(W[way][0] - t.x, W[way][1] - t.z) < 4.5) way++;
      const f = Math.hypot(W[2][0] - t.x, W[2][1] - t.z);
      return { go: way === 2 && f < 1.2 || past ? ((past = true), t.speed > 0.1 ? -0.5 : -0.3) : t.speed < 2.4 ? 0.8 : -0.2, steer: past ? 0 : clamp(aimAt(t, ...W[way]) * 2.4, -1, 1), press: g.hopper > 0 };
    }
    if (next && next.far !== undefined) {
      const d = (next.x - t.x) * next.tx + (next.z - t.z) * next.tz - REFUSE.tail + miss[next.i]; // (to where the tail is beside the pile)
      if (d > -1 && d < 60 && Math.abs(S - next.s) < 60) want = Math.min(want, Math.sqrt(Math.max(0, 2 * (1.6 + (1 - skill) * 1.6) * (d - 0.15))));
      if (Math.abs(d) < 0.35 || (next.rated && !next.done)) want = 0;
    }
    if (g.at || g.crew.some((c) => c.mode !== 'step') || g.stops.some((s) => s.neighbour?.state === 'run' && skill > 0.3)) { want = 0; slack = (1 - skill) * 1.2; }
    if ((slack -= DT) > 0) want = 0;
    // the press: when a loader waits for room, or on the way once it is worth it
    if (g.press <= 0 && ((g.hopper >= REFUSE.hopper * (skill > 0.3 ? 0.7 : 0.4) && (t.speed > 1 || g.crew.some((c) => c.wait))) || g.crew.some((c) => c.wait) || g.stops.some((s) => s.neighbour?.wait))) press = true;
    return { go: want < 0.05 ? (t.speed > 0.05 ? -clamp(t.speed * 0.6, 0.15, 0.5) : 0) : clamp((want - t.speed) * 0.8, -0.45 - (1 - skill) * 0.4, 1), steer: clamp(aimAt(t, q.x, q.z) * 2.0, -1, 1), press };
  };
  let shunt = 0;
  function backIn() {
    const d = dockPose(t), press = g.hopper > 0 && g.press <= 0;
    if (g.tip > 0 || (d.ok = g.dock.ok && d.gap < REFUSE.dock.gap + 0.35)) return { go: t.speed < -0.05 ? 0.4 : 0, steer: 0, press };
    // backwards along the gate's line: the rear axle is steered onto it, a stretch ahead of where it is
    const ax = t.x - Math.sin(t.heading) * 1.45, az = t.z - Math.cos(t.heading) * 1.45, N = REFUSE.gate, out = (ax - N.x) * N.nx + (az - N.z) * N.nz, off = (ax - N.x) * -N.nz + (az - N.z) * N.nx;
    if (shunt > 0) { shunt -= DT; return { go: t.speed > 2 ? 0 : 0.7, steer: clamp(-d.turn * 1.8 + off * 0.35, -1, 1), press }; }
    if (d.gap < 4 && (Math.abs(d.side) > 1 || Math.abs(d.turn) > 0.2)) shunt = 5;
    const to = Math.max(-1.5, out - 5.5), a = wrap(Math.atan2(ax - (N.x + N.nx * to), az - (N.z + N.nz * to)) - t.heading);
    return { go: t.speed < -(d.gap < 3 ? 0.8 : 2.2) ? 0.1 : -0.7, steer: clamp(-a * 2.6, -1, 1), press };
  }
  return { t, input };
}
export function playRefuse(skill = 1, { limit = 700, rnd = Math.random, trace = null } = {}) {
  const g = createRound(), bot = refuseBot(g, skill, rnd), { t } = bot, log = {};
  let clock = 0;
  while (clock < limit && !g.done) {
    clock += DT;
    const inp = bot.input();
    if (inp.press) pressNow(g);
    stepLorry(t, inp, DT);
    stepRound(g, t, DT);
    for (const e of g.events) { const n = e.kind === 'stop' ? `stop${e.grade}` : e.kind === 'press' ? (e.good ? 'press' : 'pressWeak') : e.kind; log[n] = (log[n] || 0) + 1; trace?.(g, t, e); }
    g.events.length = 0;
  }
  return { g, t, log, score: refuseScore(g), ok: !!g.done };
}
