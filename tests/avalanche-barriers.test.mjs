import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { BARRIER_LINES, BARRIER_WALLS } from '../js/avalanche-barriers-data.js';
import { WORKS, barrierColliders, fieldGeometry, fieldMatrix, stretches } from '../js/avalanche-barriers.js';
import { groundHeight } from '../js/terrain.js';

const length = (q) => { let L = 0; for (let i = 2; i < q.length; i += 2) L += Math.hypot(q[i] - q[i - 2], q[i + 1] - q[i - 1]); return L; };

test("the survey's barriers are all there, each of a known kind", () => {
  const metres = BARRIER_LINES.reduce((a, [, ...q]) => a + length(q), 0);
  assert.ok(metres > 29000 && metres < 30000, `${metres} m`);
  for (const [kind, ...q] of BARRIER_LINES) { assert.ok(WORKS[kind]); assert.ok(q.length >= 4 && q.length % 2 === 0 && q.every(Number.isFinite)); }
  assert.ok(BARRIER_WALLS.length > 25);
});

test('fields fill their line without overlapping', () => {
  const fields = stretches([0, 0, 10, 0, 10, 12], 4, 0.6);
  assert.equal(fields.length, 5);
  assert.deepEqual(fields[0].slice(0, 2), [0, 0]);
  assert.ok(Math.hypot(fields[4][2] - 10, fields[4][3] - 12) < 1e-9);
  assert.equal(stretches([0, 0, 1, 0], 4).length, 1);
});

test('a work stands on its line, square to the slope, its top over downhill', () => {
  const ground = (x, z) => -z * 0.7, m = fieldMatrix([2, 0, -2, 0], WORKS[0], ground); // (downhill: +z, to the left going west)
  const foot = new THREE.Vector3(0, 0, 0).applyMatrix4(m), top = new THREE.Vector3(0, 3, 0.8).applyMatrix4(m), prop = new THREE.Vector3(0, 0, 2.75).applyMatrix4(m);
  assert.ok(foot.length() < 1e-9);
  assert.ok(top.z > 1.5 && top.y > 1.5);
  assert.ok(Math.abs(prop.y - ground(prop.x, prop.z)) < 1e-6);
  assert.ok(m.determinant() > 0);
  const g = fieldGeometry();
  assert.ok(g.attributes.position.count / 3 <= 100);
});

test('downhill lies to the left of nearly every line', () => {
  let right = 0;
  for (const [, ...q] of BARRIER_LINES) {
    const k = (q.length >> 2) * 2, i = Math.max(2, k), dx = q[i] - q[i - 2], dz = q[i + 1] - q[i - 1], L = Math.hypot(dx, dz) || 1, x = (q[i] + q[i - 2]) / 2, z = (q[i + 1] + q[i - 1]) / 2;
    if (groundHeight(x + dz / L * 4, z - dx / L * 4) > groundHeight(x - dz / L * 4, z + dx / L * 4)) right++;
  }
  assert.ok(right < BARRIER_LINES.length * 0.03, `${right} lines face uphill`);
});

test('they are solid, and as high as they look', () => {
  const list = barrierColliders();
  assert.ok(list.length > 3000 && list.length < 6000, `${list.length}`);
  for (const c of list) assert.ok(c.maxY > c.minY && c.maxX > c.minX && Number.isFinite(c.maxY));
});
