// The farms, barns, stables, huts and holiday houses of the Schulhausweg, the lower Sapünerstrasse and the way into the
// Fondei above Langwies in the Schanfigg (js/fondeierstrasse.js), grouped by hamlet or alp: the barns of the Ober Wis and the
// Güggihora; the stable at Oberwis 6 behind the church; the farm at Schulhausweg 4 and the house at 5 by the school; the farm
// at Schulhausweg 12 in the Hitzen Schluocht; the farmhouse and the house at Arosastrasse 55 and 57 at the Tanzboda and the
// long shed at the Saga; the three log holiday houses of the Blockhaus, the shed east of them and the house at
// Sapünerstrasse 7; the farms, stables and houses of Am Len and Len and the chalet on the Setameder; the farms at
// Sapünerstrasse 23 and 25 and the barns of the Egga in Sapün; the alp stable and the huts on the First; the hut, stables
// and farms at the Stutz and the Wichel in the Fondei; and a shed OpenStreetMap lacks: the round's buildings (qd-a … qd-zq)
// by hand in one module. Each its surveyed volumes, its roofs and its look. Pure data and frame maths, shared by the browser
// module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
//
// Photographs: Mapillary has no views of any of them, and the web image search could not be run this round (its helper was
// gone), so every look here is guessed after its hamlet's style (said at each house); the shapes and heights are the
// survey's.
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
    // A barn on the meadows of the Ober Wis above the school of Langwies (in no line of the Swiss building register; ridge
    // -122.4; batch 0 of 11/1696/1037, 46 m²). No photograph shows it (Mapillary has no views here, and no web image
    // search could be run this round): dark boards over a rubble foot with a row of small stable windows and a hay door
    // are guessed after the barns and stables on the meadows of the Ober Wis and the Güggihora above Langwies (dark boards
    // on rubble feet, small windows, roofs of grey slabs).
    id: 'w307635201', name: 'the barn on the Ober Wis',
    exclude: [{ x: -8887.3, z: -2770.4, r: 3 }],
    floor: -132.59, storey: 2.88, base: -133.64, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -129.71, colour: C.barn },
    winUpTo: -129.71,
    parts: [
      { ring: [[-8884.48, -2766.47], [-8883.7, -2773.58], [-8890.1, -2774.28], [-8890.87, -2767.16]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-8887.6, -122.44, -2766.05, -8887.51, -122.44, -2766.8, -8891.7, -123.86, -2766.5],
        [-8891.7, -123.86, -2766.5, -8887.51, -122.44, -2766.8, -8890.76, -123.86, -2775.1],
        [-8887.51, -122.44, -2766.8, -8886.74, -122.44, -2773.91, -8890.76, -123.86, -2775.1],
        [-8890.76, -123.86, -2775.1, -8886.74, -122.44, -2773.91, -8886.66, -122.44, -2774.66],
        [-8886.66, -122.44, -2774.66, -8886.74, -122.44, -2773.91, -8882.88, -123.86, -2774.25],
        [-8886.74, -122.44, -2773.91, -8887.51, -122.44, -2766.8, -8882.88, -123.86, -2774.25],
        [-8882.88, -123.86, -2774.25, -8887.51, -122.44, -2766.8, -8883.81, -123.86, -2765.64],
        [-8887.51, -122.44, -2766.8, -8887.6, -122.44, -2766.05, -8883.81, -123.86, -2765.64]
      ]
    }],
    outline: [[-8884.48, -2766.47], [-8883.7, -2773.58], [-8890.1, -2774.28], [-8890.87, -2767.16]],
    doors: [
      { on: [[-8890.87, -2767.16], [-8884.48, -2766.47]], s: 3.21, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-8890.1, -2774.28], [-8890.87, -2767.16]], s: 3.58, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn on the meadows of the Güggihora (in no line of the Swiss building register; ridge -78.7; batch 1 of
    // 11/1697/1037, 43 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): dark boards over a rubble foot with a row of small stable windows and a hay door are guessed after the barns
    // and stables on the meadows of the Ober Wis and the Güggihora above Langwies (dark boards on rubble feet, small
    // windows, roofs of grey slabs).
    id: 'w307635212', name: 'the barn at the Güggihora',
    exclude: [{ x: -8771.8, z: -2726.1, r: 3 }],
    floor: -88.84, storey: 2.79, base: -89.89, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -86.05, colour: C.barn },
    winUpTo: -86.05,
    parts: [
      { ring: [[-8770.75, -2721.58], [-8767.25, -2726.74], [-8772.93, -2730.6], [-8776.44, -2725.44]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-8770.55, -80.42, -2720.54, -8773.57, -78.72, -2723.49, -8773.99, -78.72, -2722.87],
        [-8773.99, -78.72, -2722.87, -8773.57, -78.72, -2723.49, -8777.48, -80.42, -2725.24],
        [-8773.57, -78.72, -2723.49, -8770.06, -78.72, -2728.65, -8777.48, -80.42, -2725.24],
        [-8777.48, -80.42, -2725.24, -8770.06, -78.72, -2728.65, -8773.13, -80.42, -2731.64],
        [-8773.13, -80.42, -2731.64, -8770.06, -78.72, -2728.65, -8769.64, -78.72, -2729.27],
        [-8769.64, -78.72, -2729.27, -8770.06, -78.72, -2728.65, -8766.2, -80.42, -2726.93],
        [-8770.06, -78.72, -2728.65, -8773.57, -78.72, -2723.49, -8766.2, -80.42, -2726.93],
        [-8773.57, -78.72, -2723.49, -8770.55, -80.42, -2720.54, -8766.2, -80.42, -2726.93]
      ]
    }],
    outline: [[-8770.75, -2721.58], [-8767.25, -2726.74], [-8772.93, -2730.6], [-8776.44, -2725.44]],
    doors: [
      { on: [[-8770.75, -2721.58], [-8767.25, -2726.74]], s: 3.12, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-8776.44, -2725.44], [-8770.75, -2721.58]], s: 3.44, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The big stable of 1996–2000 at Oberwis 6 behind the church of Langwies (one storey in the Swiss building register;
    // ridge -141.5; batch 11 of 11/1696/1036, 428 m²), dug into the slope; the survey's slab at the ground by its
    // north-west corner (batches 0 and 1 of 11/1696/1036, 26 m², a ramp or a dung pit) is taken out, nothing drawn. No
    // photograph shows it (Mapillary has no views here, and no web image search could be run this round): a concrete foot
    // with a row of stable windows under larch boards and a wide door are guessed after the stables of today round
    // Langwies.
    id: 'w798866839', name: 'the stable at Oberwis 6',
    exclude: [{ x: -8872.6, z: -2601.4, r: 3 }, { x: -8881.7, z: -2612.9, r: 3 }],
    floor: -159.45, storey: 2.8, base: -160.5, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -156.65, colour: C.larch },
    winUpTo: -156.65,
    parts: [
      { ring: [[-8880.18, -2615.77], [-8879.7, -2586.67], [-8865.01, -2586.91], [-8865.48, -2616.01]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8871.44, -141.48, -2586.81, -8871.91, -141.48, -2615.91, -8880.68, -145.32, -2616.27],
        [-8880.68, -145.32, -2616.27, -8871.91, -141.48, -2615.91, -8871.92, -141.48, -2616.41],
        [-8871.92, -141.48, -2616.41, -8871.91, -141.48, -2615.91, -8864.99, -143.75, -2616.52],
        [-8864.99, -143.75, -2616.52, -8871.91, -141.48, -2615.91, -8864.5, -143.75, -2586.42],
        [-8871.91, -141.48, -2615.91, -8871.44, -141.48, -2586.81, -8864.5, -143.75, -2586.42],
        [-8864.5, -143.75, -2586.42, -8871.44, -141.48, -2586.81, -8871.43, -141.48, -2586.31],
        [-8871.43, -141.48, -2586.31, -8871.44, -141.48, -2586.81, -8880.19, -145.32, -2586.17],
        [-8871.44, -141.48, -2586.81, -8880.68, -145.32, -2616.27, -8880.19, -145.32, -2586.17]
      ]
    }],
    outline: [[-8880.18, -2615.77], [-8879.7, -2586.67], [-8865.01, -2586.91], [-8865.48, -2616.01]],
    doors: [
      { on: [[-8880.18, -2615.77], [-8879.7, -2586.67]], s: 14.55, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // The farmhouse of before 1919 at Schulhausweg 4 below the school (two storeys in the Swiss building register; ridge
    // -169.1; batch 18 of 11/1696/1035, 62 m²). No photograph shows it (Mapillary has no views here, and no web image
    // search could be run this round): a whitewashed ground floor under dark logs, green shutters and a carved balcony to
    // the valley are guessed after the farms by the school of Langwies on the Schulhausweg (whitewashed stone ground
    // floors under dark logs, green or brown shutters, carved balconies, roofs of grey slabs; dark barns of boards on
    // rubble feet).
    id: 'w214121721', name: 'the farmhouse at Schulhausweg 4',
    exclude: [{ x: -8860.9, z: -2509.1, r: 3 }],
    floor: -180.85, storey: 3.26, base: -181.9, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -177.59, colour: C.logs },
    parts: [
      { ring: [[-8858.07, -2504.22], [-8856.74, -2512.85], [-8863.76, -2513.93], [-8865.1, -2505.31]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-8857.24, -171.12, -2503.08, -8861.98, -169.1, -2504.82, -8862.13, -169.1, -2503.83],
        [-8862.13, -169.1, -2503.83, -8861.98, -169.1, -2504.82, -8866.24, -170.55, -2504.47],
        [-8861.98, -169.1, -2504.82, -8860.64, -169.1, -2513.45, -8866.24, -170.55, -2504.47],
        [-8866.24, -170.55, -2504.47, -8860.64, -169.1, -2513.45, -8864.6, -170.55, -2515.07],
        [-8864.6, -170.55, -2515.07, -8860.64, -169.1, -2513.45, -8860.49, -169.1, -2514.44],
        [-8860.49, -169.1, -2514.44, -8860.64, -169.1, -2513.45, -8855.6, -171.12, -2513.68],
        [-8860.64, -169.1, -2513.45, -8861.98, -169.1, -2504.82, -8855.6, -171.12, -2513.68],
        [-8861.98, -169.1, -2504.82, -8857.24, -171.12, -2503.08, -8855.6, -171.12, -2513.68]
      ]
    }],
    outline: [[-8858.07, -2504.22], [-8856.74, -2512.85], [-8863.76, -2513.93], [-8865.1, -2505.31]],
    balconies: [
      { on: [[-8865.1, -2505.31], [-8858.07, -2504.22]], s0: 0.5, s1: 6.5, floors: [-177.59, -174.33], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8863.76, -2513.93], [-8865.1, -2505.31]], s: 4.36, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8860.67, -2507.41, -168.2]]
  },
  {
    // The farm's barn of before 1919 at Schulhausweg 4, east of the farmhouse (ridge -170.8; batch 13 of 11/1696/1035, 41
    // m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this round): dark
    // boards over a whitewashed rubble foot with a row of small stable windows and a hay door are guessed after the farms
    // by the school of Langwies on the Schulhausweg (whitewashed stone ground floors under dark logs, green or brown
    // shutters, carved balconies, roofs of grey slabs; dark barns of boards on rubble feet).
    id: 'w214121719', name: 'the barn at Schulhausweg 4',
    exclude: [{ x: -8848.7, z: -2510.6, r: 3 }],
    floor: -180.92, storey: 2.84, base: -181.97, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -178.08, colour: C.barn },
    winUpTo: -178.08,
    parts: [
      { ring: [[-8852.07, -2507.04], [-8845.05, -2508.11], [-8845.96, -2514.11], [-8852.43, -2513.13]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-8844.76, -170.76, -2511.16, -8845.5, -170.76, -2511.05, -8844.2, -172.28, -2507.48],
        [-8845.5, -170.76, -2511.05, -8852.24, -170.76, -2510.02, -8844.2, -172.28, -2507.48],
        [-8844.2, -172.28, -2507.48, -8852.24, -170.76, -2510.02, -8852.77, -172.28, -2506.18],
        [-8852.77, -172.28, -2506.18, -8852.24, -170.76, -2510.02, -8852.99, -170.76, -2509.91],
        [-8852.99, -170.76, -2509.91, -8852.24, -170.76, -2510.02, -8853.22, -172.34, -2513.77],
        [-8852.24, -170.76, -2510.02, -8845.5, -170.76, -2511.05, -8853.22, -172.34, -2513.77],
        [-8853.22, -172.34, -2513.77, -8845.5, -170.76, -2511.05, -8845.34, -172.34, -2514.96],
        [-8845.5, -170.76, -2511.05, -8844.76, -170.76, -2511.16, -8845.34, -172.34, -2514.96]
      ]
    }],
    outline: [[-8852.07, -2507.04], [-8845.05, -2508.11], [-8845.96, -2514.11], [-8852.43, -2513.13]],
    doors: [
      { on: [[-8852.07, -2507.04], [-8845.05, -2508.11]], s: 3.55, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The upper house of before 1919 at Schulhausweg 4 (two storeys in the Swiss building register; ridge -162.2; batch 9
    // of 11/1696/1035, 50 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run
    // this round): a whitewashed ground floor under dark logs, brown shutters and a carved balcony to the valley are
    // guessed after the farms by the school of Langwies on the Schulhausweg (whitewashed stone ground floors under dark
    // logs, green or brown shutters, carved balconies, roofs of grey slabs; dark barns of boards on rubble feet).
    id: 'w307635211', name: 'the upper house at Schulhausweg 4',
    exclude: [{ x: -8848.1, z: -2520.8, r: 3 }],
    floor: -171.87, storey: 2.65, base: -172.92, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -169.22, colour: C.logs },
    parts: [
      { ring: [[-8844.09, -2517.77], [-8845.08, -2524.71], [-8852.16, -2523.69], [-8851.17, -2516.76]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-8848.65, -162.15, -2524.2, -8847.66, -162.15, -2517.26, -8843.24, -164.14, -2517.14],
        [-8843.24, -164.14, -2517.14, -8847.66, -162.15, -2517.26, -8847.55, -162.15, -2516.52],
        [-8847.55, -162.15, -2516.52, -8847.66, -162.15, -2517.26, -8851.81, -164.23, -2515.91],
        [-8847.66, -162.15, -2517.26, -8848.65, -162.15, -2524.2, -8851.81, -164.23, -2515.91],
        [-8851.81, -164.23, -2515.91, -8848.65, -162.15, -2524.2, -8853.01, -164.23, -2524.33],
        [-8853.01, -164.23, -2524.33, -8848.65, -162.15, -2524.2, -8848.76, -162.15, -2524.94],
        [-8848.76, -162.15, -2524.94, -8848.65, -162.15, -2524.2, -8844.44, -164.14, -2525.56],
        [-8848.65, -162.15, -2524.2, -8843.24, -164.14, -2517.14, -8844.44, -164.14, -2525.56]
      ]
    }],
    outline: [[-8844.09, -2517.77], [-8845.08, -2524.71], [-8852.16, -2523.69], [-8851.17, -2516.76]],
    balconies: [
      { on: [[-8851.17, -2516.76], [-8844.09, -2517.77]], s0: 0.5, s1: 6.5, floors: [-169.22, -166.57], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8845.08, -2524.71], [-8852.16, -2523.69]], s: 3.58, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8847.08, -2519.6, -161.25]]
  },
  {
    // The farm's small stable of before 1919 at Schulhausweg 4, west of the upper house (ridge -162.4; batch 14 of
    // 11/1696/1035, 29 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): dark boards over a rubble foot with a row of small stable windows and a hay door are guessed after the farms
    // by the school of Langwies on the Schulhausweg (whitewashed stone ground floors under dark logs, green or brown
    // shutters, carved balconies, roofs of grey slabs; dark barns of boards on rubble feet).
    id: 'w396475671', name: 'the stable at Schulhausweg 4',
    exclude: [{ x: -8856.2, z: -2518.7, r: 3 }],
    floor: -172.99, storey: 3.01, base: -174.04, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -169.98, colour: C.barn },
    winUpTo: -169.98,
    parts: [
      { ring: [[-8853.8, -2515.72], [-8853.66, -2521.59], [-8858.59, -2521.7], [-8858.72, -2515.84]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-8852.82, -164.09, -2514.7, -8856.29, -162.39, -2515.78, -8856.31, -162.39, -2514.78],
        [-8856.31, -162.39, -2514.78, -8856.29, -162.39, -2515.78, -8859.75, -163.9, -2514.86],
        [-8856.29, -162.39, -2515.78, -8856.15, -162.39, -2521.65, -8859.75, -163.9, -2514.86],
        [-8859.75, -163.9, -2514.86, -8856.15, -162.39, -2521.65, -8859.57, -163.9, -2522.73],
        [-8859.57, -163.9, -2522.73, -8856.15, -162.39, -2521.65, -8856.13, -162.39, -2522.65],
        [-8856.13, -162.39, -2522.65, -8856.15, -162.39, -2521.65, -8852.64, -164.09, -2522.57],
        [-8856.15, -162.39, -2521.65, -8856.29, -162.39, -2515.78, -8852.64, -164.09, -2522.57],
        [-8856.29, -162.39, -2515.78, -8852.82, -164.09, -2514.7, -8852.64, -164.09, -2522.57]
      ]
    }],
    outline: [[-8853.8, -2515.72], [-8853.66, -2521.59], [-8858.59, -2521.7], [-8858.72, -2515.84]],
    doors: [
      { on: [[-8853.66, -2521.59], [-8858.59, -2521.7]], s: 2.47, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of 1996–2000 at Schulhausweg 5 (two storeys in the Swiss building register; the house under its saddle roof,
    // batch 8 of 11/1696/1035, 88 m², and the lean-to on its west, batch 15, 16 m²; ridge −157.3). No photograph shows it
    // (Mapillary has no views here, and no web image search could be run this round): white render under a top storey of
    // larch boards, dark frames and a timber balcony to the valley are guessed after the houses of today round Langwies.
    id: 'w214121744', name: 'the house at Schulhausweg 5',
    exclude: [{ x: -8860.1, z: -2539.8, r: 3 }, { x: -8856.5, z: -2535.7, r: 3 }],
    floor: -168.37, storey: 2.85, base: -169.42, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -162.67, colour: C.freshLarch },
    parts: [
      { ring: [[-8861.8, -2536.36], [-8862.54, -2536.52], [-8861.21, -2542.88], [-8857.69, -2542.15], [-8857.97, -2540.8]], roof: 0 },
      { ring: [[-8859.05, -2541.02], [-8850.57, -2539.26], [-8852.37, -2530.59], [-8862.56, -2532.71], [-8861.8, -2536.36]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8858.77, -157.94, -2542.37, -8858.85, -157.94, -2542, -8857.97, -158.64, -2540.8],
        [-8857.97, -158.64, -2540.8, -8858.85, -157.94, -2542, -8859.05, -157.94, -2541.02],
        [-8860.09, -157.94, -2536.01, -8859.05, -157.94, -2541.02, -8861.8, -158.55, -2536.36],
        [-8862, -158.55, -2535.39, -8861.8, -158.55, -2536.36, -8862.98, -158.9, -2535.59],
        [-8862.98, -158.9, -2535.59, -8861.8, -158.55, -2536.36, -8863.72, -159.16, -2535.74],
        [-8863.72, -159.16, -2535.74, -8861.8, -158.55, -2536.36, -8861.99, -159.16, -2544.06],
        [-8861.8, -158.55, -2536.36, -8859.05, -157.94, -2541.02, -8861.99, -159.16, -2544.06],
        [-8859.05, -157.94, -2541.02, -8858.85, -157.94, -2542, -8861.99, -159.16, -2544.06],
        [-8858.85, -157.94, -2542, -8858.77, -157.94, -2542.37, -8861.99, -159.16, -2544.06],
        [-8861.99, -159.16, -2544.06, -8858.77, -157.94, -2542.37, -8858.57, -157.94, -2543.35],
        [-8858.57, -157.94, -2543.35, -8858.77, -157.94, -2542.37, -8856.51, -159.28, -2542.92],
        [-8858.77, -157.94, -2542.37, -8857.97, -158.64, -2540.8, -8856.51, -159.28, -2542.92],
        [-8857.97, -158.64, -2540.8, -8856.99, -159.28, -2540.6, -8856.51, -159.28, -2542.92]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8862.98, -159.8, -2535.59, -8863.74, -159.8, -2531.93, -8862, -159.45, -2535.39],
        [-8863.74, -159.8, -2531.93, -8856.62, -157.34, -2531.47, -8862, -159.45, -2535.39],
        [-8861.8, -159.45, -2536.36, -8862, -159.45, -2535.39, -8860.09, -158.85, -2536.01],
        [-8862, -159.45, -2535.39, -8856.62, -157.34, -2531.47, -8860.09, -158.85, -2536.01],
        [-8856.62, -157.34, -2531.47, -8854.82, -157.34, -2540.15, -8860.09, -158.85, -2536.01],
        [-8860.09, -158.85, -2536.01, -8854.82, -157.34, -2540.15, -8859.05, -158.85, -2541.02],
        [-8858.85, -158.84, -2542, -8859.05, -158.85, -2541.02, -8854.62, -157.34, -2541.12],
        [-8859.05, -158.85, -2541.02, -8854.82, -157.34, -2540.15, -8854.62, -157.34, -2541.12],
        [-8854.62, -157.34, -2541.12, -8854.82, -157.34, -2540.15, -8849.39, -159.33, -2540.04],
        [-8849.39, -159.33, -2540.04, -8854.82, -157.34, -2540.15, -8851.59, -159.33, -2529.41],
        [-8854.82, -157.34, -2540.15, -8856.62, -157.34, -2531.47, -8851.59, -159.33, -2529.41],
        [-8851.59, -159.33, -2529.41, -8856.62, -157.34, -2531.47, -8856.82, -157.34, -2530.49],
        [-8856.62, -157.34, -2531.47, -8863.74, -159.8, -2531.93, -8856.82, -157.34, -2530.49]
      ]
    }],
    outline: [[-8861.8, -2536.36], [-8862.56, -2532.71], [-8852.37, -2530.59], [-8850.57, -2539.26], [-8857.97, -2540.8], [-8857.69, -2542.15], [-8861.21, -2542.88], [-8862.54, -2536.52]],
    balconies: [
      { on: [[-8862.56, -2532.71], [-8852.37, -2530.59]], s0: 0.5, s1: 9.75, floors: [-165.52, -162.67], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8862.56, -2532.71], [-8852.37, -2530.59]], s: 5.2, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8858.68, -2538.4, -157.04]]
  },
  {
    // The farmhouse of before 1919 at Schulhausweg 12 in the Hitzen Schluocht (two storeys in the Swiss building register;
    // ridge -86.2; batch 0 of 11/1697/1037, 58 m²). No photograph shows it (Mapillary has no views here, and no web image
    // search could be run this round): a whitewashed ground floor under dark logs, green shutters and a carved balcony to
    // the valley are guessed after the farms of the Hitzen Schluocht above Langwies (whitewashed ground floors under dark
    // logs, shutters; dark barns of boards on rubble feet).
    id: 'w307635190', name: 'the farmhouse at Schulhausweg 12',
    exclude: [{ x: -8631.3, z: -2735.6, r: 3 }],
    floor: -97.16, storey: 3.09, base: -98.21, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -94.07, colour: C.logs },
    parts: [
      { ring: [[-8631.06, -2730.19], [-8625.94, -2736.44], [-8631.51, -2741.01], [-8636.64, -2734.76]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-8628.71, -86.18, -2738.72, -8633.84, -86.18, -2732.47, -8624.53, -87.88, -2736.58],
        [-8624.53, -87.88, -2736.58, -8633.84, -86.18, -2732.47, -8630.92, -87.89, -2728.78],
        [-8630.92, -87.89, -2728.78, -8633.84, -86.18, -2732.47, -8634.47, -86.18, -2731.69],
        [-8634.47, -86.18, -2731.69, -8633.84, -86.18, -2732.47, -8638.04, -87.89, -2734.62],
        [-8638.04, -87.89, -2734.62, -8633.84, -86.18, -2732.47, -8631.65, -87.88, -2742.42],
        [-8633.84, -86.18, -2732.47, -8628.71, -86.18, -2738.72, -8631.65, -87.88, -2742.42],
        [-8631.65, -87.88, -2742.42, -8628.71, -86.18, -2738.72, -8628.08, -86.18, -2739.49],
        [-8628.71, -86.18, -2738.72, -8624.53, -87.88, -2736.58, -8628.08, -86.18, -2739.49]
      ]
    }],
    outline: [[-8631.06, -2730.19], [-8625.94, -2736.44], [-8631.51, -2741.01], [-8636.64, -2734.76]],
    balconies: [
      { on: [[-8636.64, -2734.76], [-8631.06, -2730.19]], s0: 0.5, s1: 6.5, floors: [-94.07, -90.98], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8631.51, -2741.01], [-8636.64, -2734.76]], s: 4.04, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8631.54, -2733.85, -85.28]]
  },
  {
    // The farm's barn of before 1919 at Schulhausweg 12, south of the farmhouse (ridge -83.3; batch 2 of 11/1697/1037, 73
    // m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this round): dark
    // boards over a rubble foot with a row of small stable windows and a hay door are guessed after the farms of the
    // Hitzen Schluocht above Langwies (whitewashed ground floors under dark logs, shutters; dark barns of boards on rubble
    // feet).
    id: 'w307635192', name: 'the barn at Schulhausweg 12',
    exclude: [{ x: -8626.7, z: -2749.9, r: 3 }],
    floor: -93.65, storey: 3.3, base: -94.7, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -90.35, colour: C.barn },
    winUpTo: -90.35,
    parts: [
      { ring: [[-8620.76, -2748.56], [-8628.92, -2756.25], [-8632.79, -2752.13], [-8629.67, -2749.2], [-8630.66, -2748.15], [-8625.63, -2743.4]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-8628.96, -86.74, -2757.66, -8623.29, -83.29, -2750.94, -8622.6, -83.25, -2751.67],
        [-8622.6, -83.25, -2751.67, -8623.29, -83.29, -2750.94, -8619.35, -85.04, -2748.6],
        [-8623.29, -83.29, -2750.94, -8628.15, -83.55, -2745.78, -8619.35, -85.04, -2748.6],
        [-8619.35, -85.04, -2748.6, -8628.15, -83.55, -2745.78, -8625.58, -85.37, -2741.98],
        [-8625.58, -85.37, -2741.98, -8628.15, -83.55, -2745.78, -8628.84, -83.59, -2745.05],
        [-8628.84, -83.59, -2745.05, -8628.15, -83.55, -2745.78, -8632.08, -85.36, -2748.1],
        [-8632.08, -85.36, -2748.1, -8628.15, -83.55, -2745.78, -8631.09, -85.31, -2749.15],
        [-8628.15, -83.55, -2745.78, -8623.29, -83.29, -2750.94, -8631.09, -85.31, -2749.15],
        [-8623.29, -83.29, -2750.94, -8628.96, -86.74, -2757.66, -8631.09, -85.31, -2749.15],
        [-8631.09, -85.31, -2749.15, -8628.96, -86.74, -2757.66, -8634.21, -87.02, -2752.09]
      ]
    }],
    outline: [[-8620.76, -2748.56], [-8628.92, -2756.25], [-8632.79, -2752.13], [-8629.67, -2749.2], [-8630.66, -2748.15], [-8625.63, -2743.4]],
    doors: [
      { on: [[-8628.92, -2756.25], [-8632.79, -2752.13]], s: 2.83, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-8620.76, -2748.56], [-8628.92, -2756.25]], s: 5.61, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The farmhouse of before 1919 at Arosastrasse 55 at the Tanzboda (two storeys in the Swiss building register; ridge
    // -163.6; batch 1 of 11/1698/1034, 90 m²). No photograph shows it (Mapillary has no views here, and no web image
    // search could be run this round): a whitewashed ground floor under dark logs, green shutters and a carved balcony to
    // the valley are guessed after the houses on the Arosastrasse east of Langwies at the Tanzboda and the Saga
    // (whitewashed ground floors under dark logs on the old ones, white render and larch on the newer).
    id: 'w1110319824', name: 'the farmhouse at Arosastrasse 55',
    exclude: [{ x: -8580.4, z: -2414.8, r: 3 }],
    floor: -174.2, storey: 2.68, base: -175.25, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -171.52, colour: C.logs },
    parts: [
      { ring: [[-8575.03, -2411.71], [-8574.37, -2418.18], [-8585.67, -2419.33], [-8586.55, -2410.74], [-8579.2, -2409.99], [-8578.99, -2412.12]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-8578.31, -164.64, -2408.9, -8580.86, -163.59, -2410.16, -8580.96, -163.59, -2409.17],
        [-8580.96, -163.59, -2409.17, -8580.86, -163.59, -2410.16, -8587.65, -166.2, -2409.85],
        [-8587.65, -166.2, -2409.85, -8580.86, -163.59, -2410.16, -8586.57, -166.2, -2420.43],
        [-8580.86, -163.59, -2410.16, -8579.98, -163.59, -2418.75, -8586.57, -166.2, -2420.43],
        [-8586.57, -166.2, -2420.43, -8579.98, -163.59, -2418.75, -8579.88, -163.59, -2419.75],
        [-8579.88, -163.59, -2419.75, -8579.98, -163.59, -2418.75, -8573.27, -166.2, -2419.07],
        [-8574.14, -166.2, -2410.62, -8573.27, -166.2, -2419.07, -8578.09, -164.64, -2411.02],
        [-8573.27, -166.2, -2419.07, -8579.98, -163.59, -2418.75, -8578.09, -164.64, -2411.02],
        [-8579.98, -163.59, -2418.75, -8580.86, -163.59, -2410.16, -8578.09, -164.64, -2411.02],
        [-8580.86, -163.59, -2410.16, -8578.31, -164.64, -2408.9, -8578.09, -164.64, -2411.02]
      ]
    }],
    outline: [[-8575.03, -2411.71], [-8574.37, -2418.18], [-8585.67, -2419.33], [-8586.55, -2410.74], [-8579.2, -2409.99], [-8578.99, -2412.12]],
    balconies: [
      { on: [[-8574.37, -2418.18], [-8585.67, -2419.33]], s0: 0.5, s1: 10.75, floors: [-171.52, -168.84], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8574.37, -2418.18], [-8585.67, -2419.33]], s: 5.68, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8579.69, -2412.78, -162.69]]
  },
  {
    // A house of 1971–80 at Arosastrasse 57 at the Tanzboda (one storey in the Swiss building register over its rendered
    // foot on the slope; ridge -166.5; batch 4 of 11/1698/1034, 75 m²; the survey's little block on its south side, batch
    // 0, 4 m², a chimney or a porch, is taken out, nothing drawn). No photograph shows it (Mapillary has no views here,
    // and no web image search could be run this round): white render under larch boards, dark frames and a timber balcony
    // are guessed after the houses on the Arosastrasse east of Langwies at the Tanzboda and the Saga (whitewashed ground
    // floors under dark logs on the old ones, white render and larch on the newer).
    id: 'w1110319825', name: 'the house at Arosastrasse 57',
    exclude: [{ x: -8598.5, z: -2406.3, r: 3 }, { x: -8600.1, z: -2410.3, r: 3 }],
    floor: -176.38, storey: 3.25, base: -177.43, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -173.13, colour: C.freshLarch },
    parts: [
      { ring: [[-8604.81, -2409.56], [-8605.01, -2403.49], [-8592.08, -2403.06], [-8591.97, -2406.1], [-8593.03, -2406.14], [-8592.93, -2409.17]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8591.35, -169.48, -2402.29, -8597.82, -166.52, -2403.25, -8597.85, -166.52, -2402.5],
        [-8597.85, -166.52, -2402.5, -8597.82, -166.52, -2403.25, -8605.79, -169.84, -2402.76],
        [-8602, -168.36, -2410.22, -8602.75, -168.67, -2410.24, -8602.03, -168.36, -2409.47],
        [-8602.75, -168.67, -2410.24, -8605.54, -169.84, -2410.33, -8602.03, -168.36, -2409.47],
        [-8605.54, -169.84, -2410.33, -8605.79, -169.84, -2402.76, -8602.03, -168.36, -2409.47],
        [-8605.79, -169.84, -2402.76, -8597.82, -166.52, -2403.25, -8602.03, -168.36, -2409.47],
        [-8602.03, -168.36, -2409.47, -8597.82, -166.52, -2403.25, -8600.32, -167.64, -2409.41],
        [-8597.82, -166.52, -2403.25, -8597.62, -166.52, -2409.32, -8600.32, -167.64, -2409.41],
        [-8600.32, -167.64, -2409.41, -8597.62, -166.52, -2409.32, -8600.29, -167.64, -2410.16],
        [-8600.29, -167.64, -2410.16, -8597.62, -166.52, -2409.32, -8597.6, -166.52, -2410.07],
        [-8597.6, -166.52, -2410.07, -8597.62, -166.52, -2409.32, -8592.15, -169, -2409.89],
        [-8592.15, -169, -2409.89, -8597.62, -166.52, -2409.32, -8592.25, -169, -2406.86],
        [-8597.62, -166.52, -2409.32, -8597.82, -166.52, -2403.25, -8592.25, -169, -2406.86],
        [-8597.82, -166.52, -2403.25, -8591.35, -169.48, -2402.29, -8592.25, -169, -2406.86],
        [-8592.25, -169, -2406.86, -8591.35, -169.48, -2402.29, -8591.2, -169.48, -2406.83]
      ]
    }],
    outline: [[-8604.81, -2409.56], [-8605.01, -2403.49], [-8592.08, -2403.06], [-8591.97, -2406.1], [-8593.03, -2406.14], [-8592.93, -2409.17]],
    balconies: [
      { on: [[-8592.93, -2409.17], [-8604.81, -2409.56]], s0: 0.5, s1: 11.25, floors: [-173.13], depth: 1.3, rail: 'timber' },
      { on: [[-8592.93, -2409.17], [-8604.81, -2409.56]], s0: 2.75, s1: 6.75, floors: [-169.88], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8592.93, -2409.17], [-8604.81, -2409.56]], s: 5.94, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8596.86, -2405.12, -165.62]]
  },
  {
    // A long shed by the Sapünerstrasse at the Saga, the field named after a sawmill (in no line of the Swiss building
    // register; the shed under its saddle roof, batch 0 of 11/1698/1035, 145 m², and the small annex on its west, batch 2,
    // 25 m²; ridge −180.2). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): a rubble foot under dark boards, a row of small windows and a wide door are guessed after the barns and
    // sheds round Langwies.
    id: 'w298838935', name: 'the long shed at the Saga',
    exclude: [{ x: -8593.5, z: -2491.6, r: 3 }, { x: -8585.3, z: -2495.2, r: 3 }],
    floor: -192, storey: 2.9, base: -193.05, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -189.1, colour: C.barn },
    winUpTo: -189.1,
    parts: [
      { ring: [[-8590.62, -2493.07], [-8591.19, -2488.27], [-8596.22, -2488.87], [-8595.6, -2493.81]], roof: 0 },
      { ring: [[-8575.41, -2490.36], [-8574.82, -2497.34], [-8594.79, -2499.98], [-8595.74, -2492.79]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-8595.36, -181.31, -2495.64, -8596.11, -181.31, -2495.73, -8595.6, -182.04, -2493.81],
        [-8596.11, -181.31, -2495.73, -8596.58, -182.73, -2492.17, -8595.6, -182.04, -2493.81],
        [-8595.6, -182.04, -2493.81, -8596.58, -182.73, -2492.17, -8590.62, -182.09, -2493.07],
        [-8589.87, -182.1, -2492.96, -8590.62, -182.09, -2493.07, -8590.53, -184.3, -2487.43],
        [-8590.62, -182.09, -2493.07, -8596.58, -182.73, -2492.17, -8590.53, -184.3, -2487.43],
        [-8596.58, -182.73, -2492.17, -8597.05, -184.3, -2488.21, -8590.53, -184.3, -2487.43]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-8590.72, -182.92, -2492.19, -8575.28, -180.3, -2493.75, -8590.68, -182.62, -2492.57],
        [-8590.68, -182.62, -2492.57, -8575.28, -180.3, -2493.75, -8590.68, -182.61, -2492.58],
        [-8590.68, -182.61, -2492.58, -8575.28, -180.3, -2493.75, -8590.62, -182.25, -2493.07],
        [-8575.28, -180.3, -2493.75, -8575.27, -180.18, -2493.9, -8590.62, -182.25, -2493.07],
        [-8575.27, -180.18, -2493.9, -8595.24, -180.18, -2496.55, -8590.62, -182.25, -2493.07],
        [-8590.62, -182.25, -2493.07, -8595.24, -180.18, -2496.55, -8595.6, -182.2, -2493.81],
        [-8595.84, -183.5, -2492.04, -8595.82, -183.39, -2492.19, -8596.58, -183.5, -2492.13],
        [-8595.82, -183.39, -2492.19, -8595.74, -182.95, -2492.79, -8596.58, -183.5, -2492.13],
        [-8595.74, -182.95, -2492.79, -8595.6, -182.2, -2493.81, -8596.58, -183.5, -2492.13],
        [-8596.58, -183.5, -2492.13, -8595.6, -182.2, -2493.81, -8595.99, -180.18, -2496.64],
        [-8595.6, -182.2, -2493.81, -8595.24, -180.18, -2496.55, -8595.99, -180.18, -2496.64],
        [-8595.99, -180.18, -2496.64, -8595.24, -180.18, -2496.55, -8595.43, -183.5, -2500.82],
        [-8595.43, -183.5, -2500.82, -8595.24, -180.18, -2496.55, -8573.97, -183.5, -2497.98],
        [-8595.24, -180.18, -2496.55, -8575.27, -180.18, -2493.9, -8573.97, -183.5, -2497.98],
        [-8573.97, -183.5, -2497.98, -8575.27, -180.18, -2493.9, -8574.53, -180.18, -2493.81],
        [-8575.27, -180.18, -2493.9, -8575.28, -180.3, -2493.75, -8574.53, -180.18, -2493.81],
        [-8574.53, -180.18, -2493.81, -8575.28, -180.3, -2493.75, -8574.69, -183.5, -2489.52],
        [-8575.28, -180.3, -2493.75, -8590.72, -182.92, -2492.19, -8574.69, -183.5, -2489.52],
        [-8590.72, -182.92, -2492.19, -8590.81, -183.5, -2491.44, -8574.69, -183.5, -2489.52]
      ]
    }],
    outline: [[-8575.41, -2490.36], [-8574.82, -2497.34], [-8594.79, -2499.98], [-8595.61, -2493.81], [-8596.22, -2488.87], [-8591.19, -2488.27], [-8590.72, -2492.19]],
    doors: [
      { on: [[-8574.82, -2497.34], [-8594.79, -2499.98]], s: 10.07, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // The biggest of the three holiday houses of 1961–70 at Sapünerstrasse 5, the Blockhaus (two storeys in the Swiss
    // building register; ridge -172.9; batch 1 of 11/1698/1035, 168 m²). No photograph shows it (Mapillary has no views
    // here, and no web image search could be run this round): a white rendered ground floor under honey-brown logs, brown
    // shutters and timber balconies to the valley are guessed after the place's name and the holiday houses of the 1960s
    // at the Blockhaus on the Sapünerstrasse (rendered ground floors under honey-brown logs, brown shutters, timber
    // balconies to the valley).
    id: 'w298838934', name: 'the big house of the Blockhaus',
    exclude: [{ x: -8511.5, z: -2496.7, r: 3 }],
    floor: -184.84, storey: 2.66, base: -185.89, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -182.18, colour: C.honeyLogs },
    parts: [
      { ring: [[-8502.7, -2491.83], [-8502.57, -2501.26], [-8520.39, -2501.51], [-8520.52, -2492.08]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8511.57, -172.87, -2502.39, -8511.58, -172.87, -2501.39, -8501.55, -176.9, -2502.25],
        [-8501.55, -176.9, -2502.25, -8511.58, -172.87, -2501.39, -8501.71, -176.9, -2490.81],
        [-8511.58, -172.87, -2501.39, -8511.71, -172.87, -2491.95, -8501.71, -176.9, -2490.81],
        [-8501.71, -176.9, -2490.81, -8511.71, -172.87, -2491.95, -8511.73, -172.87, -2490.95],
        [-8511.73, -172.87, -2490.95, -8511.71, -172.87, -2491.95, -8521.54, -176.78, -2491.09],
        [-8511.71, -172.87, -2491.95, -8511.58, -172.87, -2501.39, -8521.54, -176.78, -2491.09],
        [-8521.54, -176.78, -2491.09, -8511.58, -172.87, -2501.39, -8521.38, -176.78, -2502.52],
        [-8511.58, -172.87, -2501.39, -8511.57, -172.87, -2502.39, -8521.38, -176.78, -2502.52]
      ]
    }],
    outline: [[-8502.7, -2491.83], [-8502.57, -2501.26], [-8520.39, -2501.51], [-8520.52, -2492.08]],
    balconies: [
      { on: [[-8520.52, -2492.08], [-8502.7, -2491.83]], s0: 0.5, s1: 17.25, floors: [-182.18, -179.52], depth: 1.3, rail: 'timber' },
      { on: [[-8520.52, -2492.08], [-8502.7, -2491.83]], s0: 5, s1: 12.5, floors: [-176.86], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8520.52, -2492.08], [-8502.7, -2491.83]], s: 8.91, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8512.53, -2498.4, -171.97]]
  },
  {
    // The middle house of 1961–70 at Sapünerstrasse 5, the Blockhaus (two storeys in the Swiss building register): the
    // house under its saddle roof (batch 3 of 11/1698/1035, 104 m², ridge −172.1) and its lower wing on the south-west
    // under a gently pitched roof (batch 6, 75 m²). No photograph shows it (Mapillary has no views here, and no web image
    // search could be run this round): a cream rendered ground floor under honey-brown logs, brown shutters and timber
    // balconies are guessed after the holiday houses of the 1960s at the Blockhaus on the Sapünerstrasse (rendered ground
    // floors under honey-brown logs, brown shutters, timber balconies to the valley).
    id: 'w298838933', name: 'the middle house of the Blockhaus',
    exclude: [{ x: -8493.4, z: -2500.9, r: 3 }, { x: -8490.8, z: -2498.3, r: 3 }],
    floor: -183.69, storey: 2.73, base: -184.74, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -180.96, colour: C.honeyLogs },
    parts: [
      { ring: [[-8487.08, -2498.74], [-8488.11, -2504.89], [-8499.8, -2503.11], [-8498.73, -2496.78]], roof: 0 },
      { ring: [[-8482.73, -2496.06], [-8483.83, -2502.62], [-8493.83, -2501.53], [-8498.92, -2500.89], [-8497.75, -2493.94]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8487.08, -174.69, -2498.74, -8488.11, -175.5, -2504.89, -8498.73, -174.69, -2496.78],
        [-8498.73, -174.69, -2496.78, -8488.11, -175.5, -2504.89, -8499.8, -175.52, -2503.11]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8493.89, -172.08, -2502.03, -8493.81, -172.08, -2501.53, -8483.42, -175.28, -2503.17],
        [-8493.81, -172.08, -2501.53, -8492.65, -172.08, -2494.66, -8483.42, -175.28, -2503.17],
        [-8483.42, -175.28, -2503.17, -8492.65, -172.08, -2494.66, -8482.15, -175.28, -2495.64],
        [-8482.15, -175.28, -2495.64, -8492.65, -172.08, -2494.66, -8492.57, -172.08, -2494.16],
        [-8492.57, -172.08, -2494.16, -8492.65, -172.08, -2494.66, -8498.16, -173.74, -2493.37],
        [-8492.65, -172.08, -2494.66, -8493.81, -172.08, -2501.53, -8498.16, -173.74, -2493.37],
        [-8498.16, -173.74, -2493.37, -8493.81, -172.08, -2501.53, -8499.5, -173.74, -2501.32],
        [-8493.81, -172.08, -2501.53, -8493.89, -172.08, -2502.03, -8499.5, -173.74, -2501.32]
      ]
    }],
    outline: [[-8482.73, -2496.06], [-8483.83, -2502.62], [-8487.66, -2502.2], [-8488.11, -2504.89], [-8499.8, -2503.11], [-8498.73, -2496.78], [-8498.24, -2496.86], [-8497.75, -2493.94]],
    balconies: [
      { on: [[-8497.75, -2493.94], [-8482.73, -2496.06]], s0: 0.5, s1: 14.5, floors: [-180.96, -178.23], depth: 1.3, rail: 'timber' },
      { on: [[-8497.75, -2493.94], [-8482.73, -2496.06]], s0: 2, s1: 8.25, floors: [-175.5], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8497.75, -2493.94], [-8482.73, -2496.06]], s: 7.58, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8494.32, -2499.13, -171.18]]
  },
  {
    // The east house of 1961–70 at Sapünerstrasse 5, the Blockhaus (two storeys in the Swiss building register; ridge
    // -172.0; batch 5 of 11/1698/1035, 100 m²). No photograph shows it (Mapillary has no views here, and no web image
    // search could be run this round): an off-white rendered ground floor under honey-brown logs, brown shutters and a
    // timber balcony to the valley are guessed after the holiday houses of the 1960s at the Blockhaus on the
    // Sapünerstrasse (rendered ground floors under honey-brown logs, brown shutters, timber balconies to the valley).
    id: 'w298838936', name: 'the east house of the Blockhaus',
    exclude: [{ x: -8471.3, z: -2495.7, r: 3 }],
    floor: -182.85, storey: 2.65, base: -183.9, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -180.2, colour: C.honeyLogs },
    parts: [
      { ring: [[-8464.82, -2493], [-8468.36, -2492.93], [-8468.35, -2492.41], [-8480.03, -2492.18], [-8480.16, -2498.69], [-8468.48, -2498.92], [-8468.47, -2498.02], [-8462.63, -2498.14]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8474.37, -172.04, -2499.56, -8474.36, -172.04, -2498.81, -8467.75, -174.41, -2499.69],
        [-8467.75, -174.41, -2499.69, -8474.36, -172.04, -2498.81, -8467.72, -174.41, -2498.04],
        [-8467.72, -174.41, -2498.04, -8474.36, -172.04, -2498.81, -8467.7, -174.41, -2497.36],
        [-8467.7, -174.41, -2497.36, -8474.36, -172.04, -2498.81, -8467.66, -174.41, -2495.42],
        [-8474.36, -172.04, -2498.81, -8474.23, -172.04, -2492.3, -8467.66, -174.41, -2495.42],
        [-8467.66, -174.41, -2495.42, -8474.23, -172.04, -2492.3, -8467.61, -174.41, -2492.94],
        [-8467.61, -174.41, -2492.94, -8474.23, -172.04, -2492.3, -8467.59, -174.41, -2491.68],
        [-8467.59, -174.41, -2491.68, -8474.23, -172.04, -2492.3, -8474.21, -172.04, -2491.55],
        [-8474.21, -172.04, -2491.55, -8474.23, -172.04, -2492.3, -8480.77, -174.65, -2491.42],
        [-8474.23, -172.04, -2492.3, -8474.36, -172.04, -2498.81, -8480.77, -174.65, -2491.42],
        [-8480.77, -174.65, -2491.42, -8474.36, -172.04, -2498.81, -8480.92, -174.65, -2499.43],
        [-8474.36, -172.04, -2498.81, -8474.37, -172.04, -2499.56, -8480.92, -174.65, -2499.43],
        [-8462.57, -174.5, -2495.25, -8462.6, -174.06, -2496.6, -8464.86, -174.5, -2495.2],
        [-8464.82, -175.23, -2493, -8464.86, -174.5, -2495.2, -8465.07, -175.23, -2492.99],
        [-8467.6, -175.48, -2492.19, -8465.05, -175.48, -2492.25, -8467.61, -175.23, -2492.94],
        [-8465.05, -175.48, -2492.25, -8465.07, -175.23, -2492.99, -8467.61, -175.23, -2492.94],
        [-8467.61, -175.23, -2492.94, -8465.07, -175.23, -2492.99, -8467.66, -174.41, -2495.42],
        [-8465.07, -175.23, -2492.99, -8464.86, -174.5, -2495.2, -8467.66, -174.41, -2495.42],
        [-8467.66, -174.41, -2495.42, -8464.86, -174.5, -2495.2, -8467.68, -174.06, -2496.5],
        [-8464.86, -174.5, -2495.2, -8462.6, -174.06, -2496.6, -8467.68, -174.06, -2496.5],
        [-8467.68, -174.06, -2496.5, -8462.6, -174.06, -2496.6, -8467.7, -174.41, -2497.36],
        [-8467.7, -174.41, -2497.36, -8462.6, -174.06, -2496.6, -8467.72, -174.7, -2498.04],
        [-8467.73, -175.01, -2498.78, -8467.72, -174.7, -2498.04, -8461.89, -175.01, -2498.9],
        [-8467.72, -174.7, -2498.04, -8462.6, -174.06, -2496.6, -8461.89, -175.01, -2498.9],
        [-8461.89, -175.01, -2498.9, -8462.6, -174.06, -2496.6, -8461.85, -174.06, -2496.61],
        [-8462.6, -174.06, -2496.6, -8462.57, -174.5, -2495.25, -8461.85, -174.06, -2496.61],
        [-8461.85, -174.06, -2496.61, -8462.57, -174.5, -2495.25, -8461.82, -174.5, -2495.26]
      ]
    }],
    steps: [
      [-8467.68, -174.06, -2496.5, -8467.7, -174.41, -2497.36, -8467.66, -174.41, -2495.42],
      [-8462.57, -174.5, -2495.25, -8462.6, -174.98, -2496.76, -8462.6, -174.06, -2496.6],
      [-8462.6, -174.06, -2496.6, -8462.6, -174.98, -2496.76, -8462.63, -174.7, -2498.14],
      [-8462.6, -174.98, -2496.76, -8462.63, -175.4, -2498.09, -8462.63, -174.7, -2498.14],
      [-8467.7, -174.41, -2497.36, -8467.71, -174.7, -2498.04, -8467.71, -174.41, -2498.04],
      [-8467.66, -174.41, -2495.42, -8467.61, -174.41, -2492.94, -8467.61, -175.23, -2492.94]
    ],
    outline: [[-8464.82, -2493], [-8468.36, -2492.93], [-8468.35, -2492.41], [-8480.03, -2492.18], [-8480.16, -2498.69], [-8468.48, -2498.92], [-8468.47, -2498.02], [-8462.63, -2498.14]],
    balconies: [
      { on: [[-8480.03, -2492.18], [-8468.35, -2492.41]], s0: 0.5, s1: 11, floors: [-180.2, -177.55], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8468.48, -2498.92], [-8480.16, -2498.69]], s: 5.84, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8475.21, -2496.74, -171.14]]
  },
  {
    // A long low building east of the Blockhaus on the Sapünerstrasse (in no line of the Swiss building register; ridge
    // -173.1; batch 4 of 11/1698/1035, 102 m²). No photograph shows it (Mapillary has no views here, and no web image
    // search could be run this round): a concrete foot under larch boards and wide doors are guessed after the sheds of
    // today round Langwies.
    id: 'w298838931', name: 'the long shed east of the Blockhaus',
    exclude: [{ x: -8455.1, z: -2495.5, r: 3 }],
    floor: -181.5, storey: 3.3, base: -182.55, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -178.2, colour: C.larch },
    winUpTo: -178.2,
    parts: [
      { ring: [[-8462.63, -2498.09], [-8445.4, -2498.43], [-8445.29, -2492.89], [-8464.81, -2492.5], [-8464.82, -2493]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8462.6, -173.59, -2496.76, -8445.35, -173.11, -2495.59, -8462.63, -174.01, -2498.09],
        [-8465.17, -174.03, -2498.09, -8462.63, -174.03, -2498.14, -8465.17, -174.09, -2498.29],
        [-8465.17, -174.09, -2498.29, -8462.63, -174.03, -2498.14, -8445.16, -174.09, -2498.69],
        [-8462.63, -174.03, -2498.14, -8462.63, -174.01, -2498.09, -8445.16, -174.09, -2498.69],
        [-8462.63, -174.01, -2498.09, -8445.35, -173.11, -2495.59, -8445.16, -174.09, -2498.69],
        [-8445.16, -174.09, -2498.69, -8445.35, -173.11, -2495.59, -8445.1, -173.11, -2495.6],
        [-8445.1, -173.11, -2495.6, -8445.35, -173.11, -2495.59, -8445.04, -174.09, -2492.64],
        [-8445.35, -173.11, -2495.59, -8461.82, -173.11, -2495.26, -8445.04, -174.09, -2492.64],
        [-8445.04, -174.09, -2492.64, -8461.82, -173.11, -2495.26, -8465.05, -174.09, -2492.24],
        [-8465.07, -173.84, -2492.99, -8465.05, -174.09, -2492.24, -8464.82, -173.84, -2493],
        [-8465.05, -174.09, -2492.24, -8461.82, -173.11, -2495.26, -8464.82, -173.84, -2493],
        [-8461.82, -173.11, -2495.26, -8462.57, -173.11, -2495.25, -8464.82, -173.84, -2493],
        [-8462.57, -173.11, -2495.25, -8464.86, -173.11, -2495.2, -8464.82, -173.84, -2493]
      ]
    }],
    outline: [[-8462.63, -2498.09], [-8445.4, -2498.43], [-8445.29, -2492.89], [-8464.81, -2492.5], [-8464.82, -2493]],
    doors: [
      { on: [[-8445.4, -2498.43], [-8462.63, -2498.09]], s: 4.31, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true },
      { on: [[-8445.4, -2498.43], [-8462.63, -2498.09]], s: 12.93, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // A house of 1986–90 at Sapünerstrasse 7 east of the Blockhaus (two storeys in the Swiss building register; ridge
    // -169.2; batch 0 of 11/1699/1035, 60 m²). No photograph shows it (Mapillary has no views here, and no web image
    // search could be run this round): white render under a top storey of larch boards, dark frames and a timber balcony
    // to the valley are guessed after the houses of today round Langwies.
    id: 'w298838932', name: 'the house at Sapünerstrasse 7',
    exclude: [{ x: -8429.1, z: -2497.5, r: 3 }],
    floor: -179.81, storey: 2.93, base: -180.86, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -173.95, colour: C.freshLarch },
    parts: [
      { ring: [[-8425.8, -2493.75], [-8426.15, -2498.47], [-8424.6, -2498.59], [-8424.8, -2501.23], [-8433.82, -2501.11], [-8433.26, -2493.61]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8429.26, -169.17, -2493.68, -8429.81, -169.17, -2501.16, -8434.19, -170.95, -2492.59],
        [-8434.19, -170.95, -2492.59, -8429.81, -169.17, -2501.16, -8434.89, -170.95, -2502.09],
        [-8434.89, -170.95, -2502.09, -8429.81, -169.17, -2501.16, -8429.89, -169.17, -2502.16],
        [-8429.89, -169.17, -2502.16, -8429.81, -169.17, -2501.16, -8423.87, -170.95, -2502.24],
        [-8423.53, -170.95, -2497.66, -8423.87, -170.95, -2502.24, -8425.08, -170.49, -2497.55],
        [-8423.87, -170.95, -2502.24, -8429.81, -169.17, -2501.16, -8425.08, -170.49, -2497.55],
        [-8429.81, -169.17, -2501.16, -8429.26, -169.17, -2493.68, -8425.08, -170.49, -2497.55],
        [-8425.08, -170.49, -2497.55, -8429.26, -169.17, -2493.68, -8424.73, -170.49, -2492.77],
        [-8424.73, -170.49, -2492.77, -8429.26, -169.17, -2493.68, -8429.19, -169.17, -2492.68],
        [-8429.26, -169.17, -2493.68, -8434.19, -170.95, -2492.59, -8429.19, -169.17, -2492.68]
      ]
    }],
    outline: [[-8425.8, -2493.75], [-8426.15, -2498.47], [-8424.6, -2498.59], [-8424.8, -2501.23], [-8433.82, -2501.11], [-8433.26, -2493.61]],
    balconies: [
      { on: [[-8433.82, -2501.11], [-8433.26, -2493.61]], s0: 0.5, s1: 7, floors: [-176.88, -173.95], depth: 1.3, rail: 'timber' },
      { on: [[-8433.26, -2493.61], [-8425.8, -2493.75]], s0: 0.5, s1: 6.75, floors: [-176.88, -173.95], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8433.26, -2493.61], [-8425.8, -2493.75]], s: 3.73, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8430.54, -2498.78, -168.27]]
  },
  {
    // The farmhouse of before 1919 at Am Len 10 by the Lenrüfi (two storeys in the Swiss building register; ridge -27.6;
    // batch 0 of 11/1699/1037, 53 m²). No photograph shows it (Mapillary has no views here, and no web image search could
    // be run this round): a whitewashed ground floor under dark logs, green shutters and a carved balcony to the valley
    // are guessed after the farms, stables and holiday houses of Am Len and Len on the slope above the Sapünerstrasse
    // (whitewashed ground floors under dark logs, larch on the newer houses, dark barns of boards on rubble feet).
    id: 'w326998913', name: 'the farmhouse at Am Len 10',
    exclude: [{ x: -8372.9, z: -2761.6, r: 3 }],
    floor: -38.03, storey: 2.73, base: -39.08, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -35.3, colour: C.logs },
    parts: [
      { ring: [[-8373.92, -2757.95], [-8368.92, -2757.37], [-8368.08, -2764.5], [-8373.73, -2765.16], [-8373.64, -2765.86], [-8373.95, -2765.9], [-8374.2, -2763.74], [-8377.33, -2764.1], [-8377.77, -2760.37], [-8373.69, -2759.89]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-8372.16, -27.58, -2756.74, -8372.05, -27.58, -2757.73, -8375.03, -28.49, -2757.07],
        [-8375.03, -28.49, -2757.07, -8372.05, -27.58, -2757.73, -8374.8, -28.49, -2759.02],
        [-8372.05, -27.58, -2757.73, -8371.21, -27.58, -2764.87, -8374.8, -28.49, -2759.02],
        [-8371.21, -27.58, -2764.87, -8375.2, -28.79, -2763.85, -8374.8, -28.49, -2759.02],
        [-8375.2, -28.79, -2763.85, -8375.63, -28.79, -2760.12, -8374.8, -28.49, -2759.02],
        [-8374.8, -28.49, -2759.02, -8375.63, -28.79, -2760.12, -8375.75, -28.79, -2759.13],
        [-8375.75, -28.79, -2759.13, -8375.63, -28.79, -2760.12, -8378.88, -29.79, -2759.49],
        [-8375.63, -28.79, -2760.12, -8375.2, -28.79, -2763.85, -8378.88, -29.79, -2759.49],
        [-8378.88, -29.79, -2759.49, -8375.2, -28.79, -2763.85, -8378.21, -29.79, -2765.21],
        [-8378.21, -29.79, -2765.21, -8375.2, -28.79, -2763.85, -8375.08, -28.79, -2764.85],
        [-8372.53, -28.06, -2766.74, -8374.83, -28.79, -2767, -8372.61, -28.06, -2766.04],
        [-8374.83, -28.79, -2767, -8375.08, -28.79, -2764.85, -8372.61, -28.06, -2766.04],
        [-8375.08, -28.79, -2764.85, -8375.2, -28.79, -2763.85, -8372.61, -28.06, -2766.04],
        [-8375.2, -28.79, -2763.85, -8371.21, -27.58, -2764.87, -8372.61, -28.06, -2766.04],
        [-8372.61, -28.06, -2766.04, -8371.21, -27.58, -2764.87, -8371.1, -27.58, -2765.86],
        [-8371.1, -27.58, -2765.86, -8371.21, -27.58, -2764.87, -8366.97, -29.79, -2765.38],
        [-8371.21, -27.58, -2764.87, -8372.05, -27.58, -2757.73, -8366.97, -29.79, -2765.38],
        [-8366.97, -29.79, -2765.38, -8372.05, -27.58, -2757.73, -8368.04, -29.79, -2756.25],
        [-8372.05, -27.58, -2757.73, -8372.16, -27.58, -2756.74, -8368.04, -29.79, -2756.25]
      ]
    }],
    outline: [[-8373.92, -2757.95], [-8368.92, -2757.37], [-8368.08, -2764.5], [-8373.73, -2765.16], [-8373.64, -2765.86], [-8373.95, -2765.9], [-8374.2, -2763.74], [-8377.33, -2764.1], [-8377.77, -2760.37], [-8373.69, -2759.89]],
    balconies: [
      { on: [[-8373.92, -2757.95], [-8368.92, -2757.37]], s0: 0.5, s1: 4.5, floors: [-35.3, -32.57], depth: 1.1, rail: 'carved' },
      { on: [[-8377.77, -2760.37], [-8373.69, -2759.89]], s0: 0.5, s1: 3.5, floors: [-35.3, -32.57], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8368.92, -2757.37], [-8368.08, -2764.5]], s: 3.59, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8370.9, -2759.83, -26.68]]
  },
  {
    // The farm's barn of before 1919 at Am Len 10, east of the farmhouse (ridge -28.3; batch 1 of 11/1699/1037, 34 m²). No
    // photograph shows it (Mapillary has no views here, and no web image search could be run this round): dark boards over
    // a rubble foot with a row of small stable windows and a hay door are guessed after the farms, stables and holiday
    // houses of Am Len and Len on the slope above the Sapünerstrasse (whitewashed ground floors under dark logs, larch on
    // the newer houses, dark barns of boards on rubble feet).
    id: 'w326998914', name: 'the barn at Am Len 10',
    exclude: [{ x: -8362.9, z: -2759.8, r: 3 }],
    floor: -38.17, storey: 2.78, base: -39.22, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -35.39, colour: C.barn },
    winUpTo: -35.39,
    parts: [
      { ring: [[-8360.56, -2763.12], [-8366.38, -2762.07], [-8365.36, -2756.43], [-8359.55, -2757.48]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-8358.39, -29.83, -2756.67, -8362.24, -28.28, -2756.99, -8362.07, -28.28, -2756.01],
        [-8362.07, -28.28, -2756.01, -8362.24, -28.28, -2756.99, -8366.17, -29.83, -2755.27],
        [-8362.24, -28.28, -2756.99, -8363.26, -28.28, -2762.63, -8366.17, -29.83, -2755.27],
        [-8366.17, -29.83, -2755.27, -8363.26, -28.28, -2762.63, -8367.54, -29.83, -2762.88],
        [-8367.54, -29.83, -2762.88, -8363.26, -28.28, -2762.63, -8363.44, -28.28, -2763.61],
        [-8363.44, -28.28, -2763.61, -8363.26, -28.28, -2762.63, -8359.76, -29.83, -2764.28],
        [-8363.26, -28.28, -2762.63, -8362.24, -28.28, -2756.99, -8359.76, -29.83, -2764.28],
        [-8362.24, -28.28, -2756.99, -8358.39, -29.83, -2756.67, -8359.76, -29.83, -2764.28]
      ]
    }],
    outline: [[-8360.56, -2763.12], [-8366.38, -2762.07], [-8365.36, -2756.43], [-8359.55, -2757.48]],
    doors: [
      { on: [[-8360.56, -2763.12], [-8366.38, -2762.07]], s: 2.96, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable of 1971–80 at Am Len 2.1 (one storey in the Swiss building register; ridge 29.0; batch 1 of 11/1699/1038,
    // 47 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this round): a
    // concrete foot with a row of stable windows under larch boards and a wide door are guessed after the stables of today
    // round Langwies.
    id: 'w326998904', name: 'the stable at Am Len 2.1',
    exclude: [{ x: -8371.9, z: -2899.4, r: 3 }],
    floor: 19.53, storey: 2.69, base: 18.48, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 22.22, colour: C.larch },
    winUpTo: 22.22,
    parts: [
      { ring: [[-8370.13, -2894.84], [-8367.81, -2902.05], [-8373.77, -2903.97], [-8376.09, -2896.76]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8368.44, 28.16, -2902.25, -8370.79, 29.01, -2903.01, -8370.77, 28.16, -2895.05],
        [-8370.77, 28.16, -2895.05, -8370.79, 29.01, -2903.01, -8373.11, 29.01, -2895.8],
        [-8370.79, 29.01, -2903.01, -8373.13, 28.16, -2903.77, -8373.11, 29.01, -2895.8],
        [-8373.11, 29.01, -2895.8, -8373.13, 28.16, -2903.77, -8375.46, 28.16, -2896.56],
        [-8375.46, 28.16, -2896.56, -8373.13, 28.16, -2903.77, -8374.41, 27.69, -2905.23],
        [-8374.41, 27.69, -2905.23, -8373.13, 28.16, -2903.77, -8372.83, 28.16, -2904.72],
        [-8373.13, 28.16, -2903.77, -8370.79, 29.01, -2903.01, -8372.83, 28.16, -2904.72],
        [-8372.83, 28.16, -2904.72, -8370.79, 29.01, -2903.01, -8370.48, 29.01, -2903.96],
        [-8370.79, 29.01, -2903.01, -8368.44, 28.16, -2902.25, -8370.48, 29.01, -2903.96],
        [-8370.48, 29.01, -2903.96, -8368.44, 28.16, -2902.25, -8368.14, 28.16, -2903.21],
        [-8368.14, 28.16, -2903.21, -8368.44, 28.16, -2902.25, -8366.55, 27.69, -2902.69],
        [-8368.44, 28.16, -2902.25, -8370.77, 28.16, -2895.05, -8366.55, 27.69, -2902.69],
        [-8366.55, 27.69, -2902.69, -8370.77, 28.16, -2895.05, -8369.49, 27.69, -2893.58],
        [-8369.49, 27.69, -2893.58, -8370.77, 28.16, -2895.05, -8371.08, 28.16, -2894.09],
        [-8371.08, 28.16, -2894.09, -8370.77, 28.16, -2895.05, -8373.42, 29.01, -2894.85],
        [-8370.77, 28.16, -2895.05, -8373.11, 29.01, -2895.8, -8373.42, 29.01, -2894.85],
        [-8373.11, 29.01, -2895.8, -8375.46, 28.16, -2896.56, -8373.42, 29.01, -2894.85],
        [-8373.42, 29.01, -2894.85, -8375.46, 28.16, -2896.56, -8375.76, 28.16, -2895.61],
        [-8375.76, 28.16, -2895.61, -8375.46, 28.16, -2896.56, -8377.35, 27.69, -2896.12],
        [-8375.46, 28.16, -2896.56, -8374.41, 27.69, -2905.23, -8377.35, 27.69, -2896.12]
      ]
    }],
    outline: [[-8370.13, -2894.84], [-8367.81, -2902.05], [-8373.77, -2903.97], [-8376.09, -2896.76]],
    doors: [
      { on: [[-8367.81, -2902.05], [-8373.77, -2903.97]], s: 3.13, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // The two holiday houses of 1991–95 at Am Len 6 and Am Len 4 (three and two storeys in the Swiss building register;
    // OpenStreetMap's two halves under one saddle roof, ridge 24.6; batch 0 of 11/1699/1038, 63 m²). No photograph shows
    // it (Mapillary has no views here, and no web image search could be run this round): white render under a top storey
    // of larch boards, dark frames and a timber balcony to the valley are guessed after the farms, stables and holiday
    // houses of Am Len and Len on the slope above the Sapünerstrasse (whitewashed ground floors under dark logs, larch on
    // the newer houses, dark barns of boards on rubble feet).
    id: 'w326998905', name: 'the houses at Am Len 4 and 6',
    exclude: [{ x: -8343, z: -2870.2, r: 3 }],
    floor: 15.03, storey: 2.7, base: 13.98, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    also: ['w1513893013'],
    timber: { from: 20.43, colour: C.freshLarch },
    parts: [
      { ring: [[-8346.39, -2865.25], [-8337.17, -2869.18], [-8339.65, -2875], [-8348.87, -2871.08]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8337.54, 24.57, -2872.6, -8338.46, 24.57, -2872.2, -8335.86, 23.15, -2868.65],
        [-8338.46, 24.57, -2872.2, -8347.68, 24.57, -2868.28, -8335.86, 23.15, -2868.65],
        [-8335.86, 23.15, -2868.65, -8347.68, 24.57, -2868.28, -8346.92, 23.15, -2863.94],
        [-8346.92, 23.15, -2863.94, -8347.68, 24.57, -2868.28, -8348.6, 24.57, -2867.89],
        [-8348.6, 24.57, -2867.89, -8347.68, 24.57, -2868.28, -8350.18, 23.15, -2871.6],
        [-8350.18, 23.15, -2871.6, -8347.68, 24.57, -2868.28, -8339.12, 23.15, -2876.31],
        [-8347.68, 24.57, -2868.28, -8338.46, 24.57, -2872.2, -8339.12, 23.15, -2876.31],
        [-8338.46, 24.57, -2872.2, -8337.54, 24.57, -2872.6, -8339.12, 23.15, -2876.31]
      ]
    }],
    outline: [[-8346.39, -2865.25], [-8337.17, -2869.18], [-8339.65, -2875], [-8348.87, -2871.08]],
    balconies: [
      { on: [[-8346.39, -2865.25], [-8337.17, -2869.18]], s0: 0.5, s1: 9.5, floors: [17.73, 20.43], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8337.17, -2869.18], [-8339.65, -2875]], s: 3.16, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8341.76, -2871.78, 25.47]]
  },
  {
    // The chalet of 1946–60 at Seta 3 high on the Setameder above Len (two storeys in the Swiss building register; ridge
    // 291.2; batch 0 of 11/1700/1042, 55 m²). No photograph shows it (Mapillary has no views here, and no web image search
    // could be run this round): a white rendered ground floor under dark logs, green shutters and a timber balcony to the
    // valley are guessed after the farms, stables and holiday houses of Am Len and Len on the slope above the
    // Sapünerstrasse (whitewashed ground floors under dark logs, larch on the newer houses, dark barns of boards on rubble
    // feet).
    id: 'w1110046156', name: 'the chalet at Seta 3',
    exclude: [{ x: -8173.6, z: -3271.3, r: 3 }],
    floor: 281.6, storey: 2.67, base: 280.55, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 284.27, colour: C.logs },
    parts: [
      { ring: [[-8171.1, -3266.68], [-8169.5, -3274.58], [-8176.16, -3275.93], [-8177.76, -3268.03]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-8174.46, 291.21, -3266.85, -8174.36, 291.21, -3267.34, -8178.35, 289.93, -3267.64],
        [-8178.35, 289.93, -3267.64, -8174.36, 291.21, -3267.34, -8176.55, 289.93, -3276.52],
        [-8174.36, 291.21, -3267.34, -8172.76, 291.21, -3275.24, -8176.55, 289.93, -3276.52],
        [-8176.55, 289.93, -3276.52, -8172.76, 291.21, -3275.24, -8172.66, 291.21, -3275.73],
        [-8172.66, 291.21, -3275.73, -8172.76, 291.21, -3275.24, -8168.91, 289.79, -3274.97],
        [-8168.91, 289.79, -3274.97, -8172.76, 291.21, -3275.24, -8170.71, 289.79, -3266.09],
        [-8172.76, 291.21, -3275.24, -8174.36, 291.21, -3267.34, -8170.71, 289.79, -3266.09],
        [-8174.36, 291.21, -3267.34, -8174.46, 291.21, -3266.85, -8170.71, 289.79, -3266.09]
      ]
    }],
    outline: [[-8171.1, -3266.68], [-8169.5, -3274.58], [-8176.16, -3275.93], [-8177.76, -3268.03]],
    balconies: [
      { on: [[-8177.76, -3268.03], [-8171.1, -3266.68]], s0: 0.5, s1: 6.25, floors: [284.27, 286.94], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8169.5, -3274.58], [-8176.16, -3275.93]], s: 3.4, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8172.95, -3269.78, 292.11]]
  },
  {
    // The farmhouse of before 1919 at Am Len 7 at Len (two storeys in the Swiss building register; ridge 29.0; batch 3 of
    // 11/1701/1038, 40 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): a whitewashed ground floor under dark logs, brown shutters and a carved balcony to the valley are guessed
    // after the farms, stables and holiday houses of Am Len and Len on the slope above the Sapünerstrasse (whitewashed
    // ground floors under dark logs, larch on the newer houses, dark barns of boards on rubble feet).
    id: 'w326998906', name: 'the farmhouse at Am Len 7',
    exclude: [{ x: -8092.1, z: -2846.9, r: 3 }],
    floor: 17.22, storey: 3.3, base: 16.17, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 20.52, colour: C.logs },
    parts: [
      { ring: [[-8088.59, -2849.61], [-8095.31, -2850.12], [-8095.75, -2844.17], [-8089.04, -2843.67]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-8095.54, 29.04, -2846.97, -8088.82, 29.04, -2846.47, -8087.52, 27.15, -2850.54],
        [-8087.52, 27.15, -2850.54, -8088.82, 29.04, -2846.47, -8087.83, 29.04, -2846.39],
        [-8087.83, 29.04, -2846.39, -8088.82, 29.04, -2846.47, -8088.11, 27.15, -2842.6],
        [-8088.82, 29.04, -2846.47, -8095.54, 29.04, -2846.97, -8088.11, 27.15, -2842.6],
        [-8088.11, 27.15, -2842.6, -8095.54, 29.04, -2846.97, -8096.83, 27.15, -2843.25],
        [-8096.83, 27.15, -2843.25, -8095.54, 29.04, -2846.97, -8096.54, 29.04, -2847.04],
        [-8096.54, 29.04, -2847.04, -8095.54, 29.04, -2846.97, -8096.23, 27.15, -2851.19],
        [-8095.54, 29.04, -2846.97, -8087.52, 27.15, -2850.54, -8096.23, 27.15, -2851.19]
      ]
    }],
    outline: [[-8088.59, -2849.61], [-8095.31, -2850.12], [-8095.75, -2844.17], [-8089.04, -2843.67]],
    balconies: [
      { on: [[-8095.75, -2844.17], [-8089.04, -2843.67]], s0: 0.5, s1: 6, floors: [20.52, 23.82], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8095.31, -2850.12], [-8095.75, -2844.17]], s: 2.98, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8090.81, -2847.52, 29.94]]
  },
  {
    // The farm's barn of before 1919 at Am Len 7, south of the farmhouse (ridge 26.3; batch 4 of 11/1701/1038, 52 m²); the
    // survey's lean-to roof on its south side, its lower eaves at the ground (batches 0 and 2 of 11/1701/1038, 51 m², an
    // earth cellar or a woodpile's cover), is taken out, nothing drawn. No photograph shows it (Mapillary has no views
    // here, and no web image search could be run this round): dark boards over a rubble foot with a row of small stable
    // windows and a hay door are guessed after the farms, stables and holiday houses of Am Len and Len on the slope above
    // the Sapünerstrasse (whitewashed ground floors under dark logs, larch on the newer houses, dark barns of boards on
    // rubble feet).
    id: 'w326998907', name: 'the barn at Am Len 7',
    exclude: [{ x: -8094.3, z: -2856.6, r: 3 }, { x: -8092.4, z: -2862.5, r: 3 }],
    floor: 19.22, storey: 2.86, base: 18.17, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 22.08, colour: C.barn },
    winUpTo: 22.08,
    parts: [
      { ring: [[-8091.59, -2852.24], [-8089.53, -2858.49], [-8097.05, -2860.97], [-8099.11, -2854.72]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-8088.26, 25.01, -2859.13, -8090.52, 26.33, -2855.47, -8089.57, 26.33, -2855.16],
        [-8089.57, 26.33, -2855.16, -8090.52, 26.33, -2855.47, -8090.95, 25.01, -2850.98],
        [-8090.52, 26.33, -2855.47, -8098.05, 26.33, -2857.95, -8090.95, 25.01, -2850.98],
        [-8090.95, 25.01, -2850.98, -8098.05, 26.33, -2857.95, -8100.38, 25.01, -2854.09],
        [-8100.38, 25.01, -2854.09, -8098.05, 26.33, -2857.95, -8099, 26.33, -2858.26],
        [-8099, 26.33, -2858.26, -8098.05, 26.33, -2857.95, -8097.92, 25.24, -2861.54],
        [-8098.05, 26.33, -2857.95, -8090.52, 26.33, -2855.47, -8097.92, 25.24, -2861.54],
        [-8090.52, 26.33, -2855.47, -8088.26, 25.01, -2859.13, -8097.92, 25.24, -2861.54],
        [-8097.92, 25.24, -2861.54, -8088.26, 25.01, -2859.13, -8097.69, 25.01, -2862.24]
      ]
    }],
    outline: [[-8091.59, -2852.24], [-8089.53, -2858.49], [-8097.05, -2860.97], [-8099.11, -2854.72]],
    doors: [
      { on: [[-8097.05, -2860.97], [-8099.11, -2854.72]], s: 3.29, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-8089.53, -2858.49], [-8097.05, -2860.97]], s: 3.96, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The farm's stable of before 1919 at Am Len 7, north of the farmhouse (ridge 24.4; batch 1 of 11/1701/1038, 66 m²).
    // No photograph shows it (Mapillary has no views here, and no web image search could be run this round): dark boards
    // over a rubble foot with a row of small stable windows and a hay door are guessed after the farms, stables and
    // holiday houses of Am Len and Len on the slope above the Sapünerstrasse (whitewashed ground floors under dark logs,
    // larch on the newer houses, dark barns of boards on rubble feet).
    id: 'w326998908', name: 'the stable at Am Len 7',
    exclude: [{ x: -8092.1, z: -2840.1, r: 3 }],
    floor: 14.88, storey: 2.67, base: 13.83, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 17.55, colour: C.barn },
    winUpTo: 17.55,
    parts: [
      { ring: [[-8095.71, -2844.8], [-8095.82, -2843.35], [-8095.24, -2834.82], [-8088.35, -2835.29], [-8088.98, -2844.43]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-8096.17, 22.91, -2833.76, -8091.84, 24.43, -2835.05, -8096.82, 22.91, -2843.36],
        [-8095.63, 23.37, -2845.8, -8096.64, 23.03, -2845.73, -8095.71, 23.32, -2844.79],
        [-8095.71, 23.32, -2844.79, -8096.64, 23.03, -2845.73, -8095.75, 23.29, -2844.17],
        [-8096.64, 23.03, -2845.73, -8096.82, 22.91, -2843.36, -8095.75, 23.29, -2844.17],
        [-8095.75, 23.29, -2844.17, -8096.82, 22.91, -2843.36, -8092.45, 24.43, -2843.92],
        [-8096.82, 22.91, -2843.36, -8091.84, 24.43, -2835.05, -8092.45, 24.43, -2843.92],
        [-8092.45, 24.43, -2843.92, -8091.84, 24.43, -2835.05, -8089.04, 23.35, -2843.67],
        [-8088.84, 23.24, -2846.27, -8088.98, 23.32, -2844.43, -8088.1, 23, -2846.32],
        [-8088.98, 23.32, -2844.43, -8089.04, 23.35, -2843.67, -8088.1, 23, -2846.32],
        [-8088.1, 23, -2846.32, -8089.04, 23.35, -2843.67, -8087.29, 23, -2834.36],
        [-8089.04, 23.35, -2843.67, -8091.84, 24.43, -2835.05, -8087.29, 23, -2834.36],
        [-8087.29, 23, -2834.36, -8091.84, 24.43, -2835.05, -8091.78, 24.43, -2834.06],
        [-8091.84, 24.43, -2835.05, -8096.17, 22.91, -2833.76, -8091.78, 24.43, -2834.06]
      ]
    }],
    outline: [[-8095.71, -2844.8], [-8095.82, -2843.35], [-8095.24, -2834.82], [-8088.35, -2835.29], [-8088.98, -2844.43]],
    doors: [
      { on: [[-8095.82, -2843.35], [-8095.24, -2834.82]], s: 4.27, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-8088.35, -2835.29], [-8088.98, -2844.43]], s: 4.58, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The two farmhouses of before 1919 at Sapünerstrasse 25 and 23 at the Egga in Sapün (two storeys each in the Swiss
    // building register; OpenStreetMap's two buildings under the survey's one roof, ridge 112.7; batch 2 of 11/1708/1033,
    // 184 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this round):
    // whitewashed ground floors under dark logs, green shutters and carved balconies to the valley are guessed after the
    // farms of the Egga in Sapün on the Sapünerstrasse (whitewashed stone ground floors under dark logs, small windows
    // with shutters, dark barns of boards on rubble feet, roofs of grey slabs).
    id: 'w1513425117', name: 'the farmhouses at Sapünerstrasse 23 and 25',
    exclude: [{ x: -6826.7, z: -2395.7, r: 3 }],
    floor: 100.35, storey: 2.9, base: 99.3, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w298838213'],
    timber: { from: 103.25, colour: C.logs },
    parts: [
      { ring: [[-6820.89, -2391.38], [-6817.24, -2396.75], [-6829.46, -2405.06], [-6832.9, -2400], [-6832.01, -2399.39], [-6836.22, -2393.19], [-6826, -2386.24], [-6821.99, -2392.13]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6831.3, 112.74, -2389.23, -6831.02, 112.74, -2389.65, -6836.92, 109.68, -2393.05],
        [-6836.92, 109.68, -2393.05, -6831.02, 112.74, -2389.65, -6832.7, 109.68, -2399.25],
        [-6831.02, 112.74, -2389.65, -6823.35, 112.74, -2400.91, -6832.7, 109.68, -2399.25],
        [-6833.6, 109.19, -2399.87, -6832.7, 109.68, -2399.25, -6829.59, 109.19, -2405.76],
        [-6832.7, 109.68, -2399.25, -6823.35, 112.74, -2400.91, -6829.59, 109.19, -2405.76],
        [-6829.59, 109.19, -2405.76, -6823.35, 112.74, -2400.91, -6823.07, 112.74, -2401.33],
        [-6823.07, 112.74, -2401.33, -6823.35, 112.74, -2400.91, -6816.54, 109.19, -2396.88],
        [-6820.76, 109.19, -2390.68, -6816.54, 109.19, -2396.88, -6821.86, 109.79, -2391.43],
        [-6816.54, 109.19, -2396.88, -6823.35, 112.74, -2400.91, -6821.86, 109.79, -2391.43],
        [-6823.35, 112.74, -2400.91, -6831.02, 112.74, -2389.65, -6821.86, 109.79, -2391.43],
        [-6821.86, 109.79, -2391.43, -6831.02, 112.74, -2389.65, -6825.87, 109.79, -2385.54],
        [-6831.02, 112.74, -2389.65, -6831.3, 112.74, -2389.23, -6825.87, 109.79, -2385.54]
      ]
    }],
    outline: [[-6820.89, -2391.38], [-6817.24, -2396.75], [-6829.46, -2405.06], [-6832.9, -2400], [-6832.01, -2399.39], [-6836.22, -2393.19], [-6826, -2386.24], [-6821.99, -2392.13]],
    balconies: [
      { on: [[-6836.22, -2393.19], [-6826, -2386.24]], s0: 0.5, s1: 11.75, floors: [103.25, 106.15], depth: 1.1, rail: 'carved' },
      { on: [[-6836.22, -2393.19], [-6826, -2386.24]], s0: 3.75, s1: 9, floors: [109.05], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-6820.89, -2391.38], [-6817.24, -2396.75]], s: 3.25, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-6827.68, -2392.96, 113.64]]
  },
  {
    // The farm's long barn of before 1919 at Sapünerstrasse 23 (ridge 114.4; batch 4 of 11/1708/1033, 103 m²). No
    // photograph shows it (Mapillary has no views here, and no web image search could be run this round): dark boards over
    // a whitewashed rubble foot with a row of small stable windows and a hay door are guessed after the farms of the Egga
    // in Sapün on the Sapünerstrasse (whitewashed stone ground floors under dark logs, small windows with shutters, dark
    // barns of boards on rubble feet, roofs of grey slabs).
    id: 'w298838222', name: 'the barn at Sapünerstrasse 23',
    exclude: [{ x: -6823.5, z: -2410.8, r: 3 }],
    floor: 103.67, storey: 2.65, base: 102.62, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 106.32, colour: C.barn },
    winUpTo: 106.32,
    parts: [
      { ring: [[-6815.59, -2410.25], [-6827.63, -2417.56], [-6831.44, -2411.3], [-6819.39, -2403.98]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6825.37, 114.4, -2407.61, -6821.57, 114.4, -2413.88, -6827.97, 111.21, -2418.94],
        [-6827.97, 111.21, -2418.94, -6821.57, 114.4, -2413.88, -6821.05, 114.4, -2414.73],
        [-6821.05, 114.4, -2414.73, -6821.57, 114.4, -2413.88, -6814.22, 111.32, -2410.58],
        [-6821.57, 114.4, -2413.88, -6825.37, 114.4, -2407.61, -6814.22, 111.32, -2410.58],
        [-6814.22, 111.32, -2410.58, -6825.37, 114.4, -2407.61, -6819.06, 111.32, -2402.61],
        [-6819.06, 111.32, -2402.61, -6825.37, 114.4, -2407.61, -6825.89, 114.4, -2406.76],
        [-6825.89, 114.4, -2406.76, -6825.37, 114.4, -2407.61, -6832.81, 111.21, -2410.96],
        [-6825.37, 114.4, -2407.61, -6827.97, 111.21, -2418.94, -6832.81, 111.21, -2410.96]
      ]
    }],
    outline: [[-6815.59, -2410.25], [-6827.63, -2417.56], [-6831.44, -2411.3], [-6819.39, -2403.98]],
    doors: [
      { on: [[-6815.59, -2410.25], [-6827.63, -2417.56]], s: 7.04, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-6831.44, -2411.3], [-6819.39, -2403.98]], s: 7.05, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The farm's stable of before 1919 at Sapünerstrasse 25, south-east of the barn (ridge 115.7; batch 0 of 11/1708/1033,
    // 43 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this round): dark
    // boards over a rubble foot with a row of small stable windows and a hay door are guessed after the farms of the Egga
    // in Sapün on the Sapünerstrasse (whitewashed stone ground floors under dark logs, small windows with shutters, dark
    // barns of boards on rubble feet, roofs of grey slabs).
    id: 'w298838221', name: 'the stable at Sapünerstrasse 25',
    exclude: [{ x: -6810, z: -2414.5, r: 3 }],
    floor: 107.34, storey: 3.3, base: 106.29, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 110.64, colour: C.barn },
    winUpTo: 110.64,
    parts: [
      { ring: [[-6808.77, -2410.08], [-6805.48, -2415.93], [-6811.35, -2418.94], [-6814.52, -2413.32]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6811.93, 115.71, -2411.86, -6808.71, 115.71, -2417.58, -6811.75, 114.53, -2420.27],
        [-6811.75, 114.53, -2420.27, -6808.71, 115.71, -2417.58, -6808.22, 115.71, -2418.46],
        [-6808.22, 115.71, -2418.46, -6808.71, 115.71, -2417.58, -6804.1, 114.17, -2416.34],
        [-6804.1, 114.17, -2416.34, -6808.71, 115.71, -2417.58, -6808.39, 114.17, -2408.72],
        [-6808.71, 115.71, -2417.58, -6811.93, 115.71, -2411.86, -6808.39, 114.17, -2408.72],
        [-6808.39, 114.17, -2408.72, -6811.93, 115.71, -2411.86, -6812.42, 115.71, -2410.99],
        [-6812.42, 115.71, -2410.99, -6811.93, 115.71, -2411.86, -6815.88, 114.53, -2412.94],
        [-6811.93, 115.71, -2411.86, -6811.75, 114.53, -2420.27, -6815.88, 114.53, -2412.94]
      ]
    }],
    outline: [[-6808.77, -2410.08], [-6805.48, -2415.93], [-6811.35, -2418.94], [-6814.52, -2413.32]],
    doors: [
      { on: [[-6805.48, -2415.93], [-6811.35, -2418.94]], s: 3.3, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-6808.77, -2410.08], [-6805.48, -2415.93]], s: 3.36, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn on the meadows of the Egga above the Sapünerstrasse (in no line of the Swiss building register; ridge 145.1;
    // batch 1 of 11/1708/1034, 36 m²). No photograph shows it (Mapillary has no views here, and no web image search could
    // be run this round): dark boards over a rubble foot with a row of small stable windows and a hay door are guessed
    // after the farms of the Egga in Sapün on the Sapünerstrasse (whitewashed stone ground floors under dark logs, small
    // windows with shutters, dark barns of boards on rubble feet, roofs of grey slabs).
    id: 'w298838211', name: 'the barn on the Egga',
    exclude: [{ x: -6783.5, z: -2485.9, r: 3 }],
    floor: 135.87, storey: 2.65, base: 134.82, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 138.52, colour: C.barn },
    winUpTo: 138.52,
    parts: [
      { ring: [[-6782.09, -2481.84], [-6779.54, -2487.22], [-6785.01, -2489.81], [-6787.56, -2484.44]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6785.49, 143.59, -2491.15, -6782.01, 145.13, -2488.39, -6781.58, 145.13, -2489.29],
        [-6781.58, 145.13, -2489.29, -6782.01, 145.13, -2488.39, -6778.21, 143.48, -2487.69],
        [-6782.01, 145.13, -2488.39, -6784.56, 145.13, -2483.01, -6778.21, 143.48, -2487.69],
        [-6778.21, 143.48, -2487.69, -6784.56, 145.13, -2483.01, -6781.61, 143.48, -2480.51],
        [-6781.61, 143.48, -2480.51, -6784.56, 145.13, -2483.01, -6784.99, 145.13, -2482.11],
        [-6784.99, 145.13, -2482.11, -6784.56, 145.13, -2483.01, -6788.9, 143.59, -2483.96],
        [-6784.56, 145.13, -2483.01, -6782.01, 145.13, -2488.39, -6788.9, 143.59, -2483.96],
        [-6782.01, 145.13, -2488.39, -6785.49, 143.59, -2491.15, -6788.9, 143.59, -2483.96]
      ]
    }],
    outline: [[-6782.09, -2481.84], [-6779.54, -2487.22], [-6785.01, -2489.81], [-6787.56, -2484.44]],
    doors: [
      { on: [[-6787.56, -2484.44], [-6782.09, -2481.84]], s: 3.03, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A shed south of the barn on the Egga (batch 0 of 11/1708/1034, 41 m², its roof at about 144.6, 3 to 5 m over the
    // slope), in no list and without an OpenStreetMap building, which stood as a blank box beside the barn. No photograph
    // shows it (Mapillary has no views here, and no web image search could be run this round): dark boards over a rubble
    // foot and a wide door are guessed after the farms of the Egga in Sapün on the Sapünerstrasse (whitewashed stone
    // ground floors under dark logs, small windows with shutters, dark barns of boards on rubble feet, roofs of grey
    // slabs).
    id: null, name: 'the shed below the barn on the Egga (OpenStreetMap lacks it)',
    exclude: [{ x: -6780.9, z: -2494.5, r: 3 }],
    floor: 139.47, storey: 2.65, base: 138.42, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 142.12, colour: C.barn },
    winUpTo: 142.12,
    parts: [
      { ring: [[-6776.98, -2496.63], [-6778.99, -2490.39], [-6784.89, -2492.29], [-6782.88, -2498.53]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6778.99, 144.36, -2490.39, -6776.98, 144.36, -2496.63, -6784.89, 144.84, -2492.29],
        [-6784.89, 144.84, -2492.29, -6776.98, 144.36, -2496.63, -6782.88, 144.84, -2498.53]
      ]
    }],
    outline: [[-6776.98, -2496.63], [-6778.99, -2490.39], [-6784.89, -2492.29], [-6782.88, -2498.53]],
    doors: [
      { on: [[-6782.88, -2498.53], [-6784.89, -2492.29]], s: 3.28, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // The long alp stable of before 1919 at Firstweg 24.2 on the First (one storey in the Swiss building register; ridge
    // 371.3; batch 1 of 11/1709/1037, 268 m², its roof of a gentle pitch). No photograph shows it (Mapillary has no views
    // here, and no web image search could be run this round): dark boards over a rubble foot with a row of small stable
    // windows and a wide door are guessed after the alp buildings on the First above Sapün (silver-grey logs and dark
    // boards on rubble feet, small windows, roofs of grey slabs).
    id: 'w326951058', name: 'the alp stable on the First',
    exclude: [{ x: -6757.9, z: -2838.6, r: 3 }],
    floor: 364.55, storey: 2.65, base: 363.5, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 367.2, colour: C.barn },
    winUpTo: 367.2,
    parts: [
      { ring: [[-6769.55, -2844.51], [-6769.82, -2833.16], [-6746.23, -2832.59], [-6745.96, -2843.94]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6769.69, 371.29, -2838.85, -6769.44, 371.29, -2838.84, -6769.55, 370.16, -2844.51],
        [-6769.44, 371.29, -2838.84, -6746.34, 371.3, -2838.28, -6769.55, 370.16, -2844.51],
        [-6769.55, 370.16, -2844.51, -6746.34, 371.3, -2838.28, -6745.96, 370.16, -2843.94],
        [-6745.96, 370.16, -2843.94, -6746.34, 371.3, -2838.28, -6746.09, 371.3, -2838.28],
        [-6746.09, 371.3, -2838.28, -6746.34, 371.3, -2838.28, -6746.23, 370.16, -2832.59],
        [-6746.34, 371.3, -2838.28, -6769.44, 371.29, -2838.84, -6746.23, 370.16, -2832.59],
        [-6746.23, 370.16, -2832.59, -6769.44, 371.29, -2838.84, -6769.82, 370.16, -2833.16],
        [-6769.44, 371.29, -2838.84, -6769.69, 371.29, -2838.85, -6769.82, 370.16, -2833.16]
      ]
    }],
    outline: [[-6769.55, -2844.51], [-6769.82, -2833.16], [-6746.23, -2832.59], [-6745.96, -2843.94]],
    doors: [
      { on: [[-6745.96, -2843.94], [-6769.55, -2844.51]], s: 11.8, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // The herdsman's hut (Hirtenhütte) of 1996–2000 at Firstweg 24 on the First (one storey in the Swiss building
    // register; ridge 372.8; batch 2 of 11/1709/1037, 38 m²). No photograph shows it (Mapillary has no views here, and no
    // web image search could be run this round): a rubble ground floor under larch boards, small windows and a roof of
    // grey slabs are guessed after the alp buildings on the First above Sapün (silver-grey logs and dark boards on rubble
    // feet, small windows, roofs of grey slabs), its boards fresher.
    id: 'w326951059', name: 'the Hirtenhütte on the First',
    exclude: [{ x: -6743.8, z: -2848, r: 3 }],
    floor: 364.29, storey: 3.29, base: 363.24, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 367.58, colour: C.larch },
    winUpTo: 367.58,
    parts: [
      { ring: [[-6740.51, -2844.59], [-6739.27, -2849.11], [-6747.07, -2851.24], [-6748.3, -2846.71]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6744.49, 372.84, -2845.68, -6743.26, 372.84, -2850.2, -6747.77, 370.84, -2852.46],
        [-6747.77, 370.84, -2852.46, -6743.26, 372.84, -2850.2, -6743, 372.84, -2851.16],
        [-6743, 372.84, -2851.16, -6743.26, 372.84, -2850.2, -6738.05, 370.85, -2849.82],
        [-6743.26, 372.84, -2850.2, -6744.49, 372.84, -2845.68, -6738.05, 370.85, -2849.82],
        [-6738.05, 370.85, -2849.82, -6744.49, 372.84, -2845.68, -6739.8, 370.84, -2843.36],
        [-6739.8, 370.84, -2843.36, -6744.49, 372.84, -2845.68, -6744.75, 372.84, -2844.71],
        [-6744.75, 372.84, -2844.71, -6744.49, 372.84, -2845.68, -6749.53, 370.84, -2846.01],
        [-6744.49, 372.84, -2845.68, -6747.77, 370.84, -2852.46, -6749.53, 370.84, -2846.01]
      ]
    }],
    outline: [[-6740.51, -2844.59], [-6739.27, -2849.11], [-6747.07, -2851.24], [-6748.3, -2846.71]],
    doors: [
      { on: [[-6739.27, -2849.11], [-6747.07, -2851.24]], s: 4.04, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-6744.48, -2849.14, 373.74]]
  },
  {
    // The old alp hut of before 1919 at Firstweg 24.1 on the First (one storey in the Swiss building register; ridge
    // 375.1; batch 3 of 11/1709/1037, 33 m²). No photograph shows it (Mapillary has no views here, and no web image search
    // could be run this round): silver-grey logs over a rubble foot, small windows and a roof of grey slabs are guessed
    // after the alp buildings on the First above Sapün (silver-grey logs and dark boards on rubble feet, small windows,
    // roofs of grey slabs).
    id: 'w326951061', name: 'the old hut on the First',
    exclude: [{ x: -6710.9, z: -2853.3, r: 3 }],
    floor: 367.7, storey: 2.86, base: 366.65, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 370.56, colour: C.greyLogs },
    winUpTo: 370.56,
    parts: [
      { ring: [[-6712.31, -2849.41], [-6707.19, -2851.7], [-6709.58, -2857.08], [-6714.71, -2854.79]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6709.21, 373.45, -2858.06, -6708.38, 375.06, -2854.38, -6707.7, 375.06, -2854.69],
        [-6707.7, 375.06, -2854.69, -6708.38, 375.06, -2854.38, -6706.2, 373.45, -2851.32],
        [-6708.38, 375.06, -2854.38, -6713.51, 375.06, -2852.09, -6706.2, 373.45, -2851.32],
        [-6706.2, 373.45, -2851.32, -6713.51, 375.06, -2852.09, -6712.69, 373.45, -2848.42],
        [-6712.69, 373.45, -2848.42, -6713.51, 375.06, -2852.09, -6714.19, 375.06, -2851.79],
        [-6714.19, 375.06, -2851.79, -6713.51, 375.06, -2852.09, -6715.7, 373.45, -2855.17],
        [-6713.51, 375.06, -2852.09, -6708.38, 375.06, -2854.38, -6715.7, 373.45, -2855.17],
        [-6708.38, 375.06, -2854.38, -6709.21, 373.45, -2858.06, -6715.7, 373.45, -2855.17]
      ]
    }],
    outline: [[-6712.31, -2849.41], [-6707.19, -2851.7], [-6709.58, -2857.08], [-6714.71, -2854.79]],
    doors: [
      { on: [[-6714.71, -2854.79], [-6712.31, -2849.41]], s: 2.95, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-6710.34, -2854.5, 375.96]]
  },
  {
    // The alp hut of before 1919 at Fondeierstrasse 20 at the Stutz in the Fondei (one storey in the Swiss building
    // register; ridge 203.9; batch 2 of 11/1708/1050, 60 m²). No photograph shows it (Mapillary has no views here, and no
    // web image search could be run this round): silver-grey logs over a whitewashed rubble ground floor, small windows
    // and a roof of grey slabs are guessed after the alp huts, stables and farms of the Fondei at the Stutz and the Wichel
    // (silver-grey or dark logs over whitewashed rubble ground floors, small windows, dark barns of boards on rubble feet,
    // roofs of grey slabs).
    id: 'w327005418', name: 'the hut at Fondeierstrasse 20',
    exclude: [{ x: -6817.5, z: -4184.1, r: 3 }],
    floor: 194.58, storey: 2.65, base: 193.53, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 197.23, colour: C.greyLogs },
    winUpTo: 197.23,
    parts: [
      { ring: [[-6814.26, -4179.65], [-6821.52, -4180.22], [-6820.88, -4188.39], [-6813.61, -4187.81]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6813.34, 202.54, -4178.58, -6817.94, 203.87, -4179.94, -6818.02, 203.87, -4178.94],
        [-6818.02, 203.87, -4178.94, -6817.94, 203.87, -4179.94, -6822.6, 202.38, -4179.3],
        [-6822.6, 202.38, -4179.3, -6817.94, 203.87, -4179.94, -6821.8, 202.38, -4189.46],
        [-6817.94, 203.87, -4179.94, -6817.3, 203.87, -4188.1, -6821.8, 202.38, -4189.46],
        [-6821.8, 202.38, -4189.46, -6817.3, 203.87, -4188.1, -6817.22, 203.87, -4189.1],
        [-6817.22, 203.87, -4189.1, -6817.3, 203.87, -4188.1, -6812.54, 202.54, -4188.73],
        [-6817.3, 203.87, -4188.1, -6817.94, 203.87, -4179.94, -6812.54, 202.54, -4188.73],
        [-6817.94, 203.87, -4179.94, -6813.34, 202.54, -4178.58, -6812.54, 202.54, -4188.73]
      ]
    }],
    outline: [[-6814.26, -4179.65], [-6821.52, -4180.22], [-6820.88, -4188.39], [-6813.61, -4187.81]],
    doors: [
      { on: [[-6820.88, -4188.39], [-6821.52, -4180.22]], s: 4.1, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-6816.84, -4182.43, 204.77]]
  },
  {
    // A stable of before 1919 at Fondeierstrasse 20, south of the hut (one storey in the Swiss building register; ridge
    // 205.0; batch 0 of 11/1708/1050, 30 m²). No photograph shows it (Mapillary has no views here, and no web image search
    // could be run this round): dark boards over a rubble foot with a row of small stable windows and a hay door are
    // guessed after the alp huts, stables and farms of the Fondei at the Stutz and the Wichel (silver-grey or dark logs
    // over whitewashed rubble ground floors, small windows, dark barns of boards on rubble feet, roofs of grey slabs).
    id: 'w1513035559', name: 'the stable at Fondeierstrasse 20',
    exclude: [{ x: -6816, z: -4195, r: 3 }],
    floor: 197.05, storey: 3.18, base: 196, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 200.23, colour: C.barn },
    winUpTo: 200.23,
    parts: [
      { ring: [[-6813.11, -4192.43], [-6813.27, -4197.69], [-6819.02, -4197.51], [-6818.87, -4192.26]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6815.88, 205.01, -4191.35, -6815.91, 205.01, -4192.35, -6819.84, 203.35, -4191.23],
        [-6815.91, 205.01, -4192.35, -6816.06, 205.01, -4197.6, -6819.84, 203.35, -4191.23],
        [-6819.84, 203.35, -4191.23, -6816.06, 205.01, -4197.6, -6820.05, 203.36, -4198.48],
        [-6820.05, 203.36, -4198.48, -6816.06, 205.01, -4197.6, -6816.09, 205.01, -4198.6],
        [-6816.09, 205.01, -4198.6, -6816.06, 205.01, -4197.6, -6812.3, 203.36, -4198.72],
        [-6812.3, 203.36, -4198.72, -6816.06, 205.01, -4197.6, -6812.08, 203.36, -4191.46],
        [-6816.06, 205.01, -4197.6, -6815.91, 205.01, -4192.35, -6812.08, 203.36, -4191.46],
        [-6815.91, 205.01, -4192.35, -6815.88, 205.01, -4191.35, -6812.08, 203.36, -4191.46]
      ]
    }],
    outline: [[-6813.11, -4192.43], [-6813.27, -4197.69], [-6819.02, -4197.51], [-6818.87, -4192.26]],
    doors: [
      { on: [[-6819.02, -4197.51], [-6818.87, -4192.26]], s: 2.63, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of before 1919 at Fondeierstrasse 20, east of the stable (one storey in the Swiss building register; ridge
    // 203.3; batch 1 of 11/1708/1050, 54 m²). No photograph shows it (Mapillary has no views here, and no web image search
    // could be run this round): dark boards over a rubble foot with a row of small stable windows and a hay door are
    // guessed after the alp huts, stables and farms of the Fondei at the Stutz and the Wichel (silver-grey or dark logs
    // over whitewashed rubble ground floors, small windows, dark barns of boards on rubble feet, roofs of grey slabs).
    id: 'w327005417', name: 'the barn at Fondeierstrasse 20',
    exclude: [{ x: -6806.8, z: -4193.3, r: 3 }],
    floor: 196.29, storey: 2.65, base: 195.24, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 198.94, colour: C.barn },
    winUpTo: 198.94,
    parts: [
      { ring: [[-6801.8, -4191.87], [-6806.25, -4198.42], [-6811.89, -4194.59], [-6807.44, -4188.04]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6809.02, 203.25, -4196.54, -6804.58, 203.25, -4189.99, -6800.76, 201.93, -4191.67],
        [-6800.76, 201.93, -4191.67, -6804.58, 203.25, -4189.99, -6804.16, 203.25, -4189.37],
        [-6804.16, 203.25, -4189.37, -6804.58, 203.25, -4189.99, -6807.64, 201.6, -4187],
        [-6804.58, 203.25, -4189.99, -6809.02, 203.25, -4196.54, -6807.64, 201.6, -4187],
        [-6807.64, 201.6, -4187, -6809.02, 203.25, -4196.54, -6812.93, 201.6, -4194.79],
        [-6812.93, 201.6, -4194.79, -6809.02, 203.25, -4196.54, -6809.44, 203.25, -4197.16],
        [-6809.44, 203.25, -4197.16, -6809.02, 203.25, -4196.54, -6806.05, 201.93, -4199.46],
        [-6809.02, 203.25, -4196.54, -6800.76, 201.93, -4191.67, -6806.05, 201.93, -4199.46]
      ]
    }],
    outline: [[-6801.8, -4191.87], [-6806.25, -4198.42], [-6811.89, -4194.59], [-6807.44, -4188.04]],
    doors: [
      { on: [[-6806.25, -4198.42], [-6811.89, -4194.59]], s: 3.41, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-6811.89, -4194.59], [-6807.44, -4188.04]], s: 3.96, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The farmhouse of before 1919 at In der Alpa 6 at the Stutz in the Fondei (two storeys in the Swiss building
    // register; ridge 180.2; batch 0 of 11/1709/1050, 44 m²). No photograph shows it (Mapillary has no views here, and no
    // web image search could be run this round): a whitewashed ground floor under dark logs, brown shutters and a carved
    // balcony to the valley are guessed after the alp huts, stables and farms of the Fondei at the Stutz and the Wichel
    // (silver-grey or dark logs over whitewashed rubble ground floors, small windows, dark barns of boards on rubble feet,
    // roofs of grey slabs).
    id: 'w327005415', name: 'the farmhouse at In der Alpa 6',
    exclude: [{ x: -6746.1, z: -4167.4, r: 3 }],
    floor: 170.03, storey: 2.89, base: 168.98, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 172.92, colour: C.logs },
    parts: [
      { ring: [[-6742.61, -4167.26], [-6741.76, -4169.8], [-6747.9, -4171.85], [-6750.41, -4164.35], [-6745.57, -4162.73], [-6743.82, -4167.63]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6748.24, 180.24, -4162.57, -6747.92, 180.24, -4163.52, -6751.68, 178.75, -4163.72],
        [-6751.68, 178.75, -4163.72, -6747.92, 180.24, -4163.52, -6748.53, 178.75, -4173.12],
        [-6747.92, 180.24, -4163.52, -6745.41, 180.24, -4171.02, -6748.53, 178.75, -4173.12],
        [-6748.53, 178.75, -4173.12, -6745.41, 180.24, -4171.02, -6745.09, 180.24, -4171.97],
        [-6745.09, 180.24, -4171.97, -6745.41, 180.24, -4171.02, -6740.49, 178.75, -4170.43],
        [-6741.97, 178.75, -4166.01, -6740.49, 178.75, -4170.43, -6743.2, 179.14, -4166.39],
        [-6740.49, 178.75, -4170.43, -6745.41, 180.24, -4171.02, -6743.2, 179.14, -4166.39],
        [-6745.41, 180.24, -4171.02, -6747.92, 180.24, -4163.52, -6743.2, 179.14, -4166.39],
        [-6743.2, 179.14, -4166.39, -6747.92, 180.24, -4163.52, -6744.95, 179.17, -4161.47],
        [-6747.92, 180.24, -4163.52, -6748.24, 180.24, -4162.57, -6744.95, 179.17, -4161.47]
      ]
    }],
    outline: [[-6742.61, -4167.26], [-6741.76, -4169.8], [-6747.9, -4171.85], [-6750.41, -4164.35], [-6745.57, -4162.73], [-6743.82, -4167.63]],
    balconies: [
      { on: [[-6745.57, -4162.73], [-6743.82, -4167.63]], s0: 0.5, s1: 4.5, floors: [172.92, 175.81], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-6747.9, -4171.85], [-6750.41, -4164.35]], s: 3.95, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-6746.28, -4165.57, 181.14]]
  },
  {
    // The farmhouse of before 1919 at In der Alpa 4 at the Wichel in the Fondei (two storeys in the Swiss building
    // register; ridge 201.8; batch 0 of 11/1709/1051, 56 m²). No photograph shows it (Mapillary has no views here, and no
    // web image search could be run this round): a whitewashed ground floor under dark logs, green shutters and a carved
    // balcony to the valley are guessed after the alp huts, stables and farms of the Fondei at the Stutz and the Wichel
    // (silver-grey or dark logs over whitewashed rubble ground floors, small windows, dark barns of boards on rubble feet,
    // roofs of grey slabs).
    id: 'w327005407', name: 'the farmhouse at In der Alpa 4',
    exclude: [{ x: -6725.1, z: -4283.6, r: 3 }],
    floor: 192.81, storey: 3.02, base: 191.76, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 195.83, colour: C.logs },
    parts: [
      { ring: [[-6725.99, -4289.44], [-6729.66, -4284.36], [-6727.46, -4282.78], [-6729.54, -4279.9], [-6726.33, -4277.58], [-6720.59, -4285.54]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6721.73, 201.79, -4282.25, -6722.54, 201.79, -4282.83, -6726.1, 198.8, -4276.18],
        [-6730.93, 198.8, -4279.67, -6726.1, 198.8, -4276.18, -6728.86, 200.22, -4282.55],
        [-6726.1, 198.8, -4276.18, -6722.54, 201.79, -4282.83, -6728.86, 200.22, -4282.55],
        [-6722.54, 201.79, -4282.83, -6727.94, 201.79, -4286.73, -6728.86, 200.22, -4282.55],
        [-6728.86, 200.22, -4282.55, -6727.94, 201.79, -4286.73, -6731.05, 200.22, -4284.14],
        [-6731.05, 200.22, -4284.14, -6727.94, 201.79, -4286.73, -6728.76, 201.79, -4287.32],
        [-6728.76, 201.79, -4287.32, -6727.94, 201.79, -4286.73, -6726.22, 199.96, -4290.84],
        [-6726.22, 199.96, -4290.84, -6727.94, 201.79, -4286.73, -6719.19, 199.96, -4285.77],
        [-6727.94, 201.79, -4286.73, -6722.54, 201.79, -4282.83, -6719.19, 199.96, -4285.77],
        [-6722.54, 201.79, -4282.83, -6721.73, 201.79, -4282.25, -6719.19, 199.96, -4285.77]
      ]
    }],
    outline: [[-6725.99, -4289.44], [-6729.66, -4284.36], [-6727.46, -4282.78], [-6729.54, -4279.9], [-6726.33, -4277.58], [-6720.59, -4285.54]],
    balconies: [
      { on: [[-6726.33, -4277.58], [-6720.59, -4285.54]], s0: 0.5, s1: 9.25, floors: [195.83], depth: 1.1, rail: 'carved' },
      { on: [[-6726.33, -4277.58], [-6720.59, -4285.54]], s0: 5.5, s1: 7.5, floors: [198.85], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-6727.46, -4282.78], [-6729.54, -4279.9]], s: 1.78, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-6723.66, -4284.75, 202.69]]
  },
  {
    // The farm's barn of before 1919 at In der Alpa 4, south of the farmhouse (ridge 202.5; batch 3 of 11/1709/1051, 66
    // m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this round): dark
    // boards over a rubble foot with a row of small stable windows and a hay door are guessed after the alp huts, stables
    // and farms of the Fondei at the Stutz and the Wichel (silver-grey or dark logs over whitewashed rubble ground floors,
    // small windows, dark barns of boards on rubble feet, roofs of grey slabs).
    id: 'w327005406', name: 'the barn at In der Alpa 4',
    exclude: [{ x: -6722.5, z: -4293.3, r: 3 }],
    floor: 192.87, storey: 2.65, base: 191.82, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 195.52, colour: C.barn },
    winUpTo: 195.52,
    parts: [
      { ring: [[-6716.32, -4291.81], [-6724.25, -4299.03], [-6728.66, -4294.2], [-6724.63, -4290.53], [-6724.08, -4291.14], [-6720.18, -4287.58]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6726.16, 202.51, -4296.94, -6718.23, 202.51, -4289.71, -6714.91, 201.02, -4291.87],
        [-6714.91, 201.02, -4291.87, -6718.23, 202.51, -4289.71, -6717.49, 202.51, -4289.04],
        [-6717.49, 202.51, -4289.04, -6718.23, 202.51, -4289.71, -6720.11, 201, -4286.16],
        [-6720.11, 201, -4286.16, -6718.23, 202.51, -4289.71, -6724.02, 201.01, -4289.72],
        [-6718.23, 202.51, -4289.71, -6726.16, 202.51, -4296.94, -6724.02, 201.01, -4289.72],
        [-6724.57, 200.69, -4289.12, -6724.02, 201.01, -4289.72, -6730.07, 200.69, -4294.13],
        [-6724.02, 201.01, -4289.72, -6726.16, 202.51, -4296.94, -6730.07, 200.69, -4294.13],
        [-6730.07, 200.69, -4294.13, -6726.16, 202.51, -4296.94, -6726.9, 202.51, -4297.61],
        [-6726.9, 202.51, -4297.61, -6726.16, 202.51, -4296.94, -6724.32, 201.02, -4300.44],
        [-6726.16, 202.51, -4296.94, -6714.91, 201.02, -4291.87, -6724.32, 201.02, -4300.44]
      ]
    }],
    outline: [[-6716.32, -4291.81], [-6724.25, -4299.03], [-6728.66, -4294.2], [-6724.63, -4290.53], [-6724.08, -4291.14], [-6720.18, -4287.58]],
    doors: [
      { on: [[-6724.25, -4299.03], [-6728.66, -4294.2]], s: 3.27, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-6716.32, -4291.81], [-6724.25, -4299.03]], s: 5.36, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn on the meadows of the Wichel in the Fondei (in no line of the Swiss building register; ridge 232.1; batch 0
    // of 11/1708/1051, 48 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run
    // this round): dark boards over a rubble foot with a row of small stable windows and a hay door are guessed after the
    // alp huts, stables and farms of the Fondei at the Stutz and the Wichel (silver-grey or dark logs over whitewashed
    // rubble ground floors, small windows, dark barns of boards on rubble feet, roofs of grey slabs).
    id: 'w327005419', name: 'the barn at the Wichel',
    exclude: [{ x: -6838.3, z: -4303.9, r: 3 }],
    floor: 222.39, storey: 2.65, base: 221.34, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 225.04, colour: C.barn },
    winUpTo: 225.04,
    parts: [
      { ring: [[-6834.15, -4301.25], [-6835.66, -4308.01], [-6842.49, -4306.48], [-6840.97, -4299.72]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6839.31, 232.07, -4308.21, -6839.09, 232.07, -4307.24, -6834.9, 230.08, -4309.2],
        [-6834.9, 230.08, -4309.2, -6839.09, 232.07, -4307.24, -6832.95, 230.08, -4300.49],
        [-6839.09, 232.07, -4307.24, -6837.58, 232.07, -4300.47, -6832.95, 230.08, -4300.49],
        [-6832.95, 230.08, -4300.49, -6837.58, 232.07, -4300.47, -6837.36, 232.07, -4299.5],
        [-6837.36, 232.07, -4299.5, -6837.58, 232.07, -4300.47, -6841.73, 230.33, -4298.52],
        [-6837.58, 232.07, -4300.47, -6839.09, 232.07, -4307.24, -6841.73, 230.33, -4298.52],
        [-6841.73, 230.33, -4298.52, -6839.09, 232.07, -4307.24, -6843.68, 230.33, -4307.23],
        [-6839.09, 232.07, -4307.24, -6839.31, 232.07, -4308.21, -6843.68, 230.33, -4307.23]
      ]
    }],
    outline: [[-6834.15, -4301.25], [-6835.66, -4308.01], [-6842.49, -4306.48], [-6840.97, -4299.72]],
    doors: [
      { on: [[-6834.15, -4301.25], [-6835.66, -4308.01]], s: 3.46, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-6835.66, -4308.01], [-6842.49, -4306.48]], s: 3.5, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  }
];
lowerHouses('fondeierstrasse', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

/**
 * The buildings the survey has under today's ground (the terrain model runs over them): their batches taken out, their
 * OpenStreetMap footprints given no walls (js/landmarks.js), nothing drawn
 */
export const BURIED = [
  { id: 'w1513978090', name: 'the slab at Oberwis 6 below the stable (qd-b of the round; one storey of 1996–2000 in the register, its top at the ground in the survey: a dung pit or a cellar)', exclude: [{ x: -8873.7, z: -2583.7, r: 3 }] }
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
  schulhausweg: [-8885, -176, -2485, -8855, -172, -2520],
  blockhaus: [-8485, -183, -2462, -8485, -178, -2497],
  egga: [-6795, 107, -2372, -6822, 106, -2405],
  fondei: [-6698, 186, -4262, -6725, 196, -4288]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
