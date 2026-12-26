// npm run bake:landmarks after editing a model registered in main.js. Only the phone
// needs these meshes. The original builders still supply all nearby detail.
// tests/landmark-fresh.test.mjs fails when a model no longer matches its bake.
import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { MeshoptSimplifier as opt, MeshoptEncoder as codec } from 'meshoptimizer';
import { buildLandmarks, fingerprint, triangles } from './landmark-bake.mjs';

await opt.ready;
await codec.ready;
const models = {};
const chunks = [];
let bytes = 0, detailed = 0, middle = 0, distant = 0;

// Use the same weld grid across materials so roofs and walls still meet.
// Keep a face's original colour, even when the vertex it shares is on a seam.
function simplify({ points, colours }, step) {
  const grid = Float32Array.from(points, (v) => Math.round(v / step));
  const remap = opt.generatePositionRemap(grid, 3);
  const faces = [], seen = new Set();
  for (let i = 0; i < remap.length; i += 3) {
    const a = remap[i], b = remap[i + 1], c = remap[i + 2];
    if (a === b || b === c || c === a) continue;
    // (nor three points in one line of the grid: a face without an area, never seen)
    const u = [0, 1, 2].map((k) => grid[b * 3 + k] - grid[a * 3 + k]), v = [0, 1, 2].map((k) => grid[c * 3 + k] - grid[a * 3 + k]);
    if (u[1] * v[2] === u[2] * v[1] && u[2] * v[0] === u[0] * v[2] && u[0] * v[1] === u[1] * v[0]) continue;
    const key = [a, b, c].sort((x, y) => x - y).join('/');
    if (seen.has(key)) continue;
    seen.add(key);
    faces.push({ indices: [a, b, c], rgb: colours[i / 3] });
  }
  return faces;
}

// Each level holds the faces grouped into runs of one colour: a meshopt vertex
// stream of xyz (16-bit relative to the model's box, padded to 8 bytes), a
// meshopt index stream, then RGB and a 32-bit face count per run. The decoder
// is three's meshopt_decoder, and the runtime expands only the active level.
function pack(tris, bounds, step) {
  const faces = simplify(tris, step);
  if (!faces.length) return [bytes, 0, 0, 0, 0, 0];
  const runs = new Map();
  for (const face of faces) {
    const rgb = face.rgb.join(',');
    if (!runs.has(rgb)) runs.set(rgb, []);
    runs.get(rgb).push(face);
  }
  // Order each run for the vertex cache, then number the points by first use.
  const ids = new Map(), indices = [], palette = [];
  for (const [rgb, run] of [...runs].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const local = [...new Set(run.flatMap((f) => f.indices))];
    const lookup = new Map(local.map((p, i) => [p, i]));
    const list = Uint32Array.from(run.flatMap((f) => f.indices.map((p) => lookup.get(p))));
    const [remap] = codec.reorderMesh(list, true, false);
    const back = new Uint32Array(local.length);
    remap.forEach((to, from) => { back[to] = local[from]; });
    for (const p of list) {
      const i = back[p];
      if (!ids.has(i)) ids.set(i, ids.size);
      indices.push(ids.get(i));
    }
    palette.push(...rgb.split(',').map(Number), run.length);
  }
  const vertices = new Uint16Array(ids.size * 4);
  const v = new THREE.Vector3();
  for (const [i, id] of ids) {
    bounds.getParameter(v.fromArray(tris.points, i * 3), v);
    for (let k = 0; k < 3; k++) vertices[id * 4 + k] = Math.round(65535 * v.getComponent(k));
  }
  const vertexData = codec.encodeVertexBufferLevel(new Uint8Array(vertices.buffer), ids.size, 8, 3, 1);
  const indexData = codec.encodeIndexBuffer(new Uint8Array(Uint32Array.from(indices).buffer), indices.length, 4);
  const runData = Buffer.alloc(runs.size * 7);
  for (let r = 0, o = 0; r < runs.size; r++) {
    for (let k = 0; k < 3; k++) o = runData.writeUInt8(palette[r * 4 + k], o);
    o = runData.writeUInt32LE(palette[r * 4 + 3], o);
  }
  const result = [bytes, faces.length, ids.size, vertexData.length, indexData.length, runs.size];
  for (const block of [vertexData, indexData, runData]) {
    chunks.push(block);
    bytes += block.length;
  }
  return result;
}

const sizes = [];
for await (const model of buildLandmarks()) {
  const { key, box, colliders, count } = model;
  const tris = triangles(model.meshes);
  const start = bytes;
  const mid = pack(tris, box, 0.75);
  let far = pack(tris, box, 2.5);
  if (!far[1]) far = mid;
  assert.ok(mid[1] && far[1], key);
  models[key] = { min: box.min.toArray(), max: box.max.toArray(), colliders, mid, far, fingerprint: fingerprint(model, tris) };
  detailed += count;
  middle += mid[1];
  distant += far[1];
  sizes.push([key, bytes - start]);
  console.log(key, count, mid[1], far[1], bytes - start);
}
assert.ok(detailed > 0);
const header = Buffer.from(JSON.stringify({ version: 2, models }));
const length = Buffer.alloc(4);
length.writeUInt32LE(header.length);
await writeFile(new URL('../data/landmark-lod.bin', import.meta.url), Buffer.concat([length, header, ...chunks]));
console.log({ models: Object.keys(models).length, detailed, middle, distant, bytes, header: header.length });
console.log('largest', sizes.sort((a, b) => b[1] - a[1]).slice(0, 5).map((s) => s.join(' ')).join(', '));
