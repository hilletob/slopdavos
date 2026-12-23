import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gridHeight, parseTerrain } from '../js/terrain-grid.js';

const b = readFileSync(new URL('../data/davos-terrain.bin', import.meta.url)), TERRAIN = parseTerrain(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
const h = (x, z) => gridHeight(TERRAIN, x, z);

test('no cones of grass in the town: hardly a point of the ground stands metres over all four round it (tools/smooth-teeth.mjs)', () => {
  const { cols, minX, minZ, cell, fine, channels } = TERRAIN, step = cell / fine.R, tall = [];
  for (const k of fine.slot.keys()) {
    const i = k % cols, j = (k - i) / cols;
    for (let q = 0; q < fine.R * fine.R; q++) {
      const x = minX + i * cell + (q % fine.R) * step, z = minZ + j * cell + Math.floor(q / fine.R) * step;
      if (Math.abs(x) > 1500 || Math.abs(z) > 1500 || channels.mask[k >> 3] & (1 << (k & 7))) continue;
      const over = h(x, z) - Math.max(h(x - step, z), h(x + step, z), h(x, z - step), h(x, z + step));
      if (over > 2) tall.push(`${x}, ${z}: ${over.toFixed(1)} m`);
    }
  }
  assert.ok(tall.length <= 6, `${tall.length} cones: ${tall.slice(0, 6).join('; ')}`); // (64 before; the rest inside houses whose ground is kept)
});

test('the places where they stood: the Berglistutz, the hotel over the Flüelastrasse, the walls\' saw teeth', () => {
  for (const [x, z] of [[-504, 284], [1364, -908], [1364, -916], [-808, -32], [-812, -28], [-516, -364], [564, -1436], [-164, -724], [-456, -344], [548, -1400]]) {
    const over = h(x, z) - Math.max(h(x - 4, z), h(x + 4, z), h(x, z - 4), h(x, z + 4));
    assert.ok(over < 1, `${x}, ${z}: ${over.toFixed(1)} m over all round it`);
  }
});
