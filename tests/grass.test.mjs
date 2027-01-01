// The grass round the camera (js/grass.js): what the photograph says grows, and how a cell is planted
import test from 'node:test';
import assert from 'node:assert/strict';
import { FAR, NEAR, growth, plantCell } from '../js/grass.js';
import { LEVELS } from '../js/quality.js';

test('grass on what is green or straw-coloured, none on rock, asphalt and snow, little in the woods', () => {
  assert.ok(growth(120, 140, 80), 'a meadow');
  assert.ok(growth(160, 158, 110), 'a dry pasture');
  assert.equal(growth(150, 150, 148), null, 'scree');
  assert.equal(growth(245, 246, 250), null, 'snow');
  assert.ok(growth(25, 32, 22).thin < 0.5, 'under the trees');
});
test('in the settled ground the ground cover decides', () => {
  assert.ok(growth(120, 140, 80, 0, 0.5), 'lawn');
  assert.equal(growth(120, 140, 80, 0.9, 0.5), null, 'paving');
  assert.equal(growth(120, 140, 80, 0, 1), null, 'bare earth');
  assert.ok(growth(120, 140, 80, 0, 0.05).high > growth(120, 140, 80, 0, 0.5).high, 'shrubs stand higher than a lawn');
});

const arrays = (layer) => ({ place: new Float32Array(layer.tufts * 4), look: new Float32Array(layer.tufts * 4), lie: new Float32Array(layer.tufts * 3) });
const meadow = { photo: () => ({ r: 0.2, g: 0.25, b: 0.1, high: 0.5 }), covered: () => false, open: () => 1, height: (x, z) => x * 0.1 + z * 0.05, normal: (x, z, n) => { n.x = -0.1; n.y = 0.99; n.z = -0.05; return n; } };
for (const layer of [NEAR, FAR]) {
  test(`a cell of the ${layer.name} layer: every tuft in it and on the ground, the same each time`, () => {
    const a = arrays(layer), b = arrays(layer);
    assert.equal(plantCell(layer, -7, 12, 0, a, meadow), layer.tufts);
    plantCell(layer, -7, 12, 0, b, meadow);
    assert.deepEqual(a, b);
    for (let k = 0; k < layer.tufts; k++) {
      const [x, y, z] = a.place.subarray(k * 4);
      assert.ok(x >= -7 * layer.cell - 0.01 && x <= -6 * layer.cell + 0.01 && z >= 12 * layer.cell - 0.01 && z <= 13 * layer.cell + 0.5, `${x}, ${z}`);
      assert.ok(Math.abs(y - meadow.height(x, z)) < 1e-3);
      assert.ok(a.look[k * 4 + 3] > 0.04 && a.look[k * 4 + 3] < 0.5);
    }
  });
}
test('nothing grows where something is laid, on a cliff, or before the house higher than a mown lawn', () => {
  const a = arrays(NEAR);
  assert.equal(plantCell(NEAR, 0, 0, 0, a, { ...meadow, covered: () => true }), 0);
  assert.ok(a.look.every((v, i) => i % 4 !== 3 || v === 0));
  assert.equal(plantCell(NEAR, 0, 0, 0, a, { ...meadow, normal: (x, z, n) => { n.x = 0.97; n.y = 0.24; n.z = 0; } }), 0);
  plantCell(NEAR, 0, 0, 0, a, { ...meadow, open: () => 0 });
  for (let k = 0; k < NEAR.tufts; k++) assert.ok(a.look[k * 4 + 3] < 0.12);
});
test('a slower machine draws less of it', () => assert.ok(LEVELS[0].grass === 0 && LEVELS[1].grass < 0.5 && LEVELS[2].grass > 0.5 && LEVELS[3].grass === 1));
test('where the ground is cut open for a way below it grass grows on the banks, at their height, and nowhere in the air', async () => {
  const { laidSubways } = await import('../js/subways.js'), { cutOpen, growHeight } = await import('../js/grass.js'), { groundHeight, inOpening, meadowFloor } = await import('../js/terrain.js');
  let free = 0, banks = 0;
  for (const { site, minX, maxX, minZ, maxZ } of laidSubways()) for (let x = minX; x < maxX; x += 0.5) for (let z = minZ; z < maxZ; z += 0.5) {
    if (!inOpening(x, z)) continue;
    const m = meadowFloor(x, z);
    if (m === m) { banks++; assert.ok(growHeight(x, z) === m && m < groundHeight(x, z) + 1.2, `${site.id}: ${x}, ${z}`); } else { free++; assert.ok(cutOpen(x, z)); }
  }
  assert.ok(free > 1000 && banks > 500, `${free} ${banks}`);
  // (the Clavadelerstrasse's: the meadow goes down to the bridge)
  assert.ok(meadowFloor(-1095, 1884.8) < groundHeight(-1095, 1884.8) - 1.5);
});
