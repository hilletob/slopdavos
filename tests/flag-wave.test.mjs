import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { flagState, flyAt, stepFlags } from '../js/flag-wave.js';
import { Builder } from '../js/building-kit.js';

test('the flags run faster in a storm than on a calm day, and never jump when the wind changes', () => {
  const run = (wind, s = 20) => { for (let i = 0; i < s * 60; i++) stepFlags(1 / 60, wind); const a = flagState().phase; stepFlags(1 / 60, wind); return flagState().phase - a; };
  const calm = run(0.1), storm = run(0.95), before = flagState().phase;
  assert.ok(calm > 0 && storm > calm * 2, `${calm} ${storm}`);
  stepFlags(1 / 60, 0);
  assert.ok(Math.abs(flagState().phase - before) < 0.3);
});

test('a flag\'s cloth: held at the pole, both faces swing the same way, a hanging one is held along its top', () => {
  assert.deepEqual(flyAt(0, 0.5, 1.6, 1.6), [0, 0]);
  assert.ok(flyAt(1, 0.5, 1.6, 1.6)[0] === 1.6);
  assert.equal(flyAt(0.5, 1, 1, 3, { hang: true })[0], 0);
  const B = new Builder({ atlas: { flag: [0, 0, 64, 64] }, atlasSize: [64, 64], name: 'test' });
  const front = { a: [0, 0], u: [1, 0], n: [0, 1] }, back = { a: [1.6, 0], u: [-1, 0], n: [0, -1] };
  B.decal(front, 0, 1.6, 0.01, 5, 6.6, 'flag', { fly: 1 });
  B.decal(back, 0, 1.6, 0.01, 5, 6.6, 'flag', { fly: -1 });
  assert.equal(B.buckets.has('decal'), false);
  const b = B.buckets.get('flag'), n = b.pos.length / 3;
  assert.equal(b.fly.length, n * 2);
  for (let i = 0; i < n; i++) {
    const x = b.pos[i * 3], swing = b.nrm[i * 3 + 2] * b.fly[i * 2]; // (along +z, whichever face)
    assert.ok(Math.abs(swing - x) < 1e-6, `${x}: ${swing}`);
  }
});

test('no building has a stiff flag left', () => {
  for (const f of readdirSync(new URL('../js/', import.meta.url))) {
    if (!f.endsWith('.js')) continue;
    const s = readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');
    for (const line of s.match(/^.*B\.decal\(.*'flag'.*$/gm) || []) assert.match(line, /fly: -?1/, `${f}: ${line.trim()}`);
  }
});
