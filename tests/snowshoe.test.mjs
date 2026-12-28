import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SNOWSHOE_FOOTING, createSnowshoes, halfWidth, hang, rocker } from '../js/snowshoe.js';
import { girdle } from '../js/character/in-game.js';
import { OUTFITS } from '../js/mission-people.js';
import '../js/missions-mowing.js';

test('two snowshoes side by side do not overlap in the stance they ask for', () => {
  let widest = 0;
  for (let z = -0.36; z <= 0.27; z += 0.01) widest = Math.max(widest, halfWidth(z));
  assert.ok(widest > 0.08 && widest < 0.13, `half width ${widest}`);
  assert.ok(SNOWSHOE_FOOTING.spread > widest, 'the feet stand further out than half a shoe');
});

test('the deck is flat under the foot and turned up at its tip', () => {
  assert.equal(rocker(0), 0);
  assert.ok(rocker(0.27) > 0.05);
  assert.ok(rocker(-0.36) > 0 && rocker(-0.36) < 0.03);
});

test('a lifted snowshoe hangs with its tail down, and never through the sole', () => {
  assert.equal(hang(0, 0, 0.5), 0);
  assert.ok(hang(0.1, 0, 0.5) < hang(0.03, 0, 0.5));
  assert.equal(hang(0.02, 0, -0.4), -0.4);
});

test('the pair is hidden until it is worn', () => {
  const pen = new Proxy({}, { get: () => () => pen, set: () => true }), had = globalThis.document;
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) };
  const shoes = createSnowshoes(new THREE.Group());
  if (had) globalThis.document = had; else delete globalThis.document;
  assert.equal(shoes.pair.length, 2);
  shoes.show(true); assert.ok(shoes.pair.every((s) => s.deck.visible && s.binding.visible));
  shoes.show(false); assert.ok(shoes.pair.every((s) => !s.deck.visible && !s.binding.visible));
});

test('a belt lies round the body that wears it', () => {
  const head = { x: 0, y: 1.68, z: 0, rx: 0.08, ry: 0.12, rz: 0.1 };
  for (const [rx, rz] of [[0.15, 0.11], [0.2, 0.16]]) {
    const gear = OUTFITS.alphorn.gear(head), belts = gear.filter((g) => g.what === 'belt');
    assert.equal(belts.length, 2, 'the strap and its buckle');
    girdle(gear, new THREE.CylinderGeometry(1, 1, 0.4, 48, 20).scale(rx, 1, rz).translate(0, 1, 0));
    const p = belts[0].geometry.attributes.position; let x = 0, z = 0;
    for (let i = 0; i < p.count; i++) { x = Math.max(x, Math.abs(p.getX(i))); z = Math.max(z, Math.abs(p.getZ(i))); }
    assert.ok(x > rx - 0.004 && x < rx + 0.02, `${x} round ${rx}`);
    assert.ok(z > rz - 0.004 && z < rz + 0.02, `${z} round ${rz}`);
  }
});
