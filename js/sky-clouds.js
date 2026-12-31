import * as THREE from 'three/webgpu';
import { cameraPosition, dot, exp, float, max, min, mix, smoothstep, texture, time, uniform, vec2, vec3 } from 'three/tsl';
import { QUALITY } from './quality.js';
import { cloudNoise } from './sky-noise.js';

// js/sky-clouds.js — the clouds of the sky (js/lighting.js lays them over the sky model's blue): fair-weather heaps in a layer some
// 1600 m over the valley, looked through in a few steps so that they have a flat dark base, lit flanks and round tops, and above them
// thin streaks of ice cloud. All from one repeating picture (js/sky-noise.js) instead of noise worked out for every pixel. They stand
// in the world, not at the camera: whoever drives or flies passes under them; the wind carries them on.

const BASE = 1600, THICK = 1100; // m over the valley's floor
const TILE = 15000, FIELD_TILE = 52000, ICE_TILE = 60000, ICE_HEIGHT = 7000; // m the picture spans
const WIND = [7.5, 4]; // m/s
const TO_SUN = 420; // m towards the sun for the shade of the cloud on itself
const BEND = 0.045; // (the layer bends down to the horizon: its farthest seen ~BASE / BEND away)

export function createClouds() {
  const size = QUALITY.mobile ? 256 : 384;
  const picture = new THREE.DataTexture(cloudNoise(size), size, size, THREE.RGBAFormat);
  picture.wrapS = picture.wrapT = THREE.RepeatWrapping;
  picture.magFilter = THREE.LinearFilter; picture.minFilter = THREE.LinearMipmapLinearFilter; picture.generateMipmaps = true;
  picture.name = 'CloudNoise'; picture.needsUpdate = true;

  const cover = uniform(0.3), ice = uniform(0.5), sunColour = uniform(new THREE.Color(1, 1, 1)), skyColour = uniform(new THREE.Color(0.5, 0.6, 0.8));
  const steps = QUALITY.mobile ? 1 : 8;

  /** `sky` (the blue, a vec3 node) with the clouds before it, looking along `dir`; `sun`: the direction to the sun */
  function over(sky, dir, sun) {
    const up = max(dir.y, 0), reach = float(1).div(up.add(BEND)), along = dir.xz.mul(reach);
    const at = cameraPosition.xz.add(vec2(...WIND).mul(time)), towards = max(dot(dir, sun), 0);

    // the ice clouds: a white veil in streaks, brighter round the sun
    const high = texture(picture, at.mul(0.4).add(along.mul(ICE_HEIGHT)).div(ICE_TILE)).a;
    const veil = smoothstep(0.5, 1.0, high).mul(ice).mul(smoothstep(0.02, 0.22, up)).mul(0.55);
    let colour = mix(sky, sunColour.mul(towards.pow(6).mul(0.35).add(0.62)).add(skyColour.mul(0.35)), veil);

    // (looked at flat, the steps through the layer would stand apart as slices one over the other: they stay close together)
    const deeper = dir.xz.div(up.add(0.24)).mul(THICK);
    // the heaps: gathered into banks with clear sky between them
    const low = at.add(along.mul(BASE));
    const bank = texture(picture, low.div(FIELD_TILE)).b, edge = float(1).sub(cover.mul(bank.mul(1.15).add(0.3))).toVar();
    const curls = texture(picture, low.div(TILE * 0.31)).g.sub(0.45).mul(0.16);
    const heapAt = (p) => texture(picture, p.div(TILE)).r;
    // (the shade: what stands between here and the sun, once for the whole look)
    const shade = max(heapAt(low.add(sun.xz.mul(TO_SUN))).sub(edge), 0).toVar();
    const glow = float(0.36).div(max(float(1.64).sub(towards.mul(1.6)), 0.04).pow(1.5)).min(2.5); // (a bright rim towards the sun)
    let through = float(1), light = vec3(0);
    for (let i = 0; i < steps; i++) {
      const h = steps === 1 ? 0.35 : i / (steps - 1);
      const here = heapAt(low.add(deeper.mul(h))).add(curls.mul(0.6 + h));
      // (the higher, the less of the heap is left: round tops over a flat base)
      const thick = max(here.sub(edge).sub(h * h * 0.24), 0);
      const solid = float(1).sub(exp(thick.mul(steps === 1 ? -16 : -60 / steps)));
      const lit = exp(shade.mul(-3.2).sub(thick.mul(2.2))).mul(0.42 + 0.58 * h);
      const part = sunColour.mul(lit.mul(0.98).add(glow.mul(exp(thick.mul(-14))).mul(0.16))).add(skyColour.mul(0.62 + 0.25 * h));
      light = light.add(part.mul(solid).mul(through)).toVar();
      through = through.mul(float(1).sub(solid)).toVar();
    }
    const clear = smoothstep(0.012, 0.13, up); // (the far ones dissolve in the haze)
    const taken = float(1).sub(through).mul(clear);
    colour = mix(colour, light.div(max(float(1).sub(through), 0.001)), taken);
    return { colour, taken: min(taken.add(veil.mul(0.4)), 1), bank, heap: heapAt(low.mul(0.45)) };
  }
  /** How much of what stands behind them (a star, the moon) shines through along `dir`: over()'s heaps and veil, without their light */
  function through(dir) {
    const up = max(dir.y, 0), along = dir.xz.div(up.add(BEND)), at = cameraPosition.xz.add(vec2(...WIND).mul(time)), low = at.add(along.mul(BASE));
    const veil = smoothstep(0.5, 1.0, texture(picture, at.mul(0.4).add(along.mul(ICE_HEIGHT)).div(ICE_TILE), 0).a).mul(ice).mul(smoothstep(0.02, 0.22, up)).mul(0.55);
    const edge = float(1).sub(cover.mul(texture(picture, low.div(FIELD_TILE), 0).b.mul(1.15).add(0.3))), curls = texture(picture, low.div(TILE * 0.31), 0).g.sub(0.45).mul(0.16);
    const deeper = dir.xz.div(up.add(0.24)).mul(THICK), looks = QUALITY.mobile ? 1 : 4;
    let thick = float(0);
    for (let i = 0; i < looks; i++) {
      const h = looks === 1 ? 0.35 : i / (looks - 1);
      thick = thick.add(max(texture(picture, low.add(deeper.mul(h)).div(TILE), 0).r.add(curls.mul(0.6 + h)).sub(edge).sub(h * h * 0.24), 0));
    }
    const heaps = float(1).sub(exp(thick.mul(looks === 1 ? -16 : -60 / looks))).mul(smoothstep(0.012, 0.13, up));
    return heaps.oneMinus().mul(veil.oneMinus());
  }
  return { over, through, cover, ice, sunColour, skyColour, picture };
}
