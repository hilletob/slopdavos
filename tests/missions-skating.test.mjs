import test from 'node:test';
import assert from 'node:assert/strict';
import { LAP_LENGTH, TRACK_LANES, spineDistance, trackParam } from '../js/missions-data-ice.js';
import { MISSIONS, bestTimeKey, bestVariant } from '../js/missions-data.js';
import { medalFor } from '../js/missions-progress.js';
import { CHANGES, FINISH, OUTER, SK, SPEED_SKATING_MISSION as M, createDuel, inBend, laneAt, nextChange, raceTime, skaterPose, startOf, stepDuel } from '../js/missions-data-skating.js';
import { skate } from './helpers/skating-bots.mjs';

// tests/missions-skating.test.mjs — the 1000 m in a pair on the Natureisbahn (js/missions-data-skating.js): the lanes and what
// they add up to, the start, the strokes, the changes and the right of way, the medals

test('the race stands in the list, on a new board, and an old time over two laps is no best to beat', () => {
  assert.ok(MISSIONS.includes(M));
  assert.deepEqual([M.rules, M.board, !!M.scoreMode], [2, 'speed-skating-2', false]);
  assert.equal(bestTimeKey(M.id, bestVariant(M)), 'speed-skating@r2');
  const d = spineDistance(M.start.x, M.start.z);
  assert.ok(d > TRACK_LANES.inner && d < TRACK_LANES.divider, 'the start in the inner lane');
  const s = trackParam(M.start.x, M.start.z);
  assert.ok(s > 200 && s < 281, `on the back straight: ${s.toFixed(0)}`);
});

test('both skate a thousand metres: two changes, on the back straight, and the bends make up for the starts', () => {
  for (const inner of [true, false]) {
    let s = startOf(inner), d = 0;
    for (const step = 0.01; s < FINISH; s += step) d += inBend(s) ? step * (1 + laneAt(s, inner) / TRACK_LANES.line) : step;
    assert.ok(Math.abs(d - 1000) < 0.2, `${inner}: ${d.toFixed(2)} m`);
  }
  assert.deepEqual([laneAt(startOf(true), true), laneAt(700, true), laneAt(FINISH - 1, true)], [0, OUTER, 0]);
  for (const c of CHANGES) assert.ok(!inBend(c.from + 0.1) && !inBend(c.to - 0.1) && inBend(c.to + 0.1) && inBend(c.from - 0.1));
  assert.ok(Math.abs(FINISH / LAP_LENGTH - 3) < 1e-9);
});

test('the start: the gun comes after «Ready», one false start is forgiven, two are the end', () => {
  const g = createDuel(4), go = (input, n = 1) => { for (let i = 0; i < n; i++) stepDuel(g, input, 1 / 60); };
  go({ any: true }); assert.equal(g.phase, 'call');
  go({ push: true }); assert.equal(g.falseStarts, 0, 'before «Ready» nothing counts');
  while (g.phase === 'call') go({});
  go({ push: true }); assert.deepEqual([g.phase, g.falseStarts, g.failed], ['call', 1, null]);
  while (g.phase === 'call') go({});
  go({ push: true }); assert.ok(g.failed && g.over);
  assert.ok(M.objectives[0].check({}, { game: g }).fail);
  const h = skate({ jump: true }); assert.ok(h.g.failed);
});

test('a stroke on the mark carries further than one beside it, one much too early is a stumble', () => {
  const at = (n) => { const g = createDuel(1); g.phase = 'race'; g.reaction = 0.2; Object.assign(g.me, { v: 10, s: startOf(true) + 5 }); const T = 0.92; g.me.t = n * T - 1 / 60; stepDuel(g, { push: true }, 1 / 60); return g; };
  const [on, good, poor, early] = [1, 0.88, 0.72, 0.4].map(at);
  assert.ok(on.me.v > good.me.v && good.me.v > poor.me.v && poor.me.v > early.me.v);
  assert.deepEqual([on.perfects, on.series, early.stumbles], [1, 1, 1]);
});

test('at the first change the rival has the right of way, at the second he gives it', () => {
  const g = createDuel(1), k = g.me, r = g.rival;
  Object.assign(g, { phase: 'race', reaction: 0.2 });
  Object.assign(k, { s: CHANGES[0].from + 12, v: 12, off: 1.4, dist: 380 }); Object.assign(r, { s: CHANGES[0].from + 12.5, v: 12, off: 1.6, dist: 380 });
  assert.deepEqual([nextChange(g).priority, nextChange(g).side], [false, 1]);
  stepDuel(g, {}, 1 / 60);
  assert.equal(g.penaltyMs, SK.crash.ms); for (let i = 0; i < 60; i++) stepDuel(g, {}, 1 / 60);
  assert.equal(g.penaltyMs, SK.crash.ms, 'it costs once');
  const h = createDuel(1);
  Object.assign(h, { phase: 'race', reaction: 0.2 });
  Object.assign(h.me, { s: CHANGES[1].from + 12, v: 12, off: 1.4, lane: OUTER, dist: 780 }); Object.assign(h.rival, { s: CHANGES[1].from + 12, v: 12, off: 1.5, dist: 780 });
  stepDuel(h, {}, 1 / 60); assert.equal(h.penaltyMs, 0); assert.equal(nextChange(h).priority, true);
});

test('close behind the other there is less wind; who stays in his lane pays for it', () => {
  const roll = (gap) => { const g = createDuel(1); Object.assign(g, { phase: 'race', reaction: 0.2, t: 50 }); Object.assign(g.me, { s: 1010, v: 12, off: 1, dist: 700 }); Object.assign(g.rival, { s: 1010 + gap, v: 12, off: 1, dist: 700 }); for (let i = 0; i < 30; i++) stepDuel(g, { brake: 0 }, 1 / 60); return g.me.v; };
  assert.ok(roll(3) > roll(20) + 0.08);
  const stay = skate({ jitter: 0.05, change: false });
  assert.deepEqual(stay.g.wrong, [true, false]); assert.equal(stay.g.penaltyMs, SK.wrongLaneMs);
  const p = skaterPose(stay.g.me); assert.ok(Number.isFinite(p.x + p.z + p.heading));
});

test('the medals: gold takes rhythm and a plan for the legs, and beats the rival', () => {
  const median = (o) => { const r = []; for (let seed = 1; seed <= 25; seed++) r.push(skate({ ...o, seed })); r.sort((a, b) => a.ms - b.ms); return r[12]; };
  const good = median({ jitter: 0.08, react: 0.28 }), fair = median({ jitter: 0.15, react: 0.35 }), poor = median({ jitter: 0.28, react: 0.5, lean: false });
  assert.equal(medalFor(good.ms, M.medals), 'gold', raceTime(good.ms / 1000));
  assert.equal(medalFor(fair.ms, M.medals), 'silver', raceTime(fair.ms / 1000));
  assert.equal(medalFor(poor.ms, M.medals), 'bronze', raceTime(poor.ms / 1000));
  // all out from the gun to the line, or never: both slower than spending the legs over the race
  const even = median({ jitter: 0.03 }).ms;
  assert.ok(median({ jitter: 0.03, reserve: -9 }).ms > even + 500 && median({ jitter: 0.03, reserve: 9 }).ms > even + 800);
  const state = { game: good.g, penaltyMs: 0 };
  assert.ok(M.objectives.every((o) => o.check({}, state).done));
  assert.equal(M.summary(state).length, 2);
});
