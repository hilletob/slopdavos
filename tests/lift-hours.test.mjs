import test from 'node:test';
import assert from 'node:assert/strict';
import { hoursText, liftHours, liftOpen } from '../js/lift-hours.js';
import { BERGBAHNEN } from '../js/bergbahnen-data.js';
import { createLiftRides } from '../js/lift-rides.js';

const when = (h, m, winter = true, held = false) => ({ minute: h * 60 + m, winter, held });

test('the hours: the first and the last way up, the last way down', () => {
  assert.equal(liftOpen('w213404322', 'valley', when(9, 29)), false);
  assert.equal(liftOpen('w213404322', 'valley', when(16, 15)), true);
  assert.equal(liftOpen('w213404322', 'valley', when(19, 30)), false);
  assert.equal(liftOpen('w29262311', 'valley', when(16, 30)), false, 'no more way up');
  assert.equal(liftOpen('w29262311', 'top', when(16, 30)), true, '… but down');
  assert.equal(liftOpen('w29262311', 'valley', when(16, 30, false)), true, 'longer in summer');
  assert.equal(liftOpen('Schatzalp-Bahn|750', 'top', when(23, 50)), true);
  assert.equal(liftOpen('Schatzalp-Bahn|750', 'top', when(2, 0)), false);
  assert.equal(liftOpen('w213404322', 'valley', when(2, 0, true, true)), true, 'a mission holds the clock');
  assert.equal(hoursText('w213404322', 'valley', true), '9.30–16.15');
});

test('every lift of the map has hours that make a day', () => {
  for (const { id } of [...BERGBAHNEN.ropeways, ...BERGBAHNEN.funiculars]) for (const winter of [true, false]) {
    const h = liftHours(id, winter);
    assert.ok(h.from >= 480 && h.up > h.from && h.down >= h.up && h.down <= 1440, id);
  }
});

test('a closed lift is only named, an open one takes one on', () => {
  let open = false;
  const line = { id: 'a', kind: 'chair', stops: { valley: { x: 0, z: 0 }, top: { x: 500, z: 0 } }, running: () => true, open: () => open };
  const rides = createLiftRides({ lines: [line], ground: () => 0 });
  assert.equal(rides.boardable(1, 0, 1), null);
  assert.equal(rides.boardable(1, 0, 1, { closed: true }).line, line);
  open = true;
  assert.equal(rides.boardable(1, 0, 1).line, line);
  assert.equal(rides.boardable(1, 0, 1, { closed: true }), null);
});
