import test from 'node:test';
import assert from 'node:assert/strict';
import { HOUSES, onWall, outlineRings, outwardRing, pointInRing, ringArea2, solid, wallFrame } from '../js/parsenn-data.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { groundHeight } from '../js/terrain.js';

const IDS = ['w25673485', 'w327001738', 'w327001740', 'w327001756', 'w327001757', 'w327003775', 'w1528379293'];

test('the Parsenn\'s houses: each on its footprint, its surveyed volume left out, roofs over the ground', () => {
  assert.deepEqual(HOUSES.map((h) => h.id).sort(), [...IDS].sort());
  for (const h of HOUSES) {
    const b = DAVOS_DATA.buildings.find((q) => q.id === h.id), ring = []; assert.ok(b, h.id);
    for (let i = 0; i < b.ring.length; i += 2) ring.push([b.ring[i], b.ring[i + 1]]);
    assert.ok(h.exclude.length > 0, `${h.id}: its volume stays in the tiles`);
    for (const e of h.exclude) assert.ok(ring.some(([x, z]) => Math.hypot(x - e.x, z - e.z) < 30), `${h.id}: ${e.x} ${e.z} is no part of it`);
    for (const r of outlineRings(h)) {
      assert.ok(Math.abs(ringArea2(r)) / 2 > 8, `${h.id}: an outline of some size`);
      for (const [x, z] of r) assert.ok(groundHeight(x, z) > h.base - 0.3, `${h.id}: its walls reach down to the ground at ${x} ${z}: ${groundHeight(x, z).toFixed(1)} over ${h.base}`);
    }
    for (const p of h.parts.filter(solid)) { const R = outwardRing(p.ring); R.forEach((a, i) => { const F = wallFrame(a, R[(i + 1) % R.length]); if (F.len > 1.5) assert.ok(!pointInRing(p.ring, ...onWall(F, F.len / 2, 0.1)), `${h.id}: a wall facing in`); }); }
    for (const R of h.roofs || []) assert.ok(R.tris.length >= 1, `${h.id}: an empty roof`);
  }
});

test('the build in Node: finite, a few meshes, colliders at world heights; the phone\'s too', async () => {
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : () => ({ addColorStop() {} })), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  const THREE = await import('three/webgpu'), { QUALITY } = await import('../js/quality.js'), { buildParsenn } = await import('../js/parsenn.js'), was = QUALITY.simpleMaterials;
  for (const simple of [false, true]) {
    QUALITY.simpleMaterials = simple;
    try {
      const { group, colliders } = buildParsenn(new THREE.Scene()); let meshes = 0, tris = 0;
      group.traverse((m) => { if (!m.isMesh) return; meshes++; const p = m.geometry.attributes.position; tris += (m.geometry.index?.count ?? p.count) / 3; for (const v of p.array) assert.ok(Number.isFinite(v), m.name); });
      assert.ok(meshes > 3 && meshes < 16 && tris > 1000 && tris < 60000, `${meshes} meshes, ${tris} triangles`);
      for (const c of colliders) assert.ok(c.maxY > c.minY && Number.isFinite(c.minX + c.maxX + c.minZ + c.maxZ));
    } finally { QUALITY.simpleMaterials = was; }
  }
});
