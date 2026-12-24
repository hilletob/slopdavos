import test from 'node:test';
import assert from 'node:assert/strict';
import { getMission, MISSIONS, REGA_MISSION } from '../js/missions-data.js';
import { missionPin } from '../js/missions-progress.js';
import { groundHeight } from '../js/terrain.js';
import {
  AVA, FIELD, LAWINE_MISSION, PICKUPS, RESCUE, ROUGH, SPOTS, WINCH, alongSlope, bodyDistance, bury, choose, createHold, createLawine, createWinch, dropOk, edgeOf, hookOf, onField, roughAt, scentAt, setOut, sortOut, stateAfter, stepHold, stepRescue, stepSearch, stepWinch, strokeAt, underLoaded, windBite
} from '../js/missions-data-rega.js';
import { mulberry, playLawine, playRescue } from './helpers/rega-bots.mjs';

const DT = 1 / 60, H0 = 1558;
const slope = (x, z, d = 4) => Math.atan(Math.hypot(groundHeight(x + d, z) - groundHeight(x - d, z), groundHeight(x, z + d) - groundHeight(x, z - d)) / (2 * d)) * 57.3;

test('the two missions of the Rega: points, boards and pins of their own', () => {
  assert.equal(getMission('rega-rettung'), REGA_MISSION); assert.equal(getMission('rega-lawine'), LAWINE_MISSION);
  assert.deepEqual([REGA_MISSION.rules, REGA_MISSION.board, LAWINE_MISSION.board], [2, 'rega-rettung-2', 'rega-lawine-1']);
  for (const m of [REGA_MISSION, LAWINE_MISSION]) { assert.ok(m.scoreMode && m.medals.gold > m.medals.silver && m.medals.silver > m.medals.bronze); assert.equal(m.season, 'winter'); }
  const pin = missionPin(LAWINE_MISSION);
  for (const m of MISSIONS) if (m !== LAWINE_MISSION && m.pin?.x !== undefined) assert.ok(Math.hypot(m.pin.x - pin.x, m.pin.z - pin.z) > 12, m.id);
});

test('the places on the survey: an avalanche slope that runs out onto level ground, and a flank with nowhere to land', () => {
  let steep = 0, n = 0;
  for (let u = -205; u <= -100; u += 15) for (const v of [-20, 0, 20]) { const p = onField(u, v), s = slope(p.x, p.z); if (s > 30) steep++; n++; }
  assert.ok(steep / n > 0.7, 'the release zone is steeper than 30°');
  assert.ok(groundHeight(onField(-205, 0).x, onField(-205, 0).z) - groundHeight(FIELD.x, FIELD.z) > 80);
  const flat = onField(68, 6), under = onField(-40, 60);
  assert.ok(dropOk(flat.x, flat.z, slope(flat.x, flat.z)).ok);
  assert.ok(underLoaded(under.x, under.z) && !dropOk(under.x, under.z, 5).ok, 'level and near, but under the slope that has not gone');
  assert.equal(dropOk(FIELD.x, FIELD.z, 3).ok, false); assert.equal(dropOk(flat.x, flat.z, 20).hover, true);
  for (const s of SPOTS) {
    assert.ok(slope(s.x, s.z) > 27 && slope(s.x, s.z) < 33); assert.ok(Math.abs(groundHeight(s.x, s.z) + H0 - s.y) < 3);
    const ahead = groundHeight(s.x + Math.sin(s.fall) * 5, s.z + Math.cos(s.fall) * 5);
    assert.ok(ahead < groundHeight(s.x, s.z) - 2, 'it falls the way it says');
  }
});

test('buried: four apart on the debris, two with a transceiver; the state falls steeply after a quarter of an hour', () => {
  for (let seed = 1; seed < 30; seed++) {
    const list = bury(mulberry(seed));
    assert.deepEqual(list.map((p) => p.kind).sort(), ['beacon', 'beacon', 'dog', 'part']);
    for (const p of list) assert.ok(edgeOf(p.x, p.z) < -3, `on the debris (${edgeOf(p.x, p.z)})`);
    for (const a of list) for (const b of list) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 8);
  }
  assert.ok(stateAfter(9) > 0.9 && stateAfter(35) < 0.35 && stateAfter(500) > 0.1);
  for (let m = 0; m < 60; m++) assert.ok(stateAfter(m + 1) <= stateAfter(m));
});

test('the dog smells downwind only, the probe goes round in a spiral, the shovel wants the green', () => {
  const p = { x: 0, z: 0, depth: 0.9, yaw: 0 }, wind = { x: 1, z: 0 };
  assert.ok(scentAt(p, wind, 10, 0) > 0.3); assert.equal(scentAt(p, wind, -10, 0), 0); assert.equal(scentAt(p, wind, 10, 14), 0);
  assert.ok(scentAt(p, wind, 10, 5, 2) > scentAt(p, wind, 10, 5), 'it takes its time up through the snow');
  assert.ok(Math.hypot(strokeAt(1).x, strokeAt(1).z) < 0.5 && Math.hypot(strokeAt(30).x, strokeAt(30).z) > 0.9);
  const g = createLawine(mulberry(4)), b = g.people.find((q) => q.kind === 'beacon');
  setOut(g, b.x, b.z); g.dog.x += 200; g.dog.z += 200;
  for (let i = 0; i < 60 && !b.found; i++) stepSearch(g, DT, { x: b.x, z: b.z, heading: 0 }, { work: true });
  assert.ok(b.found && b.by === 'probe' && b.strokes <= 2 && bodyDistance(b, b.x, b.z) === 0);
  let full = 0; for (let i = 0; i < 1200 && !b.out; i++) { stepSearch(g, DT, { x: b.x, z: b.z, heading: 0 }, { work: Math.abs(g.dig.c - 0.5) < 0.1 }); full += g.events.filter((e) => e.kind === 'scoop' && e.full).length; g.events.length = 0; }
  assert.ok(b.out && full >= 5 && b.state > 0.5);
});

test('who goes first: the longest under the snow; a wrong one costs its points, not the mission', () => {
  const g = createLawine(mulberry(2));
  g.people.forEach((p, i) => { p.out = p.found = true; p.state = [0.4, 0.96, 0.6, 0.8][i]; });
  sortOut(g);
  assert.deepEqual(g.best, [0, 2, 3, 1]);
  assert.equal(choose(g, 2), 50); assert.equal(choose(g, 2), null); assert.equal(choose(g, 1), 0); assert.equal(choose(g, 0), null);
});

test('the winch: the hook hangs behind the helicopter, a jerk makes it swing', () => {
  const w = createWinch(0, 0); let most = 0;
  for (let i = 0; i < 240; i++) { stepWinch(w, DT, { x: i < 60 ? 1 : 0, z: 0, reel: -1 }); most = Math.max(most, Math.abs(w.ax)); if (i === 30) assert.ok(hookOf(w).x < w.x); }
  assert.ok(most > 0.12 && w.L > 15 && w.L <= WINCH.h);
  assert.equal(PICKUPS.length, 2);
});

test('one skid on the slope: too much weight and it slides, the wrong way round it shakes more', () => {
  const S = SPOTS[0], [h0, h1] = alongSlope(S), wind = RESCUE.wind[0].from;
  assert.ok(Math.abs(Math.abs(h0 - h1) - Math.PI) < 1e-6); assert.ok(windBite(wind, wind) < windBite(wind + Math.PI, wind));
  assert.ok(Math.abs(createHold(S, 0, { x: S.x, z: S.z, h: 2 }, 0).a) < 1e-9);
  const h = createHold(S, h0, { x: S.x, z: S.z, h: 1 }, 0);
  for (let i = 0; i < 600 && !h.slips; i++) stepHold(h, DT, { fwd: 0, right: 0, up: -1 });
  assert.equal(h.slips, 1); assert.ok(!h.on && h.done < h.need);
  const up = createHold(S, h1, { x: S.x, z: S.z, h: 1 }, 1);
  assert.equal(up.side, -createHold(S, h0, { x: S.x, z: S.z, h: 1 }, 1).side);
});

test('the signs: only the party with both arms up is the right one, a wrong visit costs once', () => {
  const st = REGA_MISSION.createState(mulberry(3)), g = st.game, wrong = (g.who + 1) % 4, at = (i) => ({ mode: 'helicopter', x: SPOTS[i].x, y: SPOTS[i].y - H0 + 40, z: SPOTS[i].z, agl: 40, speed: 0, verticalSpeed: 0, heading: 0, dt: DT, t: 1000 });
  assert.equal(g.signs.filter((s) => s === 'yes').length, 1); assert.equal(new Set(g.signs).size, 4);
  for (let i = 0; i < 300; i++) stepRescue(st, at(wrong));
  assert.deepEqual([g.wrong, g.stage], [1, 0]);
  for (let i = 0; i < 300; i++) stepRescue(st, at(g.who));
  assert.equal(g.stage, 1); assert.ok(g.found > 0);
});

test('the rough air: behind the crest up to 2650 m, over it calm; and there is a way between the columns', () => {
  const c = ROUGH[2];
  assert.ok(roughAt(c.x, 2560 - H0, c.z) > 0.9); assert.equal(roughAt(c.x, 2660 - H0, c.z), 0);
  for (const o of ROUGH.slice(6)) assert.ok(roughAt(o.x, 700, o.z) === 1 && roughAt(o.x, 700, o.z + o.r + 5) === 0);
});

test('bots: a good crew wins gold, a middling one a lesser medal, a clumsy one less', () => {
  const mean = (f, skill) => [1, 3, 4, 5].map((seed) => f({ skill, seed }).score).reduce((a, b) => a + b, 0) / 4;
  for (const [f, m] of [[playRescue, REGA_MISSION.medals], [playLawine, LAWINE_MISSION.medals]]) {
    const good = mean(f, 0.9), mid = mean(f, 0.45), bad = mean(f, 0.1), all = `${Math.round(good)} ${Math.round(mid)} ${Math.round(bad)}`;
    assert.ok(good >= m.gold && mid < m.gold && mid >= m.bronze && bad < m.silver && good - mid > 200 && mid - bad > 100, all);
  }
  assert.ok(AVA.perS === 0.1);
});

test('nobody stays unfound for want of luck: after a while the one who got away points to where another was last seen', () => {
  const g = createLawine(mulberry(6)); setOut(g, FIELD.x + 400, FIELD.z);
  for (let i = 0; i < 60 * (AVA.quiet + 1); i++) stepSearch(g, DT, { x: FIELD.x + 400, z: FIELD.z, heading: 0 }, {});
  assert.ok(g.seen && g.people.some((p) => !p.found && Math.hypot(p.x - g.seen.x, p.z - g.seen.z) < AVA.seenR));
  assert.equal(g.events.filter((e) => e.kind === 'seen').length, 1);
});
