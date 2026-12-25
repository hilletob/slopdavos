import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three/webgpu';
import { buildTerrainMeshes, placeTerrainBlocks, streamTerrain } from '../js/terrain.js';

// The far terrain chunks are built only when they are to be seen (js/terrain.js LATE_CHUNKS): wherever the camera jumps to,
// nothing that shows may still be without its triangles
const meshes = buildTerrainMeshes(new THREE.Material());
const chunks = meshes.filter((m) => !m.userData.block);
const built = (m) => m.geometry.drawRange.count > 0;

test('most chunks wait behind their blocks, with their bounds known', () => {
  placeTerrainBlocks({ x: -300, y: 0, z: 200 });
  assert.ok(chunks.filter(built).length < chunks.length / 2);
  for (const m of chunks) {
    const { boundingBox: b, boundingSphere: s } = m.geometry;
    assert.ok(b.max.x > b.min.x && b.max.z > b.min.z && Number.isFinite(b.min.y) && s.radius > 0, m.name);
  }
});

test('wherever the camera jumps to, everything that shows has its triangles', () => {
  for (const at of [{ x: -300, z: 200 }, { x: -5200, z: 7000 }, { x: 7000, z: -3500 }, { x: 0, z: 0 }]) {
    placeTerrainBlocks({ ...at, y: 0 });
    assert.deepEqual(meshes.filter((m) => m.visible && !built(m)).map((m) => m.name), []);
    streamTerrain({ ...at, y: 0 }, { all: true });
    assert.deepEqual(meshes.filter((m) => m.visible && !built(m)).map((m) => m.name), []);
  }
});

test('a chunk built late lies within the bounds it had before', () => {
  const m = chunks.find((c) => !built(c)), before = m.geometry.boundingBox.clone(), s = m.geometry.boundingSphere.center;
  placeTerrainBlocks({ x: s.x, y: 0, z: s.z });
  assert.ok(built(m));
  assert.ok(before.expandByScalar(0.01).containsBox(m.geometry.boundingBox));
});
