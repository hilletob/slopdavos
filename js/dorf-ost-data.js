// The houses of Davos Dorf east of the Bahnhofstrasse (js/dorf-ost.js): the flats of 2003–2013 along the Mühlestrasse from
// the level crossing to the Plonta Chesa, the chalets and the pink house further up it to the Klinik Valbella, the blocks of
// the 1960s on the Goristrasse with the garage's hall and the workshop, the flats of 1900–2020 on the upper Museumstrasse,
// and the farmhouses, barns and new chalets on the Bedraweg: forty-six houses, a garage and a shed OpenStreetMap lacks, by
// hand in one module, each its surveyed volumes, its roofs and its look. Pure data and frame maths, shared by the browser
// module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them; a house the survey has in several pitched batches as one part per
// batch), the pitched roofs its own triangles as the survey has them, heights in the world frame (y = m a.s.l. − 1558,
// js/davos-frame.js; x east, z south). Two batches hold two houses each (Mühlestrasse 5a and 5b, Museumstrasse 19 and 19a):
// they are cut on OpenStreetMap's party walls, moved onto the survey's jogs. Names, years and storeys from the Swiss
// building register. Street photographs (Mapillary, 2013–2025) show the Mühlestrasse's row, 5a/5b, 9, 11a and 15, the pink
// house, the Chesa Zundra and the Bedraweg; a web search for each address and name found holiday-flat photographs of Mühlestrasse 1, 1a, 3a and 5a, the
// Schiablick, the Bedra and the Chesa Zundra, and one of Bedraweg 14a; the other looks are
// guessed after the quarter's style, and each house's note says which. Mühlestrasse 20 (w127034286) has no volume in the
// survey and is left out.
// The quarter: cream and white flats of today with dark frames and glass balconies, white blocks of the 1960s with balcony
// bands, flat-roofed houses of the sanatorium years, chalets with red-brown boards, logs and barns up the Bedraweg.
import { lowerHouses } from './house-heights.js';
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
  sage: [0.15, 0.2, 0.14], concrete: [0.3, 0.29, 0.27]
};
// The shutters' kinds (the walls' material draws them beside every window): none, green, white, brown, red; 5: none and
// the frames anthracite (the houses of today)
export const SHUTTERS = { none: 0, green: 1, white: 2, brown: 3, red: 4, dark: 5 };

/**
 * Each house: `id` (OpenStreetMap; null for the garage row it does not have), `name`, `exclude` (swissBUILDINGS3D's
 * batches' centres, r 3), `floor` (its storeys' grid: the ground floor's foot), `storey` (its storeys' height, the window
 * grid scaled to it), `base` (how far down its walls reach), `colour` (its render), `bands` ([yTop, colour]: a colour
 * under yTop), `shutters`, `bay` (its bays' spacing as a share of BAY), `plinth` (the grey render along its foot, m over
 * the ground), `timber` ({ from, colour }: boards over `from`), `parts` ({ ring, top } flat-roofed; { ring, roof: i }
 * under its pitched roof `roofs[i]`; `stack`: a stack of balconies on the storeys' feet up to `top`, no walls; `deck`: a
 * terrace at the ground, its slab only; `railing` round a flat roof), `roofs` ({ tris: [x, y, z] × 3 each, the survey's
 * own, skin: 'roof' (dark), 'brown' or 'tiles' }), `steps` (walls standing between roofs, as surveyed), `outline` (the
 * parts' union at the ground: the player's walls, js/landmarks.js), `cornice` (an eaves slab round flat roofs: { out,
 * thick, colour }), `balconies` ({ on: a stretch of a wall, s0, s1, floors, depth, rail }), `doors` ({ on, s, w, colour,
 * garage?, h: a garage door's height }), `chimneys` ([x, z, y top]), `larch` (bands of larch boards between the
 * windows, every second bay).
 */
const C = COLOURS;
export const HOUSES = [
  {
    // the flat-roofed house by the railway's level crossing north of the Mühlestrasse (no address in the register): three
    // storeys of off-white render under a wide eaves slab, metal balconies on the south-west; the street photographs from
    // the crossing show it only behind trees, so its look is the neighbours'
    id: 'w117012328', name: 'the house by the level crossing',
    exclude: [{ x: 860.7, z: -1447.5, r: 3 }],
    floor: -3.76, storey: 2.91, base: -4.81, colour: C.offWhite, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[867.23, -1433.63], [877.12, -1447], [855.79, -1462.76], [844.24, -1447.13], [849.11, -1443.53], [851.01, -1446.11], [862.44, -1437.79], [860.47, -1435.13], [864.51, -1432.15], [866.18, -1434.41]], top: 5.28 }
    ],
    roofs: [],
    outline: [[867.23, -1433.63], [877.12, -1447], [855.79, -1462.76], [844.24, -1447.13], [849.11, -1443.53], [851.01, -1446.11], [862.44, -1437.79], [860.47, -1435.13], [864.51, -1432.15], [866.18, -1434.41]],
    cornice: { out: 0.6, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[844.24, -1447.13], [849.11, -1443.53]], s0: 0.5, s1: 5.5, floors: [-0.85, 2.06], depth: 1.5, rail: 'metal' },
      { on: [[851.01, -1446.11], [862.44, -1437.79]], s0: 0.5, s1: 13.5, floors: [-0.85, 2.06], depth: 1.5, rail: 'metal' },
      { on: [[860.47, -1435.13], [864.51, -1432.15]], s0: 0.5, s1: 4.5, floors: [-0.85, 2.06], depth: 1.5, rail: 'metal' }
    ],
    doors: [
      { on: [[877.12, -1447], [855.79, -1462.76]], s: 13.26, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // Mühlestrasse 1 (2003): flats, white render, blue-grey frames and blinds, a set-back top storey under a thin roof
    // slab, deep balconies with fronts of frosted glass on the south-west (its holiday flats' photographs and the street
    // photographs of the row, sure)
    id: 'w116881224', name: 'the flats at Mühlestrasse 1',
    exclude: [{ x: 904.8, z: -1485.3, r: 3 }, { x: 891.7, z: -1487.5, r: 3 }],
    floor: -0.52, storey: 3.11, base: -1.57, colour: C.white, shutters: SHUTTERS.dark, bay: 1.15, plinth: 0.35,
    modern: true,
    parts: [
      { ring: [[900.37, -1479.44], [907.29, -1477.98], [909.89, -1490.31], [899.53, -1492.5], [899.26, -1491.22], [900.83, -1490.89], [899.6, -1485.09], [901.48, -1484.7]], top: 11.89 },
      { ring: [[896, -1492.41], [901.42, -1491.27], [900.2, -1485.48], [902.07, -1485.09], [900.67, -1478.47], [881.49, -1482.51], [884.43, -1496.44], [896.32, -1493.93]], top: 15.32 }
    ],
    roofs: [],
    outline: [[900.85, -1479.34], [907.29, -1477.98], [909.89, -1490.31], [899.53, -1492.5], [899.36, -1491.7], [896, -1492.41], [896.32, -1493.93], [884.43, -1496.44], [881.49, -1482.51], [900.67, -1478.47]],
    cornice: { out: 0.25, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[900.37, -1479.44], [907.29, -1477.98]], s0: 0.5, s1: 6.5, floors: [2.59, 5.7, 8.81], depth: 2.2, rail: 'glass' },
      { on: [[881.49, -1482.51], [900.67, -1478.47]], s0: 0.5, s1: 19, floors: [2.59, 5.7, 8.81, 11.92], depth: 2.2, rail: 'glass' }
    ],
    doors: [
      { on: [[884.43, -1496.44], [881.49, -1482.51]], s: 7.12, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // Mühlestrasse 1a (2004): as number 1, its top storey set back on the south (street photographs from the west, 2019,
    // sure)
    id: 'w116881197', name: 'the flats at Mühlestrasse 1a',
    exclude: [{ x: 920.2, z: -1510.5, r: 3 }],
    floor: -0.29, storey: 2.94, base: -1.34, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1.15, plinth: 0.35,
    modern: true,
    parts: [
      { ring: [[909.14, -1511.64], [910.48, -1511.35], [909.61, -1507.25], [923.82, -1504.22], [926.43, -1516.48], [932.58, -1515.17], [929.44, -1500.39], [907.73, -1505.01]], top: 11.34 },
      { ring: [[908.38, -1511.8], [910.48, -1511.35], [909.61, -1507.25], [923.82, -1504.22], [926.56, -1517.08], [910.24, -1520.55]], top: 14.69 }
    ],
    roofs: [],
    outline: [[907.73, -1505.01], [929.44, -1500.39], [932.58, -1515.17], [926.43, -1516.48], [926.56, -1517.08], [910.24, -1520.55], [908.38, -1511.8], [909.14, -1511.64]],
    cornice: { out: 0.25, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[907.73, -1505.01], [929.44, -1500.39]], s0: 10.25, s1: 21.5, floors: [2.65], depth: 2.2, rail: 'glass' },
      { on: [[907.73, -1505.01], [929.44, -1500.39]], s0: 0.5, s1: 21.5, floors: [5.59, 8.53], depth: 2.2, rail: 'glass' }
    ],
    doors: [
      { on: [[909.14, -1511.64], [907.73, -1505.01]], s: 3.39, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // Mühlestrasse 3a (2003): as the row, off-white render, balconies of frosted glass (the holiday flats' photographs of
    // the Mühlestrasse 3a, sure)
    id: 'w116881235', name: 'the flats at Mühlestrasse 3a',
    exclude: [{ x: 938.5, z: -1477.4, r: 3 }],
    floor: -2.3, storey: 2.98, base: -3.35, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1.15, plinth: 0.35,
    modern: true,
    parts: [
      { ring: [[941.28, -1484.17], [949.51, -1482.43], [946.53, -1468.32], [927.36, -1472.36], [930.34, -1486.47], [934.86, -1485.52], [935, -1486.21], [941.43, -1484.85]], top: 9.93 }
    ],
    roofs: [],
    outline: [[941.28, -1484.17], [949.51, -1482.43], [946.53, -1468.32], [927.36, -1472.36], [930.34, -1486.47], [934.86, -1485.52], [935, -1486.21], [941.43, -1484.85]],
    cornice: { out: 0.25, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[927.36, -1472.36], [946.53, -1468.32]], s0: 0.5, s1: 19, floors: [0.68, 3.66, 6.64], depth: 2.2, rail: 'glass' }
    ],
    doors: [
      { on: [[946.53, -1468.32], [949.51, -1482.43]], s: 7.21, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // Mühlestrasse 5a (2011): white render with bands of larch boards between the windows, a flat roof (street photographs
    // from the north-west of 2013–2025, sure)
    id: 'w1527437012', name: 'the flats at Mühlestrasse 5a',
    exclude: [{ x: 963.6, z: -1392.1, r: 3 }],
    floor: -3.87, storey: 2.93, base: -4.92, colour: C.white, shutters: SHUTTERS.dark, bay: 1.15, plinth: 0.35,
    modern: true,
    larch: true,
    parts: [
      { ring: [[949.8, -1417.5], [971.8, -1402.7], [966.6, -1395], [960.5, -1389.5], [940.1, -1403.3]], top: 11.09 }
    ],
    roofs: [],
    outline: [[949.8, -1417.5], [971.8, -1402.7], [966.6, -1395], [960.5, -1389.5], [940.1, -1403.3]],
    cornice: { out: 0.15, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[940.1, -1403.3], [960.5, -1389.5]], s0: 0.5, s1: 24, floors: [-0.94, 1.99, 4.92, 7.85], depth: 1.8, rail: 'glass' },
      { on: [[960.5, -1389.5], [966.6, -1395]], s0: 0.5, s1: 7.5, floors: [-0.94, 1.99, 4.92, 7.85], depth: 1.8, rail: 'glass' },
      { on: [[966.6, -1395], [971.8, -1402.7]], s0: 0.5, s1: 8.75, floors: [-0.94, 1.99, 4.92, 7.85], depth: 1.8, rail: 'glass' }
    ],
    doors: [
      { on: [[949.8, -1417.5], [940.1, -1403.3]], s: 8.6, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // Mühlestrasse 3b (2004): the row's smallest, white render, balconies of frosted glass (web photographs of the row
    // from the south, fairly sure it is among them)
    id: 'w116881241', name: 'the flats at Mühlestrasse 3b',
    exclude: [{ x: 959.6, z: -1499.1, r: 3 }],
    floor: -2.28, storey: 2.91, base: -3.33, colour: C.white, shutters: SHUTTERS.dark, bay: 1.15, plinth: 0.35,
    modern: true,
    parts: [
      { ring: [[948.61, -1493.78], [951.68, -1508.34], [970.62, -1504.35], [967.55, -1489.79]], top: 9.66 }
    ],
    roofs: [],
    outline: [[948.61, -1493.78], [951.68, -1508.34], [970.62, -1504.35], [967.55, -1489.79]],
    cornice: { out: 0.25, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[948.61, -1493.78], [967.55, -1489.79]], s0: 8.5, s1: 18.75, floors: [0.63], depth: 2.2, rail: 'glass' },
      { on: [[948.61, -1493.78], [967.55, -1489.79]], s0: 0.5, s1: 18.75, floors: [3.54, 6.45], depth: 2.2, rail: 'glass' }
    ],
    doors: [
      { on: [[967.55, -1489.79], [970.62, -1504.35]], s: 7.44, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // Mühlestrasse 5b (2011): as 5a, the same batch of the survey (street photographs from the north-west, sure)
    id: 'w213404321', name: 'the flats at Mühlestrasse 5b',
    exclude: [],
    floor: -3.9, storey: 2.94, base: -4.95, colour: C.white, shutters: SHUTTERS.dark, bay: 1.15, plinth: 0.35,
    modern: true,
    larch: true,
    parts: [
      { ring: [[966.6, -1395], [987, -1381.2], [977.1, -1366.6], [955.1, -1381.5], [960.5, -1389.5]], top: 11.09 }
    ],
    roofs: [],
    outline: [[966.6, -1395], [987, -1381.2], [977.1, -1366.6], [955.1, -1381.5], [960.5, -1389.5]],
    cornice: { out: 0.15, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[955.1, -1381.5], [977.1, -1366.6]], s0: 0.5, s1: 26, floors: [-0.96, 1.98, 4.92, 7.86], depth: 1.8, rail: 'glass' },
      { on: [[977.1, -1366.6], [987, -1381.2]], s0: 0.5, s1: 17, floors: [-0.96, 1.98, 4.92, 7.86], depth: 1.8, rail: 'glass' }
    ],
    doors: [
      { on: [[955.1, -1381.5], [977.1, -1366.6]], s: 13.29, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // Mühlestrasse 12 (2013): flats, light grey render, glass balconies, the garage's low roof before it; no photograph
    // found
    id: 'w117012259', name: 'the flats at Mühlestrasse 12',
    exclude: [{ x: 967.1, z: -1290.5, r: 3 }, { x: 971.9, z: -1300.3, r: 3 }],
    floor: -5.35, storey: 2.87, base: -6.4, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 1.15, plinth: 0.35,
    timber: { from: 6.13, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[960.2, -1297.46], [960.35, -1297.37], [960.17, -1297.1], [975.9, -1287.04], [974.98, -1283.59], [958.21, -1294.34]], top: 1.17 },
      { ring: [[958.79, -1296.79], [970.73, -1315.46], [984.92, -1306.39], [976.95, -1285.18]], top: 9.29 }
    ],
    roofs: [],
    outline: [[958.21, -1294.34], [974.98, -1283.59], [975.63, -1286.02], [976.95, -1285.18], [984.92, -1306.39], [970.73, -1315.46], [958.79, -1296.79], [959.49, -1296.34]],
    cornice: { out: 0.25, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[958.21, -1294.34], [974.98, -1283.59]], s0: 0.5, s1: 19.25, floors: [-2.48], depth: 1.8, rail: 'glass' },
      { on: [[976.95, -1285.18], [984.92, -1306.39]], s0: 0.5, s1: 22, floors: [-2.48, 0.39, 3.26, 6.13], depth: 1.8, rail: 'glass' },
      { on: [[958.79, -1296.79], [976.95, -1285.18]], s0: 0.5, s1: 21, floors: [3.26, 6.13], depth: 1.8, rail: 'glass' }
    ],
    doors: [
      { on: [[976.95, -1285.18], [984.92, -1306.39]], s: 11.33, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // Museumstrasse 2, the Plonta Chesa (1968): flats and shops, white render under brown roofs, the top storey in logs, a
    // low flat-roofed shop wing to the east. In the notch the survey leaves between its two roofs stands a cross gable
    // with a glazed front under a wide roof, the main eaves running on before it (street photographs from the west of
    // 2013–14, SWISSIMAGE; its ridge and slopes from swissSURFACE3D, sure); the gastro mission's
    // door before its south-west wall stays free
    id: 'w127034529', name: 'the Plonta Chesa',
    exclude: [{ x: 1025.9, z: -1362.6, r: 3 }, { x: 1020.2, z: -1353.7, r: 3 }, { x: 1015.6, z: -1356.1, r: 3 }, { x: 1023.7, z: -1350.3, r: 3 }, { x: 1012.9, z: -1350.2, r: 3 }],
    floor: -3.6, storey: 3.13, base: -4.65, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 2.66, colour: C.logs },
    parts: [
      { ring: [[1025.88, -1357.51], [1029.94, -1362.61], [1024.8, -1366.71], [1021.12, -1362.09]], roof: 0 },
      { ring: [[1016.07, -1354.2], [1021.7, -1361.55], [1025.6, -1358.57], [1015.69, -1345.65], [1013.47, -1347.35]], roof: 1 },
      { ring: [[1013.47, -1347.35], [1007.77, -1351.73], [1017.72, -1364.7], [1023.42, -1360.33]], roof: 2 },
      { ring: [[1023.79, -1359.95], [1025.6, -1358.57], [1015.69, -1345.65], [1013.89, -1347.03], [1013.19, -1346.12], [1015.31, -1344.5], [1022.28, -1340.24], [1023.84, -1340.32], [1034.13, -1353.75], [1028.93, -1357.74], [1028.29, -1356.92], [1023.99, -1360.21]], top: 2.94, colour: C.offWhite },
      { ring: [[1010.07, -1350.16], [1014.99, -1346.38], [1016.97, -1348.96], [1016.61, -1353.58], [1011.96, -1352.62]], roof: 3, closed: true }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [1026.98, 3.04, -1357.3, 1026.2, 3.04, -1357.92, 1026.67, 2.86, -1356.91],
        [1026.67, 2.86, -1356.91, 1026.2, 3.04, -1357.92, 1025.88, 2.86, -1357.51],
        [1025.19, 2.85, -1358.04, 1025.88, 2.86, -1357.51, 1025.52, 3.04, -1358.46],
        [1025.88, 2.86, -1357.51, 1026.2, 3.04, -1357.92, 1025.52, 3.04, -1358.46],
        [1031.35, 1.69, -1362.76, 1026.2, 3.04, -1357.92, 1026.98, 3.04, -1357.3],
        [1025.52, 3.04, -1358.46, 1026.2, 3.04, -1357.92, 1025.6, 3.02, -1358.57],
        [1026.2, 3.04, -1357.92, 1031.35, 1.69, -1362.76, 1025.6, 3.02, -1358.57],
        [1023.38, 3.03, -1360.27, 1025.6, 3.02, -1358.57, 1023.42, 3.02, -1360.33],
        [1025.6, 3.02, -1358.57, 1031.35, 1.69, -1362.76, 1023.42, 3.02, -1360.33],
        [1031.35, 1.69, -1362.76, 1024.65, 1.69, -1368.11, 1023.42, 3.02, -1360.33],
        [1023.42, 3.02, -1360.33, 1024.65, 1.69, -1368.11, 1021.12, 3.03, -1362.09],
        [1021.12, 3.03, -1362.09, 1024.65, 1.69, -1368.11, 1020.33, 3.03, -1362.7]
      ]
    }, {
      skin: 'brown',
      tris: [
        [1013.47, 6.87, -1347.35, 1014.27, 6.87, -1346.74, 1013.57, 6.93, -1347.47],
        [1013.57, 6.93, -1347.47, 1014.27, 6.87, -1346.74, 1014.99, 6.93, -1346.38],
        [1014.27, 6.87, -1346.74, 1013.66, 6.47, -1345.95, 1014.99, 6.93, -1346.38],
        [1013.66, 6.47, -1345.95, 1015.88, 6.47, -1344.25, 1014.99, 6.93, -1346.38],
        [1014.99, 6.93, -1346.38, 1015.88, 6.47, -1344.25, 1016.96, 8.22, -1348.96],
        [1016.96, 8.22, -1348.96, 1020.8, 10.2, -1352.3, 1017, 9.18, -1351.96],
        [1017, 9.18, -1351.96, 1020.8, 10.2, -1352.3, 1017.74, 9.66, -1352.92],
        [1020.8, 10.2, -1352.3, 1016.9, 10.2, -1355.29, 1017.74, 9.66, -1352.92],
        [1017.02, 9.66, -1353.48, 1017.74, 9.66, -1352.92, 1017.03, 9.78, -1353.84],
        [1017.74, 9.66, -1352.92, 1016.9, 10.2, -1355.29, 1017.03, 9.78, -1353.84],
        [1016.66, 9.66, -1353.75, 1017.03, 9.78, -1353.84, 1016.07, 9.66, -1354.2],
        [1017.03, 9.78, -1353.84, 1016.9, 10.2, -1355.29, 1016.07, 9.66, -1354.2],
        [1015.28, 9.66, -1354.81, 1016.07, 9.66, -1354.2, 1016.11, 10.2, -1355.9],
        [1016.07, 9.66, -1354.2, 1016.9, 10.2, -1355.29, 1016.11, 10.2, -1355.9],
        [1016.11, 10.2, -1355.9, 1016.9, 10.2, -1355.29, 1021.52, 6.7, -1362.95],
        [1021.52, 6.7, -1362.95, 1016.9, 10.2, -1355.29, 1027, 6.7, -1358.75],
        [1016.9, 10.2, -1355.29, 1020.8, 10.2, -1352.3, 1027, 6.7, -1358.75],
        [1027, 6.7, -1358.75, 1020.8, 10.2, -1352.3, 1021.59, 10.2, -1351.69],
        [1020.8, 10.2, -1352.3, 1016.96, 8.22, -1348.96, 1021.59, 10.2, -1351.69],
        [1016.96, 8.22, -1348.96, 1015.88, 6.47, -1344.25, 1021.59, 10.2, -1351.69]
      ]
    }, {
      skin: 'brown',
      tris: [
        [1011.25, 9.56, -1357.9, 1012.04, 9.56, -1357.3, 1017.53, 5.77, -1366.1],
        [1024.17, 6.17, -1359.66, 1024.82, 5.77, -1360.51, 1023.38, 6.17, -1360.27],
        [1023.38, 6.17, -1360.27, 1024.82, 5.77, -1360.51, 1021.7, 6.17, -1361.55],
        [1024.82, 5.77, -1360.51, 1017.53, 5.77, -1366.1, 1021.7, 6.17, -1361.55],
        [1017.53, 5.77, -1366.1, 1012.04, 9.56, -1357.3, 1021.7, 6.17, -1361.55],
        [1021.7, 6.17, -1361.55, 1012.04, 9.56, -1357.3, 1016.89, 9.07, -1355.27],
        [1016.77, 9.14, -1355.12, 1016.89, 9.07, -1355.27, 1016.68, 9.14, -1355.19],
        [1016.89, 9.07, -1355.27, 1012.04, 9.56, -1357.3, 1016.68, 9.14, -1355.19],
        [1012.04, 9.56, -1357.3, 1015.28, 9.56, -1354.81, 1016.68, 9.14, -1355.19],
        [1016.68, 9.14, -1355.19, 1015.28, 9.56, -1354.81, 1016.67, 9.2, -1354.99],
        [1016.67, 9.2, -1354.99, 1015.28, 9.56, -1354.81, 1016.07, 9.56, -1354.2],
        [1016.66, 9.56, -1353.75, 1016.07, 9.56, -1354.2, 1011.97, 8.08, -1352.64],
        [1016.07, 9.56, -1354.2, 1015.28, 9.56, -1354.81, 1011.97, 8.08, -1352.64],
        [1015.28, 9.56, -1354.81, 1012.04, 9.56, -1357.3, 1011.97, 8.08, -1352.64],
        [1012.04, 9.56, -1357.3, 1011.25, 9.56, -1357.9, 1011.97, 8.08, -1352.64],
        [1011.25, 9.56, -1357.9, 1006.37, 6.37, -1351.54, 1011.97, 8.08, -1352.64],
        [1011.97, 8.08, -1352.64, 1006.37, 6.37, -1351.54, 1010.07, 6.83, -1350.16],
        [1006.37, 6.37, -1351.54, 1010.4, 6.37, -1348.45, 1010.07, 6.83, -1350.16],
        [1010.07, 6.83, -1350.16, 1010.4, 6.37, -1348.45, 1013.57, 6.83, -1347.47],
        [1013.57, 6.83, -1347.47, 1010.4, 6.37, -1348.45, 1013.47, 6.77, -1347.35],
        [1010.4, 6.37, -1348.45, 1013.66, 6.37, -1345.95, 1013.47, 6.77, -1347.35],
        [1013.47, 6.77, -1347.35, 1013.66, 6.37, -1345.95, 1014.27, 6.77, -1346.74],
        [1017.74, 9.56, -1352.92, 1017.02, 9.56, -1353.48, 1017, 9.08, -1351.96]
      ]
    }, {
      // (the cross gable's; its back edges run in under the main roofs)
      skin: 'brown',
      tris: [
        [1011.86, 9.6, -1347.4, 1008.41, 7.9, -1350.05, 1010.88, 7.9, -1353.26],
        [1011.86, 9.6, -1347.4, 1010.88, 7.9, -1353.26, 1016.73, 9.6, -1353.74],
        [1011.86, 9.6, -1347.4, 1015.31, 7.9, -1344.75, 1017.78, 7.9, -1347.96],
        [1011.86, 9.6, -1347.4, 1017.78, 7.9, -1347.96, 1017.56, 9.21, -1353.17],
        [1011.86, 9.6, -1347.4, 1017.56, 9.21, -1353.17, 1016.73, 9.6, -1353.74]
      ]
    }],
    glazing: [
      { on: [[1010.07, -1350.16], [1014.99, -1346.38]], s0: 0.35, s1: 5.85, y0: 7.2, y1: 8.2, peak: 0.95 }
    ],
    cliffs: [
      [1016.11, -1355.9, 1015.28, -1354.81, 10.2, 9.66, 9.06, 9.56],
      [1021.52, -1362.95, 1016.11, -1355.9, 6.7, 10.2, 5.8, 9.06],
      [1027, -1358.75, 1021.52, -1362.95, 6.7, 6.7, 2.8, 2.83],
      [1024.82, -1360.51, 1017.53, -1366.1, 5.77, 5.77, 2.8, 2.81]
    ],
    outline: [[1026.5, -1358.29], [1029.94, -1362.61], [1024.8, -1366.71], [1021.12, -1362.09], [1017.72, -1364.7], [1007.77, -1351.73], [1013.51, -1347.32], [1013.6, -1347.2], [1013.69, -1347.18], [1013.89, -1347.03], [1013.19, -1346.12], [1015.31, -1344.5], [1022.28, -1340.24], [1023.84, -1340.32], [1034.13, -1353.75], [1028.93, -1357.74], [1028.29, -1356.92]],
    balconies: [
      { on: [[1007.77, -1351.73], [1013.47, -1347.35]], s0: 0.5, s1: 6.5, floors: [-0.47, 2.66], depth: 1.3, rail: 'timber' },
      { on: [[1015.31, -1344.5], [1022.28, -1340.24]], s0: 0.5, s1: 7.5, floors: [-0.47], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1017.72, -1364.7], [1007.77, -1351.73]], s: 8.17, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1012.97, -1355.44, 10.46]]
  },
  {
    // Flüelastrasse 2.2, a garage hall (Einstellhalle): white walls, a row of doors, a flat roof (the street photographs
    // of 2019 show the white halls of the garage beside it, fairly sure)
    id: 'w127034400', name: 'the garage hall on the Flüelastrasse',
    exclude: [{ x: 1024.4, z: -1689.2, r: 3 }],
    floor: 1.45, storey: 2.65, base: 0.4, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1016.86, -1687.09], [1020.85, -1699.63], [1031.71, -1696.17], [1026.12, -1678.61], [1019.49, -1680.72]], top: 9.45 }
    ],
    roofs: [],
    outline: [[1016.86, -1687.09], [1020.85, -1699.63], [1031.71, -1696.17], [1026.12, -1678.61], [1019.49, -1680.72]],
    cornice: { out: 0.3, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[1026.12, -1678.61], [1031.71, -1696.17]], s: 2.81, w: 2.6, h: 2.1, colour: [0.34, 0.35, 0.36], garage: true },
      { on: [[1026.12, -1678.61], [1031.71, -1696.17]], s: 6.01, w: 2.6, h: 2.1, colour: [0.34, 0.35, 0.36], garage: true },
      { on: [[1026.12, -1678.61], [1031.71, -1696.17]], s: 9.21, w: 2.6, h: 2.1, colour: [0.34, 0.35, 0.36], garage: true },
      { on: [[1026.12, -1678.61], [1031.71, -1696.17]], s: 12.41, w: 2.6, h: 2.1, colour: [0.34, 0.35, 0.36], garage: true },
      { on: [[1026.12, -1678.61], [1031.71, -1696.17]], s: 15.61, w: 2.6, h: 2.1, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  },
  {
    // a block of the 1960s on the Goristrasse (no address in the register): five storeys, light grey render, metal balcony
    // bands on the south; no photograph found
    id: 'w127034251', name: 'the block on the Goristrasse',
    exclude: [{ x: 1055.1, z: -1651.5, r: 3 }],
    floor: -1.14, storey: 2.66, base: -2.19, colour: C.lightGrey, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1058.05, -1658.34], [1058.52, -1662.08], [1067.22, -1660.99], [1064.99, -1643.19], [1061.12, -1643.68], [1060.94, -1642.25], [1052.58, -1643.29], [1052.27, -1640.87], [1043.01, -1642.03], [1045.25, -1659.94]], top: 15.15 }
    ],
    roofs: [],
    outline: [[1058.05, -1658.34], [1058.52, -1662.08], [1067.22, -1660.99], [1064.99, -1643.19], [1061.12, -1643.68], [1060.94, -1642.25], [1052.58, -1643.29], [1052.27, -1640.87], [1043.01, -1642.03], [1045.25, -1659.94]],
    cornice: { out: 0.4, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[1043.01, -1642.03], [1052.27, -1640.87]], s0: 0.5, s1: 8.75, floors: [1.52, 4.18, 6.84, 9.5, 12.16], depth: 1.6, rail: 'metal' },
      { on: [[1052.58, -1643.29], [1060.94, -1642.25]], s0: 0.5, s1: 7.75, floors: [1.52, 4.18, 6.84, 9.5, 12.16], depth: 1.6, rail: 'metal' }
    ],
    doors: [
      { on: [[1064.99, -1643.19], [1067.22, -1660.99]], s: 8.97, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // Museumstrasse 17 (1900): a flat-roofed house of the sanatorium years, ochre render, green shutters, balconies of
    // boards on the south; no photograph found
    id: 'w127034462', name: 'the house at Museumstrasse 17',
    exclude: [{ x: 1056.9, z: -1574, r: 3 }],
    floor: -2.24, storey: 3.09, base: -3.29, colour: C.ochre, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1066.61, -1564.7], [1069.41, -1578.85], [1047.23, -1583.24], [1044.43, -1569.09]], top: 13.5 }
    ],
    roofs: [],
    outline: [[1066.61, -1564.7], [1069.41, -1578.85], [1047.23, -1583.24], [1044.43, -1569.09]],
    cornice: { out: 0.6, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[1066.61, -1564.7], [1069.41, -1578.85]], s0: 0.5, s1: 13.75, floors: [0.85, 3.94, 7.03, 10.12], depth: 1.5, rail: 'timberWhite' },
      { on: [[1044.43, -1569.09], [1066.61, -1564.7]], s0: 0.5, s1: 22, floors: [0.85, 3.94, 7.03, 10.12], depth: 1.5, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[1066.61, -1564.7], [1069.41, -1578.85]], s: 7.21, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // Museumstrasse 21 (1900): as its neighbour at 17, pale pink render; no photograph found
    id: 'w127034381', name: 'the house at Museumstrasse 21',
    exclude: [{ x: 1052.5, z: -1613.4, r: 3 }],
    floor: -2.42, storey: 2.7, base: -3.47, colour: C.palePink, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1062.23, -1603.64], [1065.19, -1618.62], [1042.67, -1623.07], [1039.71, -1608.1]], top: 14.06 }
    ],
    roofs: [],
    outline: [[1062.23, -1603.64], [1065.19, -1618.62], [1042.67, -1623.07], [1039.71, -1608.1]],
    cornice: { out: 0.6, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[1062.23, -1603.64], [1065.19, -1618.62]], s0: 0.5, s1: 14.75, floors: [0.28, 2.98, 5.68, 8.38, 11.08], depth: 1.5, rail: 'timberWhite' },
      { on: [[1039.71, -1608.1], [1062.23, -1603.64]], s0: 0.5, s1: 22.25, floors: [0.28, 2.98, 5.68, 8.38, 11.08], depth: 1.5, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[1062.23, -1603.64], [1065.19, -1618.62]], s: 7.63, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // Goristrasse 4, the Schiablick: five storeys of beige render under a thin white eaves slab, stacked balconies with
    // parapets of render at its corners (its holiday flats' photographs and a street photograph of 2019 behind the
    // garage's showroom, sure)
    id: 'w127034485', name: 'the house Schiablick',
    exclude: [{ x: 1065.4, z: -1691.1, r: 3 }],
    floor: -0.54, storey: 3.14, base: -1.59, colour: C.beige, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1050.98, -1698.2], [1068.44, -1698.92], [1068.52, -1697.09], [1079.2, -1697.54], [1079.76, -1683.94], [1075.12, -1683.74], [1075.05, -1685.3], [1072.13, -1685.17], [1072.19, -1683.62], [1067.82, -1683.44], [1067.77, -1684.83], [1065.27, -1684.72], [1065.2, -1686.41], [1063.1, -1686.33], [1063.16, -1684.95], [1059.19, -1684.79], [1059.12, -1686.38], [1056.19, -1686.26], [1056.25, -1685], [1051.54, -1684.8]], top: 15.45 }
    ],
    roofs: [],
    outline: [[1050.98, -1698.2], [1068.44, -1698.92], [1068.52, -1697.09], [1079.2, -1697.54], [1079.76, -1683.94], [1075.12, -1683.74], [1075.05, -1685.3], [1072.13, -1685.17], [1072.19, -1683.62], [1067.82, -1683.44], [1067.77, -1684.83], [1065.27, -1684.72], [1065.2, -1686.41], [1063.1, -1686.33], [1063.16, -1684.95], [1059.19, -1684.79], [1059.12, -1686.38], [1056.19, -1686.26], [1056.25, -1685], [1051.54, -1684.8]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[1051.54, -1684.8], [1056.25, -1685]], s0: 0.5, s1: 4, floors: [5.74, 8.88, 12.02], depth: 1.6, rail: 'render' },
      { on: [[1067.82, -1683.44], [1072.19, -1683.62]], s0: 1.25, s1: 3.75, floors: [2.6], depth: 1.6, rail: 'render' },
      { on: [[1067.82, -1683.44], [1072.19, -1683.62]], s0: 0.5, s1: 3.75, floors: [5.74, 8.88, 12.02], depth: 1.6, rail: 'render' },
      { on: [[1075.12, -1683.74], [1079.76, -1683.94]], s0: 0.5, s1: 4, floors: [2.6, 5.74, 8.88, 12.02], depth: 1.6, rail: 'render' },
      { on: [[1050.98, -1698.2], [1051.54, -1684.8]], s0: 0.5, s1: 12.5, floors: [2.6], depth: 1.6, rail: 'render' },
      { on: [[1050.98, -1698.2], [1051.54, -1684.8]], s0: 0.5, s1: 12.75, floors: [5.74, 8.88, 12.02], depth: 1.6, rail: 'render' }
    ],
    doors: [
      { on: [[1079.76, -1683.94], [1079.2, -1697.54]], s: 6.81, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // Mühlestrasse 18 (2008): flats, white render, larch on the top storey, a slate roof, glass balconies; no photograph
    // found
    id: 'w539187165', name: 'the flats at Mühlestrasse 18',
    exclude: [{ x: 1071.4, z: -1247.3, r: 3 }],
    floor: -4.35, storey: 2.73, base: -5.4, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1.15, plinth: 0.35,
    timber: { from: 3.84, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[1083.21, -1254.95], [1073.14, -1258.61], [1071.37, -1253.73], [1065.73, -1255.78], [1059.75, -1239.33], [1077.6, -1236.07]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1068.27, 11.24, -1236.76, 1068.62, 11.24, -1237.71, 1058.4, 6.45, -1238.56],
        [1065.13, 6.45, -1257.06, 1058.4, 6.45, -1238.56, 1070.77, 9.36, -1255.01],
        [1058.4, 6.45, -1238.56, 1068.62, 11.24, -1237.71, 1070.77, 9.36, -1255.01],
        [1068.62, 11.24, -1237.71, 1075.86, 11.24, -1257.62, 1070.77, 9.36, -1255.01],
        [1070.77, 9.36, -1255.01, 1075.86, 11.24, -1257.62, 1072.54, 9.36, -1259.89],
        [1072.54, 9.36, -1259.89, 1075.86, 11.24, -1257.62, 1076.2, 11.24, -1258.56],
        [1076.2, 11.24, -1258.56, 1075.86, 11.24, -1257.62, 1084.44, 7.03, -1255.56],
        [1084.44, 7.03, -1255.56, 1075.86, 11.24, -1257.62, 1078.3, 6.42, -1234.92],
        [1075.86, 11.24, -1257.62, 1068.62, 11.24, -1237.71, 1078.3, 6.42, -1234.92],
        [1068.62, 11.24, -1237.71, 1068.27, 11.24, -1236.76, 1078.3, 6.42, -1234.92]
      ]
    }],
    outline: [[1083.21, -1254.95], [1073.14, -1258.61], [1071.37, -1253.73], [1065.73, -1255.78], [1059.75, -1239.33], [1077.6, -1236.07]],
    balconies: [
      { on: [[1059.75, -1239.33], [1077.6, -1236.07]], s0: 10.5, s1: 17.5, floors: [-1.62], depth: 1.6, rail: 'glass' },
      { on: [[1059.75, -1239.33], [1077.6, -1236.07]], s0: 0.5, s1: 17.5, floors: [1.11, 3.84], depth: 1.6, rail: 'glass' },
      { on: [[1059.75, -1239.33], [1077.6, -1236.07]], s0: 4.5, s1: 13.5, floors: [6.57], depth: 1.6, rail: 'glass' },
      { on: [[1077.6, -1236.07], [1083.21, -1254.95]], s0: 0.5, s1: 19, floors: [-1.62, 1.11, 3.84], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[1077.6, -1236.07], [1083.21, -1254.95]], s: 9.85, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // Museumstrasse 19a, the Chesa Zundra: white flats, stacked balconies of brown boards on white slabs, garages at the
    // ground (its holiday flats' photographs with the name on the wall, and the street photographs from the south of 2014,
    // sure); the name left out
    id: 'w127034348', name: 'the Chesa Zundra',
    exclude: [{ x: 1095.3, z: -1602.1, r: 3 }],
    floor: -2.11, storey: 2.71, base: -3.16, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1074.48, -1598.17], [1089.07, -1595.28], [1088.8, -1593.96], [1098.16, -1592.1], [1098.4, -1593.32], [1101.49, -1609.02], [1077.56, -1613.75]], top: 14.45 }
    ],
    roofs: [],
    outline: [[1074.48, -1598.17], [1089.07, -1595.28], [1088.8, -1593.96], [1098.16, -1592.1], [1098.4, -1593.32], [1101.49, -1609.02], [1077.56, -1613.75]],
    cornice: { out: 0.4, thick: 0.35, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[1074.48, -1598.17], [1089.07, -1595.28]], s0: 0.5, s1: 14.25, floors: [0.6, 3.31, 6.02, 8.73, 11.44], depth: 1.6, rail: 'timberWhite' },
      { on: [[1088.8, -1593.96], [1098.16, -1592.1]], s0: 0.5, s1: 9, floors: [0.6, 3.31, 6.02, 8.73, 11.44], depth: 1.6, rail: 'timberWhite' },
      { on: [[1098.4, -1593.32], [1101.49, -1609.02]], s0: 0.5, s1: 15.5, floors: [0.6, 3.31, 6.02, 8.73, 11.44], depth: 1.6, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[1101.49, -1609.02], [1077.56, -1613.75]], s: 12.2, w: 1.4, colour: [0.2, 0.2, 0.21] },
      { on: [[1101.49, -1609.02], [1077.56, -1613.75]], s: 6.1, w: 3.2, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  },
  {
    // Goristrasse 7, the Bedra (1960s): cream render, its stair tower over the roof, balconies with parapets of render
    // (its holiday flat's photographs, sure)
    id: 'w127034520', name: 'the house Bedra',
    exclude: [{ x: 1087.2, z: -1639.7, r: 3 }],
    floor: -1.37, storey: 2.66, base: -2.42, colour: C.cream, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1083.25, -1639.42], [1087.82, -1639.49], [1087.76, -1643.39], [1083.19, -1643.32]], top: 16.79 },
      { ring: [[1092.64, -1634.48], [1092.56, -1639.29], [1082.67, -1639.13], [1082.59, -1644.55], [1076.22, -1644.44], [1076.43, -1630.92], [1084.02, -1631.04], [1083.99, -1632.6], [1090.76, -1632.71], [1090.73, -1634.45]], top: 13.74 },
      { ring: [[1083.25, -1639.42], [1087.82, -1639.49], [1087.76, -1643.39], [1083.19, -1643.32]], top: 14.92 },
      { ring: [[1082.58, -1644.84], [1082.67, -1639.13], [1092.56, -1639.29], [1092.64, -1634], [1098.24, -1634.09], [1098.01, -1648.28], [1085.41, -1648.08], [1085.46, -1644.88]], top: 14.92 }
    ],
    roofs: [],
    outline: [[1082.58, -1644.55], [1076.22, -1644.44], [1076.43, -1630.92], [1084.02, -1631.04], [1083.99, -1632.6], [1090.76, -1632.71], [1090.73, -1634.45], [1092.63, -1634.48], [1092.64, -1634], [1098.24, -1634.09], [1098.01, -1648.28], [1085.41, -1648.08], [1085.46, -1644.88], [1082.58, -1644.84]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[1076.43, -1630.92], [1084.02, -1631.04]], s0: 0.5, s1: 7, floors: [1.29, 3.95, 6.61, 9.27], depth: 1.6, rail: 'render' },
      { on: [[1083.99, -1632.6], [1090.76, -1632.71]], s0: 0.5, s1: 6.25, floors: [1.29, 3.95, 6.61, 9.27], depth: 1.6, rail: 'render' },
      { on: [[1092.64, -1634], [1098.24, -1634.09]], s0: 0.5, s1: 5, floors: [1.29, 3.95, 6.61, 9.27, 11.93], depth: 1.6, rail: 'render' }
    ],
    doors: [
      { on: [[1098.24, -1634.09], [1098.01, -1648.28]], s: 7.1, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // the big house by the cross-country centre (no address in the register): pale pink render, dark timber on the top
    // storey, stacked balconies of dark boards, dark roofs with chimneys (street photographs from the west and south-west
    // of 2013–14, sure)
    id: 'w127034210', name: 'the pink house on the Mühlestrasse',
    exclude: [{ x: 1090, z: -1334.9, r: 3 }, { x: 1092.7, z: -1322.6, r: 3 }],
    floor: -2.74, storey: 2.89, base: -3.79, colour: C.palePink, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 8.82, colour: C.logs },
    parts: [
      { ring: [[1078.73, -1312.1], [1086.71, -1329.32], [1081.41, -1331.77], [1086.82, -1343.45], [1106.59, -1334.29], [1104.03, -1328.78], [1106.42, -1327.67], [1095.59, -1304.29]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1093.61, 13.3, -1325.02, 1098.07, 15.91, -1330.93, 1095.6, 13.3, -1329.31],
        [1095.6, 13.3, -1329.31, 1098.07, 15.91, -1330.93, 1097.14, 14.21, -1331.36],
        [1097.14, 14.21, -1331.36, 1098.07, 15.91, -1330.93, 1097.76, 13.3, -1333.99],
        [1099.86, 13.3, -1338.51, 1097.76, 13.3, -1333.99, 1099.62, 13.65, -1337.52],
        [1097.76, 13.3, -1333.99, 1098.07, 15.91, -1330.93, 1099.62, 13.65, -1337.52],
        [1099.62, 13.65, -1337.52, 1099.86, 13.3, -1338.51, 1098.7, 13.65, -1337.95],
        [1098.7, 13.65, -1337.95, 1099.86, 13.3, -1338.51, 1093.84, 13.65, -1340.2],
        [1093.84, 13.65, -1340.2, 1084.03, 15.91, -1337.43, 1096.53, 15.91, -1331.64],
        [1096.53, 15.91, -1331.64, 1084.03, 15.91, -1337.43, 1088.48, 13.66, -1328.5],
        [1088.48, 13.66, -1328.5, 1084.03, 15.91, -1337.43, 1087.19, 13.3, -1327.99],
        [1087.19, 13.3, -1327.99, 1084.03, 15.91, -1337.43, 1080.09, 13.3, -1331.28],
        [1080.09, 13.3, -1331.28, 1084.03, 15.91, -1337.43, 1083.13, 15.91, -1337.85],
        [1083.13, 15.91, -1337.85, 1084.03, 15.91, -1337.43, 1086.33, 13.3, -1344.77],
        [1084.03, 15.91, -1337.43, 1093.84, 13.65, -1340.2, 1086.33, 13.3, -1344.77],
        [1093.84, 13.65, -1340.2, 1099.86, 13.3, -1338.51, 1086.33, 13.3, -1344.77],
        [1096.08, 11.7, -1302.96, 1087.13, 15.63, -1308.21, 1086.71, 15.63, -1307.3],
        [1086.71, 15.63, -1307.3, 1087.13, 15.63, -1308.21, 1077.4, 11.79, -1311.61],
        [1085.8, 11.79, -1329.74, 1077.4, 11.79, -1311.61, 1086.71, 12.16, -1329.32],
        [1086.71, 12.16, -1329.32, 1077.4, 11.79, -1311.61, 1088.48, 12.9, -1328.5],
        [1077.4, 11.79, -1311.61, 1087.13, 15.63, -1308.21, 1088.48, 12.9, -1328.5],
        [1088.48, 12.9, -1328.5, 1087.13, 15.63, -1308.21, 1096.53, 15.14, -1331.64],
        [1087.13, 15.63, -1308.21, 1100.51, 15.63, -1337.11, 1096.53, 15.14, -1331.64],
        [1096.53, 15.14, -1331.64, 1100.51, 15.63, -1337.11, 1093.84, 12.88, -1340.2],
        [1091.21, 11.79, -1341.42, 1093.84, 12.88, -1340.2, 1091.63, 11.79, -1342.32],
        [1091.63, 11.79, -1342.32, 1093.84, 12.88, -1340.2, 1100.93, 15.63, -1338.01],
        [1093.84, 12.88, -1340.2, 1100.51, 15.63, -1337.11, 1100.93, 15.63, -1338.01],
        [1100.93, 15.63, -1338.01, 1100.51, 15.63, -1337.11, 1107.92, 12.7, -1334.78],
        [1107.92, 12.7, -1334.78, 1100.51, 15.63, -1337.11, 1105.36, 12.71, -1329.27],
        [1100.51, 15.63, -1337.11, 1087.13, 15.63, -1308.21, 1105.36, 12.71, -1329.27],
        [1087.13, 15.63, -1308.21, 1096.08, 11.7, -1302.96, 1105.36, 12.71, -1329.27],
        [1105.36, 12.71, -1329.27, 1096.08, 11.7, -1302.96, 1105.81, 12.52, -1329.06],
        [1105.81, 12.52, -1329.06, 1096.08, 11.7, -1302.96, 1107.75, 11.7, -1328.16]
      ]
    }],
    cliffs: [
      [1087.19, -1327.99, 1088.48, -1328.5, 13.3, 13.66, 12.57, 12.93]
    ],
    steps: [
      [1088.48, 13.66, -1328.5, 1081.41, 13.66, -1331.77, 1086.71, 12.93, -1329.32]
    ],
    outline: [[1078.73, -1312.1], [1086.71, -1329.32], [1081.41, -1331.77], [1086.82, -1343.45], [1106.59, -1334.29], [1104.03, -1328.78], [1106.42, -1327.67], [1095.59, -1304.29]],
    balconies: [
      { on: [[1086.82, -1343.45], [1081.41, -1331.77]], s0: 0.5, s1: 12.25, floors: [0.15, 3.04, 5.93, 8.82], depth: 1.6, rail: 'timber' },
      { on: [[1086.82, -1343.45], [1081.41, -1331.77]], s0: 1.75, s1: 11.25, floors: [11.71], depth: 1.6, rail: 'timber' },
      { on: [[1081.41, -1331.77], [1086.71, -1329.32]], s0: 0.5, s1: 5.25, floors: [0.15, 3.04, 5.93, 8.82], depth: 1.6, rail: 'timber' },
      { on: [[1086.71, -1329.32], [1078.73, -1312.1]], s0: 0.5, s1: 18.25, floors: [0.15, 3.04, 5.93, 8.82], depth: 1.6, rail: 'timber' },
      { on: [[1078.73, -1312.1], [1095.59, -1304.29]], s0: 0.5, s1: 18, floors: [0.15, 3.04, 5.93, 8.82], depth: 1.6, rail: 'timber' },
      { on: [[1078.73, -1312.1], [1095.59, -1304.29]], s0: 5.5, s1: 13, floors: [11.71], depth: 1.6, rail: 'timber' }
    ],
    doors: [
      { on: [[1086.82, -1343.45], [1081.41, -1331.77]], s: 6.44, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1093.22, -1334.17, 16.81]]
  },
  {
    // Museumstrasse 19, the Zundra Chesa: as 19a, the same batch of the survey (the street photographs from the south of
    // 2014, sure)
    id: 'w1527421794', name: 'the Zundra Chesa',
    exclude: [],
    floor: -2.12, storey: 2.71, base: -3.17, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1098.4, -1593.32], [1112.94, -1590.45], [1116.04, -1606.14], [1101.49, -1609.02]], top: 14.45 }
    ],
    roofs: [],
    outline: [[1098.4, -1593.32], [1112.94, -1590.45], [1116.04, -1606.14], [1101.49, -1609.02]],
    cornice: { out: 0.4, thick: 0.35, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[1098.4, -1593.32], [1112.94, -1590.45]], s0: 0.5, s1: 13.5, floors: [0.59], depth: 1.6, rail: 'timberWhite' },
      { on: [[1098.4, -1593.32], [1112.94, -1590.45]], s0: 0.5, s1: 14.25, floors: [3.3, 6.01, 8.72, 11.43], depth: 1.6, rail: 'timberWhite' },
      { on: [[1112.94, -1590.45], [1116.04, -1606.14]], s0: 7.5, s1: 15.25, floors: [0.59], depth: 1.6, rail: 'timberWhite' },
      { on: [[1112.94, -1590.45], [1116.04, -1606.14]], s0: 0.5, s1: 15.25, floors: [3.3, 6.01, 8.72, 11.43], depth: 1.6, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[1116.04, -1606.14], [1101.49, -1609.02]], s: 7.42, w: 1.4, colour: [0.2, 0.2, 0.21] },
      { on: [[1116.04, -1606.14], [1101.49, -1609.02]], s: 3.71, w: 3.2, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  },
  {
    // a block of flats on the Goristrasse (no address in the register): cream render, loggias in the north wall, timber
    // balconies; no photograph found
    id: 'w127034469', name: 'the block on the Goristrasse\'s end',
    exclude: [{ x: 1106.7, z: -1692, r: 3 }],
    floor: -0.59, storey: 3.13, base: -1.64, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1092.28, -1699.09], [1109.74, -1699.82], [1109.82, -1697.99], [1120.5, -1698.43], [1121.07, -1684.83], [1116.42, -1684.63], [1116.35, -1686.19], [1113.43, -1686.07], [1113.5, -1684.51], [1109.13, -1684.33], [1109.07, -1685.72], [1106.57, -1685.61], [1106.5, -1687.31], [1104.4, -1687.22], [1104.46, -1685.85], [1100.49, -1685.68], [1100.42, -1687.27], [1097.5, -1687.15], [1097.55, -1685.89], [1092.84, -1685.69]], top: 15.38 }
    ],
    roofs: [],
    outline: [[1092.28, -1699.09], [1109.74, -1699.82], [1109.82, -1697.99], [1120.5, -1698.43], [1121.07, -1684.83], [1116.42, -1684.63], [1116.35, -1686.19], [1113.43, -1686.07], [1113.5, -1684.51], [1109.13, -1684.33], [1109.07, -1685.72], [1106.57, -1685.61], [1106.5, -1687.31], [1104.4, -1687.22], [1104.46, -1685.85], [1100.49, -1685.68], [1100.42, -1687.27], [1097.5, -1687.15], [1097.55, -1685.89], [1092.84, -1685.69]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[1092.84, -1685.69], [1097.55, -1685.89]], s0: 0.5, s1: 4, floors: [2.54, 5.67, 8.8, 11.93], depth: 1.4, rail: 'timber' },
      { on: [[1109.13, -1684.33], [1113.5, -1684.51]], s0: 0.5, s1: 3.75, floors: [2.54, 5.67, 8.8, 11.93], depth: 1.4, rail: 'timber' },
      { on: [[1116.42, -1684.63], [1121.07, -1684.83]], s0: 0.5, s1: 4, floors: [2.54, 5.67, 8.8, 11.93], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[1109.13, -1684.33], [1113.5, -1684.51]], s: 2.19, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // Mühlestrasse 15 (2012): white render, red sliding shutters, a slate roof over its garage's grey podium (street
    // photographs from the north of 2025, sure)
    id: 'w784344724', name: 'the house at Mühlestrasse 15',
    exclude: [{ x: 1108.9, z: -1206.4, r: 3 }, { x: 1109.3, z: -1213.8, r: 3 }],
    floor: -3.74, storey: 2.65, base: -4.79, colour: C.white, shutters: SHUTTERS.red, bay: 1, plinth: 0.35,
    modern: true,
    parts: [
      { ring: [[1098.32, -1224.15], [1100.05, -1224.17], [1100.06, -1223.61], [1100.92, -1223.65], [1101.07, -1211.18], [1103.05, -1211.19], [1103.15, -1203.09], [1118.25, -1203.28], [1118.12, -1213.52], [1119.12, -1213.53], [1119.43, -1188.48], [1101.13, -1188.25], [1101, -1198.65], [1098.64, -1198.62]], top: 2.84, colour: C.concrete, hall: true },
      { ring: [[1100.92, -1223.65], [1101.07, -1211.18], [1103.05, -1211.18], [1103.15, -1203.09], [1118.25, -1203.28], [1118.11, -1214.02], [1114.38, -1214.06], [1114.35, -1216.55], [1113.23, -1216.67], [1113.16, -1222.73], [1109.27, -1222.7], [1109.25, -1224.28], [1100.05, -1224.17], [1100.06, -1223.61]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1100.08, 12.46, -1210.18, 1101.04, 13.58, -1213.33, 1100.04, 13.58, -1213.32],
        [1100.04, 13.58, -1213.32, 1101.04, 13.58, -1213.33, 1099.93, 10.42, -1222.61],
        [1099.07, 10.43, -1222.57, 1099.93, 10.42, -1222.61, 1099.04, 9.55, -1225.16],
        [1099.04, 9.55, -1225.16, 1099.93, 10.42, -1222.61, 1110.24, 9.55, -1225.3],
        [1110.24, 9.55, -1225.3, 1099.93, 10.42, -1222.61, 1110.26, 10.09, -1223.71],
        [1099.93, 10.42, -1222.61, 1101.04, 13.58, -1213.33, 1110.26, 10.09, -1223.71],
        [1114.14, 10.09, -1223.74, 1110.26, 10.09, -1223.71, 1114.22, 12.19, -1217.57],
        [1110.26, 10.09, -1223.71, 1101.04, 13.58, -1213.33, 1114.22, 12.19, -1217.57],
        [1115.34, 12.24, -1217.44, 1114.22, 12.19, -1217.57, 1115.37, 13.06, -1215.04],
        [1114.22, 12.19, -1217.57, 1101.04, 13.58, -1213.33, 1115.37, 13.06, -1215.04],
        [1101.04, 13.58, -1213.33, 1118.12, 13.58, -1213.55, 1115.37, 13.06, -1215.04],
        [1115.37, 13.06, -1215.04, 1118.12, 13.58, -1213.55, 1119.1, 13.09, -1215.01],
        [1119.1, 13.09, -1215.01, 1118.12, 13.58, -1213.55, 1119.12, 13.58, -1213.56],
        [1119.12, 13.58, -1213.56, 1118.12, 13.58, -1213.55, 1119.26, 9.57, -1202.29],
        [1102.17, 9.57, -1202.08, 1119.26, 9.57, -1202.29, 1102.06, 12.46, -1210.18],
        [1119.26, 9.57, -1202.29, 1118.12, 13.58, -1213.55, 1102.06, 12.46, -1210.18],
        [1118.12, 13.58, -1213.55, 1101.04, 13.58, -1213.33, 1102.06, 12.46, -1210.18],
        [1101.04, 13.58, -1213.33, 1100.08, 12.46, -1210.18, 1102.06, 12.46, -1210.18]
      ]
    }],
    outline: [[1098.64, -1198.62], [1101, -1198.65], [1101.13, -1188.25], [1119.43, -1188.48], [1119.12, -1213.53], [1118.12, -1213.52], [1118.11, -1214.02], [1114.38, -1214.06], [1114.35, -1216.55], [1113.23, -1216.67], [1113.16, -1222.73], [1109.27, -1222.7], [1109.25, -1224.28], [1098.32, -1224.15]],
    balconies: [
      { on: [[1103.15, -1203.09], [1118.25, -1203.28]], s0: 0.5, s1: 14.5, floors: [4.21, 6.86], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[1109.25, -1224.28], [1100.05, -1224.17]], s: 4.6, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // Mühlestrasse 17, the Klinik Valbella (1900): the old clinic's small house, cream render, green shutters, a balcony
    // on the south; no photograph found
    id: 'w127034342', name: 'the Klinik Valbella',
    exclude: [{ x: 1111.3, z: -1173.5, r: 3 }],
    floor: -4.09, storey: 2.94, base: -5.14, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1119.55, -1177.83], [1103.55, -1178.88], [1102.9, -1169.05], [1118.9, -1167.99]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1101.84, 4.72, -1168.11, 1103.24, 7.16, -1174.16, 1102.24, 7.16, -1174.23],
        [1102.24, 7.16, -1174.23, 1103.24, 7.16, -1174.16, 1102.62, 4.64, -1179.95],
        [1103.24, 7.16, -1174.16, 1119.24, 7.17, -1173.11, 1102.62, 4.64, -1179.95],
        [1102.62, 4.64, -1179.95, 1119.24, 7.17, -1173.11, 1120.61, 4.64, -1178.76],
        [1120.61, 4.64, -1178.76, 1119.24, 7.17, -1173.11, 1120.24, 7.17, -1173.04],
        [1120.24, 7.17, -1173.04, 1119.24, 7.17, -1173.11, 1119.83, 4.72, -1166.93],
        [1119.24, 7.17, -1173.11, 1103.24, 7.16, -1174.16, 1119.83, 4.72, -1166.93],
        [1103.24, 7.16, -1174.16, 1101.84, 4.72, -1168.11, 1119.83, 4.72, -1166.93]
      ]
    }],
    outline: [[1119.55, -1177.83], [1103.55, -1178.88], [1102.9, -1169.05], [1118.9, -1167.99]],
    balconies: [
      { on: [[1102.9, -1169.05], [1118.9, -1167.99]], s0: 0.5, s1: 14.25, floors: [-1.15], depth: 1.4, rail: 'timberWhite' },
      { on: [[1102.9, -1169.05], [1118.9, -1167.99]], s0: 0.5, s1: 15.5, floors: [1.79], depth: 1.4, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[1119.55, -1177.83], [1103.55, -1178.88]], s: 8.02, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ],
    chimneys: [[1108.48, -1172.92, 8.07]]
  },
  {
    // Goristrasse 5 (1964): the Bedra's twin, beige render (as the Bedra's photographs; none of this one found)
    id: 'w127034523', name: 'the house at Goristrasse 5',
    exclude: [{ x: 1118.1, z: -1654.6, r: 3 }],
    floor: -0.82, storey: 2.7, base: -1.87, colour: C.beige, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1123.43, -1654.23], [1123.5, -1649.42], [1121.6, -1649.39], [1121.63, -1647.65], [1114.86, -1647.54], [1114.88, -1645.98], [1107.3, -1645.86], [1107.08, -1659.39], [1113.46, -1659.49], [1113.54, -1654.07]], top: 14.48 },
      { ring: [[1118.63, -1658.33], [1118.69, -1654.43], [1114.12, -1654.36], [1114.06, -1658.26]], top: 17.52 },
      { ring: [[1114.12, -1654.36], [1118.69, -1654.43], [1118.63, -1658.33], [1114.06, -1658.26]], top: 15.66 },
      { ring: [[1113.54, -1654.07], [1113.45, -1659.78], [1116.33, -1659.82], [1116.27, -1663.02], [1128.87, -1663.22], [1129.1, -1649.03], [1123.51, -1648.94], [1123.43, -1654.23]], top: 15.66 }
    ],
    roofs: [],
    outline: [[1113.45, -1659.49], [1107.08, -1659.39], [1107.3, -1645.86], [1114.88, -1645.98], [1114.86, -1647.54], [1121.63, -1647.65], [1121.6, -1649.39], [1123.5, -1649.42], [1123.51, -1648.94], [1129.1, -1649.03], [1128.87, -1663.22], [1116.27, -1663.02], [1116.33, -1659.82], [1113.45, -1659.78]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[1107.3, -1645.86], [1114.88, -1645.98]], s0: 0.5, s1: 7, floors: [1.88, 4.58, 7.28, 9.98], depth: 1.6, rail: 'render' },
      { on: [[1114.86, -1647.54], [1121.63, -1647.65]], s0: 0.5, s1: 6.25, floors: [1.88, 4.58, 7.28, 9.98], depth: 1.6, rail: 'render' },
      { on: [[1123.51, -1648.94], [1129.1, -1649.03]], s0: 0.5, s1: 5, floors: [1.88, 4.58, 7.28, 9.98, 12.68], depth: 1.6, rail: 'render' }
    ],
    doors: [
      { on: [[1128.87, -1663.22], [1116.27, -1663.02]], s: 6.3, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // Mühlestrasse 9: a chalet, white render under red-brown boards on its top storey, carved balconies (a street
    // photograph from the west of 2025, fairly sure)
    id: 'w127034431', name: 'the house at Mühlestrasse 9',
    exclude: [{ x: 1120.9, z: -1287.2, r: 3 }, { x: 1119.4, z: -1282, r: 3 }],
    floor: -2.64, storey: 3.14, base: -3.69, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 3.64, colour: C.logs },
    parts: [
      { ring: [[1110.64, -1289.07], [1113.46, -1297.04], [1130.99, -1290.83], [1126.19, -1277.29], [1122.64, -1278.55], [1122.35, -1277.73], [1114.36, -1280.57], [1114.65, -1281.38], [1110.87, -1282.72], [1112.84, -1288.3]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [1123.37, 8.07, -1280.62, 1128.55, 10.14, -1283.96, 1120.58, 9.71, -1285.7],
        [1120.58, 9.71, -1285.7, 1128.55, 10.14, -1283.96, 1120.37, 9.73, -1285.82],
        [1120.12, 9.7, -1285.85, 1120.35, 9.72, -1285.82, 1111.03, 10.14, -1290.17],
        [1120.35, 9.72, -1285.82, 1120.37, 9.73, -1285.82, 1111.03, 10.14, -1290.17],
        [1120.37, 9.73, -1285.82, 1128.55, 10.14, -1283.96, 1111.03, 10.14, -1290.17],
        [1111.03, 10.14, -1290.17, 1128.55, 10.14, -1283.96, 1132.26, 7.03, -1291.44],
        [1132.26, 7.03, -1291.44, 1128.55, 10.14, -1283.96, 1129.5, 10.14, -1283.63],
        [1128.55, 10.14, -1283.96, 1123.37, 8.07, -1280.62, 1129.5, 10.14, -1283.63],
        [1129.5, 10.14, -1283.63, 1123.37, 8.07, -1280.62, 1126.8, 6.71, -1276.02],
        [1123.37, 8.07, -1280.62, 1122.64, 7.13, -1278.55, 1126.8, 6.71, -1276.02],
        [1122.64, 7.13, -1278.55, 1122.35, 6.76, -1277.73, 1126.8, 6.71, -1276.02],
        [1122.35, 6.76, -1277.73, 1114.36, 6.76, -1280.56, 1126.8, 6.71, -1276.02],
        [1126.8, 6.71, -1276.02, 1114.36, 6.76, -1280.56, 1109.59, 6.71, -1282.11],
        [1114.36, 6.76, -1280.56, 1114.65, 7.13, -1281.38, 1109.59, 6.71, -1282.11],
        [1114.65, 7.13, -1281.38, 1115.43, 8.12, -1283.57, 1109.59, 6.71, -1282.11],
        [1109.59, 6.71, -1282.11, 1115.43, 8.12, -1283.57, 1111.56, 9.22, -1287.69],
        [1115.43, 8.12, -1283.57, 1120.12, 9.7, -1285.85, 1111.56, 9.22, -1287.69],
        [1120.12, 9.7, -1285.85, 1111.03, 10.14, -1290.17, 1111.56, 9.22, -1287.69],
        [1111.56, 9.22, -1287.69, 1111.03, 10.14, -1290.17, 1109.36, 9.22, -1288.47],
        [1109.36, 9.22, -1288.47, 1111.03, 10.14, -1290.17, 1110.08, 10.14, -1290.51],
        [1110.08, 10.14, -1290.51, 1111.03, 10.14, -1290.17, 1112.85, 7.03, -1298.32],
        [1111.03, 10.14, -1290.17, 1132.26, 7.03, -1291.44, 1112.85, 7.03, -1298.32],
        [1125.59, 8.34, -1283.88, 1120.7, 10.45, -1286.79, 1120.77, 8.34, -1285.59],
        [1120.77, 8.34, -1285.59, 1120.7, 10.45, -1286.79, 1120.37, 8.51, -1285.82],
        [1120.37, 8.51, -1285.82, 1120.7, 10.45, -1286.79, 1119.96, 8.34, -1285.87],
        [1119.96, 8.34, -1285.87, 1120.7, 10.45, -1286.79, 1115.72, 8.34, -1287.38],
        [1114.15, 8.34, -1282.95, 1118.03, 10.45, -1279.26, 1115.43, 8.77, -1283.57],
        [1115.43, 8.77, -1283.57, 1118.03, 10.45, -1279.26, 1120.12, 10.35, -1285.85],
        [1118.03, 10.45, -1279.26, 1120.35, 10.45, -1285.82, 1120.12, 10.35, -1285.85],
        [1120.12, 10.35, -1285.85, 1120.35, 10.45, -1285.82, 1120.41, 10.45, -1285.99],
        [1120.42, 10.45, -1285.98, 1120.35, 10.45, -1285.82, 1120.58, 10.36, -1285.7],
        [1120.35, 10.45, -1285.82, 1118.03, 10.45, -1279.26, 1120.58, 10.36, -1285.7],
        [1120.58, 10.36, -1285.7, 1118.03, 10.45, -1279.26, 1123.37, 8.72, -1280.62],
        [1124.02, 8.34, -1279.45, 1123.37, 8.72, -1280.62, 1122.96, 8.34, -1276.46],
        [1123.37, 8.72, -1280.62, 1118.03, 10.45, -1279.26, 1122.96, 8.34, -1276.46],
        [1122.96, 8.34, -1276.46, 1118.03, 10.45, -1279.26, 1117.7, 10.45, -1278.32],
        [1117.7, 10.45, -1278.32, 1118.03, 10.45, -1279.26, 1113.09, 8.34, -1279.96],
        [1118.03, 10.45, -1279.26, 1114.15, 8.34, -1282.95, 1113.09, 8.34, -1279.96]
      ]
    }],
    cliffs: [
      [1115.43, -1283.57, 1114.15, -1282.95, 8.77, 8.34, 8.16, 7.73],
      [1124.02, -1279.45, 1123.37, -1280.62, 8.34, 8.72, 7.73, 8.11],
      [1122.96, -1276.46, 1124.02, -1279.45, 8.34, 8.34, 7.01, 7.69],
      [1114.15, -1282.95, 1113.09, -1279.96, 8.34, 8.34, 7.69, 7.02]
    ],
    steps: [
      [1123.37, 8.72, -1280.62, 1122.35, 8.72, -1277.73, 1122.64, 7.78, -1278.55],
      [1114.65, 7.78, -1281.38, 1114.36, 8.77, -1280.57, 1115.43, 8.77, -1283.57]
    ],
    outline: [[1110.64, -1289.07], [1113.46, -1297.04], [1130.99, -1290.83], [1126.19, -1277.29], [1122.64, -1278.55], [1122.35, -1277.73], [1114.36, -1280.57], [1114.65, -1281.38], [1110.87, -1282.72], [1112.84, -1288.3]],
    balconies: [
      { on: [[1110.87, -1282.72], [1114.65, -1281.38]], s0: 0.5, s1: 3.5, floors: [0.5, 3.64], depth: 1.3, rail: 'carved' },
      { on: [[1114.36, -1280.57], [1122.35, -1277.73]], s0: 0.5, s1: 2.75, floors: [0.5], depth: 1.3, rail: 'carved' },
      { on: [[1114.36, -1280.57], [1122.35, -1277.73]], s0: 0.5, s1: 6.5, floors: [3.64], depth: 1.3, rail: 'carved' },
      { on: [[1114.36, -1280.57], [1122.35, -1277.73]], s0: 1.25, s1: 7, floors: [6.78], depth: 1.3, rail: 'carved' },
      { on: [[1126.19, -1277.29], [1130.99, -1290.83]], s0: 5, s1: 9.25, floors: [6.78], depth: 1.3, rail: 'carved' }
    ],
    doors: [
      { on: [[1126.19, -1277.29], [1130.99, -1290.83]], s: 7.18, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1118.8, -1284.13, 11.35]]
  },
  {
    // Mühlestrasse 11a (2008): flats, white render, red-brown boards on the top storey and balconies of boards (a street
    // photograph from the north-west of 2025, sure)
    id: 'w127034424', name: 'the flats at Mühlestrasse 11a',
    exclude: [{ x: 1128.9, z: -1245.1, r: 3 }, { x: 1139.3, z: -1235, r: 3 }],
    floor: -0.39, storey: 2.86, base: -1.44, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 11.05, colour: C.logs },
    parts: [
      { ring: [[1120, -1242.1], [1122.88, -1251.44], [1131, -1248.91], [1131.25, -1249.75], [1133.97, -1248.92], [1133.72, -1248.12], [1137.78, -1246.85], [1136.79, -1243.63], [1139.29, -1242.86], [1138.86, -1241.45], [1148.64, -1238.49], [1144.64, -1225.49], [1129.9, -1230.03], [1132.44, -1238.27]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [1120.48, 16.29, -1247.05, 1121.43, 16.29, -1246.75, 1122.21, 14.24, -1252.69],
        [1122.21, 14.24, -1252.69, 1121.43, 16.29, -1246.75, 1130.34, 14.25, -1250.16],
        [1135.21, 13.95, -1249.58, 1130.6, 13.95, -1251, 1134.96, 14.24, -1248.78],
        [1130.6, 13.95, -1251, 1130.34, 14.25, -1250.16, 1134.96, 14.24, -1248.78],
        [1137.74, 15.76, -1243.34, 1139.03, 14.24, -1247.51, 1136.79, 15.76, -1243.63],
        [1139.03, 14.24, -1247.51, 1134.96, 14.24, -1248.78, 1136.79, 15.76, -1243.63],
        [1136.79, 15.76, -1243.63, 1134.96, 14.24, -1248.78, 1134.32, 15.76, -1244.39],
        [1134.96, 14.24, -1248.78, 1130.34, 14.25, -1250.16, 1134.32, 15.76, -1244.39],
        [1134.32, 15.76, -1244.39, 1130.34, 14.25, -1250.16, 1133.87, 16.29, -1242.92],
        [1130.34, 14.25, -1250.16, 1121.43, 16.29, -1246.75, 1133.87, 16.29, -1242.92],
        [1133.87, 16.29, -1242.92, 1121.43, 16.29, -1246.75, 1132.44, 14.55, -1238.27],
        [1132.15, 14.2, -1237.32, 1132.44, 14.55, -1238.27, 1118.75, 14.2, -1241.44],
        [1132.44, 14.55, -1238.27, 1121.43, 16.29, -1246.75, 1118.75, 14.2, -1241.44],
        [1121.43, 16.29, -1246.75, 1120.48, 16.29, -1247.05, 1118.75, 14.2, -1241.44],
        [1149.89, 22.91, -1239.15, 1146.65, 25.59, -1232.03, 1147.61, 25.59, -1231.74],
        [1147.61, 25.59, -1231.74, 1146.65, 25.59, -1232.03, 1145.3, 22.42, -1224.24],
        [1146.65, 25.59, -1232.03, 1131.92, 25.59, -1236.57, 1145.3, 22.42, -1224.24],
        [1145.3, 22.42, -1224.24, 1131.92, 25.59, -1236.57, 1128.65, 22.42, -1229.36],
        [1128.65, 22.42, -1229.36, 1131.92, 25.59, -1236.57, 1130.96, 25.59, -1236.86],
        [1130.96, 25.59, -1236.86, 1131.92, 25.59, -1236.57, 1133.66, 22.42, -1245.64],
        [1140.54, 22.42, -1243.52, 1133.66, 22.42, -1245.64, 1140.11, 22.93, -1242.12],
        [1133.66, 22.42, -1245.64, 1131.92, 25.59, -1236.57, 1140.11, 22.93, -1242.12],
        [1131.92, 25.59, -1236.57, 1146.65, 25.59, -1232.03, 1140.11, 22.93, -1242.12],
        [1146.65, 25.59, -1232.03, 1149.89, 22.91, -1239.15, 1140.11, 22.93, -1242.12]
      ]
    }],
    cliffs: [
      [1133.66, -1245.64, 1130.96, -1236.86, 22.42, 25.59, 15.41, 15.55],
      [1140.54, -1243.52, 1133.66, -1245.64, 22.42, 22.42, 15.37, 15.37]
    ],
    steps: [
      [1139.29, 22.77, -1242.86, 1136.79, 19.7, -1243.63, 1134.32, 22.77, -1244.39],
      [1136.79, 19.7, -1243.63, 1134.32, 19.7, -1244.39, 1134.32, 22.77, -1244.39],
      [1134.32, 19.7, -1244.39, 1133.87, 20.23, -1242.92, 1134.32, 22.77, -1244.39],
      [1134.32, 22.77, -1244.39, 1133.87, 20.23, -1242.92, 1131.92, 25.59, -1236.57],
      [1133.87, 20.23, -1242.92, 1132.44, 18.49, -1238.27, 1131.92, 25.59, -1236.57]
    ],
    outline: [[1120, -1242.1], [1122.88, -1251.44], [1131, -1248.91], [1131.25, -1249.75], [1133.97, -1248.92], [1133.72, -1248.12], [1137.78, -1246.85], [1136.79, -1243.63], [1139.29, -1242.86], [1138.86, -1241.45], [1148.64, -1238.49], [1144.64, -1225.49], [1129.9, -1230.03], [1132.44, -1238.27]],
    balconies: [
      { on: [[1129.9, -1230.03], [1144.64, -1225.49]], s0: 0.5, s1: 6.75, floors: [8.19], depth: 1.4, rail: 'timber' },
      { on: [[1129.9, -1230.03], [1144.64, -1225.49]], s0: 0.5, s1: 12.5, floors: [11.05], depth: 1.4, rail: 'timber' },
      { on: [[1129.9, -1230.03], [1144.64, -1225.49]], s0: 0.5, s1: 14.75, floors: [13.91, 16.77, 19.63], depth: 1.4, rail: 'timber' },
      { on: [[1144.64, -1225.49], [1148.64, -1238.49]], s0: 0.5, s1: 13, floors: [13.91, 16.77, 19.63], depth: 1.4, rail: 'timber' },
      { on: [[1144.64, -1225.49], [1148.64, -1238.49]], s0: 5.5, s1: 8.5, floors: [22.49], depth: 1.4, rail: 'timber' },
      { on: [[1120, -1242.1], [1132.44, -1238.27]], s0: 0.5, s1: 6.75, floors: [2.47], depth: 1.4, rail: 'timber' },
      { on: [[1120, -1242.1], [1132.44, -1238.27]], s0: 0.5, s1: 12.5, floors: [5.33, 8.19, 11.05], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[1137.78, -1246.85], [1133.72, -1248.12]], s: 2.13, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1142.05, -1234.39, 26.49]]
  },
  {
    // Mühlestrasse 21 (1956): a family house of two flat-roofed parts on the slope, white render, green shutters; no
    // photograph found
    id: 'w127034264', name: 'the house at Mühlestrasse 21',
    exclude: [{ x: 1141.7, z: -1171.9, r: 3 }],
    floor: 5.82, storey: 2.65, base: 4.77, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1148.24, -1173.43], [1149.58, -1175.07], [1147.22, -1179.01], [1145.37, -1178.41], [1144.14, -1181.38], [1137.52, -1180.5], [1137.95, -1177.62], [1131.2, -1175.53], [1133.67, -1170.11], [1140.15, -1170.98], [1139.53, -1172], [1146.54, -1176.24]], top: 13.81 },
      { ring: [[1145.25, -1162.54], [1152.26, -1166.78], [1146.54, -1176.24], [1139.53, -1172]], top: 16.63 }
    ],
    roofs: [],
    outline: [[1148.24, -1173.43], [1149.58, -1175.07], [1147.22, -1179.01], [1145.37, -1178.41], [1144.14, -1181.38], [1137.52, -1180.5], [1137.95, -1177.62], [1131.2, -1175.53], [1133.67, -1170.11], [1140.15, -1170.98], [1145.25, -1162.54], [1152.26, -1166.78]],
    cornice: { out: 0.4, thick: 0.25, colour: [0.11, 0.06, 0.032] },
    doors: [
      { on: [[1133.67, -1170.11], [1140.15, -1170.98]], s: 3.27, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // a block of flats on the Goristrasse (no address in the register): beige render, loggias along its long walls, metal
    // balconies; no photograph found
    id: 'w127034239', name: 'the block at the Goristrasse\'s foot',
    exclude: [{ x: 1151.9, z: -1672.4, r: 3 }],
    floor: 0.06, storey: 2.91, base: -0.99, colour: C.beige, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1156.47, -1665.74], [1157.5, -1665.74], [1157.5, -1658.88], [1141.44, -1658.89], [1141.45, -1665.28], [1141.9, -1665.28], [1141.9, -1674.43], [1140.63, -1674.43], [1140.63, -1678.25], [1141.19, -1678.25], [1141.19, -1684.11], [1140.29, -1684.11], [1140.3, -1689.85], [1138.44, -1689.85], [1138.44, -1694.63], [1157.5, -1695.28], [1157.51, -1690.32], [1156.13, -1690.32], [1156.12, -1681.83], [1157.01, -1681.83], [1157.01, -1678.15], [1156.48, -1678.15]], top: 14.9 }
    ],
    roofs: [],
    outline: [[1156.47, -1665.74], [1157.5, -1665.74], [1157.5, -1658.88], [1141.44, -1658.89], [1141.45, -1665.28], [1141.9, -1665.28], [1141.9, -1674.43], [1140.63, -1674.43], [1140.63, -1678.25], [1141.19, -1678.25], [1141.19, -1684.11], [1140.29, -1684.11], [1140.3, -1689.85], [1138.44, -1689.85], [1138.44, -1694.63], [1157.5, -1695.28], [1157.51, -1690.32], [1156.13, -1690.32], [1156.12, -1681.83], [1157.01, -1681.83], [1157.01, -1678.15], [1156.48, -1678.15]],
    cornice: { out: 0.4, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[1156.12, -1681.83], [1156.13, -1690.32]], s0: 0.5, s1: 7.75, floors: [2.97, 5.88, 8.79, 11.7], depth: 1.5, rail: 'metal' },
      { on: [[1157.51, -1690.32], [1157.5, -1695.28]], s0: 0.5, s1: 4.25, floors: [2.97, 5.88, 8.79, 11.7], depth: 1.5, rail: 'metal' },
      { on: [[1157.5, -1658.88], [1157.5, -1665.74]], s0: 0.5, s1: 6.25, floors: [2.97, 5.88, 8.79, 11.7], depth: 1.5, rail: 'metal' },
      { on: [[1156.47, -1665.74], [1156.48, -1678.15]], s0: 0.5, s1: 11.75, floors: [2.97, 5.88, 8.79, 11.7], depth: 1.5, rail: 'metal' }
    ],
    doors: [
      { on: [[1141.9, -1674.43], [1141.9, -1665.28]], s: 4.58, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // Goristrasse 3a, a store and workshop: two storeys of grey render, a row of doors; no photograph found
    id: 'w1527421797', name: 'the workshop at Goristrasse 3a',
    exclude: [],
    floor: 0.05, storey: 3.3, base: -1, colour: C.lightGrey, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1165.26, -1654.91], [1165.26, -1659.46], [1163.06, -1659.46], [1163.04, -1661.69], [1157.5, -1661.7], [1157.5, -1658.88], [1142.97, -1658.89], [1142.97, -1649.55], [1163.18, -1649.99], [1163.18, -1654.91]], top: 7.59 }
    ],
    roofs: [],
    outline: [[1165.26, -1654.91], [1165.26, -1659.46], [1163.06, -1659.46], [1163.04, -1661.69], [1157.5, -1661.7], [1157.5, -1658.88], [1142.97, -1658.89], [1142.97, -1649.55], [1163.18, -1649.99], [1163.18, -1654.91]],
    cornice: { out: 0.3, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[1142.97, -1649.55], [1163.18, -1649.99]], s: 2.11, w: 2.6, h: 2.1, colour: [0.34, 0.35, 0.36], garage: true },
      { on: [[1142.97, -1649.55], [1163.18, -1649.99]], s: 5.31, w: 2.6, h: 2.1, colour: [0.34, 0.35, 0.36], garage: true },
      { on: [[1142.97, -1649.55], [1163.18, -1649.99]], s: 8.51, w: 2.6, h: 2.1, colour: [0.34, 0.35, 0.36], garage: true },
      { on: [[1142.97, -1649.55], [1163.18, -1649.99]], s: 11.71, w: 2.6, h: 2.1, colour: [0.34, 0.35, 0.36], garage: true },
      { on: [[1142.97, -1649.55], [1163.18, -1649.99]], s: 14.91, w: 2.6, h: 2.1, colour: [0.34, 0.35, 0.36], garage: true },
      { on: [[1142.97, -1649.55], [1163.18, -1649.99]], s: 18.11, w: 2.6, h: 2.1, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  },
  {
    // Mühlestrasse 11, a house of the Allod Park: light grey render, larch on the top storey, a slate roof, glass
    // balconies (in the style of the Allod Park's blocks below it; no photograph of this one found)
    id: 'w127034352', name: 'the Allod Park house on the Mühlestrasse',
    exclude: [{ x: 1167.3, z: -1269.8, r: 3 }],
    floor: 8.62, storey: 2.73, base: 7.57, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 1.15, plinth: 0.35,
    timber: { from: 16.81, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[1176.86, -1270.65], [1179.01, -1263.84], [1166, -1256.85], [1162, -1262.66], [1160.93, -1265.25], [1155.78, -1274.85], [1170.2, -1282.6]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1177.02, 19.25, -1270.15, 1178.24, 19.25, -1270.8, 1176.86, 19.65, -1270.65],
        [1178.24, 19.25, -1270.8, 1176.33, 20.49, -1271.6, 1176.86, 19.65, -1270.65],
        [1176.86, 19.65, -1270.65, 1176.33, 20.49, -1271.6, 1176.18, 20.48, -1271.51],
        [1176.18, 20.48, -1271.51, 1176.33, 20.49, -1271.6, 1176.05, 20.66, -1271.71],
        [1176.33, 20.49, -1271.6, 1175.68, 22.73, -1274.57, 1176.05, 20.66, -1271.71],
        [1175.68, 22.73, -1274.57, 1174.78, 22.73, -1274.08, 1176.05, 20.66, -1271.71],
        [1162.3, 19.25, -1262.24, 1162, 19.65, -1262.66, 1161.18, 19.25, -1261.63],
        [1161.18, 19.25, -1261.63, 1162, 19.65, -1262.66, 1161.07, 20.34, -1263.18],
        [1160.35, 22.73, -1266.33, 1159.14, 22.73, -1265.68, 1160.93, 21.79, -1265.25],
        [1159.14, 22.73, -1265.68, 1161.07, 20.34, -1263.18, 1160.93, 21.79, -1265.25],
        [1161.07, 20.34, -1263.18, 1162, 19.65, -1262.66, 1160.93, 21.79, -1265.25],
        [1160.68, 24.62, -1261.94, 1165.53, 20.32, -1254.89, 1159.14, 22.73, -1265.68],
        [1159.14, 22.73, -1265.68, 1165.53, 20.32, -1254.89, 1157.17, 20.32, -1270.46],
        [1180.82, 20.32, -1263.1, 1178.21, 24.62, -1271.36, 1177, 20.32, -1270.22],
        [1177, 20.32, -1270.22, 1178.21, 24.62, -1271.36, 1176.86, 20.55, -1270.65],
        [1176.86, 20.55, -1270.65, 1178.21, 24.62, -1271.36, 1176.56, 20.32, -1271.03],
        [1172.46, 20.32, -1278.67, 1176.56, 20.32, -1271.03, 1175.68, 22.73, -1274.57],
        [1176.56, 20.32, -1271.03, 1178.21, 24.62, -1271.36, 1175.68, 22.73, -1274.57],
        [1159.14, 22.73, -1265.68, 1160.35, 22.73, -1266.33, 1157.17, 20.32, -1270.46],
        [1157.17, 20.32, -1270.46, 1160.35, 22.73, -1266.33, 1157.92, 20.32, -1270.86],
        [1175.68, 22.73, -1274.57, 1172.46, 20.32, -1278.67, 1174.78, 22.73, -1274.08],
        [1174.78, 22.73, -1274.08, 1172.46, 20.32, -1278.67, 1172.34, 20.32, -1278.61],
        [1165.53, 20.32, -1254.89, 1162.01, 24.62, -1262.66, 1160.68, 24.62, -1261.94],
        [1160.68, 24.62, -1261.94, 1162.01, 24.62, -1262.66, 1159.14, 22.73, -1265.68],
        [1159.14, 22.73, -1265.68, 1162.01, 24.62, -1262.66, 1160.35, 22.73, -1266.33],
        [1162.01, 24.62, -1262.66, 1176.86, 24.62, -1270.64, 1160.35, 22.73, -1266.33],
        [1160.35, 22.73, -1266.33, 1159.78, 23.65, -1267.39, 1159.14, 22.73, -1265.68],
        [1159.14, 22.73, -1265.68, 1159.78, 23.65, -1267.39, 1158.46, 23.65, -1266.68],
        [1158.46, 23.65, -1266.68, 1159.78, 23.65, -1267.39, 1153.75, 19.25, -1275.46],
        [1159.78, 23.65, -1267.39, 1174.21, 23.65, -1275.14, 1153.75, 19.25, -1275.46],
        [1153.75, 19.25, -1275.46, 1174.21, 23.65, -1275.14, 1170.81, 19.26, -1284.63],
        [1170.81, 19.26, -1284.63, 1174.21, 23.65, -1275.14, 1175.53, 23.65, -1275.85],
        [1178.24, 19.25, -1270.8, 1175.53, 23.65, -1275.85, 1175.68, 22.73, -1274.57],
        [1175.53, 23.65, -1275.85, 1174.21, 23.65, -1275.14, 1175.68, 22.73, -1274.57],
        [1175.68, 22.73, -1274.57, 1174.21, 23.65, -1275.14, 1174.78, 22.73, -1274.08],
        [1174.21, 23.65, -1275.14, 1159.78, 23.65, -1267.39, 1174.78, 22.73, -1274.08],
        [1159.78, 23.65, -1267.39, 1160.35, 22.73, -1266.33, 1174.78, 22.73, -1274.08],
        [1160.35, 22.73, -1266.33, 1176.86, 24.62, -1270.64, 1174.78, 22.73, -1274.08],
        [1174.78, 22.73, -1274.08, 1176.86, 24.62, -1270.64, 1175.68, 22.73, -1274.57],
        [1175.68, 22.73, -1274.57, 1176.86, 24.62, -1270.64, 1178.21, 24.62, -1271.36],
        [1178.21, 24.62, -1271.36, 1176.86, 24.62, -1270.64, 1180.82, 20.32, -1263.1],
        [1176.86, 24.62, -1270.64, 1162.01, 24.62, -1262.66, 1180.82, 20.32, -1263.1],
        [1162.01, 24.62, -1262.66, 1165.53, 20.32, -1254.89, 1180.82, 20.32, -1263.1]
      ]
    }],
    steps: [
      [1176.18, 20.48, -1271.51, 1176.86, 20.55, -1270.65, 1176.86, 19.65, -1270.65],
      [1176.86, 24.61, -1270.65, 1176.86, 20.55, -1270.65, 1176.18, 24.1, -1271.51],
      [1176.86, 20.55, -1270.65, 1176.18, 20.48, -1271.51, 1176.18, 24.1, -1271.51],
      [1176.18, 20.48, -1271.51, 1176.05, 20.66, -1271.71, 1176.18, 24.1, -1271.51],
      [1176.18, 24.1, -1271.51, 1176.05, 20.66, -1271.71, 1176.05, 23.99, -1271.71],
      [1176.05, 23.99, -1271.71, 1176.05, 20.66, -1271.71, 1174.78, 22.73, -1274.08],
      [1176.05, 20.66, -1271.71, 1172.34, 20.32, -1278.61, 1174.78, 22.73, -1274.08],
      [1174.78, 22.73, -1274.08, 1172.34, 20.32, -1278.61, 1174.21, 23.65, -1275.14],
      [1174.21, 23.65, -1275.14, 1172.34, 20.32, -1278.61, 1170.2, 19.92, -1282.6],
      [1172.34, 8.51, -1278.61, 1172.34, 20.32, -1278.61, 1176.05, 8.51, -1271.71],
      [1172.34, 20.32, -1278.61, 1176.05, 20.66, -1271.71, 1176.05, 8.51, -1271.71],
      [1176.05, 20.66, -1271.71, 1176.18, 20.48, -1271.51, 1176.05, 8.51, -1271.71],
      [1176.05, 8.51, -1271.71, 1176.18, 20.48, -1271.51, 1176.18, 8.51, -1271.51],
      [1176.18, 20.48, -1271.51, 1176.86, 19.65, -1270.65, 1176.18, 8.51, -1271.51],
      [1176.18, 8.51, -1271.51, 1176.86, 19.65, -1270.65, 1176.86, 8.51, -1270.65]
    ],
    outline: [[1176.86, -1270.65], [1179.01, -1263.84], [1166, -1256.85], [1162, -1262.66], [1160.93, -1265.25], [1155.78, -1274.85], [1170.2, -1282.6]],
    balconies: [
      { on: [[1166, -1256.85], [1179.01, -1263.84]], s0: 0.5, s1: 12.25, floors: [16.81], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[1155.78, -1274.85], [1160.93, -1265.25]], s: 5.45, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // a block of flats on the upper Museumstrasse (no address in the register): off-white render, brown shutters, its
    // balconies' stacks along the north wall as the survey has them; no photograph found
    id: 'w127034471', name: 'the block above the Museumstrasse',
    exclude: [{ x: 1214.7, z: -1582, r: 3 }],
    floor: 2.23, storey: 3.09, base: 0.79, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1200.99, -1579.09], [1201.48, -1578.98], [1201.37, -1578.5], [1224.73, -1573.29], [1224.85, -1573.77], [1225.33, -1573.67], [1224.65, -1570.68], [1200.34, -1576.23]], top: 14.46, stack: true },
      { ring: [[1226.85, -1576.31], [1229.36, -1587.22], [1203.29, -1593.21], [1200.78, -1582.29]], top: 17.96 },
      { ring: [[1201.64, -1583.79], [1201.75, -1584.28], [1201.11, -1584.42], [1199.87, -1578.83], [1226.36, -1572.92], [1227.61, -1578.52], [1226.88, -1578.68], [1226.77, -1578.19], [1227.01, -1578.14], [1226.61, -1576.36], [1201.14, -1582.21], [1201.5, -1583.83]], top: 15.14, stack: true }
    ],
    roofs: [],
    outline: [[1226.85, -1576.31], [1229.36, -1587.22], [1203.29, -1593.21], [1200.78, -1582.29]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    doors: [
      { on: [[1229.36, -1587.22], [1203.29, -1593.21]], s: 13.37, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // Bedraweg 14a and 14b (2015): flats, white render, glass balconies, garages in the plinth to the lane (a web
    // photograph from the lane, fairly sure)
    id: 'w127034476', name: 'the flats at Bedraweg 14a and 14b',
    exclude: [{ x: 1228.5, z: -1535, r: 3 }],
    floor: 1.14, storey: 3.3, base: 0.09, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1.15, plinth: 0.35,
    timber: { from: 7.74, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[1242.6, -1531.89], [1246.59, -1536.61], [1235.74, -1545.49], [1215.37, -1547.99], [1210.35, -1530.76], [1231.44, -1521.7], [1232.75, -1523.46], [1233.87, -1522.55], [1242.05, -1532.35]], top: 11.56 }
    ],
    roofs: [],
    outline: [[1242.6, -1531.89], [1246.59, -1536.61], [1235.74, -1545.49], [1215.37, -1547.99], [1210.35, -1530.76], [1231.44, -1521.7], [1232.75, -1523.46], [1233.87, -1522.55], [1242.05, -1532.35]],
    cornice: { out: 0.25, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[1242.6, -1531.89], [1246.59, -1536.61]], s0: 0.5, s1: 5.5, floors: [4.44, 7.74], depth: 1.8, rail: 'glass' },
      { on: [[1210.35, -1530.76], [1231.44, -1521.7]], s0: 0.5, s1: 22.25, floors: [4.44, 7.74], depth: 1.8, rail: 'glass' },
      { on: [[1233.87, -1522.55], [1242.05, -1532.35]], s0: 0.5, s1: 12.25, floors: [4.44, 7.74], depth: 1.8, rail: 'glass' }
    ],
    doors: [
      { on: [[1246.59, -1536.61], [1235.74, -1545.49]], s: 7.01, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // Bedraweg 14 (2015): a family house, white render, larch on the top storey, a slate roof; no photograph found
    id: 'w1527437019', name: 'the house at Bedraweg 14',
    exclude: [{ x: 1241.7, z: -1522.8, r: 3 }],
    floor: 2.74, storey: 2.89, base: 1.69, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1.15, plinth: 0.35,
    timber: { from: 11.41, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[1251.02, -1524.86], [1241.21, -1513.12], [1232.24, -1520.6], [1242.05, -1532.35]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1246.43, 16.5, -1528.69, 1236.63, 16.5, -1516.94, 1241.31, 14.45, -1512.06],
        [1241.31, 14.45, -1512.06, 1236.63, 16.5, -1516.94, 1236.15, 16.5, -1516.37],
        [1236.15, 16.5, -1516.37, 1236.63, 16.5, -1516.94, 1231.19, 14.45, -1520.51],
        [1231.19, 14.45, -1520.51, 1236.63, 16.5, -1516.94, 1241.95, 14.45, -1533.4],
        [1236.63, 16.5, -1516.94, 1246.43, 16.5, -1528.69, 1241.95, 14.45, -1533.4],
        [1241.95, 14.45, -1533.4, 1246.43, 16.5, -1528.69, 1246.91, 16.5, -1529.26],
        [1246.91, 16.5, -1529.26, 1246.43, 16.5, -1528.69, 1252.07, 14.45, -1524.96],
        [1246.43, 16.5, -1528.69, 1241.31, 14.45, -1512.06, 1252.07, 14.45, -1524.96]
      ]
    }],
    outline: [[1251.02, -1524.86], [1241.21, -1513.12], [1232.24, -1520.6], [1242.05, -1532.35]],
    balconies: [
      { on: [[1241.21, -1513.12], [1251.02, -1524.86]], s0: 0.5, s1: 14.75, floors: [5.63, 8.52, 11.41], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[1241.21, -1513.12], [1251.02, -1524.86]], s: 7.65, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // a block of flats on the upper Museumstrasse (no address in the register): cream render, green shutters, balcony
    // stacks along its long walls; no photograph found
    id: 'w127034366', name: 'the block on the Museumstrasse',
    exclude: [{ x: 1257.5, z: -1566.2, r: 3 }],
    floor: 3.05, storey: 3.17, base: 1.97, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1244.87, -1571.3], [1245.2, -1570.93], [1244.82, -1570.6], [1260.64, -1552.82], [1261.01, -1553.16], [1261.34, -1552.78], [1258.89, -1550.6], [1242.42, -1569.13]], top: 15.58, stack: true },
      { ring: [[1250.54, -1568.78], [1259.01, -1559.26], [1257.48, -1557.9], [1249.01, -1567.42]], top: 18.67 },
      { ring: [[1263.59, -1554.1], [1267.06, -1557.19], [1267.39, -1556.81], [1261.64, -1551.7], [1243.6, -1571.98], [1249.35, -1577.1], [1249.68, -1576.72], [1246.21, -1573.64], [1250.54, -1568.78], [1249.01, -1567.42], [1257.48, -1557.9], [1259.01, -1559.26]], top: 16.35, stack: true },
      { ring: [[1263.93, -1553.73], [1272.59, -1561.44], [1254.55, -1581.72], [1245.88, -1574.01]], top: 19.21 }
    ],
    roofs: [],
    outline: [[1249.01, -1567.42], [1257.48, -1557.9], [1259.01, -1559.26], [1263.93, -1553.73], [1272.59, -1561.44], [1254.55, -1581.72], [1245.88, -1574.01], [1250.54, -1568.78]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    doors: [
      { on: [[1272.59, -1561.44], [1254.55, -1581.72]], s: 13.57, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // Museumstrasse 22a, house C (2020): flats, white render, larch on the top storey, glass balconies; no photograph
    // found
    id: 'w1237213282', name: 'the flats at Museumstrasse 22a',
    exclude: [{ x: 1259.4, z: -1625.5, r: 3 }, { x: 1281.2, z: -1626.8, r: 3 }, { x: 1272.3, z: -1614.1, r: 3 }, { x: 1269.8, z: -1624.3, r: 3 }],
    floor: 3.72, storey: 2.74, base: 2.67, colour: C.white, shutters: SHUTTERS.dark, bay: 1.15, plinth: 0.35,
    timber: { from: 17.42, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[1256.13, -1630.2], [1258.81, -1630.72], [1260.71, -1620.84], [1258.17, -1619.54]], top: 17.43 },
      { ring: [[1279.55, -1620.92], [1284.6, -1627.15], [1282.39, -1628.94], [1277.77, -1623.25]], top: 17.78 },
      { ring: [[1269.51, -1617.12], [1276.8, -1613.61], [1275.5, -1610.92], [1267.83, -1614.62]], top: 17.97 },
      { ring: [[1257.37, -1615.76], [1257.96, -1619.43], [1260.71, -1620.84], [1258.81, -1630.72], [1269.27, -1632.73], [1274.59, -1635.27], [1282.39, -1628.94], [1277.77, -1623.25], [1280.02, -1620.31], [1276.8, -1613.61], [1269.51, -1617.12], [1267.51, -1614.14]], top: 20.43 }
    ],
    roofs: [],
    outline: [[1256.13, -1630.2], [1258.17, -1619.54], [1257.96, -1619.43], [1257.37, -1615.76], [1267.51, -1614.14], [1267.83, -1614.62], [1275.5, -1610.92], [1280.02, -1620.31], [1279.55, -1620.92], [1284.6, -1627.15], [1274.59, -1635.27], [1269.27, -1632.73]],
    cornice: { out: 0.25, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[1279.55, -1620.92], [1284.6, -1627.15]], s0: 0.5, s1: 7.5, floors: [6.46, 9.2, 11.94, 14.68], depth: 1.8, rail: 'glass' },
      { on: [[1267.83, -1614.62], [1275.5, -1610.92]], s0: 0.5, s1: 8, floors: [6.46, 9.2, 11.94, 14.68], depth: 1.8, rail: 'glass' },
      { on: [[1276.8, -1613.61], [1280.02, -1620.31]], s0: 0.5, s1: 6.75, floors: [6.46, 9.2, 11.94, 14.68, 17.42], depth: 1.8, rail: 'glass' },
      { on: [[1257.37, -1615.76], [1267.51, -1614.14]], s0: 0.5, s1: 9.75, floors: [6.46, 9.2, 11.94, 14.68, 17.42], depth: 1.8, rail: 'glass' }
    ],
    doors: [
      { on: [[1269.27, -1632.73], [1258.81, -1630.72]], s: 5.33, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // a block of flats on the upper Museumstrasse (no address in the register): pale pink render, metal balcony bands on
    // the south-west; no photograph found
    id: 'w127034258', name: 'the block at the Museumstrasse\'s bend',
    exclude: [{ x: 1286.8, z: -1586.8, r: 3 }],
    floor: 4.34, storey: 2.86, base: 3.29, colour: C.palePink, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1294.01, -1574.44], [1300.91, -1580.63], [1283.25, -1600.33], [1278.41, -1595.93], [1276.97, -1597.52], [1272.63, -1593.63], [1274.15, -1592], [1273.26, -1591.2], [1289.36, -1573.24], [1292.65, -1576.19]], top: 18.93 }
    ],
    roofs: [],
    outline: [[1294.01, -1574.44], [1300.91, -1580.63], [1283.25, -1600.33], [1278.41, -1595.93], [1276.97, -1597.52], [1272.63, -1593.63], [1274.15, -1592], [1273.26, -1591.2], [1289.36, -1573.24], [1292.65, -1576.19]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[1294.01, -1574.44], [1300.91, -1580.63]], s0: 0.5, s1: 8.75, floors: [7.2, 10.06, 12.92, 15.78], depth: 1.6, rail: 'metal' },
      { on: [[1273.26, -1591.2], [1289.36, -1573.24]], s0: 0.5, s1: 23.5, floors: [7.2, 10.06, 12.92, 15.78], depth: 1.6, rail: 'metal' },
      { on: [[1289.36, -1573.24], [1292.65, -1576.19]], s0: 0.5, s1: 3.75, floors: [7.2, 10.06, 12.92, 15.78], depth: 1.6, rail: 'metal' }
    ],
    doors: [
      { on: [[1300.91, -1580.63], [1283.25, -1600.33]], s: 13.23, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // Museumstrasse 18e (2003): flats, cream render, dark frames, glass balconies; no photograph found
    id: 'w127034307', name: 'the flats at Museumstrasse 18e',
    exclude: [{ x: 1305.3, z: -1643, r: 3 }],
    floor: 4.84, storey: 2.98, base: 3.79, colour: C.cream, shutters: SHUTTERS.dark, bay: 1.15, plinth: 0.35,
    modern: true,
    parts: [
      { ring: [[1293.93, -1640.05], [1295.93, -1641.84], [1302.96, -1634], [1300.96, -1632.21]], top: 16.34 },
      { ring: [[1293.68, -1650.22], [1297.93, -1645.48], [1295.65, -1643.44], [1306.78, -1631.02], [1309.06, -1633.07], [1311.43, -1630.42], [1308.51, -1627.81], [1290.76, -1647.6]], top: 16.69 },
      { ring: [[1311.74, -1652.65], [1315.59, -1648.36], [1312.41, -1645.51], [1308.56, -1649.8]], top: 11.08 },
      { ring: [[1293.16, -1650.81], [1297.93, -1645.48], [1295.65, -1643.44], [1306.78, -1631.02], [1309.06, -1633.07], [1311.8, -1630.01], [1319.84, -1637.22], [1301.19, -1658.02]], top: 20.05 }
    ],
    roofs: [],
    outline: [[1300.96, -1632.21], [1302.96, -1634], [1308.51, -1627.81], [1311.43, -1630.42], [1311.8, -1630.01], [1319.84, -1637.22], [1312.41, -1645.51], [1315.59, -1648.36], [1311.74, -1652.65], [1308.56, -1649.8], [1301.19, -1658.02], [1293.16, -1650.81], [1293.68, -1650.22], [1290.76, -1647.6], [1295.93, -1641.84], [1293.93, -1640.05]],
    cornice: { out: 0.25, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[1293.93, -1640.05], [1300.96, -1632.21]], s0: 0.5, s1: 10, floors: [7.82, 10.8, 13.78], depth: 1.8, rail: 'glass' },
      { on: [[1312.41, -1645.51], [1315.59, -1648.36]], s0: 0.5, s1: 3.75, floors: [7.82], depth: 1.8, rail: 'glass' },
      { on: [[1311.8, -1630.01], [1319.84, -1637.22]], s0: 0.5, s1: 10.25, floors: [7.82, 10.8, 13.78, 16.76], depth: 1.8, rail: 'glass' }
    ],
    doors: [
      { on: [[1315.59, -1648.36], [1311.74, -1652.65]], s: 2.88, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // Museumstrasse 18d (2003): as 18e, beige render; no photograph found
    id: 'w127034230', name: 'the flats at Museumstrasse 18d',
    exclude: [{ x: 1322.4, z: -1603.2, r: 3 }],
    floor: 5.21, storey: 2.98, base: 4.16, colour: C.beige, shutters: SHUTTERS.dark, bay: 1.15, plinth: 0.35,
    modern: true,
    parts: [
      { ring: [[1308.99, -1610.81], [1310.17, -1609.49], [1316.31, -1617.38]], top: 20.37 },
      { ring: [[1328.69, -1589.36], [1335.75, -1595.69], [1313.39, -1605.18], [1311.28, -1603.29], [1322.52, -1590.76], [1323.32, -1591.48], [1325.65, -1588.88], [1327.58, -1590.61]], top: 20.37 },
      { ring: [[1316.31, -1617.38], [1335.75, -1595.69], [1313.39, -1605.18], [1310.17, -1609.49]], top: 20.4 },
      { ring: [[1317.48, -1592.97], [1319.18, -1594.49], [1313.47, -1600.85], [1311.78, -1599.33]], top: 16.64 }
    ],
    roofs: [],
    outline: [[1308.99, -1610.81], [1310.17, -1609.49], [1313.39, -1605.18], [1311.28, -1603.29], [1313.47, -1600.85], [1311.78, -1599.33], [1317.48, -1592.97], [1319.18, -1594.49], [1322.52, -1590.76], [1323.32, -1591.48], [1325.65, -1588.88], [1327.58, -1590.61], [1328.69, -1589.36], [1335.75, -1595.69], [1316.31, -1617.38]],
    cornice: { out: 0.25, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[1328.69, -1589.36], [1335.75, -1595.69]], s0: 0.5, s1: 8.75, floors: [8.19, 11.17, 14.15, 17.13], depth: 1.8, rail: 'glass' },
      { on: [[1311.28, -1603.29], [1322.52, -1590.76]], s0: 12, s1: 16.25, floors: [8.19, 11.17, 14.15], depth: 1.8, rail: 'glass' },
      { on: [[1311.28, -1603.29], [1322.52, -1590.76]], s0: 0.5, s1: 16.25, floors: [17.13], depth: 1.8, rail: 'glass' },
      { on: [[1310.17, -1609.49], [1313.39, -1605.18]], s0: 0.5, s1: 4.75, floors: [8.19, 11.17, 14.15, 17.13], depth: 1.8, rail: 'glass' },
      { on: [[1311.78, -1599.33], [1317.48, -1592.97]], s0: 0.5, s1: 8, floors: [8.19, 11.17, 14.15], depth: 1.8, rail: 'glass' }
    ],
    doors: [
      { on: [[1316.31, -1617.38], [1308.99, -1610.81]], s: 4.92, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // Bedraweg 6 (1962): two storeys of cream render under logs, green shutters, a flat-roofed annex east; no photograph
    // found
    id: 'w127047333', name: 'the house at Bedraweg 6',
    exclude: [{ x: 1501.1, z: -1662.4, r: 3 }, { x: 1501, z: -1665.8, r: 3 }, { x: 1514.3, z: -1665.5, r: 3 }],
    floor: 8.91, storey: 2.77, base: 7.86, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 14.45, colour: C.logs },
    parts: [
      { ring: [[1488.34, -1663.77], [1490.45, -1655.13], [1513.87, -1660.85], [1511.72, -1669.65], [1505, -1667.96], [1504.1, -1672.2], [1495.3, -1670], [1496.2, -1665.75]], roof: 0 },
      { ring: [[1508.79, -1659.61], [1508.93, -1659.14], [1520.66, -1662.62], [1517.97, -1671.68], [1511.72, -1669.65], [1513.87, -1660.84]], top: 16.43 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1512.45, 17.26, -1670.87, 1512.69, 19.52, -1665.7, 1513.66, 19.52, -1665.93],
        [1513.66, 19.52, -1665.93, 1512.69, 19.52, -1665.7, 1515.08, 17.19, -1660.11],
        [1489.72, 17.19, -1653.92, 1489.27, 19.52, -1659.98, 1488.3, 19.52, -1659.75],
        [1488.3, 19.52, -1659.75, 1489.27, 19.52, -1659.98, 1487.14, 17.35, -1664.5],
        [1496.11, 17.32, -1666.76, 1487.14, 17.35, -1664.5, 1496.2, 17.49, -1666.38],
        [1487.14, 17.35, -1664.5, 1489.27, 19.52, -1659.98, 1496.2, 17.49, -1666.38],
        [1496.2, 17.49, -1666.38, 1489.27, 19.52, -1659.98, 1497.12, 17.76, -1665.98],
        [1497.12, 17.76, -1665.98, 1489.27, 19.52, -1659.98, 1503.13, 19.52, -1663.36],
        [1503.13, 19.52, -1663.36, 1489.27, 19.52, -1659.98, 1499.23, 17.8, -1657.86],
        [1489.27, 19.52, -1659.98, 1489.72, 17.19, -1653.92, 1499.23, 17.8, -1657.86],
        [1499.23, 17.8, -1657.86, 1489.72, 17.19, -1653.92, 1504.08, 17.8, -1659.04],
        [1489.72, 17.19, -1653.92, 1515.08, 17.19, -1660.11, 1504.08, 17.8, -1659.04],
        [1504.08, 17.8, -1659.04, 1515.08, 17.19, -1660.11, 1507.31, 17.8, -1659.83],
        [1515.08, 17.19, -1660.11, 1512.69, 19.52, -1665.7, 1507.33, 17.8, -1659.84],
        [1507.33, 17.8, -1659.84, 1512.69, 19.52, -1665.7, 1503.23, 19.52, -1663.39],
        [1503.23, 19.52, -1663.39, 1512.69, 19.52, -1665.7, 1505.45, 17.73, -1668.08],
        [1505.45, 17.73, -1668.08, 1512.69, 19.52, -1665.7, 1505.49, 17.7, -1668.16],
        [1512.69, 19.52, -1665.7, 1512.45, 17.26, -1670.87, 1505.49, 17.7, -1668.16],
        [1505.49, 17.7, -1668.16, 1512.45, 17.26, -1670.87, 1505.27, 17.28, -1669.06],
        [1507.31, 17.8, -1659.83, 1515.08, 17.19, -1660.11, 1507.33, 17.8, -1659.84],
        [1493.75, 17.68, -1674.72, 1493.17, 17.48, -1674.58, 1494.99, 17.68, -1669.62],
        [1505.54, 17.48, -1672.19, 1504.56, 18.02, -1671.96, 1506.48, 17.48, -1668.33],
        [1506.48, 17.48, -1668.33, 1504.56, 18.02, -1671.96, 1505.51, 18.02, -1668.09],
        [1505.51, 18.02, -1668.09, 1504.56, 18.02, -1671.96, 1505.45, 18.05, -1668.08],
        [1504.56, 18.02, -1671.96, 1501.51, 19.74, -1671.21, 1505.45, 18.05, -1668.08],
        [1501.51, 19.74, -1671.21, 1501.38, 19.81, -1671.18, 1505.45, 18.05, -1668.08],
        [1501.38, 19.81, -1671.18, 1501.29, 19.86, -1671.16, 1505.45, 18.05, -1668.08],
        [1505.45, 18.05, -1668.08, 1501.29, 19.86, -1671.16, 1503.23, 19.84, -1663.39],
        [1501.29, 19.86, -1671.16, 1504.24, 19.86, -1659.08, 1503.23, 19.84, -1663.39],
        [1503.23, 19.84, -1663.39, 1504.24, 19.86, -1659.08, 1507.33, 18.13, -1659.84],
        [1508.62, 17.48, -1659.56, 1507.86, 17.9, -1659.38, 1508.72, 17.48, -1659.15],
        [1508.72, 17.48, -1659.15, 1507.86, 17.9, -1659.38, 1504.47, 19.86, -1658.11],
        [1507.86, 17.9, -1659.38, 1507.33, 18.13, -1659.84, 1504.47, 19.86, -1658.11],
        [1507.33, 18.13, -1659.84, 1504.24, 19.86, -1659.08, 1504.47, 19.86, -1658.11],
        [1497.49, 17.48, -1656.85, 1497.6, 17.48, -1656.44, 1498.72, 17.9, -1657.15],
        [1497.6, 17.48, -1656.44, 1504.47, 19.86, -1658.11, 1498.72, 17.9, -1657.15],
        [1498.72, 17.9, -1657.15, 1504.47, 19.86, -1658.11, 1499.23, 18.12, -1657.86],
        [1504.47, 19.86, -1658.11, 1504.24, 19.86, -1659.08, 1499.23, 18.12, -1657.86],
        [1499.23, 18.12, -1657.86, 1504.24, 19.86, -1659.08, 1503.13, 19.84, -1663.36],
        [1504.24, 19.86, -1659.08, 1501.29, 19.86, -1671.16, 1503.13, 19.84, -1663.36],
        [1503.13, 19.84, -1663.36, 1501.29, 19.86, -1671.16, 1497.12, 18.08, -1665.98],
        [1501.29, 19.86, -1671.16, 1495.39, 17.81, -1669.72, 1497.12, 18.08, -1665.98],
        [1497.12, 18.08, -1665.98, 1495.39, 17.81, -1669.72, 1496.35, 17.81, -1665.79],
        [1495.39, 17.81, -1669.72, 1494.99, 17.68, -1669.62, 1496.35, 17.81, -1665.79],
        [1496.35, 17.81, -1665.79, 1494.99, 17.68, -1669.62, 1495.37, 17.48, -1665.54],
        [1494.99, 17.68, -1669.62, 1493.17, 17.48, -1674.58, 1495.37, 17.48, -1665.54],
        [1507.31, 18.13, -1659.83, 1507.33, 18.13, -1659.84, 1504.24, 19.86, -1659.08]
      ]
    }],
    cliffs: [
      [1504.47, -1658.11, 1508.72, -1659.15, 19.86, 17.48, 17.37, 17.37],
      [1497.6, -1656.44, 1504.47, -1658.11, 17.48, 19.86, 17.37, 17.37]
    ],
    steps: [
      [1496.35, 8.77, -1665.79, 1488.34, 8.77, -1663.77, 1496.34, 17.49, -1665.79],
      [1497.12, 17.76, -1665.98, 1496.34, 17.49, -1665.79, 1488.34, 17.79, -1663.77],
      [1496.34, 17.49, -1665.79, 1488.34, 8.77, -1663.77, 1488.34, 17.79, -1663.77],
      [1495.39, 17.81, -1669.72, 1495.39, 9.09, -1669.72, 1496.2, 17.81, -1666.38],
      [1495.39, 9.09, -1669.72, 1496.35, 9.09, -1665.79, 1496.2, 17.81, -1666.38],
      [1496.35, 9.09, -1665.79, 1496.34, 17.81, -1665.79, 1496.2, 17.81, -1666.38],
      [1505.51, 9.09, -1668.09, 1504.56, 9.09, -1671.96, 1505.49, 18.02, -1668.16],
      [1504.56, 9.09, -1671.96, 1504.56, 18.02, -1671.96, 1505.49, 18.02, -1668.16],
      [1499.23, 18.13, -1657.86, 1504.08, 18.12, -1659.04, 1504.08, 19.81, -1659.04],
      [1504.08, 18.12, -1659.04, 1507.31, 18.13, -1659.83, 1504.08, 19.81, -1659.04],
      [1504.08, 19.81, -1659.04, 1507.31, 18.13, -1659.83, 1504.24, 19.86, -1659.08]
    ],
    outline: [[1488.34, -1663.77], [1490.45, -1655.13], [1508.79, -1659.61], [1508.93, -1659.14], [1520.66, -1662.62], [1517.97, -1671.68], [1511.72, -1669.65], [1505, -1667.96], [1504.1, -1672.2], [1495.3, -1670], [1496.2, -1665.75]],
    balconies: [
      { on: [[1490.45, -1655.13], [1513.87, -1660.85]], s0: 0.5, s1: 18.75, floors: [11.68, 14.45], depth: 1.2, rail: 'timber' },
      { on: [[1508.93, -1659.14], [1520.66, -1662.62]], s0: 0.5, s1: 11.5, floors: [11.68], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[1508.93, -1659.14], [1520.66, -1662.62]], s: 6.12, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1501.53, -1666.38, 20.76]]
  },
  {
    // a barn behind Bedraweg 6 (no address in the register): logs over a stone foot; no photograph found
    id: 'w1526297384', name: 'the barn on the Bedraweg',
    exclude: [{ x: 1503, z: -1678.2, r: 3 }],
    floor: 8.58, storey: 2.77, base: 7.53, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 11.35, colour: C.barn },
    winUpTo: 11.35,
    parts: [
      { ring: [[1492.01, -1681.86], [1494.99, -1669.62], [1508.36, -1672.88], [1507.22, -1677.59], [1513.77, -1679.19], [1511.94, -1686.72]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1498.32, 22.27, -1684.43, 1498.56, 22.27, -1683.46, 1512.67, 16.9, -1687.93],
        [1514.98, 16.9, -1678.45, 1512.67, 16.9, -1687.93, 1508.42, 19.35, -1676.85],
        [1512.67, 16.9, -1687.93, 1498.56, 22.27, -1683.46, 1508.42, 19.35, -1676.85],
        [1498.56, 22.27, -1683.46, 1501.54, 22.27, -1671.22, 1508.42, 19.35, -1676.85],
        [1508.42, 19.35, -1676.85, 1501.54, 22.27, -1671.22, 1509.57, 19.35, -1672.15],
        [1509.57, 19.35, -1672.15, 1501.54, 22.27, -1671.22, 1501.78, 22.27, -1670.25],
        [1501.78, 22.27, -1670.25, 1501.54, 22.27, -1671.22, 1494.26, 19.35, -1668.41],
        [1494.26, 19.35, -1668.41, 1501.54, 22.27, -1671.22, 1490.8, 19.35, -1682.59],
        [1501.54, 22.27, -1671.22, 1498.56, 22.27, -1683.46, 1490.8, 19.35, -1682.59],
        [1498.56, 22.27, -1683.46, 1498.32, 22.27, -1684.43, 1490.8, 19.35, -1682.59]
      ]
    }],
    outline: [[1492.01, -1681.86], [1494.99, -1669.62], [1508.36, -1672.88], [1507.22, -1677.59], [1513.77, -1679.19], [1511.94, -1686.72]],
    doors: [
      { on: [[1507.22, -1677.59], [1513.77, -1679.19]], s: 3.37, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[1511.94, -1686.72], [1492.01, -1681.86]], s: 10.26, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // Bedraweg 4a: a small chalet, white render, logs above; no photograph found
    id: 'w127047391', name: 'the house at Bedraweg 4a',
    exclude: [{ x: 1535.1, z: -1705.4, r: 3 }],
    floor: 9.82, storey: 3.3, base: 8.77, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 13.12, colour: C.logs },
    parts: [
      { ring: [[1529, -1710.1], [1532.65, -1708.4], [1529.6, -1702], [1538.15, -1697.95], [1540.35, -1702.65], [1538.4, -1703.55], [1540.55, -1708.1], [1530.25, -1712.9]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1533.18, 20.57, -1698.27, 1533.95, 20.57, -1699.94, 1525.72, 17.5, -1701.72],
        [1525.72, 17.5, -1701.72, 1533.95, 20.57, -1699.94, 1528.08, 17.5, -1706.85],
        [1533.95, 20.57, -1699.94, 1538.22, 20.57, -1709.19, 1528.08, 17.5, -1706.85],
        [1526.42, 16.82, -1707.62, 1528.08, 17.5, -1706.85, 1529.82, 16.82, -1715],
        [1528.08, 17.5, -1706.85, 1538.22, 20.57, -1709.19, 1529.82, 16.82, -1715],
        [1529.82, 16.82, -1715, 1538.22, 20.57, -1709.19, 1538.96, 20.57, -1710.78],
        [1538.96, 20.57, -1710.78, 1538.22, 20.57, -1709.19, 1544.52, 17.99, -1708.21],
        [1538.22, 20.57, -1709.19, 1533.95, 20.57, -1699.94, 1544.52, 17.99, -1708.21],
        [1544.52, 17.99, -1708.21, 1533.95, 20.57, -1699.94, 1538.74, 17.99, -1695.7],
        [1533.95, 20.57, -1699.94, 1533.18, 20.57, -1698.27, 1538.74, 17.99, -1695.7]
      ]
    }],
    outline: [[1529, -1710.1], [1532.65, -1708.4], [1529.6, -1702], [1538.15, -1697.95], [1540.35, -1702.65], [1538.4, -1703.55], [1540.55, -1708.1], [1530.25, -1712.9]],
    balconies: [
      { on: [[1529, -1710.1], [1532.65, -1708.4]], s0: 0.5, s1: 3.5, floors: [13.12], depth: 1.2, rail: 'timber' },
      { on: [[1529.6, -1702], [1538.15, -1697.95]], s0: 0.5, s1: 8.75, floors: [13.12, 16.42], depth: 1.2, rail: 'timber' },
      { on: [[1538.15, -1697.95], [1540.35, -1702.65]], s0: 0.5, s1: 4.5, floors: [13.12], depth: 1.2, rail: 'timber' },
      { on: [[1538.4, -1703.55], [1540.55, -1708.1]], s0: 0.5, s1: 4.5, floors: [13.12, 16.42], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[1538.4, -1703.55], [1540.55, -1708.1]], s: 2.52, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1536.02, -1702.27, 21.47]]
  },
  {
    // Bedraweg 4 (1900): the old farmhouse, off-white render under logs; no photograph found
    id: 'w127047436', name: 'the old house at Bedraweg 4',
    exclude: [{ x: 1570, z: -1694.6, r: 3 }],
    floor: 11.01, storey: 3.3, base: 9.96, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 14.31, colour: C.logs },
    parts: [
      { ring: [[1564.44, -1685.53], [1578.64, -1690.34], [1574.18, -1703.49], [1570.51, -1702.25], [1571.87, -1698.24], [1561.34, -1694.66]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1561.47, 21.87, -1689.61, 1562.89, 21.87, -1690.09, 1559.44, 19.52, -1695.59],
        [1559.44, 19.52, -1695.59, 1562.89, 21.87, -1690.09, 1569.97, 19.52, -1699.18],
        [1562.89, 21.87, -1690.09, 1577.09, 21.87, -1694.91, 1569.97, 19.52, -1699.18],
        [1568.61, 17.95, -1703.19, 1569.97, 19.52, -1699.18, 1575.12, 17.95, -1705.39],
        [1569.97, 19.52, -1699.18, 1577.09, 21.87, -1694.91, 1575.12, 17.95, -1705.39],
        [1575.12, 17.95, -1705.39, 1577.09, 21.87, -1694.91, 1578.51, 21.87, -1695.39],
        [1578.51, 21.87, -1695.39, 1577.09, 21.87, -1694.91, 1580.54, 19.55, -1689.4],
        [1580.54, 19.55, -1689.4, 1577.09, 21.87, -1694.91, 1563.5, 19.55, -1683.62],
        [1577.09, 21.87, -1694.91, 1562.89, 21.87, -1690.09, 1563.5, 19.55, -1683.62],
        [1562.89, 21.87, -1690.09, 1561.47, 21.87, -1689.61, 1563.5, 19.55, -1683.62]
      ]
    }],
    outline: [[1564.44, -1685.53], [1578.64, -1690.34], [1574.18, -1703.49], [1570.51, -1702.25], [1571.87, -1698.24], [1561.34, -1694.66]],
    balconies: [
      { on: [[1564.44, -1685.53], [1578.64, -1690.34]], s0: 0.5, s1: 14.25, floors: [14.31, 17.61], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[1564.44, -1685.53], [1578.64, -1690.34]], s: 7.5, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1567.72, -1690.78, 22.77]]
  },
  {
    // Bedraweg 2b (2008): a chalet of today, white render under dark boards (the street photographs of 2021 show the
    // Bedraweg's houses in dark boards, fairly sure of the kind)
    id: 'w127047366', name: 'the house at Bedraweg 2b',
    exclude: [{ x: 1579.1, z: -1743, r: 3 }],
    floor: 11.91, storey: 2.65, base: 10.86, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 17.21, colour: C.logs },
    parts: [
      { ring: [[1583.92, -1733.59], [1586.42, -1750.63], [1574.28, -1752.41], [1571.79, -1735.37]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1577.83, 22.72, -1733.98, 1577.9, 22.72, -1734.47, 1571.22, 20.02, -1734.95],
        [1571.22, 20.02, -1734.95, 1577.9, 22.72, -1734.47, 1573.86, 20.02, -1752.98],
        [1577.9, 22.72, -1734.47, 1580.39, 22.72, -1751.51, 1573.86, 20.02, -1752.98],
        [1573.86, 20.02, -1752.98, 1580.39, 22.72, -1751.51, 1580.47, 22.72, -1752.01],
        [1580.47, 22.72, -1752.01, 1580.39, 22.72, -1751.51, 1586.98, 20.24, -1751.05],
        [1586.98, 20.24, -1751.05, 1580.39, 22.72, -1751.51, 1584.34, 20.24, -1733.02],
        [1580.39, 22.72, -1751.51, 1577.9, 22.72, -1734.47, 1584.34, 20.24, -1733.02],
        [1577.9, 22.72, -1734.47, 1577.83, 22.72, -1733.98, 1584.34, 20.24, -1733.02]
      ]
    }],
    outline: [[1583.92, -1733.59], [1586.42, -1750.63], [1574.28, -1752.41], [1571.79, -1735.37]],
    balconies: [
      { on: [[1583.92, -1733.59], [1586.42, -1750.63]], s0: 0.5, s1: 16.5, floors: [14.56, 17.21], depth: 1.4, rail: 'timberLight' },
      { on: [[1571.79, -1735.37], [1583.92, -1733.59]], s0: 0.5, s1: 11.75, floors: [14.56, 17.21], depth: 1.4, rail: 'timberLight' }
    ],
    doors: [
      { on: [[1586.42, -1750.63], [1574.28, -1752.41]], s: 6.13, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // Bedraweg 2a (2008): as 2b
    id: 'w127047363', name: 'the house at Bedraweg 2a',
    exclude: [{ x: 1591.4, z: -1719, r: 3 }],
    floor: 11.24, storey: 3.27, base: 10.19, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 17.78, colour: C.logs },
    parts: [
      { ring: [[1596.04, -1712.01], [1597.81, -1724.25], [1586.77, -1725.85], [1585, -1713.61]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1590.45, 23.47, -1711.81, 1590.6, 23.47, -1712.8, 1583.87, 21.04, -1712.76],
        [1583.87, 21.04, -1712.76, 1590.6, 23.47, -1712.8, 1585.93, 21.04, -1726.98],
        [1590.6, 23.47, -1712.8, 1592.37, 23.48, -1725.04, 1585.93, 21.04, -1726.98],
        [1585.93, 21.04, -1726.98, 1592.37, 23.48, -1725.04, 1592.51, 23.48, -1726.03],
        [1592.51, 23.48, -1726.03, 1592.37, 23.48, -1725.04, 1598.94, 21.04, -1725.1],
        [1598.94, 21.04, -1725.1, 1592.37, 23.48, -1725.04, 1596.88, 21.04, -1710.88],
        [1592.37, 23.48, -1725.04, 1590.6, 23.47, -1712.8, 1596.88, 21.04, -1710.88],
        [1590.6, 23.47, -1712.8, 1590.45, 23.47, -1711.81, 1596.88, 21.04, -1710.88]
      ]
    }],
    outline: [[1596.04, -1712.01], [1597.81, -1724.25], [1586.77, -1725.85], [1585, -1713.61]],
    balconies: [
      { on: [[1596.04, -1712.01], [1597.81, -1724.25]], s0: 0.5, s1: 11.75, floors: [14.51, 17.78], depth: 1.4, rail: 'timberLight' },
      { on: [[1585, -1713.61], [1596.04, -1712.01]], s0: 0.5, s1: 10.5, floors: [14.51, 17.78], depth: 1.4, rail: 'timberLight' }
    ],
    doors: [
      { on: [[1596.04, -1712.01], [1597.81, -1724.25]], s: 6.18, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // Bedraweg 2 (2008): as 2b (street photographs from the north of 2021, fairly sure)
    id: 'w127047380', name: 'the house at Bedraweg 2',
    exclude: [{ x: 1613.7, z: -1743.2, r: 3 }],
    floor: 12.62, storey: 2.77, base: 11.57, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 18.16, colour: C.logs },
    parts: [
      { ring: [[1623.76, -1747.14], [1605.41, -1750.06], [1603.66, -1739.12], [1622.02, -1736.2]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1604.53, 23.93, -1744.55, 1622.89, 23.93, -1741.62, 1624.33, 21.04, -1747.56],
        [1624.33, 21.04, -1747.56, 1622.89, 23.93, -1741.62, 1623.38, 23.93, -1741.55],
        [1623.38, 23.93, -1741.55, 1622.89, 23.93, -1741.62, 1622.43, 21.04, -1735.63],
        [1622.89, 23.93, -1741.62, 1604.53, 23.93, -1744.55, 1622.43, 21.04, -1735.63],
        [1622.43, 21.04, -1735.63, 1604.53, 23.93, -1744.55, 1603.09, 21.04, -1738.71],
        [1603.09, 21.04, -1738.71, 1604.53, 23.93, -1744.55, 1604.03, 23.93, -1744.63],
        [1604.03, 23.93, -1744.63, 1604.53, 23.93, -1744.55, 1604.99, 21.04, -1750.64],
        [1604.53, 23.93, -1744.55, 1624.33, 21.04, -1747.56, 1604.99, 21.04, -1750.64]
      ]
    }],
    outline: [[1623.76, -1747.14], [1605.41, -1750.06], [1603.66, -1739.12], [1622.02, -1736.2]],
    balconies: [
      { on: [[1603.66, -1739.12], [1622.02, -1736.2]], s0: 0.5, s1: 18, floors: [15.39, 18.16], depth: 1.4, rail: 'timberLight' },
      { on: [[1622.02, -1736.2], [1623.76, -1747.14]], s0: 0.5, s1: 10.5, floors: [15.39, 18.16], depth: 1.4, rail: 'timberLight' },
      { on: [[1622.02, -1736.2], [1623.76, -1747.14]], s0: 4.5, s1: 6.5, floors: [20.93], depth: 1.4, rail: 'timberLight' }
    ],
    doors: [
      { on: [[1622.02, -1736.2], [1623.76, -1747.14]], s: 5.54, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // Bedraweg 3: a tall house of grey-brown boards on a concrete foot (street photographs from the north of 2021, fairly
    // sure)
    id: 'w127047429', name: 'the house at Bedraweg 3',
    exclude: [{ x: 1633.5, z: -1701.2, r: 3 }, { x: 1624.7, z: -1703.3, r: 3 }],
    floor: 12.82, storey: 2.65, base: 11.77, colour: C.concrete, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 15.47, colour: C.logs },
    parts: [
      { ring: [[1618.91, -1699.6], [1619.16, -1707.26], [1630.52, -1706.9], [1630.38, -1702.56], [1637.5, -1702.33], [1637.27, -1695.38], [1629.55, -1695.63], [1629.67, -1699.26]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1638.38, 23.84, -1698.69, 1637.38, 23.84, -1698.72, 1638.24, 20.84, -1694.35],
        [1637.38, 23.84, -1698.72, 1629.66, 23.84, -1698.97, 1638.24, 20.84, -1694.35],
        [1638.24, 20.84, -1694.35, 1629.66, 23.84, -1698.97, 1628.52, 20.84, -1694.66],
        [1628.52, 20.84, -1694.66, 1629.66, 23.84, -1698.97, 1628.66, 23.84, -1699],
        [1628.66, 23.84, -1699, 1629.66, 23.84, -1698.97, 1628.79, 22.25, -1703.11],
        [1628.79, 22.25, -1703.11, 1629.66, 23.84, -1698.97, 1630.4, 22.25, -1703.06],
        [1628.91, 20.76, -1706.95, 1630.52, 20.76, -1706.9, 1628.94, 20.37, -1707.95],
        [1628.94, 20.37, -1707.95, 1630.52, 20.76, -1706.9, 1630.91, 20.37, -1707.88],
        [1630.91, 20.37, -1707.88, 1630.52, 20.76, -1706.9, 1630.77, 22.05, -1703.55],
        [1630.52, 20.76, -1706.9, 1630.4, 22.25, -1703.06, 1630.77, 22.05, -1703.55],
        [1630.77, 22.05, -1703.55, 1630.4, 22.25, -1703.06, 1631.41, 22.05, -1703.53],
        [1630.4, 22.25, -1703.06, 1629.66, 23.84, -1698.97, 1631.41, 22.05, -1703.53],
        [1629.66, 23.84, -1698.97, 1637.38, 23.84, -1698.72, 1631.41, 22.05, -1703.53],
        [1631.41, 22.05, -1703.53, 1637.38, 23.84, -1698.72, 1638.53, 22.05, -1703.3],
        [1637.38, 23.84, -1698.72, 1638.38, 23.84, -1698.69, 1638.53, 22.05, -1703.3],
        [1631.41, 22.06, -1703.53, 1631.55, 20.38, -1707.86, 1630.77, 22.06, -1703.55],
        [1631.55, 20.38, -1707.86, 1630.91, 20.38, -1707.88, 1630.77, 22.06, -1703.55],
        [1618.04, 22.25, -1703.46, 1619.04, 22.25, -1703.43, 1618.19, 20.38, -1708.29],
        [1628.94, 20.38, -1707.95, 1618.19, 20.38, -1708.29, 1628.91, 20.76, -1706.95],
        [1618.19, 20.38, -1708.29, 1619.04, 22.25, -1703.43, 1628.91, 20.76, -1706.95],
        [1619.04, 22.25, -1703.43, 1628.79, 22.25, -1703.11, 1628.91, 20.76, -1706.95],
        [1630.52, 20.76, -1706.9, 1628.91, 20.76, -1706.95, 1630.4, 22.25, -1703.06],
        [1628.91, 20.76, -1706.95, 1628.79, 22.25, -1703.11, 1630.4, 22.25, -1703.06],
        [1631.38, 22.06, -1702.53, 1631.4, 22.25, -1703.03, 1630.38, 22.06, -1702.56],
        [1631.4, 22.25, -1703.03, 1630.4, 22.25, -1703.06, 1630.38, 22.06, -1702.56],
        [1630.38, 22.06, -1702.56, 1630.4, 22.25, -1703.06, 1629.77, 22.06, -1702.58],
        [1630.4, 22.25, -1703.06, 1628.79, 22.25, -1703.11, 1629.77, 22.06, -1702.58],
        [1629.77, 22.06, -1702.58, 1628.79, 22.25, -1703.11, 1629.67, 20.75, -1699.25],
        [1628.79, 22.25, -1703.11, 1619.04, 22.25, -1703.43, 1629.67, 20.75, -1699.25],
        [1629.63, 20.36, -1698.25, 1629.67, 20.75, -1699.25, 1617.88, 20.36, -1698.63],
        [1629.67, 20.75, -1699.25, 1619.04, 22.25, -1703.43, 1617.88, 20.36, -1698.63],
        [1619.04, 22.25, -1703.43, 1618.04, 22.25, -1703.46, 1617.88, 20.36, -1698.63]
      ]
    }],
    cliffs: [
      [1628.79, -1703.11, 1628.66, -1699, 22.25, 23.84, 22.25, 20.64]
    ],
    steps: [
      [1629.77, 22.44, -1702.58, 1637.5, 22.44, -1702.33, 1630.38, 22.05, -1702.56],
      [1629.66, 23.84, -1698.97, 1629.77, 22.44, -1702.58, 1629.67, 20.74, -1699.26],
      [1629.67, 20.74, -1699.26, 1629.77, 22.44, -1702.58, 1629.77, 22.05, -1702.58],
      [1629.77, 22.44, -1702.58, 1630.38, 22.05, -1702.56, 1629.77, 22.05, -1702.58]
    ],
    outline: [[1618.91, -1699.6], [1619.16, -1707.26], [1630.52, -1706.9], [1630.38, -1702.56], [1637.5, -1702.33], [1637.27, -1695.38], [1629.55, -1695.63], [1629.67, -1699.26]],
    doors: [
      { on: [[1630.52, -1706.9], [1619.16, -1707.26]], s: 5.68, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // Bedraweg 1: a big house in logs over a stone foot, like the barns round it (street photographs from the north of
    // 2021, fairly sure)
    id: 'w127047437', name: 'the house at Bedraweg 1',
    exclude: [{ x: 1628.9, z: -1716.3, r: 3 }, { x: 1637.3, z: -1723.1, r: 3 }, { x: 1645.7, z: -1722, r: 3 }],
    floor: 12.75, storey: 2.65, base: 11.7, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 15.4, colour: C.logs },
    parts: [
      { ring: [[1621.89, -1720.31], [1629.24, -1720.37], [1633.54, -1730.41], [1645.26, -1725.4], [1642.14, -1718.11], [1637.5, -1720.09], [1635.98, -1716.54], [1636.01, -1712.23], [1621.95, -1712.13]], roof: 0 },
      { ring: [[1645.14, -1725.13], [1648.32, -1723.77], [1646.23, -1718.87], [1643.05, -1720.23]], top: 19.71 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1636.52, 20.75, -1711.74, 1630.36, 22.45, -1716.05, 1621.45, 20.75, -1711.62],
        [1630.36, 22.45, -1716.05, 1621.92, 22.45, -1715.98, 1621.45, 20.75, -1711.62],
        [1621.45, 20.75, -1711.62, 1621.92, 22.45, -1715.98, 1621.42, 22.45, -1715.98],
        [1621.42, 22.45, -1715.98, 1621.92, 22.45, -1715.98, 1621.38, 20.75, -1720.81],
        [1629.46, 20.75, -1720.87, 1621.38, 20.75, -1720.81, 1629.24, 20.93, -1720.37],
        [1629.24, 20.93, -1720.37, 1621.38, 20.75, -1720.81, 1628.9, 21.21, -1719.57],
        [1621.38, 20.75, -1720.81, 1621.92, 22.45, -1715.98, 1628.9, 21.21, -1719.57],
        [1628.9, 21.21, -1719.57, 1621.92, 22.45, -1715.98, 1630.34, 22.43, -1716.1],
        [1621.92, 22.45, -1715.98, 1630.36, 22.45, -1716.05, 1630.34, 22.43, -1716.1],
        [1630.34, 22.43, -1716.1, 1630.36, 22.45, -1716.05, 1631.2, 22.31, -1716.44],
        [1633.63, 22.2, -1716.77, 1631.2, 22.31, -1716.44, 1634.16, 22.45, -1716.08],
        [1631.2, 22.31, -1716.44, 1630.36, 22.45, -1716.05, 1634.16, 22.45, -1716.08],
        [1634.16, 22.45, -1716.08, 1630.36, 22.45, -1716.05, 1634.44, 22.3, -1715.7],
        [1630.36, 22.45, -1716.05, 1636.52, 20.75, -1711.74, 1634.44, 22.3, -1715.7],
        [1634.44, 22.3, -1715.7, 1636.52, 20.75, -1711.74, 1635.51, 22.2, -1715.44],
        [1636.52, 20.75, -1711.74, 1636.48, 22.45, -1716.09, 1635.51, 22.2, -1715.44],
        [1636.48, 22.45, -1716.09, 1635.98, 22.45, -1716.09, 1635.51, 22.2, -1715.44],
        [1635.51, 22.2, -1715.44, 1635.98, 22.45, -1716.09, 1635.78, 22.45, -1716.09],
        [1635.78, 22.45, -1716.09, 1635.98, 22.45, -1716.09, 1635.98, 22.29, -1716.54],
        [1635.98, 22.45, -1716.09, 1636.48, 22.45, -1716.09, 1635.98, 22.29, -1716.54],
        [1635.98, 22.29, -1716.54, 1636.48, 22.45, -1716.09, 1636.47, 21.89, -1717.69],
        [1629.52, 22.17, -1715.42, 1629.75, 22.28, -1715.32, 1630.36, 22.41, -1716.05],
        [1628.9, 21.17, -1719.57, 1633.63, 23.64, -1716.77, 1628.63, 20.94, -1720.21],
        [1633.63, 23.64, -1716.77, 1638.55, 23.64, -1728.27, 1628.63, 20.94, -1720.21],
        [1628.63, 20.94, -1720.21, 1638.55, 23.64, -1728.27, 1633.27, 20.94, -1731.07],
        [1633.27, 20.94, -1731.07, 1638.55, 23.64, -1728.27, 1638.75, 23.64, -1728.73],
        [1638.75, 23.64, -1728.73, 1638.55, 23.64, -1728.27, 1645.91, 20.14, -1725.66],
        [1642.4, 20.14, -1717.45, 1645.91, 20.14, -1725.66, 1637.76, 22.41, -1719.44],
        [1645.91, 20.14, -1725.66, 1638.55, 23.64, -1728.27, 1637.76, 22.41, -1719.44],
        [1638.55, 23.64, -1728.27, 1633.63, 23.64, -1716.77, 1637.76, 22.41, -1719.44],
        [1637.76, 22.41, -1719.44, 1633.63, 23.64, -1716.77, 1635.8, 22.41, -1714.85],
        [1635.8, 22.41, -1714.85, 1633.63, 23.64, -1716.77, 1634.15, 23.16, -1715.25],
        [1634.15, 23.16, -1715.25, 1633.63, 23.64, -1716.77, 1633.4, 23.64, -1716.24],
        [1633.4, 23.64, -1716.24, 1633.63, 23.64, -1716.77, 1631.33, 22.83, -1715.96],
        [1633.63, 23.64, -1716.77, 1628.9, 21.17, -1719.57, 1631.33, 22.83, -1715.96],
        [1628.9, 21.17, -1719.57, 1630.34, 22.39, -1716.1, 1631.33, 22.83, -1715.96],
        [1630.34, 22.39, -1716.1, 1630.36, 22.41, -1716.05, 1631.33, 22.83, -1715.96],
        [1630.36, 22.41, -1716.05, 1629.75, 22.28, -1715.32, 1631.33, 22.83, -1715.96]
      ]
    }],
    cliffs: [
      [1634.15, -1715.25, 1635.8, -1714.85, 23.16, 22.41, 22.08, 21.92],
      [1633.4, -1716.24, 1634.15, -1715.25, 23.64, 23.16, 22.42, 22.1],
      [1631.33, -1715.96, 1633.4, -1716.24, 22.83, 23.64, 22.37, 22.43],
      [1629.75, -1715.32, 1631.33, -1715.96, 22.28, 22.83, 22.12, 22.37]
    ],
    steps: [
      [1628.9, 21.17, -1719.57, 1633.54, 21.17, -1730.41, 1629.24, 20.89, -1720.37],
      [1630.34, 22.39, -1716.1, 1631.2, 22.27, -1716.44, 1631.2, 22.69, -1716.44],
      [1631.2, 22.27, -1716.44, 1633.63, 22.16, -1716.78, 1631.2, 22.69, -1716.44],
      [1631.2, 22.69, -1716.44, 1633.63, 22.16, -1716.78, 1633.63, 23.64, -1716.77],
      [1633.63, 22.16, -1716.77, 1634.16, 22.41, -1716.08, 1633.63, 23.64, -1716.77],
      [1633.63, 23.64, -1716.77, 1634.16, 22.41, -1716.08, 1634.44, 23.12, -1715.7],
      [1634.16, 22.41, -1716.08, 1634.44, 22.26, -1715.7, 1634.44, 23.12, -1715.7],
      [1634.44, 23.12, -1715.7, 1634.44, 22.26, -1715.7, 1635.51, 22.63, -1715.44],
      [1634.44, 22.26, -1715.7, 1635.51, 22.16, -1715.44, 1635.51, 22.63, -1715.44],
      [1635.51, 22.16, -1715.44, 1635.78, 22.41, -1716.09, 1635.51, 22.63, -1715.44],
      [1635.51, 22.63, -1715.44, 1635.78, 22.41, -1716.09, 1637.5, 22.63, -1720.09],
      [1635.78, 22.41, -1716.09, 1635.98, 22.25, -1716.54, 1637.5, 22.63, -1720.09]
    ],
    outline: [[1621.95, -1712.13], [1636.01, -1712.23], [1635.98, -1716.54], [1637.5, -1720.09], [1642.14, -1718.11], [1643.05, -1720.23], [1646.23, -1718.87], [1648.32, -1723.77], [1645.14, -1725.13], [1645.26, -1725.4], [1633.54, -1730.41], [1629.24, -1720.37], [1621.89, -1720.31]],
    doors: [
      { on: [[1633.54, -1730.41], [1629.24, -1720.37]], s: 5.46, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // the flat garage before Mühlestrasse 15 (no OpenStreetMap outline): grey concrete, a row of doors (the street
    // photographs of 2025 show its grey roof, sure)
    id: null, name: 'the garage before Mühlestrasse 15',
    exclude: [{ x: 1111.2, z: -1245.3, r: 3 }],
    floor: -2.89, storey: 2.65, base: -3.94, colour: C.concrete, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1102.2, -1238.81], [1107.16, -1255.53], [1120.19, -1251.66], [1115.23, -1234.94]], top: 1.91 }
    ],
    roofs: [],
    outline: [[1102.2, -1238.81], [1107.16, -1255.53], [1120.19, -1251.66], [1115.23, -1234.94]],
    doors: [
      { on: [[1107.16, -1255.53], [1102.2, -1238.81]], s: 2.32, w: 2.6, h: 2.1, colour: [0.34, 0.35, 0.36], garage: true },
      { on: [[1107.16, -1255.53], [1102.2, -1238.81]], s: 5.52, w: 2.6, h: 2.1, colour: [0.34, 0.35, 0.36], garage: true },
      { on: [[1107.16, -1255.53], [1102.2, -1238.81]], s: 8.72, w: 2.6, h: 2.1, colour: [0.34, 0.35, 0.36], garage: true },
      { on: [[1107.16, -1255.53], [1102.2, -1238.81]], s: 11.92, w: 2.6, h: 2.1, colour: [0.34, 0.35, 0.36], garage: true },
      { on: [[1107.16, -1255.53], [1102.2, -1238.81]], s: 15.12, w: 2.6, h: 2.1, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  },
  {
    // a narrow shed by the Flüelastrasse at the Bedraweg's foot (no OpenStreetMap outline): logs over a stone foot
    id: null, name: 'the shed by the Flüelastrasse',
    exclude: [{ x: 1627.6, z: -1760.5, r: 3 }],
    floor: 11.03, storey: 2.65, base: 9.98, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 13.68, colour: C.barn },
    winUpTo: 13.68,
    parts: [
      { ring: [[1627.03, -1765.86], [1629.69, -1765.44], [1628.04, -1755.02], [1625.37, -1755.44]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1627.1, 20.54, -1756.95, 1628.27, 20.54, -1764.25, 1627.04, 19.11, -1765.86],
        [1627.04, 19.11, -1765.86, 1628.27, 20.54, -1764.25, 1629.69, 19.14, -1765.41],
        [1628.27, 20.54, -1764.25, 1627.1, 20.54, -1756.95, 1629.69, 19.14, -1765.41],
        [1629.69, 19.14, -1765.41, 1627.1, 20.54, -1756.95, 1628.05, 19.14, -1755.11],
        [1628.05, 19.14, -1755.11, 1627.1, 20.54, -1756.95, 1625.38, 19.1, -1755.48],
        [1627.1, 20.54, -1756.95, 1627.04, 19.11, -1765.86, 1625.38, 19.1, -1755.48],
        [1625.38, 19.1, -1755.48, 1627.04, 19.11, -1765.86, 1626.82, 18.85, -1766.15],
        [1626.82, 18.85, -1766.15, 1627.04, 19.11, -1765.86, 1629.98, 18.85, -1765.65],
        [1627.04, 19.11, -1765.86, 1629.69, 19.14, -1765.41, 1629.98, 18.85, -1765.65],
        [1629.69, 19.14, -1765.41, 1628.05, 19.14, -1755.11, 1629.98, 18.85, -1765.65],
        [1629.98, 18.85, -1765.65, 1628.05, 19.14, -1755.11, 1628.24, 18.85, -1754.73],
        [1628.05, 19.14, -1755.11, 1625.38, 19.1, -1755.48, 1628.24, 18.85, -1754.73],
        [1628.24, 18.85, -1754.73, 1625.38, 19.1, -1755.48, 1625.09, 18.85, -1755.24],
        [1625.38, 19.1, -1755.48, 1626.82, 18.85, -1766.15, 1625.09, 18.85, -1755.24],
        [1627.03, 19.1, -1765.86, 1628.34, 15.1, -1765.65, 1628.34, 15.08, -1765.66]
      ]
    }],
    outline: [[1627.03, -1765.86], [1629.69, -1765.44], [1628.04, -1755.02], [1625.37, -1755.44]],
    doors: [
      { on: [[1627.03, -1765.86], [1625.37, -1755.44]], s: 5.28, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  }
];
lowerHouses('dorf-ost', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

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
 * the ground, its loops apart (a house's annex, a neighbour the batch holds) under their own id
 */
export function groundOutlines(house) {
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
  // on the Bahnhofstrasse's corner with the Mühlestrasse, where the 2019 street photograph was taken, looking east-south-east
  // at the row of flats at Mühlestrasse 1, 1a and 3a
  muehle: [879, 3.1, -1524, 919, 7.2, -1505],
  // on the Mühlestrasse north-west of 5a and 5b, looking south-east at their white walls with the larch bands
  larch: [920, -1.6, -1410, 968, 2.6, -1385],
  // on the Mühlestrasse by the cross-country centre, looking east at the pink house, the chalets at 9 and 11a behind
  pink: [1050, -1.4, -1315, 1092, 4.0, -1325],
  // on the Museumstrasse south of the Chesa Zundra, looking north at 19 and 19a, the blocks of the Goristrasse behind
  zundra: [1107, 1.1, -1536, 1105, 4.6, -1598],
  // on the Flüelastrasse at the Bedraweg's foot, looking south at the chalets at Bedraweg 1–3 and the shed
  bedraweg: [1621, 14.1, -1790, 1618, 19.0, -1735]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
