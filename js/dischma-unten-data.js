// The houses of the lower Dischma above Davos Dorf, its farms and hamlets, and of the alps round it (js/dischma-unten.js),
// grouped by hamlet: the barns of the Dischmaweg; the three-part house at Dischmastrasse 81 and its horse stable; the farm at
// Dischmastrasse 68 with its stable and barns; the farmhouses at 68 and 83a, the old schoolhouse at 83 and the barns round
// them; the farm building at 70.1, the Berghof at 70, the log cabin at 72 and the goods ropeway's valley station at 72a; the
// Hof Dischma at 85; Büdemji at 76, the farmhouse at 78 and its stable; the Hof at 87 with its stable and shed, the houses at
// 87a, 89 and 91; Lärchenegg at 93 and the holiday houses up to 101; the barns of the Bärgalpweg; the huts of Ischlag, the
// Bärgalp and the Stillbergalp; and on the Jakobshorn the Bergrestaurant Jatzhütte and its hut: the round's
// buildings (ye-a … ye-zu) by hand in one module, with the neighbours their batches hold. Each its surveyed volumes, its roofs
// and its look.
// Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
//
// Photographs: Mapillary has no street view of any of these buildings, and no web image search could be run this round. All
// of them are built in their hamlet's style (the Walser farmhouses, the barns, the holiday chalets and the alp huts of the
// Dischma) and each one's note says what is guessed.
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
  concrete: [0.3, 0.29, 0.27], falunRed: [0.42, 0.07, 0.03],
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
    // A small hut of 1996–2000 at Jakobshorn 5.4 above the Jatzhütte (ridge 947.3; batch 1 of 11/1758/979, 21 m²), a tall
    // narrow volume under a saddle roof. No photograph shows it (Mapillary has no views up the Dischma; no web search
    // could be run this round): grey boards over a rubble foot and a single row of small windows are guessed after the
    // huts and stables of the Davos alps (grey weathered logs and boards on rubble feet, roofs of grey slabs).
    id: 'w633724389', name: 'the hut at Jakobshorn 5.4',
    exclude: [{ x: 1750.4, z: 3201.8, r: 3 }],
    floor: 939.44, storey: 2.65, base: 938.39, colour: C.concrete, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 942.09, colour: C.greyLogs },
    winUpTo: 942.09,
    parts: [
      { ring: [[1753.85, 3201.14], [1747.77, 3199.41], [1746.85, 3202.67], [1752.92, 3204.4]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1750.93, 947.3, 3200.05, 1750.87, 947.3, 3200.29, 1754.16, 944.73, 3200.97],
        [1750.87, 947.3, 3200.29, 1749.94, 947.3, 3203.55, 1754.16, 944.73, 3200.97],
        [1754.16, 944.73, 3200.97, 1749.94, 947.3, 3203.55, 1753.09, 944.73, 3204.7],
        [1753.09, 944.73, 3204.7, 1749.94, 947.3, 3203.55, 1749.87, 947.3, 3203.79],
        [1749.87, 947.3, 3203.79, 1749.94, 947.3, 3203.55, 1746.54, 945.15, 3202.84],
        [1746.54, 945.15, 3202.84, 1749.94, 947.3, 3203.55, 1747.6, 945.15, 3199.1],
        [1749.94, 947.3, 3203.55, 1750.87, 947.3, 3200.29, 1747.6, 945.15, 3199.1],
        [1750.87, 947.3, 3200.29, 1750.93, 947.3, 3200.05, 1747.6, 945.15, 3199.1]
      ]
    }],
    outline: [[1753.85, 3201.14], [1747.77, 3199.41], [1746.85, 3202.67], [1752.92, 3204.4]],
    doors: [
      { on: [[1753.85, 3201.14], [1747.77, 3199.41]], s: 3.16, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // The mountain restaurant Jatzhütte at Jakobshorn 5 (2011–15 in the GWR, Swiss building register, two storeys; ridge
    // 954.0; batches 6 and 5 and 4 and 3 and 2 of 11/1758/979, 557 m²), on the Jatz below the Jakobshorn's top, five
    // volumes under shallow roofs on a slope falling 3 m across it. No photograph shows it (Mapillary has no views up the
    // Dischma; no web search could be run this round): a concrete ground floor under larch boards, dark frames, wide
    // windows and a glass balustrade on the terrace to the valley are guessed after the mountain restaurants of today.
    id: 'w633724391', name: 'the Bergrestaurant Jatzhütte',
    exclude: [{ x: 1793.1, z: 3198.2, r: 3 }, { x: 1789.1, z: 3190.5, r: 3 }, { x: 1803.1, z: 3193.3, r: 3 }, { x: 1787, z: 3181, r: 3 }, { x: 1799, z: 3181.7, r: 3 }],
    floor: 939.13, storey: 3.26, base: 938.08, colour: C.concrete, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 942.39, colour: C.freshLarch },
    parts: [
      { ring: [[1778.6, 3177.1], [1795.2, 3177], [1795.5, 3184.9], [1811.5, 3184.2], [1812.1, 3198.5], [1808, 3198.7], [1808.1, 3202], [1794.4, 3202.5], [1794.4, 3201.6], [1786.8, 3201.9], [1786.6, 3194.6], [1779.4, 3194.8]], roof: 0 },
      { ring: [[1795.81, 3178.56], [1796.13, 3185.23], [1802.16, 3184.95], [1801.84, 3178.27]], top: 947.04 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1795.01, 951.62, 3202.23, 1794.97, 952, 3201.45, 1794.01, 951.62, 3202.27],
        [1786.17, 951.62, 3202.64, 1794.01, 951.62, 3202.27, 1785.94, 954.02, 3197.75],
        [1794.01, 951.62, 3202.27, 1794.97, 952, 3201.45, 1785.94, 954.02, 3197.75],
        [1794.97, 952, 3201.45, 1800.09, 954.02, 3197.08, 1785.94, 954.02, 3197.75],
        [1800.09, 954.02, 3197.08, 1794.62, 952, 3194.01, 1785.94, 954.02, 3197.75],
        [1785.94, 954.02, 3197.75, 1794.62, 952, 3194.01, 1785.78, 952, 3194.43],
        [1794.62, 950.32, 3194.01, 1799.74, 952.34, 3189.69, 1785.78, 950.32, 3194.43],
        [1785.82, 949.94, 3195.19, 1785.78, 950.32, 3194.43, 1778.71, 949.94, 3195.53],
        [1778.71, 949.94, 3195.53, 1785.78, 950.32, 3194.43, 1778.48, 952.34, 3190.69],
        [1785.78, 950.32, 3194.43, 1799.74, 952.34, 3189.69, 1778.48, 952.34, 3190.69],
        [1778.28, 949.94, 3186.46, 1778.48, 952.34, 3190.69, 1793.23, 949.94, 3185.76],
        [1794.23, 949.94, 3185.71, 1793.23, 949.94, 3185.76, 1794.26, 950.32, 3186.38],
        [1793.23, 949.94, 3185.76, 1778.48, 952.34, 3190.69, 1794.26, 950.32, 3186.38],
        [1778.48, 952.34, 3190.69, 1799.74, 952.34, 3189.69, 1794.26, 950.32, 3186.38],
        [1808.74, 951.01, 3202.61, 1801.42, 953.58, 3201.95, 1801.47, 953.58, 3202.95],
        [1794.01, 950.76, 3202.27, 1794.06, 950.76, 3203.3, 1794.97, 951.14, 3201.45],
        [1794.06, 950.76, 3203.3, 1801.47, 953.58, 3202.95, 1794.97, 951.14, 3201.45],
        [1801.47, 953.58, 3202.95, 1801.42, 953.58, 3201.95, 1794.97, 951.14, 3201.45],
        [1794.97, 951.14, 3201.45, 1801.42, 953.58, 3201.95, 1800.09, 953.16, 3197.08],
        [1801.42, 953.58, 3201.95, 1800.62, 953.58, 3185.02, 1800.09, 953.16, 3197.08],
        [1794.62, 951.14, 3194.01, 1800.09, 953.16, 3197.08, 1799.74, 953.16, 3189.69],
        [1800.09, 953.16, 3197.08, 1800.62, 953.58, 3185.02, 1799.74, 953.16, 3189.69],
        [1799.74, 953.16, 3189.69, 1800.62, 953.58, 3185.02, 1794.26, 951.14, 3186.38],
        [1793.23, 950.76, 3185.76, 1794.26, 951.14, 3186.38, 1794.57, 951.29, 3184.31],
        [1794.26, 951.14, 3186.38, 1800.62, 953.58, 3185.02, 1794.57, 951.29, 3184.31],
        [1794.57, 951.29, 3184.31, 1800.62, 953.58, 3185.02, 1800.58, 953.58, 3184.02],
        [1800.58, 953.58, 3184.02, 1800.62, 953.58, 3185.02, 1812.18, 949.47, 3183.48],
        [1812.93, 949.47, 3199.28, 1812.18, 949.47, 3183.48, 1808.59, 951.01, 3199.49],
        [1812.18, 949.47, 3183.48, 1800.62, 953.58, 3185.02, 1808.59, 951.01, 3199.49],
        [1800.62, 953.58, 3185.02, 1801.42, 953.58, 3201.95, 1808.59, 951.01, 3199.49],
        [1801.42, 953.58, 3201.95, 1808.74, 951.01, 3202.61, 1808.59, 951.01, 3199.49],
        [1790.62, 948.85, 3175.87, 1777.81, 948.85, 3176.48, 1790.64, 949.15, 3176.34],
        [1777.81, 948.85, 3176.48, 1777.99, 951.25, 3180.21, 1790.64, 949.15, 3176.34],
        [1795.7, 949.15, 3176.1, 1790.64, 949.15, 3176.34, 1795.85, 951.25, 3179.37],
        [1790.64, 949.15, 3176.34, 1777.99, 951.25, 3180.21, 1795.85, 951.25, 3179.37],
        [1796.13, 949, 3185.23, 1795.85, 951.25, 3179.37, 1794.21, 949, 3185.32],
        [1794.23, 948.85, 3185.71, 1794.21, 949, 3185.32, 1793.23, 948.85, 3185.76],
        [1794.21, 949, 3185.32, 1795.85, 951.25, 3179.37, 1793.23, 948.85, 3185.76],
        [1795.85, 951.25, 3179.37, 1777.99, 951.25, 3180.21, 1793.23, 948.85, 3185.76],
        [1793.23, 948.85, 3185.76, 1777.99, 951.25, 3180.21, 1778.28, 948.85, 3186.46]
      ]
    }],
    outline: [[1779.4, 3194.8], [1786.6, 3194.6], [1786.8, 3201.9], [1794.4, 3201.6], [1794.4, 3202.5], [1808.1, 3202], [1808, 3198.7], [1812.1, 3198.5], [1811.5, 3184.2], [1802.14, 3184.61], [1801.84, 3178.27], [1795.81, 3178.56], [1796.11, 3184.87], [1795.5, 3184.9], [1795.2, 3177], [1778.6, 3177.1]],
    balconies: [
      { on: [[1786.6, 3194.6], [1786.8, 3201.9]], s0: 0.5, s1: 6.75, floors: [945.65, 948.91], depth: 1.8, rail: 'glass' },
      { on: [[1811.5, 3184.2], [1795.5, 3184.9]], s0: 0.5, s1: 3.75, floors: [942.39], depth: 1.8, rail: 'glass' },
      { on: [[1811.5, 3184.2], [1795.5, 3184.9]], s0: 0.5, s1: 9.25, floors: [945.65], depth: 1.8, rail: 'glass' },
      { on: [[1811.5, 3184.2], [1795.5, 3184.9]], s0: 4.75, s1: 15.5, floors: [948.91], depth: 1.8, rail: 'glass' },
      { on: [[1795.2, 3177], [1778.6, 3177.1]], s0: 0.5, s1: 16, floors: [942.39, 945.65], depth: 1.8, rail: 'glass' },
      { on: [[1778.6, 3177.1], [1779.4, 3194.8]], s0: 0.5, s1: 17, floors: [942.39, 945.65], depth: 1.8, rail: 'glass' },
      { on: [[1778.6, 3177.1], [1779.4, 3194.8]], s0: 12, s1: 15.5, floors: [948.91], depth: 1.8, rail: 'glass' },
      { on: [[1801.84, 3178.27], [1795.81, 3178.56]], s0: 0.5, s1: 5.5, floors: [942.39], depth: 1.8, rail: 'glass' }
    ],
    doors: [
      { on: [[1795.2, 3177], [1778.6, 3177.1]], s: 8.3, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // A barn from before 1919 at Dischmaweg 10.1 (ridge 44.7; batch 0 of 11/1763/1003, 33 m²). No photograph shows it
    // (Mapillary has no views up the Dischma; no web search could be run this round): dark boards over a rubble foot and a
    // hay door are guessed after the barns and stables of the Dischma (dark boards over a rubble foot, a hay door up the
    // slope).
    id: 'w314876854', name: 'the barn at Dischmaweg 10.1',
    exclude: [{ x: 2620.9, z: 578.6, r: 3 }],
    floor: 35.75, storey: 2.65, base: 34.7, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 38.4, colour: C.barn },
    winUpTo: 38.4,
    parts: [
      { ring: [[2620.74, 582.65], [2624.92, 578.89], [2621.04, 574.58], [2616.86, 578.34]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [2615.44, 43.2, 578.26, 2618.67, 44.7, 580.35, 2621.11, 43.2, 573.16],
        [2618.67, 44.7, 580.35, 2622.85, 44.7, 576.59, 2621.11, 43.2, 573.16],
        [2621.11, 43.2, 573.16, 2622.85, 44.7, 576.59, 2623.59, 44.7, 575.92],
        [2623.59, 44.7, 575.92, 2622.85, 44.7, 576.59, 2626.33, 43.03, 578.96],
        [2626.33, 43.03, 578.96, 2622.85, 44.7, 576.59, 2620.66, 43.03, 584.06],
        [2622.85, 44.7, 576.59, 2618.67, 44.7, 580.35, 2620.66, 43.03, 584.06],
        [2620.66, 43.03, 584.06, 2618.67, 44.7, 580.35, 2617.92, 44.7, 581.02],
        [2618.67, 44.7, 580.35, 2615.44, 43.2, 578.26, 2617.92, 44.7, 581.02]
      ]
    }],
    outline: [[2620.74, 582.65], [2624.92, 578.89], [2621.04, 574.58], [2616.86, 578.34]],
    doors: [
      { on: [[2624.92, 578.89], [2621.04, 574.58]], s: 2.9, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1919–45 at Dischmaweg 9.1 (ridge 43.2; batch 2 of 11/1764/1003, 98 m²) on a slope falling 2.4 m across it.
    // No photograph shows it (Mapillary has no views up the Dischma; no web search could be run this round): dark boards
    // over a rubble foot and a hay door are guessed after the barns and stables of the Dischma (dark boards over a rubble
    // foot, a hay door up the slope).
    id: 'w314876865', name: 'the barn at Dischmaweg 9.1',
    exclude: [{ x: 2647.6, z: 578.2, r: 3 }],
    floor: 33.21, storey: 3.3, base: 32.16, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 36.51, colour: C.barn },
    winUpTo: 36.51,
    parts: [
      { ring: [[2647.16, 585.26], [2654.6, 578.56], [2648.03, 571.26], [2640.59, 577.95]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [2639.17, 40.29, 577.88, 2644.99, 43.2, 582.85, 2648.1, 40.3, 569.85],
        [2644.99, 43.2, 582.85, 2652.43, 43.2, 576.15, 2648.1, 40.3, 569.85],
        [2648.1, 40.3, 569.85, 2652.43, 43.2, 576.15, 2653.18, 43.2, 575.49],
        [2653.18, 43.2, 575.49, 2652.43, 43.2, 576.15, 2656.01, 41.35, 578.64],
        [2656.01, 41.35, 578.64, 2652.43, 43.2, 576.15, 2647.08, 41.35, 586.67],
        [2652.43, 43.2, 576.15, 2644.99, 43.2, 582.85, 2647.08, 41.35, 586.67],
        [2647.08, 41.35, 586.67, 2644.99, 43.2, 582.85, 2644.25, 43.2, 583.52],
        [2644.99, 43.2, 582.85, 2639.17, 40.29, 577.88, 2644.25, 43.2, 583.52]
      ]
    }],
    outline: [[2647.16, 585.26], [2654.6, 578.56], [2648.03, 571.26], [2640.59, 577.95]],
    doors: [
      { on: [[2640.59, 577.95], [2647.16, 585.26]], s: 4.91, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[2647.16, 585.26], [2654.6, 578.56]], s: 5.01, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A horse stable of 2016 or later at Dischmastrasse 81.1 (Pferdestall in the register, one storey; ridge 40.0; batch 4
    // of 11/1764/1004, 49 m²). No photograph shows it (Mapillary has no views up the Dischma; no web search could be run
    // this round): a concrete foot under larch boards and a stable door are guessed.
    id: 'w1525800381', name: 'the horse stable at Dischmastrasse 81.1',
    exclude: [{ x: 2705.7, z: 491.8, r: 3 }],
    floor: 33.47, storey: 2.65, base: 32.42, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 36.12, colour: C.larch },
    winUpTo: 36.12,
    parts: [
      { ring: [[2710.65, 492.54], [2707.05, 487.01], [2700.78, 491.1], [2704.38, 496.63]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [2704.38, 38.91, 496.63, 2708.31, 40.05, 494.07, 2700.78, 38.91, 491.1],
        [2700.78, 38.91, 491.1, 2708.31, 40.05, 494.07, 2704.7, 40.05, 488.54],
        [2708.31, 40.05, 494.07, 2710.65, 38.91, 492.54, 2704.7, 40.05, 488.54],
        [2704.7, 40.05, 488.54, 2710.65, 38.91, 492.54, 2707.04, 38.91, 487.01]
      ]
    }],
    outline: [[2710.65, 492.54], [2707.05, 487.01], [2700.78, 491.1], [2704.38, 496.63]],
    doors: [
      { on: [[2700.78, 491.1], [2704.38, 496.63]], s: 3.3, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[2707.05, 487.01], [2700.78, 491.1]], s: 3.74, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The low west wing of the house at Dischmastrasse 81 (Mehrfamilienhaus of 1919–45 in the register, three storeys;
    // ridge 40.1; batch 3 of 11/1764/1004, 58 m²), which OpenStreetMap draws apart. No photograph shows it (Mapillary has
    // no views up the Dischma; no web search could be run this round): cream render under a storey of dark timber and
    // green shutters are guessed after the holiday chalets of the Dischma (white render under a storey of dark timber, a
    // timber balcony to the valley).
    id: 'w1525800382', name: 'the west wing of Dischmastrasse 81',
    exclude: [{ x: 2717.8, z: 481.8, r: 3 }],
    floor: 33.49, storey: 2.65, base: 32.44, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 36.14, colour: C.logs },
    parts: [
      { ring: [[2714.99, 487.14], [2712, 482.74], [2721.08, 476.6], [2724.03, 480.95]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [2724.65, 39.88, 480.53, 2721.29, 38.03, 475.56, 2724.03, 39.88, 480.95],
        [2724.03, 39.88, 480.95, 2721.29, 38.03, 475.56, 2720.75, 39.88, 483.17],
        [2721.2, 40.13, 483.84, 2720.79, 39.9, 483.22, 2714.78, 40.13, 488.19],
        [2720.79, 39.9, 483.22, 2720.75, 39.88, 483.17, 2714.78, 40.13, 488.19],
        [2714.78, 40.13, 488.19, 2720.75, 39.88, 483.17, 2710.96, 38.03, 482.54],
        [2720.75, 39.88, 483.17, 2721.29, 38.03, 475.56, 2710.96, 38.03, 482.54]
      ]
    }],
    outline: [[2714.99, 487.14], [2712, 482.74], [2721.08, 476.6], [2724.03, 480.95]],
    doors: [
      { on: [[2712, 482.74], [2714.99, 487.14]], s: 2.66, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[2718.45, 484.62, 41.03]]
  },
  {
    // The middle of the house at Dischmastrasse 81 (Mehrfamilienhaus of 1919–45 in the register, three storeys; ridge
    // 44.7; batch 1 of 11/1764/1004, 113 m²) on a slope falling 5 m across it. No photograph shows it (Mapillary has no
    // views up the Dischma; no web search could be run this round): cream render under a storey of dark timber, green
    // shutters and timber balconies to the valley are guessed after the holiday chalets of the Dischma (white render under
    // a storey of dark timber, a timber balcony to the valley).
    id: 'w1525800383', name: 'the house at Dischmastrasse 81',
    exclude: [{ x: 2728.6, z: 483, r: 3 }],
    floor: 33.95, storey: 2.86, base: 32.9, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 39.67, colour: C.logs },
    parts: [
      { ring: [[2736.46, 482.93], [2731.64, 475.8], [2720.78, 483.22], [2725.57, 490.29]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [2725.3, 42.49, 491.68, 2723.01, 44.66, 486.52, 2722.18, 44.66, 487.07],
        [2722.18, 44.66, 487.07, 2723.01, 44.66, 486.52, 2719.36, 42.49, 482.9],
        [2719.36, 42.49, 482.9, 2723.01, 44.66, 486.52, 2731.91, 42.49, 474.42],
        [2723.01, 44.66, 486.52, 2733.9, 44.66, 479.15, 2731.91, 42.49, 474.42],
        [2731.91, 42.49, 474.42, 2733.9, 44.66, 479.15, 2734.73, 44.66, 478.59],
        [2737.85, 42.49, 483.2, 2734.73, 44.66, 478.59, 2737.65, 42.49, 483.33],
        [2734.73, 44.66, 478.59, 2733.9, 44.66, 479.15, 2737.65, 42.49, 483.33],
        [2737.65, 42.49, 483.33, 2733.9, 44.66, 479.15, 2730.39, 42.67, 487.69],
        [2733.9, 44.66, 479.15, 2723.01, 44.66, 486.52, 2730.39, 42.67, 487.69],
        [2723.01, 44.66, 486.52, 2725.3, 42.49, 491.68, 2730.39, 42.67, 487.69],
        [2730.39, 42.67, 487.69, 2725.3, 42.49, 491.68, 2730.61, 42.49, 488.09]
      ]
    }],
    outline: [[2736.46, 482.93], [2731.64, 475.8], [2720.78, 483.22], [2725.57, 490.29]],
    balconies: [
      { on: [[2720.78, 483.22], [2725.57, 490.29]], s0: 0.5, s1: 8, floors: [36.81, 39.67], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[2720.78, 483.22], [2725.57, 490.29]], s: 4.27, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[2727.08, 484.85, 45.56]]
  },
  {
    // The upper east wing of the house at Dischmastrasse 81 (Mehrfamilienhaus of 1919–45 in the register, three storeys;
    // ridge 48.7; batch 0 of 11/1764/1004, 109 m²) on a slope falling 5 m across it. No photograph shows it (Mapillary has
    // no views up the Dischma; no web search could be run this round): cream render under a storey of dark timber, green
    // shutters and timber balconies to the valley are guessed after the holiday chalets of the Dischma (white render under
    // a storey of dark timber, a timber balcony to the valley).
    id: 'w314876852', name: 'the east wing of Dischmastrasse 81',
    exclude: [{ x: 2737.1, z: 490.4, r: 3 }],
    floor: 34.07, storey: 2.9, base: 33.02, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 42.77, colour: C.logs },
    parts: [
      { ring: [[2736.23, 498.12], [2730.39, 487.69], [2738.45, 482.85], [2743.79, 493.59]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [2738.86, 45.56, 481.44, 2741.12, 48.71, 488.23, 2741.98, 48.71, 487.71],
        [2741.98, 48.71, 487.71, 2741.12, 48.71, 488.23, 2745.1, 45.72, 493.98],
        [2741.12, 48.71, 488.23, 2733.31, 48.71, 492.91, 2745.1, 45.72, 493.98],
        [2745.1, 45.72, 493.98, 2733.31, 48.71, 492.91, 2735.87, 45.72, 499.51],
        [2735.87, 45.72, 499.51, 2733.31, 48.71, 492.91, 2732.46, 48.71, 493.43],
        [2732.46, 48.71, 493.43, 2733.31, 48.71, 492.91, 2729.04, 45.56, 487.33],
        [2733.31, 48.71, 492.91, 2741.12, 48.71, 488.23, 2729.04, 45.56, 487.33],
        [2741.12, 48.71, 488.23, 2738.86, 45.56, 481.44, 2729.04, 45.56, 487.33]
      ]
    }],
    outline: [[2736.23, 498.12], [2730.39, 487.69], [2738.45, 482.85], [2743.79, 493.59]],
    balconies: [
      { on: [[2730.39, 487.69], [2736.23, 498.12]], s0: 0.5, s1: 11.25, floors: [36.97, 39.87, 42.77], depth: 1.3, rail: 'timber' },
      { on: [[2730.39, 487.69], [2736.23, 498.12]], s0: 4.75, s1: 7.25, floors: [45.67], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[2730.39, 487.69], [2736.23, 498.12]], s: 5.98, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[2738.18, 488.94, 49.61]]
  },
  {
    // A big stable of 2001–05 at Dischmastrasse 68.2 (ridge 48.9; batch 1 of 11/1764/1003, 412 m²), the farm's loose
    // housing under one long saddle roof. No photograph shows it (Mapillary has no views up the Dischma; no web search
    // could be run this round): a concrete foot with a row of small windows under larch boards and wide doors are guessed.
    id: 'w314876858', name: 'the stable at Dischmastrasse 68.2',
    exclude: [{ x: 2744.2, z: 551.6, r: 3 }],
    floor: 34.09, storey: 2.68, base: 33.04, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 36.77, colour: C.larch },
    winUpTo: 36.77,
    parts: [
      { ring: [[2758.63, 557.99], [2741.14, 536.1], [2729.66, 545.27], [2747.15, 567.16]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [2741.3, 44.65, 534.69, 2735.53, 48.93, 540.59, 2760.04, 44.65, 558.15],
        [2735.53, 48.93, 540.59, 2753.01, 48.93, 562.48, 2760.04, 44.65, 558.15],
        [2760.04, 44.65, 558.15, 2753.01, 48.93, 562.48, 2753.64, 48.93, 563.26],
        [2753.64, 48.93, 563.26, 2753.01, 48.93, 562.48, 2746.99, 44.65, 568.57],
        [2746.99, 44.65, 568.57, 2753.01, 48.93, 562.48, 2728.26, 44.65, 545.12],
        [2753.01, 48.93, 562.48, 2735.53, 48.93, 540.59, 2728.26, 44.65, 545.12],
        [2728.26, 44.65, 545.12, 2735.53, 48.93, 540.59, 2734.9, 48.93, 539.81],
        [2735.53, 48.93, 540.59, 2741.3, 44.65, 534.69, 2734.9, 48.93, 539.81]
      ]
    }],
    outline: [[2758.63, 557.99], [2741.14, 536.1], [2729.66, 545.27], [2747.15, 567.16]],
    doors: [
      { on: [[2758.63, 557.99], [2741.14, 536.1]], s: 7, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[2758.63, 557.99], [2741.14, 536.1]], s: 21.01, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The barns of 1919–45 at Dischmastrasse 68.3 (ridge 46.7; batches 4 and 3 and 0 of 11/1764/1003, 124 m²), three
    // volumes stepping up the slope. No photograph shows it (Mapillary has no views up the Dischma; no web search could be
    // run this round): dark boards over a rubble foot and a hay door are guessed after the barns and stables of the
    // Dischma (dark boards over a rubble foot, a hay door up the slope).
    id: 'w314876862', name: 'the barns at Dischmastrasse 68.3',
    exclude: [{ x: 2777.4, z: 556.5, r: 3 }, { x: 2783.8, z: 563.9, r: 3 }, { x: 2780.1, z: 559.6, r: 3 }],
    floor: 35.37, storey: 2.94, base: 34.32, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 38.31, colour: C.barn },
    winUpTo: 38.31,
    parts: [
      { ring: [[2775.37, 558.98], [2773.15, 556.39], [2777.86, 552.34], [2780.09, 554.93]], roof: 0 },
      { ring: [[2784.25, 558.97], [2788.79, 564.25], [2783.28, 568.98], [2778.75, 563.69]], roof: 1 },
      { ring: [[2774.98, 559.31], [2780.49, 554.58], [2785.17, 560.04], [2779.66, 564.77]], roof: 2 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [2777.95, 43.76, 551.29, 2779.43, 44.43, 554.17, 2780, 44.43, 553.69],
        [2774.15, 44.43, 558.71, 2774.72, 44.43, 558.22, 2772.09, 43.76, 556.31],
        [2774.72, 44.43, 558.22, 2779.43, 44.43, 554.17, 2772.09, 43.76, 556.31],
        [2779.43, 44.43, 554.17, 2777.95, 43.76, 551.29, 2772.09, 43.76, 556.31],
        [2782.44, 43.76, 556.86, 2782.61, 43.76, 556.72, 2780.49, 44.26, 554.58],
        [2782.61, 43.76, 556.72, 2780, 44.43, 553.69, 2780.49, 44.26, 554.58],
        [2780, 44.43, 553.69, 2779.43, 44.43, 554.17, 2780.49, 44.26, 554.58],
        [2780.49, 44.26, 554.58, 2779.43, 44.43, 554.17, 2780.09, 44.26, 554.93],
        [2780.09, 44.26, 554.93, 2779.43, 44.43, 554.17, 2775.37, 44.26, 558.98],
        [2779.43, 44.43, 554.17, 2774.72, 44.43, 558.22, 2775.37, 44.26, 558.98],
        [2775.37, 44.26, 558.98, 2774.72, 44.43, 558.22, 2774.98, 44.26, 559.31],
        [2776.94, 43.76, 561.58, 2774.98, 44.26, 559.31, 2776.75, 43.76, 561.74],
        [2776.75, 43.76, 561.74, 2774.98, 44.26, 559.31, 2774.15, 44.43, 558.71],
        [2774.98, 44.26, 559.31, 2774.72, 44.43, 558.22, 2774.15, 44.43, 558.71]
      ]
    }, {
      skin: 'slate',
      tris: [
        [2790.2, 45.55, 564.36, 2785.95, 46.67, 566.69, 2786.6, 46.67, 567.45],
        [2786.6, 46.67, 567.45, 2785.95, 46.67, 566.69, 2783.18, 45.72, 570.39],
        [2783.18, 45.72, 570.39, 2785.95, 46.67, 566.69, 2779.56, 45.72, 566.17],
        [2778.09, 45.93, 562.93, 2777.34, 45.72, 563.59, 2778.75, 45.93, 563.69],
        [2777.34, 45.72, 563.59, 2779.56, 45.72, 566.17, 2778.75, 45.93, 563.69],
        [2778.75, 45.93, 563.69, 2779.56, 45.72, 566.17, 2779.66, 45.93, 564.77],
        [2779.56, 45.72, 566.17, 2785.95, 46.67, 566.69, 2779.66, 45.93, 564.77],
        [2779.66, 45.93, 564.77, 2785.95, 46.67, 566.69, 2782.33, 46.67, 562.48],
        [2782.33, 46.67, 562.48, 2785.95, 46.67, 566.69, 2785.17, 45.79, 560.04],
        [2785.95, 46.67, 566.69, 2790.2, 45.55, 564.36, 2785.17, 45.79, 560.04],
        [2790.2, 45.55, 564.36, 2784.36, 45.55, 557.56, 2785.17, 45.79, 560.04],
        [2785.17, 45.79, 560.04, 2784.36, 45.55, 557.56, 2784.25, 45.79, 558.97],
        [2784.25, 45.79, 558.97, 2784.36, 45.55, 557.56, 2783.6, 45.79, 558.21]
      ]
    }, {
      skin: 'slate',
      tris: [
        [2782.98, 45.59, 563.23, 2782.33, 45.59, 562.48, 2779.56, 44.36, 566.17],
        [2779.56, 44.36, 566.17, 2782.33, 45.59, 562.48, 2777.34, 44.36, 563.59],
        [2782.33, 45.59, 562.48, 2777.65, 45.59, 557.02, 2777.34, 44.36, 563.59],
        [2777.34, 44.36, 563.59, 2777.65, 45.59, 557.02, 2773.57, 44.36, 559.2],
        [2773.57, 44.36, 559.2, 2777.65, 45.59, 557.02, 2777, 45.59, 556.26],
        [2777, 45.59, 556.26, 2777.65, 45.59, 557.02, 2780.6, 44.28, 553.17],
        [2780.6, 44.28, 553.17, 2777.65, 45.59, 557.02, 2786.58, 44.28, 560.14],
        [2777.65, 45.59, 557.02, 2782.33, 45.59, 562.48, 2786.58, 44.28, 560.14],
        [2782.33, 45.59, 562.48, 2782.98, 45.59, 563.23, 2786.58, 44.28, 560.14]
      ]
    }],
    outline: [[2783.28, 568.98], [2788.79, 564.25], [2780.49, 554.58], [2780.09, 554.93], [2777.86, 552.34], [2773.15, 556.39], [2775.37, 558.98], [2774.98, 559.31]],
    doors: [
      { on: [[2788.79, 564.25], [2784.25, 558.97]], s: 3.48, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[2783.28, 568.98], [2788.79, 564.25]], s: 3.63, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn from before 1919 at Dischmaweg 12.1 (ridge 48.5; batch 0 of 11/1764/1001, 61 m²) on a slope falling 3.4 m
    // across it. No photograph shows it (Mapillary has no views up the Dischma; no web search could be run this round):
    // dark boards over a rubble foot and a hay door up the slope are guessed after the barns and stables of the Dischma
    // (dark boards over a rubble foot, a hay door up the slope).
    id: 'w314876860', name: 'the barn at Dischmaweg 12.1',
    exclude: [{ x: 2800.5, z: 760.5, r: 3 }],
    floor: 39.53, storey: 2.65, base: 38.48, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 42.18, colour: C.barn },
    winUpTo: 42.18,
    parts: [
      { ring: [[2806.08, 759.56], [2801.67, 754.95], [2794.8, 761.52], [2799.21, 766.13]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [2803.99, 48.46, 757.38, 2797.12, 48.46, 763.95, 2799.18, 47.26, 767.55],
        [2799.18, 47.26, 767.55, 2797.12, 48.46, 763.95, 2796.4, 48.46, 764.64],
        [2796.4, 48.46, 764.64, 2797.12, 48.46, 763.95, 2793.39, 47.26, 761.49],
        [2797.12, 48.46, 763.95, 2803.99, 48.46, 757.38, 2793.39, 47.26, 761.49],
        [2793.39, 47.26, 761.49, 2803.99, 48.46, 757.38, 2801.7, 47.27, 753.54],
        [2801.7, 47.27, 753.54, 2803.99, 48.46, 757.38, 2804.71, 48.46, 756.69],
        [2804.71, 48.46, 756.69, 2803.99, 48.46, 757.38, 2807.49, 47.27, 759.59],
        [2803.99, 48.46, 757.38, 2799.18, 47.26, 767.55, 2807.49, 47.27, 759.59]
      ]
    }],
    outline: [[2806.08, 759.56], [2801.67, 754.95], [2794.8, 761.52], [2799.21, 766.13]],
    doors: [
      { on: [[2806.08, 759.56], [2801.67, 754.95]], s: 3.19, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[2799.21, 766.13], [2806.08, 759.56]], s: 4.75, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An alp hut from before 1919 at Stillbergalp 1.5 (ridge 424.1; batch 4 of 11/1765/989, 57 m²) on a slope falling 3.5
    // m across it. No photograph shows it (Mapillary has no views up the Dischma; no web search could be run this round):
    // grey logs over a rubble foot and small windows are guessed after the huts and stables of the Davos alps (grey
    // weathered logs and boards on rubble feet, roofs of grey slabs).
    id: 'w328487343', name: 'the hut at Stillbergalp 1.5',
    exclude: [{ x: 2954.2, z: 2042.4, r: 3 }],
    floor: 416.37, storey: 2.94, base: 415.32, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 419.31, colour: C.greyLogs },
    winUpTo: 419.31,
    parts: [
      { ring: [[2949.96, 2046.84], [2960.31, 2042.84], [2958.45, 2038.03], [2948.11, 2042.03]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [2959.02, 421.98, 2036.74, 2959.27, 424.07, 2040.17, 2960.21, 424.07, 2039.81],
        [2960.21, 424.07, 2039.81, 2959.27, 424.07, 2040.17, 2961.6, 422.19, 2043.42],
        [2959.27, 424.07, 2040.17, 2948.93, 424.07, 2044.16, 2961.6, 422.19, 2043.42],
        [2961.6, 422.19, 2043.42, 2948.93, 424.07, 2044.16, 2949.39, 422.19, 2048.13],
        [2949.39, 422.19, 2048.13, 2948.93, 424.07, 2044.16, 2948, 424.07, 2044.52],
        [2948, 424.07, 2044.52, 2948.93, 424.07, 2044.16, 2946.81, 421.98, 2041.45],
        [2948.93, 424.07, 2044.16, 2959.27, 424.07, 2040.17, 2946.81, 421.98, 2041.45],
        [2959.27, 424.07, 2040.17, 2959.02, 421.98, 2036.74, 2946.81, 421.98, 2041.45]
      ]
    }],
    outline: [[2949.96, 2046.84], [2960.31, 2042.84], [2958.45, 2038.03], [2948.11, 2042.03]],
    doors: [
      { on: [[2949.96, 2046.84], [2960.31, 2042.84]], s: 5.55, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[2955.61, 2040.62, 424.97]]
  },
  {
    // The long alp stable from before 1919 at Stillbergalp 1.6 (ridge 422.3; batch 0 of 11/1765/989, 200 m²), low, under
    // one shallow roof on a slope falling 4 m across it. No photograph shows it (Mapillary has no views up the Dischma; no
    // web search could be run this round): grey boards over a rubble foot and stable doors are guessed after the huts and
    // stables of the Davos alps (grey weathered logs and boards on rubble feet, roofs of grey slabs).
    id: 'w328487342', name: 'the stable at Stillbergalp 1.6',
    exclude: [{ x: 2959, z: 2053.4, r: 3 }],
    floor: 416.28, storey: 2.65, base: 415.23, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 418.93, colour: C.greyLogs },
    winUpTo: 418.93,
    parts: [
      { ring: [[2949.9, 2049.18], [2962.73, 2044.22], [2967.97, 2057.81], [2955.14, 2062.76]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [2962.73, 421.49, 2044.22, 2949.9, 421.49, 2049.18, 2967.97, 422.27, 2057.81],
        [2967.97, 422.27, 2057.81, 2949.9, 421.49, 2049.18, 2955.14, 422.27, 2062.76]
      ]
    }],
    outline: [[2949.9, 2049.18], [2962.73, 2044.22], [2967.97, 2057.81], [2955.14, 2062.76]],
    doors: [
      { on: [[2955.14, 2062.76], [2967.97, 2057.81]], s: 6.88, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[2967.97, 2057.81], [2962.73, 2044.22]], s: 7.28, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The farmhouse at Dischmastrasse 68 (before 1919 in the register, two storeys; ridge 66.7; batches 5 and 3 of
    // 11/1766/999, 65 m²) with its lean-to on the west, OpenStreetMap's small building w1525800388, which its batches
    // hold. No photograph shows it (Mapillary has no views up the Dischma; no web search could be run this round): a
    // whitewashed ground floor under dark logs, green shutters and a carved balcony are guessed after the Walser
    // farmhouses of the Dischma (dark weathered logs over a whitewashed stone ground floor, small windows with green or
    // brown shutters, shallow roofs of grey slabs).
    id: 'w314876897', name: 'the farmhouse at Dischmastrasse 68',
    exclude: [{ x: 3112.4, z: 974.1, r: 3 }, { x: 3116.3, z: 975.8, r: 3 }],
    floor: 55.94, storey: 2.95, base: 54.89, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1525800388'],
    timber: { from: 58.89, colour: C.logs },
    parts: [
      { ring: [[3115.14, 972.41], [3114.07, 970.42], [3109.88, 972.67], [3112.6, 977.74], [3113.59, 977.21]], roof: 0 },
      { ring: [[3115.35, 980.49], [3120.67, 977.63], [3117.26, 971.27], [3111.93, 974.13]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [3112.4, 64.46, 970.46, 3112.76, 64.46, 971.12, 3114.38, 62.97, 969.4],
        [3115.8, 62.97, 972.05, 3114.38, 62.97, 969.4, 3115.14, 63.47, 972.41],
        [3114.38, 62.97, 969.4, 3112.76, 64.46, 971.12, 3115.14, 63.47, 972.41],
        [3115.14, 63.47, 972.41, 3112.76, 64.46, 971.12, 3113.83, 64.46, 973.11],
        [3113.83, 64.46, 973.11, 3112.76, 64.46, 971.12, 3111.93, 63.66, 974.13],
        [3113.94, 63.66, 977.87, 3113.59, 63.66, 977.21, 3112.29, 62.97, 978.75],
        [3113.59, 63.66, 977.21, 3111.93, 63.66, 974.13, 3112.29, 62.97, 978.75],
        [3112.29, 62.97, 978.75, 3111.93, 63.66, 974.13, 3108.86, 62.97, 972.36],
        [3111.93, 63.66, 974.13, 3112.76, 64.46, 971.12, 3108.86, 62.97, 972.36],
        [3112.76, 64.46, 971.12, 3112.4, 64.46, 970.46, 3108.86, 62.97, 972.36]
      ]
    }, {
      skin: 'slate',
      tris: [
        [3114.84, 66.66, 971.71, 3115.2, 66.66, 972.38, 3117.56, 64.82, 970.25],
        [3115.2, 66.66, 972.38, 3118.61, 66.66, 978.73, 3117.56, 64.82, 970.25],
        [3117.56, 64.82, 970.25, 3118.61, 66.66, 978.73, 3121.69, 64.82, 977.93],
        [3121.69, 64.82, 977.93, 3118.61, 66.66, 978.73, 3118.96, 66.66, 979.39],
        [3118.96, 66.66, 979.39, 3118.61, 66.66, 978.73, 3115.04, 64.83, 981.5],
        [3115.04, 64.83, 981.5, 3118.61, 66.66, 978.73, 3110.92, 64.83, 973.82],
        [3118.61, 66.66, 978.73, 3115.2, 66.66, 972.38, 3110.92, 64.83, 973.82],
        [3115.2, 66.66, 972.38, 3114.84, 66.66, 971.71, 3110.92, 64.83, 973.82]
      ]
    }],
    outline: [[3115.35, 980.49], [3120.67, 977.63], [3117.26, 971.27], [3115.14, 972.41], [3114.07, 970.42], [3109.88, 972.67], [3112.6, 977.74], [3113.59, 977.21]],
    balconies: [
      { on: [[3114.07, 970.42], [3109.88, 972.67]], s0: 0.5, s1: 4.25, floors: [58.89], depth: 1.1, rail: 'carved' },
      { on: [[3109.88, 972.67], [3112.6, 977.74]], s0: 0.5, s1: 5.25, floors: [58.89], depth: 1.1, rail: 'carved' },
      { on: [[3111.93, 974.13], [3115.35, 980.49]], s0: 3.5, s1: 6.5, floors: [58.89, 61.84], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[3120.67, 977.63], [3117.26, 971.27]], s: 3.61, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[3112.11, 971.81, 65.36]]
  },
  {
    // The farmhouse at Dischmastrasse 83a (before 1919 in the register, two storeys; ridge 71.7; batches 2 and 0 of
    // 11/1766/999, 238 m²) with its stable up the slope. No photograph shows it (Mapillary has no views up the Dischma; no
    // web search could be run this round): a whitewashed ground floor under dark logs, brown shutters and a carved balcony
    // are guessed after the Walser farmhouses of the Dischma (dark weathered logs over a whitewashed stone ground floor,
    // small windows with green or brown shutters, shallow roofs of grey slabs).
    id: 'w314876914', name: 'the farmhouse at Dischmastrasse 83a',
    exclude: [{ x: 3140.3, z: 970.6, r: 3 }, { x: 3132, z: 974.5, r: 3 }],
    floor: 57.1, storey: 2.83, base: 56.05, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 59.93, colour: C.logs },
    parts: [
      { ring: [[3144.87, 971.5], [3140.81, 966.08], [3135.77, 969.84], [3139.84, 975.27]], roof: 0 },
      { ring: [[3140.72, 974.87], [3139.16, 976.04], [3141.03, 978.54], [3132.7, 984.77], [3122.92, 971.71], [3132.81, 964.3]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [3145.57, 70.19, 971.6, 3140.91, 70.19, 965.37, 3139.74, 71.68, 975.97],
        [3139.74, 71.68, 975.97, 3140.91, 70.19, 965.37, 3135.07, 71.68, 969.74]
      ]
    }, {
      skin: 'slate',
      tris: [
        [3122.22, 65.77, 971.61, 3127.87, 68.32, 968, 3127.57, 68.32, 967.6],
        [3127.57, 68.32, 967.6, 3127.87, 68.32, 968, 3132.91, 66.11, 963.6],
        [3136.93, 66.11, 968.97, 3132.91, 66.11, 963.6, 3136.53, 66.28, 969.27],
        [3136.53, 66.28, 969.27, 3132.91, 66.11, 963.6, 3135.77, 66.59, 969.84],
        [3132.91, 66.11, 963.6, 3127.87, 68.32, 968, 3135.77, 66.59, 969.84],
        [3127.87, 68.32, 968, 3137.65, 68.32, 981.07, 3135.77, 66.59, 969.84],
        [3140.99, 66.11, 974.4, 3140.59, 66.28, 974.7, 3141.42, 66.11, 974.97],
        [3140.59, 66.28, 974.7, 3139.84, 66.59, 975.27, 3141.42, 66.11, 974.97],
        [3141.42, 66.11, 974.97, 3139.84, 66.59, 975.27, 3139.86, 66.76, 976.14],
        [3139.84, 66.59, 975.27, 3135.77, 66.59, 969.84, 3139.86, 66.76, 976.14],
        [3135.77, 66.59, 969.84, 3137.65, 68.32, 981.07, 3139.86, 66.76, 976.14],
        [3139.86, 66.76, 976.14, 3137.65, 68.32, 981.07, 3141.73, 66.76, 978.64],
        [3141.73, 66.76, 978.64, 3137.65, 68.32, 981.07, 3137.95, 68.32, 981.47],
        [3137.95, 68.32, 981.47, 3137.65, 68.32, 981.07, 3132.6, 65.77, 985.47],
        [3137.65, 68.32, 981.07, 3127.87, 68.32, 968, 3132.6, 65.77, 985.47],
        [3127.87, 68.32, 968, 3122.22, 65.77, 971.61, 3132.6, 65.77, 985.47]
      ]
    }],
    outline: [[3132.81, 964.3], [3122.92, 971.71], [3132.7, 984.77], [3141.03, 978.54], [3139.16, 976.04], [3140.72, 974.87], [3140.6, 974.7], [3144.87, 971.5], [3140.81, 966.08], [3136.53, 969.27]],
    balconies: [
      { on: [[3122.92, 971.71], [3132.7, 984.77]], s0: 0.5, s1: 15.75, floors: [59.93, 62.76], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[3122.92, 971.71], [3132.7, 984.77]], s: 8.16, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[3130.48, 972.99, 69.22]]
  },
  {
    // The old schoolhouse of the Dischma at Dischmastrasse 83 (Schulhaus in the register, before 1919; ridge 67.6; batch 4
    // of 11/1766/999, 124 m²) on a slope falling 3.6 m across it, the artist Ruth Senn's studio since. After the pictures
    // on ruthsenn-art.ch (named by the user, December 2026): orange-red boards all over, a pale concrete foot where the
    // slope falls, a row of tall white-sashed windows, a dark shallow roof.
    id: 'w314876913', name: 'the old schoolhouse at Dischmastrasse 83',
    exclude: [{ x: 3152.6, z: 999.1, r: 3 }],
    floor: 58.59, storey: 2.68, base: 57.54, colour: C.concrete, shutters: SHUTTERS.none, bay: 0.8, plinth: 0.35,
    timber: { from: 61.28, colour: C.falunRed },
    parts: [
      { ring: [[3160.39, 1003.3], [3153.64, 991.31], [3144.72, 996.34], [3148.46, 1002.98], [3150.87, 1001.63], [3153.88, 1006.97]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [3148.08, 64.01, 1004.34, 3150.49, 64.82, 1002.99, 3143.36, 64.01, 995.96],
        [3143.36, 64.01, 995.96, 3150.49, 64.82, 1002.99, 3154.02, 67.62, 989.95],
        [3154.02, 67.62, 989.95, 3150.49, 64.82, 1002.99, 3161.75, 67.62, 1003.68],
        [3161.75, 67.62, 1003.68, 3150.49, 64.82, 1002.99, 3153.5, 64.82, 1008.33]
      ]
    }],
    outline: [[3160.39, 1003.3], [3153.64, 991.31], [3144.72, 996.34], [3148.46, 1002.98], [3150.87, 1001.63], [3153.88, 1006.97]],
    doors: [
      { on: [[3150.87, 1001.63], [3153.88, 1006.97]], s: 3.06, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[3155.94, 995.2, 68.52]]
  },
  {
    // The barns from before 1919 at Dischmaweg 18.1 (ridge 97.9; batches 2 and 1 and 0 of 11/1767/994, 260 m²), three
    // volumes stepping up a slope that falls 7 m across them. No photograph shows it (Mapillary has no views up the
    // Dischma; no web search could be run this round): dark boards over a rubble foot and hay doors are guessed after the
    // barns and stables of the Dischma (dark boards over a rubble foot, a hay door up the slope).
    id: 'w328487333', name: 'the barns at Dischmaweg 18.1',
    exclude: [{ x: 3207.6, z: 1473.6, r: 3 }, { x: 3202.7, z: 1477.5, r: 3 }, { x: 3213.6, z: 1469.3, r: 3 }],
    floor: 80.38, storey: 3.3, base: 79.33, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 83.68, colour: C.barn },
    winUpTo: 83.68,
    parts: [
      { ring: [[3206.6, 1482.03], [3215.89, 1474.51], [3208.46, 1465.33], [3199.17, 1472.84]], roof: 0 },
      { ring: [[3196.5, 1473.96], [3200.46, 1470.76], [3208.86, 1481.13], [3204.89, 1484.33]], roof: 1 },
      { ring: [[3208.94, 1465.92], [3212.48, 1463.05], [3219.44, 1471.64], [3215.89, 1474.51]], roof: 2 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [3204.51, 92.24, 1477.35, 3204.21, 92.54, 1476.39, 3203.33, 92.3, 1475.89],
        [3204.21, 92.54, 1476.39, 3212.19, 92.54, 1469.93, 3203.33, 92.3, 1475.89],
        [3203.33, 92.3, 1475.89, 3212.19, 92.54, 1469.93, 3200.32, 91.07, 1472.16],
        [3198.52, 90.73, 1473.62, 3198.87, 91.07, 1473.33, 3197.77, 90.77, 1472.7],
        [3198.87, 91.07, 1473.33, 3199.29, 91.07, 1472.99, 3197.77, 90.77, 1472.7],
        [3199.29, 91.07, 1472.99, 3200.32, 91.07, 1472.16, 3197.77, 90.77, 1472.7],
        [3197.77, 90.77, 1472.7, 3200.32, 91.07, 1472.16, 3208.61, 90.77, 1463.92],
        [3200.32, 91.07, 1472.16, 3212.19, 92.54, 1469.93, 3208.61, 90.77, 1463.92],
        [3208.61, 90.77, 1463.92, 3212.19, 92.54, 1469.93, 3212.96, 92.54, 1469.3],
        [3212.96, 92.54, 1469.3, 3212.19, 92.54, 1469.93, 3217.3, 90.34, 1474.66],
        [3217.3, 90.34, 1474.66, 3212.19, 92.54, 1469.93, 3214.44, 90.34, 1476.97],
        [3212.19, 92.54, 1469.93, 3204.21, 92.54, 1476.39, 3214.44, 90.34, 1476.97],
        [3204.21, 92.54, 1476.39, 3204.51, 92.24, 1477.35, 3214.44, 90.34, 1476.97],
        [3205.65, 90.38, 1482.44, 3206.46, 90.34, 1483.43, 3206.04, 90.75, 1482.12],
        [3206.04, 90.75, 1482.12, 3206.46, 90.34, 1483.43, 3206.43, 90.75, 1481.81],
        [3206.43, 90.75, 1481.81, 3206.46, 90.34, 1483.43, 3207.45, 90.75, 1480.98],
        [3206.46, 90.34, 1483.43, 3214.44, 90.34, 1476.97, 3207.45, 90.75, 1480.98],
        [3214.44, 90.34, 1476.97, 3204.51, 92.24, 1477.35, 3207.45, 90.75, 1480.98]
      ]
    }, {
      skin: 'slate',
      tris: [
        [3200.46, 97.9, 1470.76, 3196.5, 97.02, 1473.96, 3208.86, 97.9, 1481.13],
        [3208.86, 97.9, 1481.13, 3196.5, 97.02, 1473.96, 3204.89, 97.02, 1484.33]
      ]
    }, {
      skin: 'slate',
      tris: [
        [3213.81, 89.24, 1476.19, 3214.44, 89.24, 1476.97, 3215.89, 88.63, 1474.51],
        [3206.39, 89.24, 1467.01, 3208.46, 88.63, 1465.33, 3206.23, 89.24, 1466.82],
        [3206.23, 89.24, 1466.82, 3208.46, 88.63, 1465.33, 3212.63, 87.36, 1461.64],
        [3208.46, 88.63, 1465.33, 3208.94, 88.63, 1465.92, 3212.63, 87.36, 1461.64],
        [3212.63, 87.36, 1461.64, 3208.94, 88.63, 1465.92, 3220.84, 87.36, 1471.79],
        [3208.94, 88.63, 1465.92, 3215.89, 88.63, 1474.51, 3220.84, 87.36, 1471.79],
        [3215.89, 88.63, 1474.51, 3214.44, 89.24, 1476.97, 3220.84, 87.36, 1471.79]
      ]
    }],
    outline: [[3208.41, 1480.57], [3219.44, 1471.64], [3212.48, 1463.05], [3208.94, 1465.92], [3208.46, 1465.33], [3200.97, 1471.39], [3200.46, 1470.76], [3196.5, 1473.96], [3204.89, 1484.33], [3208.86, 1481.13]],
    doors: [
      { on: [[3219.44, 1471.64], [3212.48, 1463.05]], s: 5.53, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[3196.5, 1473.96], [3204.89, 1484.33]], s: 6.67, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn from before 1919 at Dischmastrasse 68.5 (ridge 72.7; batch 0 of 11/1767/998, 39 m²) on a slope falling 2.9 m
    // across it. No photograph shows it (Mapillary has no views up the Dischma; no web search could be run this round):
    // dark boards over a rubble foot and a hay door are guessed after the barns and stables of the Dischma (dark boards
    // over a rubble foot, a hay door up the slope).
    id: 'w314876877', name: 'the barn at Dischmastrasse 68.5',
    exclude: [{ x: 3213.3, z: 1128.1, r: 3 }],
    floor: 65.24, storey: 2.98, base: 64.19, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 68.22, colour: C.barn },
    winUpTo: 68.22,
    parts: [
      { ring: [[3212.14, 1132.4], [3217.44, 1129.47], [3214.34, 1123.87], [3209.04, 1126.81]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [3210.39, 72.71, 1129.24, 3215.69, 72.71, 1126.3, 3214.73, 71.15, 1122.51],
        [3214.73, 71.15, 1122.51, 3215.69, 72.71, 1126.3, 3216.56, 72.71, 1125.82],
        [3216.56, 72.71, 1125.82, 3215.69, 72.71, 1126.3, 3218.8, 71.24, 1129.86],
        [3215.69, 72.71, 1126.3, 3210.39, 72.71, 1129.24, 3218.8, 71.24, 1129.86],
        [3218.8, 71.24, 1129.86, 3210.39, 72.71, 1129.24, 3211.75, 71.24, 1133.76],
        [3211.75, 71.24, 1133.76, 3210.39, 72.71, 1129.24, 3209.51, 72.71, 1129.72],
        [3209.51, 72.71, 1129.72, 3210.39, 72.71, 1129.24, 3207.68, 71.15, 1126.42],
        [3210.39, 72.71, 1129.24, 3214.73, 71.15, 1122.51, 3207.68, 71.15, 1126.42]
      ]
    }],
    outline: [[3212.14, 1132.4], [3217.44, 1129.47], [3214.34, 1123.87], [3209.04, 1126.81]],
    doors: [
      { on: [[3217.44, 1129.47], [3214.34, 1123.87]], s: 3.2, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn from before 1919 at Dischmastrasse 70.2 (ridge 85.2; batch 0 of 11/1768/995, 71 m²) on a slope falling 2.8 m
    // across it. No photograph shows it (Mapillary has no views up the Dischma; no web search could be run this round):
    // dark boards over a rubble foot and a hay door are guessed after the barns and stables of the Dischma (dark boards
    // over a rubble foot, a hay door up the slope).
    id: 'w965239519', name: 'the barn at Dischmastrasse 70.2',
    exclude: [{ x: 3337.9, z: 1456.5, r: 3 }],
    floor: 76.18, storey: 3.3, base: 75.13, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 79.48, colour: C.barn },
    winUpTo: 79.48,
    parts: [
      { ring: [[3342.52, 1460.38], [3340.32, 1450.96], [3333.15, 1452.64], [3335.36, 1462.06]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [3339.25, 85.15, 1462.17, 3339.02, 85.15, 1461.2, 3334.61, 83.4, 1463.26],
        [3339.02, 85.15, 1461.2, 3336.81, 85.15, 1451.78, 3334.61, 83.4, 1463.26],
        [3334.61, 83.4, 1463.26, 3336.81, 85.15, 1451.78, 3331.95, 83.4, 1451.9],
        [3331.95, 83.4, 1451.9, 3336.81, 85.15, 1451.78, 3336.59, 85.15, 1450.81],
        [3336.59, 85.15, 1450.81, 3336.81, 85.15, 1451.78, 3341.06, 83.44, 1449.76],
        [3341.06, 83.44, 1449.76, 3336.81, 85.15, 1451.78, 3343.73, 83.44, 1461.12],
        [3336.81, 85.15, 1451.78, 3339.02, 85.15, 1461.2, 3343.73, 83.44, 1461.12],
        [3339.02, 85.15, 1461.2, 3339.25, 85.15, 1462.17, 3343.73, 83.44, 1461.12]
      ]
    }],
    outline: [[3342.52, 1460.38], [3340.32, 1450.96], [3333.15, 1452.64], [3335.36, 1462.06]],
    doors: [
      { on: [[3333.15, 1452.64], [3335.36, 1462.06]], s: 4.84, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A small hut of 2016 or later at Ischlagweg 15 (one storey in the register; ridge 475.6; batch 0 of 11/1768/1006, 40
    // m²) high on the slope west of the Dischma. No photograph shows it (Mapillary has no views up the Dischma; no web
    // search could be run this round): larch boards over a concrete foot and a row of small windows are guessed.
    id: 'w1294484012', name: 'the hut at Ischlagweg 15',
    exclude: [{ x: 3346.8, z: 176.3, r: 3 }],
    floor: 469.23, storey: 2.65, base: 468.18, colour: C.concrete, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 471.88, colour: C.freshLarch },
    winUpTo: 471.88,
    parts: [
      { ring: [[3347.27, 180.8], [3351.16, 175.57], [3346.21, 171.88], [3342.32, 177.11]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [3349.26, 475.56, 172.91, 3348.67, 475.56, 173.71, 3352.56, 473.9, 175.37],
        [3348.67, 475.56, 173.71, 3344.77, 475.56, 178.94, 3352.56, 473.9, 175.37],
        [3352.56, 473.9, 175.37, 3344.77, 475.56, 178.94, 3347.48, 473.9, 182.2],
        [3347.48, 473.9, 182.2, 3344.77, 475.56, 178.94, 3344.18, 475.56, 179.74],
        [3344.18, 475.56, 179.74, 3344.77, 475.56, 178.94, 3340.92, 473.9, 177.31],
        [3344.77, 475.56, 178.94, 3348.67, 475.56, 173.71, 3340.92, 473.9, 177.31],
        [3340.92, 473.9, 177.31, 3348.67, 475.56, 173.71, 3346.01, 473.9, 170.48],
        [3348.67, 475.56, 173.71, 3349.26, 475.56, 172.91, 3346.01, 473.9, 170.48]
      ]
    }],
    outline: [[3347.27, 180.8], [3351.16, 175.57], [3346.21, 171.88], [3342.32, 177.11]],
    doors: [
      { on: [[3342.32, 177.11], [3347.27, 180.8]], s: 3.09, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[3346.76, 174.76, 476.46]]
  },
  {
    // An alp hut from before 1919 at Bärgalpweg 14 (one storey in the register; ridge 285.8; batch 0 of 11/1768/1001, 37
    // m²). No photograph shows it (Mapillary has no views up the Dischma; no web search could be run this round): grey
    // logs over a rubble foot and small windows are guessed after the huts and stables of the Davos alps (grey weathered
    // logs and boards on rubble feet, roofs of grey slabs).
    id: 'w328287570', name: 'the hut at Bärgalpweg 14',
    exclude: [{ x: 3371.7, z: 721.4, r: 3 }],
    floor: 277.64, storey: 3.11, base: 276.59, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 280.75, colour: C.greyLogs },
    winUpTo: 280.75,
    parts: [
      { ring: [[3370.45, 725.65], [3376.08, 721.07], [3372.9, 717.16], [3367.27, 721.74]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [3374.28, 285.8, 718.87, 3368.66, 285.8, 723.45, 3376.78, 283.93, 721.15],
        [3376.78, 283.93, 721.15, 3368.66, 285.8, 723.45, 3370.38, 283.93, 726.36],
        [3370.38, 283.93, 726.36, 3368.66, 285.8, 723.45, 3368.27, 285.8, 723.76],
        [3368.27, 285.8, 723.76, 3368.66, 285.8, 723.45, 3366.57, 283.93, 721.67],
        [3368.66, 285.8, 723.45, 3374.28, 285.8, 718.87, 3366.57, 283.93, 721.67],
        [3366.57, 283.93, 721.67, 3374.28, 285.8, 718.87, 3372.97, 283.93, 716.46],
        [3372.97, 283.93, 716.46, 3374.28, 285.8, 718.87, 3374.67, 285.8, 718.55],
        [3374.28, 285.8, 718.87, 3376.78, 283.93, 721.15, 3374.67, 285.8, 718.55]
      ]
    }],
    outline: [[3370.45, 725.65], [3376.08, 721.07], [3372.9, 717.16], [3367.27, 721.74]],
    doors: [
      { on: [[3376.08, 721.07], [3372.9, 717.16]], s: 2.52, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[3371.08, 722.63, 286.7]]
  },
  {
    // A barn from before 1919 at Bärgalpweg 2.1 (ridge 114.7; batch 0 of 11/1768/996, 81 m²) on a slope falling 5 m across
    // it. No photograph shows it (Mapillary has no views up the Dischma; no web search could be run this round): dark
    // boards over a rubble foot and a hay door are guessed after the barns and stables of the Dischma (dark boards over a
    // rubble foot, a hay door up the slope).
    id: 'w314876893', name: 'the barn at Bärgalpweg 2.1',
    exclude: [{ x: 3415.6, z: 1317.3, r: 3 }],
    floor: 103.01, storey: 3.3, base: 101.96, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 106.31, colour: C.barn },
    winUpTo: 106.31,
    parts: [
      { ring: [[3413.6, 1323.92], [3422.27, 1315.53], [3417.6, 1310.71], [3408.94, 1319.11]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [3420.46, 114.69, 1312.22, 3419.74, 114.69, 1312.92, 3423.68, 112.89, 1315.55],
        [3419.74, 114.69, 1312.92, 3411.08, 114.68, 1321.31, 3423.68, 112.89, 1315.55],
        [3423.68, 112.89, 1315.55, 3411.08, 114.68, 1321.31, 3413.58, 112.89, 1325.34],
        [3413.58, 112.89, 1325.34, 3411.08, 114.68, 1321.31, 3410.36, 114.68, 1322.01],
        [3410.36, 114.68, 1322.01, 3411.08, 114.68, 1321.31, 3407.52, 112.86, 1319.09],
        [3411.08, 114.68, 1321.31, 3419.74, 114.69, 1312.92, 3407.52, 112.86, 1319.09],
        [3407.52, 112.86, 1319.09, 3419.74, 114.69, 1312.92, 3417.62, 112.86, 1309.3],
        [3419.74, 114.69, 1312.92, 3420.46, 114.69, 1312.22, 3417.62, 112.86, 1309.3]
      ]
    }],
    outline: [[3413.6, 1323.92], [3422.27, 1315.53], [3417.6, 1310.71], [3408.94, 1319.11]],
    doors: [
      { on: [[3408.94, 1319.11], [3413.6, 1323.92]], s: 3.35, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[3413.6, 1323.92], [3422.27, 1315.53]], s: 6.03, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The holiday log cabin at Dischmastrasse 72 (Ferienblockhaus im Hof in the register, before 1919; ridge 104.9; batch
    // 0 of 11/1768/992, 65 m²). No photograph shows it (Mapillary has no views up the Dischma; no web search could be run
    // this round): honey-coloured logs over a rubble ground floor and brown shutters are guessed.
    id: 'w314876891', name: 'the log cabin at Dischmastrasse 72',
    exclude: [{ x: 3438.2, z: 1708.4, r: 3 }],
    floor: 96.91, storey: 3.03, base: 95.86, colour: C.stone, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 99.94, colour: C.honeyLogs },
    parts: [
      { ring: [[3441.52, 1703.72], [3434.58, 1703.84], [3434.74, 1713.17], [3441.68, 1713.06]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [3433.56, 102.92, 1702.86, 3437.67, 104.91, 1703.79, 3437.65, 104.91, 1702.79],
        [3437.65, 104.91, 1702.79, 3437.67, 104.91, 1703.79, 3442.5, 102.92, 1702.71],
        [3442.5, 102.92, 1702.71, 3437.67, 104.91, 1703.79, 3442.7, 102.92, 1714.04],
        [3437.67, 104.91, 1703.79, 3437.83, 104.91, 1713.12, 3442.7, 102.92, 1714.04],
        [3442.7, 102.92, 1714.04, 3437.83, 104.91, 1713.12, 3437.85, 104.91, 1714.12],
        [3437.85, 104.91, 1714.12, 3437.83, 104.91, 1713.12, 3433.76, 102.92, 1714.19],
        [3437.83, 104.91, 1713.12, 3437.67, 104.91, 1703.79, 3433.76, 102.92, 1714.19],
        [3437.67, 104.91, 1703.79, 3433.56, 102.92, 1702.86, 3433.76, 102.92, 1714.19]
      ]
    }],
    outline: [[3441.52, 1703.72], [3434.58, 1703.84], [3434.74, 1713.17], [3441.68, 1713.06]],
    doors: [
      { on: [[3434.58, 1703.84], [3434.74, 1713.17]], s: 4.67, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[3436.82, 1706.77, 105.81]]
  },
  {
    // A barn from before 1919 at Bärgalpweg 6.1 (ridge 159.7; batch 1 of 11/1768/996, 66 m²) on a slope falling 4 m across
    // it. No photograph shows it (Mapillary has no views up the Dischma; no web search could be run this round): dark
    // boards over a rubble foot and a hay door are guessed after the barns and stables of the Dischma (dark boards over a
    // rubble foot, a hay door up the slope).
    id: 'w314876875', name: 'the barn at Bärgalpweg 6.1',
    exclude: [{ x: 3489.9, z: 1256.6, r: 3 }],
    floor: 150.29, storey: 2.66, base: 149.24, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 152.95, colour: C.barn },
    winUpTo: 152.95,
    parts: [
      { ring: [[3487.85, 1262.21], [3495.82, 1256.42], [3491.9, 1251.03], [3483.93, 1256.81]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [3496.86, 158.41, 1256.59, 3493.7, 159.71, 1253.51, 3487.69, 158.41, 1263.26],
        [3493.7, 159.71, 1253.51, 3485.74, 159.71, 1259.3, 3487.69, 158.41, 1263.26],
        [3487.69, 158.41, 1263.26, 3485.74, 159.71, 1259.3, 3485.13, 159.71, 1259.74],
        [3485.13, 159.71, 1259.74, 3485.74, 159.71, 1259.3, 3482.88, 158.38, 1256.65],
        [3482.88, 158.38, 1256.65, 3485.74, 159.71, 1259.3, 3492.06, 158.38, 1249.98],
        [3485.74, 159.71, 1259.3, 3493.7, 159.71, 1253.51, 3492.06, 158.38, 1249.98],
        [3492.06, 158.38, 1249.98, 3493.7, 159.71, 1253.51, 3494.31, 159.71, 1253.07],
        [3493.7, 159.71, 1253.51, 3496.86, 158.41, 1256.59, 3494.31, 159.71, 1253.07]
      ]
    }],
    outline: [[3487.85, 1262.21], [3495.82, 1256.42], [3491.9, 1251.03], [3483.93, 1256.81]],
    doors: [
      { on: [[3495.82, 1256.42], [3491.9, 1251.03]], s: 3.33, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[3487.85, 1262.21], [3495.82, 1256.42]], s: 4.93, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The big farm building at Dischmastrasse 70.1 (Alphütte in the register, before 1919, three storeys; ridge 111.0;
    // batch 0 of 11/1768/994, 440 m²), house and stable under one roof on a slope falling 5.7 m across it; OpenStreetMap
    // draws it as two buildings, w314876918 and w1525791663 (ye-y of the round), which its one batch holds. No photograph
    // shows it (Mapillary has no views up the Dischma; no web search could be run this round): a whitewashed ground floor
    // under dark logs, green shutters and a carved balcony are guessed after the Walser farmhouses of the Dischma (dark
    // weathered logs over a whitewashed stone ground floor, small windows with green or brown shutters, shallow roofs of
    // grey slabs).
    id: 'w314876918', name: 'the farm at Dischmastrasse 70.1',
    exclude: [{ x: 3491.6, z: 1484.1, r: 3 }],
    floor: 97.95, storey: 2.67, base: 96.9, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1525791663'],
    timber: { from: 100.62, colour: C.logs },
    parts: [
      { ring: [[3475.67, 1472.52], [3484.22, 1468.08], [3490.91, 1480.96], [3495.82, 1478.41], [3498.86, 1484.27], [3502.5, 1482.37], [3507.32, 1491.65], [3490.31, 1500.49], [3485.31, 1490.85], [3485.21, 1490.9]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [3481.9, 109, 1484.52, 3495.08, 111.01, 1498.02, 3486.75, 111.01, 1481.99],
        [3486.75, 111.01, 1481.99, 3495.08, 111.01, 1498.02, 3490.46, 109.59, 1480.07],
        [3496.25, 107.37, 1477.06, 3490.46, 109.59, 1480.07, 3499.29, 107.37, 1482.92],
        [3490.46, 109.59, 1480.07, 3495.08, 111.01, 1498.02, 3499.29, 107.37, 1482.92],
        [3502.93, 105.97, 1481.03, 3499.29, 107.37, 1482.92, 3508.67, 105.97, 1492.08],
        [3499.29, 107.37, 1482.92, 3495.08, 111.01, 1498.02, 3508.67, 105.97, 1492.08],
        [3508.67, 105.97, 1492.08, 3495.08, 111.01, 1498.02, 3495.54, 111.01, 1498.9],
        [3495.54, 111.01, 1498.9, 3495.08, 111.01, 1498.02, 3489.89, 108.67, 1501.84],
        [3495.08, 111.01, 1498.02, 3481.9, 109, 1484.52, 3489.89, 108.67, 1501.84],
        [3481.9, 109, 1484.52, 3481.1, 108.67, 1484.93, 3489.89, 108.67, 1501.84],
        [3490.46, 108.21, 1480.07, 3480.69, 109.92, 1469.92, 3486.92, 109.92, 1481.91],
        [3486.92, 109.92, 1481.91, 3480.69, 109.92, 1469.92, 3481.9, 107.96, 1484.52],
        [3485.31, 107.99, 1490.85, 3485.21, 107.95, 1490.9, 3485.77, 107.99, 1491.74],
        [3485.77, 107.99, 1491.74, 3485.21, 107.95, 1490.9, 3484.79, 107.61, 1492.25],
        [3485.21, 107.95, 1490.9, 3481.9, 107.96, 1484.52, 3484.79, 107.61, 1492.25],
        [3484.79, 107.61, 1492.25, 3481.9, 107.96, 1484.52, 3474.32, 107.61, 1472.1],
        [3481.9, 107.96, 1484.52, 3480.69, 109.92, 1469.92, 3474.32, 107.61, 1472.1],
        [3474.32, 107.61, 1472.1, 3480.69, 109.92, 1469.92, 3480.23, 109.92, 1469.03],
        [3480.23, 109.92, 1469.03, 3480.69, 109.92, 1469.92, 3484.65, 107.79, 1466.73],
        [3480.69, 109.92, 1469.92, 3490.46, 108.21, 1480.07, 3484.65, 107.79, 1466.73],
        [3484.65, 107.79, 1466.73, 3490.46, 108.21, 1480.07, 3491.8, 107.79, 1480.5],
        [3490.46, 108.21, 1480.07, 3490.54, 108.21, 1480.22, 3491.8, 107.79, 1480.5],
        [3490.54, 108.21, 1480.22, 3490.91, 108.21, 1480.96, 3491.8, 107.79, 1480.5]
      ]
    }],
    steps: [
      [3481.9, 107.95, 1484.52, 3481.9, 109, 1484.52, 3486.92, 109.92, 1481.91],
      [3481.9, 109, 1484.52, 3486.75, 111.01, 1481.99, 3486.92, 109.92, 1481.91],
      [3486.75, 111.01, 1481.99, 3490.46, 109.59, 1480.07, 3486.92, 109.92, 1481.91],
      [3486.92, 109.92, 1481.91, 3490.46, 109.59, 1480.07, 3490.46, 108.21, 1480.07]
    ],
    outline: [[3475.67, 1472.52], [3484.22, 1468.08], [3490.91, 1480.96], [3495.82, 1478.41], [3498.86, 1484.27], [3502.5, 1482.37], [3507.32, 1491.65], [3490.31, 1500.49], [3485.31, 1490.85], [3485.21, 1490.9]],
    balconies: [
      { on: [[3485.31, 1490.85], [3490.31, 1500.49]], s0: 0.5, s1: 10.25, floors: [100.62, 103.29, 105.96], depth: 1.1, rail: 'carved' },
      { on: [[3475.67, 1472.52], [3485.21, 1490.9]], s0: 0.5, s1: 20, floors: [100.62, 103.29], depth: 1.1, rail: 'carved' },
      { on: [[3475.67, 1472.52], [3485.21, 1490.9]], s0: 13.75, s1: 20, floors: [105.96], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[3498.86, 1484.27], [3495.82, 1478.41]], s: 3.3, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[3489.03, 1488.32, 111.91]]
  },
  {
    // The Berghof at Dischmastrasse 70 (1946–60 in the register, two storeys; ridge 117.2; batches 1 of 11/1768/994, 4 of
    // 11/1769/994, 160 m²), two volumes on a slope falling 4 m across them. No photograph shows it (Mapillary has no views
    // up the Dischma; no web search could be run this round): white render under a storey of dark timber, green shutters
    // and timber balconies to the valley are guessed after the holiday chalets of the Dischma (white render under a storey
    // of dark timber, a timber balcony to the valley).
    id: 'w314876881', name: 'the Berghof at Dischmastrasse 70',
    exclude: [{ x: 3503.1, z: 1566.5, r: 3 }, { x: 3511.8, z: 1565.9, r: 3 }],
    floor: 103.98, storey: 2.73, base: 102.93, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 112.17, colour: C.logs },
    parts: [
      { ring: [[3499.5, 1572.34], [3497.55, 1562.59], [3506.61, 1560.78], [3508.55, 1570.53]], roof: 0 },
      { ring: [[3506.77, 1561.59], [3510.81, 1560.78], [3511.64, 1565.06], [3515.65, 1564.26], [3516.67, 1569.33], [3507.14, 1571.24], [3507.06, 1570.83]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [3496.95, 117.13, 1567.24, 3498.42, 117.13, 1566.94, 3495.79, 114.75, 1561.41],
        [3498.42, 117.13, 1566.94, 3507.48, 117.13, 1565.13, 3495.79, 114.75, 1561.41],
        [3495.79, 114.75, 1561.41, 3507.48, 117.13, 1565.13, 3507.79, 114.75, 1559.02],
        [3507.79, 114.75, 1559.02, 3507.48, 117.13, 1565.13, 3508.95, 117.13, 1564.84],
        [3508.95, 117.13, 1564.84, 3507.48, 117.13, 1565.13, 3510.32, 114.74, 1571.71],
        [3510.32, 114.74, 1571.71, 3507.48, 117.13, 1565.13, 3498.32, 114.74, 1574.11],
        [3507.48, 117.13, 1565.13, 3498.42, 117.13, 1566.94, 3498.32, 114.74, 1574.11],
        [3498.42, 117.13, 1566.94, 3496.95, 117.13, 1567.24, 3498.32, 114.74, 1574.11]
      ]
    }, {
      skin: 'roof',
      tris: [
        [3506.57, 117.2, 1570.93, 3506.75, 117.2, 1571.83, 3507.06, 117.07, 1570.83],
        [3507.06, 117.07, 1570.83, 3506.75, 117.2, 1571.83, 3508.55, 116.69, 1570.53],
        [3506.75, 117.2, 1571.83, 3517.25, 114.53, 1569.72, 3508.55, 116.69, 1570.53],
        [3506.67, 116.69, 1561.1, 3506.77, 116.69, 1561.59, 3511.21, 115.54, 1560.19],
        [3511.21, 115.54, 1560.19, 3506.77, 116.69, 1561.59, 3512.04, 115.55, 1564.48],
        [3506.77, 116.69, 1561.59, 3508.55, 116.69, 1570.53, 3512.04, 115.55, 1564.48],
        [3508.55, 116.69, 1570.53, 3517.25, 114.53, 1569.72, 3512.04, 115.55, 1564.48],
        [3512.04, 115.55, 1564.48, 3517.25, 114.53, 1569.72, 3516.05, 114.53, 1563.68]
      ]
    }],
    outline: [[3506.77, 1561.59], [3506.61, 1560.78], [3497.55, 1562.59], [3499.5, 1572.34], [3507.06, 1570.83], [3507.14, 1571.24], [3516.67, 1569.33], [3515.65, 1564.26], [3511.64, 1565.06], [3510.81, 1560.78]],
    balconies: [
      { on: [[3497.55, 1562.59], [3499.5, 1572.34]], s0: 0.5, s1: 9.25, floors: [106.71, 109.44, 112.17], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[3511.64, 1565.06], [3510.81, 1560.78]], s: 2.18, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[3501.33, 1567.28, 118.03]]
  },
  {
    // The valley station of a small goods ropeway at Dischmastrasse 72a (Talstation Seilbahn in the register, one storey;
    // ridge 123.3; batch 3 of 11/1769/993, 43 m²), no lift of js/bergbahnen.js. No photograph shows it (Mapillary has no
    // views up the Dischma; no web search could be run this round): grey render, larch boards in the gables and a wide
    // door are guessed.
    id: 'w1302884853', name: 'the ropeway\'s valley station at Dischmastrasse 72a',
    exclude: [{ x: 3521, z: 1652.5, r: 3 }],
    floor: 115.46, storey: 2.65, base: 114.41, colour: C.stone, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: 118.11,
    parts: [
      { ring: [[3520.12, 1657.16], [3525.28, 1654.34], [3521.74, 1647.87], [3516.58, 1650.7]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [3515.9, 123.32, 1650.5, 3519.92, 123.32, 1657.84, 3521.94, 120.79, 1647.19],
        [3521.94, 120.79, 1647.19, 3519.92, 123.32, 1657.84, 3525.96, 120.79, 1654.53]
      ]
    }],
    outline: [[3520.12, 1657.16], [3525.28, 1654.34], [3521.74, 1647.87], [3516.58, 1650.7]],
    doors: [
      { on: [[3525.28, 1654.34], [3521.74, 1647.87]], s: 3.69, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // The farmhouse Hof Dischma at Dischmastrasse 85 (1986–90 in the register, three storeys; ridge 115.5; batch 2 of
    // 11/1769/994, 135 m²) on a slope falling 5.6 m across it. No photograph shows it (Mapillary has no views up the
    // Dischma; no web search could be run this round): white render under a storey of larch, brown shutters and timber
    // balconies to the valley are guessed after the holiday chalets of the Dischma (white render under a storey of dark
    // timber, a timber balcony to the valley).
    id: 'w314876909', name: 'the Hof Dischma at Dischmastrasse 85',
    exclude: [{ x: 3520.3, z: 1472.9, r: 3 }],
    floor: 102.78, storey: 3.21, base: 101.73, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 109.2, colour: C.larch },
    parts: [
      { ring: [[3518.28, 1481], [3526.98, 1476.57], [3525.05, 1472.79], [3527.44, 1471.57], [3524.02, 1464.85], [3512.93, 1470.5]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [3515.79, 115.51, 1476.1, 3526.87, 115.51, 1470.45, 3511.59, 112.67, 1470.06],
        [3511.59, 112.67, 1470.06, 3526.87, 115.51, 1470.45, 3524.46, 112.67, 1463.5],
        [3524.46, 112.67, 1463.5, 3526.87, 115.51, 1470.45, 3527.76, 115.51, 1470],
        [3527.76, 115.51, 1470, 3526.87, 115.51, 1470.45, 3528.79, 114.38, 1472.01],
        [3528.79, 114.38, 1472.01, 3526.87, 115.51, 1470.45, 3526.39, 114.38, 1473.23],
        [3526.87, 115.51, 1470.45, 3515.79, 115.51, 1476.1, 3526.39, 114.38, 1473.23],
        [3528.32, 112.27, 1477.01, 3526.39, 114.38, 1473.23, 3517.85, 112.27, 1482.35],
        [3526.39, 114.38, 1473.23, 3515.79, 115.51, 1476.1, 3517.85, 112.27, 1482.35],
        [3517.85, 112.27, 1482.35, 3515.79, 115.51, 1476.1, 3514.9, 115.51, 1476.55],
        [3515.79, 115.51, 1476.1, 3511.59, 112.67, 1470.06, 3514.9, 115.51, 1476.55]
      ]
    }],
    outline: [[3518.28, 1481], [3526.98, 1476.57], [3525.05, 1472.79], [3527.44, 1471.57], [3524.02, 1464.85], [3512.93, 1470.5]],
    balconies: [
      { on: [[3512.93, 1470.5], [3518.28, 1481]], s0: 0.5, s1: 11.25, floors: [105.99, 109.2], depth: 1.3, rail: 'timber' },
      { on: [[3512.93, 1470.5], [3518.28, 1481]], s0: 4.75, s1: 7.5, floors: [112.41], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[3527.44, 1471.57], [3524.02, 1464.85]], s: 3.77, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[3522.85, 1471.49, 116.41]]
  },
  {
    // The house Büdemji at Dischmastrasse 76 (1961–70 in the register, two storeys; ridge 130.3; batches 1 and 0 of
    // 11/1769/992, 177 m²), with its annex on the south-west, OpenStreetMap's small building w1525791668, whose batch is
    // built here with it. No photograph shows it (Mapillary has no views up the Dischma; no web search could be run this
    // round): white render under a storey of dark timber, green shutters and timber balconies to the valley are guessed
    // after the holiday chalets of the Dischma (white render under a storey of dark timber, a timber balcony to the
    // valley).
    id: 'w314876921', name: 'the house Büdemji at Dischmastrasse 76',
    exclude: [{ x: 3529.7, z: 1757, r: 3 }, { x: 3530.3, z: 1747.4, r: 3 }],
    floor: 120.64, storey: 2.65, base: 119.59, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1525791668'],
    timber: { from: 123.29, colour: C.logs },
    parts: [
      { ring: [[3534.68, 1748.64], [3537.17, 1752.45], [3536.18, 1753.1], [3538.71, 1756.97], [3525.68, 1765.49], [3520.66, 1757.8]], roof: 0 },
      { ring: [[3534.26, 1748.92], [3531.12, 1744.11], [3527, 1746.81], [3530.14, 1751.61]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [3519.97, 125.79, 1757.66, 3528.31, 130.28, 1752.81, 3528.04, 130.28, 1752.39],
        [3528.04, 130.28, 1752.39, 3528.31, 130.28, 1752.81, 3532.28, 127.33, 1749.61],
        [3532.28, 127.33, 1749.61, 3528.31, 130.28, 1752.81, 3532.55, 127.33, 1750.03],
        [3533.99, 126.15, 1748.5, 3534.26, 126.15, 1748.92, 3534.83, 125.56, 1747.95],
        [3534.83, 125.56, 1747.95, 3534.26, 126.15, 1748.92, 3537.35, 125.56, 1751.81],
        [3537.86, 125.56, 1752.6, 3537.35, 125.56, 1751.81, 3536.87, 126.25, 1753.24],
        [3537.35, 125.56, 1751.81, 3534.26, 126.15, 1748.92, 3536.87, 126.25, 1753.24],
        [3534.26, 126.15, 1748.92, 3532.55, 127.33, 1750.03, 3536.87, 126.25, 1753.24],
        [3532.55, 127.33, 1750.03, 3528.31, 130.28, 1752.81, 3536.87, 126.25, 1753.24],
        [3528.31, 130.28, 1752.81, 3533.33, 130.28, 1760.49, 3536.87, 126.25, 1753.24],
        [3536.87, 126.25, 1753.24, 3533.33, 130.28, 1760.49, 3539.41, 126.25, 1757.12],
        [3539.41, 126.25, 1757.12, 3533.33, 130.28, 1760.49, 3533.6, 130.28, 1760.91],
        [3533.6, 130.28, 1760.91, 3533.33, 130.28, 1760.49, 3525.54, 125.79, 1766.18],
        [3533.33, 130.28, 1760.49, 3528.31, 130.28, 1752.81, 3525.54, 125.79, 1766.18],
        [3528.31, 130.28, 1752.81, 3519.97, 125.79, 1757.66, 3525.54, 125.79, 1766.18]
      ]
    }, {
      skin: 'roof',
      tris: [
        [3534.83, 126.02, 1747.95, 3531.41, 126.02, 1742.73, 3533.99, 126.6, 1748.5],
        [3531.41, 126.02, 1742.73, 3529.42, 127.79, 1745.23, 3533.99, 126.6, 1748.5],
        [3529.42, 127.79, 1745.23, 3532.28, 127.79, 1749.61, 3533.99, 126.6, 1748.5],
        [3534.26, 126.6, 1748.92, 3533.99, 126.6, 1748.5, 3532.55, 127.79, 1750.03],
        [3533.99, 126.6, 1748.5, 3532.28, 127.79, 1749.61, 3532.55, 127.79, 1750.03],
        [3532.55, 127.79, 1750.03, 3532.28, 127.79, 1749.61, 3530.14, 126.46, 1751.61],
        [3532.28, 127.79, 1749.61, 3529.42, 127.79, 1745.23, 3530.14, 126.46, 1751.61],
        [3529.3, 126, 1752.16, 3530.14, 126.46, 1751.61, 3525.62, 126, 1746.52],
        [3530.14, 126.46, 1751.61, 3529.42, 127.79, 1745.23, 3525.62, 126, 1746.52],
        [3525.62, 126, 1746.52, 3529.42, 127.79, 1745.23, 3528.87, 127.79, 1744.39],
        [3529.42, 127.79, 1745.23, 3531.41, 126.02, 1742.73, 3528.87, 127.79, 1744.39]
      ]
    }],
    outline: [[3520.66, 1757.8], [3525.68, 1765.49], [3538.71, 1756.97], [3536.18, 1753.1], [3537.17, 1752.45], [3534.68, 1748.64], [3534.26, 1748.92], [3531.12, 1744.11], [3527, 1746.81], [3530.14, 1751.61]],
    balconies: [
      { on: [[3525.68, 1765.49], [3538.71, 1756.97]], s0: 0.5, s1: 15, floors: [123.29], depth: 1.3, rail: 'timber' },
      { on: [[3525.68, 1765.49], [3538.71, 1756.97]], s0: 5.25, s1: 12.25, floors: [125.94], depth: 1.3, rail: 'timber' },
      { on: [[3538.71, 1756.97], [3536.18, 1753.1]], s0: 0.5, s1: 4, floors: [123.29], depth: 1.3, rail: 'timber' },
      { on: [[3537.17, 1752.45], [3534.68, 1748.64]], s0: 0.5, s1: 4, floors: [123.29], depth: 1.3, rail: 'timber' },
      { on: [[3534.26, 1748.92], [3531.12, 1744.11]], s0: 0.5, s1: 5, floors: [123.29], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[3538.71, 1756.97], [3536.18, 1753.1]], s: 2.31, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[3529.23, 1755.86, 131.18]]
  },
  {
    // The farmhouse of the Hof at Dischmastrasse 87 (before 1919 in the register, two storeys; ridge 124.8; batch 6 of
    // 11/1769/993, 137 m²) on a slope falling 6 m across it. No photograph shows it (Mapillary has no views up the
    // Dischma; no web search could be run this round): a whitewashed ground floor under dark logs, brown shutters and a
    // carved balcony are guessed after the Walser farmhouses of the Dischma (dark weathered logs over a whitewashed stone
    // ground floor, small windows with green or brown shutters, shallow roofs of grey slabs).
    id: 'w314876922', name: 'the farmhouse at Dischmastrasse 87',
    exclude: [{ x: 3529.6, z: 1614.9, r: 3 }],
    floor: 112.83, storey: 3.01, base: 111.78, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 115.84, colour: C.logs },
    parts: [
      { ring: [[3533.62, 1608.72], [3527.32, 1609.91], [3527.57, 1611.24], [3521.7, 1612.35], [3523.36, 1621.07], [3537.53, 1618.38], [3536.13, 1611.03]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [3533.71, 122.41, 1609.16, 3536.71, 124.75, 1614.1, 3536.13, 123.4, 1611.03],
        [3536.13, 123.4, 1611.03, 3536.71, 124.75, 1614.1, 3536.27, 123.45, 1611.14],
        [3537.14, 123.45, 1610.97, 3536.27, 123.45, 1611.14, 3537.7, 124.75, 1613.91],
        [3536.27, 123.45, 1611.14, 3536.71, 124.75, 1614.1, 3537.7, 124.75, 1613.91],
        [3537.7, 124.75, 1613.91, 3536.71, 124.75, 1614.1, 3538.69, 122.68, 1619.17],
        [3538.69, 122.68, 1619.17, 3536.71, 124.75, 1614.1, 3522.56, 122.68, 1622.24],
        [3536.71, 124.75, 1614.1, 3522.54, 124.75, 1616.79, 3522.56, 122.68, 1622.24],
        [3522.56, 122.68, 1622.24, 3522.54, 124.75, 1616.79, 3521.56, 124.75, 1616.98],
        [3521.56, 124.75, 1616.98, 3522.54, 124.75, 1616.79, 3520.53, 122.36, 1611.56],
        [3520.53, 122.36, 1611.56, 3522.54, 124.75, 1616.79, 3526.4, 122.36, 1610.44],
        [3522.54, 124.75, 1616.79, 3536.71, 124.75, 1614.1, 3526.4, 122.36, 1610.44],
        [3536.71, 124.75, 1614.1, 3533.71, 122.41, 1609.16, 3526.4, 122.36, 1610.44],
        [3533.71, 122.41, 1609.16, 3533.62, 122.21, 1608.72, 3526.4, 122.36, 1610.44],
        [3526.4, 122.36, 1610.44, 3533.62, 122.21, 1608.72, 3526.15, 121.78, 1609.12],
        [3533.62, 122.21, 1608.72, 3533.43, 121.78, 1607.74, 3526.15, 121.78, 1609.12]
      ]
    }],
    outline: [[3533.62, 1608.72], [3527.32, 1609.91], [3527.57, 1611.24], [3521.7, 1612.35], [3523.36, 1621.07], [3537.53, 1618.38], [3536.13, 1611.03]],
    balconies: [
      { on: [[3521.7, 1612.35], [3523.36, 1621.07]], s0: 0.5, s1: 8.25, floors: [115.84, 118.85], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[3521.7, 1612.35], [3523.36, 1621.07]], s: 4.44, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[3531.88, 1614.1, 125.65]]
  },
  {
    // The stable of the Hof at Dischmastrasse 87 (the register gives it the farmhouse's entry; ridge 124.4; batch 4 of
    // 11/1769/993, 101 m²) against the farmhouse's east side, on a slope falling 8 m across it. No photograph shows it
    // (Mapillary has no views up the Dischma; no web search could be run this round): dark boards over a rubble foot and a
    // hay door up the slope are guessed after the barns and stables of the Dischma (dark boards over a rubble foot, a hay
    // door up the slope).
    id: 'w1525791665', name: 'the stable of the Hof at Dischmastrasse 87',
    exclude: [{ x: 3538.4, z: 1604.9, r: 3 }],
    floor: 112.03, storey: 3.1, base: 110.98, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 115.13, colour: C.barn },
    winUpTo: 115.13,
    parts: [
      { ring: [[3536.15, 1611.16], [3543.89, 1609.69], [3541.86, 1599], [3532.86, 1600.71], [3534.05, 1606.99], [3533.32, 1607.13], [3533.71, 1609.16]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [3537.28, 124.37, 1598.34, 3537.56, 124.37, 1599.81, 3543.06, 121.69, 1597.24],
        [3543.06, 121.69, 1597.24, 3537.56, 124.37, 1599.81, 3545.65, 121.69, 1610.88],
        [3537.56, 124.37, 1599.81, 3539.59, 124.37, 1610.51, 3545.65, 121.69, 1610.88],
        [3545.65, 121.69, 1610.88, 3539.59, 124.37, 1610.51, 3539.87, 124.37, 1611.98],
        [3539.87, 124.37, 1611.98, 3539.59, 124.37, 1610.51, 3536.43, 122.67, 1612.63],
        [3536.43, 122.67, 1612.63, 3539.59, 124.37, 1610.51, 3536.15, 122.67, 1611.16],
        [3536.15, 122.67, 1611.16, 3539.59, 124.37, 1610.51, 3536.13, 122.67, 1611.03],
        [3536.13, 122.67, 1611.03, 3539.59, 124.37, 1610.51, 3533.71, 121.68, 1609.16],
        [3531.56, 120.95, 1605.93, 3532.15, 120.95, 1609, 3532.3, 121.31, 1605.79],
        [3532.15, 120.95, 1609, 3533.22, 121.48, 1608.79, 3532.3, 121.31, 1605.79],
        [3533.22, 121.48, 1608.79, 3533.71, 121.68, 1609.16, 3532.3, 121.31, 1605.79],
        [3533.71, 121.68, 1609.16, 3539.59, 124.37, 1610.51, 3532.3, 121.31, 1605.79],
        [3539.59, 124.37, 1610.51, 3537.56, 124.37, 1599.81, 3532.3, 121.31, 1605.79],
        [3532.3, 121.31, 1605.79, 3537.56, 124.37, 1599.81, 3531.1, 121.31, 1599.51],
        [3537.56, 124.37, 1599.81, 3537.28, 124.37, 1598.34, 3531.1, 121.31, 1599.51]
      ]
    }],
    outline: [[3536.15, 1611.16], [3543.89, 1609.69], [3541.86, 1599], [3532.86, 1600.71], [3534.05, 1606.99], [3533.32, 1607.13], [3533.71, 1609.16]],
    doors: [
      { on: [[3532.86, 1600.71], [3534.05, 1606.99]], s: 3.2, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[3543.89, 1609.69], [3541.86, 1599]], s: 5.44, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of 1981–85 at Dischmastrasse 87a (Einfamilienhaus in the register, two storeys; ridge 116.9; batch 3 of
    // 11/1769/994, 74 m²). No photograph shows it (Mapillary has no views up the Dischma; no web search could be run this
    // round): white render under larch boards, dark frames and a timber balcony to the valley are guessed.
    id: 'w314876886', name: 'the house at Dischmastrasse 87a',
    exclude: [{ x: 3539.1, z: 1543.7, r: 3 }],
    floor: 107.58, storey: 3.3, base: 106.53, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 110.88, colour: C.freshLarch },
    parts: [
      { ring: [[3543.04, 1538.47], [3536.76, 1537.55], [3535.07, 1549.02], [3541.36, 1549.94]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [3544.74, 114.54, 1537.2, 3542.24, 116.88, 1543.89, 3543.73, 116.88, 1544.11],
        [3543.73, 116.88, 1544.11, 3542.24, 116.88, 1543.89, 3542.62, 114.55, 1551.64],
        [3542.62, 114.55, 1551.64, 3542.24, 116.88, 1543.89, 3533.37, 114.55, 1550.28],
        [3542.24, 116.88, 1543.89, 3535.96, 116.88, 1542.97, 3533.37, 114.55, 1550.28],
        [3533.37, 114.55, 1550.28, 3535.96, 116.88, 1542.97, 3534.47, 116.88, 1542.75],
        [3534.47, 116.88, 1542.75, 3535.96, 116.88, 1542.97, 3535.49, 114.54, 1535.84],
        [3535.96, 116.88, 1542.97, 3542.24, 116.88, 1543.89, 3535.49, 114.54, 1535.84],
        [3542.24, 116.88, 1543.89, 3544.74, 114.54, 1537.2, 3535.49, 114.54, 1535.84]
      ]
    }],
    outline: [[3543.04, 1538.47], [3536.76, 1537.55], [3535.07, 1549.02], [3541.36, 1549.94]],
    balconies: [
      { on: [[3536.76, 1537.55], [3535.07, 1549.02]], s0: 0.5, s1: 11, floors: [110.88], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[3536.76, 1537.55], [3535.07, 1549.02]], s: 5.8, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[3540.62, 1542.74, 117.78]]
  },
  {
    // A big stable of 1991–95 at Dischmastrasse 78.1 (ridge 131.1; batches 0 of 11/1769/991, 6 of 11/1769/992, 374 m²),
    // two volumes on a slope falling 4 m across them. No photograph shows it (Mapillary has no views up the Dischma; no
    // web search could be run this round): a concrete foot with a row of small windows under larch boards and wide doors
    // are guessed.
    id: 'w314876920', name: 'the stable at Dischmastrasse 78.1',
    exclude: [{ x: 3559.8, z: 1786.9, r: 3 }, { x: 3559.1, z: 1774.3, r: 3 }],
    floor: 116.96, storey: 2.65, base: 115.91, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 119.61, colour: C.larch },
    winUpTo: 119.61,
    parts: [
      { ring: [[3565.42, 1780.49], [3570.8, 1789.69], [3557.51, 1797.47], [3548.62, 1782.29], [3559.36, 1776]], roof: 0 },
      { ring: [[3554.37, 1778.92], [3551.11, 1773.35], [3560.39, 1767.92], [3567.15, 1779.48], [3565.42, 1780.49]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [3564.03, 131.14, 1793.66, 3555.14, 131.14, 1778.47, 3547.26, 127.28, 1781.93],
        [3547.26, 127.28, 1781.93, 3555.14, 131.14, 1778.47, 3554.64, 131.14, 1777.61],
        [3558.86, 129, 1775.14, 3554.64, 131.14, 1777.61, 3559.36, 129, 1776],
        [3554.64, 131.14, 1777.61, 3555.14, 131.14, 1778.47, 3559.36, 129, 1776],
        [3559.36, 129, 1776, 3555.14, 131.14, 1778.47, 3561.45, 129, 1779.57],
        [3561.45, 129, 1779.57, 3555.14, 131.14, 1778.47, 3562.87, 129, 1781.99],
        [3555.14, 131.14, 1778.47, 3564.03, 131.14, 1793.66, 3562.87, 129, 1781.99],
        [3565.42, 127.7, 1780.49, 3562.87, 129, 1781.99, 3565.92, 127.7, 1781.35],
        [3562.87, 129, 1781.99, 3564.03, 131.14, 1793.66, 3565.92, 127.7, 1781.35],
        [3566.79, 127.26, 1780.85, 3565.92, 127.7, 1781.35, 3572.17, 127.26, 1790.05],
        [3565.92, 127.7, 1781.35, 3564.03, 131.14, 1793.66, 3572.17, 127.26, 1790.05],
        [3572.17, 127.26, 1790.05, 3564.03, 131.14, 1793.66, 3564.53, 131.14, 1794.52],
        [3564.53, 131.14, 1794.52, 3564.03, 131.14, 1793.66, 3557.15, 127.28, 1798.84],
        [3564.03, 131.14, 1793.66, 3547.26, 127.28, 1781.93, 3557.15, 127.28, 1798.84]
      ]
    }, {
      skin: 'roof',
      tris: [
        [3562.87, 130.07, 1781.99, 3565.42, 128.77, 1780.49, 3561.45, 130.07, 1779.57],
        [3561.45, 130.07, 1779.57, 3565.42, 128.77, 1780.49, 3559.36, 130.07, 1776],
        [3559.36, 130.07, 1776, 3558.86, 130.07, 1775.14, 3554.37, 127.9, 1778.93],
        [3558.86, 130.07, 1775.14, 3556.1, 130.07, 1770.43, 3554.37, 127.9, 1778.93],
        [3553.5, 127.52, 1779.43, 3554.37, 127.9, 1778.93, 3549.74, 127.52, 1773],
        [3554.37, 127.9, 1778.93, 3556.1, 130.07, 1770.43, 3549.74, 127.52, 1773],
        [3549.74, 127.52, 1773, 3556.1, 130.07, 1770.43, 3555.6, 130.07, 1769.57],
        [3555.6, 130.07, 1769.57, 3556.1, 130.07, 1770.43, 3560.75, 127.46, 1766.55],
        [3556.1, 130.07, 1770.43, 3558.86, 130.07, 1775.14, 3560.75, 127.46, 1766.55],
        [3558.86, 130.07, 1775.14, 3559.36, 130.07, 1776, 3560.75, 127.46, 1766.55],
        [3560.75, 127.46, 1766.55, 3559.36, 130.07, 1776, 3568.52, 127.45, 1779.84],
        [3559.36, 130.07, 1776, 3565.42, 128.77, 1780.49, 3568.52, 127.45, 1779.84],
        [3568.52, 127.45, 1779.84, 3565.42, 128.77, 1780.49, 3566.79, 128.33, 1780.85],
        [3566.79, 128.33, 1780.85, 3565.42, 128.77, 1780.49, 3565.92, 128.77, 1781.35]
      ]
    }],
    outline: [[3554.37, 1778.92], [3548.62, 1782.29], [3557.51, 1797.47], [3570.8, 1789.69], [3565.42, 1780.49], [3567.15, 1779.48], [3560.39, 1767.92], [3551.11, 1773.35]],
    doors: [
      { on: [[3570.8, 1789.69], [3565.42, 1780.49]], s: 5.33, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[3548.62, 1782.29], [3557.51, 1797.47]], s: 8.8, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A shed of 1961–70 at Dischmastrasse 93.3 (ridge 127.9; batch 4 of 11/1769/992, 53 m²). No photograph shows it
    // (Mapillary has no views up the Dischma; no web search could be run this round): a concrete foot under larch boards
    // and a wide door are guessed.
    id: 'w314876899', name: 'the shed at Dischmastrasse 93.3',
    exclude: [{ x: 3559.6, z: 1742.4, r: 3 }],
    floor: 121.24, storey: 2.65, base: 120.19, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 123.89, colour: C.larch },
    winUpTo: 123.89,
    parts: [
      { ring: [[3560.41, 1747.8], [3564.76, 1744.13], [3558.82, 1737.08], [3554.46, 1740.75]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [3557.46, 127.92, 1744.31, 3561.82, 127.92, 1740.63, 3558.91, 126.19, 1736.02],
        [3558.91, 126.19, 1736.02, 3561.82, 127.92, 1740.63, 3562.39, 127.92, 1740.15],
        [3562.39, 127.92, 1740.15, 3561.82, 127.92, 1740.63, 3565.82, 126.19, 1744.22],
        [3561.82, 127.92, 1740.63, 3557.46, 127.92, 1744.31, 3565.82, 126.19, 1744.22],
        [3565.82, 126.19, 1744.22, 3557.46, 127.92, 1744.31, 3560.32, 126.19, 1748.85],
        [3560.32, 126.19, 1748.85, 3557.46, 127.92, 1744.31, 3556.89, 127.92, 1744.79],
        [3556.89, 127.92, 1744.79, 3557.46, 127.92, 1744.31, 3553.41, 126.19, 1740.66],
        [3557.46, 127.92, 1744.31, 3558.91, 126.19, 1736.02, 3553.41, 126.19, 1740.66]
      ]
    }],
    outline: [[3560.41, 1747.8], [3564.76, 1744.13], [3558.82, 1737.08], [3554.46, 1740.75]],
    doors: [
      { on: [[3554.46, 1740.75], [3560.41, 1747.8]], s: 4.61, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // The hunting lodge at Bärgalpweg 15 (Jagdhütte in the register, before 1919, one storey; ridge 331.1; batches 0 of
    // 11/1769/1000, 1 and 0 of 11/1769/1001, 216 m²), three volumes stepping up the slope at the Bärgalp. No photograph
    // shows it (Mapillary has no views up the Dischma; no web search could be run this round): grey logs over a rubble
    // foot and small windows are guessed after the huts and stables of the Davos alps (grey weathered logs and boards on
    // rubble feet, roofs of grey slabs).
    id: 'w328287566', name: 'the hunting lodge at Bärgalpweg 15',
    exclude: [{ x: 3557.6, z: 812.8, r: 3 }, { x: 3563.4, z: 798.9, r: 3 }, { x: 3559.8, z: 807.2, r: 3 }],
    floor: 313.55, storey: 3.14, base: 312.5, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 316.69, colour: C.greyLogs },
    winUpTo: 316.69,
    parts: [
      { ring: [[3550.97, 811.66], [3553.04, 808.37], [3562.05, 814.05], [3560.01, 817.36]], roof: 0 },
      { ring: [[3569.79, 798.02], [3565.82, 804.32], [3556.84, 798.66], [3558.63, 795.82], [3560.45, 796.97], [3562.64, 793.51]], roof: 1 },
      { ring: [[3562.05, 814.05], [3565.98, 807.82], [3565.2, 807.33], [3566.52, 805.12], [3558.24, 799.89], [3552.93, 808.3]], roof: 2 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [3553.04, 320.77, 808.37, 3550.97, 320.4, 811.66, 3553.89, 320.77, 808.91],
        [3564.04, 321.13, 810.89, 3562.05, 320.77, 814.05, 3564.08, 321.13, 810.91],
        [3564.08, 321.13, 810.91, 3562.05, 320.77, 814.05, 3560.01, 320.4, 817.36],
        [3562.05, 320.77, 814.05, 3561.24, 320.77, 813.54, 3560.01, 320.4, 817.36],
        [3561.24, 320.77, 813.54, 3553.89, 320.77, 808.91, 3560.01, 320.4, 817.36],
        [3553.89, 320.77, 808.91, 3550.97, 320.4, 811.66, 3560.01, 320.4, 817.36]
      ]
    }, {
      skin: 'slate',
      tris: [
        [3566.98, 331.08, 795.06, 3566.45, 331.08, 795.91, 3571.17, 329.02, 797.71],
        [3566.45, 331.08, 795.91, 3562.47, 331.08, 802.22, 3571.17, 329.02, 797.71],
        [3571.17, 329.02, 797.71, 3562.47, 331.08, 802.22, 3566.13, 329.02, 805.7],
        [3566.13, 329.02, 805.7, 3562.47, 331.08, 802.22, 3561.94, 331.08, 803.06],
        [3561.94, 331.08, 803.06, 3562.47, 331.08, 802.22, 3555.46, 328.5, 798.97],
        [3558.32, 328.5, 794.44, 3555.46, 328.5, 798.97, 3560.14, 329.22, 795.59],
        [3555.46, 328.5, 798.97, 3562.47, 331.08, 802.22, 3560.14, 329.22, 795.59],
        [3562.47, 331.08, 802.22, 3566.45, 331.08, 795.91, 3560.14, 329.22, 795.59],
        [3560.14, 329.22, 795.59, 3566.45, 331.08, 795.91, 3562.33, 329.23, 792.13],
        [3566.45, 331.08, 795.91, 3566.98, 331.08, 795.06, 3562.33, 329.23, 792.13]
      ]
    }, {
      skin: 'slate',
      tris: [
        [3562.93, 325.71, 802.51, 3562.78, 325.71, 802.76, 3565.82, 324.21, 804.32],
        [3566.19, 324.21, 803.73, 3565.82, 324.21, 804.32, 3567.88, 323.33, 804.8],
        [3567.88, 323.33, 804.8, 3565.82, 324.21, 804.32, 3566.56, 323.3, 807.01],
        [3565.82, 324.21, 804.32, 3562.78, 325.71, 802.76, 3566.56, 323.3, 807.01],
        [3562.78, 325.71, 802.76, 3557.47, 325.71, 811.17, 3566.56, 323.3, 807.01],
        [3567.36, 322.89, 807.51, 3566.56, 323.3, 807.01, 3562.36, 322.89, 815.43],
        [3566.56, 323.3, 807.01, 3557.47, 325.71, 811.17, 3562.36, 322.89, 815.43],
        [3562.36, 322.89, 815.43, 3557.47, 325.71, 811.17, 3556.94, 325.71, 812.01],
        [3556.94, 325.71, 812.01, 3557.47, 325.71, 811.17, 3551.55, 322.89, 808.62],
        [3551.55, 322.89, 808.62, 3557.47, 325.71, 811.17, 3557.55, 322.89, 799.11],
        [3557.47, 325.71, 811.17, 3562.78, 325.71, 802.76, 3557.55, 322.89, 799.11],
        [3562.78, 325.71, 802.76, 3562.93, 325.71, 802.51, 3557.55, 322.89, 799.11]
      ]
    }],
    outline: [[3562.05, 814.05], [3565.98, 807.82], [3565.2, 807.33], [3566.52, 805.12], [3558.24, 799.89], [3552.93, 808.3], [3553.04, 808.37], [3550.97, 811.66], [3560.01, 817.36]],
    more: [{ id: 'w328287566', ring: [[3562.64, 793.51], [3560.45, 796.97], [3558.63, 795.82], [3556.84, 798.66], [3565.82, 804.32], [3569.79, 798.02]] }],
    doors: [
      { on: [[3553.04, 808.37], [3550.97, 811.66]], s: 1.94, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[3560.07, 805.35, 326.61]]
  },
  {
    // The farmhouse at Dischmastrasse 89 (before 1919 in the register, two storeys; ridge 135.6; batch 1 of 11/1769/993,
    // 111 m²). No photograph shows it (Mapillary has no views up the Dischma; no web search could be run this round): a
    // whitewashed ground floor under dark logs, green shutters and a carved balcony are guessed after the Walser
    // farmhouses of the Dischma (dark weathered logs over a whitewashed stone ground floor, small windows with green or
    // brown shutters, shallow roofs of grey slabs).
    id: 'w314876879', name: 'the farmhouse at Dischmastrasse 89',
    exclude: [{ x: 3564.4, z: 1622.4, r: 3 }],
    floor: 125.24, storey: 2.86, base: 124.19, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 128.1, colour: C.logs },
    parts: [
      { ring: [[3572.57, 1620.09], [3561.33, 1629.6], [3556.21, 1623.54], [3564.71, 1616.36], [3565.65, 1617.46], [3568.42, 1615.18]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [3557.5, 135.64, 1626.61, 3558.26, 135.64, 1625.97, 3554.8, 134.4, 1623.42],
        [3564.83, 134.4, 1614.95, 3554.8, 134.4, 1623.42, 3565.77, 134.83, 1616.06],
        [3554.8, 134.4, 1623.42, 3558.26, 135.64, 1625.97, 3565.77, 134.83, 1616.06],
        [3558.26, 135.64, 1625.97, 3569.51, 135.64, 1616.47, 3565.77, 134.83, 1616.06],
        [3565.77, 134.83, 1616.06, 3569.51, 135.64, 1616.47, 3568.55, 134.85, 1613.79],
        [3568.55, 134.85, 1613.79, 3569.51, 135.64, 1616.47, 3570.27, 135.64, 1615.82],
        [3570.27, 135.64, 1615.82, 3569.51, 135.64, 1616.47, 3573.98, 133.87, 1620.21],
        [3569.51, 135.64, 1616.47, 3558.26, 135.64, 1625.97, 3573.98, 133.87, 1620.21],
        [3573.98, 133.87, 1620.21, 3558.26, 135.64, 1625.97, 3561.21, 133.87, 1631],
        [3558.26, 135.64, 1625.97, 3557.5, 135.64, 1626.61, 3561.21, 133.87, 1631]
      ]
    }],
    outline: [[3572.57, 1620.09], [3561.33, 1629.6], [3556.21, 1623.54], [3564.71, 1616.36], [3565.65, 1617.46], [3568.42, 1615.18]],
    balconies: [
      { on: [[3564.71, 1616.36], [3556.21, 1623.54]], s0: 0.5, s1: 10.5, floors: [128.1, 130.96], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[3561.33, 1629.6], [3572.57, 1620.09]], s: 7.36, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[3562.55, 1623.52, 136.54]]
  },
  {
    // The stable of the farm at Dischmastrasse 89 (the register gives it the farmhouse's entry; ridge 134.8; batch 2 of
    // 11/1769/993, 62 m²) against the farmhouse's south side. No photograph shows it (Mapillary has no views up the
    // Dischma; no web search could be run this round): dark boards over a rubble foot and a hay door are guessed after the
    // barns and stables of the Dischma (dark boards over a rubble foot, a hay door up the slope).
    id: 'w1525791666', name: 'the stable at Dischmastrasse 89',
    exclude: [{ x: 3570.1, z: 1613.5, r: 3 }],
    floor: 125.31, storey: 2.65, base: 124.26, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 127.96, colour: C.barn },
    winUpTo: 127.96,
    parts: [
      { ring: [[3571.2, 1618.46], [3576.89, 1613.65], [3572.95, 1608.99], [3563.31, 1617.14], [3563.51, 1617.38]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [3571.68, 133.19, 1619.04, 3577.95, 133.19, 1613.74, 3571.2, 133.54, 1618.46],
        [3577.95, 133.19, 1613.74, 3575.09, 134.82, 1611.53, 3571.2, 133.54, 1618.46],
        [3571.2, 133.54, 1618.46, 3575.09, 134.82, 1611.53, 3569.4, 134.82, 1616.34],
        [3569.4, 134.82, 1616.34, 3575.09, 134.82, 1611.53, 3568.42, 134.29, 1615.18],
        [3565.65, 134.27, 1617.46, 3568.42, 134.29, 1615.18, 3564.71, 133.76, 1616.36],
        [3562.94, 133.76, 1617.86, 3563.51, 133.76, 1617.38, 3562.25, 133.39, 1617.05],
        [3563.51, 133.76, 1617.38, 3564.71, 133.76, 1616.36, 3562.25, 133.39, 1617.05],
        [3562.25, 133.39, 1617.05, 3564.71, 133.76, 1616.36, 3573.04, 133.39, 1607.94],
        [3564.71, 133.76, 1616.36, 3568.42, 134.29, 1615.18, 3573.04, 133.39, 1607.94],
        [3568.42, 134.29, 1615.18, 3575.09, 134.82, 1611.53, 3573.04, 133.39, 1607.94],
        [3573.04, 133.39, 1607.94, 3575.09, 134.82, 1611.53, 3575.66, 134.82, 1611.04],
        [3575.09, 134.82, 1611.53, 3577.95, 133.19, 1613.74, 3575.66, 134.82, 1611.04]
      ]
    }],
    outline: [[3571.2, 1618.46], [3576.89, 1613.65], [3572.95, 1608.99], [3563.31, 1617.14], [3563.51, 1617.38]],
    doors: [
      { on: [[3563.51, 1617.38], [3571.2, 1618.46]], s: 3.88, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[3572.95, 1608.99], [3563.31, 1617.14]], s: 6.31, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A small house of 1919–45 at Dischmastrasse 91 (two storeys in the register; ridge 138.0; batch 5 of 11/1769/993, 49
    // m²). No photograph shows it (Mapillary has no views up the Dischma; no web search could be run this round): white
    // render under a storey of dark timber and brown shutters are guessed after the holiday chalets of the Dischma (white
    // render under a storey of dark timber, a timber balcony to the valley).
    id: 'w314876911', name: 'the house at Dischmastrasse 91',
    exclude: [{ x: 3578.6, z: 1632, r: 3 }],
    floor: 129.41, storey: 3.3, base: 128.36, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 132.71, colour: C.logs },
    parts: [
      { ring: [[3577.45, 1637.1], [3581.98, 1633.9], [3580.9, 1632.36], [3583.39, 1630.56], [3580.8, 1626.9], [3573.76, 1631.88]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [3572.71, 136.59, 1631.71, 3575.62, 137.99, 1634.51, 3580.98, 136.59, 1625.85],
        [3575.62, 137.99, 1634.51, 3582.66, 137.99, 1629.52, 3580.98, 136.59, 1625.85],
        [3580.98, 136.59, 1625.85, 3582.66, 137.99, 1629.52, 3583.27, 137.99, 1629.09],
        [3583.27, 137.99, 1629.09, 3582.66, 137.99, 1629.52, 3584.44, 137.16, 1630.73],
        [3584.44, 137.16, 1630.73, 3582.66, 137.99, 1629.52, 3581.94, 137.15, 1632.54],
        [3582.66, 137.99, 1629.52, 3575.62, 137.99, 1634.51, 3581.94, 137.15, 1632.54],
        [3583.03, 136.38, 1634.08, 3581.94, 137.15, 1632.54, 3577.27, 136.38, 1638.15],
        [3581.94, 137.15, 1632.54, 3575.62, 137.99, 1634.51, 3577.27, 136.38, 1638.15],
        [3577.27, 136.38, 1638.15, 3575.62, 137.99, 1634.51, 3575, 137.99, 1634.94],
        [3575.62, 137.99, 1634.51, 3572.71, 136.59, 1631.71, 3575, 137.99, 1634.94]
      ]
    }],
    outline: [[3577.45, 1637.1], [3581.98, 1633.9], [3580.9, 1632.36], [3583.39, 1630.56], [3580.8, 1626.9], [3573.76, 1631.88]],
    doors: [
      { on: [[3577.45, 1637.1], [3581.98, 1633.9]], s: 2.77, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[3579.86, 1630.4, 138.89]]
  },
  {
    // The house Lärchenegg at Dischmastrasse 93 (1971–80 in the register, two storeys; ridge 143.9; batch 3 of
    // 11/1769/992, 63 m²). No photograph shows it (Mapillary has no views up the Dischma; no web search could be run this
    // round): white render under a storey of dark timber, green shutters and a timber balcony to the valley are guessed
    // after the holiday chalets of the Dischma (white render under a storey of dark timber, a timber balcony to the
    // valley).
    id: 'w314876868', name: 'the house Lärchenegg at Dischmastrasse 93',
    exclude: [{ x: 3580.1, z: 1722.3, r: 3 }],
    floor: 135.36, storey: 3.14, base: 134.31, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 138.5, colour: C.logs },
    parts: [
      { ring: [[3577.84, 1727.48], [3585.27, 1724.48], [3582.31, 1717.14], [3574.88, 1720.14]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [3582.86, 141.54, 1715.84, 3583.8, 143.86, 1720.83, 3584.72, 143.86, 1720.46],
        [3584.72, 143.86, 1720.46, 3583.8, 143.86, 1720.83, 3586.57, 141.89, 1725.03],
        [3583.8, 143.86, 1720.83, 3576.37, 143.86, 1723.83, 3586.57, 141.89, 1725.03],
        [3586.57, 141.89, 1725.03, 3576.37, 143.86, 1723.83, 3577.29, 141.89, 1728.78],
        [3577.29, 141.89, 1728.78, 3576.37, 143.86, 1723.83, 3575.44, 143.86, 1724.21],
        [3575.44, 143.86, 1724.21, 3576.37, 143.86, 1723.83, 3573.58, 141.54, 1719.59],
        [3576.37, 143.86, 1723.83, 3583.8, 143.86, 1720.83, 3573.58, 141.54, 1719.59],
        [3583.8, 143.86, 1720.83, 3582.86, 141.54, 1715.84, 3573.58, 141.54, 1719.59]
      ]
    }],
    outline: [[3577.84, 1727.48], [3585.27, 1724.48], [3582.31, 1717.14], [3574.88, 1720.14]],
    balconies: [
      { on: [[3574.88, 1720.14], [3577.84, 1727.48]], s0: 0.5, s1: 7.25, floors: [138.5], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[3582.31, 1717.14], [3574.88, 1720.14]], s: 4.01, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[3581.13, 1720.94, 144.76]]
  },
  {
    // The farmhouse at Dischmastrasse 78 (Einfamilienhaus in the register, before 1919, three storeys; ridge 129.6;
    // batches 2 and 1 of 11/1769/991, 149 m²) on a slope falling 4 m across it, with its lean-to on the east,
    // OpenStreetMap's small building w1525791667, which its batches hold. No photograph shows it (Mapillary has no views
    // up the Dischma; no web search could be run this round): a whitewashed ground floor under dark logs, green shutters
    // and a carved balcony are guessed after the Walser farmhouses of the Dischma (dark weathered logs over a whitewashed
    // stone ground floor, small windows with green or brown shutters, shallow roofs of grey slabs).
    id: 'w314876873', name: 'the farmhouse at Dischmastrasse 78',
    exclude: [{ x: 3577.4, z: 1803.2, r: 3 }, { x: 3582.8, z: 1800.3, r: 3 }],
    floor: 116.58, storey: 2.65, base: 115.53, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1525791667'],
    timber: { from: 119.23, colour: C.logs },
    parts: [
      { ring: [[3573.76, 1809.95], [3569.81, 1802.77], [3580.98, 1796.61], [3584.94, 1803.78]], roof: 0 },
      { ring: [[3581, 1805.95], [3581.33, 1806.55], [3588.77, 1802.45], [3584.15, 1794.08], [3576.72, 1798.18], [3577.04, 1798.78], [3580.98, 1796.61], [3584.94, 1803.78]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [3571.99, 129.59, 1806.74, 3583.17, 129.59, 1800.57, 3581.38, 126.98, 1795.25],
        [3581.38, 126.98, 1795.25, 3583.17, 129.59, 1800.57, 3584.05, 129.59, 1800.09],
        [3584.05, 129.59, 1800.09, 3583.17, 129.59, 1800.57, 3586.3, 127.16, 1804.17],
        [3583.17, 129.59, 1800.57, 3571.99, 129.59, 1806.74, 3586.3, 127.16, 1804.17],
        [3586.3, 127.16, 1804.17, 3571.99, 129.59, 1806.74, 3573.37, 127.16, 1811.3],
        [3573.37, 127.16, 1811.3, 3571.99, 129.59, 1806.74, 3571.12, 129.59, 1807.22],
        [3571.12, 129.59, 1807.22, 3571.99, 129.59, 1806.74, 3568.45, 126.98, 1802.38],
        [3571.99, 129.59, 1806.74, 3581.38, 126.98, 1795.25, 3568.45, 126.98, 1802.38]
      ]
    }, {
      skin: 'slate',
      tris: [
        [3581, 128.4, 1805.95, 3581.33, 128.4, 1806.55, 3581.44, 128.33, 1805.71],
        [3581.44, 128.33, 1805.71, 3581.33, 128.4, 1806.55, 3584.94, 127.79, 1803.78],
        [3581.33, 128.4, 1806.55, 3588.77, 127.26, 1802.45, 3584.94, 127.79, 1803.78],
        [3577.04, 128.4, 1798.78, 3577.48, 128.33, 1798.54, 3576.72, 128.4, 1798.18],
        [3577.48, 128.33, 1798.54, 3580.98, 127.79, 1796.61, 3576.72, 128.4, 1798.18],
        [3576.72, 128.4, 1798.18, 3580.98, 127.79, 1796.61, 3584.15, 127.26, 1794.08],
        [3580.98, 127.79, 1796.61, 3584.94, 127.79, 1803.78, 3584.15, 127.26, 1794.08],
        [3584.94, 127.79, 1803.78, 3588.77, 127.26, 1802.45, 3584.15, 127.26, 1794.08]
      ]
    }],
    outline: [[3577.04, 1798.78], [3569.81, 1802.77], [3573.76, 1809.95], [3581, 1805.95], [3581.33, 1806.55], [3588.77, 1802.45], [3584.15, 1794.08], [3576.72, 1798.18]],
    balconies: [
      { on: [[3569.81, 1802.77], [3573.76, 1809.95]], s0: 0.5, s1: 7.5, floors: [119.23, 121.88, 124.53], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[3588.77, 1802.45], [3584.15, 1794.08]], s: 4.78, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[3579.09, 1801.8, 130.49]]
  },
  {
    // A holiday house of 1961–70 at Dischmastrasse 95 (Ferienhaus in the register, two storeys; ridge 161.1; batch 2 of
    // 11/1769/992, 130 m²) on a slope falling 4 m across it. No photograph shows it (Mapillary has no views up the
    // Dischma; no web search could be run this round): cream render under a storey of larch, brown shutters and a timber
    // balcony to the valley are guessed after the holiday chalets of the Dischma (white render under a storey of dark
    // timber, a timber balcony to the valley).
    id: 'w314876883', name: 'the holiday house at Dischmastrasse 95',
    exclude: [{ x: 3622.3, z: 1726.6, r: 3 }],
    floor: 150.23, storey: 2.79, base: 149.18, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 155.81, colour: C.larch },
    parts: [
      { ring: [[3630.14, 1729.4], [3622.46, 1718.4], [3614.5, 1723.97], [3622.18, 1734.96]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [3622.71, 158.55, 1717.01, 3618.11, 161.07, 1721.44, 3631.54, 158.55, 1729.65],
        [3618.11, 161.07, 1721.44, 3625.8, 161.07, 1732.44, 3631.54, 158.55, 1729.65],
        [3631.54, 158.55, 1729.65, 3625.8, 161.07, 1732.44, 3626.37, 161.07, 1733.26],
        [3626.37, 161.07, 1733.26, 3625.8, 161.07, 1732.44, 3621.93, 158.55, 1736.35],
        [3625.8, 161.07, 1732.44, 3618.11, 161.07, 1721.44, 3621.93, 158.55, 1736.35],
        [3621.93, 158.55, 1736.35, 3618.11, 161.07, 1721.44, 3613.11, 158.55, 1723.72],
        [3613.11, 158.55, 1723.72, 3618.11, 161.07, 1721.44, 3617.54, 161.07, 1720.62],
        [3618.11, 161.07, 1721.44, 3622.71, 158.55, 1717.01, 3617.54, 161.07, 1720.62]
      ]
    }],
    outline: [[3630.14, 1729.4], [3622.46, 1718.4], [3614.5, 1723.97], [3622.18, 1734.96]],
    balconies: [
      { on: [[3622.46, 1718.4], [3614.5, 1723.97]], s0: 0.5, s1: 9, floors: [153.02, 155.81], depth: 1.3, rail: 'timber' },
      { on: [[3614.5, 1723.97], [3622.18, 1734.96]], s0: 0.5, s1: 12.75, floors: [153.02, 155.81], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[3614.5, 1723.97], [3622.18, 1734.96]], s: 6.7, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[3624.02, 1728.32, 161.97]]
  },
  {
    // A small holiday house of 1961–70 at Dischmastrasse 97 (Ferienhaus in the register, two storeys; ridge 164.5; batch 1
    // of 11/1770/992, 50 m²). No photograph shows it (Mapillary has no views up the Dischma; no web search could be run
    // this round): white render under a storey of dark timber and green shutters are guessed after the holiday chalets of
    // the Dischma (white render under a storey of dark timber, a timber balcony to the valley).
    id: 'w314876878', name: 'the holiday house at Dischmastrasse 97',
    exclude: [{ x: 3702.1, z: 1764.2, r: 3 }],
    floor: 156.87, storey: 3.18, base: 155.82, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 160.05, colour: C.logs },
    parts: [
      { ring: [[3706.57, 1766.62], [3705.77, 1760.69], [3697.53, 1761.81], [3698.33, 1767.74]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [3701.9, 164.48, 1768.01, 3701.8, 164.48, 1767.27, 3697.69, 163.45, 1768.58],
        [3701.8, 164.48, 1767.27, 3700.99, 164.48, 1761.34, 3697.69, 163.45, 1768.58],
        [3697.69, 163.45, 1768.58, 3700.99, 164.48, 1761.34, 3696.68, 163.45, 1761.17],
        [3696.68, 163.45, 1761.17, 3700.99, 164.48, 1761.34, 3700.89, 164.48, 1760.6],
        [3707.41, 163.45, 1767.26, 3701.8, 164.48, 1767.27, 3701.9, 164.48, 1768.01],
        [3700.89, 164.48, 1760.6, 3700.99, 164.48, 1761.34, 3706.41, 163.45, 1759.85],
        [3700.99, 164.48, 1761.34, 3701.8, 164.48, 1767.27, 3706.41, 163.45, 1759.85],
        [3701.8, 164.48, 1767.27, 3707.41, 163.45, 1767.26, 3706.41, 163.45, 1759.85]
      ]
    }],
    outline: [[3706.57, 1766.62], [3705.77, 1760.69], [3697.53, 1761.81], [3698.33, 1767.74]],
    doors: [
      { on: [[3698.33, 1767.74], [3706.57, 1766.62]], s: 4.16, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[3702.44, 1765.29, 165.38]]
  },
  {
    // A barn east of the holiday house at Dischmastrasse 97, with no entry in the register (ridge 167.8; batch 0 of
    // 11/1770/992, 116 m²). No photograph shows it (Mapillary has no views up the Dischma; no web search could be run this
    // round): dark boards over a rubble foot and a hay door are guessed after the barns and stables of the Dischma (dark
    // boards over a rubble foot, a hay door up the slope).
    id: 'w314876876', name: 'the barn east of Dischmastrasse 97',
    exclude: [{ x: 3756.4, z: 1759.8, r: 3 }],
    floor: 157.27, storey: 2.65, base: 156.22, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 159.92, colour: C.barn },
    winUpTo: 159.92,
    parts: [
      { ring: [[3763.96, 1762.23], [3755.85, 1751.91], [3748.87, 1757.39], [3756.98, 1767.71]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [3752.67, 167.75, 1753.14, 3753.29, 167.75, 1753.93, 3756.02, 166.16, 1750.51],
        [3756.02, 166.16, 1750.51, 3753.29, 167.75, 1753.93, 3765.36, 166.16, 1762.4],
        [3753.29, 167.75, 1753.93, 3761.39, 167.75, 1764.25, 3765.36, 166.16, 1762.4],
        [3765.36, 166.16, 1762.4, 3761.39, 167.75, 1764.25, 3762.01, 167.75, 1765.03],
        [3762.01, 167.75, 1765.03, 3761.39, 167.75, 1764.25, 3756.81, 164.95, 1769.11],
        [3761.39, 167.75, 1764.25, 3753.29, 167.75, 1753.93, 3756.81, 164.95, 1769.11],
        [3756.81, 164.95, 1769.11, 3753.29, 167.75, 1753.93, 3747.47, 164.95, 1757.23],
        [3753.29, 167.75, 1753.93, 3752.67, 167.75, 1753.14, 3747.47, 164.95, 1757.23]
      ]
    }],
    outline: [[3763.96, 1762.23], [3755.85, 1751.91], [3748.87, 1757.39], [3756.98, 1767.71]],
    doors: [
      { on: [[3763.96, 1762.23], [3755.85, 1751.91]], s: 6.56, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1919–45 at Dischmastrasse 99.1 (ridge 143.2; batches 2 and 0 and 1 of 11/1770/989, 76 m²); the survey's
    // slab at the ground on its west, a dung plate, is taken out and not built. No photograph shows it (Mapillary has no
    // views up the Dischma; no web search could be run this round): dark boards over a rubble foot and a hay door are
    // guessed after the barns and stables of the Dischma (dark boards over a rubble foot, a hay door up the slope).
    id: 'w314876870', name: 'the barn at Dischmastrasse 99.1',
    exclude: [{ x: 3785.8, z: 2024.3, r: 3 }, { x: 3780.7, z: 2022.5, r: 3 }],
    floor: 132.65, storey: 2.7, base: 131.6, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 135.35, colour: C.barn },
    winUpTo: 135.35,
    parts: [
      { ring: [[3789, 2027.43], [3788.74, 2021.02], [3782.6, 2021.27], [3782.86, 2027.68]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [3781.56, 140.49, 2020.31, 3782.72, 143.18, 2024.32, 3789.7, 140.49, 2019.98],
        [3782.72, 143.18, 2024.32, 3788.87, 143.18, 2024.07, 3789.7, 140.49, 2019.98],
        [3789.7, 140.49, 2019.98, 3788.87, 143.18, 2024.07, 3789.87, 143.18, 2024.03],
        [3789.87, 143.18, 2024.03, 3788.87, 143.18, 2024.07, 3790.04, 140.49, 2028.39],
        [3788.87, 143.18, 2024.07, 3782.72, 143.18, 2024.32, 3790.04, 140.49, 2028.39],
        [3790.04, 140.49, 2028.39, 3782.72, 143.18, 2024.32, 3781.9, 140.49, 2028.72],
        [3781.9, 140.49, 2028.72, 3782.72, 143.18, 2024.32, 3781.72, 143.18, 2024.36],
        [3782.72, 143.18, 2024.32, 3781.56, 140.49, 2020.31, 3781.72, 143.18, 2024.36]
      ]
    }],
    outline: [[3789, 2027.43], [3788.74, 2021.02], [3782.6, 2021.27], [3782.86, 2027.68]],
    doors: [
      { on: [[3782.6, 2021.27], [3782.86, 2027.68]], s: 3.21, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[3789, 2027.43], [3788.74, 2021.02]], s: 3.21, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The farmhouse at Dischmastrasse 101 (Einfamilienhaus in the register, before 1919, two storeys; ridge 146.8; batch 1
    // of 11/1770/988, 113 m²). No photograph shows it (Mapillary has no views up the Dischma; no web search could be run
    // this round): a whitewashed ground floor under dark logs, brown shutters and a carved balcony are guessed after the
    // Walser farmhouses of the Dischma (dark weathered logs over a whitewashed stone ground floor, small windows with
    // green or brown shutters, shallow roofs of grey slabs).
    id: 'w314876894', name: 'the farmhouse at Dischmastrasse 101',
    exclude: [{ x: 3821.4, z: 2115.4, r: 3 }],
    floor: 135.84, storey: 3.22, base: 134.79, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 139.06, colour: C.logs },
    parts: [
      { ring: [[3814.7, 2114.71], [3824.99, 2107.16], [3827.69, 2110.84], [3824.35, 2113.29], [3828.11, 2118.42], [3821.17, 2123.51]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [3824.35, 143.81, 2113.29, 3824.65, 143.81, 2113.7, 3824.75, 143.67, 2113],
        [3824.65, 143.81, 2113.7, 3828.39, 142.5, 2110.95, 3824.75, 143.67, 2113],
        [3824.75, 143.67, 2113, 3828.39, 142.5, 2110.95, 3822.05, 143.67, 2109.32],
        [3828.39, 142.5, 2110.95, 3825.1, 142.5, 2106.46, 3822.05, 143.67, 2109.32],
        [3825.1, 142.5, 2106.46, 3819.92, 144.31, 2110.26, 3822.05, 143.67, 2109.32],
        [3819.92, 144.31, 2110.26, 3820.21, 144.31, 2110.66, 3822.05, 143.67, 2109.32],
        [3814.01, 144.52, 2114.6, 3817.78, 146.82, 2112.45, 3817.49, 146.82, 2112.06],
        [3821.75, 144.52, 2108.91, 3817.49, 146.82, 2112.06, 3822.05, 144.52, 2109.32],
        [3817.49, 146.82, 2112.06, 3817.78, 146.82, 2112.45, 3822.05, 144.52, 2109.32],
        [3822.05, 144.52, 2109.32, 3817.78, 146.82, 2112.45, 3824.75, 144.52, 2113],
        [3817.78, 146.82, 2112.45, 3824.25, 146.82, 2121.25, 3824.75, 144.52, 2113],
        [3824.75, 144.52, 2113, 3824.25, 146.82, 2121.25, 3828.81, 144.52, 2118.53],
        [3828.81, 144.52, 2118.53, 3824.25, 146.82, 2121.25, 3824.53, 146.82, 2121.65],
        [3824.53, 146.82, 2121.65, 3824.25, 146.82, 2121.25, 3821.06, 144.52, 2124.21],
        [3824.25, 146.82, 2121.25, 3817.78, 146.82, 2112.45, 3821.06, 144.52, 2124.21],
        [3817.78, 146.82, 2112.45, 3814.01, 144.52, 2114.6, 3821.06, 144.52, 2124.21]
      ]
    }],
    outline: [[3814.7, 2114.71], [3824.99, 2107.16], [3827.69, 2110.84], [3824.35, 2113.29], [3828.11, 2118.42], [3821.17, 2123.51]],
    balconies: [
      { on: [[3824.99, 2107.16], [3814.7, 2114.71]], s0: 0.5, s1: 12.25, floors: [139.06], depth: 1.1, rail: 'carved' },
      { on: [[3824.99, 2107.16], [3814.7, 2114.71]], s0: 4.25, s1: 12.25, floors: [142.28], depth: 1.1, rail: 'carved' },
      { on: [[3814.7, 2114.71], [3821.17, 2123.51]], s0: 0.5, s1: 10.25, floors: [139.06, 142.28], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[3814.7, 2114.71], [3821.17, 2123.51]], s: 5.46, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[3819.23, 2115.95, 147.72]]
  },
  {
    // A small shed south of the Hof at Dischmastrasse 87, which OpenStreetMap and the register do not have (ridge 120.0;
    // batch 0 of 11/1769/993, 23 m²): its roof reaches well beyond its walls. No photograph shows it (Mapillary has no
    // views up the Dischma; no web search could be run this round): dark boards over a rubble foot and a door are guessed
    // after the barns and stables of the Dischma (dark boards over a rubble foot, a hay door up the slope).
    id: null, name: 'the shed south of the Hof at Dischmastrasse 87',
    exclude: [{ x: 3541.7, z: 1577.9, r: 3 }],
    floor: 113.69, storey: 2.65, base: 112.64, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 116.34, colour: C.barn },
    winUpTo: 116.34,
    parts: [
      { ring: [[3540.33, 1581], [3544.76, 1579.3], [3543.06, 1574.84], [3538.63, 1576.54]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [3544.77, 119.95, 1576.52, 3543.84, 119.95, 1576.88, 3546.05, 119.06, 1579.88],
        [3543.84, 119.95, 1576.88, 3539.41, 119.95, 1578.57, 3546.05, 119.06, 1579.88],
        [3546.05, 119.06, 1579.88, 3539.41, 119.95, 1578.57, 3539.76, 119.06, 1582.29],
        [3539.76, 119.06, 1582.29, 3539.41, 119.95, 1578.57, 3538.47, 119.95, 1578.93],
        [3538.47, 119.95, 1578.93, 3539.41, 119.95, 1578.57, 3537.34, 119.06, 1575.96],
        [3539.41, 119.95, 1578.57, 3543.84, 119.95, 1576.88, 3537.34, 119.06, 1575.96],
        [3537.34, 119.06, 1575.96, 3543.84, 119.95, 1576.88, 3543.63, 119.06, 1573.55],
        [3543.84, 119.95, 1576.88, 3544.77, 119.95, 1576.52, 3543.63, 119.06, 1573.55]
      ]
    }],
    outline: [[3540.33, 1581], [3544.76, 1579.3], [3543.06, 1574.84], [3538.63, 1576.54]],
    doors: [
      { on: [[3538.63, 1576.54], [3540.33, 1581]], s: 1.19, w: 2.2, colour: [0.16, 0.085, 0.045], garage: true }
    ]
  }
];
lowerHouses('dischma-unten', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

/**
 * The buildings the survey has under today's ground (the terrain model runs over them): their batches taken out, their
 * OpenStreetMap footprints given no walls (js/landmarks.js), nothing drawn
 */
export const BURIED = [
  { id: 'w314876869', name: 'the slab at the ground east of the Hof Dischma at Dischmastrasse 85 (in no list of the round; no address in the register)', exclude: [{ x: 3537.6, z: 1466.8, r: 3 }] }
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
  dischmastrasse81: [2700, 45, 530, 2725, 38, 488],
  teufi: [3150, 72, 1030, 3132, 62, 980],
  hof87: [3575, 140, 1665, 3540, 118, 1605],
  laerchenegg: [3625, 158, 1690, 3585, 140, 1740],
  jatzhuette: [1835, 955, 3165, 1795, 946, 3192]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
