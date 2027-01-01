// The bare ground of the high mountains in summer (js/scree.js, js/season.js mountainGround, js/grass.js alpine)
import test from 'node:test';
import assert from 'node:assert/strict';
import { screePixels } from '../js/scree.js';
import { alpine, growth } from '../js/grass.js';

test('the stones are the same every time, neither darken nor brighten the ground much, and the picture repeats without a seam', () => {
  const n = 256, a = screePixels(n), b = screePixels(n);
  assert.deepEqual(a, b);
  let sum = 0, seam = 0, inside = 0, spread = 0;
  for (let i = 0; i < n * n; i++) sum += a[i * 4];
  const mean = sum / (n * n) / 255;
  assert.ok(mean > 0.38 && mean < 0.55, `mean ${mean}`);
  for (let i = 0; i < n * n; i++) spread += Math.abs(a[i * 4] / 255 - mean);
  assert.ok(spread / (n * n) > 0.06, 'light and dark sides');
  for (let y = 0; y < n; y++) { seam += Math.abs(a[y * n * 4] - a[(y * n + n - 1) * 4]); inside += Math.abs(a[(y * n + 100) * 4] - a[(y * n + 101) * 4]); }
  assert.ok(seam < inside * 1.6, `seam ${seam} inside ${inside}`);
});

test('no grass on the pale stones of the summits, short and in the ground\'s tone on their turf, untouched in the valley', () => {
  const stone = growth(190, 188, 160), turf = growth(130, 145, 85);
  if (stone) assert.equal(alpine(stone, 900), null);
  assert.equal(alpine(turf, 100), turf);
  const high = alpine(turf, 900);
  assert.ok(high && high.high === 0 && high.g < turf.g && high.thin < 1);
  assert.equal(alpine(growth(20, 24, 22), 900), null); // (shade among the rocks, no wood)
});
