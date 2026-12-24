import { EISBAHN } from './landmark-buildings-data.js';
import { msg } from './messages.js';

// js/missions-data-curling.js
// Curling on the Eisbahn's hard court (js/missions-data.js spreads CURLING_MISSIONS into MISSIONS; js/missions-curling.js has the
// runtime). No three.js and no DOM in here (tests/missions-curling.test.mjs plays whole matches with bots).
//
// The sheet (World Curling's rules): 45.72 × 4.75 m; the tee lines 17.375 m either side of its middle, the hog lines 6.40 m
// inside them, the back lines 1.83 m behind them, the hacks 3.66 m behind them; the house's rings 0.15 (button), 0.61, 1.22 and
// 1.83 m. Local frame: s along the sheet (0 the middle, + towards the house played at), t across (+ to the thrower's right). The
// stones (19.96 kg, 0.145 m radius) slide with a constant deceleration (less while swept), curl towards their turn, more as
// they slow, and meet elastically.
//
// The match: mixed doubles, the pairs' game of the Olympics, shortened: two ends, four stones each thrown in turn (five in a full
// game). Every end begins with a stone of either pair already lying there: a guard before the house for those who throw first,
// one just behind the button for those who throw last. They count. Until the fourth stone of an end nothing may be knocked out of
// play: what was is put back, and the stone that did it is taken off. Only one side scores in an end: a point for every stone
// nearer to the button than the other side's best. Who scores throws first in the next end. The visitors throw last in the first.
// And as in the real game, the thrower gets up and sweeps his own stone.
//
// A throw: the player says where the stone is to go (the skip's broom in the house), which way it turns (so it comes round a
// guard) and whether it is a draw, to stop there, or a take-out, to knock away what lies there. Then the weight: the bar runs up
// and down while the line sways a little; let go on the mark. And while it slides, sweep: it runs further and straighter, as
// long as the arms last. Points for the ends and for good stones, times a multiplier for one good stone after another.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const COURT = EISBAHN.court;
const COURT_C = { x: COURT.reduce((s, p) => s + p[0], 0) / 4, z: COURT.reduce((s, p) => s + p[1], 0) / 4 };
const LONG = { x: COURT[3][0] - COURT[0][0], z: COURT[3][1] - COURT[0][1] }, LONG_L = Math.hypot(LONG.x, LONG.z);
export const SHEET = {
  x: COURT_C.x, z: COURT_C.z, ux: LONG.x / LONG_L, uz: LONG.z / LONG_L,
  halfL: 22.86, halfW: 2.375, tee: 17.375, hog: 10.975, back: 19.205, hack: 21.035, rings: [0.15, 0.61, 1.22, 1.83]
};
export const sheetLocal = (x, z, S = SHEET) => { const dx = x - S.x, dz = z - S.z; return { s: dx * S.ux + dz * S.uz, t: dx * -S.uz + dz * S.ux }; };
export const sheetWorld = (s, t, S = SHEET) => ({ x: S.x + S.ux * s - S.uz * t, z: S.z + S.uz * s + S.ux * t });
export const sheetHeading = (S = SHEET) => Math.atan2(S.ux, S.uz);

export const CURL = {
  stoneR: 0.145, ends: 2, each: 4,
  release: -11.6, // s: the stone leaves the hand just before the near hog line
  decel: 0.5, sweptDecel: 0.41, // m/s² (sim units; the sim runs `speed` times real time)
  curl: 0.075, sweptCurl: 0.6, // the sideways pull at a crawl; swept, less of it
  bounce: 0.9,
  minV: 4.0, maxV: 7.2, // m/s at release: power 0..1
  aimMax: 0.085, // rad either way
  hit: 0.84, // the power of a take-out
  speed: 1.7, quick: 2.6, // the sim's pace: the player's stones, the visitors'
  bar: 1.55, // s the bar takes from nothing to full
  sway: 0.0042, swayS: 1.15, // rad, s: the line sways while the weight builds up
  tired: 4.6, // s of holding on before the sway grows
  sweep: 5.2, // s (sim) of sweeping the arms have in them for one stone
  spot: { s: [7.5, 19.4], t: [-1.9, 1.9], v: 1.6 }, // m: where the broom may stand, m/s it is moved
  placed: { guard: -3.35, house: 0.465 }, protect: 3, // m from the tee: the stones lying there at the start; no knocking out with the first three
  points: { end: 400, lost: 150, win: 500, button: 90, four: 60, eight: 35, knock: 80, guard: 25 },
  multMax: 4,
  foe: { power: 0.034, aim: 0.0085 } // the visitors' hands: how far off they are (power, rad)
};
export const ME = 0, FOE = 1;
export const stoneSpeed = (power) => CURL.minV + (CURL.maxV - CURL.minV) * clamp(power, 0, 1);

// --- The stones ------------------------------------------------------------------------------------------------------------
/** A stone leaving the hand: from the release point along `aim` (rad, + to the right), `turn` +1 (clockwise: curls to the right) or -1 */
export function releaseStone(power, aim, turn, team = ME) {
  const v = stoneSpeed(power), a = clamp(aim, -CURL.aimMax * 1.2, CURL.aimMax * 1.2);
  return { s: CURL.release, t: 0, vs: Math.cos(a) * v, vt: Math.sin(a) * v, spin: Math.sign(turn) || 1, inPlay: true, moving: true, team, out: null };
}
/** One step of the stones (sim seconds); `cur` is swept by `sweep` (0..1). Returns true while any moves; `ev`: what happened */
export function slideStones(stones, dt, cur = null, sweep = 0, ev = null, fine = 0.01) {
  const R = CURL.stoneR, steps = Math.max(1, Math.ceil(dt / fine)), h = dt / steps;
  let moving = false;
  for (let k = 0; k < steps; k++) {
    moving = false;
    for (const st of stones) {
      if (!st.inPlay || !st.moving) continue;
      const v = Math.hypot(st.vs, st.vt);
      if (v < 0.01) { st.moving = false; st.vs = st.vt = 0; continue; }
      const w = st === cur ? sweep : 0, nv = Math.max(0, v - (CURL.decel + (CURL.sweptDecel - CURL.decel) * w) * h);
      const c = (st.spin * CURL.curl * (1 + (CURL.sweptCurl - 1) * w) * h) / (0.35 + v * 0.55), ux = st.vs / v, uy = st.vt / v;
      let vs = ux * nv - uy * c, vt = uy * nv + ux * c;
      const v2 = Math.hypot(vs, vt);
      if (v2 > nv && v2 > 0) { vs *= nv / v2; vt *= nv / v2; } // (the curl must not speed it up)
      st.vs = vs; st.vt = vt; st.s += vs * h; st.t += vt * h;
      if (nv <= 0) { st.moving = false; st.vs = st.vt = 0; } else moving = true;
      if (Math.abs(st.t) > SHEET.halfW - R) { st.inPlay = st.moving = false; st.out = 'side'; ev?.push({ kind: 'out', stone: st }); } else if (st.s - R > SHEET.back) { st.inPlay = st.moving = false; st.out = 'back'; ev?.push({ kind: 'out', stone: st }); }
    }
    // equal masses meet along the line of their centres
    for (let i = 0; i < stones.length; i++) {
      const a = stones[i];
      if (!a.inPlay) continue;
      for (let j = i + 1; j < stones.length; j++) {
        const b = stones[j];
        if (!b.inPlay || (!a.moving && !b.moving)) continue;
        const dx = b.s - a.s, dy = b.t - a.t, d = Math.hypot(dx, dy);
        if (d >= 2 * R || d < 1e-6) continue;
        const nx = dx / d, ny = dy / d, push = (2 * R - d) / 2, rel = (a.vs - b.vs) * nx + (a.vt - b.vt) * ny;
        a.s -= nx * push; a.t -= ny * push; b.s += nx * push; b.t += ny * push;
        if (rel <= 0) continue;
        const J = (rel * (1 + CURL.bounce)) / 2;
        a.vs -= J * nx; a.vt -= J * ny; b.vs += J * nx; b.vt += J * ny;
        a.moving = b.moving = a.struck = b.struck = true; b.spin *= 0.3;
        ev?.push({ kind: 'knock', a, b, v: rel });
        moving = true;
      }
    }
  }
  return moving;
}
/** Where a stone thrown so comes to rest with nothing in its way: { s, t, path? } */
export function rest(power, aim, turn, path = null) {
  const st = releaseStone(power, aim, turn);
  for (let i = 0; i < 900 && st.moving && Math.abs(st.t) < 6 && st.s < 60; i++) { st.inPlay = true; const v = Math.hypot(st.vs, st.vt); slideFree(st, 0.05, v); if (path && i % 3 === 0) path.push([st.s, st.t]); }
  return { s: st.s, t: st.t };
}
function slideFree(st, dt, v) {
  const nv = Math.max(0, v - CURL.decel * dt), c = (st.spin * CURL.curl * dt) / (0.35 + v * 0.55), ux = st.vs / v, uy = st.vt / v;
  let vs = ux * nv - uy * c, vt = uy * nv + ux * c;
  const v2 = Math.hypot(vs, vt);
  if (v2 > nv && v2 > 0) { vs *= nv / v2; vt *= nv / v2; }
  st.vs = vs; st.vt = vt; st.s += vs * dt; st.t += vt * dt;
  if (nv <= 0.005) st.moving = false;
}
/** The power whose stone stops `s` metres along */
export const drawPower = (s) => clamp((Math.sqrt(2 * CURL.decel * (s - CURL.release)) - CURL.minV) / (CURL.maxV - CURL.minV), 0, 1);
/** The throw for a spot: { power, aim, turn }: a draw stops on it, a take-out runs over it */
export function throwFor(spot, turn, hit = false) {
  const power = hit ? CURL.hit : drawPower(spot.s);
  let aim = spot.t / (spot.s - CURL.release);
  for (let i = 0; i < 4; i++) aim += (spot.t - crossAt(power, aim, turn, spot.s)) / (spot.s - CURL.release);
  return { power, aim: clamp(aim, -CURL.aimMax, CURL.aimMax), turn };
}
/** Where a free stone is across the sheet when it passes (or stops short of) `s` */
function crossAt(power, aim, turn, s) {
  const st = releaseStone(power, aim, turn);
  for (let i = 0; i < 900 && st.moving && st.s < s; i++) slideFree(st, 0.04, Math.hypot(st.vs, st.vt));
  return st.t;
}

// --- The score ----------------------------------------------------------------------------------------------------------------
const toButton = (st) => Math.hypot(st.s - SHEET.tee, st.t);
export const inHouse = (st) => st.inPlay && toButton(st) - CURL.stoneR <= SHEET.rings[3];
/** An end's points: { team, n } (n 0: nobody has a stone in the house) */
export function countEnd(stones) {
  const best = [Infinity, Infinity];
  for (const st of stones) if (inHouse(st)) best[st.team] = Math.min(best[st.team], toButton(st));
  if (best[0] === Infinity && best[1] === Infinity) return { team: null, n: 0 };
  const team = best[0] < best[1] ? 0 : 1;
  return { team, n: stones.filter((st) => st.team === team && inHouse(st) && toButton(st) < best[1 - team]).length };
}

// --- The visitors' skip (and ours, who makes a suggestion) ----------------------------------------------------------------
/** How good a position is for `team`; `left`: stones still to come in the end */
export function worth(stones, team, left) {
  const c = countEnd(stones), end = c.team === null ? 0 : c.team === team ? c.n : -c.n;
  let sum = end * (left ? 62 : 100);
  if (left) for (const st of stones) {
    if (!st.inPlay) continue;
    const d = toButton(st), mine = st.team === team ? 1 : -1;
    if (d < 1.98) sum += mine * (8 + 14 * (1 - d / 1.98)); else if (st.s > SHEET.hog && Math.abs(st.t) < 0.9) sum += mine * 5; // (a guard)
  }
  return sum;
}
/** The throws worth thinking about: draws round the button and to a guard's place, take-outs of the other side's stones */
export function options(stones, team, left) {
  const out = [], add = (spot, hit) => { for (const turn of [1, -1]) out.push({ spot, hit, turn }); };
  for (const ds of [-0.7, -0.15, 0.3]) for (const t of [-0.7, -0.25, 0.25, 0.7]) add({ s: SHEET.tee + ds, t }, false);
  if (left > 3) for (const t of [-0.35, 0.35]) add({ s: SHEET.tee - 3.4, t }, false);
  for (const st of stones) if (st.inPlay && st.team !== team && st.s > SHEET.hog + 1) for (const dt of [-0.13, 0, 0.13]) add({ s: st.s, t: st.t + dt }, true);
  return out;
}
/** What the first stones of an end may not do: a stone of the other side knocked out of play goes back, and all as it was */
function broken(before, after, team) { return before.some((st, i) => st.team !== team && !after[i].inPlay); }
/** The position after throw `o`, thrown as it was meant; `safe`: nothing may be knocked out yet */
export function tryThrow(stones, o, team, safe = false, dp = 0, da = 0) {
  const th = (o.th ??= throwFor(o.spot, o.turn, o.hit)), before = stones.filter((st) => st.inPlay), list = before.map((st) => ({ ...st })), cur = releaseStone(th.power + dp, th.aim + da, th.turn, team);
  list.push(cur);
  for (let i = 0; i < 700 && slideStones(list, 0.06, null, 0, null, 0.03); i++);
  if (cur.inPlay && cur.s + CURL.stoneR < SHEET.hog && !cur.struck) cur.inPlay = false;
  return safe && broken(before, list, team) ? before.map((st) => ({ ...st })) : list;
}
/** The best of the options, a few at a time: { list, i, best, score }; think(p, n) thinks on, true when done. Each is thrown
 *  three times, as meant and a little off either way (the sure throw beats the daring one), the best three then answered by
 *  the other side */
const OFF = [[0, 0, 0.5], [0.022, 0.0035, 0.25], [-0.022, -0.0035, 0.25]];
export const startPlan = (stones, team, left, safe = false) => ({ stones, team, left, safe, list: options(stones, team, left), i: 0, k: 0, top: null, answers: null, best: null, score: -Infinity });
export function think(p, n = 3) {
  for (; n > 0 && p.i < p.list.length; n--, p.i++) {
    const o = p.list[p.i];
    o.v = 0;
    for (const [dp, da, w] of OFF) { const after = tryThrow(p.stones, o, p.team, p.safe, dp, da); if (!dp) o.after = after; o.v += w * worth(after, p.team, p.left); }
  }
  if (p.i < p.list.length) return false;
  if (!p.top) p.top = [...p.list].sort((a, b) => b.v - a.v).slice(0, p.left > 0 ? 3 : 1);
  for (; n > 0 && p.k < p.top.length; n--) {
    const o = p.top[p.k];
    if (!p.answers) { p.answers = p.left > 0 ? options(o.after, 1 - p.team, 0).filter((q) => q.hit || Math.abs(q.spot.t) < 0.3) : []; p.worst = p.left > 0 ? Infinity : o.v; p.a = 0; }
    for (let c = 0; c < 3 && p.a < p.answers.length; c++, p.a++) p.worst = Math.min(p.worst, worth(tryThrow(o.after, p.answers[p.a], 1 - p.team), p.team, p.left - 1));
    if (p.a < p.answers.length) continue;
    const v = p.left > 0 ? 0.55 * o.v + 0.45 * p.worst : o.v;
    if (v > p.score) { p.score = v; p.best = o; }
    p.k++; p.answers = null;
  }
  return p.k >= p.top.length;
}

// --- The match --------------------------------------------------------------------------------------------------------------------
export function createMatch(seed = 1) {
  let a = (seed * 2654435761) >>> 0;
  const rand = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
  const g = {
    rand, brain: 3 /* (throws thought through a frame: fewer on a phone) */, end: 1, first: ME, thrown: 0, stones: [], phase: 'think', wait: 0, plan: null, spot: { s: SHEET.tee, t: 0 }, turn: 1, hit: false, charge: 0, dir: 1, holdT: 0, sway: 0, cur: null, arms: 1, sweeping: false,
    score: [0, 0], ends: [], points: 0, mult: 1, best: 1, good: 0, log: [], events: [], t: 0, over: false, settle: 0, aimed: null, before: null
  };
  setUp(g);
  nextStone(g);
  return g;
}
/** The two stones that lie there when an end begins */
function setUp(g) {
  const lie = (team, ds) => ({ s: SHEET.tee + ds, t: 0, vs: 0, vt: 0, spin: 1, inPlay: true, moving: false, team, out: null, placed: true });
  g.stones = [lie(g.first, CURL.placed.guard), lie(1 - g.first, CURL.placed.house)];
}
const gauss = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
/** Whose stone it is now */
export const turnOf = (g) => (g.thrown % 2 === 0 ? g.first : 1 - g.first);
export const stonesLeft = (g) => 2 * CURL.each - g.thrown;
const say = (g, e) => g.events.push(e);
function nextStone(g) {
  g.phase = 'think'; g.wait = 0; g.cur = null; g.charge = 0; g.dir = 1; g.holdT = 0; g.arms = 1; g.sweeping = false;
  g.plan = startPlan(g.stones, turnOf(g), stonesLeft(g) - 1, g.thrown < CURL.protect);
  say(g, { kind: 'turn', team: turnOf(g), n: Math.floor(g.thrown / 2) + 1 });
}
/** The line now: the throw for the spot, off by the sway */
export const lineNow = (g) => { const th = throwFor(g.spot, g.turn, g.hit); return { ...th, aim: th.aim + g.sway }; };

/**
 * One frame. `input`: { s, t (-1..1: the broom moved up the sheet, to the right), hold (the weight, then the sweeping), turn, hit (pressed) }
 */
export function stepCurling(g, input, dt) {
  if (g.over || dt <= 0) return g;
  g.t += dt;
  if (g.phase === 'think') {
    const done = think(g.plan, g.brain), team = turnOf(g);
    g.wait += dt;
    if (!done || (team === FOE && g.wait < 1.3)) return g;
    const o = g.plan.best;
    if (team === ME) { g.spot = { ...o.spot }; g.turn = o.turn; g.hit = o.hit; g.phase = 'aim'; g.armed = false; say(g, { kind: 'aim', spot: g.spot, hit: g.hit }); } else {
      const th = throwFor(o.spot, o.turn, o.hit);
      deliver(g, th.power + gauss(g.rand) * CURL.foe.power, th.aim + gauss(g.rand) * CURL.foe.aim, o.turn, FOE);
    }
    return g;
  }
  if (g.phase === 'aim') {
    if (g.charging) {
      g.holdT += dt;
      const C = CURL, late = Math.max(0, g.holdT - C.tired);
      g.charge += (g.dir * dt) / C.bar;
      if (g.charge >= 1) { g.charge = 1; g.dir = -1; } else if (g.charge <= 0) { g.charge = 0; g.dir = 1; }
      g.sway = C.sway * (1 + late * 0.8) * Math.sin((g.holdT / C.swayS) * Math.PI * 2 + g.phase0);
      if (!input.hold) { g.charging = false; const th = lineNow(g); g.aimed = { spot: { ...g.spot }, hit: g.hit, off: g.charge - th.power }; deliver(g, g.charge, th.aim, g.turn, ME); }
    } else {
      const P = CURL.spot;
      g.sway = 0;
      if (input.s || input.t) { g.spot.s = clamp(g.spot.s + (input.s || 0) * P.v * dt, P.s[0], P.s[1]); g.spot.t = clamp(g.spot.t + (input.t || 0) * P.v * 0.7 * dt, P.t[0], P.t[1]); }
      if (input.turn) { g.turn = -g.turn; say(g, { kind: 'flip' }); }
      if (input.hit) { g.hit = !g.hit; say(g, { kind: 'mode' }); }
      if (!input.hold) g.armed = true; else if (g.armed) { g.charging = true; g.charge = 0; g.dir = 1; g.holdT = 0; g.phase0 = g.rand() * 6.28; }
    }
    return g;
  }
  if (g.phase === 'slide') {
    const mine = g.cur.team === ME, sim = dt * (mine ? CURL.speed : CURL.quick), ev = [];
    g.sweeping = mine && !!input.hold && g.cur.moving && g.arms > 0 && g.armed;
    if (!input.hold) g.armed = true;
    if (g.sweeping) g.arms = Math.max(0, g.arms - sim / CURL.sweep);
    const moving = slideStones(g.stones, sim, g.cur, g.sweeping ? 1 : 0, ev);
    for (const e of ev) say(g, e);
    if (moving) { g.settle = 0; return g; }
    if ((g.settle += dt) < 0.9) return g;
    if (g.thrown < CURL.protect && broken(g.lay, g.stones, g.cur.team)) { say(g, { kind: 'putBack', team: g.cur.team }); g.stones = g.lay; if (g.cur.team === ME) g.mult = 1; } else judge(g);
    g.thrown++;
    if (g.thrown < 2 * CURL.each) { nextStone(g); return g; }
    const c = countEnd(g.stones);
    if (c.team !== null) g.score[c.team] += c.n;
    if (c.team === ME) g.points += c.n * CURL.points.end; else if (c.team === FOE) g.points = Math.max(0, g.points - c.n * CURL.points.lost);
    g.ends.push(c);
    say(g, { kind: 'end', n: g.end, team: c.team, points: c.n });
    g.phase = 'tally'; g.wait = 0;
    return g;
  }
  if (g.phase === 'tally' && (g.wait += dt) > 3.4) {
    if (g.end >= CURL.ends) { g.over = true; g.phase = 'done'; if (g.score[ME] > g.score[FOE]) g.points += CURL.points.win; say(g, { kind: 'over' }); return g; }
    // (who scored throws first; after a blank end it stays as it was)
    const c = g.ends[g.ends.length - 1];
    if (c.team !== null) g.first = c.team;
    g.end++; g.thrown = 0;
    setUp(g);
    nextStone(g);
  }
  return g;
}
function deliver(g, power, aim, turn, team) {
  g.before = g.stones.filter((st) => st.inPlay && st.team !== team && inHouse(st));
  g.cur = releaseStone(power, aim, turn, team);
  g.stones = g.stones.filter((st) => st.inPlay);
  g.lay = g.stones.map((st) => ({ ...st })); // (as they lay before it)
  g.stones.push(g.cur);
  g.phase = 'slide'; g.settle = 0; g.armed = false; g.arms = 1; g.sway = 0;
  say(g, { kind: 'throw', team });
}
/** The hog line's rule, and what the player's stone was worth */
function judge(g) {
  const st = g.cur, P = CURL.points;
  if (st.inPlay && st.s + CURL.stoneR < SHEET.hog && !st.struck) { st.inPlay = false; st.out = 'hog'; say(g, { kind: 'hog', team: st.team }); }
  if (st.team !== ME) return;
  const d = toButton(st), knocked = g.before.filter((q) => !inHouse(q)).length;
  let pts = 0, what = null;
  if (inHouse(st)) { const e = d - CURL.stoneR; [pts, what] = e <= SHEET.rings[0] ? [P.button, 'button'] : e <= SHEET.rings[1] ? [P.four, 'four'] : e <= SHEET.rings[2] ? [P.eight, 'eight'] : [0, null]; } else if (st.inPlay && Math.abs(st.t) < 0.95 && st.s < SHEET.tee - 1.9) [pts, what] = [P.guard, 'guard'];
  if (knocked) { pts += knocked * P.knock; what = 'knock'; }
  if (pts > 0) { g.good++; const got = pts * g.mult; g.points += got; say(g, { kind: 'shot', what, n: knocked, points: got, mult: g.mult }); g.mult = Math.min(CURL.multMax, g.mult + 1); g.best = Math.max(g.best, g.mult); } else { g.mult = 1; if (!st.out) say(g, { kind: 'shot', what: null, points: 0 }); else if (st.out !== 'hog') say(g, { kind: 'lost' }); }
}
/** What the skip calls while the player's stone slides: 'sweep' (it comes up short), 'off', or null */
export function call(g) {
  const st = g.cur;
  if (g.phase !== 'slide' || st.team !== ME || !st.moving || !g.aimed || g.aimed.hit || st.struck) return null;
  const v2 = st.vs * st.vs + st.vt * st.vt, stop = st.s + v2 / (2 * CURL.decel), want = g.aimed.spot.s;
  return stop < want - 0.18 ? 'sweep' : 'off';
}

// --- Words and the mission -----------------------------------------------------------------------------------------------------------
const SHOT = { button: ['On the button!', 'Auf den Button!'], four: ['In the four-foot', 'Im innersten Ring'], eight: ['In the eight-foot', 'Im zweiten Ring'], guard: ['A guard', 'Eine Guard'], knock: ['Take-out!', 'Take-out!'] };
export const CURL_TEXT = {
  shot: (e) => (e.what === 'knock' && e.n > 1 ? msg('Double take-out!  +{p}', 'Doppel-Take-out!  +{p}', { p: e.points }) : msg(`${SHOT[e.what][0]}  +{p}`, `${SHOT[e.what][1]}  +{p}`, { p: e.points })),
  putBack: (e) => (e.team === ME ? 'Too early for a take-out: the stones go back' : 'The visitors knocked too early: the stones go back'),
  end: (e) => (e.team === null ? msg('End {n}: nobody scores', 'End {n}: keine Punkte', { n: e.n }) : e.team === ME ? msg('End {n}: {p} for Davos', 'End {n}: {p} für Davos', { n: e.n, p: e.points }) : msg('End {n}: {p} for the visitors', 'End {n}: {p} für die Gäste', { n: e.n, p: e.points })),
  stone: (n) => msg('Your stone {n} of {of}', 'Dein Stein {n} von {of}', { n, of: CURL.each }),
  result: (g) => msg('Davos {a} : {b} Visitors', 'Davos {a} : {b} Gäste', { a: g.score[ME], b: g.score[FOE] })
};
const HACK = sheetWorld(-SHEET.hack, 0);
export const CURLING_MISSION = {
  id: 'curling',
  rules: 2, // (a match; it was eight stones alone)
  board: 'curling-2',
  title: 'Curling: mixed doubles against the visitors',
  intro: 'A mixed doubles match on the ice of the Eisbahn: two ends against a visiting pair, four stones each in turn, and one of each side lies there already. Before the fourth stone nothing may be knocked out of play. Only one side scores in an end, a point for every stone nearer to the button than the other\'s best. Move the skip\'s broom to where the stone is to go (W A S D), choose which way it turns (Q), so that it comes round a guard, and whether it is a draw or a take-out (E). Hold Space for the weight and let go on the mark, while the line sways. Then sweep with Space: the stone runs further and straighter, as long as your arms last. Listen to the skip.',
  mode: 'person',
  season: 'winter',
  time: 'golden',
  features: ['curling'],
  scoreMode: true,
  score: (state) => state.game.points,
  medals: { gold: 2500, silver: 1500, bronze: 600 },
  colour: '#8f6bff',
  icon: 'curling',
  finish: 'Hands are shaken, and the winners buy the first round: that is the custom.',
  start: { x: HACK.x, z: HACK.z, heading: sheetHeading() },
  props: [],
  createState() { return { game: createMatch(1 + Math.floor(Math.random() * 1e6)) }; },
  update() {},
  summary(state) {
    const g = state.game;
    return [CURL_TEXT.result(g), msg('{n} good stones of {of} · best multiplier ×{x}', '{n} gute Steine von {of} · bester Faktor ×{x}', { n: g.good, of: CURL.each * CURL.ends, x: g.best })];
  },
  objectives: [1, 2].map((n) => ({
    id: `end${n}`,
    title: n === 1 ? 'First end' : 'Second end',
    check(_ctx, state) {
      const g = state.game, mine = turnOf(g) === ME;
      const text = msg('{r} · {left} stones to come', '{r|t} · noch {left} Steine', { r: CURL_TEXT.result(g), left: g.end === n ? stonesLeft(g) : 0 });
      const hint = g.phase === 'aim' ? (g.charging ? 'Let go on the mark' : 'Place the broom, then hold Space for the weight') : g.phase === 'slide' && mine ? 'Hold Space: sweep' : g.phase === 'think' && !mine ? 'The visitors are thinking …' : null;
      return { done: n < CURL.ends ? g.end > n || g.over : g.over, progress: clamp((g.end > n ? 8 : g.thrown) / (2 * CURL.each), 0, 1), text, target: null, hint };
    }
  }))
};
export const CURLING_MISSIONS = [CURLING_MISSION];
