// js/surround-reflections.js — what the vehicles' paint and glass mirror (js/quality.js surroundReflections, the desktop): not the bare
// sky of the environment map (js/lighting.js), but the ground, the mountains and the houses about the player as well. The screen's own
// reflections (SSRNode, js/main.js) only know what is in the picture.
// A small world of its own is kept for it: the relief as a fan of rings out to the ranges, and the houses near by as plain blocks
// with rows of windows. It is lit by hand with the light that is there, drawn into a cube of 128 px with the sky behind, and blurred
// for every roughness (PMREM). Anew when the player has gone a few metres or the light has changed, twice a second at most.
import * as THREE from 'three/webgpu';
import { attribute, faceDirection, float, fract, mix, pmremTexture, saturation, smoothstep, step, uniform, vec3 } from 'three/tsl';
import { cityUniforms } from './tsl-materials.js';
import { groundHeight } from './terrain.js';
import { winter } from './season.js';
import { QUALITY } from './quality.js';

export const SURROUND = { size: 128, reach: 150, houses: 90, move: 5, everyMs: 450, spokes: 56, rings: [0, 4, 9, 16, 26, 40, 60, 90, 140, 220, 340, 520, 800, 1200, 1900, 3000, 4600] };
const MAX_CORNERS = 24000;
const GLOSS = 3; // the index of refraction of what is smooth: 25 % straight on, where bare lacquer has 4 to 5. More than there is, for a picture that is lit flatter than the world

let node = null;
/** The environment of a vehicle's material (a TSL node), or null: then the scene's own */
export const surroundNode = () => node;
/** A vehicle's material: one that can wear a clear coat where there is something about it to mirror */
export const vehicleMaterial = (options) => (node ? new THREE.MeshPhysicalNodeMaterial(options) : new THREE.MeshStandardNodeMaterial(options));
/** Gives a vehicle's finished material (its roughness is set) what is about it to mirror: what is smooth, paint and panes, throws back
 *  as much as lacquer over paint does (GLOSS) and more sharply; rubber and plastic stay as they are. `outside`: only the faces' front
 *  sides, for panes one looks out through as well; `gloss`: less than GLOSS for long flat walls, which else take on the meadow's colour; `hue`: how
 *  much of its colours the picture keeps (a train stands on ballast and at platforms, of which this small world knows nothing) */
export function mirrorsSurround(material, { outside = false, gloss = GLOSS, hue = 1 } = {}) {
  if (!node) return material;
  const rough = material.roughnessNode ?? float(material.roughness), dull = smoothstep(0.34, 0.5, rough), matt = outside ? dull.max(step(faceDirection, 0)) : dull;
  material.envNode = hue < 1 ? saturation(node.rgb, float(hue)) : node;
  if (material.isMeshPhysicalNodeMaterial) material.iorNode = mix(float(gloss), float(1.5), matt);
  material.roughnessNode = rough.mul(mix(float(0.22), float(1), matt));
  return material;
}

/** A house's walls and flat roof as triangles: writes corners into `out` from `n` on, returns the next. `ring`: [{ x, z }] */
export function blockCorners(ring, y0, y1, tint, out, n) {
  let area = 0;
  const N = ring.length;
  for (let i = 0; i < N; i++) { const a = ring[i], b = ring[(i + 1) % N]; area += a.x * b.z - b.x * a.z; }
  const side = area > 0 ? 1 : -1;
  const put = (x, y, z, nx, ny, nz, u, v) => {
    if (n >= out.max) return;
    out.position.set([x, y, z], n * 3); out.normal.set([nx, ny, nz], n * 3); out.wall.set([u, v, tint], n * 3); n++;
  };
  for (let i = 0, u = 0; i < N; i++) {
    const a = ring[i], b = ring[(i + 1) % N], L = Math.hypot(b.x - a.x, b.z - a.z);
    if (L < 0.4) continue;
    const nx = ((b.z - a.z) / L) * side, nz = (-(b.x - a.x) / L) * side, h = y1 - y0;
    for (const [p, y, s, v] of [[a, y0, 0, 0], [b, y0, L, 0], [b, y1, L, h], [a, y0, 0, 0], [b, y1, L, h], [a, y1, 0, h]]) put(p.x, y, p.z, nx, 0, nz, u + s, v);
    u += L;
  }
  return n;
}

export function createSurround({ renderer, lighting }) {
  if (!QUALITY.surroundReflections || !renderer.backend.isWebGPUBackend) return null;
  const generator = new THREE.PMREMGenerator(renderer), scene = new THREE.Scene(), S = SURROUND;
  const light = { sun: uniform(new THREE.Vector3(0, 1, 0)), direct: uniform(new THREE.Color()), sky: uniform(new THREE.Color()), ground: uniform(new THREE.Color()) };
  const lit = (albedo) => {
    const n = attribute('normal', 'vec3');
    return albedo.mul(light.direct.mul(n.dot(light.sun).max(0)).add(mix(light.ground, light.sky, n.y.mul(0.5).add(0.5))));
  };
  const basic = (colour) => { const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, fog: false }); m.colorNode = colour; return m; };
  // The relief: rings of `spokes` points
  const R = S.rings.length, W = S.spokes + 1, relief = new THREE.BufferGeometry(), index = [];
  for (let r = 0; r < R - 1; r++) for (let k = 0; k < S.spokes; k++) { const a = r * W + k; index.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); }
  relief.setIndex(index);
  // (not DynamicDrawUsage: three.js sends such a buffer anew and whole with every pass that draws it, 4.5 MB a picture, and the frame waited up to 0.4 s for that)
  const own = (g, name, n) => { const a = new THREE.BufferAttribute(new Float32Array(n * 3), 3); g.setAttribute(name, a); return a.array; };
  const land = { position: own(relief, 'position', R * W), normal: own(relief, 'normal', R * W), kind: own(relief, 'kind', R * W) };
  const kind = attribute('kind', 'vec3'); // (wood, rock, a street near by)
  const summer = mix(mix(mix(vec3(0.075, 0.1, 0.04), vec3(0.025, 0.035, 0.02), kind.x), vec3(0.12, 0.115, 0.11), kind.y), vec3(0.035), kind.z);
  const snowed = mix(mix(vec3(0.8, 0.83, 0.88), vec3(0.2, 0.22, 0.24), kind.x), vec3(0.45, 0.46, 0.48), kind.y.mul(0.5));
  const ground = new THREE.Mesh(relief, basic(lit(mix(summer, snowed, winter))));
  // The houses
  const blocks = new THREE.BufferGeometry(), house = { max: MAX_CORNERS, position: own(blocks, 'position', MAX_CORNERS), normal: own(blocks, 'normal', MAX_CORNERS), wall: own(blocks, 'wall', MAX_CORNERS) };
  const w = attribute('wall', 'vec3'), up = w.y.div(3).toVar(), along = w.x.div(2.6).toVar();
  const pane = step(0.32, fract(up)).mul(step(fract(up), 0.8)).mul(step(0.26, fract(along))).mul(step(fract(along), 0.74));
  const plaster = mix(vec3(0.62, 0.58, 0.5), vec3(0.42, 0.29, 0.19), step(0.7, w.z)).mul(w.z.mul(7).fract().mul(0.4).add(0.75));
  const night = cityUniforms.uInteriorGlow.sub(0.6).mul(1.6).clamp(0, 1), awake = step(0.55, fract(up.floor().mul(0.37).add(along.floor().mul(0.71)).add(w.z)));
  const walls = new THREE.Mesh(blocks, basic(lit(mix(plaster, vec3(0.06, 0.08, 0.1), pane)).add(vec3(1.0, 0.62, 0.28).mul(pane).mul(night).mul(awake).mul(float(0.9)))));
  for (const m of [ground, walls]) { m.frustumCulled = false; scene.add(m); }
  blocks.setDrawRange(0, 0);

  let target = null, buildings = [], cells = null, stale = false, lastAt = -Infinity, bakes = -1, snow = -1;
  const at = new THREE.Vector3(Infinity, 0, 0), n = new THREE.Vector3();

  function lay(p) {
    for (let r = 0, i = 0; r < R; r++) for (let k = 0; k < W; k++, i++) {
      const a = (k / S.spokes) * Math.PI * 2, x = p.x + Math.cos(a) * S.rings[r], z = p.z + Math.sin(a) * S.rings[r], e = Math.max(1.5, S.rings[r] * 0.06);
      const y = groundHeight(x, z);
      n.set(groundHeight(x - e, z) - groundHeight(x + e, z), 2 * e, groundHeight(x, z - e) - groundHeight(x, z + e)).normalize();
      land.position.set([x, y, z], i * 3); land.normal.set([n.x, n.y, n.z], i * 3);
      // (woods on the slopes up to the tree line at ~2100 m, rock where it is steepest; H0 = the frame's height of y 0)
      const slope = 1 - n.y, wood = Math.min(1, Math.max(0, (slope - 0.05) * 14)) * Math.min(1, Math.max(0, (640 - y) / 120)) * (S.rings[r] > 50 ? 1 : 0);
      land.kind.set([wood, Math.min(1, Math.max(0, (slope - 0.3) * 6)), S.rings[r] < 7 ? 1 : 0], i * 3);
    }
    for (const a of Object.values(relief.attributes)) a.needsUpdate = true;
    const near = [];
    for (let i = Math.floor((p.x - S.reach) / 100); i <= Math.floor((p.x + S.reach) / 100); i++) for (let j = Math.floor((p.z - S.reach) / 100); j <= Math.floor((p.z + S.reach) / 100); j++) {
      for (const b of cells?.get(i * 100003 + j) || []) { const d = Math.hypot(b.x - p.x, b.z - p.z); if (d < S.reach) near.push([d, b]); }
    }
    near.sort((a, b) => a[0] - b[0]);
    let c = 0;
    for (const [, b] of near.slice(0, S.houses)) c = blockCorners(b.ring, b.y0, b.y1, b.tint, house, c);
    blocks.setDrawRange(0, c);
    for (const a of Object.values(blocks.attributes)) { a.clearUpdateRanges(); a.addUpdateRange(0, c * 3); a.needsUpdate = true; }
  }

  function bake() {
    const { sky, sunLight, hemiLight } = lighting, parent = sky.parent, share = 1 / (Math.PI * Math.max(0.05, lighting.scene.environmentIntensity));
    light.sun.value.copy(sunLight.position).normalize();
    light.direct.value.copy(sunLight.color).multiplyScalar(sunLight.intensity * share);
    // (the fill, and what the sky itself throws on it: about its horizon's colour)
    light.sky.value.copy(hemiLight.color).multiplyScalar(hemiLight.intensity * share).add(cityUniforms.uSkyHorizonColor.value.clone().multiplyScalar(0.3 * Math.min(1, sunLight.intensity)));
    light.ground.value.copy(light.sky.value).multiplyScalar(0.6);
    const disc = sky.showSunDisc.value, mrt = renderer.getMRT(), before = sky.position.clone();
    sky.showSunDisc.value = 0;
    sky.position.copy(at); sky.updateMatrixWorld(true);
    scene.add(sky);
    renderer.setMRT(null); // (as js/lighting.js bakeEnvironmentMap)
    try { target = generator.fromScene(scene, 0, 0.5, 9000, { size: S.size, position: at, renderTarget: target }); } finally {
      renderer.setMRT(mrt);
      sky.showSunDisc.value = disc;
      sky.position.copy(before);
      parent?.add(sky); sky.updateMatrixWorld(true);
    }
  }
  bake();
  node = pmremTexture(target.texture);

  return {
    stats: { bakes: 0, layMs: 0, bakeMs: 0 },
    /** The houses, as the controllers know them (js/controllers.js setBuildingInteriors) */
    setBuildings(list) {
      buildings = list.filter((b) => b.ring?.length > 2 && b.maxY - b.minY > 2 && b.maxY - b.minY < 120);
      cells = new Map();
      for (const b of buildings) {
        const x = (b.minX + b.maxX) / 2, z = (b.minZ + b.maxZ) / 2, k = Math.floor(x / 100) * 100003 + Math.floor(z / 100), h = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
        const e = { x, z, ring: b.ring, y0: b.minY, y1: b.maxY, tint: h };
        const cell = cells.get(k); if (cell) cell.push(e); else cells.set(k, [e]);
      }
      at.x = Infinity;
    },
    /** Every frame: `p` where the player is */
    update(p, now = performance.now()) {
      if (stale) { const t = performance.now(); stale = false; bake(); this.stats.bakes++; this.stats.bakeMs = performance.now() - t; return; }
      if (now - lastAt < S.everyMs) return;
      if (Math.hypot(p.x - at.x, p.z - at.z) < S.move && Math.abs(p.y + 1.1 - at.y) < S.move && bakes === lighting.bakes && Math.abs(snow - winter.value) < 0.1) return;
      const t = performance.now();
      lastAt = now; bakes = lighting.bakes; snow = winter.value;
      at.set(p.x, p.y + 1.1, p.z);
      lay(at);
      stale = true; // (drawn in the next frame, not both in one)
      this.stats.layMs = performance.now() - t;
    }
  };
}
