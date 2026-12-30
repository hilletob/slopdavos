import assert from 'node:assert/strict';
import test from 'node:test';
import { tlmRoadWidths } from '../tools/tlm-road-widths.mjs';
import { worldToLv95 } from '../js/davos-frame.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { buildRoadNetwork } from '../js/road-network.js';

const line = (objektart, ...pts) => ({ properties: { objektart }, geometry: { type: 'MultiLineString', coordinates: [pts.map(([x, z]) => { const p = worldToLv95(x, z); return [p.E, p.N]; })] } });
const way = (id, pts, name = '', nodes = []) => ({ id, name, nodes, pts });

test('a forest road takes the width of its swissTLM3D class, one that lies in it stays', () => {
  const T = tlmRoadWidths([line(11, [0, 0], [200, 0]), line(15, [0, 100], [200, 100])], [way(1, [[0, 1], [200, 1]]), way(2, [[0, 101], [200, 101]])], []);
  assert.equal(T.widthOf(1, 'track', 2.6, false), 3.5);
  assert.equal(T.widthOf(1, 'track', 1.8, true), 3.5);
  assert.equal(T.widthOf(1, 'track', 3, true), null, 'a tag in the class');
  assert.equal(T.widthOf(1, 'unclassified', 6, false), 3.5);
  assert.equal(T.widthOf(2, 'track', 2.6, false), null);
  assert.equal(T.widthOf(2, 'unclassified', 6, false), 2.8);
  assert.equal(T.widthOf(2, 'path', 1.1, false), 2.2);
  assert.equal(T.widthOf(2, 'footway', 1.1, false), null);
});

test('a path beside a road is not the road, nor is one that crosses it', () => {
  const T = tlmRoadWidths([line(11, [0, 0], [200, 0])], [way(1, [[0, 0.5], [200, 0.5]]), way(2, [[0, 5], [200, 5]]), way(3, [[100, -60], [100, 60]])], []);
  assert.equal(T.match(1).cls, 11);
  assert.equal(T.match(2).cls, 0);
  assert.equal(T.match(3).cls, 0);
});

test('a street in the settlement is as wide as its paving measures, within its class, all pieces of it one street', () => {
  const houses = Array.from({ length: 40 }, (_, i) => [i * 5, 15]);
  const ways = [way(1, [[0, 0], [200, 0]], 'Gasse', [1, 2]), way(2, [[200, 0], [240, 0]], 'Gasse', [2, 3]), way(3, [[0, 40], [200, 40]])];
  const T = (measured) => tlmRoadWidths([line(11, [0, 0], [240, 0]), line(16, [0, 40], [200, 40])], ways, houses, measured);
  assert.equal(T().widthOf(1, 'residential', 6, false), 3.5, 'not measured');
  assert.equal(T({ 1: 3.9 }).widthOf(1, 'residential', 6, false), 3.9);
  assert.equal(T({ 1: 7.5 }).widthOf(1, 'residential', 6, false), 4.2, 'a forecourt beside it');
  assert.equal(T().match(1).street, T().match(2).street);
  assert.equal(T().widthOf(3, 'service', 3.5, false), null, 'a drive of the 1m class');
  assert.equal(T().widthOf(1, 'track', 2.6, false), 3.5, 'a track is a farm road wherever it runs');
});

test('the geodata has the roads as wide as surveyed', () => {
  const width = (id) => DAVOS_DATA.roads.find((r) => r.id === id).width;
  assert.equal(width('w532042373'), 3.5, 'Zügenstrasse');
  assert.equal(width('w231976414'), 3.5, 'Sapünerstrasse');
  assert.equal(width('w231976415'), 2.8, 'Hautweg');
  assert.equal(width('w41952830'), 3.5, 'Bahnhofstrasse, Wiesen');
  assert.equal(width('w26127865'), 4.2, 'Mattawaldstrasse');
  assert.equal(width('w213211117'), 3.1, 'Hitzenbodenstrasse');
  assert.equal(width('w26149612'), 5, 'Hertistrasse: 5 m of carriageway and 1.5 m of pavement, the 6.5 m of paving on the aerial image');
  assert.equal(width('w37352306'), 5, 'Obere Strasse, as the cadastral survey has it');
});

test('the traffic still reaches Jenisberg, its lanes nearer the middle of the narrow roads', () => {
  const info = console.info; console.info = () => {};
  const { edges } = buildRoadNetwork([], []); console.info = info;
  const there = edges.filter((e) => Math.hypot(e.x0 + 7497, e.z0 - 11391) < 500);
  assert.ok(there.length > 20, `${there.length} edges`);
  assert.ok(there.every((e) => e.lanes.every((o) => o <= 1.3 + 1e-9 || e.half > 2.3)));
});
