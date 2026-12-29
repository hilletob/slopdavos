import assert from 'node:assert/strict';
import test from 'node:test';
import { createBenches, isBenched, benchHalf, outsideQuads } from '../js/path-bench.js';
import { gridHeight } from '../js/terrain-grid.js';

// A hillside falling to the east at 50 %, with a hollow in it (so that the profile is not one even grade)
const cols = 40, rows = 40, cell = 8;
const heights = new Float32Array(cols * rows);
for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) heights[j * cols + i] = 200 - i * cell * 0.5 - 6 * Math.exp(-((i - 20) ** 2 + (j - 20) ** 2) / 30);
const grid = { cols, rows, cell, minX: 0, minZ: 0, maxX: (cols - 1) * cell, maxZ: (rows - 1) * cell, heights };
const way = (kind, pts, more = {}) => ({ id: kind, kind, pts, width: 1.2, bridge: false, tunnel: false, ...more });
const path = way('footway', [100, 40, 104, 120, 96, 200, 120, 260]); // along the slope, across its fall
const spur = way('track', [140, 118, 104, 120], { width: 2.6 }); // down the slope, ending on the path
const roads = [path, spur, way('residential', [10, 10, 300, 10], { width: 6 }), way('footway', [10, 20, 300, 20], { bridge: true }), way('footway', [10, 30, 300, 30], { sidewalkWay: 1 })];

test('the ways on foot and the tracks are benched, off the bridges and the sidewalks', () => {
  assert.deepEqual(roads.map(isBenched), [true, true, false, false, false]);
  assert.equal(benchHalf(path), 0.6);
  assert.equal(createBenches(roads, grid).count, 2);
});

test('a bench lies level across, on the highest ground under it', () => {
  const B = createBenches(roads, grid), P = B.profile(path);
  assert.ok(P.n >= 4);
  for (let m = 0; m < P.n; m++) {
    const left = gridHeight(grid, P.x[m] + P.nx[m] * P.half, P.z[m] + P.nz[m] * P.half);
    const right = gridHeight(grid, P.x[m] - P.nx[m] * P.half, P.z[m] - P.nz[m] * P.half);
    // (the uphill edge on the slope — or a little in it at a mitered bend — and the downhill one on its fill)
    assert.ok(P.h[m] >= Math.max(left, right) - 0.12, `sample ${m}: ${P.h[m]} under ${Math.max(left, right)}`);
    assert.ok(P.h[m] - Math.min(left, right) > 0.3, `sample ${m} has no fill on a 50 % slope`);
    assert.ok(P.h[m] - Math.min(left, right) <= 0.3 + 0.32 * 1.2 + 0.25, 'and no wall');
  }
  // Between the kept samples the ground along the centre line never comes through by more than the tolerance
  for (let m = 1; m < P.n; m++) for (let f = 0.1; f < 1; f += 0.2) {
    const x = P.x[m - 1] + (P.x[m] - P.x[m - 1]) * f, z = P.z[m - 1] + (P.z[m] - P.z[m - 1]) * f;
    assert.ok(gridHeight(grid, x, z) <= P.h[m - 1] + (P.h[m] - P.h[m - 1]) * f + 0.045);
    assert.ok(P.s[m] - P.s[m - 1] <= 8.01);
  }
});

test('a hiking path is trodden into the slope: it leans with it, its uphill edge on the ground, a hand of fill below', () => {
  const trail = way('path', [100, 40, 104, 120, 96, 200, 120, 260], { width: 1.1 }), B = createBenches([trail], grid), P = B.profile(trail);
  for (let m = 1; m + 1 < P.n; m++) for (const s of [1, -1]) {
    const over = P.h[m] + s * P.lean[m] * P.half - gridHeight(grid, P.x[m] + s * P.nx[m] * P.half, P.z[m] + s * P.nz[m] * P.half);
    assert.ok(over > -0.08 && over < 0.26, `sample ${m}: ${over} over the ground`);
  }
  // whoever walks at its edge stands on it, not on the level of its middle
  const [west, mid, east] = [101.6, 102, 102.4].map((x) => B.heightAt(x, 80));
  assert.ok(west > mid + 0.1 && mid > east + 0.1, `${west} ${mid} ${east}`);
});

test('a forest track takes the cross fall its bed leaves with a small fill, not as a wall on its downhill side', () => {
  const road = way('track', [100, 40, 104, 120, 96, 200, 120, 260], { width: 2.8 }), B = createBenches([road], grid), P = B.profile(road);
  for (let m = 1; m + 1 < P.n; m++) for (const s of [1, -1]) {
    const over = P.h[m] + s * P.lean[m] * P.half - gridHeight(grid, P.x[m] + s * P.nx[m] * P.half, P.z[m] + s * P.nz[m] * P.half);
    assert.ok(over > -0.12 && over < 0.45, `sample ${m}: ${over} over the ground`);
  }
});

test('heightAt gives the bench under a point, across its whole width, and nothing beside it', () => {
  const B = createBenches(roads, grid);
  const centre = B.heightAt(102, 80);
  assert.ok(Number.isFinite(centre));
  assert.ok(Math.abs(B.heightAt(102.5, 80) - centre) < 0.05, 'level across');
  assert.ok(Math.abs(B.heightAt(101.5, 80) - centre) < 0.05, 'level across');
  assert.ok(centre >= gridHeight(grid, 102, 80));
  assert.ok(Number.isNaN(B.heightAt(104, 80)), 'beside the bench');
  assert.ok(Number.isFinite(B.heightAt(103.5, 80, 1.5)), 'within the pad asked for');
  assert.ok(Number.isNaN(B.heightAt(250, 300)));
  assert.equal(B.profile(roads[2]), null);
});

test('a way ending on another takes its bench height there', () => {
  const B = createBenches(roads, grid), P = B.profile(spur), end = P.n - 1;
  const onPath = B.heightAt(P.x[end], P.z[end]);
  assert.ok(P.h[end] >= onPath - 0.02, `${P.h[end]} under the path's ${onPath}`);
});

test('a narrow way ending on a wider one stops at its edge; a wide one ending on a narrow one does not', () => {
  const wide = way('track', [100, 40, 104, 120, 96, 200], { width: 2.8 }), narrow = way('path', [140, 118, 104, 120], { width: 1.1 }), beside = way('path', [140, 60, 120, 62], { width: 1.1 });
  const B = createBenches([wide, narrow, beside], grid), [j, ...more] = B.widerAt(narrow);
  assert.ok(j && !more.length && j.quads.length > 0);
  assert.deepEqual([Math.round(j.x), Math.round(j.z)], [104, 120]);
  assert.deepEqual([B.widerAt(wide), B.widerAt(beside)].map((w) => w.length), [0, 0]);
  assert.equal(B.widerAt(narrow, () => true).length, 0, 'not where the wider bench is not drawn itself');
  // a strip of the narrow way over the junction: what is left reaches the wide one's edge and not into it
  const strip = [[104, 0, 119.5], [112, 8, 119.1], [112, 8, 120.1], [104, 0, 120.5]], left = outsideQuads(strip, j.quads);
  const xs = left.flat().map((p) => p[0]);
  assert.ok(Math.min(...xs) > 105 && Math.min(...xs) < 105.6, `${Math.min(...xs)}`);
  assert.equal(Math.max(...xs), 112);
  for (const p of left.flat()) assert.ok(Math.abs(p[1] - (p[0] - 104)) < 1e-6, 'heights go with it');
});

test('a polygon less a quad: nothing where it lies inside, all of it where they do not touch, whichever way round', () => {
  const quad = [[0, 0], [10, 0], [10, 10], [0, 10]], area = (pieces) => pieces.reduce((s, q) => s + Math.abs(q.reduce((a, p, i) => { const n = q[(i + 1) % q.length]; return a + p[0] * n[2] - n[0] * p[2]; }, 0) / 2), 0);
  for (const q of [quad, [...quad].reverse()]) {
    assert.equal(outsideQuads([[2, 0, 2], [4, 0, 2], [4, 0, 4]], [q]).length, 0);
    const far = [[20, 0, 2], [24, 0, 2], [24, 0, 4]];
    assert.deepEqual(outsideQuads(far, [q]), [far]);
    assert.ok(Math.abs(area(outsideQuads([[5, 0, 5], [15, 0, 5], [15, 0, 6], [5, 0, 6]], [q])) - 5) < 1e-9);
  }
});

test('a bench is the same whether its samples are still at hand or made again', () => {
  // (more ways than are kept in full: js/path-bench.js LINES)
  const many = Array.from({ length: 120 }, (_, i) => way('footway', [20 + i * 2, 30, 24 + i * 2, 90, 18 + i * 2, 150], { id: `n${i}` }));
  const A = createBenches(many, grid), first = many.map((r) => A.profile(r)), at = many.map((r) => A.heightAt(r.pts[2], r.pts[3]));
  const B = createBenches(many, grid), later = many.map((r) => B.heightAt(r.pts[2], r.pts[3]));
  assert.deepEqual(later, at);
  assert.deepEqual([...many].reverse().map((r) => B.profile(r)).reverse(), first);
  assert.ok(at.every(Number.isFinite));
});
