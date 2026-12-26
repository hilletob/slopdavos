import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DREHLEITER_MISSION as M, DREHLEITER_MISSIONS, FLOORS, GROUND, LADDER, PEOPLE, ROUTE_LENGTH, ROUTE_PTS, STACKS, balcony, basketAt, calm, createLadder, ladderHint, ladderScore, leversFor, liftPoints, park, standing, stepLadder
} from '../js/missions-data-drehleiter.js';
import { HOUSES } from '../js/hertistrasse-data.js';
import { MISSIONS, getMission } from '../js/missions-data.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { payOf } from '../js/economy.js';
import { travelKind } from '../js/play-stats.js';
import { medalFor } from '../js/missions-progress.js';
import { loadI18n } from './helpers/dom-stub.mjs';
import { frameWith } from './helpers/frames.mjs';
import { playLadder } from './helpers/drehleiter-bots.mjs';

const frame = frameWith({ mode: 'car', dt: 1 / 30 }), dice = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const parked = (x = 402) => { const g = createLadder(); park(g, { x, y: GROUND, z: -301, heading: 0 }); return g; };

test('the turntable ladder: registered, paid, its vehicle and feature there', () => {
  assert.deepEqual(DREHLEITER_MISSIONS, [M]);
  assert.ok(MISSIONS.includes(M) && getMission('feuerwehr-drehleiter') === M && payOf(M));
  assert.equal(travelKind({ mode: 'car', mission: M }), 'fire-engine');
  assert.match(readFileSync(new URL('../js/missions-drehleiter.js', import.meta.url), 'utf8'), /VEHICLES\.ladderEngine = buildLadderEngine/);
  assert.match(readFileSync(new URL('../js/missions-world.js', import.meta.url), 'utf8'), /case 'ladder'/);
  const st = M.createState();
  for (const o of M.objectives) assert.equal(o.check(frame({ x: M.start.x, z: M.start.z }), st).done, false);
  assert.equal(M.summary(st).length, 3);
});

test('over real streets to balconies that are there', () => {
  assert.ok(ROUTE_LENGTH > 2000 && ROUTE_LENGTH < 2250);
  const names = ['Promenade', 'Tanzbühlstrasse', 'Talstrasse', 'Hertistrasse'], roads = DAVOS_DATA.roads.filter((r) => names.includes(r.name));
  const near = (x, z) => Math.min(...roads.map((r) => { let m = 1e9; for (let i = 0; i + 3 < r.pts.length; i += 2) { const ax = r.pts[i], az = r.pts[i + 1], dx = r.pts[i + 2] - ax, dz = r.pts[i + 3] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(ax + dx * t - x, az + dz * t - z)); } return m; }));
  for (let i = 4; i < ROUTE_PTS.length; i += 2) assert.ok(near(ROUTE_PTS[i], ROUTE_PTS[i + 1]) < 1.6, `${ROUTE_PTS[i]}, ${ROUTE_PTS[i + 1]}`);
  // the stacks and floors as the house's survey has them
  const house = HOUSES.find((h) => h.id === 'w124874504');
  Object.values(STACKS).forEach((F, i) => { const b = house.balconies[i]; assert.ok(Math.hypot(F.o.x - b.on[0][0], F.o.z - b.on[0][1]) < 0.01); assert.ok(b.floors.length === FLOORS.length && b.floors.every((y, k) => Math.abs(y - FLOORS[k]) < 0.01)); assert.ok(F.n.x < -0.9, 'to the street'); });
});

test('the ladder: the levers and the basket agree, the safety holds, people need it still', () => {
  const g = parked();
  for (const [s, f] of [['A', 4], ['B', 3], ['C', 1]]) { const p = balcony(s, f, 2.5, 2.2), l = leversFor(g, p), b = basketAt(g, l.yaw, l.up, l.len); assert.ok(Math.hypot(b.x - p.x, b.y - p.y, b.z - p.z) < 0.02, `${s}${f}`); }
  // run out flat: stopped where the load allows, sooner with three in the basket
  const reach = (n) => { const q = parked(); q.yaw = 1.57 * 2; q.load = Array.from({ length: n }, () => ({ i: 0, k: 0, air: 50 })); q.yaw = -1.57; for (let t = 0; t < 30; t += 1 / 60) stepLadder(q, 1 / 60, { run: 1 }); return q.base.out; };
  assert.ok(Math.abs(reach(0) - LADDER.reach[0]) < 0.3 && Math.abs(reach(3) - LADDER.reach[3]) < 0.3);
  // it swings when stopped hard, and comes to rest
  const w = parked(); w.up = 0.8; w.len = 22;
  for (let t = 0; t < 2.5; t += 1 / 60) stepLadder(w, 1 / 60, { turn: 1 });
  for (let t = 0; t < 0.3; t += 1 / 60) stepLadder(w, 1 / 60, {});
  assert.equal(calm(w), false);
  w.nextGust = 99; for (let t = 0; t < 6; t += 1 / 60) stepLadder(w, 1 / 60, {});
  assert.equal(calm(w), true);
  assert.equal(createLadder().groups.reduce((n, q) => n + q.n, 0), PEOPLE);
  assert.ok(ladderHint(parked()));
  assert.ok(standing(parked(), createLadder().groups[0]).gap > 5);
});

test('nobody comes: the crew fetches them, nothing to be won', () => {
  const g = parked();
  for (let t = 0; t < 400 && !g.done; t += 1 / 30) stepLadder(g, 1 / 30, {});
  assert.ok(g.done && g.saved === 0 && g.groups.every((q) => q.crew));
  assert.ok(liftPoints(g) < M.medals.bronze);
});

test('the bots: a good hand makes gold, a poor one less', () => {
  for (const seed of [7, 42]) {
    const at = (skill, driveS, x) => { const { g } = playLadder(skill, { rnd: dice(seed), x }); assert.ok(g.done); return ladderScore({ driveS, crashes: 0, game: g }); };
    assert.equal(medalFor(at(0.8, 150, 402), M.medals, true), 'gold');
    assert.notEqual(medalFor(at(0.2, 260, 404.5), M.medals, true), 'gold');
  }
});

test('the turntable ladder speaks German', async () => {
  const { setLanguage, t } = await loadI18n();
  setLanguage('de');
  for (const s of [M.title, M.intro, M.finish, ...M.objectives.map((o) => o.title)]) assert.notEqual(t(s), s, s);
  const src = readFileSync(new URL('../js/missions-drehleiter.js', import.meta.url), 'utf8') + readFileSync(new URL('../js/missions-data-drehleiter.js', import.meta.url), 'utf8');
  for (const [, s] of src.matchAll(/(?:flash\(|return |\? |: |hint: )'([A-Z][^'\\]{9,}[a-z!?…)])'/g)) if (/ /.test(s)) assert.notEqual(t(s), s, s);
  assert.doesNotMatch(M.summary(M.createState()).map(t).join(' '), /ß/);
  setLanguage('en');
});
