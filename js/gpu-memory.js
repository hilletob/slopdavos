import * as THREE from 'three/webgpu';
import { QUALITY } from './quality.js';

// js/gpu-memory.js
// Static scenery doesn't need its vertex data in JavaScript once the GPU has it: three.js keeps every BufferAttribute's
// array for good (~0.5 GB here, beside the same bytes on the GPU). releaseUploadedGeometry() swaps the arrays of
// attributes the renderer has already uploaded, and that nothing updates, for empty arrays of the same type: the GPU
// buffer, the attribute's count, item size and type (all three.js reads when it builds a pipeline later) stay.
//
// Only for what nothing reads on the CPU any more: raycasts (shops.js against the buildings), collisions and height
// queries use their own data (colliders, terrain grid), and the callers pass just the static roots. Geometries get
// their bounding volumes first (culling needs them). An object can opt out with userData.keepCpu.

const released = new WeakSet();
const stats = { geometries: 0, attributes: 0, bytes: 0 };

function uploaded(renderer, attribute) {
  const map = renderer._attributes; // (three.js' Attributes: a DataMap of what the backend created)
  if (!map || !map.has(attribute)) return false;
  return map.get(attribute).version === attribute.version;
}

function releasable(attribute) {
  return attribute && attribute.isBufferAttribute && !attribute.isInstancedBufferAttribute && !attribute.isInterleavedBufferAttribute &&
    !attribute.isStorageBufferAttribute && attribute.usage === THREE.StaticDrawUsage && attribute.array && attribute.array.length > 0;
}

// A later update would upload nothing: never expected for released (static) data, so say so (one shared descriptor:
// thousands of attributes get it)
const REFUSE_UPDATE = {
  configurable: true,
  set(value) { if (value) console.warn('[gpu-memory] update of a released attribute ignored:', this.name || this.id); }
};
function release(attribute) {
  const bytes = attribute.array.byteLength;
  attribute.array = new attribute.array.constructor(0);
  Object.defineProperty(attribute, 'needsUpdate', REFUSE_UPDATE);
  return bytes;
}

/**
 * Releases the CPU copies of the uploaded static vertex and index data under `roots` (skipping subtrees for which
 * `skip(object)` is true). Safe to call repeatedly (e.g. as more gets drawn): returns the bytes released this call.
 */
export function releaseUploadedGeometry(renderer, roots, { skip = () => false } = {}) {
  let bytes = 0;
  const visit = (o) => {
    if (o.userData?.keepCpu || skip(o)) return;
    const g = o.geometry;
    if (g && g.isBufferGeometry && !released.has(g) && !o.isSkinnedMesh && !o.isPoints && !o.isLine && !o.morphTargetInfluences &&
        Object.keys(g.morphAttributes).length === 0) {
      // (attributes the material doesn't read are never uploaded: they stay, in case another material wants them)
      const attrs = [...Object.values(g.attributes), g.index].filter(releasable);
      const ready = attrs.filter((a) => uploaded(renderer, a));
      if (ready.length) {
        if (!g.boundingSphere) g.computeBoundingSphere();
        if (!g.boundingBox) g.computeBoundingBox();
        for (const a of ready) { bytes += release(a); stats.attributes++; }
        if (ready.length === attrs.length) { released.add(g); stats.geometries++; }
      }
    }
    for (const c of o.children) visit(c);
  };
  for (const root of roots) if (root) visit(root);
  stats.bytes += bytes;
  return bytes;
}

// (see releaseRenderState: the pipelines stay compiled)
let keepingPipelines = false;
/** To be called once the renderer is initialised (three.js' Pipelines: usedTimes counts the render objects on a pipeline) */
export function keepPipelinesOfReleasedObjects(renderer) {
  const pipelines = renderer._pipelines;
  if (!pipelines) return;
  const remove = pipelines.delete;
  pipelines.delete = function (renderObject) {
    const pipeline = keepingPipelines ? this.get(renderObject).pipeline : null;
    if (pipeline && !pipeline.isComputePipeline) {
      pipeline.usedTimes++;
      pipeline.vertexProgram.usedTimes++;
      pipeline.fragmentProgram.usedTimes++;
    }
    return remove.call(this, renderObject);
  };
}

const moduleStats = { made: 0, programs: 0 };
/** What dropShaderModules() has done: modules made (one a pipeline, per stage), programs seen */
export const shaderModuleStats = () => ({ ...moduleStats });

/**
 * Safari's GPU process keeps about 1.7 MB for every shader module a page holds (the module's compiled Metal library,
 * beside the pipeline's own), and three.js holds every module for good, for the pipelines that may share its program:
 * ~160 MB of the 300 an iPhone's GPU process may have were the town's 95 pipelines and 166 modules; the same shaders
 * as modules that go right after use are half of it. So here a program's module is made when a pipeline asks for it
 * and let go at the end of that task (three.js reads it twice while making the pipeline). A later pipeline with the
 * same program has it compiled once more: rare, as most programs serve one pipeline, and the pipeline keeps what it
 * needs. WebGPU backend only; to be called once the renderer is initialised.
 */
export function dropShaderModules(renderer) {
  const backend = renderer.backend;
  if (!backend?.isWebGPUBackend || typeof backend.createProgram !== 'function') return false;
  backend.createProgram = function (program) {
    const data = this.get(program);
    const label = program.stage + (program.name !== '' ? `_${program.name}` : ''), code = program.code;
    moduleStats.programs++;
    let module = null;
    data.module = {
      get module() {
        if (!module) {
          module = backend.device.createShaderModule({ label, code });
          moduleStats.made++;
          setTimeout(() => { module = null; }, 0);
        }
        return module;
      },
      entryPoint: 'main'
    };
  };
  return true;
}

/**
 * For an object going away for good while its material stays (the streamed cells', the missions' shared ones): three.js
 * keeps a drawn object's render state (its bindings and uniform buffers on the GPU, node state in JavaScript) until
 * the object or its material is disposed. Disposing the geometry doesn't do that and a plain Mesh has no dispose(),
 * so all of it stayed for good, a few GPU buffers an object.
 * The compiled pipeline stays (keepPipelinesOfReleasedObjects): the next cell with that material would otherwise compile
 * the same shaders again, and on a phone compiling is the dangerous and slow part. There are only so many of them.
 */
export function releaseRenderState(object) {
  keepingPipelines = true;
  try {
    if (object.isInstancedMesh) object.dispose();
    else object.dispatchEvent({ type: 'dispose' });
  } finally {
    keepingPipelines = false;
  }
}

/** What has been released so far: { geometries, attributes, bytes } */
export const releasedGeometryStats = () => ({ ...stats });

/**
 * Lets `texture` drop its CPU-side pixels once they are on the GPU: an ImageBitmap is closed, an image element or a
 * DataTexture's arrays (and mipmaps) are let go, leaving a stand-in with the same size. For textures nobody updates
 * again (orthophotos, roof crops, the leaf atlas); a later update would have nothing to upload, so it is refused.
 */
export function releaseImageAfterUpload(texture) {
  const previous = texture.onUpdate;
  texture.onUpdate = function (t) {
    previous?.call(this, t);
    if (t.source?.dataReady === false) return;
    const image = t.image;
    if (!image || image.released) return;
    const standIn = { width: image.width, height: image.height, released: true };
    if (image.depth) standIn.depth = image.depth; // (a texture array's layers)
    if (ArrayBuffer.isView(image.data)) standIn.data = new image.data.constructor(0);
    t.image = standIn;
    if (t.mipmaps?.length) t.mipmaps = t.mipmaps.map((m) => (ArrayBuffer.isView(m.data) ? { width: m.width, height: m.height, data: new m.data.constructor(0) } : m));
    if (typeof image.close === 'function') image.close(); // (ImageBitmap)
    if (typeof image.getContext === 'function') image.width = image.height = 0; // (a canvas: its pixels go now, not when it is collected)
    Object.defineProperty(t, 'needsUpdate', {
      configurable: true,
      set(value) { if (value) console.warn('[gpu-memory] update of a released texture ignored:', t.name || t.uuid); }
    });
  };
  return texture;
}

/** A canvas drawn once and for all (letters, signs): on a phone its pixels go once they are on the GPU */
export const finishedPicture = (texture) => (QUALITY.mobile ? releaseImageAfterUpload(texture) : texture);

// --- Compact vertex data (the mobile profile, js/quality.js) --------------------------------------------------------------
// The draped ground layers, streams and golf course are built non-indexed (subdivided triangles, each with its own three
// vertices) with float normals: ~32 bytes a corner. indexGeometry() shares the corners that are equal in every attribute
// (a subdivided strip: ~5 corners a vertex) and quantizeNormals() keeps the normals in 8 bits (snorm, as the terrain's):
// a quarter to a third of the memory on the CPU and the GPU, the same picture.

const scratch = { table: new Int32Array(0), firstOf: new Int32Array(0) };
const _bits = new Map(); // array -> Uint32Array view of its bytes (float arrays: compared bit for bit)
function wordsOf(array) {
  if (!(array instanceof Float32Array)) return array;
  let w = _bits.get(array);
  if (!w) { w = new Uint32Array(array.buffer, array.byteOffset, array.length); _bits.set(array, w); }
  return w;
}

/**
 * An indexed copy of the non-indexed `geometry` whose vertices equal in every attribute are shared, or null when it
 * would not save at least a fifth (or the geometry can't be: indexed already, morph targets, interleaved attributes).
 * `force`: an indexed copy whatever it saves (for merging with indexed geometries). userData.keepFlat: never (js/terrain.js).
 * Groups and the draw range keep their meaning (an index range [start, start + count) draws the same corners).
 */
export function indexGeometry(geometry, { force = false } = {}) {
  if (geometry.index || geometry.userData.keepFlat || Object.keys(geometry.morphAttributes).length) return null;
  const attrs = Object.entries(geometry.attributes);
  if (!attrs.length || attrs.some(([, a]) => !a.isBufferAttribute || a.isInterleavedBufferAttribute || a.isInstancedBufferAttribute)) return null;
  const n = geometry.attributes.position?.count || 0;
  if (n < 12 && !force) return null;
  const cols = attrs.map(([, a]) => ({ w: wordsOf(a.array), s: a.itemSize }));
  _bits.clear();
  let size = 1;
  while (size < n * 2) size <<= 1;
  // (the hash table and the first corners in scratch buffers kept between calls: thousands of pieces at the start)
  // (only small ones: a large geometry's would stay allocated for good)
  const small = size <= 1 << 18;
  if (small && scratch.table.length < size) scratch.table = new Int32Array(size);
  if (small && scratch.firstOf.length < n) scratch.firstOf = new Int32Array(size);
  const table = small ? scratch.table : new Int32Array(size), mask = size - 1, firstOf = small ? scratch.firstOf : new Int32Array(n);
  table.fill(-1, 0, size);
  const remap = new Uint32Array(n);
  let unique = 0;
  for (let v = 0; v < n; v++) {
    let h = 2166136261;
    for (const { w, s } of cols) for (let c = 0, o = v * s; c < s; c++) h = Math.imul(h ^ w[o + c], 16777619);
    let slot = (h ^ (h >>> 15)) & mask;
    for (;;) {
      const r = table[slot];
      if (r < 0) { table[slot] = v; firstOf[unique] = v; remap[v] = unique++; break; }
      let same = true;
      for (const { w, s } of cols) {
        const a = r * s, b = v * s;
        for (let c = 0; c < s; c++) if (w[a + c] !== w[b + c]) { same = false; break; }
        if (!same) break;
      }
      if (same) { remap[v] = remap[r]; break; }
      slot = (slot + 1) & mask;
    }
  }
  if (unique > n * 0.8 && !force) return null;
  const out = new THREE.BufferGeometry();
  for (const [name, a] of attrs) {
    const s = a.itemSize, src = a.array, dst = new src.constructor(unique * s);
    for (let u = 0; u < unique; u++) { const f = firstOf[u] * s; for (let c = 0; c < s; c++) dst[u * s + c] = src[f + c]; }
    const b = new THREE.BufferAttribute(dst, s, a.normalized);
    b.name = a.name; b.usage = a.usage;
    out.setAttribute(name, b);
  }
  out.setIndex(new THREE.BufferAttribute(unique > 65535 ? remap : new Uint16Array(remap), 1));
  for (const g of geometry.groups) out.addGroup(g.start, g.count, g.materialIndex);
  out.setDrawRange(geometry.drawRange.start, geometry.drawRange.count);
  out.boundingBox = geometry.boundingBox; out.boundingSphere = geometry.boundingSphere;
  out.userData = geometry.userData;
  out.name = geometry.name;
  return out;
}

// (positions and normals, nearly all there is to write out: a terrain chunk's 200 000 corners took 25 ms in the general loop)
function writeOut3(dst, src, indices) {
  for (let i = 0, o = 0, n = indices.length; i < n; i++, o += 3) { const f = indices[i] * 3; dst[o] = src[f]; dst[o + 1] = src[f + 1]; dst[o + 2] = src[f + 2]; }
}

/**
 * A non-indexed copy of `geometry` drawing the same primitives: every corner written out in index order (bounds, draw
 * range, groups, morph targets, LOD levels and the rest of the user data kept; instanced attributes shared, not
 * written out; `geometry` is disposed), marked keepFlat so that indexGeometry leaves it so. The flat-draws profile
 * (js/quality.js flatDraws, flattenDraws below): what an index buffer saves in vertex data, Safari's GPU process more
 * than spends.
 */
export function flatGeometry(geometry, shared = null) {
  const indices = geometry.index.array;
  // (`shared`: a WeakMap kept by the caller. Geometries that draw the same attributes by the same index, as every
  // cell's tree meshes do with their species' model, get the same written-out attributes, so one GPU buffer between
  // them; without it each of them uploaded the whole model again)
  let known = null;
  if (shared) { known = shared.get(geometry.index); if (!known) shared.set(geometry.index, known = new WeakMap()); }
  const expand = (a) => {
    const before = known?.get(a);
    if (before) return before;
    const s = a.itemSize, src = a.array, dst = new src.constructor(indices.length * s);
    const stride = a.isInterleavedBufferAttribute ? a.data.stride : s, offset = a.isInterleavedBufferAttribute ? a.offset : 0;
    if (s === 3 && stride === 3) writeOut3(dst, src, indices);
    else for (let i = 0, o = 0; i < indices.length; i++) { const f = indices[i] * stride + offset; for (let c = 0; c < s; c++) dst[o++] = src[f + c]; }
    const b = new THREE.BufferAttribute(dst, s, a.normalized);
    b.name = a.name; b.usage = a.usage;
    if (a.gpuType !== undefined) b.gpuType = a.gpuType;
    known?.set(a, b);
    return b;
  };
  const flat = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(geometry.attributes)) flat.setAttribute(name, a.isInstancedBufferAttribute ? a : expand(a));
  for (const [name, list] of Object.entries(geometry.morphAttributes)) flat.morphAttributes[name] = list.map(expand);
  if (geometry.morphTargetsRelative) flat.morphTargetsRelative = true;
  for (const g of geometry.groups) flat.addGroup(g.start, g.count, g.materialIndex);
  flat.setDrawRange(geometry.drawRange.start, geometry.drawRange.count);
  flat.boundingBox = geometry.boundingBox; flat.boundingSphere = geometry.boundingSphere;
  flat.userData = { ...geometry.userData, keepFlat: true };
  flat.name = geometry.name;
  geometry.dispose();
  return flat;
}

// --- Flat draws (js/quality.js flatDraws) -------------------------------------------------------------------------------
// Safari's WebGPU checks every indexed draw's indices on the GPU before it draws (WebKit's RenderPassEncoder::drawIndexed:
// a clamp pass with scratch buffers, its verdict cached only once the GPU is through), and its GPU process, the one iOS
// kills first, held ~100 MB more with the town's ~200 indexed geometries than with them drawn flat, the web process
// ~250 MB more (Mac Safari, 2026-11-05); the terrain's chunks had cost ~200 MB the same way. So on that profile nothing
// is drawn indexed: whatever reaches the renderer with an index buffer is written out flat the first time it is drawn.

const flatStats = { geometries: 0, kept: 0, bytes: 0 };
/** What flattenDraws has done so far: { geometries (written out flat), kept (left indexed), bytes (of flat data) } */
export const flatDrawStats = () => ({ ...flatStats });

const bytesOfGeometry = (g) => [...Object.values(g.attributes), g.index].reduce((s, a) => s + (a?.array?.byteLength || 0), 0);

function flattenable(geometry) {
  if (!geometry.index?.array?.length) return false; // (released already: nothing to read)
  for (const a of Object.values(geometry.attributes)) {
    if (a.isInstancedBufferAttribute) continue;
    // (an attribute updated later would update the old geometry, not its flat copy; one released has nothing to read)
    if (a.usage !== THREE.StaticDrawUsage || !a.array?.length) return false;
  }
  return true;
}

/**
 * Makes `renderer` draw everything without index buffers: a geometry with one is replaced, the first time it is drawn,
 * by flatGeometry() of it, once however many objects share it (so nothing indexed is ever uploaded). Left as it is: a
 * geometry with an attribute that is updated (not StaticDrawUsage) or released already. Every draw goes through
 * renderer.renderObject (the shadow passes', the custom render functions'), so that is what is wrapped. To be called
 * once the renderer is initialised, before anything is drawn.
 * (Wrappers of it name every argument: a rest parameter is an array a draw, thousands of them a frame.)
 */
export function flattenDraws(renderer) {
  const flatOf = new WeakMap(); // geometry -> its flat copy, or null for one left as it is
  const sharedAttributes = new WeakMap(); // index -> attribute -> its written-out copy (flatGeometry)
  const draw = renderer.renderObject;
  renderer.renderObject = function (object, scene, camera, geometry, material, group, lightsNode, clippingContext, passId) {
    if (geometry?.index) {
      let flat = flatOf.get(geometry);
      if (flat === undefined && geometry.userData.unfinished) return draw.call(this, object, scene, camera, geometry, material, group, lightsNode, clippingContext, passId); // (filled once more soon: js/character/baked.js refilled())
      if (flat === undefined) {
        flat = flattenable(geometry) ? flatGeometry(geometry, sharedAttributes) : null;
        if (flat) { flatStats.geometries++; flatStats.bytes += bytesOfGeometry(flat); } else flatStats.kept++;
        flatOf.set(geometry, flat);
      }
      if (flat) {
        if (object.geometry === geometry) object.geometry = flat;
        geometry = flat;
      }
    }
    return draw.call(this, object, scene, camera, geometry, material, group, lightsNode, clippingContext, passId);
  };
}

const farStats = { attributes: 0, textures: 0, bytes: 0 };
/** What dropFarGeometry() has let go so far: { attributes, textures, bytes } */
export const farGeometryStats = () => ({ ...farStats });
/** m from `eye` to the sphere `s` under the matrix `m` (its elements) */
function gapTo(s, m, eye) {
  const { x, y, z } = s.center, size = Math.max(Math.hypot(m[0], m[1], m[2]), Math.hypot(m[4], m[5], m[6]), Math.hypot(m[8], m[9], m[10]));
  return Math.hypot(m[0] * x + m[4] * y + m[8] * z + m[12] - eye.x, m[1] * x + m[5] * y + m[9] * z + m[13] - eye.y, m[2] * x + m[6] * y + m[10] * z + m[14] - eye.z) - s.radius * size;
}
/**
 * three.js keeps the vertex data of everything once drawn on the GPU for good: a phone that had been round the valley held
 * twice what the place it stood at needs (the Tour de Suisse's village alone 15 MB, the golf course, the Flow Trail ...), and iOS
 * ends the page by that. Returns sweep(scene, camera, now): what has not been drawn for `after` s and lies more than `beyond` m
 * from the camera gives its buffers back, as long as JavaScript still has the data; the next draw uploads them again. Near things
 * stay, or every turn on the spot would upload half the street. A drawn picture goes along with them where its material names
 * it in userData.drawn (a texture whose canvas stays: the Tour's signs alone 10 MB). To be called once the renderer is initialised.
 */
export function dropFarGeometry(renderer, { after = 20, beyond = 400, clock = () => performance.now() / 1000 } = {}) {
  const drawn = new WeakMap(), draw = renderer.renderObject; // geometry -> when it was drawn last (s)
  let time = clock();
  renderer.renderObject = function (object, scene, camera, geometry, material, group, lightsNode, clippingContext, passId) {
    if (drawn.get(object.geometry) !== time) drawn.set(object.geometry, time);
    const out = draw.call(this, object, scene, camera, geometry, material, group, lightsNode, clippingContext, passId);
    if (object.geometry !== geometry) drawn.set(object.geometry, time); // (its flat copy from now on: flattenDraws)
    return out;
  };
  return (scene, camera) => {
    time = clock();
    const attributes = renderer._attributes, keep = new Set(), far = new Set(), pictures = new Set(); let bytes = 0;
    if (!attributes) return 0;
    const own = (g) => (g.index ? [...Object.values(g.attributes), g.index] : Object.values(g.attributes));
    scene.traverse((o) => {
      const g = o.geometry, at = g && drawn.get(g);
      if (at === undefined) return;
      const s = o.boundingSphere || g.boundingSphere; // (an instanced mesh's: all of its instances)
      const near = !s || time - at < after || gapTo(s, o.matrixWorld.elements, camera.position) < beyond;
      const picture = o.material?.userData?.drawn;
      if (near) { for (const a of own(g)) keep.add(a); if (picture) keep.add(picture); } else { far.add(g); if (picture) pictures.add(picture); }
    });
    for (const g of far) for (const a of own(g)) {
      if (!a.isBufferAttribute || !a.array?.length || keep.has(a) || !attributes.has(a)) continue;
      attributes.delete(a); bytes += a.array.byteLength; farStats.attributes++;
    }
    for (const t of pictures) {
      if (keep.has(t) || !renderer._textures?.has(t)) continue;
      t.dispose(); t.needsUpdate = true; // (a new version: what draws it next asks for it again)
      bytes += t.image.width * t.image.height * 4; farStats.textures++;
    }
    farStats.bytes += bytes;
    return bytes;
  };
}

/** `attribute` (float, 3 a vertex) as normalized signed bytes; the same object for an attribute already quantized */
function quantizedNormal(attribute) {
  const src = attribute.array, dst = new Int8Array(src.length);
  for (let i = 0; i < src.length; i++) dst[i] = Math.round(Math.max(-1, Math.min(1, src[i])) * 127);
  return new THREE.BufferAttribute(dst, 3, true);
}

/**
 * Whether `material` never reads the texture coordinates: it says so itself (userData.noUv: its nodes go by the place in the world),
 * or it is a plain one without a picture and without a node of its own. 18 MB of them lay in JavaScript on a phone for nothing.
 */
export function ignoresUv(material) {
  if (material?.userData?.noUv) return true;
  if (!material?.isMeshStandardNodeMaterial) return false;
  for (const key in material) { const v = material[key]; if (v && (v.isTexture || (v.isNode && key !== 'envNode'))) return false; }
  return true;
}

/**
 * Compacts the static meshes' vertex data under `roots` (indexGeometry, 8-bit normals), before anything is uploaded.
 * `index: false`: the non-indexed geometries stay as they are and only the normals shrink (the flat-draws profile: an
 * index would be written out again at the first draw, flattenDraws; what is indexed already stays so until then, a third
 * of the corners in JavaScript for all the camera never reaches). `flat`: the index buffers are written out now instead
 * (flatGeometry), rather than at the first draw. Leaves alone what may be read or rewritten on the CPU later:
 * instanced meshes and their shared bases, skinned and morphed meshes, lines and points, attributes that are updated
 * (not StaticDrawUsage) and objects with userData.keepCpu; `skip(object)` excludes whole subtrees.
 * Returns { geometries, before, after } (bytes).
 */
export function compactStaticGeometry(roots, { skip = () => false, flat = false, index = true } = {}) {
  const stats = { geometries: 0, before: 0, after: 0 };
  const users = new Map(); // attribute -> geometries using it
  const meshes = [], pictured = new Set(); // (the geometries some material reads the texture coordinates of)
  const blocked = new Set(); // geometries some other kind of object draws as well
  const visit = (o) => {
    if (o.userData?.keepCpu || skip(o)) return;
    if (o.geometry && !(o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !o.isBatchedMesh && !o.morphTargetInfluences)) blocked.add(o.geometry);
    if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !o.isBatchedMesh && !o.morphTargetInfluences && o.geometry?.isBufferGeometry) {
      meshes.push(o);
      if (Array.isArray(o.material) ? !o.material.every(ignoresUv) : !ignoresUv(o.material)) pictured.add(o.geometry);
      for (const a of Object.values(o.geometry.attributes)) {
        if (!users.has(a)) users.set(a, new Set());
        users.get(a).add(o.geometry);
      }
    }
    for (const c of o.children) visit(c);
  };
  for (const r of roots) if (r) visit(r);
  // (geometries also used by an instanced mesh or anything else outside are found by their attributes' other users)
  const bytesOf = (g) => [...Object.values(g.attributes), g.index].reduce((s, a) => s + (a?.array?.byteLength || 0), 0);
  const done = new Map(); // old geometry -> new
  const normals = new Map(); // old normal attribute -> quantized
  for (const mesh of meshes) {
    const g = mesh.geometry;
    if (done.has(g)) { mesh.geometry = done.get(g); continue; }
    if (blocked.has(g)) continue;
    const attrs = Object.values(g.attributes);
    if (g.userData.unfinished || attrs.some((a) => a.usage !== THREE.StaticDrawUsage || !a.array?.length)) continue;
    const before = bytesOf(g);
    if (g.attributes.uv && !pictured.has(g)) g.deleteAttribute('uv');
    let out = g;
    if (flat) { if (g.index) out = flatGeometry(g); } // (disposes g, which nothing has uploaded yet)
    else if (index && attrs.every((a) => (users.get(a)?.size ?? 1) === 1)) out = indexGeometry(g) || g;
    const nor = out.attributes.normal;
    if (nor && nor.itemSize === 3 && nor.array instanceof Float32Array && !nor.isInterleavedBufferAttribute) {
      // (an attribute shared by several geometries is quantized once, for all of them)
      const shared = out === g ? nor : null;
      let q = shared && normals.get(shared);
      if (!q) { q = quantizedNormal(nor); if (shared) normals.set(shared, q); }
      if (out === g && (users.get(nor)?.size ?? 1) > 1) for (const other of users.get(nor)) other.setAttribute('normal', q);
      else out.setAttribute('normal', q);
    }
    if (out !== g) { done.set(g, out); mesh.geometry = out; if (!flat) g.dispose(); }
    const after = bytesOf(out);
    if (after !== before) { stats.geometries++; stats.before += before; stats.after += after; }
  }
  return stats;
}
