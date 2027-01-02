import assert from 'node:assert/strict';
import test from 'node:test';
import { createWorldDrawBudget, lateShaders, renderEmptyFrame } from '../js/shader-warmup.js';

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

test('what is far off gets its shaders after the picture: asked for first, each drawn once, and nothing is left waiting', async () => {
  const world = { visible: true, parent: null }, drawn = [], built = [];
  const thing = (name, visible = true) => ({ name, visible, parent: world, frustumCulled: true });
  const renderer = {
    renderObject(o) { drawn.push(o.name); this._pipelines.getForRender({ scene: world, object: o }); },
    _pipelines: { getForRender(r, promises = null) { if (promises) { let done; promises.push(new Promise((resolve) => { done = resolve; })); built.push(done); } return r; } }
  };
  const late = lateShaders(renderer, world, { perFrame: 1, atOnce: 2 }), near = thing('near'), far = thing('far'), seen = thing('seen'), twin = thing('twin'), hidden = thing('hidden', false);
  late.later([[far], [seen, twin], [hidden]]);
  late.begin();
  const frame = (...inView) => { drawn.length = 0; late.before(); for (const o of [near, far, seen, twin, hidden]) if (o.visible && (!o.frustumCulled || inView.includes(o))) renderer.renderObject(o); late.after(); };
  frame(near);
  assert.deepEqual(drawn, ['near', 'far'], 'the nearest of them, though out of view');
  assert.equal(far.frustumCulled, true);
  built.splice(0).forEach((done) => done()); await new Promise((r) => setTimeout(r));
  assert.equal(late.waiting, 0);
  frame(near); // (`seen` had its turn: nothing asked before)
  assert.deepEqual(drawn, ['near', 'seen']);
  assert.equal(twin.shadersPending, undefined, 'what shares its shader comes with it');
  assert.equal(late.waiting, 2);
  frame(near);
  assert.equal(late.left, 1, 'no more than `atOnce` at a time');
  built.splice(0).forEach((done) => done()); await new Promise((r) => setTimeout(r));
  frame(near);
  assert.equal(late.left, 0);
  assert.equal(hidden.shadersPending, undefined);
});

test('a thing in view goes before a nearer one that is not', () => {
  const world = { visible: true, parent: null }, drawn = [], renderer = { renderObject(o) { drawn.push(o.name); }, _pipelines: { getForRender: () => null } };
  const late = lateShaders(renderer, world, { perFrame: 1 }), a = { name: 'a', visible: true, parent: world, frustumCulled: true }, b = { ...a, name: 'b' }, c = { ...a, name: 'c' };
  late.later([[a], [b], [c]]); late.begin();
  late.before(); renderer.renderObject(a); renderer.renderObject(c); late.after();
  assert.deepEqual(drawn, ['a']);
  late.before(); renderer.renderObject(c);
  assert.deepEqual(drawn, ['a', 'c']);
  assert.equal(b.shadersPending, -1);
});
