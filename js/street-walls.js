// js/street-walls.js — the retaining walls along the streets: where the ground beside a carriageway steps by metres
// (tools/street-walls.mjs finds the steps in the 2 m terrain model), the terrain is cut along the wall's line
// (js/terrain-grid.js fine.cuts: the ground at the wall's foot on one side, at its top on the other) and the wall stands
// in the cut — its face from below the foot up to the top, a coping over it, its back in the ground behind (geometry:
// js/street-walls-data.js). The Hofstrasse's ramp down to the underpass under the RhB between its two walls, the
// Tanzbühlstrasse's wall over it, the walls of the hairpins up the slopes; formed concrete (boarded, in panels), rubble
// stone for the low ones, the bare rock where a mountain road is cut into the slope.
// One merged geometry and one material per 512 m tile (the face, the coping and the rock told apart by a vertex
// attribute): a few draws and some tens of thousands of triangles for all of them, also on the phones. Solid for the
// player and the vehicles.
import * as THREE from 'three/webgpu';
import { attribute, float, floor, fract, hash, mix, mx_noise_float, positionWorld, select, smoothstep, step, uv, vec3 } from 'three/tsl';
import { TERRAIN, OVERPASSES, inOpening } from './terrain.js';
import { TOWN_DATA } from './city-config.js';
import { inWayUnder } from './underpass-parts.js';
import { QUALITY } from './quality.js';
import { KIND, wallColliders, wallLines, wallTriangles } from './street-walls-data.js';

const TILE = QUALITY.mobile ? 1536 : 512; // (a phone draws few and larger ones: 60 draws a frame for 20k triangles)

// --- Material ------------------------------------------------------------------------------------------------------------
// Concrete: the grey of a weathered wall (a new one's would pass for a plastered house), the formwork's boards every 0.5 m up the face, panels of 2.5 m a shade apart, damp streaks down
// it. Rubble: grey-brown stones in uneven courses with dark joints (as js/level-lots.js). Rock: grey with a brownish
// cast, in rough benches. The coping: a paler, smooth concrete.
let material = null;
export function wallMaterial() {
  if (material) return material; // (js/survey-walls.js has it too)
  const m = material = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0 });
  // (into the shadow map with its back faces: the face, lit at a glancing angle, does not shade itself in stripes)
  m.shadowSide = THREE.BackSide;
  const kind = attribute('aKind', 'float');
  const is = (k) => step(k - 0.5, kind).mul(step(kind, k + 0.5));
  const rubble = is(KIND.rubble), rock = is(KIND.rock), coping = is(KIND.coping);
  const CONCRETE = vec3(0.34, 0.335, 0.315), RUBBLE = vec3(0.31, 0.295, 0.27), ROCK = vec3(0.4, 0.38, 0.34), COPING = vec3(0.42, 0.415, 0.395);
  if (QUALITY.simpleMaterials) {
    m.colorNode = mix(mix(mix(CONCRETE, RUBBLE, rubble), ROCK, rock), COPING, coping);
    return m;
  }
  const U = uv().x, V = positionWorld.y;
  // concrete
  const boards = smoothstep(0.03, 0.01, fract(V.div(0.5)).sub(0.5).abs().sub(0.47).abs()).mul(0.08);
  const panel = hash(floor(U.div(2.5))).mul(0.08).add(0.92);
  const streak = smoothstep(0.55, 0.85, mx_noise_float(positionWorld.mul(vec3(0.8, 0.05, 0.8))).mul(0.5).add(0.5));
  const concrete = CONCRETE.mul(panel).mul(float(1).sub(boards)).mul(float(1).sub(streak.mul(0.22)));
  // rubble stone: courses of uneven height, stones of uneven length, each its own shade
  const row = floor(V.div(0.32)), fr = fract(V.div(0.32)), width = hash(row.mul(5.1)).mul(0.5).add(0.35);
  const off = hash(row.mul(17.3)).mul(width), stone = floor(U.add(off).div(width)), fu = fract(U.add(off).div(width));
  const shade = hash(row.mul(31.7).add(stone.mul(7.9))), tint = hash(row.mul(3.3).add(stone.mul(11.1)));
  const joint = smoothstep(0.1, 0.03, fu.min(float(1).sub(fu))).max(smoothstep(0.16, 0.05, fr.min(float(1).sub(fr))));
  const STONE = mix(RUBBLE, vec3(0.34, 0.31, 0.26), tint);
  const rubbleColour = mix(STONE.mul(0.6), STONE.mul(1.35), shade).mul(float(1).sub(joint.mul(0.7)));
  // rock: the face broken into benches and blocks, lichen-dark patches
  const n1 = mx_noise_float(positionWorld.mul(vec3(0.35, 0.9, 0.35))).mul(0.5).add(0.5), n2 = mx_noise_float(positionWorld.mul(2.7)).mul(0.5).add(0.5);
  const bench = smoothstep(0.42, 0.5, fract(V.div(1.3).add(n1.mul(0.6))));
  const rockColour = mix(ROCK.mul(0.72), ROCK.mul(1.12), n2).mul(float(1).sub(bench.mul(0.25))).mul(mix(float(1), float(0.7), smoothstep(0.6, 0.8, n1)));
  const copingColour = COPING.mul(hash(floor(U.div(1.2))).mul(0.06).add(0.94));
  m.colorNode = select(coping.greaterThan(0.5), copingColour, select(rock.greaterThan(0.5), rockColour, select(rubble.greaterThan(0.5), rubbleColour, concrete)));
  m.roughnessNode = mix(float(0.88), float(0.95), rock.add(rubble).min(1));
  return m;
}

/**
 * Builds the walls of the terrain's cuts into `scene`. Returns { group, colliders, stats: { walls, metres, triangles,
 * meshes } } (the colliders at world heights: baseY set, so liftColliders leaves them be).
 */
export function buildStreetWalls(scene) {
  const group = new THREE.Group();
  group.name = 'Street walls';
  group.userData.terrain = 'absolute'; // (its heights are the terrain's own, main.js placeOnTerrain leaves it be)
  // (the wing walls by a rail bridge's abutments end blunt: js/terrain.js OVERPASSES, tools/underpass.mjs RAIL_OVERPASS)
  const blunt = (x, z) => OVERPASSES.some((o) => {
    if (!o.rail) return false;
    const dx = x - o.x, dz = z - o.z, s = dx * o.ux + dz * o.uz, v = -dx * o.uz + dz * o.ux;
    return Math.abs(s) <= o.along + 16 && Math.abs(v) <= o.wall + 4;
  });
  // (none across a way cut into the ground, js/subways.js, or a street under the tracks, js/underpass-parts.js: it has walls of its own)
  // (its end a hand into the bank)
  const skip = (x, z) => [[0, 0], [0.35, 0], [-0.35, 0], [0, 0.35], [0, -0.35]].every(([a, b]) => inOpening(x + a, z + b)) || inWayUnder(TOWN_DATA.underpasses, x, z);
  const lines = wallLines(TERRAIN, { blunt, skip });
  const stats = { walls: lines.length, metres: 0, triangles: 0, meshes: 0 };
  if (!lines.length) return { group, colliders: [], stats };
  // per tile of the wall's first point
  const tiles = new Map();
  for (const l of lines) {
    stats.metres += l.pts[l.pts.length - 1].s;
    const key = `${Math.floor(l.pts[0].x / TILE)}/${Math.floor(l.pts[0].z / TILE)}`;
    if (!tiles.has(key)) tiles.set(key, []);
    tiles.get(key).push(l);
  }
  const material = wallMaterial();
  for (const [key, list] of tiles) {
    const t = wallTriangles(list);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(t.position, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(t.uv, 2));
    g.setAttribute('aKind', new THREE.BufferAttribute(t.kind, 1));
    g.computeVertexNormals();
    g.computeBoundingBox(); g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, material);
    mesh.name = `Street walls ${key}`;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    stats.triangles += t.position.length / 9; stats.meshes++;
  }
  scene.add(group);
  return { group, colliders: wallColliders(lines), stats };
}
