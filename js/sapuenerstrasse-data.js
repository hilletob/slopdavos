// The farmhouses, barns and holiday houses along the Sapünerstrasse in the Sapün above Langwies (js/sapuenerstrasse.js),
// grouped by hamlet: the hay barns in the meadows of the lower Sapün (Im Boda, Salastugg, Under Strassbärg, Matta, below
// the Mura), the farmhouse and its three barns at Sapünerstrasse 31 at Bin da Stadla; the Walser hamlet of Dörfji
// (Sapünerstrasse 58–89, Firstweg 1–12) with the Walser museum at Firstweg 10, its farmhouses, barns and holiday houses;
// the barn on the Schafamatta and the farms of Schmitta (Sapünerstrasse 103–117): the round's forty-four buildings
// (qg-a … qg-zr) by hand in one module, with the two lean-tos in no list that their batches hold. Each its surveyed volumes,
// its roofs and its look. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
//
// Photographs: Mapillary has no views of any of them, and the web image search could not be run this round (its helper was
// gone), so every look here is guessed after its hamlet's style (said at each house): Walser farmhouses of whitewashed
// rubble under dark weathered logs, barns of dark boards on rubble feet, chalets of render under larch boards; the shapes and
// heights are the survey's.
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
  anthracite: [0.075, 0.08, 0.09], sage: [0.4, 0.43, 0.36],
  concrete: [0.3, 0.29, 0.27],
  // (the weathered silver-grey logs and boards of the alps' huts and barns)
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
    // A hay barn at Im Boda below the Chopfji (an unnamed building in no address of the register, a barn by its size and
    // its place in the meadow; ridge 94.0; batch 1 of 11/1708/1033, 46 m²). No photograph shows it (Mapillary has no views
    // here, and no web image search could be run this round): dark boards over a rubble foot and a hay door are guessed
    // after the hay barns in the meadows of the Sapün (dark weathered boards over a rubble foot, a hay door, roofs of grey
    // slabs).
    id: 'w298838220', name: 'the barn at Im Boda',
    exclude: [{ x: -6854.2, z: -2335, r: 3 }],
    floor: 84.98, storey: 3.3, base: 83.93, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 88.28, colour: C.barn },
    winUpTo: 88.28,
    parts: [
      { ring: [[-6852.55, -2330.42], [-6849.59, -2336.33], [-6855.81, -2339.45], [-6858.78, -2333.54]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6852.75, 93.97, -2337.91, -6855.71, 93.97, -2332, -6852.11, 92.07, -2329.08],
        [-6852.11, 92.07, -2329.08, -6855.71, 93.97, -2332, -6856.16, 93.97, -2331.11],
        [-6856.16, 93.97, -2331.11, -6855.71, 93.97, -2332, -6860.12, 92.07, -2333.09],
        [-6860.12, 92.07, -2333.09, -6855.71, 93.97, -2332, -6856.26, 92.07, -2340.79],
        [-6855.71, 93.97, -2332, -6852.75, 93.97, -2337.91, -6856.26, 92.07, -2340.79],
        [-6856.26, 92.07, -2340.79, -6852.75, 93.97, -2337.91, -6852.3, 93.97, -2338.81],
        [-6852.3, 93.97, -2338.81, -6852.75, 93.97, -2337.91, -6848.25, 92.07, -2336.78],
        [-6852.75, 93.97, -2337.91, -6852.11, 92.07, -2329.08, -6848.25, 92.07, -2336.78]
      ]
    }],
    outline: [[-6852.55, -2330.42], [-6849.59, -2336.33], [-6855.81, -2339.45], [-6858.78, -2333.54]],
    doors: [
      { on: [[-6852.55, -2330.42], [-6849.59, -2336.33]], s: 3.3, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-6858.78, -2333.54], [-6852.55, -2330.42]], s: 3.48, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A hay barn at Salastugg (an unnamed building in no address of the register, a barn by its size and its place in the
    // meadow; ridge 86.1; batch 0 of 11/1708/1032, 40 m²). No photograph shows it (Mapillary has no views here, and no web
    // image search could be run this round): dark boards over a rubble foot and a hay door are guessed after the hay barns
    // in the meadows of the Sapün (dark weathered boards over a rubble foot, a hay door, roofs of grey slabs).
    id: 'w298838219', name: 'the barn at Salastugg',
    exclude: [{ x: -6787.7, z: -2296.4, r: 3 }],
    floor: 78.02, storey: 3.3, base: 76.97, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 81.32, colour: C.barn },
    winUpTo: 81.32,
    parts: [
      { ring: [[-6785.74, -2292.34], [-6783.8, -2298.56], [-6789.7, -2300.41], [-6791.65, -2294.18]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6786.52, 86.14, -2300.2, -6786.74, 86.14, -2299.48, -6782.86, 84.83, -2299.05],
        [-6786.74, 86.14, -2299.48, -6788.69, 86.14, -2293.26, -6782.86, 84.83, -2299.05],
        [-6782.86, 84.83, -2299.05, -6788.69, 86.14, -2293.26, -6785.25, 84.83, -2291.4],
        [-6785.25, 84.83, -2291.4, -6788.69, 86.14, -2293.26, -6788.92, 86.14, -2292.54],
        [-6788.92, 86.14, -2292.54, -6788.69, 86.14, -2293.26, -6792.59, 84.72, -2293.69],
        [-6792.59, 84.72, -2293.69, -6788.69, 86.14, -2293.26, -6790.2, 84.72, -2301.35],
        [-6788.69, 86.14, -2293.26, -6786.74, 86.14, -2299.48, -6790.2, 84.72, -2301.35],
        [-6786.74, 86.14, -2299.48, -6786.52, 86.14, -2300.2, -6790.2, 84.72, -2301.35]
      ]
    }],
    outline: [[-6785.74, -2292.34], [-6783.8, -2298.56], [-6789.7, -2300.41], [-6791.65, -2294.18]],
    doors: [
      { on: [[-6791.65, -2294.18], [-6785.74, -2292.34]], s: 3.09, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-6789.7, -2300.41], [-6791.65, -2294.18]], s: 3.26, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The farmhouse of before 1919 at Sapünerstrasse 31 at Bin da Stadla (two storeys in the Swiss building register,
    // which gives the farm's three barns beside it the same number; ridge 122.2; batch 2 of 11/1709/1033, 59 m²). No
    // photograph shows it (Mapillary has no views here, and no web image search could be run this round): a whitewashed
    // rubble ground floor under dark logs, green shutters and a carved balcony to the valley are guessed after the Walser
    // hamlet of Dörfji in the Sapün (whitewashed rubble ground floors under dark weathered logs, small windows with green
    // or brown shutters, carved balconies, roofs of grey slabs, dark barns on rubble feet).
    id: 'w298838216', name: 'the farmhouse at Sapünerstrasse 31',
    exclude: [{ x: -6661.8, z: -2336.4, r: 3 }],
    floor: 112.49, storey: 2.67, base: 111.44, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 115.16, colour: C.logs },
    parts: [
      { ring: [[-6662.73, -2330.53], [-6656.46, -2338.84], [-6661, -2342.27], [-6667.27, -2333.96]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6662.59, 121, -2329.48, -6664.91, 122.19, -2332.17, -6665.36, 122.19, -2331.57],
        [-6665.36, 122.19, -2331.57, -6664.91, 122.19, -2332.17, -6668.32, 120.53, -2333.81],
        [-6668.32, 120.53, -2333.81, -6664.91, 122.19, -2332.17, -6661.15, 120.53, -2343.32],
        [-6664.91, 122.19, -2332.17, -6658.63, 122.19, -2340.48, -6661.15, 120.53, -2343.32],
        [-6661.15, 120.53, -2343.32, -6658.63, 122.19, -2340.48, -6658.18, 122.19, -2341.08],
        [-6658.18, 122.19, -2341.08, -6658.63, 122.19, -2340.48, -6655.41, 121, -2338.98],
        [-6658.63, 122.19, -2340.48, -6664.91, 122.19, -2332.17, -6655.41, 121, -2338.98],
        [-6664.91, 122.19, -2332.17, -6662.59, 121, -2329.48, -6655.41, 121, -2338.98]
      ]
    }],
    outline: [[-6662.73, -2330.53], [-6656.46, -2338.84], [-6661, -2342.27], [-6667.27, -2333.96]],
    balconies: [
      { on: [[-6667.27, -2333.96], [-6662.73, -2330.53]], s0: 0.5, s1: 5, floors: [115.16, 117.83], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-6667.27, -2333.96], [-6662.73, -2330.53]], s: 2.85, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-6662.13, -2334.36, 123.09]]
  },
  {
    // The farm's barn of before 1919 south of the farmhouse at Sapünerstrasse 31 (ridge 126.0; batch 1 of 11/1709/1033, 42
    // m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this round): dark
    // boards over a rubble foot and a hay door are guessed after the hay barns in the meadows of the Sapün (dark weathered
    // boards over a rubble foot, a hay door, roofs of grey slabs).
    id: 'w298838212', name: 'the barn south of Sapünerstrasse 31',
    exclude: [{ x: -6651.9, z: -2349.6, r: 3 }],
    floor: 117.21, storey: 3.3, base: 116.16, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 120.51, colour: C.barn },
    winUpTo: 120.51,
    parts: [
      { ring: [[-6651.05, -2345.05], [-6647.44, -2350.34], [-6652.81, -2354.01], [-6656.42, -2348.73]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6649.72, 125.96, -2352.81, -6650.15, 125.96, -2352.2, -6646.39, 124.54, -2350.54],
        [-6646.39, 124.54, -2350.54, -6650.15, 125.96, -2352.2, -6650.86, 124.54, -2344.01],
        [-6650.15, 125.96, -2352.2, -6653.77, 125.96, -2346.91, -6650.86, 124.54, -2344.01],
        [-6650.86, 124.54, -2344.01, -6653.77, 125.96, -2346.91, -6654.19, 125.96, -2346.29],
        [-6654.19, 125.96, -2346.29, -6653.77, 125.96, -2346.91, -6657.47, 124.19, -2348.53],
        [-6657.47, 124.19, -2348.53, -6653.77, 125.96, -2346.91, -6653, 124.19, -2355.06],
        [-6653.77, 125.96, -2346.91, -6650.15, 125.96, -2352.2, -6653, 124.19, -2355.06],
        [-6650.15, 125.96, -2352.2, -6649.72, 125.96, -2352.81, -6653, 124.19, -2355.06]
      ]
    }],
    outline: [[-6651.05, -2345.05], [-6647.44, -2350.34], [-6652.81, -2354.01], [-6656.42, -2348.73]],
    doors: [
      { on: [[-6656.42, -2348.73], [-6651.05, -2345.05]], s: 3.25, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The farm's stable and barn of before 1919 east of the farmhouse at Sapünerstrasse 31 (ridge 125.2; batch 3 of
    // 11/1709/1033, 42 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): dark boards over a rubble foot with a row of small stable windows and a hay door are guessed after the hay
    // barns in the meadows of the Sapün (dark weathered boards over a rubble foot, a hay door, roofs of grey slabs).
    id: 'w298838217', name: 'the stable east of Sapünerstrasse 31',
    exclude: [{ x: -6644.4, z: -2340.5, r: 3 }],
    floor: 116.35, storey: 3.3, base: 115.3, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 119.65, colour: C.barn },
    winUpTo: 119.65,
    parts: [
      { ring: [[-6640.11, -2341.94], [-6642.59, -2336.24], [-6648.81, -2338.95], [-6646.33, -2344.64]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6642.84, 125.19, -2343.94, -6646.72, 123.41, -2345.63, -6643.14, 125.19, -2343.26],
        [-6643.14, 125.19, -2343.26, -6646.72, 123.41, -2345.63, -6645.62, 125.19, -2337.56],
        [-6646.72, 123.41, -2345.63, -6649.8, 123.41, -2338.56, -6645.62, 125.19, -2337.56],
        [-6649.8, 123.41, -2338.56, -6645.92, 125.19, -2336.87, -6645.62, 125.19, -2337.56],
        [-6645.92, 125.19, -2336.87, -6642.2, 123.17, -2335.25, -6645.62, 125.19, -2337.56],
        [-6645.62, 125.19, -2337.56, -6642.2, 123.17, -2335.25, -6643.14, 125.19, -2343.26],
        [-6642.2, 123.17, -2335.25, -6639.12, 123.17, -2342.32, -6643.14, 125.19, -2343.26],
        [-6643.14, 125.19, -2343.26, -6639.12, 123.17, -2342.32, -6642.84, 125.19, -2343.94]
      ]
    }],
    outline: [[-6640.11, -2341.94], [-6642.59, -2336.24], [-6648.81, -2338.95], [-6646.33, -2344.64]],
    doors: [
      { on: [[-6648.81, -2338.95], [-6642.59, -2336.24]], s: 3.39, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The farm's smallest barn of before 1919 south-east of the farmhouse at Sapünerstrasse 31 (ridge 127.1; batch 0 of
    // 11/1709/1033, 32 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): dark boards over a rubble foot and a hay door are guessed after the hay barns in the meadows of the Sapün
    // (dark weathered boards over a rubble foot, a hay door, roofs of grey slabs).
    id: 'w298838218', name: 'the barn south-east of Sapünerstrasse 31',
    exclude: [{ x: -6638.7, z: -2347.7, r: 3 }],
    floor: 119.08, storey: 3.25, base: 118.03, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 122.33, colour: C.barn },
    winUpTo: 122.33,
    parts: [
      { ring: [[-6637.21, -2343.89], [-6634.92, -2348.98], [-6640.21, -2351.36], [-6642.5, -2346.27]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6637.14, 127.08, -2351.07, -6637.55, 127.08, -2350.16, -6633.6, 125.54, -2349.48],
        [-6637.55, 127.08, -2350.16, -6639.84, 127.08, -2345.07, -6633.6, 125.54, -2349.48],
        [-6633.6, 125.54, -2349.48, -6639.84, 127.08, -2345.07, -6636.71, 125.54, -2342.57],
        [-6636.71, 125.54, -2342.57, -6639.84, 127.08, -2345.07, -6640.25, 127.08, -2344.16],
        [-6640.25, 127.08, -2344.16, -6639.84, 127.08, -2345.07, -6643.82, 125.54, -2345.77],
        [-6643.82, 125.54, -2345.77, -6639.84, 127.08, -2345.07, -6640.71, 125.54, -2352.68],
        [-6639.84, 127.08, -2345.07, -6637.55, 127.08, -2350.16, -6640.71, 125.54, -2352.68],
        [-6637.55, 127.08, -2350.16, -6637.14, 127.08, -2351.07, -6640.71, 125.54, -2352.68]
      ]
    }],
    outline: [[-6637.21, -2343.89], [-6634.92, -2348.98], [-6640.21, -2351.36], [-6642.5, -2346.27]],
    doors: [
      { on: [[-6642.5, -2346.27], [-6637.21, -2343.89]], s: 2.9, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A hay barn at Under Strassbärg by the path (an unnamed building in no address of the register, a barn by its size
    // and its place in the meadow; ridge 155.2; batch 0 of 11/1710/1033, 37 m²). No photograph shows it (Mapillary has no
    // views here, and no web image search could be run this round): dark boards over a rubble foot and a hay door are
    // guessed after the hay barns in the meadows of the Sapün (dark weathered boards over a rubble foot, a hay door, roofs
    // of grey slabs).
    id: 'w298621584', name: 'the barn under the Strassbärg',
    exclude: [{ x: -6435, z: -2351.1, r: 3 }],
    floor: 145.73, storey: 2.65, base: 144.68, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 148.38, colour: C.barn },
    winUpTo: 148.38,
    parts: [
      { ring: [[-6433.03, -2347.34], [-6431.37, -2353.33], [-6437.08, -2354.88], [-6438.72, -2348.98]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6437.78, 153.54, -2356.1, -6434.63, 155.2, -2354.22, -6434.36, 155.2, -2355.18],
        [-6434.36, 155.2, -2355.18, -6434.63, 155.2, -2354.22, -6430.13, 153.42, -2354.04],
        [-6434.63, 155.2, -2354.22, -6436.28, 155.2, -2348.27, -6430.13, 153.42, -2354.04],
        [-6430.13, 153.42, -2354.04, -6436.28, 155.2, -2348.27, -6432.34, 153.42, -2346.1],
        [-6432.34, 153.42, -2346.1, -6436.28, 155.2, -2348.27, -6436.54, 155.2, -2347.31],
        [-6436.54, 155.2, -2347.31, -6436.28, 155.2, -2348.27, -6439.95, 153.54, -2348.29],
        [-6436.28, 155.2, -2348.27, -6434.63, 155.2, -2354.22, -6439.95, 153.54, -2348.29],
        [-6434.63, 155.2, -2354.22, -6437.78, 153.54, -2356.1, -6439.95, 153.54, -2348.29]
      ]
    }],
    outline: [[-6433.03, -2347.34], [-6431.37, -2353.33], [-6437.08, -2354.88], [-6438.72, -2348.98]],
    doors: [
      { on: [[-6431.37, -2353.33], [-6437.08, -2354.88]], s: 2.96, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-6433.03, -2347.34], [-6431.37, -2353.33]], s: 3.11, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A hay barn at Under Strassbärg below the path (an unnamed building in no address of the register, a barn by its size
    // and its place in the meadow; ridge 160.1; batch 1 of 11/1710/1033, 33 m²). No photograph shows it (Mapillary has no
    // views here, and no web image search could be run this round): dark boards over a rubble foot and a hay door are
    // guessed after the hay barns in the meadows of the Sapün (dark weathered boards over a rubble foot, a hay door, roofs
    // of grey slabs).
    id: 'w298621577', name: 'the lower barn under the Strassbärg',
    exclude: [{ x: -6433.9, z: -2366.2, r: 3 }],
    floor: 151.54, storey: 3.3, base: 150.49, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 154.84, colour: C.barn },
    winUpTo: 154.84,
    parts: [
      { ring: [[-6431.86, -2362.61], [-6430.44, -2368.37], [-6435.91, -2369.71], [-6437.33, -2363.96]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6433.04, 160.06, -2370.03, -6433.28, 160.06, -2369.06, -6429.23, 158.52, -2369.1],
        [-6433.28, 160.06, -2369.06, -6434.69, 160.06, -2363.31, -6429.23, 158.52, -2369.1],
        [-6429.23, 158.52, -2369.1, -6434.69, 160.06, -2363.31, -6431.12, 158.52, -2361.4],
        [-6431.12, 158.52, -2361.4, -6434.69, 160.06, -2363.31, -6434.93, 160.06, -2362.34],
        [-6434.93, 160.06, -2362.34, -6434.69, 160.06, -2363.31, -6438.54, 158.4, -2363.23],
        [-6438.54, 158.4, -2363.23, -6434.69, 160.06, -2363.31, -6436.65, 158.4, -2370.92],
        [-6434.69, 160.06, -2363.31, -6433.28, 160.06, -2369.06, -6436.65, 158.4, -2370.92],
        [-6433.28, 160.06, -2369.06, -6433.04, 160.06, -2370.03, -6436.65, 158.4, -2370.92]
      ]
    }],
    outline: [[-6431.86, -2362.61], [-6430.44, -2368.37], [-6435.91, -2369.71], [-6437.33, -2363.96]],
    doors: [
      { on: [[-6437.33, -2363.96], [-6431.86, -2362.61]], s: 2.82, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable and barn at Under Strassbärg east of the path (an unnamed building in no address of the register, a barn by
    // its size and its place in the meadow; ridge 155.8; batch 2 of 11/1710/1033, 48 m²). No photograph shows it
    // (Mapillary has no views here, and no web image search could be run this round): dark boards over a rubble foot with
    // a row of small stable windows and a hay door are guessed after the hay barns in the meadows of the Sapün (dark
    // weathered boards over a rubble foot, a hay door, roofs of grey slabs).
    id: 'w298621583', name: 'the stable under the Strassbärg',
    exclude: [{ x: -6426.5, z: -2350.3, r: 3 }],
    floor: 144.73, storey: 3.17, base: 143.68, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 147.9, colour: C.barn },
    winUpTo: 147.9,
    parts: [
      { ring: [[-6424.07, -2345.95], [-6422.94, -2353.74], [-6428.93, -2354.61], [-6430.06, -2346.82]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6429.77, 154.3, -2355.75, -6425.8, 155.84, -2354.16, -6425.66, 155.84, -2355.15],
        [-6425.66, 155.84, -2355.15, -6425.8, 155.84, -2354.16, -6421.81, 154.18, -2354.59],
        [-6421.81, 154.18, -2354.59, -6425.8, 155.84, -2354.16, -6423.23, 154.18, -2344.82],
        [-6425.8, 155.84, -2354.16, -6426.93, 155.84, -2346.36, -6423.23, 154.18, -2344.82],
        [-6423.23, 154.18, -2344.82, -6426.93, 155.84, -2346.36, -6427.07, 155.84, -2345.38],
        [-6427.07, 155.84, -2345.38, -6426.93, 155.84, -2346.36, -6431.19, 154.3, -2345.97],
        [-6426.93, 155.84, -2346.36, -6425.8, 155.84, -2354.16, -6431.19, 154.3, -2345.97],
        [-6425.8, 155.84, -2354.16, -6429.77, 154.3, -2355.75, -6431.19, 154.3, -2345.97]
      ]
    }],
    outline: [[-6424.07, -2345.95], [-6422.94, -2353.74], [-6428.93, -2354.61], [-6430.06, -2346.82]],
    doors: [
      { on: [[-6422.94, -2353.74], [-6428.93, -2354.61]], s: 3.03, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-6424.07, -2345.95], [-6422.94, -2353.74]], s: 3.94, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A hay barn at Matta by the Sapünerstrasse (an unnamed building in no address of the register, a barn by its size and
    // its place in the meadow; ridge 129.2; batch 1 of 11/1711/1031, 42 m²). No photograph shows it (Mapillary has no
    // views here, and no web image search could be run this round): dark boards over a rubble foot and a hay door are
    // guessed after the hay barns in the meadows of the Sapün (dark weathered boards over a rubble foot, a hay door, roofs
    // of grey slabs).
    id: 'w298621553', name: 'the barn at Matta',
    exclude: [{ x: -6267.4, z: -2229.8, r: 3 }],
    floor: 120.1, storey: 2.65, base: 119.05, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 122.75, colour: C.barn },
    winUpTo: 122.75,
    parts: [
      { ring: [[-6265.46, -2225.54], [-6263.05, -2231.17], [-6269.33, -2234.07], [-6271.75, -2228.42]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6265.82, 129.17, -2233.55, -6266.21, 129.17, -2232.63, -6261.74, 127.63, -2231.67],
        [-6266.21, 129.17, -2232.63, -6268.63, 129.17, -2226.99, -6261.74, 127.63, -2231.67],
        [-6261.74, 127.63, -2231.67, -6268.63, 129.17, -2226.99, -6264.94, 127.63, -2224.21],
        [-6264.94, 127.63, -2224.21, -6268.63, 129.17, -2226.99, -6269.02, 129.17, -2226.07],
        [-6269.02, 129.17, -2226.07, -6268.63, 129.17, -2226.99, -6273.06, 127.63, -2227.91],
        [-6268.63, 129.17, -2226.99, -6266.21, 129.17, -2232.63, -6273.06, 127.63, -2227.91],
        [-6273.06, 127.63, -2227.91, -6266.21, 129.17, -2232.63, -6269.84, 127.63, -2235.4],
        [-6266.21, 129.17, -2232.63, -6265.82, 129.17, -2233.55, -6269.84, 127.63, -2235.4]
      ]
    }],
    outline: [[-6265.46, -2225.54], [-6263.05, -2231.17], [-6269.33, -2234.07], [-6271.75, -2228.42]],
    doors: [
      { on: [[-6263.05, -2231.17], [-6269.33, -2234.07]], s: 3.46, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-6271.75, -2228.42], [-6265.46, -2225.54]], s: 3.46, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A hay barn above Matta by the Sapünerstrasse (an unnamed building in no address of the register, a barn by its size
    // and its place in the meadow; ridge 135.3; batch 0 of 11/1711/1032, 40 m²). No photograph shows it (Mapillary has no
    // views here, and no web image search could be run this round): dark boards over a rubble foot and a hay door are
    // guessed after the hay barns in the meadows of the Sapün (dark weathered boards over a rubble foot, a hay door, roofs
    // of grey slabs).
    id: 'w298621557', name: 'the upper barn at Matta',
    exclude: [{ x: -6261.8, z: -2252, r: 3 }],
    floor: 126.36, storey: 2.65, base: 125.31, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 129.01, colour: C.barn },
    winUpTo: 129.01,
    parts: [
      { ring: [[-6263.96, -2255.89], [-6265.92, -2250.05], [-6259.88, -2247.98], [-6257.82, -2254.07]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6260.82, 135.25, -2256, -6261.14, 135.25, -2255.05, -6256.54, 133.71, -2254.73],
        [-6256.54, 133.71, -2254.73, -6261.14, 135.25, -2255.05, -6259.25, 133.71, -2246.71],
        [-6261.14, 135.25, -2255.05, -6263.15, 135.25, -2249.1, -6259.25, 133.71, -2246.71],
        [-6259.25, 133.71, -2246.71, -6263.15, 135.25, -2249.1, -6263.47, 135.25, -2248.15],
        [-6263.47, 135.25, -2248.15, -6263.15, 135.25, -2249.1, -6267.19, 133.71, -2249.43],
        [-6267.19, 133.71, -2249.43, -6263.15, 135.25, -2249.1, -6264.59, 133.71, -2257.12],
        [-6263.15, 135.25, -2249.1, -6261.14, 135.25, -2255.05, -6264.59, 133.71, -2257.12],
        [-6261.14, 135.25, -2255.05, -6260.82, 135.25, -2256, -6264.59, 133.71, -2257.12]
      ]
    }],
    outline: [[-6263.96, -2255.89], [-6265.92, -2250.05], [-6259.88, -2247.98], [-6257.82, -2254.07]],
    doors: [
      { on: [[-6257.82, -2254.07], [-6263.96, -2255.89]], s: 3.2, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-6259.88, -2247.98], [-6257.82, -2254.07]], s: 3.21, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A hay barn below the Mura by the path (an unnamed building in no address of the register, a barn by its size and its
    // place in the meadow; ridge 158.4; batch 2 of 11/1711/1032, 44 m²). No photograph shows it (Mapillary has no views
    // here, and no web image search could be run this round): dark boards over a rubble foot and a hay door are guessed
    // after the hay barns in the meadows of the Sapün (dark weathered boards over a rubble foot, a hay door, roofs of grey
    // slabs).
    id: 'w298621550', name: 'the west barn below the Mura',
    exclude: [{ x: -6261.4, z: -2330.6, r: 3 }],
    floor: 149.68, storey: 3.3, base: 148.63, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 152.98, colour: C.barn },
    winUpTo: 152.98,
    parts: [
      { ring: [[-6256.97, -2332.18], [-6259.84, -2326.15], [-6265.78, -2328.99], [-6262.91, -2335.01]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6259.62, 158.43, -2334.27, -6259.94, 158.43, -2333.6, -6255.97, 156.77, -2332.53],
        [-6259.94, 158.43, -2333.6, -6262.82, 158.43, -2327.57, -6255.97, 156.77, -2332.53],
        [-6255.97, 156.77, -2332.53, -6262.82, 158.43, -2327.57, -6259.49, 156.77, -2325.15],
        [-6259.49, 156.77, -2325.15, -6262.82, 158.43, -2327.57, -6263.14, 158.43, -2326.89],
        [-6263.14, 158.43, -2326.89, -6262.82, 158.43, -2327.57, -6266.78, 156.77, -2328.63],
        [-6266.78, 156.77, -2328.63, -6262.82, 158.43, -2327.57, -6263.27, 156.77, -2336.01],
        [-6262.82, 158.43, -2327.57, -6259.94, 158.43, -2333.6, -6263.27, 156.77, -2336.01],
        [-6259.94, 158.43, -2333.6, -6259.62, 158.43, -2334.27, -6263.27, 156.77, -2336.01]
      ]
    }],
    outline: [[-6256.97, -2332.18], [-6259.84, -2326.15], [-6265.78, -2328.99], [-6262.91, -2335.01]],
    doors: [
      { on: [[-6256.97, -2332.18], [-6262.91, -2335.01]], s: 3.29, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-6259.84, -2326.15], [-6256.97, -2332.18]], s: 3.34, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A hay barn below the Mura by the path, the west barn's twin (an unnamed building in no address of the register, a
    // barn by its size and its place in the meadow; ridge 158.8; batch 1 of 11/1711/1032, 45 m²). No photograph shows it
    // (Mapillary has no views here, and no web image search could be run this round): dark boards over a rubble foot and a
    // hay door are guessed after the hay barns in the meadows of the Sapün (dark weathered boards over a rubble foot, a
    // hay door, roofs of grey slabs).
    id: 'w298621552', name: 'the east barn below the Mura',
    exclude: [{ x: -6252.3, z: -2328.2, r: 3 }],
    floor: 150.15, storey: 3.3, base: 149.1, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 153.45, colour: C.barn },
    winUpTo: 153.45,
    parts: [
      { ring: [[-6250.41, -2323.81], [-6248.06, -2330.16], [-6254.28, -2332.46], [-6256.63, -2326.1]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6250.86, 158.81, -2332, -6251.12, 158.81, -2331.29, -6247.1, 157.51, -2330.61],
        [-6251.12, 158.81, -2331.29, -6253.47, 158.81, -2324.94, -6247.1, 157.51, -2330.61],
        [-6247.1, 157.51, -2330.61, -6253.47, 158.81, -2324.94, -6249.97, 157.51, -2322.84],
        [-6249.97, 157.51, -2322.84, -6253.47, 158.81, -2324.94, -6253.72, 158.81, -2324.23],
        [-6253.72, 158.81, -2324.23, -6253.47, 158.81, -2324.94, -6257.59, 157.51, -2325.66],
        [-6257.59, 157.51, -2325.66, -6253.47, 158.81, -2324.94, -6254.72, 157.51, -2333.42],
        [-6253.47, 158.81, -2324.94, -6251.12, 158.81, -2331.29, -6254.72, 157.51, -2333.42],
        [-6251.12, 158.81, -2331.29, -6250.86, 158.81, -2332, -6254.72, 157.51, -2333.42]
      ]
    }],
    outline: [[-6250.41, -2323.81], [-6248.06, -2330.16], [-6254.28, -2332.46], [-6256.63, -2326.1]],
    doors: [
      { on: [[-6248.06, -2330.16], [-6254.28, -2332.46]], s: 3.32, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-6254.28, -2332.46], [-6256.63, -2326.1]], s: 3.39, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The farmhouse of before 1919 at Sapünerstrasse 58, the first house of Dörfji (two storeys in the Swiss building
    // register; ridge 171.4; batch 0 of 11/1713/1031, 82 m²). No photograph shows it (Mapillary has no views here, and no
    // web image search could be run this round): a whitewashed rubble ground floor under dark logs, green shutters and a
    // carved balcony to the valley are guessed after the Walser hamlet of Dörfji in the Sapün (whitewashed rubble ground
    // floors under dark weathered logs, small windows with green or brown shutters, carved balconies, roofs of grey slabs,
    // dark barns on rubble feet).
    id: 'w298621594', name: 'the farmhouse at Sapünerstrasse 58',
    exclude: [{ x: -5972.5, z: -2237.4, r: 3 }],
    floor: 158.92, storey: 2.71, base: 157.87, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 161.63, colour: C.logs },
    parts: [
      { ring: [[-5966.14, -2236.91], [-5972.78, -2243.72], [-5978.92, -2237.74], [-5972.27, -2230.92]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5975.66, 171.4, -2234.39, -5969.52, 171.4, -2240.37, -5972.77, 169.86, -2245.14],
        [-5972.77, 169.86, -2245.14, -5969.52, 171.4, -2240.37, -5968.81, 171.4, -2241.07],
        [-5968.81, 171.4, -2241.07, -5969.52, 171.4, -2240.37, -5964.72, 169.86, -2236.89],
        [-5964.72, 169.86, -2236.89, -5969.52, 171.4, -2240.37, -5972.29, 169.86, -2229.51],
        [-5969.52, 171.4, -2240.37, -5975.66, 171.4, -2234.39, -5972.29, 169.86, -2229.51],
        [-5972.29, 169.86, -2229.51, -5975.66, 171.4, -2234.39, -5976.37, 171.4, -2233.69],
        [-5976.37, 171.4, -2233.69, -5975.66, 171.4, -2234.39, -5980.33, 169.86, -2237.76],
        [-5975.66, 171.4, -2234.39, -5972.77, 169.86, -2245.14, -5980.33, 169.86, -2237.76]
      ]
    }],
    outline: [[-5966.14, -2236.91], [-5972.78, -2243.72], [-5978.92, -2237.74], [-5972.27, -2230.92]],
    balconies: [
      { on: [[-5978.92, -2237.74], [-5972.27, -2230.92]], s0: 0.5, s1: 9, floors: [161.63, 164.34, 167.05], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-5972.78, -2243.72], [-5978.92, -2237.74]], s: 4.29, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5972.08, -2239.13, 172.3]]
  },
  {
    // The farmhouse of before 1919 at Sapünerstrasse 70 in Dörfji (two storeys in the Swiss building register; ridge
    // 173.2; batches 10 of 11/1713/1031, 5 of 11/1713/1032, 106 m², the house and its lower stable end on the tiles'
    // seam). No photograph shows it (Mapillary has no views here, and no web image search could be run this round): a
    // whitewashed rubble ground floor under dark logs, brown shutters and a carved balcony to the valley are guessed after
    // the Walser hamlet of Dörfji in the Sapün (whitewashed rubble ground floors under dark weathered logs, small windows
    // with green or brown shutters, carved balconies, roofs of grey slabs, dark barns on rubble feet).
    id: 'w298621586', name: 'the farmhouse at Sapünerstrasse 70',
    exclude: [{ x: -5954.4, z: -2238.8, r: 3 }, { x: -5959.9, z: -2244, r: 3 }],
    floor: 162.57, storey: 2.91, base: 161.52, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 165.48, colour: C.logs },
    parts: [
      { ring: [[-5955.01, -2233.15], [-5949.49, -2241.45], [-5953.81, -2244.32], [-5959.33, -2236.02]], roof: 0 },
      { ring: [[-5958.89, -2238.84], [-5954.8, -2244.98], [-5960.97, -2249.09], [-5965.06, -2242.95]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5954.09, 170.72, -2245.71, -5951.7, 172.02, -2242.92, -5953.41, 171.02, -2245.26],
        [-5953.41, 171.02, -2245.26, -5951.7, 172.02, -2242.92, -5951.15, 172.02, -2243.75],
        [-5951.15, 172.02, -2243.75, -5951.7, 172.02, -2242.92, -5948.1, 170.72, -2241.73],
        [-5951.7, 172.02, -2242.92, -5957.22, 172.02, -2234.62, -5948.1, 170.72, -2241.73],
        [-5948.1, 170.72, -2241.73, -5957.22, 172.02, -2234.62, -5954.73, 170.72, -2231.76],
        [-5954.73, 170.72, -2231.76, -5957.22, 172.02, -2234.62, -5957.78, 172.02, -2233.79],
        [-5957.78, 172.02, -2233.79, -5957.22, 172.02, -2234.62, -5960.72, 170.72, -2235.75],
        [-5957.22, 172.02, -2234.62, -5951.7, 172.02, -2242.92, -5960.72, 170.72, -2235.75],
        [-5951.7, 172.02, -2242.92, -5954.09, 170.72, -2245.71, -5960.72, 170.72, -2235.75]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-5962.51, 173.16, -2240.05, -5961.95, 173.16, -2240.88, -5966.45, 171.27, -2242.67],
        [-5966.45, 171.27, -2242.67, -5961.95, 173.16, -2240.88, -5961.25, 171.27, -2250.48],
        [-5961.95, 173.16, -2240.88, -5957.86, 173.16, -2247.02, -5961.25, 171.27, -2250.48],
        [-5961.25, 171.27, -2250.48, -5957.86, 173.16, -2247.02, -5957.31, 173.16, -2247.86],
        [-5957.31, 173.16, -2247.86, -5957.86, 173.16, -2247.02, -5953.41, 171.45, -2245.26],
        [-5957.86, 173.16, -2247.02, -5961.95, 173.16, -2240.88, -5953.41, 171.45, -2245.26],
        [-5953.41, 171.45, -2245.26, -5961.95, 173.16, -2240.88, -5958.61, 171.45, -2237.45],
        [-5961.95, 173.16, -2240.88, -5962.51, 173.16, -2240.05, -5958.61, 171.45, -2237.45]
      ]
    }],
    outline: [[-5958.89, -2238.84], [-5954.8, -2244.98], [-5960.97, -2249.09], [-5965.06, -2242.95]],
    more: [{ id: 'w298621586', ring: [[-5955.01, -2233.15], [-5949.49, -2241.45], [-5953.81, -2244.32], [-5959.33, -2236.02]] }],
    balconies: [
      { on: [[-5959.33, -2236.02], [-5955.01, -2233.15]], s0: 0.5, s1: 4.5, floors: [165.48, 168.39], depth: 1.1, rail: 'carved' },
      { on: [[-5965.06, -2242.95], [-5958.89, -2238.84]], s0: 0.5, s1: 6.75, floors: [165.48, 168.39], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-5949.49, -2241.45], [-5953.81, -2244.32]], s: 2.59, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5954.22, -2240.76, 172.92]]
  },
  {
    // The tall farmhouse of before 1919 at Sapünerstrasse 64 in Dörfji (three storeys in the Swiss building register;
    // ridge 176.6; batch 24 of 11/1713/1032, 53 m²). No photograph shows it (Mapillary has no views here, and no web image
    // search could be run this round): a whitewashed rubble ground floor under two storeys of dark logs, green shutters
    // and carved balconies to the valley are guessed after the Walser hamlet of Dörfji in the Sapün (whitewashed rubble
    // ground floors under dark weathered logs, small windows with green or brown shutters, carved balconies, roofs of grey
    // slabs, dark barns on rubble feet).
    id: 'w298621572', name: 'the farmhouse at Sapünerstrasse 64',
    exclude: [{ x: -5954.7, z: -2267.6, r: 3 }],
    floor: 167.1, storey: 2.67, base: 166.05, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 169.77, colour: C.logs },
    parts: [
      { ring: [[-5949.08, -2269.12], [-5959.5, -2270.93], [-5960.36, -2265.98], [-5949.94, -2264.17]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5959.92, 176.59, -2268.51, -5949.49, 176.59, -2266.71, -5947.92, 175.29, -2269.94],
        [-5947.92, 175.29, -2269.94, -5949.49, 176.59, -2266.71, -5948.51, 176.59, -2266.54],
        [-5948.51, 176.59, -2266.54, -5949.49, 176.59, -2266.71, -5949.12, 175.05, -2263.02],
        [-5949.49, 176.59, -2266.71, -5959.92, 176.59, -2268.51, -5949.12, 175.05, -2263.02],
        [-5949.12, 175.05, -2263.02, -5959.92, 176.59, -2268.51, -5961.51, 175.05, -2265.16],
        [-5961.51, 175.05, -2265.16, -5959.92, 176.59, -2268.51, -5960.9, 176.59, -2268.68],
        [-5960.9, 176.59, -2268.68, -5959.92, 176.59, -2268.51, -5960.31, 175.29, -2272.08],
        [-5959.92, 176.59, -2268.51, -5947.92, 175.29, -2269.94, -5960.31, 175.29, -2272.08]
      ]
    }],
    outline: [[-5949.08, -2269.12], [-5959.5, -2270.93], [-5960.36, -2265.98], [-5949.94, -2264.17]],
    balconies: [
      { on: [[-5959.5, -2270.93], [-5960.36, -2265.98]], s0: 0.5, s1: 4.5, floors: [169.77, 172.44], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-5949.08, -2269.12], [-5959.5, -2270.93]], s: 5.29, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5952.69, -2268.18, 177.49]]
  },
  {
    // A small holiday house of 1971–80 at Sapünerstrasse 62 in Dörfji (one storey and the attic in the Swiss building
    // register; ridge 173.6; batch 17 of 11/1713/1032, 40 m²). No photograph shows it (Mapillary has no views here, and no
    // web image search could be run this round): white render under larch boards, brown shutters and a timber balcony are
    // guessed after the Walser hamlet of Dörfji in the Sapün (whitewashed rubble ground floors under dark weathered logs,
    // small windows with green or brown shutters, carved balconies, roofs of grey slabs, dark barns on rubble feet).
    id: 'w298621569', name: 'the Ferienhaus at Sapünerstrasse 62',
    exclude: [{ x: -5953.9, z: -2258.1, r: 3 }],
    floor: 164.56, storey: 2.65, base: 163.51, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 169.86, colour: C.larch },
    parts: [
      { ring: [[-5951.69, -2254.12], [-5949.92, -2260.06], [-5956.14, -2261.91], [-5957.91, -2255.97]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-5954.99, 173.63, -2254.06, -5954.71, 173.63, -2255.02, -5959.16, 171.97, -2255.3],
        [-5959.16, 171.97, -2255.3, -5954.71, 173.63, -2255.02, -5956.81, 171.97, -2263.16],
        [-5954.71, 173.63, -2255.02, -5952.94, 173.63, -2260.96, -5956.81, 171.97, -2263.16],
        [-5956.81, 171.97, -2263.16, -5952.94, 173.63, -2260.96, -5952.65, 173.63, -2261.92],
        [-5952.65, 173.63, -2261.92, -5952.94, 173.63, -2260.96, -5948.68, 171.85, -2260.74],
        [-5952.94, 173.63, -2260.96, -5954.71, 173.63, -2255.02, -5948.68, 171.85, -2260.74],
        [-5948.68, 171.85, -2260.74, -5954.71, 173.63, -2255.02, -5951.02, 171.85, -2252.87],
        [-5954.71, 173.63, -2255.02, -5954.99, 173.63, -2254.06, -5951.02, 171.85, -2252.87]
      ]
    }],
    outline: [[-5951.69, -2254.12], [-5949.92, -2260.06], [-5956.14, -2261.91], [-5957.91, -2255.97]],
    balconies: [
      { on: [[-5957.91, -2255.97], [-5951.69, -2254.12]], s0: 0.5, s1: 5.75, floors: [167.21, 169.86], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-5949.92, -2260.06], [-5956.14, -2261.91]], s: 3.24, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5953.31, -2256.55, 174.53]]
  },
  {
    // The farmhouse of before 1919 at Sapünerstrasse 68 in Dörfji (two storeys in the Swiss building register; ridge
    // 174.0; batch 11 of 11/1713/1032, 62 m²). No photograph shows it (Mapillary has no views here, and no web image
    // search could be run this round): a whitewashed rubble ground floor under dark logs, brown shutters and a carved
    // balcony to the valley are guessed after the Walser hamlet of Dörfji in the Sapün (whitewashed rubble ground floors
    // under dark weathered logs, small windows with green or brown shutters, carved balconies, roofs of grey slabs, dark
    // barns on rubble feet).
    id: 'w298621603', name: 'the farmhouse at Sapünerstrasse 68',
    exclude: [{ x: -5946.9, z: -2250.8, r: 3 }],
    floor: 163.83, storey: 2.66, base: 162.78, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 166.49, colour: C.logs },
    parts: [
      { ring: [[-5944.15, -2248.51], [-5941.64, -2253.98], [-5948.35, -2256.12], [-5952.21, -2247.7], [-5947.12, -2245.37], [-5945.41, -2249.09]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5948.22, 172.72, -2257.13, -5948.89, 172.44, -2257.34, -5948.34, 172.75, -2256.72],
        [-5948.89, 172.44, -2257.34, -5953.54, 172.44, -2247.21, -5948.34, 172.75, -2256.72],
        [-5953.54, 172.44, -2247.21, -5949.66, 173.98, -2246.53, -5948.34, 172.75, -2256.72],
        [-5949.66, 173.98, -2246.53, -5945.66, 173.98, -2255.26, -5948.34, 172.75, -2256.72],
        [-5948.34, 172.75, -2256.72, -5945.66, 173.98, -2255.26, -5945.37, 173.98, -2255.88],
        [-5945.37, 173.98, -2255.88, -5945.66, 173.98, -2255.26, -5941, 172.03, -2254.65],
        [-5940.95, 172.04, -2254.81, -5941, 172.03, -2254.65, -5940.26, 171.73, -2254.59],
        [-5940.26, 171.73, -2254.59, -5941, 172.03, -2254.65, -5943.66, 171.73, -2247.18],
        [-5943.66, 171.73, -2247.18, -5941, 172.03, -2254.65, -5944.92, 172.33, -2247.76],
        [-5941, 172.03, -2254.65, -5945.66, 173.98, -2255.26, -5944.92, 172.33, -2247.76],
        [-5945.66, 173.98, -2255.26, -5949.66, 173.98, -2246.53, -5944.92, 172.33, -2247.76],
        [-5944.92, 172.33, -2247.76, -5949.66, 173.98, -2246.53, -5946.63, 172.33, -2244.04],
        [-5946.63, 172.33, -2244.04, -5949.66, 173.98, -2246.53, -5950.08, 173.98, -2245.62],
        [-5949.66, 173.98, -2246.53, -5953.54, 172.44, -2247.21, -5950.08, 173.98, -2245.62]
      ]
    }],
    outline: [[-5944.15, -2248.51], [-5941.64, -2253.98], [-5948.35, -2256.12], [-5952.21, -2247.7], [-5947.12, -2245.37], [-5945.41, -2249.09]],
    balconies: [
      { on: [[-5952.21, -2247.7], [-5947.12, -2245.37]], s0: 0.5, s1: 5, floors: [166.49, 169.15], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-5941.64, -2253.98], [-5948.35, -2256.12]], s: 3.52, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5947.84, -2252.66, 174.88]]
  },
  {
    // A stable of 1961–70 at Sapünerstrasse 66.1 in Dörfji (ridge 176.0; batch 22 of 11/1713/1032, 55 m²). No photograph
    // shows it (Mapillary has no views here, and no web image search could be run this round): a concrete foot with a row
    // of stable windows under larch boards and a hay door are guessed.
    id: 'w298621571', name: 'the stable at Sapünerstrasse 66.1',
    exclude: [{ x: -5943.7, z: -2259.2, r: 3 }],
    floor: 165.11, storey: 3.02, base: 164.06, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 168.13, colour: C.larch },
    winUpTo: 168.13,
    parts: [
      { ring: [[-5939.04, -2261.59], [-5946.38, -2263.65], [-5948.34, -2256.72], [-5941, -2254.65]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-5944.88, 176.03, -2254.97, -5944.68, 176.03, -2255.69, -5949.26, 174.25, -2256.2],
        [-5944.68, 176.03, -2255.69, -5942.73, 176.03, -2262.62, -5949.26, 174.25, -2256.2],
        [-5949.26, 174.25, -2256.2, -5942.73, 176.03, -2262.62, -5946.9, 174.25, -2264.58],
        [-5946.9, 174.25, -2264.58, -5942.73, 176.03, -2262.62, -5942.52, 176.03, -2263.35],
        [-5942.52, 176.03, -2263.35, -5942.73, 176.03, -2262.62, -5938.12, 174.25, -2262.11],
        [-5942.73, 176.03, -2262.62, -5944.68, 176.03, -2255.69, -5938.12, 174.25, -2262.11],
        [-5938.12, 174.25, -2262.11, -5944.68, 176.03, -2255.69, -5940.48, 174.25, -2253.73],
        [-5944.68, 176.03, -2255.69, -5944.88, 176.03, -2254.97, -5940.48, 174.25, -2253.73]
      ]
    }],
    outline: [[-5939.04, -2261.59], [-5946.38, -2263.65], [-5948.34, -2256.72], [-5941, -2254.65]],
    doors: [
      { on: [[-5939.04, -2261.59], [-5946.38, -2263.65]], s: 3.81, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-5948.34, -2256.72], [-5941, -2254.65]], s: 3.81, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A small old house of before 1919 at Sapünerstrasse 76 at the foot of Dörfji (one storey and the attic in the Swiss
    // building register; ridge 170.6; batch 7 of 11/1713/1031, 42 m²). No photograph shows it (Mapillary has no views
    // here, and no web image search could be run this round): a whitewashed rubble ground floor under dark logs and green
    // shutters are guessed after the Walser hamlet of Dörfji in the Sapün (whitewashed rubble ground floors under dark
    // weathered logs, small windows with green or brown shutters, carved balconies, roofs of grey slabs, dark barns on
    // rubble feet).
    id: 'w298621597', name: 'the house at Sapünerstrasse 76',
    exclude: [{ x: -5937.3, z: -2233.4, r: 3 }],
    floor: 159.96, storey: 2.96, base: 158.91, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 162.92, colour: C.logs },
    parts: [
      { ring: [[-5939.95, -2232.25], [-5940.3, -2232.05], [-5940.8, -2233.1], [-5940.45, -2233.3], [-5941.7, -2235.85], [-5937.05, -2238.15], [-5933.25, -2230.3], [-5937.25, -2228.4], [-5939.1, -2232.2], [-5939.8, -2231.9]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5939.74, 170.55, -2238.11, -5939.23, 170.55, -2237.07, -5935.6, 168.41, -2240.15],
        [-5933.01, 168.41, -2234.89, -5935.6, 168.41, -2240.15, -5933.95, 168.9, -2234.43],
        [-5935.6, 168.41, -2240.15, -5939.23, 170.55, -2237.07, -5933.95, 168.9, -2234.43],
        [-5939.23, 170.55, -2237.07, -5935.39, 170.55, -2229.28, -5933.95, 168.9, -2234.43],
        [-5933.95, 168.9, -2234.43, -5935.39, 170.55, -2229.28, -5931.64, 168.9, -2229.75],
        [-5931.64, 168.9, -2229.75, -5935.39, 170.55, -2229.28, -5934.84, 170.55, -2228.17],
        [-5934.84, 170.55, -2228.17, -5935.39, 170.55, -2229.28, -5937.9, 169.09, -2226.66],
        [-5937.9, 169.09, -2226.66, -5935.39, 170.55, -2229.28, -5942.99, 169.01, -2236.5],
        [-5935.39, 170.55, -2229.28, -5939.23, 170.55, -2237.07, -5942.99, 169.01, -2236.5],
        [-5939.23, 170.55, -2237.07, -5939.74, 170.55, -2238.11, -5942.99, 169.01, -2236.5]
      ]
    }],
    outline: [[-5939.95, -2232.25], [-5940.3, -2232.05], [-5940.8, -2233.1], [-5940.45, -2233.3], [-5941.7, -2235.85], [-5937.05, -2238.15], [-5933.25, -2230.3], [-5937.25, -2228.4], [-5939.1, -2232.2], [-5939.8, -2231.9]],
    doors: [
      { on: [[-5937.05, -2238.15], [-5941.7, -2235.85]], s: 2.59, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5938.83, -2234.23, 171.45]]
  },
  {
    // The holiday house of 1996–2000 at Sapünerstrasse 80 in Dörfji (three storeys in the Swiss building register; ridge
    // 174.0; batch 31 of 11/1713/1032, 49 m²). No photograph shows it (Mapillary has no views here, and no web image
    // search could be run this round): white render under fresh larch boards, brown shutters and a timber balcony to the
    // valley are guessed.
    id: 'w298621581', name: 'the Ferienhaus at Sapünerstrasse 80',
    exclude: [{ x: -5935.9, z: -2248.2, r: 3 }],
    floor: 163.52, storey: 2.81, base: 162.47, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 169.14, colour: C.freshLarch },
    parts: [
      { ring: [[-5933.91, -2243.46], [-5931.3, -2249.69], [-5937.62, -2252.88], [-5940.42, -2246.18]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-5938.12, 172.08, -2254.25, -5934.53, 173.97, -2251.32, -5934.15, 173.97, -2252.25],
        [-5934.15, 173.97, -2252.25, -5934.53, 173.97, -2251.32, -5930.02, 171.84, -2250.17],
        [-5934.53, 173.97, -2251.32, -5937.24, 173.97, -2244.85, -5930.02, 171.84, -2250.17],
        [-5930.02, 171.84, -2250.17, -5937.24, 173.97, -2244.85, -5933.38, 171.84, -2242.15],
        [-5933.38, 171.84, -2242.15, -5937.24, 173.97, -2244.85, -5937.63, 173.97, -2243.93],
        [-5937.63, 173.97, -2243.93, -5937.24, 173.97, -2244.85, -5941.73, 172.08, -2245.64],
        [-5937.24, 173.97, -2244.85, -5934.53, 173.97, -2251.32, -5941.73, 172.08, -2245.64],
        [-5934.53, 173.97, -2251.32, -5938.12, 172.08, -2254.25, -5941.73, 172.08, -2245.64]
      ]
    }],
    outline: [[-5933.91, -2243.46], [-5931.3, -2249.69], [-5937.62, -2252.88], [-5940.42, -2246.18]],
    balconies: [
      { on: [[-5940.42, -2246.18], [-5933.91, -2243.46]], s0: 0.5, s1: 6.5, floors: [166.33, 169.14], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-5931.3, -2249.69], [-5937.62, -2252.88]], s: 3.54, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5936.2, -2249.69, 174.87]]
  },
  {
    // The second house of 1996–2000 at Sapünerstrasse 80 in Dörfji, south of the first (ridge 175.3; batch 19 of
    // 11/1713/1032, 36 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): white render under fresh larch boards and brown shutters are guessed like its neighbour's.
    id: 'w298621575', name: 'the annex of Sapünerstrasse 80',
    exclude: [{ x: -5929, z: -2256.2, r: 3 }],
    floor: 166.71, storey: 3.3, base: 165.66, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 170.01, colour: C.freshLarch },
    parts: [
      { ring: [[-5927.83, -2251.99], [-5925.41, -2258.6], [-5930.23, -2260.37], [-5932.65, -2253.76]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-5930.46, 175.3, -2252.16, -5930.2, 175.3, -2252.86, -5933.61, 173.92, -2253.31],
        [-5933.61, 173.92, -2253.31, -5930.2, 175.3, -2252.86, -5930.68, 173.92, -2261.33],
        [-5930.2, 175.3, -2252.86, -5927.78, 175.3, -2259.47, -5930.68, 173.92, -2261.33],
        [-5930.68, 173.92, -2261.33, -5927.78, 175.3, -2259.47, -5927.53, 175.3, -2260.17],
        [-5927.53, 175.3, -2260.17, -5927.78, 175.3, -2259.47, -5924.44, 173.92, -2259.05],
        [-5927.78, 175.3, -2259.47, -5930.2, 175.3, -2252.86, -5924.44, 173.92, -2259.05],
        [-5924.44, 173.92, -2259.05, -5930.2, 175.3, -2252.86, -5927.38, 173.92, -2251.03],
        [-5930.2, 175.3, -2252.86, -5930.46, 175.3, -2252.16, -5927.38, 173.92, -2251.03]
      ]
    }],
    outline: [[-5927.83, -2251.99], [-5925.41, -2258.6], [-5930.23, -2260.37], [-5932.65, -2253.76]],
    balconies: [
      { on: [[-5932.65, -2253.76], [-5927.83, -2251.99]], s0: 0.5, s1: 4.5, floors: [170.01], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-5925.41, -2258.6], [-5930.23, -2260.37]], s: 2.57, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5928.59, -2254.65, 176.2]]
  },
  {
    // Haus Georg, a holiday house of 1971–80 at Sapünerstrasse 78 in Dörfji (two storeys in the Swiss building register;
    // ridge 170.7; batch 6 of 11/1713/1031, 37 m²). No photograph shows it (Mapillary has no views here, and no web image
    // search could be run this round): cream render under larch boards, brown shutters and a timber balcony are guessed.
    id: 'w298621562', name: 'Haus Georg',
    exclude: [{ x: -5918.5, z: -2240.4, r: 3 }],
    floor: 161.87, storey: 2.65, base: 160.82, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 167.17, colour: C.larch },
    parts: [
      { ring: [[-5915, -2242.97], [-5917.92, -2243.48], [-5920.95, -2243.89], [-5922.04, -2237.9], [-5916.12, -2236.82]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-5919.2, 170.71, -2236.62, -5917.94, 170.71, -2243.48, -5922.91, 169.37, -2237.29],
        [-5922.91, 169.37, -2237.29, -5917.94, 170.71, -2243.48, -5921.56, 169.37, -2244.73],
        [-5921.56, 169.37, -2244.73, -5917.94, 170.71, -2243.48, -5917.81, 170.71, -2244.22],
        [-5917.8, 170.71, -2244.22, -5917.93, 170.71, -2243.48, -5914.13, 169.29, -2243.58],
        [-5914.13, 169.29, -2243.58, -5917.93, 170.71, -2243.48, -5915.52, 169.29, -2235.95],
        [-5917.93, 170.71, -2243.48, -5919.06, 170.71, -2237.35, -5915.52, 169.29, -2235.95],
        [-5919.06, 170.71, -2237.35, -5919.2, 170.71, -2236.62, -5915.52, 169.29, -2235.95],
        [-5917.93, 170.71, -2243.48, -5917.94, 170.71, -2243.48, -5919.06, 170.71, -2237.35],
        [-5919.06, 170.71, -2237.35, -5917.94, 170.71, -2243.48, -5919.2, 170.71, -2236.62]
      ]
    }],
    outline: [[-5915, -2242.97], [-5917.92, -2243.48], [-5920.95, -2243.89], [-5922.04, -2237.9], [-5916.12, -2236.82]],
    balconies: [
      { on: [[-5922.04, -2237.9], [-5916.12, -2236.82]], s0: 0.5, s1: 5.5, floors: [164.52, 167.17], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-5917.92, -2243.48], [-5920.95, -2243.89]], s: 1.53, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5917.82, -2239.12, 171.61]]
  },
  {
    // The double house of 1971–80 that the register numbers Sapünerstrasse 78 with Haus Georg, in Dörfji (two storeys;
    // ridge 177.8; batch 8 of 11/1713/1032, 93 m²): one batch of the survey holds both its halves under their crossed
    // roofs and the lean-to on its east (in no list), one outline. No photograph shows it (Mapillary has no views here,
    // and no web image search could be run this round): cream render under larch boards, brown shutters and timber
    // balconies are guessed like Haus Georg's.
    id: 'w1513425113', name: 'the double house of Haus Georg',
    exclude: [{ x: -5913.1, z: -2253.2, r: 3 }],
    floor: 167.64, storey: 2.96, base: 166.59, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w298621564', 'w1574230292'],
    timber: { from: 170.6, colour: C.larch },
    parts: [
      { ring: [[-5906.19, -2248.05], [-5905.04, -2251.58], [-5907.08, -2252.25], [-5906.48, -2254], [-5913.81, -2256.32], [-5913.59, -2256.99], [-5919.11, -2258.42], [-5921.14, -2252.22], [-5916.15, -2250.58], [-5908.47, -2248.38], [-5908.35, -2248.76]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-5915.08, 177.75, -2250.05, -5914.85, 177.75, -2250.77, -5916.19, 177.3, -2249.8],
        [-5916.19, 177.3, -2249.8, -5914.85, 177.75, -2250.77, -5922.09, 174.43, -2251.74],
        [-5922.09, 174.43, -2251.74, -5914.85, 177.75, -2250.77, -5919.6, 174.43, -2259.32],
        [-5914.85, 177.75, -2250.77, -5913.1, 177.75, -2256.1, -5919.6, 174.43, -2259.32],
        [-5912.63, 177.75, -2257.52, -5919.6, 174.43, -2259.32, -5912.87, 177.75, -2256.81],
        [-5919.6, 174.43, -2259.32, -5913.1, 177.75, -2256.1, -5912.87, 177.75, -2256.81],
        [-5912.87, 177.75, -2256.81, -5913.1, 177.75, -2256.1, -5905.52, 174.5, -2254.49],
        [-5905.52, 174.5, -2254.49, -5913.1, 177.75, -2256.1, -5906.12, 174.51, -2252.73],
        [-5913.1, 177.75, -2256.1, -5914.85, 177.75, -2250.77, -5906.12, 174.51, -2252.73],
        [-5904.09, 173.6, -2252.06, -5906.12, 174.51, -2252.73, -5905.72, 173.6, -2247.1],
        [-5905.72, 173.6, -2247.1, -5906.12, 174.51, -2252.73, -5907.87, 174.56, -2247.81],
        [-5906.12, 174.51, -2252.73, -5914.85, 177.75, -2250.77, -5907.87, 174.56, -2247.81],
        [-5914.85, 177.75, -2250.77, -5915.08, 177.75, -2250.05, -5907.87, 174.56, -2247.81],
        [-5907.87, 174.56, -2247.81, -5915.08, 177.75, -2250.05, -5908, 174.56, -2247.41]
      ]
    }],
    outline: [[-5906.19, -2248.05], [-5905.04, -2251.58], [-5907.08, -2252.25], [-5906.48, -2254], [-5913.81, -2256.32], [-5913.59, -2256.99], [-5919.11, -2258.42], [-5921.14, -2252.22], [-5916.15, -2250.58], [-5908.47, -2248.38], [-5908.35, -2248.76]],
    balconies: [
      { on: [[-5921.14, -2252.22], [-5916.15, -2250.58]], s0: 0.5, s1: 4.75, floors: [170.6], depth: 1.3, rail: 'timber' },
      { on: [[-5921.14, -2252.22], [-5916.15, -2250.58]], s0: 2.75, s1: 4.75, floors: [173.56], depth: 1.3, rail: 'timber' },
      { on: [[-5916.15, -2250.58], [-5908.47, -2248.38]], s0: 0.5, s1: 7.25, floors: [170.6], depth: 1.3, rail: 'timber' },
      { on: [[-5916.15, -2250.58], [-5908.47, -2248.38]], s0: 0.5, s1: 5.25, floors: [173.56], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-5906.48, -2254], [-5913.81, -2256.32]], s: 3.84, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5913.37, -2252.38, 178.65]]
  },
  {
    // The farm's barn of before 1919 at Sapünerstrasse 89 in Dörfji (the register numbers it with the farmhouse east of
    // it; ridge 177.1; batch 7 of 11/1713/1032, 41 m²). No photograph shows it (Mapillary has no views here, and no web
    // image search could be run this round): dark boards over a rubble foot and a hay door are guessed after the Walser
    // hamlet of Dörfji in the Sapün (whitewashed rubble ground floors under dark weathered logs, small windows with green
    // or brown shutters, carved balconies, roofs of grey slabs, dark barns on rubble feet).
    id: 'w298621555', name: 'the barn at Sapünerstrasse 89',
    exclude: [{ x: -5908.6, z: -2262.6, r: 3 }],
    floor: 168.27, storey: 3.3, base: 167.22, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 171.57, colour: C.barn },
    winUpTo: 171.57,
    parts: [
      { ring: [[-5906.76, -2258.39], [-5904.38, -2264.03], [-5910.56, -2266.65], [-5912.94, -2261]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5907.45, 177.11, -2265.33, -5909.84, 177.11, -2259.69, -5903.07, 175.46, -2264.56],
        [-5903.07, 175.46, -2264.56, -5909.84, 177.11, -2259.69, -5906.23, 175.46, -2257.08],
        [-5906.23, 175.46, -2257.08, -5909.84, 177.11, -2259.69, -5910.23, 177.11, -2258.77],
        [-5910.23, 177.11, -2258.77, -5909.84, 177.11, -2259.69, -5914.25, 175.46, -2260.47],
        [-5914.25, 175.46, -2260.47, -5909.84, 177.11, -2259.69, -5911.09, 175.46, -2267.96],
        [-5909.84, 177.11, -2259.69, -5907.45, 177.11, -2265.33, -5911.09, 175.46, -2267.96],
        [-5911.09, 175.46, -2267.96, -5907.45, 177.11, -2265.33, -5907.06, 177.11, -2266.25],
        [-5907.45, 177.11, -2265.33, -5903.07, 175.46, -2264.56, -5907.06, 177.11, -2266.25]
      ]
    }],
    outline: [[-5906.76, -2258.39], [-5904.38, -2264.03], [-5910.56, -2266.65], [-5912.94, -2261]],
    doors: [
      { on: [[-5912.94, -2261], [-5906.76, -2258.39]], s: 3.35, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-5904.38, -2264.03], [-5910.56, -2266.65]], s: 3.36, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The farmhouse of before 1919 at Sapünerstrasse 89 in Dörfji (two storeys in the Swiss building register; ridge
    // 178.9; batches 6 of 11/1713/1032, 0 of 11/1714/1032, 77 m², its lower stable end on the west on the tiles' seam). No
    // photograph shows it (Mapillary has no views here, and no web image search could be run this round): a whitewashed
    // rubble ground floor under dark logs, green shutters and a carved balcony to the valley are guessed after the Walser
    // hamlet of Dörfji in the Sapün (whitewashed rubble ground floors under dark weathered logs, small windows with green
    // or brown shutters, carved balconies, roofs of grey slabs, dark barns on rubble feet).
    id: 'w298621598', name: 'the farmhouse at Sapünerstrasse 89',
    exclude: [{ x: -5907.7, z: -2274.8, r: 3 }, { x: -5902.9, z: -2275.8, r: 3 }],
    floor: 168.67, storey: 2.99, base: 167.62, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 171.66, colour: C.logs },
    parts: [
      { ring: [[-5904.87, -2276.48], [-5908.1, -2277.65], [-5910.01, -2272.61], [-5905.14, -2270.92]], roof: 0 },
      { ring: [[-5902, -2269.75], [-5898.25, -2279.9], [-5902.95, -2281.65], [-5906.7, -2271.55]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5904.3, 177.21, -2278.02, -5908.73, 176.17, -2279.53, -5904.87, 177.2, -2276.48],
        [-5908.73, 176.17, -2279.53, -5911.17, 176.17, -2272.35, -5904.87, 177.2, -2276.48],
        [-5904.87, 177.2, -2276.48, -5911.17, 176.17, -2272.35, -5906.7, 177.17, -2271.55],
        [-5904.41, 177.71, -2270.67, -5905.13, 177.54, -2270.95, -5904.59, 177.71, -2270.12],
        [-5905.13, 177.54, -2270.95, -5906.7, 177.17, -2271.55, -5904.59, 177.71, -2270.12],
        [-5906.7, 177.17, -2271.55, -5911.17, 176.17, -2272.35, -5904.59, 177.71, -2270.12]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-5900.84, 178.9, -2281.16, -5900.93, 178.9, -2280.9, -5897.68, 177.83, -2280],
        [-5900.93, 178.9, -2280.9, -5904.4, 178.9, -2270.67, -5897.68, 177.83, -2280],
        [-5897.68, 177.83, -2280, -5904.4, 178.9, -2270.67, -5901.6, 177.83, -2268.47],
        [-5901.6, 177.83, -2268.47, -5904.4, 178.9, -2270.67, -5904.79, 178.9, -2269.55],
        [-5904.79, 178.9, -2269.55, -5904.4, 178.9, -2270.67, -5908.16, 177.82, -2270.7],
        [-5908.16, 177.82, -2270.7, -5904.4, 178.9, -2270.67, -5905.71, 177.82, -2277.88],
        [-5904.4, 178.9, -2270.67, -5900.93, 178.9, -2280.9, -5905.71, 177.82, -2277.88],
        [-5907.89, 177.12, -2278.62, -5905.71, 177.82, -2277.88, -5906.03, 177.22, -2283.07],
        [-5905.71, 177.82, -2277.88, -5900.93, 178.9, -2280.9, -5906.03, 177.22, -2283.07],
        [-5900.93, 178.9, -2280.9, -5900.84, 178.9, -2281.16, -5906.03, 177.22, -2283.07]
      ]
    }],
    outline: [[-5902, -2269.75], [-5898.25, -2279.9], [-5902.95, -2281.65], [-5904.87, -2276.48], [-5908.1, -2277.65], [-5910.01, -2272.61], [-5905.14, -2270.92], [-5905.14, -2270.95]],
    balconies: [
      { on: [[-5910.01, -2272.61], [-5905.14, -2270.92]], s0: 0.5, s1: 4.5, floors: [171.66], depth: 1.1, rail: 'carved' },
      { on: [[-5906.7, -2271.55], [-5902, -2269.75]], s0: 0.5, s1: 4.5, floors: [171.66, 174.65], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-5906.7, -2271.55], [-5902, -2269.75]], s: 2.52, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5903.07, -2277.39, 179.8]]
  },
  {
    // The farmhouse of before 1919 at Firstweg 1 in Dörfji (two storeys in the Swiss building register; ridge 178.0;
    // batches 29 and 27 of 11/1713/1032, 124 m², the house and its wing). No photograph shows it (Mapillary has no views
    // here, and no web image search could be run this round): a whitewashed rubble ground floor under dark logs, green
    // shutters and carved balconies to the valley are guessed after the Walser hamlet of Dörfji in the Sapün (whitewashed
    // rubble ground floors under dark weathered logs, small windows with green or brown shutters, carved balconies, roofs
    // of grey slabs, dark barns on rubble feet).
    id: 'w298621606', name: 'the farmhouse at Firstweg 1',
    exclude: [{ x: -5940.9, z: -2278.7, r: 3 }, { x: -5935.3, z: -2280.2, r: 3 }],
    floor: 167.63, storey: 2.76, base: 166.58, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 170.39, colour: C.logs },
    parts: [
      { ring: [[-5936.26, -2283.67], [-5942.01, -2285.45], [-5945.66, -2273.67], [-5939.77, -2271.85]], roof: 0 },
      { ring: [[-5938.25, -2276.74], [-5933.65, -2275.32], [-5931.37, -2282.68], [-5938.6, -2284.92], [-5938.75, -2284.44]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5935.02, 175.82, -2283.81, -5934.87, 175.82, -2284.29, -5935.56, 176.07, -2283.98],
        [-5934.87, 175.82, -2284.29, -5938.93, 177.71, -2285.54, -5935.56, 176.07, -2283.98],
        [-5935.56, 176.07, -2283.98, -5938.93, 177.71, -2285.54, -5936.26, 176.33, -2283.67],
        [-5938.93, 177.71, -2285.54, -5939.23, 177.71, -2284.59, -5936.26, 176.33, -2283.67],
        [-5936.26, 176.33, -2283.67, -5939.23, 177.71, -2284.59, -5939.42, 177.49, -2282.27],
        [-5939.23, 177.71, -2284.59, -5940.03, 177.71, -2282, -5939.42, 177.49, -2282.27],
        [-5939.42, 177.49, -2282.27, -5940.03, 177.71, -2282, -5939.73, 177.49, -2281.29],
        [-5940.03, 177.71, -2282, -5942.88, 177.71, -2272.81, -5939.73, 177.49, -2281.29],
        [-5939.73, 177.49, -2281.29, -5942.88, 177.71, -2272.81, -5938.05, 176.26, -2277.39],
        [-5938.05, 176.26, -2277.39, -5942.88, 177.71, -2272.81, -5937.7, 176.01, -2276.57],
        [-5937.3, 175.82, -2276.45, -5937.7, 176.01, -2276.57, -5939.11, 175.82, -2270.6],
        [-5937.7, 176.01, -2276.57, -5942.88, 177.71, -2272.81, -5939.11, 175.82, -2270.6],
        [-5939.11, 175.82, -2270.6, -5942.88, 177.71, -2272.81, -5943.17, 177.71, -2271.86],
        [-5943.17, 177.71, -2271.86, -5942.88, 177.71, -2272.81, -5946.91, 175.94, -2273.01],
        [-5942.88, 177.71, -2272.81, -5940.03, 177.71, -2282, -5946.91, 175.94, -2273.01],
        [-5946.91, 175.94, -2273.01, -5940.03, 177.71, -2282, -5942.67, 175.94, -2286.7],
        [-5940.03, 177.71, -2282, -5939.23, 177.71, -2284.59, -5942.67, 175.94, -2286.7],
        [-5939.23, 177.71, -2284.59, -5938.93, 177.71, -2285.54, -5942.67, 175.94, -2286.7]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-5938.4, 176.13, -2276.26, -5933.32, 176.13, -2274.69, -5938.25, 176.32, -2276.74],
        [-5938.25, 176.32, -2276.74, -5933.32, 176.13, -2274.69, -5938.05, 176.58, -2277.39],
        [-5933.32, 176.13, -2274.69, -5932.32, 178.03, -2279.61, -5938.05, 176.58, -2277.39],
        [-5938.05, 176.58, -2277.39, -5932.32, 178.03, -2279.61, -5939.73, 177.8, -2281.29],
        [-5932.32, 178.03, -2279.61, -5939.55, 178.03, -2281.85, -5939.73, 177.8, -2281.29],
        [-5939.73, 177.8, -2281.29, -5939.55, 178.03, -2281.85, -5940.03, 178.03, -2282],
        [-5940.03, 178.03, -2282, -5939.55, 178.03, -2281.85, -5939.42, 177.8, -2282.27],
        [-5939.42, 177.8, -2282.27, -5939.55, 178.03, -2281.85, -5936.26, 176.64, -2283.67],
        [-5939.55, 178.03, -2281.85, -5932.32, 178.03, -2279.61, -5936.26, 176.64, -2283.67],
        [-5939.23, 176.64, -2284.59, -5938.75, 176.64, -2284.44, -5938.93, 176.13, -2285.54],
        [-5938.75, 176.64, -2284.44, -5936.26, 176.64, -2283.67, -5938.93, 176.13, -2285.54],
        [-5938.93, 176.13, -2285.54, -5936.26, 176.64, -2283.67, -5934.87, 176.13, -2284.29],
        [-5936.26, 176.64, -2283.67, -5932.32, 178.03, -2279.61, -5934.87, 176.13, -2284.29],
        [-5934.87, 176.13, -2284.29, -5932.32, 178.03, -2279.61, -5930.74, 176.13, -2283.01],
        [-5930.74, 176.13, -2283.01, -5932.32, 178.03, -2279.61, -5931.84, 178.03, -2279.46],
        [-5932.32, 178.03, -2279.61, -5933.32, 176.13, -2274.69, -5931.84, 178.03, -2279.46],
        [-5932.32, 178.03, -2279.61, -5932.34, 177.99, -2279.52, -5931.37, 176.39, -2282.68]
      ]
    }],
    steps: [
      [-5939.55, 178.03, -2281.85, -5939.42, 177.8, -2282.27, -5939.73, 177.8, -2281.29]
    ],
    outline: [[-5938.75, -2284.44], [-5942.01, -2285.45], [-5945.66, -2273.67], [-5939.77, -2271.85], [-5938.26, -2276.93], [-5938.25, -2276.74], [-5933.65, -2275.32], [-5931.37, -2282.68], [-5938.6, -2284.92]],
    balconies: [
      { on: [[-5945.66, -2273.67], [-5939.77, -2271.85]], s0: 0.5, s1: 5.5, floors: [170.39, 173.15], depth: 1.1, rail: 'carved' },
      { on: [[-5938.25, -2276.74], [-5933.65, -2275.32]], s0: 0.5, s1: 4.25, floors: [170.39, 173.15], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-5931.37, -2282.68], [-5938.6, -2284.92]], s: 3.78, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5941.27, -2281.02, 178.61]]
  },
  {
    // The old double house of before 1919 at Firstweg 2 (its west half) and Sapünerstrasse 81 (its east half) in Dörfji
    // (two and three storeys in the Swiss building register; ridge 183.2; batches 30 and 13 and 2 of 11/1713/1032, 110
    // m²): one outline round both halves, the survey's three roofs over it. No photograph shows it (Mapillary has no views
    // here, and no web image search could be run this round): a whitewashed rubble ground floor under dark logs, brown
    // shutters and carved balconies to the valley are guessed after the Walser hamlet of Dörfji in the Sapün (whitewashed
    // rubble ground floors under dark weathered logs, small windows with green or brown shutters, carved balconies, roofs
    // of grey slabs, dark barns on rubble feet).
    id: 'w1513425114', name: 'the double house at Firstweg 2',
    exclude: [{ x: -5920.9, z: -2276.3, r: 3 }, { x: -5919.8, z: -2271.6, r: 3 }, { x: -5915.3, z: -2279.2, r: 3 }],
    floor: 168.1, storey: 3.05, base: 167.05, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w298621605'],
    timber: { from: 171.15, colour: C.logs },
    parts: [
      { ring: [[-5922.97, -2271.4], [-5925.1, -2272.35], [-5924.74, -2273.17], [-5928.36, -2274.78], [-5924.54, -2283.35], [-5918.34, -2280.58], [-5917.49, -2282.49], [-5912.24, -2280.15], [-5914.19, -2275.77], [-5914.65, -2275.97], [-5917.73, -2269.06], [-5918.52, -2269.42], [-5918.78, -2268.83], [-5923.23, -2270.82]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5921.54, 179.74, -2274.62, -5919.79, 180.54, -2275.29, -5926.34, 181.15, -2279.3],
        [-5926.34, 181.15, -2279.3, -5919.79, 180.54, -2275.29, -5918.47, 181.15, -2275.79],
        [-5919.79, 180.54, -2275.29, -5917.9, 180.54, -2274.44, -5918.47, 181.15, -2275.79],
        [-5918.47, 181.15, -2275.79, -5917.9, 180.54, -2274.44, -5915.35, 181.15, -2274.4],
        [-5917.9, 180.54, -2274.44, -5917.11, 179.7, -2272.57, -5915.35, 181.15, -2274.4],
        [-5915.35, 181.15, -2274.4, -5917.11, 179.7, -2272.57, -5914.44, 181.15, -2273.99],
        [-5914.44, 181.15, -2273.99, -5917.11, 179.7, -2272.57, -5917.22, 177, -2267.74],
        [-5917.11, 179.7, -2272.57, -5918.52, 177.6, -2269.42, -5917.22, 177, -2267.74],
        [-5918.52, 177.6, -2269.42, -5918.78, 177.22, -2268.83, -5917.22, 177, -2267.74],
        [-5918.78, 177.22, -2268.83, -5923.23, 177.22, -2270.82, -5917.22, 177, -2267.74],
        [-5917.22, 177, -2267.74, -5923.23, 177.22, -2270.82, -5926.42, 177, -2271.85],
        [-5926.42, 177, -2271.85, -5923.23, 177.22, -2270.82, -5926.06, 177.54, -2272.66],
        [-5923.23, 177.22, -2270.82, -5922.97, 177.6, -2271.4, -5926.06, 177.54, -2272.66],
        [-5922.97, 177.6, -2271.4, -5921.54, 179.74, -2274.62, -5926.06, 177.54, -2272.66],
        [-5921.54, 179.74, -2274.62, -5926.34, 181.15, -2279.3, -5926.06, 177.54, -2272.66],
        [-5926.06, 177.54, -2272.66, -5926.34, 181.15, -2279.3, -5929.68, 177.54, -2274.27],
        [-5929.68, 177.54, -2274.27, -5926.34, 181.15, -2279.3, -5927.26, 181.15, -2279.71],
        [-5927.26, 181.15, -2279.71, -5926.34, 181.15, -2279.3, -5925.04, 177.71, -2284.67],
        [-5917.93, 177.71, -2281.5, -5925.04, 177.71, -2284.67, -5918.34, 178.34, -2280.58],
        [-5918.34, 178.34, -2280.58, -5925.04, 177.71, -2284.67, -5918.66, 178.84, -2279.86],
        [-5925.04, 177.71, -2284.67, -5926.34, 181.15, -2279.3, -5918.66, 178.84, -2279.86],
        [-5926.34, 181.15, -2279.3, -5918.47, 181.15, -2275.79, -5918.66, 178.84, -2279.86],
        [-5918.66, 178.84, -2279.86, -5918.47, 181.15, -2275.79, -5913.87, 178.84, -2277.72],
        [-5918.47, 181.15, -2275.79, -5915.35, 181.15, -2274.4, -5913.87, 178.84, -2277.72],
        [-5913.87, 178.84, -2277.72, -5915.35, 181.15, -2274.4, -5913.41, 178.84, -2277.52],
        [-5915.35, 181.15, -2274.4, -5914.44, 181.15, -2273.99, -5913.41, 178.84, -2277.52],
        [-5912.68, 177.71, -2279.15, -5913.41, 178.84, -2277.52, -5912.22, 177.71, -2278.95],
        [-5913.41, 178.84, -2277.52, -5914.44, 181.15, -2273.99, -5912.22, 177.71, -2278.95],
        [-5922.86, 179.15, -2274.11, -5921.11, 181.16, -2269.87, -5921.54, 179.75, -2274.62],
        [-5921.11, 181.16, -2269.87, -5918.88, 181.16, -2274.88, -5921.54, 179.75, -2274.62],
        [-5921.54, 179.75, -2274.62, -5918.88, 181.16, -2274.88, -5919.79, 180.56, -2275.29],
        [-5919.79, 180.56, -2275.29, -5918.88, 181.16, -2274.88, -5918.47, 181.16, -2275.79],
        [-5918.47, 181.16, -2275.79, -5918.88, 181.16, -2274.88, -5917.9, 180.56, -2274.44],
        [-5917.9, 180.56, -2274.44, -5918.88, 181.16, -2274.88, -5917.11, 179.72, -2272.57],
        [-5918.88, 181.16, -2274.88, -5921.11, 181.16, -2269.87, -5917.11, 179.72, -2272.57],
        [-5917.11, 179.72, -2272.57, -5921.11, 181.16, -2269.87, -5916.65, 179.23, -2271.48],
        [-5915.35, 179.23, -2274.4, -5916.65, 179.23, -2271.48, -5915.22, 179.15, -2274.34],
        [-5915.22, 179.15, -2274.34, -5916.65, 179.23, -2271.48, -5918.27, 179.15, -2267.51],
        [-5916.65, 179.23, -2271.48, -5921.11, 181.16, -2269.87, -5918.27, 179.15, -2267.51],
        [-5918.27, 179.15, -2267.51, -5921.11, 181.16, -2269.87, -5921.52, 181.16, -2268.96],
        [-5921.52, 181.16, -2268.96, -5921.11, 181.16, -2269.87, -5924.56, 179.15, -2270.31],
        [-5921.11, 181.16, -2269.87, -5922.86, 179.15, -2274.11, -5924.56, 179.15, -2270.31],
        [-5914.85, 183.2, -2275.51, -5913.94, 183.2, -2275.1, -5914.65, 183.04, -2275.97],
        [-5914.65, 183.04, -2275.97, -5913.94, 183.2, -2275.1, -5913.92, 182.43, -2277.61],
        [-5913.92, 182.43, -2277.61, -5913.94, 183.2, -2275.1, -5913.87, 182.39, -2277.72],
        [-5919.11, 182.39, -2280.07, -5918.66, 182.39, -2279.86, -5917.74, 181.26, -2283.15],
        [-5918.66, 182.39, -2279.86, -5913.87, 182.39, -2277.72, -5917.74, 181.26, -2283.15],
        [-5917.74, 181.26, -2283.15, -5913.87, 182.39, -2277.72, -5911.58, 181.26, -2280.4],
        [-5913.87, 182.39, -2277.72, -5913.94, 183.2, -2275.1, -5911.58, 181.26, -2280.4]
      ]
    }],
    outline: [[-5922.97, -2271.4], [-5925.1, -2272.35], [-5924.74, -2273.17], [-5928.36, -2274.78], [-5924.54, -2283.35], [-5918.34, -2280.58], [-5917.49, -2282.49], [-5912.24, -2280.15], [-5914.19, -2275.77], [-5914.65, -2275.97], [-5917.73, -2269.06], [-5918.52, -2269.42], [-5918.78, -2268.83], [-5923.23, -2270.82]],
    balconies: [
      { on: [[-5923.23, -2270.82], [-5918.78, -2268.83]], s0: 0.5, s1: 4.25, floors: [171.15, 174.2, 177.25], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-5924.54, -2283.35], [-5928.36, -2274.78]], s: 4.69, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5914.9, -2274.55, 184.1]]
  },
  {
    // The Walser museum of the Sapün at Firstweg 10, an old farmhouse of before 1919 in Dörfji (two storeys in the Swiss
    // building register, which names it a museum; ridge 181.9; batch 10 of 11/1713/1032, 58 m²). No photograph shows it
    // (Mapillary has no views here, and no web image search could be run this round): a whitewashed rubble ground floor
    // under dark weathered logs, green shutters and a carved balcony to the valley are guessed after the Walser hamlet of
    // Dörfji in the Sapün (whitewashed rubble ground floors under dark weathered logs, small windows with green or brown
    // shutters, carved balconies, roofs of grey slabs, dark barns on rubble feet); its name on the wall is left out, no
    // photograph shows it.
    id: 'w298621593', name: 'the Walser museum',
    exclude: [{ x: -5938.7, z: -2297.8, r: 3 }],
    floor: 172.24, storey: 2.74, base: 171.19, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 174.98, colour: C.logs },
    parts: [
      { ring: [[-5934.41, -2302.43], [-5939.31, -2303.9], [-5943.05, -2293.42], [-5938.22, -2291.7]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5940.92, 181.91, -2291.87, -5940.67, 181.91, -2292.57, -5944, 180.49, -2292.96],
        [-5944, 180.49, -2292.96, -5940.67, 181.91, -2292.57, -5939.78, 180.49, -2304.83],
        [-5940.67, 181.91, -2292.57, -5936.9, 181.91, -2303.18, -5939.78, 180.49, -2304.83],
        [-5939.78, 180.49, -2304.83, -5936.9, 181.91, -2303.18, -5936.65, 181.91, -2303.89],
        [-5936.65, 181.91, -2303.89, -5936.9, 181.91, -2303.18, -5933.44, 180.49, -2302.92],
        [-5933.44, 180.49, -2302.92, -5936.9, 181.91, -2303.18, -5937.77, 180.49, -2290.74],
        [-5936.9, 181.91, -2303.18, -5940.67, 181.91, -2292.57, -5937.77, 180.49, -2290.74],
        [-5940.67, 181.91, -2292.57, -5940.92, 181.91, -2291.87, -5937.77, 180.49, -2290.74]
      ]
    }],
    outline: [[-5934.41, -2302.43], [-5939.31, -2303.9], [-5943.05, -2293.42], [-5938.22, -2291.7]],
    balconies: [
      { on: [[-5943.05, -2293.42], [-5938.22, -2291.7]], s0: 0.5, s1: 4.5, floors: [174.98, 177.72], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-5943.05, -2293.42], [-5938.22, -2291.7]], s: 2.56, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5938.58, -2295.78, 182.81]]
  },
  {
    // The tall farmhouse of before 1919 at Firstweg 6 in Dörfji (three storeys in the Swiss building register; ridge
    // 185.9; batches 21 and 15 and 12 of 11/1713/1032, 127 m², with the lean-to on its north (in no list) its third batch
    // holds). No photograph shows it (Mapillary has no views here, and no web image search could be run this round): a
    // whitewashed rubble ground floor under two storeys of dark logs, brown shutters and carved balconies to the valley
    // are guessed after the Walser hamlet of Dörfji in the Sapün (whitewashed rubble ground floors under dark weathered
    // logs, small windows with green or brown shutters, carved balconies, roofs of grey slabs, dark barns on rubble feet).
    id: 'w298621602', name: 'the farmhouse at Firstweg 6',
    exclude: [{ x: -5926.1, z: -2291.1, r: 3 }, { x: -5931.1, z: -2294, r: 3 }, { x: -5928.4, z: -2298.8, r: 3 }],
    floor: 172.35, storey: 3.3, base: 171.3, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1574230291'],
    timber: { from: 175.65, colour: C.logs },
    parts: [
      { ring: [[-5929.88, -2289.16], [-5922.95, -2286.61], [-5920.5, -2293.27], [-5926.96, -2295.65]], roof: 0 },
      { ring: [[-5930.04, -2288.72], [-5935.17, -2290.61], [-5933.13, -2296.16], [-5934.17, -2296.54], [-5933.17, -2299.24], [-5927.05, -2296.85]], roof: 1 },
      { ring: [[-5931.87, -2298.73], [-5930.62, -2302.13], [-5925.29, -2300.17], [-5927.06, -2295.38], [-5927.53, -2295.56]], roof: 2 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5926.78, 182.93, -2296.38, -5927.17, 183.09, -2296.53, -5927.39, 183.09, -2295.94],
        [-5932.66, 184.15, -2289.68, -5932.76, 184.15, -2289.42, -5930.04, 183.09, -2288.72],
        [-5927.53, 183.09, -2295.56, -5929.88, 183.09, -2289.16, -5927.06, 182.9, -2295.38],
        [-5926.7, 182.9, -2296.35, -5926.96, 182.9, -2295.65, -5919.54, 180, -2293.71],
        [-5926.96, 182.9, -2295.65, -5927.06, 182.9, -2295.38, -5919.54, 180, -2293.71],
        [-5919.54, 180, -2293.71, -5927.06, 182.9, -2295.38, -5922.51, 180, -2285.65],
        [-5927.06, 182.9, -2295.38, -5929.88, 183.09, -2289.16, -5922.51, 180, -2285.65],
        [-5929.88, 183.09, -2289.16, -5930.04, 183.09, -2288.72, -5922.51, 180, -2285.65],
        [-5930.04, 183.09, -2288.72, -5932.76, 184.15, -2289.42, -5922.51, 180, -2285.65]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-5933.76, 182.44, -2300.54, -5929.65, 184.45, -2297.86, -5929.3, 184.45, -2298.8],
        [-5929.3, 184.45, -2298.8, -5929.65, 184.45, -2297.86, -5925.77, 183.15, -2297.43],
        [-5929.65, 184.45, -2297.86, -5932.66, 184.45, -2289.68, -5925.77, 183.15, -2297.43],
        [-5925.77, 183.15, -2297.43, -5932.66, 184.45, -2289.68, -5929.45, 183.15, -2287.44],
        [-5929.45, 183.15, -2287.44, -5932.66, 184.45, -2289.68, -5933, 184.45, -2288.75],
        [-5933, 184.45, -2288.75, -5932.66, 184.45, -2289.68, -5936.46, 182.9, -2290.02],
        [-5936.46, 182.9, -2290.02, -5932.66, 184.45, -2289.68, -5934.42, 182.9, -2295.56],
        [-5932.66, 184.45, -2289.68, -5929.65, 184.45, -2297.86, -5934.42, 182.9, -2295.56],
        [-5929.65, 184.45, -2297.86, -5933.76, 182.44, -2300.54, -5934.42, 182.9, -2295.56],
        [-5934.42, 182.9, -2295.56, -5933.76, 182.44, -2300.54, -5935.45, 182.44, -2295.94]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-5927.7, 185.91, -2295.09, -5926.76, 185.91, -2294.74, -5927.53, 185.78, -2295.56],
        [-5927.53, 185.78, -2295.56, -5926.76, 185.91, -2294.74, -5927.39, 185.68, -2295.94],
        [-5927.39, 185.68, -2295.94, -5926.76, 185.91, -2294.74, -5927.05, 185.43, -2296.85],
        [-5926.76, 185.91, -2294.74, -5924.65, 184.37, -2300.46, -5927.05, 185.43, -2296.85],
        [-5932.33, 185.41, -2298.91, -5931.87, 185.41, -2298.73, -5930.91, 184.37, -2302.77],
        [-5931.87, 185.41, -2298.73, -5927.05, 185.43, -2296.85, -5930.91, 184.37, -2302.77],
        [-5927.05, 185.43, -2296.85, -5924.65, 184.37, -2300.46, -5930.91, 184.37, -2302.77]
      ]
    }],
    outline: [[-5931.87, -2298.73], [-5933.17, -2299.24], [-5934.17, -2296.54], [-5933.13, -2296.16], [-5935.17, -2290.61], [-5930.04, -2288.72], [-5929.88, -2289.16], [-5922.95, -2286.61], [-5920.5, -2293.27], [-5926.96, -2295.65], [-5925.29, -2300.17], [-5930.62, -2302.13]],
    balconies: [
      { on: [[-5929.88, -2289.16], [-5922.95, -2286.61]], s0: 0.5, s1: 6.75, floors: [175.65], depth: 1.1, rail: 'carved' },
      { on: [[-5929.88, -2289.16], [-5922.95, -2286.61]], s0: 0.5, s1: 4.25, floors: [178.95], depth: 1.1, rail: 'carved' },
      { on: [[-5935.17, -2290.61], [-5930.04, -2288.72]], s0: 0.5, s1: 4.75, floors: [175.65, 178.95], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-5935.17, -2290.61], [-5930.04, -2288.72]], s: 2.73, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5931.44, -2295.59, 185.35]]
  },
  {
    // The farmhouse of before 1919 at Firstweg 12 at the top of Dörfji (two storeys in the Swiss building register; ridge
    // 183.4; batch 0 of 11/1713/1032, 63 m²). No photograph shows it (Mapillary has no views here, and no web image search
    // could be run this round): a whitewashed rubble ground floor under dark logs, green shutters and a carved balcony to
    // the valley are guessed after the Walser hamlet of Dörfji in the Sapün (whitewashed rubble ground floors under dark
    // weathered logs, small windows with green or brown shutters, carved balconies, roofs of grey slabs, dark barns on
    // rubble feet).
    id: 'w298621592', name: 'the farmhouse at Firstweg 12',
    exclude: [{ x: -5951.8, z: -2301.9, r: 3 }],
    floor: 172.9, storey: 3.03, base: 171.85, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 175.93, colour: C.logs },
    parts: [
      { ring: [[-5951.36, -2295.35], [-5947.34, -2306.64], [-5952.33, -2308.42], [-5956.35, -2297.13]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5952.63, 182.14, -2309.06, -5949.99, 183.44, -2307.58, -5949.82, 183.44, -2308.06],
        [-5949.82, 183.44, -2308.06, -5949.99, 183.44, -2307.58, -5946.7, 182.14, -2306.94],
        [-5949.99, 183.44, -2307.58, -5954.01, 183.44, -2296.29, -5946.7, 182.14, -2306.94],
        [-5946.7, 182.14, -2306.94, -5954.01, 183.44, -2296.29, -5951.05, 182.14, -2294.71],
        [-5951.05, 182.14, -2294.71, -5954.01, 183.44, -2296.29, -5954.18, 183.44, -2295.82],
        [-5954.18, 183.44, -2295.82, -5954.01, 183.44, -2296.29, -5956.99, 182.14, -2296.82],
        [-5954.01, 183.44, -2296.29, -5949.99, 183.44, -2307.58, -5956.99, 182.14, -2296.82],
        [-5949.99, 183.44, -2307.58, -5952.63, 182.14, -2309.06, -5956.99, 182.14, -2296.82]
      ]
    }],
    outline: [[-5951.36, -2295.35], [-5947.34, -2306.64], [-5952.33, -2308.42], [-5956.35, -2297.13]],
    balconies: [
      { on: [[-5956.35, -2297.13], [-5951.36, -2295.35]], s0: 0.5, s1: 4.75, floors: [175.93, 178.96], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-5956.35, -2297.13], [-5951.36, -2295.35]], s: 2.65, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5952.19, -2304.08, 184.34]]
  },
  {
    // A small holiday house of 1961–70 at Sapünerstrasse 87 in Dörfji (two storeys in the Swiss building register; ridge
    // 184.0; batch 18 of 11/1713/1032, 31 m²). No photograph shows it (Mapillary has no views here, and no web image
    // search could be run this round): white render under dark logs and green shutters are guessed after the Walser hamlet
    // of Dörfji in the Sapün (whitewashed rubble ground floors under dark weathered logs, small windows with green or
    // brown shutters, carved balconies, roofs of grey slabs, dark barns on rubble feet).
    id: 'w298621580', name: 'the Ferienhaus at Sapünerstrasse 87',
    exclude: [{ x: -5916.2, z: -2289.4, r: 3 }],
    floor: 174.13, storey: 2.79, base: 173.08, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 179.71, colour: C.logs },
    parts: [
      { ring: [[-5914.8, -2285.7], [-5912.58, -2290.81], [-5915.05, -2292.35], [-5917.46, -2293.15], [-5919.72, -2287.93]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-5917.39, 183.97, -2286.87, -5915.03, 183.97, -2292.33, -5918.02, 182.47, -2294.38],
        [-5918.02, 182.47, -2294.38, -5915.03, 183.97, -2292.33, -5914.63, 183.97, -2293.26],
        [-5914.63, 183.97, -2293.26, -5915.03, 183.97, -2292.33, -5911.32, 182.47, -2291.21],
        [-5915.03, 183.97, -2292.33, -5917.39, 183.97, -2286.87, -5911.32, 182.47, -2291.21],
        [-5911.32, 182.47, -2291.21, -5917.39, 183.97, -2286.87, -5914.28, 182.47, -2284.36],
        [-5914.28, 182.47, -2284.36, -5917.39, 183.97, -2286.87, -5917.79, 183.97, -2285.96],
        [-5917.79, 183.97, -2285.96, -5917.39, 183.97, -2286.87, -5921.03, 182.47, -2287.43],
        [-5917.39, 183.97, -2286.87, -5918.02, 182.47, -2294.38, -5921.03, 182.47, -2287.43]
      ]
    }],
    outline: [[-5914.8, -2285.7], [-5912.58, -2290.81], [-5915.05, -2292.35], [-5917.46, -2293.15], [-5919.72, -2287.93]],
    balconies: [
      { on: [[-5919.72, -2287.93], [-5914.8, -2285.7]], s0: 0.5, s1: 4.75, floors: [176.92, 179.71], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-5919.72, -2287.93], [-5914.8, -2285.7]], s: 2.7, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5916.56, -2291.06, 184.87]]
  },
  {
    // The house of 1961–70 at Sapünerstrasse 87 at the top of Dörfji (two storeys in the Swiss building register; ridge
    // 187.2; batches 1 of 11/1713/1032, 3 of 11/1714/1032, 65 m², its small porch on the west). No photograph shows it
    // (Mapillary has no views here, and no web image search could be run this round): white render under dark logs, green
    // shutters and a timber balcony to the valley are guessed after the Walser hamlet of Dörfji in the Sapün (whitewashed
    // rubble ground floors under dark weathered logs, small windows with green or brown shutters, carved balconies, roofs
    // of grey slabs, dark barns on rubble feet).
    id: 'w298621574', name: 'the house at Sapünerstrasse 87',
    exclude: [{ x: -5908.5, z: -2297.2, r: 3 }, { x: -5905.2, z: -2293.3, r: 3 }],
    floor: 176.23, storey: 2.97, base: 175.18, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 182.17, colour: C.logs },
    parts: [
      { ring: [[-5899.93, -2295.01], [-5902.25, -2288.58], [-5910.43, -2291.53], [-5908.1, -2298]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-5903.86, 187.2, -2296.98, -5904.03, 187.2, -2296.51, -5899.29, 185.3, -2295.31],
        [-5904.03, 187.2, -2296.51, -5906.35, 187.2, -2290.06, -5899.29, 185.3, -2295.31],
        [-5899.29, 185.3, -2295.31, -5906.35, 187.2, -2290.06, -5901.94, 185.3, -2287.94],
        [-5901.94, 185.3, -2287.94, -5906.35, 187.2, -2290.06, -5906.52, 187.2, -2289.59],
        [-5906.52, 187.2, -2289.59, -5906.35, 187.2, -2290.06, -5911.07, 185.3, -2291.23],
        [-5906.35, 187.2, -2290.06, -5904.03, 187.2, -2296.51, -5911.07, 185.3, -2291.23],
        [-5911.07, 185.3, -2291.23, -5904.03, 187.2, -2296.51, -5908.4, 185.3, -2298.64],
        [-5904.03, 187.2, -2296.51, -5903.86, 187.2, -2296.98, -5908.4, 185.3, -2298.64]
      ]
    }],
    outline: [[-5899.93, -2295.01], [-5902.25, -2288.58], [-5910.43, -2291.53], [-5908.1, -2298]],
    balconies: [
      { on: [[-5910.43, -2291.53], [-5902.25, -2288.58]], s0: 0.5, s1: 8, floors: [179.2, 182.17], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-5908.1, -2298], [-5910.43, -2291.53]], s: 3.44, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5905.64, -2294.7, 188.1]]
  },
  {
    // A hay barn on the Schafamatta above Dörfji (an unnamed building in no address of the register, a barn by its size
    // and its place in the meadow; ridge 205.3; batch 1 of 11/1714/1032, 54 m²). No photograph shows it (Mapillary has no
    // views here, and no web image search could be run this round): dark boards over a rubble foot and a hay door are
    // guessed after the hay barns in the meadows of the Sapün (dark weathered boards over a rubble foot, a hay door, roofs
    // of grey slabs).
    id: 'w298621563', name: 'the barn on the Schafamatta',
    exclude: [{ x: -5878.3, z: -2341.4, r: 3 }],
    floor: 195.28, storey: 2.8, base: 194.23, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 198.08, colour: C.barn },
    winUpTo: 198.08,
    parts: [
      { ring: [[-5875.7, -2336.79], [-5874.02, -2344.32], [-5880.86, -2345.85], [-5882.54, -2338.31]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5879.31, 205.28, -2336.82, -5879.15, 205.28, -2337.56, -5883.43, 203.79, -2337.74],
        [-5883.43, 203.79, -2337.74, -5879.15, 205.28, -2337.56, -5881.43, 203.79, -2346.74],
        [-5879.15, 205.28, -2337.56, -5877.47, 205.29, -2345.09, -5881.43, 203.79, -2346.74],
        [-5881.43, 203.79, -2346.74, -5877.47, 205.29, -2345.09, -5877.31, 205.29, -2345.82],
        [-5877.31, 205.29, -2345.82, -5877.47, 205.29, -2345.09, -5873.12, 203.79, -2344.89],
        [-5873.12, 203.79, -2344.89, -5877.47, 205.29, -2345.09, -5875.13, 203.79, -2335.89],
        [-5877.47, 205.29, -2345.09, -5879.15, 205.28, -2337.56, -5875.13, 203.79, -2335.89],
        [-5879.15, 205.28, -2337.56, -5879.31, 205.28, -2336.82, -5875.13, 203.79, -2335.89]
      ]
    }],
    outline: [[-5875.7, -2336.79], [-5874.02, -2344.32], [-5880.86, -2345.85], [-5882.54, -2338.31]],
    doors: [
      { on: [[-5882.54, -2338.31], [-5875.7, -2336.79]], s: 3.5, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-5880.86, -2345.85], [-5882.54, -2338.31]], s: 3.86, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The farmhouse of before 1919 at Sapünerstrasse 103 at Schmitta (two storeys in the Swiss building register; ridge
    // 197.2; batches 8 and 2 of 11/1715/1032, 67 m², its porch on the west). No photograph shows it (Mapillary has no
    // views here, and no web image search could be run this round): a whitewashed rubble ground floor under dark logs,
    // green shutters and a carved balcony to the valley are guessed after the Walser farms of Schmitta and Schafamatta
    // high in the Sapün (whitewashed ground floors under dark weathered logs, small windows with shutters, dark barns on
    // rubble feet, roofs of grey slabs).
    id: 'w298621599', name: 'the farmhouse at Sapünerstrasse 103',
    exclude: [{ x: -5720.1, z: -2251.4, r: 3 }, { x: -5714, z: -2251.9, r: 3 }],
    floor: 187.13, storey: 2.92, base: 186.08, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 190.05, colour: C.logs },
    parts: [
      { ring: [[-5718.92, -2248.91], [-5722.24, -2250.93], [-5720.46, -2253.85], [-5717.14, -2251.83]], roof: 0 },
      { ring: [[-5709.11, -2254.85], [-5713.63, -2257.6], [-5718.92, -2248.91], [-5714.4, -2246.16]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5716.62, 195.53, -2252.69, -5720.79, 193.9, -2255.23, -5717.14, 195.53, -2251.83],
        [-5717.14, 195.53, -2251.83, -5720.79, 193.9, -2255.23, -5718.92, 195.53, -2248.91],
        [-5720.79, 193.9, -2255.23, -5723.61, 193.9, -2250.6, -5718.92, 195.53, -2248.91],
        [-5723.61, 193.9, -2250.6, -5718.48, 195.91, -2247.47, -5718.92, 195.53, -2248.91],
        [-5718.92, 195.53, -2248.91, -5718.48, 195.91, -2247.47, -5717.96, 195.91, -2248.32]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-5717.04, 197.19, -2246.59, -5716.52, 197.19, -2247.45, -5720.29, 196.02, -2248.57],
        [-5720.29, 196.02, -2248.57, -5716.52, 197.19, -2247.45, -5713.96, 196.02, -2258.97],
        [-5716.52, 197.19, -2247.45, -5711.23, 197.19, -2256.14, -5713.96, 196.02, -2258.97],
        [-5713.96, 196.02, -2258.97, -5711.23, 197.19, -2256.14, -5710.71, 197.19, -2256.99],
        [-5710.71, 197.19, -2256.99, -5711.23, 197.19, -2256.14, -5707.74, 195.86, -2255.19],
        [-5711.23, 197.19, -2256.14, -5716.52, 197.19, -2247.45, -5707.74, 195.86, -2255.19],
        [-5707.74, 195.86, -2255.19, -5716.52, 197.19, -2247.45, -5714.07, 195.86, -2244.79],
        [-5716.52, 197.19, -2247.45, -5717.04, 197.19, -2246.59, -5714.07, 195.86, -2244.79]
      ]
    }],
    outline: [[-5709.11, -2254.85], [-5713.63, -2257.6], [-5717.14, -2251.83], [-5720.46, -2253.85], [-5722.24, -2250.93], [-5714.4, -2246.16]],
    balconies: [
      { on: [[-5718.92, -2248.91], [-5714.4, -2246.16]], s0: 0.5, s1: 4.75, floors: [190.05, 192.97], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-5718.92, -2248.91], [-5714.4, -2246.16]], s: 2.65, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5714.06, -2249.76, 198.09]]
  },
  {
    // The farmhouse of before 1919 at Sapünerstrasse 105 at Schmitta (two storeys in the Swiss building register; ridge
    // 200.0; batch 4 of 11/1715/1032, 62 m²). No photograph shows it (Mapillary has no views here, and no web image search
    // could be run this round): a whitewashed rubble ground floor under dark logs, brown shutters and a carved balcony to
    // the valley are guessed after the Walser farms of Schmitta and Schafamatta high in the Sapün (whitewashed ground
    // floors under dark weathered logs, small windows with shutters, dark barns on rubble feet, roofs of grey slabs).
    id: 'w298621551', name: 'the farmhouse at Sapünerstrasse 105',
    exclude: [{ x: -5703.9, z: -2250.2, r: 3 }],
    floor: 189.17, storey: 2.92, base: 188.12, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 192.09, colour: C.logs },
    parts: [
      { ring: [[-5704.31, -2244.42], [-5698.46, -2250.65], [-5703.94, -2255.81], [-5706.21, -2253.4], [-5705.89, -2253.1], [-5709.48, -2249.28]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5700.34, 200.02, -2253.79, -5701.02, 200.02, -2253.06, -5697.04, 197.86, -2250.69],
        [-5697.04, 197.86, -2250.69, -5701.02, 200.02, -2253.06, -5704.27, 197.86, -2243.01],
        [-5701.02, 200.02, -2253.06, -5706.88, 200.02, -2246.84, -5704.27, 197.86, -2243.01],
        [-5704.27, 197.86, -2243.01, -5706.88, 200.02, -2246.84, -5707.57, 200.02, -2246.11],
        [-5707.57, 200.02, -2246.11, -5706.88, 200.02, -2246.84, -5710.89, 198.05, -2249.24],
        [-5710.89, 198.05, -2249.24, -5706.88, 200.02, -2246.84, -5707.3, 198.05, -2253.06],
        [-5706.88, 200.02, -2246.84, -5701.02, 200.02, -2253.06, -5707.3, 198.05, -2253.06],
        [-5707.62, 197.86, -2253.36, -5707.3, 198.05, -2253.06, -5703.99, 197.86, -2257.22],
        [-5707.3, 198.05, -2253.06, -5701.02, 200.02, -2253.06, -5703.99, 197.86, -2257.22],
        [-5701.02, 200.02, -2253.06, -5700.34, 200.02, -2253.79, -5703.99, 197.86, -2257.22]
      ]
    }],
    outline: [[-5704.31, -2244.42], [-5698.46, -2250.65], [-5703.94, -2255.81], [-5706.21, -2253.4], [-5705.89, -2253.1], [-5709.48, -2249.28]],
    balconies: [
      { on: [[-5709.48, -2249.28], [-5704.31, -2244.42]], s0: 0.5, s1: 6.5, floors: [192.09, 195.01], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-5709.48, -2249.28], [-5704.31, -2244.42]], s: 3.55, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5703.53, -2251.72, 200.92]]
  },
  {
    // The long farmhouse of before 1919 at Sapünerstrasse 107 at Schmitta (two storeys in the Swiss building register;
    // ridge 204.0; batch 6 of 11/1715/1032, 59 m²). No photograph shows it (Mapillary has no views here, and no web image
    // search could be run this round): a whitewashed rubble ground floor under dark logs, green shutters and a carved
    // balcony to the valley are guessed after the Walser farms of Schmitta and Schafamatta high in the Sapün (whitewashed
    // ground floors under dark weathered logs, small windows with shutters, dark barns on rubble feet, roofs of grey
    // slabs).
    id: 'w298621604', name: 'the farmhouse at Sapünerstrasse 107',
    exclude: [{ x: -5698.1, z: -2261.5, r: 3 }],
    floor: 193.18, storey: 3.06, base: 192.13, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 196.24, colour: C.logs },
    parts: [
      { ring: [[-5694.85, -2267.65], [-5703.8, -2259.15], [-5700.45, -2255.65], [-5691.55, -2264.25]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5694.82, 202.59, -2268.69, -5693.66, 204.03, -2266.42, -5693.11, 204.03, -2266.98],
        [-5693.11, 204.03, -2266.98, -5693.66, 204.03, -2266.42, -5690.64, 202.53, -2264.52],
        [-5690.64, 202.53, -2264.52, -5693.66, 204.03, -2266.42, -5692.25, 202.53, -2262.89],
        [-5695.13, 201.54, -2256.75, -5690.62, 201.54, -2261.27, -5696.74, 202.52, -2258.35],
        [-5690.62, 201.54, -2261.27, -5692.25, 202.53, -2262.89, -5696.74, 202.52, -2258.35],
        [-5692.25, 202.53, -2262.89, -5693.66, 204.03, -2266.42, -5696.74, 202.52, -2258.35],
        [-5693.66, 204.03, -2266.42, -5702.38, 204.03, -2257.67, -5696.74, 202.52, -2258.35],
        [-5696.74, 202.52, -2258.35, -5702.38, 204.03, -2257.67, -5700.71, 202.51, -2254.33],
        [-5700.71, 202.51, -2254.33, -5702.38, 204.03, -2257.67, -5703.22, 204.03, -2256.83],
        [-5703.22, 204.03, -2256.83, -5702.38, 204.03, -2257.67, -5705.58, 202.04, -2259.19],
        [-5705.58, 202.04, -2259.19, -5702.38, 204.03, -2257.67, -5697.99, 202.04, -2266.81],
        [-5697.99, 202.04, -2266.81, -5702.38, 204.03, -2257.67, -5697.34, 202.59, -2266.16],
        [-5702.38, 204.03, -2257.67, -5693.66, 204.03, -2266.42, -5697.34, 202.59, -2266.16],
        [-5693.66, 204.03, -2266.42, -5694.82, 202.59, -2268.69, -5697.34, 202.59, -2266.16]
      ]
    }],
    outline: [[-5694.85, -2267.65], [-5703.8, -2259.15], [-5700.45, -2255.65], [-5691.55, -2264.25]],
    balconies: [
      { on: [[-5703.8, -2259.15], [-5700.45, -2255.65]], s0: 0.5, s1: 4.25, floors: [196.24, 199.3], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-5703.8, -2259.15], [-5700.45, -2255.65]], s: 2.42, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5697.29, -2264.06, 204.93]]
  },
  {
    // The farmhouse of before 1919 at Sapünerstrasse 111 at Schmitta (two storeys in the Swiss building register, which
    // gives its barn the same number; ridge 204.2; batch 1 of 11/1715/1032, 39 m²). No photograph shows it (Mapillary has
    // no views here, and no web image search could be run this round): a whitewashed rubble ground floor under dark logs,
    // green shutters and a carved balcony to the valley are guessed after the Walser farms of Schmitta and Schafamatta
    // high in the Sapün (whitewashed ground floors under dark weathered logs, small windows with shutters, dark barns on
    // rubble feet, roofs of grey slabs).
    id: 'w298621560', name: 'the farmhouse at Sapünerstrasse 111',
    exclude: [{ x: -5705, z: -2273.2, r: 3 }],
    floor: 194.93, storey: 2.65, base: 193.88, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 197.58, colour: C.logs },
    parts: [
      { ring: [[-5704.41, -2268.83], [-5700.64, -2273.59], [-5705.66, -2277.56], [-5709.43, -2272.81]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5707.56, 204.23, -2270.05, -5706.94, 204.23, -2270.84, -5710.83, 202.9, -2272.65],
        [-5710.83, 202.9, -2272.65, -5706.94, 204.23, -2270.84, -5705.82, 202.9, -2278.97],
        [-5706.94, 204.23, -2270.84, -5703.17, 204.23, -2275.59, -5705.82, 202.9, -2278.97],
        [-5705.82, 202.9, -2278.97, -5703.17, 204.23, -2275.59, -5702.55, 204.23, -2276.37],
        [-5702.55, 204.23, -2276.37, -5703.17, 204.23, -2275.59, -5699.24, 202.9, -2273.75],
        [-5699.24, 202.9, -2273.75, -5703.17, 204.23, -2275.59, -5704.25, 202.9, -2267.43],
        [-5703.17, 204.23, -2275.59, -5706.94, 204.23, -2270.84, -5704.25, 202.9, -2267.43],
        [-5706.94, 204.23, -2270.84, -5707.56, 204.23, -2270.05, -5704.25, 202.9, -2267.43]
      ]
    }],
    outline: [[-5704.41, -2268.83], [-5700.64, -2273.59], [-5705.66, -2277.56], [-5709.43, -2272.81]],
    balconies: [
      { on: [[-5709.43, -2272.81], [-5704.41, -2268.83]], s0: 0.5, s1: 5.75, floors: [197.58, 200.23], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-5709.43, -2272.81], [-5704.41, -2268.83]], s: 3.2, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5705.1, -2271.7, 205.13]]
  },
  {
    // The barn of before 1919 at Sapünerstrasse 111 at Schmitta, east of the farmhouse (ridge 207.4; batch 9 of
    // 11/1715/1032, 33 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): dark boards over a rubble foot and a hay door are guessed after the Walser farms of Schmitta and Schafamatta
    // high in the Sapün (whitewashed ground floors under dark weathered logs, small windows with shutters, dark barns on
    // rubble feet, roofs of grey slabs).
    id: 'w298621566', name: 'the barn at Sapünerstrasse 111',
    exclude: [{ x: -5694.4, z: -2275.5, r: 3 }],
    floor: 197.27, storey: 2.84, base: 196.22, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 200.11, colour: C.barn },
    winUpTo: 200.11,
    parts: [
      { ring: [[-5693.91, -2271.41], [-5690.36, -2275.86], [-5694.9, -2279.48], [-5698.45, -2275.03]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5693.75, 205.73, -2270.01, -5696.1, 207.39, -2273.16, -5696.73, 207.39, -2272.38],
        [-5696.73, 207.39, -2272.38, -5696.1, 207.39, -2273.16, -5699.85, 205.73, -2274.87],
        [-5699.85, 205.73, -2274.87, -5696.1, 207.39, -2273.16, -5695.06, 205.73, -2280.88],
        [-5696.1, 207.39, -2273.16, -5692.56, 207.39, -2277.61, -5695.06, 205.73, -2280.88],
        [-5695.06, 205.73, -2280.88, -5692.56, 207.39, -2277.61, -5691.93, 207.39, -2278.39],
        [-5691.93, 207.39, -2278.39, -5692.56, 207.39, -2277.61, -5688.96, 205.73, -2276.02],
        [-5692.56, 207.39, -2277.61, -5696.1, 207.39, -2273.16, -5688.96, 205.73, -2276.02],
        [-5696.1, 207.39, -2273.16, -5693.75, 205.73, -2270.01, -5688.96, 205.73, -2276.02]
      ]
    }],
    outline: [[-5693.91, -2271.41], [-5690.36, -2275.86], [-5694.9, -2279.48], [-5698.45, -2275.03]],
    doors: [
      { on: [[-5698.45, -2275.03], [-5693.91, -2271.41]], s: 2.9, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The tall farmhouse of before 1919 at Sapünerstrasse 113 at Schmitta (three storeys in the Swiss building register;
    // ridge 212.8; batches 5 and 0 of 11/1715/1032, 74 m², its small annex on the north). No photograph shows it
    // (Mapillary has no views here, and no web image search could be run this round): a whitewashed rubble ground floor
    // under two storeys of dark logs, brown shutters and carved balconies to the valley are guessed after the Walser farms
    // of Schmitta and Schafamatta high in the Sapün (whitewashed ground floors under dark weathered logs, small windows
    // with shutters, dark barns on rubble feet, roofs of grey slabs).
    id: 'w298621600', name: 'the farmhouse at Sapünerstrasse 113',
    exclude: [{ x: -5683.4, z: -2284.9, r: 3 }, { x: -5682.3, z: -2279.9, r: 3 }],
    floor: 200.15, storey: 2.99, base: 199.1, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 203.14, colour: C.logs },
    parts: [
      { ring: [[-5680.82, -2285.33], [-5684.32, -2282.26], [-5686.12, -2284.32], [-5682.62, -2287.39]], roof: 0 },
      { ring: [[-5688, -2279.18], [-5683.74, -2274.32], [-5676.63, -2280.55], [-5680.89, -2285.41]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5684.41, 212.76, -2280.85, -5679.4, 212.76, -2285.24, -5687.54, 211.76, -2284.42],
        [-5687.54, 211.76, -2284.42, -5679.4, 212.76, -2285.24, -5682.53, 211.76, -2288.8]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-5675.22, 209.05, -2280.46, -5678.98, 211.04, -2283.24, -5683.83, 209.05, -2272.91],
        [-5678.98, 211.04, -2283.24, -5686.09, 211.04, -2277.01, -5683.83, 209.05, -2272.91],
        [-5683.83, 209.05, -2272.91, -5686.09, 211.04, -2277.01, -5686.85, 211.04, -2276.35],
        [-5686.85, 211.04, -2276.35, -5686.09, 211.04, -2277.01, -5689.41, 209.05, -2279.28],
        [-5685.05, 209.05, -2283.1, -5689.41, 209.05, -2279.28, -5684.39, 209.56, -2282.34],
        [-5684.39, 209.56, -2282.34, -5689.41, 209.05, -2279.28, -5684.32, 209.62, -2282.26],
        [-5689.41, 209.05, -2279.28, -5686.09, 211.04, -2277.01, -5684.32, 209.62, -2282.26],
        [-5686.09, 211.04, -2277.01, -5678.98, 211.04, -2283.24, -5684.32, 209.62, -2282.26],
        [-5684.32, 209.62, -2282.26, -5678.98, 211.04, -2283.24, -5680.82, 209.62, -2285.33],
        [-5681.55, 209.05, -2286.17, -5680.89, 209.56, -2285.41, -5680.79, 209.05, -2286.82],
        [-5680.89, 209.56, -2285.41, -5680.82, 209.62, -2285.33, -5680.79, 209.05, -2286.82],
        [-5680.79, 209.05, -2286.82, -5680.82, 209.62, -2285.33, -5678.23, 211.04, -2283.9],
        [-5680.82, 209.62, -2285.33, -5678.98, 211.04, -2283.24, -5678.23, 211.04, -2283.9],
        [-5678.98, 211.04, -2283.24, -5675.22, 209.05, -2280.46, -5678.23, 211.04, -2283.9]
      ]
    }],
    outline: [[-5688, -2279.18], [-5683.74, -2274.32], [-5676.63, -2280.55], [-5682.62, -2287.39], [-5686.12, -2284.32], [-5684.39, -2282.34]],
    balconies: [
      { on: [[-5688, -2279.18], [-5683.74, -2274.32]], s0: 0.5, s1: 5.75, floors: [203.14, 206.13], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-5688, -2279.18], [-5683.74, -2274.32]], s: 3.23, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5683.24, -2278.32, 211.94]]
  },
  {
    // A small old house of before 1919 at Sapünerstrasse 115 at Schmitta (one storey in the Swiss building register; ridge
    // 213.4; batch 7 of 11/1715/1032, 35 m²). No photograph shows it (Mapillary has no views here, and no web image search
    // could be run this round): silver-grey logs over a rubble ground floor and a row of small windows are guessed after
    // the Walser farms of Schmitta and Schafamatta high in the Sapün (whitewashed ground floors under dark weathered logs,
    // small windows with shutters, dark barns on rubble feet, roofs of grey slabs).
    id: 'w298621568', name: 'the hut at Sapünerstrasse 115',
    exclude: [{ x: -5668.4, z: -2283.8, r: 3 }],
    floor: 205.43, storey: 3.22, base: 204.38, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 208.65, colour: C.greyLogs },
    winUpTo: 208.65,
    parts: [
      { ring: [[-5664.33, -2284.61], [-5669.16, -2287.95], [-5672.47, -2283.17], [-5667.39, -2279.65]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5670.56, 213.36, -2280.62, -5669.99, 213.36, -2281.45, -5673.87, 211.86, -2282.92],
        [-5673.87, 211.86, -2282.92, -5669.99, 213.36, -2281.45, -5669.41, 211.86, -2289.34],
        [-5669.99, 213.36, -2281.45, -5666.67, 213.36, -2286.23, -5669.41, 211.86, -2289.34],
        [-5669.41, 211.86, -2289.34, -5666.67, 213.36, -2286.23, -5666.1, 213.36, -2287.05],
        [-5666.1, 213.36, -2287.05, -5666.67, 213.36, -2286.23, -5662.98, 212.01, -2284.89],
        [-5666.67, 213.36, -2286.23, -5669.99, 213.36, -2281.45, -5662.98, 212.01, -2284.89],
        [-5662.98, 212.01, -2284.89, -5669.99, 213.36, -2281.45, -5667.1, 211.86, -2278.23],
        [-5669.99, 213.36, -2281.45, -5670.56, 213.36, -2280.62, -5667.1, 211.86, -2278.23]
      ]
    }],
    outline: [[-5664.33, -2284.61], [-5669.16, -2287.95], [-5672.47, -2283.17], [-5667.39, -2279.65]],
    doors: [
      { on: [[-5672.47, -2283.17], [-5667.39, -2279.65]], s: 3.09, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5668.26, -2282.36, 214.26]]
  },
  {
    // The highest farmhouse of Schmitta, of before 1919, at Sapünerstrasse 117 (two storeys in the Swiss building
    // register; ridge 220.5; batch 3 of 11/1715/1032, 45 m²). No photograph shows it (Mapillary has no views here, and no
    // web image search could be run this round): a whitewashed rubble ground floor under dark logs, green shutters and a
    // carved balcony to the valley are guessed after the Walser farms of Schmitta and Schafamatta high in the Sapün
    // (whitewashed ground floors under dark weathered logs, small windows with shutters, dark barns on rubble feet, roofs
    // of grey slabs).
    id: 'w298621559', name: 'the farmhouse at Sapünerstrasse 117',
    exclude: [{ x: -5669.5, z: -2300.1, r: 3 }],
    floor: 209.66, storey: 3.03, base: 208.61, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 212.69, colour: C.logs },
    parts: [
      { ring: [[-5665.05, -2302.14], [-5669.58, -2305.05], [-5674.08, -2298.05], [-5669.55, -2295.14]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5666.93, 220.46, -2304.54, -5667.47, 220.46, -2303.7, -5663.67, 218.64, -2302.44],
        [-5663.67, 218.64, -2302.44, -5667.47, 220.46, -2303.7, -5669.25, 218.64, -2293.75],
        [-5667.47, 220.46, -2303.7, -5671.98, 220.46, -2296.7, -5669.25, 218.64, -2293.75],
        [-5669.25, 218.64, -2293.75, -5671.98, 220.46, -2296.7, -5672.52, 220.46, -2295.85],
        [-5672.52, 220.46, -2295.85, -5671.98, 220.46, -2296.7, -5675.46, 218.64, -2297.75],
        [-5675.46, 218.64, -2297.75, -5671.98, 220.46, -2296.7, -5669.88, 218.64, -2306.43],
        [-5671.98, 220.46, -2296.7, -5667.47, 220.46, -2303.7, -5669.88, 218.64, -2306.43],
        [-5667.47, 220.46, -2303.7, -5666.93, 220.46, -2304.54, -5669.88, 218.64, -2306.43]
      ]
    }],
    outline: [[-5665.05, -2302.14], [-5669.58, -2305.05], [-5674.08, -2298.05], [-5669.55, -2295.14]],
    balconies: [
      { on: [[-5674.08, -2298.05], [-5669.55, -2295.14]], s0: 0.5, s1: 4.75, floors: [212.69, 215.72], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-5674.08, -2298.05], [-5669.55, -2295.14]], s: 2.69, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5669.64, -2301.99, 221.36]]
  }
];
lowerHouses('sapuenerstrasse', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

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
  doerfji: [-5898, 168, -2228, -5935, 172, -2265],
  museum: [-5968, 184, -2306, -5939, 178, -2298],
  schmitta: [-5662, 202, -2242, -5700, 199, -2268],
  stadla: [-6622, 116, -2318, -6652, 120, -2342],
  strassbaerg: [-6410, 149, -2330, -6432, 153, -2356]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
