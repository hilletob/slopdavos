import test from 'node:test';
import assert from 'node:assert/strict';
import { BEDS, HOUSES, groundOutlines, handHouse, onWall, partTop, pointInRing, roofY, toKerb, wallFacing, wallFrame } from '../js/dischma-row-a-data.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { groundHeight, surfaceHeight } from '../js/terrain.js';

// The two houses by the level crossing of the Dischmastrasse (js/dischma-crossing.js): number 2 in black shingles and the old
// chalet, after the user's photographs of 24 December 2026.
const two = handHouse('two'), chalet = handHouse('chalet');
const street = DAVOS_DATA.roads.find((r) => r.id === 'w4304039');
const fromStreet = (x, z) => {
  const [ax, az, bx, bz] = street.pts, dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(ax + dx * t - x, az + dz * t - z) - street.width / 2;
};
const inBox = (c, x, z, r = 0) => { const dx = x - c.obb.cx, dz = z - c.obb.cz; return Math.abs(dx * c.obb.cs - dz * c.obb.sn) < c.obb.hx + r && Math.abs(dx * c.obb.sn + dz * c.obb.cs) < c.obb.hz + r; };

test('which houses they are: south of the street, the blue house across the line beyond them, the drive between them', () => {
  assert.equal(two.id, 'w117012251');
  assert.equal(chalet.id, 'w117012240');
  const mid = (h) => h.parts[0].ring.reduce(([a, b], [x, z]) => [a + x / h.parts[0].ring.length, b + z / h.parts[0].ring.length], [0, 0]);
  const [ax, az, bx, bz] = street.pts, side = ([x, z]) => Math.sign((bx - ax) * (z - az) - (bz - az) * (x - ax));
  const blue = mid(HOUSES.find((h) => h.id === 'w117012202'));
  assert.ok(side(mid(two)) > 0 && side(mid(chalet)) > 0, 'both on its south side');
  assert.ok(mid(two)[0] < mid(chalet)[0] && mid(chalet)[0] < blue[0], 'number 2, the chalet, the blue house from west to east');
  assert.ok(DAVOS_DATA.railways.some((r) => r.pts.some((x, i) => i % 2 === 0 && x > mid(chalet)[0] && x < blue[0] && Math.abs(r.pts[i + 1] + 1185) < 60)), 'the line between the chalet and the blue house');
});

test('the heights are swissSURFACE3D\'s, the levels in their order', () => {
  assert.ok(Math.abs(two.flat.y - 0.62) < 0.05 && two.parts[0].top < two.flat.y);
  assert.ok(two.levels.landing < two.levels.shingles && two.levels.shingles < two.parts[0].top - 2.6 && two.levels.bed < two.levels.landing - 1);
  // (the roof reaches out over every wall by some 0.9 m)
  for (const [x, z] of two.parts[0].ring) assert.ok(pointInRing(two.flat.ring, x, z));
  const [main] = chalet.roofs, [x, z] = [(main.a[0] + main.b[0]) / 2, (main.a[1] + main.b[1]) / 2];
  assert.ok(Math.abs(roofY(main, x, z) - 4.85) < 0.05);
  for (const [px, pz] of chalet.parts[0].ring) assert.ok(partTop(chalet, chalet.parts[0], px, pz) > chalet.levels.logs + 3.5, 'room for the first floor under the eaves');
});

test('nothing stands in the street or in the drive; the garage\'s doors and the gates stay free', async () => {
  const { crossingColliders } = await import('../js/dischma-crossing.js');
  const list = crossingColliders();
  for (const c of list) {
    assert.ok(c.obb && Number.isFinite(c.minY) && c.maxY > c.minY && c.baseY === c.minY);
    for (const s of [-1, -0.5, 0, 0.5, 1]) for (const q of [-1, 1]) {
      const x = c.obb.cx + c.obb.cs * c.obb.hx * s + c.obb.sn * c.obb.hz * q, z = c.obb.cz - c.obb.sn * c.obb.hx * s + c.obb.cs * c.obb.hz * q;
      assert.ok(fromStreet(x, z) > 0.3, `a wall ${fromStreet(x, z).toFixed(2)} m from the street at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    }
  }
  for (const bed of Object.values(BEDS)) for (const [s, o] of bed.ring) assert.ok(fromStreet(...onWall(bed.F, s, o)) > 0.4 && o <= toKerb(bed.F, s) + 1.01);
  // the drive: a car's width and more free along its middle, from the street to behind the houses
  // (what hangs 2 m and more over the ground, number 2's landing, blocks nobody)
  const free = (x, z, r) => !list.some((c) => c.minY < groundHeight(x, z) + 2 && inBox(c, x, z, r)) && ![two, chalet].some((h) => groundOutlines(h).some((ring) => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].some(([dx, dz]) => pointInRing(ring, x + dx, z + dz))));
  for (let k = 0; k <= 20; k++) { const x = 625.2 - 0.09 * k, z = -1176.6 + 0.62 * k; assert.ok(free(x, z, 1.1), `the drive blocked at ${x.toFixed(1)}, ${z.toFixed(1)}`); }
  // before the garage's two leaves, before the chalet's gates to the crossing
  for (const s of [0.8, 1.6, 2.4, 3.2]) for (const o of [0.6, 1.1]) assert.ok(free(...onWall(BEDS.two.F, s, o), 0.35), 'the garage');
  const E = wallFacing(chalet.parts[0].ring, 1, 0);
  for (const s of [2.5, 4.5, 8.5, 10.8]) assert.ok(free(...onWall(E, s, 1.2), 0.5), 'the gates to the crossing');
});

test('one walks up to both doors: through the garden, up the stair, no step higher than a stair\'s', async () => {
  await import('../js/dischma-crossing.js');
  const { crossingColliders } = await import('../js/dischma-crossing.js');
  const list = crossingColliders();
  const walk = (name, pts) => {
    let y = groundHeight(...pts[0]);
    for (let i = 0; i + 1 < pts.length; i++) for (let k = 0; k <= 24; k++) {
      const x = pts[i][0] + ((pts[i + 1][0] - pts[i][0]) * k) / 24, z = pts[i][1] + ((pts[i + 1][1] - pts[i][1]) * k) / 24, h = surfaceHeight(x, z, y);
      assert.ok(Math.abs(h - y) < 0.45, `${name}: a step of ${(h - y).toFixed(2)} at ${x.toFixed(1)}, ${z.toFixed(1)}`);
      y = h;
      assert.ok(!list.some((c) => c.maxY > y + 0.4 && c.minY < y + 1.7 && inBox(c, x, z, 0.3)), `${name}: blocked at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    }
    return y;
  };
  const T = BEDS.two, C = BEDS.chalet, P = (F, s, o) => onWall(F, s, o), W = wallFrame(P(T.F, ...T.ring[1]), P(T.F, ...T.ring[2])), gate = T.gate.s0 - T.ring[1][0] + 0.55;
  const top2 = walk('number 2', [onWall(W, gate, 0.9), onWall(W, gate, -0.9), P(T.F, 6.9, 0.63), P(T.F, 4.7, 0.63), P(T.F, 3.7, 0.63)]);
  assert.ok(Math.abs(top2 - two.levels.landing) < 0.05, `on number 2's landing: ${top2}`);
  const foot = C.stair.s1, topC = walk('the chalet', [P(C.F, -0.9, 0.6), P(C.F, 2.6, 0.6), P(C.F, foot, 0.95), P(C.F, C.stair.s0 - 0.35, 0.95)]);
  assert.ok(topC > chalet.levels.porch - 0.4, `up at the porch: ${topC}`);
});
