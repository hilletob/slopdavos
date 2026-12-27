// Parts of one building with the same floor share the lowest base (js/swissbuildings3d.js sharedBase): no gap under a wing
import assert from 'node:assert/strict';
import test from 'node:test';
import { sharedBase } from '../js/swissbuildings3d.js';

const box = (x0, x1, z0, z1) => [x0, 0, z0, x1, 0, z0, x1, 0, z1, x0, 0, z1];
/** Bases after sharing, of boxes [x0, x1, z0, z1] with their floors and bases */
function bases(list, standing) {
  const positions = list.flatMap((b) => box(...b.box)), batch = list.flatMap((_, i) => [i, i, i, i]);
  const floor = new Map(list.map((b, i) => [i, b.floor])), sockel = new Map(list.map((b, i) => [i, b.base]));
  sharedBase(floor, sockel, positions, batch, batch.length, standing);
  return [...sockel.values()];
}

test('a wing within the house goes down as deep as the house', () => {
  assert.deepEqual(bases([{ box: [0, 20, 0, 20], floor: 0, base: -4 }, { box: [2, 10, 2, 10], floor: 0.05, base: -1 }]), [-4, -4]);
});
test('a neighbour in the row, another floor and a house taken away keep their own', () => {
  const house = { box: [0, 20, 0, 20], floor: 0, base: -4 };
  assert.deepEqual(bases([house, { box: [18, 38, 0, 20], floor: 0, base: -1 }]), [-4, -1]);
  assert.deepEqual(bases([house, { box: [2, 10, 2, 10], floor: 1, base: -1 }]), [-4, -1]);
  assert.deepEqual(bases([house, { box: [2, 10, 2, 10], floor: 0, base: -1 }], (b) => b !== 0), [-4, -1]);
});
