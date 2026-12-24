import assert from 'node:assert/strict';
import test from 'node:test';
import { CLASS_IDS, HUNT, IBEX_MISSION, ROCKS, STATIONS, broadside, classOf, createHunt, eyeOf, fire, inSight, judge, knotsOf, onLine, openCard, shutCard, stepHunt, stepHunter, windOf } from '../js/missions-data-ibex.js';
import { getMission } from '../js/missions-data.js';
import { medalFor } from '../js/missions-progress.js';
import { groundHeight } from '../js/terrain.js';
import { playIbex } from './helpers/sommer-bots.mjs';

const M = IBEX_MISSION, DT = 1 / 30, flat = () => 0;
const alone = (g, a) => { g.herd = [a]; a.state = 'rest'; a.up = false; a.lie = false; a.t = 99; a.tx = null; a.turn = 0; return a; };
/** A line from (x, z) onto the vitals of `a` */
const aimAt = (g, me, a, up = 0.66) => { const eye = { x: me.x, y: g.height(me.x, me.z) + eyeOf(g, me), z: me.z }, dx = a.x + Math.sin(a.heading) * 0.2 - eye.x, dy = g.height(a.x, a.z) + up - eye.y, dz = a.z + Math.cos(a.heading) * 0.2 - eye.z, L = Math.hypot(dx, dy, dz); return [eye, { x: dx / L, y: dy / L, z: dz / L }]; };

test('the mission: scored by points under new rules, one buck of one class on the permit', () => {
  assert.equal(getMission('ibex-hunt'), M); assert.equal(M.rules, 2); assert.equal(M.board, 'ibex-hunt-2'); assert.equal(M.score(M.createState()), 0);
  for (let i = 1; i < 12; i++) { const g = createHunt(i); assert.ok(['middle', 'old'].includes(g.permit)); assert.ok(g.herd.filter((a) => classOf(a) === g.permit).length >= 2, 'more than one to choose from'); assert.deepEqual(new Set(g.herd.map(classOf)), new Set(CLASS_IDS)); }
});

test('the knots: two a year from the second on, the age is half their number and one more', () => {
  for (const age of [2, 3, 5, 9]) assert.equal(knotsOf({ sex: 'm', age }) / 2 + 1, age);
  assert.equal(knotsOf({ sex: 'f', age: 6 }), 0); assert.equal(classOf({ sex: 'm', age: 3 }), 'young'); assert.equal(classOf({ sex: 'm', age: 5 }), 'middle'); assert.equal(classOf({ sex: 'm', age: 6 }), 'old');
});

test('the ground: every terrace in sight from the start, out of range, the rocks off the terraces', () => {
  for (const c of STATIONS[0]) { assert.ok(inSight(HUNT.start.x, HUNT.start.z, HUNT.eyes.up, c), `${c.x}, ${c.z}`); assert.ok(Math.hypot(c.x - HUNT.start.x, c.z - HUNT.start.z) > HUNT.far + 40); }
  for (const s of STATIONS.flat()) { assert.ok(ROCKS.some((r) => Math.hypot(r.x - s.x, r.z - s.z) < 110), 'a rock within range of it'); assert.ok(ROCKS.every((r) => Math.hypot(r.x - s.x, r.z - s.z) > s.r), 'none on it'); }
});

test('judging: right pays and lifts the multiplier, wrong tells the truth and drops it', () => {
  for (const right of [true, false]) {
    const g = createHunt(3), a = g.herd[4], i = CLASS_IDS.indexOf(classOf(a));
    assert.ok(openCard(g, a)); judge(g, right ? i : (i + 1) % 4);
    assert.equal(a.judged, classOf(a)); assert.equal(g.points > 0, right); assert.equal(g.streak.level > 0, right);
    shutCard(g); assert.equal(openCard(g, a), false, 'once is enough');
  }
});

test('the wind: down the slope in the cold, up it once the sun is there, and then it carries the scent', () => {
  assert.ok(!windOf(20).upwards && windOf(400).upwards && windOf(195).speed < 0.6);
  const unease = (t) => { const g = createHunt(5); g.t = t; g.herd.forEach((a) => { a.up = false; a.t = 99; }); const me = { x: -1650, z: -2140 }; g.walker.low = true; for (let i = 0; i < 60; i++) { g.t = t; stepHunt(g, me, DT); } return g.smelt; };
  assert.equal(unease(20), false); assert.equal(unease(400), true);
});

test('seen: a rock hides, going low helps, and an ibex with its head up sees more', () => {
  const r = ROCKS[9], a = { x: STATIONS[0][0].x, z: STATIONS[0][0].z }, away = Math.atan2(r.x - a.x, r.z - a.z), at = { x: r.x + Math.sin(away) * (r.r + 0.6), z: r.z + Math.cos(away) * (r.r + 0.6) };
  const g = createHunt(2), low = eyeOf({ ...g, walker: { low: true } }, at), up = eyeOf(g, at);
  assert.ok(low < up); assert.ok(eyeOf(g, { ...at, aim: true }) > low, 'the rifle over the rock');
  const loud = (sneak) => { const w = { heading: 0, speed: 0, breath: 0.2, blown: false, noise: 0 }; for (let t = 0; t < 4; t += DT) stepHunter(w, { forward: 1, sneak }, DT, { grade: 0 }); return w.noise; };
  assert.ok(loud(false) > 0.9 && loud(true) < 0.25);
});

test('the shot: the right buck broadside and near is clean; the wrong one, one from the front, one behind it cost', () => {
  const shot = (o = {}) => { const g = createHunt(4, flat); g.permit = 'middle'; const a = alone(g, g.herd.find((q) => q.age === (o.age || 5))); Object.assign(a, { x: 0, z: o.far || 90, heading: o.front ? Math.PI : Math.PI / 2 }); if (o.behind) { const b = { ...a, i: 7, z: a.z + 12 }; g.herd.push(b); } g.points = 1000; const me = { x: 0, z: 0, aim: true }, [eye, dir] = aimAt(g, me, a); assert.ok(o.front || broadside(a, 0, 0) > 0.9); return [fire(g, me, eye, dir), g]; };
  const [clean, g] = shot(); assert.equal(clean, 'clean'); assert.ok(g.points > 1600);
  const [far, f] = shot({ far: 149 }); assert.equal(far, 'clean'); assert.ok(f.points < g.points - 100, 'near is worth more');
  assert.equal(shot({ age: 8 })[0], 'wrong'); assert.ok(shot({ age: 8 })[1].points < 1000);
  assert.equal(shot({ front: true })[0], 'poor'); assert.ok(shot({ behind: true })[1].points < g.points - 200);
  const h = createHunt(4, flat); alone(h, h.herd[4]); Object.assign(h.herd[0], { x: 0, z: 90 }); assert.equal(fire(h, { x: 0, z: 0 }, { x: 0, y: 1.6, z: 0 }, { x: 0, y: 1, z: 0 }), 'miss'); assert.equal(h.rounds, HUNT.rounds - 1); assert.equal(h.flights, 1);
  assert.equal(onLine(h, { x: 0, y: 1.6, z: 0 }, { x: 0, y: 1, z: 0 }), null);
});

test('the bots: gold for a patient hunter, little for one who runs up or shoots without judging', () => {
  const mean = (...o) => { let s = 0; for (let i = 1; i <= 8; i++) s += playIbex(i * 13, ...o).score; return s / 8; };
  const good = mean(0.8), fair = mean(0.5), rush = mean(0.8, { rush: true }), blind = mean(0.8, { blind: true });
  assert.equal(medalFor(good, M.medals, true), 'gold', `${good}`); assert.equal(medalFor(fair, M.medals, true), 'silver', `${fair}`);
  assert.ok(rush < M.medals.silver && blind < M.medals.silver, `${rush}, ${blind}`);
  const { g } = playIbex(13, 0.8); assert.equal(M.summary({ game: g }).length, 2); assert.ok(Number.isFinite(groundHeight(HUNT.start.x, HUNT.start.z)));
});
