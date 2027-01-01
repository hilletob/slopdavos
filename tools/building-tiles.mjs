// tools/building-tiles.mjs — reads the committed swissBUILDINGS3D tiles (data/swissbuildings3d/) in Node, as the browser
// does (js/swissbuildings3d.js, whose container parser and tile frame are used here) but with three's Draco decoder called
// directly, no headless browser: every building near a place as its triangles in the world frame. The heights are the
// bodies' own above their floor (`y` from 0 up): what the floor stands on is the caller's to say (3.1 m under the lowest
// ground beneath it, or the measured surface: tools/surface.mjs).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import * as THREE from 'three/webgpu';
import { parseB3dm, tileMatrix } from '../js/swissbuildings3d.js';
import { lonLatToWorld } from '../js/davos-frame.js';

const ROOT = path.resolve(import.meta.dirname, '..'), TILES = path.join(ROOT, 'data/swissbuildings3d');
const Y_UP_TO_Z_UP = new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1);

// (three's decoder is a CommonJS file inside a package of modules: run as a function of its own)
const require = createRequire(import.meta.url), unit = { exports: {} };
new Function('module', 'exports', 'require', '__dirname', '__filename', fs.readFileSync(path.join(ROOT, 'node_modules/three/examples/jsm/libs/draco/gltf/draco_decoder.js'), 'utf8'))(unit, unit.exports, require, ROOT, '');
const draco = await unit.exports({});

/** A Draco primitive's triangles: { index, position, batch } */
function decode(bytes, ids) {
  const buffer = new draco.DecoderBuffer(), decoder = new draco.Decoder(), mesh = new draco.Mesh();
  buffer.Init(new Int8Array(bytes.buffer, bytes.byteOffset, bytes.length), bytes.length);
  const status = decoder.DecodeBufferToMesh(buffer, mesh);
  if (!status.ok()) throw new Error(status.error_msg());
  const read = (id, size) => {
    const a = decoder.GetAttributeByUniqueId(mesh, id), out = new draco.DracoFloat32Array();
    decoder.GetAttributeFloatForAllPoints(mesh, a, out);
    const v = new Float32Array(mesh.num_points() * size);
    for (let i = 0; i < v.length; i++) v[i] = out.GetValue(i);
    draco.destroy(out);
    return v;
  };
  const position = read(ids.POSITION, 3), batch = read(ids._BATCHID, 1), index = [], face = new draco.DracoInt32Array();
  for (let f = 0; f < mesh.num_faces(); f++) { decoder.GetFaceFromMesh(mesh, f, face); index.push(face.GetValue(0), face.GetValue(1), face.GetValue(2)); }
  for (const o of [face, mesh, decoder, buffer]) draco.destroy(o);
  return { index, position, batch };
}

/**
 * The buildings of one tile: [{ u, b, uuid, x, z (the surveyed centre: an `exclude` entry), kind, tris: [[x, y, z] × 3] }],
 * repeated triangles left out
 */
export function readTile(u) {
  const file = fs.readFileSync(path.join(TILES, 'tiles', u)), tile = parseB3dm(file.buffer.slice(file.byteOffset, file.byteOffset + file.length));
  const glb = Buffer.from(tile.glb), jsonLength = glb.readUInt32LE(12), gltf = JSON.parse(glb.toString('utf8', 20, 20 + jsonLength)), bin = glb.subarray(28 + jsonLength);
  const table = tile.batchTable, rtc = tile.featureTable.RTC_CENTER || [0, 0, 0], meshes = [];
  const visit = (i, parent) => {
    const n = gltf.nodes[i], own = new THREE.Matrix4();
    if (n.matrix) own.fromArray(n.matrix);
    else own.compose(new THREE.Vector3(...(n.translation || [0, 0, 0])), new THREE.Quaternion(...(n.rotation || [0, 0, 0, 1])), new THREE.Vector3(...(n.scale || [1, 1, 1])));
    const world = parent.clone().multiply(own);
    if (n.mesh !== undefined) for (const p of gltf.meshes[n.mesh].primitives) meshes.push({ world, p });
    for (const c of n.children || []) visit(c, world);
  };
  for (const i of gltf.scenes[gltf.scene || 0].nodes) visit(i, new THREE.Matrix4());
  if (!meshes.length) return [];
  const first = new THREE.Vector3().setFromMatrixPosition(meshes[0].world).applyMatrix4(Y_UP_TO_Z_UP);
  const centre = [rtc[0] + first.x, rtc[1] + first.y, rtc[2] + first.z];
  const toWorld = tileMatrix(centre).multiply(new THREE.Matrix4().makeTranslation(rtc[0] - centre[0], rtc[1] - centre[1], rtc[2] - centre[2])).multiply(Y_UP_TO_Z_UP);
  const per = new Map(), v = new THREE.Vector3();
  for (const { world, p } of meshes) {
    const x = p.extensions.KHR_draco_mesh_compression, view = gltf.bufferViews[x.bufferView];
    const D = decode(bin.subarray(view.byteOffset || 0, (view.byteOffset || 0) + view.byteLength), x.attributes), M = toWorld.clone().multiply(world);
    for (let t = 0; t < D.index.length; t += 3) {
      const tri = [0, 1, 2].map((k) => v.fromArray(D.position, D.index[t + k] * 3).applyMatrix4(M).toArray()), b = Math.round(D.batch[D.index[t]]);
      if (!per.has(b)) per.set(b, { tris: [], seen: new Set() });
      const e = per.get(b), key = tri.map((q) => q.map((c) => Math.round(c * 50)).join()).sort().join(' ');
      if (e.seen.has(key)) continue;
      e.seen.add(key);
      e.tris.push(tri);
    }
  }
  return [...per].map(([b, { tris }]) => {
    const w = lonLatToWorld(table.Longitude[b], table.Latitude[b]), low = Math.min(...tris.flat().map((q) => q[1]));
    for (const t of tris) for (const q of t) q[1] -= low;
    return { u, b, uuid: (table.UUID || table['gml:id'] || [])[b], x: w.x, z: w.z, kind: table.OBJEKTART?.[b] || '', low, tris };
  });
}

/**
 * Every building whose centre lies inside `inside(x, z)`, each once and whole: one may be cut into several batches (its roof over a porch
 * apart from its body), and one crossing a tile's border stands in both tiles
 */
export function buildingsWhere(inside, box) {
  const index = JSON.parse(fs.readFileSync(path.join(TILES, 'index.json'), 'utf8')), by = new Map();
  for (const t of index.tiles) {
    if (t.x < box[0] - 250 || t.x > box[2] + 250 || t.z < box[1] - 250 || t.z > box[3] + 250) continue;
    for (const o of readTile(t.u)) {
      if (!inside(o.x, o.z)) continue;
      const k = o.uuid || `${o.u} ${o.b}`, was = by.get(k);
      if (!was) { by.set(k, o); continue; }
      const low = Math.min(was.low, o.low), key = (q) => q.map((p) => p.map((v) => Math.round(v * 20)).join()).sort().join(' ');
      for (const q of [was, o]) for (const tri of q.tris) for (const p of tri) p[1] += q.low - low;
      const seen = new Set(was.tris.map(key));
      was.tris.push(...o.tris.filter((q) => !seen.has(key(q))));
      was.low = low;
    }
  }
  return [...by.values()];
}
