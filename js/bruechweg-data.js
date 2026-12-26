// The buildings of Clavadel and of the farms below it that the town's rounds left generic (js/bruechweg.js), grouped by
// hamlet: the farmhouses, stables and barns of the Wildboden and the Brüchweg on the valley floor south of Frauenkirch, with
// the farm buildings of today and the workshop of the Clavadelerstrasse; the Zürcher Höhenklinik's hamlet at Clavadel (the
// clinic's yellow block, its staff block of brown boards, the staff houses and houses of the Klinikstrasse, a shed); the
// Braunschweg with the Chalet Waldruh and a garage; the alp huts, the houses and the Naturfreundehaus up the
// Clavadeleralpstrasse, the Clavadeleralp's restaurant pavilion and its stables; the holiday houses and the huts of the
// Eggamederweg. Each its surveyed volumes, its roofs and its look, in one module; the slab the survey has at the ground
// south of the stables at Brüchweg 7 is taken out, the clinic's main building (w121653255, 3688 m²) is left generic.
// Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
// Photographs: Mapillary has no street view of any of these buildings. Web searches (one per named place): for the Zürcher
// Höhenklinik aerial views of the clinic and photographs of its yellow block (sure, from its place at the end of the curved
// white wing; they also show the clinic's staff block of brown boards by its park); for Haus zum Hof, Haus Bellevue, the
// Chalet Waldruh, the Naturfreundehaus and the Clavadeleralp's restaurant photographs of houses of those names (each one's
// note says how sure); for the house Livonia and Clavadelerstrasse 15 nothing of them. The rest is built in the style of its
// hamlet: Walser farmhouses (a whitewashed stone ground floor under dark logs), chalets of white or cream render under a
// timber top storey, stables and barns of dark boards on rubble feet, the farm buildings of today in larch boards on concrete,
// alp huts of logs on stone feet; each one's note says what is guessed.
import { lowerHouses } from './house-heights.js';
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

// the nominal storey the walls' material draws its window grid on (a house's own storey scales it)
export const STOREY = 2.9;
// a window (nominal m over its storey's foot), its half width; the bays' spacing along a wall (scaled by a house's `bay`)
export const WIN = { lo: 0.9, hi: 2.2, half: 0.58 };
export const BAY = 2.7;

// --- The name's atlas: one cell (px) -------------------------------------------------------------------------------------
export const ATLAS_SIZE = [512, 128];
export const ATLAS = { waldruh: [0, 0, 512, 128] };

// --- Colours (linear) ----------------------------------------------------------------------------------------------------
export const COLOURS = {
  white: [0.6, 0.6, 0.575], offWhite: [0.57, 0.55, 0.5], cream: [0.57, 0.51, 0.37], ochre: [0.55, 0.42, 0.22],
  palePink: [0.58, 0.45, 0.41], lightGrey: [0.45, 0.45, 0.43], beige: [0.52, 0.46, 0.35], oxblood: [0.3, 0.075, 0.06],
  logs: [0.13, 0.068, 0.036], larch: [0.27, 0.13, 0.06],
  honeyLogs: [0.3, 0.15, 0.06], freshLarch: [0.44, 0.3, 0.16], barn: [0.12, 0.075, 0.045], stone: [0.42, 0.41, 0.38],
  paleYellow: [0.6, 0.52, 0.27], greige: [0.47, 0.45, 0.4], stoneGrey: [0.4, 0.4, 0.38],
  anthracite: [0.075, 0.08, 0.09], sage: [0.4, 0.43, 0.36],
  concrete: [0.3, 0.29, 0.27]
};
// The shutters' kinds (the walls' material draws them beside every window): none, green, white, brown, red; 5: none and
// the frames anthracite (the houses of today)
export const SHUTTERS = { none: 0, green: 1, white: 2, brown: 3, red: 4, dark: 5 };

/**
 * Each house: `id` (OpenStreetMap), `name`, `exclude` (swissBUILDINGS3D's batches' centres, r 3), `floor` (its storeys'
 * grid: the ground floor's foot), `storey` (its storeys' height, the window grid scaled to it), `base` (how far down
 * its walls reach), `colour` (its render), `bands` ([yTop, colour]: a colour under yTop), `shutters`, `bay` (its bays'
 * spacing as a share of BAY), `plinth` (the grey render along its foot, m over the ground), `timber` ({ from, colour }:
 * boards over `from`), `parts` ({ ring, top } flat-roofed; { ring, roof: i } under its pitched roof `roofs[i]`;
 * `stack`: a stack of balconies on the storeys' feet up to `top`, no walls; `deck`: a terrace at the ground, its slab
 * only; `railing` round a flat roof; `closed`: no windows; `timber`: 'all' boards from its foot, 'none' no boards),
 * `roofs` ({ tris: [x, y, z] × 3 each, the survey's own, skin: 'roof' (dark) or 'brown' }), `steps` (walls standing
 * between roofs, as surveyed), `outline` (the parts' union at the ground: the player's walls, js/landmarks.js),
 * `cornice` (an eaves slab round flat roofs: { out, thick, colour }), `balconies` ({ on: a stretch of a wall, s0, s1,
 * floors, depth, rail }), `doors` ({ on, s, w, colour, garage? }), `chimneys` ([x, z, y top]), `letters` ({ on: a
 * wall, s: its middle along it, w, y0, y1, o: off the wall, key: the atlas cell }: a name painted on the wall).
 */
const C = COLOURS;
export const HOUSES = [
  {
    // A big barn without an address in the register (two storeys on the slope) under a dark saddle roof (batch 4 of
    // 11/1739/985), north of the house zum Hof. No photograph shows it (Mapillary has no views of the Brüchweg and the
    // Wildbodenstrasse; no web search for an unnamed building): dark boards over a rubble foot and hay doors are guessed.
    id: 'w127946970', name: 'the barn by Haus zum Hof (Wildbodenstrasse)',
    exclude: [{ x: -1373.1, z: 2616.5, r: 3 }],
    floor: -6.55, storey: 3.05, base: -7.6, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -3.5, colour: C.barn },
    winUpTo: -3.5,
    parts: [
      { ring: [[-1361.23, 2614.79], [-1378.18, 2605.64], [-1384.99, 2618.25], [-1368.05, 2627.41]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1367.65, 2.58, 2628.76, -1364.35, 5.88, 2620.56, -1386.35, 2.58, 2618.65],
        [-1364.35, 5.88, 2620.56, -1381.29, 5.88, 2611.41, -1386.35, 2.58, 2618.65],
        [-1386.35, 2.58, 2618.65, -1381.29, 5.88, 2611.41, -1382.17, 5.88, 2610.93],
        [-1382.17, 5.88, 2610.93, -1381.29, 5.88, 2611.41, -1378.58, 2.58, 2604.28],
        [-1378.58, 2.58, 2604.28, -1381.29, 5.88, 2611.41, -1359.88, 2.58, 2614.39],
        [-1381.29, 5.88, 2611.41, -1364.35, 5.88, 2620.56, -1359.88, 2.58, 2614.39],
        [-1359.88, 2.58, 2614.39, -1364.35, 5.88, 2620.56, -1363.47, 5.88, 2621.04],
        [-1364.35, 5.88, 2620.56, -1367.65, 2.58, 2628.76, -1363.47, 5.88, 2621.04]
      ]
    }],
    outline: [[-1361.23, 2614.79], [-1378.18, 2605.64], [-1384.99, 2618.25], [-1368.05, 2627.41]],
    doors: [
      { on: [[-1384.99, 2618.25], [-1368.05, 2627.41]], s: 9.63, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-1361.23, 2614.79], [-1378.18, 2605.64]], s: 9.63, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The house zum Hof of 1994 at Wildbodenstrasse 6 (three storeys on the slope) under a dark saddle roof, with its
    // lower wing on the east under a roof of its own, which OpenStreetMap draws apart (w127947034); both in batch 2 of
    // 11/1739/985. A web photograph of a holiday flat named Haus zum Hof in Davos (fairly sure: a chalet on a stone wall
    // above a bend of a lane, three storeys on the slope, a lower wing beside it) shows a white rendered ground floor
    // under two storeys of brown timber, brown shutters, carved balconies to the sun; taken from it.
    id: 'w127947048', name: 'Haus zum Hof (Wildbodenstrasse 6)',
    exclude: [{ x: -1366.1, z: 2644.2, r: 3 }],
    floor: -7.75, storey: 3.3, base: -8.8, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w127947034'],
    timber: { from: -4.45, colour: C.larch },
    parts: [
      { ring: [[-1379.59, 2647.25], [-1373.92, 2637.07], [-1363.39, 2642.94], [-1358.24, 2633.39], [-1352.8, 2636.32], [-1358.36, 2646.65], [-1360.78, 2645.34], [-1366.04, 2654.8]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1355.07, 1.04, 2633.96, -1355.55, 1.04, 2634.84, -1351.44, -1.12, 2635.92],
        [-1360.78, 0.84, 2645.34, -1361.26, 0.85, 2646.22, -1359.9, 0.32, 2645.82],
        [-1361.26, 0.85, 2646.22, -1357.96, -1.12, 2648, -1359.9, 0.32, 2645.82],
        [-1359.9, 0.32, 2645.82, -1357.96, -1.12, 2648, -1359.01, 0.3, 2644.24],
        [-1357.96, -1.12, 2648, -1351.44, -1.12, 2635.92, -1359.01, 0.3, 2644.24],
        [-1351.44, -1.12, 2635.92, -1355.55, 1.04, 2634.84, -1359.01, 0.3, 2644.24],
        [-1359.01, 0.3, 2644.24, -1355.55, 1.04, 2634.84, -1360.24, 1.04, 2643.55],
        [-1360.24, 1.04, 2643.55, -1355.55, 1.04, 2634.84, -1362.91, -0.39, 2642.06],
        [-1363.39, -0.39, 2642.94, -1362.91, -0.39, 2642.06, -1364.26, -0.86, 2642.46],
        [-1364.26, -0.86, 2642.46, -1362.91, -0.39, 2642.06, -1358.64, -0.86, 2632.03],
        [-1362.91, -0.39, 2642.06, -1355.55, 1.04, 2634.84, -1358.64, -0.86, 2632.03],
        [-1355.55, 1.04, 2634.84, -1355.07, 1.04, 2633.96, -1358.64, -0.86, 2632.03],
        [-1377.66, 6.74, 2641.74, -1376.79, 6.74, 2642.22, -1374.31, 3.93, 2635.71],
        [-1374.31, 3.93, 2635.71, -1376.79, 6.74, 2642.22, -1362.91, 3.93, 2642.06],
        [-1376.79, 6.74, 2642.22, -1363.24, 6.74, 2649.77, -1362.91, 3.93, 2642.06],
        [-1359.01, 3.93, 2644.23, -1362.91, 3.93, 2642.06, -1359.9, 4.67, 2645.82],
        [-1362.91, 3.93, 2642.06, -1363.24, 6.74, 2649.77, -1359.9, 4.67, 2645.82],
        [-1359.9, 4.67, 2645.82, -1363.24, 6.74, 2649.77, -1362.37, 6.74, 2650.26],
        [-1362.37, 6.74, 2650.26, -1363.24, 6.74, 2649.77, -1365.66, 3.85, 2656.15],
        [-1365.66, 3.85, 2656.15, -1363.24, 6.74, 2649.77, -1380.95, 3.85, 2647.63],
        [-1363.24, 6.74, 2649.77, -1376.79, 6.74, 2642.22, -1380.95, 3.85, 2647.63],
        [-1376.79, 6.74, 2642.22, -1377.66, 6.74, 2641.74, -1380.95, 3.85, 2647.63]
      ]
    }],
    steps: [
      [-1362.91, -0.39, 2642.06, -1362.91, 3.93, 2642.06, -1360.24, 1.04, 2643.55],
      [-1362.91, 3.93, 2642.06, -1359.01, 3.93, 2644.24, -1360.24, 1.04, 2643.55],
      [-1360.24, 1.04, 2643.55, -1359.01, 3.93, 2644.24, -1359.01, 0.3, 2644.24],
      [-1359.01, 0.3, 2644.24, -1359.01, 3.93, 2644.24, -1359.9, 0.32, 2645.82],
      [-1359.01, 3.93, 2644.24, -1359.9, 4.67, 2645.82, -1359.9, 0.32, 2645.82]
    ],
    outline: [[-1379.59, 2647.25], [-1373.92, 2637.07], [-1363.39, 2642.94], [-1358.24, 2633.39], [-1352.8, 2636.32], [-1358.36, 2646.65], [-1360.78, 2645.34], [-1366.04, 2654.8]],
    balconies: [
      { on: [[-1379.59, 2647.25], [-1366.04, 2654.8]], s0: 0.5, s1: 15, floors: [-4.45, -1.15], depth: 1.3, rail: 'carved' }
    ],
    doors: [
      { on: [[-1373.92, 2637.07], [-1379.59, 2647.25]], s: 5.83, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1372.75, 2645.51, 7.64]]
  },
  {
    // The barn of 1900 at Wildbodenstrasse 10.1 under a dark saddle roof (batch 2 of 11/1740/987). No photograph shows it
    // (Mapillary has no views of the Brüchweg and the Wildbodenstrasse; no web search for an unnamed building): dark
    // boards over a rubble foot and hay doors are guessed.
    id: 'w127946958', name: 'the barn at Wildbodenstrasse 10.1',
    exclude: [{ x: -1324.1, z: 2422.1, r: 3 }],
    floor: -28.21, storey: 2.88, base: -29.26, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -25.33, colour: C.barn },
    winUpTo: -25.33,
    parts: [
      { ring: [[-1322.29, 2432.8], [-1314.66, 2416.85], [-1326.01, 2411.42], [-1333.65, 2427.37]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1329.6, -17.05, 2429.31, -1321.96, -17.05, 2413.35, -1326.48, -18.98, 2410.08],
        [-1326.48, -18.98, 2410.08, -1321.96, -17.05, 2413.35, -1321.53, -17.05, 2412.45],
        [-1321.53, -17.05, 2412.45, -1321.96, -17.05, 2413.35, -1313.32, -19.49, 2416.38],
        [-1313.32, -19.49, 2416.38, -1321.96, -17.05, 2413.35, -1321.82, -19.49, 2434.14],
        [-1321.96, -17.05, 2413.35, -1329.6, -17.05, 2429.31, -1321.82, -19.49, 2434.14],
        [-1321.82, -19.49, 2434.14, -1329.6, -17.05, 2429.31, -1330.03, -17.05, 2430.21],
        [-1330.03, -17.05, 2430.21, -1329.6, -17.05, 2429.31, -1334.98, -18.98, 2427.84],
        [-1329.6, -17.05, 2429.31, -1326.48, -18.98, 2410.08, -1334.98, -18.98, 2427.84]
      ]
    }],
    outline: [[-1322.29, 2432.8], [-1314.66, 2416.85], [-1326.01, 2411.42], [-1333.65, 2427.37]],
    doors: [
      { on: [[-1322.29, 2432.8], [-1314.66, 2416.85]], s: 8.84, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-1326.01, 2411.42], [-1333.65, 2427.37]], s: 8.84, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The farmhouse at Brüchweg 5 (two storeys) under a dark saddle roof (batch 8 of 11/1740/989; OpenStreetMap draws it
    // twice, w127946995 and w1528476323). No photograph shows it (Mapillary has no views of the Brüchweg and the
    // Wildbodenstrasse; no web search for an unnamed building): a Walser house is guessed: whitewashed stone under dark
    // logs, brown shutters, a carved balcony.
    id: 'w127946995', name: 'the farmhouse at Brüchweg 5',
    exclude: [{ x: -1316, z: 2223.2, r: 3 }],
    floor: -29.94, storey: 2.7, base: -30.99, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1528476323'],
    timber: { from: -24.54, colour: C.logs },
    parts: [
      { ring: [[-1307.47, 2223.01], [-1320.58, 2215.88], [-1324.65, 2223.37], [-1311.54, 2230.49]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1326.01, -21.95, 2223.77, -1322.73, -19.35, 2219.84, -1323.61, -19.35, 2219.36],
        [-1323.61, -19.35, 2219.36, -1322.73, -19.35, 2219.84, -1320.98, -21.95, 2214.53],
        [-1322.73, -19.35, 2219.84, -1309.62, -19.35, 2226.96, -1320.98, -21.95, 2214.53],
        [-1320.98, -21.95, 2214.53, -1309.62, -19.35, 2226.96, -1306.12, -21.95, 2222.61],
        [-1306.12, -21.95, 2222.61, -1309.62, -19.35, 2226.96, -1308.74, -19.35, 2227.44],
        [-1308.74, -19.35, 2227.44, -1309.62, -19.35, 2226.96, -1311.14, -21.95, 2231.85],
        [-1309.62, -19.35, 2226.96, -1322.73, -19.35, 2219.84, -1311.14, -21.95, 2231.85],
        [-1322.73, -19.35, 2219.84, -1326.01, -21.95, 2223.77, -1311.14, -21.95, 2231.85]
      ]
    }],
    outline: [[-1307.47, 2223.01], [-1320.58, 2215.88], [-1324.65, 2223.37], [-1311.54, 2230.49]],
    balconies: [
      { on: [[-1324.65, 2223.37], [-1311.54, 2230.49]], s0: 0.5, s1: 14.25, floors: [-27.24, -24.54], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-1320.58, 2215.88], [-1324.65, 2223.37]], s: 4.26, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1318.84, 2222.98, -18.45]]
  },
  {
    // The stable at Brüchweg 5.2 under a dark saddle roof (batch 9 of 11/1740/989; drawn twice by OpenStreetMap,
    // w127946876 and w1528476327). No photograph shows it (Mapillary has no views of the Brüchweg and the
    // Wildbodenstrasse; no web search for an unnamed building): dark boards over a rubble foot and a hay door are guessed.
    id: 'w127946876', name: 'the stable at Brüchweg 5.2',
    exclude: [{ x: -1306.7, z: 2240.9, r: 3 }],
    floor: -28.95, storey: 2.65, base: -30, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w1528476327'],
    timber: { from: -26.3, colour: C.barn },
    winUpTo: -26.3,
    parts: [
      { ring: [[-1297.11, 2237.4], [-1308.98, 2230.95], [-1316.35, 2244.5], [-1304.48, 2250.95]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1304.18, -17.39, 2233.55, -1311.55, -17.39, 2247.11, -1300.93, -20.85, 2244.43],
        [-1300.93, -20.85, 2244.43, -1311.55, -17.39, 2247.11, -1303.64, -20.85, 2249.42],
        [-1303.21, -21.06, 2249.66, -1303.64, -20.85, 2249.42, -1304.28, -21.06, 2251.63],
        [-1304.28, -21.06, 2251.63, -1303.64, -20.85, 2249.42, -1311.79, -17.39, 2247.55],
        [-1303.64, -20.85, 2249.42, -1311.55, -17.39, 2247.11, -1311.79, -17.39, 2247.55],
        [-1311.79, -17.39, 2247.55, -1311.55, -17.39, 2247.11, -1317.03, -19.54, 2244.7],
        [-1311.55, -17.39, 2247.11, -1304.18, -17.39, 2233.55, -1317.03, -19.54, 2244.7],
        [-1317.03, -19.54, 2244.7, -1304.18, -17.39, 2233.55, -1309.18, -19.54, 2230.27],
        [-1309.18, -19.54, 2230.27, -1304.18, -17.39, 2233.55, -1303.95, -17.39, 2233.11],
        [-1303.95, -17.39, 2233.11, -1304.18, -17.39, 2233.55, -1296.44, -21.06, 2237.2],
        [-1304.18, -17.39, 2233.55, -1300.93, -20.85, 2244.43, -1296.44, -21.06, 2237.2],
        [-1300.93, -20.85, 2244.43, -1300.49, -21.06, 2244.66, -1296.44, -21.06, 2237.2],
        [-1304.48, -20.85, 2250.95, -1300.93, -20.85, 2244.43, -1297.11, -20.85, 2237.4]
      ]
    }],
    outline: [[-1297.11, 2237.4], [-1308.98, 2230.95], [-1316.35, 2244.5], [-1304.48, 2250.95]],
    doors: [
      { on: [[-1316.35, 2244.5], [-1304.48, 2250.95]], s: 6.75, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-1308.98, 2230.95], [-1316.35, 2244.5]], s: 7.71, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The small stable at Brüchweg 5.2 east of the big one under a dark saddle roof and its lean-to (batches 10 and 1 of
    // 11/1740/989; drawn twice by OpenStreetMap, w1528454920 and w1528476322). No photograph shows it (Mapillary has no
    // views of the Brüchweg and the Wildbodenstrasse; no web search for an unnamed building): dark boards over a rubble
    // foot and a door are guessed.
    id: 'w1528454920', name: 'the small stable at Brüchweg 5.2',
    exclude: [{ x: -1298.8, z: 2248.8, r: 3 }, { x: -1292.7, z: 2252, r: 3 }],
    floor: -28.44, storey: 2.65, base: -29.49, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w1528476322'],
    timber: { from: -25.79, colour: C.barn },
    winUpTo: -25.79,
    parts: [
      { ring: [[-1300.93, 2244.43], [-1294.38, 2247.99], [-1297.09, 2252.98], [-1303.64, 2249.42]], roof: 0 },
      { ring: [[-1291, 2256.04], [-1296.98, 2252.78], [-1294.38, 2247.99], [-1288.39, 2251.25]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1300.7, -20.41, 2243.99, -1297, -19.27, 2246.56, -1296.76, -19.27, 2246.12],
        [-1296.76, -19.27, 2246.12, -1297, -19.27, 2246.56, -1293.7, -20.58, 2247.79],
        [-1293.7, -20.58, 2247.79, -1297, -19.27, 2246.56, -1296.89, -20.58, 2253.66],
        [-1297, -19.27, 2246.56, -1299.72, -19.27, 2251.56, -1296.89, -20.58, 2253.66],
        [-1296.89, -20.58, 2253.66, -1299.72, -19.27, 2251.56, -1299.96, -19.27, 2252],
        [-1303.89, -20.41, 2249.86, -1299.96, -19.27, 2252, -1303.65, -20.41, 2249.42],
        [-1299.96, -19.27, 2252, -1299.72, -19.27, 2251.56, -1303.65, -20.41, 2249.42],
        [-1299.72, -19.27, 2251.56, -1297, -19.27, 2246.56, -1303.65, -20.41, 2249.42],
        [-1303.65, -20.41, 2249.42, -1297, -19.27, 2246.56, -1300.93, -20.41, 2244.43],
        [-1297, -19.27, 2246.56, -1300.7, -20.41, 2243.99, -1300.93, -20.41, 2244.43]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-1296.98, -20.59, 2252.78, -1291, -21.7, 2256.04, -1296.51, -20.59, 2251.91],
        [-1294.38, -20.59, 2247.99, -1294.86, -20.59, 2248.87, -1288.39, -21.7, 2251.25],
        [-1294.86, -20.59, 2248.87, -1296.51, -20.59, 2251.91, -1288.39, -21.7, 2251.25],
        [-1296.51, -20.59, 2251.91, -1291, -21.7, 2256.04, -1288.39, -21.7, 2251.25]
      ]
    }],
    outline: [[-1303.64, 2249.42], [-1297.09, 2252.98], [-1296.98, 2252.78], [-1291, 2256.04], [-1288.39, 2251.25], [-1300.93, 2244.43]],
    doors: [
      { on: [[-1303.64, 2249.42], [-1297.09, 2252.98]], s: 3.73, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The farmhouse at Wildbodenstrasse 8 (two storeys) under a dark saddle roof (batch 0 of 11/1740/987). No photograph
    // shows it (Mapillary has no views of the Brüchweg and the Wildbodenstrasse; no web search for an unnamed building): a
    // Walser house is guessed: whitewashed stone under dark logs, green shutters, a carved balcony.
    id: 'w127947071', name: 'the farmhouse at Wildbodenstrasse 8',
    exclude: [{ x: -1296.6, z: 2439.4, r: 3 }],
    floor: -22.89, storey: 2.65, base: -23.94, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -17.59, colour: C.logs },
    parts: [
      { ring: [[-1292.9, 2446.68], [-1287.99, 2437.89], [-1292.74, 2435.24], [-1293.12, 2435.92], [-1299.8, 2432.25], [-1304.39, 2440.48], [-1298.33, 2443.91], [-1298.93, 2444.61], [-1296.5, 2445.97], [-1295.99, 2445.04]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1289.84, -12.14, 2443.24, -1290.71, -12.14, 2442.75, -1292.51, -14.61, 2448.02],
        [-1292.51, -14.61, 2448.02, -1290.71, -12.14, 2442.75, -1295.59, -14.64, 2446.38],
        [-1300.48, -15.12, 2444.88, -1296.1, -15.12, 2447.33, -1299.88, -14.72, 2444.18],
        [-1296.1, -15.12, 2447.33, -1295.59, -14.64, 2446.38, -1299.88, -14.72, 2444.18],
        [-1295.59, -14.64, 2446.38, -1290.71, -12.14, 2442.75, -1299.88, -14.72, 2444.18],
        [-1290.71, -12.14, 2442.75, -1302.1, -12.14, 2436.38, -1299.88, -14.72, 2444.18],
        [-1299.88, -14.72, 2444.18, -1302.1, -12.14, 2436.38, -1305.75, -14.7, 2440.85],
        [-1305.75, -14.7, 2440.85, -1302.1, -12.14, 2436.38, -1302.97, -12.14, 2435.89],
        [-1302.97, -12.14, 2435.89, -1302.1, -12.14, 2436.38, -1300.19, -13.95, 2430.9],
        [-1300.19, -13.95, 2430.9, -1302.1, -12.14, 2436.38, -1293.51, -13.96, 2434.57],
        [-1302.1, -12.14, 2436.38, -1290.71, -12.14, 2442.75, -1293.51, -13.96, 2434.57],
        [-1293.12, -14.21, 2433.88, -1293.51, -13.96, 2434.57, -1287.44, -14.21, 2437.06],
        [-1287.44, -14.21, 2437.06, -1293.51, -13.96, 2434.57, -1289.13, -13.12, 2440.07],
        [-1293.51, -13.96, 2434.57, -1290.71, -12.14, 2442.75, -1289.13, -13.12, 2440.07],
        [-1290.71, -12.14, 2442.75, -1289.84, -12.14, 2443.24, -1289.13, -13.12, 2440.07],
        [-1289.84, -12.14, 2443.24, -1288.32, -13.12, 2440.52, -1289.13, -13.12, 2440.07]
      ]
    }],
    outline: [[-1292.9, 2446.68], [-1287.99, 2437.89], [-1292.74, 2435.24], [-1293.12, 2435.92], [-1299.8, 2432.25], [-1304.39, 2440.48], [-1298.33, 2443.91], [-1298.93, 2444.61], [-1296.5, 2445.97], [-1295.99, 2445.04]],
    balconies: [
      { on: [[-1304.39, 2440.48], [-1298.33, 2443.91]], s0: 0.5, s1: 6.25, floors: [-20.24, -17.59], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-1304.39, 2440.48], [-1298.33, 2443.91]], s: 3.48, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1294, 2439.88, -11.24]]
  },
  {
    // The stable of 1976 at Brüchweg 7a under a dark saddle roof (batch 11 of 11/1740/989; drawn twice by OpenStreetMap,
    // w1528454921 and w1528476318). No photograph shows it (Mapillary has no views of the Brüchweg and the
    // Wildbodenstrasse; no web search for an unnamed building): boards over a concrete foot and hay doors are guessed.
    id: 'w1528454921', name: 'the stable at Brüchweg 7a',
    exclude: [{ x: -1285.5, z: 2221.4, r: 3 }],
    floor: -28.41, storey: 2.84, base: -29.46, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w1528476318'],
    timber: { from: -25.57, colour: C.barn },
    winUpTo: -25.57,
    parts: [
      { ring: [[-1274.12, 2214.87], [-1284.44, 2234.66], [-1296.6, 2228.32], [-1292.96, 2221.33], [-1294.61, 2220.47], [-1287.94, 2207.67]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1284.94, -20.85, 2209.23, -1290.25, -18.33, 2231.62, -1277.5, -18.33, 2207.15],
        [-1277.5, -18.33, 2207.15, -1290.25, -18.33, 2231.62, -1274.65, -20.85, 2214.59],
        [-1273.46, -21.42, 2215.21, -1274.12, -21.1, 2214.87, -1284.12, -21.42, 2235.67],
        [-1274.12, -21.1, 2214.87, -1274.65, -20.85, 2214.59, -1284.12, -21.42, 2235.67],
        [-1274.65, -20.85, 2214.59, -1290.25, -18.33, 2231.62, -1284.12, -21.42, 2235.67],
        [-1284.12, -21.42, 2235.67, -1290.25, -18.33, 2231.62, -1290.6, -18.33, 2232.29],
        [-1290.6, -18.33, 2232.29, -1290.25, -18.33, 2231.62, -1297.61, -21.87, 2228.64],
        [-1297.61, -21.87, 2228.64, -1290.25, -18.33, 2231.62, -1293.97, -21.87, 2221.65],
        [-1290.25, -18.33, 2231.62, -1284.94, -20.85, 2209.23, -1293.97, -21.87, 2221.65],
        [-1284.94, -20.85, 2209.23, -1287.94, -22.37, 2207.67, -1293.97, -21.87, 2221.65],
        [-1293.97, -21.87, 2221.65, -1287.94, -22.37, 2207.67, -1295.62, -22.7, 2220.79],
        [-1287.94, -22.37, 2207.67, -1288.6, -22.7, 2207.32, -1295.62, -22.7, 2220.79]
      ]
    }],
    outline: [[-1274.12, 2214.87], [-1284.44, 2234.66], [-1296.6, 2228.32], [-1292.96, 2221.33], [-1294.61, 2220.47], [-1287.94, 2207.67]],
    doors: [
      { on: [[-1284.44, 2234.66], [-1274.12, 2214.87]], s: 11.16, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The stable of 2002 at Brüchweg 7 (Stall AO in the register) under a grey saddle roof with a wing to the south (batch
    // 2 of 11/1740/989; drawn twice by OpenStreetMap, w127946857 and w1528476320; the survey lacks its long south-west
    // wall: its outline set by hand on the walls it has) and the lean-to on its east (batch 7, w1528454922 and
    // w1528476324). No photograph shows it (Mapillary has no views of the Brüchweg and the Wildbodenstrasse; no web search
    // for an unnamed building): boards of larch over a concrete foot and big doors are guessed.
    id: 'w127946857', name: 'the stable at Brüchweg 7',
    exclude: [{ x: -1275.8, z: 2203.8, r: 3 }, { x: -1261.5, z: 2204.9, r: 3 }],
    floor: -28.29, storey: 3.3, base: -29.34, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w1528476320', 'w1528454922', 'w1528476324'],
    timber: { from: -24.99, colour: C.freshLarch },
    winUpTo: -24.99,
    parts: [
      { ring: [[-1262.31, 2200.81], [-1268, 2197.8], [-1281.12, 2191.01], [-1285.3, 2199], [-1289.4, 2206.91], [-1274.1, 2214.9], [-1270.59, 2216.71], [-1266.5, 2208.9], [-1265.14, 2206.24]], roof: 0 },
      { ring: [[-1265.14, 2206.24], [-1262.31, 2200.81], [-1257.85, 2203.13], [-1260.68, 2208.56]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1265.59, -16.49, 2209.28, -1266.48, -16.49, 2208.81, -1270.17, -21.22, 2218.06],
        [-1274.59, -21.22, 2215.75, -1270.17, -21.22, 2218.06, -1274.37, -20.99, 2215.33],
        [-1274.37, -20.99, 2215.33, -1270.17, -21.22, 2218.06, -1274.65, -20.74, 2214.59],
        [-1270.17, -21.22, 2218.06, -1266.48, -16.49, 2208.81, -1274.65, -20.74, 2214.59],
        [-1274.65, -20.74, 2214.59, -1266.48, -16.49, 2208.81, -1277.5, -18.22, 2207.15],
        [-1266.48, -16.49, 2208.81, -1285.29, -16.49, 2199.01, -1277.5, -18.22, 2207.15],
        [-1277.5, -18.22, 2207.15, -1285.29, -16.49, 2199.01, -1284.94, -20.74, 2209.23],
        [-1286.34, -21.22, 2209.63, -1284.94, -20.74, 2209.23, -1290.75, -21.22, 2207.33],
        [-1284.94, -20.74, 2209.23, -1285.29, -16.49, 2199.01, -1290.75, -21.22, 2207.33],
        [-1290.75, -21.22, 2207.33, -1285.29, -16.49, 2199.01, -1286.18, -16.49, 2198.55],
        [-1286.18, -16.49, 2198.55, -1285.29, -16.49, 2199.01, -1281.54, -20.17, 2189.66],
        [-1261.42, -19.81, 2201.27, -1260.96, -20.18, 2200.38, -1262.31, -19.81, 2200.81],
        [-1260.96, -20.18, 2200.38, -1281.54, -20.17, 2189.66, -1262.31, -19.81, 2200.81],
        [-1262.31, -19.81, 2200.81, -1281.54, -20.17, 2189.66, -1264.6, -17.98, 2205.21],
        [-1281.54, -20.17, 2189.66, -1285.29, -16.49, 2199.01, -1264.6, -17.98, 2205.21],
        [-1285.29, -16.49, 2199.01, -1266.48, -16.49, 2208.81, -1264.6, -17.98, 2205.21],
        [-1266.48, -16.49, 2208.81, -1265.59, -16.49, 2209.28, -1264.6, -17.98, 2205.21],
        [-1264.6, -17.98, 2205.21, -1265.59, -16.49, 2209.28, -1263.72, -17.98, 2205.67]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-1260.63, -18.96, 2208.46, -1263.72, -17.93, 2205.67, -1260.68, -19.07, 2208.56],
        [-1261.14, -20.06, 2209.45, -1260.68, -19.07, 2208.56, -1265.6, -20.06, 2207.13],
        [-1265.6, -20.06, 2207.13, -1260.68, -19.07, 2208.56, -1265.14, -19.07, 2206.24],
        [-1260.68, -19.07, 2208.56, -1263.72, -17.93, 2205.67, -1265.14, -19.07, 2206.24],
        [-1265.14, -19.07, 2206.24, -1263.72, -17.93, 2205.67, -1264.6, -17.93, 2205.21],
        [-1264.6, -17.93, 2205.21, -1263.72, -17.93, 2205.67, -1262.31, -19.75, 2200.81],
        [-1262.31, -19.75, 2200.81, -1263.72, -17.93, 2205.67, -1261.42, -19.75, 2201.27],
        [-1260.96, -20.12, 2200.38, -1261.42, -19.75, 2201.27, -1257.39, -20.12, 2202.24],
        [-1257.39, -20.12, 2202.24, -1261.42, -19.75, 2201.27, -1257.85, -19.75, 2203.13],
        [-1257.85, -19.75, 2203.13, -1261.42, -19.75, 2201.27, -1258.85, -18.96, 2205.05],
        [-1261.42, -19.75, 2201.27, -1263.72, -17.93, 2205.67, -1258.85, -18.96, 2205.05],
        [-1258.85, -18.96, 2205.05, -1263.72, -17.93, 2205.67, -1257.97, -17.93, 2208.67],
        [-1263.72, -17.93, 2205.67, -1260.63, -18.96, 2208.46, -1257.97, -17.93, 2208.67]
      ]
    }],
    outline: [[-1262.31, 2200.81], [-1268, 2197.8], [-1281.12, 2191.01], [-1285.3, 2199], [-1289.4, 2206.91], [-1274.1, 2214.9], [-1270.59, 2216.71], [-1266.5, 2208.9], [-1265.14, 2206.24], [-1260.68, 2208.56], [-1257.85, 2203.13]],
    doors: [
      { on: [[-1270.59, 2216.71], [-1266.5, 2208.9]], s: 4.41, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-1287.9, 2207.7], [-1274.1, 2214.9]], s: 7.78, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The farm shed of 2014 at Brüchweg 7.1 under a grey roof of one pitch (batch 13 of 11/1740/989; drawn twice by
    // OpenStreetMap, w313792717 and w1528476325). No photograph shows it (Mapillary has no views of the Brüchweg and the
    // Wildbodenstrasse; no web search for an unnamed building): boards of larch over a concrete foot and a big door are
    // guessed.
    id: 'w313792717', name: 'the shed at Brüchweg 7.1',
    exclude: [{ x: -1269.8, z: 2232.1, r: 3 }],
    floor: -28.21, storey: 2.86, base: -29.26, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w1528476325'],
    timber: { from: -25.35, colour: C.freshLarch },
    winUpTo: -25.35,
    parts: [
      { ring: [[-1269.73, 2239.09], [-1264.06, 2228.2], [-1269.98, 2225.11], [-1275.65, 2236]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1270.3, -20.13, 2224.1, -1276.66, -20.13, 2236.32, -1263.05, -22.33, 2227.88],
        [-1263.05, -22.33, 2227.88, -1276.66, -20.13, 2236.32, -1269.41, -22.33, 2240.1]
      ]
    }],
    outline: [[-1269.73, 2239.09], [-1264.06, 2228.2], [-1269.98, 2225.11], [-1275.65, 2236]],
    doors: [
      { on: [[-1269.73, 2239.09], [-1264.06, 2228.2]], s: 6.14, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The long farm shed of 2002 at Brüchweg 7.2 under a grey roof of one pitch (batch 4 of 11/1740/989). No photograph
    // shows it (Mapillary has no views of the Brüchweg and the Wildbodenstrasse; no web search for an unnamed building):
    // boards of larch over a concrete foot and big doors are guessed.
    id: 'w313792719', name: 'the shed at Brüchweg 7.2',
    exclude: [{ x: -1264.5, z: 2182.9, r: 3 }],
    floor: -28.22, storey: 3.15, base: -29.27, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -25.07, colour: C.freshLarch },
    winUpTo: -25.07,
    parts: [
      { ring: [[-1257.13, 2190.02], [-1254.62, 2185.56], [-1272.02, 2175.77], [-1274.53, 2180.23]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1253.25, -21.82, 2185.18, -1272.4, -21.82, 2174.41, -1256.74, -19.97, 2191.38],
        [-1256.74, -19.97, 2191.38, -1272.4, -21.82, 2174.41, -1275.89, -19.97, 2180.61]
      ]
    }],
    outline: [[-1257.13, 2190.02], [-1254.62, 2185.56], [-1272.02, 2175.77], [-1274.53, 2180.23]],
    doors: [
      { on: [[-1257.13, 2190.02], [-1254.62, 2185.56]], s: 2.56, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-1254.62, 2185.56], [-1272.02, 2175.77]], s: 9.98, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The stable with its annex at Brüchweg 7b (Stallanbau) under a dark saddle roof (batch 0 of 11/1740/989; drawn twice
    // by OpenStreetMap, w313792718 and w1528476321). No photograph shows it (Mapillary has no views of the Brüchweg and
    // the Wildbodenstrasse; no web search for an unnamed building): dark boards over a rubble foot and hay doors are
    // guessed.
    id: 'w313792718', name: 'the stable at Brüchweg 7b',
    exclude: [{ x: -1255.6, z: 2213.8, r: 3 }],
    floor: -28.29, storey: 2.97, base: -29.34, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w1528476321'],
    timber: { from: -25.32, colour: C.barn },
    winUpTo: -25.32,
    parts: [
      { ring: [[-1257.17, 2201.81], [-1244.95, 2208.18], [-1254.18, 2225.89], [-1266.39, 2219.53]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1260.63, -19.02, 2208.46, -1260, -16.01, 2222.86, -1257.97, -17.99, 2208.67],
        [-1260, -16.01, 2222.86, -1250.78, -16.01, 2205.14, -1257.97, -17.99, 2208.67],
        [-1257.97, -17.99, 2208.67, -1250.78, -16.01, 2205.14, -1258.85, -19.02, 2205.05],
        [-1259.21, -19.44, 2203.58, -1258.85, -19.02, 2205.05, -1257.59, -19.44, 2200.46],
        [-1258.85, -19.02, 2205.05, -1250.78, -16.01, 2205.14, -1257.59, -19.44, 2200.46],
        [-1257.59, -19.44, 2200.46, -1250.78, -16.01, 2205.14, -1250.31, -16.01, 2204.26],
        [-1250.31, -16.01, 2204.26, -1250.78, -16.01, 2205.14, -1243.6, -18.73, 2207.76],
        [-1250.78, -16.01, 2205.14, -1260, -16.01, 2222.86, -1243.6, -18.73, 2207.76],
        [-1243.6, -18.73, 2207.76, -1260, -16.01, 2222.86, -1253.75, -18.73, 2227.24],
        [-1253.75, -18.73, 2227.24, -1260, -16.01, 2222.86, -1260.47, -16.01, 2223.74],
        [-1260.47, -16.01, 2223.74, -1260, -16.01, 2222.86, -1267.74, -19.44, 2219.95],
        [-1260, -16.01, 2222.86, -1260.63, -19.02, 2208.46, -1267.74, -19.44, 2219.95],
        [-1260.63, -19.02, 2208.46, -1260.93, -19.13, 2208.43, -1267.74, -19.44, 2219.95],
        [-1260.93, -19.13, 2208.43, -1261.57, -19.44, 2208.1, -1267.74, -19.44, 2219.95]
      ]
    }],
    outline: [[-1257.17, 2201.81], [-1244.95, 2208.18], [-1254.18, 2225.89], [-1266.39, 2219.53]],
    doors: [
      { on: [[-1254.18, 2225.89], [-1244.95, 2208.18]], s: 9.99, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-1257.17, 2201.81], [-1266.39, 2219.53]], s: 9.99, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn without an address in the register under a dark saddle roof (batch 3 of 11/1740/989; drawn twice by
    // OpenStreetMap, w1528454923 and w1528476319). No photograph shows it (Mapillary has no views of the Brüchweg and the
    // Wildbodenstrasse; no web search for an unnamed building): dark boards over a rubble foot and a door are guessed.
    id: 'w1528454923', name: 'the barn south of Brüchweg 7b',
    exclude: [{ x: -1222.4, z: 2195.1, r: 3 }],
    floor: -27.93, storey: 2.65, base: -28.98, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w1528476319'],
    timber: { from: -25.28, colour: C.barn },
    winUpTo: -25.28,
    parts: [
      { ring: [[-1219.98, 2200.78], [-1227.96, 2196.56], [-1224.33, 2189.69], [-1216.35, 2193.91]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1216.12, -20.27, 2193.47, -1224.54, -20.27, 2189.02, -1216.35, -20.1, 2193.91],
        [-1220.21, -17.29, 2201.22, -1219.98, -17.46, 2200.78, -1228.63, -17.29, 2196.77],
        [-1219.98, -17.46, 2200.78, -1216.35, -20.1, 2193.91, -1228.63, -17.29, 2196.77],
        [-1216.35, -20.1, 2193.91, -1224.54, -20.27, 2189.02, -1228.63, -17.29, 2196.77]
      ]
    }],
    outline: [[-1219.98, 2200.78], [-1227.96, 2196.56], [-1224.33, 2189.69], [-1216.35, 2193.91]],
    doors: [
      { on: [[-1224.33, 2189.69], [-1227.96, 2196.56]], s: 3.89, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-1227.96, 2196.56], [-1219.98, 2200.78]], s: 4.51, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The big farm building of 2020 at Clavadelerstrasse 8b (Ökonomiegebäude) under a grey saddle roof (batch 12 of
    // 11/1740/989; drawn twice by OpenStreetMap, w1416927607 and w1528476326). No photograph shows it (Mapillary has no
    // views of the Brüchweg and the Wildbodenstrasse; no web search for an unnamed building): boards of larch over a
    // concrete foot, big doors and a row of windows are guessed.
    id: 'w1416927607', name: 'the farm building at Clavadelerstrasse 8b',
    exclude: [{ x: -1216.5, z: 2216.6, r: 3 }],
    floor: -27.78, storey: 2.98, base: -28.83, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w1528476326'],
    timber: { from: -24.8, colour: C.freshLarch },
    winUpTo: -24.8,
    parts: [
      { ring: [[-1236.08, 2231.26], [-1217.55, 2241.05], [-1196.88, 2201.93], [-1215.41, 2192.13]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1227.05, -11.37, 2236.6, -1226.82, -11.37, 2236.16, -1236.76, -15.7, 2231.47],
        [-1226.82, -11.37, 2236.16, -1206.14, -11.37, 2197.03, -1236.76, -15.7, 2231.47],
        [-1236.76, -15.7, 2231.47, -1206.14, -11.37, 2197.03, -1215.62, -15.7, 2191.46],
        [-1215.62, -15.7, 2191.46, -1206.14, -11.37, 2197.03, -1205.91, -11.37, 2196.59],
        [-1205.91, -11.37, 2196.59, -1206.14, -11.37, 2197.03, -1196.2, -15.7, 2201.72],
        [-1196.2, -15.7, 2201.72, -1206.14, -11.37, 2197.03, -1217.34, -15.7, 2241.73],
        [-1206.14, -11.37, 2197.03, -1226.82, -11.37, 2236.16, -1217.34, -15.7, 2241.73],
        [-1226.82, -11.37, 2236.16, -1227.05, -11.37, 2236.6, -1217.34, -15.7, 2241.73]
      ]
    }],
    outline: [[-1236.08, 2231.26], [-1217.55, 2241.05], [-1196.88, 2201.93], [-1215.41, 2192.13]],
    doors: [
      { on: [[-1215.41, 2192.13], [-1236.08, 2231.26]], s: 7.38, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-1215.41, 2192.13], [-1236.08, 2231.26]], s: 22.13, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-1215.41, 2192.13], [-1236.08, 2231.26]], s: 36.88, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The workshop at Clavadelerstrasse 8a (Fertigungswerkstätte; one tall storey) under a grey saddle roof (batch 4 of
    // 11/1741/990). No photograph shows it (Mapillary has no views of the Brüchweg and the Wildbodenstrasse; no web search
    // for an unnamed building): white render, a row of windows and two big grey doors are guessed.
    id: 'w127946997', name: 'the workshop at Clavadelerstrasse 8a',
    exclude: [{ x: -1182.4, z: 2092, r: 3 }],
    floor: -26.58, storey: 2.65, base: -27.63, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -23.93,
    parts: [
      { ring: [[-1191.36, 2101.76], [-1169.67, 2095.34], [-1173.51, 2082.36], [-1195.2, 2088.78]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1193.23, -15.61, 2095.41, -1171.55, -15.61, 2089, -1172.84, -19.14, 2081.12],
        [-1172.84, -19.14, 2081.12, -1171.55, -15.61, 2089, -1170.59, -15.61, 2088.71],
        [-1170.59, -15.61, 2088.71, -1171.55, -15.61, 2089, -1168.43, -18.57, 2096.02],
        [-1168.43, -18.57, 2096.02, -1171.55, -15.61, 2089, -1192.03, -18.57, 2103],
        [-1171.55, -15.61, 2089, -1193.23, -15.61, 2095.41, -1192.03, -18.57, 2103],
        [-1192.03, -18.57, 2103, -1193.23, -15.61, 2095.41, -1194.19, -15.61, 2095.7],
        [-1194.19, -15.61, 2095.7, -1193.23, -15.61, 2095.41, -1196.44, -19.14, 2088.1],
        [-1193.23, -15.61, 2095.41, -1172.84, -19.14, 2081.12, -1196.44, -19.14, 2088.1]
      ]
    }],
    outline: [[-1191.36, 2101.76], [-1169.67, 2095.34], [-1173.51, 2082.36], [-1195.2, 2088.78]],
    doors: [
      { on: [[-1191.36, 2101.76], [-1169.67, 2095.34]], s: 19.23, w: 1.1, colour: [0.22, 0.11, 0.05] },
      { on: [[-1191.36, 2101.76], [-1169.67, 2095.34]], s: 5.66, w: 3.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-1191.36, 2101.76], [-1169.67, 2095.34]], s: 16.97, w: 3.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // The house at Clavadelerstrasse 15 and 15.1 (Postgebäude in the register; three storeys) under dark saddle roofs at
    // two heights (batches 10 and 8 of 11/1741/981). No photograph shows it (Mapillary has no views of Clavadel's lanes;
    // no web search for an unnamed building): white render and green shutters as on Clavadel's older houses are guessed (a
    // web search for its address found no photograph of it).
    id: 'w121588142', name: 'the house at Clavadelerstrasse 15',
    exclude: [{ x: -1113.3, z: 3104.6, r: 3 }, { x: -1111.3, z: 3098.1, r: 3 }],
    floor: 98.77, storey: 2.67, base: 97.72, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-1106.35, 3106.3], [-1110.14, 3111.05], [-1120.38, 3102.88], [-1116.59, 3098.13]], roof: 0 },
      { ring: [[-1116.59, 3098.13], [-1114.56, 3095.59], [-1113.83, 3096.18], [-1111.92, 3093.78], [-1106.68, 3097.96], [-1110.62, 3102.9]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1110.95, 109.83, 3101.99, -1111.26, 109.83, 3102.38, -1105.65, 107.17, 3106.22],
        [-1111.26, 109.83, 3102.38, -1115.06, 109.83, 3107.13, -1105.65, 107.17, 3106.22],
        [-1105.65, 107.17, 3106.22, -1115.06, 109.83, 3107.13, -1110.06, 107.17, 3111.76],
        [-1110.06, 107.17, 3111.76, -1115.06, 109.83, 3107.13, -1115.37, 109.83, 3107.53],
        [-1115.37, 109.83, 3107.53, -1115.06, 109.83, 3107.13, -1121.08, 106.95, 3102.96],
        [-1121.08, 106.95, 3102.96, -1115.06, 109.83, 3107.13, -1118.72, 106.95, 3100],
        [-1116.28, 107.15, 3097.74, -1116.67, 106.95, 3097.43, -1116.59, 107.15, 3098.13],
        [-1116.67, 106.95, 3097.43, -1118.72, 106.95, 3100, -1116.59, 107.15, 3098.13],
        [-1116.59, 107.15, 3098.13, -1118.72, 106.95, 3100, -1113.44, 108.73, 3100.64],
        [-1118.72, 106.95, 3100, -1115.06, 109.83, 3107.13, -1113.44, 108.73, 3100.64],
        [-1115.06, 109.83, 3107.13, -1111.26, 109.83, 3102.38, -1113.44, 108.73, 3100.64],
        [-1113.44, 108.73, 3100.64, -1111.26, 109.83, 3102.38, -1113.13, 108.73, 3100.25],
        [-1111.26, 109.83, 3102.38, -1110.95, 109.83, 3101.99, -1113.13, 108.73, 3100.25]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-1109.19, 110.77, 3095.32, -1109.5, 110.77, 3095.71, -1105.98, 109.03, 3097.89],
        [-1110.23, 109.03, 3103.21, -1105.98, 109.03, 3097.89, -1110.62, 109.24, 3102.9],
        [-1105.98, 109.03, 3097.89, -1109.5, 110.77, 3095.71, -1110.62, 109.24, 3102.9],
        [-1109.5, 110.77, 3095.71, -1113.13, 110.77, 3100.25, -1110.62, 109.24, 3102.9],
        [-1110.62, 109.24, 3102.9, -1113.13, 110.77, 3100.25, -1113.44, 110.77, 3100.64],
        [-1116.59, 109.19, 3098.13, -1113.44, 110.77, 3100.64, -1116.28, 109.19, 3097.74],
        [-1113.44, 110.77, 3100.64, -1113.13, 110.77, 3100.25, -1116.28, 109.19, 3097.74],
        [-1116.67, 108.99, 3097.43, -1116.28, 109.19, 3097.74, -1114.64, 108.99, 3094.89],
        [-1114.64, 108.99, 3094.89, -1116.28, 109.19, 3097.74, -1113.91, 109.36, 3095.48],
        [-1116.28, 109.19, 3097.74, -1113.13, 110.77, 3100.25, -1113.91, 109.36, 3095.48],
        [-1113.13, 110.77, 3100.25, -1109.5, 110.77, 3095.71, -1113.91, 109.36, 3095.48],
        [-1113.91, 109.36, 3095.48, -1109.5, 110.77, 3095.71, -1112, 109.36, 3093.08],
        [-1109.5, 110.77, 3095.71, -1109.19, 110.77, 3095.32, -1112, 109.36, 3093.08]
      ]
    }],
    outline: [[-1120.38, 3102.88], [-1110.14, 3111.05], [-1106.35, 3106.3], [-1110.62, 3102.9], [-1106.68, 3097.96], [-1111.92, 3093.78], [-1113.83, 3096.18], [-1114.56, 3095.59]],
    balconies: [
      { on: [[-1120.38, 3102.88], [-1110.14, 3111.05]], s0: 0.5, s1: 12.5, floors: [101.44, 104.11], depth: 1.3, rail: 'timber' },
      { on: [[-1120.38, 3102.88], [-1110.14, 3111.05]], s0: 5.5, s1: 8.25, floors: [106.78], depth: 1.3, rail: 'timber' },
      { on: [[-1110.14, 3111.05], [-1106.35, 3106.3]], s0: 0.5, s1: 5, floors: [101.44], depth: 1.3, rail: 'timber' },
      { on: [[-1110.14, 3111.05], [-1106.35, 3106.3]], s0: 0.5, s1: 5.5, floors: [104.11], depth: 1.3, rail: 'timber' },
      { on: [[-1110.62, 3102.9], [-1106.68, 3097.96]], s0: 0.5, s1: 5.75, floors: [104.11, 106.78], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-1120.38, 3102.88], [-1110.14, 3111.05]], s: 6.55, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1113.2, 3103.37, 110.73]]
  },
  {
    // The house at Klinikstrasse 9 (three storeys) under a dark saddle roof (batch 2 of 11/1741/983). No photograph shows
    // it (Mapillary has no views of Clavadel's lanes; no web search for an unnamed building): cream render, brown shutters
    // and timber balconies are guessed.
    id: 'w121653246', name: 'the house at Klinikstrasse 9',
    exclude: [{ x: -1097.7, z: 2817, r: 3 }],
    floor: 107.23, storey: 3.03, base: 106.18, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-1090.24, 2827.58], [-1089.59, 2806.9], [-1103.88, 2806.46], [-1104.53, 2827.14]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1088.79, 121.65, 2829.13, -1097.97, 128.33, 2827.34, -1098.02, 128.33, 2828.84],
        [-1107.28, 121.79, 2827.1, -1107.32, 121.79, 2828.55, -1106.03, 122.67, 2827.14],
        [-1106.03, 122.67, 2827.14, -1107.32, 121.79, 2828.55, -1099.95, 126.94, 2827.33],
        [-1107.32, 121.79, 2828.55, -1098.02, 128.33, 2828.84, -1099.95, 126.94, 2827.33],
        [-1098.02, 128.33, 2828.84, -1097.97, 128.33, 2827.34, -1099.95, 126.94, 2827.33],
        [-1099.95, 126.94, 2827.33, -1097.97, 128.33, 2827.34, -1099.95, 126.94, 2827.28],
        [-1097.97, 127.38, 2827.39, -1097.97, 127.38, 2827.36, -1099.95, 126.94, 2827.33],
        [-1099.95, 126.94, 2827.33, -1097.97, 127.38, 2827.36, -1106.03, 125.59, 2827.14],
        [-1097.97, 127.38, 2827.36, -1097.97, 127.38, 2827.34, -1106.03, 125.59, 2827.14],
        [-1097.97, 127.38, 2827.34, -1099.95, 126.94, 2827.28, -1106.03, 125.59, 2827.14],
        [-1106.03, 125.59, 2827.14, -1099.95, 126.94, 2827.28, -1105.74, 125.59, 2817.95],
        [-1105.74, 125.59, 2817.95, -1099.95, 126.94, 2827.28, -1099.66, 126.94, 2818.14],
        [-1099.95, 126.94, 2827.28, -1097.97, 128.33, 2827.34, -1099.66, 126.94, 2818.14],
        [-1097.97, 128.33, 2827.34, -1097.33, 128.33, 2806.66, -1099.66, 126.94, 2818.14],
        [-1100.46, 126.38, 2818.11, -1099.66, 126.94, 2818.14, -1100.11, 126.38, 2807.1],
        [-1099.66, 126.94, 2818.14, -1097.33, 128.33, 2806.66, -1100.11, 126.38, 2807.1],
        [-1106.65, 121.79, 2806.9, -1105.4, 122.67, 2806.94, -1106.58, 121.79, 2804.87],
        [-1105.4, 122.67, 2806.94, -1100.11, 126.38, 2807.1, -1106.58, 121.79, 2804.87],
        [-1106.58, 121.79, 2804.87, -1100.11, 126.38, 2807.1, -1097.28, 128.33, 2805.16],
        [-1100.11, 126.38, 2807.1, -1097.33, 128.33, 2806.66, -1097.28, 128.33, 2805.16],
        [-1097.28, 128.33, 2805.16, -1097.33, 128.33, 2806.66, -1088.05, 121.65, 2805.45],
        [-1097.33, 128.33, 2806.66, -1097.97, 128.33, 2827.34, -1088.05, 121.65, 2805.45],
        [-1097.97, 128.33, 2827.34, -1088.79, 121.65, 2829.13, -1088.05, 121.65, 2805.45],
        [-1105.74, 125.48, 2817.95, -1100.46, 126.38, 2818.11, -1105.4, 125.48, 2806.94],
        [-1105.4, 125.48, 2806.94, -1100.46, 126.38, 2818.11, -1100.11, 126.38, 2807.1]
      ]
    }],
    steps: [
      [-1099.95, 126.94, 2827.33, -1106.03, 125.59, 2827.14, -1106.03, 122.67, 2827.14],
      [-1100.11, 126.38, 2807.1, -1105.4, 122.67, 2806.94, -1105.4, 125.48, 2806.94],
      [-1105.4, 122.67, 2806.94, -1105.74, 122.67, 2817.95, -1105.4, 125.48, 2806.94],
      [-1105.4, 125.48, 2806.94, -1105.74, 122.67, 2817.95, -1105.74, 125.48, 2817.95],
      [-1105.74, 122.67, 2817.95, -1106.03, 122.67, 2827.14, -1105.74, 125.48, 2817.95],
      [-1106.03, 122.67, 2827.14, -1106.03, 125.59, 2827.14, -1105.74, 125.48, 2817.95],
      [-1106.03, 125.59, 2827.14, -1105.74, 125.59, 2817.95, -1105.74, 125.48, 2817.95],
      [-1105.74, 125.48, 2817.95, -1105.74, 125.59, 2817.95, -1100.46, 126.38, 2818.11],
      [-1105.74, 125.59, 2817.95, -1099.66, 126.94, 2818.14, -1100.46, 126.38, 2818.11]
    ],
    outline: [[-1090.24, 2827.58], [-1089.59, 2806.9], [-1103.88, 2806.46], [-1104.53, 2827.14]],
    balconies: [
      { on: [[-1103.88, 2806.46], [-1104.53, 2827.14]], s0: 0.5, s1: 15.5, floors: [110.26], depth: 1.3, rail: 'timber' },
      { on: [[-1103.88, 2806.46], [-1104.53, 2827.14]], s0: 0.5, s1: 20, floors: [113.29, 116.32, 119.35], depth: 1.3, rail: 'timber' },
      { on: [[-1103.88, 2806.46], [-1104.53, 2827.14]], s0: 0.75, s1: 20, floors: [122.38], depth: 1.3, rail: 'timber' },
      { on: [[-1104.53, 2827.14], [-1090.24, 2827.58]], s0: 0.5, s1: 9, floors: [113.29], depth: 1.3, rail: 'timber' },
      { on: [[-1104.53, 2827.14], [-1090.24, 2827.58]], s0: 0.5, s1: 10.75, floors: [116.32], depth: 1.3, rail: 'timber' },
      { on: [[-1104.53, 2827.14], [-1090.24, 2827.58]], s0: 0.5, s1: 13.5, floors: [119.35], depth: 1.3, rail: 'timber' },
      { on: [[-1104.53, 2827.14], [-1090.24, 2827.58]], s0: 0.5, s1: 11.25, floors: [122.38], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-1103.88, 2806.46], [-1104.53, 2827.14]], s: 10.35, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1096.86, 2820.58, 129.23]]
  },
  {
    // The house of 1999 at Klinikstrasse 7 (two storeys) dug into the slope under a flat roof of grass (batch 1 of
    // 11/1741/983; the aerial photograph shows its green roof). No photograph shows it (Mapillary has no views of
    // Clavadel's lanes; no web search for an unnamed building): white render and dark frames are guessed.
    id: 'w121653258', name: 'the house at Klinikstrasse 7',
    exclude: [{ x: -1093.7, z: 2851, r: 3 }],
    floor: 110.75, storey: 2.89, base: 109.7, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    modern: true,
    parts: [
      { ring: [[-1087.59, 2870], [-1098.57, 2871.72], [-1099.97, 2853.69], [-1100.14, 2839.54], [-1100.15, 2830.66], [-1088.77, 2831.49], [-1089.5, 2845.55], [-1087.5, 2845.28], [-1087.23, 2856.75], [-1089.23, 2857.3]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1089.86, 122.67, 2858.27, -1097.9, 122.67, 2870.68, -1087.59, 123.06, 2870],
        [-1087.59, 123.06, 2870, -1097.9, 122.67, 2870.68, -1098.57, 122.67, 2871.72],
        [-1098.57, 122.67, 2871.72, -1097.9, 122.67, 2870.68, -1099.97, 122.67, 2853.69],
        [-1097.9, 122.67, 2870.68, -1089.86, 122.67, 2858.27, -1099.97, 122.67, 2853.69],
        [-1100.15, 122.67, 2830.66, -1100.14, 122.67, 2839.54, -1088.77, 122.67, 2831.49],
        [-1088.77, 122.67, 2831.49, -1100.14, 122.67, 2839.54, -1089.5, 122.67, 2845.55],
        [-1100.14, 122.67, 2839.54, -1099.97, 122.67, 2853.69, -1089.5, 122.67, 2845.55],
        [-1087.5, 122.67, 2845.28, -1089.5, 122.67, 2845.55, -1087.23, 122.67, 2856.75],
        [-1087.23, 122.67, 2856.75, -1089.5, 122.67, 2845.55, -1089.23, 122.67, 2857.3],
        [-1089.5, 122.67, 2845.55, -1099.97, 122.67, 2853.69, -1089.23, 122.67, 2857.3],
        [-1099.97, 122.67, 2853.69, -1089.86, 122.67, 2858.27, -1089.23, 122.67, 2857.3],
        [-1089.86, 122.67, 2858.27, -1087.59, 123.06, 2870, -1089.23, 122.67, 2857.3]
      ]
    }],
    outline: [[-1087.59, 2870], [-1098.57, 2871.72], [-1099.97, 2853.69], [-1100.14, 2839.54], [-1100.15, 2830.66], [-1088.77, 2831.49], [-1089.5, 2845.55], [-1087.5, 2845.28], [-1087.23, 2856.75], [-1089.23, 2857.3]],
    doors: [
      { on: [[-1087.59, 2870], [-1089.23, 2857.3]], s: 6.4, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A block of six storeys without an address in the register (flat roof, top 135.4; batch 1 of 11/1741/982) with a low
    // round-ended hall on its north-west (top 122.6), by the park west of the Zürcher Höhenklinik. Web photographs of the
    // Zürcher Höhenklinik Davos (aerial views of the clinic from the south-west and the west, the yellow block from the
    // south and from the north-east; sure: the yellow block stands at the south-east end of the clinic's curved white
    // wing, as in the aerial photograph, its long south-west front and the lower wing with a roof terrace on its
    // north-east match the survey) show it at the left of the clinic's park: a white ground floor under five storeys of
    // brown boards, balconies in recessed bays on its south-west front, the low white hall with a row of windows (fairly
    // sure: its place by the park and the hall at its north-west end match).
    id: 'w121653252', name: 'the clinic\'s staff house (Klinikstrasse)',
    exclude: [{ x: -1076.6, z: 2930.6, r: 3 }],
    floor: 114.03, storey: 3, base: 112.98, colour: C.larch, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    bands: [[117.03, C.white]],
    parts: [
      { ring: [[-1058.23, 2936.75], [-1064.14, 2932.49], [-1063.18, 2931.17], [-1071.16, 2925.42], [-1071.98, 2926.56], [-1078.44, 2921.91], [-1085.01, 2931.03], [-1062.88, 2946.98], [-1057.45, 2939.44], [-1059.24, 2938.15]], top: 135.35 },
      { ring: [[-1091.6, 2930.85], [-1095.57, 2928], [-1095.36, 2924.05], [-1094.75, 2921.58], [-1093.72, 2919.85], [-1092.25, 2917.81], [-1090.68, 2916.4], [-1088.38, 2914.88], [-1086.71, 2914.21], [-1072.46, 2924.48], [-1073.28, 2925.62], [-1078.44, 2921.91], [-1085.01, 2931.04], [-1084.59, 2931.34], [-1085.24, 2932.83], [-1089.23, 2930.91]], top: 122.59, colour: C.white }
    ],
    roofs: [],
    outline: [[-1058.23, 2936.75], [-1064.14, 2932.49], [-1063.18, 2931.17], [-1071.16, 2925.42], [-1071.98, 2926.56], [-1073.28, 2925.62], [-1072.46, 2924.48], [-1086.71, 2914.21], [-1088.38, 2914.88], [-1090.68, 2916.4], [-1092.25, 2917.81], [-1093.72, 2919.85], [-1094.75, 2921.58], [-1095.36, 2924.05], [-1095.57, 2928], [-1091.6, 2930.85], [-1089.23, 2930.91], [-1085.24, 2932.83], [-1084.59, 2931.34], [-1062.88, 2946.98], [-1057.45, 2939.44], [-1059.24, 2938.15]],
    cornice: { out: 0.4, thick: 0.35, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[-1085.01, 2931.03], [-1062.88, 2946.98]], s0: 0.5, s1: 21, floors: [123.03], depth: 1.4, rail: 'timberWhite' },
      { on: [[-1085.01, 2931.03], [-1062.88, 2946.98]], s0: 0.5, s1: 26.75, floors: [126.03, 129.03, 132.03], depth: 1.4, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[-1063.18, 2931.17], [-1071.16, 2925.42]], s: 4.92, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The house Bellevue at Klinikstrasse 1 (three storeys) under a dark saddle roof (batch 6 of 11/1741/981) with its
    // lean-to and porch on the north-west (batch 11) and the carport under a lean-to on its east (batch 12, w1530749983).
    // A web photograph of a house named Bellevue on its gable (fairly sure: a white house of three storeys on the slope
    // above a lane, a top storey and gable of fresh larch, balconies of larch, a carport of stone under it) shows it;
    // taken from it.
    id: 'w121588177', name: 'Haus Bellevue (Klinikstrasse 1)',
    exclude: [{ x: -1064.3, z: 3086.9, r: 3 }, { x: -1073.5, z: 3078.8, r: 3 }, { x: -1071.5, z: 3086.8, r: 3 }],
    floor: 109.73, storey: 3.3, base: 108.68, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    also: ['w1530749983'],
    timber: { from: 116.33, colour: C.freshLarch },
    parts: [
      { ring: [[-1064.48, 3082.21], [-1064.82, 3082.02], [-1064.74, 3081.87], [-1059.44, 3084.81], [-1062.01, 3089.45], [-1064.15, 3088.26], [-1066.27, 3092.07], [-1069.09, 3090.51]], top: 119.28 },
      { ring: [[-1070.33, 3074.23], [-1071.85, 3076.97], [-1074.43, 3075.54], [-1072.9, 3072.8]], top: 119.34 },
      { ring: [[-1071.46, 3078.33], [-1075.07, 3084.83], [-1078.52, 3082.92], [-1074.43, 3075.54], [-1068.47, 3078.85], [-1068.96, 3079.72]], roof: 0 },
      { ring: [[-1071.46, 3078.33], [-1078.67, 3091.32], [-1071.69, 3095.2], [-1064.48, 3082.21]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1075.07, 120.33, 3084.83, -1071.46, 120.33, 3078.33, -1075.58, 120.36, 3084.55],
        [-1075.58, 120.36, 3084.55, -1071.46, 120.33, 3078.33, -1078.52, 120.5, 3082.92],
        [-1078.52, 120.5, 3082.92, -1071.46, 120.33, 3078.33, -1074.43, 120.5, 3075.54],
        [-1074.43, 120.5, 3075.54, -1071.46, 120.33, 3078.33, -1071.48, 120.36, 3077.18],
        [-1071.48, 120.36, 3077.18, -1071.46, 120.33, 3078.33, -1068.47, 120.22, 3078.85],
        [-1068.47, 120.22, 3078.85, -1071.46, 120.33, 3078.33, -1068.96, 120.22, 3079.72]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-1071.3, 119.73, 3096.56, -1075.09, 123.31, 3093.31, -1075.58, 123.31, 3094.18],
        [-1075.58, 123.31, 3094.18, -1075.09, 123.31, 3093.31, -1080.03, 119.23, 3091.71],
        [-1075.95, 119.23, 3084.35, -1080.03, 119.23, 3091.71, -1075.58, 119.57, 3084.55],
        [-1080.03, 119.23, 3091.71, -1075.09, 123.31, 3093.31, -1075.58, 119.57, 3084.55],
        [-1075.09, 123.31, 3093.31, -1067.88, 123.31, 3080.32, -1075.58, 119.57, 3084.55],
        [-1075.58, 119.57, 3084.55, -1067.88, 123.31, 3080.32, -1071.48, 119.57, 3077.18],
        [-1071.48, 119.57, 3077.18, -1067.88, 123.31, 3080.32, -1067.4, 123.31, 3079.45],
        [-1067.4, 123.31, 3079.45, -1067.88, 123.31, 3080.32, -1063.12, 119.73, 3081.82],
        [-1067.88, 123.31, 3080.32, -1075.09, 123.31, 3093.31, -1063.12, 119.73, 3081.82],
        [-1075.09, 123.31, 3093.31, -1071.3, 119.73, 3096.56, -1063.12, 119.73, 3081.82]
      ]
    }],
    outline: [[-1075.07, 3084.83], [-1078.67, 3091.32], [-1071.69, 3095.2], [-1069.09, 3090.51], [-1066.27, 3092.07], [-1064.15, 3088.26], [-1062.01, 3089.45], [-1059.44, 3084.81], [-1064.74, 3081.87], [-1064.82, 3082.02], [-1068.96, 3079.72], [-1068.47, 3078.85], [-1071.85, 3076.97], [-1070.33, 3074.23], [-1072.9, 3072.8], [-1078.52, 3082.92]],
    balconies: [
      { on: [[-1078.67, 3091.32], [-1071.69, 3095.2]], s0: 0.5, s1: 7.25, floors: [113.03, 116.33], depth: 1.4, rail: 'timberLight' },
      { on: [[-1078.67, 3091.32], [-1071.69, 3095.2]], s0: 2.75, s1: 5.75, floors: [119.63], depth: 1.4, rail: 'timberLight' }
    ],
    doors: [
      { on: [[-1066.27, 3092.07], [-1064.15, 3088.26]], s: 2.18, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1071.93, 3089.46, 124.21]]
  },
  {
    // The staff house Gadmer at Klinikstrasse 3 (two storeys) under a dark saddle roof with a lower wing on its west
    // (batches 3 and 5 of 11/1741/981). No photograph shows it (Mapillary has no views of Clavadel's lanes; no web search
    // for an unnamed building): off-white render and green shutters are guessed; the wing's low north-west wall, under its
    // lean-to, two windows of its own.
    id: 'w121588132', name: 'Personalhaus Gadmer (Klinikstrasse 3)',
    exclude: [{ x: -1058.5, z: 3076.5, r: 3 }, { x: -1050.9, z: 3076.8, r: 3 }],
    floor: 112.51, storey: 2.99, base: 111.46, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-1056.82, 3078.81], [-1056.87, 3078.77], [-1054, 3074.78], [-1058.31, 3071.67], [-1063.02, 3078.2], [-1058.65, 3081.35]], roof: 0 },
      { ring: [[-1056.82, 3078.81], [-1050.94, 3083.04], [-1045.02, 3074.83], [-1050.95, 3070.55]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1056.82, 118.31, 3078.81, -1056.87, 118.3, 3078.77, -1058.65, 118.31, 3081.35],
        [-1058.65, 118.31, 3081.35, -1056.87, 118.3, 3078.77, -1063.02, 117.51, 3078.2],
        [-1063.02, 117.51, 3078.2, -1056.87, 118.3, 3078.77, -1058.31, 117.51, 3071.67],
        [-1058.31, 117.51, 3071.67, -1056.87, 118.3, 3078.77, -1054, 118.3, 3074.78]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-1047.28, 123.17, 3071.97, -1047.86, 123.17, 3072.78, -1043.63, 121.52, 3074.6],
        [-1043.63, 121.52, 3074.6, -1047.86, 123.17, 3072.78, -1050.71, 121.52, 3084.44],
        [-1047.86, 123.17, 3072.78, -1053.78, 123.17, 3081, -1050.71, 121.52, 3084.44],
        [-1050.71, 121.52, 3084.44, -1053.78, 123.17, 3081, -1054.37, 123.17, 3081.81],
        [-1054.37, 123.17, 3081.81, -1053.78, 123.17, 3081, -1058.27, 121.51, 3078.99],
        [-1058.27, 121.51, 3078.99, -1053.78, 123.17, 3081, -1051.18, 121.51, 3069.16],
        [-1053.78, 123.17, 3081, -1047.86, 123.17, 3072.78, -1051.18, 121.51, 3069.16],
        [-1047.86, 123.17, 3072.78, -1047.28, 123.17, 3071.97, -1051.18, 121.51, 3069.16]
      ]
    }],
    outline: [[-1056.82, 3078.81], [-1050.94, 3083.04], [-1045.02, 3074.83], [-1050.95, 3070.55]],
    more: [{ id: 'w121588132', ring: [[-1056.82, 3078.81], [-1056.87, 3078.77], [-1054, 3074.78], [-1058.31, 3071.67], [-1063.02, 3078.2], [-1058.65, 3081.35]] }],
    doors: [
      { on: [[-1056.82, 3078.81], [-1050.94, 3083.04]], s: 3.62, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1050.49, 3074.89, 124.07]],
    glazing: [
      { on: [[-1058.31, 3071.67], [-1063.02, 3078.2]], s0: 1.6, s1: 2.8, y0: 114.9, y1: 116.4 },
      { on: [[-1058.31, 3071.67], [-1063.02, 3078.2]], s0: 5.2, s1: 6.4, y0: 114.9, y1: 116.4 }
    ]
  },
  {
    // The house Livonia at Klinikstrasse 8 (five storeys on the slope) under a dark saddle roof (batch 0 of 11/1741/983).
    // No photograph shows it (Mapillary has no views of Clavadel's lanes; no web search for an unnamed building): cream
    // render under a top storey of larch, brown shutters and balconies on every storey to the south-west are guessed (a
    // web search for its name found only the clinic).
    id: 'w121653260', name: 'the house Livonia (Klinikstrasse 8)',
    exclude: [{ x: -1037.1, z: 2877.5, r: 3 }],
    floor: 134.05, storey: 3.07, base: 133, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 143.26, colour: C.larch },
    parts: [
      { ring: [[-1048.81, 2877.06], [-1042.06, 2866.92], [-1025.4, 2878.13], [-1032.11, 2888.19]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1032.77, 152.03, 2871.96, -1042.33, 146.18, 2865.53, -1033.32, 152.03, 2872.8],
        [-1042.33, 146.18, 2865.53, -1050.2, 146.18, 2877.34, -1033.32, 152.03, 2872.8],
        [-1033.32, 152.03, 2872.8, -1050.2, 146.18, 2877.34, -1040.05, 152.03, 2882.9],
        [-1050.2, 146.18, 2877.34, -1040.61, 152.03, 2883.73, -1040.05, 152.03, 2882.9],
        [-1040.61, 152.03, 2883.73, -1031.83, 146.47, 2889.58, -1040.05, 152.03, 2882.9],
        [-1031.83, 146.47, 2889.58, -1024.01, 146.47, 2877.85, -1040.05, 152.03, 2882.9],
        [-1040.05, 152.03, 2882.9, -1024.01, 146.47, 2877.85, -1033.32, 152.03, 2872.8],
        [-1033.32, 152.03, 2872.8, -1024.01, 146.47, 2877.85, -1032.77, 152.03, 2871.96]
      ]
    }],
    outline: [[-1048.81, 2877.06], [-1042.06, 2866.92], [-1025.4, 2878.13], [-1032.11, 2888.19]],
    balconies: [
      { on: [[-1048.81, 2877.06], [-1032.11, 2888.19]], s0: 0.5, s1: 19.5, floors: [137.12, 140.19, 143.26], depth: 1.6, rail: 'timberWhite' },
      { on: [[-1048.81, 2877.06], [-1032.11, 2888.19]], s0: 4.25, s1: 16.5, floors: [146.33], depth: 1.6, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[-1042.06, 2866.92], [-1048.81, 2877.06]], s: 6.09, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1036.26, 2875.58, 152.93]]
  },
  {
    // The staff house Zippert of 1900 at Klinikstrasse 2 (two storeys) under a dark saddle roof (batch 9 of 11/1741/981)
    // and the wing joining it to the house behind (batch 1; one outline under both roofs, set by hand on the survey's
    // walls). No photograph shows it (Mapillary has no views of Clavadel's lanes; no web search for an unnamed building):
    // white render and green shutters are guessed.
    id: 'w121588184', name: 'Personalhaus Zippert (Klinikstrasse 2 and 2a)',
    exclude: [{ x: -1018.3, z: 3079.4, r: 3 }, { x: -1013.2, z: 3075.3, r: 3 }],
    floor: 111.39, storey: 2.65, base: 110.34, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-1017.25, 3085.21], [-1024.18, 3080.42], [-1019.49, 3073.63], [-1017.5, 3075], [-1013.2, 3068.7], [-1012.3, 3069.4], [-1008.6, 3073.1], [-1014.8, 3082], [-1015, 3081.9]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1021.54, 121.09, 3083.46, -1020.97, 121.09, 3082.64, -1025.57, 118.75, 3080.67],
        [-1025.57, 118.75, 3080.67, -1020.97, 121.09, 3082.64, -1019.74, 118.75, 3072.24],
        [-1020.97, 121.09, 3082.64, -1016.27, 121.09, 3075.85, -1019.74, 118.75, 3072.24],
        [-1019.74, 118.75, 3072.24, -1016.27, 121.09, 3075.85, -1015.71, 121.09, 3075.03],
        [-1015.71, 121.09, 3075.03, -1016.27, 121.09, 3075.85, -1015.09, 120.78, 3075.46],
        [-1015.09, 120.78, 3075.46, -1016.27, 121.09, 3075.85, -1015.66, 120.78, 3076.28],
        [-1015.66, 120.78, 3076.28, -1016.27, 121.09, 3075.85, -1018.04, 120.78, 3079.73],
        [-1016.27, 121.09, 3075.85, -1020.97, 121.09, 3082.64, -1018.04, 120.78, 3079.73],
        [-1015.08, 120.78, 3075.47, -1015.65, 120.78, 3076.29, -1011.17, 118.83, 3078.17],
        [-1015.65, 120.78, 3076.29, -1018.03, 120.78, 3079.74, -1011.17, 118.83, 3078.17],
        [-1011.17, 118.83, 3078.17, -1018.03, 120.78, 3079.74, -1017, 118.83, 3086.6],
        [-1018.03, 120.78, 3079.74, -1020.97, 121.09, 3082.64, -1017, 118.83, 3086.6],
        [-1020.97, 121.09, 3082.64, -1021.54, 121.09, 3083.46, -1017, 118.83, 3086.6],
        [-1015.51, 119.21, 3082.7, -1014.53, 118.58, 3083.38, -1014.95, 119.21, 3081.88],
        [-1014.95, 119.21, 3081.88, -1014.53, 118.58, 3083.38, -1012.56, 119.21, 3078.43],
        [-1015.65, 121.19, 3076.29, -1012.56, 119.21, 3078.43, -1015.09, 121.19, 3075.46],
        [-1011.87, 121.19, 3070.8, -1015.09, 121.19, 3075.46, -1008.61, 119.1, 3073.06],
        [-1015.09, 121.19, 3075.46, -1012.56, 119.21, 3078.43, -1008.61, 119.1, 3073.06],
        [-1008.61, 119.1, 3073.06, -1012.56, 119.21, 3078.43, -1007.78, 118.58, 3073.63],
        [-1012.56, 119.21, 3078.43, -1014.53, 118.58, 3083.38, -1007.78, 118.58, 3073.63],
        [-1011.69, 120.27, 3068.54, -1013.42, 118.58, 3067.34, -1012.26, 120.27, 3069.36],
        [-1012.26, 120.27, 3069.36, -1013.42, 118.58, 3067.34, -1012.81, 120.27, 3070.15],
        [-1011.87, 121.19, 3070.8, -1012.81, 120.27, 3070.15, -1015.66, 121.19, 3076.28],
        [-1015.66, 121.19, 3076.28, -1012.81, 120.27, 3070.15, -1017.5, 119.38, 3075],
        [-1017.5, 119.38, 3075, -1012.81, 120.27, 3070.15, -1018.33, 118.58, 3074.43],
        [-1012.81, 120.27, 3070.15, -1013.42, 118.58, 3067.34, -1018.33, 118.58, 3074.43],
        [-1018.03, 121.19, 3079.74, -1015.65, 121.19, 3076.29, -1018.04, 121.19, 3079.73],
        [-1018.04, 121.19, 3079.73, -1015.65, 121.19, 3076.29, -1015.66, 121.19, 3076.28],
        [-1018.04, 121.19, 3079.73, -1011.87, 121.19, 3070.8, -1015.66, 121.19, 3076.28]
      ]
    }],
    outline: [[-1017.25, 3085.21], [-1024.18, 3080.42], [-1019.49, 3073.63], [-1017.5, 3075], [-1013.2, 3068.7], [-1012.3, 3069.4], [-1008.6, 3073.1], [-1014.8, 3082], [-1015, 3081.9]],
    doors: [
      { on: [[-1024.18, 3080.42], [-1017.25, 3085.21]], s: 4.21, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1014.77, 3073.42, 122.09]]
  },
  {
    // The house behind the staff house Zippert at Klinikstrasse 2a (two storeys) under a dark saddle roof (batch 3 of
    // 11/1742/981). No photograph shows it (Mapillary has no views of Clavadel's lanes; no web search for an unnamed
    // building): cream render and green shutters are guessed.
    id: 'w121588188', name: 'Haus Zippert hinten (Klinikstrasse 2a)',
    exclude: [{ x: -1005, z: 3069.2, r: 3 }],
    floor: 112.76, storey: 3.14, base: 111.71, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-1003.05, 3076.91], [-997.18, 3068.42], [-1006.94, 3061.66], [-1012.81, 3070.15]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1009.2, 125.09, 3064.93, -999.44, 125.09, 3071.69, -995.78, 123.02, 3068.16],
        [-995.78, 123.02, 3068.16, -999.44, 125.09, 3071.69, -998.62, 125.09, 3072.26],
        [-998.62, 125.09, 3072.26, -999.44, 125.09, 3071.69, -1002.8, 122.15, 3078.3],
        [-1002.8, 122.15, 3078.3, -999.44, 125.09, 3071.69, -1014.2, 122.15, 3070.4],
        [-999.44, 125.09, 3071.69, -1009.2, 125.09, 3064.93, -1014.2, 122.15, 3070.4],
        [-1014.2, 122.15, 3070.4, -1009.2, 125.09, 3064.93, -1010.02, 125.09, 3064.36],
        [-1010.02, 125.09, 3064.36, -1009.2, 125.09, 3064.93, -1007.19, 123.02, 3060.27],
        [-1009.2, 125.09, 3064.93, -995.78, 123.02, 3068.16, -1007.19, 123.02, 3060.27]
      ]
    }],
    outline: [[-1003.05, 3076.91], [-997.18, 3068.42], [-1006.94, 3061.66], [-1012.81, 3070.15]],
    balconies: [
      { on: [[-1012.81, 3070.15], [-1003.05, 3076.91]], s0: 0.5, s1: 11.25, floors: [115.9, 119.04], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-997.18, 3068.42], [-1006.94, 3061.66]], s: 5.94, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1002.1, 3068.76, 125.99]]
  },
  {
    // The clinic's staff house at Klinikstrasse 4 (two storeys) under a dark saddle roof (batch 5 of 11/1742/981). No
    // photograph shows it (Mapillary has no views of Clavadel's lanes; no web search for an unnamed building): white
    // render under a top storey of larch, brown shutters and timber balconies are guessed.
    id: 'w121588183', name: 'the staff house at Klinikstrasse 4',
    exclude: [{ x: -986.1, z: 3095.9, r: 3 }],
    floor: 110.59, storey: 3.14, base: 109.54, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 116.87, colour: C.larch },
    parts: [
      { ring: [[-975.92, 3096.96], [-979.53, 3088.7], [-996.29, 3096.01], [-993.11, 3103.29], [-986.38, 3100.35], [-985.95, 3101.33]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-980.07, 120.57, 3088.93, -993.69, 120.57, 3094.88, -983.11, 122.02, 3094.05],
        [-980.63, 122.02, 3099.47, -980.8, 122.02, 3099.08, -986.29, 120.39, 3100.55],
        [-980.8, 122.02, 3099.08, -983.11, 122.02, 3094.05, -986.29, 120.39, 3100.55],
        [-986.29, 120.39, 3100.55, -983.11, 122.02, 3094.05, -994.81, 122.02, 3099.4],
        [-983.11, 122.02, 3094.05, -993.69, 120.57, 3094.88, -994.81, 122.02, 3099.4],
        [-994.81, 122.02, 3099.4, -993.69, 120.57, 3094.88, -998.26, 119.94, 3095.24],
        [-998.26, 119.94, 3095.24, -993.69, 120.57, 3094.88, -978.75, 119.94, 3086.72],
        [-993.69, 120.57, 3094.88, -980.07, 120.57, 3088.93, -978.75, 119.94, 3086.72],
        [-978.75, 119.94, 3086.72, -980.07, 120.57, 3088.93, -973.95, 119.93, 3097.73],
        [-980.07, 120.57, 3088.93, -983.11, 122.02, 3094.05, -973.95, 119.93, 3097.73],
        [-983.11, 122.02, 3094.05, -980.8, 122.02, 3099.08, -973.95, 119.93, 3097.73],
        [-980.8, 122.02, 3099.08, -980.63, 122.02, 3099.47, -973.95, 119.93, 3097.73],
        [-973.95, 119.93, 3097.73, -980.63, 122.02, 3099.47, -980.18, 122.02, 3100.45],
        [-980.18, 122.02, 3100.45, -980.63, 122.02, 3099.47, -986.72, 119.94, 3103.3],
        [-986.72, 119.94, 3103.3, -980.63, 122.02, 3099.47, -987.15, 119.94, 3102.32],
        [-980.63, 122.02, 3099.47, -986.29, 120.39, 3100.55, -987.15, 119.94, 3102.32],
        [-986.29, 120.39, 3100.55, -994.81, 122.02, 3099.4, -987.15, 119.94, 3102.32],
        [-993.89, 119.94, 3105.26, -987.15, 119.94, 3102.32, -996.17, 122.02, 3100.02],
        [-987.15, 119.94, 3102.32, -994.81, 122.02, 3099.4, -996.17, 122.02, 3100.02],
        [-994.81, 122.02, 3099.4, -998.26, 119.94, 3095.24, -996.17, 122.02, 3100.02]
      ]
    }],
    outline: [[-975.92, 3096.96], [-979.53, 3088.7], [-996.29, 3096.01], [-993.11, 3103.29], [-986.38, 3100.35], [-985.95, 3101.33]],
    balconies: [
      { on: [[-996.29, 3096.01], [-993.11, 3103.29]], s0: 0.5, s1: 7.25, floors: [113.73, 116.87], depth: 1.3, rail: 'timber' },
      { on: [[-993.11, 3103.29], [-986.38, 3100.35]], s0: 0.5, s1: 6.75, floors: [113.73, 116.87], depth: 1.3, rail: 'timber' },
      { on: [[-985.95, 3101.33], [-975.92, 3096.96]], s0: 0.5, s1: 10.25, floors: [113.73, 116.87], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-996.29, 3096.01], [-993.11, 3103.29]], s: 3.97, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-985.75, 3099.4, 122.92]]
  },
  {
    // The staff house Schwendi at Clavadeleralpstrasse 2 (two storeys) under a dark saddle roof (batch 0 of 11/1742/982).
    // No photograph shows it (Mapillary has no views of Clavadel's lanes; no web search for an unnamed building): white
    // render under a top storey of dark logs, green shutters and a timber balcony are guessed.
    id: 'w121653264', name: 'Personalhaus Schwendi (Clavadeleralpstrasse 2)',
    exclude: [{ x: -985.8, z: 2899.6, r: 3 }],
    floor: 147.59, storey: 2.71, base: 146.54, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 153.01, colour: C.logs },
    parts: [
      { ring: [[-985.22, 2905.07], [-980.45, 2900.85], [-986.4, 2894.14], [-991.16, 2898.36]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-979.04, 155.97, 2900.94, -983.36, 157.82, 2897.57, -985.31, 155.97, 2906.49],
        [-983.36, 157.82, 2897.57, -988.13, 157.82, 2901.79, -985.31, 155.97, 2906.49],
        [-985.31, 155.97, 2906.49, -988.13, 157.82, 2901.79, -988.88, 157.82, 2902.45],
        [-988.88, 157.82, 2902.45, -988.13, 157.82, 2901.79, -992.58, 155.7, 2898.27],
        [-992.58, 155.7, 2898.27, -988.13, 157.82, 2901.79, -986.31, 155.7, 2892.73],
        [-988.13, 157.82, 2901.79, -983.36, 157.82, 2897.57, -986.31, 155.7, 2892.73],
        [-986.31, 155.7, 2892.73, -983.36, 157.82, 2897.57, -982.61, 157.82, 2896.9],
        [-983.36, 157.82, 2897.57, -979.04, 155.97, 2900.94, -982.61, 157.82, 2896.9]
      ]
    }],
    outline: [[-985.22, 2905.07], [-980.45, 2900.85], [-986.4, 2894.14], [-991.16, 2898.36]],
    balconies: [
      { on: [[-985.22, 2905.07], [-980.45, 2900.85]], s0: 0.5, s1: 3.5, floors: [153.01], depth: 1.3, rail: 'timber' },
      { on: [[-991.16, 2898.36], [-985.22, 2905.07]], s0: 4.75, s1: 8.25, floors: [150.3], depth: 1.3, rail: 'timber' },
      { on: [[-991.16, 2898.36], [-985.22, 2905.07]], s0: 0.5, s1: 8.25, floors: [153.01], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-986.4, 2894.14], [-991.16, 2898.36]], s: 3.18, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-986.09, 2901.18, 158.72]]
  },
  {
    // The small stable of 1900 at Clavadeleralpstrasse 2.1 (batch 2 of 11/1742/982). No photograph shows it (Mapillary has
    // no views of Clavadel's lanes; no web search for an unnamed building): dark boards over a rubble foot and a door are
    // guessed.
    id: 'w121653243', name: 'the stable at Clavadeleralpstrasse 2.1',
    exclude: [{ x: -965.8, z: 2905.8, r: 3 }],
    floor: 146.82, storey: 2.98, base: 145.77, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 149.8, colour: C.barn },
    winUpTo: 149.8,
    parts: [
      { ring: [[-964.96, 2910.23], [-961.47, 2904.54], [-966.62, 2901.38], [-970.11, 2907.08]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-966.95, 158.69, 2900.01, -964.13, 160.47, 2902.91, -963.61, 160.47, 2902.05],
        [-963.61, 160.47, 2902.05, -964.13, 160.47, 2902.91, -960.1, 158.69, 2904.2],
        [-964.13, 160.47, 2902.91, -967.62, 160.47, 2908.6, -960.1, 158.69, 2904.2],
        [-960.1, 158.69, 2904.2, -967.62, 160.47, 2908.6, -964.63, 158.69, 2911.61],
        [-964.63, 158.69, 2911.61, -967.62, 160.47, 2908.6, -968.15, 160.47, 2909.46],
        [-968.15, 160.47, 2909.46, -967.62, 160.47, 2908.6, -971.49, 158.69, 2907.41],
        [-967.62, 160.47, 2908.6, -964.13, 160.47, 2902.91, -971.49, 158.69, 2907.41],
        [-964.13, 160.47, 2902.91, -966.95, 158.69, 2900.01, -971.49, 158.69, 2907.41]
      ]
    }],
    outline: [[-964.96, 2910.23], [-961.47, 2904.54], [-966.62, 2901.38], [-970.11, 2907.08]],
    doors: [
      { on: [[-961.47, 2904.54], [-966.62, 2901.38]], s: 3.02, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-966.62, 2901.38], [-970.11, 2907.08]], s: 3.34, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The Zürcher Höhenklinik Davos's yellow block of the 1930s (w1571087813; flat roofs at five heights, tops 146.8 to
    // 157.0; batch 4 of 11/1742/981), at the south-east end of the clinic's curved white wing (w121653255, 3688 m², left
    // generic as too big for a round). Web photographs of the Zürcher Höhenklinik Davos (aerial views of the clinic from
    // the south-west and the west, the yellow block from the south and from the north-east; sure: the yellow block stands
    // at the south-east end of the clinic's curved white wing, as in the aerial photograph, its long south-west front and
    // the lower wing with a roof terrace on its north-east match the survey) show pale yellow render, long balconies with
    // pale metal rails along every storey of the south-west front, rows of plain windows, a pale eaves slab on each flat
    // roof, the lower wing on the north-east with a roof terrace; taken from them (the glazed bays at the front's ends are
    // left out).
    id: 'w1571087813', name: 'the Zürcher Höhenklinik\'s yellow block',
    exclude: [{ x: -950.8, z: 3014, r: 3 }],
    floor: 124.95, storey: 3.3, base: 123.9, colour: C.paleYellow, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-925.94, 2999.53], [-939.66, 2989.57], [-942.84, 2993.95], [-929.12, 3003.91]], top: 153.2 },
      { ring: [[-939.12, 3022.64], [-941.52, 3020.9], [-938.24, 3016.38], [-952.12, 3006.31], [-955.59, 3011.1], [-957.53, 3009.69], [-964.66, 3019.53], [-946.45, 3032.75]], top: 157 },
      { ring: [[-939.14, 3022.67], [-946.45, 3032.75], [-928.86, 3045.51], [-919.51, 3032.62], [-934.33, 3021.86], [-936.38, 3024.67]], top: 154.18 },
      { ring: [[-955.03, 3010.32], [-955.59, 3011.1], [-957.53, 3009.69], [-964.66, 3019.53], [-982.55, 3006.55], [-973.2, 2993.66], [-955.54, 3006.47], [-957.19, 3008.75]], top: 154.19 },
      { ring: [[-929.71, 3003.48], [-942.04, 2994.54], [-951.11, 3007.04], [-938.78, 3015.99]], top: 150.24 },
      { ring: [[-920.09, 2990.25], [-926.52, 2999.1], [-938.86, 2990.15], [-932.43, 2981.29]], top: 146.78 }
    ],
    roofs: [],
    outline: [[-939.12, 3022.64], [-941.52, 3020.9], [-938.24, 3016.38], [-938.78, 3015.99], [-929.71, 3003.48], [-929.12, 3003.91], [-925.94, 2999.53], [-926.52, 2999.11], [-920.09, 2990.25], [-932.43, 2981.29], [-938.86, 2990.15], [-939.66, 2989.57], [-942.84, 2993.95], [-942.04, 2994.53], [-951.11, 3007.04], [-952.12, 3006.31], [-955.03, 3010.32], [-957.19, 3008.75], [-955.54, 3006.47], [-973.2, 2993.66], [-982.55, 3006.55], [-928.86, 3045.51], [-919.51, 3032.62], [-934.33, 3021.86], [-936.38, 3024.67], [-939.14, 3022.67]],
    cornice: { out: 0.45, thick: 0.35, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[-964.66, 3019.53], [-946.45, 3032.75]], s0: 0.5, s1: 22, floors: [128.25, 131.55, 134.85, 138.15, 141.45, 144.75, 148.05, 151.35], depth: 2.2, rail: 'metal' },
      { on: [[-946.45, 3032.75], [-928.86, 3045.51]], s0: 0.5, s1: 21, floors: [128.25, 131.55, 134.85, 138.15, 141.45, 144.75, 148.05, 151.35], depth: 2.2, rail: 'metal' },
      { on: [[-982.55, 3006.55], [-964.66, 3019.53]], s0: 0.5, s1: 21.5, floors: [128.25, 131.55, 134.85, 138.15, 141.45, 144.75, 148.05, 151.35], depth: 2.2, rail: 'metal' }
    ],
    doors: [
      { on: [[-946.45, 3032.75], [-928.86, 3045.51]], s: 10.87, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The house at Braunschweg 1 (three storeys on the slope) under a dark saddle roof (batch 2 of 11/1742/983). No
    // photograph shows it (Mapillary has no views of Clavadel's lanes; no web search for an unnamed building): white
    // render under a top storey of larch, brown shutters and timber balconies are guessed.
    id: 'w965237031', name: 'the house at Braunschweg 1',
    exclude: [{ x: -857.4, z: 2845.9, r: 3 }],
    floor: 202.87, storey: 2.7, base: 201.82, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 210.97, colour: C.larch },
    parts: [
      { ring: [[-850.03, 2848.56], [-855.68, 2838.35], [-864.8, 2843.4], [-859.15, 2853.61]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-855.09, 213.58, 2836.31, -852.88, 215.82, 2843.4, -851.57, 215.83, 2842.68],
        [-851.57, 215.83, 2842.68, -852.88, 215.82, 2843.4, -847.99, 213.56, 2849.15],
        [-852.88, 215.82, 2843.4, -862, 215.82, 2848.46, -847.99, 213.56, 2849.15],
        [-847.99, 213.56, 2849.15, -862, 215.82, 2848.46, -859.73, 213.56, 2855.65],
        [-859.73, 213.56, 2855.65, -862, 215.82, 2848.46, -863.31, 215.82, 2849.18],
        [-863.31, 215.82, 2849.18, -862, 215.82, 2848.46, -866.84, 213.58, 2842.81],
        [-862, 215.82, 2848.46, -852.88, 215.82, 2843.4, -866.84, 213.58, 2842.81],
        [-852.88, 215.82, 2843.4, -855.09, 213.58, 2836.31, -866.84, 213.58, 2842.81]
      ]
    }],
    outline: [[-850.03, 2848.56], [-855.68, 2838.35], [-864.8, 2843.4], [-859.15, 2853.61]],
    balconies: [
      { on: [[-864.8, 2843.4], [-859.15, 2853.61]], s0: 0.5, s1: 11, floors: [205.57, 208.27, 210.97], depth: 1.3, rail: 'timber' },
      { on: [[-859.15, 2853.61], [-850.03, 2848.56]], s0: 0.5, s1: 4.5, floors: [205.57], depth: 1.3, rail: 'timber' },
      { on: [[-859.15, 2853.61], [-850.03, 2848.56]], s0: 0.5, s1: 9.75, floors: [208.27, 210.97], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-864.8, 2843.4], [-859.15, 2853.61]], s: 5.83, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-856.11, 2844.17, 216.73]]
  },
  {
    // The Chalet Waldruh of 1946 at Braunschweg 3 (three storeys on the slope) under a dark saddle roof (batch 0 of
    // 11/1742/983). Web photographs of a chalet with Chalet Waldruh painted on its wall (fairly sure: a house of dark logs
    // over a white stone storey above a wall of rubble by a lane in the woods, three storeys under a saddle roof; whether
    // it is this one is not certain) show dark logs over a whitewashed ground floor, red shutters, a narrow balcony on the
    // gable, the name in pale broken letters on the first storey's logs; taken from them (the name set under the windows).
    id: 'w965237030', name: 'Chalet Waldruh (Braunschweg 3)',
    exclude: [{ x: -850, z: 2881.2, r: 3 }],
    floor: 197.1, storey: 2.67, base: 196.05, colour: C.white, shutters: SHUTTERS.red, bay: 1, plinth: 0.35,
    timber: { from: 199.77, colour: C.logs },
    parts: [
      { ring: [[-847.63, 2887.56], [-843.48, 2882.87], [-852.53, 2874.88], [-856.67, 2879.58]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-852.59, 208.17, 2884.52, -851.93, 208.17, 2883.77, -858.08, 205.03, 2879.66],
        [-858.08, 205.03, 2879.66, -851.93, 208.17, 2883.77, -852.61, 205.03, 2873.47],
        [-851.93, 208.17, 2883.77, -847.78, 208.17, 2879.07, -852.61, 205.03, 2873.47],
        [-852.61, 205.03, 2873.47, -847.78, 208.17, 2879.07, -847.12, 208.17, 2878.32],
        [-847.12, 208.17, 2878.32, -847.78, 208.17, 2879.07, -842.07, 205.1, 2882.78],
        [-842.07, 205.1, 2882.78, -847.78, 208.17, 2879.07, -847.54, 205.1, 2888.97],
        [-847.78, 208.17, 2879.07, -851.93, 208.17, 2883.77, -847.54, 205.1, 2888.97],
        [-851.93, 208.17, 2883.77, -852.59, 208.17, 2884.52, -847.54, 205.1, 2888.97]
      ]
    }],
    outline: [[-847.63, 2887.56], [-843.48, 2882.87], [-852.53, 2874.88], [-856.67, 2879.58]],
    balconies: [
      { on: [[-847.63, 2887.56], [-843.48, 2882.87]], s0: 0.5, s1: 4.5, floors: [199.77], depth: 1.2, rail: 'timber' },
      { on: [[-847.63, 2887.56], [-843.48, 2882.87]], s0: 0.5, s1: 5.75, floors: [202.44], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[-852.53, 2874.88], [-856.67, 2879.58]], s: 3.13, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-850, 2882.95, 209.07]],
    letters: [
      { on: [[-856.67, 2879.58], [-847.63, 2887.56]], s: 6.03, w: 2.8, y0: 199.85, y1: 200.55, o: 0.04, key: 'waldruh' }
    ]
  },
  {
    // The small stable of 1900 at Clavadelerstrasse 27.3 (batch 0 of 11/1743/981). No photograph shows it (Mapillary has
    // no views of Clavadel's lanes; no web search for an unnamed building): dark boards over a rubble foot and a door are
    // guessed.
    id: 'w121653241', name: 'the stable at Clavadelerstrasse 27.3',
    exclude: [{ x: -824.5, z: 3054.8, r: 3 }],
    floor: 146.05, storey: 3.09, base: 145, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 149.14, colour: C.barn },
    winUpTo: 149.14,
    parts: [
      { ring: [[-819.33, 3055.06], [-825.3, 3049.69], [-829.66, 3054.54], [-823.7, 3059.91]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-825.37, 155.32, 3048.28, -822.63, 157.33, 3052.09, -821.96, 157.33, 3051.35],
        [-821.96, 157.33, 3051.35, -822.63, 157.33, 3052.09, -817.92, 155.32, 3054.98],
        [-822.63, 157.33, 3052.09, -827, 157.33, 3056.94, -817.92, 155.32, 3054.98],
        [-817.92, 155.32, 3054.98, -827, 157.33, 3056.94, -823.63, 155.32, 3061.32],
        [-823.63, 155.32, 3061.32, -827, 157.33, 3056.94, -827.67, 157.33, 3057.68],
        [-827.67, 157.33, 3057.68, -827, 157.33, 3056.94, -831.08, 155.32, 3054.61],
        [-827, 157.33, 3056.94, -822.63, 157.33, 3052.09, -831.08, 155.32, 3054.61],
        [-822.63, 157.33, 3052.09, -825.37, 155.32, 3048.28, -831.08, 155.32, 3054.61]
      ]
    }],
    outline: [[-819.33, 3055.06], [-825.3, 3049.69], [-829.66, 3054.54], [-823.7, 3059.91]],
    doors: [
      { on: [[-819.33, 3055.06], [-825.3, 3049.69]], s: 4.01, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The house of flats of 1965 at Clavadeleralpstrasse 1 (three storeys) under a dark saddle roof (batch 6 of
    // 11/1745/983). No photograph shows it (Mapillary has no views of the Clavadeleralpstrasse; no web search for an
    // unnamed building): cream render under a top storey of larch, brown shutters and timber balconies are guessed.
    id: 'w99438620', name: 'the house of flats at Clavadeleralpstrasse 1',
    exclude: [{ x: -433.2, z: 2824.5, r: 3 }],
    floor: 361.78, storey: 3.26, base: 360.73, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 368.3, colour: C.larch },
    parts: [
      { ring: [[-433.97, 2831.75], [-426.08, 2825.64], [-432.5, 2817.34], [-440.4, 2823.46]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-429.52, 374.54, 2821.19, -437.42, 374.54, 2827.3, -423.97, 371.23, 2825.91],
        [-423.97, 371.23, 2825.91, -437.42, 374.54, 2827.3, -434.24, 371.23, 2833.86],
        [-434.24, 371.23, 2833.86, -437.42, 374.54, 2827.3, -438.6, 374.54, 2828.22],
        [-438.6, 374.54, 2828.22, -437.42, 374.54, 2827.3, -442.5, 371.23, 2823.19],
        [-442.5, 371.23, 2823.19, -437.42, 374.54, 2827.3, -432.23, 371.23, 2815.24],
        [-437.42, 374.54, 2827.3, -429.52, 374.54, 2821.19, -432.23, 371.23, 2815.24],
        [-432.23, 371.23, 2815.24, -429.52, 374.54, 2821.19, -428.34, 374.54, 2820.27],
        [-429.52, 374.54, 2821.19, -423.97, 371.23, 2825.91, -428.34, 374.54, 2820.27]
      ]
    }],
    outline: [[-433.97, 2831.75], [-426.08, 2825.64], [-432.5, 2817.34], [-440.4, 2823.46]],
    balconies: [
      { on: [[-433.97, 2831.75], [-426.08, 2825.64]], s0: 0.5, s1: 9, floors: [365.04], depth: 1.3, rail: 'timber' },
      { on: [[-433.97, 2831.75], [-426.08, 2825.64]], s0: 0.5, s1: 9.25, floors: [368.3], depth: 1.3, rail: 'timber' },
      { on: [[-440.4, 2823.46], [-433.97, 2831.75]], s0: 0.5, s1: 9.75, floors: [365.04, 368.3], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-426.08, 2825.64], [-432.5, 2817.34]], s: 5.25, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-434.46, 2826.15, 375.44]]
  },
  {
    // The alp hut of 1900 at Clavadeleralpstrasse 8 (two storeys) under a grey saddle roof (batch 3 of 11/1745/983). No
    // photograph shows it (Mapillary has no views of the Clavadeleralpstrasse; no web search for an unnamed building): the
    // stone foot, the logs and small green shutters are guessed.
    id: 'w99438717', name: 'the alp hut at Clavadeleralpstrasse 8',
    exclude: [{ x: -418.7, z: 2804.6, r: 3 }],
    floor: 368.81, storey: 2.65, base: 367.76, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 374.11, colour: C.logs },
    parts: [
      { ring: [[-420.29, 2810.97], [-413.39, 2806.91], [-418.44, 2798.33], [-421.79, 2800.3], [-420.5, 2802.49], [-424.05, 2804.58]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-414.41, 378.66, 2803.21, -415.27, 378.66, 2803.72, -412.03, 376.93, 2807.26],
        [-412.03, 376.93, 2807.26, -415.27, 378.66, 2803.72, -420.64, 376.93, 2812.34],
        [-415.27, 378.66, 2803.72, -422.17, 378.66, 2807.78, -420.64, 376.93, 2812.34],
        [-420.64, 376.93, 2812.34, -422.17, 378.66, 2807.78, -423.03, 378.66, 2808.29],
        [-423.03, 378.66, 2808.29, -422.17, 378.66, 2807.78, -425.42, 377.01, 2804.23],
        [-425.42, 377.01, 2804.23, -422.17, 378.66, 2807.78, -421.87, 377.01, 2802.13],
        [-422.17, 378.66, 2807.78, -415.27, 378.66, 2803.72, -421.87, 377.01, 2802.13],
        [-423.15, 376.12, 2799.95, -421.87, 377.01, 2802.13, -418.09, 376.12, 2796.97],
        [-421.87, 377.01, 2802.13, -415.27, 378.66, 2803.72, -418.09, 376.12, 2796.97],
        [-415.27, 378.66, 2803.72, -414.41, 378.66, 2803.21, -418.09, 376.12, 2796.97]
      ]
    }],
    outline: [[-420.29, 2810.97], [-413.39, 2806.91], [-418.44, 2798.33], [-421.79, 2800.3], [-420.5, 2802.49], [-424.05, 2804.58]],
    doors: [
      { on: [[-424.05, 2804.58], [-420.29, 2810.97]], s: 3.71, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-417.88, 2804.21, 379.56]]
  },
  {
    // The alp hut at Clavadeleralpstrasse 6 (one storey over a stone basement) under a grey saddle roof (batch 7 of
    // 11/1745/983). No photograph shows it (Mapillary has no views of the Clavadeleralpstrasse; no web search for an
    // unnamed building): the stone foot, the logs and the grey roof are guessed.
    id: 'w1530580535', name: 'the alp hut at Clavadeleralpstrasse 6',
    exclude: [{ x: -409.9, z: 2836.8, r: 3 }],
    floor: 365.17, storey: 3.18, base: 364.12, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 371.53, colour: C.logs },
    parts: [
      { ring: [[-414.87, 2836.03], [-410.97, 2841.76], [-405.02, 2837.71], [-408.92, 2831.98]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-413.42, 376.29, 2839.06, -413, 376.29, 2838.78, -415.57, 374.88, 2835.9],
        [-415.57, 374.88, 2835.9, -413, 376.29, 2838.78, -408.79, 374.88, 2831.29],
        [-413, 376.29, 2838.78, -407.05, 376.29, 2834.73, -408.79, 374.88, 2831.29],
        [-408.79, 374.88, 2831.29, -407.05, 376.29, 2834.73, -406.64, 376.29, 2834.44],
        [-406.64, 376.29, 2834.44, -407.05, 376.29, 2834.73, -404.32, 374.96, 2837.84],
        [-407.05, 376.29, 2834.73, -413, 376.29, 2838.78, -404.32, 374.96, 2837.84],
        [-404.32, 374.96, 2837.84, -413, 376.29, 2838.78, -411.1, 374.96, 2842.46],
        [-413, 376.29, 2838.78, -413.42, 376.29, 2839.06, -411.1, 374.96, 2842.46]
      ]
    }],
    outline: [[-414.87, 2836.03], [-410.97, 2841.76], [-405.02, 2837.71], [-408.92, 2831.98]],
    doors: [
      { on: [[-414.87, 2836.03], [-410.97, 2841.76]], s: 3.47, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-410.54, 2838.19, 377.19]]
  },
  {
    // The hut of 1900 at Clavadeleralpstrasse 6a (one storey) under two grey saddle roofs (batches 5 and 1 of
    // 11/1745/983). No photograph shows it (Mapillary has no views of the Clavadeleralpstrasse; no web search for an
    // unnamed building): the stone foot, the logs and the grey roofs are guessed.
    id: 'w1303220070', name: 'the hut at Clavadeleralpstrasse 6a',
    exclude: [{ x: -406.4, z: 2843.4, r: 3 }, { x: -405.6, z: 2849, r: 3 }],
    floor: 364.36, storey: 2.65, base: 363.31, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 369.66, colour: C.logs },
    parts: [
      { ring: [[-408.66, 2848.78], [-412.22, 2843.94], [-404.27, 2838.1], [-400.71, 2842.93]], roof: 0 },
      { ring: [[-403.57, 2845.03], [-401.08, 2848.41], [-406.17, 2852.16], [-410.31, 2846.53]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-403.18, 372.5, 2845.56, -402.21, 373.92, 2840.89, -404.23, 372.79, 2845.52],
        [-404.23, 372.79, 2845.52, -402.21, 373.92, 2840.89, -407.09, 373.58, 2845.42],
        [-407.09, 373.58, 2845.42, -402.21, 373.92, 2840.89, -407.6, 373.73, 2845.39],
        [-402.21, 373.92, 2840.89, -410.16, 373.92, 2846.74, -407.6, 373.73, 2845.39],
        [-407.6, 373.73, 2845.39, -410.16, 373.92, 2846.74, -407.67, 373.58, 2845.85],
        [-407.67, 373.58, 2845.85, -410.16, 373.92, 2846.74, -408.18, 372.79, 2848.43],
        [-408.07, 372.34, 2849.58, -408.34, 372.55, 2849.21, -408.87, 372.34, 2850.18],
        [-408.87, 372.34, 2850.18, -408.34, 372.55, 2849.21, -410.96, 373.92, 2847.33],
        [-408.34, 372.55, 2849.21, -408.18, 372.79, 2848.43, -410.96, 373.92, 2847.33],
        [-408.18, 372.79, 2848.43, -410.16, 373.92, 2846.74, -410.96, 373.92, 2847.33],
        [-410.96, 373.92, 2847.33, -410.16, 373.92, 2846.74, -413.62, 372.22, 2843.73],
        [-413.62, 372.22, 2843.73, -410.16, 373.92, 2846.74, -410.57, 372.22, 2841.49],
        [-410.16, 373.92, 2846.74, -402.21, 373.92, 2840.89, -410.57, 372.22, 2841.49],
        [-410.57, 372.22, 2841.49, -402.21, 373.92, 2840.89, -405.02, 372.31, 2837.71],
        [-405.16, 372.22, 2837.51, -405.02, 372.31, 2837.71, -404.06, 372.22, 2836.7],
        [-404.06, 372.22, 2836.7, -405.02, 372.31, 2837.71, -401.41, 373.92, 2840.3],
        [-405.02, 372.31, 2837.71, -402.21, 373.92, 2840.89, -401.41, 373.92, 2840.3],
        [-401.41, 373.92, 2840.3, -402.21, 373.92, 2840.89, -399.32, 372.34, 2843.14],
        [-402.21, 373.92, 2840.89, -403.18, 372.5, 2845.56, -399.32, 372.34, 2843.14],
        [-399.32, 372.34, 2843.14, -403.18, 372.5, 2845.56, -402.98, 372.34, 2845.84]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-408.66, 372.31, 2848.78, -406.75, 372.23, 2851.37, -408.18, 372.54, 2848.43],
        [-408.18, 372.54, 2848.43, -406.75, 372.23, 2851.37, -407.67, 373.33, 2845.85],
        [-406.75, 372.23, 2851.37, -403.86, 373.49, 2850.46, -407.67, 373.33, 2845.85],
        [-407.67, 373.33, 2845.85, -403.86, 373.49, 2850.46, -407.6, 373.47, 2845.39],
        [-407.6, 373.47, 2845.39, -403.86, 373.49, 2850.46, -407.09, 373.33, 2845.42],
        [-403.86, 373.49, 2850.46, -401.51, 372.17, 2847.84, -407.09, 373.33, 2845.42],
        [-407.09, 373.33, 2845.42, -401.51, 372.17, 2847.84, -404.23, 372.54, 2845.52],
        [-404.23, 372.54, 2845.52, -401.51, 372.17, 2847.84, -403.57, 372.26, 2845.03],
        [-403.57, 372.26, 2845.03, -401.51, 372.17, 2847.84, -402.76, 371.92, 2844.44],
        [-402.76, 371.92, 2844.44, -401.51, 372.17, 2847.84, -399.69, 371.8, 2848.62],
        [-399.69, 371.8, 2848.62, -401.51, 372.17, 2847.84, -403.27, 373.49, 2851.26],
        [-401.51, 372.17, 2847.84, -403.86, 373.49, 2850.46, -403.27, 373.49, 2851.26],
        [-403.86, 373.49, 2850.46, -406.75, 372.23, 2851.37, -403.27, 373.49, 2851.26],
        [-403.27, 373.49, 2851.26, -406.75, 372.23, 2851.37, -406.39, 371.8, 2853.55],
        [-406.75, 372.23, 2851.37, -408.66, 372.31, 2848.78, -406.39, 371.8, 2853.55],
        [-406.39, 371.8, 2853.55, -408.66, 372.31, 2848.78, -411.71, 372.02, 2846.32],
        [-408.66, 372.31, 2848.78, -410.31, 372.38, 2846.53, -411.71, 372.02, 2846.32],
        [-410.31, 372.38, 2846.53, -410.7, 372.39, 2846.01, -411.71, 372.02, 2846.32],
        [-410.7, 372.39, 2846.01, -410.9, 372.02, 2845.73, -411.71, 372.02, 2846.32]
      ]
    }],
    outline: [[-400.71, 2842.93], [-404.27, 2838.1], [-412.22, 2843.94], [-406.17, 2852.16], [-401.08, 2848.41], [-403.57, 2845.03]],
    doors: [
      { on: [[-410.31, 2846.53], [-406.17, 2852.16]], s: 3.49, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-407.08, 2845.59, 374.82]]
  },
  {
    // The family house of 1900 at Clavadeleralpstrasse 3 (two storeys) under a dark saddle roof with a small annex on its
    // east (batches 2 and 4 of 11/1745/983). No photograph shows it (Mapillary has no views of the Clavadeleralpstrasse;
    // no web search for an unnamed building): a Walser house is guessed: whitewashed stone under dark logs, green
    // shutters, a carved balcony.
    id: 'w99438757', name: 'the house at Clavadeleralpstrasse 3',
    exclude: [{ x: -378.2, z: 2794.6, r: 3 }, { x: -384.3, z: 2797.7, r: 3 }],
    floor: 380.94, storey: 3.18, base: 379.89, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 387.3, colour: C.logs },
    parts: [
      { ring: [[-379.08, 2797.59], [-376.32, 2795.6], [-378.52, 2792.54], [-381.28, 2794.53]], roof: 0 },
      { ring: [[-378.2, 2798.81], [-385.2, 2803.87], [-390.42, 2796.65], [-383.41, 2791.59]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-378.2, 392.07, 2798.8, -374.23, 392.07, 2795.94, -379.08, 392.58, 2797.59],
        [-374.23, 392.07, 2795.94, -377.6, 393.32, 2793.82, -379.08, 392.58, 2797.59],
        [-379.08, 392.58, 2797.59, -377.6, 393.32, 2793.82, -380.36, 393.32, 2795.81],
        [-380.36, 393.32, 2795.81, -377.6, 393.32, 2793.82, -381.28, 392.68, 2794.53],
        [-382.16, 392.07, 2793.32, -381.28, 392.68, 2794.53, -378.19, 392.07, 2790.45],
        [-381.28, 392.68, 2794.53, -377.6, 393.32, 2793.82, -378.19, 392.07, 2790.45],
        [-378.19, 392.07, 2790.45, -377.6, 393.32, 2793.82, -376.39, 393.32, 2792.94],
        [-377.6, 393.32, 2793.82, -374.23, 392.07, 2795.94, -376.39, 393.32, 2792.94]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-380.95, 392.63, 2795, -387.96, 392.63, 2800.06, -385.43, 390.47, 2805.27],
        [-385.43, 390.47, 2805.27, -387.96, 392.63, 2800.06, -388.77, 392.63, 2800.64],
        [-388.77, 392.63, 2800.64, -387.96, 392.63, 2800.06, -391.81, 390.48, 2796.43],
        [-387.96, 392.63, 2800.06, -380.95, 392.63, 2795, -391.81, 390.48, 2796.43],
        [-391.81, 390.48, 2796.43, -380.95, 392.63, 2795, -383.18, 390.48, 2790.2],
        [-383.18, 390.48, 2790.2, -380.95, 392.63, 2795, -380.14, 392.63, 2794.41],
        [-380.14, 392.63, 2794.41, -380.95, 392.63, 2795, -376.8, 390.47, 2799.04],
        [-380.95, 392.63, 2795, -385.43, 390.47, 2805.27, -376.8, 390.47, 2799.04]
      ]
    }],
    outline: [[-383.41, 2791.59], [-390.42, 2796.65], [-385.2, 2803.87], [-378.2, 2798.81], [-379.08, 2797.59], [-376.32, 2795.6], [-378.52, 2792.54], [-381.28, 2794.53]],
    balconies: [
      { on: [[-390.42, 2796.65], [-385.2, 2803.87]], s0: 0.5, s1: 8.25, floors: [384.12, 387.3], depth: 1.1, rail: 'carved' },
      { on: [[-385.2, 2803.87], [-378.2, 2798.81]], s0: 0.5, s1: 7.25, floors: [384.12], depth: 1.1, rail: 'carved' },
      { on: [[-385.2, 2803.87], [-378.2, 2798.81]], s0: 0.5, s1: 8, floors: [387.3], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-390.42, 2796.65], [-385.2, 2803.87]], s: 4.45, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-378.44, 2795.53, 394.22]]
  },
  {
    // The small house of 1966 at Clavadeleralpstrasse 5a (one storey and the roof) under a dark saddle roof (batch 2 of
    // 11/1746/983). No photograph shows it (Mapillary has no views of the Clavadeleralpstrasse; no web search for an
    // unnamed building): white render, larch in the gable and brown shutters are guessed.
    id: 'w99438709', name: 'the house at Clavadeleralpstrasse 5a',
    exclude: [{ x: -329.6, z: 2782.7, r: 3 }],
    floor: 396.95, storey: 3.21, base: 395.9, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 400.16, colour: C.larch },
    parts: [
      { ring: [[-328.28, 2787.47], [-324.73, 2783.26], [-330.98, 2777.98], [-334.53, 2782.18]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-327.42, 404.95, 2779.68, -328.06, 404.95, 2780.45, -323.32, 403.46, 2783.14],
        [-323.32, 403.46, 2783.14, -328.06, 404.95, 2780.45, -328.16, 403.46, 2788.87],
        [-328.06, 404.95, 2780.45, -331.61, 404.95, 2784.65, -328.16, 403.46, 2788.87],
        [-328.16, 403.46, 2788.87, -331.61, 404.95, 2784.65, -332.26, 404.95, 2785.42],
        [-332.26, 404.95, 2785.42, -331.61, 404.95, 2784.65, -335.94, 403.46, 2782.3],
        [-335.94, 403.46, 2782.3, -331.61, 404.95, 2784.65, -331.1, 403.46, 2776.57],
        [-331.61, 404.95, 2784.65, -328.06, 404.95, 2780.45, -331.1, 403.46, 2776.57],
        [-328.06, 404.95, 2780.45, -327.42, 404.95, 2779.68, -331.1, 403.46, 2776.57]
      ]
    }],
    outline: [[-328.28, 2787.47], [-324.73, 2783.26], [-330.98, 2777.98], [-334.53, 2782.18]],
    doors: [
      { on: [[-334.53, 2782.18], [-328.28, 2787.47]], s: 4.09, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-329.8, 2781.11, 405.85]]
  },
  {
    // The Naturfreundehaus of 1900 at Clavadeleralpstrasse 5 (three storeys on the slope) under dark saddle roofs on a
    // cross plan (batches 0 and 1 of 11/1746/983, their outlines overlapping: one outline set by hand on both batches'
    // walls). Web photographs of the Naturfreundehaus Davos at Clavadel (sure: the friends of nature's house of dark logs
    // on the slope above Clavadel, its cross wing, the terraces to the valley) show a whitewashed ground floor under two
    // storeys of dark logs, plain windows, timber balconies and terraces to the valley; taken from them.
    id: 'w99438708', name: 'the Naturfreundehaus (Clavadeleralpstrasse 5)',
    exclude: [{ x: -298.7, z: 2813.1, r: 3 }, { x: -305.5, z: 2811.8, r: 3 }],
    floor: 395.27, storey: 3.24, base: 394.22, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 398.51, colour: C.logs },
    parts: [
      { ring: [[-303.88, 2803.47], [-313.19, 2815.69], [-307.22, 2820.24], [-303.6, 2815.49], [-296.86, 2820.63], [-294.47, 2817.5], [-298.1, 2814.73], [-294.79, 2810.39]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-302.4, 406.14, 2813.93, -300.67, 406.64, 2812.89, -301.27, 406.64, 2812.44],
        [-301.27, 406.64, 2812.44, -300.67, 406.64, 2812.89, -300.81, 406.89, 2811.83],
        [-300.67, 406.64, 2812.89, -296.28, 407.64, 2812.35, -300.81, 406.89, 2811.83],
        [-300.81, 406.89, 2811.83, -296.28, 407.64, 2812.35, -301.22, 407.64, 2808.59],
        [-301.22, 407.64, 2808.59, -296.28, 407.64, 2812.35, -297.94, 406.89, 2808.06],
        [-301.7, 406.87, 2805.13, -300.91, 406.87, 2805.73, -301.1, 406.56, 2804.33],
        [-301.1, 406.56, 2804.33, -300.91, 406.87, 2805.73, -296.51, 406.56, 2807.83],
        [-300.91, 406.87, 2805.73, -297.91, 406.87, 2808.02, -296.51, 406.56, 2807.83],
        [-297.91, 406.87, 2808.02, -297.94, 406.89, 2808.06, -296.51, 406.56, 2807.83],
        [-297.94, 406.89, 2808.06, -296.28, 407.64, 2812.35, -296.51, 406.56, 2807.83],
        [-296.51, 406.56, 2807.83, -296.28, 407.64, 2812.35, -293.39, 406.56, 2810.2],
        [-293.39, 406.56, 2810.2, -296.28, 407.64, 2812.35, -295.49, 407.64, 2812.95],
        [-295.49, 407.64, 2812.95, -296.28, 407.64, 2812.35, -297.3, 406.67, 2815.34],
        [-296.28, 407.64, 2812.35, -300.67, 406.64, 2812.89, -297.3, 406.67, 2815.34],
        [-297.3, 406.67, 2815.34, -300.67, 406.64, 2812.89, -297.36, 406.64, 2815.41],
        [-297.36, 406.64, 2815.41, -300.67, 406.64, 2812.89, -298.49, 406.14, 2816.9],
        [-300.67, 406.64, 2812.89, -302.4, 406.14, 2813.93, -298.49, 406.14, 2816.9],
        [-302.4, 406.14, 2813.93, -303.6, 405.37, 2815.5, -298.49, 406.14, 2816.9],
        [-303.6, 405.37, 2815.5, -304.21, 404.97, 2816.29, -298.49, 406.14, 2816.9],
        [-294.87, 406.14, 2819.67, -295.66, 406.14, 2819.06, -296.67, 404.97, 2822.03],
        [-295.66, 406.14, 2819.06, -298.49, 406.14, 2816.9, -296.67, 404.97, 2822.03],
        [-298.49, 406.14, 2816.9, -304.21, 404.97, 2816.29, -296.67, 404.97, 2822.03],
        [-298.49, 406.14, 2816.9, -295.66, 406.14, 2819.06, -297.36, 405.82, 2815.41],
        [-297.36, 405.82, 2815.41, -295.66, 406.14, 2819.06, -297.3, 405.81, 2815.34],
        [-298.1, 405.81, 2814.74, -297.3, 405.81, 2815.34, -297.49, 405.64, 2813.94],
        [-297.49, 405.64, 2813.94, -297.3, 405.81, 2815.34, -293.07, 405.64, 2817.31],
        [-297.3, 405.81, 2815.34, -295.66, 406.14, 2819.06, -293.07, 405.64, 2817.31],
        [-293.07, 405.64, 2817.31, -295.66, 406.14, 2819.06, -294.87, 406.14, 2819.67],
        [-310.45, 407.05, 2817.78, -301.14, 407.05, 2805.56, -304.07, 405.38, 2802.06],
        [-304.07, 405.38, 2802.06, -301.14, 407.05, 2805.56, -300.53, 407.05, 2804.76],
        [-297.11, 405.38, 2808.62, -296.51, 405.38, 2807.83, -297.87, 405.7, 2808.05],
        [-296.51, 405.38, 2807.83, -300.53, 407.05, 2804.76, -297.87, 405.7, 2808.05],
        [-297.87, 405.7, 2808.05, -300.53, 407.05, 2804.76, -297.94, 405.71, 2808.06],
        [-300.53, 407.05, 2804.76, -301.14, 407.05, 2805.56, -297.94, 405.71, 2808.06],
        [-297.94, 405.71, 2808.06, -301.14, 407.05, 2805.56, -301.22, 406.47, 2808.59],
        [-301.14, 407.05, 2805.56, -310.45, 407.05, 2817.78, -301.22, 406.47, 2808.59],
        [-301.22, 406.47, 2808.59, -310.45, 407.05, 2817.78, -300.81, 405.71, 2811.83],
        [-300.81, 405.71, 2811.83, -310.45, 407.05, 2817.78, -300.67, 405.47, 2812.89],
        [-300.67, 405.47, 2812.89, -310.45, 407.05, 2817.78, -300.66, 405.38, 2813.29],
        [-300.66, 405.38, 2813.29, -310.45, 407.05, 2817.78, -307.02, 405.38, 2821.64],
        [-307.02, 405.38, 2821.64, -310.45, 407.05, 2817.78, -311.06, 407.05, 2818.57],
        [-311.06, 407.05, 2818.57, -310.45, 407.05, 2817.78, -314.59, 405.38, 2815.88],
        [-310.45, 407.05, 2817.78, -304.07, 405.38, 2802.06, -314.59, 405.38, 2815.88]
      ]
    }],
    outline: [[-303.88, 2803.47], [-313.19, 2815.69], [-307.22, 2820.24], [-303.6, 2815.49], [-296.86, 2820.63], [-294.47, 2817.5], [-298.1, 2814.73], [-294.79, 2810.39]],
    balconies: [
      { on: [[-313.19, 2815.69], [-307.22, 2820.24]], s0: 0.5, s1: 7, floors: [398.51, 401.75], depth: 1.4, rail: 'timber' },
      { on: [[-303.6, 2815.49], [-296.86, 2820.63]], s0: 0.5, s1: 7.75, floors: [398.51, 401.75], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[-307.22, 2820.24], [-303.6, 2815.49]], s: 2.99, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-299.76, 2810.83, 408.54]]
  },
  {
    // A stable without an address in the register (a flat block 9.9 m high in the survey, batch 0 of 11/1747/984) on the
    // alp, built under a grey saddle roof. No photograph shows it (Mapillary has no views of the Clavadeleralpstrasse; no
    // web search for an unnamed building): boards of larch over a concrete foot and a door are guessed.
    id: 'w724269444', name: 'the stable north of the Clavadeleralp\'s restaurant',
    exclude: [{ x: -175.3, z: 2682.2, r: 3 }],
    floor: 442.59, storey: 2.65, base: 441.54, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 445.24, colour: C.freshLarch },
    winUpTo: 445.24,
    parts: [
      { ring: [[-165.4, 2686.58], [-185.98, 2683.88], [-185.19, 2677.84], [-164.61, 2680.54]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-165.06, 450.27, 2687.03, -186.43, 450.27, 2684.22, -185.98, 452.53, 2680.81],
        [-165.06, 450.27, 2687.03, -185.98, 452.53, 2680.81, -164.61, 452.53, 2683.61],
        [-185.53, 450.27, 2677.39, -164.16, 450.27, 2680.2, -164.61, 452.53, 2683.61],
        [-185.53, 450.27, 2677.39, -164.61, 452.53, 2683.61, -185.98, 452.53, 2680.81]
      ]
    }],
    outline: [[-165.4, 2686.58], [-185.98, 2683.88], [-185.19, 2677.84], [-164.61, 2680.54]],
    doors: [
      { on: [[-185.19, 2677.84], [-185.98, 2683.88]], s: 3.05, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-164.61, 2680.54], [-185.19, 2677.84]], s: 10.38, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The big stable without an address in the register under a roof of one pitch (batch 1 of 11/1747/984; the aerial
    // photograph shows a red-brown roof): the hall the chairs of the Clavadeler Bubble are kept in, white sheet between
    // dark red posts and doors over a concrete foot, after a photograph of the station beside it (js/lift-stations.js).
    id: 'w99438742', name: 'the Clavadeler Bubble\'s garage hall',
    exclude: [{ x: -171.2, z: 2698, r: 3 }],
    floor: 439.46, storey: 2.65, base: 438.41, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 442.11, colour: C.white },
    winUpTo: 442.11,
    parts: [
      { ring: [[-154.02, 2708.22], [-159.33, 2691.06], [-188.53, 2687.82], [-183.22, 2705.99]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-154.02, 450.3, 2708.22, -159.33, 451.27, 2691.06, -183.22, 450.3, 2705.99],
        [-183.22, 450.3, 2705.99, -159.33, 451.27, 2691.06, -188.53, 450.65, 2687.82]
      ]
    }],
    outline: [[-154.02, 2708.22], [-159.33, 2691.06], [-188.53, 2687.82], [-183.22, 2705.99]],
    doors: [
      { on: [[-188.53, 2687.82], [-183.22, 2705.99]], s: 9.47, w: 3, colour: C.oxblood, garage: true },
      { on: [[-159.33, 2691.06], [-188.53, 2687.82]], s: 7.34, w: 3, colour: C.oxblood, garage: true },
      { on: [[-159.33, 2691.06], [-188.53, 2687.82]], s: 22.03, w: 3, colour: C.oxblood, garage: true }
    ]
  },
  {
    // The restaurant of 1950 at Clavadeleralpstrasse 20 (Restaurant Clavadeleralpen in the register; two storeys): a
    // pavilion on seven sides under a grey tent roof (batch 2 of 11/1747/985), a wing on its north (batch 1) and a tall
    // shed of boards on its south (batch 0, a flat block 8 m high, which OpenStreetMap lacks; closed, a wide door on its
    // east); OpenStreetMap's footprint (w337414024) stands 10 m off the survey's. Web photographs of the alp restaurant on
    // the Clavadeleralp's ski run (fairly sure: a pavilion on many sides with big windows all round and a tent roof, a
    // deck before it, sheds of weathered boards beside it) show walls of larch boards, big windows, a grey roof; taken
    // from them; its windows, terrace and log bar: js/bergbeizen.js.
    id: 'w337414024', name: 'the Clavadeleralp\'s restaurant (Clavadeleralpstrasse 20)',
    exclude: [{ x: -173.8, z: 2595.9, r: 3 }, { x: -172.3, z: 2588.5, r: 3 }, { x: -164.3, z: 2626.4, r: 3 }],
    floor: 452.78, storey: 2.65, base: 451.73, colour: C.freshLarch, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35, hand: 'clavadel', extra: true,
    bare: [[[-168.48, 2591.29], [-166.87, 2594.57]], [[-166.87, 2594.57], [-168.6, 2599.67]], [[-168.6, 2599.67], [-173.43, 2602.05]], [[-173.43, 2602.05], [-178.53, 2600.32]], [[-178.53, 2600.32], [-180.91, 2595.49]], [[-180.91, 2595.49], [-179.18, 2590.39]], [[-179.18, 2590.39], [-177.42, 2589.52]], [[-177.42, 2589.52], [-168.48, 2591.29]], [[-167.72, 2592.83], [-165.26, 2592.16]], [[-165.26, 2592.16], [-168.15, 2582.54]], [[-168.15, 2582.54], [-179.31, 2586.09]]],
    parts: [
      { ring: [[-168.48, 2591.29], [-166.87, 2594.57], [-168.6, 2599.67], [-173.43, 2602.05], [-178.53, 2600.32], [-180.91, 2595.49], [-179.18, 2590.39], [-177.42, 2589.52]], roof: 0 },
      { ring: [[-167.72, 2592.83], [-165.26, 2592.16], [-168.15, 2582.54], [-179.31, 2586.09], [-178.42, 2588.2], [-173.95, 2594.12]], roof: 1 },
      { ring: [[-166.56, 2630.31], [-168.29, 2624.36], [-162.08, 2622.54], [-160.34, 2628.49]], top: 460.49, closed: true, colour: C.barn, timber: 'all' }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-179.18, 463.29, 2590.39, -180.91, 463.29, 2595.49, -173.89, 464.98, 2595.03],
        [-180.91, 463.29, 2595.49, -178.53, 463.29, 2600.32, -173.89, 464.98, 2595.03],
        [-178.53, 463.29, 2600.32, -173.43, 463.29, 2602.05, -173.89, 464.98, 2595.03],
        [-173.43, 463.29, 2602.05, -168.6, 463.29, 2599.67, -173.89, 464.98, 2595.03],
        [-173.89, 464.98, 2595.03, -168.6, 463.29, 2599.67, -166.87, 463.29, 2594.57],
        [-166.87, 463.29, 2594.57, -168.6, 463.29, 2599.67, -167.38, 462.9, 2600.74],
        [-168.6, 463.29, 2599.67, -173.43, 463.29, 2602.05, -167.38, 462.9, 2600.74],
        [-167.38, 462.9, 2600.74, -173.43, 463.29, 2602.05, -173.32, 462.9, 2603.67],
        [-173.43, 463.29, 2602.05, -178.53, 463.29, 2600.32, -173.32, 462.9, 2603.67],
        [-173.32, 462.9, 2603.67, -178.53, 463.29, 2600.32, -179.6, 462.9, 2601.54],
        [-179.6, 462.9, 2601.54, -178.53, 463.29, 2600.32, -182.53, 462.9, 2595.6],
        [-178.53, 463.29, 2600.32, -180.91, 463.29, 2595.49, -182.53, 462.9, 2595.6],
        [-182.53, 462.9, 2595.6, -180.91, 463.29, 2595.49, -180.4, 462.9, 2589.32],
        [-180.91, 463.29, 2595.49, -179.18, 463.29, 2590.39, -180.4, 462.9, 2589.32],
        [-180.4, 462.9, 2589.32, -179.18, 463.29, 2590.39, -178.34, 462.9, 2588.3],
        [-178.34, 462.9, 2588.3, -179.18, 463.29, 2590.39, -177.42, 463.29, 2589.52],
        [-177.42, 463.29, 2589.52, -179.18, 463.29, 2590.39, -173.95, 464.76, 2594.12],
        [-179.18, 463.29, 2590.39, -173.89, 464.98, 2595.03, -173.95, 464.76, 2594.12],
        [-173.95, 464.76, 2594.12, -173.89, 464.98, 2595.03, -173.69, 464.82, 2594.46],
        [-173.69, 464.82, 2594.46, -173.89, 464.98, 2595.03, -173.29, 464.76, 2594.35],
        [-173.29, 464.76, 2594.35, -173.89, 464.98, 2595.03, -172.65, 464.59, 2594.17],
        [-173.89, 464.98, 2595.03, -166.87, 463.29, 2594.57, -172.65, 464.59, 2594.17],
        [-172.65, 464.59, 2594.17, -166.87, 463.29, 2594.57, -168.48, 463.29, 2591.29],
        [-168.48, 463.29, 2591.29, -166.87, 463.29, 2594.57, -167.7, 463.04, 2590.75],
        [-167.24, 462.9, 2590.43, -167.7, 463.04, 2590.75, -165.25, 462.9, 2594.46],
        [-167.7, 463.04, 2590.75, -166.87, 463.29, 2594.57, -165.25, 462.9, 2594.46],
        [-166.87, 463.29, 2594.57, -167.38, 462.9, 2600.74, -165.25, 462.9, 2594.46]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-168.13, 463.36, 2582.59, -169.77, 463.32, 2583.05, -173.61, 465.61, 2594.44],
        [-173.61, 465.61, 2594.44, -169.77, 463.32, 2583.05, -178.44, 463.71, 2588.14],
        [-178.44, 463.71, 2588.14, -169.77, 463.32, 2583.05, -179.99, 463.12, 2585.78],
        [-179.99, 463.12, 2585.78, -169.77, 463.32, 2583.05, -167.82, 463.23, 2581.91],
        [-169.77, 463.32, 2583.05, -168.13, 463.36, 2582.59, -167.82, 463.23, 2581.91],
        [-167.82, 463.23, 2581.91, -168.13, 463.36, 2582.59, -164.64, 463.1, 2592.5],
        [-167.5, 463.91, 2593.29, -164.64, 463.1, 2592.5, -167.72, 463.94, 2592.83],
        [-167.72, 463.94, 2592.83, -164.64, 463.1, 2592.5, -168.48, 464.04, 2591.29],
        [-164.64, 463.1, 2592.5, -168.13, 463.36, 2582.59, -168.48, 464.04, 2591.29],
        [-168.48, 464.04, 2591.29, -168.13, 463.36, 2582.59, -172.65, 465.34, 2594.17],
        [-168.13, 463.36, 2582.59, -173.61, 465.61, 2594.44, -172.65, 465.34, 2594.17],
        [-172.65, 465.34, 2594.17, -173.61, 465.61, 2594.44, -173.89, 465.72, 2595.03],
        [-173.89, 465.72, 2595.03, -173.61, 465.61, 2594.44, -178.89, 463.73, 2588.4],
        [-173.61, 465.61, 2594.44, -178.44, 463.71, 2588.14, -178.89, 463.73, 2588.4],
        [-178.44, 463.71, 2588.14, -179.99, 463.12, 2585.78, -178.89, 463.73, 2588.4]
      ]
    }],
    outline: [[-177.42, 2589.52], [-179.18, 2590.39], [-180.91, 2595.49], [-178.53, 2600.32], [-173.43, 2602.05], [-168.6, 2599.67], [-166.87, 2594.57], [-167.72, 2592.83], [-165.26, 2592.16], [-168.15, 2582.54], [-179.31, 2586.09], [-178.42, 2588.2]],
    more: [{ id: 'w337414024', ring: [[-160.34, 2628.49], [-162.08, 2622.54], [-168.29, 2624.36], [-166.56, 2630.31]] }],
    doors: [
      { on: [[-179.18, 2590.39], [-180.91, 2595.49]], s: 2.69, w: 1.1, colour: [0.22, 0.11, 0.05] },
      { on: [[-162.08, 2622.54], [-160.34, 2628.49]], s: 3.1, w: 2.6, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The hut of 1900 at Clavadeleralpstrasse 10 (one storey) under a grey saddle roof (batch 3 of 11/1747/982). No
    // photograph shows it (Mapillary has no views of the Eggamederweg; no web search for an unnamed building): the stone
    // foot, the logs and the grey roof are guessed.
    id: 'w967370233', name: 'the hut at Clavadeleralpstrasse 10',
    exclude: [{ x: -105.3, z: 2908.1, r: 3 }],
    floor: 405.29, storey: 2.95, base: 404.24, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 408.24, colour: C.logs },
    parts: [
      { ring: [[-103.68, 2913.46], [-100.87, 2904.84], [-107, 2902.84], [-109.81, 2911.46]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-104.59, 414.28, 2902.58, -104.9, 414.28, 2903.53, -99.61, 410.91, 2904.2],
        [-104.9, 414.28, 2903.53, -107.71, 414.28, 2912.15, -99.61, 410.91, 2904.2],
        [-99.61, 410.91, 2904.2, -107.71, 414.28, 2912.15, -103.04, 410.91, 2914.72],
        [-103.04, 410.91, 2914.72, -107.71, 414.28, 2912.15, -108.01, 414.28, 2913.1],
        [-108.01, 414.28, 2913.1, -107.71, 414.28, 2912.15, -111.07, 412.59, 2912.1],
        [-111.07, 412.59, 2912.1, -107.71, 414.28, 2912.15, -107.65, 412.59, 2901.58],
        [-107.71, 414.28, 2912.15, -104.9, 414.28, 2903.53, -107.65, 412.59, 2901.58],
        [-104.9, 414.28, 2903.53, -104.59, 414.28, 2902.58, -107.65, 412.59, 2901.58]
      ]
    }],
    outline: [[-103.68, 2913.46], [-100.87, 2904.84], [-107, 2902.84], [-109.81, 2911.46]],
    doors: [
      { on: [[-100.87, 2904.84], [-107, 2902.84]], s: 3.22, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-106.64, 2905.98, 415.18]]
  },
  {
    // The holiday house Clavadeleralp of 1962 at Clavadeleralpstrasse 12 (two storeys) under a dark saddle roof (batch 0
    // of 11/1747/982). No photograph shows it (Mapillary has no views of the Eggamederweg; no web search for an unnamed
    // building): white render under a top storey of dark logs, green shutters and a timber balcony are guessed.
    id: 'w967370232', name: 'Ferienhaus Clavadeleralp (Clavadeleralpstrasse 12)',
    exclude: [{ x: -97.7, z: 2879.4, r: 3 }],
    floor: 415.28, storey: 3.02, base: 414.23, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 418.3, colour: C.logs },
    parts: [
      { ring: [[-91.79, 2877.88], [-100.62, 2874.42], [-103.57, 2881.93], [-97.04, 2884.49], [-95.09, 2879.53], [-92.79, 2880.43]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-101.04, 422.9, 2873.45, -97.09, 424.11, 2875.8, -96.82, 424.11, 2875.1],
        [-96.82, 424.11, 2875.1, -97.09, 424.11, 2875.8, -90.82, 421.37, 2877.46],
        [-92.36, 421.37, 2881.4, -90.82, 421.37, 2877.46, -94.67, 422.42, 2880.5],
        [-90.82, 421.37, 2877.46, -97.09, 424.11, 2875.8, -94.67, 422.42, 2880.5],
        [-97.09, 424.11, 2875.8, -100.04, 424.11, 2883.31, -94.67, 422.42, 2880.5],
        [-94.67, 422.42, 2880.5, -100.04, 424.11, 2883.31, -96.62, 422.42, 2885.46],
        [-96.62, 422.42, 2885.46, -100.04, 424.11, 2883.31, -100.32, 424.11, 2884.01],
        [-100.32, 424.11, 2884.01, -100.04, 424.11, 2883.31, -104.54, 422.9, 2882.35],
        [-100.04, 424.11, 2883.31, -97.09, 424.11, 2875.8, -104.54, 422.9, 2882.35],
        [-97.09, 424.11, 2875.8, -101.04, 422.9, 2873.45, -104.54, 422.9, 2882.35]
      ]
    }],
    outline: [[-91.79, 2877.88], [-100.62, 2874.42], [-103.57, 2881.93], [-97.04, 2884.49], [-95.09, 2879.53], [-92.79, 2880.43]],
    balconies: [
      { on: [[-103.57, 2881.93], [-97.04, 2884.49]], s0: 0.5, s1: 6.5, floors: [418.3], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-91.79, 2877.88], [-100.62, 2874.42]], s: 4.74, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-98.88, 2877.89, 425.01]]
  },
  {
    // The holiday house of 1959 at Eggamederweg 1 (two storeys) under a dark saddle roof with a flat-roofed porch (batches
    // 1 and 0 of 11/1747/983). No photograph shows it (Mapillary has no views of the Eggamederweg; no web search for an
    // unnamed building): white render under a top storey of larch, brown shutters and a timber balcony are guessed.
    id: 'w967370231', name: 'the holiday house at Eggamederweg 1',
    exclude: [{ x: -83.8, z: 2841.8, r: 3 }, { x: -83.9, z: 2846.3, r: 3 }],
    floor: 426.75, storey: 2.65, base: 425.7, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 432.05, colour: C.larch },
    parts: [
      { ring: [[-78.86, 2843.42], [-82.11, 2837.79], [-88.79, 2841.66], [-86.27, 2846.02], [-82, 2843.63], [-81.3, 2844.83]], roof: 0 },
      { ring: [[-82, 2843.63], [-86.27, 2846.02], [-86.97, 2844.81], [-87.71, 2845.23], [-85.55, 2848.96], [-80.17, 2845.84], [-80.89, 2844.59], [-81.3, 2844.83]], top: 432.02 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-79.65, 435.56, 2840.05, -80.51, 435.56, 2840.55, -77.49, 434.26, 2843.78],
        [-81.66, 434.26, 2846.2, -77.49, 434.26, 2843.78, -82.37, 434.68, 2844.98],
        [-77.49, 434.26, 2843.78, -80.51, 435.56, 2840.55, -82.37, 434.68, 2844.98],
        [-80.51, 435.56, 2840.55, -87.2, 435.56, 2844.42, -82.37, 434.68, 2844.98],
        [-82.37, 434.68, 2844.98, -87.2, 435.56, 2844.42, -86.64, 434.7, 2847.38],
        [-86.64, 434.7, 2847.38, -87.2, 435.56, 2844.42, -88.06, 435.56, 2844.92],
        [-88.06, 435.56, 2844.92, -87.2, 435.56, 2844.42, -90.16, 434.18, 2841.29],
        [-90.16, 434.18, 2841.29, -87.2, 435.56, 2844.42, -81.75, 434.18, 2836.43],
        [-87.2, 435.56, 2844.42, -80.51, 435.56, 2840.55, -81.75, 434.18, 2836.43],
        [-80.51, 435.56, 2840.55, -79.65, 435.56, 2840.05, -81.75, 434.18, 2836.43]
      ]
    }],
    outline: [[-78.86, 2843.42], [-82.11, 2837.79], [-88.79, 2841.66], [-86.97, 2844.81], [-87.71, 2845.23], [-85.55, 2848.96], [-80.17, 2845.84], [-80.89, 2844.59]],
    balconies: [
      { on: [[-88.79, 2841.66], [-86.27, 2846.02]], s0: 0.5, s1: 3.5, floors: [429.4, 432.05], depth: 1.3, rail: 'timber' },
      { on: [[-87.71, 2845.23], [-85.55, 2848.96]], s0: 0.5, s1: 3.75, floors: [429.4], depth: 1.3, rail: 'timber' },
      { on: [[-85.55, 2848.96], [-80.17, 2845.84]], s0: 0.5, s1: 5.5, floors: [429.4], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-85.55, 2848.96], [-80.17, 2845.84]], s: 3.11, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-83.04, 2840.98, 436.46]]
  },
  {
    // The small house of 1961 at Eggamederweg 3 (one storey and the roof) under a dark saddle roof (batch 0 of
    // 11/1748/983). No photograph shows it (Mapillary has no views of the Eggamederweg; no web search for an unnamed
    // building): cream render, larch in the gable and green shutters are guessed.
    id: 'w967370229', name: 'the house at Eggamederweg 3',
    exclude: [{ x: 78.1, z: 2835.2, r: 3 }],
    floor: 466.77, storey: 2.83, base: 465.72, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 472.43, colour: C.larch },
    parts: [
      { ring: [[83.01, 2838.82], [82.75, 2831.43], [73.12, 2831.76], [73.37, 2839.15]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [72.08, 475.27, 2830.8, 77.65, 477.28, 2831.6, 77.61, 477.28, 2830.61],
        [77.61, 477.28, 2830.61, 77.65, 477.28, 2831.6, 83.72, 475.47, 2830.39],
        [83.72, 475.47, 2830.39, 77.65, 477.28, 2831.6, 84.04, 475.47, 2839.78],
        [77.65, 477.28, 2831.6, 77.9, 477.28, 2839, 84.04, 475.47, 2839.78],
        [84.04, 475.47, 2839.78, 77.9, 477.28, 2839, 77.94, 477.28, 2839.99],
        [77.94, 477.28, 2839.99, 77.9, 477.28, 2839, 72.41, 475.27, 2840.18],
        [77.9, 477.28, 2839, 77.65, 477.28, 2831.6, 72.41, 475.27, 2840.18],
        [77.65, 477.28, 2831.6, 72.08, 475.27, 2830.8, 72.41, 475.27, 2840.18]
      ]
    }],
    outline: [[83.01, 2838.82], [82.75, 2831.43], [73.12, 2831.76], [73.37, 2839.15]],
    doors: [
      { on: [[73.12, 2831.76], [73.37, 2839.15]], s: 3.7, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[76.83, 2833.92, 478.18]]
  },
  {
    // The shed of 2012 at Eggamederweg 5.1 under a grey saddle roof (batch 0 of 11/1749/983). No photograph shows it
    // (Mapillary has no views of the Eggamederweg; no web search for an unnamed building): boards of larch over a concrete
    // foot and a door are guessed.
    id: 'w967370228', name: 'the shed at Eggamederweg 5.1',
    exclude: [{ x: 165.3, z: 2821.3, r: 3 }],
    floor: 487.65, storey: 2.65, base: 486.6, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 490.3, colour: C.freshLarch },
    winUpTo: 490.3,
    parts: [
      { ring: [[165.62, 2823.93], [167.83, 2820.69], [164.88, 2818.67], [162.66, 2821.91]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [167.04, 493.59, 2818.34, 166.19, 493.59, 2819.57, 169.92, 492.35, 2820.3],
        [169.92, 492.35, 2820.3, 166.19, 493.59, 2819.57, 166.01, 492.35, 2826.01],
        [166.19, 493.59, 2819.57, 163.98, 493.59, 2822.81, 166.01, 492.35, 2826.01],
        [166.01, 492.35, 2826.01, 163.98, 493.59, 2822.81, 163.14, 493.59, 2824.04],
        [163.14, 493.59, 2824.04, 163.98, 493.59, 2822.81, 160.58, 492.34, 2822.3],
        [160.58, 492.34, 2822.3, 163.98, 493.59, 2822.81, 164.48, 492.34, 2816.59],
        [163.98, 493.59, 2822.81, 166.19, 493.59, 2819.57, 164.48, 492.34, 2816.59],
        [166.19, 493.59, 2819.57, 167.04, 493.59, 2818.34, 164.48, 492.34, 2816.59]
      ]
    }],
    outline: [[165.62, 2823.93], [167.83, 2820.69], [164.88, 2818.67], [162.66, 2821.91]],
    doors: [
      { on: [[165.62, 2823.93], [167.83, 2820.69]], s: 1.96, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The holiday house of 1976 at Eggamederweg 5 (two storeys) under a dark saddle roof (batch 0 of 11/1749/982). No
    // photograph shows it (Mapillary has no views of the Eggamederweg; no web search for an unnamed building): white
    // render under a top storey of larch, brown shutters and a timber balcony are guessed.
    id: 'w328492027', name: 'the holiday house at Eggamederweg 5',
    exclude: [{ x: 193.5, z: 2871.6, r: 3 }],
    floor: 471.17, storey: 2.65, base: 470.12, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 476.47, colour: C.larch },
    parts: [
      { ring: [[199.6, 2871.69], [192.54, 2865.67], [187.43, 2871.67], [194.5, 2877.68]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [189.33, 480.69, 2867.89, 190.09, 480.69, 2868.54, 192.43, 478.56, 2864.26],
        [192.43, 478.56, 2864.26, 190.09, 480.69, 2868.54, 201.01, 478.56, 2871.58],
        [190.09, 480.69, 2868.54, 197.16, 480.69, 2874.56, 201.01, 478.56, 2871.58],
        [201.01, 478.56, 2871.58, 197.16, 480.69, 2874.56, 197.92, 480.69, 2875.21],
        [197.92, 480.69, 2875.21, 197.16, 480.69, 2874.56, 194.61, 478.56, 2879.09],
        [197.16, 480.69, 2874.56, 190.09, 480.69, 2868.54, 194.61, 478.56, 2879.09],
        [194.61, 478.56, 2879.09, 190.09, 480.69, 2868.54, 186.02, 478.56, 2871.78],
        [190.09, 480.69, 2868.54, 189.33, 480.69, 2867.89, 186.02, 478.56, 2871.78]
      ]
    }],
    outline: [[199.6, 2871.69], [192.54, 2865.67], [187.43, 2871.67], [194.5, 2877.68]],
    balconies: [
      { on: [[187.43, 2871.67], [194.5, 2877.68]], s0: 0.5, s1: 8.75, floors: [473.82, 476.47], depth: 1.3, rail: 'timber' },
      { on: [[194.5, 2877.68], [199.6, 2871.69]], s0: 0.5, s1: 4, floors: [473.82], depth: 1.3, rail: 'timber' },
      { on: [[194.5, 2877.68], [199.6, 2871.69]], s0: 0.5, s1: 7.25, floors: [476.47], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[187.43, 2871.67], [194.5, 2877.68]], s: 4.64, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[191.75, 2871.14, 481.59]]
  },
  {
    // A flat-roofed shed OpenStreetMap lacks (top −19.2, 5.4 m high; batch 3 of 11/1740/987) between the farmhouse at
    // Wildbodenstrasse 8 and the barn at 10.1: no other module excluded it, so it stood as a blank box. No photograph
    // shows it (Mapillary has no views of the Brüchweg and the Wildbodenstrasse; no web search for an unnamed building):
    // dark boards over a rubble foot and a wide door are guessed.
    id: null, name: 'the shed between Wildbodenstrasse 8 and 10.1 (OpenStreetMap lacks it)',
    exclude: [{ x: -1310.8, z: 2446.5, r: 3 }],
    floor: -24.45, storey: 2.65, base: -25.5, colour: C.stone, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    timber: { from: -21.8, colour: C.barn },
    winUpTo: -21.8,
    parts: [
      { ring: [[-1311.96, 2441.16], [-1316.04, 2448.45], [-1309.77, 2451.96], [-1305.69, 2444.67]], top: -19.18 }
    ],
    roofs: [],
    outline: [[-1311.96, 2441.16], [-1316.04, 2448.45], [-1309.77, 2451.96], [-1305.69, 2444.67]],
    cornice: { out: 0.3, thick: 0.2, colour: [0.11, 0.06, 0.032] },
    doors: [
      { on: [[-1305.69, 2444.67], [-1311.96, 2441.16]], s: 3.59, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true }
    ]
  },
  {
    // A farm shed OpenStreetMap lacks (9.7 m high; batch 5 of 11/1740/989) east of the shed at Brüchweg 7.1: no other
    // module excluded it, so it stood as a blank box. No photograph shows it (Mapillary has no views of the Brüchweg and
    // the Wildbodenstrasse; no web search for an unnamed building): boards of larch over a concrete foot and a big door
    // are guessed.
    id: null, name: 'the shed east of Brüchweg 7.1 (OpenStreetMap lacks it)',
    exclude: [{ x: -1250.9, z: 2243.1, r: 3 }],
    floor: -27.75, storey: 2.66, base: -28.8, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -25.09, colour: C.freshLarch },
    winUpTo: -25.09,
    parts: [
      { ring: [[-1245.06, 2246.08], [-1246.96, 2245.08], [-1243.63, 2238.76], [-1251.83, 2234.43], [-1258.15, 2246.39], [-1248.04, 2251.73]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1244.38, -20.16, 2245.88, -1246.29, -20.16, 2244.87, -1247.83, -22.22, 2252.41],
        [-1247.83, -22.22, 2252.41, -1246.29, -20.16, 2244.87, -1258.83, -22.22, 2246.6],
        [-1258.83, -22.22, 2246.6, -1246.29, -20.16, 2244.87, -1252.04, -18.16, 2233.75],
        [-1252.04, -18.16, 2233.75, -1246.29, -20.16, 2244.87, -1242.95, -18.16, 2238.55]
      ]
    }],
    outline: [[-1245.06, 2246.08], [-1246.96, 2245.08], [-1243.63, 2238.76], [-1251.83, 2234.43], [-1258.15, 2246.39], [-1248.04, 2251.73]],
    doors: [
      { on: [[-1251.83, 2234.43], [-1258.15, 2246.39]], s: 6.76, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A small flat-roofed building OpenStreetMap lacks (top 135.4, 6.3 m high; batch 4 of 11/1742/982) north of the
    // clinic's yellow block: no other module excluded it, so it stood as a blank box. No photograph shows it (Mapillary
    // has no views of Clavadel's lanes; no web search for an unnamed building): white render, a grey door and an eaves
    // slab are guessed.
    id: null, name: 'the shed north of the clinic\'s yellow block (OpenStreetMap lacks it)',
    exclude: [{ x: -962.5, z: 2977.6, r: 3 }],
    floor: 129.15, storey: 2.96, base: 128.1, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: 132.11,
    parts: [
      { ring: [[-958.23, 2978.58], [-962.96, 2973.22], [-966.92, 2976.71], [-962.19, 2982.07]], top: 135.37 }
    ],
    roofs: [],
    outline: [[-958.23, 2978.58], [-962.96, 2973.22], [-966.92, 2976.71], [-962.19, 2982.07]],
    cornice: { out: 0.3, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-958.23, 2978.58], [-962.96, 2973.22]], s: 3.57, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A flat-roofed garage OpenStreetMap lacks (top 201.6, 4.9 m high; batch 1 of 11/1742/983) between the houses at
    // Braunschweg 1 and 3: no other module excluded it, so it stood as a blank box. No photograph shows it (Mapillary has
    // no views of Clavadel's lanes; no web search for an unnamed building): white render, two grey doors and an eaves slab
    // are guessed.
    id: null, name: 'the garage between Braunschweg 1 and 3 (OpenStreetMap lacks it)',
    exclude: [{ x: -861.1, z: 2865.7, r: 3 }],
    floor: 196.74, storey: 2.65, base: 195.69, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: 199.39,
    parts: [
      { ring: [[-864.97, 2857.76], [-868.75, 2861.21], [-857.38, 2873.65], [-853.6, 2870.2]], top: 201.58 }
    ],
    roofs: [],
    outline: [[-864.97, 2857.76], [-868.75, 2861.21], [-857.38, 2873.65], [-853.6, 2870.2]],
    cornice: { out: 0.3, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-868.75, 2861.21], [-857.38, 2873.65]], s: 4.21, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-868.75, 2861.21], [-857.38, 2873.65]], s: 12.64, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  }
];
lowerHouses('bruechweg', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

/**
 * The buildings the survey has under today's ground (the terrain model runs over them): their batches taken out, their
 * OpenStreetMap footprints given no walls (js/landmarks.js), nothing drawn
 */
export const BURIED = [
  { id: 'w1528454919', name: 'the slab south of the stables at Brüchweg 7 (the cover of a manure pit or a yard, its roof at the ground in the survey, 0.3 m high)', exclude: [{ x: -1268.1, z: 2273.4, r: 3 }] }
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
 * OpenStreetMap does not have (js/bruechweg.js gives it colliders of its own)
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
  klinik: [-1010, 140, 3060, -955, 140, 3015], bruechweg: [-1215, 5, 2285, -1280, -25, 2215],
  klinikstrasse: [-1110, 125, 2990, -1075, 125, 2930], waldruh: [-880, 205, 2900, -851, 201, 2881],
  wildboden: [-1310, 10, 2700, -1365, -4, 2632], clavadeleralp: [-345, 395, 2880, -405, 372, 2815],
  restaurant: [-140, 472, 2565, -172, 458, 2598]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
