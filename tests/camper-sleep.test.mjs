import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three/webgpu';
import './helpers/dom-stub.mjs';
import { CAMPSITES, SLEEP, T3_CAMPER_PAINTS, campingFine, campsiteAt, createSleep, isCamper, isNight, middleOf, sleepTargets } from '../js/camper-sleep.js';
import { T3_LOOKS } from '../js/vw-t3-body.js';
import { ROOFS, buildCamperRoof } from '../js/camper-roof.js';
import { createGameClock } from '../js/game-clock.js';
import { trafficLabel } from '../js/hijack.js';

const paint = (hex) => new THREE.Color(hex).toArray().map(Math.fround);
const at = (day, hour) => day * 1440 + hour * 60;
const WILD = { x: 3000, z: 3000 };
/** Sleeps through: what ended it */
function night({ from = at(1, 22), to = at(2, 7), patrols = () => [], clear = () => true, ...where } = {}) {
  const s = createSleep({ from, to, ...WILD, ...where });
  for (let i = 0; i < 60 * 40; i++) { const e = s.step(1 / 60, () => patrols(s.total), clear); if (e) return { ...e, total: s.total, seconds: i / 60 }; }
  return null;
}
const passing = { x: 3000, z: 2970, yaw: 0, v: 9 }; // (30 m off, driving towards the van)

test('campers: the T3s whose look has the pop-up roof, the PV5 camper; no other', () => {
  assert.deepEqual(T3_CAMPER_PAINTS, T3_LOOKS.filter((l) => l.camper).map((l) => l.paint));
  for (const l of T3_LOOKS) assert.equal(isCamper({ bodyType: 't3', paint: paint(l.paint) }), !!l.camper);
  assert.ok(isCamper({ bodyType: 'pv5camper' }) && !isCamper({ bodyType: 'pv5' }) && !isCamper(null));
  assert.equal(trafficLabel({ bodyType: 't3', paint: paint(0xe2a116) }), 'VW T3 camper');
  assert.equal(trafficLabel({ bodyType: 't3', paint: paint(0x2c38b2) }), 'VW T3');
});
test('the campsites: each knows its own middle, its sign stands by it; the town is none', () => {
  for (const s of CAMPSITES) {
    const m = middleOf(s), p = s.ring ? [m.x, m.z] : s.spots[0];
    assert.equal(campsiteAt(...p), s, s.id);
    assert.ok(Math.hypot(s.sign.x - m.x, s.sign.z - m.z) < 110, s.id);
  }
  assert.equal(campsiteAt(0, 0), null);
});
test('camping wild: undisturbed unless a patrol drives past in the dark and sees the van', () => {
  assert.equal(night().type, 'morning');
  const f = night({ patrols: (t) => (t > at(2, 2) ? [passing] : []) });
  assert.equal(f.type, 'found');
  assert.ok(f.total > at(2, 2) && f.total < at(2, 2) + 2 && f.by === passing);
  assert.equal(night({ patrols: () => [passing], clear: () => false }).type, 'morning', 'a house between');
  assert.equal(night({ patrols: () => [{ ...passing, v: 0 }] }).type, 'morning', 'one that only stands there');
  assert.equal(night({ patrols: () => [{ ...passing, yaw: Math.PI }] }).type, 'morning', 'driving away from it');
  assert.equal(night({ patrols: () => [{ ...passing, z: 2900 }] }).type, 'morning', 'too far off');
});
test('a fine is paid once a night: after it one sleeps on, whoever drives past', () => {
  const f = night({ patrols: () => [passing] });
  assert.equal(f.type, 'found');
  const on = night({ from: f.total, patrols: () => [passing], paid: true });
  assert.equal(on.type, 'morning');
  assert.equal(on.total, at(2, 7));
});
test('nobody minds on a campsite, nor by day', () => {
  for (const s of CAMPSITES) {
    const m = s.ring ? middleOf(s) : { x: s.spots[0][0], z: s.spots[0][1] };
    assert.equal(night({ ...m, patrols: () => [{ ...passing, x: m.x, z: m.z - 20 }] }).type, 'morning');
  }
  assert.equal(night({ from: at(1, 11), to: at(1, 17), patrols: () => [passing] }).type, 'morning');
  assert.ok(isNight(at(1, 1)) && !isNight(at(1, 12)) && isNight(at(10, 19)));
});
test('the night takes seconds, ends on time, and the clock runs without a jump', () => {
  const n = night();
  assert.ok(n.seconds > 10 && n.seconds <= SLEEP.longest + 0.1 && n.total === at(2, 7));
  const clock = createGameClock(), was = clock.total;
  clock.takeJump();
  clock.lapse(was + 90);
  assert.ok(clock.total === was + 90 && !clock.takeJump());
  clock.lapse(was);
  assert.equal(clock.total, was + 90, 'never back');
  const q = sleepTargets(at(1, 22));
  assert.deepEqual(q.map((o) => o.kind), ['morning'], 'not until the next evening');
  assert.deepEqual(sleepTargets(at(1, 15)).map((o) => o.kind), ['evening', 'morning']);
  assert.ok(q[0].total > at(1, 22));
});
test('the fine: never more than there is', () => assert.deepEqual([1000, 40.7, 0].map(campingFine), [SLEEP.fine, 40, 0]));
test('the roof: shut it is gone, open it stands up ahead, its outside facing out', () => {
  for (const kind of Object.keys(ROOFS)) {
    const r = buildCamperRoof(kind), size = () => { r.root.updateMatrixWorld(true); return new THREE.Box3().setFromObject(r.root); };
    r.open(0);
    assert.equal(r.root.visible, false);
    r.open(1);
    const b = size();
    assert.ok(r.root.visible && b.max.y > ROOFS[kind].foot + 0.75 && b.max.y < 3.2, `${kind}: ${b.max.y}`);
    assert.ok(b.min.y > ROOFS[kind].foot - 0.1 && Math.abs(b.max.x + b.min.x) < 1e-6);
    // (the shell's topmost triangles look up)
    const g = r.root.children[1].children[0].geometry, p = g.attributes.position, n = g.attributes.normal;
    let top = -Infinity, up = 0;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > top) top = p.getY(i);
    for (let i = 0; i < p.count; i++) if (p.getY(i) > top - 1e-4) up += Math.sign(n.getY(i));
    assert.ok(up > 0, 'the shell is not inside out');
  }
});
