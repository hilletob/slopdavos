// The ground round the camera (js/terrain.js streamTerrain): a chunk built over several frames is the one built at once.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildTerrainMeshes, carveRoads, dirtyTerrainChunks, fullTerrainChunks, streamTerrain } from '../js/terrain.js';

const at = { x: -700, y: 0, z: 600 }; // (Davos Platz: house fronts, the Landwasser, an underpass)
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

test('chunks built a step a frame are the ones built at once, also while a street sinks the ground', async () => {
  const meshes = buildTerrainMeshes(new THREE.MeshBasicMaterial());
  const settle = async () => {
    let frames = 0;
    for (let quiet = 0; quiet < 3; frames++) {
      const before = meshes.map((m) => m.geometry);
      streamTerrain(at);
      if (meshes.some((m, i) => m.geometry !== before[i])) quiet = 0;
      else if (frames % 40 === 39) { await new Promise((resolve) => setTimeout(resolve, 310)); quiet++; } // (it looks every 0.3 s)
    }
    return frames;
  };
  await settle();
  assert.ok(fullTerrainChunks() > 5);
  const strip = [{ a: { x: -760, z: 560 }, b: { x: -640, z: 640 }, half: 6 }];
  streamTerrain(at);
  carveRoads(strip, 1);
  await settle();
  assert.equal(dirtyTerrainChunks(), 0);
  const calm = new Map(meshes.map((m) => [m.name, m.geometry]));
  // (away, so that every chunk is coarse again, and back at once)
  streamTerrain({ x: 9000, y: 0, z: -9000 }, { all: true });
  streamTerrain(at, { all: true });
  let rebuilt = 0;
  for (const m of meshes) {
    const was = calm.get(m.name), is = m.geometry;
    if (was === is) continue;
    rebuilt++;
    assert.ok(same(was.attributes.position.array, is.attributes.position.array) && same(was.attributes.normal.array, is.attributes.normal.array) && same(was.index.array, is.index.array), m.name);
  }
  assert.ok(rebuilt > 5, `${rebuilt} chunks built both ways`);
  carveRoads(strip, -1);
});
