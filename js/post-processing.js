import * as THREE from 'three/webgpu';
import {
  Fn,
  uniform,
  float,
  vec2,
  vec3,
  vec4,
  dot,
  mix,
  min,
  max,
  pow,
  smoothstep,
  length,
  screenUV,
  screenSize
} from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { winter } from './season.js';
import { QUALITY } from './quality.js';
import { STORM_CONTRAST } from './storm-air.js';

// Scene-linear color grading and lens bloom, composed in the existing final render pass.

// Exposure and white balance belong to the camera, independently of the physical lighting: js/day-cycle.js has them per
// time of day. Keep exposure restrained; stronger bloom stays selective so midtones retain their contrast.
//
// In winter the sunlit snow fields fill much of the frame at several times middle gray: at the summer exposure they ride
// the tone mapper's shoulder into a flat white and spill bloom over everything, a milky veil. On a sunny winter day the camera
// stops down for the snow, keeps bloom to the true highlights (the bloom input is scaled by `bloomGate`, so lamps and
// neon still glow) and holds a little more contrast. Mixed in by season.js's `winter`; dusk and night keep
// their mood, so their factors stay at (nearly) neutral.

// AgX takes a bright colour towards white slowly and evenly: ACES burnt the light walls out in the sun and turned the shade blue-green. It is
// paler and darker in the middle, which FILM makes up for.
const FILM = { exposure: 1.4, contrast: 1.3, saturation: 1.33 };

function createPostProcessing(renderer, sceneColor, reflections, occlusion = null) {
  renderer.toneMapping = THREE.AgXToneMapping;
  // Exposure is applied before bloom so its threshold follows the image's exposed brightness.
  // RenderPipeline performs the tone mapping and the output color-space conversion exactly once, after this graph.
  renderer.toneMappingExposure = 1.0;

  const exposure = uniform(1.0);
  const contrast = uniform(1.0);
  const saturation = uniform(1.0);
  const balance = uniform(new THREE.Vector3(1, 1, 1));
  const winterExposure = uniform(1.0);
  const winterContrast = uniform(1.0);
  const winterSaturation = uniform(1.0);
  const winterBloomGate = uniform(1.0);
  const film = { exposure: uniform(FILM.exposure), contrast: uniform(FILM.contrast), saturation: uniform(FILM.saturation) };
  const seen = max(sceneColor.rgb.add(reflections.rgb), vec3(0)).mul(exposure).mul(mix(float(1), winterExposure, winter)).mul(balance);
  const exposed = occlusion ? occlusion.shade(seen) : seen;

  // Limit only bloom's peak radiance, scaling RGB together to retain neon and lamp colors.
  // The original HDR image keeps its full range for the tone mapper's highlight shoulder.
  const peak = max(max(seen.r, seen.g), seen.b);
  const bloomInput = vec4(seen.mul(float(8.0).div(max(peak, 8.0))).mul(mix(float(1), winterBloomGate, winter)), 1.0);
  const bloomPass = bloom(bloomInput, 0.24, 0.40, 1.20);
  bloomPass.smoothWidth.value = 0.30;
  bloomPass.setResolutionScale(QUALITY.bloomScale); // (half resolution; a quarter on the mobile profile, js/quality.js)

  const outputNode = Fn(() => {
    const color = exposed.add(bloomPass.rgb).toVar();
    const luma = dot(color, vec3(0.2126, 0.7152, 0.0722)).toVar();

    // Gentle cool shadow / warm highlight separation; multiply rather than lifting the black level.
    const shadows = mix(vec3(0.985, 1.0, 1.02), vec3(1), smoothstep(0.02, 0.60, luma));
    const highlights = mix(vec3(1), vec3(1.035, 1.005, 0.965), smoothstep(0.60, 3.0, luma));
    color.mulAssign(shadows.mul(highlights));

    // Contrast pivots around middle gray and scales RGB together, avoiding per-channel gamma shifts.
    color.mulAssign(pow(max(luma, 0.0001).div(0.18), contrast.mul(film.contrast).mul(mix(float(1), winterContrast, winter)).sub(1.0)));
    const gray = dot(color, vec3(0.2126, 0.7152, 0.0722));
    const chroma = max(max(color.r, color.g), color.b).sub(min(min(color.r, color.g), color.b));
    const vibrance = float(0.10).mul(float(1).sub(chroma.div(max(max(max(color.r, color.g), color.b), 0.0001))));
    // (in the deep shade the eye sees little colour: the sky's blue on dark asphalt came out as navy)
    const deep = mix(float(0.62), float(1), smoothstep(0.004, 0.09, gray));
    color.assign(max(mix(vec3(gray), color, saturation.mul(film.saturation).mul(deep).mul(mix(float(1), winterSaturation, winter)).add(vibrance)), vec3(0)));

    color.mulAssign(film.exposure);
    // Normalize by the corner radius so the lens falloff remains subtle in portrait and landscape.
    const aspect = screenSize.x.div(screenSize.y);
    const radius = length(screenUV.sub(0.5).mul(vec2(aspect, 1))).div(length(vec2(aspect, 1).mul(0.5)));
    const vignette = float(1).sub(smoothstep(0.35, 1.0, radius).mul(0.12));
    return vec4(color.mul(vignette), 1.0);
  })();

  // A moment of the day (js/day-cycle.js sampleDay): uniforms only, js/main.js steps this every few seconds; `wx` the
  // weather (js/weather.js): under a grey sky the colours go flatter and duller
  function applyLook(s, wx = null) {
    const o = wx ? wx.overcast : 0;
    exposure.value = s.exposure;
    contrast.value = s.contrast * (1 - 0.12 * o) * (1 + STORM_CONTRAST * (wx ? wx.storm : 0)); // (a storm's flat light: js/storm-air.js)
    saturation.value = s.saturation * (1 - 0.2 * o);
    balance.value.set(s.balanceR, s.balanceG, s.balanceB);
    bloomPass.strength.value = s.bloom;
    bloomPass.threshold.value = s.threshold;
    winterExposure.value = s.wExposure;
    winterContrast.value = s.wContrast;
    winterSaturation.value = s.wSaturation;
    winterBloomGate.value = s.wBloomGate;
  }

  // (screenExposure(): the exposure this chain gives the image, summer or winter; js/xr.js draws without the chain in
  // VR and sets the renderer's tone mapping exposure from it)
  const screenExposure = () => exposure.value * (1 + (winterExposure.value - 1) * winter.value) * film.exposure.value;
  return { film, outputNode, applyLook, exposure, screenExposure };
}

export { createPostProcessing };
