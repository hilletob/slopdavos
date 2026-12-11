import test from 'node:test';
import assert from 'node:assert/strict';
import { FLAT_FLAG, DOOR_FLAG, GARAGE_FLAG, packHeight, unpackHeight, alongWall, townWallColour, townRoofColour, WALL_PALETTE, ROOF_PALETTE, balconySide, hasBalconies,
  packWall, unpackWall, packOrigin, unpackOrigin, ORIGIN_PACKED, encodeGround, decodeGround, bayWidth, bayLayout, bayAt, doorBayAt, balconyBay, groupWalls, entranceWall, roadIndex } from '../js/town-houses.js';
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

test('the wall flags and the wall pack into one float exactly', () => {
  assert.ok(DOOR_FLAG >= 2 * FLAT_FLAG && GARAGE_FLAG >= 2 * DOOR_FLAG && GARAGE_FLAG * 2 === 256);
  for (const [k, L, d] of [[3, 0, 0], [3 + FLAT_FLAG + DOOR_FLAG, 17.3, 2], [8 + RURAL_FLAG + GARAGE_FLAG + DOOR_FLAG + FLAT_FLAG, 511.5, 63], [4, 2.6, 0]]) {
    const z = Math.fround(packWall(k, L, d));
    assert.ok(z < 2 ** 24 && Number.isInteger(z));
    const w = unpackWall(z);
    assert.equal(w.kindFlags, k);
    assert.ok(Math.abs(w.length - L) <= 0.25);
    assert.equal(w.doorBay, d);
  }
});

test('the ground under a wall in the colour alpha, the roofs\' 255 kept free', () => {
  for (const g of [-12.7, -3.24, 0, 1.06, 12.7]) assert.ok(Math.abs(decodeGround(encodeGround(g)) - g) <= 0.051);
  assert.equal(encodeGround(40), 254);
  assert.equal(encodeGround(-40), 0);
});

test('bays: whole bays centred on the wall, the door bay off the corners', () => {
  for (const r of [0, 0.3, 0.77]) { const w = bayWidth(r); assert.ok(w >= 2.7 && w <= 3.4); }
  const { n, margin } = bayLayout(16, 3);
  assert.equal(n, 5); assert.ok(Math.abs(margin - 0.5) < 1e-9);
  assert.equal(bayAt(0.2, 16, 3), -1); // in the corner's margin
  assert.equal(bayAt(8, 16, 3), 2); // the middle bay
  assert.equal(bayAt(15.8, 16, 3), 5);
  assert.equal(doorBayAt(0.5, 16, 3), 1, 'not the corner bay');
  assert.equal(doorBayAt(8.4, 16, 3), 2);
  assert.equal(doorBayAt(1, 5, 3), 0, 'a short wall: its one bay');
});

test('balconies in groups of one to three bays, never in the corner bays', () => {
  for (let k = 0; k < 50; k++) {
    const r = (k + 0.5) / 50, n = 9, bays = [];
    for (let i = 0; i < n; i++) bays.push(balconyBay(i, n, r));
    assert.ok(!bays[0] && !bays[n - 1], 'closed corners');
    assert.ok(bays.some(Boolean), 'some balconies');
    // runs of at most three, a gap between
    let run = 0;
    for (const b of bays) { run = b ? run + 1 : 0; assert.ok(run <= 3); }
  }
  assert.ok(balconyBay(0, 2, 0.5) && balconyBay(1, 2, 0.5), 'a two-bay wall: one balcony across it');
  assert.ok(!balconyBay(2, 2, 0.5) && !balconyBay(-1, 3, 0.5), 'not in the margins');
  assert.ok(balconyBay(0, 0, 0.5, false), 'an unmeasured wall: the band as before');
});

test('wall planes and the entrance facing the road', () => {
  const { of, planes } = groupWalls([{ nx: 0, nz: 1, d: 10 }, { nx: 0, nz: 1, d: 10.1 }, { nx: 1, nz: 0, d: 4 }, { nx: 0, nz: 1, d: 13 }]);
  assert.deepEqual([...of], [0, 0, 1, 2]);
  assert.equal(planes.length, 3);
  const walls = [{ nx: 0, nz: 1, x: 0, z: 5, length: 12 }, { nx: 0, nz: -1, x: 0, z: -5, length: 12 }, { nx: 1, nz: 0, x: 6, z: 0, length: 10 }, { nx: -1, nz: 0, x: -6, z: 0, length: 1 }];
  assert.equal(entranceWall(walls, 0, 20), 0, 'the road to the south: the south wall');
  assert.equal(entranceWall(walls, 30, -2), 2, 'to the east: the east wall');
  assert.equal(entranceWall(walls, -30, 0), -1, 'only a sliver of wall faces it');
  const near = roadIndex([{ kind: 'residential', pts: [0, 0, 100, 0] }, { kind: 'path', pts: [0, 5, 100, 5] }]);
  assert.deepEqual(near(50, 8).map((v) => +v.toFixed(3)), [50, 0, 8], 'paths are no entrance roads');
  assert.equal(near(50, 200), null);
});

test('a town house\'s r and storey origin in one float, the side valleys\' r untouched', () => {
  for (const [r, o] of [[-1, 0], [0.123, 1.37], [0.999, -10], [0.5, 30], [0.01, 2.2]]) {
    const x = Math.fround(packOrigin(r, o));
    assert.ok(Number.isInteger(x) && x < 2 ** 24 && x >= ORIGIN_PACKED);
    const u = unpackOrigin(x);
    assert.ok(Math.abs(u.r - r) <= 1 / 1024 + 1e-9, `r ${r} -> ${u.r}`);
    assert.ok(Math.abs(u.origin - o) <= 0.051, `origin ${o} -> ${u.origin}`);
  }
  assert.deepEqual(unpackOrigin(0.37), { r: 0.37, origin: 0 });
  assert.deepEqual(unpackOrigin(-1), { r: -1, origin: 0 });
});
