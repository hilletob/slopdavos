import test from 'node:test';
import assert from 'node:assert/strict';
import { FISTS, onBar } from '../js/character/hands.js';
import { carving } from '../js/character/moves.js';
import { tucking } from '../js/character/freeride.js';
import { breeched } from '../js/character/in-game.js';
import { OUTFITS, POSES } from '../js/mission-people.js';
import '../js/schwinger-figures.js';

// tests/character-holds.test.mjs
// What the mission's people hold and how wide a skier stands.

test('both hands round one bar: the little fingers away from each other', () => {
  const own = onBar({}, { x: 0.2, y: 1, z: 0 }, { x: -0.2, y: 1, z: 0 });
  assert.deepEqual(own.hand.map((h) => h.along.map((v) => v + 0)), [[1, 0, 0], [-1, 0, 0]]);
  assert.equal(own.curl, FISTS.curl);
});

test('what is lifted and carried is gripped, a patient is not', () => {
  assert.ok(POSES.carry.grips && POSES.stoop.grips);
  assert.ok(!POSES.tend.grips && !POSES.kneel.grips);
});

test('the skis go apart with the turn', () => {
  const wide = (p) => Math.hypot(p.feet[0][0] - p.feet[1][0], p.feet[0][1] - p.feet[1][1]);
  for (const pose of [(l) => carving(l), (l) => tucking(l)]) for (const l of [-0.8, 0.8]) assert.ok(wide(pose(l)) > wide(pose(0)) + 0.12, `${wide(pose(l))}`);
});

test('the wrestlers wear their breeches over the trousers, nobody else does', () => {
  for (const id of ['schwSenn', 'schwTurner', 'schwKingB']) assert.ok(breeched(OUTFITS[id]), id);
  for (const id of Object.keys(OUTFITS).filter((n) => !n.startsWith('schw'))) assert.ok(!breeched(OUTFITS[id]), id);
});
