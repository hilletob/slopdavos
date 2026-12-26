import assert from 'node:assert/strict';
import test from 'node:test';
import './helpers/dom-stub.mjs';
import * as THREE from 'three/webgpu';

const { Actor } = await import('../js/event-people.js');
const { crowdMeshes, somebody } = await import('../js/event-crowd.js');
const { PaperFlags, flagPlace } = await import('../js/paper-flags.js');

const art = { key: 'swiss', draw() {} };
const bearer = (o = {}) => { let s = 0; const p = { ...somebody(() => ((s += 0.37) % 1), 'summer'), pose: 'wave', sway: 0, x: 5, y: 2, z: -3, yaw: 0.7, scale: 1, ...o }; crowdMeshes([p]); return p; };
const flagOf = (f) => { const m = new THREE.Matrix4(); f.kinds[0].mesh.getMatrixAt(0, m); return { size: m.getMaxScaleOnAxis(), at: new THREE.Vector3().setFromMatrixPosition(m) }; };

test('no flag without a hand: none while its bearer is not drawn, not there yet, or the whole set is hidden', () => {
  const p = bearer(), f = new PaperFlags([{ p, art }]);
  f.update(true); assert.ok(flagOf(f).size > 0.9 && f.kinds[0].mesh.visible);
  assert.ok(Math.abs(flagOf(f).at.y - 3.82) < 0.02 && Math.hypot(flagOf(f).at.x - 5, flagOf(f).at.z + 3) < 0.45, 'in the raised hand');
  p.mesh.visible = false; f.update(true); assert.equal(flagOf(f).size, 0); assert.equal(f.kinds[0].mesh.visible, false); assert.equal(flagPlace(p), null);
  p.mesh.visible = true; f.update(true); assert.ok(f.kinds[0].mesh.visible);
  f.update(false); assert.equal(f.kinds[0].mesh.visible, false);
});

test('the flag goes with the hand of whoever comes to life, and out of a car\'s way with them', () => {
  const p = bearer({ x: 0.3, y: 0, z: 0, yaw: 0 }), f = new PaperFlags([{ p, art }]), a = new Actor(1), car = { x: 0, z: -30, vx: 0, vz: 14, halfW: 0.95, halfL: 2.3 };
  a.take(p, { scale: 1, female: false }, () => 0);
  let moved = 0;
  for (let t = 0; t < 4; t += 1 / 60) {
    car.z += 14 / 60; a.step(1 / 60, [car], null, () => false); f.update(true);
    assert.ok(flagOf(f).at.distanceTo(a.palm(1)) < 1e-3); moved = Math.max(moved, Math.abs(a.x - 0.3));
  }
  assert.ok(moved > 0.5);
});
