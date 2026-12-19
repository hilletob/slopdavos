import test from 'node:test';
import assert from 'node:assert/strict';
import { SUNNABELLE as D, VIEWS, inLoggia, onWall, pointInRing, top, walls, windows } from '../js/sunnabelle-data.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { UNSURVEYED_BUILDINGS } from '../js/unsurveyed-buildings-data.js';
import { groundHeight } from '../js/terrain.js';

test('the outline: OpenStreetMap\'s footprint of a building swisstopo lacks, the walls facing out, its heights over the ground', () => {
  const b = DAVOS_DATA.buildings.find((q) => q.id === D.osm);
  const ring = [];
  for (let i = 0; i < b.ring.length; i += 2) ring.push([b.ring[i], b.ring[i + 1]]);
  assert.deepEqual(D.ring, ring);
  assert.ok(UNSURVEYED_BUILDINGS.has(D.osm));
  for (const F of walls()) assert.ok(!pointInRing(D.ring, ...onWall(F, F.len / 2, 0.3)), 'a wall facing in');
  for (const [x, z] of D.ring) {
    const g = groundHeight(x, z);
    assert.ok(D.base < g - 0.2 && D.floor > g - 1.9 && D.floor < g + 0.5, `the floor ${D.floor} by the ground ${g.toFixed(2)}`);
    assert.ok(top - g > 7 && top - g < 12);
  }
});

test('the windows: within their walls, none on another, none in the loggias; the loggias at the east corners', () => {
  const W = windows();
  assert.ok(W.length > 40 && W.length < 120, `${W.length}`);
  for (const w of W) assert.ok(w.s - w.w / 2 > 0.4 && w.s + w.w / 2 < w.F.len - 0.4 && !inLoggia(w.F, w.s - w.w / 2, w.s + w.w / 2));
  const per = new Map();
  for (const w of W) { const k = w.F.a.join() + w.storey; (per.get(k) || per.set(k, []).get(k)).push(w.s); }
  for (const list of per.values()) { list.sort((a, b) => a - b); for (let i = 1; i < list.length; i++) assert.ok(list[i] - list[i - 1] >= D.w + 0.5); }
  for (const k of D.loggia.corners) assert.ok(D.ring[k][0] > 670, 'an east corner');
});

test('the camera spots are finite, over the ground and look at the house', () => {
  for (const [k, v] of Object.entries(VIEWS)) {
    assert.ok(v.length === 6 && v.every(Number.isFinite), k);
    assert.ok(v[1] > groundHeight(v[0], v[2]) + 1, k);
    assert.ok(Math.hypot(v[3] - 662, v[5] + 1015) < 25, k);
  }
});

test('the house in Node: every vertex finite, every normal a unit, its meshes, the phone\'s materials SIMPLE_SKINS\'', async () => {
  const THREE = await import('three/webgpu');
  const { SIMPLE_SKINS } = await import('../js/landmark-buildings.js');
  for (const k of Object.keys(SIMPLE_SKINS)) { const f = SIMPLE_SKINS[k]; SIMPLE_SKINS[k] = (...a) => { const m = f(...a); m.userData.simpleSkin = k; return m; }; }
  const { buildSunnabelle } = await import('../js/sunnabelle.js');
  const { NEWER_THAN_SWISSBUILDINGS } = await import('../js/buildings.js');
  const { QUALITY } = await import('../js/quality.js');
  // (js/buildings.js no longer draws it from its footprint)
  assert.ok(!NEWER_THAN_SWISSBUILDINGS.has(D.osm));
  for (const simple of [false, true]) {
    const was = QUALITY.simpleMaterials;
    QUALITY.simpleMaterials = simple;
    const { group, colliders } = buildSunnabelle(new THREE.Scene());
    QUALITY.simpleMaterials = was;
    assert.equal(group.userData.terrain, 'absolute');
    assert.deepEqual(group.children.map((m) => m.name.replace('Sunnabelle ', '')).sort(), ['glass', 'render', 'roof', 'trim']);
    let tris = 0;
    for (const m of group.children) {
      if (simple) assert.ok(m.material.userData.simpleSkin, m.name);
      const g = m.geometry, p = g.attributes.position, nr = g.attributes.normal.array;
      tris += p.count / 3;
      for (const name of Object.keys(g.attributes)) for (const v of g.attributes[name].array) assert.ok(Number.isFinite(v), `${m.name}: ${name}`);
      for (let i = 0; i < nr.length; i += 3) assert.ok(Math.abs(Math.hypot(nr[i], nr[i + 1], nr[i + 2]) - 1) < 1e-3, m.name);
      for (let i = 1; i < p.array.length; i += 3) assert.ok(p.array[i] > D.base - 0.1 && p.array[i] < top + 2, `${m.name}: ${p.array[i]}`);
    }
    assert.ok(tris > 200 && tris < 8000, `${tris}`);
    assert.equal(colliders.length, 0);
  }
});
