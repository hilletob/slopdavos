import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { ALPINE_ROSES_MISSION, RARE, ROSE, before, bringHome, createBushes, createRoses, cut, halfOf, kneel, look, pickRare, rosesScore, shoot, stepRoses, stormKm, windAt } from '../js/missions-data-alpenrosen.js';
import { getMission } from '../js/missions-data.js';
import { medalFor } from '../js/missions-progress.js';
import { groundHeight } from '../js/terrain.js';
import { playRoses } from './helpers/outdoor-bots.mjs';

const DT = 1 / 30, still = { x: -1500, z: -1220, moving: 0, crouch: false };
const M = ALPINE_ROSES_MISSION;
const calm = (g) => { let i = 0; while (windAt(g.t) > 0.25 || windAt(g.t + 0.45) > ROSE.calm - 0.05) { stepRoses(g, still, DT); assert.ok(i++ < 900, 'a lull comes'); } };

test('the mission: scored by points, a new list under new rules, its field on the slope above the forest', () => {
  assert.equal(getMission('alpine-roses'), M);
  assert.equal(M.rules, 2); assert.equal(M.board, 'alpine-roses-2'); assert.ok(M.scoreMode);
  assert.equal(M.score(M.createState()), 0);
  const f = ROSE.field;
  for (const x of [f.x0, f.x1]) for (const z of [f.z0, f.z1]) { const h = groundHeight(x, z) + 1558; assert.ok(h > 2040 && h < 2220, `${h.toFixed(0)} m`); }
});

test('the bushes: the same places every run, other trusses; the best further from the house', () => {
  const a = createBushes(1), b = createBushes(2), hut = (o) => Math.hypot(o.x - ROSE.hut.x, o.z - ROSE.hut.z);
  assert.equal(a.length, ROSE.bushes);
  assert.deepEqual(a.map((o) => [o.x, o.z]), b.map((o) => [o.x, o.z]));
  assert.notDeepEqual(a.map((o) => o.heads.map((h) => h.kind)), b.map((o) => o.heads.map((h) => h.kind)));
  const share = (list) => { const h = list.flatMap((o) => o.heads); return h.filter((q) => q.kind === 'opening' || q.kind === 'white').length / h.length; };
  let near = 0, far = 0;
  for (let s = 1; s <= 12; s++) { const all = createBushes(s); near += share(all.filter((o) => hut(o) < 170)); far += share(all.filter((o) => hut(o) > 300)); }
  assert.ok(far > near * 1.25, `${near} ${far}`);
  for (const r of RARE) assert.ok(a.every((o) => Math.hypot(o.x - r.x, o.z - r.z) > 2), r.id);
});

test('at a bush: from truss to truss, a clean cut in the lull, a torn one in the gust, half of it stays', () => {
  const g = createRoses(3), b = g.bushes.find((o) => o.heads.filter((h) => h.kind === 'opening').length >= 1 && o.heads.length >= 6);
  assert.equal(before(g, b.x + 1, b.z).bush, b);
  kneel(g, b, b.x + 1, b.z);
  const seen = new Set([g.sel.k]);
  for (const [x, y] of [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 0], [0, 1], [-1, 0], [-1, 0], [0, -1], [1, 0]]) { look(g, x, y); seen.add(g.sel.k); }
  assert.ok(seen.size >= 4, `${seen.size} trusses reached`);
  const best = b.heads.find((h) => h.kind === 'opening'); best.bee = 0; g.sel = best;
  calm(g); cut(g);
  for (let t = 0; t < 1.2; t += DT) stepRoses(g, still, DT);
  assert.equal(g.points, ROSE.points.opening); assert.equal(g.clean, 1); assert.equal(g.sprigs.length, 1); assert.equal(Math.floor(g.streak.level), 1);
  g.events.length = 0; b.cut = halfOf(b); cut(g);
  assert.equal(g.act, null); assert.ok(g.events.some((e) => e.kind === 'half'));
});

test('a faded truss and a bumblebee cost the multiplier, not points', () => {
  for (const spoil of [(h) => { h.kind = 'faded'; h.bee = 0; }, (h) => { h.kind = 'open'; h.bee = 9; }]) {
    const g = createRoses(4), b = g.bushes[30]; g.streak.level = 3; g.streak.left = 99;
    kneel(g, b, b.x + 1, b.z); spoil(g.sel); calm(g); g.sel.bee = g.sel.bee ? 9 : 0; cut(g);
    for (let t = 0; t < 1; t += DT) stepRoses(g, still, DT);
    assert.equal(g.points, 0); assert.equal(g.streak.level, 0); assert.equal(g.wrong, 1);
  }
});

test('the protected flowers: a photo pays, picking is forbidden', () => {
  const g = createRoses(5), [a, b] = g.rare;
  shoot(g, a); for (let t = 0; t < 1; t += DT) stepRoses(g, still, DT);
  assert.equal(g.photos, 1); assert.equal(g.points, ROSE.photo.points);
  pickRare(g, b); assert.equal(g.points, 0); assert.equal(g.streak.level, 0);
});

test('the storm: the thunder comes three seconds a kilometre after the flash, nearer each time; the rain takes the sprigs, crouching saves them', () => {
  assert.ok(stormKm(0) === 9 && stormKm(90) < 6 && stormKm(ROSE.storm.at) === 0);
  const g = createRoses(6), heard = [];
  let flash = 0;
  for (let t = 0; t < ROSE.storm.at; t += DT) { stepRoses(g, still, DT); for (const e of g.events) { if (e.kind === 'flash') flash = g.t; if (e.kind === 'thunder') heard.push([e.km, g.t - flash]); } g.events.length = 0; }
  assert.ok(heard.length >= 5);
  heard.forEach(([km, s], i) => { assert.ok(Math.abs(s - 3 * km) < 0.1); if (i) assert.ok(km < heard[i - 1][0]); });
  for (const crouch of [true, false]) {
    const q = createRoses(7); q.t = ROSE.storm.at + 1; q.sprigs = Array.from({ length: 9 }, () => ({ kind: 'open', got: 60 })); q.points = 540;
    let hit = null; for (let t = 0; t < 14 && !hit; t += DT) { stepRoses(q, { ...still, crouch: crouch && !!q.tingle }, DT); hit = q.events.find((e) => e.kind === 'strike'); }
    assert.equal(!!hit.safe, crouch); assert.equal(q.stun > 0, !crouch);
  }
  const out = createRoses(8); for (let t = 0; t < ROSE.storm.over + 1; t += DT) stepRoses(out, still, DT);
  assert.ok(out.over); assert.match(M.objectives[0].check({ x: -1500, z: -1220 }, { game: out }).fail, /storm/);
  bringHome(out); assert.ok(rosesScore(out) >= 0);
});

test('the bots: a sure eye earns gold, a hasty one a medal, and the score grows with the skill', () => {
  const mean = (skill) => { let s = 0; for (let i = 1; i <= 12; i++) s += playRoses(i * 17, skill).score; return s / 12; };
  const [a, b, c] = [1, 0.8, 0.2].map(mean);
  assert.equal(medalFor(a, M.medals, true), 'gold', `${a}`); assert.equal(medalFor(b, M.medals, true), 'gold', `${b}`);
  assert.ok(['silver', 'bronze'].includes(medalFor(c, M.medals, true)), `${c}`); assert.ok(a > b && b > c);
});

test('the three outdoor missions have their new lists in the migration, the old ones closed', () => {
  const sql = readFileSync(new URL('../supabase/migrations/20261224170000_outdoor_2.sql', import.meta.url), 'utf8');
  for (const id of ['alpine-roses', 'snowshoe-junkerboden', 'post-boxes']) {
    const m = getMission(id), row = sql.match(new RegExp(`\\('${m.board}', '${id}', 'score', (\\d+), (\\d+), (\\d+)\\)`));
    assert.ok(row, id); assert.ok(+row[3] > m.medals.gold * 1.5, id); assert.ok(sql.includes(`'${id}-1'`), id);
  }
});
