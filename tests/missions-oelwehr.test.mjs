import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BOATHOUSE, OELWEHR_MISSION as M, OELWEHR_MISSIONS, OIL, OILED, START, createLake, drifting, lakeHint, lakePoints, shoreAt, stepLake } from '../js/missions-data-oelwehr.js';
import { MISSIONS, getMission } from '../js/missions-data.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { payOf } from '../js/economy.js';
import { medalFor } from '../js/missions-progress.js';
import { loadI18n } from './helpers/dom-stub.mjs';
import { frameWith } from './helpers/frames.mjs';
import { playLake } from './helpers/oelwehr-bots.mjs';

const frame = frameWith({ mode: 'person', dt: 1 / 30 }), none = { gas: 0, steer: 0 };

test('the oil on the lake: registered, paid, on the real lake by the real boathouse', () => {
  assert.deepEqual(OELWEHR_MISSIONS, [M]);
  assert.ok(MISSIONS.includes(M) && getMission('feuerwehr-oelsperre') === M && payOf(M));
  assert.match(readFileSync(new URL('../js/missions-world.js', import.meta.url), 'utf8'), /case 'boom'/);
  const st = M.createState();
  for (const o of M.objectives) assert.equal(o.check(frame({ x: M.start.x, z: M.start.z }), st).done, false);
  assert.equal(M.summary(st).length, 3);
  const house = DAVOS_DATA.buildings.find((b) => b.id === 'w957218565');
  assert.equal(house.kind, 'boathouse');
  assert.ok(Math.hypot(house.ring[0] - BOATHOUSE.x, house.ring[1] - BOATHOUSE.z) < 12);
  assert.ok(shoreAt(START.x, START.z).water && createLake().blobs.every((b) => shoreAt(b.x, b.z).water));
});

test('left alone the oil drives before the wind onto the shore of the Strandbad, and the ducks into it', () => {
  const g = createLake();
  while (g.t < 600 && g.lost < OIL.n * 0.45) stepLake(g, 1 / 20, none);
  assert.ok(g.lost >= OIL.n * 0.45 && g.t > 150, `time to do something: ${g.t}`);
  const beach = DAVOS_DATA.parks.find((p) => p.name === 'Strandbad').ring, lost = g.blobs.filter((b) => b.lost), z = lost.reduce((a, b) => a + b.z / lost.length, 0);
  let m = 1e9; for (let i = 0; i < beach.length; i += 2) m = Math.min(m, ...lost.map((b) => Math.hypot(b.x - beach[i], b.z - beach[i + 1])));
  assert.ok(m < 25 && z > -2300, `${m}`);
  assert.ok(OILED(g) > 0);
  assert.match(M.objectives[0].check(frame({}), { game: g }).fail, /Strandbad/);
});

test('the boom: it holds the oil, and lets it slip under when it is dragged', () => {
  const across = (speed) => { // (a stretch of boom drawn north through the slick)
    const g = createLake();
    g.phase = 'tow'; g.paid = OIL.boom.length; g.x = 1400; g.z = -2300; g.h = 0;
    g.boom = Array.from({ length: 36 }, (_, i) => ({ x: 1548 + i * 2, z: -2350, px: 1548 + i * 2, pz: -2350 }));
    for (let t = 0; t < 22; t += 1 / 60) { for (const p of g.boom) { p.pz = p.z; p.px = p.x; } stepLakeOil(g, speed); }
    return g;
  };
  // (the rule on its own: the oil that has got to the far side of the stretch)
  function stepLakeOil(g, speed) { const before = g.boom.map((p) => p.z); stepLake(g, 1 / 60, none); g.boom.forEach((p, i) => { p.x = p.px = 1548 + i * 2; p.pz = before[i]; p.z = before[i] - speed / 60; }); }
  const behind = (g) => g.blobs.filter((b) => b.z > g.boom[0].z && b.x > 1550 && b.x < 1616).length;
  assert.ok(behind(across(0.4)) * 2 < behind(across(1.8)), `${behind(across(0.4))} against ${behind(across(1.8))}`);
});

test('the bots: a tight ring makes gold, a careless circle silver at most', () => {
  for (const seed of [4711, 99]) {
    const top = playLake(0.9, { seed }), poor = playLake(0.2, { seed });
    assert.equal(top.g.phase, 'done');
    assert.equal(medalFor(lakePoints(top.g), M.medals, true), 'gold', `${lakePoints(top.g)}`);
    assert.equal(OILED(top.g), 0);
    assert.notEqual(medalFor(lakePoints(poor.g), M.medals, true), 'gold');
    assert.ok(drifting(poor.g) + poor.g.lost > drifting(top.g) + top.g.lost);
  }
});

test('the oil brigade speaks German', async () => {
  const { setLanguage, t } = await loadI18n();
  setLanguage('de');
  for (const s of [M.title, M.intro, M.finish, ...M.objectives.map((o) => o.title), lakeHint(createLake())]) assert.notEqual(t(s), s, s);
  const src = readFileSync(new URL('../js/missions-oelwehr.js', import.meta.url), 'utf8') + readFileSync(new URL('../js/missions-data-oelwehr.js', import.meta.url), 'utf8');
  for (const [, s] of src.matchAll(/(?:flash\(|return |\? |: |hint: )'([A-Z][^'\\]{9,}[a-z!?…)])'/g)) if (/ /.test(s)) assert.notEqual(t(s), s, s);
  assert.doesNotMatch(M.summary(M.createState()).map(t).join(' '), /ß/);
  setLanguage('en');
});
