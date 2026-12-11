// The Passhotel Flüela Hospiz on the Flüelapass (2383 m; js/flueela-hospiz.js): its volumes and roofs as surveyed, the
// floors, every window, door and painted crown, the terrace on its rubble-stone base before the front. Pure data and
// frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (tile 11/1801/962, batch 0: the house under its cross-gabled roof; batch 2: the low
// flat-roofed restaurant annex on its lake side), heights in the world frame (y = m a.s.l. − 1558, js/davos-frame.js).
// The house is an L of two gabled blocks of one height (eaves 834.2, ridges 837.3): the north block (12.3 × 20 m) with
// its ridge across the road and a gable on it, and the south block (13.6 × 11.2 m) with its ridge along the road and a
// gable to the south-south-east, the front everyone photographs from the road: the name painted in its white cartouche,
// the terrace before it over the meadow falling to the Schottensee. Between the two blocks on the road side the
// forecourt with the round-arched gate in the north block. OpenStreetMap's footprint is w207590513; it stands up to
// 1.1 m off the surveyed walls. The look after web photographs (reference only): the front and the road side from the
// Flüelastrasse to the south-east and from the car park across it (cream rough plaster, dark brown shutters, white
// painted quoins and window crowns, the terrace's board railing on its rubble base, the timber annex), a close-up of the
// name. The west and north sides (towards the lake and up the pass) are on no photograph.
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

// The house's own frame: from the survey's west corner (P1), s along its long lake-side wall to the south-south-east,
// t across it to the east-north-east (towards the road)
const ORIGIN = [9130.7, 4753.6];
const U = (() => { const dx = 14.6, dz = 18.4, l = Math.hypot(dx, dz); return [dx / l, dz / l]; })(); // (to the survey's P6)
const N = [U[1], -U[0]];
/** A point of the house's frame (s, t) in the world ([x, z]) */
export const at = (s, t) => [ORIGIN[0] + U[0] * s + N[0] * t, ORIGIN[1] + U[1] * s + N[1] * t];
/** The house's frame (s, t) of a world point */
export const toLocal = (x, z) => { const dx = x - ORIGIN[0], dz = z - ORIGIN[1]; return [dx * U[0] + dz * U[1], dx * N[0] + dz * N[1]]; };
const R2 = (p) => p.map((v) => Math.round(v * 100) / 100);

export const FLUEELA_HOSPIZ = {
  // swissBUILDINGS3D's two buildings (their centres): left out of the streamed tiles (batch 1, the kiosk "Passhöhe"
  // across the road, stays)
  exclude: [{ x: 9143.4, z: 4756.6, r: 3 }, { x: 9140.1, z: 4768.7, r: 3 }],
  osm: 'w207590513',
  base: 820.8, // how far down the walls reach (the meadow lies at 822.0–823.5 on the lake side)
  floor: 825.0, // the ground floor's floor: the forecourt's and the terrace's level, the road's (824.8–824.9)
  eave: 834.2,
  ridge: 837.3,
  roofT: 0.25, // the roof's thickness: the walls end under it
  eaveOut: 0.9, // the north block's eaves out of its walls; the south block's follow from it (one eave height all round)
  vergeOut: 0.8, // the gables' verges
  // The two blocks (s, t): the north one's ridge at s 6.15 (along t), the south one's at t 6.8 (along s), meeting it
  north: { s0: 0, s1: 12.3, t0: 0, t1: 20, ridge: 6.15 },
  south: { s0: 12.3, s1: 23.5, t0: 0, t1: 13.6, ridge: 6.8 },
  // the annex: timber walls, glazed towards the terrace and the lake, a flat roof
  annex: { s0: 12.75, s1: 22.7, t0: -4.1, t1: 0, top: 830.9, glass: [825.9, 828.7] },
  // The floors: the windows' sills and heads and half widths (the ground floor, the first, the gables' lofts, and the
  // row over the annex's roof on the lake side)
  rows: [
    { y0: 826.0, y1: 827.7, half: 0.5 },
    { y0: 829.8, y1: 831.55, half: 0.5 },
    { y0: 833.6, y1: 835.2, half: 0.4 },
    { y0: 831.4, y1: 832.85, half: 0.45 }
  ],
  // The walls (a on the left for someone looking at them from outside; s, t), `gable` the d of the apex over it
  walls: [
    { id: 'front', a: [23.5, 0], b: [23.5, 13.6], gable: 6.8, block: 'south' }, // the south block's gable to the SSE
    { id: 'road-south', a: [23.5, 13.6], b: [12.3, 13.6], block: 'south' }, // its eaves side on the forecourt (ENE)
    { id: 'gate', a: [12.3, 13.6], b: [12.3, 20], block: 'north' }, // the north block's side on the forecourt (SSE)
    { id: 'road-north', a: [12.3, 20], b: [0, 20], gable: 6.15, block: 'north' }, // its gable on the road (ENE)
    { id: 'pass', a: [0, 20], b: [0, 0], block: 'north' }, // its eaves side up the pass (WNW)
    { id: 'lake-north', a: [0, 0], b: [12.3, 0], gable: 6.15, block: 'north' }, // its gable to the lake (WSW)
    { id: 'lake-south', a: [12.3, 0], b: [23.5, 0], block: 'south' } // the south block's eaves over the annex (WSW)
  ],
  annexWalls: [
    { id: 'annex-front', a: [22.7, -4.1], b: [22.7, 0], glass: [[0.35, 3.75]] },
    { id: 'annex-lake', a: [12.75, -4.1], b: [22.7, -4.1], glass: [[0.5, 3.1], [3.6, 6.35], [6.85, 9.45]] },
    { id: 'annex-back', a: [12.75, 0], b: [12.75, -4.1], glass: [] }
  ],
  // The openings, per wall: d along it (m from a), the row, `kind` (window; door; group: the three-light window of
  // the front's ground floor; arched: the road side's door in its white arch; gate: the round-arched gate), `crown`
  // the white paint over it (tri: a pointed gable; arch: a half disc)
  openings: {
    front: [
      { d: 3.8, row: 0, kind: 'group' }, { d: 8.3, row: 0, kind: 'door', crown: 'tri' }, { d: 11.3, row: 0, crown: 'arch' },
      { d: 2.3, row: 1 }, { d: 5.3, row: 1 }, { d: 8.3, row: 1 }, { d: 11.3, row: 1 },
      { d: 5.2, row: 2 }, { d: 8.4, row: 2 }
    ],
    'road-south': [
      { d: 2.0, row: 0, crown: 'tri' }, { d: 5.4, row: 0, kind: 'arched' }, { d: 8.8, row: 0, crown: 'tri' },
      { d: 2.0, row: 1 }, { d: 5.4, row: 1 }, { d: 8.8, row: 1 }
    ],
    gate: [{ d: 3.7, row: 0, kind: 'gate' }, { d: 3.2, row: 1 }],
    'road-north': [
      { d: 2.6, row: 0, crown: 'tri' }, { d: 6.15, row: 0, crown: 'tri' }, { d: 9.7, row: 0, crown: 'tri' },
      { d: 2.6, row: 1 }, { d: 6.15, row: 1 }, { d: 9.7, row: 1 }, { d: 4.55, row: 2 }, { d: 7.75, row: 2 }
    ],
    pass: [2.8, 6.4, 10.0, 13.6, 17.2].flatMap((d) => [{ d, row: 0 }, { d, row: 1 }]),
    'lake-north': [
      { d: 2.6, row: 0 }, { d: 6.15, row: 0 }, { d: 9.7, row: 0 }, { d: 2.6, row: 1 }, { d: 6.15, row: 1 }, { d: 9.7, row: 1 },
      { d: 4.55, row: 2 }, { d: 7.75, row: 2 }
    ],
    'lake-south': [{ d: 2.6, row: 3 }, { d: 5.6, row: 3 }, { d: 8.6, row: 3 }]
  },
  door: { half: 0.55, top: 827.55 }, // the front's door onto the terrace
  arched: { half: 0.6, spring: 827.4 }, // the road side's door (its arch's radius its half width)
  gateway: { half: 1.3, spring: 827.3 },
  group: { lights: [[-1.75, -0.95], [-0.8, 0.8], [0.95, 1.75]] }, // the three lights' spans round its middle
  // The name in its cartouche: on the front's gable, over the road side's door
  names: [
    { wall: 'front', d: 6.8, w: 5.0, y0: 832.3, y1: 833.08 },
    { wall: 'road-south', d: 5.4, w: 3.2, y0: 828.3, y1: 828.8 }
  ],
  // The rosettes painted over the front's three-light window and over the gate
  rosettes: [{ wall: 'front', d: 3.8, y: 828.2, r: 0.22 }, { wall: 'gate', d: 3.7, y: 829.25, r: 0.22 }],
  // The white quoins at the corners seen from the road and the lake (s, t), up to the eaves
  quoins: [[23.5, 0], [23.5, 13.6], [12.3, 20], [0, 20], [0, 0]],
  // The terrace before the front and the annex: its deck at the floor's level on a rubble-stone base (s, t), the
  // board railing round its front and its lake end (open to the forecourt at its east end)
  deck: { s0: 22.7, s1: 27.5, t0: -6.0, t1: 12.8 },
  railHeight: 1.1,
  // the base's openings on its front (t): a door and two small windows into the cellar
  cellar: [{ t: -1.0, kind: 'door' }, { t: -4.4, kind: 'window' }, { t: 3.6, kind: 'window' }],
  // The chimneys (s, t)
  chimneys: [[19.4, 7.3], [5.6, 15.5]],
  // the bench by the road side's door (d along it)
  bench: [3.2, 4.4]
};

const H = FLUEELA_HOSPIZ;
// the slopes: the north block's across s, the south block's across t; the south block's eaves out so far that both
// meet at one height at the valleys' tips
export const SLOPE = { north: (H.ridge - H.eave) / (H.north.ridge - H.north.s0), south: (H.ridge - H.eave) / (H.south.ridge - H.south.t0) };
export const SOUTH_OUT = ((H.north.ridge + H.eaveOut) * SLOPE.north) / SLOPE.south - H.south.ridge;

/** The north block's roof over s, the south block's over t (the top of the tiles) */
export const northRoof = (s) => H.ridge - Math.abs(s - H.north.ridge) * SLOPE.north;
export const southRoof = (t) => H.ridge - Math.abs(t - H.south.ridge) * SLOPE.south;

/**
 * The roof's planes: { id, block, poly: [[s, t] …] (convex), y(s, t) }, and its outer edges (eaves and verges:
 * [[s, t], [s, t], out] each, `out` [ds, dt] away from the roof)
 */
export function roofPlanes() {
  const n = H.north, so = H.south, eo = H.eaveOut, vo = H.vergeOut, sb = SOUTH_OUT;
  const J = [n.ridge, so.ridge], tipN = [n.s1 + eo, so.t1 + sb], tipS = [n.s1 + eo, -sb];
  const yN = (s) => northRoof(s), yS = (s, t) => southRoof(t);
  const planes = [
    { id: 'north-west', block: 'north', poly: [[-eo, -sb], [n.ridge, -sb], [n.ridge, n.t1 + vo], [-eo, n.t1 + vo]], y: yN },
    { id: 'north-east', block: 'north', poly: [J, tipN, [n.s1 + eo, n.t1 + vo], [n.ridge, n.t1 + vo]], y: yN },
    { id: 'north-lake', block: 'north', poly: [[n.ridge, -sb], tipS, J], y: yN },
    { id: 'south-road', block: 'south', poly: [J, [so.s1 + vo, so.ridge], [so.s1 + vo, so.t1 + sb], tipN], y: yS },
    { id: 'south-lake', block: 'south', poly: [J, tipS, [so.s1 + vo, -sb], [so.s1 + vo, so.ridge]], y: yS }
  ];
  const edges = [
    [[-eo, n.t1 + vo], [-eo, -sb], [-1, 0]], // the pass side's eaves
    [[-eo, -sb], [n.ridge, -sb], [0, -1]], [[n.ridge, -sb], tipS, [0, -1]], [tipS, [so.s1 + vo, -sb], [0, -1]], // the lake side
    [[so.s1 + vo, -sb], [so.s1 + vo, so.ridge], [1, 0]], [[so.s1 + vo, so.ridge], [so.s1 + vo, so.t1 + sb], [1, 0]], // the front's verges
    [[so.s1 + vo, so.t1 + sb], tipN, [0, 1]], // the south block's eaves on the forecourt
    [tipN, [n.s1 + eo, n.t1 + vo], [1, 0]], // the north block's over the gate
    [[n.s1 + eo, n.t1 + vo], [n.ridge, n.t1 + vo], [0, 1]], [[n.ridge, n.t1 + vo], [-eo, n.t1 + vo], [0, 1]] // the road gable's verges
  ];
  return { planes, edges };
}

/** The roof's height over (s, t) (the top of the tiles), or null off it */
export function roofAt(s, t) {
  let best = null;
  for (const p of roofPlanes().planes) if (inPoly(p.poly, s, t)) { const y = p.y(s, t); if (best === null || y > best) best = y; }
  return best;
}
function inPoly(poly, s, t) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = [poly[i], poly[j]];
    if ((a[1] > t) !== (b[1] > t) && s < ((b[0] - a[0]) * (t - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}

/** A wall's frame (wallFrame of its corners in the world) with its top over d (under the roof) and its length */
export function wallOf(w) {
  const F = wallFrame(at(...w.a), at(...w.b));
  const k = SLOPE[w.block], top = (d) => (w.gable === undefined ? H.eave : H.ridge - Math.abs(d - w.gable) * k) - H.roofT;
  return { ...w, F, top };
}
export const walls = () => H.walls.map(wallOf);
export const annexWalls = () => H.annexWalls.map((w) => ({ ...w, F: wallFrame(at(...w.a), at(...w.b)) }));

/** An opening's outline on its wall: [d0, d1, y0, y1] (the shutters included), for the tests and the layout */
export function openingBox(o) {
  const r = H.rows[o.row];
  if (o.kind === 'group') return [o.d + H.group.lights[0][0] - 0.12, o.d + H.group.lights[2][1] + 0.12, r.y0 - 0.1, r.y1 + 0.75];
  if (o.kind === 'door') return [o.d - H.door.half - 0.55, o.d + H.door.half + 0.55, H.floor, H.door.top + 1.0];
  if (o.kind === 'arched') return [o.d - H.arched.half - 0.18, o.d + H.arched.half + 0.18, H.floor, H.arched.spring + H.arched.half + 0.18];
  if (o.kind === 'gate') return [o.d - H.gateway.half - 0.22, o.d + H.gateway.half + 0.22, H.floor, H.gateway.spring + H.gateway.half + 0.22];
  const sh = r.half * 0.95;
  const up = o.crown === 'tri' ? 0.85 : o.crown === 'arch' ? r.half + 0.3 : 0.1;
  return [o.d - r.half - 0.05 - sh, o.d + r.half + 0.05 + sh, r.y0 - 0.1, r.y1 + up];
}

/** The outline the walls stand on at the ground (the player's walls, js/landmarks.js): one ring round both blocks and
 *  the annex */
export function groundOutline() {
  const n = H.north, so = H.south, a = H.annex;
  return [[n.s0, n.t0], [a.s0, a.t1], [a.s0, a.t0], [a.s1, a.t0], [a.s1, a.t1], [so.s1, so.t0], [so.s1, so.t1], [so.s0, so.t1], [n.s1, n.t1], [n.s0, n.t1]]
    .map((p) => R2(at(...p)));
}
export const groundOutlines = () => [groundOutline()];
/** Is (x, z) inside the house (the blocks or the annex)? */
export const inHouse = (x, z) => pointInRing(groundOutline(), x, z);

/** The terrace's deck as a ring (world [x, z]): before the front and the annex */
export function deckRing() {
  const D = H.deck, so = H.south;
  return [[D.s0, D.t0], [D.s1, D.t0], [D.s1, D.t1], [so.s1, D.t1], [so.s1, 0], [D.s0, 0]].map((p) => R2(at(...p)));
}
/** The railing's runs (world [a, b]): along the front, the lake end, the stub back to the annex */
export function railRuns() {
  const D = H.deck;
  return [[[D.s1, D.t1], [D.s1, D.t0]], [[D.s1, D.t0], [D.s0, D.t0]], [[D.s0, D.t0], [D.s0, H.annex.t0]]].map(([p, q]) => [at(...p), at(...q)]);
}

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
