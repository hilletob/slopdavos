// js/rubble-stone.js — the look of a wall of rubble stone as it stands along the streets of Davos (photographs: the walls before the
// Grandhotel Belvédère): grey quarry stones of every shape fitted into one another, each its own shade, deep dark joints between them.
// Drawn by the material from the wall's own measures, for js/street-walls.js (with it the garden walls, js/survey-walls.js) and js/level-lots.js.
import { Fn, cameraPosition, float, floor, fract, hash, mix, mod, mx_noise_float, positionWorld, smoothstep, vec2, vec3 } from 'three/tsl';

const WIDE = 0.52, HIGH = 0.34; // (m) a stone, on average

/** The colour of a rubble wall at `u` m along it and `v` m up */
export const rubbleStone = Fn(([u, v]) => {
  // (the stones: every point belongs to the nearest of a lattice's shaken middles; the joint where two are as near)
  // (the lattice's numbers never under zero, where hash() gives one value for all: half the map lies lower than y = 0)
  const p = vec2(u.div(WIDE), v.div(HIGH)).toVar(), at = floor(p).toVar(), f = fract(p).toVar();
  const near = float(9).toVar(), next = float(9).toVar(), id = float(0).toVar();
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const c = at.add(vec2(i, j)), n = mod(c.x, 289).mul(127.1).add(mod(c.y, 289).mul(311.7)).toVar(), h = hash(n).toVar();
    const d = vec2(i, j).add(vec2(h, hash(n.add(71.3))).mul(0.8).add(0.1)).sub(f).length().toVar();
    next.assign(d.lessThan(near).select(near, next.min(d)));
    id.assign(d.lessThan(near).select(h, id));
    near.assign(near.min(d));
  }
  const far = smoothstep(18, 70, positionWorld.sub(cameraPosition).length());
  const joint = smoothstep(0.15, 0.04, next.sub(near)).mul(float(0.72).sub(far.mul(0.5)));
  const grain = mx_noise_float(vec3(u.mul(6), v.mul(6), id.mul(40))).mul(0.16).mul(float(1).sub(far));
  const shade = mix(float(0.66), float(1.3), id).sub(near.mul(near).mul(0.22)).add(grain);
  const tone = mix(vec3(0.27, 0.275, 0.275), vec3(0.32, 0.295, 0.25), smoothstep(0.55, 1, fract(id.mul(7.3))));
  return tone.mul(mix(shade, float(0.9), far.mul(0.45))).mul(float(1).sub(joint));
});
