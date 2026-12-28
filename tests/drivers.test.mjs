// Whoever drives: the hands in the cockpits (js/cockpit-body.js) and the drivers behind the panes (js/driver-glass.js, js/drivers.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import * as THREE from 'three';
import { readPeople } from '../js/character/library.js';
import { buildPerson } from '../js/character/body.js';
import { B, FullPose } from '../js/character/skeleton.js';
import { person } from '../js/character/spec.js';
import { OUTFITS } from '../js/character/wardrobe.js';
import { atWheel, handTurn, seated, wheelHolds, withoutHead } from '../js/cockpit-body.js';
import { AMBULANCE_COCKPIT, LORRY_COCKPIT, QUAD_COCKPIT, SNOWCAT_COCKPIT, T3_COCKPIT, TIPPER_COCKPIT, busCockpit, openSeat, pv5Cockpit, upright } from '../js/cockpit-specs.js';
import { PASSERS, PLAYER, ROW, ROWS, TRADES, drivenBy, rowOf } from '../js/driver-glass.js';
import { QUAD_MODEL } from '../js/quad.js';
import { driverSpec } from '../js/drivers.js';

const raw = zlib.gunzipSync(fs.readFileSync(new URL('../assets/models/character/people.bin.gz', import.meta.url))), lib = readPeople(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
/** What js/character/figure.js is without its mesh: enough to be sat down */
function figureOf(sex) {
  const body = buildPerson(lib, person({ sex, outfit: OUTFITS.alltag }), 0), full = new FullPose(body.joints, body.female), s = body.scale;
  return { scale: s, female: body.female, full, geometry: body.geometry, pose: (rig, extra) => { full.expand(rig.pose, extra); }, eyes: () => full.at(B.head, body.eye, s) };
}
const CABINS = { t3: T3_COCKPIT, pv5: pv5Cockpit('pv5'), bus: busCockpit(), lorry: LORRY_COCKPIT, ambulance: AMBULANCE_COCKPIT, tipper: TIPPER_COCKPIT, snowcat: SNOWCAT_COCKPIT };

test('the hands go with the wheel at first, and never further than they reach', () => {
  assert.ok(Math.abs(handTurn(0.1) - 0.1) < 0.002);
  for (let a = 0; a < 6; a += 0.1) { assert.ok(handTurn(a + 0.1) >= handTurn(a) && handTurn(a) <= 1.05); assert.ok(Math.abs(handTurn(-a) + handTurn(a)) < 1e-9); }
});

test('both hands hold the rim, straight on and in a turn, the eyes stay where the camera is', () => {
  for (const sex of ['f', 'm']) {
    const figure = figureOf(sex), seat = seated(figure);
    for (const [name, c] of Object.entries(CABINS)) {
      const holds = wheelHolds(c.wheel), at = new THREE.Vector3(...c.wheel.at);
      seat.sit(c.seat, c.floor, holds);
      const eyes = figure.eyes();
      assert.ok(Math.hypot(...eyes.map((v, i) => v - c.seat[i])) < 0.12, `${name} ${sex}: the eyes ${eyes.map((v) => v.toFixed(2))} at ${c.seat}`);
      for (const steer of [0, 0.03, 0.06]) {
        for (let n = 0; n < 40; n++) seat.pose({ steer });
        holds({ steer }).forEach((h, i) => {
          assert.ok(Math.abs(at.distanceTo(new THREE.Vector3(...h.p)) - c.wheel.radius) < 0.01, `${name}: on the rim`);
          const g = figure.full.grip(i, figure.scale).p;
          assert.ok(Math.hypot(...g.map((v, k) => v - h.p[k])) < 0.03, `${name} ${sex}, hand ${i} at ${steer}: ${g.map((v) => v.toFixed(2))} for ${h.p.map((v) => v.toFixed(2))}`);
        });
      }
      const [l, r] = holds({ steer: 0 });
      assert.ok(l.p[0] > r.p[0], `${name}: the left hand at the left (+x)`);
    }
  }
});

test('an open machine\'s driver closes both hands round its wheel', () => {
  const wheel = { at: [0, 1.92, 1.6], rake: Math.PI / 2 - 0.6, radius: 0.19 }, rig = {}, { grips } = atWheel(rig, { wheel, lean: 0.05 });
  assert.ok(rig.grip, 'the rig closes its hands');
  const [l, r] = grips, axis = new THREE.Vector3(0, Math.sin(wheel.rake), -Math.cos(wheel.rake)), at = new THREE.Vector3(...wheel.at);
  assert.ok(l.at.x > 0 && Math.abs(l.at.x + r.at.x) < 1e-6);
  for (const g of grips) {
    const from = g.at.clone().sub(at);
    assert.ok(Math.abs(from.length() - wheel.radius) < 0.01 && Math.abs(from.dot(axis)) < 0.01, 'on the rim');
    assert.ok(Math.abs(g.dir.dot(axis)) < 1e-6 && Math.abs(g.dir.dot(from)) < 1e-3, 'along the rim');
  }
  assert.equal(atWheel(rig, QUAD_MODEL.seat), QUAD_MODEL.seat, 'bars are held as they were');
});

test('one does not see one\'s own head', () => {
  const { geometry: g } = figureOf('f'), before = g.index.count;
  withoutHead(g);
  assert.ok(g.index.count < before && g.index.count > before * 0.3, `${before} → ${g.index.count}`);
  const { boneAt, weight } = g.attributes;
  for (const v of g.index.array) for (let i = 0; i < 4; i++) assert.ok(!([B.head, B.eyeL, B.eyeR].includes(boneAt.array[v * 4 + i]) && weight.array[v * 4 + i] > 150));
});

test('on the bikes and the open machines one sits up and back to see the bars', () => {
  const seat = QUAD_MODEL.seat, was = seat.seat.z;
  assert.equal(upright(seat, false), seat);
  assert.ok(upright(seat, true).lean <= 0.1);
  assert.equal(upright(seat, true, QUAD_COCKPIT.back).seat.z, was - QUAD_COCKPIT.back);
  assert.equal(seat.seat.z, was, 'the model\'s own seat stays');
  const o = openSeat('x', seat, 30);
  assert.ok(o.back > 0 && o.seat[2] > was - o.back && o.seat[1] > seat.bars.y);
});

test('every trade has a row of its own, a vehicle knows who drives it', () => {
  assert.equal(new Set(Object.values(ROW)).size, TRADES.length);
  assert.ok(Object.values(ROW).every((r) => r > 0 && r < ROWS));
  const g = new THREE.Group(), m = new THREE.Mesh(); g.add(m);
  drivenBy(g, PLAYER);
  assert.equal(m.userData.driver, PLAYER);
  drivenBy(g, ROW.feuerwehr + 1);
  assert.equal(m.userData.driver - 1, ROW.feuerwehr);
});

test('whoever gets out of a car is the one behind its panes', () => {
  assert.equal(rowOf({ bodyType: 'truck', paint: [1, 0, 0] }), ROW.arbeit);
  assert.equal(rowOf({ bodyType: 'sedan', isPolice: true, paint: [1, 1, 1] }), ROW.polizei);
  assert.equal(rowOf({}, true), ROW.chauffeur);
  const seen = new Set();
  for (let i = 0; i < 200; i++) {
    const paint = [0, 1, 2].map((k) => Math.fround((i * (0.137 + k * 0.071)) % 1)), row = rowOf({ bodyType: 'hatch', paint });
    assert.ok(row > TRADES.length && row < ROWS); seen.add(row);
    assert.equal(row, rowOf({ bodyType: 't3', paint: paint.map((c) => c - 0.11) }), 'the T3 takes its paint a little lighter');
  }
  assert.equal(seen.size, PASSERS);
  for (let i = 1; i < ROWS; i++) { const p = person(driverSpec(i)); assert.match(p.body, /^(woman|man)$/, 'no children at the wheel'); assert.deepEqual(p, person(driverSpec(i))); }
});
