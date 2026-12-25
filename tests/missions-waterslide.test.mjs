import test from 'node:test';
import assert from 'node:assert/strict';
import { MISSIONS } from '../js/missions-data.js';
import { medalFor } from '../js/missions-progress.js';
import { COSTUMES, DEVICES, LANE, RIDE, WATERSLIDE_MISSION as M, act, createBrain, createContest, createRide, laneAt, laneY, pick, push, rideOver, ridersLeft, stepContest, stepRide, think, toLane } from '../js/missions-data-waterslide.js';
import { contest, seeded } from './helpers/waterslide-bots.mjs';

// tests/missions-waterslide.test.mjs — the waterslide contest at the season's end (js/missions-data-waterslide.js)

const DT = 1 / 60, NO = { x: 0, y: 0, wave: false };
const ride = (len, skill, { dev = 0, costume = 0, seed = 5 } = {}) => { const r = createRide(DEVICES[dev], COSTUMES[costume], len, seeded(seed)), b = createBrain({ skill, rand: seeded(seed + 9) }); for (let t = 0; t < 60 && !rideOver(r); t += DT) stepRide(r, think(b, r, DT), DT); return r; };

test('it is held on the last day of the season, down a lane that leads to the water', () => {
  assert.ok(MISSIONS.includes(M)); assert.deepEqual([M.event, M.season, M.board], ['closing', 'winter', 'waterslide-contest-1']);
  const p = laneAt(20, 1), q = toLane(p.x, p.z); assert.deepEqual([q.s, q.u], [20, 1]);
  assert.ok(laneY(0) > laneY(30)); assert.equal(laneY(LANE.l + 3), LANE.water);
  for (let i = 1; i < RIDE.runs.length; i++) assert.ok(RIDE.runs[i] < RIDE.runs[i - 1], 'every round from less high up');
});
test('a push on the beat is worth more than a hammering', () => {
  const by = (gap) => { const r = createRide(DEVICES[0], COSTUMES[0], 40, seeded(2)); for (let i = 0; i < 4; i++) { push(r); for (let t = 0; t < gap; t += DT) stepRide(r, NO, DT); } return r.v; };
  assert.ok(by(RIDE.beat) > by(0.12) + 1);
});
test('fast and leaning back one comes across; standing stiff one goes over the front; too slow one sinks', () => {
  assert.equal(ride(52, 1).state, 'out');
  const r = createRide(DEVICES[0], COSTUMES[0], 52, seeded(3)); for (let t = 0; t < 60 && !rideOver(r); t += DT) { if (r.state !== 'water' && r.pushT > 0.5) push(r); stepRide(r, r.state === 'water' ? NO : { x: 0, y: 1 }, DT); }
  assert.equal(r.state, 'fell'); assert.equal(r.how, 'nose');
  const s = createRide(DEVICES[0], COSTUMES[0], 12, seeded(3)), b = createBrain({ skill: 1, rand: seeded(4) }); push(s); for (let t = 0; t < 60 && !rideOver(s); t += DT) { const i = think(b, s, DT); stepRide(s, s.state === 'run' ? { x: i.x, y: -0.2 } : i, DT); }
  assert.equal(s.state, 'sunk');
});
test('the shorter the run-in the fewer come across, and the choice is made before the first round only', () => {
  const across = (len) => Array.from({ length: 30 }, (_, i) => ride(len, 0.6, { seed: i * 13 + 1 }).state === 'out').filter(Boolean).length;
  const long = across(RIDE.runs[0]), short = across(RIDE.runs[5]); assert.ok(long > 25 && short < 8, `${long} ${short}`);
  const g = createContest(seeded(1)); assert.ok(pick(g, 1, 1)); assert.deepEqual([g.dev, g.costume], [1, 1]); act(g); assert.equal(g.phase, 'rivals'); assert.equal(pick(g, 1, 0), false); assert.equal(ridersLeft(g), 6);
});
test('hurried on, the others are through sooner', () => {
  const wait = (hurry) => { const g = createContest(seeded(8)); act(g); if (hurry) act(g); while (g.phase === 'rivals') stepContest(g, NO, DT); return g.t; };
  assert.ok(wait(true) < wait(false) * 0.5);
});
test('the medals: good riders gold, middling ones silver, weak ones bronze, nothing for standing about', () => {
  const of = (o) => [1, 2, 3, 4, 5, 6, 7].map((seed) => contest({ ...o, seed })).sort((a, b) => a.points - b.points)[3], medal = (g) => medalFor(g.points, M.medals, true);
  assert.equal(medal(of({ skill: 0.88, wave: true, costume: 1 })), 'gold'); assert.equal(medal(of({ skill: 0.7, wave: true })), 'silver'); assert.equal(medal(of({ skill: 0.42 })), 'bronze');
  const idle = of({ idle: true }); assert.ok(idle.done && idle.points < M.medals.bronze);
  for (let seed = 1; seed < 9; seed++) assert.ok(contest({ skill: 1, wave: true, costume: 2, dev: 1, seed }).points < 15000);
});
