// The Youthpalace (Horlaubenstrasse, 7270 Davos Platz; js/youthpalace.js), the former sanatorium on the slope over
// the town, now a youth hostel: its volumes, the floors' grid, the loggias along the valley front, the arcade under
// them, the east block with its stair window and oriel, the porch, the attic and the penthouse, the balconies on the
// west end. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (tile 11/1750/1020, batches 11, 28 and 4): batch 11 the main block, 53.7 m by 17.4 m, its
// flat roof at y 65.15 (y = m a.s.l. − 1558, js/davos-frame.js); batch 28 the attic over its middle, set back 3.1 m
// from the valley front, flush with the hill side; batch 4 a box of 20 m by 6 m that the tile draws at the ground's
// height inside the block, in the place of the hole in batch 28's roof: the penthouse on the attic (here at the attic's
// roof). The forecourt before the east half lies at y 42.9–43.5, the meadow before the west half at 45.5–47, the
// slope behind the block (north) at 48–54. OpenStreetMap's footprint is w118240509 (within 0.6 m of the survey).
// The look after web photographs: the valley front from the south-east (drone views, summer and winter: the white
// loggias with their solid parapets and thin posts on four floors, the glazed floor over the arcade of round arches,
// the plinth on the forecourt, the east block with the stair's glazed strip, the oriel and the low porch, the attic's
// row of windows with the house's name, the penthouse with its orange panel and the fences on the roofs), from the
// meadow south-west (the west end with its three cantilevered balconies, tan panels in white rails, the glazed corner
// bays, the deep eave). The hill side (north) and the east end are guessed: punched windows in rows.
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

// The valley front's line (batch 11's south wall, facing south-south-east), west end first: the frame every measure
// below is given in. s: metres along it from its west end; d: metres back from it into the house (north-north-west)
const A = [286.9, -1200.5], B = [334.3, -1225.7];
const FRONT = wallFrame(A, B);
/** The world point [x, z] `s` m along the valley front from its west end and `d` m back from it */
export const sd = (s, d) => onWall(FRONT, s, -d);
/** The valley front's frame (u east-north-east along it, n out of it towards the valley) */
export const frontFrame = () => FRONT;

const STOREY = 3.1;
const LINE = 64.85; // the top floor's top (the roof slab over it): seven floors down to the forecourt
export const YOUTHPALACE = {
  // swissBUILDINGS3D's buildings (their centres): left out of the streamed tiles
  exclude: [{ x: 303.3, z: -1222.0, r: 3 }, { x: 306.5, z: -1220.6, r: 3 }, { x: 304.4, z: -1225.0, r: 3 }],
  osm: 'w118240509',
  storey: STOREY,
  line: LINE,
  base: 40.0, // how far down the walls reach (under the forecourt)
  length: FRONT.len, // 53.7 m
  depth: 17.4,
  roof: { y0: LINE, y1: 65.15, eave: 0.6 }, // the main roof: a thin slab with a deep eave all round
  // The loggias along the valley front: between the west corner bay and the east block, 2.8 m deep, eleven bays,
  // open on the four upper floors (3–6) over the enclosed front (the arcade, the glazed floor, the plinth)
  loggia: { s0: 3.6, s1: 42.9, depth: 2.8, bays: 11, floors: [3, 4, 5, 6], parapet: 1.0 },
  // The arcade under the loggias: the west bays (0–3) on floor 2 (the meadow lies higher there), the east ones (4–10)
  // on floor 1 over the forecourt's plinth, a glazed floor (2) over them
  arcade: { west: { bays: [0, 1, 2, 3], floor: 2 }, east: { bays: [4, 5, 6, 7, 8, 9, 10], floor: 1 }, ribbon: 2 },
  // The west corner bay: glazed on the upper three floors, on the valley front and round the corner on the west end
  corner: { s1: 3.6, floors: [4, 5, 6] },
  // The east block (flush with the loggias' parapets): the stair's glazed strip at its west edge, the oriel over two
  // floors, the porch on the forecourt at its east corner
  east: {
    s0: 42.9,
    strip: { s0: 43.2, s1: 45.4, y0: 49.35, y1: 64.55 },
    windows: { s0: 45.7 }, // its punched windows from here east (three columns)
    oriel: { half: 1.4, out: 0.75, floors: [3, 4] },
    porch: { s0: 48.6, s1: FRONT.len, out: 3.0 }
  },
  // The west end's three balconies, cantilevered over the meadow (wall s from its north end)
  westBalconies: { s0: 2.0, s1: 14.4, out: 2.0, floors: [4, 5, 6], rail: 1.05 },
  // The attic over the middle (batch 28): one floor with a row of windows, the name at its east end; a rail round its
  // roof
  attic: { top: 68.4, line: 68.4, ring: [[10.28, 3.13], [42.89, 3.13], [42.89, 17.4], [5.27, 17.4], [5.27, 12.7], [10.28, 12.7]],
    name: { s0: 33.3, s1: 41.8, y0: 65.75, y1: 67.95 }, clearFrom: 32.8 },
  // The penthouse on the attic (batch 4's outline), its orange panel at the west end, the lift's machine room on it up
  // to the survey's top
  penthouse: { top: 71.2, line: 71.2, ring: [[17.0, 10.4], [36.9, 10.4], [36.9, 16.35], [17.0, 16.35]], panel: { s0: 0.3, s1: 2.3 } },
  machine: { s0: 24.5, s1: 28.5, d0: 11.6, d1: 15.2, top: 74.16 },
  // The roofs' fences: a light rail round the main roof's west terrace, a board fence round the east block's roof
  fences: { rail: 1.1, boards: 1.45 }
};

/** A floor's foot (0: the plinth on the forecourt … 6: the top floor) */
export const floorY = (k) => LINE - (7 - k) * STOREY;

/** The loggias' bays: [{ k, s0, s1 }] along the valley front */
export function loggiaBays() {
  const L = YOUTHPALACE.loggia, w = (L.s1 - L.s0) / L.bays;
  return Array.from({ length: L.bays }, (_, k) => ({ k, s0: L.s0 + k * w, s1: L.s0 + (k + 1) * w }));
}
export const LOGGIA_BAY = (YOUTHPALACE.loggia.s1 - YOUTHPALACE.loggia.s0) / YOUTHPALACE.loggia.bays;

// The main block's outline in (s, d), turned so that its walls run as wallFrame wants them (the valley front first):
// the loggias' back wall recessed between the corner bay and the east block
const L = YOUTHPALACE.loggia, D = YOUTHPALACE.depth, LEN = FRONT.len;
export const MAIN_SD = [[0, 0], [L.s0, 0], [L.s0, L.depth], [L.s1, L.depth], [L.s1, 0], [LEN, 0], [LEN, D], [0, D]];
/** The enclosed front under the loggias (plinth, arcade, glazed floor): up to the first loggia's floor */
export const STRIP_SD = [[L.s0, 0], [L.s1, 0], [L.s1, L.depth], [L.s0, L.depth]];
const P = YOUTHPALACE.east.porch;
export const PORCH_SD = [[P.s0, -P.out], [P.s1, -P.out], [P.s1, 0], [P.s0, 0]];

const toWorld = (ring) => ring.map(([s, d]) => sd(s, d).map((v) => Math.round(v * 100) / 100));
/** The volumes in the world: { id, ring (world, walls running outward), top, line } */
export function parts() {
  const A_ = YOUTHPALACE.attic, Ph = YOUTHPALACE.penthouse;
  return [
    { id: 'main', sdRing: MAIN_SD, ring: toWorld(MAIN_SD), top: LINE, line: LINE },
    { id: 'attic', sdRing: A_.ring, ring: toWorld(A_.ring), top: A_.top, line: A_.line },
    { id: 'penthouse', sdRing: Ph.ring, ring: toWorld(Ph.ring), top: Ph.top, line: Ph.line }
  ];
}

/**
 * The outline the player's walls stand on (js/landmarks.js SURVEYED_FOOTPRINTS): one union, the block (the loggias
 * stand over the enclosed front, flush with it) and the porch on the forecourt at its east corner
 */
export function groundOutline() {
  return toWorld([[0, 0], [P.s0, 0], [P.s0, -P.out], [P.s1, -P.out], [P.s1, D], [0, D]]);
}

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
