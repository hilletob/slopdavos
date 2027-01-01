import test from 'node:test';
import assert from 'node:assert/strict';
import { ARCHES, ABUTMENTS, LINE, PIERS, VIADUCT_WAYS, deckAt, place, springOf, walkwayAt, intrados } from '../js/wiesener-viadukt-data.js';
import { WIESENER } from '../js/wiesener-viadukt-data.js';
import { viaductGeometry } from '../js/viaduct.js';
import { deckHeight, groundHeight } from '../js/terrain.js';

test('the Wiesener Viadukt follows the railway way and its surveyed deck', () => {
  assert.ok(LINE, 'the OpenStreetMap way of the viaduct is in the map');
  assert.ok(LINE.len > 205 && LINE.len < 225, `about 210 m long (${LINE.len.toFixed(1)})`);
  assert.ok(VIADUCT_WAYS.has('w31961398') && VIADUCT_WAYS.size === 2, 'the track and the walkway are built by hand');
  // the rails, the overhead line and the trains run on deckHeight: the masonry's top is the same
  for (let s = 0; s <= LINE.len; s += 2) {
    const [x, , z] = place(s, 0, 0);
    assert.ok(Math.abs(deckHeight(x, z) - deckAt(s)) < 0.01, `deck at s = ${s}`);
  }
  // 88.9 m over the Landwasser: the deepest ground under the line
  let low = Infinity;
  for (let s = 0; s <= LINE.len; s += 1) { const [x, , z] = place(s, 0, 0); low = Math.min(low, groundHeight(x, z)); }
  const height = deckAt(80) - low;
  assert.ok(height > 80 && height < 95, `the rails about 89 m over the gorge (${height.toFixed(1)})`);
  // the walkway beside the track, a little under the rails
  for (let s = 0; s <= LINE.len; s += 10) {
    const d = walkwayAt(s) - deckAt(s);
    assert.ok(d <= 0 && d >= -1, `walkway at s = ${s}: ${d.toFixed(2)}`);
  }
});

test('the viaduct has its main arch of 55 m and six side arches of 20 m, two west and four east', () => {
  const main = ARCHES.find((a) => a.name === 'main');
  assert.equal(main.to - main.from, 55);
  const side = ARCHES.filter((a) => a !== main);
  assert.equal(side.length, 6);
  for (const a of side) assert.equal(a.to - a.from, 20);
  assert.equal(ARCHES.indexOf(main), 2);
  assert.equal(PIERS.length, ARCHES.length - 1);
  for (let i = 1; i < ARCHES.length; i++) assert.ok(ARCHES[i].from > ARCHES[i - 1].to, 'piers between the arches');
  assert.ok(ABUTMENTS[0].to <= ARCHES[0].from && ABUTMENTS[1].from >= ARCHES.at(-1).to);
  // the main arch spans the gorge's deepest point; each arch's crown stays under the deck slab
  let deepest = 0, low = Infinity;
  for (let s = 0; s <= LINE.len; s += 1) { const [x, , z] = place(s, 0, 0); const g = groundHeight(x, z); if (g < low) { low = g; deepest = s; } }
  assert.ok(deepest > main.from && deepest < main.to, `the gorge's floor (s = ${deepest}) under the main arch`);
  for (const a of ARCHES) {
    const mid = (a.from + a.to) / 2;
    assert.ok(intrados(a, mid) < deckAt(mid) - 1.5, `${a.name}: crown under the deck`);
    assert.ok(springOf(a) < intrados(a, mid));
  }
});

test('the viaduct is one light geometry whose piers reach into the ground', () => {
  const built = viaductGeometry(WIESENER, groundHeight);
  assert.ok(built);
  const { geometry, colliders, stats } = built;
  assert.ok(stats.triangles > 2000 && stats.triangles < 25000, `${stats.triangles} triangles`);
  for (const name of ['position', 'normal', 'uv', 'aKind']) assert.ok(geometry.attributes[name], name);
  const pos = geometry.attributes.position.array;
  for (let i = 0; i < pos.length; i++) assert.ok(Number.isFinite(pos[i]));
  for (const [i, p] of stats.piers.entries()) {
    const pier = PIERS[i], [x, , z] = place((pier.from + pier.to) / 2, 0, 0);
    assert.ok(p.foot < groundHeight(x, z) - 1, `pier ${i} founded below the ground`);
  }
  // the railings are solid on both sides along the whole bridge
  assert.ok(colliders.length >= 60);
  for (const c of colliders) assert.ok(c.obb && c.maxY > c.minY && Number.isFinite(c.baseY));
  // the deck's top faces up, at the rails' height over the middle of the bridge
  const nor = geometry.attributes.normal.array;
  const [mx, , mz] = place(80, 0.6, 0);
  let found = false;
  for (let t = 0; t < pos.length; t += 9) {
    if (nor[t + 1] < 0.99) continue;
    const cx = (pos[t] + pos[t + 3] + pos[t + 6]) / 3, cz = (pos[t + 2] + pos[t + 5] + pos[t + 8]) / 3, cy = (pos[t + 1] + pos[t + 4] + pos[t + 7]) / 3;
    if (Math.hypot(cx - mx, cz - mz) < 1.2 && Math.abs(cy - deckAt(80)) < 0.05) found = true;
  }
  assert.ok(found, 'a deck face at the rails\' height facing up');
});
