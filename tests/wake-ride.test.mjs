import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MISSIONS } from '../js/missions-data.js';
import { eventOf } from '../js/calendar.js';
import { CABLE } from '../js/lake-sport-data.js';
import { POINTS, createWakeRider, scoreFlight, stepWake, wakeHeading } from '../js/wake-ride.js';
import { WAKE_CONTEST, WAKE_MEDALS, WAKE_MISSION as M, WAKE_RIVALS, createWakeContest, standings } from '../js/missions-data-wake.js';
import { byHand, wakeContest, wakeRun } from './helpers/wake-bots.mjs';

// tests/wake-ride.test.mjs — the wakeboard cable (js/wake-ride.js) and the contest at the Wake Weeks (js/missions-data-wake.js)

const go = (r, t) => (r.mode === 'dock' ? { act: t > 0.2 } : {}), median = (a) => a.sort((x, y) => x - y)[a.length >> 1];

test('the mission: at its event, a board of its own with a migration, the medals in order', () => {
  assert.ok(MISSIONS.includes(M)); assert.deepEqual([M.event, M.season, M.board], ['wakeweeks', 'summer', 'wake-weeks-1']); assert.ok(eventOf('wakeweeks').day < 7, 'the lake is still full');
  assert.match(readFileSync(new URL('../supabase/migrations/20261227150000_wake_weeks.sql', import.meta.url), 'utf8'), /'wake-weeks-1', 'wake-weeks', 'score'/);
  assert.ok(M.medals.gold > M.medals.silver && M.medals.silver > M.medals.bronze);
});
test('straight along the cable: to the end, round, and back; the chain is empty', () => {
  const { r, log } = byHand(go, (q) => q.passes >= 2, 80);
  assert.equal(r.passes, 2); assert.equal(r.falls, 0); assert.equal(r.total, 0); assert.equal(log.filter((e) => e.kind === 'bank').length, 2);
  assert.ok(r.t > 38 && r.t < 60, `${r.t}`);
  const q = createWakeRider(); assert.ok(Math.abs(wakeHeading(q) - CABLE.heading) < 0.01);
});
test('a loaded rope throws higher than a hop from standing knees', () => {
  const air = (cut) => { let top = 0; byHand((r, t) => (r.mode === 'dock' ? go(r, t) : r.mode === 'ride' && r.s > 14 && r.s < 24 ? { steer: cut, act: true } : {}), (r) => { top = Math.max(top, r.air?.peak || 0); return r.s > 48; }); return top; };
  assert.ok(air(0) > 0.4); assert.ok(air(-1) > air(0) * 2, `${air(-1)} ${air(0)}`);
});
test('the kicker: best let go at the lip; from behind it is a wall', () => {
  const ride = (from) => byHand((r, t) => (r.mode === 'dock' ? go(r, t) : { steer: Math.max(-1, Math.min(1, (5.8 - r.u) * 0.55 - r.vu * 0.45 + 0.17)), act: r.s > 50 && r.s < from }), (r) => r.s > 90).log.find((e) => e.kind === 'lip');
  assert.ok(ride(60.4).k > 0.8); assert.ok(ride(58).k < 0.3);
  const r = Object.assign(createWakeRider(), { mode: 'ride', dir: -1, s: 64, u: 5.8, v: 8 }); for (let i = 0; i < 60 && r.mode === 'ride'; i++) stepWake(r, { steer: -0.17, y: 0, act: false }, 1 / 60); assert.equal(r.mode, 'swim');
});
test('landings: pointing along is clean, across is a fall and the chain is gone', () => {
  const flight = (spin) => { const r = Object.assign(createWakeRider(), { mode: 'air', s: 90, v: 8, y: 0.02, vy: -3, dir: 1, chain: { points: 500, mult: 2, names: ['a'], n: 1 } }); r.air = { from: 'edge', time: 1.5, spin, spinV: 0, flip: 0, flipV: 0, grab: 0, peak: 2, y0: 0, load: 1, lip: 0 }; stepWake(r, { steer: 0, y: 0, act: false }, 1 / 60); return r; };
  assert.equal(flight(Math.PI).mode, 'ride'); assert.ok(flight(Math.PI).chain.points > 500);
  const down = flight(Math.PI / 2); assert.equal(down.mode, 'swim'); assert.equal(down.chain, null); assert.ok(down.events.some((e) => e.kind === 'crash' && e.lost === 1000));
  for (let i = 0; i < 60 * 6; i++) stepWake(down, { steer: 0, y: 0, act: false }, 1 / 60); assert.equal(down.mode, 'ride', 'pulled out again');
});
test('a trick\'s name and worth: more turns more points, sketchy less, a hop nothing', () => {
  const f = (o, q = 'clean') => scoreFlight({ from: 'edge', time: 1.6, spin: 0, flip: 0, grab: 0, peak: 2, load: 0.9, lip: 0, ...o }, q), P = Math.PI;
  assert.equal(f({ spin: P }).name, 'Backside 180'); assert.equal(f({ flip: -2 * P }).name, 'Backroll'); assert.equal(f({ flip: 2 * P, spin: P }).name, 'Front roll to 180'); assert.equal(f({}).name, 'Raley'); assert.equal(f({ time: 0.3 }), null); assert.equal(f({ load: 0.2 }), null);
  assert.ok(f({ spin: 2 * P }).points > f({ spin: P }).points && f({ spin: P }, 'sketchy').points < f({ spin: P }).points);
});
test('on an obstacle nobody balances by doing nothing for long; whoever balances slides it', () => {
  const log = []; for (let i = 1; i < 12; i++) wakeRun(1, i, 2, log);
  assert.ok(log.some((e) => e.kind === 'trick' && /Tube/.test(e.name))); assert.ok(log.some((e) => e.kind === 'trick' && /Boardslide/.test(e.name)));
  const r = Object.assign(createWakeRider(), { mode: 'ride', s: 113, u: 6.9, v: 8.3 }); for (let i = 0; i < 240 && r.mode !== 'swim'; i++) stepWake(r, { steer: 0, y: 0, act: false }, 1 / 60); assert.equal(r.mode, 'swim');
});
test('different tricks raise the multiplier, the same again is worth half', () => {
  const log = []; for (let i = 1; i < 10; i++) wakeRun(1, i, 4, log);
  assert.ok(log.some((e) => e.mult === POINTS.multMax)); assert.ok(log.filter((e) => e.kind === 'trick').every((e) => e.mult <= POINTS.multMax)); assert.ok(log.some((e) => e.repeat));
});
test('the contest: two runs, the better counts; the medals and the others as the bots ride', () => {
  const of = (k) => median(Array.from({ length: 15 }, (_, i) => wakeContest(k, i + 1).best)), weak = of(0.1), fair = of(0.45), good = of(0.75), best = of(1);
  assert.ok(weak < fair && fair < good && good < best, `${weak} ${fair} ${good} ${best}`);
  assert.ok(weak > WAKE_MEDALS.bronze && weak < WAKE_MEDALS.gold && good > WAKE_MEDALS.gold && best < 60000, `${weak} ${good} ${best}`);
  const g = wakeContest(1, 3); assert.ok(g.done); assert.equal(g.results.length, WAKE_CONTEST.runs); assert.equal(g.best, Math.max(...g.results)); assert.equal(g.place, 1);
  assert.equal(standings(createWakeContest()).length, WAKE_RIVALS.length + 1);
});
test('left alone the operator sends one off; the objectives and the summary speak', () => {
  const state = M.createState(), ctx = { mode: 'person', t: 1, dt: 0.1 }; for (let i = 0; i < 4000 && !state.game.done; i++) M.update(ctx, state);
  assert.ok(state.game.done); for (const o of M.objectives) assert.ok(o.check(ctx, state).done); assert.equal(M.summary(state).length, 2); assert.equal(M.score(state), 0);
});
