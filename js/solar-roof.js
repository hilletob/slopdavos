import * as THREE from 'three/webgpu';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder } from './building-kit.js';
import { wallFrame } from './spital-data.js';

// js/solar-roof.js
// The folding solar roof over the basins of the sewage works at the Höfjistrasse: fields of panels in shallow folds on
// steel posts, high enough to drive under, and the two pale housings they fold into. Outline and fields from SWISSIMAGE
// (2025) and OpenStreetMap; its height and its posts are estimated. One can walk under it: only the posts stand in the way.

const ID = 'w1531317226', CORNER = [-3016.5, 4337.6], U = [0.8184, 0.5747], V = [-0.5747, 0.8184];
const DECK = 5.4, FOLD = 0.14, PANEL = 1.2, STRIP = 2.55;
// fields of panels and the housings: [from, to] across and along
const FIELDS = [[0.3, 22, 0, 23.2], [0.3, 22, 29.5, 49.2], [0.3, 17.6, 51, 78.8], [18.2, 35.4, 51, 78.8]], HOUSINGS = [[-5.4, 22.3, 23.4, 29.2], [0, 35.7, 79, 83.4]];
const POSTS = [...[0.4, 11.6, 23.2, 29.4, 39.4, 49.4].flatMap((v) => [[0.3, v], [22, v]]), ...[51, 60.2, 69.5, 78.9].flatMap((v) => [[0.3, v], [17.9, v], [35.4, v]])];

const at = (u, v) => [CORNER[0] + u * U[0] + v * V[0], CORNER[1] + u * U[1] + v * V[1]];
const box = (u0, u1, v0, v1) => [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)];

excludeBuildings([{ x: -3032.2, z: 4383.5, r: 3 }]);
SURVEYED_FOOTPRINTS.set(ID, POSTS.map(([u, v]) => box(u - 0.16, u + 0.16, v - 0.16, v + 0.16)));

/** Builds the roof into `scene`. Returns { group, colliders } (the posts' walls come from their outlines) */
export function buildSolarRoof(scene) {
  const B = new Builder({ name: 'Solar roof' }), root = new THREE.Group();
  const y = Math.max(...POSTS.map(([u, v]) => groundHeight(...at(u, v)))) + DECK;
  // a box over a stretch of the plan, its four sides and its lid (and what one sees from below)
  const slab = (u0, u1, v0, v1, y0, y1, colour) => {
    const a = at(u0, (v0 + v1) / 2), b = at(u1, (v0 + v1) / 2), F = wallFrame(a, b), h = (v1 - v0) / 2;
    B.box('steel', F, 0, F.len, -h, h, y0, y1, colour);
  };
  const STEEL = [0.34, 0.35, 0.36], PALE = [0.5, 0.52, 0.53];
  for (const [u, v] of POSTS) slab(u - 0.13, u + 0.13, v - 0.13, v + 0.13, groundHeight(...at(u, v)) - 0.5, y - 0.1, STEEL);
  for (const [u0, u1, v0, v1] of FIELDS) {
    for (const v of [v0, v1]) slab(u0, u1, v - 0.1, v + 0.1, y - 0.34, y - 0.06, STEEL);
    for (const u of [u0, u1]) slab(u - 0.1, u + 0.1, v0, v1, y - 0.34, y - 0.06, STEEL);
    const n = Math.round((u1 - u0) / STRIP), w = (u1 - u0) / n, m = 2 * Math.round((v1 - v0) / PANEL / 2), d = (v1 - v0) / m;
    for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) {
      const [a, b] = [u0 + i * w + 0.1, u0 + (i + 1) * w - 0.1], [s, t] = [v0 + k * d + 0.03, v0 + (k + 1) * d - 0.03];
      const [ys, yt] = k % 2 ? [y + FOLD, y] : [y, y + FOLD], p = [[...at(a, s), ys], [...at(b, s), ys], [...at(b, t), yt], [...at(a, t), yt]].map(([x, z, h]) => [x, h, z]);
      B.quad('panels', p[3], p[2], p[1], p[0]);
    }
  }
  for (const [u0, u1, v0, v1] of HOUSINGS) slab(u0, u1, v0, v1, y - 0.1, y + 0.75, PALE);
  root.name = 'Solar roof';
  root.userData.terrain = 'absolute';
  root.add(...B.meshes({
    steel: SIMPLE_SKINS.plain([1, 1, 1], 0.6, 0.2, { vertexColors: true }),
    panels: SIMPLE_SKINS.plain([0.03, 0.036, 0.055], 0.25, 0.3, { side: THREE.DoubleSide })
  }));
  scene.add(root);
  return { group: root, colliders: [] };
}
