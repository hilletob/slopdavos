import test from 'node:test';
import assert from 'node:assert/strict';
import { QUALITY } from '../js/quality.js';
import { markWorldReady } from '../js/world-ready.js';
import { buildTurn, createBuildTurns } from '../js/build-turns.js';
import { createSceneryQueue } from '../js/frame-guard.js';

test('while the game loads a builder goes on by itself, once one plays on the phone only in its turn', async (t) => {
  const was = QUALITY.mobile;
  t.after(() => { QUALITY.mobile = was; });
  QUALITY.mobile = true;
  await buildTurn();
  markWorldReady();
  let on = 0;
  buildTurn(30).then(() => on++); buildTurn().then(() => on++);
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(on, 0);
  const turn = createBuildTurns();
  assert.equal(turn(false), 'streets');
  await null; await null;
  assert.equal(on, 1, 'one a frame');
  assert.equal(turn(false), 'streets');
  assert.equal(turn(false), null);
  await buildTurn(); // (early in its turn a builder goes straight on)
  let late = false;
  buildTurn(0, performance.now() + 50).then(() => { late = true; });
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(late, false, 'its share used up: it waits');
  assert.equal(turn(false), 'streets');
  QUALITY.mobile = false;
  await buildTurn(); // (the desktop has no turns)
});

test('one builder a frame: the ground never more than twice in a row, houses and streets one after the other', async (t) => {
  const was = QUALITY.mobile;
  t.after(() => { QUALITY.mobile = was; });
  QUALITY.mobile = true;
  const turn = createBuildTurns(), scenery = createSceneryQueue();
  const others = () => scenery.frame(0, () => true, () => false);
  await new Promise((resolve) => setTimeout(resolve, 20)); // (the last turn's share is over)
  for (let i = 0; i < 40; i++) buildTurn();
  const had = Array.from({ length: 60 }, (_, i) => turn(i >= 30, others));
  assert.ok(!had.join(' ').includes('ground ground ground'));
  const calm = had.slice(14, 30);
  assert.equal(calm.filter((h) => h === 'others').length, 8);
  assert.equal(calm.filter((h) => h === 'streets').length, 8);
  assert.ok(had.slice(30).includes('streets') && had.slice(30).includes('others'), 'the ground starves nobody');
});
