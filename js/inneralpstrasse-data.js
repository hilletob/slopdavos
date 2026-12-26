// The houses of the Inneralp, the Wytiweg and the alps round Davos (js/inneralpstrasse.js), grouped by hamlet or alp: above
// Wiesen the hut on the Alteinweg, the house at Bahnhofstrasse 12 by the station and the huts and the stable of the Alp Nova;
// above Monstein the huts, barns and stables of the Inneralp (Inneralpstrasse 11.1 to 27, with the stable and dairy at 15a);
// the hut on the Nüllischgrat above the Rinerhorn; the alp on the Sältenüebweg above Clavadel; in Clavadel the farms,
// barns, stables, chalets and the garage along the Sertigerstrasse (12.1 to 15.1) and the Wytiweg (1 to 8, the Haus zum
// Hof): the round's buildings (yc-a … yc-zu) by hand in one module, but the valley and top stations of the Rinerhornbahn
// and the valley stations of the Juonli, Juonlimeder and Nüllisch drag lifts, which hold the ropes' ends (js/bergbahnen.js
// LIFT_PORTALS), and the duplicates OpenStreetMap draws of the Alp Nova's huts (each built once). Each its surveyed
// volumes, its roofs and its look. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.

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
    // An alp hut of before 1919 at Alteinweg 2 high above Wiesen (about 2495 m; one storey in the GWR, Swiss building
    // register) under a shallow roof falling to the north (ridge 944.3; batch 0 of 11/1696/957, 60 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): grey weathered logs over a rubble
    // ground floor and a row of small windows are guessed after the alp huts round Davos.
    id: 'w422901543', name: 'the hut on the Alteinweg',
    exclude: [{ x: -8608.8, z: 5900.9, r: 3 }],
    floor: 937.31, storey: 3.3, base: 936.26, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 940.61, colour: C.greyLogs },
    winUpTo: 940.61,
    parts: [
      { ring: [[-8605.81, 5899.74], [-8606.1, 5899.74], [-8606.1, 5899.24], [-8611.2, 5899.26], [-8611.2, 5899.76], [-8611.7, 5899.76], [-8611.71, 5896.54], [-8605.61, 5896.52], [-8605.6, 5900.52], [-8605.81, 5900.52]], roof: 0 },
      { ring: [[-8605.31, 5899.24], [-8612.22, 5899.26], [-8612.2, 5905.43], [-8605.3, 5905.41]], top: 944.28 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-8606.1, 943.4, 5899.74, -8605.81, 943.4, 5899.74, -8606.1, 943.32, 5899.24],
        [-8611.2, 943.4, 5899.76, -8611.2, 943.32, 5899.26, -8611.7, 943.4, 5899.76],
        [-8611.7, 943.4, 5899.76, -8611.2, 943.32, 5899.26, -8611.71, 942.9, 5896.54],
        [-8611.71, 942.9, 5896.54, -8611.2, 943.32, 5899.26, -8605.61, 942.9, 5896.52],
        [-8611.2, 943.32, 5899.26, -8606.1, 943.32, 5899.24, -8605.61, 942.9, 5896.52],
        [-8606.1, 943.32, 5899.24, -8605.81, 943.4, 5899.74, -8605.61, 942.9, 5896.52],
        [-8605.61, 942.9, 5896.52, -8605.81, 943.4, 5899.74, -8605.6, 943.52, 5900.52],
        [-8605.6, 943.52, 5900.52, -8605.81, 943.4, 5899.74, -8605.81, 943.52, 5900.52]
      ]
    }],
    outline: [[-8605.31, 5899.24], [-8605.6, 5899.24], [-8605.61, 5896.52], [-8611.71, 5896.54], [-8611.7, 5899.26], [-8612.22, 5899.26], [-8612.2, 5905.43], [-8605.3, 5905.41]],
    doors: [
      { on: [[-8611.71, 5896.54], [-8611.7, 5899.76]], s: 1.61, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // A house of before 1919 at Bahnhofstrasse 12 by the station of Davos Wiesen (two storeys in the register) under a
    // saddle roof (ridge -351.1; batch 1 of 11/1697/906, 96 m²). No photograph shows it (Mapillary has no views here; no
    // web search for an unnamed building): a whitewashed stone ground floor under dark logs, green shutters and a carved
    // balcony to the valley are guessed after the old houses of Wiesen.
    id: 'w221135862', name: 'the house at Bahnhofstrasse 12',
    exclude: [{ x: -8327, z: 11366.6, r: 3 }],
    floor: -361.15, storey: 2.72, base: -362.2, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -358.43, colour: C.logs },
    parts: [
      { ring: [[-8332.22, 11373.5], [-8318.63, 11364.6], [-8321.86, 11359.66], [-8335.45, 11368.56]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-8319.46, -351.13, 11361.5, -8320.3, -351.13, 11362.05, -8317.25, -353.1, 11364.88],
        [-8320.3, -351.13, 11362.05, -8333.89, -351.13, 11370.95, -8317.25, -353.1, 11364.88],
        [-8317.25, -353.1, 11364.88, -8333.89, -351.13, 11370.95, -8332.51, -353.1, 11374.88],
        [-8332.51, -353.1, 11374.88, -8333.89, -351.13, 11370.95, -8334.73, -351.13, 11371.5],
        [-8334.73, -351.13, 11371.5, -8333.89, -351.13, 11370.95, -8336.84, -353.1, 11368.28],
        [-8336.84, -353.1, 11368.28, -8333.89, -351.13, 11370.95, -8321.57, -353.1, 11358.28],
        [-8333.89, -351.13, 11370.95, -8320.3, -351.13, 11362.05, -8321.57, -353.1, 11358.28],
        [-8320.3, -351.13, 11362.05, -8319.46, -351.13, 11361.5, -8321.57, -353.1, 11358.28]
      ]
    }],
    outline: [[-8332.22, 11373.5], [-8318.63, 11364.6], [-8321.86, 11359.66], [-8335.45, 11368.56]],
    balconies: [
      { on: [[-8332.22, 11373.5], [-8318.63, 11364.6]], s0: 0.5, s1: 15.5, floors: [-358.43, -355.71], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8332.22, 11373.5], [-8318.63, 11364.6]], s: 8.12, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8325.3, 11364.25, -350.23]]
  },
  {
    // An alp hut of before 1919 at Alp Nova Weg 6.4 (about 2160 m; ridge 607.7; batch 4 of 11/1699/938, 42 m²), which
    // OpenStreetMap draws twice (w326840541 too). No photograph shows it (Mapillary has no views here; no web search for
    // an unnamed building): grey weathered logs over a rubble foot and a row of small windows are guessed after the huts
    // and stables of the Alp Nova above Wiesen (grey weathered logs and boards on rubble feet, roofs of grey slabs).
    id: 'w1531327361', name: 'the hut at Alp Nova Weg 6.4',
    exclude: [{ x: -8035.2, z: 7922.1, r: 3 }],
    floor: 600.96, storey: 2.65, base: 599.91, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    also: ['w326840541'],
    timber: { from: 603.61, colour: C.greyLogs },
    winUpTo: 603.61,
    parts: [
      { ring: [[-8031.56, 7924.84], [-8033.03, 7918.08], [-8038.95, 7919.37], [-8037.47, 7926.13]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-8035.99, 607.71, 7918.21, -8035.88, 607.71, 7918.7, -8032.65, 605.91, 7917.48],
        [-8032.65, 605.91, 7917.48, -8035.88, 607.71, 7918.7, -8030.96, 605.91, 7925.22],
        [-8035.88, 607.71, 7918.7, -8034.41, 607.71, 7925.46, -8030.96, 605.91, 7925.22],
        [-8030.96, 605.91, 7925.22, -8034.41, 607.71, 7925.46, -8034.3, 607.71, 7925.95],
        [-8034.3, 607.71, 7925.95, -8034.41, 607.71, 7925.46, -8037.86, 605.93, 7926.72],
        [-8037.86, 605.93, 7926.72, -8034.41, 607.71, 7925.46, -8039.54, 605.93, 7918.99],
        [-8034.41, 607.71, 7925.46, -8035.88, 607.71, 7918.7, -8039.54, 605.93, 7918.99],
        [-8035.88, 607.71, 7918.7, -8035.99, 607.71, 7918.21, -8039.54, 605.93, 7918.99]
      ]
    }],
    outline: [[-8031.56, 7924.84], [-8033.03, 7918.08], [-8038.95, 7919.37], [-8037.47, 7926.13]],
    doors: [
      { on: [[-8031.56, 7924.84], [-8033.03, 7918.08]], s: 3.46, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // An alp hut of before 1919 at Alp Nova Weg 6.3 (ridge 607.5; batch 2 of 11/1699/938, 51 m²), which OpenStreetMap
    // draws twice (w1531327360 too). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): grey weathered logs over a rubble foot and a row of small windows are guessed after the huts and stables
    // of the Alp Nova above Wiesen (grey weathered logs and boards on rubble feet, roofs of grey slabs).
    id: 'w326840542', name: 'the hut at Alp Nova Weg 6.3',
    exclude: [{ x: -8024.2, z: 7919.4, r: 3 }],
    floor: 600.65, storey: 3.3, base: 599.6, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    also: ['w1531327360'],
    timber: { from: 603.95, colour: C.greyLogs },
    winUpTo: 603.95,
    parts: [
      { ring: [[-8022.15, 7918.92], [-8022.91, 7915.6], [-8029.48, 7917.1], [-8028.05, 7923.39], [-8019.06, 7921.34], [-8019.74, 7918.37]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-8018.47, 604.96, 7921.72, -8025.07, 607.53, 7922.71, -8024.95, 607.53, 7923.19],
        [-8024.95, 607.53, 7923.19, -8025.07, 607.53, 7922.71, -8028.43, 605.69, 7923.99],
        [-8028.43, 605.69, 7923.99, -8025.07, 607.53, 7922.71, -8030.08, 605.69, 7916.73],
        [-8025.07, 607.53, 7922.71, -8026.5, 607.53, 7916.42, -8030.08, 605.69, 7916.73],
        [-8030.08, 605.69, 7916.73, -8026.5, 607.53, 7916.42, -8026.61, 607.53, 7915.93],
        [-8026.61, 607.53, 7915.93, -8026.5, 607.53, 7916.42, -8022.53, 605.91, 7915],
        [-8022.53, 605.91, 7915, -8026.5, 607.53, 7916.42, -8021.77, 605.91, 7918.32],
        [-8026.5, 607.53, 7916.42, -8025.07, 607.53, 7922.71, -8021.77, 605.91, 7918.32],
        [-8025.07, 607.53, 7922.71, -8018.47, 604.96, 7921.72, -8021.77, 605.91, 7918.32],
        [-8021.77, 605.91, 7918.32, -8018.47, 604.96, 7921.72, -8019.37, 604.96, 7917.77]
      ]
    }],
    outline: [[-8022.15, 7918.92], [-8022.91, 7915.6], [-8029.48, 7917.1], [-8028.05, 7923.39], [-8019.06, 7921.34], [-8019.74, 7918.37]],
    doors: [
      { on: [[-8019.06, 7921.34], [-8019.74, 7918.37]], s: 1.52, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8024.65, 7920.45, 608.43]]
  },
  {
    // The long stable of the Alp Nova at Alp Nova Weg 6 (one storey in the register) with a small annex at its east end
    // (ridge 608.1; batches 3 and 0 of 11/1699/938, 181 m²); OpenStreetMap draws it twice (w1531327364 too) and the annex
    // apart (w1531327363). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // dark boards over a rubble foot, a row of small windows and stable doors are guessed after the huts and stables of
    // the Alp Nova above Wiesen (grey weathered logs and boards on rubble feet, roofs of grey slabs).
    id: 'w326840543', name: 'the stable at Alp Nova Weg 6',
    exclude: [{ x: -8001.7, z: 7914.6, r: 3 }, { x: -7992.7, z: 7910.9, r: 3 }],
    floor: 599.26, storey: 2.99, base: 598.21, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w1531327364', 'w1531327363'],
    timber: { from: 602.25, colour: C.greyLogs },
    winUpTo: 602.25,
    parts: [
      { ring: [[-7992.99, 7917.38], [-8007.46, 7921.78], [-8010.44, 7912], [-7995.97, 7907.6]], roof: 0 },
      { ring: [[-7995.75, 7908.3], [-7992.1, 7907.19], [-7990.11, 7913.75], [-7993.76, 7914.86]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-8009.58, 608.11, 7916.54, -8009.1, 608.11, 7916.4, -8011.06, 605.32, 7911.66],
        [-8011.06, 605.32, 7911.66, -8009.1, 608.11, 7916.4, -7995.63, 605.32, 7906.97],
        [-8009.1, 608.11, 7916.4, -7994.63, 608.11, 7912, -7995.63, 605.32, 7906.97],
        [-7995.63, 605.32, 7906.97, -7994.63, 608.11, 7912, -7994.15, 608.11, 7911.85],
        [-7994.15, 608.11, 7911.85, -7994.63, 608.11, 7912, -7992.37, 605.4, 7917.71],
        [-7992.37, 605.4, 7917.71, -7994.63, 608.11, 7912, -8007.79, 605.4, 7922.41],
        [-7994.63, 608.11, 7912, -8009.1, 608.11, 7916.4, -8007.79, 605.4, 7922.41],
        [-8009.1, 608.11, 7916.4, -8009.58, 608.11, 7916.54, -8007.79, 605.4, 7922.41]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-7995.9, 605.13, 7907.82, -7995.75, 605.13, 7908.3, -7991.77, 604.17, 7906.57],
        [-7995.75, 605.13, 7908.3, -7993.76, 605.13, 7914.86, -7991.77, 604.17, 7906.57],
        [-7991.77, 604.17, 7906.57, -7993.76, 605.13, 7914.86, -7989.48, 604.17, 7914.08],
        [-7993.76, 605.13, 7914.86, -7993.61, 605.13, 7915.34, -7989.48, 604.17, 7914.08]
      ]
    }],
    outline: [[-7995.97, 7907.6], [-8010.44, 7912], [-8007.46, 7921.78], [-7992.99, 7917.38], [-7993.76, 7914.86], [-7990.11, 7913.75], [-7992.1, 7907.19], [-7995.75, 7908.3]],
    doors: [
      { on: [[-7990.11, 7913.75], [-7992.1, 7907.19]], s: 3.43, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-8007.46, 7921.78], [-7992.99, 7917.38]], s: 7.56, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of before 1919 at Inneralpstrasse 11.1 at the foot of the Inneralp (ridge 302.4; batch 1 of 11/1727/907, 60
    // m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a
    // rubble foot and a hay door are guessed after the huts and barns of the Inneralp above Monstein (grey weathered logs
    // and dark boards on rubble feet, small windows, roofs of grey slabs).
    id: 'w314232845', name: 'the barn at Inneralpstrasse 11.1',
    exclude: [{ x: -3200.2, z: 11107, r: 3 }],
    floor: 292.64, storey: 2.65, base: 291.59, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 295.29, colour: C.barn },
    winUpTo: 295.29,
    parts: [
      { ring: [[-3198.3, 11109.82], [-3194.47, 11105.78], [-3196.2, 11103.74], [-3197.49, 11104.96], [-3200.16, 11101.92], [-3203.37, 11103.76], [-3206.02, 11106.16], [-3201.05, 11112.11]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3198.3, 302.39, 11109.81, -3198.3, 302.39, 11109.82, -3193.46, 300.41, 11105.81],
        [-3193.46, 300.41, 11105.81, -3198.3, 302.39, 11109.82, -3197.82, 302.39, 11110.39],
        [-3197.82, 302.39, 11110.39, -3198.3, 302.39, 11109.82, -3201.14, 301.16, 11113.17],
        [-3198.3, 302.39, 11109.82, -3198.3, 302.39, 11109.81, -3201.14, 301.16, 11113.17],
        [-3201.14, 301.16, 11113.17, -3198.3, 302.39, 11109.81, -3207.06, 301.16, 11106.09],
        [-3198.3, 302.39, 11109.81, -3203.37, 302.39, 11103.76, -3207.06, 301.16, 11106.09],
        [-3207.06, 301.16, 11106.09, -3203.37, 302.39, 11103.76, -3203.85, 302.39, 11103.17],
        [-3203.85, 302.39, 11103.17, -3203.37, 302.39, 11103.76, -3200, 301.01, 11100.96],
        [-3200, 301.01, 11100.96, -3203.37, 302.39, 11103.76, -3197.44, 300.98, 11103.88],
        [-3203.37, 302.39, 11103.76, -3198.3, 302.39, 11109.81, -3197.44, 300.98, 11103.88],
        [-3198.3, 302.39, 11109.81, -3193.46, 300.41, 11105.81, -3197.44, 300.98, 11103.88],
        [-3193.46, 300.41, 11105.81, -3196.14, 300.42, 11102.66, -3197.44, 300.98, 11103.88]
      ]
    }],
    outline: [[-3198.3, 11109.82], [-3194.47, 11105.78], [-3196.2, 11103.74], [-3197.49, 11104.96], [-3200.16, 11101.92], [-3203.37, 11103.76], [-3206.02, 11106.16], [-3201.05, 11112.11]],
    doors: [
      { on: [[-3206.02, 11106.16], [-3201.05, 11112.11]], s: 3.88, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of before 1919 at Inneralpstrasse 14.1 (ridge 321.1; batch 2 of 11/1727/904, 58 m²). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a hay door
    // are guessed after the huts and barns of the Inneralp above Monstein (grey weathered logs and dark boards on rubble
    // feet, small windows, roofs of grey slabs).
    id: 'w314231657', name: 'the barn at Inneralpstrasse 14.1',
    exclude: [{ x: -3184.2, z: 11409.8, r: 3 }],
    floor: 314.04, storey: 2.81, base: 312.99, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 316.85, colour: C.barn },
    winUpTo: 316.85,
    parts: [
      { ring: [[-3179.09, 11412.01], [-3183.45, 11404.57], [-3189.38, 11408.04], [-3185.18, 11415.23]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3181.53, 321.13, 11414.43, -3182.03, 321.13, 11413.57, -3185.56, 319.91, 11416.56],
        [-3182.03, 321.13, 11413.57, -3186.32, 321.13, 11406.25, -3185.56, 319.91, 11416.56],
        [-3185.56, 319.91, 11416.56, -3186.32, 321.13, 11406.25, -3190.75, 319.91, 11407.68],
        [-3190.75, 319.91, 11407.68, -3186.32, 321.13, 11406.25, -3186.82, 321.13, 11405.38],
        [-3186.82, 321.13, 11405.38, -3186.32, 321.13, 11406.25, -3183.09, 319.69, 11403.2],
        [-3186.32, 321.13, 11406.25, -3182.03, 321.13, 11413.57, -3183.09, 319.69, 11403.2],
        [-3177.72, 319.69, 11412.37, -3183.09, 319.69, 11403.2, -3178.54, 320, 11412.85],
        [-3183.09, 319.69, 11403.2, -3182.03, 321.13, 11413.57, -3178.54, 320, 11412.85],
        [-3182.03, 321.13, 11413.57, -3181.53, 321.13, 11414.43, -3178.54, 320, 11412.85]
      ]
    }],
    outline: [[-3179.09, 11412.01], [-3183.45, 11404.57], [-3189.38, 11408.04], [-3185.18, 11415.23]],
    doors: [
      { on: [[-3185.18, 11415.23], [-3179.09, 11412.01]], s: 3.44, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3179.09, 11412.01], [-3183.45, 11404.57]], s: 4.31, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of before 1919 at Inneralpstrasse 16.1 (ridge 324.9; batch 1 of 11/1727/904, 88 m²). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a hay door
    // are guessed after the huts and barns of the Inneralp above Monstein (grey weathered logs and dark boards on rubble
    // feet, small windows, roofs of grey slabs).
    id: 'w314231654', name: 'the barn at Inneralpstrasse 16.1',
    exclude: [{ x: -3179.9, z: 11438.8, r: 3 }],
    floor: 316.48, storey: 3.3, base: 315.43, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 319.78, colour: C.greyLogs },
    winUpTo: 319.78,
    parts: [
      { ring: [[-3181.32, 11445.85], [-3173.23, 11436.62], [-3178.6, 11431.9], [-3186.7, 11441.13]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3175.56, 324.85, 11433.57, -3176.05, 324.85, 11434.14, -3172.17, 323.52, 11436.55],
        [-3172.17, 323.52, 11436.55, -3176.05, 324.85, 11434.14, -3181.25, 323.52, 11446.91],
        [-3176.05, 324.85, 11434.14, -3184.15, 324.85, 11443.37, -3181.25, 323.52, 11446.91],
        [-3181.25, 323.52, 11446.91, -3184.15, 324.85, 11443.37, -3184.64, 324.85, 11443.93],
        [-3184.64, 324.85, 11443.93, -3184.15, 324.85, 11443.37, -3187.76, 323.41, 11441.2],
        [-3187.76, 323.41, 11441.2, -3184.15, 324.85, 11443.37, -3178.67, 323.41, 11430.84],
        [-3184.15, 324.85, 11443.37, -3176.05, 324.85, 11434.14, -3178.67, 323.41, 11430.84],
        [-3176.05, 324.85, 11434.14, -3175.56, 324.85, 11433.57, -3178.67, 323.41, 11430.84]
      ]
    }],
    outline: [[-3181.32, 11445.85], [-3173.23, 11436.62], [-3178.6, 11431.9], [-3186.7, 11441.13]],
    doors: [
      { on: [[-3181.32, 11445.85], [-3173.23, 11436.62]], s: 6.14, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3178.6, 11431.9], [-3186.7, 11441.13]], s: 6.14, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of before 1919 at Inneralpstrasse 14.2 (ridge 324.9; batch 6 of 11/1727/904, 52 m²). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a hay door
    // are guessed after the huts and barns of the Inneralp above Monstein (grey weathered logs and dark boards on rubble
    // feet, small windows, roofs of grey slabs).
    id: 'w314231656', name: 'the barn at Inneralpstrasse 14.2',
    exclude: [{ x: -3177.7, z: 11416.9, r: 3 }],
    floor: 314.87, storey: 2.79, base: 313.82, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 317.66, colour: C.barn },
    winUpTo: 317.66,
    parts: [
      { ring: [[-3179.69, 11421.65], [-3172.66, 11417.94], [-3175.69, 11412.19], [-3182.73, 11415.91]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3181.97, 324.94, 11418.95, -3181.3, 324.94, 11418.6, -3183.74, 323.28, 11415.6],
        [-3183.74, 323.28, 11415.6, -3181.3, 324.94, 11418.6, -3175.38, 323.28, 11411.18],
        [-3181.3, 324.94, 11418.6, -3174.27, 324.94, 11414.88, -3175.38, 323.28, 11411.18],
        [-3175.38, 323.28, 11411.18, -3174.27, 324.94, 11414.88, -3173.61, 324.94, 11414.53],
        [-3173.61, 324.94, 11414.53, -3174.27, 324.94, 11414.88, -3171.64, 323.72, 11418.25],
        [-3174.27, 324.94, 11414.88, -3181.3, 324.94, 11418.6, -3171.64, 323.72, 11418.25],
        [-3171.64, 323.72, 11418.25, -3181.3, 324.94, 11418.6, -3180, 323.72, 11422.67],
        [-3181.3, 324.94, 11418.6, -3181.97, 324.94, 11418.95, -3180, 323.72, 11422.67]
      ]
    }],
    outline: [[-3179.69, 11421.65], [-3172.66, 11417.94], [-3175.69, 11412.19], [-3182.73, 11415.91]],
    doors: [
      { on: [[-3179.69, 11421.65], [-3172.66, 11417.94]], s: 3.97, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3175.69, 11412.19], [-3182.73, 11415.91]], s: 3.98, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An alp hut of before 1919 at Inneralpstrasse 14 (Alphütte in the register, two storeys; ridge 321.1; batch 4 of
    // 11/1727/904, 78 m²). No photograph shows it (Mapillary has no views here; no web search could be made this round):
    // grey weathered logs over a whitewashed rubble ground floor, two rows of small windows with brown shutters are
    // guessed after the huts and barns of the Inneralp above Monstein (grey weathered logs and dark boards on rubble feet,
    // small windows, roofs of grey slabs).
    id: 'w314231658', name: 'the alp hut at Inneralpstrasse 14',
    exclude: [{ x: -3175.9, z: 11403.9, r: 3 }],
    floor: 311.96, storey: 2.65, base: 310.91, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 314.61, colour: C.greyLogs },
    winUpTo: 317.26,
    parts: [
      { ring: [[-3169.98, 11406.35], [-3175.41, 11397.6], [-3181.85, 11401.59], [-3176.43, 11410.35]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3172.53, 321.05, 11409.1, -3173.05, 321.05, 11408.26, -3176.75, 319.28, 11411.72],
        [-3173.05, 321.05, 11408.26, -3178.48, 321.05, 11399.5, -3176.75, 319.28, 11411.72],
        [-3176.75, 319.28, 11411.72, -3178.48, 321.05, 11399.5, -3183.23, 319.28, 11401.27],
        [-3183.23, 319.28, 11401.27, -3178.48, 321.05, 11399.5, -3179.01, 321.05, 11398.65],
        [-3179.01, 321.05, 11398.65, -3178.48, 321.05, 11399.5, -3175.09, 319.39, 11396.22],
        [-3175.09, 319.39, 11396.22, -3178.48, 321.05, 11399.5, -3168.61, 319.39, 11406.68],
        [-3178.48, 321.05, 11399.5, -3173.05, 321.05, 11408.26, -3168.61, 319.39, 11406.68],
        [-3173.05, 321.05, 11408.26, -3172.53, 321.05, 11409.1, -3168.61, 319.39, 11406.68]
      ]
    }],
    outline: [[-3169.98, 11406.35], [-3175.41, 11397.6], [-3181.85, 11401.59], [-3176.43, 11410.35]],
    doors: [
      { on: [[-3176.43, 11410.35], [-3169.98, 11406.35]], s: 3.79, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3174.03, 11404.97, 321.95]]
  },
  {
    // A barn of before 1919 below the hut at Inneralpstrasse 14 (14.2 in the register like its neighbour; ridge 319.6;
    // batch 0 of 11/1727/904, 68 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): dark boards over a rubble foot and a hay door are guessed after the huts and barns of the Inneralp above
    // Monstein (grey weathered logs and dark boards on rubble feet, small windows, roofs of grey slabs).
    id: 'w314231653', name: 'the barn below Inneralpstrasse 14',
    exclude: [{ x: -3163.4, z: 11413.1, r: 3 }],
    floor: 311.6, storey: 2.88, base: 310.55, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 314.48, colour: C.greyLogs },
    winUpTo: 314.48,
    parts: [
      { ring: [[-3159.42, 11416.68], [-3162.57, 11405.99], [-3167.4, 11407.42], [-3166.18, 11411.56], [-3167.02, 11411.81], [-3165.84, 11415.8], [-3163.89, 11420.23]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3158.96, 318.64, 11416.46, -3165.23, 319.63, 11406.78, -3159.42, 318.79, 11416.69],
        [-3159.42, 318.79, 11416.69, -3165.23, 319.63, 11406.78, -3161.95, 319.63, 11417.92],
        [-3163.69, 318.14, 11420.69, -3163.89, 318.1, 11420.23, -3164.17, 317.83, 11420.83],
        [-3163.89, 318.1, 11420.23, -3164.39, 318, 11419.1, -3164.17, 317.83, 11420.83],
        [-3164.17, 317.83, 11420.83, -3164.39, 318, 11419.1, -3166.31, 317.42, 11415.97],
        [-3164.39, 318, 11419.1, -3161.95, 319.63, 11417.92, -3166.31, 317.42, 11415.97],
        [-3167.64, 317.42, 11411.47, -3166.31, 317.42, 11415.97, -3166.81, 317.95, 11411.23],
        [-3166.31, 317.42, 11415.97, -3161.95, 319.63, 11417.92, -3166.81, 317.95, 11411.23],
        [-3161.95, 319.63, 11417.92, -3165.23, 319.63, 11406.78, -3166.81, 317.95, 11411.23],
        [-3166.81, 317.95, 11411.23, -3165.23, 319.63, 11406.78, -3168.02, 317.95, 11407.08],
        [-3168.02, 317.95, 11407.08, -3165.23, 319.63, 11406.78, -3165.38, 319.63, 11406.3],
        [-3165.38, 319.63, 11406.3, -3165.23, 319.63, 11406.78, -3162.23, 318.64, 11405.37],
        [-3165.23, 319.63, 11406.78, -3158.96, 318.64, 11416.46, -3162.23, 318.64, 11405.37]
      ]
    }],
    outline: [[-3159.42, 11416.68], [-3162.57, 11405.99], [-3167.4, 11407.42], [-3166.18, 11411.56], [-3167.02, 11411.81], [-3165.84, 11415.8], [-3163.89, 11420.23]],
    doors: [
      { on: [[-3163.89, 11420.23], [-3159.42, 11416.68]], s: 2.85, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3159.42, 11416.68], [-3162.57, 11405.99]], s: 5.57, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A hut of before 1919 at Inneralpstrasse 12 (one storey in the register; ridge 323.1; batch 7 of 11/1727/904, 110
    // m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): grey weathered
    // logs over a rubble foot and a row of small windows are guessed after the huts and barns of the Inneralp above
    // Monstein (grey weathered logs and dark boards on rubble feet, small windows, roofs of grey slabs).
    id: 'w1531635209', name: 'the hut at Inneralpstrasse 12',
    exclude: [{ x: -3157.5, z: 11422, r: 3 }],
    floor: 312.25, storey: 2.65, base: 311.2, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 314.9, colour: C.greyLogs },
    winUpTo: 314.9,
    parts: [
      { ring: [[-3157.28, 11415.65], [-3157.11, 11416.26], [-3154.25, 11415.24], [-3150.68, 11423.79], [-3160.1, 11428.84], [-3164.39, 11419.1]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3156.96, 321.11, 11414.94, -3161.02, 323.07, 11416.9, -3156.77, 321.15, 11415.61],
        [-3161.02, 323.07, 11416.9, -3160.82, 323.07, 11417.37, -3156.77, 321.15, 11415.61],
        [-3160.82, 323.07, 11417.37, -3156.78, 323.07, 11427.06, -3156.77, 321.15, 11415.61],
        [-3153.97, 319.86, 11414.61, -3156.77, 321.15, 11415.61, -3150.05, 319.86, 11424.01],
        [-3156.77, 321.15, 11415.61, -3156.78, 323.07, 11427.06, -3150.05, 319.86, 11424.01],
        [-3150.05, 319.86, 11424.01, -3156.78, 323.07, 11427.06, -3156.59, 323.07, 11427.52],
        [-3156.59, 323.07, 11427.52, -3156.78, 323.07, 11427.06, -3160.34, 320.95, 11429.54],
        [-3160.34, 320.95, 11429.54, -3156.78, 323.07, 11427.06, -3165.04, 320.83, 11418.86],
        [-3156.78, 323.07, 11427.06, -3160.82, 323.07, 11417.37, -3165.04, 320.83, 11418.86],
        [-3160.82, 323.07, 11417.37, -3161.02, 323.07, 11416.9, -3165.04, 320.83, 11418.86]
      ]
    }],
    outline: [[-3157.28, 11415.65], [-3157.11, 11416.26], [-3154.25, 11415.24], [-3150.68, 11423.79], [-3160.1, 11428.84], [-3164.39, 11419.1]],
    doors: [
      { on: [[-3164.39, 11419.1], [-3160.1, 11428.84]], s: 5.32, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3160.3, 11420.96, 323.97]]
  },
  {
    // An alp hut of before 1919 at Inneralpstrasse 15 (Alphütte in the register, two storeys) of two volumes under their
    // own roofs (ridge 323.0; batches 4 and 3 of 11/1728/904, 105 m²). No photograph shows it (Mapillary has no views
    // here; no web search could be made this round): grey weathered logs over a whitewashed rubble ground floor, two rows
    // of small windows with green shutters are guessed after the huts and barns of the Inneralp above Monstein (grey
    // weathered logs and dark boards on rubble feet, small windows, roofs of grey slabs).
    id: 'w314231650', name: 'the alp hut at Inneralpstrasse 15',
    exclude: [{ x: -3117.4, z: 11379.8, r: 3 }, { x: -3114.7, z: 11384.9, r: 3 }],
    floor: 311.75, storey: 3.17, base: 310.7, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 314.92, colour: C.greyLogs },
    winUpTo: 318.09,
    parts: [
      { ring: [[-3119.93, 11383.46], [-3122.25, 11379.01], [-3115.32, 11375.38], [-3112.99, 11379.83]], roof: 0 },
      { ring: [[-3120.37, 11383.69], [-3116.94, 11390.25], [-3109.11, 11386.16], [-3112.55, 11379.59]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3119.51, 319.59, 11385.32, -3120.37, 319.06, 11383.69, -3119.96, 319.59, 11385.56],
        [-3119.96, 319.59, 11385.56, -3120.37, 319.06, 11383.69, -3123.6, 317.31, 11378.59],
        [-3120.37, 319.06, 11383.69, -3119.93, 319.06, 11383.46, -3123.6, 317.31, 11378.59],
        [-3119.93, 319.06, 11383.46, -3112.99, 319.06, 11379.83, -3123.6, 317.31, 11378.59],
        [-3123.6, 317.31, 11378.59, -3112.99, 319.06, 11379.83, -3114.9, 317.31, 11374.03],
        [-3112.99, 319.06, 11379.83, -3112.55, 319.06, 11379.59, -3114.9, 317.31, 11374.03],
        [-3114.9, 317.31, 11374.03, -3112.55, 319.06, 11379.59, -3111.25, 319.59, 11381],
        [-3111.25, 319.59, 11381, -3112.55, 319.06, 11379.59, -3111.69, 319.59, 11381.23]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3110.54, 323, 11382.35, -3110.98, 323, 11382.58, -3108.44, 321.45, 11386.37],
        [-3108.44, 321.45, 11386.37, -3110.98, 323, 11382.58, -3113.23, 321.45, 11388.88],
        [-3110.98, 323, 11382.58, -3118.81, 323, 11386.68, -3113.23, 321.45, 11388.88],
        [-3113.23, 321.45, 11388.88, -3118.81, 323, 11386.68, -3117.15, 321.45, 11390.93],
        [-3117.15, 321.45, 11390.93, -3118.81, 323, 11386.68, -3119.25, 323, 11386.91],
        [-3119.25, 323, 11386.91, -3118.81, 323, 11386.68, -3121.04, 321.45, 11383.48],
        [-3118.81, 323, 11386.68, -3110.98, 323, 11382.58, -3121.04, 321.45, 11383.48],
        [-3121.04, 321.45, 11383.48, -3110.98, 323, 11382.58, -3112.34, 321.45, 11378.92],
        [-3110.98, 323, 11382.58, -3110.54, 323, 11382.35, -3112.34, 321.45, 11378.92]
      ]
    }],
    outline: [[-3120.37, 11383.69], [-3116.94, 11390.25], [-3109.11, 11386.16], [-3112.55, 11379.59], [-3112.99, 11379.82], [-3115.32, 11375.38], [-3122.25, 11379.01], [-3119.93, 11383.46]],
    doors: [
      { on: [[-3120.37, 11383.69], [-3116.94, 11390.25]], s: 3.7, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3114.01, 11383.15, 323.9]]
  },
  {
    // The stable with the alp's cheese dairy (Stall mit Käserei in the register, of 1946–60, two storeys) at
    // Inneralpstrasse 15a (ridge 324.7; batches 1 and 0 and 2 of 11/1728/904, 138 m²); the survey's two slabs at the
    // ground by its south corner (a yard) are taken out with it, nothing drawn. No photograph shows it (Mapillary has no
    // views here; no web search could be made this round): a whitewashed ground floor (the dairy) with a row of windows
    // under dark boards, a stable door are guessed after the huts and barns of the Inneralp above Monstein (grey weathered
    // logs and dark boards on rubble feet, small windows, roofs of grey slabs).
    id: 'w314231649', name: 'the stable and dairy at Inneralpstrasse 15a',
    exclude: [{ x: -3116.4, z: 11397.6, r: 3 }, { x: -3111.2, z: 11391.7, r: 3 }],
    floor: 312.55, storey: 3.2, base: 311.5, colour: C.white, shutters: SHUTTERS.brown, bay: 1.6, plinth: 0.35,
    timber: { from: 315.75, colour: C.barn },
    winUpTo: 315.75,
    parts: [
      { ring: [[-3124.56, 11395.65], [-3119.41, 11405.48], [-3108.4, 11399.72], [-3113.55, 11389.89]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3113.23, 322.19, 11388.88, -3111.3, 324.66, 11394.17, -3110.64, 324.66, 11393.83],
        [-3110.64, 324.66, 11393.83, -3111.3, 324.66, 11394.17, -3107.39, 322.67, 11400.04],
        [-3111.3, 324.66, 11394.17, -3122.31, 324.66, 11399.94, -3107.39, 322.67, 11400.04],
        [-3107.39, 322.67, 11400.04, -3122.31, 324.66, 11399.94, -3119.73, 322.67, 11406.5],
        [-3119.73, 322.67, 11406.5, -3122.31, 324.66, 11399.94, -3122.98, 324.66, 11400.29],
        [-3122.98, 324.66, 11400.29, -3122.31, 324.66, 11399.94, -3125.57, 322.19, 11395.34],
        [-3125.57, 322.19, 11395.34, -3122.31, 324.66, 11399.94, -3117.15, 322.19, 11390.93],
        [-3122.31, 324.66, 11399.94, -3111.3, 324.66, 11394.17, -3117.15, 322.19, 11390.93],
        [-3111.3, 324.66, 11394.17, -3113.23, 322.19, 11388.88, -3117.15, 322.19, 11390.93]
      ]
    }],
    outline: [[-3124.56, 11395.65], [-3119.41, 11405.48], [-3108.4, 11399.72], [-3113.55, 11389.89]],
    doors: [
      { on: [[-3124.56, 11395.65], [-3119.41, 11405.48]], s: 5.55, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // A barn of before 1919 at Inneralpstrasse 21.1 (ridge 345.0; batch 0 of 11/1728/903, 53 m²). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a hay door
    // are guessed after the huts and barns of the Inneralp above Monstein (grey weathered logs and dark boards on rubble
    // feet, small windows, roofs of grey slabs).
    id: 'w314231644', name: 'the barn at Inneralpstrasse 21.1',
    exclude: [{ x: -3040.3, z: 11537.7, r: 3 }],
    floor: 337.41, storey: 2.78, base: 336.36, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 340.19, colour: C.barn },
    winUpTo: 340.19,
    parts: [
      { ring: [[-3035.73, 11540.5], [-3037.75, 11535.46], [-3039.21, 11532.49], [-3044.81, 11535.24], [-3041.07, 11543.01]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3035.92, 343.33, 11540.59, -3037.74, 345.03, 11535.49, -3043.06, 344.83, 11538.81],
        [-3037.74, 345.03, 11535.49, -3043.33, 345.03, 11538.24, -3043.06, 344.83, 11538.81],
        [-3043.06, 344.83, 11538.81, -3043.33, 345.03, 11538.24, -3044, 345.03, 11538.57],
        [-3044, 345.03, 11538.57, -3043.33, 345.03, 11538.24, -3045.81, 343.4, 11534.9],
        [-3043.33, 345.03, 11538.24, -3037.74, 345.03, 11535.49, -3045.81, 343.4, 11534.9],
        [-3045.81, 343.4, 11534.9, -3037.74, 345.03, 11535.49, -3038.87, 343.4, 11531.49],
        [-3038.87, 343.4, 11531.49, -3037.74, 345.03, 11535.49, -3037.06, 345.03, 11535.16],
        [-3037.74, 345.03, 11535.49, -3035.92, 343.33, 11540.59, -3037.06, 345.03, 11535.16],
        [-3037.06, 345.03, 11535.16, -3035.92, 343.33, 11540.59, -3034.77, 343.09, 11540.88],
        [-3034.77, 343.09, 11540.88, -3035.92, 343.33, 11540.59, -3041.42, 343.23, 11544.01],
        [-3035.92, 343.33, 11540.59, -3043.06, 344.83, 11538.81, -3041.42, 343.23, 11544.01],
        [-3043.06, 344.83, 11538.81, -3044, 345.03, 11538.57, -3041.42, 343.23, 11544.01]
      ]
    }],
    outline: [[-3035.73, 11540.5], [-3037.75, 11535.46], [-3039.21, 11532.49], [-3044.81, 11535.24], [-3041.07, 11543.01]],
    doors: [
      { on: [[-3044.81, 11535.24], [-3041.07, 11543.01]], s: 4.31, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The alp buildings at Inneralpstrasse 20 (one storey in the register): a hut and its stables in three volumes under
    // their own roofs, stepping down the slope (ridge 370.1; batches 3 and 2 and 1 of 11/1728/901, 218 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): grey weathered logs over a rubble
    // foot and a row of small windows are guessed after the huts and barns of the Inneralp above Monstein (grey weathered
    // logs and dark boards on rubble feet, small windows, roofs of grey slabs).
    id: 'w314230239', name: 'the alp at Inneralpstrasse 20',
    exclude: [{ x: -3043.1, z: 11712.5, r: 3 }, { x: -3037.2, z: 11718.3, r: 3 }, { x: -3045.8, z: 11717.1, r: 3 }],
    floor: 357.65, storey: 3.3, base: 356.6, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 360.95, colour: C.greyLogs },
    winUpTo: 360.95,
    parts: [
      { ring: [[-3040.38, 11717.5], [-3040.99, 11717.2], [-3040.12, 11715.66], [-3047.15, 11711.42], [-3048.38, 11713.61], [-3049.06, 11713.28], [-3047.18, 11709.95], [-3045.95, 11707.58], [-3037.2, 11711.83]], roof: 0 },
      { ring: [[-3036.75, 11711.04], [-3032.72, 11713.25], [-3033.88, 11715.73], [-3031.49, 11716.91], [-3032.35, 11718.46], [-3030.69, 11719.37], [-3033.04, 11723.88], [-3034.34, 11723.33], [-3035.01, 11725.15], [-3037.81, 11723.66], [-3039.04, 11725.69], [-3043.6, 11723.24]], roof: 1 },
      { ring: [[-3044.2, 11722.91], [-3040.12, 11715.66], [-3047.15, 11711.42], [-3051.37, 11718.92]], roof: 2 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3040.99, 365.44, 11717.2, -3040.38, 365.44, 11717.5, -3040.12, 365.26, 11715.66],
        [-3040.38, 365.44, 11717.5, -3037.2, 364.77, 11711.83, -3040.12, 365.26, 11715.66],
        [-3040.12, 365.26, 11715.66, -3037.2, 364.77, 11711.83, -3044.37, 365.21, 11713.09],
        [-3037.2, 364.77, 11711.83, -3045.95, 364.77, 11707.58, -3044.37, 365.21, 11713.09],
        [-3045.95, 364.77, 11707.58, -3047.18, 365.05, 11709.95, -3044.37, 365.21, 11713.09],
        [-3044.37, 365.21, 11713.09, -3047.18, 365.05, 11709.95, -3047.15, 365.18, 11711.42],
        [-3048.38, 365.44, 11713.61, -3047.15, 365.18, 11711.42, -3049.06, 365.44, 11713.28],
        [-3047.15, 365.18, 11711.42, -3047.18, 365.05, 11709.95, -3049.06, 365.44, 11713.28]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3031.44, 370.09, 11722.43, -3032.1, 370.09, 11722.07, -3032.7, 369.25, 11724.85],
        [-3032.7, 369.25, 11724.85, -3032.1, 370.09, 11722.07, -3033.91, 369.22, 11724.33],
        [-3034.6, 368.61, 11726.21, -3033.91, 369.22, 11724.33, -3037.54, 368.6, 11724.66],
        [-3033.91, 369.22, 11724.33, -3032.1, 370.09, 11722.07, -3037.54, 368.6, 11724.66],
        [-3032.1, 370.09, 11722.07, -3040.43, 370.09, 11717.59, -3037.54, 368.6, 11724.66],
        [-3038.77, 367.88, 11726.68, -3037.54, 368.6, 11724.66, -3044.62, 367.88, 11723.54],
        [-3037.54, 368.6, 11724.66, -3040.43, 370.09, 11717.59, -3044.62, 367.88, 11723.54],
        [-3040.43, 370.09, 11717.59, -3041.09, 370.09, 11717.24, -3044.62, 367.88, 11723.54],
        [-3041.09, 370.09, 11717.24, -3040.43, 370.09, 11717.59, -3037.04, 367.8, 11710.02],
        [-3031.74, 367.82, 11712.93, -3037.04, 367.8, 11710.02, -3032.89, 368.57, 11715.38],
        [-3037.04, 367.8, 11710.02, -3040.43, 370.09, 11717.59, -3032.89, 368.57, 11715.38],
        [-3030.46, 368.54, 11716.59, -3032.89, 368.57, 11715.38, -3031.33, 369.04, 11718.17],
        [-3032.89, 368.57, 11715.38, -3040.43, 370.09, 11717.59, -3031.33, 369.04, 11718.17],
        [-3040.43, 370.09, 11717.59, -3032.1, 370.09, 11722.07, -3031.33, 369.04, 11718.17],
        [-3031.33, 369.04, 11718.17, -3032.1, 370.09, 11722.07, -3029.69, 369.04, 11719.06],
        [-3032.1, 370.09, 11722.07, -3031.44, 370.09, 11722.43, -3029.69, 369.04, 11719.06]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3043.91, 366.17, 11723.92, -3043.6, 366.18, 11723.24, -3044.62, 366.37, 11723.54],
        [-3048.91, 367.6, 11721.15, -3044.62, 366.37, 11723.54, -3048.54, 367.6, 11720.49],
        [-3044.62, 366.37, 11723.54, -3043.6, 366.18, 11723.24, -3048.54, 367.6, 11720.49],
        [-3048.54, 367.6, 11720.49, -3043.6, 366.18, 11723.24, -3044.37, 367.6, 11713.09],
        [-3043.6, 366.18, 11723.24, -3039.18, 366.19, 11715.36, -3044.37, 367.6, 11713.09],
        [-3048.91, 367.6, 11721.15, -3048.54, 367.6, 11720.49, -3052.39, 366.02, 11719.21],
        [-3048.54, 367.6, 11720.49, -3044.37, 367.6, 11713.09, -3052.39, 366.02, 11719.21],
        [-3052.39, 366.02, 11719.21, -3044.37, 367.6, 11713.09, -3047.42, 366.02, 11710.38],
        [-3047.42, 366.02, 11710.38, -3044.37, 367.6, 11713.09, -3044.01, 367.6, 11712.44],
        [-3044.37, 367.6, 11713.09, -3039.18, 366.19, 11715.36, -3044.01, 367.6, 11712.44],
        [-3043.54, 366.17, 11723.26, -3043.6, 366.18, 11723.24, -3043.91, 366.17, 11723.92]
      ]
    }],
    outline: [[-3043.6, 11723.24], [-3039.04, 11725.69], [-3037.81, 11723.66], [-3035.01, 11725.15], [-3034.34, 11723.33], [-3033.04, 11723.88], [-3030.69, 11719.37], [-3032.35, 11718.46], [-3031.49, 11716.91], [-3033.88, 11715.73], [-3032.72, 11713.25], [-3036.75, 11711.04], [-3037.2, 11711.83], [-3045.95, 11707.58], [-3047.18, 11709.95], [-3049.06, 11713.28], [-3048.38, 11713.61], [-3051.37, 11718.92], [-3044.2, 11722.91], [-3040.99, 11717.2], [-3040.38, 11717.5]],
    doors: [
      { on: [[-3032.72, 11713.25], [-3036.75, 11711.04]], s: 2.3, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3034.39, 11719.82, 370.99]]
  },
  {
    // A stable of 1946–60 at Inneralpstrasse 22 (one storey in the register; ridge 375.1; batch 0 of 11/1728/901, 118 m²).
    // No photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a
    // rubble foot, a row of small windows and a stable door are guessed after the huts and barns of the Inneralp above
    // Monstein (grey weathered logs and dark boards on rubble feet, small windows, roofs of grey slabs). Its batch holds
    // the small shed against its south wall (OpenStreetMap's w1531635210).
    id: 'w314230238', name: 'the stable at Inneralpstrasse 22',
    exclude: [{ x: -3030.9, z: 11741.9, r: 3 }],
    floor: 365.96, storey: 2.84, base: 364.91, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w1531635210'],
    timber: { from: 368.8, colour: C.barn },
    winUpTo: 368.8,
    parts: [
      { ring: [[-3031.98, 11745.39], [-3022.73, 11742.07], [-3025.25, 11735.05], [-3039.19, 11740.06], [-3036.68, 11747.07], [-3034.78, 11746.54], [-3033.97, 11748.77], [-3031.2, 11747.77]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3037.3, 371.68, 11748.28, -3035.4, 372.31, 11747.75, -3040.47, 371.68, 11739.46],
        [-3040.47, 371.68, 11739.46, -3030.01, 375.11, 11736.76, -3030.35, 375.11, 11735.82],
        [-3030.35, 375.11, 11735.82, -3030.01, 375.11, 11736.76, -3024.65, 372.89, 11733.78],
        [-3024.65, 372.89, 11733.78, -3030.01, 375.11, 11736.76, -3021.46, 372.89, 11742.68],
        [-3030.01, 375.11, 11736.76, -3027.49, 375.11, 11743.78, -3021.46, 372.89, 11742.68],
        [-3021.46, 372.89, 11742.68, -3027.49, 375.11, 11743.78, -3027.15, 375.11, 11744.72],
        [-3027.15, 375.11, 11744.72, -3027.49, 375.11, 11743.78, -3030.73, 373.89, 11746.01],
        [-3027.49, 375.11, 11743.78, -3030.01, 375.11, 11736.76, -3030.73, 373.89, 11746.01],
        [-3030.01, 375.11, 11736.76, -3040.47, 371.68, 11739.46, -3030.73, 373.89, 11746.01],
        [-3040.47, 371.68, 11739.46, -3035.4, 372.31, 11747.75, -3030.73, 373.89, 11746.01],
        [-3029.94, 373.88, 11748.39, -3030.73, 373.89, 11746.01, -3029.96, 373.87, 11748.39],
        [-3030.73, 373.89, 11746.01, -3035.4, 372.31, 11747.75, -3029.96, 373.87, 11748.39],
        [-3035.4, 372.31, 11747.75, -3034.59, 372.31, 11750, -3029.96, 373.87, 11748.39],
        [-3034.59, 372.31, 11750, -3034.63, 372.29, 11750.06, -3029.96, 373.87, 11748.39]
      ]
    }],
    outline: [[-3031.98, 11745.39], [-3022.73, 11742.07], [-3025.25, 11735.05], [-3039.19, 11740.06], [-3036.68, 11747.07], [-3034.78, 11746.54], [-3033.97, 11748.77], [-3031.2, 11747.77]],
    doors: [
      { on: [[-3031.98, 11745.39], [-3022.73, 11742.07]], s: 4.91, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // A small barn of before 1919 at Inneralpstrasse 22.1 (ridge 372.1; batch 4 of 11/1728/901, 30 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a
    // hay door are guessed after the huts and barns of the Inneralp above Monstein (grey weathered logs and dark boards on
    // rubble feet, small windows, roofs of grey slabs).
    id: 'w314230237', name: 'the barn at Inneralpstrasse 22.1',
    exclude: [{ x: -3011, z: 11735.5, r: 3 }],
    floor: 365.08, storey: 2.7, base: 364.03, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 367.78, colour: C.greyLogs },
    winUpTo: 367.78,
    parts: [
      { ring: [[-3007.11, 11736.73], [-3008.3, 11732.49], [-3014.9, 11734.34], [-3013.71, 11738.58]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3015.82, 370.59, 11733.82, -3011.24, 372.14, 11733.32, -3011.44, 372.14, 11732.6],
        [-3011.44, 372.14, 11732.6, -3011.24, 372.14, 11733.32, -3007.78, 370.92, 11731.57],
        [-3007.78, 370.92, 11731.57, -3011.24, 372.14, 11733.32, -3006.18, 370.92, 11737.25],
        [-3011.24, 372.14, 11733.32, -3010.05, 372.14, 11737.56, -3006.18, 370.92, 11737.25],
        [-3006.18, 370.92, 11737.25, -3010.05, 372.14, 11737.56, -3009.85, 372.14, 11738.28],
        [-3009.85, 372.14, 11738.28, -3010.05, 372.14, 11737.56, -3014.23, 370.59, 11739.5],
        [-3010.05, 372.14, 11737.56, -3011.24, 372.14, 11733.32, -3014.23, 370.59, 11739.5],
        [-3011.24, 372.14, 11733.32, -3015.82, 370.59, 11733.82, -3014.23, 370.59, 11739.5]
      ]
    }],
    outline: [[-3007.11, 11736.73], [-3008.3, 11732.49], [-3014.9, 11734.34], [-3013.71, 11738.58]],
    doors: [
      { on: [[-3007.11, 11736.73], [-3008.3, 11732.49]], s: 2.2, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3008.3, 11732.49], [-3014.9, 11734.34]], s: 3.43, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The highest alp hut of the Inneralp at Inneralpstrasse 27 (Alphütte in the register, of 1961–70, one storey; ridge
    // 439.4; batch 8 of 11/1728/899, 76 m²), about 1990 m. No photograph shows it (Mapillary has no views here; no web
    // search could be made this round): grey weathered logs over a rubble foot and a row of small windows with brown
    // shutters are guessed after the huts and barns of the Inneralp above Monstein (grey weathered logs and dark boards on
    // rubble feet, small windows, roofs of grey slabs).
    id: 'w314230235', name: 'the alp hut at Inneralpstrasse 27',
    exclude: [{ x: -2962.2, z: 11893, r: 3 }],
    floor: 432.6, storey: 2.65, base: 431.55, colour: C.stone, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 435.25, colour: C.greyLogs },
    winUpTo: 435.25,
    parts: [
      { ring: [[-2960.26, 11890.21], [-2962.49, 11887.21], [-2968.62, 11891.76], [-2963.25, 11898.99], [-2955.97, 11893.58], [-2959.19, 11889.24]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2970.01, 437.95, 11891.55, -2965.03, 439.43, 11889.09, -2965.62, 439.43, 11888.29],
        [-2965.62, 439.43, 11888.29, -2965.03, 439.43, 11889.09, -2962.28, 438.22, 11885.81],
        [-2962.28, 438.22, 11885.81, -2965.03, 439.43, 11889.09, -2960.12, 438.22, 11888.73],
        [-2965.03, 439.43, 11889.09, -2959.66, 439.43, 11896.32, -2960.12, 438.22, 11888.73],
        [-2959.05, 437.8, 11887.75, -2960.12, 438.22, 11888.73, -2954.57, 437.8, 11893.79],
        [-2960.12, 438.22, 11888.73, -2959.66, 439.43, 11896.32, -2954.57, 437.8, 11893.79],
        [-2954.57, 437.8, 11893.79, -2959.66, 439.43, 11896.32, -2959.06, 439.43, 11897.12],
        [-2959.06, 439.43, 11897.12, -2959.66, 439.43, 11896.32, -2963.45, 437.95, 11900.38],
        [-2959.66, 439.43, 11896.32, -2965.03, 439.43, 11889.09, -2963.45, 437.95, 11900.38],
        [-2965.03, 439.43, 11889.09, -2970.01, 437.95, 11891.55, -2963.45, 437.95, 11900.38]
      ]
    }],
    outline: [[-2960.26, 11890.21], [-2962.49, 11887.21], [-2968.62, 11891.76], [-2963.25, 11898.99], [-2955.97, 11893.58], [-2959.19, 11889.24]],
    doors: [
      { on: [[-2968.62, 11891.76], [-2963.25, 11898.99]], s: 4.5, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2964.05, 11891.92, 440.33]]
  },
  {
    // A hut of 1961–70 at Nüllischgratweg 8 on the ridge above the Rinerhorn (about 2485 m; one storey in the register;
    // ridge 933.8; batch 0 of 11/1742/940, 40 m²), 70 m from the Nüllisch drag lifts' top. No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): grey weathered boards over a rubble foot and a
    // row of small windows are guessed after the alp huts round Davos.
    id: 'w328682501', name: 'the hut on the Nüllischgrat',
    exclude: [{ x: -843.9, z: 7475.4, r: 3 }],
    floor: 925.85, storey: 3.3, base: 924.8, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 929.15, colour: C.greyLogs },
    winUpTo: 929.15,
    parts: [
      { ring: [[-839.46, 7475.12], [-845.05, 7471.03], [-848.48, 7475.73], [-842.89, 7479.82]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-846.88, 933.79, 7473.54, -841.29, 933.79, 7477.63, -838.76, 933.02, 7475.01],
        [-838.76, 933.02, 7475.01, -841.29, 933.79, 7477.63, -840.88, 933.79, 7477.92],
        [-840.88, 933.79, 7477.92, -841.29, 933.79, 7477.63, -842.78, 933.02, 7480.52],
        [-841.29, 933.79, 7477.63, -846.88, 933.79, 7473.54, -842.78, 933.02, 7480.52],
        [-842.78, 933.02, 7480.52, -846.88, 933.79, 7473.54, -849.18, 933.02, 7475.84],
        [-849.18, 933.02, 7475.84, -846.88, 933.79, 7473.54, -847.29, 933.79, 7473.24],
        [-847.29, 933.79, 7473.24, -846.88, 933.79, 7473.54, -845.16, 933.03, 7470.33],
        [-846.88, 933.79, 7473.54, -838.76, 933.02, 7475.01, -845.16, 933.03, 7470.33]
      ]
    }],
    outline: [[-839.46, 7475.12], [-845.05, 7471.03], [-848.48, 7475.73], [-842.89, 7479.82]],
    doors: [
      { on: [[-839.46, 7475.12], [-845.05, 7471.03]], s: 3.46, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // The alp buildings at Sältenüebweg 3 above Clavadel (one storey in the register, of 1946–60; about 2035 m): a hut and
    // its stables in three volumes stepping down the slope (ridge 487.7; batches 2 and 1 and 0 of 11/1746/955, 239 m²),
    // the lowest of them OpenStreetMap's w1530560905. No photograph shows it (Mapillary has no views here; no web search
    // for an unnamed building): grey weathered logs over a rubble foot and a row of small windows with green shutters are
    // guessed after the alp huts round Davos.
    id: 'w328504826', name: 'the alp on the Sältenüebweg',
    exclude: [{ x: -123.9, z: 5795.4, r: 3 }, { x: -118.5, z: 5792.7, r: 3 }, { x: -116.8, z: 5790.1, r: 3 }],
    floor: 475.32, storey: 2.65, base: 474.27, colour: C.stone, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1530560905'],
    timber: { from: 477.97, colour: C.greyLogs },
    winUpTo: 477.97,
    parts: [
      { ring: [[-124.3, 5789.25], [-131.19, 5791.5], [-127.99, 5801.29], [-116.67, 5797.6], [-118.78, 5791.12]], roof: 0 },
      { ring: [[-116.67, 5797.6], [-112.78, 5796.38], [-115.99, 5786.54], [-124.3, 5789.25], [-118.78, 5791.12]], roof: 1 },
      { ring: [[-115.99, 5786.54], [-123.47, 5788.98], [-123.59, 5788.58], [-112.57, 5785.24], [-109.98, 5793.79], [-113.3, 5794.79]], top: 481.54 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-130.22, 487.74, 5797.7, -129.26, 487.74, 5797.39, -132.45, 485.6, 5790.86],
        [-125.56, 485.6, 5788.61, -132.45, 485.6, 5790.86, -125.25, 485.9, 5789.56],
        [-132.45, 485.6, 5790.86, -129.26, 487.74, 5797.39, -125.25, 485.9, 5789.56],
        [-124.3, 485.9, 5789.25, -125.25, 485.9, 5789.56, -123.22, 486.93, 5792.56],
        [-125.25, 485.9, 5789.56, -129.26, 487.74, 5797.39, -123.22, 486.93, 5792.56],
        [-129.26, 487.74, 5797.39, -117.94, 487.74, 5793.7, -123.22, 486.93, 5792.56],
        [-123.22, 486.93, 5792.56, -117.94, 487.74, 5793.7, -118.78, 486.93, 5791.12],
        [-117.83, 486.93, 5790.81, -118.78, 486.93, 5791.12, -116.99, 487.74, 5793.39],
        [-118.78, 486.93, 5791.12, -117.94, 487.74, 5793.7, -116.99, 487.74, 5793.39],
        [-116.99, 487.74, 5793.39, -117.94, 487.74, 5793.7, -115.41, 486.27, 5798.24],
        [-115.41, 486.27, 5798.24, -117.94, 487.74, 5793.7, -128.64, 486.26, 5802.55],
        [-117.94, 487.74, 5793.7, -129.26, 487.74, 5797.39, -128.64, 486.26, 5802.55],
        [-129.26, 487.74, 5797.39, -130.22, 487.74, 5797.7, -128.64, 486.26, 5802.55]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-115.41, 483.78, 5798.24, -115.37, 483.78, 5798.23, -116.67, 483.97, 5797.6],
        [-123.22, 485.27, 5792.56, -118.78, 485.27, 5791.12, -124.3, 484.24, 5789.25],
        [-125.25, 484.24, 5789.56, -124.3, 484.24, 5789.25, -125.56, 483.94, 5788.61],
        [-125.56, 483.94, 5788.61, -124.3, 484.24, 5789.25, -115.35, 483.94, 5785.28],
        [-124.3, 484.24, 5789.25, -118.78, 485.27, 5791.12, -115.35, 483.94, 5785.28],
        [-118.78, 485.27, 5791.12, -117.83, 485.27, 5790.81, -115.35, 483.94, 5785.28],
        [-117.83, 485.27, 5790.81, -114.91, 485.27, 5789.85, -115.35, 483.94, 5785.28],
        [-115.35, 483.94, 5785.28, -114.91, 485.27, 5789.85, -113.96, 485.27, 5789.54],
        [-122.06, 483.97, 5799.35, -121.75, 483.78, 5800.31, -121.11, 483.97, 5799.05],
        [-121.75, 483.78, 5800.31, -115.41, 483.78, 5798.24, -121.11, 483.97, 5799.05],
        [-121.11, 483.97, 5799.05, -115.41, 483.78, 5798.24, -116.67, 483.97, 5797.6],
        [-114.91, 485.27, 5789.85, -117.83, 485.27, 5790.81, -116.67, 483.97, 5797.6],
        [-116.67, 483.97, 5797.6, -117.83, 485.27, 5790.81, -118.78, 485.27, 5791.12],
        [-113.96, 485.27, 5789.54, -114.91, 485.27, 5789.85, -111.52, 483.77, 5797.03],
        [-114.91, 485.27, 5789.85, -116.67, 483.97, 5797.6, -111.52, 483.77, 5797.03],
        [-116.67, 483.97, 5797.6, -115.37, 483.78, 5798.23, -111.52, 483.77, 5797.03],
        [-115.37, 483.78, 5798.23, -115.4, 483.78, 5798.25, -111.52, 483.77, 5797.03]
      ]
    }],
    outline: [[-131.19, 5791.5], [-127.99, 5801.29], [-116.67, 5797.6], [-112.78, 5796.38], [-113.3, 5794.79], [-109.98, 5793.79], [-112.57, 5785.24], [-123.59, 5788.58], [-123.47, 5788.98]],
    doors: [
      { on: [[-127.99, 5801.29], [-116.67, 5797.6]], s: 5.95, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-119.7, 5792.36, 486.17]]
  },
  {
    // A stable of 1971–80 at Sertigerstrasse 12.1 (ridge 124.7; batch 0 of 11/1749/963, 69 m²). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): a concrete foot under larch boards and a wide
    // door are guessed after the barns of Clavadel (dark boards over a rubble foot, a hay door).
    id: 'w328504810', name: 'the stable at Sertigerstrasse 12.1',
    exclude: [{ x: 284.7, z: 4986.6, r: 3 }],
    floor: 114.12, storey: 2.65, base: 113.07, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 116.77, colour: C.larch },
    winUpTo: 116.77,
    parts: [
      { ring: [[283.58, 4992.56], [289.97, 4989.33], [285.68, 4980.68], [279.38, 4983.86]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [288.41, 124.74, 4984.51, 287.75, 124.74, 4984.85, 290.97, 121.94, 4989.67],
        [287.75, 124.74, 4984.85, 281.4, 124.74, 4988.05, 290.97, 121.94, 4989.67],
        [290.97, 121.94, 4989.67, 281.4, 124.74, 4988.05, 283.24, 121.94, 4993.57],
        [283.24, 121.94, 4993.57, 281.4, 124.74, 4988.05, 280.73, 124.74, 4988.39],
        [280.73, 124.74, 4988.39, 281.4, 124.74, 4988.05, 278.38, 121.94, 4983.53],
        [281.4, 124.74, 4988.05, 287.75, 124.74, 4984.85, 278.38, 121.94, 4983.53],
        [278.38, 121.94, 4983.53, 287.75, 124.74, 4984.85, 286.02, 121.94, 4979.67],
        [287.75, 124.74, 4984.85, 288.41, 124.74, 4984.51, 286.02, 121.94, 4979.67]
      ]
    }],
    outline: [[283.58, 4992.56], [289.97, 4989.33], [285.68, 4980.68], [279.38, 4983.86]],
    doors: [
      { on: [[279.38, 4983.86], [283.58, 4992.56]], s: 4.83, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // A barn of before 1919 at Sertigerstrasse 12.4 (ridge 162.4; batch 0 of 11/1749/960, 62 m²). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a hay door
    // are guessed after the barns of Clavadel (dark boards over a rubble foot, a hay door).
    id: 'w328504820', name: 'the barn at Sertigerstrasse 12.4',
    exclude: [{ x: 358.5, z: 5248.7, r: 3 }],
    floor: 151.31, storey: 3.05, base: 150.26, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 154.36, colour: C.barn },
    winUpTo: 154.36,
    parts: [
      { ring: [[358.24, 5243.18], [352.95, 5250.13], [358.41, 5254.29], [364.06, 5246.87]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [355.29, 162.36, 5252.54, 355.59, 162.36, 5252.14, 352.24, 160.59, 5250.22],
        [352.24, 160.59, 5250.22, 355.59, 162.36, 5252.14, 358.12, 160.59, 5242.51],
        [355.59, 162.36, 5252.14, 361.06, 162.36, 5244.97, 358.12, 160.59, 5242.51],
        [361.06, 162.36, 5244.97, 361.36, 162.36, 5244.57, 358.12, 160.59, 5242.51],
        [355.29, 162.36, 5252.54, 358.5, 160.92, 5254.99, 355.59, 162.36, 5252.14],
        [355.59, 162.36, 5252.14, 358.5, 160.92, 5254.99, 361.06, 162.36, 5244.97],
        [358.5, 160.92, 5254.99, 364.79, 160.92, 5246.75, 361.06, 162.36, 5244.97],
        [361.06, 162.36, 5244.97, 364.79, 160.92, 5246.75, 361.36, 162.36, 5244.57]
      ]
    }],
    outline: [[358.24, 5243.18], [352.95, 5250.13], [358.41, 5254.29], [364.06, 5246.87]],
    doors: [
      { on: [[358.24, 5243.18], [352.95, 5250.13]], s: 4.37, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[358.41, 5254.29], [364.06, 5246.87]], s: 4.66, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of 1986–90 at Sertigerstrasse 13 (three storeys in the register) under a saddle roof (ridge 136.2; batch 3
    // of 11/1749/962, 139 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): white render under a storey of larch boards, brown shutters and timber balconies to the valley are
    // guessed after the farms and chalets of Clavadel along the Sertigerstrasse and the Wytiweg (whitewashed ground floors
    // under dark logs or larch boards, shutters, timber balconies to the valley).
    id: 'w328504807', name: 'the house at Sertigerstrasse 13',
    exclude: [{ x: 377.8, z: 5042.1, r: 3 }],
    floor: 124.88, storey: 2.73, base: 123.83, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 130.34, colour: C.larch },
    parts: [
      { ring: [[376.3, 5038.49], [375.64, 5035.52], [370.27, 5036.59], [372.74, 5048.95], [385.27, 5046.45], [383.4, 5037.07]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [384.16, 136.2, 5040.88, 371.62, 136.2, 5043.38, 371.56, 133.55, 5050.71],
        [371.56, 133.55, 5050.71, 371.62, 136.2, 5043.38, 370.15, 136.2, 5043.67],
        [370.15, 136.2, 5043.67, 371.62, 136.2, 5043.38, 368.51, 132.83, 5035.41],
        [376.79, 132.83, 5033.76, 368.51, 132.83, 5035.41, 377.45, 134.05, 5036.73],
        [368.51, 132.83, 5035.41, 371.62, 136.2, 5043.38, 377.45, 134.05, 5036.73],
        [371.62, 136.2, 5043.38, 384.16, 136.2, 5040.88, 377.45, 134.05, 5036.73],
        [377.45, 134.05, 5036.73, 384.16, 136.2, 5040.88, 384.58, 134.05, 5035.31],
        [384.58, 134.05, 5035.31, 384.16, 136.2, 5040.88, 385.63, 136.2, 5040.59],
        [385.63, 136.2, 5040.59, 384.16, 136.2, 5040.88, 387.03, 133.55, 5047.63],
        [384.16, 136.2, 5040.88, 371.56, 133.55, 5050.71, 387.03, 133.55, 5047.63]
      ]
    }],
    outline: [[376.3, 5038.49], [375.64, 5035.52], [370.27, 5036.59], [372.74, 5048.95], [385.27, 5046.45], [383.4, 5037.07]],
    balconies: [
      { on: [[370.27, 5036.59], [372.74, 5048.95]], s0: 0.5, s1: 12, floors: [127.61, 130.34], depth: 1.3, rail: 'timber' },
      { on: [[370.27, 5036.59], [372.74, 5048.95]], s0: 5.25, s1: 8.5, floors: [133.07], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[372.74, 5048.95], [385.27, 5046.45]], s: 6.39, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[375.74, 5043.47, 137.1]]
  },
  {
    // The big stable of 1971–80 at Sertigerstrasse 13.1 (ridge 139.1; batch 5 of 11/1749/962, 358 m²). No photograph shows
    // it (Mapillary has no views here; no web search for an unnamed building): a concrete foot under larch boards, a row
    // of small windows and wide doors are guessed after the barns of Clavadel (dark boards over a rubble foot, a hay
    // door).
    id: 'w328504805', name: 'the stable at Sertigerstrasse 13.1',
    exclude: [{ x: 386.1, z: 5020, r: 3 }],
    floor: 126.5, storey: 2.98, base: 125.45, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 129.48, colour: C.larch },
    winUpTo: 129.48,
    parts: [
      { ring: [[395.51, 5031.21], [390.68, 5006.39], [376.74, 5009.1], [381.54, 5033.78]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [386.99, 139.07, 5032.78, 382.18, 139.07, 5008.04, 380.95, 136.64, 5034.65],
        [380.95, 136.64, 5034.65, 382.18, 139.07, 5008.04, 375.86, 136.64, 5008.51],
        [375.86, 136.64, 5008.51, 382.18, 139.07, 5008.04, 382.04, 139.07, 5007.31],
        [382.04, 139.07, 5007.31, 382.18, 139.07, 5008.04, 391.28, 135.54, 5005.51],
        [382.18, 139.07, 5008.04, 386.99, 139.07, 5032.78, 391.28, 135.54, 5005.51],
        [391.28, 135.54, 5005.51, 386.99, 139.07, 5032.78, 396.39, 135.53, 5031.81],
        [396.39, 135.53, 5031.81, 386.99, 139.07, 5032.78, 387.14, 139.07, 5033.51],
        [386.99, 139.07, 5032.78, 380.95, 136.64, 5034.65, 387.14, 139.07, 5033.51]
      ]
    }],
    outline: [[395.51, 5031.21], [390.68, 5006.39], [376.74, 5009.1], [381.54, 5033.78]],
    doors: [
      { on: [[395.51, 5031.21], [390.68, 5006.39]], s: 6.32, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true },
      { on: [[395.51, 5031.21], [390.68, 5006.39]], s: 18.96, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // A house of 1981–85 at Sertigerstrasse 15 (two storeys in the register) with a small annex on its east corner (ridge
    // 136.3; batches 0 of 11/1749/961, 6 of 11/1749/962, 117 m²). No photograph shows it (Mapillary has no views here; no
    // web search for an unnamed building): cream render under a storey of larch boards, green shutters and timber
    // balconies to the valley are guessed after the farms and chalets of Clavadel along the Sertigerstrasse and the
    // Wytiweg (whitewashed ground floors under dark logs or larch boards, shutters, timber balconies to the valley).
    id: 'w328504808', name: 'the house at Sertigerstrasse 15',
    exclude: [{ x: 395.2, z: 5111.4, r: 3 }, { x: 400.7, z: 5107.8, r: 3 }],
    floor: 123.88, storey: 2.69, base: 122.83, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 129.26, colour: C.larch },
    parts: [
      { ring: [[401.35, 5116.52], [396.82, 5117.72], [396.39, 5115.68], [391.46, 5116.99], [388.95, 5107.55], [398.3, 5105.06]], roof: 0 },
      { ring: [[398.55, 5105.98], [401.2, 5105.28], [402.42, 5109.82], [399.76, 5110.53]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [390.75, 132.81, 5118.22, 390.19, 135.42, 5112.23, 389.23, 135.42, 5112.49],
        [389.23, 135.42, 5112.49, 390.19, 135.42, 5112.23, 387.72, 132.77, 5106.84],
        [387.72, 132.77, 5106.84, 390.19, 135.42, 5112.23, 399.01, 132.77, 5103.83],
        [390.19, 135.42, 5112.23, 399.55, 135.42, 5109.74, 399.01, 132.77, 5103.83],
        [399.01, 132.77, 5103.83, 399.55, 135.42, 5109.74, 400.52, 135.42, 5109.49],
        [400.52, 135.42, 5109.49, 399.55, 135.42, 5109.74, 402.58, 131.88, 5117.22],
        [396.06, 131.88, 5118.96, 402.58, 131.88, 5117.22, 395.63, 132.81, 5116.92],
        [402.58, 131.88, 5117.22, 399.55, 135.42, 5109.74, 395.63, 132.81, 5116.92],
        [399.55, 135.42, 5109.74, 390.19, 135.42, 5112.23, 395.63, 132.81, 5116.92],
        [390.19, 135.42, 5112.23, 390.75, 132.81, 5118.22, 395.63, 132.81, 5116.92]
      ]
    }, {
      skin: 'roof',
      tris: [
        [399.76, 135.62, 5110.53, 401.9, 136.27, 5107.89, 399.25, 136.27, 5108.6],
        [399.25, 136.27, 5108.6, 401.9, 136.27, 5107.89, 398.55, 135.58, 5105.98],
        [398.42, 135.46, 5105.5, 398.55, 135.58, 5105.98, 401.56, 135.46, 5104.66],
        [398.55, 135.58, 5105.98, 401.9, 136.27, 5107.89, 401.56, 135.46, 5104.66],
        [401.56, 135.46, 5104.66, 401.9, 136.27, 5107.89, 402.38, 136.27, 5107.76],
        [402.38, 136.27, 5107.76, 401.9, 136.27, 5107.89, 403.03, 135.45, 5110.18],
        [401.9, 136.27, 5107.89, 399.76, 135.62, 5110.53, 403.03, 135.45, 5110.18],
        [399.76, 135.62, 5110.53, 399.89, 135.45, 5111.01, 403.03, 135.45, 5110.18]
      ]
    }],
    outline: [[398.3, 5105.06], [388.95, 5107.55], [391.46, 5116.99], [396.39, 5115.68], [396.82, 5117.72], [401.35, 5116.52], [399.76, 5110.53], [402.42, 5109.82], [401.2, 5105.28], [398.55, 5105.98]],
    balconies: [
      { on: [[388.95, 5107.55], [391.46, 5116.99]], s0: 0.5, s1: 9.25, floors: [126.57, 129.26], depth: 1.3, rail: 'timber' },
      { on: [[388.95, 5107.55], [391.46, 5116.99]], s0: 2.75, s1: 7, floors: [131.95], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[388.95, 5107.55], [391.46, 5116.99]], s: 4.88, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[393.41, 5112.31, 136.32]]
  },
  {
    // An old house of before 1919 at Wytiweg 5 (one storey and its attic in the register) under a saddle roof (ridge
    // 141.1; batch 2 of 11/1750/964, 69 m²). No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): a whitewashed stone ground floor under dark logs and green shutters are guessed after the farms
    // and chalets of Clavadel along the Sertigerstrasse and the Wytiweg (whitewashed ground floors under dark logs or
    // larch boards, shutters, timber balconies to the valley).
    id: 'w328504799', name: 'the house at Wytiweg 5',
    exclude: [{ x: 401.4, z: 4889.9, r: 3 }],
    floor: 132.76, storey: 3.3, base: 131.71, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 136.06, colour: C.logs },
    parts: [
      { ring: [[396.79, 4893.79], [405.97, 4893.7], [405.89, 4886.18], [396.71, 4886.27]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [406.88, 139.6, 4885.17, 405.93, 141.07, 4889.94, 406.93, 141.07, 4889.93],
        [406.93, 141.07, 4889.93, 405.93, 141.07, 4889.94, 406.98, 139.6, 4894.69],
        [405.93, 141.07, 4889.94, 396.75, 141.07, 4890.04, 406.98, 139.6, 4894.69],
        [406.98, 139.6, 4894.69, 396.75, 141.07, 4890.04, 395.8, 139.6, 4894.8],
        [395.8, 139.6, 4894.8, 396.75, 141.07, 4890.04, 395.75, 141.07, 4890.05],
        [395.75, 141.07, 4890.05, 396.75, 141.07, 4890.04, 395.7, 139.6, 4885.28],
        [396.75, 141.07, 4890.04, 405.93, 141.07, 4889.94, 395.7, 139.6, 4885.28],
        [405.93, 141.07, 4889.94, 406.88, 139.6, 4885.17, 395.7, 139.6, 4885.28]
      ]
    }],
    outline: [[396.79, 4893.79], [405.97, 4893.7], [405.89, 4886.18], [396.71, 4886.27]],
    doors: [
      { on: [[396.71, 4886.27], [396.79, 4893.79]], s: 3.76, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[403.01, 4889.07, 141.97]]
  },
  {
    // A shed of 2006–10 at Sertigerstrasse 13.2 under a roof of one pitch (ridge 133.1; batch 4 of 11/1750/962, 69 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): a concrete foot under
    // larch boards and a wide door are guessed.
    id: 'w328504806', name: 'the shed at Sertigerstrasse 13.2',
    exclude: [{ x: 404.7, z: 5043.2, r: 3 }],
    floor: 127.71, storey: 3.3, base: 126.66, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 131.01, colour: C.larch },
    winUpTo: 131.01,
    parts: [
      { ring: [[402.76, 5050.39], [407.69, 5050.02], [406.67, 5036.09], [401.74, 5036.45]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [402.29, 133.12, 5050.92, 408.23, 131.75, 5050.49, 401.2, 133.12, 5035.99],
        [401.2, 133.12, 5035.99, 408.23, 131.75, 5050.49, 407.14, 131.76, 5035.55]
      ]
    }],
    outline: [[402.76, 5050.39], [407.69, 5050.02], [406.67, 5036.09], [401.74, 5036.45]],
    doors: [
      { on: [[401.74, 5036.45], [402.76, 5050.39]], s: 6.99, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // A farmhouse of before 1919 at Sertigerstrasse 14 (two storeys in the register) of two volumes, the house and its
    // higher stable (ridge 176.6; batches 1 and 0 of 11/1750/959, 109 m²). No photograph shows it (Mapillary has no views
    // here; no web search for an unnamed building): a whitewashed stone ground floor under dark logs, brown shutters and a
    // carved balcony to the valley are guessed after the farms and chalets of Clavadel along the Sertigerstrasse and the
    // Wytiweg (whitewashed ground floors under dark logs or larch boards, shutters, timber balconies to the valley).
    id: 'w328504824', name: 'the farmhouse at Sertigerstrasse 14',
    exclude: [{ x: 422.2, z: 5402.3, r: 3 }, { x: 416.8, z: 5403.3, r: 3 }],
    floor: 162.42, storey: 3.08, base: 161.37, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 165.5, colour: C.logs },
    parts: [
      { ring: [[416.57, 5406.76], [429.03, 5404.43], [427.81, 5397.86], [418.68, 5399.52]], roof: 0 },
      { ring: [[414.83, 5407.09], [413.6, 5400.45], [418.68, 5399.5], [419.92, 5406.14]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [415.58, 172.13, 5406.95, 415.77, 171.87, 5407.93, 416.57, 172.13, 5406.76],
        [415.77, 171.87, 5407.93, 421.08, 171.87, 5406.94, 416.57, 172.13, 5406.76],
        [416.57, 172.13, 5406.76, 421.08, 171.87, 5406.94, 419.92, 172.13, 5406.14],
        [419.92, 172.13, 5406.14, 421.08, 171.87, 5406.94, 419.36, 172.94, 5403.14],
        [421.08, 171.87, 5406.94, 428.48, 172.94, 5401.44, 419.36, 172.94, 5403.14],
        [419.36, 172.94, 5403.14, 428.48, 172.94, 5401.44, 418.68, 172.03, 5399.52],
        [414.16, 171.78, 5399.33, 414.35, 172.03, 5400.31, 417.95, 171.78, 5398.62],
        [414.35, 172.03, 5400.31, 418.68, 172.03, 5399.5, 417.95, 171.78, 5398.62],
        [417.95, 171.78, 5398.62, 418.68, 172.03, 5399.5, 428.61, 171.8, 5396.7],
        [418.68, 172.03, 5399.52, 428.48, 172.94, 5401.44, 428.61, 171.8, 5396.7],
        [428.61, 171.8, 5396.7, 428.48, 172.94, 5401.44, 429.46, 172.94, 5401.26],
        [429.46, 172.94, 5401.26, 428.48, 172.94, 5401.44, 430.2, 171.87, 5405.23],
        [428.48, 172.94, 5401.44, 421.08, 171.87, 5406.94, 430.2, 171.87, 5405.23],
        [418.68, 172.03, 5399.5, 418.68, 172.03, 5399.52, 428.61, 171.8, 5396.7]
      ]
    }, {
      skin: 'slate',
      tris: [
        [419.3, 176.59, 5402.86, 414.22, 176.59, 5403.81, 421.08, 175.41, 5406.94],
        [421.08, 175.41, 5406.94, 414.22, 176.59, 5403.81, 414.03, 175.41, 5408.25],
        [414.03, 175.41, 5408.25, 414.22, 176.59, 5403.81, 413.24, 176.59, 5403.99],
        [413.24, 176.59, 5403.99, 414.22, 176.59, 5403.81, 412.43, 175.41, 5399.65],
        [412.43, 175.41, 5399.65, 414.22, 176.59, 5403.81, 419.48, 175.41, 5398.34],
        [414.22, 176.59, 5403.81, 419.3, 176.59, 5402.86, 419.48, 175.41, 5398.34],
        [419.48, 175.41, 5398.34, 419.3, 176.59, 5402.86, 420.29, 176.59, 5402.68],
        [419.3, 176.59, 5402.86, 421.08, 175.41, 5406.94, 420.29, 176.59, 5402.68]
      ]
    }],
    outline: [[429.03, 5404.43], [427.81, 5397.86], [418.68, 5399.5], [413.6, 5400.45], [414.83, 5407.09]],
    balconies: [
      { on: [[429.03, 5404.43], [427.81, 5397.86]], s0: 0.5, s1: 6, floors: [165.5, 168.58], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[418.68, 5399.5], [413.6, 5400.45]], s: 2.58, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[423.06, 5403.37, 173.84]]
  },
  {
    // A barn of before 1919 at Wytiweg 3.2 with a lean-to on its west (ridge 151.1; batches 4 and 2 of 11/1750/963, 62
    // m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a
    // rubble foot and a hay door are guessed after the barns of Clavadel (dark boards over a rubble foot, a hay door).
    id: 'w328504800', name: 'the barn at Wytiweg 3.2',
    exclude: [{ x: 450.1, z: 4908.6, r: 3 }, { x: 445.1, z: 4907.8, r: 3 }],
    floor: 141, storey: 2.9, base: 139.95, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 143.9, colour: C.barn },
    winUpTo: 143.9,
    parts: [
      { ring: [[447.33, 4912.82], [454.08, 4911.73], [452.92, 4904.5], [446.17, 4905.59]], roof: 0 },
      { ring: [[443.31, 4905.9], [446.18, 4905.62], [446.83, 4909.69], [443.7, 4909.99]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [453.33, 150, 4903.93, 453.45, 151.06, 4907.8, 453.94, 151.06, 4907.72],
        [453.94, 151.06, 4907.72, 453.45, 151.06, 4907.8, 454.65, 149.95, 4912.15],
        [454.65, 149.95, 4912.15, 453.45, 151.06, 4907.8, 446.92, 149.95, 4913.39],
        [453.45, 151.06, 4907.8, 446.7, 151.06, 4908.89, 446.92, 149.95, 4913.39],
        [446.92, 149.95, 4913.39, 446.7, 151.06, 4908.89, 446.21, 151.06, 4908.97],
        [446.21, 151.06, 4908.97, 446.7, 151.06, 4908.89, 445.6, 150, 4905.17],
        [446.7, 151.06, 4908.89, 453.45, 151.06, 4907.8, 445.6, 150, 4905.17],
        [453.45, 151.06, 4907.8, 453.33, 150, 4903.93, 445.6, 150, 4905.17]
      ]
    }, {
      skin: 'slate',
      tris: [
        [446.18, 147.18, 4905.62, 443.31, 146.88, 4905.9, 446.25, 147.19, 4906.12],
        [446.83, 147.21, 4909.69, 446.75, 147.21, 4909.19, 443.7, 146.88, 4909.99],
        [446.75, 147.21, 4909.19, 446.25, 147.19, 4906.12, 443.7, 146.88, 4909.99],
        [446.25, 147.19, 4906.12, 443.31, 146.88, 4905.9, 443.7, 146.88, 4909.99]
      ]
    }],
    outline: [[447.33, 4912.82], [454.08, 4911.73], [452.92, 4904.5], [446.17, 4905.59], [446.17, 4905.62], [443.31, 4905.9], [443.7, 4909.99], [446.83, 4909.69]],
    doors: [
      { on: [[447.33, 4912.82], [454.08, 4911.73]], s: 3.42, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[454.08, 4911.73], [452.92, 4904.5]], s: 3.66, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of before 1919 at Sertigerstrasse 12.5 (ridge 148.5; batch 1 of 11/1750/960, 61 m²). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a hay door
    // are guessed after the barns of Clavadel (dark boards over a rubble foot, a hay door).
    id: 'w328504822', name: 'the barn at Sertigerstrasse 12.5',
    exclude: [{ x: 452.3, z: 5251.1, r: 3 }],
    floor: 138.27, storey: 2.88, base: 137.22, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 141.15, colour: C.barn },
    winUpTo: 141.15,
    parts: [
      { ring: [[451.39, 5256.66], [457.86, 5250.88], [453.15, 5245.62], [446.68, 5251.41]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [455.86, 148.49, 5247.9, 455.49, 148.49, 5248.23, 458.56, 147.09, 5250.92],
        [458.56, 147.09, 5250.92, 455.49, 148.49, 5248.23, 451.35, 147.09, 5257.37],
        [455.49, 148.49, 5248.23, 449.02, 148.49, 5254.02, 451.35, 147.09, 5257.37],
        [451.35, 147.09, 5257.37, 449.02, 148.49, 5254.02, 448.65, 148.49, 5254.35],
        [448.65, 148.49, 5254.35, 449.02, 148.49, 5254.02, 445.98, 147.09, 5251.37],
        [445.98, 147.09, 5251.37, 449.02, 148.49, 5254.02, 453.19, 147.09, 5244.91],
        [449.02, 148.49, 5254.02, 455.49, 148.49, 5248.23, 453.19, 147.09, 5244.91],
        [455.49, 148.49, 5248.23, 455.86, 148.49, 5247.9, 453.19, 147.09, 5244.91]
      ]
    }],
    outline: [[451.39, 5256.66], [457.86, 5250.88], [453.15, 5245.62], [446.68, 5251.41]],
    doors: [
      { on: [[457.86, 5250.88], [453.15, 5245.62]], s: 3.53, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[453.15, 5245.62], [446.68, 5251.41]], s: 4.34, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The stable at Wytiweg 7.1 (Stall in the register, before 1919, three storeys: a rubble stable under a high hay barn;
    // ridge 156.6; batches 6 and 1 and 0 and 8 and 3 of 11/1750/962, 274 m²); the survey's slabs at the ground on its east
    // (its yard) are taken out with it, nothing drawn. No photograph shows it (Mapillary has no views here; no web search
    // could be made this round): dark boards over a rubble foot and hay doors are guessed after the barns of Clavadel
    // (dark boards over a rubble foot, a hay door).
    id: 'w328504797', name: 'the stable at Wytiweg 7.1',
    exclude: [{ x: 485.1, z: 5044.6, r: 3 }, { x: 492.8, z: 5050.1, r: 3 }, { x: 494.6, z: 5045.3, r: 3 }],
    floor: 143.63, storey: 3.3, base: 142.58, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 146.93, colour: C.barn },
    winUpTo: 146.93,
    parts: [
      { ring: [[485.46, 5034.7], [495.05, 5046.73], [484.16, 5054.63], [475.07, 5042.45]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [479.79, 156.63, 5037.99, 480.24, 156.63, 5038.59, 485.59, 153.81, 5033.66],
        [480.24, 156.63, 5038.59, 489.39, 156.63, 5050.84, 485.59, 153.81, 5033.66],
        [485.59, 153.81, 5033.66, 489.39, 156.63, 5050.84, 496.13, 153.6, 5046.88],
        [496.13, 153.6, 5046.88, 489.39, 156.63, 5050.84, 489.83, 156.63, 5051.44],
        [489.83, 156.63, 5051.44, 489.39, 156.63, 5050.84, 484, 154.13, 5055.67],
        [489.39, 156.63, 5050.84, 480.24, 156.63, 5038.59, 484, 154.13, 5055.67],
        [484, 154.13, 5055.67, 480.24, 156.63, 5038.59, 474.02, 154.13, 5042.3],
        [480.24, 156.63, 5038.59, 479.79, 156.63, 5037.99, 474.02, 154.13, 5042.3]
      ]
    }],
    outline: [[485.46, 5034.7], [495.05, 5046.73], [484.16, 5054.63], [475.07, 5042.45]],
    doors: [
      { on: [[495.05, 5046.73], [485.46, 5034.7]], s: 7.69, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of before 1919 at Sertigerstrasse 14.1 (ridge 148.5; batch 0 of 11/1750/960, 42 m²). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a hay door
    // are guessed after the barns of Clavadel (dark boards over a rubble foot, a hay door).
    id: 'w328504823', name: 'the barn at Sertigerstrasse 14.1',
    exclude: [{ x: 501.5, z: 5297.2, r: 3 }],
    floor: 138.72, storey: 2.7, base: 137.67, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 141.42, colour: C.barn },
    winUpTo: 141.42,
    parts: [
      { ring: [[499.27, 5301.3], [505.3, 5299.81], [503.65, 5293.17], [497.62, 5294.67]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [498.39, 148.48, 5297.79, 504.42, 148.48, 5296.29, 496.71, 146.86, 5294.12],
        [496.71, 146.86, 5294.12, 504.42, 148.48, 5296.29, 504.2, 146.86, 5292.26],
        [504.2, 146.86, 5292.26, 504.42, 148.48, 5296.29, 505.15, 148.48, 5296.11],
        [505.15, 148.48, 5296.11, 504.42, 148.48, 5296.29, 506.21, 146.93, 5300.36],
        [506.21, 146.93, 5300.36, 504.42, 148.48, 5296.29, 498.72, 146.93, 5302.21],
        [504.42, 148.48, 5296.29, 498.39, 148.48, 5297.79, 498.72, 146.93, 5302.21],
        [498.72, 146.93, 5302.21, 498.39, 148.48, 5297.79, 497.67, 148.48, 5297.97],
        [498.39, 148.48, 5297.79, 496.71, 146.86, 5294.12, 497.67, 148.48, 5297.97]
      ]
    }],
    outline: [[499.27, 5301.3], [505.3, 5299.81], [503.65, 5293.17], [497.62, 5294.67]],
    doors: [
      { on: [[505.3, 5299.81], [503.65, 5293.17]], s: 3.42, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of 1961–70 at Wytiweg 1 (two storeys in the register) under a saddle roof (ridge 161.8; batch 1 of
    // 11/1750/963, 87 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // off-white render under a storey of larch boards, brown shutters and timber balconies to the valley are guessed after
    // the farms and chalets of Clavadel along the Sertigerstrasse and the Wytiweg (whitewashed ground floors under dark
    // logs or larch boards, shutters, timber balconies to the valley).
    id: 'w328504803', name: 'the house at Wytiweg 1',
    exclude: [{ x: 507.9, z: 4924.3, r: 3 }],
    floor: 152.34, storey: 3.3, base: 151.29, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 155.64, colour: C.larch },
    parts: [
      { ring: [[508.6, 4931.72], [514.21, 4927.88], [508.69, 4919.83], [509.66, 4919.09], [508.22, 4917], [501.61, 4921.53]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [505.15, 161.85, 4926.7, 510.76, 161.85, 4922.85, 509.72, 160.89, 4920],
        [509.72, 160.89, 4920, 510.76, 161.85, 4922.85, 511.38, 161.85, 4922.43],
        [511.38, 161.85, 4922.43, 510.76, 161.85, 4922.85, 515.25, 160.15, 4928.07],
        [510.76, 161.85, 4922.85, 505.15, 161.85, 4926.7, 515.25, 160.15, 4928.07],
        [515.25, 160.15, 4928.07, 505.15, 161.85, 4926.7, 508.4, 160.15, 4932.77],
        [508.4, 160.15, 4932.77, 505.15, 161.85, 4926.7, 504.53, 161.85, 4927.12],
        [504.53, 161.85, 4927.12, 505.15, 161.85, 4926.7, 500.56, 159.56, 4921.33],
        [505.15, 161.85, 4926.7, 509.72, 160.89, 4920, 500.56, 159.56, 4921.33],
        [500.56, 159.56, 4921.33, 509.72, 160.89, 4920, 508.42, 159.56, 4915.95],
        [508.42, 159.56, 4915.95, 509.72, 160.89, 4920, 510.68, 160.87, 4919.26]
      ]
    }],
    outline: [[508.6, 4931.72], [514.21, 4927.88], [508.69, 4919.83], [509.66, 4919.09], [508.22, 4917], [501.61, 4921.53]],
    balconies: [
      { on: [[501.61, 4921.53], [508.6, 4931.72]], s0: 0.5, s1: 11.75, floors: [155.64], depth: 1.3, rail: 'timber' },
      { on: [[501.61, 4921.53], [508.6, 4931.72]], s0: 5, s1: 8, floors: [158.94], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[508.6, 4931.72], [514.21, 4927.88]], s: 3.4, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[508.47, 4923.33, 162.75]]
  },
  {
    // A garage of 2006–10 at Sertigerstrasse 15.1 under a flat roof (ridge 133.0; batch 1 of 11/1750/961, 66 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): white render, two grey
    // garage doors to the lane are guessed.
    id: 'w328504794', name: 'the garage at Sertigerstrasse 15.1',
    exclude: [{ x: 508, z: 5176.3, r: 3 }],
    floor: 128.71, storey: 3.3, base: 127.66, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: 132.01,
    parts: [
      { ring: [[501.21, 5177.68], [502.21, 5172.58], [514.71, 5175.01], [513.71, 5180.12]], top: 133.02 }
    ],
    roofs: [],
    outline: [[501.21, 5177.68], [502.21, 5172.58], [514.71, 5175.01], [513.71, 5180.12]],
    doors: [
      { on: [[513.71, 5180.12], [514.71, 5175.01]], s: 1.3, w: 2, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[513.71, 5180.12], [514.71, 5175.01]], s: 3.91, w: 2, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A farmhouse of before 1919 at Wytiweg 8 (Einfamilienhaus in the register, two storeys) with a lower wing on its west
    // (ridge 159.7; batches 10 and 2 of 11/1750/962, 171 m²). No photograph shows it (Mapillary has no views here; no web
    // search could be made this round): a whitewashed stone ground floor under dark logs, green shutters and a carved
    // balcony to the valley are guessed after the farms and chalets of Clavadel along the Sertigerstrasse and the Wytiweg
    // (whitewashed ground floors under dark logs or larch boards, shutters, timber balconies to the valley).
    id: 'w328504796', name: 'the farmhouse at Wytiweg 8',
    exclude: [{ x: 521.4, z: 5047.7, r: 3 }, { x: 514.2, z: 5046.7, r: 3 }],
    floor: 147.74, storey: 3.19, base: 146.69, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 150.93, colour: C.logs },
    parts: [
      { ring: [[523.54, 5039.16], [529.79, 5045.03], [519.27, 5056.23], [513.02, 5050.36]], roof: 0 },
      { ring: [[513.3, 5050.06], [509.96, 5046.93], [515.77, 5040.75], [519.1, 5043.89]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [526.82, 159.39, 5042.24, 516.3, 159.39, 5053.44, 531.21, 157.29, 5044.99],
        [531.21, 157.29, 5044.99, 516.3, 159.39, 5053.44, 519.32, 157.29, 5057.65],
        [519.32, 157.29, 5057.65, 516.3, 159.39, 5053.44, 515.62, 159.39, 5054.17],
        [512.57, 157.29, 5049.38, 511.61, 157.29, 5050.4, 513.21, 157.63, 5049.98],
        [511.61, 157.29, 5050.4, 515.62, 159.39, 5054.17, 513.21, 157.63, 5049.98],
        [513.21, 157.63, 5049.98, 515.62, 159.39, 5054.17, 513.39, 157.67, 5049.96],
        [515.62, 159.39, 5054.17, 516.3, 159.39, 5053.44, 513.39, 157.67, 5049.96],
        [513.39, 157.67, 5049.96, 516.3, 159.39, 5053.44, 518.87, 159.06, 5049.44],
        [518.87, 159.06, 5049.44, 516.3, 159.39, 5053.44, 519.04, 159.06, 5049.26],
        [516.3, 159.39, 5053.44, 526.82, 159.39, 5042.24, 519.04, 159.06, 5049.26],
        [519.04, 159.06, 5049.26, 526.82, 159.39, 5042.24, 519.05, 157.67, 5043.94],
        [519.05, 157.67, 5043.94, 526.82, 159.39, 5042.24, 519.05, 157.65, 5043.84],
        [518.37, 157.29, 5043.2, 519.05, 157.65, 5043.84, 523.5, 157.29, 5037.74],
        [519.05, 157.65, 5043.84, 526.82, 159.39, 5042.24, 523.5, 157.29, 5037.74],
        [523.5, 157.29, 5037.74, 526.82, 159.39, 5042.24, 527.51, 159.39, 5041.51],
        [526.82, 159.39, 5042.24, 531.21, 157.29, 5044.99, 527.51, 159.39, 5041.51]
      ]
    }, {
      skin: 'slate',
      tris: [
        [519.05, 158.3, 5043.94, 512.97, 159.73, 5043.73, 519.04, 159.69, 5049.26],
        [512.97, 159.73, 5043.73, 518.96, 159.73, 5049.35, 519.04, 159.69, 5049.26],
        [518.96, 159.73, 5049.35, 512.97, 159.73, 5043.73, 518.87, 159.69, 5049.44],
        [518.87, 159.69, 5049.44, 512.97, 159.73, 5043.73, 513.39, 158.3, 5049.96],
        [516.4, 158.12, 5053.53, 513.02, 158.12, 5050.36, 515.99, 157.92, 5053.97],
        [515.99, 157.92, 5053.97, 513.02, 158.12, 5050.36, 508.55, 157.92, 5046.98],
        [513.02, 158.12, 5050.36, 513.3, 158.26, 5050.06, 508.55, 157.92, 5046.98],
        [513.3, 158.26, 5050.06, 513.39, 158.3, 5049.96, 508.55, 157.92, 5046.98],
        [513.39, 158.3, 5049.96, 512.97, 159.73, 5043.73, 508.55, 157.92, 5046.98],
        [508.55, 157.92, 5046.98, 512.97, 159.73, 5043.73, 512.24, 159.73, 5043.04],
        [512.24, 159.73, 5043.04, 512.97, 159.73, 5043.73, 515.72, 157.92, 5039.34],
        [512.97, 159.73, 5043.73, 519.05, 158.3, 5043.94, 515.72, 157.92, 5039.34],
        [519.05, 158.3, 5043.94, 519.1, 158.28, 5043.89, 515.72, 157.92, 5039.34],
        [519.1, 158.28, 5043.89, 519.78, 157.92, 5043.16, 515.72, 157.92, 5039.34]
      ]
    }],
    outline: [[513.02, 5050.36], [519.27, 5056.23], [529.79, 5045.03], [523.54, 5039.16], [519.1, 5043.89], [515.77, 5040.75], [509.96, 5046.93], [513.3, 5050.06]],
    balconies: [
      { on: [[513.02, 5050.36], [519.27, 5056.23]], s0: 0.5, s1: 8, floors: [150.93, 154.12], depth: 1.1, rail: 'carved' },
      { on: [[509.96, 5046.93], [513.3, 5050.06]], s0: 0.5, s1: 4, floors: [150.93, 154.12], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[513.02, 5050.36], [519.27, 5056.23]], s: 4.29, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[520.44, 5050.36, 160.29]]
  },
  {
    // A house of 1981–85 at Wytiweg 6 (three storeys in the register) under a saddle roof (ridge 154.2; batch 9 of
    // 11/1750/962, 177 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // pale pink render under a storey of larch boards, green shutters and timber balconies to the valley are guessed after
    // the farms and chalets of Clavadel along the Sertigerstrasse and the Wytiweg (whitewashed ground floors under dark
    // logs or larch boards, shutters, timber balconies to the valley).
    id: 'w328504795', name: 'the house at Wytiweg 6',
    exclude: [{ x: 530.9, z: 5094.1, r: 3 }],
    floor: 139.72, storey: 2.96, base: 138.67, colour: C.palePink, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 148.6, colour: C.larch },
    parts: [
      { ring: [[529.98, 5103.74], [540.3, 5092.36], [531.74, 5084.61], [521.43, 5095.98]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [525.59, 154.16, 5099.75, 535.9, 154.16, 5088.38, 531.64, 151.36, 5082.49],
        [531.64, 151.36, 5082.49, 535.9, 154.16, 5088.38, 536.91, 154.16, 5087.27],
        [536.91, 154.16, 5087.27, 535.9, 154.16, 5088.38, 542.42, 151.36, 5092.26],
        [542.42, 151.36, 5092.26, 535.9, 154.16, 5088.38, 530.09, 151.36, 5105.86],
        [535.9, 154.16, 5088.38, 525.59, 154.16, 5099.75, 530.09, 151.36, 5105.86],
        [530.09, 151.36, 5105.86, 525.59, 154.16, 5099.75, 524.58, 154.16, 5100.87],
        [524.58, 154.16, 5100.87, 525.59, 154.16, 5099.75, 519.31, 151.36, 5096.08],
        [525.59, 154.16, 5099.75, 531.64, 151.36, 5082.49, 519.31, 151.36, 5096.08]
      ]
    }],
    outline: [[529.98, 5103.74], [540.3, 5092.36], [531.74, 5084.61], [521.43, 5095.98]],
    balconies: [
      { on: [[521.43, 5095.98], [529.98, 5103.74]], s0: 0.5, s1: 11, floors: [142.68, 145.64, 148.6], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[521.43, 5095.98], [529.98, 5103.74]], s: 5.77, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[531.93, 5091.43, 155.06]]
  },
  {
    // The Haus zum Hof at Wytiweg 2 (1991–95, four storeys in the register) under a saddle roof (ridge 142.5; batch 0 of
    // 11/1750/961, 180 m²). No photograph shows it (Mapillary has no views here; no web search could be made this round):
    // cream render under a storey of larch boards, brown shutters and timber balconies to the valley are guessed after the
    // farms and chalets of Clavadel along the Sertigerstrasse and the Wytiweg (whitewashed ground floors under dark logs
    // or larch boards, shutters, timber balconies to the valley).
    id: 'w328504793', name: 'the Haus zum Hof',
    exclude: [{ x: 541.7, z: 5177.7, r: 3 }],
    floor: 129.45, storey: 3.02, base: 128.4, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 135.49, colour: C.larch },
    parts: [
      { ring: [[543.83, 5187.84], [551.01, 5179.57], [537.37, 5167.74], [532.26, 5173.63], [536.57, 5177.1], [534.38, 5179.63]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [546.24, 142.48, 5174.11, 545.59, 142.48, 5174.87, 552.42, 139.68, 5179.47],
        [545.59, 142.48, 5174.87, 538.41, 142.48, 5183.13, 552.42, 139.68, 5179.47],
        [552.42, 139.68, 5179.47, 538.41, 142.48, 5183.13, 543.93, 139.68, 5189.25],
        [543.93, 139.68, 5189.25, 538.41, 142.48, 5183.13, 537.76, 142.48, 5183.89],
        [537.76, 142.48, 5183.89, 538.41, 142.48, 5183.13, 532.96, 140.38, 5179.73],
        [532.96, 140.38, 5179.73, 538.41, 142.48, 5183.13, 535.14, 140.38, 5177.23],
        [538.41, 142.48, 5183.13, 545.59, 142.48, 5174.87, 535.14, 140.38, 5177.23],
        [530.82, 138.55, 5173.76, 535.14, 140.38, 5177.23, 537.27, 138.55, 5166.33],
        [535.14, 140.38, 5177.23, 545.59, 142.48, 5174.87, 537.27, 138.55, 5166.33],
        [545.59, 142.48, 5174.87, 546.24, 142.48, 5174.11, 537.27, 138.55, 5166.33]
      ]
    }],
    outline: [[543.83, 5187.84], [551.01, 5179.57], [537.37, 5167.74], [532.26, 5173.63], [536.57, 5177.1], [534.38, 5179.63]],
    balconies: [
      { on: [[532.26, 5173.63], [536.57, 5177.1]], s0: 0.5, s1: 5, floors: [135.49], depth: 1.3, rail: 'timber' },
      { on: [[534.38, 5179.63], [543.83, 5187.84]], s0: 1.25, s1: 12, floors: [132.47], depth: 1.3, rail: 'timber' },
      { on: [[534.38, 5179.63], [543.83, 5187.84]], s0: 0.5, s1: 12, floors: [135.49], depth: 1.3, rail: 'timber' },
      { on: [[534.38, 5179.63], [543.83, 5187.84]], s0: 1, s1: 9.5, floors: [138.51], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[532.26, 5173.63], [536.57, 5177.1]], s: 2.77, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[542.59, 5176.94, 143.38]]
  },
  {
    // The annex of the house at Wytiweg 6 (1981–85 in the register) beside it (ridge 149.8; batch 7 of 11/1750/962, 49
    // m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): pale pink render
    // under larch boards, as its house, and a garage door are guessed.
    id: 'w1530560899', name: 'the annex of Wytiweg 6',
    exclude: [{ x: 541.3, z: 5091.2, r: 3 }],
    floor: 143.28, storey: 2.65, base: 142.23, colour: C.palePink, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 145.93, colour: C.larch },
    parts: [
      { ring: [[546.54, 5092.42], [539.59, 5086.11], [536.07, 5090], [543.02, 5096.3]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [536.16, 149.81, 5088.78, 536.71, 149.81, 5089.28, 539.54, 148.18, 5085.05],
        [539.54, 148.18, 5085.05, 536.71, 149.81, 5089.28, 547.6, 148.18, 5092.37],
        [536.71, 149.81, 5089.28, 543.67, 149.81, 5095.59, 547.6, 148.18, 5092.37],
        [547.6, 148.18, 5092.37, 543.67, 149.81, 5095.59, 544.22, 149.81, 5096.09],
        [544.22, 149.81, 5096.09, 543.67, 149.81, 5095.59, 543.07, 149.18, 5097.36],
        [543.67, 149.81, 5095.59, 536.71, 149.81, 5089.28, 543.07, 149.18, 5097.36],
        [543.07, 149.18, 5097.36, 536.71, 149.81, 5089.28, 535.01, 149.18, 5090.05],
        [536.71, 149.81, 5089.28, 536.16, 149.81, 5088.78, 535.01, 149.18, 5090.05]
      ]
    }],
    outline: [[546.54, 5092.42], [539.59, 5086.11], [536.07, 5090], [543.02, 5096.3]],
    doors: [
      { on: [[536.07, 5090], [543.02, 5096.3]], s: 4.69, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  }
];
lowerHouses('inneralpstrasse', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

/**
 * The buildings the survey has under today's ground (the terrain model runs over them): their batches taken out, their
 * OpenStreetMap footprints given no walls (js/landmarks.js), nothing drawn
 */
export const BURIED = [
  { id: 'w1530580544', name: 'the underground garage by Sertigerstrasse 13.1', exclude: [{ x: 381.4, z: 5003.6, r: 3 }] }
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
  inneralp: [-3140, 345, 11455, -3170, 316, 11412],
  inneralpTop: [-3000, 385, 11700, -3030, 366, 11730],
  clavadel: [470, 160, 5020, 500, 148, 5050],
  wytiweg: [560, 150, 5130, 535, 142, 5095],
  sertigerstrasse: [355, 145, 5075, 380, 132, 5040],
  alpNova: [-7985, 615, 7945, -8010, 604, 7915]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
