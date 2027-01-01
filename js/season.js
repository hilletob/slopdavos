import { abs, uniform, renderGroup, float, vec2, vec3, mix, max, min, dot, sin, normalize, smoothstep, step, mx_noise_float, positionWorld, normalWorld, normalWorldGeometry, normalViewGeometry, cameraViewMatrix, cameraPosition, texture, dFdx, dFdy, Fn, If } from 'three/tsl';
import { QUALITY } from './quality.js';
import { screeTexture, TILE } from './scree.js';
import { gameClock, applyClockSwitches } from './game-clock.js';
import { applyEventSwitch } from './calendar.js';
import { presetMinute } from './day-cycle.js';

// (the mobile profile, js/quality.js simpleMaterials: the snow below without its noise fields, altitude bands, rock and
// slush, a few lines of WGSL instead of a few hundred in every snowed-on material; `SIMPLE` read when a material is built)
const SIMPLE = () => QUALITY.simpleMaterials;
const SNOW = vec3(0.8, 0.83, 0.89);
const WOODS_FLOOR = vec3(0.07, 0.075, 0.07); // (linear: the darkest the snowed-in woods' floor gets between the trees)

// The season: summer (0) or winter (1), one shared uniform that the ground, roof, surroundings and lake materials mix
// towards snow and ice by. The game's clock has the say (js/game-clock.js, applied in js/main.js), and two things are kept
// apart: the discrete season (isWinter, onSeasonChange: what only exists in winter is switched), which changes at midnight,
// and the blend the eye sees (the uniform, setWinterBlend), which moves slowly through the snowfall night and the thaw.

// (in the uniforms a whole render shares: the haze reads it on everything, js/lighting.js createAerialFogNode)
export const winter = uniform(0).setGroup(renderGroup);
let target = 0, last = 0, easing = false;

function ease(now) {
  const dt = Math.min(0.1, (now - (last || now)) / 1000);
  last = now;
  const v = winter.value + Math.sign(target - winter.value) * dt / 1.5;
  winter.value = target > winter.value ? Math.min(target, v) : Math.max(target, v);
  if (winter.value !== target) requestAnimationFrame(ease);
  else { easing = false; last = 0; }
}

export function isWinter() { return target === 1; }

// Called with the new season (true: winter) whenever it is switched (js/main.js builds the winter-only scenery on demand)
const listeners = new Set();
export function onSeasonChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

/** The discrete season: what listens is told (the winter-only scenery, the parked vehicles); the blend stays as it is */
export function setSeason(on) {
  const next = on ? 1 : 0;
  if (target === next) return;
  target = next;
  for (const fn of [...listeners]) { try { fn(!!on); } catch (error) { console.warn('[season]', error); } }
}

/** The blend the eye sees, 0..1 (the clock's, every few seconds: a uniform, nothing recompiles) */
export function setWinterBlend(v) { winter.value = v; }

/** Both at once, eased over ~1.5 s (not used by the game, which goes by the clock; for scripts in the console) */
export function setWinter(on, { animate = true } = {}) {
  setSeason(on);
  if (!animate || typeof requestAnimationFrame === 'undefined') { winter.value = target; return; }
  if (!easing) { easing = true; requestAnimationFrame(ease); }
}

// --- Between summer and winter ------------------------------------------------------------------------------------------------
// In the snowfall night and on the day of the thaw (`winter` between 0 and 1) the snow does not turn transparent all over: it
// lies white where it lies and is gone where it is gone: in the valley first and high up last, on the slopes in the sun before
// those in the shade, and near by in patches that open and join (the first snow the other way round). A few sines rather than a
// noise field: every snowed-on material has it, the phone's too. Far off, where a patch is a pixel, only the broad lie of it counts.
const EDGE = 0.16; // how soft a patch's edge is, as a share of the whole course
/** Where the snow lies, 0..1 (`fine`: a noise 0..1 to fray the edges); 0 everywhere in summer, 1 everywhere in winter */
export function snowLies(fine = float(0.5)) {
  const p = positionWorld.xz;
  const a = sin(p.x.mul(0.17).add(sin(p.y.mul(0.11)).mul(1.7))), b = sin(p.y.mul(0.21).add(sin(p.x.mul(0.073)).mul(2.1)));
  const c = sin(p.x.add(p.y).mul(0.51).add(a.mul(1.3)));
  const broad = sin(p.x.mul(0.0113).add(sin(p.y.mul(0.0071)).mul(2.3))).mul(sin(p.y.mul(0.0093).add(sin(p.x.mul(0.0057)).mul(1.9))));
  const near = smoothstep(900, 200, positionWorld.sub(cameraPosition).length());
  const patches = a.mul(0.4).add(b.mul(0.35)).add(c.mul(0.25)).mul(near).mul(0.5).add(0.5);
  const low = smoothstep(750, -60, positionWorld.y), sunny = normalWorld.z.mul(1.1).add(0.5).clamp(0, 1); // (+z: south)
  const goes = patches.mul(0.32).add(broad.mul(0.5).add(0.5).mul(0.08)).add(fine.mul(0.1)).add(low.mul(0.32)).add(sunny.mul(0.18)); // (0: the last to melt, 1: the first)
  return winter.mul(1 + EDGE).sub(goes).div(EDGE).clamp(0, 1);
}
// 1 in the woods round the camera, 0 where only the photograph's dark canopy says that there are any (m)
const woodsClose = () => smoothstep(340, 110, positionWorld.sub(cameraPosition).length());

/** The high mountains in summer (`base`, linear, as photographed): scree and bare turf lie in the photograph so bright that they stood white
 *  as fog in the game's sun (ALPINE_TONE), and at 2 m a picture point nothing was to be seen on them from close by. Stones
 *  lie there near the camera: gravel, here and there blocks, and the turf in tussocks */
export const ALPINE_TONE = { from: 440, to: 620, dark: 0.34, lo: 0.08, hi: 0.36 };
export function mountainGround(base) {
  const A = ALPINE_TONE, lum = dot(base, vec3(0.2126, 0.7152, 0.0722)), steep = smoothstep(0.95, 0.84, normalWorldGeometry.y);
  // (below the heights the steep slopes only: railway cuttings, gorges, clearings in a wood, pale and blurred beside its dark floor)
  const high = max(smoothstep(A.from, A.to, positionWorld.y), steep.mul(0.85)).mul(float(1).sub(winter));
  const toned = base.mul(mix(float(1), float(A.dark), smoothstep(A.lo, A.hi, lum).mul(max(high, float(1).sub(winter).mul(0.85)))));
  // (what lies bright in the photograph, gravel yards and mown slopes, stood white in the valleys too: toned there as well, without the stones)
  const stones = screeTexture(SIMPLE() ? 256 : 512);
  if (SIMPLE()) { // (the phone: the picture at half the size, read once)
    const close = smoothstep(90, 15, positionWorld.sub(cameraPosition).length()), turf = smoothstep(0.98, 1.1, base.g.div(base.r.max(0.002)));
    const lie = texture(stones, positionWorld.xz.div(TILE));
    return toned.mul(mix(float(1), mix(lie.r.sub(0.45).mul(1.6).add(0.95), lie.g.mul(0.6).add(0.68), turf), close.mul(high)));
  }
  return Fn(() => {
    const out = toned.toVar(), away = positionWorld.sub(cameraPosition).length().toVar();
    // (the derivatives outside the branch: there the picture may only be read with them given)
    const p = positionWorld.xz.toVar(), q = p.div(TILE).toVar(), dx = dFdx(q).toVar(), dy = dFdy(q).toVar();
    If(high.greaterThan(0.01).and(away.lessThan(320)), () => {
      // (read at two sizes, turned against each other: stones, and blocks among them here and there)
      const turned = (v) => vec2(v.x.mul(0.8).sub(v.y.mul(0.6)), v.x.mul(0.6).add(v.y.mul(0.8))).mul(0.27);
      const near = texture(stones, q).grad(dx, dy), wide = texture(stones, turned(q)).grad(turned(dx), turned(dy));
      const close = smoothstep(130, 30, away), mid = smoothstep(320, 130, away), broad = mx_noise_float(p.mul(0.13)).mul(0.5).add(0.5);
      const hi = max(base.r, max(base.g, base.b)), sat = hi.sub(min(base.r, min(base.g, base.b))).div(max(hi, 0.002));
      const turf = smoothstep(0.95, 1.1, base.g.div(base.r.max(0.002))).mul(smoothstep(0.2, 0.42, sat)).add(broad.sub(0.5).mul(0.7)).clamp(0, 1);
      const blocks = smoothstep(0.42, 0.62, broad).mul(0.6).add(0.3);
      const stony = float(0.9).add(near.r.sub(0.45).mul(1.7).mul(close)).add(wide.r.sub(0.45).mul(1.7).mul(mid).mul(blocks));
      const tussock = mix(float(0.62), float(1.2), near.g.mul(0.6).add(wide.g.mul(0.4)));
      out.assign(toned.mul(mix(mix(float(1), stony, high), mix(float(1), tussock, close.mul(high)), turf)));
    });
    return out;
  })();
}

/** The woods' floor in summer close by: the photograph shows the canopy from above, nearly black, where one walks between the trunks over
 *  needles, earth and moss. Far off, under the trees, it stays as photographed (`base`, linear) */
export function woodsFloor(base) {
  const lum = dot(base, vec3(0.2126, 0.7152, 0.0722)), p = positionWorld.xz;
  const blue = smoothstep(0.92, 1.04, base.b.div(base.g.max(0.002))).mul(smoothstep(0.17, 0.11, lum)); // (the gaps between the crowns, in the sky's light)
  const there = smoothstep(0.075, 0.03, lum).max(blue).mul(woodsClose()).mul(smoothstep(720, 480, positionWorld.y)).mul(float(1).sub(winter));
  const broad = SIMPLE() ? sin(p.x.mul(0.31).add(sin(p.y.mul(0.23)).mul(1.7))).mul(0.5).add(0.5) : mx_noise_float(p.mul(0.35)).mul(0.5).add(0.5);
  const fine = SIMPLE() ? float(0.5) : mx_noise_float(p.mul(5.3)).mul(0.5).add(0.5), needles = SIMPLE() ? float(0.5) : mx_noise_float(p.mul(vec2(37, 29))).mul(0.5).add(0.5);
  const litter = mix(vec3(0.075, 0.058, 0.033), vec3(0.122, 0.104, 0.058), fine.mul(0.6).add(needles.mul(0.4))), moss = mix(vec3(0.045, 0.065, 0.022), vec3(0.085, 0.115, 0.04), fine.mul(0.5).add(needles.mul(0.5)));
  return mix(base, mix(litter, moss, smoothstep(0.42, 0.68, broad.add(fine.sub(0.5).mul(0.3)))), there.mul(0.9));
}

/** Packed snow (pistes, Loipen): it lies to the end of the thaw */
export const packedSnow = smoothstep(0.01, 0.12, winter);
// What the snow lets go of: last year's grass, flat and straw-coloured, not the summer's green (`lum`: the photo's light and shade)
const LAST_YEARS_GRASS = vec3(0.2, 0.165, 0.09);
const uncovered = (base, lum) => mix(base, LAST_YEARS_GRASS.mul(lum.mul(2.6).add(0.45)), winter.mul(float(1).sub(winter)).mul(2.8).min(0.7).mul(step(base.r, base.g)));

// --- Snow on the ground, from the orthophoto's own colours ----------------------------------------------------------------
// `base`: the summer colour (linear). A closed snow cover from the valley floor up (Davos lies at 1560 m): only the
// cliffs keep their rock, and the steepest slopes thin out; under the larch and spruce woods (dark green pixels) the
// snow lies a little greyer between the trees, which stand dark on it (js/trees.js); grey, unsaturated pixels in the
// valley (yards, squares, roofs seen from above) turn to trodden grey slush. Higher up (`snowAltitude`, from ~1750 m to
// ~2100 m) the snow lies deeper: steeper slopes hold it, the woods' floor is white, nothing is trodden. Only faintly
// bluish white, with a soft drift pattern and a little of the photograph's own light and shade kept for its relief: the
// shade and the sky light add the blue, and brighter, bluer snow rode the tone mapper's shoulder into a milky flat
// white in the sun.
export function snowyGround(base, { slope = normalWorld.y } = {}) {
  if (SIMPLE()) {
    const lum = dot(base, vec3(0.2126, 0.7152, 0.0722));
    const cover = smoothstep(0.5, 0.74, slope);
    const forest = smoothstep(0.12, 0.06, lum);
    const snow = SNOW.mul(mix(float(0.8), float(1.03), smoothstep(0.02, 0.3, lum)));
    const woodsCover = smoothstep(0.28, 0.52, slope); // (see below: the woods hold their snow on steeper ground)
    const amongThem = woodsClose();
    const woods = mix(max(base.mul(0.7), WOODS_FLOOR), mix(snow.mul(0.86), SNOW.mul(0.97), amongThem), woodsCover.mul(mix(float(0.55), float(0.92), amongThem)));
    const winterColour = mix(mix(base, snow, cover), woods, forest);
    return mix(uncovered(base, lum), winterColour, snowLies());
  }
  const lum = dot(base, vec3(0.2126, 0.7152, 0.0722));
  const hi = max(base.r, max(base.g, base.b)), lo = min(base.r, min(base.g, base.b));
  const sat = hi.sub(lo).div(max(hi, 0.002));
  const drift = mx_noise_float(positionWorld.xz.mul(0.045)).mul(0.5).add(0.5);
  const fine = mx_noise_float(positionWorld.xz.mul(0.9)).mul(0.5).add(0.5);
  const high = snowAltitude(drift);
  const relief = mix(float(0.8), float(1.03), smoothstep(0.02, 0.3, lum)); // (the photo's light and shade)
  const snow = mix(vec3(0.74, 0.78, 0.85), vec3(0.88, 0.9, 0.94), drift.mul(0.6).add(fine.mul(0.4))).mul(relief);
  // Cover: full up to ~42° (~48° on the wooded slopes higher up), thinning beyond, none on the cliffs. Above the tree
  // line (`alpine`, ~2150-2350 m) the wind strips the ridges and rock faces: full only up to ~35°, gone past ~50°, in
  // bands and gullies (`bands`, a noise stretched along the contours), and the photo's dark grey rock (not its green turf) shows through in places
  const alpine = smoothstep(560, 800, positionWorld.y.add(drift.sub(0.5).mul(200)));
  const bands = mx_noise_float(vec3(positionWorld.x.mul(0.012), positionWorld.y.mul(0.07), positionWorld.z.mul(0.012))).mul(0.5).add(0.5);
  const lowEdge = mix(mix(float(0.5), float(0.42), high), float(0.64), alpine);
  const highEdge = mix(mix(float(0.74), float(0.66), high), float(0.84), alpine);
  const rocky = smoothstep(0.16, 0.07, lum).mul(smoothstep(0.45, 0.2, sat)).mul(alpine).mul(smoothstep(0.35, 0.65, bands)).mul(0.75);
  const cover = smoothstep(lowEdge, highEdge, slope.add(drift.sub(0.5).mul(0.12)).add(bands.sub(0.5).mul(alpine).mul(0.16))).mul(float(1).sub(rocky));
  // (the woods end at the tree line, ~2100-2250 m: dark pixels above it are shade and dwarf pine, snowed under)
  const forest = smoothstep(0.12, 0.06, lum).mul(step(base.r, base.g.add(0.02))).mul(smoothstep(720, 480, positionWorld.y));
  const paved = smoothstep(0.16, 0.08, sat).mul(smoothstep(0.03, 0.08, lum)).mul(smoothstep(320, 160, positionWorld.y));
  const open = mix(base, snow, cover.max(fine.mul(0.15).add(0.12).mul(float(1).sub(alpine.mul(0.5))))); // (a dusting in the cliffs' cracks)
  // (near the camera the 3D trees stand dark on a white floor; further off, where they thin out, the photo's canopy
  // keeps the woods darker than the open snow around)
  const near = smoothstep(2600, 900, positionWorld.sub(cameraPosition).length());
  const underTrees = mix(mix(float(0.3), float(0.55), high), mix(float(0.62), float(0.85), high), near);
  // The woods hold their snow on steeper ground than the open slopes (the trees anchor it; no wind slab sliding off):
  // full to ~58°, gone only past ~74°. With the open slopes' edges, a wooded ravine in deep shade (the photo nearly
  // black there) kept 0.7 of that black and drew a soot-like smudge in the snowy forest above Davos Platz. And the
  // floor between the trees never goes darker than shaded needle litter (WOODS_FLOOR), whatever the photo's shade.
  const woodsCover = smoothstep(lowEdge.sub(0.22), highEdge.sub(0.2), slope.add(drift.sub(0.5).mul(0.12))).mul(float(1).sub(rocky));
  // (close by the trees stand there themselves and throw their own shade: the floor between them is snowed in, but for a little litter)
  const amongThem = woodsClose();
  const woodsSnow = mix(snow.mul(0.86), snow.div(relief).mul(0.97), amongThem);
  const held = mix(underTrees.mul(fine.mul(0.4).add(0.7)), fine.mul(0.16).add(0.88), amongThem);
  const woods = mix(max(base.mul(0.7), WOODS_FLOOR), woodsSnow, woodsCover.mul(held).min(1));
  // (the photo's asphalt, in the gaps between the drawn streets and yards: their trodden snow, streetSnow, not a grey of its own)
  const slush = mix(base, mix(vec3(0.6, 0.62, 0.66), vec3(0.8, 0.82, 0.86), fine), cover.mul(0.82));
  const winterColour = mix(mix(open, slush, paved), woods, forest);
  return mix(uncovered(base, lum), winterColour, snowLies(fine));
}

// How deep the winter lies by altitude: 0 in the valley, 1 from ~2100 m, a ragged band in between (`drift`: optional
// 0..1 noise to break the line further)
export function snowAltitude(drift = float(0.5)) {
  const wobble = mx_noise_float(positionWorld.xz.mul(0.004)).mul(90).add(drift.sub(0.5).mul(160));
  return smoothstep(200, 550, positionWorld.y.add(wobble));
}

// Snow on a roof (flat or pitched), or on a tree's boughs: white with a little texture, less on the steepest pitches;
// higher up (snowAltitude) it lies deeper, on steeper pitches and over more of the boughs
export function snowyRoof(base, roofMask) {
  if (SIMPLE()) return mix(base, SNOW, smoothstep(0.35, 0.6, normalWorld.y).mul(float(roofMask)).mul(snowLies()));
  const fine = mx_noise_float(positionWorld.mul(0.7)).mul(0.5).add(0.5);
  const snow = mix(vec3(0.76, 0.79, 0.85), vec3(0.89, 0.91, 0.94), fine);
  const high = snowAltitude();
  const lies = smoothstep(mix(float(0.35), float(0.15), high), mix(float(0.6), float(0.45), high), normalWorld.y)
    .mul(float(roofMask).mul(high.mul(0.45).add(1)).min(1));
  return mix(base, snow, lies.mul(snowLies(fine)));
}

// A water material frozen over in winter where it lies still: the lakes (at or above the Davosersee's level, the
// frame's y = 0) take snowy grey ice; the Landwasser below the lake keeps running. `still`: a node, 1 where the water
// is still wherever it lies (the town's water, js/city-grid.js: an attribute from js/terrain.js stillWater; the
// Seehof Seeli lies 3 m under the lake, and is skated on all winter). Wraps the material's nodes in place.
export function freezeWater(material, { all = false, still: stillNode = null } = {}) {
  const byHeight = smoothstep(-1.5, -0.5, positionWorld.y);
  const still = all ? float(1) : stillNode ? max(byHeight, stillNode) : byHeight;
  const ice = winter.mul(still);
  const blotch = SIMPLE() ? float(0.5) : mx_noise_float(positionWorld.xz.mul(0.08)).mul(0.5).add(0.5);
  // (blown bare and dark here, under snow there, the ridges of old cracks running across)
  const crack = SIMPLE() ? float(0) : smoothstep(0.022, 0.006, abs(mx_noise_float(positionWorld.xz.mul(0.021).add(11)))).max(smoothstep(0.016, 0.004, abs(mx_noise_float(positionWorld.xz.mul(0.05).add(71)))).mul(0.6));
  const iceColour = mix(mix(vec3(0.3, 0.38, 0.45), vec3(0.8, 0.84, 0.9), smoothstep(0.3, 0.6, blotch)), vec3(0.86, 0.9, 0.95), crack.mul(0.7));
  if (material.colorNode) material.colorNode = mix(material.colorNode, iceColour, ice);
  if (material.roughnessNode) material.roughnessNode = mix(material.roughnessNode, float(0.55), ice);
  if (material.metalnessNode) material.metalnessNode = mix(material.metalnessNode, float(0), ice);
  // (the ice lies flat: the waves' normal fades out)
  if (material.normalNode) material.normalNode = normalize(mix(material.normalNode, cameraViewMatrix.transformDirection(normalWorldGeometry), ice));
  if (material.emissiveNode) material.emissiveNode = material.emissiveNode.mul(float(1).sub(ice));
  material.needsUpdate = true;
  return material;
}

/** A street's colour and roughness (nodes) under winter's packed snow and slush; `cover` (a number or a node) how much of
 *  it the snow takes, `lies` where it lies at all */
export function streetSnow(colour, roughness, { cover = 0.75, lies = float(1) } = {}) {
  const amount = winter.mul(lies), share = float(cover);
  if (SIMPLE()) return { colour: mix(colour, vec3(0.62, 0.64, 0.68), amount.mul(share).mul(0.8)), roughness: roughness && mix(roughness, float(0.7), amount) };
  const patches = mx_noise_float(positionWorld.xz.mul(0.12)).mul(0.5).add(0.5);
  const ruts = mx_noise_float(positionWorld.xz.mul(0.9)).mul(0.5).add(0.5);
  const fine = mx_noise_float(positionWorld.xz.mul(2.3)).mul(0.5).add(0.5);
  const packed = mix(vec3(0.6, 0.62, 0.66), vec3(0.8, 0.82, 0.86), fine);
  const slush = mix(vec3(0.16, 0.17, 0.19), vec3(0.3, 0.31, 0.33), fine);
  // Snow where the patches rise above 1 - cover; slush between
  const bare = float(1).sub(share), snowy = smoothstep(bare.sub(0.12), bare.add(0.12), patches.mul(0.7).add(ruts.mul(0.3)));
  return {
    colour: mix(colour, mix(slush, packed, snowy), amount.mul(snowy.mul(0.6).add(0.4))),
    roughness: roughness && mix(roughness, mix(float(0.35), float(0.85), snowy), amount)
  };
}

// Streets in winter (the engine's own road, sidewalk, plaza and curb materials; wraps the nodes in place): packed snow
// worn into darker, wet slush in patches and along the wheel paths; `cover` how much of the surface lies under snow,
// `top` to keep the snow to the upward faces, `sides` how much of it the upright ones hold all the same (the kerbs: what the
// plough pushed against them; bare, they ran as black lines along the white streets). Road markings: `paint` fades them out under the snow instead.
export function snowyStreet(material, { cover = 0.75, top = false, sides = 0, paint = false, even = 0 } = {}) {
  if (paint) {
    if (material.opacityNode) material.opacityNode = material.opacityNode.mul(float(1).sub(winter.mul(0.85)));
    material.needsUpdate = true;
    return material;
  }
  if (!material.colorNode) return material;
  // (`even`: how much of the ground's relief the trodden snow fills: gravel's, lit by a low sun, shows as a quilt on it)
  if (even && material.normalNode) material.normalNode = normalize(mix(material.normalNode, normalViewGeometry, winter.mul(even)));
  const lies = top ? smoothstep(0.5, 0.8, normalWorld.y).mul(1 - sides).add(sides) : float(1);
  const under = streetSnow(material.colorNode, material.roughnessNode, { cover, lies });
  material.colorNode = under.colour;
  if (material.roughnessNode) material.roughnessNode = under.roughness;
  material.needsUpdate = true;
  return material;
}

// The URL's debug switches (?winter, ?summer, ?time=...) move the clock before anything is built: the winter scenery goes
// by isWinter() as the world is built (js/main.js)
if (typeof location !== 'undefined') {
  applyEventSwitch(gameClock, location.search); // (first: ?time= is that day's)
  applyClockSwitches(gameClock, location.search, presetMinute);
}
target = gameClock.isWinter ? 1 : 0;
winter.value = gameClock.winterBlend;
