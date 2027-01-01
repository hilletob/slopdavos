import test from 'node:test';
import assert from 'node:assert/strict';
import { finish, inSlices } from '../js/steps.js';

function* five(log) { for (let i = 0; i < 5; i++) { log.push(i); yield; } return 'built'; }

test('work cut into steps: at once, or a few between two frames, with the same result', async () => {
  const a = [], b = [];
  assert.equal(finish(five(a)), 'built');
  let pauses = 0, t = 0;
  // (every step takes 3 ms by this clock: two fit in 4 ms)
  assert.equal(await inSlices(five(b), { pause: async () => { pauses++; }, budget: 4, now: () => (t += 1.5) }), 'built');
  assert.deepEqual(b, a);
  assert.ok(pauses >= 2 && pauses <= 5, `${pauses} pauses`);
});

test('work taken over half way is finished once, by whoever took it', async () => {
  const log = [], steps = five(log);
  let pauses = 0;
  const calm = inSlices(steps, { pause: async () => { pauses++; }, budget: 0, running: () => pauses < 3 });
  assert.equal(await calm, undefined);
  assert.deepEqual(log, [0, 1]);
  assert.equal(finish(steps), 'built');
  assert.deepEqual(log, [0, 1, 2, 3, 4]);
});
