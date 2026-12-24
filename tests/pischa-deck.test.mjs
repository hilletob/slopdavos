// The Pischabahn's parking deck (js/pischa-deck-data.js): two storeys, their heights and the ways onto them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TERRAIN, addLevelArea, addStorey, cameraGround, groundHeight, storeyCuts, surfaceHeight } from '../js/terrain.js';
import { COLUMNS, DECK_BAYS, DECK_CUTS, LENGTHS, PIECES, PISCHA_DECK_WAYS, RAMP, STAIRS, STOREY, WIDTH, deckAt, deckPoint, floorAt, locate, nearDeck, rampAt, rampPoint, rampRing } from '../js/pischa-deck-data.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';

const ground = (x, z) => groundHeight(x, z), floor = (x, z) => floorAt(x, z, ground);
addStorey({ minX: 4889, maxX: 5006.3, minZ: -981.9, maxZ: -896, deck: deckAt, floor, cuts: DECK_CUTS });
addLevelArea(rampRing().flat(), (x, z) => rampAt(x, z, ground));

/** Walks from point to point in steps of `step` m from the height y0 on: the heights stood on */
function walk(points, y0, step = 0.15) {
  const ys = [];
  let y = y0;
  for (let k = 1; k < points.length; k++) {
    const [a, b] = [points[k - 1], points[k]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step);
    for (let i = 1; i <= n; i++) { y = surfaceHeight(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, y); ys.push(y); }
  }
  return ys;
}
const steepest = (ys) => Math.max(...ys.slice(1).map((y, i) => Math.abs(y - ys[i])));
const aisle = (from, to) => { const out = []; for (let i = from; i <= to; i++) out.push(deckPoint(i, i === from ? 0.02 : 0, 0.5)); out.push(deckPoint(to, 0.98, 0.5)); return out; };

test('a place on the deck is found again, and the cuts cover it', () => {
  assert.ok(TERRAIN);
  for (let i = 0; i < PIECES; i++) for (const t of [0.05, 0.4, 0.9]) for (const s of [0.05, 0.5, 0.95]) {
    const p = locate(...deckPoint(i, t, s));
    assert.ok(p && p.i === i && Math.abs(p.t - t) < 0.01 && Math.abs(p.s - s) < 0.01, `${i} ${t} ${s}`);
  }
  assert.equal(locate(4900, -940), null);
  assert.equal(storeyCuts(4890, -980, 5000, -900).length, PIECES);
});

test('one drives through the storey and over the deck, each at its own height', () => {
  const west = deckPoint(0, -0.06, 0.5), east = deckPoint(2, 1.06, 0.5);
  const under = walk([west, ...aisle(0, 2), east], groundHeight(...west));
  assert.ok(steepest(under) < 0.25, `a step of ${steepest(under).toFixed(2)} m in the storey below`);
  const over = walk(aisle(0, 2), deckAt(...deckPoint(0, 0.02, 0.5)));
  assert.ok(steepest(over) < 0.03);
  for (const [x, z] of aisle(0, 2)) {
    const d = deckAt(x, z);
    assert.ok(Math.abs(surfaceHeight(x, z, d + 0.4) - d) < 1e-9 && Math.abs(surfaceHeight(x, z, d - STOREY + 0.4) - floor(x, z)) < 1e-9);
    assert.ok(cameraGround(x, z, floor(x, z) + 0.2) < d - 2, 'the camera stays below with the player');
  }
});

test('the ramp and the stairs lead up without a step too high', () => {
  const m = (RAMP.from + RAMP.to) / 2, foot = rampPoint(m, RAMP.out + 2);
  const up = walk([foot, rampPoint(m, 0.02), deckPoint(0, m / LENGTHS[0], 0.5)], groundHeight(...foot));
  assert.ok(steepest(up) < 0.12, `ramp: ${steepest(up).toFixed(2)}`);
  assert.ok(Math.abs(up.at(-1) - deckAt(...deckPoint(0, m / LENGTHS[0], 0.5))) < 1e-9, 'on the deck');
  const s = STAIRS.depth / 2 / WIDTH, top = deckPoint(0, (STAIRS.to + 2) / LENGTHS[0], s), low = deckPoint(0, (STAIRS.from + 1) / LENGTHS[0], s);
  const down = walk([top, low], deckAt(...top));
  assert.ok(steepest(down) < 0.25, `stairs down: ${steepest(down).toFixed(2)}`);
  assert.ok(Math.abs(down.at(-1) - floor(...low)) < 1e-9, 'in the storey below');
  const back = walk([low, top], floor(...low));
  assert.ok(Math.abs(back.at(-1) - deckAt(...top)) < 1e-9, 'and up again');
});

test('the bays lie on the deck, clear of the columns, each with a key of its own', () => {
  assert.equal(new Set(DECK_BAYS.map((b) => b.key)).size, DECK_BAYS.length);
  assert.ok(DECK_BAYS.length > 150);
  for (const b of DECK_BAYS) {
    for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) assert.ok(locate(b.x + b.ux * a * 2.45 - b.uz * c * 1.2, b.z + b.uz * a * 2.45 + b.ux * c * 1.2, 0.1), 'a bay over the edge');
    if (b.storey !== 'lower') { assert.ok(Number.isFinite(deckAt(b.x, b.z))); continue; }
    for (const [x, z] of COLUMNS) {
      const along = Math.abs((x - b.x) * b.ux + (z - b.z) * b.uz), across = Math.abs((x - b.x) * -b.uz + (z - b.z) * b.ux);
      assert.ok(along > 2.4 || across > 1.1, 'a column in a bay');
    }
  }
  assert.ok(nearDeck(...rampPoint(43, 5)) && !nearDeck(4960, -960));
  // (the streets it draws itself are not laid on the ground as well)
  for (const id of PISCHA_DECK_WAYS) assert.ok(!DAVOS_DATA.roads.some((r) => r.id === id), id);
});
