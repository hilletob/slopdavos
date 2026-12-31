import test from 'node:test';
import assert from 'node:assert/strict';
import { CANOPIES, DORF_ROOF, ISLAND_ROOF, PLATZ_ROOF, at, innerAt, posts, topAt } from '../js/station-canopies-data.js';
import { DORF, PLATFORMS, PLATZ } from '../js/landmark-buildings-data.js';
import { groundHeight } from '../js/terrain.js';

const ringPoints = (r) => Array.from({ length: r.length / 2 }, (_, i) => [r[2 * i], r[2 * i + 1]]);
const inside = (r, x, z) => r.reduce((c, [xi, zi], i) => { const [xj, zj] = r[(i + r.length - 1) % r.length]; return (zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi ? !c : c; }, false);

test('the platform roofs: one stretch after the other, the inner edge on one side of the track', () => {
  for (const R of CANOPIES) {
    R.parts.forEach(([u0, u1, a, b], i) => {
      assert.ok(u1 > u0 + 1, `${R.id} ${i}`);
      if (i) assert.equal(u0, R.parts[i - 1][1]);
      assert.equal(Math.sign(a - R.outer), Math.sign(b - R.outer));
      assert.ok(Math.min(Math.abs(a - R.outer), Math.abs(b - R.outer)) > 3);
    });
    R.top.forEach(([w], i) => assert.ok(!i || w > R.top[i - 1][0], 'its heights across in order'));
    for (const u of [...R.signs, ...R.clocks]) assert.notEqual(innerAt(R, u), null, `${R.id}: the sign at ${u} under the roof`);
  }
});

test('the platform roofs stand 4 to 5 m over the platforms, both edges of Davos Dorf over its valley', () => {
  for (const R of CANOPIES) for (const [u, w] of posts(R)) {
    const h = topAt(R, w) - groundHeight(...at(R, u, w));
    assert.ok(h > 3.7 && h < 5, `${R.id} ${h.toFixed(2)} at ${u.toFixed(0)}`);
  }
  assert.ok(topAt(DORF_ROOF, 104.6) > topAt(DORF_ROOF, 109) + 0.3 && topAt(DORF_ROOF, 113.5) > topAt(DORF_ROOF, 109) + 0.3);
});

test('the posts: under their roofs, off the edge over the track, in no building, the island roof\'s on its platform', () => {
  const houses = [DORF.block, DORF.station, DORF.link, PLATZ.base, ...PLATZ.blocks].map((p) => ringPoints(p.ring));
  for (const R of CANOPIES) for (const [u, w] of posts(R)) {
    const s = Math.sign(innerAt(R, u) - R.outer), [x, z] = at(R, u, w);
    assert.ok(s * (w - R.outer) > 2 && s * (innerAt(R, u) - w) > 0.4, `${R.id} at ${u.toFixed(0)}`);
    for (const r of houses) assert.ok(!inside(r, x, z), `${R.id}: a post in a building at ${u.toFixed(0)}`);
    if (R === ISLAND_ROOF) assert.ok(PLATFORMS.some((p) => inside(ringPoints(p.ring), x, z)), `on the platform at ${u.toFixed(0)}`);
  }
  assert.ok(posts(PLATZ_ROOF).length > 15 && posts(ISLAND_ROOF).length > 12);
});
