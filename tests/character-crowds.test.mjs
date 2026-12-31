// tests/character-crowds.test.mjs
// js/character/street.js and crowd.js: the crowds of the game's people. Everybody dressed, on the rig's bones, of the rig's
// sex; children only where a child belongs; bodies shared between crowds; the poses of a mesh together in the buffer.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import * as THREE from 'three/webgpu';
import { readPeople } from '../js/character/library.js';
import { CharacterCrowd, HOLD, shapeOf } from '../js/character/crowd.js';
import { ROLES, likeness, peopleCrowd } from '../js/character/street.js';
import { person } from '../js/character/spec.js';
import { bindPose } from '../js/character/skeleton.js';
import { PersonRig, poseBuffer } from '../js/pedestrians.js';

const raw = zlib.gunzipSync(fs.readFileSync(new URL('../assets/models/character/people.bin.gz', import.meta.url)));
const lib = readPeople(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
const STRIDE = 31;

test('every role: whole people with top, legs and shoes, both sexes where both may come, closed hands that exist', () => {
  for (const [name, role] of Object.entries(ROLES)) for (const season of role.seasons ? ['winter', 'summer'] : ['winter']) {
    const list = role.people(season);
    assert.ok(list.length, name);
    for (const s of list) {
      const w = person(s).outfit;
      assert.ok(w.top && w.shoes && (w.bottom || ['raceSuit', 'wetsuit', 'dungarees'].includes(w.top)), `${name}: dressed`);
      const hold = s.hold || role.hold; assert.ok(!hold || hold === 'open' || HOLD[hold], `${name}: ${hold}`);
      assert.ok(!/girl|boy/.test(s.body) || ['street', 'apres', 'sledge', 'yard'].includes(name), `${name}: no children`);
    }
    if (!['sledge', 'tennis', 'racers'].includes(name)) for (const b of ['woman', 'man']) assert.ok(list.some((s) => s.body === b), `${name}: a ${b}`);
    const t = role.tint?.({ seed: 0.37, kit: 0 });
    if (t) { assert.equal(t.length, 4); for (const c of t) assert.ok(Number.isInteger(c) && c >= -1 && c <= 0xffffff, `${name}: ${t}`); }
  }
});

test('a baked body: on the 15 bones, weights whole, as tall as a rig, its fists smaller than open hands', () => {
  const spec = person(ROLES.nordic.people()[0]), open = shapeOf(lib, spec, 2), fists = shapeOf(lib, spec, 2, 'poles');
  for (const s of [open, fists]) {
    const { position, boneAt, weight } = s.geometry.attributes;
    let top = 0;
    for (let v = 0; v < position.count; v++) {
      let sum = 0;
      for (let i = 0; i < 4; i++) { sum += weight.array[v * 4 + i]; assert.ok(boneAt.array[v * 4 + i] < 15); }
      assert.ok(sum >= 253 && sum <= 257, `weights ${sum}`);
      assert.ok(Number.isFinite(position.array[v * 3]) && Number.isFinite(position.array[v * 3 + 1]) && Number.isFinite(position.array[v * 3 + 2]));
      top = Math.max(top, position.array[v * 3 + 1]);
    }
    assert.ok(top > 1.6 && top < 2, `${top} m`);
  }
  const low = (s) => { const p = s.geometry.attributes.position.array; let y = 9; for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i]) > 0.2) y = Math.min(y, p[i + 1]); return y; };
  assert.ok(low(fists) > low(open) + 0.03, 'the fingers are folded');
});

test('the same body in the same clothes is there once, whatever their colours; other hands or clothes are another', () => {
  const spec = person(ROLES.winter.people()[0]), red = { ...spec, outfit: { ...spec.outfit, topColours: [0xff0000, 0, 0] } };
  assert.equal(shapeOf(lib, spec, 2), shapeOf(lib, red, 2));
  assert.equal(shapeOf(lib, spec, 2), shapeOf(lib, spec, 2, 'open'));
  assert.notEqual(shapeOf(lib, spec, 2), shapeOf(lib, spec, 2, 'bars'));
  assert.notEqual(shapeOf(lib, spec, 2), shapeOf(lib, spec, 3));
  const street = ROLES.street.people('winter'); for (const s of ROLES.winter.people()) assert.ok(street.some((o) => shapeOf(lib, person(o), 2) === shapeOf(lib, person(s), 2)), 'the onlookers are passers-by');
});

test('the crowd: everybody drawn once, a mesh\'s people together from its first, their own colours in the last vec4', () => {
  const crowd = new CharacterCrowd(lib, ROLES.winter.people().slice(0, 2), { count: 5, far: 20, poseBuffer }), rigs = Array.from({ length: 6 }, (_, i) => ({ pose: new Float32Array(STRIDE * 4).fill(i + 1), tint: i === 3 ? [0x102030, -1, -1, 7] : null }));
  crowd.begin();
  rigs.forEach((r, i) => crowd.add(r, i % 2, i > 3 ? 50 : 0)); // (the sixth is one too many)
  crowd.end();
  const a = crowd.pose.value.array, L = STRIDE * 4, seen = [];
  for (const p of crowd.people) for (const l of p.lods) if (l.mesh.visible) for (let i = 0; i < l.mesh.count; i++) seen.push([l.first.value / STRIDE + i, a[(l.first.value / STRIDE + i) * L]]);
  assert.deepEqual(seen.map((s) => s[0]).sort(), [0, 1, 2, 3, 4]);
  assert.deepEqual(seen.map((s) => s[1]).sort(), [1, 2, 3, 4, 5]);
  const at = seen.find((s) => s[1] === 4)[0]; assert.deepEqual([...a.subarray((at + 1) * L - 4, (at + 1) * L)], [0x102030, -1, -1, 7]);
  const bare = seen.find((s) => s[1] === 1)[0]; assert.deepEqual([...a.subarray((bare + 1) * L - 4, (bare + 1) * L)], [-1, -1, -1, -1]);
  crowd.begin(); crowd.end(); assert.ok(crowd.meshes.every((m) => m.count === 0 && !m.visible));
});

test('who: of the rig\'s sex, kit and hands, for good; a child only for a rig that is one', () => {
  const make = (role) => { const c = peopleCrowd(4, { role }); c.lib = lib; c.begin(); return c; };
  const riders = make('riders');
  for (let i = 0; i < 40; i++) {
    const rig = new PersonRig({ seed: i * 0.618, female: i % 2 === 1, kit: i % 3, grip: { d: 0.3, off: 0 } }), who = riders.who(rig), k = riders.kinds[who];
    assert.equal(k.female, i % 2); assert.equal(k.kit, i % 3); assert.equal(rig.who, who); assert.ok(rig.grip.d > 0.3, 'the grip of these hands'); assert.equal(rig.tint.length, 4);
  }
  const hikers = make('hikers');
  for (const holds of ['open', 'poles']) { const rig = new PersonRig({ seed: 0.4, female: true }); rig.holds = holds; assert.equal(hikers.kinds[hikers.who(rig)].hold, holds); }
  const party = make('apres');
  for (let i = 0; i < 30; i++) { const rig = new PersonRig({ seed: i * 0.37, female: i % 2 === 0 }); rig.child = i % 5 === 0; assert.equal(party.kinds[party.who(rig)].child, rig.child); if (rig.child) assert.ok(rig.s < 0.85, `a child's size: ${rig.s}`); }
  const marchers = make('winter'), small = new PersonRig({ seed: 0.2 }); small.child = true; assert.equal(marchers.kinds[marchers.who(small)].child, false);
});

test('a cast: everybody themselves, at their own size; and its bodies go with it', () => {
  const rigs = [new PersonRig({ seed: 1 }), new PersonRig({ seed: 2, female: true })], c = peopleCrowd(2, { cast: [{ rig: rigs[0], spec: likeness('m02', 1), tall: 1.05 }, { rig: rigs[1], spec: likeness('f01', 2) }], close: true });
  c.lib = lib; c.begin(); for (const r of rigs) { r.pose.set(bindPose(1).subarray(0, 120)); c.add(r); } c.end();
  assert.deepEqual(rigs.map((r) => r.who), [0, 1]); assert.equal(c.drawn, 2);
  assert.ok(Math.abs(rigs[0].s / c.crowd.people[0].scale - 1.05) < 1e-6);
  assert.equal(c.crowd.meshes.length, 2, 'one level in a room');
  const box = new THREE.Group(); box.add(...c.meshes); c.dispose(); assert.equal(c.box.parent, null);
});

test('a race: the shirt of the rig\'s kit, hands on the bars; in the school\'s yard only a small one is a child', () => {
  const JERSEYS = [0x111111, 0x222222, 0x333333], race = peopleCrowd(3, { role: 'racers', tint: (r) => [JERSEYS[r.kit - 3], -1, -1, -1] }), riders = [0, 1, 2].map((i) => new PersonRig({ seed: i + 0.3, kit: 3 + i }));
  race.lib = lib; race.begin(); for (const r of riders) race.add(r, 5); race.end();
  assert.deepEqual(riders.map((r) => r.tint[0]), JERSEYS); assert.ok(riders.every((r) => race.crowd.people[r.who].hold === 'bars'));
  const yard = peopleCrowd(3, { role: 'yard' }), [pupil, small, cyclist] = [1, 0.55, 1].map((scale, i) => new PersonRig({ seed: i + 0.6, scale }));
  small.child = true; cyclist.holds = 'bars'; yard.lib = lib; yard.begin(); for (const r of [pupil, small, cyclist]) yard.add(r, 5); yard.end();
  const body = (r) => yard.crowd.people[r.who].spec.body;
  assert.match(body(small), /girl|boy/); assert.doesNotMatch(body(pupil) + body(cyclist), /girl|boy/); assert.equal(yard.crowd.people[cyclist.who].hold, 'bars');
  race.dispose(); yard.dispose();
});

test('a few people in a room are different ones', () => {
  const pub = peopleCrowd(6, { role: 'guests' }), rigs = Array.from({ length: 6 }, (_, i) => new PersonRig({ seed: 0.3 + i * 1e-4, female: i % 2 === 1 }));
  pub.lib = lib; pub.begin(); for (const r of rigs) pub.add(r, 2); pub.end();
  assert.equal(new Set(rigs.map((r) => r.who)).size, 6); pub.dispose();
});

test('a crowd is only drawn where its people are: the sphere holds every one of them, unknown places are always drawn', async () => {
  const { around } = await import('../js/character/crowd.js'), S = 31 * 4, stage = new Float32Array(S * 3), sphere = new THREE.Sphere();
  [[100, 5, -40], [130, 9, -80], [90, 2, -20]].forEach((p, i) => stage.set(p, i * S + 4));
  around(stage, [0, 1, 2], sphere);
  for (const p of [[100, 5, -40], [130, 9, -80], [90, 2, -20]]) assert.ok(sphere.center.distanceTo(new THREE.Vector3(...p)) + 2 < sphere.radius);
  assert.ok(around(stage, [0], sphere).radius < 4);
  stage[4] = NaN;
  assert.equal(around(stage, [0], sphere).radius, Infinity);
});

test('who is far off casts the shadow of a shared body in their own pose, who is near their own', () => {
  const crowd = peopleCrowd(30, { role: 'passers' in ROLES ? 'passers' : Object.keys(ROLES).find((k) => ROLES[k].people('summer').length > 6) }), rigs = Array.from({ length: 24 }, (_, i) => new PersonRig({ seed: 0.013 + i * 0.041, female: i % 2 }));
  const run = (far) => { crowd.begin(); rigs.forEach((r, i) => crowd.add(r, i % 3 ? far : 10)); crowd.end(); return crowd.crowd; };
  const c = run(200);
  if (!c) return;
  const S = 31, own = c.people.flatMap((p) => p.lods), shadows = new Array(30).fill(0), drawn = new Array(30).fill(0);
  for (const l of own) if (l.mesh.visible) for (let i = 0; i < l.mesh.count; i++) { const at = l.first.value / S + i; drawn[at]++; if (l.mesh.castShadow) shadows[at]++; }
  assert.equal(c.stands.length, 2);
  for (const s of c.stands) if (s.mesh.visible) for (let i = 0; i < s.mesh.count; i++) shadows[s.first.value / S + i]++;
  assert.deepEqual(drawn.slice(0, 24), new Array(24).fill(1)); assert.deepEqual(shadows, drawn, 'everybody one shadow');
  assert.ok(c.stands.some((s) => s.mesh.visible));
  assert.ok(run(30).stands.every((s) => !s.mesh.visible), 'at 30 m their own');
});

test('all kinds of people in one mesh a level: everybody drawn once, with their own body and colours, also in other clothes', async () => {
  const { manyDraws } = await import('../js/static-draws.js'), S = 31, role = ROLES[Object.keys(ROLES).find((k) => ROLES[k].people('summer').length > 6)], specs = role.people('summer');
  manyDraws.on = true;
  try {
    const c = new CharacterCrowd(lib, specs, { count: 40, poseBuffer, far: 26 });
    assert.equal(c.meshes.length, 2);
    const rigs = Array.from({ length: 30 }, (_, i) => new PersonRig({ seed: 0.01 + i * 0.03 }));
    const check = () => {
      c.begin(); rigs.forEach((r, i) => { r.pose[4] = i; c.add(r, i % specs.length, i % 3 ? 100 : 10); }); c.end();
      const seen = [];
      c.merged.forEach((m, level) => {
        let at = m.first.value / S;
        for (let k = 0; k < m.mesh.drawList.length; k += 3) for (let j = 0; j < m.mesh.drawList[k + 2]; j++, at++) {
          const i = c.pose.value.array[at * S * 4 + 4], who = i % specs.length, g = m.mesh.geometry, from = m.mesh.drawList[k], own = c.people[who].lods[level].shape.geometry;
          seen.push(i); assert.equal(level, i % 3 ? 1 : 0); assert.equal(m.mesh.drawList[k + 1], own.index.count);
          for (const e of [0, own.index.count - 1]) { const v = g.index.array[from + e]; assert.equal(g.attributes.who.array[v], who); assert.equal(g.attributes.position.array[v * 3 + 1], own.attributes.position.array[own.index.array[e] * 3 + 1]); }
        }
      });
      assert.deepEqual(seen.sort((a, b) => a - b), rigs.map((_, i) => i));
    };
    check();
    role.people('winter').slice(0, specs.length).forEach((p, i) => c.wear(i, { hold: role.hold, ...p }, p.hold)); check();
    c.dispose();
  } finally { manyDraws.on = false; }
});
