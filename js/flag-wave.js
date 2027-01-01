// js/flag-wave.js
// The flags in the wind, all of them the same way: a wave that runs out from the pole to the free end, larger and faster the
// harder it blows (js/weather.js `wind`), in gusts, and on a still day the cloth sinks a little. The buildings' flags
// (js/building-kit.js Builder.decal with `fly`, Builder.fly), the events' (js/event-kit.js flag) and the missions' (waving).
//
// A cloth carries `aFly` on every vertex: x how far it swings (m from where it is held; the sign turns it with the face it is
// on, so that a flag's two faces stay together), y how far it sinks (m² from the pole). 0, 0: it is held there.

import * as THREE from 'three/webgpu';
import { abs, attribute, cos, float, materialReference, min, normalLocal, positionLocal, positionWorld, renderGroup, sin, uniform, vec3 } from 'three/tsl';

// (the phase is summed up here: were it time × speed, every change of the wind would make all flags jump)
const phase = uniform(0).setGroup(renderGroup), wind = uniform(0.25).setGroup(renderGroup);
/** The wind for whatever else moves in it (js/grass.js) */
export const flagWind = { phase, force: wind };
let clock = 0;
/** Once a frame: `blows` 0 calm … 1 a storm */
export function stepFlags(dt, blows = 0.25) {
  clock += dt;
  const gust = 0.8 + 0.3 * Math.sin(clock * 0.63) * Math.sin(clock * 0.27 + 1) + 0.12 * Math.sin(clock * 1.9);
  wind.value += (Math.max(0.04, Math.min(1.1, blows * gust)) - wind.value) * Math.min(1, dt * 1.5);
  phase.value = (phase.value + dt * (2.6 + 6.5 * wind.value)) % (Math.PI * 200);
}
/** (for the tests) */
export const flagState = () => ({ phase: phase.value, wind: wind.value });

// (from flag to flag a little apart; within one it hardly matters)
const running = (d) => d.mul(4.4).sub(phase).add(positionWorld.x.mul(0.31)).add(positionWorld.z.mul(0.23));
/** The vertex's offset (for a positionNode: positionLocal.add(flagOffset())) */
export function flagOffset(fly = attribute('aFly', 'vec2')) {
  const d = abs(fly.x), p = running(d);
  const swing = sin(p).add(sin(p.mul(1.5).add(1.3)).mul(0.35)).mul(wind.mul(0.28).add(0.06));
  return normalLocal.mul(fly.x.mul(swing)).sub(vec3(0, 1, 0).mul(fly.y.mul(float(0.16).sub(wind.mul(0.2)).max(0))));
}
/** The folds' light and shade (× the colour): a cloth in the sun is not one flat patch */
export const flagShade = (fly = attribute('aFly', 'vec2')) => cos(running(abs(fly.x))).mul(min(abs(fly.x), 1)).mul(wind.mul(0.3).add(0.07)).add(1);

const nodes = new Map(); // (out of an atlas or not: one graph each, the atlas read from the material being drawn; js/landmark-buildings.js SIMPLE_SKINS)
function flagNodes(atlas) {
  if (!nodes.has(atlas)) {
    const t = atlas && materialReference('atlas', 'texture');
    nodes.set(atlas, { colorNode: t ? t.rgb.mul(flagShade()) : vec3(1).mul(flagShade()), positionNode: positionLocal.add(flagOffset()), ...(t && { opacityNode: t.a }) });
  }
  return nodes.get(atlas);
}
/** The material of flags out of an atlas `map`; without one by the vertex colours */
export function flagMaterial(map = null, { roughness = 0.8, side = THREE.FrontSide } = {}) {
  const m = new THREE.MeshStandardNodeMaterial({ roughness, metalness: 0, side });
  m.vertexColors = !map;
  if (map) { m.atlas = map; m.alphaTest = 0.5; }
  Object.assign(m, flagNodes(!!map));
  return m;
}

/** `aFly` of a cloth held at `pole` 0 … 1 of its width w (from 0) or, `hang`, along its top: at s (from the pole), t (from below), 0 … 1 */
export function flyAt(s, t, w, h, { hang = false, side = 1 } = {}) {
  return hang ? [side * (1 - t) * h * 0.4, 0] : [side * s * w, (s * w) ** 2];
}

/**
 * A mission's flag: the geometry gets its `aFly` (`from`: the x at which it is held, it flies to +x), the material (a node
 * material) moves it. Returns the geometry.
 */
export function waving(geometry, material, from = 0) {
  const p = geometry.attributes.position, a = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const d = Math.max(0, p.getX(i) - from); a[i * 2] = d; a[i * 2 + 1] = d * d; }
  geometry.setAttribute('aFly', new THREE.BufferAttribute(a, 2));
  if (material) material.positionNode = positionLocal.add(flagOffset());
  return geometry;
}
