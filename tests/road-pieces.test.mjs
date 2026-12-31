import test from 'node:test';
import assert from 'node:assert/strict';
import { mappedRoadSegments } from '../js/mapped-geometry.js';

// A corner of the map less than 0.8 m after the last one is left out, but the way runs on: no slot across the street
test('the pieces of every street and path join on', () => {
  let last = null, gaps = 0;
  for (const s of mappedRoadSegments()) {
    if (last?.road === s.road && Math.hypot(last.b.x - s.a.x, last.b.z - s.a.z) > 0.01) gaps++;
    assert.ok(s.len >= 0.8);
    last = s;
  }
  assert.equal(gaps, 0);
});
