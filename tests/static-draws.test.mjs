import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { leanWalk, laidFirst, laidOrder, staticEligible, staticCellKey, shownIn, STATIC_CELL } from '../js/static-draws.js';
import { cutsShadow } from '../js/lighting.js';

const mesh = (material = new THREE.MeshStandardNodeMaterial()) => new THREE.Mesh(new THREE.BoxGeometry(), material);

test('only what stands still, opaque or lying on something, is recorded', () => {
  assert.equal(staticEligible(mesh()), true);
  assert.equal(staticEligible(mesh(new THREE.MeshStandardNodeMaterial({ transparent: true, depthWrite: false }))), false, 'glass: sorted every frame');
  const hooked = mesh(); hooked.onBeforeRender = () => {};
  assert.equal(staticEligible(hooked), false, 'picks its level as it is drawn');
  const moving = mesh(); moving.userData.dynamic = true;
  assert.equal(staticEligible(moving), false);
  const parent = mesh(); parent.add(mesh());
  assert.equal(staticEligible(parent), false, 'the walk must reach its children');
  const ordered = mesh(); ordered.renderOrder = 1;
  assert.equal(staticEligible(ordered), false);
});

test('a cell by place, shadow and layers; large meshes in cells of their own size', () => {
  assert.equal(staticCellKey(10, 10, 20, 1, true), staticCellKey(STATIC_CELL - 10, 40, 20, 1, true));
  assert.notEqual(staticCellKey(10, 10, 20, 1, true), staticCellKey(10, 10, 20, 1, false));
  assert.notEqual(staticCellKey(10, 10, 20, 1, true), staticCellKey(-10, 10, 20, 1, true));
  assert.notEqual(staticCellKey(10, 10, 20, 1, true), staticCellKey(10, 10, STATIC_CELL * 1.5, 1, true));
});

test('a mesh under a hidden group, or out of the scene, is not shown', () => {
  const scene = new THREE.Scene(), group = new THREE.Group(), m = mesh();
  scene.add(group); group.add(m);
  assert.equal(shownIn(scene, m), true);
  group.visible = false;
  assert.equal(shownIn(scene, m), false);
  group.visible = true; m.removeFromParent();
  assert.equal(shownIn(scene, m), false);
});

test('a shadow keeps the holes of what is cut out, and nothing else needs its colour', () => {
  assert.equal(cutsShadow(new THREE.MeshStandardNodeMaterial()), false);
  assert.equal(cutsShadow(new THREE.MeshStandardNodeMaterial({ alphaTest: 0.5 })), true);
  const leaves = new THREE.MeshStandardNodeMaterial(); leaves.maskShadowNode = {};
  assert.equal(cutsShadow(leaves), true);
});

test('see-through: the lettering on the walls and the layers on the ground are recorded, in cells of their own order', () => {
  const clear = (o = {}) => new THREE.MeshStandardNodeMaterial({ transparent: true, ...o });
  assert.equal(laidOrder(mesh()), null, 'opaque');
  assert.equal(laidOrder(mesh(clear())), 0, 'a sign writes its depth');
  assert.equal(laidOrder(mesh(clear({ side: THREE.DoubleSide }))), null);
  for (const order of [1, 2, 3]) { const m = mesh(clear({ depthWrite: false })); m.renderOrder = order; assert.equal(laidOrder(m), order); assert.equal(staticEligible(m), true); }
  const marker = mesh(clear({ depthWrite: false })); marker.renderOrder = 978;
  assert.equal(staticEligible(marker), false);
  assert.notEqual(staticCellKey(10, 10, 20, 1, false, STATIC_CELL, 1), staticCellKey(10, 10, 20, 1, false, STATIC_CELL, 2));
  assert.notEqual(staticCellKey(10, 10, 20, 1, false, STATIC_CELL, 0), staticCellKey(10, 10, 20, 1, false));
});

test('a mesh that only picks its level for the view is recorded, as long as it casts no shadow', () => {
  const m = mesh(), level = () => {}; level.perView = true;
  m.onBeforeRender = level;
  assert.equal(staticEligible(m), true);
  m.castShadow = true;
  assert.equal(staticEligible(m), false);
});

test('the lean walk lists what three.js lists, and in a shadow map only what casts one', () => {
  const scene = new THREE.Scene(), seen = [];
  const leaf = (name, parent, over = {}) => { const m = Object.assign(mesh(), { name }, over); parent.add(m); return m; };
  const group = new THREE.Group(), hidden = new THREE.Group(), lod = new THREE.LOD(), ordered = new THREE.Group();
  hidden.visible = false; ordered.renderOrder = 5; lod.name = 'lod';
  scene.add(group, hidden, lod, ordered);
  leaf('caster', group, { castShadow: true }); leaf('plain', group); leaf('off', group, { visible: false }); leaf('recorded', group, { recorded: true });
  leaf('unseen', hidden); leaf('behind', group, { behindRelief: true }); leaf('ordered', ordered);
  const parent = leaf('parent', group); leaf('child', parent, { castShadow: true });
  // three.js' own, as far as it matters here: it lists a mesh and comes back with its children
  const renderer = { shadowMap: { type: THREE.PCFShadowMap }, _projectObject(o, camera, order, list, clip) { seen.push(o.name + (order ? `@${order}` : '')); for (const c of o.children) this._projectObject(c, camera, order, list, clip); } };
  leanWalk(renderer);
  const walk = (root, camera) => { seen.length = 0; renderer._projectObject(root, camera, 0, {}, null); return [...seen]; };
  assert.deepEqual(walk(scene, new THREE.PerspectiveCamera()), ['caster', 'plain', 'parent', 'child', 'lod', 'ordered@5']);
  scene.overrideMaterial = { isShadowPassMaterial: true };
  assert.deepEqual(walk(scene, new THREE.OrthographicCamera()), ['caster', 'child', 'lod']);
  // (a pass of the post-processing after it: a quad, which casts nothing, is drawn)
  assert.deepEqual(walk(Object.assign(mesh(), { name: 'quad' }), new THREE.OrthographicCamera()), ['quad']);
});

test('the shadow maps of a view go through what its walk met: the same list, also what the relief hides from the view', () => {
  const scene = new THREE.Scene(), seen = [], looked = [];
  const leaf = (name, parent, over = {}) => { const m = Object.assign(mesh(), { name }, over); parent.add(m); return m; };
  const group = new THREE.Group(), empty = new THREE.Group(), lod = new THREE.LOD();
  lod.name = 'lod';
  scene.add(group, empty, lod);
  leaf('caster', group, { castShadow: true }); leaf('plain', group); leaf('behind', group, { behindRelief: true, castShadow: true });
  const parent = leaf('parent', group); leaf('child', parent, { castShadow: true });
  Object.defineProperty(empty, 'children', { get() { looked.push('empty'); return []; } });
  const renderer = { info: { frame: 7 }, shadowMap: { enabled: true, type: THREE.PCFShadowMap }, _projectObject(o, camera, order, list, clip) { seen.push(o.name); for (const c of o.children) this._projectObject(c, camera, order, list, clip); } };
  leanWalk(renderer);
  const walk = (camera) => { seen.length = looked.length = 0; renderer._projectObject(scene, camera, 0, {}, null); return [...seen].sort(); };
  const view = new THREE.PerspectiveCamera(), sun = new THREE.OrthographicCamera(), shadowPass = { isShadowPassMaterial: true };
  scene.overrideMaterial = shadowPass;
  const alone = walk(sun);
  scene.overrideMaterial = null;
  assert.deepEqual(walk(view), ['caster', 'child', 'lod', 'parent', 'plain']);
  scene.overrideMaterial = shadowPass;
  assert.deepEqual(walk(sun), alone, 'the first cascade');
  assert.deepEqual(walk(sun), ['behind', 'caster', 'child', 'lod'], 'and the second');
  assert.deepEqual(looked, [], 'without the rest of the scene');
  renderer.info.frame = 8;
  walk(sun);
  assert.deepEqual(looked.length > 0, true, 'another frame: the whole scene, until its view has been walked');
});

test('see-through cells: by their order, on the ground the wide layers under the local ones, then from the back to the front', () => {
  const cells = [['water', 3, 250, 0.9], ['ice', 1, 250, 0.99], ['turf', 1, 4000, 0.2], ['near sign', 0, 250, 0.5], ['far sign', 0, 1000, 0.8], ['farther yard', 1, 250, 0.995]];
  const drawn = cells.map(([name, order, size, z]) => ({ name, order, size, z })).sort(laidFirst).map((c) => c.name);
  assert.deepEqual(drawn, ['far sign', 'near sign', 'turf', 'farther yard', 'ice', 'water']);
});

test('a mesh with several stretches: three.js binds it once and draws nothing, the draws follow with their instances behind one another', async () => {
  const { allowManyDraws, manyDraws } = await import('../js/static-draws.js'), said = [], pass = { drawIndexed: (...a) => said.push(a) }, info = { update: () => {} };
  const backend = { isWebGPUBackend: true, _draw(ro) { said.push(ro.object.isBatchedMesh ? `bound ${ro.object._multiDrawCount}` : 'plain'); } };
  allowManyDraws({ backend });
  const object = { drawList: [30, 12, 2, 90, 6, 5] }, draw = (o) => backend._draw({ object: o }, info, 0, 0, 0, 0, 0, pass);
  draw(object); draw({});
  assert.deepEqual(said, ['bound 0', [12, 2, 30, 0, 0], [6, 5, 90, 0, 2], 'plain']);
  assert.equal(object.isBatchedMesh, false);
  manyDraws.on = false;
});
