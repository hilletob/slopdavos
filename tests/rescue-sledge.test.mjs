// The piste rescue's sledge (js/rescue-sledge.js): its measures after the photographs, the shafts at the patroller's hands
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BOW, DECK, HALF, PIVOT, SHAFT, STERN, aimShafts, hullOf, riseAt, shaftsOf, strapsOf } from '../js/rescue-sledge.js';

const box = (g) => { g.computeBoundingBox(); return g.boundingBox; };

test('the sledge is as large as those at the Jakobshorn, its bow bent up, nothing of it under the snow', () => {
  for (const white of [false, true]) {
    const b = box(hullOf(white));
    assert.ok(b.max.z - b.min.z > 2.1 && b.max.z - b.min.z < 2.4, 'length'); assert.ok(b.max.x - b.min.x > 0.5 && b.max.x - b.min.x < 0.65, 'width');
    assert.ok(b.min.y > -0.005, 'on the snow'); assert.ok(b.max.y > 0.3 && b.max.y < 0.45, 'the bow');
  }
  assert.equal(riseAt(0), 0); assert.ok(Math.abs(riseAt(BOW) - 0.3) < 1e-9);
});

test('every surface has a normal of length one and its place in the drawing', () => {
  for (const g of [hullOf(false), hullOf(true, true), strapsOf(false), strapsOf(true), shaftsOf('redWood'), shaftsOf('black', true)]) {
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
    assert.equal(p.count, n.count); assert.equal(p.count % 3, 0);
    for (let i = 0; i < p.count; i++) {
      assert.ok(Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i)));
      assert.ok(Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) < 0.02);
      assert.ok(uv.getX(i) >= 0 && uv.getX(i) <= 1 && uv.getY(i) >= 0 && uv.getY(i) <= 1);
    }
  }
});

test('the shafts reach the hands and pass over the bow', () => {
  const shafts = new THREE.Group(), hands = new THREE.Vector3(0, 0.86, BOW + 1.2); shafts.position.copy(PIVOT);
  aimShafts(shafts, hands); shafts.updateMatrixWorld();
  assert.ok(new THREE.Vector3(0, 0, SHAFT).applyMatrix4(shafts.matrixWorld).distanceTo(hands) < 0.12);
  aimShafts(shafts, null); shafts.updateMatrixWorld();
  const p = shaftsOf('redWood').attributes.position, v = new THREE.Vector3(); let least = Infinity;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(shafts.matrixWorld); if (Math.abs(v.z - BOW) < 0.12 && Math.abs(v.x) < HALF) least = Math.min(least, v.y - riseAt(BOW) - DECK); }
  assert.ok(least > -0.06, `${least}`);
  assert.ok(STERN < PIVOT.z && PIVOT.z < BOW);
});
