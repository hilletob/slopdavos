import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BLOWER_GAME, BLOWER_ZONES, SHOVEL_GAME, SHOVEL_START, SNOWWORK_MISSIONS, SNOW_BLOWER_MISSION, SNOW_SHOVEL_MISSION,
  blowerAhead, blowerLanding, blowerScore, createBlowerField, createBlowerGame, createShovelGame, createStreak, driftAt, fieldCleared, hitParkedCar, multiplier, raise,
  shovelScore, stepBlowerGame, stepShovelGame, stepStreak, throwLanding, zoneHit
} from '../js/missions-data-snowwork.js';
import { BLOWER, BLOWER_CARS, createBlowerRoute, mulberry32, projectRoute } from '../js/missions-data-work.js';
import { MISSIONS, getMission } from '../js/missions-data.js';
import { medalFor } from '../js/missions-progress.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { playBlower, playShovel } from './helpers/snowwork-bots.mjs';
import { frameWith } from './helpers/frames.mjs';
import { loadI18n } from './helpers/dom-stub.mjs';

// (js/missions-data-snowwork.js is three.js-free: the rules played by bots)

const DT = 1 / 60, S = SHOVEL_GAME, B = BLOWER_GAME, frame = frameWith();
const inRing = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const xi = r[i], zi = r[i + 1], xj = r[j], zj = r[j + 1]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
const inBuilding = (x, z) => DAVOS_DATA.buildings.some((b) => Math.abs(b.ring[0] - x) < 200 && Math.abs(b.ring[1] - z) < 200 && inRing(b.ring, x, z));

test('both are registered, scored by points on new lists', () => {
  assert.deepEqual(SNOWWORK_MISSIONS.map((m) => m.id), ['snow-shovel', 'snow-blower']);
  for (const m of SNOWWORK_MISSIONS) {
    assert.ok(MISSIONS.includes(m) && getMission(m.id) === m && m.season === 'winter' && m.scoreMode);
    assert.deepEqual([m.board, m.rules], [`${m.id}-2`, 2]);
    assert.ok(m.medals.gold > m.medals.silver && m.medals.silver > m.medals.bronze);
    const s = m.start, state = m.createState();
    assert.ok(Number.isFinite(s.heading) && !inBuilding(s.x, s.z));
    for (const o of m.objectives) { const v = o.check(frame({ mode: m.mode }), state); assert.equal(v.done, false); assert.equal(typeof v.text, 'string'); }
    assert.equal(m.score(state), 0);
    assert.equal(m.summary(state).length, 2);
  }
});

test('the multiplier: up with good work, gone when nothing comes for a while', () => {
  const k = createStreak(5, 2);
  for (let i = 0; i < 9; i++) raise(k);
  assert.equal(multiplier(k), 5);
  stepStreak(k, 1.9); assert.equal(multiplier(k), 5);
  stepStreak(k, 0.2); assert.equal(multiplier(k), 1);
  assert.equal(k.best, 5);
});

test('shovel: the path lies south of the house, the snowman and the slides where they belong', () => {
  const P = S.path, mid = S.frame.toWorld((P.u0 + P.u1) / 2, (P.v0 + P.v1) / 2);
  assert.ok(mid.z > -1050 && !inBuilding(mid.x, mid.z) && Math.hypot(SHOVEL_START.x - mid.x, SHOVEL_START.z - mid.z) < 9);
  assert.ok(S.snowman.v - S.snowman.r > P.v1 && S.snowman.v - P.v1 < S.far, 'in reach from the path');
  for (const { box: b } of S.slides) assert.ok(b.u0 >= P.u0 && b.u1 <= P.u1 && b.v0 >= P.v0 && b.v1 < P.v1);
});

test('shovel: walking fills the scoop, a full one is thrown into the garden or back on the path', () => {
  const g = createShovelGame(), walk = (x, y, n, hold = false) => { for (let i = 0; i < n; i++) stepShovelGame(g, DT, { x, y, throw: hold }); };
  walk(1, 0, 70);
  assert.ok(g.load >= S.capacity * 0.99 && g.events.some((e) => e.kind === 'full'));
  const snow = () => g.grid.h.reduce((a, h) => a + h, 0) * S.cell ** 2 + g.load + (g.thrown?.volume || 0), all = snow();
  // a tap: short, onto the path: nothing gained
  walk(0, 0, 3, true); walk(0, 0, 60);
  assert.ok(g.events.some((e) => e.kind === 'back') && g.points === 0 && g.onPath === 1);
  assert.ok(Math.abs(snow() - all) < 0.05, 'the snow is moved, not lost');
  // filled again, turned to the garden, held for the long throw
  walk(1, 0, 90); walk(0, 1, 12); walk(0, 0, 40, true);
  assert.ok(throwLanding(g, 1).v > S.path.v1);
  walk(0, 0, 60);
  const land = g.events.find((e) => e.kind === 'land');
  assert.ok(land.full && g.points === land.got && g.good === 1);
  // a loaded scoop is heavy
  const a = createShovelGame(); a.load = S.capacity; for (let i = 0; i < 30; i++) stepShovelGame(a, DT, { x: 1, y: 0, throw: false });
  assert.ok(a.vx < S.loaded + 0.05);
});

test('shovel: the roof creaks before it lets go; under it one is buried, away from it it pays', () => {
  const at = (u, v) => { const g = createShovelGame(); g.cleared = S.slides[0].at; g.x = u; g.y = v; for (let i = 0; i < S.slideWarnS / DT + 5; i++) stepShovelGame(g, DT, { x: 0, y: 0, throw: false }); return g; };
  const under = at(5, 2), beside = at(5, 4.3), far = at(13, 4);
  assert.ok(under.events[0].kind === 'creak' && under.buried === 1 && under.stun > 0 && under.load === 0);
  assert.ok(beside.dodged === 1 && beside.points === S.dodge && beside.stun <= 0);
  assert.ok(far.dodged === 0 && far.buried === 0);
});

test('shovel: a good player makes gold, a clumsy one less, and all of them get done', () => {
  const run = (skill, seed) => { const { g } = playShovel(skill, { rnd: mulberry32(seed) }); assert.ok(g.cleared >= S.goal, `skill ${skill}: ${g.cleared}`); return shovelScore(g); };
  const best = run(0.9, 1), poor = [2, 3, 4].map((s) => run(0.1, s)).reduce((a, b) => a + b) / 3, M = SNOW_SHOVEL_MISSION.medals;
  assert.equal(medalFor(best, M, true), 'gold', `${best}`);
  assert.ok(poor < best * 0.75, `${poor} ${best}`);
  // (an unhurried person, half the multiplier and twice the time, still has a medal)
  const slow = createShovelGame(); Object.assign(slow, { points: 50 * S.perLoad * 2, cleared: S.goal, t: 210 });
  assert.ok(medalFor(shovelScore(slow), M, true));
});

test('blower: the stretches to spare stand clear of each other; behind those with houses there is one', () => {
  const route = createBlowerRoute(), near = (side, s0, s1) => DAVOS_DATA.buildings.some((b) => { for (let i = 0; i < b.ring.length; i += 2) { const p = projectRoute(route, b.ring[i], b.ring[i + 1]); if (Math.sign(p.d) === side && Math.abs(p.d) < 13 && p.s > s0 - 6 && p.s < s1 + 6) return true; } return false; });
  BLOWER_ZONES.forEach((z, i) => {
    assert.ok(z.s1 - z.s0 >= 10);
    const next = BLOWER_ZONES[i + 1];
    if (next) assert.ok(next.s0 - z.s1 >= 6.5, `${z.s1} ${next.s0}: time to turn the chute`);
    if (z.kind === 'house') assert.ok(near(z.side, z.s0, z.s1), `a house at ${z.s0}`);
  });
  // out on the right-hand side: thrown right, the snow lands beside the road on the right (d < 0)
  const at = blowerLanding({ s: 20, d: -1.25 }, 0, -1);
  assert.ok(at.d < -6 && zoneHit(at).kind === 'house' && !zoneHit(blowerLanding({ s: 20, d: -1.25 }, 0, 1)));
});

test('blower: fed well it climbs, overfed it jams until one backs off', () => {
  const g = createBlowerGame(), kinds = () => g.events.map((e) => e.kind);
  let s = 157; // (behind a drift, in the ordinary snow)
  for (let i = 0; i < 60 * 10; i++) { s += 3.8 * DT; stepBlowerGame(g, { s, d: -1.25 }, 0, 3.8, DT); }
  assert.ok(g.load > B.green && g.load < 1.08 && multiplier(g.streak) >= 3 && !kinds().includes('jam'), `${g.load}`);
  // into the next drift at the same pace
  s = 200; for (let i = 0; i < 60 * 3 && !g.jam; i++) { s += 3.8 * DT; stepBlowerGame(g, { s, d: -1.25 }, 0, 3.8, DT); }
  assert.ok(g.jam > 0 && multiplier(g.streak) === 1 && kinds().includes('jam'));
  assert.ok(stepBlowerGame(g, { s, d: -1.25 }, 0, 3, DT) < 3, 'no way through');
  for (let i = 0; i < 60 && g.jam; i++) { s -= 1.8 * DT; stepBlowerGame(g, { s, d: -1.25 }, 0, -1.8, DT); }
  assert.ok(g.jam === 0 && kinds().includes('free'));
  // full throttle (1.7 m/s², 6.5 m/s at most): no jam in the ordinary snow, one in the drift
  const w = createBlowerGame(); let v = 0; s = 52;
  for (let i = 0; i < 60 * 40 && s < 96; i++) { v = stepBlowerGame(w, { s, d: -1.25 }, 0, Math.min(6.5, v + 1.7 * DT), DT); s += v * DT; }
  assert.ok(w.jams === 0 && s >= 96, `${w.jams} ${s}`);
  for (let i = 0; i < 60 * 12 && !w.jams; i++) { v = stepBlowerGame(w, { s, d: -1.25 }, 0, Math.min(6.5, v + 1.7 * DT), DT); s += v * DT; }
  assert.equal(w.jams, 1);
  const p = g.points = 500; hitParkedCar(g); assert.equal(g.points, p - B.carHit);
});

test('blower: the field, the roadbook, the cars', () => {
  const f = createBlowerField();
  assert.equal(fieldCleared(f), 0);
  assert.ok(B.drifts.every((d) => driftAt(d.s) >= d.h && BLOWER_CARS.every((c) => Math.abs(c.s - d.s) > d.half)));
  const g = createBlowerGame(); g.s = 80;
  assert.deepEqual(blowerAhead(g, true).slice(0, 2).map((x) => [x.kind, x.side]), [['car', -1], ['block', 0]]);
  g.s = 100; // (on the way back the same side lies on the other hand)
  assert.ok(blowerAhead(g, false).some((x) => x.kind === 'car' && x.side === 1));
  assert.ok(BLOWER.workHalf * 2 > 2.5);
});

test('blower: played well gold, crept or floored far from it', () => {
  const M = SNOW_BLOWER_MISSION.medals, run = (skill, o) => { const { g, log } = playBlower(skill, { rnd: mulberry32(7), ...o }); return { score: blowerScore(g), g, log }; };
  const good = run(0.9);
  assert.equal(medalFor(good.score, M, true), 'gold', `${good.score}`);
  assert.ok(good.g.t < 260 && good.g.cleared > 0.9 && good.log.clean >= 18);
  const creep = run(1, { throttle: 2 }), floor = run(1, { throttle: 6.5 });
  assert.ok(creep.score < M.silver && floor.score < M.silver, `${creep.score} ${floor.score}`);
  assert.ok(floor.log.jam > 5);
});

test('clearing snow speaks German', async () => {
  const { setLanguage, t } = await loadI18n();
  setLanguage('de');
  for (const m of SNOWWORK_MISSIONS) for (const s of [m.title, m.intro, m.finish, ...m.objectives.map((o) => o.title)]) { assert.notEqual(t(s), s, s); assert.doesNotMatch(t(s), /ß/); }
  const { ROAD_TEXTS } = await import('../js/missions-snowhud.js');
  for (const s of [...ROAD_TEXTS, 'Scoop', 'Auger', 'Jammed!', 'Turn the chute', 'The roof creaks …', 'Snow drift: slow down', 'Snow shovel']) assert.notEqual(t(s), s, s);
  const says = (made, en, de) => { assert.equal(made, en); assert.equal(t(made), de); };
  const g = createShovelGame(); Object.assign(g, { good: 12, onPath: 2, manDone: true, t: 1000 }); g.streak.best = 4;
  says(SNOW_SHOVEL_MISSION.summary({ game: g })[0], '12 good throws · best multiplier ×4 · 2 back on the path', '12 gute Würfe · bester Multiplikator ×4 · 2 zurück auf den Weg');
  says(SNOW_SHOVEL_MISSION.summary({ game: g })[1], 'Snowman built · 0 points for the time', 'Schneemann gebaut · 0 Punkte für die Zeit');
  const b = createBlowerGame(); Object.assign(b, { clean: 18, spoilt: 2, jams: 1, hits: 1 });
  says(SNOW_BLOWER_MISSION.summary({ game: b })[1], '18 stretches kept clean, 2 spoilt · jammed 1 × · 1 cars hit', '18 Abschnitte sauber, 2 getroffen · 1 × verstopft · 1 Auto angefahren');
  setLanguage('en');
});
