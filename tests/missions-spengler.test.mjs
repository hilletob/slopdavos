import test from 'node:test';
import assert from 'node:assert/strict';
import { BAR, TABLES, TENT } from '../js/event-spengler.js';
import { MISSIONS } from '../js/missions-data.js';
import { medalFor } from '../js/missions-progress.js';
import { FESTZELT_MISSION as M, HALL, HALL_TABLES, SHIFT, STATIONS, createTentShift, leanLimit, nextStep, ready, shout, stepTent, taken, toHall, toWorld, walkPace } from '../js/missions-data-spengler.js';
import { seeded, shift } from './helpers/festzelt-bots.mjs';

// tests/missions-spengler.test.mjs — the shift in the Spengler Cup's tent (js/missions-data-spengler.js): the tent of the set, the
// orders, the tray and its lean, the crowd and the shout, the medals

const DT = 1 / 60;
const run = (g, p, s, move = () => {}) => { const seen = []; for (let t = 0; t < s; t += DT) { move(p, t); stepTent(g, p, DT); seen.push(...g.events.splice(0)); } return seen; };
const calm = () => { const g = createTentShift(seeded(3)); for (const q of g.guests) { q.x = -90; q.wait = 1e9; } return g; };

test('it plays in the tent that stands there, at the cup and only then', () => {
  assert.ok(MISSIONS.includes(M)); assert.deepEqual([M.event, M.season, M.mode, M.board], ['spengler', 'winter', 'person', 'spengler-festzelt-1']);
  for (const k of ['x', 'z', 'yaw', 'w', 'l']) assert.equal(HALL[k], TENT[k], k);
  assert.deepEqual(HALL_TABLES, TABLES);
  for (const s of STATIONS.filter((q) => q.id === 'food')) assert.ok(s.x > BAR.x && s.x < BAR.x + 2 && s.z > BAR.z0 && s.z < BAR.z1);
  const p = toWorld(3, -7), q = toHall(p.x, p.z); assert.ok(Math.hypot(q.x - 3, q.z + 7) < 1e-9);
  const s = toHall(M.start.x, M.start.z); assert.ok(Math.abs(s.x) < HALL.w / 2 - 1 && Math.abs(s.z) < HALL.l / 2 - 1, 'starts in the tent');
  for (const t of HALL_TABLES) assert.ok(Math.hypot(t.x - s.x, t.z - s.z) > 1.6);
});

test('an order is taken by going there, filled at the counter, served at the table; the quicker the better the tip', () => {
  const g = calm(), p = { x: 9.8, z: 15, heading: 0 };
  let seen = run(g, p, 2);
  const o = g.orders[0], T = HALL_TABLES[o.table]; assert.ok(seen.some((e) => e.kind === 'wave')); assert.equal(o.state, 'wave');
  Object.assign(p, { x: T.x + 1.4, z: T.z }); seen = run(g, p, 0.5); assert.equal(o.state, 'taken'); assert.ok(seen.some((e) => e.kind === 'taken'));
  for (const id of new Set(o.items)) { const s = STATIONS.find((q) => q.id === id); Object.assign(p, { x: s.x, z: s.z }); run(g, p, 3); }
  assert.ok(ready(g, o)); assert.equal(g.tray.length, o.items.length, 'no more than was ordered');
  assert.deepEqual(nextStep({ ...g, orders: [o] }).kind, 'serve');
  Object.assign(p, { x: T.x + 1.4, z: T.z }); seen = run(g, p, 3);
  const s = seen.find((e) => e.kind === 'served'); assert.ok(s && s.tip > 0); assert.equal(g.served, 1); assert.ok(g.points > 40);
});

test('a hard stop with a full tray spills, a soft one does not; with two glasses even the hard one is fine', () => {
  const go = (n, a) => { const g = calm(); g.tray = Array(n).fill('beer'); const p = { x: -7.4, z: -12, heading: 0 }; let v = 0, k = 0; run(g, p, 3.2, (q, t) => { v = t < 1.6 ? Math.min(4.6, v + 3 * DT) : Math.max(0, v - a * DT); q.z += v * DT; k = Math.max(k, g.lean); }); return g.spilt; };
  assert.ok(go(8, 12) > 0); assert.equal(go(8, 3.5), 0); assert.equal(go(2, 9), 0);
  const g = calm(); const empty = leanLimit(g), quick = walkPace(g); g.tray = Array(8).fill('beer'); assert.ok(leanLimit(g) < empty * 0.6 && walkPace(g) < quick);
});

test('running into a guest jolts the tray; the shout clears the way, but not again at once', () => {
  const meet = (call) => { const g = calm(), q = g.guests[0], p = { x: -3.8, z: -2, heading: 0 }; Object.assign(q, { x: -3.8, z: 1.2, on: true }); g.tray = ['beer', 'beer']; run(g, p, 0.2); if (call) assert.equal(shout(g), true); return [g, run(g, p, 1.4, (o) => { o.z += 3.2 * DT; })]; };
  const [, hit] = meet(false); assert.ok(hit.some((e) => e.kind === 'bump'));
  const [g, free] = meet(true); assert.ok(!free.some((e) => e.kind === 'bump')); assert.equal(shout(g), false);
});

test('three orders in the head, no more; who waits too long gives up; a goal brings a round', () => {
  const g = calm(), p = { x: 9.8, z: 15, heading: 0 };
  g.orders = [0, 1, 2, 3].map((i) => ({ id: 90 + i, table: i, items: ['beer'], state: i < 3 ? 'taken' : 'wave', patience: 1 }));
  Object.assign(p, { x: HALL_TABLES[3].x + 1.4, z: HALL_TABLES[3].z }); assert.ok(run(g, p, 0.4).some((e) => e.kind === 'full')); assert.equal(taken(g).length, 3);
  assert.ok(run(g, p, SHIFT.waveS + 2).some((e) => e.kind === 'left'));
  g.t = SHIFT.goalS - 0.1; const seen = run(g, p, 0.5); assert.ok(seen.some((e) => e.kind === 'goal') && seen.some((e) => e.kind === 'round' && e.o.items.length === SHIFT.round));
});

test('the medals: gold for the quick and smooth, less for the hasty and the slow, nothing for standing about', () => {
  const of = (o) => [5, 79, 116, 190, 264].map((seed) => shift({ ...o, seed }).points).sort((a, b) => a - b)[2], medal = (p) => medalFor(p, M.medals, true);
  const gold = of({ pace: 0.9, smooth: 5, dither: 0.25 }), medium = of({ pace: 0.6, smooth: 4, eyes: false, dither: 1.4 }), rushed = of({ pace: 1, smooth: 9, eyes: false, dither: 0.3 }), idle = shift({ idle: true });
  assert.equal(medal(gold), 'gold', `${gold}`); assert.ok(['silver', 'bronze'].includes(medal(medium)), `${medium}`); assert.equal(medal(rushed), 'bronze', `${rushed}`);
  assert.equal(idle.points, 0); assert.ok(idle.done && idle.t <= SHIFT.lastS + 1); assert.ok(gold < 40000);
});
