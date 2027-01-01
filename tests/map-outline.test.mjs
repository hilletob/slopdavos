// The mapped area's outline (js/davos-frame.js FIELDS): one piece of whole fields, its edge for those who move in it and for the map's drawing
import test from 'node:test';
import assert from 'node:assert/strict';
import { FIELD, FIELDS, FRAME, WORLD_BOUNDS, clampToMap, inMap, mapOutline, nearMap, wayBackToMap, wellInMap } from '../js/davos-frame.js';

const on = FIELDS.flatMap((row, j) => [...row].map((c, i) => [i, j, c])).filter(([, , c]) => c === '#');

test('the fields fill the rectangle of the frame, in whole chunks of the grid, and hang together', () => {
  assert.equal(FIELD % FRAME.terrainCell, 0);
  assert.equal(WORLD_BOUNDS[2] - WORLD_BOUNDS[0], FIELDS[0].length * FIELD);
  assert.equal(WORLD_BOUNDS[3] - WORLD_BOUNDS[1], FIELDS.length * FIELD);
  for (const row of FIELDS) assert.equal(row.length, FIELDS[0].length);
  const left = new Set(on.map(([i, j]) => `${i},${j}`)), stack = [[on[0][0], on[0][1]]];
  left.delete(`${on[0][0]},${on[0][1]}`);
  while (stack.length) {
    const [i, j] = stack.pop();
    for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) if (left.delete(`${a},${b}`)) stack.push([a, b]);
  }
  assert.equal(left.size, 0, 'an island');
});

test('places: Davos, Wiesen, Filisur and the Parsenn lie on the map, Langwies and Medergen do not', () => {
  for (const [name, x, z] of [['Davos Platz', -628, 450], ['Wiesen', -8326, 11367], ['Filisur', -10838, 13721], ['Landwasserviadukt', -11346, 13110], ['Weissfluhjoch', -1927, -4089], ['Totalp', -512, -5941], ['Schiferbahn', -1777, -7679]]) assert.ok(wellInMap(x, z, 100), name);
  for (const [name, x, z] of [['Langwies', -9405, -2383], ['Litzirüti', -9648, 15], ['Medergen', -7075, -1068]]) assert.ok(!nearMap(x, z, 300), name);
});

test('held in the map: a place in it stays, one outside comes to the edge, a helicopter gets so far beyond', () => {
  for (let n = 0; n < 400; n++) {
    const x = WORLD_BOUNDS[0] - 2000 + ((n * 7919) % 28000), z = WORLD_BOUNDS[1] - 2000 + ((n * 104729) % 27000), p = clampToMap(x, z, 8), h = clampToMap(x, z, -1200);
    assert.ok(inMap(p.x, p.z), `${x},${z} -> ${p.x},${p.z}`);
    if (wellInMap(x, z, 8)) assert.deepEqual(p, { x, z });
    const q = clampToMap(h.x, h.z);
    assert.ok(Math.hypot(q.x - h.x, q.z - h.z) < 1200.01);
    // (held once is held: no creeping along the edge)
    const again = clampToMap(p.x, p.z, 8);
    assert.ok(Math.hypot(again.x - p.x, again.z - p.z) < 0.01);
  }
});

test('the way back: none in the middle, towards the map at its edge and beyond', () => {
  assert.equal(wayBackToMap(0, 0, 600), null);
  for (const [x, z] of [[-5900, 1000], [-8000, -2000], [11300, 5000], [0, -9500], [-12400, 14000]]) {
    const a = wayBackToMap(x, z, 600), before = clampToMap(x, z), d = Math.hypot(before.x - x, before.z - z);
    assert.ok(a !== null);
    const at = (s) => [x + Math.sin(a) * s, z + Math.cos(a) * s];
    assert.ok(inMap(...at(d + 1500)) || inMap(...at(d + 800)), `${x},${z}: heading ${a.toFixed(2)}`);
  }
});

test('the outline: closed rings round as much as the fields', () => {
  let area = 0;
  for (const ring of mapOutline()) {
    assert.ok(ring.length >= 8);
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
      assert.ok(ring[i] === ring[j] || ring[i + 1] === ring[j + 1], 'along the grid');
      area += (ring[j] * ring[i + 1] - ring[i] * ring[j + 1]) / 2;
    }
  }
  assert.equal(Math.abs(area), on.length * FIELD * FIELD);
});
