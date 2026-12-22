import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BOGIES, CAR_GAP, CAR_TYPES, END_LENGTH, HALF_WIDTH, MID_LENGTH, TIP, UNIT_NUMBERS, buildSaloon, carGeometry, carLength, saloon, sideOf } from '../js/rhb-model.js';
import { LAMP, Sculpt } from '../js/cockpit.js';

const box = (g) => { g.computeBoundingBox(); return g.boundingBox; };

test('the Capricorn has the published measures', () => {
  assert.ok(Math.abs(2 * END_LENGTH + 2 * MID_LENGTH + 3 * CAR_GAP - 76.432) < 0.1, 'over the couplers');
  assert.ok(Math.abs(2 * HALF_WIDTH - 2.67) < 1e-9);
  for (const [a, b] of Object.values(BOGIES)) assert.ok(Math.abs(a - b - 12.83) < 0.06, 'between the bogies');
});

test('every car: within its length and the clearance, near and far, whole numbers of triangles', () => {
  for (const type of CAR_TYPES) {
    const half = carLength(type) / 2, near = carGeometry(type), far = carGeometry(type, { far: true });
    for (const g of [near, far]) {
      const b = box(g), n = g.attributes.position.count;
      assert.equal(n % 3, 0);
      for (const name of ['normal', 'uv', 'aPart']) assert.equal(g.attributes[name].count, n, `${type} ${name}`);
      assert.ok(Object.values(g.attributes).every((a) => a.array.every(Number.isFinite)), `${type}: numbers`);
      assert.ok(b.min.y >= -0.001 && b.max.y < 4.9, `${type}: on the rails, under the wire`);
      assert.ok(b.max.x < 1.6 && b.min.x > -1.6, `${type}: its mirrors within the clearance`);
      // (the gangway reaches into the gap, an end car's coupler to its very end)
      assert.ok(b.min.z > -half - CAR_GAP && b.max.z < half + CAR_GAP && b.max.z > half - 0.45, `${type}: ${b.min.z} ${b.max.z}`);
    }
    assert.ok(near.attributes.position.count / 3 < 3700, `${type}: ${near.attributes.position.count / 3} triangles`);
    assert.ok(far.attributes.position.count / 3 < 1000, `${type}, far`);
  }
  assert.ok(TIP < END_LENGTH / 2);
});

test('the sides: panes and doors in a row, none over another, within the car', () => {
  for (const type of CAR_TYPES) {
    for (const side of [1, -1]) {
      const { panes, door } = sideOf(type, side), all = [...panes, { z0: door[0], z1: door[1] }].sort((a, b) => a.z0 - b.z0);
      assert.ok(panes.length >= 5 && Math.abs(door[1] - door[0] - 1.42) < 0.05, `${type} ${side}`);
      for (let i = 1; i < all.length; i++) assert.ok(all[i].z0 > all[i - 1].z1 + 0.1, `${type} ${side}: ${all[i - 1].z1} ${all[i].z0}`);
      assert.ok(all[0].z0 > -carLength(type) / 2 && all.at(-1).z1 < carLength(type) / 2);
    }
  }
});

test('a passenger\'s saloon: the panes as outside, the eye over the seats, either way round', () => {
  for (const type of ['midB', 'midA']) {
    for (const turned of [false, true]) {
      const c = saloon(type, turned), [part] = buildSaloon(c, { Sculpt, LAMP }).parts, b = box(part.geometry);
      assert.ok(b.max.x < HALF_WIDTH && b.min.x > -HALF_WIDTH && b.max.z < MID_LENGTH / 2 && b.min.z > -MID_LENGTH / 2);
      assert.ok(Math.abs(c.seat[0]) < 1 && c.seat[1] > b.min.y + 1.5 && c.seat[1] < b.max.y - 0.5);
      assert.ok(part.geometry.attributes.position.count / 3 < 4000);
    }
  }
  assert.notEqual(saloon('midB', true).key, saloon('midB', false).key);
});

test('each train has its number; the stretch at a crossing covers the whole unit', () => {
  const rhb = readFileSync(new URL('../js/rhb.js', import.meta.url), 'utf8'), crossings = readFileSync(new URL('../js/level-crossings.js', import.meta.url), 'utf8');
  assert.ok(UNIT_NUMBERS.length >= Number(rhb.match(/const TRAINS = (\d+)/)[1]));
  assert.ok(Number(crossings.match(/const TRAIN_LENGTH = (\d+)/)[1]) >= 76.4);
});
