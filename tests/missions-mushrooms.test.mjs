import assert from 'node:assert/strict';
import test from 'node:test';
import { KINDS, MUSHROOM_MISSION, SHROOM, createShrooms, examine, growMushrooms, kneelAt, layOut, leave, nearShroom, sightings, stepShrooms, take, valueOf } from '../js/missions-data-mushrooms.js';
import { getMission } from '../js/missions-data.js';
import { medalFor } from '../js/missions-progress.js';
import { playShrooms } from './helpers/sommer-bots.mjs';

const M = MUSHROOM_MISSION, DT = 1 / 30;
const wait = (g, s) => { for (let t = 0; t < s; t += DT) stepShrooms(g, DT); };
const pick = (g, kind, o = {}) => { const m = { i: 900 + g.basket.length, kind, x: 0, z: 0, grams: 200, old: false, worms: false, size: 1, yaw: 0, gone: false, under: false, cut: false, ...o }; kneelAt(g, m); return m; };

test('the mission: by points under new rules, two kilos at most', () => {
  assert.equal(getMission('mushroom-hunt'), M); assert.equal(M.rules, 2); assert.equal(M.board, 'mushroom-hunt-2'); assert.equal(M.score(M.createState()), 0); assert.equal(SHROOM.limitG, 2000);
});

test('every good one has a double, and what one sees when turned over tells them apart', () => {
  for (const [id, K] of Object.entries(KINDS)) {
    assert.equal(K.worth === null, !!K.harm, id);
    if (!K.like) continue;
    const other = KINDS[K.like]; assert.equal(other.like, id); assert.notEqual(K.worth === null, other.worth === null, `${id}: one good, one not`); assert.notEqual(K.under[0], other.under[0]); assert.notEqual(K.cut[0], other.cut[0]);
  }
});

test('what grows: only in the forest, apart from each other, other places every time', () => {
  const a = growMushrooms(1, (x) => x < 1650), b = growMushrooms(2);
  assert.ok(a.length > 40 && a.every((m) => m.x < 1650)); assert.ok(b.length > 50); assert.notEqual(a[0].x, b[0].x);
  for (const m of b) assert.ok(b.every((o) => o === m || Math.hypot(o.x - m.x, o.z - m.z) >= 1.9));
  assert.ok(Object.keys(KINDS).every((k) => b.some((m) => m.kind === k)));
});

test('on one\'s knees: a look costs time and shows more, the worms are seen in the cut alone', () => {
  const g = createShrooms(3), m = pick(g, 'porcini', { worms: true });
  assert.equal(sightings(m).length, 1); assert.ok(examine(g, 'under')); assert.equal(take(g), null, 'not while the hands are busy'); wait(g, SHROOM.look + 0.1);
  assert.ok(m.under); assert.equal(sightings(m).length, 2); examine(g, 'cut'); wait(g, SHROOM.cut + 0.1); assert.equal(sightings(m).length, 4);
  leave(g); assert.equal(g.left, 1); assert.equal(g.at, null); assert.equal(nearShroom(g, 0, 0), null);
});

test('the basket: over two kilos the poorest make room for a better one, a poorer one has to stay', () => {
  const g = createShrooms(4);
  for (let i = 0; i < 10; i++) { pick(g, 'saffron'); assert.equal(take(g), 'taken'); }
  assert.equal(g.grams, 2000); pick(g, 'saffron'); assert.equal(take(g), 'full'); leave(g);
  pick(g, 'chanterelle'); assert.equal(take(g), 'taken'); assert.equal(g.grams, 2000); assert.equal(g.basket.filter((m) => m.kind === 'chanterelle').length, 1);
});

test('the control: good ones in a row count more, a bad one breaks the row, a deadly one costs dear', () => {
  const lay = (kinds) => { const g = createShrooms(5); for (const k of kinds) { pick(g, k); take(g); } layOut(g); wait(g, 30); assert.ok(g.done); return g; };
  const good = lay(Array(8).fill('porcini')), mixed = lay(['porcini', 'porcini', 'porcini', 'porcini', 'bitter', 'porcini', 'porcini', 'porcini', 'porcini']);
  assert.ok(good.points > 8 * valueOf({ kind: 'porcini', grams: 200 })); assert.ok(mixed.points < good.points - 40); assert.equal(good.verdict.length, 8);
  assert.ok(valueOf({ kind: 'webcap', grams: 60 }) < valueOf({ kind: 'bitter', grams: 60 }) * 5); assert.equal(lay(['webcap']).points, 0, 'never below nothing');
  const late = createShrooms(6); pick(late, 'porcini'); take(late); wait(late, SHROOM.shutS + 1); assert.ok(late.shut); assert.ok(M.objectives[0].check({ x: 1600, z: 0 }, { game: late }).fail);
});

test('the bots: gold for one who looks closely, nothing much for one who takes what looks good from above', () => {
  const mean = (...o) => { let s = 0; for (let i = 1; i <= 10; i++) s += playShrooms(i * 13, ...o).score; return s / 10; };
  const good = mean(0.8), fair = mean(0.35), careless = mean(0.8, { careless: true });
  assert.ok(good >= M.medals.gold * 0.97, `${good}`); assert.ok(fair >= M.medals.bronze && fair < M.medals.gold, `${fair}`); assert.ok(careless < M.medals.silver * 0.65, `${careless}`);
  assert.ok(medalFor(playShrooms(26, 1).score, M.medals, true)); assert.ok(M.summary({ game: playShrooms(26, 1).g }).length >= 2);
});
