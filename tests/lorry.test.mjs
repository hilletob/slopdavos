import assert from 'node:assert/strict';
import test from 'node:test';
import './helpers/dom-stub.mjs';
import * as THREE from 'three/webgpu';
import { BIO_LORRY, CAB, FINISH, LORRY, LORRY_PAINTS, LORRY_WHEEL, PLOUGH_LORRY, finishOf, lorryLamps } from '../js/lorry-shape.js';
import { createBioLorry, createLorryMesh, createLorryWheels, createPloughLorry } from '../js/lorry.js';
import { AMBULANCE_BODY, createAmbulanceBody } from '../js/ambulance-body.js';
import { INTERIOR, openBody } from '../js/ambulance-interior.js';
import { BIO_BARREL, BIO_BED, BIO_BED_SLOTS } from '../js/missions-data-rural.js';
import { PLOUGH } from '../js/missions-data-plough.js';

// The working vehicles built in code: the lorries (js/lorry.js) and the ambulance's body (js/ambulance-body.js)

const triangles = (g) => g.index.count / 3;
const all = (group) => { const out = []; group.updateMatrixWorld(true); group.traverse((o) => { if (o.isMesh) out.push(o); }); return out; };
const count = (group) => all(group).reduce((n, m) => n + triangles(m.geometry), 0);
/** Has the geometry a corner within the box [x0, x1, y0, y1, z0, z1]? */
const inside = (g, [x0, x1, y0, y1, z0, z1]) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getX(i) > x0 && p.getX(i) < x1 && p.getY(i) > y0 && p.getY(i) < y1 && p.getZ(i) > z0 && p.getZ(i) < z1) return true; return false; };

test('the box lorry: light near and far, in its size, as wide to either side', () => {
  const near = createLorryMesh('near', 3), far = createLorryMesh('far', 3), wheels = [createLorryWheels(false, 1), createLorryWheels(true, 1)];
  const sum = triangles(near.geometry) + 2 * triangles(wheels[0].geometry) + 2 * triangles(wheels[1].geometry);
  assert.ok(sum <= 6000, `${sum} triangles with its wheels`);
  assert.ok(triangles(far.geometry) <= 300, `${triangles(far.geometry)} far`);
  for (const m of [near, far]) {
    const b = m.geometry.boundingBox;
    assert.ok(Math.abs(b.max.z - LORRY.zFront) < 0.08 && Math.abs(b.min.z - LORRY.zRear) < 0.08 && Math.abs(b.max.y - LORRY.top) < 0.05, 'its length and height');
    assert.ok(Math.abs(b.max.x + b.min.x) < 0.02 && b.max.x < LORRY.halfWidth + 0.3, 'the mirrors stand out, no more');
    for (const v of m.geometry.attributes.position.array) assert.ok(Number.isFinite(v));
  }
  // one material for all lorries, the vertices shared, no more than eight vertex buffers with the matrices
  assert.equal(new Set([near, far, ...wheels].map((m) => m.material)).size, 1);
  assert.equal(createLorryMesh('near', 1).geometry.attributes.position, near.geometry.attributes.position);
  assert.notEqual(createLorryMesh('near', 1).geometry.attributes.paintColor, near.geometry.attributes.paintColor);
  assert.ok(Object.keys(near.geometry.attributes).length + 1 <= 8);
});

test('its finishes go by the paint, well clear of the next one; the lamps\' code', () => {
  const kinds = LORRY_PAINTS.map((hex) => finishOf(new THREE.Color(hex).toArray()));
  assert.deepEqual([...new Set(kinds)].sort(), [FINISH.WHITE, FINISH.PAINT, FINISH.CURTAIN]);
  for (const hex of LORRY_PAINTS) {
    const c = new THREE.Color(hex), v = (((c.r * 5 + c.g * 11 + c.b * 3 + 0.21) % 1) * 3) % 1;
    assert.ok(v > 0.2 && v < 0.8, `${hex.toString(16)}: ${v.toFixed(2)}`);
    if (finishOf(c.toArray()) === FINISH.CURTAIN) assert.ok(Math.min(c.r, c.g, c.b) > 0.8, 'the curtain behind a white cab');
  }
  assert.equal(lorryLamps(false), 0);
  assert.equal(lorryLamps(true, { high: true, reverse: true, beacon: true, work: true }), 31);
});

test('the wheels stand free in their arches, on the ground', () => {
  const P = createPloughLorry({ bladeZ: PLOUGH.bladeAhead, bladeHalf: PLOUGH.bladeHalf }), B = createBioLorry(BIO_BED);
  for (const [L, meshes] of [[LORRY, [createLorryMesh('near', 1)]], [PLOUGH_LORRY, P.meshes], [BIO_LORRY, B.meshes]]) {
    const R = L.wheelRadius;
    assert.ok(R + R < CAB.sill + L.lift, 'the front wheel under the cab');
    assert.ok(Math.abs(L.cabZ - CAB.axle - L.axles[0]) < 0.02, 'in the arch');
    // (between the tyre and the mudguard, over the wheels' upper half)
    for (const m of meshes) {
      const p = m.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = Math.abs(p.getX(i)), y = p.getY(i), z = p.getZ(i);
        if (x > 1 && y > R) assert.ok(Math.hypot(z - L.axles[0], y - R) > R + 0.02, `in the front wheel: ${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)}`);
        if (x > 1 && y > R) assert.ok(Math.hypot(z - L.axles[1], y - R) > R + 0.02, `in the twins: ${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)}`);
      }
    }
  }
  for (const w of [...P.wheels, ...B.wheels]) assert.ok(Math.abs(w.mesh.position.y - w.r) < 1e-9 && Math.abs(w.mesh.scale.x * LORRY_WHEEL - w.r) < 1e-9);
});

test('the plough: under 15000 triangles in eight draws; the blade at the mission\'s place and width, clear of the lorry turned to either side', () => {
  const P = createPloughLorry({ bladeZ: PLOUGH.bladeAhead, bladeHalf: PLOUGH.bladeHalf });
  assert.ok(count(P.group) <= 15000, `${count(P.group)}`);
  assert.equal(all(P.group).length, 8);
  assert.equal(P.blade.position.z, PLOUGH.bladeAhead);
  const blade = all(P.blade)[0].geometry, b = blade.boundingBox, p = blade.attributes.position;
  assert.ok(Math.abs(b.max.x - PLOUGH.bladeHalf) < 0.08 && b.min.y > -0.01 && b.min.y < 0.02 && b.max.y > 1.5);
  // (the board behind, swung by the blade's angle: ahead of the bumper, beside the front wheel)
  for (const s of [-1, 1]) for (let i = 0; i < p.count; i++) {
    const a = s * PLOUGH.bladeAngle, x = p.getX(i) * Math.cos(a) + p.getZ(i) * Math.sin(a), z = PLOUGH.bladeAhead - p.getX(i) * Math.sin(a) + p.getZ(i) * Math.cos(a);
    if (Math.abs(x) < CAB.halfW) assert.ok(z > PLOUGH_LORRY.cabZ + 0.05, `in the bumper: ${x.toFixed(2)}, ${z.toFixed(2)}`);
    if (Math.abs(x) < 1.25) assert.ok(z > PLOUGH_LORRY.axles[0] + PLOUGH_LORRY.wheelRadius + 0.1, 'clear of the wheel');
  }
  // the lamps: one state for all its parts
  P.light(1, 0, 1, 9);
  assert.ok(all(P.group).every((m) => m.geometry.attributes.carState.array.join() === '1,0,1,9'));
  assert.notEqual(createPloughLorry({ bladeZ: 1, bladeHalf: 1.95 }).meshes[0].geometry.attributes.carState, P.meshes[0].geometry.attributes.carState, 'another plough has its own');
});

test('the green-waste lorry: its floor at the barrels\' feet, room for them between the boards', () => {
  const B = createBioLorry(BIO_BED);
  assert.ok(count(B.group) <= 15000);
  assert.ok(all(B.group).length <= 6);
  for (const [x, y, z] of BIO_BED_SLOTS) {
    if (y !== BIO_BED.y) continue;
    const r = BIO_BARREL.r;
    assert.ok(!inside(B.meshes[1].geometry, [x - r, x + r, y + 0.02, y + BIO_BARREL.h, z - r, z + r]), `free at ${x}, ${z}`);
  }
  const p = B.meshes[1].geometry.attributes.position;
  let floor = -1;
  for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i)) > 1.05 && Math.abs(p.getX(i)) < 1.11 && p.getY(i) < BIO_BED.y + 0.01) floor = Math.max(floor, p.getY(i));
  assert.ok(Math.abs(floor - BIO_BED.y) < 0.01, `the floor at ${floor}`);
});

test('the ambulance: its body round the compartment, open at the doors and the side windows', () => {
  const A = AMBULANCE_BODY, a = createAmbulanceBody({ open: openBody }), I = INTERIOR;
  const sum = count(a.group) + 2 * triangles(a.leaf(1).geometry);
  assert.ok(sum <= 8000, `${sum}`);
  assert.equal(new Set([...all(a.group), a.leaf(1)].map((m) => m.material)).size, 1);
  assert.ok(A.halfW > I.half && A.boxTop > I.ceiling && A.zRear < I.rear && A.boxZ > I.front);
  assert.ok(A.door.hinge > I.door.half && A.door.w * 2 > I.door.half * 2 - 0.04 && A.door.y0 < I.door.y0 && A.door.y1 > I.door.y1, 'the leaves cover the doorway');
  // (nothing of the sheet metal across the openings)
  const g = a.body.geometry, p = g.attributes.position, idx = g.index.array, W = I.window, D = I.door;
  const covers = (u, v, a1, b1, here) => {
    for (let t = 0; t < idx.length; t += 3) {
      const q = [0, 1, 2].map((k) => idx[t + k]);
      if (!q.every((i) => here(p.getX(i), p.getY(i), p.getZ(i)))) continue;
      const c = q.map((i) => [p.getComponent(i, a1), p.getComponent(i, b1)]), s = c.map(([x, y], k) => { const [X, Y] = c[(k + 1) % 3]; return Math.sign((X - x) * (v - y) - (Y - y) * (u - x)); });
      if (Math.abs(s[0] + s[1] + s[2]) === 3) return true;
    }
    return false;
  };
  for (const side of [-1, 1]) {
    assert.ok(!covers((W.z0 + W.z1) / 2, (W.y0 + W.y1) / 2, 2, 1, (x) => x * side > 1.05), 'the window');
    assert.ok(covers(-1.5, 1.5, 2, 1, (x) => x * side > 1.05), 'the wall beside it');
  }
  assert.ok(!covers(0.1, 1.5, 0, 1, (x, y, z) => z < A.zRear + 0.001 && z > A.zRear - 0.004), 'the doorway');
  assert.ok(covers(0.9, 1.5, 0, 1, (x, y, z) => z < A.zRear + 0.001 && z > A.zRear - 0.004), 'the post beside it');
  assert.ok(D.half < A.halfW);
  assert.equal(createAmbulanceBody({ open: openBody }).body.geometry, g, 'built once');
});
