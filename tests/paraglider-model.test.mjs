import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three/webgpu';
import { WING, chordAt, restRibs, profile, lineWeb, farGliderGeometry, COLOURS, ParagliderModel, seatPilot, hairTucked, RING } from '../js/paraglider-model.js';
import { ROUNDS, createGlider, stepGlider, flyingNow } from '../js/sky-gliders.js';
import { PG } from '../js/missions-data-paraglide.js';
import { PersonRig } from '../js/pedestrians.js';

// The paraglider's shape and how it moves (js/paraglider-model.js), the others over the valley (js/sky-gliders.js)

const slope = (x, z) => 100 - 0.3 * z; // falling away ahead (heading 0: +z)
const state = (o) => ({ heading: 0, pitch: 0.05, roll: 0, brakes: [0, 0], up: 1, dropped: false, groundAt: slope, dt: 1 / 60, ...o });
const apart = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const finite = (list) => list.every((v) => v.toArray().every(Number.isFinite));

test('the wing: ~11.5 m, ~26 m², aspect ratio about five, arched, its tips down and narrow', () => {
  let area = 0;
  for (let i = 0; i < 200; i++) area += chordAt(-1 + (2 * i + 1) / 200) * ((2 * WING.half) / 200);
  const aspect = (2 * WING.half) ** 2 / area;
  assert.ok(area > 25 && area < 27 && aspect > 4.8 && aspect < 5.5, `${area} m², ${aspect}`);
  const ribs = restRibs(46), tip = ribs[46], mid = ribs[23];
  assert.ok(tip.x * 2 > 8.5 && tip.x * 2 < 9.6, `projected ${tip.x * 2}`);
  assert.ok(mid.y - tip.y > 2.4 && mid.y - tip.y < 3.4 && tip.chord < 0.6 && mid.chord > 2.4);
  assert.ok(Math.abs(profile(1, true)) < 0.02 && Math.max(...[0.2, 0.3, 0.4].map((u) => profile(u, true) - profile(u, false))) > 0.11);
});

test('the budget: at most 9000 triangles near, 400 far, about a quarter on phones', () => {
  const count = (g) => g.index.count / 3, m = new ParagliderModel({ phone: false }), p = new ParagliderModel({ phone: true });
  assert.ok(count(m.near) + count(m.lines.geometry) <= 9000, `${count(m.near)} + ${count(m.lines.geometry)}`);
  assert.ok(count(m.far) <= 400 && count(farGliderGeometry()) <= 400);
  assert.ok(count(p.near) + count(p.lines.geometry) < 4500);
  assert.equal(m.group.children.length, 3, 'three draws');
  assert.ok(m.group.children.every((o) => !Array.isArray(o.material)));
  for (const set of COLOURS) assert.equal(set.length, 5);
});

test('the lines: every row branches down to its riser, the same on both sides, every node before the one that hangs on it', () => {
  for (const [cells, rows] of [[46, 12], [34, 9]]) {
    const { nodes, segments, ends } = lineWeb(cells, rows);
    nodes.forEach((n, i) => { if (n.of) { assert.ok(n.of.length >= 1 && n.of.every((c) => c < i)); assert.ok(n.root < i); } if (n.u !== undefined) assert.ok(n.rib >= 0 && n.rib <= cells); });
    const parent = new Map(segments.map(([a, b]) => [a, b]));
    nodes.forEach((n, i) => {
      if (n.u === undefined) return;
      let at = i, steps = 0;
      while (nodes[at].top === undefined && steps++ < 9) at = parent.get(at);
      assert.equal(nodes[at].top, Math.sign(n.rib - cells / 2), 'to the riser of its own side');
      assert.ok(steps >= 3, 'branching at least twice');
    });
    assert.equal(nodes.filter((n) => n.rib > cells / 2).length, nodes.filter((n) => n.rib < cells / 2).length);
    assert.ok(ends[1] && ends[-1] && nodes.length < 250);
  }
});

test('from the ground to overhead and down again: never under the slope, no jump, the wing ends behind the pilot', () => {
  for (const phone of [false, true]) {
    const m = new ParagliderModel({ phone }), C = new THREE.Vector3(0, slope(0, 0) + 1.3, 0), n = m.cells;
    const under = () => { for (const [k, P] of m.P.entries()) for (const q of [0, 0.35, -0.65]) { const F = m.F[k]; assert.ok(P.y + F.y * q * P.w + C.y >= slope(P.x + F.x * q * P.w, P.z + F.z * q * P.w) - 0.02, `rib ${k}`); } };
    m.shape(C, state({ up: 0 }));
    under();
    assert.ok(m.P[n / 2].z < -5 && m.F[n / 2].z < -0.8 && m.U[n / 2].y < -0.8, 'laid out behind, on its back, the leading edge away');
    let last = m.P.map((v) => v.clone());
    const step = (up, dropped) => {
      m.shape(C, state({ up, dropped }));
      assert.ok(finite(m.P) && finite(m.F) && finite(m.U));
      if (up < 1) under();
      m.P.forEach((v, i) => assert.ok(apart(v, last[i]) < 0.45, `rib ${i} at ${up}: ${apart(v, last[i])}`));
      last = m.P.map((v) => v.clone());
    };
    for (let i = 1; i <= 156; i++) step(i / 156, false);
    assert.ok(m.P[n / 2].y > 6 && Math.abs(m.P[n / 2].z) < 1 && m.U[n / 2].y > 0.95 && m.F[n / 2].z > 0.95 && m.U[n / 2].w === 1, 'overhead');
    for (let i = 137; i >= 0; i--) step((i / 138) ** 0.7, true);
    assert.ok(m.P[n / 2].z < -4 && m.U[n / 2].w < 0.5, 'fallen behind, empty');
  }
});

test('the brakes draw the trailing edge down on their own side; a bank leans the wing over', () => {
  const m = new ParagliderModel({ phone: false }), C = new THREE.Vector3(0, 500, 0);
  m.shape(C, state({ brakes: [1, 0] }));
  const s = (k) => m.F[Math.round(23 + k * 16)].w;
  assert.ok(s(1) > 0.8 && s(-1) < 0.15);
  m.shape(C, state({ roll: -0.6 }));
  assert.ok(m.P[23].x > 3, 'to the left in a left turn');
});

test('the pilot: sat under the carabiners, the feet ahead; down under the body for the landing; the hair under the helmet', () => {
  const rig = new PersonRig({ scale: 1 }), C = new THREE.Vector3(3, 51.33, 4), Q = new THREE.Quaternion(), m = new ParagliderModel({ phone: false });
  const joint = (b) => { const a = rig.pose, o = b * 8, q = new THREE.Quaternion(a[o], a[o + 1], a[o + 2], a[o + 3]); return rig.bind[b].clone().multiplyScalar(rig.s).applyQuaternion(q).add(new THREE.Vector3(a[o + 4], a[o + 5], a[o + 6])); };
  seatPilot(rig, C, Q, 0, {});
  const rings = m.ringsOf(rig, C, [new THREE.Vector3(), new THREE.Vector3()]);
  assert.ok(Math.abs(rings[0].x - RING[0]) < 1e-3 && Math.abs(rings[0].y) < 1e-3 && Math.abs(rings[0].z) < 1e-3, 'the rings where the wing hangs');
  assert.ok(joint(9).z - joint(0).z > 0.35, 'the feet ahead');
  seatPilot(rig, C, Q, 0, { down: 1 });
  assert.ok(joint(0).y - joint(9).y > 0.75 && Math.abs(joint(9).z - joint(0).z) < 0.2, 'the legs down');
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1.75, -0.3, 0, 1.0, 0], 3)); g.setAttribute('skin', new THREE.Float32BufferAttribute([2, 2, 1, 0, 0, 0, 1, 0], 4));
  const tucked = hairTucked(g, { y: 0.27, z: 0, s: 1 });
  assert.ok(tucked.attributes.position.getZ(0) > -0.16 && tucked.attributes.position.getY(1) === 1 && tucked.attributes.skin === g.attributes.skin);
  assert.ok(Math.abs(g.attributes.position.getZ(0) + 0.3) < 1e-6, 'the shared figure as it was');
});

test('the others over the valley: by day in fair weather only, on their rounds, between the ground and the clouds', async () => {
  const { groundHeight } = await import('../js/terrain.js');
  assert.equal(flyingNow(13 * 60, false, null), ROUNDS.length);
  assert.ok(flyingNow(13 * 60, true, null) < ROUNDS.length);
  assert.equal(flyingNow(23 * 60, false, null), 0);
  const wx = { overcast: 0.1, fog: 0, rain: 0, wind: 0.2, storm: 0 };
  assert.ok(flyingNow(13 * 60, false, wx) > 0);
  assert.equal(flyingNow(13 * 60, false, { ...wx, rain: 1 }), 0); assert.equal(flyingNow(13 * 60, false, { ...wx, storm: 0.6 }), 0); assert.equal(flyingNow(13 * 60, false, { ...wx, wind: 0.9 }), 0);
  ROUNDS.forEach((round, i) => {
    const g = createGlider(i);
    let hops = 0, was = g.next, low = Infinity, high = -Infinity;
    for (let t = 0; t < 1500; t += 1 / 20) {
      stepGlider(g, 1 / 20);
      if (g.next !== was) { hops++; was = g.next; }
      low = Math.min(low, g.y - groundHeight(g.x, g.z)); high = Math.max(high, g.y);
    }
    assert.ok(hops >= 2, `${i}: ${hops}`); assert.ok(low > 40, `${i}: ${low} m over the ground`); assert.ok(high < PG.cloudBase - 100);
  });
});
