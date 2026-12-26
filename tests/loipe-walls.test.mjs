import test from 'node:test';
import assert from 'node:assert/strict';
import { WALL, onTrail, trailGrid, wallSites } from '../js/loipe-walls-data.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';

test('a straight trail has a wall on both sides, a crossing stays open', () => {
  const grid = trailGrid([{ pts: [0, 0, 100, 0], half: 1.7 }, { pts: [50, -40, 50, 40], half: 1.7 }]);
  const all = wallSites(grid, 50, 0, 30);
  assert.ok(all.length > 30);
  for (const p of all) assert.equal(onTrail(grid, p.x, p.z), false, `${p.x}, ${p.z}`);
  assert.ok(all.some((p) => p.side > 0) && all.some((p) => p.side < 0));
  // the same pieces from somewhere else
  const key = (p) => `${p.x.toFixed(2)},${p.z.toFixed(2)},${p.shape}`, there = new Set(wallSites(grid, 53, 2, 40).map(key));
  for (const p of all) assert.ok(there.has(key(p)));
});

test('the Dischma trail: walls all along, none on any trail', () => {
  const grid = trailGrid(DAVOS_DATA.loipen.map((t) => ({ pts: t.pts, half: 1.7 }))), t = DAVOS_DATA.loipen.find((l) => l.id === 'w1254986933');
  for (let i = 0; i < t.pts.length; i += 20) {
    const near = wallSites(grid, t.pts[i], t.pts[i + 1], 40);
    assert.ok(near.length > 30 / WALL.length, `${near.length} at ${t.pts[i]}, ${t.pts[i + 1]}`);
    for (const p of near) assert.equal(onTrail(grid, p.x, p.z), false);
  }
});
