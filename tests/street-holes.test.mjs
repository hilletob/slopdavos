import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import { parseTerrain, gridHeight } from '../js/terrain-grid.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { brokenAcross, fillStreetHoles } from '../tools/street-holes.mjs';
import { terrainBytes } from '../tools/terrain-file.mjs';

const file = fs.readFileSync(new URL('../data/davos-terrain.bin', import.meta.url));
const bytes = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);

test('the hairpin of the Tanzbühlstrasse has no pit at the house below it: level across the whole carriageway', () => {
  const g = parseTerrain(bytes), way = DAVOS_DATA.roads.find((r) => r.id === 'w30421171'), p = way.pts, h = way.width / 2;
  let before = null;
  for (let i = p.length - 12; i < p.length; i += 2) {
    const dx = p[i] - p[i - 2], dz = p[i + 1] - p[i - 1], L = Math.hypot(dx, dz);
    for (let s = 0; s < Math.min(L, 25); s++) {
      const x = p[i - 2] + (dx * s) / L, z = p[i - 1] + (dz * s) / L;
      const row = [-0.9, -0.45, 0, 0.45, 0.9].map((k) => gridHeight(g, x - (dz / L) * h * k, z + (dx / L) * h * k));
      assert.ok(Math.max(...row) - Math.min(...row) < 1.1, `${x.toFixed(0)}, ${z.toFixed(0)}: ${row.map((v) => v.toFixed(1))}`);
      if (before !== null) assert.ok(Math.abs(row[2] - before) < 0.35, `no step along it at ${x.toFixed(0)}, ${z.toFixed(0)}`);
      before = row[2];
    }
  }
});

test('the terrain file has been through the step: nothing is left for it to do', () => {
  const g = parseTerrain(bytes);
  g.fields = null; // (the step works on the file of the whole rectangle)
  const whole = terrainBytes(Buffer.from(bytes), g, null), { spots, moved } = fillStreetHoles(whole.buffer.slice(whole.byteOffset, whole.byteOffset + whole.byteLength));
  assert.deepEqual([spots, moved], [[], 0]);
});

test('a cross slope is none of these pits, a drop in the carriageway is', () => {
  assert.ok(!brokenAcross([0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6], 6));
  assert.ok(brokenAcross([0, 0, 0, -0.4, -1.2, -2, -2.6], 8));
});
