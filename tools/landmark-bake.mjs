// Shared by tools/bake-landmarks.mjs and tests/landmark-fresh.test.mjs: builds every
// model registered in js/main.js with the mobile profile and fingerprints what
// the bake reads from it, so a stale data/landmark-lod.bin fails the tests.
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { QUALITY, QUALITY_PROFILES } from '../js/quality.js';

// Builders paint their signs onto a canvas. No raster data is needed in the distance.
function stubCanvas() {
  const noop = () => {};
  const context = new Proxy({
    measureText: () => ({ width: 10 }),
    createLinearGradient: () => ({ addColorStop: noop })
  }, { get: (obj, key) => obj[key] ?? noop });
  globalThis.document = { createElement: () => ({ getContext: () => context }) };
}

// A builder that draws on Math.random still bakes the same bytes on every run
// (mulberry32, seeded by the key). None does at the moment.
function seeded(key) {
  let a = [...key].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The registered keys in their order in main.js, with the builder's module.
export async function landmarkKeys() {
  const main = await readFile(new URL('../js/main.js', import.meta.url), 'utf8');
  const imports = new Map([...main.matchAll(/import \{ (build\w+) \} from '(\.\/[^']+)'/g)].map(([, name, path]) => [name, path]));
  return [...main.matchAll(/model\('(\w+)', (build\w+)\)/g)].map(([, key, builder]) => {
    assert.ok(imports.has(builder), builder);
    return { key, builder, path: imports.get(builder) };
  });
}

// Yields each model as the phone would build it nearby. Transparent meshes are
// left out of the distant views but still count towards the box.
export async function* buildLandmarks() {
  globalThis.HOUSES_WITH_CUT_WINDOWS = true; // (from afar the walls have no windows: js/house-covers-data.js covers none there)
  Object.assign(QUALITY, QUALITY_PROFILES.mobile);
  stubCanvas();
  for (const { key, builder, path } of await landmarkKeys()) {
    const mod = await import(new URL('../js/' + path, import.meta.url));
    const scene = new THREE.Scene();
    const random = Math.random;
    Math.random = seeded(key);
    let built;
    try { built = mod[builder](scene); } finally { Math.random = random; }
    const { group, colliders } = built;
    assert.equal(scene.children.length, 1);
    assert.equal(group.userData.terrain, 'absolute');
    JSON.stringify(colliders, (_, v) => { if (typeof v === 'number') assert.ok(Number.isFinite(v)); return v; });
    group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(group, true);
    const meshes = [];
    let count = 0;
    group.traverse((o) => {
      if (!o.isMesh) return;
      count += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
      if (!o.material.transparent && !(o.geometry.attributes.aFly && !o.material.vertexColors)) meshes.push(o); // (no flags with a picture either)
    });
    yield { key, colliders, box, meshes, count };
  }
}

// Every opaque triangle in world space, with one RGB colour per face (the
// material's colour, multiplied by the vertex colour of the face's first corner).
export function triangles(meshes) {
  const points = [], colours = [];
  const v = new THREE.Vector3();
  for (const { geometry: g, material, matrixWorld } of meshes) {
    const { position, color } = g.attributes;
    for (let i = 0; i < (g.index?.count ?? position.count); i++) {
      const j = g.index ? g.index.getX(i) : i;
      v.fromBufferAttribute(position, j).applyMatrix4(matrixWorld);
      points.push(v.x, v.y, v.z);
      if (i % 3) continue;
      const rgb = material.color.toArray();
      if (color && material.vertexColors) for (let k = 0; k < 3; k++) rgb[k] *= color.getComponent(j, k);
      colours.push(rgb.map((f) => Math.round(255 * Math.min(1, Math.max(0, f)))));
    }
  }
  return { points, colours };
}

// A hash of the built model before simplification: positions to the millimetre,
// the colours as stored, the box and the colliders to a tenth of a millimetre.
// The rounding keeps it the same across machines, where the last bit of a
// Math.sin may differ. It changes whenever a module, its data or a shared kit
// file changes what the phone would show.
export function fingerprint({ colliders, box }, { points, colours }) {
  const round = (f) => (n) => Math.round(n * f) || 0;
  const hash = createHash('sha256');
  hash.update(new Int32Array(points.map(round(1000))));
  hash.update(new Uint8Array(colours.flat()));
  hash.update(JSON.stringify([box.min.toArray().map(round(1000)), box.max.toArray().map(round(1000))]));
  hash.update(JSON.stringify(colliders, (_, v) => (typeof v === 'number' ? round(1e4)(v) : v)));
  return hash.digest('hex').slice(0, 16);
}
