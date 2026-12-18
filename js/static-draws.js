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
// Uniforms: those shared by a render (camera, lights, shadow matrices) are refreshed every frame through one object
// per set of them; an object's own (colours, the season, the night's windows) in turn, all within REFRESH_FRAMES frames,
// or at once after refreshAll() (a jump of the clock).

export const STATIC_CELL = 250; // m
const REFRESH_FRAMES = 16;
const SCAN_OBJECTS = 1200; // scene objects looked at per frame for new static meshes
const RECORD_CELLS = 8; // cells that may take in new meshes per frame
const SETTLE_FRAMES = 20; // a mesh stands unchanged this long before it is taken in

const proto = THREE.Object3D.prototype;

/** Whether a mesh can be recorded: opaque, plain or with instances that never move, nothing hooked into its drawing */
export function staticEligible(o) {
  const m = o.material, g = o.geometry;
  return o.isMesh === true && !o.isSkinnedMesh && !o.isBatchedMesh && !o.morphTargetInfluences && o.children.length === 0 &&
    !!g?.attributes?.position && !!m && !Array.isArray(m) && m.visible && !m.transparent && !(m.transmission > 0) && !m.transmissionNode && !m.backdropNode &&
    o.renderOrder === 0 && o.frustumCulled && o.onBeforeRender === proto.onBeforeRender && o.onAfterRender === proto.onAfterRender &&
    o.onBeforeShadow === proto.onBeforeShadow && o.userData.dynamic !== true && !g.indirect &&
    !(o.isInstancedMesh && (o.morphTexture || Object.values(g.attributes).some((a) => a.usage === THREE.DynamicDrawUsage)));
}

/**
 * The cell a mesh belongs to: by its place, its layers and whether it casts shadows (a cascade skips the rest whole).
 * A large mesh (`radius`) goes into cells of its own size, twice the last each time: among the small ones it would have
 * its whole neighbourhood drawn wherever it shows
 */
export function staticCellKey(x, z, radius, layers, castShadow, cell = STATIC_CELL) {
  let size = cell;
  while (radius > size) size *= 2;
  return `${size}:${Math.floor(x / size)},${Math.floor(z / size)},${layers},${castShadow ? 1 : 0}`;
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
  const entries = new Map(); // mesh -> { mesh, geometry, material, version, start, count, cell }
  const cells = new Map(); // key -> { key, group, meshes: Set, sphere, dirty, cast, layers }
  const candidates = new Map(); // mesh -> { geometry, material, since }
  const texturesOf = new WeakMap(); // texture -> Set(cell)
  const stats = { recorded: 0, replayed: 0, cellsDrawn: 0, refreshed: 0 };
  let width = 0, height = 0;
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
  const judge = (c) => { c.hidden = !!horizon?.hides(c.box); };
  const bound = (c) => {
    c.sphere.makeEmpty(); c.box.makeEmpty();
    for (const mesh of c.meshes) { c.sphere.union(worldSphere(mesh, _sphere)); c.box.union(worldBox(mesh, _box)); }
    judge(c);
  };

  const take = (mesh) => {
    worldSphere(mesh, _sphere);
    if (!(_sphere.radius >= 0) || !Number.isFinite(_sphere.center.x + _sphere.center.z + _sphere.radius)) return null;
    const key = staticCellKey(_sphere.center.x, _sphere.center.z, _sphere.radius, mesh.layers.mask, mesh.castShadow, cell);
    let c = cells.get(key);
    if (!c) {
      const group = new THREE.BundleGroup();
      group.name = `StaticDraws ${key}`;
      c = { key, group, meshes: new Set(), sphere: new THREE.Sphere(), box: new THREE.Box3(), hidden: false, cast: mesh.castShadow, layers: mesh.layers.mask };
      c.sphere.makeEmpty();
      group.staticCell = c;
      cells.set(key, c);
    }
    c.meshes.add(mesh);
    c.sphere.union(_sphere);
    c.box.union(worldBox(mesh, _box));
    judge(c);
    entries.set(mesh, {
      mesh, geometry: mesh.geometry, material: mesh.material, version: mesh.material.version,
      start: mesh.geometry.drawRange.start, count: mesh.geometry.drawRange.count, instances: mesh.count, cast: mesh.castShadow, cell: c
    });
    mesh.recorded = true;
    touch(c);
    return c;
  };
  const giveBack = (e) => {
    const c = e.cell;
    e.mesh.recorded = false;
    entries.delete(e.mesh);
    c.meshes.delete(e.mesh);
    if (!c.meshes.size) { cells.delete(c.key); c.gone = true; } else { c.loose = true; touch(c); }
  };

  // What was recorded still holds? (a few property reads a mesh: ~0.1 ms for 2000)
  const changed = (e) => {
    const { mesh, geometry } = e;
    return mesh.geometry !== geometry || mesh.material !== e.material || e.material.version !== e.version || mesh.count !== e.instances ||
      geometry.drawRange.start !== e.start || geometry.drawRange.count !== e.count || mesh.castShadow !== e.cast || !shownIn(scene, mesh);
  };

  // The walk for new meshes, SCAN_OBJECTS a frame
  function* walker() {
    for (const root of [...scene.children]) {
      if (!isStaticRoot(root)) continue;
      const stack = [root];
      while (stack.length) {
        const o = stack.pop();
        yield;
        if (!o.visible || o.name === 'Trees') continue; // (the forest repacks its instances, js/trees.js)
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
    const open = new Set();
    for (const [mesh, seen] of candidates) {
      if (frame - seen.since < SETTLE_FRAMES) continue;
      candidates.delete(mesh);
      if (mesh.geometry !== seen.geometry || mesh.material !== seen.material || !shownIn(scene, mesh) || !staticEligible(mesh)) continue;
      const c = take(mesh);
      if (c) open.add(c);
      if (open.size >= RECORD_CELLS) break;
    }
  };

  // --- the renderer's side -------------------------------------------------------------------------------------------
  const project = renderer._projectObject, replay = renderer._renderBundle, replayAll = renderer._renderBundles, renderScene = renderer._renderScene;
  const { backend } = renderer;

  renderer._projectObject = function (object, camera, groupOrder, renderList, clippingContext) {
    if (running && (object.recorded === true || (object.behindRelief === true && !camera.isOrthographicCamera))) return;
    project.call(this, object, camera, groupOrder, renderList, clippingContext);
    if (!running || object !== scene || camera.isArrayCamera) return;
    const shadow = scene.overrideMaterial?.isShadowPassMaterial === true;
    if (scene.overrideMaterial && !shadow) return;
    _frustum.setFromProjectionMatrix(_matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth);
    for (const c of cells.values()) {
      if ((shadow ? !c.cast : c.hidden) || (c.layers & camera.layers.mask) === 0 || !_frustum.intersectsSphere(c.sphere)) continue;
      renderList.pushBundle({ bundleGroup: c.group, camera, renderList: null, clippingContext });
    }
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

    if (!this._bundleNeedsUpdate(bundleGroup, data)) {
      const { renderObjects, groups } = data;
      const all = frame < refreshUntil;
      const slot = frame % REFRESH_FRAMES;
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
      for (const e of entries.values()) if (changed(e)) giveBack(e);
      for (const c of cells.values()) if (c.loose) { c.loose = false; bound(c); }
      scan();
    },
    info: () => ({ meshes: entries.size, cells: cells.size, hidden: [...cells.values()].filter((c) => c.hidden).length, behind: [...watched.keys()].filter((m) => m.behindRelief).length, waiting: candidates.size, ...stats })
  };
}
