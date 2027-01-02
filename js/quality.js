// js/quality.js
// The device profile: "desktop" (everything) or "mobile" (phones and tablets, small-memory devices). iOS Safari closes
// a tab at ~1-1.5 GB of memory (JS heap and GPU together), so the mobile profile keeps the whole app under ~600 MB:
// lower-resolution orthophotos and atlases over a shorter radius, no high-resolution data, no sharp roof crops, no sun
// shadow maps (their two cascade passes kept a render object and shader state for every caster: ~150 MB of JavaScript
// and a third of the draws; ?qset=shadows:true brings them back, 1024 px a cascade over a shorter range), no
// screen-space reflections or MSAA, fewer trees, cars, pedestrians and skiers, and the winter-only scenery built only
// once winter is switched on.
// "Mobile lite" (an iPhone 13 closed the tab while the shaders compiled, already near its limit before): the static
// meshes' vertices shared and their normals in bytes (js/gpu-memory.js compactStaticGeometry, ~110 MB of vertex data
// down to ~60 MB), the precompile limited to the start view (frustum culling off had uploaded the whole valley's
// vertices at once), the relief beyond the map in its coarser levels only, a quarter of the forest, atlases at a
// quarter, smaller clustered-light lists. In Chrome's iPhone emulation: ~325 MB (JS heap + GPU) at the start instead of
// ~540 MB, ~245 MB before the compile instead of ~430 MB.
//
// Chosen automatically (touch screen with a coarse pointer and a small screen, iOS / iPadOS, Android, or
// navigator.deviceMemory <= 4 GB); `?quality=mobile` or `?quality=desktop` in the URL overrides it. The WebGL 2
// fallback (no WebGPU) is slower and keeps more copies in memory: setBackend() makes the mobile profile sparer still.

import { KEYS } from './storage-keys.js';
import { chore, guessLevel, readSaved } from './quality-governor.js';

const PROFILES = {
  desktop: {
    name: 'desktop',
    mobile: false,
    pixelRatio: 1.5, // canvas pixels per CSS pixel at most, never more than the screen has (pixelRatioNow() below)
    antialias: true,
    ssr: true,
    ao: true, // the shade in corners and under things (js/ambient-occlusion.js; from the normals kept for the reflections, so not without ssr)
    windowDepth: true, // the windows sit in their walls (js/window-depth.js; ?qset=windowDepth:false to compare)
    surfaceTextures: true, // the grain of asphalt, plaster and wood from pictures (js/surface-textures.js)
    bloomScale: 0.5,
    shadows: true,
    shadowMapSize: 0, // 0: by the device (lighting.js: 3072, or 2048 where textures can't be that large)
    shadowFarMax: 720, // the sun's shadow range (m) at the most (from the air); 200 m at street level
    hires: true, // the optional high-resolution roof crops (npm run data:hires), when present
    fineOrtho: false, // the finer orthophotos outside the settled ground (data/ortho-fine/; ULTRA below)
    ssrScale: 0.5, ssrQuality: 0.25, // the reflections' resolution and how closely their rays are followed (js/main.js)
    grassReach: 42, // m: blades of grass round the camera in summer (js/grass.js; 0: none, ?qset=grassReach:0 to compare)
    surroundReflections: true, // the vehicles mirror the houses and mountains about them (js/surround-reflections.js)
    orthoFullNear: 1200, orthoFullFar: 1600, orthoFullScale: 1, orthoSmall: 1 / 8, orthoLoads: 3,
    // winter: no high-resolution image, the light one at half its size (the snow covers the photo; js/ortho-levels.js);
    // a chunk the vector ground covers to orthoSkipCoverage keeps the small image only (2: never, not used yet)
    orthoWinterLevel: 1, orthoWinterScale: 0.5, orthoSkipCoverage: 2,
    // the settled ground near the camera drawn from its ground cover (data/ground-classes/: lawn, shrubs, asphalt, paving)
    // instead of the photograph with its shadows, cars and roofs (js/swissimage.js; ?qset=groundClasses:false to compare)
    groundClasses: true,
    coverReach: 0, coverReachFar: 0, coverMost: 0, // (0: as near as the photographs; see the mobile profile)
    orthoWhenSeen: false,
    orthoAround: 1, // the aerial picture of the land round the map: of its full size, 5 m a pixel (0: none, painted meadows and woods)
    roofOrthophotos: true, // the buildings' roofs drape the orthophoto of their terrain chunk
    sharpRoofs: true, sharpRoofNear: 420, sharpRoofFar: 700, // the sharp roof crops (data/roofs) near the camera
    treeShare: 1, // share of the forest's trees planted (the town's are always)
    treeDistance: 1, // scale of the trees' drawing distances
    treeDetail: 1, // scale of the distances within which a tree stands in full detail and with its branches (trees.js LOD_NEAR, LOD_MID)
    parkedFar: 1600, // m: the parked cars' proxies are shown within this of the camera (parking.js)
    mapPixelRatio: 2, // the full map's canvases: device pixels per CSS pixel at most (town-map.js resizeFullCanvas)
    softCanvases: false, // every 2D canvas drawn by the page itself, not by the GPU process (see the mobile profile)
    mapRedrawMs: 0, // the open full map is drawn anew every frame (0) or every so many ms (town-map.js update)
    lampSegments: [8, 5], // the Davos streetlights' swan neck: tube segments along and around (street-details.js)
    cars: 100, bikes: 225, pedestrians: 260, skiers: 72, crossCountrySkiers: 48,
    atlasScale: 1, // the canvas atlases (shop signs, road signs)
    tidyEvery: 0, // s between two clear-ups of JavaScript's memory (js/tidy-memory.js; 0: the browser's own time)
    tidyLoading: 2, // s, the same while the town is being built
    nearScenery: false, // the viaducts, underpasses and the Parsennbahn's rooms built only near the camera (js/near-parts.js)
    extras: true, // what is small, far off and in nobody's way: the avalanche barriers, the hiking signposts, the sewage works' solar roof
    golfReach: 0, // m: the golf course is drawn this near to it (js/golf.js; 0: from everywhere)
    fitSlack: 0, // m: how far the streets may lie under the terrain's exact shape (an eighth of it over), to be cut into fewer pieces (js/terrain.js easeCuts)
    drapeScale: 1, // overlays draped on the terrain (golf, rails, trails) split down to edges this much longer (at most 8 m)
    lazyWinter: false, // build the winter-only scenery (pistes, trails) at once, so switching season never stalls
    buildingLoads: 8, buildingNear: 450, // swissBUILDINGS3D tiles parsed at once, and the radius loaded before the start
    buildingCell: 0, // swissBUILDINGS3D tiles merged into cells of this size (m), one mesh each (0: a mesh a tile)
    precompile: true, // compile the pipelines behind the loading screen (?qset=precompile:false: when first seen)
    forceWebGL: false, // ?qset=forceWebGL:true: the WebGL 2 backend even where WebGPU is available
    stagedDraws: false,
    releaseCpu: true, // drop the CPU copies of uploaded static geometry (?qset=releaseCpu:false keeps them)
    staticDraws: true, // the static town recorded once in render bundles and replayed (js/static-draws.js; ?qset=staticDraws:false to compare)
    reliefCulling: true, // what a mountain hides is left out (js/horizon.js), recorded or not (?qset=reliefCulling:false to compare)
    flatDraws: false, // nothing drawn with an index buffer (see the mobile profile; js/gpu-memory.js flattenDraws)
    dropShaderModules: false, // a shader module only while its pipeline is made (see the mobile profile; js/gpu-memory.js)
    dropFar: null, // { after, beyond }: far geometry not drawn for a while off the GPU (see the mobile profile; js/gpu-memory.js)
    framesInFlight: 0, // frames on the GPU at once at most (0: as many as the browser lets; see the mobile profile)
    terrainChunk: 64, // nodes a terrain chunk side (8 m a node: 512 m); the orthophotos come in tiles of 64
    terrainBlock: 4, // far off, this many chunks a side drawn as one (js/terrain.js; 0: never)
    compactGeometry: false, // share the static meshes' equal vertices and keep their normals in bytes (js/gpu-memory.js)
    precompileAll: true, // precompile every pipeline of the town (frustum culling off); else only what the start view shows
    clusterLights: [256, 32, 28, 48], // ClusteredLighting: lights at most, tile px, depth slices, lights per cluster
    clusteredLighting: true, // the street lamps, shop and vehicle lights as real lights (else emissive glow and sprites only)
    simpleMaterials: false, // the biggest procedural materials (landmarks, water, ...) in a plainer, much shorter shader
    shaderLog: false, // log every shader module in the start-up breadcrumbs (always on the mobile profile; js/gpu-diagnostics.js)
    skip: '', // ?qset=skip:landmarks+golf (or skip:all): whole systems left out, to find what breaks a device (see SKIP_NAMES)
    surroundingsFull: true, // the relief out to the Alps in full detail near by (else its coarser levels only)
    treeAtlas: 2048, // the leaf atlas (px a side, 4 x 4 tiles)
    facadeAtlas: 2048, // the photographed houses' facade atlas (px a side; decoded at this size at most)
    deferScenery: false, // build the golf course and the streams after the first frame (their build's garbage apart)
    playerModel: '', // the player's figure for a test, over the menu's choice (?qset=playerModel:police-m01; js/player-figure.js)
    newFigures: true, // the people of js/character/ as the player and in the missions (?qset=newFigures:false: the ones before)
    summitNames: false, // the names and heights of the summits round about over the view, off by default (?qset=summitNames:true; js/names.js)
    worldRadius: 0, // m: the streets, sidewalks, markings, track bed and car parks only this far round the player, streamed in cells (0: everywhere at once)
    // m: the hand-built house groups (js/dorf-ost.js and the like) in full detail only this far round the camera's
    // look-ahead, in 250 m cells, their roofed shells (with windows lit at night) farther out and a plain skyline beyond
    // (js/residential-buildings.js; 0: every house in full detail at the start). Measured in Node on the 52 groups: all at
    // once ~900k triangles, ~300 meshes, ~117 MB of vertices and ~4.7 s of building; 500 m round Bahnhof Davos Platz
    // ~220k triangles, ~380 meshes, ~27 MB
    residentialDetailRadius: 500,
  },
  mobile: {
    name: 'mobile',
    mobile: true,
    pixelRatio: 1,
    antialias: false,
    ssr: false,
    ao: false,
    windowDepth: false,
    surfaceTextures: false,
    bloomScale: 0.25,
    shadows: false,
    shadowMapSize: 1024,
    shadowFarMax: 240,
    hires: false,
    fineOrtho: false,
    ssrScale: 0.5, ssrQuality: 0.25,
    grassReach: 0,
    surroundReflections: false,
    orthoFullNear: 450, orthoFullFar: 650, orthoFullScale: 0.5, orthoSmall: 1 / 8, orthoLoads: 1,
    orthoWinterLevel: 1, orthoWinterScale: 0.25, orthoSkipCoverage: 2,
    // the ground cover at 1 m a pixel, two bytes each: 3.5 MB a chunk of 1 km where its photograph takes 6.3 MB. Shown by
    // the chunks within coverReach m of the camera (until coverReachFar), three at most: 10.5 MB, where the photographs
    // of two chunks took 12.6 MB (js/ortho-levels.js coversShown); one of them fetched and decoded at a time
    groundClasses: true, coverReach: 40, coverReachFar: 140, coverMost: 3,
    // (a terrain chunk's image only once the chunk is drawn: an ImageBitmap is closed after its upload, and one for each of
    // the ~1300 chunks kept ~1.3 MB of graphics memory each in Safari's web process, far more than its pixels)
    orthoWhenSeen: true,
    orthoAround: 0.3, // (16 m a pixel)
    roofOrthophotos: false,
    sharpRoofs: false, sharpRoofNear: 0, sharpRoofFar: 0,
    treeShare: 0.25,
    treeDistance: 0.6,
    // (what a frame draws is what Safari's GPU process holds: 409 shrubs of 732 triangles, 511 parked cars of 480 and
    // 1866 lamp masts of 128 were 700k of 1.6 M triangles a frame)
    treeDetail: 0.75,
    parkedFar: 700,
    // (the full map's four screen-sized canvases at 1.5 instead of 2; they are let go again when the map closes)
    mapPixelRatio: 1.5,
    // Safari draws a 2D canvas in its GPU process, which iOS ends at about 300 MB and which the game alone fills to
    // 270-295 MB (WebKit on a Mac, 2026-12-19): the atlases', signs' and radar's canvases held 30-45 MB of it, and
    // opening the full map took it to 416 MB for a second and a half and to 326 MB after (the page was gone at once on
    // an iPhone 13). A canvas made with willReadFrequently is drawn by the page's own process instead: the game alone
    // 249 MB, the map 320 MB at its peak and 225 MB open. See softCanvases below; ?qset=softCanvases:false to compare.
    softCanvases: true,
    // (the open map drawn anew every frame held another 35-40 MB there, drawn once none: 278 MB at the peak, 200 open)
    mapRedrawMs: 400,
    lampSegments: [4, 3],
    cars: 40, bikes: 60, pedestrians: 90, skiers: 24, crossCountrySkiers: 16,
    atlasScale: 0.25,
    tidyEvery: 5, // (12 let it climb to 1650 MB as soon as somebody plays, 5 keeps it at 1350: Safari puts its own clearing up off while the page is touched)
    tidyLoading: 2,
    golfReach: 450,
    nearScenery: true,
    extras: false, // (11 MB of the page's memory, the user's choice, 2027-01-02)
    fitSlack: 0.04,
    drapeScale: 2,
    lazyWinter: true,
    buildingLoads: 2, buildingNear: 250, // (each tile peaks at tens of MB while parsed: fewer at once on a phone)
    // (Safari's web and GPU processes hold ~16 KB a GPU object whatever its size, and iOS kills them by size: the 1666
    // tile meshes were ~1400 buffers and 256 draws a frame; the tiles lie ~460 m apart, cells of 1 km make ~200 meshes. Needs no roof images,
    // which are per tile: roofOrthophotos and sharpRoofs are off here)
    buildingCell: 1000,
    precompile: false, // (on an iPhone the precompile killed the GPU process: the pipelines compile when first seen)
    forceWebGL: false, // ?qset=forceWebGL:true: the WebGL 2 backend even where WebGPU is available
    stagedDraws: true, // introduce new geometry and shaders over several WebGPU frames
    releaseCpu: true, // drop the CPU copies of uploaded static geometry (?qset=releaseCpu:false keeps them)
    staticDraws: false, // (render bundles untested in Safari's GPU process)
    reliefCulling: true,
    compactGeometry: true,
    // (nothing drawn with an index buffer: Safari checks every indexed draw's indices on the GPU first, and its GPU
    // process, the one iOS kills first at 300 MB, held ~200 MB for the terrain's indexed chunks and ~100 MB for the
    // rest of the town's, far more than the index buffers save in vertex data; the web process ~250 MB as well;
    // js/gpu-memory.js flattenDraws, the first time a geometry is drawn: what the camera never reaches stays indexed in
    // JavaScript, a third of the corners; ?qset=flatDraws:false to compare)
    flatDraws: true,
    // (Safari's GPU process holds ~1.7 MB a shader module for as long as the page does, and three.js holds all of
    // them: ~90 MB here for modules the pipelines no longer need; js/gpu-memory.js dropShaderModules)
    dropShaderModules: true,
    // (what has been seen stayed on the GPU for good: 107 MB at the start, 195 after a tour of forty places; with this 175 after
    // one round of thirty and 178 after the second. What JavaScript no longer has, releaseCpu, stays)
    dropFar: { after: 20, beyond: 400 }, // s, m
    // (Safari's GPU process holds every frame in flight with all it draws, ~30 MB each: never more than two. One at a
    // time had the page and the GPU wait for each other: 25 ms a frame where two make 10.6. One still while the game
    // loads, and for a day after the device lost its GPU: js/frame-guard.js framesAllowed; ?qset=framesInFlight:1)
    framesInFlight: 2,
    // (chunks of 1024 m, 336 instead of 1344 meshes: Safari's web and GPU processes hold ~16 KB a GPU object whatever
    // its size; each chunk's orthophoto is composed of its 2 x 2 tiles, js/swissimage.js)
    terrainChunk: 128,
    terrainBlock: 2, // (168 of a frame's 850 draws were the terrain's chunks, most of them kilometres away)
    precompileAll: false, // (frustum culling off uploaded every vertex of the valley at once: only the start view's)
    clusterLights: [64, 64, 16, 16],
    // (an iPhone 13's GPU process died on a shader module at the start: no clustered light loop in every lit shader,
    // and the biggest procedural materials in short shaders; ?qset=clusteredLighting:true,simpleMaterials:false)
    clusteredLighting: false,
    simpleMaterials: true,
    shaderLog: true,
    skip: '',
    surroundingsFull: false,
    treeAtlas: 512,
    facadeAtlas: 512,
    deferScenery: true,
    playerModel: '',
    newFigures: true,
    summitNames: false,
    // (an iPhone 13 closed the tab while the town's ground layers were built, even with every other system left out:
    // ~6.8 GB of short-lived arrays for the whole valley, which Safari's garbage collector let pile up to ~2.5 GB. Only
    // the town about this far round the player gets its streets, sidewalks, curbs, markings, track bed and car parks,
    // built in 500 m cells that follow the player (js/world-stream.js: a phone loads a cell within 600 m and
    // goes again 300 m farther out); beyond, the terrain with its orthophoto. A teleport farther than the radius
    // reloads the town around the destination.)
    worldRadius: 1300,
    residentialDetailRadius: 150, // (the next few streets only: ~100k triangles and ~9 MB round Bahnhof Davos Platz)
  }
};
// A VR headset (Meta Quest in its browser, or ?vr=1; js/xr.js): the phone's profile on the WebGL 2 backend, which is
// the one three.js renders WebXR with. Its hooks for Safari's GPU process (flatDraws, dropShaderModules,
// framesInFlight) are WebGPU-only and off; the scene is drawn twice a frame at 72 Hz, so the town round about is
// smaller and the forest sparser still. ?qset= tunes it as any profile (xrScale: the eye buffers' scale, xrMultiview:
// both eyes in one pass, xrVignette: the comfort vignette while moving).
PROFILES.quest = {
  ...PROFILES.mobile,
  name: 'quest',
  xr: true,
  forceWebGL: true,
  stagedDraws: false,
  flatDraws: false,
  dropShaderModules: false,
  framesInFlight: 0,
  shaderLog: false,
  groundClasses: false, // (not tried on the headset yet)
  worldRadius: 1000,
  // (the house groups all at once were ~900k triangles drawn for both eyes: in detail the next streets only, which
  // the headset's eye buffers still resolve)
  residentialDetailRadius: 300,
  treeShare: 0.18,
  treeDistance: 0.5,
  buildingNear: 200,
  parkedFar: 450,
  cars: 28, bikes: 36, pedestrians: 60, skiers: 16, crossCountrySkiers: 10,
  xrScale: 1,
  xrMultiview: false,
  xrVignette: true,
};
for (const p of Object.values(PROFILES)) if (p.xr === undefined) Object.assign(p, { xr: false, xrScale: 1, xrMultiview: false, xrVignette: true });

/** Why the profile was chosen (for the console and the tests) */
export function detectProfile(env = globalThis) {
  const nav = env.navigator || {};
  const loc = env.location;
  const forced = loc ? new URLSearchParams(loc.search).get('quality') : null;
  if (forced === 'ultra') return { name: 'desktop', reason: '?quality=ultra' };
  if (forced === 'mobile' || forced === 'desktop' || forced === 'quest') return { name: forced, reason: `?quality=${forced}` };
  const vr = loc ? new URLSearchParams(loc.search).get('vr') : null;
  const ua = nav.userAgent || '';
  if (vr !== null && vr !== '0' && vr !== 'false') return { name: 'quest', reason: '?vr' };
  if (/OculusBrowser|Quest/.test(ua)) return { name: 'quest', reason: 'Meta Quest' };
  const iOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && (nav.maxTouchPoints || 0) > 1); // (iPadOS asks for the desktop site)
  if (iOS) return { name: 'mobile', reason: 'iOS' };
  if (/Android/.test(ua)) return { name: 'mobile', reason: 'Android' };
  if (typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 4) return { name: 'mobile', reason: `deviceMemory ${nav.deviceMemory} GB` };
  const coarse = typeof env.matchMedia === 'function' && env.matchMedia('(pointer: coarse)').matches && !env.matchMedia('(any-pointer: fine)').matches;
  const scr = env.screen || {};
  const small = Math.min(scr.width || Infinity, scr.height || Infinity) <= 900;
  if (coarse && small) return { name: 'mobile', reason: 'touch screen' };
  return { name: 'desktop', reason: 'default' };
}

/**
 * Ultra: what a fast computer has to spare, and what a film of the game wants (the menu's Graphics, or ?quality=ultra; the desktop's
 * only). Laid over the desktop profile at the start: chosen while one plays, it comes with the next start. Much more on the GPU than
 * the desktop profile on a sharp screen
 */
export const ULTRA = {
  pixelRatio: 2, ssrQuality: 0.4, bloomScale: 1, // (reflections in full resolution too: 12 ms a frame for hardly a difference)
  shadowMapSize: 4096, shadowFarMax: 1100,
  fineOrtho: true, orthoFullNear: 2000, orthoFullFar: 2500, orthoLoads: 6, orthoWinterScale: 1,
  sharpRoofNear: 700, sharpRoofFar: 1000,
  treeDistance: 1.6, treeDetail: 1.7, parkedFar: 2400, residentialDetailRadius: 800
};

const detected = detectProfile();

/** The active profile's settings (one shared object: read it when building, it doesn't change afterwards) */
export const QUALITY = { ...PROFILES[detected.name], reason: detected.reason, backend: 'WebGPU' };

/** Whether this start was built as Ultra */
export const BUILT_ULTRA = QUALITY.name === 'desktop' && wantsUltra(globalThis, detected);
if (BUILT_ULTRA) Object.assign(QUALITY, ULTRA);
function wantsUltra(env, { reason }) {
  if (reason === '?quality=ultra') return true;
  const search = new URLSearchParams(env.location?.search || '');
  if (!env.location || search.has('quality') || search.has('qset')) return false;
  try { return readSaved(env.localStorage, KEYS.quality, 'desktop').mode === 'ultra'; } catch { return false; }
}

// Single settings can be overridden for testing: ?qset=ssr:true,shadowMapSize:2048
if (globalThis.location) {
  for (const pair of (new URLSearchParams(globalThis.location.search).get('qset') || '').split(',')) {
    const [key, raw] = pair.split(':');
    if (!(key in QUALITY) || raw === undefined) continue;
    QUALITY[key] = raw === 'true' ? true : raw === 'false' ? false : Number.isFinite(+raw) ? +raw : raw;
  }
}
if (!QUALITY.ssr) QUALITY.ao = false;
if (QUALITY.softCanvases) softCanvases(globalThis);

// --- The level: how much of the profile this device manages (js/quality-governor.js measures it, js/main.js) -----------------------
/** The shares of a level, 3 (all of the profile) down to 0: the people, the traffic; how far parked cars, trees, houses in detail and the
 *  sun's shadows reach; how far the grass reaches, under a half its near layer only (js/grass.js); `pixels` how much of the profile's pixelRatio */
export const LEVELS = [
  { grass: 0, people: 0.35, traffic: 0.5, parked: 0.45, trees: 0.6, detail: 0.5, shadow: 0.45, pixels: 0.6 },
  { grass: 0.4, people: 0.6, traffic: 0.7, parked: 0.65, trees: 0.8, detail: 0.7, shadow: 0.65, pixels: 0.67 },
  { grass: 0.8, people: 0.8, traffic: 0.85, parked: 0.8, trees: 0.9, detail: 0.85, shadow: 0.8, pixels: 0.84 },
  { grass: 1, people: 1, traffic: 1, parked: 1, trees: 1, detail: 1, shadow: 1, pixels: 1 }
];
const SHADOW_FAR = QUALITY.shadowFarMax;
/** The shares in force now: read each time they are needed (one shared object), they change while one plays */
export const LIVE = { ...LEVELS[3], level: 3 };
export function setLevel(level) {
  Object.assign(LIVE, LEVELS[level], { level });
  QUALITY.shadowFarMax = SHADOW_FAR * LIVE.shadow; // (js/lighting.js reads it every frame)
}
/** The canvas pixels per CSS pixel at the level in force: a sharp screen gets more than one, no screen more than it has, and none less than
 *  one but where there are too many even so (`fewer`, js/quality-governor.js) */
export function pixelRatioNow(fewer = false, screen = globalThis.devicePixelRatio || 1) {
  return Math.max(1, Math.min(screen, QUALITY.pixelRatio * LIVE.pixels)) * (fewer ? 0.8 : 1);
}
/** What only a start can change, for the levels below the middle: the reflections, the smoothed edges. The desktop's only: the phone
 *  has none of it */
function buildFor(level) {
  if (QUALITY.mobile || QUALITY.xr) return;
  if (level <= 1) QUALITY.ssr = QUALITY.ao = false;
  if (level <= 0) { QUALITY.antialias = false; QUALITY.bloomScale = Math.min(QUALITY.bloomScale, 0.25); }
}
/** The level to begin with where nothing has been measured yet */
export const likelyLevel = () => { const nav = globalThis.navigator || {}; return guessLevel({ mobile: QUALITY.mobile, cores: nav.hardwareConcurrency, memory: nav.deviceMemory, chore: QUALITY.mobile ? 0 : chore() }); };
/** How the graphics are set: { mode, level, ceiling, fixed }. A link's ?quality or ?qset has the say: nothing is measured then */
export const GRAPHICS = (() => {
  let storage = null; try { storage = globalThis.localStorage ?? null; } catch { /* storage off */ }
  const search = new URLSearchParams(globalThis.location?.search || '');
  if (!globalThis.location || search.has('quality') || search.has('qset') || QUALITY.xr) return { mode: 'auto', level: 3, measured: null, ceiling: 3, fixed: true };
  const saved = readSaved(storage, KEYS.quality, QUALITY.name);
  return { ...saved, level: saved.level ?? likelyLevel(), fixed: saved.mode !== 'auto' };
})();
setLevel(GRAPHICS.level);
if (!GRAPHICS.fixed || GRAPHICS.mode !== 'auto') buildFor(GRAPHICS.level);

/**
 * Every 2D context made from now on is asked for with `willReadFrequently`, unless its maker says otherwise: the
 * browser then keeps the canvas in the page's own memory and draws it there, not in the GPU process (see the mobile
 * profile's softCanvases). Set before any module draws: this module is among the first evaluated.
 */
export function softCanvases(env) {
  for (const Canvas of [env.HTMLCanvasElement, env.OffscreenCanvas]) {
    const proto = Canvas?.prototype;
    if (!proto || proto.softCanvases) continue;
    const getContext = proto.getContext;
    proto.getContext = function (type, options) {
      if (type !== '2d' || options?.willReadFrequently !== undefined) return getContext.call(this, type, options);
      return getContext.call(this, type, { ...options, willReadFrequently: true });
    };
    proto.softCanvases = true;
  }
}

/**
 * The systems ?qset=skip:a+b+c leaves out (a bisect switch for devices that crash at the start: "+" or spaces between
 * the names; "all" leaves out every one of them, which keeps the terrain with its orthophotos, the player and the camera).
 */
export const SKIP_NAMES = ['buildings', 'grass', 'landmarks', 'detailhouses', 'golf', 'ground', 'parking', 'parkingTraffic', 'shops', 'streams', 'signs', 'bergbahnen',
  'rhb', 'traffic', 'pedestrians', 'trees', 'details', 'winter', 'snowfall', 'rainfall', 'surroundings', 'lights', 'postfx', 'water', 'walls'];

/** The skipped systems' names (a Set; 'all' expanded) */
export function parseSkip(value) {
  const names = String(value || '').toLowerCase().split(/[\s+|;]+/).filter(Boolean);
  return new Set(names.includes('all') ? SKIP_NAMES : names.filter((n) => SKIP_NAMES.includes(n)));
}

export const SKIP = parseSkip(QUALITY.skip);
/** Whether the system is left out (?qset=skip:...) */
export const skipped = (name) => SKIP.has(name);
/** The skip setting as shown on the loading screen and in the breadcrumbs ('' when nothing is skipped) */
export const skipLabel = () => (SKIP.size === SKIP_NAMES.length ? 'all' : [...SKIP].join('+'));
if (SKIP.has('lights')) QUALITY.clusteredLighting = false;

/**
 * Called once the renderer knows its backend. On the WebGL 2 fallback the mobile profile streams fewer, smaller
 * orthophotos and trees (and never draws shadow maps); the desktop profile keeps its settings.
 */
export function setBackend(isWebGPU) {
  QUALITY.backend = isWebGPU ? 'WebGPU' : 'WebGL 2';
  if (isWebGPU) return QUALITY;
  if (QUALITY.mobile) {
    Object.assign(QUALITY, { shadows: false, orthoFullNear: 350, orthoFullFar: 500, orthoFullScale: 0.5, treeShare: 0.18, treeDistance: 0.5, bloomScale: 0.25 });
  }
  return QUALITY;
}

/**
 * The part of the valley built in detail (QUALITY.worldRadius around the start; everywhere when 0): js/main.js sets
 * its centre before building, the builders ask inWorld() / boxInWorld() for what to leave out.
 */
export const WORLD = { x: 0, z: 0, radius: Infinity };
export function setWorldCenter(x, z) {
  WORLD.x = x; WORLD.z = z;
  WORLD.radius = QUALITY.worldRadius > 0 ? QUALITY.worldRadius : Infinity;
}
/** Whether (x, z) lies within the detailed part of the valley (`pad` metres beyond its edge too) */
export const inWorld = (x, z, pad = 0) => WORLD.radius === Infinity || Math.hypot(x - WORLD.x, z - WORLD.z) <= WORLD.radius + pad;
/** Whether the box reaches into the detailed part of the valley */
export function boxInWorld(minX, maxX, minZ, maxZ, pad = 0) {
  if (WORLD.radius === Infinity) return true;
  const dx = Math.max(minX - WORLD.x, 0, WORLD.x - maxX), dz = Math.max(minZ - WORLD.z, 0, WORLD.z - maxZ);
  return Math.hypot(dx, dz) <= WORLD.radius + pad;
}
/** Whether the segment a-b ({x, z}) comes within the detailed part of the valley */
export function segmentInWorld(ax, az, bx, bz, pad = 0) {
  if (WORLD.radius === Infinity) return true;
  const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9;
  const t = Math.max(0, Math.min(1, ((WORLD.x - ax) * dx + (WORLD.z - az) * dz) / L2));
  return Math.hypot(ax + t * dx - WORLD.x, az + t * dz - WORLD.z) <= WORLD.radius + pad;
}

/**
 * Regions: the part of the valley a builder builds for. The radius-dependent builders (js/city-grid.js ground layers,
 * js/road-paint.js, js/trams.js track bed, js/parking.js) take one; on the desktop profile it is REGION_ALL, on the
 * mobile profile js/world-stream.js hands them the 500 m cells around the player, one at a time, as the player moves.
 *  - point(x, z, pad), box(minX, maxX, minZ, maxZ, pad), segment(ax, az, bx, bz, pad): whether something there comes
 *    within `pad` m of the region (for the neighbours a piece is clipped against: a little beyond the region too);
 *  - owns(x, z), ownsSegment(ax, az, bx, bz): whether the region builds the thing (a cell owns the points in its
 *    half-open square and the segments whose middle lies in it, so that neighbouring cells never build a piece twice).
 */
export const REGION_ALL = Object.freeze({
  all: true, point: () => true, box: () => true, segment: () => true, owns: () => true, ownsSegment: () => true
});
/** The square [minX, maxX) x [minZ, maxZ) */
export function rectRegion(minX, maxX, minZ, maxZ) {
  const point = (x, z, pad = 0) => x >= minX - pad && x <= maxX + pad && z >= minZ - pad && z <= maxZ + pad;
  const box = (bMinX, bMaxX, bMinZ, bMaxZ, pad = 0) => bMaxX >= minX - pad && bMinX <= maxX + pad && bMaxZ >= minZ - pad && bMinZ <= maxZ + pad;
  const segment = (ax, az, bx, bz, pad = 0) => {
    // (Liang-Barsky: the part of the segment inside the padded square)
    const x0 = minX - pad, x1 = maxX + pad, z0 = minZ - pad, z1 = maxZ + pad;
    const dx = bx - ax, dz = bz - az;
    let t0 = 0, t1 = 1;
    for (const [p, q] of [[-dx, ax - x0], [dx, x1 - ax], [-dz, az - z0], [dz, z1 - az]]) {
      if (p === 0) { if (q < 0) return false; continue; }
      const r = q / p;
      if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; }
      else { if (r < t0) return false; if (r < t1) t1 = r; }
    }
    return true;
  };
  const owns = (x, z) => x >= minX && x < maxX && z >= minZ && z < maxZ;
  return { all: false, minX, maxX, minZ, maxZ, point, box, segment, owns, ownsSegment: (ax, az, bx, bz) => owns((ax + bx) / 2, (az + bz) / 2) };
}
/** The region the profile builds at once: everything (desktop), or the circle round WORLD's centre (js/quality.js worldRadius) */
export function worldRegion() {
  if (WORLD.radius === Infinity) return REGION_ALL;
  return { all: false, point: inWorld, box: boxInWorld, segment: segmentInWorld, owns: inWorld, ownsSegment: segmentInWorld };
}

export { PROFILES as QUALITY_PROFILES };
