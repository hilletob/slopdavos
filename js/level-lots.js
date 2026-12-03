// js/level-lots.js — car parks on the slope that stand level on their retaining walls. OSM's car park (js/parking-data.js)
// is draped on the terrain by js/parking.js, which tilts its cars with the slope; where the real car park is a level
// terrace (a wall down to the street, cut into the slope above), its outline is registered here as a level area
// (js/terrain.js addLevelArea: surfaceHeight() is its level, so the cars, the asphalt, the bays' paint and whoever walks
// or drives on it stand level), the terrain's nodes under it are lowered to just below it, and along every stretch of
// its edge where the ground outside lies lower a retaining wall stands from the deck down into the ground (with a
// railing where the photographs show one). Solid for the player: colliders from the foot of the wall to its top.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { abs, float, floor, fract, hash, mix, positionWorld, smoothstep, uv, vec3 } from 'three/tsl';
import { PARKING_DATA } from './parking-data.js';
import { TERRAIN, addLevelArea, clearFineGround, groundHeight } from './terrain.js';
import { QUALITY } from './quality.js';

/**
 * The level car parks, by OSM id: `y` the deck's level (world frame, m a.s.l. − 1558), `wall` its look, `rail` a railing on
 * the walls. Sources: Mapillary's street photographs (2015) and the streets' heights round them.
 */
export const LEVEL_LOTS = {
  // Below the Kirchner Museum, along the Obere Strasse: a terrace on a high rubble-stone wall with a white railing,
  // level with its access at the north-west end (the Obere Strasse at −2.1 there, −5.3 at the museum's end: the wall
  // grows to ~3 m), between the street and the Grandhotel Belvédère's long wing (js/belvedere-data.js: its car park at
  // −2); photographs 370712687604732, 4544601805568387 (from the Promenade's corner, looking up the street)
  w917395715: { y: -2.0, wall: 'rubble', rail: true }
  // (the Postplatz west of the Rätia Center, w203410612, is left draped for now: it falls 3.8 m from the Promenade to the
  // Berglistutz, and a level deck at any height leaves the 8 m grid's bank across half of it — its walls unknown)
};

const WALL_THICK = 0.4, COPING = 0.12, FOOT = 3, STEP = 1; // (FOOT: down into the ground, which the lowered grid may pull below the surveyed foot)
const lots = PARKING_DATA.filter((l) => LEVEL_LOTS[l.id]);

/** The ring without its closing point, as [x, z, …] */
function openRing(ring) {
  const r = ring.slice();
  if (r.length > 4 && r[0] === r[r.length - 2] && r[1] === r[r.length - 1]) r.length -= 2;
  return { r };
}
function inRing(r, x, z) {
  let inside = false;
  for (let a = 0, b = r.length - 2; a < r.length; b = a, a += 2) {
    if ((r[a + 1] > z) !== (r[b + 1] > z) && x < ((r[b] - r[a]) * (z - r[a + 1])) / (r[b + 1] - r[a + 1]) + r[a]) inside = !inside;
  }
  return inside;
}

/** The level of the car park under (x, z) and whether it is one of these: null outside them */
export const levelLot = (id) => LEVEL_LOTS[id] || null;

// At load, before the terrain's meshes are built: the walls where the surveyed ground lies below the deck, the deck for
// surfaceHeight(), and the ground under it lowered below the deck and down to the walls' feet near them (so that the 8 m
// grid's slope from the street up to the inner nodes stays behind the wall instead of banking up in front of it)
let lowered = 0;
const RUNS = new Map();
for (const lot of lots) {
  const { y } = LEVEL_LOTS[lot.id];
  const { r } = openRing(lot.ring);
  const runs = surveyRuns(lot);
  RUNS.set(lot.id, runs);
  // (the street before a wall: the ground 6 m out, where OSM's outline leaves the sidewalk between it and the road)
  const feet = runs.flatMap((run) => run.pts.map((p) => ({ ...p, nx: run.nx, nz: run.nz, street: Math.min(p.ground, groundHeight(p.x + run.nx * 6, p.z + run.nz * 6)) })));
  addLevelArea(r, y);
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < r.length; i += 2) { minX = Math.min(minX, r[i]); maxX = Math.max(maxX, r[i]); minZ = Math.min(minZ, r[i + 1]); maxZ = Math.max(maxZ, r[i + 1]); }
  const T = TERRAIN;
  minX -= 8; maxX += 8; minZ -= 8; maxZ += 8;
  for (let j = Math.max(0, Math.floor((minZ - T.minZ) / T.cell)); j <= Math.min(T.rows - 1, Math.ceil((maxZ - T.minZ) / T.cell)); j++) {
    for (let i = Math.max(0, Math.floor((minX - T.minX) / T.cell)); i <= Math.min(T.cols - 1, Math.ceil((maxX - T.minX) / T.cell)); i++) {
      const x = T.minX + i * T.cell, z = T.minZ + j * T.cell;
      const inside = inRing(r, x, z), k = j * T.cols + i;
      let target = inside ? y - 0.1 : Infinity;
      for (const p of feet) {
        if (Math.hypot(p.x - x, p.z - z) > T.cell * 1.5) continue;
        const out = (x - p.x) * p.nx + (z - p.z) * p.nz; // (how far out of the wall)
        if (inside || (out > 0 && out < 6.5)) target = Math.min(target, p.street);
      }
      if (T.heights[k] > target) { T.heights[k] = target; lowered++; }
    }
  }
  // (the fine level at the houses' feet, js/terrain-grid.js, gives way to the lot and its walls)
  clearFineGround(minX - 8, maxX + 8, minZ - 8, maxZ + 8);
}
export const levelLotStats = () => ({ lots: lots.length, lowered });

/**
 * The retaining walls of one level car park: runs of its edge where the ground just outside lies more than 0.15 m below
 * the deck. Returns [{ pts: [{ x, z, ground }], nx, nz }] (each run along one edge, `n` its outward normal).
 */
export const wallRuns = (lot) => RUNS.get(lot.id) || surveyRuns(lot);
function surveyRuns(lot) {
  const { y } = LEVEL_LOTS[lot.id];
  const { r } = openRing(lot.ring);
  const runs = [];
  for (let i = 0; i < r.length; i += 2) {
    const ax = r[i], az = r[i + 1], bx = r[(i + 2) % r.length], bz = r[(i + 3) % r.length];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 0.5) continue;
    const ux = (bx - ax) / len, uz = (bz - az) / len;
    // (the outward normal: the side of the edge's middle that lies outside the ring)
    const out = !inRing(r, (ax + bx) / 2 + uz * 0.3, (az + bz) / 2 - ux * 0.3), nx = out ? uz : -uz, nz = out ? -ux : ux;
    const n = Math.max(1, Math.ceil(len / STEP));
    let run = null;
    for (let s = 0; s <= n; s++) {
      const t = (len * s) / n, x = ax + ux * t, z = az + uz * t;
      // (the ground a little way out, where the wall's foot meets it)
      const ground = Math.min(groundHeight(x + nx * 0.6, z + nz * 0.6), groundHeight(x + nx * 1.5, z + nz * 1.5));
      if (y - ground > 0.15) {
        if (!run) runs.push((run = { pts: [], nx, nz, ux, uz }));
        run.pts.push({ x, z, ground });
      } else run = null;
    }
  }
  return runs.filter((run) => run.pts.length >= 2);
}

let wallMaterials = null;
function materials() {
  if (wallMaterials) return wallMaterials;
  const U = uv().x, V = positionWorld.y;
  // Rubble stone, grey and brownish (the photographs: dark stones, deep joints)
  const rubble = new THREE.MeshStandardNodeMaterial({ roughness: 0.95, metalness: 0 });
  if (QUALITY.simpleMaterials) rubble.color = new THREE.Color(0.3, 0.29, 0.27);
  else {
    // (courses of uneven height and stones of uneven length: a row's own width, each stone its own shade and a little
    // speckle; the joints dark and deep)
    const row = floor(V.div(0.32)), fr = fract(V.div(0.32)), width = hash(row.mul(5.1)).mul(0.5).add(0.35);
    const off = hash(row.mul(17.3)).mul(width), cell = floor(U.add(off).div(width)), fu = fract(U.add(off).div(width));
    const shade = hash(row.mul(31.7).add(cell.mul(7.9))), tint = hash(row.mul(3.3).add(cell.mul(11.1)));
    const joint = smoothstep(0.1, 0.03, fu.min(float(1).sub(fu))).max(smoothstep(0.16, 0.05, fr.min(float(1).sub(fr))));
    const STONE = mix(vec3(0.3, 0.29, 0.27), vec3(0.33, 0.3, 0.25), tint);
    rubble.colorNode = mix(STONE.mul(0.6), STONE.mul(1.35), shade).mul(float(1).sub(joint.mul(0.7)));
  }
  const concrete = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0 });
  if (QUALITY.simpleMaterials) concrete.color = new THREE.Color(0.55, 0.55, 0.53);
  else {
    const boards = smoothstep(0.03, 0.01, abs(fract(V.div(0.5)).sub(0.5)).sub(0.47).abs()).mul(0.08);
    concrete.colorNode = vec3(0.56, 0.56, 0.54).mul(float(0.92).add(hash(floor(U.div(2.5))).mul(0.08))).mul(float(1).sub(boards));
  }
  const coping = new THREE.MeshStandardNodeMaterial({ roughness: 0.85, metalness: 0, color: new THREE.Color(0.6, 0.6, 0.58) });
  const rail = new THREE.MeshStandardNodeMaterial({ roughness: 0.6, metalness: 0, color: new THREE.Color(0.9, 0.9, 0.88) });
  return (wallMaterials = { rubble, concrete, coping, rail });
}

/**
 * The walls (and railings) of the level car parks among `lotsIn` (js/parking.js: the lots of the region being built).
 * Returns { meshes: [THREE.Mesh], colliders: [{ minX, maxX, minZ, maxZ, baseY, minY, maxY, obb }] }.
 */
export function buildLevelLots(lotsIn) {
  const faces = { rubble: [], concrete: [] }, copings = [], rails = [], colliders = [];
  for (const lot of lotsIn) {
    const spec = LEVEL_LOTS[lot.id];
    if (!spec) continue;
    const top = spec.y + COPING;
    for (const run of wallRuns(lot)) {
      const { pts, nx, nz, ux, uz } = run;
      // the outer face: from the coping down into the ground, u in metres along the run
      const pos = [], uvs = [], idx = [];
      let u = 0;
      pts.forEach((p, k) => {
        if (k) u += Math.hypot(p.x - pts[k - 1].x, p.z - pts[k - 1].z);
        pos.push(p.x, top, p.z, p.x, p.ground - FOOT, p.z);
        uvs.push(u, 1, u, 0);
        if (k) { const a = (k - 1) * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
      });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      // (wound to face outwards)
      const first = idx.slice(0, 3), [ia, ib, ic] = first.map((i) => new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]));
      const facing = new THREE.Vector3().subVectors(ib, ia).cross(new THREE.Vector3().subVectors(ic, ia));
      if (facing.x * nx + facing.z * nz < 0) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
      g.setIndex(idx);
      g.computeVertexNormals();
      faces[spec.wall === 'rubble' ? 'rubble' : 'concrete'].push(g);
      // the coping: a slab on top, the wall's thickness inwards
      const a = pts[0], b = pts[pts.length - 1], len = Math.hypot(b.x - a.x, b.z - a.z);
      const cx = (a.x + b.x) / 2 - nx * WALL_THICK / 2, cz = (a.z + b.z) / 2 - nz * WALL_THICK / 2;
      const yaw = Math.atan2(ux, uz);
      const slab = new THREE.BoxGeometry(WALL_THICK + 0.06, 0.1, len + 0.06);
      slab.rotateY(yaw); slab.translate(cx + nx * 0.03, top - 0.05, cz + nz * 0.03);
      copings.push(slab);
      // the railing: posts every ~2 m, a handrail and a middle rail
      let railTop = top;
      if (spec.rail) {
        railTop = top + 1.0;
        const posts = Math.max(1, Math.round(len / 2));
        for (let k = 0; k <= posts; k++) {
          const t = k / posts, px = a.x + (b.x - a.x) * t - nx * 0.12, pz = a.z + (b.z - a.z) * t - nz * 0.12;
          const post = new THREE.BoxGeometry(0.07, 1.0, 0.07);
          post.rotateY(yaw); post.translate(px, top + 0.5, pz);
          rails.push(post);
        }
        for (const h of [0.98, 0.5]) {
          const bar = new THREE.BoxGeometry(0.05, 0.06, len);
          bar.rotateY(yaw); bar.translate(cx + nx * (WALL_THICK / 2 - 0.12), top + h, cz + nz * (WALL_THICK / 2 - 0.12));
          rails.push(bar);
        }
      }
      // solid: from the lowest foot to the top (the railing's top where there is one), the wall's thickness
      const base = Math.min(...pts.map((p) => p.ground)), hx = len / 2, hz = WALL_THICK / 2;
      const cs = ux, sn = -uz; // (the box's long axis in the world: (cs, −sn), as js/post-coop.js)
      const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
      colliders.push({ minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: base, minY: base, maxY: railTop, obb: { cx, cz, hx, hz, cs, sn } });
    }
  }
  const M = faces.rubble.length || faces.concrete.length ? materials() : null;
  const meshes = [];
  const add = (list, material, name) => {
    if (!list.length) return;
    const mesh = new THREE.Mesh(mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)), false), material);
    list.forEach((g) => g.dispose());
    mesh.name = name; mesh.castShadow = true; mesh.receiveShadow = true;
    meshes.push(mesh);
  };
  if (M) {
    add(faces.rubble, M.rubble, 'Level lot walls (rubble)');
    add(faces.concrete, M.concrete, 'Level lot walls (concrete)');
    add(copings.map((g) => { g.deleteAttribute('uv'); return g; }), M.coping, 'Level lot copings');
    add(rails.map((g) => { g.deleteAttribute('uv'); return g; }), M.rail, 'Level lot railings');
  }
  return { meshes, colliders };
}
