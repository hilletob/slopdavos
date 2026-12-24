import test from 'node:test';
import assert from 'node:assert/strict';
import { createHorizon, hideBehindRelief } from '../js/horizon.js';

// Flat ground at 0 with a wall of hills (200 m high) along x = 2000..2200
const cols = 1001, rows = 1001, cell = 8, minX = -4000, minZ = -4000;
const heights = new Float32Array(cols * rows);
for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const x = minX + i * cell; if (x >= 2000 && x <= 2200) heights[j * cols + i] = 200; }
const box = (x, z, top, half = 50) => ({ min: { x: x - half, y: 0, z: z - half }, max: { x: x + half, y: top, z: z + half } });

test('a house behind the ridge is hidden, one before it, above it or beside it is not', () => {
  const h = createHorizon({ heights, cols, rows, cell, minX, minZ }, { reach: 8000 });
  h.update(0, 2, 0);
  assert.equal(h.hides(box(3000, 0, 20)), true);
  assert.equal(h.hides(box(1500, 0, 20)), false, 'before the ridge');
  assert.equal(h.hides(box(3000, 0, 400)), false, 'taller than the line of sight over the ridge');
  assert.equal(h.hides(box(-3000, 0, 20)), false, 'the open side');
  assert.equal(h.hides(box(100, 0, 1)), false, 'nothing near is ever hidden');
  assert.equal(h.hides(box(2100, 0, 200, 100)), false, 'the ridge itself');
});

test('from above the ridge everything shows, at once after a jump', () => {
  const h = createHorizon({ heights, cols, rows, cell, minX, minZ }, { reach: 8000 });
  h.update(0, 2, 0);
  h.update(0, 900, 0);
  assert.equal(h.hides(box(3000, 0, 20)), false);
});

test('never hides what a ray over the ground reaches', () => {
  // rolling hills; compared with rays to the box's top corners and middle
  const hills = heights.map((_, k) => { const x = minX + (k % cols) * cell, z = minZ + Math.floor(k / cols) * cell; return 90 * Math.sin(x / 410) * Math.cos(z / 530) + 60 * Math.sin((x + z) / 230); });
  const at = (x, z) => hills[Math.round((z - minZ) / cell) * cols + Math.round((x - minX) / cell)];
  const h = createHorizon({ heights: hills, cols, rows, cell, minX, minZ }, { reach: 8000 });
  let hidden = 0;
  for (let n = 0; n < 30; n++) {
    const cx = Math.sin(n * 7.1) * 1500, cz = Math.cos(n * 3.3) * 1500, cy = at(cx, cz) + 2;
    h.update(cx, cy, cz);
    for (let m = 0; m < 80; m++) {
      const x = Math.sin(m * 5.7 + n) * 3500, z = Math.cos(m * 2.9 + n) * 3500, top = at(x, z) + 15, b = box(x, z, top);
      if (!h.hides(b)) continue;
      hidden++;
      for (const [tx, tz] of [[x, z], [b.min.x, b.min.z], [b.max.x, b.max.z], [b.min.x, b.max.z], [b.max.x, b.min.z]]) {
        let free = true;
        const d = Math.hypot(tx - cx, tz - cz);
        for (let s = 40; s < d - 80 && free; s += 8) { const t = s / d; if (at(cx + (tx - cx) * t, cz + (tz - cz) * t) > cy + (top - cy) * t) free = false; }
        assert.equal(free, false, `box at ${x | 0}, ${z | 0} is seen from ${cx | 0}, ${cz | 0}`);
      }
    }
  }
  assert.ok(hidden > 100, `only ${hidden} hidden`);
});

test('without render bundles what the relief hides is flagged on the mesh, later meshes at once', () => {
  let hidden = false;
  const horizon = { update: () => true, hides: () => hidden };
  const relief = hideBehindRelief(horizon), a = {}, b = {};
  relief.watch(a, {});
  assert.equal(a.behindRelief, false);
  hidden = true;
  relief.update({ x: 0, y: 0, z: 0 });
  relief.watch(b, {});
  assert.deepEqual([a.behindRelief, b.behindRelief], [true, true]);
  assert.deepEqual(relief.info(), { watched: 2, behind: 2 });
});
