import test from 'node:test';
import assert from 'node:assert/strict';
import { SOLARIA as S, VIEWS, heights, onWall, pointInRing, walls } from '../js/solariapark-data.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { UNSURVEYED_BUILDINGS } from '../js/unsurveyed-buildings-data.js';
import { groundHeight } from '../js/terrain.js';

test('the houses: OpenStreetMap\'s footprints of buildings swisstopo lacks, the walls facing out, two fronts each', () => {
  assert.equal(S.houses.length, 19);
  for (const h of S.houses) {
    const b = DAVOS_DATA.buildings.find((q) => q.id === h.id);
    const ring = [];
    for (let i = 0; i < b.ring.length; i += 2) ring.push([b.ring[i], b.ring[i + 1]]);
    assert.deepEqual(h.ring, ring, h.id);
    assert.ok(UNSURVEYED_BUILDINGS.has(h.id), h.id);
    const W = walls(h);
    for (const { F } of W) assert.ok(!pointInRing(h.ring, ...onWall(F, F.len / 2, 0.3)), `${h.id}: a wall facing in`);
    assert.ok(W.filter((w) => w.front).length >= 1, h.id);
    const H = heights(h, groundHeight);
    assert.ok(H.top - H.floor > 6 && H.top - H.floor < 7 && H.base < H.floor - 0.5, h.id);
  }
  // (the pairs share a wall: none of it drawn)
  assert.ok(S.houses.reduce((n, h) => n + walls(h).filter((w) => w.shared).length, 0) >= 8);
});

test('the camera spots are finite, over the ground and look at the park', () => {
  for (const [k, v] of Object.entries(VIEWS)) {
    assert.ok(v.length === 6 && v.every(Number.isFinite), k);
    assert.ok(v[1] > groundHeight(v[0], v[2]) + 1, k);
    assert.ok(Math.hypot(v[3] - 1060, v[5] + 695) < 30, k);
  }
});

test('the houses in Node: every vertex finite, every normal a unit, five meshes, the phone\'s materials SIMPLE_SKINS\'', async () => {
  const THREE = await import('three/webgpu');
  const { SIMPLE_SKINS } = await import('../js/landmark-buildings.js');
  for (const k of Object.keys(SIMPLE_SKINS)) { const f = SIMPLE_SKINS[k]; SIMPLE_SKINS[k] = (...a) => { const m = f(...a); m.userData.simpleSkin = k; return m; }; }
  const { buildSolariapark } = await import('../js/solariapark.js');
  const { NEWER_THAN_SWISSBUILDINGS } = await import('../js/buildings.js');
  const { QUALITY } = await import('../js/quality.js');
  for (const h of S.houses) assert.ok(!NEWER_THAN_SWISSBUILDINGS.has(h.id));
  for (const simple of [false, true]) {
    const was = QUALITY.simpleMaterials;
    QUALITY.simpleMaterials = simple;
    const { group, colliders } = buildSolariapark(new THREE.Scene());
    QUALITY.simpleMaterials = was;
    assert.equal(group.userData.terrain, 'absolute');
    assert.deepEqual(group.children.map((m) => m.name.replace('Solariapark ', '')).sort(), ['boards', 'glass', 'render', 'roof', 'trim']);
    let tris = 0;
    for (const m of group.children) {
      if (simple) assert.ok(m.material.userData.simpleSkin, m.name);
      const g = m.geometry, p = g.attributes.position, nr = g.attributes.normal.array;
      tris += p.count / 3;
      for (const name of Object.keys(g.attributes)) for (const v of g.attributes[name].array) assert.ok(Number.isFinite(v), `${m.name}: ${name}`);
      for (let i = 0; i < nr.length; i += 3) assert.ok(Math.abs(Math.hypot(nr[i], nr[i + 1], nr[i + 2]) - 1) < 1e-3, m.name);
    }
    assert.ok(tris > 1000 && tris < 18000, `${tris}`);
    assert.equal(colliders.length, 0);
  }
});
