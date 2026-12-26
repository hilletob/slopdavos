// The Dorfstrasse's houses in Davos Dorf (js/dorfstrasse.js): the Hotel Real's two houses and their neighbours up the
// slope at the street's north end, the cream block opposite, the Aparthotel Rössli, the blocks along the lower street
// towards the station, the VBD's bus depot and the showroom block by the Landwasser, by hand in one module, each its
// surveyed volumes, its roofs and its look. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (tiles 11/1753/1023–1025, 11/1754/1025–1026, 11/1755/1026; the batches named at each house):
// the outlines below are its flat roofs' outlines (the walls under them), heights in the world frame (y = m a.s.l. −
// 1558, js/davos-frame.js; x east, z south). Several batches hold more than one house (the Engadin house's batch the
// three houses beside it and a garage annex OpenStreetMap does not have; the Hotel Real's white house's batch the two
// houses north of it; the Rössli's its west neighbour; the depot's its annex): every house an exclusion removes is
// rebuilt here, the annexes OpenStreetMap does not have as parts of the house they stand against. The look after
// Mapillary's street views (CC BY-SA, 2013–2021), each house's note saying which photographs show it and what is guessed.
import { lowerHouses } from './house-heights.js';
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

// the nominal storey the walls' material draws its window grid on (a house's own storey scales it)
export const STOREY = 2.9;
// a window (nominal m over its storey's foot), its half width; the bays' spacing along a wall (scaled by a house's `bay`)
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
const R2 = (p) => p.map((v) => Math.round(v * 100) / 100);

/**
 * A saddle roof over a ring, its ridge parallel to p→q through the ring's middle: { a, b (the ridge's ends at the
 * verges), y (the ridge), eaves, cL, cR (how far the eaves lie left and right of a→b) }, `side` m of eaves out of the
 * long walls, `end` out of the gables
 */
export function saddleOver(ring, p, q, { y, eaves, side = 0.8, end = 0.5 }) {
  const F = frame(p, q), tc = ring.map(([x, z]) => local(F, x, z));
  const t0 = Math.min(...tc.map((v) => v[0])), t1 = Math.max(...tc.map((v) => v[0]));
  const c0 = Math.min(...tc.map((v) => v[1])), c1 = Math.max(...tc.map((v) => v[1])), cm = (c0 + c1) / 2;
  return { a: R2(at(F, t0 - end, cm)), b: R2(at(F, t1 + end, cm)), y, eaves, cL: cm - c0 + side, cR: c1 - cm + side };
}

// --- Colours (linear) ----------------------------------------------------------------------------------------------------
export const COLOURS = {
  white: [0.6, 0.6, 0.575], cream: [0.56, 0.5, 0.36], hotelCream: [0.55, 0.49, 0.38], ochre: [0.55, 0.41, 0.2],
  apricot: [0.58, 0.4, 0.25], beige: [0.52, 0.45, 0.33], pale: [0.5, 0.48, 0.43], lightGrey: [0.43, 0.43, 0.41],
  palePink: [0.58, 0.44, 0.4], yellowish: [0.58, 0.5, 0.3], concrete: [0.3, 0.3, 0.29], stone: [0.4, 0.37, 0.33],
  darkBoards: [0.11, 0.055, 0.03], larch: [0.27, 0.13, 0.06]
};
const C = COLOURS;
// The shutters' kinds (the walls' material draws them beside every window): none, green, white, brown
export const SHUTTERS = { none: 0, green: 1, white: 2, brown: 3 };

// The Engadin house's long walls (its ridge parallel to them)
const ENGADIN = [[744.2, -1584.2], [746.3, -1588.3], [762.5, -1580.0], [757.4, -1570.1], [739.6, -1579.2], [742.6, -1585.1]];

// The Hotel Real's and its white house's street fronts (west-south-west of the street, facing east-south-east)
const REAL_FRONT = [[758.7, -1586.0], [765.6, -1595.6]];
const WHITE_FRONT = [[761.0, -1599.6], [766.8, -1606.0]];

/**
 * Each house: `id` (OpenStreetMap), `name`, `exclude` (swissBUILDINGS3D's batches' centres, r 3; none where another house
 * here excludes the batch), `floor` (its storeys' grid: the ground floor's foot), `storey` (its storeys' height, the
 * window grid scaled to it), `base` (how far down its walls reach), `colour` (its plaster), `shutters`, `bay` (its bays'
 * spacing as a share of BAY), `plinth` (the grey render along its foot, m over the ground), `timber` ({ from, colour }:
 * boards over `from`; a part may carry its own), `parts` ({ ring, top } flat-roofed, `winFrom` its windows from this
 * height up, `railing` round a terrace on it, `colour`, `timber`; { ring, roofs: [i] } under the house's saddle roofs),
 * `outline` (the parts' union at the ground: the player's walls, js/landmarks.js; a single part's ring if left out),
 * `roofs` (saddleOver), `cornice` (an eaves slab round flat roofs: { out, thick, colour, parts? }), `balconies` ({ on: a
 * stretch of a wall, s0?, s1?, floors, depth, rail }), `doors` ({ on, s, w, h?, colour, stone? (a portal's frame),
 * porch?, canopy? }), `shops` (a glazed ground floor: { on, s0, s1, colour (its frame) }), `oriels` (a bay window
 * standing out: { on, s, w, y0, y1, depth, colour }), `canopies` (a slab over a shop front: { on, s0, s1, y, depth,
 * colour }), `awnings` ({ on, s0, s1, y, colour }), `fins` (pilasters on every bay's edge: { on, colour, depth }),
 * `letters` ({ on, s, w, y0, y1, key }: lettering or a poster on a wall), `pediments` (the Engadin's painted gables
 * over the windows: their colour).
 */
export const HOUSES = [
  // --- The street's north end: the Hotel Real and the houses round it ---------------------------------------------------
  {
    // The Engadin house on the lane (batch 10 of 11/1753/1023, which also holds the three houses south and west of it
    // and the garage annex, all rebuilt below): a saddle roof running east-north-east, its eaves (17.5) over the lane
    // on the north. 2021 from the east (243104904486907, at 22 m): its east gable and its north wall along the lane,
    // white render, small deep windows under painted gables, the top storey's khaki shutters closed, a red door; 2013
    // and 2021 from the south-east (534272040921762, 1955057461317109) the north wall at the photos' left. The south
    // side and the west end are guessed.
    id: 'w127047409', name: 'the Engadin house',
    exclude: [{ x: 746.9, z: -1572.9, r: 3 }],
    floor: 6.5, storey: 2.8, base: 5.8, colour: C.white, shutters: SHUTTERS.none, bay: 1.12, plinth: 0.5,
    pediments: [0.36, 0.4, 0.42],
    parts: [{ ring: ENGADIN, roofs: [0] }],
    roofs: [saddleOver(ENGADIN, [739.6, -1579.2], [757.4, -1570.1], { y: 22.3, eaves: 17.5, side: 1.2, end: 0.5 })],
    doors: [{ on: [[746.3, -1588.3], [762.5, -1580.0]], s: 13.6, w: 1.1, colour: [0.42, 0.06, 0.04] }]
  },
  {
    // The small house west of the Engadin house (batch 10, its west end): two storeys under a flat roof (17.46) where
    // the lane bends. The photographs from the south-east see only its roof's edge behind the Engadin house: all
    // guessed (cream render, green shutters, a dark eaves board).
    id: 'w1526385236', name: 'the house at the lane\'s bend',
    exclude: [],
    floor: 11.0, storey: 2.9, base: 10.3, colour: C.cream, shutters: SHUTTERS.green, bay: 0.95, plinth: 0.35,
    parts: [{
      ring: [[734.9, -1577.2], [737.7, -1575.7], [738.1, -1576.2], [739.5, -1575.2], [741.2, -1578.4], [739.6, -1579.2], [742.6, -1585.1],
        [741.9, -1586.6], [739.8, -1583.3], [738.5, -1584.0]],
      top: 17.46
    }],
    cornice: { out: 0.45, thick: 0.28, colour: [0.12, 0.065, 0.035] }
  },
  {
    // The white house with the café (batch 10, its south part, 18.09) and the garage annex before it that OpenStreetMap
    // does not have (two storeys, 12.2, the café on its ground floor; the wedge between them at the same height). 2013
    // from the street south-west of it (279566883809685, 468784437677315): a white house with a dark flat eaves, a
    // balcony on its top storey, pale green shutters, and before it the annex's café front under a red awning. The
    // north and east sides are guessed.
    id: 'w127047325', name: 'the white house with the café',
    exclude: [],
    floor: 5.8, storey: 2.9, base: 4.4, colour: C.white, shutters: SHUTTERS.green, bay: 1.0, plinth: 0.35,
    parts: [
      { ring: [[738.1, -1576.2], [746.6, -1569.9], [739.4, -1560.3], [730.9, -1566.6]], top: 18.09 },
      {
        ring: [[746.6, -1569.9], [743.4, -1565.6], [739.9, -1561.0], [742.6, -1559.6], [749.1, -1555.4], [751.0, -1558.8], [754.4, -1564.7],
          [753.1, -1565.4], [748.3, -1567.9]],
        top: 12.2, colour: C.pale, railing: [0.2, 0.2, 0.21]
      }
    ],
    outline: [[738.1, -1576.2], [746.6, -1569.9], [748.3, -1567.9], [753.1, -1565.4], [754.4, -1564.7], [751.0, -1558.8], [749.1, -1555.4],
      [742.6, -1559.6], [739.4, -1560.3], [730.9, -1566.6]],
    cornice: { out: 0.6, thick: 0.3, colour: [0.1, 0.06, 0.035], parts: [0] },
    balconies: [{ on: [[730.9, -1566.6], [739.4, -1560.3]], s0: 1.2, s1: 6.4, floors: [14.5], depth: 1.3, rail: 'metal' }],
    shops: [{ on: [[742.6, -1559.6], [749.1, -1555.4]], s0: 0.6, s1: 7.1, colour: [0.25, 0.24, 0.23] }],
    awnings: [{ on: [[742.6, -1559.6], [749.1, -1555.4]], s0: 0.5, s1: 7.2, y: 9.0, colour: [0.38, 0.05, 0.04] }]
  },
  {
    // The low house south of the Engadin house (batch 10): two storeys to a terrace (12.49) on the east, a storey more
    // on the west (15.35), dug into the slope. The photographs show it only behind the Engadin house: all guessed.
    id: 'w1526385235', name: 'the low house under the Engadin house',
    exclude: [],
    floor: 5.9, storey: 2.9, base: 5.0, colour: C.beige, shutters: SHUTTERS.brown, bay: 1.0, plinth: 0.35,
    parts: [
      { ring: [[748.3, -1567.9], [753.1, -1565.3], [756.1, -1570.8], [754.0, -1571.8], [748.2, -1574.8], [746.0, -1570.3], [746.6, -1569.9]], top: 12.49, railing: [0.16, 0.085, 0.045] },
      { ring: [[739.5, -1575.2], [746.0, -1570.3], [748.2, -1574.8], [741.2, -1578.4]], top: 15.35 }
    ],
    outline: [[739.5, -1575.2], [746.0, -1570.3], [746.6, -1569.9], [748.3, -1567.9], [753.1, -1565.3], [756.1, -1570.8], [754.0, -1571.8],
      [748.2, -1574.8], [741.2, -1578.4]],
    cornice: { out: 0.35, thick: 0.25, colour: [0.16, 0.085, 0.045], parts: [1] }
  },
  {
    // The tall house behind the Hotel Real (batch 27 of 11/1753/1024, which also holds the Hotel Real): a seven-storey
    // block up the slope (35.37), a four-storey wing towards the lane (25.44) and a low link between them and the hotel
    // (23.36), its corner on the footpath to the lane cut back to leave the path free. 2013 from the street (534272040921762) the wing's dark timber upper floors with white-framed windows
    // between the Engadin house and the hotel; the block itself stands behind them in every photograph: its white
    // render and the balconies on its south-west and south-east sides are guessed, as are the wing's other sides.
    id: 'w127047398', name: 'the tall house behind the Hotel Real',
    exclude: [{ x: 747.3, z: -1599.9, r: 3 }],
    floor: 12.6, storey: 3.2, base: 11.8, colour: C.white, shutters: SHUTTERS.none, bay: 1.0, plinth: 0.4,
    parts: [
      { ring: [[740.6, -1614.0], [747.9, -1607.7], [736.4, -1594.2], [729.0, -1600.5]], top: 35.37 },
      {
        ring: [[733.8, -1593.4], [735.2, -1595.2], [736.4, -1594.2], [740.1, -1598.5], [742.2, -1597.0], [743.7, -1599.1], [748.8, -1595.5], [743.5, -1588.0]],
        top: 25.44, timber: { from: 19.0, colour: C.darkBoards }
      },
      { ring: [[740.0, -1598.4], [742.2, -1597.0], [743.7, -1599.1], [748.0, -1596.0], [750.0, -1598.8], [746.7, -1601.2], [743.8, -1600.7], [742.1, -1600.9]], top: 23.36, colour: C.pale }
    ],
    outline: [[729.0, -1600.5], [740.6, -1614.0], [747.9, -1607.7], [742.1, -1600.9], [743.8, -1600.7], [746.7, -1601.2], [750.0, -1598.8],
      [748.0, -1596.0], [748.8, -1595.5], [743.5, -1588.0], [733.8, -1593.4], [735.2, -1595.2]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.12, 0.12, 0.125] },
    balconies: [
      { on: [[736.4, -1594.2], [729.0, -1600.5]], s0: 0.8, s1: 8.9, floors: [22.2, 25.4, 28.6, 31.8], depth: 1.5, rail: 'metal' },
      { on: [[747.9, -1607.7], [736.4, -1594.2]], s0: 1.0, s1: 16.7, floors: [28.6, 31.8], depth: 1.4, rail: 'metal' }
    ]
  },
  {
    // The Hotel Real (batch 27): a cream house of four high storeys under a flat roof (25.09) on a terrace over the
    // street. 2013 and 2021 from the street (534272040921762, 1955057461317109, 480094283045811, 695839121814300, its
    // street front face-on at 25–30 m): cream render, dark-framed windows, a dark timber bay window over two storeys in
    // the middle, the top storey dark boards with HOTEL REAL on them, a glazed ground floor under a slab with a stone
    // portal in the middle. The other sides are guessed.
    id: 'w127047432', name: 'the Hotel Real',
    exclude: [],
    floor: 9.9, storey: 3.8, base: 7.1, colour: C.hotelCream, shutters: SHUTTERS.none, bay: 1.35, plinth: 0.5,
    timber: { from: 21.3, colour: C.darkBoards },
    parts: [{ ring: [[747.7, -1593.9], [758.7, -1586.0], [765.6, -1595.6], [758.0, -1601.0], [757.8, -1600.7], [753.5, -1603.7], [748.0, -1596.0], [748.8, -1595.5]], top: 25.09 }],
    cornice: { out: 0.6, thick: 0.35, colour: [0.1, 0.055, 0.03] },
    shops: [
      { on: REAL_FRONT, s0: 0.5, s1: 4.8, colour: [0.12, 0.08, 0.05] },
      { on: REAL_FRONT, s0: 7.0, s1: 11.3, colour: [0.12, 0.08, 0.05] }
    ],
    canopies: [{ on: REAL_FRONT, s0: 0.2, s1: 11.6, y: 13.55, depth: 1.1, colour: [0.11, 0.07, 0.045] }],
    doors: [{ on: REAL_FRONT, s: 5.9, w: 1.5, h: 2.9, colour: [0.14, 0.08, 0.045], stone: [0.5, 0.48, 0.44] }],
    oriels: [{ on: REAL_FRONT, s: 5.9, w: 3.2, y0: 13.9, y1: 21.3, depth: 0.7, colour: [0.11, 0.06, 0.035] }],
    letters: [{ on: REAL_FRONT, s: 5.9, w: 3.6, y0: 24.25, y1: 24.7, key: 'hotelReal' }]
  },
  {
    // The Hotel Real's white house (batches 6 and 7 of 11/1753/1024; batch 7 also holds the two houses north of it):
    // six storeys on the street (31.7) and a taller part up the slope behind (37.2; the survey's shallow hip roof read
    // as flat). 2013 and 2021 from the street (534272040921762, 1955057461317109, its street front at 33 m, right of the
    // hotel): white render, brown shutters, HOTEL REAL between the first and second storeys, the door in a rubble
    // stone portal at the top of the stairs, the storeys from the third dark boards. The upper part and the other
    // sides are guessed.
    id: 'w127047389', name: 'the Hotel Real\'s white house',
    exclude: [{ x: 750.2, z: -1611.4, r: 3 }, { x: 763, z: -1623.8, r: 3 }],
    floor: 12.9, storey: 3.1, base: 10.6, colour: C.white, shutters: SHUTTERS.brown, bay: 1.0, plinth: 0.45,
    timber: { from: 22.2, colour: C.darkBoards },
    parts: [
      { ring: [[753.0, -1606.9], [761.0, -1599.6], [766.8, -1606.0], [763.6, -1609.0], [765.2, -1610.7], [761.8, -1613.8], [760.1, -1612.0], [758.2, -1613.7]], top: 31.7 },
      { ring: [[741.4, -1613.3], [747.6, -1607.3], [751.0, -1604.6], [753.0, -1606.9], [758.2, -1613.7], [753.3, -1617.7], [750.6, -1614.7], [745.2, -1618.0]], top: 37.2 }
    ],
    outline: [[741.4, -1613.3], [747.6, -1607.3], [751.0, -1604.6], [753.0, -1606.9], [761.0, -1599.6], [766.8, -1606.0], [763.6, -1609.0],
      [765.2, -1610.7], [761.8, -1613.8], [760.1, -1612.0], [758.2, -1613.7], [753.3, -1617.7], [750.6, -1614.7], [745.2, -1618.0]],
    cornice: { out: 0.7, thick: 0.35, colour: [0.1, 0.055, 0.03] },
    doors: [{ on: WHITE_FRONT, s: 4.3, w: 1.2, h: 2.4, colour: [0.16, 0.09, 0.05], stone: [0.42, 0.4, 0.37] }],
    letters: [{ on: WHITE_FRONT, s: 4.3, w: 3.4, y0: 18.6, y1: 19.6, key: 'hotelRealWhite' }]
  },
  {
    // The pink house north of the white house (batch 7): five storeys under a flat roof (30.07). No photograph shows
    // it (it stands behind the white house from the street): all guessed.
    id: 'w1526385237', name: 'the pink house up the slope',
    exclude: [],
    floor: 14.2, storey: 2.9, base: 13.4, colour: C.palePink, shutters: SHUTTERS.green, bay: 1.0, plinth: 0.35,
    parts: [{
      ring: [[750.6, -1614.7], [753.3, -1617.7], [758.2, -1613.7], [759.9, -1612.2], [768.4, -1624.0], [767.3, -1625.1], [768.8, -1626.7],
        [766.4, -1628.5], [765.7, -1627.5], [761.5, -1630.5]],
      top: 30.07
    }],
    cornice: { out: 0.5, thick: 0.3, colour: [0.16, 0.085, 0.045] },
    balconies: [{ on: [[759.9, -1612.2], [768.4, -1624.0]], s0: 1.5, s1: 12.8, floors: [17.1, 20.0, 22.9, 25.8], depth: 1.4, rail: 'timber' }]
  },
  {
    // The ochre block north of it (batch 7): six storeys under a flat roof (34.42) and a three-storey annex on its
    // west that OpenStreetMap does not have (30.68). No photograph shows it: all guessed.
    id: 'w127047414', name: 'the ochre block up the slope',
    exclude: [],
    floor: 15.8, storey: 2.9, base: 15.0, colour: C.ochre, shutters: SHUTTERS.brown, bay: 1.0, plinth: 0.35,
    timber: { from: 30.3, colour: C.larch },
    parts: [
      { ring: [[758.2, -1632.9], [765.7, -1627.5], [775.4, -1641.0], [765.8, -1647.9], [761.0, -1641.2], [763.1, -1639.7]], top: 34.42 },
      { ring: [[761.0, -1641.2], [763.1, -1639.7], [758.9, -1633.8], [755.9, -1635.9], [760.8, -1642.7], [761.6, -1642.1]], top: 30.68, colour: C.beige }
    ],
    outline: [[758.2, -1632.9], [765.7, -1627.5], [775.4, -1641.0], [765.8, -1647.9], [761.0, -1641.2], [761.6, -1642.1], [760.8, -1642.7],
      [755.9, -1635.9], [758.9, -1633.8]],
    cornice: { out: 0.7, thick: 0.32, colour: [0.12, 0.065, 0.035] },
    balconies: [{ on: [[765.7, -1627.5], [775.4, -1641.0]], s0: 1.5, s1: 15.0, floors: [18.7, 21.6, 24.5, 27.4, 30.3], depth: 1.5, rail: 'timber' }]
  },

  // --- The cream block opposite -----------------------------------------------------------------------------------------
  {
    // The cream block east of the street (batch 17 of 11/1753/1024): seven storeys under a flat roof (26.2) over a
    // two-storey podium with garages along its south-west side (12.77, a terrace on it). 2021 from the south
    // (124848879896436, at 29 m): its south-west side, cream render, white balcony slabs with dark rails on every
    // storey, a brown garage door; 2013 from the south-east (157586039625836, 207876204202342) the same past the shop
    // then being built, 2013 from the south-west (279566883809685) its west end; 2014 from the north (196626568784859)
    // its north-west end, with balconies at its corner. The north-east side is guessed.
    id: 'w116881182', name: 'the cream block',
    exclude: [{ x: 804.2, z: -1582.1, r: 3 }],
    floor: 4.4, storey: 3.0, base: 3.6, colour: C.yellowish, shutters: SHUTTERS.none, bay: 1.05, plinth: 0.4,
    parts: [
      { ring: [[796.8, -1598.3], [821.1, -1581.5], [812.4, -1569.0], [788.2, -1585.9]], top: 26.2 },
      { ring: [[786.3, -1583.2], [811.4, -1565.8], [812.7, -1567.7], [812.4, -1569.0], [788.2, -1585.9], [787.6, -1585.1]], top: 12.77, railing: [0.12, 0.12, 0.13], winFrom: 7.4 }
    ],
    outline: [[796.8, -1598.3], [821.1, -1581.5], [812.7, -1567.7], [811.4, -1565.8], [786.3, -1583.2], [787.6, -1585.1], [788.2, -1585.9]],
    cornice: { out: 0.45, thick: 0.35, colour: [0.55, 0.55, 0.53] },
    balconies: [
      { on: [[812.4, -1569.0], [788.2, -1585.9]], s0: 0.4, s1: 29.1, floors: [13.4, 16.4, 19.4, 22.4], depth: 1.6, rail: 'glass' },
      { on: [[821.1, -1581.5], [812.4, -1569.0]], s0: 0.6, s1: 14.6, floors: [7.4, 10.4, 13.4, 16.4, 19.4, 22.4], depth: 1.4, rail: 'glass' }
    ],
    doors: [
      { on: [[786.3, -1583.2], [811.4, -1565.8]], s: 24.5, w: 2.6, h: 2.3, colour: [0.3, 0.17, 0.08] },
      { on: [[786.3, -1583.2], [811.4, -1565.8]], s: 21.4, w: 2.6, h: 2.3, colour: [0.3, 0.17, 0.08] },
      { on: [[786.3, -1583.2], [811.4, -1565.8]], s: 18.3, w: 2.6, h: 2.3, colour: [0.3, 0.17, 0.08] }
    ]
  },

  // --- The Rössli and its neighbours ------------------------------------------------------------------------------------
  {
    // The Aparthotel Rössli (batch 24 of 11/1753/1024, which also holds the house west of it): six storeys under a flat
    // roof (32.85), a two-storey wing along its south and west (20.78) with the restaurant on its south side, a
    // three-storey wing on the north-west (23.08). No photograph of it was found: white render, green shutters, timber
    // balconies on its south and east sides and its name on the south side are guessed.
    id: 'w117012264', name: 'the Aparthotel Rössli',
    exclude: [{ x: 815.5, z: -1678.3, r: 3 }],
    floor: 12.9, storey: 3.15, base: 12.1, colour: C.white, shutters: SHUTTERS.green, bay: 1.0, plinth: 0.4,
    parts: [
      { ring: [[815.1, -1670.7], [825.4, -1665.3], [835.1, -1683.7], [825.0, -1689.1], [821.3, -1682.1], [819.9, -1682.9], [818.0, -1679.3], [819.3, -1678.6]], top: 32.85 },
      {
        ring: [[816.4, -1684.4], [819.8, -1682.7], [818.0, -1679.3], [819.3, -1678.6], [815.1, -1670.7], [825.1, -1665.4], [824.0, -1663.4], [813.0, -1669.3],
          [811.6, -1666.7], [807.4, -1668.9], [813.6, -1680.6], [814.4, -1680.4]],
        top: 20.78, colour: C.cream, railing: [0.16, 0.085, 0.045]
      },
      { ring: [[821.3, -1682.1], [824.6, -1688.4], [819.3, -1691.3], [815.8, -1684.8], [819.8, -1682.7], [819.9, -1682.9]], top: 23.08 }
    ],
    outline: [[807.4, -1668.9], [811.6, -1666.7], [813.0, -1669.3], [824.0, -1663.4], [825.1, -1665.4], [825.4, -1665.3], [835.1, -1683.7],
      [825.0, -1689.1], [824.6, -1688.4], [819.3, -1691.3], [815.8, -1684.8], [816.4, -1684.4], [814.4, -1680.4], [813.6, -1680.6]],
    cornice: { out: 0.8, thick: 0.35, colour: [0.13, 0.07, 0.035], parts: [0, 2] },
    balconies: [
      { on: [[825.4, -1665.3], [835.1, -1683.7]], s0: 1.0, s1: 19.8, floors: [22.35, 25.5, 28.65], depth: 1.5, rail: 'timber' },
      { on: [[815.1, -1670.7], [825.4, -1665.3]], s0: 1.2, s1: 10.4, floors: [22.35, 25.5, 28.65], depth: 1.5, rail: 'timber' }
    ],
    shops: [{ on: [[813.0, -1669.3], [824.0, -1663.4]], s0: 0.8, s1: 11.6, colour: [0.16, 0.09, 0.05] }],
    letters: [{ on: [[815.1, -1670.7], [825.4, -1665.3]], s: 5.8, w: 6.4, y0: 31.45, y1: 32.35, key: 'roessli' }]
  },
  {
    // The house west of the Rössli (batch 24): four storeys under a flat roof (27.77) and a two-storey wing towards the
    // Rössli (22.19). No photograph: all guessed.
    id: 'w117012282', name: 'the house west of the Rössli',
    exclude: [],
    floor: 15.8, storey: 2.9, base: 13.9, colour: C.lightGrey, shutters: SHUTTERS.brown, bay: 1.0, plinth: 0.35,
    parts: [
      { ring: [[804.0, -1693.0], [813.2, -1690.0], [808.7, -1682.1], [803.9, -1676.5], [795.5, -1684.9]], top: 27.77 },
      { ring: [[813.2, -1690.0], [817.8, -1688.6], [815.8, -1684.8], [816.4, -1684.4], [814.4, -1680.4], [808.7, -1682.1]], top: 22.19, railing: [0.16, 0.085, 0.045] }
    ],
    outline: [[804.0, -1693.0], [813.2, -1690.0], [817.8, -1688.6], [815.8, -1684.8], [816.4, -1684.4], [814.4, -1680.4], [808.7, -1682.1],
      [803.9, -1676.5], [795.5, -1684.9]],
    cornice: { out: 0.55, thick: 0.3, colour: [0.15, 0.15, 0.155], parts: [0] },
    balconies: [{ on: [[803.9, -1676.5], [795.5, -1684.9]], s0: 1.0, s1: 10.9, floors: [18.7, 21.6, 24.5], depth: 1.3, rail: 'metal' }]
  },
  {
    // The pink block north of the Rössli (batches 4 and 17 of 11/1753/1025): six storeys to a terrace (28.84) round a
    // set-back top storey whose flat roof (32.89) overhangs it. No photograph: all guessed.
    id: 'w117012171', name: 'the pink block',
    exclude: [{ x: 835.5, z: -1719.9, r: 3 }, { x: 837.7, z: -1718.7, r: 3 }],
    floor: 12.1, storey: 2.75, base: 11.3, colour: C.palePink, shutters: SHUTTERS.white, bay: 1.0, plinth: 0.4,
    parts: [
      { ring: [[839.5, -1723.5], [834.9, -1730.8], [825.0, -1723.2], [829.4, -1715.2], [844.2, -1706.6], [850.3, -1717.2], [844.9, -1720.2]], top: 28.84, railing: [0.5, 0.5, 0.48] },
      { ring: [[839.5, -1723.5], [844.9, -1720.2], [839.1, -1710.3], [831.9, -1714.6], [826.0, -1722.7], [835.2, -1729.5]], top: 32.6, colour: C.pale }
    ],
    outline: [[839.5, -1723.5], [834.9, -1730.8], [825.0, -1723.2], [829.4, -1715.2], [844.2, -1706.6], [850.3, -1717.2], [844.9, -1720.2]],
    cornice: { out: 0.6, thick: 0.3, colour: [0.5, 0.5, 0.48], parts: [1] },
    balconies: [
      { on: [[829.4, -1715.2], [844.2, -1706.6]], s0: 0.8, s1: 16.3, floors: [14.85, 17.6, 20.35, 23.1, 25.85], depth: 1.5, rail: 'metal' },
      { on: [[844.2, -1706.6], [850.3, -1717.2]], s0: 0.6, s1: 11.6, floors: [14.85, 17.6, 20.35, 23.1, 25.85], depth: 1.3, rail: 'metal' }
    ]
  },

  // --- Down the street towards the station --------------------------------------------------------------------------------
  {
    // The upper of the twin blocks (batch 2 of 11/1754/1026): seven storeys on the slope under a flat roof (26.2). No
    // photograph: a 1960s block of flats, cream render, brown timber balcony bands on the south-west, guessed.
    id: 'w117012331', name: 'the upper twin block',
    exclude: [{ x: 904.7, z: -1838.1, r: 3 }],
    floor: 6.6, storey: 2.8, base: 5.8, colour: C.cream, shutters: SHUTTERS.none, bay: 1.0, plinth: 0.45,
    parts: [{ ring: [[914.1, -1826.8], [920.0, -1838.2], [895.2, -1851.1], [889.3, -1839.7], [891.6, -1838.5], [890.4, -1836.2], [912.1, -1825.0], [913.2, -1827.2]], top: 26.2 }],
    cornice: { out: 0.5, thick: 0.32, colour: [0.13, 0.07, 0.035] },
    balconies: [{ on: [[890.4, -1836.2], [912.1, -1825.0]], s0: 1.2, s1: 23.2, floors: [9.4, 12.2, 15.0, 17.8, 20.6, 23.4], depth: 1.5, rail: 'timber' }]
  },
  {
    // The lower twin block (batch 6 of 11/1754/1026): the same block a step down the slope (25.37). No photograph:
    // light grey render, white balcony slabs with metal rails on the south-west, guessed.
    id: 'w117012337', name: 'the lower twin block',
    exclude: [{ x: 921.4, z: -1865.6, r: 3 }],
    floor: 5.7, storey: 2.8, base: 4.9, colour: C.lightGrey, shutters: SHUTTERS.none, bay: 1.0, plinth: 0.45,
    parts: [{ ring: [[930.8, -1854.2], [936.7, -1865.7], [911.9, -1878.5], [906.0, -1867.1], [908.3, -1865.9], [907.1, -1863.7], [928.8, -1852.5], [929.9, -1854.7]], top: 25.37 }],
    cornice: { out: 0.4, thick: 0.35, colour: [0.55, 0.55, 0.53] },
    balconies: [{ on: [[907.1, -1863.7], [928.8, -1852.5]], s0: 1.2, s1: 23.2, floors: [8.5, 11.3, 14.1, 16.9, 19.7, 22.5], depth: 1.5, rail: 'metal' }]
  },
  {
    // The ochre pension (batch 9 of 11/1754/1025): five storeys under a flat roof (16.59). No photograph: ochre render,
    // green shutters, timber balconies on its east-south-east and west-north-west sides, a deep timber eaves, guessed.
    id: 'w117012249', name: 'the ochre pension',
    exclude: [{ x: 953.1, z: -1801.3, r: 3 }],
    floor: 1.5, storey: 3.0, base: 0.4, colour: C.ochre, shutters: SHUTTERS.green, bay: 1.0, plinth: 0.4,
    parts: [{ ring: [[950.0, -1793.1], [953.9, -1790.3], [955.9, -1793.0], [955.3, -1793.4], [963.4, -1804.7], [952.8, -1812.3], [942.7, -1798.3], [946.1, -1795.8], [946.7, -1796.6], [950.5, -1793.9]], top: 16.59 }],
    cornice: { out: 0.9, thick: 0.3, colour: [0.2, 0.1, 0.05] },
    balconies: [
      { on: [[942.7, -1798.3], [952.8, -1812.3]], s0: 1.5, s1: 15.8, floors: [4.5, 7.5, 10.5, 13.5], depth: 1.3, rail: 'timber' },
      { on: [[955.3, -1793.4], [963.4, -1804.7]], s0: 1.0, s1: 12.9, floors: [4.5, 7.5, 10.5, 13.5], depth: 1.3, rail: 'timber' }
    ]
  },
  {
    // The VBD's bus depot (batch 8 of 11/1754/1026, which also holds the workshop north of it): a hall under a flat roof
    // (15.1) whose south side stands five storeys over the yard, a lower hall behind it up the slope to the north
    // (13.5). No photograph: grey concrete, five bus doors on the south side, the offices' windows over them and the
    // company's initials are guessed.
    id: 'w116881143', name: 'the VBD bus depot',
    exclude: [{ x: 1005.4, z: -1860.6, r: 3 }],
    floor: 0.4, storey: 2.9, base: -0.4, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.25, plinth: 0.3,
    parts: [
      { ring: [[1019.7, -1840.8], [1024.4, -1838.9], [1032.5, -1856.4], [1030.9, -1865.7], [980.5, -1857.2], [983.9, -1837.3], [1019.3, -1843.3]], top: 15.1, winFrom: 6.2 },
      { ring: [[1031.6, -1861.9], [1032.4, -1862.1], [1029.1, -1881.5], [977.9, -1872.9], [980.5, -1857.2], [1030.9, -1865.7]], top: 13.5 }
    ],
    outline: [[1019.7, -1840.8], [1024.4, -1838.9], [1032.5, -1856.4], [1031.6, -1861.9], [1032.4, -1862.1], [1029.1, -1881.5], [977.9, -1872.9],
      [980.5, -1857.2], [983.9, -1837.3], [1019.3, -1843.3]],
    cornice: { out: 0.3, thick: 0.45, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[983.9, -1837.3], [1019.3, -1843.3]], s: 4.4, w: 4.4, h: 4.6, colour: [0.32, 0.33, 0.34] },
      { on: [[983.9, -1837.3], [1019.3, -1843.3]], s: 10.9, w: 4.4, h: 4.6, colour: [0.32, 0.33, 0.34] },
      { on: [[983.9, -1837.3], [1019.3, -1843.3]], s: 17.4, w: 4.4, h: 4.6, colour: [0.32, 0.33, 0.34] },
      { on: [[983.9, -1837.3], [1019.3, -1843.3]], s: 23.9, w: 4.4, h: 4.6, colour: [0.32, 0.33, 0.34] },
      { on: [[983.9, -1837.3], [1019.3, -1843.3]], s: 30.4, w: 4.4, h: 4.6, colour: [0.32, 0.33, 0.34] }
    ],
    letters: [{ on: [[983.9, -1837.3], [1019.3, -1843.3]], s: 17.4, w: 4.8, y0: 5.55, y1: 6.75, key: 'vbd' }]
  },
  {
    // The depot's workshop (batch 8): two storeys (10.91) against the lower hall's north side. No photograph: guessed.
    id: 'w1526385232', name: 'the depot\'s workshop',
    exclude: [],
    floor: 5.0, storey: 2.9, base: 4.3, colour: C.lightGrey, shutters: SHUTTERS.none, bay: 1.1, plinth: 0.3,
    parts: [{ ring: [[1008.6, -1883.3], [997.4, -1881.5], [998.3, -1876.3], [1009.5, -1878.2]], top: 10.91, winFrom: 7.9 }],
    cornice: { out: 0.3, thick: 0.35, colour: [0.2, 0.2, 0.21] },
    doors: [{ on: [[1008.6, -1883.3], [997.4, -1881.5]], s: 4.3, w: 3.0, h: 3.2, colour: [0.32, 0.33, 0.34] }]
  },
  {
    // The showroom block at the street's east end (batch 4 of 11/1755/1026): four storeys under a flat roof (17.6), a tall
    // one-storey showroom on its west (10.12). 2025 from the street south-west of it (31708433418743771,
    // 636082152888367, 1306338633753064, at 44 m): pale concrete, white pilasters on every bay, the glazed showroom on
    // the ground floor under a slab; 2015 from the north-east (252474619940280, 264328622067680) its east end, light
    // render with two posters on it. The north side is guessed.
    id: 'w117138487', name: 'the showroom block',
    exclude: [{ x: 1107.4, z: -1906.4, r: 3 }],
    floor: 3.6, storey: 3.4, base: 2.8, colour: [0.45, 0.43, 0.39], shutters: SHUTTERS.none, bay: 0.95, plinth: 0.25,
    parts: [
      { ring: [[1094.6, -1907.0], [1108.5, -1914.4], [1109.5, -1912.5], [1119.5, -1917.8], [1125.2, -1907.1], [1115.7, -1902.1], [1115.0, -1903.4], [1108.5, -1899.9], [1107.7, -1901.5], [1099.7, -1897.6]], top: 17.6 },
      { ring: [[1094.6, -1907.0], [1099.7, -1897.6], [1094.7, -1894.9], [1089.5, -1904.8]], top: 10.12, colour: C.lightGrey }
    ],
    outline: [[1089.5, -1904.8], [1094.6, -1907.0], [1108.5, -1914.4], [1109.5, -1912.5], [1119.5, -1917.8], [1125.2, -1907.1], [1115.7, -1902.1],
      [1115.0, -1903.4], [1108.5, -1899.9], [1107.7, -1901.5], [1099.7, -1897.6], [1094.7, -1894.9]],
    cornice: { out: 0.35, thick: 0.5, colour: [0.55, 0.55, 0.52] },
    shops: [
      { on: [[1099.7, -1897.6], [1107.7, -1901.5]], s0: 0.4, s1: 8.5, colour: [0.2, 0.21, 0.22] },
      { on: [[1108.5, -1899.9], [1115.0, -1903.4]], s0: 0.4, s1: 7.0, colour: [0.2, 0.21, 0.22] },
      { on: [[1094.7, -1894.9], [1099.7, -1897.6]], s0: 0.4, s1: 5.3, colour: [0.2, 0.21, 0.22] },
      { on: [[1089.5, -1904.8], [1094.7, -1894.9]], s0: 0.6, s1: 10.6, colour: [0.2, 0.21, 0.22] }
    ],
    canopies: [
      { on: [[1099.7, -1897.6], [1107.7, -1901.5]], s0: 0.05, s1: 8.85, y: 7.0, depth: 1.6, colour: [0.55, 0.55, 0.52] },
      { on: [[1108.5, -1899.9], [1115.0, -1903.4]], s0: 0.05, s1: 7.3, y: 7.0, depth: 1.6, colour: [0.55, 0.55, 0.52] }
    ],
    fins: [
      { on: [[1099.7, -1897.6], [1107.7, -1901.5]], colour: [0.6, 0.6, 0.57], depth: 0.35 },
      { on: [[1108.5, -1899.9], [1115.0, -1903.4]], colour: [0.6, 0.6, 0.57], depth: 0.35 },
      { on: [[1115.7, -1902.1], [1125.2, -1907.1]], colour: [0.6, 0.6, 0.57], depth: 0.35 },
      { on: [[1094.6, -1907.0], [1108.5, -1914.4]], colour: [0.6, 0.6, 0.57], depth: 0.35 }
    ],
    letters: [
      { on: [[1125.2, -1907.1], [1119.5, -1917.8]], s: 3.4, w: 4.2, y0: 9.0, y1: 11.1, key: 'posterA' },
      { on: [[1125.2, -1907.1], [1119.5, -1917.8]], s: 8.6, w: 4.2, y0: 9.0, y1: 11.1, key: 'posterB' },
      { on: [[1089.5, -1904.8], [1094.7, -1894.9]], s: 5.6, w: 9.0, y0: 6.85, y1: 7.65, key: 'redBand' }
    ]
  }
];
lowerHouses('dorfstrasse', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

// --- Storeys ---------------------------------------------------------------------------------------------------------------
/** A house's storey height */
export const storeyOf = (house) => house.storey || STOREY;
/** A house's windows in metres: { lo, hi } over a storey's foot, half (its half width stays the nominal one) */
export const winOf = (house) => { const k = storeyOf(house) / STOREY; return { lo: WIN.lo * k, hi: WIN.hi * k }; };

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
/** Is a point inside one of the street's houses? */
export const insideQuarter = (x, z) => HOUSES.some((h) => pointInRing(groundOutline(h), x, z) || h.parts.some((p) => pointInRing(p.ring, x, z)));

/**
 * A wall's frame from a segment (a, b) on a part's outline, turned so that it faces out of that part (its n leaving
 * it: over a lower part before it, such as a terrace, too)
 */
export function wallOut(house, a, b) {
  const F = wallFrame(a, b), o = onWall(F, F.len / 2, 0.4), i = onWall(F, F.len / 2, -0.4);
  // (the part whose outline the segment's both ends are corners of: out of that one, not out of a part before it; of
  // two sharing it, the taller, whose wall stands over the other)
  const near = (r, p) => r.some(([x, z]) => Math.hypot(x - p[0], z - p[1]) < 0.05);
  const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const own = house.parts.filter((p) => near(p.ring, a) && near(p.ring, b)).sort((p, q) => partTop(house, q, ...m) - partTop(house, p, ...m));
  const parts = own.length ? own.slice(0, 1) : house.parts;
  return parts.some((p) => pointInRing(p.ring, ...i) && !pointInRing(p.ring, ...o)) ? F : wallFrame(b, a);
}

/** The camera spots for a look along the street (world [px, py, pz, tx, ty, tz]) */
export const VIEWS = {
  // the street before the Hotel Real where the 2013 photograph (534272040921762) was taken: the hotel, its white house,
  // the Engadin house at the left
  hotelReal: [783, 10.5, -1577, 758, 18, -1596],
  // the lane east of the Engadin house (2021, 243104904486907): its east gable and north wall
  engadin: [781, 8.0, -1579, 752, 13, -1580],
  // the cream block from the street south of it (2021, 124848879896436)
  creamBlock: [814, 6.2, -1556, 798, 14, -1579],
  // the showroom block from the street south-west of it (2025, 31708433418743771)
  showroom: [1088, 5.6, -1865, 1108, 10, -1902]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
