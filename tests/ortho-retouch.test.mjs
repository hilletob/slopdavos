import test from 'node:test';
import assert from 'node:assert/strict';
import { ORTHO_RETOUCH, blemishesIn, retouch, segmentDistance } from '../js/ortho-retouch.js';

test('segment distance', () => {
  assert.equal(segmentDistance(5, 3, [0, 0], [10, 0]), 3);
  assert.equal(segmentDistance(-4, 3, [0, 0], [10, 0]), 5);
});

test('the snow fences lie in the orthophoto chunk below the Höhenweg', () => {
  const tile = { x0: -828, z0: -3308, x1: -252, z1: -2732 };
  assert.equal(blemishesIn(tile).length, 3);
  assert.equal(blemishesIn({ x0: 0, z0: 0, x1: 500, z1: 500 }).length, 0);
  for (const m of ORTHO_RETOUCH) assert.ok(Math.hypot(m.b[0] - m.a[0], m.b[1] - m.a[1]) < 30 && m.r < 5);
});

test('a black bar in a grey image is filled from its surroundings, nothing else changes', () => {
  const w = 40, h = 40, px = new Uint8Array(w * h * 3).fill(120), tile = { x0: 0, z0: 0, x1: 40, z1: 40 };
  for (let j = 18; j < 22; j++) for (let i = 10; i < 30; i++) px.fill(0, (j * w + i) * 3, (j * w + i) * 3 + 3);
  const before = px.slice();
  const n = retouch(px, w, h, 3, tile, [{ a: [10, 20], b: [30, 20], r: 3 }]);
  assert.ok(n > 80);
  for (let p = 0; p < w * h; p++) {
    const x = (p % w) + 0.5, z = Math.floor(p / w) + 0.5;
    if (segmentDistance(x, z, [10, 20], [30, 20]) > 3) assert.equal(px[p * 3], before[p * 3]);
    else assert.ok(Math.abs(px[p * 3] - 120) <= 8, `${x},${z}: ${px[p * 3]}`);
  }
});
