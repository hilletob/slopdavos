import assert from 'node:assert/strict';
import test from 'node:test';
import { createWorldDrawBudget, renderEmptyFrame } from '../js/shader-warmup.js';

test('initializing the post effects leaves the world hidden only during that draw', () => {
  const scene = { visible: true };
  const failure = new Error('test error');
  assert.throws(() => renderEmptyFrame({ render() {
    assert.equal(scene.visible, false);
    throw failure;
  } }, scene), failure);
  assert.equal(scene.visible, true);
});

test('shader creation can defer a draw before the geometry budget is reached', () => {
  const world = {}, material = { version: 0 };
  const objects = [{ geometry: {} }, { geometry: {} }];
  let shaders = 0;
  const renderer = { renderObject() { shaders += 2; } };
  const budget = createWorldDrawBudget(renderer, world, () => shaders, { drawsPerFrame: 48, shadersPerFrame: 2 });
  budget.begin();
  for (const object of objects) renderer.renderObject(object, world, null, object.geometry, material);
  assert.equal(shaders, 2);
  assert.equal(budget.end(), 1);
});

test('the WebGPU draw budget stages cold objects while existing objects and post effects still draw', () => {
  const world = {}, offscreen = {};
  const material = { version: 0 };
  const first = { geometry: {} }, second = { geometry: {} }, third = { geometry: {} };
  const rendered = [];
  let shaders = 0;
  const renderer = {
    renderObject(object, scene) {
      rendered.push({ object, scene });
      if (scene === world && object === first && shaders === 0) shaders += 2;
    }
  };
  const budget = createWorldDrawBudget(renderer, world, () => shaders, { drawsPerFrame: 1, shadersPerFrame: 2 });
  const draw = (object, scene = world) => renderer.renderObject(object, scene, null, object.geometry, material);
  budget.begin();
  draw(first);
  draw(second);
  draw(third, offscreen);
  assert.equal(budget.end(), 1);
  assert.deepEqual(rendered.map(({ object }) => object), [first, third]);

  // A budgeted drop never marks the object ready. Cached objects don't use the next frame's slot.
  budget.begin();
  draw(first);
  draw(second);
  draw(third);
  assert.equal(budget.end(), 1);
  assert.deepEqual(rendered.map(({ object }) => object), [first, third, first, second]);

  budget.begin();
  draw(third);
  draw(first);
  assert.equal(budget.end(), 0);
  assert.equal(budget.info().maxNewDraws, 1);

  // Replacing an object's geometry consumes a slot again.
  first.geometry = {};
  budget.begin();
  draw(first);
  draw(second);
  assert.equal(budget.end(), 0);
  assert.equal(budget.info().deferredFrames, 2);
});
