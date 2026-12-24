import assert from 'node:assert/strict';
import test from 'node:test';
import './helpers/dom-stub.mjs';
import { layClosures } from '../js/road-closures.js';
import { CHASE, GATES, WEF_CLOSURES, beforeGate, createPursuit, fineFor, nearestGate, onClosed } from '../js/wef-pursuit.js';

const { DAVOS_DATA } = await import('../js/davos-geodata.js');
const closures = layClosures(DAVOS_DATA.roads, WEF_CLOSURES);
const west = GATES[0], along = (q, d) => ({ x: q.x + Math.sin(q.yaw) * d, z: q.z + Math.cos(q.yaw) * d });
/** Drives from `from` m before the gate at v(t, s) m/s until something ends it; walk(t): gets out and walks at 1.5 m/s */
function drive(v, { exempt = false, walk = () => false, seconds = 240, start = -60, dt = 1 / 30, line = null } = {}) {
  const p = createPursuit(), events = [];
  let s = start, foot = 0, out = false, heat = 0;
  const at = line || ((d) => along(west, d));
  for (let t = 0; t < seconds; t += dt) {
    out ||= walk(t, s);
    const speed = out ? 0 : v(t, s, p); s += speed * dt; if (out) foot += 1.5 * dt;
    const q = at(s), e = p.step(dt, { x: q.x, z: q.z + (out ? foot : 0), yaw: q.yaw ?? west.yaw, speed: out ? 1.5 : speed, driving: !out, exempt, closures });
    heat = Math.max(heat, p.heat);
    for (const c of p.cops) assert.ok(Number.isFinite(c.x + c.z + c.yaw + c.v) && c.v <= CHASE.top + 0.1);
    if (e) { events.push({ ...e, t, s }); if (e.type !== 'start') break; }
  }
  return { events, p, heat, types: events.map((e) => e.type).join(' ') };
}

test('all the closed streets are found and every gate stands on one, facing in', () => {
  assert.equal(closures.length, WEF_CLOSURES.length);
  for (const g of GATES) {
    const out = beforeGate(g), inn = along(g, 24);
    assert.ok(!onClosed(closures, out.x, out.z), `${g.id}: before it is free`);
    assert.ok(onClosed(closures, inn.x, inn.z, { ...CHASE, half: 9 }), `${g.id}: behind it is closed`);
    assert.equal(nearestGate(out.x, out.z).id, g.id);
  }
});
test('driving in without a permit starts it; rolling along the Scalettastrasse, a permit or feet do not', () => {
  assert.match(drive(() => 9).types, /^start/);
  assert.equal(drive(() => 9, { exempt: true, seconds: 25 }).types, '');
  assert.equal(drive(() => 9, { walk: () => true, seconds: 25 }).types, '');
  assert.equal(drive(() => 10, { seconds: 12, line: (d) => ({ x: -61 + d * 0.2, z: -630 + d }) }).types, '');
});
test('who stops at the wheel is held within seconds, who gets out and walks off is not', () => {
  const held = drive((t, s) => (s > 60 ? 0 : 10));
  assert.equal(held.types, 'start caught');
  assert.ok(held.events[1].t - held.events[0].t < 16);
  assert.equal(held.events[1].gate.id, 'west');
  assert.equal(drive((t, s) => (s > 60 ? 0 : 10), { walk: (t, s) => s > 60 }).types, 'start lost');
});
test('dawdling does not get you through, driving fast does', () => {
  const far = (d) => along(west, d); // (straight on: what is asked is only the distance)
  assert.equal(drive(() => 8, { line: far }).types, 'start caught');
  const fast = drive(() => 34, { line: far });
  assert.equal(fast.types, 'start lost');
  assert.ok(fast.events[1].t - fast.events[0].t < 40);
});
test('the fine is never more than the wallet holds', () => {
  assert.equal(fineFor(0), 0); assert.equal(fineFor(37.9), 37); assert.equal(fineFor(90000), CHASE.fine);
});
