import test from 'node:test';
import assert from 'node:assert/strict';
import { groundHeight } from '../js/terrain.js';
import { MISSIONS } from '../js/missions-data.js';
import { medalFor } from '../js/missions-progress.js';
import { AVA, AVALANCHEUR_MISSION as M, POST, SLOPES, blockedSlope, correction, createBlasting, crossWind, elevationFor, fire, flight, hitOn, releasedCount, stepBlasting } from '../js/missions-data-avalancheur.js';
import { playBlasting } from './helpers/avalancheur-bots.mjs';

// tests/missions-avalancheur.test.mjs — the Avalancheur below the Salezer Horn (js/missions-data-avalancheur.js) over the
// real terrain: every slope in reach and in sight, the wind, the crown, the way of the big slab, the people below, the medals

test('seven slopes, steep enough for a slab, in sight and in reach of the launcher', () => {
  assert.ok(MISSIONS.includes(M));
  assert.deepEqual([M.scoreMode, M.rules, M.board], [true, 2, 'lawinen-sprengen-2']);
  const g = createBlasting(groundHeight, 1), eye = groundHeight(POST.x, POST.z) + 2.4;
  for (const s of g.slopes) {
    const e = elevationFor(groundHeight, s), yaw = Math.atan2(s.x - POST.x, s.z - POST.z), a = flight(groundHeight, yaw, e);
    assert.ok(Math.hypot(a.x - s.x, a.z - s.z) < 5, `slope ${s.id}: the sight reaches its crown`);
    assert.ok(e > (AVA.elev[0] * Math.PI) / 180 && e < (AVA.elev[1] * Math.PI) / 180);
    const drop = groundHeight(s.x, s.z) - groundHeight(s.x + s.down.x * 60, s.z + s.down.z * 60), deg = (Math.atan(drop / 60) * 180) / Math.PI;
    assert.ok(deg > 27 && deg < 60, `slope ${s.id}: ${deg.toFixed(0)}°`);
    const D = Math.hypot(s.x - POST.x, s.z - POST.z), y = groundHeight(s.x, s.z) + 1.5;
    for (let d = 15; d < D - 14; d += 6) { const t = d / D; assert.ok(groundHeight(POST.x + (s.x - POST.x) * t, POST.z + (s.z - POST.z) * t) < eye + (y - eye) * t, `slope ${s.id}: hidden at ${d} m`); }
  }
  assert.deepEqual(g.slopes.map((s) => s.below), [[], [], [], [], [4], [], []], 'the big one takes the one below it along');
});

test('the wind pushes the arrow aside, further the longer it flies, and the display says to which side', () => {
  for (const s of SLOPES) {
    const yaw = Math.atan2(s.x - POST.x, s.z - POST.z), e = elevationFor(groundHeight, s), right = { x: -Math.cos(yaw), z: Math.sin(yaw) };
    const wind = { x: right.x * 5, z: right.z * 5 }, a = flight(groundHeight, yaw, e), b = flight(groundHeight, yaw, e, wind), off = (b.x - a.x) * right.x + (b.z - a.z) * right.z;
    assert.ok(Math.abs(crossWind({ wind }, yaw) - 5) < 1e-9);
    const D = Math.hypot(s.x - POST.x, s.z - POST.z);
    if (D < 560) assert.ok(off > 8 && off < 22, `slope ${s.id}: ${off.toFixed(0)} m at ${D.toFixed(0)} m`); else assert.ok(off > 15 && off < 60, `slope ${s.id}: ${off.toFixed(0)} m`);
  }
});

test('at the crown the whole slab goes, below it a part, beside it nothing', () => {
  const g = createBlasting(groundHeight, 1), s = g.slopes[1], at = (across, down) => hitOn(s, s.x - s.down.z * across + s.down.x * down, s.z + s.down.x * across + s.down.z * down);
  assert.deepEqual([at(2, 1), at(10, 8), at(0, 30), at(0, -20), at(s.halfW + 3, 0), at(0, 60)], ['bull', 'full', 'part', 'part', null, null]);
  assert.equal(String(correction(-14, 2)), '14 m too far left');
});

test('nobody fires over people: the observer stops it once, and the arrow is kept', () => {
  const g = createBlasting(groundHeight, 3);
  while (!g.tourers.on) stepBlasting(g, 0.05);
  const s = blockedSlope(g), yaw = Math.atan2(s.x - POST.x, s.z - POST.z), e = elevationFor(groundHeight, s);
  g.points = 1000; g.mult = 3;
  assert.equal(fire(g, yaw, e).why, 'halt');
  assert.deepEqual([g.points, g.mult, g.shells], [1000 + AVA.points.halt, 1, AVA.shells]);
  const o = g.slopes[0];
  assert.ok(fire(g, Math.atan2(o.x - POST.x, o.z - POST.z), elevationFor(groundHeight, o)).ok, 'elsewhere he may');
  while (g.tourers.on) stepBlasting(g, 0.05);
  assert.equal(blockedSlope(g), null);
});

test('it ends with the slopes, the arrows or the time; what is left over counts only when all are down', () => {
  const g = createBlasting(groundHeight, 5);
  while (!g.over) stepBlasting(g, 0.1);
  assert.equal(g.over, 'time'); assert.ok(g.t < AVA.limitS + 1); assert.equal(g.points, 0);
  const done = playBlasting(groundHeight, { seed: 2 });
  assert.equal(done.over, 'clear'); assert.equal(releasedCount(done), 7); assert.ok(done.bonus.seconds > 0);
  const state = { game: done };
  assert.ok(M.objectives.every((o) => o.check({}, state).done)); assert.equal(M.score(state), done.points);
});

test('the medals: gold for who allows for the wind, no medal to speak of for who does not', () => {
  const median = (o) => { const r = []; for (let seed = 1; seed <= 45; seed++) r.push(playBlasting(groundHeight, { ...o, seed }).points); r.sort((a, b) => a - b); return r[22]; };
  const good = median({ noise: 7, think: 8, know: 0.85 }), fair = median({ noise: 10, think: 9, know: 0.6 }), calm = median({ noise: 6, know: 0, think: 8 }), poor = median({ noise: 16, know: 0.4, think: 10, blind: true });
  assert.equal(medalFor(good, M.medals, true), 'gold', `good: ${good}`);
  assert.equal(medalFor(fair, M.medals, true), 'silver', `fair: ${fair}`);
  assert.ok(['bronze', null].includes(medalFor(calm, M.medals, true)), `without the wind: ${calm}`);
  assert.equal(medalFor(poor, M.medals, true), null, `poor: ${poor}`);
});
