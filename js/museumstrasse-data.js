// The Museumstrasse in Davos Dorf east (js/museumstrasse.js): thirteen houses along the street from the Heimatmuseum
// to the Goristrasse, and two garage buildings OpenStreetMap does not have, by hand in one module, each its surveyed
// volumes, its roofs and its look. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (tiles 11/1754/1022, 11/1755/1022–1024, 11/1756/1024; the batches named at each house): the
// outlines below are its walls at the ground (or its flat roofs' outlines, the walls under them), the roofs its sloped
// triangles cleaned into planes; heights in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south).
// The street runs from 999/−1347 south-east past the Heimatmuseum (1061/−1424) to 1105/−1506, then south along
// x ≈ 1150–1160 and south-east to 1211/−1678. The Federal Register of Buildings (js/gwr-data.js) dates them: the
// two blocks at the north end 2011, the Heimatmuseum's house 1919, the blocks along the street 1973–1976, the twins
// on the Bedraweg 1998, the block with the curved front 2008, the newest 2022, the garage hall 2017. The look after
// Mapillary's street views (CC BY-SA, all from 29 December 2014, all taken from the street south and south-west of the
// houses): each house's note says which photographs show it and what is guessed. Where none does, the quarter's
// style: Davos blocks of the 1970s in white, cream, sand or salmon render with timber balcony bands, the newer ones
// light grey or white with glass balconies and dark frames.
import { lowerHouses } from './house-heights.js';
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

export const STOREY = 2.9;
// a window (m over its storey's foot, in a storey of STOREY; a house of higher storeys scales it), its half width; the
// bays' spacing along a wall (scaled by a house's `bay`)
export const WIN = { lo: 0.9, hi: 2.2, half: 0.58 };
export const BAY = 2.7;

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

// --- Colours (linear) ----------------------------------------------------------------------------------------------------
export const COLOURS = {
  white: [0.6, 0.6, 0.575], offWhite: [0.58, 0.565, 0.52], cream: [0.58, 0.52, 0.38], sand: [0.55, 0.45, 0.29],
  apricot: [0.6, 0.38, 0.25], salmon: [0.56, 0.41, 0.31], palePink: [0.6, 0.46, 0.42], paleYellow: [0.6, 0.53, 0.33],
  lightGrey: [0.45, 0.45, 0.43], grey: [0.36, 0.36, 0.35], larch: [0.3, 0.16, 0.07]
};
const C = COLOURS;
// The windows' kinds (the walls' material draws them): shutters beside every window (none, green, white, brown, dark
// red), or none and anthracite frames (the newer blocks)
export const SHUTTERS = { none: 0, green: 1, white: 2, brown: 3, red: 4, dark: 5 };
const TIMBER_RAIL = 'timber', GLASS_RAIL = 'glass';

// --- The frames the pitched roofs are laid out in ------------------------------------------------------------------------
// The Heimatmuseum: along its ridge (east-north-east), c towards the street (south-south-east)
const HM = frame([1039.9, -1443.5], [1055.9, -1440.3]);
// Casa Monadura: along its ridge (north-north-east from the south gable), c east-south-east
const CM = frame([1071.8, -1491.6], [1074.8, -1507.4]);

/**
 * Each house: `id` (OpenStreetMap; null where OpenStreetMap has no building: then `key`, and `colliders`), `name`,
 * `exclude` (swissBUILDINGS3D's batches' centres, r 3), `floor` (its storeys' grid: the ground floor's foot), `storey`
 * (its storeys' height, STOREY if left out), `base` (how far down its walls reach), `colour` (its render), `shutters`,
 * `bay` (its bays' spacing as a share of BAY), `plinth` (the grey render along its foot, m over the ground), `timber`
 * ({ from, colour, parts? }: larch boards over `from`), `parts` ({ ring, top } flat-roofed, `winFrom` its windows from
 * this storey up, `railing` round a terrace on it, `colour` its own; { ring, roofs: [i] } under the house's pitched
 * roofs), `outline` (the player's walls: the parts' union at the ground if left out), `roofs` ({ a, b: the ridge's ends
 * at the verges, y: the ridge, eaves (left of a→b), eavesR (right), cL, cR: how far the eaves lie left and right of
 * a→b (cR 0: a shed, its high edge on a→b), skin: 'roof' (dark) or 'brown' }), `cornice` (an eaves slab round flat
 * roofs: { out, thick, colour, parts? }), `slabs` (a slab round a part at `y`), `balconies` ({ on: a stretch of a wall,
 * s0?, s1?, floors, depth, rail }), `bows` (curved balconies: { ring: their outline, the wall's stretch closing it,
 * floors, top: a roof slab over them }), `doors` ({ on, s, w, colour, canopy?, arch?, garage? }), `letters` ({ on, s, w,
 * y0, y1, key }), `chimneys` ([x, z, y top]), `dormers` ({ roof, t, c: the front's distance from the ridge, w, h }).
 */
export const HOUSES = [
  {
    // The south-west block at the street's north end (batch 9 of 11/1754/1022, shared with the block north-east of
    // it, OpenStreetMap's other half of one surveyed volume): five storeys under a flat roof (11.48), built 2011. No
    // photograph shows it: light grey render, the top storey in larch boards, anthracite frames, glass balconies on the
    // south-west and south-east; all guessed.
    id: 'w213404324', name: 'the grey block',
    exclude: [{ x: 1004.4, z: -1410.5, r: 3 }],
    floor: -3.2, base: -4.2, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 1.05, plinth: 0.35,
    timber: { from: 8.4, colour: C.larch },
    parts: [{ ring: [[1015.9, -1420.1], [997.6, -1438.5], [985.0, -1425.9], [1002.0, -1409.1], [1007.3, -1411.5]], top: 11.48 }],
    cornice: { out: 0.35, thick: 0.3, colour: [0.1, 0.1, 0.105] },
    balconies: [
      { on: [[985.0, -1425.9], [1002.0, -1409.1]], s0: 1.2, s1: 22.6, floors: [-0.3, 2.6, 5.5, 8.4], depth: 1.8, rail: GLASS_RAIL },
      { on: [[1007.3, -1411.5], [1015.9, -1420.1]], s0: 1.0, s1: 11.2, floors: [-0.3, 2.6, 5.5, 8.4], depth: 1.8, rail: GLASS_RAIL }
    ],
    doors: [{ on: [[1015.9, -1420.1], [997.6, -1438.5]], s: 12.6, w: 1.6, colour: [0.08, 0.08, 0.085], canopy: [0.1, 0.1, 0.105] }]
  },
  {
    // The north-east block (the same batch: one development with the grey block, 2011): five storeys under the same
    // flat roof. White render, the top storey in larch, anthracite frames, glass balconies on the south-west and the
    // south-east; all guessed.
    id: 'w1527437013', name: 'the white block',
    exclude: [],
    floor: -3.2, base: -4.2, colour: C.white, shutters: SHUTTERS.dark, bay: 1.05, plinth: 0.35,
    timber: { from: 8.4, colour: C.larch },
    parts: [{ ring: [[1002.0, -1409.1], [993.4, -1400.5], [1011.3, -1382.5], [1023.7, -1395.0], [1007.3, -1411.5]], top: 11.48 }],
    cornice: { out: 0.35, thick: 0.3, colour: [0.1, 0.1, 0.105] },
    balconies: [
      { on: [[993.4, -1400.5], [1011.3, -1382.5]], s0: 1.2, s1: 24.2, floors: [-0.3, 2.6, 5.5, 8.4], depth: 1.8, rail: GLASS_RAIL },
      { on: [[1011.3, -1382.5], [1023.7, -1395.0]], s0: 1.0, s1: 16.6, floors: [-0.3, 2.6, 5.5, 8.4], depth: 1.8, rail: GLASS_RAIL }
    ],
    doors: [{ on: [[1023.7, -1395.0], [1007.3, -1411.5]], s: 11.6, w: 1.6, colour: [0.08, 0.08, 0.085], canopy: [0.1, 0.1, 0.105] }]
  },
  {
    // The Heimatmuseum (batch 4 of 11/1754/1022, its porch batch 1 of 11/1755/1022): an old Davos house of four
    // storeys under a saddle roof (ridge 14.5, eaves 10.4 on the south, 10.1 on the north) running east-north-east,
    // a one-storey porch on the street side under a lean-to (5.7 to 5.0). 2014 from the street south of it
    // (955089838600366, 364596188325804, both looking north-north-east up the street, the museum on their left): white
    // render, dark red shutters, small windows, three dormers and three chimneys on the south slope, the porch white
    // with an arched window. The north side, the gables and the north dormers are guessed; the generic museum sign of
    // js/shops-data.js stays.
    id: 'w117012345', name: 'the Heimatmuseum',
    exclude: [{ x: 1047.9, z: -1442.1, r: 3 }, { x: 1049.9, z: -1434.1, r: 3 }],
    floor: -1.9, storey: 3.1, base: -2.9, colour: C.white, shutters: SHUTTERS.red, bay: 1.3, plinth: 0.5,
    parts: [
      { ring: [[1052.6, -1434.9], [1054.0, -1434.6], [1055.2, -1440.3], [1056.4, -1446.5], [1041.8, -1449.5], [1039.4, -1437.5], [1046.3, -1436.2]], roofs: [0] },
      { ring: [[1046.3, -1436.2], [1045.6, -1433.9], [1054.4, -1431.9], [1054.0, -1434.6]], roofs: [1] }
    ],
    roofs: [
      { a: HM.o, b: at(HM, HM.L, 0), y: 14.5, eaves: 10.1, eavesR: 10.4, cL: 6.94, cR: 6.67, skin: 'brown' },
      // (the porch's lean-to: its high edge along the house's wall, falling to the street)
      { a: [1055.13, -1434.45], b: [1045.33, -1436.55], y: 5.7, eaves: 5.0, cL: 2.85, cR: 0, skin: 'brown' }
    ],
    chimneys: [[...at(HM, 2.6, 1.6), 15.9], [...at(HM, 8.2, 1.4), 15.9], [...at(HM, 13.8, 1.6), 15.9]],
    dormers: [
      { roof: 0, t: 3.2, c: 4.3, w: 1.5, h: 1.45 }, { roof: 0, t: 8.2, c: 4.3, w: 1.5, h: 1.45 }, { roof: 0, t: 13.2, c: 4.3, w: 1.5, h: 1.45 },
      { roof: 0, t: 5.6, c: -4.5, w: 1.5, h: 1.45 }, { roof: 0, t: 10.8, c: -4.5, w: 1.5, h: 1.45 }
    ],
    doors: [{ on: [[1045.6, -1433.9], [1054.4, -1431.9]], s: 6.6, w: 1.4, colour: [0.22, 0.11, 0.05], arch: true }]
  },
  {
    // Casa Monadura (batch 0 of 11/1755/1023): five storeys under a low saddle roof (ridge 17.8, eaves 13.7) running
    // north-north-west, its gable to the street on the south, built 1975. 2014 from the street south of it
    // (874999046386597, 516049236072782, 455179732244172; the white house w116881190 before it on their left):
    // apricot render, white frames, a stack of dark timber balconies in the gable's middle and one under the ridge,
    // a dark roof with deep eaves; from the street's bend (577360279825172) its east side with the name beside the
    // door. The west and north sides are guessed.
    id: 'w116881247', name: 'Casa Monadura',
    exclude: [{ x: 1073.3, z: -1499.5, r: 3 }],
    floor: -1.3, base: -2.2, colour: C.apricot, shutters: SHUTTERS.none, bay: 1.0, plinth: 0.35,
    parts: [{ ring: [[1082.1, -1491.1], [1084.7, -1504.0], [1064.4, -1507.9], [1061.9, -1495.1]], roofs: [0] }],
    roofs: [{ a: CM.o, b: at(CM, CM.L, 0), y: 17.8, eaves: 13.7, eavesR: 13.8, cL: 11.88, cR: 11.78, skin: 'roof' }],
    balconies: [
      { on: [[1061.9, -1495.1], [1082.1, -1491.1]], s0: 5.2, s1: 15.4, floors: [1.6, 4.5, 7.4, 10.3], depth: 1.6, rail: TIMBER_RAIL },
      { on: [[1061.9, -1495.1], [1082.1, -1491.1]], s0: 7.6, s1: 13.0, floors: [13.2], depth: 1.2, rail: TIMBER_RAIL }
    ],
    doors: [{ on: [[1082.1, -1491.1], [1084.7, -1504.0]], s: 2.3, w: 1.3, colour: [0.2, 0.1, 0.05], canopy: [0.1, 0.07, 0.05] }],
    letters: [{ on: [[1082.1, -1491.1], [1084.7, -1504.0]], s: 5.0, w: 3.4, y0: 1.15, y1: 1.7, key: 'monadura' }]
  },
  {
    // The salmon block south-east of Casa Monadura (batch 4 of 11/1755/1023): five storeys under a flat roof (15.09)
    // with a deep eaves, built 1975. 2014 from the street's bend (577360279825172, 475517546902715, 780020422646545)
    // its south side behind Casa Monadura: salmon render, a dark timber balcony band on every storey, a dark eaves
    // board; from the south-west (540098163816106) its east end. The north and west sides are guessed.
    id: 'w116881228', name: 'the salmon block',
    exclude: [{ x: 1088.3, z: -1534, r: 3 }],
    floor: -1.15, storey: 3.15, base: -2.4, colour: C.salmon, shutters: SHUTTERS.none, bay: 1.0, plinth: 0.35,
    parts: [{ ring: [[1097.2, -1525.1], [1099.9, -1538.7], [1079.3, -1542.8], [1076.6, -1529.2]], top: 15.09 }],
    cornice: { out: 0.9, thick: 0.35, colour: [0.12, 0.07, 0.04] },
    balconies: [
      { on: [[1076.6, -1529.2], [1097.2, -1525.1]], s0: 0.4, s1: 20.6, floors: [2.0, 5.15, 8.3, 11.45], depth: 1.6, rail: TIMBER_RAIL }
    ],
    doors: [{ on: [[1099.9, -1538.7], [1079.3, -1542.8]], s: 10.5, w: 1.4, colour: [0.2, 0.1, 0.05], canopy: [0.12, 0.07, 0.04] }]
  },
  {
    // The white block on the corner (batch 10 of 11/1755/1023): five storeys to a slab reaching a metre out (13.04), a
    // storey over it under a roof slab (15.96), built 1973. 2014 from the lane south-west of it (210148067274320,
    // 484397866139217, 730174140996125, 256217569570181, 337654281272155): white render, dark timber balconies stacked
    // at the south-west corner and two by two on the south side, the two slabs' white edges. The north and east sides
    // are guessed.
    id: 'w127034379', name: 'the white corner block',
    exclude: [{ x: 1131.6, z: -1557, r: 3 }],
    floor: -0.7, storey: 2.75, base: -1.6, colour: C.offWhite, shutters: SHUTTERS.none, bay: 1.0, plinth: 0.35,
    parts: [{ ring: [[1120.1, -1552.9], [1140.4, -1547.4], [1143.4, -1562.2], [1121.9, -1566.4], [1121.9, -1562.2], [1121.1, -1562.3]], top: 15.96 }],
    cornice: { out: 0.8, thick: 0.35, colour: [0.55, 0.55, 0.53] },
    slabs: [{ part: 0, y: 13.04, out: 1.0, thick: 0.3, colour: [0.55, 0.55, 0.53] }],
    balconies: [
      { on: [[1120.1, -1552.9], [1140.4, -1547.4]], s0: 7.6, s1: 13.6, floors: [2.05, 4.8, 7.55, 10.3], depth: 1.5, rail: TIMBER_RAIL },
      { on: [[1121.1, -1562.3], [1120.1, -1552.9]], s0: 4.4, s1: 9.3, floors: [2.05, 4.8, 7.55, 10.3], depth: 1.5, rail: TIMBER_RAIL }
    ],
    doors: [{ on: [[1140.4, -1547.4], [1143.4, -1562.2]], s: 4.2, w: 1.4, colour: [0.2, 0.1, 0.05], canopy: [0.55, 0.55, 0.53] }]
  },
  {
    // The garage row south of the white corner block (batch 11 of 11/1755/1023): five garages on the lane under a flat
    // roof (5.17), a storeroom storey over them. OpenStreetMap has no building here: the module returns its walls'
    // colliders. 2014 from the lane (730174140996125, 210148067274320): pale render, brown garage doors; the storey's
    // windows are guessed.
    id: null, key: 'mu-garages', name: 'the garage row', colliders: true,
    exclude: [{ x: 1121.2, z: -1543.5, r: 3 }],
    floor: -0.7, base: -1.4, colour: C.offWhite, shutters: SHUTTERS.none, bay: 1.0, plinth: 0.3,
    parts: [{ ring: [[1120.1, -1552.9], [1126.3, -1551.22], [1123.2, -1533.9], [1116.0, -1535.3]], top: 5.17, winFrom: 2.2 }],
    cornice: { out: 0.25, thick: 0.25, colour: [0.55, 0.55, 0.53] },
    doors: [2.2, 5.6, 9.0, 12.4, 15.8].map((s) => ({ on: [[1120.1, -1552.9], [1116.0, -1535.3]], s, w: 2.5, colour: [0.24, 0.1, 0.05], garage: true }))
  },
  {
    // The block south of the lane's end (batch 10 of 11/1755/1024, and batch 8 of 11/1755/1023, its two-storey front
    // wing on the south whose roof is a terrace, 5.14): five storeys under a flat roof (15.39) with a deep eaves, built
    // 1975. The photographs from the lane look past it (the white corner block stands before it): pale render, brown
    // shutters, timber balconies on the east and the west; all guessed.
    id: 'w127034344', name: 'the pale block',
    exclude: [{ x: 1135, z: -1597.2, r: 3 }, { x: 1135.2, z: -1588.4, r: 3 }],
    floor: -0.4, storey: 3.0, base: -1.6, colour: C.cream, shutters: SHUTTERS.brown, bay: 1.0, plinth: 0.35,
    parts: [
      { ring: [[1125.9, -1593.7], [1142.4, -1590.8], [1144.3, -1602.0], [1127.8, -1604.9]], top: 15.39 },
      { ring: [[1124.2, -1586.5], [1144.8, -1583.0], [1146.0, -1590.2], [1142.4, -1590.8], [1125.9, -1593.7]], top: 5.14, railing: [0.16, 0.085, 0.045] }
    ],
    cornice: { out: 0.9, thick: 0.35, colour: [0.14, 0.08, 0.045], parts: [0] },
    balconies: [
      { on: [[1142.4, -1590.8], [1144.3, -1602.0]], s0: 1.4, s1: 9.9, floors: [2.6, 5.6, 8.6, 11.6], depth: 1.5, rail: TIMBER_RAIL },
      { on: [[1127.8, -1604.9], [1125.9, -1593.7]], s0: 1.4, s1: 9.9, floors: [2.6, 5.6, 8.6, 11.6], depth: 1.5, rail: TIMBER_RAIL }
    ],
    doors: [{ on: [[1124.2, -1586.5], [1144.8, -1583.0]], s: 10.4, w: 1.6, colour: [0.2, 0.1, 0.05], canopy: [0.14, 0.08, 0.045] }]
  },
  {
    // The garage hall on the Goristrasse (batch 8 of 11/1755/1024, 2017): a flat-roofed hall (5.71) of two levels,
    // its gate on the street. OpenStreetMap has no building here: the module returns its walls' colliders. Its north
    // side is cut back to the outline of the house north of it (w127034322), whose walls stand there. No photograph
    // shows it: grey render, the upper level's windows, a dark gate; all guessed.
    id: null, key: 'mu-garage-hall', name: 'the garage hall', colliders: true,
    exclude: [{ x: 1148.3, z: -1618.1, r: 3 }],
    floor: -0.2, base: -1.0, colour: C.grey, shutters: SHUTTERS.dark, bay: 1.2, plinth: 0.3,
    parts: [{ ring: [[1139.2, -1624.4], [1157.8, -1623.2], [1156.8, -1610.3], [1155.6, -1607.4], [1138.7, -1610.7], [1138.5, -1616.6]], top: 5.71, winFrom: 2.7 }],
    cornice: { out: 0.2, thick: 0.3, colour: [0.2, 0.2, 0.2] },
    doors: [{ on: [[1139.2, -1624.4], [1138.5, -1616.6]], s: 3.9, w: 3.2, colour: [0.16, 0.16, 0.17], garage: true }]
  },
  {
    // The pink house on the Bedraweg (batches 12, 2 and 1 of 11/1755/1023), twin of the house south-west of the next
    // one: five storeys under a flat roof with a deep eaves (17.42) on the north, four on the south under a terrace
    // (14.65), curved balconies stacked over the south front under a slab (13.52), built 1998. No photograph shows it:
    // pale pink render, green shutters, glass and steel railings; all guessed.
    id: 'w127034504', name: 'the pink twin',
    exclude: [{ x: 1180.7, z: -1591.7, r: 3 }, { x: 1178.3, z: -1586.4, r: 3 }, { x: 1178, z: -1581.6, r: 3 }],
    floor: 1.2, storey: 3.2, base: 0.3, colour: C.palePink, shutters: SHUTTERS.green, bay: 1.0, plinth: 0.35,
    parts: [
      { ring: [[1171.1, -1588.5], [1178.4, -1586.9], [1178.2, -1585.9], [1187.3, -1583.8], [1190.1, -1595.8], [1173.7, -1599.6], [1171.9, -1592.0]], top: 17.42 },
      { ring: [[1169.4, -1584.3], [1186.5, -1580.5], [1187.3, -1583.8], [1178.2, -1585.9], [1178.4, -1586.9], [1171.1, -1588.5]], top: 14.65, railing: [0.2, 0.21, 0.22] }
    ],
    cornice: { out: 0.6, thick: 0.35, colour: [0.55, 0.55, 0.53], parts: [0] },
    bows: [{
      ring: [[1171.2, -1584.0], [1170.7, -1584.1], [1170.4, -1583.0], [1171.3, -1582.3], [1173.2, -1581.0], [1175.4, -1579.9], [1178.7, -1579.2],
        [1181.2, -1578.9], [1183.8, -1579.2], [1185.4, -1579.7], [1185.6, -1580.7], [1185.1, -1580.8]],
      floors: [4.4, 7.6, 10.8], top: 13.52
    }],
    doors: [{ on: [[1173.7, -1599.6], [1171.9, -1592.0]], s: 3.9, w: 1.5, colour: [0.06, 0.16, 0.08], canopy: [0.2, 0.21, 0.22] }]
  },
  {
    // The sand block between the Museumstrasse and the Bedraweg (batch 7 of 11/1755/1023): six storeys under a flat roof
    // (17.26), its south side stepped round three stair cores, built 1975. 2014 from the street's bend
    // (540098163816106, 577360279825172, at 110 m, past the white corner block): sand render, a dark timber balcony on
    // every storey of the south side's stretches, a thin dark eaves. The north side is guessed; its walls stand on the
    // roof's outline, up to half a metre out of the survey's walls.
    id: 'w127034271', name: 'the sand block',
    exclude: [{ x: 1182.6, z: -1549.5, r: 3 }],
    floor: 0.3, storey: 2.82, base: -0.6, colour: C.sand, shutters: SHUTTERS.none, bay: 1.0, plinth: 0.35,
    parts: [{
      ring: [[1164.4, -1548.6], [1165.6, -1552.4], [1166.4, -1552.1], [1169.4, -1562.0], [1196.3, -1553.8], [1196.0, -1552.7], [1200.7, -1551.3], [1197.7, -1541.5],
        [1199.1, -1541.1], [1197.9, -1537.0], [1190.2, -1539.4], [1190.6, -1540.8], [1188.6, -1541.5], [1188.3, -1540.5], [1180.3, -1543.0], [1180.5, -1543.8],
        [1177.6, -1544.7], [1177.2, -1543.3], [1171.8, -1544.9], [1172.5, -1547.3], [1171.1, -1547.7], [1170.8, -1546.6]],
      top: 17.26
    }],
    // (the player's walls across the west stair core's narrow recess)
    outline: [[1164.4, -1548.6], [1165.6, -1552.4], [1166.4, -1552.1], [1169.4, -1562.0], [1196.3, -1553.8], [1196.0, -1552.7], [1200.7, -1551.3], [1197.7, -1541.5],
      [1199.1, -1541.1], [1197.9, -1537.0], [1190.2, -1539.4], [1190.6, -1540.8], [1188.6, -1541.5], [1188.3, -1540.5], [1180.3, -1543.0], [1180.5, -1543.8],
      [1177.6, -1544.7], [1177.2, -1543.3], [1171.8, -1544.9], [1170.8, -1546.6]],
    cornice: { out: 0.3, thick: 0.3, colour: [0.12, 0.07, 0.04] },
    balconies: [
      { on: [[1190.2, -1539.4], [1197.9, -1537.0]], s0: 0.3, s1: 7.8, floors: [3.12, 5.94, 8.76, 11.58, 14.4], depth: 1.5, rail: TIMBER_RAIL },
      { on: [[1180.3, -1543.0], [1188.3, -1540.5]], s0: 0.3, s1: 8.1, floors: [3.12, 5.94, 8.76, 11.58, 14.4], depth: 1.5, rail: TIMBER_RAIL },
      { on: [[1171.8, -1544.9], [1177.2, -1543.3]], s0: 0.3, s1: 5.3, floors: [3.12, 5.94, 8.76, 11.58, 14.4], depth: 1.5, rail: TIMBER_RAIL },
      { on: [[1164.4, -1548.6], [1170.8, -1546.6]], s0: 0.3, s1: 6.4, floors: [3.12, 5.94, 8.76, 11.58, 14.4], depth: 1.5, rail: TIMBER_RAIL }
    ],
    doors: [
      { on: [[1196.3, -1553.8], [1169.4, -1562.0]], s: 9.4, w: 1.4, colour: [0.2, 0.1, 0.05], canopy: [0.12, 0.07, 0.04] },
      { on: [[1196.3, -1553.8], [1169.4, -1562.0]], s: 19.4, w: 1.4, colour: [0.2, 0.1, 0.05], canopy: [0.12, 0.07, 0.04] }
    ]
  },
  {
    // The yellow house south of the pink one (batches 0 and 14 of 11/1755/1024), its twin: five storeys under a flat
    // roof with a deep eaves (16.59) on the north, four under a terrace (13.89) on the south, built 1998. OpenStreetMap
    // draws its south front curved: curved balconies stacked there. No photograph shows it: pale yellow render, green
    // shutters, glass and steel railings; all guessed.
    id: 'w127034488', name: 'the yellow twin',
    exclude: [{ x: 1198.5, z: -1626.9, r: 3 }, { x: 1196.6, z: -1621.6, r: 3 }],
    floor: 1.9, storey: 3.0, base: 0.9, colour: C.paleYellow, shutters: SHUTTERS.green, bay: 1.0, plinth: 0.35,
    parts: [
      { ring: [[1189.6, -1626.2], [1196.8, -1624.6], [1196.1, -1621.4], [1204.7, -1619.5], [1205.7, -1623.6], [1207.2, -1630.6], [1191.4, -1634.2], [1189.8, -1627.2]], top: 16.59 },
      {
        ring: [[1187.1, -1619.5], [1204.2, -1615.6], [1206.0, -1623.6], [1205.7, -1623.6], [1204.7, -1619.5], [1196.1, -1621.4], [1196.8, -1624.6], [1189.6, -1626.2],
          [1189.8, -1627.2], [1188.9, -1627.4]],
        top: 13.89, railing: [0.2, 0.21, 0.22]
      }
    ],
    cornice: { out: 1.0, thick: 0.35, colour: [0.55, 0.55, 0.53], parts: [0] },
    bows: [{
      ring: [[1187.1, -1619.5], [1186.9, -1618.2], [1189.0, -1616.6], [1192.2, -1614.9], [1195.2, -1613.9], [1199.0, -1613.4], [1203.0, -1613.9], [1204.2, -1615.6]],
      floors: [4.9, 7.9, 10.9], top: 13.89
    }],
    doors: [{ on: [[1191.4, -1634.2], [1189.8, -1627.2]], s: 3.6, w: 1.5, colour: [0.06, 0.16, 0.08], canopy: [0.2, 0.21, 0.22] }]
  },
  {
    // The new block by the bend (batches 9, 12, 8 and 3 of 11/1756/1024): six storeys under a flat roof (19.58), three
    // bays a storey lower (17.25–18.5) on its corners, built 2022. No photograph shows it (the views of the street are
    // older): light grey render, the bays in larch boards, anthracite frames, glass balconies on the south; all guessed.
    id: 'w1237213285', name: 'the new block',
    exclude: [{ x: 1225.5, z: -1654.8, r: 3 }, { x: 1214.5, z: -1660, r: 3 }, { x: 1237, z: -1653.8, r: 3 }, { x: 1216.9, z: -1647.2, r: 3 }],
    floor: 2.0, base: 1.0, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 1.1, plinth: 0.4,
    parts: [
      {
        ring: [[1233.9, -1652.3], [1236.7, -1650.5], [1236.6, -1650.4], [1234.0, -1646.4], [1234.1, -1646.0], [1233.2, -1642.2], [1223.0, -1644.7], [1222.8, -1645.4],
          [1218.0, -1645.1], [1217.8, -1648.2], [1214.0, -1647.9], [1213.6, -1655.3], [1217.0, -1657.1], [1214.6, -1664.3], [1224.3, -1667.5], [1228.7, -1663.0],
          [1237.2, -1657.4]],
        top: 19.58
      },
      { ring: [[1211.9, -1663.4], [1214.6, -1664.3], [1217.0, -1657.1], [1214.4, -1655.7]], top: 17.25, colour: C.larch },
      { ring: [[1233.9, -1652.3], [1236.7, -1650.5], [1240.0, -1655.5], [1237.2, -1657.4]], top: 18.5, colour: C.larch },
      { ring: [[1214.2, -1644.9], [1218.0, -1645.1], [1217.8, -1648.2], [1214.0, -1647.9]], top: 17.77, colour: C.larch }
    ],
    cornice: { out: 0.3, thick: 0.3, colour: [0.1, 0.1, 0.105] },
    balconies: [
      { on: [[1223.0, -1644.7], [1233.2, -1642.2]], s0: 0.4, s1: 10.1, floors: [4.9, 7.8, 10.7, 13.6, 16.5], depth: 1.8, rail: GLASS_RAIL }
    ],
    doors: [{ on: [[1213.6, -1655.3], [1214.0, -1647.9]], s: 3.7, w: 1.6, colour: [0.08, 0.08, 0.085], canopy: [0.1, 0.1, 0.105] }]
  },
  {
    // The cream block on the Goristrasse (batch 3 of 11/1755/1024): five storeys under a flat roof (16.76), its south
    // side stepped back and forth every four metres, built 1976. No photograph shows it: cream render, brown shutters,
    // timber balconies in the south side's recesses, the door in the north side's recess; all guessed.
    id: 'w127034515', name: 'the cream block',
    exclude: [{ x: 1189.7, z: -1687.7, r: 3 }],
    floor: 1.5, base: 0.5, colour: C.cream, shutters: SHUTTERS.brown, bay: 1.0, plinth: 0.35,
    parts: [{
      ring: [[1195.7, -1695.3], [1195.7, -1695.6], [1204.3, -1695.8], [1204.4, -1692.1], [1205.0, -1692.1], [1205.1, -1688.7], [1203.2, -1688.6], [1203.2, -1686.3],
        [1203.8, -1686.3], [1204.0, -1680.6], [1201.3, -1680.5], [1201.3, -1681.1], [1196.8, -1681.0], [1196.9, -1680.3], [1193.1, -1680.1], [1193.1, -1680.9],
        [1188.7, -1680.8], [1188.8, -1679.5], [1184.3, -1679.4], [1184.3, -1680.1], [1181.3, -1680.0], [1181.4, -1679.0], [1176.1, -1678.8], [1175.8, -1690.9],
        [1174.1, -1690.8], [1174.0, -1695.6], [1190.7, -1696.1], [1190.7, -1695.0], [1195.7, -1695.1]],
      top: 16.76
    }],
    cornice: { out: 0.4, thick: 0.3, colour: [0.14, 0.08, 0.045] },
    balconies: [
      { on: [[1196.8, -1681.0], [1201.3, -1681.1]], s0: 0.1, s1: 4.4, floors: [4.4, 7.3, 10.2, 13.1], depth: 1.3, rail: TIMBER_RAIL },
      { on: [[1188.7, -1680.8], [1193.1, -1680.9]], s0: 0.1, s1: 4.3, floors: [4.4, 7.3, 10.2, 13.1], depth: 1.3, rail: TIMBER_RAIL },
      { on: [[1181.3, -1680.0], [1184.3, -1680.1]], s0: 0.1, s1: 2.9, floors: [4.4, 7.3, 10.2, 13.1], depth: 1.3, rail: TIMBER_RAIL }
    ],
    doors: [{ on: [[1195.7, -1695.1], [1190.7, -1695.0]], s: 2.5, w: 1.6, colour: [0.2, 0.1, 0.05], canopy: [0.14, 0.08, 0.045] }]
  },
  {
    // The white block on the corner of the Goristrasse (batch 14 of 11/1756/1024): five storeys under a flat roof
    // (18.61), its south front curved with balconies stacked along it under a slab (17.84), built 2008. No photograph
    // shows it: white render, anthracite frames, glass railings; all guessed.
    id: 'w127034439', name: 'the curved block',
    exclude: [{ x: 1237.9, z: -1694.1, r: 3 }],
    floor: 2.5, storey: 3.1, base: 1.5, colour: C.white, shutters: SHUTTERS.dark, bay: 1.05, plinth: 0.4,
    parts: [{
      ring: [[1245.2, -1683.8], [1245.6, -1685.5], [1246.4, -1685.4], [1248.0, -1692.4], [1247.0, -1692.6], [1249.4, -1703.5], [1241.0, -1705.3], [1240.5, -1702.8],
        [1230.5, -1704.9], [1228.7, -1696.8], [1227.8, -1696.9], [1226.3, -1689.8], [1226.9, -1689.6], [1227.0, -1689.6], [1226.6, -1687.9]],
      top: 18.61
    }],
    cornice: { out: 0.35, thick: 0.3, colour: [0.1, 0.1, 0.105] },
    bows: [{
      ring: [[1226.6, -1687.9], [1227.6, -1687.1], [1230.5, -1685.0], [1234.3, -1683.6], [1238.0, -1682.9], [1241.4, -1683.0], [1243.9, -1683.7], [1245.2, -1683.8]],
      floors: [5.6, 8.7, 11.8, 14.9], top: 17.84
    }],
    doors: [{ on: [[1227.8, -1696.9], [1226.3, -1689.8]], s: 3.6, w: 1.6, colour: [0.08, 0.08, 0.085], canopy: [0.1, 0.1, 0.105] }]
  }
];
lowerHouses('museumstrasse', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

// --- Roofs ------------------------------------------------------------------------------------------------------------------
/** The roof's frame (a→b), its length */
export const roofFrame = (R) => frame(R.a, R.b);
/** A roof's height (its upper face) over a world point, or null outside its outline */
export function roofY(R, x, z) {
  const F = roofFrame(R), [t, c] = local(F, x, z);
  if (t < -1e-6 || t > F.L + 1e-6 || c < -R.cL - 1e-6 || c > R.cR + 1e-6) return null;
  const eR = R.eavesR ?? R.eaves;
  return c >= 0 ? (R.cR > 0 ? R.y - ((R.y - eR) * c) / R.cR : R.y) : R.y - ((R.y - R.eaves) * -c) / R.cL;
}
/** A roof's outline (world x, z) */
export function roofRing(R) {
  const F = roofFrame(R);
  return [at(F, 0, -R.cL), at(F, F.L, -R.cL), at(F, F.L, R.cR), at(F, 0, R.cR)];
}

/** A house's storeys' height */
export const storeyOf = (house) => house.storey || STOREY;
/** How high a part stands at a world point (the walls' top there): its flat roof, or its roofs' highest a step under them */
export function partTop(house, part, x, z) {
  if (part.top !== undefined) return part.top;
  let y = -Infinity;
  for (const i of part.roofs) { const r = roofY(house.roofs[i], x, z); if (r !== null) y = Math.max(y, r - 0.06); }
  return Number.isFinite(y) ? y : Math.min(...part.roofs.map((i) => house.roofs[i].eaves));
}

// --- The outlines ---------------------------------------------------------------------------------------------------------
/**
 * The union of rings touching along shared walls (the survey's batches share their corners): each ring's edges split
 * where another's corner lies on them, the edges two rings share (running opposite ways) dropped, the rest chained
 */
export function unionRings(rings, tol = 0.06) {
  const R = rings.map((r) => outwardRing(r)), corners = R.flat();
  const same = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < tol;
  const edges = [];
  for (const r of R) for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz;
    if (L2 < 1e-8) continue;
    const on = corners.map((p) => [((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L2, p])
      .filter(([t, p]) => t > 1e-4 && t < 1 - 1e-4 && Math.hypot(a[0] + dx * t - p[0], a[1] + dz * t - p[1]) < tol && !same(p, a) && !same(p, b))
      .sort((p, q) => p[0] - q[0]).map(([, p]) => p);
    const chain = [a, ...on, b];
    for (let k = 0; k + 1 < chain.length; k++) if (!same(chain[k], chain[k + 1])) edges.push([chain[k], chain[k + 1]]);
  }
  const keep = edges.filter((e) => !edges.some((f) => same(e[0], f[1]) && same(e[1], f[0])));
  // (chained from the edge furthest west: one loop round the union)
  keep.sort((p, q) => p[0][0] - q[0][0]);
  const out = [keep[0][0]], used = new Set([0]);
  let cur = keep[0][1];
  while (!same(cur, out[0])) {
    const i = keep.findIndex((e, j) => !used.has(j) && same(e[0], cur));
    if (i < 0) return null;
    used.add(i); out.push(cur); cur = keep[i][1];
  }
  return used.size === keep.length ? out : null;
}
const OUTLINES = new Map();
/** The outline the player's walls stand on (js/landmarks.js SURVEYED_FOOTPRINTS): the parts' union at the ground */
export function groundOutline(house) {
  if (house.outline) return house.outline;
  if (!OUTLINES.has(house)) OUTLINES.set(house, house.parts.length === 1 ? house.parts[0].ring : unionRings(house.parts.map((p) => p.ring)));
  return OUTLINES.get(house);
}
/** Is a point inside one of the quarter's houses? */
export const insideQuarter = (x, z) => HOUSES.some((h) => pointInRing(groundOutline(h), x, z) || h.parts.some((p) => pointInRing(p.ring, x, z)));

/**
 * A wall's frame from a segment (a, b) on a part's outline, turned so that it faces out of the house (its n leaving
 * the parts)
 */
export function wallOut(house, a, b) {
  const F = wallFrame(a, b), [x, z] = onWall(F, F.len / 2, 0.4);
  return house.parts.some((p) => pointInRing(p.ring, x, z)) ? wallFrame(b, a) : F;
}

/** The camera spots for a look along the street (world [px, py, pz, tx, ty, tz]) */
export const VIEWS = {
  // where 874999046386597 was taken, looking north-north-east up the street: Casa Monadura's gable, the salmon block
  monadura: [1074, -0.1, -1450, 1076, 6.0, -1500],
  // where 955089838600366 was taken: the Heimatmuseum's porch and south slope on the left
  museum: [1042, -1.1, -1404, 1050, 4.0, -1440],
  // the lane south-west of the white corner block (484397866139217): its balconies, the garage row before it
  corner: [1105, 1.0, -1525, 1128, 6.0, -1556],
  // from the lane south-east of the twins, looking west: the yellow twin's south front and bow, the pink twin behind
  twins: [1212, 4.45, -1598, 1192, 8.0, -1612]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
