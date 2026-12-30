import { Fn, float, vec2, vec3, uniform, reference, screenUV, screenSize, projectionDepth, getViewPosition, max, mix, smoothstep, exp, abs, clamp, dot } from 'three/tsl';
import { ao } from 'three/addons/tsl/display/GTAONode.js';

// js/ambient-occlusion.js
// Where the sky's light does not reach: under cars and balconies, along kerbs and walls (the desktop's, js/quality.js `ao`). GTAO at half
// the resolution from the depth and normals the scene pass keeps for the reflections anyway (js/main.js), smoothed over its 5 x 5 pattern
// without crossing an edge, and laid over the finished picture: the standing town is drawn from recorded bundles (js/static-draws.js) and
// a depth pass of its own before it would draw everything twice.
//
// Over the finished picture it would darken the sun's light too, which it must not: the brighter a point, the less of it is taken. What
// lies far off is left to the haze.

const NEAR_RADIUS = 0.7, RADIUS_PER_M = 0.02, FAR_RADIUS = 5; // m: a hand's width beside a kerb needs less than a house 200 m away
const FADE = [140, 420]; // m from the camera: whole up to the first, none from the second on

/**
 * `scenePass`'s occlusion as a node: createAmbientOcclusion(...).shade(colour) gives the colour with it (linear, exposed).
 * `strength` (a uniform) 0 .. 1.
 */
export function createAmbientOcclusion({ depth, normal, camera }) {
  const near = reference('near', 'float', camera), far = reference('far', 'float', camera), inverse = uniform(camera.projectionMatrixInverse);
  const distance = (at) => getViewPosition(at, projectionDepth(depth.sample(at).r, near, far), inverse).z.negate();

  const pass = ao(depth, normal, camera);
  pass.resolutionScale = 0.5;
  pass.samples.value = 12;
  pass.radius = clamp(distance(screenUV).mul(RADIUS_PER_M).add(NEAR_RADIUS), NEAR_RADIUS, FAR_RADIUS);
  pass.thickness = pass.radius.mul(1.5);
  const occlusion = pass.getTextureNode(), strength = uniform(1);

  const shade = Fn(([colour]) => {
    const texel = vec2(2).div(screenSize), z = distance(screenUV).toVar();
    // (its noise repeats every 5 of its pixels: nine taps 1.67 apart, each between four of them, cover it once)
    let sum = float(0), weight = float(0);
    for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
      const at = screenUV.add(texel.mul(vec2(x * 1.67, y * 1.67)));
      const w = x || y ? exp(abs(distance(at).sub(z)).div(z.mul(0.015).add(0.04)).negate()) : float(1);
      sum = sum.add(occlusion.sample(at).r.mul(w)); weight = weight.add(w);
    }
    const open = sum.div(weight).toVar();
    const luma = dot(colour, vec3(0.2126, 0.7152, 0.0722));
    const share = strength.mul(smoothstep(FADE[1], FADE[0], z)).mul(mix(float(1), float(0.35), smoothstep(0.25, 1.4, luma)));
    // (light thrown back and forth in a corner: a light wall's is never black, and what comes back has the wall's colour)
    const lit = max(vec3(open), mix(vec3(open), vec3(1), clamp(colour, 0, 1).mul(0.35)));
    return colour.mul(mix(vec3(1), lit, share));
  });
  return { shade, strength, pass };
}
