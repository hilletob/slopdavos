import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';

test('the bounds are three.js\' own to the last bit', async () => {
  const sphere = THREE.BufferGeometry.prototype.computeBoundingSphere, box = THREE.Box3.prototype.setFromBufferAttribute;
  const make = (Type, n, scale, normalized = false) => {
    const a = new Type(n * 3);
    for (let i = 0; i < a.length; i++) a[i] = Math.sin(i * 12.9898 + n) * scale;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(a, 3, normalized));
    return g;
  };
  const cases = [[Float32Array, 1, 3], [Float32Array, 300, 9000], [Float32Array, 977, 0.01], [Int16Array, 90, 30000], [Int8Array, 60, 127, true], [Float32Array, 0, 1]];
  const bounds = () => cases.map((c) => {
    const g = make(...c);
    g.computeBoundingBox(); g.computeBoundingSphere();
    return [g.boundingBox.min.toArray(), g.boundingBox.max.toArray(), g.boundingSphere.center.toArray(), g.boundingSphere.radius];
  });
  const theirs = bounds();
  await import('../js/fast-bounds.js');
  assert.notEqual(THREE.BufferGeometry.prototype.computeBoundingSphere, sphere);
  assert.notEqual(THREE.Box3.prototype.setFromBufferAttribute, box);
  assert.deepStrictEqual(bounds(), theirs);
});
