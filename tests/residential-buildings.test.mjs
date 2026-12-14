import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three/webgpu';
import { buildAnemonenweg, HOUSES } from '../js/anemonenweg.js';
import { atlasCanvas, canvasTexture } from '../js/building-kit.js';
import { createResidentialBuildings } from '../js/residential-buildings.js';
import { QUALITY } from '../js/quality.js';
import { createBuildingQueue, streamSwissBuildings } from '../js/swissbuildings3d.js';

test('the phone draws signs at their final size without allocating a second canvas', (t) => {
  const original = QUALITY.atlasScale, doc = globalThis.document;
  t.after(() => {
    QUALITY.atlasScale = original;
    if (doc === undefined) delete globalThis.document;
    else globalThis.document = doc;
  });
  const scales = [];
  let canvases = 0;
  globalThis.document = { createElement() {
    canvases++;
    return { getContext: () => ({ scale: (...args) => scales.push(args) }) };
  } };
  QUALITY.atlasScale = 0.25;
  const { canvas } = atlasCanvas([1024, 512], {});
  const texture = canvasTexture(canvas);
  assert.equal(texture.image, canvas);
  assert.equal(canvases, 1);
  assert.deepEqual([canvas.width, canvas.height], [512, 256]);
  assert.deepEqual(scales, [[0.5, 0.5]]);
  QUALITY.atlasScale = 1;
  assert.equal(atlasCanvas(1024, {}).canvas.width, 1024);
  assert.equal(scales.length, 1);
});

const triangles = (root) => {
  let total = 0;
  root.traverse((o) => {
    if (o.isMesh) total += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
  });
  return total;
};

const waitFor = async (predicate) => {
  for (let attempt = 0; attempt < 100 && !predicate(); attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  assert.ok(predicate(), 'streamed cell settled');
};

test('residential shells retain the district colliders and give way to details only while a cell is live', async (t) => {
  const original = QUALITY.simpleMaterials;
  QUALITY.simpleMaterials = true;
  t.after(() => { QUALITY.simpleMaterials = original; });
  const scene = new THREE.Scene();
  const residential = createResidentialBuildings(scene, () => {});
  const { colliders } = buildAnemonenweg(scene, { streamer: residential });
  residential.finishShells();
  const shells = scene.getObjectByName('ResidentialShells');
  const skyline = shells.children.length;
  const details = scene.getObjectByName('ResidentialDetails');
  const full = buildAnemonenweg(new THREE.Scene());
  assert.deepEqual(colliders, full.colliders);
  assert.ok(residential.covered.has(HOUSES[0].id));
  assert.ok(triangles(shells) > 0 && triangles(shells) < triangles(full.group) / 2);
  assert.equal(triangles(details), 0);
  shells.traverse((o) => { if (o.isMesh) assert.equal(o.geometry.attributes.uv, undefined); });

  const [x, z] = HOUSES[0].outline[0];
  residential.update(x, z);
  assert.equal(residential.pending, true);
  await waitFor(() => residential.info().built > 0 && !residential.info().busy);
  assert.ok(shells.children.some((shell) => shell.name === 'Residential shell' && !shell.visible));
  assert.ok(shells.children.length > skyline);
  assert.ok(triangles(details) > 0);
  let disposed = 0;
  details.traverse((o) => o.geometry?.addEventListener('dispose', () => { disposed++; }));
  await waitFor(() => {
    residential.update(x + 5000, z + 5000);
    return residential.info().dropped > 0;
  });
  assert.ok(disposed > 0);
  assert.equal(residential.pending, false);
  assert.equal(triangles(details), 0);
  assert.equal(shells.children.length, skyline);
  assert.ok(shells.children.every((shell) => shell.visible));
});

test('a failed detailed building leaves its shell visible', async (t) => {
  const scene = new THREE.Scene();
  const residential = createResidentialBuildings(scene, () => {});
  const warn = t.mock.method(console, 'warn', () => {});
  residential.add([HOUSES[0]], {
    outwardRing: (ring) => ring,
    partTop: (house) => house.floor + 2,
    build() { throw new Error('test build failure'); }
  });
  residential.finishShells();
  residential.update(...HOUSES[0].outline[0]);
  await waitFor(() => !residential.info().busy);
  assert.equal(warn.mock.callCount(), 1);
  assert.equal(triangles(scene.getObjectByName('ResidentialDetails')), 0);
  const fallback = scene.getObjectByName('Residential shell');
  assert.ok(fallback.visible && triangles(fallback) > 0);
});

test('the phone finishes a nearby cell first and redirects unfinished work after a teleport', () => {
  const tiles = [10, -20, -30, 400, 550, 2100, 2200].map((x, seed) => ({ x, z: 0, seed }));
  const next = createBuildingQueue(tiles, (t) => Math.floor(t.x / 1000));
  const take = (x) => next({ x, z: 0 }).seed;
  assert.deepEqual([take(0), take(-5)], [0, 3], 'neighbouring cell waits for the active one');
  assert.deepEqual([take(2220), take(2200)], [6, 5], 'new view comes first even mid-cell');
  assert.deepEqual([take(0), take(0), take(0)], [1, 2, 4], 'each original tile is used exactly once');
});

test('an empty swissBUILDINGS3D index rejects readiness instead of trapping the loader', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ tiles: [] }));
  const stream = streamSwissBuildings(new THREE.Scene(), { deferDistant: true });
  await assert.rejects(stream.ready, /empty swissBUILDINGS3D index/);
  await assert.rejects(stream.done, /empty swissBUILDINGS3D index/);
});

// Anemonenweg's houses with a build that only notes what it was asked for (spread over ~330 x 500 m)
function countingStreamer(options) {
  const scene = new THREE.Scene();
  const residential = createResidentialBuildings(scene, () => {}, options);
  const built = new Set();
  residential.add(HOUSES, {
    outwardRing: (ring) => ring,
    partTop: (house) => house.floor + 2,
    build(_target, indices) {
      for (const i of indices) built.add(i);
      return new THREE.Group();
    }
  });
  residential.finishShells();
  return { scene, residential, built };
}

const settle = async (residential, x, z) => {
  for (let i = 0; i < 400 && residential.update(x, z); i++) await new Promise((resolve) => setTimeout(resolve, 0));
};

test('a larger detail radius (QUALITY.residentialDetailRadius) builds the houses farther away as well', async () => {
  const [x, z] = HOUSES.reduce((a, h) => (h.outline[0][1] < a[1] ? h.outline[0] : a), [0, Infinity]);
  const near = countingStreamer({ radius: 150 }), far = countingStreamer({ radius: 500 });
  await settle(near.residential, x, z);
  await settle(far.residential, x, z);
  assert.ok(near.built.size > 0 && near.built.size < HOUSES.length);
  assert.equal(far.built.size, HOUSES.length, 'every house within 500 m in detail');
  assert.ok(far.residential.info().cells > near.residential.info().cells);
});

test('the shells light windows at night only when asked (the phone\'s stay plain)', () => {
  const { scene } = countingStreamer();
  const shells = scene.getObjectByName('ResidentialShells');
  shells.traverse((o) => { if (o.isMesh) assert.equal(o.material.emissiveNode, null); });
  const lit = countingStreamer({ radius: 500, windows: true }).scene.getObjectByName('ResidentialShells');
  let meshes = 0;
  lit.traverse((o) => { if (o.isMesh) { meshes++; assert.ok(o.material.emissiveNode); } });
  assert.ok(meshes > 0);
});

test('priming builds the start\'s streets only, the rest of the radius follows with the next update', async () => {
  const [x, z] = HOUSES.reduce((a, h) => (h.outline[0][1] < a[1] ? h.outline[0] : a), [0, Infinity]);
  const { residential, built } = countingStreamer({ radius: 500 });
  await residential.prime(x, z, 150);
  assert.equal(residential.pending, false);
  const primed = built.size, cells = residential.info().cells;
  assert.ok(primed > 0 && primed < HOUSES.length);
  await settle(residential, x, z);
  assert.equal(built.size, HOUSES.length);
  assert.ok(residential.info().cells > cells);
});
