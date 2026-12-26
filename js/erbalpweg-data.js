// The small buildings on the slope above the Promenade's west end in Davos Platz (js/erbalpweg.js): the huts, stables and
// houses of the Erbalp and the Erbalpweg high over the town, the stables and garages along the Grüenialpweg and the
// Grüenistrasse, the garages and houses on the Obere Albertistrasse and the small houses above the Promenade down to the
// crematorium's extension: thirty-five buildings OpenStreetMap has and two of its small ones that stood as blank boxes
// beside them, by hand in one module, each its surveyed volumes, its roofs and its look (one more, a garage the survey has
// under today's ground, only taken out). Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
// Photographs: Mapillary has street views from the Promenade of four of them (2014–2026): the garage at Promenade 1a, the
// timber house behind Promenade 1 and the house at Promenade 6 by their bearings, Promenade 3a hidden behind its
// neighbour. A web search for each named building (the Alphütte Erbalp, Aglei, Ursula, the crematorium's extension, the
// flats at Obere Albertistrasse 6) found the architects' photographs of the crematorium's extension, a photograph of a
// hut that may be the Alphütte Erbalp and one of a stepped block that may be Obere Albertistrasse 6, and nothing that fits
// the others. Most buildings are built in the quarter's style, and each one's note says which and what is guessed. The
// quarter: stables and barns of dark boards on rubble feet and old farmhouses of white or cream render with dark logs in
// their gables on the Erbalp and the Grüeni, garages of grey render and a few new houses on the Grüenistrasse and the
// Obere Albertistrasse, chalets and old blocks above the Promenade.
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
    // A narrow lean-to of two storeys against the south-east wall of the house at Erbalpweg 9 (batch 1 of 11/1733/990; the
    // survey's sloping slab before it, batches 0 and 2, lies under today's ground and is left out). No photograph: dark
    // boards over a rendered foot and a plank door are guessed after the farm buildings of the Erbalp.
    id: 'w1528449959', name: 'the lean-to by Erbalpweg 9',
    exclude: [{ x: -2540.4, z: 2136.1, r: 3 }, { x: -2546.1, z: 2140.5, r: 3 }],
    floor: 341.17, storey: 2.72, base: 340.12, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 343.89, colour: C.barn },
    winUpTo: 343.89,
    parts: [
      { ring: [[-2544.42, 2137.12], [-2542.76, 2139.38], [-2535.9, 2134.35], [-2537.56, 2132.09]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2546.29, 350.98, 2136.02, -2546.41, 350.98, 2136.11, -2546.06, 350.87, 2136.34],
        [-2546.06, 350.87, 2136.34, -2546.41, 350.98, 2136.11, -2545.11, 350.45, 2137.63],
        [-2536.76, 350.45, 2131.5, -2537.56, 350.45, 2132.09, -2534.51, 349.43, 2134.57],
        [-2537.56, 350.45, 2132.09, -2541.95, 350.45, 2135.31, -2534.51, 349.43, 2134.57],
        [-2534.51, 349.43, 2134.57, -2541.95, 350.45, 2135.31, -2542.97, 349.43, 2140.78],
        [-2541.95, 350.45, 2135.31, -2544.42, 350.45, 2137.12, -2542.97, 349.43, 2140.78],
        [-2544.42, 350.45, 2137.12, -2545.11, 350.45, 2137.63, -2542.97, 349.43, 2140.78],
        [-2545.11, 350.45, 2137.63, -2546.41, 350.98, 2136.11, -2542.97, 349.43, 2140.78]
      ]
    }],
    outline: [[-2544.42, 2137.12], [-2542.76, 2139.38], [-2535.9, 2134.35], [-2537.56, 2132.09]],
    doors: [
      { on: [[-2542.76, 2139.38], [-2535.9, 2134.35]], s: 4.25, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A small house of 1992 at the top of the Erbalpweg under a saddle roof (ridge 354.3, eaves 351.1; batch 3 of
    // 11/1733/990). No photograph: white render, brown shutters, dark logs on its top storey and a timber balcony to the
    // south are guessed after the houses of the Erbalp.
    id: 'w116881265', name: 'the house at Erbalpweg 9',
    exclude: [{ x: -2543.8, z: 2130.9, r: 3 }],
    floor: 342.16, storey: 2.99, base: 341.11, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 348.14, colour: C.logs },
    parts: [
      { ring: [[-2545.72, 2124.29], [-2544.01, 2126.57], [-2540.91, 2124.3], [-2536.02, 2130.96], [-2545.11, 2137.63], [-2551.68, 2128.67]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2549.12, 354.27, 2125.55, -2548.53, 354.27, 2126.35, -2545.51, 352.58, 2122.9],
        [-2545.51, 352.58, 2122.9, -2548.53, 354.27, 2126.35, -2543.8, 352.57, 2125.18],
        [-2548.53, 354.27, 2126.35, -2541.95, 354.27, 2135.31, -2543.8, 352.57, 2125.18],
        [-2540.69, 351.11, 2122.9, -2543.8, 352.57, 2125.18, -2534.62, 351.11, 2131.17],
        [-2543.8, 352.57, 2125.18, -2541.95, 354.27, 2135.31, -2534.62, 351.11, 2131.17],
        [-2534.62, 351.11, 2131.17, -2541.95, 354.27, 2135.31, -2541.36, 354.27, 2136.12],
        [-2541.36, 354.27, 2136.12, -2541.95, 354.27, 2135.31, -2545.32, 352.64, 2139.03],
        [-2541.95, 354.27, 2135.31, -2548.53, 354.27, 2126.35, -2545.32, 352.64, 2139.03],
        [-2545.32, 352.64, 2139.03, -2548.53, 354.27, 2126.35, -2553.08, 352.64, 2128.45],
        [-2548.53, 354.27, 2126.35, -2549.12, 354.27, 2125.55, -2553.08, 352.64, 2128.45]
      ]
    }],
    outline: [[-2545.72, 2124.29], [-2544.01, 2126.57], [-2540.91, 2124.3], [-2536.02, 2130.96], [-2545.11, 2137.63], [-2551.68, 2128.67]],
    balconies: [
      { on: [[-2545.11, 2137.63], [-2536.02, 2130.96]], s0: 0.5, s1: 10.75, floors: [345.15, 348.14], depth: 1.2, rail: 'timber' },
      { on: [[-2545.11, 2137.63], [-2536.02, 2130.96]], s0: 2, s1: 5.5, floors: [351.13], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[-2536.02, 2130.96], [-2540.91, 2124.3]], s: 4.13, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2547.13, 2129.78, 355.17]]
  },
  {
    // The alpine hut of the Erbalp (1900) under a broad saddle roof (ridge 344.9, eaves 340.2; batch 0 of 11/1734/993). A
    // web search for it found a photograph of a hut that may be it (not sure: the setting fits, the shape roughly): a
    // white rendered ground floor, an upper storey of dark logs, a grey roof. Taken as such; the sides are guessed.
    id: 'w132451771', name: 'the Alphütte Erbalp (Erber Bärgweg 1)',
    exclude: [{ x: -2303.2, z: 1768.6, r: 3 }],
    floor: 333.3, storey: 3.3, base: 332.25, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 336.6, colour: C.logs },
    parts: [
      { ring: [[-2296.54, 1764.06], [-2307.54, 1760.56], [-2310.13, 1768.69], [-2307.63, 1769.49], [-2309.09, 1774.07], [-2300.59, 1776.77]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2308.74, 344.9, 1764.34, -2297.75, 344.9, 1767.84, -2295.92, 341.45, 1763.74],
        [-2295.92, 341.45, 1763.74, -2297.75, 344.9, 1767.84, -2297.27, 344.9, 1767.99],
        [-2297.27, 344.9, 1767.99, -2297.75, 344.9, 1767.84, -2300.27, 340.21, 1777.4],
        [-2309.72, 340.21, 1774.39, -2300.27, 340.21, 1777.4, -2308.26, 342.49, 1769.82],
        [-2300.27, 340.21, 1777.4, -2297.75, 344.9, 1767.84, -2308.26, 342.49, 1769.82],
        [-2297.75, 344.9, 1767.84, -2308.74, 344.9, 1764.34, -2308.26, 342.49, 1769.82],
        [-2308.26, 342.49, 1769.82, -2308.74, 344.9, 1764.34, -2310.76, 342.49, 1769.02],
        [-2310.76, 342.49, 1769.02, -2308.74, 344.9, 1764.34, -2309.22, 344.9, 1764.18],
        [-2309.22, 344.9, 1764.18, -2308.74, 344.9, 1764.34, -2307.87, 341.45, 1759.93],
        [-2308.74, 344.9, 1764.34, -2295.92, 341.45, 1763.74, -2307.87, 341.45, 1759.93]
      ]
    }],
    outline: [[-2296.54, 1764.06], [-2307.54, 1760.56], [-2310.13, 1768.69], [-2307.63, 1769.49], [-2309.09, 1774.07], [-2300.59, 1776.77]],
    doors: [
      { on: [[-2296.54, 1764.06], [-2307.54, 1760.56]], s: 5.77, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2301.18, 1765.8, 345.8]]
  },
  {
    // The herdsman's hut of 1992 by the Erbalp, a single room under a saddle roof (ridge 352.9, eaves 351.0; batch 0 of
    // 11/1734/994). No photograph: dark logs, small windows (one in its gable to the slope) and a door are guessed.
    id: 'w307864649', name: 'the herdsman\'s hut (Erber Bärgweg 2)',
    exclude: [{ x: -2244.7, z: 1648.9, r: 3 }],
    floor: 347.12, storey: 2.65, base: 346.07, colour: C.logs, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-2240.61, 1648.01], [-2242.65, 1645.27], [-2248.92, 1649.95], [-2246.89, 1652.68]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2239.22, 351.51, 1648.21, -2243.57, 352.85, 1650.21, -2242.98, 352.85, 1651.01],
        [-2242.98, 352.85, 1651.01, -2243.57, 352.85, 1650.21, -2247.1, 351.03, 1654.08],
        [-2243.57, 352.85, 1650.21, -2245.61, 352.85, 1647.48, -2247.1, 351.03, 1654.08],
        [-2247.1, 351.03, 1654.08, -2245.61, 352.85, 1647.48, -2250.32, 351.03, 1649.74],
        [-2250.32, 351.03, 1649.74, -2245.61, 352.85, 1647.48, -2246.2, 352.85, 1646.67],
        [-2246.2, 352.85, 1646.67, -2245.61, 352.85, 1647.48, -2242.44, 351.51, 1643.88],
        [-2245.61, 352.85, 1647.48, -2243.57, 352.85, 1650.21, -2242.44, 351.51, 1643.88],
        [-2243.57, 352.85, 1650.21, -2239.22, 351.51, 1648.21, -2242.44, 351.51, 1643.88]
      ]
    }],
    outline: [[-2240.61, 1648.01], [-2242.65, 1645.27], [-2248.92, 1649.95], [-2246.89, 1652.68]],
    doors: [
      { on: [[-2248.92, 1649.95], [-2246.89, 1652.68]], s: 1.7, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // A house of 1969 on the Erbalpweg under a saddle roof (ridge 306.1, eaves 303.8; batch 0 of 11/1736/996). No
    // photograph: broken white render, green shutters, dark logs on its top storey, a carved balcony to the south and a
    // brown roof are guessed.
    id: 'w99444845', name: 'the house at Erbalpweg 8',
    exclude: [{ x: -2071.5, z: 1506.2, r: 3 }],
    floor: 296.52, storey: 2.65, base: 295.47, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 301.82, colour: C.logs },
    parts: [
      { ring: [[-2064.13, 1503.37], [-2074.17, 1498.79], [-2078.91, 1509.16], [-2068.87, 1513.75]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-2066.5, 306.08, 1508.56, -2076.53, 306.08, 1503.97, -2068.38, 303.81, 1515.07],
        [-2068.38, 303.81, 1515.07, -2076.53, 306.08, 1503.97, -2080.23, 303.81, 1509.66],
        [-2080.23, 303.81, 1509.66, -2076.53, 306.08, 1503.97, -2077.44, 306.08, 1503.55],
        [-2077.44, 306.08, 1503.55, -2076.53, 306.08, 1503.97, -2074.66, 303.79, 1497.46],
        [-2074.66, 303.79, 1497.46, -2076.53, 306.08, 1503.97, -2062.81, 303.79, 1502.88],
        [-2076.53, 306.08, 1503.97, -2066.5, 306.08, 1508.56, -2062.81, 303.79, 1502.88],
        [-2062.81, 303.79, 1502.88, -2066.5, 306.08, 1508.56, -2065.59, 306.08, 1508.97],
        [-2066.5, 306.08, 1508.56, -2068.38, 303.81, 1515.07, -2065.59, 306.08, 1508.97]
      ]
    }],
    outline: [[-2064.13, 1503.37], [-2074.17, 1498.79], [-2078.91, 1509.16], [-2068.87, 1513.75]],
    balconies: [
      { on: [[-2078.91, 1509.16], [-2068.87, 1513.75]], s0: 6.75, s1: 10.5, floors: [299.17], depth: 1.2, rail: 'carved' },
      { on: [[-2068.87, 1513.75], [-2064.13, 1503.37]], s0: 0.5, s1: 10.75, floors: [299.17, 301.82], depth: 1.2, rail: 'carved' }
    ],
    doors: [
      { on: [[-2068.87, 1513.75], [-2064.13, 1503.37]], s: 5.71, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2073.67, 1506.27, 306.98]]
  },
  {
    // A stable of 1850 below the Erbalpweg under a saddle roof (ridge 96.0, eaves 94.2; batch 13 of 11/1739/1001). No
    // photograph: dark boards over a rubble foot, a hay door and a dark roof are guessed after the stables of the slope.
    id: 'w307941996', name: 'the stable at Erbalpweg 6',
    exclude: [{ x: -1571.7, z: 943.5, r: 3 }],
    floor: 86.49, storey: 2.65, base: 85.44, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 89.14, colour: C.barn },
    winUpTo: 89.14,
    parts: [
      { ring: [[-1566.48, 942.09], [-1573.04, 938.23], [-1576.99, 944.97], [-1570.43, 948.82]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1573.4, 94.18, 936.86, -1574.9, 95.96, 941.41, -1565.11, 94.18, 941.73],
        [-1574.9, 95.96, 941.41, -1568.34, 95.96, 945.26, -1565.11, 94.18, 941.73],
        [-1565.11, 94.18, 941.73, -1568.34, 95.96, 945.26, -1567.48, 95.96, 945.77],
        [-1567.48, 95.96, 945.77, -1568.34, 95.96, 945.26, -1570.08, 94.33, 950.19],
        [-1568.34, 95.96, 945.26, -1574.9, 95.96, 941.41, -1570.08, 94.33, 950.19],
        [-1570.08, 94.33, 950.19, -1574.9, 95.96, 941.41, -1578.36, 94.33, 945.33],
        [-1578.36, 94.33, 945.33, -1574.9, 95.96, 941.41, -1575.77, 95.96, 940.9],
        [-1574.9, 95.96, 941.41, -1573.4, 94.18, 936.86, -1575.77, 95.96, 940.9]
      ]
    }],
    outline: [[-1566.48, 942.09], [-1573.04, 938.23], [-1576.99, 944.97], [-1570.43, 948.82]],
    doors: [
      { on: [[-1570.43, 948.82], [-1566.48, 942.09]], s: 3.9, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-1573.04, 938.23], [-1576.99, 944.97]], s: 3.91, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable of 1900 by the Grüenialpweg under a saddle roof (ridge 131.8, eaves 129.4; batch 0 of 11/1739/1003) with a
    // flat-roofed annex on its south (batch 1, which OpenStreetMap leaves out: it touches the stable and is taken in). No
    // photograph: dark boards over a rubble foot and a hay door are guessed.
    id: 'w313793760', name: 'the stable at Grüenialpweg 2',
    exclude: [{ x: -1542.8, z: 738.8, r: 3 }, { x: -1541.3, z: 735.1, r: 3 }],
    floor: 118.75, storey: 2.68, base: 117.7, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 121.43, colour: C.barn },
    winUpTo: 121.43,
    parts: [
      { ring: [[-1545.51, 737.85], [-1545.94, 740.46], [-1540.04, 741.26], [-1539.68, 738.63]], top: 126.33 },
      { ring: [[-1537.09, 732.34], [-1544.63, 731.32], [-1545.51, 737.85], [-1537.97, 738.86]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1541.85, 131.83, 739.1, -1541.75, 131.83, 738.35, -1546.35, 129.45, 738.49],
        [-1541.75, 131.83, 738.35, -1540.87, 131.83, 731.83, -1546.35, 129.45, 738.49],
        [-1546.35, 129.45, 738.49, -1540.87, 131.83, 731.83, -1545.27, 129.45, 730.48],
        [-1545.27, 129.45, 730.48, -1540.87, 131.83, 731.83, -1540.77, 131.83, 731.09],
        [-1540.77, 131.83, 731.09, -1540.87, 131.83, 731.83, -1536.25, 129.45, 731.7],
        [-1536.25, 129.45, 731.7, -1540.87, 131.83, 731.83, -1537.33, 129.45, 739.71],
        [-1540.87, 131.83, 731.83, -1541.75, 131.83, 738.35, -1537.33, 129.45, 739.71],
        [-1541.75, 131.83, 738.35, -1541.85, 131.83, 739.1, -1537.33, 129.45, 739.71]
      ]
    }],
    outline: [[-1537.09, 732.34], [-1544.63, 731.32], [-1545.51, 737.85], [-1545.94, 740.46], [-1540.04, 741.26], [-1539.68, 738.63], [-1537.97, 738.86]],
    doors: [
      { on: [[-1544.63, 731.32], [-1545.51, 737.85]], s: 3.29, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-1537.09, 732.34], [-1544.63, 731.32]], s: 3.8, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The old house Grüeni (two storeys) at the foot of the Erbalpweg under a saddle roof (ridge 70.9, eaves 69.2; batch 0
    // of 11/1739/1000). No photograph: cream render, green shutters, dark logs in its gables and a carved balcony are
    // guessed.
    id: 'w127671987', name: 'Grüeni (Erbalpweg 1)',
    exclude: [{ x: -1492.9, z: 993.8, r: 3 }],
    floor: 60.17, storey: 3.01, base: 59.12, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 66.19, colour: C.logs },
    parts: [
      { ring: [[-1487.65, 994.8], [-1491.23, 988.68], [-1498.28, 992.81], [-1494.69, 998.93]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-1490.95, 70.93, 996.73, -1494.54, 70.93, 990.62, -1499.65, 69.53, 992.46],
        [-1499.65, 69.53, 992.46, -1494.54, 70.93, 990.62, -1495.04, 70.93, 989.75],
        [-1495.04, 70.93, 989.75, -1494.54, 70.93, 990.62, -1490.88, 69.22, 987.31],
        [-1494.54, 70.93, 990.62, -1490.95, 70.93, 996.73, -1490.88, 69.22, 987.31],
        [-1490.88, 69.22, 987.31, -1490.95, 70.93, 996.73, -1486.28, 69.22, 995.15],
        [-1486.28, 69.22, 995.15, -1490.95, 70.93, 996.73, -1490.44, 70.93, 997.6],
        [-1490.44, 70.93, 997.6, -1490.95, 70.93, 996.73, -1495.05, 69.53, 1000.3],
        [-1490.95, 70.93, 996.73, -1499.65, 69.53, 992.46, -1495.05, 69.53, 1000.3]
      ]
    }],
    outline: [[-1487.65, 994.8], [-1491.23, 988.68], [-1498.28, 992.81], [-1494.69, 998.93]],
    balconies: [
      { on: [[-1494.69, 998.93], [-1487.65, 994.8]], s0: 0.5, s1: 7.5, floors: [63.18, 66.19], depth: 1.2, rail: 'carved' }
    ],
    doors: [
      { on: [[-1491.23, 988.68], [-1498.28, 992.81]], s: 4.09, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1494.21, 992.95, 71.83]]
  },
  {
    // A flat-roofed garage of 1990 on the Erbalpweg (top 67.5; batch 6 of 11/1739/1001). No photograph: grey render, a row
    // of windows on its lower side and two garage doors to the lane are guessed.
    id: 'w127671955', name: 'the garages at Erbalpweg 4',
    exclude: [{ x: -1487, z: 960.4, r: 3 }],
    floor: 61.79, storey: 2.71, base: 60.74, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-1481.53, 961.04], [-1485.34, 965.74], [-1492.53, 959.92], [-1488.71, 955.21]], top: 67.5 }
    ],
    roofs: [],
    outline: [[-1481.53, 961.04], [-1485.34, 965.74], [-1492.53, 959.92], [-1488.71, 955.21]],
    cornice: { out: 0.3, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-1485.34, 965.74], [-1481.53, 961.04]], s: 1.51, w: 2.43, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-1485.34, 965.74], [-1481.53, 961.04]], s: 4.54, w: 2.43, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A stable of 1900 high above the Grüenistrasse under a saddle roof (ridge 154.8, eaves 150.7; batch 0 of
    // 11/1739/1004). No photograph: dark boards over a rubble foot and hay doors are guessed.
    id: 'w313792722', name: 'the stable at Grüenistrasse 22',
    exclude: [{ x: -1463.3, z: 535.2, r: 3 }],
    floor: 142.85, storey: 3.16, base: 141.8, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 146.01, colour: C.barn },
    winUpTo: 146.01,
    parts: [
      { ring: [[-1465.4, 527.55], [-1470.1, 540.35], [-1463.35, 542.8], [-1458.65, 529.9]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1462.76, 152.06, 544.49, -1466.54, 154.85, 541.64, -1467.02, 154.85, 542.98],
        [-1467.02, 154.85, 542.98, -1466.54, 154.85, 541.64, -1471.4, 152.27, 541.43],
        [-1471.4, 152.27, 541.43, -1466.54, 154.85, 541.64, -1465.96, 152.27, 526.12],
        [-1466.54, 154.85, 541.64, -1461.96, 154.85, 528.74, -1465.96, 152.27, 526.12],
        [-1465.96, 152.27, 526.12, -1461.96, 154.85, 528.74, -1461.58, 154.85, 527.67],
        [-1461.58, 154.85, 527.67, -1461.96, 154.85, 528.74, -1455.21, 150.67, 529.94],
        [-1459.84, 150.67, 542.98, -1455.21, 150.67, 529.94, -1461.92, 152.04, 542.24],
        [-1455.21, 150.67, 529.94, -1461.96, 154.85, 528.74, -1461.92, 152.04, 542.24],
        [-1461.96, 154.85, 528.74, -1466.54, 154.85, 541.64, -1461.92, 152.04, 542.24],
        [-1466.54, 154.85, 541.64, -1462.76, 152.06, 544.49, -1461.92, 152.04, 542.24]
      ]
    }],
    outline: [[-1465.4, 527.55], [-1470.1, 540.35], [-1463.35, 542.8], [-1458.65, 529.9]],
    doors: [
      { on: [[-1465.4, 527.55], [-1470.1, 540.35]], s: 6.82, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-1463.35, 542.8], [-1458.65, 529.9]], s: 6.86, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A farmhouse of 1900 (three storeys) on the Erbalpweg under a saddle roof (ridge 72.0, eaves 70.0; batch 12 of
    // 11/1739/1001). No photograph: white render, green shutters, dark logs on its top storey and gables, a carved balcony
    // to the south and a brown roof are guessed after the old houses of the slope.
    id: 'w127671925', name: 'the house at Erbalpweg 4',
    exclude: [{ x: -1454.5, z: 916.4, r: 3 }],
    floor: 58.94, storey: 2.75, base: 57.89, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 67.19, colour: C.logs },
    parts: [
      { ring: [[-1460.77, 912.14], [-1457.2, 923.5], [-1448.37, 920.73], [-1451.94, 909.37]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-1456.7, 71.97, 909.82, -1456.4, 71.97, 910.77, -1451.28, 69.95, 908.11],
        [-1451.28, 69.95, 908.11, -1456.4, 71.97, 910.77, -1447.12, 69.95, 921.39],
        [-1456.4, 71.97, 910.77, -1452.84, 71.97, 922.13, -1447.12, 69.95, 921.39],
        [-1447.12, 69.95, 921.39, -1452.84, 71.97, 922.13, -1452.54, 71.97, 923.09],
        [-1452.54, 71.97, 923.09, -1452.84, 71.97, 922.13, -1457.85, 70.19, 924.76],
        [-1452.84, 71.97, 922.13, -1456.4, 71.97, 910.77, -1457.85, 70.19, 924.76],
        [-1457.85, 70.19, 924.76, -1456.4, 71.97, 910.77, -1462.02, 70.19, 911.48],
        [-1456.4, 71.97, 910.77, -1456.7, 71.97, 909.82, -1462.02, 70.19, 911.48]
      ]
    }],
    outline: [[-1460.77, 912.14], [-1457.2, 923.5], [-1448.37, 920.73], [-1451.94, 909.37]],
    balconies: [
      { on: [[-1457.2, 923.5], [-1448.37, 920.73]], s0: 0.5, s1: 8.75, floors: [61.69, 64.44, 67.19], depth: 1.2, rail: 'carved' }
    ],
    doors: [
      { on: [[-1448.37, 920.73], [-1451.94, 909.37]], s: 5.95, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1456.1, 914.73, 72.87]]
  },
  {
    // A shed of 1986 on the Erbalpweg under a saddle roof (ridge 67.6, eaves 65.8; batch 5 of 11/1739/1001). No
    // photograph: dark boards over a rendered foot and a plank door are guessed.
    id: 'w127671923', name: 'the shed at Erbalpweg 4',
    exclude: [{ x: -1435.2, z: 900.3, r: 3 }],
    floor: 57.29, storey: 2.82, base: 56.24, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 60.11, colour: C.barn },
    winUpTo: 60.11,
    parts: [
      { ring: [[-1430.45, 897.16], [-1437.22, 894.93], [-1440.06, 903.53], [-1433.29, 905.77]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1431.85, 67.63, 901.41, -1438.62, 67.63, 899.17, -1441.01, 66.35, 904.01],
        [-1441.01, 66.35, 904.01, -1438.62, 67.63, 899.17, -1439.34, 67.63, 898.93],
        [-1439.34, 67.63, 898.93, -1438.62, 67.63, 899.17, -1437.7, 65.85, 893.98],
        [-1437.7, 65.85, 893.98, -1438.62, 67.63, 899.17, -1429.5, 65.85, 896.69],
        [-1438.62, 67.63, 899.17, -1431.85, 67.63, 901.41, -1429.5, 65.85, 896.69],
        [-1429.5, 65.85, 896.69, -1431.85, 67.63, 901.41, -1431.14, 67.63, 901.64],
        [-1431.14, 67.63, 901.64, -1431.85, 67.63, 901.41, -1432.82, 66.35, 906.72],
        [-1431.85, 67.63, 901.41, -1441.01, 66.35, 904.01, -1432.82, 66.35, 906.72]
      ]
    }],
    outline: [[-1430.45, 897.16], [-1437.22, 894.93], [-1440.06, 903.53], [-1433.29, 905.77]],
    doors: [
      { on: [[-1433.29, 905.77], [-1430.45, 897.16]], s: 4.53, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable of 1900 by the Erbalpweg under a saddle roof (ridge 84.3, eaves 82.0; batch 0 of 11/1739/1002). No
    // photograph: dark boards over a rubble foot, hay doors and a dark roof are guessed.
    id: 'w127671982', name: 'the stable at Erbalpweg 2',
    exclude: [{ x: -1431, z: 799.6, r: 3 }],
    floor: 70.7, storey: 2.84, base: 69.65, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 73.54, colour: C.barn },
    winUpTo: 73.54,
    parts: [
      { ring: [[-1423.15, 799.88], [-1433.69, 807], [-1438.87, 799.34], [-1428.33, 792.21]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1433.96, 82.02, 808.39, -1436.45, 84.31, 802.92, -1437.28, 84.31, 803.48],
        [-1437.28, 84.31, 803.48, -1436.45, 84.31, 802.92, -1440.26, 82.02, 799.07],
        [-1436.45, 84.31, 802.92, -1425.91, 84.31, 795.8, -1440.26, 82.02, 799.07],
        [-1440.26, 82.02, 799.07, -1425.91, 84.31, 795.8, -1428.06, 82.02, 790.82],
        [-1428.06, 82.02, 790.82, -1425.91, 84.31, 795.8, -1425.08, 84.31, 795.24],
        [-1425.08, 84.31, 795.24, -1425.91, 84.31, 795.8, -1421.76, 82.02, 800.15],
        [-1425.91, 84.31, 795.8, -1436.45, 84.31, 802.92, -1421.76, 82.02, 800.15],
        [-1436.45, 84.31, 802.92, -1433.96, 82.02, 808.39, -1421.76, 82.02, 800.15]
      ]
    }],
    outline: [[-1423.15, 799.88], [-1433.69, 807], [-1438.87, 799.34], [-1428.33, 792.21]],
    doors: [
      { on: [[-1428.33, 792.21], [-1438.87, 799.34]], s: 6.36, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The lean-to on the stable's north-east under a roof of a gentle single pitch (82.4–83.5; batch 1 of 11/1739/1002).
    // No photograph: dark boards over a rubble foot and a plank door are guessed; the lane past its north corner, which
    // OpenStreetMap draws over the survey's wall, kept clear (its corner cut back by a metre).
    id: 'w1530508692', name: 'the lean-to of the stable at Erbalpweg 2',
    exclude: [{ x: -1424.8, z: 793.2, r: 3 }],
    floor: 71.81, storey: 2.67, base: 70.76, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 74.48, colour: C.barn },
    winUpTo: 74.48,
    parts: [
      { ring: [[-1418.25, 794.64], [-1422.3, 788.65], [-1427.63, 791.67], [-1428.33, 792.21], [-1424.6, 797.72]], top: 82.78 }
    ],
    roofs: [],
    outline: [[-1418.25, 794.64], [-1422.3, 788.65], [-1427.63, 791.67], [-1428.33, 792.21], [-1424.6, 797.72]],
    doors: [
      { on: [[-1422.3, 788.65], [-1427.63, 791.67]], s: 3.06, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-1418.25, 794.64], [-1422.3, 788.65]], s: 3.62, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable of 1900 below the Erbalpweg under a saddle roof (ridge 65.4, eaves 62.3; batch 0 of 11/1740/1001). No
    // photograph: dark boards over a rubble foot and hay doors are guessed.
    id: 'w127671992', name: 'the stable at Erbalpweg 4.1',
    exclude: [{ x: -1411.9, z: 897.7, r: 3 }],
    floor: 52.32, storey: 3.3, base: 51.27, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 55.62, colour: C.barn },
    winUpTo: 55.62,
    parts: [
      { ring: [[-1404.9, 894.71], [-1413.93, 890.36], [-1418.94, 900.76], [-1409.91, 905.11]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1417.3, 65.37, 895.06, -1416.4, 65.37, 895.5, -1414.4, 62.29, 889.03],
        [-1414.4, 62.29, 889.03, -1416.4, 65.37, 895.5, -1403.56, 62.29, 894.25],
        [-1416.4, 65.37, 895.5, -1407.37, 65.37, 899.85, -1403.56, 62.29, 894.25],
        [-1403.56, 62.29, 894.25, -1407.37, 65.37, 899.85, -1406.47, 65.37, 900.28],
        [-1406.47, 65.37, 900.28, -1407.37, 65.37, 899.85, -1409.44, 62.31, 906.44],
        [-1409.44, 62.31, 906.44, -1407.37, 65.37, 899.85, -1420.27, 62.31, 901.22],
        [-1407.37, 65.37, 899.85, -1416.4, 65.37, 895.5, -1420.27, 62.31, 901.22],
        [-1416.4, 65.37, 895.5, -1417.3, 65.37, 895.06, -1420.27, 62.31, 901.22]
      ]
    }],
    outline: [[-1404.9, 894.71], [-1413.93, 890.36], [-1418.94, 900.76], [-1409.91, 905.11]],
    doors: [
      { on: [[-1413.93, 890.36], [-1418.94, 900.76]], s: 5.77, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A single family's house of 1900 (two storeys and its gables) on the Erbalpweg under a saddle roof (ridge 80.8, eaves
    // 78.4; batch 0 of 11/1740/1002). No photograph: cream render, brown shutters, dark logs in its gables and a carved
    // balcony to the south are guessed.
    id: 'w127671947', name: 'the house at Erbalpweg 2',
    exclude: [{ x: -1406.7, z: 789.7, r: 3 }],
    floor: 70.1, storey: 2.79, base: 69.05, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 75.68, colour: C.logs },
    parts: [
      { ring: [[-1398.85, 791.59], [-1407.75, 781.72], [-1414.61, 787.91], [-1405.71, 797.78]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-1402.11, 80.82, 794.54, -1411.01, 80.82, 784.67, -1416.02, 78.65, 787.84],
        [-1416.02, 78.65, 787.84, -1411.01, 80.82, 784.67, -1411.68, 80.82, 783.93],
        [-1411.68, 80.82, 783.93, -1411.01, 80.82, 784.67, -1407.67, 78.36, 780.31],
        [-1411.01, 80.82, 784.67, -1402.11, 80.82, 794.54, -1407.67, 78.36, 780.31],
        [-1407.67, 78.36, 780.31, -1402.11, 80.82, 794.54, -1397.43, 78.36, 791.67],
        [-1397.43, 78.36, 791.67, -1402.11, 80.82, 794.54, -1401.44, 80.82, 795.28],
        [-1401.44, 80.82, 795.28, -1402.11, 80.82, 794.54, -1405.79, 78.65, 799.2],
        [-1402.11, 80.82, 794.54, -1416.02, 78.65, 787.84, -1405.79, 78.65, 799.2]
      ]
    }],
    outline: [[-1398.85, 791.59], [-1407.75, 781.72], [-1414.61, 787.91], [-1405.71, 797.78]],
    balconies: [
      { on: [[-1405.71, 797.78], [-1398.85, 791.59]], s0: 0.5, s1: 8.5, floors: [72.89, 75.68], depth: 1.2, rail: 'carved' }
    ],
    doors: [
      { on: [[-1414.61, 787.91], [-1405.71, 797.78]], s: 6.65, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1408.76, 788.51, 81.72]]
  },
  {
    // A stable of 1900 below the Erbalpweg under a saddle roof (ridge 62.7, eaves 60.6; batch 1 of 11/1740/1001). No
    // photograph: dark boards over a rubble foot and hay doors are guessed.
    id: 'w127671967', name: 'the stable at Erbalpweg 2.1',
    exclude: [{ x: -1400.7, z: 863, r: 3 }],
    floor: 51.93, storey: 2.94, base: 50.88, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 54.87, colour: C.barn },
    winUpTo: 54.87,
    parts: [
      { ring: [[-1395.08, 857.82], [-1401.53, 855.37], [-1406.4, 868.22], [-1399.95, 870.66]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1398.05, 62.71, 855.62, -1398.4, 62.71, 856.56, -1393.79, 60.95, 857.24],
        [-1398.4, 62.71, 856.56, -1403.27, 62.71, 869.4, -1393.79, 60.95, 857.24],
        [-1393.79, 60.95, 857.24, -1403.27, 62.71, 869.4, -1399.37, 60.95, 871.95],
        [-1399.37, 60.95, 871.95, -1403.27, 62.71, 869.4, -1403.63, 62.71, 870.34],
        [-1403.63, 62.71, 870.34, -1403.27, 62.71, 869.4, -1407.69, 60.64, 868.8],
        [-1403.27, 62.71, 869.4, -1398.4, 62.71, 856.56, -1407.69, 60.64, 868.8],
        [-1407.69, 60.64, 868.8, -1398.4, 62.71, 856.56, -1402.11, 60.64, 854.08],
        [-1398.4, 62.71, 856.56, -1398.05, 62.71, 855.62, -1402.11, 60.64, 854.08]
      ]
    }],
    outline: [[-1395.08, 857.82], [-1401.53, 855.37], [-1406.4, 868.22], [-1399.95, 870.66]],
    doors: [
      { on: [[-1406.4, 868.22], [-1399.95, 870.66]], s: 3.45, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-1401.53, 855.37], [-1406.4, 868.22]], s: 6.87, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A garage of 1987 with a room over it by the Grüenialpweg under a saddle roof (ridge 89.0, eaves 87.4; batch 0 of
    // 11/1740/1003). No photograph: white render, dark boards above, a brown garage door to the lane are guessed.
    id: 'w127671934', name: 'the garage at Grüenistrasse 19',
    exclude: [{ x: -1377, z: 669.8, r: 3 }],
    floor: 80.1, storey: 3.3, base: 79.05, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 83.4, colour: C.logs },
    parts: [
      { ring: [[-1377.55, 674.82], [-1372.15, 668.55], [-1376.47, 664.83], [-1381.88, 671.11]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-1374.02, 89.01, 666.28, -1374.35, 89.01, 666.66, -1371.45, 87.42, 668.49],
        [-1374.35, 89.01, 666.66, -1379.75, 89.01, 672.94, -1371.45, 87.42, 668.49],
        [-1371.45, 87.42, 668.49, -1379.75, 89.01, 672.94, -1377.5, 87.42, 675.53],
        [-1377.5, 87.42, 675.53, -1379.75, 89.01, 672.94, -1380.07, 89.01, 673.32],
        [-1380.07, 89.01, 673.32, -1379.75, 89.01, 672.94, -1382.58, 87.42, 671.16],
        [-1379.75, 89.01, 672.94, -1374.35, 89.01, 666.66, -1382.58, 87.42, 671.16],
        [-1382.58, 87.42, 671.16, -1374.35, 89.01, 666.66, -1376.53, 87.42, 664.12],
        [-1374.35, 89.01, 666.66, -1374.02, 89.01, 666.28, -1376.53, 87.42, 664.12]
      ]
    }],
    outline: [[-1377.55, 674.82], [-1372.15, 668.55], [-1376.47, 664.83], [-1381.88, 671.11]],
    doors: [
      { on: [[-1377.55, 674.82], [-1372.15, 668.55]], s: 4.14, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true }
    ]
  },
  {
    // A barn of 1930 on the slope above the Promenade's west end under a saddle roof (ridge 21.6, eaves 19.8; batch 1 of
    // 11/1740/999). No photograph: dark boards over a rubble foot and hay doors are guessed.
    id: 'w127946924', name: 'the barn at Promenade 1',
    exclude: [{ x: -1360.2, z: 1078.6, r: 3 }],
    floor: 10.16, storey: 3.21, base: 9.11, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 13.37, colour: C.barn },
    winUpTo: 13.37,
    parts: [
      { ring: [[-1365.61, 1074.31], [-1354.49, 1074.87], [-1354.9, 1082.97], [-1366.02, 1082.42]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1353.68, 21.62, 1078.64, -1354.68, 21.62, 1078.59, -1353.95, 19.82, 1084.02],
        [-1354.68, 21.62, 1078.59, -1365.8, 21.62, 1078.03, -1353.95, 19.82, 1084.02],
        [-1353.95, 19.82, 1084.02, -1365.8, 21.62, 1078.03, -1367.07, 19.82, 1083.37],
        [-1367.07, 19.82, 1083.37, -1365.8, 21.62, 1078.03, -1366.8, 21.62, 1077.98],
        [-1366.8, 21.62, 1077.98, -1365.8, 21.62, 1078.03, -1366.56, 20.09, 1073.26],
        [-1366.56, 20.09, 1073.26, -1365.8, 21.62, 1078.03, -1353.44, 20.09, 1073.92],
        [-1365.8, 21.62, 1078.03, -1354.68, 21.62, 1078.59, -1353.44, 20.09, 1073.92],
        [-1354.68, 21.62, 1078.59, -1353.68, 21.62, 1078.64, -1353.44, 20.09, 1073.92]
      ]
    }],
    outline: [[-1365.61, 1074.31], [-1354.49, 1074.87], [-1354.9, 1082.97], [-1366.02, 1082.42]],
    doors: [
      { on: [[-1354.9, 1082.97], [-1354.49, 1074.87]], s: 4.06, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-1354.49, 1074.87], [-1365.61, 1074.31]], s: 5.57, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of 2006 (four storeys down the slope) under a saddle roof (ridge 76.2, eaves 73.8; batch 2 of 11/1740/1003).
    // No photograph: white render, larch on its top storey, dark frames, glass balconies to the south and a grey roof are
    // guessed after the new houses of the Grüenistrasse.
    id: 'w127671933', name: 'the house at Grüenistrasse 17f',
    exclude: [{ x: -1329, z: 714.8, r: 3 }],
    floor: 60.95, storey: 3.22, base: 59.9, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 70.61, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-1326.06, 722.36], [-1322.26, 710.46], [-1331.9, 707.38], [-1335.7, 719.28]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1331.15, 76.17, 720.73, -1327.35, 76.17, 708.83, -1332.55, 73.8, 706.12],
        [-1332.55, 73.8, 706.12, -1327.35, 76.17, 708.83, -1327.05, 76.17, 707.88],
        [-1327.05, 76.17, 707.88, -1327.35, 76.17, 708.83, -1321, 73.8, 709.81],
        [-1321, 73.8, 709.81, -1327.35, 76.17, 708.83, -1325.41, 73.8, 723.62],
        [-1327.35, 76.17, 708.83, -1331.15, 76.17, 720.73, -1325.41, 73.8, 723.62],
        [-1325.41, 73.8, 723.62, -1331.15, 76.17, 720.73, -1331.46, 76.17, 721.68],
        [-1331.46, 76.17, 721.68, -1331.15, 76.17, 720.73, -1336.96, 73.8, 719.92],
        [-1331.15, 76.17, 720.73, -1332.55, 73.8, 706.12, -1336.96, 73.8, 719.92]
      ]
    }],
    outline: [[-1326.06, 722.36], [-1322.26, 710.46], [-1331.9, 707.38], [-1335.7, 719.28]],
    balconies: [
      { on: [[-1326.06, 722.36], [-1322.26, 710.46]], s0: 0.5, s1: 3.5, floors: [64.17], depth: 1.6, rail: 'glass' },
      { on: [[-1326.06, 722.36], [-1322.26, 710.46]], s0: 0.5, s1: 11.75, floors: [67.39, 70.61], depth: 1.6, rail: 'glass' },
      { on: [[-1335.7, 719.28], [-1326.06, 722.36]], s0: 0.5, s1: 9.5, floors: [64.17, 67.39, 70.61], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[-1322.26, 710.46], [-1331.9, 707.38]], s: 5.06, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // An annex of 2008 with a garage under a saddle roof (ridge 68.1, eaves 66.2; batch 7 of 11/1740/1003). No photograph:
    // white render, larch above, dark frames and a grey garage door are guessed after the house it belongs to.
    id: 'w313792725', name: 'the annex at Grüenistrasse 17g',
    exclude: [{ x: -1301.2, z: 719.4, r: 3 }],
    floor: 58.09, storey: 2.69, base: 57.04, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 63.47, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-1296.75, 716.99], [-1302.92, 714.63], [-1305.73, 721.97], [-1299.56, 724.33]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1297.43, 68.07, 720.86, -1298.13, 68.07, 720.6, -1299.13, 66.22, 725.3],
        [-1298.13, 68.07, 720.6, -1304.3, 68.07, 718.24, -1299.13, 66.22, 725.3],
        [-1299.13, 66.22, 725.3, -1304.3, 68.07, 718.24, -1306.7, 66.22, 722.41],
        [-1306.7, 66.22, 722.41, -1304.3, 68.07, 718.24, -1305, 68.07, 717.97],
        [-1305, 68.07, 717.97, -1304.3, 68.07, 718.24, -1303.36, 66.22, 713.66],
        [-1303.36, 66.22, 713.66, -1304.3, 68.07, 718.24, -1295.78, 66.22, 716.56],
        [-1304.3, 68.07, 718.24, -1298.13, 68.07, 720.6, -1295.78, 66.22, 716.56],
        [-1298.13, 68.07, 720.6, -1297.43, 68.07, 720.86, -1295.78, 66.22, 716.56]
      ]
    }],
    outline: [[-1296.75, 716.99], [-1302.92, 714.63], [-1305.73, 721.97], [-1299.56, 724.33]],
    doors: [
      { on: [[-1302.92, 714.63], [-1305.73, 721.97]], s: 3.93, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // The dark timber building of 1995 behind the old house at Promenade 1 under a low saddle roof (ridge -2.6, eaves
    // -4.7; batch 9 of 11/1740/1000). Two Mapillary street views of 2015 from the Promenade to its north-east show it
    // beside the cream house (its bearing fits): dark boards on all sides, a roof with snow on it; its walls are guessed
    // beyond that.
    id: 'w127946950', name: 'the timber house at Promenade 1',
    exclude: [{ x: -1275.6, z: 1055.6, r: 3 }],
    floor: -12.77, storey: 2.71, base: -13.82, colour: C.logs, shutters: SHUTTERS.dark, bay: 1.3, plinth: 0.35,
    timber: { from: -10.06, colour: C.barn },
    winUpTo: -10.06,
    parts: [
      { ring: [[-1271.49, 1058.81], [-1272.59, 1051.31], [-1279.8, 1052.37], [-1278.7, 1059.87]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1275.64, -2.63, 1059.42, -1276.74, -2.63, 1051.92, -1279.54, -4.55, 1061],
        [-1279.54, -4.55, 1061, -1276.74, -2.63, 1051.92, -1280.93, -4.55, 1051.53],
        [-1280.93, -4.55, 1051.53, -1276.74, -2.63, 1051.92, -1276.88, -2.63, 1050.93],
        [-1276.88, -2.63, 1050.93, -1276.74, -2.63, 1051.92, -1271.74, -4.69, 1050.18],
        [-1271.74, -4.69, 1050.18, -1276.74, -2.63, 1051.92, -1270.35, -4.69, 1059.65],
        [-1276.74, -2.63, 1051.92, -1275.64, -2.63, 1059.42, -1270.35, -4.69, 1059.65],
        [-1270.35, -4.69, 1059.65, -1275.64, -2.63, 1059.42, -1275.49, -2.63, 1060.41],
        [-1275.64, -2.63, 1059.42, -1279.54, -4.55, 1061, -1275.49, -2.63, 1060.41]
      ]
    }],
    outline: [[-1271.49, 1058.81], [-1272.59, 1051.31], [-1279.8, 1052.37], [-1278.7, 1059.87]],
    doors: [
      { on: [[-1271.49, 1058.81], [-1272.59, 1051.31]], s: 3.79, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // The garage at Promenade 1a under a saddle roof (ridge -5.0, eaves -6.9; batch 1 of 11/1740/1000). Mapillary street
    // views of 2014 and 2015 from the Promenade to its south show it (by their bearing; the big chalet behind it is
    // Promenade 3): white render, a grey roof, a dark door to the road; its other sides are guessed.
    id: 'w127946943', name: 'the garage at Promenade 1a',
    exclude: [{ x: -1270.6, z: 1032.8, r: 3 }],
    floor: -12.52, storey: 2.73, base: -13.57, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-1268.45, 1038.12], [-1264.93, 1033.16], [-1272.76, 1027.62], [-1276.27, 1032.58]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1272.65, -4.96, 1035.76, -1272.36, -4.96, 1035.35, -1276.97, -6.75, 1032.71],
        [-1276.97, -6.75, 1032.71, -1272.36, -4.96, 1035.35, -1272.88, -6.75, 1026.93],
        [-1272.36, -4.96, 1035.35, -1268.85, -4.96, 1030.39, -1272.88, -6.75, 1026.93],
        [-1272.88, -6.75, 1026.93, -1268.85, -4.96, 1030.39, -1268.56, -4.96, 1029.98],
        [-1268.56, -4.96, 1029.98, -1268.85, -4.96, 1030.39, -1264.24, -6.87, 1033.04],
        [-1264.24, -6.87, 1033.04, -1268.85, -4.96, 1030.39, -1268.33, -6.87, 1038.82],
        [-1268.85, -4.96, 1030.39, -1272.36, -4.96, 1035.35, -1268.33, -6.87, 1038.82],
        [-1272.36, -4.96, 1035.35, -1272.65, -4.96, 1035.76, -1268.33, -6.87, 1038.82]
      ]
    }],
    outline: [[-1268.45, 1038.12], [-1264.93, 1033.16], [-1272.76, 1027.62], [-1276.27, 1032.58]],
    doors: [
      { on: [[-1268.45, 1038.12], [-1264.93, 1033.16]], s: 3.04, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true }
    ]
  },
  {
    // A small stable of 1900 above the Grüenistrasse under a saddle roof (ridge 65.1, eaves 63.5; batch 10 of
    // 11/1741/1004). No photograph: dark boards over a rubble foot and a plank door are guessed.
    id: 'w121860623', name: 'the stable at Grüenistrasse 17',
    exclude: [{ x: -1242.1, z: 617.7, r: 3 }],
    floor: 55.04, storey: 2.79, base: 53.99, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 57.83, colour: C.barn },
    winUpTo: 57.83,
    parts: [
      { ring: [[-1237.9, 616.98], [-1242.99, 613.48], [-1246.42, 618.46], [-1241.33, 621.97]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1245.21, 65.1, 615.38, -1244.59, 65.1, 615.8, -1243.19, 63.63, 612.44],
        [-1243.19, 63.63, 612.44, -1244.59, 65.1, 615.8, -1236.86, 63.63, 616.79],
        [-1244.59, 65.1, 615.8, -1239.5, 65.1, 619.31, -1236.86, 63.63, 616.79],
        [-1236.86, 63.63, 616.79, -1239.5, 65.1, 619.31, -1238.88, 65.1, 619.73],
        [-1238.88, 65.1, 619.73, -1239.5, 65.1, 619.31, -1241.13, 63.46, 623.01],
        [-1239.5, 65.1, 619.31, -1244.59, 65.1, 615.8, -1241.13, 63.46, 623.01],
        [-1241.13, 63.46, 623.01, -1244.59, 65.1, 615.8, -1247.46, 63.46, 618.66],
        [-1244.59, 65.1, 615.8, -1245.21, 65.1, 615.38, -1247.46, 63.46, 618.66],
        [-1237.9, 63.94, 616.98, -1239.5, 65.1, 619.3, -1239.55, 65.06, 619.39]
      ]
    }],
    outline: [[-1237.9, 616.98], [-1242.99, 613.48], [-1246.42, 618.46], [-1241.33, 621.97]],
    doors: [
      { on: [[-1242.99, 613.48], [-1246.42, 618.46]], s: 3.02, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-1246.42, 618.46], [-1241.33, 621.97]], s: 3.09, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // Flats of 1999 behind Promenade 3 under a saddle roof (ridge 2.9, eaves 1.2; batch 4 of 11/1741/1000). The Mapillary
    // views of 2026 from the Promenade look up at it past Promenade 3 and do not show it clearly: white render, brown
    // shutters, dark boards on its top storey and a timber balcony are guessed after its neighbours.
    id: 'w127947054', name: 'the house at Promenade 3a',
    exclude: [{ x: -1237.7, z: 960, r: 3 }],
    floor: -7.52, storey: 2.83, base: -8.57, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -1.86, colour: C.logs },
    parts: [
      { ring: [[-1244.53, 961.76], [-1235.58, 953.41], [-1231.02, 958.29], [-1239.96, 966.65]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-1240.86, 2.61, 966.42, -1239.99, 2.88, 967.35, -1240.85, 2.56, 966.12],
        [-1240.85, 2.56, 966.12, -1239.99, 2.88, 967.35, -1241.07, 2.42, 965.46],
        [-1241.07, 2.42, 965.46, -1239.99, 2.88, 967.35, -1241.1, 2.41, 965.37],
        [-1239.99, 2.88, 967.35, -1230.31, 2.89, 958.32, -1241.1, 2.41, 965.37],
        [-1241.1, 2.41, 965.37, -1230.31, 2.89, 958.32, -1241.44, 2.29, 964.96],
        [-1230.31, 2.89, 958.32, -1235.56, 1.22, 952.7, -1241.44, 2.29, 964.96],
        [-1241.44, 2.29, 964.96, -1235.56, 1.22, 952.7, -1241.63, 2.24, 964.86],
        [-1242.65, 2.04, 964.5, -1242.13, 2.13, 964.58, -1245.23, 1.22, 961.74],
        [-1242.13, 2.13, 964.58, -1235.56, 1.22, 952.7, -1245.23, 1.22, 961.74],
        [-1241.63, 2.24, 964.86, -1235.56, 1.22, 952.7, -1242.13, 2.13, 964.58]
      ]
    }],
    outline: [[-1244.53, 961.76], [-1235.58, 953.41], [-1231.02, 958.29], [-1239.96, 966.65]],
    balconies: [
      { on: [[-1239.96, 966.65], [-1231.02, 958.29]], s0: 0.5, s1: 11.5, floors: [-4.69, -1.86], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-1239.96, 966.65], [-1231.02, 958.29]], s: 6.12, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1235.99, 964.85, 3.79]]
  },
  {
    // The house Aglei (three storeys) above the Promenade under a saddle roof (ridge 8.5, eaves 6.3; batch 2 of
    // 11/1741/1001). A web search found nothing of it: cream render, green shutters, dark logs on its top storey and a
    // carved balcony to the south are guessed.
    id: 'w127946987', name: 'Aglei (Promenade 9)',
    exclude: [{ x: -1227.1, z: 912.4, r: 3 }],
    floor: -3.46, storey: 3.28, base: -4.51, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 3.1, colour: C.logs },
    parts: [
      { ring: [[-1223.67, 918.23], [-1221.4, 908.88], [-1230.53, 906.65], [-1232.81, 916.01]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-1225.58, 8.49, 906.83, -1225.82, 8.49, 907.8, -1220.19, 6.34, 908.14],
        [-1225.82, 8.49, 907.8, -1228.09, 8.49, 917.16, -1220.19, 6.34, 908.14],
        [-1220.19, 6.34, 908.14, -1228.09, 8.49, 917.16, -1222.94, 6.34, 919.44],
        [-1222.94, 6.34, 919.44, -1228.09, 8.49, 917.16, -1228.33, 8.49, 918.13],
        [-1228.33, 8.49, 918.13, -1228.09, 8.49, 917.16, -1234.02, 6.48, 916.75],
        [-1234.02, 6.48, 916.75, -1228.09, 8.49, 917.16, -1231.27, 6.48, 905.45],
        [-1228.09, 8.49, 917.16, -1225.82, 8.49, 907.8, -1231.27, 6.48, 905.45],
        [-1225.82, 8.49, 907.8, -1225.58, 8.49, 906.83, -1231.27, 6.48, 905.45]
      ]
    }],
    outline: [[-1223.67, 918.23], [-1221.4, 908.88], [-1230.53, 906.65], [-1232.81, 916.01]],
    balconies: [
      { on: [[-1223.67, 918.23], [-1221.4, 908.88]], s0: 0.5, s1: 9, floors: [-0.18, 3.1], depth: 1.2, rail: 'carved' },
      { on: [[-1232.81, 916.01], [-1223.67, 918.23]], s0: 0.5, s1: 8.75, floors: [-0.18, 3.1], depth: 1.2, rail: 'carved' }
    ],
    doors: [
      { on: [[-1223.67, 918.23], [-1221.4, 908.88]], s: 4.81, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1227.42, 910.57, 9.39]]
  },
  {
    // The flats Ursula of 1912 (three storeys) above the Promenade under a flat roof as the survey has it (top 8.77; batch
    // 3 of 11/1741/1001). A web search found a Haus Ursula elsewhere (not this one): pale pink render, white shutters, a
    // cornice and metal balconies to the south are guessed after the old houses of the Promenade.
    id: 'w127947023', name: 'Ursula (Promenade 7)',
    exclude: [{ x: -1208.6, z: 920.8, r: 3 }],
    floor: -6.52, storey: 3, base: -7.57, colour: C.palePink, shutters: SHUTTERS.white, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-1199.81, 918.9], [-1205.29, 929.16], [-1206.12, 928.72], [-1206.94, 930.24], [-1217.44, 924.63], [-1216.63, 923.11], [-1217.22, 922.79], [-1214.21, 917.16], [-1216.02, 916.19], [-1213.54, 911.56]], top: 8.77 }
    ],
    roofs: [],
    outline: [[-1199.81, 918.9], [-1205.29, 929.16], [-1206.12, 928.72], [-1206.94, 930.24], [-1217.44, 924.63], [-1216.63, 923.11], [-1217.22, 922.79], [-1214.21, 917.16], [-1216.02, 916.19], [-1213.54, 911.56]],
    cornice: { out: 0.5, thick: 0.35, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[-1217.44, 924.63], [-1206.94, 930.24]], s0: 0.5, s1: 11.25, floors: [-3.52, -0.52, 2.48, 5.48], depth: 1.3, rail: 'metal' },
      { on: [[-1205.29, 929.16], [-1199.81, 918.9]], s0: 0.5, s1: 11, floors: [-3.52, -0.52, 2.48, 5.48], depth: 1.3, rail: 'metal' }
    ],
    doors: [
      { on: [[-1199.81, 918.9], [-1213.54, 911.56]], s: 7.78, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A flat-roofed garage of 1981 by the Obere Albertistrasse (top 14.35; batch 4 of 11/1741/1002). No photograph: grey
    // render, garage doors to the lane and a row of windows on its lower side are guessed.
    id: 'w127671931', name: 'the garage at Obere Albertistrasse 9a',
    exclude: [{ x: -1195.2, z: 760.6, r: 3 }],
    floor: 8.65, storey: 2.7, base: 7.6, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-1195.04, 765.23], [-1200.86, 762.11], [-1197.62, 756.04], [-1189.58, 760.34], [-1191.99, 764.87]], top: 14.35 }
    ],
    roofs: [],
    outline: [[-1195.04, 765.23], [-1200.86, 762.11], [-1197.62, 756.04], [-1189.58, 760.34], [-1191.99, 764.87]],
    cornice: { out: 0.3, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-1189.58, 760.34], [-1197.62, 756.04]], s: 2.28, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-1189.58, 760.34], [-1197.62, 756.04]], s: 6.84, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // Flats of 2016 (five storeys) stepping down the slope by the Obere Albertistrasse, flat-roofed (tops 38.8, 31.0 and
    // 24.5; batches 11, 3 and 4 of 11/1741/1004). A web search found a photograph of a new stepped block of light grey and
    // glass that may be it (not sure): light grey render, dark frames, glass balconies to the south and glass railings on
    // the lower roofs are taken from it; the sides are guessed.
    id: 'w127671981', name: 'the flats at Obere Albertistrasse 6',
    exclude: [{ x: -1185.7, z: 621.4, r: 3 }, { x: -1185, z: 627.9, r: 3 }, { x: -1184.3, z: 619.6, r: 3 }],
    floor: 15.35, storey: 2.9, base: 14.3, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    modern: true,
    parts: [
      { ring: [[-1182.6, 626.72], [-1188.77, 628.5], [-1189.21, 627.07], [-1192.38, 623.75], [-1185.35, 614.42], [-1179.13, 619.11], [-1183.11, 624.39]], top: 38.81 },
      { ring: [[-1188.77, 628.5], [-1187.6, 629.42], [-1181.27, 627.59], [-1181.61, 626.43]], top: 24.46, railing: [0.2, 0.25, 0.27] },
      { ring: [[-1180.32, 626.06], [-1182.6, 626.72], [-1183.11, 624.39], [-1179.13, 619.11], [-1185.35, 614.42], [-1183.74, 612.28], [-1177, 617.36]], top: 30.95, railing: [0.2, 0.25, 0.27] }
    ],
    roofs: [],
    outline: [[-1192.38, 623.75], [-1183.74, 612.28], [-1177, 617.36], [-1180.32, 626.06], [-1181.61, 626.43], [-1181.27, 627.59], [-1187.6, 629.42], [-1188.77, 628.5], [-1189.21, 627.07]],
    cornice: { out: 0.4, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[-1187.6, 629.42], [-1181.27, 627.59]], s0: 2, s1: 6, floors: [18.25], depth: 1.6, rail: 'glass' },
      { on: [[-1187.6, 629.42], [-1181.27, 627.59]], s0: 0.5, s1: 6, floors: [21.15], depth: 1.6, rail: 'glass' },
      { on: [[-1180.32, 626.06], [-1177, 617.36]], s0: 0.5, s1: 8.75, floors: [18.25, 21.15, 24.05, 26.95], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[-1180.32, 626.06], [-1177, 617.36]], s: 4.66, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A house of two storeys over its garage floor on the slope by the Obere Albertistrasse, flat-roofed (top 18.5; batch
    // 12 of 11/1741/1003). No photograph: white render, brown shutters, timber balconies to the south and a dark eaves
    // slab are guessed.
    id: 'w127671993', name: 'the house at Obere Albertistrasse 9a',
    exclude: [{ x: -1183.7, z: 734.9, r: 3 }],
    floor: 6.53, storey: 2.92, base: 5.48, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-1175.42, 731.19], [-1185.31, 725.58], [-1179.01, 737.53]], top: 18.39 },
      { ring: [[-1178.08, 738.05], [-1179.01, 737.53], [-1185.31, 725.58], [-1191.99, 737.37], [-1188.05, 739.6], [-1188.53, 740.45], [-1181.65, 744.35]], top: 18.5 }
    ],
    roofs: [],
    outline: [[-1178.08, 738.05], [-1179.01, 737.53], [-1175.42, 731.19], [-1185.31, 725.58], [-1191.99, 737.37], [-1188.05, 739.6], [-1188.53, 740.45], [-1181.65, 744.35]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[-1179.01, 737.53], [-1175.42, 731.19]], s0: 0.5, s1: 6.75, floors: [9.45, 12.37, 15.29], depth: 1.4, rail: 'timberWhite' },
      { on: [[-1191.99, 737.37], [-1188.05, 739.6]], s0: 0.5, s1: 4, floors: [15.29], depth: 1.4, rail: 'timberWhite' },
      { on: [[-1188.53, 740.45], [-1181.65, 744.35]], s0: 0.5, s1: 7.25, floors: [15.29], depth: 1.4, rail: 'timberWhite' },
      { on: [[-1181.65, 744.35], [-1178.08, 738.05]], s0: 1.25, s1: 6.5, floors: [9.45], depth: 1.4, rail: 'timberWhite' },
      { on: [[-1181.65, 744.35], [-1178.08, 738.05]], s0: 0.5, s1: 6.5, floors: [12.37, 15.29], depth: 1.4, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[-1185.31, 725.58], [-1191.99, 737.37]], s: 6.78, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // Flats of 1960 (two storeys over the slope) under a saddle roof (ridge 28.1, eaves 25.5; batch 1 of 11/1741/1004);
    // the survey's carport roof by it (batch 0, OpenStreetMap's w1530308103) lies under today's ground and is left out. No
    // photograph: cream render, brown shutters, dark boards on its top storey and timber balconies are guessed.
    id: 'w127671932', name: 'the flats at Obere Albertistrasse 4',
    exclude: [{ x: -1170.9, z: 608.3, r: 3 }, { x: -1175.8, z: 604.8, r: 3 }],
    floor: 16.71, storey: 2.92, base: 15.66, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1530308103'],
    timber: { from: 22.55, colour: C.logs },
    parts: [
      { ring: [[-1176.76, 606.37], [-1172.95, 614.13], [-1165, 610.22], [-1168.81, 602.47]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-1173.1, 28.09, 603.74, -1172.76, 28.09, 604.41, -1168.46, 25.59, 601.46],
        [-1172.76, 28.09, 604.41, -1168.95, 28.09, 612.17, -1168.46, 25.59, 601.46],
        [-1168.46, 25.59, 601.46, -1168.95, 28.09, 612.17, -1163.99, 25.59, 610.57],
        [-1163.99, 25.59, 610.57, -1168.95, 28.09, 612.17, -1168.62, 28.09, 612.84],
        [-1168.62, 28.09, 612.84, -1168.95, 28.09, 612.17, -1173.3, 25.46, 615.14],
        [-1168.95, 28.09, 612.17, -1172.76, 28.09, 604.41, -1173.3, 25.46, 615.14],
        [-1173.3, 25.46, 615.14, -1172.76, 28.09, 604.41, -1177.77, 25.46, 606.03],
        [-1172.76, 28.09, 604.41, -1173.1, 28.09, 603.74, -1177.77, 25.46, 606.03]
      ]
    }],
    outline: [[-1176.76, 606.37], [-1172.95, 614.13], [-1165, 610.22], [-1168.81, 602.47]],
    balconies: [
      { on: [[-1172.95, 614.13], [-1165, 610.22]], s0: 0.5, s1: 8.25, floors: [19.63, 22.55], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-1172.95, 614.13], [-1165, 610.22]], s: 4.43, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1172.34, 607.32, 28.99]]
  },
  {
    // The crematorium's extension of 2019, a single storey under a steep saddle roof (ridge 6.0, eaves 2.3; batch 17 of
    // 11/1741/1002). The architects' photographs found by a web search show it well: white render, gables of black boards,
    // a roof of dark grey slates, a black door and a deep window; which gable faces the crematorium is guessed.
    id: 'w1530262372', name: 'the crematorium\'s extension (Promenade 11)',
    exclude: [{ x: -1146.3, z: 824.7, r: 3 }],
    floor: -3.45, storey: 2.93, base: -4.5, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 2.71, colour: C.anthracite },
    parts: [
      { ring: [[-1149.97, 819.17], [-1152.99, 824.86], [-1142.73, 830.29], [-1139.72, 824.6]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1140.78, 6, 827.68, -1141.22, 6, 827.45, -1142.53, 2.27, 830.97],
        [-1141.22, 6, 827.45, -1151.48, 6, 822.01, -1142.53, 2.27, 830.97],
        [-1142.53, 2.27, 830.97, -1151.48, 6, 822.01, -1153.67, 2.27, 825.07],
        [-1153.67, 2.27, 825.07, -1151.48, 6, 822.01, -1151.92, 6, 821.78],
        [-1151.92, 6, 821.78, -1151.48, 6, 822.01, -1150.18, 2.27, 818.49],
        [-1150.18, 2.27, 818.49, -1151.48, 6, 822.01, -1139.04, 2.27, 824.39],
        [-1151.48, 6, 822.01, -1141.22, 6, 827.45, -1139.04, 2.27, 824.39],
        [-1141.22, 6, 827.45, -1140.78, 6, 827.68, -1139.04, 2.27, 824.39]
      ]
    }],
    outline: [[-1149.97, 819.17], [-1152.99, 824.86], [-1142.73, 830.29], [-1139.72, 824.6]],
    doors: [
      { on: [[-1152.99, 824.86], [-1142.73, 830.29]], s: 5.8, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A narrow house of three storeys by the Spitalweg under a saddle roof (ridge 4.6, eaves 1.6; batch 5 of
    // 11/1741/1001). Mapillary views of 2021 and 2026 from the Promenade to its south-west show it at the right edge (by
    // their bearing): white render, brown boards in its gable, a grey roof; its other sides are guessed.
    id: 'w122816776', name: 'the house at Promenade 6',
    exclude: [{ x: -1097.1, z: 872.1, r: 3 }],
    floor: -9.13, storey: 2.78, base: -10.18, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -0.79, colour: C.larch },
    parts: [
      { ring: [[-1096.24, 876.65], [-1092.69, 870.65], [-1097.96, 867.54], [-1101.5, 873.55]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1094.77, 4.58, 868.27, -1095.28, 4.58, 869.13, -1091.32, 2.29, 870.3],
        [-1091.32, 2.29, 870.3, -1095.28, 4.58, 869.13, -1095.89, 2.29, 878.03],
        [-1095.28, 4.58, 869.13, -1098.82, 4.58, 875.13, -1095.89, 2.29, 878.03],
        [-1095.89, 2.29, 878.03, -1098.82, 4.58, 875.13, -1099.33, 4.58, 875.99],
        [-1099.33, 4.58, 875.99, -1098.82, 4.58, 875.13, -1102.87, 1.62, 873.9],
        [-1102.87, 1.62, 873.9, -1098.82, 4.58, 875.13, -1098.31, 1.63, 866.17],
        [-1098.82, 4.58, 875.13, -1095.28, 4.58, 869.13, -1098.31, 1.63, 866.17],
        [-1095.28, 4.58, 869.13, -1094.77, 4.58, 868.27, -1098.31, 1.63, 866.17]
      ]
    }],
    outline: [[-1096.24, 876.65], [-1092.69, 870.65], [-1097.96, 867.54], [-1101.5, 873.55]],
    doors: [
      { on: [[-1097.96, 867.54], [-1101.5, 873.55]], s: 3.49, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1097.14, 870.51, 5.48]]
  },
  {
    // A house of two storeys by the Obere Albertistrasse: a flat-roofed volume (top 9.85; batch 11 of 11/1741/1003) with a
    // saddle roof over its middle (ridge 11.8; batch 4) and a lower wing on its north-east (8.7; batch 13). No photograph:
    // pale yellow render, green shutters, a dark eaves slab and a brown roof are guessed.
    id: 'w122816808', name: 'the house at Obere Albertistrasse 3',
    exclude: [{ x: -1091.2, z: 709.1, r: 3 }, { x: -1096.3, z: 712.7, r: 3 }, { x: -1094.7, z: 712.1, r: 3 }],
    floor: 1.04, storey: 2.82, base: -0.01, colour: C.paleYellow, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-1095.28, 707.69], [-1093.92, 705.25], [-1087.31, 708.91], [-1089.62, 713.07], [-1089.14, 711.13]], top: 8.78 },
      { ring: [[-1087.81, 710.68], [-1097.65, 705.24], [-1102.78, 709.68], [-1104.89, 713.51], [-1093.01, 720.08]], top: 9.81 },
      { ring: [[-1092.59, 717.35], [-1089.14, 711.13], [-1096.87, 706.85], [-1100.31, 713.07]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-1090.9, 11.83, 714.31, -1098.63, 11.83, 710.03, -1101.67, 10.26, 713.46],
        [-1101.67, 10.26, 713.46, -1098.63, 11.83, 710.03, -1099.5, 11.83, 709.54],
        [-1099.5, 11.83, 709.54, -1098.63, 11.83, 710.03, -1097.26, 9.9, 705.49],
        [-1098.63, 11.83, 710.03, -1090.9, 11.83, 714.31, -1097.26, 9.9, 705.49],
        [-1097.26, 9.9, 705.49, -1090.9, 11.83, 714.31, -1087.79, 9.9, 710.74],
        [-1087.79, 9.9, 710.74, -1090.9, 11.83, 714.31, -1090.03, 11.83, 714.79],
        [-1090.03, 11.83, 714.79, -1090.9, 11.83, 714.31, -1092.2, 10.26, 718.71],
        [-1090.9, 11.83, 714.31, -1101.67, 10.26, 713.46, -1092.2, 10.26, 718.71]
      ]
    }],
    outline: [[-1087.81, 710.68], [-1088.18, 710.48], [-1087.31, 708.91], [-1093.92, 705.25], [-1094.79, 706.82], [-1097.65, 705.24], [-1102.78, 709.68], [-1104.89, 713.51], [-1093.01, 720.08]],
    cornice: { out: 0.4, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    doors: [
      { on: [[-1097.65, 705.24], [-1102.78, 709.68]], s: 3.39, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ],
    chimneys: [[-1096.62, 712.16, 12.73]]
  },
  {
    // A single family's house of 1939 (three storeys) under a saddle roof (ridge 11.8; batch 12 of 11/1742/1003) between
    // two flat-roofed wings (6.4 and 7.8; batch 3 of 11/1741/1003 and batch 8 of 11/1742/1003), the west one holding the
    // small building OpenStreetMap draws apart (w1530308101). No photograph: white render, brown shutters, dark boards in
    // its gables and a timber balcony are guessed.
    id: 'w122816765', name: 'the house at Obere Albertistrasse 1',
    exclude: [{ x: -1083.7, z: 699.1, r: 3 }, { x: -1081.6, z: 701.7, r: 3 }, { x: -1078.3, z: 704.4, r: 3 }],
    floor: 0.22, storey: 3.15, base: -0.83, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1530308101'],
    timber: { from: 6.52, colour: C.logs },
    parts: [
      { ring: [[-1077.64, 697.58], [-1078.94, 698.62], [-1080.99, 696.3], [-1087.15, 701.74], [-1085.36, 703.76], [-1086.08, 704.33], [-1087.61, 702.42], [-1088.02, 702.75], [-1089.89, 700.41], [-1083.57, 695.36], [-1080.61, 693.86]], top: 6.42 },
      { ring: [[-1076.18, 701.75], [-1082.3, 707.16], [-1087.15, 701.74], [-1080.99, 696.3]], roof: 0 },
      { ring: [[-1081.23, 708.45], [-1082.3, 707.16], [-1076.18, 701.75], [-1076.84, 701], [-1076.11, 700.4], [-1074.25, 702.63]], top: 7.84 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-1078.99, 11.75, 705.22, -1079.48, 11.75, 704.66, -1082.4, 9.7, 708.24],
        [-1079.48, 11.75, 704.66, -1084.29, 11.75, 699.22, -1082.4, 9.7, 708.24],
        [-1082.4, 9.7, 708.24, -1084.29, 11.75, 699.22, -1088.21, 9.7, 701.68],
        [-1088.21, 9.7, 701.68, -1084.29, 11.75, 699.22, -1084.79, 11.75, 698.66],
        [-1084.79, 11.75, 698.66, -1084.29, 11.75, 699.22, -1080.93, 9.84, 695.25],
        [-1084.29, 11.75, 699.22, -1079.48, 11.75, 704.66, -1080.93, 9.84, 695.25],
        [-1080.93, 9.84, 695.25, -1079.48, 11.75, 704.66, -1075.12, 9.84, 701.81],
        [-1079.48, 11.75, 704.66, -1078.99, 11.75, 705.22, -1075.12, 9.84, 701.81]
      ]
    }],
    outline: [[-1087.15, 701.74], [-1082.3, 707.16], [-1081.23, 708.45], [-1074.25, 702.63], [-1076.11, 700.4], [-1076.84, 701], [-1078.94, 698.62], [-1077.64, 697.58], [-1080.61, 693.86], [-1083.57, 695.36], [-1089.89, 700.41], [-1088.02, 702.75], [-1087.61, 702.42], [-1086.08, 704.33], [-1085.36, 703.76]],
    balconies: [
      { on: [[-1081.23, 708.45], [-1074.25, 702.63]], s0: 0.5, s1: 8.5, floors: [3.37], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[-1083.57, 695.36], [-1089.89, 700.41]], s: 4.04, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1080.35, 702.33, 12.65]]
  },
  {
    // The tall annex on the north of the farmhouse at Erbalpweg 4 under a roof of a gentle single pitch (73.7–74.1; batch
    // 11 of 11/1739/1001; OpenStreetMap's w1530508694, under 50 m² and in no other module: it stood as a blank box beside
    // the house). No photograph: dark boards over a rendered foot and a plank door are guessed.
    id: 'w1530508694', name: 'the annex north of Erbalpweg 4',
    exclude: [{ x: -1457, z: 908.5, r: 3 }],
    floor: 63.05, storey: 2.66, base: 62, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 65.71, colour: C.barn },
    winUpTo: 65.71,
    parts: [
      { ring: [[-1460.55, 912.07], [-1461.92, 907.68], [-1453.42, 905.01], [-1452.04, 909.4]], top: 73.98 }
    ],
    roofs: [],
    outline: [[-1460.55, 912.07], [-1461.92, 907.68], [-1453.42, 905.01], [-1452.04, 909.4]],
    doors: [
      { on: [[-1452.04, 909.4], [-1453.42, 905.01]], s: 2.3, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-1460.55, 912.07], [-1452.04, 909.4]], s: 4.46, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The low shed against the stable's east under a saddle roof of its own (batch 2 of 11/1740/1001; OpenStreetMap's
    // w1530508682, under 50 m² and in no other module: it stood as a blank box beside the stable). No photograph: dark
    // boards and a plank door are guessed.
    id: 'w1530508682', name: 'the shed by the stable at Erbalpweg 4.1',
    exclude: [{ x: -1404.5, z: 900.8, r: 3 }],
    floor: 51.22, storey: 2.65, base: 50.17, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 53.87, colour: C.barn },
    winUpTo: 53.87,
    parts: [
      { ring: [[-1409.04, 903.3], [-1404.57, 905.46], [-1400.9, 897.84], [-1405.37, 895.69]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1409.47, 58.02, 904.2, -1404.1, 56.36, 906.79, -1409.04, 58.02, 903.3],
        [-1409.04, 58.02, 903.3, -1404.1, 56.36, 906.79, -1405.37, 58.02, 895.69],
        [-1404.93, 58.02, 894.79, -1405.37, 58.02, 895.69, -1399.57, 56.36, 897.37],
        [-1405.37, 58.02, 895.69, -1404.1, 56.36, 906.79, -1399.57, 56.36, 897.37]
      ]
    }],
    outline: [[-1409.04, 903.3], [-1404.57, 905.46], [-1400.9, 897.84], [-1405.37, 895.69]],
    doors: [
      { on: [[-1409.04, 903.3], [-1404.57, 905.46]], s: 2.48, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-1404.57, 905.46], [-1400.9, 897.84]], s: 4.23, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  }
];
lowerHouses('erbalpweg', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

/**
 * The buildings the survey has under today's ground (the terrain model runs over them): their batches taken out, their
 * OpenStreetMap footprints given no walls (js/landmarks.js), nothing drawn
 */
export const BURIED = [
  // the underground garage at Grüenistrasse 1c (2007): its roof slabs (batches 0 and 2 of 11/1742/1003, 2.2 and 3.3) lie
  // 1–4 m under the ground of the garden over it
  { id: 'w1530032382', name: 'the underground garage at Grüenistrasse 1c', exclude: [{ x: -1044.9, z: 633.2, r: 3 }] }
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
export const VIEWS = {
  // the Erbalpweg below the lean-to and the house at Erbalpweg 9 at its top, looking up at them from the south-east
  erbalp: [-2520, 332.4, 2150, -2543, 347.4, 2133],
  // the lane below the Alphütte Erbalp, looking up at it from the south-east
  alphuette: [-2290, 329.2, 1790, -2304, 339, 1768],
  // the Erbalpweg south-east of the farmhouse at Erbalpweg 4, looking north-west at it, its annex, the shed and the stables
  erbalpweg: [-1405, 48.7, 935, -1445, 65.3, 900],
  // the slope below the stable and the house at Erbalpweg 2, looking up at them from the south-east
  stables: [-1395, 60.8, 820, -1425, 77.3, 795],
  // the Promenade where the 2014 and 2015 street views were taken, looking north-north-west at the garage at Promenade 1a and
  // the timber house behind Promenade 1
  promenade: [-1254, -12.2, 1081, -1270, -8.3, 1040],
  // the cemetery south-east of the crematorium's extension, looking at its gable
  krematorium: [-1128, -4.6, 846, -1146, 0.5, 825],
  // the Obere Albertistrasse south-east of the stepped flats at number 6, looking up at them and number 4
  albertistrasse: [-1158, 15.1, 640, -1180, 20.6, 614],
  // the Promenade where the 2021 street views were taken, looking east-north-east at the house at Promenade 6
  spitalweg: [-1144, -5.5, 894, -1098, -4.6, 871]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
