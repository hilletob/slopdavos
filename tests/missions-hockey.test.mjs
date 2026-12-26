import assert from 'node:assert/strict';
import test from 'node:test';
import { CAMERA, CHANGE, DUEL, SKATING, SQUADS, Tape, aimOf, chance, createMatch, followPlay, goalText, inPicture, matchHint, matchLead, matchLine, matchSummary, nameOf, nextMan, passTo, situation, skate, startMatch, stepMatch } from '../js/missions-data-hockey.js';
import { ARENA_RINK, HOCKEY_PENALTY_MISSION, createArenaMatch, seededRandom } from '../js/missions-data-ice.js';
import { POND, POND_MISSION, POND_RINK, createPondMatch, inPond } from '../js/missions-data-outdoor.js';
import { germanOf } from '../js/messages.js';
import { medalFor } from '../js/missions-progress.js';
import { DT, decent, good, masher, oneTrick, playMatch } from './helpers/hockey-bots.mjs';

// tests/missions-hockey.test.mjs — the hockey engine (js/missions-data-hockey.js): the ice, the duels, the goalie, and
// whole matches played by bots (tests/helpers/hockey-bots.mjs) with seeds, which hold the balance where it was tuned.

const none = { x: 0, y: 0, shoot: false, pass: false, sprint: false };
const step = (g, inp = none, n = 1) => { for (let i = 0; i < n; i++) stepMatch(g, DT, { ...none, ...inp }); };
const kinds = (g) => g.events.map((e) => e.kind);
/** In play, everybody far away but those placed */
function scene(place, { rink = ARENA_RINK, seed = 1, skaters = 5 } = {}) {
  const g = createMatch({ rink, rand: seededRandom(seed), rules: { skaters } });
  g.phase = 'play';
  g.players.forEach((p, i) => Object.assign(p, { x: -20 + i, y: i % 2 ? 12 : -12, vx: 0, vy: 0, stun: 99 }, place[i] ? { stun: 0, ...place[i] } : {}));
  g.puck.x = 0; g.puck.y = -14;
  return g;
}
const holds = (g, i) => { g.puck.holder = i; g.puck.last = i; if (i < g.n) g.me = i; };

// --- The ice -------------------------------------------------------------------------------------------------------------------
const skater = () => ({ x: 0, y: 0, vx: 0, vy: 0, h: 0, stamina: 1, puffed: false, stop: 0, stopSide: 1, stun: 0, slow: 0, push: 0, gait: 0, lean: 0 });
const run = (p, mx, my, s, sprint = false) => { for (let t = 0; t < s; t += DT) skate(p, mx, my, sprint, DT); return Math.hypot(p.vx, p.vy); };

test('skating: up to speed in a couple of seconds, the sprint on top, and out of breath after it', () => {
  const p = skater();
  assert.ok(run(p, 1, 0, 0.5) > 2.5, 'away quickly');
  const v = run(p, 1, 0, 2.5);
  assert.ok(v > 7.2 && v <= SKATING.speed + 0.05, `${v} m/s`);
  assert.ok(run(p, 1, 0, 1.2, true) > SKATING.speed + 0.8, 'the sprint');
  run(p, 1, 0, 3, true);
  assert.equal(p.puffed, true, 'held on to, it runs dry');
  assert.ok(run(p, 1, 0, 1.5, true) < SKATING.speed, 'and then he is slower than without it');
});

test('skating: momentum carries on, a turn carves, against the way it is a hard stop', () => {
  const p = skater();
  run(p, 1, 0, 3);
  const x0 = p.x;
  run(p, 0, 0, 1);
  assert.ok(p.x - x0 > 6, 'he glides on');
  assert.ok(Math.hypot(p.vx, p.vy) > 5.5);
  // a quarter turn: the way follows the skates, with most of the speed
  run(p, 1, 0, 1);
  skate(p, 0, 1, false, DT);
  assert.ok(p.vx > 6, 'not at once');
  const v = run(p, 0, 1, 0.9);
  assert.ok(p.vy > 5 && Math.abs(p.vx) < 1.6, `round the bend (${p.vx.toFixed(1)}, ${p.vy.toFixed(1)})`);
  assert.ok(v > 5, 'a carve is no brake');
  // the hard stop
  let t = 0, snow = 0;
  while (p.vy > 0.5 && t < 2) { skate(p, 0, -1, false, DT); snow = Math.max(snow, p.stop); t += DT; }
  assert.ok(t < 0.7, `stopped in ${t.toFixed(2)} s`);
  assert.ok(snow > 0.6, 'the skates across');
});

// --- The duels --------------------------------------------------------------------------------------------------------------------
test('a poke takes a wind-up and finds the puck, not the man: the body shields it, and at nothing it costs', () => {
  const at = (side, pokerY) => {
    const g = scene({ 0: { x: 0, y: pokerY, h: pokerY > 0 ? -Math.PI / 2 : Math.PI / 2 }, 6: { x: -0.9, y: 0, h: 0, side } });
    holds(g, 6); g.players[6].immune = 0; g.puck.x = 0; g.puck.y = side;
    step(g, { shoot: true });
    assert.equal(g.puck.holder, 6, 'not in the same moment');
    for (let i = 0; i < 20 && g.puck.holder === 6; i++) { g.players[6].x = -0.9; g.players[6].y = 0; g.players[6].h = 0; g.players[6].side = side; g.players[6].ai.t = 9; g.players[6].wind = -1; step(g, { shoot: true }); }
    return g;
  };
  assert.ok(kinds(at(0.4, 1.3)).includes('poke'), 'from the side the puck is on');
  assert.notEqual(at(0.4, 1.3).puck.holder, 6);
  const miss = scene({ 0: { x: 0, y: 0 }, 6: { x: 8, y: 0, h: Math.PI } });
  holds(miss, 6);
  step(miss, { shoot: true }, 30);
  assert.ok(miss.players[0].slow > 0 && miss.players[0].pokeCd > 0, 'off balance after a poke at nothing');
  assert.ok(miss.players[0].pokeCd <= DUEL.cooldown);
});

test('a body check is the sprint into him, by the closing speed and the angle: not at a stroll, not without the sprint, not from behind', () => {
  const hit = (v, from, sprint = true) => {
    const back = from === 'behind', g = scene({ 0: { x: back ? -2.4 : 0, y: 0, h: 0, vx: v }, 6: { x: back ? 0 : 2.4, y: 0, h: back ? 0 : Math.PI, vx: back ? 2 : -1 } });
    holds(g, 6); g.players[6].ai.t = 9;
    for (let i = 0; i < 40; i++) { g.players[6].ai.x = g.players[6].x + (back ? 5 : -5); g.players[6].ai.y = 0; g.players[6].ai.t = 9; step(g, { x: Math.min(1, v / SKATING.speed), sprint }); if (kinds(g).includes('check')) return g; }
    return null;
  };
  const g = hit(7, 'front');
  assert.ok(g, 'at full speed from the front');
  assert.notEqual(g.puck.holder, 6, 'the puck is loose');
  assert.ok(g.players[6].stun > 0.4);
  assert.equal(hit(1.5, 'front'), null, 'a stroll into him moves nobody');
  assert.equal(hit(7, 'front', false), null, 'skating into him is no check yet');
  assert.equal(hit(7.5, 'behind'), null, 'not into his back');
});

// --- The puck ------------------------------------------------------------------------------------------------------------------------
test('shots: a tap is a wrist shot, held a slapshot; the stick picks the corner; into the net it is a goal', () => {
  const fire = (hold, y) => {
    const g = scene({ 0: { x: 18, y: 0 } });
    holds(g, 0);
    g.goalies[1].x = 40; // (nobody in the goal)
    for (let t = 0; t < hold; t += DT) step(g, { shoot: true, x: 0.3, y });
    step(g, { x: 0.3, y });
    const v = Math.hypot(g.puck.vx, g.puck.vy);
    for (let i = 0; i < 90 && g.phase === 'play'; i++) step(g);
    return { g, v };
  };
  const tap = fire(0.03, 1), slap = fire(0.75, 1);
  assert.ok(tap.v < 23 && slap.v > 32, `${tap.v.toFixed(0)} and ${slap.v.toFixed(0)} m/s`);
  let left = 0;
  for (const y of [1, -1]) { const { g } = fire(0.03, y); assert.equal(g.phase, 'goal'); assert.ok(g.puck.y * y > 0, 'the corner asked for'); left++; assert.equal(g.us, 1); assert.equal(g.stats.myGoals, 1); }
  assert.equal(left, 2);
  const g = scene({ 0: { x: 18, y: 0 } });
  assert.ok(Math.abs(aimOf(g, g.players[0], 1, 0).y) < 0.6 && aimOf(g, g.players[0], 1, 0).goal);
  assert.equal(aimOf(g, { ...g.players[0], x: -20 }, 1, 0).goal, false, 'not from the other end');
});

test('a pass goes to the mate the stick points at, and the player goes with it: at once, to meet it, first time if he likes', () => {
  const g = scene({ 0: { x: 5, y: 0 }, 1: { x: 18, y: -5 }, 2: { x: 5, y: 9 } });
  holds(g, 0);
  assert.equal(passTo(g, g.players[0], 1, -0.4).i, 1);
  assert.equal(passTo(g, g.players[0], 0, 1).i, 2);
  step(g, { pass: true, x: 1, y: -0.4 });
  assert.equal(g.puck.to, 1);
  assert.equal(g.me, 1, 'he is the receiver while the puck is on its way');
  assert.equal(situation(g), 'receive');
  assert.equal(g.events.find((e) => e.kind === 'switch').why, 'pass');
  // the stick still where the pass was sent: he does not run away from it
  const h = scene({ 0: { x: 5, y: 0 }, 1: { x: 18, y: -5 } });
  holds(h, 0);
  step(h, { pass: true, x: 1, y: -0.4 });
  for (let i = 0; i < 90 && h.puck.holder !== 1; i++) step(h, { x: 1, y: -0.4 });
  assert.equal(h.puck.holder, 1, 'it arrives');
  assert.equal(situation(h), 'puck');
  // wound up meanwhile: the one-timer
  for (let i = 0; i < 90 && !kinds(g).includes('shot'); i++) step(g, { shoot: true });
  const shot = g.events.find((e) => e.kind === 'shot');
  assert.ok(shot?.one && shot.by === 1, 'the one-timer');
  // the pass pressed meanwhile: on at once
  const k = scene({ 0: { x: 0, y: 0 }, 1: { x: 10, y: -6 }, 2: { x: 11, y: 7 } });
  holds(k, 0);
  step(k, { pass: true, x: 1, y: -0.6 }); step(k);
  step(k, { pass: true, y: 1 });
  for (let i = 0; i < 90 && k.puck.to !== 2; i++) step(k, { x: 0.01, y: 0.5 });
  assert.equal(k.puck.to, 2, 'one touch and it goes on');
  assert.equal(k.me, 2);
});

test('the player is always the man with the puck: a mate who picks up a loose one becomes him', () => {
  const g = scene({ 0: { x: -10, y: 0 }, 3: { x: 4, y: 3 } });
  Object.assign(g.puck, { x: 4.6, y: 3, vx: 0, vy: 0 });
  step(g, none, 20);
  assert.equal(g.puck.holder, 3);
  assert.equal(g.me, 3);
  for (const s of [3, 4]) for (const rink of [ARENA_RINK, POND_RINK]) playMatch(s, decent(s), { rink, rules: rink === POND_RINK ? createPondMatch(1).rules : {}, watch: (m) => { if (m.phase === 'play' && m.puck.holder >= 0 && m.puck.holder < m.n) assert.equal(m.me, m.puck.holder); } });
});

test('the change of men: by the button to the marked one, the stick picks the way; by itself when he is out of the play', () => {
  const place = { 0: { x: 10, y: 0 }, 1: { x: 6, y: -8 }, 2: { x: 4, y: 9 }, 3: { x: -8, y: 1 }, 6: { x: -3, y: 0, h: Math.PI } };
  const g = scene(place);
  holds(g, 6); g.players[6].ai.t = 9; Object.assign(g.puck, { x: -4, y: 0 });
  assert.equal(nextMan(g), 3, 'the one goal side of the puck');
  assert.equal(nextMan(g, 0, -1), 1, 'the stick to the left: the man there');
  assert.equal(nextMan(g, 0, 1), 2);
  g.changed = 0; step(g, { y: 1 });
  assert.equal(g.next, 2, 'marked before the button is pressed');
  step(g, { y: 1, pass: true });
  assert.equal(g.me, 2);
  // left alone, too far off: the change comes by itself, not at once
  const h = scene({ ...place, 0: { x: 20, y: 10 } });
  holds(h, 6); h.changed = -9; Object.assign(h.puck, { x: -4, y: 0 });
  let at = -1;
  for (let i = 0; i < 120 && at < 0; i++) { Object.assign(h.players[6], { x: -3, y: 0, vx: 0, vy: 0, wind: -1 }); h.players[6].ai.t = 9; holds(h, 6); step(h); if (h.me !== 0) at = i * DT; }
  assert.ok(at >= CHANGE.hold - 0.05 && at < 0.8, `after ${at} s`);
  assert.equal(h.me, 3);
  // in the middle of a poke he stays who he is
  const k = scene({ ...place, 0: { x: 20, y: 10, poke: 0, pokeWind: 0.6 } });
  holds(k, 6); k.changed = -9; Object.assign(k.puck, { x: -4, y: 0 });
  for (let i = 0; i < 24; i++) { k.players[6].ai.t = 9; step(k); }
  assert.equal(k.me, 0);
});

test('in whole matches the changes nobody asked for are rare and never come twice in a moment', () => {
  for (const s of [1, 2, 3, 4, 5, 6]) {
    const g = playMatch(s, decent(s)), all = g.log.filter((e) => e.kind === 'switch'), auto = all.filter((e) => e.why === 'auto');
    assert.ok(auto.length < 25, `${auto.length} in a match`);
    for (const a of auto) { const before = all.filter((e) => e.t < a.t).at(-1); if (before) assert.ok(a.t - before.t > CHANGE.every - 0.02, `${(a.t - before.t).toFixed(2)} s after the last`); }
  }
});

test('the deke: the stick flicked across pulls the puck over quicker than the hands go', () => {
  const pull = (flick) => {
    const g = scene({ 0: { x: 0, y: 0, vx: 5 } });
    holds(g, 0);
    step(g, { x: 0.3, y: 0.95 }, 5);
    if (!flick) step(g, { x: 1 }, 20);
    const from = g.players[0].side;
    step(g, { x: 0.3, y: -0.95 }, 9);
    return { by: Math.abs(g.players[0].side - from), deke: kinds(g).includes('deke') };
  };
  const quick = pull(true), slow = pull(false);
  assert.ok(quick.deke && !slow.deke);
  assert.ok(quick.by > 0.7 && quick.by > slow.by + 0.2, `${quick.by.toFixed(2)} m against ${slow.by.toFixed(2)}`);
});

test('the boards give the puck back, the posts ring, and it never leaves the ice', () => {
  const g = scene({});
  Object.assign(g.puck, { x: 0, y: 10, vx: 6, vy: 20, last: 0 });
  step(g, none, 40);
  assert.ok(g.puck.vy < 0, 'back from the boards');
  let posts = 0;
  for (let i = -20; i <= 20; i++) {
    const h = scene({});
    h.goalies[1].x = 40;
    Object.assign(h.puck, { x: 20, y: ARENA_RINK.postY + i * 0.004, vx: 30, vy: 0, last: 0, shot: 1, shotBy: 0, shotT: 0 });
    step(h, none, 30);
    if (kinds(h).includes('post')) posts++;
  }
  assert.ok(posts > 15, `${posts} of 41 off the post`);
  // a hundred pucks anywhere, any way
  const rnd = seededRandom(4);
  for (const rink of [ARENA_RINK, POND_RINK]) for (let i = 0; i < 100; i++) {
    const h = scene({}, { rink, skaters: rink === POND_RINK ? 3 : 5 });
    Object.assign(h.puck, { x: (rnd() - 0.5) * 30, y: (rnd() - 0.5) * 20, vx: (rnd() - 0.5) * 70, vy: (rnd() - 0.5) * 70, last: 0 });
    for (let k = 0; k < 60; k++) {
      step(h);
      const p = h.puck;
      if (rink === ARENA_RINK) assert.ok(Math.abs(p.x) <= 30 && Math.abs(p.y) <= 15, `(${p.x}, ${p.y})`); else assert.ok(inPond(p.x + POND.centre.x, p.y + POND.centre.z), `(${p.x}, ${p.y})`);
    }
  }
});

// --- The goalie ------------------------------------------------------------------------------------------------------------------------
/** Penalties only, `each` of them against the same goalie: how often it is a goal */
function penalties(bot, n, { each = 5, keeper = 2, seed = 1 } = {}) {
  let goals = 0, taken = 0;
  for (let i = 0; i < n / each; i++) {
    const g = createMatch({ rink: ARENA_RINK, rand: seededRandom(seed * 1000 + i), rules: { periods: 1, periodS: 0.02, soRounds: 99, soMax: 99, keepers: [keeper] } });
    startMatch(g);
    const b = bot(i);
    for (let t = 0; t < 400 && !(g.so && g.so.us.length >= each); t += DT) stepMatch(g, DT, b(g, DT));
    taken += g.so.us.length;
    goals += g.so.us.filter((r) => r === 'goal').length;
  }
  return goals / taken;
}

test('no single trick beats the goalie: the best spot, corner and wind-up score under half, a player who reads him does better', () => {
  let best = 0, what = '';
  for (const x of [17, 19, 21, 22.5]) for (const y of [0, 3, 6]) for (const side of [-1, 1]) for (const charge of [0.05, 0.35, 0.72]) {
    const q = penalties(() => oneTrick({ x, y, side, charge }), 20, { seed: 2 });
    if (q > best) { best = q; what = `${x}, ${y}, side ${side}, ${charge} s`; }
  }
  assert.ok(best <= 0.45, `${(best * 100).toFixed(0)} % from ${what}`);
  const good = penalties((i) => decent(i + 1), 100, { seed: 3 });
  assert.ok(good > 0.28 && good < 0.65, `${(good * 100).toFixed(0)} % for who makes him move`);
  assert.ok(penalties((i) => masher(i + 1), 40, { seed: 3 }) < 0.1, 'hammering the button from the centre spot gets nowhere');
});

test('the goalie: he covers a puck under him, gives rebounds, and a pass across beats him more often than a plain shot', () => {
  const g = scene({});
  const k = g.goalies[1];
  Object.assign(g.puck, { x: k.x - 0.3, y: k.y, vx: 0, vy: 0, last: 6 });
  step(g, none, 40);
  assert.equal(g.phase, 'whistle');
  // the same shot from the slot, he set for it or following a pass from the other side
  const from = (late, seed) => {
    const h = scene({ 0: { x: 19, y: -3, h: 0.3 } }, { seed });
    const q = h.goalies[1];
    if (late) Object.assign(q, { y: 0.75, ty: 5, set: 0 }); else Object.assign(q, { y: -0.6, ty: -3, tx: 19, set: 1 });
    holds(h, 0);
    step(h, { shoot: true, x: 0.3, y: -1 }); step(h, { x: 0.3, y: -1 });
    let rebound = false;
    for (let i = 0; i < 40 && h.phase === 'play'; i++) { step(h); if (kinds(h).includes('save') && h.puck.holder < 0 && Math.hypot(h.puck.vx, h.puck.vy) > 1) rebound = true; }
    return { goal: h.us > 0, rebound };
  };
  let set = 0, moved = 0, rebounds = 0;
  for (let s = 1; s <= 40; s++) { const a = from(false, s), b = from(true, s); if (a.goal) set++; if (a.rebound) rebounds++; if (b.goal) moved++; }
  assert.ok(moved > set + 15, `${set} goals of 40 when he is set, ${moved} when he is late`);
  assert.ok(rebounds > 10, `${rebounds} rebounds`);
  assert.ok(chance(g, 0, 20, 0) > chance(g, 0, 8, 0) && chance(g, 0, 20, 0) > chance(g, 0, 24, 9), 'near and in front is better');
});

// --- Whole matches -------------------------------------------------------------------------------------------------------------------------
const SEEDS = Array.from({ length: 40 }, (_, i) => i + 1);
const sum = (l, f) => l.reduce((a, g) => a + f(g), 0) / l.length;
const wins = (l) => l.filter((g) => g.us > g.them).length;
/** Nothing stuck, nothing lost: the puck and everybody on the ice at all times, the clock always moving on */
function sound(g, rink) {
  let last = 0, at = 0;
  return (m, t) => {
    if (m.played + m.t !== last) { last = m.played + m.t; at = t; }
    // (asked thirteen thousand times a match: the words are put together only when something is wrong)
    if (t - at >= 1) assert.fail('the match stands still');
    for (const p of m.players) if (!(Math.abs(p.x) <= rink.halfL + 2 && Math.abs(p.y) <= 30)) assert.fail(`player ${p.i} (${p.x}, ${p.y})`);
    const k = m.puck;
    if (!(Math.abs(k.x) <= (rink === ARENA_RINK ? 30.01 : 32) && Math.abs(k.y) <= (rink === ARENA_RINK ? 15.01 : 30) && k.z < 6)) assert.fail(`the puck (${k.x}, ${k.y}, ${k.z})`);
  };
}

const reach = (l, m, step) => { const order = ['bronze', 'silver', 'gold']; return l.filter((g) => order.indexOf(medalFor(matchLead(g), m.medals, true)) >= order.indexOf(step)).length; };

test('the HCD\'s match, five against five: goals, shots and saves on both sides, and the steps of the pay where they belong', () => {
  const played = (bot, seeds = SEEDS) => seeds.map((s) => playMatch(s, bot(s), { watch: sound(null, ARENA_RINK) }));
  const mash = played(masher, SEEDS.slice(0, 20)), fair = played(decent), best = played(good), M = HOCKEY_PENALTY_MISSION;
  assert.ok(wins(mash) <= 3, `the masher wins ${wins(mash)} of 20`);
  assert.ok(wins(fair) >= 26 && wins(fair) <= 38, `the decent player wins ${wins(fair)} of 40`);
  assert.ok(reach(fair, M, 'silver') >= 18, `the decent player reaches silver ${reach(fair, M, 'silver')} times of 40`);
  assert.ok(reach(best, M, 'gold') >= 15 && reach(best, M, 'silver') >= 24, `the good one gold ${reach(best, M, 'gold')} times, silver ${reach(best, M, 'silver')}`);
  assert.ok(reach(fair, M, 'gold') <= 24, 'and gold is no gift');
  for (const l of [mash, fair, best]) {
    assert.ok(l.every((g) => g.phase === 'done' && g.n === 5 && g.players.length === 10), 'they all end');
    assert.ok(l.every((g) => g.us !== g.them), 'and none in a draw');
    const goals = sum(l, (g) => g.us + g.them);
    assert.ok(goals > 2.8 && goals < 8, `${goals.toFixed(1)} goals a match`);
  }
  assert.ok(sum(fair, (g) => g.stats.shots[0]) > 6 && sum(fair, (g) => g.stats.shots[1]) > 3, 'shots on both sides');
  assert.ok(sum(fair, (g) => g.stats.saves[0]) > 1.8 && sum(fair, (g) => g.stats.saves[1]) > 3, 'saves on both sides');
  assert.ok(sum(fair, (g) => g.log.filter((e) => e.why === 'stuck').length) < 0.3, 'hardly ever a stuck puck');
  const took = sum(fair, (g) => g.took);
  assert.ok(took > 190 && took < 260, `${took.toFixed(0)} s with the stoppages`);
  // who stands there gets nothing
  assert.equal(reach(SEEDS.slice(0, 20).map((s) => playMatch(s, () => none)), M, 'bronze'), 0);
});

test('five of them keep their places: nobody crowds the puck, the points and the box hold', () => {
  let near = 0, most = 0, n = 0, points = 0, attack = 0, box = 0, own = 0;
  for (const s of [1, 2, 3, 4, 5, 6, 7, 8]) playMatch(s, decent(s), { watch: (g) => {
    if (g.phase !== 'play') return;
    n++;
    for (const side of g.sides) { const c = side.filter((p) => Math.hypot(p.x - g.puck.x, p.y - g.puck.y) < 3).length; near += c / 2; if (c >= 4) most++; }
    const h = g.puck.holder;
    if (h >= 0 && h < 3 && g.puck.x > 14) { attack++; points += g.sides[0].filter((p) => p.slot > 2 && p.x > 3 && p.x < 15).length; }
    if (h >= 5 && g.puck.x < -14) { own++; box += g.sides[0].filter((p) => p.x < -8).length; }
  } });
  assert.ok(near / n < 1.4, `${(near / n).toFixed(2)} of a team within 3 m of the puck`);
  assert.ok(most / n < 0.02, `four of a team at it ${((100 * most) / n).toFixed(1)} % of the time`);
  assert.ok(points / attack > 1.3, `${(points / attack).toFixed(2)} at the points while the forwards attack`);
  assert.ok(box / own > 3.4, `${(box / own).toFixed(2)} back in the own zone`);
});

test('the Lions get better from period to period', () => {
  const them = [0, 0, 0], us = [0, 0, 0];
  for (const s of SEEDS) { let p = 1; playMatch(s + 100, decent(s), { watch: (g) => { for (const e of g.log.splice(0)) if (e.kind === 'goal' && !e.so) (e.team ? them : us)[p - 1]++; p = g.period; } }); }
  assert.ok(us[0] - them[0] > us[2] - them[2] + 4, `us ${us.join(' ')}, them ${them.join(' ')}`);
});

test('a draw goes to penalties, in turns, and they are decided', () => {
  let seen = 0;
  for (const s of SEEDS) {
    const g = createArenaMatch(s);
    startMatch(g);
    g.phase = 'play'; g.period = 3; g.clock = 59.99; g.us = g.them = 2;
    const b = decent(s);
    for (let t = 0; t < 400 && g.phase !== 'done'; t += DT) stepMatch(g, DT, b(g, DT));
    assert.equal(g.phase, 'done');
    if (!g.so) continue; // (somebody scored as the horn went)
    seen++;
    const n = g.so.us.length, m = g.so.them.length;
    assert.ok(n - m === 0 || n - m === 1, 'in turns');
    assert.equal(Math.abs(g.us - g.them), 1);
    assert.ok(Math.max(n, m) <= g.rules.soMax);
  }
  assert.ok(seen > 30);
});

test('the pond: three against three, to five or the clock, then the next goal', () => {
  const all = SEEDS.concat(SEEDS.map((s) => s + 40)), play = (bot, seeds = all) => seeds.map((s) => playMatch(s + 500, bot(s), { rink: POND_RINK, rules: createPondMatch(1).rules, watch: sound(null, POND_RINK) }));
  const mash = play(masher, SEEDS.slice(0, 20)), fair = play(decent), best = play(good), M = POND_MISSION;
  for (const g of [...mash, ...fair, ...best]) {
    assert.equal(g.phase, 'done');
    assert.equal(g.players.length, 6);
    assert.ok(Math.max(g.us, g.them) === POND.firstTo || g.clock >= POND.clockS - 0.1, `${g.us}:${g.them} at ${g.clock}`);
    assert.ok(g.us <= POND.firstTo && g.them <= POND.firstTo && g.clock <= POND.capS + 1);
  }
  assert.ok(wins(mash) <= 3, `the masher wins ${wins(mash)} of 20`);
  assert.ok(wins(fair) >= 48 && wins(fair) <= 74, `the decent player wins ${wins(fair)} of 80`);
  assert.ok(reach(fair, M, 'silver') >= 36, `the decent player reaches silver ${reach(fair, M, 'silver')} times of 80`);
  assert.ok(reach(best, M, 'gold') >= 28, `the good one gold ${reach(best, M, 'gold')} times of 80`);
  assert.equal(reach(play(() => () => none, SEEDS.slice(0, 20)), M, 'bronze'), 0, 'who stands there gets nothing');
});

test('the pond\'s goal: between the boots and under the jackets\' height it counts, over them or beside them it does not', () => {
  const shot = (y, z) => {
    const g = scene({}, { rink: POND_RINK, skaters: 3 });
    Object.assign(g.puck, { x: 19, y, z, vx: 18, vy: 0, vz: z ? 0.9 : 0, last: 0, shot: 1, shotBy: 0, shotT: 0 });
    for (let i = 0; i < 40 && g.phase === 'play'; i++) step(g);
    return g.us;
  };
  assert.equal(shot(0, 0), 1);
  assert.equal(shot(0, 0.75), 0, 'over the jackets');
  assert.equal(shot(POND.postHalf + 0.5, 0), 0, 'beside them');
});

// --- The missions ------------------------------------------------------------------------------------------------------------------------------
test('the buttons\' meanings and the switch to the better placed man', () => {
  const g = createArenaMatch(3);
  assert.equal(situation(g), 'watch');
  startMatch(g);
  assert.equal(situation(g), 'faceoff');
  assert.equal(matchHint(g), 'Face-off: press as the puck drops');
  // quick on the draw: won; before the drop: too early
  while (g.dropWon < 0) step(g);
  step(g, { shoot: true });
  assert.equal(g.events.find((e) => e.kind === 'draw').team, 0);
  const h = createArenaMatch(3);
  startMatch(h);
  step(h, { shoot: true });
  step(h, none, 200);
  assert.deepEqual([h.events.find((e) => e.kind === 'draw').team, h.events.find((e) => e.kind === 'draw').early], [1, true]);
  const c = scene({ 0: { x: 20, y: 0 }, 1: { x: -8, y: 2 }, 6: { x: -4, y: 0, h: Math.PI } });
  holds(c, 6);
  assert.equal(situation(c), 'chase');
  step(c, { pass: true });
  assert.equal(c.me, 1);
});

test('the camera: up the ice behind the play, the man and the puck in the picture, never in the stands, on a phone held upright too', () => {
  const s = {};
  for (const [rink, rules, reachOf, views] of [[ARENA_RINK, {}, { back: 36, side: 11, top: 11.6 }, [[844 / 390, 0.02], [1.78, 0.02], [390 / 844, 0.06]]], [POND_RINK, createPondMatch(1).rules, { back: 33, side: 17, top: 15 }, [[844 / 390, 0.015], [390 / 844, 0.035]]]]) for (const [aspect, most] of views) {
    let n = 0, out = 0, lost = 0;
    for (const seed of [1, 2, 3, 4]) {
      let C = null;
      playMatch(seed, decent(seed), { rink, rules, watch: (g) => {
        const me = g.players[g.me];
        C = followPlay(C, { puck: g.puck, me, to: g.puck.to >= 0 ? g.players[g.puck.to] : null, aspect, goalX: rink.goalX, reach: reachOf }, DT);
        if (!(Math.abs(C.x) <= reachOf.back && Math.abs(C.y) <= reachOf.side && C.z <= reachOf.top && C.z > 6)) assert.fail(`(${C.x}, ${C.y}, ${C.z})`);
        if (!(Math.abs(C.a) <= 0.1 && C.lx > C.x)) assert.fail('not the way the team attacks');
        if (g.phase !== 'play') return;
        n++;
        inPicture(C, me.x, me.y, 0.9, aspect, s); if (Math.abs(s.sx) > 1 || Math.abs(s.sy) > 1) out++;
        inPicture(C, g.puck.x, g.puck.y, 0, aspect, s); if (Math.abs(s.sx) > 1 || Math.abs(s.sy) > 1) lost++;
      } });
    }
    assert.ok(out / n < most, `the man out of the picture ${((100 * out) / n).toFixed(1)} % of the time at ${aspect.toFixed(2)}`);
    assert.ok(lost / n < 0.02, `the puck ${((100 * lost) / n).toFixed(1)} %`);
  }
  // nearer before the goal, farther for a long pass
  const at = (x, to = null) => followPlay(null, { puck: { x, y: 0 }, me: { x: x - 1, y: 0 }, to, aspect: 1.78, goalX: 26, reach: { back: 36, side: 11, top: 11.6 } }, DT).d;
  assert.ok(at(19) <= CAMERA.wide.near + 0.6 && at(-5) >= CAMERA.wide.base - 0.1);
  let C = null;
  const v = { puck: { x: -5, y: 0 }, me: { x: -6, y: 0 }, to: { x: 15, y: 3 }, aspect: 1.78, goalX: 26, reach: { back: 36, side: 11, top: 11.6 } };
  for (let i = 0; i < 60; i++) C = followPlay(C, v, DT);
  assert.ok(C.d > CAMERA.wide.base + 1.5);
});

test('the replay: the last seconds of the match as they were, and nothing of the match touched', () => {
  const g = createArenaMatch(5), tape = new Tape(g, 3), b = decent(5), seen = [];
  startMatch(g);
  for (let t = 0; t < 12; t += DT) { stepMatch(g, DT, b(g, DT)); tape.record(g, DT); seen.push({ x: g.puck.x, y: g.puck.y, m: g.players[4].x, h: g.players[7].h }); }
  assert.ok(Math.abs(tape.length - 3) < 0.1);
  const before = JSON.stringify([g.puck, g.players[4]]);
  for (const s of [0, 1.13, 2.5, tape.length]) {
    const V = tape.show(s), was = seen[Math.round(seen.length - 1 - (tape.length - s) / DT)];
    assert.ok(Math.hypot(V.puck.x - was.x, V.puck.y - was.y) < 1.6 && Math.abs(V.players[4].x - was.m) < 0.6, `${s} s`);
  }
  assert.equal(JSON.stringify([g.puck, g.players[4]]), before);
  assert.equal(tape.view.phase, 'replay');
  tape.clear();
  assert.equal(tape.length, 0);
});

test('the replay runs at the pace of the match, whatever the frame rate', () => {
  for (const fps of [24, 35, 45, 60, 100]) {
    const g = createArenaMatch(5), tape = new Tape(g, 4.5), dt = 1 / fps;
    for (let t = 0; t < 9; t += dt) { g.puck.x = tape.t + dt; tape.record(g, dt); } // (the puck tells the time)
    assert.ok(tape.length >= 4.3, `${fps}: ${tape.length}`);
    const end = tape.show(tape.length).puck.x;
    for (const back of [0.5, 1.5, 3.4]) assert.ok(Math.abs(end - tape.show(tape.length - back).puck.x - back) < 0.01, `${fps} pictures a second, ${back} s before the end`);
  }
});

test('the names: everybody has one, no number twice in a team, the scorer is said in both languages', () => {
  for (const m of [HOCKEY_PENALTY_MISSION, POND_MISSION]) {
    const g = m.createState().game, h = m.hockey;
    assert.equal(g.n, h.skaters);
    for (const q of h.squads) { assert.equal(SQUADS[q].length, h.skaters); assert.equal(new Set(SQUADS[q].map(([n, name]) => n ?? name)).size, h.skaters); }
  }
  const g = createArenaMatch(1);
  assert.deepEqual(nameOf(g, ['hcd', 'zsc'], 5), SQUADS.zsc[0]);
  assert.equal(goalText(g, ['hcd', 'zsc'], 0, 2), 'Goal: 19 Flütsch, assist 27 Zinsli');
  assert.equal(germanOf('Goal: 19 Flütsch, assist 27 Zinsli', (v) => v), 'Tor: 19 Flütsch, Assist 27 Zinsli');
  assert.equal(goalText(createPondMatch(1), ['friends', 'locals'], 1), 'Goal: Andri');
});

test('the missions: ids and lists, the steps, the lead as the score, the lines in the panel', () => {
  assert.equal(HOCKEY_PENALTY_MISSION.id, 'hockey-penalty');
  assert.equal(HOCKEY_PENALTY_MISSION.board, 'hockey-penalty-3');
  assert.equal(POND_MISSION.board, 'seehofseeli-hockey-3');
  for (const m of [HOCKEY_PENALTY_MISSION, POND_MISSION]) assert.deepEqual([medalFor(3, m.medals, true), medalFor(2, m.medals, true), medalFor(1, m.medals, true), medalFor(0, m.medals, true)], ['gold', 'silver', 'bronze', null]);
  const state = HOCKEY_PENALTY_MISSION.createState(), g = state.game, [p1, p2, p3] = HOCKEY_PENALTY_MISSION.objectives;
  assert.equal(p1.check({}, state).done, false);
  g.phase = 'break';
  assert.equal(p1.check({}, state).done, true, 'with the horn');
  assert.equal(p2.check({}, state).done, false);
  g.period = 3; g.phase = 'so'; g.so = { side: 1, us: ['goal', 'save'], them: ['wide'] };
  assert.equal(p2.check({}, state).done, true);
  assert.equal(p3.check({}, state).done, false, 'the shoot-out belongs to the match');
  Object.assign(g, { us: 3, them: 2 });
  assert.equal(p3.check({}, state).text, 'HCD 3 : 2 ZSC · penalties ●○ / ○');
  g.phase = 'done';
  assert.equal(p3.check({}, state).done, true);
  assert.equal(HOCKEY_PENALTY_MISSION.score(state), 1);
  assert.equal(matchLead({ us: 1, them: 4 }), 0);
  assert.match(matchSummary(g)[0], /^Won 3 : 2 after penalties · your goals: 0 · assists: 0$/);
  assert.equal(matchLine(createPondMatch(1), ['You', 'Locals']), 'You 0 : 0 Locals · 3:00');
  const pond = POND_MISSION.createState(), [draw, game] = POND_MISSION.objectives;
  startMatch(pond.game);
  assert.equal(draw.check({}, pond).done, false);
  step(pond.game, none, 240);
  assert.equal(draw.check({}, pond).done, true, 'the puck is in play');
  assert.equal(game.check({}, pond).done, false);
  pond.game.phase = 'done';
  assert.equal(game.check({}, pond).done, true);
});
