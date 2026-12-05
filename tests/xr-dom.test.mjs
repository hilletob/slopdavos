import assert from 'node:assert/strict';
import test from 'node:test';
import { keyOfCap, panelToClient } from '../js/xr-dom.js';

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

test('the panel maps onto the window: uv from the bottom left, client from the top left', () => {
  assert.deepEqual(panelToClient(0, 1, 1600, 900), { x: 0, y: 0 });
  assert.deepEqual(panelToClient(0.5, 0.5, 1600, 900), { x: 800, y: 450 });
  assert.deepEqual(panelToClient(1, 0, 1600, 900), { x: 1600, y: 900 });
});
