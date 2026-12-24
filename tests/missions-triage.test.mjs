import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  BARN, PATIENTS, ROUTE_LENGTH, ROUTE_PTS, RULES, SLEIGH, TRIAGE_MISSION as M, TRIAGE_MISSIONS, arrive, besides, createField, keepOut, linesOf, stepField, tagOf, triageHint, triageScore
} from '../js/missions-data-triage.js';
import { MISSIONS, getMission } from '../js/missions-data.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { payOf } from '../js/economy.js';
import { medalFor } from '../js/missions-progress.js';
import { loadI18n } from './helpers/dom-stub.mjs';
import { frameWith } from './helpers/frames.mjs';
import { playTriage } from './helpers/triage-bots.mjs';

const frame = frameWith({ mode: 'car', dt: 1 / 30 }), dice = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const inRing = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const xi = r[i], zi = r[i + 1], xj = r[j], zj = r[j + 1]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };

test('the tipped sleigh: registered, paid, on the meadow by the Dischmastrasse', () => {
  assert.deepEqual(TRIAGE_MISSIONS, [M]);
  assert.ok(MISSIONS.includes(M) && getMission('ambulanz-triage') === M && payOf(M));
  assert.match(readFileSync(new URL('../js/missions-world.js', import.meta.url), 'utf8'), /case 'tags'/);
  const st = M.createState();
  for (const o of M.objectives) assert.equal(o.check(frame({ x: M.start.x, z: M.start.z }), st).done, false);
  assert.equal(M.summary(st).length, 3);
  assert.ok(ROUTE_LENGTH > 900 && ROUTE_LENGTH < 1000);
  const roads = DAVOS_DATA.roads.filter((r) => r.name === 'Dischmastrasse');
  const near = (x, z) => Math.min(...roads.map((r) => { let m = 1e9; for (let i = 0; i + 3 < r.pts.length; i += 2) { const ax = r.pts[i], az = r.pts[i + 1], dx = r.pts[i + 2] - ax, dz = r.pts[i + 3] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(ax + dx * t - x, az + dz * t - z)); } return m; }));
  for (let i = 0; i < ROUTE_PTS.length; i += 2) assert.ok(near(ROUTE_PTS[i], ROUTE_PTS[i + 1]) < 1.8, `${ROUTE_PTS[i]}, ${ROUTE_PTS[i + 1]}`);
  // the barn is there, nobody lies in it or on the road
  assert.ok(inRing(DAVOS_DATA.buildings.find((b) => b.id === 'w314876874').ring, ...BARN));
  for (const p of PATIENTS) { assert.ok(!DAVOS_DATA.buildings.some((b) => Math.abs(b.ring[0] - p.x) < 80 && Math.abs(b.ring[1] - p.z) < 80 && inRing(b.ring, p.x, p.z)), p.id); assert.ok(near(p.x, p.z) > 4.5, p.id); const q = keepOut(p.x, p.z); assert.ok(Math.hypot(q.x - p.x, q.z - p.z) < 0.01, p.id); }
});

test('the steps: who walks is green, breath, pulse and answer make it red', () => {
  assert.deepEqual(PATIENTS.map(tagOf), ['yellow', 'red', 'red', 'green', 'red', 'yellow', 'green', 'green']);
  assert.equal(PATIENTS.find((p) => p.loud).id, 'leg', 'the loud one is not the worst off');
  const g = createField(); arrive(g);
  const leg = g.people[0], stand = { x: leg.x + 1, z: leg.z };
  assert.equal(besides({ ...g, ...stand }).does, 'look');
  stepField(g, 0.1, { ...stand, tag: 'red' });
  assert.equal(leg.tag, null, 'not without looking');
  for (let t = 0; t < 3; t += 0.05) stepField(g, 0.05, { ...stand, hold: true });
  assert.equal(linesOf(leg), 4);
  g.events.length = 0; const score = g.score;
  stepField(g, 0.05, { ...stand, tag: 'red' });
  assert.equal(leg.tag, 'yellow', 'put right at once');
  assert.ok(g.score < score && g.events.some((e) => e.kind === 'wrong' && /yellow/.test(e.why)));
  assert.equal(besides(g).does, 'treat');
  const fall = () => { const s = leg.state; for (let t = 0; t < 1; t += 0.05) stepField(g, 0.05, stand); return s - leg.state; }, before = fall();
  for (let t = 0; t < 2.2; t += 0.05) stepField(g, 0.05, { ...stand, hold: true });
  assert.ok(leg.treated && fall() < before * 0.5);
  assert.ok(triageHint(g) !== undefined);
  const q = keepOut(SLEIGH.x, SLEIGH.z);
  assert.ok(Math.hypot(q.x - SLEIGH.x, q.z - SLEIGH.z) > 1);
});

test('the ambulances take two each; one who walked sinks down; the eighth is behind the barn', () => {
  const { g, log } = playTriage(0.9, { rnd: dice(7) });
  assert.ok(g.done && log.sinks === 1 && log.found === 1 && log.home === 1 && log.asked === 1);
  assert.ok(g.cars.every((c) => c.load.length <= RULES.seats));
  assert.equal(g.order.length, 6);
  assert.deepEqual(g.order.slice(0, 4), ['red', 'red', 'red', 'red']);
  const idle = createField(); arrive(idle); idle.x = 2640; idle.z = 470;
  for (let t = 0; t < 200; t += 0.1) stepField(idle, 0.1, { x: 2640, z: 470 });
  assert.ok(!idle.done && idle.people.some((p) => p.low));
});

test('the bots: who looks and orders well makes gold, who guesses does not', () => {
  for (const seed of [7, 42]) {
    const at = (skill, driveS) => { const { g } = playTriage(skill, { rnd: dice(seed) }); assert.ok(g.done); return medalFor(triageScore({ driveS, crashes: 0, game: g }), M.medals, true); };
    assert.equal(at(1, 90), 'gold');
    assert.notEqual(at(0.1, 150), 'gold');
  }
});

test('the tipped sleigh speaks German', async () => {
  const { setLanguage, t } = await loadI18n();
  setLanguage('de');
  for (const s of [M.title, M.intro, M.finish, ...M.objectives.map((o) => o.title)]) assert.notEqual(t(s), s, s);
  const src = readFileSync(new URL('../js/missions-triage.js', import.meta.url), 'utf8') + readFileSync(new URL('../js/missions-data-triage.js', import.meta.url), 'utf8');
  for (const [, s] of src.matchAll(/(?:flash\(|return |\? |: |hint: |t\()'([A-Z][^'\\]{9,}[a-z!?…)])'/g)) if (/ /.test(s)) assert.notEqual(t(s), s, s);
  assert.doesNotMatch(M.summary(M.createState()).map(t).join(' '), /ß/);
  setLanguage('en');
});

test('nose to nose with a lorry a knock costs once, until one drives again', async () => {
  const { driveState, stepKnock } = await import('../js/missions-data-blaulicht.js');
  const st = driveState(), go = (from, to, s) => { let hits = 0; for (let t = 0; t < s; t += 1 / 60) hits += stepKnock(st, 0, from + ((to - from) * t) / s, 1 / 60) ? 1 : 0; return hits; };
  assert.equal(go(0, 10, 3), 0);
  assert.equal(go(0, 0, 0.5), 1, 'the bump');
  for (let i = 0; i < 6; i++) { assert.equal(go(0, 2, 1.2), 0); assert.equal(go(0, 0, 0.5), 0, 'pushing against it'); }
  go(0, 8, 3);
  assert.equal(go(0, 0, 0.5), 1, 'the next one after driving on');
});
