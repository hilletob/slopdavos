import assert from 'node:assert/strict';
import test from 'node:test';
import { keyOfCap, panelToClient, viewOf } from '../js/xr-dom.js';

// js/xr-dom.js: the page mirrored in VR; a key cap pressed with the ray is its key, a point on the panel a client point

test('a key cap names its key: words, arrows, letters and digits; anything else is no key', () => {
  assert.deepEqual(keyOfCap('Space'), { key: ' ', code: 'Space' });
  assert.deepEqual(keyOfCap(' Enter '), { key: 'Enter', code: 'Enter' });
  assert.deepEqual(keyOfCap('Esc'), { key: 'Escape', code: 'Escape' });
  assert.deepEqual(keyOfCap('↑'), { key: 'ArrowUp', code: 'ArrowUp' });
  assert.deepEqual(keyOfCap('Q'), { key: 'q', code: 'KeyQ' });
  assert.deepEqual(keyOfCap('7'), { key: '7', code: 'Digit7' });
  assert.equal(keyOfCap('Ziehen'), null);
  assert.equal(keyOfCap(''), null);
});

test('the panel maps onto the part of the window it shows: uv from the bottom left, client from the top left', () => {
  const all = { x: 0, y: 0, w: 1600, h: 900 };
  assert.deepEqual(panelToClient(0, 1, all), { x: 0, y: 0 });
  assert.deepEqual(panelToClient(0.5, 0.5, all), { x: 800, y: 450 });
  const part = { x: 500, y: 100, w: 600, h: 400 };
  assert.deepEqual(panelToClient(0, 1, part), { x: 500, y: 100 });
  assert.deepEqual(panelToClient(1, 0, part), { x: 1100, y: 500 });
});

test('the part shown: the content with a margin, the key bar and toolbar only when asked, the whole window for nothing', () => {
  const dialog = { x0: 500, y0: 200, x1: 1100, y1: 700 }, bar = { x0: 600, y0: 840, x1: 1000, y1: 880 };
  assert.deepEqual(viewOf(dialog, bar, false, 1600, 900, 10), { x: 490, y: 190, w: 620, h: 520 });
  assert.deepEqual(viewOf(dialog, bar, true, 1600, 900, 10), { x: 490, y: 190, w: 620, h: 700 });
  assert.deepEqual(viewOf(null, bar, true, 1600, 900, 10), { x: 590, y: 830, w: 420, h: 60 });
  assert.deepEqual(viewOf(null, null, true, 1600, 900), { x: 0, y: 0, w: 1600, h: 900 });
  assert.deepEqual(viewOf({ x0: -50, y0: 0, x1: 1700, y1: 900 }, null, false, 1600, 900, 10), { x: 0, y: 0, w: 1600, h: 900 }, 'kept inside the window');
});
