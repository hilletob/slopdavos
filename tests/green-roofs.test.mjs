import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { GREEN_ROOFS } from '../js/green-roofs-data.js';
import { buildGreenRoofs } from '../js/green-roofs.js';
import { groundHeight } from '../js/terrain.js';

test('the lawns on the garages: one mesh, facing up, near the ground they belong to', () => {
  assert.ok(GREEN_ROOFS.length > 40);
  for (const [y, flat] of GREEN_ROOFS) {
    const g = [];
    for (let i = 0; i < flat.length; i += 2) g.push(groundHeight(flat[i], flat[i + 1]));
    assert.ok(y > Math.min(...g) && y < Math.max(...g) + 5, `${flat[0]}, ${flat[1]}: ${y} over ${Math.min(...g)} to ${Math.max(...g)}`);
  }
  const { group } = buildGreenRoofs(new THREE.Scene());
  assert.equal(group.children.length, 1);
  const p = group.children[0].geometry.attributes.position, v = [0, 1, 2].map(() => new THREE.Vector3());
  assert.ok(p.count / 3 < 1200);
  for (let i = 0; i < p.count; i += 3) {
    v.forEach((q, k) => q.fromBufferAttribute(p, i + k));
    assert.ok(new THREE.Triangle(...v).getNormal(new THREE.Vector3()).y > 0.99 || new THREE.Triangle(...v).getArea() < 1e-3);
  }
});
