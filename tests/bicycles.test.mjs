import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three/webgpu';
import {
  BIKES, BIKE_KINDS, PART, TRAFFIC_FRAMES, bicycleGeometry, bikeTrafficGeometry, createBicycle, plainBikeGeometry, seatFor, stepSuspension
} from '../js/bicycles.js';
import { KIT, RIDER_GRIP, HELMET_PART, ridingModel, riderShape } from '../js/bike-riders.js';
import { PersonRig, buildPersonGeometry } from '../js/pedestrians.js';

const triangles = (g) => g.index.count / 3;
const bytes = (g) => { const seen = new Set(); let n = g.index.array.byteLength; for (const a of Object.values(g.attributes)) { const d = a.data || a; if (!seen.has(d)) { seen.add(d); n += d.array.byteLength; } } return n; };
/** The parts' vertices of a full bike: { part: Box3 } */
function boxes(kind) {
  const g = bicycleGeometry(kind), p = g.attributes.position, s = g.attributes.surf.array, out = {};
  for (let i = 0; i < p.count; i++) (out[s[i * 4 + 3]] ||= new THREE.Box3()).expandByPoint(new THREE.Vector3().fromBufferAttribute(p, i));
  return out;
}

test('the bikes keep to their budgets', () => {
  assert.ok(triangles(bicycleGeometry('ebike')) <= 9000, `e-bike ${triangles(bicycleGeometry('ebike'))}`);
  assert.ok(triangles(bicycleGeometry('mtb')) <= 9600 && triangles(bicycleGeometry('cargo')) <= 10000);
  assert.ok(triangles(bikeTrafficGeometry(true)) <= 2500 && triangles(bikeTrafficGeometry(false)) <= 250);
  assert.ok(bytes(bicycleGeometry('ebike')) < 260e3 && bytes(bikeTrafficGeometry(true)) < 170e3);
});

test('real measures: the wheels stand on the ground, wheelbase and bars as on the photographs', () => {
  for (const [kind, base, width] of [['ebike', [1.1, 1.2], [0.62, 0.72]], ['mtb', [1.18, 1.27], [0.74, 0.8]], ['road', [0.98, 1.05], [0.4, 0.47]]]) {
    const m = BIKES[kind], b = boxes(kind), wheelbase = m.front.z - m.rear.z;
    assert.ok(wheelbase > base[0] && wheelbase < base[1], `${kind} wheelbase ${wheelbase}`);
    for (const p of [PART.FRONT_WHEEL, PART.REAR_WHEEL]) assert.ok(Math.abs(b[p].min.y) < 0.008, `${kind}: wheel at ${b[p].min.y}`);
    const w = b[PART.BARS].max.x - b[PART.BARS].min.x;
    assert.ok(w > width[0] && w < width[1], `${kind} bars ${w}`);
  }
  assert.ok(Math.abs(BIKES.ebike.front.r * 2 - 0.72) < 0.01 && Math.abs(BIKES.ebike.front.half * 2 - 0.05) < 0.004, '28 inch, 50 mm tyres');
  assert.ok(boxes('cargo')[PART.FRAME].max.z > 0.6);
});

test('the three kinds of the traffic share one shape: every vertex has a place in each', () => {
  for (const near of [true, false]) {
    const g = bikeTrafficGeometry(near), n = g.attributes.position.count;
    for (const name of ['posMtb', 'posRoad', 'normal', 'nor1', 'nor2', 'tint0', 'tint1', 'tint2', 'surf']) assert.equal(g.attributes[name].count, n, name);
    // (WebGPU: 8 vertex buffers at most, with the matrix and the two per bike)
    assert.ok(new Set(Object.values(g.attributes).map((a) => a.data || a)).size + 3 <= 8);
    const v = new THREE.Vector3();
    for (const name of ['position', 'posMtb', 'posRoad']) for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(g.attributes[name], i);
      assert.ok(v.toArray().every(Number.isFinite) && Math.abs(v.z) < 1.05 && v.y > -0.01 && v.y < 1.15, `${name} ${i}`);
    }
  }
  assert.equal(BIKE_KINDS.length, TRAFFIC_FRAMES.length);
  assert.ok(plainBikeGeometry('ebike', 0xff0000).attributes.color.count > 1000);
});

test('a posed bike: the bars carry the grips, the fork and the shock take the wheels up', () => {
  const bike = createBicycle('mtb'), rows = bike.mesh.material.positionNode ? bike : null;
  assert.ok(rows);
  bike.pose({ steer: 0.3, fork: 0.1, shock: 0.08, crank: 1 });
  const [l, r] = bike.frame.grips;
  assert.ok(l.at.x > 0.2 && r.at.x < -0.2 && l.at.z < r.at.z, 'to the left: the left grip comes back');
  assert.ok(Math.abs(l.at.distanceTo(r.at) - 2 * BIKES.mtb.grip.at[0]) < 1e-6);
  bike.setKind('ebike');
  assert.equal(bike.mesh.geometry, bicycleGeometry('ebike'));
  assert.equal(bike.frame.bracket.y, BIKES.ebike.bracket[0]);
  bike.pose({ steer: 0, seat: seatFor(1.06) });
  assert.ok(bike.frame.seat.y > BIKES.ebike.seat[0] + 0.03, 'the saddle up for a tall rider');
  // a parked copy has a material of its own
  const holder = new THREE.Group(); holder.add(new THREE.Mesh(bike.mesh.geometry, bike.mesh.material)); holder.children[0].name = 'Bicycle';
  bike.park(holder, { kind: 'road', paint: 0x123456 });
  assert.notEqual(holder.children[0].material, bike.mesh.material);
  assert.equal(holder.children[0].geometry, bicycleGeometry('road'));
  assert.ok(holder.rotation.z < 0, 'leaning on its stand');
});

test('the suspension: rests in its sag, gives over a bump, comes back, never out of its travel', () => {
  const s = {}, travel = BIKES.mtb.travel;
  for (let i = 0; i < 120; i++) stepSuspension(s, 1 / 60, 0, 0, 0, travel);
  assert.ok(Math.abs(s.fork - travel[0] * 0.2) < 1e-3);
  let most = 0;
  for (let i = 0; i < 60; i++) { stepSuspension(s, 1 / 60, Math.min(0.12, i * 0.03), 6, 0, travel); most = Math.max(most, s.fork); assert.ok(s.fork >= 0 && s.fork <= travel[0] && s.shock >= 0 && s.shock <= travel[1]); }
  assert.ok(most > travel[0] * 0.24);
  for (let i = 0; i < 240; i++) stepSuspension(s, 1 / 60, 0.12, 0, 0, travel);
  assert.ok(Math.abs(s.fork - travel[0] * 0.2) < 2e-3);
  assert.equal(stepSuspension({}, 1 / 60, 0, 5, 0, BIKES.ebike.travel).shock, 0, 'no shock on the e-bike');
});

// Where a rig's closed fist holds: the grip's middle in the forearm bone, posed
function fist(rig, i) {
  const o = (i ? 6 : 4) * 8, a = rig.pose, side = i ? -1 : 1, A = 0.14;
  const p = new THREE.Vector3(side * 0.185, 1.43, -0.015).addScaledVector(new THREE.Vector3(side * Math.sin(A), -Math.cos(A), 0), 0.3 + RIDER_GRIP.d);
  p.z -= RIDER_GRIP.off;
  return p.applyQuaternion(new THREE.Quaternion(a[o], a[o + 1], a[o + 2], a[o + 3])).multiplyScalar(a[o + 7]).add(new THREE.Vector3(a[o + 4], a[o + 5], a[o + 6]));
}

test('every rider: fists on the grips, feet on the pedals all the way round, hips on the saddle', () => {
  const root = new THREE.Object3D();
  root.position.set(4, 1, -3); root.rotation.set(0.05, 1.2, -0.2, 'YXZ');
  BIKE_KINDS.forEach((kind, k) => {
    for (const scale of [0.96, 1.04]) {
      const rig = new PersonRig({ seed: 3, scale, grip: RIDER_GRIP, kit: KIT.RACE }), f = TRAFFIC_FRAMES[k];
      for (let c = 0; c < 6.3; c += 0.7) {
        rig.reachError = 0;
        rig.ride(root, c, f);
        for (const i of [0, 1]) {
          const to = f.grips[i].at.clone().applyMatrix4(root.matrixWorld);
          assert.ok(fist(rig, i).distanceTo(to) < 0.006, `${kind} ${scale} hand ${i}: ${fist(rig, i).distanceTo(to)}`);
        }
        assert.ok(rig.reachError < 0.02, `${kind} ${scale}: the foot ${rig.reachError} m off its pedal`);
      }
    }
  });
});

test('the riders\' body: the helmet on the head\'s bone, hands closed, the rest as it was', () => {
  for (const detail of [1, 0]) {
    const body = buildPersonGeometry(detail), g = riderShape(body, detail), S = g.attributes.skin, P = g.attributes.position;
    assert.equal(riderShape(body, detail), g, 'made once');
    let helmet = 0, moved = 0;
    for (let i = 0; i < P.count; i++) {
      if (S.getW(i) >= HELMET_PART.SHELL) { helmet++; assert.equal(S.getX(i), 2); assert.ok(P.getY(i) > 1.48 && P.getY(i) < 1.8); continue; }
      const d = Math.hypot(P.getX(i) - body.attributes.position.getX(i), P.getY(i) - body.attributes.position.getY(i), P.getZ(i) - body.attributes.position.getZ(i));
      if (d > 1e-6) { moved++; assert.ok([4, 6].includes(S.getX(i)) || [4, 6].includes(S.getY(i))); }
    }
    assert.ok(helmet > (detail ? 100 : 20) && moved > 10);
  }
});

test('the figures one can choose close their hands: nothing of a hand inside the grip, the fingers round it', () => {
  for (const [name, female] of [['f04', true], ['m02', false], ['police-m01', false]]) {
    const file = readFileSync(new URL(`../assets/models/rocketbox-${name}.glb`, import.meta.url));
    const size = file.readUInt32LE(12), json = JSON.parse(file.subarray(20, 20 + size).toString()), bin = file.subarray(28 + size), prim = json.meshes[0].primitives[0];
    const read = (key) => { const a = json.accessors[prim.attributes[key]], v = json.bufferViews[a.bufferView], n = { VEC3: 3, VEC4: 4 }[a.type]; const at = (v.byteOffset || 0) + (a.byteOffset || 0); return new THREE.BufferAttribute(new Float32Array(bin.buffer.slice(bin.byteOffset + at, bin.byteOffset + at + a.count * n * 4)), n); };
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', read('POSITION')); g.setAttribute('normal', read('NORMAL')); g.setAttribute('skin', read('_SKIN'));
    const r = ridingModel(g, female), { d, off } = r.userData.grip, sh = female ? [0.165, 1.415, -0.015] : [0.185, 1.43, -0.015], s = Math.sin(0.14), c = Math.cos(0.14);
    let under = 0;
    for (let i = 0; i < r.attributes.position.count; i++) {
      if (Math.round(r.attributes.skin.getX(i)) !== 4) continue;
      const x = r.attributes.position.getX(i) - sh[0], y = r.attributes.position.getY(i) - sh[1], z = r.attributes.position.getZ(i) - sh[2], along = x * s - y * c - 0.3 - d, up = z + off;
      if (along + d + 0.3 < 0.575) continue;
      assert.ok(Math.hypot(along, up) > 0.0145, `${name}: ${Math.hypot(along, up)} from the grip's middle`);
      if (up < -0.012 && Math.abs(along) < 0.03) under++;
    }
    assert.ok(under > 20, `${name}: ${under} under the grip`);
    assert.equal(r.attributes.skin, g.attributes.skin, 'the rest is shared');
  }
});
