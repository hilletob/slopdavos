import * as THREE from 'three/webgpu';
import { groundHeight, tunnelFloor } from './terrain.js';

// The presets' haze was tuned for New York's harbour air; over the Swiss plateau the Alps stand out 50-80 km away on a
// clear day, so the aerial haze (which thins with altitude, see createAerialFogNode) is much lighter.
const HAZE = 0.3;
import {
  Fn,
  float,
  vec3,
  vec4,
  uniform,
  renderGroup,
  mix,
  fog,
  pmremTexture,
  positionWorld,
  cameraPosition,
  length,
  normalize,
  max,
  min,
  exp,
  abs,
  select,
  smoothstep,
  step
} from 'three/tsl';
import { SkyMesh } from 'three/addons/objects/SkyMesh.js';
import { SunLight } from 'three/addons/lights/SunLight.js';
import { SharedSunLightNode, steadyShadow } from './sun-shadow.js';
import { cityUniforms } from './tsl-materials.js';
import { winter } from './season.js';
import { QUALITY } from './quality.js';
import { TIME_PRESETS, createSample, sampleDay, sampleSun, aimLight, MOON_BELOW, presetMinute } from './day-cycle.js';
import { createNightSky } from './night-sky.js';
import { createClouds } from './sky-clouds.js';
import { STORM_CLOUD_BASE, STORM_CLOUD_DENSITY, STORM_CLOUD_RAMP, STORM_SHADE_DOWN, STORM_SHADE_SKY, stormFogHeight } from './storm-air.js';

// js/lighting.js
// Physically-Based Atmospheric Sky (Preetham SkyMesh + the clouds of js/sky-clouds.js),
// Live PMREMGenerator IBL Cubemap, Three.js r186 SunLight (2-Cascade CSM),
// and Occlusion-Aware Urban Canyon Global Illumination for Three.js r186 WebGPURenderer

// The shadow passes draw every caster with one shared override material, onto which the renderer copies each caster's
// alphaTest. Material's alphaTest setter bumps the material version whenever the value crosses 0, so every
// leaf-card / opaque alternation in the render list (a few per frame) left every later render object of the pass with a
// stale version, and three.js then rehashed the override material's whole borrowed node graph (customProgramCacheKey is
// never cached for an override material) for nearly every shadow draw: ~65 ms of JS per frame. Each caster has its own
// render object, built with its own alphaTest (still part of the cache key, as an enumerable own property), so the
// bump is not needed to keep their pipelines apart.
function stabiliseShadowPassMaterial(scene) {
  const previous = scene.onBeforeRender;
  scene.onBeforeRender = function (renderer, scn, camera, target) {
    previous.call(this, renderer, scn, camera, target);
    const mat = scn.overrideMaterial;
    if (!mat || mat.isShadowPassMaterial !== true || Object.prototype.hasOwnProperty.call(mat, 'alphaTest')) return;
    Object.defineProperty(mat, 'alphaTest', {
      get() { return this._alphaTest; },
      set(value) { this._alphaTest = value; },
      enumerable: true,
      configurable: true
    });
  };
}

/** Whether a caster's shadow shows holes its material cuts (or a tint of its own): only then does the shadow need its colour */
export const cutsShadow = (m) => m.alphaTest > 0 || !!(m.alphaMap || m.maskNode || m.maskShadowNode || m.castShadowNode);
// In a shadow map three.js evaluates a caster's whole colour for the sake of its alpha, opaque or not: every house wall's
// noise, boards and window grid, a shader for each material (349 of them, ~4 s of the loading) and their fragments every
// frame, for a constant 1. What cuts nothing draws with the shadow material's own black instead, all with one shader.
function plainShadows(renderer) {
  const original = renderer?._getShadowNodes;
  if (!original) return;
  const plain = new WeakMap();
  renderer._getShadowNodes = function (material) {
    const nodes = original.call(this, material);
    if (!nodes.colorNode || cutsShadow(material)) return nodes;
    let own = plain.get(nodes);
    if (!own) plain.set(nodes, (own = { ...nodes, colorNode: null }));
    return own;
  };
}

// A sunny winter day in the Alps: cold, dry air after a snowfall, the Tinzenhorn sharp 15 km away under a deep blue
// sky. Summer's turbidity and haze (warm, moist air) made the snowy valley read milky, the white haze over white snow.
// Mixed in by season.js's `winter` (js/day-cycle.js has the values, w*): `wHaze` scales the aerial perspective's density;
// the sky's Preetham parameters go towards a low-turbidity, low-Mie atmosphere with fewer clouds. Dusk and night keep
// (most of) their mood.

// The environment map (baked from the sky, bakeEnvironmentMap: six faces and their blur) only follows the sky when it has
// visibly moved on, and not more often than this. The fog samples it too.
const MIN_BAKE_MS = 8000;
const BAKE_SUN_COS = Math.cos(4 * Math.PI / 180);
// Where the sky's radiance leaves off rising in a straight line, and where it ends
const SKY_KNEE = 1.0, SKY_TOP = 2.4;
const SKY_DEEP = vec3(0.76, 0.9, 1.08); // (overhead the mountain sky is a deeper blue than the model's)
const CLOUDS_FULL = 2.5, CLOUD_LIGHT = 1.35, CLOUD_SHADE = 0.86; // the direct light at which the clouds stand in full light; their lit and their shaded side
const GLINT_FULL = 2.5; // the direct light at which glints reach full strength
// In a bore (the camera under the mountain) neither sun nor sky reach anyone: the fill light takes the lamps' colour (the
// lining itself is lit by its own shader, js/tunnels.js), or the cars are black silhouettes against it at night. Metres of
// mountain above the floor that make it a bore, not an open cut; how fast the light changes, per second.
const BORE_COVER = 6, BORE_RATE = 2.5;
const BORE_SKY = new THREE.Color().setRGB(1.0, 0.62, 0.3), BORE_GROUND = new THREE.Color().setRGB(0.6, 0.38, 0.2);
const BORE_FILL = 2.2, BORE_ENV = 0.08;
// The weather (js/weather.js): how much of the direct light an overcast sky takes, the grey its fill turns to, how much
// thicker the haze gets under cloud and in the valley fog, and the height the fog's layer thins out over (the clear air's
// is FOG_HEIGHT: from up the mountains the fog lies below like a sea)
const OVERCAST_DIRECT = 0.82, OVERCAST_FILL = 0.3;
const OVERCAST_SKY = new THREE.Color().setRGB(0.6, 0.63, 0.68, THREE.SRGBColorSpace);
const OVERCAST_HAZE = 2.5, FOG_HAZE = 160;
const FOG_HEIGHT = 900, VALLEY_FOG_HEIGHT = 140;
const BAKE_WEATHER = 0.08;
const STORM_DARK = 0.45; // (a thunderstorm's sky and fill: this much darker than rain's)
const FLASH_FILL = 2.4, FLASH_ENV = 0.7; // a lightning's flash at its brightest: added to the fill and the environment
const OVERCAST_SKY_MAX = 0.42; // (the grey's brightness at most: no bright patch where the sun is)

class LightingSystem {
  constructor(scene, renderer = null) {
    this.scene = scene;
    this.renderer = renderer;
    this.activePresetId = 'golden';
    plainShadows(renderer);

    // Assign SunLight its node implementation for WebGPURenderer (Light.registerNode since r187; r186 used the library)
    if (SunLight.registerNode) {
      SunLight.registerNode(SharedSunLightNode);
    } else if (renderer && renderer.library) {
      renderer.library.addLight(SharedSunLightNode, SunLight);
    }

    this.scene.fog = new THREE.FogExp2(0xdcc5ae, 0.00024);
    // Leave scene.background = null because SkyMesh renders the 360° sky dome, and setting
    // a THREE.Color on scene.background sets forceClear=true in WebGPURenderer's Background.update,
    // which would otherwise clear Cascade 0 when rendering Cascade 1 in SunShadowNode!
    this.scene.background = null;

    // Physical Preetham SkyMesh (from three/addons/objects/SkyMesh.js), its clouds js/sky-clouds.js. Its unit box must contain
    // the camera wherever it flies over the 1:1 harbour (Manhattan alone is 13.6 km long; it renders at the far plane
    // whatever its size)
    this.sky = new SkyMesh();
    this.sky.scale.setScalar(200000);
    this.sky.turbidity.value = 8.0;
    this.sky.rayleigh.value = 2.8;
    this.sky.mieCoefficient.value = 0.008;
    this.sky.mieDirectionalG.value = 0.88;
    this.sky.cloudCoverage.value = 0; // (the model's own thin clouds stay off: js/sky-clouds.js)
    this.clouds = createClouds();

    // Calibrate SkyMesh raw radiance (EE=1000 * 0.04) into standard exposure=1.0 HDR range
    this.uSkyExposure = uniform(0.148);
    this.uNightFactor = uniform(0.0);
    this.uTwilightBlue = uniform(0.0);
    // (a moonlit night's: deep blue overhead, paler towards the horizon, and there a breath of the valley's own lamps. The
    // haze takes its colour from the horizon's, so the ranges stand one behind the other at night too)
    this.uNightSkyColor = uniform(new THREE.Color().setRGB(0.0052, 0.0105, 0.027));
    this.uNightHorizon = uniform(new THREE.Color().setRGB(0.026, 0.038, 0.066));
    // The weather's grey (js/weather.js `overcast`): the model's clouds never close the sky, so a grey sky is the model's
    // brightness without its blue and without the glow round the sun, a little darker overhead than at the horizon
    this.uOvercast = uniform(0.0);
    this.uFlash = uniform(0.0); // a lightning's flash (js/lightning.js setFlash)
    this.uStorm = uniform(0.0).setGroup(renderGroup); // a thunderstorm (js/weather.js `storm`): the cloud's dark base and its layer (js/storm-air.js)
    const rawSkyNode = this.sky.material.colorNode;
    this.sky.material.colorNode = Fn(() => {
      const raw = rawSkyNode;
      const dir = normalize(positionWorld.sub(cameraPosition)).toVar(), up = dir.y;
      const dayCol = raw.rgb.mul(this.uSkyExposure).add(vec3(0.01, 0.028, 0.10).mul(this.uTwilightBlue).mul(smoothstep(0.02, 0.4, up))).toVar();
      // The sky round the sun and the disc, without limit in the model, end in a soft shoulder (scaled together, so that
      // they keep their colour): a bright glow and a small bloom, not a white wall over half the view
      const peak = max(max(dayCol.r, dayCol.g), dayCol.b).toVar();
      const limited = float(SKY_KNEE).add(float(SKY_TOP - SKY_KNEE).mul(float(1).sub(exp(peak.sub(SKY_KNEE).div(SKY_TOP - SKY_KNEE).negate())))).div(peak);
      const blue = dayCol.mul(select(peak.greaterThan(SKY_KNEE), limited, float(1))).mul(mix(vec3(1), SKY_DEEP, smoothstep(0.0, 0.65, up))).toVar();
      const clouds = this.clouds.over(blue, dir, normalize(this.sky.sunPosition));
      const shaped = mix(blue, clouds.colour, step(0, up)).toVar();
      // (the closed grey sky keeps the model's brightness, in broad darker and lighter folds)
      const folds = clouds.heap.sub(0.5).mul(0.2).add(clouds.bank.sub(0.5).mul(0.16)).mul(smoothstep(0.03, 0.3, up)).add(1);
      const luma = blue.r.mul(0.2126).add(blue.g.mul(0.7152)).add(blue.b.mul(0.0722));
      // (in a storm the cloud's base overhead is dark, the horizon lighter, where the light comes in under it)
      const stormShade = float(1).sub(this.uStorm.mul(STORM_SHADE_SKY).mul(smoothstep(-0.05, 0.6, up).mul(0.5).add(0.5)));
      const grey = vec3(0.93, 0.95, 1.0).mul(min(luma, OVERCAST_SKY_MAX)).mul(float(1).sub(max(up, 0).mul(0.2))).mul(stormShade).mul(folds);
      const night = mix(this.uNightHorizon, this.uNightSkyColor, smoothstep(-0.02, 0.62, up).pow(0.6)).mul(this.uOvercast.mul(-0.35).add(1));
      const finalSky = mix(mix(shaped, grey, this.uOvercast.mul(0.92)), night, this.uNightFactor);
      return vec4(finalSky.add(vec3(0.55, 0.6, 0.8).mul(this.uFlash)), float(1.0));
    })();

    // In reversedDepthBuffer mode ([1..0]), camera.far is z = 0.0 (whereas SkyMesh defaults to z = w)
    if (renderer && renderer.reversedDepthBuffer) {
      const rawSkyVertexNode = this.sky.material.vertexNode;
      this.sky.material.vertexNode = Fn(() => {
        const pos = rawSkyVertexNode.toVar();
        pos.z.assign(0.0);
        return pos;
      })();
    }

    this.scene.add(this.sky);
    this.nightSky = createNightSky(this.scene, { reversed: !!renderer?.reversedDepthBuffer, through: this.clouds.through });

    // Reusable PMREMGenerator & offscreen envScene (mirrors webgpu_generator_city.html)
    this.pmremGenerator = renderer ? new THREE.PMREMGenerator(renderer) : null;
    this.envScene = new THREE.Scene();
    this.envRenderTarget = null;

    // Three.js r186 SunLight with automatic 2-Cascade Shadow Map (SunLightShadow + SunShadowNode)
    // Shines from its position vector toward the origin (no .target needed)
    this.sunLight = new SunLight(0xffca92, 5.8);
    this.sunLight.position.set(0, 1, 0);
    this.sunLight.castShadow = QUALITY.shadows;
    // 3072x3072 per cascade = 6144x3072 2-cascade shadow atlas (an 8192x4096 one cost ~20% fps and caused hitches),
    // 2048 where the device allows less. The near cascade spans ~0.35-55 m of the view at street level (see update)
    const maxTex = (renderer && renderer.backend && renderer.backend.device && renderer.backend.device.limits.maxTextureDimension2D) || 4096;
    // (the mobile profile, js/quality.js, draws none; re-enabled for testing, 1024 per cascade over a shorter range:
    // 16 MB instead of 144 MB)
    const tile = QUALITY.shadowMapSize || (maxTex >= 6144 ? 3072 : 2048);
    this.sunLight.shadow.mapSize.set(tile, tile);
    this.sunLight.shadow.camera.near = 0.5;
    this.sunLight.shadow.camera.far = 200;
    // Suppress shadow acne along the surface normal in world units
    // so short casters like cars, curbs, tree trunks, and pedestrians keep crisp contact shadows
    this.sunLight.shadow.normalBias = 0.05;
    steadyShadow(this.sunLight.shadow);
    this.scene.add(this.sunLight);
    stabiliseShadowPassMaterial(this.scene);

    // Subtle Hemisphere Sky + Warm Terracotta/Limestone Ground Bounce Fill
    // (Kept intentionally lower than sunLight so urban canyon shadows remain deep and crisp)
    this.hemiLight = new THREE.HemisphereLight(0x9abbe6, 0xc88a62, 1.05);
    this.hemiLight.position.set(0, 300, 0);
    this.scene.add(this.hemiLight);

    this.sunDisc = 1;
    this.flash = 0;
    this.bore = 0; // 0 outside .. 1 in a bore
    this.boreAt = 0;
    this.hemiSky = new THREE.Color();
    this.hemiGround = new THREE.Color();
    this.direct = 0;
    this.fill = 0;
    this.env = 0;
    this.sample = createSample();
    this.baked = { at: -Infinity, x: 0, y: 0, z: 0, night: -1, exposure: -1, turbidity: -1, w: -1, overcast: -1, fog: -1, storm: -1 };
    this.bakes = 0;
    this.applyPreset('golden');

    // Sky-matched aerial perspective (replaces the flat FogExp2 colour): distant surfaces fade into the baked sky
    // radiance just above the horizon in their view direction (sun glow included), through an exponential haze layer
    // so helicopter / observatory views stay clearer than the horizon.
    // (every uniform of it, `winter` and uStorm too, in the uniforms a whole render shares: an object's own are refreshed
    // only when its material or a light on it changes, so what is unlit and has no nodes of its own, the railway's
    // overhead wires, kept the haze of the weather it was first drawn in and stood black in the fog)
    this.uFogDensity = uniform(TIME_PRESETS.golden.fogDensity * HAZE).setGroup(renderGroup);
    this.uWinterHaze = uniform(TIME_PRESETS.golden.wHaze).setGroup(renderGroup);
    this.uFogHeight = uniform(FOG_HEIGHT).setGroup(renderGroup);
    if (this.envRenderTarget) this.scene.fogNode = this.createAerialFogNode();
  }

  createAerialFogNode() {
    const toFrag = positionWorld.sub(cameraPosition);
    const dist = length(toFrag);
    const dir = toFrag.div(max(dist, 0.001));
    const horizonDir = normalize(vec3(dir.x, max(dir.y, 0.015), dir.z));
    const skyColor = pmremTexture(this.envRenderTarget.texture, horizonDir, float(0.3)).rgb;
    // Mean haze density exp(-y / H) along the ray between the fragment and the camera
    const H = this.uFogHeight;
    const ya = max(positionWorld.y, 0.0);
    const yb = max(cameraPosition.y, 0.0);
    const dy = yb.sub(ya);
    const ea = exp(ya.div(H).negate());
    const eb = exp(yb.div(H).negate());
    const meanDensity = select(abs(dy).greaterThan(1.0), ea.sub(eb).mul(H).div(dy), ea);
    const haze = this.uFogDensity.mul(mix(float(1), this.uWinterHaze, winter)).mul(dist).mul(meanDensity);
    // A thunderstorm's cloud above the rain (js/storm-air.js rampMean: the share of the ray above its base), and the
    // haze darker looking down, in the rain under the cloud
    const b0 = float(STORM_CLOUD_BASE), w = float(STORM_CLOUD_RAMP);
    const ramp = (y) => select(y.lessThan(b0), float(0), select(y.lessThan(b0.add(w)), y.sub(b0).mul(y.sub(b0)).div(w.mul(2)), y.sub(b0).sub(w.mul(0.5))));
    const ra = positionWorld.y, rb = cameraPosition.y, rdy = rb.sub(ra);
    const inCloud = select(abs(rdy).greaterThan(1.0), ramp(rb).sub(ramp(ra)).div(rdy), ra.sub(b0).div(w).clamp(0, 1));
    const tau = haze.add(this.uStorm.mul(STORM_CLOUD_DENSITY).mul(dist).mul(inCloud));
    const shade = float(1).sub(this.uStorm.mul(STORM_SHADE_DOWN).mul(smoothstep(0.0, -0.35, dir.y)));
    // (what is drawn additively only loses its own light on the way: the ground behind it has the haze's already, and with
    // it once more the missions' columns of light stood in the fog as white bars, the farther the whiter)
    const veil = Fn((builder) => (builder.material?.blending === THREE.AdditiveBlending ? vec3(0) : skyColor.mul(shade)));
    const share = Fn((builder) => float(builder.material?.hazeNode ?? 1)); // (how much of it a material takes: js/tunnels.js)
    return fog(veil(), float(1.0).sub(exp(tau.mul(tau).negate())).mul(share()));
  }

  bakeEnvironmentMap() {
    if (!this.pmremGenerator) return;
    // Bake physical SkyMesh (without solar disc) into scene.environment for realistic canyon IBL.
    // Reuses a single RenderTarget so texture identity never changes.
    this.sky.showSunDisc.value = 0;
    this.envScene.add(this.sky);
    // The cube faces take the sky's colour alone: a scene MRT left on the renderer (the shader precompile, js/main.js,
    // keeps the scene pass's output/normal/metalRough set across its awaits, and a mission start or clock change can
    // bake in between) names none of the cube target's textures, and the sky's fragment shader would write an
    // output struct without members (WGSL: "structures must have at least one member", an invalid pipeline).
    const mrt = this.renderer.getMRT();
    this.renderer.setMRT(null);
    try {
      this.envRenderTarget = this.pmremGenerator.fromScene(this.envScene, 0, 0.1, 100, {
        renderTarget: this.envRenderTarget
      });
    } finally {
      this.renderer.setMRT(mrt);
    }
    this.scene.environment = this.envRenderTarget.texture;
    this.sky.showSunDisc.value = this.sunDisc;
    this.scene.add(this.sky);
  }

  /** The light of a named time of day, at once (the constructor; the game goes by applySample) */
  applyPreset(presetId) {
    const minute = presetMinute(presetId, winter.value) ?? presetMinute('golden', winter.value);
    this.applySample(sampleDay(minute, winter.value, this.sample), winter.value, true);
  }

  /**
   * The light of a moment of the day (js/day-cycle.js sampleDay), `w` the season's blend. js/main.js steps this every few
   * seconds: only uniforms change, so nothing recompiles; `bake` forces the environment map, which otherwise follows when
   * the sky has moved on far enough. `wx`: the weather (js/weather.js sample; none: fair, as before there was weather).
   */
  applySample(s, w, bake = false, wx = null) {
    this.activePresetId = s.presetId;
    const o = wx ? wx.overcast : 0, f = wx ? wx.fog : 0, st = wx ? wx.storm : 0;

    this.sunLight.color.setRGB(s.lightColorR, s.lightColorG, s.lightColorB, THREE.SRGBColorSpace);
    this.direct = s.sunIntensity * (1 - OVERCAST_DIRECT * o) * (1 - 0.5 * st);

    this.hemiSky.setRGB(s.hemiSkyR, s.hemiSkyG, s.hemiSkyB, THREE.SRGBColorSpace).lerp(OVERCAST_SKY, 0.75 * o);
    this.hemiGround.setRGB(s.hemiGroundR, s.hemiGroundG, s.hemiGroundB, THREE.SRGBColorSpace);
    this.fill = s.hemiIntensity * (1 + OVERCAST_FILL * o) * (1 - STORM_DARK * st);
    this.env = s.envIntensity;
    this.applyBore();

    this.scene.fog.color.setRGB(s.fogColorR, s.fogColorG, s.fogColorB, THREE.SRGBColorSpace);
    this.scene.fog.density = s.fogDensity;
    if (this.uFogDensity) this.uFogDensity.value = s.fogDensity * HAZE * (1 + OVERCAST_HAZE * o + FOG_HAZE * f);
    if (this.uFogHeight) this.uFogHeight.value = stormFogHeight(FOG_HEIGHT + (VALLEY_FOG_HEIGHT - FOG_HEIGHT) * f, st);
    this.uStorm.value = st;
    if (this.uWinterHaze) this.uWinterHaze.value = s.wHaze;

    // The physical Preetham SkyMesh, its air between the summer's and the winter's by the season's blend
    const sky = this.sky;
    sky.turbidity.value = s.turbidity + (s.wTurbidity - s.turbidity) * w + 3 * o;
    sky.rayleigh.value = s.rayleigh + (s.wRayleigh - s.rayleigh) * w;
    sky.mieCoefficient.value = (s.mieCoefficient + (s.wMieCoefficient - s.mieCoefficient) * w) * s.skyMie;
    const cover = s.cloudCoverage + (s.wCloudCoverage - s.cloudCoverage) * w;
    const { clouds } = this;
    clouds.cover.value = wx ? Math.min(1, Math.max(0.04, cover + wx.cloud - 0.4)) + Math.max(0, o - 0.5) * 3 : cover; // (a grey day's closes)
    clouds.ice.value = 0.7 - 0.5 * w * (1 - o);
    clouds.sunColour.value.copy(this.sunLight.color).multiplyScalar(Math.min(1, s.sunIntensity / CLOUDS_FULL) * CLOUD_LIGHT * (1 - 0.4 * o));
    clouds.skyColour.value.copy(this.hemiSky).multiplyScalar(Math.min(1, s.sunIntensity / CLOUDS_FULL) * CLOUD_SHADE);
    sky.mieDirectionalG.value = s.mieDirectionalG;
    const veiled = Math.min(1, Math.max(0, (o - 0.4) / 0.5));
    this.sunDisc = s.sunDisc * (1 - veiled * veiled * (3 - 2 * veiled));
    sky.showSunDisc.value = this.sunDisc;
    this.uSkyExposure.value = s.skyExposure * (1 - 0.3 * o) * (1 - STORM_DARK * st);
    this.uOvercast.value = o;
    this.uNightFactor.value = s.nightFactor;
    this.uTwilightBlue.value = s.twilightBlue;
    this.nightSky.apply(s, w, Math.min(1, o + f * 0.9 + st));
    this.moonlit = !(s.height > MOON_BELOW); // (with its strength and colour, above)
    this.turnSky(s.minute, w, 0);

    // (the glints on glass and paint: as strong as the light they mirror, none in the gap between sun and moon)
    cityUniforms.uSunColor.value.setRGB(s.lightColorR, s.lightColorG, s.lightColorB, THREE.SRGBColorSpace).multiplyScalar(Math.min(1, s.sunIntensity / GLINT_FULL) * (1 - o));
    cityUniforms.uSkyTopColor.value.setRGB(s.skyTopR, s.skyTopG, s.skyTopB, THREE.SRGBColorSpace);
    cityUniforms.uSkyHorizonColor.value.setRGB(s.skyHorizonR, s.skyHorizonG, s.skyHorizonB, THREE.SRGBColorSpace);
    cityUniforms.uInteriorGlow.value = s.interiorGlow;
    // (the weather alone makes puddles, from 0.1 on: on a dry night they lay in the lamps' light as black holes)
    cityUniforms.uRoadWetness.value = wx ? Math.max(Math.min(s.roadWetness, 0.1), wx.wet) : s.roadWetness;
    if (cityUniforms.uCanyonBounce) cityUniforms.uCanyonBounce.value = s.canyonBounce;

    const b = this.baked;
    const now = performance.now();
    const moved = now - b.at >= MIN_BAKE_MS && (
      s.skyDirX * b.x + s.skyDirY * b.y + s.skyDirZ * b.z < BAKE_SUN_COS
      || Math.abs(s.nightFactor - b.night) > 0.02
      || Math.abs(s.skyExposure - b.exposure) > 0.1 * b.exposure
      || Math.abs(sky.turbidity.value - b.turbidity) > 0.4
      || Math.abs(w - b.w) > 0.05
      || Math.abs(o - b.overcast) > BAKE_WEATHER
      || Math.abs(f - b.fog) > BAKE_WEATHER
      || Math.abs(st - b.storm) > BAKE_WEATHER);
    if (bake || moved) {
      this.bakeEnvironmentMap();
      b.at = now; b.x = s.skyDirX; b.y = s.skyDirY; b.z = s.skyDirZ;
      b.night = s.nightFactor; b.exposure = s.skyExposure; b.turbidity = sky.turbidity.value; b.w = w;
      b.overcast = o; b.fog = f; b.storm = st;
      this.bakes++;
    }
  }

  /**
   * The sun, the moon and the stars in the sky at `minute`, and where the light with its shadows comes from, every frame: its strength
   * and its colours go in steps (applySample), but what stands in the sky and a shadow's edge are seen to move. It follows the clock
   * within half a second and more quickly the further it is behind, so that a time lapse in steps of two minutes runs smoothly too; a
   * jump of more than a quarter of an hour is one.
   */
  turnSky(minute, w, dt) {
    const S = this.skySample ??= { minute: NaN };
    let d = minute - S.minute;
    d -= Math.round(d / 1440) * 1440;
    const at = !(Math.abs(d) < 15) ? minute : S.minute + d * (1 - Math.exp(-dt * 4));
    if (at === S.minute && w === S.w && this.moonlit === S.moonlit) return;
    sampleSun((at + 1440) % 1440, w, S);
    aimLight(S, this.moonlit);
    S.w = w; S.moonlit = this.moonlit;
    this.sunLight.position.set(S.sunDirX, S.sunDirY, S.sunDirZ);
    this.sunLight.updateMatrixWorld();
    cityUniforms.uSkySunDir.value.set(S.sunDirX, S.sunDirY, S.sunDirZ); // (glints on glass and paint: the light that is there)
    this.sky.sunPosition.value.set(S.skyDirX, S.skyDirY, S.skyDirZ);
    this.nightSky.turn(S, w);
  }

  /** The direct light, the fill and the environment, by the day's values and how far the camera is into a bore */
  applyBore() {
    const k = this.bore;
    cityUniforms.uOpenAir.value = 1 - k;
    this.sunLight.intensity = this.direct * (1 - k);
    this.hemiLight.color.copy(this.hemiSky).lerp(BORE_SKY, k);
    this.hemiLight.groundColor.copy(this.hemiGround).lerp(BORE_GROUND, k);
    this.hemiLight.intensity = this.fill + (BORE_FILL - this.fill) * k + FLASH_FILL * this.flash * (1 - k);
    this.scene.environmentIntensity = this.env + (BORE_ENV - this.env) * k + FLASH_ENV * this.flash * (1 - k);
  }

  /** A lightning's flash, 0 .. ~1.5 (js/lightning.js, every frame): the sky, the fill and the environment light up */
  setFlash(v) {
    if (v === this.flash) return;
    this.flash = v;
    this.uFlash.value = v;
    this.applyBore();
  }

  updateBore(p) {
    const now = performance.now(), dt = Math.min(0.1, (now - this.boreAt) / 1000);
    this.boreAt = now;
    const floor = tunnelFloor(p.x, p.z, p.y - 2);
    const inside = Number.isFinite(floor) && groundHeight(p.x, p.z) - floor > BORE_COVER ? 1 : 0;
    if (inside === this.bore) return;
    const step = BORE_RATE * dt;
    this.bore = Math.abs(inside - this.bore) <= step ? inside : this.bore + Math.sign(inside - this.bore) * step;
    this.applyBore();
  }

  update(focusPos) {
    if (focusPos) this.updateBore(focusPos);
    // SunLightShadow automatically fits & texel-snaps its 2 cascades to the view camera frustum
    // every frame inside SunShadowNode.renderShadow(), splitting [near, far] halfway between a uniform and a
    // logarithmic split (the near cascade ends at ~far / 4). Shadows only where they read: 200 m at street level (the
    // last 10 % fade out; past that the sun-facing / averted sides still shade the buildings), which keeps the near
    // cascade sharp (~0.35-55 m) and the far cascade's casters few. Expanded with altitude (helicopter / observatory)
    // so shadows reach all the way down to street level (altitude above Davos' terrain, not above the lake).
    const altitude = focusPos && Number.isFinite(focusPos.y) ? Math.max(0, focusPos.y - groundHeight(focusPos.x, focusPos.z)) : 0;
    const street = QUALITY.mobile ? 110 : 200;
    this.sunLight.shadow.camera.far = Math.max(street, Math.min(QUALITY.shadowFarMax, street - 40 + altitude * 1.6));
  }
}

export { LightingSystem };
