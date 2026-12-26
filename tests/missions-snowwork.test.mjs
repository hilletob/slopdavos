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
    const n = m.id === 'snow-shovel' ? 3 : 2;
    assert.deepEqual([m.board, m.rules], [`${m.id}-${n}`, n]);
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

test('shovel: the path lies south of the house, the gate at its near end', () => {
  const P = S.path, mid = S.frame.toWorld((P.u0 + P.u1) / 2, (P.v0 + P.v1) / 2), b = S.plough.box;
  assert.ok(mid.z > -1050 && !inBuilding(mid.x, mid.z) && Math.hypot(SHOVEL_START.x - mid.x, SHOVEL_START.z - mid.z) < 9);
  assert.ok(b.u0 <= P.u0 && b.u1 < P.u0 + 2.5 && b.v0 === P.v0 && b.v1 === P.v1);
});

test('shovel: walking fills the scoop, Space throws it into the garden whichever way one faces', () => {
  const g = createShovelGame(), walk = (x, y, n, hold = false) => { for (let i = 0; i < n; i++) stepShovelGame(g, DT, { x, y, throw: hold }); };
  walk(1, 0, 70);
  assert.ok(g.load >= S.capacity * 0.99 && g.events.some((e) => e.kind === 'full'));
  const snow = () => g.grid.h.reduce((a, h) => a + h, 0) * S.cell ** 2 + g.load + (g.thrown?.volume || 0), all = snow();
  for (const h of [0, 1.6, 3.1, -1.6]) { g.h = h; assert.ok(throwLanding(g).v > S.path.v1 + 0.5); }
  g.h = 0; walk(0, 0, 2, true); walk(0, 0, 70);
  const land = g.events.find((e) => e.kind === 'land');
  assert.ok(land.full && g.points === land.got && g.full === 1 && g.load === 0);
  assert.ok(Math.abs(snow() - all) < 0.05, 'the snow is moved, not lost');
  // a loaded scoop is heavy
  const a = createShovelGame(); a.load = S.capacity; for (let i = 0; i < 30; i++) stepShovelGame(a, DT, { x: 1, y: 0, throw: false });
  assert.ok(a.vx < S.loaded + 0.05);
});

test('shovel: the plough comes once, its ridge in the gate and over whoever stands there', () => {
  const at = (u) => { const g = createShovelGame(); g.grid.h.fill(0); g.cleared = S.plough.at; g.x = u; g.y = 2.7; for (let k = 0; k < (S.plough.warnS + 0.1) / DT; k++) stepShovelGame(g, DT, { x: 0, y: 0, throw: false }); return g; };
  const under = at(1.2), off = at(6);
  assert.deepEqual(under.events.map((e) => e.kind), ['coming', 'ridge']);
  assert.ok(under.plough.hit && under.stun > 0 && !off.plough.hit && off.stun <= 0);
  assert.ok(off.cleared < 0.95 && off.plough.done);
});

test('shovel: over in a minute or two; whoever fills the scoop makes gold, a hasty one less', () => {
  const run = (skill, seed) => { const { g } = playShovel(skill, { rnd: mulberry32(seed) }); assert.ok(g.cleared >= S.goal && g.t < 90, `skill ${skill}: ${g.cleared} ${g.t}`); return shovelScore(g); };
  const best = run(0.9, 1), poor = [2, 3, 4].map((s) => run(0.1, s)).reduce((a, b) => a + b) / 3, M = SNOW_SHOVEL_MISSION.medals;
  assert.equal(medalFor(best, M, true), 'gold', `${best}`);
  assert.ok(poor < best * 0.6, `${poor} ${best}`);
  // (an unhurried person still has a medal)
  const slow = createShovelGame(); Object.assign(slow, { points: 25 * S.perLoad * 2, cleared: S.goal, t: 110 });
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
  for (const s of [...ROAD_TEXTS, 'Scoop', 'Auger', 'Jammed!', 'Turn the chute', 'The snow plough is coming!', 'Snow drift: slow down', 'Snow shovel']) assert.notEqual(t(s), s, s);
  const says = (made, en, de) => { assert.equal(made, en); assert.equal(t(made), de); };
  const g = createShovelGame(); Object.assign(g, { full: 12, throws: 15, t: 1000 }); g.streak.best = 4;
  says(SNOW_SHOVEL_MISSION.summary({ game: g })[0], '12 full scoops of 15 · best multiplier ×4', '12 volle Schaufeln von 15 · bester Multiplikator ×4');
  says(SNOW_SHOVEL_MISSION.summary({ game: g })[1], '0 points for the time', '0 Punkte für die Zeit');
  const b = createBlowerGame(); Object.assign(b, { clean: 18, spoilt: 2, jams: 1, hits: 1 });
  says(SNOW_BLOWER_MISSION.summary({ game: b })[1], '18 stretches kept clean, 2 spoilt · jammed 1 × · 1 cars hit', '18 Abschnitte sauber, 2 getroffen · 1 × verstopft · 1 Auto angefahren');
  setLanguage('en');
});
