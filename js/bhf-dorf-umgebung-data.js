// The houses round the Bahnhof Davos Dorf that the streamed tiles still drew as white boxes (js/bhf-dorf-umgebung.js):
// the DacCapo at the corner of the Bahnhofstrasse and the Mühlestrasse, west of the level crossing; east of the tracks the
// long white house where the RhB's goods hall and the AVIA garage's block stood, the block of flats beside the platform
// (both rebuilt), the hall with the Heineken depot under its mansard; north of the station on the Bahnhofstrasse the long grey
// block of flats and the lower grey block at its end. Pure data and frame maths, shared by the browser module and the
// tests.
//
// Sources: swissBUILDINGS3D. DacCapo (OSM w117012143): tile 11/1753/1023 batches 4 (the six-storey block, flat roof
// 19.08), 3 (the two-storey shop wing round it on the south and east, 8.8), 6 (the stack at its north corner, 16.6), 11
// (the balconies along the block's south-east and south-west faces, from the wing's roof at 9.0 to their rails at 16.8)
// and 0, 1 (thin slabs on the ground, the forecourt: left out, not rebuilt). East of the tracks, tile 11/1754/1024 batch
// 11 holds three houses: the goods hall (9.9) and the AVIA block (12.2) of w117012163, the white house (12.2) with the
// annex along the platform (6.1) and the low one at its south end (6.2) of w1527421795; batch 5 is the hall's stair tower
// (13.2), batch 0 and 14 the loading dock along the hall's east wall (0.9), and the small roof at 7.5 north of the AVIA
// block has no walls under it in the survey (its entrance canopy, on two posts here). The Heineken hall (OSM r1618582):
// tile 11/1754/1023 batch 6, walls to its eaves at 11.0, a steep mansard round to a flat top at 15.9 (the survey's small
// lower roofs in the middle of the top, a sunken court, are left flat). The block of flats (OSM w1527538710) and its
// lower neighbour at its north-east end (OSM w111016578): tile 11/1754/1024 batch 7, one batch for both (20.85 and
// 15.0). Heights in the world frame (y = m a.s.l. − 1558); each wall stands from under the lowest ground along it.
//
// The look after Mapillary's street views (CC BY-SA; the cameras' positions and headings checked against the
// footprints): the DacCapo from the south-west across the Mühlestrasse (2014, 2021: pale yellow render, the Allianz agency
// under its canopy at the south corner, the balconies up the south-west end) and from the north-west on the
// Bahnhofstrasse (2025: the canopy band along the shop fronts with a rail on it), its café's timber front under a deep
// white fascia from the level crossing (2013); the red-brown ground floor in the same 2025 views is the house across the
// Bahnhofstrasse (w117012172), not the DacCapo. The goods hall and the AVIA block from the train on the track beside them
// (2019): white render, a deep dark fascia under the flat roof, a row of square windows high in the hall, AVIA in red on
// the block's track side with two slit windows and three small ones; the white house beside the platform from the train
// (2019, its two upper floors over the annex, the dark fascia, a timber balcony at its south end); the Heineken depot from
// the train (2019, only its yellow west front with the sign under the mansard's balconies). The grey blocks from the
// Bahnhofstrasse (2015, 2021, 2025, 2026): grey render, tall windows each with a red reveal on one side, offset from floor
// to floor, sliding grey shutters before some. Sides no photo shows are guessed: the hall's and the AVIA block's east
// sides, the white house's east side, the Heineken hall's north, east and south fronts, the DacCapo's north-east end, the
// grey blocks' east sides.
//
// The user's photographs, December 2026 (winter): from the house platform of the station across the tracks, looking
// east-north-east (IMG_5207; its GPS 922.9/-1585.0, the outlines' bearings put the camera some 12 m south of that, by
// the platform's south end): the track side of the long house and of the block of flats, the flats' south end with its
// balconies, the Heineken hall's west front behind them. The goods hall and the AVIA block were rebuilt as one long white
// house and the white house with its annexes as a block of flats (SWISSIMAGE shows both under one new roof with solar
// panels): their shapes, heights and lettering after that photograph, their east sides guessed. From the station's
// forecourt (IMG_5206) the grey block of flats on the Bahnhofstrasse, as before.
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };

// The colours of the walls (linear; the walls' materials multiply them)
export const TINT = {
  white: [0.6, 0.6, 0.58], beige: [0.48, 0.41, 0.25], hall: [0.58, 0.58, 0.56], cream: [0.52, 0.45, 0.25], yellow: [0.56, 0.37, 0.05],
  offWhite: [0.5, 0.48, 0.43], grey: [0.15, 0.155, 0.165], darkGrey: [0.115, 0.12, 0.13]
};

export const DORF_UMGEBUNG = {
  // swissBUILDINGS3D's batches (their centres) left out of the streamed tiles
  exclude: [
    // the DacCapo (11/1753/1023: 11, 6, 4, 3, 0 and 1, the last two on one centre)
    { x: 859.8, z: -1537.4, r: 3 }, { x: 859.9, z: -1551.3, r: 3 }, { x: 860.1, z: -1541.9, r: 3 }, { x: 862.4, z: -1535.1, r: 3 },
    { x: 853.7, z: -1546.1, r: 3 },
    // the goods hall, the AVIA block and the white house (11/1754/1024: 11, 5, 0, 14)
    { x: 960.9, z: -1601.0, r: 3 }, { x: 967.6, z: -1606.4, r: 3 }, { x: 963.5, z: -1596.1, r: 3 }, { x: 964.4, z: -1595.7, r: 3 },
    // the Heineken hall (11/1754/1023: 6)
    { x: 995.4, z: -1567.4, r: 3 },
    // the grey blocks (11/1754/1024: 7)
    { x: 955.2, z: -1664.4, r: 3 }
  ],
  // The reference grid of the walls' materials: a window's bay and a storey (each part's own are scaled to these in uv)
  bay: 2.6, storey: 3.0,
  buildings: [
    // ---------------------------------------------------------------------------------------------------------------
    {
      id: 'daccapo', osm: 'w117012143', name: 'DacCapo',
      // The outline the player's walls stand on: the block, the shop wing and the north stack as one
      outline: [[844.8, -1539.5], [854.3, -1551.8], [859.3, -1555.6], [860.9, -1553.3], [862.4, -1554.4], [865.6, -1550.0], [866.4, -1550.5],
        [867.8, -1549.5],
        [870.3, -1551.3], [873.4, -1547.3], [877.0, -1546.8], [876.5, -1542.9], [879.8, -1538.8], [870.1, -1529.8], [869.2, -1531.0],
        [855.1, -1518.9], [844.9, -1532.9], [846.4, -1536.1], [846.9, -1536.5]],
      parts: [
        // the six-storey block: the shops under their canopy, five floors over them
        { id: 'block', skin: 'plaster', tint: 'cream', top: 19.08, line: 18.7, storey: 2.7, bay: 2.5,
          shop: { glass: 4.2, from: 5.2, canopy: 1.8 }, cornice: { h: 0.38, out: 0.18, colour: 'cornice' },
          ring: [[854.3, -1551.8], [857.8, -1554.4], [862.6, -1547.8], [866.4, -1550.5], [869.3, -1548.3], [870.9, -1548.3], [875.4, -1542.2],
            [872.5, -1540.0], [874.0, -1538.0], [870.6, -1535.5], [869.9, -1536.5], [867.2, -1534.5], [866.1, -1536.0], [857.7, -1529.8],
            [856.6, -1531.3], [853.5, -1529.1], [852.5, -1530.3], [851.3, -1529.4], [846.4, -1536.1], [846.9, -1536.5], [844.8, -1539.5]] },
        // the shop wing on its south and east: the shops, one floor over them, the parapet round the terrace
        { id: 'wing', skin: 'plaster', tint: 'cream', top: 8.8, line: 7.9, storey: 2.7, bay: 2.5,
          shop: { glass: 4.2, from: 5.2, canopy: 1.8 }, cornice: { h: 0.3, out: 0.15, colour: 'cornice' },
          // (its side on the block along the block's walls, the survey's sliver of a few decimetres between them closed)
          ring: [[844.9, -1532.9], [846.4, -1536.1], [851.3, -1529.4], [852.5, -1530.3], [853.5, -1529.1], [856.6, -1531.3], [857.7, -1529.8],
            [866.1, -1536.0], [867.2, -1534.5], [869.9, -1536.5], [870.6, -1535.5], [874.0, -1538.0], [872.5, -1540.0], [875.4, -1542.2],
            [870.9, -1548.3], [869.3, -1548.3], [867.4, -1549.2], [870.3, -1551.3], [873.4, -1547.3], [877.0, -1546.8], [876.5, -1542.9],
            [879.8, -1538.8], [870.1, -1529.8], [869.2, -1531.0], [855.1, -1518.9]] },
        // the stack at the north corner (its inner side within the block)
        { id: 'north-stack', skin: 'plaster', tint: 'cream', top: 16.6, line: 16.0, storey: 2.7, bay: 2.5,
          shop: { glass: 4.2, from: 5.2, canopy: 1.8 }, cornice: { h: 0.3, out: 0.15, colour: 'cornice' },
          ring: [[854.0, -1551.7], [859.3, -1555.6], [860.9, -1553.3], [862.4, -1554.4], [865.9, -1549.6], [862.5, -1547.1]] }
      ],
      // The balconies along the block's faces over the wing (the survey's batch 11): the zone they fill, their floors
      balconies: {
        zone: [[871.8, -1540.2], [873.3, -1538.1], [867.4, -1535.3], [866.3, -1536.7], [858.0, -1530.6], [856.7, -1532.0], [853.9, -1530.0],
          [852.6, -1531.0], [851.4, -1530.1], [847.1, -1536.0], [847.6, -1536.4], [845.4, -1539.5], [842.7, -1537.5], [850.3, -1527.2],
          [853.2, -1529.3], [854.0, -1528.2], [857.0, -1530.4], [858.2, -1528.6], [866.6, -1534.7], [867.5, -1533.5], [876.6, -1540.1],
          [871.3, -1547.5], [871.0, -1547.3], [874.7, -1542.3]],
        floors: [10.6, 13.3, 16.0], rail: 1.0, maxDepth: 2.4
      },
      // The signs on the shops' fascias: the business (OSM node, whose generic sign js/shops.js then leaves out), where it
      // is, its cell in the atlas and its size
      signs: [
        { key: 'daccapo', shop: 'n3271432861', at: [878.2, -1540.9], w: 4.4, h: 0.62 },
        { key: 'simons', shop: 'n6184879766', at: [871.8, -1549.5], w: 2.6, h: 0.62 },
        { key: 'brocki', shop: 'n9356719951', at: [857.0, -1554.0], w: 4.0, h: 0.56 },
        { key: 'allianz', shop: null, at: [851.0, -1524.6], w: 3.4, h: 0.68 }
      ]
    },
    // ---------------------------------------------------------------------------------------------------------------
    {
      id: 'goods-hall', osm: 'w117012163', name: 'the long house (the goods hall and the AVIA block, rebuilt)',
      outline: [[950.8, -1593.0], [967.6, -1619.5], [976.9, -1634.5], [979.9, -1632.6], [976.9, -1627.9], [984.6, -1622.7], [977.5, -1611.3],
        [972.8, -1614.3], [970.3, -1610.9], [972.1, -1609.8], [968.5, -1603.9], [967.9, -1603.6], [966.3, -1604.6], [957.3, -1589.9],
        [955.0, -1591.5], [954.3, -1590.6]],
      // The goods hall and the AVIA block are one white house under one roof now (the user's photograph: one roof line
      // from the glazed stair at the north end to the south end; SWISSIMAGE: one roof with solar panels over both). Its
      // roof at the survey's AVIA block's 12.19 for both (the photograph has it no lower than the flats' beside it; the
      // hall's own 9.9 would be): two tall storeys, the loading doors under the canopy, a row of tall windows over it
      // (the track side drawn by `front`, the other walls by the halls' material, guessed); `blank` the walls whose
      // windows `front` draws
      parts: [
        { id: 'hall', skin: 'hall', tint: 'white', top: 12.19, row: 5.9, bay: 5.4, cornice: { h: 0.3, out: 0.06, colour: 'white' },
          blank: [{ a: [967.7, -1619.4], b: [950.8, -1593.0] }],
          ring: [[950.8, -1593.0], [967.7, -1619.4], [973.3, -1615.5], [970.3, -1610.9], [972.1, -1609.8], [968.5, -1603.9], [966.3, -1604.6],
            [957.3, -1589.9], [955.0, -1591.5], [954.3, -1590.6]] },
        { id: 'avia', skin: 'hall', tint: 'white', top: 12.19, row: 5.9, bay: 5.4, cornice: { h: 0.3, out: 0.06, colour: 'white' },
          blank: [{ a: [967.6, -1619.5], b: [976.9, -1634.5] }, { a: [976.9, -1634.5], b: [979.9, -1632.6] }],
          ring: [[967.6, -1619.5], [976.9, -1634.5], [979.9, -1632.6], [976.9, -1627.9], [984.6, -1622.7], [977.5, -1611.3], [972.8, -1614.3],
            [973.5, -1615.3]] },
        // the stair's head over the roof (the small white box on it in the photograph)
        { id: 'stair', skin: 'hall', tint: 'white', top: 13.0, closed: true, cornice: { h: 0.2, out: 0.04, colour: 'white' },
          ring: [[967.3, -1609.1], [970.2, -1607.2], [967.9, -1603.6], [964.9, -1605.5]] }
      ],
      // The track side, one line along both (a on the left seen from the track: the north end; the AVIA's and the hall's
      // walls lie up to 0.25 m behind it): s metres from a. Heights over the ground before it (`g`, its lowest along the
      // stretch) or world heights (y)
      front: {
        a: [976.9, -1634.5], b: [950.8, -1593.0], off: 0.16,
        // the glazed stair at the north end, round the corner onto the north end
        glazing: { s0: 0.15, s1: 3.6, g0: 0.4, g1: 9.4, mullion: 1.15, transom: 3.0 },
        // DAVOS SOURCE up the wall beside it, the round emblem under the canopy
        letters: { s0: 3.8, s1: 5.4, g0: 4.3, g1: 8.7 },
        emblem: { s: 5.4, d: 2.4, g: 1.5 },
        // the row of seven tall windows (four lights each) over the canopy
        windows: { s0: 8.2, n: 7, w: 4.4, pitch: 5.4, y0: 5.9, y1: 9.9, lights: 4 },
        // the cantilevered canopy over the loading doors, hung from the wall by raking rods
        canopy: { s0: 2.2, s1: 45.4, g: 3.0, depth: 1.6, thick: 0.25, rods: 9, rodUp: 1.2 },
        doors: [{ s: 17.6, w: 4.2, g: 2.7 }, { s: 35.0, w: 4.2, g: 2.7 }],
        // the D-star-o-S mark between the doors
        mark: { s: 26.2, w: 1.1, g0: 0.7, g1: 2.55 },
        // the plinth along the doors (a kerb of concrete before the wall)
        kerb: { s0: 6.0, s1: 45.4, depth: 0.5, g: 0.35 }
      },
      // the louvre high on the south end (a on the left seen from the south-west)
      louvre: { a: [950.8, -1593.0], b: [954.3, -1590.6], s: 1.9, w: 1.8, y0: 10.0, y1: 11.2 },
      // the roof: an exhaust hood at the south end, rows of solar panels across it (SWISSIMAGE): s along the front, the
      // rows' middle `in` m in from it, panels of `w` × `depth` m
      roofKit: { hood: { s: 46.0, in: 3.2, w: 1.5, h: 1.3 }, solar: { s0: 6.6, s1: 43.0, step: 2.2, in: 3.2, across: 4.3, w: 1.0, depth: 1.7, rise: 0.35 } },
      // the loading dock along the hall's east wall, its top
      dock: { ring: [[957.3, -1589.9], [966.3, -1604.6], [969.7, -1602.6], [959.6, -1587.5]], top: 0.88 },
      // the entrance canopy on two posts at the AVIA block's north wall (the survey's roof without walls)
      canopy: { ring: [[981.1, -1639.9], [983.7, -1638.1], [979.9, -1632.6], [977.3, -1634.3]], top: 7.48, depth: 0.55, posts: [[981.2, -1639.5], [983.3, -1638.0]] }
    },
    // ---------------------------------------------------------------------------------------------------------------
    {
      id: 'platform-house', osm: 'w1527421795', name: 'block of flats beside the platform (rebuilt)',
      // The survey's white house of 2014 with its annexes is gone: a block of flats in its place (the user's photograph,
      // SWISSIMAGE: one roof with the long house, a step at the join, no annexes): three floors, white render, windows in
      // dark frames scattered over the walls with grey blinds, a corner of balconies at its south-east end under the roof
      // slab; the old annex along the platform a low garden wall. The outline is the survey's house with that corner
      // left open (`loggia`)
      outline: [[955.0, -1591.5], [959.4, -1588.4], [954.8, -1581.6], [957.2, -1579.8], [958.3, -1581.3], [961.3, -1579.1], [953.1, -1565.6],
        [945.0, -1570.7], [945.8, -1571.7], [941.5, -1575.2]],
      parts: [
        { id: 'house', skin: 'flats', tint: 'white', top: 12.19, line: 11.2, storey: 3.0, bay: 2.7, cornice: { h: 0.3, out: 0.05, colour: 'white' },
          ring: [[955.0, -1591.5], [959.4, -1588.4], [954.8, -1581.6], [957.2, -1579.8], [958.3, -1581.3], [961.3, -1579.1], [954.03, -1567.14],
            [950.16, -1569.58], [949.23, -1568.04], [945.0, -1570.7], [945.8, -1571.7], [941.5, -1575.2]] }
      ],
      // the balconies in the corner: the corner's outline (the slabs), its open sides (the rails), the floors' tops, the
      // roof slab over them
      loggia: {
        ring: [[949.23, -1568.04], [953.1, -1565.6], [954.03, -1567.14], [950.16, -1569.58]],
        open: [{ a: [949.23, -1568.04], b: [953.1, -1565.6] }, { a: [953.1, -1565.6], b: [954.03, -1567.14] }],
        floors: [2.2, 5.2, 8.2], slab: 0.25, rail: 1.0, roof: 0.45
      },
      // the garden wall along the platform (the old annex's outer walls)
      gardenWall: { pts: [[951.5, -1594.1], [937.2, -1577.8], [941.5, -1575.2]], top: 2.6, thick: 0.3 },
      solar: { a: [955.0, -1591.5], b: [941.5, -1575.2], s0: 2.0, s1: 13.0, step: 2.2, in: 3.4, across: 4.3, w: 1.0, depth: 1.7, rise: 0.35 }
    },
    {
      id: 'heineken', osm: 'r1618582', name: 'Heineken hall',
      outline: [[972.2, -1557.1], [979.4, -1555.5], [978.6, -1550.5], [1010.0, -1543.7], [1018.5, -1582.5], [979.6, -1591.0]],
      parts: [
        // its walls to the eaves; the west front (`tints`) beige, the rest off-white
        { id: 'hall', skin: 'plaster', tint: 'offWhite', top: 11.0, line: 10.5, storey: 3.5, bay: 3.0, roof: false,
          cornice: { h: 0.35, out: 0.25, colour: 'cornice' },
          tints: [{ a: [972.2, -1557.1], b: [979.6, -1591.0], tint: 'beige' }],
          ring: [[972.2, -1557.1], [979.4, -1555.5], [978.6, -1550.5], [1010.0, -1543.7], [1018.5, -1582.5], [979.6, -1591.0]] }
      ],
      // the mansard from the eaves (the hall's ring, point by point) to the flat top
      mansard: { eave: 11.0, top: 15.93, ring: [[974.2, -1558.5], [981.3, -1556.9], [980.4, -1551.6], [1008.7, -1545.5], [1016.5, -1581.4], [980.9, -1589.2]],
        windows: 4.6 }, // (a roof window every so many metres along a slope)
      // the depot's front on the west wall (a on the left seen from the west: its north end; `at` its middle as a share of
      // the front's length): a band of blue-framed windows in a yellow surround, a yellow band over it, the white board
      // with the green lettering on top (the user's photograph)
      sign: { a: [979.6, -1591.0], b: [972.2, -1557.1], at: 0.74, w: 7.0, y0: 1.15, y1: 7.35 }
    },
    // ---------------------------------------------------------------------------------------------------------------
    {
      id: 'grey-flats', osm: 'w1527538710', name: 'block of flats on the Bahnhofstrasse',
      outline: [[936.4, -1654.2], [966.7, -1687.4], [974.6, -1682.3], [935.1, -1622.7], [921.5, -1631.8]],
      parts: [
        { id: 'flats', skin: 'grey', tint: 'grey', top: 20.85, line: 20.0, storey: 3.0, bay: 2.4, cornice: { h: 0.12, out: 0.08, colour: 'coping' },
          ring: [[936.4, -1654.2], [966.7, -1687.4], [974.6, -1682.3], [935.1, -1622.7], [921.5, -1631.8]] }
      ],
      // the recessed ground floor at the south-west end (the street's corner): the stretch from the corner along each wall
      undercroft: { corner: [921.5, -1631.8], along: [[936.4, -1654.2], 9.0], end: [[935.1, -1622.7], 6.5], y1: 4.6 }
    },
    {
      id: 'grey-end', osm: 'w111016578', name: 'lower block at the flats\' north-east end',
      outline: [[966.7, -1687.4], [983.5, -1706.2], [988.7, -1702.4], [974.6, -1682.3]],
      parts: [
        { id: 'end-block', skin: 'grey', tint: 'darkGrey', top: 15.01, line: 14.3, storey: 3.0, bay: 2.4, cornice: { h: 0.12, out: 0.08, colour: 'coping' },
          ring: [[966.7, -1687.4], [983.5, -1706.2], [988.7, -1702.4], [974.6, -1682.3]] }
      ]
    }
  ]
};

export const building = (id) => DORF_UMGEBUNG.buildings.find((b) => b.id === id);
export const allParts = () => DORF_UMGEBUNG.buildings.flatMap((b) => b.parts.map((p) => ({ ...p, building: b })));

/** The highest part over a point (x, z), or null */
export function partAt(x, z) {
  let best = null;
  for (const p of allParts()) if (pointInRing(p.ring, x, z) && (!best || p.top > best.top)) best = p;
  return best;
}

/** How high the other parts cover a wall (from the ground up): the lowest of the tops over three points `out` m before it */
export function coveredHeight(part, F, out = 0.8) {
  let low = Infinity;
  for (const t of [0.15, 0.5, 0.85]) {
    const [x, z] = onWall(F, F.len * t, out);
    let top = -Infinity;
    for (const p of allParts()) if (p.id !== part.id && pointInRing(p.ring, x, z)) top = Math.max(top, p.top);
    low = Math.min(low, top);
  }
  return low;
}

const near = (p, q, e = 0.06) => Math.hypot(p[0] - q[0], p[1] - q[1]) < e;
/** Is a → b (either way round) one of the pairs in `list` ([{ a, b }])? */
export const onList = (list, a, b) => (list || []).find((w) => (near(w.a, a) && near(w.b, b)) || (near(w.a, b) && near(w.b, a))) || null;

/** The floors' feet of a part from its line down to `y` (the lowest first) */
export function floorFeet(part, y) {
  const out = [];
  for (let f = part.line - part.storey; f >= y - 1e-6; f -= part.storey) out.unshift(f);
  return out;
}

/** The distance of a point from a ring's walls */
export function ringDistance(ring, x, z) {
  let d = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
    d = Math.min(d, Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz));
  }
  return d;
}

/** The depth of the balcony zone before a wall (m, 0 if the zone is not there): marched out from three points along it */
export function balconyDepth(zone, F, maxDepth) {
  let depth = Infinity;
  for (const t of [0.2, 0.5, 0.8]) {
    let o = 0.05;
    if (!pointInRing(zone, ...onWall(F, F.len * t, o))) return 0;
    while (o < maxDepth && pointInRing(zone, ...onWall(F, F.len * t, o + 0.05))) o += 0.05;
    depth = Math.min(depth, o);
  }
  return depth;
}
