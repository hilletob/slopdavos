import * as THREE from 'three/webgpu';
import { msg } from './messages.js';
import { QUALITY } from './quality.js';

// js/shader-warmup.js
// Shader pre-compilation behind the loading screen (js/main.js calls it once the start view is set up). compileAsync()
// builds the node graphs in slices and has the GPU process compile the pipelines in parallel, but after every 8 ms slice
// it waits for a rendered frame, which leaves the main thread idle about half the time while nothing else animates;
// several calls side by side keep it busy (warm cache: 2.1 s instead of 4.0 s). (Rendering straight away compiled ~500
// pipelines one after another: ~25 s with a cold shader cache.)
const _sphere = new THREE.Sphere();
const PRECOMPILE_RADIUS = 600; // m (the mobile profile)
const SLOW_AFTER = 15000; // ms of compiling: with the shaders kept from the last start it is over by then
const nextTask = () => (globalThis.scheduler?.yield ? globalThis.scheduler.yield() : new Promise((resolve) => setTimeout(resolve, 0)));

export function renderEmptyFrame(renderPipeline, scene) {
  const visible = scene.visible;
  scene.visible = false;
  try {
    renderPipeline.render();
  } finally {
    scene.visible = visible;
  }
}

/**
 * Bounds the work a cold WebGPU view introduces in one frame. Already drawn objects keep drawing while new
 * geometry and shaders enter in batches. The filter runs before Three.js creates buffers for the object.
 * Offscreen environments and post-processing passes use their own scenes and run as usual.
 */
export function createWorldDrawBudget(renderer, world, shaderCount, { drawsPerFrame = 48, shadersPerFrame = 8 } = {}) {
  const draw = renderer.renderObject;
  const admitted = new WeakMap();
  const stats = { frames: 0, deferredFrames: 0, maxNewDraws: 0, maxNewShaders: 0 };
  let active = false, startShaders = 0, started = 0, deferred = 0;
  renderer.renderObject = function (object, scene, camera, geometry, material, ...rest) {
    if (!active || scene !== world) return draw.call(this, object, scene, camera, geometry, material, ...rest);
    const materials = admitted.get(object);
    const prior = materials?.get(material);
    if (prior && prior.geometry === geometry && prior.version === material.version) {
      return draw.call(this, object, scene, camera, geometry, material, ...rest);
    }
    if (started >= drawsPerFrame || shaderCount() - startShaders >= shadersPerFrame) {
      deferred++;
      return;
    }
    started++;
    draw.call(this, object, scene, camera, geometry, material, ...rest);
    const cache = materials || new WeakMap();
    if (!materials) admitted.set(object, cache);
    // The flat-draw hook may have replaced the geometry during this draw.
    cache.set(material, { geometry: object.geometry, version: material.version });
  };
  return {
    begin() {
      active = true;
      startShaders = shaderCount();
      started = deferred = 0;
    },
    end() {
      active = false;
      stats.frames++;
      if (deferred) stats.deferredFrames++;
      stats.maxNewDraws = Math.max(stats.maxNewDraws, started);
      stats.maxNewShaders = Math.max(stats.maxNewShaders, shaderCount() - startShaders);
      return deferred;
    },
    info: () => ({ ...stats })
  };
}

/**
 * Compiles the pipelines of what the start shows (everything, unless the mobile profile) before the first frame.
 * `scenePass`/`sceneMRT`: the post-processing's scene pass and its MRT (none with ?qset=skip:postfx); `status`: the loading
 * screen's line; `mark`: the start-up timings (js/main.js); `boot`: its breadcrumbs
 */
export async function precompileShaders({ renderer, renderPipeline, scene, camera, scenePass = null, sceneMRT = null, status = null, mark = () => {}, boot }) {
  // (a phone's GPU process, iOS above all, is closed when many pipelines are built at once: two at a time there)
  const COMPILE_POOL = QUALITY.mobile ? 2 : 16;
  // An empty frame first: it sets up the post-processing chain, which configures the scene pass's render target
  // (MSAA samples, depth format), so the pipelines compiled below are the very ones the scene pass asks for
  renderEmptyFrame(renderPipeline, scene);
  mark('postFX');

  // Every visible object with frustum culling off (like the warm-up frame, see the loop). Plain meshes whose
  // materials have the same nodes share a shader, so one job compiles them in turn (the first build serves the rest; side
  // by side each would build it, none finding the other's done); every instanced mesh gets a build of its own unless its
  // chunks share a pipeline. The long jobs first, or one of them runs on alone at the end.
  // The mobile profile (QUALITY.precompileAll false) only compiles what the start view shows: compileAsync() uploads
  // the vertices of every object it builds for, the whole valley's with the culling off, more than a phone takes at
  // once; the rest compiles as it comes into view.
  const culled = [];
  const jobs = [];
  const jobByNodes = new Map(), keys = new Map();
  const nodesOf = (m) => { if (!keys.has(m)) keys.set(m, m.customProgramCacheKey ? `${m.type},${m.customProgramCacheKey()}` : m); return keys.get(m); };
  const pipelines = new Set();
  camera.updateMatrixWorld();
  const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const inView = (o) => {
    if (QUALITY.precompileAll || !o.frustumCulled || o.isInstancedMesh) return true; // (instanced: their own bounds)
    const g = o.geometry;
    if (!g) return true;
    if (!g.boundingSphere) g.computeBoundingSphere();
    return frustum.intersectsSphere(_sphere.copy(g.boundingSphere).applyMatrix4(o.matrixWorld));
  };
  // (and nothing farther than PRECOMPILE_RADIUS: a few hundred metres of the start show all the town's kinds of things)
  const beyond = (o) => {
    const g = o.geometry;
    if (!g?.boundingSphere) return false;
    _sphere.copy(g.boundingSphere).applyMatrix4(o.matrixWorld);
    return _sphere.center.distanceTo(camera.position) - _sphere.radius > PRECOMPILE_RADIUS;
  };
  scene.traverseVisible((o) => {
    if ((o.isMesh || o.isLine || o.isPoints) && !inView(o)) return;
    if (!QUALITY.precompileAll && o.isMesh && !o.isInstancedMesh && o.frustumCulled && beyond(o)) return;
    if (o.frustumCulled && QUALITY.precompileAll) {
      culled.push(o);
      o.frustumCulled = false;
    }
    if (!o.isMesh && !o.isLine && !o.isPoints && !o.isSprite) return;
    // Use the first visible chunk: the original representative may be in an inactive tree cell. Shadow stand-ins
    // only draw in the shadow maps (the warm-up frame compiles those).
    if (o.userData.shadowProxy) return;
    const pipeline = o.userData.sharesPipelineWith || o;
    if (pipelines.has(pipeline)) return;
    pipelines.add(pipeline);
    if (o.isInstancedMesh || Array.isArray(o.material)) {
      jobs.push([o]);
      return;
    }
    const nodes = nodesOf(o.material);
    let job = jobByNodes.get(nodes);
    if (!job) {
      job = [];
      jobByNodes.set(nodes, job);
      jobs.push(job);
    }
    job.push(o);
  });
  jobs.sort((a, b) => b.length - a.length);

  if (scenePass) {
    renderer.setRenderTarget(scenePass.renderTarget);
    renderer.setMRT(sceneMRT);
  }
  const compile = async (object) => {
    // Each compile starts in a task of its own: compileAsync() keeps one precompilation state on the renderer,
    // which must not be mid-step for two of them in the same microtask checkpoint
    await nextTask();
    // (three.js keeps the lights' part of a shader's key per render call, and compiling is none: the key from before the
    // sun's shadows were set up stayed for the whole precompile, so that not one graph built here fitted the frames
    // after it and ~720 were built twice, 3.5 s of the loading)
    renderer.info.calls++;
    try {
      await renderer.compileAsync(object, camera, scene);
    } catch (e) {
      console.warn('[compile]', e); // the warm-up frame compiles it instead
      boot.error('compile: ' + (e?.message || String(e)));
    }
  };
  let next = 0;
  let done = 0;
  const total = jobs.reduce((n, job) => n + job.length, 0);
  const began = performance.now();
  // (the first lit one by itself: building it sets the sun's shadows up, which changes every later one's key)
  const lit = jobs.find((job) => job[0].isMesh && job[0].receiveShadow && job[0].material?.isMeshStandardNodeMaterial);
  if (lit) await compile(lit[0]);
  // (compileAsync() walks the whole scene for its lights and runs the scene's own hooks, the trees' and the brooks', for
  // every object: once is enough)
  const lights = [], hook = scene.onBeforeRender;
  scene.traverseVisible((o) => { if (o.isLight) lights.push(o); });
  scene.traverseVisible = (visit) => lights.forEach(visit);
  scene.onBeforeRender = () => {};
  const tell = () => {
    if (!status) return;
    // (a browser that has not kept these shaders yet, on a first visit or after an update, needs a minute and more for them:
    // the line counts on, or the start looks stuck)
    const share = { done: Math.floor((done / total) * 100) };
    const message = performance.now() - began < SLOW_AFTER ? msg('Preparing the graphics: {done} %', 'Die Grafik wird vorbereitet: {done} %', share)
      : msg('Preparing the graphics: {done} % · the first start takes longer', 'Die Grafik wird vorbereitet: {done} % · der erste Start dauert länger', share);
    if (status.textContent !== message) status.textContent = message;
  };
  const worker = async () => {
    while (next < jobs.length) {
      const job = jobs[next++];
      // (on the mobile profile every job is a breadcrumb: a GPU process closed mid-compile names the object it died on)
      if (QUALITY.mobile) boot.stage(`compile ${next}/${jobs.length} ${job[0].name || job[0].type} (${job[0].material?.type || ''})`);
      for (const object of job) {
        await compile(object);
        done++;
        tell();
      }
    }
  };
  try {
    await Promise.all(Array.from({ length: COMPILE_POOL }, worker));
  } finally {
    delete scene.traverseVisible; // (the prototype's again)
    scene.onBeforeRender = hook;
  }
  renderer.setMRT(null);
  renderer.setRenderTarget(null);
  for (const o of culled) o.frustumCulled = true;
}
