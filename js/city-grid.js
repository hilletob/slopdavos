import { FULL, bedAt, inLake } from './davos-lake.js';
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { attribute } from 'three/tsl';
import {
  blockAt,
  solidBlockNear,
  TOWN_DATA,
  nearestRoads,
  roadCloserThan,
  pointInPoly,
  waterAt
} from './city-config.js';
import {
  createRoadSurfaceMaterial,
  createSidewalkMaterial,
  createCurbMaterial,
  createWaterMaterial,
  createParkLawnMaterial,
  createParkPavingMaterial,
  createTrailMaterial,
  createRoadPaintMaterial
} from './tsl-materials.js';
import { LANDMARK_EXCLUSIONS, BERGHAIN_TREE_SITES, SURVEYED_FOOTPRINTS } from './landmarks.js';
import { LAMP_ROADS, LAMP_SITES } from './lamp-sites-data.js';
import { mappedPoints, mappedBounds, mappedPolygonGeometry, mappedStrip, mappedRoadSegments, mappedGeometryGroups } from './mapped-geometry.js';
import { CROSSWALKS } from './crosswalks-data.js';
import { streetCorners, cornersIn, convexPlanes, inCornerCut } from './street-corners.js';
import { freezeWater, snowyStreet } from './season.js';
import { TLM_TREES } from './tlm-trees-data.js';
import { railClearance } from './rail-clearance.js';
import { inCleared } from './cleared-sites.js';
import { GOLF } from './golf-data.js';
import { SKI_PISTES } from './ski-pistes-data.js';
import { BERGBAHNEN } from './bergbahnen-data.js';
import { SPECIES_INDEX as TREE, SPECIES_HEIGHT, plantedTree, plantedAt } from './trees.js';
// (the sled run's forest aisles, js/missions-data-fondue.js: [x0, z0, x1, z1] each)
export const SLED_AISLES = [[-1328.5, -51.6, -1304.8, -36], [-1215.7, -138.5, -1209.8, -95], [-1265.5, 177.5, -1248.1, 214.1]];
import { worldReady } from './world-ready.js';
import { buildTurn } from './build-turns.js';
import { QUALITY, REGION_ALL, WORLD } from './quality.js';
import { indexGeometry } from './gpu-memory.js';
import { withoutTraced } from './ground-markings-area.js';
import { busBaySegments, streetBaySegments } from './bus-bays.js';
import { FRAME } from './davos-frame.js';
import { offTheRails, onCrossingRails } from './level-crossing-sites.js';
import { isBenched, outsideQuads } from './path-bench.js';
import { nearFlowTrail } from './missions-data-bike.js';
import { nearHornRun } from './missions-data-rinerhorn.js';
import { nearSnowPark } from './snow-park-data.js';
import { PATH_BENCHES, inOpening, openingsIn } from './terrain.js';
import { snowLifts } from './snow-surface.js';
import { TERRAIN, bankHeight, streamAt, BANK, stillWater, naturalBank, inWaterBody, bedCut, apronTriangles, bankStones } from './terrain.js';
import { buildTerrainMeshes, carveRoads, drapeOverlay, fitEdge, displaceGeometry, groundHeight, waterSurfaceHeight, deckHeight, deckHalfWidth, pierClear, addRaisedSidewalk, RAISED_SIDEWALK_TOP, OVERPASSES } from './terrain.js';
import { inFlatRing as inRing, inPairRing } from './ring.js';
import { UNDERPASS, onLid, rampLine, underpassParts } from './underpass-parts.js';
import { VIADUCT_WAYS } from './wiesener-viadukt-data.js';
import { ALBULA_VIADUCTS } from './landwasser-viadukt-data.js';
import { arch, bridgeLook, bridgeMaterials, girder, pieceBuilder, railBridgeLook, railing, span } from './bridges.js';

// Live construction data consumed by the building and street-detail builders after buildCityGrid().
let parkTreeSites; // null once packTreeSites() has run
let mappedStreetSites = [];

const CITY_MERGE_CELL = 1000; // m: tiles of the merged ground layers (roads, sidewalks, curbs, lawns, paint, water)
const CITY_MERGE_MAX_VERTICES = 1 << 20; // per merged mesh (non-indexed, ~32 MB of attributes at most)

// (the mobile profile: the build pauses now and then, so that Safari's garbage collector gets to free the pieces already
// merged before the next pile up: without, JavaScriptCore let the build's short-lived arrays grow to ~2.5 GB)
// (on the phone, once one plays: a cell's streets a few ms at a time, or the picture stood still for 50-200 ms at each)
const SLICE = 5; // ms, in its turn (js/build-turns.js)
const slices = () => {
  let from = performance.now();
  return {
    over: () => QUALITY.mobile && worldReady() && performance.now() - from > SLICE,
    rest: () => buildTurn().then(() => { from = performance.now(); })
  };
};
const buildPause = () => (QUALITY.mobile ? buildTurn(30) : null);

// The ground layers' materials, shared by everything built with them (the town at the start and, on the mobile
// profile, the cells js/world-stream.js builds while playing)
let cityMats = null;
function cityMaterials() {
  if (cityMats) return cityMats;
  // In winter (season.js) the streets lie under packed snow and slush, the lakes freeze over
  const roadMat = snowyStreet(createRoadSurfaceMaterial(), { cover: 0.7 });
  const sidewalkMat = snowyStreet(createSidewalkMaterial(), { cover: 0.9 });
  const walkMat = snowyStreet(createRoadSurfaceMaterial({ manholes: false }), { cover: 0.9 }); // the raised sidewalks, in the street's asphalt
  const curbMat = snowyStreet(createCurbMaterial(), { cover: 0.95, top: true, sides: 0.8 });
  // (the road bridges' slabs, parapets and piers and the overpasses' abutments: cast concrete)
  const concreteMat = snowyStreet(new THREE.MeshStandardNodeMaterial({ color: 0x8c8b84, roughness: 0.96 }), { cover: 0.95, top: true });
  // (`waterStill` on the water's vertices: 1 on still water, which freezes wherever it lies, js/terrain.js)
  const waterMat = freezeWater(createWaterMaterial(), { still: attribute('waterStill', 'float') });
  const lawnMat = createParkLawnMaterial(false);
  const pavingMat = snowyStreet(createParkPavingMaterial(), { cover: 0.9 });
  const paintMat = snowyStreet(createRoadPaintMaterial(), { paint: true });
  // (the markings lie ~1 cm over the asphalt: pulled forward in depth so that they never flicker through it far off)
  paintMat.polygonOffset = true; paintMat.polygonOffsetFactor = -1; paintMat.polygonOffsetUnits = -4;
  // (the unsealed paths and tracks and every bench's fill slope; in winter under trodden snow from edge to edge)
  const trailMat = snowyStreet(createTrailMaterial(), { cover: 1, even: 0.9 });
  for (const m of [roadMat, sidewalkMat, walkMat, curbMat, concreteMat, waterMat, lawnMat]) m.userData.noUv = true; // (js/gpu-memory.js ignoresUv: their patterns go by the place)
  return (cityMats = { roadMat, sidewalkMat, walkMat, curbMat, concreteMat, waterMat, lawnMat, pavingMat, paintMat, trailMat });
}

// --- The paths and tracks as level benches (js/path-bench.js) --------------------------------------------------------------
const BENCH_LIFT = 0.07; // m the bench lies over its profile (the profile's own tolerance, and the chords between samples)
const SKIRT_MIN = 0.12; // m: an edge standing less than this over the ground has no fill slope drawn
const TRAIL_SURFACE = { g: 0, d: 1, r: 2, w: 3 };
// Added to the surface's number where a Loipe lies: how far the way
// sinks in winter, js/tsl-materials.js createTrailMaterial
const UNDER_LOIPE = 0.4;
const _lifts = {};
/**
 * The bench of way `r` along the stretches `owned(segment index)` says are to be built, in world heights:
 * { paved, trail } geometries (either may be null). A sealed way's surface goes to the paving material (uv: its style),
 * an unsealed one's and every fill slope to the trail material (uv: across -1..1 and on to ±2 down the slope, metres
 * along; `trail`: half width, surface, overgrowth). `skip(x, z)`: no bench there (a carriageway lies over it). Where an
 * end lies on a wider way's bench, the way stops at its edge (js/path-bench.js widerAt).
 */
// Whether a Loipe lies over (x, z): the triangles of a bench share their corners, so the last few answers are kept
const LAST = { x: new Float64Array(8).fill(NaN), z: new Float64Array(8), loipe: new Uint8Array(8), at: 0 };
function underLoipe(x, z) {
  for (let i = 0; i < 8; i++) if (LAST.x[i] === x && LAST.z[i] === z) return LAST.loipe[i];
  const i = LAST.at = (LAST.at + 1) & 7;
  LAST.x[i] = x; LAST.z[i] = z;
  return LAST.loipe[i] = snowLifts(x, z, _lifts).loipe > 0 ? 1 : 0;
}
function benchGeometries(r, owned, skip) {
  const P = PATH_BENCHES.profile(r);
  if (!P) return { paved: null, trail: null };
  const sf = r.sf || 'p0', sealed = sf[0] === 'p';
  const surface = TRAIL_SURFACE[sf[0]] ?? 0, overgrown = +sf[1] || 0, half = P.half;
  // (corners of 11 numbers: position, normal, uv, trail; straight into a typed array, 2.8 million of them)
  const make = () => ({ data: new Float32Array(11 * 192), n: 0 });
  const corner = (o, v, nx, ny, nz) => {
    if (o.n + 11 > o.data.length) { const grown = new Float32Array(o.data.length * 2); grown.set(o.data); o.data = grown; }
    const D = o.data;
    let n = o.n;
    D[n++] = v[0]; D[n++] = v[1]; D[n++] = v[2]; D[n++] = nx; D[n++] = ny; D[n++] = nz; D[n++] = v[3]; D[n++] = v[4]; D[n++] = half; D[n++] = surface + (underLoipe(v[0], v[2]) ? UNDER_LOIPE : 0); D[n++] = overgrown;
    o.n = n;
  };
  const top = make(), side = sealed ? make() : top;
  const _a = [0, 0, 0], _b = [0, 0, 0];
  // A triangle facing up, its corners [x, y, z, u, v]
  const tri = (o, p, q, w) => {
    for (let c = 0; c < 3; c++) { _a[c] = q[c] - p[c]; _b[c] = w[c] - p[c]; }
    let nx = _a[1] * _b[2] - _a[2] * _b[1], ny = _a[2] * _b[0] - _a[0] * _b[2], nz = _a[0] * _b[1] - _a[1] * _b[0];
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-9) return;
    if (ny < 0) { const t = q; q = w; w = t; nx = -nx; ny = -ny; nz = -nz; }
    nx /= l; ny /= l; nz /= l;
    corner(o, p, nx, ny, nz); corner(o, q, nx, ny, nz); corner(o, w, nx, ny, nz);
  };
  const junctions = PATH_BENCHES.widerAt(r, skip);
  const xs = r.pts.filter((_, i) => !(i % 2)), zs = r.pts.filter((_, i) => i % 2), open = openingsIn(Math.min(...xs) - 4, Math.max(...xs) + 4, Math.min(...zs) - 4, Math.max(...zs) + 4); // (where the ground lies open to a way below)
  const quad = (o, a, b, c, d) => {
    if (!junctions.length && !open.length) { tri(o, a, b, c); tri(o, a, c, d); return; }
    for (const t of [[a, b, c], [a, c, d]]) {
      const wide = junctions.filter((j) => t.some((p) => Math.hypot(p[0] - j.x, p[2] - j.z) < 14)).flatMap((j) => j.quads).concat(open);
      if (!wide.length) { tri(o, ...t); continue; }
      for (const piece of outsideQuads(t, wide)) for (let i = 2; i < piece.length; i++) tri(o, piece[0], piece[i - 1], piece[i]);
    }
  };
  // (by a stream's channel the slope ends at its bank's top, over it: no curtain down into the bed)
  const footing = (x, z) => (streamAt(x, z) ? bankHeight(x, z) : groundHeight(x, z));
  // Per sample: the two edges on the bench, their drop to the ground, and the feet of the fill slopes
  const edge = (m, sgn) => {
    const x = P.x[m] + sgn * P.nx[m] * half, z = P.z[m] + sgn * P.nz[m] * half, y = P.h[m] + sgn * P.lean[m] * half + BENCH_LIFT;
    const drop = y - footing(x, z);
    const out = Math.min(2.5, 0.12 + Math.max(0, drop) * 0.9), nl = Math.hypot(P.nx[m], P.nz[m]) || 1;
    const fx = x + (sgn * P.nx[m] / nl) * out, fz = z + (sgn * P.nz[m] / nl) * out;
    return { p: [x, y, z, sealed ? (r.kind === 'cycleway' ? 0 : r.kind === 'track' ? 3 : 2) : -sgn, sealed ? 0 : P.s[m]], drop, foot: [fx, Math.min(y, footing(fx, fz)) - 0.15, fz, -sgn * 2, P.s[m]], rim: [x, y, z, -sgn, P.s[m]] };
  };
  let prev = null;
  for (let m = 0; m < P.n; m++) {
    const here = { l: edge(m, 1), r: edge(m, -1) };
    if (prev && owned(P.seg[m - 1]) && !skip((P.x[m - 1] + P.x[m]) / 2, (P.z[m - 1] + P.z[m]) / 2)) {
      quad(top, prev.l.p, here.l.p, here.r.p, prev.r.p);
      for (const k of ['l', 'r']) {
        if (prev[k].drop < SKIRT_MIN && here[k].drop < SKIRT_MIN) continue;
        quad(side, prev[k].rim, here[k].rim, here[k].foot, prev[k].foot);
      }
    }
    prev = here;
  }
  const geometry = (o, withTrail) => {
    if (!o.n) return null;
    const g = new THREE.BufferGeometry(), corners = o.n / 11;
    for (const [name, size, at] of [['position', 3, 0], ['normal', 3, 3], ['uv', 2, 6], ['trail', 3, 8]]) {
      if (name === 'trail' && !withTrail) continue;
      const out = new Float32Array(corners * size);
      for (let v = 0, k = 0, from = at; v < corners; v++, from += 11) for (let c = 0; c < size; c++) out[k++] = o.data[from + c];
      g.setAttribute(name, new THREE.BufferAttribute(out, size));
    }
    g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  };
  return sealed ? { paved: geometry(top, false), trail: geometry(side, true) } : { paved: null, trail: geometry(top, true) };
}
// Everything is built flat (small y offsets above y = 0) and laid on the terrain before merging: ground layers are
// draped, solids displaced; geometry of a bridge follows its deck; `absolute` geometry is already in world heights.
function makeCollector() {
  const collections = new Map();
  const onDeck = new WeakSet(), absolute = new WeakSet();
  const c = {
    collections, onDeck, absolute, deckContext: false,
    collect(geometry, material, { world = false } = {}) {
      if (!geometry) return;
      if (!collections.has(material)) collections.set(material, []);
      collections.get(material).push(geometry);
      if (c.deckContext) onDeck.add(geometry);
      if (world) absolute.add(geometry);
    }
  };
  return c;
}
const firstMeshOf = new Map(); // material -> the first merged mesh drawn with it (userData.sharesPipelineWith)
// A kerb stone (0.18 m high, 0.16 m wide) from (x0, z0) to (x1, z1) without the faces nobody sees: its underside, and its
// ends where the next stone joins. Written corner by corner: there are ~100,000 of them, and a BoxGeometry turned, moved
// and unindexed for each took a second of the start.
const STONE = (() => {
  const box = new THREE.BoxGeometry(1, 0.18, 0.16), { position, normal, uv } = box.attributes, faces = [];
  for (let f = 0; f < 6; f++) {
    const at = [...box.index.array.slice(f * 6, f * 6 + 6)];
    faces.push({ pos: at.map((v) => [Math.sign(position.getX(v)), position.getY(v), position.getZ(v)]), uv: at.flatMap((v) => [uv.getX(v), uv.getY(v)]), n: new THREE.Vector3().fromBufferAttribute(normal, at[0]) });
  }
  box.dispose();
  return { sides: [2, 4, 5].map((f) => faces[f]), last: faces[0], first: faces[1], turn: new THREE.Matrix4(), normal: new THREE.Matrix3(), n: new THREE.Vector3() };
})();
function kerbStone(x0, z0, x1, z1, first, last) {
  const faces = STONE.sides.slice();
  if (first) faces.unshift(STONE.first);
  if (last) faces.unshift(STONE.last);
  const pos = new Float32Array(faces.length * 18), nor = new Float32Array(pos.length), uv = new Float32Array(faces.length * 12);
  const f = Math.fround, half = f(Math.hypot(x1 - x0, z1 - z0) / 2), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
  const { turn, normal, n } = STONE, e = turn.makeRotationY(-Math.atan2(z1 - z0, x1 - x0)).elements;
  normal.getNormalMatrix(turn);
  let o = 0, u = 0;
  for (const face of faces) {
    n.copy(face.n).applyNormalMatrix(normal);
    n.set(f(n.x), f(n.y), f(n.z)).normalize();
    const nx = n.x, ny = n.y, nz = n.z;
    for (const [sx, y, z] of face.pos) {
      const x = sx * half;
      pos[o] = f(e[0] * x + e[8] * z) + mx; pos[o + 1] = y + 0.08; pos[o + 2] = f(e[2] * x + e[10] * z) + mz;
      nor[o] = nx; nor[o + 1] = ny; nor[o + 2] = nz;
      o += 3;
    }
    uv.set(face.uv, u); u += 12;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
// Lays the collected flat layers on the terrain and merges them per material and `mergeCell` m tile: the meshes.
// The mobile profile (js/quality.js) shares each piece's equal corners at once (gpu-memory.js indexGeometry: a draped
// strip has ~5 corners a vertex) and merges them indexed: the town's ground layers never stand in memory in full,
// non-indexed, twice over (~200 MB).
async function mergeCollections({ collections, onDeck, absolute }, { mergeCell = CITY_MERGE_CELL } = {}) {
  const { curbMat, concreteMat, lawnMat, waterMat, paintMat } = cityMaterials();
  const indexed = QUALITY.compactGeometry;
  const meshes = [];
  // (the mobile profile pauses once per ~600 pieces handled, a small cell's few hundred not at all)
  let sincePause = 0;
  const work = slices();
  const pause = async (n = 1) => { if (work.over()) await work.rest(); if (QUALITY.mobile && (sincePause += n) >= 600) { sincePause = 0; await buildPause(); } };
  for (const [material, geometries] of collections) {
    for (let i = 0; i < geometries.length; i++) {
      await pause();
      const g = geometries[i];
      if (!absolute.has(g)) {
        const deck = onDeck.has(g);
        geometries[i] = material === curbMat || material === concreteMat ? displaceGeometry(g, { deck }) : drapeOverlay(g, { deck, maxEdge: material === lawnMat ? 10 : 8, fit: material !== lawnMat, slack: material === paintMat ? 0 : QUALITY.fitSlack });
        if (geometries[i] !== g) g.dispose();
        // (where the road paint is traced from the aerial photo, js/vector-ground.js draws it: these markings step back,
        // cut once draped, its triangles then 8 m at most: a long strip's few triangles reach well past the traced cells)
        if (material === paintMat) {
          const kept = withoutTraced(geometries[i]);
          if (kept !== geometries[i]) {
            geometries[i].dispose();
            if (!kept) { geometries.splice(i, 1); i--; continue; }
            geometries[i] = kept;
          }
        }
      }
      if (indexed && !geometries[i].index) {
        const flat = geometries[i];
        geometries[i] = indexGeometry(flat, { force: true }) || flat;
        if (geometries[i] !== flat) flat.dispose();
      }
    }
  }
  // Merge per material and 1 km tile, retaining the original TSL node materials including wet asphalt, animated
  // water and anti-aliased dash paint: one draw per material and tile, each culled by the view frustum (and the shadow
  // cascades) on its own. (Batches of 300 pieces per 750 m cell made ~580 meshes, ~130 drawn from the valley floor;
  // 1 km tiles make ~375, ~70 drawn. Smaller tiles cull better but multiply the draws: 400 m tiles drew ~270.)
  for (const [material, geometries] of collections) {
    const cells = mappedGeometryGroups(geometries, mergeCell);
    if (QUALITY.mobile) geometries.length = 0; // (the cells hold them now, and let each batch go once merged)
    for (const cell of cells) for (let i = 0; i < cell.length;) {
      const batch = [];
      for (let vertices = 0; i < cell.length && (batch.length === 0 || vertices < CITY_MERGE_MAX_VERTICES); i++) {
        const g = cell[i];
        batch.push(g);
        vertices += g.index ? g.index.count : g.attributes.position.count;
      }
      const keepIndex = indexed && batch.every(g => g.index); // (mergeGeometries: all indexed or none)
      const chunk = batch.map(g => {
        if (!g.index || keepIndex) return g;
        const expanded = g.toNonIndexed(); g.dispose(); return expanded;
      });
      const merged = mergeGeometries(chunk, false);
      chunk.forEach(g => g.dispose());
      if (QUALITY.mobile) { cell.fill(null, i - batch.length, i); await pause(batch.length); } // (the merged pieces may go)
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, material);
      mesh.receiveShadow = material !== waterMat; mesh.castShadow = material === curbMat || material === concreteMat || !!material.userData.solid;
      if (material === paintMat) mesh.renderOrder = 1;
      const first = firstMeshOf.get(material);
      if (first && first.parent) mesh.userData.sharesPipelineWith = first; // (one shader build serves the rest)
      else firstMeshOf.set(material, mesh);
      meshes.push(mesh);
    }
  }
  collections.clear();
  return meshes;
}
const streetSiteKeys = new Set(); // (the lamps that stand already, never twice)
/** A lamp of js/lamp-sites-data.js: its foot, the way it looks (nx, nz) and along the street (ux, uz), its street, kind, measured height (m, 0: none) and shape (0: bent arm, else its number of heads) */
const roadsById = new Map(TOWN_DATA.roads.map((r) => [r.id, r]));
const lampSite = ([x, z, deg, road, kind, dm, shape = kind ? 1 : 0]) => {
  const nx = Math.cos(deg * Math.PI / 180), nz = Math.sin(deg * Math.PI / 180), r = roadsById.get(LAMP_ROADS[road]);
  return r ? { x, z, nx, nz, ux: -nz, uz: nx, name: r.name || '', road: r, kind, tall: dm ? dm / 10 : 0, shape } : null;
};
/**
 * The street lamps outside the part of the valley that is built in detail (the mobile profile, js/quality.js worldRadius):
 * their places alone, for their light (js/town-lamps.js); no mast stands there.
 */
function lampSitesBeyond() {
  if (WORLD.radius === Infinity) return [];
  return LAMP_SITES.filter((l) => !streetSiteKeys.has(l)).map(lampSite).filter(Boolean);
}

/**
 * The town's ground layers in `region` (js/quality.js regions: everything, or one of js/world-stream.js's cells): the
 * streets with their centre lines, the raised sidewalks and curbs, the footways, the rounded corners, the BUS lettering
 * and the crosswalks, the bridges' slabs, parapets and piers; flat-built, laid on the terrain and merged per material.
 * Returns { meshes, colliders (the parapets, flat-world boxes), carveStrips (terrain.js carveRoads: where the drawn
 * terrain sinks under the roads), raised (the sidewalk slabs' polygons, terrain.js addRaisedSidewalk), stats }.
 * `streetSites`: collect the street lamps' sites (mappedStreetSites) along the way (js/street-details.js reads them once).
 */
async function buildGroundLayers(region, { mergeCell = CITY_MERGE_CELL, streetSites = true } = {}) {
  const work = slices();
  const { roadMat, sidewalkMat, walkMat, curbMat, concreteMat, lawnMat, pavingMat, paintMat, trailMat } = cityMaterials();
  const collector = makeCollector();
  const { collect } = collector;
  const colliders = [], carveStrips = [], raised = [];
  const ringInWorld = (flat) => {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < flat.length; i += 2) { minX = Math.min(minX, flat[i]); maxX = Math.max(maxX, flat[i]); minZ = Math.min(minZ, flat[i + 1]); maxZ = Math.max(maxZ, flat[i + 1]); }
    return region.owns((minX + maxX) / 2, (minZ + maxZ) / 2);
  };
  for (const park of TOWN_DATA.parks || []) {
    if (!park.ring || park.ring.length < 6 || !ringInWorld(park.ring)) continue;
    const ring = mappedPoints(park.ring), holes = (park.holes || []).map(mappedPoints);
    const paved = ['square', 'pedestrian', 'plaza'].includes(park.kind);
    // Meadows, woods and lawns are in the orthophoto draped on the terrain (swissimage.js); only plazas are paved over
    if (!paved) continue;
    const geometry = mappedPolygonGeometry(ring, holes, paved ? 0.055 : 0.045);
    if (paved) setPavingStyle(geometry, 2);
    collect(geometry, paved ? pavingMat : lawnMat);
  }

  // Tempelhofer Feld retains the former airport's mapped runway and apron
  // surfaces. These are park ground geometry, not new traffic corridors.
  for (const feature of TOWN_DATA.aeroways || []) {
    if (!ringInWorld(feature.ring || feature.pts || [])) continue;
    if (feature.ring?.length >= 6) {
      collect(mappedPolygonGeometry(mappedPoints(feature.ring), (feature.holes || []).map(mappedPoints), 0.065), roadMat);
    } else if (feature.pts?.length >= 4) {
      const points = mappedPoints(feature.pts);
      const halfWidth = Math.max(2, feature.width || (feature.kind === 'runway' ? 45 : 15)) / 2;
      for (let i = 1; i < points.length; i++) collect(mappedStrip(points[i - 1], points[i], halfWidth, 0.065), roadMat);
    }
  }

  // (the segments the region owns are built; those a little beyond it still clip their sidewalks and curbs, and the
  // joints to them are kept, so that the pieces of neighbouring cells meet without a notch)
  // (with the bus bays and the parking bays beside the streets, js/bus-bays.js: carriageway pieces of their own beside
  // the streets they widen)
  const allSegments = [...mappedRoadSegments(), ...busBaySegments(), ...streetBaySegments()];
  const roadSegments = region.all ? allSegments : allSegments.filter(s => region.ownsSegment(s.a.x, s.a.z, s.b.x, s.b.z));
  const nearSegments = region.all ? allSegments : allSegments.filter(s => region.segment(s.a.x, s.a.z, s.b.x, s.b.z, 80));
  // Joints: the consecutive segments of a way (OSM's bends are rounded into arcs, tools/build-davos-geodata.mjs) meet at
  // a miter, so that their strips tile the bend without a notch on the outside or an overlap on the inside, and their
  // markings run on in one dash phase (s0: metres along the way to the segment's start). `a`/`b`: the vector at that
  // end to the point one metre left of the centreline (the plain normal where there is no joint).
  const joints = new Map();
  {
    const miter = (p, q) => {
      const mx = -p.uz - q.uz, mz = p.ux + q.ux, m = Math.hypot(mx, mz);
      if (m < 0.5) return null; // (a hairpin turning more than ~150°: no joint)
      const k = m / (mx * -p.uz + mz * p.ux); // 1 / cos(half the turn)
      return k > 2.5 ? null : { x: mx / m * k, z: mz / m * k };
    };
    const linked = (p, q) => p && p.road === q.road && p.bridge === q.bridge && Math.abs(p.b.x - q.a.x) + Math.abs(p.b.z - q.a.z) < 0.01;
    let prev = null, first = null, s0 = 0;
    const close = () => { // a closed way (a roundabout): its last segment meets its first
      if (first && prev && first !== prev && linked(prev, first)) {
        const m = miter(prev, first);
        if (m) { joints.get(prev).b = m; joints.get(first).a = m; }
      }
    };
    for (const s of nearSegments) {
      const on = linked(prev, s);
      if (!on && prev?.road !== s.road) { close(); first = s; }
      s0 = on ? s0 + prev.len : 0;
      const j = { s0, a: null, b: null };
      joints.set(s, j);
      if (on) { const m = miter(prev, s); if (m) { joints.get(prev).b = m; j.a = m; } }
      prev = s;
    }
    close();
    // A street mapped in several ways bends where one ends and the next begins too: there the two meet at a miter like
    // two segments of one, where nothing else joins them (else their sidewalks and kerbs ended square, a notch or a loose
    // corner between them); a bridge and its road too, whose ends js/bridge-ends.js has fitted (`ends`)
    const drivable = /^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|service)(_link)?$/;
    const meeting = new Map();
    for (const s of nearSegments) {
      if (s.road.bay || !drivable.test(s.road.kind)) continue;
      for (const [end, p] of [['a', s.a], ['b', s.b]]) { const k = `${p.x.toFixed(1)},${p.z.toFixed(1)}`; if (!meeting.has(k)) meeting.set(k, []); meeting.get(k).push({ s, end }); }
    }
    for (const at of meeting.values()) {
      if (at.length !== 2) continue;
      const [p, q] = at, jp = joints.get(p.s), jq = joints.get(q.s);
      if (p.s === q.s || p.s.road === q.s.road || jp[p.end] || jq[q.end] || (p.s.bridge !== q.s.bridge && !(p.s.road.ends || q.s.road.ends)) || p.s.road.kind !== q.s.road.kind || Math.abs(p.s.width - q.s.width) > 0.05) continue;
      // (through the point, in along the one and out along the other)
      const into = p.end === 'b' ? 1 : -1, out = q.end === 'a' ? 1 : -1;
      const m = miter({ ux: p.s.ux * into, uz: p.s.uz * into }, { ux: q.s.ux * out, uz: q.s.uz * out });
      if (!m) continue;
      jp[p.end] = { x: m.x * into, z: m.z * into };
      jq[q.end] = { x: m.x * out, z: m.z * out };
    }
  }
  // The point `offset` metres left of the centreline at the segment's start (`end` 0) or end (1)
  const edgePoint = (s, end, offset) => {
    const v = joints.get(s)?.[end ? 'b' : 'a'], p = end ? s.b : s.a;
    return v ? { x: p.x + v.x * offset, z: p.z + v.z * offset } : { x: p.x - s.uz * offset, z: p.z + s.ux * offset };
  };
  const carriagewayKinds = new Set(['motorway', 'motorway_link', 'trunk', 'trunk_link', 'primary', 'primary_link',
    'secondary', 'secondary_link', 'tertiary', 'tertiary_link', 'residential', 'unclassified', 'service', 'living_street']);
  const curbedKinds = new Set(['trunk', 'trunk_link', 'primary', 'primary_link', 'secondary', 'secondary_link',
    'tertiary', 'tertiary_link', 'residential', 'unclassified']);
  // (the lanes of Filisur and Schmitten run from house wall to house wall: no kerbs before the doors where there is no pavement)
  const villageLane = (road, x) => x < -9000 && /^(residential|unclassified|tertiary|service|living_street)$/.test(road.kind) && !road.sidewalk?.some((w) => w);
  const isSharedSurface = s => s.road.kind === 'living_street' || (s.road.kind === 'service' && /platz/i.test(s.road.name || ''));
  const isCarriageway = s => carriagewayKinds.has(s.road.kind) && !isSharedSurface(s);
  const carriagewayIndex = new Map();
  const indexCell = 48;
  for (const s of nearSegments) {
    if (work.over()) await work.rest();
    if (!isCarriageway(s)) continue;
    const pad = s.width / 2 + 1;
    for (let x = Math.floor((Math.min(s.a.x, s.b.x) - pad) / indexCell); x <= Math.floor((Math.max(s.a.x, s.b.x) + pad) / indexCell); x++) {
      for (let z = Math.floor((Math.min(s.a.z, s.b.z) - pad) / indexCell); z <= Math.floor((Math.max(s.a.z, s.b.z) + pad) / indexCell); z++) {
        const key = `${x}/${z}`;
        if (!carriagewayIndex.has(key)) carriagewayIndex.set(key, []);
        carriagewayIndex.get(key).push(s);
      }
    }
  }
  const nearbyCarriageways = (a, b, pad = 0) => {
    const found = new Set();
    for (let x = Math.floor((Math.min(a.x, b.x) - pad) / indexCell); x <= Math.floor((Math.max(a.x, b.x) + pad) / indexCell); x++) {
      for (let z = Math.floor((Math.min(a.z, b.z) - pad) / indexCell); z <= Math.floor((Math.max(a.z, b.z) + pad) / indexCell); z++) {
        for (const road of carriagewayIndex.get(`${x}/${z}`) || []) found.add(road);
      }
    }
    return found;
  };
  // Four half-planes of a real carriageway segment, all with inside >= 0.
  const roadPlanes = (s, pad = 0) => {
    const nx = -s.uz, nz = s.ux, along = s.a.x * s.ux + s.a.z * s.uz, across = s.a.x * nx + s.a.z * nz;
    return [[s.ux, s.uz, along - pad], [-s.ux, -s.uz, -along - s.len - pad],
      [nx, nz, across - s.width / 2 - pad], [-nx, -nz, -across - s.width / 2 - pad]];
  };
  // Does (x, z) stand on the asphalt of a carriageway other than `source`'s way (its rectangle grown by `pad`), or
  // on the asphalt of a rounded corner?
  const stripPoints = (s, half, offset = 0) => [
    edgePoint(s, 0, offset - half), edgePoint(s, 1, offset - half), edgePoint(s, 1, offset + half), edgePoint(s, 0, offset + half),
  ];
  const outsideRoads = (polygon, roads, source) => {
    const area = pts => Math.abs(pts.reduce((sum, a, i) => {
      const b = pts[(i + 1) % pts.length]; return sum + a.x * b.z - b.x * a.z;
    }, 0)) * 0.5;
    let fragments = [polygon];
    for (const road of roads) {
      if (road === source || road.bridge !== source.bridge) continue;
      const outside = [];
      const planes = roadPlanes(road, 0.03);
      for (let fragment of fragments) {
        let intersection = fragment;
        for (const [nx, nz, c] of planes) {
          intersection = clipPolygonHalfPlane(intersection, nx, nz, c);
          if (intersection.length < 3) break;
        }
        // An unrelated nearby road's infinite half-planes must not subdivide a
        // path that never enters its finite carriageway rectangle.
        if (intersection.length < 3 || area(intersection) < 0.015) { outside.push(fragment); continue; }
        for (const [nx, nz, c] of planes) {
          const piece = clipPolygonHalfPlane(fragment, -nx, -nz, -c);
          if (piece.length >= 3 && area(piece) > 0.015) outside.push(piece);
          fragment = clipPolygonHalfPlane(fragment, nx, nz, c);
          if (fragment.length < 3) break;
        }
      }
      fragments = outside;
      if (!fragments.length) break;
    }
    return fragments;
  };
  // Clip a curb's centreline out of every other carriageway. Unlike a fixed
  // inset per OSM segment, this opens actual junctions and preserves continuous
  // curb runs along simple bends and arbitrarily split street centre lines.
  /** Whether the kerb from `start` to `end` (0..1) of segment s on `side` goes on at neither end: the street's own next pieces are cut away there, or left out as stubs */
  const aloneAt = (s, start, end, side) => [[s.a, -1, start < 0.03], [s.b, 1, end > 0.97]].every(([p, dir, whole]) => {
    if (!whole) return true;
    const next = [...nearbyCarriageways(p, p, 0.1)].find((t) => t !== s && t.road === s.road && Math.hypot((dir < 0 ? t.b.x : t.a.x) - p.x, (dir < 0 ? t.b.z : t.a.z) - p.z) < 0.05);
    if (!next) return true;
    const offset = side * (next.width / 2 + 0.08), c = edgePoint(next, 0, offset), d = edgePoint(next, 1, offset);
    return !curbIntervals(c, d, next, nearbyCarriageways(c, d, 0.5)).some(([u, v]) => (dir < 0 ? v > 0.97 : u < 0.03) && (v - u > 0.999 || next.len * (v - u) > 2.5));
  });
  const curbIntervals = (a, b, source, roads) => {
    let intervals = [[0, 1]];
    const dx = b.x - a.x, dz = b.z - a.z;
    for (const road of roads) {
      if (road === source || road.bridge !== source.bridge) continue;
      let lo = 0, hi = 1;
      for (const [nx, nz, c] of roadPlanes(road, 0.24)) {
        const start = nx * a.x + nz * a.z - c, rate = nx * dx + nz * dz;
        if (Math.abs(rate) < 1e-9) { if (start < 0) { lo = 1; hi = 0; break; } }
        else if (rate > 0) lo = Math.max(lo, -start / rate);
        else hi = Math.min(hi, -start / rate);
      }
      if (lo >= hi || hi <= 0 || lo >= 1) continue;
      const next = [];
      for (const [start, end] of intervals) {
        if (hi <= start || lo >= end) next.push([start, end]);
        else {
          if (lo > start) next.push([start, Math.min(end, lo)]);
          if (hi < end) next.push([Math.max(start, hi), end]);
        }
      }
      intervals = next;
      if (!intervals.length) break;
    }
    // (and where it rounds a corner: the arc's stones, below, take over)
    if (intervals.length) {
      const pad = 0.3;
      for (const c of cornersIn(corners, Math.min(a.x, b.x) - pad, Math.max(a.x, b.x) + pad, Math.min(a.z, b.z) - pad, Math.max(a.z, b.z) + pad)) {
        let lo = 0, hi = 1;
        for (const [nx, nz, cc] of c.kitePlanes) {
          const start = nx * a.x + nz * a.z - cc, rate = nx * dx + nz * dz;
          if (Math.abs(rate) < 1e-9) { if (start < 0) { lo = 1; hi = 0; break; } }
          else if (rate > 0) lo = Math.max(lo, -start / rate);
          else hi = Math.min(hi, -start / rate);
        }
        if (lo >= hi || hi <= 0 || lo >= 1) continue;
        const next = [];
        for (const [start, end] of intervals) {
          if (hi <= start || lo >= end) next.push([start, end]);
          else {
            if (lo > start) next.push([start, Math.min(end, lo)]);
            if (hi < end) next.push([Math.max(start, hi), end]);
          }
        }
        intervals = next;
        if (!intervals.length) break;
      }
    }
    return intervals;
  };
  let clippedPedestrianPieces = 0, clippedSidewalkPieces = 0, curbRuns = 0, sidewalkSlabs = 0, busMarkings = 0, roundedCorners = 0;
  // Rounded street corners (js/street-corners.js): the curb follows an arc tangent to the two carriageways' edges, the
  // asphalt reaches round to it and the sidewalks end at it
  const corners = streetCorners(TOWN_DATA.roads);
  for (const c of corners.list) {
    if (work.over()) await work.rest();
    if (c.kitePlanes) break; // (cached with the corners)
    c.kitePlanes = convexPlanes(c.kite);
    c.sectorPlanes = convexPlanes(c.sector);
  }
  const polyArea = pts => Math.abs(pts.reduce((sum, a, i) => {
    const b = pts[(i + 1) % pts.length]; return sum + a.x * b.z - b.x * a.z;
  }, 0)) * 0.5;
  // A convex sidewalk piece without the corners it reaches into (kite minus the sector inside the arc), as convex
  // pieces; the lines they were cut along through the sidewalk (from the arc's centre to its ends) are joins, without
  // a curb face
  const roundCorners = (piece) => {
    let parts = [{ poly: piece, joins: [] }];
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of piece) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z); }
    for (const c of cornersIn(corners, minX, maxX, minZ, maxZ)) {
      const next = [];
      for (const part of parts) {
        let inside = part.poly;
        for (const [nx, nz, cc] of c.kitePlanes) {
          inside = clipPolygonHalfPlane(inside, nx, nz, cc);
          if (inside.length < 3) break;
        }
        if (inside.length < 3 || polyArea(inside) < 0.005) { next.push(part); continue; }
        let fragment = part.poly;
        for (const [nx, nz, cc] of c.kitePlanes) {
          const out = clipPolygonHalfPlane(fragment, -nx, -nz, -cc);
          if (out.length >= 3 && polyArea(out) > 0.005) next.push({ poly: out, joins: part.joins });
          fragment = clipPolygonHalfPlane(fragment, nx, nz, cc);
          if (fragment.length < 3) break;
        }
        for (const [nx, nz, cc] of c.sectorPlanes) {
          inside = clipPolygonHalfPlane(inside, nx, nz, cc);
          if (inside.length < 3) break;
        }
        if (inside.length >= 3 && polyArea(inside) > 0.005) {
          const e1 = { x: (c.T1.x - c.O.x) / c.R, z: (c.T1.z - c.O.z) / c.R }, e2 = { x: (c.T2.x - c.O.x) / c.R, z: (c.T2.z - c.O.z) / c.R };
          next.push({ poly: inside, joins: [...part.joins, [c.O, e1], [c.O, e2]] });
        }
      }
      parts = next;
      if (!parts.length) break;
    }
    return parts;
  };
  // Raised sidewalks (OSM sidewalk=*, roads[].sidewalk; and the sidewalks mapped as ways of their own): a slab of the
  // street's asphalt SIDEWALK_TOP over the ground (the roadway: 0.11 m, the curbs' top 0.17 m), its edges dropping to the ground
  // in faces of curb stone. `piece`: a convex polygon (flat, [{x, z}]); `joins`: [[point, direction]] lines (the miters
  // to the next piece of the same way) along which no edge face is needed.
  const SIDEWALK_TOP = RAISED_SIDEWALK_TOP, SKIRT_DEPTH = 0.14;
  const sidewalkSlab = (whole, wayJoins = []) => {
    for (const { poly, joins } of roundCorners(whole)) {
      const all = [...wayJoins, ...joins];
      if (polyArea(poly) < CRUMB && !poly.some((p) => all.some(([o, v]) => Math.abs((p.x - o.x) * v.z - (p.z - o.z) * v.x) < 0.03))) crumbs.push([poly, all]); else slabPiece(poly, all);
    }
  };
  // Crumbs of a sidewalk left over between the streets of a fork: laid only where they lie against a larger piece (after the streets)
  const CRUMB = 2, crumbs = []; // m²
  const touches = (A, B) => A.some((p) => B.some((a, i) => {
    const b = B[(i + 1) % B.length], dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z) < 0.08;
  }));
  const layCrumbs = () => {
    const large = [...raised];
    for (const [poly, joins] of crumbs) if (large.some((q) => Math.abs(q[0].x - poly[0].x) < 80 && Math.abs(q[0].z - poly[0].z) < 80 && (touches(poly, q) || touches(q, poly)))) slabPiece(poly, joins);
  };
  const slabPiece = (piece, joins) => {
    raised.push(piece); // (where people and the player stand on it: terrain.js addRaisedSidewalk, by the caller)
    collect(mappedPolygonGeometry(piece, [], SIDEWALK_TOP - 0.05), walkMat); // (drapeOverlay lifts it 0.05 m)
    let cx = 0, cz = 0;
    for (const p of piece) { cx += p.x / piece.length; cz += p.z / piece.length; }
    const pos = [], nor = [], uvs = [];
    for (let i = 0; i < piece.length; i++) {
      const p = piece[i], q = piece[(i + 1) % piece.length], L = Math.hypot(q.x - p.x, q.z - p.z);
      if (L < 0.05) continue;
      if (joins.some(([o, v]) => Math.abs((p.x - o.x) * v.z - (p.z - o.z) * v.x) < 0.03 && Math.abs((q.x - o.x) * v.z - (q.z - o.z) * v.x) < 0.03)) continue;
      let nx = (q.z - p.z) / L, nz = -(q.x - p.x) / L;
      if (nx * ((p.x + q.x) / 2 - cx) + nz * ((p.z + q.z) / 2 - cz) < 0) { nx = -nx; nz = -nz; }
      // (cut with the slab's top, along the terrain's triangles: no crack between the two)
      const cut = fitEdge([p.x, p.z, q.x, q.z]);
      for (let k = 2; k < cut.length; k += 2) {
        const x0 = cut[k - 2], z0 = cut[k - 1], x1 = cut[k], z1 = cut[k + 1], t0 = Math.hypot(x0 - p.x, z0 - p.z) / L, t1 = Math.hypot(x1 - p.x, z1 - p.z) / L;
        if (inOpening((x0 + x1) / 2, (z0 + z1) / 2, 0.2)) continue;
        const g0 = groundHeight(x0, z0), g1 = groundHeight(x1, z1);
        const A = [x0, g0 + SIDEWALK_TOP, z0], B = [x1, g1 + SIDEWALK_TOP, z1], C = [x1, g1 - SKIRT_DEPTH, z1], D = [x0, g0 - SKIRT_DEPTH, z0];
        // (wound to face out: A D C faces right of p -> q)
        const right = nx * -(q.z - p.z) + nz * (q.x - p.x) > 0;
        for (const v of right ? [A, D, C, A, C, B] : [A, C, D, A, B, C]) { pos.push(...v); nor.push(nx, 0, nz); }
        uvs.push(...(right ? [t0, 1, t0, 0, t1, 0, t0, 1, t1, 0, t1, 1] : [t0, 1, t1, 0, t0, 0, t0, 1, t1, 1, t1, 0]));
      }
    }
    if (pos.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      g.computeBoundingBox();
      collect(g, curbMat, { world: true });
    }
    sidewalkSlabs++;
  };
  const YELLOW = new THREE.Color(0xe8ad22);
  const paintStrip = (s, offset, halfWidth = 0.075, duty = 0.5, period = 8, col = null) => {
    if (s.len < 0.1) return;
    const g = mappedPolygonGeometry(stripPoints(s, halfWidth, offset), [], s.bridge ? 0.081 : 0.071);
    // (mitered like the asphalt; the dashes run on from the previous segment of the way)
    const p = g.getAttribute('position'), paints = [], sides = [], colors = [], s0 = joints.get(s)?.s0 || 0;
    const centre = [edgePoint(s, 0, offset), edgePoint(s, 1, offset)];
    for (let i = 0; i < p.count; i++) {
      const dx = p.getX(i) - s.a.x, dz = p.getZ(i) - s.a.z;
      const along = dx * s.ux + dz * s.uz, c = centre[along > s.len / 2 ? 1 : 0];
      paints.push(s0 + along, period, duty); sides.push(p.getX(i) - c.x, p.getZ(i) - c.z);
      if (col) colors.push(col.r, col.g, col.b); else colors.push(1, 1, 1);
    }
    g.setAttribute('paint', new THREE.Float32BufferAttribute(paints, 3));
    g.setAttribute('side', new THREE.Float32BufferAttribute(sides, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    collect(g, paintMat);
  };
  // The paths and tracks off the bridges: level benches over the slope, with their fill (benchGeometries); where a
  // carriageway lies over them, it is the ground, and its raised sidewalks with it (a bench on the highest ground
  // across it would come up through the slab on a street that leans)
  const underStreet = (x, z, source) => {
    const p = { x, z };
    for (const o of nearbyCarriageways(p, p, 4)) {
      if (o.road === source.road || o.bridge) continue;
      const walks = o.road.sidewalk, pad = walks ? Math.max(walks[0] || 0, walks[1] || 0) + 0.3 : -0.3;
      if (roadPlanes(o, pad).every(([nx, nz, c]) => nx * x + nz * z - c >= 0)) return true;
    }
    return inCornerCut(corners, x, z);
  };
  {
    const builtWays = new Set();
    for (const s of roadSegments) {
      if (!isBenched(s.road) || builtWays.has(s.road)) continue;
      builtWays.add(s.road);
      const p = s.road.pts, probe = { road: s.road, bridge: false };
      const owned = (i) => region.all || region.ownsSegment(p[i * 2], p[i * 2 + 1], p[i * 2 + 2], p[i * 2 + 3]);
      const { paved, trail } = benchGeometries(s.road, owned, (x, z) => underStreet(x, z, probe));
      if (paved) collect(paved, pavingMat, { world: true });
      if (trail) collect(trail, trailMat, { world: true });
      if (paved || trail) clippedPedestrianPieces++;
    }
  }
  const bridgeSlabs = [];
  for (const s of roadSegments) {
    if (work.over()) await work.rest();
    if (isBenched(s.road)) continue;
    const width = s.width;
    const y = 0.06;
    const deckContext = collector.deckContext = !!s.road.bridge && Array.isArray(s.road.ys);
    if (!deckContext) carveStrips.push({ a: s.a, b: s.b, half: isCarriageway(s) ? width / 2 - 0.8 : Math.max(0.75, width * 0.5) - 0.3 });
    if (deckContext && s.len > 0.5 && !bridgeSlabs.some(b => b.road === s.road && b.a === s.a)) bridgeSlabs.push(s);
    if (!isCarriageway(s)) {
      const half = Math.max(0.75, width * 0.5);
      const pieces = outsideRoads(stripPoints(s, half), nearbyCarriageways(s.a, s.b, half), s);
      if (s.road.sidewalkWay && !deckContext) {
        // (a sidewalk mapped as a way of its own, footway=sidewalk: raised like the ones along the streets)
        const j = joints.get(s), joins = [];
        if (j?.a) joins.push([s.a, j.a]);
        if (j?.b) joins.push([s.b, j.b]);
        for (const piece of pieces) sidewalkSlab(piece, joins);
        continue;
      }
      for (const piece of pieces) {
        const geometry = mappedPolygonGeometry(piece, [], 0.055);
        setPavingStyle(geometry, s.road.kind === 'cycleway' ? 0 : s.road.kind === 'track' ? 3 : 2);
        collect(geometry, pavingMat);
        clippedPedestrianPieces++;
      }
      continue;
    }
    // Sidewalks: the ground between the streets is the terrain itself, in the sidewalk material, except on bridges
    if (curbedKinds.has(s.road.kind) && deckContext) {
      // (no further than a narrow deck's edge, `verge`: beyond it they would hang down to the ground)
      const walk = Math.min(2.8, (s.road.verge ?? 3.2) - 0.05), neighbors = nearbyCarriageways(s.a, s.b, width / 2 + walk);
      for (const side of [-1, 1]) {
        const shoulder = stripPoints(s, walk / 2, side * (width / 2 + walk / 2));
        for (const piece of outsideRoads(shoulder, neighbors, s)) {
          collect(mappedPolygonGeometry(piece, [], 0.025), sidewalkMat);
          clippedSidewalkPieces++;
        }
      }
    }
    collect(mappedPolygonGeometry(stripPoints(s, width / 2), [], y), roadMat);
    // Sidewalks along the street ([left, right] of the way: offsets -, +), from the curb (width / 2 .. + 0.16 m) out,
    // clipped out of the other carriageways (junctions, driveways)
    if (s.road.sidewalk && !deckContext) {
      const j = joints.get(s), joins = [];
      if (j?.a) joins.push([s.a, j.a]);
      if (j?.b) joins.push([s.b, j.b]);
      s.road.sidewalk.forEach((w, k) => {
        if (!w) return;
        const side = k ? 1 : -1, inner = width / 2 + 0.12;
        const strip = stripPoints(s, w / 2, side * (inner + w / 2));
        for (const piece of outsideRoads(strip, nearbyCarriageways(s.a, s.b, inner + w + 1), s)) sidewalkSlab(piece, joins);
      });
    }
    if (width >= 7 && !s.road.oneway && s.road.kind !== 'service') paintStrip(s, 0, 0.075, 0.45);
    // One-way for cars, both ways for the buses: a dashed centre line, or a solid yellow one along a marked bus lane
    if (s.road.bus === 1) paintStrip(s, 0, 0.075, 0.45);
    if (s.road.bus === 2) paintStrip(s, 0, 0.1, 1, 1, YELLOW);
    if (width >= 12) {
      for (const side of [-1, 1]) paintStrip(s, side * width * 0.24, 0.065, 0.45);
    }
    if (curbedKinds.has(s.road.kind) && !villageLane(s.road, s.a.x)) for (const side of [-1, 1]) {
      // (from miter to miter: the runs along a rounded bend meet without gaps)
      const offset = side * (width / 2 + 0.08);
      const a = edgePoint(s, 0, offset), b = edgePoint(s, 1, offset), runLength = Math.hypot(b.x - a.x, b.z - a.z);
      // (nor over the rails of a level crossing, js/level-crossing-sites.js)
      for (const [start, end] of curbIntervals(a, b, s, nearbyCarriageways(a, b, 0.5)).flatMap((run) => offTheRails(a, b, run))) {
        const length = runLength * (end - start);
        // (stubs left at a junction are dropped; pieces of a bend's continuous run are kept)
        if (length < (end - start > 0.999 ? 0.3 : 2.5)) continue;
        // (nor the one short piece of a bend left in the mouth of a fork, both its neighbours cut away)
        if (length < 4 && aloneAt(s, start, end, side)) continue;
        // (stone by stone along the terrain's triangles, as the asphalt and the sidewalk beside it lie: one long box from
        // end to end stood out of a hollow and sank into a crest)
        const cut = deckContext ? [a.x + (b.x - a.x) * start, a.z + (b.z - a.z) * start, a.x + (b.x - a.x) * end, a.z + (b.z - a.z) * end]
          : fitEdge([a.x + (b.x - a.x) * start, a.z + (b.z - a.z) * start, a.x + (b.x - a.x) * end, a.z + (b.z - a.z) * end]);
        for (let k = 2; k < cut.length; k += 2) {
          // (none over the ways cut into the ground, js/subways.js)
          if ([0, 0.5, 1].some((t) => inOpening(cut[k - 2] + (cut[k] - cut[k - 2]) * t, cut[k - 1] + (cut[k + 1] - cut[k - 1]) * t, 0.2))) continue;
          collect(kerbStone(cut[k - 2], cut[k - 1], cut[k], cut[k + 1], k === 2, k === cut.length - 2), curbMat);
        }
        curbRuns++;
      }
    }
  }
  // The street lamps (tools/build-lamp-sites.mjs)
  if (streetSites) for (const l of LAMP_SITES) {
    if (streetSiteKeys.has(l) || !region.owns(l[0], l[1]) || inCornerCut(corners, l[0], l[1])) continue;
    const site = lampSite(l);
    if (site) { streetSiteKeys.add(l); mappedStreetSites.push(site); }
  }
  collector.deckContext = false;
  layCrumbs();
  await buildPause();
  // The rounded corners' asphalt (between the two edges and the arc) and the curb stones along the arc (as along the
  // straight curbs: 0.16 m wide, its road side on the arc)
  const bayPieces = nearSegments.filter((s) => s.road.bay);
  for (const c of corners.list) {
    if (work.over()) await work.rest();
    if (!region.owns(c.O.x, c.O.z)) continue;
    collect(mappedPolygonGeometry(c.fillet, [], 0.06), roadMat);
    roundedCorners++;
    if (c.roads.every((road) => villageLane(road, c.O.x))) continue;
    const r = c.R - 0.08, steps = 8;
    for (let k = 0; k < steps; k++) {
      const p0 = c.a0 + (c.a1 - c.a0) * (k / steps), p1 = c.a0 + (c.a1 - c.a0) * ((k + 1) / steps);
      const x0 = c.O.x + Math.cos(p0) * r, z0 = c.O.z + Math.sin(p0) * r, x1 = c.O.x + Math.cos(p1) * r, z1 = c.O.z + Math.sin(p1) * r;
      // (none across a bus bay or the parking bays at the corner: the arc is the street's alone)
      if (bayPieces.some((s) => { const dx = (x0 + x1) / 2 - s.a.x, dz = (z0 + z1) / 2 - s.a.z, t = dx * s.ux + dz * s.uz; return t > -0.2 && t < s.len + 0.2 && Math.abs(dx * s.uz - dz * s.ux) < s.width / 2 + 0.1; })) continue;
      if (onCrossingRails((x0 + x1) / 2, (z0 + z1) / 2) || inOpening((x0 + x1) / 2, (z0 + z1) / 2, 0.2)) continue;
      const geometry = new THREE.BoxGeometry(Math.hypot(x1 - x0, z1 - z0) + 0.02, 0.18, 0.16);
      geometry.rotateY(-Math.atan2(z1 - z0, x1 - x0));
      geometry.translate((x0 + x1) / 2, 0.08, (z0 + z1) / 2);
      collect(geometry, curbMat);
    }
  }
  // "BUS" in yellow down the marked bus lanes (roads[].bus 2: bus:lanes:backward=designated), reading the buses' way,
  // every ~70 m along straight stretches of the way clear of its ends (the junctions)
  {
    // Strokes of the letters in a unit box (x: across, left to right as read; y: along, the bottom nearest the reader)
    const sw = 0.24, sh = 0.12;
    const GLYPHS = {
      B: [[0, 0, sw, 1], [0, 0, 0.78, sh], [0, 0.5 - sh / 2, 0.78, 0.5 + sh / 2], [0, 1 - sh, 0.78, 1], [1 - sw, sh * 0.6, 1, 0.5 - sh * 0.3], [1 - sw, 0.5 + sh * 0.3, 1, 1 - sh * 0.6]],
      U: [[0, sh, sw, 1], [1 - sw, sh, 1, 1], [sw * 0.4, 0, 1 - sw * 0.4, sh]],
      S: [[sw * 0.4, 1 - sh, 1, 1], [0, 0.5, sw, 1 - sh * 0.4], [sw * 0.4, 0.5 - sh / 2, 1 - sw * 0.4, 0.5 + sh / 2], [1 - sw, sh * 0.4, 1, 0.5], [0, 0, 1 - sw * 0.4, sh]],
    };
    const LETTER_L = 2.6, LETTER_W = 1.0, GAP = 0.7, WORD = 3 * LETTER_L + 2 * GAP;
    for (const road of TOWN_DATA.roads) {
      if (road.bus !== 2 || road.bridge || road.tunnel) continue;
      const pts = mappedPoints(road.pts), cum = [0];
      for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
      const total = cum[cum.length - 1];
      const at = (d) => {
        let i = 1;
        while (i < pts.length - 1 && cum[i] < d) i++;
        const L = cum[i] - cum[i - 1] || 1e-6, t = (d - cum[i - 1]) / L;
        return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t, z: pts[i - 1].z + (pts[i].z - pts[i - 1].z) * t, ux: (pts[i].x - pts[i - 1].x) / L, uz: (pts[i].z - pts[i - 1].z) / L };
      };
      // the bus lane: left of the way (oneway=yes; the buses drive against it), its centre half way to the curb
      const busSide = road.reverse ? 1 : -1, lane = busSide * road.width / 4;
      for (let d = 14 + WORD / 2; d <= total - 14 - WORD / 2; d += 70) {
        const p = at(d), p0 = at(d - WORD / 2), p1 = at(d + WORD / 2);
        if (!region.owns(p.x, p.z)) continue;
        if (p0.ux * p1.ux + p0.uz * p1.uz < 0.985) continue; // (a bend: no lettering)
        // f: the buses' heading; r: their right
        const fx = road.reverse ? p.ux : -p.ux, fz = road.reverse ? p.uz : -p.uz, rx = -fz, rz = fx;
        const cx = p.x - p.uz * lane, cz = p.z + p.ux * lane;
        // (the whole word clear of the other carriageways: junctions, driveways)
        const probes = [-WORD / 2 - 1, 0, WORD / 2 + 1].map((v) => [cx + fx * v, cz + fz * v]);
        if ([...nearbyCarriageways(p0, p1, 4)].some((o) => o.road !== road && probes.some(([x, z]) => roadPlanes(o, 1.5).every(([nx, nz, c]) => nx * x + nz * z - c >= 0)))) continue;
        ['B', 'U', 'S'].forEach((ch, k) => {
          const y0 = -WORD / 2 + k * (LETTER_L + GAP);
          for (const [a0, b0, a1, b1] of GLYPHS[ch]) {
            const P = (a, b) => { const u = (a - 0.5) * LETTER_W, v = y0 + b * LETTER_L; return { x: cx + rx * u + fx * v, z: cz + rz * u + fz * v }; };
            const quad = [P(a0, b0), P(a1, b0), P(a1, b1), P(a0, b1)];
            const g = mappedPolygonGeometry(quad, [], 0.071);
            const mx = (quad[0].x + quad[2].x) / 2, mz = (quad[0].z + quad[2].z) / 2, pp = g.getAttribute('position');
            const paints = [], sides = [], colors = [];
            for (let i = 0; i < pp.count; i++) { paints.push(0, 1, 1); sides.push(pp.getX(i) - mx, pp.getZ(i) - mz); colors.push(YELLOW.r, YELLOW.g, YELLOW.b); }
            g.setAttribute('paint', new THREE.Float32BufferAttribute(paints, 3));
            g.setAttribute('side', new THREE.Float32BufferAttribute(sides, 2));
            g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
            collect(g, paintMat);
          }
        });
        busMarkings++;
      }
    }
  }
  // Fussgängerstreifen: the marked crossings mapped in OSM (js/crosswalks-data.js, tools/build-crosswalks.mjs), yellow
  // as everywhere in Switzerland: bars 0.5 m wide with 0.5 m gaps across the carriageway, 4 m long along it
  let crosswalkBars = 0;
  {
    const CW = new THREE.Color(0xf6bf10);
    for (const c of CROSSWALKS) {
      if (!region.owns(c.x, c.z)) continue;
      const rx = -c.uz, rz = c.ux, n = Math.max(2, Math.floor(c.w - 0.1));
      for (let k = 0; k < n; k++) {
        const o = k - (n - 1) / 2, x = c.x + rx * o, z = c.z + rz * o;
        const quad = [[-0.25, -2], [0.25, -2], [0.25, 2], [-0.25, 2]].map(([a, b]) => ({ x: x + rx * a + c.ux * b, z: z + rz * a + c.uz * b }));
        const g = mappedPolygonGeometry(quad, [], 0.072), pp = g.getAttribute('position');
        const paints = [], sides = [], colors = [];
        for (let i = 0; i < pp.count; i++) {
          const across = (pp.getX(i) - x) * rx + (pp.getZ(i) - z) * rz;
          paints.push(0, 1, 1); sides.push(rx * across, rz * across); colors.push(CW.r, CW.g, CW.b);
        }
        g.setAttribute('paint', new THREE.Float32BufferAttribute(paints, 3));
        g.setAttribute('side', new THREE.Float32BufferAttribute(sides, 2));
        g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        collect(g, paintMat);
        crosswalkBars++;
      }
    }
  }
  // Bridge structures under the decks: a slab, parapets and, where the gap allows, piers down to the ground. OSM maps a
  // wide bridge as side by side ways (the Quaibrücke: footways, cycle lanes, carriageways, tram tracks): their slabs
  // join into one deck, and the parapets (solid for the player) stand only along its outer edges.
  let bridgePiers = 0, bridgeParapets = 0;
  const PARAPET = 0.3, PARAPET_STEP = 1.5;
  // (how each is built: js/bridges.js, by what kind of way it carries)
  const BM = bridgeMaterials(), wayLength = (r) => { let L = 0; for (let i = 2; i < r.pts.length; i += 2) L += Math.hypot(r.pts[i] - r.pts[i - 2], r.pts[i + 1] - r.pts[i - 1]); return L; };
  const emit = (material, g) => collect(g, material, { world: true });
  for (const s of bridgeSlabs) {
    if (work.over()) await work.rest();
    if (VIADUCT_WAYS.has(s.road.id) || ALBULA_VIADUCTS.has(s.road.id)) continue; // (the railway's stone viaducts and the walkway on one: built by hand, js/viaduct.js)
    const half = deckHalfWidth(s.road), n = { x: -s.uz, z: s.ux }, pts = s.road.pts;
    const deckAt = (x, z) => { const d = deckHeight(x, z); return d === d ? d : groundHeight(x, z); };
    const over = (p) => p.y - groundHeight(p.x, p.z), mid = (p, q) => ({ x: (p.x + q.x) / 2, z: (p.z + q.z) / 2, y: (p.y + q.y) / 2 });
    const look = bridgeLook(s.road, wayLength(s.road), over({ ...mid({ ...s.a, y: 0 }, { ...s.b, y: 0 }), y: deckAt((s.a.x + s.b.x) / 2, (s.a.z + s.b.z) / 2) }));
    const pieces = Math.max(1, Math.ceil(s.len / 6));
    for (let k = 0; k < pieces; k++) {
      const at = (t) => { const x = s.a.x + (s.b.x - s.a.x) * t, z = s.a.z + (s.b.z - s.a.z) * t; return { x, z, y: deckAt(x, z) }; };
      const t0 = k / pieces, t1 = (k + 1) / pieces, a = at(t0), b = at(t1), piece = pieceBuilder(a, b, n, emit, s.len * t0), len = piece.L;
      if (overLid(mid(a, b))) continue; // (it lies on the yard over an underpass, nothing hangs into that)
      const clear = Math.max(over(a), over(b), over(mid(a, b)));
      span(piece, BM, look, half, clear, concreteMat);
      // The abutments at the way's two ends: masonry from under the deck into the bank
      // (`abut`: as long as from the end to its face, where a way passes under the bridge there, tools/ways-under-bridges.mjs)
      const [abutA, abutB] = s.road.abut || [0, 0];
      const ends = [[Math.hypot(s.a.x - pts[0], s.a.z - pts[1]) < 0.05 && !k, 0, abutA || Math.min(0.9, len / 3), a, abutA], [Math.hypot(s.b.x - pts.at(-2), s.b.z - pts.at(-1)) < 0.05 && k === pieces - 1, len - (abutB || Math.min(0.9, len / 3)), len, b, abutB]];
      for (const [is, from, to, p, abut] of ends) if (is) piece.part(BM.stone, half * 2 + (look.type === 'timber' ? 0.3 : 0.1), look.type === 'timber' ? -0.02 : -0.04, -Math.max(0.3, over(p)) - (abut ? 5 : 1.1), 0, from, to);
      if (s.road.solid) piece.part(BM.stone, half * 2 + 0.1, -0.04, -Math.max(0.3, over(a), over(b)) - 3, 0, 0, len);
      // The railings: along the stretches where no other deck continues the bridge beyond this one's edge
      const steps = Math.max(1, Math.round(len / PARAPET_STEP));
      if (look.rail) for (const side of [-1, 1]) {
        const offset = side * (half - PARAPET / 2);
        const edge = (i) => {
          const t = (i + 0.5) / steps, x = a.x + (b.x - a.x) * t + n.x * side * (half + 0.5), z = a.z + (b.z - a.z) * t + n.z * side * (half + 0.5);
          const other = deckHeight(x, z);
          return !(other === other && Math.abs(other - (a.y + (b.y - a.y) * t)) < 1.5);
        };
        for (let i = 0; i < steps;) {
          if (!edge(i)) { i++; continue; }
          let j = i + 1;
          while (j < steps && edge(j)) j++;
          const u0 = i / steps, u1 = j / steps, um = (u0 + u1) / 2, cx = a.x + (b.x - a.x) * um + n.x * offset, cz = a.z + (b.z - a.z) * um + n.z * offset;
          railing(piece, BM, look.rail, offset, u0 * len, u1 * len, concreteMat);
          const y0 = a.y + (b.y - a.y) * u0, y1 = a.y + (b.y - a.y) * u1;
          const hx = ((u1 - u0) * len) / 2, hz = PARAPET / 2, cs = s.ux, sn = -s.uz;
          const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
          colliders.push({ minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: Math.min(y0, y1),
            minY: Math.min(y0, y1) - look.slab, maxY: Math.max(y0, y1) + 1.05, obb: { cx, cz, hx, hz, cs, sn } });
          bridgeParapets++;
          i = j;
        }
      }
      // A pier every ~24 m along spans that clear 3 m, off the streets passing underneath
      const m = mid(a, b), under = groundHeight(m.x, m.z), top = m.y - look.slab;
      // (none under a bridge with ways through at its abutments, `abut`: it would stand on one of them)
      if (!s.road.abut && Math.min(over(a), over(b)) > 0.8 && top - under > 3 && Math.floor(s.len * t0 / 24) !== Math.floor(s.len * t1 / 24) && pierClear(m.x, m.z, s.ux, s.uz, half)) {
        piece.part(BM.stone, half * 1.5, -look.slab, under - m.y - 0.6, 0, len / 2 - 0.6, len / 2 + 0.6);
        bridgePiers++;
      }
    }
  }
  // The railway's bridges: the track (js/rhb.js) runs on their decks
  for (const r of TOWN_DATA.railways || []) {
    if (!r.bridge || r.tunnel || !r.ys || r.kind !== 'narrow_gauge' || VIADUCT_WAYS.has(r.id) || ALBULA_VIADUCTS.has(r.id) || !region.owns(r.pts[0], r.pts[1])) continue;
    const total = wayLength(r), P = r.ys.map((y, i) => ({ x: r.pts[i * 2], z: r.pts[i * 2 + 1], y })), over = (p) => p.y - groundHeight(p.x, p.z);
    const along = (p, q, t) => ({ x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t, y: p.y + (q.y - p.y) * t });
    let high = 0; for (let i = 1; i < P.length; i++) for (let t = 0; t <= 1; t += 0.125) high = Math.max(high, over(along(P[i - 1], P[i], t)));
    if (high < 0.9) continue; // (a culvert under the ballast)
    const style = railBridgeLook(total, high);
    for (let i = 1; i < P.length; i++) {
      const L = Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z); if (L < 0.5) continue;
      const n = { x: -(P[i].z - P[i - 1].z) / L, z: (P[i].x - P[i - 1].x) / L }, bays = Math.max(1, Math.round(L / (style === 'arches' ? Math.min(14, Math.max(8, high * 0.55)) : 6)));
      for (let k = 0; k < bays; k++) {
        const a = along(P[i - 1], P[i], k / bays), b = along(P[i - 1], P[i], (k + 1) / bays), piece = pieceBuilder(a, b, n, emit, (L * k) / bays);
        if (overLid({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 })) continue;
        if (style === 'arches') { arch(piece, BM, (d) => over(along(a, b, d / piece.L)), emit, a, b, n); continue; }
        girder(piece, BM, Math.max(1.4, Math.min(high, Math.max(over(a), over(b)))), concreteMat, r.deep ? 0 : total);
        // (the abutments; `abut`: as long as from the end to its face, where a way passes under the bridge there)
        const [abutA, abutB] = r.abut || [0, 0];
        if (i === 1 && !k) piece.part(BM.stone, 4.6, -0.2, -Math.max(0.3, over(a)) - (abutA ? 6 : 1.3), 0, 0, abutA || 1);
        if (i === P.length - 1 && k === bays - 1) piece.part(BM.stone, 4.6, -0.2, -Math.max(0.3, over(b)) - (abutB ? 6 : 1.3), 0, piece.L - (abutB || 1), piece.L);
        // (a pier in the river where the span is long)
        if (total > 30 && k && !(k % 3) && over(a) > 2) { piece.part(BM.stone, 3.4, -1.6, -over(a) - 1, 0, 0, 1.2); bridgePiers++; }
      }
    }
  }
  // The road underpasses (tools/underpass.mjs): the lid over the trench, flush with the yard, the walls, the faces and the railings
  // round it (js/underpass-parts.js)
  collector.deckContext = false;
  const partMats = { wall: concreteMat, kerb: curbMat, steel: UNDERPASS_MATS.steel, lamp: UNDERPASS_MATS.lamp };
  for (const u of TOWN_DATA.underpasses || []) {
    if (!region.owns(u.ax + u.ux * u.len / 2, u.az + u.uz * u.len / 2)) continue;
    // (asphalt from wall to wall, out along the ramps: the carriageway alone left grass showing at its sides)
    const wayUnder = [[u.ax, u.az], [u.ax + u.ux * u.len, u.az + u.uz * u.len]];
    for (const line of [wayUnder, rampLine(u, TOWN_DATA.roads, 0, UNDERPASS.wing), rampLine(u, TOWN_DATA.roads, 1, UNDERPASS.wing)]) for (let i = 1; i < line.length; i++) {
      collect(mappedStrip({ x: line[i - 1][0], z: line[i - 1][1] }, { x: line[i][0], z: line[i][1] }, u.half + UNDERPASS.verge, 0.052), roadMat);
    }
    for (const b of underpassParts(u, TOWN_DATA.roads, groundHeight, crossesLid)) {
      const g = new THREE.BoxGeometry(b.L, b.y1 - b.y0, b.W), hx = b.L / 2, hz = b.W / 2, cs = b.ux, sn = -b.uz;
      if (b.y2 !== undefined) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, (p.getX(i) > 0 ? b.y2 : b.y1) - (b.y0 + b.y1) / 2); g.computeVertexNormals(); }
      g.rotateY(-Math.atan2(b.uz, b.ux));
      g.translate(b.x, (b.y0 + b.y1) / 2, b.z);
      collect(g, partMats[b.mat], { world: true });
      if (!b.solid) continue;
      const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
      colliders.push({ minX: b.x - ex, maxX: b.x + ex, minZ: b.z - ez, maxZ: b.z + ez, baseY: b.y0, minY: b.y0, maxY: Math.max(b.y1, b.y2 ?? b.y1), obb: { cx: b.x, cz: b.z, hx, hz, cs, sn } });
    }
  }
  // The abutments of the road and rail bridges over a street (js/terrain.js OVERPASSES, which lays the street's corridor
  // under a road's deck at its level): a concrete block each side, from the verge out over the grid cell the terrain was lowered in,
  // from below the street up to the deck's underside, a little longer than the deck is wide.
  // (a track's deck: its slab's depth; the abutments only under it and a little back from their faces — on along the
  // street the terrain tool's concrete walls and the embankment it levelled over them carry on, tools/underpass.mjs
  // RAIL_OVERPASS; a block further out would stand out of the ground where the embankment falls away)
  const RAIL_DECK = 0.8, RAIL_WING = 0, RAIL_DEPTH = 1.5;
  for (const o of OVERPASSES) {
    if (!region.owns(o.x, o.z)) continue;
    const nx = -o.uz, nz = o.ux, angle = -Math.atan2(o.uz, o.ux), S = o.along + (o.rail ? RAIL_WING : 2), DEPTH = o.rail ? RAIL_DEPTH : 9;
    // (a box from s0 to s1 along the street, v0 to v1 across it, y0 to y1; solid: a collider too)
    const block = (s0, s1, v0, v1, y0, y1, solid = true) => {
      const g = new THREE.BoxGeometry(s1 - s0, y1 - y0, v1 - v0);
      const s = (s0 + s1) / 2, v = (v0 + v1) / 2, cx = o.x + o.ux * s + nx * v, cz = o.z + o.uz * s + nz * v;
      g.rotateY(angle);
      g.translate(cx, (y0 + y1) / 2, cz);
      collect(g, concreteMat, { world: true });
      if (!solid) return;
      const hx = (s1 - s0) / 2, hz = (v1 - v0) / 2, cs = o.ux, sn = -o.uz;
      const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
      colliders.push({ minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: y0, minY: y0, maxY: y1, obb: { cx, cz, hx, hz, cs, sn } });
    };
    // (a track's deck: a thinner slab, laid here — the rail bridges have no slab of their own — spanning from abutment
    // to abutment, with a low parapet along each edge)
    const under = o.deckY - (o.rail ? RAIL_DECK : 1.15);
    for (const side of [-1, 1]) block(-S, S, side < 0 ? -o.wall - DEPTH : o.wall, side < 0 ? -o.wall : o.wall + DEPTH, o.roadY - 0.5, under);
    if (o.rail) {
      // (the slab and its parapets follow the track across the street, a parallelogram where it crosses aslant: its
      // sides along the street, its ends along the track; `v` the distance across the street, reached along the track)
      const span = o.wall + 1.5, dn = o.dx * nx + o.dz * nz, k = 1 / (Math.abs(dn) > 0.3 ? dn : Math.sign(dn || 1) * 0.3);
      const skewed = (s0, s1, v0, v1, y0, y1, solid) => {
        const g = new THREE.BoxGeometry(s1 - s0, y1 - y0, v1 - v0), pos = g.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const s = pos.getX(i) + (s0 + s1) / 2, v = pos.getZ(i) + (v0 + v1) / 2;
          pos.setXYZ(i, o.x + o.ux * s + o.dx * v * k, pos.getY(i) + (y0 + y1) / 2, o.z + o.uz * s + o.dz * v * k);
        }
        g.computeVertexNormals();
        collect(g, concreteMat, { world: true });
        if (!solid) return;
        // (a parapet: a thin box along the track)
        const sm = (s0 + s1) / 2, cx = o.x + o.ux * sm, cz = o.z + o.uz * sm, hx = Math.abs(span * k), hz = 0.125;
        const cs = o.dx, sn = -o.dz, ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
        colliders.push({ minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: y0, minY: y0, maxY: y1, obb: { cx, cz, hx, hz, cs, sn } });
      };
      skewed(-o.along, o.along, -span, span, under, o.deckY - 0.03, false);
      for (const e of [-o.along, o.along - 0.25]) skewed(e, e + 0.25, -span, span, o.deckY - 0.03, o.deckY + 0.9, true);
    }
  }
  const meshes = await mergeCollections(collector, { mergeCell });
  return { meshes, colliders, carveStrips, raised, stats: { roads: roadSegments.length, bridgeSegments: bridgeSlabs.length, bridgePiers, bridgeParapets,
    clippedPedestrianPieces, clippedSidewalkPieces, curbRuns, sidewalkSlabs, busMarkings, crosswalkBars, roundedCorners } };
}

// The underpass's steel and lamps (lit day and night: it is dark in there)
const UNDERPASS_MATS = {
  steel: new THREE.MeshStandardNodeMaterial({ color: 0x5b6166, roughness: 0.5, metalness: 0.55 }),
  lamp: new THREE.MeshStandardNodeMaterial({ color: 0xfff3dc, emissive: 0xffe2b0, emissiveIntensity: 2.2, roughness: 0.6 })
};
/** On the lid of an underpass? */
const overLid = (p) => (TOWN_DATA.underpasses || []).some((u) => onLid(u, p.x, p.z));
/** Does a way or the track pass over the edge of the lid at (x, z)? No railing there */
function crossesLid(x, z) {
  const near = (pts, reach) => {
    for (let i = 2; i < pts.length; i += 2) {
      const ax = pts[i - 2], az = pts[i - 1], dx = pts[i] - ax, dz = pts[i + 1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(x - ax - dx * t, z - az - dz * t) < reach) return true;
    }
    return false;
  };
  return TOWN_DATA.roads.some((r) => r.bridge && near(r.pts, r.width / 2 + 0.6)) || (TOWN_DATA.railways || []).some((r) => near(r.pts, 2.2));
}

// The boxes along the given closed rings, pieces of <= 4 m, tops on the bank and feet under the water line
function quayWalls(rings) {
  const box = new THREE.BoxGeometry(1, 1, 0.38), bp = box.attributes.position.array, buv = box.attributes.uv.array, bi = box.index.array;
  const verts = bp.length / 3;
  let total = 0;
  for (const edge of rings) for (let i = 0; i < edge.length; i++) {
    const a = edge[i], b = edge[(i + 1) % edge.length], len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len >= 0.4) total += Math.ceil(len / 4);
  }
  if (!total) return null;
  const position = new Float32Array(total * bp.length), uv = new Float32Array(total * buv.length);
  const index = new Uint32Array(total * bi.length);
  let n = 0;
  for (const edge of rings) for (let i = 0; i < edge.length; i++) {
    const a = edge[i], b = edge[(i + 1) % edge.length], len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len < 0.4) continue;
    const pieces = Math.ceil(len / 4), width = len / pieces + 0.05;
    const c = (b.x - a.x) / len, s = (b.z - a.z) / len;
    for (let k = 0; k < pieces; k++, n++) {
      const cx = a.x + (b.x - a.x) * (k + 0.5) / pieces, cz = a.z + (b.z - a.z) * (k + 0.5) / pieces;
      for (let v = 0; v < verts; v++) {
        const lx = bp[v * 3] * width, lz = bp[v * 3 + 2], o = (n * verts + v) * 3;
        const x = cx + lx * c - lz * s, z = cz + lx * s + lz * c;
        position[o] = x; position[o + 2] = z;
        position[o + 1] = bp[v * 3 + 1] > 0 ? groundHeight(x, z) + 0.19 : waterSurfaceHeight(x, z) - 0.6;
        uv[(n * verts + v) * 2] = buv[v * 2]; uv[(n * verts + v) * 2 + 1] = buv[v * 2 + 1];
      }
      for (let t = 0; t < bi.length; t++) index[n * bi.length + t] = n * verts + bi[t];
    }
  }
  box.dispose();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.computeVertexNormals(); // (each face has its own corners: the box's flat faces as before)
  return g;
}

// The water's vertices tell its material whether it is still (js/season.js freezeWater): every water geometry has them
function withWaterStill(g, still) {
  g.setAttribute('waterStill', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(still), 1));
  return g;
}
// The apron round a natural bank's pond (js/terrain.js apronTriangles), with the water's attributes
function apronGeometry(flat) {
  const g = new THREE.BufferGeometry(), n = flat.length / 3;
  const normal = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { normal[i * 3 + 1] = 1; uv[i * 2] = flat[i * 3]; uv[i * 2 + 1] = -flat[i * 3 + 2]; }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(flat), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
// The stones at the natural banks' waterline: low, flattened lumps of the curbs' granite, one geometry
function stoneGeometry(stones) {
  if (!stones.length) return null;
  const lump = new THREE.IcosahedronGeometry(1, 0).toNonIndexed(), lp = lump.attributes.position.array;
  const position = new Float32Array(stones.length * lp.length), uv = new Float32Array(stones.length * lp.length / 3 * 2);
  stones.forEach((s, k) => {
    const c = Math.cos(s.yaw), sn = Math.sin(s.yaw);
    for (let v = 0; v < lp.length; v += 3) {
      const lx = lp[v] * s.r * 1.3, ly = lp[v + 1] * s.r * 0.55, lz = lp[v + 2] * s.r, o = k * lp.length + v;
      position[o] = s.x + lx * c - lz * sn; position[o + 1] = s.y + ly; position[o + 2] = s.z + lx * sn + lz * c;
    }
  });
  lump.dispose();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

async function buildMappedCityGrid(scene) {
  const group = new THREE.Group();
  group.name = 'TownGround';
  const { sidewalkMat, curbMat, waterMat } = cityMaterials();
  const footprints = [], sidewalks = [], colliders = [];
  parkTreeSites = []; mappedStreetSites = []; streetSiteKeys.clear();

  // The ground is the terrain model itself (swissALTI3D), carved a few metres under the rivers and the lake so that
  // their surfaces (the lowest ground around, see terrain.js) show over a dark bed. The water is built for the whole
  // valley on either profile (the lake, the ponds and the mapped river beds: a few thousand triangles).
  const waterCollector = makeCollector();
  const inChannels = w => w.kind === 'river' && !!TERRAIN.channels;
  let lakeWater = null;
  const banked = []; // the water bodies with a natural bank: { w, bank } (their beds, below)
  {
    const { collect } = waterCollector;
    // (a riverbed mapped as an area, the Landwasser's at Frauenkirch: it runs in its channel, js/channels.js, js/streams.js)
    const water = (TOWN_DATA.water || []).filter(w => w.ring?.length >= 6 && !inChannels(w));
    const stones = [];
    for (const feature of water) {
      const ring = mappedPoints(feature.ring), holes = (feature.holes || []).map(mappedPoints);
      const still = stillWater(feature) ? 1 : 0;
      // The Davosersee is a mesh of its own: its level falls in winter (js/davos-lake-view.js)
      if (feature.name === 'Davosersee') {
        lakeWater = new THREE.Mesh(withWaterStill(mappedPolygonGeometry(ring, holes, 0), still), waterMat);
        lakeWater.name = 'Davosersee'; lakeWater.position.y = FULL + 0.04; lakeWater.receiveShadow = false; lakeWater.userData.dynamic = true;
        // (its shore of dry stone, js/bridges.js: in winter one stands before it. The material wants metres in its uv)
        const shore = quayWalls([ring, ...holes]), t = shore.attributes.uv;
        for (let i = 0; i < t.count; i++) t.setXY(i, t.getX(i) * 4, t.getY(i) * 1.8);
        collect(shore, bridgeMaterials().stone, { world: true });
        continue;
      }
      // A pond or small lake that the survey holds level, its banks rising all round (the Seehof Seeli, the mountain
      // tarns): flat at its surveyed level, a short apron under the bank and a few stones at the waterline, no quay wall
      const bank = naturalBank(feature, groundHeight);
      if (bank) {
        banked.push({ w: feature, bank });
        const y = bank.level + BANK.lift;
        collect(withWaterStill(mappedPolygonGeometry(ring, holes, y), still), waterMat, { world: true });
        collect(withWaterStill(apronGeometry(apronTriangles(feature, bank)), still), waterMat, { world: true });
        stones.push(...bankStones(feature, bank, groundHeight));
        continue;
      }
      // The lake is level; the Limmat and the Sihl fall a few metres across the city and follow their surface
      let lo = Infinity, hi = -Infinity;
      for (const p of ring) { const h = waterSurfaceHeight(p.x, p.z); lo = Math.min(lo, h); hi = Math.max(hi, h); }
      collect(withWaterStill(hi - lo < 0.4 ? mappedPolygonGeometry(ring, holes, lo + 0.04)
        : drapeOverlay(mappedPolygonGeometry(ring, holes, 0), { surface: 'water', maxEdge: 12, lift: 0.04 }), still), waterMat, { world: true });
      // Quay walls: from below the water line up to the bank, every <= 4 m so that both ends follow the terrain
      // (one geometry per shore, not one per piece: thousands of BoxGeometries would be garbage a moment later)
      collect(quayWalls([ring, ...holes]), curbMat, { world: true });
    }
    collect(stoneGeometry(stones), curbMat, { world: true });
  }
  group.add(...await mergeCollections(waterCollector));
  if (lakeWater) group.add(lakeWater);
  // The streets and the rest of the ground layers: the whole valley at once on the desktop profile; on the mobile
  // profile (js/quality.js worldRadius) js/world-stream.js builds them 500 m cell by cell around the player, and
  // removes them again behind it, so this builds none here
  let layers = null;
  if (QUALITY.worldRadius <= 0) {
    layers = await buildGroundLayers(REGION_ALL);
    group.add(...layers.meshes);
    colliders.push(...layers.colliders);
    carveRoads(layers.carveStrips);
    for (const piece of layers.raised) addRaisedSidewalk(piece);
  }
  // The trees of the national map (js/tlm-trees-data.js): every swissTLM3D single tree, sized by the BAFU habitat map's
  // surveyed height where it has one, its species from the leaf type, and the BAFU shrubs as small bushes. Davos is
  // spruce country: outside the town ~70 % spruce and ~30 % larch, broadleaves only where the map says deciduous (and
  // above ~1600 m even then mostly larch); in town a fifth to a quarter mountain maple and birch, the rest spruce with
  // some larch. Nothing stands on a road, in the water or inside a building.
  await buildPause();
  const tlmHash = (x, z, seed) => { const v = Math.sin(x * 12.9898 + z * 78.233 + seed) * 43758.5453; return v - Math.floor(v); };
  const TREE_HEIGHT = SPECIES_HEIGHT; // trees.js species' natural heights at scale 1
  // Swiss stone pine (Arve) among the conifers from ~1800 m a.s.l., most of them near the treeline (~2100 m)
  const arveShare = (x, z) => { const a = groundHeight(x, z) + FRAME.H0; return Math.max(0, Math.min(1, (a - 1800) / 300)) * 0.75; };
  const conifer = (x, z, r, larch = 0.2) => (r < arveShare(x, z) ? TREE.arve : tlmHash(x, z, 21) < 1 - larch ? TREE.spruce : TREE.larch);
  // Broadleaves: mountain maple and silver birch
  const broadleaf = (x, z) => (tlmHash(x, z, 12) < 0.55 ? TREE.maple : TREE.birch);
  // The golf course's fairways, greens, tees and bunkers (js/golf-data.js) are kept clear too: the swissTLM3D single
  // trees on their edges stand where the OSM outlines run a little wide
  const playAreas = (GOLF?.areas || []).filter((a) => a.kind !== 'rough').map((a) => {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < a.ring.length; i += 2) { x0 = Math.min(x0, a.ring[i]); x1 = Math.max(x1, a.ring[i]); z0 = Math.min(z0, a.ring[i + 1]); z1 = Math.max(z1, a.ring[i + 1]); }
    return { ring: a.ring, x0, x1, z0, z1 };
  });
  // (even-odd over a flat [x, z, x, z, …] ring)
  // (by 64 m cell, as the houses below: asked for each of the 500,000 sites)
  const SITE_CELL = 64, playCells = new Map();
  for (const a of playAreas) {
    for (let gx = Math.floor(a.x0 / SITE_CELL); gx <= Math.floor(a.x1 / SITE_CELL); gx++) for (let gz = Math.floor(a.z0 / SITE_CELL); gz <= Math.floor(a.z1 / SITE_CELL); gz++) {
      const key = gx * 100000 + gz;
      if (!playCells.has(key)) playCells.set(key, []);
      playCells.get(key).push(a);
    }
  }
  const onPlayArea = (x, z) => {
    const list = playCells.get(Math.floor(x / SITE_CELL) * 100000 + Math.floor(z / SITE_CELL));
    return !!list && list.some(({ ring, x0, x1, z0, z1 }) => x >= x0 && x <= x1 && z >= z0 && z <= z1 && inRing(ring, x, z));
  };
  // The funiculars' (js/bergbahnen-data.js) cuttings through the forest: nothing within FUNICULAR_CLEAR of the track
  // (the cars are ~3 m wide, and the passing loop is two tracks side by side)
  const FUNICULAR_CLEAR = 5, funicularCells = new Map();
  for (const line of BERGBAHNEN?.funiculars || []) for (const path of line.paths || []) {
    for (let i = 3; i < path.length; i += 3) {
      const ax = path[i - 3], az = path[i - 1], bx = path[i], bz = path[i + 2];
      for (const [cx, cz] of [[ax, az], [bx, bz]]) {
        const key = Math.floor(cx / 20) * 100000 + Math.floor(cz / 20); // (numbers: no string a lookup, 240,000 lookups)
        if (!funicularCells.has(key)) funicularCells.set(key, []);
        funicularCells.get(key).push([ax, az, bx, bz]);
      }
    }
  }
  const nearFunicular = new Set();
  for (const key of funicularCells.keys()) for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) nearFunicular.add(key + dx * 100000 + dz);
  const onFunicular = (x, z) => {
    const gx = Math.floor(x / 20), gz = Math.floor(z / 20);
    if (!nearFunicular.has(gx * 100000 + gz)) return false;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const list = funicularCells.get((gx + dx) * 100000 + gz + dz);
      if (list) for (const [ax, az, bx, bz] of list) {
        const ux = bx - ax, uz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1)));
        if (Math.hypot(x - ax - ux * t, z - az - uz * t) < FUNICULAR_CLEAR) return true;
      }
    }
    return false;
  };
  // The groomed ski runs (js/ski-pistes-data.js): nothing on the run, across its whole width and PISTE_CLEAR m past
  // either edge (a crown's spread), nor inside the mapped piste areas. The swissTLM3D woods' outlines run across many
  // runs, so the Davos Vertical, say, went down through the spruces. (The freeride Skirouten keep their trees.)
  const PISTE_CLEAR = 3, PISTE_CELL = 32, pisteCells = new Map();
  const pisteCell = (key, entry) => { let list = pisteCells.get(key); if (!list) pisteCells.set(key, list = []); list.push(entry); };
  for (const run of SKI_PISTES?.runs || []) {
    if (!run.groomed) continue;
    const half = run.w / 2 + PISTE_CLEAR, pts = run.pts;
    for (let i = 2; i < pts.length; i += 2) {
      const seg = [pts[i - 2], pts[i - 1], pts[i], pts[i + 1], half];
      // (every cell the segment's padded bounds touch: the runs' points lie up to ~600 m apart)
      const gx0 = Math.floor((Math.min(seg[0], seg[2]) - half) / PISTE_CELL), gx1 = Math.floor((Math.max(seg[0], seg[2]) + half) / PISTE_CELL);
      const gz0 = Math.floor((Math.min(seg[1], seg[3]) - half) / PISTE_CELL), gz1 = Math.floor((Math.max(seg[1], seg[3]) + half) / PISTE_CELL);
      for (let gx = gx0; gx <= gx1; gx++) for (let gz = gz0; gz <= gz1; gz++) pisteCell(gx * 100000 + gz, seg);
    }
  }
  for (const area of SKI_PISTES?.areas || []) {
    if (!area.groomed) continue;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < area.ring.length; i += 2) { x0 = Math.min(x0, area.ring[i]); x1 = Math.max(x1, area.ring[i]); z0 = Math.min(z0, area.ring[i + 1]); z1 = Math.max(z1, area.ring[i + 1]); }
    for (let gx = Math.floor(x0 / PISTE_CELL); gx <= Math.floor(x1 / PISTE_CELL); gx++) for (let gz = Math.floor(z0 / PISTE_CELL); gz <= Math.floor(z1 / PISTE_CELL); gz++) pisteCell(gx * 100000 + gz, area);
  }
  const onPiste = (x, z) => {
    const list = pisteCells.get(Math.floor(x / PISTE_CELL) * 100000 + Math.floor(z / PISTE_CELL));
    if (list) for (const p of list) {
      if (p.ring) {
        if (inRing(p.ring, x, z) && !(p.holes || []).some((h) => inRing(h, x, z))) return true;
        continue;
      }
      const [ax, az, bx, bz, half] = p, ux = bx - ax, uz = bz - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1)));
      if ((x - ax - ux * t) ** 2 + (z - az - uz * t) ** 2 < half * half) return true;
    }
    return false;
  };
  // The minigolf at the Hotel Waldhuus (js/missions-data-sport.js MINIGOLF_PATH: x 388–424, z −182…−165) stands on
  // open meadow: no tree or shrub on its lanes, nor within 4 m round them
  const onMinigolf = (x, z) => x > 384 && x < 428 && z > -186 && z < -161;
  // The three aisles cut through the forest between the stacked hairpins of the Schatzalp's sled run (the Fondue Night's
  // shortcuts, js/missions-data-fondue.js SHORTCUTS; tests/missions-fondue.test.mjs keeps the two in step): no tree
  // within SLED_AISLE m of their lines, the mission plants its own young spruces in them
  const SLED_AISLE = 6;
  const onSledAisle = (x, z) => SLED_AISLES.some(([ax, az, bx, bz]) => {
    if (x < Math.min(ax, bx) - SLED_AISLE || x > Math.max(ax, bx) + SLED_AISLE || z < Math.min(az, bz) - SLED_AISLE || z > Math.max(az, bz) + SLED_AISLE) return false;
    const ux = bx - ax, uz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz)));
    return Math.hypot(x - ax - ux * t, z - az - uz * t) < SLED_AISLE;
  });
  // (in a stream's channel: nothing in the water or among its stones, only on the upper half of the bank)
  const inBed = (x, z) => { const s = streamAt(x, z); return !!s && s.bank < 0.55; };
  const onRailway = railClearance(TOWN_DATA.railways || []);
  const clearSite = (x, z, margin) => {
    if (onRailway(x, z, margin) || waterAt(x, z) || inBed(x, z) || onPlayArea(x, z) || onMinigolf(x, z) || onFunicular(x, z) || onPiste(x, z) || onSledAisle(x, z) || nearFlowTrail(x, z) || nearHornRun(x, z) || nearSnowPark(x, z)) return false;
    // (nearestRoads allocates its answer: asked only where some road comes that close at all)
    if (roadCloserThan(x, z, 12, margin) && nearestRoads(x, z, 12).some(q => q.dist < q.road.w / 2 + margin)) return false;
    // (a park or a sidewalk is no obstacle: which block it is matters only where another one may lie)
    if (!solidBlockNear(x, z)) return true;
    const block = blockAt(x, z);
    return !block || block.park || block.sidewalk;
  };
  const inTown = (x, z) => groundHeight(x, z) < 130 && roadCloserThan(x, z, 30, Infinity);
  const pickTreeSpecies = (x, z, evergreen) => {
    const r = tlmHash(x, z, 11), broad = broadleaf(x, z), r2 = tlmHash(x, z, 22);
    if (inTown(x, z)) {
      if (evergreen === 1) return conifer(x, z, r2, 0.1);
      return r < (evergreen === 0 ? 0.5 : 0.2) ? broad : conifer(x, z, r2, evergreen === 0 ? 0.6 : 0.2);
    }
    // (evergreen on the map: spruce, a few larches; deciduous: larch above ~1600 m, else larch and broadleaves)
    if (evergreen === 1) return conifer(x, z, r2, 0.12);
    if (evergreen === 0) return r < (groundHeight(x, z) + FRAME.H0 > 1600 ? 0.1 : 0.5) ? broad : (r2 < arveShare(x, z) ? TREE.arve : TREE.larch);
    return conifer(x, z, r2, 0.3);
  };
  // (a house rebuilt on its survey can stand where OSM's outline left a tree outside: none grows out of its walls)
  const surveyedRings = [...SURVEYED_FOOTPRINTS.values()].flat().filter(r => r.length > 2).map(r => {
    const xs = r.map(p => p[0]), zs = r.map(p => p[1]);
    return { r, minX: Math.min(...xs) - 1, maxX: Math.max(...xs) + 1, minZ: Math.min(...zs) - 1, maxZ: Math.max(...zs) + 1 };
  });
  // (by 64 m cell: thousands of houses by hand, asked for each of 100,000 trees)
  const SURVEYED_CELL = 64, surveyedCells = new Map(), surveyedKey = (gx, gz) => gx * 100000 + gz;
  for (const s of surveyedRings) {
    for (let gx = Math.floor(s.minX / SURVEYED_CELL); gx <= Math.floor(s.maxX / SURVEYED_CELL); gx++) for (let gz = Math.floor(s.minZ / SURVEYED_CELL); gz <= Math.floor(s.maxZ / SURVEYED_CELL); gz++) {
      const key = surveyedKey(gx, gz);
      if (!surveyedCells.has(key)) surveyedCells.set(key, []);
      surveyedCells.get(key).push(s);
    }
  }
  const inSurveyed = (x, z) => !!surveyedCells.get(surveyedKey(Math.floor(x / SURVEYED_CELL), Math.floor(z / SURVEYED_CELL)))?.some(s => x > s.minX && x < s.maxX && z > s.minZ && z < s.maxZ && inPairRing(s.r, x, z));
  // (no tree of the national map on a plot built over since, js/cleared-sites.js)
  let tlmSingle = 0, tlmShrubs = 0;
  for (const [x, z, height, evergreen] of TLM_TREES?.trees || []) {
    if (!plantedAt(x, z) || !clearSite(x, z, 0.8) || inSurveyed(x, z) || inCleared(x, z) || inOpening(x, z, 0.8)) continue;
    const species = pickTreeSpecies(x, z, evergreen), r = tlmHash(x, z, 13);
    const scale = height > 0 ? Math.max(0.2, Math.min(1.7, height / TREE_HEIGHT[species])) : 0.6 + r * 0.5;
    parkTreeSites.push({ x, z, y: 0.09, scale, species, yaw: r * Math.PI * 2 });
    tlmSingle++;
  }
  for (const [x, z, height, evergreen] of TLM_TREES?.shrubs || []) {
    if (!clearSite(x, z, 0.4) || inCleared(x, z) || inOpening(x, z, 0.8)) continue;
    // (evergreen scrub: a young conifer; else the multi-stemmed shrub)
    const species = evergreen ? conifer(x, z, tlmHash(x, z, 23), 0) : TREE.shrub, r = tlmHash(x, z, 14);
    const scale = evergreen ? Math.max(0.08, Math.min(0.35, (height || 2.5) / TREE_HEIGHT[species])) : Math.max(0.5, Math.min(1.4, (height || 2.5) / TREE_HEIGHT[species]));
    parkTreeSites.push({ x, z, y: 0.09, scale, species, yaw: r * Math.PI * 2, tier: 1 });
    tlmShrubs++;
  }
  for (const tree of TOWN_DATA.trees || []) {
    if (onMinigolf(tree.x, tree.z) || onRailway(tree.x, tree.z, 0.8) || inBed(tree.x, tree.z)) continue;
    const h = Math.abs(Math.sin(tree.x * 1.9 + tree.z * 8.1));
    parkTreeSites.push({ x: tree.x, z: tree.z, y: 0.09, scale: tree.h ? Math.max(0.45, Math.min(1.8, tree.h / 13)) : 0.66 + h * 0.62,
      species: inTown(tree.x, tree.z) && h < 0.22 ? broadleaf(tree.x, tree.z) : conifer(tree.x, tree.z, h, 0.25), yaw: h * Math.PI * 2 });
  }
  // OSM often maps a wooded area without mapping each individual tree. Fill
  // those patches procedurally, preserving mapped trees and clear paths.
  const mappedTreeCount = parkTreeSites.length;
  const treeCells = new Map();
  const indexTree = tree => {
    const key = Math.floor(tree.x / 8) * 100000 + Math.floor(tree.z / 8); // (numbers: no string a lookup)
    if (!treeCells.has(key)) treeCells.set(key, []);
    treeCells.get(key).push(tree);
  };
  parkTreeSites.forEach(indexTree);
  const nearbyTree = (x, z, radius = 7) => {
    // (only the cells `radius` reaches into, the next ones at most)
    const cx = Math.floor(x / 8), cz = Math.floor(z / 8), reach = radius;
    const ix1 = Math.min(cx + 1, Math.floor((x + reach) / 8)), iz0 = Math.max(cz - 1, Math.floor((z - reach) / 8)), iz1 = Math.min(cz + 1, Math.floor((z + reach) / 8));
    for (let ix = Math.max(cx - 1, Math.floor((x - reach) / 8)); ix <= ix1; ix++) for (let iz = iz0; iz <= iz1; iz++) {
      const list = treeCells.get(ix * 100000 + iz);
      if (list) for (let i = 0; i < list.length; i++) { const dx = list[i].x - x, dz = list[i].z - z; if (dx * dx + dz * dz < radius * radius) return true; }
    }
    return false;
  };
  // Photo-referenced trees and undergrowth around Berghain use the original
  // tree geometry, instancing and LOD. Keep mapped trees in preference to extras.
  for (const tree of BERGHAIN_TREE_SITES) {
    if (nearbyTree(tree.x, tree.z, tree.isShrub ? 1.25 : 5)) continue;
    parkTreeSites.push(tree); indexTree(tree);
  }
  const landmarkTrees = parkTreeSites.length - mappedTreeCount;
  const hash = (x, z, seed) => { const n = Math.sin(x * 12.9898 + z * 78.233 + seed) * 43758.5453; return n - Math.floor(n); };
  // The swissTLM3D wooded areas, filled on a jittered grid (scanline, even-odd over the outer ring and its clearings):
  // Wald densely, Wald offen sparsely, Gehölz (groves) densely, Gebüschwald with low scrub. They replace the OSM woods.
  const WOODS = { forest: { step: 13, scale: [0.7, 1.2] }, open: { step: 24, scale: [0.6, 1.1] }, woody: { step: 11, scale: [0.6, 1.1] }, scrub: { step: 15, scale: [0.18, 0.4] } };
  let tlmWoodland = 0;
  for (const area of TLM_TREES?.areas || []) {
    const spec = WOODS[area.kind];
    if (!spec) continue;
    const rings = area.rings;
    let z0 = Infinity, z1 = -Infinity;
    for (let i = 1; i < rings[0].length; i += 2) { z0 = Math.min(z0, rings[0][i]); z1 = Math.max(z1, rings[0][i]); }
    // (each edge put down in the lines it crosses, not each line held against every edge: a wood has thousands of both)
    const g0 = Math.ceil(z0 / spec.step), g1 = Math.floor(z1 / spec.step), crossed = Array.from({ length: Math.max(0, g1 - g0 + 1) }, () => []);
    for (const ring of rings) for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
      const ax = ring[j], az = ring[j + 1], bx = ring[i], bz = ring[i + 1];
      for (let gz = Math.max(g0, Math.floor(Math.min(az, bz) / spec.step)), end = Math.min(g1, Math.ceil(Math.max(az, bz) / spec.step)); gz <= end; gz++) {
        const zc = gz * spec.step;
        if ((az > zc) !== (bz > zc)) crossed[gz - g0].push(ax + ((zc - az) * (bx - ax)) / (bz - az));
      }
    }
    for (let gz = g0; gz <= g1; gz++) {
      const zc = gz * spec.step, xs = crossed[gz - g0].sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let gx = Math.ceil(xs[k] / spec.step); gx * spec.step <= xs[k + 1]; gx++) {
        const x = gx * spec.step + (hash(gx, gz, 1) - 0.5) * spec.step * 0.7, z = zc + (hash(gx, gz, 2) - 0.5) * spec.step * 0.7;
        if (!plantedAt(x, z) || nearbyTree(x, z, spec.step * 0.45) || !clearSite(x, z, 2) || inSurveyed(x, z) || inCleared(x, z) || inOpening(x, z, 0.8)) continue;
        // spruce ~70 % and larch ~30 % below the stone-pine belt; scrub half shrubs (green alder), half young conifers
        const h = hash(gx, gz, 3), sp = conifer(x, z, hash(gx, gz, 6), 0.28), shrub = area.kind === 'scrub' && h < 0.5;
        const scale = shrub ? 0.6 + h * 0.8 : spec.scale[0] + h * (spec.scale[1] - spec.scale[0]);
        const tree = { x, z, y: 0.09, scale, species: shrub ? TREE.shrub : sp, yaw: h * Math.PI * 2 };
        parkTreeSites.push(tree); indexTree(tree); tlmWoodland++;
      }
    }
  }
  for (const park of TOWN_DATA.parks || []) {
    if (TLM_TREES?.areas?.length) break; // (the swisstopo woods replace the OSM ones)
    if (!['wood', 'forest'].includes(park.kind) && park.name !== 'Viktoriapark') continue;
    const ring = mappedPoints(park.ring), holes = (park.holes || []).map(mappedPoints), bounds = mappedBounds(ring);
    for (let gx = Math.ceil(bounds.minX / 14); gx <= Math.floor(bounds.maxX / 14); gx++) {
      for (let gz = Math.ceil(bounds.minZ / 14); gz <= Math.floor(bounds.maxZ / 14); gz++) {
        const x = gx * 14 + (hash(gx, gz, 1) - 0.5) * 10, z = gz * 14 + (hash(gx, gz, 2) - 0.5) * 10;
        if (!pointInPoly(ring, x, z) || holes.some(h => pointInPoly(h, x, z)) || nearbyTree(x, z) || waterAt(x, z) || inBed(x, z) || inSurveyed(x, z) || inCleared(x, z) || inOpening(x, z, 0.8)) continue;
        if (LANDMARK_EXCLUSIONS.some(b => x > b.minX - 4 && x < b.maxX + 4 && z > b.minZ - 4 && z < b.maxZ + 4)) continue;
        if (nearestRoads(x, z, 20).some(q => q.dist < q.road.w / 2 + 3)) continue;
        const block = blockAt(x, z); if (block && !block.park && !block.sidewalk) continue;
        // Davos's woods: spruce, with larch scattered through them, stone pines towards the treeline
        const h = hash(gx, gz, 3), tree = { x, z, y: 0.09, scale: 0.7 + h * 0.5, species: conifer(x, z, hash(gx, gz, 6), 0.18), yaw: h * Math.PI * 2 };
        parkTreeSites.push(tree); indexTree(tree);
      }
    }
  }
  await buildPause();
  // (under the water 2.5 m down; under a natural bank's pond its shelving bed, js/terrain.js)
  const channelled = (TOWN_DATA.water || []).filter(inChannels);
  const bedOf = (x, z) => {
    // (the lake's own bed, and a little under it: js/davos-lake-view.js lays what falls dry over it)
    if (inLake(x, z)) { const deep = FULL - bedAt(x, z); return groundHeight(x, z) - FULL + deep + 0.2 + Math.min(1.5, deep * 0.4); }
    if (channelled.some(w => inWaterBody(w, x, z))) return 0;
    for (const { w, bank } of banked) {
      const b = bank.box;
      if (x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3] && inWaterBody(w, x, z)) return bedCut(w, bank, x, z, groundHeight(x, z));
    }
    return 2.5;
  };
  const terrainMeshes = buildTerrainMeshes(sidewalkMat, { carve: (x, z) => (waterAt(x, z) ? bedOf(x, z) : 0) });
  for (const mesh of terrainMeshes) {
    if (group.children[0]) mesh.userData.sharesPipelineWith = group.children[0];
    group.add(mesh);
  }
  const st = layers?.stats || {};
  group.userData = { terrain: 'absolute', city: TOWN_DATA.meta.city, source: 'OpenStreetMap, swisstopo swissALTI3D', ...st, mappedTrees: mappedTreeCount, tlmSingle, tlmShrubs, tlmWoodland, landmarkTrees, proceduralWoodlandTrees: parkTreeSites.length - mappedTreeCount - landmarkTrees,
    junctionClippedCurbs: true, junctionClippedSidewalks: true };
  if (layers) console.info(`[sidewalks] ${st.sidewalkSlabs} raised sidewalk pieces, ${st.busMarkings} BUS markings, ${st.crosswalkBars} crosswalk bars, ${st.roundedCorners} rounded corners`);
  // (the mobile profile plants a share of the woods, trees.js: the other sites, ~70 bytes each of 240,000, go now)
  let kept = 0;
  for (const t of parkTreeSites) if (plantedTree(t)) parkTreeSites[kept++] = t;
  parkTreeSites.length = kept;
  scene.add(group);
  return { group, sidewalks, footprints, highwayLanes: [], colliders, terrainMeshes };
}

let packedSites = null; // [x, z, scale] a tree
/** Once everybody has planted from parkTreeSites: 174,000 objects on a phone (~15 MB) become 2 MB, for treeSitesIn */
export function packTreeSites() {
  if (!parkTreeSites) return;
  packedSites = new Float32Array(parkTreeSites.length * 3);
  parkTreeSites.forEach((t, i) => { packedSites[i * 3] = t.x; packedSites[i * 3 + 1] = t.z; packedSites[i * 3 + 2] = t.scale; });
  parkTreeSites = null;
}
/** The trees planted between x0, z0 and x1, z1: [{ x, z, scale }] */
export function treeSitesIn(x0, z0, x1, z1) {
  const inside = (x, z) => x > x0 && x < x1 && z > z0 && z < z1, S = packedSites, out = [];
  if (parkTreeSites) return parkTreeSites.filter((t) => inside(t.x, t.z));
  for (let i = 0; S && i < S.length; i += 3) if (inside(S[i], S[i + 1])) out.push({ x: S[i], z: S[i + 1], scale: S[i + 2] });
  return out;
}

/**
 * Sutherland-Hodgman clip of polygon [{x, z}] to the half-plane nx * x + nz * z >= c.
 */
function clipPolygonHalfPlane(pts, nx, nz, c) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const da = nx * a.x + nz * a.z - c;
    const db = nx * b.x + nz * b.z - c;
    if (da >= 0) out.push(a);
    if ((da >= 0) !== (db >= 0)) {
      const t = da / (da - db);
      out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
    }
  }
  return out;
}

function setPavingStyle(geo, style) {
  const uvAttr = geo.attributes.uv;
  for (let i = 0; i < uvAttr.count; i++) uvAttr.setXY(i, style, 0);
  uvAttr.needsUpdate = true;
  return geo;
}

function buildCityGrid(scene) {
  return buildMappedCityGrid(scene);
}

export {
  buildCityGrid,
  buildGroundLayers,
  cityMaterials,
  parkTreeSites,
  mappedStreetSites,
  lampSitesBeyond
};
