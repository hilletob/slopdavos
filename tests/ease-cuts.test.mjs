import test from 'node:test';
import assert from 'node:assert/strict';
import { easeCuts } from '../js/terrain.js';
import { cutToGrid } from '../js/terrain-grid.js';

// a grid of 8 m cells without a fine level, enough for cutToGrid
const grid = { cols: 41, rows: 41, cell: 8, minX: -160, minZ: -160, fine: null };
const strip = new Float32Array([-60, 0, -3, 60, 0, 3, 60, 0, -3, -60, 0, -3, -60, 0, 3, 60, 0, 3]);
const area = (p) => { let a = 0; for (let i = 0; i < p.length; i += 9) a += Math.abs((p[i + 3] - p[i]) * (p[i + 8] - p[i + 2]) - (p[i + 5] - p[i + 2]) * (p[i + 6] - p[i])) / 2; return a; };

test('a street on an even slope becomes its two triangles again', () => {
  const cut = cutToGrid(grid, strip), eased = easeCuts(cut, strip, (x, z) => x * 0.08 + z * 0.02, 0.04);
  assert.ok(cut.sources.length > 60);
  assert.equal(eased.sources.length, 6);
  assert.ok(Math.abs(area(eased.positions) - 720) < 1e-3);
});

test('over bending ground it stays within its slack, and whole', () => {
  const height = (x) => 3 * Math.sin(x / 25), cut = cutToGrid(grid, strip), eased = easeCuts(cut, strip, height, 0.04), P = eased.positions;
  assert.ok(eased.sources.length <= cut.sources.length);
  assert.ok(Math.abs(area(P) - 720) < 1e-2);
  assert.ok(P.every(Number.isFinite));
  // (the cuts' own chords bend away from a curved ground by up to 0.1 m: no worse than those)
  for (let i = 0; i < P.length; i += 9) {
    const xs = [P[i], P[i + 3], P[i + 6]], mid = (xs[0] + xs[1] + xs[2]) / 3;
    assert.ok(Math.abs((height(xs[0]) + height(xs[1]) + height(xs[2])) / 3 - height(mid)) < 0.1);
  }
  for (let v = 0; v < eased.sources.length; v++) assert.ok(Math.abs(eased.weights[v * 3] + eased.weights[v * 3 + 1] + eased.weights[v * 3 + 2] - 1) < 1e-5);
});

test('without slack nothing changes', () => {
  const cut = cutToGrid(grid, strip);
  assert.equal(easeCuts(cut, strip, () => 0, 0), cut);
});
