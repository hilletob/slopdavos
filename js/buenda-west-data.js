// The Bündastrasse's west part in Davos Dorf (js/buenda-west.js): nine houses along the street from the Dischmastrasse's
// bend to the Bünda's fields and the lane south of the bend, and two garage buildings OpenStreetMap does not have, by hand in
// one module, each its surveyed volumes, its roofs and its look. Pure data and frame maths, shared by the browser module
// and the tests.
//
// Sources: swissBUILDINGS3D (tiles 11/1753/1019 and 11/1754/1020; the batches named at each house): the outlines below
// are its walls at the ground (or its flat roofs' outlines, the walls under them), the roofs its sloped triangles
// cleaned into planes; heights in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). The street
// runs from the bend (744/−1122) east along z ≈ −1125, then east-north-east to the Bünda (880/−1156); the Dischmastrasse
// runs from the bend south-south-east. The look after Mapillary's street views (CC BY-SA, 2013–2025), each house's note
// saying which photographs show it and what is guessed. The 2013 views along the Dischmastrasse stand some 30 m off the
// places they are filed at (their left and right do not fit the outlines there): only their look is used.
import { lowerHouses } from './house-heights.js';
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

export const STOREY = 2.9;
// a window (m over its storey's foot), its half width; the bays' spacing along a wall (scaled by a house's `bay`)
export const WIN = { lo: 0.9, hi: 2.2, half: 0.58 };
export const BAY = 2.7;
/** A house's storey height (its own `storey`, or the nominal one): the walls' window grid scaled to it */
export const storeyOf = (house) => house.storey || STOREY;

// --- The lettering's atlas (js/buenda-west.js paints it): cells [x, y, w, h] in px, each in its letters' proportions ----
export const ATLAS_SIZE = [512, 128];
export const ATLAS = { grisonetta: [0, 0, 512, 64], no17: [0, 64, 92, 64] };

// --- Frames --------------------------------------------------------------------------------------------------------------
/** A frame along a→b: o = a, u the unit along, n = (−u.z, u.x) (the right of someone walking a→b, z south), L */
export function frame(a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
  const u = [dx / L, dz / L];
  return { o: a, u, n: [-u[1], u[0]], L };
}
/** World [x, z] of (t, c) in a frame */
export const at = (F, t, c) => [F.o[0] + F.u[0] * t + F.n[0] * c, F.o[1] + F.u[1] * t + F.n[1] * c];
/** (t, c) of a world point in a frame */
export const local = (F, x, z) => { const dx = x - F.o[0], dz = z - F.o[1]; return [dx * F.u[0] + dz * F.u[1], dx * F.n[0] + dz * F.n[1]]; };
const R2 = (p) => p.map((v) => Math.round(v * 100) / 100);
const rect = (F, t0, t1, c0, c1) => [at(F, t0, c0), at(F, t1, c0), at(F, t1, c1), at(F, t0, c1)].map(R2);

// --- Colours (linear) ----------------------------------------------------------------------------------------------------
export const COLOURS = {
  white: [0.6, 0.6, 0.575], cream: [0.56, 0.5, 0.36], apricot: [0.58, 0.4, 0.25], beige: [0.52, 0.45, 0.33],
  pale: [0.5, 0.48, 0.43], lightGrey: [0.43, 0.43, 0.41], larch: [0.27, 0.13, 0.06], logs: [0.14, 0.07, 0.035],
  larchBoards: [0.31, 0.15, 0.065], anthracite: [0.075, 0.08, 0.09]
};
const C = COLOURS;
// The shutters' kinds (the walls' material draws them beside every window): none, green, white, brown
export const SHUTTERS = { none: 0, green: 1, white: 2, brown: 3 };

// --- The houses -----------------------------------------------------------------------------------------------------------
// The pitched houses' frames: along their ridges (o the ridge's end at one verge)
const CH = frame([877.7, -1135.8], [879.6, -1149.11]); // the log chalet (north)
const WH = frame([852.31, -1122.62], [850.29, -1136.66]); // the white house (north)
const GR = frame([826.02, -1115.25], [819.57, -1129.88]); // Grisonetta (north-north-west)
const CR = frame([799.91, -1108.07], [796.68, -1121.97]); // the cream house (north)
const LN = frame([754.6, -1038.2], [761.6, -1047.7]); // the chalet in the lane (north-north-east)

/**
 * Each house: `id` (OpenStreetMap; null where OpenStreetMap has no building: then `key`, and `colliders`), `name`,
 * `exclude` (swissBUILDINGS3D's batches' centres, r 3), `floor` (its storeys' grid: the ground floor's foot), `base`
 * (how far down its walls reach), `colour` (its plaster), `shutters`, `bay` (its bays' spacing as a share of BAY),
 * `storey` (its storeys' height where not STOREY), `plinth` (the grey render along its foot, m over the ground), `timber` ({ from, colour }: logs or boards over `from`),
 * `parts` ({ ring, top } flat-roofed, `closed` without windows, `winFrom` its windows from this storey up, `blind` its
 * walls (segments) without windows, `railing` round a terrace on it; { ring, roofs: [i] }
 * under the house's pitched roofs), `outline` (the parts' union at the ground: the player's walls, js/landmarks.js;
 * a single part's ring if left out), `roofs` ({ a, b: the ridge's ends at the verges, y: the ridge, eaves, cL, cR: how
 * far the eaves lie left and right of a→b }), `cornice` (an eaves slab round flat roofs: { out, thick, colour, parts?,
 * roofed?: the roof's skin over it }), `balconies` ({ on: a stretch of a wall, s0?, s1?, floors, depth, rail: timber,
 * glass, larch or grey }), `doors` ({ on, s, w, colour, porch?, canopy?, garage?, h? }), `canopy` (a roof slab on
 * posts: { ring, y, thick, edge, posts: the line the posts stand on, step }), `letters` ({ on, s, w, y0, y1, key, o?: how
 * far before the wall }: lettering on a wall).
 */
export const HOUSES = [
  {
    // The apricot block on the street's north side (batches 17 and 13 of 11/1753/1019): four storeys to a terrace
    // (5.83) round a two-storey top block (its walls the survey's inner outline, its roof at 9.82 overhanging by half
    // a metre), and a one-storey garage wing towards the street (−2.19) whose roof is a terrace. 2014 from the street's
    // east end (2867071693534714, 1226360437766203, 332288828246914): apricot render, timber loggias at the east end,
    // a deep flat eaves with a dark board; 2025 (1935330267244883) the same between the trees. The west and north
    // sides and the garage wing are guessed.
    id: 'w116881157', name: 'the apricot block',
    exclude: [{ x: 764.5, z: -1149.5, r: 3 }, { x: 764.7, z: -1144, r: 3 }],
    floor: -7.3, base: -8.6, colour: C.apricot, shutters: SHUTTERS.none, bay: 1.0, plinth: 0.4,
    parts: [
      {
        ring: [[750.4, -1154.6], [751.4, -1143.5], [752.8, -1143.7], [753.2, -1139.7], [755.5, -1137.8], [762.1, -1138.5], [769.9, -1139.3],
          [769.9, -1139.8], [776.9, -1140.5], [778.7, -1140.8], [777.4, -1153.8], [775.2, -1153.5], [774.8, -1157.3], [758.9, -1155.6], [754.8, -1155.2]],
        top: 5.83, railing: [0.16, 0.085, 0.045]
      },
      {
        ring: [[754.9, -1154.2], [755.1, -1152.0], [754.0, -1151.9], [754.7, -1144.5], [758.4, -1144.9], [758.5, -1143.7], [760.2, -1142.2],
          [764.5, -1142.6], [765.6, -1143.8], [765.5, -1145.2], [768.4, -1145.6], [768.3, -1146.4], [771.2, -1146.9], [772.0, -1148.0], [775.0, -1148.3],
          [774.6, -1152.5], [774.5, -1153.8], [772.4, -1153.6], [772.1, -1156.0], [767.2, -1156.3], [767.3, -1155.4]],
        top: 9.6
      },
      {
        ring: [[762.1, -1138.5], [761.5, -1134.7], [764.7, -1135.0], [769.7, -1131.1], [772.8, -1133.3], [778.5, -1133.8], [778.7, -1140.8],
          [776.9, -1140.5], [769.9, -1139.8], [769.9, -1139.3]],
        top: -2.19, colour: [0.46, 0.33, 0.22], railing: [0.16, 0.085, 0.045],
        blind: [[[772.8, -1133.3], [778.5, -1133.8]], [[761.5, -1134.7], [764.7, -1135.0]]]
      }
    ],
    outline: [[750.4, -1154.6], [751.4, -1143.5], [752.8, -1143.7], [753.2, -1139.7], [755.5, -1137.8], [762.1, -1138.5], [761.5, -1134.7],
      [764.7, -1135.0], [769.7, -1131.1], [772.8, -1133.3], [778.5, -1133.8], [778.7, -1140.8], [777.4, -1153.8], [775.2, -1153.5], [774.8, -1157.3],
      [758.9, -1155.6], [754.8, -1155.2]],
    cornice: { out: 0.55, thick: 0.32, colour: [0.11, 0.065, 0.035], parts: [1] },
    slabs: [{ part: 0, y: 5.83, out: 0.3, thick: 0.25, colour: [0.11, 0.065, 0.035] }],
    balconies: [
      { on: [[778.7, -1140.8], [777.4, -1153.8]], s0: 1.0, s1: 12.0, floors: [-4.4, -1.5, 1.4], depth: 1.5, rail: 'timber' },
      { on: [[755.5, -1137.8], [762.1, -1138.5]], s0: 0.4, s1: 6.2, floors: [-4.4, -1.5, 1.4], depth: 1.4, rail: 'timber' },
      { on: [[753.2, -1139.7], [755.5, -1137.8]], s0: 0.2, s1: 2.8, floors: [-4.4, -1.5, 1.4], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[772.8, -1133.3], [778.5, -1133.8]], s: 1.6, w: 2.5, colour: [0.32, 0.31, 0.29] },
      { on: [[772.8, -1133.3], [778.5, -1133.8]], s: 4.4, w: 2.5, colour: [0.32, 0.31, 0.29] },
      { on: [[761.5, -1134.7], [764.7, -1135.0]], s: 1.6, w: 1.2, colour: [0.2, 0.11, 0.06] }
    ]
  },
  {
    // The stepped block north of the street at the Bünda (batch 5 of 11/1754/1020): a two-storey wing on the south
    // (−1.71, its roof a terrace), four storeys behind it on the west (6.37) and six on the east (9.68). 2014 from the
    // street south-west of it (209585163991658, at 57 m): cream render, brown timber balcony bands, flat roofs with a
    // timber board, green awnings. The 2014 and 2025 views from the south-east (1073903553132653, 1066594085632587,
    // 1459754152018354) show the red house before it and the trees. The east and north sides are guessed.
    id: 'w127025157', name: 'the stepped block',
    exclude: [{ x: 901.8, z: -1183.8, r: 3 }],
    floor: -7.65, base: -8.4, colour: C.cream, shutters: SHUTTERS.none, bay: 1.0, plinth: 0.4,
    parts: [
      { ring: [[903.1, -1171.1], [888.5, -1182.0], [888.5, -1184.4], [896.9, -1178.1], [899.1, -1181.0], [905.2, -1176.4], [905.9, -1177.4], [906.6, -1176.8], [908.7, -1179.5], [909.1, -1179.2]], top: -1.71, railing: [0.2, 0.105, 0.055] },
      {
        ring: [[888.5, -1184.4], [896.9, -1178.1], [899.1, -1181.0], [905.2, -1176.4], [905.9, -1177.4], [898.5, -1182.9], [899.1, -1183.7], [898.0, -1184.5],
          [905.0, -1193.9], [903.5, -1194.6], [902.6, -1193.3], [898.6, -1196.3], [896.9, -1194.1], [896.2, -1194.6]],
        top: 6.37
      },
      { ring: [[898.0, -1184.5], [899.1, -1183.7], [898.5, -1182.9], [906.6, -1176.8], [909.5, -1180.6], [910.3, -1180.0], [915.1, -1186.4], [905.0, -1193.9]], top: 9.68 }
    ],
    outline: [[903.1, -1171.1], [888.5, -1182.0], [888.5, -1184.4], [896.2, -1194.6], [896.9, -1194.1], [898.6, -1196.3], [902.6, -1193.3], [903.5, -1194.6],
      [905.0, -1193.9], [915.1, -1186.4], [910.3, -1180.0], [909.1, -1179.2]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.2, 0.105, 0.055] },
    balconies: [
      { on: [[888.5, -1184.4], [896.9, -1178.1]], s0: 0.6, s1: 9.8, floors: [1.05, 3.95], depth: 1.5, rail: 'timber' },
      { on: [[903.1, -1171.1], [888.5, -1182.0]], s0: 1.0, s1: 17.2, floors: [-4.75], depth: 1.3, rail: 'timber' },
      { on: [[910.3, -1180.0], [915.1, -1186.4]], s0: 0.3, s1: 7.7, floors: [-4.75, -1.85, 1.05, 3.95, 6.85], depth: 1.6, rail: 'timber' },
      { on: [[898.5, -1182.9], [906.6, -1176.8]], s0: 0.8, s1: 9.2, floors: [6.85], depth: 1.4, rail: 'timber' }
    ],
    awnings: [
      { on: [[903.1, -1171.1], [888.5, -1182.0]], s0: 1.0, s1: 17.2, y: -2.15, colour: [0.06, 0.2, 0.11] },
      { on: [[910.3, -1180.0], [915.1, -1186.4]], s0: 0.6, s1: 7.4, y: 9.3, colour: [0.06, 0.2, 0.11] }
    ]
  },
  {
    // The log chalet on the Bünda's corner (batch 18 of 11/1753/1019): a saddle roof (ridge 5.3, eaves 2.3) running
    // north, its eaves to the west and the east, its north gable on the street. 2014 from the street's west (209585163991658,
    // 2082139771928141, 323309699214035, 462472941697751) its west side: dark brown logs over a white ground floor,
    // green shutters, white-framed windows, a log balcony at the south end; from the east (217870769684750,
    // 328364615379452, 3867903846612182) its east side behind the firs. The gables are guessed.
    id: 'w117012199', name: 'the log chalet',
    exclude: [{ x: 878.7, z: -1142.5, r: 3 }],
    floor: -7.86, base: -8.5, colour: C.white, shutters: SHUTTERS.green, bay: 0.95, plinth: 0.25,
    timber: { from: -4.96, colour: C.logs },
    parts: [{ ring: rect(CH, 1.51, 11.94, -4.86, 4.97), roofs: [0] }],
    roofs: [{ a: CH.o, b: at(CH, CH.L, 0), y: 5.3, eaves: 2.3, cL: 6.36, cR: 6.46 }],
    balconies: [{ on: [at(CH, 1.51, -4.86), at(CH, 6.2, -4.86)], s0: 0.3, s1: 4.4, floors: [-2.06], depth: 1.2, rail: 'timber' }],
    doors: [{ on: [at(CH, 1.51, -4.86), at(CH, 1.51, 4.97)], s: 3.57, w: 1.1, colour: [0.2, 0.1, 0.05] }]
  },
  {
    // The white house south of the street (batch 22 of 11/1753/1019, and its batch 0, a slab level with the ground
    // north of it): a saddle roof (ridge 4.9, eaves 0.85) running north with two metres of eaves. 2014 from the street's
    // west (3931083203607442, 211823320398451, 131495965580566): white render, brown-framed windows with brown
    // shutters, the north gable's timber soffit and boards, a timber porch at its foot. The east and south sides are
    // guessed.
    id: 'w127025167', name: 'the white house',
    exclude: [{ x: 851.4, z: -1129.7, r: 3 }, { x: 858.6, z: -1139.7, r: 3 }],
    floor: -8.0, base: -8.6, colour: C.white, shutters: SHUTTERS.brown, bay: 1.0, plinth: 0.35,
    timber: { from: 1.25, colour: C.larch },
    parts: [{ ring: rect(WH, 2.01, 12.18, -6.98, 6.99), roofs: [0] }],
    roofs: [{ a: WH.o, b: at(WH, WH.L, 0), y: 4.9, eaves: 0.85, cL: 8.99, cR: 9.09 }],
    doors: [{ on: [at(WH, 12.18, -6.98), at(WH, 12.18, 6.99)], s: 5.63, w: 1.1, colour: [0.24, 0.13, 0.06], porch: [0.24, 0.13, 0.06] }]
  },
  {
    // Grisonetta (batch 20 of 11/1753/1019): a wide house under a saddle roof (ridge 7.4, eaves 3.6) whose gables face
    // north-north-west and south-south-east, the north gable two metres out over its wall. 2014 from the street's east
    // (1226360437766203, 332288828246914, 2867071693534714) and 2025 (1935330267244883): white render, larch boards on
    // the top storey and the gable, its name over the arched door on the north side under a slate canopy; from the
    // west (502378564461133, 582373946072525) its west side. The cross gable over the west side (ridge 5.6) is left
    // out; the south side is guessed.
    id: 'w126895442', name: 'Grisonetta',
    exclude: [{ x: 822.7, z: -1121.4, r: 3 }],
    floor: -8.19, base: -8.8, colour: C.white, shutters: SHUTTERS.none, bay: 1.0, plinth: 0.35,
    timber: { from: 0.51, colour: C.larch },
    parts: [{ ring: [[816.4, -1112.7], [833.9, -1120.4], [827.8, -1130.1], [822.3, -1127.7], [821.7, -1129.1], [811.2, -1124.6]], roofs: [0] }],
    roofs: [{ a: GR.o, b: at(GR, GR.L + 0.08, 0), y: 7.4, eaves: 3.6, cL: 11.33, cR: 10.95 }],
    doors: [{ on: [[827.8, -1130.1], [822.3, -1127.7]], s: 0.95, w: 1.2, colour: [0.33, 0.19, 0.08], canopy: [0.12, 0.12, 0.13] }],
    letters: [{ on: [[827.8, -1130.1], [822.3, -1127.7]], s: 3.65, w: 3.3, y0: -5.2, y1: -4.5, key: 'grisonetta' }]
  },
  {
    // The cream house west of Grisonetta (batch 11 of 11/1753/1019): a shallow saddle roof (ridge 8.3, eaves 5.5)
    // running north. 2014 from the street's east (2867071693534714, 1226360437766203, 332288828246914): cream render,
    // brown fascia, a small gabled porch on the north side; 2025 (1935330267244883) brown shutters; from the west
    // (306631644342689, 294383582141252) behind the firs. The south side is guessed.
    id: 'w117012194', name: 'the cream house',
    exclude: [{ x: 798.5, z: -1115.5, r: 3 }],
    floor: -8.23, base: -8.9, colour: C.cream, shutters: SHUTTERS.brown, bay: 1.0, plinth: 0.4,
    parts: [{ ring: rect(CR, 1.01, 13.22, -6.01, 6.45), roofs: [0] }],
    roofs: [{ a: CR.o, b: at(CR, CR.L + 0.07, 0), y: 8.3, eaves: 5.5, cL: 7.06, cR: 7.4 }],
    doors: [{ on: [at(CR, 13.22, -6.01), at(CR, 13.22, 6.45)], s: 7.58, w: 1.1, colour: [0.24, 0.13, 0.06], porch: [0.2, 0.1, 0.05] }]
  },
  {
    // The beige block west of the Dischmastrasse (batch 1 of 11/1753/1019): four storeys under a flat roof (3.75).
    // 2014 from the bend (204753221213583, 171300974904532, 1344285369288172, 532891221449094) its north side: beige
    // render, a dark eaves board, a dark stair band; 2013 from the Dischmastrasse (134413508699919, 378322990024187,
    // 1470570016638496, its place off) a block of this kind with balconies along its south side. The south side's
    // balconies and the west side are guessed.
    id: 'w126895487', name: 'the beige block',
    exclude: [{ x: 743, z: -1085.3, r: 3 }],
    floor: -8.8, base: -9.5, colour: C.beige, shutters: SHUTTERS.none, bay: 1.0, plinth: 0.4,
    parts: [{
      ring: [[729.2, -1083.4], [732.2, -1093.7], [733.6, -1093.3], [734.3, -1095.8], [750.9, -1091.1], [750.5, -1089.8], [756.6, -1088.1], [755.6, -1084.4],
        [756.5, -1084.2], [753.9, -1074.8], [745.1, -1077.3], [745.4, -1078.2], [736.2, -1080.8], [736.3, -1081.4]],
      top: 3.75
    }],
    cornice: { out: 0.5, thick: 0.3, colour: [0.1, 0.06, 0.035] },
    balconies: [
      { on: [[753.9, -1074.8], [745.1, -1077.3]], s0: 0.5, s1: 8.6, floors: [-5.9, -3.0, -0.1], depth: 1.5, rail: 'timber' },
      { on: [[745.4, -1078.2], [736.2, -1080.8]], s0: 0.5, s1: 9.0, floors: [-5.9, -3.0, -0.1], depth: 1.5, rail: 'timber' }
    ],
    stair: { on: [[734.3, -1095.8], [750.9, -1091.1]], s0: 7.6, s1: 9.4, colour: [0.12, 0.1, 0.09] }
  },
  {
    // The garage block west of the beige block (batch 14 of 11/1753/1019, excluded with it): two storeys under a flat
    // roof (−3.65), an L along the lane. OpenStreetMap has no building here, so js/buildings.js raises no walls: the
    // module returns its walls' colliders (its south-west corner cut back to the outline of the house south-west of
    // it, w126895456, whose walls stand there). The photographs from the bend show the garage row before it: all
    // guessed.
    id: null, key: 'bw-garages', name: 'the garage block', colliders: true,
    exclude: [{ x: 723.3, z: -1084.2, r: 3 }],
    floor: -9.3, base: -9.8, colour: C.pale, shutters: SHUTTERS.none, bay: 1.0, plinth: 0.3,
    parts: [{
      ring: [[733.1, -1093.1], [733.9, -1096.0], [734.2, -1097.1], [729.3, -1098.5], [726.0, -1091.0], [723.2, -1082.3], [721.5, -1076.2], [712.7, -1078.6],
        [712.1, -1076.6], [716.9, -1075.2], [716.7, -1074.4], [722.5, -1072.8], [724.5, -1072.3], [726.6, -1070.0], [730.5, -1084.1], [732.9, -1092.5]],
      top: -3.65, winFrom: -6.4
    }],
    cornice: { out: 0.35, thick: 0.28, colour: [0.58, 0.58, 0.56] },
    doors: [
      { on: [[726.0, -1091.0], [723.2, -1082.3]], s: 2.4, w: 2.5, colour: [0.36, 0.35, 0.33] },
      { on: [[726.0, -1091.0], [723.2, -1082.3]], s: 5.6, w: 2.5, colour: [0.36, 0.35, 0.33] }
    ]
  },
  {
    // The garage row at the bend (batch 3 of 11/1753/1019) between the street and the beige block's north side: six
    // garages stepped along its west side under a flat roof (−2.5 to −3.3 in the survey) that reaches three metres out
    // over their doors on posts, a storeroom storey over them. OpenStreetMap has no building here: the module returns
    // its walls' and posts' colliders. 2014 from the bend (204753221213583, 171300974904532): the pale slab's edge on its
    // posts before the beige block; its walls and the storey's windows are guessed.
    id: null, key: 'bw-garage-row', name: 'the garage row', colliders: true,
    exclude: [{ x: 738, z: -1104.4, r: 3 }],
    floor: -8.73, base: -9.3, colour: C.pale, shutters: SHUTTERS.none, bay: 1.0, plinth: 0.3,
    parts: [{
      ring: [[738.3, -1095.5], [745.0, -1111.2], [740.5, -1115.0], [738.6, -1112.9], [739.2, -1112.5], [737.5, -1110.3], [738.1, -1109.8], [736.4, -1107.7],
        [737.0, -1107.2], [735.2, -1105.1], [735.8, -1104.6], [734.1, -1102.5], [734.7, -1102.0], [733.0, -1099.9]],
      top: -3.05, winFrom: -5.83
    }],
    canopy: {
      ring: [[729.6, -1094.6], [733.6, -1092.7], [738.4, -1094.9], [746.3, -1110.3], [739.3, -1116.3]], y: -2.75, thick: 0.3,
      edge: [0.6, 0.6, 0.58], posts: [[729.9, -1095.1], [739.0, -1115.8]], step: 3.6
    },
    doors: [
      { on: [[740.5, -1115.0], [738.6, -1112.9]], s: 1.42, w: 2.3, colour: [0.42, 0.42, 0.4] },
      { on: [[739.2, -1112.5], [737.5, -1110.3]], s: 1.39, w: 2.3, colour: [0.42, 0.42, 0.4] },
      { on: [[738.1, -1109.8], [736.4, -1107.7]], s: 1.35, w: 2.3, colour: [0.42, 0.42, 0.4] },
      { on: [[737.0, -1107.2], [735.2, -1105.1]], s: 1.38, w: 2.3, colour: [0.42, 0.42, 0.4] },
      { on: [[735.8, -1104.6], [734.1, -1102.5]], s: 1.35, w: 2.3, colour: [0.42, 0.42, 0.4] },
      { on: [[734.7, -1102.0], [733.0, -1099.9]], s: 1.35, w: 2.3, colour: [0.42, 0.42, 0.4] }
    ]
  },
  {
    // Dischmastrasse 17 east of the street (batch 4 of 11/1753/1019, 12.1 m, its flat roof at 3.12): a house of flats in
    // larch boards all round. After the user's photographs, December 2026: IMG_5199 (its west front from the
    // Dischmastrasse, camera at about 761/-1071; its compass said 353, but the place, the street before it and the low
    // sun on the front say east, about 80°), IMG_5213 and IMG_5212 (behind the chalet at Dischmastrasse 19, from the south
    // on the street) and IMG_5210 (its east side from the field, right of the chalet): horizontal boards of orange
    // larch, white window frames, three anthracite sectional garage doors and the entrance door on the ground floor of the
    // street front's northern block (the "17" on its plate at the left), a wide balcony of slatted larch over the garages
    // and another under the roof, the flat roof overhanging well over a larch soffit; south of it the front stepped back
    // twice (1.5 m and 4 m), the far step's balconies of boards gone grey. The survey's single flat roof holds: what
    // reads as two roof levels in the photograph is the northern block standing 1.5 m forward. Three storeys of 3.5 m.
    // The north and south sides are guessed (balconies of grey boards on the south, as on the far step).
    id: 'w126895500', name: 'Dischmastrasse 17',
    exclude: [{ x: 784.2, z: -1075.2, r: 3 }],
    floor: -9.0, storey: 3.5, base: -9.9, colour: C.larchBoards, shutters: SHUTTERS.none, bay: 1.0, plinth: 0.2,
    timber: { from: -9.9, colour: C.larchBoards },
    parts: [
      // the northern block over the garages (no windows on the garages' storey), the stepped southern part
      { ring: [[775.0, -1080.4], [779.1, -1071.1], [780.5, -1071.7], [789.47, -1075.72], [788.9, -1077.0], [791.0, -1078.0], [787.5, -1086.0]], top: 3.12, winFrom: -5.5 },
      { ring: [[780.5, -1071.7], [782.7, -1066.6], [786.7, -1068.4], [788.4, -1064.7], [793.4, -1066.9], [789.47, -1075.72]], top: 3.12 }
    ],
    outline: [[779.1, -1071.1], [780.5, -1071.7], [782.7, -1066.6], [786.7, -1068.4], [788.4, -1064.7], [793.4, -1066.9], [788.9, -1077.0], [791.0, -1078.0], [787.5, -1086.0], [775.0, -1080.4]],
    cornice: { out: 1.3, thick: 0.45, colour: [0.3, 0.16, 0.075], roofed: true },
    balconies: [
      // over the garages, along the street front's northern block, and the one under the roof
      { on: [[775.0, -1080.4], [779.1, -1071.1]], s0: 0, s1: 10.15, floors: [-5.5], depth: 1.6, rail: 'larch' },
      { on: [[775.0, -1080.4], [779.1, -1071.1]], s0: 0.8, s1: 10.15, floors: [-2.0], depth: 0.9, rail: 'larch' },
      // the far step's and the south side's, of grey boards
      { on: [[786.7, -1068.4], [788.4, -1064.7]], s0: 0, s1: 4.07, floors: [-5.5, -2.0], depth: 1.6, rail: 'grey' },
      { on: [[788.4, -1064.7], [793.4, -1066.9]], s0: 0.3, s1: 5.2, floors: [-5.5, -2.0], depth: 1.6, rail: 'grey' }
    ],
    doors: [
      { on: [[775.0, -1080.4], [779.1, -1071.1]], s: 2.3, w: 2.5, h: 2.45, colour: C.anthracite, garage: true },
      { on: [[775.0, -1080.4], [779.1, -1071.1]], s: 5.5, w: 2.5, h: 2.45, colour: C.anthracite, garage: true },
      { on: [[775.0, -1080.4], [779.1, -1071.1]], s: 8.65, w: 2.5, h: 2.45, colour: C.anthracite, garage: true },
      { on: [[780.5, -1071.7], [782.7, -1066.6]], s: 0.85, w: 1.0, colour: C.anthracite }
    ],
    letters: [{ on: [[775.0, -1080.4], [779.1, -1071.1]], s: 0.6, w: 0.36, y0: -6.25, y1: -6.0, key: 'no17' }]
  },
  {
    // The chalet in the lane south of the bend (batch 23 of 11/1753/1019): a saddle roof (ridge 6.1, eaves 2.2)
    // running north-north-east, a one-storey garage at its north end under a low saddle (−2.6) of its own. No
    // photograph shows it: a Davos chalet of the quarter, white render under larch boards from the second storey,
    // brown shutters; all guessed.
    id: 'w126895417', name: 'the chalet in the lane',
    exclude: [{ x: 758.3, z: -1044.2, r: 3 }],
    floor: -9.1, base: -10.4, colour: C.white, shutters: SHUTTERS.brown, bay: 1.0, plinth: 0.4,
    timber: { from: -3.3, colour: C.larch },
    parts: [
      { ring: rect(LN, 1.0, 10.86, -6.51, 7.09), roofs: [0] },
      { ring: rect(LN, 10.86, 13.75, -6.51, -1.2), roofs: [1], closed: true }
    ],
    outline: [at(LN, 1.0, -6.51), at(LN, 13.75, -6.51), at(LN, 13.75, -1.2), at(LN, 10.86, -1.2), at(LN, 10.86, 7.09), at(LN, 1.0, 7.09)].map(R2),
    roofs: [
      { a: LN.o, b: at(LN, LN.L, 0), y: 6.1, eaves: 2.2, cL: 7.52, cR: 8.08 },
      { a: at(LN, 9.5, -3.85), b: at(LN, 14.65, -3.85), y: -2.6, eaves: -4.0, cL: 4.35, cR: 3.65 }
    ],
    doors: [
      { on: [at(LN, 13.75, -6.51), at(LN, 13.75, -1.2)], s: 2.65, w: 2.6, colour: [0.24, 0.13, 0.06] },
      { on: [at(LN, 1.0, -6.51), at(LN, 1.0, 7.09)], s: 5.45, w: 1.1, colour: [0.24, 0.13, 0.06], porch: [0.2, 0.1, 0.05] }
    ],
    balconies: [{ on: [at(LN, 1.0, -6.51), at(LN, 1.0, 7.09)], s0: 2.0, s1: 11.6, floors: [-3.3], depth: 1.3, rail: 'timber' }]
  }
];
lowerHouses('buenda-west', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

// --- Roofs ------------------------------------------------------------------------------------------------------------------
/** The roof's frame (a→b), its length */
export const roofFrame = (R) => frame(R.a, R.b);
/** A roof's height (its upper face) over a world point, or null outside its outline */
export function roofY(R, x, z) {
  const F = roofFrame(R), [t, c] = local(F, x, z);
  if (t < -1e-6 || t > F.L + 1e-6 || c < -R.cL - 1e-6 || c > R.cR + 1e-6) return null;
  const drop = R.y - R.eaves;
  return R.y - drop * (c >= 0 ? c / R.cR : -c / R.cL);
}
/** A roof's outline (world x, z) */
export function roofRing(R) {
  const F = roofFrame(R);
  return [at(F, 0, -R.cL), at(F, F.L, -R.cL), at(F, F.L, R.cR), at(F, 0, R.cR)];
}

/** How high a part stands at a world point (the walls' top there): its flat roof, or its roofs' highest a step under them */
export function partTop(house, part, x, z) {
  if (part.top !== undefined) return part.top;
  let y = -Infinity;
  for (const i of part.roofs) { const r = roofY(house.roofs[i], x, z); if (r !== null) y = Math.max(y, r - 0.06); }
  return Number.isFinite(y) ? y : Math.min(...part.roofs.map((i) => house.roofs[i].eaves));
}
/** The outline the player's walls stand on (js/landmarks.js SURVEYED_FOOTPRINTS): the parts' union at the ground */
export const groundOutline = (house) => house.outline || house.parts[0].ring;
/** Is a point inside one of the quarter's houses? */
export const insideQuarter = (x, z) => HOUSES.some((h) => pointInRing(groundOutline(h), x, z) || h.parts.some((p) => pointInRing(p.ring, x, z)));

/**
 * A wall's frame from a segment (a, b) on a part's outline, turned so that it faces out of that part (its n leaving
 * it: over a lower part before it, such as a terrace, too)
 */
export function wallOut(house, a, b) {
  const F = wallFrame(a, b), o = onWall(F, F.len / 2, 0.4), i = onWall(F, F.len / 2, -0.4);
  return house.parts.some((p) => pointInRing(p.ring, ...i) && !pointInRing(p.ring, ...o)) ? F : wallFrame(b, a);
}

/** The camera spots for a look along the street (world [px, py, pz, tx, ty, tz]) */
export const VIEWS = {
  // the street's east end where the 2014 photographs of Grisonetta, the cream house and the apricot block were taken
  grisonetta: [824, -6.2, -1142, 790, -2.0, -1126],
  // the street at the white house, looking east to the log chalet (2014, 209585163991658)
  chalet: [843, -5.9, -1148, 880, -2.0, -1141],
  // the stepped block from the street at the Bünda
  stepped: [872, -5.6, -1160, 903, 0.0, -1184],
  // the bend looking south-south-east: the beige block, the garage block, the new block behind Sunna Egg
  bend: [744, -6.4, -1127, 745, -3.0, -1086],
  // Dischmastrasse 17's street front, where the user's photograph IMG_5199 was taken
  dischma17: [762, -7.25, -1071, 783, -4.5, -1075]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
