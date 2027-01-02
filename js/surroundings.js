import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, float, mix, mx_noise_float, normalWorld, positionWorld, smoothstep, vec3 } from 'three/tsl';
import { SEAM, parseTerrain, gridHeight, gridLevels, pickLevel } from './terrain-grid.js';
import { TERRAIN, groundHeight, drawLevel } from './terrain.js';
import { curvatureDrop, levelRadius, ringHole, ringCuts, ringInHole, onHole, seamSides } from './terrain-around.js';
import { createWaterMaterial } from './tsl-materials.js';
import { FRAME } from './davos-frame.js';
import { DAVOS_DATA } from './davos-geodata.js';
import { winter, freezeWater } from './season.js';
import { QUALITY } from './quality.js';
import { drapeSurroundings } from './swissimage.js';

// The relief around the mapped city (data/davos-surroundings.bin, tools/build-davos-surroundings.mjs, swissALTIRegio):
// a mid ring (31 km at 64 m: the Ducan, the Fanezfurgga, the Flüela Wisshorn) and a far ring (170 km at 256 m:
// the Silvretta, the Albula Alps, the Bernina, the Rätikon). Each ring's grid lines up with the edge of the area inside it:
// its nodes on that edge take the inner surface's heights, and an upright blind closes the gaps left between the two
// surfaces, so that the seam never shows the sky. Beyond the city the Earth's curvature (less refraction) lowers the
// horizon: ~250 m at 60 km.

const CITY_RADIUS = levelRadius(TERRAIN); // the curvature is left out within the city
// Levels of detail: the coarsest level whose error stays within LOD_TOLERANCE px, the error being what 99% of a tile's
// nodes stay within (the Alps at 64 and 256 m are rough: their worst spike alone would keep every tile in full)
const BLIND = 16, SEAM_BLIND = 4; // m between the blind's posts, and where the ring is fitted to the hole (js/terrain-around.js seamSides)
const LOD_TOLERANCE = 1.5, LOD_QUANTILE = 0.99;

function parseRings(buffer) {
  const rings = [];
  for (let offset = 0; offset < buffer.byteLength;) {
    const view = new DataView(buffer, offset);
    const cols = view.getUint16(4, true), rows = view.getUint16(6, true);
    const bytes = 24 + cols * rows * 2;
    rings.push(parseTerrain(buffer.slice(offset, offset + bytes)));
    offset += bytes;
  }
  return rings;
}

/**
 * One ring in tiles: cells inside `hole` ({ minX, maxX, minZ, maxZ }, the area drawn in more detail, on the ring's
 * grid lines) are left out; along its edge a blind closes the gaps between the two surfaces, `under` metres on below
 * them. `innerHeight(x, z)`: the surface inside the hole, for the seam.
 * The tiles (up to `tile` cells a side, their edges on the hole's) are culled by the view and drawn in levels of
 * detail (terrain-grid.js gridLevels: every 2nd, 4th, … node as long as the relief stays within a pixel of the full
 * grid, the silhouettes on the horizon included); their edges keep every node, so tiles at different levels
 * and the blind meet without cracks.
 */
// The coarser levels of a tile only (every 2nd node and beyond; the tile's edges keep every node, so its neighbours and
// the blind still meet it): the mobile profile's, js/quality.js, about a quarter of the vertices
function coarseLevels(g, index, levels) {
  const keep = levels.filter((l) => l.step >= 2);
  // (typed buffers, no growing arrays)
  const count = g.attributes.position.count, map = new Int32Array(count).fill(-1);
  let total = 0;
  for (const l of keep) total += l.count;
  const out = new Uint32Array(total), used = new Uint32Array(count);
  let no = 0, nu = 0;
  const kept = keep.map((l) => {
    const start = no;
    for (let t = l.start; t < l.start + l.count; t++) {
      const a = index[t];
      if (map[a] < 0) { map[a] = nu; used[nu++] = a; }
      out[no++] = map[a];
    }
    return { ...l, start, count: no - start };
  });
  const c = new THREE.BufferGeometry();
  for (const [name, attr] of Object.entries(g.attributes)) {
    const size = attr.itemSize, src = attr.array, dst = new src.constructor(nu * size);
    for (let k = 0; k < nu; k++) { const a = used[k]; for (let i = 0; i < size; i++) dst[k * size + i] = src[a * size + i]; }
    c.setAttribute(name, new THREE.BufferAttribute(dst, size, attr.normalized));
  }
  c.boundingBox = g.boundingBox; c.boundingSphere = g.boundingSphere;
  g.dispose();
  return { g: c, index: nu > 65535 ? out : Uint16Array.from(out), levels: kept };
}

/**
 * A tile's cells along the map's edge, `SEAM` times finer and bent onto the mapped ground (js/terrain-around.js), behind its own
 * corners and in every one of its levels. cells: [[i, j], …] of the ring; height(x, z): that surface. Under each side that is
 * not the map's an upright strip, lest a hair's breadth shows between its nodes and the next cell's straight edge.
 */
function addSeam(g, index, levels, cells, { minX, minZ, cell }, sides, height) {
  const W = SEAM + 1, N = W * W + 8, n0 = g.attributes.position.count, step = cell / SEAM, e = step / 2;
  const P = new Float32Array(cells.length * N * 3), Q = new Float32Array(P.length), A = new Float32Array(cells.length * N), t = [];
  let v = 0;
  const put = (x, z, under) => {
    const y = height(x, z), nx = (height(x - e, z) - height(x + e, z)) / (2 * e), nz = (height(x, z - e) - height(x, z + e)) / (2 * e), l = Math.hypot(nx, 1, nz);
    P.set([x, y - under, z], v * 3); Q.set([nx / l, 1 / l, nz / l], v * 3); A[v] = y;
    return n0 + v++;
  };
  for (const [i, j] of cells) {
    const x = minX + i * cell, z = minZ + j * cell, at = n0 + v, on = sides(i, j);
    for (let b = 0; b < W; b++) for (let a = 0; a < W; a++) put(x + a * step, z + b * step, 0);
    for (let b = 0; b < SEAM; b++) for (let a = 0; a < SEAM; a++) { const k = at + b * W + a; t.push(k, k + W + 1, k + 1, k, k + W, k + W + 1); }
    for (const [bit, a, b] of [[1, 0, SEAM * W], [2, SEAM * W + SEAM, SEAM], [4, SEAM, 0], [8, SEAM * W, SEAM * W + SEAM]]) {
      if (on & bit) continue;
      const low = [a, b].map((k) => put(x + (k % W) * step, z + Math.floor(k / W) * step, 1));
      t.push(at + a, at + b, low[1], at + a, low[1], low[0], at + a, low[1], at + b, at + a, low[0], low[1]);
    }
  }
  const more = { position: P, normal: Q, aAltitude: A, aLake: new Float32Array(v) }, out = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) {
    const all = new Float32Array((n0 + v) * a.itemSize);
    all.set(a.array); all.set(more[name].subarray(0, v * a.itemSize), n0 * a.itemSize);
    out.setAttribute(name, new THREE.BufferAttribute(all, a.itemSize));
  }
  const list = new (n0 + v > 65535 ? Uint32Array : Uint16Array)(index.length + t.length * levels.length);
  let n = 0;
  const grown = levels.map((l) => { const start = n; list.set(index.subarray(l.start, l.start + l.count), n); n += l.count; list.set(t, n); n += t.length; return { ...l, start, count: n - start }; });
  g.dispose(); out.computeBoundingSphere(); out.computeBoundingBox();
  return { g: out, index: list, levels: grown };
}

// The lake triangles of a tile drawn only while the land around them is in full detail (a function of its own: a
// closure in ringMeshes would keep the whole ring's grids alive)
function lakeDrawer(levels, box, land) {
  return (renderer, scene, camera, geometry) => {
    if (camera.isOrthographicCamera) return;
    geometry.drawRange.count = pickLevel(levels, box, camera, renderer.domElement?.clientHeight || 800, land.userData.lodTolerance) === 0 ? Infinity : 0;
  };
}

async function ringMeshes(grid, hole, innerHeight, materials, under, { tile = 96, steps = [1, 2, 4, 8], inUse = null, seam = false, waitForFrame } = {}) {
  const { cols, rows, cell, minX, minZ, heights } = grid;
  // The distant horizon on mobile needs just one mesh resolution. Keep all
  // boundary nodes where tiles meet or touch the detailed terrain.
  if (QUALITY.name === 'mobile' && QUALITY.flatDraws && !QUALITY.surroundingsFull) steps = [4];
  const inHole = ringInHole(grid, hole), sides = seam ? (i, j) => seamSides(inHole, i, j) : null;
  const surface = (x, z) => innerHeight(x, z) - curvatureDrop(x, z, CITY_RADIUS) * (onHole(hole, x, z) ? 1 : 0); // (outside it is lowered already)
  const ys = new Float32Array(cols * rows), lakes = new Uint8Array(cols * rows);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const k = j * cols + i, x = minX + i * cell, z = minZ + j * cell;
    let h = heights[k];
    if (onHole(hole, x, z)) h = innerHeight(x, z);
    const drop = curvatureDrop(x, z, CITY_RADIUS);
    ys[k] = h - drop;
    // A lake is perfectly level in the survey (the four neighbours written out: an array of them for each of the
    // ~670,000 nodes was ~270 MB of garbage, which an iPhone's Safari kept)
    const hk = heights[k];
    const flat = !((i + 1 < cols && Math.abs(heights[k + 1] - hk) > 0.25) || (i > 0 && Math.abs(heights[k - 1] - hk) > 0.25) ||
      (j + 1 < rows && Math.abs(heights[k + cols] - hk) > 0.25) || (j > 0 && Math.abs(heights[k - cols] - hk) > 0.25));
    lakes[k] = flat ? 1 : 0;
  }
  // The hole on the grid, and the tiles: each axis cut at the hole's edges, then into near-equal runs of <= `tile` cells
  const { i0: hi0, i1: hi1, j0: hj0, j1: hj1 } = ringHole(grid, hole), { xs, zs } = ringCuts(grid, hole, tile);
  const meshes = [];
  // A block of the ring's nodes [i0, i1] x [j0, j1] as geometry (positions, shading normals, altitude, lake)
  const block = (i0, i1, j0, j1) => {
    const nc = i1 - i0 + 1, nr = j1 - j0 + 1;
    const positions = new Float32Array(nc * nr * 3), normals = new Float32Array(nc * nr * 3), altitudes = new Float32Array(nc * nr), lake = new Float32Array(nc * nr);
    const local = new Float32Array(nc * nr);
    for (let r = 0; r < nr; r++) for (let c = 0; c < nc; c++) {
      const i = i0 + c, j = j0 + r, k = j * cols + i, v = r * nc + c;
      positions[v * 3] = minX + i * cell; positions[v * 3 + 1] = ys[k]; positions[v * 3 + 2] = minZ + j * cell;
      local[v] = ys[k];
      const hl = ys[j * cols + Math.max(0, i - 1)], hr = ys[j * cols + Math.min(cols - 1, i + 1)];
      const hu = ys[Math.max(0, j - 1) * cols + i], hd = ys[Math.min(rows - 1, j + 1) * cols + i];
      const nx = (hl - hr) / (2 * cell), nz = (hu - hd) / (2 * cell), len = Math.hypot(nx, 1, nz);
      normals[v * 3] = nx / len; normals[v * 3 + 1] = 1 / len; normals[v * 3 + 2] = nz / len;
      altitudes[v] = heights[k]; lake[v] = lakes[k];
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    g.setAttribute('aAltitude', new THREE.BufferAttribute(altitudes, 1));
    g.setAttribute('aLake', new THREE.BufferAttribute(lake, 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return { g, nc, nr, local, lake };
  };
  let slice = performance.now();
  for (let tj = 0; tj + 1 < zs.length; tj++) for (let ti = 0; ti + 1 < xs.length; ti++) {
    const i0 = xs[ti], i1 = xs[ti + 1], j0 = zs[tj], j1 = zs[tj + 1];
    let out = 0, left = 0; // (its cells in the hole, and the others)
    const fitted = [];
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) if (inHole(i, j)) out++; else { left++; if (sides?.(i, j)) fitted.push([i, j]); }
    if (!left) continue;
    if (waitForFrame && performance.now() - slice >= 6) {
      await waitForFrame();
      slice = performance.now();
    }
    let { g, nc, nr, local, lake } = block(i0, i1, j0, j1);
    // Land and lake triangles (all three corners level) share the vertices; in full detail the lakes take the city's
    // water material so that the Davosersee runs on seamlessly, further off the ground's own lake shading draws them.
    let { index, levels, secondary } = gridLevels(nc - 1, nr - 1, local, steps, { quantile: LOD_QUANTILE, secondary: (a, b, c) => lake[a] && lake[b] && lake[c], fine: fitted.length || inUse ? (a, b, c, d) => inUse?.(i0 + a, i0 + b, j0 + c, j0 + d) || fitted.some(([i, j]) => i >= i0 + a && i < i0 + b && j >= j0 + c && j < j0 + d) : null, skip: fitted.length ? (a, b) => sides(i0 + a, j0 + b) > 0 : null, hole: out ? (a, b, c) => inHole(i0 + a, j0 + c) : null });
    if (!QUALITY.surroundingsFull) { ({ g, index, levels } = coarseLevels(g, index, levels)); secondary = []; } // (the lakes: the land's shading)
    if (fitted.length) ({ g, index, levels } = addSeam(g, index, levels, fitted, grid, sides, surface));
    g.setIndex(new THREE.BufferAttribute(index, 1));
    g.setDrawRange(levels[0].start, levels[0].count);
    const land = new THREE.Mesh(g, materials.land);
    land.receiveShadow = true;
    land.userData.lodLevels = levels;
    land.userData.lodTolerance = LOD_TOLERANCE;
    land.onBeforeRender = drawLevel;
    land.userData.ring = `${i0}/${j0}`; // (its aerial picture, js/swissimage.js drapeSurroundings)
    meshes.push(land);
    if (secondary.length) {
      const w = new THREE.BufferGeometry();
      for (const name of ['position', 'normal', 'aAltitude', 'aLake']) w.setAttribute(name, g.attributes[name]);
      w.setIndex(new THREE.BufferAttribute(nc * nr > 65535 ? new Uint32Array(secondary) : new Uint16Array(secondary), 1));
      w.boundingSphere = g.boundingSphere; w.boundingBox = g.boundingBox;
      const water = new THREE.Mesh(w, materials.lake);
      // (only while the land around it is in full detail)
      water.onBeforeRender = lakeDrawer(levels, g.boundingBox, land);
      meshes.push(water);
    }
  }
  // The blind along the hole's edge: upright between the ring's surface, straight from node to node there, and the finer one
  // inside, `under` metres on below the lower of them. Seen from both sides.
  const pos = [], alt = [], n = Math.max(2, Math.round(cell / (seam ? SEAM_BLIND : BLIND))), P = { x: 0, z: 0 };
  const side = (i, j, di, dj) => { // (from node (i, j) to its neighbour)
    const a = ys[j * cols + i], b = ys[(j + dj) * cols + i + di];
    let last = null;
    for (let m = 0; m <= n; m++) {
      const f = m / n;
      P.x = minX + (i + di * f) * cell; P.z = minZ + (j + dj * f) * cell;
      const part = Math.min(SEAM - 1, Math.floor(f * SEAM)), post = (k) => (k % SEAM ? surface(minX + (i + di * k / SEAM) * cell, minZ + (j + dj * k / SEAM) * cell) : k ? b : a);
      const ring = seam ? post(part) + (post(part + 1) - post(part)) * (f * SEAM - part) : a + (b - a) * f, fine = m % n ? innerHeight(P.x, P.z) - curvatureDrop(P.x, P.z, CITY_RADIUS) : ring, now = { x: P.x, z: P.z, hi: Math.max(ring, fine), lo: Math.min(ring, fine) - under, gap: ring - fine };
      if (last && Math.abs(last.gap) + Math.abs(now.gap) > 0.1) {
        for (const [l, r] of [[last, now], [now, last]]) for (const [v, y] of [[l, l.lo], [r, r.lo], [r, r.hi], [l, l.lo], [r, r.hi], [l, l.hi]]) { pos.push(v.x, y, v.z); alt.push(y); }
      }
      last = now;
    }
  };
  for (let j = hj0; j < hj1; j++) for (let i = hi0; i < hi1; i++) {
    if (!inHole(i, j)) continue;
    if (!inHole(i - 1, j)) side(i, j, 0, 1);
    if (!inHole(i + 1, j)) side(i + 1, j, 0, 1);
    if (!inHole(i, j - 1)) side(i, j, 1, 0);
    if (!inHole(i, j + 1)) side(i, j + 1, 1, 0);
  }
  const blind = new THREE.BufferGeometry(), count = alt.length;
  blind.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  blind.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from({ length: count * 3 }, (_, k) => (k % 3 === 1 ? 1 : 0)), 3)); // (lit as the ground)
  blind.setAttribute('aAltitude', new THREE.BufferAttribute(new Float32Array(alt), 1));
  blind.setAttribute('aLake', new THREE.BufferAttribute(new Float32Array(count), 1));
  blind.computeBoundingSphere(); blind.computeBoundingBox();
  const blindMesh = new THREE.Mesh(blind, materials.land);
  blindMesh.name = 'surroundings blind';
  blindMesh.receiveShadow = true;
  meshes.push(blindMesh);
  return meshes;
}

// Meadows and larch-and-spruce woods up to the tree line (~2100 m around Davos), rock above it, snow on the gentler slopes of the high Alps, lakes.
// The colours (linear) and how much of the land is wooded at which height and steepness are measured in the aerial picture of the land round
// the map (data/swissimage-around/), which this goes on from: of the steep slopes below 1900 m some 70 %, of the level ground a third.
function createMaterial() {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.95, metalness: 0 });
  const altitude = attribute('aAltitude', 'float').add(FRAME.H0);
  const lake = smoothstep(0.6, 1.0, attribute('aLake', 'float'));
  const broad = mx_noise_float(positionWorld.xz.mul(0.0017)), middle = mx_noise_float(positionWorld.xz.mul(0.006)), fine = middle.mul(0.5).add(0.5);
  const slope = float(1).sub(normalWorld.y), away = positionWorld.sub(cameraPosition).length();
  // (small clearings and tongues of wood, as far as they can be told apart; none on the phone)
  const grain = QUALITY.simpleMaterials ? float(0) : mx_noise_float(positionWorld.xz.mul(0.021)).mul(smoothstep(30000, 9000, away));
  const wood = smoothstep(-0.05, 0.05, broad.mul(0.55).add(middle.mul(0.45)).add(grain.mul(0.3)).add(smoothstep(0.0, 0.16, slope).mul(0.26)).sub(0.1).sub(smoothstep(1800, 2250, altitude).mul(0.55)));
  const meadow = mix(vec3(0.1, 0.15, 0.06), vec3(0.15, 0.205, 0.105), fine), alp = mix(vec3(0.115, 0.125, 0.07), vec3(0.16, 0.165, 0.11), fine);
  const lowland = mix(mix(meadow, alp, smoothstep(1750, 2100, altitude)), vec3(0.03, 0.036, 0.025), wood);
  const rock = mix(vec3(0.115, 0.114, 0.097), vec3(0.17, 0.168, 0.145), fine);
  // Winter (season.js): the snowline drops to the valley floors; woods (the dark patches below ~2100 m) keep a dusting only
  // (in summer only the glaciers' height is white: the peaks round Davos are bare, as the aerial picture beside them has them)
  const lineLow = mix(float(3050), float(700), winter), lineHigh = mix(float(3350), float(1100), winter);
  const snowline = smoothstep(lineLow, lineHigh, altitude.add(fine.mul(250))).mul(smoothstep(mix(float(0.55), float(0.75), winter), 0.3, slope));
  const wooded = wood.mul(winter).mul(0.6);
  const ground = mix(mix(lowland, rock, smoothstep(2250, 2700, altitude.add(fine.mul(200)))), vec3(0.85, 0.88, 0.92), snowline.mul(float(1).sub(wooded)));
  // (the lakes further off, where the water material gives way to this one: frozen and snowed over in winter, freezeWater)
  m.colorNode = mix(ground, mix(vec3(0.03, 0.07, 0.09), vec3(0.62, 0.67, 0.72), winter), lake);
  m.roughnessNode = mix(float(0.95), mix(float(0.12), float(0.55), winter), lake);
  return m;
}

/**
 * Where the coarse relief of a phone is drawn in full all the same: along the mapped area's edge (its woods run on some
 * hundred metres) and under the railways, roads and houses beyond it. They lie on the relief's 64 m triangles
 * (js/terrain-around.js), and at every fourth node only half of them were under the ground.
 */
function usedCells(grid, hole) {
  const { cols, rows, cell, minX, minZ } = grid, C = cols - 1, R = rows - 1, on = new Uint8Array(C * R), EDGE = 6;
  const { i0, i1, j0, j1 } = ringHole(grid, hole), inHole = ringInHole(grid, hole);
  for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
    if (!inHole(i, j) || (inHole(i - 1, j) && inHole(i + 1, j) && inHole(i, j - 1) && inHole(i, j + 1))) continue;
    for (let b = Math.max(0, j - EDGE); b <= Math.min(R - 1, j + EDGE); b++) for (let a = Math.max(0, i - EDGE); a <= Math.min(C - 1, i + EDGE); a++) on[b * C + a] = 1;
  }
  const mark = (x, z) => {
    const i = Math.floor((x - minX) / cell), j = Math.floor((z - minZ) / cell);
    if (i >= 0 && j >= 0 && i < C && j < R) on[j * C + i] = 1;
  };
  const beyond = (x, z) => !onHole(hole, x, z);
  for (const { pts } of [...DAVOS_DATA.railways, ...DAVOS_DATA.roads]) for (let k = 2; k < pts.length; k += 2) {
    const ax = pts[k - 2], az = pts[k - 1], bx = pts[k], bz = pts[k + 1];
    if (!beyond(ax, az) && !beyond(bx, bz)) continue;
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 10) || 1;
    for (let s = 0; s <= n; s++) mark(ax + (bx - ax) * s / n, az + (bz - az) * s / n);
  }
  for (const { ring } of DAVOS_DATA.buildings) for (let k = 0; k < ring.length; k += 2) mark(ring[k], ring[k + 1]);
  return (a, b, c, d) => {
    for (let j = c; j < d; j++) for (let i = a; i < b; i++) if (on[j * C + i]) return true;
    return false;
  };
}

export async function buildSurroundings(scene, waitForFrame) {
  const [mid, far] = parseRings(TERRAIN.aroundFile); // (loaded with the terrain, js/terrain.js)
  const materials = { land: createMaterial(), lake: freezeWater(createWaterMaterial(), { all: true }) };
  const group = new THREE.Group();
  group.name = 'surroundings';
  group.userData.terrain = 'absolute';
    const midBox = { minX: mid.minX, maxX: mid.maxX, minZ: mid.minZ, maxZ: mid.maxZ };
  const near = await ringMeshes(mid, TERRAIN, groundHeight, materials, 6, { inUse: QUALITY.surroundingsFull ? null : usedCells(mid, TERRAIN), seam: true, waitForFrame });
  group.add(...near);
  drapeSurroundings(near); // (the pictures come in by and by)
  if (waitForFrame) await waitForFrame();
  group.add(...await ringMeshes(far, midBox, (x, z) => gridHeight(mid, x, z), materials, 40, { steps: [1, 2, 4, 8, 16], waitForFrame }));
  // (one shader per material: the precompile pass builds it once, main.js)
  const first = new Map();
  for (const mesh of group.children) {
    if (first.has(mesh.material)) mesh.userData.sharesPipelineWith = first.get(mesh.material);
    else first.set(mesh.material, mesh);
  }
  scene.add(group);
  return group;
}
