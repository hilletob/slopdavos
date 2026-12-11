// Bolgen Plaza (the après-ski restaurant at the foot of the Bolgen slope, Davos Platz; js/bolgen-plaza.js): its four
// volumes under their saddle roofs, the floors' grids, the cross gable and the balcony on the piste side, the white
// house's entrance on the Landwasser side, the deck with its balustrade, the bar hut and the shed. Pure data and frame
// maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (tiles 11/1745/1003 batch 0, 11/1745/1004 batches 0, 1 and 3): the walls' corners at the
// ground and the roofs' planes below (eaves and ridges), each volume a prism from under the ground up to its roof;
// heights in the world frame (y = m a.s.l. − 1558, js/davos-frame.js). The ground falls from y −23.9 on the piste side
// (south) to −25.2 on the Landwasser side (north). OpenStreetMap's footprint is w117012330 (its south wall stands 1.5 m
// south of the surveyed one). The look after photographs found on the web (event, tourism and press pages): from the
// piste in the south (the long dark log front with the cross gable, the balcony with the name, the gable of the middle
// block over the light timber annex with the bar), from a drone over the slope in the south-west (the west gable, the
// deck round the west and south fronts), from the Landwasser in the north (the white plastered house with its
// sgraffito corners, three doors under a canopy and the name painted over them, the log wing beside it), from above in
// summer (the roofs dark grey, the deck with its railing). Event tents, banners, sponsors' umbrellas and their names are
// not part of the building.
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';
import { planeThrough, roofAt } from './jschalp-data.js';

// The volumes' planes: a saddle roof's two planes through its ridge (two points at the ridge's height) and a point of
// each eave
const saddle = (r0, r1, y, e0, e1) => [planeThrough([...r0, y], [...r1, y], e0), planeThrough([...r0, y], [...r1, y], e1)];

export const STOREY = { log: 3.3, plaster: 3.6, boards: 3.3 };
// The windows drawn by each skin's material (m up from a storey's foot, half their width, their bay along the wall)
export const WIN = {
  log: { lo: 1.0, hi: 2.3, half: 0.55, bay: 2.3 },
  plaster: { lo: 1.1, hi: 2.5, half: 0.55, bay: 3.2 },
  boards: { lo: 1.05, hi: 2.45, half: 1.0, bay: 2.6 }
};

export const BOLGEN_PLAZA = {
  osm: 'w117012330',
  shop: 'n321759631', // (js/shops-data.js' "Bolgen Plaza": its hanging sign gives way to the building's own)
  // swissBUILDINGS3D's buildings (their centres): left out of the streamed tiles
  exclude: [
    { x: -465.3, z: 613.7, r: 3 }, { x: -480.7, z: 607.9, r: 3 }, { x: -472, z: 600.1, r: 3 }, { x: -466.9, z: 609.3, r: 3 }
  ],
  base: 2, // how far under a volume's floor its walls reach
  // The volumes: the walls' outline at the ground (`ring`), the roof's outline (`eaves`), its planes (the lowest over
  // each point), `floor` the ground floor's level (over the highest ground along its free walls), `skin` the walls' (dark
  // logs, white plaster, light boards), `floors` how many storeys of windows over the floor (above them the knee walls
  // and the gables, closed). The walls against another volume reach down only to its roof.
  parts: [
    // The long log block on the piste (batch 3): the ridge east–west, the deck before its south and west fronts
    { id: 'west', skin: 'log', floor: -23.75, floors: 2,
      ring: [[-479.1, 599.2], [-492.8, 605.9], [-487.6, 616.4], [-472.4, 608.9]],
      // (east of its walls the roof runs on into the valleys with the white house's and the middle block's roofs)
      eaves: [[-479.5, 598.3], [-494.1, 605.5], [-488.1, 617.7], [-470.3, 609.0], [-468.5, 605.8], [-471.0, 601.6], [-478.6, 599.6]],
      planes: saddle([-491.2, 611.3], [-472.4, 602.1], -13.9, [-488.1, 617.7, -16.4], [-494.1, 605.5, -16.4]) },
    // The white house on the Landwasser side (batch 1), the highest ridge, across the others; its gable to the north
    { id: 'north', skin: 'plaster', floor: -24.7, floors: 2,
      ring: [[-479.9, 597.5], [-469.4, 592.3], [-464.2, 602.9], [-465.4, 603.5], [-472.4, 608.9], [-479.1, 599.2]],
      eaves: [[-481.2, 597.0], [-468.9, 591.0], [-462.8, 603.3], [-465.0, 603.9], [-472.2, 609.3], [-475.1, 609.4]],
      planes: saddle([-474.9, 593.9], [-468.8, 606.3], -13.5, [-481.2, 597.0, -16.0], [-468.9, 591.0, -16.0]) },
    // The middle block (batch 0): log, its gable to the south over the annex
    { id: 'middle', skin: 'log', floor: -23.85, floors: 2,
      ring: [[-465.4, 603.5], [-462.2, 609.9], [-470.1, 613.8], [-472.4, 608.9]],
      eaves: [[-464.5, 603.0], [-460.5, 611.0], [-470.1, 615.7], [-473.3, 609.3]],
      planes: saddle([-468.9, 606.0], [-465.3, 613.4], -15.4, [-460.5, 611.0, -16.8], [-473.3, 609.3, -16.8]) },
    // The annex before it (11/1745/1003 batch 0): light boards, the bar's openings, its roof falling to the south
    { id: 'annex', skin: 'boards', floor: -23.85, floors: 1,
      ring: [[-462.2, 609.9], [-460.4, 613.6], [-468.4, 617.5], [-470.1, 613.8]],
      eaves: [[-461.8, 608.9], [-459.4, 613.9], [-468.7, 618.5], [-471.2, 613.5]],
      planes: [planeThrough([-471.2, 613.5, -16.5], [-461.8, 608.9, -16.5], [-468.7, 618.5, -18.4])] }
  ],
  // The piste's front: the long block's south wall (a its west end), the frame the deck, the cross gable and the
  // balcony are given in (s along it, o out of it towards the piste)
  front: { a: [-487.6, 616.4], b: [-472.4, 608.9] },
  // The cross gable on the long block's south roof: from s0 to s1, its front in the wall's plane, its roof's ridge at
  // `apex` out to `out` before the wall, its eaves at `eave` `overhang` past its sides; two windows in its face
  dormer: { s0: 6.7, s1: 10.3, apex: -14.05, eave: -15.3, out: 0.7, overhang: 0.45, back: -6.0, windows: [-0.6, 0.6], win: { half: 0.4, lo: 0.3, hi: 1.25 } },
  // The balcony in the corner by the middle block: the first floor's level, `out` before the wall from s0 to the corner,
  // its solid railing of boards with the name
  balcony: { s0: 12.4, s1: 16.95, out: 2.0, rail: 1.0, sign: { s0: 13.0, s1: 16.4, y0: 0.15, y1: 0.85 } },
  // The west gable's two windows (m from its middle, over the windowed floors)
  gableWindows: { at: [-0.75, 0.75], half: 0.4, lo: 0.45, hi: 1.6 },
  // The white house's north front (a its east end): two doors over the windows' places (u from the wall's middle), the
  // canopy over them, the name painted above it, the sgraffito corners and the frieze under the gable
  entrance: { a: [-469.4, 592.3], b: [-479.9, 597.5], doors: [-3.2, 0], doorHalf: 0.7, doorTop: 2.62,
    canopy: { y: 2.7, out: 1.15, from: 0.8 }, name: { w: 9.2, y0: 2.95, y1: 3.45 } },
  // (the white house's walls with the corners and the frieze: the north front and the east wall)
  sgraffito: { walls: [[[-469.4, 592.3], [-479.9, 597.5]], [[-464.2, 602.9], [-469.4, 592.3]]], corner: 0.5, frieze: [7.3, 7.7] },
  // The name on a board on the long block's north wall, in its knee wall (a its east end)
  northSign: { a: [-479.1, 599.2], b: [-492.8, 605.9], s0: 1.5, s1: 4.9, y0: 0.08, y1: 0.93 },
  // The deck before the west and south fronts (in the front's frame: rectangles [s0, s1, o0, o1]), `lift` over the
  // ground; its balustrade along the outer edges (lines in the front's frame, the gaps left open to walk in)
  deck: {
    rects: [[-6, 16.7, 0, 8], [-6, 0, -11.7, 0]], lift: 0.14, rail: 0.95,
    // (its outer edge, where boards close the gap under it)
    edge: [[0, -11.7], [-6, -11.7], [-6, 8], [16.7, 8]],
    railing: [
      [[-6, -11.7], [-6, -1.6]], [[-6, 0.4], [-6, 8]],
      [[-6, 8], [2.6, 8]], [[4.6, 8], [10.5, 8]], [[12.3, 8], [16.6, 8]],
      [[-6, -11.7], [-4.2, -11.7]], [[-2.4, -11.7], [0, -11.7]]
    ]
  },
  // The bar hut on the deck (front frame) and the shed by the annex (in the annex's south wall's frame, a its west end):
  // [s0, s1, o0, o1], walls' height, ridge over them (the hut's ridge along s; the shed's roof falls to o1)
  hut: { rect: [-5.6, -3.0, 1.8, 4.2], wall: 2.3, ridge: 0.75 },
  shed: { a: [-468.4, 617.5], b: [-460.4, 613.6], rect: [9.3, 11.7, 0.3, 2.6], wall: 2.5, fall: 0.35 },
  // The stove's flue between the roofs (world x, z), its top
  chimney: { x: -471.0, z: 606.6, half: 0.2, top: -12.9 }
};

/** A part by its id */
export const part = (id) => BOLGEN_PLAZA.parts.find((p) => p.id === id);
/** The roof over a point of a part */
export const topAt = (p, x, z) => roofAt(p.planes, x, z);
/** The part a point lies in under the highest roof, or null */
export function partAt(x, z) {
  let best = null, top = -Infinity;
  for (const p of BOLGEN_PLAZA.parts) if (pointInRing(p.ring, x, z)) { const t = topAt(p, x, z); if (t > top) { best = p; top = t; } }
  return best;
}
/** The highest roof of the parts but `p` over a point (null: open air) */
export function coverAt(p, x, z) {
  let top = null;
  for (const q of BOLGEN_PLAZA.parts) if (q !== p && pointInRing(q.ring, x, z)) top = Math.max(top ?? -Infinity, topAt(q, x, z));
  return top;
}
/** The top of the windowed floors of a part (the knee walls and the gables above it) */
export const lineOf = (p) => p.floor + p.floors * STOREY[p.skin];

/** The piste front's frame (s along the long block's south wall from its west end, o out towards the piste) */
export const FRONT = wallFrame(BOLGEN_PLAZA.front.a, BOLGEN_PLAZA.front.b);
/** A point of the front's frame in the world */
export const fromFront = (s, o) => onWall(FRONT, s, o);

/** The deck's rectangles as world rings */
export const deckRings = () => BOLGEN_PLAZA.deck.rects.map(([s0, s1, o0, o1]) => [[s0, o0], [s1, o0], [s1, o1], [s0, o1]].map(([s, o]) => fromFront(s, o)));
/** Is a point on the deck? */
export const onDeck = (x, z) => deckRings().some((r) => pointInRing(r, x, z));
/** The balustrade's runs as world segments [[x, z], [x, z]] */
export const railingRuns = () => BOLGEN_PLAZA.deck.railing.map(([p, q]) => [fromFront(...p), fromFront(...q)]);
/** The hut's and the shed's outlines (world) */
export function hutRing() {
  const [s0, s1, o0, o1] = BOLGEN_PLAZA.hut.rect;
  return [[s0, o0], [s1, o0], [s1, o1], [s0, o1]].map(([s, o]) => fromFront(s, o));
}
export function shedRing() {
  const S = BOLGEN_PLAZA.shed, F = wallFrame(S.a, S.b), [s0, s1, o0, o1] = S.rect;
  return [[s0, o0], [s1, o0], [s1, o1], [s0, o1]].map(([s, o]) => onWall(F, s, o));
}

/** The outlines the walls stand on at the ground: the four volumes (js/landmarks.js SURVEYED_FOOTPRINTS) */
export const groundOutlines = () => BOLGEN_PLAZA.parts.map((p) => p.ring);

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing, roofAt };
