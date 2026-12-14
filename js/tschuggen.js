import * as THREE from 'three/webgpu';
import * as D from './tschuggen-data.js';
import { houseGroup } from './house-group.js';
import { groundHeight } from './terrain.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';

export { HOUSES, BURIED, CHAPEL } from './tschuggen-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './tschuggen-data.js';

// The houses along the Flüelapassstrasse up the Flüela valley rebuilt by hand (js/tschuggen-data.js), grouped by hamlet: the
// barns, the alp hut and the holiday hut of Dörfji; the Gasthaus Alpenrose with its name on the wall to the road, its rear
// wing, its garage, the house Alpenrose across the road, its stable and the small house in the Alperosewald; the barns, the
// alp hut, the house and the new stable of Schindelboda; the alp hut and the barns of Engialp and the new stable at
// Flüelapassstrasse 31a; the farmhouse, the barn and the stable of Flüelapassstrasse 31; the holiday hut Flüela Bergmad, the
// alp hut and the long stable of the Flüelameder alp; at Tschuggen the Gasthaus zum Tschuggen with its name and its grey
// frieze, its barn wing and its hall, the chapel Maria zum Schnee and the huts above it; the Wägerhus and its barn, the
// Wägerhütta and the house Passhöhe on the pass; standing in for their swissBUILDINGS3D volumes, which the streamed tiles drew
// as the town's generic houses: each building's surveyed volumes and its pitched roofs as the survey has them, its render's
// colour, dark or silver-grey logs over the Walser houses' and alp huts' whitewashed or rubble ground floors, larch on the
// chalets and the new stables, dark boards over the barns' rubble feet, windows drawn by the walls' material with their
// house's shutters, balconies on the valley side, doors, garage and hay doors, chimneys (js/house-group.js). The one building
// the shared engine cannot draw alone is the chapel: its pointed windows, its pointed door with the round window over it,
// the landing and the steps down from the door, and its ridge turret (a grey metal foot, a belfry of dark weathered boards
// with a louvred opening and a gable on each side, the dark spire and the gilt cross) are a mesh of their own here, two
// meshes (the turret, the door and the steps in vertex colours; the panes) beside the engine's. The quarter keeps under
// 18,000 triangles; on the phone every material is one of SIMPLE_SKINS' and the atlas (the inns' names, the frieze) is left out.
// (the Passhotel Flüela Hospiz is js/flueela-hospiz.js's; no lift or railway station stands here)

const QUARTER = houseGroup(D, {
  name: 'Tschuggen',
  atlas: {
    cells: D.ATLAS, size: D.ATLAS_SIZE,
    paint: ({ g, cell }) => {
      // (the Gasthaus zum Tschuggen's name as its front has it: grey letters, a tall serif capital each word, on its pink render)
      cell('tschuggen', (w, h) => {
        g.fillStyle = '#8a8580'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = `500 ${Math.round(h * 0.42)}px Georgia, 'Times New Roman', serif`;
        g.fillText('GASTHAUS zum', w / 2, h * 0.27);
        g.fillText('TSCHUGGEN', w / 2, h * 0.75);
      });
      // (the Gasthaus Alpenrose's name: dark red capitals on a white band)
      cell('alpenrose', (w, h) => {
        g.fillStyle = '#f2efe6'; g.fillRect(0, h * 0.08, w, h * 0.84);
        g.fillStyle = '#6e1a16'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = `700 ${Math.round(h * 0.58)}px 'Helvetica Neue', Arial, sans-serif`;
        g.fillText('GASTHAUS ALPENROSE', w / 2, h * 0.53);
      });
      // (the Engadin sgraffito frieze under the top storey: grey blocks and a running line, on transparent ground)
      cell('frieze', (w, h) => {
        g.fillStyle = '#9a9690';
        g.fillRect(0, h * 0.06, w, h * 0.1); g.fillRect(0, h * 0.84, w, h * 0.1);
        for (let x = 0; x < w; x += 16) g.fillRect(x + 3, h * 0.28, 8, h * 0.44);
      });
    }
  }
});
export const { doorSill, outlineColliders } = QUARTER;

// --- The chapel's own pieces ---------------------------------------------------------------------------------------------------
const C = D.CHAPEL;
const CHAPEL_INDEX = D.HOUSES.findIndex((h) => h.id === C.id);
const COL = {
  metal: [0.3, 0.31, 0.32], boards: [0.1, 0.068, 0.045], louvre: [0.025, 0.022, 0.02], spire: [0.05, 0.055, 0.06],
  gilt: [0.62, 0.46, 0.12], frame: [0.52, 0.52, 0.5], door: [0.2, 0.085, 0.04], tread: [0.38, 0.37, 0.35], stone: [0.25, 0.24, 0.22]
};

/**
 * The chapel's pieces as flat triangle lists: `trim` ({ p, c }: positions and vertex colours; the turret, the frames, the
 * door, the steps) and `glass` ({ p }: the panes). Each triangle runs counter-clockwise seen from the side it faces.
 */
export function chapelTris() {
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
  const walls = { front: D.wallFrame(...C.front), south: D.wallFrame(...C.south), north: D.wallFrame(...C.north) };

  // the pointed windows: a pale stone frame round each, the pane over it
  const W = C.windows;
  for (const F of [walls.south, walls.north]) {
    for (const at of W.at) {
      const s = F.len * at;
      fan(trim, D.pointedArch(W.half + 0.09, W.sill - 0.09, W.spring).map(([u, y]) => onFront(F, 0.02)([s + u, y])), outOf(F), COL.frame);
      fan(glass, D.pointedArch(W.half, W.sill, W.spring).map(([u, y]) => onFront(F, 0.035)([s + u, y])), outOf(F), [1, 1, 1]);
    }
  }
  // the pointed door in the front, its frame, the round window over it
  const Fr = walls.front, mid = Fr.len / 2;
  fan(trim, D.pointedArch(C.door.half + 0.15, C.terrace, C.door.spring).map(([u, y]) => onFront(Fr, 0.02)([mid + u, y])), outOf(Fr), COL.frame);
  fan(trim, D.pointedArch(C.door.half, C.terrace, C.door.spring).map(([u, y]) => onFront(Fr, 0.04)([mid + u, y])), outOf(Fr), COL.door);
  // (the two leaves' joint)
  quad(trim, ...[[mid - 0.02, C.terrace], [mid + 0.02, C.terrace], [mid + 0.02, C.door.spring + 0.95], [mid - 0.02, C.door.spring + 0.95]].map(onFront(Fr, 0.05)), outOf(Fr), COL.louvre);
  const ring = (r, o) => Array.from({ length: 12 }, (_, k) => onFront(Fr, o)([mid + r * Math.cos((k * Math.PI) / 6), C.oculus.y + r * Math.sin((k * Math.PI) / 6)]));
  fan(trim, ring(C.oculus.r + 0.1, 0.02), outOf(Fr), COL.frame);
  fan(glass, ring(C.oculus.r, 0.035), outOf(Fr), [1, 1, 1]);

  // the landing and the steps down from the door: each a block of stone from under the ground to its tread
  const blocks = [{ s0: 0, s1: C.steps.landing, top: C.terrace }, ...D.chapelSteps(groundHeight)];
  const h = C.steps.half, P = (s, o, y) => { const [x, z] = D.onWall(Fr, s, o); return [x, y, z]; };
  const n3 = outOf(Fr), u3 = [Fr.u[0], 0, Fr.u[1]];
  for (const Bk of blocks) {
    let low = Infinity;
    for (const s of [mid - h, mid, mid + h]) for (const o of [Bk.s0, Bk.s1]) low = Math.min(low, groundHeight(...D.onWall(Fr, s, o)));
    const y0 = low - 0.3, y1 = Bk.top;
    quad(trim, P(mid - h, Bk.s0, y1), P(mid + h, Bk.s0, y1), P(mid + h, Bk.s1, y1), P(mid - h, Bk.s1, y1), [0, 1, 0], COL.tread);
    quad(trim, P(mid - h, Bk.s1, y0), P(mid + h, Bk.s1, y0), P(mid + h, Bk.s1, y1), P(mid - h, Bk.s1, y1), n3, COL.stone);
    quad(trim, P(mid + h, Bk.s0, y0), P(mid + h, Bk.s1, y0), P(mid + h, Bk.s1, y1), P(mid + h, Bk.s0, y1), u3, COL.stone);
    quad(trim, P(mid - h, Bk.s0, y0), P(mid - h, Bk.s1, y0), P(mid - h, Bk.s1, y1), P(mid - h, Bk.s0, y1), u3.map((v) => -v), COL.stone);
  }

  // the ridge turret over the choir: corners in its own frame (su along the nave, sv across it)
  const T = C.turret, tu = T.u, tv = [-tu[1], tu[0]];
  const at = (su, sv, y) => [T.x + tu[0] * su + tv[0] * sv, y, T.z + tu[1] * su + tv[1] * sv];
  const dirOf = (su, sv) => [tu[0] * su + tv[0] * sv, 0, tu[1] * su + tv[1] * sv];
  const SIDES = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  // (a square's four sides from y0 to y1, `half` out of the middle)
  const sides = (half, y0, y1, col) => {
    for (const [a, b] of SIDES) {
      const c0 = [a * half - b * half, b * half + a * half], c1 = [a * half + b * half, b * half - a * half];
      quad(trim, at(c0[0], c0[1], y0), at(c1[0], c1[1], y0), at(c1[0], c1[1], y1), at(c0[0], c0[1], y1), dirOf(a, b), col);
    }
  };
  const foot = T.half - 0.1;
  sides(foot, T.foot, T.base, COL.metal);
  sides(T.half, T.base, T.belfry, COL.boards);
  quad(trim, at(-T.half, -T.half, T.base), at(T.half, -T.half, T.base), at(T.half, T.half, T.base), at(-T.half, T.half, T.base), [0, -1, 0], COL.boards);
  // (a louvred opening in each side of the belfry)
  for (const [a, b] of SIDES) {
    const o = T.half + 0.02, w = 0.4, y0 = T.base + 0.55, y1 = T.belfry - 0.45;
    const p = (s, y) => at(a * o - b * s, b * o + a * s, y);
    quad(trim, p(-w, y0), p(w, y0), p(w, y1), p(-w, y1), dirOf(a, b), COL.louvre);
  }
  // (a gable on each side, the cross-gabled roof over them: the four gables' ridges meeting at the middle, its eaves 0.15 m out)
  for (const [a, b] of SIDES) {
    const p = (s, y) => at(a * T.half - b * s, b * T.half + a * s, y);
    tri(trim, p(-T.half, T.belfry), p(T.half, T.belfry), p(0, T.gable), dirOf(a, b), COL.boards);
  }
  const H = T.half + 0.15, k = (T.gable - T.belfry) / T.half, low = T.gable - k * H;
  for (const [a, b] of SIDES) for (const side of [-1, 1]) {
    const m = at(a * H, b * H, T.gable), c = at(a * H - b * side * H, b * H + a * side * H, low);
    tri(trim, at(0, 0, T.gable), m, c, [0, 1, 0], COL.spire);
  }
  // (the spire: eight sides from inside the gables' roof to its tip; the cross over it)
  const r = 0.62, y0 = T.gable - 0.5;
  for (let i = 0; i < 8; i++) {
    const a0 = (i * Math.PI) / 4 + Math.PI / 8, a1 = a0 + Math.PI / 4, d = dirOf(Math.cos((a0 + a1) / 2), Math.sin((a0 + a1) / 2));
    tri(trim, at(r * Math.cos(a0), r * Math.sin(a0), y0), at(r * Math.cos(a1), r * Math.sin(a1), y0), at(0, 0, T.spire), [d[0], 0.3, d[2]], COL.spire);
  }
  // (a gilt bar: a box in the turret's frame, its four sides and its top)
  const bar = (su0, su1, sv0, sv1, ya, yb) => {
    const c = [[su1, sv0], [su1, sv1], [su0, sv1], [su0, sv0]];
    for (let i = 0; i < 4; i++) {
      const [p0, p1] = [c[i], c[(i + 1) % 4]], d = dirOf(...SIDES[i]);
      quad(trim, at(p0[0], p0[1], ya), at(p1[0], p1[1], ya), at(p1[0], p1[1], yb), at(p0[0], p0[1], yb), d, COL.gilt);
    }
    quad(trim, ...c.map(([a, b]) => at(a, b, yb)), [0, 1, 0], COL.gilt);
  };
  bar(-0.04, 0.04, -0.04, 0.04, T.spire - 0.2, T.cross);
  bar(-0.04, 0.04, -0.32, 0.32, T.cross - 0.55, T.cross - 0.47);
  return { trim, glass };
}

function chapelMeshes() {
  const { trim, glass } = chapelTris();
  const mesh = (L, material, name) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(L.p, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(L.c, 3));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, material);
    m.name = `Tschuggen chapel ${name}`;
    return m;
  };
  return [
    mesh(trim, SIMPLE_SKINS.plain([1, 1, 1], 0.75, 0.05, { vertexColors: true }), 'trim'),
    // (the panes: pale frosted glass by day; the stained glass lit faintly from within at night)
    mesh(glass, SIMPLE_SKINS.glow([0.34, 0.4, 0.42], 0.3, 0.1, [1.0, 0.74, 0.45], 0.35), 'glass')
  ];
}

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); every building here OpenStreetMap has, so no outline of its own; the chapel's steps are left
 * without colliders (the player climbs the slope beside them). `options` pass through to the shared engine (the streamer of
 * js/residential-buildings.js); with the streamer the chapel's cell gets the chapel's own pieces as it is built.
 */
export function buildTschuggen(scene, options = {}) {
  const { streamer } = options;
  if (streamer && CHAPEL_INDEX >= 0) {
    const relay = {
      add: (houses, district) => streamer.add(houses, {
        ...district,
        build: (target, selection) => {
          const group = district.build(target, selection);
          if (selection.includes(CHAPEL_INDEX)) group.add(...chapelMeshes());
          return group;
        }
      })
    };
    return QUARTER.build(scene, { ...options, streamer: relay });
  }
  const out = QUARTER.build(scene, options);
  if (CHAPEL_INDEX >= 0 && (!options.indices || options.indices.includes(CHAPEL_INDEX))) out.group.add(...chapelMeshes());
  return out;
}
