// The small buildings along the Hofstrasse, the Obere Hofstrasse, the Färbistrasse and the Landwasserstrasse at the south-west
// end of Davos Platz (js/obere-hofstrasse.js): the chalets of the Hofstrasse and the Obere Hofstrasse, the Gämpi chalets of
// 1967, the double houses of the Färbistrasse and the old Färbihaus, the Haus and the Villa Lydia and the new house at
// Landwasserstrasse 4a, the keeper's house by the Clavadelerstrasse, the barns, stables and garages between them: forty-one
// buildings OpenStreetMap has (four of them halves of a double house or a wing the survey holds in one batch with their
// neighbour) and two small ones that stood as blank boxes, by hand in one module, each its surveyed volumes, its roofs and its
// look. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
// Photographs: Mapillary has street views of 2015 along the Hofstrasse (winter, from the north-east and the north) and of
// 2021 and 2026 along the Landwasserstrasse and the Färbistrasse (from the south); each house's note says which of them shows
// it and how sure the bearing is. Web searches for the named houses (Villa Lydia, Haus Lydia, Färbihaus, am Maiebächli,
// Romantica, Gämpi, Dianthus) found other houses, except for the Gämpi and Dianthus searches, which both return one holiday
// chalet of the Obere Hofstrasse's design. The quarter: chalets of the 1960s and 70s in cream or white render with dark brown
// shutters, dark eaves and broad roofs; newer houses with larch on their upper storeys; old stables and barns of dark boards
// in the meadows by the Clavadelerstrasse and the Maienstrasse. Most buildings are built in that style, and each one's note
// says what is guessed.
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
  paleYellow: [0.6, 0.52, 0.27], greige: [0.47, 0.45, 0.4], stoneGrey: [0.4, 0.4, 0.38],
  anthracite: [0.075, 0.08, 0.09],
  concrete: [0.3, 0.29, 0.27]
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
    // A house of flats of 1970 on the slope of the Crestannes under a saddle roof (eaves -14.0, ridge -9.2; batches 16 and
    // 12 of 11/1739/996) with a flat-roofed porch on its east (-15.9; batch 4). No photograph (the web search found other
    // houses only): cream render, brown shutters and a timber balcony band to the south as on its neighbours of the
    // Crestannes are guessed.
    id: 'w127946979', name: 'the house at Crestannes 7',
    exclude: [{ x: -1430, z: 1415.4, r: 3 }, { x: -1424.1, z: 1417, r: 3 }, { x: -1424, z: 1421.7, r: 3 }],
    floor: -21.68, storey: 2.9, base: -22.73, colour: C.cream, shutters: SHUTTERS.brown, bay: 0.85, plinth: 0.35,
    parts: [
      { ring: [[-1429.7, 1414.95], [-1423.34, 1419.89], [-1426.62, 1424.11], [-1432.58, 1419.49], [-1432.15, 1418.94], [-1436.55, 1415.53], [-1429.72, 1406.73], [-1425.73, 1409.83]], roof: 0 },
      { ring: [[-1424.75, 1421.71], [-1422.42, 1418.7], [-1420.92, 1419.87], [-1419.58, 1418.14], [-1427.44, 1412.04]], roof: 1 },
      { ring: [[-1425.55, 1424.79], [-1426.54, 1424.02], [-1422.42, 1418.7], [-1421.42, 1419.47]], top: -15.9 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-1432.89, -9.19, 1409.59, -1432.3, -9.19, 1410.05, -1429.86, -12.15, 1405.68],
        [-1432.3, -9.19, 1410.05, -1428.3, -9.19, 1413.16, -1429.86, -12.15, 1405.68],
        [-1429.86, -12.15, 1405.68, -1428.3, -9.19, 1413.16, -1424.67, -12.15, 1409.7],
        [-1424.67, -12.15, 1409.7, -1428.3, -9.19, 1413.16, -1427.71, -9.19, 1413.62],
        [-1427.71, -9.19, 1413.62, -1428.3, -9.19, 1413.16, -1428.65, -9.73, 1414.82],
        [-1428.3, -9.19, 1413.16, -1432.3, -9.19, 1410.05, -1428.65, -9.73, 1414.82],
        [-1422.29, -9.73, 1419.75, -1422.88, -9.73, 1419.29, -1426.48, -12.14, 1425.16],
        [-1433.63, -12.14, 1419.62, -1426.48, -12.14, 1425.16, -1433.2, -11.9, 1419.07],
        [-1426.48, -12.14, 1425.16, -1422.88, -9.73, 1419.29, -1433.2, -11.9, 1419.07],
        [-1422.88, -9.73, 1419.29, -1428.65, -9.73, 1414.82, -1433.2, -11.9, 1419.07],
        [-1433.2, -11.9, 1419.07, -1428.65, -9.73, 1414.82, -1437.6, -11.9, 1415.66],
        [-1428.65, -9.73, 1414.82, -1432.3, -9.19, 1410.05, -1437.6, -11.9, 1415.66],
        [-1432.3, -9.19, 1410.05, -1432.89, -9.19, 1409.59, -1437.6, -11.9, 1415.66]
      ]
    }, {
      skin: 'brown',
      tris: [
        [-1422.88, -11.42, 1419.29, -1421.52, -11.95, 1419.4, -1420.01, -12.98, 1418.7],
        [-1420.01, -12.98, 1418.7, -1421.52, -11.95, 1419.4, -1420.79, -11.51, 1420.92],
        [-1420.79, -11.51, 1420.92, -1421.52, -11.95, 1419.4, -1422.29, -11.42, 1419.75],
        [-1421.52, -11.95, 1419.4, -1422.88, -11.42, 1419.29, -1422.29, -11.42, 1419.75],
        [-1425.21, -13.99, 1422.3, -1424.61, -13.99, 1422.76, -1424.75, -13.49, 1421.71],
        [-1424.75, -13.49, 1421.71, -1424.61, -13.99, 1422.76, -1423.34, -11.93, 1419.89],
        [-1424.61, -13.99, 1422.76, -1422.29, -11.42, 1419.75, -1423.34, -11.93, 1419.89],
        [-1422.29, -11.42, 1419.75, -1422.88, -11.42, 1419.29, -1423.34, -11.93, 1419.89],
        [-1422.88, -11.42, 1419.29, -1428.65, -11.42, 1414.82, -1423.34, -11.93, 1419.89],
        [-1423.34, -11.93, 1419.89, -1428.65, -11.42, 1414.82, -1429.5, -11.93, 1415.11],
        [-1429.7, -11.95, 1414.95, -1429.5, -11.93, 1415.11, -1429.24, -11.48, 1414.36],
        [-1429.5, -11.93, 1415.11, -1428.65, -11.42, 1414.82, -1429.24, -11.48, 1414.36],
        [-1429.24, -11.48, 1414.36, -1428.65, -11.42, 1414.82, -1428.57, -12.19, 1413.49],
        [-1428.57, -12.19, 1413.49, -1428.65, -11.42, 1414.82, -1427.44, -13.47, 1412.04],
        [-1428.65, -11.42, 1414.82, -1422.88, -11.42, 1419.29, -1427.44, -13.47, 1412.04],
        [-1427.44, -13.47, 1412.04, -1422.88, -11.42, 1419.29, -1426.98, -13.99, 1411.45],
        [-1422.88, -11.42, 1419.29, -1420.01, -12.98, 1418.7, -1426.98, -13.99, 1411.45],
        [-1426.98, -13.99, 1411.45, -1420.01, -12.98, 1418.7, -1418.53, -13.99, 1418.01],
        [-1420.01, -12.98, 1418.7, -1420.79, -11.51, 1420.92, -1418.53, -13.99, 1418.01]
      ]
    }],
    outline: [[-1425.73, 1409.83], [-1429.72, 1406.73], [-1436.55, 1415.53], [-1432.15, 1418.94], [-1432.58, 1419.49], [-1426.62, 1424.11], [-1426.55, 1424.02], [-1425.55, 1424.79], [-1421.42, 1419.48], [-1420.92, 1419.87], [-1419.58, 1418.14], [-1427.44, 1412.04], [-1425.78, 1417.99], [-1429.7, 1414.95]],
    balconies: [
      { on: [[-1432.58, 1419.49], [-1426.62, 1424.11]], s0: 4.25, s1: 7, floors: [-15.88], depth: 1.2, rail: 'timber' },
      { on: [[-1425.55, 1424.79], [-1421.42, 1419.47]], s0: 0.5, s1: 6, floors: [-18.78], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[-1429.7, 1414.95], [-1425.73, 1409.83]], s: 3.24, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1423.96, 1417.31, -10.52]]
  },
  {
    // The Villa Lydia above the Landwasserstrasse under a saddle roof (eaves -14.8, ridge -12.3; batch 1 of 11/1740/996),
    // the slope 5 m higher on its north. The Mapillary street views from the south hide it behind trees; the web search
    // for its name found other houses. White render, green shutters, a gable of dark logs and a carved balcony are
    // guessed.
    id: 'w127946975', name: 'Villa Lydia (Landwasserstrasse 8)',
    exclude: [{ x: -1399.6, z: 1398.3, r: 3 }],
    floor: -24.94, storey: 2.65, base: -25.99, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -16.99, colour: C.logs },
    parts: [
      { ring: [[-1400.22, 1391.43], [-1406.39, 1397.02], [-1398.99, 1405.19], [-1392.82, 1399.6]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1407.8, -14.67, 1396.96, -1403.39, -12.29, 1394.31, -1404.06, -12.29, 1393.57],
        [-1404.06, -12.29, 1393.57, -1403.39, -12.29, 1394.31, -1400.15, -14.75, 1390.02],
        [-1403.39, -12.29, 1394.31, -1395.99, -12.29, 1402.47, -1400.15, -14.75, 1390.02],
        [-1400.15, -14.75, 1390.02, -1395.99, -12.29, 1402.47, -1391.41, -14.75, 1399.67],
        [-1391.41, -14.75, 1399.67, -1395.99, -12.29, 1402.47, -1395.32, -12.29, 1403.21],
        [-1395.32, -12.29, 1403.21, -1395.99, -12.29, 1402.47, -1399.05, -14.67, 1406.6],
        [-1395.99, -12.29, 1402.47, -1403.39, -12.29, 1394.31, -1399.05, -14.67, 1406.6],
        [-1403.39, -12.29, 1394.31, -1407.8, -14.67, 1396.96, -1399.05, -14.67, 1406.6]
      ]
    }],
    outline: [[-1400.22, 1391.43], [-1406.39, 1397.02], [-1398.99, 1405.19], [-1392.82, 1399.6]],
    balconies: [
      { on: [[-1406.39, 1397.02], [-1398.99, 1405.19]], s0: 6.25, s1: 10.5, floors: [-22.29], depth: 1.2, rail: 'carved' },
      { on: [[-1406.39, 1397.02], [-1398.99, 1405.19]], s0: 1.5, s1: 10.5, floors: [-19.64], depth: 1.2, rail: 'carved' },
      { on: [[-1406.39, 1397.02], [-1398.99, 1405.19]], s0: 0.5, s1: 10.5, floors: [-16.99], depth: 1.2, rail: 'carved' },
      { on: [[-1398.99, 1405.19], [-1392.82, 1399.6]], s0: 0.5, s1: 7.75, floors: [-22.29, -19.64, -16.99], depth: 1.2, rail: 'carved' }
    ],
    doors: [
      { on: [[-1406.39, 1397.02], [-1398.99, 1405.19]], s: 5.51, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1401.67, 1397.55, -11.39]]
  },
  {
    // The low flat-roofed wing between the Villa Lydia and the Haus Lydia (tops -15.2 to -15.7; batch 3 of 11/1740/997;
    // light brown in the aerial photograph). No photograph shows it: the Haus Lydia's pale pink render and brown shutters,
    // a dark eaves board are guessed.
    id: 'w1530504566', name: 'the wing of Haus Lydia (Landwasserstrasse 6.1)',
    exclude: [{ x: -1391.5, z: 1391.8, r: 3 }],
    floor: -24.26, storey: 2.74, base: -25.31, colour: C.palePink, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-1385.33, 1387.55], [-1387.7, 1384.91], [-1389.53, 1391]], top: -15.57 },
      { ring: [[-1387.7, 1384.91], [-1397.85, 1394.05], [-1394, 1398.3], [-1389.53, 1391]], top: -15.74 }
    ],
    roofs: [],
    outline: [[-1387.7, 1384.91], [-1397.85, 1394.05], [-1394, 1398.3], [-1389.53, 1391], [-1385.33, 1387.55]],
    cornice: { out: 0.35, thick: 0.25, colour: [0.11, 0.06, 0.032] },
    doors: [
      { on: [[-1385.33, 1387.55], [-1387.7, 1384.91]], s: 1.77, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A building without an address in the building register under a pale grey roof of a gentle pitch with skylights
    // (eaves -3.1, ridge -1.1; batch 10 of 11/1740/997), the slope 4 m higher on its north: a workshop or stable. No
    // photograph: grey boards over a rendered foot, doors and a row of windows are guessed.
    id: 'w127947016', name: 'the workshop by the Landwasserstrasse (w127947016)',
    exclude: [{ x: -1389.4, z: 1321.9, r: 3 }],
    floor: -13.8, storey: 2.68, base: -14.85, colour: C.stoneGrey, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -11.12, colour: C.barn },
    winUpTo: -11.12,
    parts: [
      { ring: [[-1389.3, 1328.86], [-1383, 1324.36], [-1389.64, 1315.09], [-1395.93, 1319.59]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1390.27, -2.6, 1327.51, -1386.02, -1.08, 1326.52, -1392.96, -1.22, 1317.47],
        [-1392.96, -1.22, 1317.47, -1386.02, -1.08, 1326.52, -1392.66, -1.08, 1317.25],
        [-1386.02, -1.08, 1326.52, -1384.07, -2.57, 1322.86, -1392.66, -1.08, 1317.25],
        [-1392.66, -1.08, 1317.25, -1384.07, -2.57, 1322.86, -1392.37, -1.22, 1317.04],
        [-1392.37, -1.22, 1317.04, -1384.07, -2.57, 1322.86, -1389.41, -3.14, 1313.69],
        [-1389.41, -3.14, 1313.69, -1384.07, -2.57, 1322.86, -1381.61, -2.98, 1324.59],
        [-1384.07, -2.57, 1322.86, -1386.02, -1.08, 1326.52, -1381.61, -2.98, 1324.59],
        [-1381.61, -2.98, 1324.59, -1386.02, -1.08, 1326.52, -1385.44, -1.08, 1327.33],
        [-1386.02, -1.08, 1326.52, -1390.27, -2.6, 1327.51, -1385.44, -1.08, 1327.33],
        [-1385.44, -1.08, 1327.33, -1390.27, -2.6, 1327.51, -1389.53, -2.98, 1330.26],
        [-1389.53, -2.98, 1330.26, -1390.27, -2.6, 1327.51, -1397.33, -3.14, 1319.36],
        [-1390.27, -2.6, 1327.51, -1392.96, -1.22, 1317.47, -1397.33, -3.14, 1319.36],
        [-1397.33, -3.14, 1319.36, -1392.96, -1.22, 1317.47, -1393.24, -1.08, 1316.44],
        [-1392.96, -1.22, 1317.47, -1392.66, -1.08, 1317.25, -1393.24, -1.08, 1316.44],
        [-1392.66, -1.08, 1317.25, -1392.37, -1.22, 1317.04, -1393.24, -1.08, 1316.44],
        [-1392.37, -1.22, 1317.04, -1389.41, -3.14, 1313.69, -1393.24, -1.08, 1316.44]
      ]
    }],
    outline: [[-1389.3, 1328.86], [-1383, 1324.36], [-1389.64, 1315.09], [-1395.93, 1319.59]],
    doors: [
      { on: [[-1389.3, 1328.86], [-1383, 1324.36]], s: 3.87, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-1383, 1324.36], [-1389.64, 1315.09]], s: 5.7, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The Haus Lydia, four storeys on the slope above the Landwasserstrasse under a broad dark saddle roof (eaves -10.6,
    // ridge -8.4; batch 9 of 11/1740/997). Three Mapillary street views of 2026 from the Landwasserstrasse to its south
    // (camera at -1391/1447, the house at 7° where the views look 27°: by its bearing, fairly sure) show its top: pale
    // pink render, a top storey and gable of dark timber, brown shutters, a timber balcony; its lower storeys behind the
    // road's bank and its other sides are guessed.
    id: 'w127946945', name: 'Haus Lydia (Landwasserstrasse 6)',
    exclude: [{ x: -1381.5, z: 1391.2, r: 3 }],
    floor: -24.98, storey: 2.88, base: -26.03, colour: C.palePink, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -13.46, colour: C.logs },
    parts: [
      { ring: [[-1382.91, 1399.07], [-1373.54, 1391.38], [-1380.17, 1383.31], [-1389.53, 1391]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1387.1, -8.43, 1395.54, -1386.33, -8.43, 1394.9, -1390.94, -10.57, 1390.86],
        [-1386.33, -8.43, 1394.9, -1376.96, -8.43, 1387.21, -1390.94, -10.57, 1390.86],
        [-1390.94, -10.57, 1390.86, -1376.96, -8.43, 1387.21, -1380.03, -10.57, 1381.91],
        [-1380.03, -10.57, 1381.91, -1376.96, -8.43, 1387.21, -1376.19, -8.43, 1386.58],
        [-1376.19, -8.43, 1386.58, -1376.96, -8.43, 1387.21, -1372.13, -10.52, 1391.52],
        [-1376.96, -8.43, 1387.21, -1386.33, -8.43, 1394.9, -1372.13, -10.52, 1391.52],
        [-1372.13, -10.52, 1391.52, -1386.33, -8.43, 1394.9, -1383.04, -10.52, 1400.48],
        [-1386.33, -8.43, 1394.9, -1387.1, -8.43, 1395.54, -1383.04, -10.52, 1400.48]
      ]
    }],
    outline: [[-1382.91, 1399.07], [-1373.54, 1391.38], [-1380.17, 1383.31], [-1389.53, 1391]],
    balconies: [
      { on: [[-1382.91, 1399.07], [-1373.54, 1391.38]], s0: 0.5, s1: 11.5, floors: [-22.1, -19.22, -16.34, -13.46], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-1373.54, 1391.38], [-1380.17, 1383.31]], s: 5.22, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1382.71, 1393.1, -7.53]]
  },
  {
    // A building without an address in the building register under a pale grey saddle roof (eaves -10.1, ridge -7.0; batch
    // 4 of 11/1740/997) beside the farm north of the Landwasserstrasse: a barn. No photograph: dark boards over a rendered
    // foot and hay doors are guessed.
    id: 'w127947060', name: 'the barn by the Landwasserstrasse (w127947060)',
    exclude: [{ x: -1363.7, z: 1325.3, r: 3 }],
    floor: -17, storey: 3.3, base: -18.05, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -13.7, colour: C.barn },
    winUpTo: -13.7,
    parts: [
      { ring: [[-1370.94, 1322.5], [-1364.71, 1317.72], [-1357.12, 1328.32], [-1363.72, 1333.04]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1366.15, -8.71, 1331.38, -1363.96, -10.05, 1334.44, -1365.33, -8.71, 1330.8],
        [-1365.33, -8.71, 1330.8, -1363.96, -10.05, 1334.44, -1365.24, -8.71, 1330.73],
        [-1363.96, -10.05, 1334.44, -1355.73, -10.05, 1328.55, -1365.24, -8.71, 1330.73],
        [-1355.73, -10.05, 1328.55, -1361.54, -7, 1322.15, -1365.24, -8.71, 1330.73],
        [-1365.24, -8.71, 1330.73, -1361.54, -7, 1322.15, -1368.05, -7, 1326.81],
        [-1368.05, -7, 1326.81, -1361.54, -7, 1322.15, -1371.22, -9.4, 1322.38],
        [-1371.8, -9.84, 1321.57, -1371.22, -9.4, 1322.38, -1364.48, -9.84, 1316.33],
        [-1371.22, -9.4, 1322.38, -1361.54, -7, 1322.15, -1364.48, -9.84, 1316.33],
        [-1364.48, -9.84, 1316.33, -1361.54, -7, 1322.15, -1360.73, -7, 1321.56],
        [-1361.54, -7, 1322.15, -1355.73, -10.05, 1328.55, -1360.73, -7, 1321.56]
      ]
    }],
    outline: [[-1370.94, 1322.5], [-1364.71, 1317.72], [-1357.12, 1328.32], [-1363.72, 1333.04]],
    doors: [
      { on: [[-1363.72, 1333.04], [-1357.12, 1328.32]], s: 4.06, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-1357.12, 1328.32], [-1364.71, 1317.72]], s: 6.52, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A new house of 2022 above the Landwasserstrasse under a grey saddle roof (eaves -13.3, ridge -11.3; batch 2 of
    // 11/1740/997), a low garage box on its south-east (-20.93) and a paved forecourt (batch 0). The Mapillary street
    // views of 2026 from the Landwasserstrasse to its south (camera at -1375/1423, the house at 19° where they look 33°:
    // sure) show it: white render, a top storey and gable of fresh larch, a balcony, a grey roof, a concrete garage with a
    // dark door. Its north and west sides are guessed.
    id: 'w1396535400', name: 'the house at Landwasserstrasse 4a',
    exclude: [{ x: -1354.3, z: 1361.1, r: 3 }, { x: -1350.5, z: 1368.5, r: 3 }],
    floor: -23.55, storey: 3.3, base: -24.71, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -16.95, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-1356.23, 1369.22], [-1346.15, 1362.58], [-1352.42, 1353.05], [-1362.51, 1359.69]], roof: 0 },
      { ring: [[-1348.38, 1366.93], [-1350.73, 1363.37], [-1355.18, 1366.3], [-1352.83, 1369.86]], top: -20.93, closed: true },
      { ring: [[-1354.15, 1367.86], [-1355.96, 1369.05], [-1352.83, 1373.81], [-1345.08, 1368.7], [-1348.21, 1363.94], [-1349.7, 1364.93], [-1348.38, 1366.93], [-1352.83, 1369.86]], top: -23.76, deck: true }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1356.23, -13.28, 1369.22, -1351.28, -11.35, 1365.97, -1362.51, -13.28, 1359.69],
        [-1362.51, -13.28, 1359.69, -1351.28, -11.35, 1365.97, -1357.56, -11.35, 1356.44],
        [-1351.28, -11.35, 1365.97, -1346.15, -13.28, 1362.58, -1357.56, -11.35, 1356.44],
        [-1357.56, -11.35, 1356.44, -1346.15, -13.28, 1362.58, -1352.42, -13.28, 1353.05]
      ]
    }],
    outline: [[-1356.23, 1369.22], [-1354.15, 1367.85], [-1352.83, 1369.86], [-1348.38, 1366.93], [-1349.71, 1364.92], [-1346.15, 1362.58], [-1352.42, 1353.05], [-1362.51, 1359.69]],
    doors: [
      { on: [[-1362.51, 1359.69], [-1356.23, 1369.22]], s: 5.71, w: 1.4, colour: [0.08, 0.085, 0.09] },
      { on: [[-1355.18, 1366.3], [-1352.83, 1369.86]], s: 2.13, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ],
    chimneys: [[-1352.73, 1362.14, -10.45]]
  },
  {
    // An old barn of 1900 in the meadow by the Clavadelerstrasse under a rust brown saddle roof (eaves -21.7, ridge -19.3;
    // batch 2 of 11/1740/996). No photograph: dark boards over a rubble foot and hay doors are guessed.
    id: 'w127947005', name: 'the barn at Clavadelerstrasse 1.1',
    exclude: [{ x: -1267.2, z: 1403, r: 3 }],
    floor: -29.41, storey: 2.65, base: -30.46, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -26.76, colour: C.barn },
    winUpTo: -26.76,
    parts: [
      { ring: [[-1270.37, 1410.59], [-1259.04, 1403.26], [-1264.1, 1395.45], [-1275.43, 1402.78]], roof: 0 }
    ],
    roofs: [{
      skin: 'tiles',
      tris: [
        [-1261.73, -19.31, 1397.73, -1262.36, -19.31, 1398.14, -1258.01, -21.7, 1403.48],
        [-1262.36, -19.31, 1398.14, -1273.69, -19.31, 1405.47, -1258.01, -21.7, 1403.48],
        [-1258.01, -21.7, 1403.48, -1273.69, -19.31, 1405.47, -1270.59, -21.7, 1411.63],
        [-1270.59, -21.7, 1411.63, -1273.69, -19.31, 1405.47, -1274.32, -19.31, 1405.87],
        [-1274.32, -19.31, 1405.87, -1273.69, -19.31, 1405.47, -1276.46, -20.83, 1402.55],
        [-1276.46, -20.83, 1402.55, -1273.69, -19.31, 1405.47, -1263.88, -20.83, 1394.41],
        [-1273.69, -19.31, 1405.47, -1262.36, -19.31, 1398.14, -1263.88, -20.83, 1394.41],
        [-1262.36, -19.31, 1398.14, -1261.73, -19.31, 1397.73, -1263.88, -20.83, 1394.41]
      ]
    }],
    outline: [[-1270.37, 1410.59], [-1259.04, 1403.26], [-1264.1, 1395.45], [-1275.43, 1402.78]],
    doors: [
      { on: [[-1275.43, 1402.78], [-1270.37, 1410.59]], s: 4.65, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-1264.1, 1395.45], [-1275.43, 1402.78]], s: 6.75, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of 1955 above the Landwasserstrasse under a saddle roof with solar panels (eaves -6.0, ridge -3.8; batch 0
    // of 11/1740/998) and a paved terrace on its south in the aerial photograph. No photograph (the web search found other
    // houses only): broken white render, green shutters and a timber balcony are guessed.
    id: 'w127947058', name: 'the house at Landwasserstrasse 2',
    exclude: [{ x: -1257.9, z: 1257.7, r: 3 }],
    floor: -14.33, storey: 2.77, base: -15.38, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-1249.93, 1256], [-1255.5, 1254.94], [-1255.27, 1253.73], [-1264.27, 1252.01], [-1265.94, 1260.76], [-1251.37, 1263.55]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1267.11, -5.92, 1261.56, -1265.25, -3.82, 1257.15, -1266.23, -3.82, 1256.96],
        [-1266.23, -3.82, 1256.96, -1265.25, -3.82, 1257.15, -1265.06, -6, 1250.84],
        [-1254.11, -6, 1252.94, -1265.06, -6, 1250.84, -1254.33, -5.57, 1254.14],
        [-1265.06, -6, 1250.84, -1265.25, -3.82, 1257.15, -1254.33, -5.57, 1254.14],
        [-1265.25, -3.82, 1257.15, -1250.68, -3.82, 1259.93, -1254.33, -5.57, 1254.14],
        [-1254.33, -5.57, 1254.14, -1250.68, -3.82, 1259.93, -1248.76, -5.57, 1255.21],
        [-1248.76, -5.57, 1255.21, -1250.68, -3.82, 1259.93, -1249.7, -3.82, 1260.11],
        [-1249.7, -3.82, 1260.11, -1250.68, -3.82, 1259.93, -1250.58, -5.92, 1264.72],
        [-1250.68, -3.82, 1259.93, -1265.25, -3.82, 1257.15, -1250.58, -5.92, 1264.72],
        [-1265.25, -3.82, 1257.15, -1267.11, -5.92, 1261.56, -1250.58, -5.92, 1264.72]
      ]
    }],
    outline: [[-1249.93, 1256], [-1255.5, 1254.94], [-1255.27, 1253.73], [-1264.27, 1252.01], [-1265.94, 1260.76], [-1251.37, 1263.55]],
    balconies: [
      { on: [[-1265.94, 1260.76], [-1251.37, 1263.55]], s0: 11.25, s1: 14.25, floors: [-11.56], depth: 1.2, rail: 'timber' },
      { on: [[-1265.94, 1260.76], [-1251.37, 1263.55]], s0: 0.5, s1: 14.25, floors: [-8.79], depth: 1.2, rail: 'timber' },
      { on: [[-1251.37, 1263.55], [-1249.93, 1256]], s0: 0.5, s1: 7, floors: [-11.56, -8.79], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[-1251.37, 1263.55], [-1249.93, 1256]], s: 3.84, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1260.61, 1258.95, -2.92]]
  },
  {
    // A double house of 1992 (three storeys) on the Färbistrasse under one grey saddle roof (eaves -14.5, ridge -11.1;
    // batch 15 of 11/1741/1000, which also holds Färbistrasse 8b, OpenStreetMap's w127946999: one house here). Two
    // Mapillary street views of 2026 from the Färbistrasse to its south (camera at -1235/1118, the house at 14° where they
    // look 348°: fairly sure) show a white house under a grey roof with skylights; brown shutters and a timber balcony are
    // guessed, as are its north and east sides.
    id: 'w1530507018', name: 'the double house at Färbistrasse 8a and 8b',
    exclude: [{ x: -1219.4, z: 1054.1, r: 3 }],
    floor: -23.03, storey: 2.85, base: -24.08, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w127946999'],
    parts: [
      { ring: [[-1222.2, 1045.92], [-1224.95, 1053.33], [-1226.07, 1060.51], [-1215.1, 1062.23], [-1212.78, 1047.39]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1227.21, -14.49, 1061.35, -1224.91, -11.08, 1053.24, -1225.92, -11.08, 1053.08],
        [-1225.92, -11.08, 1053.08, -1224.91, -11.08, 1053.24, -1222.86, -14.51, 1044.81],
        [-1224.91, -11.08, 1053.24, -1213.96, -11.08, 1054.95, -1222.86, -14.51, 1044.81],
        [-1222.86, -14.51, 1044.81, -1213.96, -11.08, 1054.95, -1211.64, -14.51, 1046.56],
        [-1211.64, -14.51, 1046.56, -1213.96, -11.08, 1054.95, -1212.98, -11.08, 1055.1],
        [-1212.98, -11.08, 1055.1, -1213.96, -11.08, 1054.95, -1214.27, -14.49, 1063.37],
        [-1213.96, -11.08, 1054.95, -1224.91, -11.08, 1053.24, -1214.27, -14.49, 1063.37],
        [-1224.91, -11.08, 1053.24, -1227.21, -14.49, 1061.35, -1214.27, -14.49, 1063.37]
      ]
    }],
    outline: [[-1222.2, 1045.92], [-1224.95, 1053.33], [-1226.07, 1060.51], [-1215.1, 1062.23], [-1212.78, 1047.39]],
    balconies: [
      { on: [[-1226.07, 1060.51], [-1215.1, 1062.23]], s0: 0.5, s1: 10.5, floors: [-17.33], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[-1215.1, 1062.23], [-1212.78, 1047.39]], s: 7.51, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1221.53, 1054.68, -10.18]]
  },
  {
    // A two-storey house on the Färbistrasse under a grey saddle roof (eaves -11.9, ridge -9.6; batch 4 of 11/1741/999).
    // The Mapillary street views of 2021 and 2026 from the Färbistrasse to its south (camera at -1228/1132, the house at
    // 10° where they look 347°: fairly sure) show a white rendered house under a grey roof with a small window in its
    // gable; dark frames are taken, the other sides are guessed.
    id: 'w127946984', name: 'the house at Färbistrasse 4',
    exclude: [{ x: -1218.8, z: 1081.2, r: 3 }],
    floor: -20.7, storey: 2.92, base: -21.75, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-1221.01, 1088.51], [-1211.98, 1084.62], [-1216.57, 1073.98], [-1225.6, 1077.87]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1224.26, -9.56, 1083.51, -1223.34, -9.56, 1083.11, -1226.91, -11.91, 1077.35],
        [-1226.91, -11.91, 1077.35, -1223.34, -9.56, 1083.11, -1216.04, -11.91, 1072.66],
        [-1223.34, -9.56, 1083.11, -1214.31, -9.56, 1079.21, -1216.04, -11.91, 1072.66],
        [-1216.04, -11.91, 1072.66, -1214.31, -9.56, 1079.21, -1213.39, -9.56, 1078.82],
        [-1213.39, -9.56, 1078.82, -1214.31, -9.56, 1079.21, -1210.66, -11.91, 1085.14],
        [-1214.31, -9.56, 1079.21, -1223.34, -9.56, 1083.11, -1210.66, -11.91, 1085.14],
        [-1210.66, -11.91, 1085.14, -1223.34, -9.56, 1083.11, -1221.53, -11.91, 1089.82],
        [-1223.34, -9.56, 1083.11, -1224.26, -9.56, 1083.51, -1221.53, -11.91, 1089.82]
      ]
    }],
    outline: [[-1221.01, 1088.51], [-1211.98, 1084.62], [-1216.57, 1073.98], [-1225.6, 1077.87]],
    doors: [
      { on: [[-1225.6, 1077.87], [-1221.01, 1088.51]], s: 5.79, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1220.1, 1082.69, -8.66]]
  },
  {
    // The Wärterhaus (a keeper's house of the railway) by the Clavadelerstrasse, two storeys and an attic under a red
    // tiled saddle roof (eaves -27.9, ridge -25.5; batch 4 of 11/1741/995). No photograph: pale yellow render and green
    // shutters, as on the Rhaetian Railway's old houses, are guessed.
    id: 'w127947079', name: 'the keeper\'s house at Clavadelerstrasse 7',
    exclude: [{ x: -1209.1, z: 1540.6, r: 3 }],
    floor: -35.6, storey: 2.65, base: -36.65, colour: C.paleYellow, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-1206.23, 1544.92], [-1203.49, 1540.56], [-1210.81, 1535.97], [-1214.79, 1542.29], [-1209.88, 1545.37], [-1208.6, 1543.43]], roof: 0 }
    ],
    roofs: [{
      skin: 'tiles',
      tris: [
        [-1212.94, -25.49, 1544.63, -1212.41, -25.49, 1543.79, -1216.17, -27.06, 1542.61],
        [-1216.17, -27.06, 1542.61, -1212.41, -25.49, 1543.79, -1211.12, -27.05, 1534.6],
        [-1212.41, -25.49, 1543.79, -1208.44, -25.49, 1537.46, -1211.12, -27.05, 1534.6],
        [-1211.12, -27.05, 1534.6, -1208.44, -25.49, 1537.46, -1207.91, -25.48, 1536.61],
        [-1207.91, -25.48, 1536.61, -1208.44, -25.49, 1537.46, -1202.11, -27.94, 1540.24],
        [-1205.91, -27.94, 1546.3, -1202.11, -27.94, 1540.24, -1208.31, -26.92, 1544.79],
        [-1202.11, -27.94, 1540.24, -1208.44, -25.49, 1537.46, -1208.31, -26.92, 1544.79],
        [-1208.44, -25.49, 1537.46, -1212.41, -25.49, 1543.79, -1208.31, -26.92, 1544.79],
        [-1208.31, -26.92, 1544.79, -1212.41, -25.49, 1543.79, -1209.59, -26.9, 1546.73],
        [-1212.41, -25.49, 1543.79, -1212.94, -25.49, 1544.63, -1209.59, -26.9, 1546.73]
      ]
    }],
    outline: [[-1206.23, 1544.92], [-1203.49, 1540.56], [-1210.81, 1535.97], [-1214.79, 1542.29], [-1209.88, 1545.37], [-1208.6, 1543.43]],
    doors: [
      { on: [[-1214.79, 1542.29], [-1209.88, 1545.37]], s: 2.9, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1210.42, 1542.3, -24.58]]
  },
  {
    // A house of 1991 (three storeys, Färbistrasse 10a and 10b) under a saddle roof (eaves -14.1, ridge -11.3; batch 20 of
    // 11/1741/999). No photograph (the web search found other houses only): white render, brown shutters, a top storey of
    // larch and a timber balcony are guessed.
    id: 'w127947019', name: 'the house at Färbistrasse 10a',
    exclude: [{ x: -1177.7, z: 1079.5, r: 3 }],
    floor: -23.67, storey: 3.19, base: -24.72, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -17.29, colour: C.larch },
    parts: [
      { ring: [[-1175.74, 1076.81], [-1172.9, 1084.66], [-1178.49, 1086.69], [-1182.64, 1081.27], [-1182.71, 1076.61], [-1177.17, 1074.81]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1175.12, -11.29, 1078.53, -1182.64, -11.29, 1081.25, -1178.84, -14.11, 1087.88],
        [-1178.84, -14.11, 1087.88, -1182.64, -11.29, 1081.25, -1183.63, -11.29, 1081.61],
        [-1183.63, -11.29, 1081.61, -1182.64, -11.29, 1081.25, -1183.72, -13.25, 1075.89],
        [-1176.39, -13.64, 1072.1, -1176.73, -14, 1071.16, -1176.94, -13.64, 1072.3],
        [-1176.73, -14, 1071.16, -1178.22, -14, 1071.7, -1176.94, -13.64, 1072.3],
        [-1178.22, -14, 1071.7, -1177.44, -13.17, 1073.85, -1176.94, -13.64, 1072.3],
        [-1176.94, -13.64, 1072.3, -1177.44, -13.17, 1073.85, -1176.16, -12.81, 1074.45],
        [-1176.16, -12.81, 1074.45, -1177.44, -13.17, 1073.85, -1177.17, -12.81, 1074.81],
        [-1177.44, -13.17, 1073.85, -1183.72, -13.25, 1075.89, -1177.17, -12.81, 1074.81],
        [-1183.72, -13.25, 1075.89, -1182.64, -11.29, 1081.25, -1177.17, -12.81, 1074.81],
        [-1176.54, -12.8, 1074.61, -1177.17, -12.81, 1074.81, -1175.74, -11.95, 1076.81],
        [-1177.17, -12.81, 1074.81, -1182.64, -11.29, 1081.25, -1175.74, -11.95, 1076.81],
        [-1182.64, -11.29, 1081.25, -1175.12, -11.29, 1078.53, -1175.74, -11.95, 1076.81],
        [-1174.8, -11.95, 1076.47, -1175.74, -11.95, 1076.81, -1174.18, -11.29, 1078.19],
        [-1175.74, -11.95, 1076.81, -1175.12, -11.29, 1078.53, -1174.18, -11.29, 1078.19],
        [-1174.18, -11.29, 1078.19, -1175.12, -11.29, 1078.53, -1171.62, -14.11, 1085.26],
        [-1175.12, -11.29, 1078.53, -1178.84, -14.11, 1087.88, -1171.62, -14.11, 1085.26]
      ]
    }],
    outline: [[-1175.74, 1076.81], [-1172.9, 1084.66], [-1178.49, 1086.69], [-1182.64, 1081.27], [-1182.71, 1076.61], [-1177.17, 1074.81]],
    balconies: [
      { on: [[-1178.49, 1086.69], [-1172.9, 1084.66]], s0: 0.5, s1: 5.25, floors: [-20.48, -17.29], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[-1182.64, 1081.27], [-1178.49, 1086.69]], s: 3.41, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1180.02, 1081.26, -10.39]]
  },
  {
    // A double house of 1991 on the Färbistrasse under two saddle roofs (eaves -18.4, ridge -14.9; batch 16 of
    // 11/1741/999, which holds both halves, OpenStreetMap's w127947010 and w127947018: one house here). No photograph (the
    // web search found other houses only): broken white render, brown shutters, a top storey of larch and timber balconies
    // are guessed.
    id: 'w127947010', name: 'the double house at Färbistrasse 14a and 14b',
    exclude: [{ x: -1154.1, z: 1097.8, r: 3 }],
    floor: -26.96, storey: 2.88, base: -28.01, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w127947018'],
    timber: { from: -21.2, colour: C.larch },
    parts: [
      { ring: [[-1161.94, 1096.11], [-1155.31, 1093.73], [-1155.84, 1092.33], [-1149.58, 1089.97], [-1146.46, 1093.62], [-1146.49, 1100.1], [-1152.5, 1102.37], [-1152.04, 1103.6], [-1157.68, 1105.72], [-1161.75, 1100.64]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-1162.73, -14.87, 1101.01, -1161.75, -14.87, 1100.64, -1162.97, -17, 1095.42],
        [-1162.97, -17, 1095.42, -1161.75, -14.87, 1100.64, -1156.61, -16.96, 1093.13],
        [-1156.61, -16.96, 1093.13, -1155.29, -17.15, 1092.12, -1157.13, -17.55, 1091.75],
        [-1157.13, -17.55, 1091.75, -1155.29, -17.15, 1092.12, -1155.64, -17.55, 1091.19],
        [-1155.64, -17.55, 1091.19, -1155.29, -17.15, 1092.12, -1149.28, -17.55, 1088.79],
        [-1155.29, -17.15, 1092.12, -1146.46, -15.34, 1093.63, -1149.28, -17.55, 1088.79],
        [-1149.28, -17.55, 1088.79, -1146.46, -15.34, 1093.63, -1145.46, -15.34, 1093.25],
        [-1145.46, -15.34, 1093.25, -1146.46, -15.34, 1093.63, -1145.49, -18.41, 1100.8],
        [-1152.5, -17.97, 1102.37, -1152.15, -18.41, 1103.3, -1151.56, -17.97, 1102.01],
        [-1152.15, -18.41, 1103.3, -1145.49, -18.41, 1100.8, -1151.56, -17.97, 1102.01],
        [-1151.56, -17.97, 1102.01, -1145.49, -18.41, 1100.8, -1153.7, -15.34, 1096.35],
        [-1145.49, -18.41, 1100.8, -1146.46, -15.34, 1093.63, -1153.7, -15.34, 1096.35],
        [-1146.46, -15.34, 1093.63, -1155.29, -17.15, 1092.12, -1153.7, -15.34, 1096.35],
        [-1155.29, -17.15, 1092.12, -1156.61, -16.96, 1093.13, -1153.7, -15.34, 1096.35],
        [-1156.61, -16.96, 1093.13, -1161.75, -14.87, 1100.64, -1153.7, -15.34, 1096.35],
        [-1153.7, -15.34, 1096.35, -1161.75, -14.87, 1100.64, -1153.28, -14.87, 1097.45],
        [-1153.28, -14.87, 1097.45, -1161.75, -14.87, 1100.64, -1151.56, -16.86, 1102.01],
        [-1150.75, -17.8, 1104.18, -1151.56, -16.86, 1102.01, -1158.01, -17.8, 1106.91],
        [-1151.56, -16.86, 1102.01, -1161.75, -14.87, 1100.64, -1158.01, -17.8, 1106.91],
        [-1161.75, -14.87, 1100.64, -1162.73, -14.87, 1101.01, -1158.01, -17.8, 1106.91]
      ]
    }],
    steps: [
      [-1153.7, -15.34, 1096.35, -1153.28, -14.87, 1097.45, -1151.56, -17.97, 1102.01],
      [-1151.56, -17.97, 1102.01, -1153.28, -14.87, 1097.45, -1151.56, -16.86, 1102.01]
    ],
    outline: [[-1161.94, 1096.11], [-1155.31, 1093.73], [-1155.84, 1092.33], [-1149.58, 1089.97], [-1146.46, 1093.62], [-1146.49, 1100.1], [-1152.5, 1102.37], [-1152.04, 1103.6], [-1157.68, 1105.72], [-1161.75, 1100.64]],
    balconies: [
      { on: [[-1157.68, 1105.72], [-1152.04, 1103.6]], s0: 0.5, s1: 5.5, floors: [-24.08, -21.2], depth: 1.2, rail: 'timber' },
      { on: [[-1152.5, 1102.37], [-1146.49, 1100.1]], s0: 0.5, s1: 5.75, floors: [-24.08, -21.2], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[-1157.68, 1105.72], [-1152.04, 1103.6]], s: 3.01, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1159.11, 1100.61, -13.97]]
  },
  {
    // The Färbihaus, a house of flats of 1900 (three storeys) on the Färbistrasse under a grey saddle roof (eaves -19.0,
    // ridge -16.8; batch 17 of 11/1741/999), its wing to the north-west under a second roof (batch 6, OpenStreetMap's
    // w127947068, which batch 17 reaches into: one house here). No photograph (the web search found other houses only):
    // ochre render, green shutters and light balconies after the old houses of Davos are guessed.
    id: 'w127947013', name: 'the Färbihaus (Färbistrasse 2)',
    exclude: [{ x: -1137.7, z: 1140.7, r: 3 }, { x: -1146.9, z: 1135.5, r: 3 }],
    floor: -27.12, storey: 2.68, base: -28.17, colour: C.ochre, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w127947068'],
    parts: [
      { ring: [[-1142.58, 1134.01], [-1128.37, 1137.95], [-1130.95, 1147.26], [-1143.47, 1143.78], [-1143.16, 1142.67], [-1147.04, 1141.69], [-1146.86, 1141.06], [-1148.08, 1140.74], [-1148.02, 1140.51]], roof: 0 },
      { ring: [[-1152.47, 1131.92], [-1151.7, 1129.12], [-1141.97, 1131.82], [-1143.8, 1138.42]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1144.79, -18.19, 1142, -1142.84, -16.75, 1138.69, -1143.8, -16.75, 1138.42],
        [-1143.8, -16.75, 1138.42, -1142.84, -16.75, 1138.69, -1142.58, -18.57, 1134.01],
        [-1142.38, -18.87, 1133.29, -1142.58, -18.57, 1134.01, -1127.44, -18.87, 1137.43],
        [-1142.58, -18.57, 1134.01, -1142.84, -16.75, 1138.69, -1127.44, -18.87, 1137.43],
        [-1142.84, -16.75, 1138.69, -1129.59, -16.75, 1142.37, -1127.44, -18.87, 1137.43],
        [-1127.44, -18.87, 1137.43, -1129.59, -16.75, 1142.37, -1128.87, -16.75, 1142.57],
        [-1128.87, -16.75, 1142.57, -1129.59, -16.75, 1142.37, -1130.43, -19.01, 1148.18],
        [-1144.4, -19.01, 1144.31, -1130.43, -19.01, 1148.18, -1144.09, -18.57, 1143.21],
        [-1144.09, -18.57, 1143.21, -1130.43, -19.01, 1148.18, -1143.89, -18.28, 1142.48],
        [-1130.43, -19.01, 1148.18, -1129.59, -16.75, 1142.37, -1143.89, -18.28, 1142.48],
        [-1129.59, -16.75, 1142.37, -1142.84, -16.75, 1138.69, -1143.89, -18.28, 1142.48],
        [-1142.84, -16.75, 1138.69, -1144.79, -18.19, 1142, -1143.89, -18.28, 1142.48],
        [-1143.89, -18.28, 1142.48, -1144.79, -18.19, 1142, -1147.04, -18.31, 1141.69],
        [-1144.79, -18.19, 1142, -1146.73, -18.21, 1141.52, -1147.04, -18.31, 1141.69],
        [-1147.04, -18.31, 1141.69, -1146.73, -18.21, 1141.52, -1146.86, -18.05, 1141.06],
        [-1146.73, -18.21, 1141.52, -1146.54, -17.95, 1140.86, -1146.86, -18.05, 1141.06],
        [-1146.54, -17.95, 1140.86, -1148.02, -17.97, 1140.51, -1146.86, -18.05, 1141.06],
        [-1148.02, -17.97, 1140.51, -1148.08, -18.06, 1140.74, -1146.86, -18.05, 1141.06]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-1151.44, -16.18, 1136.96, -1143.4, -15.35, 1136.99, -1153.03, -15.36, 1134.32],
        [-1153.03, -15.36, 1134.32, -1143.4, -15.35, 1136.99, -1150.23, -16.18, 1132.59],
        [-1153.43, -16.19, 1131.65, -1152.47, -16.19, 1131.92, -1152.39, -17.52, 1127.89],
        [-1152.47, -16.19, 1131.92, -1150.22, -16.19, 1132.54, -1152.39, -17.52, 1127.89],
        [-1152.39, -17.52, 1127.89, -1150.22, -16.19, 1132.54, -1140.74, -17.52, 1131.13],
        [-1150.22, -16.19, 1132.54, -1143.4, -15.35, 1136.99, -1140.74, -17.52, 1131.13],
        [-1140.74, -17.52, 1131.13, -1143.4, -15.35, 1136.99, -1142.44, -15.35, 1137.26],
        [-1142.84, -15.93, 1138.69, -1142.44, -15.35, 1137.26, -1143.8, -15.93, 1138.42],
        [-1142.44, -15.35, 1137.26, -1143.4, -15.35, 1136.99, -1143.8, -15.93, 1138.42],
        [-1143.4, -15.35, 1136.99, -1151.44, -16.18, 1136.96, -1143.8, -15.93, 1138.42],
        [-1146.73, -17.39, 1141.52, -1144.79, -17.37, 1142, -1146.54, -17.12, 1140.86],
        [-1144.79, -17.37, 1142, -1143.8, -15.93, 1138.42, -1146.54, -17.12, 1140.86],
        [-1146.54, -17.12, 1140.86, -1143.8, -15.93, 1138.42, -1148.02, -17.15, 1140.51],
        [-1143.8, -15.93, 1138.42, -1151.44, -16.18, 1136.96, -1148.02, -17.15, 1140.51],
        [-1151.44, -16.18, 1136.96, -1152.15, -17.21, 1139.53, -1148.02, -17.15, 1140.51],
        [-1148.02, -17.15, 1140.51, -1152.15, -17.21, 1139.53, -1148.08, -17.24, 1140.74],
        [-1152.15, -17.21, 1139.53, -1152.42, -17.6, 1140.49, -1148.08, -17.24, 1140.74],
        [-1152.42, -17.6, 1140.49, -1147.79, -17.53, 1141.59, -1148.08, -17.24, 1140.74],
        [-1148.08, -17.24, 1140.74, -1147.79, -17.53, 1141.59, -1146.86, -17.23, 1141.06],
        [-1146.86, -17.23, 1141.06, -1147.79, -17.53, 1141.59, -1147.04, -17.48, 1141.69],
        [-1147.79, -17.53, 1141.59, -1147.96, -17.78, 1142.23, -1147.04, -17.48, 1141.69],
        [-1143.89, -17.45, 1142.48, -1147.04, -17.48, 1141.69, -1144.09, -17.75, 1143.21],
        [-1147.04, -17.48, 1141.69, -1147.96, -17.78, 1142.23, -1144.09, -17.75, 1143.21],
        [-1150.23, -16.18, 1132.59, -1143.4, -15.35, 1136.99, -1150.22, -16.19, 1132.54]
      ]
    }],
    outline: [[-1148.02, 1140.51], [-1148.08, 1140.74], [-1146.86, 1141.06], [-1147.04, 1141.69], [-1143.16, 1142.67], [-1143.47, 1143.78], [-1130.95, 1147.26], [-1128.37, 1137.95], [-1142.58, 1134.01], [-1141.97, 1131.82], [-1151.7, 1129.12], [-1152.47, 1131.92], [-1145.32, 1137.28]],
    balconies: [
      { on: [[-1147.04, 1141.69], [-1143.16, 1142.67]], s0: 0.5, s1: 3.5, floors: [-24.44, -21.76], depth: 1.2, rail: 'metal' },
      { on: [[-1143.47, 1143.78], [-1130.95, 1147.26]], s0: 0.5, s1: 12.25, floors: [-24.44, -21.76], depth: 1.2, rail: 'metal' },
      { on: [[-1130.95, 1147.26], [-1128.37, 1137.95]], s0: 0.5, s1: 9, floors: [-24.44, -21.76], depth: 1.2, rail: 'metal' },
      { on: [[-1152.47, 1131.92], [-1143.8, 1138.42]], s0: 5.25, s1: 8.75, floors: [-24.44], depth: 1.2, rail: 'metal' },
      { on: [[-1152.47, 1131.92], [-1143.8, 1138.42]], s0: 0.5, s1: 8.75, floors: [-21.76, -19.08], depth: 1.2, rail: 'metal' }
    ],
    doors: [
      { on: [[-1128.37, 1137.95], [-1142.58, 1134.01]], s: 7.37, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1149.56, 1136.22, -14.45]]
  },
  {
    // A building without an address in the building register under a red tiled saddle roof (eaves -21.5, ridge -18.1;
    // batch 1 of 11/1741/996) with a lower roof along its west (batch 4): a stable. No photograph: dark boards over a
    // rubble foot and hay doors are guessed.
    id: 'w127946991', name: 'the stable on the Hofstrasse (w127946991)',
    exclude: [{ x: -1116.9, z: 1441, r: 3 }, { x: -1113.2, z: 1441.6, r: 3 }],
    floor: -28.85, storey: 2.96, base: -29.9, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -25.89, colour: C.barn },
    winUpTo: -25.89,
    parts: [
      { ring: [[-1117.77, 1446.45], [-1120.87, 1446], [-1119.54, 1435.18], [-1116.21, 1435.66]], roof: 0 },
      { ring: [[-1117.87, 1447.14], [-1110.23, 1448.25], [-1108.49, 1436.19], [-1116.12, 1435.08]], roof: 1 }
    ],
    roofs: [{
      skin: 'tiles',
      tris: [
        [-1113.69, -19.58, 1447.75, -1117.87, -20.52, 1447.14, -1113.73, -19.58, 1448.05],
        [-1113.73, -19.58, 1448.05, -1117.87, -20.52, 1447.14, -1121.98, -21.42, 1446.85],
        [-1117.87, -20.52, 1447.14, -1117.77, -20.52, 1446.45, -1121.98, -21.42, 1446.85],
        [-1117.77, -20.52, 1446.45, -1116.21, -20.52, 1435.66, -1121.98, -21.42, 1446.85],
        [-1121.98, -21.42, 1446.85, -1116.21, -20.52, 1435.66, -1120.4, -21.48, 1434.04],
        [-1116.21, -20.52, 1435.66, -1116.12, -20.52, 1435.08, -1120.4, -21.48, 1434.04],
        [-1120.4, -21.48, 1434.04, -1116.12, -20.52, 1435.08, -1111.87, -19.58, 1435.28],
        [-1111.87, -19.58, 1435.28, -1116.12, -20.52, 1435.08, -1111.93, -19.58, 1435.69]
      ]
    }, {
      skin: 'tiles',
      tris: [
        [-1109.39, -19.99, 1449.39, -1113.99, -18.12, 1447.71, -1114.13, -18.12, 1448.7],
        [-1114.13, -18.12, 1448.7, -1113.99, -18.12, 1447.71, -1119.01, -19.9, 1447.99],
        [-1119.01, -19.9, 1447.99, -1113.99, -18.12, 1447.71, -1116.97, -19.9, 1433.95],
        [-1113.99, -18.12, 1447.71, -1112.24, -18.12, 1435.64, -1116.97, -19.9, 1433.95],
        [-1116.97, -19.9, 1433.95, -1112.24, -18.12, 1435.64, -1112.09, -18.12, 1434.65],
        [-1112.09, -18.12, 1434.65, -1112.24, -18.12, 1435.64, -1107.35, -19.99, 1435.34],
        [-1112.24, -18.12, 1435.64, -1113.99, -18.12, 1447.71, -1107.35, -19.99, 1435.34],
        [-1113.99, -18.12, 1447.71, -1109.39, -19.99, 1449.39, -1107.35, -19.99, 1435.34]
      ]
    }],
    outline: [[-1117.87, 1447.14], [-1110.23, 1448.25], [-1108.49, 1436.19], [-1116.12, 1435.08], [-1116.2, 1435.66], [-1119.54, 1435.18], [-1120.87, 1446], [-1117.77, 1446.45]],
    doors: [
      { on: [[-1110.23, 1448.25], [-1108.49, 1436.19]], s: 6.09, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A flat-roofed annex of 1996 between the houses of the Färbistrasse (top -20.95; batch 7 of 11/1741/999; grey in the
    // aerial photograph). No photograph (the web search found other houses only): grey render, dark frames and a door are
    // guessed.
    id: 'w1530507025', name: 'the annex at Färbistrasse 1b',
    exclude: [{ x: -1104.9, z: 1151.3, r: 3 }],
    floor: -29.65, storey: 2.8, base: -30.7, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-1101.74, 1156.71], [-1108.2, 1156.66], [-1108.13, 1145.97], [-1101.68, 1146.01]], top: -20.95 }
    ],
    roofs: [],
    outline: [[-1101.74, 1156.71], [-1108.2, 1156.66], [-1108.13, 1145.97], [-1101.68, 1146.01]],
    cornice: { out: 0.3, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-1101.74, 1156.71], [-1101.68, 1146.01]], s: 5.35, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A long low building of 1996 under a grey roof of a gentle pitch (eaves -25.4, ridge -24.0; batch 8 of 11/1741/999).
    // No photograph: white render, a row of garage doors and small windows are guessed.
    id: 'w127946874', name: 'the garages at Färbistrasse 1a',
    exclude: [{ x: -1098.6, z: 1152.4, r: 3 }],
    floor: -30.85, storey: 2.65, base: -31.9, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -28.2,
    parts: [
      { ring: [[-1101.73, 1155.16], [-1101.56, 1155.16], [-1101.61, 1159.57], [-1095.78, 1159.61], [-1095.69, 1145.4], [-1101.58, 1145.36], [-1101.6, 1147.32], [-1101.68, 1147.32]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1099.07, -24, 1160.09, -1099.07, -24, 1159.59, -1102.12, -24.67, 1160.07],
        [-1102.08, -24.66, 1156.7, -1102.12, -24.67, 1160.07, -1101.74, -24.59, 1156.71],
        [-1102.12, -24.67, 1160.07, -1099.07, -24, 1159.59, -1101.74, -24.59, 1156.71],
        [-1101.74, -24.59, 1156.71, -1099.07, -24, 1159.59, -1101.73, -24.59, 1155.16],
        [-1099.07, -24, 1159.59, -1098.98, -24, 1145.38, -1101.73, -24.59, 1155.16],
        [-1101.73, -24.59, 1155.16, -1098.98, -24, 1145.38, -1101.68, -24.59, 1147.32],
        [-1101.68, -24.59, 1147.32, -1098.98, -24, 1145.38, -1101.68, -24.59, 1146.01],
        [-1102.09, -24.68, 1146.01, -1101.68, -24.59, 1146.01, -1102.07, -24.68, 1144.86],
        [-1102.07, -24.68, 1144.86, -1101.68, -24.59, 1146.01, -1098.98, -24, 1144.88],
        [-1101.68, -24.59, 1146.01, -1098.98, -24, 1145.38, -1098.98, -24, 1144.88],
        [-1098.98, -24, 1144.88, -1098.98, -24, 1145.38, -1095.19, -25.42, 1144.9],
        [-1095.27, -25.42, 1157.91, -1095.19, -25.42, 1144.9, -1095.75, -25.24, 1157.9],
        [-1095.19, -25.42, 1144.9, -1098.98, -24, 1145.38, -1095.75, -25.24, 1157.9],
        [-1098.98, -24, 1145.38, -1099.07, -24, 1159.59, -1095.75, -25.24, 1157.9],
        [-1095.75, -25.24, 1157.9, -1099.07, -24, 1159.59, -1095.77, -25.24, 1160.11],
        [-1099.07, -24, 1159.59, -1099.07, -24, 1160.09, -1095.77, -25.24, 1160.11]
      ]
    }],
    outline: [[-1101.73, 1155.16], [-1101.56, 1155.16], [-1101.61, 1159.57], [-1095.78, 1159.61], [-1095.69, 1145.4], [-1101.58, 1145.36], [-1101.6, 1147.32], [-1101.68, 1147.32]],
    doors: [
      { on: [[-1095.78, 1159.61], [-1095.69, 1145.4]], s: 2.37, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true },
      { on: [[-1095.78, 1159.61], [-1095.69, 1145.4]], s: 7.11, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true },
      { on: [[-1095.78, 1159.61], [-1095.69, 1145.4]], s: 11.84, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true }
    ]
  },
  {
    // The house am Maiebächli (two storeys) on the Hofstrasse under a saddle roof with solar panels (eaves -18.5, ridge
    // -15.4; batch 3 of 11/1741/996, which also holds its lower wing to the south-east, OpenStreetMap's w1530508686: one
    // house here). Two Mapillary street views of 2015 from the Hofstrasse to its north-east (camera at -1041/1388, the
    // house at 222° where they look 201°: fairly sure) show a cream house with a dark timber gable under a dark roof; its
    // other sides are guessed.
    id: 'w127947083', name: 'the house am Maiebächli (Hofstrasse 16)',
    exclude: [{ x: -1075.8, z: 1416.7, r: 3 }],
    floor: -26.45, storey: 2.65, base: -27.5, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1530508686'],
    parts: [
      { ring: [[-1084.27, 1416.79], [-1080.53, 1407.55], [-1069.96, 1412.17], [-1072.43, 1418.28], [-1067.19, 1420.41], [-1069.37, 1425.81], [-1075.47, 1423.34], [-1074.44, 1420.81]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-1071.76, -15.44, 1416.63, -1082.45, -15.44, 1412.3, -1075.28, -17.11, 1420.21],
        [-1075.75, -17.56, 1421.35, -1075.37, -17.2, 1420.43, -1085.57, -17.54, 1417.34],
        [-1075.37, -17.2, 1420.43, -1075.28, -17.11, 1420.21, -1085.57, -17.54, 1417.34],
        [-1075.28, -17.11, 1420.21, -1082.45, -15.44, 1412.3, -1085.57, -17.54, 1417.34],
        [-1085.57, -17.54, 1417.34, -1082.45, -15.44, 1412.3, -1083.38, -15.44, 1411.92],
        [-1083.38, -15.44, 1411.92, -1082.45, -15.44, 1412.3, -1081.07, -17.39, 1406.23],
        [-1081.07, -17.39, 1406.23, -1082.45, -15.44, 1412.3, -1068.67, -17.27, 1411.65],
        [-1082.45, -15.44, 1412.3, -1071.76, -15.44, 1416.63, -1068.67, -17.27, 1411.65],
        [-1068.67, -17.27, 1411.65, -1071.76, -15.44, 1416.63, -1070.83, -15.44, 1417],
        [-1070.83, -15.44, 1417, -1071.76, -15.44, 1416.63, -1071.5, -16.08, 1418.66],
        [-1071.76, -15.44, 1416.63, -1075.28, -17.11, 1420.21, -1071.5, -16.08, 1418.66],
        [-1071.5, -16.08, 1418.66, -1075.28, -17.11, 1420.21, -1072.58, -17.11, 1421.3],
        [-1075.28, -17.11, 1420.21, -1075.37, -17.2, 1420.43, -1072.58, -17.11, 1421.3],
        [-1075.37, -17.2, 1420.43, -1075.75, -17.56, 1421.35, -1072.58, -17.11, 1421.3],
        [-1075.75, -17.56, 1421.35, -1076.77, -18.54, 1423.89, -1072.58, -17.11, 1421.3],
        [-1072.58, -17.11, 1421.3, -1068.26, -17.11, 1423.05, -1071.5, -17.93, 1418.66],
        [-1072.43, -17.93, 1418.28, -1071.5, -17.93, 1418.66, -1072.06, -18.22, 1417.36],
        [-1072.06, -18.22, 1417.36, -1071.5, -17.93, 1418.66, -1065.88, -18.22, 1419.85],
        [-1071.5, -17.93, 1418.66, -1068.26, -17.11, 1423.05, -1065.88, -18.22, 1419.85],
        [-1065.88, -18.22, 1419.85, -1068.26, -17.11, 1423.05, -1067.33, -17.11, 1423.42],
        [-1067.33, -17.11, 1423.42, -1068.26, -17.11, 1423.05, -1068.82, -18.54, 1427.11],
        [-1068.26, -17.11, 1423.05, -1072.58, -17.11, 1421.3, -1068.82, -18.54, 1427.11],
        [-1072.58, -17.11, 1421.3, -1076.77, -18.54, 1423.89, -1068.82, -18.54, 1427.11]
      ]
    }],
    steps: [
      [-1072.57, -17.11, 1421.3, -1071.5, -17.93, 1418.66, -1071.5, -16.08, 1418.66]
    ],
    outline: [[-1084.27, 1416.79], [-1080.53, 1407.55], [-1069.96, 1412.17], [-1072.43, 1418.28], [-1067.19, 1420.41], [-1069.37, 1425.81], [-1075.47, 1423.34], [-1074.44, 1420.81]],
    balconies: [
      { on: [[-1075.47, 1423.34], [-1069.37, 1425.81]], s0: 0.5, s1: 5, floors: [-23.8], depth: 1.2, rail: 'timber' },
      { on: [[-1075.47, 1423.34], [-1069.37, 1425.81]], s0: 0.5, s1: 6, floors: [-21.15], depth: 1.2, rail: 'timber' },
      { on: [[-1069.37, 1425.81], [-1067.19, 1420.41]], s0: 0.5, s1: 5.25, floors: [-21.15], depth: 1.2, rail: 'timber' },
      { on: [[-1072.43, 1418.28], [-1069.96, 1412.17]], s0: 0.5, s1: 6, floors: [-21.15], depth: 1.2, rail: 'timber' },
      { on: [[-1072.43, 1418.28], [-1069.96, 1412.17]], s0: 0.5, s1: 3.5, floors: [-18.5], depth: 1.2, rail: 'timber' },
      { on: [[-1084.27, 1416.79], [-1074.44, 1420.81]], s0: 0.5, s1: 6.25, floors: [-23.8], depth: 1.2, rail: 'timber' },
      { on: [[-1084.27, 1416.79], [-1074.44, 1420.81]], s0: 0.5, s1: 10, floors: [-21.15], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[-1072.43, 1418.28], [-1069.96, 1412.17]], s: 3.3, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1079.33, 1414.53, -14.54]]
  },
  {
    // A house of two storeys on the Hofstrasse under crossing saddle roofs (eaves -17.7, ridge -13.2; batch 6 of
    // 11/1742/997). Three Mapillary street views of 2015 from the Hofstrasse to its north-east (camera at -1020/1330, the
    // house at 221° where they look 202°: sure) show its north-east gable: cream render, dark brown shutters, dark eaves,
    // a broad dark roof. Its south and west sides are guessed.
    id: 'w127946871', name: 'the house at Hofstrasse 12',
    exclude: [{ x: -1048, z: 1362.8, r: 3 }],
    floor: -24.74, storey: 2.74, base: -25.79, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-1055.56, 1364.52], [-1051.98, 1356.37], [-1050.64, 1356.96], [-1050.59, 1356.84], [-1048.08, 1357.94], [-1047.3, 1356.18], [-1040.51, 1359.16], [-1043.29, 1365.49], [-1045.32, 1364.59], [-1047.43, 1369.4], [-1053.59, 1366.7], [-1053.09, 1365.56]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-1053.89, -13.17, 1360.72, -1045.68, -14.53, 1361.46, -1047.76, -16.1, 1357.23],
        [-1045.68, -14.53, 1361.46, -1044, -14.53, 1357.63, -1047.76, -16.1, 1357.23],
        [-1050.64, -17.3, 1356.96, -1050.59, -17.3, 1356.84, -1051.56, -17.73, 1356.56],
        [-1051.56, -17.73, 1356.56, -1050.59, -17.3, 1356.84, -1051.1, -17.73, 1355.52],
        [-1051.1, -17.73, 1355.52, -1050.59, -17.3, 1356.84, -1048.59, -16.54, 1356.63],
        [-1050.59, -17.3, 1356.84, -1048.08, -16.1, 1357.94, -1048.59, -16.54, 1356.63],
        [-1048.08, -16.1, 1357.94, -1047.76, -16.1, 1357.23, -1048.59, -16.54, 1356.63],
        [-1048.59, -16.54, 1356.63, -1047.76, -16.1, 1357.23, -1047.82, -16.54, 1354.86],
        [-1047.82, -16.54, 1354.86, -1047.76, -16.1, 1357.23, -1043.6, -14.53, 1356.72],
        [-1047.76, -16.1, 1357.23, -1044, -14.53, 1357.63, -1043.6, -14.53, 1356.72],
        [-1045.32, -15.21, 1364.59, -1045.72, -15.21, 1365.51, -1044.4, -15.64, 1365],
        [-1045.72, -15.21, 1365.51, -1042.78, -16.6, 1366.8, -1044.4, -15.64, 1365],
        [-1044.4, -15.64, 1365, -1042.78, -16.6, 1366.8, -1042.44, -15.64, 1360.53],
        [-1042.78, -16.6, 1366.8, -1039.19, -16.6, 1358.65, -1042.44, -15.64, 1360.53],
        [-1039.19, -16.6, 1358.65, -1043.6, -14.53, 1356.72, -1042.44, -15.64, 1360.53],
        [-1043.6, -14.53, 1356.72, -1044, -14.53, 1357.63, -1042.44, -15.64, 1360.53],
        [-1044, -14.53, 1357.63, -1045.68, -14.53, 1361.46, -1042.44, -15.64, 1360.53],
        [-1042.44, -15.64, 1360.53, -1045.68, -14.53, 1361.46, -1044.36, -13.17, 1364.9],
        [-1045.68, -14.53, 1361.46, -1053.89, -13.17, 1360.72, -1044.36, -13.17, 1364.9],
        [-1044.36, -13.17, 1364.9, -1053.89, -13.17, 1360.72, -1044.4, -13.22, 1365],
        [-1054.9, -15.88, 1367.21, -1046.92, -15.88, 1370.72, -1054.41, -15.36, 1366.09],
        [-1046.92, -15.88, 1370.72, -1044.4, -13.22, 1365, -1054.41, -15.36, 1366.09],
        [-1056.89, -15.38, 1365.05, -1054.41, -15.36, 1366.09, -1054.8, -13.17, 1360.31],
        [-1054.41, -15.36, 1366.09, -1044.4, -13.22, 1365, -1054.8, -13.17, 1360.31],
        [-1054.8, -13.17, 1360.31, -1053.89, -13.17, 1360.72, -1052.49, -16.14, 1355.06],
        [-1053.89, -13.17, 1360.72, -1047.76, -16.1, 1357.23, -1052.49, -16.14, 1355.06],
        [-1047.76, -16.1, 1357.23, -1047.73, -16.14, 1357.15, -1052.49, -16.14, 1355.06]
      ]
    }],
    steps: [
      [-1044.4, -13.22, 1365, -1053.89, -13.17, 1360.72, -1054.8, -13.17, 1360.31],
      [-1042.44, -15.64, 1360.53, -1044.36, -13.17, 1364.91, -1044.4, -15.64, 1365]
    ],
    outline: [[-1055.56, 1364.52], [-1051.98, 1356.37], [-1050.64, 1356.96], [-1050.59, 1356.84], [-1048.08, 1357.94], [-1047.3, 1356.18], [-1040.51, 1359.16], [-1043.29, 1365.49], [-1045.32, 1364.59], [-1047.43, 1369.4], [-1053.59, 1366.7], [-1053.09, 1365.56]],
    balconies: [
      { on: [[-1053.59, 1366.7], [-1047.43, 1369.4]], s0: 0.5, s1: 6, floors: [-22, -19.26], depth: 1.2, rail: 'timber' },
      { on: [[-1047.43, 1369.4], [-1045.32, 1364.59]], s0: 0.5, s1: 4.75, floors: [-22, -19.26], depth: 1.2, rail: 'timber' },
      { on: [[-1043.29, 1365.49], [-1040.51, 1359.16]], s0: 0.5, s1: 6.25, floors: [-22, -19.26], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[-1047.43, 1369.4], [-1045.32, 1364.59]], s: 2.63, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1047.65, 1362.47, -12.27]]
  },
  {
    // A house of one storey and an attic at the end of the Hofstrasse under a broad saddle roof (eaves -16.0, ridge -12.5;
    // batch 11 of 11/1742/996). Mapillary street views of 2015 from the Hofstrasse to its north (camera at -1041/1388, the
    // house at 177° where they look 201°: fairly sure) show a low white house under a broad roof with dark shutters; its
    // south side is guessed.
    id: 'w127946959', name: 'the house at Hofstrasse 29',
    exclude: [{ x: -1039.1, z: 1421.2, r: 3 }],
    floor: -24.29, storey: 2.81, base: -25.34, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-1034.28, 1426.7], [-1032.47, 1418.23], [-1043.99, 1415.77], [-1045.8, 1424.24]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-1044.76, -16.01, 1414.59, -1038.23, -12.49, 1417, -1038.02, -12.49, 1416.02],
        [-1038.02, -12.49, 1416.02, -1038.23, -12.49, 1417, -1031.28, -16.01, 1417.46],
        [-1038.23, -12.49, 1417, -1040.04, -12.49, 1425.47, -1031.28, -16.01, 1417.46],
        [-1031.28, -16.01, 1417.46, -1040.04, -12.49, 1425.47, -1033.51, -16.01, 1427.89],
        [-1033.51, -16.01, 1427.89, -1040.04, -12.49, 1425.47, -1040.25, -12.49, 1426.45],
        [-1040.25, -12.49, 1426.45, -1040.04, -12.49, 1425.47, -1046.99, -16.01, 1425.01],
        [-1040.04, -12.49, 1425.47, -1038.23, -12.49, 1417, -1046.99, -16.01, 1425.01],
        [-1038.23, -12.49, 1417, -1044.76, -16.01, 1414.59, -1046.99, -16.01, 1425.01]
      ]
    }],
    outline: [[-1034.28, 1426.7], [-1032.47, 1418.23], [-1043.99, 1415.77], [-1045.8, 1424.24]],
    balconies: [
      { on: [[-1034.28, 1426.7], [-1032.47, 1418.23]], s0: 0.5, s1: 8, floors: [-18.67], depth: 1.2, rail: 'timber' },
      { on: [[-1045.8, 1424.24], [-1034.28, 1426.7]], s0: 0.5, s1: 11.25, floors: [-21.48, -18.67], depth: 1.2, rail: 'timber' },
      { on: [[-1045.8, 1424.24], [-1034.28, 1426.7]], s0: 4.25, s1: 7.5, floors: [-15.86], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[-1032.47, 1418.23], [-1043.99, 1415.77]], s: 5.89, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1039.68, 1419.48, -11.59]]
  },
  {
    // A house of 1971 (two storeys) on the Hofstrasse under two saddle roofs a step apart (batches 1 and 0 of
    // 11/1742/996). Mapillary street views of 2015 from the Hofstrasse to its north (camera at -1030/1361, the house at
    // 178° where they look 199°: fairly sure) show a cream house with dark brown shutters and dark eaves; its south side
    // is guessed.
    id: 'w127947057', name: 'the house at Hofstrasse 27',
    exclude: [{ x: -1033.5, z: 1392.6, r: 3 }, { x: -1026.9, z: 1392.9, r: 3 }],
    floor: -23.55, storey: 2.71, base: -24.6, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-1030.24, 1389.41], [-1034.41, 1388.63], [-1035.84, 1396.27], [-1031.67, 1397.05]], roof: 0 },
      { ring: [[-1031.67, 1397.05], [-1024.04, 1398.47], [-1022.25, 1388.85], [-1029.87, 1387.43]], roof: 1 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-1036.22, -13.59, 1392.83, -1035.23, -13.59, 1393.02, -1035.21, -15.64, 1387.46],
        [-1030.06, -15.64, 1388.43, -1035.21, -15.64, 1387.46, -1030.24, -15.27, 1389.41],
        [-1035.21, -15.64, 1387.46, -1035.23, -13.59, 1393.02, -1030.24, -15.27, 1389.41],
        [-1035.23, -13.59, 1393.02, -1032.04, -13.58, 1393.61, -1030.24, -15.27, 1389.41],
        [-1030.24, -15.27, 1389.41, -1032.04, -13.58, 1393.61, -1031.06, -13.58, 1393.8],
        [-1031.06, -13.58, 1393.8, -1032.04, -13.58, 1393.61, -1031.67, -15.21, 1397.05],
        [-1031.67, -15.21, 1397.05, -1032.04, -13.58, 1393.61, -1032.65, -15.21, 1396.86],
        [-1032.04, -13.58, 1393.61, -1035.23, -13.59, 1393.02, -1032.65, -15.21, 1396.86],
        [-1032.84, -15.71, 1397.85, -1032.65, -15.21, 1396.86, -1037.01, -15.71, 1397.07],
        [-1032.65, -15.21, 1396.86, -1035.23, -13.59, 1393.02, -1037.01, -15.71, 1397.07],
        [-1035.23, -13.59, 1393.02, -1036.22, -13.59, 1392.83, -1037.01, -15.71, 1397.07]
      ]
    }, {
      skin: 'brown',
      tris: [
        [-1031.67, -15.07, 1397.05, -1023.15, -12.7, 1393.73, -1031.06, -13.45, 1393.8],
        [-1023.15, -12.7, 1393.73, -1030.78, -12.7, 1392.31, -1031.06, -13.45, 1393.8],
        [-1032.04, -13.45, 1393.61, -1031.06, -13.45, 1393.8, -1031.77, -12.7, 1392.12],
        [-1031.06, -13.45, 1393.8, -1030.78, -12.7, 1392.31, -1031.77, -12.7, 1392.12],
        [-1031.77, -12.7, 1392.12, -1030.78, -12.7, 1392.31, -1030.67, -15.33, 1386.26],
        [-1030.67, -15.33, 1386.26, -1030.78, -12.7, 1392.31, -1021.08, -15.33, 1388.06],
        [-1030.78, -12.7, 1392.31, -1023.15, -12.7, 1393.73, -1021.08, -15.33, 1388.06],
        [-1021.08, -15.33, 1388.06, -1023.15, -12.7, 1393.73, -1022.17, -12.7, 1393.92],
        [-1022.17, -12.7, 1393.92, -1023.15, -12.7, 1393.73, -1023.24, -15.57, 1399.64],
        [-1023.15, -12.7, 1393.73, -1031.67, -15.07, 1397.05, -1023.24, -15.57, 1399.64],
        [-1023.24, -15.57, 1399.64, -1031.67, -15.07, 1397.05, -1032.84, -15.57, 1397.85],
        [-1032.84, -15.57, 1397.85, -1031.67, -15.07, 1397.05, -1032.65, -15.07, 1396.86]
      ]
    }],
    outline: [[-1024.04, 1398.47], [-1022.25, 1388.85], [-1029.87, 1387.43], [-1030.24, 1389.41], [-1034.41, 1388.63], [-1035.84, 1396.27]],
    balconies: [
      { on: [[-1035.84, 1396.27], [-1031.67, 1397.05]], s0: 0.5, s1: 3.5, floors: [-20.84, -18.13], depth: 1.2, rail: 'timber' },
      { on: [[-1031.67, 1397.05], [-1024.04, 1398.47]], s0: 0.5, s1: 7.25, floors: [-20.84, -18.13], depth: 1.2, rail: 'timber' },
      { on: [[-1024.04, 1398.47], [-1022.25, 1388.85]], s0: 0.5, s1: 3.25, floors: [-20.84], depth: 1.2, rail: 'timber' },
      { on: [[-1024.04, 1398.47], [-1022.25, 1388.85]], s0: 0.5, s1: 9.25, floors: [-18.13], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[-1034.41, 1388.63], [-1035.84, 1396.27]], s: 3.89, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1028.58, 1393.63, -11.8]]
  },
  {
    // A house of 1979 (two storeys) on the Hofstrasse under a saddle roof (eaves -15.1, ridge -12.2; batch 7 of
    // 11/1742/997). Mapillary street views of 2015 from the Hofstrasse to its north (camera at -1020/1330, the house at
    // 179° where they look 202°: fairly sure) show a gable of broken white render with dark shutters; its south side is
    // guessed.
    id: 'w127946967', name: 'the house at Hofstrasse 25a',
    exclude: [{ x: -1019.6, z: 1369.1, r: 3 }],
    floor: -23.21, storey: 2.72, base: -24.26, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-1012.32, 1365.57], [-1023.19, 1361.82], [-1026.91, 1372.64], [-1016.04, 1376.39]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-1028.19, -14.55, 1373.26, -1025.06, -12.16, 1367.25, -1026, -12.16, 1366.92],
        [-1026, -12.16, 1366.92, -1025.06, -12.16, 1367.25, -1023.81, -15.12, 1360.55],
        [-1025.06, -12.16, 1367.25, -1014.18, -12.16, 1370.99, -1023.81, -15.12, 1360.55],
        [-1023.81, -15.12, 1360.55, -1014.18, -12.16, 1370.99, -1011.05, -15.12, 1364.95],
        [-1011.05, -15.12, 1364.95, -1014.18, -12.16, 1370.99, -1013.24, -12.16, 1371.32],
        [-1013.24, -12.16, 1371.32, -1014.18, -12.16, 1370.99, -1015.42, -14.55, 1377.66],
        [-1014.18, -12.16, 1370.99, -1025.06, -12.16, 1367.25, -1015.42, -14.55, 1377.66],
        [-1025.06, -12.16, 1367.25, -1028.19, -14.55, 1373.26, -1015.42, -14.55, 1377.66]
      ]
    }],
    outline: [[-1012.32, 1365.57], [-1023.19, 1361.82], [-1026.91, 1372.64], [-1016.04, 1376.39]],
    balconies: [
      { on: [[-1026.91, 1372.64], [-1016.04, 1376.39]], s0: 0.5, s1: 10.75, floors: [-20.49, -17.77], depth: 1.2, rail: 'timber' },
      { on: [[-1016.04, 1376.39], [-1012.32, 1365.57]], s0: 0.5, s1: 10.75, floors: [-17.77], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[-1023.19, 1361.82], [-1026.91, 1372.64]], s: 5.72, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1021.83, 1369.31, -11.26]]
  },
  {
    // A house of two storeys on the Hofstrasse under a saddle roof (eaves -15.8, ridge -12.9; batch 14 of 11/1742/997,
    // which also holds the small annex OpenStreetMap draws as w1530508688: taken in). Mapillary street views of 2015 from
    // the Hofstrasse to its north (camera at -1012/1304, the house at 178° where they look 197°: fairly sure) show a white
    // house with a timber gable over a garage of larch; its south side is guessed.
    id: 'w127947027', name: 'the house at Hofstrasse 25',
    exclude: [{ x: -1010.9, z: 1344.1, r: 3 }],
    floor: -22.79, storey: 3.3, base: -23.84, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1530508688'],
    timber: { from: -19.49, colour: C.larch },
    parts: [
      { ring: [[-1004.08, 1338.91], [-1008.66, 1337.37], [-1010.19, 1341.9], [-1015.36, 1340.15], [-1017.85, 1347.52], [-1008.1, 1350.81]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-1019.12, -14.64, 1348.15, -1016.48, -12.89, 1343.47, -1017.43, -12.89, 1343.15],
        [-1017.43, -12.89, 1343.15, -1016.48, -12.89, 1343.47, -1015.99, -14.28, 1338.88],
        [-1015.99, -14.28, 1338.88, -1016.48, -12.89, 1343.47, -1010.82, -14.28, 1340.63],
        [-1016.48, -12.89, 1343.47, -1006.73, -12.89, 1346.76, -1010.82, -14.28, 1340.63],
        [-1009.29, -15.76, 1336.1, -1010.82, -14.28, 1340.63, -1002.81, -15.76, 1338.28],
        [-1010.82, -14.28, 1340.63, -1006.73, -12.89, 1346.76, -1002.81, -15.76, 1338.28],
        [-1002.81, -15.76, 1338.28, -1006.73, -12.89, 1346.76, -1005.78, -12.89, 1347.08],
        [-1005.78, -12.89, 1347.08, -1006.73, -12.89, 1346.76, -1007.47, -14.64, 1352.08],
        [-1006.73, -12.89, 1346.76, -1016.48, -12.89, 1343.47, -1007.47, -14.64, 1352.08],
        [-1016.48, -12.89, 1343.47, -1019.12, -14.64, 1348.15, -1007.47, -14.64, 1352.08]
      ]
    }],
    outline: [[-1004.08, 1338.91], [-1008.66, 1337.37], [-1010.19, 1341.9], [-1015.36, 1340.15], [-1017.85, 1347.52], [-1008.1, 1350.81]],
    balconies: [
      { on: [[-1017.85, 1347.52], [-1008.1, 1350.81]], s0: 0.5, s1: 9.75, floors: [-19.49], depth: 1.2, rail: 'timber' },
      { on: [[-1008.1, 1350.81], [-1004.08, 1338.91]], s0: 8, s1: 12, floors: [-19.49], depth: 1.2, rail: 'timber' },
      { on: [[-1008.1, 1350.81], [-1004.08, 1338.91]], s0: 1.75, s1: 6.75, floors: [-16.19], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[-1015.36, 1340.15], [-1017.85, 1347.52]], s: 3.89, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1013.64, 1345.38, -11.99]]
  },
  {
    // A house of two storeys on the Obere Hofstrasse under a saddle roof (eaves -13.9, ridge -10.2; batch 5 of
    // 11/1742/996). No photograph (the web search found other houses only): cream render, brown shutters, dark logs in its
    // gable and a timber balcony are guessed.
    id: 'w127947037', name: 'the house at Obere Hofstrasse 10',
    exclude: [{ x: -1003.4, z: 1398.3, r: 3 }],
    floor: -20.24, storey: 3.23, base: -21.29, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -17.01, colour: C.logs },
    parts: [
      { ring: [[-997.07, 1396.03], [-1001.76, 1394.69], [-1001.44, 1393.44], [-1007.15, 1391.99], [-1009.72, 1402.12], [-999.28, 1404.76]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-996.16, -13.01, 1395.51, -998.08, -10.19, 1400.01, -997.35, -10.19, 1400.19],
        [-997.35, -10.19, 1400.19, -998.08, -10.19, 1400.01, -998.74, -13.41, 1405.68],
        [-998.08, -10.19, 1400.01, -1008.52, -10.19, 1397.36, -998.74, -13.41, 1405.68],
        [-998.74, -13.41, 1405.68, -1008.52, -10.19, 1397.36, -1010.63, -13.41, 1402.66],
        [-1010.63, -13.41, 1402.66, -1008.52, -10.19, 1397.36, -1009.24, -10.19, 1397.18],
        [-1009.24, -10.19, 1397.18, -1008.52, -10.19, 1397.36, -1007.7, -13.86, 1391.08],
        [-1000.53, -13.86, 1392.89, -1007.7, -13.86, 1391.08, -1000.86, -13.09, 1394.17],
        [-1007.7, -13.86, 1391.08, -1008.52, -10.19, 1397.36, -1000.86, -13.09, 1394.17],
        [-1008.52, -10.19, 1397.36, -998.08, -10.19, 1400.01, -1000.86, -13.09, 1394.17],
        [-998.08, -10.19, 1400.01, -996.16, -13.01, 1395.51, -1000.86, -13.09, 1394.17]
      ]
    }],
    outline: [[-997.07, 1396.03], [-1001.76, 1394.69], [-1001.44, 1393.44], [-1007.15, 1391.99], [-1009.72, 1402.12], [-999.28, 1404.76]],
    balconies: [
      { on: [[-1009.72, 1402.12], [-999.28, 1404.76]], s0: 0.5, s1: 10.25, floors: [-17.01], depth: 1.2, rail: 'timber' },
      { on: [[-999.28, 1404.76], [-997.07, 1396.03]], s0: 0.5, s1: 8.5, floors: [-17.01], depth: 1.2, rail: 'timber' },
      { on: [[-999.28, 1404.76], [-997.07, 1396.03]], s0: 3, s1: 6.75, floors: [-13.78], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[-999.28, 1404.76], [-997.07, 1396.03]], s: 4.5, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1001.29, 1398.26, -9.29]]
  },
  {
    // A house of two storeys on the Obere Hofstrasse under a saddle roof (eaves -11.2, ridge -8.3; batch 10 of
    // 11/1742/997). No photograph (the web search found other houses only): white render, green shutters and a timber
    // balcony are guessed.
    id: 'w127946957', name: 'the house at Obere Hofstrasse 8',
    exclude: [{ x: -995.3, z: 1374.7, r: 3 }],
    floor: -19.85, storey: 2.93, base: -20.9, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-1000.24, 1368.42], [-1002.75, 1377.78], [-990.44, 1381.07], [-987.94, 1371.72]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1001.55, -8.28, 1373.29, -989.24, -8.28, 1376.59, -986.71, -11.17, 1371.01],
        [-986.71, -11.17, 1371.01, -989.24, -8.28, 1376.59, -988.27, -8.28, 1376.85],
        [-988.27, -8.28, 1376.85, -989.24, -8.28, 1376.59, -989.73, -11.18, 1382.3],
        [-989.24, -8.28, 1376.59, -1001.55, -8.28, 1373.29, -989.73, -11.18, 1382.3],
        [-989.73, -11.18, 1382.3, -1001.55, -8.28, 1373.29, -1003.97, -11.18, 1378.49],
        [-1003.97, -11.18, 1378.49, -1001.55, -8.28, 1373.29, -1002.51, -8.28, 1373.03],
        [-1002.51, -8.28, 1373.03, -1001.55, -8.28, 1373.29, -1000.95, -11.17, 1367.2],
        [-1001.55, -8.28, 1373.29, -986.71, -11.17, 1371.01, -1000.95, -11.17, 1367.2]
      ]
    }],
    outline: [[-1000.24, 1368.42], [-1002.75, 1377.78], [-990.44, 1381.07], [-987.94, 1371.72]],
    balconies: [
      { on: [[-1002.75, 1377.78], [-990.44, 1381.07]], s0: 0.5, s1: 12, floors: [-16.92, -13.99], depth: 1.2, rail: 'timber' },
      { on: [[-990.44, 1381.07], [-987.94, 1371.72]], s0: 0.5, s1: 9, floors: [-13.99], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[-990.44, 1381.07], [-987.94, 1371.72]], s: 4.84, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-993.02, 1374.64, -7.38]]
  },
  {
    // The lower annex of Obere Hofstrasse 13 against its west under a saddle roof (eaves -13.8, ridge -12.4; batch 7 of
    // 11/1742/996). No photograph (the web search found other houses only): white render, brown shutters and a garage door
    // are guessed.
    id: 'w1530508691', name: 'the annex at Obere Hofstrasse 13',
    exclude: [{ x: -993.5, z: 1434, r: 3 }],
    floor: -18.93, storey: 2.65, base: -19.98, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-989.5, 1431.55], [-995.47, 1430.3], [-996.73, 1436.31], [-990.01, 1437.73], [-989.89, 1437.16]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-995.87, -12.58, 1432.21, -990.38, -13.31, 1431.37, -996.24, -13.81, 1429.11],
        [-996.24, -13.81, 1429.11, -990.38, -13.31, 1431.37, -989.32, -13.71, 1430.57],
        [-989.32, -13.71, 1430.57, -990.38, -13.31, 1431.37, -989.45, -13.44, 1431.23],
        [-989.45, -13.44, 1431.23, -990.38, -13.31, 1431.37, -989.5, -13.31, 1431.55],
        [-989.5, -13.31, 1431.55, -990.38, -13.31, 1431.37, -989.92, -12.44, 1433.84],
        [-990.38, -13.31, 1431.37, -995.87, -12.58, 1432.21, -989.92, -12.44, 1433.84],
        [-995.87, -12.58, 1432.21, -995.95, -12.44, 1432.57, -989.92, -12.44, 1433.84],
        [-995.95, -12.44, 1432.57, -996.06, -12.58, 1433.11, -989.92, -12.44, 1433.84],
        [-989.92, -12.44, 1433.84, -996.06, -12.58, 1433.11, -990.51, -13.28, 1437.05],
        [-996.06, -12.58, 1433.11, -990.84, -13.43, 1437.55, -990.51, -13.28, 1437.05],
        [-990.51, -13.28, 1437.05, -990.84, -13.43, 1437.55, -989.89, -13.28, 1437.16],
        [-988.91, -13.27, 1437.34, -989.89, -13.28, 1437.16, -989.24, -13.69, 1438.91],
        [-989.89, -13.28, 1437.16, -990.84, -13.43, 1437.55, -989.24, -13.69, 1438.91],
        [-989.24, -13.69, 1438.91, -990.84, -13.43, 1437.55, -997.92, -13.81, 1437.09],
        [-990.84, -13.43, 1437.55, -996.06, -12.58, 1433.11, -997.92, -13.81, 1437.09],
        [-997.92, -13.81, 1437.09, -996.06, -12.58, 1433.11, -996.93, -12.44, 1432.37],
        [-996.06, -12.58, 1433.11, -995.95, -12.44, 1432.57, -996.93, -12.44, 1432.37],
        [-995.95, -12.44, 1432.57, -995.87, -12.58, 1432.21, -996.93, -12.44, 1432.37],
        [-995.87, -12.58, 1432.21, -996.24, -13.81, 1429.11, -996.93, -12.44, 1432.37]
      ]
    }],
    outline: [[-989.5, 1431.55], [-995.47, 1430.3], [-996.73, 1436.31], [-990.01, 1437.73], [-989.89, 1437.16]],
    doors: [
      { on: [[-989.5, 1431.55], [-995.47, 1430.3]], s: 3.05, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true }
    ]
  },
  {
    // A house of three storeys on the Obere Hofstrasse under a saddle roof (eaves -10.2, ridge -7.6; batch 3 of
    // 11/1742/996). No photograph (the web search found other houses only): white render, brown shutters, a top storey of
    // larch and timber balconies are guessed.
    id: 'w127947043', name: 'the house at Obere Hofstrasse 13',
    exclude: [{ x: -984.5, z: 1433.2, r: 3 }],
    floor: -18.98, storey: 2.97, base: -20.03, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -13.04, colour: C.larch },
    parts: [
      { ring: [[-980.35, 1438.91], [-978.62, 1429.47], [-988.78, 1427.61], [-990.51, 1437.05]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-990.64, -7.6, 1432.2, -989.66, -7.6, 1432.38, -989.59, -10.13, 1426.45],
        [-989.59, -10.13, 1426.45, -989.66, -7.6, 1432.38, -977.45, -10.13, 1428.67],
        [-989.66, -7.6, 1432.38, -979.49, -7.6, 1434.24, -977.45, -10.13, 1428.67],
        [-977.45, -10.13, 1428.67, -979.49, -7.6, 1434.24, -978.51, -7.6, 1434.42],
        [-978.51, -7.6, 1434.42, -979.49, -7.6, 1434.24, -979.54, -10.15, 1440.07],
        [-979.49, -7.6, 1434.24, -989.66, -7.6, 1432.38, -979.54, -10.15, 1440.07],
        [-979.54, -10.15, 1440.07, -989.66, -7.6, 1432.38, -991.68, -10.15, 1437.85],
        [-989.66, -7.6, 1432.38, -990.64, -7.6, 1432.2, -991.68, -10.15, 1437.85]
      ]
    }],
    outline: [[-980.35, 1438.91], [-978.62, 1429.47], [-988.78, 1427.61], [-990.51, 1437.05]],
    balconies: [
      { on: [[-980.35, 1438.91], [-978.62, 1429.47]], s0: 0.5, s1: 9, floors: [-16.01, -13.04], depth: 1.2, rail: 'timber' },
      { on: [[-990.51, 1437.05], [-980.35, 1438.91]], s0: 0.5, s1: 9.75, floors: [-16.01, -13.04], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[-978.62, 1429.47], [-988.78, 1427.61]], s: 5.16, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-986.56, 1433.86, -6.7]]
  },
  {
    // The house Romantica (three storeys) on the Hofstrasse under a saddle roof (eaves -13.7, ridge -11.3; batch 0 of
    // 11/1742/998). The web search for its name found a hotel elsewhere: pale pink render, white shutters and carved
    // balconies are guessed.
    id: 'w127946988', name: 'Romantica (Hofstrasse 19a)',
    exclude: [{ x: -985.8, z: 1270.3, r: 3 }],
    floor: -22.03, storey: 2.77, base: -23.08, colour: C.palePink, shutters: SHUTTERS.white, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-979.23, 1267.2], [-989.23, 1263.83], [-992.48, 1273.46], [-982.48, 1276.83]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-980, -11.35, 1272.6, -980.94, -11.35, 1272.28, -981.85, -13.74, 1278.1],
        [-980.94, -11.35, 1272.28, -990.94, -11.35, 1268.91, -981.85, -13.74, 1278.1],
        [-981.85, -13.74, 1278.1, -990.94, -11.35, 1268.91, -993.75, -13.74, 1274.08],
        [-993.75, -13.74, 1274.08, -990.94, -11.35, 1268.91, -991.89, -11.35, 1268.59],
        [-991.89, -11.35, 1268.59, -990.94, -11.35, 1268.91, -989.86, -13.74, 1262.56],
        [-989.86, -13.74, 1262.56, -990.94, -11.35, 1268.91, -977.97, -13.74, 1266.58],
        [-990.94, -11.35, 1268.91, -980.94, -11.35, 1272.28, -977.97, -13.74, 1266.58],
        [-980.94, -11.35, 1272.28, -980, -11.35, 1272.6, -977.97, -13.74, 1266.58]
      ]
    }],
    outline: [[-979.23, 1267.2], [-989.23, 1263.83], [-992.48, 1273.46], [-982.48, 1276.83]],
    balconies: [
      { on: [[-992.48, 1273.46], [-982.48, 1276.83]], s0: 0.5, s1: 9.5, floors: [-19.26], depth: 1.2, rail: 'carved' },
      { on: [[-992.48, 1273.46], [-982.48, 1276.83]], s0: 0.5, s1: 10, floors: [-16.49], depth: 1.2, rail: 'carved' },
      { on: [[-982.48, 1276.83], [-979.23, 1267.2]], s0: 0.5, s1: 9.5, floors: [-16.49], depth: 1.2, rail: 'carved' }
    ],
    doors: [
      { on: [[-979.23, 1267.2], [-989.23, 1263.83]], s: 5.28, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-983.87, 1270.34, -10.45]]
  },
  {
    // A small flat-roofed house of flats of 1966 (two storeys) on the Obere Hofstrasse (top -12.02; batch 2 of
    // 11/1742/996; grey and flat in the aerial photograph). No photograph (the web search found other houses only): beige
    // render, brown shutters, a dark eaves slab and balconies of brown boards on white slabs are guessed.
    id: 'w1530508690', name: 'the flats at Obere Hofstrasse 11',
    exclude: [{ x: -983.1, z: 1413.2, r: 3 }],
    floor: -18.35, storey: 3.02, base: -19.4, colour: C.beige, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-981.3, 1408.57], [-985.81, 1407.49], [-988.06, 1416.96], [-980.04, 1418.87], [-978.1, 1410.73], [-981.61, 1409.9]], top: -12.02 }
    ],
    roofs: [],
    outline: [[-981.3, 1408.57], [-985.81, 1407.49], [-988.06, 1416.96], [-980.04, 1418.87], [-978.1, 1410.73], [-981.61, 1409.9]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[-988.06, 1416.96], [-980.04, 1418.87]], s0: 0.5, s1: 7.5, floors: [-15.33], depth: 1.3, rail: 'timberWhite' },
      { on: [[-980.04, 1418.87], [-978.1, 1410.73]], s0: 0.5, s1: 7.75, floors: [-15.33], depth: 1.3, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[-985.81, 1407.49], [-988.06, 1416.96]], s: 4.87, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house of 2007 on the Obere Hofstrasse under a grey saddle roof (eaves -11.7, ridge -8.1; batch 2 of 11/1742/997,
    // which also holds the annex OpenStreetMap draws as w1530508689: taken in) with a flat-roofed garage on its south
    // whose roof is a pale terrace in the aerial photograph (-12.61; batch 17, which OpenStreetMap leaves out). No
    // photograph (the web search found other houses only): white render, a top storey of fresh larch, glass balconies and
    // a glass railing round the terrace are guessed.
    id: 'w127947059', name: 'the house at Obere Hofstrasse 6',
    exclude: [{ x: -984.5, z: 1360.9, r: 3 }, { x: -984.9, z: 1351.5, r: 3 }],
    floor: -19.16, storey: 2.65, base: -20.21, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    also: ['w1530508689'],
    timber: { from: -13.86, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-982.88, 1365.45], [-988.44, 1363.72], [-986.17, 1356.4], [-980.61, 1358.13]], top: -12.61, railing: [0.2, 0.25, 0.27] },
      { ring: [[-979.28, 1358.54], [-976.78, 1350.48], [-978.15, 1350.1], [-976.88, 1346], [-982.45, 1344.27], [-983.69, 1348.27], [-990.49, 1346.16], [-993.01, 1354.28]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-976.15, -9.95, 1350.14, -978.02, -8.05, 1354.47, -977.54, -8.05, 1354.62],
        [-977.54, -8.05, 1354.62, -978.02, -8.05, 1354.47, -978.95, -10.74, 1359.17],
        [-978.95, -10.74, 1359.17, -978.02, -8.05, 1354.47, -993.63, -10.74, 1354.61],
        [-978.02, -8.05, 1354.47, -991.74, -8.05, 1350.21, -993.63, -10.74, 1354.61],
        [-993.63, -10.74, 1354.61, -991.74, -8.05, 1350.21, -992.22, -8.05, 1350.06],
        [-992.22, -8.05, 1350.06, -991.74, -8.05, 1350.21, -990.82, -9.97, 1345.53],
        [-990.82, -9.97, 1345.53, -991.74, -8.05, 1350.21, -984.02, -9.97, 1347.64],
        [-991.74, -8.05, 1350.21, -978.02, -8.05, 1354.47, -984.02, -9.97, 1347.64],
        [-982.78, -11.67, 1343.64, -984.02, -9.97, 1347.64, -976.25, -11.67, 1345.67],
        [-976.25, -11.67, 1345.67, -984.02, -9.97, 1347.64, -977.52, -9.93, 1349.76],
        [-984.02, -9.97, 1347.64, -978.02, -8.05, 1354.47, -977.52, -9.93, 1349.76],
        [-978.02, -8.05, 1354.47, -976.15, -9.95, 1350.14, -977.52, -9.93, 1349.76]
      ]
    }],
    outline: [[-979.28, 1358.54], [-976.78, 1350.48], [-978.15, 1350.1], [-976.88, 1346], [-982.45, 1344.27], [-983.69, 1348.27], [-990.49, 1346.16], [-993.01, 1354.28], [-986.17, 1356.4], [-988.44, 1363.72], [-982.88, 1365.45], [-980.61, 1358.13]],
    balconies: [
      { on: [[-988.44, 1363.72], [-982.88, 1365.45]], s0: 0.5, s1: 5.25, floors: [-16.51], depth: 1.4, rail: 'glass' },
      { on: [[-979.28, 1358.54], [-976.78, 1350.48]], s0: 0.5, s1: 7.75, floors: [-13.86], depth: 1.4, rail: 'glass' },
      { on: [[-979.28, 1358.54], [-976.78, 1350.48]], s0: 3.25, s1: 5.75, floors: [-11.21], depth: 1.4, rail: 'glass' },
      { on: [[-978.15, 1350.1], [-976.88, 1346]], s0: 0.5, s1: 3.75, floors: [-13.86], depth: 1.4, rail: 'glass' }
    ],
    doors: [
      { on: [[-979.28, 1358.54], [-976.78, 1350.48]], s: 4.22, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ],
    chimneys: [[-982.41, 1352.16, -7.15]]
  },
  {
    // The chalet Gämpi (two storeys) on the Obere Hofstrasse under a saddle roof (eaves -10.2, ridge -7.6; batch 9 of
    // 11/1742/996). Two web searches ("Gämpi Obere Hofstrasse Davos", "Dianthus Obere Hofstrasse 3 Davos") return the same
    // holiday chalet again and again: a white rendered ground storey with a glazed winter garden, an upper storey and
    // gable of honey larch with a larch balcony band, a grey roof, a garage under a lean-to; the four houses of 1967 on
    // the street are of one design in the aerial photograph. Which of them the photographs show is not sure (no house
    // number in them); their look is taken for all four, the sides are guessed.
    id: 'w127946906', name: 'Gämpi (Obere Hofstrasse 9)',
    exclude: [{ x: -964.2, z: 1383.9, r: 3 }],
    floor: -17.78, storey: 2.65, base: -18.83, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -12.48, colour: C.honeyLogs },
    parts: [
      { ring: [[-957.87, 1379.78], [-968, 1377.28], [-970.66, 1388.07], [-960.52, 1390.57]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-970.64, -7.57, 1383.79, -969.67, -7.57, 1384.03, -968.73, -10.17, 1376.07],
        [-968.73, -10.17, 1376.07, -969.67, -7.57, 1384.03, -956.66, -10.17, 1379.05],
        [-969.67, -7.57, 1384.03, -959.53, -7.57, 1386.53, -956.66, -10.17, 1379.05],
        [-956.66, -10.17, 1379.05, -959.53, -7.57, 1386.53, -958.56, -7.57, 1386.77],
        [-958.56, -7.57, 1386.77, -959.53, -7.57, 1386.53, -959.79, -10.16, 1391.78],
        [-959.53, -7.57, 1386.53, -969.67, -7.57, 1384.03, -959.79, -10.16, 1391.78],
        [-959.79, -10.16, 1391.78, -969.67, -7.57, 1384.03, -971.87, -10.16, 1388.8],
        [-969.67, -7.57, 1384.03, -970.64, -7.57, 1383.79, -971.87, -10.16, 1388.8]
      ]
    }],
    outline: [[-957.87, 1379.78], [-968, 1377.28], [-970.66, 1388.07], [-960.52, 1390.57]],
    balconies: [
      { on: [[-970.66, 1388.07], [-960.52, 1390.57]], s0: 0.5, s1: 6.25, floors: [-15.13], depth: 1.3, rail: 'timberLight' },
      { on: [[-970.66, 1388.07], [-960.52, 1390.57]], s0: 0.5, s1: 9.75, floors: [-12.48], depth: 1.3, rail: 'timberLight' },
      { on: [[-960.52, 1390.57], [-957.87, 1379.78]], s0: 0.5, s1: 10.5, floors: [-12.48], depth: 1.3, rail: 'timberLight' }
    ],
    doors: [
      { on: [[-968, 1377.28], [-970.66, 1388.07]], s: 5.56, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-966.63, 1385.71, -6.67]]
  },
  {
    // A chalet of 1967 (two storeys) of the Gämpi on the Obere Hofstrasse under a saddle roof (eaves -8.6, ridge -5.9;
    // batch 1 of 11/1742/997). Two web searches ("Gämpi Obere Hofstrasse Davos", "Dianthus Obere Hofstrasse 3 Davos")
    // return the same holiday chalet again and again: a white rendered ground storey with a glazed winter garden, an upper
    // storey and gable of honey larch with a larch balcony band, a grey roof, a garage under a lean-to; the four houses of
    // 1967 on the street are of one design in the aerial photograph. Which of them the photographs show is not sure (no
    // house number in them); their look is taken for all four, the sides are guessed.
    id: 'w127946992', name: 'Gämpi (Obere Hofstrasse 7)',
    exclude: [{ x: -955.6, z: 1359.7, r: 3 }],
    floor: -17.16, storey: 2.88, base: -18.21, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -11.4, colour: C.honeyLogs },
    parts: [
      { ring: [[-959.96, 1353.51], [-962.39, 1363.29], [-951.33, 1366.04], [-948.89, 1356.26]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-961.2, -5.87, 1358.49, -950.13, -5.87, 1361.24, -947.68, -8.62, 1355.53],
        [-947.68, -8.62, 1355.53, -950.13, -5.87, 1361.24, -949.16, -5.87, 1361.48],
        [-949.16, -5.87, 1361.48, -950.13, -5.87, 1361.24, -950.6, -8.61, 1367.25],
        [-950.13, -5.87, 1361.24, -961.2, -5.87, 1358.49, -950.6, -8.61, 1367.25],
        [-950.6, -8.61, 1367.25, -961.2, -5.87, 1358.49, -963.6, -8.61, 1364.02],
        [-963.6, -8.61, 1364.02, -961.2, -5.87, 1358.49, -962.17, -5.87, 1358.24],
        [-962.17, -5.87, 1358.24, -961.2, -5.87, 1358.49, -960.68, -8.62, 1352.3],
        [-961.2, -5.87, 1358.49, -947.68, -8.62, 1355.53, -960.68, -8.62, 1352.3]
      ]
    }],
    outline: [[-959.96, 1353.51], [-962.39, 1363.29], [-951.33, 1366.04], [-948.89, 1356.26]],
    balconies: [
      { on: [[-962.39, 1363.29], [-951.33, 1366.04]], s0: 0.5, s1: 5.25, floors: [-14.28], depth: 1.3, rail: 'timberLight' },
      { on: [[-962.39, 1363.29], [-951.33, 1366.04]], s0: 0.5, s1: 10.75, floors: [-11.4], depth: 1.3, rail: 'timberLight' },
      { on: [[-951.33, 1366.04], [-948.89, 1356.26]], s0: 0.5, s1: 9.5, floors: [-11.4], depth: 1.3, rail: 'timberLight' }
    ],
    doors: [
      { on: [[-959.96, 1353.51], [-962.39, 1363.29]], s: 5.04, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-953.5, 1359.47, -4.97]]
  },
  {
    // A chalet of flats of 1967 (two storeys) of the Gämpi on the Obere Hofstrasse under a saddle roof (eaves -7.9, ridge
    // -5.2; batch 5 of 11/1742/997). Two web searches ("Gämpi Obere Hofstrasse Davos", "Dianthus Obere Hofstrasse 3
    // Davos") return the same holiday chalet again and again: a white rendered ground storey with a glazed winter garden,
    // an upper storey and gable of honey larch with a larch balcony band, a grey roof, a garage under a lean-to; the four
    // houses of 1967 on the street are of one design in the aerial photograph. Which of them the photographs show is not
    // sure (no house number in them); their look is taken for all four, the sides are guessed.
    id: 'w127946981', name: 'Gämpi (Obere Hofstrasse 5)',
    exclude: [{ x: -946.3, z: 1336.7, r: 3 }],
    floor: -16.49, storey: 2.9, base: -17.54, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -10.69, colour: C.honeyLogs },
    parts: [
      { ring: [[-938.9, 1333.75], [-951, 1330.16], [-953.82, 1339.67], [-941.72, 1343.26]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-939.32, -5.17, 1338.7, -940.28, -5.17, 1338.42, -941.04, -7.89, 1344.5],
        [-940.28, -5.17, 1338.42, -952.38, -5.17, 1334.83, -941.04, -7.89, 1344.5],
        [-941.04, -7.89, 1344.5, -952.38, -5.17, 1334.83, -955.06, -7.89, 1340.35],
        [-955.06, -7.89, 1340.35, -952.38, -5.17, 1334.83, -953.34, -5.17, 1334.55],
        [-953.34, -5.17, 1334.55, -952.38, -5.17, 1334.83, -951.68, -7.89, 1328.92],
        [-951.68, -7.89, 1328.92, -952.38, -5.17, 1334.83, -937.66, -7.89, 1333.07],
        [-952.38, -5.17, 1334.83, -940.28, -5.17, 1338.42, -937.66, -7.89, 1333.07],
        [-940.28, -5.17, 1338.42, -939.32, -5.17, 1338.7, -937.66, -7.89, 1333.07]
      ]
    }],
    outline: [[-938.9, 1333.75], [-951, 1330.16], [-953.82, 1339.67], [-941.72, 1343.26]],
    balconies: [
      { on: [[-953.82, 1339.67], [-941.72, 1343.26]], s0: 0.5, s1: 12, floors: [-13.59, -10.69], depth: 1.3, rail: 'timberLight' },
      { on: [[-941.72, 1343.26], [-938.9, 1333.75]], s0: 0.5, s1: 9.25, floors: [-10.69], depth: 1.3, rail: 'timberLight' }
    ],
    doors: [
      { on: [[-951, 1330.16], [-953.82, 1339.67]], s: 4.96, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-943.97, 1336.38, -4.27]]
  },
  {
    // The chalet of flats Dianthus of 1967 (three storeys) on the Obere Hofstrasse under a saddle roof (eaves -7.9, ridge
    // -4.5; batch 18 of 11/1742/997). Two web searches ("Gämpi Obere Hofstrasse Davos", "Dianthus Obere Hofstrasse 3
    // Davos") return the same holiday chalet again and again: a white rendered ground storey with a glazed winter garden,
    // an upper storey and gable of honey larch with a larch balcony band, a grey roof, a garage under a lean-to; the four
    // houses of 1967 on the street are of one design in the aerial photograph. Which of them the photographs show is not
    // sure (no house number in them); their look is taken for all four, the sides are guessed.
    id: 'w127946904', name: 'Dianthus (Obere Hofstrasse 3)',
    exclude: [{ x: -936.7, z: 1313.7, r: 3 }],
    floor: -15.8, storey: 2.67, base: -16.85, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -10.46, colour: C.honeyLogs },
    parts: [
      { ring: [[-939.94, 1306.78], [-943.92, 1316.41], [-933.59, 1320.68], [-929.61, 1311.05]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-930.83, -4.54, 1315.96, -931.52, -4.54, 1315.67, -933.18, -7.17, 1321.66],
        [-931.52, -4.54, 1315.67, -941.85, -4.54, 1311.4, -933.18, -7.17, 1321.66],
        [-933.18, -7.17, 1321.66, -941.85, -4.54, 1311.4, -944.9, -7.16, 1316.81],
        [-944.9, -7.16, 1316.81, -941.85, -4.54, 1311.4, -942.54, -4.54, 1311.11],
        [-942.54, -4.54, 1311.11, -941.85, -4.54, 1311.4, -940.34, -7.86, 1305.8],
        [-940.34, -7.86, 1305.8, -941.85, -4.54, 1311.4, -928.63, -7.86, 1310.65],
        [-941.85, -4.54, 1311.4, -931.52, -4.54, 1315.67, -928.63, -7.86, 1310.65],
        [-931.52, -4.54, 1315.67, -930.83, -4.54, 1315.96, -928.63, -7.86, 1310.65]
      ]
    }],
    outline: [[-939.94, 1306.78], [-943.92, 1316.41], [-933.59, 1320.68], [-929.61, 1311.05]],
    balconies: [
      { on: [[-943.92, 1316.41], [-933.59, 1320.68]], s0: 0.5, s1: 10.5, floors: [-13.13, -10.46], depth: 1.3, rail: 'timberLight' },
      { on: [[-933.59, 1320.68], [-929.61, 1311.05]], s0: 0.5, s1: 9.75, floors: [-10.46], depth: 1.3, rail: 'timberLight' },
      { on: [[-933.59, 1320.68], [-929.61, 1311.05]], s0: 3.75, s1: 6.75, floors: [-7.79], depth: 1.3, rail: 'timberLight' }
    ],
    doors: [
      { on: [[-939.94, 1306.78], [-943.92, 1316.41]], s: 5.21, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-934.58, 1313.43, -3.64]]
  },
  {
    // An old stable of 1850 alone in the meadow by the Maienstrasse under a brown saddle roof (eaves -0.8, ridge 1.5;
    // batch 10 of 11/1742/996). No photograph: dark boards over a rubble foot and a hay door are guessed.
    id: 'w127946919', name: 'the stable at Maienstrasse 12.1',
    exclude: [{ x: -899.7, z: 1386.7, r: 3 }],
    floor: -8.85, storey: 2.71, base: -9.9, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -6.14, colour: C.barn },
    winUpTo: -6.14,
    parts: [
      { ring: [[-895.55, 1383.27], [-903.07, 1382.53], [-903.81, 1390.17], [-896.3, 1390.9]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-904.44, 1.5, 1386.3, -903.44, 1.5, 1386.4, -903.96, -0.82, 1381.44],
        [-903.96, -0.82, 1381.44, -903.44, 1.5, 1386.4, -894.46, -0.82, 1382.37],
        [-903.44, 1.5, 1386.4, -895.93, 1.5, 1387.13, -894.46, -0.82, 1382.37],
        [-894.46, -0.82, 1382.37, -895.93, 1.5, 1387.13, -894.94, 1.5, 1387.23],
        [-894.94, 1.5, 1387.23, -895.93, 1.5, 1387.13, -895.4, -0.51, 1392],
        [-895.93, 1.5, 1387.13, -903.44, 1.5, 1386.4, -895.4, -0.51, 1392],
        [-895.4, -0.51, 1392, -903.44, 1.5, 1386.4, -904.91, -0.51, 1391.07],
        [-903.44, 1.5, 1386.4, -904.44, 1.5, 1386.3, -904.91, -0.51, 1391.07]
      ]
    }],
    outline: [[-895.55, 1383.27], [-903.07, 1382.53], [-903.81, 1390.17], [-896.3, 1390.9]],
    doors: [
      { on: [[-903.81, 1390.17], [-896.3, 1390.9]], s: 3.77, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-903.07, 1382.53], [-903.81, 1390.17]], s: 3.84, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable of 1900 at the end of the Hofstrasse under a grey saddle roof (eaves 3.1, ridge 5.5; batch 3 of
    // 11/1743/996) with a lean-to on its south whose roof runs down to the ground on the west (batches 0 and 2, at the
    // ground loop the survey has none: its roof over a ring set by hand, its west eaves raised from the ground to -3.9 so
    // that it stands as a shed). Hay bales in white wrap lie west of it in the aerial photograph. No photograph: dark
    // boards over a rubble foot and hay doors are guessed.
    id: 'w127947003', name: 'the stable at Hofstrasse 31.3',
    exclude: [{ x: -859, z: 1471.5, r: 3 }, { x: -861, z: 1479, r: 3 }],
    floor: -5.06, storey: 2.72, base: -6.11, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -2.34, colour: C.barn },
    winUpTo: -2.34,
    parts: [
      { ring: [[-863.73, 1465.37], [-863.39, 1477.92], [-854.41, 1477.68], [-854.75, 1465.12]], roof: 0 },
      { ring: [[-857.15, 1481.94], [-864.63, 1482.14], [-864.8, 1477.92], [-857.6, 1477.77]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-864.76, 3.13, 1464.4, -857.76, 5.5, 1465.21, -857.78, 5.5, 1464.21],
        [-857.78, 5.5, 1464.21, -857.76, 5.5, 1465.21, -853.78, 3.56, 1464.1],
        [-853.78, 3.56, 1464.1, -857.76, 5.5, 1465.21, -853.38, 3.56, 1478.65],
        [-857.76, 5.5, 1465.21, -857.41, 5.5, 1477.76, -853.38, 3.56, 1478.65],
        [-853.38, 3.56, 1478.65, -857.41, 5.5, 1477.76, -857.39, 5.5, 1478.76],
        [-857.39, 5.5, 1478.76, -857.41, 5.5, 1477.76, -864.36, 3.13, 1478.95],
        [-857.41, 5.5, 1477.76, -857.76, 5.5, 1465.21, -864.36, 3.13, 1478.95],
        [-857.76, 5.5, 1465.21, -864.76, 3.13, 1464.4, -864.36, 3.13, 1478.95]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-857.15, -1.86, 1481.94, -864.63, -3.9, 1482.14, -864.8, -3.9, 1477.92],
        [-857.15, -1.86, 1481.94, -864.8, -3.9, 1477.92, -857.6, -2.01, 1477.77]
      ]
    }],
    outline: [[-863.73, 1465.37], [-863.39, 1477.89], [-864.8, 1477.92], [-864.63, 1482.14], [-857.15, 1481.94], [-857.6, 1477.77], [-854.41, 1477.68], [-854.75, 1465.12]],
    doors: [
      { on: [[-854.75, 1465.12], [-863.73, 1465.37]], s: 4.49, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-854.41, 1477.68], [-854.75, 1465.12]], s: 6.28, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A small garage under a grey saddle roof south of the workshop w127947016 (batch 7 of 11/1740/997; OpenStreetMap's
    // w1530504565, under 50 m² and in no other module: it stood as a blank box). No photograph: grey render and a garage
    // door are guessed.
    id: 'w1530504565', name: 'the garage by the Landwasserstrasse (w1530504565)',
    exclude: [{ x: -1389, z: 1334.3, r: 3 }],
    floor: -15.81, storey: 3.23, base: -16.86, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -12.58,
    parts: [
      { ring: [[-1388.4, 1330.7], [-1391.88, 1333.2], [-1388.81, 1337.48], [-1385.33, 1334.99]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1388.98, -8.32, 1329.89, -1391.04, -7.44, 1334.38, -1388.4, -7.96, 1330.7],
        [-1388.4, -7.96, 1330.7, -1391.04, -7.44, 1334.38, -1387.55, -7.44, 1331.88],
        [-1387.55, -7.44, 1331.88, -1391.04, -7.44, 1334.38, -1385.33, -8.99, 1334.99],
        [-1384.74, -9.39, 1335.8, -1385.33, -8.99, 1334.99, -1389.05, -9.39, 1338.88],
        [-1385.33, -8.99, 1334.99, -1391.04, -7.44, 1334.38, -1389.05, -9.39, 1338.88],
        [-1389.05, -9.39, 1338.88, -1391.04, -7.44, 1334.38, -1391.85, -7.44, 1334.96],
        [-1391.85, -7.44, 1334.96, -1391.04, -7.44, 1334.38, -1393.28, -8.32, 1332.96],
        [-1391.04, -7.44, 1334.38, -1388.98, -8.32, 1329.89, -1393.28, -8.32, 1332.96]
      ]
    }],
    outline: [[-1388.4, 1330.7], [-1391.88, 1333.2], [-1388.81, 1337.48], [-1385.33, 1334.99]],
    doors: [
      { on: [[-1388.81, 1337.48], [-1385.33, 1334.99]], s: 2.14, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A small shed under a saddle roof east of the keeper's house (batch 6 of 11/1741/995; OpenStreetMap's w127946922,
    // under 50 m² and in no other module: it stood as a blank box). No photograph: dark boards and a plank door are
    // guessed.
    id: 'w127946922', name: 'the shed by Clavadelerstrasse 7 (w127946922)',
    exclude: [{ x: -1189.8, z: 1537.4, r: 3 }],
    floor: -35.81, storey: 2.84, base: -36.86, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -32.97, colour: C.barn },
    winUpTo: -32.97,
    parts: [
      { ring: [[-1190.21, 1540.76], [-1186.67, 1538.38], [-1189.52, 1534.14], [-1193.06, 1536.51]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-1192.43, -28.73, 1539.24, -1191.6, -28.73, 1538.68, -1194.45, -30.17, 1536.24],
        [-1194.45, -30.17, 1536.24, -1191.6, -28.73, 1538.68, -1189.25, -30.17, 1532.75],
        [-1191.6, -28.73, 1538.68, -1188.06, -28.73, 1536.31, -1189.25, -30.17, 1532.75],
        [-1189.25, -30.17, 1532.75, -1188.06, -28.73, 1536.31, -1187.23, -28.73, 1535.75],
        [-1187.23, -28.73, 1535.75, -1188.06, -28.73, 1536.31, -1185.28, -30.15, 1538.65],
        [-1185.28, -30.15, 1538.65, -1188.06, -28.73, 1536.31, -1190.48, -30.15, 1542.14],
        [-1188.06, -28.73, 1536.31, -1191.6, -28.73, 1538.68, -1190.48, -30.15, 1542.14],
        [-1191.6, -28.73, 1538.68, -1192.43, -28.73, 1539.24, -1190.48, -30.15, 1542.14]
      ]
    }],
    outline: [[-1190.21, 1540.76], [-1186.67, 1538.38], [-1189.52, 1534.14], [-1193.06, 1536.51]],
    doors: [
      { on: [[-1193.06, 1536.51], [-1190.21, 1540.76]], s: 2.56, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  }
];
lowerHouses('obere-hofstrasse', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

/**
 * The buildings the survey has under today's ground (the terrain model runs over them): their batches taken out, their
 * OpenStreetMap footprints given no walls (js/landmarks.js), nothing drawn; none here
 */
export const BURIED = [];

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
 * OpenStreetMap does not have (js/jenatschstrasse.js gives it colliders of its own)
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
export const VIEWS = { lydia: [-1391, -23.9, 1447, -1385, -17, 1393], hofstrasse: [-1041, -22, 1388, -1062, -21, 1412], faerbi: [-1235, -13.3, 1118, -1218, -16, 1070], obereHof: [-925, -4, 1400, -960, -12, 1355] };

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
