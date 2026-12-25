import assert from 'node:assert/strict';
import test from 'node:test';
import './helpers/dom-stub.mjs';

// tests/event-clocks.test.mjs
// The clocks that run at the events (js/event-kit.js Frame.clock): the finish of the Tour de Suisse, the X-Trails, the four rings.
const { EventSet, clockTime } = await import('../js/event-kit.js');
const { ringPair } = await import('../js/schwinger-figures.js');
const { tour } = await import('../js/event-tour.js');
const { RACE_BEFORE, raceClock } = await import('../js/missions-data-tourdesuisse.js');
EventSet.prototype._atlasMaterial = () => null;

test('seconds as a clock shows them', () => {
  assert.equal(clockTime(3 * 3600 + 12 * 60 + 47.9, true), '3:12:47');
  assert.equal(clockTime(3 * 3600 + 60, true), '3:01:00');
  assert.equal(clockTime(68), '1:08');
  assert.equal(clockTime(-1), '0:00');
});

test('the clock over the finish runs on, and shows the race while it is ridden', () => {
  const clocks = [], own = EventSet.prototype._runningClocks;
  EventSet.prototype._runningClocks = function () { clocks.push(...this.clocks); };
  let part;
  try { part = tour.build({ phase: 'on', winter: false }); } finally { EventSet.prototype._runningClocks = own; }
  assert.equal(clocks.length, 1, 'one clock, two faces');
  assert.equal(clocks[0].faces.length, 2);
  const { read } = clocks[0], ctx = { minute: 840, camera: null }, before = read();
  for (let i = 0; i < 40; i++) part.update(0.1, ctx);
  assert.ok(Math.abs(read() - before - 4) < 1e-6);
  raceClock.at = RACE_BEFORE + 402;
  assert.equal(clockTime(read(), true), '3:12:42');
  raceClock.at = null;
  part.update(1, ctx);
  assert.equal(clockTime(read(), true), '3:12:43', 'and goes on from there after the race');
  part.dispose();
});

test('a bout begins at nought and stands still once somebody lies on his back', () => {
  let seed = 3;
  const pair = ringPair({ x: 0, y: 0, z: 0, yaw: 0 }, () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; });
  let last = pair.time, resets = 0, stood = 0, ran = 0;
  for (let i = 0; i < 30 * 240; i++) { pair.update(1 / 30); const t = pair.time; if (t < last) { resets++; assert.equal(t, 0); } else if (t === last) stood++; else { ran++; assert.ok(t - last < 0.05); } last = t; }
  assert.ok(resets >= 2 && stood > 60 && ran > 600, `${resets} bouts, ${stood} still, ${ran} running`);
});
