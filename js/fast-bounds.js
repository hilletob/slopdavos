import * as THREE from 'three/webgpu';

// js/fast-bounds.js
// A geometry's bounding box and sphere, as three.js works them out but straight over the array: its own way takes every
// corner into a vector, three calls each, twice for a sphere, and at the start some thirty million corners ask, several
// times over. The same additions and comparisons in the same order, so the same numbers to the last bit
// (tests/fast-bounds.test.mjs). Morph targets, interleaved, normalized and half-float attributes go three.js' way.

const plain = (a) => a?.isBufferAttribute === true && a.itemSize === 3 && !a.normalized && !a.isInterleavedBufferAttribute && !a.isFloat16BufferAttribute && a.getX === THREE.BufferAttribute.prototype.getX;

const setFromBufferAttribute = THREE.Box3.prototype.setFromBufferAttribute;
THREE.Box3.prototype.setFromBufferAttribute = function (attribute) {
  if (!plain(attribute)) return setFromBufferAttribute.call(this, attribute);
  const a = attribute.array, n = attribute.count * 3;
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < n; i += 3) {
    const x = a[i], y = a[i + 1], z = a[i + 2];
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); z0 = Math.min(z0, z);
    x1 = Math.max(x1, x); y1 = Math.max(y1, y); z1 = Math.max(z1, z);
  }
  this.min.set(x0, y0, z0);
  this.max.set(x1, y1, z1);
  return this;
};

const computeBoundingSphere = THREE.BufferGeometry.prototype.computeBoundingSphere, box = new THREE.Box3();
THREE.BufferGeometry.prototype.computeBoundingSphere = function () {
  const position = this.attributes.position;
  if (!plain(position) || this.morphAttributes.position) { computeBoundingSphere.call(this); return; }
  if (this.boundingSphere === null) this.boundingSphere = new THREE.Sphere();
  const { center } = this.boundingSphere, a = position.array, n = position.count * 3;
  box.setFromBufferAttribute(position).getCenter(center);
  const { x, y, z } = center;
  let most = 0;
  for (let i = 0; i < n; i += 3) { const dx = x - a[i], dy = y - a[i + 1], dz = z - a[i + 2]; most = Math.max(most, dx * dx + dy * dy + dz * dz); }
  this.boundingSphere.radius = Math.sqrt(most);
  if (isNaN(this.boundingSphere.radius)) computeBoundingSphere.call(this); // (for three.js' own complaint)
};
