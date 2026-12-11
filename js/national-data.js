// The Hotel National (Obere Strasse 31, 7270 Davos Platz; js/national.js): its volumes, the floors' grid, the loggias
// on its south front, the mansard and the hipped roof over the tower, the terrace before the garden floor, the
// lettering and the entrance. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (tile 11/1743/1008, batches 14 and 12 and the wing's 28, one building of 33.7 m from its lowest floor to the
// ridge): batch 14 the walls under flat roofs (the main block's south and north strips at 40.05, the two low annexes on
// the north side at 26.35 and 26.9), batch 12 the hipped roof over the block's core and the tower at its east end
// (eaves 46.7, ridge 49.0); heights in the world frame (y = m a.s.l. − 1558, js/davos-frame.js). The block runs
// west-north-west to east-south-east, its long front facing south-south-west; the ground falls from 21–23 m at its
// west end to 15–16 m on the Obere Strasse side in the east. OpenStreetMap's footprint is w127671897 (the block and the
// terrace five metres before its south front, not the annexes). The look after photographs of the hotel's own and the
// press' (reference only): the south front from the garden south-south-east of it (cream render, seven storeys to a
// white cornice: a beige garden floor under a terrace with a white iron railing and flower boxes, a first floor of tall
// windows with an arcade at its west end, five floors of loggias between slender pillars, arches on the lowest, an
// orange soffit under every floor, white iron railings), the red-brown roof rising from the cornice; the east end on
// the street (the narrow face with "HOTEL NATIONAL" over the terrace, the tower's face and its dark brown eave rising
// over the neighbouring wing). The wing with the orange awnings and the plain block on the street carrying the vertical
// "HOTEL" and the "NATIONAL" sign on its roof in those photographs is the hotel's wing east of the block, its own
// way in OpenStreetMap (w1529974852) and batch 28 of the tile: built here too. The north and west sides and the
// annexes have no photograph: guessed. (The low glazed pavilion at the south-east corner, w1529974853, is only a
// ground slab in the survey, batches 1 and 4: left out.)
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

// The block's frame: t metres along the south front from its west corner (east-south-east), c metres out of it
// (south-south-west; negative into the house)
const ANGLE = (16.3 * Math.PI) / 180;
const O = [-814.6, 149.7], U = [Math.cos(ANGLE), Math.sin(ANGLE)], N = [-U[1], U[0]];
const R2 = (p) => p.map((v) => Math.round(v * 100) / 100);
/** World [x, z] of (t, c) in the block's frame */
export const world = (t, c) => R2([O[0] + U[0] * t + N[0] * c, O[1] + U[1] * t + N[1] * c]);
/** (t, c) of a world point in the block's frame */
export const local = (x, z) => { const dx = x - O[0], dz = z - O[1]; return [dx * U[0] + dz * U[1], dx * N[0] + dz * N[1]]; };

const STOREY = 3.1;
const LINE = 39.75; // the top of the seventh storey (the cornice over it to 40.05)

export const NATIONAL = {
  osm: 'w127671897',
  // swissBUILDINGS3D's batches (their centres): left out of the streamed tiles (the tall block east of it, batch 28, is
  // js/obere-strasse-1.js')
  exclude: [{ x: -796.9, z: 143.9, r: 3 }, { x: -797.4, z: 146.1, r: 3 }],
  base: 14.4, // how far down the walls reach (under the street's 15.0)
  block: { o: O, u: U, n: N },
  // The floors' grid: every storey 3.1 m, a storey's top at LINE − k·3.1 (the garden floor's foot at 18.05, the first
  // floor's at 21.15); the tower's two storeys over the cornice end at 45.95
  storey: STOREY,
  line: LINE,
  // A window (m over its storey's foot) and its half width; the bays' spacing along a wall (from the wall's middle)
  win: { lo: 0.85, hi: 2.4, half: 0.58 },
  bay: 3.1,
  eave: 40.05, // the cornice (the surveyed flat strips south and north of the core)
  attic: 46.8, // the core's and the tower's walls (the mansard's break)
  roofEave: 46.7, // the hipped roof's eaves (surveyed, a few decimetres out over the walls)
  ridge: 49.0,
  // The volumes, each a prism from the base to `top` over its outline (world x, z); `line` a storey's top on its grid
  parts: [
    // the block: seven storeys on the south front to the cornice; its north-east corner (the tower) rises to 46.8
    { id: 'main', top: 40.05, line: LINE,
      ring: [[-814.6, 149.7], [-810.2, 134.3], [-796.9, 138.2], [-797.3, 139.6], [-789.2, 141.6], [-781.6, 143.8], [-786.0, 158.1]] },
    // the terrace before the south front (OpenStreetMap's, not surveyed: its deck lies at the first floor's foot, the
    // ground under it at 18–19 m but for the bank at the west end): the garden floor under it, the entrance at its east
    // end on the street
    { id: 'terrace', top: LINE - 6 * STOREY, line: LINE - 6 * STOREY,
      ring: [[-814.6, 149.7], [-786.0, 158.1], [-784.8, 158.8], [-786.1, 163.3], [-787.2, 163.0], [-816.2, 154.6]] },
    // the low annexes on the north side (outside OpenStreetMap's footprint), two and three storeys
    { id: 'annex-west', top: 26.35, line: 26.05,
      ring: [[-794.8, 140.3], [-797.3, 139.6], [-796.9, 138.2], [-802.1, 136.7], [-800.0, 129.5], [-792.0, 131.8]] },
    { id: 'annex-east', top: 26.9, line: 26.6,
      ring: [[-779.3, 135.2], [-780.6, 139.9], [-781.7, 139.6], [-782.8, 143.4], [-789.2, 141.6], [-794.8, 140.3], [-792.4, 131.9], [-790.7, 131.6],
        [-787.4, 131.9], [-784.6, 132.7], [-781.6, 133.8]] }
  ],
  // The hotel's wing east of the block on the Obere Strasse (batch 28, its own OpenStreetMap way w1529974852): a tall
  // ground floor and five storeys to a flat roof at 32.78 under a dark brown eave. Its south face (a → b, west → east)
  // carries four loggias between posts from the first floor up (white railings, the middle three floors' orange
  // awnings let down over them, an orange soffit under every floor), its east end plain: the vertical "HOTEL" at the
  // corner, the name standing on the roof over it and "NATIONAL HOTEL" on the street face (photographs: the hotel's,
  // from the street and the garden). Its north side is guessed
  wing: {
    osm: 'w1529974852', exclude: [{ x: -773.5, z: 149.0, r: 3 }], top: 32.78, line: 32.7, floor: 13.7,
    ring: [[-762.3, 144.1], [-766.1, 157.4], [-767.4, 157.0], [-768.0, 159.1], [-784.8, 154.2], [-784.2, 153.2], [-781.5, 143.8], [-782.8, 143.4],
      [-782.0, 139.0], [-773.0, 141.6], [-772.8, 141.0]],
    front: { a: [-784.8, 154.2], b: [-768.0, 159.1] },
    // the loggias: posts at s = first + k·step (k 0–count), the room's wall `depth` behind, from the first floor's foot;
    // the awnings on `awnings` of the floors (counted from the first)
    loggias: { first: 0.4, step: 3.2, count: 4, half: 0.18, depth: 1.6, from: 32.7 - 5 * STOREY, awnings: [1, 2, 3] },
    hotel: { s: 16.15, w: 0.8, y0: 23.6, y1: 31.9 }, // the vertical "★HOTEL" near the corner
    roofName: { s0: 11.5, s1: 17.3, h: 0.9 }, // "NATIONAL" standing on the roof's edge over the plain end
    street: { a: [-766.1, 157.4], b: [-762.3, 144.1], name: { s0: 1.0, s1: 3.4, y0: 20.6, y1: 21.4 } } // "NATIONAL / HOTEL"
  },
  // The core over the cornice and the tower at its east end: their walls to 46.8 (the core's are the mansard's top
  // edge; the tower's stand up on its north, east and west faces), clockwise from the core's north-west corner
  core: {
    nw: [-811.7, 139.1], n1: [-790.2, 145.1], // the core's north wall, to the tower
    tnw: [-789.2, 141.6], tne: [-781.6, 143.8], tse: [-784.3, 153.2], // the tower's corners (its south-west one is n1's
    sw: [-813.4, 144.9] //                                                 line's end on the core's south wall)
  },
  // The mansard: from the cornice's edge (40.05) up to the core's walls (46.8): the south slope over the whole front,
  // the north slope in two pieces (the block's north wall steps in by 1.5 m at t 13.8), its ends closed by plaster
  mansard: {
    south: { outer: [[-814.6, 149.7], [-786.0, 158.1]], inner: [[-813.4, 144.9], [-784.3, 153.2]] },
    north: [
      { outer: [[-810.2, 134.3], [-796.9, 138.2]], inner: [[-811.7, 139.1], [-798.25, 142.85]] },
      { outer: [[-797.3, 139.6], [-789.2, 141.6]], inner: [[-798.25, 142.85], [-790.2, 145.1]] }
    ],
    // skylights on the south slope (t along the front)
    skylights: [4.4, 11.6, 18.8]
  },
  // The hipped roof (batch 12's triangles, cleaned to its corners): the eaves' corners at 46.7, the ridge's points at
  // 49.0 (the main ridge west → east, the tower's cross ridge north → south); the faces as lists of those
  roof: {
    eaves: { sw: [-813.7, 145.1], nw: [-811.9, 138.8], n1: [-790.4, 144.9], n2: [-789.3, 141.3], ne: [-781.2, 143.6], se: [-784.0, 153.5] },
    ridge: { w: [-809.9, 142.7], t: [-787.2, 149.1], n: [-786.3, 145.5] },
    faces: [['sw', 'se', 't', 'w'], ['sw', 'w', 'nw'], ['nw', 'w', 't', 'n1'], ['n1', 't', 'n', 'n2'], ['n2', 'n', 'ne'], ['ne', 'n', 't', 'se']],
    finial: 1.6, // the finial's height over the tower's ridge (its middle)
    flag: { at: [-792.6, 147.6], pole: 6.0, w: 1.6 } // a pole on the main ridge near the tower, the Swiss flag on it
  },
  // The loggias on the south front: pillars at t = first + k·step (k 0–8: the ends solid piers), each `half` wide each
  // side, the room's wall `depth` behind the front; five floors of them from the second floor's foot (arches on the
  // lowest), and the first floor's two west bays as an arcade
  loggias: { first: 0.35, step: 3.6, count: 8, half: 0.2, depth: 1.8, from: LINE - 5 * STOREY, to: LINE, arcade: { bays: 2, from: LINE - 6 * STOREY } },
  // The east end's narrow face on the street (the cornice's height, its south five metres; the wing east of it covers
  // all but the `free` metres from the front's corner): two columns of windows there, the name on its first floor
  eastFace: { a: [-786.0, 158.1], b: [-784.3, 153.2], free: 4.0, name: { w: 3.0, y0: LINE - 6 * STOREY + 0.55, y1: LINE - 6 * STOREY + 2.35 } },
  // The entrance at the terrace's east end on the street: glazed doors, `w` wide, `h` high over the street
  entrance: { a: [-784.8, 158.8], b: [-786.1, 163.3], w: 3.2, h: 2.8 }
};

/** A part by its id */
export const part = (id) => NATIONAL.parts.find((p) => p.id === id);

/** The loggias' pillars (t of their middles along the south front) */
export const pillars = () => Array.from({ length: NATIONAL.loggias.count + 1 }, (_, k) => NATIONAL.loggias.first + k * NATIONAL.loggias.step);

/** The loggias' bays: [t0, t1] between the pillars' faces */
export function loggiaBays() {
  const P = pillars(), h = NATIONAL.loggias.half;
  return P.slice(0, -1).map((t, k) => [t + h, P[k + 1] - h]);
}

/**
 * u of the south front's and the terrace's walls at t: the windows' bays laid on the loggias' (a bay of `bay` m on
 * the grid is a loggia's 3.6 m along the front), u = 0 in the middle of a bay
 */
export const southU = (t) => {
  const L = NATIONAL.loggias;
  return ((t - (L.first + L.step * 4.5)) * NATIONAL.bay) / L.step;
};

/** The outlines the player's walls stand on at the ground: the block, the terrace and the annexes (the wing's is
 *  registered under its own way, `wingOutlines`) */
export const groundOutlines = () => NATIONAL.parts.map((p) => p.ring);
export const wingOutlines = () => [NATIONAL.wing.ring];

/** The part of the hotel a point lies in (the highest roof over it; the wing's is NATIONAL.wing), or null */
export function partAt(x, z) {
  let best = null;
  for (const p of [...NATIONAL.parts, NATIONAL.wing]) if (pointInRing(p.ring, x, z) && (!best || p.top > best.top)) best = p;
  return best;
}

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
