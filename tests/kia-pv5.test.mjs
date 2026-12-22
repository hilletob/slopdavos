import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import test from 'node:test';
import './helpers/dom-stub.mjs';
import { CAB_SHIFT, PV5, PV5_KINDS, PV5_MASS, claddingLine, isPv5, pv5Drive, sillLine } from '../js/kia-pv5-shape.js';
import { driveFor, trafficLabel } from '../js/hijack.js';
import { TRAFFIC_MASS } from '../js/vehicle-specs.js';
import { LOOSE_MASS } from '../js/loose-cars.js';
import { BODY_SPECS } from '../js/actor-models.js';
import { pv5Cockpit, seatOf } from '../js/cockpit-specs.js';

const MODEL = new URL('../assets/models/kia-pv5.glb', import.meta.url), read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
// (node's fetch reads no files: the page's does)
const fetched = globalThis.fetch;
globalThis.fetch = async (url) => (String(url).endsWith('kia-pv5.glb') ? new Response(readFileSync(MODEL)) : fetched(url));
const { createPv5Mesh, createPv5Wheels, pv5Ready } = await import('../js/kia-pv5.js');
await pv5Ready;
const kinds = Object.keys(PV5_KINDS), near = Object.fromEntries(kinds.map((k) => [k, createPv5Mesh(k, 'near', 3)])), far = Object.fromEntries(kinds.map((k) => [k, createPv5Mesh(k, 'far', 3)]));
const triangles = (m) => m.geometry.index.count / 3;
const box = (m) => { m.geometry.computeBoundingBox(); return m.geometry.boundingBox; };

test('the PV5\'s bodies: loaded, light, in the real car\'s size', async () => {
  assert.equal(await pv5Ready, true);
  assert.ok(statSync(MODEL).size < 400 * 1024);
  for (const k of kinds) {
    assert.ok(triangles(near[k]) < 7000, `${k}: ${triangles(near[k])} triangles near`);
    assert.ok(triangles(far[k]) < 400, `${k}: ${triangles(far[k])} far`);
    const b = box(near[k]), spec = PV5_KINDS[k];
    assert.ok(Math.abs(b.max.z - spec.zFront) < 0.03 && Math.abs(b.min.z - spec.zRear) < 0.03, `${k}: ${b.min.z.toFixed(2)}..${b.max.z.toFixed(2)}`);
    assert.ok(Math.abs(b.max.y - spec.top) < 0.09, `${k}: ${b.max.y.toFixed(2)} m high`);
    assert.ok(Math.abs(b.max.x + b.min.x) < 0.01, `${k}: as wide to either side`);
    const f = box(far[k]);
    assert.ok(Math.abs(f.max.y - b.max.y) < 0.1 && Math.abs(f.max.z - b.max.z) < 0.12 && Math.abs(f.min.z - b.min.z) < 0.12, `${k}: the far one as big`);
    for (const m of [near[k], far[k]]) for (const v of m.geometry.attributes.position.array) assert.ok(Number.isFinite(v));
  }
  assert.ok(Math.abs(PV5.axles[0] - PV5.axles[1] - 2.995) < 1e-6 && Math.abs(PV5.zFront - PV5.zRear - 4.695) < 1e-6);
});

test('one material for all of them, and the passenger and the cargo van on the same vertices', () => {
  const all = [...Object.values(near), ...Object.values(far), createPv5Wheels(1, 2)];
  assert.equal(new Set(all.map((m) => m.material)).size, 1);
  for (const m of all) assert.ok(Object.keys(m.geometry.attributes).length + 1 <= 8, 'vertex buffers, with the instances\' matrices');
  const a = near.pv5.geometry, b = near.pv5cargo.geometry;
  for (const name of ['position', 'normal']) assert.equal(a.attributes[name], b.attributes[name], name);
  assert.equal(a.index, b.index);
  assert.notEqual(a.attributes.partId, b.attributes.partId, 'the windows apart');
});

test('the wheels stand free in their arches', () => {
  for (const z of PV5.axles) assert.ok(sillLine(z) > 2 * PV5.wheelRadius && claddingLine(z) > sillLine(z) + 0.08);
  assert.ok(sillLine(0) < 0.3 && claddingLine(0) > 0.45);
  const p = near.pv5.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) for (const z of PV5.axles) {
    if (Math.abs(p.getX(i)) > 0.7 && Math.abs(p.getX(i)) < 0.92) assert.ok(Math.hypot(p.getZ(i) - z, p.getY(i) - PV5.wheelRadius) > PV5.wheelRadius + 0.03, `in the wheel: ${p.getX(i)}, ${p.getY(i)}, ${p.getZ(i)}`);
  }
});

test('a van is taken, driven and looked out of like any car; the old minibus is gone', () => {
  for (const k of kinds) {
    assert.ok(isPv5(k) && trafficLabel({ bodyType: k }).includes('PV5'));
    assert.equal(TRAFFIC_MASS[k], PV5_MASS[k]);
    assert.equal(LOOSE_MASS[k], PV5_MASS[k]);
    const d = driveFor(k);
    assert.deepEqual(d, pv5Drive(k));
    assert.ok(d.electric && Math.abs(d.speed * 3.6 - 135) < 1 && d.acceleration > 5);
    const c = pv5Cockpit(k), long = PV5_KINDS[k].zRear < PV5.zRear;
    assert.ok(seatOf(c).seat[1] > 1.4 && Math.abs(c.seat[2] - 0.62 - (long ? CAB_SHIFT : 0)) < 1e-9);
    assert.equal(c.back.kind, k === 'pv5' || k === 'pv5camper' ? 'window' : 'wall');
  }
  assert.equal(new Set(kinds.map((k) => trafficLabel({ bodyType: k }))).size, kinds.length, 'each its own name');
  assert.equal(BODY_SPECS.van, undefined);
  for (const f of ['js/traffic.js', 'js/parking.js', 'js/parking-traffic.js', 'js/seegalerie-lot.js', 'js/missions-data-radar.js', 'js/hijack.js']) assert.doesNotMatch(read(f), /'van'|\bvan: /, f);
});
