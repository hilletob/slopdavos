import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ICE_MISSIONS, HOCKEY_PENALTY_MISSION,
  TRACK, TRACK_LANES, LAP_LENGTH, trackParam, trackPoint, spineDistance,
  RINK, rinkLocal, rinkWorld, rinkHeadingLocal, rinkHeadingWorld, clampToRink
} from '../js/missions-data-ice.js';
import { MISSIONS, getMission, relativeBearing } from '../js/missions-data.js';
import { frameWith, near } from './helpers/frames.mjs';

// tests/missions-ice.test.mjs — the ice missions' pure logic (js/missions-data-ice.js): the skater, the 400 m track's
// lap count and its infield, the rink, the curling stones and their score (the hockey: tests/missions-hockey.test.mjs). No three.js.

const frame = frameWith({ verticalSpeed: 0, agl: 0, dt: 1 / 60, night: false });

test('the ice missions are listed, complete and on the ice', () => {
  for (const m of ICE_MISSIONS) {
    assert.ok(MISSIONS.includes(m), `${m.id} is in MISSIONS`);
    assert.equal(getMission(m.id), m);
    assert.equal(m.mode, 'person');
    assert.ok(m.objectives.length >= 2);
    const state = m.createState();
    for (const o of m.objectives) {
      const v = o.check(frame({ x: m.start.x, z: m.start.z }), state);
      assert.equal(typeof v.done, 'boolean');
      assert.equal(v.done, false, `${m.id}/${o.id} is not done before anything happened`);
    }
  }
  assert.deepEqual(ICE_MISSIONS.map((m) => m.id), ['hockey-penalty']);
  // the starts: on the rink's centre spot
  const h = rinkLocal(HOCKEY_PENALTY_MISSION.start.x, HOCKEY_PENALTY_MISSION.start.z);
  near(h.x, -1.5, 1e-6); near(h.y, 0, 1e-6);
  // the hockey pin stands outside the arena (the rink is inside), the others at their start
  const pin = rinkLocal(HOCKEY_PENALTY_MISSION.pin.x, HOCKEY_PENALTY_MISSION.pin.z);
  assert.ok(pin.x > RINK.halfL + 20);
});

test('the 400 m track: the measured line is 400 m, positions map along it, counter-clockwise with the infield on the left', () => {
  near(LAP_LENGTH, 400, 0.5, 'lap');
  for (const s of [0, 30, 89, 120, 200, 260, 330, 399]) {
    const p = trackPoint(s);
    const ds = trackParam(p.x, p.z) - s;
    near(Math.abs(ds - Math.round(ds / LAP_LENGTH) * LAP_LENGTH), 0, 0.05, `param at ${s}`);
    near(spineDistance(p.x, p.z), TRACK_LANES.line, 0.1); // (u is unit to 4 digits)
    // the infield (the track's centre) lies on the skater's left everywhere
    const p2 = trackPoint(s + 0.5);
    const h = Math.atan2(p2.x - p.x, p2.z - p.z);
    near(Math.abs(((h - p.heading + Math.PI) % (2 * Math.PI)) - Math.PI), 0, 0.05, `heading at ${s}`);
    if (s % 89 > 5) assert.ok(relativeBearing(p.x, p.z, p.heading, TRACK.x, TRACK.z) > 0, `the infield on the left at ${s}`);
  }
  // the outer lane maps to the same metre
  const o = trackPoint(150, 4);
  near(trackParam(o.x, o.z), 150, 6);
});

test('the rink: frames, headings and the boards', () => {
  for (const [x, y] of [[0, 0], [10, -3], [-25, 12]]) {
    const w = rinkWorld(x, y);
    const l = rinkLocal(w.x, w.z);
    near(l.x, x, 1e-9); near(l.y, y, 1e-9);
  }
  for (const a of [0, 0.4, -1.2, 2.5]) near(rinkHeadingLocal(rinkHeadingWorld(a)), a, 1e-9);
  // +y is to the right of a skater facing the goal (+x)
  const h = rinkHeadingWorld(0), w = rinkWorld(0, 5);
  assert.ok(relativeBearing(RINK.x, RINK.z, h, w.x, w.z) < 0);
  const p = { x: 40, y: 0 };
  assert.equal(clampToRink(p, 0.5), true);
  near(p.x, RINK.halfL - 0.5, 1e-9);
  const c = { x: 29, y: 14 };
  assert.equal(clampToRink(c, 0.5), true);
  assert.ok(c.x < 29 && c.y < 14, 'the rounded corner');
  const inside = { x: 5, y: 5 };
  assert.equal(clampToRink(inside), false);
});
