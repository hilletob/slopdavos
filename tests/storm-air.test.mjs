import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOLT_FAR_IN_VIEW, BOLT_MAX, BOLT_MIN, BOLT_NEAR, BOLT_VIEW_HALF, STORM_CLOUD_BASE, STORM_CLOUD_RAMP, STORM_FOG_HEIGHT,
  boltGlow, boltTop, rampIntegral, rampMean, sightClear, stormFogAmount, stormFogHeight, strikeSpot
} from '../js/storm-air.js';

test('the cloud ramp: none below the base, full above it, its mean along a ray matches a sum', () => {
  const B = STORM_CLOUD_BASE, W = STORM_CLOUD_RAMP;
  assert.equal(rampIntegral(B - 10, B, W), 0);
  assert.equal(rampMean(0, 100), 0);
  assert.equal(rampMean(B + W + 50, B + W + 500), 1);
  assert.equal(rampMean(B + W / 2, B + W / 2 + 0.5), 0.5);
  for (const [ya, yb] of [[0, 2000], [B + 30, B + 150], [900, 100], [B - 40, B + W + 300]]) {
    let sum = 0;
    const n = 20000;
    for (let i = 0; i < n; i++) {
      const y = ya + ((yb - ya) * (i + 0.5)) / n;
      sum += Math.min(1, Math.max(0, (y - B) / W));
    }
    assert.ok(Math.abs(rampMean(ya, yb) - sum / n) < 1e-3, `${ya}..${yb}`);
  }
});

test('the storm lowers the haze layer and only lowers it; the cloud adds fog above its base, none below', () => {
  assert.equal(stormFogHeight(900, 0), 900);
  assert.equal(stormFogHeight(900, 1), STORM_FOG_HEIGHT);
  assert.equal(stormFogHeight(140, 1), 140); // (the valley fog's layer stays as low as it is)
  assert.equal(stormFogAmount(0.5, 2000, 10, 140, 1), 1 - Math.exp(-0.25)); // (in the valley: the haze alone)
  assert.ok(stormFogAmount(0.5, 2000, 900, 140, 1) > 0.95); // (a slope in the cloud)
  assert.equal(stormFogAmount(0.5, 2000, 900, 140, 0), 1 - Math.exp(-0.25));
});

test('most strikes fall in view, near enough to be seen; the others anywhere round', () => {
  const ahead = 1.2;
  let inView = 0;
  for (let i = 0; i < 1000; i++) {
    const u = [(i * 0.618) % 1, (i * 0.414) % 1, (i * 0.732) % 1];
    const s = strikeSpot(...u, ahead);
    if (s.inView) {
      inView++;
      assert.ok(Math.abs(s.angle - ahead) <= BOLT_VIEW_HALF + 1e-9);
      assert.ok(s.d >= BOLT_NEAR && s.d <= BOLT_FAR_IN_VIEW);
    } else assert.ok(s.d >= 500 && s.d <= 8000);
  }
  assert.ok(inView > 600 && inView < 800, String(inView));
});

test('the bolt comes from the cloud base, a few hundred metres at least; it shines ~0.6 s', () => {
  assert.equal(boltTop(0), STORM_CLOUD_BASE + 120);
  assert.equal(boltTop(1000), 1000 + BOLT_MIN);
  assert.equal(boltTop(-3000), -3000 + BOLT_MAX);
  assert.equal(boltGlow(-0.1), 0);
  assert.ok(boltGlow(0) >= 1);
  assert.ok(boltGlow(0.2) > 0.5); // (still bright between the flickers: several frames)
  assert.ok(boltGlow(0.4) > 0.3);
  assert.equal(boltGlow(1), 0);
});

test('the line of sight: blocked by a ridge between, free over a valley', () => {
  const ridge = (x) => (Math.abs(x - 500) < 50 ? 300 : 0);
  assert.equal(sightClear({ x: 0, y: 100, z: 0 }, { x: 1000, y: 100, z: 0 }, ridge), false);
  assert.equal(sightClear({ x: 0, y: 400, z: 0 }, { x: 1000, y: 400, z: 0 }, ridge), true);
});
