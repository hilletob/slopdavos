// The houses, farms and barns along the lower Flüelapassstrasse and on the Flüelameder (js/flueelamederweg.js), grouped by
// hamlet up the valley: the barns and houses of Waldji at the foot of the Flüela valley above Davos Dorf; the farmhouses,
// barns, sheds, chalets and houses of today of Usser, Mittel and Inner Pedra along the pass road; the farms, barns and the alp
// hut of Dörfji at the foot of the Pischabahn; the Mäderbeiz with its two wings on the Flüelameder high above, and the alp hut
// below it; and three outliers in the Dischma (the alp stable on the Nollenmeder, the barn and the house at Dischmastrasse 84
// and 86): the round's buildings (xa-a … xa-zl) by hand in one module, with the sheds OpenStreetMap draws apart that their
// batches hold, but the Pischabahn's valley station (xa-zg), which stays as streamed. Each its surveyed volumes, its roofs and
// its look.
// Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
// Photographs: Mapillary has no street view of any of these buildings. Web search (one, for the only named house): the
// Mäderbeiz's own and the region's photographs (sure: its name, its terrace, the Pischa slopes) show its log house of
// honey-brown logs with white window frames and a carved gable balcony, and a wing of white render under dark boards with the
// name on a board: taken for their look. The rest is built in the style of its hamlet: Walser farmhouses (a whitewashed ground
// floor under dark logs), barns and stables of dark or grey boards on rubble feet, alp huts of grey logs, chalets with a timber
// top storey, houses of today in white render and larch, sheds and garages of larch on concrete; each one's note says what is
// guessed. The Pischabahn's valley station at Dörfji (OpenStreetMap's w255807595, the rope's end inside it) stays as streamed.
import { lowerHouses } from './house-heights.js';
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

// the nominal storey the walls' material draws its window grid on (a house's own storey scales it)
export const STOREY = 2.9;
// a window (nominal m over its storey's foot), its half width; the bays' spacing along a wall (scaled by a house's `bay`)
export const WIN = { lo: 0.9, hi: 2.2, half: 0.58 };
export const BAY = 2.7;
// the quarter's atlas: the Mäderbeiz's name on its wing
export const ATLAS_SIZE = [512, 128];
export const ATLAS = { maederbeiz: [0, 0, 512, 128] };
// --- Colours (linear) ----------------------------------------------------------------------------------------------------
export const COLOURS = {
  white: [0.6, 0.6, 0.575], offWhite: [0.57, 0.55, 0.5], cream: [0.57, 0.51, 0.37], ochre: [0.55, 0.42, 0.22],
  palePink: [0.58, 0.45, 0.41], lightGrey: [0.45, 0.45, 0.43], beige: [0.52, 0.46, 0.35], oxblood: [0.3, 0.075, 0.06],
  logs: [0.13, 0.068, 0.036], larch: [0.27, 0.13, 0.06],
  honeyLogs: [0.3, 0.15, 0.06], freshLarch: [0.44, 0.3, 0.16], barn: [0.12, 0.075, 0.045], stone: [0.42, 0.41, 0.38],
  paleYellow: [0.6, 0.52, 0.27], greige: [0.47, 0.45, 0.4], stoneGrey: [0.4, 0.4, 0.38],
  anthracite: [0.075, 0.08, 0.09], sage: [0.4, 0.43, 0.36],
  concrete: [0.3, 0.29, 0.27],
  // (the weathered silver-grey logs and boards of the alps' huts and barns)
  greyLogs: [0.15, 0.135, 0.12],
  // (the Mäderbeiz's honey-brown logs, from the ground to the ridge)
  brownLogs: [0.27, 0.135, 0.055]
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
    // A house of 2004 at Flüelapassstrasse 2 (two storeys in the register, three over the ground on its lower side) under
    // a saddle roof (ridge 111.2; batch 1 of 11/1769/1021, 119 m²). No photograph shows it (Mapillary has no views here;
    // no web search for an unnamed building): white render under a storey of larch, dark frames and timber balconies to
    // the valley are guessed after the farms of Waldji at the foot of the Flüela valley above Davos Dorf (about 1655–1700
    // m: Walser log houses on whitewashed ground floors, barns of dark boards on rubble feet).
    id: 'w611657321', name: 'the house at Flüelapassstrasse 2',
    exclude: [{ x: 3488.9, z: -1381.4, r: 3 }],
    floor: 98.83, storey: 3.08, base: 97.78, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 104.99, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[3496.19, -1385.14], [3482.97, -1386.96], [3481.62, -1377.09], [3492.2, -1375.64], [3492.99, -1381.04], [3495.6, -1380.69]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [3487.07, 111.21, -1376.34, 3488.42, 111.21, -1386.21, 3482.12, 108.71, -1388.08],
        [3482.12, 108.71, -1388.08, 3488.42, 111.21, -1386.21, 3488.56, 111.21, -1387.2],
        [3488.56, 111.21, -1387.2, 3488.42, 111.21, -1386.21, 3497.32, 108.09, -1386],
        [3496.46, 108.08, -1379.56, 3497.32, 108.09, -1386, 3493.84, 109.02, -1379.92],
        [3497.32, 108.09, -1386, 3488.42, 111.21, -1386.21, 3493.84, 109.02, -1379.92],
        [3488.42, 111.21, -1386.21, 3487.07, 111.21, -1376.34, 3493.84, 109.02, -1379.92],
        [3493.84, 109.02, -1379.92, 3487.07, 111.21, -1376.34, 3493.04, 109.03, -1374.51],
        [3493.04, 109.03, -1374.51, 3487.07, 111.21, -1376.34, 3486.94, 111.21, -1375.35],
        [3486.94, 111.21, -1375.35, 3487.07, 111.21, -1376.34, 3480.49, 108.71, -1376.23],
        [3487.07, 111.21, -1376.34, 3482.12, 108.71, -1388.08, 3480.49, 108.71, -1376.23]
      ]
    }],
    outline: [[3496.19, -1385.14], [3482.97, -1386.96], [3481.62, -1377.09], [3492.2, -1375.64], [3492.99, -1381.04], [3495.6, -1380.69]],
    balconies: [
      { on: [[3481.62, -1377.09], [3492.2, -1375.64]], s0: 0.5, s1: 10, floors: [101.91, 104.99], depth: 1.4, rail: 'timber' },
      { on: [[3481.62, -1377.09], [3492.2, -1375.64]], s0: 3.75, s1: 7.25, floors: [108.07], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[3482.97, -1386.96], [3481.62, -1377.09]], s: 4.98, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ],
    chimneys: [[3487.1, -1383.17, 112.11]]
  },
  {
    // A barn of about 1800 at Flüelapassstrasse 2.7 under a saddle roof (ridge 110.6; batch 0 of 11/1769/1021, 134 m²)
    // with a higher stable wing on its north (batch 2, 43 m²) and a flat-roofed lean-to on its west (batch 3, 29 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot and a hay door are guessed after the farms of Waldji at the foot of the Flüela valley above Davos Dorf (about
    // 1655–1700 m: Walser log houses on whitewashed ground floors, barns of dark boards on rubble feet).
    id: 'w611657319', name: 'the barn at Flüelapassstrasse 2.7',
    exclude: [{ x: 3492.1, z: -1356.3, r: 3 }, { x: 3496.3, z: -1353.8, r: 3 }, { x: 3497.7, z: -1363.1, r: 3 }],
    floor: 99.01, storey: 2.75, base: 97.96, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 101.76, colour: C.barn },
    winUpTo: 101.76,
    parts: [
      { ring: [[3491.4, -1362.43], [3491.56, -1362.38], [3490.55, -1359.07], [3493.96, -1358.03], [3492.17, -1352.15], [3496.01, -1350.98], [3495.8, -1350.26], [3488.39, -1352.51]], top: 104.69 },
      { ring: [[3500.63, -1356.01], [3498.85, -1350.12], [3492.17, -1352.15], [3493.96, -1358.03]], roof: 0 },
      { ring: [[3501.48, -1355.75], [3504.88, -1366.97], [3493.96, -1370.29], [3490.55, -1359.07]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [3493.96, 107.23, -1358.03, 3495.51, 109.03, -1351.14, 3497.3, 109.03, -1357.02],
        [3497.3, 109.03, -1357.02, 3495.51, 109.03, -1351.14, 3500.63, 107.99, -1356.01],
        [3501.35, 107.77, -1355.79, 3500.63, 107.99, -1356.01, 3499.35, 107.77, -1349.19],
        [3500.63, 107.99, -1356.01, 3495.51, 109.03, -1351.14, 3499.35, 107.77, -1349.19],
        [3499.35, 107.77, -1349.19, 3495.51, 109.03, -1351.14, 3495.29, 109.03, -1350.42],
        [3495.29, 109.03, -1350.42, 3495.51, 109.03, -1351.14, 3491.24, 106.85, -1351.65],
        [3495.51, 109.03, -1351.14, 3493.96, 107.23, -1358.03, 3491.24, 106.85, -1351.65],
        [3493.96, 107.23, -1358.03, 3493.24, 106.85, -1358.25, 3491.24, 106.85, -1351.65]
      ]
    }, {
      skin: 'slate',
      tris: [
        [3501.21, 110.64, -1368.08, 3497.8, 110.64, -1356.87, 3501.98, 108.62, -1354.82],
        [3501.98, 108.62, -1354.82, 3497.8, 110.64, -1356.87, 3497.58, 110.64, -1356.15],
        [3497.58, 110.64, -1356.15, 3497.8, 110.64, -1356.87, 3489.62, 107.33, -1358.57],
        [3489.62, 107.33, -1358.57, 3497.8, 110.64, -1356.87, 3493.46, 107.33, -1371.22],
        [3497.8, 110.64, -1356.87, 3501.21, 110.64, -1368.08, 3493.46, 107.33, -1371.22],
        [3493.46, 107.33, -1371.22, 3501.21, 110.64, -1368.08, 3501.42, 110.64, -1368.8],
        [3501.42, 110.64, -1368.8, 3501.21, 110.64, -1368.08, 3505.82, 108.62, -1367.47],
        [3501.21, 110.64, -1368.08, 3501.98, 108.62, -1354.82, 3505.82, 108.62, -1367.47]
      ]
    }],
    outline: [[3501.48, -1355.75], [3504.88, -1366.97], [3493.96, -1370.29], [3491.56, -1362.38], [3491.4, -1362.43], [3488.39, -1352.51], [3495.8, -1350.26], [3496.01, -1350.98], [3498.85, -1350.12], [3500.63, -1356.01]],
    doors: [
      { on: [[3488.39, -1352.51], [3495.8, -1350.26]], s: 3.87, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[3493.96, -1370.29], [3490.55, -1359.07]], s: 5.86, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A small stable of about 1800 at Flüelapassstrasse 2.8 under a saddle roof (ridge 108.2; batch 0 of 11/1769/1020, 33
    // m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a
    // rubble foot and a hay door are guessed after the farms of Waldji at the foot of the Flüela valley above Davos Dorf
    // (about 1655–1700 m: Walser log houses on whitewashed ground floors, barns of dark boards on rubble feet).
    id: 'w611657318', name: 'the stable at Flüelapassstrasse 2.8',
    exclude: [{ x: 3520.5, z: -1340.3, r: 3 }],
    floor: 99.7, storey: 2.65, base: 98.65, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 102.35, colour: C.barn },
    winUpTo: 102.35,
    parts: [
      { ring: [[3523.56, -1342.88], [3519.14, -1344.71], [3517.49, -1340.75], [3518.65, -1340.27], [3517.34, -1337.1], [3520.6, -1335.75]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [3523.66, 108.24, -1340.51, 3522.74, 108.24, -1340.89, 3521.14, 104.5, -1334.44],
        [3516.03, 104.5, -1336.56, 3521.14, 104.5, -1334.44, 3517.34, 106.45, -1339.73],
        [3521.14, 104.5, -1334.44, 3522.74, 108.24, -1340.89, 3517.34, 106.45, -1339.73],
        [3522.74, 108.24, -1340.89, 3518.32, 108.24, -1342.73, 3517.34, 106.45, -1339.73],
        [3517.34, 106.45, -1339.73, 3518.32, 108.24, -1342.73, 3516.19, 106.45, -1340.2],
        [3516.19, 106.45, -1340.2, 3518.32, 108.24, -1342.73, 3517.39, 108.24, -1343.11],
        [3517.39, 108.24, -1343.11, 3518.32, 108.24, -1342.73, 3518.6, 106.8, -1346.02],
        [3518.6, 106.8, -1346.02, 3518.32, 108.24, -1342.73, 3524.87, 106.8, -1343.42],
        [3518.32, 108.24, -1342.73, 3522.74, 108.24, -1340.89, 3524.87, 106.8, -1343.42],
        [3522.74, 108.24, -1340.89, 3523.66, 108.24, -1340.51, 3524.87, 106.8, -1343.42]
      ]
    }],
    outline: [[3523.56, -1342.88], [3519.14, -1344.71], [3517.49, -1340.75], [3518.65, -1340.27], [3517.34, -1337.1], [3520.6, -1335.75]],
    doors: [
      { on: [[3517.34, -1337.1], [3520.6, -1335.75]], s: 1.76, w: 2.63, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[3520.6, -1335.75], [3523.56, -1342.88]], s: 3.86, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An old house at Flüelapassstrasse 1 (Einfamilienhaus of about 1900 in the register, two storeys; three over the
    // ground on its lower side, the slope falling 9 m across it) under a saddle roof (ridge 141.4; batch 0 of
    // 11/1769/1022, 55 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a
    // whitewashed ground floor under dark logs, small windows with green shutters and a carved balcony are guessed after
    // the farms of Waldji at the foot of the Flüela valley above Davos Dorf (about 1655–1700 m: Walser log houses on
    // whitewashed ground floors, barns of dark boards on rubble feet).
    id: 'w611657314', name: 'the house at Flüelapassstrasse 1',
    exclude: [{ x: 3524.6, z: -1466.9, r: 3 }],
    floor: 131.63, storey: 2.65, base: 130.58, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 134.28, colour: C.logs },
    parts: [
      { ring: [[3527.48, -1462.5], [3528.95, -1469.72], [3521.63, -1471.2], [3520.17, -1463.99]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [3520.85, 139.57, -1472.38, 3525.3, 141.39, -1470.46, 3525.5, 141.39, -1471.44],
        [3525.5, 141.39, -1471.44, 3525.3, 141.39, -1470.46, 3530.13, 139.57, -1470.49],
        [3525.3, 141.39, -1470.46, 3523.83, 141.39, -1463.24, 3530.13, 139.57, -1470.49],
        [3530.13, 139.57, -1470.49, 3523.83, 141.39, -1463.24, 3528.26, 139.57, -1461.32],
        [3528.26, 139.57, -1461.32, 3523.83, 141.39, -1463.24, 3523.63, 141.39, -1462.27],
        [3523.63, 141.39, -1462.27, 3523.83, 141.39, -1463.24, 3518.99, 139.57, -1463.21],
        [3523.83, 141.39, -1463.24, 3525.3, 141.39, -1470.46, 3518.99, 139.57, -1463.21],
        [3525.3, 141.39, -1470.46, 3520.85, 139.57, -1472.38, 3518.99, 139.57, -1463.21]
      ]
    }],
    outline: [[3527.48, -1462.5], [3528.95, -1469.72], [3521.63, -1471.2], [3520.17, -1463.99]],
    balconies: [
      { on: [[3520.17, -1463.99], [3527.48, -1462.5]], s0: 0.5, s1: 6.75, floors: [134.28, 136.93], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[3520.17, -1463.99], [3527.48, -1462.5]], s: 3.73, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[3523.96, -1468.41, 142.29]]
  },
  {
    // An alp stable of about 1900 at Ischlagweg 21.1 on the Nollenmeder high above the Dischma (about 2040 m) under a
    // saddle roof (ridge 487.7; batch 0 of 11/1769/1004, 41 m²). No photograph shows it (Mapillary has no views here; no
    // web search for an unnamed building): grey boards over a rubble foot and a hay door are guessed after the alp huts
    // and stables high on the valley's slopes (grey weathered logs and boards on rubble feet, roofs of grey slabs).
    id: 'w328287574', name: 'the alp stable at Ischlagweg 21.1',
    exclude: [{ x: 3561.2, z: 382.2, r: 3 }],
    floor: 481.09, storey: 2.65, base: 480.04, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 483.74, colour: C.greyLogs },
    winUpTo: 483.74,
    parts: [
      { ring: [[3563.26, 379.64], [3562.59, 378.89], [3561.19, 377.8], [3556.85, 380.83], [3560.83, 386.53], [3565.67, 383.16], [3565.69, 380.39], [3563.61, 381.78]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [3565.91, 487.71, 378.96, 3564.34, 487.71, 380.05, 3566.69, 487.19, 380.08],
        [3566.69, 487.19, 380.08, 3564.34, 487.71, 380.05, 3566.66, 486.09, 383.68],
        [3564.34, 487.71, 380.05, 3563.44, 487.71, 380.68, 3566.66, 486.09, 383.68],
        [3563.44, 487.71, 380.68, 3558.94, 487.71, 383.82, 3566.66, 486.09, 383.68],
        [3566.66, 486.09, 383.68, 3558.94, 487.71, 383.82, 3560.58, 486.09, 387.92],
        [3560.58, 486.09, 387.92, 3558.94, 487.71, 383.82, 3558.12, 487.71, 384.4],
        [3558.12, 487.71, 384.4, 3558.94, 487.71, 383.82, 3555.46, 485.86, 380.58],
        [3555.46, 485.86, 380.58, 3558.94, 487.71, 383.82, 3561.22, 485.86, 376.56],
        [3558.94, 487.71, 383.82, 3563.44, 487.71, 380.68, 3561.22, 485.86, 376.56],
        [3561.22, 485.86, 376.56, 3563.44, 487.71, 380.68, 3563.27, 486.85, 378.15],
        [3563.27, 486.85, 378.15, 3563.44, 487.71, 380.68, 3564.2, 487.4, 379.19],
        [3563.44, 487.71, 380.68, 3564.34, 487.71, 380.05, 3564.2, 487.4, 379.19]
      ]
    }],
    outline: [[3563.26, 379.64], [3562.59, 378.89], [3561.19, 377.8], [3556.85, 380.83], [3560.83, 386.53], [3565.67, 383.16], [3565.69, 380.39], [3563.61, 381.78]],
    doors: [
      { on: [[3561.19, 377.8], [3556.85, 380.83]], s: 2.65, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[3556.85, 380.83], [3560.83, 386.53]], s: 3.48, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A farmhouse at Flüelapassstrasse 3 (three storeys in the register) under a saddle roof (ridge 153.4; batch 2 of
    // 11/1770/1022, 129 m²) above the pass road. No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): a whitewashed ground floor under dark logs, small windows with green shutters and a carved
    // balcony to the valley are guessed after the farms and houses of Usser, Mittel and Inner Pedra along the pass road
    // (about 1700–1760 m: Walser log houses, barns of dark boards, chalets and houses of today).
    id: 'w399270656', name: 'the farmhouse at Flüelapassstrasse 3',
    exclude: [{ x: 3700.8, z: -1464.7, r: 3 }],
    floor: 140.98, storey: 3, base: 139.93, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 143.98, colour: C.logs },
    parts: [
      { ring: [[3709.21, -1464.84], [3708.16, -1471], [3692.14, -1468.27], [3692.44, -1466.52], [3695.3, -1467], [3696.79, -1458.45], [3706.38, -1460.08], [3705.6, -1464.23]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [3699.52, 153.43, -1470.54, 3699.69, 153.43, -1469.56, 3708.98, 149.99, -1472.15],
        [3710.36, 149.99, -1464.02, 3708.98, 149.99, -1472.15, 3706.77, 151.3, -1463.41],
        [3708.98, 149.99, -1472.15, 3699.69, 153.43, -1469.56, 3706.77, 151.3, -1463.41],
        [3699.69, 153.43, -1469.56, 3701.44, 153.43, -1459.24, 3706.77, 151.3, -1463.41],
        [3706.77, 151.3, -1463.41, 3701.44, 153.43, -1459.24, 3707.55, 151.27, -1459.26],
        [3707.55, 151.27, -1459.26, 3701.44, 153.43, -1459.24, 3701.61, 153.43, -1458.26],
        [3701.61, 153.43, -1458.26, 3701.44, 153.43, -1459.24, 3695.97, 151.16, -1457.3],
        [3695.97, 151.16, -1457.3, 3701.44, 153.43, -1459.24, 3694.48, 151.14, -1465.85],
        [3701.44, 153.43, -1459.24, 3699.69, 153.43, -1469.56, 3694.48, 151.14, -1465.85],
        [3699.69, 153.43, -1469.56, 3699.52, 153.43, -1470.54, 3694.48, 151.14, -1465.85],
        [3699.52, 153.43, -1470.54, 3690.99, 149.99, -1469.09, 3694.48, 151.14, -1465.85],
        [3694.48, 151.14, -1465.85, 3690.99, 149.99, -1469.09, 3691.62, 149.99, -1465.36]
      ]
    }],
    outline: [[3709.21, -1464.84], [3708.16, -1471], [3692.14, -1468.27], [3692.44, -1466.52], [3695.3, -1467], [3696.79, -1458.45], [3706.38, -1460.08], [3705.6, -1464.23]],
    balconies: [
      { on: [[3709.21, -1464.84], [3708.16, -1471]], s0: 0.5, s1: 3.5, floors: [143.98], depth: 1.1, rail: 'carved' },
      { on: [[3709.21, -1464.84], [3708.16, -1471]], s0: 0.5, s1: 5.5, floors: [146.98], depth: 1.1, rail: 'carved' },
      { on: [[3696.79, -1458.45], [3706.38, -1460.08]], s0: 0.5, s1: 9, floors: [143.98, 146.98], depth: 1.1, rail: 'carved' },
      { on: [[3696.79, -1458.45], [3706.38, -1460.08]], s0: 2.25, s1: 7.25, floors: [149.98], depth: 1.1, rail: 'carved' },
      { on: [[3706.38, -1460.08], [3705.6, -1464.23]], s0: 0.5, s1: 3.5, floors: [143.98, 146.98], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[3709.21, -1464.84], [3708.16, -1471]], s: 3.12, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[3699.36, -1466.09, 154.33]]
  },
  {
    // A garage of 2016 at Flüelapassstrasse 3.1 (Garage in the register) under a roof of one gentle pitch (147.6 to 146.2;
    // batch 2 of 11/1770/1021, 157 m²) by the pass road. No photograph shows it (Mapillary has no views here; no web
    // search for an unnamed building): a concrete foot under larch boards and three wide doors to the road are guessed.
    id: 'w611657316', name: 'the garage at Flüelapassstrasse 3.1',
    exclude: [{ x: 3723.2, z: -1423, r: 3 }],
    floor: 138.9, storey: 3.3, base: 137.85, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 142.2, colour: C.larch },
    winUpTo: 142.2,
    parts: [
      { ring: [[3713.9, -1419.44], [3731.46, -1417.61], [3732.39, -1426.45], [3714.83, -1428.28]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [3713.9, 146.2, -1419.44, 3731.46, 146.2, -1417.61, 3714.83, 147.62, -1428.28],
        [3714.83, 147.62, -1428.28, 3731.46, 146.2, -1417.61, 3732.39, 147.62, -1426.45]
      ]
    }],
    outline: [[3713.9, -1419.44], [3731.46, -1417.61], [3732.39, -1426.45], [3714.83, -1428.28]],
    doors: [
      { on: [[3732.39, -1426.45], [3714.83, -1428.28]], s: 2.94, w: 3, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[3732.39, -1426.45], [3714.83, -1428.28]], s: 8.83, w: 3, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[3732.39, -1426.45], [3714.83, -1428.28]], s: 14.71, w: 3, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A barn (no address in the register) under a saddle roof (ridge 152.3; batch 0 of 11/1770/1021, 102 m²) by the pass
    // road between the farmhouses. No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): dark boards over a rubble foot and a hay door are guessed after the farms and houses of Usser, Mittel and
    // Inner Pedra along the pass road (about 1700–1760 m: Walser log houses, barns of dark boards, chalets and houses of
    // today).
    id: 'w1526297393', name: 'the barn between Flüelapassstrasse 3 and 5',
    exclude: [{ x: 3722.7, z: -1451.2, r: 3 }],
    floor: 140.54, storey: 3.07, base: 139.49, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 143.61, colour: C.barn },
    winUpTo: 143.61,
    parts: [
      { ring: [[3728.88, -1449.59], [3727.75, -1445.04], [3716.96, -1447.72], [3719.34, -1457.27], [3727.18, -1455.33]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [3715.75, 149.66, -1446.99, 3718.15, 152.27, -1452.5, 3717.18, 152.27, -1452.74],
        [3717.18, 152.27, -1452.74, 3718.15, 152.27, -1452.5, 3718.61, 150.7, -1458.49],
        [3727.42, 150.7, -1456.3, 3718.61, 150.7, -1458.49, 3727.18, 150.96, -1455.33],
        [3727.18, 150.96, -1455.33, 3718.61, 150.7, -1458.49, 3726.64, 151.55, -1453.16],
        [3718.61, 150.7, -1458.49, 3718.15, 152.27, -1452.5, 3726.64, 151.55, -1453.16],
        [3727.48, 151.55, -1452.96, 3726.64, 151.55, -1453.16, 3726.83, 152.27, -1450.34],
        [3726.64, 151.55, -1453.16, 3718.15, 152.27, -1452.5, 3726.83, 152.27, -1450.34],
        [3726.83, 152.27, -1450.34, 3718.15, 152.27, -1452.5, 3726.77, 152.16, -1450.12],
        [3718.15, 152.27, -1452.5, 3715.75, 149.66, -1446.99, 3726.77, 152.16, -1450.12],
        [3729.85, 152.16, -1449.35, 3728.88, 152.16, -1449.59, 3728.48, 149.66, -1443.83],
        [3728.88, 152.16, -1449.59, 3726.77, 152.16, -1450.12, 3728.48, 149.66, -1443.83],
        [3726.77, 152.16, -1450.12, 3715.75, 149.66, -1446.99, 3728.48, 149.66, -1443.83]
      ]
    }],
    outline: [[3728.88, -1449.59], [3727.75, -1445.04], [3716.96, -1447.72], [3719.34, -1457.27], [3727.18, -1455.33]],
    doors: [
      { on: [[3719.34, -1457.27], [3716.96, -1447.72]], s: 4.92, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[3716.96, -1447.72], [3727.75, -1445.04]], s: 5.56, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The old farmhouse at Flüelapassstrasse 5, built in 1635 (Einfamilienhaus in the register, two storeys; three over
    // the ground on its lower side) under a saddle roof (ridge 153.8; batch 0 of 11/1770/1022, 132 m²), with a narrow
    // tower up the slope behind it under a roof of its own 8 m over the house's ridge (batch 1, 19 m²: a silo, closed, of
    // grey concrete, guessed). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): a whitewashed ground floor under dark logs, small windows with green shutters and a carved balcony to the
    // valley are guessed after the farms and houses of Usser, Mittel and Inner Pedra along the pass road (about 1700–1760
    // m: Walser log houses, barns of dark boards, chalets and houses of today).
    id: 'w399270658', name: 'the farmhouse at Flüelapassstrasse 5',
    exclude: [{ x: 3730.8, z: -1483.8, r: 3 }, { x: 3727.4, z: -1478.9, r: 3 }],
    floor: 143.95, storey: 3.3, base: 142.9, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 147.25, colour: C.logs },
    parts: [
      { ring: [[3727.85, -1482.69], [3729.61, -1486.6], [3733.66, -1484.78], [3731.9, -1480.87]], roof: 0, closed: true, colour: C.concrete, timber: 'none' },
      { ring: [[3725.91, -1486.89], [3719.65, -1475.96], [3728.74, -1470.75], [3735, -1481.68]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [3732.93, 161.39, -1483.16, 3732.82, 161.46, -1483.05, 3732.8, 161.38, -1482.88],
        [3732.8, 161.38, -1482.88, 3732.82, 161.46, -1483.05, 3728.82, 161.46, -1484.85],
        [3732.82, 161.46, -1483.05, 3732.93, 161.39, -1483.16, 3728.82, 161.46, -1484.85],
        [3727.91, 161.46, -1485.26, 3728.82, 161.46, -1484.85, 3729.11, 159.96, -1487.92],
        [3728.82, 161.46, -1484.85, 3732.93, 161.38, -1483.16, 3729.11, 159.96, -1487.92],
        [3729.11, 159.96, -1487.92, 3732.93, 161.38, -1483.16, 3734.98, 159.96, -1485.28],
        [3732.93, 161.38, -1483.16, 3732.8, 161.38, -1482.88, 3734.98, 159.96, -1485.28],
        [3734.98, 159.96, -1485.28, 3732.8, 161.38, -1482.88, 3732.4, 159.96, -1479.54],
        [3731.38, 159.96, -1480, 3732.4, 159.96, -1479.54, 3731.38, 160.05, -1480.23],
        [3732.4, 159.96, -1479.54, 3732.8, 161.38, -1482.88, 3731.38, 160.05, -1480.23],
        [3731.38, 160.05, -1480.23, 3732.8, 161.38, -1482.88, 3731, 159.96, -1480.17],
        [3732.8, 161.38, -1482.88, 3728.82, 161.46, -1484.85, 3731, 159.96, -1480.17],
        [3731, 159.96, -1480.17, 3728.82, 161.46, -1484.85, 3726.53, 159.96, -1482.19],
        [3728.82, 161.46, -1484.85, 3727.91, 161.46, -1485.26, 3726.53, 159.96, -1482.19]
      ]
    }, {
      skin: 'slate',
      tris: [
        [3737.05, 150.71, -1482.23, 3731.38, 153.75, -1480.23, 3729.29, 150.71, -1468.7],
        [3731.38, 153.75, -1480.23, 3726.63, 153.75, -1471.95, 3729.29, 150.71, -1468.7],
        [3729.29, 150.71, -1468.7, 3726.63, 153.75, -1471.95, 3725.89, 153.75, -1470.65],
        [3725.89, 153.75, -1470.65, 3726.63, 153.75, -1471.95, 3717.6, 150.85, -1475.4],
        [3729.58, 152.33, -1486.52, 3725.36, 150.85, -1488.93, 3728.96, 152.37, -1485.14],
        [3728.96, 152.37, -1485.14, 3725.36, 150.85, -1488.93, 3727.85, 152.45, -1482.69],
        [3725.36, 150.85, -1488.93, 3717.6, 150.85, -1475.4, 3727.85, 152.45, -1482.69],
        [3717.6, 150.85, -1475.4, 3726.63, 153.75, -1471.95, 3727.85, 152.45, -1482.69],
        [3726.63, 153.75, -1471.95, 3731.38, 153.75, -1480.23, 3727.85, 152.45, -1482.69],
        [3727.85, 152.45, -1482.69, 3731.38, 153.75, -1480.23, 3731.77, 153.75, -1480.92],
        [3731.77, 153.75, -1480.92, 3731.38, 153.75, -1480.23, 3731.9, 153.65, -1480.87],
        [3731.38, 153.75, -1480.23, 3737.05, 150.71, -1482.23, 3731.9, 153.65, -1480.87],
        [3731.9, 153.65, -1480.87, 3737.05, 150.71, -1482.23, 3732.45, 153.75, -1482.11],
        [3737.05, 150.71, -1482.23, 3732.9, 153.75, -1482.88, 3732.45, 153.75, -1482.11],
        [3732.45, 153.75, -1482.11, 3732.9, 153.75, -1482.88, 3732.82, 153.72, -1482.93],
        [3733.44, 153.68, -1484.3, 3732.82, 153.72, -1482.93, 3733.64, 153.75, -1484.19],
        [3732.82, 153.72, -1482.93, 3732.9, 153.75, -1482.88, 3733.64, 153.75, -1484.19],
        [3732.9, 153.75, -1482.88, 3737.05, 150.71, -1482.23, 3733.64, 153.75, -1484.19]
      ]
    }],
    outline: [[3725.91, -1486.89], [3719.65, -1475.96], [3728.74, -1470.75], [3735, -1481.68], [3732.83, -1482.93], [3733.66, -1484.78], [3729.61, -1486.6], [3728.95, -1485.14]],
    balconies: [
      { on: [[3719.65, -1475.96], [3728.74, -1470.75]], s0: 0.5, s1: 9.75, floors: [147.25], depth: 1.1, rail: 'carved' },
      { on: [[3719.65, -1475.96], [3728.74, -1470.75]], s0: 5.75, s1: 9, floors: [150.55], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[3719.65, -1475.96], [3728.74, -1470.75]], s: 5.24, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[3729.38, -1474.94, 154.65]]
  },
  {
    // A big barn of about 1900 at Flüelapassstrasse 5.1 under a saddle roof (ridge 155.8; batch 1 of 11/1770/1021, 326 m²)
    // below the farmhouse. No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // dark boards over a rubble foot and a hay door are guessed after the farms and houses of Usser, Mittel and Inner
    // Pedra along the pass road (about 1700–1760 m: Walser log houses, barns of dark boards, chalets and houses of today).
    id: 'w399270655', name: 'the barn at Flüelapassstrasse 5.1',
    exclude: [{ x: 3739.8, z: -1453.1, r: 3 }],
    floor: 141.3, storey: 2.9, base: 140.25, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 144.2, colour: C.barn },
    winUpTo: 144.2,
    parts: [
      { ring: [[3727.48, -1452.96], [3726.64, -1453.16], [3728.25, -1459.67], [3733.91, -1462.34], [3752.83, -1457.63], [3749.46, -1444.07], [3730.35, -1448.83], [3730.44, -1449.2], [3726.77, -1450.12]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [3754.04, 153.06, -1458.36, 3751.1, 155.85, -1450.65, 3752.07, 155.85, -1450.41],
        [3752.07, 155.85, -1450.41, 3751.1, 155.85, -1450.65, 3750.19, 152.9, -1442.86],
        [3729.14, 152.9, -1448.09, 3750.19, 152.9, -1442.86, 3729.23, 153.05, -1448.47],
        [3750.19, 152.9, -1442.86, 3751.1, 155.85, -1450.65, 3729.23, 153.05, -1448.47],
        [3751.1, 155.85, -1450.65, 3727.47, 155.85, -1456.52, 3729.23, 153.05, -1448.47],
        [3725.56, 153.06, -1449.39, 3729.23, 153.05, -1448.47, 3726.27, 154.16, -1452.23],
        [3729.23, 153.05, -1448.47, 3727.47, 155.85, -1456.52, 3726.27, 154.16, -1452.23],
        [3725.42, 154.16, -1452.44, 3726.27, 154.16, -1452.23, 3726.5, 155.85, -1456.76],
        [3726.27, 154.16, -1452.23, 3727.47, 155.85, -1456.52, 3726.5, 155.85, -1456.76],
        [3726.5, 155.85, -1456.76, 3727.47, 155.85, -1456.52, 3727.39, 154.58, -1460.38],
        [3727.39, 154.58, -1460.38, 3727.47, 155.85, -1456.52, 3733.8, 153.06, -1463.39],
        [3727.47, 155.85, -1456.52, 3751.1, 155.85, -1450.65, 3733.8, 153.06, -1463.39],
        [3751.1, 155.85, -1450.65, 3754.04, 153.06, -1458.36, 3733.8, 153.06, -1463.39]
      ]
    }],
    outline: [[3727.48, -1452.96], [3726.64, -1453.16], [3728.25, -1459.67], [3733.91, -1462.34], [3752.83, -1457.63], [3749.46, -1444.07], [3730.35, -1448.83], [3730.44, -1449.2], [3726.77, -1450.12]],
    doors: [
      { on: [[3733.91, -1462.34], [3728.25, -1459.67]], s: 3.13, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[3730.35, -1448.83], [3749.46, -1444.07]], s: 9.85, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable of about 1900 at Flüelapassstrasse 5.2 under a saddle roof (ridge 179.0; batch 1 of 11/1771/1022, 53 m²) up
    // the slope above the farm, with a shed against its east wall (batch 0, 18 m²; OpenStreetMap's w1526297392, drawn
    // apart by OpenStreetMap, in no list of the round (under 50 m²); its batch is this house's and would have stood as a
    // blank box: built as part of the stable). No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): dark boards over a rubble foot and a hay door are guessed after the farms and houses of Usser,
    // Mittel and Inner Pedra along the pass road (about 1700–1760 m: Walser log houses, barns of dark boards, chalets and
    // houses of today).
    id: 'w1295974585', name: 'the stable at Flüelapassstrasse 5.2',
    exclude: [{ x: 3755, z: -1525.8, r: 3 }, { x: 3760.7, z: -1525.5, r: 3 }],
    floor: 169.74, storey: 2.65, base: 168.69, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w1526297392'],
    timber: { from: 172.39, colour: C.barn },
    winUpTo: 172.39,
    parts: [
      { ring: [[3752.45, -1530.27], [3750.46, -1523.22], [3757.43, -1521.25], [3759.42, -1528.3]], roof: 0 },
      { ring: [[3758.06, -1523.45], [3761.49, -1522.48], [3762.86, -1527.33], [3759.42, -1528.3]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [3750.93, 179.04, -1526.74, 3751.41, 179.04, -1526.61, 3752.1, 177.35, -1530.88],
        [3752.1, 177.35, -1530.88, 3751.41, 179.04, -1526.61, 3758.65, 177.35, -1529.04],
        [3751.41, 179.04, -1526.61, 3758.39, 179.04, -1524.64, 3758.65, 177.35, -1529.04],
        [3758.65, 177.35, -1529.04, 3758.39, 179.04, -1524.64, 3760.04, 177.35, -1528.64],
        [3760.04, 177.35, -1528.64, 3758.39, 179.04, -1524.64, 3758.87, 179.04, -1524.5],
        [3758.87, 179.04, -1524.5, 3758.39, 179.04, -1524.64, 3757.78, 177.21, -1520.63],
        [3758.39, 179.04, -1524.64, 3751.41, 179.04, -1526.61, 3757.78, 177.21, -1520.63],
        [3757.78, 177.21, -1520.63, 3751.41, 179.04, -1526.61, 3749.84, 177.21, -1522.87],
        [3751.41, 179.04, -1526.61, 3750.93, 179.04, -1526.74, 3749.84, 177.21, -1522.87]
      ]
    }, {
      skin: 'slate',
      tris: [
        [3757.92, 178.62, -1522.97, 3761.84, 177.22, -1521.86, 3758.06, 178.62, -1523.45],
        [3758.06, 178.62, -1523.45, 3761.84, 177.22, -1521.86, 3758.36, 178.62, -1524.51],
        [3761.84, 177.22, -1521.86, 3763.48, 177.22, -1527.68, 3758.36, 178.62, -1524.51],
        [3758.36, 178.62, -1524.51, 3763.48, 177.22, -1527.68, 3759.42, 178.62, -1528.3],
        [3758.52, 178.95, -1528.56, 3759.42, 178.62, -1528.3, 3758.65, 178.95, -1529.04],
        [3759.42, 178.62, -1528.3, 3763.48, 177.22, -1527.68, 3758.65, 178.95, -1529.04]
      ]
    }],
    outline: [[3752.45, -1530.27], [3750.46, -1523.22], [3757.43, -1521.25], [3758.05, -1523.45], [3761.49, -1522.48], [3762.86, -1527.33]],
    doors: [
      { on: [[3758.06, -1523.45], [3761.49, -1522.48]], s: 1.78, w: 2.66, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[3752.45, -1530.27], [3750.46, -1523.22]], s: 3.66, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of about 1900 at Flüelapassstrasse 7.1 under a saddle roof (ridge 178.5; batch 0 of 11/1772/1021, 124 m²) dug
    // into the slope, with a flat-roofed shed along its north-west side (batch 1, 61 m², its roof at the ground uphill).
    // No photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a
    // rubble foot and a hay door are guessed after the farms and houses of Usser, Mittel and Inner Pedra along the pass
    // road (about 1700–1760 m: Walser log houses, barns of dark boards, chalets and houses of today).
    id: 'w960705450', name: 'the barn at Flüelapassstrasse 7.1',
    exclude: [{ x: 4057.5, z: -1403.9, r: 3 }, { x: 4062.1, z: -1408.2, r: 3 }],
    floor: 165.66, storey: 2.8, base: 164.61, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 168.46, colour: C.barn },
    winUpTo: 168.46,
    parts: [
      { ring: [[4055.48, -1410.98], [4055.61, -1410.88], [4053.94, -1408.92], [4064.09, -1400.31], [4061.18, -1396.88], [4050.91, -1405.6]], roof: 0 },
      { ring: [[4059.96, -1416.01], [4053.94, -1408.92], [4064.11, -1400.29], [4070.13, -1407.39]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [4055.61, 172.26, -1410.88, 4055.48, 172.26, -1410.98, 4053.94, 172.19, -1408.92],
        [4064.09, 172.19, -1400.31, 4063.9, 172.19, -1400.47, 4061.18, 172.06, -1396.88],
        [4061.18, 172.06, -1396.88, 4063.9, 172.19, -1400.47, 4050.91, 172.06, -1405.6],
        [4063.9, 172.19, -1400.47, 4054.01, 172.19, -1408.86, 4050.91, 172.06, -1405.6],
        [4054.01, 172.19, -1408.86, 4053.94, 172.19, -1408.92, 4050.91, 172.06, -1405.6],
        [4053.94, 172.19, -1408.92, 4055.48, 172.26, -1410.98, 4050.91, 172.06, -1405.6]
      ]
    }, {
      skin: 'slate',
      tris: [
        [4056.08, 178.46, -1412.98, 4056.84, 178.46, -1412.33, 4059.85, 176.96, -1417.42],
        [4059.85, 176.96, -1417.42, 4056.84, 178.46, -1412.33, 4071.54, 176.96, -1407.5],
        [4056.84, 178.46, -1412.33, 4067.01, 178.46, -1403.7, 4071.54, 176.96, -1407.5],
        [4071.54, 176.96, -1407.5, 4067.01, 178.46, -1403.7, 4067.77, 178.46, -1403.06],
        [4067.77, 178.46, -1403.06, 4067.01, 178.46, -1403.7, 4064.23, 176.96, -1398.88],
        [4067.01, 178.46, -1403.7, 4056.84, 178.46, -1412.33, 4064.23, 176.96, -1398.88],
        [4064.23, 176.96, -1398.88, 4056.84, 178.46, -1412.33, 4052.53, 176.96, -1408.8],
        [4056.84, 178.46, -1412.33, 4056.08, 178.46, -1412.98, 4052.53, 176.96, -1408.8]
      ]
    }],
    outline: [[4059.96, -1416.01], [4055.61, -1410.88], [4055.48, -1410.98], [4050.91, -1405.6], [4061.18, -1396.88], [4064.09, -1400.31], [4064.11, -1400.29], [4070.13, -1407.39]],
    doors: [
      { on: [[4070.13, -1407.39], [4059.96, -1416.01]], s: 6.67, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[4050.91, -1405.6], [4061.18, -1396.88]], s: 6.74, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of 1999 at Flüelapassstrasse 7 (Wohnhaus in the register, two storeys; three over the ground on its lower
    // side) under a roof of several ridges (ridge 190.5; batch 1 of 11/1773/1021, 271 m²). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): white render under a storey of larch, dark
    // frames and timber balconies to the valley are guessed after the farms and houses of Usser, Mittel and Inner Pedra
    // along the pass road (about 1700–1760 m: Walser log houses, barns of dark boards, chalets and houses of today).
    id: 'w1204913843', name: 'the house at Flüelapassstrasse 7',
    exclude: [{ x: 4130.4, z: -1402.7, r: 3 }],
    floor: 176.22, storey: 2.7, base: 175.17, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 184.32, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[4119.71, -1405.01], [4121.5, -1405.93], [4120.02, -1408.8], [4122.79, -1410.22], [4129.46, -1413.05], [4130.12, -1412.71], [4131.4, -1410.2], [4137.79, -1413.48], [4140.89, -1407.46], [4137.63, -1405.79], [4138.7, -1403.7], [4133.37, -1400.96], [4135.66, -1396.49], [4131.48, -1393.36], [4126.5, -1391.79]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [4134.46, 187.5, -1401.51, 4133.4, 187.91, -1400.97, 4134.71, 187.43, -1400.52],
        [4133.4, 187.91, -1400.97, 4135.07, 187.84, -1401.83, 4137.04, 190.14, -1409.13],
        [4135.07, 187.84, -1401.83, 4138.52, 188.81, -1406.24, 4137.04, 190.14, -1409.13],
        [4138.52, 188.81, -1406.24, 4139.31, 188.78, -1406.65, 4137.04, 190.14, -1409.13],
        [4139.31, 188.78, -1406.65, 4139.98, 189.53, -1409.22, 4137.04, 190.14, -1409.13],
        [4139.98, 189.53, -1409.22, 4139.46, 190.01, -1410.25, 4137.04, 190.14, -1409.13],
        [4139.46, 190.01, -1410.25, 4139.39, 190.07, -1410.38, 4137.04, 190.14, -1409.13],
        [4139.39, 190.07, -1410.38, 4137.9, 188.75, -1413.27, 4137.04, 190.14, -1409.13],
        [4137.04, 190.14, -1409.13, 4137.9, 188.75, -1413.27, 4132.98, 188.65, -1411.01],
        [4131.2, 188.55, -1410.6, 4132.98, 188.65, -1411.01, 4131.84, 188.22, -1411.55],
        [4131.84, 188.22, -1411.55, 4132.98, 188.65, -1411.01, 4138.23, 188.22, -1414.83],
        [4132.98, 188.65, -1411.01, 4137.9, 188.75, -1413.27, 4138.23, 188.22, -1414.83],
        [4138.23, 188.22, -1414.83, 4137.9, 188.75, -1413.27, 4140.27, 190.04, -1410.86],
        [4137.9, 188.75, -1413.27, 4139.39, 190.07, -1410.38, 4140.27, 190.04, -1410.86],
        [4139.39, 190.07, -1410.38, 4139.46, 190.01, -1410.25, 4140.27, 190.04, -1410.86],
        [4140.27, 190.04, -1410.86, 4139.46, 190.01, -1410.25, 4140.36, 189.96, -1410.67],
        [4139.46, 190.01, -1410.25, 4139.98, 189.53, -1409.22, 4140.36, 189.96, -1410.67],
        [4140.36, 189.96, -1410.67, 4139.98, 189.53, -1409.22, 4142.23, 188.4, -1407.03],
        [4139.98, 189.53, -1409.22, 4139.31, 188.78, -1406.65, 4142.23, 188.4, -1407.03],
        [4142.23, 188.4, -1407.03, 4139.31, 188.78, -1406.65, 4138.98, 188.4, -1405.35],
        [4139.31, 188.78, -1406.65, 4138.52, 188.81, -1406.24, 4138.98, 188.4, -1405.35],
        [4138.52, 188.81, -1406.24, 4135.07, 187.84, -1401.83, 4138.98, 188.4, -1405.35],
        [4140.05, 187.43, -1403.26, 4138.98, 188.4, -1405.35, 4134.71, 187.43, -1400.52],
        [4138.98, 188.4, -1405.35, 4135.07, 187.84, -1401.83, 4134.71, 187.43, -1400.52],
        [4135.07, 187.84, -1401.83, 4133.4, 187.91, -1400.97, 4134.71, 187.43, -1400.52],
        [4134.71, 187.43, -1400.52, 4133.4, 187.91, -1400.97, 4136.93, 187.42, -1396.2],
        [4136.93, 187.42, -1396.2, 4133.4, 187.91, -1400.97, 4131.94, 190.49, -1392.46],
        [4130.63, 188.04, -1411.71, 4129.98, 187.38, -1412.78, 4128.86, 187.77, -1411.94],
        [4129.98, 187.38, -1412.78, 4129.14, 187.47, -1412.91, 4128.86, 187.77, -1411.94],
        [4120.15, 188.19, -1406.36, 4122.82, 190.49, -1410.24, 4118.67, 188.19, -1409.24],
        [4118.67, 188.19, -1409.24, 4122.82, 190.49, -1410.24, 4122.36, 190.49, -1411.13],
        [4122.82, 190.49, -1410.24, 4128.86, 187.77, -1411.94, 4122.36, 190.49, -1411.13],
        [4128.86, 187.77, -1411.94, 4129.14, 187.47, -1412.91, 4122.36, 190.49, -1411.13],
        [4122.36, 190.49, -1411.13, 4129.14, 187.47, -1412.91, 4129.51, 187.07, -1414.15],
        [4129.14, 187.47, -1412.91, 4129.98, 187.38, -1412.78, 4129.51, 187.07, -1414.15],
        [4129.51, 187.07, -1414.15, 4129.98, 187.38, -1412.78, 4130.86, 187.07, -1413.45],
        [4129.98, 187.38, -1412.78, 4130.63, 188.04, -1411.71, 4130.86, 187.07, -1413.45],
        [4130.86, 187.07, -1413.45, 4130.63, 188.04, -1411.71, 4131.84, 188.22, -1411.55],
        [4131.84, 188.22, -1411.55, 4130.63, 188.04, -1411.71, 4131.2, 188.55, -1410.6],
        [4131.2, 188.55, -1410.6, 4130.63, 188.04, -1411.71, 4130.48, 188.92, -1409.54],
        [4130.63, 188.04, -1411.71, 4128.86, 187.77, -1411.94, 4130.48, 188.92, -1409.54],
        [4130.48, 188.92, -1409.54, 4128.86, 187.77, -1411.94, 4126.33, 190.49, -1403.39],
        [4128.86, 187.77, -1411.94, 4122.82, 190.49, -1410.24, 4126.33, 190.49, -1403.39],
        [4122.82, 190.49, -1410.24, 4120.15, 188.19, -1406.36, 4126.33, 190.49, -1403.39],
        [4120.15, 188.19, -1406.36, 4118.36, 187.08, -1405.44, 4126.33, 190.49, -1403.39],
        [4118.36, 187.08, -1405.44, 4125.99, 187.08, -1390.58, 4126.33, 190.49, -1403.39],
        [4125.99, 187.08, -1390.58, 4131.94, 190.49, -1392.46, 4126.33, 190.49, -1403.39],
        [4131.94, 190.49, -1392.46, 4133.4, 187.91, -1400.97, 4126.33, 190.49, -1403.39],
        [4133.4, 187.91, -1400.97, 4137.04, 190.14, -1409.13, 4126.33, 190.49, -1403.39],
        [4126.33, 190.49, -1403.39, 4137.04, 190.14, -1409.13, 4130.48, 188.92, -1409.54],
        [4137.04, 190.14, -1409.13, 4132.98, 188.65, -1411.01, 4130.48, 188.92, -1409.54],
        [4132.98, 188.65, -1411.01, 4131.2, 188.55, -1410.6, 4130.48, 188.92, -1409.54],
        [4131.84, 188.22, -1411.55, 4130.95, 188.29, -1411.09, 4132.09, 188.15, -1410.56],
        [4132.09, 188.15, -1410.56, 4130.95, 188.29, -1411.09, 4131.4, 188.2, -1410.2]
      ]
    }],
    steps: [
      [4131.84, 188.22, -1411.55, 4126.33, 190.49, -1403.39, 4131.2, 188.55, -1410.6],
      [4126.33, 190.49, -1403.39, 4130.48, 188.92, -1409.54, 4131.2, 188.55, -1410.6]
    ],
    outline: [[4119.71, -1405.01], [4121.5, -1405.93], [4120.02, -1408.8], [4122.79, -1410.22], [4129.46, -1413.05], [4130.12, -1412.71], [4131.4, -1410.2], [4137.79, -1413.48], [4140.89, -1407.46], [4137.63, -1405.79], [4138.7, -1403.7], [4133.37, -1400.96], [4135.66, -1396.49], [4131.48, -1393.36], [4126.5, -1391.79]],
    balconies: [
      { on: [[4126.5, -1391.79], [4131.48, -1393.36]], s0: 0.5, s1: 3, floors: [178.92], depth: 1.4, rail: 'timber' },
      { on: [[4126.5, -1391.79], [4131.48, -1393.36]], s0: 0.5, s1: 4.5, floors: [181.62, 184.32], depth: 1.4, rail: 'timber' },
      { on: [[4131.48, -1393.36], [4135.66, -1396.49]], s0: 0.5, s1: 4.5, floors: [184.32], depth: 1.4, rail: 'timber' },
      { on: [[4133.37, -1400.96], [4138.7, -1403.7]], s0: 0.5, s1: 5.25, floors: [184.32], depth: 1.4, rail: 'timber' },
      { on: [[4119.71, -1405.01], [4126.5, -1391.79]], s0: 10.75, s1: 14.25, floors: [181.62], depth: 1.4, rail: 'timber' },
      { on: [[4119.71, -1405.01], [4126.5, -1391.79]], s0: 0.5, s1: 14.25, floors: [184.32], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[4131.48, -1393.36], [4135.66, -1396.49]], s: 2.61, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ],
    chimneys: [[4129.39, -1399.41, 191.39]]
  },
  {
    // A house at Flüelapassstrasse 11 (two storeys in the register) under a saddle roof (ridge 196.2; batch 13 of
    // 11/1773/1021, 90 m²) with a porch under a roof of its own on its east (batch 10, 10 m²; OpenStreetMap's w1526297395,
    // drawn apart, in no list). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): off-white render under a storey of larch, brown shutters and timber balconies are guessed after the farms
    // and houses of Usser, Mittel and Inner Pedra along the pass road (about 1700–1760 m: Walser log houses, barns of dark
    // boards, chalets and houses of today).
    id: 'w960705447', name: 'the house at Flüelapassstrasse 11',
    exclude: [{ x: 4133.3, z: -1438.6, r: 3 }, { x: 4137.3, z: -1442.3, r: 3 }],
    floor: 185.77, storey: 2.73, base: 184.72, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1526297395'],
    timber: { from: 191.23, colour: C.larch },
    parts: [
      { ring: [[4139.99, -1439.12], [4133.22, -1431.89], [4126.61, -1438.08], [4133.38, -1445.31]], roof: 0 },
      { ring: [[4136.72, -1446.36], [4141.53, -1441.86], [4139.44, -1439.64]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [4133.34, 193.97, -1446.72, 4136.64, 196.18, -1442.27, 4137.32, 196.18, -1442.99],
        [4137.32, 196.18, -1442.99, 4136.64, 196.18, -1442.27, 4141.4, 193.92, -1439.17],
        [4136.64, 196.18, -1442.27, 4129.86, 196.18, -1435.03, 4141.4, 193.92, -1439.17],
        [4141.4, 193.92, -1439.17, 4129.86, 196.18, -1435.03, 4133.26, 193.92, -1430.48],
        [4133.26, 193.92, -1430.48, 4129.86, 196.18, -1435.03, 4129.18, 196.18, -1434.3],
        [4129.18, 196.18, -1434.3, 4129.86, 196.18, -1435.03, 4125.2, 193.97, -1438.03],
        [4129.86, 196.18, -1435.03, 4136.64, 196.18, -1442.27, 4125.2, 193.97, -1438.03],
        [4136.64, 196.18, -1442.27, 4133.34, 193.97, -1446.72, 4125.2, 193.97, -1438.03]
      ]
    }, {
      skin: 'roof',
      tris: [
        [4133.8, 196.09, -1446.35, 4133.77, 196.1, -1446.32, 4134.53, 196.09, -1445.66],
        [4133.77, 196.1, -1446.32, 4134.5, 196.1, -1445.63, 4134.53, 196.09, -1445.66],
        [4134.53, 196.09, -1445.66, 4134.5, 196.1, -1445.63, 4135.35, 196.09, -1444.89],
        [4134.5, 196.1, -1445.63, 4140.12, 196.1, -1440.37, 4135.35, 196.09, -1444.89],
        [4138.55, 195.69, -1437.58, 4138.73, 195.69, -1437.41, 4139.99, 195.97, -1439.12],
        [4138.73, 195.69, -1437.41, 4140.85, 196.1, -1439.68, 4139.99, 195.97, -1439.12],
        [4140.85, 196.1, -1439.68, 4140.12, 196.1, -1440.37, 4139.99, 195.97, -1439.12],
        [4139.99, 195.97, -1439.12, 4140.12, 196.1, -1440.37, 4139.44, 195.97, -1439.64],
        [4140.12, 196.1, -1440.37, 4134.5, 196.1, -1445.63, 4139.44, 195.97, -1439.64],
        [4139.44, 195.97, -1439.64, 4134.5, 196.1, -1445.63, 4133.82, 195.97, -1444.9],
        [4133.82, 195.97, -1444.9, 4134.5, 196.1, -1445.63, 4133.38, 195.97, -1445.31],
        [4131.94, 195.69, -1443.77, 4133.38, 195.97, -1445.31, 4131.65, 195.69, -1444.05],
        [4131.65, 195.69, -1444.05, 4133.38, 195.97, -1445.31, 4133.77, 196.1, -1446.32],
        [4133.38, 195.97, -1445.31, 4134.5, 196.1, -1445.63, 4133.77, 196.1, -1446.32],
        [4135.35, 196.09, -1444.89, 4140.12, 196.1, -1440.37, 4136.72, 195.82, -1446.36],
        [4136.72, 195.82, -1446.36, 4140.12, 196.1, -1440.37, 4137.41, 195.69, -1447.09],
        [4137.41, 195.69, -1447.09, 4140.12, 196.1, -1440.37, 4142.94, 195.69, -1441.91],
        [4140.12, 196.1, -1440.37, 4140.85, 196.1, -1439.68, 4142.94, 195.69, -1441.91]
      ]
    }],
    steps: [
      [4133.82, 187.68, -1444.9, 4133.82, 195.97, -1444.9, 4134.53, 187.68, -1445.66],
      [4134.53, 187.68, -1445.66, 4133.82, 195.97, -1444.9, 4134.53, 196.09, -1445.66]
    ],
    outline: [[4133.38, -1445.31], [4126.61, -1438.08], [4133.22, -1431.89], [4139.99, -1439.12]],
    more: [{ id: 'w1526297395', ring: [[4139.44, -1439.64], [4141.53, -1441.86], [4136.72, -1446.36]] }],
    balconies: [
      { on: [[4126.61, -1438.08], [4133.22, -1431.89]], s0: 0.5, s1: 8.5, floors: [188.5, 191.23], depth: 1.3, rail: 'timber' },
      { on: [[4136.72, -1446.36], [4139.44, -1439.64]], s0: 0.5, s1: 6.25, floors: [191.23], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[4139.99, -1439.12], [4133.38, -1445.31]], s: 4.53, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[4135.63, -1443.34, 197]]
  },
  {
    // A shed of 1994 at Flüelapassstrasse 11.1 under a saddle roof (ridge 199.0; batch 7 of 11/1773/1021, 50 m²) behind
    // the house. No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a concrete
    // foot under larch boards and a wide door are guessed.
    id: 'w1204913844', name: 'the shed at Flüelapassstrasse 11.1',
    exclude: [{ x: 4134.8, z: -1449.9, r: 3 }],
    floor: 187.73, storey: 3.11, base: 186.68, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 190.84, colour: C.larch },
    winUpTo: 190.84,
    parts: [
      { ring: [[4139.78, -1449.62], [4134.2, -1454.85], [4129.77, -1450.12], [4135.35, -1444.89]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [4137.13, 198.99, -1452.11, 4132.7, 198.99, -1447.38, 4135.4, 196.98, -1443.48],
        [4135.4, 196.98, -1443.48, 4132.7, 198.99, -1447.38, 4132.01, 198.99, -1446.65],
        [4132.01, 198.99, -1446.65, 4132.7, 198.99, -1447.38, 4128.35, 197.26, -1450.08],
        [4132.7, 198.99, -1447.38, 4137.13, 198.99, -1452.11, 4128.35, 197.26, -1450.08],
        [4128.35, 197.26, -1450.08, 4137.13, 198.99, -1452.11, 4134.15, 197.26, -1456.27],
        [4134.15, 197.26, -1456.27, 4137.13, 198.99, -1452.11, 4137.81, 198.99, -1452.83],
        [4137.81, 198.99, -1452.83, 4137.13, 198.99, -1452.11, 4141.19, 196.98, -1449.67],
        [4137.13, 198.99, -1452.11, 4135.4, 196.98, -1443.48, 4141.19, 196.98, -1449.67]
      ]
    }],
    outline: [[4139.78, -1449.62], [4134.2, -1454.85], [4129.77, -1450.12], [4135.35, -1444.89]],
    doors: [
      { on: [[4139.78, -1449.62], [4134.2, -1454.85]], s: 3.82, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house with a workshop of 1972 at Flüelapassstrasse 9 (Wohnhaus mit Werkstatt, two storeys) under a saddle roof
    // (ridge 197.5; batch 2 of 11/1773/1021, 121 m²). No photograph shows it (Mapillary has no views here; no web search
    // for an unnamed building): cream render under a storey of larch, brown shutters, timber balconies and the workshop's
    // wide door are guessed after the chalets of the 1970s in the farms and houses of Usser, Mittel and Inner Pedra along
    // the pass road (about 1700–1760 m: Walser log houses, barns of dark boards, chalets and houses of today).
    id: 'w960705449', name: 'the house with a workshop at Flüelapassstrasse 9',
    exclude: [{ x: 4143.1, z: -1430.6, r: 3 }],
    floor: 185.69, storey: 3.29, base: 184.64, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 192.27, colour: C.larch },
    parts: [
      { ring: [[4145.06, -1425.4], [4150.84, -1431.53], [4143.6, -1438.35], [4137.82, -1432.22], [4138.38, -1431.7], [4135.34, -1428.47], [4141.46, -1422.71], [4144.5, -1425.93]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [4147.9, 197.51, -1435.67, 4147.22, 197.51, -1434.94, 4152.25, 195.61, -1431.57],
        [4145.1, 195.61, -1423.99, 4152.25, 195.61, -1431.57, 4144.54, 195.86, -1424.52],
        [4152.25, 195.61, -1431.57, 4147.22, 197.51, -1434.94, 4144.54, 195.86, -1424.52],
        [4147.22, 197.51, -1434.94, 4138.4, 197.51, -1425.59, 4144.54, 195.86, -1424.52],
        [4144.54, 195.86, -1424.52, 4138.4, 197.51, -1425.59, 4141.5, 195.86, -1421.29],
        [4141.5, 195.86, -1421.29, 4138.4, 197.51, -1425.59, 4137.71, 197.51, -1424.86],
        [4137.71, 197.51, -1424.86, 4138.4, 197.51, -1425.59, 4133.93, 195.86, -1428.43],
        [4133.93, 195.86, -1428.43, 4138.4, 197.51, -1425.59, 4136.97, 195.86, -1431.65],
        [4138.4, 197.51, -1425.59, 4147.22, 197.51, -1434.94, 4136.97, 195.86, -1431.65],
        [4136.41, 195.61, -1432.18, 4136.97, 195.86, -1431.65, 4143.56, 195.61, -1439.77],
        [4136.97, 195.86, -1431.65, 4147.22, 197.51, -1434.94, 4143.56, 195.61, -1439.77],
        [4147.22, 197.51, -1434.94, 4147.9, 197.51, -1435.67, 4143.56, 195.61, -1439.77]
      ]
    }],
    outline: [[4145.06, -1425.4], [4150.84, -1431.53], [4143.6, -1438.35], [4137.82, -1432.22], [4138.38, -1431.7], [4135.34, -1428.47], [4141.46, -1422.71], [4144.5, -1425.93]],
    balconies: [
      { on: [[4135.34, -1428.47], [4141.46, -1422.71]], s0: 0.5, s1: 7.75, floors: [188.98, 192.27], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[4141.46, -1422.71], [4144.5, -1425.93]], s: 2.21, w: 1.1, colour: [0.22, 0.11, 0.05] },
      { on: [[4135.34, -1428.47], [4141.46, -1422.71]], s: 2.1, w: 2.6, colour: [0.34, 0.35, 0.36], garage: true }
    ],
    chimneys: [[4143.68, -1432.5, 198.41]]
  },
  {
    // A house of 2006 at Flüelapassstrasse 15a (two storeys) under a saddle roof (ridge 204.7; batch 0 of 11/1773/1021,
    // 126 m²) with a flat-roofed garage on its west (batch 12, 64 m²) and two small wings under roofs of their own
    // (batches 11 and 8). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // white render under a storey of larch, dark frames, glass balconies and a garage door are guessed after the houses of
    // today in the farms and houses of Usser, Mittel and Inner Pedra along the pass road (about 1700–1760 m: Walser log
    // houses, barns of dark boards, chalets and houses of today).
    id: 'w960705442', name: 'the house at Flüelapassstrasse 15a',
    exclude: [{ x: 4143.3, z: -1464.8, r: 3 }, { x: 4149.2, z: -1463.2, r: 3 }, { x: 4157, z: -1461.7, r: 3 }, { x: 4152.7, z: -1467.8, r: 3 }],
    floor: 190.17, storey: 3.05, base: 189.12, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 199.32, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[4147.79, -1471.97], [4147.95, -1471.61], [4145.09, -1470.28], [4146.7, -1466.84], [4144.48, -1465.8], [4147.26, -1459.83], [4142.83, -1457.77], [4138.28, -1467.53]], top: 196.93 },
      { ring: [[4149.56, -1460.7], [4147.34, -1459.67], [4144.48, -1465.8], [4146.7, -1466.84]], roof: 0 },
      { ring: [[4157.59, -1464.01], [4158.77, -1461.47], [4155.97, -1460.17], [4154.79, -1462.7]], roof: 1 },
      { ring: [[4160.16, -1465.21], [4155.53, -1475.15], [4145.09, -1470.28], [4149.73, -1460.34]], roof: 2 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [4146.7, 199.06, -1466.84, 4145.92, 201.11, -1462.71, 4148.14, 201.11, -1463.74],
        [4148.14, 201.11, -1463.74, 4145.92, 201.11, -1462.71, 4149.56, 199.08, -1460.7],
        [4154.7, 198.84, -1462.66, 4149.73, 198.84, -1460.34, 4154.84, 198.62, -1462.34],
        [4154.84, 198.62, -1462.34, 4149.73, 198.84, -1460.34, 4146.98, 198.62, -1458.67],
        [4149.73, 198.84, -1460.34, 4149.56, 199.08, -1460.7, 4146.98, 198.62, -1458.67],
        [4149.56, 199.08, -1460.7, 4145.92, 201.11, -1462.71, 4146.98, 198.62, -1458.67],
        [4146.98, 198.62, -1458.67, 4145.92, 201.11, -1462.71, 4145.24, 201.11, -1462.39],
        [4145.24, 201.11, -1462.39, 4145.92, 201.11, -1462.71, 4143.48, 198.61, -1466.17],
        [4145.92, 201.11, -1462.71, 4146.7, 199.06, -1466.84, 4143.48, 198.61, -1466.17],
        [4146.7, 199.06, -1466.84, 4146.38, 198.61, -1467.52, 4143.48, 198.61, -1466.17]
      ]
    }, {
      skin: 'roof',
      tris: [
        [4157.74, 202.77, -1459.89, 4157.32, 202.77, -1460.79, 4155.49, 202.04, -1458.84],
        [4153.88, 202.04, -1462.28, 4155.49, 202.04, -1458.84, 4154.79, 202.33, -1462.7],
        [4155.49, 202.04, -1458.84, 4157.32, 202.77, -1460.79, 4154.79, 202.33, -1462.7],
        [4154.79, 202.33, -1462.7, 4157.32, 202.77, -1460.79, 4156.13, 202.77, -1463.33],
        [4156.13, 202.77, -1463.33, 4157.32, 202.77, -1460.79, 4157.59, 202.32, -1464.01],
        [4158.49, 202.04, -1464.43, 4157.59, 202.32, -1464.01, 4160.1, 202.04, -1460.99],
        [4157.59, 202.32, -1464.01, 4157.32, 202.77, -1460.79, 4160.1, 202.04, -1460.99],
        [4157.32, 202.77, -1460.79, 4157.74, 202.77, -1459.89, 4160.1, 202.04, -1460.99]
      ]
    }, {
      skin: 'roof',
      tris: [
        [4146.43, 204.74, -1465.05, 4147.34, 204.74, -1465.47, 4143.76, 202.77, -1470.76],
        [4143.76, 202.77, -1470.76, 4147.34, 204.74, -1465.47, 4156.01, 202.77, -1476.48],
        [4147.34, 204.74, -1465.47, 4157.77, 204.74, -1470.34, 4156.01, 202.77, -1476.48],
        [4156.01, 202.77, -1476.48, 4157.77, 204.74, -1470.34, 4158.68, 204.74, -1470.76],
        [4158.68, 204.74, -1470.76, 4157.77, 204.74, -1470.34, 4161.49, 202.36, -1464.73],
        [4161.49, 202.36, -1464.73, 4157.77, 204.74, -1470.34, 4149.25, 202.36, -1459.01],
        [4157.77, 204.74, -1470.34, 4147.34, 204.74, -1465.47, 4149.25, 202.36, -1459.01],
        [4147.34, 204.74, -1465.47, 4146.43, 204.74, -1465.05, 4149.25, 202.36, -1459.01]
      ]
    }],
    outline: [[4160.16, -1465.21], [4155.53, -1475.15], [4147.95, -1471.61], [4147.79, -1471.97], [4138.28, -1467.53], [4142.83, -1457.77], [4147.26, -1459.83], [4147.34, -1459.67], [4149.56, -1460.7], [4149.73, -1460.34], [4154.79, -1462.7], [4155.97, -1460.17], [4158.77, -1461.47], [4157.59, -1464.01]],
    balconies: [
      { on: [[4138.28, -1467.53], [4142.83, -1457.77]], s0: 0.5, s1: 10.25, floors: [193.22], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[4138.28, -1467.53], [4142.83, -1457.77]], s: 5.38, w: 1.4, colour: [0.08, 0.085, 0.09] },
      { on: [[4138.28, -1467.53], [4142.83, -1457.77]], s: 2.69, w: 2.6, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  },
  {
    // A small old house at Flüelapassstrasse 13 (Einfamilienhaus of about 1900, one storey; two over the ground on its
    // lower side) under a saddle roof (ridge 196.8; batch 4 of 11/1773/1021, 84 m²), with the stable against its east
    // gable (batch 9, 36 m²; OpenStreetMap's w960705445, drawn apart by OpenStreetMap, in no list of the round (under 50
    // m²); its batch is this house's and would have stood as a blank box: built as part of the house). No photograph shows
    // it (Mapillary has no views here; no web search for an unnamed building): a whitewashed ground floor under dark logs,
    // small windows with brown shutters are guessed after the farms and houses of Usser, Mittel and Inner Pedra along the
    // pass road (about 1700–1760 m: Walser log houses, barns of dark boards, chalets and houses of today).
    id: 'w960705444', name: 'the house at Flüelapassstrasse 13',
    exclude: [{ x: 4157.3, z: -1421.5, r: 3 }, { x: 4152.7, z: -1416.4, r: 3 }],
    floor: 186.56, storey: 2.77, base: 185.51, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w960705445'],
    timber: { from: 189.33, colour: C.logs },
    parts: [
      { ring: [[4154.55, -1422.42], [4158.55, -1427.1], [4162.99, -1423.3], [4159, -1418.65]], roof: 0 },
      { ring: [[4146.13, -1413.4], [4150.88, -1419.67], [4153.77, -1423.08], [4159.18, -1418.5], [4151.62, -1409.58]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [4156.93, 195.98, -1414.69, 4163.78, 195.98, -1422.68, 4160.11, 196.06, -1418.69],
        [4156.77, 195.98, -1414.5, 4156.93, 195.98, -1414.69, 4156.21, 196.28, -1414.99],
        [4156.21, 196.28, -1414.99, 4156.93, 195.98, -1414.69, 4159.18, 196.29, -1418.5],
        [4156.93, 195.98, -1414.69, 4160.01, 196.06, -1418.57, 4159.18, 196.29, -1418.5],
        [4160.01, 196.06, -1418.57, 4160.11, 196.06, -1418.69, 4159.18, 196.29, -1418.5],
        [4159.18, 196.29, -1418.5, 4160.11, 196.06, -1418.69, 4159, 196.38, -1418.65],
        [4159, 196.38, -1418.65, 4160.11, 196.06, -1418.69, 4156.76, 197.54, -1420.54],
        [4160.11, 196.06, -1418.69, 4160.75, 197.54, -1425.21, 4156.76, 197.54, -1420.54],
        [4156.76, 197.54, -1420.54, 4160.75, 197.54, -1425.21, 4156.53, 197.4, -1420.74],
        [4156.53, 197.4, -1420.74, 4160.75, 197.54, -1425.21, 4154.55, 196.24, -1422.42],
        [4153.78, 195.8, -1423.06, 4154.55, 196.24, -1422.42, 4158.44, 195.8, -1428.51],
        [4154.55, 196.24, -1422.42, 4160.75, 197.54, -1425.21, 4158.44, 195.8, -1428.51],
        [4158.44, 195.8, -1428.51, 4160.75, 197.54, -1425.21, 4161.41, 197.54, -1425.97],
        [4163.44, 196.48, -1424.23, 4161.41, 197.54, -1425.97, 4163.15, 196.49, -1423.93],
        [4161.41, 197.54, -1425.97, 4160.75, 197.54, -1425.21, 4163.15, 196.49, -1423.93],
        [4163.15, 196.49, -1423.93, 4160.75, 197.54, -1425.21, 4163.16, 196.32, -1423.26],
        [4160.75, 197.54, -1425.21, 4160.11, 196.06, -1418.69, 4163.16, 196.32, -1423.26],
        [4160.11, 196.06, -1418.69, 4163.78, 195.98, -1422.68, 4163.16, 196.32, -1423.26]
      ]
    }, {
      skin: 'slate',
      tris: [
        [4148.27, 196.84, -1411, 4148.76, 196.84, -1411.57, 4145.06, 195.09, -1413.23],
        [4145.06, 195.09, -1413.23, 4148.76, 196.84, -1411.57, 4150.29, 194.88, -1420.14],
        [4148.76, 196.84, -1411.57, 4156.53, 196.84, -1420.74, 4150.29, 194.88, -1420.14],
        [4150.29, 194.88, -1420.14, 4156.53, 196.84, -1420.74, 4153.68, 194.88, -1424.13],
        [4153.68, 194.88, -1424.13, 4156.53, 196.84, -1420.74, 4157.01, 196.84, -1421.31],
        [4157.01, 196.84, -1421.31, 4156.53, 196.84, -1420.74, 4160.11, 194.98, -1418.69],
        [4160.23, 194.9, -1418.59, 4160.11, 194.98, -1418.69, 4156.93, 194.9, -1414.69],
        [4160.11, 194.98, -1418.69, 4156.53, 196.84, -1420.74, 4156.93, 194.9, -1414.69],
        [4156.93, 194.9, -1414.69, 4156.53, 196.84, -1420.74, 4156.77, 194.9, -1414.5],
        [4156.53, 196.84, -1420.74, 4148.76, 196.84, -1411.57, 4156.77, 194.9, -1414.5],
        [4156.77, 194.9, -1414.5, 4148.76, 196.84, -1411.57, 4151.75, 194.9, -1408.58],
        [4148.76, 196.84, -1411.57, 4148.27, 196.84, -1411, 4151.75, 194.9, -1408.58]
      ]
    }],
    outline: [[4151.62, -1409.58], [4159.18, -1418.5], [4159, -1418.65], [4162.99, -1423.3], [4158.55, -1427.1], [4154.55, -1422.42], [4153.77, -1423.08], [4150.88, -1419.67], [4146.13, -1413.4]],
    doors: [
      { on: [[4158.55, -1427.1], [4154.55, -1422.42]], s: 3.08, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[4159.07, -1421.86, 198.44]]
  },
  {
    // A hunting lodge at Flüelapassstrasse 13.1 (Jagdhütte in the register, one storey) under a saddle roof (ridge 198.3;
    // batch 6 of 11/1773/1021, 51 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): grey weathered logs over a rubble ground floor are guessed after the alp huts and stables high on the
    // valley's slopes (grey weathered logs and boards on rubble feet, roofs of grey slabs).
    id: 'w960705446', name: 'the hunting lodge at Flüelapassstrasse 13.1',
    exclude: [{ x: 4168.2, z: -1424.2, r: 3 }],
    floor: 188.17, storey: 2.8, base: 187.12, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 190.97, colour: C.greyLogs },
    winUpTo: 190.97,
    parts: [
      { ring: [[4172.92, -1424.73], [4168.12, -1429.23], [4162.82, -1423.58], [4167.62, -1419.08]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [4161.99, 196.88, -1424.15, 4165.46, 198.32, -1426.39, 4164.73, 198.32, -1427.07],
        [4164.73, 198.32, -1427.07, 4165.46, 198.32, -1426.39, 4168.07, 196.58, -1430.64],
        [4168.07, 196.58, -1430.64, 4165.46, 198.32, -1426.39, 4174.33, 196.58, -1424.78],
        [4165.46, 198.32, -1426.39, 4170.26, 198.32, -1421.89, 4174.33, 196.58, -1424.78],
        [4174.33, 196.58, -1424.78, 4170.26, 198.32, -1421.89, 4170.99, 198.32, -1421.21],
        [4170.99, 198.32, -1421.21, 4170.26, 198.32, -1421.89, 4167.67, 196.58, -1417.67],
        [4162.4, 196.58, -1422.61, 4167.67, 196.58, -1417.67, 4162.99, 196.9, -1423.3],
        [4167.67, 196.58, -1417.67, 4170.26, 198.32, -1421.89, 4162.99, 196.9, -1423.3],
        [4170.26, 198.32, -1421.89, 4165.46, 198.32, -1426.39, 4162.99, 196.9, -1423.3],
        [4165.46, 198.32, -1426.39, 4161.99, 196.88, -1424.15, 4162.99, 196.9, -1423.3]
      ]
    }],
    outline: [[4172.92, -1424.73], [4168.12, -1429.23], [4162.82, -1423.58], [4167.62, -1419.08]],
    doors: [
      { on: [[4168.12, -1429.23], [4162.82, -1423.58]], s: 3.87, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[4166.31, -1424.36, 199.22]]
  },
  {
    // A holiday hut of 1983 at Flüelapassstrasse 15b (one storey; two over the ground on its lower side) under a saddle
    // roof (ridge 199.7; batch 5 of 11/1773/1021, 41 m²). No photograph shows it (Mapillary has no views here; no web
    // search for an unnamed building): white render under honey logs, green shutters and a timber balcony are guessed
    // after the chalets of the 1980s in the farms and houses of Usser, Mittel and Inner Pedra along the pass road (about
    // 1700–1760 m: Walser log houses, barns of dark boards, chalets and houses of today).
    id: 'w960705443', name: 'the hut at Flüelapassstrasse 15b',
    exclude: [{ x: 4167.2, z: -1449, r: 3 }],
    floor: 189.85, storey: 2.7, base: 188.8, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 195.25, colour: C.honeyLogs },
    parts: [
      { ring: [[4171.72, -1449.62], [4167.49, -1453.55], [4162.6, -1448.29], [4166.83, -1444.36]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [4165.43, 199.68, -1451.33, 4169.66, 199.68, -1447.4, 4173.14, 197.97, -1449.67],
        [4173.14, 197.97, -1449.67, 4169.66, 199.68, -1447.4, 4170.4, 199.68, -1446.72],
        [4170.4, 199.68, -1446.72, 4169.66, 199.68, -1447.4, 4166.88, 197.97, -1442.94],
        [4169.66, 199.68, -1447.4, 4165.43, 199.68, -1451.33, 4166.88, 197.97, -1442.94],
        [4166.88, 197.97, -1442.94, 4165.43, 199.68, -1451.33, 4161.19, 197.97, -1448.24],
        [4161.19, 197.97, -1448.24, 4165.43, 199.68, -1451.33, 4164.7, 199.68, -1452.02],
        [4164.7, 199.68, -1452.02, 4165.43, 199.68, -1451.33, 4167.44, 197.97, -1454.96],
        [4165.43, 199.68, -1451.33, 4173.14, 197.97, -1449.67, 4167.44, 197.97, -1454.96]
      ]
    }],
    outline: [[4171.72, -1449.62], [4167.49, -1453.55], [4162.6, -1448.29], [4166.83, -1444.36]],
    balconies: [
      { on: [[4162.6, -1448.29], [4166.83, -1444.36]], s0: 0.5, s1: 5.25, floors: [192.55, 195.25], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[4162.6, -1448.29], [4166.83, -1444.36]], s: 2.89, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[4169.02, -1449.23, 200.58]]
  },
  {
    // A house of 2011 at Flüelapassstrasse 13a (Einfamilienhaus, two storeys; three over the ground on its lower side)
    // under a saddle roof (ridge 210.3; batch 3 of 11/1773/1021, 157 m²). No photograph shows it (Mapillary has no views
    // here; no web search for an unnamed building): off-white render under a storey of larch, dark frames and glass
    // balconies to the valley are guessed after the houses of today in the farms and houses of Usser, Mittel and Inner
    // Pedra along the pass road (about 1700–1760 m: Walser log houses, barns of dark boards, chalets and houses of today).
    id: 'w960705448', name: 'the house at Flüelapassstrasse 13a',
    exclude: [{ x: 4176.5, z: -1437.5, r: 3 }],
    floor: 190.26, storey: 2.79, base: 189.21, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 204.21, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[4181.33, -1441.12], [4181.26, -1445.67], [4177.68, -1445.61], [4177.74, -1442.23], [4173.96, -1442.13], [4173.99, -1440.16], [4171.32, -1440.1], [4171.42, -1433.93], [4169.73, -1433.94], [4169.81, -1429.36], [4181.56, -1429.55], [4181.5, -1433.45], [4183.37, -1433.49], [4183.25, -1441.16]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [4184.33, 210.32, -1436.03, 4183.33, 210.32, -1436.01, 4184.39, 209.11, -1432.51],
        [4184.39, 209.11, -1432.51, 4183.33, 210.32, -1436.01, 4182.51, 209.1, -1432.47],
        [4183.33, 210.32, -1436.01, 4171.39, 210.32, -1435.81, 4182.51, 209.1, -1432.47],
        [4168.72, 210.03, -1434.94, 4168.83, 207.76, -1428.34, 4170.41, 210.02, -1434.93],
        [4168.83, 207.76, -1428.34, 4182.58, 207.76, -1428.57, 4170.41, 210.02, -1434.93],
        [4182.58, 207.76, -1428.57, 4182.51, 209.1, -1432.47, 4170.41, 210.02, -1434.93],
        [4182.51, 209.1, -1432.47, 4171.39, 210.32, -1435.81, 4170.41, 210.02, -1434.93],
        [4170.41, 210.02, -1434.93, 4171.39, 210.32, -1435.81, 4170.39, 210.32, -1435.8],
        [4170.39, 210.32, -1435.8, 4171.39, 210.32, -1435.81, 4170.3, 208.72, -1441.08],
        [4170.3, 208.72, -1441.08, 4171.39, 210.32, -1435.81, 4172.98, 208.71, -1441.13],
        [4171.39, 210.32, -1435.81, 4183.33, 210.32, -1436.01, 4172.98, 208.71, -1441.13],
        [4172.94, 208.12, -1443.1, 4172.98, 208.71, -1441.13, 4176.72, 208.11, -1443.2],
        [4172.98, 208.71, -1441.13, 4183.33, 210.32, -1436.01, 4176.72, 208.11, -1443.2],
        [4176.67, 207.08, -1446.6, 4176.72, 208.11, -1443.2, 4182.24, 207.08, -1446.69],
        [4182.24, 207.08, -1446.69, 4176.72, 208.11, -1443.2, 4182.31, 208.46, -1442.14],
        [4176.72, 208.11, -1443.2, 4183.33, 210.32, -1436.01, 4182.31, 208.46, -1442.14],
        [4182.31, 208.46, -1442.14, 4183.33, 210.32, -1436.01, 4184.23, 208.46, -1442.18],
        [4183.33, 210.32, -1436.01, 4184.33, 210.32, -1436.03, 4184.23, 208.46, -1442.18]
      ]
    }],
    outline: [[4181.33, -1441.12], [4181.26, -1445.67], [4177.68, -1445.61], [4177.74, -1442.23], [4173.96, -1442.13], [4173.99, -1440.16], [4171.32, -1440.1], [4171.42, -1433.93], [4169.73, -1433.94], [4169.81, -1429.36], [4181.56, -1429.55], [4181.5, -1433.45], [4183.37, -1433.49], [4183.25, -1441.16]],
    balconies: [
      { on: [[4171.32, -1440.1], [4171.42, -1433.93]], s0: 0.5, s1: 5.5, floors: [195.84, 198.63, 201.42, 204.21], depth: 1.6, rail: 'glass' },
      { on: [[4171.32, -1440.1], [4171.42, -1433.93]], s0: 1.5, s1: 5.5, floors: [207], depth: 1.6, rail: 'glass' },
      { on: [[4169.73, -1433.94], [4169.81, -1429.36]], s0: 0.5, s1: 4, floors: [193.05, 195.84, 198.63, 201.42, 204.21], depth: 1.6, rail: 'glass' },
      { on: [[4169.81, -1429.36], [4181.56, -1429.55]], s0: 0.5, s1: 3.25, floors: [193.05], depth: 1.6, rail: 'glass' },
      { on: [[4169.81, -1429.36], [4181.56, -1429.55]], s0: 0.5, s1: 11.25, floors: [195.84, 198.63, 201.42, 204.21], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[4177.68, -1445.61], [4177.74, -1442.23]], s: 1.69, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A barn of 1925 at Flüelapassstrasse 17a under a steep saddle roof (ridge 215.3; batch 1 of 11/1774/1021, 36 m²) on
    // the slope above the road. No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): dark boards over a rubble foot and a hay door are guessed after the farms and houses of Usser, Mittel and
    // Inner Pedra along the pass road (about 1700–1760 m: Walser log houses, barns of dark boards, chalets and houses of
    // today).
    id: 'w328282306', name: 'the barn at Flüelapassstrasse 17a',
    exclude: [{ x: 4279.7, z: -1420.1, r: 3 }],
    floor: 201.48, storey: 3.27, base: 200.43, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 204.75, colour: C.barn },
    winUpTo: 204.75,
    parts: [
      { ring: [[4277.9, -1415.62], [4282, -1415.84], [4281.54, -1424.52], [4277.44, -1424.31]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [4281.97, 212.11, -1416.39, 4279.96, 215.26, -1420.1, 4277.88, 211.96, -1415.99],
        [4277.88, 211.96, -1415.99, 4279.96, 215.26, -1420.1, 4276.92, 211.25, -1424.78],
        [4279.96, 215.26, -1420.1, 4279.73, 215.26, -1424.43, 4276.92, 211.25, -1424.78],
        [4276.92, 211.25, -1424.78, 4279.73, 215.26, -1424.43, 4279.7, 215.26, -1424.93],
        [4279.7, 215.26, -1424.93, 4279.73, 215.26, -1424.43, 4282.02, 211.25, -1425.05],
        [4279.73, 215.26, -1424.43, 4279.96, 215.26, -1420.1, 4282.02, 211.25, -1425.05],
        [4279.96, 215.26, -1420.1, 4281.97, 212.11, -1416.39, 4282.02, 211.25, -1425.05],
        [4282.02, 211.25, -1425.05, 4281.97, 212.11, -1416.39, 4282.52, 211.25, -1415.37],
        [4281.97, 212.11, -1416.39, 4277.88, 211.96, -1415.99, 4282.52, 211.25, -1415.37],
        [4282.52, 211.25, -1415.37, 4277.88, 211.96, -1415.99, 4277.42, 211.25, -1415.1],
        [4277.88, 211.96, -1415.99, 4276.92, 211.25, -1424.78, 4277.42, 211.25, -1415.1]
      ]
    }],
    outline: [[4277.9, -1415.62], [4282, -1415.84], [4281.54, -1424.52], [4277.44, -1424.31]],
    doors: [
      { on: [[4277.9, -1415.62], [4282, -1415.84]], s: 2.05, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[4277.44, -1424.31], [4277.9, -1415.62]], s: 4.35, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A farmhouse of about 1900 at Flüelapassstrasse 17 (Einfamilienhaus, two storeys) under a saddle roof (ridge 198.8;
    // batch 1 of 11/1774/1020, 151 m²) by the pass road, its stable on its east under the same ridge (batch 0 of
    // 11/1775/1020, 84 m²: dark boards, a hay door) and a shed against its north wall (batch 0 of 11/1774/1020, 44 m²;
    // OpenStreetMap's w328282305, drawn apart by OpenStreetMap, in no list of the round (under 50 m²); its batch is this
    // house's and would have stood as a blank box: built as part of the farm, in boards). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): a whitewashed ground floor under dark logs,
    // small windows with green shutters and a carved balcony to the valley are guessed after the farms and houses of
    // Usser, Mittel and Inner Pedra along the pass road (about 1700–1760 m: Walser log houses, barns of dark boards,
    // chalets and houses of today).
    id: 'w328282304', name: 'the farmhouse at Flüelapassstrasse 17',
    exclude: [{ x: 4429.8, z: -1345.6, r: 3 }, { x: 4429, z: -1354.7, r: 3 }, { x: 4439.8, z: -1348.8, r: 3 }],
    floor: 187.11, storey: 2.97, base: 186.06, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w328282305'],
    timber: { from: 190.08, colour: C.logs },
    parts: [
      { ring: [[4436.82, -1347.62], [4435.5, -1338.56], [4422.84, -1340.42], [4424.61, -1352.54], [4433.8, -1351.19]], roof: 0 },
      { ring: [[4424.61, -1352.54], [4425.37, -1357.69], [4433.67, -1356.47], [4432.92, -1351.32]], roof: 1, closed: true, colour: C.barn, timber: 'all' },
      { ring: [[4436.39, -1344.66], [4444.73, -1343.44], [4445.61, -1349.46], [4444.03, -1349.69], [4444.58, -1353.4], [4438.8, -1354.24], [4438.26, -1350.54], [4433.8, -1351.19]], roof: 2, closed: true, colour: C.barn, timber: 'all' }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [4436.38, 198.85, -1344.58, 4423.72, 198.85, -1346.43, 4435.92, 196.19, -1338],
        [4435.92, 196.19, -1338, 4423.72, 198.85, -1346.43, 4422.27, 196.19, -1340],
        [4422.27, 196.19, -1340, 4423.72, 198.85, -1346.43, 4423.22, 198.85, -1346.51],
        [4423.22, 198.85, -1346.51, 4423.72, 198.85, -1346.43, 4424.19, 196.19, -1353.1],
        [4433.38, 196.19, -1351.76, 4424.19, 196.19, -1353.1, 4433.31, 196.39, -1351.26],
        [4433.8, 196.39, -1351.19, 4433.31, 196.39, -1351.26, 4433.35, 197.62, -1348.13],
        [4433.31, 196.39, -1351.26, 4424.19, 196.19, -1353.1, 4433.35, 197.62, -1348.13],
        [4424.19, 196.19, -1353.1, 4423.72, 198.85, -1346.43, 4433.35, 197.62, -1348.13],
        [4423.72, 198.85, -1346.43, 4436.38, 198.85, -1344.58, 4433.35, 197.62, -1348.13],
        [4433.35, 197.62, -1348.13, 4436.38, 198.85, -1344.58, 4434.25, 197.62, -1348],
        [4434.25, 197.62, -1348, 4436.38, 198.85, -1344.58, 4436.82, 197.62, -1347.62],
        [4437.32, 197.62, -1347.55, 4436.82, 197.62, -1347.62, 4436.87, 198.85, -1344.51],
        [4436.82, 197.62, -1347.62, 4436.38, 198.85, -1344.58, 4436.87, 198.85, -1344.51],
        [4436.38, 198.85, -1344.58, 4435.92, 196.19, -1338, 4436.87, 198.85, -1344.51]
      ]
    }, {
      skin: 'slate',
      tris: [
        [4424.35, 198.91, -1350.75, 4424.61, 198.23, -1352.54, 4423.86, 198.91, -1350.82],
        [4423.86, 198.91, -1350.82, 4424.61, 198.23, -1352.54, 4424.94, 196.09, -1358.25],
        [4424.94, 196.09, -1358.25, 4424.61, 198.23, -1352.54, 4434.24, 196.09, -1356.89],
        [4424.61, 198.23, -1352.54, 4432.92, 198.23, -1351.32, 4434.24, 196.09, -1356.89],
        [4432.92, 198.23, -1351.32, 4433.41, 198.23, -1351.25, 4434.24, 196.09, -1356.89]
      ]
    }, {
      skin: 'slate',
      tris: [
        [4445.16, 198.79, -1346.4, 4437.32, 198.79, -1347.55, 4436.39, 197.61, -1344.66],
        [4436.39, 197.61, -1344.66, 4437.32, 198.79, -1347.55, 4436.83, 198.79, -1347.62],
        [4433.35, 198.79, -1348.13, 4434.25, 198.79, -1348, 4433.8, 197.56, -1351.19],
        [4433.31, 197.56, -1351.26, 4433.8, 197.56, -1351.19, 4433.38, 197.36, -1351.76],
        [4433.38, 197.36, -1351.76, 4433.8, 197.56, -1351.19, 4437.84, 197.36, -1351.1],
        [4433.8, 197.56, -1351.19, 4434.25, 198.79, -1348, 4437.84, 197.36, -1351.1],
        [4434.25, 198.79, -1348, 4436.83, 198.79, -1347.62, 4437.84, 197.36, -1351.1],
        [4436.83, 198.79, -1347.62, 4437.32, 198.79, -1347.55, 4437.84, 197.36, -1351.1],
        [4437.84, 197.36, -1351.1, 4437.32, 198.79, -1347.55, 4438.33, 197.36, -1351.03],
        [4438.33, 197.36, -1351.03, 4437.32, 198.79, -1347.55, 4444.11, 197.36, -1350.18],
        [4437.32, 198.79, -1347.55, 4445.16, 198.79, -1346.4, 4444.11, 197.36, -1350.18],
        [4437.84, 197.36, -1351.1, 4438.33, 197.36, -1351.03, 4438.38, 196.4, -1354.81],
        [4438.33, 197.36, -1351.03, 4444.11, 197.36, -1350.18, 4438.38, 196.4, -1354.81],
        [4438.38, 196.4, -1354.81, 4444.11, 197.36, -1350.18, 4445.14, 196.4, -1353.82],
        [4445.14, 196.4, -1353.82, 4444.11, 197.36, -1350.18, 4444.6, 197.36, -1350.11],
        [4444.11, 197.36, -1350.18, 4445.16, 198.79, -1346.4, 4444.6, 197.36, -1350.11],
        [4444.6, 197.36, -1350.11, 4445.16, 198.79, -1346.4, 4446.18, 197.36, -1349.88],
        [4446.18, 197.36, -1349.88, 4445.16, 198.79, -1346.4, 4445.66, 198.79, -1346.33],
        [4445.66, 198.79, -1346.33, 4445.16, 198.79, -1346.4, 4445.15, 197.41, -1342.87],
        [4445.16, 198.79, -1346.4, 4436.39, 197.61, -1344.66, 4445.15, 197.41, -1342.87],
        [4436.39, 197.61, -1344.66, 4436.32, 197.41, -1344.16, 4445.15, 197.41, -1342.87]
      ]
    }],
    outline: [[4432.92, -1351.32], [4433.67, -1356.47], [4425.37, -1357.69], [4422.84, -1340.42], [4435.5, -1338.56], [4436.39, -1344.66], [4444.73, -1343.44], [4445.61, -1349.46], [4444.03, -1349.69], [4444.58, -1353.4], [4438.8, -1354.24], [4438.26, -1350.54]],
    balconies: [
      { on: [[4422.84, -1340.42], [4435.5, -1338.56]], s0: 0.5, s1: 12.25, floors: [190.08, 193.05], depth: 1.1, rail: 'carved' },
      { on: [[4436.39, -1344.66], [4444.73, -1343.44]], s0: 0.5, s1: 7.75, floors: [190.08, 193.05], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[4436.39, -1344.66], [4444.73, -1343.44]], s: 4.21, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[4437.53, -1346.61, 199.69]]
  },
  {
    // A barn of 1935 at Dischmastrasse 84.2 under a saddle roof (ridge 182.0; batch 0 of 11/1775/975, 216 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot and a hay door are guessed after the farms along the Dischmastrasse in the Dischma (barns of dark boards on
    // rubble feet).
    id: 'w314873981', name: 'the barn at Dischmastrasse 84.2',
    exclude: [{ x: 4717.3, z: 3556.3, r: 3 }],
    floor: 169.59, storey: 2.98, base: 168.54, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 172.57, colour: C.barn },
    winUpTo: 172.57,
    parts: [
      { ring: [[4727.06, 3559.75], [4720.61, 3546.51], [4707.4, 3552.96], [4713.86, 3566.19]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [4709.73, 182.03, 3560.02, 4710.63, 182.03, 3559.58, 4706.06, 178.87, 3552.5],
        [4706.06, 178.87, 3552.5, 4710.63, 182.03, 3559.58, 4721.07, 178.87, 3545.17],
        [4710.63, 182.03, 3559.58, 4723.84, 182.03, 3553.14, 4721.07, 178.87, 3545.17],
        [4721.07, 178.87, 3545.17, 4723.84, 182.03, 3553.14, 4724.74, 182.03, 3552.7],
        [4724.74, 182.03, 3552.7, 4723.84, 182.03, 3553.14, 4728.4, 178.45, 3560.21],
        [4723.84, 182.03, 3553.14, 4710.63, 182.03, 3559.58, 4728.4, 178.45, 3560.21],
        [4728.4, 178.45, 3560.21, 4710.63, 182.03, 3559.58, 4713.39, 178.45, 3567.53],
        [4710.63, 182.03, 3559.58, 4709.73, 182.03, 3560.02, 4713.39, 178.45, 3567.53]
      ]
    }],
    outline: [[4727.06, 3559.75], [4720.61, 3546.51], [4707.4, 3552.96], [4713.86, 3566.19]],
    doors: [
      { on: [[4720.61, 3546.51], [4707.4, 3552.96]], s: 7.35, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[4727.06, 3559.75], [4720.61, 3546.51]], s: 7.36, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of 1937 at Dischmastrasse 86 (one storey in the register; two over the ground on its lower side) under a
    // saddle roof (ridge 181.4; batch 0 of 11/1775/974, 94 m², no OpenStreetMap footprint over its middle). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): a whitewashed ground floor under dark
    // logs, small windows with green shutters are guessed after the farms along the Dischmastrasse in the Dischma (barns
    // of dark boards on rubble feet).
    id: 'w314873984', name: 'the house at Dischmastrasse 86',
    exclude: [{ x: 4738.7, z: 3591.9, r: 3 }],
    floor: 171.69, storey: 3.3, base: 170.64, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 174.99, colour: C.logs },
    parts: [
      { ring: [[4745.05, 3594.27], [4741.01, 3585.48], [4732.21, 3589.52], [4736.25, 3598.32]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [4732.21, 178.66, 3589.52, 4734.22, 181.43, 3593.89, 4741.01, 178.66, 3585.48],
        [4741.01, 178.66, 3585.48, 4734.22, 181.43, 3593.89, 4743.02, 181.43, 3589.85],
        [4743.02, 181.43, 3589.85, 4734.22, 181.43, 3593.89, 4745.05, 179.12, 3594.27],
        [4745.05, 179.12, 3594.27, 4734.22, 181.43, 3593.89, 4736.25, 179.12, 3598.32]
      ]
    }],
    outline: [[4745.05, 3594.27], [4741.01, 3585.48], [4732.21, 3589.52], [4736.25, 3598.32]],
    doors: [
      { on: [[4745.05, 3594.27], [4741.01, 3585.48]], s: 4.84, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[4737.68, 3593.29, 182.33]]
  },
  {
    // A barn of about 1900 at Flüelapassstrasse 19.1 under a saddle roof (ridge 253.9; batch 1 of 11/1777/1019, 37 m²)
    // with a lean-to on its north (batch 0, 13 m², no OpenStreetMap building). No photograph shows it (Mapillary has no
    // views here; no web search for an unnamed building): dark boards over a rubble foot and a hay door are guessed after
    // the farms and huts of Dörfji at the foot of the Pischabahn (about 1800–1850 m: Walser log houses on rubble feet,
    // barns of dark boards).
    id: 'w328294419', name: 'the barn at Flüelapassstrasse 19.1',
    exclude: [{ x: 4793.9, z: -1185.7, r: 3 }, { x: 4792, z: -1182, r: 3 }],
    floor: 243.58, storey: 2.86, base: 242.53, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 246.44, colour: C.barn },
    winUpTo: 246.44,
    parts: [
      { ring: [[4795.3, -1181.5], [4798.22, -1185.99], [4792.36, -1189.8], [4789.44, -1185.3]], roof: 0 },
      { ring: [[4794.92, -1181.74], [4793.67, -1179.81], [4788.97, -1182.86], [4790.22, -1184.8]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [4795.58, 253.93, -1188.6, 4795.18, 253.93, -1187.97, 4799.26, 252.22, -1186.21],
        [4799.26, 252.22, -1186.21, 4795.18, 253.93, -1187.97, 4795.52, 252.22, -1180.46],
        [4795.18, 253.93, -1187.97, 4792.26, 253.93, -1183.47, 4795.52, 252.22, -1180.46],
        [4795.52, 252.22, -1180.46, 4792.26, 253.93, -1183.47, 4791.85, 253.93, -1182.84],
        [4791.85, 253.93, -1182.84, 4792.26, 253.93, -1183.47, 4788.4, 252.45, -1185.08],
        [4788.4, 252.45, -1185.08, 4792.26, 253.93, -1183.47, 4792.14, 252.45, -1190.84],
        [4792.26, 253.93, -1183.47, 4795.18, 253.93, -1187.97, 4792.14, 252.45, -1190.84],
        [4795.18, 253.93, -1187.97, 4795.58, 253.93, -1188.6, 4792.14, 252.45, -1190.84]
      ]
    }, {
      skin: 'slate',
      tris: [
        [4795.85, 250.12, -1181.8, 4796.08, 249.98, -1182.15, 4795.6, 250.12, -1181.96],
        [4796.08, 249.98, -1182.15, 4795.83, 249.98, -1182.31, 4795.6, 250.12, -1181.96],
        [4789.59, 250.03, -1185.2, 4787.93, 249.53, -1182.64, 4790.22, 250.03, -1184.79],
        [4787.93, 249.53, -1182.64, 4793.89, 249.53, -1178.78, 4790.22, 250.03, -1184.79],
        [4790.22, 250.03, -1184.79, 4793.89, 249.53, -1178.78, 4794.92, 250.03, -1181.74],
        [4794.92, 250.03, -1181.74, 4793.89, 249.53, -1178.78, 4795.3, 250.03, -1181.5],
        [4793.89, 249.53, -1178.78, 4795.85, 250.12, -1181.8, 4795.3, 250.03, -1181.5],
        [4795.3, 250.03, -1181.5, 4795.85, 250.12, -1181.8, 4795.6, 250.12, -1181.96]
      ]
    }],
    outline: [[4795.3, -1181.5], [4798.22, -1185.99], [4792.36, -1189.8], [4789.44, -1185.3], [4790.22, -1184.8], [4788.97, -1182.86], [4793.67, -1179.81], [4794.92, -1181.74]],
    doors: [
      { on: [[4788.97, -1182.86], [4793.67, -1179.81]], s: 2.8, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[4798.22, -1185.99], [4792.36, -1189.8]], s: 3.49, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of about 1900 at Flüelamederweg 3.1 under a saddle roof (ridge 290.6; batch 0 of 11/1777/1020, 38 m²) on the
    // meadow above Dörfji. No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // grey boards over a rubble foot and a hay door are guessed after the alp huts and stables high on the valley's slopes
    // (grey weathered logs and boards on rubble feet, roofs of grey slabs).
    id: 'w328282301', name: 'the barn at Flüelamederweg 3.1',
    exclude: [{ x: 4798.3, z: -1286.3, r: 3 }],
    floor: 282.16, storey: 3.3, base: 281.11, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 285.46, colour: C.greyLogs },
    winUpTo: 285.46,
    parts: [
      { ring: [[4800.65, -1282.55], [4802.28, -1288.09], [4795.97, -1289.95], [4794.34, -1284.4]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [4795.63, 289.46, -1290.57, 4799.08, 290.59, -1289.03, 4799.22, 290.59, -1289.51],
        [4799.22, 290.59, -1289.51, 4799.08, 290.59, -1289.03, 4802.9, 289.28, -1288.43],
        [4802.9, 289.28, -1288.43, 4799.08, 290.59, -1289.03, 4800.98, 289.28, -1281.92],
        [4799.08, 290.59, -1289.03, 4797.45, 290.59, -1283.49, 4800.98, 289.28, -1281.92],
        [4800.98, 289.28, -1281.92, 4797.45, 290.59, -1283.49, 4797.31, 290.59, -1283.01],
        [4797.31, 290.59, -1283.01, 4797.45, 290.59, -1283.49, 4793.71, 289.46, -1284.06],
        [4797.45, 290.59, -1283.49, 4799.08, 290.59, -1289.03, 4793.71, 289.46, -1284.06],
        [4799.08, 290.59, -1289.03, 4795.63, 289.46, -1290.57, 4793.71, 289.46, -1284.06]
      ]
    }],
    outline: [[4800.65, -1282.55], [4802.28, -1288.09], [4795.97, -1289.95], [4794.34, -1284.4]],
    doors: [
      { on: [[4802.28, -1288.09], [4795.97, -1289.95]], s: 3.29, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An alp hut at Flüelapassstrasse 19a (Alphütte in the register, one storey) under a saddle roof (ridge 267.5; batch 0
    // of 11/1777/1018, 101 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): grey weathered logs over a rubble ground floor are guessed after the alp huts and stables high on the
    // valley's slopes (grey weathered logs and boards on rubble feet, roofs of grey slabs).
    id: 'w328294418', name: 'the alp hut at Flüelapassstrasse 19a',
    exclude: [{ x: 4872, z: -1137.1, r: 3 }],
    floor: 257.36, storey: 2.65, base: 256.31, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 260.01, colour: C.greyLogs },
    winUpTo: 260.01,
    parts: [
      { ring: [[4876.6, -1142.82], [4870.39, -1140.39], [4869.92, -1141.57], [4864.56, -1139.44], [4867.81, -1131.28], [4879.36, -1135.87]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [4865.37, 267.54, -1134.71, 4866.3, 267.54, -1135.08, 4863.26, 265.67, -1140],
        [4870.48, 265.67, -1142.87, 4863.26, 265.67, -1140, 4870.95, 266.09, -1141.68],
        [4863.26, 265.67, -1140, 4866.3, 267.54, -1135.08, 4870.95, 266.09, -1141.68],
        [4866.3, 267.54, -1135.08, 4877.85, 267.54, -1139.67, 4870.95, 266.09, -1141.68],
        [4870.95, 266.09, -1141.68, 4877.85, 267.54, -1139.67, 4877.17, 266.1, -1144.11],
        [4877.17, 266.1, -1144.11, 4877.85, 267.54, -1139.67, 4878.78, 267.54, -1140.04],
        [4878.78, 267.54, -1140.04, 4877.85, 267.54, -1139.67, 4880.66, 264.74, -1135.31],
        [4877.85, 267.54, -1139.67, 4866.3, 267.54, -1135.08, 4880.66, 264.74, -1135.31],
        [4880.66, 264.74, -1135.31, 4866.3, 267.54, -1135.08, 4867.25, 264.74, -1129.98],
        [4866.3, 267.54, -1135.08, 4865.37, 267.54, -1134.71, 4867.25, 264.74, -1129.98]
      ]
    }],
    outline: [[4876.6, -1142.82], [4870.39, -1140.39], [4869.92, -1141.57], [4864.56, -1139.44], [4867.81, -1131.28], [4879.36, -1135.87]],
    doors: [
      { on: [[4876.6, -1142.82], [4870.39, -1140.39]], s: 3.33, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[4870.4, -1135.74, 268.44]]
  },
  {
    // A barn (no address in the register) under a roof of one pitch (255.9 to 253.9; batch 2 of 11/1778/1017, 110 m²)
    // against the farmhouse at Flüelapassstrasse 19. No photograph shows it (Mapillary has no views here; no web search
    // for an unnamed building): dark boards over a rubble foot and a hay door are guessed after the farms and huts of
    // Dörfji at the foot of the Pischabahn (about 1800–1850 m: Walser log houses on rubble feet, barns of dark boards).
    id: 'w1526290962', name: 'the barn by Flüelapassstrasse 19',
    exclude: [{ x: 4985.7, z: -982.7, r: 3 }],
    floor: 246.81, storey: 3.3, base: 245.76, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 250.11, colour: C.barn },
    winUpTo: 250.11,
    parts: [
      { ring: [[4984.35, -990.34], [4992.5, -986.17], [4987.41, -976.21], [4988.29, -975.75], [4987.95, -975.09], [4978.92, -979.7]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [4992.5, 253.93, -986.17, 4984.35, 253.93, -990.34, 4992.16, 254.06, -985.51],
        [4992.16, 254.06, -985.51, 4984.35, 253.93, -990.34, 4987.41, 255.75, -976.21],
        [4988.29, 255.75, -975.75, 4987.41, 255.75, -976.21, 4987.95, 255.87, -975.09],
        [4987.95, 255.87, -975.09, 4987.41, 255.75, -976.21, 4978.92, 255.87, -979.7],
        [4987.41, 255.75, -976.21, 4984.35, 253.93, -990.34, 4978.92, 255.87, -979.7]
      ]
    }],
    outline: [[4984.35, -990.34], [4992.5, -986.17], [4987.41, -976.21], [4988.29, -975.75], [4987.95, -975.09], [4978.92, -979.7]],
    doors: [
      { on: [[4978.92, -979.7], [4987.95, -975.09]], s: 5.07, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[4984.35, -990.34], [4978.92, -979.7]], s: 5.97, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A farmhouse at Flüelapassstrasse 19 (Einfamilienhaus, two storeys) of two parts under saddle roofs (ridges 258.8 and
    // 256.5; batches 1 and 0 of 11/1778/1017, 121 and 91 m²). No photograph shows it (Mapillary has no views here; no web
    // search for an unnamed building): a whitewashed ground floor under dark logs, small windows with green shutters and a
    // carved balcony to the valley are guessed after the farms and huts of Dörfji at the foot of the Pischabahn (about
    // 1800–1850 m: Walser log houses on rubble feet, barns of dark boards).
    id: 'w328287581', name: 'the farmhouse at Flüelapassstrasse 19',
    exclude: [{ x: 4994.8, z: -978.8, r: 3 }, { x: 5000, z: -968.8, r: 3 }],
    floor: 245.8, storey: 3.24, base: 244.75, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 249.04, colour: C.logs },
    parts: [
      { ring: [[5002.1, -981.36], [4992.53, -986.24], [4987.41, -976.21], [4996.97, -971.32]], roof: 0 },
      { ring: [[4996.18, -971.72], [4993.61, -966.69], [5001.76, -962.53], [5006.39, -971.61], [4999.04, -975.37]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [4997.3, 255.53, -970.31, 4999.38, 258.77, -976.04, 4986.4, 255.53, -975.88],
        [4999.38, 258.77, -976.04, 4989.81, 258.77, -980.92, 4986.4, 255.53, -975.88],
        [4986.4, 255.53, -975.88, 4989.81, 258.77, -980.92, 4989.15, 258.77, -981.26],
        [4989.15, 258.77, -981.26, 4989.81, 258.77, -980.92, 4992.2, 255.53, -987.25],
        [4989.81, 258.77, -980.92, 4999.38, 258.77, -976.04, 4992.2, 255.53, -987.25],
        [4992.2, 255.53, -987.25, 4999.38, 258.77, -976.04, 5003.11, 255.53, -981.68],
        [5003.11, 255.53, -981.68, 4999.38, 258.77, -976.04, 5000.05, 258.77, -975.69],
        [4999.38, 258.77, -976.04, 4997.3, 255.53, -970.31, 5000.05, 258.77, -975.69]
      ]
    }, {
      skin: 'slate',
      tris: [
        [4999.38, 254.22, -976.03, 5002.51, 256.51, -973.59, 5002.86, 256.51, -974.26],
        [5002.86, 256.51, -974.26, 5002.51, 256.51, -973.59, 5007.4, 253.26, -971.94],
        [5002.51, 256.51, -973.59, 4997.88, 256.51, -964.51, 5007.4, 253.26, -971.94],
        [5007.4, 253.26, -971.94, 4997.88, 256.51, -964.51, 5002.08, 253.26, -961.53],
        [5002.08, 253.26, -961.53, 4997.88, 256.51, -964.51, 4997.54, 256.51, -963.85],
        [4997.54, 256.51, -963.85, 4997.88, 256.51, -964.51, 4992.6, 253.26, -966.37],
        [4995.51, 253.26, -972.07, 4992.6, 253.26, -966.37, 4996.18, 253.7, -971.73],
        [4996.18, 253.7, -971.73, 4992.6, 253.26, -966.37, 4996.97, 254.22, -971.32],
        [4992.6, 253.26, -966.37, 4997.88, 256.51, -964.51, 4996.97, 254.22, -971.32],
        [4997.88, 256.51, -964.51, 5002.51, 256.51, -973.59, 4996.97, 254.22, -971.32],
        [4996.97, 254.22, -971.32, 5002.51, 256.51, -973.59, 4999.04, 254.22, -975.37],
        [5002.51, 256.51, -973.59, 4999.38, 254.22, -976.03, 4999.04, 254.22, -975.37]
      ]
    }],
    outline: [[5002.1, -981.36], [4992.53, -986.24], [4987.41, -976.21], [4996.18, -971.72], [4993.61, -966.69], [5001.76, -962.53], [5006.39, -971.61], [4999.04, -975.37]],
    balconies: [
      { on: [[4987.41, -976.21], [4996.97, -971.32]], s0: 0.5, s1: 9.75, floors: [249.04, 252.28], depth: 1.1, rail: 'carved' },
      { on: [[4993.61, -966.69], [5001.76, -962.53]], s0: 0.5, s1: 8.5, floors: [249.04], depth: 1.1, rail: 'carved' },
      { on: [[4993.61, -966.69], [5001.76, -962.53]], s0: 2, s1: 7.5, floors: [252.28], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[4987.41, -976.21], [4996.97, -971.32]], s: 5.37, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[5000.2, -971.03, 257.41]]
  },
  {
    // A barn of about 1900 at Flüelapassstrasse 19.3 under a saddle roof (ridge 266.1; batch 3 of 11/1778/1017, 70 m²) up
    // the slope from the farm. No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): dark boards over a rubble foot and a hay door are guessed after the farms and huts of Dörfji at the foot
    // of the Pischabahn (about 1800–1850 m: Walser log houses on rubble feet, barns of dark boards).
    id: 'w255811273', name: 'the barn at Flüelapassstrasse 19.3',
    exclude: [{ x: 5015.2, z: -1030.2, r: 3 }],
    floor: 255.88, storey: 2.84, base: 254.83, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 258.72, colour: C.barn },
    winUpTo: 258.72,
    parts: [
      { ring: [[5018.81, -1025.3], [5019.01, -1034.8], [5011.63, -1034.96], [5011.42, -1025.46]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [5019.78, 264.43, -1024.28, 5014.9, 266.1, -1025.39, 5014.87, 266.1, -1024.39],
        [5014.87, 266.1, -1024.39, 5014.9, 266.1, -1025.39, 5010.4, 264.43, -1024.48],
        [5010.4, 264.43, -1024.48, 5014.9, 266.1, -1025.39, 5010.65, 264.43, -1035.98],
        [5014.9, 266.1, -1025.39, 5015.1, 266.1, -1034.88, 5010.65, 264.43, -1035.98],
        [5010.65, 264.43, -1035.98, 5015.1, 266.1, -1034.88, 5015.12, 266.1, -1035.88],
        [5015.12, 266.1, -1035.88, 5015.1, 266.1, -1034.88, 5020.03, 264.43, -1035.78],
        [5015.1, 266.1, -1034.88, 5014.9, 266.1, -1025.39, 5020.03, 264.43, -1035.78],
        [5014.9, 266.1, -1025.39, 5019.78, 264.43, -1024.28, 5020.03, 264.43, -1035.78]
      ]
    }],
    outline: [[5018.81, -1025.3], [5019.01, -1034.8], [5011.63, -1034.96], [5011.42, -1025.46]],
    doors: [
      { on: [[5011.63, -1034.96], [5011.42, -1025.46]], s: 4.75, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A shed (no address in the register) under a saddle roof (ridge 252.5; batch 0 of 11/1778/1016, 109 m²) north of the
    // Pischabahn's valley station at Dörfji, over two OpenStreetMap buildings (this one and w1526290963, drawn apart by
    // OpenStreetMap, in no list of the round (under 50 m²); its batch is this house's and would have stood as a blank box:
    // one volume in the survey). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): a concrete foot under larch boards and two wide doors are guessed.
    id: 'w1526290964', name: 'the shed by the Pischabahn\'s valley station',
    exclude: [{ x: 5061, z: -943.6, r: 3 }],
    floor: 242, storey: 2.98, base: 240.95, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w1526290963'],
    timber: { from: 244.98, colour: C.larch },
    winUpTo: 244.98,
    parts: [
      { ring: [[5057.56, -936.64], [5053.59, -944.8], [5064.54, -950.12], [5068.43, -942.12]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [5060.21, 252.47, -948.57, 5060.42, 252.47, -948.12, 5064.77, 251.17, -950.79],
        [5066.06, 252.03, -940.42, 5069.1, 251.17, -941.89, 5065.85, 252.04, -940.83],
        [5069.1, 251.17, -941.89, 5064.77, 251.17, -950.79, 5065.85, 252.04, -940.83],
        [5064.77, 251.17, -950.79, 5060.42, 252.47, -948.12, 5065.85, 252.04, -940.83],
        [5060.42, 252.47, -948.12, 5064.31, 252.47, -940.12, 5065.85, 252.04, -940.83],
        [5064.31, 252.47, -940.12, 5064.34, 252.47, -940.07, 5065.85, 252.04, -940.83],
        [5064.34, 252.47, -940.07, 5064.31, 252.47, -940.12, 5063.89, 252.47, -939.84],
        [5064.31, 252.47, -940.12, 5060.42, 252.47, -948.12, 5063.89, 252.47, -939.84],
        [5063.89, 252.47, -939.84, 5060.42, 252.47, -948.12, 5057.56, 252.47, -936.64],
        [5057.11, 252.47, -936.42, 5057.56, 252.47, -936.64, 5052.93, 252.47, -945.03],
        [5057.56, 252.47, -936.64, 5060.42, 252.47, -948.12, 5052.93, 252.47, -945.03],
        [5052.93, 252.47, -945.03, 5060.42, 252.47, -948.12, 5060.21, 252.47, -948.57]
      ]
    }],
    outline: [[5057.56, -936.64], [5053.59, -944.8], [5064.54, -950.12], [5068.43, -942.12]],
    doors: [
      { on: [[5053.59, -944.8], [5057.56, -936.64]], s: 2.27, w: 3, colour: [0.34, 0.35, 0.36], garage: true },
      { on: [[5053.59, -944.8], [5057.56, -936.64]], s: 6.81, w: 3, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  },
  {
    // The Mäderbeiz on the Flüelameder at Flüelamederweg 11 (Restaurant Mäderbeiz in the register, built in 1965, two
    // storeys), the Pischa ski area's mountain restaurant at about 2005 m, under a saddle roof (ridge 458.1; batch 1 of
    // 11/1778/1022, 102 m²). Photographs found by the web search for the Mäderbeiz (sure: its name, the sun terrace, the
    // Pischa slopes; from the restaurant's and the region's own pages) show a log house of honey-brown logs from the
    // ground to the ridge, windows in white frames, a carved balcony on its gable, a door with notice boards in the gable
    // under it and a wide sun terrace of boards before it: the logs, the frames and the gable's balcony are taken from
    // them; which gable faces the terrace is guessed (the one to the track).
    id: 'w1526290958', name: 'the Mäderbeiz',
    exclude: [{ x: 5096, z: -1604.5, r: 3 }],
    floor: 447.58, storey: 2.65, base: 446.53, colour: C.brownLogs, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[5103.22, -1602.65], [5094.79, -1611.74], [5088.76, -1606.15], [5097.19, -1597.06]], roof: 0, colour: C.brownLogs, timber: 'all' }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [5096.99, 455.15, -1595.8, 5093.28, 458.13, -1601.28, 5092.55, 458.13, -1600.6],
        [5092.55, 458.13, -1600.6, 5093.28, 458.13, -1601.28, 5087.35, 455.05, -1606.2],
        [5087.35, 455.05, -1606.2, 5093.28, 458.13, -1601.28, 5094.84, 455.05, -1613.15],
        [5093.28, 458.13, -1601.28, 5099.3, 458.13, -1606.87, 5094.84, 455.05, -1613.15],
        [5094.84, 455.05, -1613.15, 5099.3, 458.13, -1606.87, 5100.04, 458.13, -1607.55],
        [5103.43, 455.05, -1601.48, 5104.64, 455.05, -1602.59, 5103.31, 455.13, -1601.61],
        [5104.64, 455.05, -1602.59, 5100.04, 458.13, -1607.55, 5103.31, 455.13, -1601.61],
        [5100.04, 458.13, -1607.55, 5099.3, 458.13, -1606.87, 5103.31, 455.13, -1601.61],
        [5099.3, 458.13, -1606.87, 5093.28, 458.13, -1601.28, 5103.31, 455.13, -1601.61],
        [5097.87, 455.13, -1596.56, 5103.31, 455.13, -1601.61, 5097.84, 455.15, -1596.59],
        [5103.31, 455.13, -1601.61, 5093.28, 458.13, -1601.28, 5097.84, 455.15, -1596.59],
        [5093.28, 458.13, -1601.28, 5096.99, 455.15, -1595.8, 5097.84, 455.15, -1596.59]
      ]
    }],
    outline: [[5103.22, -1602.65], [5094.79, -1611.74], [5088.76, -1606.15], [5097.19, -1597.06]],
    balconies: [
      { on: [[5088.76, -1606.15], [5097.19, -1597.06]], s0: 0.5, s1: 11.75, floors: [450.23, 452.88], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[5088.76, -1606.15], [5097.19, -1597.06]], s: 6.2, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[5095.78, -1602.37, 459.03]]
  },
  {
    // The Mäderbeiz's wing on its south (no address in the register) under a saddle roof and a lean-to roof (ridges 454.9
    // and 456.7; batch 0 of 11/1778/1022, 91 m², and batch 2 of 11/1779/1022, 89 m²). A photograph found by the web search
    // for the Mäderbeiz shows a wing with a white ground floor under dark boards and the restaurant's name on a board, the
    // old timber shed with its low roof beside it: white render under dark boards and the name are taken from it (fairly
    // sure it is this wing: the only one beside the log house), the side its name hangs on is guessed.
    id: 'w328282297', name: 'the Mäderbeiz\'s wing',
    exclude: [{ x: 5096.4, z: -1588.9, r: 3 }, { x: 5101.8, z: -1583.2, r: 3 }],
    floor: 446.88, storey: 3.11, base: 445.83, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 449.99, colour: C.barn },
    parts: [
      { ring: [[5095.16, -1581], [5088.63, -1588.04], [5097.82, -1596.56], [5101.15, -1593.02]], roof: 0 },
      { ring: [[5094.51, -1580.75], [5104.74, -1590.24], [5109.07, -1585.58], [5098.84, -1576.09]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [5101.15, 454.89, -1593.02, 5097.86, 454.91, -1596.94, 5101.12, 454.88, -1593],
        [5101.66, 454.88, -1592.42, 5104.56, 454.91, -1589.72, 5101.67, 454.89, -1592.46],
        [5094.97, 453.44, -1580.83, 5095.16, 453.47, -1581, 5088.27, 453.44, -1588.05],
        [5101.34, 454.91, -1593.19, 5097.86, 454.91, -1596.94, 5101.15, 454.89, -1593.02],
        [5097.86, 454.91, -1596.94, 5088.27, 453.44, -1588.05, 5101.12, 454.88, -1593],
        [5088.27, 453.44, -1588.05, 5095.16, 453.47, -1581, 5101.12, 454.88, -1593],
        [5101.12, 454.88, -1593, 5095.16, 453.47, -1581, 5101.66, 454.88, -1592.42],
        [5095.16, 453.47, -1581, 5104.37, 454.89, -1589.55, 5101.66, 454.88, -1592.42],
        [5104.37, 454.89, -1589.55, 5104.56, 454.91, -1589.72, 5101.66, 454.88, -1592.42],
        [5101.67, 454.89, -1592.46, 5104.56, 454.91, -1589.72, 5101.78, 454.91, -1592.71]
      ]
    }, {
      skin: 'roof',
      tris: [
        [5104.74, 456.72, -1590.24, 5094.51, 454.82, -1580.75, 5109.07, 456.72, -1585.58],
        [5109.07, 456.72, -1585.58, 5094.51, 454.82, -1580.75, 5098.84, 454.82, -1576.09]
      ]
    }],
    steps: [
      [5101.67, 454.89, -1592.46, 5104.37, 454.89, -1589.55, 5102.56, 454.55, -1591.51],
      [5104.37, 454.89, -1589.55, 5104.37, 453.85, -1589.55, 5102.56, 454.55, -1591.51]
    ],
    outline: [[5101.15, -1593.02], [5097.82, -1596.56], [5088.63, -1588.04], [5094.98, -1581.19], [5094.51, -1580.75], [5098.84, -1576.09], [5109.07, -1585.58], [5104.74, -1590.24], [5095.49, -1581.66]],
    doors: [
      { on: [[5095.16, -1581], [5101.15, -1593.02]], s: 6.71, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    letters: [
      { on: [[5098.84, -1576.09], [5109.07, -1585.58]], s: 5, w: 4.4, y0: 453, y1: 454.1, o: 0.04, key: 'maederbeiz' }
    ]
  },
  {
    // The Mäderbeiz's kitchen wing on its east (no address in the register) with a flat roof (455.4; batch 1 of
    // 11/1779/1022, 45 m²) and a pitched part (ridge 456.1; batch 0, 42 m²). No photograph shows it (Mapillary has no
    // views here; no web search for an unnamed building): white render under dark boards as on the wing beside it is
    // guessed.
    id: 'w1526290957', name: 'the Mäderbeiz\'s kitchen wing',
    exclude: [{ x: 5102, z: -1597, r: 3 }, { x: 5106, z: -1594.3, r: 3 }],
    floor: 447.81, storey: 2.65, base: 446.76, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 453.11, colour: C.barn },
    parts: [
      { ring: [[5095.74, -1598.44], [5095.83, -1598.52], [5097.19, -1597.06], [5102.93, -1602.38], [5106.78, -1598.24], [5101.15, -1593.02], [5097.63, -1596.39]], top: 455.4 },
      { ring: [[5105.01, -1589.58], [5110.78, -1594.94], [5107.28, -1598.71], [5101.12, -1593], [5101.66, -1592.42]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [5104.37, 454.85, -1589.55, 5104.73, 454.85, -1589.89, 5102.56, 455.55, -1591.51],
        [5101.55, 455.85, -1592.18, 5101.67, 455.89, -1592.46, 5100.77, 456.15, -1593.01],
        [5100.77, 456.15, -1593.01, 5101.67, 455.89, -1592.46, 5107.29, 456.15, -1599.06],
        [5101.67, 455.89, -1592.46, 5102.55, 455.55, -1591.51, 5107.29, 456.15, -1599.06],
        [5107.29, 456.15, -1599.06, 5102.56, 455.55, -1591.51, 5111.13, 454.68, -1594.92],
        [5102.56, 455.55, -1591.51, 5104.73, 454.85, -1589.89, 5111.13, 454.68, -1594.92],
        [5105.18, 454.68, -1589.4, 5111.13, 454.68, -1594.92, 5105.01, 454.75, -1589.58],
        [5111.13, 454.68, -1594.92, 5104.73, 454.85, -1589.89, 5105.01, 454.75, -1589.58],
        [5102.55, 455.55, -1591.51, 5102.56, 455.55, -1591.51, 5107.29, 456.15, -1599.06]
      ]
    }],
    outline: [[5097.63, -1596.39], [5101.15, -1593.02], [5101.12, -1593], [5101.66, -1592.42], [5105.01, -1589.58], [5110.78, -1594.94], [5107.28, -1598.71], [5106.78, -1598.24], [5102.93, -1602.38], [5097.19, -1597.06], [5095.83, -1598.52], [5095.74, -1598.44]],
    doors: [
      { on: [[5105.01, -1589.58], [5110.78, -1594.94]], s: 3.94, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // A barn of about 1900 at Flüelapassstrasse 23.1 under a saddle roof (ridge 256.9; batch 6 of 11/1778/1016, 118 m²)
    // east of the Pischabahn's valley station. No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): dark boards over a rubble foot and a hay door are guessed after the farms and huts of Dörfji at
    // the foot of the Pischabahn (about 1800–1850 m: Walser log houses on rubble feet, barns of dark boards).
    id: 'w255811287', name: 'the barn at Flüelapassstrasse 23.1',
    exclude: [{ x: 5110, z: -889.3, r: 3 }],
    floor: 245.46, storey: 3.1, base: 244.41, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 248.56, colour: C.barn },
    winUpTo: 248.56,
    parts: [
      { ring: [[5117.03, -885.69], [5110.96, -897.11], [5102.93, -892.85], [5109, -881.42]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [5106.62, 256.93, -894.81, 5112.69, 256.93, -883.38, 5118.38, 254.81, -885.27],
        [5118.38, 254.81, -885.27, 5112.69, 256.93, -883.38, 5113.16, 256.93, -882.5],
        [5113.16, 256.93, -882.5, 5112.69, 256.93, -883.38, 5108.58, 254.68, -880.07],
        [5112.69, 256.93, -883.38, 5106.62, 256.93, -894.81, 5108.58, 254.68, -880.07],
        [5108.58, 254.68, -880.07, 5106.62, 256.93, -894.81, 5101.58, 254.68, -893.26],
        [5101.58, 254.68, -893.26, 5106.62, 256.93, -894.81, 5106.15, 256.93, -895.69],
        [5106.15, 256.93, -895.69, 5106.62, 256.93, -894.81, 5111.38, 254.81, -898.47],
        [5106.62, 256.93, -894.81, 5118.38, 254.81, -885.27, 5111.38, 254.81, -898.47]
      ]
    }],
    outline: [[5117.03, -885.69], [5110.96, -897.11], [5102.93, -892.85], [5109, -881.42]],
    doors: [
      { on: [[5110.96, -897.11], [5102.93, -892.85]], s: 4.55, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[5102.93, -892.85], [5109, -881.42]], s: 6.47, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An alp hut of 1972 at Flüelamederweg 7 (Alphütte in the register, one storey; with 7.1) under a saddle roof (ridge
    // 427.8; batch 1 of 11/1779/1021, 35 m²) on the Flüelameder below the Mäderbeiz. No photograph shows it (Mapillary has
    // no views here; no web search for an unnamed building): grey weathered logs over a rubble ground floor are guessed
    // after the alp huts and stables high on the valley's slopes (grey weathered logs and boards on rubble feet, roofs of
    // grey slabs).
    id: 'w328282295', name: 'the alp hut at Flüelamederweg 7',
    exclude: [{ x: 5113.2, z: -1451, r: 3 }],
    floor: 420.61, storey: 2.82, base: 419.56, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 423.43, colour: C.greyLogs },
    winUpTo: 423.43,
    parts: [
      { ring: [[5115.4, -1447.29], [5117.38, -1451.98], [5111.02, -1454.66], [5109.04, -1449.97]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [5114.63, 427.75, -1454.22, 5114.24, 427.75, -1453.3, 5118.69, 426.28, -1452.52],
        [5118.69, 426.28, -1452.52, 5114.24, 427.75, -1453.3, 5115.94, 426.28, -1445.98],
        [5114.24, 427.75, -1453.3, 5112.27, 427.75, -1448.61, 5115.94, 426.28, -1445.98],
        [5115.94, 426.28, -1445.98, 5112.27, 427.75, -1448.61, 5111.88, 427.75, -1447.69],
        [5111.88, 427.75, -1447.69, 5112.27, 427.75, -1448.61, 5107.73, 426.47, -1449.43],
        [5107.73, 426.47, -1449.43, 5112.27, 427.75, -1448.61, 5110.48, 426.47, -1455.97],
        [5112.27, 427.75, -1448.61, 5114.24, 427.75, -1453.3, 5110.48, 426.47, -1455.97],
        [5114.24, 427.75, -1453.3, 5114.63, 427.75, -1454.22, 5110.48, 426.47, -1455.97]
      ]
    }],
    outline: [[5115.4, -1447.29], [5117.38, -1451.98], [5111.02, -1454.66], [5109.04, -1449.97]],
    doors: [
      { on: [[5109.04, -1449.97], [5115.4, -1447.29]], s: 3.45, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[5112.84, -1452.28, 428.65]]
  }
];
lowerHouses('flueelamederweg', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

/**
 * The buildings the survey has under today's ground (the terrain model runs over them): their batches taken out, their
 * OpenStreetMap footprints given no walls (js/landmarks.js), nothing drawn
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
 * OpenStreetMap does not have (js/bordweg.js gives it colliders of its own)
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
  pedra: [4105, 200, -1370, 4150, 190, -1430],
  usserPedra: [3700, 152, -1440, 3730, 150, -1475],
  doerfji: [4960, 272, -1050, 5000, 252, -980],
  maederbeiz: [5072, 456, -1572, 5098, 451, -1598],
  maederbeizName: [5118, 452, -1566, 5104, 452, -1582]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
