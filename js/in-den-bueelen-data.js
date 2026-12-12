// The buildings of the Büelen meadows above Davos Dorf's east, the Duchliweg at the Dischma's mouth, the Mattawald and the
// Ischlag (js/in-den-bueelen.js): the chalets, Walser houses, houses of flats and garages along In den Büelen (Haus
// Flurina among them), the block of flats at Dischmastrasse 61 and its annex, the old house, the barns and the stables of
// the Duchliweg, three houses in the Mattawald and the holiday house and two old houses high on the Ischlag above the
// Dischma: thirty-eight buildings by hand in one module (and three the survey has under today's ground), each its surveyed
// volumes, its roofs and its look, grouped by hamlet. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
// Photographs: Mapillary has no street view of any of these buildings. Web searches for the named ones and the addresses
// (Dischmastrasse 61, Haus Flurina, In den Büelen 12, 12a, 30a and 32, Duchliweg 13, Mattawaldstrasse 28, the Ischlagweg)
// found the hotels of the Dischmastrasse, other houses called Flurina, a holiday rental's dark log chalet on a meadow by a
// wood with a long balcony over a white foot that may stand in the Büelen (not sure: its listing names no address) and the
// flats inside it, but none of these houses for certain. The quarter: Walser farmhouses (a whitewashed stone ground floor
// under dark weathered logs), chalets of white, cream or greige render under timber top storeys, houses of the 1960s–2000s,
// garages, barns and stables with their silos on the meadows of the Duchliweg, and the aerial photograph's roofs (red tiles
// on In den Büelen 12, brown on Duchliweg 13, In den Büelen 32 and the stable at Duchliweg 17, solar panels on the big
// stable). Every building is built in that style, and each one's note says what is guessed.
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

// the nominal storey the walls' material draws its window grid on (a house's own storey scales it)
export const STOREY = 2.9;
// a window (nominal m over its storey's foot), its half width; the bays' spacing along a wall (scaled by a house's `bay`)
export const WIN = { lo: 0.9, hi: 2.2, half: 0.58 };
export const BAY = 2.7;

// --- Colours (linear) ----------------------------------------------------------------------------------------------------
export const COLOURS = {
  white: [0.6, 0.6, 0.575], offWhite: [0.57, 0.55, 0.5], cream: [0.57, 0.51, 0.37], ochre: [0.55, 0.42, 0.22],
  palePink: [0.58, 0.45, 0.41], lightGrey: [0.45, 0.45, 0.43], beige: [0.52, 0.46, 0.35], oxblood: [0.3, 0.075, 0.06],
  logs: [0.13, 0.068, 0.036], larch: [0.27, 0.13, 0.06],
  honeyLogs: [0.3, 0.15, 0.06], freshLarch: [0.44, 0.3, 0.16], barn: [0.12, 0.075, 0.045], stone: [0.42, 0.41, 0.38],
  paleYellow: [0.6, 0.52, 0.27], greige: [0.47, 0.45, 0.4], stoneGrey: [0.4, 0.4, 0.38],
  anthracite: [0.075, 0.08, 0.09], sage: [0.4, 0.43, 0.36],
  concrete: [0.3, 0.29, 0.27],
  // (the weathered silver-grey logs and boards of the Drusatscha's huts and barns)
  greyLogs: [0.15, 0.135, 0.12]
};
// The shutters' kinds (the walls' material draws them beside every window): none, green, white, brown, red; 5: none and
// the frames anthracite (the houses of today)
export const SHUTTERS = { none: 0, green: 1, white: 2, brown: 3, red: 4, dark: 5 };

/**
 * Each house: `id` (OpenStreetMap), `name`, `exclude` (swissBUILDINGS3D's
 * batches' centres, r 3), `floor` (its storeys' grid: the ground floor's foot), `storey` (its storeys' height, the window
 * grid scaled to it), `base` (how far down its walls reach), `colour` (its render), `bands` ([yTop, colour]: a colour
 * under yTop), `shutters`, `bay` (its bays' spacing as a share of BAY), `plinth` (the grey render along its foot, m over
 * the ground), `timber` ({ from, colour }: boards over `from`), `parts` ({ ring, top } flat-roofed; { ring, roof: i }
 * under its pitched roof `roofs[i]`; `stack`: a stack of balconies on the storeys' feet up to `top`, no walls; `deck`: a
 * terrace at the ground, its slab only; `railing` round a flat roof), `roofs` ({ tris: [x, y, z] × 3 each, the survey's
 * own, skin: 'roof' (dark) or 'brown' }), `steps` (walls standing between roofs, as surveyed), `outline` (the
 * parts' union at the ground: the player's walls, js/landmarks.js), `cornice` (an eaves slab round flat roofs: { out,
 * thick, colour }), `balconies` ({ on: a stretch of a wall, s0, s1, floors, depth, rail }), `doors` ({ on, s, w, colour,
 * garage? }), `chimneys` ([x, z, y top]).
 */
const C = COLOURS;
export const HOUSES = [
  {
    // A flat-roofed block of five storeys at Dischmastrasse 61 by the Landwasser's bend (top 19.5; batch 0 of
    // 11/1756/1011, 439 m²); the register calls it a shed, which the survey's 18 m and the aerial photograph's roof
    // hatches do not bear out. No photograph shows it (Mapillary has no view of it, and the web search for its address
    // found the hotels of the Dischmastrasse): broken white render, dark frames, glass balconies to the south-west and a
    // grey eaves slab are guessed after the blocks of flats beside it.
    id: 'w155219046', name: 'the house of flats at Dischmastrasse 61',
    exclude: [{ x: 1410.8, z: -276.1, r: 3 }],
    floor: 1.45, storey: 2.96, base: 0.4, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1395.89, -279.82], [1408.94, -291.28], [1425.62, -272.31], [1412.57, -260.84]], top: 19.51 }
    ],
    roofs: [],
    outline: [[1395.89, -279.82], [1408.94, -291.28], [1425.62, -272.31], [1412.57, -260.84]],
    cornice: { out: 0.3, thick: 0.35, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[1412.57, -260.84], [1425.62, -272.31]], s0: 0.5, s1: 16.75, floors: [4.41, 7.37, 10.33, 13.29, 16.25], depth: 1.6, rail: 'glass' },
      { on: [[1395.89, -279.82], [1412.57, -260.84]], s0: 0.5, s1: 24.75, floors: [4.41, 7.37, 10.33, 13.29, 16.25], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[1412.57, -260.84], [1425.62, -272.31]], s: 8.69, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house at Mattawaldstrasse 14 (three storeys on the slope) in the wood under a saddle roof (ridge 48.5; batch 3 of
    // 11/1757/1016). No photograph shows it (Mapillary's views of the Mattawaldstrasse end below it in the wood, and the
    // web search found other houses): cream render, brown shutters, a top storey of dark logs and a timber balcony are
    // guessed.
    id: 'w1302199067', name: 'the house at Mattawaldstrasse 14',
    exclude: [{ x: 1411.4, z: -800.6, r: 3 }],
    floor: 38.03, storey: 2.65, base: 36.98, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 43.33, colour: C.logs },
    parts: [
      { ring: [[1417.96, -799.98], [1412.04, -807.18], [1404.7, -801.14], [1410.62, -793.94]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1409.32, 48.54, -804.95, 1415.25, 48.54, -797.74, 1419.37, 45.91, -799.84],
        [1419.37, 45.91, -799.84, 1415.25, 48.54, -797.74, 1415.88, 48.54, -796.97],
        [1415.88, 48.54, -796.97, 1415.25, 48.54, -797.74, 1410.48, 45.9, -792.53],
        [1415.25, 48.54, -797.74, 1409.32, 48.54, -804.95, 1410.48, 45.9, -792.53],
        [1410.48, 45.9, -792.53, 1409.32, 48.54, -804.95, 1403.29, 45.91, -801.28],
        [1403.29, 45.91, -801.28, 1409.32, 48.54, -804.95, 1408.69, 48.54, -805.72],
        [1408.69, 48.54, -805.72, 1409.32, 48.54, -804.95, 1412.18, 45.91, -808.59],
        [1409.32, 48.54, -804.95, 1419.37, 45.91, -799.84, 1412.18, 45.91, -808.59]
      ]
    }],
    outline: [[1417.96, -799.98], [1412.04, -807.18], [1404.7, -801.14], [1410.62, -793.94]],
    balconies: [
      { on: [[1404.7, -801.14], [1410.62, -793.94]], s0: 0.5, s1: 8.75, floors: [40.68, 43.33], depth: 1.3, rail: 'timber' },
      { on: [[1410.62, -793.94], [1417.96, -799.98]], s0: 0.5, s1: 3.25, floors: [40.68], depth: 1.3, rail: 'timber' },
      { on: [[1410.62, -793.94], [1417.96, -799.98]], s0: 0.5, s1: 8.75, floors: [43.33], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1404.7, -801.14], [1410.62, -793.94]], s: 4.66, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1414.06, -800.6, 49.44]]
  },
  {
    // An old house of flats of 1900 at Duchliweg 13 (two storeys) under a saddle roof stepping down to the west (ridge
    // 12.8; batch 2 of 11/1757/1013). No photograph shows it (Mapillary has no views of the Duchliweg, and the web search
    // found none of its buildings): a Walser farmhouse is guessed: a white rendered stone ground floor under dark logs,
    // green shutters, a carved balcony, the brown roof the aerial photograph shows.
    id: 'w126895477', name: 'the house of flats at Duchliweg 13',
    exclude: [{ x: 1431.5, z: -466, r: 3 }],
    floor: 0.9, storey: 3.15, base: -0.15, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 4.05, colour: C.logs },
    parts: [
      { ring: [[1433.37, -474.69], [1430.38, -469.64], [1424.98, -472.85], [1420.33, -465.03], [1426.78, -461.2], [1427.41, -462.26], [1435.52, -457.44], [1442.54, -469.24]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [1438.27, 12.85, -472.07, 1438.14, 12.85, -471.86, 1442.88, 10.28, -469.33],
        [1438.14, 12.85, -471.86, 1431.12, 12.85, -460.05, 1442.88, 10.28, -469.33],
        [1442.88, 10.28, -469.33, 1431.12, 12.85, -460.05, 1435.61, 10.28, -457.09],
        [1435.61, 10.28, -457.09, 1431.12, 12.85, -460.05, 1431, 12.85, -459.84],
        [1431, 12.85, -459.84, 1431.12, 12.85, -460.05, 1427.5, 11.03, -461.92],
        [1426.87, 11.03, -460.85, 1427.5, 11.03, -461.92, 1419.99, 7.44, -464.94],
        [1424.89, 7.45, -473.19, 1419.99, 7.44, -464.94, 1430.3, 10.26, -469.98],
        [1419.99, 7.44, -464.94, 1427.5, 11.03, -461.92, 1430.3, 10.26, -469.98],
        [1427.5, 11.03, -461.92, 1431.12, 12.85, -460.05, 1430.3, 10.26, -469.98],
        [1431.12, 12.85, -460.05, 1438.14, 12.85, -471.86, 1430.3, 10.26, -469.98],
        [1430.3, 10.26, -469.98, 1438.14, 12.85, -471.86, 1433.29, 10.26, -475.04],
        [1438.14, 12.85, -471.86, 1438.27, 12.85, -472.07, 1433.29, 10.26, -475.04]
      ]
    }],
    outline: [[1433.37, -474.69], [1430.38, -469.64], [1424.98, -472.85], [1420.33, -465.03], [1426.78, -461.2], [1427.41, -462.26], [1435.52, -457.44], [1442.54, -469.24]],
    balconies: [
      { on: [[1420.33, -465.03], [1426.78, -461.2]], s0: 0.5, s1: 7, floors: [4.05], depth: 1.1, rail: 'carved' },
      { on: [[1420.33, -465.03], [1426.78, -461.2]], s0: 4.75, s1: 7, floors: [7.2], depth: 1.1, rail: 'carved' },
      { on: [[1427.41, -462.26], [1435.52, -457.44]], s0: 0.5, s1: 8.75, floors: [4.05, 7.2], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[1427.41, -462.26], [1435.52, -457.44]], s: 4.72, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1434.95, -468.25, 13.75]]
  },
  {
    // A two-storey flat-roofed annex of 1974 (Dischmastrasse 61a) against the block's north-east wall (tops 7.9 and 8.6;
    // batch 3 of 11/1757/1011). No photograph shows it: light grey render, dark frames, two garage doors to the yard and a
    // grey eaves slab are guessed.
    id: 'w1528041309', name: 'the annex at Dischmastrasse 61a',
    exclude: [{ x: 1429.4, z: -264.8, r: 3 }],
    floor: 1.93, storey: 2.83, base: 0.88, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1435.9, -263.68], [1440.46, -260.83], [1438.18, -257.21], [1432.02, -258]], top: 8.63 },
      { ring: [[1432.02, -258], [1433.23, -257.84], [1433.08, -257.66], [1430.61, -257.92], [1418.41, -267.31], [1424.21, -272.4], [1435.78, -263.5]], top: 7.88 }
    ],
    roofs: [],
    outline: [[1435.78, -263.5], [1424.21, -272.4], [1418.41, -267.31], [1430.61, -257.92], [1433.08, -257.66], [1433.23, -257.84], [1438.18, -257.21], [1440.46, -260.83], [1435.9, -263.68]],
    cornice: { out: 0.25, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[1432.02, -258], [1438.18, -257.21]], s: 3.11, w: 1.4, colour: [0.2, 0.2, 0.21] },
      { on: [[1432.02, -258], [1438.18, -257.21]], s: 1.55, w: 2.51, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[1432.02, -258], [1438.18, -257.21]], s: 4.66, w: 2.51, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A small hay hut of 1900 alone in the meadow below the Duchliweg (36 m², ridge 37.2; batch 0 of 11/1757/1014). No
    // photograph shows it (Mapillary has no views of the Duchliweg, and the web search found none of its buildings): a
    // rubble foot under dark boards and a hay door are guessed.
    id: 'w126895380', name: 'the hut at Duchliweg 9.1',
    exclude: [{ x: 1438.3, z: -546.4, r: 3 }],
    floor: 30.09, storey: 2.85, base: 29.04, colour: C.barn, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 32.94, colour: C.barn },
    winUpTo: 32.94,
    parts: [
      { ring: [[1442.17, -544.58], [1440.06, -550.24], [1434.48, -548.16], [1436.59, -542.5]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1443.14, 36.07, -544.14, 1438.77, 37.17, -543.31, 1439.03, 37.17, -542.61],
        [1439.03, 37.17, -542.61, 1438.77, 37.17, -543.31, 1436.15, 35.81, -541.53],
        [1438.77, 37.17, -543.31, 1436.66, 37.17, -548.97, 1436.15, 35.81, -541.53],
        [1436.15, 35.81, -541.53, 1436.66, 37.17, -548.97, 1433.51, 35.81, -548.6],
        [1433.51, 35.81, -548.6, 1436.66, 37.17, -548.97, 1436.4, 37.17, -549.67],
        [1436.4, 37.17, -549.67, 1436.66, 37.17, -548.97, 1440.5, 36.07, -551.2],
        [1436.66, 37.17, -548.97, 1438.77, 37.17, -543.31, 1440.5, 36.07, -551.2],
        [1438.77, 37.17, -543.31, 1443.14, 36.07, -544.14, 1440.5, 36.07, -551.2]
      ]
    }],
    outline: [[1442.17, -544.58], [1440.06, -550.24], [1434.48, -548.16], [1436.59, -542.5]],
    doors: [
      { on: [[1434.48, -548.16], [1436.59, -542.5]], s: 3.02, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[1442.17, -544.58], [1440.06, -550.24]], s: 3.02, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A family house of 1978 at Mattawaldstrasse 28 (two storeys over a storey in the slope) in the wood under a saddle
    // roof (ridge 83.8; batch 2 of 11/1757/1016) and the higher volume at its east corner under its own roof (ridge 91.7;
    // batch 6). No photograph shows it (Mapillary's views of the Mattawaldstrasse end below it in the wood, and the web
    // search found other houses): white render, brown shutters, a top storey of larch and timber balconies are guessed.
    id: 'w127034374', name: 'the family house at Mattawaldstrasse 28',
    exclude: [{ x: 1460.4, z: -827.3, r: 3 }, { x: 1446, z: -831.1, r: 3 }],
    floor: 63.6, storey: 3.12, base: 62.55, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 76.08, colour: C.larch },
    parts: [
      { ring: [[1456.54, -827.08], [1460.17, -822.53], [1464.45, -826], [1462, -831.65], [1455.65, -828.85]], roof: 0 },
      { ring: [[1457.96, -828.24], [1456.99, -829.44], [1455.64, -828.85], [1454.61, -830.12], [1453.65, -830.25], [1452.04, -832.29], [1452.36, -832.53], [1450.94, -834.34], [1451.01, -835.19], [1448.29, -838.65], [1448.82, -839.4], [1446.04, -841.47], [1437.69, -834.72], [1440.87, -830.83], [1440.26, -830.3], [1446.9, -822.07], [1449.38, -824.04], [1449.27, -824.19], [1451.6, -826.09], [1452.52, -824.89], [1455.15, -826.97], [1457.13, -824.45], [1458.05, -825.19]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1463.39, 91.71, -831.09, 1462.54, 91.71, -830.4, 1465.69, 89.88, -825.8],
        [1462.54, 91.71, -830.4, 1457.3, 91.71, -826.14, 1465.69, 89.88, -825.8],
        [1465.69, 89.88, -825.8, 1457.3, 91.71, -826.14, 1460.62, 89.88, -821.69],
        [1460.62, 89.88, -821.69, 1457.3, 91.71, -826.14, 1457.12, 91.71, -825.99],
        [1457.12, 91.71, -825.99, 1457.3, 91.71, -826.14, 1456.36, 91.18, -826.93],
        [1456.36, 91.18, -826.93, 1457.3, 91.71, -826.14, 1456.54, 91.18, -827.08],
        [1456.54, 91.18, -827.08, 1457.3, 91.71, -826.14, 1457.96, 91.18, -828.24],
        [1457.3, 91.71, -826.14, 1462.54, 91.71, -830.4, 1457.96, 91.18, -828.24],
        [1457.96, 91.18, -828.24, 1462.54, 91.71, -830.4, 1456.99, 90.51, -829.44],
        [1455.65, 90.35, -828.85, 1456.99, 90.51, -829.44, 1455.04, 89.93, -829.59],
        [1455.04, 89.93, -829.59, 1456.99, 90.51, -829.44, 1456.79, 89.93, -831.01],
        [1456.99, 90.51, -829.44, 1462.54, 91.71, -830.4, 1456.79, 89.93, -831.01],
        [1456.79, 89.93, -831.01, 1462.54, 91.71, -830.4, 1462.57, 90.85, -832.98],
        [1462.54, 91.71, -830.4, 1463.39, 91.71, -831.09, 1462.57, 90.85, -832.98]
      ]
    }, {
      skin: 'roof',
      tris: [
        [1457.96, 80.45, -828.24, 1456.99, 81.01, -829.44, 1456.54, 80.45, -827.08],
        [1456.99, 81.01, -829.44, 1450.94, 83.76, -834.38, 1456.54, 80.45, -827.08],
        [1450.94, 83.76, -834.38, 1442.5, 83.76, -827.52, 1456.54, 80.45, -827.08],
        [1458.05, 79.58, -825.2, 1456.54, 80.45, -827.08, 1457.13, 79.58, -824.45],
        [1457.13, 79.58, -824.45, 1456.54, 80.45, -827.08, 1448.68, 79.58, -817.58],
        [1456.54, 80.45, -827.08, 1442.5, 83.76, -827.52, 1448.68, 79.58, -817.58],
        [1448.68, 79.58, -817.58, 1442.5, 83.76, -827.52, 1441.35, 83.76, -826.58],
        [1441.35, 83.76, -826.58, 1442.5, 83.76, -827.52, 1433.93, 79.58, -835.72],
        [1442.5, 83.76, -827.52, 1450.94, 83.76, -834.38, 1433.93, 79.58, -835.72],
        [1433.93, 79.58, -835.72, 1450.94, 83.76, -834.38, 1444.73, 79.58, -844.51],
        [1444.73, 79.58, -844.51, 1450.94, 83.76, -834.38, 1452.16, 83.76, -835.37],
        [1450.94, 83.76, -834.38, 1456.99, 81.01, -829.44, 1452.16, 83.76, -835.37]
      ]
    }],
    outline: [[1455.64, -828.85], [1454.61, -830.12], [1453.65, -830.25], [1452.04, -832.29], [1452.36, -832.53], [1450.94, -834.34], [1451.01, -835.19], [1448.29, -838.65], [1448.82, -839.4], [1446.04, -841.47], [1437.69, -834.72], [1440.87, -830.83], [1440.26, -830.3], [1446.9, -822.07], [1449.38, -824.04], [1449.27, -824.19], [1451.6, -826.09], [1452.52, -824.89], [1455.15, -826.97], [1457.13, -824.45], [1458.05, -825.19], [1460.17, -822.53], [1464.45, -826], [1462, -831.65]],
    balconies: [
      { on: [[1456.54, -827.08], [1460.17, -822.53]], s0: 2.5, s1: 5.25, floors: [79.2], depth: 1.3, rail: 'timber' },
      { on: [[1456.54, -827.08], [1460.17, -822.53]], s0: 0.5, s1: 5.25, floors: [82.32, 85.44], depth: 1.3, rail: 'timber' },
      { on: [[1456.54, -827.08], [1460.17, -822.53]], s0: 0.5, s1: 3.25, floors: [88.56], depth: 1.3, rail: 'timber' },
      { on: [[1460.17, -822.53], [1464.45, -826]], s0: 0.5, s1: 5, floors: [79.2, 82.32, 85.44], depth: 1.3, rail: 'timber' },
      { on: [[1437.69, -834.72], [1440.87, -830.83]], s0: 0.5, s1: 4.5, floors: [66.72, 69.84, 72.96, 76.08], depth: 1.3, rail: 'timber' },
      { on: [[1440.26, -830.3], [1446.9, -822.07]], s0: 0.5, s1: 10, floors: [69.84, 72.96, 76.08], depth: 1.3, rail: 'timber' },
      { on: [[1440.26, -830.3], [1446.9, -822.07]], s0: 0.5, s1: 9.25, floors: [79.2], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1448.82, -839.4], [1446.04, -841.47]], s: 1.73, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1460.63, -830, 92.61]]
  },
  {
    // The big barn of 1969 behind Duchliweg 15 (359 m²) under a low grey saddle roof (ridge 15.0; batch 4 of 11/1757/1013)
    // and the link to the house of flats at its west corner (batch 3, OpenStreetMap's w1528041316, in no other module:
    // built here with the barn). No photograph shows it (Mapillary has no views of the Duchliweg, and the web search found
    // none of its buildings): a rubble foot with a row of small windows, dark boards over it and hay doors are guessed.
    id: 'w126895451', name: 'the barn at Duchliweg 15.1',
    exclude: [{ x: 1458.3, z: -457, r: 3 }, { x: 1444.9, z: -465.7, r: 3 }],
    floor: 1.89, storey: 3.2, base: 0.84, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w1528041316'],
    timber: { from: 5.09, colour: C.barn },
    winUpTo: 5.09,
    parts: [
      { ring: [[1451.63, -469.61], [1472.54, -456.65], [1464.86, -444.24], [1443.94, -457.2]], roof: 0 },
      { ring: [[1446.94, -462.04], [1441.17, -465.61], [1443.31, -469.08], [1449.08, -465.5]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1470.99, 15, -453.19, 1470.56, 15, -453.45, 1465.02, 11.72, -443.56],
        [1470.56, 15, -453.45, 1449.64, 15, -466.4, 1465.02, 11.72, -443.56],
        [1465.02, 11.72, -443.56, 1449.64, 15, -466.4, 1443.25, 11.72, -457.04],
        [1443.25, 11.72, -457.04, 1449.64, 15, -466.4, 1449.22, 15, -466.67],
        [1449.22, 15, -466.67, 1449.64, 15, -466.4, 1451.46, 11.84, -470.3],
        [1449.64, 15, -466.4, 1470.56, 15, -453.45, 1451.46, 11.84, -470.3],
        [1451.46, 11.84, -470.3, 1470.56, 15, -453.45, 1473.23, 11.84, -456.82],
        [1470.56, 15, -453.45, 1470.99, 15, -453.19, 1473.23, 11.84, -456.82]
      ]
    }, {
      skin: 'slate',
      tris: [
        [1446.67, 13.73, -461.61, 1446.94, 13.62, -462.04, 1440.48, 13.73, -465.45],
        [1440.48, 13.73, -465.45, 1446.94, 13.62, -462.04, 1442.88, 12.68, -469.33],
        [1446.94, 13.62, -462.04, 1449.08, 12.68, -465.5, 1442.88, 12.68, -469.33],
        [1449.08, 12.68, -465.5, 1449.35, 12.57, -465.93, 1442.88, 12.68, -469.33],
        [1449.35, 12.57, -465.93, 1443.15, 12.57, -469.76, 1442.88, 12.68, -469.33]
      ]
    }],
    outline: [[1443.94, -457.2], [1464.86, -444.24], [1472.54, -456.65], [1451.63, -469.61], [1449.08, -465.5], [1443.31, -469.08], [1441.17, -465.61], [1446.94, -462.04]],
    doors: [
      { on: [[1443.94, -457.2], [1464.86, -444.24]], s: 12.3, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The big stable without an address in the register at the Duchliweg's end (about 1000 m²): a hall under one long roof
    // of solar panels (11.6 to 12.5; batch 0 of 11/1757/1012) over lower wings to the west and north (tops 8.6 and 8.7;
    // batch 3), its round silo at the west corner left as streamed. No photograph shows it (Mapillary has no views of the
    // Duchliweg, and the web search found none of its buildings): a concrete foot with a row of windows, dark boards over
    // it, a dark grey roof for the panels and wide doors are guessed.
    id: 'w155219041', name: 'the stable on the Duchliweg (w155219041)',
    exclude: [{ x: 1470, z: -355.9, r: 3 }, { x: 1477.7, z: -361.3, r: 3 }],
    floor: 2.3, storey: 2.98, base: 1.25, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 5.28, colour: C.barn },
    winUpTo: 5.28,
    parts: [
      { ring: [[1466.02, -378.06], [1469.48, -372.63], [1463.64, -368.92], [1478.75, -345.2], [1484.58, -348.92], [1485.31, -347.77], [1479.69, -344.19], [1482.86, -339.23], [1474.3, -333.78], [1454.56, -364.76], [1458.27, -367.12], [1455.55, -371.39]], roof: 0 },
      { ring: [[1461.57, -369.38], [1478.29, -343.13], [1493.88, -353.06], [1477.15, -379.3]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1469.48, 8.74, -372.63, 1466.02, 8.74, -378.06, 1468.63, 8.72, -372.1],
        [1468.63, 8.72, -372.1, 1466.02, 8.74, -378.06, 1463.64, 8.66, -368.92],
        [1484.58, 8.74, -348.92, 1483.74, 8.72, -348.38, 1485.31, 8.74, -347.77],
        [1485.31, 8.74, -347.77, 1483.74, 8.72, -348.38, 1479.69, 8.66, -344.19],
        [1483.74, 8.72, -348.38, 1478.75, 8.66, -345.2, 1479.69, 8.66, -344.19],
        [1482.86, 8.66, -339.23, 1479.69, 8.66, -344.19, 1474.3, 8.55, -333.78],
        [1479.69, 8.66, -344.19, 1478.75, 8.66, -345.2, 1474.3, 8.55, -333.78],
        [1474.3, 8.55, -333.78, 1478.75, 8.66, -345.2, 1454.56, 8.55, -364.76],
        [1454.56, 8.55, -364.76, 1478.75, 8.66, -345.2, 1458.27, 8.6, -367.12],
        [1478.75, 8.66, -345.2, 1463.64, 8.66, -368.92, 1458.27, 8.6, -367.12],
        [1458.27, 8.6, -367.12, 1463.64, 8.66, -368.92, 1455.55, 8.6, -371.39],
        [1463.64, 8.66, -368.92, 1466.02, 8.74, -378.06, 1455.55, 8.6, -371.39]
      ]
    }, {
      skin: 'slate',
      tris: [
        [1461.57, 11.61, -369.38, 1478.29, 11.61, -343.13, 1477.15, 12.5, -379.3],
        [1477.15, 12.5, -379.3, 1478.29, 11.61, -343.13, 1493.88, 12.5, -353.06]
      ]
    }],
    outline: [[1479.77, -344.07], [1493.88, -353.06], [1477.15, -379.3], [1468.67, -373.9], [1466.02, -378.06], [1455.55, -371.39], [1458.27, -367.12], [1454.56, -364.76], [1474.3, -333.78], [1482.86, -339.23]],
    doors: [
      { on: [[1482.86, -339.23], [1479.69, -344.19]], s: 2.94, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[1454.56, -364.76], [1474.3, -333.78]], s: 9.18, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[1454.56, -364.76], [1474.3, -333.78]], s: 27.55, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house at Mattawaldstrasse 30 (two storeys) in the wood under two saddle roofs (ridges 87.9 and 87.5; batches 5 and
    // 1 of 11/1757/1016). The survey's slab at its north end (batches 0 and 4) lies at the ground: taken out, nothing
    // drawn. No photograph shows it (Mapillary's views of the Mattawaldstrasse end below it in the wood, and the web
    // search found other houses): greige render, green shutters, a top storey of dark logs and a timber balcony are
    // guessed.
    id: 'w127034385', name: 'the house at Mattawaldstrasse 30',
    exclude: [{ x: 1472.2, z: -808.8, r: 3 }, { x: 1475.7, z: -818.7, r: 3 }, { x: 1474.7, z: -800.7, r: 3 }],
    floor: 73.64, storey: 2.9, base: 72.59, colour: C.greige, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 82.34, colour: C.logs },
    parts: [
      { ring: [[1479.46, -804.57], [1476.17, -802.78], [1475.42, -804.16], [1470.39, -801.44], [1464.93, -811.5], [1473.26, -816.01]], roof: 0 },
      { ring: [[1471.9, -815.28], [1468.71, -821.17], [1476.88, -825.62], [1482.66, -814.95], [1475.84, -811.25]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1468.2, 87.89, -805.48, 1476.53, 87.89, -809.99, 1473.66, 85.25, -817.37],
        [1473.66, 85.25, -817.37, 1476.53, 87.89, -809.99, 1477.4, 87.89, -810.46],
        [1477.4, 87.89, -810.46, 1476.53, 87.89, -809.99, 1480.82, 85.53, -804.16],
        [1475.76, 85.53, -801.43, 1480.82, 85.53, -804.16, 1475.02, 86.05, -802.8],
        [1480.82, 85.53, -804.16, 1476.53, 87.89, -809.99, 1475.02, 86.05, -802.8],
        [1476.53, 87.89, -809.99, 1468.2, 87.89, -805.48, 1475.02, 86.05, -802.8],
        [1475.02, 86.05, -802.8, 1468.2, 87.89, -805.48, 1469.99, 86.05, -800.08],
        [1469.99, 86.05, -800.08, 1468.2, 87.89, -805.48, 1467.32, 87.89, -805],
        [1467.32, 87.89, -805, 1468.2, 87.89, -805.48, 1463.58, 85.25, -811.91],
        [1468.2, 87.89, -805.48, 1473.66, 85.25, -817.37, 1463.58, 85.25, -811.91]
      ]
    }, {
      skin: 'roof',
      tris: [
        [1472.49, 87.52, -815.6, 1469.63, 87.52, -820.88, 1471.9, 87.11, -815.28],
        [1471.9, 87.11, -815.28, 1469.63, 87.52, -820.88, 1471.02, 86.5, -814.8],
        [1469.63, 87.52, -820.88, 1468.71, 87.11, -821.17, 1471.02, 86.5, -814.8],
        [1471.02, 86.5, -814.8, 1468.71, 87.11, -821.17, 1467.34, 86.5, -821.59],
        [1467.34, 86.5, -821.59, 1468.71, 87.11, -821.17, 1477.28, 86.5, -826.97],
        [1468.71, 87.11, -821.17, 1469.63, 87.52, -820.88, 1477.28, 86.5, -826.97],
        [1469.63, 87.52, -820.88, 1477.22, 87.52, -824.99, 1477.28, 86.5, -826.97],
        [1477.28, 86.5, -826.97, 1477.22, 87.52, -824.99, 1478.1, 87.52, -825.46],
        [1477.22, 87.52, -824.99, 1469.63, 87.52, -820.88, 1473.26, 87.52, -816.01],
        [1473.26, 87.52, -816.01, 1469.63, 87.52, -820.88, 1472.49, 87.52, -815.6],
        [1478.1, 87.52, -825.46, 1477.22, 87.52, -824.99, 1484.01, 87.52, -814.54],
        [1477.22, 87.52, -824.99, 1473.26, 87.52, -816.01, 1484.01, 87.52, -814.54],
        [1473.26, 87.52, -816.01, 1475.84, 87.52, -811.25, 1484.01, 87.52, -814.54],
        [1475.84, 87.52, -811.25, 1476.32, 87.52, -810.37, 1484.01, 87.52, -814.54]
      ]
    }],
    outline: [[1471.9, -815.28], [1464.93, -811.5], [1470.39, -801.44], [1475.42, -804.16], [1476.17, -802.78], [1479.46, -804.57], [1475.84, -811.25], [1482.66, -814.95], [1476.88, -825.62], [1468.71, -821.17]],
    balconies: [
      { on: [[1464.93, -811.5], [1470.39, -801.44]], s0: 0.5, s1: 10.75, floors: [76.54, 79.44, 82.34], depth: 1.3, rail: 'timber' },
      { on: [[1470.39, -801.44], [1475.42, -804.16]], s0: 0.5, s1: 5, floors: [79.44, 82.34], depth: 1.3, rail: 'timber' },
      { on: [[1475.84, -811.25], [1482.66, -814.95]], s0: 0.5, s1: 3.75, floors: [82.34], depth: 1.3, rail: 'timber' },
      { on: [[1468.71, -821.17], [1471.9, -815.28]], s0: 0.5, s1: 6, floors: [79.44, 82.34], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1473.26, -816.01], [1464.93, -811.5]], s: 4.74, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1474.3, -817.84, 88.42]]
  },
  {
    // The stable of 2004 at Duchliweg 17 (195 m²) under a low brown roof (top 9.8; batch 1 of 11/1757/1013), the round
    // silo in its notch left as the survey streams it. No photograph shows it (Mapillary has no views of the Duchliweg,
    // and the web search found none of its buildings): a concrete foot with a row of windows, larch boards over it, the
    // brown roof of the aerial photograph and a hay door are guessed.
    id: 'w314879662', name: 'the stable at Duchliweg 17',
    exclude: [{ x: 1497.8, z: -422.9, r: 3 }],
    floor: 2.29, storey: 2.82, base: 1.24, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 5.11, colour: C.larch },
    winUpTo: 5.11,
    parts: [
      { ring: [[1508.83, -421.41], [1509.21, -421.9], [1493.93, -433.67], [1486.33, -423.81], [1501.61, -412.04], [1502.19, -412.79], [1501.84, -413.09], [1501.1, -414.16], [1500.64, -415.38], [1500.5, -416.68], [1500.69, -417.97], [1501.19, -419.17], [1501.98, -420.2], [1503, -421.02], [1503.53, -421.25], [1503.04, -421.62], [1505.06, -424.27]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [1508.83, 8.36, -421.41, 1509.21, 8.29, -421.9, 1508.63, 8.36, -421.56],
        [1508.63, 8.36, -421.56, 1509.21, 8.29, -421.9, 1505.06, 8.36, -424.27],
        [1509.21, 8.29, -421.9, 1493.93, 8.29, -433.67, 1505.06, 8.36, -424.27],
        [1505.06, 8.36, -424.27, 1493.93, 8.29, -433.67, 1503.04, 8.76, -421.62],
        [1503.53, 8.76, -421.25, 1503.04, 8.76, -421.62, 1503, 8.82, -421.02],
        [1503, 8.82, -421.02, 1503.04, 8.76, -421.62, 1502.13, 8.95, -420.32],
        [1502.13, 8.95, -420.32, 1503.04, 8.76, -421.62, 1501.98, 8.97, -420.2],
        [1503.04, 8.76, -421.62, 1493.93, 8.29, -433.67, 1501.98, 8.97, -420.2],
        [1493.93, 8.29, -433.67, 1486.33, 9.77, -423.81, 1501.98, 8.97, -420.2],
        [1501.98, 8.97, -420.2, 1486.33, 9.77, -423.81, 1501.19, 9.13, -419.17],
        [1501.19, 9.13, -419.17, 1486.33, 9.77, -423.81, 1500.69, 9.28, -417.97],
        [1500.69, 9.28, -417.97, 1486.33, 9.77, -423.81, 1500.5, 9.41, -416.68],
        [1500.5, 9.41, -416.68, 1486.33, 9.77, -423.81, 1500.64, 9.52, -415.38],
        [1500.64, 9.52, -415.38, 1486.33, 9.77, -423.81, 1501.1, 9.61, -414.16],
        [1486.33, 9.77, -423.81, 1501.61, 9.77, -412.04, 1501.1, 9.61, -414.16],
        [1501.1, 9.61, -414.16, 1501.61, 9.77, -412.04, 1501.84, 9.65, -413.09],
        [1501.84, 9.65, -413.09, 1501.61, 9.77, -412.04, 1502, 9.65, -412.95],
        [1502, 9.65, -412.95, 1501.61, 9.77, -412.04, 1502.19, 9.66, -412.79]
      ]
    }],
    outline: [[1508.83, -421.41], [1509.21, -421.9], [1493.93, -433.67], [1486.33, -423.81], [1501.61, -412.04], [1502.19, -412.79], [1501.84, -413.09], [1501.1, -414.16], [1500.64, -415.38], [1500.5, -416.68], [1500.69, -417.97], [1501.19, -419.17], [1501.98, -420.2], [1503, -421.02], [1503.53, -421.25], [1503.04, -421.62], [1505.06, -424.27]],
    doors: [
      { on: [[1505.06, -424.27], [1508.63, -421.56]], s: 2.24, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[1509.21, -421.9], [1493.93, -433.67]], s: 9.64, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A holiday house of 1958 at Ischlagweg 3 (a storey and an attic) under two saddle roofs (ridges 95.8 and 96.7;
    // batches 1 and 0 of 11/1758/1014). No photograph shows it (Mapillary has no views of the Ischlag's tracks, and the
    // web search found none): a white ground floor under dark logs, green shutters and a timber balcony are guessed.
    id: 'w126895452', name: 'the holiday house at Ischlagweg 3',
    exclude: [{ x: 1603.4, z: -553.1, r: 3 }, { x: 1596.9, z: -558, r: 3 }],
    floor: 87.39, storey: 2.65, base: 86.34, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 92.69, colour: C.logs },
    parts: [
      { ring: [[1598.01, -553.5], [1602.8, -547.44], [1608.18, -551.71], [1602.71, -558.62], [1602.16, -558.19]], roof: 0 },
      { ring: [[1602.56, -557.76], [1597.1, -563.59], [1591.28, -558.14], [1596.74, -552.31]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1598.01, 94.88, -553.49, 1604.96, 95.84, -549.15, 1599.56, 95.62, -554.95],
        [1599.56, 95.62, -554.95, 1604.96, 95.84, -549.15, 1599.65, 95.84, -555.85],
        [1599.65, 95.84, -555.85, 1604.96, 95.84, -549.15, 1600.53, 95.62, -555.86],
        [1600.53, 95.62, -555.86, 1604.96, 95.84, -549.15, 1602.56, 94.74, -557.76],
        [1601.47, 94.78, -558.92, 1602.16, 94.76, -558.19, 1602.87, 94.22, -560.03],
        [1602.16, 94.76, -558.19, 1602.56, 94.74, -557.76, 1602.87, 94.22, -560.03],
        [1602.87, 94.22, -560.03, 1602.56, 94.74, -557.76, 1609.59, 94.22, -551.54],
        [1602.56, 94.74, -557.76, 1604.96, 95.84, -549.15, 1609.59, 94.22, -551.54],
        [1609.59, 94.22, -551.54, 1604.96, 95.84, -549.15, 1605.58, 95.84, -548.37],
        [1605.58, 95.84, -548.37, 1604.96, 95.84, -549.15, 1602.64, 94.53, -546.04],
        [1604.96, 95.84, -549.15, 1598.01, 94.88, -553.49, 1602.64, 94.53, -546.04],
        [1598.01, 94.88, -553.49, 1597.28, 94.53, -552.81, 1602.64, 94.53, -546.04]
      ]
    }, {
      skin: 'roof',
      tris: [
        [1602.01, 94.97, -555.87, 1600.11, 96.66, -560.38, 1600.53, 95.34, -555.86],
        [1600.53, 95.34, -555.86, 1600.11, 96.66, -560.38, 1599.65, 95.56, -555.85],
        [1600.11, 96.66, -560.38, 1594.29, 96.66, -554.93, 1599.65, 95.56, -555.85],
        [1599.65, 95.56, -555.85, 1594.29, 96.66, -554.93, 1599.56, 95.34, -554.95],
        [1599.56, 95.34, -554.95, 1594.29, 96.66, -554.93, 1599.41, 94.97, -553.44],
        [1599.41, 94.97, -553.44, 1594.29, 96.66, -554.93, 1596.7, 94.97, -550.89],
        [1596.7, 94.97, -550.89, 1594.29, 96.66, -554.93, 1593.56, 96.66, -554.24],
        [1593.56, 96.66, -554.24, 1594.29, 96.66, -554.93, 1589.87, 94.75, -558.18],
        [1594.29, 96.66, -554.93, 1600.11, 96.66, -560.38, 1589.87, 94.75, -558.18],
        [1589.87, 94.75, -558.18, 1600.11, 96.66, -560.38, 1597.15, 94.75, -565],
        [1597.15, 94.75, -565, 1600.11, 96.66, -560.38, 1600.84, 96.66, -561.06],
        [1600.84, 96.66, -561.06, 1600.11, 96.66, -560.38, 1603.97, 94.97, -557.71],
        [1600.11, 96.66, -560.38, 1602.01, 94.97, -555.87, 1603.97, 94.97, -557.71]
      ]
    }],
    outline: [[1602.16, -558.19], [1597.1, -563.59], [1591.28, -558.14], [1596.74, -552.31], [1598.01, -553.5], [1602.8, -547.44], [1608.18, -551.71], [1602.71, -558.62]],
    balconies: [
      { on: [[1598.01, -553.5], [1602.8, -547.44]], s0: 0.5, s1: 7, floors: [90.04], depth: 1.3, rail: 'timber' },
      { on: [[1602.8, -547.44], [1608.18, -551.71]], s0: 0.5, s1: 6.25, floors: [90.04], depth: 1.3, rail: 'timber' },
      { on: [[1602.8, -547.44], [1608.18, -551.71]], s0: 1, s1: 4.75, floors: [92.69], depth: 1.3, rail: 'timber' },
      { on: [[1591.28, -558.14], [1596.74, -552.31]], s0: 0.5, s1: 7.25, floors: [90.04, 92.69], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1602.56, -557.76], [1597.1, -563.59]], s: 3.99, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1596.72, -555.97, 97.56]]
  },
  {
    // The lower west wing of the house at In den Büelen 9 under its own saddle roof (ridge 57.5; batch 22 of 11/1759/1011,
    // 77 m²), drawn apart by OpenStreetMap. No photograph shows it (Mapillary has no street views of In den Büelen, and
    // the web search for the street found holiday flats whose house it does not show): the house's cream render and green
    // shutters, a garage door to the road are guessed.
    id: 'w1528045599', name: 'the wing at In den Büelen 9 (w1528045599)',
    exclude: [{ x: 1772.6, z: -282.3, r: 3 }],
    floor: 48.88, storey: 2.8, base: 47.83, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1777.81, -287.22], [1772.18, -289.27], [1767.86, -277.45], [1773.7, -275.32], [1775.17, -279.34]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1777.65, 56.54, -286.78, 1770.92, 57.46, -285.81, 1776.54, 57.46, -283.76],
        [1776.54, 57.46, -283.76, 1770.92, 57.46, -285.81, 1774.96, 56.1, -279.42],
        [1775.64, 56.1, -279.17, 1775.17, 56.1, -279.34, 1774, 54.7, -274.68],
        [1775.17, 56.1, -279.34, 1774.96, 56.1, -279.42, 1774, 54.7, -274.68],
        [1774, 54.7, -274.68, 1774.96, 56.1, -279.42, 1767.22, 54.7, -277.15],
        [1774.96, 56.1, -279.42, 1770.92, 57.46, -285.81, 1767.22, 54.7, -277.15],
        [1767.22, 54.7, -277.15, 1770.92, 57.46, -285.81, 1770.45, 57.46, -285.99],
        [1770.45, 57.46, -285.99, 1770.92, 57.46, -285.81, 1771.88, 56.26, -289.91],
        [1770.92, 57.46, -285.81, 1777.65, 56.54, -286.78, 1771.88, 56.26, -289.91],
        [1777.65, 56.54, -286.78, 1777.81, 56.4, -287.22, 1771.88, 56.26, -289.91],
        [1777.81, 56.4, -287.22, 1777.98, 56.26, -287.69, 1771.88, 56.26, -289.91]
      ]
    }],
    outline: [[1777.81, -287.22], [1772.18, -289.27], [1767.86, -277.45], [1773.7, -275.32], [1775.17, -279.34]],
    doors: [
      { on: [[1777.81, -287.22], [1772.18, -289.27]], s: 3, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true }
    ]
  },
  {
    // A house of 1971 at In den Büelen 9 (two storeys over a storey in the slope) under two saddle roofs (ridges 64.9 and
    // 62.3; batches 9 and 20 of 11/1759/1011). No photograph shows it (Mapillary has no street views of In den Büelen, and
    // the web search for the street found holiday flats whose house it does not show): cream render, green shutters, a top
    // storey of dark logs and timber balconies to the sun are guessed.
    id: 'w155219052', name: 'the house at In den Büelen 9',
    exclude: [{ x: 1778.3, z: -282.1, r: 3 }, { x: 1785.6, z: -287.4, r: 3 }],
    floor: 50.37, storey: 2.96, base: 49.32, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 59.25, colour: C.logs },
    parts: [
      { ring: [[1782.02, -280.97], [1780.69, -277.33], [1774.96, -279.42], [1777.65, -286.78]], roof: 0 },
      { ring: [[1777.65, -286.78], [1781.2, -296.53], [1786.71, -292.03], [1788.21, -291.48], [1786.93, -287.72], [1793.04, -285.49], [1790.29, -277.95], [1779.81, -281.78]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1774, 60.9, -278.97, 1778.48, 62.31, -278.13, 1775.33, 60.91, -282.61],
        [1778.48, 62.31, -278.13, 1779.55, 62.31, -281.07, 1775.33, 60.91, -282.61],
        [1777.9, 61.14, -287.48, 1777.2, 60.91, -287.74, 1777.65, 61.14, -286.78],
        [1777.2, 60.91, -287.74, 1775.33, 60.91, -282.61, 1777.65, 61.14, -286.78],
        [1781.16, 62.31, -285.5, 1777.65, 61.14, -286.78, 1779.81, 62.31, -281.78],
        [1777.65, 61.14, -286.78, 1775.33, 60.91, -282.61, 1779.81, 62.31, -281.78],
        [1775.33, 60.91, -282.61, 1779.55, 62.31, -281.07, 1779.81, 62.31, -281.78],
        [1779.81, 62.31, -281.78, 1779.55, 62.31, -281.07, 1782.02, 61.3, -280.97],
        [1779.55, 62.31, -281.07, 1778.48, 62.31, -278.13, 1782.02, 61.3, -280.97],
        [1782.72, 60.98, -280.71, 1782.02, 61.3, -280.97, 1781.13, 60.98, -276.37],
        [1782.02, 61.3, -280.97, 1778.48, 62.31, -278.13, 1781.13, 60.98, -276.37],
        [1781.13, 60.98, -276.37, 1778.48, 62.31, -278.13, 1778.22, 62.31, -277.43],
        [1778.48, 62.31, -278.13, 1774, 60.9, -278.97, 1778.22, 62.31, -277.43]
      ]
    }, {
      skin: 'roof',
      tris: [
        [1779.55, 63.94, -281.07, 1782.46, 64.91, -280.01, 1779.81, 63.94, -281.78],
        [1782.46, 64.91, -280.01, 1782.72, 64.91, -280.72, 1779.81, 63.94, -281.78],
        [1779.81, 63.94, -281.78, 1782.72, 64.91, -280.72, 1781.16, 63.94, -285.5],
        [1782.72, 64.91, -280.72, 1786.83, 64.91, -291.98, 1781.16, 63.94, -285.5],
        [1777.65, 62.78, -286.78, 1781.16, 63.94, -285.5, 1777.9, 62.78, -287.48],
        [1781.16, 63.94, -285.5, 1786.83, 64.91, -291.98, 1777.9, 62.78, -287.48],
        [1777.2, 62.54, -287.74, 1777.9, 62.78, -287.48, 1780.86, 62.54, -297.78],
        [1777.9, 62.78, -287.48, 1786.83, 64.91, -291.98, 1780.86, 62.54, -297.78],
        [1780.86, 62.54, -297.78, 1786.83, 64.91, -291.98, 1787.09, 64.91, -292.69],
        [1787.09, 64.91, -292.69, 1786.83, 64.91, -291.98, 1789.15, 64.27, -291.93],
        [1789.15, 64.27, -291.93, 1786.83, 64.91, -291.98, 1787.88, 64.25, -288.17],
        [1786.83, 64.91, -291.98, 1782.72, 64.91, -280.72, 1787.88, 64.25, -288.17],
        [1794, 62.36, -285.94, 1787.88, 64.25, -288.17, 1790.74, 62.36, -276.99],
        [1787.88, 64.25, -288.17, 1782.72, 64.91, -280.72, 1790.74, 62.36, -276.99],
        [1782.72, 64.91, -280.72, 1782.46, 64.91, -280.01, 1790.74, 62.36, -276.99]
      ]
    }],
    outline: [[1782.02, -280.97], [1790.29, -277.95], [1793.04, -285.49], [1786.93, -287.72], [1788.21, -291.48], [1786.71, -292.03], [1781.2, -296.53], [1774.96, -279.42], [1780.69, -277.33]],
    balconies: [
      { on: [[1774.96, -279.42], [1780.69, -277.33]], s0: 0.5, s1: 5.5, floors: [53.33, 56.29], depth: 1.3, rail: 'timber' },
      { on: [[1774.96, -279.42], [1780.69, -277.33]], s0: 2, s1: 5, floors: [59.25], depth: 1.3, rail: 'timber' },
      { on: [[1779.81, -281.78], [1790.29, -277.95]], s0: 2.5, s1: 5.25, floors: [53.33], depth: 1.3, rail: 'timber' },
      { on: [[1779.81, -281.78], [1790.29, -277.95]], s0: 2.5, s1: 10.5, floors: [56.29, 59.25], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1786.71, -292.03], [1781.2, -296.53]], s: 3.56, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1784.93, -284.14, 65.81]]
  },
  {
    // The annex at In den Büelen 7 (three storeys) against the old house's west end under its own saddle roof (ridge 63.0;
    // batch 14 of 11/1759/1011). No photograph shows it (Mapillary has no street views of In den Büelen, and the web
    // search for the street found holiday flats whose house it does not show): white render, green shutters, larch on its
    // top storey and a timber balcony are guessed.
    id: 'w1528045598', name: 'the annex at In den Büelen 7',
    exclude: [{ x: 1805.3, z: -268.8, r: 3 }],
    floor: 50.07, storey: 2.77, base: 49.02, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 58.38, colour: C.larch },
    parts: [
      { ring: [[1810.96, -271.28], [1803.02, -273.97], [1800.47, -266.43], [1808.65, -263.66]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1803.59, 62.97, -264.32, 1803.91, 62.97, -265.27, 1799.2, 61.2, -265.81],
        [1803.91, 62.97, -265.27, 1806.46, 62.97, -272.8, 1799.2, 61.2, -265.81],
        [1799.2, 61.2, -265.81, 1806.46, 62.97, -272.8, 1802.4, 61.2, -275.24],
        [1802.4, 61.2, -275.24, 1806.46, 62.97, -272.8, 1806.78, 62.97, -273.75],
        [1811.28, 61.57, -272.23, 1806.78, 62.97, -273.75, 1810.96, 61.57, -271.28],
        [1806.78, 62.97, -273.75, 1806.46, 62.97, -272.8, 1810.96, 61.57, -271.28],
        [1810.96, 61.57, -271.28, 1806.46, 62.97, -272.8, 1808.41, 61.57, -263.75],
        [1806.46, 62.97, -272.8, 1803.91, 62.97, -265.27, 1808.41, 61.57, -263.75],
        [1803.91, 62.97, -265.27, 1803.59, 62.97, -264.32, 1808.41, 61.57, -263.75],
        [1809.6, 61.2, -263.34, 1808.65, 61.5, -263.66, 1809.28, 61.2, -262.4],
        [1808.65, 61.5, -263.66, 1808.41, 61.57, -263.75, 1809.28, 61.2, -262.4],
        [1808.41, 61.57, -263.75, 1803.59, 62.97, -264.32, 1809.28, 61.2, -262.4]
      ]
    }],
    outline: [[1810.96, -271.28], [1803.02, -273.97], [1800.47, -266.43], [1808.65, -263.66]],
    balconies: [
      { on: [[1800.47, -266.43], [1808.65, -263.66]], s0: 0.5, s1: 8, floors: [52.84, 55.61, 58.38], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1810.96, -271.28], [1803.02, -273.97]], s: 4.19, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1805.56, -267.33, 63.87]]
  },
  {
    // A house of flats of 1965 at In den Büelen 12 (two storeys over a storey in the slope) under the red tiled saddle
    // roof the aerial photograph shows (ridge 69.3; batch 21 of 11/1759/1011) and a flat-roofed annex along its north (top
    // 63.9; batch 5). The survey's slab west of it (batches 0 and 7) lies under today's ground: taken out, nothing drawn.
    // No photograph shows it (Mapillary has no street views of In den Büelen, and the web search for the street found
    // holiday flats whose house it does not show): white render, brown shutters, larch on its top storey and timber
    // balconies to the sun are guessed.
    id: 'w155219053', name: 'the house of flats at In den Büelen 12',
    exclude: [{ x: 1810.7, z: -295.5, r: 3 }, { x: 1810.4, z: -292.7, r: 3 }, { x: 1800.5, z: -297.8, r: 3 }],
    floor: 55.71, storey: 3.13, base: 54.66, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 61.97, colour: C.larch },
    parts: [
      { ring: [[1820.93, -295.65], [1801.99, -302.07], [1800.44, -297.48], [1803.92, -296.3], [1802.69, -292.34], [1813.39, -288.72], [1814.18, -291.17], [1818.87, -289.58]], roof: 0 },
      { ring: [[1803.92, -296.3], [1802.69, -292.34], [1813.39, -288.72], [1814.18, -291.17], [1818.87, -289.58], [1820.01, -292.93], [1821.2, -292.52], [1819, -286.03], [1803.18, -291.39], [1799.58, -295.11], [1800.44, -297.48]], top: 63.9, railing: [0.13, 0.068, 0.036] }
    ],
    roofs: [{
      skin: 'tiles',
      tris: [
        [1814.03, 66.84, -287.45, 1807.52, 69.29, -290.71, 1807.19, 69.29, -289.76],
        [1807.19, 69.29, -289.76, 1807.52, 69.29, -290.71, 1801.44, 66.67, -291.71],
        [1801.44, 66.67, -291.71, 1807.52, 69.29, -290.71, 1802.68, 66.63, -295.66],
        [1807.52, 69.29, -290.71, 1810.4, 69.29, -299.22, 1802.68, 66.63, -295.66],
        [1799.17, 65.03, -296.85, 1802.68, 66.63, -295.66, 1801.36, 65.03, -303.33],
        [1802.68, 66.63, -295.66, 1810.4, 69.29, -299.22, 1801.36, 65.03, -303.33],
        [1801.36, 65.03, -303.33, 1810.4, 69.29, -299.22, 1810.72, 69.29, -300.17],
        [1810.72, 69.29, -300.17, 1810.4, 69.29, -299.22, 1822.2, 65.18, -296.28],
        [1819.5, 65.18, -288.31, 1822.2, 65.18, -296.28, 1814.82, 66.86, -289.89],
        [1822.2, 65.18, -296.28, 1810.4, 69.29, -299.22, 1814.82, 66.86, -289.89],
        [1810.4, 69.29, -299.22, 1807.52, 69.29, -290.71, 1814.82, 66.86, -289.89],
        [1807.52, 69.29, -290.71, 1814.03, 66.84, -287.45, 1814.82, 66.86, -289.89]
      ]
    }],
    outline: [[1820.93, -295.65], [1801.99, -302.07], [1800.44, -297.48], [1799.58, -295.11], [1803.18, -291.39], [1819, -286.03], [1821.2, -292.52], [1820.01, -292.93]],
    doors: [
      { on: [[1803.18, -291.39], [1819, -286.03]], s: 8.35, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1809.28, -293.11, 70.19]]
  },
  {
    // Haus Flurina at In den Büelen 11 (a storey and an attic over one in the slope) under two saddle roofs (ridges 71.9
    // and 74.3; batches 3 and 5 of 11/1759/1012). No photograph shows it (Mapillary has no street views of In den Büelen,
    // and the web search for its name found other houses called Flurina): white render, green shutters, a top storey of
    // dark logs and a timber balcony are guessed.
    id: 'w155219066', name: 'Haus Flurina (In den Büelen 11)',
    exclude: [{ x: 1811.6, z: -326.2, r: 3 }, { x: 1817.5, z: -325.6, r: 3 }],
    floor: 60.85, storey: 2.86, base: 59.8, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 66.57, colour: C.logs },
    parts: [
      { ring: [[1813.84, -320.54], [1806.48, -322.91], [1809.32, -331.7], [1816.68, -329.32]], roof: 0 },
      { ring: [[1814.51, -322.61], [1820.21, -320.77], [1822.25, -327.07], [1816.55, -328.91]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1810.08, 71.94, -321.75, 1813.4, 71, -326.41, 1812.92, 71.94, -330.54],
        [1808.68, 69.26, -332.96, 1812.92, 71.94, -330.54, 1813.23, 71.94, -331.49],
        [1817.5, 69.26, -328.6, 1817.94, 69.26, -329.97, 1817.23, 69.41, -328.69],
        [1817.23, 69.41, -328.69, 1817.94, 69.26, -329.97, 1816.3, 69.8, -328.13],
        [1817.94, 69.26, -329.97, 1813.23, 71.94, -331.49, 1816.3, 69.8, -328.13],
        [1813.23, 71.94, -331.49, 1812.92, 71.94, -330.54, 1816.3, 69.8, -328.13],
        [1816.3, 69.8, -328.13, 1812.92, 71.94, -330.54, 1814.43, 70.58, -327.03],
        [1812.92, 71.94, -330.54, 1813.4, 71, -326.41, 1814.43, 70.58, -327.03],
        [1813.4, 71, -326.41, 1810.08, 71.94, -321.75, 1813.88, 70.58, -325.32],
        [1813.88, 70.58, -325.32, 1810.08, 71.94, -321.75, 1814.75, 69.8, -323.37],
        [1814.75, 69.8, -323.37, 1810.08, 71.94, -321.75, 1815.19, 69.42, -322.39],
        [1815.46, 69.26, -322.3, 1815.19, 69.42, -322.39, 1814.48, 69.26, -319.28],
        [1815.19, 69.42, -322.39, 1810.08, 71.94, -321.75, 1814.48, 69.26, -319.28],
        [1814.48, 69.26, -319.28, 1810.08, 71.94, -321.75, 1809.77, 71.94, -320.8],
        [1809.77, 71.94, -320.8, 1810.08, 71.94, -321.75, 1805.22, 69.26, -322.27],
        [1810.08, 71.94, -321.75, 1812.92, 71.94, -330.54, 1805.22, 69.26, -322.27],
        [1812.92, 71.94, -330.54, 1808.68, 69.26, -332.96, 1805.22, 69.26, -322.27]
      ]
    }, {
      skin: 'roof',
      tris: [
        [1813.4, 74.32, -326.41, 1821.22, 74.32, -323.88, 1814.43, 73.89, -327.03],
        [1811.79, 72.52, -330.9, 1813.23, 72.52, -330.44, 1811.79, 72.49, -330.98],
        [1813.23, 72.52, -330.44, 1816.68, 72.52, -329.32, 1811.79, 72.49, -330.98],
        [1811.79, 72.49, -330.98, 1816.68, 72.52, -329.32, 1822.88, 72.5, -327.39],
        [1816.68, 72.52, -329.32, 1816.63, 72.6, -329.17, 1822.88, 72.5, -327.39],
        [1816.63, 72.6, -329.17, 1816.55, 72.73, -328.91, 1822.88, 72.5, -327.39],
        [1816.55, 72.73, -328.91, 1816.3, 73.12, -328.13, 1822.88, 72.5, -327.39],
        [1816.3, 73.12, -328.13, 1814.43, 73.89, -327.03, 1822.88, 72.5, -327.39],
        [1814.43, 73.89, -327.03, 1821.22, 74.32, -323.88, 1822.88, 72.5, -327.39],
        [1822.88, 72.5, -327.39, 1821.22, 74.32, -323.88, 1821.69, 74.32, -323.73],
        [1821.69, 74.32, -323.73, 1821.22, 74.32, -323.88, 1820.53, 72.5, -320.14],
        [1814.35, 72.49, -322.14, 1820.53, 72.5, -320.14, 1814.51, 72.73, -322.61],
        [1814.51, 72.73, -322.61, 1820.53, 72.5, -320.14, 1814.75, 73.12, -323.37],
        [1814.75, 73.12, -323.37, 1820.53, 72.5, -320.14, 1813.88, 73.89, -325.32],
        [1820.53, 72.5, -320.14, 1821.22, 74.32, -323.88, 1813.88, 73.89, -325.32],
        [1821.22, 74.32, -323.88, 1813.4, 74.32, -326.41, 1813.88, 73.89, -325.32]
      ]
    }],
    outline: [[1816.68, -329.32], [1809.32, -331.7], [1806.48, -322.91], [1813.84, -320.54], [1814.51, -322.61], [1820.21, -320.77], [1822.25, -327.07], [1816.55, -328.91]],
    balconies: [
      { on: [[1806.48, -322.91], [1813.84, -320.54]], s0: 0.5, s1: 5.25, floors: [63.71], depth: 1.3, rail: 'timber' },
      { on: [[1806.48, -322.91], [1813.84, -320.54]], s0: 0.5, s1: 7, floors: [66.57], depth: 1.3, rail: 'timber' },
      { on: [[1814.51, -322.61], [1820.21, -320.77]], s0: 0.5, s1: 5.25, floors: [66.57, 69.43], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1814.51, -322.61], [1820.21, -320.77]], s: 2.99, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1811.16, -328.03, 72.84]]
  },
  {
    // An old house of flats of 1900 at In den Büelen 7 (three storeys) under a saddle roof (ridge 64.4; batch 10 of
    // 11/1759/1011) and a lower wing to the east (batch 3). No photograph shows it (Mapillary has no street views of In
    // den Büelen, and the web search for the street found holiday flats whose house it does not show): a Walser house is
    // guessed: a white ground floor under storeys of dark logs, green shutters, carved balconies. The wing's batch holds
    // the small shed OpenStreetMap draws beside it (w1528045597, in no other module): its walls are the wing's.
    id: 'w155219049', name: 'the house of flats at In den Büelen 7',
    exclude: [{ x: 1815.4, z: -266.2, r: 3 }, { x: 1821.4, z: -264, r: 3 }],
    floor: 50.79, storey: 2.65, base: 49.74, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1528045597'],
    timber: { from: 58.74, colour: C.logs },
    parts: [
      { ring: [[1810.4, -271.47], [1810.73, -272.44], [1822.85, -268.34], [1819.97, -259.83], [1808.41, -263.75]], roof: 0 },
      { ring: [[1816.98, -260.56], [1817.06, -260.81], [1819.97, -259.83], [1822.85, -268.34], [1819.95, -269.32], [1820.04, -269.59], [1825.71, -267.67], [1824.08, -262.87], [1825.14, -262.5], [1823.71, -258.28]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1808.41, 62.24, -263.75, 1813.94, 64.43, -261.87, 1810.96, 62.24, -271.28],
        [1813.94, 64.43, -261.87, 1816.82, 64.43, -270.38, 1810.96, 62.24, -271.28],
        [1809.45, 61.64, -271.79, 1810.4, 62.02, -271.47, 1810.1, 61.64, -273.71],
        [1810.4, 62.02, -271.47, 1810.96, 62.24, -271.28, 1810.1, 61.64, -273.71],
        [1810.1, 61.64, -273.71, 1810.96, 62.24, -271.28, 1817.14, 64.43, -271.33],
        [1810.96, 62.24, -271.28, 1816.82, 64.43, -270.38, 1817.14, 64.43, -271.33],
        [1817.14, 64.43, -271.33, 1816.82, 64.43, -270.38, 1824.12, 61.23, -268.96],
        [1824.12, 61.23, -268.96, 1816.82, 64.43, -270.38, 1820.6, 61.23, -258.56],
        [1816.82, 64.43, -270.38, 1813.94, 64.43, -261.87, 1820.6, 61.23, -258.56],
        [1820.6, 61.23, -258.56, 1813.94, 64.43, -261.87, 1813.61, 64.43, -260.92],
        [1813.94, 64.43, -261.87, 1808.41, 62.24, -263.75, 1813.61, 64.43, -260.92],
        [1813.61, 64.43, -260.92, 1808.41, 62.24, -263.75, 1806.57, 61.64, -263.31],
        [1808.41, 62.24, -263.75, 1806.9, 61.64, -264.26, 1806.57, 61.64, -263.31]
      ]
    }, {
      skin: 'roof',
      tris: [
        [1817.06, 61.53, -260.81, 1816.98, 61.53, -260.56, 1817.3, 61.49, -260.73],
        [1817.3, 61.49, -260.73, 1816.98, 61.53, -260.56, 1819.97, 61.12, -259.83],
        [1819.95, 61.53, -269.32, 1820.18, 61.5, -269.24, 1820.04, 61.53, -269.59],
        [1820.18, 61.5, -269.24, 1822.85, 61.12, -268.34, 1820.04, 61.53, -269.59],
        [1820.04, 61.53, -269.59, 1822.85, 61.12, -268.34, 1825.71, 60.73, -267.67],
        [1825.71, 60.73, -267.67, 1822.85, 61.12, -268.34, 1824.08, 60.73, -262.87],
        [1822.85, 61.12, -268.34, 1819.97, 61.12, -259.83, 1824.08, 60.73, -262.87],
        [1825.14, 60.58, -262.5, 1824.08, 60.73, -262.87, 1823.71, 60.58, -258.28],
        [1824.08, 60.73, -262.87, 1819.97, 61.12, -259.83, 1823.71, 60.58, -258.28],
        [1819.97, 61.12, -259.83, 1816.98, 61.53, -260.56, 1823.71, 60.58, -258.28]
      ]
    }],
    outline: [[1808.41, -263.75], [1817.06, -260.82], [1816.98, -260.56], [1823.71, -258.28], [1825.14, -262.5], [1824.08, -262.87], [1825.71, -267.67], [1820.04, -269.59], [1819.95, -269.32], [1810.73, -272.44], [1810.4, -271.47]],
    balconies: [
      { on: [[1808.41, -263.75], [1819.97, -259.83]], s0: 0.5, s1: 11.5, floors: [53.44, 56.09, 58.74], depth: 1.1, rail: 'carved' },
      { on: [[1808.41, -263.75], [1819.97, -259.83]], s0: 4.5, s1: 7, floors: [61.39], depth: 1.1, rail: 'carved' },
      { on: [[1816.98, -260.56], [1823.71, -258.28]], s0: 0.5, s1: 6.5, floors: [53.44, 56.09], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[1825.71, -267.67], [1820.04, -269.59]], s: 2.99, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1815.05, -267.98, 65.33]]
  },
  {
    // A family house of 1999 at In den Büelen 12a (two storeys over a storey in the slope) under a dark saddle roof (ridge
    // 69.1; batch 17 of 11/1759/1011). No photograph shows it (Mapillary has no street views of In den Büelen, and the web
    // search for the street found holiday flats whose house it does not show): broken white render, dark frames, a top
    // storey of larch and larch balconies are guessed.
    id: 'w1302888514', name: 'the family house at In den Büelen 12a',
    exclude: [{ x: 1832.5, z: -285.7, r: 3 }],
    floor: 55.17, storey: 2.69, base: 54.12, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 63.24, colour: C.freshLarch },
    parts: [
      { ring: [[1829.83, -295.25], [1824.74, -279.47], [1835.17, -276.11], [1840.26, -291.89]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1835.17, 66.29, -276.11, 1840.26, 66.29, -291.89, 1829.96, 69.11, -277.79],
        [1840.26, 66.29, -291.89, 1835.04, 69.11, -293.57, 1829.96, 69.11, -277.79],
        [1829.96, 69.11, -277.79, 1835.04, 69.11, -293.57, 1824.74, 66.29, -279.47],
        [1835.04, 69.11, -293.57, 1829.83, 66.29, -295.25, 1824.74, 66.29, -279.47]
      ]
    }],
    outline: [[1829.83, -295.25], [1824.74, -279.47], [1835.17, -276.11], [1840.26, -291.89]],
    balconies: [
      { on: [[1824.74, -279.47], [1835.17, -276.11]], s0: 0.5, s1: 10.25, floors: [57.86, 60.55, 63.24], depth: 1.5, rail: 'timberLight' },
      { on: [[1824.74, -279.47], [1835.17, -276.11]], s0: 4.25, s1: 6.75, floors: [65.93], depth: 1.5, rail: 'timberLight' }
    ],
    doors: [
      { on: [[1840.26, -291.89], [1829.83, -295.25]], s: 5.48, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1832.59, -283.04, 70.01]]
  },
  {
    // A house at In den Büelen 13 (two storeys) under a saddle roof (ridge 79.2; batch 7 of 11/1759/1012) and a
    // flat-roofed garage at its east end (top 76.2; batch 2). No photograph shows it (Mapillary has no street views of In
    // den Büelen, and the web search for the street found holiday flats whose house it does not show): cream render, brown
    // shutters, a top storey of dark logs, a timber balcony and a garage door are guessed.
    id: 'w155219057', name: 'the house at In den Büelen 13',
    exclude: [{ x: 1830.6, z: -343.4, r: 3 }, { x: 1837, z: -343.6, r: 3 }],
    floor: 68.75, storey: 2.67, base: 67.7, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 74.09, colour: C.logs },
    parts: [
      { ring: [[1824.56, -340.45], [1832.04, -336.88], [1836.55, -346.35], [1829.07, -349.92]], roof: 0 },
      { ring: [[1833.87, -340.73], [1837.02, -339.24], [1840.12, -345.76], [1835.55, -347.94], [1835.12, -347.03], [1836.55, -346.35]], top: 76.15 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1828.38, 79.17, -338.63, 1832.89, 79.17, -348.09, 1828.6, 76.68, -351.25],
        [1828.6, 76.68, -351.25, 1832.89, 79.17, -348.09, 1833.32, 79.17, -349],
        [1833.32, 79.17, -349, 1832.89, 79.17, -348.09, 1837.89, 76.62, -346.82],
        [1837.89, 76.62, -346.82, 1832.89, 79.17, -348.09, 1832.51, 76.62, -335.55],
        [1832.89, 79.17, -348.09, 1828.38, 79.17, -338.63, 1832.51, 76.62, -335.55],
        [1832.51, 76.62, -335.55, 1828.38, 79.17, -338.63, 1827.95, 79.17, -337.72],
        [1827.95, 79.17, -337.72, 1828.38, 79.17, -338.63, 1823.23, 76.68, -339.98],
        [1828.38, 79.17, -338.63, 1828.6, 76.68, -351.25, 1823.23, 76.68, -339.98]
      ]
    }],
    outline: [[1824.56, -340.45], [1832.04, -336.88], [1833.87, -340.73], [1837.02, -339.24], [1840.12, -345.76], [1835.55, -347.94], [1835.12, -347.03], [1829.07, -349.92]],
    balconies: [
      { on: [[1824.56, -340.45], [1832.04, -336.88]], s0: 0.5, s1: 7.75, floors: [71.42, 74.09], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1829.07, -349.92], [1824.56, -340.45]], s: 5.24, w: 1.1, colour: [0.22, 0.11, 0.05] },
      { on: [[1833.87, -340.73], [1837.02, -339.24]], s: 1.74, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true }
    ],
    chimneys: [[1830.63, -345.44, 80.07]]
  },
  {
    // A house of 1968 at In den Büelen 8 (two storeys) under a saddle roof (ridge 65.9; batch 11 of 11/1759/1011). No
    // photograph shows it (Mapillary has no street views of In den Büelen, and the web search for the street found holiday
    // flats whose house it does not show): pale yellow render, brown shutters, larch on its top storey and a timber
    // balcony are guessed.
    id: 'w155219045', name: 'the house at In den Büelen 8',
    exclude: [{ x: 1852, z: -278.2, r: 3 }],
    floor: 55.13, storey: 2.65, base: 54.08, colour: C.paleYellow, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 60.43, colour: C.larch },
    parts: [
      { ring: [[1855.26, -272.15], [1858.31, -280.62], [1848.69, -284.08], [1845.64, -275.62]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1850.14, 65.94, -272.94, 1850.48, 65.94, -273.88, 1844.36, 63.4, -275.02],
        [1844.36, 63.4, -275.02, 1850.48, 65.94, -273.88, 1848.09, 63.4, -285.36],
        [1850.48, 65.94, -273.88, 1853.53, 65.94, -282.34, 1848.09, 63.4, -285.36],
        [1848.09, 63.4, -285.36, 1853.53, 65.94, -282.34, 1853.87, 65.94, -283.28],
        [1853.87, 65.94, -283.28, 1853.53, 65.94, -282.34, 1859.59, 62.8, -281.22],
        [1853.53, 65.94, -282.34, 1850.48, 65.94, -273.88, 1859.59, 62.8, -281.22],
        [1859.59, 62.8, -281.22, 1850.48, 65.94, -273.88, 1855.87, 62.8, -270.87],
        [1850.48, 65.94, -273.88, 1850.14, 65.94, -272.94, 1855.87, 62.8, -270.87]
      ]
    }],
    outline: [[1855.26, -272.15], [1858.31, -280.62], [1848.69, -284.08], [1845.64, -275.62]],
    balconies: [
      { on: [[1845.64, -275.62], [1855.26, -272.15]], s0: 0.5, s1: 9.5, floors: [57.78, 60.43], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1845.64, -275.62], [1855.26, -272.15]], s: 5.11, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1852.29, -276.25, 66.84]]
  },
  {
    // A house at In den Büelen 15 (two storeys) under a saddle roof (ridge 74.5; batch 1 of 11/1759/1011). No photograph
    // shows it (Mapillary has no street views of In den Büelen, and the web search for the street found holiday flats
    // whose house it does not show): white render, green shutters, a top storey of dark logs and a timber balcony are
    // guessed.
    id: 'w155219065', name: 'the house at In den Büelen 15',
    exclude: [{ x: 1853.3, z: -303.5, r: 3 }],
    floor: 63.43, storey: 2.98, base: 62.38, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 69.39, colour: C.logs },
    parts: [
      { ring: [[1860.29, -307.28], [1854.28, -294.98], [1846.42, -298.82], [1852.27, -310.81]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1849.61, 74.16, -297.26, 1850.39, 74.49, -296.99, 1855.96, 74.49, -308.42],
        [1855.96, 74.49, -308.42, 1850.39, 74.49, -296.99, 1851.07, 74.19, -296.54],
        [1850.39, 74.49, -296.99, 1849.61, 74.16, -297.26, 1851.07, 74.19, -296.54],
        [1851.07, 74.19, -296.54, 1849.61, 74.16, -297.26, 1854.51, 72.71, -294.31],
        [1854.51, 72.71, -294.31, 1849.61, 74.16, -297.26, 1845.75, 72.53, -298.59],
        [1852.65, 72.53, -312.72, 1845.75, 72.53, -298.59, 1852.09, 72.66, -310.86],
        [1852.56, 72.85, -310.72, 1852.27, 72.73, -310.81, 1852.33, 72.88, -310.07],
        [1852.27, 72.73, -310.81, 1852.09, 72.66, -310.86, 1852.33, 72.88, -310.07],
        [1852.09, 72.66, -310.86, 1845.75, 72.53, -298.59, 1852.33, 72.88, -310.07],
        [1845.75, 72.53, -298.59, 1849.61, 74.16, -297.26, 1852.33, 72.88, -310.07],
        [1852.33, 72.88, -310.07, 1849.61, 74.16, -297.26, 1853.49, 73.38, -309.67],
        [1849.61, 74.16, -297.26, 1855.96, 74.49, -308.42, 1853.49, 73.38, -309.67],
        [1853.49, 73.38, -309.67, 1855.96, 74.49, -308.42, 1855.76, 74.34, -308.87],
        [1855.76, 74.34, -308.87, 1855.96, 74.49, -308.42, 1856.6, 74.31, -308.58],
        [1856.6, 74.31, -308.58, 1855.96, 74.49, -308.42, 1860.29, 72.89, -307.28],
        [1855.96, 74.49, -308.42, 1851.07, 74.19, -296.54, 1860.29, 72.89, -307.28],
        [1851.07, 74.19, -296.54, 1854.51, 72.71, -294.31, 1860.29, 72.89, -307.28],
        [1860.29, 72.89, -307.28, 1854.51, 72.71, -294.31, 1860.76, 72.71, -307.12]
      ]
    }],
    outline: [[1860.29, -307.28], [1854.28, -294.98], [1846.42, -298.82], [1852.27, -310.81]],
    balconies: [
      { on: [[1846.42, -298.82], [1854.28, -294.98]], s0: 0.5, s1: 8, floors: [66.41, 69.39], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1846.42, -298.82], [1854.28, -294.98]], s: 4.37, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1853.15, -300.6, 75.39]]
  },
  {
    // An old house of 1900 at In den Büelen 17 (two storeys) under a saddle roof (ridge 79.6; batch 19 of 11/1759/1011)
    // and a lower wing at its west end (batch 8). No photograph shows it (Mapillary has no street views of In den Büelen,
    // and the web search for the street found holiday flats whose house it does not show): a Walser house is guessed: a
    // white ground floor under dark logs, brown shutters, a carved balcony.
    id: 'w1528045591', name: 'the house at In den Büelen 17',
    exclude: [{ x: 1861.4, z: -312.4, r: 3 }, { x: 1858, z: -315.4, r: 3 }],
    floor: 65.64, storey: 3.1, base: 64.59, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 71.84, colour: C.logs },
    parts: [
      { ring: [[1855.75, -319.83], [1870.46, -314.67], [1867.04, -304.91], [1852.33, -310.07]], roof: 0 },
      { ring: [[1857.52, -318.78], [1854.71, -319.62], [1852.09, -310.86], [1854.36, -310.18]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1866.72, 79.64, -315.98, 1861.4, 78.12, -313.09, 1863.3, 79.64, -306.23],
        [1855.72, 76.77, -307.83, 1862.97, 79.64, -305.28, 1855.96, 76.78, -308.42],
        [1862.97, 79.64, -305.28, 1863.3, 79.64, -306.23, 1855.96, 76.78, -308.42],
        [1863.3, 79.64, -306.23, 1861.4, 78.12, -313.09, 1855.96, 76.78, -308.42],
        [1861.4, 78.12, -313.09, 1854.35, 75.99, -310.18, 1855.96, 76.78, -308.42],
        [1855.96, 76.78, -308.42, 1854.35, 75.99, -310.18, 1854.67, 76.35, -308.19],
        [1854.35, 75.99, -310.18, 1852.56, 75.29, -310.72, 1854.67, 76.35, -308.19],
        [1854.67, 76.35, -308.19, 1852.56, 75.29, -310.72, 1851.06, 74.92, -309.46],
        [1852.56, 75.29, -310.72, 1852.09, 75.11, -310.86, 1851.06, 74.92, -309.46],
        [1852.09, 75.11, -310.86, 1854.71, 74.95, -319.62, 1851.06, 74.92, -309.46],
        [1851.06, 74.92, -309.46, 1854.71, 74.95, -319.62, 1855.14, 74.92, -321.1],
        [1854.71, 74.95, -319.62, 1855.59, 75.29, -319.36, 1855.14, 74.92, -321.1],
        [1855.59, 75.29, -319.36, 1857.52, 76.05, -318.78, 1855.14, 74.92, -321.1],
        [1855.14, 74.92, -321.1, 1857.52, 76.05, -318.78, 1867.05, 79.64, -316.93],
        [1857.52, 76.05, -318.78, 1861.4, 78.12, -313.09, 1867.05, 79.64, -316.93],
        [1861.4, 78.12, -313.09, 1866.72, 79.64, -315.98, 1867.05, 79.64, -316.93],
        [1867.05, 79.64, -316.93, 1866.72, 79.64, -315.98, 1871.74, 77.43, -315.28],
        [1866.72, 79.64, -315.98, 1863.3, 79.64, -306.23, 1871.74, 77.43, -315.28],
        [1871.74, 77.43, -315.28, 1863.3, 79.64, -306.23, 1867.66, 77.43, -303.64],
        [1863.3, 79.64, -306.23, 1862.97, 79.64, -305.28, 1867.66, 77.43, -303.64]
      ]
    }, {
      skin: 'roof',
      tris: [
        [1857.14, 76.11, -319.34, 1853.47, 78.38, -315.46, 1857.52, 76.31, -318.78],
        [1857.52, 76.31, -318.78, 1853.47, 78.38, -315.46, 1861.4, 78.38, -313.09],
        [1861.4, 78.38, -313.09, 1853.47, 78.38, -315.46, 1854.35, 76.26, -310.18],
        [1853.49, 75.93, -309.67, 1853.28, 75.94, -309.74, 1853.1, 75.82, -309.51],
        [1853.1, 75.82, -309.51, 1853.28, 75.94, -309.74, 1850.85, 75.82, -310.19],
        [1853.28, 75.94, -309.74, 1854.35, 76.26, -310.18, 1850.85, 75.82, -310.19],
        [1854.35, 76.26, -310.18, 1853.47, 78.38, -315.46, 1850.85, 75.82, -310.19],
        [1850.85, 75.82, -310.19, 1853.47, 78.38, -315.46, 1852.51, 78.38, -315.75],
        [1852.51, 78.38, -315.75, 1853.47, 78.38, -315.46, 1854.04, 75.84, -320.87],
        [1853.47, 78.38, -315.46, 1857.14, 76.11, -319.34, 1854.04, 75.84, -320.87],
        [1854.04, 75.84, -320.87, 1857.14, 76.11, -319.34, 1865.29, 75.84, -317.5],
        [1865.29, 75.84, -317.5, 1857.14, 76.11, -319.34, 1865.01, 76.3, -316.58]
      ]
    }],
    outline: [[1852.33, -310.07], [1867.04, -304.91], [1870.46, -314.67], [1855.75, -319.83], [1855.58, -319.36], [1854.71, -319.62], [1852.09, -310.86], [1852.56, -310.72]],
    balconies: [
      { on: [[1852.33, -310.07], [1867.04, -304.91]], s0: 0.5, s1: 15, floors: [68.74, 71.84], depth: 1.1, rail: 'carved' },
      { on: [[1852.33, -310.07], [1867.04, -304.91]], s0: 5.75, s1: 15, floors: [74.94], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[1852.33, -310.07], [1867.04, -304.91]], s: 7.79, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1865.25, -309.06, 80.54]]
  },
  {
    // A house at In den Büelen 38 (two storeys), the highest of the street, under a saddle roof (ridge 94.5; batch 6 of
    // 11/1759/1012). No photograph shows it (Mapillary has no street views of In den Büelen, and the web search for the
    // street found holiday flats whose house it does not show): greige render, green shutters, larch on its top storey and
    // a timber balcony are guessed.
    id: 'w155219063', name: 'the house at In den Büelen 38',
    exclude: [{ x: 1865.6, z: -378.1, r: 3 }],
    floor: 83.98, storey: 3.3, base: 82.93, colour: C.greige, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 87.28, colour: C.larch },
    parts: [
      { ring: [[1871.87, -374.98], [1872.86, -376.73], [1869.94, -378.36], [1870.24, -378.88], [1861.88, -383.58], [1858.31, -377.23], [1866.85, -372.44], [1869.18, -376.49]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1871.6, 92.1, -379.27, 1866.4, 94.51, -382.19, 1871.31, 92.1, -378.75],
        [1866.4, 94.51, -382.19, 1865.91, 94.51, -381.32, 1871.31, 92.1, -378.75],
        [1872.25, 90.76, -373.62, 1874.22, 90.76, -377.11, 1869.55, 92.01, -375.14],
        [1874.22, 90.76, -377.11, 1871.31, 92.1, -378.75, 1869.55, 92.01, -375.14],
        [1871.31, 92.1, -378.75, 1865.91, 94.51, -381.32, 1869.55, 92.01, -375.14],
        [1865.91, 94.51, -381.32, 1862.34, 94.51, -374.97, 1869.55, 92.01, -375.14],
        [1869.55, 92.01, -375.14, 1862.34, 94.51, -374.97, 1867.23, 92.02, -371.08],
        [1867.23, 92.02, -371.08, 1862.34, 94.51, -374.97, 1861.85, 94.51, -374.1],
        [1861.85, 94.51, -374.1, 1862.34, 94.51, -374.97, 1856.95, 92.24, -376.85],
        [1862.34, 94.51, -374.97, 1865.91, 94.51, -381.32, 1856.95, 92.24, -376.85],
        [1856.95, 92.24, -376.85, 1865.91, 94.51, -381.32, 1861.5, 92.24, -384.94],
        [1865.91, 94.51, -381.32, 1866.4, 94.51, -382.19, 1861.5, 92.24, -384.94]
      ]
    }],
    outline: [[1871.87, -374.98], [1872.86, -376.73], [1869.94, -378.36], [1870.24, -378.88], [1861.88, -383.58], [1858.31, -377.23], [1866.85, -372.44], [1869.18, -376.49]],
    balconies: [
      { on: [[1858.31, -377.23], [1866.85, -372.44]], s0: 0.5, s1: 9.25, floors: [87.28], depth: 1.3, rail: 'timber' },
      { on: [[1858.31, -377.23], [1866.85, -372.44]], s0: 1, s1: 8.25, floors: [90.58], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1866.85, -372.44], [1869.18, -376.49]], s: 2.34, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1864.02, -379.8, 95.41]]
  },
  {
    // A house at In den Büelen 21 (three storeys on the slope) under saddle roofs (ridge 87.4; batch 1 of 11/1759/1012)
    // and a flat-roofed garage below it without an OpenStreetMap footprint (top 77.8; batch 12 of 11/1759/1011). No
    // photograph shows it (Mapillary has no street views of In den Büelen, and the web search for the street found holiday
    // flats whose house it does not show): broken white render, brown shutters, a top storey of dark logs, timber
    // balconies and the garage's door are guessed.
    id: 'w155219040', name: 'the house at In den Büelen 21',
    exclude: [{ x: 1889.2, z: -319.1, r: 3 }, { x: 1893.3, z: -328.5, r: 3 }],
    floor: 72.56, storey: 2.94, base: 71.51, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 81.38, colour: C.logs },
    parts: [
      { ring: [[1886.08, -317.06], [1887.48, -321.07], [1892.23, -319.32], [1890.86, -315.4]], top: 77.82 },
      { ring: [[1885.7, -323.92], [1890.75, -337.66], [1891.69, -336.99], [1891.82, -337.37], [1898.22, -334.2], [1897.89, -333.29], [1898, -333.25], [1896.69, -329.99], [1901, -328.41], [1898.31, -321.11], [1894.63, -322.46], [1893.26, -318.95], [1887.46, -321.08], [1888.28, -322.97]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1896.69, 86.01, -329.99, 1897.63, 85.59, -329.65, 1898, 85.96, -333.25],
        [1897.63, 85.59, -329.65, 1899.46, 85.59, -334.7, 1898, 85.96, -333.25],
        [1897.89, 86.01, -333.29, 1898, 85.96, -333.25, 1898.22, 86.01, -334.2],
        [1898, 85.96, -333.25, 1899.46, 85.59, -334.7, 1898.22, 86.01, -334.2],
        [1898.22, 86.01, -334.2, 1899.46, 85.59, -334.7, 1897.9, 86.16, -334.36],
        [1899.46, 85.59, -334.7, 1897.21, 86.65, -335.82, 1897.9, 86.16, -334.36],
        [1897.21, 86.65, -335.82, 1896.86, 86.65, -334.87, 1897.9, 86.16, -334.36],
        [1897.9, 86.16, -334.36, 1896.86, 86.65, -334.87, 1896.82, 86.65, -334.75],
        [1896.82, 86.65, -334.75, 1896.86, 86.65, -334.87, 1896.32, 86.47, -334.94],
        [1896.86, 86.65, -334.87, 1897.21, 86.65, -335.82, 1896.32, 86.47, -334.94],
        [1896.32, 86.47, -334.94, 1897.21, 86.65, -335.82, 1895.37, 86.08, -335.61],
        [1897.21, 86.65, -335.82, 1891.27, 84.36, -338.76, 1895.37, 86.08, -335.61],
        [1895.37, 86.08, -335.61, 1891.27, 84.36, -338.76, 1891.82, 84.71, -337.37],
        [1891.69, 84.71, -336.99, 1891.82, 84.71, -337.37, 1890.84, 84.36, -337.59],
        [1891.82, 84.71, -337.37, 1891.27, 84.36, -338.76, 1890.84, 84.36, -337.59],
        [1890.94, 87.42, -318.74, 1891.29, 87.42, -319.67, 1886.13, 85.53, -320.51],
        [1886.13, 85.53, -320.51, 1891.29, 87.42, -319.67, 1886.94, 85.57, -322.4],
        [1890.26, 84.58, -339.22, 1884.41, 84.58, -323.33, 1895.37, 86.81, -335.61],
        [1884.41, 84.58, -323.33, 1886.94, 85.57, -322.4, 1895.37, 86.81, -335.61],
        [1895.37, 86.81, -335.61, 1886.94, 85.57, -322.4, 1896.32, 87.22, -334.94],
        [1896.32, 87.22, -334.94, 1886.94, 85.57, -322.4, 1896.84, 87.42, -334.75],
        [1886.94, 85.57, -322.4, 1891.29, 87.42, -319.67, 1896.84, 87.42, -334.75],
        [1899.32, 86.23, -333.84, 1897.9, 86.91, -334.36, 1898, 86.28, -330.58],
        [1897.9, 86.91, -334.36, 1896.84, 87.42, -334.75, 1898, 86.28, -330.58],
        [1896.84, 87.42, -334.75, 1891.29, 87.42, -319.67, 1898, 86.28, -330.58],
        [1898.91, 84.22, -319.82, 1902.28, 84.23, -329, 1895.2, 86, -321.19],
        [1902.28, 84.23, -329, 1898, 86.28, -330.58, 1895.2, 86, -321.19],
        [1898, 86.28, -330.58, 1891.29, 87.42, -319.67, 1895.2, 86, -321.19],
        [1895.2, 86, -321.19, 1891.29, 87.42, -319.67, 1893.83, 86.03, -317.67],
        [1891.29, 87.42, -319.67, 1890.94, 87.42, -318.74, 1893.83, 86.03, -317.67]
      ]
    }],
    steps: [
      [1896.84, 87.42, -334.75, 1896.82, 86.65, -334.75, 1896.32, 87.22, -334.94],
      [1896.82, 86.65, -334.75, 1896.32, 86.47, -334.94, 1896.32, 87.22, -334.94],
      [1896.32, 87.22, -334.94, 1896.32, 86.47, -334.94, 1895.37, 86.81, -335.61],
      [1896.32, 86.47, -334.94, 1895.37, 86.08, -335.61, 1895.37, 86.81, -335.61],
      [1897.9, 86.16, -334.36, 1896.82, 86.65, -334.75, 1897.9, 86.91, -334.36],
      [1896.82, 86.65, -334.75, 1896.84, 87.42, -334.75, 1897.9, 86.91, -334.36]
    ],
    outline: [[1888.28, -322.97], [1887.46, -321.08], [1887.48, -321.07], [1886.08, -317.06], [1890.86, -315.4], [1892.23, -319.32], [1893.26, -318.95], [1894.63, -322.46], [1898.31, -321.11], [1901, -328.41], [1896.69, -329.99], [1898, -333.25], [1897.89, -333.29], [1898.22, -334.2], [1891.82, -337.37], [1891.69, -336.99], [1890.75, -337.66], [1885.7, -323.92]],
    doors: [
      { on: [[1890.86, -315.4], [1892.23, -319.32]], s: 2.08, w: 1.1, colour: [0.22, 0.11, 0.05] },
      { on: [[1890.86, -315.4], [1892.23, -319.32]], s: 2.08, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true }
    ],
    chimneys: [[1893.85, -324.03, 88.32]]
  },
  {
    // A house at In den Büelen 14 (two storeys) under two saddle roofs (ridge 76.9; batches 6 and 18 of 11/1759/1011), its
    // east half drawn apart by OpenStreetMap (w1528045594). No photograph shows it (Mapillary has no street views of In
    // den Büelen, and the web search for the street found holiday flats whose house it does not show): white render, brown
    // shutters, larch on its top storey and timber balconies are guessed.
    id: 'w155219044', name: 'the house at In den Büelen 14',
    exclude: [{ x: 1899.5, z: -286.3, r: 3 }, { x: 1892.2, z: -281.4, r: 3 }],
    floor: 64.31, storey: 3.22, base: 63.26, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1528045594'],
    timber: { from: 70.75, colour: C.larch },
    parts: [
      { ring: [[1892.24, -287.01], [1893.01, -288.7], [1895.31, -287.66], [1896.41, -290.34], [1906.38, -285.81], [1905.08, -282.95], [1899.68, -285.4], [1898.12, -281.96]], roof: 0 },
      { ring: [[1898.86, -284.01], [1897.95, -281.56], [1896.67, -282.14], [1893.38, -274.73], [1885.5, -278.31], [1889.93, -288.06]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1905.33, 72.99, -282.29, 1907.04, 72.99, -286.06, 1899.93, 75.65, -284.74],
        [1907.04, 72.99, -286.06, 1899.19, 76.87, -289.63, 1899.93, 75.65, -284.74],
        [1899.19, 76.87, -289.63, 1898.98, 76.87, -289.18, 1899.93, 75.65, -284.74],
        [1896.67, 76.5, -282.14, 1896.65, 76.5, -282.08, 1897.95, 75.87, -281.56],
        [1896.65, 76.5, -282.08, 1898.37, 75.65, -281.3, 1897.95, 75.87, -281.56],
        [1897.95, 75.87, -281.56, 1898.37, 75.65, -281.3, 1898.1, 75.89, -281.97],
        [1898.1, 75.89, -281.97, 1898.37, 75.65, -281.3, 1898.86, 75.96, -284.01],
        [1898.37, 75.65, -281.3, 1899.93, 75.65, -284.74, 1898.86, 75.96, -284.01],
        [1898.86, 75.96, -284.01, 1899.93, 75.65, -284.74, 1897.16, 76.8, -284.78],
        [1899.93, 75.65, -284.74, 1898.98, 76.87, -289.18, 1897.16, 76.8, -284.78],
        [1896.46, 76.77, -283.11, 1896.12, 76.87, -282.87, 1896.28, 76.77, -282.7],
        [1896.11, 76.77, -282.33, 1896.28, 76.77, -282.7, 1895.92, 76.87, -282.42],
        [1896.28, 76.77, -282.7, 1896.12, 76.87, -282.87, 1895.92, 76.87, -282.42],
        [1896.12, 76.87, -282.87, 1896.46, 76.77, -283.11, 1897.02, 76.86, -284.84],
        [1896.46, 76.77, -283.11, 1897.16, 76.8, -284.78, 1897.02, 76.86, -284.84],
        [1897.16, 76.8, -284.78, 1898.98, 76.87, -289.18, 1897.02, 76.86, -284.84],
        [1891.79, 74.21, -287.22, 1892.24, 74.44, -287.01, 1892.76, 74.21, -289.36],
        [1892.76, 74.21, -289.36, 1892.24, 74.44, -287.01, 1895.04, 75.37, -288.33],
        [1892.24, 74.44, -287.01, 1897.02, 76.86, -284.84, 1895.04, 75.37, -288.33],
        [1897.02, 76.86, -284.84, 1898.98, 76.87, -289.18, 1895.04, 75.37, -288.33],
        [1895.04, 75.37, -288.33, 1898.98, 76.87, -289.18, 1896.14, 75.32, -291.01],
        [1898.98, 76.87, -289.18, 1899.19, 76.87, -289.63, 1896.14, 75.32, -291.01]
      ]
    }, {
      skin: 'roof',
      tris: [
        [1897.33, 75.32, -285.53, 1893.83, 76.87, -286.29, 1897.02, 75.32, -284.84],
        [1897.02, 75.32, -284.84, 1893.83, 76.87, -286.29, 1896.12, 75.32, -282.87],
        [1896.32, 75.23, -282.78, 1896.12, 75.32, -282.87, 1896.28, 75.23, -282.7],
        [1896.28, 75.23, -282.7, 1896.12, 75.32, -282.87, 1896.13, 75.23, -282.37],
        [1896.12, 75.32, -282.87, 1893.83, 76.87, -286.29, 1896.11, 75.23, -282.33],
        [1893.83, 76.87, -286.29, 1889.41, 76.87, -276.54, 1896.11, 75.23, -282.33],
        [1897.46, 75.26, -285.47, 1897.26, 75.25, -285.01, 1899.8, 74.12, -284.4],
        [1897.26, 75.25, -285.01, 1897.16, 75.25, -284.78, 1899.8, 74.12, -284.4],
        [1897.16, 75.25, -284.78, 1896.46, 75.23, -283.11, 1899.8, 74.12, -284.4],
        [1898.37, 73.99, -280.54, 1899.8, 74.12, -284.4, 1897.05, 74.63, -281.14],
        [1899.8, 74.12, -284.4, 1896.46, 75.23, -283.11, 1897.05, 74.63, -281.14],
        [1896.46, 75.23, -283.11, 1896.28, 75.23, -282.7, 1897.05, 74.63, -281.14],
        [1896.28, 75.23, -282.7, 1896.11, 75.23, -282.33, 1897.05, 74.63, -281.14],
        [1896.11, 75.23, -282.33, 1889.41, 76.87, -276.54, 1897.05, 74.63, -281.14],
        [1897.05, 74.63, -281.14, 1889.41, 76.87, -276.54, 1893.76, 74.6, -273.74],
        [1893.76, 74.6, -273.74, 1889.41, 76.87, -276.54, 1889.09, 76.87, -275.85],
        [1889.09, 76.87, -275.85, 1889.41, 76.87, -276.54, 1884.51, 74.59, -277.94],
        [1889.41, 76.87, -276.54, 1893.83, 76.87, -286.29, 1884.51, 74.59, -277.94],
        [1884.51, 74.59, -277.94, 1893.83, 76.87, -286.29, 1889.55, 74.59, -289.05],
        [1889.55, 74.59, -289.05, 1893.83, 76.87, -286.29, 1894.14, 76.87, -286.97],
        [1893.83, 76.87, -286.29, 1897.33, 75.32, -285.53, 1894.14, 76.87, -286.97]
      ]
    }],
    steps: [
      [1896.12, 76.86, -282.87, 1896.12, 76.87, -282.87, 1897.02, 76.86, -284.84]
    ],
    outline: [[1889.93, -288.06], [1885.5, -278.31], [1893.38, -274.73], [1896.67, -282.14], [1897.95, -281.56], [1898.1, -281.97], [1898.12, -281.96], [1899.68, -285.4], [1905.08, -282.95], [1906.38, -285.81], [1896.41, -290.34], [1895.31, -287.66], [1893.01, -288.7], [1892.24, -287.01]],
    balconies: [
      { on: [[1899.68, -285.4], [1905.08, -282.95]], s0: 0.5, s1: 5.25, floors: [70.75], depth: 1.3, rail: 'timber' },
      { on: [[1885.5, -278.31], [1893.38, -274.73]], s0: 0.5, s1: 8, floors: [67.53, 70.75], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1906.38, -285.81], [1896.41, -290.34]], s: 5.48, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1897.23, -287.48, 77.77]]
  },
  {
    // A flat-roofed building of 1976 at In den Büelen 30b (top 85.8; batch 4 of 11/1759/1012) and a garage below it on the
    // road without an OpenStreetMap footprint (top 84.4; batch 10). No photograph shows it (Mapillary has no street views
    // of In den Büelen, and the web search for the street found holiday flats whose house it does not show): white render,
    // garage doors and a window row are guessed.
    id: 'w314878889', name: 'the garage at In den Büelen 30b',
    exclude: [{ x: 1886.8, z: -356.3, r: 3 }, { x: 1896, z: -348.8, r: 3 }],
    floor: 79.65, storey: 2.91, base: 78.6, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: 82.56,
    parts: [
      { ring: [[1884.71, -359.75], [1890.7, -357.32], [1888.84, -352.75], [1882.86, -355.18]], top: 84.37 },
      { ring: [[1889.71, -348.68], [1897.6, -342.41], [1899.08, -344.27], [1891.18, -350.53]], roof: 0 },
      { ring: [[1899.01, -344.32], [1902.33, -348.61], [1894, -355.05], [1890.39, -350.39], [1890.81, -350.07], [1891.18, -350.53]], top: 85.76 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1889.71, 86.35, -348.68, 1897.6, 86.35, -342.41, 1891.18, 86.09, -350.53],
        [1891.18, 86.09, -350.53, 1897.6, 86.35, -342.41, 1899.08, 86.09, -344.27]
      ]
    }],
    outline: [[1899.01, -344.32], [1902.33, -348.61], [1894, -355.05], [1890.39, -350.39], [1890.81, -350.07], [1889.71, -348.68], [1897.6, -342.41], [1899.08, -344.27]],
    more: [{ id: 'w314878889', ring: [[1882.86, -355.18], [1888.84, -352.75], [1890.7, -357.32], [1884.71, -359.75]] }],
    cornice: { out: 0.2, thick: 0.25, colour: [0.55, 0.55, 0.52] },
    doors: [
      { on: [[1899.01, -344.32], [1902.33, -348.61]], s: 1.36, w: 2.11, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[1899.01, -344.32], [1902.33, -348.61]], s: 4.07, w: 2.11, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A house at In den Büelen 30 (two storeys over one in the slope): a flat-roofed block (top 91.7; batch 9 of
    // 11/1759/1012) beside a volume under a saddle roof (ridge 91.9; batch 8). No photograph shows it (Mapillary has no
    // street views of In den Büelen, and the web search for the street found holiday flats whose house it does not show):
    // broken white render, larch on its top storey, dark frames and glass balconies are guessed.
    id: 'w314878899', name: 'the house at In den Büelen 30',
    exclude: [{ x: 1909.4, z: -362.4, r: 3 }, { x: 1903.6, z: -357, r: 3 }],
    floor: 80.59, storey: 2.7, base: 79.54, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 88.69, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[1908.65, -356.99], [1913.84, -354.86], [1917.21, -363.05], [1912.77, -364.88], [1913.36, -366.31], [1904.58, -369.93], [1901.52, -362.48], [1903.75, -361.56], [1904.15, -362.54], [1907.48, -361.17], [1906.52, -358.83], [1908.94, -357.71]], top: 91.68, railing: [0.2, 0.21, 0.22] },
      { ring: [[1901.65, -362.42], [1898.44, -354.64], [1906.67, -351.25], [1908.99, -356.86]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1902.16, 91.94, -353.1, 1905.77, 91.94, -361.87, 1903.75, 91.08, -361.56],
        [1903.75, 91.08, -361.56, 1905.77, 91.94, -361.87, 1904.15, 91.08, -362.54],
        [1904.15, 91.08, -362.54, 1905.77, 91.94, -361.87, 1904.21, 91.08, -362.66],
        [1904.34, 91.08, -363, 1904.21, 91.08, -362.66, 1905.96, 91.94, -362.33],
        [1904.21, 91.08, -362.66, 1905.77, 91.94, -361.87, 1905.96, 91.94, -362.33],
        [1907.67, 91.08, -361.63, 1905.96, 91.94, -362.33, 1907.48, 91.08, -361.17],
        [1905.96, 91.94, -362.33, 1905.77, 91.94, -361.87, 1907.48, 91.08, -361.17],
        [1907.48, 91.08, -361.17, 1905.77, 91.94, -361.87, 1906.52, 91.08, -358.83],
        [1905.77, 91.94, -361.87, 1902.16, 91.94, -353.1, 1906.52, 91.08, -358.83],
        [1908.94, 89.83, -357.71, 1906.52, 91.08, -358.83, 1908.71, 89.83, -357.13],
        [1908.71, 89.83, -357.13, 1906.52, 91.08, -358.83, 1908.65, 89.83, -356.99],
        [1906.52, 91.08, -358.83, 1902.16, 91.94, -353.1, 1908.65, 89.83, -356.99],
        [1909.45, 89.42, -356.67, 1908.98, 89.66, -356.86, 1906.95, 89.42, -350.59],
        [1908.98, 89.66, -356.86, 1908.65, 89.83, -356.99, 1906.95, 89.42, -350.59],
        [1908.65, 89.83, -356.99, 1902.16, 91.94, -353.1, 1906.95, 89.42, -350.59],
        [1906.95, 89.42, -350.59, 1902.16, 91.94, -353.1, 1901.97, 91.94, -352.64],
        [1901.97, 91.94, -352.64, 1902.16, 91.94, -353.1, 1897.79, 89.71, -354.36],
        [1902.16, 91.94, -353.1, 1903.75, 91.08, -361.56, 1897.79, 89.71, -354.36],
        [1903.75, 91.08, -361.56, 1901.65, 89.95, -362.42, 1897.79, 89.71, -354.36],
        [1901.65, 89.95, -362.42, 1901.52, 89.88, -362.48, 1897.79, 89.71, -354.36],
        [1897.79, 89.71, -354.36, 1901.52, 89.88, -362.48, 1901.49, 89.71, -363.35],
        [1901.49, 89.71, -363.35, 1901.52, 89.88, -362.48, 1901.82, 89.88, -363.21]
      ]
    }],
    steps: [
      [1904.15, 91.08, -362.54, 1905.77, 91.94, -361.87, 1907.48, 91.08, -361.17]
    ],
    outline: [[1908.99, -356.85], [1913.84, -354.86], [1917.21, -363.05], [1912.77, -364.88], [1913.36, -366.31], [1904.58, -369.93], [1901.52, -362.48], [1903.75, -361.56], [1904.15, -362.54], [1907.48, -361.17], [1906.52, -358.83], [1908.94, -357.71], [1908.69, -357.09], [1901.65, -362.42], [1898.44, -354.64], [1906.67, -351.25]],
    balconies: [
      { on: [[1908.65, -356.99], [1913.84, -354.86]], s0: 2.75, s1: 5, floors: [83.29], depth: 1.6, rail: 'glass' },
      { on: [[1908.65, -356.99], [1913.84, -354.86]], s0: 0.5, s1: 5, floors: [85.99, 88.69], depth: 1.6, rail: 'glass' },
      { on: [[1898.44, -354.64], [1906.67, -351.25]], s0: 3, s1: 8.25, floors: [83.29], depth: 1.6, rail: 'glass' },
      { on: [[1898.44, -354.64], [1906.67, -351.25]], s0: 0.5, s1: 8.25, floors: [85.99], depth: 1.6, rail: 'glass' },
      { on: [[1898.44, -354.64], [1906.67, -351.25]], s0: 2.5, s1: 5.5, floors: [88.69], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[1908.65, -356.99], [1913.84, -354.86]], s: 2.81, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A house at In den Büelen 19 (three storeys on the slope) under a saddle roof (ridge 79.4; batch 13 of 11/1759/1011).
    // No photograph shows it (Mapillary has no street views of In den Büelen, and the web search for the street found
    // holiday flats whose house it does not show): cream render, green shutters, a top storey of dark logs and timber
    // balconies are guessed.
    id: 'w155219042', name: 'the house at In den Büelen 19',
    exclude: [{ x: 1919.6, z: -310.3, r: 3 }],
    floor: 67.9, storey: 3.03, base: 66.85, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 73.96, colour: C.logs },
    parts: [
      { ring: [[1922.57, -302.59], [1927.45, -312.48], [1916.58, -317.84], [1911.7, -307.95]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1922.32, 79.37, -316.13, 1921.87, 79.37, -315.23, 1928.79, 77.02, -312.94],
        [1921.87, 79.37, -315.23, 1917, 79.37, -305.33, 1928.79, 77.02, -312.94],
        [1928.79, 77.02, -312.94, 1917, 79.37, -305.33, 1923.03, 77.02, -301.25],
        [1923.03, 77.02, -301.25, 1917, 79.37, -305.33, 1916.55, 79.37, -304.44],
        [1916.55, 79.37, -304.44, 1917, 79.37, -305.33, 1910.36, 77.3, -307.49],
        [1917, 79.37, -305.33, 1921.87, 79.37, -315.23, 1910.36, 77.3, -307.49],
        [1910.36, 77.3, -307.49, 1921.87, 79.37, -315.23, 1916.12, 77.3, -319.18],
        [1921.87, 79.37, -315.23, 1922.32, 79.37, -316.13, 1916.12, 77.3, -319.18]
      ]
    }],
    outline: [[1922.57, -302.59], [1927.45, -312.48], [1916.58, -317.84], [1911.7, -307.95]],
    balconies: [
      { on: [[1911.7, -307.95], [1922.57, -302.59]], s0: 0.5, s1: 11.5, floors: [70.93, 73.96], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1927.45, -312.48], [1916.58, -317.84]], s: 6.06, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1919.49, -312.44, 80.27]]
  },
  {
    // A house of flats of 2006 at In den Büelen 30a (three storeys) under a dark hipped roof with dormers (ridge 95.8;
    // batch 0 of 11/1759/1012). No photograph shows it (Mapillary has no street views of In den Büelen, and the web search
    // for the street found holiday flats whose house it does not show): greige render, dark frames, a top storey of larch
    // and larch balconies are guessed.
    id: 'w155219056', name: 'the house of flats at In den Büelen 30a',
    exclude: [{ x: 1923.3, z: -355.8, r: 3 }],
    floor: 80.53, storey: 2.65, base: 79.48, colour: C.greige, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 88.48, colour: C.freshLarch },
    parts: [
      { ring: [[1913.36, -353.71], [1928.86, -347.33], [1933.16, -357.76], [1917.66, -364.14]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1933.1, 91.29, -357.61, 1934.46, 90.74, -358.3, 1933.16, 91.22, -357.76],
        [1933.16, 91.22, -357.76, 1934.46, 90.74, -358.3, 1924.86, 91.61, -361.17],
        [1934.46, 90.74, -358.3, 1923.65, 91.24, -362.76, 1924.86, 91.61, -361.17],
        [1923.65, 91.24, -362.76, 1923.27, 91.61, -361.83, 1924.86, 91.61, -361.17],
        [1928.91, 91.29, -347.43, 1928.86, 91.24, -347.33, 1929.41, 90.74, -346.02],
        [1928.86, 91.24, -347.33, 1920.64, 91.62, -350.72, 1929.41, 90.74, -346.02],
        [1929.41, 90.74, -346.02, 1920.64, 91.62, -350.72, 1918.59, 91.24, -350.48],
        [1920.64, 91.62, -350.72, 1918.97, 91.62, -351.4, 1918.59, 91.24, -350.48],
        [1928.91, 91.29, -347.43, 1929.41, 90.74, -346.02, 1933.1, 91.29, -357.61],
        [1929.41, 90.74, -346.02, 1934.46, 90.74, -358.3, 1933.1, 91.29, -357.61],
        [1913.5, 92, -354.05, 1917.5, 92, -363.75, 1912.06, 91.54, -353.17],
        [1912.06, 91.54, -353.17, 1917.5, 92, -363.75, 1917.11, 91.54, -365.45],
        [1923.25, 91.85, -349.64, 1913.45, 91.87, -353.68, 1922.86, 91.51, -348.72],
        [1922.86, 91.51, -348.72, 1913.45, 91.87, -353.68, 1912.06, 91.54, -353.17],
        [1913.45, 91.87, -353.68, 1913.36, 91.87, -353.71, 1912.06, 91.54, -353.17],
        [1912.06, 91.54, -353.17, 1913.36, 91.87, -353.71, 1913.5, 92, -354.05],
        [1925.47, 95.84, -360.92, 1926.87, 93.71, -354.09, 1929.13, 92.88, -355.61],
        [1931.18, 93.5, -352.94, 1929.13, 92.88, -355.61, 1930.96, 93.71, -352.4],
        [1929.13, 92.88, -355.61, 1926.87, 93.71, -354.09, 1930.96, 93.71, -352.4],
        [1930.74, 93.5, -351.89, 1930.96, 93.71, -352.4, 1927.44, 92.88, -351.51],
        [1930.96, 93.71, -352.4, 1926.87, 93.71, -354.09, 1927.44, 92.88, -351.51],
        [1927.44, 92.88, -351.51, 1926.87, 93.71, -354.09, 1921.18, 95.84, -350.49],
        [1926.87, 93.71, -354.09, 1925.47, 95.84, -360.92, 1921.18, 95.84, -350.49],
        [1921.18, 95.84, -350.49, 1925.47, 95.84, -360.92, 1918.93, 93.71, -357.36],
        [1915.46, 93.71, -358.79, 1918.93, 93.71, -357.36, 1917.5, 92, -363.75],
        [1918.93, 93.71, -357.36, 1925.47, 95.84, -360.92, 1917.5, 92, -363.75],
        [1917.11, 91.54, -365.45, 1917.5, 92, -363.75, 1925.86, 95.84, -361.85],
        [1917.5, 92, -363.75, 1925.47, 95.84, -360.92, 1925.86, 95.84, -361.85],
        [1925.47, 95.84, -360.92, 1929.13, 92.88, -355.61, 1925.86, 95.84, -361.85],
        [1934.46, 90.74, -358.3, 1925.86, 95.84, -361.85, 1933.1, 91.29, -357.61],
        [1925.86, 95.84, -361.85, 1929.13, 92.88, -355.61, 1933.1, 91.29, -357.61],
        [1929.13, 92.88, -355.61, 1931.18, 93.5, -352.94, 1933.1, 91.29, -357.61],
        [1934.46, 90.74, -358.3, 1933.1, 91.29, -357.61, 1931.88, 93.71, -352.03],
        [1933.1, 91.29, -357.61, 1931.18, 93.5, -352.94, 1931.88, 93.71, -352.03],
        [1931.18, 93.5, -352.94, 1930.96, 93.71, -352.4, 1931.88, 93.71, -352.03],
        [1930.96, 93.71, -352.4, 1930.74, 93.5, -351.89, 1931.88, 93.71, -352.03],
        [1929.41, 90.74, -346.02, 1931.88, 93.71, -352.03, 1928.91, 91.29, -347.43],
        [1931.88, 93.71, -352.03, 1930.74, 93.5, -351.89, 1928.91, 91.29, -347.43],
        [1930.74, 93.5, -351.89, 1927.44, 92.88, -351.51, 1928.91, 91.29, -347.43],
        [1929.41, 90.74, -346.02, 1928.91, 91.29, -347.43, 1920.8, 95.84, -349.57],
        [1928.91, 91.29, -347.43, 1927.44, 92.88, -351.51, 1920.8, 95.84, -349.57],
        [1927.44, 92.88, -351.51, 1921.18, 95.84, -350.49, 1920.8, 95.84, -349.57],
        [1912.06, 91.54, -353.17, 1920.8, 95.84, -349.57, 1913.5, 92, -354.05],
        [1920.8, 95.84, -349.57, 1921.18, 95.84, -350.49, 1913.5, 92, -354.05],
        [1921.18, 95.84, -350.49, 1918.93, 93.71, -357.36, 1913.5, 92, -354.05],
        [1918.93, 93.71, -357.36, 1915.46, 93.71, -358.79, 1913.5, 92, -354.05],
        [1912.06, 91.54, -353.17, 1913.5, 92, -354.05, 1914.53, 93.71, -359.17],
        [1913.5, 92, -354.05, 1915.46, 93.71, -358.79, 1914.53, 93.71, -359.17],
        [1915.46, 93.71, -358.79, 1917.5, 92, -363.75, 1914.53, 93.71, -359.17],
        [1914.53, 93.71, -359.17, 1917.5, 92, -363.75, 1917.11, 91.54, -365.45],
        [1917.5, 92, -363.75, 1917.66, 91.86, -364.14, 1917.11, 91.54, -365.45],
        [1917.66, 91.86, -364.14, 1917.7, 91.86, -364.12, 1917.11, 91.54, -365.45],
        [1917.11, 91.54, -365.45, 1917.7, 91.86, -364.12, 1927.92, 91.51, -361],
        [1917.7, 91.86, -364.12, 1927.54, 91.84, -360.07, 1927.92, 91.51, -361]
      ]
    }],
    outline: [[1913.36, -353.71], [1928.86, -347.33], [1933.16, -357.76], [1917.66, -364.14]],
    balconies: [
      { on: [[1913.36, -353.71], [1928.86, -347.33]], s0: 0.5, s1: 16.25, floors: [83.18, 85.83, 88.48], depth: 1.5, rail: 'timberLight' },
      { on: [[1913.36, -353.71], [1928.86, -347.33]], s0: 3.75, s1: 12.5, floors: [91.13], depth: 1.5, rail: 'timberLight' }
    ],
    doors: [
      { on: [[1913.36, -353.71], [1928.86, -347.33]], s: 8.38, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // An old family house of 1900 at In den Büelen 16 (two storeys) under saddle roofs stepping round its wings (ridge
    // 77.9; batch 22 of 11/1760/1011). No photograph shows it (Mapillary has no street views of In den Büelen, and the web
    // search for the street found holiday flats whose house it does not show): a Walser house is guessed: a white ground
    // floor under dark logs, green shutters, a carved balcony.
    id: 'w155219059', name: 'the family house at In den Büelen 16',
    exclude: [{ x: 1934.4, z: -283.4, r: 3 }],
    floor: 67.04, storey: 3.11, base: 65.99, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 70.15, colour: C.logs },
    parts: [
      { ring: [[1926.37, -283.32], [1928.25, -287.32], [1930.93, -286.07], [1931.92, -288.18], [1929.36, -289.38], [1931.12, -293.13], [1933.67, -291.93], [1933.79, -292.18], [1942.16, -288.25], [1935.3, -273.61], [1926.93, -277.54], [1929.05, -282.06]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1935.13, 77.49, -292.07, 1930.76, 76.24, -294.12, 1934.92, 77.49, -291.64],
        [1932.74, 77.49, -286.97, 1934.92, 77.49, -291.64, 1931.6, 77.16, -287.5],
        [1934.92, 77.49, -291.64, 1930.76, 76.24, -294.12, 1931.6, 77.16, -287.5],
        [1931.6, 77.16, -287.5, 1930.76, 76.24, -294.12, 1928.36, 76.24, -289.02],
        [1931.21, 77.93, -274.7, 1931.53, 77.93, -275.38, 1925.93, 75.12, -277.17],
        [1925.93, 75.12, -277.17, 1931.53, 77.93, -275.38, 1928.37, 75.12, -282.38],
        [1931.92, 75.48, -288.18, 1931.24, 75.12, -288.5, 1931.6, 75.48, -287.5],
        [1931.24, 75.12, -288.5, 1930.25, 75.12, -286.39, 1931.6, 75.48, -287.5],
        [1931.6, 75.48, -287.5, 1930.25, 75.12, -286.39, 1932.74, 76.08, -286.97],
        [1930.25, 75.12, -286.39, 1928.37, 75.12, -282.38, 1932.74, 76.08, -286.97],
        [1928.37, 75.12, -282.38, 1931.53, 77.93, -275.38, 1932.74, 76.08, -286.97],
        [1931.53, 77.93, -275.38, 1938.39, 77.93, -290.02, 1932.74, 76.08, -286.97],
        [1932.74, 76.08, -286.97, 1938.39, 77.93, -290.02, 1934.92, 76.08, -291.64],
        [1933.67, 75.48, -291.93, 1933.79, 75.48, -292.18, 1932.99, 75.12, -292.25],
        [1932.99, 75.12, -292.25, 1933.79, 75.48, -292.18, 1933.43, 75.12, -293.17],
        [1933.79, 75.48, -292.18, 1934.92, 76.08, -291.64, 1933.43, 75.12, -293.17],
        [1933.43, 75.12, -293.17, 1934.92, 76.08, -291.64, 1938.71, 77.93, -290.7],
        [1934.92, 76.08, -291.64, 1938.39, 77.93, -290.02, 1938.71, 77.93, -290.7],
        [1938.71, 77.93, -290.7, 1938.39, 77.93, -290.02, 1943.15, 75.06, -288.61],
        [1943.15, 75.06, -288.61, 1938.39, 77.93, -290.02, 1935.66, 75.06, -272.62],
        [1938.39, 77.93, -290.02, 1931.53, 77.93, -275.38, 1935.66, 75.06, -272.62],
        [1931.53, 77.93, -275.38, 1931.21, 77.93, -274.7, 1935.66, 75.06, -272.62],
        [1930.93, 73.62, -286.07, 1931.24, 73.62, -286.75, 1930.25, 73.62, -286.39],
        [1931.24, 73.62, -286.75, 1927.89, 73.63, -288.32, 1930.25, 73.62, -286.39],
        [1930.25, 73.62, -286.39, 1927.89, 73.63, -288.32, 1928.37, 73.62, -282.38],
        [1927.89, 73.63, -288.32, 1925.37, 73.63, -282.96, 1928.37, 73.62, -282.38],
        [1929.05, 73.62, -282.06, 1928.37, 73.62, -282.38, 1928.73, 73.62, -281.38],
        [1928.37, 73.62, -282.38, 1925.37, 73.63, -282.96, 1928.73, 73.62, -281.38]
      ]
    }],
    steps: [
      [1934.92, 76.08, -291.64, 1934.92, 77.49, -291.64, 1932.74, 76.08, -286.97],
      [1934.92, 77.49, -291.64, 1932.74, 77.49, -286.97, 1932.74, 76.08, -286.97],
      [1932.74, 77.49, -286.97, 1931.6, 77.16, -287.5, 1932.74, 76.08, -286.97],
      [1932.74, 76.08, -286.97, 1931.6, 77.16, -287.5, 1931.6, 75.48, -287.5]
    ],
    outline: [[1926.37, -283.32], [1928.25, -287.32], [1930.93, -286.07], [1931.92, -288.18], [1929.36, -289.38], [1931.12, -293.13], [1933.67, -291.93], [1933.79, -292.18], [1942.16, -288.25], [1935.3, -273.61], [1926.93, -277.54], [1929.05, -282.06]],
    balconies: [
      { on: [[1926.93, -277.54], [1935.3, -273.61]], s0: 0.5, s1: 8.5, floors: [70.15, 73.26], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[1942.16, -288.25], [1933.79, -292.18]], s: 4.62, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1934.65, -279.92, 78.83]]
  },
  {
    // A house at In den Büelen 18 (three storeys on the slope) under three saddle roofs (ridge 80.2; batches 20, 13 and 2
    // of 11/1760/1011). No photograph shows it (Mapillary has no street views of In den Büelen, and the web search for the
    // street found holiday flats whose house it does not show): white render, brown shutters, a top storey of dark logs
    // and timber balconies are guessed. Its batches hold the small shed OpenStreetMap draws at its west end (w1528045593,
    // in no other module): its walls are the house's.
    id: 'w155219055', name: 'the house at In den Büelen 18',
    exclude: [{ x: 1966.3, z: -268.9, r: 3 }, { x: 1956.2, z: -271, r: 3 }, { x: 1960.4, z: -272.9, r: 3 }],
    floor: 64.98, storey: 3.1, base: 63.93, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1528045593'],
    timber: { from: 71.18, colour: C.logs },
    parts: [
      { ring: [[1968.33, -272.87], [1970.98, -271.24], [1965.86, -262.92], [1960.89, -265.98]], roof: 0 },
      { ring: [[1960.72, -266], [1960.11, -265.03], [1952.29, -269.84], [1956.71, -277.01], [1959.49, -275.3]], roof: 1 },
      { ring: [[1955.26, -274.66], [1951.31, -277.09], [1954.13, -281.68], [1969.41, -272.28]], roof: 2 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1964.42, 76.61, -275.35, 1964.48, 77, -275.31, 1964.92, 76.61, -276.15],
        [1964.48, 77, -275.31, 1965.24, 77, -274.85, 1964.92, 76.61, -276.15],
        [1964.92, 76.61, -276.15, 1965.24, 77, -274.85, 1969.56, 76.63, -273.29],
        [1965.24, 77, -274.85, 1968.4, 77.01, -272.9, 1969.56, 76.63, -273.29],
        [1969.56, 76.63, -273.29, 1968.4, 77.01, -272.9, 1972.36, 76.64, -271.57],
        [1972.36, 76.64, -271.57, 1968.46, 78.98, -267.15, 1969.31, 78.98, -266.62],
        [1969.31, 78.98, -266.62, 1968.46, 78.98, -267.15, 1966.19, 76.64, -261.54],
        [1960.72, 76.99, -266, 1960.23, 76.62, -265.21, 1960.89, 77.02, -265.98],
        [1960.89, 77.02, -265.98, 1960.23, 76.62, -265.21, 1961.27, 77.08, -265.93],
        [1961.27, 77.08, -265.93, 1960.23, 76.62, -265.21, 1961.56, 77.09, -265.76],
        [1961.56, 77.09, -265.76, 1960.23, 76.62, -265.21, 1963.19, 77.11, -264.83],
        [1960.23, 76.62, -265.21, 1966.19, 76.64, -261.54, 1963.19, 77.11, -264.83],
        [1963.19, 77.11, -264.83, 1966.19, 76.64, -261.54, 1962.49, 78.81, -270.3],
        [1962.49, 78.81, -270.3, 1966.19, 76.64, -261.54, 1962.48, 78.85, -270.42],
        [1966.19, 76.64, -261.54, 1968.46, 78.98, -267.15, 1962.48, 78.85, -270.42],
        [1968.46, 78.98, -267.15, 1962.72, 78.98, -270.68, 1962.48, 78.85, -270.42],
        [1962.48, 78.85, -270.42, 1962.72, 78.98, -270.68, 1962.43, 78.98, -270.85],
        [1962.43, 78.98, -270.86, 1962.72, 78.98, -270.68, 1962.84, 78.85, -271.01],
        [1962.72, 78.98, -270.68, 1968.46, 78.98, -267.15, 1962.84, 78.85, -271.01],
        [1968.46, 78.98, -267.15, 1972.36, 76.64, -271.57, 1962.84, 78.85, -271.01],
        [1972.36, 76.64, -271.57, 1968.4, 77.01, -272.9, 1962.84, 78.85, -271.01]
      ]
    }, {
      skin: 'roof',
      tris: [
        [1953.56, 79.99, -273.8, 1954.41, 79.99, -273.28, 1956.38, 77.92, -278.39],
        [1959.3, 77.92, -276.59, 1956.38, 77.92, -278.39, 1959.49, 78.3, -275.3],
        [1956.38, 77.92, -278.39, 1954.41, 79.99, -273.28, 1959.49, 78.3, -275.3],
        [1959.49, 78.3, -275.3, 1954.41, 79.99, -273.28, 1960.35, 79.99, -269.63],
        [1960.35, 79.99, -269.63, 1954.41, 79.99, -273.28, 1956.58, 78.79, -268.52],
        [1956.58, 78.79, -268.52, 1954.41, 79.99, -273.28, 1956.55, 78.78, -268.51],
        [1956.55, 78.78, -268.51, 1954.41, 79.99, -273.28, 1955.41, 78.42, -268.18],
        [1958.45, 78.42, -266.31, 1960.57, 78.68, -265.76, 1960.58, 78.78, -266.02],
        [1960.58, 78.78, -266.02, 1960.57, 78.68, -265.76, 1960.72, 78.68, -266],
        [1960.72, 78.68, -266, 1960.57, 78.68, -265.76, 1961.32, 78.26, -265.92],
        [1961.56, 78.03, -265.76, 1961.32, 78.26, -265.92, 1961.55, 77.97, -265.57],
        [1961.32, 78.26, -265.92, 1960.57, 78.68, -265.76, 1961.55, 77.97, -265.57],
        [1961.6, 77.92, -265.54, 1961.55, 77.97, -265.57, 1960.44, 77.92, -263.65],
        [1961.55, 77.97, -265.57, 1960.57, 78.68, -265.76, 1960.44, 77.92, -263.65],
        [1960.57, 78.68, -265.76, 1958.45, 78.42, -266.31, 1960.44, 77.92, -263.65],
        [1958.45, 78.42, -266.31, 1955.41, 78.42, -268.18, 1960.44, 77.92, -263.65],
        [1960.44, 77.92, -263.65, 1955.41, 78.42, -268.18, 1950.92, 77.92, -269.51],
        [1955.41, 78.42, -268.18, 1954.41, 79.99, -273.28, 1950.92, 77.92, -269.51],
        [1954.41, 79.99, -273.28, 1953.56, 79.99, -273.8, 1950.92, 77.92, -269.51]
      ]
    }, {
      skin: 'roof',
      tris: [
        [1968.33, 77.93, -272.87, 1964.46, 80.17, -275.32, 1962.84, 79.74, -271.01],
        [1962.84, 79.74, -271.01, 1964.46, 80.17, -275.32, 1962.43, 79.88, -270.86],
        [1964.46, 80.17, -275.32, 1958.88, 80.17, -266.25, 1962.43, 79.88, -270.86],
        [1962.5, 79.71, -270.31, 1962.95, 79.71, -271.04, 1962.43, 79.88, -270.85],
        [1962.43, 79.88, -270.85, 1958.88, 80.17, -266.25, 1962.48, 79.74, -270.42],
        [1962.48, 79.74, -270.42, 1958.88, 80.17, -266.25, 1962.49, 79.71, -270.3],
        [1965.54, 76.59, -263.12, 1963.23, 77.92, -264.54, 1964.85, 76.59, -262],
        [1964.85, 76.59, -262, 1963.23, 77.92, -264.54, 1960.98, 78.84, -264.45],
        [1963.23, 77.92, -264.54, 1963.19, 78.01, -264.83, 1960.98, 78.84, -264.45],
        [1963.19, 78.01, -264.83, 1962.49, 79.71, -270.3, 1960.98, 78.84, -264.45],
        [1962.49, 79.71, -270.3, 1958.88, 80.17, -266.25, 1960.98, 78.84, -264.45],
        [1960.98, 78.84, -264.45, 1958.88, 80.17, -266.25, 1958.01, 80.17, -264.85],
        [1952.59, 76.91, -269.66, 1951.92, 76.91, -268.57, 1955.13, 78.27, -268.09],
        [1951.92, 76.91, -268.57, 1957.94, 80.14, -264.86, 1955.13, 78.27, -268.09],
        [1955.13, 78.27, -268.09, 1957.94, 80.14, -264.86, 1955.41, 78.37, -268.18],
        [1955.41, 78.37, -268.18, 1957.94, 80.14, -264.86, 1956.55, 78.73, -268.51],
        [1956.55, 78.73, -268.51, 1957.94, 80.14, -264.86, 1956.58, 78.74, -268.52],
        [1957.94, 80.14, -264.86, 1958.01, 80.17, -264.85, 1956.58, 78.74, -268.52],
        [1958.01, 80.17, -264.85, 1958.88, 80.17, -266.25, 1956.58, 78.74, -268.52],
        [1956.58, 78.74, -268.52, 1958.88, 80.17, -266.25, 1960.35, 79.94, -269.63],
        [1958.88, 80.17, -266.25, 1964.46, 80.17, -275.32, 1960.35, 79.94, -269.63],
        [1960.35, 79.94, -269.63, 1964.46, 80.17, -275.32, 1959.49, 78.25, -275.3],
        [1954.47, 76.76, -273.38, 1955.26, 76.76, -274.66, 1949.24, 73.95, -276.6],
        [1955.26, 76.76, -274.66, 1956.71, 76.76, -277.01, 1949.24, 73.95, -276.6],
        [1949.24, 73.95, -276.6, 1956.71, 76.76, -277.01, 1953.64, 73.95, -283.74],
        [1953.64, 73.95, -283.74, 1956.71, 76.76, -277.01, 1965.25, 80.17, -276.6],
        [1956.71, 76.76, -277.01, 1959.49, 78.25, -275.3, 1965.25, 80.17, -276.6],
        [1959.49, 78.25, -275.3, 1964.46, 80.17, -275.32, 1965.25, 80.17, -276.6],
        [1964.46, 80.17, -275.32, 1968.33, 77.93, -272.87, 1965.25, 80.17, -276.6],
        [1968.33, 77.93, -272.87, 1968.4, 77.91, -272.9, 1965.25, 80.17, -276.6],
        [1968.4, 77.91, -272.9, 1969.56, 77.53, -273.29, 1965.25, 80.17, -276.6],
        [1965.25, 80.17, -276.6, 1969.56, 77.53, -273.29, 1971.48, 76.59, -272.77],
        [1970.66, 76.59, -271.44, 1971.48, 76.59, -272.77, 1969.38, 77.32, -272.23],
        [1971.48, 76.59, -272.77, 1969.56, 77.53, -273.29, 1969.38, 77.32, -272.23],
        [1969.56, 77.53, -273.29, 1968.4, 77.91, -272.9, 1969.38, 77.32, -272.23],
        [1968.4, 77.91, -272.9, 1968.33, 77.93, -272.87, 1969.38, 77.32, -272.23],
        [1963.19, 78.01, -264.83, 1961.5, 78.99, -265.9, 1961.56, 77.98, -265.76],
        [1961.5, 78.99, -265.9, 1961.32, 78.2, -265.92, 1961.56, 77.98, -265.76],
        [1960.44, 69.58, -265.56, 1963.36, 75.34, -264.46, 1960.72, 75.56, -266],
        [1963.36, 75.34, -264.46, 1960.89, 76.32, -265.98, 1960.72, 75.56, -266],
        [1962.43, 79.88, -270.86, 1958.88, 80.17, -266.25, 1962.43, 79.88, -270.85]
      ]
    }],
    steps: [
      [1962.72, 78.98, -270.68, 1962.95, 78.81, -271.04, 1962.5, 78.81, -270.31],
      [1961.56, 77.98, -265.76, 1961.32, 78.2, -265.92, 1961.27, 77.97, -265.93],
      [1961.27, 77.97, -265.93, 1961.32, 78.2, -265.92, 1960.89, 77.91, -265.98],
      [1960.72, 75.56, -266, 1960.89, 76.32, -265.98, 1960.72, 77.88, -266],
      [1960.89, 76.32, -265.98, 1960.89, 77.91, -265.98, 1960.72, 77.88, -266],
      [1960.72, 77.88, -266, 1960.89, 77.91, -265.98, 1960.72, 78.63, -266],
      [1960.89, 77.91, -265.98, 1961.32, 78.2, -265.92, 1960.72, 78.63, -266],
      [1961.32, 78.2, -265.92, 1961.5, 78.99, -265.9, 1960.72, 78.63, -266],
      [1960.72, 78.63, -266, 1961.5, 78.99, -265.9, 1960.58, 78.72, -266.02],
      [1961.5, 78.99, -265.9, 1958.88, 80.17, -266.25, 1960.58, 78.72, -266.02],
      [1960.58, 78.72, -266.02, 1958.88, 80.17, -266.25, 1958.45, 78.37, -266.31],
      [1958.88, 80.17, -266.25, 1958.45, 80, -266.31, 1958.45, 78.37, -266.31],
      [1958.45, 80, -266.31, 1955.41, 78.37, -268.18, 1958.45, 78.37, -266.31]
    ],
    outline: [[1969.41, -272.28], [1954.13, -281.68], [1951.31, -277.09], [1955.26, -274.66], [1952.29, -269.84], [1960.11, -265.03], [1960.72, -266], [1959.67, -273.92], [1967.96, -272.52], [1960.89, -265.98], [1965.86, -262.92], [1970.98, -271.24], [1969.24, -272.31]],
    balconies: [
      { on: [[1960.89, -265.98], [1965.86, -262.92]], s0: 0.5, s1: 5.25, floors: [68.08, 71.18, 74.28], depth: 1.3, rail: 'timber' },
      { on: [[1952.29, -269.84], [1960.11, -265.03]], s0: 0.5, s1: 8.5, floors: [68.08, 71.18, 74.28], depth: 1.3, rail: 'timber' },
      { on: [[1951.31, -277.09], [1955.26, -274.66]], s0: 0.5, s1: 4, floors: [71.18], depth: 1.3, rail: 'timber' },
      { on: [[1955.26, -274.66], [1969.41, -272.28]], s0: 4.75, s1: 12.5, floors: [71.18, 74.28], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1970.98, -271.24], [1968.33, -272.87]], s: 1.56, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1961.26, -268.49, 81.07]]
  },
  {
    // A house for two families of 2006 at In den Büelen 32 (two storeys) under the brown hipped roof the aerial photograph
    // shows (ridge 92.6; batch 0 of 11/1760/1012). No photograph shows it (Mapillary has no street views of In den Büelen,
    // and the web search for the street found holiday flats whose house it does not show): white render, dark frames, a
    // top storey of larch and larch balconies are guessed.
    id: 'w155219058', name: 'the house at In den Büelen 32',
    exclude: [{ x: 1960.8, z: -337.9, r: 3 }],
    floor: 82.6, storey: 3.3, base: 81.55, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 85.9, colour: C.freshLarch },
    parts: [
      { ring: [[1955.92, -345.71], [1951.75, -335.61], [1965.52, -329.92], [1969.71, -340.02], [1964.95, -341.98], [1965.71, -343.82], [1961.32, -345.63], [1960.56, -343.8]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [1955.96, 90.1, -345.7, 1955.65, 89.91, -346.36, 1955.92, 90.08, -345.71],
        [1955.92, 90.08, -345.71, 1955.65, 89.91, -346.36, 1951.75, 90.08, -335.61],
        [1951.75, 90.08, -335.61, 1955.65, 89.91, -346.36, 1951.1, 89.91, -335.34],
        [1969.66, 90.1, -340.03, 1969.71, 90.08, -340.02, 1970.36, 89.91, -340.29],
        [1969.71, 90.08, -340.02, 1965.54, 90.08, -329.91, 1970.36, 89.91, -340.29],
        [1965.54, 90.08, -329.91, 1965.81, 89.91, -329.26, 1970.36, 89.91, -340.29],
        [1965.81, 89.91, -329.26, 1965.52, 90.09, -329.92, 1951.1, 89.91, -335.34],
        [1965.52, 90.09, -329.92, 1951.76, 90.08, -335.61, 1951.1, 89.91, -335.34],
        [1964.95, 90.1, -341.98, 1969.66, 90.1, -340.03, 1965.14, 89.91, -342.44],
        [1965.14, 89.91, -342.44, 1969.66, 90.1, -340.03, 1970.36, 89.91, -340.29],
        [1955.65, 89.91, -346.36, 1955.96, 90.1, -345.7, 1960.75, 89.91, -344.26],
        [1960.56, 90.1, -343.8, 1960.75, 89.91, -344.26, 1960.19, 90.09, -343.95],
        [1960.75, 89.91, -344.26, 1955.96, 90.1, -345.7, 1960.19, 90.09, -343.95],
        [1962.26, 92.07, -337.37, 1963.51, 92.62, -344.72, 1958.58, 92.62, -332.79],
        [1958.58, 92.62, -332.79, 1963.51, 92.62, -344.72, 1959.24, 92.07, -338.62],
        [1953.9, 92.07, -340.83, 1959.24, 92.07, -338.62, 1955.96, 90.1, -345.7],
        [1955.65, 89.91, -346.36, 1955.96, 90.1, -345.7, 1960.29, 91.63, -344.45],
        [1955.96, 90.1, -345.7, 1959.24, 92.07, -338.62, 1960.29, 91.63, -344.45],
        [1959.24, 92.07, -338.62, 1963.51, 92.62, -344.72, 1960.29, 91.63, -344.45],
        [1960.29, 91.63, -344.45, 1963.51, 92.62, -344.72, 1961.05, 91.63, -346.29],
        [1961.05, 91.63, -346.29, 1963.51, 92.62, -344.72, 1963.71, 92.62, -345.19],
        [1963.71, 92.62, -345.19, 1963.51, 92.62, -344.72, 1966.37, 91.65, -344.09],
        [1966.37, 91.65, -344.09, 1963.51, 92.62, -344.72, 1965.61, 91.65, -342.25],
        [1963.51, 92.62, -344.72, 1962.26, 92.07, -337.37, 1965.61, 91.65, -342.25],
        [1970.36, 89.91, -340.29, 1965.61, 91.65, -342.25, 1969.66, 90.1, -340.03],
        [1965.61, 91.65, -342.25, 1962.26, 92.07, -337.37, 1969.66, 90.1, -340.03],
        [1962.26, 92.07, -337.37, 1967.69, 92.07, -335.13, 1969.66, 90.1, -340.03],
        [1970.36, 89.91, -340.29, 1969.66, 90.1, -340.03, 1968.15, 92.07, -334.94],
        [1969.66, 90.1, -340.03, 1967.69, 92.07, -335.13, 1968.15, 92.07, -334.94],
        [1965.81, 89.91, -329.26, 1968.15, 92.07, -334.94, 1965.52, 90.09, -329.92],
        [1968.15, 92.07, -334.94, 1967.69, 92.07, -335.13, 1965.52, 90.09, -329.92],
        [1967.69, 92.07, -335.13, 1962.26, 92.07, -337.37, 1965.52, 90.09, -329.92],
        [1962.26, 92.07, -337.37, 1958.58, 92.62, -332.79, 1965.52, 90.09, -329.92],
        [1965.81, 89.91, -329.26, 1965.52, 90.09, -329.92, 1958.39, 92.62, -332.32],
        [1965.52, 90.09, -329.92, 1958.58, 92.62, -332.79, 1958.39, 92.62, -332.32],
        [1951.1, 89.91, -335.34, 1958.39, 92.62, -332.32, 1951.76, 90.08, -335.61],
        [1958.39, 92.62, -332.32, 1958.58, 92.62, -332.79, 1951.76, 90.08, -335.61],
        [1958.58, 92.62, -332.79, 1959.24, 92.07, -338.62, 1951.76, 90.08, -335.61],
        [1959.24, 92.07, -338.62, 1953.9, 92.07, -340.83, 1951.76, 90.08, -335.61],
        [1951.1, 89.91, -335.34, 1951.76, 90.08, -335.61, 1953.44, 92.07, -341.02],
        [1951.76, 90.08, -335.61, 1953.9, 92.07, -340.83, 1953.44, 92.07, -341.02],
        [1953.9, 92.07, -340.83, 1955.96, 90.1, -345.7, 1953.44, 92.07, -341.02],
        [1953.44, 92.07, -341.02, 1955.96, 90.1, -345.7, 1955.65, 89.91, -346.36]
      ]
    }],
    outline: [[1955.92, -345.71], [1951.75, -335.61], [1965.52, -329.92], [1969.71, -340.02], [1964.95, -341.98], [1965.71, -343.82], [1961.32, -345.63], [1960.56, -343.8]],
    balconies: [
      { on: [[1951.75, -335.61], [1965.52, -329.92]], s0: 0.5, s1: 14.25, floors: [85.9], depth: 1.5, rail: 'timberLight' },
      { on: [[1951.75, -335.61], [1965.52, -329.92]], s0: 4.75, s1: 10, floors: [89.2], depth: 1.5, rail: 'timberLight' }
    ],
    doors: [
      { on: [[1951.75, -335.61], [1965.52, -329.92]], s: 7.45, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // A flat-roofed garage of 2021 below In den Büelen 32 (In den Büelen 32.1, top 87.9; batch 14 of 11/1760/1011), dug
    // into the slope. No photograph shows it (Mapillary has no street views of In den Büelen, and the web search for the
    // street found holiday flats whose house it does not show): white render, three garage doors to the road and a grey
    // eaves slab are guessed.
    id: 'w1528045590', name: 'the garage at In den Büelen 32.1',
    exclude: [{ x: 1964, z: -323.8, r: 3 }],
    floor: 78.22, storey: 3.14, base: 77.17, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: 81.36,
    parts: [
      { ring: [[1954.71, -323.25], [1970.31, -317.01], [1973.2, -324.23], [1957.6, -330.48]], top: 87.94 }
    ],
    roofs: [],
    outline: [[1954.71, -323.25], [1970.31, -317.01], [1973.2, -324.23], [1957.6, -330.48]],
    cornice: { out: 0.2, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[1957.6, -330.48], [1954.71, -323.25]], s: 1.3, w: 2, colour: [0.2, 0.1, 0.05], garage: true },
      { on: [[1957.6, -330.48], [1954.71, -323.25]], s: 3.89, w: 2, colour: [0.2, 0.1, 0.05], garage: true },
      { on: [[1957.6, -330.48], [1954.71, -323.25]], s: 6.49, w: 2, colour: [0.2, 0.1, 0.05], garage: true }
    ]
  },
  {
    // An old house of flats of 1900 at In den Büelen 26 (two storeys) under a saddle roof (ridge 82.1; batch 3 of
    // 11/1760/1011). No photograph shows it (Mapillary has no street views of In den Büelen, and the web search for the
    // street found holiday flats whose house it does not show): a Walser house is guessed: a white ground floor under dark
    // logs, green shutters, a carved balcony.
    id: 'w155219050', name: 'the house of flats at In den Büelen 26',
    exclude: [{ x: 1983.4, z: -310.8, r: 3 }],
    floor: 71.83, storey: 3.3, base: 70.78, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 75.13, colour: C.logs },
    parts: [
      { ring: [[1989.28, -315.03], [1977.66, -315.22], [1977.52, -306.42], [1989.13, -306.22]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1990.11, 79.2, -305.2, 1984.66, 82.13, -306.3, 1984.64, 82.13, -305.3],
        [1984.64, 82.13, -305.3, 1984.66, 82.13, -306.3, 1976.5, 78.4, -305.43],
        [1976.5, 78.4, -305.43, 1984.66, 82.13, -306.3, 1976.68, 78.4, -316.24],
        [1984.66, 82.13, -306.3, 1984.8, 82.13, -315.1, 1976.68, 78.4, -316.24],
        [1976.68, 78.4, -316.24, 1984.8, 82.13, -315.1, 1984.82, 82.13, -316.1],
        [1984.82, 82.13, -316.1, 1984.8, 82.13, -315.1, 1990.29, 79.2, -316.01],
        [1984.8, 82.13, -315.1, 1984.66, 82.13, -306.3, 1990.29, 79.2, -316.01],
        [1984.66, 82.13, -306.3, 1990.11, 79.2, -305.2, 1990.29, 79.2, -316.01]
      ]
    }],
    outline: [[1989.28, -315.03], [1977.66, -315.22], [1977.52, -306.42], [1989.13, -306.22]],
    balconies: [
      { on: [[1977.52, -306.42], [1989.13, -306.22]], s0: 4.5, s1: 10.25, floors: [75.13], depth: 1.1, rail: 'carved' },
      { on: [[1977.52, -306.42], [1989.13, -306.22]], s0: 4.5, s1: 9.25, floors: [78.43], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[1977.52, -306.42], [1989.13, -306.22]], s: 5.81, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1985.6, -309.07, 83.03]]
  },
  {
    // A house of 1983 at In den Büelen 24 (three storeys) under a saddle roof (ridge 83.2; batch 6 of 11/1760/1011) with a
    // flat-roofed stair tower at its west (top 80.9; batch 11) and a flat-roofed wing beyond it, drawn apart by
    // OpenStreetMap (w1528045589; top 76.2, batch 18). The survey's slab north of the wing (batches 0 and 12) lies at the
    // ground: taken out, nothing drawn. No photograph shows it (Mapillary has no street views of In den Büelen, and the
    // web search for the street found holiday flats whose house it does not show): broken white render, brown shutters,
    // larch on its top storey, timber balconies and the wing's terrace railing are guessed.
    id: 'w155219054', name: 'the house at In den Büelen 24',
    exclude: [{ x: 1992.9, z: -282.7, r: 3 }, { x: 1997.6, z: -286.9, r: 3 }, { x: 2005.9, z: -284.2, r: 3 }, { x: 1997.6, z: -277.9, r: 3 }],
    floor: 70.1, storey: 3.24, base: 69.05, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1528045589'],
    timber: { from: 76.58, colour: C.larch },
    parts: [
      { ring: [[1993.46, -289.78], [1997.2, -288.01], [1995.26, -283.91], [1997.67, -282.77], [1996.89, -281.13], [1997.3, -280.93], [1994.83, -275.71], [1988.27, -278.81]], top: 76.24, railing: [0.13, 0.068, 0.036] },
      { ring: [[1997.24, -281.87], [2001.26, -290.36], [1997.95, -291.92], [1993.93, -283.43]], top: 80.87 },
      { ring: [[2009.15, -275.33], [2014.81, -287.29], [2002.55, -293.09], [1996.89, -281.12]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [2003.1, 83.15, -278.19, 2008.76, 83.15, -290.15, 2002.07, 79.95, -294.42],
        [2002.07, 79.95, -294.42, 2008.76, 83.15, -290.15, 2009.18, 83.15, -291.05],
        [2009.18, 83.15, -291.05, 2008.76, 83.15, -290.15, 2016.14, 79.74, -287.76],
        [2016.14, 79.74, -287.76, 2008.76, 83.15, -290.15, 2009.63, 79.74, -274],
        [2008.76, 83.15, -290.15, 2003.1, 83.15, -278.19, 2009.63, 79.74, -274],
        [2009.63, 79.74, -274, 2003.1, 83.15, -278.19, 2002.67, 83.15, -277.28],
        [2002.67, 83.15, -277.28, 2003.1, 83.15, -278.19, 1995.56, 79.95, -280.65],
        [2003.1, 83.15, -278.19, 2002.07, 79.95, -294.42, 1995.56, 79.95, -280.65]
      ]
    }],
    outline: [[2009.15, -275.33], [2014.81, -287.29], [2002.55, -293.09], [2001.26, -290.36], [1997.95, -291.92], [1996.3, -288.44], [1993.46, -289.78], [1988.27, -278.81], [1994.83, -275.71], [1997.3, -280.93]],
    balconies: [
      { on: [[1996.89, -281.12], [2009.15, -275.33]], s0: 0.5, s1: 13, floors: [73.34, 76.58], depth: 1.3, rail: 'timber' },
      { on: [[1996.89, -281.12], [2009.15, -275.33]], s0: 4.75, s1: 8.75, floors: [79.82], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1996.89, -281.12], [2009.15, -275.33]], s: 6.78, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[2006.09, -286.62, 84.05]]
  },
  {
    // A house of 1921 at Ischlagweg 6 (one storey and an attic) alone in the meadows high above the Dischma under a saddle
    // roof (ridge 260.5; batch 0 of 11/1761/1015). No photograph shows it (Mapillary has no views of the Ischlag's tracks,
    // and the web search found none): a Walser house is guessed: a whitewashed stone ground floor under two storeys of
    // dark logs, green shutters.
    id: 'w611657329', name: 'the house at Ischlagweg 6',
    exclude: [{ x: 2222.7, z: -686.8, r: 3 }],
    floor: 248.58, storey: 2.92, base: 247.53, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 251.5, colour: C.logs },
    parts: [
      { ring: [[2231.15, -689.21], [2223.69, -693.98], [2219.85, -688.01], [2216.38, -690.23], [2214.06, -686.61], [2225.01, -679.6]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [2221.25, 260.51, -681.42, 2221.51, 260.51, -681.84, 2213.37, 257.54, -686.46],
        [2216.23, 257.54, -690.92, 2213.37, 257.54, -686.46, 2219.7, 258.85, -688.7],
        [2213.37, 257.54, -686.46, 2221.51, 260.51, -681.84, 2219.7, 258.85, -688.7],
        [2221.51, 260.51, -681.84, 2227.66, 260.51, -691.44, 2219.7, 258.85, -688.7],
        [2219.7, 258.85, -688.7, 2227.66, 260.51, -691.44, 2223.54, 258.86, -694.67],
        [2223.54, 258.86, -694.67, 2227.66, 260.51, -691.44, 2227.92, 260.51, -691.86],
        [2227.92, 260.51, -691.86, 2227.66, 260.51, -691.44, 2231.84, 258.99, -689.36],
        [2227.66, 260.51, -691.44, 2221.51, 260.51, -681.84, 2231.84, 258.99, -689.36],
        [2231.84, 258.99, -689.36, 2221.51, 260.51, -681.84, 2225.16, 258.99, -678.91],
        [2221.51, 260.51, -681.84, 2221.25, 260.51, -681.42, 2225.16, 258.99, -678.91]
      ]
    }],
    outline: [[2231.15, -689.21], [2223.69, -693.98], [2219.85, -688.01], [2216.38, -690.23], [2214.06, -686.61], [2225.01, -679.6]],
    doors: [
      { on: [[2214.06, -686.61], [2225.01, -679.6]], s: 6.5, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[2224.34, -684.59, 261.41]]
  },
  {
    // A house of 1932 at Ischlagweg 8 (one storey and an attic) under a saddle roof (ridge 293.3; batch 0 of 11/1762/1015)
    // and its lean-to to the west (batch 1, OpenStreetMap's w1528041315, in no other module: built here with the house).
    // No photograph shows it (Mapillary has no views of the Ischlag's tracks, and the web search found none): a Walser
    // house is guessed: a whitewashed stone ground floor under two storeys of dark logs, brown shutters.
    id: 'w611657330', name: 'the house at Ischlagweg 8',
    exclude: [{ x: 2294, z: -733.3, r: 3 }, { x: 2303.4, z: -731.2, r: 3 }],
    floor: 279.83, storey: 3.12, base: 278.78, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1528041315'],
    timber: { from: 282.95, colour: C.logs },
    parts: [
      { ring: [[2298.05, -735.23], [2295.24, -738], [2290.51, -733.2], [2293.33, -730.43]], roof: 0 },
      { ring: [[2313.34, -731.9], [2303.9, -741.18], [2293.33, -730.43], [2302.77, -721.15]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [2291.92, 290.42, -730.42, 2292.62, 290.42, -731.13, 2289.1, 289.5, -733.19],
        [2289.1, 289.5, -733.19, 2292.62, 290.42, -731.13, 2295.22, 289.51, -739.41],
        [2292.62, 290.42, -731.13, 2297.34, 290.42, -735.93, 2295.22, 289.51, -739.41],
        [2295.22, 289.51, -739.41, 2297.34, 290.42, -735.93, 2298.04, 290.42, -736.64],
        [2298.75, 290.21, -735.94, 2298.04, 290.42, -736.64, 2298.05, 290.21, -735.23],
        [2298.04, 290.42, -736.64, 2297.34, 290.42, -735.93, 2298.05, 290.21, -735.23],
        [2298.05, 290.21, -735.23, 2297.34, 290.42, -735.93, 2293.33, 290.21, -730.43],
        [2297.34, 290.42, -735.93, 2292.62, 290.42, -731.13, 2293.33, 290.21, -730.43],
        [2292.62, 290.42, -731.13, 2291.92, 290.42, -730.42, 2293.33, 290.21, -730.43],
        [2295.88, 289.47, -727.92, 2293.33, 290.21, -730.43, 2295.18, 289.47, -727.21],
        [2293.33, 290.21, -730.43, 2291.92, 290.42, -730.42, 2295.18, 289.47, -727.21]
      ]
    }, {
      skin: 'roof',
      tris: [
        [2307.34, 293.25, -724.36, 2306.63, 293.25, -725.06, 2302.78, 290.64, -719.73],
        [2306.63, 293.25, -725.06, 2297.19, 293.25, -734.35, 2302.78, 290.64, -719.73],
        [2302.78, 290.64, -719.73, 2297.19, 293.25, -734.35, 2291.92, 290.64, -730.42],
        [2291.92, 290.64, -730.42, 2297.19, 293.25, -734.35, 2296.47, 293.25, -735.05],
        [2296.47, 293.25, -735.05, 2297.19, 293.25, -734.35, 2303.89, 289.18, -742.59],
        [2303.89, 289.18, -742.59, 2297.19, 293.25, -734.35, 2314.76, 289.18, -731.91],
        [2297.19, 293.25, -734.35, 2306.63, 293.25, -725.06, 2314.76, 289.18, -731.91],
        [2306.63, 293.25, -725.06, 2307.34, 293.25, -724.36, 2314.76, 289.18, -731.91]
      ]
    }],
    outline: [[2313.34, -731.9], [2303.9, -741.18], [2298.05, -735.23], [2295.24, -738], [2290.51, -733.2], [2302.77, -721.15]],
    doors: [
      { on: [[2302.77, -721.15], [2313.34, -731.9]], s: 7.54, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[2294.7, -731.97, 291.32]]
  },
  {
    // A flat-roofed building without an OpenStreetMap footprint between In den Büelen 12 and Haus Flurina (top 65.7; batch
    // 4 of 11/1759/1011, 56 m²), which the streamed tiles drew as a blank box. No photograph shows it (Mapillary has no
    // street views of In den Büelen, and the web search for the street found holiday flats whose house it does not show):
    // white render, a garage door and a window row are guessed.
    id: null, name: 'the garage south of In den Büelen 12',
    exclude: [{ x: 1808.4, z: -313, r: 3 }],
    floor: 58.92, storey: 3.23, base: 57.87, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: 62.15,
    parts: [
      { ring: [[1804.08, -317.06], [1814.23, -313.85], [1812.64, -308.82], [1802.49, -312.04]], top: 65.68 }
    ],
    roofs: [],
    outline: [[1804.08, -317.06], [1814.23, -313.85], [1812.64, -308.82], [1802.49, -312.04]],
    cornice: { out: 0.2, thick: 0.25, colour: [0.55, 0.55, 0.52] },
    doors: [
      { on: [[1802.49, -312.04], [1812.64, -308.82]], s: 5.32, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  }
];

/**
 * The buildings the survey has under today's ground (the terrain model runs over them): their batches taken out, their
 * OpenStreetMap footprints given no walls (js/landmarks.js), nothing drawn
 */
export const BURIED = [
  { id: 'w1384380308', name: 'the underground building at the Dischmastrasse yard (w1384380308)', exclude: [{ x: 1663.7, z: -265.9, r: 3 }] },
  { id: 'w314880944', name: 'the underground building at the Dischmastrasse yard (w314880944)', exclude: [{ x: 1665.8, z: -300.3, r: 3 }] },
  { id: 'w314880945', name: 'the underground building at the Dischmastrasse yard (w314880945)', exclude: [{ x: 1680, z: -295.8, r: 3 }] }
];

// --- Storeys ---------------------------------------------------------------------------------------------------------------
/** A house's storey height */
export const storeyOf = (house) => house.storey || STOREY;
/** A house's windows in metres: { lo, hi } over a storey's foot */
export const winOf = (house) => { const k = storeyOf(house) / STOREY; return { lo: WIN.lo * k, hi: WIN.hi * k }; };

// --- Roofs ------------------------------------------------------------------------------------------------------------------
// (a triangle's height over a plan point by its plane, and whether the point lies in it)
function triAt(t, x, z) {
  const [ax, ay, az, bx, by, bz, cx, cy, cz] = t;
  const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
  if (Math.abs(d) < 1e-9) return null;
  const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, l3 = 1 - l1 - l2;
  return { y: l1 * ay + l2 * by + l3 * cy, inside: Math.min(l1, l2, l3) > -1e-6, worst: Math.min(l1, l2, l3) };
}
/** A pitched roof's height over a world point (its highest triangle there), or null outside it */
export function roofY(R, x, z) {
  let y = null;
  for (const t of R.tris) { const r = triAt(t, x, z); if (r && r.inside && (y === null || r.y > y)) y = r.y; }
  return y;
}
/** A pitched roof's height over a point by the nearest of its triangles' planes (inside it or just off its edge) */
export function roofNear(R, x, z) {
  let best = null;
  for (const t of R.tris) { const r = triAt(t, x, z); if (r && (!best || r.worst > best.worst + 1e-6 || (Math.abs(r.worst - best.worst) < 1e-6 && r.y > best.y))) best = r; }
  return best ? best.y : null;
}
/** A roof's triangles' outline edges (the edges no other of its triangles shares), [[x, y, z], [x, y, z]] each */
export function roofEdges(R) {
  const key = (x, z) => `${Math.round(x * 20)} ${Math.round(z * 20)}`;
  const count = new Map(), list = [];
  for (const t of R.tris) for (let i = 0; i < 3; i++) {
    const a = t.slice(i * 3, i * 3 + 3), b = t.slice(((i + 1) % 3) * 3, ((i + 1) % 3) * 3 + 3);
    const ka = key(a[0], a[2]), kb = key(b[0], b[2]), k = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
    count.set(k, (count.get(k) || 0) + 1);
    list.push([k, a, b]);
  }
  return list.filter(([k]) => count.get(k) === 1).map(([, a, b]) => [a, b]);
}

/** How high a part stands at a world point (the walls' top there): its flat roof, or its roof a step under it */
export function partTop(house, part, x, z) {
  if (part.top !== undefined) return part.top;
  const R = house.roofs[part.roof];
  const y = roofY(R, x, z) ?? roofNear(R, x, z);
  return y - 0.06;
}
/** Parts that stand as volumes (walls and a roof): not the balcony stacks and the decks */
export const solid = (part) => !part.stack && !part.deck;
/**
 * The outlines the player's walls stand on (js/landmarks.js SURVEYED_FOOTPRINTS), by OpenStreetMap id: the parts' union at
 * the ground, its loops apart (a house's annex, a neighbour the batch holds) under their own id; none for a house
 * OpenStreetMap does not have (js/in-den-bueelen.js gives it colliders of its own)
 */
export function groundOutlines(house) {
  if (!house.id) return new Map();
  const out = new Map([[house.id, [house.outline]]]);
  for (const id of house.also || []) out.set(id, []);
  for (const m of house.more || []) out.get(m.id).push(m.ring);
  return out;
}
/** All the rings of a house's outline */
export const outlineRings = (house) => [house.outline, ...(house.more || []).map((m) => m.ring)];
/** Is a point inside one of the street's houses? */
export const insideQuarter = (x, z) => HOUSES.some((h) => outlineRings(h).some((r) => pointInRing(r, x, z)) || h.parts.some((p) => solid(p) && pointInRing(p.ring, x, z)));

/**
 * A wall's frame from a segment (a, b) on a part's outline, turned so that it faces out of that part (its n leaving it:
 * over a lower part before it too)
 */
export function wallOut(house, a, b) {
  const F = wallFrame(a, b), o = onWall(F, F.len / 2, 0.4), i = onWall(F, F.len / 2, -0.4);
  const near = (r, p) => r.some(([x, z]) => Math.hypot(x - p[0], z - p[1]) < 0.05);
  const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const own = house.parts.filter((p) => solid(p) && near(p.ring, a) && near(p.ring, b)).sort((p, q) => partTop(house, q, ...m) - partTop(house, p, ...m));
  // (it faces out of the highest part it belongs to: that part not before it, a solid part behind it)
  const all = house.parts.filter(solid), top = own.length ? own[0] : null;
  const ahead = top ? pointInRing(top.ring, ...o) : false, behind = all.some((p) => pointInRing(p.ring, ...i));
  if (top && pointInRing(top.ring, ...i) && !ahead) return F;
  if (top && ahead && !pointInRing(top.ring, ...i)) return wallFrame(b, a);
  return behind && !ahead && !all.some((p) => p !== top && pointInRing(p.ring, ...o) && !pointInRing(p.ring, ...i) && partTop(house, p, ...o) > partTop(house, top || p, ...m)) ? F : wallFrame(b, a);
}

/** The camera spots for a look at the houses (world [px, py, pz, tx, ty, tz]) */
export const VIEWS = {
  bueelen: [1850, 62, -225, 1880, 68, -300], dischmastrasse: [1375, 8, -325, 1410, 9, -278], duchliweg: [1440, 8, -395, 1450, 6, -455],
  mattawald: [1495, 95, -775, 1465, 82, -815], ischlag: [2195, 245, -655, 2222, 254, -687]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
