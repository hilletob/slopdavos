// The flat-roofed houses after photographs (js/photo-blocks.js): shapes, walls, meshes, and no grey box left over them
import test from 'node:test';
import assert from 'node:assert/strict';
import { BLOCK_SITES, BUILT_ELSEWHERE, NOTHING_THERE, blockWalls, feetOf, onWall, pointInRing } from '../js/photo-blocks-data.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { groundHeight } from '../js/terrain.js';

const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document ||= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
const ALL = Object.entries(BLOCK_SITES).flatMap(([site, s]) => s.houses.map((h) => ({ site, h })));

test('the houses: OpenStreetMap\'s buildings, each once, the walls facing out, storeys over the ground', () => {
  const ids = [...ALL.flatMap(({ h }) => h.ids), ...NOTHING_THERE, ...BUILT_ELSEWHERE];
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.ok(DAVOS_DATA.buildings.some((b) => b.id === id), id);
  for (const { h } of ALL) {
    const b = DAVOS_DATA.buildings.find((q) => q.id === h.ids[0]);
    assert.ok(Math.hypot(h.parts[0].ring[0][0] - b.ring[0], h.parts[0].ring[0][1] - b.ring[1]) < 110, h.ids[0]);
    for (const p of h.parts) {
      for (const { F } of blockWalls(p)) if (F.len > 0.5) assert.ok(!pointInRing(p.ring, ...onWall(F, F.len / 2, 0.08)), `${h.ids[0]}: a wall facing in`);
      const feet = feetOf(p);
      assert.ok(feet.length >= (p.above || p.top - p.floor < 2.6 ? 0 : 1) && feet.length < 12, `${h.ids[0]}: ${feet.length} storeys`);
      if (p.above) continue;
      const gs = p.ring.map(([x, z]) => groundHeight(x, z));
      assert.ok(p.top + (p.gable || 0) > Math.max(...gs) + 1.2, `${h.ids[0]}: the roof ${p.top} at the ground ${Math.max(...gs).toFixed(1)}`);
      assert.ok(p.floor < Math.max(...gs) + 2.5, `${h.ids[0]}: the floor ${p.floor} floats over ${Math.max(...gs).toFixed(1)}`);
    }
  }
});

test('the houses in Node: finite vertices, unit normals, few meshes, the phone\'s simple materials, no grey boxes', async () => {
  const THREE = await import('three/webgpu');
  const { SIMPLE_SKINS } = await import('../js/landmark-buildings.js');
  for (const k of Object.keys(SIMPLE_SKINS)) { const f = SIMPLE_SKINS[k]; SIMPLE_SKINS[k] = (...a) => { const m = f(...a); m.userData.simpleSkin = k; return m; }; }
  const M = await import('../js/photo-blocks.js');
  const { NEWER_THAN_SWISSBUILDINGS } = await import('../js/buildings.js');
  const { SURVEYED_FOOTPRINTS } = await import('../js/landmarks.js');
  const { QUALITY } = await import('../js/quality.js');
  for (const { h } of ALL) for (const id of h.ids) { assert.ok(!NEWER_THAN_SWISSBUILDINGS.has(id), id); assert.ok(SURVEYED_FOOTPRINTS.has(id), id); }
  for (const id of [...NOTHING_THERE, ...BUILT_ELSEWHERE]) assert.ok(!NEWER_THAN_SWISSBUILDINGS.has(id), id);
  const builders = Object.entries(M).filter(([k]) => /^build[A-Z]/.test(k));
  assert.equal(builders.length, Object.keys(BLOCK_SITES).length);
  let all = 0;
  for (const [name, build] of builders) for (const simple of [false, true]) {
    const was = QUALITY.simpleMaterials;
    QUALITY.simpleMaterials = simple;
    const { group, colliders } = build(new THREE.Scene());
    QUALITY.simpleMaterials = was;
    assert.equal(group.userData.terrain, 'absolute', name);
    assert.equal(colliders.length, 0);
    assert.ok(group.children.length <= 8, `${name}: ${group.children.length} meshes`);
    let tris = 0;
    for (const m of group.children) {
      if (simple && !/decal/.test(m.name)) assert.ok(m.material.userData.simpleSkin, m.name);
      const g = m.geometry;
      tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
      for (const a of Object.values(g.attributes)) for (const v of a.array) if (!Number.isFinite(v)) assert.fail(`${m.name}: not finite`);
      const n = g.attributes.normal.array;
      for (let i = 0; i < n.length; i += 3) if (Math.abs(Math.hypot(n[i], n[i + 1], n[i + 2]) - 1) > 1e-3) assert.fail(`${m.name}: a normal`);
    }
    assert.ok(tris > 60 && tris < 16000, `${name}: ${tris} triangles`);
    if (!simple) { all += tris; console.log(name, group.children.map((m) => m.name.split(' ').pop()).join(' '), tris); }
  }
  assert.ok(all < 60000, `${all}`);
});
