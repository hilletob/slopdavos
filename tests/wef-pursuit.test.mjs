import assert from 'node:assert/strict';
import test from 'node:test';
import './helpers/dom-stub.mjs';
import { layClosures } from '../js/road-closures.js';
import { CHASE, CITY, GATES, WEF_CLOSURES, beforeGate, createPursuit, fineFor, nearestGate, onClosed } from '../js/wef-pursuit.js';

const { DAVOS_DATA } = await import('../js/davos-geodata.js');
const closures = layClosures(DAVOS_DATA.roads, WEF_CLOSURES);
const west = GATES[0], along = (q, d) => ({ x: q.x + Math.sin(q.yaw) * d, z: q.z + Math.cos(q.yaw) * d });
/**
 * A car with a mass from 60 m before the west gate, at the wheel somebody who wants v(t, x) m/s and holds the line `z0`
 * of the gate's axis; the patrol cars push it about. walk(t): gets out and walks off
 */
function drive(v, { exempt = false, walk = () => false, seconds = 240, dt = 1 / 30, seed = 1, steer = 1 } = {}) {
  let s = seed; const rand = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const p = createPursuit(CHASE, { rand }), events = [], f = { x: Math.sin(west.yaw), z: Math.cos(west.yaw) }, o = along(west, -60);
  const b = { x: o.x, z: o.z, yaw: west.yaw, sin: f.x, cos: f.z, halfW: 0.95, halfL: 2.3, mass: 1500, vx: 0, vz: 0, angularVel: 0 };
  let out = false, foot = 0, hold = 0, hits = 0, most = 0, stood = 0;
  for (let t = 0; t < seconds; t += dt) {
    out ||= walk(t);
    if (!out) {
      const want = v(t), fwd = b.vx * b.sin + b.vz * b.cos, side = b.vx * b.cos - b.vz * b.sin, across = (b.x - o.x) * f.z - (b.z - o.z) * f.x;
      const nf = fwd + Math.max(-9 * dt, Math.min(5 * dt, want - fwd)), ns = side * Math.exp(-dt * 5);
      let off = west.yaw - Math.atan2(across, 12) * steer - b.yaw; off -= Math.round(off / (Math.PI * 2)) * Math.PI * 2;
      const turn = Math.min(1.4, Math.abs(fwd) * 0.35); b.angularVel += (Math.max(-turn, Math.min(turn, off * 3)) - b.angularVel) * Math.min(1, dt * 6);
      b.yaw += b.angularVel * dt; b.sin = Math.sin(b.yaw); b.cos = Math.cos(b.yaw);
      b.vx = b.sin * nf + b.cos * ns; b.vz = b.cos * nf - b.sin * ns; b.x += b.vx * dt; b.z += b.vz * dt;
      most = Math.max(most, Math.abs(across));
    } else foot += 1.5 * dt;
    const e = p.step(dt, { x: b.x, z: b.z + foot, yaw: b.yaw, speed: out ? 1.5 : b.vx * b.sin + b.vz * b.cos, driving: !out, exempt, closures, body: b });
    hold = Math.max(hold, p.hold); hits += p.hits.length;
    if (p.on && Math.hypot(b.vx, b.vz) < CHASE.still) stood += dt;
    for (const c of p.cops) assert.ok(Number.isFinite(c.x + c.z + c.yaw + c.v) && Math.abs(c.v) <= CHASE.top + 12, `a patrol car at ${c.v} m/s`);
    if (e) { events.push({ ...e, t }); if (e.type !== 'start') break; }
  }
  return { events, p, hold, hits, most, stood, b, types: events.map((e) => e.type).join(' ') };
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
test('driving in without a permit starts it; along the Scalettastrasse, with a permit or on foot it does not', () => {
  assert.match(drive(() => 9).types, /^start/);
  assert.equal(drive(() => 9, { exempt: true, seconds: 25 }).types, '');
  assert.equal(drive(() => 9, { walk: () => true, seconds: 25 }).types, '');
  const p = createPursuit(); let any = null;
  for (let t = 0; t < 12; t += 1 / 30) any ||= p.step(1 / 30, { x: -61 + t * 2, z: -630 + t * 10, yaw: 0.2, speed: 10, driving: true, closures });
  assert.equal(any, null);
});
test('who stops at the wheel is held within seconds, who gets out and walks off is not', () => {
  const held = drive((t) => (t > 13 ? 0 : 10));
  assert.equal(held.types, 'start caught');
  assert.ok(held.events[1].t - held.events[0].t < 18, `${held.events[1].t}`);
  assert.equal(held.events[1].gate.id, 'west');
  assert.equal(drive((t) => (t > 13 ? 0 : 10), { walk: (t) => t > 15 }).types, 'start lost');
});
test('they push, and never have anybody whose car does not stand still', () => {
  for (let seed = 1; seed < 9; seed++) for (const v of [7, 12, 17]) {
    const r = drive(() => v, { seed: seed * 977, seconds: 60 });
    assert.ok(r.hits > 3, `${v} m/s: ${r.hits} hits`);
    if (r.types.includes('caught')) assert.ok(r.stood >= CHASE.held[1] * 0.9, `${v} m/s: caught after standing ${r.stood.toFixed(1)} s`);
  }
});
test('a push moves the car off its line, and it can still be driven', () => {
  const r = drive(() => 13, { seconds: 45, seed: 5 });
  assert.ok(r.most > 0.6 && r.most < 40, `${r.most.toFixed(1)} m off`);
});
test('driving on after a stop breaks free of them', () => {
  let r = 0;
  for (let seed = 1; seed < 9; seed++) r += drive((t) => (t > 13 && t < 16 ? 0 : 16), { seed: seed * 313, seconds: 40 }).types === 'start caught' ? 0 : 1;
  assert.ok(r >= 5, `${r} of 8 get away again`);
});
test('fast driving shakes them off', () => {
  const fast = drive((t) => (t < 8 ? 12 : 38));
  assert.equal(fast.types, 'start lost');
  assert.ok(fast.events[1].t - fast.events[0].t < 60);
});
test('the fine is never more than the wallet holds', () => {
  assert.equal(fineFor(0), 0); assert.equal(fineFor(37.9), 37); assert.equal(fineFor(90000), CHASE.fine);
});
test('in town the police come again once the calm after a chase has run out, also with no closed street about', () => {
  const p = createPursuit(CHASE, { rand: () => 0.5 }), me = { x: 0, z: 0, yaw: 0, speed: 12, driving: true, closures: [], body: { x: 0, z: 0, sin: 0, cos: 1, halfW: 0.95, halfL: 2.3, mass: 1500, vx: 0, vz: 12, angularVel: 0 } };
  const by = () => ({ x: me.x, z: me.z - 30, yaw: 0, v: 8 });
  assert.equal(p.begin('people', me, by(), CITY)?.type, 'start');
  for (let i = 0; i < 30; i++) p.step(1 / 30, me);
  p.stop(); p.rest(CITY.calm * 0.5);
  assert.equal(p.begin('people', me, by(), CITY), null, 'not at once');
  for (let i = 0; i < 40; i++) p.rest(CITY.calm / 60);
  for (const from of [by(), null]) { // (a patrol of the traffic; one that stands at an event: then it comes from behind)
    me.x += 400; me.body.x = me.x;
    if (from) from.x = me.x;
    assert.equal(p.begin('people', me, from, CITY)?.type, 'start', 'again');
    for (let i = 0; i < 60; i++) { me.z += 0.4; me.body.z = me.z; assert.equal(p.step(1 / 30, me)?.type, undefined, 'and it lasts'); }
    assert.ok(p.on && p.cops.length > 0);
    p.stop(); p.rest(60);
  }
});
