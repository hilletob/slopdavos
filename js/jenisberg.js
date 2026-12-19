import * as THREE from 'three/webgpu';
import * as D from './jenisberg-data.js';
import { houseGroup } from './house-group.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { groundHeight } from './terrain.js';

export { HOUSES, BURIED } from './jenisberg-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './jenisberg-data.js';

// The houses of Davos Wiesen's upper village along the Schulhausweg, the Gässaliweg and the Bodaweg, the sawmill down by the
// station, the barns of the Mülibodaweg and the store at Hauptstrasse 2a down by the Landwasser, and the hamlet of Jenisberg
// across the gorge, rebuilt by hand (js/jenisberg-data.js), grouped by hamlet: the Walser houses, chalets, farms and the school
// with its gym of the upper village; the sawmill's store, drying shed, hall and saw hall with its silo; the barns down by the
// river; the store with its concrete tower; and Jenisberg's Walser houses, farms and barns round the Bellavista and the
// Sägässähenki, its little inn, the Gässälibeiz, and its white church with its pointed spire and its walled churchyard,
// standing in for their swissBUILDINGS3D volumes, which the streamed tiles drew as the town's generic houses: each building's
// surveyed volumes and its pitched roofs as the survey has them (dark, brown, red tiled or grey slabs, a soffit and a fascia
// board along their edges), its render's colour, dark logs over the Walser houses' whitewashed ground floors, larch on the
// chalets and the sawmill, dark or silver-grey boards over the barns' rubble feet, windows drawn by the walls' material with
// their house's shutters, a single row of them on the barns, sheds and halls, the church's walls closed but for its tall
// windows, balconies where the wall stands high enough over the slope, doors, garage, workshop and hay doors, chimneys
// (js/house-group.js). One merged mesh per material; the quarter keeps under 18,000 triangles; on the phone every material is
// one of SIMPLE_SKINS'. The one thing the shared engine has no part for is the school's covered playground, a flat roof on
// posts that OpenStreetMap's footway passes under: a mesh of its own (D.CANOPIES), its posts' colliders. (the Gässälibeiz
// keeps the name sign js/shops.js hangs on it)
// (the station Davos Wiesen is left to the streamed tiles; the Wiesener Viadukt is js/wiesener-viadukt.js)

const QUARTER = houseGroup(D, { name: 'Jenisberg' });
export const { doorSill, outlineColliders } = QUARTER;

// The roofs on posts: each one's slab and its posts, one mesh of a plain white render, and a collider round every post
/** The canopy's grey-white render (linear) */
export const CANOPY_COLOUR = [0.5, 0.5, 0.48];
/**
 * A canopy's posts: [x, z] each, set in from its edges, one at every corner and along the edges at most `spacing` apart;
 * none along an edge its house's walls carry, none on the paths under it (`clear`)
 */
export function canopyPosts(C) {
  const R = D.outwardRing(C.ring), out = [], house = D.HOUSES.find((h) => h.id === C.house);
  const toPath = (x, z) => Math.min(...C.clear.flatMap((P) => {
    const d = [];
    for (let i = 0; i + 3 < P.length; i += 2) {
      const [ax, az, bx, bz] = P.slice(i, i + 4), dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
      d.push(Math.hypot(ax + dx * t - x, az + dz * t - z));
    }
    return d;
  }));
  for (let i = 0; i < R.length; i++) {
    const F = D.wallFrame(R[i], R[(i + 1) % R.length]);
    // (the short notch where the roof meets the school's wing, and the edges along its walls: no post)
    if (F.len < 2.5 || house.parts.some((p) => D.pointInRing(p.ring, ...D.onWall(F, F.len / 2, 0.6)))) continue;
    const n = Math.max(1, Math.ceil(F.len / C.spacing));
    for (let k = 0; k <= n; k++) out.push(D.onWall(F, Math.max(0.4, Math.min(F.len - 0.4, (F.len * k) / n)), -0.4));
  }
  // (a corner's two posts, from its two edges, as one; none where the ground rises to within 2.5 m of the slab, by the school)
  const posts = [];
  for (const p of out) {
    if (!D.pointInRing(C.ring, ...p) || toPath(...p) <= 1.4 || C.top - C.thick - groundHeight(...p) < 2.5) continue;
    if (!posts.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1)) posts.push(p);
  }
  return posts;
}
const CANOPY_HOUSES = D.CANOPIES.map((C) => D.HOUSES.findIndex((h) => h.id === C.house));

function canopyMesh(list) {
  const pos = [];
  const tri = (a, b, c) => pos.push(...a, ...b, ...c);
  const quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); };
  for (const C of list) {
    const R = D.outwardRing(C.ring), y1 = C.top, y0 = C.top - C.thick;
    // (the slab: its top and its underside, its edges)
    const faces = THREE.ShapeUtils.triangulateShape(R.map(([x, z]) => new THREE.Vector2(x, z)), []);
    for (const [a, b, c] of faces) {
      const P = (k, y) => [R[k][0], y, R[k][1]];
      // (counter-clockwise from above for the top, the other way for the underside)
      const up = (R[b][0] - R[a][0]) * (R[c][1] - R[a][1]) - (R[b][1] - R[a][1]) * (R[c][0] - R[a][0]) < 0;
      if (up) { tri(P(a, y1), P(b, y1), P(c, y1)); tri(P(a, y0), P(c, y0), P(b, y0)); } else { tri(P(a, y1), P(c, y1), P(b, y1)); tri(P(a, y0), P(b, y0), P(c, y0)); }
    }
    for (let i = 0; i < R.length; i++) {
      const F = D.wallFrame(R[i], R[(i + 1) % R.length]);
      if (F.len < 0.05) continue;
      const A = R[i], B = R[(i + 1) % R.length];
      quad([B[0], y0, B[1]], [A[0], y0, A[1]], [A[0], y1, A[1]], [B[0], y1, B[1]]);
    }
    // (the posts: square, from under the ground to the slab's underside)
    const h = C.post / 2;
    for (const [x, z] of canopyPosts(C)) {
      const g = groundHeight(x, z) - 0.3;
      const c = [[x - h, z - h], [x + h, z - h], [x + h, z + h], [x - h, z + h]];
      for (let k = 0; k < 4; k++) {
        const a = c[k], b = c[(k + 1) % 4];
        quad([a[0], g, a[1]], [b[0], g, b[1]], [b[0], y0, b[1]], [a[0], y0, a[1]]);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, SIMPLE_SKINS.plain(CANOPY_COLOUR, 0.85, 0.02));
  mesh.name = 'Jenisberg canopy';
  return mesh;
}
/** The posts' colliders: a box round each, from the ground to the slab (js/buildings.js) */
export function canopyColliders() {
  return D.CANOPIES.flatMap((C) => canopyPosts(C).map(([x, z]) => {
    const h = C.post / 2 + 0.02, y0 = groundHeight(x, z) - 0.3;
    return { minX: x - h, maxX: x + h, minZ: z - h, maxZ: z + h, baseY: y0, minY: y0, maxY: C.top - C.thick, obb: { cx: x, cz: z, hx: h, hz: h, cs: 1, sn: 0 } };
  }));
}

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); the two buildings OpenStreetMap lacks (the churchyard's walls and a barn in Jenisberg) get
 * colliders along their outlines, the playground's roof one round each post. `options` pass through to the shared engine
 * (the streamer of js/residential-buildings.js: the school's cell gets the roof on posts as it is built).
 */
export function buildJenisberg(scene, options = {}) {
  const { streamer } = options;
  if (streamer) {
    // (the school's cell gets its playground's roof as it is built)
    const relay = {
      add: (houses, district) => streamer.add(houses, {
        ...district,
        build: (target, selection) => {
          const group = district.build(target, selection);
          const list = D.CANOPIES.filter((C, k) => selection.includes(CANOPY_HOUSES[k]));
          if (list.length) group.add(canopyMesh(list));
          return group;
        }
      })
    };
    const out = QUARTER.build(scene, { ...options, streamer: relay });
    return { ...out, colliders: [...out.colliders, ...canopyColliders()] };
  }
  const out = QUARTER.build(scene, options);
  const list = D.CANOPIES.filter((C, k) => !options.indices || options.indices.includes(CANOPY_HOUSES[k]));
  if (list.length) out.group.add(canopyMesh(list));
  return { ...out, colliders: [...out.colliders, ...canopyColliders()] };
}
