// npm run bake:landmarks after editing a model registered in main.js. Only the phone
// needs these meshes. The original builders still supply all nearby detail.
import { readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { MeshoptSimplifier as opt } from 'meshoptimizer';
import { QUALITY, QUALITY_PROFILES } from '../js/quality.js';

await opt.ready;
Object.assign(QUALITY, QUALITY_PROFILES.mobile);
// Builders paint their signs onto a canvas. No raster data is needed in the distance.
const noop = () => {};
const context = new Proxy({
  measureText: () => ({ width: 10 }),
  createLinearGradient: () => ({ addColorStop: noop })
}, { get: (obj, key) => obj[key] ?? noop });
globalThis.document = { createElement: () => ({ getContext: () => context }) };

const main = await readFile(new URL('../js/main.js', import.meta.url), 'utf8');
const imports = new Map([...main.matchAll(/import \{ (build\w+) \} from '(\.\/[^']+)'/g)].map(([, name, path]) => [name, path]));
const models = {};
const chunks = [];
let bytes = 0, detailed = 0, middle = 0, distant = 0;

// Use the same weld grid across materials so roofs and walls still meet.
// Keep a face's original colour, even when the vertex it shares is on a seam.
function simplify(meshes, step) {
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
      colours.push(rgb);
    }
  }
  const grid = Float32Array.from(points, (v) => Math.round(v / step));
  const remap = opt.generatePositionRemap(grid, 3);
  const faces = [], seen = new Set();
  for (let i = 0; i < remap.length; i += 3) {
    const a = remap[i], b = remap[i + 1], c = remap[i + 2];
    if (a === b || b === c || c === a) continue;
    const key = [a, b, c].sort((x, y) => x - y).join('/');
    if (seen.has(key)) continue;
    seen.add(key);
    faces.push({ indices: [a, b, c], rgb: colours[i / 3] });
  }
  return { faces, points };
}

// Each level stores unique xyz triples (16-bit relative to the model's box),
// then three indices and the RGB colour per face. Expand only the active level.
function pack(meshes, bounds, step) {
  const { faces, points } = simplify(meshes, step);
  const ids = new Map();
  for (const { indices } of faces) for (const i of indices) if (!ids.has(i)) ids.set(i, ids.size);
  assert.ok(ids.size <= 65535);
  const block = Buffer.alloc(ids.size * 6 + faces.length * 9);
  let offset = 0;
  for (const i of ids.keys()) {
    const v = new THREE.Vector3().fromArray(points, i * 3);
    for (const f of bounds.getParameter(v, v).toArray()) offset = block.writeUInt16LE(Math.round(65535 * f), offset);
  }
  for (const { indices, rgb } of faces) {
    for (const i of indices) offset = block.writeUInt16LE(ids.get(i), offset);
    for (const f of rgb) offset = block.writeUInt8(Math.round(255 * Math.min(1, Math.max(0, f))), offset);
  }
  const result = [bytes, faces.length, ids.size];
  chunks.push(block);
  bytes += block.length;
  return result;
}

for (const [, key, builder] of main.matchAll(/model\('(\w+)', (build\w+)\)/g)) {
  assert.ok(imports.has(builder), builder);
  const mod = await import(new URL('../js/' + imports.get(builder), import.meta.url));
  const scene = new THREE.Scene();
  const { group, colliders } = mod[builder](scene);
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
    if (!o.material.transparent) meshes.push(o);
  });
  const mid = pack(meshes, box, 0.75);
  let far = pack(meshes, box, 2.5);
  if (!far[1]) far = mid;
  assert.ok(mid[1] && far[1], key);
  models[key] = { min: box.min.toArray(), max: box.max.toArray(), colliders, mid, far };
  detailed += count;
  middle += mid[1];
  distant += far[1];
  console.log(key, count, mid[1], far[1]);
}
assert.ok(detailed > 0);
const header = Buffer.from(JSON.stringify({ version: 1, models }));
const length = Buffer.alloc(4);
length.writeUInt32LE(header.length);
await writeFile(new URL('../data/landmark-lod.bin', import.meta.url), Buffer.concat([length, header, ...chunks]));
console.log({ models: Object.keys(models).length, detailed, middle, distant, bytes, header: header.length });
