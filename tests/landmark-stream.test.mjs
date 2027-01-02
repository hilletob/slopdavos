import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import * as THREE from 'three/webgpu';
import { createLandmarkStream, parseLandmarkData } from '../js/landmark-stream.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { terrainDetail } from '../js/terrain.js';

const bytes = readFileSync(new URL('../data/landmark-lod.bin', import.meta.url));
const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
const { models, data } = await parseLandmarkData(buffer);

test('the baked file covers every registered building and has two valid compact render levels', async () => {
  const main = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  const keys = [...main.matchAll(/model\('(\w+)', build\w+\)/g)].map((m) => m[1]);
  assert.deepEqual(Object.keys(models), keys);
  let mid = 0, far = 0;
  for (const model of Object.values(models)) {
    assert.ok([...model.min, ...model.max].every(Number.isFinite));
    assert.ok(Array.isArray(model.colliders));
    mid += model.mid[1];
    far += model.far[1];
    assert.match(model.fingerprint, /^[0-9a-f]{16}$/);
    for (const [offset, faces, points, vertexBytes, indexBytes, runs] of [model.mid, model.far]) {
      assert.ok(faces > 0 && points >= 3 && runs > 0);
      const indices = new Uint32Array(faces * 3);
      MeshoptDecoder.decodeIndexBuffer(new Uint8Array(indices.buffer), faces * 3, 4, data.subarray(offset + vertexBytes, offset + vertexBytes + indexBytes));
      if (indices.some((i) => i >= points)) assert.fail('invalid vertex index');
      const palette = Buffer.from(data.buffer, data.byteOffset + offset + vertexBytes + indexBytes, runs * 7);
      let total = 0;
      for (let r = 0; r < runs; r++) total += palette.readUInt32LE(r * 7 + 3);
      assert.equal(total, faces);
    }
  }
  // (350000 until Filisur's station came with the larger map)
  assert.ok(far < mid / 2 && mid < 355000, `${far} / ${mid}`);
  await assert.rejects(parseLandmarkData(buffer.slice(0, -1)), /Incomplete/);
});

test('colliders stay exact while the renderer swaps one level at a time and disposes nearby detail', async (t) => {
  const scene = new THREE.Scene();
  const stream = createLandmarkStream(scene, { data, models }, () => {});
  const { buildSeehof } = await import('../js/seehof.js');
  const ctx = new Proxy({ measureText: () => ({ width: 10 }) }, { get: (o, key) => o[key] ?? (() => {}) });
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  t.after(() => { delete globalThis.document; });
  let built = 0, released = 0;
  const { colliders } = stream.add('seehof', (parent) => {
    built++;
    const model = buildSeehof(parent);
    assert.deepEqual(colliders, JSON.parse(JSON.stringify(model.colliders)));
    model.group.traverse((o) => o.geometry?.addEventListener('dispose', () => released++));
  });
  assert.ok(colliders.length > 0);
  assert.equal(built, 0);
  const p = new THREE.Vector3(...models.seehof.max);
  const at = (d) => stream.update(p.clone().add(new THREE.Vector3(d, 0, 0)));
  assert.equal(at(400), true);
  assert.equal(stream.info().mid, 1);
  assert.equal(built, 0);
  at(50);
  assert.equal(built, 1);
  assert.equal(stream.info().near, 1);
  assert.equal(at(155), false, 'no churn around the entry threshold');
  at(210);
  assert.ok(released > 0);
  assert.equal(stream.info().mid, 1);
  at(1000);
  assert.equal(stream.info().far, 1);
  at(20);
  assert.equal(built, 2);
  assert.equal(scene.children[0].children.length, 1);
});

test('a crowded street has at most eight detailed groups and a broken builder keeps its previous view', (t) => {
  const scene = new THREE.Scene();
  const stream = createLandmarkStream(scene, { data, models: Object.fromEntries(Array.from({ length: 12 }, (_, i) => [i, models.spital])) }, () => {});
  const warn = t.mock.method(console, 'warn', () => {});
  for (let i = 0; i < 12; i++) stream.add(i, () => { if (i === 0) throw new Error('unavailable'); });
  const camera = new THREE.Vector3(...models.spital.min);
  for (let i = 0; i < 12; i++) {
    assert.ok(stream.update(camera));
    assert.ok(stream.info().near <= 8);
  }
  assert.equal(warn.mock.callCount(), 1);
  assert.equal(stream.info().far, 1);
  const far = scene.getObjectByName('0 far').children[0].geometry;
  assert.ok(far.attributes.position.count);
  far.computeBoundingBox();
  const box = new THREE.Box3(new THREE.Vector3(...models.spital.min), new THREE.Vector3(...models.spital.max)).expandByScalar(0.01);
  assert.ok(box.containsBox(far.boundingBox), 'decoded points stay inside the baked box');
  assert.equal(stream.info().queued, 0);
});

test('looking along the street brings a model forward without losing detail beside the camera', () => {
  const scene = new THREE.Scene();
  const at = (x) => ({ ...models.spital, min: [x, 0, 0], max: [x + 5, 5, 5] });
  const stream = createLandmarkStream(scene, { data, models: { beside: at(-15), ahead: at(165), behind: at(-170) } }, () => {});
  const built = [];
  for (const key of ['ahead', 'beside', 'behind']) stream.add(key, () => built.push(key));
  const camera = new THREE.Vector3();
  const look = new THREE.Vector3(45, 0, 0);
  for (let i = 0; i < 3; i++) stream.update(camera, look);
  assert.deepEqual(built, ['beside', 'ahead']);
  assert.ok(scene.getObjectByName('behind mid'));
  stream.update(camera, look.negate());
  assert.deepEqual(built, ['beside', 'ahead', 'behind']);
});

test('the single-level terrain ring keeps its current mesh across small boundary movements', () => {
  assert.equal(terrainDetail(100, 'far', true), 'full');
  assert.equal(terrainDetail(2800, 'full', true), 'mid');
  assert.equal(terrainDetail(3400, 'mid', true), 'mid');
  assert.equal(terrainDetail(4000, 'mid', true), 'far');
  assert.equal(terrainDetail(3400, 'far', true), 'far');
  assert.equal(terrainDetail(2800, 'far', false), 'far');
});

test('a model behind a mountain is left out of the walk, at every level, and comes back', () => {
  const scene = new THREE.Scene(), watched = new Map();
  const relief = { watch: (o, box) => watched.set(o, box), forget: (o) => watched.delete(o) };
  const stream = createLandmarkStream(scene, { data, models: { spital: models.spital } }, () => {});
  stream.add('spital', () => {});
  stream.hideBehind(relief);
  const far = scene.getObjectByName('spital far');
  assert.ok(watched.get(far).min.x < models.spital.min[0], 'a little more than its box');
  stream.update(new THREE.Vector3(...models.spital.min));
  assert.deepEqual([...watched.keys()].map((o) => o.name), ['spital near'], 'the one shown, and no other');
});
