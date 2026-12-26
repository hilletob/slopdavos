import assert from 'node:assert/strict';
import test from 'node:test';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { deckHeight, groundHeight, surfaceHeight, trodWide } from '../js/terrain.js';

// The Loipen's own bridges, which OpenStreetMap has on no road or path (tools/build-davos-geodata.mjs): the City-Trail's at the
// Talstrasse was missing, the trail ran down into the water
test('the Loipen cross the water on their own bridges, the snow on the deck', () => {
  const bridges = DAVOS_DATA.loipen.map((l) => DAVOS_DATA.roads.find((r) => r.id === l.id && r.bridge && !r.name && r.width === 5.4)).filter(Boolean);
  assert.ok(bridges.length >= 5 && bridges.some((r) => r.id === 'w758955999'), bridges.map((r) => r.id).join(' '));
  for (const r of bridges) for (const f of [0.1, 0.3, 0.5, 0.7, 0.9]) {
    const p = r.pts, n = p.length, x = p[0] + (p[n - 2] - p[0]) * f, z = p[1] + (p[n - 1] - p[1]) * f, deck = deckHeight(x, z);
    assert.ok(Number.isFinite(deck), `${r.id}: a deck`);
    assert.ok(Math.abs(surfaceHeight(x, z) - deck) < 0.3 && trodWide(x, z) > deck + 0.08 && trodWide(x, z) < deck + 0.16, `${r.id} at ${f}: carried ${surfaceHeight(x, z)}, the trail ${trodWide(x, z)}, the deck ${deck}`);
  }
  const { pts: p } = bridges.find((r) => r.id === 'w758955999'), n = p.length;
  assert.ok(surfaceHeight((p[0] + p[n - 2]) / 2, (p[1] + p[n - 1]) / 2) - groundHeight((p[0] + p[n - 2]) / 2, (p[1] + p[n - 1]) / 2) > 1, 'over the water');
});
