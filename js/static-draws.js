import * as THREE from 'three/webgpu';

// js/static-draws.js
// The static town recorded once and replayed (desktop profile on WebGPU, js/quality.js staticDraws). three.js spends
// ~12 us of JavaScript on every draw of every pass (walk the scene, cull, refresh uniforms, encode), whether the thing
// ever changes or not: ~1650 draws were ~20 of the 25 ms a frame took, with the GPU waiting. What stands still goes
// into cells here, and a cell's draws into a GPURenderBundle per camera (the view, each shadow cascade): a frame then
// tests ~100 cells against the frustum and hands their bundles to the GPU.
//
// The scene graph stays as it is (names, parents, streaming, raycasts): a mesh taken in is only flagged `recorded`,
// which the renderer's walk skips, and given back the moment anything about it changes (hidden, removed, another
// geometry or material). What a mesh needs to qualify: staticEligible().
//
// What moves must not be under one of the recorded roots without saying so: instances by their buffer's DynamicDrawUsage
// (js/main.js), a mesh by userData.dynamic. One that forgets is found out (moved) and drawn the usual way again.
//
// Uniforms: those shared by a render (camera, lights, shadow matrices) are refreshed every frame through one object
// per set of them; an object's own (colours, the season, the night's windows) in turn, all within REFRESH_FRAMES frames,
// or at once after refreshAll() (a jump of the clock).

export const STATIC_CELL = 250; // m
const REFRESH_FRAMES = 24;
const SCAN_OBJECTS = 1200; // scene objects looked at per frame for new static meshes
const RECORD_CELLS = 8; // cells that may take in new meshes per frame
const TAKE_MESHES = 100; // and meshes at most
const CHECK_FRAMES = 4; // whether what was recorded still holds is asked of each mesh once in this many frames
const MOVED_FRAMES = 8; // what is recorded is looked over for having moved once in this many frames
const SETTLE_FRAMES = 20; // a mesh stands unchanged this long before it is taken in

const proto = THREE.Object3D.prototype;

/**
 * Lets one mesh draw several stretches of its index buffer, each with instances of its own, behind one another (`drawList`: [first index,
 * how many, instances, …], filled by js/character/crowd.js): prepared once by three.js, where each on its own costs it ~12 us in every
 * pass. While three.js sets it up the mesh passes for a BatchedMesh without anything in it, which binds all there is and draws
 * nothing; the draws themselves follow here. WebGPU only (instanceIndex counts on over the stretches there).
 */
export const manyDraws = { on: false };
export function allowManyDraws(renderer) {
  const { backend } = renderer, draw = backend?._draw;
  if (backend?.isWebGPUBackend !== true || typeof draw !== 'function') return;
  backend._draw = function (renderObject, ...rest) {
    const { object } = renderObject;
    const { drawList } = object;
    if (drawList === undefined) { draw.call(this, renderObject, ...rest); return; }
    object.isBatchedMesh = true; object._multiDrawCount = 0;
    try { draw.call(this, renderObject, ...rest); } finally { object.isBatchedMesh = false; }
    const info = rest[0], pass = rest[6];
    for (let i = 0, first = 0; i < drawList.length; i += 3) {
      pass.drawIndexed(drawList[i + 1], drawList[i + 2], drawList[i], 0, first);
      info.update(object, drawList[i + 1], drawList[i + 2]);
      first += drawList[i + 2];
    }
  };
  manyDraws.on = true;
}

/** Whether a plain group holds nothing but recorded meshes (`recordedKids`: how many of its children are, kept by recordStaticDraws): then
 *  nobody need look at them one by one. The ground alone has ~1500 */
const allRecorded = (o) => o.recordedKids > 0 && o.recordedKids === o.children.length && o.isMesh !== true;

/**
 * three.js' walk over the scene for a render's list, without what costs most of it: it called itself (and the frustum
 * test) for every object there is, ~15,800 of them, of which 10,000 are hidden (the trees' cells and levels, the brooks,
 * the signposts far off) and 3,000 recorded (below), three times a frame: ~5 of its 20 ms. Here a parent looks its children
 * over before it goes into them, and a shadow map's walk leaves out at once what casts none (three.js lists and sorts it,
 * then passes it over). The list is the same. Installed once per renderer, on every profile.
 * The shadow maps of a view come right after its own walk, which notes what casts: their two cascades go through that
 * list (~300 things) instead of the whole scene again. (`info.frame` and the scene say whether the list is this view's)
 */
export function leanWalk(renderer) {
  const project = renderer._projectObject; // (three.js' own: it draws a leaf, and what is no plain mesh or group)
  let shadow = false, gather = false, depth = 0;
  const casters = []; // what casts a shadow, as the view's walk met it (what a leaf holds below itself comes with it)
  let castersOf = null, castersAt = -1;
  const walk = function (object, camera, groupOrder, renderList, clippingContext) {
    if (object.visible === false || object.recorded === true) return;
    if (object.behindRelief === true && !camera.isOrthographicCamera) { if (gather && depth === 1) casters.push(object); return; }
    if (object.shadowOnly === true && !shadow) { if (gather && depth === 1) casters.push(object); return; } // (js/character/crowd.js)
    const { children } = object;
    if (object.isMesh === true || object.isSprite === true || object.isLine === true || object.isPoints === true) {
      if (gather && depth === 1 && (object.castShadow === true || children.length)) casters.push(object);
      if (!shadow || object.castShadow === true) { project.call(this, object, camera, groupOrder, renderList, clippingContext); return; } // (and its children)
    } else if (object.isLight === true || object.isLOD === true || object.isBundleGroup === true || object.isClippingGroup === true || object.isLineLoop === true) {
      if (gather && depth === 1) casters.push(object);
      project.call(this, object, camera, groupOrder, renderList, clippingContext);
      return;
    } else if (object.isGroup === true && object.layers.test(camera.layers)) groupOrder = object.renderOrder;
    for (let i = 0, l = children.length; i < l; i++) {
      const child = children[i];
      if (child.visible === true && child.recorded !== true && !allRecorded(child)) walk.call(this, child, camera, groupOrder, renderList, clippingContext);
    }
  };
  renderer._projectObject = function (object, camera, groupOrder, renderList, clippingContext) {
    if (depth === 0) {
      const over = object.isScene === true ? object.overrideMaterial : null;
      shadow = !!over && over.isShadowPassMaterial === true && this.shadowMap.type !== THREE.VSMShadowMap;
      const frame = this.info?.frame ?? -1;
      if (shadow && castersOf === object && castersAt === frame) {
        depth = 1;
        try {
          for (const o of casters) walk.call(this, o, camera, 0, renderList, clippingContext);
        } finally { depth = 0; }
        return;
      }
      gather = !shadow && !over && object.isScene === true && this.shadowMap?.enabled === true && !camera.isOrthographicCamera;
      if (gather) { casters.length = 0; castersOf = object; castersAt = frame; }
    }
    depth++; // (three.js' own comes back here with the children of what it drew)
    try { walk.call(this, object, camera, groupOrder, renderList, clippingContext); } finally { if (--depth === 0) gather = false; }
  };
}

// What is see-through is drawn in the order of its renderOrder, and within one from the farthest to the nearest. Two sorts
// of it stand still and lie on something: the signs and lettering on the walls (they write their depth), and the layers on
// the ground, one renderOrder each (the yards 1, the paint 2, the water 3). Their cells are replayed in that order too.
const LAID = new Set([1, 2, 3]);
/** The place in the drawing order of a see-through mesh that can be recorded, or null */
export const laidOrder = (o) => (o.material.transparent && (LAID.has(o.renderOrder) || (o.renderOrder === 0 && o.material.depthWrite && o.material.side !== THREE.DoubleSide)) ? o.renderOrder : null);

/** The order two see-through cells ({ order, size: of its square, z: how deep in the view }) are drawn in: on the ground the
 *  town-wide layers before the local ones, whatever the camera (the ice of the Eisbahn over the turf of its summer
 *  pitch, both of renderOrder 1, went by the distance of their middles), then from the farthest to the nearest */
export const laidFirst = (a, b) => a.order - b.order || (a.order > 0 ? b.size - a.size : 0) || b.z - a.z;

// A mesh whose onBeforeRender only picks its level of detail for the view (js/terrain.js drawLevel says so by `perView`):
// recorded too, the level looked up before each replay
const picksLevel = (o) => o.onBeforeRender.perView === true;

/** Whether a mesh can be recorded: opaque or lying on something (laidOrder), plain or with instances that never move, nothing hooked into its drawing */
export function staticEligible(o) {
  const m = o.material, g = o.geometry;
  return o.isMesh === true && o.shadersPending === undefined && !o.isSkinnedMesh && !o.isBatchedMesh && !o.morphTargetInfluences && o.children.length === 0 &&
    !!g?.attributes?.position && !!m && !Array.isArray(m) && m.visible && !(m.transmission > 0) && !m.transmissionNode && !m.backdropNode &&
    (m.transparent ? laidOrder(o) !== null : o.renderOrder === 0) && o.frustumCulled && (o.onBeforeRender === proto.onBeforeRender || (picksLevel(o) && !o.castShadow)) && o.onAfterRender === proto.onAfterRender &&
    o.onBeforeShadow === proto.onBeforeShadow && o.userData.dynamic !== true && !g.indirect &&
    !(o.isInstancedMesh && (o.morphTexture || Object.values(g.attributes).some((a) => a.usage === THREE.DynamicDrawUsage)));
}

/**
 * The cell a mesh belongs to: by its place, its layers and whether it casts shadows (a cascade skips the rest whole).
 * A large mesh (`radius`) goes into cells of its own size, twice the last each time: among the small ones it would have
 * its whole neighbourhood drawn wherever it shows. What is see-through in cells of its own, one per `order` (laidOrder); the
 * `ground` (what picks its level, drawn last of the opaque: most of it lies behind the houses) likewise
 */
export function staticCellKey(x, z, radius, layers, castShadow, cell = STATIC_CELL, order = null, ground = false) {
  let size = cell;
  while (radius > size) size *= 2;
  return `${size}:${Math.floor(x / size)},${Math.floor(z / size)},${layers},${castShadow ? 1 : 0}${order === null ? '' : `,laid ${order}`}${ground ? ',ground' : ''}`;
}

/** Whether the mesh is drawn at all: it and everything above it visible, up to `scene` */
export function shownIn(scene, o) {
  for (let p = o; p; p = p.parent) {
    if (p.visible === false) return false;
    if (p === scene) return true;
  }
  return false;
}

/**
 * Takes over the static draws of the named children of `scene` (`isStaticRoot(object)`). Call once the renderer is
 * initialised; nothing is recorded before start(). `horizon` (js/horizon.js): the cells the relief hides from the view
 * are left out of it, and so are the meshes watch(mesh, box) names. Returns { start, stop, update, watch, refreshAll, info }: update(camera
 * position) once a frame before rendering.
 */
export function recordStaticDraws(renderer, scene, { isStaticRoot, horizon = null, cell = STATIC_CELL } = {}) {
  const entries = new Map(); // mesh -> { mesh, parent, geometry, material, version, start, count, cell }
  let ordered = null; // the entries as an array, until one comes or goes
  const cells = new Map(); // key -> { key, group, meshes: Set, sphere, dirty, cast, layers }
  const candidates = new Map(); // mesh -> { geometry, material, since }
  const texturesOf = new WeakMap(); // texture -> Set(cell)
  const usersOf = new WeakMap(); // material -> Set(entry)
  const stats = { recorded: 0, replayed: 0, cellsDrawn: 0, refreshed: 0 };
  let width = 0, height = 0, turns = 0;
  let running = false, frame = 0, refreshUntil = 0, walk = null;
  const watched = new Map(); // mesh -> its box (watch)
  const _box = new THREE.Box3(), _sphere = new THREE.Sphere(), _own = new THREE.Sphere(), _size = new THREE.Vector2(), _matrix = new THREE.Matrix4(), _frustum = new THREE.Frustum();

  const touch = (c) => { c.group.needsUpdate = true; };
  const touchAll = () => { for (const c of cells.values()) touch(c); };

  const worldSphere = (mesh, target) => {
    if (mesh.isInstancedMesh) {
      if (!mesh.boundingSphere) mesh.computeBoundingSphere();
      target.copy(mesh.boundingSphere);
    } else {
      if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
      target.copy(mesh.geometry.boundingSphere);
    }
    return target.applyMatrix4(mesh.matrixWorld);
  };
  const worldBox = (mesh, target) => {
    const own = mesh.isInstancedMesh ? mesh : mesh.geometry, { position } = mesh.geometry.attributes;
    // (its vertices may have left JavaScript since the upload: the sphere's box then)
    if (!own.boundingBox && !(position.array?.length >= position.count * position.itemSize)) return worldSphere(mesh, _own).getBoundingBox(target);
    if (!own.boundingBox) own.computeBoundingBox();
    return target.copy(own.boundingBox).applyMatrix4(mesh.matrixWorld);
  };
  const judge = (c) => { const was = c.hidden; c.hidden = !!horizon?.hides(c.box); if (c.hidden !== was) resort = true; };
  const bound = (c) => {
    c.sphere.makeEmpty(); c.box.makeEmpty();
    for (const mesh of c.meshes) { c.sphere.union(worldSphere(mesh, _sphere)); c.box.union(worldBox(mesh, _box)); }
    judge(c);
  };

  const keyOf = (mesh) => {
    worldSphere(mesh, _sphere);
    if (!(_sphere.radius >= 0) || !Number.isFinite(_sphere.center.x + _sphere.center.z + _sphere.radius)) return null;
    return staticCellKey(_sphere.center.x, _sphere.center.z, _sphere.radius, mesh.layers.mask, mesh.castShadow, cell, laidOrder(mesh), picksLevel(mesh));
  };
  const take = (mesh) => {
    const key = keyOf(mesh);
    if (key === null) return null;
    const at = mesh.matrixWorld.elements, order = laidOrder(mesh), ground = picksLevel(mesh);
    let c = cells.get(key);
    if (!c) {
      const group = new THREE.BundleGroup();
      group.name = `StaticDraws ${key}`;
      c = { key, group, meshes: new Set(), sphere: new THREE.Sphere(), box: new THREE.Box3(), hidden: false, cast: mesh.castShadow, layers: mesh.layers.mask, order, ground, size: parseInt(key, 10), turn: turns++ };
      c.sphere.makeEmpty();
      group.staticCell = c;
      cells.set(key, c);
      resort = true;
    }
    c.meshes.add(mesh);
    c.sphere.union(_sphere);
    c.box.union(worldBox(mesh, _box));
    judge(c);
    const e = {
      mesh, parent: mesh.parent, geometry: mesh.geometry, material: mesh.material, version: mesh.material.version,
      start: mesh.geometry.drawRange.start, count: mesh.geometry.drawRange.count, instances: mesh.count, cast: mesh.castShadow, levels: ground, cell: c,
      placed: mesh.instanceMatrix?.version, x: at[12], y: at[13], z: at[14], turnX: at[0], turnZ: at[2]
    };
    entries.set(mesh, e);
    ordered = null;
    e.parent.recordedKids = (e.parent.recordedKids || 0) + 1;
    // (its buffers gone, its bundle must not be replayed once more: at once, not when its turn comes)
    e.gone = () => { if (entries.get(mesh) === e) giveBack(e); };
    mesh.geometry.addEventListener('dispose', e.gone);
    let users = usersOf.get(mesh.material);
    if (!users) {
      usersOf.set(mesh.material, (users = new Set()));
      mesh.material.addEventListener('dispose', () => { for (const user of [...users]) user.gone(); });
    }
    users.add(e);
    mesh.recorded = true;
    touch(c);
    return c;
  };
  // Moved after all, though nobody said so (userData.dynamic, a DynamicDrawUsage of its instances): given back, and after
  // the third time never taken again. (Its recorded draw would only follow every REFRESH_FRAMES frames)
  const MOVES = 3;
  const moves = new WeakMap(); // mesh -> how often
  const moved = (e) => {
    const { mesh } = e, m = mesh.matrixWorld.elements;
    return mesh.instanceMatrix?.version !== e.placed || m[12] !== e.x || m[14] !== e.z || m[13] !== e.y || m[0] !== e.turnX || m[2] !== e.turnZ;
  };
  const giveBack = (e) => {
    const c = e.cell;
    e.mesh.recorded = false;
    e.parent.recordedKids--;
    ordered = null;
    e.geometry.removeEventListener('dispose', e.gone);
    usersOf.get(e.material)?.delete(e);
    entries.delete(e.mesh);
    c.meshes.delete(e.mesh);
    if (!c.meshes.size) { cells.delete(c.key); c.gone = true; resort = true; } else { c.loose = true; touch(c); }
  };

  // What was recorded still holds? (a few property reads a mesh: ~0.1 ms for 2000)
  // (whether what a mesh hangs under is shown, once a frame for all that hang there: a few hundred parents for 4500 meshes)
  const parentsShown = new Map();
  const shown = (mesh) => {
    if (mesh.visible === false || !mesh.parent) return false;
    let is = parentsShown.get(mesh.parent);
    if (is === undefined) parentsShown.set(mesh.parent, (is = shownIn(scene, mesh.parent)));
    return is;
  };
  const changed = (e) => {
    const { mesh, geometry } = e;
    return mesh.geometry !== geometry || mesh.parent !== e.parent || mesh.material !== e.material || e.material.version !== e.version || mesh.count !== e.instances ||
      (!e.levels && (geometry.drawRange.start !== e.start || geometry.drawRange.count !== e.count)) || mesh.castShadow !== e.cast || !shown(mesh);
  };

  // The walk for new meshes, SCAN_OBJECTS a frame
  function* walker() {
    for (const root of [...scene.children]) {
      if (!isStaticRoot(root)) continue;
      const stack = [root];
      while (stack.length) {
        const o = stack.pop();
        yield;
        // (the forest repacks its instances, js/trees.js; a LOD shows and hides its levels in every pass by its camera)
        if (!o.visible || o.name === 'Trees' || o.isLOD) continue;
        for (const child of o.children) stack.push(child);
        if (o.recorded || !staticEligible(o)) continue;
        const was = candidates.get(o);
        if (!was || was.geometry !== o.geometry || was.material !== o.material) candidates.set(o, { geometry: o.geometry, material: o.material, since: frame });
      }
    }
  }
  const scan = () => {
    for (let i = 0; i < SCAN_OBJECTS; i++) {
      walk ??= walker();
      if (walk.next().done) { walk = null; break; }
    }
    // RECORD_CELLS cells, each with all that waits for it (in the scene's order the same cells were opened, and recorded
    // anew, over and over: ~20 s until a view had settled); what the relief hides records nothing and does not count
    const open = new Set();
    let taken = 0;
    for (const [mesh, seen] of candidates) {
      if (frame - seen.since < SETTLE_FRAMES) continue;
      if (seen.key !== undefined && open.size >= RECORD_CELLS && !open.has(seen.key) && !cells.get(seen.key)?.hidden) continue;
      if (mesh.geometry !== seen.geometry || mesh.material !== seen.material || !shownIn(scene, mesh) || !staticEligible(mesh)) { candidates.delete(mesh); continue; }
      seen.key = keyOf(mesh);
      if (seen.key === null) { candidates.delete(mesh); continue; }
      if (open.size >= RECORD_CELLS && !open.has(seen.key) && !cells.get(seen.key)?.hidden) continue;
      candidates.delete(mesh);
      const c = take(mesh);
      if (c && !c.hidden) open.add(c.key);
      if (++taken >= TAKE_MESHES) break;
    }
  };

  // --- the renderer's side -------------------------------------------------------------------------------------------
  const project = renderer._projectObject, replay = renderer._renderBundle, replayAll = renderer._renderBundles, renderScene = renderer._renderScene, transparents = renderer._renderTransparents;
  const { backend } = renderer;

  let casting = [], inView = [], sorted = -1, resort = true; // the cells that cast shadows, and those the relief leaves in view
  let laid = []; // the see-through cells of the view being drawn, in their order
  const NOTHING = { groupOrder: 0, renderOrder: Infinity, z: 0 }; // (three.js leaves its see-through list out when it is empty)
  renderer._projectObject = function (object, camera, groupOrder, renderList, clippingContext) {
    project.call(this, object, camera, groupOrder, renderList, clippingContext);
    if (object !== scene) return;
    if (scene.overrideMaterial === null) laid = [];
    if (!running || camera.isArrayCamera) return;
    const shadow = scene.overrideMaterial?.isShadowPassMaterial === true;
    if (scene.overrideMaterial && !shadow) return;
    _frustum.setFromProjectionMatrix(_matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth);
    const ground = [];
    if (sorted !== cells.size || resort) { resort = false; sorted = cells.size; casting = []; inView = []; for (const c of cells.values()) { if (c.cast) casting.push(c); if (!c.hidden) inView.push(c); } }
    for (const c of shadow ? casting : inView) {
      if ((c.layers & camera.layers.mask) === 0 || !_frustum.intersectsSphere(c.sphere)) continue;
      const bundle = { bundleGroup: c.group, camera, renderList: null, clippingContext };
      if (c.ground) { ground.push(bundle); continue; }
      if (c.order === null || shadow) { renderList.pushBundle(bundle); continue; }
      const { center } = c.sphere, e = _matrix.elements;
      bundle.order = c.order; bundle.size = c.size;
      bundle.z = (e[2] * center.x + e[6] * center.y + e[10] * center.z + e[14]) / (e[3] * center.x + e[7] * center.y + e[11] * center.z + e[15]);
      laid.push(bundle);
    }
    for (const bundle of ground) renderList.pushBundle(bundle);
    if (shadow || !laid.length) return;
    laid.sort(laidFirst);
    if (!renderList.transparent.length) renderList.transparent.push(NOTHING);
  };

  // (a shadow map renders from within the first lit object's update: were that object just being recorded, three.js
  // would write the shadow's objects into its bundle's list)
  renderer._renderScene = function (...args) {
    const current = this._currentRenderBundle;
    this._currentRenderBundle = null;
    try { return renderScene.apply(this, args); } finally { this._currentRenderBundle = current; }
  };

  // three.js runs a pass's bundles at its very end: whatever is transparent (panes, road markings, water) would be drawn
  // before the walls and roads behind it, and painted over. They run first here, then the rest; a pass that ran bundles
  // has lost its pipeline, bind groups and buffers, which three.js must set anew
  renderer._renderBundles = function (bundles, sceneRef, lightsNode) {
    replayAll.call(this, bundles, sceneRef, lightsNode);
    const pass = backend.get(this._currentRenderContext);
    if (!pass.currentPass?.executeBundles || !pass.renderBundles.length) return;
    pass.currentPass.executeBundles(pass.renderBundles);
    pass.renderBundles.length = 0;
    pass.currentSets = { attributes: {}, bindingGroups: [], pipeline: null, index: null };
  };

  // The see-through cells in their place among the rest of the see-through list (which comes sorted): the cells of a
  // renderOrder, then what is drawn the usual way in it
  renderer._renderTransparents = function (list, doublePass, camera, sceneRef, lightsNode) {
    if (sceneRef !== scene || !laid.length || scene.overrideMaterial) return transparents.call(this, list, doublePass, camera, sceneRef, lightsNode);
    const cells = laid;
    laid = [];
    const some = (from, to) => {
      const part = list.slice(from, to).filter((item) => item !== NOTHING);
      if (part.length) transparents.call(this, part, doublePass.filter((item) => part.includes(item)), camera, sceneRef, lightsNode);
    };
    let from = 0;
    for (let i = 0; i < cells.length;) {
      const { order } = cells[i];
      let to = from, n = i;
      while (to < list.length && (list[to].groupOrder < 0 || (list[to].groupOrder === 0 && list[to].renderOrder < order))) to++;
      some(from, to);
      while (n < cells.length && cells[n].order === order) n++;
      this._renderBundles(cells.slice(i, n), sceneRef, lightsNode);
      from = to; i = n;
    }
    some(from, list.length);
  };

  let seenRender = -1;
  const seenShared = new Set(); // the shared bind groups (camera, lights, shadow matrices) refreshed in this render
  const seenNodes = new Set(); // and the nodes updated in it
  const isShared = (bindGroup) => bindGroup.bindings.some((b) => b.groupNode?.shared === true);
  const groupsOf = (renderObject) => renderObject.getBindings().map((b) => backend.get(b).group);
  const refresh = (renderObject, camera) => {
    // (three.js keeps one render object for both shadow cascades, with the camera that drew it last)
    renderObject.camera = camera;
    renderer._nodes.updateBefore(renderObject);
    renderer._geometries.updateForRender(renderObject);
    renderer._nodes.updateForRender(renderObject);
    renderer._bindings.updateForRender(renderObject);
    renderer._nodes.updateAfter(renderObject);
    stats.refreshed++;
  };
  // Only what a shader's shared groups hold (camera, sun, clock, shadow matrices): its nodes of the frame and the render,
  // each once a render, and the groups not written yet. 315 shaders in a view of Davos Dorf: the whole refresh took 8 ms
  const perRender = new WeakMap(); // NodeBuilderState -> { before, nodes }
  const lasting = (type) => type === 'frame' || type === 'render';
  const refreshShared = (renderObject, camera, shared) => {
    renderObject.camera = camera;
    const nodes = renderer._nodes, state = renderObject.getNodeBuilderState();
    let own = perRender.get(state);
    if (!own) {
      const at = nodes.getNodeFrameForRender(renderObject);
      perRender.set(state, (own = {
        before: state.updateBeforeNodes.filter((n) => lasting(n.getUpdateBeforeType(at))),
        nodes: state.updateNodes.filter((n) => lasting(n.getUpdateType(at)))
      }));
    }
    for (const node of own.before) nodes.getNodeFrameForRender(renderObject).updateBeforeNode(node);
    const at = nodes.getNodeFrameForRender(renderObject);
    if (seenRender !== at.renderId) { seenRender = at.renderId; seenShared.clear(); seenNodes.clear(); } // (a shadow map rendered within)
    for (const node of own.nodes) {
      if (seenNodes.has(node)) continue;
      at.updateNode(node);
      if (node.updateReference(at) === node) seenNodes.add(node);
    }
    const bindings = renderObject.getBindings();
    for (const group of shared) if (!seenShared.has(group)) renderer._bindings._update(group, bindings);
    stats.refreshed++;
  };
  // Another bind group than the recorded one (a new texture): record the cell again, all of them for a shared group
  const rebound = (c, renderObject, groups) => {
    const bindings = renderObject.getBindings();
    for (let i = 0; i < bindings.length; i++) {
      if (backend.get(bindings[i]).group === groups[i]) continue;
      if (isShared(bindings[i])) touchAll(); else touch(c);
      return;
    }
  };
  const watchTextures = (c, renderObject) => {
    for (const group of renderObject.getBindings()) {
      for (const b of group.bindings) {
        const t = b.isSampledTexture ? b.texture : null;
        if (!t) continue;
        let users = texturesOf.get(t);
        if (!users) {
          texturesOf.set(t, (users = new Set()));
          // (a bundle that names a destroyed texture fails the whole frame)
          t.addEventListener('dispose', () => { for (const cellOf of users) if (!cellOf.gone) touch(cellOf); users.clear(); });
        }
        users.add(c);
      }
    }
  };

  renderer._renderBundle = function (bundle, sceneRef, lightsNode) {
    const { bundleGroup, camera, clippingContext } = bundle;
    const c = bundleGroup.staticCell;
    if (!c) return replay.call(this, bundle, sceneRef, lightsNode);
    const context = this._currentRenderContext;
    const renderBundle = this._bundles.get(bundleGroup, camera, context);
    const data = backend.get(renderBundle);
    const { nodeFrame } = this._nodes;
    if (nodeFrame.renderId !== seenRender) { seenRender = nodeFrame.renderId; seenShared.clear(); seenNodes.clear(); }
    const shadow = sceneRef.overrideMaterial !== null;
    if (c.ground) {
      for (const mesh of c.meshes) {
        const { drawRange } = mesh.geometry, e = entries.get(mesh);
        mesh.onBeforeRender(this, sceneRef, camera, mesh.geometry, mesh.material, null);
        if (drawRange.start !== e.start || drawRange.count !== e.count) { e.start = drawRange.start; e.count = drawRange.count; touch(c); }
      }
    }

    if (!this._bundleNeedsUpdate(bundleGroup, data)) {
      const { renderObjects, groups } = data;
      const all = frame < refreshUntil;
      const slot = (frame + c.turn) % REFRESH_FRAMES; // (each cell in its own turn: most hold a mesh or two)
      for (let i = 0; i < renderObjects.length; i++) {
        const renderObject = renderObjects[i];
        const first = data.shared[i].some((b) => !seenShared.has(b));
        const whole = all || (!shadow && i % REFRESH_FRAMES === slot);
        if (!first && !whole) continue;
        if (whole) refresh(renderObject, camera); else refreshShared(renderObject, camera, data.shared[i]);
        if (seenRender !== nodeFrame.renderId) { seenRender = nodeFrame.renderId; seenShared.clear(); seenNodes.clear(); } // (a shadow map rendered within)
        for (const b of data.shared[i]) seenShared.add(b);
        rebound(c, renderObject, groups[i]);
      }
      stats.replayed += renderObjects.length;
    }
    if (this._bundleNeedsUpdate(bundleGroup, data)) {
      const version = bundleGroup.version;
      data.renderObjects = [];
      backend.beginBundle(context);
      this._currentRenderBundle = renderBundle;
      try {
        // (one material after the other: fewer pipeline and bind group changes within the bundle)
        const meshes = [...c.meshes].sort((a, b) => a.material.id - b.material.id || a.geometry.id - b.geometry.id);
        for (const mesh of meshes) this._currentRenderObjectFunction(mesh, sceneRef, camera, mesh.geometry, mesh.material, null, lightsNode, clippingContext, null);
      } finally {
        this._currentRenderBundle = null;
        backend.finishBundle(context, renderBundle);
      }
      data.version = version;
      data.shared = data.renderObjects.map((r) => r.getBindings().filter(isShared));
      data.groups = data.renderObjects.map(groupsOf);
      for (const renderObject of data.renderObjects) watchTextures(c, renderObject);
      // (a pipeline still compiling leaves its object out: again next frame)
      if (data.renderObjects.some((r) => !this._pipelines.isReady(r))) touch(c);
      stats.recorded++;
    }
    stats.cellsDrawn++;
    backend.addBundle(context, renderBundle);
  };

  return {
    start() { running = true; },
    stop() { running = false; for (const e of [...entries.values()]) giveBack(e); candidates.clear(); },
    /** Every object's own uniforms within the next frame (a jump of the clock, another season) */
    refreshAll() { refreshUntil = frame + 3; },
    /** A mesh drawn the usual way that the relief may hide too (`box`: its world box) */
    watch(mesh, box) { if (horizon) watched.set(mesh, box); },
    update(position) {
      if (!running) return;
      if (horizon?.update(position.x, position.y, position.z)) {
        for (const c of cells.values()) judge(c);
        for (const [mesh, box] of watched) mesh.behindRelief = horizon.hides(box);
      }
      // (a larger picture: the lights' grid gets new buffers, and a bundle that names the old ones loses the whole frame)
      renderer.getDrawingBufferSize(_size);
      if (_size.x !== width || _size.y !== height) { width = _size.x; height = _size.y; touchAll(); }
      frame++;
      for (const k of Object.keys(stats)) stats[k] = 0;
      parentsShown.clear();
      const list = ordered ??= [...entries.values()];
      for (let turn = (CHECK_FRAMES - (frame % CHECK_FRAMES)) % CHECK_FRAMES; turn < list.length; turn += CHECK_FRAMES) {
        const e = list[turn], at = turn + frame;
        if (e.mesh.recorded !== true) continue; // (given back meanwhile)
        // (whether it moved after all, an exception, in turn: each within MOVED_FRAMES)
        if (at % MOVED_FRAMES === 0 && moved(e)) {
          const n = (moves.get(e.mesh) || 0) + 1;
          moves.set(e.mesh, n);
          if (n >= MOVES) e.mesh.userData.dynamic = true;
          giveBack(e);
        } else if (changed(e)) giveBack(e);
      }
      for (const c of cells.values()) if (c.loose) { c.loose = false; bound(c); }
      scan();
    },
    info: () => ({ meshes: entries.size, cells: cells.size, hidden: [...cells.values()].filter((c) => c.hidden).length, behind: [...watched.keys()].filter((m) => m.behindRelief).length, waiting: candidates.size, ...stats })
  };
}
