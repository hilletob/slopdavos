import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three/webgpu';
import './helpers/dom-stub.mjs';
import { T3, T3_PAINTS, createVwT3Van, createVwT3Traffic, lampCode } from '../js/vw-t3.js';
import { T3_LOOKS, PART, archAt, t3Body, t3Far, t3Wheel, t3Panes } from '../js/vw-t3-body.js';
import { TRAFFIC_MASS, T3_MIRROR, VEHICLE_SPECS } from '../js/vehicle-specs.js';
import { pickPoolCar, trafficLabel } from '../js/hijack.js';

const van = createVwT3Van(), traffic = createVwT3Traffic(2), read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const near = van.body.geometry, meshes = [traffic.near, traffic.far, traffic.wheelLeft, traffic.wheelRight];
const triangles = (g) => g.index.count / 3, bytes = (g) => Object.values(g.attributes).reduce((s, a) => s + (a.isInstancedBufferAttribute ? 0 : a.array.byteLength), g.index.array.byteLength);
/** The vertices of part `id` of a body */
function vertices(g, id) {
  const { position: p, normal: n, tint } = g.attributes, out = [];
  for (let i = 0; i < p.count; i++) if (Math.round(tint.getW(i) * 255) === id) out.push({ x: p.getX(i), y: p.getY(i), z: p.getZ(i), nx: n.getX(i), ny: n.getY(i), nz: n.getZ(i) });
  return out;
}

test('the T3 of the player and those of the traffic draw the same vertex buffers with one material', () => {
  for (const name of ['position', 'normal', 'tint']) {
    assert.equal(near.attributes[name], traffic.near.geometry.attributes[name], name);
    assert.equal(van.wheel(1).geometry.attributes[name], traffic.wheelRight.geometry.attributes[name], `wheel ${name}`);
  }
  const material = van.body.material;
  for (const mesh of [van.wheel(-1), ...meshes]) assert.equal(mesh.material, material);
  for (const mesh of [van.body, van.wheel(1), ...meshes]) assert.ok(Object.keys(mesh.geometry.attributes).length + 1 <= 8, 'vertex buffers, with the instances\' matrices');
  assert.notEqual(near.attributes.paintColor, traffic.near.geometry.attributes.paintColor, 'its own colour');
});

test('what it costs: less than the mesh it had, a lighter one for the phones, a cheap one far away', () => {
  assert.ok(triangles(near) < 11500 && bytes(near) < 270000, `${triangles(near)} triangles, ${bytes(near)} bytes`);
  const phone = t3Body(1), far = t3Far();
  assert.ok(triangles(phone) < 5200 && bytes(phone) < bytes(near) / 2, `phone: ${triangles(phone)} triangles, ${bytes(phone)} bytes`);
  assert.ok(triangles(far) < 600 && bytes(far) < 16000, `far: ${triangles(far)} triangles`);
  assert.ok(triangles(t3Wheel(1, 0)) < 900 && triangles(t3Wheel(1, 1)) < 400);
  assert.equal(vertices(phone, PART.INSIDE).length + vertices(phone, PART.LINING).length, 0, 'nothing inside on the phones: their panes are painted');
});

test('the measures: length, width, height, wheels in their arches, a flat front that leans back', () => {
  for (const g of [near, t3Body(1), t3Far()]) {
    const b = new THREE.Box3().setFromArray(g.attributes.position.array);
    assert.ok(Math.abs(b.max.z - T3.zFront) < 0.03 && Math.abs(b.min.z - T3.zRear) < 0.03, `length ${b.min.z} .. ${b.max.z}`);
  }
  const roof = Math.max(...vertices(near, PART.UPPER).map((v) => v.y));
  assert.ok(Math.abs(roof - T3.height) < 0.01, `the roof at ${roof}`);
  const flank = Math.max(...vertices(near, PART.SIDE).map((v) => v.x));
  assert.ok(Math.abs(flank - T3.halfWidth) < 0.005 && flank < VEHICLE_SPECS.car.box.halfW, 'inside the collision box');
  assert.ok(VEHICLE_SPECS.car.box.halfL > T3.zFront);
  for (const a of T3.axles) {
    for (const d of [-0.3, 0, 0.3]) assert.ok(archAt(a + d) > T3.wheelRadius + Math.sqrt(T3.wheelRadius ** 2 - d * d) + 0.015, 'the tyre clear of its arch');
    assert.equal(archAt(a + 0.5), 0);
  }
  const nose = (y) => Math.max(...vertices(near, PART.FRONT).filter((v) => Math.abs(v.y - y) < 0.02).map((v) => v.z));
  assert.ok(nose(1.1) > nose(0.57) && nose(1.1) - nose(1.55) > 0.33, 'foremost at the crease over the lamps');
  // (every normal is a direction: a surface without one shades black)
  const { normal: n } = near.attributes;
  for (let i = 0; i < n.count; i++) assert.ok(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > 0.9, `normal ${i}`);
});

test('the panes stand before the openings, in the traffic drawn as often as the bodies are', () => {
  const [glass] = traffic.near.children;
  assert.ok(glass.isInstancedMesh && glass.material.transparent && !glass.material.depthWrite && !glass.castShadow);
  assert.equal(glass.instanceMatrix, traffic.near.instanceMatrix);
  for (const n of [0, 2, 1]) { traffic.near.count = n; assert.equal(glass.count, n); }
  assert.ok(triangles(t3Panes()) < 120);
  assert.equal(van.body.children.length, 1, 'the player\'s too: hidden with the body in the first person');
});

test('the looks go by the colour: each its own, the royal blue under a white roof the first', () => {
  assert.deepEqual(T3_PAINTS, T3_LOOKS.map((l) => l.paint));
  assert.ok(T3_PAINTS[0] === 0x2c38b2 && T3_LOOKS[0].louvre && T3_LOOKS[0].sockets && !T3_LOOKS[0].camper && !T3_LOOKS[0].split, 'the player\'s stays as it was');
  const rgb = T3_PAINTS.map((hex) => new THREE.Color(hex));
  for (let i = 0; i < rgb.length; i++) for (let k = 0; k < i; k++) {
    const [a, b] = [rgb[i], rgb[k]];
    assert.ok(Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b) > 0.03, `${i} and ${k} can be told apart`);
  }
  for (const f of ['camper', 'square', 'rack', 'rims']) assert.ok(T3_LOOKS.some((l) => l[f]) && T3_LOOKS.some((l) => !l[f]), f);
  for (const id of [PART.POPTOP, PART.CURTAIN, PART.RACK, PART.SKIS, PART.ROUND, PART.SQUARE, PART.SOCKET, PART.GUY]) assert.ok(vertices(near, id).length, `part ${id}`);
  // (the missions' roof racks and signs begin at 1.97: js/missions-local.js, js/missions-gastro.js)
  assert.ok(T3.height < 1.97);
});

test('the driver sits on the left behind the wheel, under the roof', () => {
  const guy = vertices(near, PART.GUY), mid = (k) => guy.reduce((s, v) => s + v[k], 0) / guy.length;
  assert.ok(Math.abs(mid('x') - VEHICLE_SPECS.car.camera.pov.seat[0]) < 0.05);
  assert.ok(Math.max(...guy.map((v) => v.y)) < 1.72 && Math.min(...guy.map((v) => v.y)) > 0.5);
  assert.ok(Math.max(...guy.map((v) => v.z)) < 1.8);
});

test('the rims of a van with painted wheels in the traffic take its colour', () => {
  const c = traffic.wheelLeft.geometry.attributes.paintColor;
  assert.equal(c, traffic.wheelRight.geometry.attributes.paintColor);
  traffic.paintWheels(1, [0.1, 0.2, 0.3]);
  assert.deepEqual([...c.array].map((v) => +v.toFixed(3)), [0, 0, 0, 0, 0, 0, 0.1, 0.2, 0.3, 0.1, 0.2, 0.3]);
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
  van.paint([0.5, 0.25, 0]);
  assert.deepEqual(van.colour, [0.5, 0.25, 0], 'for the frames of the windows seen from the seat');
});

test('the door mirrors stand out on both sides, the glass looking back and a little inwards', () => {
  const sides = { 1: [], '-1': [] };
  for (const v of vertices(near, PART.MIRROR)) {
    const side = Math.sign(v.x);
    sides[side].push(v.x * side);
    assert.ok(v.nz < -0.95 && v.nx * side < -0.05, 'backwards and inwards');
  }
  for (const xs of Object.values(sides)) assert.ok(xs.length === 4 && Math.min(...xs) > T3.halfWidth, 'clear of the body');
  assert.ok(T3_MIRROR.size[1] > T3_MIRROR.size[0] && T3_MIRROR.size[0] > T3_MIRROR.size[2] * 2, 'upright, wider than deep');
});

test('the T3 is a car of the traffic: its name, its weight, one lent to the van of a mission', () => {
  assert.equal(trafficLabel({ bodyType: 't3' }), 'VW T3');
  assert.equal(TRAFFIC_MASS.t3, VEHICLE_SPECS.car.box.mass);
  const free = { bodyType: 't3', edge: null }, driving = { bodyType: 't3', edge: {}, x: 9, z: 0 };
  assert.equal(pickPoolCar([{ bodyType: 'van', edge: null }, driving, free], 't3', 0, 0), free);
  assert.equal(pickPoolCar([{ ...free, held: true }, { ...free, parked: true }], 't3', 0, 0), null);
});

test('the model it had is gone, with its credit', () => {
  assert.ok(!existsSync(new URL('../assets/models/vw-t3-body.glb', import.meta.url)));
  for (const f of ['play.html', 'js/i18n.js', 'js/vw-t3.js']) assert.ok(!/vw-t3-body\.glb|scale1-100/.test(read(f)), f);
});
