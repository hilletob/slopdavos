import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mx_noise_float, positionWorld, normalWorld, cameraPosition, float, smoothstep, fract, step, vertexColor, attribute, vec2, vec3, mix, texture, uv, fwidth, hash as gpuHash, time, sin, varying, dFdx, dFdy } from 'three/tsl';
import { lateNight, nightGlow } from './building-kit.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { FRAME, lonLatToWorld } from './davos-frame.js';
import { ecefToLv95 } from './swiss-projection.js';
import { groundHeight } from './terrain.js';
import { snowyRoof } from './season.js';
import { FACADES } from './facades-data.js';
import { FACADE, gwrBuilding } from './gwr.js';
import { hintAt, hintKind, hintStoreyHeight } from './facade-hints.js';
import { RURAL_FLAG, isRural, ruralKind, minAreaRect, wantsSaddleRoof, roofParams, saddleRoof, triangleNormal } from './rural-houses.js';
import { FLAT_FLAG, DOOR_FLAG, GARAGE_FLAG, packHeight, packWall, alongWall, townWallColour, townRoofColour, encodeGround, ORIGIN_PACKED, packOrigin, unpackOrigin, bayWidth, doorBayAt, groupWalls, entranceWall, roadIndex } from './town-houses.js';
import { DAVOS_DATA } from './davos-geodata.js';
import { QUALITY } from './quality.js';
import { releaseImageAfterUpload, releaseRenderState } from './gpu-memory.js';
import { orthophotoIndex, orthophotoAt, orthophotoCovers, orthophotoTexture, setOrthophotoUV, updateTerrainDetail } from './swissimage.js';

// swisstopo swissBUILDINGS3D 3.0: every building of Switzerland with its real roof, as 3D Tiles 1.0 (b3dm with Draco
// glTF, georeferenced in WGS84 ECEF). The tiles overlapping the city are stored in data/swissbuildings3d/ (refreshed
// deliberately from 3d.geo.admin.ch by tools/update-swissbuildings3d.mjs); they stream in nearest first and are baked
// into engine coordinates:
//   x = LV95 east - E0, z = N0 - LV95 north, y = height a.s.l. - H0 (js/davos-frame.js).
// Each tile gets an exact local affine map (the Jacobian of the rigorous ECEF -> LV95 transformation at its centre: a
// tile spans ~100 m, so the residual is far below a millimetre). Heights come out above the Bessel ellipsoid; the batch
// table's surveyed roof tops (DACH_MAX, metres a.s.l.) calibrate each tile to orthometric heights without a geoid model.
// Older captures (all of Davos, 2014) carry neither DACH_MAX nor GELAENDEPUNKT: there each building's floor (drawn 3 m
// under the lowest ground around it) is set by the lowest point of our terrain under it instead (median over the tile), and
// every building is then put onto its own base, its floor reaching under the ground (on a slope: the downhill walls).

const INDEX_URL = new URL('../data/swissbuildings3d/index.json', import.meta.url);
const ROOFS_URL = new URL('../data/roofs/index.json', import.meta.url);
// The optional high-resolution roof crops (0.1 m, npm run data:hires; not in git): preferred when present
const HIRES_ROOFS_URL = new URL('../data/hires/roofs/index.json', import.meta.url);
const MAX_PAGES = 4;
// Geoid height over the valley (the bakes' heights above the ellipsoid minus those a.s.l.): the calibration's reference
// until enough tiles are in (measured over all 1041 tiles' buildings, floor against base: 50.64 m, ±0.03 m whatever
// the slope)
// The bodies do not end at the ground but some 3 m under it, whatever the house (4121 roofs of Davos against swissSURFACE3D
// 2020, tools/measure-house-heights.mjs: with their floors on the ground they stood 2.9 m too high; swisstopo's own geoid
// gives 47.5 m here, not the 50.6 m the floors would ask for)
const UNDER_GROUND = 3.1;
const GEOID_OFFSET = 47.54;

// --- b3dm container ----------------------------------------------------------------------------------------------------
export function parseB3dm(buffer) {
  const view = new DataView(buffer);
  const magic = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3));
  if (magic !== 'b3dm') throw new Error(`not a b3dm tile (${magic})`);
  const ftJson = view.getUint32(12, true), ftBin = view.getUint32(16, true);
  const btJson = view.getUint32(20, true), btBin = view.getUint32(24, true);
  const text = (start, length) => (length ? JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, start, length))) : {});
  const featureTable = text(28, ftJson);
  const batchTable = text(28 + ftJson + ftBin, btJson);
  const glbStart = 28 + ftJson + ftBin + btJson + btBin;
  return { featureTable, batchTable, glb: buffer.slice(glbStart, view.getUint32(8, true)) };
}

// --- Tile frame: glTF (y-up, relative to RTC_CENTER) -> engine ------------------------------------------------------------
const Y_UP_TO_Z_UP = new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1);

// Engine coordinates of a WGS84 ECEF point, heights above the Bessel ellipsoid minus H0 (uncalibrated)
function ecefToEngine(x, y, z) {
  const p = ecefToLv95(x, y, z);
  return [p.E - FRAME.E0, p.h - FRAME.H0, FRAME.N0 - p.N];
}

// Affine Matrix4 mapping ECEF offsets from `center` (an [x, y, z] array) to engine coordinates
export function tileMatrix(center) {
  const [cx, cy, cz] = center;
  const o = ecefToEngine(cx, cy, cz);
  const step = 1;
  const cols = [[step, 0, 0], [0, step, 0], [0, 0, step]].map(([dx, dy, dz]) => {
    const a = ecefToEngine(cx + dx, cy + dy, cz + dz), b = ecefToEngine(cx - dx, cy - dy, cz - dz);
    return [(a[0] - b[0]) / (2 * step), (a[1] - b[1]) / (2 * step), (a[2] - b[2]) / (2 * step)];
  });
  return new THREE.Matrix4().set(
    cols[0][0], cols[1][0], cols[2][0], o[0],
    cols[0][1], cols[1][1], cols[2][1], o[1],
    cols[0][2], cols[1][2], cols[2][2], o[2],
    0, 0, 0, 1
  );
}

function hash(n) {
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
const median = (values) => {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  return s[s.length >> 1];
};

// Davos palette: light plaster and larch-wood facades, grey slate and tin roofs, grey flat roofs
const color = new THREE.Color();
function facadeColor(seed, kind, rural = false, size = undefined) {
  const r = hash(seed + 1), s = hash(seed * 7 + 3);
  if (rural) return color.setHSL(0.09 + s * 0.04, 0.04 + s * 0.06, 0.66 + r * 0.14); // whitewash, a little grey
  if (/Kirche|Kapelle/.test(kind)) return color.setHSL(0.09 + s * 0.03, 0.08, 0.58 + r * 0.08);
  // the town's houses (js/town-houses.js): white, broken white, cream, pale ochre, pink, grey, a few stronger ones
  const [cr, cg, cb] = townWallColour(r, s, size);
  return color.setRGB(cr, cg, cb);
}
// A measured facade colour (linear, 0-255), a quarter desaturated and kept to plausible plaster and timber brightness
// (the street images' exposure varies)
function measuredColor(f) {
  const r = f[0] / 255, g = f[1] / 255, b = f[2] / 255, l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const k = Math.min(0.75, Math.max(0.06, l)) / Math.max(l, 1e-4);
  return color.setRGB((l + (r - l) * 0.75) * k, (l + (g - l) * 0.75) * k, (l + (b - l) * 0.75) * k);
}
// A colour read from photographs (sRGB 0-255) in the working space, its brightness kept under `max` (plaster in sun)
function hintColor(c, max) {
  color.setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace);
  const l = 0.2126 * color.r + 0.7152 * color.g + 0.0722 * color.b;
  return l > max ? color.multiplyScalar(max / l) : color;
}
// The hint (js/facade-hints.js) for a surveyed building by its centre
function hintOf(batchTable, b) {
  const w = lonLatToWorld(batchTable.Longitude[b], batchTable.Latitude[b]);
  return hintAt(w.x, w.z);
}
// (copper roofs on old houses only: chalets and churches)
const oldKind = (z) => z % 16 === FACADE.CHALET || z % 16 === FACADE.CHURCH;
// aStyle.y of vertices [from, to): the coordinate along the wall (js/town-houses.js alongWall) from each triangle's exact
// normal. (The shader took it from its flat-shaded normal, the derivatives of the position: noisy by ~1e-4, times the
// world's ~1000 m that shifted the bays by centimetres from one 2×2 pixel block to the next, the windows' and
// shutters' sides frayed into static)
function setAlong(style, positions, from, to) {
  for (let t = from; t < to; t += 3) {
    const [nx, , nz] = triangleNormal(positions, t / 3);
    for (let j = t; j < t + 3; j++) style[j * 4 + 1] = alongWall(positions[j * 3], positions[j * 3 + 2], nx, nz);
  }
}
function roofColor(seed, pitched, rural = false, old = false) {
  const r = hash(seed * 13 + 5), s = hash(seed * 3 + 11);
  // the side valleys' farmhouses and barns (js/rural-houses.js): slate, eternit, stone slabs, grey sheet
  if (rural && pitched) {
    if (r < 0.45) return color.setHSL(0.6, 0.05, 0.085 + s * 0.04); // slate / eternit
    if (r < 0.8) return color.setHSL(0.08, 0.06, 0.11 + s * 0.05); // weathered stone slabs
    return color.setHSL(0.55, 0.07, 0.07 + s * 0.04); // dark sheet
  }
  // the town (js/town-houses.js): grey eternit, dark slate, brown and red tiles, copper on a few old ones; gravel
  const [cr, cg, cb] = townRoofColour(r, s, pitched, old);
  return color.setRGB(cr, cg, cb);
}

// Bakes a decoded tile into one engine-space geometry: position, vertex colour, and the height above the building's
// surveyed ground point (aGround: storey lines and shop windows follow the street, whatever the terrain does).
// Buildings rebuilt by hand (js/detail-houses.js): every building whose surveyed centre (the batch table's Latitude and
// Longitude) lies within r of an exclusion ({ x, z, r }, world) is left out of the baked tiles
const EXCLUSIONS = [];
export function excludeBuildings(list) { EXCLUSIONS.push(...list); }
/** Whether the building whose surveyed centre is (x, z) is left out of the tiles (tools/build-village-houses.mjs asks) */
export const isExcluded = (x, z) => EXCLUSIONS.some((e) => Math.hypot(x - e.x, z - e.z) < e.r);
// Passages carved through the buildings (js/bergbahnen.js: the funiculars' station halls, lined there): boxes
// { x, z (centre), ux, uz (unit, along), hl, hw (half length, half width), y0, y1 } whose inside is cut out of the walls,
// floors and roofs, the triangles clipped at the box's faces
const CARVES = [];
export function carveBuildings(list) {
  for (const c of list) { const r = Math.hypot(c.hl, c.hw); CARVES.push({ ...c, minX: c.x - r, maxX: c.x + r, minZ: c.z - r, maxZ: c.z + r }); }
}
// The part of a convex polygon (vertices: Float64Arrays of the attributes, [x, y, z, ...]) where f >= 0, and where f < 0
function splitPolygon(poly, f) {
  const keep = [], rest = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length], fp = f(p), fq = f(q);
    (fp >= 0 ? keep : rest).push(p);
    if ((fp >= 0) !== (fq >= 0)) {
      const t = fp / (fp - fq), v = new Float64Array(p.length);
      for (let k = 0; k < p.length; k++) v[k] = p[k] + (q[k] - p[k]) * t;
      keep.push(v); rest.push(v);
    }
  }
  return [keep, rest];
}
// Cuts the CARVES out of a baked tile's triangles; `attrs`: [array, itemSize] per vertex attribute, position first.
// Returns the new arrays and count (or null when no triangle was touched)
function carveTriangles(total, attrs) {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  const P = attrs[0][0];
  for (let i = 0; i < total; i++) { const x = P[i * 3], z = P[i * 3 + 2]; if (x < minX) minX = x; if (x > maxX) maxX = x; if (z < minZ) minZ = z; if (z > maxZ) maxZ = z; }
  const boxes = CARVES.filter((c) => c.maxX >= minX && c.minX <= maxX && c.maxZ >= minZ && c.minZ <= maxZ);
  if (!boxes.length) return null;
  const width = attrs.reduce((n, [, size]) => n + size, 0);
  const vertex = (i) => { const v = new Float64Array(width); let o = 0; for (const [a, size] of attrs) { for (let k = 0; k < size; k++) v[o + k] = a[i * size + k]; o += size; } return v; };
  const planes = (c) => [
    (v) => (v[0] - c.x) * c.ux + (v[2] - c.z) * c.uz - c.hl, (v) => -((v[0] - c.x) * c.ux + (v[2] - c.z) * c.uz) - c.hl,
    (v) => (v[0] - c.x) * -c.uz + (v[2] - c.z) * c.ux - c.hw, (v) => -((v[0] - c.x) * -c.uz + (v[2] - c.z) * c.ux) - c.hw,
    (v) => v[1] - c.y1, (v) => c.y0 - v[1]
  ];
  const boxPlanes = boxes.map(planes);
  const out = []; // polygons (or untouched triangles' first index)
  let touched = false;
  for (let t = 0; t < total; t += 3) {
    let polys = null;
    let tx0 = Infinity, tx1 = -Infinity, tz0 = Infinity, tz1 = -Infinity, ty0 = Infinity, ty1 = -Infinity;
    for (let j = t; j < t + 3; j++) { const x = P[j * 3], y = P[j * 3 + 1], z = P[j * 3 + 2]; tx0 = Math.min(tx0, x); tx1 = Math.max(tx1, x); ty0 = Math.min(ty0, y); ty1 = Math.max(ty1, y); tz0 = Math.min(tz0, z); tz1 = Math.max(tz1, z); }
    for (let bi = 0; bi < boxes.length; bi++) {
      const c = boxes[bi], fs = boxPlanes[bi];
      if (tx1 < c.minX || tx0 > c.maxX || tz1 < c.minZ || tz0 > c.maxZ || ty1 < c.y0 || ty0 > c.y1) continue;
      const list = polys || [[vertex(t), vertex(t + 1), vertex(t + 2)]];
      // (quick: wholly outside one face of the box)
      if (list.length === 1 && list[0].length === 3 && fs.some((f) => list[0].every((v) => f(v) >= 0))) continue;
      const next = [];
      for (const poly of list) {
        let rest = poly;
        for (const f of fs) {
          const [keep, inside] = splitPolygon(rest, f);
          if (keep.length >= 3) next.push(keep);
          rest = inside;
          if (rest.length < 3) break;
        }
      }
      polys = next;
      touched = true;
    }
    out.push(polys || t);
  }
  if (!touched) return null;
  let n = 0;
  for (const o of out) if (typeof o === 'number') n += 3; else for (const poly of o) n += (poly.length - 2) * 3;
  const arrays = attrs.map(([a, size]) => new a.constructor(n * size));
  let w = 0;
  const put = (v) => { let o = 0; attrs.forEach(([a, size], k) => { const isInt = !(a instanceof Float32Array || a instanceof Float64Array); for (let j = 0; j < size; j++) arrays[k][w * size + j] = isInt ? Math.round(v[o + j]) : v[o + j]; o += size; }); w++; };
  for (const o of out) {
    if (typeof o === 'number') { for (let j = 0; j < 3; j++) put(vertex(o + j)); continue; }
    for (const poly of o) for (let j = 1; j + 1 < poly.length; j++) { put(poly[0]); put(poly[j]); put(poly[j + 1]); }
  }
  return { total: n, arrays };
}

/** Buildings with the same floor (within 0.1 m) whose outlines' boxes overlap get the lowest base among them (`sockel`, in place) */
export function sharedBase(floor, sockel, positions, batchOf, total, standing = () => true) {
  const box = new Map();
  for (let i = 0; i < total; i++) {
    const b = batchOf[i], x = positions[i * 3], z = positions[i * 3 + 2], e = box.get(b);
    if (!e) box.set(b, [x, x, z, z]);
    else { e[0] = Math.min(e[0], x); e[1] = Math.max(e[1], x); e[2] = Math.min(e[2], z); e[3] = Math.max(e[3], z); }
  }
  const all = [...floor.keys()].filter((b) => standing(b) && sockel.has(b)), own = new Map(sockel);
  for (const b of all) for (const c of all) {
    if (b === c || Math.abs(floor.get(b) - floor.get(c)) > 0.1 || !(own.get(c) < sockel.get(b))) continue;
    const p = box.get(b), q = box.get(c);
    const w = Math.min(p[1], q[1]) - Math.max(p[0], q[0]), d = Math.min(p[3], q[3]) - Math.max(p[2], q[2]);
    // (mostly within the other's box: a neighbour in a row on a slope keeps its own)
    if (w > 0 && d > 0 && w * d > 0.6 * (p[1] - p[0]) * (p[3] - p[2])) sockel.set(b, own.get(c));
  }
}

export function bakeTile(gltf, tile, stats) {
  const { featureTable, batchTable } = tile;
  const rtc = featureTable.RTC_CENTER || [0, 0, 0];
  gltf.scene.updateMatrixWorld(true);
  const meshes = [];
  gltf.scene.traverse((o) => { if (o.isMesh) meshes.push(o); });
  if (!meshes.length) return null;
  // Tile centre in ECEF: RTC_CENTER plus the first mesh's node offset
  const firstNode = new THREE.Vector3().setFromMatrixPosition(meshes[0].matrixWorld).applyMatrix4(Y_UP_TO_Z_UP);
  const center = [rtc[0] + firstNode.x, rtc[1] + firstNode.y, rtc[2] + firstNode.z];
  const toEngine = tileMatrix(center)
    .multiply(new THREE.Matrix4().makeTranslation(rtc[0] - center[0], rtc[1] - center[1], rtc[2] - center[2]))
    .multiply(Y_UP_TO_Z_UP);

  let total = 0;
  for (const m of meshes) total += m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count;
  let positions = new Float32Array(total * 3);
  let batchOf = new Uint32Array(total);
  let normalsY = new Float32Array(total);
  const v = new THREE.Vector3();
  const nrm = new THREE.Vector3();
  let k = 0;
  for (const m of meshes) {
    const g = m.geometry;
    const full = new THREE.Matrix4().multiplyMatrices(toEngine, m.matrixWorld);
    const normalMatrix = new THREE.Matrix3().getNormalMatrix(full);
    const pos = g.attributes.position, nor = g.attributes.normal, bid = g.attributes._batchid;
    const index = g.index;
    const n = index ? index.count : pos.count;
    for (let t = 0; t < n; t++) {
      const i = index ? index.getX(t) : t;
      v.fromBufferAttribute(pos, i).applyMatrix4(full);
      positions[k * 3] = v.x; positions[k * 3 + 1] = v.y; positions[k * 3 + 2] = v.z;
      normalsY[k] = nor ? nrm.fromBufferAttribute(nor, i).applyMatrix3(normalMatrix).normalize().y : 0;
      batchOf[k] = bid ? Math.round(bid.getX(i)) : 0;
      k++;
    }
  }

  // Left out: the excluded buildings, and the buildings already baked from another tile (swisstopo puts a building
  // that crosses a tile border into both tiles; drawn twice, the two copies, each with its own random style, fought
  // over the same pixels)
  const ids = batchTable.UUID || batchTable['gml:id'];
  if ((EXCLUSIONS.length && batchTable.Latitude) || ids) {
    const out = new Set();
    if (EXCLUSIONS.length && batchTable.Latitude) batchTable.Latitude.forEach((lat, b) => {
      const w = lonLatToWorld(batchTable.Longitude[b], lat);
      if (EXCLUSIONS.some((e) => Math.hypot(w.x - e.x, w.z - e.z) < e.r)) out.add(b);
    });
    if (ids) {
      stats.seen ??= new Set();
      ids.forEach((id, b) => { if (stats.seen.has(id)) { out.add(b); stats.duplicates = (stats.duplicates || 0) + 1; } else stats.seen.add(id); });
    }
    if (out.size) {
      // Keep the other buildings' triangles (the vertices come in threes, a triangle each)
      let w = 0;
      for (let t = 0; t < total; t += 3) {
        if (out.has(batchOf[t])) continue;
        for (let j = 0; j < 3; j++) {
          const from = t + j, to = w + j;
          positions[to * 3] = positions[from * 3]; positions[to * 3 + 1] = positions[from * 3 + 1]; positions[to * 3 + 2] = positions[from * 3 + 2];
          batchOf[to] = batchOf[from]; normalsY[to] = normalsY[from];
        }
        w += 3;
      }
      total = w;
      positions = positions.slice(0, total * 3); batchOf = batchOf.slice(0, total); normalsY = normalsY.slice(0, total);
      stats.excluded = (stats.excluded || 0) + out.size; // (exclusions and duplicates)
      if (!total) return null;
    }
  }

  // Left out too: triangles that repeat another one of the tile (the same three corners, to the centimetre, in any
  // order). Terraced houses come with both neighbours' copies of a shared wall, and where it shows (a taller neighbour,
  // a gap in the row) the two copies, styled apart, fought over the pixels: frames and shutters frayed into speckles.
  {
    // (the three corners, to the centimetre, sorted, hashed into numbers: a string key per triangle was most of the
    // tiles' garbage; a hash shared by two triangles is checked corner by corner)
    const seen = new Map(), cur = new Float64Array(9), other = new Float64Array(9);
    const corners = (t, out) => {
      for (let j = 0; j < 3; j++) for (let c = 0; c < 3; c++) out[j * 3 + c] = Math.round(positions[(t + j) * 3 + c] * 50);
      // (sorted: x, then y, then z)
      const less = (a, b) => out[a] < out[b] || (out[a] === out[b] && (out[a + 1] < out[b + 1] || (out[a + 1] === out[b + 1] && out[a + 2] < out[b + 2])));
      const swap = (a, b) => { for (let c = 0; c < 3; c++) { const x = out[a + c]; out[a + c] = out[b + c]; out[b + c] = x; } };
      if (less(3, 0)) swap(0, 3);
      if (less(6, 3)) swap(3, 6);
      if (less(3, 0)) swap(0, 3);
      return out;
    };
    const same = (a, b) => { for (let c = 0; c < 9; c++) if (a[c] !== b[c]) return false; return true; };
    let w = 0;
    for (let t = 0; t < total; t += 3) {
      corners(t, cur);
      let h = 2166136261;
      for (let c = 0; c < 9; c++) h = Math.imul(h ^ (cur[c] | 0), 16777619);
      const kept = seen.get(h);
      let dup = false;
      if (kept !== undefined) {
        if (typeof kept === 'number') dup = same(cur, corners(kept, other));
        else for (const k of kept) if (same(cur, corners(k, other))) { dup = true; break; }
      }
      if (dup) { stats.duplicateTriangles = (stats.duplicateTriangles || 0) + 1; continue; }
      // (the triangle's index once kept: it is moved to w below)
      if (kept === undefined) seen.set(h, w);
      else if (typeof kept === 'number') seen.set(h, [kept, w]);
      else kept.push(w);
      if (w !== t) for (let j = 0; j < 3; j++) {
        const from = t + j, to = w + j;
        positions[to * 3] = positions[from * 3]; positions[to * 3 + 1] = positions[from * 3 + 1]; positions[to * 3 + 2] = positions[from * 3 + 2];
        batchOf[to] = batchOf[from]; normalsY[to] = normalsY[from];
      }
      w += 3;
    }
    if (w < total) { total = w; positions = positions.slice(0, total * 3); batchOf = batchOf.slice(0, total); normalsY = normalsY.slice(0, total); }
  }

  // Vertical calibration: surveyed roof tops against the baked (ellipsoidal) ones
  const roofTop = batchTable.DACH_MAX || [];
  const maxY = new Map();
  for (let i = 0; i < total; i++) maxY.set(batchOf[i], Math.max(maxY.get(batchOf[i]) ?? -Infinity, positions[i * 3 + 1]));
  // Each building's floor (swissBUILDINGS3D draws every building down to a flat floor UNDER_GROUND the lowest
  // point of the terrain around it) and that lowest point on our terrain: the least ground height under the floor's corners and the
  // midpoints of its edges (the base, "Gebäudesockel")
  // (Roofs on posts — carports, canopies, a covered footbridge — have no walls down to their floor: left as they are)
  const standing = (b) => !/^(Offenes Gebaeude|Flugdach|Verbindungsbr|Unterirdisch)/.test(batchTable.OBJEKTART?.[b] || '');
  const floor = new Map(), sockel = new Map();
  for (let i = 0; i < total; i++) { const b = batchOf[i], y = positions[i * 3 + 1]; if (!(floor.get(b) <= y)) floor.set(b, y); }
  const atFloor = (i) => positions[i * 3 + 1] < floor.get(batchOf[i]) + 0.05;
  const sample = (b, x, z) => { const h = groundHeight(x, z); if (!(sockel.get(b) <= h)) sockel.set(b, h); };
  for (let t = 0; t < total; t += 3) {
    for (let j = 0; j < 3; j++) {
      const i = t + j, n = t + (j + 1) % 3;
      if (!atFloor(i)) continue;
      sample(batchOf[i], positions[i * 3], positions[i * 3 + 2]);
      if (atFloor(n)) sample(batchOf[i], (positions[i * 3] + positions[n * 3]) / 2, (positions[i * 3 + 2] + positions[n * 3 + 2]) / 2);
    }
  }
  // (Parts of one complex are drawn down to the same floor. One that touches the ground only on the uphill side, the rest
  // of it standing on its neighbour's roof, takes the neighbour's base: put onto its own it rose 3 m off that roof.)
  sharedBase(floor, sockel, positions, batchOf, total, standing);
  const diffs = [];
  for (const [b, y] of maxY) if (Number.isFinite(roofTop[b])) diffs.push(roofTop[b] - FRAME.H0 - y);
  if (!diffs.length) {
    // No surveyed roofs (all of Davos): each building's floor UNDER_GROUND its base. (Not the ground under its lowest vertex:
    // a flat floor's lowest vertex is any of its corners, half of them uphill — on a slope the tile came out metres
    // too high, its buildings floating.) The offset is the geoid's, the same to a few decimetres over the valley
    // (47.5 m on our terrain): a tile of a few buildings, or one far off the tiles loaded so far, takes the reference
    for (const [b, y] of floor) if (standing(b)) diffs.push(sockel.get(b) - UNDER_GROUND - y);
    const global = median(stats.offsets), guess = median(diffs);
    const reference = stats.offsets.length >= 8 ? global : GEOID_OFFSET;
    if (diffs.length < 3 || Math.abs(guess - reference) > 1.5) diffs.length = 0;
  }
  const local = median(diffs);
  if (local != null) stats.offsets.push(local);
  const dy = local ?? (stats.offsets.length >= 8 ? median(stats.offsets) : GEOID_OFFSET);
  // Each building onto its base: one sunk into the ground (where our 8 m terrain lies higher than the survey's) rises
  // to it, up to 3 m; and its floor reaches 0.5 m under the ground everywhere, so that on a slope the downhill walls
  // run into the ground instead of ending in the air (the floor sinks, the uphill walls stay where they are). Not
  // under what stands well clear of the ground (more than 6 m: the parts standing on another building's roof)
  const lift = new Map(), sink = new Map();
  for (const [b, y] of floor) {
    if (!standing(b)) { lift.set(b, 0); continue; }
    const gap = y + dy + UNDER_GROUND - sockel.get(b);
    const up = gap < -0.3 ? Math.min(-gap - 0.3, 3) : 0;
    lift.set(b, up);
    if (gap + up <= 6) sink.set(b, Math.min(y + dy + up, sockel.get(b) - 0.5));
    else stats.aloft = (stats.aloft || 0) + 1;
  }

  const ground = batchTable.GELAENDEPUNKT || [];
  const kinds = batchTable.OBJEKTART || [];
  const egids = batchTable.EGID || [];
  let colors = new Uint8Array(total * 4);
  let above = new Float32Array(total);
  let style = new Float32Array(total * 4);
  // Facades measured in street-level images (js/facades-data.js, Mapillary): per building its colour and timber share,
  // keyed by its surveyed centre; trusted from 25% confidence
  const measured = new Map();
  (batchTable.Latitude || []).forEach((lat, b) => {
    const f = FACADES.buildings[`${lat.toFixed(6)},${batchTable.Longitude[b].toFixed(6)}`];
    if (f && f[4] >= 25) measured.set(b, f);
  });
  // Each building's foot (the ground over its floor, or its surveyed ground point) and height: storeys count from the foot
  const foot = new Map(), top = new Map();
  for (let i = 0; i < total; i++) {
    const b = batchOf[i], y = positions[i * 3 + 1] + dy + lift.get(b);
    if (!(foot.get(b) <= y)) foot.set(b, y);
    if (!(top.get(b) >= y)) top.set(b, y);
  }
  for (const [b, y] of foot) if (standing(b) && top.get(b) - y > UNDER_GROUND + 1.5) foot.set(b, y + UNDER_GROUND);
  // Each building's facade (js/gwr.js): its random number r, its kind from the building register (GWR: use, storeys,
  // year; the entry nearest its surveyed centre) and storey height (0: the kind's default). The street-level images
  // come first: a mostly timber facade is a chalet (forced: r = -1), a plastered one never (its style number kept clear
  // of them, a register chalet becomes a town house)
  // Each building's roof seen from above (m²: flat, pitched) and its centre, for the side valleys' look
  // (js/rural-houses.js): the share of the houses that take it grows from the edge of the town outwards
  const plan = new Map();
  for (let t = 0; t < total; t += 3) {
    const b = batchOf[t];
    let e = plan.get(b);
    if (!e) plan.set(b, (e = { flat: 0, pitched: 0, x: 0, z: 0, n: 0 }));
    for (let j = 0; j < 3; j++) { e.x += positions[(t + j) * 3]; e.z += positions[(t + j) * 3 + 2]; }
    e.n += 3;
    if (normalsY[t] <= 0.35) continue;
    const ax = positions[t * 3 + 3] - positions[t * 3], az = positions[t * 3 + 5] - positions[t * 3 + 2];
    const bx = positions[t * 3 + 6] - positions[t * 3], bz = positions[t * 3 + 8] - positions[t * 3 + 2];
    const a = Math.abs(ax * bz - az * bx) / 2;
    if (normalsY[t] >= 0.97) e.flat += a; else e.pitched += a;
  }
  const rural = new Set();
  const facadeOf = new Map(), hinted = new Map();
  for (const b of foot.keys()) {
    const seed = (egids[b] || 0) * 31 + b + (tile.seed || 0);
    const f = measured.get(b), height = top.get(b) - foot.get(b);
    let r = hash(seed * 17 + 9);
    let kind = FACADE.UNKNOWN, storeyH = 0;
    if (batchTable.Latitude) {
      const w = lonLatToWorld(batchTable.Longitude[b], batchTable.Latitude[b]);
      ({ kind, storeyH } = gwrBuilding(w.x, w.z, hash(seed * 7 + 3), height));
      if (kind !== FACADE.UNKNOWN) stats.gwr = (stats.gwr || 0) + 1;
    }
    if (f) {
      r = f[3] >= 45 ? -1 : f[3] < 20 && r < 0.5 ? r + 0.5 : r;
      if (f[3] >= 45 && kind !== FACADE.BARN && kind !== FACADE.CHURCH) kind = FACADE.CHALET;
      if (f[3] < 20 && kind === FACADE.CHALET) kind = FACADE.TOWNHOUSE;
      if (f[3] < 20 && kind === FACADE.BARN) kind = FACADE.SHED;
    }
    // A look read from street photographs (js/facade-hints.js) comes before both: its kind, its timber, its storeys
    const h = batchTable.Latitude ? hintOf(batchTable, b) : null;
    if (h) {
      hinted.set(b, h);
      kind = hintKind(h);
      r = kind === FACADE.CHALET ? -1 : r < 0.5 && h.timber < 20 ? r + 0.5 : r;
      storeyH = hintStoreyHeight(h, height) || storeyH;
      stats.hinted = (stats.hinted || 0) + 1;
    }
    // The side valleys (js/rural-houses.js): farmhouses, barns and stables in the Walser look (the flag on the kind)
    const p = plan.get(b);
    if (p && standing(b) && isRural(p.x / p.n, p.z / p.n, hash(seed * 29 + 1))) {
      rural.add(b);
      kind = ruralKind(kind, height, p.flat + p.pitched, hash(seed * 41 + 7), { plastered: !!f && f[3] < 20, hinted: !!h });
    }
    // (a mostly flat roof: in town its walls end in a parapet line, js/town-houses.js)
    const flatRoof = p && p.flat > 0.6 * (p.flat + p.pitched) ? FLAT_FLAG : 0;
    facadeOf.set(b, [r, height, (rural.has(b) ? kind + RURAL_FLAG : kind) + flatRoof, storeyH]);
    if (p) p.area = p.flat + p.pitched;
  }
  stats.rural = (stats.rural || 0) + rural.size;
  let minY = Infinity;
  const wallColour = new Map(); // (the rural houses' plaster, for their gables)
  for (let i = 0; i < total; i++) {
    const b = batchOf[i];
    const y = atFloor(i) && sink.has(b) ? sink.get(b) : positions[i * 3 + 1] + dy + lift.get(b);
    positions[i * 3 + 1] = y;
    minY = Math.min(minY, y);
    const base = Number.isFinite(ground[b]) ? ground[b] - FRAME.H0 : foot.get(b);
    above[i] = y - base;
    const seed = (egids[b] || 0) * 31 + b + (tile.seed || 0);
    const f = measured.get(b);
    // per vertex: the house's random number, the coordinate along its wall (set below), its kind and flags, its height
    // and storey height packed (js/town-houses.js)
    const fs = facadeOf.get(b);
    style[i * 4] = fs[0]; style[i * 4 + 2] = fs[2]; style[i * 4 + 3] = packHeight(fs[1], fs[3]);
    const roof = normalsY[i] > 0.35;
    const h = hinted.get(b);
    const c = roof ? (h?.roof && (normalsY[i] < 0.97 || h.roofKind === 'flat') ? hintColor(h.roof, 0.5) : roofColor(seed, normalsY[i] < 0.97, rural.has(b), oldKind(fs[2])))
      : h ? hintColor(h.wall, 0.65) : f ? measuredColor(f) : facadeColor(seed, kinds[b] || '', rural.has(b), { height: fs[1], area: plan.get(b)?.area });
    colors[i * 4] = c.r * 255; colors[i * 4 + 1] = c.g * 255; colors[i * 4 + 2] = c.b * 255; colors[i * 4 + 3] = roof ? 255 : 0;
    if (!roof && rural.has(b) && !wallColour.has(b)) wallColour.set(b, [colors[i * 4], colors[i * 4 + 1], colors[i * 4 + 2]]);
  }
  setAlong(style, positions, 0, total);
  {
    const t0 = performance.now();
    townWalls({ total, positions, normalsY, batchOf, rural, style, colors, plan, seedOf: (b) => (egids[b] || 0) * 31 + b + (tile.seed || 0),
      baseOf: (b) => (Number.isFinite(ground[b]) ? ground[b] - FRAME.H0 : foot.get(b)), stats });
    stats.townMs = (stats.townMs || 0) + performance.now() - t0;
  }
  // The passages carved through (the funiculars' station halls)
  if (CARVES.length) {
    const cut = carveTriangles(total, [[positions, 3], [colors, 4], [above, 1], [style, 4], [batchOf, 1], [normalsY, 1]]);
    if (cut) {
      ({ total } = cut);
      [positions, colors, above, style, batchOf, normalsY] = cut.arrays;
      stats.carved = (stats.carved || 0) + 1;
      if (!total) return null;
    }
  }
  // The side valleys' small flat-roofed houses and barns: a low saddle roof each (js/rural-houses.js), grey, in the
  // tile's own mesh (no draw call more). Their roofs and the side valleys' surveyed pitched ones keep the roof colour
  // (slate, eternit, stone slabs, sheet), not the orthophoto: draped on the farmhouses' low roofs, its light grey and
  // its snow read as white boxes from the slopes
  let addedRoofs = null;
  if (rural.size) {
    addedRoofs = [];
    for (let i = 0; i < total; i++) if (normalsY[i] > 0.35 && normalsY[i] < 0.97 && rural.has(batchOf[i])) addedRoofs.push(i);
    const t0 = performance.now();
    const extra = addSaddleRoofs({ total, positions, normalsY, batchOf, rural, facadeOf, foot, ground, top, wallColour, seedOf: (b) => (egids[b] || 0) * 31 + b + (tile.seed || 0), stats });
    if (extra) {
      const n = total + extra.count;
      const grow = (a, size) => { const g = new a.constructor(n * size); g.set(a.subarray(0, total * size)); return g; };
      positions = grow(positions, 3); colors = grow(colors, 4); above = grow(above, 1); style = grow(style, 4);
      batchOf = grow(batchOf, 1); normalsY = grow(normalsY, 1);
      positions.set(extra.positions, total * 3); colors.set(extra.colors, total * 4); above.set(extra.above, total); style.set(extra.style, total * 4);
      batchOf.set(extra.batch, total); normalsY.set(extra.normalsY, total);
      for (let i = 0; i < extra.count; i++) if (extra.colors[i * 4 + 3] === 255) addedRoofs.push(total + i);
      total = n;
    }
    stats.ruralMs = (stats.ruralMs || 0) + performance.now() - t0;
  }
  stats.triangles = (stats.triangles || 0) + total / 3;
  // The roofs of the buildings whose patch of orthophoto shows ground (data/roofs/index.json `ground`, tools/roof-ground.py:
  // newer than the photo, or missed by it) keep the roof colour: drapeRoofs and setRoofAtlasUV leave them out. Not a
  // roof within 2.5 m of the ground (an underground garage under its lawn: the photo is right there).
  let groundRoofs = null;
  if (tile.ground?.length) {
    const flagged = new Set(tile.ground), rise = new Map(), list = [];
    for (let i = 0; i < total; i++) if (flagged.has(batchOf[i]) && !(rise.get(batchOf[i]) >= above[i])) rise.set(batchOf[i], above[i]);
    for (let i = 0; i < total; i++) if (normalsY[i] > 0.35 && rise.get(batchOf[i]) > 2.5) list.push(i);
    if (list.length) groundRoofs = Uint32Array.from(list);
  }
  if (addedRoofs?.length) groundRoofs = groundRoofs ? Uint32Array.from([...groundRoofs, ...addedRoofs]) : Uint32Array.from(addedRoofs);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 4, true));
  geometry.setAttribute('aGround', new THREE.BufferAttribute(above, 1));
  // per building and wall: see createMaterial (js/town-houses.js packWall, packOrigin, packHeight)
  geometry.setAttribute('aStyle', new THREE.BufferAttribute(style, 4));
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();
  geometry.userData = { buildings: maxY.size, calibration: dy, minY };
  if (groundRoofs) geometry.userData.groundRoofs = groundRoofs;
  return geometry;
}

// The town's walls (js/town-houses.js): per house its wall triangles grouped into planes; on each the coordinate along it
// from its corner (aStyle.y: the shader centres whole bays on the wall and keeps its corners closed), its length (aStyle.z,
// packWall); the entrance (DOOR_FLAG and its bay) on the wall facing the nearest road, the garages (GARAGE_FLAG) on the
// downhill wall of a house on a slope; and under every wall vertex the local ground, relative to the house's base (the
// alpha of its colour, encodeGround: the shader's plinth follows the ground, windows run down to it)
let roads = null;
function townWalls({ total, positions, normalsY, batchOf, rural, style, colors, plan, seedOf, baseOf, stats }) {
  roads ??= roadIndex(DAVOS_DATA.roads || []);
  const byHouse = new Map(), houseTris = new Map();
  for (let t = 0; t < total; t += 3) {
    const b = batchOf[t];
    if (rural.has(b)) continue;
    let all = houseTris.get(b);
    if (!all) houseTris.set(b, (all = []));
    all.push(t);
    if (colors[t * 4 + 3] === 255 || normalsY[t] > 0.35) continue;
    const [nx, , nz] = triangleNormal(positions, t / 3), h = Math.hypot(nx, nz);
    if (h < 0.7) continue;
    const cx = (positions[t * 3] + positions[t * 3 + 3] + positions[t * 3 + 6]) / 3, cz = (positions[t * 3 + 2] + positions[t * 3 + 5] + positions[t * 3 + 8]) / 3;
    let list = byHouse.get(b);
    if (!list) byHouse.set(b, (list = []));
    list.push({ t, nx: nx / h, nz: nz / h, d: (cx * nx + cz * nz) / h });
  }
  const cache = new Map();
  const groundAt = (x, z) => {
    const k = (Math.round(x * 5) + 2e5) * 4e5 + Math.round(z * 5) + 2e5;
    let g = cache.get(k);
    if (g === undefined) cache.set(k, (g = groundHeight(x, z)));
    return g;
  };
  for (const [b, tris] of byHouse) {
    const base = baseOf(b), kindFlags = style[tris[0].t * 4 + 2];
    // (r as the shader reads it back, packOrigin: the bays' width the same here and there)
    const r = unpackOrigin(packOrigin(style[tris[0].t * 4], 0)).r, w = bayWidth(Math.fround(r));
    const { of, planes } = groupWalls(tris);
    for (const p of planes) { p.a0 = Infinity; p.a1 = -Infinity; p.x = 0; p.z = 0; p.g = 0; p.n = 0; }
    tris.forEach((tr, i) => {
      const p = planes[of[i]];
      for (let j = tr.t; j < tr.t + 3; j++) {
        const x = positions[j * 3], z = positions[j * 3 + 2], a = alongWall(x, z, p.nx, p.nz);
        if (a < p.a0) p.a0 = a;
        if (a > p.a1) p.a1 = a;
        const g = groundAt(x, z) - base;
        colors[j * 4 + 3] = encodeGround(g);
        p.x += x; p.z += z; p.g += g; p.n++;
      }
    });
    for (const p of planes) { p.length = p.a1 - p.a0; p.x /= p.n; p.z /= p.n; p.g /= p.n; }
    // The entrance: on the wall facing the nearest road (none without a road within 80 m)
    const e = plan.get(b), road = e ? roads(e.x / e.n, e.z / e.n) : null;
    const door = road ? entranceWall(planes, road[0], road[1]) : -1;
    if (door >= 0) {
      const p = planes[door];
      p.door = doorBayAt(alongWall(road[0], road[1], p.nx, p.nz) - p.a0, p.length, w);
      stats.entrances = (stats.entrances || 0) + 1;
    }
    // A row of garages: the downhill wall of a house standing on a slope (its walls' ground 2.4 m apart or more)
    let low = -1, high = -Infinity;
    planes.forEach((p, i) => {
      if (p.length < 2.5) return;
      if (p.g > high) high = p.g;
      if (p.length >= 5 && (low < 0 || p.g < planes[low].g)) low = i;
    });
    // The storeys count from the ground at the entrance (else the highest wall's): the ground floor's windows stand on
    // the street, the floors below it show down the slope
    const origin = door >= 0 ? planes[door].g : Number.isFinite(high) ? high : 0;
    const x = packOrigin(style[tris[0].t * 4], origin);
    if (low >= 0 && high - planes[low].g >= 2.4 && hash(seedOf(b) * 53 + 3) < 0.6) {
      planes[low].garage = true;
      stats.garages = (stats.garages || 0) + 1;
    }
    tris.forEach((tr, i) => {
      const p = planes[of[i]];
      const z = packWall(kindFlags + (p.door !== undefined ? DOOR_FLAG : 0) + (p.garage ? GARAGE_FLAG : 0), p.length, p.door || 0);
      for (let j = tr.t; j < tr.t + 3; j++) {
        style[j * 4 + 1] = alongWall(positions[j * 3], positions[j * 3 + 2], p.nx, p.nz) - p.a0;
        style[j * 4 + 2] = z;
      }
    });
    // (every triangle of the house, roofs too: one r and origin)
    for (const t of houseTris.get(b)) for (let j = t; j < t + 3; j++) style[j * 4] = x;
  }
}

// The saddle roofs of a tile's rural flat-roofed houses (js/rural-houses.js wantsSaddleRoof): per building its flat
// roof's corners (from above) give the rectangle, its top the eaves' height. Returns the added vertices' attributes
// (three per triangle: positions, colours, aGround, aStyle, batch, normal y) or null
function addSaddleRoofs({ total, positions, normalsY, batchOf, rural, facadeOf, foot, ground, top, wallColour, seedOf, stats }) {
  // (the flat roof's top level: a lower flat part — an annex, a terrace — stays as it is)
  const flat = new Map();
  for (let t = 0; t < total; t += 3) {
    const b = batchOf[t];
    if (!rural.has(b) || normalsY[t] < 0.97) continue;
    let e = flat.get(b);
    if (!e) flat.set(b, (e = { tris: [], pts: [], area: 0, lower: 0, y0: Infinity, y1: -Infinity }));
    e.tris.push(t);
    for (let j = 0; j < 3; j++) if (positions[(t + j) * 3 + 1] > e.y1) e.y1 = positions[(t + j) * 3 + 1];
  }
  for (const e of flat.values()) {
    for (const t of e.tris) {
      const ax = positions[t * 3 + 3] - positions[t * 3], az = positions[t * 3 + 5] - positions[t * 3 + 2];
      const bx = positions[t * 3 + 6] - positions[t * 3], bz = positions[t * 3 + 8] - positions[t * 3 + 2];
      const a = Math.abs(ax * bz - az * bx) / 2;
      let low = Infinity;
      for (let j = 0; j < 3; j++) low = Math.min(low, positions[(t + j) * 3 + 1]);
      if (low < e.y1 - 0.6) { e.lower += a; continue; }
      e.area += a;
      if (low < e.y0) e.y0 = low;
      for (let j = 0; j < 3; j++) e.pts.push([positions[(t + j) * 3], positions[(t + j) * 3 + 2]]);
    }
  }
  // (a building's pitched roof area, from above)
  const pitched = new Map();
  for (let t = 0; t < total; t += 3) {
    const b = batchOf[t];
    if (!flat.has(b) || normalsY[t] <= 0.35 || normalsY[t] >= 0.97) continue;
    const ax = positions[t * 3 + 3] - positions[t * 3], az = positions[t * 3 + 5] - positions[t * 3 + 2];
    const bx = positions[t * 3 + 6] - positions[t * 3], bz = positions[t * 3 + 8] - positions[t * 3 + 2];
    pitched.set(b, (pitched.get(b) || 0) + Math.abs(ax * bz - az * bx) / 2);
  }
  const parts = [];
  let count = 0;
  for (const [b, e] of flat) {
    const style = facadeOf.get(b), height = style[1];
    const rect = minAreaRect(e.pts);
    const want = wantsSaddleRoof({ rect, flatArea: e.area, pitchedArea: pitched.get(b) || 0, flatSpread: e.lower > e.area ? 9 : e.y1 - e.y0, height, topGap: top.get(b) - e.y1 });
    if (!want) {
      const pa = pitched.get(b) || 0, why = !rect ? 'rect' : rect.hw < 1.6 || rect.hl > 30 ? 'size' : e.area < 18 || e.area > 400 ? 'area' : height > 14 || height < 2.5 ? 'height' : pa > 0.15 * (e.area + pa) ? 'pitched' : e.y1 - e.y0 > 0.6 ? 'spread' : top.get(b) - e.y1 > 0.4 ? 'top' : 'fill';
      (stats.saddleSkip ??= {})[why] = (stats.saddleSkip[why] || 0) + 1;
      continue;
    }
    const seed = seedOf(b), roof = saddleRoof(rect, e.y1 + 0.02, roofParams(rect, hash(seed * 53 + 17)));
    parts.push({ b, roof, style, seed });
    count += roof.positions.length / 3;
  }
  if (!count) return null;
  const out = { count, positions: new Float32Array(count * 3), colors: new Uint8Array(count * 4), above: new Float32Array(count), style: new Float32Array(count * 4), batch: new Uint32Array(count), normalsY: new Float32Array(count) };
  let v = 0;
  for (const { b, roof, style, seed } of parts) {
    const base = Number.isFinite(ground[b]) ? ground[b] - FRAME.H0 : foot.get(b);
    const slate = roofColor(seed, true, true), sr = slate.r * 255, sg = slate.g * 255, sb = slate.b * 255;
    const wall = wallColour.get(b) || [200, 196, 188];
    for (let t = 0; t < roof.part.length; t++) {
      const p = roof.part[t];
      const o = t * 9;
      for (let j = 0; j < 3; j++, v++) {
        out.positions.set(roof.positions.subarray(o + j * 3, o + j * 3 + 3), v * 3);
        out.above[v] = roof.positions[o + j * 3 + 1] - base;
        out.style[v * 4] = style[0]; out.style[v * 4 + 2] = style[2]; out.style[v * 4 + 3] = packHeight(style[1], style[3]);
        out.batch[v] = b;
        out.normalsY[v] = p === 0 ? 0.9 : p === 1 ? -0.9 : 0;
        // slab top: the roof's grey; its underside and edges: dark weathered boards; the gables: the house's wall
        const c = p === 0 ? [sr, sg, sb] : p === 1 ? [46, 30, 20] : wall;
        out.colors[v * 4] = c[0]; out.colors[v * 4 + 1] = c[1]; out.colors[v * 4 + 2] = c[2]; out.colors[v * 4 + 3] = p <= 1 ? 255 : 0;
      }
    }
  }
  setAlong(out.style, out.positions, 0, count);
  stats.saddleRoofs = (stats.saddleRoofs || 0) + parts.length;
  stats.saddleTriangles = (stats.saddleTriangles || 0) + count / 3;
  return out;
}

// Davos facades and roofs, procedural (no photographs of the facades exist): per building (aStyle: a random number, its
// height, its facade kind from the building register and storey height — js/gwr.js) one of these types —
//  - chalets (low houses): a stone plinth, plaster below and larch boarding above, small windows with green or ox-red
//    shutters;
//  - hotels and sanatoria (tall, south fronts): rows of wide balcony doors behind wooden balcony bands, the loggias'
//    shade under the slab above;
//  - town houses and blocks: plastered, windows in white frames, shutters on some, shop fronts on the ground floor
//    (register: only where it records shops, restaurants or mixed use);
//  - offices, schools, industry (register): wide windows in grey frames on every floor, no shutters;
//  - churches (register): tall narrow windows; farm buildings: timber boarding without windows; garages and sheds:
//    plain walls.
// Without a register entry the type follows the random number and the height (low: chalets, tall: hotels).
// Storeys and bays come from the height above the building's foot (aGround) and the position along the wall. Roofs:
// the orthophoto (`roofMap`, uv from above) or the roof colour, with slate courses across the fall line on pitched
// roofs and gravel on flat ones. The fine detail fades out with distance (no shimmer), and snow lies in winter.
// `sharp`: the pages of the tile's roof atlas (data/roofs/, 0.125 m), sampled at aRoof (u, v, page + 1; 0 off the
// atlas), blended over the orthophoto near the camera
// Both images are the drawn mesh's own (userData.orthoMap, userData.roofPages, read per object): one material serves
// every tile with the same number of atlas pages (sharedMaterial). A material per image or tile built its large node
// graph once each, ~1 MB of JavaScript apiece, ~250 materials over the city.
// Each texture node starts out on its own grey stand-in (the shader is built with it), filtered as the images are:
// three.js builds the shader from the texture a node holds at that moment. With one shared stand-in, the nodes merged
// into one binding (TextureNode.getUniformHash: the texture's uuid), so the orthophoto and the atlas pages were one
// sampler, set per object by whichever read came last. And the old stand-in's nearest filter made the shader fetch
// texels (textureLoad) instead of sampling, at the size of the first node's image (WGSLNodeBuilder caches
// textureDimensions per texture, i.e. per stand-in): the crop was read at the orthophoto's size, clamped to its edge —
// lawns, a stretched corner of the atlas or its grey background on the roofs — and unfiltered.
function placeholder() {
  const t = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
  t.colorSpace = THREE.SRGBColorSpace; // (the shader's colour decoding follows the texture it was built with)
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
const objectTexture = (read, uvNode) => {
  const stand = placeholder();
  return texture(stand, uvNode).onObjectUpdate(({ object }) => read(object.userData) || stand);
};
const sharedMaterials = new Map();
function sharedMaterial(roof, pages = 0) {
  const key = `${roof ? 1 : 0}/${pages}`;
  if (!sharedMaterials.has(key)) sharedMaterials.set(key, createMaterial(roof, pages));
  return sharedMaterials.get(key);
}
function createMaterial(roofMap = false, sharp = 0) {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0, flatShading: true });
  // (the phone, js/quality.js simpleMaterials: the town's finest parts — pickets, sash bars, curtains — left out)
  const lean = !!QUALITY.simpleMaterials;
  const aboveBase = attribute('aGround', 'float');
  // aStyle (js/town-houses.js): x the house's random number (a town house's packed with its storeys' origin, packOrigin),
  // y the coordinate along its wall (baked per triangle; on a town wall from its corner), z its facade kind (js/gwr.js)
  // with the flags (RURAL_FLAG: the side valleys' look, js/rural-houses.js; FLAT_FLAG: a flat roof; DOOR_FLAG,
  // GARAGE_FLAG) and the wall's length and entrance bay (packWall), w its height (to 0.1 m) and storey height packed.
  // The colour's alpha: 255 on roofs, on town walls the local ground (encodeGround)
  // (x, z, w constant over a triangle and read unblended: z packs integers up to 2^24, js/town-houses.js packWall)
  const stAttr = attribute('aStyle', 'vec4');
  const st = varying(stAttr, 'vStyleFlat').setInterpolation('flat'), along = varying(stAttr.y, 'vAlong');
  // (x: a town house's r and its storeys' origin packed, js/town-houses.js packOrigin; the side valleys' plain r)
  const packedX = step(ORIGIN_PACKED - 5, st.x), xi = st.x.sub(ORIGIN_PACKED), oq = xi.div(1024).floor();
  const r = mix(st.x, xi.sub(oq.mul(1024)).div(512).sub(1), packedX), origin = oq.mul(0.1).sub(10).mul(packedX);
  const above = aboveBase.sub(origin); // (the height over the storeys' origin: the base, or a town house's entrance)
  const zHi = st.z.div(256).floor(), kf = st.z.sub(zHi.mul(256));
  const wallLen = zHi.sub(zHi.div(1024).floor().mul(1024)).div(2), doorBayI = zHi.div(1024).floor();
  const garageWall = step(GARAGE_FLAG - 0.5, kf), kf1 = kf.sub(garageWall.mul(GARAGE_FLAG));
  const doorWall = step(DOOR_FLAG - 0.5, kf1), kf2 = kf1.sub(doorWall.mul(DOOR_FLAG));
  const flatRoof = step(FLAT_FLAG - 0.5, kf2), zk = kf2.sub(flatRoof.mul(FLAT_FLAG));
  const rural = step(RURAL_FLAG - 0.5, zk), kind = zk.sub(rural.mul(RURAL_FLAG)), town = float(1).sub(rural);
  const hq = st.w.div(8).floor(), height = hq.div(10), storeyGwr = st.w.sub(hq.mul(8));
  const is = (k) => step(kind.sub(k).abs(), 0.5); // (one facade kind of js/gwr.js)
  const known = step(0.5, kind); // a register entry decides the type
  const plain = is(FACADE.PLAIN), church = is(FACADE.CHURCH), barn = is(FACADE.BARN), shed = is(FACADE.SHED);
  const windowed = float(1).sub(barn).sub(shed);
  // (alpha: 255 on the roofs; on the town's walls the local ground under them, js/town-houses.js encodeGround)
  const roof = step(0.998, vertexColor().a);
  const groundHere = vertexColor().a.mul(255).sub(127).mul(0.1).sub(origin);
  const n = normalWorld;
  const wall = step(n.y.abs(), 0.35).mul(float(1).sub(roof));
  const dist = positionWorld.distance(cameraPosition);
  const near = smoothstep(220, 60, dist); // detail fades with distance
  const r2 = fract(r.mul(7.31)), r3 = fract(r.mul(13.7));
  // (r < -0.5: a measured timber facade, a chalet at any height — js/facades-data.js; it comes before the register)
  const chalet = mix(step(height, 11).mul(step(r, 0.5)), is(FACADE.CHALET), known).max(step(r, -0.5)).mul(float(1).sub(barn).sub(church));
  const hotel = mix(step(13, height).mul(step(r, 0.55)), is(FACADE.HOTEL), known).mul(float(1).sub(chalet));
  const south = smoothstep(0.35, 0.6, n.z); // facing south (+z)
  const townHouse = town.mul(float(1).sub(chalet)); // (the town's plastered houses: its own shutters, glass, balconies)

  // Facade grid: bays along the wall, storeys up from the foot
  // (the register's storey count sets the storey height where it has one)
  const bayW = mix(float(2.7), float(3.4), r2), storeyH = mix(mix(float(2.95), float(2.6), chalet), storeyGwr, step(0.5, storeyGwr));
  // (a measured town wall, js/town-houses.js bayLayout: whole bays centred on it, the margins at its corners left closed)
  const measured = step(0.25, wallLen);
  const bayCount = wallLen.div(bayW).floor().max(1);
  const margin = wallLen.sub(bayCount.mul(bayW)).mul(0.5).mul(measured);
  const ua = along.sub(margin).div(bayW), bayI = ua.floor();
  const inBays = mix(float(1), step(-0.5, bayI).mul(step(bayI, bayCount.sub(0.5))), measured);
  const u = fract(ua), v = fract(above.div(storeyH)), storey = above.div(storeyH).floor();
  // A soft-edged rectangle [u0, u1] x [v0, v1] of the bay (bounds may be nodes)
  // Edges at least ~1.5 px soft (fwidth), so that frames, shutters and panes don't break into speckles at a distance
  const fu = fwidth(u).mul(1.5), fv = fwidth(v).mul(1.5);
  const box = (u0, u1, v0, v1, f = 0.02) => {
    [u0, u1, v0, v1] = [u0, u1, v0, v1].map((e) => (typeof e === 'number' ? float(e) : e));
    const eu = fu.max(f), ev = fv.max(f);
    return smoothstep(u0, u0.add(eu), u).mul(smoothstep(u1, u1.sub(eu), u)).mul(smoothstep(v0, v0.add(ev), v)).mul(smoothstep(v1, v1.sub(ev), v));
  };
  // How resolved the bay is on screen: 1 when a bay spans 25+ px, 0 below ~10 px (then the small parts fade out)
  const resolved = smoothstep(0.1, 0.04, fwidth(u));
  // Every window's own number: the wall's facing (front and back walls share `along`), its bay, its storey, the house
  // (its glass by day, its light at night: windowLights)
  const face = n.x.mul(4).round().add(4).add(n.z.mul(4).round().add(4).mul(9));
  const building = gpuHash(r.add(2).mul(1e6).floor().add(face.mul(3.1e6)));
  const bayN = bayI.add(16384);
  const wh = gpuHash(bayN.add(storey.add(2).mul(32768)).add(building.mul(4e6).floor()));
  // Shop fronts on the ground floor of town houses (register: of shops, restaurants, mixed use, and some hotels; in
  // town a house without a register entry seldom)
  const shops = mix(step(r2, mix(float(0.45), float(0.2), town)).mul(float(1).sub(chalet)), is(FACADE.SHOPS).mul(step(r2, 0.9)).max(hotel.mul(step(r2, 0.45))), known);
  const shop = step(0.5, above).mul(step(above, 3.1)).mul(shops).mul(box(0.08, 0.92, 0, 1, 0.03));
  // The ground under the bay's middle (the wall's local ground, aGround's slope along the wall from the screen-space
  // derivatives): the town's plinth, windows, entrance and garages stand on it
  const dax = dFdx(along), day = dFdy(along), dgx = dFdx(groundHere), dgy = dFdy(groundHere);
  const groundSlope = dgx.mul(dax).add(dgy.mul(day)).div(dax.mul(dax).add(day.mul(day)).add(1e-8)).clamp(-1.5, 1.5);
  const groundBay = groundHere.add(groundSlope.mul(bayI.add(0.5).mul(bayW).add(margin).sub(along)).mul(measured));
  // The entrance: one a house, on the wall facing the nearest road, in its bay (not where shop fronts are); garages: on
  // the downhill wall of a house on a slope, in most of its inner bays
  const doorHere = town.mul(doorWall).mul(measured).mul(windowed).mul(float(1).sub(shops)).mul(step(bayI.sub(doorBayI).abs(), 0.5));
  const innerBay = step(0.5, bayI).mul(step(bayI, bayCount.sub(1.5))).max(step(bayCount, 2.5));
  const garageHere = town.mul(garageWall).mul(measured).mul(innerBay).mul(float(1).sub(doorHere))
    .mul(step(fract(gpuHash(bayI.add(building.mul(977).floor())).mul(3.7)), 0.75));
  // (the storey's window, from its sill to its lintel, against the ground: above the plinth, clear of a door or garage)
  const sill = storey.add(0.3).mul(storeyH), lintel = storey.add(0.84).mul(storeyH);
  const blocked = doorHere.max(garageHere).mul(step(sill, groundBay.add(2.5))).mul(step(groundBay, lintel));
  // (town: every storey whose window clears the plinth, shop fronts aside; elsewhere offices and churches have windows
  // on the ground floor too, none on the plinth under the foot down a slope)
  const shopRow = shops.mul(step(-0.5, storey)).mul(step(storey, 0.5));
  const upperTown = step(groundBay.add(1.6), lintel).mul(step(groundHere.add(0.62), above)).mul(inBays).mul(float(1).sub(blocked)).mul(float(1).sub(shopRow));
  const upper = mix(step(0.5, storey).max(plain).max(church).mul(step(0, above)), upperTown, town);
  // Balconies on the town's blocks of flats (js/town-houses.js hasBalconies, balconySide): 3+ storeys, the south and
  // west walls, every storey over the ground floor up to the top one
  const storeys = height.div(storeyH), rb = fract(r.mul(5.9));
  const balconyHouse = townHouse.mul(float(1).sub(hotel)).mul(step(2.95, storeys))
    .mul(is(FACADE.TOWNHOUSE).mul(step(rb, 0.75)).add(plain.mul(step(rb, 0.35))));
  const sunny = smoothstep(0.3, 0.6, n.z).max(smoothstep(0.3, 0.6, n.x.negate()));
  // (js/town-houses.js balconyBay: groups of 1–3 bays with a bay of wall between, none in the corner bays; the group's
  // ends a little inside its bays)
  const fr = (x) => fract(x);
  const groupSize = fr(r.mul(4.1)).mul(3).floor().add(1), period = groupSize.add(1), phase = fr(r.mul(6.3)).mul(period).floor();
  const k0 = bayI.sub(1).add(phase), pos = k0.sub(k0.div(period).floor().mul(period));
  // (a wall of four bays or more: the groups between closed corner bays; a short one, two or three bays — most of the
  // town's walls, the blocks' footprints step —: one balcony across all its bays)
  const long = step(3.5, bayCount);
  const inner = mix(step(-0.5, bayI).mul(step(bayI, bayCount.sub(0.5))), step(0.5, bayI).mul(step(bayI, bayCount.sub(1.5))), long);
  const inGroup = mix(float(1), step(pos, groupSize.sub(0.5)), long);
  const groupStart = mix(step(bayI, 0.5), step(pos, 0.5).max(step(bayI, 1.5)), long);
  const groupEnd = mix(step(bayCount.sub(1.5), bayI), step(groupSize.sub(1.5), pos).max(step(bayCount.sub(2.5), bayI)), long);
  const ends = float(1).sub(groupStart.mul(step(u, 0.05))).mul(float(1).sub(groupEnd.mul(step(0.95, u))));
  const balconyBay = mix(float(1), inner.mul(inGroup).mul(ends), measured);
  const loggiaHouse = step(fract(r.mul(9.1)), 0.3); // (loggias: recessed, a solid parapet, no slab)
  const balcony2 = balconyHouse.mul(sunny).mul(step(0.5, storey)).mul(step(storey.add(0.7), height.sub(origin).div(storeyH))).mul(wall).mul(balconyBay);
  // Windows (hotels: wide balcony doors; offices: wide; churches: tall and narrow; behind a balcony: doors), their
  // frames, the shutters. The side valleys' farmhouses: dark weathered logs (most; a few modern ones in honey larch),
  // smaller windows
  const ruralChalet = rural.mul(chalet), r4 = fract(r.mul(23.1));
  const aged = rural.mul(step(fract(r.mul(17.3)), 0.85));
  const winW = mix(mix(mix(mix(mix(float(0.2), float(0.27), chalet), float(0.31), ruralChalet), float(0.1), plain), float(0.4), church), float(0.08), hotel.mul(south)); // inset from each side of the bay
  const winV = mix(mix(mix(mix(float(0.3), float(0.36), ruralChalet), float(0.12), church), float(0.06), hotel.mul(south)), float(0.08), step(0.5, balcony2)); // sill
  const glassMask = box(winW, float(1).sub(winW), winV, 0.84).mul(upper).mul(windowed);
  const frame = box(winW.sub(0.04), float(1.04).sub(winW), winV.sub(0.03), 0.87).mul(upper).mul(windowed).sub(glassMask).max(0);
  // shutters: on some town houses (none on blocks over four storeys, nor behind balconies), most register chalets; never
  // on hotels, offices, churches, sheds
  const shutterable = mix(float(1).sub(hotel), chalet.add(is(FACADE.TOWNHOUSE)).add(is(FACADE.SHOPS)).min(1), known)
    .mul(float(1).sub(townHouse.mul(step(14, height)))).mul(float(1).sub(step(0.5, balcony2)));
  const shuttered = step(r3, mix(mix(mix(float(0.55), float(0.8), chalet.mul(known)), float(0.75), ruralChalet), float(0.45), townHouse)).mul(shutterable);
  const shutter = box(winW.sub(0.15), winW.sub(0.045), 0.3, 0.84).max(box(float(1.045).sub(winW), float(1.15).sub(winW), 0.3, 0.84)).mul(upper).mul(shuttered).mul(resolved);
  // (the louvres only where they span a few pixels)
  const slats = smoothstep(0.35, 0.5, fract(above.mul(14)).sub(0.5).abs()).mul(0.25).mul(smoothstep(0.4, 0.15, fwidth(above.mul(14))));
  // (the side valleys and chalets: green or ox-red; the town's houses: green, brown or grey, one colour a house)
  const sc = fract(r.mul(3.3));
  const townShutter = mix(mix(vec3(0.07, 0.2, 0.09), vec3(0.17, 0.095, 0.045), step(0.4, sc)), vec3(0.3, 0.31, 0.3), step(0.75, sc));
  const shutterColour = mix(mix(vec3(0.07, 0.2, 0.09), vec3(0.32, 0.07, 0.04), step(0.5, sc)), townShutter, townHouse).mul(float(1).sub(slats));
  // Hotel balconies on the south fronts: a wooden balustrade band and the slab's shade over each storey
  const balcony = hotel.mul(south).mul(upper);
  const hotelRail = smoothstep(0.0, 0.02, v).mul(smoothstep(0.34, 0.32, v)).mul(balcony);
  const railWood = mix(vec3(0.25, 0.14, 0.065), mix(vec3(0.2, 0.11, 0.05), vec3(0.3, 0.17, 0.08), smoothstep(0.3, 0.5, fract(along.mul(9)).sub(0.5).abs())), smoothstep(0.4, 0.15, fwidth(along.mul(9))));
  const loggia = smoothstep(0.86, 0.98, v).mul(balcony.max(balcony2));
  // The blocks' balconies: the slab's edge, the parapet (timber, white or dark metal, one a house) with its pickets
  // fading out by ~30 m
  const slabEdge = smoothstep(0.0, 0.008, v).mul(smoothstep(0.055, 0.047, v)).mul(balcony2).mul(float(1).sub(loggiaHouse));
  const recess = balcony2.mul(loggiaHouse).mul(step(0.36, v));
  const parapet = smoothstep(0.05, 0.058, v).mul(smoothstep(0.36, 0.352, v)).mul(balcony2);
  const pc = fract(r.mul(8.3));
  let parapetColour = mix(mix(vec3(0.19, 0.105, 0.05), vec3(0.66, 0.66, 0.64), step(0.4, pc)), vec3(0.09, 0.1, 0.11), step(0.75, pc));
  parapetColour = mix(parapetColour, vertexColor().rgb.mul(0.93), loggiaHouse);
  if (!lean) {
    const pickets = smoothstep(0.3, 0.42, fract(along.mul(7)).sub(0.5).abs()).mul(smoothstep(36, 22, dist)).mul(smoothstep(0.4, 0.15, fwidth(along.mul(7))))
      .mul(step(v, 0.33)).mul(step(0.08, v)).mul(float(1).sub(loggiaHouse));
    parapetColour = parapetColour.mul(float(1).sub(pickets.mul(0.55)));
  }
  const rail = hotelRail.max(parapet);
  // Chalets: larch boarding above the ground floor; barns: above the plinth. In the side valleys some farmhouses are
  // log down to the plinth, and the barns and stables stand on a rubble base up to a storey high
  const logLow = aged.mul(step(fract(r.mul(5.3)), 0.4));
  const barnBase = mix(float(0.75), mix(float(1.0), float(2.4), fract(r.mul(5.1))), rural);
  const boards = chalet.mul(step(mix(float(2.6), float(0.75), logLow), above)).max(barn.mul(step(barnBase, above)));
  const grainWood = mx_noise_float(vec3(along.mul(0.6), above.mul(4), r.mul(50))).mul(0.5).add(0.5);
  const larch = mix(vec3(0.2, 0.11, 0.05), vec3(0.33, 0.2, 0.1), grainWood);
  // aged logs: sun-burnt almost chocolate on the south, silver-grey on the weather side, each house its own shade
  const sunBurnt = mix(vec3(0.06, 0.034, 0.02), vec3(0.12, 0.068, 0.036), grainWood);
  const weathered = mix(vec3(0.085, 0.078, 0.07), vec3(0.15, 0.137, 0.12), grainWood);
  const agedWood = mix(weathered, sunBurnt, smoothstep(-0.6, 0.7, n.z).mul(0.75).add(r4.mul(0.25))).mul(r4.mul(0.45).add(0.8));
  const logCourse = fract(above.mul(4.5)).sub(0.5).abs(); // (a log or board each 0.22 m, its joint dark)
  const wood = mix(larch, agedWood, aged)
    .mul(float(1).sub(smoothstep(0.42, 0.5, logCourse).mul(mix(float(0.35), float(0.6), aged)).mul(smoothstep(0.4, 0.15, fwidth(above.mul(4.5))))));
  // Plaster: a fine grain, rain streaks under the eaves and the windows; the stone plinth
  const grain = mx_noise_float(positionWorld.mul(0.6)).mul(0.08).add(0.96);
  const streaks = mx_noise_float(vec3(along.mul(1.3), above.mul(0.08), r.mul(30))).mul(0.5).add(0.5);
  const plaster = vertexColor().rgb.mul(grain).mul(mix(float(1), streaks.mul(0.12).add(0.88), near));
  // (the town's houses: a lower plinth of dark grey render)
  // (the town's houses: a plinth of dark grey render the last 0.6 m over the local ground, down a slope too)
  const plinthTop = mix(mix(mix(float(0.75), barnBase, barn), float(0.55), townHouse), groundHere.add(0.6), town.mul(measured));
  const plinth = smoothstep(plinthTop, plinthTop.sub(0.1), above).mul(wall);
  // (rural: rubble stone, courses of ~0.3 m and staggered joints, lighter mortar)
  const stoneRow = above.mul(3.3);
  const mortar = smoothstep(0.8, 0.95, fract(stoneRow)).max(smoothstep(0.86, 0.97, fract(along.mul(1.9).add(stoneRow.floor().mul(0.37)))))
    .mul(rural).mul(near).mul(smoothstep(0.4, 0.15, fwidth(stoneRow)));
  const stone = mix(mix(vec3(0.26, 0.255, 0.24), vec3(0.15, 0.15, 0.145), townHouse).mul(grain), vec3(0.38, 0.37, 0.34), mortar);
  // Flower boxes under the farmhouses' windows (not on the north walls; on about half of the houses)
  const boxV0 = winV.sub(0.13), boxV1 = winV.sub(0.02);
  const flowerBox = box(winW.sub(0.03), float(1.03).sub(winW), boxV0, boxV1).mul(upper).mul(ruralChalet).mul(step(fract(r.mul(9.7)), 0.55))
    .mul(step(-0.3, n.z)).mul(near).mul(resolved);
  const blossom = step(0.45, fract(along.mul(9).add(above.mul(7))));
  const flowers = mix(mix(vec3(0.05, 0.12, 0.03), vec3(0.42, 0.03, 0.04), blossom), vec3(0.1, 0.06, 0.035), step(v, boxV0.add(0.05)));
  // The entrance: wood or dark glass in a light frame from the ground up 2.25 m, a canopy over it; the garages: sectional
  // doors (grey, white or brown, one a house) up 2.2 m
  const fa = fwidth(above).mul(1.5).max(0.01);
  const rise = (lo, hi) => smoothstep(lo, lo.add(fa), above).mul(smoothstep(hi, hi.sub(fa), above));
  const spanU = (u0, u1) => smoothstep(u0, u0 + 0.02, u).mul(smoothstep(u1, u1 - 0.02, u)); // (u0, u1 numbers)
  const door = spanU(0.32, 0.68).mul(rise(groundBay.sub(0.3), groundBay.add(2.25))).mul(doorHere).mul(wall);
  const doorFrame = spanU(0.29, 0.71).mul(rise(groundBay.sub(0.3), groundBay.add(2.33))).mul(doorHere).mul(wall).sub(door).max(0);
  const canopy = spanU(0.2, 0.8).mul(rise(groundBay.add(2.4), groundBay.add(2.52))).mul(doorHere).mul(wall);
  const doorColour = mix(vec3(0.12, 0.068, 0.035), vec3(0.06, 0.07, 0.08), step(0.55, fract(r.mul(6.7))));
  const garage = spanU(0.1, 0.9).mul(rise(groundBay.sub(0.3), groundBay.add(2.2))).mul(garageHere).mul(wall);
  const gc = fract(r.mul(12.9));
  const ribs = smoothstep(0.4, 0.5, fract(above.sub(groundBay).mul(2.0)).sub(0.5).abs()).mul(smoothstep(0.4, 0.15, fwidth(above.mul(2))));
  const garageColour = mix(mix(vec3(0.42, 0.43, 0.43), vec3(0.7, 0.7, 0.68), step(0.45, gc)), vec3(0.22, 0.14, 0.08), step(0.8, gc)).mul(float(1).sub(ribs.mul(0.3)));
  // The flat roofs' parapet: a metal coping along the walls' top
  const coping = townHouse.mul(flatRoof).mul(wall).mul(smoothstep(height.sub(0.42), height.sub(0.36), aboveBase));
  const frameColour = mix(vec3(0.8, 0.79, 0.76), vec3(0.3, 0.31, 0.32), plain);
  let facade = mix(plaster, wood, boards);
  facade = mix(facade, stone, plinth);
  facade = mix(facade, railWood, hotelRail);
  facade = mix(facade, facade.mul(0.55), loggia);
  // (the loggia's depth: its back wall in shade, darkest under the slab above and at the group's sides)
  const recessSide = smoothstep(0.1, 0.0, u).mul(groupStart).max(smoothstep(0.9, 1.0, u).mul(groupEnd));
  facade = mix(facade, facade.mul(smoothstep(1.0, 0.45, v).mul(0.25).add(0.4).mul(float(1).sub(recessSide.mul(0.35)))), recess);
  facade = mix(facade, frameColour, frame.mul(near.mul(0.7).add(0.3)).mul(resolved.mul(0.7).add(0.3)));
  facade = mix(facade, shutterColour, shutter.mul(near));
  facade = mix(facade, flowers, flowerBox);
  // The glass: in the side valleys the sky's gradient as before; in town a calm dark blue-grey pane, the sky's
  // reflection brighter towards its top, each window its own shade, curtains drawn in some (a pale band under the
  // lintel, a few sheer over the whole pane), a sash bar (and on some houses a transom). No noise: nothing finer than
  // the pane shimmers
  const sky = mix(vec3(0.05, 0.065, 0.085), vec3(0.22, 0.27, 0.33), v);
  const pv = smoothstep(winV, float(0.84), v);
  let glass = mix(vec3(0.03, 0.038, 0.05), vec3(0.15, 0.185, 0.23).mul(wh.mul(0.6).add(0.7)), pv.mul(0.75).add(0.1));
  let sash = float(0);
  if (!lean) {
    const cw = fract(wh.mul(3.1)).mul(0.12).add(0.08);
    const curtain = smoothstep(float(0.84).sub(cw).sub(0.012), float(0.84).sub(cw), v).mul(step(fract(wh.mul(7.3)), 0.38));
    glass = mix(glass, mix(vec3(0.42, 0.4, 0.36), vec3(0.5, 0.44, 0.36), fract(wh.mul(11.1))), curtain);
    glass = mix(glass, vec3(0.26, 0.26, 0.25), step(0.88, fract(wh.mul(5.3))).mul(0.55));
    const tv = winV.add(float(0.84).sub(winV).mul(0.7));
    sash = box(0.488, 0.512, winV, 0.84, 0.004).max(box(winW, float(1).sub(winW), tv.sub(0.012), tv.add(0.012), 0.004).mul(step(fract(r.mul(2.9)), 0.5)))
      .mul(glassMask).mul(townHouse).mul(resolved).mul(near);
  }
  facade = mix(facade, mix(glass, sky, rural), glassMask.mul(mix(float(0.97), float(0.88), rural)));
  facade = mix(facade, frameColour, sash);
  facade = mix(facade, vec3(0.1, 0.11, 0.12), shop.mul(0.8));
  facade = mix(facade, doorColour, door);
  facade = mix(facade, vec3(0.72, 0.71, 0.68), doorFrame.mul(resolved));
  facade = mix(facade, vec3(0.2, 0.2, 0.21), canopy);
  facade = mix(facade, garageColour, garage);
  facade = mix(facade, vec3(0.55, 0.55, 0.53), slabEdge);
  facade = mix(facade, parapetColour, parapet);
  facade = mix(facade, vec3(0.62, 0.62, 0.6), smoothstep(0.33, 0.338, v).mul(smoothstep(0.36, 0.352, v)).mul(balcony2).mul(loggiaHouse)); // (the loggia parapet's coping)
  facade = mix(facade, vec3(0.3, 0.31, 0.32), coping);

  // Roofs: slate courses across the fall line (pitched), gravel (flat)
  const pitched = roof.mul(step(n.y, 0.97)), flat = roof.mul(step(0.97, n.y));
  const fall = n.xz.add(vec2(1e-4, 0)).normalize(); // (nudged: a flat roof has no fall line, and would give NaN)
  const course = positionWorld.xz.dot(fall), across = positionWorld.x.mul(fall.y).sub(positionWorld.z.mul(fall.x));
  const row = course.div(0.32);
  const joint = smoothstep(0.82, 0.98, fract(row)).max(smoothstep(0.9, 0.99, fract(across.div(0.42).add(row.floor().mul(0.5)))).mul(0.6));
  const gravel = mx_noise_float(positionWorld.xz.mul(7)).mul(0.5).add(0.5);
  // (roofMap: uv.x < 0 marks a roof the orthophoto shows as ground, drapeRoofs: the roof colour instead. In town, where
  // the photo reads washed-out white — overexposed eternit and gravel, a roof's sunlit side — the house's roof colour)
  const LUMA = vec3(0.2126, 0.7152, 0.0722);
  // (flat roofs: only what the photo shows clearly dark stays — solar panels, a dark membrane, a roof garden —, the light
  // gravel and its blotches take the roof's grey)
  // (round two: in town the house's roof colour throughout — the photo's dark blotches, moss, shade and dirt went with
  // it —, the photo kept only where it reads clearly as solar panels: dark, and bluer than red)
  const panel = (c) => smoothstep(0.12, 0.07, c.dot(LUMA)).mul(smoothstep(0.002, 0.012, c.z.sub(c.x)));
  const washed = (c) => mix(smoothstep(mix(float(0.3), float(0.1), flat), mix(float(0.55), float(0.22), flat), c.dot(LUMA)), float(1).sub(panel(c)), town);
  let roofBase = vertexColor().rgb.mul(grain);
  if (roofMap) {
    const ortho = objectTexture((u) => u.orthoMap, uv()).rgb;
    roofBase = mix(ortho, roofBase, step(uv().x, -0.5).max(washed(ortho)));
  }
  let photo = float(0); // how much of the roof shows the sharp crop (it carries its own tiles and gravel)
  if (sharp) {
    const at = attribute('aRoof', 'vec3');
    // the page: at.z - 1 (up to MAX_PAGES atlas pages per tile)
    let crop = objectTexture((u) => u.roofPages?.[0], at.xy).rgb;
    for (let p = 1; p < sharp; p++) crop = mix(crop, objectTexture((u) => u.roofPages?.[p], at.xy).rgb, step(p + 0.5, at.z));
    photo = step(0.5, at.z).mul(smoothstep(520, 380, dist)).mul(float(1).sub(washed(crop)));
    roofBase = mix(roofBase, crop, photo);
  }
  let roofColour = mix(roofBase, roofBase.mul(0.72), joint.mul(pitched).mul(near).mul(float(1).sub(photo.mul(0.75))));
  roofColour = mix(roofColour, roofColour.mul(gravel.mul(0.25).add(0.85)), flat.mul(near));

  m.colorNode = snowyRoof(mix(facade, roofColour, roof), roof);
  // Glossy only well inside the panes (and only where they resolve): a soft pane edge would hand the frames a little
  // metalness, and the half-resolution reflections (main.js) then fray them into speckles
  const pane = step(0.6, glassMask.add(shop).min(1)).mul(float(1).sub(roof)).mul(step(0.5, resolved)).mul(step(rail, 0.5)); // (not behind a balcony's parapet)
  m.roughnessNode = mix(float(0.92), float(0.12), pane);
  m.metalnessNode = mix(float(0), float(0.5), pane.mul(step(0.6, glassMask)));
  m.emissiveNode = windowLights({ r, kind: { chalet, hotel, plain, church }, wh, building, bayN, above, u, v, glassMask, shop, rail, wall, near, resolved, winW, winV, upper, windowed });
  return m;
}

// Lit windows at dusk and night: 0 by day (the scene's interior glow, js/lighting.js, ramps it in with the blue hour).
// Every window (its bay along the wall, its storey, its wall's facing and the building's random number) draws its own
// hash: whether anyone is home (second homes and holiday flats stay dark: chalets often, hotels rarely), whether the
// light is on (a share by use: hotels most, flats some, offices few by evening and fewer by midnight, churches a dim
// glow, barns and sheds none), its colour (mostly warm 2700 K bulbs, some halogen and neutral LED, a few bluish
// flickering TVs) and whether curtains are drawn (dimmer and warmer). Each window re-rolls its switch every few
// minutes, and each building's activity drifts over half an hour, so lights go on and off one by one through the
// night. Shop fronts on the ground floor are brightly lit. Where the bays get too small on screen to tell one window
// from the next (as with the facade's `resolved`), the expected glow of the facade's glass is shown instead of a
// shimmer of single windows: the town still glows from the heli and across the valley.
function windowLights({ r, kind, wh, building, bayN, above, u, v, glassMask, shop, rail, wall, near, resolved, winW, winV, upper, windowed }) {
  const { chalet, hotel, plain, church } = kind;
  const night = nightGlow(); // golden 0, twilight ~0.7, midnight 1
  const late = lateNight(); // towards midnight fewer lights
  // (the window's number, its bay and house: createMaterial's, from the wall's facing, the bay, the storey, the house)
  const h = wh, bay = bayN;
  const hn = (i) => gpuHash(h.mul(1.6e7).floor().add(i)); // further numbers of the same window
  // Who is home: a share of the buildings by use (Davos: many second homes)
  const townhouse = float(1).sub(chalet).sub(hotel).sub(plain).sub(church).max(0);
  const occShare = chalet.mul(0.55).add(townhouse.mul(0.78)).add(hotel.mul(0.92)).add(plain.mul(0.85)).add(church.mul(0.6));
  const home = step(fract(r.mul(5.77).add(0.13)), occShare);
  // The share of lit windows by use, and its slow drift per building (period ~30 min, ±35%)
  const share = chalet.mul(0.5).add(townhouse.mul(mix(0.48, 0.36, late))).add(hotel.mul(mix(0.66, 0.5, late)))
    .add(plain.mul(mix(0.3, 0.07, late))).add(church.mul(0.75));
  const activity = sin(time.mul(Math.PI * 2 / 1800).add(r.mul(41))).mul(0.35).add(1);
  const lit = share.mul(activity).mul(home);
  // The switch: re-rolled every 5–15 min per window (a staggered phase), compared against the lit share
  const period = mix(float(300), float(900), hn(3));
  const slot = time.div(period).add(hn(4)).floor();
  const on = step(gpuHash(h.mul(1.6e7).floor().add(slot.mul(7)).add(11)), lit);
  // Colour: warm 2700 K most, halogen, neutral LED, bluish TV (flickering); curtains drawn on a third (dimmer, warmer)
  const c = hn(5), tv = step(0.92, c);
  const flicker = mx_noise_float(vec3(time.mul(3.1), h.mul(97), 0)).mul(0.45).add(0.75);
  let col = mix(vec3(1.0, 0.56, 0.24), vec3(1.0, 0.68, 0.38), step(0.55, c));
  col = mix(col, vec3(0.92, 0.84, 0.7), step(0.8, c));
  col = mix(col, vec3(0.36, 0.52, 1.0).mul(flicker), tv);
  const curtain = step(hn(6), 0.33);
  const folds = mix(float(1), sin(u.mul(70)).mul(0.12).add(0.88), near.mul(resolved));
  col = mix(col, col.mul(vec3(1.0, 0.82, 0.62)).mul(0.5).mul(folds), curtain);
  // brighter towards the ceiling lamp, a little variation in strength; churches a dim glow
  const strength = hn(7).mul(0.5).add(0.75).mul(smoothstep(winV, float(0.84), v).mul(0.35).add(0.8)).mul(mix(float(1), float(0.4), church));
  const win = col.mul(strength).mul(on).mul(glassMask).mul(float(1).sub(rail));
  // Expected glow of the facade's glass when the bays fall below a few pixels: the glass share of a bay times the
  // mean lit share and mean colour (curtains, strength and TVs averaged)
  const glassShare = float(1).sub(winW.mul(2)).max(0).mul(float(0.84).sub(winV)).mul(upper).mul(windowed);
  const meanWindow = vec3(0.94, 0.62, 0.39).mul(0.83).mul(mix(float(1), float(0.4), church));
  // (held well below the mean: seen from afar, lit windows read as sparse points of light in dark walls, not as glowing walls)
  const average = meanWindow.mul(lit).mul(glassShare).mul(0.15);
  const fine = smoothstep(0.3, 0.12, fwidth(u).max(fwidth(v))); // bays of 8+ px: single windows; below ~3 px: the mean
  // Shop fronts: lit at dusk, most still at midnight (window displays), per bay
  const shopOn = step(gpuHash(bay.add(building.mul(4e6).floor()).add(7e6)), mix(0.85, 0.5, late));
  const shopGlow = vec3(1.0, 0.84, 0.62).mul(mix(shopOn, mix(0.85, 0.5, late), float(1).sub(fine))).mul(shop).mul(smoothstep(0.5, 3.1, above).mul(0.5).add(0.45)); // (brighter under the ceiling lights)
  const brightness = 1.15;
  return mix(average, win, fine).mul(brightness).add(shopGlow).mul(wall).mul(night);
}

// aRoof for the roof vertices of a baked tile that fall into one of its roof atlas rects ([x0, z0, x1, z1, px, py, pw, ph]
// per page, data/roofs/index.json): the atlas uv (the image's top row is the rect's north edge) and the page + 1
function setRoofAtlasUV(geometry, pages) {
  const pos = geometry.attributes.position, col = geometry.attributes.color, out = new Float32Array(pos.count * 3);
  const ground = new Set(geometry.userData.groundRoofs || []); // (roofs the photo shows as ground: none)
  let hits = 0;
  for (let i = 0; i < pos.count; i++) {
    if (col.getW(i) < 0.999 || ground.has(i)) continue; // facades (the roofs' alpha: 255)
    const x = pos.getX(i), z = pos.getZ(i);
    for (let p = 0; p < pages.length && p < MAX_PAGES; p++) {
      const { w, h, rects } = pages[p];
      const r = rects.find((q) => x >= q[0] - 0.5 && x <= q[2] + 0.5 && z >= q[1] - 0.5 && z <= q[3] + 0.5);
      if (!r) continue;
      const fx = Math.min(1, Math.max(0, (x - r[0]) / (r[2] - r[0]))), fz = Math.min(1, Math.max(0, (z - r[1]) / (r[3] - r[1])));
      out[i * 3] = (r[4] + fx * r[6]) / w;
      out[i * 3 + 1] = 1 - (r[5] + fz * r[7]) / h;
      out[i * 3 + 2] = p + 1;
      hits++;
      break;
    }
  }
  geometry.setAttribute('aRoof', new THREE.BufferAttribute(out, 3));
  return hits;
}

let gltfLoader = null;
function loaderFor() {
  if (gltfLoader) return gltfLoader;
  const draco = new DRACOLoader().setDecoderPath(new URL('libs/draco/gltf/', import.meta.resolve('three/addons/')).href);
  gltfLoader = new GLTFLoader().setDRACOLoader(draco);
  return gltfLoader;
}

async function fetchBuffer(url, signal) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { signal });
      if (!res.ok) throw new Error(`${url}: ${res.status}`);
      return await res.arrayBuffer();
    } catch (error) {
      if (signal?.aborted || attempt >= 3) throw error;
      await new Promise((r) => setTimeout(r, 400 * attempt));
    }
  }
}

function fetchDeadline(ms) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return { signal: controller.signal, stop: () => clearTimeout(timer) };
}

// A merged mesh only appears with its last tile. Keep neighbouring tiles
// together instead of leaving several half-built cells around the start.
export function createBuildingQueue(tiles, cellOf) {
  const pending = new Map();
  for (const tile of tiles) {
    const key = cellOf(tile);
    if (!pending.has(key)) pending.set(key, []);
    pending.get(key).push(tile);
  }
  let active, lastX, lastZ;
  return (camera) => {
    const { x, z } = camera;
    // A teleport should not have to wait for the previous town to finish.
    if (!active?.length || Math.hypot(x - lastX, z - lastZ) > 500) {
      const distance = (t) => (t.x - x) ** 2 + (t.z - z) ** 2;
      let best = Infinity;
      for (const cell of pending.values()) {
        for (const tile of cell) {
          const d = distance(tile);
          if (d < best) { best = d; active = cell; }
        }
      }
      active.sort((a, b) => distance(b) - distance(a));
      lastX = x;
      lastZ = z;
    }
    const tile = active.pop();
    if (!active.length) pending.delete(cellOf(tile));
    return tile;
  };
}

/**
 * Streams the city's swissBUILDINGS3D tiles into `scene`, nearest to `center` first.
 * `ready` resolves after the start tiles settle, and `done` after the distant tiles.
 * With `deferDistant`, the start tiles also complete their merged cells. Call `resumeDistant()` after the first frame.
 */
export function streamSwissBuildings(scene, { center = { x: 0, z: 0 }, nearRadius = 450, concurrency = 8,
  deferDistant = false, waitForFrame, onProgress } = {}) {
  const group = new THREE.Group();
  group.name = 'swissbuildings3d';
  group.userData.terrain = 'absolute'; // baked in world heights
  scene.add(group);
  const material = sharedMaterial(false);
  const stats = { offsets: [], buildings: 0, failed: 0 };
  // The materials the tiles switch to later — the orthophoto roofs' once its image is in, the sharp roof atlases' near
  // the camera — warm up with the rest behind the loading screen (js/shader-warmup.js): a degenerate triangle each, in
  // the group until the first frame is drawn (endWarmup). Built on first use, their large shaders took a second or more
  // while the tiles near the start drew nothing
  const proxies = [];
  {
    const variants = [];
    if (QUALITY.roofOrthophotos) variants.push([true, 0]);
    if (QUALITY.sharpRoofs) for (let p = 1; p <= MAX_PAGES; p++) { variants.push([false, p]); if (QUALITY.roofOrthophotos) variants.push([true, p]); }
    for (const [roof, pages] of variants) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([center.x, -500, center.z, center.x, -500, center.z, center.x, -500, center.z]), 3));
      g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(12), 4, true));
      g.setAttribute('aGround', new THREE.BufferAttribute(new Float32Array(3), 1));
      g.setAttribute('aStyle', new THREE.BufferAttribute(new Float32Array(12), 4));
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(6), 2));
      if (pages) g.setAttribute('aRoof', new THREE.BufferAttribute(new Float32Array(9), 3));
      const mesh = new THREE.Mesh(g, sharedMaterial(roof, pages));
      mesh.name = `warmup ${roof ? 'ortho' : 'plain'}/${pages}`;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      proxies.push(mesh);
      group.add(mesh);
    }
  }
  const endWarmup = () => { for (const m of proxies.splice(0)) { group.remove(m); m.geometry.dispose(); } };
  let resolveReady, rejectReady;
  const ready = new Promise((res, rej) => { resolveReady = res; rejectReady = rej; });
  let resumeDistant = () => {};
  let view = center;
  const distantReady = deferDistant ? new Promise((resolve) => { resumeDistant = resolve; }) : null;
  const startup = deferDistant ? fetchDeadline(12000) : null;
  if (startup) ready.then(startup.stop, startup.stop);
  const done = (async () => {
    const response = await fetch(INDEX_URL, { signal: startup?.signal });
    if (!response.ok) throw new Error(`swissBUILDINGS3D index: ${response.status}`);
    const index = await response.json();
    if (!index.tiles.length) throw new Error('empty swissBUILDINGS3D index');
    // Roofs take the SWISSIMAGE orthophoto of the terrain chunk under the tile (one shared material, each tile its image)
    const ortho = QUALITY.roofOrthophotos ? await orthophotoIndex() : null;
    const roofImages = new Map();
    const drapeRoofs = (mesh) => {
      // (not on the mobile profile, js/quality.js: one shared material and no roof images keep its memory down)
      if (!QUALITY.roofOrthophotos) { mesh.userData.baseMaterial = material; return false; }
      const box = mesh.geometry.boundingBox, tile = ortho && orthophotoAt(ortho, (box.min.x + box.max.x) / 2, (box.min.z + box.max.z) / 2);
      // (a tile reaching beyond its chunk's image keeps the roof colours, until its sharp roof atlas comes in)
      if (!tile || !orthophotoCovers(tile, box)) { mesh.userData.baseMaterial = material; return false; }
      setOrthophotoUV(mesh.geometry, tile);
      const uvs = mesh.geometry.attributes.uv; // (the roofs the photo shows as ground: the roof colour, createMaterial)
      for (const i of mesh.geometry.userData.groundRoofs || []) uvs.setXY(i, -1, -1);
      if (!roofImages.has(tile.f)) roofImages.set(tile.f, orthophotoTexture(tile));
      roofImages.get(tile.f).then((map) => {
        const m = sharedMaterial(true);
        mesh.userData.orthoMap = map; mesh.userData.baseMaterial = m;
        if (!mesh.userData.sharp) mesh.material = m;
      }).catch((error) => console.warn('[swissbuildings3d] roofs', tile.f, error));
      return true;
    };
    // Sharp roof crops (data/roofs/, tools/build-roof-atlases.mjs), one atlas per tile, streamed near the camera
    const getJson = (url) => fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    const hiresRoofs = QUALITY.hires ? await getJson(HIRES_ROOFS_URL) : null;
    const roofIndex = !QUALITY.sharpRoofs ? null : hiresRoofs || await getJson(ROOFS_URL);
    roofBaseUrl = hiresRoofs ? HIRES_ROOFS_URL : ROOFS_URL;
    // The buildings the orthophoto shows as ground (per tile, by batch index: the same for either resolution), from the
    // light index (the high-resolution one may predate it)
    const groundIndex = !QUALITY.roofOrthophotos && !QUALITY.sharpRoofs ? null
      : roofIndex && !hiresRoofs ? roofIndex : await getJson(ROOFS_URL);
    if (hiresRoofs) console.info(`[roofs] high-resolution roof crops (${hiresRoofs.res} m)`);
    let draped = 0;
    const base = new URL(index.base, INDEX_URL);
    let tiles = index.tiles.map((t, i) => ({ ...t, seed: i * 977, d: Math.hypot(t.x - center.x, t.z - center.z) })).sort((a, b) => a.d - b.d);
    // The mobile profile (js/quality.js buildingCell): the tiles merged into cells of that size, one mesh a cell, made
    // as its last tile arrives (a tile that fails still counts, so that a cell never waits for it)
    const cellSize = QUALITY.buildingCell || 0;
    const cellOf = (t) => `${Math.floor(t.x / cellSize)}/${Math.floor(t.z / cellSize)}`;
    let near = tiles.filter((t) => t.d <= nearRadius).length || Math.min(tiles.length, deferDistant ? 1 : 12);
    if (deferDistant && cellSize) {
      // Build each starting cell in full so its mesh is ready on the first frame.
      const startCells = new Set(tiles.slice(0, near).map(cellOf));
      const startTiles = tiles.filter((t) => startCells.has(cellOf(t)));
      tiles = [...startTiles, ...tiles.filter((t) => !startCells.has(cellOf(t)))];
      near = startTiles.length;
    }
    const nextBuilding = deferDistant && cellSize ? createBuildingQueue(tiles.slice(near), cellOf) : null;
    const cells = new Map();
    if (cellSize) for (const t of tiles) {
      const key = cellOf(t);
      if (!cells.has(key)) cells.set(key, { left: 0, closeTiles: 0, geometries: [], buildings: 0 });
      cells.get(key).left++;
    }
    const settleCell = (key, close) => {
      const cell = cells.get(key);
      // After a jump, show the first few nearby tiles while the rest of the
      // square downloads. Fold them back into the final mesh once, retaining
      // the same one-mesh-per-cell budget and no duplicate triangles.
      if (close) cell.closeTiles++;
      if (--cell.left > 0 && (cell.closeTiles < 3 || cell.preview)) return;
      if (!cell.left) cells.delete(key);
      if (!cell.geometries.length) return;
      if (cell.preview && cell.geometries.length === 1) return;
      const merged = cell.geometries.length === 1 ? cell.geometries[0] : mergeGeometries(cell.geometries, false);
      if (!merged) return;
      if (cell.preview) {
        group.remove(cell.preview);
        releaseRenderState(cell.preview);
      }
      if (merged !== cell.geometries[0]) for (const g of cell.geometries) g.dispose();
      merged.userData = { buildings: cell.buildings };
      const mesh = new THREE.Mesh(merged, material);
      mesh.name = `cell ${key}`;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.userData.baseMaterial = material;
      group.add(mesh);
      if (cell.left) {
        cell.preview = mesh;
        cell.geometries = [merged];
      }
    };
    let next = 0, loaded = 0, settled = 0;
    const settle = () => {
      settled++;
      onProgress?.(loaded, tiles.length, near);
      if (settled === near) (loaded ? resolveReady(group) : rejectReady(new Error('no swissBUILDINGS3D tile could be loaded')));
    };
    const worker = async () => {
      while (next < tiles.length) {
        const i = next++;
        if (deferDistant && i >= near) {
          if (!loaded) return; // The OSM fallback owns the buildings when the start tiles failed.
          await distantReady;
          await new Promise((resolve) => setTimeout(resolve, 40));
          if (globalThis.document?.hidden) {
            await new Promise((resolve) => {
              const resume = () => {
                if (document.hidden) return;
                document.removeEventListener('visibilitychange', resume);
                resolve();
              };
              document.addEventListener('visibilitychange', resume);
            });
          }
        }
        const t = nextBuilding && i >= near ? nextBuilding(view) : tiles[i];
        const deadline = deferDistant && i >= near ? fetchDeadline(12000) : null;
        try {
          const buffer = await fetchBuffer(new URL(t.u, base), deadline?.signal ?? startup?.signal);
          if (deadline && waitForFrame) await waitForFrame();
          const tile = parseB3dm(buffer);
          const gltf = await loaderFor().parseAsync(tile.glb, '');
          const t0 = performance.now();
          const geometry = bakeTile(gltf, { ...tile, seed: t.seed, ground: groundIndex?.ground?.[t.u] }, stats);
          stats.bakeMs = (stats.bakeMs || 0) + performance.now() - t0;
          if (geometry && cellSize) {
            const cell = cells.get(cellOf(t));
            cell.geometries.push(geometry);
            cell.buildings += geometry.userData.buildings;
            stats.buildings += geometry.userData.buildings;
          } else if (geometry) {
            const mesh = new THREE.Mesh(geometry, material);
            mesh.name = t.u;
            mesh.castShadow = mesh.receiveShadow = true;
            if (drapeRoofs(mesh)) draped++;
            const pages = roofIndex?.tiles?.[t.u];
            if (pages?.length && setRoofAtlasUV(geometry, pages)) sharpRoofs.push({ mesh, pages, x: t.x, z: t.z, state: 0 });
            group.add(mesh);
            stats.buildings += geometry.userData.buildings;
          }
          loaded++;
        } catch (error) {
          stats.failed++;
          if (stats.failed <= 3) console.warn('[swissbuildings3d]', t.u, error);
        } finally {
          deadline?.stop();
        }
        if (cellSize) settleCell(cellOf(t), deadline && Math.hypot(t.x - view.x, t.z - view.z) <= nearRadius);
        settle();
      }
    };
    await Promise.all(Array.from({ length: deferDistant ? 1 : concurrency }, worker));
    group.userData = { terrain: 'absolute', city: 'Davos', source: `swisstopo swissBUILDINGS3D 3.0 (${index.release})`, tiles: loaded, failed: stats.failed, buildings: stats.buildings, gwr: stats.gwr || 0, calibration: median(stats.offsets),
      rural: stats.rural || 0, saddleRoofs: stats.saddleRoofs || 0, saddleTriangles: stats.saddleTriangles || 0, triangles: stats.triangles || 0, ruralMs: +(stats.ruralMs || 0).toFixed(1), bakeMs: +(stats.bakeMs || 0).toFixed(1), saddleSkip: stats.saddleSkip,
      entrances: stats.entrances || 0, garages: stats.garages || 0, townMs: +(stats.townMs || 0).toFixed(1) };
    console.info(`[swissbuildings3d] ${loaded}/${tiles.length} tiles (${draped} with orthophoto roofs), ${stats.buildings} buildings (${stats.gwr || 0} with a GWR entry), height calibration ${median(stats.offsets)?.toFixed(2)} m; side valleys: ${stats.rural || 0} rural buildings, ${stats.saddleRoofs || 0} saddle roofs (${stats.saddleTriangles || 0} of ${stats.triangles || 0} triangles, ${(stats.ruralMs || 0).toFixed(0)} ms)`);
    return group;
  })();
  done.catch((error) => rejectReady(error));

  // Every half second: load the roof atlases of the tiles within 420 m of the camera (four at a time), release those
  // beyond 700 m (js/quality.js sharpRoofNear / sharpRoofFar; none on the mobile profile)
  const sharpRoofs = [];
  let roofBaseUrl = ROOFS_URL;
  const loader = new THREE.TextureLoader();
  let lastCheck = 0, loading = 0;
  const release = (e) => {
    e.mesh.userData.sharp = false;
    if (e.mesh.userData.baseMaterial) e.mesh.material = e.mesh.userData.baseMaterial;
    // (the material is shared; the pages go a second later, when the frames queued may no longer sample them)
    const textures = e.textures;
    if (textures) setTimeout(() => textures.forEach((t) => t.dispose()), 1000);
    delete e.mesh.userData.roofPages;
    e.material = e.textures = null; e.state = 0;
  };
  function updateRoofDetail(camera) {
    view = camera;
    updateTerrainDetail(camera); // (the terrain's high-resolution orthophotos stream on the same tick)
    const now = performance.now();
    if (now - lastCheck < 500) return;
    lastCheck = now;
    for (const e of sharpRoofs) {
      const d = Math.hypot(e.x - camera.x, e.z - camera.z);
      if (e.state === 2 && d > QUALITY.sharpRoofFar) release(e);
      else if (e.state === 0 && d < QUALITY.sharpRoofNear && loading < 4 && e.mesh.userData.baseMaterial) { // (once its orthophoto is in, if any)
        e.state = 1; loading++;
        Promise.all(e.pages.slice(0, MAX_PAGES).map((p) => loader.loadAsync(new URL(p.f, roofBaseUrl).href))).then((textures) => {
          for (const t of textures) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; releaseImageAfterUpload(t); }
          e.textures = textures;
          e.mesh.userData.roofPages = textures;
          e.material = sharedMaterial(!!e.mesh.userData.orthoMap, textures.length);
          e.mesh.material = e.material; e.mesh.userData.sharp = true; e.state = 2;
          if (Math.hypot(e.x - camera.x, e.z - camera.z) > QUALITY.sharpRoofFar) release(e);
        }).catch((error) => { e.state = 3; console.warn('[roofs]', e.pages[0]?.f, error); }).finally(() => { loading--; });
      }
    }
  }
  return { group, ready, done, updateRoofDetail, endWarmup, resumeDistant };
}
