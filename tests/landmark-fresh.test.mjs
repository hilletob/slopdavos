// data/landmark-lod.bin is what the phone shows from afar. Rebuild every
// registered model and compare it with the fingerprint stored at bake time.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { buildLandmarks, fingerprint, triangles } from '../tools/landmark-bake.mjs';

test('the baked distant views match the current building modules', async (t) => {
  t.after(() => { delete globalThis.document; });
  const bytes = readFileSync(new URL('../data/landmark-lod.bin', import.meta.url));
  const { models } = JSON.parse(bytes.subarray(4, 4 + bytes.readUInt32LE(0)));
  const stale = [];
  const keys = new Set();
  for await (const model of buildLandmarks()) {
    keys.add(model.key);
    if (models[model.key]?.fingerprint !== fingerprint(model, triangles(model.meshes))) stale.push(model.key);
  }
  stale.push(...Object.keys(models).filter((key) => !keys.has(key)));
  assert.deepEqual(stale, [], 'run npm run bake:landmarks: ' + stale.join(', ') + ' changed');
});
