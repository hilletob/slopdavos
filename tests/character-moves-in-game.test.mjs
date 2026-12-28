// The movements of js/character/ in the game: the jump on foot, the skiers on the pistes, the cross-country skiers, and
// that every boot stands in its binding.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';

const { PersonRig, PERSON_BONES: B } = await import('../js/pedestrians.js');
const { NordicBody } = await import('../js/character/nordic.js');
const { TECH, CLASSIC, SKATE } = await import('../js/cross-country-routes.js');
const { STANDS } = await import('../js/character/footwear.js');
const { BOARD_TOES, Poser, STANCE, carvingBoard, carvingSki } = await import('../js/mission-people.js');
const { boarderPose, skierPose } = await import('../js/winter-sports.js');
const { packedWay, unpackedWay } = await import('../js/character/baked.js');

const Q = new THREE.Quaternion(), V = new THREE.Vector3();
/** A point fixed to a bone, given from the bone's joint in the bind pose, in the world */
const on = (rig, bone, x, y, z) => { const a = rig.pose, o = bone * 8; return new THREE.Vector3(x, y, z).add(rig.bind[bone]).multiplyScalar(rig.s).applyQuaternion(Q.set(a[o], a[o + 1], a[o + 2], a[o + 3])).add(V.set(a[o + 4], a[o + 5], a[o + 6])); };
const joint = (rig, bone) => on(rig, bone, 0, 0, 0);

test('a jump: off the ground, knees drawn up, down again without a foot in the ground or a jolt', () => {
  for (const v of [0, 3, 8.2]) {
    const rig = new PersonRig({}), dt = 1 / 60; let z = 0, air = 0, vy = 5.2, last = null, low = 9;
    const step = () => { z += v * dt; rig.update(dt, 0, z, 0, () => 0, {}, air); };
    for (let t = 0; t < 2; t += dt) step();
    air = 1e-4; let landed = false, drawn = 0;
    for (let t = 0; t < 1.8; t += dt) {
      if (!landed) { vy -= 14.5 * dt; air += vy * dt; if (air <= 0) { air = 0; landed = true; } }
      step();
      const feet = [B.FOOT_L, B.FOOT_R].map((b) => joint(rig, b)), hip = joint(rig, B.PELVIS);
      for (const f of feet) assert.ok(f.y > 0.03, `${v} m/s at ${t.toFixed(2)}: a foot at ${f.y.toFixed(3)}`);
      if (!landed) drawn = Math.max(drawn, Math.max(...feet.map((f) => f.y)) - air); else low = Math.min(low, hip.y);
      if (last) assert.ok(Math.abs(hip.y - last) < 0.17, /* (5.2 m/s are 0.087 a frame, and the legs stretch) */ `${v} m/s at ${t.toFixed(2)}: the hips jump by ${(hip.y - last).toFixed(3)}`);
      last = hip.y;
      assert.ok(rig.pose.every(Number.isFinite));
    }
    assert.ok(drawn > 0.25, `${v} m/s: a knee is bent (${drawn.toFixed(2)})`);
    assert.ok(low < 0.93 && low > 0.6, `${v} m/s: the landing is taken by the knees, ${low.toFixed(2)}`);
  }
});

test('cross-country: the boot hangs by its bar in the binding, the skis lie on the snow, nothing jolts', () => {
  const grounds = { flat: () => 0, up: (x, z) => z * 0.12, down: (x, z) => -z * 0.1, across: (x) => x * 0.15 };
  for (const [name, ground] of Object.entries(grounds)) for (const style of [CLASSIC, SKATE]) for (const tech of Object.values(TECH)) {
    const rig = new PersonRig({}), body = new NordicBody(rig), dt = 1 / 60; let last = null; rig.yaw = 0;
    for (let i = 0; i < 150; i++) {
      const u = (i * dt * 0.8) % 1, z = i * dt * 3;
      body.pose({ tech, u, v: 3, grade: name === 'up' ? 0.12 : name === 'down' ? -0.1 : 0, style, x: 0, z, ground, dt });
      for (const [k, b] of [B.FOOT_L, B.FOOT_R].entries()) {
        const bar = on(rig, b, 0, ...STANDS.nordicBar), at = new THREE.Vector3(0, 0.036, 0).applyMatrix4(rig.skis[k]), gap = bar.distanceTo(at);
        assert.ok(gap < 0.022, `${name} ${style} ${tech} at ${u.toFixed(2)}: ${(gap * 1000).toFixed(0)} mm between boot and binding`);
        const base = new THREE.Vector3().applyMatrix4(rig.skis[k]); assert.ok(base.y > ground(base.x, base.z) - 0.03, `${name} ${tech}: a ski under the snow`);
      }
      const now = [B.PELVIS, B.CHEST, B.HEAD].map((b) => joint(rig, b)); for (const p of now) p.z -= z;
      if (last) now.forEach((p, k) => assert.ok(p.distanceTo(last[k]) < 0.05, `${name} ${style} ${tech} at ${u.toFixed(2)}: a jolt of ${p.distanceTo(last[k]).toFixed(3)}`));
      last = now;
      for (const p of body.poles) assert.ok(Math.abs(p.dir.length() - 1) < 1e-3 && p.length > 0.7 && p.length < 1.8);
    }
  }
});

test('cross-country: from one technique into the next without a jolt', () => {
  const rig = new PersonRig({}), body = new NordicBody(rig), all = Object.values(TECH), dt = 1 / 60; let last = null; rig.yaw = 0;
  for (let i = 0; i < 60 * 12; i++) {
    body.pose({ tech: all[Math.floor(i / 60) % all.length], u: (i * dt * 0.8) % 1, v: 3, grade: 0, style: CLASSIC, x: 0, z: 0, ground: () => 0, dt });
    const now = joint(rig, B.CHEST); if (last) assert.ok(now.distanceTo(last) < 0.05, `${i}: ${now.distanceTo(last).toFixed(3)}`); last = now;
  }
});

const heights = (g, inside) => { const p = g.attributes.position; let top = -9; for (let i = 0; i < p.count; i++) if (inside(p.getX(i), p.getZ(i))) top = Math.max(top, p.getY(i)); return top; };
test('the boots of skiers and boarders stand on their bindings, not over them and not in them', () => {
  const SOLE = { ski: 0.0764, board: 0.0777 }; // (js/character/footwear.js: the sole's lowest under the ankle)
  for (const o of [{}, { low: true }, { fine: true }]) {
    const ski = carvingSki(o), pad = heights(ski.binding, (x, z) => Math.abs(x) < 0.03 && z > 0.1 && z < 0.32);
    assert.ok(ski.binding && pad > 0.03, 'a toe piece');
    const base = STANDS.ski - SOLE.ski, plate = Math.max(...Array.from({ length: ski.binding.attributes.position.count }, (_, i) => [ski.binding.attributes.position.getY(i), ski.binding.attributes.position.getZ(i)]).filter(([y]) => y < 0.0585).map(([y]) => y));
    assert.ok(Math.abs(plate - base) < 0.004, `${JSON.stringify(o)}: the plate at ${plate.toFixed(3)}, the sole at ${base.toFixed(3)}`);
    const board = carvingBoard(o), top = heights(board.binding, () => true);
    assert.ok(Math.abs(top - (STANDS.board - SOLE.board)) < 0.004, `the board's plate at ${top.toFixed(3)}`);
  }
});

test('the skier stands over both skis, the boarder over both bindings', () => {
  for (let lean = -0.7; lean <= 0.7; lean += 0.1) {
    const p = skierPose({ lean, plant: 0, turn: 0.3, t: 1, style: 'carve', skill: 1 });
    for (const f of p.feet) assert.equal(f[1], STANDS.ski);
    assert.ok(p.feet[0][0] - p.feet[1][0] > 0.2 && p.poles.length === 2);
    const b = boarderPose({ phase: 0 }, lean, 1);
    b.feet.forEach((f, i) => assert.deepEqual(f, [(i ? -1 : 1) * STANCE, STANDS.board, BOARD_TOES]));
    const poser = new Poser({}); poser.strike(b, 0, 0, 0, new THREE.Quaternion());
    b.feet.forEach((f, i) => assert.ok(joint(poser.rig, i ? B.FOOT_R : B.FOOT_L).distanceTo(new THREE.Vector3(...f).multiplyScalar(poser.rig.s)) < 0.02, `lean ${lean.toFixed(1)}: the leg reaches`));
  }
});

test('a pole\'s way fits into one float and comes back', () => {
  for (let i = 0; i < 400; i++) {
    const y = 1 - (2 * i + 1) / 400, r = Math.sqrt(1 - y * y), d = new THREE.Vector3(Math.cos(i * 2.4) * r, y, Math.sin(i * 2.4) * r), c = packedWay(d), b = unpackedWay(Math.fround(c));
    assert.ok(c >= 1 && Math.fround(c) === c);
    assert.ok(d.distanceTo(new THREE.Vector3(b.x, b.y, b.z)) < 0.002, `${d.toArray()} → ${Object.values(b)}`);
  }
});
