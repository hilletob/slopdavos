import * as THREE from 'three/webgpu';
import * as D from './guferstrasse-data.js';
import { houseGroup } from './house-group.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';

export { HOUSES, BURIED, CHURCH } from './guferstrasse-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './guferstrasse-data.js';

// The houses of Monstein's village centre, of Lücher, Rotsch, the Hauderalp and the Oberalp rebuilt by hand
// (js/guferstrasse-data.js), grouped by hamlet: in the village the old church with its grey tower and shingled cone, the
// BierVision brewery in the old dairy with its red boards on the front to the Hauptstrasse, the Hotel Ducan with its shingled
// storeys and its long balconies, the carpentry, the fire station, the Walser houses and barns along the Guferstrasse, the
// Hauptstrasse and the Chäscher, the new houses at Guferstrasse 12 and 12a and the annex dug into the slope north of
// Guferstrasse 10; at Lücher by the Monsteinerstrasse a stable and a barn; the farmhouses, houses and barns of Rotsch; the alp
// huts of the Hauderalp and the stables of the Oberalp; standing in for their swissBUILDINGS3D volumes, which the streamed
// tiles drew as the town's generic houses: each building's surveyed volumes and its pitched roofs as the survey has them, its
// render's colour, dark logs over the Walser houses' whitewashed ground floors, silver-grey logs over the alp huts' rubble
// feet, larch on the new houses, dark boards over the barns' rubble feet, windows drawn by the walls' material with their
// house's shutters, balconies on the valley side, doors, garage and hay doors, chimneys (js/house-group.js). The one building
// the shared engine cannot draw alone is the old church: its small round-arched windows, the round window in its west gable and
// the open belfry of dark boards under the tower's flared cone are a mesh of their own here (the frames, the boards, the
// openings and the dark panes in vertex colours) beside the engine's. (The church St. Peter with its clock tower is
// js/kirchenstrasse.js's.) The quarter keeps under 18,000 triangles; on the phone every material is one of SIMPLE_SKINS' and
// the atlas (the brewery's boards) is left out.
// (the hotel's and the restaurant's hanging signs are js/shops.js's; no lift and no railway station stands here: the RhB
// station Davos Monstein is js/rhb-stations.js's, down in the gorge)

const QUARTER = houseGroup(D, {
  name: 'Guferstrasse',
  atlas: {
    cells: D.ATLAS, size: D.ATLAS_SIZE,
    paint: ({ g, cell }) => {
      // (the brewery's boards: white capitals on a red-orange board with a dark edge)
      cell('brauerei', (w, h) => {
        g.fillStyle = '#3a1a10'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#c4431c'; g.fillRect(4, 4, w - 8, h - 8);
        g.fillStyle = '#f6efe2'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = `700 ${Math.round(h * 0.56)}px 'Helvetica Neue', Arial, sans-serif`;
        g.fillText('BRAUEREI', w / 2, h * 0.54);
      });
    }
  }
});
export const { doorSill, outlineColliders } = QUARTER;

// --- The old church's own pieces -----------------------------------------------------------------------------------------------
const C = D.CHURCH;
const CHURCH_INDEX = D.HOUSES.findIndex((h) => h.id === C.id);
const COL = { frame: [0.36, 0.36, 0.35], boards: [0.09, 0.06, 0.04], opening: [0.025, 0.02, 0.015] };

/**
 * The old church's pieces as flat triangle lists: `trim` ({ p, c }: positions and vertex colours; the windows' frames, the
 * belfry's boards and openings) and `glass` ({ p }: the panes). Each triangle runs counter-clockwise seen from the side it faces.
 */
export function churchTris() {
  const trim = { p: [], c: [] }, glass = { p: [], c: [] };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  // a triangle facing `out` (a direction), its corners turned round if they face the other way
  const tri = (L, a, b, c, out, col) => {
    const n = cross(sub(b, a), sub(c, a));
    const pts = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] >= 0 ? [a, b, c] : [a, c, b];
    for (const q of pts) { L.p.push(...q); L.c.push(...col); }
  };
  const fan = (L, pts, out, col) => { for (let i = 1; i + 1 < pts.length; i++) tri(L, pts[0], pts[i], pts[i + 1], out, col); };
  const quad = (L, a, b, c, d, out, col) => { tri(L, a, b, c, out, col); tri(L, a, c, d, out, col); };
  // (a polygon in a wall's plane: [s, y] points, `o` out of the wall)
  const onFront = (F, o) => ([s, y]) => { const [x, z] = D.onWall(F, s, o); return [x, y, z]; };
  const outOf = (F) => [F.n[0], 0, F.n[1]];
  const disc = (F, s, y, r, o, n = 10) => Array.from({ length: n }, (_, k) => onFront(F, o)([s + r * Math.cos((2 * k * Math.PI) / n), y + r * Math.sin((2 * k * Math.PI) / n)]));

  // the small round-arched windows along the nave: a grey frame round each, the pane over it
  const W = C.windows;
  for (const side of ['south', 'north']) {
    const F = D.wallFrame(...C[side]);
    for (const s of W[side]) {
      fan(trim, D.roundArch(W.half + 0.1, W.sill - 0.1, W.spring).map(([u, y]) => onFront(F, 0.02)([s + u, y])), outOf(F), COL.frame);
      fan(glass, D.roundArch(W.half, W.sill, W.spring).map(([u, y]) => onFront(F, 0.035)([s + u, y])), outOf(F), [1, 1, 1]);
    }
  }
  // the round window in the west gable
  const Fw = D.wallFrame(...C.west), mid = Fw.len / 2;
  fan(trim, disc(Fw, mid, C.oculus.y, C.oculus.r + 0.12, 0.02), outOf(Fw), COL.frame);
  fan(glass, disc(Fw, mid, C.oculus.y, C.oculus.r, 0.035), outOf(Fw), [1, 1, 1]);
  // the tower's belfry under the flared cone: a band of dark boards on each face, its opening darker in it
  const B = C.belfry;
  for (const edge of C.tower) {
    const F = D.wallFrame(...edge), out = outOf(F), e = 0.02;
    quad(trim, ...[[e, B.y0], [F.len - e, B.y0], [F.len - e, B.y1], [e, B.y1]].map(onFront(F, 0.03)), out, COL.boards);
    const m = F.len / 2;
    quad(trim, ...[[m - B.half, B.open0], [m + B.half, B.open0], [m + B.half, B.open1], [m - B.half, B.open1]].map(onFront(F, 0.05)), out, COL.opening);
  }
  return { trim, glass };
}

function churchMeshes() {
  const { trim, glass } = churchTris();
  // (one mesh: the panes dark in the trim's vertex colours; the quarter keeps to eight meshes)
  const p = [...trim.p, ...glass.p], c = [...trim.c, ...glass.p.map((_, i) => PANE[i % 3])];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, SIMPLE_SKINS.plain([1, 1, 1], 0.6, 0.05, { vertexColors: true }));
  m.name = 'Guferstrasse church';
  return [m];
}
const PANE = [0.045, 0.055, 0.065];

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand within
 * 0.4 m of the walls); the garage north of Hauptstrasse 15.2 and the annex north of Guferstrasse 10, which OpenStreetMap lacks,
 * get colliders along their outlines. `options` pass through to the shared engine (the streamer of
 * js/residential-buildings.js); with the streamer the church's cell gets the church's own pieces as it is built.
 */
export function buildGuferstrasse(scene, options = {}) {
  const { streamer } = options;
  if (streamer && CHURCH_INDEX >= 0) {
    const relay = {
      add: (houses, district) => streamer.add(houses, {
        ...district,
        build: (target, selection) => {
          const group = district.build(target, selection);
          if (selection.includes(CHURCH_INDEX)) group.add(...churchMeshes());
          return group;
        }
      })
    };
    return QUARTER.build(scene, { ...options, streamer: relay });
  }
  const out = QUARTER.build(scene, options);
  if (CHURCH_INDEX >= 0 && (!options.indices || options.indices.includes(CHURCH_INDEX))) out.group.add(...churchMeshes());
  return out;
}
