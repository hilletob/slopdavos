import assert from 'node:assert/strict';
import test from 'node:test';
import { CYCLE, N, PERIOD, dot, inK, onEdge, paint, stateAt } from '../js/kraftwerk-signal.js';

test('the K: 82 dots, the same above as below, none of them on the edge', () => {
  let n = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { if (!inK(x, y)) continue; n++; assert.ok(inK(x, N - 1 - y)); assert.equal(onEdge(x, y), -1); }
  assert.equal(n, 82);
});

test('its movement: every state in turn, always between dark and bright, never quite dark', () => {
  const seen = new Set();
  for (let t = 0; t < PERIOD * 2; t += 0.07) {
    const s = stateAt(t); seen.add(s.state);
    let lit = 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = dot(s.state, s.t, x, y); assert.ok(v >= 0 && v <= 1); if (v > 0.3) lit++; }
    assert.ok(lit > 60 || (s.state === 'done' && s.t < 2.4), `${s.state} at ${s.t.toFixed(2)}: ${lit}`);
  }
  assert.deepEqual([...seen], CYCLE.map(([k]) => k));
  assert.deepEqual(stateAt(PERIOD), { state: 'idle', t: 0 });
});

test('the picture for the wall: amber K, the tick in green', () => {
  const a = paint(0.5, new Uint8Array(N * N * 4)), at = (x, y) => [...a.subarray(((N - 1 - y) * N + x) * 4, ((N - 1 - y) * N + x) * 4 + 3)];
  assert.deepEqual(at(3, 5), [255, 171, 46]); assert.deepEqual(at(0, 0), [58, 49, 66]);
  paint(PERIOD - 1.4, a);
  assert.deepEqual(at(6, 11), [102, 214, 144]);
});
