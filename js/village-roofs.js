import * as THREE from 'three/webgpu';
import { abs, attribute, float, floor, fract, hash, mix, smoothstep, step, uv, vec3 } from 'three/tsl';
import { QUALITY } from './quality.js';
import { snowyRoof } from './season.js';
import { fade, worldNoise } from './building-kit.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';

// The roofs of the villages outside Davos (js/village-data.js), each in the colour the aerial picture has it: one material for all of
// them, the colour from the vertices, the covering drawn from uv (metres along the eaves and up the slope) by its kind: courses of
// tiles or slates, standing seams of sheet, gravel, glass. On the phone the plain colour, and the snow in winter on both.

/** v of a roof: metres up the slope + this × (kind + 1); kinds 0 tiles and slates, 1 sheet, 2 gravel, 3 glass */
export const ROOF_KINDS = 4000;

export function surveyedRoof() {
  if (QUALITY.simpleMaterials) return SIMPLE_SKINS.colouredRoof(0.85);
  const base = attribute('color', 'vec3'), code = uv().y.add(ROOF_KINDS / 2), kind = floor(code.div(ROOF_KINDS)).sub(1);
  const U = uv().x, V = code.sub(floor(code.div(ROOF_KINDS)).mul(ROOF_KINDS)), fine = fade(14, 60), near = fade(50, 190);
  const is = (k) => step(k - 0.5, kind).mul(step(kind, k + 0.5)), weather = worldNoise(0.35), patch = worldNoise(0.09);
  // courses of 0.34 m, each plate 0.24 m wide, every second course half a plate aside; the plate's lower edge in shadow
  const row = V.div(0.34), r = floor(row), col = U.div(0.24).add(fract(r.mul(0.5))), c = floor(col), fr = fract(row), fc = fract(col);
  const plate = hash(c.mul(7.13).add(r.mul(131.7))), course = hash(r.mul(3.7));
  const gap = smoothstep(0.16, 0.0, fr).mul(0.55).max(smoothstep(0.42, 0.5, abs(fc.sub(0.5))).mul(0.35));
  const tiles = float(1).add(plate.sub(0.5).mul(0.34).mul(fine)).add(course.sub(0.5).mul(0.1).mul(near)).mul(float(1).sub(gap.mul(fine)));
  // sheets 0.55 m wide, their seams standing up
  const fs = abs(fract(U.div(0.55)).sub(0.5)), sheet = float(1).add(hash(floor(U.div(0.55))).sub(0.5).mul(0.08)).sub(smoothstep(0.44, 0.49, fs).mul(0.4).mul(near));
  const gravel = float(1).add(worldNoise(9).sub(0.5).mul(0.5).mul(fine));
  // glass: bars every 0.7 m along and 2 m up
  const bars = smoothstep(0.45, 0.48, abs(fract(U.div(0.7)).sub(0.5))).max(smoothstep(0.48, 0.49, abs(fract(V.div(2)).sub(0.5)))), glass = mix(float(0.8), float(1.25), bars.mul(near));
  const look = tiles.mul(is(0)).add(sheet.mul(is(1))).add(gravel.mul(is(2))).add(glass.mul(is(3)));
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.86, metalness: 0 });
  // (what years of rain leave: paler and greyer patches, darker under the ridge)
  const aged = mix(base, vec3(0.16, 0.16, 0.14), smoothstep(0.55, 0.95, patch).mul(0.3).mul(is(0))).mul(mix(float(0.86), float(1.12), weather));
  m.colorNode = snowyRoof(aged.mul(look), 1);
  m.roughnessNode = mix(float(0.88), float(0.45), is(1).mul(0.7).add(is(3)));
  return m;
}
