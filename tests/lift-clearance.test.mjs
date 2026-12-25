import assert from 'node:assert/strict';
import test from 'node:test';
import { CLEAR, clearLanes, lanesIndex, treeSize } from '../js/lift-clearance.js';

const ground = () => 0, SPRUCE = 3;
const lane = { id: 'tram', ropes: [[{ x: 0, y: 12, z: 0 }, { x: 0, y: 60, z: 400 }]], half: 1.6, drop: 8.6, feet: [{ x: 6, z: 200 }] };

test('a tree in a cabin\'s way goes, the wood deep under it and beside it stays', () => {
  const at = lanesIndex([lane], ground), tree = (x, z, scale = 1) => ({ x, z, scale, species: SPRUCE });
  assert.equal(at(tree(0, 40)), 'tram', 'low over the valley');
  assert.equal(at(tree(1, 380)), null, 'its top 20 m up, the floor at 49');
  assert.equal(at(tree(16, 40)), null, 'beside the lane');
  // (the floor 5.7 m over the ground there: a spruce is a cone, narrower the higher the cabin passes)
  const { h, r } = treeSize(tree(0, 0)), wide = r * (1 - (12 + 4.8 - 8.6 - CLEAR.under) / h), edge = 1.6 + CLEAR.side + wide;
  assert.equal(at(tree(edge - 0.2, 40)), 'tram', 'its crown reaches in');
  assert.equal(at(tree(edge + 0.2, 40)), null, 'just clear of it');
  assert.equal(at(tree(6, 203, 0.3)), 'tram', 'in the pylon\'s legs');
  assert.equal(at(tree(0, 100, 0.05)), null, 'a seedling under the floor');
});

test('a T-bar drags its riders over the ground: nothing stands there, whatever its height', () => {
  const sites = [{ x: 0, z: 100, scale: 0.1, species: 7 }, { x: 0, z: 300, scale: 1, species: SPRUCE }, { x: 30, z: 100, scale: 1, species: SPRUCE }];
  assert.deepEqual(clearLanes(sites, [{ ...lane, id: 'bar', drop: Infinity, feet: [] }], ground), { bar: 2 });
  assert.deepEqual(sites.map((t) => t.x), [30]);
});
