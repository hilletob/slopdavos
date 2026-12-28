// The people of js/character/: skeleton, descriptions, wardrobe, the built pieces and their levels
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import * as THREE from 'three';
import { PersonRig } from '../js/pedestrians.js';
import { Poser } from '../js/mission-people.js';
import { readPeople } from '../js/character/library.js';
import { SLOTS, buildPerson, palette, shapeWeights, wearing } from '../js/character/body.js';
import { B, BONES, CONTROL, FullPose, PARENTS, qrot } from '../js/character/skeleton.js';
import { bake } from '../js/character/crowd.js';
import { BODIES, FACES, person, randomPerson } from '../js/character/spec.js';
import { BOTTOMS, HAIR, HATS, OUTFITS, SHOES, TOPS } from '../js/character/wardrobe.js';
import { EXPRESSIONS, Face, MOODS, visemes } from '../js/character/face.js';
import { carving, cheering, dancing, gliding, golfing, sitting, skateboarding, skating, sledging, softReach, stickhandling, swimming, trunk, wakeboarding, waving } from '../js/character/moves.js';

const raw = zlib.gunzipSync(fs.readFileSync(new URL('../assets/models/character/people.bin.gz', import.meta.url))), lib = readPeople(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
const near = (a, b, e, what) => assert.ok(Math.abs(a - b) <= e, `${what}: ${a} against ${b}`);
const flat = () => 0;

test('the 15 bones a gait poses stay what they are in the full skeleton', () => {
  const rig = new PersonRig({ seed: 0.4, scale: 0.97, female: true });
  rig.reset(0, 0, 0.3, flat);
  for (let i = 0; i < 90; i++) rig.update(1 / 60, Math.sin(0.3) * i * 0.025, Math.cos(0.3) * i * 0.025, 0.3, flat);
  const full = new FullPose(lib.joints[1], true), out = full.expand(rig.pose);
  assert.equal(out.length, BONES * 8);
  assert.ok(out.every(Number.isFinite));
  for (const [name, k] of [['pelvis', 'PELVIS'], ['chest', 'CHEST'], ['head', 'HEAD'], ['thighL', 'THIGH_L'], ['shinR', 'SHIN_R'], ['footL', 'FOOT_L'], ['toeR', 'TOE_R']]) for (let i = 0; i < 8; i++) near(out[B[name] * 8 + i], rig.pose[CONTROL[k] * 8 + i], 1e-6, `${name} ${i}`);
});

test('elbows and wrists are where the 15 bones put them, whatever body', () => {
  const rig = new PersonRig({ seed: 0.2, scale: 0.75 });
  rig.reset(0, 0, 0, flat);
  for (let i = 0; i < 40; i++) rig.update(1 / 60, 0, i * 0.03, 0, flat);
  lib.joints.forEach((joints, s) => {
    if (lib.female[s]) return;
    const full = new FullPose(joints, false); full.expand(rig.pose, { curl: [1, 0], shrug: [0.5, 0], eyes: [0.2, 0.1] });
    for (let i = 0; i < 2; i++) {
      const arm = full.arms[i], L = 'LR'[i], k = i ? CONTROL.FOREARM_R : CONTROL.FOREARM_L, q = rig.pose.subarray(k * 8, k * 8 + 8);
      for (const [bone, x] of [[`forearm${L}`, arm.E], [`hand${L}`, arm.W]]) {
        const p = full.at(B[bone], full.j[B[bone]], rig.s), [a, b, c, d] = q, v = x, X = b * v[2] - c * v[1] + d * v[0], Y = c * v[0] - a * v[2] + d * v[1], Z = a * v[1] - b * v[0] + d * v[2];
        [v[0] + 2 * (b * Z - c * Y), v[1] + 2 * (c * X - a * Z), v[2] + 2 * (a * Y - b * X)].forEach((w, n) => near(p[n], w * rig.s + q[4 + n], 1e-5, `${lib.shapes[s]} ${bone}`));
      }
    }
  });
});

test('a held stick lies along the hand, and no wrist is ever broken for it', () => {
  const poser = new Poser({ seed: 0.2 }), rig = poser.rig; rig.reset(0, 0, 0, flat);
  for (let i = 0; i < 2; i++) poser.reach(i, new THREE.Vector3(i ? -0.25 : 0.25, 1.1, 0.42), new THREE.Vector3(i ? -0.4 : 0.4, -0.6, -1));
  const full = new FullPose(lib.joints[0], false), unit = (d) => d.map((x) => x / Math.hypot(...d));
  for (const dir of [[0.1, -1, -0.2], [0, -0.9, 0.3], [0.1, -0.8, -0.6]]) { full.expand(rig.pose, { hand: [{ along: dir }, { along: dir }] }); for (let i = 0; i < 2; i++) { const g = full.grip(i, rig.s).along, d = unit(dir); assert.ok(g[0] * d[0] + g[1] * d[1] + g[2] * d[2] > 0.9, `${dir} ${i}`); } }
  for (let k = 0; k < 300; k++) { // (whichever way it points)
    const r = (n) => Math.sin(k * 12.9 + n * 78.2), dir = [r(1), r(2), r(3)]; full.expand(rig.pose, { hand: [{ along: dir }, { along: dir }] });
    for (const L of 'LR') { const h = full.at(B[`hand${L}`], full.j[B[`finger31${L}`]], 1), w = full.at(B[`hand${L}`], full.j[B[`hand${L}`]], 1), e = full.at(B[`forearm${L}`], full.j[B[`forearm${L}`]], 1), a = unit(h.map((x, n) => x - w[n])), b = unit(w.map((x, n) => x - e[n])); assert.ok(Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])) < 0.8, `wrist ${dir}`); }
  }
});

test('the trunk moves and the hands stay on the bar', () => {
  const poser = new Poser({ seed: 0.2 }), rig = poser.rig; rig.reset(0, 0, 0, flat);
  const at = [new THREE.Vector3(0.25, 1.05, 0.4), new THREE.Vector3(-0.25, 1.05, 0.4)]; at.forEach((p, i) => poser.reach(i, p, new THREE.Vector3(i ? -0.4 : 0.4, -0.6, -1)));
  const end = (f) => { const o = f * 8, j = rig.bind[f], q = [...rig.pose.subarray(o, o + 4)], u = rig.bind[f - 1], d = j.clone().sub(u).normalize().multiplyScalar(0.33).add(j), r = qrot(q, [d.x, d.y, d.z]); return r.map((x, k) => x + rig.pose[o + 4 + k]); };
  const before = [end(4), end(6)], chest = [...rig.pose.subarray(8, 12)]; trunk(poser, [0.05, 0.12, 0.08], { hold: true });
  [end(4), end(6)].forEach((p, i) => p.forEach((x, k) => near(x, before[i][k], 0.004, 'hand'))); assert.ok(chest.some((x, k) => Math.abs(x - rig.pose[8 + k]) > 0.02));
});

test('every bone hangs on one before it', () => { PARENTS.forEach((p, b) => assert.ok(p < b)); });

test('nobody is ever without clothes', () => {
  const odd = [undefined, {}, { outfit: 'nothing' }, { outfit: {} }, { outfit: null }, { outfit: { top: 'none', bottom: null, shoes: null } }, { body: 'girl', outfit: { top: null, bottom: 'x' } }, { outfit: { top: 'raceSuit', bottom: null } }];
  for (const o of [...odd, ...Array.from({ length: 60 }, (_, i) => randomPerson(i / 60, { season: i % 2 ? 'summer' : 'winter' }))]) {
    const p = person(o), names = wearing(p).map((w) => w.name);
    assert.ok(names.includes(p.outfit.top) && TOPS[p.outfit.top]);
    assert.ok(TOPS[p.outfit.top].suit || BOTTOMS[p.outfit.bottom]);
    assert.ok(SHOES[p.outfit.shoes].pieces.every((n) => names.includes(n)));
    if (p.outfit.bottom && BOTTOMS[p.outfit.bottom].over) assert.ok(names.includes(BOTTOMS[p.outfit.bottom].over));
  }
  // (and there is no skin of the trunk or the hips in the file at all)
  const skin = Object.entries(lib.pieces).filter(([, p]) => p.cls === 1).map(([n]) => n).sort();
  assert.deepEqual(skin, ['armL', 'armR', 'handL', 'handR', 'head', 'legL', 'legR']);
  for (const s of 'LR') { const p = lib.piece(`leg${s}`); for (let v = 0; v < p.n; v++) assert.ok(p.pos[v * 3 + 1] / lib.scale < 0.58); }
  const head = lib.piece('head'); for (let v = 0; v < head.n; v++) assert.ok(head.pos[v * 3 + 1] / lib.scale > 1.42);
});

test('a description survives being stored', () => { for (let i = 0; i < 40; i++) { const p = randomPerson(i * 0.137); assert.deepEqual(person(JSON.parse(JSON.stringify(p))), p); assert.deepEqual(randomPerson(i * 0.137), p); } });

test('the wardrobe names only pieces there are', () => {
  for (const n of [...Object.keys(TOPS), ...Object.entries(BOTTOMS).flatMap(([n, b]) => [b.piece || n, b.over || 'jeans']), ...Object.values(SHOES).flatMap((s) => s.pieces)]) assert.ok(lib.pieces[n], n);
  for (const [n, o] of Object.entries(OUTFITS)) { assert.ok(TOPS[o.top], n); assert.ok(SHOES[o.shoes], n); assert.ok(!o.hat || HATS[o.hat], n); if (!TOPS[o.top].suit) assert.ok(BOTTOMS[o.bottom], n); }
  for (const b in BODIES) assert.equal(lib.faces[b], FACES[b]);
  assert.deepEqual(lib.expressions, EXPRESSIONS);
  for (const [n, m] of Object.entries(MOODS)) for (const k in m) assert.ok(EXPRESSIONS.includes(k) || ['label', 'blink', 'sag', 'shiver'].includes(k), `${n} ${k}`);
});

test('the bodies mix to a whole one', () => { for (const [body, age, build] of [['man', 0, 0], ['woman', 1, 1], ['man', 0.5, -1], ['boy', 0, 0]]) near(shapeWeights(lib, person({ body, age, build })).reduce((s, w) => s + w, 0), 1, 1e-6, body); });

const LIMIT = [19000, 7200, 2100, 800]; // (the most: helmets with openings, boots)
for (const [name, list] of Object.entries({ outfits: Object.keys(OUTFITS).map((outfit, i) => person({ body: ['woman', 'man', 'girl', 'boy'][i % 4], hair: 'long', outfit })), street: Array.from({ length: 24 }, (_, i) => randomPerson(i / 24)) })) {
  test(`whole at every level: ${name}`, () => {
    for (const p of list) for (let level = 0; level < 4; level++) {
      const { geometry: g, triangles, scale } = buildPerson(lib, p, level), n = g.attributes.position.count, w = g.attributes.weight.array;
      assert.ok(triangles < LIMIT[level], `${p.outfit.top} ${level}: ${triangles}`);
      for (const a of ['position', 'normal']) assert.ok(g.attributes[a].array.every(Number.isFinite), a);
      assert.ok(g.index.array.every((v) => v < n));
      assert.ok(Object.keys(g.attributes).length <= 8);
      for (let v = 0; v < n; v++) assert.equal(w[v * 4] + w[v * 4 + 1] + w[v * 4 + 2] + w[v * 4 + 3], 255);
      assert.ok(scale > 0.5 && scale < 1.2);
    }
  });
}

test('every haircut, under every hat, and the lean body for a phone', () => {
  assert.ok(Object.keys(HAIR).length >= 13); // (twelve and none)
  for (const hair of Object.keys(HAIR)) for (const hat of ['none', 'beanie', 'headband', 'skiHelmet', 'skiHelmetUp', 'mtbHelmet']) {
    const p = person({ body: 'woman', hair, outfit: { ...OUTFITS.winter, hat } }), lean = buildPerson(lib, p, 0, { lean: true }), all = buildPerson(lib, p, 0);
    assert.ok(lean.triangles < 11200 && lean.triangles < all.triangles * 0.78, `${hair} ${hat}: ${lean.triangles} of ${all.triangles}`);
    for (const b of [lean, all]) { const g = b.geometry, n = g.attributes.position.count; assert.ok(g.attributes.position.array.every(Number.isFinite)); assert.ok(g.index.array.every((v) => v < n)); }
    const f = new Face(lean); f.feel('laugh'); for (let i = 0; i < 20; i++) f.step(1 / 60); assert.ok(f.apply());
  }
});

test('children have a bigger head for their height, and not a grown-up\'s body made small', () => {
  const measure = (body) => { const b = buildPerson(lib, person({ body }), 1), y = (n) => b.joints[B[n] * 3 + 1]; return (y('head') ? (b.head.y + b.head.ry - y('head')) / (b.head.y + b.head.ry) : 0); };
  assert.ok(measure('boy') > measure('man') * 1.12); assert.ok(measure('girl') > measure('woman') * 1.08);
});

test('a face moves only itself, and comes back', () => {
  const body = buildPerson(lib, person({ outfit: 'ski' }), 0), f = new Face(body), P = body.geometry.attributes.position.array, before = P.slice();
  f.feel('laugh').say('Grüezi'); for (let i = 0; i < 30; i++) f.step(1 / 60); assert.ok(f.apply());
  let moved = 0; for (let i = 0; i < body.face.end * 3; i++) moved = Math.max(moved, Math.abs(P[i] - before[i]));
  assert.ok(moved > 0.004 && moved < 0.06, `${moved}`);
  for (let i = body.face.end * 3; i < P.length; i++) assert.equal(P[i], before[i]);
  f.w.fill(0); f.apply(); for (let i = 0; i < P.length; i++) near(P[i], before[i], 1e-6, 'back');
});

test('it speaks a text and falls silent', () => {
  assert.deepEqual(visemes('Schnee').map((v) => v[0]), ['sch', 'l', 'e']);
  const f = new Face(buildPerson(lib, person({}), 1)); f.say('Hallo Davos.'); assert.ok(f.speaking); let open = 0; for (let i = 0; i < 240; i++) { f.step(1 / 60); open = Math.max(open, f.w[EXPRESSIONS.indexOf('jaw')]); } assert.ok(open > 0.2); assert.ok(!f.speaking);
});

test('colours are a palette', () => { const c = palette(person({ outfit: 'hockey' })); assert.equal(c.length, SLOTS * 4); assert.ok(c.every((x) => x >= 0 && x <= 1)); });

test('the movements stay within reach and join up', () => {
  for (const [name, f] of Object.entries({ cheering, dancing, sitting, skateboarding, skating, sledging, stickhandling, swimming, wakeboarding, waving: (t) => waving(t, 1), gliding: (t) => gliding(t, 0.26 * Math.sin(t * 0.62), 0.26 * Math.sin(t * 0.62 - 0.4)), carving: (t) => carving(0.62 * Math.sin(t * 2.15), 0, t) })) {
    let last = null;
    for (let t = 0; t < 12; t += 1 / 60) {
      const p = f(t), now = [...p.hip, ...p.hands.flat(), ...p.feet.flat()]; assert.ok(now.every(Number.isFinite), name);
      for (const h of p.hands) assert.ok(Math.hypot(h[0] - p.hip[0], h[1] - p.hip[1], h[2] - p.hip[2]) < 1.3, `${name} hand`);
      if (last) now.forEach((v, i) => assert.ok(Math.abs(v - last[i]) < 0.13, `${name} jumps at ${t.toFixed(2)}`));
      last = now;
    }
  }
  const a = golfing(0), b = golfing(5.9999); a.hands.flat().forEach((x, i) => near(x, b.hands.flat()[i], 1e-3, 'golf'));
});

test('a body baked into the 15 bones walks like the whole one', () => {
  for (const spec of [person({ outfit: 'winter' }), person({ body: 'boy', outfit: 'alltag' }), person({ body: 'man', build: 1 })]) {
    const whole = buildPerson(lib, spec, 2), baked = buildPerson(lib, spec, 2), full = new FullPose(whole.joints, whole.female), P = whole.geometry.attributes, n = P.position.count;
    bake(baked); const Q = baked.geometry.attributes; for (let v = 0; v < n * 4; v++) assert.ok(Q.boneAt.array[v] < 15);
    const rig = new PersonRig({ seed: 0.4, scale: whole.scale, female: whole.female }); rig.reset(0, 0, 0, flat); for (let i = 0; i < 70; i++) rig.update(1 / 60, 0, i * 0.022, 0, flat);
    const m = full.expand(rig.pose), skin = (g, pose, v) => { const o = [0, 0, 0], p = g.position.array.subarray(v * 3, v * 3 + 3); for (let i = 0; i < 4; i++) { const w = g.weight.array[v * 4 + i] / 255, b = g.boneAt.array[v * 4 + i] * 8; if (!w) continue; const r = qrot(pose.subarray(b, b + 4), p); for (let k = 0; k < 3; k++) o[k] += (r[k] * pose[b + 7] + pose[b + 4 + k]) * w; } return o; };
    let sum = 0, most = 0; for (let v = 0; v < n; v++) { const a = skin(P, m, v), b = skin(Q, rig.pose, v), d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); sum += d; most = Math.max(most, d); }
    assert.ok(sum / n < 0.015, `mean ${sum / n}`); assert.ok(most < 0.1, `most ${most}`);
  }
});

test('no arm turns over about itself in any movement', () => {
  const q = new THREE.Quaternion(), spin = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]))) * 60;
  for (const [name, f] of Object.entries({ swimming, skating, stickhandling, dancing, cheering, golfing })) {
    const poser = new Poser({ seed: 0.2 }), full = new FullPose(lib.joints[0], false); poser.rig.reset(0, 0, 0, flat); let last = null;
    for (let t = 0; t < 12; t += 1 / 60) {
      const p = f(t), lean = p.lean ? new THREE.Quaternion(...p.lean) : q; poser.strike(p, 0, 0, 0, q, { lean });
      for (let i = 0; i < 2; i++) softReach(poser, i, new THREE.Vector3(...p.hands[i]), new THREE.Vector3(...p.elbows[i]).applyQuaternion(lean));
      const d = p.dir?.map((x) => -x); full.expand(poser.rig.pose, p.face ? { hand: [{ along: d, palm: p.face.map((x) => -x), bend: 0.75 }, { along: d, palm: p.face, bend: 0.75 }] } : d ? { hand: [{ along: d }, { along: d }] } : null);
      const now = ['upperArmTwistL', 'forearmL', 'handL', 'upperArmTwistR', 'forearmR', 'handR'].map((b) => [...full.m[B[b]].q]);
      if (last) now.forEach((a, i) => assert.ok(spin(a, last[i]) < 55, `${name} ${i} at ${t.toFixed(2)}: ${spin(a, last[i]).toFixed(0)} rad/s`)); last = now;
    }
  }
});

const { STANDS } = await import('../js/character/footwear.js');
test('the crawl goes forward over the water, and both skis stay on the snow', () => {
  for (let t = 0; t < 4; t += 1 / 60) { const a = swimming(t, 1), b = swimming(t + 1 / 60, 1); for (let i = 0; i < 2; i++) if (a.hands[i][1] > 1.03) assert.ok(b.hands[i][2] > a.hands[i][2] - 0.004, `hand ${i} at ${t.toFixed(2)}`); }
  for (let l = -0.62; l <= 0.62; l += 0.04) { const A = Math.atan(l), p = carving(l), on = (f) => f[1] * Math.cos(A) - f[0] * Math.sin(A) - STANDS.ski * Math.cos(A) - 0.045 * Math.abs(Math.sin(A)); for (const f of p.feet) near(on(f), 0.006, 1e-6, `ski at ${l.toFixed(2)}`); }
});

test('boots stand on the ground, are carried whole and stay under ski trousers', async () => {
  const { footwear } = await import('../js/character/footwear.js');
  for (const [kind, shoe] of Object.entries(SHOES).filter(([, s]) => s.made)) for (const level of [0, 1, 2, 3]) {
    let low = 9, high = -9;
    for (const g of footwear(kind, lib.joints[0], level)) {
      assert.ok(g.pos.every(Number.isFinite), `${kind} ${level}`); assert.ok(Math.max(...g.idx) < g.pos.length / 3);
      for (let v = 0; v < g.pos.length / 3; v++) { low = Math.min(low, g.pos[v * 3 + 1]); high = Math.max(high, g.pos[v * 3 + 1]); near(g.weights.slice(v * 4, v * 4 + 4).reduce((a, b) => a + b), 255, 1, kind); }
    }
    assert.ok(low > -0.002 && low < 0.016, `${kind} ${level}: its sole at ${low}`); assert.ok(high > shoe.high - 0.03 && high < shoe.high + 0.09, `${kind} ${level}: ${high} high`);
  }
});

test('helmets sit outside the skull, with openings one sees through', async () => {
  const { hat, measureHead } = await import('../js/character/headwear.js');
  const pos = []; for (let i = 0; i < 3000; i++) { const y = 1 - (2 * i) / 3000, r = Math.sqrt(1 - y * y), a = i * 2.4; pos.push(Math.cos(a) * r * 0.075, 1.68 + y * 0.11, 0.03 + Math.sin(a) * r * 0.095); }
  for (const kind of ['skiHelmet', 'skiHelmetUp', 'bikeHelmet', 'mtbHelmet', 'hockeyHelmet', 'fireHelmet']) for (const level of [0, 1, 2, 3]) {
    const H = measureHead(pos, 3000, [0.03, 1.66, 0.1], 1), { parts } = hat(kind, H, level), shell = parts.filter((g) => g.slot === 0);
    for (const g of parts) assert.ok(g.pos.every(Number.isFinite) && Math.max(...g.idx) < g.pos.length / 3, `${kind} ${level}`);
    for (const g of shell) for (let v = 0; v < g.pos.length; v += 3) { const d = Math.hypot((g.pos[v] - H.x) / H.rx, (g.pos[v + 1] - H.y) / H.ry, (g.pos[v + 2] - H.z) / H.rz); assert.ok(d > 1.02 && d < 2, `${kind} ${level}: ${d.toFixed(2)} of the skull`); }
  }
});

test('long hair and braids lie on the clothes, not in them', () => {
  for (const hair of ['long', 'braid', 'ponytail']) for (const top of ['shirt', 'fieldJacket', 'downJacket', 'hoodie']) {
    const g = buildPerson(lib, person({ body: 'woman', hair, outfit: { ...OUTFITS.herbst, top, hat: 'none' } }), 0).geometry, p = g.attributes.position, tag = g.attributes.tag, used = new Set(g.index.array), cloth = new Map(), cell = (x, y) => `${Math.round(x / 0.015)},${Math.round(y / 0.015)}`;
    for (const i of used) if (tag.getZ(i) >= 2 && tag.getZ(i) < 5 && p.getZ(i) < -0.05) { const k = cell(p.getX(i), p.getY(i)); cloth.set(k, Math.min(cloth.get(k) ?? 0, p.getZ(i))); }
    let inside = 0;
    for (const i of used) if (tag.getZ(i) === 1 && p.getY(i) < 1.45 && p.getZ(i) < -0.06) { const z = cloth.get(cell(p.getX(i), p.getY(i))); if (z !== undefined && p.getZ(i) > z + 0.004) inside++; }
    if (hair !== 'long' || top !== 'hoodie') assert.equal(inside, 0, `${hair} in the ${top}`); // (open hair is worn inside the hood)
  }
});
