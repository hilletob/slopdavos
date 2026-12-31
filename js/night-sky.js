import * as THREE from 'three/webgpu';
import {
  Fn, attribute, cameraProjectionMatrix, cameraViewMatrix, exp, float, length, mix, mrt, mx_noise_float, positionGeometry,
  screenSize, sin, smoothstep, sqrt, time, uniform, varying, vec2, vec3, vec4
} from 'three/tsl';
import { BRIGHT_STARS, faintStars, siderealTime, skyMatrix, starVector } from './star-chart.js';
import { QUALITY } from './quality.js';

// js/night-sky.js
// The stars and the moon (js/lighting.js has the sky behind them): small squares at the end of the view, turned to the
// camera, two draws at night and none by day. The game's one moon is full and stands opposite the sun, where the night's
// light comes from (js/day-cycle.js). Not in the environment map: its few pixels would make spots of them.
const FAINT = 1500, FAINT_MOBILE = 700;
const MOON_RADIUS = 0.0105; // rad: over twice the real one's, as one remembers it over a ridge
const HALO = 7; // the halo's radius, in the moon's

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// A square's corner about a direction, on the far plane: `half` in clip space per w
function onTheSky(direction, half, reversed) {
  const clip = cameraProjectionMatrix.mul(vec4(cameraViewMatrix.mul(vec4(direction, 0)).xyz, 0)).toVar();
  clip.xy.addAssign(positionGeometry.xy.mul(2).mul(half).mul(clip.w));
  return vec4(clip.xy, reversed ? float(0) : clip.w, clip.w);
}

function skyMaterial() {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  if (QUALITY.ssr) m.mrtNode = mrt({ normal: vec4(0), metalRough: vec4(0) }); // (as js/tsl-materials.js _transparentEffectMRT)
  return m;
}

/** `through(dir)`: how much of the light from there the clouds let by (js/sky-clouds.js) */
export function createNightSky(scene, { reversed = false, through = () => float(1) } = {}) {
  const uTurn = uniform(new THREE.Matrix3()), uStars = uniform(0);
  const uMoon = uniform(new THREE.Vector3(0, 1, 0)), uMoonlight = uniform(0);

  const list = [...BRIGHT_STARS.map(([ra, dec, mag, tint]) => [...starVector(ra, dec), mag, tint]), ...faintStars(QUALITY.mobile ? FAINT_MOBILE : FAINT)];
  const at = new Float32Array(list.length * 4), look = new Float32Array(list.length * 4);
  list.forEach(([x, y, z, mag, tint], i) => {
    // (the eye's scale, not the light's: a star of the fifth magnitude is there, Sirius does not blind)
    const bright = Math.min(3.4, 2.1 * 10 ** (-0.2 * mag) + 0.1);
    at.set([x, y, z, bright], i * 4);
    look.set([1.9 + 1.5 * Math.min(1, Math.max(0, (2.6 - mag) / 3.5)), tint, (i * 2.399) % 6.283, 0], i * 4); // px, tint, phase
  });
  const starGeometry = new THREE.PlaneGeometry(1, 1);
  starGeometry.setAttribute('starAt', new THREE.InstancedBufferAttribute(at, 4));
  starGeometry.setAttribute('starLook', new THREE.InstancedBufferAttribute(look, 4));
  const starMaterial = skyMaterial();
  const a = attribute('starAt', 'vec4'), l = attribute('starLook', 'vec4');
  const direction = uTurn.mul(a.xyz);
  // (a size in pixels, of a screen 900 high)
  const px = l.x.mul(screenSize.y.div(900).max(1));
  starMaterial.vertexNode = Fn(() => onTheSky(direction, vec2(px.mul(2)).div(screenSize).mul(1.2), reversed))();
  // Low over the horizon the air takes them, and lets them flicker
  const low = varying(smoothstep(0.015, 0.3, direction.y)), shine = varying(a.w), tint = varying(l.y);
  const flicker = varying(sin(time.mul(l.z.add(4)).add(l.z.mul(5))).mul(mix(float(0.28), float(0.08), smoothstep(0.1, 0.8, direction.y))).add(1));
  const starColour = mix(mix(vec3(1), vec3(0.68, 0.8, 1), tint.negate().clamp(0, 1)), vec3(1, 0.74, 0.5), tint.clamp(0, 1));
  const from = length(varying(positionGeometry.xy)).mul(2);
  starMaterial.colorNode = starColour.mul(shine).mul(flicker).mul(low).mul(varying(through(direction))).mul(uStars).mul(exp(from.mul(from).mul(-4.5)));
  const stars = new THREE.Mesh(starGeometry, starMaterial);
  stars.name = 'Stars';
  stars.count = list.length;

  const moonMaterial = skyMaterial();
  const p = varying(positionGeometry.xy).mul(2 * HALO), r = length(p); // (in the moon's radii)
  const veiled = varying(through(uMoon));
  moonMaterial.vertexNode = Fn(() => onTheSky(uMoon, vec2(cameraProjectionMatrix.element(0).x, cameraProjectionMatrix.element(1).y).mul(MOON_RADIUS * HALO), reversed))();
  moonMaterial.colorNode = Fn(() => {
    // the seas: dark, soft-edged, mostly on one half; the limb hardly darker, as a full moon's is
    const seas = mx_noise_float(vec3(p.mul(1.25).add(vec2(3.1, 7.4)), 1.7)).mul(0.6).add(mx_noise_float(vec3(p.mul(2.9), 4.2)).mul(0.3)).add(p.x.mul(-0.12)).add(p.y.mul(0.12));
    const grain = mx_noise_float(vec3(p.mul(9), 9.1)).mul(0.07);
    const face = mix(float(1), float(0.52), smoothstep(0.02, 0.3, seas)).add(grain).mul(sqrt(float(1).sub(r.mul(r).min(1))).mul(0.2).add(0.8));
    const disc = smoothstep(1.04, 0.96, r);
    const halo = exp(r.sub(1).max(0).mul(-1.5)).mul(0.13).add(exp(r.sub(1).max(0).mul(-0.5)).mul(0.035)).mul(smoothstep(HALO, HALO * 0.6, r));
    // (behind a cloud its disc is gone, a glow of the halo stays in it)
    return vec3(1, 0.965, 0.89).mul(face).mul(disc).mul(1.25).mul(veiled).add(vec3(0.6, 0.72, 1).mul(halo).mul(veiled.mul(0.65).add(0.35))).mul(uMoonlight);
  })();
  const moon = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), moonMaterial);
  moon.name = 'Moon';

  const turned = [];
  const drawn = new Set(); // (visible until the loading screen's frame has compiled them)
  for (const m of [stars, moon]) {
    m.frustumCulled = false;
    m.renderOrder = -1; // (before what is transparent in front of them)
    m.userData.terrain = 'absolute';
    m.onBeforeRender = () => drawn.add(m);
    scene.add(m);
  }

  return {
    stars, moon,
    /** The stars and the moon to where they stand at `s.minute`: every frame, so that they wander and do not hop (js/lighting.js turnSky) */
    turn(s, w) {
      uMoon.value.set(-s.trueSunX, -s.trueSunY, -s.trueSunZ);
      if (uStars.value > 0) uTurn.value.fromArray(skyMatrix(siderealTime(s.minute, w), turned));
    },
    /** A moment of the day (js/day-cycle.js sampleDay), the season's blend, and how much of the sky the weather hides */
    apply(s, w, hidden = 0) {
      const clear = (1 - hidden) ** 2;
      uStars.value = smooth(-5, -12, s.height) * clear;
      uMoonlight.value = smooth(1, -6, s.height) * clear;
      stars.visible = !drawn.has(stars) || uStars.value > 0.003;
      moon.visible = !drawn.has(moon) || uMoonlight.value > 0.003;
    }
  };
}
