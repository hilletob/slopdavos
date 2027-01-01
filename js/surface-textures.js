import * as THREE from 'three/webgpu';
import { abs, cameraViewMatrix, clamp, cross, dot, float, mix, normalWorldGeometry, normalize, positionWorld, smoothstep, step, texture, vec2, vec3, vec4 } from 'three/tsl';
import { QUALITY } from './quality.js';

// js/surface-textures.js
// The grain of asphalt, plaster and wood, from photographed surfaces (assets/textures/, made by tools/build-surface-textures.mjs from Poly
// Haven's, CC0). They hold no colour, only how much lighter or darker than its surroundings a spot is and its relief: every house and
// street keeps the colour it was given. The desktop's only (js/quality.js `surfaceTextures`): on the phone the nodes are not there at all.
// The rock of the steep faces (js/swissimage.js rockFace) is the exception: the phone has it too, at half the size.

const on = QUALITY.surfaceTextures;
const FILES = on ? { asphalt: 'asphalt', plaster: 'plaster', wood: 'wood', rock: 'rock' } : { rock: 'rock-small' };
const maps = {};
for (const name in FILES) {
  // (a flat grey until loadSurfaces() is through, and for good where a picture is missing)
  const t = maps[name] = new THREE.Texture({ data: new Uint8Array([128, 128, 128, 255]), width: 1, height: 1 });
  t.name = `surface ${name}`; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.colorSpace = THREE.NoColorSpace; t.flipY = false;
}

/** The pictures, before anything is drawn with them (js/main.js): a recorded draw (js/static-draws.js) keeps the texture it was made with */
export async function loadSurfaces() {
  await Promise.all(Object.keys(maps).map(async (name) => {
    try {
      const answer = await fetch(new URL(`../assets/textures/${FILES[name]}.webp`, import.meta.url));
      if (!answer.ok) throw new Error(`HTTP ${answer.status}`);
      maps[name].image = await createImageBitmap(await answer.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    } catch (error) {
      console.warn(`[surfaces] ${name}: ${error.message}`);
      maps[name].image = new ImageData(new Uint8ClampedArray([128, 128, 128, 255]), 1, 1);
    }
    maps[name].needsUpdate = true;
  }));
}

/** The rock's picture (brightness, relief along and up), and how many metres of cliff it shows */
export const rockMap = maps.rock, ROCK_TILE = 8.14;

/** Two sizes of a picture together, one turned: alone, its tile showed along a street */
const twice = (map, p, size) => {
  const a = texture(map, p.div(size)), q = vec2(p.x.mul(0.8).sub(p.y.mul(0.6)), p.x.mul(0.6).add(p.y.mul(0.8))), b = texture(map, q.div(size * 1.73).add(0.37));
  return a.rgb.add(b.rgb).mul(0.5);
};

/** Asphalt at the world position `p` (vec2, x and z): what its colour is multiplied by, 1 in the mean; `k` how strongly */
export const asphaltGrain = (p, k = 1.9) => (on ? twice(maps.asphalt, p, 2.6).r.sub(0.5).mul(2 * k).add(1) : float(1));
/** Its relief laid over the view-space normal `n`; `k` how strongly (a node: 0 under a puddle) */
export const asphaltRelief = (n, p, k) => {
  if (!on) return n;
  const r = twice(maps.asphalt, p, 2.6).yz.sub(0.502).mul(3).mul(k);
  return normalize(n.add(cameraViewMatrix.mul(vec4(r.x, 0, r.y.negate(), 0)).xyz)); // (not transformDirection: it divides by the length, 0 under a puddle)
};

/**
 * Plaster or wood over a house's wall material (js/building-kit.js Builder.meshes): only where it is rough, so not on glass; wood where the
 * colour is a dark brown. What has a relief of its own, sees through or has no nodes stays as it is.
 */
export function grainyWall(m) {
  if (!on || QUALITY.simpleMaterials || !m?.isMeshStandardNodeMaterial || !m.colorNode || m.normalNode || m.transparent || m.alphaTest || m.alphaTestNode || m.opacityNode || m.userData.grainy) return m;
  m.userData.grainy = true;
  const colour = vec3(m.colorNode).toVar(), rough = float(m.roughnessNode ?? m.roughness);
  const n = normalWorldGeometry, flat = step(0.7, abs(n.y));
  // (along the wall and up it; over the plan on what lies flat)
  const along = normalize(mix(vec3(n.z, 0, n.x.negate()), vec3(1, 0, 0), flat)), up = cross(n, along);
  const at = mix(vec2(dot(positionWorld, along), positionWorld.y), positionWorld.xz, flat);
  const luma = dot(colour, vec3(0.2126, 0.7152, 0.0722));
  const wooden = smoothstep(1.6, 2.1, colour.r.div(colour.b.add(0.004))).mul(smoothstep(0.24, 0.16, luma));
  const plaster = texture(maps.plaster, at.div(2.4)).rgb, wood = texture(maps.wood, at.div(1.6)).rgb;
  const grain = mix(plaster, wood, wooden).toVar(), matt = smoothstep(0.5, 0.75, rough);
  m.colorNode = colour.mul(clamp(grain.r.sub(0.5).mul(matt).mul(mix(float(1.7), float(2.6), wooden)).add(1), 0.4, 1.6));
  const slope = grain.yz.sub(0.502).mul(matt).mul(mix(float(2.4), float(1.4), wooden));
  // (the sides of a window's opening look their own way: js/window-depth.js)
  const R = m.userData.reveal, facing = R ? normalize(mix(n, R.normal, R.mask)) : n;
  m.normalNode = normalize(cameraViewMatrix.transformDirection(facing.add(along.mul(slope.x)).add(up.mul(slope.y))));
  return m;
}
