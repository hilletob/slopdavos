import test from 'node:test';
import assert from 'node:assert/strict';
import { BERUFSFACHSCHULE as S, feetOf, onWall, outline, outwardRing, pointInRing, wallFrame } from '../js/berufsfachschule-data.js';
import { groundHeight } from '../js/terrain.js';

test('the volumes: walls outwards, three storeys to the Bahnhofstrasse, the street front as measured', () => {
  for (const p of S.parts) {
    const ring = outwardRing(p.ring);
    ring.forEach((a, i) => { const F = wallFrame(a, ring[(i + 1) % ring.length]); if (F.len > 1.5) assert.ok(!pointInRing(p.ring, ...onWall(F, F.len / 2, 0.1)), `${p.id}: wall ${i}`); });
    const cx = p.ring.reduce((s, q) => s + q[0], 0) / p.ring.length, cz = p.ring.reduce((s, q) => s + q[1], 0) / p.ring.length;
    assert.ok(p.top > groundHeight(cx, cz), p.id);
  }
  const F = wallFrame(S.street.a, S.street.b), g = groundHeight(...onWall(F, 5, 2)), feet = feetOf(S.parts[0]);
  assert.ok(F.n[0] < -0.8, 'to the street');
  assert.ok(Math.abs(feet[2] - g) < 0.8, `the third storey from the top on the street: ${feet[2]} vs ${g}`);
  const { slabs, tower } = S.street;
  assert.ok(slabs[1] < tower.from && tower.to < F.len - 3);
  assert.ok(outline.length > 10);
});

test('the building in Node: finite, three meshes, within the phone\'s budget', async () => {
  const THREE = await import('three/webgpu');
  const { buildBerufsfachschule } = await import('../js/berufsfachschule.js');
  const { group } = buildBerufsfachschule(new THREE.Scene());
  assert.deepEqual(group.children.map((m) => m.name).sort(), ['Berufsfachschule glass', 'Berufsfachschule roof', 'Berufsfachschule trim']);
  let tris = 0;
  for (const m of group.children) {
    const p = m.geometry.attributes.position; tris += p.count / 3;
    for (let i = 0; i < p.array.length; i++) assert.ok(Number.isFinite(p.array[i]));
    if (m.name.endsWith('glass')) for (let i = 0; i < p.count; i++) assert.ok(p.getY(i) > groundHeight(p.getX(i), p.getZ(i)) + 0.05, 'glass over the ground');
  }
  assert.ok(tris < 6000, `${tris} triangles`);
});
