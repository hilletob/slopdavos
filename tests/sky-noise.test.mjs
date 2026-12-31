import test from 'node:test';
import assert from 'node:assert/strict';
import { cloudNoise } from '../js/sky-noise.js';

const N = 128, px = cloudNoise(N), at = (x, y, c) => px[(y * N + x) * 4 + c];

test('the clouds\' picture is spread evenly: a cover of a third really covers a third of the sky', () => {
  for (const c of [0, 2, 3]) for (const share of [0.2, 0.33, 0.7]) {
    let n = 0;
    for (let i = c; i < px.length; i += 4) if (px[i] / 255 > 1 - share) n++;
    assert.ok(Math.abs(n / (N * N) - share) < 0.02, `channel ${c}, ${share}: ${n / (N * N)}`);
  }
});

test('the clouds\' picture repeats without a seam', () => {
  for (const c of [0, 1, 2, 3]) {
    let seam = 0, inside = 0;
    for (let i = 0; i < N; i++) {
      seam += Math.abs(at(0, i, c) - at(N - 1, i, c)) + Math.abs(at(i, 0, c) - at(i, N - 1, c));
      inside += Math.abs(at(50, i, c) - at(49, i, c)) + Math.abs(at(i, 50, c) - at(i, 49, c));
    }
    assert.ok(seam < inside * 2 + N, `channel ${c}: ${seam} at the seam, ${inside} inside`);
  }
});
