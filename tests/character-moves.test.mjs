// How a figure of js/character/ goes with itself: the back's curve, the trunk that follows (supple.js), the walk with poles (hike.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import * as THREE from 'three';
import { readPeople } from '../js/character/library.js';
import { buildPerson } from '../js/character/body.js';
import { B, CONTROL as C, FullPose, qrot } from '../js/character/skeleton.js';
import { person } from '../js/character/spec.js';
import { Supple } from '../js/character/supple.js';
import { Hike, POLE_LONG } from '../js/character/hike.js';
import { PersonRig } from '../js/pedestrians.js';
import { Poser, POSES } from '../js/mission-people.js';

const raw = zlib.gunzipSync(fs.readFileSync(new URL('../assets/models/character/people.bin.gz', import.meta.url))), lib = readPeople(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
const flat = () => 0, len = (v) => Math.hypot(...v), sub = (a, b) => a.map((x, i) => x - b[i]);
const point = (rig, b, x) => { const a = rig.pose, o = b * 8, r = qrot([a[o], a[o + 1], a[o + 2], a[o + 3]], x); return r.map((v, i) => v * rig.s + a[o + 4 + i]); };
const joint = (rig, b) => point(rig, b, rig.bind[b].toArray());
const hand = (rig, i) => { const [S, E] = [rig.bind[i ? C.UPPER_ARM_R : C.UPPER_ARM_L], rig.bind[i ? C.FOREARM_R : C.FOREARM_L]], d = E.clone().sub(S).normalize(); return point(rig, i ? C.FOREARM_R : C.FOREARM_L, E.clone().addScaledVector(d, 0.255).toArray()); };

test('the ribs carry the trunk between the waist and the shoulder blades; every vertex keeps its whole weight', () => {
  for (const body of ['woman', 'man', 'girl', 'boy']) for (const level of [0, 2]) {
    const { geometry: g } = buildPerson(lib, person({ body }), level), at = g.attributes.boneAt.array, w = g.attributes.weight.array;
    let on = 0;
    for (let v = 0; v < w.length / 4; v++) { let sum = 0; for (let k = 0; k < 4; k++) { sum += w[v * 4 + k]; if (w[v * 4 + k] && at[v * 4 + k] === B.ribs) on++; } assert.ok(Math.abs(sum - 255) <= 1, `${body} ${level}: ${sum}`); }
    assert.ok(on > 20, `${body} at level ${level}: ${on} on the ribs`);
  }
});

test('a bent back is a curve: its angle is spread over the spine, no corner at the waist', () => {
  const b = buildPerson(lib, person({ body: 'man' }), 0), full = new FullPose(b.joints, b.female), poser = new Poser();
  poser.strike({ ...POSES.stand, spine: [1, 0, 0] }, 0, 0, 0, new THREE.Quaternion());
  full.expand(poser.rig.pose);
  const line = [['pelvis', 0.98], ['spine', 1.08], ['ribs', 1.24], ['chest', 1.38]].map(([n, y]) => full.at(B[n], [0, y, -0.02], 1)), way = (i) => sub(line[i + 1], line[i]), angle = (a, c) => Math.acos(a.reduce((s, x, i) => s + x * c[i], 0) / len(a) / len(c));
  const turns = [angle(way(0), way(1)), angle(way(1), way(2))], all = angle(way(0), way(2));
  assert.ok(all > 0.4, `${all}`); for (const t of turns) assert.ok(t < 0.8 * all && t > 0.1 * all, `${turns} of ${all}`);
});

test('the trunk follows the hips and leaves the hands where they are', () => {
  const rig = new PersonRig({ seed: 0.4 }), s = new Supple(0.4); rig.reset(0, 0, 0, flat);
  let most = 0, z = 0;
  for (let i = 0; i < 240; i++) {
    const v = i < 60 ? 0 : i < 150 ? 6 : 0; z += v / 60; rig.update(1 / 60, 0, z, 0, flat);
    const before = [hand(rig, 0), hand(rig, 1)], feet = [joint(rig, C.SHIN_L), joint(rig, C.PELVIS)], up = joint(rig, C.HEAD);
    s.step(rig, 1 / 60);
    [0, 1].forEach((k) => assert.ok(len(sub(hand(rig, k), before[k])) < 0.02, `hand ${k} at ${i}`));
    assert.deepEqual([joint(rig, C.SHIN_L), joint(rig, C.PELVIS)], feet);
    most = Math.max(most, len(sub(joint(rig, C.HEAD), up)));
    // (the elbow on both its bones)
    assert.ok(Math.abs(len(sub(joint(rig, C.FOREARM_L), joint(rig, C.UPPER_ARM_L))) - rig.bind[C.FOREARM_L].distanceTo(rig.bind[C.UPPER_ARM_L]) * rig.s) < 1e-3);
  }
  assert.ok(most > 0.008 && most < 0.09, `the head goes ${most} m`);
  // left in a pose they go on breathing and shift their weight, about where they were: nothing adds up
  const from = joint(rig, C.HEAD), held = [hand(rig, 0), hand(rig, 1)]; let far = 0, fast = 0, was = from;
  for (let i = 0; i < 1800; i++) { s.step(rig, 1 / 60); const h = joint(rig, C.HEAD); far = Math.max(far, len(sub(h, from))); fast = Math.max(fast, len(sub(h, was)) * 60); was = h; }
  assert.ok(far > 0.008 && far < 0.09, `the head goes ${far} m in a pose held`); assert.ok(fast < 0.25, `${fast} m/s`);
  [0, 1].forEach((k) => assert.ok(len(sub(hand(rig, k), held[k])) < 0.03, `hand ${k} stays`));
});

test('walking with poles: set down with the other side\'s foot, still while on the ground; at a run they are carried', () => {
  for (const speed of [1.2, 2.4]) {
    const poser = new Poser(), { rig } = poser, h = new Hike(), planted = [0, 0]; let z = 0, was = [true, true];
    rig.reset(0, 0, 0, flat);
    for (let i = 0; i < 480; i++) {
      z += speed / 60; rig.update(1 / 60, 0, z, 0, flat); h.step(poser, flat, 1 / 60);
      if (i < 120) continue;
      assert.ok(rig.run < 0.05, 'no running at a walk');
      h.poles.forEach((p, k) => {
        const end = p.hand.clone().addScaledVector(p.dir, p.long);
        assert.ok(end.y > -0.09, `a tip ${end.y} m in the ground`);
        if (p.tip) {
          planted[k]++; assert.ok(end.distanceTo(p.tip) < 0.12, `${speed} m/s: the tip slides ${end.distanceTo(p.tip)}`); assert.ok(p.tip.z < z + 0.15, 'beside or behind them');
          if (!was[k]) assert.ok(Math.abs(((rig.phase + (k ? 0 : 0.5) + 0.5) % 1) - 0.5) < 0.12, 'as the other foot comes down');
        }
        was[k] = p.tip;
      });
    }
    for (const n of planted) assert.ok(n / 360 > 0.35 && n / 360 < 0.7, `${speed} m/s: on the ground ${n / 360}`);
  }
  const poser = new Poser(), { rig } = poser, h = new Hike(); let z = 0; rig.reset(0, 0, 0, flat);
  for (let i = 0; i < 240; i++) { z += 6.5 / 60; rig.update(1 / 60, 0, z, 0, flat); h.step(poser, flat, 1 / 60); if (i > 120) for (const p of h.poles) { assert.equal(p.tip, null); assert.ok(p.hand.y + p.dir.y * p.long > 0.1); } }
  assert.ok(POLE_LONG > 1);
});
