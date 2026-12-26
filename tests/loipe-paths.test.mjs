import test from 'node:test';
import assert from 'node:assert/strict';
import { LOIPEN, roundCorners } from '../js/loipe-paths.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';

const turns = (p) => { const out = []; for (let i = 2; i < p.length - 2; i += 2) { const a = Math.atan2(p[i + 1] - p[i - 1], p[i] - p[i - 2]), b = Math.atan2(p[i + 3] - p[i + 1], p[i + 2] - p[i]); out.push(Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)))); } return out; };
const off = (p, x, z) => { let best = Infinity; for (let i = 2; i < p.length; i += 2) { const dx = p[i] - p[i - 2], dz = p[i + 1] - p[i - 1], l = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - p[i - 2]) * dx + (z - p[i - 1]) * dz) / l)); best = Math.min(best, Math.hypot(x - p[i - 2] - dx * t, z - p[i - 1] - dz * t)); } return best; };

test('a corner becomes a bend, a straight line stays', () => {
  assert.deepEqual(roundCorners([0, 0, 50, 0]), [0, 0, 50, 0]);
  const bend = roundCorners([0, 0, 50, 0, 50, 50]);
  assert.ok(Math.max(...turns(bend)) < 0.35);
  assert.deepEqual([bend[0], bend[1], bend.at(-2), bend.at(-1)], [0, 0, 50, 50]);
});

test('the Loipen: no more kinks but where trails meet, still where the map has them, the ends joined', () => {
  let sharp = 0, all = 0;
  const ends = DAVOS_DATA.loipen.flatMap(({ pts }) => [[pts[0], pts[1]], [pts.at(-2), pts.at(-1)]]);
  const meets = (x, z) => ends.some(([ex, ez]) => Math.hypot(ex - x, ez - z) < 46);
  LOIPEN.forEach((t, i) => {
    const raw = DAVOS_DATA.loipen[i].pts;
    assert.deepEqual([t.pts[0], t.pts[1], t.pts.at(-2), t.pts.at(-1)], [raw[0], raw[1], raw.at(-2), raw.at(-1)]);
    turns(t.pts).forEach((a, k) => { if (meets(t.pts[k * 2 + 2], t.pts[k * 2 + 3])) return; all++; if (a > 0.45) sharp++; });
    for (let k = 0; k < t.pts.length; k += 2) assert.ok(off(raw, t.pts[k], t.pts[k + 1]) < 3.3, `${t.id}: ${off(raw, t.pts[k], t.pts[k + 1])}`);
  });
  assert.ok(sharp < all * 0.005, `${sharp} of ${all}`);
});
