import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { staticEligible, staticCellKey, shownIn, STATIC_CELL } from '../js/static-draws.js';
import { cutsShadow } from '../js/lighting.js';

const mesh = (material = new THREE.MeshStandardNodeMaterial()) => new THREE.Mesh(new THREE.BoxGeometry(), material);

test('only what stands still and is opaque is recorded', () => {
  assert.equal(staticEligible(mesh()), true);
  assert.equal(staticEligible(mesh(new THREE.MeshStandardNodeMaterial({ transparent: true }))), false, 'transparent: sorted every frame');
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
