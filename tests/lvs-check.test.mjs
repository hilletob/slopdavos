// The group check of the transceivers (js/lvs-check.js)
import assert from 'node:assert/strict';
import test from 'node:test';
import { LVS, checkSaid, checkShare, checkWords, createCheck, reading, stepCheck, stepOf } from '../js/lvs-check.js';

const DT = 1 / 60;
/** Somebody who does it right: holds, waits for the reading, has a look when nothing comes */
export function careful(c, dt = DT, most = 90) {
  let t = 0;
  for (; !c.done && t < most; t += dt) {
    const id = stepOf(c), d = reading(c), press = Math.floor(t * 4) % 2 === 0;
    stepCheck(c, { hold: id === 'on' || id === 'stow' ? true : id === 'receive' ? d !== null && d < LVS.ok && press : press, ask: id === 'receive' && c.empty > 1 && press }, dt);
  }
  return t;
}
const rolls = (...r) => { let i = 0; return () => r[Math.min(i++, r.length - 1)]; };

test('done carefully it takes about half a minute, the short form a third of it, and both end sending', () => {
  const full = createCheck({ rand: rolls(0.9) }), t = careful(full), quick = createCheck({ quick: true, rand: rolls(0.9) }), q = careful(quick);
  assert.ok(full.done && t > 12 && t < 35, `${t}`);
  assert.ok(quick.done && q < 9, `${q}`);
  assert.ok(full.mode === 'send' && quick.mode === 'send' && full.mistakes === 0 && checkShare(full) === 1);
});
test('a fault of his is found by looking, not by pressing on', () => {
  for (const [kind, r] of [['mode', 0.1], ['battery', 0.9]]) {
    const c = createCheck({ rand: rolls(0.1, r, 0.5) });
    assert.equal(c.mate.fault, kind);
    // pressing Space again and again does not get past it
    for (let i = 0; i < 6000 && stepOf(c) !== 'receive'; i++) stepCheck(c, { hold: stepOf(c) === 'on' || i % 20 < 10 }, DT);
    for (let i = 0; i < 60 * 40; i++) stepCheck(c, { hold: i % 20 < 10 }, DT);
    assert.equal(stepOf(c), 'receive'); assert.ok(c.mistakes > 0 && !c.done); assert.equal(reading(c), null);
    const said = []; c.events.length = 0;
    careful(c); said.push(...c.events.map((e) => e.kind));
    assert.ok(c.done && said.includes('found') && said.includes('heard'), said.join());
    assert.ok(c.mate.battery > LVS.low);
  }
});
test('too far away it does not count', () => {
  const c = createCheck({ quick: true, rand: rolls(0.9) });
  for (let i = 0; i < 80; i++) stepCheck(c, { hold: true }, DT);
  assert.equal(stepOf(c), 'receive');
  stepCheck(c, {}, DT); c.events.length = 0; stepCheck(c, { hold: true }, DT);
  assert.equal(c.events[0].kind, 'early'); assert.equal(stepOf(c), 'receive');
  assert.match(String(checkSaid(c.events[0], 'Reto').text), /m: wait/);
});
test('every step says what to do', () => {
  const c = createCheck({ rand: rolls(0.9) });
  for (c.step = 0; c.step < c.steps.length; c.step++) assert.ok(checkWords(c, 'Reto').text, c.steps[c.step]);
});
