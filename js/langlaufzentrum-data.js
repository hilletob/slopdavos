// The Langlaufzentrum Dario Cologna (Talstrasse, Davos Platz; js/langlaufzentrum.js): the cross-country centre at the
// trail field west of the Kindergarten Herti, a two-storey timber block with the deck along its front. Pure data and
// frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (tile 11/1750/1012): batch 3 the block (31 × 16 m, its flat roof at y −6.53 over a floor
// on −17.75, the roof's slab 0.6 m out over the walls on every side), batches 0 and 4 the deck before its west front
// (a slab at the ground, 2.4 m deep, from 9 m short of the north corner to the south end). Batch 5 is the Kindergarten
// Herti (w1033525998), which meets the block's south wall: not rebuilt here. OpenStreetMap: w37221732, its outline
// taking in the deck (2 m off the west wall). The look after web photographs: from the trail field north-west of it
// in winter (the north end with three garage doors under a lean-to, the west front with a row of windows upstairs, two
// high windows downstairs at its north end, then the deck under a long canopy on timber brackets with the door and the
// glazed fronts behind it), from the field straight before the west front (the name on a pale board under the eave
// over its north end, ten three-light windows upstairs, the canopy at mid-height), close under its north end (the
// name over big timber-framed windows) and from the car park on the east (the vertical larch boards over a dark
// plinth, small deep-set windows, a tall narrow one, the name on a board in two lines). A photo of a long larch front
// with a round end and flags on its roof is the tourist office on the Talstrasse, not this house. The east wall's
// north part, the upper storey on the east and the south, and the north end's upper storey are guessed.
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

export const FLOOR = -17.75; // the ground floor (the lowest ground round it, on the west)
export const TOP = -6.53; // the flat roof's top
export const SOFFIT = TOP - 0.36; // the eave's underside (the walls end there)
export const BASE = FLOOR - 1.6; // how far down the walls reach

export const LANGLAUFZENTRUM = {
  osm: 'w37221732',
  // swissBUILDINGS3D's buildings (their centres): the block; the deck (batches 0 and 4 share it)
  exclude: [{ x: 369.5, z: -337, r: 3 }, { x: 365.8, z: -329.6, r: 3 }],
  // The block's walls at the ground (world x, z): its corners north-west, north-east, south-east, south-west
  corners: { nw: [357.2, -348.4], ne: [371.3, -353.6], se: [381.8, -325.5], sw: [367.7, -320.2] },
  // The roof's slab over them, 0.6 m out (the same corners)
  eave: [[356.6, -348.7], [371.6, -354.3], [382.4, -325.2], [367.4, -319.6]],
  // The deck before the west front: from where it starts along the wall (`from`, its corner on the wall) to the south
  // corner, out to the line the kindergarten's west wall continues; its boards at least `lift` over the floor and 10 cm
// over the highest ground under them (js/langlaufzentrum.js deckTop)
  deck: { ring: [[358.0, -339.3], [360.3, -340.1], [367.7, -320.2], [365.6, -319.5]], lift: 0.15 },
  // The canopies (m along their wall, m out of it, heights over the floor at the wall and at the edge)
  canopies: [
    { wall: 'west', s0: 8.86, s1: 30.09, out: 2.6, atWall: 5.75, atEdge: 5.4, brackets: [9.05, 12.05, 15.05, 18.05, 21.05, 24.05, 27.05, 29.9] },
    { wall: 'north', s0: 2.4, s1: 14.95, out: 2.0, atWall: 4.7, atEdge: 4.35, brackets: [2.6, 6.65, 10.55, 14.75] }
  ],
  // The deck's railing on its outer edge (m along the edge from its north end; open before the door and at both ends)
  rails: [[3.4, 8.6], [10.8, 18.6]],
  railHeight: 1.0,
  // The trail map's board on two posts before the west front's north part (m along the wall, m out of it)
  mapBoard: { s: 7.4, out: 1.6, w: 1.5, y0: 0.9, y1: 2.0 }
};

// The walls, `a` on the left for someone standing before them
const K = LANGLAUFZENTRUM.corners;
export const WALLS = {
  west: { a: K.nw, b: K.sw }, // towards the trail field
  north: { a: K.ne, b: K.nw }, // the garage doors
  east: { a: K.se, b: K.ne }, // towards the car park
  south: { a: K.sw, b: K.se } // on the kindergarten
};
export const frameOf = (wall) => wallFrame(WALLS[wall].a, WALLS[wall].b);

// The openings in each wall: s0–s1 m along it, y0–y1 m over the floor (`ground: true`: from the ground along it);
// `lights` the panes across, `kind` window, door, garage or glazing (big panes to the deck's level)
const ribbon = (len, n, bay, w, y0, y1, lights = 3) => Array.from({ length: n }, (_, k) => {
  const c = len / 2 + (k - (n - 1) / 2) * bay;
  return { kind: 'window', s0: c - w / 2, s1: c + w / 2, y0, y1, lights };
});
const UP = { y0: 6.6, y1: 8.8 }; // the upper storey's windows
export function openings(wall) {
  const len = frameOf(wall).len;
  if (wall === 'west') return [
    ...ribbon(len, 10, 3.0, 2.2, UP.y0, UP.y1),
    // downstairs, north of the deck: two high windows
    { kind: 'window', s0: 1.5, s1: 3.8, y0: 2.4, y1: 3.4, lights: 3 },
    { kind: 'window', s0: 4.3, s1: 6.6, y0: 2.4, y1: 3.4, lights: 3 },
    // under the canopy: the door, a window, the glazed fronts of the shop and the bar
    { kind: 'door', s0: 10.2, s1: 11.7, y0: 0, y1: 2.7, lights: 1, ground: true },
    { kind: 'window', s0: 12.8, s1: 14.7, y0: 1.2, y1: 3.0, lights: 2 },
    ...[15.4, 18.2, 21.0, 23.7, 26.5].map((s) => ({ kind: 'glazing', s0: s, s1: s + 2.25, y0: 0.9, y1: 3.2, lights: 2 }))
  ];
  if (wall === 'north') return [3.0, 6.9, 10.8].map((s) => ({ kind: 'garage', s0: s, s1: s + 3.4, y0: 0, y1: 3.6, lights: 1, ground: true }));
  if (wall === 'east') return [
    // (from the car park: the tall narrow window by the south corner, two small ones, then the board)
    { kind: 'window', s0: 1.65, s1: 2.15, y0: 1.6, y1: 3.1, lights: 1 },
    { kind: 'window', s0: 3.8, s1: 4.45, y0: 2.3, y1: 3.2, lights: 1 },
    { kind: 'window', s0: 5.5, s1: 6.15, y0: 2.3, y1: 3.2, lights: 1 },
    // (the rest guessed: more small windows, a side door, the upper storey's row)
    ...[11.6, 13.4, 15.2, 21.8, 23.6, 25.4, 27.2].map((s) => ({ kind: 'window', s0: s, s1: s + 0.65, y0: 2.3, y1: 3.2, lights: 1 })),
    { kind: 'door', s0: 18.0, s1: 19.2, y0: 0, y1: 2.5, lights: 1, ground: true },
    ...ribbon(len, 8, 3.6, 1.6, UP.y0, UP.y1, 2)
  ];
  // the south wall over the kindergarten: three windows upstairs (guessed)
  return ribbon(len, 3, 4.2, 2.2, UP.y0, UP.y1);
}

// The name boards: on the west front over its north end under the eave (one line), on the east wall by the car park
// (two lines, 1.6 m over the car park, which lies 0.8 m over the floor); s along the wall, y over the floor
export const BOARDS = [
  { wall: 'west', key: 'west', s0: 1.1, s1: 10.7, y0: 9.45, y1: 10.05 },
  { wall: 'east', key: 'east', s0: 7.1, s1: 10.4, y0: 2.4, y1: 3.225 }
];

/** The outline the player's walls stand on: the block at the ground (the deck is low enough to step onto) */
export const footprint = () => [K.nw, K.ne, K.se, K.sw].map((q) => [...q]);

/** A point's distance from the segment p–q */
export function segDist(p, q, x, z) {
  const dx = q[0] - p[0], dz = q[1] - p[1], l2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / l2));
  return Math.hypot(x - p[0] - t * dx, z - p[1] - t * dz);
}

/** The deck's outer edge as a frame (its north end on the left for someone standing before it, facing west) */
export const deckEdge = () => { const r = LANGLAUFZENTRUM.deck.ring; return wallFrame(r[0], r[3]); };

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
