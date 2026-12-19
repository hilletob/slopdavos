// The house Felina at Dischmastrasse 26 in Davos Dorf (js/felina.js): a timber chalet of flats finished in 2026 where an
// old house with a flat-roofed wing stood. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources. The survey knows only the old house: swissBUILDINGS3D (release 2026-05-20 in data/, and the newest release of
// 2026-11-16 alike) has the old house and its wing as surveyed in 2014 (tile 11/1753/1018, batches 1 and 2), SWISSIMAGE
// of 2025 the building pit with the basement's slab and the ground floor's formwork, of 2024 the old house; OpenStreetMap
// lacks the new one. The building register (EGID 192079331) gives its middle (786.7, -966.4) and 409 m². The rest is
// from the user's photographs of December 2026: IMG_5211 (from the street south-east of it: the east gable with the
// shield, the south side), IMG_5217 (from the Dischmastrasse 60 m north: the east gable and the north side, its compass
// 75° wrong by about 105°, the mountains say), IMG_5219 (from the street north-east of it: the east gable with the door
// and the north side). Their bearings and the storeys' heights in them put the house's corners within about 2 m of a
// block of 18.5 × 16 m round the register's middle, its east gable facing 50–60°; the building pit in SWISSIMAGE runs
// along the street (70°): the house is taken turned between them (62°), its gable 2.5–5 m off the street's edge.
// The house: a broad gable on the street (east) and one on the garden (west), the ridge across (west to east), the north
// and south sides under the eaves. A ground floor in light grey render, two storeys of fresh larch boards over it (the
// second in the roof, under a knee wall of 1.95 m on the sides), a frame of larch posts beside the windows and rails at
// the floors. French windows with slatted larch parapets, a balcony with a glass railing in the east gable's second
// storey, the shield "Felina Davos 26" on the east gable, the house door and a glazed door on the street, a big window in
// the north side, open corner loggias under the roof at the west corners on posts. The roof's pitch 25.7°, its eaves 1.3 m
// out over copper gutters, its verges 1.8 m out on purlins with braces, three dark chimneys on its north slope. The west
// gable and the south side's west half are guessed in the same style.
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

// The house's frame: a along the ridge (east, out of the street's gable), b across it (north); its middle
const BEARING = 62; // the east gable's outward normal (compass °); the street runs at 159°
const r = (BEARING * Math.PI) / 180;
const E = [Math.sin(r), -Math.cos(r)], N = [-Math.cos(r), -Math.sin(r)];
export const FRAME = { c: [786.2, -966.2], e: E, n: N };
/** World [x, z] of a point (a, b) of the house's frame */
export const toWorld = (a, b) => [FRAME.c[0] + E[0] * a + N[0] * b, FRAME.c[1] + E[1] * a + N[1] * b];
/** The house's frame [a, b] of a world point */
export const toLocal = (x, z) => { const dx = x - FRAME.c[0], dz = z - FRAME.c[1]; return [dx * E[0] + dz * E[1], dx * N[0] + dz * N[1]]; };
const W = (a, b) => toWorld(a, b).map((v) => Math.round(v * 100) / 100);

// half the house's length along the ridge, half the gables' width
const A = 8.0, B = 9.25;
// the corner loggias at the west corners: from a = −A to LA, |b| from LB to B
const LA = -3.5, LB = 7.45;

export const FELINA = {
  // swissBUILDINGS3D's batches of the old house and its wing (their centres): left out of the streamed tiles
  exclude: [{ x: 786.5, z: -961.5, r: 3 }, { x: 782.5, z: -975.7, r: 3 }],
  egid: 192079331,
  a: A, b: B,
  loggia: { a: LA, b: LB },
  // the heights: the walls' foot, the ground floor's, the first and second storeys', the knee walls' top on the sides
  // (the eaves line on the walls) and the ridge (the roof's underside)
  base: -10.4, gf: -9.15, f1: -6.1, f2: -3.2, eaves: -1.25, ridge: 3.2,
  // the roof: its thickness, how far it reaches out over the sides (eaves) and the gables (verges)
  roof: { thick: 0.3, eavesOut: 1.3, vergeOut: 1.8 },
  // The walls at the ground (world x, z), round from the north-east corner: the north side to its loggia, the loggia's
  // back and side, the west gable between the loggias, the south loggia, the south side, the east gable
  ground: [W(A, B), W(LA, B), W(LA, LB), W(-A, LB), W(-A, -LB), W(LA, -LB), W(LA, -B), W(A, -B)],
  // The upper storey's walls (the whole block, over the loggias)
  upper: [W(A, B), W(-A, B), W(-A, -B), W(A, -B)],
  // The openings: on a wall (east, west, north, south; loggiaN/S the loggias' backs, loggiaWN/WS their sides on the west
  // gable), at c along the frame's axis (b on the gables and the loggias' sides, a on the sides and the backs), w wide,
  // from y0 to y1 m over the storey's floor (`at`); kind: 'window' (larch frame), 'french' (to the floor, a slatted
  // parapet before it), 'door' (larch boards), 'glassDoor', 'big' (a wide pane in a dark frame)
  openings: [
    // the east gable on the street (IMG_5211, IMG_5219): the ground floor
    ...[-8.3, -7.25].map((c) => ({ wall: 'east', c, w: 0.75, at: 'ground', y0: 0.5, y1: 2.3, kind: 'window' })),
    { wall: 'east', c: -5.0, w: 1.0, at: 'ground', y0: 0, y1: 2.25, kind: 'door' },
    { wall: 'east', c: -1.6, w: 1.1, at: 'ground', y0: 0, y1: 2.4, kind: 'glassDoor' },
    ...[2.3, 5.4].map((c) => ({ wall: 'east', c, w: 0.9, at: 'ground', y0: 0.9, y1: 2.3, kind: 'window' })),
    // its first storey: French windows with their parapets, the shield between the second and the third
    ...[-8.4, -7.15, -3.4, 0.4, 3.0, 5.2, 7.4].map((c) => ({ wall: 'east', c, w: 0.8, at: 'f1', y0: 0.1, y1: 2.25, kind: 'french' })),
    // its second storey: two French windows each side of the balcony, three behind its glass railing
    ...[-5.9, -4.8, 3.1, 5.0].map((c) => ({ wall: 'east', c, w: 0.75, at: 'f2', y0: 0.1, y1: 2.15, kind: 'french' })),
    ...[-3.0, -1.0, 1.0].map((c) => ({ wall: 'east', c, w: 1.3, at: 'f2', y0: 0.05, y1: 2.2, kind: 'big' })),
    // two narrow windows in the gable's apex
    ...[-1.3, 0.9].map((c) => ({ wall: 'east', c, w: 0.6, at: 'f2', y0: 2.85, y1: 4.0, kind: 'window' })),
    // the north side (IMG_5217, IMG_5219): the big window in the middle of its ground floor, its first storey closed
    // but for a narrow window by the street
    { wall: 'north', c: 1.3, w: 5.6, at: 'ground', y0: 0.15, y1: 2.65, kind: 'big' },
    { wall: 'north', c: 6.6, w: 0.6, at: 'f1', y0: 0.8, y1: 2.2, kind: 'window' },
    // the south side (IMG_5211): two glazed doors and two wide windows with parapets over them, one more of each west
    ...[5.1, 1.6, -1.6].map((c) => ({ wall: 'south', c, w: 1.5, at: 'ground', y0: 0, y1: 2.4, kind: 'big' })),
    ...[5.1, 1.6, -1.6].map((c) => ({ wall: 'south', c, w: 1.5, at: 'f1', y0: 0.1, y1: 2.25, kind: 'french' })),
    // the west gable on the garden (guessed): glazed doors to the garden, French windows, a balcony in the second storey
    ...[-3.6, 0, 3.6].map((c) => ({ wall: 'west', c, w: 1.6, at: 'ground', y0: 0, y1: 2.4, kind: 'big' })),
    ...[-4.8, -1.6, 1.6, 4.8].map((c) => ({ wall: 'west', c, w: 0.9, at: 'f1', y0: 0.1, y1: 2.25, kind: 'french' })),
    ...[-2.4, 0, 2.4].map((c) => ({ wall: 'west', c, w: 1.3, at: 'f2', y0: 0.05, y1: 2.2, kind: 'big' })),
    ...[-1.0, 1.0].map((c) => ({ wall: 'west', c, w: 0.6, at: 'f2', y0: 2.85, y1: 4.0, kind: 'window' })),
    // the loggias' backs: glazed on both storeys
    ...['loggiaN', 'loggiaS'].flatMap((wall) => [
      { wall, c: -5.75, w: 3.6, at: 'ground', y0: 0, y1: 2.4, kind: 'big' },
      { wall, c: -5.75, w: 3.6, at: 'f1', y0: 0.05, y1: 2.3, kind: 'big' }
    ])
  ],
  // the balconies: on a wall from c0 to c1 (the frame's axis), `depth` out, their floor on the storey `at`; rail glass
  // (a glass railing, a larch handrail) or larch slats
  balconies: [
    { wall: 'east', c0: -3.9, c1: 2.0, depth: 1.3, at: 'f2', rail: 'glass' },
    { wall: 'west', c0: -4.4, c1: 4.4, depth: 1.4, at: 'f2', rail: 'glass' }
  ],
  // the shield on the east gable between the first storey's second and third windows (its cell's proportions 90 × 128)
  shield: { wall: 'east', c: -5.3, w: 0.78, at: 'f1', y0: 0.95, y1: 2.06 },
  // the posts of the loggias' open corners and the loggias' first-storey floors with their glass railings
  posts: [[-A, B], [-A, -B]],
  // the chimneys on the north slope: a, b of their middle, their top
  chimneys: [[3.6, 2.4, 3.1], [-1.0, 2.7, 3.0], [-2.6, 2.7, 3.0]],
  // the purlins under the verges (b), the ridge's among them
  purlins: [0, -3.1, 3.1, -6.2, 6.2, -B, B]
};

/** The roof's underside over a point b across the house (the ridge's line at b = 0) */
export function roofUnder(b) {
  const F = FELINA, k = (F.ridge - F.eaves) / F.b;
  return F.ridge - k * Math.abs(b);
}
/** The roof's upper face over a point b */
export const roofTop = (b) => roofUnder(b) + FELINA.roof.thick;
/** A storey's floor by its name ('ground', 'f1', 'f2') */
export const floorOf = (at) => (at === 'ground' ? FELINA.gf : FELINA[at]);

/** A wall of the house by its name: its frame (wallFrame: u along it, a on the left seen from outside, n out), the
 * axis of the house's frame along it ('a' or 'b') and its sign (c grows with s or against it) */
export function namedWall(name) {
  const F = FELINA, L = F.loggia;
  const ends = {
    east: [[A, -B], [A, B]],
    north: [[A, B], [LA, B]],
    northUpper: [[A, B], [-A, B]],
    west: [[-A, LB], [-A, -LB]],
    westUpper: [[-A, B], [-A, -B]],
    south: [[LA, -B], [A, -B]],
    southUpper: [[-A, -B], [A, -B]],
    loggiaN: [[LA, L.b], [-A, L.b]],
    loggiaS: [[-A, -L.b], [LA, -L.b]]
  }[name];
  if (!ends) return null;
  const [p, q] = ends;
  const G = wallFrame(toWorld(...p), toWorld(...q));
  const axis = Math.abs(p[0] - q[0]) > 1e-6 ? 'a' : 'b';
  const i = axis === 'a' ? 0 : 1;
  return Object.assign(G, { axis, start: p[i], dir: Math.sign(q[i] - p[i]) });
}
/** The place s along a named wall of a point c on the house's axis along it */
export const sOf = (G, c) => (c - G.start) * G.dir;

/** The outlines the player's walls stand on: the ground floor's */
export const groundOutlines = () => [FELINA.ground];
/** Is a point inside the house at the ground? */
export const insideHouse = (x, z) => pointInRing(FELINA.ground, x, z);

/** The camera spots for a look at it (world [px, py, pz, tx, ty, tz]): where the user's photographs were taken */
export const VIEWS = {
  // IMG_5219: on the Dischmastrasse north-east of it, looking south-south-west at the east gable and the north side
  photo5219: [797, -7.5, -990, 788, -4.5, -965],
  // IMG_5217: on the Dischmastrasse 60 m north of it, looking south along the street
  photo5217: [790, -7.4, -1030, 790, -5, -966],
  // IMG_5211: on the street south-east of it, looking west-north-west at the east gable and the south side
  photo5211: [818, -7.6, -948, 790, -3.5, -965]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
