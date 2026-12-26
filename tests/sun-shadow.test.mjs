import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { SunLight } from 'three/addons/lights/SunLight.js';
import { steadyShadow } from '../js/sun-shadow.js';
import { aimLight, createSample, MOON_BELOW, sampleDay, sampleSun } from '../js/day-cycle.js';

// The sun turns as in the game, a frame at a time, seen from `at`: how far a point on the ground moves over the shadow map's
// texels between two frames, less whole texels (which change nothing), at most
function drift(steady, at, walk = 0) {
  const light = new SunLight(), view = new THREE.PerspectiveCamera(60, 16 / 9, 0.35, 8000), s = createSample(), p = new THREE.Vector3(), worst = [0, 0];
  light.shadow.mapSize.set(3072, 3072); light.shadow.camera.far = 200;
  if (steady) steadyShadow(light.shadow);
  let last = null;
  for (let f = 0; f < 120; f++) {
    aimLight(sampleSun(600 + f / 60, 1, s), false);
    light.position.set(s.sunDirX, s.sunDirY, s.sunDirZ); light.updateMatrixWorld();
    view.position.copy(at); view.position.x += f * walk; view.lookAt(at.x + 100 + f * walk, at.y - 5, at.z); view.updateMatrixWorld();
    light.shadow.updateMatrices(light, view);
    const now = [0, 1].map((i) => {
      p.set(at.x + (i ? 110 : 25), at.y - 2, at.z + 4).applyMatrix4(light.shadow.getMatrix(i));
      assert.ok(p.x > i / 2 && p.x < (i + 1) / 2 && p.y > 0 && p.y < 1, 'the ground in view lies in its cascade');
      return [p.x * 6144, p.y * 3072];
    });
    if (last) now.forEach((q, i) => q.forEach((v, k) => { const d = v - last[i][k]; worst[i] = Math.max(worst[i], Math.abs(d - Math.round(d))); }));
    last = now;
  }
  return worst;
}

test('while the sun wanders the shadow map stays put on the ground, far from the origin and walking too', () => {
  const far = new THREE.Vector3(4300, 60, -5200);
  assert.ok(Math.max(...drift(false, far)) > 0.3, 'three.js alone: any part of a texel from frame to frame');
  for (const [at, walk] of [[far, 0], [far, 0.1], [new THREE.Vector3(0, 2, 0), 0]]) {
    const d = drift(true, at, walk);
    assert.ok(Math.max(...d) < 0.12, `${d}`);
  }
});

test('the light comes from where the sun or the moon stands, the same between two steps as at one', () => {
  for (const w of [0, 1]) for (let m = 0; m < 1440; m += 7) {
    const day = sampleDay(m, w), own = aimLight(sampleSun(m, w, createSample()), !(day.height > MOON_BELOW));
    for (const k of ['sunDirX', 'sunDirY', 'sunDirZ']) assert.equal(own[k], day[k]);
    assert.ok(Math.abs(Math.hypot(day.sunDirX, day.sunDirY, day.sunDirZ) - 1) < 1e-9 && day.sunDirY > 0.05);
  }
});
