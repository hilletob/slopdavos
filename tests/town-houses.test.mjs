import test from 'node:test';
import assert from 'node:assert/strict';
import { FLAT_FLAG, packHeight, unpackHeight, alongWall, townWallColour, townRoofColour, WALL_PALETTE, ROOF_PALETTE, balconySide, hasBalconies } from '../js/town-houses.js';
import { RURAL_FLAG } from '../js/rural-houses.js';
import { FACADE } from '../js/gwr.js';

const luma = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const sat = (c) => Math.max(...c) - Math.min(...c);

test('the flags on the facade kind do not collide', () => {
  assert.ok(FLAT_FLAG > RURAL_FLAG && FLAT_FLAG >= 2 * RURAL_FLAG);
  for (const k of Object.values(FACADE)) assert.ok(k < RURAL_FLAG);
});

test('height and storey height pack into one number and back', () => {
  for (const [h, s] of [[0, 0], [9.37, 2.95], [23.4, 0], [61.2, 3.31], [4.05, 7.5]]) {
    const w = Math.fround(packHeight(h, s)); // (a float attribute)
    const { height, storeyH } = unpackHeight(w);
    assert.ok(Math.abs(height - h) <= 0.051, `height ${h} -> ${height}`);
    assert.ok(Math.abs(storeyH - s) < 0.005, `storey ${s} -> ${storeyH}`);
  }
});

test('the coordinate along a wall runs along it', () => {
  // a wall facing south (normal +z) runs east-west: along = x
  assert.equal(alongWall(12, 40, 0, 1), 12);
  // facing west: along = z
  assert.equal(Math.abs(alongWall(12, 40, -1, 0)), 40);
  // the back wall counts the same way as the front
  assert.equal(alongWall(12, 40, 0, -1), 12);
  // on a wall at 45°, two points 1 m apart along it lie 1 m apart (the old formula stood still there)
  const k = Math.SQRT1_2;
  assert.ok(Math.abs(Math.abs(alongWall(k, -k, k, k) - alongWall(0, 0, k, k)) - 1) < 1e-9);
  assert.ok(Math.abs(Math.abs(alongWall(k, k, k, -k) - alongWall(0, 0, k, -k)) - 1) < 1e-9);
});

test('wall colours: light plaster, a few stronger, bigger blocks paler', () => {
  const all = [];
  for (let i = 0; i < 400; i++) all.push(townWallColour((i + 0.5) / 400, (i * 37 % 100) / 100, { height: 10, area: 150 }));
  for (const c of all) {
    assert.ok(luma(c) > 0.25 && luma(c) < 0.86, `light plaster, not glaring white: ${c}`);
    assert.ok(c.every((v) => v >= 0 && v <= 1));
  }
  const stronger = all.filter((c) => sat(c) > 0.37).length; // (ochre-yellow, salmon: linear rgb)
  assert.ok(stronger > 10 && stronger < 120, `a few stronger colours (${stronger} of 400)`);
  // variety: several distinct hues
  assert.ok(new Set(all.map((c) => c.map((v) => v.toFixed(1)).join())).size >= 6);
  // a 30 m block of 1500 m² is paler (less saturated) than a small house of the same draw
  for (const r of [0.6, 0.85, 0.9]) {
    const small = townWallColour(r, 0.5, { height: 9, area: 120 }), big = townWallColour(r, 0.5, { height: 30, area: 1500 });
    assert.ok(sat(big) < sat(small), `paler block (${r})`);
  }
  assert.ok(Math.abs(WALL_PALETTE.reduce((s, [, w]) => s + w, 0) - 1) < 1e-9);
});

test('roof colours: dark greys and tiles, copper only on old houses, gravel for flat roofs', () => {
  assert.ok(Math.abs(ROOF_PALETTE.reduce((s, [, w]) => s + w, 0) - 1) < 1e-9);
  const isCopper = (c) => c[1] > c[0] * 1.3 && c[1] > c[2];
  let copperOld = 0;
  for (let i = 0; i < 200; i++) {
    const r = (i + 0.5) / 200;
    const young = townRoofColour(r, 0.5, true, false), old = townRoofColour(r, 0.5, true, true);
    assert.ok(!isCopper(young), 'no copper on a newer house');
    if (isCopper(old)) copperOld++;
    assert.ok(luma(young) < 0.2, `a pitched roof reads darker than the walls: ${young}`);
  }
  assert.ok(copperOld > 0 && copperOld < 25);
  const flat = townRoofColour(0.3, 0.4, false);
  assert.ok(sat(flat) < 0.03 && luma(flat) > 0.08 && luma(flat) < 0.3, `gravel grey: ${flat}`);
});

test('balconies on the sunny sides of blocks of flats', () => {
  assert.equal(balconySide(0, 1), 1); // south
  assert.equal(balconySide(-1, 0), 1); // west
  assert.equal(balconySide(0, -1), 0); // north
  assert.equal(balconySide(1, 0), 0); // east
  assert.ok(balconySide(-0.7071, 0.7071) === 1); // south-west
  assert.ok(hasBalconies(FACADE.TOWNHOUSE, 4, 0.2));
  assert.ok(!hasBalconies(FACADE.TOWNHOUSE, 2, 0.2), 'not on two-storey houses');
  assert.ok(!hasBalconies(FACADE.HOTEL, 6, 0.1), 'hotels keep their own');
  assert.ok(!hasBalconies(FACADE.CHALET, 3, 0.1), 'chalets keep their timber');
  assert.ok(hasBalconies(FACADE.PLAIN, 5, 0.2) && !hasBalconies(FACADE.PLAIN, 5, 0.5), 'a share of the plain blocks');
});
