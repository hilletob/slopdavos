import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/dom-stub.mjs';
import { EventSet } from '../js/event-kit.js';
import { BAR, TABLES, TENT, spengler } from '../js/event-spengler.js';
import { MISSIONS } from '../js/missions-data.js';
import { medalFor } from '../js/missions-progress.js';
import { AISLES, FESTZELT_MISSION as M, HALL, HALL_BARS, HALL_TABLES, SHIFT, STATIONS, createTentShift, guide, inTheWay, leanLimit, nextStep, ready, route, shares, shout, stepTent, stepWords, tableAway, tableNo, taken, toHall, toWorld, walkPace } from '../js/missions-data-spengler.js';
import { seeded, shift } from './helpers/festzelt-bots.mjs';

// tests/missions-spengler.test.mjs — the shift in the Spengler Cup's tent (js/missions-data-spengler.js): the tent of the set, the
// orders, the tray and its lean, the crowd and the shout, the medals

const DT = 1 / 60;
EventSet.prototype._atlasMaterial = () => null; // (the signs are drawn by the browser)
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

test('what stands in the tent is where the rules think it is, and the aisles are free', () => {
  // the set's solids inside the tent, in its frame: the tables, the bar tables, the bar and the counter
  const solids = spengler.build({ phase: 'on' }).colliders.map((c) => ({ ...toHall(c.obb.cx, c.obb.cz), hx: c.obb.hx, hz: c.obb.hz })).filter((c) => Math.abs(c.x) < 13.4 && c.z > -11.5 && c.z < 21.4);
  const at = (x, z) => solids.some((c) => Math.hypot(c.x - x, c.z - z) < 0.01);
  for (const t of HALL_TABLES) assert.ok(at(t.x, t.z), `table at ${t.x}/${t.z}`);
  for (const [x, z] of HALL_BARS) assert.ok(at(x, z), `bar table at ${x}/${z}`);
  assert.equal(solids.length, HALL_TABLES.length + HALL_BARS.length + 2);
  // the main aisle and the one across are wide, the others at least 1.6 m between the benches
  const X = [...new Set(HALL_TABLES.map((t) => t.x))].sort((a, b) => a - b), Z = [...new Set(HALL_TABLES.map((t) => t.z))].sort((a, b) => a - b), gaps = (l, w) => l.slice(1).map((v, i) => v - l[i] - w);
  assert.ok(Math.min(...gaps(X, 1.5)) >= 1.6 && Math.max(...gaps(X, 1.5)) >= 4); assert.ok(Math.min(...gaps(Z, 2.2)) >= 1.59 && Math.max(...gaps(Z, 2.2)) >= 2.3);
  for (const x of AISLES.XS) for (const z of AISLES.ZS) assert.ok(!HALL_TABLES.some((t) => Math.abs(x - t.x) < 0.95 && Math.abs(z - t.z) < 1.25), `crossing ${x}/${z}`);
});

test('the way on the floor leads round the tables to every table and every counter', () => {
  const s = toHall(M.start.x, M.start.z), from = [s, ...STATIONS, { x: 12, z: -10 }, { x: HALL_TABLES[9].x, z: HALL_TABLES[9].z - 1.5 }];
  const walk = (a, step, near) => {
    const w = route(a, step), e = w.at(-1);
    assert.ok(near(e), `arrives (${e.x.toFixed(1)}/${e.z.toFixed(1)})`);
    for (let i = 2; i < w.length; i++) { const p = w[i - 1], q = w[i], n = Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / 0.1); for (let k = 0; k <= n; k++) assert.ok(!inTheWay(p.x + ((q.x - p.x) * k) / n, p.z + ((q.z - p.z) * k) / n, 0.1), 'not through a table'); }
  };
  for (const a of from) { HALL_TABLES.forEach((T, table) => walk(a, { kind: 'serve', o: { table } }, (e) => tableAway(T, e) < SHIFT.near - 0.3)); for (const c of STATIONS) walk(a, { kind: 'load', id: c.id, x: c.x, z: c.z }, (e) => Math.hypot(e.x - c.x, e.z - c.z) < SHIFT.reach - 0.3); }
});

test('the first order comes alone and is two beers close by; the next ones wait until it is served', () => {
  const g = createTentShift(seeded(11)), s = toHall(M.start.x, M.start.z), p = { ...s, heading: Math.PI };
  run(g, p, 12); assert.equal(g.orders.length, 1);
  const o = g.orders[0], T = HALL_TABLES[o.table]; assert.deepEqual(o.items, ['beer', 'beer']); assert.ok(tableAway(T, s) < 6 && tableNo(o.table) <= 4);
  g.orders.length = 0; g.served = 1; run(g, p, 14); assert.ok(g.orders.length >= 1);
  const idle = createTentShift(seeded(11)); run(idle, { ...p }, SHIFT.soloS + 12); assert.ok(idle.seq > 1, 'and not for ever');
});

test('one errand at a time, kept until it is done; each order in its own colour; the list knows what is on the tray', () => {
  const g = calm(), p = { x: 0, z: 13.4, heading: 0 }, set = (id, table, items, state = 'taken', slot = null) => ({ id, table, items, state, patience: 1, ...(slot === null ? {} : { slot }) });
  g.nextIn = 1e9; g.seq = 9; run(g, p, 0.1);
  g.orders = [set(1, 4, ['beer'], 'wave'), set(2, 7, ['beer'], 'wave')];
  Object.assign(g.me, { x: -0.2, z: 6.6 }); const a = guide(g); assert.equal(a.kind, 'take');
  Object.assign(g.me, { x: 0.8, z: 6.6 }); assert.equal(guide(g), a, 'a step to the side does not change it');
  Object.assign(g.me, { x: a.o.table === 4 ? 8.2 : -8.2, z: 6.6 }); assert.notEqual(guide(g).o, a.o, 'another one much closer does');
  assert.match(stepWords(g, g.step), new RegExp(`${tableNo(g.step.o.table)}`));
  // taken one after the other: three different colours, a free one again for the next
  g.orders = [0, 1, 2].map((i) => set(20 + i, i, ['beer'], 'wave'));
  for (const i of [0, 1, 2]) { Object.assign(p, { x: HALL_TABLES[i].x, z: HALL_TABLES[i].z + 1.8 }); run(g, p, 0.5); }
  assert.deepEqual(g.orders.map((o) => o.slot).sort(), [0, 1, 2]);
  const was = g.orders[1].slot; g.orders.splice(1, 1); g.orders.push(set(30, 3, ['food'], 'wave')); Object.assign(p, { x: HALL_TABLES[3].x, z: HALL_TABLES[3].z + 1.8 }); run(g, p, 0.5); assert.equal(g.orders.at(-1).slot, was);
  // a glass counts for one order only, for the errand's first
  g.orders = [set(40, 0, ['beer', 'beer'], 'taken', 0), set(41, 5, ['beer', 'food'], 'taken', 1)]; g.tray = ['beer', 'beer'];
  assert.deepEqual(shares(g, g.orders[1]).map((q) => q.have), [[true, false], [true, false]]);
  assert.deepEqual(shares(g, g.orders[0]).map((q) => q.have), [[true, true], [false, false]]);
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
  const go = (n, a) => { const g = calm(); g.tray = Array(n).fill('beer'); const p = { x: -8.5, z: -12, heading: 0 }; let v = 0, k = 0; run(g, p, 3.2, (q, t) => { v = t < 1.6 ? Math.min(4.6, v + 3 * DT) : Math.max(0, v - a * DT); q.z += v * DT; k = Math.max(k, g.lean); }); return g.spilt; };
  assert.ok(go(8, 12) > 0); assert.equal(go(8, 3.5), 0); assert.equal(go(2, 9), 0);
  const g = calm(); const empty = leanLimit(g), quick = walkPace(g); g.tray = Array(8).fill('beer'); assert.ok(leanLimit(g) < empty * 0.6 && walkPace(g) < quick);
});

test('running into a guest jolts the tray; the shout clears the way, but not again at once', () => {
  const meet = (call) => { const g = calm(), q = g.guests[0], p = { x: -4.65, z: -2, heading: 0 }; Object.assign(q, { x: -4.65, z: 1.2, on: true }); g.tray = ['beer', 'beer']; run(g, p, 0.2); if (call) assert.equal(shout(g), true); return [g, run(g, p, 1.4, (o) => { o.z += 3.2 * DT; })]; };
  const [, hit] = meet(false); assert.ok(hit.some((e) => e.kind === 'bump'));
  const [g, free] = meet(true); assert.ok(!free.some((e) => e.kind === 'bump')); assert.equal(shout(g), false);
});

test('three orders in the head, no more; who waits too long gives up; a goal brings a round', () => {
  const g = calm(), p = { x: 9.8, z: 15, heading: 0 };
  g.orders = [0, 1, 2, 3].map((i) => ({ id: 90 + i, table: i, items: ['beer'], state: i < 3 ? 'taken' : 'wave', patience: 1 }));
  Object.assign(p, { x: HALL_TABLES[3].x + 1.4, z: HALL_TABLES[3].z }); assert.ok(run(g, p, 0.4).some((e) => e.kind === 'full')); assert.equal(taken(g).length, 3);
  assert.ok(run(g, p, SHIFT.waveS + 2).some((e) => e.kind === 'left'));
  g.t = SHIFT.goalS - 0.1; g.seq = 9; const seen = run(g, p, 0.5); assert.ok(seen.some((e) => e.kind === 'goal') && seen.some((e) => e.kind === 'round' && e.o.items.length === SHIFT.round));
});

test('the medals: gold for the quick and smooth, less for the hasty and the slow, nothing for standing about', () => {
  const of = (o) => [5, 79, 116, 190, 264].map((seed) => shift({ ...o, seed }).points).sort((a, b) => a - b)[2], medal = (p) => medalFor(p, M.medals, true);
  const gold = of({ pace: 0.9, smooth: 5, dither: 0.25 }), medium = of({ pace: 0.6, smooth: 4, eyes: false, dither: 1.4 }), rushed = of({ pace: 1, smooth: 9, eyes: false, dither: 0.3 }), idle = shift({ idle: true });
  assert.equal(medal(gold), 'gold', `${gold}`); assert.ok(['silver', 'bronze'].includes(medal(medium)), `${medium}`); assert.equal(medal(rushed), 'bronze', `${rushed}`);
  assert.equal(idle.points, 0); assert.ok(idle.done && idle.t <= SHIFT.lastS + 1); assert.ok(gold < 40000);
});
