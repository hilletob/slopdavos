import * as THREE from 'three/webgpu';
import { abs, attribute, float, floor, Fn, fract, hash, materialColor, materialEmissive, materialReference, mix, mod, mx_noise_float, normalWorld, positionWorld, smoothstep, step, texture, time, uv, vec3 } from 'three/tsl';
import { groundHeight, addRaisedSidewalk, openingsIn, TERRAIN } from './terrain.js';
import { outsideQuads } from './path-bench.js';
import { snowyRoof, snowLies, winter } from './season.js';
import { cityUniforms } from './tsl-materials.js';
import { fade, litWindow, nightGlow, worldNoise } from './building-kit.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { QUALITY } from './quality.js';
import { buildEauLaLa } from './eau-la-la.js';
import {
  EISSTADION, KONGRESS, EISBAHN, DORF, PLATZ, ARKADEN, PLATFORMS, PLATFORM_RISE, LANDMARK_EXCLUSIONS, stadiumVerge, stadiumFacets, stadiumRoofHeight, trackOutline,
  arcadeLine, casinoGround, ringPoints, pointInRing
} from './landmark-buildings-data.js';

// Landmarks of Davos Platz rebuilt by hand from the survey (js/landmark-buildings-data.js), standing in for their
// swissBUILDINGS3D volumes (left out of the streamed tiles: js/swissbuildings3d.js excludeBuildings):
//  - the Eisstadion: the surveyed timber roof (two crossed gables, the apex 33 m over the ground) on the concrete
//    stands' octagon with their flat roof 10.4 m up, dark fascias and soffits, the four glazed gables over the stands
//    in near-black frames, the north stand's glazed annex and its glass front over the recessed ground floor, the
//    copper chimneys
//  - the stations of Davos Dorf (the tiled block over the station, the canopy on its posts) and Davos Platz (Gaberel's
//    cream-yellow station of 1949: the base storey with its pilasters, the blocks on it, the hall's window grid), and the
//    Arkadenplatz (the arcaded wings, the Kulturplatz's brick front, the red square on the ground with its parasols)
//  - the Kongresszentrum with the Kongress Hotel and the eau-là-là: every part at its surveyed outline and height, in
//    its own skin (Gisel's board-marked concrete with ribbon windows, Degelo's larch hall with the glazed entrance
//    under the overhang, the hotel's white plaster, the pool's dark timber and its glazing towards the park), the roofs
//    under their solar panels; the outdoor pool and the slide's helix
//  - the Natureisbahn: ice over the track, the pitch and the court in winter (the summer's sports ground is the
//    vector ground's, js/vector-ground.js, traced from the same photograph as the ice's outline)
// All of it merged into one mesh per material (24 draw calls in all); the facades' detail (boards, mullions, windows,
// panels) is drawn by the materials from the walls' uv (metres along the wall, metres over the ground), not modelled,
// and fades to its mean colour with distance. Windows glow at dusk and night like the other buildings'
// (cityUniforms.uInteriorGlow).

excludeBuildings(LANDMARK_EXCLUSIONS);
// (the casino's arcade can be walked: the player's walls stand behind it, js/landmarks.js)
{ const [osm, ring] = casinoGround(); SURVEYED_FOOTPRINTS.set(osm, [ring]); }
// (the stations' walls where they were surveyed: OSM's outlines stood up to 1.4 m out on the platforms, an unseen wall)
{
  const points = (r) => Array.from({ length: r.length / 2 }, (_, i) => [r[2 * i], r[2 * i + 1]]);
  SURVEYED_FOOTPRINTS.set('w758933266', [points(DORF.station.ring)]);
  SURVEYED_FOOTPRINTS.set('w111016579', [points(DORF.block.ring), points(DORF.link.ring)]);
  SURVEYED_FOOTPRINTS.set('w712452961', [points(PLATZ.porch.under)]);
}

// --- Materials (linear colours) ----------------------------------------------------------------------------------------------
// The mobile profile (js/quality.js simpleMaterials): every skin in its mean colour, the windowed ones with a plain dark
// window per bay and floor, lit at night (a band along the wall where a skin's windows are ribbons), the roofs white in
// winter; no boards, mullions, noise or per-window hashes (a third of the WGSL: ~8-9 KB each instead of ~22-26 KB,
// after an iPhone's GPU process died while compiling them).
// Skins of one kind share one shader: a colour written into the node graph as a literal makes a program of its own
// (two shader modules and a pipeline in Safari's GPU process, docs/gpu-memory.md), so the colours, the glow's strength
// and the windows' measures are the material's own (material.color, material.emissive, userData.bays) and
// the graphs are the same: SIMPLE_SKINS, also for js/pfadiheim.js. The very same, not only alike: three.js knows a graph by
// its nodes, and with nodes of their own every roof and every pane was translated into its shader by itself (on a desktop
// a good 500 times at each start, seconds of the loading), to come out as the one already there.
const shared = {};
const measure = (name) => materialReference(`userData.bays.${name}`, 'float');
const linear = (rgb) => new THREE.Color().setRGB(rgb[0], rgb[1], rgb[2]);
/** SIMPLE_SKINS.windowed's nodes, its measures read from the material being drawn */
function bayNodes() {
  const U = uv().x, V = uv().y, f = fract(V.div(measure('h'))), B = measure('bay'), at = measure('at');
  const d = abs(fract(U.sub(at).div(B).add(0.5)).sub(0.5)).mul(B);
  const w = measure('half'), wide = measure('wide'), middle = floor(U.sub(at).div(B).add(0.5)).mul(B);
  const room = Fn((builder) => (builder.geometry?.hasAttribute('aHalf')
    ? step(abs(middle).add(w).add(0.4).mul(wide), mod(attribute('aHalf', 'float').add(0.5), 1000).sub(0.5)) : float(1)))();
  const b = step(0, V).mul(step(measure('lo'), f)).mul(step(f, measure('hi'))).mul(step(d, measure('reach'))).mul(room);
  return { colorNode: mix(materialColor, vec3(0.03, 0.035, 0.04), b), emissiveNode: materialEmissive.mul(b).mul(nightGlow()) };
}
export const SIMPLE_SKINS = {
  /** A plain colour ([r, g, b] linear): the stock standard shader, one program for all of them */
  plain(rgb, roughness, metalness = 0, extra = {}) {
    return new THREE.MeshStandardNodeMaterial({ color: linear(rgb), roughness, metalness, ...extra });
  },
  /** A roof: white on what faces up in winter */
  snowRoof(rgb, roughness, metalness = 0) {
    const m = SIMPLE_SKINS.plain(rgb, roughness, metalness);
    m.colorNode = shared.roof ??= mix(materialColor, vec3(0.84, 0.86, 0.9), smoothstep(0.35, 0.6, normalWorld.y).mul(snowLies()));
    return m;
  },
  /** Roofs each in its own colour (the vertices'), white in winter like the others (js/village-roofs.js) */
  colouredRoof(roughness) {
    const m = SIMPLE_SKINS.plain([1, 1, 1], roughness);
    m.colorNode = mix(attribute('color', 'vec3'), vec3(0.84, 0.86, 0.9), smoothstep(0.35, 0.6, normalWorld.y).mul(snowLies()));
    return m;
  },
  /** Glass or a lamp: glowing (`emissive` [r, g, b], times `strength`) from dusk on */
  glow(rgb, roughness, metalness, emissive, strength) {
    const m = SIMPLE_SKINS.plain(rgb, roughness, metalness);
    m.emissive = linear(emissive).multiplyScalar(strength);
    m.emissiveNode = shared.glow ??= materialEmissive.mul(nightGlow());
    return m;
  },
  /**
   * A wall with its windows dark by day and lit from dusk on: a row per floor (`h` high in v, the window from `lo` to
   * `hi` of it, none where v < 0) and a column per `bay` along u, the window `half` each side of its middle, the
   * middles at u = `at` + k·bay (u is metres from the wall's middle on the Builder's walls and the street rows', so the
   * bays lie symmetric about it, as the desktop's windowGrid lays them). `bay` 0: no columns, a band along the wall
   * (ribbon windows, loggias, a screen). The measures are uniforms like the rest: one program for every wall.
   * On a wall that carries aHalf (half its length, + thousands for its kind: windowGrid) only the windows that fit on it,
   * as on the desktop: else each corner of a house has one cut in two.
   */
  windowed(rgb, h, lo, hi, roughness, strength, { bay = 2.6, half = 0.6, at = 0 } = {}) {
    const m = SIMPLE_SKINS.plain(rgb, roughness);
    // (no columns: bay 1 with a window 1 each side covers every u: |d| <= 0.5)
    m.userData.bays = { h, lo, hi, at, bay: bay || 1, half, wide: bay ? 1 : 0, reach: bay ? half : 1 };
    m.emissive = linear([1.0, 0.66, 0.36]).multiplyScalar(strength);
    Object.assign(m, shared.windowed ??= bayNodes());
    return m;
  }
};
/** The light of the casino's globes and front on `colour` at night: under the north wing's arcade and a few steps out of it
 *  (it throws no light of its own: js/town-lamps.js has only the streets' lamps) */
function arcadeLight(colour) {
  const wing = ARKADEN.wings.find((w) => w.casino), pts = ringPoints(wing.ring), [i0, i1] = wing.arcade, a = pts[i0], b = pts[i0 + 1], c = pts[i1 - 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], rx = positionWorld.x.sub(a[0]), rz = positionWorld.z.sub(a[1]);
  const s = rx.mul(u[0]).add(rz.mul(u[1])), o = rz.mul(u[0]).sub(rx.mul(u[1])); // (along the arcade from the Promenade; out of it, 0 at the piers)
  const along = smoothstep(-2.5, 1, s).mul(smoothstep(L + 2, L - 2, s)).mul(smoothstep(4.5, -0.6, o));
  const dx = positionWorld.x.sub(c[0]), dz = positionWorld.z.sub(c[1]), corner = smoothstep(7.5, 2.5, dx.mul(dx).add(dz.mul(dz)).sqrt());
  const under = smoothstep(ARKADEN.level + ARKADEN.arcadeHigh + 0.45, ARKADEN.level + ARKADEN.arcadeHigh + 0.3, positionWorld.y);
  // (what faces the square turns its back to the lamps)
  const back = normalWorld.z.mul(u[0]).sub(normalWorld.x.mul(u[1])).clamp(0, 1).mul(smoothstep(-0.6, -0.1, o)).mul(0.75);
  return colour.mul(vec3(1.0, 0.78, 0.54)).mul(along.max(corner)).mul(under).mul(float(1).sub(back)).mul(nightGlow()).mul(0.46);
}
function simpleMaterials() {
  const V = uv().y;
  const iGlow = cityUniforms.uInteriorGlow;
  const glow = nightGlow();
  const warm = vec3(1.0, 0.66, 0.36);
  const snowRoof = (c) => mix(c, vec3(0.84, 0.86, 0.9), smoothstep(0.35, 0.6, normalWorld.y).mul(snowLies()));
  const make = (c, roughness, metalness = 0, extra = {}) => {
    const m = new THREE.MeshStandardNodeMaterial({ roughness, metalness, ...extra });
    m.colorNode = c;
    return m;
  };
  const { plain, snowRoof: roof, glow: lit, windowed } = SIMPLE_SKINS;
  const M = {};
  // (u here runs in metres from each wall's start: the larch's and the concrete's ribbon windows stay bands, the pool's
  // and the hotel's punched windows are placed in their bays as materials() draws them)
  M.larch = windowed([0.3, 0.16, 0.07], 3.8, 0.35, 0.75, 0.82, 0.6, { bay: 0 });
  M.larchOld = plain([0.135, 0.062, 0.033], 0.82);
  M.concrete = windowed([0.23, 0.225, 0.21], 3.8, 0.38, 0.79, 0.9, 0.5, { bay: 0 });
  M.darkwood = windowed([0.06, 0.034, 0.02], 3.6, 0.31, 0.71, 0.8, 0.5, { bay: 3.0, half: 0.9, at: 1.5 });
  M.plaster = windowed([0.65, 0.65, 0.63], 2.9, 0.29, 0.81, 0.9, 0.4, { bay: 3.1, half: 0.74, at: 1.05 });
  M.glass = lit([0.24, 0.28, 0.31], 0.08, 0.85, [1.0, 0.8, 0.58], 0.45);
  M.eauGlass = M.glass;
  M.roofSolar = roof([0.1, 0.1, 0.11], 0.6, 0.2);
  M.roofGravel = roof([0.27, 0.26, 0.25], 0.92);
  M.roofSoil = roof([0.23, 0.105, 0.055], 0.95);
  M.stadiumRoof = roof([0.12, 0.105, 0.097], 0.75, 0.05);
  M.copper = plain([0.42, 0.17, 0.08], 0.5, 0.6);
  M.arenaTrim = plain([0.025, 0.024, 0.023], 0.6, 0.3);
  M.metal = new THREE.MeshStandardNodeMaterial({ color: 0x8a8f94, roughness: 0.45, metalness: 0.7 });
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.5, metalness: 0, side: THREE.DoubleSide });
    const map = parsennAtlas();
    m.colorNode = texture(map, uv()).rgb;
    m.emissiveNode = texture(map, uv()).rgb.mul(glow.mul(0.6)); // (the casino's front and the stations' names at night)
    M.parsennSigns = m;
  }
  M.slide = plain([0.4, 0.42, 0.43], 0.3, 0.05);
  M.water = make(vec3(0.04, 0.26, 0.32), 0.04, 0.3);
  M.water.emissiveNode = vec3(0.05, 0.4, 0.55).mul(smoothstep(0.6, 1.3, iGlow).mul(0.8));
  M.ice = make(vec3(0.3, 0.37, 0.42), 0.2, 0.3, { transparent: true });
  M.ice.opacityNode = winter;
  M.ice.depthWrite = true;
  M.arenaGlass = lit([0.15, 0.17, 0.19], 0.08, 0.85, [1.0, 0.8, 0.58], 0.45);
  // (the stations' and the arcades' walls carry their kind in v's offset, see materials(): a lit band per row of windows
  // in each, none on the plain walls, v < −500)
  const lane = (v, lo, hi) => step(lo, v).mul(step(v, hi));
  const banded = (c, b, roughness, strength) => {
    const m = make(mix(c, vec3(0.03, 0.035, 0.04), b), roughness);
    m.emissiveNode = warm.mul(b).mul(glow.mul(strength));
    return m;
  };
  {
    const st = step(1500, V), v = V.sub(st.mul(2000)), open = step(-500, v);
    const fv = fract(v.sub(3.9).div(2.875));
    const block = lane(v, 0.5, 3.1).add(step(3.9, v).mul(step(v, 12.5)).mul(lane(fv, 0.3, 0.76)));
    // (the station building's grey panels without windows: its glass is geometry)
    M.dorf = banded(mix(vec3(0.7, 0.69, 0.67), vec3(0.22, 0.225, 0.23), st), block.mul(float(1).sub(st)).mul(open), 0.6, 0.45);
  }
  M.dorfTrim = plain([0.06, 0.063, 0.068], 0.6, 0.2);
  M.dorfPink = plain([0.46, 0.29, 0.28], 0.88);
  {
    const hb = step(3500, V), bs = step(1500, V).mul(float(1).sub(hb)), v = V.sub(bs.mul(2000)).sub(hb.mul(4000)), open = step(-500, v);
    const b = mix(mix(lane(v, 0.85, 2.05).add(lane(v, 2.45, 3.65)), lane(v, 1.2, 3.4), bs), lane(v, 1.0, 7.0), hb).mul(open);
    M.platz = banded(vec3(0.64, 0.54, 0.32), b, 0.85, 0.4);
  }
  {
    const sh = step(1500, V), v = V.sub(sh.mul(2000)), open = step(-500, v);
    M.arcade = banded(vec3(0.74, 0.72, 0.69), lane(v, 0.15, 3.35).add(lane(v, 3.55, 4.5)).mul(sh).mul(open), 0.88, 0.35);
    M.arcade.emissiveNode = M.arcade.emissiveNode.add(arcadeLight(M.arcade.colorNode)); // (the paving stays without: it shares its shader)
  }
  M.brick = plain([0.36, 0.11, 0.065], 0.9);
  M.redSquare = plain([0.46, 0.15, 0.1], 0.8);
  M.platform = make(snowRoof(mix(mix(vec3(0.1, 0.1, 0.102), vec3(0.42, 0.41, 0.39), step(4000, V)), vec3(0.8, 0.8, 0.78), step(5500, V))), 0.9);
  return M;
}

function materials() {
  const M = QUALITY.simpleMaterials ? simpleMaterials() : fullMaterials();
  M.eauTrim = SIMPLE_SKINS.colouredRoof(0.8); // (boards, metal, paving, each in its colour; white on top in winter)
  return M;
}
function fullMaterials() {
  const U = uv().x, V = uv().y;
  // pattern detail fades out with distance (no shimmer far off)
  const near = fade(120, 380);
  // (boards and seams: a few centimetres, gone sooner)
  const fine = fade(18, 60);
  const noise = worldNoise;
  const weather = noise(0.3);
  // Windows only on walls whose v is ≥ 0 (plinths and closed walls carry v − 1000)
  const windowed = step(0, V);
  const iGlow = cityUniforms.uInteriorGlow;
  const glow = nightGlow();
  // A window cell lit or dark, re-rolled every 5–15 min; mostly warm, now and then cooler (offices, screens)
  const tone = (c) => mix(mix(vec3(1.0, 0.58, 0.26), vec3(1.0, 0.72, 0.42), step(0.55, c)), vec3(0.75, 0.82, 1.0), step(0.88, c));
  const lit = (cx, cy, seed, share = 0.6) => litWindow(cx, cy, seed, { share, late: share * 0.7, tone });
  const M = {};
  // Larch boards, vertical, 11 cm, honey to silver-brown; ribbon windows where windowed (the north wing)
  // (`larchOld`: red-brown and streaked by the weather, the hall's and the slide's court's south sides)
  for (const [key, dark, light, seam] of [['larch', vec3(0.24, 0.12, 0.05), vec3(0.36, 0.2, 0.09), fine], ['larchOld', vec3(0.07, 0.033, 0.019), vec3(0.2, 0.09, 0.046), fade(10, 34)]]) {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.82, metalness: 0 });
    const board = floor(U.div(0.11));
    const gap = smoothstep(0.8, 0.92, fract(U.div(0.11))).mul(seam);
    const tone = hash(board.add(17)).sub(0.5).mul(0.3).mul(seam).add(0.5).add(weather.sub(0.5).mul(0.1));
    const wood = mix(dark, light, tone).mul(float(1).sub(gap.mul(0.5)));
    const floorV = fract(V.div(3.8)), band = smoothstep(0.34, 0.36, floorV).mul(smoothstep(0.76, 0.74, floorV)).mul(windowed);
    const mull = smoothstep(0.455, 0.475, abs(fract(U.div(1.6)).sub(0.5))).mul(near);
    m.colorNode = mix(wood, mix(vec3(0.02, 0.025, 0.03), vec3(0.08, 0.06, 0.05), mull), band);
    m.roughnessNode = mix(float(0.82), float(0.15), band);
    m.emissiveNode = lit(floor(U.div(3.2)), floor(V.div(3.8)), 3, 0.55).mul(band).mul(float(1).sub(mull)).mul(glow.mul(1.2));
    M[key] = m;
  }
  // Board-marked concrete (Gisel), ribbon windows on every floor (3.8 m) with mullions every 1.25 m
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0 });
    const boards = smoothstep(0.42, 0.5, abs(fract(V.div(0.24)).sub(0.5))).mul(fine);
    const conc = mix(vec3(0.19, 0.185, 0.175), vec3(0.27, 0.265, 0.25), weather.mul(0.7).add(noise(2.1).mul(0.3))).mul(float(1).sub(boards.mul(0.12)));
    const floorV = fract(V.div(3.8)), band = smoothstep(0.37, 0.39, floorV).mul(smoothstep(0.8, 0.78, floorV)).mul(windowed);
    const mull = smoothstep(0.45, 0.475, abs(fract(U.div(1.25)).sub(0.5))).mul(near);
    const glassC = mix(vec3(0.015, 0.02, 0.026), vec3(0.06, 0.065, 0.07), noise(0.05));
    m.colorNode = mix(conc, mix(glassC, vec3(0.06, 0.06, 0.06), mull), band);
    m.roughnessNode = mix(float(0.9), float(0.12), band.mul(float(1).sub(mull)));
    m.metalnessNode = band.mul(float(1).sub(mull)).mul(0.6);
    m.emissiveNode = lit(floor(U.div(5)), floor(V.div(3.8)), 7, 0.5).mul(band).mul(float(1).sub(mull)).mul(glow.mul(1.1));
    M.concrete = m;
  }
  // Dark-stained timber (eau-là-là): horizontal boards, punched windows
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.8, metalness: 0 });
    const seam = smoothstep(0.42, 0.5, abs(fract(V.div(0.19)).sub(0.5))).mul(fine);
    const wood = mix(vec3(0.045, 0.026, 0.016), vec3(0.075, 0.042, 0.024), noise(1.3).mul(0.5).add(weather.mul(0.5))).mul(float(1).sub(seam.mul(0.4)));
    const wu = fract(U.div(3.0)), wv = fract(V.div(3.6));
    const win = smoothstep(0.2, 0.22, wu).mul(smoothstep(0.8, 0.78, wu)).mul(smoothstep(0.3, 0.32, wv)).mul(smoothstep(0.72, 0.7, wv)).mul(windowed);
    const frame = win.mul(float(1).sub(smoothstep(0.23, 0.25, wu).mul(smoothstep(0.77, 0.75, wu)).mul(smoothstep(0.33, 0.35, wv)).mul(smoothstep(0.69, 0.67, wv))));
    m.colorNode = mix(wood, mix(vec3(0.02, 0.025, 0.03), vec3(0.3, 0.17, 0.08), frame), win);
    m.roughnessNode = mix(float(0.8), float(0.15), win);
    m.emissiveNode = lit(floor(U.div(3)), floor(V.div(3.6)), 11, 0.65).mul(win.sub(frame)).mul(glow.mul(1.2));
    M.darkwood = m;
  }
  // White plaster (the Kongress Hotel): rows of windows with timber panels beside them; the podium (the ground floor)
  // with its dark shop windows
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0 });
    const plaster = mix(vec3(0.6, 0.6, 0.58), vec3(0.7, 0.7, 0.68), weather);
    const wu = fract(U.div(3.1)), wv = fract(V.sub(4.2).div(2.9));
    const upper = step(4.2, V).mul(windowed), podium = step(V, 4.2).mul(windowed);
    const win = smoothstep(0.1, 0.12, wu).mul(smoothstep(0.58, 0.56, wu)).mul(smoothstep(0.28, 0.3, wv)).mul(smoothstep(0.82, 0.8, wv)).mul(upper);
    const panel = smoothstep(0.6, 0.62, wu).mul(smoothstep(0.88, 0.86, wu)).mul(smoothstep(0.28, 0.3, wv)).mul(smoothstep(0.82, 0.8, wv)).mul(upper);
    const shop = smoothstep(0.08, 0.1, fract(U.div(4.5))).mul(smoothstep(0.92, 0.9, fract(U.div(4.5)))).mul(smoothstep(0.6, 0.7, V)).mul(smoothstep(3.3, 3.2, V)).mul(podium);
    const bar = smoothstep(0.03, 0.015, abs(wu.sub(0.34))).mul(win).mul(near);
    const glassC = vec3(0.02, 0.025, 0.03);
    let c = mix(plaster, vec3(0.32, 0.31, 0.3), podium.mul(0.6));
    c = mix(c, vec3(0.3, 0.16, 0.07), panel);
    c = mix(c, mix(glassC, vec3(0.65, 0.65, 0.63), bar), win.max(shop));
    m.colorNode = c;
    m.roughnessNode = mix(float(0.9), float(0.12), win.max(shop));
    m.emissiveNode = lit(floor(U.div(3.1)), floor(V.sub(4.2).div(2.9)), 13, 0.55).mul(win.mul(float(1).sub(bar)).add(shop.mul(0.8))).mul(glow.mul(1.2));
    M.plaster = m;
  }
  // Curtain-wall glass: mullions every 1.6 m, transoms every 1.9 m (timber-brown on the arena's gables, which share it),
  // reflecting the sky; lit from inside at night (the panes by bay and floor)
  // (the eau-là-là's: wide panes between dark brown transoms every 1.1 m)
  for (const [key, wide, high, mid, post, rail, brown] of [['glass', 1.6, 1.9, 0, 0.455, 0.45, vec3(0.16, 0.085, 0.04)], ['eauGlass', 3.1, 1.1, 0.5, 0.48, 0.42, vec3(0.06, 0.036, 0.026)]]) {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.08, metalness: 0.85 });
    const mu = abs(fract(U.div(wide).add(mid)).sub(0.5)), mv = abs(fract(V.div(high)).sub(0.5));
    const frame = smoothstep(post, post + 0.015, mu).max(smoothstep(rail, rail + 0.02, mv)).mul(near.mul(0.85).add(0.15));
    const pane = hash(floor(U.div(wide)).mul(13.1).add(floor(V.div(high)).mul(7.3)));
    const tint = mix(vec3(0.2, 0.25, 0.28), vec3(0.28, 0.32, 0.34), pane.mul(near));
    m.colorNode = mix(tint, brown, frame);
    m.metalnessNode = mix(float(0.9), float(0.05), frame);
    m.roughnessNode = mix(float(0.06).add(pane.mul(0.05)), float(0.7), frame);
    const inside = lit(floor(U.div(6.4)), floor(V.div(3.8)), 19, 0.8).mul(0.6).add(vec3(1.0, 0.82, 0.6).mul(0.35));
    m.emissiveNode = inside.mul(float(1).sub(frame)).mul(glow.mul(0.7));
    M[key] = m;
  }
  // Roofs: rows of solar panels along Gisel's grid; gravel; the arena's standing-seam roof (brown-grey); all snowed on
  {
    const g = KONGRESS.gridAngle, cs = Math.cos(g), sn = Math.sin(g);
    const rx = positionWorld.x.mul(cs).add(positionWorld.z.mul(sn)), rz = positionWorld.z.mul(cs).sub(positionWorld.x.mul(sn));
    const row = fract(rz.div(2.2)), cell = fract(rx.div(1.05));
    const panel = smoothstep(0.02, 0.05, row).mul(smoothstep(0.78, 0.75, row)).mul(smoothstep(0.02, 0.04, cell)).mul(smoothstep(0.98, 0.96, cell));
    const gravel = mix(vec3(0.22, 0.21, 0.2), vec3(0.32, 0.31, 0.29), noise(1.7).mul(0.6).add(weather.mul(0.4)));
    const pv = mix(vec3(0.02, 0.028, 0.05), vec3(0.04, 0.05, 0.08), smoothstep(0.4, 0.5, row));
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.6, metalness: 0.2 });
    const p = panel.mul(near.mul(0.6).add(0.4));
    m.colorNode = snowyRoof(mix(gravel, pv, p), float(1));
    m.roughnessNode = mix(float(0.9), float(0.22), p.mul(float(1).sub(winter)));
    M.roofSolar = m;
    const r2 = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
    r2.colorNode = snowyRoof(gravel, float(1));
    M.roofGravel = r2;
    M.roofSoil = SIMPLE_SKINS.snowRoof([0.23, 0.105, 0.055], 0.95); // (the annex's planting soil)
    const r3 = new THREE.MeshStandardNodeMaterial({ roughness: 0.7, metalness: 0.1 });
    const seam = smoothstep(0.44, 0.5, abs(fract(U.div(0.55)).sub(0.5))).mul(fine);
    // (grey-brown shingles, the photograph of 2022; a course every 0.3 m, the shingles 0.55 m wide, staggered)
    const course = floor(V.div(0.3)), shingle = hash(floor(U.div(0.55).add(course.mul(0.5))).add(course.mul(13.7)));
    const lap = smoothstep(0.85, 1.0, fract(V.div(0.3))).mul(fine);
    const metal = mix(vec3(0.085, 0.075, 0.07), vec3(0.15, 0.135, 0.125), weather.mul(0.6).add(shingle.mul(fine).mul(0.4))).mul(float(1).sub(lap.mul(0.3)).add(seam.mul(0.1)));
    r3.colorNode = snowyRoof(metal, float(1));
    M.stadiumRoof = r3;
  }
  M.metal = new THREE.MeshStandardNodeMaterial({ color: 0x8a8f94, roughness: 0.45, metalness: 0.7 });
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.45, metalness: 0.6 });
    m.colorNode = mix(vec3(0.36, 0.13, 0.06), vec3(0.5, 0.22, 0.1), weather);
    M.copper = m;
  }
  // Bahnhof Davos Dorf: the station building's dark fascia and posts, the block's pink projection
  M.dorfTrim = new THREE.MeshStandardNodeMaterial({ color: new THREE.Color().setRGB(0.06, 0.063, 0.068), roughness: 0.6, metalness: 0.2 });
  M.dorfPink = new THREE.MeshStandardNodeMaterial({ color: new THREE.Color().setRGB(0.46, 0.29, 0.28), roughness: 0.88, metalness: 0 });
  // The arena's trims (the verges, the fascia over the glass band): near-black metal
  M.arenaTrim = new THREE.MeshStandardNodeMaterial({ color: 0x1c1b1a, roughness: 0.55, metalness: 0.4 });
  // The stations' and the arena's signs: one canvas atlas (parsennAtlas), lit at night
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.5, metalness: 0, side: THREE.DoubleSide });
    const map = parsennAtlas();
    m.colorNode = texture(map, uv()).rgb;
    m.emissiveNode = texture(map, uv()).rgb.mul(vec3(1.0, 0.95, 0.88)).mul(smoothstep(0.6, 1.3, iGlow).mul(0.85));
    M.parsennSigns = m;
  }
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.3, metalness: 0.05 });
    const stripe = step(0.5, fract(U.div(3.0)));
    m.colorNode = mix(vec3(0.75, 0.78, 0.8), vec3(0.02, 0.02, 0.025), stripe.mul(0.85));
    M.slide = m;
  }
  // Pool water (heated: open all year), lit from below at night
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.04, metalness: 0.3 });
    const ripple = mx_noise_float(vec3(positionWorld.x.mul(0.8), positionWorld.z.mul(0.8), time.mul(0.4))).mul(0.5).add(0.5);
    m.colorNode = mix(vec3(0.02, 0.2, 0.26), vec3(0.06, 0.32, 0.38), ripple);
    m.emissiveNode = vec3(0.05, 0.4, 0.55).mul(ripple.mul(0.5).add(0.6)).mul(smoothstep(0.6, 1.3, iGlow));
    M.water = m;
  }
  // The Natureisbahn's ice, only in winter (fades in and out with the season)
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.08, metalness: 0.45, transparent: true });
    const scratch = mx_noise_float(vec3(positionWorld.x.mul(3.0), positionWorld.z.mul(0.4), 0)).mul(0.5).add(0.5);
    const blotch = mx_noise_float(positionWorld.mul(0.06)).mul(0.5).add(0.5);
    // dark, glossy black ice where it was flooded last, scratched grey-white where it is skated
    const skated = smoothstep(0.45, 0.85, blotch.mul(0.6).add(scratch.mul(0.4)));
    m.colorNode = mix(vec3(0.16, 0.22, 0.27), vec3(0.5, 0.57, 0.62), skated);
    m.roughnessNode = mix(float(0.04), float(0.4), skated);
    m.metalnessNode = mix(float(0.4), float(0.08), skated);
    m.opacityNode = winter;
    m.depthWrite = true;
    M.ice = m;
  }
  // A rectangle of the wall's uv (u0–u1 along, v0–v1 up) as a 0/1 mask
  const box = (u, v, u0, u1, v0, v1) => step(u0, u).mul(step(u, u1)).mul(step(v0, v)).mul(step(v, v1));
  // The Eisstadion's glazing (the gables, the north stand's glass band, the annex): tall narrow panes in near-black
  // frames, a transom every 2.6 m, reflecting the sky; lit from inside at night
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.08, metalness: 0.85 });
    const mu = abs(fract(U.div(1.3)).sub(0.5)), mv = abs(fract(V.div(2.6)).sub(0.5));
    const frame = smoothstep(0.44, 0.46, mu).max(smoothstep(0.465, 0.48, mv)).mul(near.mul(0.85).add(0.15));
    const pane = hash(floor(U.div(1.3)).mul(13.1).add(floor(V.div(2.6)).mul(7.3)));
    const tint = mix(vec3(0.13, 0.16, 0.18), vec3(0.2, 0.23, 0.25), pane.mul(near));
    m.colorNode = mix(tint, vec3(0.018, 0.016, 0.015), frame);
    m.metalnessNode = mix(float(0.9), float(0.1), frame);
    m.roughnessNode = mix(float(0.05).add(pane.mul(0.05)), float(0.6), frame);
    const inside = lit(floor(U.div(5.2)), floor(V.div(3.8)), 29, 0.8).mul(0.6).add(vec3(1.0, 0.82, 0.6).mul(0.35));
    m.emissiveNode = inside.mul(float(1).sub(frame)).mul(glow.mul(0.7));
    M.arenaGlass = m;
  }
  // Bahnhof Davos Dorf. v < 1500: the block: fine white tiles (0.62 × 0.31 m, staggered), the station's ground floor
  // (3.9 m, glazed in bays of 3 m), on each upper floor (2.875 m) a column per 3 m bay of one kind all the way up: a
  // window behind a red-brown roller shutter, a small window in a red-brown frame, a closed bay, or a glazed loggia over
  // its red-brown parapet. v ≥ 1500: the station building (v − 2000): grey panels, a dark plinth (the user's
  // photograph, December 2026)
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.6, metalness: 0 });
    const st = step(1500, V), v0 = V.sub(st.mul(2000)), plain = step(v0, -500), v = v0.add(plain.mul(1000)), open = float(1).sub(plain);
    const red = vec3(0.15, 0.022, 0.02), glassC = vec3(0.025, 0.03, 0.035);
    // the block
    const row = floor(v.div(0.31)), tu = fract(U.div(0.62).add(row.mul(0.5)));
    const joint = step(fract(v.div(0.31)), 0.045).max(step(tu, 0.025)).mul(fine);
    const tiles = mix(vec3(0.72, 0.72, 0.7), vec3(0.79, 0.79, 0.77), hash(row.mul(17.3).add(floor(U.div(0.62).add(row.mul(0.5))))).mul(fine).mul(0.6).add(weather.mul(0.4))).mul(float(1).sub(joint.mul(0.18)));
    const bay = floor(U.div(3.0)), bu = fract(U.div(3.0)).mul(3.0), kind = hash(bay.mul(7.13).add(3.1));
    const gf = step(v, 3.9).mul(open), upper = step(3.9, v).mul(step(v, 12.5)).mul(open);
    const fl = floor(v.sub(3.9).div(2.875)), fv = fract(v.sub(3.9).div(2.875)).mul(2.875);
    const shutterK = step(kind, 0.32), smallK = step(0.32, kind).mul(step(kind, 0.6)), loggiaK = step(0.72, kind);
    const shutter = box(bu, fv, 0.75, 2.25, 0.75, 2.2).mul(shutterK).mul(upper);
    const reveal = box(bu, fv, 0.68, 2.32, 0.68, 2.27).mul(shutterK).mul(upper).sub(shutter);
    const slats = step(0.5, fract(fv.div(0.07))).mul(fine);
    const small = box(bu, fv, 1.1, 1.9, 0.8, 2.2).mul(smallK).mul(upper);
    const smallFrame = small.sub(box(bu, fv, 1.17, 1.83, 0.87, 2.13).mul(smallK).mul(upper));
    const loggia = box(bu, fv, 0.25, 2.75, 0.95, 2.6).mul(loggiaK).mul(upper);
    const parapet = box(bu, fv, 0.25, 2.75, 0.05, 0.95).mul(loggiaK).mul(upper);
    const logMull = smoothstep(0.455, 0.475, abs(fract(bu.sub(0.25).div(0.833)).sub(0.5))).mul(loggia).mul(near);
    const gWin = box(bu, v, 0.35, 2.65, 0.5, 3.1).mul(gf), gFrame = gWin.sub(box(bu, v, 0.45, 2.55, 0.6, 3.0).mul(gf));
    let cb = mix(tiles, vec3(0.5, 0.51, 0.5), gf.mul(float(1).sub(gWin)));
    cb = mix(cb, red.mul(float(0.65).add(slats.mul(0.25))), shutter);
    cb = mix(cb, vec3(0.6, 0.6, 0.58), reveal);
    cb = mix(cb, glassC, small.max(loggia).max(gWin));
    cb = mix(cb, red, smallFrame.max(parapet).max(logMull));
    cb = mix(cb, vec3(0.3, 0.31, 0.31), gFrame);
    const glassB = small.sub(smallFrame).max(loggia.sub(logMull)).max(gWin.sub(gFrame));
    // the station building: grey panels (2.4 × 0.66 m, staggered) with dark joints, a dark plinth; its windows and doors
    // are geometry
    const sb = floor(U.div(2.4)), prow = floor(v.div(0.66)), pu = fract(U.div(2.4).add(prow.mul(0.5)));
    const pj = step(fract(v.div(0.66)), 0.03).max(step(pu, 0.012)).mul(near);
    const panel = mix(vec3(0.2, 0.205, 0.21), vec3(0.25, 0.255, 0.26), hash(prow.mul(11.3).add(floor(U.div(2.4).add(prow.mul(0.5))))).mul(near).mul(0.7).add(weather.mul(0.3)));
    let cs = panel.mul(float(1).sub(pj.mul(0.45)));
    cs = mix(cs, vec3(0.07, 0.074, 0.08), step(v, 0.15));
    const glassS = float(0);
    m.colorNode = mix(cb, cs, st);
    const glass = mix(glassB, glassS, st);
    m.roughnessNode = mix(mix(float(0.45), float(0.7), st), float(0.1), glass);
    m.metalnessNode = glass.mul(0.5);
    m.emissiveNode = lit(mix(bay, sb.add(50), st), mix(fl, float(-1), st.max(gf)), 31, 0.55).mul(glass).mul(glow.mul(1.2));
    M.dorf = m;
  }
  // Bahnhof Davos Platz: cream render. v ≥ 3500: the hall's street front (v − 4000 over the base's roof): vertical ribs
  // to 1 m, then the great window grid (panes 1.2 × 1.6 m in cream frames) up to 7 m; 1500 ≤ v < 3500: the base storey
  // (v − 2000 over the ground): white pilasters every 3.6 m, pairs of tall windows in white frames between them (now and
  // then a door), a grey plinth; v < 1500: the upper walls over the base's roof: a copper-brown band at their foot, two
  // rows of windows in white frames, one per 2.6 m
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.85, metalness: 0 });
    const hb = step(3500, V), bs = step(1500, V).mul(float(1).sub(hb));
    const v0 = V.sub(bs.mul(2000)).sub(hb.mul(4000)), plain = step(v0, -500), v = v0.add(plain.mul(1000)), open = float(1).sub(plain);
    const cream = mix(vec3(0.62, 0.52, 0.3), vec3(0.7, 0.6, 0.36), weather.mul(0.7).add(noise(1.9).mul(0.3)));
    const white = vec3(0.78, 0.77, 0.72), glassC = vec3(0.07, 0.085, 0.1);
    // base storey
    const pb = floor(U.div(3.6)), pu = fract(U.div(3.6)).mul(3.6), door = step(hash(pb.mul(3.3).add(0.7)), 0.18);
    const pil = step(pu, 0.5).mul(step(0.5, v));
    const w2 = box(pu, v, 0.85, 1.85, 1.2, 3.4).max(box(pu, v, 2.15, 3.15, 1.2, 3.4)).mul(float(1).sub(door)).max(box(pu, v, 1.0, 3.0, 0.0, 2.9).mul(door)).mul(open);
    const w2in = box(pu, v, 0.95, 1.75, 1.3, 3.3).max(box(pu, v, 2.25, 3.05, 1.3, 3.3)).mul(float(1).sub(door)).max(box(pu, v, 1.1, 2.9, 0.0, 2.8).mul(door)).mul(open);
    let cB = mix(cream, vec3(0.42, 0.4, 0.36), step(v, 0.5));
    cB = mix(cB, white, pil.max(w2.sub(w2in)));
    cB = mix(cB, glassC, w2in);
    // upper walls
    const ub = floor(U.div(2.6)), uu = fract(U.div(2.6)).mul(2.6);
    const uw = box(uu, v, 0.85, 1.75, 0.85, 2.05).max(box(uu, v, 0.85, 1.75, 2.45, 3.65)).mul(open);
    const uwin = box(uu, v, 0.93, 1.67, 0.93, 1.97).max(box(uu, v, 0.93, 1.67, 2.53, 3.57)).mul(open);
    const cross = smoothstep(0.03, 0.012, abs(uu.sub(1.3))).mul(uwin).mul(near);
    let cU = mix(cream, vec3(0.16, 0.075, 0.035), step(v, 0.45));
    cU = mix(cU, white, uw.sub(uwin).max(cross));
    cU = mix(cU, glassC, uwin.mul(float(1).sub(cross)));
    // the hall's grid
    const rib = smoothstep(0.38, 0.5, abs(fract(U.div(0.3)).sub(0.5))).mul(fine);
    const grid = step(1.0, v).mul(step(v, 7.0)).mul(open);
    const gf = smoothstep(0.43, 0.455, abs(fract(U.div(1.2)).sub(0.5))).max(smoothstep(0.44, 0.46, abs(fract(v.sub(1.0).div(1.6)).sub(0.5)))).mul(grid);
    let cH = mix(cream.mul(float(1).sub(rib.mul(0.12))), glassC, grid);
    cH = mix(cH, white.mul(0.95), gf);
    const glassH = grid.sub(gf).max(0), glassBase = w2in, glassUp = uwin.mul(float(1).sub(cross));
    m.colorNode = mix(mix(cU, cB, bs), cH, hb);
    const glass = mix(mix(glassUp, glassBase, bs), glassH, hb);
    m.roughnessNode = mix(float(0.85), float(0.1), glass);
    m.metalnessNode = glass.mul(0.7);
    const cellU = mix(mix(ub, pb.mul(2).add(step(2.0, pu)), bs), floor(U.div(2.4)), hb), cellV = mix(floor(v.div(1.6)), float(-3), bs);
    m.emissiveNode = lit(cellU, cellV, 37, 0.55).mul(glass).mul(glow.mul(1.2)).add(vec3(1.0, 0.85, 0.65).mul(glassH).mul(glow.mul(0.25)));
    M.platz = m;
  }
  // The Arkadenplatz's wings: white render. v < 1500: the outer walls over the square: over the arcades (4.7 m) a
  // frieze with a painted panel every 6.8 m and a row of small dark openings under it. v ≥ 1500: the walls behind the
  // arcades (v − 2000): red shop fronts in bays of 3.4 m, a mullion and a transom each, the mezzanine's windows in red
  // frames over them
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.88, metalness: 0 });
    const sh = step(1500, V), v0 = V.sub(sh.mul(2000)), plain = step(v0, -500), v = v0.add(plain.mul(1000)), open = float(1).sub(plain);
    const plaster = mix(vec3(0.72, 0.7, 0.67), vec3(0.79, 0.77, 0.74), weather.mul(0.8).add(noise(2.3).mul(0.2)));
    const red = vec3(0.4, 0.045, 0.02), glassC = vec3(0.03, 0.035, 0.04);
    const fu = fract(U.div(6.8)).mul(6.8), pid = floor(U.div(6.8));
    const panel = box(fu, v, 3.0, 3.75, 5.35, 6.5).mul(open), panelIn = box(fu, v, 3.08, 3.67, 5.43, 6.42).mul(open);
    const figure = smoothstep(0.32, 0.18, abs(fu.sub(3.375))).mul(smoothstep(5.55, 5.65, v)).mul(smoothstep(6.35, 6.2, v));
    const pc = mix(vec3(0.5, 0.36, 0.1), vec3(0.08, 0.13, 0.3), step(0.5, hash(pid.add(4.1))));
    const dot = box(fract(U.div(3.4)).mul(3.4), v, 1.55, 1.85, 4.95, 5.25).mul(open);
    let cO = mix(plaster, vec3(0.3, 0.27, 0.22), panel.sub(panelIn));
    cO = mix(cO, mix(pc, vec3(0.75, 0.68, 0.55), figure.mul(0.7)), panelIn);
    cO = mix(cO, vec3(0.08, 0.08, 0.08), dot);
    const bu = fract(U.div(3.4)).mul(3.4), sb = floor(U.div(3.4));
    const shop = box(bu, v, 0.3, 3.1, 0.15, 3.35).mul(open), shopIn = box(bu, v, 0.42, 2.98, 0.15, 3.23).mul(open);
    const bars = smoothstep(0.04, 0.02, abs(bu.sub(1.7))).max(smoothstep(0.04, 0.02, abs(v.sub(2.55)))).mul(shopIn).mul(near);
    const mez = box(bu, v, 0.6, 2.8, 3.55, 4.5).mul(open), mezIn = box(bu, v, 0.7, 2.7, 3.63, 4.42).mul(open);
    const mBar = smoothstep(0.035, 0.015, abs(bu.sub(1.7))).mul(mezIn).mul(near);
    let cS = mix(plaster, red, shop.sub(shopIn).max(mez.sub(mezIn)).max(bars).max(mBar));
    const glassS = shopIn.sub(bars).max(mezIn.sub(mBar)).max(0);
    cS = mix(cS, glassC, glassS);
    m.colorNode = mix(cO, cS, sh);
    const glass = glassS.mul(sh);
    m.roughnessNode = mix(float(0.88), float(0.1), glass);
    m.metalnessNode = glass.mul(0.5);
    m.emissiveNode = lit(sb, step(3.45, v), 41, 0.75).mul(glass).mul(glow.mul(1.3)).add(vec3(1.0, 0.8, 0.55).mul(shopIn.sub(bars).max(0)).mul(sh).mul(smoothstep(0.45, 1.1, iGlow).mul(0.35))).add(arcadeLight(m.colorNode));
    M.arcade = m;
  }
  // The Kulturplatz: brick (0.25 × 0.075 m, staggered) between concrete pilasters every 5.8 m, a light frieze over it
  // (from 5.4 m) with a small square recess every 2.9 m
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0 });
    const v = V.add(step(V, -500).mul(1000));
    const course = floor(v.div(0.075)), bx = U.div(0.25).add(course.mul(0.5));
    const mortar = step(fract(v.div(0.075)), 0.14).max(step(fract(bx), 0.06)).mul(fine);
    const brick = mix(vec3(0.3, 0.085, 0.05), vec3(0.42, 0.14, 0.08), hash(floor(bx).add(course.mul(31.7))).mul(fine).mul(0.7).add(weather.mul(0.3)));
    const wall = mix(brick, vec3(0.42, 0.38, 0.34), mortar.mul(0.8));
    const pu = fract(U.div(5.8)).mul(5.8), pil = step(pu, 0.75);
    const frieze = step(5.4, v), recess = box(fract(U.div(2.9)).mul(2.9), v, 1.3, 1.6, 5.9, 6.3);
    let c = mix(wall, mix(vec3(0.46, 0.45, 0.43), vec3(0.52, 0.51, 0.49), weather), pil);
    c = mix(c, mix(vec3(0.5, 0.42, 0.31), vec3(0.56, 0.48, 0.36), weather), frieze);
    c = mix(c, vec3(0.2, 0.17, 0.13), recess.mul(frieze));
    m.colorNode = c;
    M.brick = m;
  }
  // The square's red paving: slabs of 1.6 m along the square's edges (turned 16° against the grid), cleared in winter
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.8, metalness: 0 });
    const a = 0.278, cs = Math.cos(a), sn = Math.sin(a);
    const px = positionWorld.x.mul(cs).add(positionWorld.z.mul(sn)), pz = positionWorld.z.mul(cs).sub(positionWorld.x.mul(sn));
    const joint = step(fract(px.div(1.6)), 0.012).max(step(fract(pz.div(1.6)), 0.012)).mul(fine);
    const slab = hash(floor(px.div(1.6)).mul(7.7).add(floor(pz.div(1.6)).mul(3.1)));
    const c = mix(vec3(0.42, 0.13, 0.08), vec3(0.5, 0.18, 0.11), slab.mul(fine).mul(0.5).add(weather.mul(0.5))).mul(float(1).sub(joint.mul(0.35)));
    m.colorNode = c; // (cleared of snow in winter, like the streets)
    m.emissiveNode = arcadeLight(c);
    M.redSquare = m;
  }
  // The stations' platforms: asphalt on top, concrete at their edges (the walls: normal not up); v ≥ 4000: the light edge
  // stones along the tracks, v ≥ 5500: the white safety line
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0 });
    const asphalt = mix(vec3(0.075, 0.075, 0.078), vec3(0.12, 0.12, 0.122), noise(1.1).mul(0.5).add(weather.mul(0.5)));
    const side = smoothstep(0.6, 0.3, normalWorld.y);
    let c = mix(asphalt, mix(vec3(0.34, 0.33, 0.31), vec3(0.42, 0.41, 0.39), weather), side);
    c = mix(c, mix(vec3(0.46, 0.45, 0.43), vec3(0.54, 0.53, 0.5), weather), step(4000, V));
    c = mix(c, vec3(0.8, 0.8, 0.78), step(5500, V));
    m.colorNode = snowyRoof(c, float(0.6));
    M.platform = m;
  }
  return M;
}

// The stations', the arena's and the casino's signs, in one small canvas (logical 512 × 512 px; half that on the mobile profile): the
// RhB's name plates (white on blue), the red "Rhätische Bahn" plate, the kiosk's, a platform clock, the arena's
// lettering over its doors. (It held the Parsennbahn station's lettering too, which js/parsennbahn-tal.js draws now.)
const PARSENN_ATLAS = {
  W: 512, H: 512,
  dorfName: [0, 0, 256, 48], platzName: [256, 0, 256, 48], rhb: [0, 48, 256, 48], kiosk: [256, 48, 256, 48],
  clock: [0, 96, 96, 96], arena: [96, 96, 416, 40],
  // Davos Dorf's station building: the migrolino's lettering, the tourist board, the WC sign, the blue blade sign
  migrolino: [96, 136, 208, 60], posters: [304, 136, 208, 74], wc: [96, 200, 52, 52], stationSign: [152, 200, 28, 56],
  // the casino on the Arkadenplatz: the name on the fascia, the panel and the screen on the Promenade, a pair of panes with the
  // star, the door, the bar's window, the bar's and the door's signs; plain colours for its frames, panes, lit glass, lamps
  casinoName: [0, 258, 512, 66], casinoPanel: [0, 328, 208, 84], casinoScreen: [212, 328, 208, 104], casinoStar: [0, 416, 132, 94],
  casinoDoor: [212, 436, 110, 74], casinoBar: [326, 436, 110, 74], casinoSports: [136, 416, 72, 44], casinoSmall: [136, 464, 72, 44],
  black: [440, 330, 24, 24], frosted: [472, 330, 24, 24], lit: [440, 362, 24, 24], white: [472, 362, 24, 24], brass: [440, 394, 24, 24]
};
// The casino's star, our own: a snow star of twelve rays round an open middle
function snowStar(g, x, y, r, colour) {
  g.save(); g.translate(x, y); g.strokeStyle = colour; g.lineCap = 'butt'; g.lineWidth = r * 0.13;
  for (let i = 0; i < 12; i++) {
    g.rotate(Math.PI / 6);
    g.beginPath(); g.moveTo(0, -r * 0.36); g.lineTo(0, -r * (i % 2 ? 0.78 : 1)); g.stroke();
    if (i % 2) continue;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, -r * 0.6); g.lineTo(s * r * 0.24, -r * 0.84); g.stroke(); }
  }
  g.beginPath(); g.arc(0, 0, r * 0.36, 0, Math.PI * 2); g.stroke();
  g.restore();
}
function drawCasino(g, A, box, text) {
  const BLACK = '#121417', WHITE = '#f4f1ea', RED = '#d8232a', FROST = '#b4acb0';
  const cell = (r, bg, draw) => { g.save(); g.beginPath(); g.rect(...r); g.clip(); box(r, bg); g.translate(r[0], r[1]); draw?.(r[2], r[3]); g.restore(); };
  for (const [r, c] of [[A.black, BLACK], [A.frosted, FROST], [A.lit, '#d6ecf4'], [A.white, '#fff6e4'], [A.brass, '#b08a4a']]) box(r, c);
  cell(A.casinoName, BLACK, () => {
    snowStar(g, 62, 33, 27, WHITE);
    text('CASINO', 208, 35, '400 46px "Avenir Next", Avenir, Futura, Inter, Arial, sans-serif', WHITE);
    text('DAVOS', 394, 35, '800 46px "Avenir Next", Avenir, Futura, Inter, Arial, sans-serif', WHITE);
  });
  cell(A.casinoPanel, BLACK, (w) => {
    const s = g.createLinearGradient(0, 0, 0, 40); s?.addColorStop?.(0, 'rgba(150, 205, 225, 0.55)'); s?.addColorStop?.(1, 'rgba(150, 205, 225, 0)');
    g.fillStyle = s || BLACK; g.fillRect(30, 0, w - 60, 40);
    snowStar(g, 50, 46, 26, WHITE);
    text('CASINO', 134, 32, '400 25px "Avenir Next", Avenir, Futura, Inter, Arial, sans-serif', WHITE);
    text('DAVOS', 134, 60, '800 31px "Avenir Next", Avenir, Futura, Inter, Arial, sans-serif', WHITE);
  });
  // the screen: a wheel between a hand of cards and a stack of chips
  cell(A.casinoScreen, '#1c0608', (w, h) => {
    const cx = w / 2, cy = h * 0.52;
    for (let i = 0; i < 24; i++) { g.fillStyle = i % 2 ? RED : '#1a1a1d'; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, 42, (i / 24) * Math.PI * 2, ((i + 1) / 24) * Math.PI * 2); g.fill(); }
    g.strokeStyle = '#e2b34e'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, 43, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#6a3a1c'; g.beginPath(); g.arc(cx, cy, 25, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#e2b34e'; g.beginPath(); g.arc(cx, cy, 6, 0, Math.PI * 2); g.fill();
    for (const [a, c, t] of [[-0.24, '#1a1a1d', 'A'], [0.12, RED, 'K']]) {
      g.save(); g.translate(34 + a * 26, 60); g.rotate(a); g.fillStyle = '#f8f5ee'; g.fillRect(-15, -26, 30, 46);
      text(t, 0, -4, '800 26px Georgia, serif', c); g.restore();
    }
    for (const [x, n, c] of [[164, 4, RED], [186, 6, '#2f7f5f'], [175, 3, '#e2b34e']]) for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? '#f4efe4' : c; g.fillRect(x - 11, 86 - i * 7, 22, 6); }
  });
  cell(A.casinoStar, FROST, (w, h) => { snowStar(g, w / 2, h * 0.56, 42, '#e6dcc0'); g.fillStyle = BLACK; g.fillRect(w / 2 - 3, 0, 6, h); });
  // the door: two glass leaves, warm light and the brass of the room behind them
  const inside = (w, h) => {
    const l = g.createLinearGradient(0, 0, 0, h); l?.addColorStop?.(0, '#f3c98a'); l?.addColorStop?.(0.55, '#a5622f'); l?.addColorStop?.(1, '#4a2a18');
    g.fillStyle = l || '#a5622f'; g.fillRect(0, 0, w, h);
  };
  cell(A.casinoDoor, BLACK, (w, h) => {
    inside(w, h);
    g.fillStyle = '#5d3218'; g.fillRect(8, 14, 15, 50); g.fillRect(w - 24, 14, 15, 50); g.fillStyle = '#ffe6b8'; for (const x of [34, 55, 76]) g.fillRect(x - 4, 10, 8, 3);
    g.fillStyle = BLACK; for (const x of [0, w / 2 - 3, w - 5]) g.fillRect(x, 0, 6, h); g.fillRect(0, 0, w, 5); g.fillRect(0, h - 4, w, 4);
    g.fillStyle = '#d9b36a'; g.fillRect(w / 2 - 9, 28, 3, 24); g.fillRect(w / 2 + 6, 28, 3, 24);
    snowStar(g, w * 0.26, h * 0.52, 11, 'rgba(255, 250, 240, 0.85)'); snowStar(g, w * 0.74, h * 0.52, 11, 'rgba(255, 250, 240, 0.85)');
  });
  cell(A.casinoBar, BLACK, (w, h) => {
    inside(w, h);
    g.fillStyle = '#123a63'; g.fillRect(26, 14, 58, 28); g.fillStyle = '#e9f3f8'; g.fillRect(28, 26, 54, 14); g.fillStyle = RED; g.fillRect(53, 26, 2, 14); g.fillStyle = '#1a1a1d'; g.fillRect(40, 31, 3, 5); g.fillRect(66, 30, 3, 5);
    for (let i = 0; i < 12; i++) { g.fillStyle = ['#3f8f5a', '#c98a2e', '#8f2f2a', '#dcd0b0'][i % 4]; g.fillRect(8 + i * 8, 48, 4, 11); }
    g.fillStyle = '#3a1f12'; g.fillRect(0, 59, w, 15); g.fillStyle = BLACK; for (const x of [0, w - 5]) g.fillRect(x, 0, 5, h); g.fillRect(0, 0, w, 4);
  });
  cell(A.casinoSports, BLACK, (w, h) => { text('SPORTS', w / 2, h / 2 - 8, '800 16px "Avenir Next", Avenir, Inter, Arial, sans-serif', WHITE); text('BAR', w / 2, h / 2 + 10, '800 16px "Avenir Next", Avenir, Inter, Arial, sans-serif', RED); });
  cell(A.casinoSmall, BLACK, (w, h) => { snowStar(g, 15, h / 2, 11, WHITE); text('CASINO', 47, h / 2 + 1, '700 11px "Avenir Next", Avenir, Inter, Arial, sans-serif', WHITE); });
}
function parsennAtlas() {
  const A = PARSENN_ATLAS, s = Math.max(0.5, QUALITY.atlasScale ?? 1);
  if (typeof document === 'undefined') return new THREE.Texture();
  const c = document.createElement('canvas');
  c.width = Math.round(A.W * s); c.height = Math.round(A.H * s);
  const g = c.getContext('2d');
  g.scale(s, s);
  const box = ([x, y, w, h], bg) => { g.fillStyle = bg; g.fillRect(x, y, w, h); };
  const text = (t, x, y, font, col, align = 'center') => { g.font = font; g.fillStyle = col; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(t, x, y); };
  const NAVY = '#1c2f6b';
  for (const [r, name] of [[A.dorfName, 'Davos Dorf'], [A.platzName, 'Davos Platz']]) {
    box(r, NAVY);
    g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.strokeRect(r[0] + 4, r[1] + 4, r[2] - 8, r[3] - 8);
    text(name, r[0] + r[2] / 2, r[1] + r[3] / 2 + 1, '600 26px Arial, Helvetica, sans-serif', '#ffffff');
  }
  box(A.rhb, '#c8102e');
  text('Rhätische Bahn', 128, 73, '700 28px Arial, Helvetica, sans-serif', '#ffffff');
  box(A.kiosk, '#3aa8dc');
  text('k kiosk', 384, 73, '700 30px Arial, Helvetica, sans-serif', '#ffffff');
  box(A.clock, '#30343a');
  g.fillStyle = '#f6f6f4'; g.beginPath(); g.arc(48, 144, 44, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#111111'; g.lineCap = 'butt';
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.lineWidth = i % 3 ? 2 : 4; g.beginPath(); g.moveTo(48 + Math.sin(a) * 34, 144 - Math.cos(a) * 34); g.lineTo(48 + Math.sin(a) * 41, 144 - Math.cos(a) * 41); g.stroke(); }
  g.lineWidth = 4; g.beginPath(); g.moveTo(48, 144); g.lineTo(48 + 20, 144 - 12); g.stroke();
  g.lineWidth = 3; g.beginPath(); g.moveTo(48, 144); g.lineTo(48 - 6, 144 - 31); g.stroke();
  // the migrolino: the orange word, three rounded bars under it (orange, green, yellow), on the dark fascia
  box(A.migrolino, '#26292d');
  text('migrolino', 200, 158, '700 34px Arial, Helvetica, sans-serif', '#f26b1d');
  for (const [x, w, c] of [[112, 46, '#f26b1d'], [162, 46, '#7ac143'], [212, 82, '#f5d313']]) { g.fillStyle = c; g.beginPath(); g.roundRect?.(x, 180, w, 11, 5); if (!g.roundRect) g.rect(x, 180, w, 11); g.fill(); }
  // the tourist board: a row of posters and the valley's map in a dark frame
  box(A.posters, '#2a2c30');
  for (let i = 0; i < 9; i++) {
    const x = 308 + i * 22.4, wide = i === 4, pw = wide ? 40 : 19;
    if (i > 4) continue;
    g.fillStyle = wide ? '#e8efe2' : ['#f3f1ea', '#d9e6f2', '#f4e7d6', '#efe9f5'][i % 4]; g.fillRect(x, 140, pw, 66);
    g.fillStyle = ['#c0392b', '#2e6da4', '#e08e2b', '#3c8d4f', '#7a9a6a'][i]; g.fillRect(x + 2, 146, pw - 4, wide ? 54 : 18);
  }
  for (let i = 0; i < 5; i++) {
    const x = 440 + i * 14.5;
    g.fillStyle = ['#f3f1ea', '#dfe9f2', '#f6ecdc'][i % 3]; g.fillRect(x, 140, 13, 66);
    g.fillStyle = ['#2e6da4', '#c0392b', '#e0a52b'][i % 3]; g.fillRect(x + 2, 150 + (i % 2) * 20, 9, 12);
  }
  // the WC sign: white on blue
  box(A.wc, '#1e5aa8');
  text('WC', 122, 226, '700 22px Arial, Helvetica, sans-serif', '#ffffff');
  // the blade sign: a white train on blue
  box(A.stationSign, '#1e5aa8');
  g.fillStyle = '#ffffff'; g.fillRect(156, 218, 20, 14); g.fillRect(158, 234, 4, 4); g.fillRect(170, 234, 4, 4);
  box(A.arena, '#1a1817');
  text('FANSHOP      KRISTALL CLUB      SEKTOR N      VIP NORD', 304, 116, '700 17px Arial, Helvetica, sans-serif', '#e9e6df');
  drawCasino(g, A, box, text);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
// uv corners of an atlas rect: [u0, u1, vBottom, vTop]
const atlasUV = ([x, y, w, h]) => [x / PARSENN_ATLAS.W, (x + w) / PARSENN_ATLAS.W, 1 - (y + h) / PARSENN_ATLAS.H, 1 - y / PARSENN_ATLAS.H];

// --- Geometry: triangles collected per material ------------------------------------------------------------------------
class Builder {
  constructor() { this.parts = new Map(); }
  arr(mat) { if (!this.parts.has(mat)) this.parts.set(mat, { p: [], u: [] }); return this.parts.get(mat); }
  // A triangle (points [x, y, z], uvs [u, v]); `up`: flip it if needed so that its normal points that way
  tri(mat, a, b, c, ua = [0, 0], ub = [0, 0], uc = [0, 0], want = null) {
    if (want) {
      const n = cross(sub(b, a), sub(c, a));
      if (n[0] * want[0] + n[1] * want[1] + n[2] * want[2] < 0) { [b, c] = [c, b]; [ub, uc] = [uc, ub]; }
    }
    const t = this.arr(mat);
    t.p.push(...a, ...b, ...c);
    t.u.push(...ua, ...ub, ...uc);
  }
  // A quad a-b-c-d (in order round it), facing `want`
  quad(mat, a, b, c, d, ua, ub, uc, ud, want) {
    this.tri(mat, a, b, c, ua, ub, uc, want);
    this.tri(mat, a, c, d, ua, uc, ud, want);
  }
  // A vertical wall from plan (ax, az) to (bx, bz), bottom and top heights at either end, facing (nx, nz); uv: u along
  // from u0, v the height over vRef (− 1000 when the material is to leave out its windows)
  wall(mat, ax, az, bx, bz, botA, botB, topA, topB, n, u0, vRef, windows = true) {
    if (topA - botA < 0.01 && topB - botB < 0.01) return;
    const L = Math.hypot(bx - ax, bz - az), off = windows ? 0 : -1000;
    this.quad(mat, [ax, botA, az], [bx, botB, bz], [bx, topB, bz], [ax, topA, az],
      [u0, botA - vRef + off], [u0 + L, botB - vRef + off], [u0 + L, topB - vRef + off], [u0, topA - vRef + off], [n[0], 0, n[1]]);
  }
  // A flat polygon (plan points [[x, z]], with holes [[[x, z]]]) at height y, facing up (dir 1) or down (−1)
  cap(mat, pts, y, dir = 1, holes = []) {
    const vec = (ring) => ring.map(([x, z]) => new THREE.Vector2(x, z));
    const tris = THREE.ShapeUtils.triangulateShape(vec(pts), holes.map(vec));
    const all = [...pts, ...holes.flat()];
    for (const [i, j, k] of tris) {
      const a = all[i], b = all[j], c = all[k];
      this.tri(mat, [a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], a, b, c, [0, dir, 0]);
    }
  }
  add(mat, geometry) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    const t = this.arr(mat), pos = g.attributes.position, uvs = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) { t.p.push(pos.getX(i), pos.getY(i), pos.getZ(i)); t.u.push(uvs ? uvs.getX(i) : 0, uvs ? uvs.getY(i) : 0); }
  }
  meshes(M) {
    const out = [];
    for (const [key, { p, u }] of this.parts) {
      if (!p.length) continue; // (WebGPU: no empty buffers)
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
      g.computeVertexNormals();
      g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, M[key]);
      mesh.name = `landmark ${key}`;
      mesh.castShadow = key !== 'ice' && key !== 'water';
      mesh.receiveShadow = true;
      out.push(mesh);
    }
    return out;
  }
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// The outward normal (plan) of the edge a→b of a ring
function outward(pts, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1;
  const n = [dz / L, -dx / L], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
  return pointInRing(pts, mx + n[0] * 0.05, mz + n[1] * 0.05) ? [-n[0], -n[1]] : n;
}
// An edge cut into pieces no longer than `step`
function pieces(a, b, stepLen) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / stepLen)), out = [];
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n;
    out.push([[a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0], [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1], L * t0, L * t1]);
  }
  return out;
}
const minGround = (pts) => Math.min(...pts.map(([x, z]) => groundHeight(x, z)));

// Colliders (absolute heights: liftColliders leaves them be): a thin oriented box along a wall
function wallCollider(list, a, b, botY, topY, thick = 0.8) {
  const cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2, L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (L < 0.3) return;
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), cs = Math.cos(ang), sn = -Math.sin(ang);
  // (local x along the wall: (cos θ, −sin θ) in the frame of detail-houses.js, θ = −ang)
  const hx = L / 2, hz = thick / 2;
  const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
  list.push({ minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: botY, minY: botY, maxY: topY, obb: { cx, cz, hx, hz, cs, sn } });
}

// --- Eisstadion ----------------------------------------------------------------------------------------------------------------
function buildEisstadion(B, colliders) {
  const S = EISSTADION, outline = S.outline.map((p) => [p.x, p.z]);
  // The foot: the lowest ground under the outline (the survey's reference, js/landmark-buildings-data.js)
  const floorY = minGround(outline);
  const T = S.thickness, eaves = floorY + S.eaves;
  const A = S.apex;
  // The pitched roof: its top (standing seams converging on the apex: u the angle round the apex × 50 m, v the
  // distance from it), the larch soffit under it
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  for (const F of stadiumFacets(S)) {
    const cx = F.reduce((s, p) => s + p.x, 0) / 3 - A.x, cz = F.reduce((s, p) => s + p.z, 0) / 3 - A.z, mid = Math.atan2(cz, cx);
    const uv = (p) => { const dx = p.x - A.x, dz = p.z - A.z, r = Math.hypot(dx, dz); return [(mid + (r < 0.1 ? 0 : wrap(Math.atan2(dz, dx) - mid))) * 50, r]; };
    const pts = F.map((p) => [p.x, floorY + p.h, p.z]), uvs = F.map(uv);
    B.tri('stadiumRoof', pts[0], pts[1], pts[2], uvs[0], uvs[1], uvs[2], [0, 1, 0]);
    const d = (v) => [v[0], v[1] - T, v[2]];
    B.tri('darkwood', d(pts[0]), d(pts[1]), d(pts[2]), uvs[0], uvs[1], uvs[2], [0, -1, 0]);
  }
  // The dark fascia along the roof's edge, facing out (away from the apex)
  const verge = stadiumVerge(S);
  const us = [0];
  for (let i = 1; i <= verge.length; i++) { const a = verge[i - 1], b = verge[i % verge.length]; us.push(us[i - 1] + Math.hypot(b.x - a.x, b.z - a.z)); }
  const away = (a, b) => { const n = [(a.x + b.x) / 2 - A.x, (a.z + b.z) / 2 - A.z], l = Math.hypot(...n); return [n[0] / l, n[1] / l]; };
  verge.forEach((P, i) => {
    const Q = verge[(i + 1) % verge.length];
    B.wall('arenaTrim', P.x, P.z, Q.x, Q.z, floorY + P.h - T, floorY + Q.h - T, floorY + P.h + 0.05, floorY + Q.h + 0.05, away(P, Q), us[i], floorY, false);
  });
  // The stands: the concrete outer wall round the outline up to the eaves (a low parapet over the roof), their flat
  // gravel roof between the outline and the pitched roof
  const parapet = eaves + 0.3;
  let u = 0;
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i], b = outline[(i + 1) % outline.length], n = outward(outline, a, b), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (S.glazed.includes(i)) {
      // The north stand's front (the photograph from the Kurpark): a band of glass in near-black frames from the ledge up
      // to a dark fascia at the eaves, over a ledge of concrete beams; the ground floor (doors, the fan shop, the club)
      // set back in the shadow under it
      const G = S.ground, inA = [a[0] - n[0] * G.recess, a[1] - n[1] * G.recess], inB = [b[0] - n[0] * G.recess, b[1] - n[1] * G.recess];
      for (const [p, q, t0] of pieces(inA, inB, 3)) {
        const gp = groundHeight(p[0], p[1]), gq = groundHeight(q[0], q[1]);
        B.wall('arenaGlass', p[0], p[1], q[0], q[1], Math.min(gp, floorY) - 0.5, Math.min(gq, floorY) - 0.5, floorY + G.ledge, floorY + G.ledge, n, u + t0, floorY);
      }
      // the square piers in the front line, carrying the ledge
      const ang0 = -Math.atan2(b[1] - a[1], b[0] - a[0]), np = Math.max(1, Math.round(L / G.pierStep));
      for (let k = 0; k <= np; k++) {
        const c = along([a, b], Math.min(0.985, Math.max(0.015, k / np))), g = Math.min(groundHeight(c[0], c[1]), floorY) - 0.5, h = floorY + G.ledge - g;
        const pier = new THREE.BoxGeometry(0.55, h, 0.55);
        pier.rotateY(ang0);
        B.add('concrete', pier.translate(c[0] - n[0] * 0.35, g + h / 2, c[1] - n[1] * 0.35));
      }
      B.cap('concrete', [a, b, inB, inA], floorY + G.ledge, -1);
      B.wall('concrete', a[0], a[1], b[0], b[1], floorY + G.ledge, floorY + G.ledge, floorY + G.glass, floorY + G.glass, n, u, floorY, false);
      B.wall('arenaGlass', a[0], a[1], b[0], b[1], floorY + G.glass, floorY + G.glass, eaves - 0.6, eaves - 0.6, n, u, floorY + G.glass);
      B.wall('arenaTrim', a[0] + n[0] * 0.05, a[1] + n[1] * 0.05, b[0] + n[0] * 0.05, b[1] + n[1] * 0.05, eaves - 0.6, eaves - 0.6, parapet, parapet, n, u, floorY, false);
      // the beams' ends under the ledge, across the recess, one every 1.3 m
      const ang = -Math.atan2(b[1] - a[1], b[0] - a[0]);
      for (let t = 0.65; t < L; t += 1.3) {
        const c = along([a, b], t / L), beam = new THREE.BoxGeometry(0.22, 0.45, G.recess);
        beam.rotateY(ang);
        B.add('concrete', beam.translate(c[0] - n[0] * G.recess / 2, floorY + G.ledge - 0.22, c[1] - n[1] * G.recess / 2));
      }
      // the lettering over the doors on the ledge
      if (i === S.glazed[0]) plateAt(B, along([a, b], 0.42), n, 11, floorY + G.ledge + 0.12, floorY + G.glass - 0.12, PARSENN_ATLAS.arena, 0.03);
    } else {
      for (const [p, q, t0] of pieces(a, b, 3)) {
        const gp = groundHeight(p[0], p[1]), gq = groundHeight(q[0], q[1]);
        B.wall('concrete', p[0], p[1], q[0], q[1], Math.min(gp, floorY) - 0.5, Math.min(gq, floorY) - 0.5, parapet, parapet, n, u + t0, floorY, false);
      }
    }
    wallCollider(colliders, a, b, floorY - 0.5, parapet, 1.2);
    u += L;
  }
  // The copper chimneys on the roof, behind the north gable's top towards the apex
  for (const [t, w] of [[0.42, 1.3], [0.5, 1.1], [0.58, 1.3]]) {
    const g = S.outline[1].top, x = g[0] + (A.x - g[0]) * t + 3.2, z = g[1] + (A.z - g[1]) * t - 1.0;
    const y = floorY + stadiumRoofHeight(x, z, S);
    B.add('copper', new THREE.BoxGeometry(w, 2.6, w).rotateY(0.5).translate(x, y + 0.9, z));
    B.add('copper', new THREE.BoxGeometry(w + 0.3, 0.2, w + 0.3).rotateY(0.5).translate(x, y + 2.3, z));
  }
  B.cap('roofGravel', outline, eaves, 1, [verge.map((p) => [p.x, p.z])]);
  // The glazed gables: the glass stands a metre inside the roof's edge, from the stands' roof up under the verge (the
  // eaves point on either side, the top between them); the panes' floors count from the eaves
  const inset = (p) => { const dx = p.x - A.x, dz = p.z - A.z, r = Math.hypot(dx, dz), k = (r - S.glassInset) / r; return [A.x + dx * k, A.z + dz * k]; };
  const roofUnder = (x, z) => floorY + stadiumRoofHeight(x, z, S) - T - 0.02;
  verge.forEach((g, i) => {
    if (g.kind !== 'gable') return;
    const P = [inset(verge[(i + verge.length - 1) % verge.length]), inset(g), inset(verge[(i + 1) % verge.length])];
    let ug = 0;
    for (let j = 0; j + 1 < P.length; j++) {
      const a = P[j], b = P[j + 1], n = away({ x: a[0], z: a[1] }, { x: b[0], z: b[1] });
      for (const [p, q, t0] of pieces(a, b, 3)) {
        const rp = roofUnder(p[0], p[1]), rq = roofUnder(q[0], q[1]);
        B.wall('arenaGlass', p[0], p[1], q[0], q[1], eaves - 0.3, eaves - 0.3, Math.max(eaves - 0.3, rp), Math.max(eaves - 0.3, rq), n, ug + t0, eaves);
      }
      ug += Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
  });
  // The annex in front of the NNE gable: a glazed box rising from the stands' roof under the gable's glass
  const ring = S.annex.ring, [a0, b0, c0, d0] = ring;
  const lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  const pts = [lerp(a0, d0, S.annex.from), lerp(b0, c0, S.annex.from), lerp(b0, c0, S.annex.to), lerp(a0, d0, S.annex.to)];
  const top = floorY + Math.min(S.annex.high, ...pts.map(([x, z]) => stadiumRoofHeight(x, z, S) - T - 0.3));
  B.cap('roofGravel', pts, top);
  let ua = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], n = outward(pts, a, b);
    B.wall('arenaGlass', a[0], a[1], b[0], b[1], eaves - 0.3, eaves - 0.3, top, top, n, ua, eaves);
    B.wall('arenaTrim', a[0] + n[0] * 0.06, a[1] + n[1] * 0.06, b[0] + n[0] * 0.06, b[1] + n[1] * 0.06, top - 0.6, top - 0.6, top + 0.1, top + 0.1, n, ua, floorY, false);
    ua += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
}

// --- Kongresszentrum, Kongress Hotel, eau-là-là ------------------------------------------------------------------------------
function buildKongress(B, colliders, M, extra) {
  const K = KONGRESS;
  const parts = K.parts.map((p) => ({ ...p, pts: ringPoints(p.ring) }));
  // The complex's foot: the lowest ground under it (swissBUILDINGS3D measures the heights from there)
  const baseY = Math.min(...parts.map((p) => minGround(p.pts)));
  const cosGlass = Math.cos(55 * Math.PI / 180);
  // the hall's south front (its edge furthest south)
  const hall = parts.find((p) => p.kind === 'hall');
  let south = -1, best = -Infinity;
  hall.pts.forEach((a, i) => { const b = hall.pts[(i + 1) % hall.pts.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); const zc = (a[1] + b[1]) / 2; if (L > 20 && zc > best) { best = zc; south = i; } });

  for (const part of parts) {
    if (part.house) continue; // (the bath house at the pool: js/eau-la-la.js)
    const { pts, kind } = part, top = baseY + part.h;
    const roofMat = part.roof || (kind === 'eau' || kind === 'canopy' ? 'roofGravel' : 'roofSolar');
    // (the hotel is js/kongress-hotel.js: only its walls' colliders here)
    if (kind === 'hotel') {
      pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length]; wallCollider(colliders, a, b, Math.min(groundHeight(a[0], a[1]), groundHeight(b[0], b[1])) - 1, top + 0.35); });
      continue;
    }
    if (kind === 'canopy') {
      B.cap('roofGravel', pts, top);
      B.cap('darkwood', pts, top - 0.6, -1);
    } else B.cap(roofMat, pts, top);
    let u = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], n = outward(pts, a, b), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const gEdge = Math.min(groundHeight(a[0], a[1]), groundHeight(b[0], b[1]));
      for (const [p, q, t0, t1] of pieces(a, b, 6)) {
        const gp = groundHeight(p[0], p[1]), gq = groundHeight(q[0], q[1]), bot = Math.min(gp, gq) - 1.0;
        const U0 = u + t0;
        if (kind === 'canopy') { B.wall('darkwood', p[0], p[1], q[0], q[1], top - 0.6, top - 0.6, top, top, n, U0, gEdge, false); continue; }
        const parapet = top + 0.35;
        if (kind === 'gisel') B.wall('concrete', p[0], p[1], q[0], q[1], bot, bot, parapet, parapet, n, U0, gEdge);
        else if (kind === 'north') {
          const split = gEdge + 4.2;
          B.wall('concrete', p[0], p[1], q[0], q[1], bot, bot, split, split, n, U0, gEdge, false);
          B.wall('larch', p[0], p[1], q[0], q[1], split, split, parapet, parapet, n, U0, gEdge);
        } else if (kind === 'eau') {
          // (the sides of the halls' steps towards the pool too)
          const glazed = (L < 4 && part.h > 10 && n[0] * K.eauGlassDir[1] - n[1] * K.eauGlassDir[0] > 0.9) || n[0] * K.eauGlassDir[0] + n[1] * K.eauGlassDir[1] > cosGlass;
          if (glazed) {
            B.wall('eauGlass', p[0], p[1], q[0], q[1], bot, bot, top - 1.2, top - 1.2, n, U0, gEdge);
            B.wall('darkwood', p[0], p[1], q[0], q[1], top - 1.2, top - 1.2, parapet, parapet, n, U0, gEdge, false);
          } else B.wall('darkwood', p[0], p[1], q[0], q[1], bot, bot, parapet, parapet, n, U0, gEdge);
        } else if (kind === 'hall') {
          // the glazed entrance in the middle of the south front, larch elsewhere
          const f0 = t0 / L, f1 = t1 / L;
          if (i === south && f1 > K.entrance.from && f0 < K.entrance.to) {
            const s0 = Math.max(f0, K.entrance.from), s1 = Math.min(f1, K.entrance.to);
            const P = [a[0] + (b[0] - a[0]) * s0, a[1] + (b[1] - a[1]) * s0], Q = [a[0] + (b[0] - a[0]) * s1, a[1] + (b[1] - a[1]) * s1];
            B.wall('glass', P[0], P[1], Q[0], Q[1], bot, bot, top - 1.5, top - 1.5, n, U0, gEdge);
            B.wall('larchOld', P[0], P[1], Q[0], Q[1], top - 1.5, top - 1.5, parapet, parapet, n, U0, gEdge, false);
            if (s0 > f0) { const R = [a[0] + (b[0] - a[0]) * f0, a[1] + (b[1] - a[1]) * f0]; B.wall('larchOld', R[0], R[1], P[0], P[1], bot, bot, parapet, parapet, n, U0, gEdge, false); }
            if (s1 < f1) { const R = [a[0] + (b[0] - a[0]) * f1, a[1] + (b[1] - a[1]) * f1]; B.wall('larchOld', Q[0], Q[1], R[0], R[1], bot, bot, parapet, parapet, n, U0, gEdge, false); }
          } else B.wall('larchOld', p[0], p[1], q[0], q[1], bot, bot, parapet, parapet, n, U0, gEdge, false);
        }
      }
      if (kind !== 'canopy') wallCollider(colliders, a, b, gEdge - 1, top + 0.35);
      u += L;
    }
  }
  // The hall's roof overhang over the south front: a thin slab, larch underneath and at its edge
  {
    const a = hall.pts[south], b = hall.pts[(south + 1) % hall.pts.length], n = outward(hall.pts, a, b), o = K.entrance.overhang;
    const top = baseY + hall.h, y0 = top - 0.55;
    const slab = [a, b, [b[0] + n[0] * o, b[1] + n[1] * o], [a[0] + n[0] * o, a[1] + n[1] * o]];
    B.cap('roofGravel', slab, top + 0.02);
    B.cap('larchOld', slab, y0, -1);
    B.wall('larchOld', slab[3][0], slab[3][1], slab[2][0], slab[2][1], y0, y0, top + 0.35, top + 0.35, n, 0, top, false);
    for (const [p, q] of [[slab[0], slab[3]], [slab[2], slab[1]]]) B.wall('larchOld', p[0], p[1], q[0], q[1], y0, y0, top + 0.35, top + 0.35, outward(slab, p, q), 0, top, false);
  }
  // The outdoor pool: its basin as surveyed with a stone surround, the water over the ground's highest point in it
  {
    const water = ringPoints(K.pool), N = water.length, over = [...water, ...water.map(([x, z]) => [(x + 92.3) / 2, (z - 522.8) / 2]), [92.3, -522.8]];
    const rim = water.map((p, i) => {
      const a = water[(i + N - 1) % N], b = water[(i + 1) % N], n = outward(water, a, b);
      return [p[0] + n[0] * 0.55, p[1] + n[1] * 0.55];
    });
    const y = Math.max(...[...over, ...rim].map(([x, z]) => groundHeight(x, z))) + 0.22;
    B.cap('water', water, y - 0.1);
    // the bath house, the court round the slide, the bathing terrace
    const { trim, summer } = buildEauLaLa(B, { baseY, ground: groundHeight, poolY: y, inPool: (px, pz) => pointInRing(water, px, pz), collide: (a, b, y0, y1) => wallCollider(colliders, a, b, y0, y1), phone: QUALITY.simpleMaterials });
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      trim.quad([water[i][0], y, water[i][1]], [rim[i][0], y, rim[i][1]], [rim[j][0], y, rim[j][1]], [water[j][0], y, water[j][1]], [0, 1, 0], [0.6, 0.6, 0.59]);
      const n = outward(water, water[i], water[j]);
      B.wall('concrete', rim[i][0], rim[i][1], rim[j][0], rim[j][1], y - 1.2, y - 1.2, y, y, n, i, y, false);
      B.wall('concrete', water[i][0], water[i][1], water[j][0], water[j][1], y - 0.1, y - 0.1, y, y, [-n[0], -n[1]], i, y, false);
    }
    extra.push(trim.mesh(M.eauTrim, 'landmark eau-là-là'), summer.mesh(M.eauTrim, 'landmark eau-là-là summer'));
  }
  // The slabs on the annex's roof
  {
    const annex = parts.find((p) => p.roof), [a, b] = annex.pts, L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, [cx, cz] = K.slabs.at;
    K.slabs.arms.forEach(([p, q], i) => B.cap('roofGravel', [[-p, -q], [p, -q], [p, q], [-p, q]].map(([s, t]) => [cx + s * ux - t * uz, cz + s * uz + t * ux]), baseY + annex.h + 0.05 + i * 0.01));
  }
  // The slide: a tube out of the hall's wall, one and a half times round each bend's steel column, the other way round
  // the second (the bends touch: the tube goes over from one to the other there)
  {
    const S = K.slide, [p, q] = S.bends, g = Math.max(groundHeight(p.x, p.z), groundHeight(q.x, q.z)), over = Math.atan2(q.z - p.z, q.x - p.x), TAU = Math.PI * 2;
    const arcs = [[p, -Math.PI / 2, over + TAU], [q, over + Math.PI, over + Math.PI - TAU * 1.4]], total = arcs.reduce((n, [, a, b]) => n + Math.abs(b - a), 0);
    const pts = [new THREE.Vector3(S.from[0], g + S.top + 0.3, S.from[1])];
    let gone = 0;
    for (const [c, a, b] of arcs) {
      const n = Math.ceil(Math.abs(b - a) / (Math.PI / 12));
      for (let i = pts.length > 1 ? 1 : 0; i <= n; i++) {
        const t = a + ((b - a) * i) / n, done = (gone + (Math.abs(b - a) * i) / n) / total;
        pts.push(new THREE.Vector3(c.x + Math.cos(t) * S.r, g + S.top + (S.bottom - S.top) * done, c.z + Math.sin(t) * S.r));
      }
      gone += Math.abs(b - a);
    }
    B.add('slide', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 2, S.tube, 10, false));
    for (const [c, y0, y1] of [[p, 5, S.top], [q, 2, 4.5]]) {
      const foot = groundHeight(c.x, c.z) - 0.5, col = new THREE.CylinderGeometry(0.3, 0.3, g + y1 + 0.5 - foot, 8);
      col.translate(c.x, (g + y1 + 0.5 + foot) / 2, c.z);
      B.add('metal', col);
      for (const y of [y0, y1 - 0.9]) {
        const arm = new THREE.BoxGeometry(S.r * 2, 0.15, 0.15);
        arm.rotateY((y * 0.9) % Math.PI);
        arm.translate(c.x, g + y - 0.7, c.z);
        B.add('metal', arm);
      }
    }
  }
}

// --- Shared pieces of the stations and the Arkadenplatz ------------------------------------------------------------------
// A sign plate just off a wall: centre c (plan), outward normal n, width w, from y0 to y1 (absolute heights)
function plateAt(B, c, n, w, y0, y1, rect, off = 0.08) {
  const r = [n[1], -n[0]], [u0, u1, vb, vt] = atlasUV(rect);
  const x = c[0] + n[0] * off, z = c[1] + n[1] * off;
  const L = [x - r[0] * w / 2, z - r[1] * w / 2], R = [x + r[0] * w / 2, z + r[1] * w / 2];
  B.quad('parsennSigns', [L[0], y0, L[1]], [R[0], y0, R[1]], [R[0], y1, R[1]], [L[0], y1, L[1]], [u0, vb], [u1, vb], [u1, vt], [u0, vt], [n[0], 0, n[1]]);
}
const along = ([a, b], t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
// A convex ring pushed out by d (each corner along its bisector)
function offsetRing(pts, d) {
  return pts.map((p, i) => {
    const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length];
    const n1 = outward(pts, a, p), n2 = outward(pts, p, b), bx = n1[0] + n2[0], bz = n1[1] + n2[1], bl = Math.hypot(bx, bz) || 1;
    const k = d / Math.max(0.35, (bx / bl) * n1[0] + (bz / bl) * n1[1]);
    return [p[0] + (bx / bl) * k, p[1] + (bz / bl) * k];
  });
}
// A flat roof's overhang: the roof cap pushed out by `o`, its underside and fascia (`mat`: the wall material, plain)
function eavesSlab(B, pts, y, o, mat, thick = 0.35) {
  const out = offsetRing(pts, o);
  B.cap('roofGravel', out, y + 0.02);
  B.cap(mat, out, y - thick, -1);
  for (let i = 0; i < out.length; i++) {
    const a = out[i], b = out[(i + 1) % out.length];
    B.wall(mat, a[0], a[1], b[0], b[1], y - thick, y - thick, y + 0.12, y + 0.12, outward(out, a, b), 0, y - 50); // (v ~ 50: plain)
  }
}
const distToSeg = (p, a, b) => {
  const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L2));
  return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t);
};
// --- Bahnhof Davos Dorf ----------------------------------------------------------------------------------------------------
// A box in a wall's frame (a: the wall's start, u along it, n out of it): s along, o out, y up (absolute), into `mat`;
// uv in metres along and up
function frameBox(B, mat, F, s0, s1, o0, o1, y0, y1) {
  const P = (s, o, y) => [F.a[0] + F.u[0] * s + F.n[0] * o, y, F.a[1] + F.u[1] * s + F.n[1] * o];
  const q = (a, b, c, d, want, w, h) => B.quad(mat, a, b, c, d, [0, 0], [w, 0], [w, h], [0, h], want);
  const L = s1 - s0, D = o1 - o0, H = y1 - y0, n = [F.n[0], 0, F.n[1]], u = [F.u[0], 0, F.u[1]];
  q(P(s0, o1, y0), P(s1, o1, y0), P(s1, o1, y1), P(s0, o1, y1), n, L, H);
  q(P(s0, o0, y0), P(s1, o0, y0), P(s1, o0, y1), P(s0, o0, y1), n.map((v) => -v), L, H);
  q(P(s0, o0, y0), P(s0, o1, y0), P(s0, o1, y1), P(s0, o0, y1), u.map((v) => -v), D, H);
  q(P(s1, o0, y0), P(s1, o1, y0), P(s1, o1, y1), P(s1, o0, y1), u, D, H);
  q(P(s0, o0, y1), P(s1, o0, y1), P(s1, o1, y1), P(s0, o1, y1), [0, 1, 0], L, D);
  q(P(s0, o0, y0), P(s1, o0, y0), P(s1, o1, y0), P(s0, o1, y0), [0, -1, 0], L, D);
}
// The frame of the wall from a to b of a ring: u along, n out
function ringFrame(pts, a, b) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return { a, len: L, u: [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n: outward(pts, a, b) };
}
function buildDorf(B, colliders) {
  const D = DORF;
  const parts = [['block', D.block], ['station', D.station], ['link', D.link]].map(([kind, p]) => ({ ...p, kind, pts: ringPoints(p.ring) }));
  const baseY = Math.min(...parts.map((p) => minGround(p.pts)));
  const facing = (n) => n[0] * D.track[0] + n[1] * D.track[1];
  const fronts = {};
  // The station building's roof: flat at `eave` all round (the fascia's top); roofAt(x, z) kept for its walls' tops
  const st = parts.find((p) => p.kind === 'station'), P3 = st.pts[3];
  const roofAt = () => baseY + D.station.eave;
  const pinkEdge = (a, b) => D.pink.some((q, i) => i + 1 < D.pink.length && Math.hypot(q[0] - a[0], q[1] - a[1]) < 0.05 && Math.hypot(D.pink[i + 1][0] - b[0], D.pink[i + 1][1] - b[1]) < 0.05);
  for (const part of parts) {
    const { pts, kind } = part, top = baseY + part.h, parapet = top + (kind === 'block' ? 0.4 : 0.15);
    if (kind !== 'station') B.cap('roofGravel', pts, top);
    let u = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], n = outward(pts, a, b), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const gEdge = Math.min(groundHeight(a[0], a[1]), groundHeight(b[0], b[1]));
      // (the block: v over the platform; the station and the link: v + 2000; the block's pink projection plain)
      const [tA, tB] = kind === 'station' ? [roofAt(...a), roofAt(...b)] : [parapet, parapet];
      const mat = kind === 'block' && pinkEdge(a, b) ? 'dorfPink' : 'dorf';
      B.wall(mat, a[0], a[1], b[0], b[1], gEdge - 1, gEdge - 1, tA, tB, n, u, kind === 'block' ? baseY : baseY - 2000);
      if (facing(n) > 0.8 && (!fronts[kind] || L > fronts[kind].L)) fronts[kind] = { a, b, n, L };
      u += L;
    }
  }
  // The station's roof and its deep dark fascia round it, its underside back to the walls
  {
    const out = offsetRing(st.pts, D.fasciaOut), y = (p) => roofAt(p[0], p[1]);
    B.quad('roofGravel', ...out.map((p) => [p[0], y(p) + 0.12, p[1]]), [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0]);
    for (let i = 0; i < out.length; i++) {
      const a = out[i], b = out[(i + 1) % out.length], wa = st.pts[i], wb = st.pts[(i + 1) % out.length];
      B.wall('dorfTrim', a[0], a[1], b[0], b[1], y(a) - D.fascia, y(b) - D.fascia, y(a) + 0.12, y(b) + 0.12, outward(out, a, b), 0, 0, false);
      B.quad('dorfTrim', [wa[0], y(wa) - D.fascia, wa[1]], [wb[0], y(wb) - D.fascia, wb[1]], [b[0], y(b) - D.fascia, b[1]], [a[0], y(a) - D.fascia, a[1]], [0, 0], [1, 0], [1, 1], [0, 1], [0, -1, 0]);
    }
  }
  // Its forecourt side and south-west end: the dark posts, the shop window, the entrance's glass under the roof, the
  // doors, the posters, the lettering and the WC signs
  {
    const g = (F, s) => groundHeight(F.a[0] + F.u[0] * s + F.n[0] * 0.6, F.a[1] + F.u[1] * s + F.n[1] * 0.6);
    const plate = (F, s, w, y0, y1, rect, off = 0.04) => plateAt(B, [F.a[0] + F.u[0] * s, F.a[1] + F.u[1] * s], F.n, w, y0, y1, rect, off);
    const top = (F, s) => roofAt(F.a[0] + F.u[0] * s, F.a[1] + F.u[1] * s) - D.fascia;
    const pane = (F, s0, s1, y0, y1, off) => {
      const P = (s, y) => [F.a[0] + F.u[0] * s + F.n[0] * off, y, F.a[1] + F.u[1] * s + F.n[1] * off];
      B.quad('glass', P(s0, y0), P(s1, y0), P(s1, y1), P(s0, y1), [s0, 0], [s1, 0], [s1, y1 - y0], [s0, y1 - y0], [F.n[0], 0, F.n[1]]);
    };
    const C = D.forecourt, Fc = ringFrame(st.pts, P3, C.to);
    for (const s of C.posts) frameBox(B, 'dorfTrim', Fc, s - 0.2, s + 0.2, -0.05, 0.12, g(Fc, s) - 0.3, top(Fc, s));
    {
      const [s0, s1, y0, y1] = C.shop, gy = g(Fc, (s0 + s1) / 2);
      pane(Fc, s0, s1, gy + y0, gy + y1, 0.03);
      frameBox(B, 'dorfTrim', Fc, s0 - 0.1, s1 + 0.1, 0, 0.06, gy + y1, gy + y1 + 0.1);
      frameBox(B, 'dorfTrim', Fc, s0 - 0.1, s1 + 0.1, 0, 0.06, gy - 0.3, gy + y0);
      for (const s of [s0, (s0 + s1) / 2, s1]) frameBox(B, 'dorfTrim', Fc, s - 0.06, s + 0.06, 0, 0.07, gy + y0, gy + y1);
    }
    {
      const [s0, s1, , y1] = C.entrance, gy = g(Fc, (s0 + s1) / 2);
      pane(Fc, s0, s1, gy - 0.3, gy + y1, 0.03);
      frameBox(B, 'dorfTrim', Fc, s0, s1, 0, 0.05, gy + y1, gy + y1 + 0.15);
      for (const s of C.entrancePosts) frameBox(B, 'dorfTrim', Fc, s - 0.18, s + 0.18, -0.05, 0.12, gy - 0.3, top(Fc, s));
    }
    { const [s0, s1, y0, y1] = C.posters, gy = g(Fc, (s0 + s1) / 2); plate(Fc, (s0 + s1) / 2, s1 - s0, gy + y0, gy + y1, PARSENN_ATLAS.posters); }
    { const [s0, s1, y0, y1] = C.lettering, gy = g(Fc, (s0 + s1) / 2); plate(Fc, (s0 + s1) / 2, s1 - s0, gy + y0, gy + y1, PARSENN_ATLAS.migrolino, D.fasciaOut + 0.05); }
    const S = D.southWest, Fs = ringFrame(st.pts, P3, S.to);
    for (const s of S.posts) frameBox(B, 'dorfTrim', Fs, s - 0.2, s + 0.2, -0.05, 0.12, g(Fs, s) - 0.3, top(Fs, s));
    for (const [s0, s1] of S.doors) {
      const gy = g(Fs, (s0 + s1) / 2);
      frameBox(B, 'metal', Fs, s0, s1, -0.05, 0.04, gy - 0.3, gy + S.doorTop);
      frameBox(B, 'dorfTrim', Fs, s0 - 0.08, s1 + 0.08, -0.05, 0.06, gy + S.doorTop, gy + S.doorTop + 0.08);
    }
    for (const [s, y] of S.wc) plate(Fs, s, 0.32, g(Fs, s) + y - 0.16, g(Fs, s) + y + 0.16, PARSENN_ATLAS.wc, 0.06);
    { const [s, y] = S.wcSign; plate(Fs, s, 0.62, g(Fs, s) + y - 0.31, g(Fs, s) + y + 0.31, PARSENN_ATLAS.wc, 0.06); }
  }
  // The block's pink projection: the small pink canopy before its door, the blue sign beside it
  {
    const bl = parts.find((p) => p.kind === 'block').pts, Fp = ringFrame(bl, D.pink[1], D.pink[2]), K = D.pinkCanopy;
    const gy = groundHeight(Fp.a[0] + Fp.n[0], Fp.a[1] + Fp.n[1]);
    frameBox(B, 'dorfPink', Fp, 0, K.s1, 0, K.depth, gy + K.y0, gy + K.y1);
    frameBox(B, 'dorfPink', Fp, K.s0, 0, -K.back, K.depth, gy + K.y0, gy + K.y1);
    const S = D.pinkSign, c = [Fp.a[0] + Fp.u[0] * S.s, Fp.a[1] + Fp.u[1] * S.s];
    // (a blade standing out of the wall)
    plateAt(B, [c[0] + Fp.n[0] * (S.w / 2 + 0.05), c[1] + Fp.n[1] * (S.w / 2 + 0.05)], [Fp.u[0], Fp.u[1]].map((v) => -v), S.w, gy + S.y0, gy + S.y1, PARSENN_ATLAS.stationSign, 0.02);
  }
  // (the roof over the house platform: js/station-canopies.js)
}

// --- Bahnhof Davos Platz ---------------------------------------------------------------------------------------------------
function buildPlatz(B, colliders) {
  const P = PLATZ, base = ringPoints(P.base.ring), blocks = P.blocks.map((b) => ({ ...b, pts: ringPoints(b.ring) }));
  const baseY = minGround(base), roofY = baseY + P.base.h;
  const street = (n) => n[0] * P.street[0] + n[1] * P.street[1];
  const onBlock = (p, q) => blocks.some((b) => b.pts.some((a, i) => { const c = b.pts[(i + 1) % b.pts.length]; return distToSeg(p, a, c) < 0.3 && distToSeg(q, a, c) < 0.3; }));
  // The base storey: its walls (v + 2000 over the ground) up under the roof slab, where no block stands on the line
  let u = 0, front = null;
  for (let i = 0; i < base.length; i++) {
    const a = base[i], b = base[(i + 1) % base.length], n = outward(base, a, b), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    // (the open end: a beam under the roof's edge)
    const open = i === 7 || i === 8;
    if (open) B.wall('platz', a[0], a[1], b[0], b[1], roofY - 0.62, roofY - 0.62, roofY, roofY, n, u, roofY - 50);
    if (!open && !onBlock(a, b)) {
      const gEdge = Math.min(groundHeight(a[0], a[1]), groundHeight(b[0], b[1]));
      B.wall('platz', a[0], a[1], b[0], b[1], gEdge - 1, gEdge - 1, roofY - 0.5, roofY - 0.5, n, u, baseY - 2000);
      wallCollider(colliders, a, b, gEdge - 1, roofY);
    }
    if (street(n) > 0.9 && (!front || L > front.L)) front = { a, b, n, L };
    u += L;
  }
  const W = P.porch, room = ringPoints(W.ring), mid = room.reduce((s, p) => [s[0] + p[0] / room.length, s[1] + p[1] / room.length], [0, 0]);
  B.cap('platz', room, roofY - 0.5, -1);
  W.closed.forEach(([ax, az, bx, bz], k) => {
    const L = Math.hypot(bx - ax, bz - az), n = [-(bz - az) / L, (bx - ax) / L], s = Math.sign((mid[0] - ax) * n[0] + (mid[1] - az) * n[1]), g = Math.min(groundHeight(ax, az), groundHeight(bx, bz)) - 1;
    B.wall('platz', ax + n[0] * s * 0.02, az + n[1] * s * 0.02, bx + n[0] * s * 0.02, bz + n[1] * s * 0.02, g, g, roofY - 0.5, roofY - 0.5, [n[0] * s, n[1] * s], 0, roofY - 50);
    if (k) wallCollider(colliders, [ax, az], [bx, bz], g, roofY);
  });
  for (const [x, z] of W.piers) {
    const g = groundHeight(x, z) - 0.2, h = 0.2, c = [[x - h, z - h], [x + h, z - h], [x + h, z + h], [x - h, z + h]];
    c.forEach((p, k) => { const q = c[(k + 1) % 4]; B.wall('platz', p[0], p[1], q[0], q[1], g, g, roofY - 0.5, roofY - 0.5, outward(c, p, q), 0, roofY - 50); });
    colliders.push({ minX: x - h, maxX: x + h, minZ: z - h, maxZ: z + h, baseY: g, minY: g, maxY: roofY });
  }
  // its flat roof, overhanging the street by a metre, a cream fascia
  B.cap('roofGravel', base, roofY);
  if (front) {
    const { a, b, n } = front, o = 1.1, A2 = [a[0] + n[0] * o, a[1] + n[1] * o], B2 = [b[0] + n[0] * o, b[1] + n[1] * o];
    const slab = [a, b, B2, A2];
    B.cap('roofGravel', slab, roofY + 0.01);
    B.cap('platz', slab, roofY - 0.5, -1);
    B.wall('platz', A2[0], A2[1], B2[0], B2[1], roofY - 0.5, roofY - 0.5, roofY + 0.15, roofY + 0.15, n, 0, roofY - 50);
    for (const [p, q] of [[a, A2], [B2, b]]) B.wall('platz', p[0], p[1], q[0], q[1], roofY - 0.5, roofY - 0.5, roofY + 0.15, roofY + 0.15, outward(slab, p, q), 0, roofY - 50);
  }
  // The blocks and the hall on it: the hall's street front its window grid (v + 4000 over the base's roof), the walls on
  // the track side down to the ground (the base storey's skin below its roof), the others from the base's roof
  for (const blk of blocks) {
    const { pts } = blk, top = baseY + blk.h;
    let ub = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], n = outward(pts, a, b), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const gEdge = Math.min(groundHeight(a[0], a[1]), groundHeight(b[0], b[1]));
      const toTrack = street(n) < -0.8;
      if (toTrack) {
        B.wall('platz', a[0], a[1], b[0], b[1], gEdge - 1, gEdge - 1, roofY, roofY, n, ub, baseY - 2000);
        wallCollider(colliders, a, b, gEdge - 1, top);
      }
      const grid = blk.kind === 'hall' && street(n) > 0.8;
      B.wall('platz', a[0], a[1], b[0], b[1], roofY - 0.1, roofY - 0.1, top - 0.2, top - 0.2, n, ub, grid ? roofY - 4000 : roofY);
      ub += L;
    }
    B.cap('roofGravel', pts, top - 0.2);
    eavesSlab(B, pts, top, blk.kind === 'hall' ? 0.45 : 0.8, 'platz');
  }
  // The signs: the name plate on the north-east block under its eaves, "Rhätische Bahn" on the base's roof edge in front
  // of the hall, the kiosk's over the north-east end
  const ne = blocks[0], hall = blocks[1];
  const edgeTo = (blk, want) => { const p = blk.pts; let best = null; p.forEach((a, i) => { const b = p[(i + 1) % p.length], n = outward(p, a, b); if (street(n) > want && (!best || Math.hypot(b[0] - a[0], b[1] - a[1]) > best.L)) best = { a, b, n, L: Math.hypot(b[0] - a[0], b[1] - a[1]) }; }); return best; };
  const neFront = edgeTo(ne, 0.8);
  if (neFront) plateAt(B, along([neFront.a, neFront.b], 0.62), neFront.n, 3.6, baseY + ne.h - 1.75, baseY + ne.h - 1.08, PARSENN_ATLAS.platzName, 0.1);
  if (front) {
    const hc = hall.pts.reduce((s, p) => [s[0] + p[0] / 4, s[1] + p[1] / 4], [0, 0]);
    const { a, b, n } = front, d = [b[0] - a[0], b[1] - a[1]], L2 = d[0] * d[0] + d[1] * d[1];
    const t = ((hc[0] - a[0]) * d[0] + (hc[1] - a[1]) * d[1]) / L2, c = along([a, b], t);
    plateAt(B, [c[0] + n[0] * 1.1, c[1] + n[1] * 1.1], n, 4.6, roofY + 0.15, roofY + 0.95, PARSENN_ATLAS.rhb, 0.02);
    const tk = a[0] + a[1] > b[0] + b[1] ? 0.9 : 0.1; // (the north-east end of the front)
    const k = along([a, b], tk);
    plateAt(B, [k[0] + n[0] * 1.1, k[1] + n[1] * 1.1], n, 3.0, roofY - 0.45, roofY - 0.06, PARSENN_ATLAS.kiosk, 0.03);
  }
  // (the roofs over the platforms: js/station-canopies.js)
}

// A surface laid exactly on the terrain, `lift` over it: the terrain's own triangles (its 8 m grid, each cell split like
// js/terrain-grid.js gridHeight) cut to the outline `pts` (each triangle clipping the outline, Sutherland–Hodgman), so
// that no crease of the ground can rise through it
function drapeOnTerrain(B, mat, pts, lift) {
  const { cell, minX, minZ, cols, rows } = TERRAIN;
  const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
  const i0 = Math.max(0, Math.floor((Math.min(...xs) - minX) / cell)), i1 = Math.min(cols - 2, Math.floor((Math.max(...xs) - minX) / cell));
  const j0 = Math.max(0, Math.floor((Math.min(...zs) - minZ) / cell)), j1 = Math.min(rows - 2, Math.floor((Math.max(...zs) - minZ) / cell));
  const clip = (subject, tri) => {
    let out = subject;
    for (let e = 0; e < 3 && out.length; e++) {
      const a = tri[e], b = tri[(e + 1) % 3], c = tri[(e + 2) % 3];
      const side = (p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
      const sc = Math.sign(side(c)), inside = (p) => side(p) * sc >= -1e-9, input = out;
      out = [];
      for (let k = 0; k < input.length; k++) {
        const P = input[k], Q = input[(k + 1) % input.length], pin = inside(P), qin = inside(Q);
        if (pin) out.push(P);
        if (pin !== qin) { const sp = side(P), sq = side(Q), t = sp / (sp - sq); out.push([P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t]); }
      }
    }
    return out;
  };
  const y = (p) => groundHeight(p[0], p[1]) + lift;
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    const x0 = minX + i * cell, z0 = minZ + j * cell, x1 = x0 + cell, z1 = z0 + cell;
    for (const tri of [[[x0, z0], [x1, z0], [x1, z1]], [[x0, z0], [x1, z1], [x0, z1]]]) {
      const poly = clip(pts, tri);
      if (poly.length < 3) continue;
      // (a convex triangle cuts a concave outline into pieces joined along its edge: triangulated as one polygon)
      let tris;
      try { tris = THREE.ShapeUtils.triangulateShape(poly.map(([px, pz]) => new THREE.Vector2(px, pz)), []); } catch { continue; }
      for (const [a, b, c] of tris) B.tri(mat, [poly[a][0], y(poly[a]), poly[a][1]], [poly[b][0], y(poly[b]), poly[b][1]], [poly[c][0], y(poly[c]), poly[c][1]], poly[a], poly[b], poly[c], [0, 1, 0]);
    }
  }
}

// --- The Casino Davos in the Arkadenplatz's north wing ------------------------------------------------------------------------
// All of it in the signs' mesh and atlas (no draw call of its own): along the arcade's back wall `back`, round its corner
// with the door and the bar, on the Promenade beside the arcade's opening, the globes under its ceiling
function buildCasinoFront(B, pts, back, wing, Y) {
  const C = ARKADEN.casino, A = PARSENN_ATLAS, [f0, f1] = C.fascia;
  const facing = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; return { a, u, n: [-u[1], u[0]], L }; };
  const at = (F, s, o, y) => [F.a[0] + F.u[0] * s + F.n[0] * o, y, F.a[1] + F.u[1] * s + F.n[1] * o];
  // a face from (s0, o0, y0) up to (s1, o1, y1) with an atlas picture, or a plain colour of it
  const face = (F, s0, s1, o0, y0, o1, y1, rect, plain = true) => {
    let [u0, u1, vb, vt] = atlasUV(rect);
    if (plain) { u0 = u1 = (u0 + u1) / 2; vb = vt = (vb + vt) / 2; }
    B.quad('parsennSigns', at(F, s0, o0, y0), at(F, s1, o0, y0), at(F, s1, o1, y1), at(F, s0, o1, y1), [u0, vb], [u1, vb], [u1, vt], [u0, vt], [F.n[0], 0.001, F.n[1]]);
  };
  const side = (F, s, dir, o0, o1, y0, y1, rect) => {
    const [u0, u1, vb, vt] = atlasUV(rect), uv = [(u0 + u1) / 2, (vb + vt) / 2];
    B.quad('parsennSigns', at(F, s, o0, y0), at(F, s, o1, y0), at(F, s, o1, y1), at(F, s, o0, y1), uv, uv, uv, uv, [F.u[0] * dir, 0, F.u[1] * dir]);
  };
  const floor = (F, s, o) => { const [x, , z] = at(F, s, o, 0); return groundHeight(x, z) + ARKADEN.paving; };
  // The fronts: frames, panes, the lit strip and the fascia; `special(i)`: what stands in a bay instead of a frosted pane
  const front = (F, s0, s1, special) => {
    const n = Math.max(1, Math.round((s1 - s0) / C.bay)), w = (s1 - s0) / n, o = C.out;
    for (let i = 0; i < n; i++) {
      const a = s0 + i * w, foot = Math.min(floor(F, a, o), floor(F, a + w, o)) - 0.1;
      face(F, a, a + w, o, foot, o, Y + 0.22, A.black);
      const s = special?.(i, n);
      if (s) { if (s.rect) face(F, a, a + w * s.bays, o + 0.01, Y + 0.22, o + 0.01, Y + C.pane, s.rect, false); }
      else face(F, a, a + w, o, Y + 0.22, o, Y + C.pane, A.frosted);
      face(F, a, a + w, o, Y + C.pane, 0.15, Y + f0, A.lit);
    }
    for (let i = 0; i <= n; i++) {
      const s = Math.min(s1 - 0.05, Math.max(s0 + 0.05, s0 + i * w)), foot = floor(F, s, o) - 0.1;
      if (i > 0 && i < n && special?.(i, n)?.inside) continue;
      face(F, s - 0.05, s + 0.05, o + 0.06, foot, o + 0.06, Y + C.pane + 0.05, A.black);
      face(F, s - 0.05, s + 0.05, o + 0.06, Y + C.pane + 0.05, 0.21, Y + f0, A.black);
      for (const d of [-1, 1]) side(F, s + d * 0.05, d, o, o + 0.06, foot, Y + C.pane + 0.05, A.black);
    }
    face(F, s0, s1, o + 0.05, Y + C.pane - 0.05, o + 0.05, Y + C.pane + 0.05, A.black);
    face(F, s0, s1, 0.18, Y + f0, 0.18, Y + f1, A.black);
  };
  // Along the arcade: the star on some pairs of panes, the name over the first half, as one comes from the Promenade
  const long = facing(back[0], back[1]), stars = new Set([1, 6, 12, 17]);
  front(long, 0.02, long.L - 0.35, (i) => (stars.has(i) ? { rect: A.casinoStar, bays: 2 } : stars.has(i - 1) ? { inside: true } : null));
  side(long, 0.02, -1, 0, C.out + 0.05, Y - 0.4, Y + f0 - 0.1, A.black);
  const fascia = (F, s0, w, h, rect, mid = (f0 + f1) / 2) => face(F, s0, s0 + w, 0.2, Y + mid - h / 2, 0.2, Y + mid + h / 2, rect, false);
  fascia(long, 3.2, C.name, (C.name * 66) / 512, A.casinoName);
  fascia(long, long.L - 6.2, 1.9, 1.16, A.casinoSmall);
  // The corner: the glass door, the bar's window, a last pane
  const door = facing(back[1], back[2]), bar = facing(back[2], back[3]), rest = facing(back[3], back[4]);
  const whole = (rect) => (i, n) => (i === 0 ? { rect, bays: n } : { inside: true });
  front(door, 0, door.L, whole(A.casinoDoor));
  front(bar, 0, bar.L, whole(A.casinoBar));
  front(rest, 0, rest.L);
  fascia(door, door.L / 2 - 0.95, 1.9, 1.16, A.casinoSmall);
  fascia(bar, bar.L / 2 - 0.95, 1.9, 1.16, A.casinoSports);
  // On the Promenade, left of the opening: the name over the screen, in a black surround
  const P = C.panel, street = facing(pts[wing.street[0]], back[0]), s1 = street.L - P.s0, s0 = street.L - P.s1, foot = floor(street, s0, 0.3);
  face(street, s0, s1, 0.1, foot - 0.6, 0.1, Y + P.top, A.black);
  for (const [s, d] of [[s0, -1], [s1, 1]]) side(street, s, d, 0, 0.1, foot - 0.6, Y + P.top, A.black);
  face(street, s0 + 0.3, s1 - 0.3, 0.12, foot + P.foot - 0.12, 0.12, foot + P.foot, A.brass);
  face(street, s0 + 0.35, s1 - 0.35, 0.13, foot + P.foot, 0.13, Y + P.screen, A.casinoScreen, false);
  face(street, s0 + 0.35, s1 - 0.35, 0.13, Y + P.screen + 0.15, 0.13, Y + P.top - 0.12, A.casinoPanel, false);
  // The globes: under the ceiling before the piers, along the arcade's outer edge
  const [i0] = wing.arcade, edge = facing(pts[i0], pts[i0 + 1]), k = Math.round(edge.L / (ARKADEN.pierStep * 1.5)), [u0, u1, vb, vt] = atlasUV(A.white);
  const globe = new THREE.SphereGeometry(C.globe.r, 10, 7).toNonIndexed(), p = globe.attributes.position, uvC = [(u0 + u1) / 2, (vb + vt) / 2], g3 = (i) => [p.getX(i), p.getY(i), p.getZ(i)];
  for (let j = 0; j < k; j++) {
    const c = at(edge, ((j + 0.5) / k) * edge.L, -1.35, Y + C.globe.y);
    for (let i = 0; i < p.count; i += 3) {
      const t = [i, i + 1, i + 2].map(g3), m = [0, 1, 2].map((q) => (t[0][q] + t[1][q] + t[2][q]) / 3);
      if (Math.hypot(...m) > 0) B.tri('parsennSigns', ...t.map((v) => v.map((x, q) => x + c[q])), uvC, uvC, uvC, m);
    }
    const [bu0, bu1, bvb, bvt] = atlasUV(A.black), ub = [(bu0 + bu1) / 2, (bvb + bvt) / 2], rod = facing([c[0] - 0.02, c[2]], [c[0] + 0.02, c[2]]);
    B.quad('parsennSigns', at(rod, 0, 0, c[1] + C.globe.r), at(rod, 0.04, 0, c[1] + C.globe.r), at(rod, 0.04, 0, Y + ARKADEN.arcadeHigh), at(rod, 0, 0, Y + ARKADEN.arcadeHigh), ub, ub, ub, ub, [0, 0, 1]);
  }
}

// --- Arkadenplatz, Kulturplatz Davos ---------------------------------------------------------------------------------------
function buildArkaden(B, colliders) {
  const A = ARKADEN, sq = ringPoints(A.square);
  // The square's level: the survey's, or just over the terrain's highest point under it (the terrain model's 8 m grid
  // smooths the car park's edge: here and there it rises through the paving)
  let Y = A.level;
  const xs = sq.map((p) => p[0]), zs = sq.map((p) => p[1]);
  for (let x = Math.min(...xs); x <= Math.max(...xs); x += 1.5) for (let z = Math.min(...zs); z <= Math.max(...zs); z += 1.5) {
    if (pointInRing(sq, x, z)) Y = Math.max(Y, groundHeight(x, z) + 0.04);
  }
  // The red square: paving laid on the ground (a few centimetres over it, the terrain's every metre and a half), raised
  // ground for whoever walks there (js/terrain.js); cars drive over it at the roads' height
  const pave = (x, z) => groundHeight(x, z) + A.paving;
  const grid = [];
  for (let i = 0; i < sq.length; i++) for (const [p] of pieces(sq[i], sq[(i + 1) % sq.length], 1.5)) grid.push(p);
  drapeOnTerrain(B, 'redSquare', sq, A.paving);
  for (let i = 0; i < grid.length; i++) {
    const a = grid[i], b = grid[(i + 1) % grid.length];
    B.wall('concrete', a[0], a[1], b[0], b[1], pave(a[0], a[1]) - 0.3, pave(b[0], b[1]) - 0.3, pave(a[0], a[1]), pave(b[0], b[1]), outward(grid, a, b), i, 0, false);
  }
  addRaisedSidewalk(sq.map(([x, z]) => ({ x, z })), 'arkadenplatz', A.paving);
  const H = Y + A.arcadeHigh;
  for (const wing of A.wings) {
    const pts = ringPoints(wing.ring), top = Y + wing.h, parapet = top + 0.4;
    B.cap('roofGravel', pts, top);
    const inArcade = (i) => wing.arcade && i >= wing.arcade[0] && i < wing.arcade[1];
    let back = null;
    if (wing.arcade) {
      const [i0, i1] = wing.arcade, chain = [];
      for (let i = i0; i <= i1; i++) chain.push(pts[i % pts.length]);
      back = arcadeLine(wing);
      // its two ends closed (a wall from the outline to the back line, facing into the arcade)
      for (const [k, kIn] of [[0, 1], [chain.length - 1, chain.length - 2]]) {
        if (wing.open && k === 0) continue; // (the north wing's arcade is open to the Promenade)
        const p = chain[k], q = back[k], into = [chain[kIn][0] - p[0], chain[kIn][1] - p[1]], l = Math.hypot(into[0], into[1]) || 1;
        const g = Math.min(groundHeight(p[0], p[1]), groundHeight(q[0], q[1]), Y) - 1;
        B.wall('arcade', p[0], p[1], q[0], q[1], g, g, H + 0.05, H + 0.05, [into[0] / l, into[1] / l], 0, Y - 2000);
      }
    }
    let u = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], n = outward(pts, a, b), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const gEdge = Math.min(groundHeight(a[0], a[1]), groundHeight(b[0], b[1]), Y), bot = gEdge - 1;
      if (wing.kind === 'brick') {
        if (i === wing.front) {
          // the Kulturplatz's front: brick between the pilasters, its four middle bays glazed up to 4.4 m
          const bays = [];
          for (let k = 2; k <= 5; k++) bays.push([(k * 5.8 + 0.75) / L, ((k + 1) * 5.8) / L]);
          let t = 0;
          for (const [s0, s1] of bays) {
            const P0 = along([a, b], t), P1 = along([a, b], s0), Q = along([a, b], s1);
            B.wall('brick', P0[0], P0[1], P1[0], P1[1], bot, bot, parapet, parapet, n, u + t * L, Y);
            B.wall('glass', P1[0] - n[0] * 0.25, P1[1] - n[1] * 0.25, Q[0] - n[0] * 0.25, Q[1] - n[1] * 0.25, bot, bot, Y + 4.4, Y + 4.4, n, u + s0 * L, Y);
            B.wall('brick', P1[0], P1[1], Q[0], Q[1], Y + 4.4, Y + 4.4, parapet, parapet, n, u + s0 * L, Y);
            B.cap('brick', [P1, Q, [Q[0] - n[0] * 0.25, Q[1] - n[1] * 0.25], [P1[0] - n[0] * 0.25, P1[1] - n[1] * 0.25]], Y + 4.4, -1);
            t = s1;
          }
          const P0 = along([a, b], t);
          B.wall('brick', P0[0], P0[1], b[0], b[1], bot, bot, parapet, parapet, n, u + t * L, Y);
        } else B.wall('brick', a[0], a[1], b[0], b[1], bot, bot, parapet, parapet, n, u, Y);
      } else if (inArcade(i)) {
        // the arcade: the frieze over it on the outline, its ceiling, its floor, the shop fronts at the back (v + 2000)
        // along the back line (the outline moved in by its depth, mitred at the corners: no gaps round the curve)
        const ia = back[i - wing.arcade[0]], ib = back[i + 1 - wing.arcade[0]];
        B.wall('arcade', a[0], a[1], b[0], b[1], H, H, parapet, parapet, n, u, Y);
        B.wall('arcade', ia[0], ia[1], ib[0], ib[1], bot, bot, H + 0.05, H + 0.05, n, u, Y - 2000);
        B.cap('arcade', [a, b, ib, ia], H, -1);
        drapeOnTerrain(B, 'redSquare', [a, b, ib, ia], A.paving);
      } else if (wing.street && i === wing.street[0]) {
        const e = wing.open ? back[0] : b; // (as far as the arcade's opening)
        B.wall('arcade', a[0], a[1], e[0], e[1], bot, bot, H, H, n, u, Y - 2000);
        B.wall('arcade', a[0], a[1], b[0], b[1], H, H, parapet, parapet, n, u, Y);
      } else B.wall('arcade', a[0], a[1], b[0], b[1], bot, bot, parapet, parapet, n, u, Y - 2000);
      u += L;
    }
    if (wing.casino) buildCasinoFront(B, pts, back, wing, Y);
    // the arcade's piers along the outline, one every pierStep and one at either end
    if (wing.arcade) {
      const seg = [];
      for (let i = wing.arcade[0]; i < wing.arcade[1]; i++) seg.push([pts[i], pts[(i + 1) % pts.length]]);
      const total = seg.reduce((s, [a, b]) => s + Math.hypot(b[0] - a[0], b[1] - a[1]), 0);
      const count = Math.max(1, Math.round(total / A.pierStep));
      for (let k = 0; k <= count; k++) {
        let s = Math.min(total - 0.01, Math.max(0.01, (k / count) * total)), j = 0;
        while (j < seg.length - 1 && s > Math.hypot(seg[j][1][0] - seg[j][0][0], seg[j][1][1] - seg[j][0][1])) { s -= Math.hypot(seg[j][1][0] - seg[j][0][0], seg[j][1][1] - seg[j][0][1]); j++; }
        const [a, b] = seg[j], L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = Math.min(1, s / L), p = along([a, b], t), n = outward(pts, a, b);
        const w = A.pier, c = [p[0] - n[0] * w / 2, p[1] - n[1] * w / 2];
        const pier = new THREE.BoxGeometry(w, A.arcadeHigh + 0.6, w);
        pier.rotateY(-Math.atan2(b[1] - a[1], b[0] - a[0]));
        B.add('arcade', pier.translate(c[0], Y + (A.arcadeHigh + 0.6) / 2 - 0.55, c[1]));
        colliders.push({ minX: c[0] - w * 0.7, maxX: c[0] + w * 0.7, minZ: c[1] - w * 0.7, maxZ: c[1] + w * 0.7, baseY: Y - 0.6, minY: Y - 0.6, maxY: H });
      }
    }
  }
  // The parasols over the café tables
  for (const [x, z] of A.parasols) {
    const y = pave(x, z);
    B.add('metal', new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6).translate(x, y + 1.3, z));
    const roof = new THREE.ConeGeometry(3.3, 0.8, 4, 1, true);
    roof.rotateY(Math.PI / 4 + 0.278);
    B.add('arcade', roof.translate(x, y + 2.75, z));
    // (its underside: the same cone wound the other way, seen from below)
    const under = roof.clone(), ix = under.index.array;
    for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]];
    B.add('arcade', under);
  }
}

// --- The stations' platforms ------------------------------------------------------------------------------------------------
// A slab PLATFORM_RISE over the ground (its top following the terrain, its edges down into it), the edge stones and the
// white line along the tracks; registered as raised ground (js/terrain.js), so that whoever walks there stands on it
function buildPlatforms(B) {
  const R = PLATFORM_RISE;
  for (const P of PLATFORMS) {
    const ring = ringPoints(P.ring);
    // the outline every 3 m (`step`: on level ground longer), the top over the ground at each point
    const pts = [];
    for (let i = 0; i < ring.length; i++) for (const [p] of pieces(ring[i], ring[(i + 1) % ring.length], P.step ?? 3)) pts.push(p);
    // (the material reads v from 4000 on as edge stones and lines: the plan's metres from the ring's own corner)
    const plan = ([x, z]) => [x - ring[0][0], z - ring[0][1]];
    const top = (x, z) => groundHeight(x, z) + R + 0.02;
    const tris = THREE.ShapeUtils.triangulateShape(pts.map(([x, z]) => new THREE.Vector2(x, z)), []);
    for (const [i, j, k] of tris) {
      // (open over the stairs and ramps of the station's subway, js/subways.js)
      const t = [pts[i], pts[j], pts[k]], X = t.map((p) => p[0]), Z = t.map((p) => p[1]), open = openingsIn(Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z));
      if (open.length) {
        for (const q of outsideQuads(t.map(([x, z]) => [x, 0, z]), open)) for (let n = 2; n < q.length; n++) {
          const v = [q[0], q[n - 1], q[n]].map(([x, , z]) => [x, z]), up = (v[1][0] - v[0][0]) * (v[2][1] - v[0][1]) - (v[1][1] - v[0][1]) * (v[2][0] - v[0][0]);
          if (Math.abs(up) < 1e-4) continue;
          const [a, b, c] = up > 0 ? [v[0], v[2], v[1]] : v;
          B.tri('platform', [a[0], top(a[0], a[1]), a[1]], [b[0], top(b[0], b[1]), b[1]], [c[0], top(c[0], c[1]), c[1]], ...[a, b, c].map(plan), [0, 1, 0]);
        }
        continue;
      }
      const [a, b, c] = t;
      B.tri('platform', [a[0], top(a[0], a[1]), a[1]], [b[0], top(b[0], b[1]), b[1]], [c[0], top(c[0], c[1]), c[1]], ...[a, b, c].map(plan), [0, 1, 0]);
    }
    let u = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], n = outward(pts, a, b);
      B.wall('platform', a[0], a[1], b[0], b[1], groundHeight(a[0], a[1]) - 0.3, groundHeight(b[0], b[1]) - 0.3, top(a[0], a[1]), top(b[0], b[1]), n, u, 0, false);
      u += Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
    // along the tracks: the edge stones (0.35 m) and the white line 0.8 m in
    for (const e of P.track) {
      const a0 = ring[e], b0 = ring[(e + 1) % ring.length], n = outward(ring, a0, b0);
      for (const [p, q] of pieces(a0, b0, P.step ?? 3)) {
        const strip = (d0, d1, v, lift) => {
          const P0 = [p[0] - n[0] * d0, p[1] - n[1] * d0], Q0 = [q[0] - n[0] * d0, q[1] - n[1] * d0];
          const P1 = [p[0] - n[0] * d1, p[1] - n[1] * d1], Q1 = [q[0] - n[0] * d1, q[1] - n[1] * d1];
          const y = (pt) => top(pt[0], pt[1]) + lift;
          B.quad('platform', [P0[0], y(P0), P0[1]], [Q0[0], y(Q0), Q0[1]], [Q1[0], y(Q1), Q1[1]], [P1[0], y(P1), P1[1]], [0, v], [0, v], [0, v], [0, v], [0, 1, 0]);
        };
        strip(0, 0.35, 5000, 0.006);
        strip(0.8, 0.9, 6000, 0.006);
      }
    }
    addRaisedSidewalk(ring.map(([x, z]) => ({ x, z })), 'platform', R);
  }
}

// --- Natureisbahn ------------------------------------------------------------------------------------------------------------
function buildEisbahn(B) {
  // The track and the pitch inside it lie flat: one sheet just over the highest ground under it
  const track = trackOutline();
  const y = Math.max(...track.map(([x, z]) => groundHeight(x, z)), groundHeight(EISBAHN.track.x, EISBAHN.track.z)) + 0.14;
  B.cap('ice', track, y);
  // The hard court beside it slopes a little: draped on a grid
  const c = EISBAHN.court, n = 10;
  const at = (s, t) => {
    const x = c[0][0] + (c[1][0] - c[0][0]) * s + (c[3][0] - c[0][0]) * t, z = c[0][1] + (c[1][1] - c[0][1]) * s + (c[3][1] - c[0][1]) * t;
    return [x, groundHeight(x, z) + 0.14, z];
  };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    B.quad('ice', at(i / n, j / n), at((i + 1) / n, j / n), at((i + 1) / n, (j + 1) / n), at(i / n, (j + 1) / n), [0, 0], [0, 0], [0, 0], [0, 0], [0, 1, 0]);
  }
}

/**
 * Builds the landmarks into `scene`. Returns { group, colliders } (colliders with absolute heights).
 */
export function buildLandmarkBuildings(scene) {
  const root = new THREE.Group();
  root.name = 'LandmarkBuildings';
  root.userData.terrain = 'absolute';
  const M = materials(), colliders = [];
  const B = new Builder();
  buildEisstadion(B, colliders);
  const extra = [];
  buildKongress(B, colliders, M, extra);
  root.add(...extra);
  buildEisbahn(B);
  buildDorf(B, colliders);
  buildPlatz(B, colliders);
  buildArkaden(B, colliders);
  buildPlatforms(B);
  for (const mesh of B.meshes(M)) {
    if (mesh.name === 'landmark parsennSigns') mesh.castShadow = false; // (thin plates and flags: no shadow pass)
    root.add(mesh);
  }
  // The ice: drawn only while there is winter in the air (no draw call in summer)
  // (and the pool's loungers and parasols only without it)
  const ice = root.children.find((m) => m.name === 'landmark ice'), loungers = extra[1];
  if (ice) {
    ice.renderOrder = 1;
    const sync = () => { ice.visible = winter.value > 0.001; loungers.visible = winter.value < 0.2; };
    sync();
    if (typeof requestAnimationFrame !== 'undefined') { const loop = () => { sync(); requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
  }
  scene.add(root);
  // The Eisstadion's outline as a floor plan for js/controllers.js keepOutOfBuildings: its walls stand round the stands,
  // well outside the OSM footprint (w37221744 is the inner hall), so whoever got in between (a gap at a gable, a way led
  // across a corner) was walled in with no floor plan to put him out
  const ring = EISSTADION.outline.map((p) => ({ x: p.x, z: p.z }));
  const xs = ring.map((p) => p.x), zs = ring.map((p) => p.z);
  const interiors = [{ id: 'eisstadion', ring, holes: [], minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs), maxY: EISSTADION.eaves + EISSTADION.apex.h }]; // (up to the apex: on the stands' roof too)
  // (but only as high as the roof over (x, z): the stands' flat roof round the pitched one stays 10 m up, not the apex's
  // 33 m: the jetpack flew into an invisible wall over the south stand, coming down towards the Natureisbahn)
  const foot = Math.min(...ring.map((p) => groundHeight(p.x, p.z)));
  interiors[0].roofAt = (x, z) => foot + (stadiumRoofHeight(x, z) ?? EISSTADION.eaves);
  interiors[0].replaces = ['w37221744']; // (the inner hall's 16.5 m slab poked through the pitched roof near its edges)
  return { group: root, colliders, interiors };
}
