// js/storm-air.js
// The air of a thunderstorm (js/lighting.js's aerial fog, by js/weather.js `storm`), as numbers: no three.js in here
// (tests/storm-air.test.mjs). From the air the storm's valley went one flat grey: the rain's haze filled the whole valley
// to the summits evenly, as bright as the horizon. Now:
//   - the rain's haze lies low: its layer thins out over STORM_FOG_HEIGHT (not the clear air's ~750 m), so that looking
//     down from 100-200 m the town keeps its contrast, while at street level the haze is as thick as before;
//   - above it hangs the cloud: from STORM_CLOUD_BASE up the air turns dense over STORM_CLOUD_RAMP metres (the slopes
//     and summits vanish into it, from the valley and from the air), its density STORM_CLOUD_DENSITY;
//   - the cloud's base is dark: the haze below the horizon and the sky overhead take less light (STORM_SHADE_*).

export const STORM_FOG_HEIGHT = 220; // metres: the rain's haze, e-folding height (the clear air's: lighting.js FOG_HEIGHT)
export const STORM_CLOUD_BASE = 560; // metres above the lake (~2120 m a.s.l.): the cloud's base
export const STORM_CLOUD_RAMP = 220; // metres over which the cloud thickens to full
export const STORM_CLOUD_DENSITY = 0.0045; // 1/m inside the cloud (the fog's tau: ~1 per 220 m)
export const STORM_SHADE_DOWN = 0.32; // how much darker the haze is looking down (under the cloud, in the rain)
export const STORM_SHADE_SKY = 0.55; // how much darker the sky is overhead (the cloud's base); half of it at the horizon
export const STORM_CONTRAST = 0.16; // the image's contrast this much up in a storm (flat light needs it)

/** ∫ ramp(y) dy from -∞, ramp(y) = 0 below b0, rising linearly to 1 at b0 + w, 1 above */
export function rampIntegral(y, b0, w) {
  if (y <= b0) return 0;
  if (y <= b0 + w) return ((y - b0) * (y - b0)) / (2 * w);
  return y - b0 - w / 2;
}

/** The mean of that ramp along a straight ray between heights ya and yb (the share of the ray inside the cloud) */
export function rampMean(ya, yb, b0 = STORM_CLOUD_BASE, w = STORM_CLOUD_RAMP) {
  if (Math.abs(yb - ya) < 1) return Math.min(1, Math.max(0, (ya - b0) / w));
  return (rampIntegral(yb, b0, w) - rampIntegral(ya, b0, w)) / (yb - ya);
}

/** The haze layer's height: the fog's (lighting.js, by the valley fog) going to the storm's as it storms */
export function stormFogHeight(height, storm) {
  return height + (Math.min(height, STORM_FOG_HEIGHT) - height) * storm;
}

/** The fog's amount along a ray (1 - exp(-tau²), as js/lighting.js), with the cloud's tau added */
export function stormFogAmount(hazeTau, dist, ya, yb, storm) {
  const tau = hazeTau + storm * STORM_CLOUD_DENSITY * dist * rampMean(ya, yb);
  return 1 - Math.exp(-tau * tau);
}

// --- The lightning's bolt (js/lightning.js) ----------------------------------------------------------------------------
// The flash lit the whole sky, but the bolt was rarely seen: most strikes fell 4-8 km off, a third behind or beside the
// view, came down behind the valley's ridges, and the bolt only shone with the flash's flickers (~50 ms bright, dimmed by
// the distance). Now most strikes come down in front, 0.7-3.5 km off, from the cloud's base; the bolt is lit by its own
// flickers, slower than the flash's, and not dimmed by the distance.
export const BOLT_IN_VIEW = 0.7; // the share of strikes placed in the view
export const BOLT_VIEW_HALF = 0.42; // radians either side of the view's heading (inside the narrowest field of view)
export const BOLT_NEAR = 700, BOLT_FAR_IN_VIEW = 3500; // metres
export const BOLT_MIN = 380, BOLT_MAX = 1500; // metres: the bolt's height at least / at most
export const BOLT_FLICKERS = [[0, 1], [0.08, 0.55], [0.17, 1], [0.36, 0.6]]; // [seconds after the strike, strength]
export const BOLT_DECAY = 9; // 1/s

/** Where a strike falls, from three random numbers 0..1 and the view's heading (atan2(x, z) of its forward):
 * { angle, d, inView } (the angle as the heading: x = sin, z = cos) */
export function strikeSpot(u1, u2, u3, ahead, near = 500, far = 8000) {
  if (u1 < BOLT_IN_VIEW) {
    return { angle: ahead + (u2 * 2 - 1) * BOLT_VIEW_HALF, d: BOLT_NEAR + u3 * (BOLT_FAR_IN_VIEW - BOLT_NEAR), inView: true };
  }
  const angle = u2 < 0.6 ? ahead + (u2 / 0.6 - 0.5) * 1.6 : ((u2 - 0.6) / 0.4) * Math.PI * 2;
  return { angle, d: near + Math.pow(u3, 0.8) * (far - near), inView: false };
}

/** The height the bolt comes down from, over ground at `ground` (lake-relative metres): out of the cloud's base, a few
 * hundred metres over the ground at least */
export function boltTop(ground) {
  return ground + Math.min(BOLT_MAX, Math.max(BOLT_MIN, STORM_CLOUD_BASE + 120 - ground));
}

/** The bolt's brightness `t` seconds after its strike (0 before and once it has faded): its own flickers */
export function boltGlow(t) {
  if (t < 0) return 0;
  let g = 0;
  for (const [at, a] of BOLT_FLICKERS) if (t >= at) g += a * Math.exp(-(t - at) * BOLT_DECAY);
  return g < 0.04 ? 0 : Math.min(1.4, g);
}

/** Whether the straight line from `a` to `b` ({ x, y, z }) passes over the ground (`ground(x, z)`), sampled at `steps`
 * points between them (the ends left out): a bolt's foot behind a ridge is placed again */
export function sightClear(a, b, ground, steps = 40) {
  for (let i = 1; i < steps; i++) {
    const t = i / steps, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
    if (a.y + (b.y - a.y) * t < ground(x, z)) return false;
  }
  return true;
}
