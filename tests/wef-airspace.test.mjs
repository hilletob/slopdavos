import assert from 'node:assert/strict';
import test from 'node:test';
import { groundHeight } from '../js/terrain.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { fineFor } from '../js/wef-pursuit.js';
import { ZONE as SHUTTLE_ZONE } from '../js/missions-data-shuttle.js';
import { AIRSPACE, AIR_TEXT, LIFT, LIFT_AIR, SETDOWN, ZONE, createAirspace, liftPath, lowerPath, patience, restAirspace, stepAirspace, wayOut, zoneGap } from '../js/wef-airspace.js';

// tests/wef-airspace.test.mjs — the closed airspace of the WEF for whoever flies about freely (js/wef-airspace.js): the words, the
// patience, the way out, the scene's path, the place one is set down at, the fine

/** Flies from `from` m outside the wall straight in at `v` m/s; turns back after `turn` s inside (never: Infinity) */
function fly({ from = 700, v = 20, turn = Infinity, s = 120 } = {}) {
  const a = createAirspace(), heard = [], dt = 1 / 30;
  let r = ZONE.r + from, way = -1, inside = 0;
  for (let t = 0; t < s && !a.seized; t += dt) {
    if (a.inside) inside += dt;
    if (inside > turn) way = 1;
    r += way * v * dt;
    stepAirspace(a, ZONE.x + r, ZONE.z, dt);
    for (const e of a.events.splice(0)) heard.push({ ...e, t });
  }
  return { a, heard, kinds: heard.map((e) => e.kind) };
}

test('the zone is the shuttle\'s own', () => assert.equal(SHUTTLE_ZONE, ZONE));

test('one who flies in is warned with the distance, told off, warned a last time and taken out', () => {
  const { heard, kinds } = fly();
  assert.equal(kinds[0], 'near'); assert.ok(heard[0].m > 300 && heard[0].m <= AIRSPACE.near);
  assert.deepEqual(kinds.filter((k) => k !== 'near'), ['in', 'last', 'seize']);
  const at = (k) => heard.find((e) => e.kind === k).t;
  assert.ok(Math.abs(at('last') - at('in') - AIRSPACE.last) < 0.1 && Math.abs(at('seize') - at('in') - AIRSPACE.grace) < 0.1);
  assert.ok(heard.filter((e) => e.kind === 'near').length <= 3, 'no chatter');
});

test('who turns away in time goes free, and flying past outside is nobody\'s business', () => {
  const { a, kinds } = fly({ turn: 3, s: 90 });
  assert.ok(kinds.includes('in') && kinds.includes('clear') && !kinds.includes('last') && !kinds.includes('seize'));
  assert.equal(a.t, 0, 'the patience comes back');
  const b = createAirspace();
  for (let i = 0; i < 900; i++) stepAirspace(b, ZONE.x + ZONE.r + AIRSPACE.near + 50, ZONE.z - 400 + i, 1 / 30);
  assert.equal(b.events.length, 0);
});

test('in and out along the wall: the patience runs out all the same', () => {
  const a = createAirspace(), dt = 1 / 30;
  for (let t = 0; t < 60 && !a.seized; t += dt) stepAirspace(a, ZONE.x + ZONE.r + (t % 3 < 2 ? -5 : 5), ZONE.z, dt);
  assert.ok(a.seized); assert.equal(patience(a), 0);
  restAirspace(a);
  assert.deepEqual([a.seized, a.t, a.inside, a.events.length], [false, 0, false, 0]);
});

test('the scene: out of the zone the short way, smoothly, always clear of the ground, eight to twelve seconds', () => {
  assert.ok(LIFT_AIR >= 8 && LIFT_AIR <= 12, `${LIFT_AIR}`);
  for (const [x, z] of [[185, -650], [185 + 300, -650], [-200, -800], [100, -300], [400, -1000]]) {
    const u = wayOut(x, z), from = { x, y: groundHeight(x, z) + 30, z, vx: -u.x * 18, vz: -u.z * 18 };
    assert.ok(Math.abs(Math.hypot(u.x, u.z) - 1) < 1e-9);
    let was = liftPath(from, u, 0);
    assert.ok(Math.hypot(was.x - x, was.y - from.y, was.z - z) < 1e-9, 'it begins where the hook took them');
    for (let t = 0; t <= LIFT.hook + LIFT.away; t += 1 / 60) {
      const q = liftPath(from, u, t, groundHeight);
      assert.ok(Math.hypot(q.x - was.x, q.z - was.z) * 60 < 100, `no leap at ${t.toFixed(1)} s`);
      assert.ok(q.y >= groundHeight(q.x, q.z) + 6, `${x},${z}: over the ground at ${t.toFixed(1)} s, ${(q.y - groundHeight(q.x, q.z)).toFixed(0)} m`);
      was = q;
    }
    was = liftPath(from, u, LIFT.hook + LIFT.away);
    assert.ok(was.fold === 1 && was.away === 1 && zoneGap(was.x, was.z) > zoneGap(x, z) + 150);
  }
  assert.equal(lowerPath(0), LIFT.from); assert.equal(lowerPath(LIFT.down), 0);
});

test('set down on level, open snow, well outside', () => {
  const { x, z } = SETDOWN, y = groundHeight(x, z);
  assert.ok(zoneGap(x, z) > AIRSPACE.near + 100);
  for (let i = 0; i < 12; i++) assert.ok(Math.abs(groundHeight(x + Math.cos(i) * 12, z + Math.sin(i) * 12) - y) < 0.8);
  for (const b of DAVOS_DATA.buildings) for (let i = 0; i < b.ring.length; i += 2) assert.ok(Math.hypot(b.ring[i] - x, b.ring[i + 1] - z) > 30, b.id);
  for (const r of DAVOS_DATA.roads) for (let i = 0; i < r.pts.length; i += 2) assert.ok(Math.hypot(r.pts[i] - x, r.pts[i + 1] - z) > 12, r.id);
});

test('the fine is never more than the wallet holds, and the words say so', () => {
  assert.deepEqual([5000, 40.7, 0].map((n) => fineFor(n, AIRSPACE)), [AIRSPACE.fine, 40, 0]);
  assert.match(String(AIR_TEXT.done('Fr. 150')), /fine/); assert.match(String(AIR_TEXT.done(null)), /empty/);
});
