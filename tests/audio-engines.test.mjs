import assert from 'node:assert/strict';
import test from 'node:test';
import { CYCLES, ENGINES, bankLevels, bankSpeeds, engineLoop, engineOf, engineOfBody } from '../js/audio-engines.js';
import { readFileSync } from 'node:fs';
import { HORNS, hornOf } from '../js/audio-horns.js';

const rms = (d) => Math.sqrt(d.reduce((s, v) => s + v * v, 0) / d.length);
/** How strong a frequency is in a loop */
const tone = (d, rate, f) => { let a = 0, b = 0; d.forEach((v, i) => { const w = 2 * Math.PI * f * i / rate; a += v * Math.cos(w); b += v * Math.sin(w); }); return 2 * Math.hypot(a, b) / d.length; };

test('every engine\'s loops: sound numbers, as loud as each other, no click where the loop closes', () => {
  for (const [id, E] of Object.entries(ENGINES)) for (const rpm of bankSpeeds(E)) {
    const { exhaust: d, works } = engineLoop(E, rpm, 22050), n = d.length;
    assert.equal(n, Math.round(CYCLES * 120 / rpm * 22050));
    assert.ok(d.every(Number.isFinite) && works.every(Number.isFinite), id);
    assert.ok(rms(d) > 0.09 && rms(d) < 0.26, `${id} at ${Math.round(rpm)}: ${rms(d).toFixed(3)}`);
    let step = 0; for (let i = 1; i < n; i++) step = Math.max(step, Math.abs(d[i] - d[i - 1]));
    assert.ok(Math.abs(d[0] - d[n - 1]) <= step, `${id}: the seam`);
  }
});
test('the firing frequency is what one hears, and the T3\'s boxer has the uneven beat below it', () => {
  const at = (id, rpm, order) => tone(engineLoop(ENGINES[id], rpm, 22050).exhaust, 22050, rpm / 60 * order);
  assert.ok(at('hatch', 3000, 2) > 3 * at('hatch', 3000, 1.7));
  assert.ok(at('t3', 3000, 1) / at('t3', 3000, 2) > 1.5 * at('hatch', 3000, 1) / at('hatch', 3000, 2));
});
test('the three loops fade into each other at equal power', () => {
  const s = bankSpeeds(ENGINES.t3);
  for (let r = 500; r < 6000; r += 90) { const l = bankLevels(s, r); assert.ok(Math.abs(l[0] ** 2 + l[1] ** 2 + l[2] ** 2 - 1) < 1e-9); }
});
test('every vehicle has its engine and its horn', () => {
  assert.equal(engineOf({ bus: true }), 'bus'); assert.equal(engineOf({ bodyType: 'truck' }), 'truck'); assert.equal(engineOf({ bodyType: 'suv', isSUV: true }), 'suv');
  assert.equal(engineOf({ isElectric: true, bodyType: 'pv5' }), 'electric'); assert.equal(engineOf({ bodyType: 'taxi' }), 'sedan');
  assert.equal(engineOfBody(null), 't3'); assert.equal(engineOfBody({ kind: 'quad' }), 'quad'); assert.equal(engineOfBody({ kind: 'traffic', v: { bodyType: 'hatch' }, bodyType: 'hatch' }), 'hatch');
  for (const e of [...Object.keys(ENGINES), 'electric', 'rhb']) assert.ok(HORNS[hornOf(e)], e);
});
test('the horns: every recording is there, its loop lies inside it and closes without a jump', () => {
  for (const [id, H] of Object.entries(HORNS)) {
    const b = readFileSync(new URL(`../assets/sounds/horns/${id}.wav`, import.meta.url));
    assert.equal(b.toString('latin1', 0, 4) + b.toString('latin1', 8, 12), 'RIFFWAVE', id);
    const rate = b.readUInt32LE(24), n = (b.length - 44) / 2, at = (i) => b.readInt16LE(44 + 2 * i) / 32768, [from, to] = H.loop.map((t) => Math.round(t * rate));
    assert.ok(from > 0 && to > from + 0.04 * rate && to < n - 0.1 * rate, `${id}: the loop, and an end after it`);
    let step = 0; for (let i = from + 1; i < to; i++) step = Math.max(step, Math.abs(at(i) - at(i - 1)));
    assert.ok(Math.abs(at(from) - at(to - 1)) <= step * 1.2, `${id}: the seam`);
    assert.ok(H.from.length === 3 && H.level > 0, id);
  }
});
