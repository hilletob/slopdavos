import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACK, spineDistance } from '../js/missions-data-ice.js';
import { MISSIONS } from '../js/missions-data.js';
import { medalFor } from '../js/missions-progress.js';
import { CURL, CURLING_MISSION as M, FOE, ME, SHEET, call, countEnd, createMatch, drawPower, releaseStone, rest, sheetLocal, sheetWorld, slideStones, startPlan, stepCurling, think, throwFor, turnOf } from '../js/missions-data-curling.js';
import { playCurling } from './helpers/curling-bots.mjs';

// tests/missions-curling.test.mjs — the curling match (js/missions-data-curling.js): the sheet, the slide, the curl and the
// sweeping, the stones' knocks, the end's count, the rules of mixed doubles, the skip's plan, the medals

const lie = (team, ds, t = 0) => ({ s: SHEET.tee + ds, t, vs: 0, vt: 0, spin: 1, inPlay: true, moving: false, team, out: null });

test('the sheet by the rules, on the hard court beside the track', () => {
  assert.ok(MISSIONS.includes(M)); assert.deepEqual([M.scoreMode, M.rules, M.board], [true, 2, 'curling-2']);
  const w = sheetWorld(SHEET.tee, 0.5), l = sheetLocal(w.x, w.z);
  assert.ok(Math.abs(l.s - SHEET.tee) < 1e-9 && Math.abs(l.t - 0.5) < 1e-9);
  assert.ok(Math.abs(SHEET.tee - SHEET.hog - 6.4) < 1e-9 && spineDistance(SHEET.x, SHEET.z) > TRACK.r + 5);
});

test('a throw for a spot stops there, curls round to its side; swept, it runs further and straighter', () => {
  for (const turn of [1, -1]) for (const spot of [{ s: SHEET.tee, t: 0 }, { s: SHEET.tee - 3, t: 0.8 }]) {
    const th = throwFor(spot, turn), r = rest(th.power, th.aim, turn);
    assert.ok(Math.hypot(r.s - spot.s, r.t - spot.t) < 0.35, `${turn}: ${r.s.toFixed(2)}, ${r.t.toFixed(2)}`);
  }
  const p = drawPower(SHEET.tee), run = (sweep) => { const st = releaseStone(p, 0, 1), list = [st]; for (let i = 0; i < 2000 && slideStones(list, 0.02, st, sweep); i++); return st; };
  const [free, swept] = [run(0), run(1)];
  assert.ok(free.t > 0.5, 'clockwise curls to the right'); assert.ok(swept.out === 'back' || swept.s > free.s + 1);
  const hit = throwFor({ s: SHEET.tee, t: 0.4 }, 1, true); assert.equal(hit.power, CURL.hit);
});

test('stones pass their speed on along the line of their centres', () => {
  const a = { ...lie(ME, -3), vs: 3, moving: true }, b = lie(FOE, 0), list = [a, b], ev = [];
  for (let i = 0; i < 2000 && slideStones(list, 0.02, null, 0, ev); i++);
  assert.ok(ev.some((e) => e.kind === 'knock')); assert.ok(b.s > SHEET.tee + 1 && Math.abs(a.s - SHEET.tee) < 0.8);
});

test('only one side scores: a point for each stone nearer than the other side\'s best', () => {
  assert.deepEqual(countEnd([]), { team: null, n: 0 });
  assert.deepEqual(countEnd([lie(ME, 0.1), lie(ME, 0.6), lie(FOE, 1), lie(ME, 1.4)]), { team: ME, n: 2 });
  assert.deepEqual(countEnd([lie(ME, 0.9), lie(FOE, -0.3)]), { team: FOE, n: 1 });
  assert.deepEqual(countEnd([lie(FOE, 2.3), lie(ME, -1.95)]), { team: ME, n: 1 }, 'touching the ring counts');
});

test('an end begins with a stone of either side; nothing may be knocked out before the fourth stone', () => {
  const g = createMatch(1);
  assert.equal(turnOf(g), ME); assert.deepEqual(g.stones.map((s) => [s.team, +(s.s - SHEET.tee).toFixed(3)]), [[ME, CURL.placed.guard], [FOE, CURL.placed.house]]);
  const go = (input, n = 1) => { for (let i = 0; i < n; i++) stepCurling(g, input, 1 / 60); };
  while (g.phase !== 'aim') go({});
  g.stones[0].t = 1.6; g.spot = { s: g.stones[1].s, t: 0 }; g.hit = true; go({});
  // (a take-out straight at the visitors' stone, let go on the mark)
  while (g.phase === 'aim') go({ hold: !(g.charging && g.charge > CURL.hit - 0.02) });
  const seen = []; while (g.phase === 'slide') { go({}); seen.push(...g.events.splice(0).map((e) => e.kind)); }
  assert.ok(seen.includes('putBack'), seen.join(' '));
  assert.equal(g.stones.length, 2); assert.equal(g.thrown, 1); assert.ok(g.stones.every((s) => s.inPlay));
});

test('the skip finds the plain things: he draws into an empty house and takes out a lone stone at the end', () => {
  const plan = (stones, team, left) => { const p = startPlan(stones, team, left); while (!think(p)); return p.best; };
  assert.equal(plan([], ME, 0).hit, false);
  const best = plan([lie(FOE, 0), lie(FOE, 0.4, 0.25)], ME, 0); assert.ok(best, 'a plan'); assert.equal(plan([lie(FOE, 0.05)], ME, 0).hit, true);
});

test('he calls for the brooms when the stone comes up short', () => {
  const g = createMatch(2); while (g.phase !== 'aim') stepCurling(g, {}, 1 / 60);
  g.spot = { s: SHEET.tee, t: 0 }; g.hit = false; g.aimed = { spot: g.spot, hit: false }; g.phase = 'slide';
  g.cur = releaseStone(drawPower(SHEET.tee - 1.5), 0, 1); assert.equal(call(g), 'sweep');
  g.cur = releaseStone(drawPower(SHEET.tee + 0.5), 0, 1); assert.equal(call(g), 'off');
});

test('the medals: a steady hand wins gold, no hand at all hardly a bronze', () => {
  const median = (o) => { const r = []; for (let seed = 1; seed <= 7; seed++) r.push(playCurling({ ...o, seed })); const p = r.map((g) => g.points).sort((a, b) => a - b); return { p: p[3], won: r.filter((g) => g.score[ME] > g.score[FOE]).length, g: r[0] }; };
  const good = median({ hand: 0.008, eye: 0.85 }), fair = median({ hand: 0.035, eye: 0.4 }), poor = median({ hand: 0.1, eye: 0, sweeps: false });
  assert.equal(medalFor(good.p, M.medals, true), 'gold', `good: ${good.p}, ${good.won} won`);
  assert.equal(medalFor(fair.p, M.medals, true), 'silver', `fair: ${fair.p}`);
  assert.ok(['bronze', null].includes(medalFor(poor.p, M.medals, true)), `poor: ${poor.p}`);
  assert.ok(good.won > poor.won + 1);
  const state = { game: good.g }; assert.ok(M.objectives.every((o) => o.check({}, state).done)); assert.equal(M.summary(state).length, 2);
});
