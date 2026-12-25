import * as THREE from 'three/webgpu';
import {
  Fn, If, attribute, cameraPosition, exp, float, floor, fract, ivec2, length, max, mix, mrt, normalWorld, positionWorld,
  pow, renderGroup, smoothstep, texture, uniform, uv, vec2, vec3, vec4
} from 'three/tsl';
import { LAMP_CELL, LIGHT_FULL, SOFT_FULL, TILE_COLUMNS, bakeTile, layOutLamps } from './lamp-map.js';
import { QUALITY } from './quality.js';
import { winter } from './season.js';
import { releaseImageAfterUpload } from './gpu-memory.js';

// js/town-lamps.js
// All the town's street lamps at once: their light (the map of js/lamp-map.js, added to every lit material by a light of
// its own: no draw, two texture reads a pixel at night and none by day) and their heads as points of light, seen from
// across the valley (one instanced draw). Near the camera the desktop's real lights take over (js/street-details.js), and
// the map keeps only the soft light the street throws back onto the walls. A phone has the map alone.

/** ~4000 K, as the eye used to the moonlight sees it: a little warm */
export const LAMP_COLOUR = 0xffe7c6;
/** ~3000 K: a lantern's warm light (none stands in the town at present: the old candelabras on the Promenade were taken out, there are none) */
export const LANTERN_COLOUR = 0xffd09a;

class LampLight extends THREE.Light {
  constructor(shine) {
    super(0xffffff, 1);
    this.type = 'LampLight';
    this.shine = shine; // (the light it adds, a node)
  }
}
class LampLightNode extends THREE.AnalyticLightNode {
  static get type() { return 'LampLightNode'; }
  setup(builder) { builder.context.irradiance.addAssign(this.light.shine()); }
}
LampLight.registerNode(LampLightNode);

/**
 * `masts`, `lanterns`: the lamps' heads [{ x, y (over the foot), z, tx, tz }], { x, y, z, intensity, dist } the lanterns';
 * `candela`: a mast's strength, by which the lanterns' is measured; `height(x, z)`: the street's height
 */
export function createTownLamps(scene, { masts, lanterns = [], candela, height }) {
  const lamps = [
    ...masts.map((s) => ({ site: s, x: s.x, z: s.z, y: s.y, ax: s.tx - s.x, az: s.tz - s.z, h: 0, off: false, warm: false })),
    ...lanterns.map((s) => ({ site: s, x: s.x, z: s.z, y: s.y, h: 0, off: false, warm: true, share: s.intensity / candela, reach: s.dist }))
  ];
  const map = layOutLamps(lamps, QUALITY.mobile ? 40 : 64);
  const atlas = new Uint8Array(map.width * map.height * 4), pages = new Float32Array(map.cols * map.rows * 4);
  const atlasMap = new THREE.DataTexture(atlas, map.width, map.height, THREE.RGBAFormat, THREE.UnsignedByteType);
  atlasMap.magFilter = atlasMap.minFilter = THREE.LinearFilter;
  const pageMap = new THREE.DataTexture(pages, map.cols, map.rows, THREE.RGBAFormat, THREE.FloatType);
  atlasMap.name = 'LampAtlas'; pageMap.name = 'LampPages';

  // (shared by the whole render, as the haze's: js/lighting.js)
  const uCandela = uniform(0).setGroup(renderGroup); // 0 by day
  const uSoft = uniform(SOFT_FULL).setGroup(renderGroup);
  const uNear = uniform(new THREE.Vector2(0, 0)).setGroup(renderGroup); // m from the camera: the real lights fade out from .. to
  const cool = uniform(new THREE.Color(LAMP_COLOUR)).setGroup(renderGroup), warm = uniform(new THREE.Color(LANTERN_COLOUR)).setGroup(renderGroup);

  const shine = Fn(() => {
    const light = vec3(0).toVar();
    If(uCandela.greaterThan(0.01), () => {
      const at = positionWorld.xz.sub(vec2(map.ox, map.oz)).div(LAMP_CELL).toVar();
      If(at.x.greaterThan(0).and(at.y.greaterThan(0)).and(at.x.lessThan(map.cols)).and(at.y.lessThan(map.rows)), () => {
        const page = texture(pageMap).load(ivec2(floor(at))).toVar();
        If(page.x.greaterThan(0.5), () => {
          const tile = page.x.sub(1), row = floor(tile.add(0.5).div(TILE_COLUMNS)), column = tile.sub(row.mul(TILE_COLUMNS));
          const s = texture(atlasMap, vec2(column, row).mul(map.side).add(1).add(fract(at).mul(map.texels)).div(vec2(map.width, map.height))).level(0).toVar();
          const h = positionWorld.y.sub(page.y).sub(s.z.mul(page.z)).toVar(); // (over the street)
          // On the ground and what lies level under the lamps' heads; not on the roofs over them, nor in a tunnel below
          const ground = max(normalWorld.y, 0).mul(smoothstep(8.6, 6.6, h)).toVar();
          const away = length(positionWorld.xz.sub(cameraPosition.xz));
          If(uNear.y.greaterThan(0), () => { ground.mulAssign(smoothstep(uNear.x, uNear.y, away)); });
          // (across the valley the eye has only the lit streets to go by: a little more of them)
          ground.mulAssign(smoothstep(200, 900, away).mul(0.6).add(1));
          const soft = exp(max(h.sub(1.5), 0).div(-5)).mul(s.w).mul(uSoft);
          light.assign(cool.mul(s.x.mul(LIGHT_FULL).mul(ground).add(soft)).add(warm.mul(s.y).mul(LIGHT_FULL).mul(ground)).mul(uCandela).mul(smoothstep(-6, -3, h)));
        });
      });
    });
    return light;
  });
  const light = new LampLight(shine);
  light.name = 'TownLamps';
  light.userData.terrain = 'absolute';
  scene.add(light);

  // The heads: a glow a couple of pixels wide however far off, over the near lamps' own lenses from 30 m on. The haze
  // takes its share of them (js/lighting.js createAerialFogNode, for what is drawn additively)
  const heads = new Float32Array(lamps.length * 4);
  const geometry = new THREE.PlaneGeometry(1, 1);
  geometry.setAttribute('head', new THREE.InstancedBufferAttribute(heads, 4)); // x, y, z, a lantern's 1 (a dead one's -1)
  const material = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  // (what the reflections know of the scene behind stays: js/tsl-materials.js _transparentEffectMRT)
  if (QUALITY.ssr) material.mrtNode = mrt({ normal: vec4(0), metalRough: vec4(0) });
  const uGlow = uniform(0);
  const head = attribute('head', 'vec4'), off = length(head.xyz.sub(cameraPosition));
  const size = off.mul(0.0075).clamp(0.9, 9);
  material.positionNode = head.xyz;
  material.scaleNode = vec2(size.mul(smoothstep(25, 70, off)).mul(uGlow.greaterThan(0.01).select(1, 0)).mul(head.w.greaterThan(-0.5).select(1, 0)));
  const r = length(uv().sub(0.5)).mul(2);
  // (from above one looks onto the housing, not into the lamp)
  const above = smoothstep(0.75, 0.1, cameraPosition.y.sub(head.y).div(max(off, 1))).mul(0.6).add(0.4);
  material.colorNode = mix(cool, warm, head.w.clamp(0, 1)).mul(pow(smoothstep(1, 0, r), 2).mul(0.5).add(smoothstep(0.42, 0, r).mul(2.6))).mul(above.mul(uGlow)).mul(mix(float(1), float(0.45), smoothstep(400, 4000, off)));
  material.opacityNode = float(1);
  const glows = new THREE.Mesh(geometry, material);
  glows.name = 'TownLampGlows';
  glows.count = lamps.length;
  glows.frustumCulled = false;
  glows.renderOrder = 2;
  glows.userData.terrain = 'absolute';
  let drawn = false; // (visible until the loading screen's frame has compiled it)
  glows.onBeforeRender = () => { drawn = true; };
  scene.add(glows);

  // The heights are the terrain's, which is there by the first frame
  let baked = false;
  function bake() {
    baked = true;
    lamps.forEach((l, i) => {
      l.h = l.site._h ?? (l.site._h = height(l.x, l.z));
      heads.set([l.x, l.h + l.y, l.z, l.warm ? 1 : 0], i * 4);
    });
    geometry.attributes.head.needsUpdate = true;
    for (const tile of map.tiles) bakeTile(map, tile, atlas, pages);
    if (QUALITY.mobile) releaseImageAfterUpload(atlasMap); // (its megabytes leave JavaScript: a broken lamp shines on there)
    atlasMap.needsUpdate = pageMap.needsUpdate = true;
  }

  return {
    light, glows,
    /** Every frame: the masts' strength (0: off) and how far the real lights reach (0: there are none) */
    update(strength, glow, from = 0, to = 0) {
      if (!baked) bake();
      uCandela.value = strength;
      uSoft.value = SOFT_FULL * (1 + 1.8 * winter.value); // (a snowy street throws back far more than asphalt)
      uGlow.value = glow;
      uNear.value.set(from, to);
      glows.visible = !drawn || glow > 0.01;
    },
    /** A mast was knocked over: its light goes out here too */
    putOut(site) {
      const i = lamps.findIndex((l) => l.site === site);
      if (i < 0 || lamps[i].off) return;
      lamps[i].off = true;
      if (!baked) return;
      heads[i * 4 + 3] = -1;
      geometry.attributes.head.needsUpdate = true;
      if (QUALITY.mobile) return;
      for (const tile of map.tiles) if (tile.lamps.includes(lamps[i])) bakeTile(map, tile, atlas, pages);
      atlasMap.needsUpdate = true;
    }
  };
}
