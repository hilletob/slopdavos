import assert from 'node:assert/strict';
import test from 'node:test';
import { createFrameGuard, createGpuFrameLoop, framesAllowed, CAREFUL_FOR, createSceneryQueue, watchDeviceLost, deviceGone, FRAME_ERROR_KEY, LOST_KEY, SHOW_AFTER, RELOAD_GAP } from '../js/frame-guard.js';

test('scenery waits for rendered views and shares the available frames with nearby houses', async () => {
  const queue = createSceneryQueue();
  const jobs = [];
  queue.wait().then(() => jobs.push('tile'));
  queue.wait().then(() => jobs.push('relief'));
  let nearby = 0;
  const update = () => ++nearby === 1;
  for (let i = 0; i < 11; i++) queue.frame(0, update);
  assert.equal(nearby, 0);
  for (let i = 0; i < 40; i++) queue.frame(1, update);
  assert.equal(nearby, 0);
  queue.frame(0, update);
  queue.frame(0, update);
  await Promise.resolve();
  assert.equal(nearby, 1);
  assert.deepEqual(jobs, []);
  queue.frame(0, update);
  queue.frame(0, update);
  await Promise.resolve();
  assert.deepEqual(jobs, ['tile']);
  queue.frame(0, update);
  queue.frame(0, update);
  await Promise.resolve();
  assert.deepEqual(jobs, ['tile', 'relief']);
});

test('a backlog of houses cannot starve landmarks or missing building tiles', async () => {
  const queue = createSceneryQueue(), jobs = [];
  const frame = () => queue.frame(0, () => jobs.push('houses'), () => jobs.push('model'));
  for (let i = 0; i < 2; i++) queue.wait().then(() => jobs.push('tile'));
  for (let i = 0; i < 11; i++) frame();
  for (const expected of ['houses', 'model', 'tile', 'houses', 'model', 'tile']) {
    frame();
    frame();
    await Promise.resolve();
    assert.deepEqual(jobs.splice(0), [expected]);
  }
});

const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), m }; };

test('slow WebGPU frames cannot start a second submission, even after returning to the tab', async () => {
  let now = 0, complete;
  const submitted = [], faults = [];
  const loop = createGpuFrameLoop({
    queue: { onSubmittedWorkDone: () => new Promise((resolve) => { complete = resolve; }) },
    draw: (time) => submitted.push(time),
    onFailure: (text) => faults.push(text),
    now: () => now
  });
  loop.run(0);
  loop.run(now = 30000);
  now = 100000;
  loop.visible();
  loop.run(now);
  assert.deepEqual(submitted, [0]);
  assert.deepEqual(faults, []);
  complete();
  await Promise.resolve();
  loop.run(now);
  loop.run(now = 160000);
  loop.run(now + 1);
  assert.deepEqual(submitted, [0, 100000]);
  assert.deepEqual(faults, ['GPU did not finish the submitted frame']);
});

test('with two frames allowed the next one starts while the GPU is on the last, never a third', async () => {
  const done = [], drawn = [];
  let most = 1;
  const loop = createGpuFrameLoop({
    queue: { onSubmittedWorkDone: () => new Promise((resolve) => done.push(resolve)) },
    draw: (time) => drawn.push(time), onFailure: assert.fail, most: () => most, now: () => 0
  });
  loop.run(1); loop.run(2);
  assert.deepEqual(drawn, [1], 'one at a time while the game loads');
  most = 2;
  loop.run(3); loop.run(4);
  assert.deepEqual(drawn, [1, 3]);
  done.shift()();
  await Promise.resolve();
  loop.run(5); loop.run(6);
  assert.deepEqual(drawn, [1, 3, 5]);
});

test('one frame at a time while loading, and for a day after the GPU was lost', () => {
  const storage = memory(), now = 1e12;
  assert.equal(framesAllowed(2, { settled: false, storage, now }), 1);
  assert.equal(framesAllowed(2, { storage, now }), 2);
  storage.setItem(LOST_KEY, String(now - 1000));
  assert.equal(framesAllowed(2, { storage, now }), 1);
  assert.equal(framesAllowed(2, { storage, now: now + CAREFUL_FOR }), 2);
});

test('a frame that throws is still drawn, kept for the next start and told after a while', () => {
  const storage = memory(), told = [], realError = console.error;
  console.error = () => {};
  try {
    const guard = createFrameGuard({ storage, notify: (t) => told.push(t) });
    let draws = 0;
    for (let i = 0; i < SHOW_AFTER - 1; i++) guard.run(() => { throw new Error('boom'); }, () => draws++, i);
    assert.equal(draws, SHOW_AFTER - 1);
    assert.equal(told.length, 0, 'one bad frame says nothing yet');
    guard.run(() => { throw new Error('boom'); }, () => draws++, 0);
    guard.run(() => { throw new Error('boom'); }, () => draws++, 0);
    assert.equal(told.length, 1, 'told once');
    assert.match(told[0], /boom/);
    assert.match(storage.getItem(FRAME_ERROR_KEY), /boom/);
    guard.run(() => {}, () => { throw new Error('not drawn twice'); }, 0);
    assert.equal(guard.failing, 0, 'a good frame clears the row');
  } finally { console.error = realError; }
});

test('a fault in the drawing as well does not escape the frame', () => {
  const realError = console.error;
  console.error = () => {};
  try {
    const guard = createFrameGuard();
    assert.doesNotThrow(() => guard.run(() => { throw new Error('a'); }, () => { throw new Error('b'); }, 0));
  } finally { console.error = realError; }
});

test('a lost device saves and reloads once, a second loss at once only tells, destroying it ourselves is no loss', async () => {
  const storage = memory();
  const calls = [];
  const opts = { storage, save: () => calls.push('save'), reload: () => calls.push('reload'), notify: () => calls.push('notify'), now: () => 1000000 };
  assert.equal(await watchDeviceLost({ lost: Promise.resolve({ reason: 'destroyed' }) }, opts), 'destroyed');
  assert.deepEqual(calls, []);
  assert.equal(await watchDeviceLost({ lost: Promise.resolve({ reason: 'unknown', message: 'x' }) }, opts), 'reloaded');
  assert.deepEqual(calls, ['save', 'reload']);
  assert.equal(storage.getItem(LOST_KEY), '1000000');
  assert.equal(await watchDeviceLost({ lost: Promise.resolve({ reason: 'unknown' }) }, { ...opts, now: () => 1000000 + RELOAD_GAP - 1 }), 'notified');
  assert.deepEqual(calls, ['save', 'reload', 'notify']);
  assert.equal(await watchDeviceLost({ lost: Promise.resolve({ reason: 'unknown' }) }, { ...opts, now: () => 1000000 + RELOAD_GAP + 1 }), 'reloaded');
});

test('Safari\'s dead GPU process counts as a lost device: saved and reloaded at once, once, with what was going on', () => {
  const gone = [], notes = [], storage = new Map(), store = { getItem: (k) => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v) };
  const guard = createFrameGuard({ storage: store, notify: (t) => notes.push(t), gone: (t) => gone.push(t), context: () => '[up 30 s]' });
  let draws = 0;
  for (let i = 0; i < 40; i++) guard.run(() => { throw new Error('GPUDevice.createCommandEncoder: Unable to make command encoder.'); }, () => { draws++; }, i);
  assert.equal(gone.length, 1);
  assert.match(gone[0], /GPU process gone.*\[up 30 s\]/);
  assert.equal(notes.length, 0, 'no message over the reload');
  assert.equal(draws, 0, 'no drawing with a dead device');
  assert.match(storage.get(FRAME_ERROR_KEY), /\[up 30 s\]/);
});

test('deviceGone reloads once and tells the player when it happens again at once', () => {
  const storage = new Map(), store = { getItem: (k) => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v) };
  let t = 1000000, saved = 0, reloads = 0; const notes = [];
  const opts = { storage: store, save: () => saved++, reload: () => reloads++, notify: (x) => notes.push(x), now: () => t };
  assert.equal(deviceGone('gone', opts), 'reloaded');
  t += 30000;
  assert.equal(deviceGone('gone', opts), 'notified');
  assert.deepEqual([saved, reloads, notes.length], [1, 1, 1]);
  t += RELOAD_GAP;
  assert.equal(deviceGone('gone', opts), 'reloaded');
});

test('the scenery\'s builders wait while what they left behind is cleared up', async () => {
  let done = null, tidied = 0, built = 0;
  const queue = createSceneryQueue({ tidy: () => { tidied++; return new Promise((resolve) => { done = resolve; }); }, every: () => 3 });
  const frames = (n) => { for (let i = 0; i < n; i++) queue.frame(0, () => { built++; return true; }, null); };
  frames(60);
  assert.deepEqual([built, tidied], [3, 1]);
  done(); await new Promise((resolve) => setTimeout(resolve, 0));
  frames(60);
  assert.deepEqual([built, tidied], [6, 2]);
});
