import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { fallMatrix, instanceAt, knockablePosts } from '../js/post-fall.js';

const group = () => {
  const g = new THREE.Group(), geo = new THREE.BoxGeometry(0.06, 2.6, 0.06).translate(0, 1.3, 0);
  for (const xs of [[10, 40], [400]]) {
    const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial(), xs.length);
    xs.forEach((x, i) => m.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 99.7, 5)));
    g.add(m);
  }
  return g;
};

test('a post is found in whichever square of the map its instance was put', () => {
  const g = group(), at = instanceAt(g, 400, 5);
  assert.ok(at.mesh === g.children[1] && at.i === 0);
  assert.equal(instanceAt(g, 41, 5), null);
});

test('it falls about its foot, the way the vehicle goes', () => {
  const m = new THREE.Matrix4().makeTranslation(10, 99.7, 5), lies = fallMatrix(m, 0, 1, 1), top = new THREE.Vector3(0, 2.6, 0).applyMatrix4(lies), foot = new THREE.Vector3(0, 0.3, 0).applyMatrix4(lies);
  assert.ok(foot.distanceTo(new THREE.Vector3(10, 100, 5)) < 1e-6);
  assert.ok(top.z > 7.2 && Math.abs(top.x - 10) < 1e-6 && top.y > 100 && top.y < 100.3, `${top.x} ${top.y} ${top.z}`);
  const stands = new THREE.Vector3(0, 2.6, 0).applyMatrix4(fallMatrix(m, 0, 1, 0));
  assert.ok(Math.abs(stands.y - 102.3) < 1e-6);
});

test('solid while they stand: the winter trails\' only in winter, a fallen one no more', () => {
  let winter = false;
  const posts = knockablePosts(group(), [{ x: 10, z: 5 }, { x: 40, z: 5 }], { stands: () => winter });
  assert.equal(posts[0].fallen, true);
  winter = true;
  assert.equal(posts[0].fallen, false);
  posts[0].fallen = true;
  assert.ok(posts[0].fallen && !posts[1].fallen && posts[0].r > 0 && typeof posts[0].set.fall === 'function');
});
