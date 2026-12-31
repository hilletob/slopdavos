import test from 'node:test';
import assert from 'node:assert/strict';
import { blockCorners, mirrorsSurround, surroundNode } from '../js/surround-reflections.js';

const room = (max) => ({ max, position: new Float32Array(max * 3), normal: new Float32Array(max * 3), wall: new Float32Array(max * 3) });

test('a house in the mirrors: two triangles a wall, looking outwards whichever way its ring runs', () => {
  const ring = [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 6 }, { x: 0, z: 6 }];
  for (const r of [ring, [...ring].reverse()]) {
    const out = room(100), n = blockCorners(r, 2, 11, 0.5, out, 0);
    assert.equal(n, 24);
    for (let i = 0; i < n; i++) {
      const [x, y, z] = out.position.slice(i * 3, i * 3 + 3), [nx, , nz] = out.normal.slice(i * 3, i * 3 + 3);
      assert.ok((x - 5) * nx + (z - 3) * nz > 0, 'outwards'); assert.ok(y === 2 || y === 11);
    }
  }
});
test('no more corners than there is room for; without its world a material stays as it is', () => {
  assert.equal(blockCorners([{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 6 }], 0, 5, 0, room(10), 0), 10);
  const m = { roughness: 0.2 };
  assert.equal(surroundNode(), null); assert.equal(mirrorsSurround(m), m); assert.deepEqual(m, { roughness: 0.2 });
});
