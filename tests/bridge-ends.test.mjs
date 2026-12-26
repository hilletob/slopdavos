import test from 'node:test';
import assert from 'node:assert/strict';
import { fitBridgeEnds } from '../js/bridge-ends.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { BRIDGE_ENDS, deckHeight, groundHeight } from '../js/terrain.js';

const roads = () => [
  { id: 'w', kind: 'tertiary', width: 7, pts: [-60, 0, -20, 0, -3, 0] },
  { id: 'b', kind: 'tertiary', width: 7, bridge: true, ys: [0, 0.5], pts: [-3, 0, 3, 0] },
  { id: 'e', kind: 'tertiary', width: 7, pts: [3, 0, 5, 0, 60, 0] }
];
// a stream 4 m wide, a metre and a half deep, under the road at 45 degrees
const stream = (x, z) => (Math.abs(x - z) < 2.9 ? {} : null), ground = (x, z) => (stream(x, z) ? -1.5 : 0);

test('a bridge over a slanting stream reaches out until its carriageway is on firm ground, and lies level with the road', () => {
  const list = roads(), [w, b, e] = list, done = fitBridgeEnds(list, ground, stream);
  assert.equal(done.length, 2);
  assert.ok(b.pts[0] < -6.5 && b.pts[2] > 6.5, `${b.pts}`);
  for (const x of [b.pts[0], b.pts[2]]) for (const z of [-3.6, 3.6]) assert.equal(ground(x, z), 0, 'the corner of the carriageway');
  assert.deepEqual([w.pts.slice(-2), e.pts.slice(0, 2)], [b.pts.slice(0, 2), b.pts.slice(2)], 'the roads begin where it ends');
  assert.equal(e.pts.length, 4, 'the point it went past is gone');
  assert.ok(b.ys.every((y) => Math.abs(y) < 0.02), `${b.ys}`);
  assert.equal(fitBridgeEnds(list, ground, stream).length, 0, 'once only');
});

test('it stops before the next way that joins, and leaves an end alone where a third begins', () => {
  const list = roads(); list.push({ id: 'x', kind: 'service', width: 4, pts: [5, 0, 5, 40] }, { id: 'y', kind: 'service', width: 4, pts: [-3, 0, -3, 40] });
  fitBridgeEnds(list, ground, stream);
  assert.deepEqual([list[1].pts[0], list[1].pts[2]], [-3, 3.5]);
});

test('the Dischmastrasse over the Dischmabach: no step at either end', () => {
  const r = DAVOS_DATA.roads.find((q) => q.id === 'w99067154'), P = r.pts, L = Math.hypot(P[2] - P[0], P[3] - P[1]), ux = (P[2] - P[0]) / L, uz = (P[3] - P[1]) / L;
  for (const [x, z, s] of [[P[0], P[1], -1], [P[2], P[3], 1]]) for (const o of [-3, 0, 3]) {
    const X = x + ux * s * 1.2 - uz * o, Z = z + uz * s * 1.2 + ux * o, d = deckHeight(x, z) - groundHeight(X, Z);
    assert.ok(d > -0.3 && d < 0.55, `${s} ${o}: ${d}`); // (the ground falls away across the road)
  }
  assert.ok(BRIDGE_ENDS.length > 150);
});
