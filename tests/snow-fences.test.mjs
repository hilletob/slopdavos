import test from 'node:test';
import assert from 'node:assert/strict';
import { FENCE, SNOW_FENCES, fenceParts } from '../js/snow-fences.js';

test('three fences, each shorter than its photo blemish, ~15-19 m long', () => {
  assert.equal(SNOW_FENCES.length, 3);
  for (const f of SNOW_FENCES) {
    const L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
    assert.ok(L > 9 && L < 20, String(L));
  }
});

test('a fence on a slope: posts on the ground every ~2.5 m, boards following it, braces on the lee side', () => {
  const ground = (x, z) => 0.3 * z; // (rising to the south)
  const parts = fenceParts([0, 0], [10, 0], ground, 1);
  const posts = parts.filter((p) => p.part === 'post'), boards = parts.filter((p) => p.part === 'board'), braces = parts.filter((p) => p.part === 'brace');
  assert.equal(posts.length, 5);
  assert.equal(boards.length, 4 * FENCE.boards);
  assert.equal(braces.length, 3);
  for (const p of parts) for (const k of ['x', 'y', 'z', 'w', 'h', 'd', 'yaw']) assert.ok(Number.isFinite(p[k]), `${p.part} ${k}`);
  for (const p of posts) assert.ok(Math.abs(p.y - p.h / 2 - (ground(p.x, p.z) - 0.3)) < 1e-9); // (0.3 m into the ground)
  // lee +1: towards (-uz, ux) = (0, 1), the braces' feet to the south
  for (const b of braces) assert.ok(b.z > 0);
  for (const b of boards) assert.ok(b.y > FENCE.bottom && b.y < FENCE.height);
});
