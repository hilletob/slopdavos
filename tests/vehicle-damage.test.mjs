// What impacts do to the open world's vehicles (js/vehicle-damage.js)
import assert from 'node:assert/strict';
import test from 'node:test';
import { newDamage, addImpact, severity, ownDeltaV, effectsOf, createImpactMerger, packDamage, unpackDamage, isWreck, isDamaged, LAMP, MAX_DENTS, MAX_DEPTH, blow, heliSeverity, heliEffects, heliDent } from '../js/vehicle-damage.js';

const BODY = { halfW: 0.92, halfL: 2.3, lamps: { front: [0.7, 0.7], rear: [0.7, 0.8] } };
const head = (kmh, mass = 1600) => ({ x: 0, z: 2.3, nx: 0, nz: -1, amount: severity(kmh / 3.6, mass), wall: true });

test('against a wall: 20 km/h scratches, 50 nearly half, 80 a wreck', () => {
  const at = (kmh) => addImpact(newDamage(), head(kmh), BODY).total;
  assert.ok(at(8) === 0);
  assert.ok(at(20) > 0.03 && at(20) < 0.12, `${at(20)}`);
  assert.ok(at(50) > 0.35 && at(50) < 0.5, `${at(50)}`);
  assert.equal(at(80), 1);
});
test('a lamp post costs little, a lighter car gives way, a lorry takes it better', () => {
  assert.ok(severity(ownDeltaV(50 / 3.6, 1600, 90), 1600) === 0);
  assert.ok(ownDeltaV(20, 1600, 1600) === 10);
  assert.ok(severity(14, 7500) < severity(14, 1600) * 0.65);
});
test('the contacts of one impact count once', () => {
  const m = createImpactMerger(), one = severity(14);
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += m.add(14 - (i ? 3 : 0), 1600, i / 120);
  assert.ok(Math.abs(sum - one) < 1e-9);
  assert.ok(Math.abs(m.add(14, 1600, 1) - one) < 1e-9, 'the next one again');
  const n = createImpactMerger();
  assert.ok(Math.abs(n.add(8, 1600, 0) + n.add(14, 1600, 0.05) - one) < 1e-9, 'the harder contact after the softer');
});
test('the effects: the front takes power, a side draws to it, a wreck has no engine', () => {
  assert.equal(effectsOf(null), null);
  assert.equal(effectsOf(newDamage()), null);
  const f = effectsOf(addImpact(newDamage(), head(55), BODY));
  assert.ok(f.power < 0.85 && f.power > 0.5 && f.brake < 1 && Math.abs(f.pull) < 1e-9 && !f.dead);
  const left = effectsOf(addImpact(newDamage(), { x: 0.92, z: 0.3, nx: -1, nz: 0, amount: 0.4 }, BODY));
  assert.ok(left.pull > 0.05 && left.power > 0.95);
  assert.ok(effectsOf(addImpact(newDamage(), { x: -0.92, z: 0.3, nx: 1, nz: 0, amount: 0.4 }, BODY)).pull < -0.05);
  const w = addImpact(newDamage(), head(90), BODY);
  assert.ok(isWreck(w) && effectsOf(w).dead && effectsOf(w).power === 0);
});
test('a bus a car runs into has a dent, and drives on as before', () => {
  const hit = blow(14, ownDeltaV(14, 12000, 1600), 12000), look = severity(hit.dv), d = newDamage();
  addImpact(d, { x: 1.2, z: 0, nx: -1, nz: 0, amount: look * hit.share, look }, { halfW: 1.27, halfL: 6, tall: true });
  assert.ok(d.dents.length === 1 && d.dents[0].depth > 0.08 && isDamaged(d));
  assert.ok(d.total < 0.02);
  assert.deepEqual(blow(14, 9, 1600), { dv: 9, share: 1 });
  const wall = blow(14, 14, 12000);
  assert.ok(Math.abs(severity(wall.dv) * wall.share - severity(14, 12000)) < 1e-9, 'against a wall as before');
});

test('dents and lamps: where it was hit, never too many', () => {
  const d = addImpact(newDamage(), { x: 0.8, z: 2.3, nx: 0, nz: -1, amount: 0.15 }, BODY);
  assert.equal(d.lamps, LAMP.frontLeft);
  assert.equal(d.dents.length, 1);
  addImpact(d, { x: 0.8, z: 2.3, nx: 0, nz: -1, amount: 0.15 }, BODY);
  assert.equal(d.dents.length, 1);
  assert.ok(d.dents[0].depth <= MAX_DEPTH);
  assert.equal(addImpact(newDamage(), head(60), BODY).lamps, LAMP.frontLeft | LAMP.frontRight);
  for (let i = 0; i < 30; i++) addImpact(d, { x: i % 2 ? 0.92 : -0.92, z: (i % 9) * 0.5 - 2, nx: i % 2 ? -1 : 1, nz: 0, amount: 0.01 }, BODY);
  assert.ok(d.dents.length <= MAX_DENTS);
});
test('saved and loaded: the same; rubbish and whole ones are whole', () => {
  const d = addImpact(newDamage(), head(50), BODY), back = unpackDamage(JSON.parse(JSON.stringify(packDamage(d))));
  assert.ok(Math.abs(back.total - d.total) < 1e-3 && back.lamps === d.lamps && back.dents.length === 1 && Math.abs(back.dents[0].z - 2.3) < 1e-3);
  assert.equal(packDamage(newDamage()), undefined);
  for (const bad of [null, undefined, {}, { t: 'x' }, { t: 0 }, 5]) assert.equal(unpackDamage(bad), null);
  assert.deepEqual(unpackDamage({ t: 0.5, d: [[1, 2], 'x', null] }).dents, []);
  assert.ok(!isDamaged(null));
});

// ---- Its looks (js/vehicle-damage-view.js)
await import('./helpers/dom-stub.mjs');
const THREE = await import('three/webgpu');
const { dentGeometry, scarGeometry, showDamage, undent } = await import('../js/vehicle-damage-view.js');
const { BODY_SPECS, buildCarGeometry } = await import('../js/actor-models.js');

const SEDAN = BODY_SPECS.sedan, OUTLINE = { halfW: 0.9, halfL: SEDAN.zFront, lamps: { front: SEDAN.headlight, rear: SEDAN.taillight } };
const car = () => {
  const g = buildCarGeometry(SEDAN, false);
  g.setAttribute('paintColor', new THREE.InstancedBufferAttribute(new Float32Array(3), 3));
  return g;
};
test('the dents: into the body, by two hands at most, without cracks or bad numbers; the rest untouched', () => {
  const whole = car(), d = addImpact(newDamage(), { ...head(60), z: SEDAN.zFront }, OUTLINE), g = dentGeometry(whole, d.dents), p = g.attributes.position;
  assert.ok(p.array.every(Number.isFinite) && g.attributes.normal.array.every(Number.isFinite));
  assert.ok(Math.max(...g.index.array) < p.count);
  assert.equal(g.attributes.paintColor, whole.attributes.paintColor);
  let deepest = 0;
  for (let i = 0; i < whole.attributes.position.count; i++) {
    const m = whole.attributes.position.getZ(i) - p.getZ(i);
    deepest = Math.max(deepest, Math.abs(m));
    if (whole.attributes.position.getZ(i) < 0) assert.equal(m, 0);
  }
  assert.ok(deepest > 0.05 && deepest < 0.42, `${deepest}`);
  // (no crack: an edge without a neighbour was one before)
  const open = (q) => {
    const at = q.attributes.position, edges = new Map(), key = (i) => [at.getX(i), at.getY(i), at.getZ(i)].map((v) => Math.round(v * 2000)).join();
    for (let i = 0; i < q.index.count; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const e = [key(q.index.array[i + a]), key(q.index.array[i + b])]; if (e[0] === e[1]) continue; const k = e.sort().join('|'); edges.set(k, (edges.get(k) || 0) + 1); }
    let length = 0;
    for (const [k, c] of edges) if (c === 1) { const [a, b] = k.split('|').map((s) => s.split(',').map((v) => v / 2000)); length += Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }
    return length;
  };
  assert.ok(open(g) < open(whole) * 1.25 + 0.5, `${open(g)} m open, ${open(whole)} m before`);
});
test('the marks: scratches and broken lamps lie on the body; a repair gives the whole one back', () => {
  const g = car(), mesh = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial(), 1);
  const d = addImpact(newDamage(), { ...head(45), z: SEDAN.zFront }, OUTLINE);
  const marks = scarGeometry(dentGeometry(g, d.dents), d, OUTLINE);
  assert.equal(addImpact(newDamage(), head(20), BODY).lamps, 0, 'at 20 km/h the lamps hold');
  assert.ok(marks.attributes.position.count > 100 && marks.attributes.position.array.every(Number.isFinite));
  showDamage(mesh, d, OUTLINE);
  assert.notEqual(mesh.geometry, g);
  assert.ok(mesh.userData.scars.parent === mesh);
  addImpact(d, { x: 0.9, z: 0.2, nx: -1, nz: 0, amount: 0.2 }, OUTLINE);
  showDamage(mesh, d, OUTLINE);
  undent(mesh);
  assert.equal(mesh.geometry, g);
  assert.ok(g.attributes.paintColor && !mesh.children.length);
});

test('the helicopter: a gentle landing costs nothing, the ground at full descent a third, a cable is worse than a wall', () => {
  assert.equal(heliSeverity('ground', 6), 0);
  assert.ok(heliSeverity('ground', 16) > 0.3 && heliSeverity('ground', 16) < 0.4);
  assert.ok(heliSeverity('ground', 30) >= 1, 'into the mountain');
  assert.equal(heliSeverity('building', 2), 0);
  assert.ok(heliSeverity('building', 25) >= 1);
  assert.ok(heliSeverity('post', 3) >= 0.18);
});
test('the helicopter flies worse the more it has taken, and comes down without its engines', () => {
  assert.equal(heliEffects(0), null);
  const [a, b, c] = [0.2, 0.6, 1].map(heliEffects);
  assert.ok(a.power > b.power && b.power > c.power);
  assert.equal(a.drift, 0);
  assert.ok(b.drift > 0 && !b.dead && c.dead);
});

test('the helicopter is dented where it is hit: the nose, a side, the skid from below', () => {
  const nose = heliDent('building', 0, -1, 0.5), left = heliDent('post', -1, 0, 0.5), below = heliDent('ground', 0, 0, 0.3);
  assert.ok(nose.z > 2 && nose.az === -1 && left.x > 0.5 && left.y > nose.y);
  assert.ok(below.ay === 1 && below.y < 0.2);
  assert.ok(heliDent('building', 0, -1, 1).depth > heliDent('building', 0, -1, 0.1).depth);
});
