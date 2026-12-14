import * as THREE from 'three/webgpu';
import * as D from './ortolfistrasse-data.js';
import { houseGroup } from './house-group.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';

export { HOUSES, BURIED } from './ortolfistrasse-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './ortolfistrasse-data.js';

// The houses, farms, barns and works of Glaris south towards Monstein rebuilt by hand (js/ortolfistrasse-data.js), grouped
// by hamlet: the hut and the barn of Rüti and the Alphütte Rüti above Glaris; the farms, the stable with its silo and the
// sheds of the Sädelstrasse; Wohnhaus Ardüs and the farms of the Zügenwaldstrasse towards Monstein; in Glaris the church of
// St. Nikolaus with its churchyard wall, the old farmhouses, Haus Altein and the new houses of flats along the
// Ortolfistrasse; the power station of Glaris and the farms by the Landwasser at the Landwasserstrasse; the Alte Mühle and
// the farms of the Büdemjistrasse; the farms of the Rotschstrasse; in place of their swissBUILDINGS3D volumes, which the
// streamed tiles drew as the town's generic houses: each building's surveyed volumes and its pitched roofs as the survey
// has them, its render's colour, dark logs over the Walser houses' whitewashed ground floors, larch boards on the chalets
// and the new houses of flats, dark boards over the barns' and stables' rubble or concrete feet, windows drawn by the walls'
// material from their uv with the shutters of their house or the dark frames of today, balconies storey by storey on the
// valley side (their parapets one panel drawn by the walls' material, no rods), doors, garage and hay doors, chimneys
// (js/house-group.js). The one thing the shared engine has no skin for is the church's spire of green copper: a mesh of its
// own laid 4 cm over the surveyed spire's slabs. The quarter keeps under 18,000 triangles; on the phone every material is
// one of SIMPLE_SKINS'.

const QUARTER = houseGroup(D, { name: 'Ortolfistrasse' });
export const { doorSill, outlineColliders } = QUARTER;

// The church of St. Nikolaus: its tower's part and the spire over it
const CHURCH = D.HOUSES.findIndex((h) => h.id === 'w221132561');
const SPIRE_ROOF = CHURCH < 0 ? null : D.HOUSES[CHURCH].roofs[D.HOUSES[CHURCH].parts.find((p) => p.timber === 'none' && p.roof !== undefined)?.roof];
/** The spire's copper (linear) */
export const COPPER = [0.075, 0.2, 0.15];

/** The spire's triangles laid `lift` m out along their own normals over the surveyed ones (flat arrays of nine) */
export function spireTris(lift = 0.04) {
  if (!SPIRE_ROOF) return [];
  return SPIRE_ROOF.tris.map((t) => {
    const a = t.slice(0, 3), b = t.slice(3, 6), c = t.slice(6, 9);
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const len = Math.hypot(...n) || 1;
    n = n.map((q) => q / len);
    if (n[1] < 0) n = n.map((q) => -q);
    return [a, b, c].flatMap((p) => [p[0] + n[0] * lift, p[1] + n[1] * lift, p[2] + n[2] * lift]);
  });
}

function spireMesh() {
  const tris = spireTris();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, SIMPLE_SKINS.snowRoof(COPPER, 0.6, 0.3));
  mesh.name = 'Ortolfistrasse spire';
  return mesh;
}

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); the buildings OpenStreetMap does not have (two sheds, the churchyard wall) return their
 * outlines' walls. With the streamer of js/residential-buildings.js the church's cell gets the spire as it is built.
 */
export function buildOrtolfistrasse(scene, options = {}) {
  const { streamer } = options;
  if (streamer && SPIRE_ROOF) {
    const relay = {
      add: (houses, district) => streamer.add(houses, {
        ...district,
        build: (target, selection) => {
          const group = district.build(target, selection);
          if (selection.includes(CHURCH)) group.add(spireMesh());
          return group;
        }
      })
    };
    return QUARTER.build(scene, { ...options, streamer: relay });
  }
  const out = QUARTER.build(scene, options);
  if (SPIRE_ROOF && (!options.indices || options.indices.includes(CHURCH))) out.group.add(spireMesh());
  return out;
}
