import test from 'node:test';
import assert from 'node:assert/strict';
import { inLake } from '../js/davos-lake.js';
import { DOCK, FLOATS, JETTIES, LAUNCH, OBSTACLES, RAFT, beaufort, cableAt, inWakeZone, keepAfloat, lakeWind, nearestShore, obstacleTop, stormWarning, thermalAt, toCable, windHere } from '../js/lake-sport-data.js';
import { CRAFTS, bumpSailor, createSailor, helmTo, pointOfSail, stepSailor, trueAngle } from '../js/sail-physics.js';

// tests/lake-sport.test.mjs — windsurfing and sailing on the Davosersee (js/lake-sport-data.js, js/sail-physics.js)

const wrap = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2, W = (v) => ({ x: 0, z: v }); // (from the north)
/** `deg` off the wind for `seconds`: the sailor as they are then */
function hold(kind, v, deg, { trim = 1, act = false, seconds = 40, pump = 0 } = {}) {
  const h = Math.PI + deg * Math.PI / 180, s = createSailor(kind, 0, 0, h);
  for (let i = 0; i < seconds * 60 && !s.over; i++) stepSailor(s, { steer: Math.max(-1, Math.min(1, wrap(h - s.heading) * 3)), trim, act, pump: pump && i > 240 && i % pump === 0 }, 1 / 60, W(v));
  return s;
}

test('the lake: the jetties stand in it, one sets off in open water, the cable lies in the bay', () => {
  for (const j of JETTIES.slice(0, 1)) assert.ok(inLake(...j.b));
  assert.ok(inLake(RAFT.x, RAFT.z)); assert.ok(inLake(LAUNCH.x, LAUNCH.z)); assert.equal(keepAfloat(LAUNCH.x, LAUNCH.z, 1.2).hit, 0);
  for (const o of OBSTACLES) for (const s of [o.s - o.length / 2, o.s + o.length / 2]) { const p = cableAt(s, o.u, {}); assert.ok(inLake(p.x, p.z), o.id); assert.ok(inWakeZone(p.x, p.z), o.id); }
  const q = toCable(...Object.values(cableAt(80, -6, {})), {}); assert.ok(Math.abs(q.s - 80) < 1e-9 && Math.abs(q.u + 6) < 1e-9);
  assert.ok(nearestShore(DOCK.x, DOCK.z, {}).d < 5);
  assert.equal(inWakeZone(1660, -2600), false);
});
test('a hull stays afloat: out of the shore, off the jetties, on this side of the floats', () => {
  for (const [x, z] of [[1700, -2250], [1656, -2278], [1240, -2280], [1622, -2262]]) { let k = { x, z }; for (let i = 0; i < 6; i++) k = { ...keepAfloat(k.x, k.z, 1.2) }; assert.ok(inLake(k.x, k.z), `${x} ${z}`); assert.ok(!inWakeZone(k.x, k.z)); }
  assert.equal(keepAfloat((FLOATS.a[0] + FLOATS.b[0]) / 2, (FLOATS.a[1] + FLOATS.b[1]) / 2, 1.2).what, 'floats');
  const s = createSailor('dinghy', 0, 0, 0); s.v = 4; assert.ok(bumpSailor(s, 0, -1) > 3.9); assert.equal(s.v, 0);
});
test('the wind: the thermal one of a fine afternoon, none in the morning, more with the weather, a warning in a storm', () => {
  const fine = { wind: 0.2, overcast: 0.05, storm: 0 };
  assert.ok(lakeWind(8 * 60, fine).speed < 2); assert.ok(beaufort(lakeWind(15 * 60, fine).speed) >= 4); assert.ok(lakeWind(15 * 60, fine).z > 5, 'down the lake, from the north');
  assert.ok(lakeWind(15 * 60, { ...fine, overcast: 1 }).speed < 3.5); assert.ok(lakeWind(9 * 60, { wind: 0.9 }).speed > 8);
  assert.equal(thermalAt(3 * 60), 0); assert.ok(stormWarning({ storm: 0.8 }) && !stormWarning(fine) && !stormWarning(null));
  const wind = { ...lakeWind(15 * 60, fine) }; let hi = 0, lo = 99; for (let i = 0; i < 900; i++) { const v = windHere(1700, -2600, i, wind).speed; hi = Math.max(hi, v); lo = Math.min(lo, v); } assert.ok(hi / lo > 1.25 && hi / lo < 2, 'gusts');
});
test('the points of sail: nothing into the wind, the reach the fastest, slower dead before it', () => {
  for (const kind of ['windsurf', 'dinghy']) {
    const v = (d) => hold(kind, 5, d).v;
    assert.ok(v(15) < 0.5, `${kind} in the no-go zone`); assert.ok(v(50) > 1.2, `${kind} close-hauled`); assert.ok(v(95) > v(50) && v(95) > v(175), kind);
  }
  assert.deepEqual([10, 50, 95, 130, 175].map((d) => pointOfSail(d * Math.PI / 180)), ['nogo', 'close', 'beam', 'broad', 'run']);
});
test('the sheet: let fly she stops, hauled in she goes; planing takes wind or a few pulls', () => {
  assert.ok(Math.abs(hold('dinghy', 6, 90, { trim: -1 }).v) < 0.3);
  assert.ok(hold('windsurf', 5.5, 90).plane < 0.5); assert.ok(hold('windsurf', 5.5, 90, { pump: 48 }).plane > 0.8, 'pumped onto the plane');
  assert.ok(hold('windsurf', 7, 110).v > 5); assert.ok(hold('dinghy', 9, 120).v > 4.5);
});
test('too much wind lays her over: hanging out or easing holds her, Space rights her', () => {
  assert.ok(hold('dinghy', 12, 45).over); assert.ok(!hold('dinghy', 12, 45, { trim: -0.6 }).over);
  assert.ok(Math.abs(hold('dinghy', 9, 90, { act: true }).heel) < Math.abs(hold('dinghy', 9, 90).heel));
  const s = hold('windsurf', 12, 60); assert.ok(s.over);
  for (let i = 0; i < 60; i++) stepSailor(s, { steer: 0, trim: 0, act: false }, 1 / 60, W(5)); assert.ok(s.over, 'not by itself');
  for (let i = 0; i < 60 * CRAFTS.windsurf.rightS + 5; i++) stepSailor(s, { steer: 0, trim: 0, act: true }, 1 / 60, W(5)); assert.ok(!s.over); assert.equal(s.capsizes, 1);
});
test('tacking through the wind, gybing before it', () => {
  const s = hold('dinghy', 6, 55, { seconds: 15 }), side = Math.sign(s.boom); s.events.length = 0;
  // (towards the wind and through it, until the sail has come over)
  const luff = Math.sign(trueAngle(s, W(6)));
  for (let i = 0; i < 360; i++) stepSailor(s, { steer: Math.abs(trueAngle(s, W(6)) + luff * 0.9) > 0.1 && Math.sign(s.boom) === side ? luff : 0, trim: 0, act: false }, 1 / 60, W(6));
  assert.ok(s.tacks >= 1); assert.notEqual(Math.sign(s.boom), side);
  const g = hold('dinghy', 6, 165, { seconds: 15 }); for (let i = 0; i < 180; i++) stepSailor(g, { steer: 0.7, trim: 0, act: false }, 1 / 60, W(6)); assert.ok(g.gybes >= 1);
});
test('somebody at the helm gets upwind in tacks and never aground', () => {
  for (const kind of ['windsurf', 'dinghy']) {
    const wind = { ...lakeWind(15 * 60, { wind: 0.2 }) }, s = createSailor(kind, 1640, -2420, 0), m = {}, here = {}; let near = Infinity;
    for (let i = 0; i < 60 * 420; i++) { windHere(s.x, s.z, i / 60, wind, here); stepSailor(s, helmTo(s, 1700, -2700, here, m), 1 / 60, here); near = Math.min(near, Math.hypot(1700 - s.x, -2700 - s.z)); assert.ok(inLake(s.x, s.z)); if (near < 25) break; }
    assert.ok(near < 25, `${kind}: ${near}`); assert.ok(s.tacks > 0);
  }
});
test('the obstacles: a ramp at either end, nothing beside them; the kicker rises to the south', () => {
  for (const o of OBSTACLES) { assert.ok(Number.isNaN(obstacleTop(o, o.s, o.u + o.half + 0.1))); assert.ok(obstacleTop(o, o.s - o.length / 2 + 0.01, o.u) < 0.15); }
  const k = OBSTACLES[0]; assert.ok(obstacleTop(k, k.s + k.length / 2 - 0.01, k.u) > 1.5); assert.equal(obstacleTop(OBSTACLES[1], OBSTACLES[1].s, OBSTACLES[1].u), OBSTACLES[1].h);
});
