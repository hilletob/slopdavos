import assert from 'node:assert/strict';
import test from 'node:test';
import { startMatch, stepMatch } from '../js/missions-data-hockey.js';
import { ARENA_RINK, HOCKEY_PENALTY_MISSION, createArenaMatch } from '../js/missions-data-ice.js';
import { DT, NONE, SEEDS, decent, good, masher, playMatch, reach, sound, sum, wins } from './helpers/hockey-bots.mjs';

// tests/missions-hockey-matches.test.mjs — whole matches in the ice stadium played by bots with seeds, which hold the
// balance where it was tuned (the engine's parts: tests/missions-hockey.test.mjs; the pond: -pond.test.mjs).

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
  assert.equal(reach(SEEDS.slice(0, 20).map((s) => playMatch(s, () => NONE)), M, 'bronze'), 0);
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
