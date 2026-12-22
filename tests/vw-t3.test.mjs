import assert from 'node:assert/strict';
import test from 'node:test';
import './helpers/dom-stub.mjs';
import { T3, T3_PAINTS, createVwT3Van, createVwT3Traffic, lampCode } from '../js/vw-t3.js';
import { TRAFFIC_MASS, T3_MIRROR, VEHICLE_SPECS } from '../js/vehicle-specs.js';
import { pickPoolCar, trafficLabel } from '../js/hijack.js';

// (without the GLB, node's fetch reads no file URLs: the procedural body, with the same mirrors)
const van = createVwT3Van(), traffic = createVwT3Traffic(2);

test('the T3 of the player and those of the traffic draw the same vertex buffers with one material', () => {
  for (const name of ['position', 'normal', 'partId']) {
    assert.equal(van.body.geometry.attributes[name], traffic.near.geometry.attributes[name], name);
    assert.equal(van.wheel(1).geometry.attributes[name], traffic.wheelRight.geometry.attributes[name], `wheel ${name}`);
  }
  const material = van.body.material;
  for (const mesh of [van.wheel(-1), ...Object.values(traffic)]) assert.equal(mesh.material, material);
  for (const mesh of [van.body, van.wheel(1), ...Object.values(traffic)]) {
    assert.ok(Object.keys(mesh.geometry.attributes).length + 1 <= 8, 'vertex buffers, with the instances\' matrices');
  }
  assert.notEqual(van.body.geometry.attributes.paintColor, traffic.near.geometry.attributes.paintColor, 'its own colour');
  const far = traffic.far.geometry;
  assert.ok((far.index?.count ?? far.attributes.position.count) / 3 < 200, 'a cheap stand-in far away');
});

test('the lamps: out while nobody drives, high beam, reverse; handed to the instance when they change', () => {
  assert.equal(new Set([lampCode(false), lampCode(true), lampCode(true, true), lampCode(true, false, true), lampCode(true, true, true)]).size, 5);
  const state = van.body.geometry.attributes.carState;
  van.lampState.value.set(1, 1);
  van.carState.value.set(1, 0, 1, 1);
  const version = state.version;
  van.sync();
  assert.deepEqual([...state.array], [1, 0, 1, lampCode(true, true, true)]);
  assert.ok(state.version > version);
  const same = state.version;
  van.sync();
  assert.equal(state.version, same, 'nothing changed: nothing uploaded');
});

test('the door mirrors stand out on both sides, the glass looking back and a little inwards', () => {
  const { position: p, normal: n, partId } = van.body.geometry.attributes;
  const sides = { 1: [], '-1': [] };
  for (let i = 0; i < p.count; i++) {
    if (partId.getX(i) !== 5) continue; // (the glass)
    const side = Math.sign(p.getX(i));
    sides[side].push(p.getX(i) * side);
    assert.ok(n.getZ(i) < -0.95, 'backwards');
    assert.ok(n.getX(i) * side < -0.05, 'inwards');
  }
  for (const xs of Object.values(sides)) {
    assert.equal(xs.length, 6);
    assert.ok(Math.min(...xs) > T3.halfWidth, 'clear of the body');
  }
  assert.ok(T3_MIRROR.size[1] > T3_MIRROR.size[0] && T3_MIRROR.size[0] > T3_MIRROR.size[2] * 2, 'upright, wider than deep');
  assert.ok(VEHICLE_SPECS.car.box.halfW < 0.95, 'the collision box is the body\'s');
});

test('the T3 is a car of the traffic: its name, its weight, one lent to the van of a mission', () => {
  assert.equal(trafficLabel({ bodyType: 't3' }), 'VW T3');
  assert.equal(TRAFFIC_MASS.t3, VEHICLE_SPECS.car.box.mass);
  assert.ok(T3_PAINTS.length >= 4 && T3_PAINTS[0] === 0x2c38b2, 'the royal blue among them');
  const free = { bodyType: 't3', edge: null }, driving = { bodyType: 't3', edge: {}, x: 9, z: 0 };
  assert.equal(pickPoolCar([{ bodyType: 'van', edge: null }, driving, free], 't3', 0, 0), free);
  assert.equal(pickPoolCar([{ ...free, held: true }, { ...free, parked: true }], 't3', 0, 0), null);
});
