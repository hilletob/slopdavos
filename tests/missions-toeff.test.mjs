import test from 'node:test';
import assert from 'node:assert/strict';
import { getMission, MISSIONS } from '../js/missions-data.js';
import { CRASH, KAPO, REGA, SHIELD, SPOTS, TOEFF_MISSION, TOEFF_POLIZEI_MISSION, createCare, createKapo, landingOk, landingPoints, onRoad, regaScore, roadAt, shieldPoints, stepCare, stepKapo, stepPlace, stepRega } from '../js/missions-data-toeff.js';
import { careBot, mulberry, playKapo, playRega } from './helpers/toeff-bots.mjs';

const DT = 1 / 60;

test('the two crash missions: judged by points on boards of their own, on the Flüelapassstrasse', () => {
  for (const m of [TOEFF_MISSION, TOEFF_POLIZEI_MISSION]) {
    assert.equal(getMission(m.id), m);
    assert.ok(m.scoreMode && m.rules === 2 && m.board === `${m.id}-2`);
    assert.ok(m.medals.gold > m.medals.silver && m.medals.silver > m.medals.bronze);
  }
  assert.ok(CRASH.patient.x > 4950 && CRASH.patient.x < 5010 && CRASH.patient.z > -905 && CRASH.patient.z < -870);
  const r = roadAt(onRoad(40, 2.3).x, onRoad(40, 2.3).z);
  assert.ok(Math.abs(r.u - 40) < 0.5 && Math.abs(r.lat - 2.3) < 0.2, 'along the road and back');
  assert.ok(new Set(MISSIONS.map((m) => m.board)).size === MISSIONS.length);
});

test('the landing: near is worth more, too near blows through the site, slopes and distance are refused', () => {
  assert.equal(landingOk(20, 3).ok, false); assert.equal(landingOk(150, 3).ok, false); assert.equal(landingOk(40, 14).ok, false); assert.equal(landingOk(40, 4).ok, true);
  const good = landingPoints({ d: 34, vs: 0.8, heading: REGA.wind.from }), poor = landingPoints({ d: 95, vs: 4, heading: REGA.wind.from + 3 });
  assert.ok(good.soft + good.wind + good.near > 550 && poor.soft + poor.wind + poor.near < 120);
  const st = TOEFF_MISSION.createState(), over = { mode: 'helicopter', x: CRASH.patient.x + 5, z: CRASH.patient.z, agl: 8, speed: 0, verticalSpeed: 0, heading: 0, dt: DT, t: 1000 };
  for (let i = 0; i < 60; i++) stepRega(st, over);
  assert.equal(st.game.washed, 1, 'one gust costs once');
});

test('the care: steady hands get the points, a slip costs once and the task goes on', () => {
  const g = createCare(), bot = careBot(g, 1, mulberry(1));
  let t = 0; for (; !g.over && t < 60; t += DT) stepCare(g, DT, bot());
  assert.ok(g.over && t < 30, `done after ${t.toFixed(0)} s`);
  assert.ok(g.got.reduce((a, b) => a + b, 0) > 500);
  const idle = createCare(); let slips = 0;
  for (let k = 0; k < 40; k += DT) { stepCare(idle, DT, { x: 0, hold: false }); slips += idle.events.filter((e) => e.kind === 'slip').length; idle.events.length = 0; }
  assert.ok(slips > 1, 'nobody holds the head: it rolls away');
});

test('the shield belongs above the site, across the closed lane; triangles and cones are set by standing at them', () => {
  const p = onRoad(SHIELD.u, -2.3), wrong = onRoad(SHIELD.u, 2.3), below = onRoad(-30, -2.3);
  assert.ok(shieldPoints(p.x, p.z, p.yaw + 0.6).points > shieldPoints(p.x, p.z, p.yaw).points && shieldPoints(p.x, p.z, p.yaw).good);
  assert.equal(shieldPoints(wrong.x, wrong.z, 0).good, false); assert.equal(shieldPoints(below.x, below.z, 0).good, false);
  const g = createKapo(); g.on = true;
  assert.equal(stepPlace(g, 0.2, SPOTS[0]), -1); assert.equal(stepPlace(g, 0.4, SPOTS[0]), 0); assert.ok(g.warned.up && !g.warned.down);
});

test('one lane: both sides at once stand nose to nose, a car in the stretcher\'s way is dangerous', () => {
  const run = (go, until) => { const g = createKapo(); g.on = g.work = true; g.warned = { up: true, down: true }; const seen = []; for (let t = 0; t < until; t += DT) { stepKapo(g, DT, t < DT ? go : {}); seen.push(...g.events.map((e) => e.kind)); g.events.length = 0; } return { g, seen }; };
  assert.ok(run({ up: true, down: true }, 60).seen.includes('standoff'));
  assert.ok(run({}, 60).seen.includes('honk'), 'nobody drives: they grumble');
  const open = run({ up: true }, KAPO.shiftS + 1);
  assert.ok(open.g.passed > 8 && !open.seen.includes('standoff') && open.seen.includes('done'));
});

test('bots: a good crew and a good patrol win gold, a middling one a medal, a clumsy one less', () => {
  const mean = (f, skill) => [1, 2, 3].map((seed) => f({ skill, seed }).score).reduce((a, b) => a + b, 0) / 3;
  const M = TOEFF_MISSION.medals, K = TOEFF_POLIZEI_MISSION.medals;
  assert.ok(mean(playRega, 0.9) >= M.gold && mean(playRega, 0.1) < M.gold);
  const good = mean(playKapo, 0.85), mid = mean(playKapo, 0.5), bad = mean(playKapo, 0.1);
  assert.ok(good >= K.gold * 0.95 && mid >= K.bronze && mid < K.gold && bad < K.bronze, `${good} ${mid} ${bad}`);
  assert.ok(regaScore(TOEFF_MISSION.createState()) === 0);
});
