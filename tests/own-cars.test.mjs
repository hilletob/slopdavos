import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three/webgpu';
import { BASES, GARAGE_MODELS, createHomeStore, garageCars } from '../js/homebase.js';
import { BODY_SPECS, buildCarGeometry, buildCarProxyGeometry } from '../js/actor-models.js';
import { carHalfWidthAt, carShape } from '../js/car-bodies.js';
import { plateList, ownPlate, taxiPlate, POLICE_PLATE } from '../js/plates.js';
import { drawnLift, drawnHeight, loadYards, springs, wheelPlane } from '../js/drawn-ground.js';
import { carOutline, createGarage } from '../js/gta-garage.js';

const all = () => {
  const store = createHomeStore({ getItem: () => JSON.stringify({ v: 1, owned: Object.fromEntries(BASES.filter((b) => b.price).map((b) => [b.id, {}])), rented: { [BASES[0].id]: true } }), setItem() {} });
  return garageCars(store, 0);
};

test('the plates of the own cars: each its own number from Graubünden, not the T3\'s nor the police\'s', () => {
  const cars = all(), list = plateList(), own = cars.map((c) => ownPlate(c.slot));
  assert.equal(cars.length, BASES.reduce((n, b) => n + b.cars.length, 0));
  assert.equal(new Set(own).size, cars.length);
  for (const i of own) {
    assert.ok(i > 0 && i !== POLICE_PLATE);
    assert.equal(list[i].canton, 'GR');
  }
  assert.equal(new Set(own.map((i) => list[i].number)).size, cars.length);
  // the traffic's taxis: from Graubünden too, whatever their paint, none twice among the ten
  const taxis = Array.from({ length: 10 }, (_, n) => taxiPlate(n));
  assert.ok(taxis.every((i) => list[i].canton === 'GR' && i !== 0 && i !== POLICE_PLATE));
  assert.equal(new Set(taxis).size, taxis.length);
});

test('the dear cars\' bodies: low, without rails, the wheels in their arches, a cheap far version', () => {
  const [estate, sport, gt] = [BODY_SPECS.sedan, BODY_SPECS.sport, BODY_SPECS.gt];
  assert.deepEqual([GARAGE_MODELS.estate, GARAGE_MODELS.sport, GARAGE_MODELS.gt].map((m) => m.bodyType), ['sedan', 'sport', 'gt']);
  assert.ok(estate.rails && !sport.rails && !gt.rails);
  assert.ok(carOutline('gt').top < carOutline('sport').top && carOutline('sport').top < carOutline('sedan').top);
  assert.ok(gt.doors.length === 2 && sport.doors.length === 3, 'two doors, four doors');
  assert.ok(gt.wheelRadius > sport.wheelRadius && sport.wheelRadius > estate.wheelRadius);
  assert.ok(gt.zFront - gt.cabin.cowl > estate.zFront - estate.cabin.cowl + 0.3, 'a long bonnet');
  for (const spec of [sport, gt]) {
    const geo = buildCarGeometry(spec, false), far = buildCarProxyGeometry(spec), tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
    geo.computeBoundingBox();
    const b = geo.boundingBox;
    assert.ok(b.max.y < spec.top + 0.02 && b.max.y > spec.top - 0.05, `${spec.name}: ${b.max.y} high`);
    assert.ok(geo.attributes.position.array.every(Number.isFinite));
    assert.ok(tris(geo) < 4000 && tris(far) < 600, `${spec.name}: ${tris(geo)} / ${tris(far)} triangles`);
    // the tyre stands in the arch: under the body's edge, no further out than the flared flank
    const { archR, low, edge } = carShape(spec);
    assert.ok(archR > spec.wheelRadius + 0.04 && low(spec.wheelZ) < edge(spec.wheelZ), spec.name);
    assert.ok(spec.wheelX + Math.min(spec.wheelRadius * 0.31, 0.112) < carHalfWidthAt(spec, spec.wheelZ, low(spec.wheelZ)) + 0.015, `${spec.name}: the tyre under the flank`);
  }
});

test('a car on its four wheels: pitched and rolled with the ground, a kerb under one wheel left to the springs', () => {
  const plane = (x, z) => 3 + 0.05 * x - 0.08 * z;
  for (const heading of [0, 0.7, 2.4, -1.9]) {
    const L = 1.36, T = 0.8, s = wheelPlane(10, -4, heading, L, T, plane);
    assert.ok(Math.abs(s.y - plane(10, -4)) < 1e-9 && Math.abs(s.warp) < 1e-9);
    const m = new THREE.Object3D();
    m.position.set(10, s.y, -4); m.rotation.order = 'YXZ'; m.rotation.set(s.pitch, heading, s.roll); m.updateMatrixWorld(true);
    for (const l of [-L, L]) for (const t of [-T, T]) {
      const p = m.localToWorld(new THREE.Vector3(t, 0, l));
      assert.ok(Math.abs(p.y - plane(p.x, p.z)) < 0.003, 'the wheel\'s foot on the ground');
    }
  }
  // heading 0: ahead is +z, the left +x
  const kerb = wheelPlane(0, 0, 0, 1.36, 0.8, (x, z) => (x > 0 && z > 0 ? 0.16 : 0));
  assert.ok(Math.abs(kerb.warp - 0.04) < 1e-9 && Math.abs(kerb.y - 0.04) < 1e-9 && kerb.pitch < 0 && kerb.roll > 0);
  assert.deepEqual(springs(0), { up: 0, down: 0, lift: 0 });
  for (const warp of [0.02, -0.04, 0.07]) {
    const s = springs(warp), w = Math.abs(warp);
    assert.ok(Math.abs(s.lift + s.up - w) < 1e-9 && Math.abs(s.lift - s.down + w) < 1e-9, 'all four on the ground');
  }
});

test('the bays of the homes: no step from wheel to wheel, before and after the yards are known', async (t) => {
  // (the cells' files, read from the disk)
  t.mock.method(globalThis, 'fetch', async (url) => ({ ok: true, json: async () => JSON.parse(readFileSync(url, 'utf8')) }));
  // (on a yard, or on the street's asphalt that reaches into the bay: with all four wheels)
  const level = (c) => {
    const spec = BODY_SPECS[c.bodyType], lifts = [];
    wheelPlane(c.x, c.z, c.heading, spec.wheelZ, spec.wheelX, (x, z) => { lifts.push(drawnLift(x, z)); return 0; });
    assert.ok(lifts.every((l) => l === lifts[0] && l >= 0.06 && l <= 0.11), `${c.id}: ${lifts}`);
  };
  all().forEach(level);
  assert.equal((await Promise.all(all().map((c) => loadYards(c.x, c.z)))).filter(Boolean).length, BASES.filter((b) => b.cars.length).length - 1, 'a cell a home (the room and the Hotel Post share one), fetched once');
  all().forEach(level);
});

test('the garage: a car stands on the drawn ground in its bay, where it was left, and after a reload', () => {
  const cm = { getActiveEntity: () => null }, garage = createGarage({ scene: new THREE.Scene(), cm });
  garage.restore([{ id: 'talstrasse-0', x: -700, z: 300, heading: 1 }]);
  garage.setCars(all());
  for (const q of garage.cars) {
    const spec = BODY_SPECS[q.bodyType], s = q.stance;
    const want = wheelPlane(q.x, q.z, q.heading, spec.wheelZ, spec.wheelX, (x, z) => drawnHeight(x, z));
    assert.ok(Math.abs(q.y - want.y) < 1e-6 && Math.abs(s.pitch - want.pitch) < 1e-6, q.id);
    assert.equal(q.collider.position.y, q.y);
  }
  const q = garage.cars.find((c) => c.id === 'talstrasse-0');
  assert.deepEqual([q.x, q.z], [-700, 300]);
  garage.take(q);
  garage.leave(q, { x: -690, z: 310, heading: 2 });
  assert.deepEqual([q.x, q.z, q.heading], [-690, 310, 2]);
  assert.ok(Math.abs(q.y - drawnHeight(-690, 310)) < 0.4);
  // on its side it is still that after a reload, whether the garage has the car already or only later; the tow truck's work is kept too
  garage.take(q); garage.leave(q, { x: -690, z: 310, heading: 2, lie: -1 });
  const kept = JSON.parse(JSON.stringify(garage.state()));
  assert.equal(kept.find((c) => c.id === q.id).lie, -1);
  for (const early of [true, false]) {
    const next = createGarage({ scene: new THREE.Scene(), cm });
    if (early) next.restore(kept);
    next.setCars(all());
    if (!early) next.restore(kept);
    assert.equal(next.cars.find((c) => c.id === q.id).lie, -1, `restored ${early ? 'before' : 'after'} the cars`);
  }
  garage.right(q);
  assert.equal(garage.state().find((c) => c.id === q.id).lie, 0);
});
