import test from 'node:test';
import assert from 'node:assert/strict';
import { TERRACE, crowdShare, furniture, parasols, places, shadeWanted, winterThings } from '../js/weissfluhjoch-terrace.js';
import { WEISSFLUHJOCH, onWall } from '../js/weissfluhjoch-data.js';
import { inPairRing } from '../js/ring.js';

const F = TERRACE.frame, ring = WEISSFLUHJOCH.terrace.ring, out = (s, o) => onWall(F, s, o);
const inside = ([x, z]) => inPairRing(ring, x, z);

test('everything stands on the terrace, clear of its edge', () => {
  const all = [...TERRACE.tables.flatMap((t) => [-1, 1].flatMap((e) => [[t.s + 0.75, t.o + (e * t.len) / 2], [t.s - 0.75, t.o + (e * t.len) / 2]])), ...TERRACE.round, ...TERRACE.large.map((p) => [p.s, p.o]), ...TERRACE.chairs, ...TERRACE.racks.flatMap(([s, o]) => [[s, o], [s + 2, o]]), ...TERRACE.board, TERRACE.telescope];
  for (const p of all) assert.ok(inside(out(...p)), `off the terrace: ${p}`);
});
test('the way from the door to the rail stays free, and one gets to every table', () => {
  for (const t of TERRACE.tables) { const near = Math.abs(t.s - 16.2); assert.ok(near - 0.8 > 0.35 || t.o > 8.4, `a table in the door's way: ${t.s}, ${t.o}`); }
  for (const p of [...TERRACE.round, ...TERRACE.large.map((q) => [q.s, q.o])]) assert.ok(Math.abs(p[0] - 16.2) > 1);
  // no two tables' seats in one another, no parasol's pole in a table or on a seat
  const T = TERRACE.tables; T.forEach((a, i) => T.slice(i + 1).forEach((b) => assert.ok(Math.abs(a.s - b.s) > 1.55 || Math.abs(a.o - b.o) > (a.len + b.len) / 2 + 0.2, `tables at ${a.s} and ${b.s}`)));
  for (const [s, o] of TERRACE.round) for (const t of T) assert.ok(Math.abs(s - t.s) > 0.95 || Math.abs(o - t.o) > t.len / 2 + 0.2, `a pole at ${s}, ${o}`);
  for (const p of TERRACE.large) for (const t of T) assert.ok(Math.abs(p.s - t.s) > 0.6 || Math.abs(p.o - t.o) > t.len / 2 + 0.2);
});
test('the pieces: finite, with unit normals, over the floor', () => {
  for (const [name, g, most] of [['furniture', furniture(), 30000], ['open', parasols(true), 4000], ['furled', parasols(false), 6000], ['winter', winterThings(), 16000]]) {
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    assert.ok(p.every(Number.isFinite) && n.every(Number.isFinite), name); assert.ok(p.length / 9 < most, `${name}: ${p.length / 9} triangles`);
    for (let i = 0; i < p.length; i += 3) { assert.ok(p[i + 1] > TERRACE.y - 0.5 && p[i + 1] < TERRACE.y + 3.3, `${name}: ${p[i + 1] - TERRACE.y}`); assert.ok(Math.abs(Math.hypot(n[i], n[i + 1], n[i + 2]) - 1) < 1e-3, `${name}: a normal`); }
  }
});
test('the guests come for the sun, the parasols open in calm sunshine only', () => {
  const fine = { overcast: 0.05, fog: 0, rain: 0, snow: 0, wind: 0.2 }, NOON = 12.5 * 60;
  assert.ok(crowdShare(fine, NOON) > 0.6 && crowdShare(fine, 10 * 60) < crowdShare(fine, NOON)); assert.ok(shadeWanted(fine, NOON));
  for (const w of [{ rain: 0.6 }, { snow: 0.7 }, { wind: 0.9 }]) { assert.equal(crowdShare({ ...fine, ...w }, NOON), 0); assert.equal(shadeWanted({ ...fine, ...w }, NOON), false); }
  assert.equal(crowdShare(fine, 20 * 60), 0); assert.equal(shadeWanted(fine, 23 * 60), false);
  assert.ok(crowdShare({ ...fine, overcast: 0.9 }, NOON) < 0.15); assert.equal(places().length, 8 * 8 + 6 * 8 + 4 * 4);
});
