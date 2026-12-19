import test from 'node:test';
import assert from 'node:assert/strict';
import { STALL as D, VIEWS, bales, hallWalls, pointInRing, roofAt, roofCorners } from '../js/duchli-stall-data.js';
import { HOUSES } from '../js/in-den-bueelen-data.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { groundHeight } from '../js/terrain.js';

test('the stable: OpenStreetMap\'s building, no longer one of the quarter\'s houses; the hall within its footprint', () => {
  const b = DAVOS_DATA.buildings.find((q) => q.id === D.osm);
  assert.ok(b, D.osm);
  assert.ok(!HOUSES.some((h) => h.id === D.osm));
  const ring = [];
  for (let i = 0; i < b.ring.length; i += 2) ring.push([b.ring[i], b.ring[i + 1]]);
  const [cx, cz] = D.hall.reduce((m, p) => [m[0] + p[0] / 4, m[1] + p[1] / 4], [0, 0]);
  assert.ok(pointInRing(ring, cx, cz) || D.wing.some(([x, z]) => pointInRing(ring, x, z)));
});

test('the hall: four walls, one open to the east; the roof the survey\'s plane, rising to the east, out over the walls', () => {
  const W = hallWalls();
  assert.deepEqual(W.map((w) => w.name).sort(), ['east', 'north', 'south', 'west']);
  for (const w of W) assert.ok(!pointInRing(D.hall, w.a[0] + w.u[0] * w.len / 2 + w.n[0] * 0.3, w.a[1] + w.u[1] * w.len / 2 + w.n[1] * 0.3), w.name);
  assert.ok(Math.abs(roofAt(...D.hall[0]) - D.low) < 1e-6 && Math.abs(roofAt(...D.hall[3]) - D.high) < 1e-6);
  const K = roofCorners();
  for (const [x, , z] of K) assert.ok(!pointInRing(D.hall, x, z));
  for (const [x, y, z] of K) assert.ok(y - groundHeight(x, z) > 7 && y - groundHeight(x, z) < 12.5, `${y} over ${groundHeight(x, z)}`);
  for (const [x, z] of D.hall) assert.ok(D.base < groundHeight(x, z) - 0.3 && D.wingTop - groundHeight(x, z) > 5);
});

test('the bales: by the eastern side, outside the hall and its roof\'s eaves, on the meadow', () => {
  const { list } = bales();
  assert.ok(list.length >= 10);
  for (const { c } of list) {
    assert.ok(!pointInRing(D.hall, ...c) && !pointInRing(D.wing, ...c));
    assert.ok(Math.abs(groundHeight(...c) - groundHeight(...D.hall[2])) < 3);
  }
});

test('the camera spots are finite, over the ground and look at the stable', () => {
  for (const [k, v] of Object.entries(VIEWS)) {
    assert.ok(v.length === 6 && v.every(Number.isFinite), k);
    assert.ok(v[1] > groundHeight(v[0], v[2]) + 1, k);
    assert.ok(Math.hypot(v[3] - 1477.7, v[5] + 361.3) < 25, k);
  }
});

test('the stable in Node: every vertex finite, every normal a unit, its meshes, the phone\'s materials SIMPLE_SKINS\'', async () => {
  const THREE = await import('three/webgpu');
  const { SIMPLE_SKINS } = await import('../js/landmark-buildings.js');
  for (const k of Object.keys(SIMPLE_SKINS)) { const f = SIMPLE_SKINS[k]; SIMPLE_SKINS[k] = (...a) => { const m = f(...a); m.userData.simpleSkin = k; return m; }; }
  const { buildDuchliStall } = await import('../js/duchli-stall.js');
  const { QUALITY } = await import('../js/quality.js');
  for (const simple of [false, true]) {
    const was = QUALITY.simpleMaterials;
    QUALITY.simpleMaterials = simple;
    const { group, colliders } = buildDuchliStall(new THREE.Scene());
    QUALITY.simpleMaterials = was;
    assert.equal(group.userData.terrain, 'absolute');
    assert.deepEqual(group.children.map((m) => m.name.replace('DuchliStall ', '')).sort(), ['bales', 'boards', 'dark', 'roof', 'trim']);
    let tris = 0;
    for (const m of group.children) {
      if (simple) assert.ok(m.material.userData.simpleSkin, m.name);
      const g = m.geometry, p = g.attributes.position, nr = g.attributes.normal.array;
      tris += p.count / 3;
      for (const name of Object.keys(g.attributes)) for (const v of g.attributes[name].array) assert.ok(Number.isFinite(v), `${m.name}: ${name}`);
      for (let i = 0; i < nr.length; i += 3) assert.ok(Math.abs(Math.hypot(nr[i], nr[i + 1], nr[i + 2]) - 1) < 1e-3, m.name);
      for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] > D.base - 0.1 && p.array[i] < D.high + 1, `${m.name}: ${p.array[i]}`);
    }
    assert.ok(tris > 500 && tris < 9000, `${tris}`);
    assert.equal(colliders.length, 0);
  }
});
