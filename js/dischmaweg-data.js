// The buildings at the entrance to the Dischma valley that the town's rounds left generic (js/dischmaweg.js), grouped
// by street: by Davos Dorf the larch-clad house of flats at Dischmastrasse 59d, the guest house Shima and the yurts of
// its Jurtenbistro, the house at Dischmastrasse 63.3 and the big flat-roofed building east of them; the farm at
// Dischmastrasse 64–66 (its stables, its big barn, the holiday house Wildi); the street In den Büelen on the slope
// above (its chalets, Walser houses, double houses and houses of flats, a stable, a garage OpenStreetMap lacks); the
// meadows of the Dischmastrasse 67–69 and the Dischmaweg (a farmhouse, a holiday house, two barns); the farms of the
// Dischmastrasse 68–79 farther in (houses, barns and stables, a shed OpenStreetMap lacks). Each its surveyed volumes,
// its roofs and its look, in one module; three roofs the survey has at the ground or under it without walls (two
// underground garages by the Dischmastrasse, a hut dug into the Jakobshorn's slope at Brämabüelweg 6.1) are taken out.
// Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
// Photographs: Mapillary has no street view of any of these buildings. Web searches (one per named house or block): for the
// Jurtenbistro and the Shima photographs of the yurts on the car park and of the Shima's honey-coloured log front (sure); for
// Dischmastrasse 59d the estate's larch-clad flat-roofed houses of flats with a pale lift tower (fairly sure); for In den
// Büelen 2, 51 and 55 one holiday flat's chalet of dark logs over a whitewashed basement (the street, not the house, sure);
// for the rest other houses of Davos, rooms inside and maps. The rest is built in the style of its street: Walser
// houses (a whitewashed stone ground floor under dark logs), chalets of white or cream render under a timber top storey,
// stables and barns of dark boards on rubble feet; each one's note says what is guessed.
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
    // Web photographs (searching for Dischmastrasse 59d) show the estate's flat-roofed houses of flats of four storeys
    // clad in weathered larch boards with a pale grey lift tower and balconies at the corners (fairly sure: the age, the
    // storeys and the flat roofs match its neighbours at 59a–c, js/bueelweg.js); taken from them: the house of flats of
    // 2005 at Dischmastrasse 59d (four storeys and an attic under a flat roof, batch 5 of 11/1756/1011) and its lift tower
    // on the east (pale grey). Larch boards, dark frames, a grey eaves slab and balconies of dark bars.
    id: 'w155219048', name: 'the house of flats at Dischmastrasse 59d',
    exclude: [{ x: 1414.4, z: -239.2, r: 3 }],
    floor: 2.04, storey: 2.96, base: 0.99, colour: C.larch, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    modern: true,
    parts: [
      { ring: [[1420.55, -243.37], [1421.88, -251.94], [1410.56, -253.7], [1406.31, -226.36], [1417.63, -224.6], [1419.24, -234.96], [1418.38, -235.1], [1419.69, -243.5]], top: 17.13, colour: C.larch, timber: 'all' },
      { ring: [[1421.37, -234.63], [1422.67, -243.04], [1419.69, -243.5], [1418.38, -235.1]], top: 17.82, colour: C.lightGrey }
    ],
    roofs: [],
    outline: [[1420.55, -243.37], [1421.88, -251.94], [1410.56, -253.7], [1406.31, -226.36], [1417.63, -224.6], [1419.24, -234.96], [1421.37, -234.63], [1422.67, -243.04]],
    cornice: { out: 0.4, thick: 0.35, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[1406.31, -226.36], [1417.63, -224.6]], s0: 0.5, s1: 10.75, floors: [5, 7.96, 10.92, 13.88], depth: 1.6, rail: 'metal' }
    ],
    doors: [
      { on: [[1421.37, -234.63], [1422.67, -243.04]], s: 4.25, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // The Jurtenbistro of 2019 at Dischmastrasse 63a: a big yurt and a small one on the Shima's car park, which
    // OpenStreetMap draws as circles (w1528041307, w1528041306) and the survey does not have. Web photographs (searching
    // for Jurtenbistro Davos; sure: the yurts, the car park and the Shima behind them) show round tents of white canvas
    // under a flat cone; built so: ten sides on OpenStreetMap's circles, closed walls of canvas with a door to the south,
    // a cone of canvas. The big yurt's glazed lattice wall and its timber deck are left out.
    id: 'w1528041307', name: 'the Jurtenbistro at Dischmastrasse 63a',
    exclude: [],
    floor: 1.85, storey: 3.2, base: 0.8, colour: C.offWhite, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    also: ['w1528041306'],
    parts: [
      { ring: [[1465.63, -225.6], [1467.63, -224.15], [1468.39, -221.8], [1467.63, -219.45], [1465.63, -218], [1463.15, -218], [1461.15, -219.45], [1460.39, -221.8], [1461.15, -224.15], [1463.15, -225.6]], top: 5.35, closed: true, cone: 2 },
      { ring: [[1455.45, -214.23], [1456.95, -213.14], [1457.52, -211.38], [1456.95, -209.62], [1455.45, -208.53], [1453.59, -208.53], [1452.09, -209.62], [1451.52, -211.38], [1452.09, -213.14], [1453.59, -214.23]], top: 5.37, closed: true, cone: 1.4 }
    ],
    roofs: [],
    outline: [[1463.15, -225.6], [1461.15, -224.15], [1460.39, -221.8], [1461.15, -219.45], [1463.15, -218], [1465.63, -218], [1467.63, -219.45], [1468.39, -221.8], [1467.63, -224.15], [1465.63, -225.6]],
    more: [{ id: 'w1528041306', ring: [[1453.59, -214.23], [1452.09, -213.14], [1451.52, -211.38], [1452.09, -209.62], [1453.59, -208.53], [1455.45, -208.53], [1456.95, -209.62], [1457.52, -211.38], [1456.95, -213.14], [1455.45, -214.23]] }],
    doors: [
      { on: [[1465.63, -218], [1463.15, -218]], s: 1.24, w: 1, colour: [0.22, 0.11, 0.05] },
      { on: [[1455.45, -208.53], [1453.59, -208.53]], s: 0.93, w: 1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // The guest house Shima at Dischmastrasse 63 (four storeys under flat roofs at two heights, parts 1 and 2 of batch 2
    // of 11/1757/1011, its low annex on the south that OpenStreetMap draws apart, w1528041311, under the lower one). Web
    // photographs (searching for Shima Davos; sure: the yurts on the car park before it, the slope and the mountains
    // match) show it clad in honey-coloured logs with dark red panels, big windows and wide eaves; taken from them: the
    // logs, dark frames, a deep dark eaves slab. The glazed hall of its entrance and the round window are left out. The
    // batch's flat roof at 10.6 over the car park south of it (part 0, a hall the aerial photograph no longer shows: cars
    // and the yurts stand there) is taken out and not rebuilt.
    id: 'w314831259', name: 'the Shima at Dischmastrasse 63',
    exclude: [{ x: 1482.6, z: -225.2, r: 3 }],
    floor: 1.76, storey: 3.1, base: 0.71, colour: C.honeyLogs, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    also: ['w1528041311'],
    modern: true,
    parts: [
      { ring: [[1459.96, -246.09], [1496.51, -241.9], [1495.41, -232.32], [1458.86, -236.51]], top: 17.55, colour: C.honeyLogs, timber: 'all' },
      { ring: [[1494.62, -225.42], [1495.41, -232.32], [1458.86, -236.51], [1458.1, -229.88], [1467.82, -228.77], [1467.33, -224.44], [1473.11, -223.78], [1473.58, -227.83]], top: 16.61, colour: C.honeyLogs, timber: 'all' }
    ],
    roofs: [],
    outline: [[1496.51, -241.9], [1459.96, -246.09], [1458.1, -229.88], [1467.82, -228.77], [1467.33, -224.44], [1473.11, -223.78], [1473.58, -227.83], [1494.62, -225.42]],
    cornice: { out: 0.9, thick: 0.35, colour: [0.11, 0.06, 0.032] },
    doors: [
      { on: [[1467.33, -224.44], [1473.11, -223.78]], s: 2.91, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // The house of 1950 at Dischmastrasse 63.3 east of the Shima (three storeys under a gently pitched roof, part 3 of
    // batch 2 of 11/1757/1011, which the Shima's module entry takes out). Mapillary has no photograph of it and the web
    // search found none: light grey render, dark frames and a grey roof (pale in the aerial view) are guessed.
    id: 'w1528041301', name: 'the house at Dischmastrasse 63.3',
    exclude: [],
    floor: 5.08, storey: 2.87, base: 4.03, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1514.38, -221.36], [1516.97, -245.61], [1501.15, -247.3], [1498.57, -223.05]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1514.38, 14.06, -221.36, 1516.97, 14.06, -245.61, 1504.45, 15.83, -222.42],
        [1516.97, 14.06, -245.61, 1507.03, 15.83, -246.67, 1504.45, 15.83, -222.42],
        [1507.03, 15.83, -246.67, 1501.15, 14.92, -247.3, 1504.45, 15.83, -222.42],
        [1504.45, 15.83, -222.42, 1501.15, 14.92, -247.3, 1498.57, 14.91, -223.05]
      ]
    }],
    outline: [[1514.38, -221.36], [1516.97, -245.61], [1501.15, -247.3], [1498.57, -223.05]],
    doors: [
      { on: [[1514.38, -221.36], [1516.97, -245.61]], s: 12.19, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A big flat-roofed building without an address in the register east of the Shima (four storeys, its roof 13–15 m over
    // the slope, batch 5 of 11/1757/1011). Mapillary has no photograph of it and the web search found none: light grey
    // render, rows of windows with dark frames and a grey eaves slab are guessed from the aerial view's grey roof.
    id: 'w1528041302', name: 'the flat-roofed building east of the Shima (w1528041302)',
    exclude: [{ x: 1537.7, z: -232.4, r: 3 }],
    floor: 5.55, storey: 3.05, base: 4.5, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1552.15, -235.25], [1562.8, -234.11], [1560.7, -214.39], [1512.89, -219.49], [1515.46, -243.59], [1523.17, -242.77], [1524.01, -250.69], [1553.46, -247.55]], top: 21.08 }
    ],
    roofs: [],
    outline: [[1552.15, -235.25], [1562.8, -234.11], [1560.7, -214.39], [1512.89, -219.49], [1515.46, -243.59], [1523.17, -242.77], [1524.01, -250.69], [1553.46, -247.55]],
    cornice: { out: 0.35, thick: 0.4, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[1512.89, -219.49], [1560.7, -214.39]], s: 24.04, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A stable of 1930 at Dischmastrasse 66.3 under a pale grey saddle roof (batch 2 of 11/1759/1010) and a shed on its
    // west that OpenStreetMap draws apart (w1528045585); the survey's roof sloping from its south wall down into the
    // meadow (batches 0 and 2 of 11/1759/1009, the hay ramp to its upper floor) is taken out with it and left to the
    // ground. Mapillary has no photograph of it and the web search found none: dark boards over a rubble foot and a hay
    // door are guessed; the roof is grey as in the aerial view.
    id: 'w314880947', name: 'the stable at Dischmastrasse 66.3',
    exclude: [{ x: 1839.5, z: -103.1, r: 3 }, { x: 1840.3, z: -110.9, r: 3 }],
    floor: 30.49, storey: 2.65, base: 29.44, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w1528045585'],
    timber: { from: 33.14, colour: C.barn },
    winUpTo: 33.14,
    parts: [
      { ring: [[1844.76, -105.85], [1846.16, -114.56], [1837.97, -115.88], [1837.68, -114.07], [1835.56, -114.4], [1834.45, -107.51]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1846.27, 40.24, -108.97, 1845.29, 40.24, -109.13, 1845.58, 38.82, -104.7],
        [1845.29, 40.24, -109.13, 1834.98, 40.24, -110.79, 1845.58, 38.82, -104.7],
        [1845.58, 38.82, -104.7, 1834.98, 40.24, -110.79, 1833.3, 38.82, -106.68],
        [1833.3, 38.82, -106.68, 1834.98, 40.24, -110.79, 1833.99, 40.24, -110.95],
        [1833.99, 40.24, -110.95, 1834.98, 40.24, -110.79, 1834.74, 38.55, -115.55],
        [1834.74, 38.55, -115.55, 1834.98, 40.24, -110.79, 1836.85, 38.55, -115.21],
        [1834.98, 40.24, -110.79, 1845.29, 40.24, -109.13, 1836.85, 38.55, -115.21],
        [1837.14, 37.87, -117.03, 1836.85, 38.55, -115.21, 1847.31, 37.88, -115.39],
        [1836.85, 38.55, -115.21, 1845.29, 40.24, -109.13, 1847.31, 37.88, -115.39],
        [1845.29, 40.24, -109.13, 1846.27, 40.24, -108.97, 1847.31, 37.88, -115.39]
      ]
    }],
    outline: [[1844.76, -105.85], [1846.16, -114.56], [1837.97, -115.88], [1837.68, -114.07], [1835.56, -114.4], [1834.45, -107.51]],
    doors: [
      { on: [[1844.76, -105.85], [1846.16, -114.56]], s: 4.41, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[1834.45, -107.51], [1844.76, -105.85]], s: 5.22, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A holiday flat's web photographs (searching for In den Büelen 2, 51 and 55 gave the same listing) show a chalet of
    // dark logs over a whitewashed basement on the slope with a carved balcony looking up the Dischma valley; which house
    // of the street it is cannot be told, so it gives the street's style: the house at In den Büelen 5 (three storeys)
    // under a dark saddle roof (batch 16 of 11/1759/1011); cream render, brown shutters, dark logs on the top storey and
    // timber balconies are guessed.
    id: 'w155219047', name: 'the house at In den Büelen 5',
    exclude: [{ x: 1844.4, z: -257.1, r: 3 }],
    floor: 51.91, storey: 2.65, base: 50.86, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 57.21, colour: C.logs },
    parts: [
      { ring: [[1848.28, -251.81], [1850.55, -259.3], [1840.44, -262.37], [1838.17, -254.88]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1845.51, 63.04, -261.88, 1845.22, 63.04, -260.92, 1851.8, 59.39, -259.97],
        [1845.22, 63.04, -260.92, 1842.94, 63.04, -253.43, 1851.8, 59.39, -259.97],
        [1851.8, 59.39, -259.97, 1842.94, 63.04, -253.43, 1848.95, 59.39, -250.57],
        [1848.95, 59.39, -250.57, 1842.94, 63.04, -253.43, 1842.65, 63.04, -252.48],
        [1842.65, 63.04, -252.48, 1842.94, 63.04, -253.43, 1836.92, 60.47, -254.22],
        [1836.92, 60.47, -254.22, 1842.94, 63.04, -253.43, 1839.77, 60.47, -263.62],
        [1842.94, 63.04, -253.43, 1845.22, 63.04, -260.92, 1839.77, 60.47, -263.62],
        [1845.22, 63.04, -260.92, 1845.51, 63.04, -261.88, 1839.77, 60.47, -263.62]
      ]
    }],
    outline: [[1848.28, -251.81], [1850.55, -259.3], [1840.44, -262.37], [1838.17, -254.88]],
    balconies: [
      { on: [[1848.28, -251.81], [1850.55, -259.3]], s0: 0.5, s1: 7.25, floors: [57.21], depth: 1.3, rail: 'timber' },
      { on: [[1838.17, -254.88], [1848.28, -251.81]], s0: 0.5, s1: 10, floors: [54.56, 57.21], depth: 1.3, rail: 'timber' },
      { on: [[1838.17, -254.88], [1848.28, -251.81]], s0: 3.5, s1: 6.25, floors: [59.86], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1850.55, -259.3], [1840.44, -262.37]], s: 5.28, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1843.65, -258.85, 63.94]]
  },
  {
    // The holiday house Wildi at Dischmastrasse 64 (two storeys) under a brown saddle roof (batch 3 of 11/1759/1009). The
    // web search showed other chalets of Davos only: a whitewashed stone ground floor under dark logs, green shutters and
    // a carved balcony are guessed.
    id: 'w314880946', name: 'Ferienhaus Wildi (Dischmastrasse 64)',
    exclude: [{ x: 1850.7, z: -60.2, r: 3 }],
    floor: 38.67, storey: 3.3, base: 37.62, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 41.97, colour: C.logs },
    parts: [
      { ring: [[1855.27, -63.45], [1849.21, -65.58], [1846.13, -56.81], [1852.19, -54.68]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [1846.21, 47.88, -61.57, 1847.63, 47.88, -61.08, 1848.29, 45.34, -67.5],
        [1848.29, 45.34, -67.5, 1847.63, 47.88, -61.08, 1857.19, 45.34, -64.37],
        [1847.63, 47.88, -61.08, 1853.69, 47.88, -58.95, 1857.19, 45.34, -64.37],
        [1857.19, 45.34, -64.37, 1853.69, 47.88, -58.95, 1855.11, 47.88, -58.45],
        [1855.11, 47.88, -58.45, 1853.69, 47.88, -58.95, 1853.11, 45.53, -52.76],
        [1853.69, 47.88, -58.95, 1847.63, 47.88, -61.08, 1853.11, 45.53, -52.76],
        [1853.11, 45.53, -52.76, 1847.63, 47.88, -61.08, 1844.21, 45.53, -55.89],
        [1847.63, 47.88, -61.08, 1846.21, 47.88, -61.57, 1844.21, 45.53, -55.89]
      ]
    }],
    outline: [[1855.27, -63.45], [1849.21, -65.58], [1846.13, -56.81], [1852.19, -54.68]],
    balconies: [
      { on: [[1846.13, -56.81], [1852.19, -54.68]], s0: 0.5, s1: 5.75, floors: [41.97], depth: 1.1, rail: 'carved' },
      { on: [[1852.19, -54.68], [1855.27, -63.45]], s0: 0.5, s1: 8.75, floors: [41.97], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[1849.21, -65.58], [1846.13, -56.81]], s: 4.65, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1849.03, -59.63, 48.78]]
  },
  {
    // A holiday flat's web photographs (searching for In den Büelen 2, 51 and 55 gave the same listing) show a chalet of
    // dark logs over a whitewashed basement on the slope with a carved balcony looking up the Dischma valley; which house
    // of the street it is cannot be told, so it gives the street's style: the house at In den Büelen 3 (four storeys on
    // the slope) under two brown saddle roofs (batches 15 and 2 of 11/1759/1011); white render, brown shutters, larch on
    // the top storey and timber balconies are guessed.
    id: 'w155219064', name: 'the house at In den Büelen 3',
    exclude: [{ x: 1869.7, z: -242.3, r: 3 }, { x: 1871.2, z: -250.6, r: 3 }],
    floor: 48.2, storey: 2.8, base: 47.15, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 53.8, colour: C.larch },
    parts: [
      { ring: [[1882.34, -244.77], [1879.96, -237.26], [1870.27, -240.33], [1869.17, -236.87], [1857, -240.73], [1858.38, -245.07], [1861.49, -244.08], [1862.72, -247.89]], roof: 0 },
      { ring: [[1882.34, -244.77], [1882.77, -246.13], [1872.91, -249.25], [1873.6, -251.36], [1861.67, -255.14], [1859.68, -248.86], [1868.16, -246.17]], roof: 1 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [1867.86, 61.77, -245.22, 1865.58, 61.77, -238.01, 1870.92, 60.12, -239.08],
        [1870.92, 60.12, -239.08, 1865.58, 61.77, -238.01, 1869.82, 60.12, -235.61],
        [1869.82, 60.12, -235.61, 1865.58, 61.77, -238.01, 1865.27, 61.77, -237.05],
        [1865.27, 61.77, -237.05, 1865.58, 61.77, -238.01, 1855.75, 58.79, -240.07],
        [1857.73, 58.79, -246.32, 1855.75, 58.79, -240.07, 1860.84, 59.76, -245.33],
        [1855.75, 58.79, -240.07, 1865.58, 61.77, -238.01, 1860.84, 59.76, -245.33],
        [1865.58, 61.77, -238.01, 1867.86, 61.77, -245.22, 1860.84, 59.76, -245.33],
        [1861.77, 59.77, -248.2, 1860.84, 59.76, -245.33, 1862.72, 60.07, -247.89],
        [1860.84, 59.76, -245.33, 1867.86, 61.77, -245.22, 1862.72, 60.07, -247.89],
        [1862.72, 60.07, -247.89, 1867.86, 61.77, -245.22, 1868.16, 61.77, -246.17],
        [1867.86, 61.77, -245.22, 1870.92, 60.12, -239.08, 1868.16, 61.77, -246.17],
        [1869.06, 61.77, -248.98, 1868.16, 61.77, -246.17, 1882.34, 56.96, -244.77],
        [1868.16, 61.77, -246.17, 1870.92, 60.12, -239.08, 1882.34, 56.96, -244.77],
        [1870.92, 60.12, -239.08, 1880.61, 56.62, -236, 1882.34, 56.96, -244.77],
        [1880.61, 56.62, -236, 1883.6, 56.62, -245.42, 1882.34, 56.96, -244.77],
        [1882.34, 56.96, -244.77, 1883.6, 56.62, -245.42, 1882.64, 56.96, -245.72]
      ]
    }, {
      skin: 'brown',
      tris: [
        [1869.02, 66.36, -253.86, 1868.71, 66.36, -252.91, 1874.87, 64.24, -252.01],
        [1874.87, 64.24, -252.01, 1868.71, 66.36, -252.91, 1874.17, 64.25, -249.9],
        [1883.6, 60.69, -245.42, 1884.03, 60.69, -246.78, 1882.64, 61.03, -245.72],
        [1884.03, 60.69, -246.78, 1874.17, 64.25, -249.9, 1882.64, 61.03, -245.72],
        [1882.64, 61.03, -245.72, 1874.17, 64.25, -249.9, 1882.34, 61.03, -244.77],
        [1882.34, 61.03, -244.77, 1874.17, 64.25, -249.9, 1869.06, 65.83, -248.98],
        [1874.17, 64.25, -249.9, 1868.71, 66.36, -252.91, 1869.06, 65.83, -248.98],
        [1868.71, 66.36, -252.91, 1866.72, 66.36, -246.63, 1869.06, 65.83, -248.98],
        [1869.06, 65.83, -248.98, 1866.72, 66.36, -246.63, 1868.16, 65.83, -246.17],
        [1867.86, 65.84, -245.22, 1868.16, 65.83, -246.17, 1866.42, 66.36, -245.67],
        [1868.16, 65.83, -246.17, 1866.72, 66.36, -246.63, 1866.42, 66.36, -245.67],
        [1866.42, 66.36, -245.67, 1866.72, 66.36, -246.63, 1858.42, 63.83, -248.21],
        [1858.42, 63.83, -248.21, 1866.72, 66.36, -246.63, 1861.02, 63.83, -256.4],
        [1866.72, 66.36, -246.63, 1868.71, 66.36, -252.91, 1861.02, 63.83, -256.4],
        [1868.71, 66.36, -252.91, 1869.02, 66.36, -253.86, 1861.02, 63.83, -256.4]
      ]
    }],
    outline: [[1862.72, -247.89], [1861.49, -244.08], [1858.38, -245.07], [1857, -240.73], [1869.17, -236.87], [1870.27, -240.33], [1879.96, -237.26], [1882.77, -246.13], [1872.91, -249.25], [1873.6, -251.36], [1861.67, -255.14], [1859.68, -248.86]],
    balconies: [
      { on: [[1857, -240.73], [1869.17, -236.87]], s0: 0.5, s1: 12.25, floors: [51, 53.8, 56.6], depth: 1.3, rail: 'timber' },
      { on: [[1870.27, -240.33], [1879.96, -237.26]], s0: 0.5, s1: 9, floors: [51], depth: 1.3, rail: 'timber' },
      { on: [[1870.27, -240.33], [1879.96, -237.26]], s0: 0.5, s1: 9.5, floors: [53.8], depth: 1.3, rail: 'timber' },
      { on: [[1870.27, -240.33], [1879.96, -237.26]], s0: 0.5, s1: 4, floors: [56.6], depth: 1.3, rail: 'timber' },
      { on: [[1879.96, -237.26], [1882.34, -244.77]], s0: 0.5, s1: 3.5, floors: [53.8], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1861.49, -244.08], [1858.38, -245.07]], s: 1.63, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1867.45, -240.95, 62.67]]
  },
  {
    // A big barn of the farm at Dischmastrasse 66 under a low pale grey saddle roof (batch 1 of 11/1759/1009, 627 m²).
    // Mapillary has no photograph of it (no web search for an unnamed building): dark boards over a rubble foot and hay
    // doors are guessed; the roof is pale grey metal as in the aerial view.
    id: 'w965239527', name: 'the big barn at Dischmastrasse 66 (w965239527)',
    exclude: [{ x: 1893.4, z: -90.4, r: 3 }],
    floor: 31.02, storey: 3.29, base: 29.97, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 34.31, colour: C.barn },
    winUpTo: 34.31,
    parts: [
      { ring: [[1868.41, -94.42], [1871.41, -102.09], [1881.21, -98.14], [1883.53, -104.06], [1918.27, -90.44], [1912.98, -76.95]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1871.41, 39.17, -102.09, 1868.41, 40.78, -94.42, 1881.21, 39.19, -98.14],
        [1868.41, 40.78, -94.42, 1912.98, 40.78, -76.95, 1881.21, 39.19, -98.14],
        [1912.98, 40.78, -76.95, 1918.27, 37.95, -90.44, 1881.21, 39.19, -98.14],
        [1881.21, 39.19, -98.14, 1918.27, 37.95, -90.44, 1883.53, 37.95, -104.06]
      ]
    }],
    outline: [[1868.41, -94.42], [1871.41, -102.09], [1881.21, -98.14], [1883.53, -104.06], [1918.27, -90.44], [1912.98, -76.95]],
    doors: [
      { on: [[1871.41, -102.09], [1868.41, -94.42]], s: 4.12, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[1868.41, -94.42], [1912.98, -76.95]], s: 7.98, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[1868.41, -94.42], [1912.98, -76.95]], s: 23.94, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[1868.41, -94.42], [1912.98, -76.95]], s: 39.89, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The goat stable at Dischmastrasse 66.1 (batch 3 of 11/1759/1010, two storeys under a grey saddle roof; the survey's
    // two slabs at the ground east of it, batches 0 and 1, are taken out with it). Mapillary has no photograph of it and
    // the web search found none: dark boards over a rubble foot and hay doors are guessed; the roof is grey as in the
    // aerial view.
    id: 'w314880943', name: 'the goat stable at Dischmastrasse 66.1',
    exclude: [{ x: 1894.6, z: -118.6, r: 3 }, { x: 1913.8, z: -111, r: 3 }],
    floor: 29.37, storey: 3.21, base: 28.32, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 32.58, colour: C.barn },
    winUpTo: 32.58,
    parts: [
      { ring: [[1908.49, -106.78], [1912.76, -117.33], [1880.57, -130.36], [1876.38, -120.02], [1895.61, -112.35], [1894.97, -110.77], [1899.61, -108.9], [1900.14, -110.21]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1877.54, 42.27, -125.56, 1878.47, 42.27, -125.18, 1880.02, 39.45, -131.66],
        [1880.02, 39.45, -131.66, 1878.47, 42.27, -125.18, 1914.06, 39.45, -117.88],
        [1878.47, 42.27, -125.18, 1910.66, 42.27, -112.15, 1914.06, 39.45, -117.88],
        [1914.06, 39.45, -117.88, 1910.66, 42.27, -112.15, 1911.59, 42.27, -111.77],
        [1911.59, 42.27, -111.77, 1910.66, 42.27, -112.15, 1909.04, 39.5, -105.47],
        [1909.04, 39.5, -105.47, 1910.66, 42.27, -112.15, 1900.69, 39.52, -108.91],
        [1900.16, 38.95, -107.59, 1900.69, 39.52, -108.91, 1893.67, 38.95, -110.22],
        [1893.67, 38.95, -110.22, 1900.69, 39.52, -108.91, 1894.31, 39.64, -111.79],
        [1900.69, 39.52, -108.91, 1910.66, 42.27, -112.15, 1894.31, 39.64, -111.79],
        [1910.66, 42.27, -112.15, 1878.47, 42.27, -125.18, 1894.31, 39.64, -111.79],
        [1894.31, 39.64, -111.79, 1878.47, 42.27, -125.18, 1875.08, 39.59, -119.46],
        [1878.47, 42.27, -125.18, 1877.54, 42.27, -125.56, 1875.08, 39.59, -119.46]
      ]
    }],
    outline: [[1908.49, -106.78], [1912.76, -117.33], [1880.57, -130.36], [1876.38, -120.02], [1895.61, -112.35], [1894.97, -110.77], [1899.61, -108.9], [1900.14, -110.21]],
    doors: [
      { on: [[1912.76, -117.33], [1880.57, -130.36]], s: 8.68, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[1912.76, -117.33], [1880.57, -130.36]], s: 26.05, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A holiday flat's web photographs (searching for In den Büelen 2, 51 and 55 gave the same listing) show a chalet of
    // dark logs over a whitewashed basement on the slope with a carved balcony looking up the Dischma valley; which house
    // of the street it is cannot be told, so it gives the street's style: the house of flats of 1992 at In den Büelen 2
    // (three storeys on the slope) under a brown saddle roof with solar panels (batch 8 of 11/1760/1011): a whitewashed
    // ground floor under dark logs, brown shutters and a carved balcony.
    id: 'w155219062', name: 'the house of flats at In den Büelen 2',
    exclude: [{ x: 1944.7, z: -250.7, r: 3 }],
    floor: 53.96, storey: 2.78, base: 52.91, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 62.3, colour: C.logs },
    parts: [
      { ring: [[1944.85, -256.03], [1943.82, -253.91], [1940.58, -255.46], [1937.55, -249.09], [1942.37, -246.8], [1944.8, -247.42], [1948.92, -245.46], [1951.84, -251.61], [1949.39, -252.78], [1949.81, -253.68]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [1942.21, 68.08, -245.22, 1943.05, 68.08, -246.98, 1935.55, 64.92, -248.38],
        [1939.87, 64.92, -257.46, 1935.55, 64.92, -248.38, 1943.12, 66.46, -255.91],
        [1935.55, 64.92, -248.38, 1943.05, 68.08, -246.98, 1943.12, 66.46, -255.91],
        [1943.05, 68.08, -246.98, 1946.89, 68.08, -255.06, 1943.12, 66.46, -255.91],
        [1943.12, 66.46, -255.91, 1946.89, 68.08, -255.06, 1944.16, 66.47, -258.03],
        [1944.16, 66.47, -258.03, 1946.89, 68.08, -255.06, 1947.54, 68.08, -256.42],
        [1951.81, 65.98, -254.38, 1947.54, 68.08, -256.42, 1951.39, 65.98, -253.49],
        [1947.54, 68.08, -256.42, 1946.89, 68.08, -255.06, 1951.39, 65.98, -253.49],
        [1953.84, 64.78, -252.32, 1951.39, 65.98, -253.49, 1949.63, 64.78, -243.46],
        [1949.63, 64.78, -243.46, 1951.39, 65.98, -253.49, 1944.64, 67.22, -245.83],
        [1951.39, 65.98, -253.49, 1946.89, 68.08, -255.06, 1944.64, 67.22, -245.83],
        [1946.89, 68.08, -255.06, 1943.05, 68.08, -246.98, 1944.64, 67.22, -245.83],
        [1943.05, 68.08, -246.98, 1942.21, 68.08, -245.22, 1944.64, 67.22, -245.83]
      ]
    }],
    outline: [[1944.85, -256.03], [1943.82, -253.91], [1940.58, -255.46], [1937.55, -249.09], [1942.37, -246.8], [1944.8, -247.42], [1948.92, -245.46], [1951.84, -251.61], [1949.39, -252.78], [1949.81, -253.68]],
    balconies: [
      { on: [[1937.55, -249.09], [1942.37, -246.8]], s0: 0.5, s1: 4.75, floors: [56.74, 59.52, 62.3], depth: 1.1, rail: 'carved' },
      { on: [[1944.8, -247.42], [1948.92, -245.46]], s0: 0.5, s1: 4, floors: [56.74, 59.52, 62.3], depth: 1.1, rail: 'carved' },
      { on: [[1948.92, -245.46], [1951.84, -251.61]], s0: 0.5, s1: 3, floors: [59.52], depth: 1.1, rail: 'carved' },
      { on: [[1948.92, -245.46], [1951.84, -251.61]], s0: 0.5, s1: 6.25, floors: [62.3], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[1937.55, -249.09], [1942.37, -246.8]], s: 2.67, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1944.89, -248.75, 68.98]]
  },
  {
    // The house of flats of 2019 at In den Büelen 51 (two storeys over a basement on the slope) under a dark grey saddle
    // roof (batch 23 of 11/1760/1011; the two low volumes the survey has in two recesses of its west and east walls, batch
    // 16, as porches under low roofs). The web search gave the street's holiday chalet only: greige render, dark frames,
    // fresh larch on the top storey and balconies of glass are guessed.
    id: 'w965239528', name: 'the house of flats at In den Büelen 51',
    exclude: [{ x: 1981.1, z: -240.4, r: 3 }],
    floor: 54.71, storey: 2.66, base: 53.66, colour: C.greige, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 62.69, colour: C.freshLarch },
    parts: [
      { ring: [[1990.95, -242.17], [1974.79, -248.13], [1973.91, -245.75], [1978.19, -244.17], [1976.5, -239.53], [1972.2, -241.12], [1971.23, -238.48], [1987.39, -232.52], [1988.36, -235.16], [1984.04, -236.75], [1985.77, -241.38], [1990.07, -239.79]], roof: 0 },
      { ring: [[1976.5, -239.53], [1972.2, -241.12], [1973.91, -245.75], [1978.19, -244.17]], roof: 1 },
      { ring: [[1985.77, -241.38], [1990.07, -239.79], [1988.36, -235.16], [1984.04, -236.75]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1976.5, 67.17, -239.53, 1979.29, 68.45, -235.5, 1979.39, 67.87, -241.03],
        [1978.19, 67.16, -244.17, 1979.39, 67.87, -241.03, 1982.85, 68.45, -245.16],
        [1979.39, 67.87, -241.03, 1979.29, 68.45, -235.5, 1982.85, 68.45, -245.16],
        [1985.77, 67.16, -241.38, 1982.85, 68.45, -245.16, 1982.81, 67.87, -239.76],
        [1982.85, 68.45, -245.16, 1979.29, 68.45, -235.5, 1982.81, 67.87, -239.76],
        [1982.81, 67.87, -239.76, 1979.29, 68.45, -235.5, 1984.04, 67.17, -236.75],
        [1984.04, 67.17, -236.75, 1979.29, 68.45, -235.5, 1979.12, 68.45, -235.03],
        [1979.29, 68.45, -235.5, 1976.5, 67.17, -239.53, 1979.12, 68.45, -235.03],
        [1979.12, 68.45, -235.03, 1976.5, 67.17, -239.53, 1970.59, 65.55, -238.18],
        [1976.5, 67.17, -239.53, 1972.2, 65.71, -241.12, 1970.59, 65.55, -238.18],
        [1970.59, 65.55, -238.18, 1972.2, 65.71, -241.12, 1974.5, 65.55, -248.77],
        [1972.2, 65.71, -241.12, 1973.91, 65.71, -245.75, 1974.5, 65.55, -248.77],
        [1973.91, 65.71, -245.75, 1978.19, 67.16, -244.17, 1974.5, 65.55, -248.77],
        [1974.5, 65.55, -248.77, 1978.19, 67.16, -244.17, 1983.03, 68.45, -245.63],
        [1978.19, 67.16, -244.17, 1982.85, 68.45, -245.16, 1983.03, 68.45, -245.63],
        [1982.85, 68.45, -245.16, 1985.77, 67.16, -241.38, 1983.03, 68.45, -245.63],
        [1983.03, 68.45, -245.63, 1985.77, 67.16, -241.38, 1991.59, 65.55, -242.47],
        [1985.77, 67.16, -241.38, 1990.07, 65.71, -239.79, 1991.59, 65.55, -242.47],
        [1990.07, 65.71, -239.79, 1989.15, 65.7, -237.31, 1991.59, 65.55, -242.47],
        [1991.59, 65.55, -242.47, 1989.15, 65.7, -237.31, 1987.68, 65.55, -231.88],
        [1989.15, 65.7, -237.31, 1988.38, 65.71, -235.21, 1987.68, 65.55, -231.88],
        [1988.38, 65.71, -235.21, 1988.36, 65.71, -235.16, 1987.68, 65.55, -231.88],
        [1988.36, 65.71, -235.16, 1984.04, 67.17, -236.75, 1987.68, 65.55, -231.88],
        [1984.04, 67.17, -236.75, 1979.12, 68.45, -235.03, 1987.68, 65.55, -231.88]
      ]
    }, {
      skin: 'slate',
      tris: [
        [1971.56, 57.21, -240.82, 1973.04, 58.06, -243.37, 1972.57, 58.06, -243.54],
        [1972.57, 58.06, -243.54, 1973.04, 58.06, -243.37, 1973.62, 57.21, -246.39],
        [1973.62, 57.21, -246.39, 1973.04, 58.06, -243.37, 1977.96, 57.21, -244.79],
        [1977.96, 57.21, -244.79, 1973.04, 58.06, -243.37, 1978.19, 57.35, -244.17],
        [1978.19, 57.35, -244.17, 1973.04, 58.06, -243.37, 1979.39, 58.06, -241.03],
        [1979.39, 58.06, -241.03, 1973.04, 58.06, -243.37, 1976.5, 57.36, -239.53],
        [1976.5, 57.36, -239.53, 1973.04, 58.06, -243.37, 1976.35, 57.32, -239.45],
        [1976.35, 57.32, -239.45, 1973.04, 58.06, -243.37, 1975.9, 57.21, -239.22],
        [1973.04, 58.06, -243.37, 1971.56, 57.21, -240.82, 1975.9, 57.21, -239.22],
        [1982.81, 58.06, -239.76, 1989.19, 58.06, -237.41, 1985.77, 57.35, -241.38],
        [1985.77, 57.35, -241.38, 1989.19, 58.06, -237.41, 1986.35, 57.21, -241.7],
        [1986.35, 57.21, -241.7, 1989.19, 58.06, -237.41, 1990.71, 57.21, -240.09],
        [1990.71, 57.21, -240.09, 1989.19, 58.06, -237.41, 1989.66, 58.06, -237.24],
        [1989.66, 58.06, -237.24, 1989.19, 58.06, -237.41, 1988.66, 57.21, -234.52],
        [1988.66, 57.21, -234.52, 1989.19, 58.06, -237.41, 1984.3, 57.21, -236.12],
        [1984.3, 57.21, -236.12, 1989.19, 58.06, -237.41, 1984.23, 57.25, -236.29],
        [1984.23, 57.25, -236.29, 1989.19, 58.06, -237.41, 1984.04, 57.36, -236.75],
        [1989.19, 58.06, -237.41, 1982.81, 58.06, -239.76, 1984.04, 57.36, -236.75]
      ]
    }],
    outline: [[1990.95, -242.17], [1974.79, -248.13], [1971.23, -238.48], [1987.39, -232.52]],
    balconies: [
      { on: [[1971.23, -238.48], [1987.39, -232.52]], s0: 0.5, s1: 16.5, floors: [57.37, 60.03, 62.69], depth: 1.6, rail: 'glass' },
      { on: [[1971.23, -238.48], [1987.39, -232.52]], s0: 6.75, s1: 10.5, floors: [65.35], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[1971.23, -238.48], [1987.39, -232.52]], s: 8.61, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1981.33, -238.43, 69.35]]
  },
  {
    // The house at In den Büelen 20 (two storeys over a basement) under a dark saddle roof (batch 10 of 11/1760/1011).
    // Mapillary has no photograph of it and the web search found none: white render, green shutters, dark logs on the top
    // storey and timber balconies are guessed.
    id: 'w155219051', name: 'the house at In den Büelen 20',
    exclude: [{ x: 2001, z: -260.1, r: 3 }],
    floor: 67.35, storey: 2.93, base: 66.3, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 73.21, colour: C.logs },
    parts: [
      { ring: [[2006.08, -257.49], [2006.79, -259.56], [2006.19, -259.76], [2007.73, -264.13], [1998.14, -267.41], [1994.19, -255.87], [2003.6, -252.65], [2005.34, -257.74]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [2002.84, 78.93, -265.81, 1998.89, 78.93, -254.26, 2005.66, 76.61, -257.1],
        [2005.66, 76.61, -257.1, 1998.89, 78.93, -254.26, 2003.91, 76.61, -252.01],
        [2003.91, 76.61, -252.01, 1998.89, 78.93, -254.26, 1998.72, 78.93, -253.79],
        [1998.72, 78.93, -253.79, 1998.89, 78.93, -254.26, 1993.55, 76.89, -255.56],
        [1998.89, 78.93, -254.26, 2002.84, 78.93, -265.81, 1993.55, 76.89, -255.56],
        [1993.55, 76.89, -255.56, 2002.84, 78.93, -265.81, 1997.83, 76.89, -268.05],
        [1997.83, 76.89, -268.05, 2002.84, 78.93, -265.81, 2003, 78.93, -266.28],
        [2003, 78.93, -266.28, 2002.84, 78.93, -265.81, 2008.37, 76.53, -264.44],
        [2008.37, 76.53, -264.44, 2002.84, 78.93, -265.81, 2006.83, 76.55, -260.07],
        [2002.84, 78.93, -265.81, 2005.66, 76.61, -257.1, 2006.83, 76.55, -260.07],
        [2005.66, 76.61, -257.1, 2006.39, 76.28, -256.85, 2006.83, 76.55, -260.07],
        [2006.39, 76.28, -256.85, 2007.43, 76.28, -259.87, 2006.83, 76.55, -260.07]
      ]
    }],
    outline: [[2006.08, -257.49], [2006.79, -259.56], [2006.19, -259.76], [2007.73, -264.13], [1998.14, -267.41], [1994.19, -255.87], [2003.6, -252.65], [2005.34, -257.74]],
    balconies: [
      { on: [[2006.19, -259.76], [2007.73, -264.13]], s0: 0.5, s1: 4, floors: [73.21], depth: 1.3, rail: 'timber' },
      { on: [[1994.19, -255.87], [2003.6, -252.65]], s0: 0.5, s1: 9.25, floors: [70.28, 73.21], depth: 1.3, rail: 'timber' },
      { on: [[2003.6, -252.65], [2005.34, -257.74]], s0: 0.5, s1: 4.5, floors: [70.28], depth: 1.3, rail: 'timber' },
      { on: [[2003.6, -252.65], [2005.34, -257.74]], s0: 0.5, s1: 4.75, floors: [73.21], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[2007.73, -264.13], [1998.14, -267.41]], s: 5.07, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[2001.07, -257.87, 79.83]]
  },
  {
    // A stable of 1830 at In den Büelen 53.1 under a dark saddle roof (batch 17 of 11/1760/1011). Mapillary has no
    // photograph of it and the web search found none: dark boards over a rubble foot and a hay door are guessed.
    id: 'w314878890', name: 'the stable at In den Büelen 53.1',
    exclude: [{ x: 2018.3, z: -227.7, r: 3 }],
    floor: 58.98, storey: 2.65, base: 57.93, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 61.63, colour: C.barn },
    winUpTo: 61.63,
    parts: [
      { ring: [[2018.69, -222.61], [2023.31, -227.66], [2017.84, -232.68], [2013.21, -227.64]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [2017.78, 66.57, -234.09, 2020.56, 68.21, -230.18, 2021.24, 68.21, -230.92],
        [2021.24, 68.21, -230.92, 2020.56, 68.21, -230.18, 2024.73, 66.41, -227.72],
        [2020.56, 68.21, -230.18, 2015.93, 68.21, -225.14, 2024.73, 66.41, -227.72],
        [2024.73, 66.41, -227.72, 2015.93, 68.21, -225.14, 2018.75, 66.41, -221.2],
        [2018.75, 66.41, -221.2, 2015.93, 68.21, -225.14, 2015.26, 68.21, -224.41],
        [2015.26, 68.21, -224.41, 2015.93, 68.21, -225.14, 2011.8, 66.57, -227.58],
        [2015.93, 68.21, -225.14, 2020.56, 68.21, -230.18, 2011.8, 66.57, -227.58],
        [2020.56, 68.21, -230.18, 2017.78, 66.57, -234.09, 2011.8, 66.57, -227.58]
      ]
    }],
    outline: [[2018.69, -222.61], [2023.31, -227.66], [2017.84, -232.68], [2013.21, -227.64]],
    doors: [
      { on: [[2013.21, -227.64], [2018.69, -222.61]], s: 3.72, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The house at In den Büelen 50 (two storeys over a basement) under brown saddle roofs at four heights (batches 6, 5,
    // 4 and 3 of 11/1760/1010; the survey's slabs at the ground beside it, batches 0 and 2, are taken out with it).
    // Mapillary has no photograph of it and the web search found none: a whitewashed stone ground floor under dark logs,
    // green shutters and a carved balcony are guessed; its four volumes' walls stand under one roof of all four batches'
    // triangles (the middle volume's walls set between its neighbours' corners, the survey's wall graph there being
    // broken).
    id: 'w314878880', name: 'the house at In den Büelen 50',
    exclude: [{ x: 2024.5, z: -203.8, r: 3 }, { x: 2030.6, z: -197.2, r: 3 }, { x: 2037.6, z: -199.5, r: 3 }, { x: 2026.6, z: -193.6, r: 3 }, { x: 2025.1, z: -195.5, r: 3 }],
    floor: 51.04, storey: 2.94, base: 49.99, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 59.86, colour: C.logs },
    parts: [
      { ring: [[2032.16, -202.56], [2021.67, -209.15], [2016.91, -201.58], [2023.24, -197.6]], roof: 0 },
      { ring: [[2023.24, -197.6], [2032.16, -202.56], [2039.49, -197.95], [2035.91, -192.23], [2031.92, -194.61]], roof: 0 },
      { ring: [[2039.49, -197.95], [2041.01, -200.38], [2035.03, -204.14], [2033.5, -201.71]], roof: 0 },
      { ring: [[2031.92, -194.61], [2029.23, -190.33], [2021.66, -195.09], [2023.24, -197.6]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [2033, 63.41, -202.03, 2033.53, 62.91, -202.87, 2032.16, 63.41, -202.56],
        [2029.87, 65.53, -198.92, 2032.16, 63.41, -202.56, 2025.71, 65.53, -201.54],
        [2025.71, 65.53, -201.54, 2024.87, 65.53, -202.07, 2023.48, 63.39, -197.99],
        [2024.87, 65.53, -202.07, 2019.39, 65.53, -205.51, 2023.48, 63.39, -197.99],
        [2022.71, 62.64, -196.76, 2023.24, 63.15, -197.6, 2015.54, 62.64, -201.27],
        [2023.24, 63.15, -197.6, 2023.48, 63.39, -197.99, 2015.54, 62.64, -201.27],
        [2023.48, 63.39, -197.99, 2019.39, 65.53, -205.51, 2015.54, 62.64, -201.27],
        [2015.54, 62.64, -201.27, 2019.39, 65.53, -205.51, 2018.54, 65.53, -206.05],
        [2018.54, 65.53, -206.05, 2019.39, 65.53, -205.51, 2021.36, 62.91, -210.53],
        [2021.36, 62.91, -210.53, 2019.39, 65.53, -205.51, 2028.06, 62.91, -206.31],
        [2019.39, 65.53, -205.51, 2024.87, 65.53, -202.07, 2028.06, 62.91, -206.31],
        [2024.87, 65.53, -202.07, 2025.71, 65.53, -201.54, 2028.06, 62.91, -206.31],
        [2025.71, 65.53, -201.54, 2032.16, 63.41, -202.56, 2028.06, 62.91, -206.31],
        [2032.16, 63.41, -202.56, 2033.53, 62.91, -202.87, 2028.06, 62.91, -206.31],
        [2021.74, 62.52, -195.04, 2027.32, 64.26, -196.06, 2024.91, 65.29, -200.26],
        [2030.72, 64.54, -198.39, 2024.91, 65.29, -200.26, 2036.41, 65.29, -193.03],
        [2036.41, 65.29, -193.03, 2024.91, 65.29, -200.26, 2032.25, 64.37, -193.25],
        [2024.91, 65.29, -200.26, 2027.32, 64.26, -196.06, 2032.25, 64.37, -193.25],
        [2027.32, 64.26, -196.06, 2029.08, 62.52, -190.42, 2032.25, 64.37, -193.25],
        [2032.25, 64.37, -193.25, 2029.08, 62.52, -190.42, 2029.54, 62.07, -188.95],
        [2029.54, 62.07, -188.95, 2029.08, 62.52, -190.42, 2020.28, 62.07, -194.77],
        [2029.08, 62.52, -190.42, 2021.74, 62.52, -195.04, 2020.28, 62.07, -194.77],
        [2020.28, 62.07, -194.77, 2021.74, 62.52, -195.04, 2024.06, 65.29, -200.79],
        [2021.74, 62.52, -195.04, 2024.91, 65.29, -200.26, 2024.06, 65.29, -200.79],
        [2024.06, 65.29, -200.79, 2024.91, 65.29, -200.26, 2024.87, 64.54, -202.07],
        [2024.87, 64.54, -202.07, 2024.91, 65.29, -200.26, 2025.71, 64.54, -201.54],
        [2025.71, 64.54, -201.54, 2024.91, 65.29, -200.26, 2029.87, 64.54, -198.92],
        [2024.91, 65.29, -200.26, 2030.72, 64.54, -198.39, 2029.87, 64.54, -198.92],
        [2032.16, 62.42, -202.56, 2029.87, 64.54, -198.92, 2033, 62.42, -202.03],
        [2029.87, 64.54, -198.92, 2030.72, 64.54, -198.39, 2033, 62.42, -202.03],
        [2034.03, 61.92, -202.56, 2033.53, 61.92, -202.87, 2033.56, 62.36, -201.81],
        [2033.53, 61.92, -202.87, 2033, 62.42, -202.03, 2033.56, 62.36, -201.81],
        [2033.56, 62.36, -201.81, 2033, 62.42, -202.03, 2033.62, 62.42, -201.64],
        [2033, 62.42, -202.03, 2030.72, 64.54, -198.39, 2033.62, 62.42, -201.64],
        [2033.62, 62.42, -201.64, 2030.72, 64.54, -198.39, 2034.87, 63.71, -197.77],
        [2030.72, 64.54, -198.39, 2036.41, 65.29, -193.03, 2034.87, 63.71, -197.77],
        [2034.87, 63.71, -197.77, 2036.41, 65.29, -193.03, 2039.25, 62.42, -198.1],
        [2040.02, 61.92, -198.8, 2039.6, 62.32, -198.13, 2040.87, 61.92, -198.26],
        [2040.87, 61.92, -198.26, 2039.6, 62.32, -198.13, 2037.25, 65.29, -192.5],
        [2039.6, 62.32, -198.13, 2039.25, 62.42, -198.1, 2037.25, 65.29, -192.5],
        [2039.25, 62.42, -198.1, 2036.41, 65.29, -193.03, 2037.25, 65.29, -192.5],
        [2037.25, 65.29, -192.5, 2036.41, 65.29, -193.03, 2036.23, 64.42, -190.87],
        [2036.41, 65.29, -193.03, 2032.25, 64.37, -193.25, 2036.23, 64.42, -190.87],
        [2028, 62.42, -205.17, 2025.71, 64.54, -201.54, 2024.91, 65.29, -200.26],
        [2036.9, 65.78, -193.81, 2037.74, 65.42, -193.29, 2039.5, 65.78, -197.95],
        [2039.25, 65.89, -198.1, 2037.79, 67.18, -202.41, 2034.87, 67.18, -197.77],
        [2034.87, 67.18, -197.77, 2037.79, 67.18, -202.41, 2033.62, 65.89, -201.64],
        [2032.66, 65.42, -202.24, 2033.5, 65.84, -201.71, 2034.71, 65.42, -205.52],
        [2033.5, 65.84, -201.71, 2033.62, 65.89, -201.64, 2034.71, 65.42, -205.52],
        [2033.62, 65.89, -201.64, 2037.79, 67.18, -202.41, 2034.71, 65.42, -205.52],
        [2034.71, 65.42, -205.52, 2037.79, 67.18, -202.41, 2038.32, 67.18, -203.25],
        [2038.32, 67.18, -203.25, 2037.79, 67.18, -202.41, 2042.39, 65.42, -200.69],
        [2037.79, 67.18, -202.41, 2039.25, 65.89, -198.1, 2042.39, 65.42, -200.69],
        [2039.25, 65.89, -198.1, 2039.49, 65.79, -197.95, 2042.39, 65.42, -200.69],
        [2039.49, 65.79, -197.95, 2039.5, 65.78, -197.95, 2042.39, 65.42, -200.69],
        [2039.5, 65.78, -197.95, 2037.74, 65.42, -193.29, 2042.39, 65.42, -200.69],
        [2023.48, 61.12, -197.99, 2022.79, 60.88, -197.89, 2021.85, 61.2, -195.39],
        [2022.79, 60.88, -197.89, 2022.4, 60.67, -198.14, 2021.85, 61.2, -195.39],
        [2022.4, 60.67, -198.14, 2020.28, 60.79, -194.77, 2021.85, 61.2, -195.39],
        [2021.85, 61.2, -195.39, 2020.28, 60.79, -194.77, 2021.66, 61.2, -195.09],
        [2021.66, 61.2, -195.09, 2020.28, 60.79, -194.77, 2021.74, 61.24, -195.04],
        [2020.28, 60.79, -194.77, 2024.75, 62.96, -191.96, 2021.74, 61.24, -195.04],
        [2024.75, 62.96, -191.96, 2025.28, 62.96, -192.81, 2021.74, 61.24, -195.04],
        [2021.74, 61.24, -195.04, 2025.28, 62.96, -192.81, 2027.32, 62.98, -196.06],
        [2027.32, 62.98, -196.06, 2025.28, 62.96, -192.81, 2029.08, 61.24, -190.42],
        [2025.28, 62.96, -192.81, 2024.75, 62.96, -191.96, 2029.08, 61.24, -190.42],
        [2024.75, 62.96, -191.96, 2029.54, 60.79, -188.95, 2029.08, 61.24, -190.42],
        [2029.08, 61.24, -190.42, 2029.54, 60.79, -188.95, 2029.23, 61.17, -190.33],
        [2029.23, 61.17, -190.33, 2029.54, 60.79, -188.95, 2029.37, 61.17, -190.55],
        [2029.54, 60.79, -188.95, 2032.78, 60.61, -194.1, 2029.37, 61.17, -190.55],
        [2032.78, 60.61, -194.1, 2031.92, 61.04, -194.61, 2029.37, 61.17, -190.55]
      ]
    }],
    outline: [[2021.67, -209.15], [2016.91, -201.58], [2023.24, -197.6], [2021.66, -195.09], [2029.23, -190.33], [2031.92, -194.61], [2035.91, -192.23], [2041.01, -200.38], [2035.03, -204.14], [2033.5, -201.71]],
    balconies: [
      { on: [[2016.91, -201.58], [2023.24, -197.6]], s0: 1.75, s1: 6.75, floors: [56.92], depth: 1.1, rail: 'carved' },
      { on: [[2016.91, -201.58], [2023.24, -197.6]], s0: 0.5, s1: 6.75, floors: [59.86], depth: 1.1, rail: 'carved' },
      { on: [[2031.92, -194.61], [2035.91, -192.23]], s0: 0.5, s1: 4, floors: [53.98, 56.92, 59.86], depth: 1.1, rail: 'carved' },
      { on: [[2035.91, -192.23], [2039.49, -197.95]], s0: 0.5, s1: 4.5, floors: [56.92], depth: 1.1, rail: 'carved' },
      { on: [[2035.91, -192.23], [2039.49, -197.95]], s0: 0.5, s1: 6, floors: [59.86], depth: 1.1, rail: 'carved' },
      { on: [[2021.66, -195.09], [2029.23, -190.33]], s0: 0.5, s1: 8.25, floors: [53.98, 56.92], depth: 1.1, rail: 'carved' },
      { on: [[2021.66, -195.09], [2029.23, -190.33]], s0: 2.75, s1: 5.75, floors: [59.86], depth: 1.1, rail: 'carved' },
      { on: [[2029.23, -190.33], [2031.92, -194.61]], s0: 0.5, s1: 2.75, floors: [53.98], depth: 1.1, rail: 'carved' },
      { on: [[2029.23, -190.33], [2031.92, -194.61]], s0: 0.5, s1: 4.5, floors: [56.92, 59.86], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[2032.16, -202.56], [2021.67, -209.15]], s: 6.19, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[2036.84, -199.21, 68.08]]
  },
  {
    // A holiday flat's web photographs (searching for In den Büelen 2, 51 and 55 gave the same listing) show a chalet of
    // dark logs over a whitewashed basement on the slope with a carved balcony looking up the Dischma valley; which house
    // of the street it is cannot be told, so it gives the street's style: the house of flats of 1971 at In den Büelen 55
    // (two storeys over a basement) under two dark saddle roofs (batches 21 and 1 of 11/1760/1011); white render, brown
    // shutters, larch on the top storey and timber balconies are guessed.
    id: 'w314878897', name: 'the house of flats at In den Büelen 55',
    exclude: [{ x: 2026.4, z: -266.4, r: 3 }, { x: 2032.2, z: -259.4, r: 3 }],
    floor: 70.45, storey: 2.77, base: 69.4, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 75.99, colour: C.larch },
    parts: [
      { ring: [[2032.19, -267.2], [2025.83, -272.27], [2020.52, -265.61], [2026.88, -260.54]], roof: 0 },
      { ring: [[2030.99, -266.83], [2040.82, -259], [2040.11, -254.94], [2038.19, -252.52], [2026.81, -261.59]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [2032.33, 78.1, -265.77, 2033.59, 78.1, -267.36, 2031.54, 78.71, -266.39],
        [2031.54, 78.71, -266.39, 2033.59, 78.1, -267.36, 2030.99, 79.14, -266.83],
        [2033.59, 78.1, -267.36, 2029.56, 81.24, -270.57, 2030.99, 79.14, -266.83],
        [2029.56, 81.24, -270.57, 2028.94, 81.24, -269.78, 2030.99, 79.14, -266.83],
        [2030.99, 79.14, -266.83, 2028.94, 81.24, -269.78, 2027.11, 80.53, -265.62],
        [2028.94, 81.24, -269.78, 2023.64, 81.24, -263.13, 2027.11, 80.53, -265.62],
        [2027.11, 80.53, -265.62, 2023.64, 81.24, -263.13, 2026.81, 79.14, -261.59],
        [2028.15, 78.1, -260.52, 2027.37, 78.71, -261.15, 2027.04, 78.1, -259.14],
        [2027.37, 78.71, -261.15, 2026.81, 79.14, -261.59, 2027.04, 78.1, -259.14],
        [2027.04, 78.1, -259.14, 2026.81, 79.14, -261.59, 2023.01, 81.24, -262.35],
        [2026.81, 79.14, -261.59, 2023.64, 81.24, -263.13, 2023.01, 81.24, -262.35],
        [2023.01, 81.24, -262.35, 2023.64, 81.24, -263.13, 2019.12, 78.49, -265.45],
        [2019.12, 78.49, -265.45, 2023.64, 81.24, -263.13, 2025.67, 78.49, -273.67],
        [2023.64, 81.24, -263.13, 2028.94, 81.24, -269.78, 2025.67, 78.49, -273.67],
        [2028.94, 81.24, -269.78, 2029.56, 81.24, -270.57, 2025.67, 78.49, -273.67]
      ]
    }, {
      skin: 'roof',
      tris: [
        [2024.87, 80.42, -267.07, 2025.19, 80.53, -267.15, 2025.03, 80.53, -267.28],
        [2025.03, 80.53, -267.28, 2025.19, 80.53, -267.15, 2025.2, 80.42, -267.49],
        [2041.9, 78.72, -259.41, 2040.16, 80.53, -255.22, 2041.05, 80.53, -254.51],
        [2041.05, 80.53, -254.51, 2040.16, 80.53, -255.22, 2038.35, 78.72, -251.12],
        [2022.47, 78.81, -264.06, 2022.33, 78.72, -263.88, 2026.75, 78.81, -260.65],
        [2022.33, 78.72, -263.88, 2038.35, 78.72, -251.12, 2026.75, 78.81, -260.65],
        [2038.35, 78.72, -251.12, 2040.16, 80.53, -255.22, 2026.75, 78.81, -260.65],
        [2026.75, 78.81, -260.65, 2040.16, 80.53, -255.22, 2026.81, 79.13, -261.59],
        [2026.81, 79.13, -261.59, 2040.16, 80.53, -255.22, 2027.11, 80.53, -265.62],
        [2027.11, 80.53, -265.62, 2040.16, 80.53, -255.22, 2030.99, 79.13, -266.83],
        [2030.99, 79.13, -266.83, 2040.16, 80.53, -255.22, 2032.15, 78.72, -267.18],
        [2040.16, 80.53, -255.22, 2041.9, 78.72, -259.41, 2032.15, 78.72, -267.18]
      ]
    }],
    outline: [[2027.36, -261.15], [2038.19, -252.52], [2040.11, -254.94], [2040.82, -259], [2031.54, -266.39], [2032.19, -267.2], [2025.83, -272.27], [2020.52, -265.61], [2026.88, -260.54]],
    balconies: [
      { on: [[2020.52, -265.61], [2026.88, -260.54]], s0: 0.5, s1: 7.5, floors: [73.22, 75.99], depth: 1.3, rail: 'timber' },
      { on: [[2026.81, -261.59], [2038.19, -252.52]], s0: 0.75, s1: 14, floors: [73.22, 75.99], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[2026.81, -261.59], [2038.19, -252.52]], s: 7.28, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[2026.56, -268.25, 82.14]]
  },
  {
    // The family house of 1968 at In den Büelen 53 (two storeys over a basement on the slope) under two dark saddle roofs
    // (batches 15 and 9 of 11/1760/1011). Mapillary has no photograph of it and the web search found none: broken white
    // render, green shutters, larch on the top storey and timber balconies are guessed.
    id: 'w314878904', name: 'the house at In den Büelen 53',
    exclude: [{ x: 2042.6, z: -235.2, r: 3 }, { x: 2039.5, z: -229.3, r: 3 }],
    floor: 62.34, storey: 2.95, base: 61.29, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 74.14, colour: C.larch },
    parts: [
      { ring: [[2046.95, -227.71], [2050.85, -232.77], [2038.14, -242.57], [2034.24, -237.52]], roof: 0 },
      { ring: [[2039.52, -222.72], [2033.06, -227.7], [2039.38, -235.89], [2045.83, -230.91]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [2035.52, 78.69, -240.4, 2036.11, 78.69, -239.94, 2038.01, 77.43, -243.62],
        [2038.01, 77.43, -243.62, 2036.11, 78.69, -239.94, 2051.9, 77.43, -232.9],
        [2036.11, 78.69, -239.94, 2048.82, 78.69, -230.13, 2051.9, 77.43, -232.9],
        [2051.9, 77.43, -232.9, 2048.82, 78.69, -230.13, 2049.41, 78.69, -229.68],
        [2049.41, 78.69, -229.68, 2048.82, 78.69, -230.13, 2047.08, 77.17, -226.66],
        [2044.25, 77.17, -228.85, 2047.08, 77.17, -226.66, 2044.7, 77.47, -229.45],
        [2044.7, 77.47, -229.45, 2047.08, 77.17, -226.66, 2045.83, 78.21, -230.91],
        [2047.08, 77.17, -226.66, 2048.82, 78.69, -230.13, 2045.83, 78.21, -230.91],
        [2045.83, 78.21, -230.91, 2048.82, 78.69, -230.13, 2039.38, 78.21, -235.89],
        [2048.82, 78.69, -230.13, 2036.11, 78.69, -239.94, 2039.38, 78.21, -235.89],
        [2039.38, 78.21, -235.89, 2036.11, 78.69, -239.94, 2038.25, 77.47, -234.43],
        [2037.79, 77.17, -233.83, 2038.25, 77.47, -234.43, 2033.19, 77.17, -237.38],
        [2038.25, 77.47, -234.43, 2036.11, 78.69, -239.94, 2033.19, 77.17, -237.38],
        [2036.11, 78.69, -239.94, 2035.52, 78.69, -240.4, 2033.19, 77.17, -237.38]
      ]
    }, {
      skin: 'roof',
      tris: [
        [2039.24, 73.41, -236.94, 2042.63, 75.36, -233.38, 2043.09, 75.36, -233.98],
        [2043.09, 75.36, -233.98, 2042.63, 75.36, -233.38, 2046.89, 73.41, -231.05],
        [2042.63, 75.36, -233.38, 2036.31, 75.36, -225.19, 2046.89, 73.41, -231.05],
        [2046.89, 73.41, -231.05, 2036.31, 75.36, -225.19, 2039.65, 73.41, -221.67],
        [2039.65, 73.41, -221.67, 2036.31, 75.36, -225.19, 2035.85, 75.36, -224.6],
        [2035.85, 75.36, -224.6, 2036.31, 75.36, -225.19, 2032.01, 73.41, -227.57],
        [2036.31, 75.36, -225.19, 2042.63, 75.36, -233.38, 2032.01, 73.41, -227.57],
        [2042.63, 75.36, -233.38, 2039.24, 73.41, -236.94, 2032.01, 73.41, -227.57]
      ]
    }],
    outline: [[2046.95, -227.71], [2050.85, -232.77], [2038.14, -242.57], [2034.24, -237.52], [2038.25, -234.43], [2033.06, -227.7], [2039.52, -222.72], [2044.7, -229.45]],
    balconies: [
      { on: [[2046.95, -227.71], [2050.85, -232.77]], s0: 0.5, s1: 5.75, floors: [71.19, 74.14], depth: 1.3, rail: 'timber' },
      { on: [[2033.06, -227.7], [2039.52, -222.72]], s0: 1.25, s1: 7.5, floors: [65.29], depth: 1.3, rail: 'timber' },
      { on: [[2033.06, -227.7], [2039.52, -222.72]], s0: 0.5, s1: 7.5, floors: [68.24, 71.19], depth: 1.3, rail: 'timber' },
      { on: [[2039.52, -222.72], [2045.83, -230.91]], s0: 0.5, s1: 4, floors: [65.29], depth: 1.3, rail: 'timber' },
      { on: [[2039.52, -222.72], [2045.83, -230.91]], s0: 0.5, s1: 6.25, floors: [68.24], depth: 1.3, rail: 'timber' },
      { on: [[2039.52, -222.72], [2045.83, -230.91]], s0: 0.5, s1: 8.25, floors: [71.19], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[2050.85, -232.77], [2038.14, -242.57]], s: 8.02, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[2039.83, -235.94, 79.59]]
  },
  {
    // A small house of one storey over a basement at In den Büelen 53a under a dark saddle roof (batch 1 of 11/1760/1010).
    // Mapillary has no photograph of it and the web search found none: white render, brown shutters and dark logs in the
    // gable are guessed.
    id: 'w314878892', name: 'the house at In den Büelen 53a',
    exclude: [{ x: 2059.5, z: -217.8, r: 3 }],
    floor: 63.96, storey: 2.83, base: 62.91, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 69.62, colour: C.logs },
    parts: [
      { ring: [[2065.59, -218.03], [2058.62, -223.85], [2053.38, -217.58], [2060.35, -211.76]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [2055.48, 74.17, -221.26, 2056.05, 74.17, -220.78, 2058.52, 72.55, -224.91],
        [2058.52, 72.55, -224.91, 2056.05, 74.17, -220.78, 2066.65, 72.55, -218.13],
        [2056.05, 74.17, -220.78, 2063.03, 74.17, -214.95, 2066.65, 72.55, -218.13],
        [2066.65, 72.55, -218.13, 2063.03, 74.17, -214.95, 2063.6, 74.17, -214.48],
        [2063.6, 74.17, -214.48, 2063.03, 74.17, -214.95, 2060.45, 72.55, -210.7],
        [2063.03, 74.17, -214.95, 2056.05, 74.17, -220.78, 2060.45, 72.55, -210.7],
        [2060.45, 72.55, -210.7, 2056.05, 74.17, -220.78, 2052.32, 72.55, -217.49],
        [2056.05, 74.17, -220.78, 2055.48, 74.17, -221.26, 2052.32, 72.55, -217.49]
      ]
    }],
    outline: [[2065.59, -218.03], [2058.62, -223.85], [2053.38, -217.58], [2060.35, -211.76]],
    doors: [
      { on: [[2065.59, -218.03], [2058.62, -223.85]], s: 4.54, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[2057.75, -218.2, 75.07]]
  },
  {
    // The house at In den Büelen 57 (two storeys over a basement) under a dark saddle roof (batch 5 of 11/1760/1011).
    // Mapillary has no photograph of it and the web search found none: a whitewashed stone ground floor under dark logs,
    // brown shutters and a carved balcony are guessed.
    id: 'w314878894', name: 'the house at In den Büelen 57',
    exclude: [{ x: 2068, z: -264.5, r: 3 }],
    floor: 74.66, storey: 2.78, base: 73.61, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 80.22, colour: C.logs },
    parts: [
      { ring: [[2063.53, -270.61], [2059.61, -265.69], [2061.12, -264.39], [2059.8, -262.81], [2066.57, -257.18], [2070.3, -257.24], [2076.24, -264.38], [2072.12, -267.81], [2071.59, -267.16], [2066.47, -271.27], [2064.94, -269.42]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [2066.32, 83.36, -257.39, 2059.8, 83.36, -262.81, 2066.31, 83.33, -257.31],
        [2066.77, 85.25, -264.18, 2063.24, 85.25, -259.95, 2066.33, 83.39, -257.52],
        [2067.06, 83.02, -257.19, 2066.57, 83.2, -257.18, 2066.22, 83.01, -256.17],
        [2066.57, 83.2, -257.18, 2066.32, 83.36, -257.39, 2066.22, 83.01, -256.17],
        [2066.22, 83.01, -256.17, 2066.32, 83.36, -257.39, 2062.6, 85.25, -259.18],
        [2066.32, 83.36, -257.39, 2066.33, 83.39, -257.5, 2062.6, 85.25, -259.18],
        [2066.33, 83.39, -257.5, 2066.33, 83.39, -257.52, 2062.6, 85.25, -259.18],
        [2066.33, 83.39, -257.52, 2063.24, 85.25, -259.95, 2062.6, 85.25, -259.18],
        [2061.12, 83.41, -264.39, 2060.44, 83.04, -264.98, 2061.1, 83.41, -264.37],
        [2061.1, 83.41, -264.37, 2060.44, 83.04, -264.98, 2060.8, 83.41, -264.01],
        [2060.8, 83.41, -264.01, 2060.44, 83.04, -264.98, 2059.88, 83.4, -262.9],
        [2060.44, 83.04, -264.98, 2058.47, 83.01, -262.62, 2059.88, 83.4, -262.9],
        [2058.47, 83.01, -262.62, 2062.6, 85.25, -259.18, 2059.88, 83.4, -262.9],
        [2059.88, 83.4, -262.9, 2062.6, 85.25, -259.18, 2061.12, 83.74, -263.15],
        [2062.6, 85.25, -259.18, 2063.24, 85.25, -259.95, 2061.12, 83.74, -263.15],
        [2063.24, 85.25, -259.95, 2066.77, 85.25, -264.18, 2061.12, 83.74, -263.15],
        [2061.12, 83.74, -263.15, 2066.77, 85.25, -264.18, 2062.17, 85.49, -268.9],
        [2062.17, 85.49, -268.9, 2066.77, 85.25, -264.18, 2072.71, 85.49, -260.13],
        [2066.77, 85.25, -264.18, 2066.33, 83.39, -257.52, 2072.71, 85.49, -260.13],
        [2077.65, 83.01, -264.51, 2072.71, 85.49, -260.13, 2073.47, 85.49, -259.49],
        [2073.47, 85.49, -259.49, 2072.71, 85.49, -260.13, 2070.78, 84.04, -256.25],
        [2072.71, 85.49, -260.13, 2066.33, 83.39, -257.52, 2070.78, 84.04, -256.25],
        [2066.33, 83.39, -257.5, 2066.32, 83.36, -257.39, 2070.78, 84.04, -256.25],
        [2066.32, 83.36, -257.39, 2066.31, 83.33, -257.31, 2070.78, 84.04, -256.25],
        [2070.78, 84.04, -256.25, 2066.31, 83.33, -257.31, 2066.22, 83.01, -256.17],
        [2066.31, 83.33, -257.31, 2059.8, 83.36, -262.81, 2066.22, 83.01, -256.17],
        [2066.22, 83.01, -256.17, 2059.8, 83.36, -262.81, 2058.47, 83.01, -262.62],
        [2058.47, 83.01, -262.62, 2059.8, 83.36, -262.81, 2058.39, 83.01, -262.68],
        [2058.39, 83.01, -262.68, 2059.8, 83.36, -262.81, 2059.72, 83.73, -264.27],
        [2059.8, 83.36, -262.81, 2059.88, 83.4, -262.9, 2059.72, 83.73, -264.27],
        [2059.88, 83.4, -262.9, 2061.12, 83.74, -263.15, 2059.72, 83.73, -264.27],
        [2061.12, 83.74, -263.15, 2062.17, 85.49, -268.9, 2059.72, 83.73, -264.27],
        [2059.72, 83.73, -264.27, 2062.17, 85.49, -268.9, 2058.22, 83.73, -265.55],
        [2058.22, 83.73, -265.55, 2062.17, 85.49, -268.9, 2061.4, 85.49, -269.54],
        [2061.4, 85.49, -269.54, 2062.17, 85.49, -268.9, 2063.39, 84.28, -272.04],
        [2063.39, 84.28, -272.04, 2062.17, 85.49, -268.9, 2064.81, 84.28, -270.84],
        [2066.33, 83.38, -272.66, 2064.81, 84.28, -270.84, 2071.44, 83.34, -268.55],
        [2064.81, 84.28, -270.84, 2062.17, 85.49, -268.9, 2071.44, 83.34, -268.55],
        [2062.17, 85.49, -268.9, 2072.71, 85.49, -260.13, 2071.44, 83.34, -268.55],
        [2072.71, 85.49, -260.13, 2077.65, 83.01, -264.51, 2071.44, 83.34, -268.55],
        [2071.44, 83.34, -268.55, 2077.65, 83.01, -264.51, 2071.99, 83.01, -269.21],
        [2066.33, 83.39, -257.52, 2066.33, 83.39, -257.5, 2070.78, 84.04, -256.25]
      ]
    }],
    outline: [[2063.53, -270.61], [2059.61, -265.69], [2061.12, -264.39], [2059.8, -262.81], [2066.57, -257.18], [2070.3, -257.24], [2076.24, -264.38], [2072.12, -267.81], [2071.59, -267.16], [2066.47, -271.27], [2064.94, -269.42]],
    balconies: [
      { on: [[2059.8, -262.81], [2066.57, -257.18]], s0: 4, s1: 8.25, floors: [77.44], depth: 1.1, rail: 'carved' },
      { on: [[2059.8, -262.81], [2066.57, -257.18]], s0: 0.5, s1: 8.25, floors: [80.22], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[2070.3, -257.24], [2076.24, -264.38]], s: 4.64, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[2069.82, -263.7, 86.39]]
  },
  {
    // The double house at In den Büelen 59 (of 1900) and 61 (three storeys on the slope) under one brown saddle roof with
    // a cross gable (batch 19 of 11/1760/1011), which OpenStreetMap draws as two buildings (w1528045588, w314878883).
    // Mapillary has no photograph of it and the web search found none: a whitewashed stone ground floor under dark logs,
    // green shutters and a carved balcony are guessed.
    id: 'w1528045588', name: 'the double house at In den Büelen 59 and 61',
    exclude: [{ x: 2091.3, z: -248.6, r: 3 }],
    floor: 75.96, storey: 3.06, base: 74.91, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w314878883'],
    timber: { from: 82.08, colour: C.logs },
    parts: [
      { ring: [[2094.54, -254.44], [2090.4, -256.67], [2088.91, -254.11], [2087.05, -255.11], [2085.32, -251.88], [2086.65, -251.16], [2084.51, -247.27], [2088.76, -244.98], [2087.86, -243.37], [2093.26, -240.47], [2095.39, -244.45], [2096.51, -243.84], [2098.13, -246.84], [2096.56, -247.69], [2098, -250.39], [2093.71, -252.7]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [2095.16, 88.84, -255.81, 2094.45, 88.84, -254.49, 2096.51, 88.13, -255.09],
        [2096.51, 88.13, -255.09, 2094.45, 88.84, -254.49, 2095.68, 88.09, -253.34],
        [2094.45, 88.84, -254.49, 2088.34, 88.84, -243.11, 2095.68, 88.09, -253.34],
        [2100.02, 85.82, -251.01, 2095.68, 88.09, -253.34, 2098.58, 85.81, -248.3],
        [2095.68, 88.09, -253.34, 2088.34, 88.84, -243.11, 2098.58, 85.81, -248.3],
        [2097.13, 84.99, -241.81, 2100.16, 84.99, -247.46, 2096.01, 85.57, -242.42],
        [2100.16, 84.99, -247.46, 2098.58, 85.81, -248.3, 2096.01, 85.57, -242.42],
        [2098.58, 85.81, -248.3, 2088.34, 88.84, -243.11, 2096.01, 85.57, -242.42],
        [2096.01, 85.57, -242.42, 2088.34, 88.84, -243.11, 2093.88, 85.57, -238.43],
        [2093.88, 85.57, -238.43, 2088.34, 88.84, -243.11, 2087.63, 88.84, -241.79],
        [2087.63, 88.84, -241.79, 2088.34, 88.84, -243.11, 2085.8, 87.81, -242.77],
        [2085.8, 87.81, -242.77, 2088.34, 88.84, -243.11, 2086.71, 87.83, -244.39],
        [2088.34, 88.84, -243.11, 2094.45, 88.84, -254.49, 2086.71, 87.83, -244.39],
        [2082.46, 85.46, -246.67, 2086.71, 87.83, -244.39, 2084.6, 85.48, -250.56],
        [2086.71, 87.83, -244.39, 2094.45, 88.84, -254.49, 2084.6, 85.48, -250.56],
        [2083.29, 84.75, -251.27, 2084.6, 85.48, -250.56, 2086.44, 84.75, -257.14],
        [2086.44, 84.75, -257.14, 2084.6, 85.48, -250.56, 2088.34, 85.81, -256.12],
        [2084.6, 85.48, -250.56, 2094.45, 88.84, -254.49, 2088.34, 85.81, -256.12],
        [2088.34, 85.81, -256.12, 2094.45, 88.84, -254.49, 2089.83, 85.86, -258.67],
        [2094.45, 88.84, -254.49, 2095.16, 88.84, -255.81, 2089.83, 85.86, -258.67]
      ]
    }],
    outline: [[2094.54, -254.44], [2090.4, -256.67], [2088.91, -254.11], [2087.05, -255.11], [2085.32, -251.88], [2086.65, -251.16], [2084.51, -247.27], [2088.76, -244.98], [2087.86, -243.37], [2093.26, -240.47], [2095.39, -244.45], [2096.51, -243.84], [2098.13, -246.84], [2096.56, -247.69], [2098, -250.39], [2093.71, -252.7]],
    balconies: [
      { on: [[2084.51, -247.27], [2088.76, -244.98]], s0: 0.5, s1: 4.25, floors: [79.02, 82.08], depth: 1.1, rail: 'carved' },
      { on: [[2087.86, -243.37], [2093.26, -240.47]], s0: 0.5, s1: 3.75, floors: [79.02], depth: 1.1, rail: 'carved' },
      { on: [[2087.86, -243.37], [2093.26, -240.47]], s0: 0.5, s1: 5.5, floors: [82.08], depth: 1.1, rail: 'carved' },
      { on: [[2087.86, -243.37], [2093.26, -240.47]], s0: 0.5, s1: 3, floors: [85.14], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[2086.65, -251.16], [2084.51, -247.27]], s: 2.22, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[2091.73, -251.33, 89.74]]
  },
  {
    // The house at In den Büelen 63 (two storeys over a basement), the west half of a pair, under a brown saddle roof
    // (batch 0 of 11/1761/1011). Mapillary has no photograph of it and the web search found none: cream render, brown
    // shutters, dark logs on the top storey and timber balconies are guessed.
    id: 'w1528045587', name: 'the house at In den Büelen 63',
    exclude: [{ x: 2110.9, z: -234.9, r: 3 }],
    floor: 77.66, storey: 3.01, base: 76.61, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 83.68, colour: C.logs },
    parts: [
      { ring: [[2113.11, -230.24], [2117.29, -232.8], [2112.48, -240.65], [2104.58, -235.81], [2107.34, -231.39], [2106.6, -230.94], [2108.28, -228.2]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [2112.81, 87.4, -242.03, 2108.89, 89.97, -238.45, 2118.66, 87.4, -232.47],
        [2108.89, 89.97, -238.45, 2113.7, 89.97, -230.6, 2118.66, 87.4, -232.47],
        [2118.66, 87.4, -232.47, 2113.7, 89.97, -230.6, 2114.22, 89.97, -229.75],
        [2114.22, 89.97, -229.75, 2113.7, 89.97, -230.6, 2113.63, 89.63, -229.39],
        [2113.63, 89.63, -229.39, 2113.7, 89.97, -230.6, 2113.11, 89.63, -230.24],
        [2113.11, 89.63, -230.24, 2113.7, 89.97, -230.6, 2112.7, 89.63, -230.91],
        [2113.7, 89.97, -230.6, 2108.89, 89.97, -238.45, 2112.7, 89.63, -230.91],
        [2105.23, 86.55, -231.26, 2107.43, 86.55, -227.68, 2105.96, 86.98, -231.71],
        [2107.43, 86.55, -227.68, 2108.28, 87.05, -228.2, 2105.96, 86.98, -231.71],
        [2108.28, 87.05, -228.2, 2112.7, 89.63, -230.91, 2105.96, 86.98, -231.71],
        [2112.7, 89.63, -230.91, 2108.89, 89.97, -238.45, 2105.96, 86.98, -231.71],
        [2105.96, 86.98, -231.71, 2108.89, 89.97, -238.45, 2103.2, 86.96, -236.14],
        [2103.2, 86.96, -236.14, 2108.89, 89.97, -238.45, 2108.36, 89.97, -239.3],
        [2108.89, 89.97, -238.45, 2112.81, 87.4, -242.03, 2108.36, 89.97, -239.3]
      ]
    }],
    outline: [[2113.11, -230.24], [2117.29, -232.8], [2112.48, -240.65], [2104.58, -235.81], [2107.34, -231.39], [2106.6, -230.94], [2108.28, -228.2]],
    balconies: [
      { on: [[2108.28, -228.2], [2113.11, -230.24]], s0: 0.5, s1: 4.5, floors: [80.67, 83.68], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[2104.58, -235.81], [2107.34, -231.39]], s: 2.61, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[2112.94, -233.56, 90.87]]
  },
  {
    // The house at In den Büelen 65 (two storeys over a basement), the east half of the pair, under a brown saddle roof
    // (batch 1 of 11/1761/1011). Mapillary has no photograph of it and the web search found none: cream render, green
    // shutters, dark logs on the top storey and timber balconies are guessed.
    id: 'w314878895', name: 'the house at In den Büelen 65',
    exclude: [{ x: 2114.1, z: -225.9, r: 3 }],
    floor: 77.64, storey: 3.09, base: 76.59, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 83.82, colour: C.logs },
    parts: [
      { ring: [[2112.7, -230.91], [2107.34, -227.62], [2109.28, -224.45], [2110.1, -224.95], [2112.96, -220.36], [2120.75, -225.14], [2116.39, -232.25]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [2117.43, 89.91, -221.93, 2116.9, 89.91, -222.78, 2112.63, 87.26, -218.99],
        [2112.63, 87.26, -218.99, 2116.9, 89.91, -222.78, 2109.77, 87.24, -223.58],
        [2116.9, 89.91, -222.78, 2112.13, 89.91, -230.56, 2109.77, 87.24, -223.58],
        [2108.95, 86.79, -223.08, 2109.77, 87.24, -223.58, 2105.96, 86.79, -227.95],
        [2109.77, 87.24, -223.58, 2112.13, 89.91, -230.56, 2105.96, 86.79, -227.95],
        [2105.96, 86.79, -227.95, 2112.13, 89.91, -230.56, 2111.61, 89.91, -231.41],
        [2112.18, 89.6, -231.76, 2111.61, 89.91, -231.41, 2112.7, 89.6, -230.91],
        [2111.61, 89.91, -231.41, 2112.13, 89.91, -230.56, 2112.7, 89.6, -230.91],
        [2112.7, 89.6, -230.91, 2112.13, 89.91, -230.56, 2113.11, 89.6, -230.24],
        [2112.13, 89.91, -230.56, 2116.9, 89.91, -222.78, 2113.11, 89.6, -230.24],
        [2113.11, 89.6, -230.24, 2116.9, 89.91, -222.78, 2116.39, 87.84, -232.25],
        [2117.24, 87.38, -232.77, 2116.39, 87.84, -232.25, 2122.12, 87.38, -224.81],
        [2116.39, 87.84, -232.25, 2116.9, 89.91, -222.78, 2122.12, 87.38, -224.81],
        [2116.9, 89.91, -222.78, 2117.43, 89.91, -221.93, 2122.12, 87.38, -224.81]
      ]
    }],
    outline: [[2112.7, -230.91], [2107.34, -227.62], [2109.28, -224.45], [2110.1, -224.95], [2112.96, -220.36], [2120.75, -225.14], [2116.39, -232.25]],
    balconies: [
      { on: [[2112.96, -220.36], [2120.75, -225.14]], s0: 0.5, s1: 7.25, floors: [80.73], depth: 1.3, rail: 'timber' },
      { on: [[2112.96, -220.36], [2120.75, -225.14]], s0: 0.5, s1: 8.5, floors: [83.82], depth: 1.3, rail: 'timber' },
      { on: [[2112.96, -220.36], [2120.75, -225.14]], s0: 3.5, s1: 5.75, floors: [86.91], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[2110.1, -224.95], [2112.96, -220.36]], s: 2.7, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[2116.16, -225.72, 90.81]]
  },
  {
    // A barn of 1920 at Dischmaweg 4.1 under a dark saddle roof with a lean-to on its north (batches 5 and 3 of
    // 11/1761/1008). Mapillary has no photograph of it and the web search found none: dark boards over a rubble foot and a
    // hay door are guessed (the aerial view shows its roof open to the rafters).
    id: 'w314876866', name: 'the barn at Dischmaweg 4.1',
    exclude: [{ x: 2139.8, z: 52, r: 3 }, { x: 2143.3, z: 46.3, r: 3 }],
    floor: 36.78, storey: 3.05, base: 35.73, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 39.83, colour: C.barn },
    winUpTo: 39.83,
    parts: [
      { ring: [[2146.15, 48.54], [2139.81, 59.25], [2133.4, 55.45], [2139.74, 44.75]], roof: 0 },
      { ring: [[2139.74, 44.75], [2141.05, 42.28], [2147.83, 46.07], [2146.15, 48.54]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [2136.4, 47.43, 57.81, 2136.65, 47.43, 57.38, 2132.72, 46.3, 55.63],
        [2136.65, 47.43, 57.38, 2142.99, 47.43, 46.67, 2132.72, 46.3, 55.63],
        [2132.72, 46.3, 55.63, 2142.99, 47.43, 46.67, 2139.57, 46.3, 44.07],
        [2139.57, 46.3, 44.07, 2142.99, 47.43, 46.67, 2143.25, 47.43, 46.24],
        [2143.25, 47.43, 46.24, 2142.99, 47.43, 46.67, 2146.83, 46.14, 48.37],
        [2146.83, 46.14, 48.37, 2142.99, 47.43, 46.67, 2139.99, 46.14, 59.93],
        [2142.99, 47.43, 46.67, 2136.65, 47.43, 57.38, 2139.99, 46.14, 59.93],
        [2136.65, 47.43, 57.38, 2136.4, 47.43, 57.81, 2139.99, 46.14, 59.93]
      ]
    }, {
      skin: 'roof',
      tris: [
        [2145.2, 43.8, 50.15, 2145.47, 43.8, 50.3, 2146.15, 43.68, 48.54],
        [2138.7, 43.8, 46.52, 2139.74, 43.67, 44.75, 2138.68, 43.8, 46.51],
        [2138.68, 43.8, 46.51, 2139.74, 43.67, 44.75, 2141.05, 43.49, 42.28],
        [2139.74, 43.67, 44.75, 2140.12, 43.67, 44.97, 2141.05, 43.49, 42.28],
        [2141.05, 43.49, 42.28, 2140.12, 43.67, 44.97, 2147.83, 43.49, 46.07],
        [2140.12, 43.67, 44.97, 2145.95, 43.68, 48.43, 2147.83, 43.49, 46.07],
        [2145.95, 43.68, 48.43, 2146.15, 43.68, 48.54, 2147.83, 43.49, 46.07],
        [2146.15, 43.68, 48.54, 2145.47, 43.8, 50.3, 2147.83, 43.49, 46.07]
      ]
    }],
    outline: [[2139.74, 44.75], [2133.4, 55.45], [2139.81, 59.25], [2146.15, 48.54], [2147.83, 46.07], [2141.05, 42.28]],
    doors: [
      { on: [[2147.83, 46.07], [2141.05, 42.28]], s: 3.88, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[2139.81, 59.25], [2146.15, 48.54]], s: 6.22, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The houses of flats of 1990 at In den Büelen 67 and 69 (three storeys) under one brown saddle roof (batch 0 of
    // 11/1761/1010), which OpenStreetMap draws as two buildings (w314878902, w1528045586), and the garage dug into the
    // slope east of them under a paved terrace with a railing (batch 1, top 87.2). The web search showed other chalets:
    // white render, brown shutters, larch on the top storey, timber balconies and three garage doors to the south are
    // guessed.
    id: 'w314878902', name: 'the double house of flats at In den Büelen 67 and 69',
    exclude: [{ x: 2158.6, z: -200, r: 3 }, { x: 2145.1, z: -208.5, r: 3 }],
    floor: 80.25, storey: 3.3, base: 79.2, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1528045586'],
    timber: { from: 83.55, colour: C.larch },
    parts: [
      { ring: [[2146.2, -200.09], [2146.49, -201.9], [2151.73, -201.13], [2155.19, -207.45], [2155.11, -208.1], [2170.7, -205.66], [2169.95, -200.91], [2164.29, -191.91], [2158.69, -192.79], [2158.54, -191.86], [2151.92, -192.9], [2152.88, -199.04]], top: 87.22, railing: [0.13, 0.068, 0.036] },
      { ring: [[2144.51, -202.19], [2144.78, -204.11], [2135.28, -205.57], [2136.76, -215.64], [2148.03, -213.99], [2147.75, -212.07], [2154.73, -210.99], [2155.19, -207.45], [2151.73, -201.13]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [2134.15, 91.67, -204.73, 2135.97, 93.68, -210.24, 2134.98, 93.68, -210.39],
        [2134.98, 93.68, -210.39, 2135.97, 93.68, -210.24, 2135.91, 91.43, -216.77],
        [2149.16, 91.43, -214.84, 2135.91, 91.43, -216.77, 2148.88, 92.11, -212.91],
        [2135.91, 91.43, -216.77, 2135.97, 93.68, -210.24, 2148.88, 92.11, -212.91],
        [2135.97, 93.68, -210.24, 2155.18, 93.68, -207.43, 2148.88, 92.11, -212.91],
        [2148.88, 92.11, -212.91, 2155.18, 93.68, -207.43, 2155.62, 92.13, -211.86],
        [2155.62, 92.13, -211.86, 2155.18, 93.68, -207.43, 2156.24, 93.68, -207.28],
        [2156.24, 93.68, -207.28, 2155.18, 93.68, -207.43, 2152.27, 90.96, -200.04],
        [2143.37, 90.96, -201.35, 2152.27, 90.96, -200.04, 2143.65, 91.64, -203.27],
        [2152.27, 90.96, -200.04, 2155.18, 93.68, -207.43, 2143.65, 91.64, -203.27],
        [2155.18, 93.68, -207.43, 2135.97, 93.68, -210.24, 2143.65, 91.64, -203.27],
        [2135.97, 93.68, -210.24, 2134.15, 91.67, -204.73, 2143.65, 91.64, -203.27]
      ]
    }],
    outline: [[2152.88, -199.04], [2151.92, -192.9], [2158.54, -191.86], [2158.69, -192.79], [2164.29, -191.91], [2169.95, -200.91], [2170.7, -205.66], [2155.11, -208.1], [2154.73, -210.99], [2147.75, -212.07], [2148.03, -213.99], [2136.76, -215.64], [2135.28, -205.57], [2144.78, -204.11], [2144.51, -202.19], [2146.49, -201.9], [2146.2, -200.09]],
    balconies: [
      { on: [[2135.28, -205.57], [2144.78, -204.11]], s0: 0.5, s1: 9, floors: [83.55, 86.85], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[2146.2, -200.09], [2152.88, -199.04]], s: 3.38, w: 1.1, colour: [0.22, 0.11, 0.05] },
      { on: [[2164.29, -191.91], [2169.95, -200.91]], s: 1.77, w: 2.5, colour: [0.2, 0.1, 0.05], garage: true },
      { on: [[2164.29, -191.91], [2169.95, -200.91]], s: 5.32, w: 2.5, colour: [0.2, 0.1, 0.05], garage: true },
      { on: [[2164.29, -191.91], [2169.95, -200.91]], s: 8.86, w: 2.5, colour: [0.2, 0.1, 0.05], garage: true }
    ],
    chimneys: [[2142.29, -208.41, 94.58]]
  },
  {
    // The house at Dischmastrasse 67 (two storeys) under a dark saddle roof with a lower one on its east (batches 3 and 2
    // of 11/1761/1010). Mapillary has no photograph of it and the web search found none: a whitewashed stone ground floor
    // under dark logs, brown shutters and a carved balcony are guessed.
    id: 'w314876912', name: 'the house at Dischmastrasse 67',
    exclude: [{ x: 2185.7, z: -134.2, r: 3 }, { x: 2190.5, z: -133.1, r: 3 }],
    floor: 56.79, storey: 2.65, base: 55.74, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 62.09, colour: C.logs },
    parts: [
      { ring: [[2190.97, -135.32], [2187.12, -139.4], [2180.33, -132.99], [2184.22, -128.86]], roof: 0 },
      { ring: [[2189.78, -136.58], [2193.17, -132.99], [2189.38, -129.42], [2187.16, -131.77]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [2191.53, 64.3, -134.72, 2192.08, 64.3, -135.23, 2190.97, 64.78, -135.32],
        [2192.08, 64.3, -135.23, 2189.54, 66.43, -137.93, 2190.97, 64.78, -135.32],
        [2189.54, 66.43, -137.93, 2188.99, 66.43, -137.42, 2190.97, 64.78, -135.32],
        [2190.97, 64.78, -135.32, 2188.99, 66.43, -137.42, 2188.24, 65.77, -135.12],
        [2188.24, 65.77, -135.12, 2188.99, 66.43, -137.42, 2187.43, 65.77, -134.36],
        [2188.99, 66.43, -137.42, 2182.2, 66.43, -131.01, 2187.43, 65.77, -134.36],
        [2187.43, 65.77, -134.36, 2182.2, 66.43, -131.01, 2187.16, 64.79, -131.77],
        [2187.74, 64.3, -131.15, 2187.23, 64.73, -131.7, 2184.19, 64.3, -127.8],
        [2187.23, 64.73, -131.7, 2187.16, 64.79, -131.77, 2184.19, 64.3, -127.8],
        [2187.16, 64.79, -131.77, 2182.2, 66.43, -131.01, 2184.19, 64.3, -127.8],
        [2184.19, 64.3, -127.8, 2182.2, 66.43, -131.01, 2181.65, 66.43, -130.5],
        [2181.65, 66.43, -130.5, 2182.2, 66.43, -131.01, 2179.27, 64.22, -133.02],
        [2182.2, 66.43, -131.01, 2188.99, 66.43, -137.42, 2179.27, 64.22, -133.02],
        [2179.27, 64.22, -133.02, 2188.99, 66.43, -137.42, 2187.15, 64.22, -140.46],
        [2188.99, 66.43, -137.42, 2189.54, 66.43, -137.93, 2187.15, 64.22, -140.46]
      ]
    }, {
      skin: 'roof',
      tris: [
        [2188.88, 66.61, -129.95, 2191.21, 67.71, -131.14, 2187.55, 67.54, -134.47],
        [2187.55, 67.54, -134.47, 2191.21, 67.71, -131.14, 2187.82, 67.71, -134.73],
        [2187.82, 67.71, -134.73, 2191.21, 67.71, -131.14, 2188.12, 67.54, -135.01],
        [2188.12, 67.54, -135.01, 2191.21, 67.71, -131.14, 2192.72, 66.6, -133.46],
        [2194.23, 66.29, -132.95, 2192.72, 66.6, -133.46, 2191.72, 67.71, -130.6],
        [2192.72, 66.6, -133.46, 2191.21, 67.71, -131.14, 2191.72, 67.71, -130.6],
        [2191.21, 67.71, -131.14, 2188.88, 66.61, -129.95, 2191.72, 67.71, -130.6],
        [2191.72, 67.71, -130.6, 2188.88, 66.61, -129.95, 2189.35, 66.29, -128.36],
        [2189.35, 66.29, -128.36, 2188.88, 66.61, -129.95, 2186.68, 66.09, -131.18],
        [2186.68, 66.09, -131.18, 2188.88, 66.61, -129.95, 2187.14, 66.42, -131.61],
        [2187.14, 66.42, -131.61, 2188.88, 66.61, -129.95, 2187.16, 66.48, -131.77],
        [2188.88, 66.61, -129.95, 2187.55, 67.54, -134.47, 2187.16, 66.48, -131.77],
        [2187.16, 66.48, -131.77, 2187.55, 67.54, -134.47, 2187.43, 67.46, -134.36],
        [2187.43, 67.46, -134.36, 2187.55, 67.54, -134.47, 2187.47, 67.6, -134.73],
        [2187.55, 67.54, -134.47, 2187.82, 67.71, -134.73, 2187.47, 67.6, -134.73],
        [2187.47, 67.6, -134.73, 2187.82, 67.71, -134.73, 2187.53, 67.71, -135.05],
        [2187.53, 67.71, -135.05, 2187.82, 67.71, -134.73, 2187.86, 67.6, -135.09],
        [2187.82, 67.71, -134.73, 2188.12, 67.54, -135.01, 2187.86, 67.6, -135.09],
        [2187.86, 67.6, -135.09, 2188.12, 67.54, -135.01, 2188.24, 67.46, -135.12],
        [2188.24, 67.46, -135.12, 2188.12, 67.54, -135.01, 2190.97, 66.47, -135.32],
        [2188.12, 67.54, -135.01, 2192.72, 66.6, -133.46, 2190.97, 66.47, -135.32],
        [2192.72, 66.6, -133.46, 2194.23, 66.29, -132.95, 2190.97, 66.47, -135.32],
        [2194.23, 66.29, -132.95, 2189.81, 65.96, -137.64, 2190.97, 66.47, -135.32],
        [2190.97, 66.47, -135.32, 2189.81, 65.96, -137.64, 2189.78, 66.37, -136.58],
        [2189.78, 66.37, -136.58, 2189.81, 65.96, -137.64, 2189.27, 66.34, -137.12]
      ]
    }],
    steps: [
      [2188.24, 67.46, -135.12, 2187.43, 67.46, -134.36, 2188.12, 67.54, -135.01],
      [2187.43, 67.46, -134.36, 2187.55, 67.54, -134.47, 2188.12, 67.54, -135.01],
      [2187.55, 67.54, -134.47, 2187.82, 67.71, -134.73, 2188.12, 67.54, -135.01]
    ],
    outline: [[2187.12, -139.4], [2180.33, -132.99], [2184.22, -128.86], [2187.21, -131.72], [2189.38, -129.42], [2193.17, -132.99]],
    balconies: [
      { on: [[2180.33, -132.99], [2184.22, -128.86]], s0: 0.5, s1: 5, floors: [59.44, 62.09], depth: 1.1, rail: 'carved' },
      { on: [[2189.38, -129.42], [2193.17, -132.99]], s0: 0.5, s1: 4.5, floors: [62.09], depth: 1.1, rail: 'carved' },
      { on: [[2189.38, -129.42], [2193.17, -132.99]], s0: 1.5, s1: 3.5, floors: [64.74], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[2180.33, -132.99], [2184.22, -128.86]], s: 2.84, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[2190.91, -132.77, 68.61]]
  },
  {
    // A farmhouse without an address in the register (three storeys on the slope) under two brown saddle roofs (batches 6
    // and 3 of 11/1761/1009) with a flat-roofed annex on its north-west (batch 0). Mapillary has no photograph of it (no
    // web search for an unnamed building): a whitewashed stone ground floor under dark logs, green shutters, a carved
    // balcony and two garage doors in the annex are guessed.
    id: 'w314876907', name: 'the farmhouse west of the Dischmastrasse 69 (w314876907)',
    exclude: [{ x: 2237, z: -42.8, r: 3 }, { x: 2226.7, z: -46.1, r: 3 }, { x: 2229.2, z: -37.2, r: 3 }],
    floor: 40.01, storey: 3.11, base: 38.96, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 49.34, colour: C.logs },
    parts: [
      { ring: [[2238.56, -33.36], [2246.18, -45.19], [2235.29, -52.21], [2227.67, -40.38]], roof: 0 },
      { ring: [[2223.95, -42.64], [2220.65, -44.77], [2226.36, -53.64], [2233.32, -49.15]], roof: 1 },
      { ring: [[2222.02, -39.67], [2223.95, -42.64], [2230.33, -38.53], [2230.39, -38.62], [2236.43, -34.74], [2234.4, -31.62]], top: 44.62 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [2242, 56.1, -37.31, 2241.37, 56.1, -37.71, 2238.79, 53.67, -32.32],
        [2238.79, 53.67, -32.32, 2241.37, 56.1, -37.71, 2226.63, 53.67, -40.16],
        [2241.37, 56.1, -37.71, 2230.47, 56.1, -44.73, 2226.63, 53.67, -40.16],
        [2226.63, 53.67, -40.16, 2230.47, 56.1, -44.73, 2229.84, 56.1, -45.14],
        [2229.84, 56.1, -45.14, 2230.47, 56.1, -44.73, 2235.07, 52.55, -53.25],
        [2235.07, 52.55, -53.25, 2230.47, 56.1, -44.73, 2247.22, 52.55, -45.41],
        [2230.47, 56.1, -44.73, 2241.37, 56.1, -37.71, 2247.22, 52.55, -45.41],
        [2241.37, 56.1, -37.71, 2242, 56.1, -37.31, 2247.22, 52.55, -45.41]
      ]
    }, {
      skin: 'brown',
      tris: [
        [2227.96, 54.78, -48.17, 2227.12, 55.29, -46.87, 2233.9, 54.78, -44.34],
        [2233.9, 54.78, -44.34, 2227.12, 55.29, -46.87, 2232.97, 55.35, -42.9],
        [2232.09, 54.78, -41.52, 2232.97, 55.35, -42.9, 2226.15, 54.78, -45.36],
        [2226.15, 54.78, -45.36, 2232.97, 55.35, -42.9, 2227.03, 55.35, -46.73],
        [2232.97, 55.35, -42.9, 2227.12, 55.29, -46.87, 2227.03, 55.35, -46.73],
        [2222.87, 53.73, -49.6, 2223.5, 53.73, -49.2, 2226.14, 51.58, -54.67],
        [2231.3, 53.18, -46.02, 2233.32, 51.85, -49.15, 2227.96, 53.18, -48.17],
        [2233.32, 51.85, -49.15, 2233.73, 51.58, -49.78, 2227.96, 53.18, -48.17],
        [2233.73, 51.58, -49.78, 2226.14, 51.58, -54.67, 2227.96, 53.18, -48.17],
        [2226.14, 51.58, -54.67, 2223.5, 53.73, -49.2, 2227.96, 53.18, -48.17],
        [2227.96, 53.18, -48.17, 2223.5, 53.73, -49.2, 2227.12, 53.73, -46.87],
        [2227.12, 53.73, -46.87, 2223.5, 53.73, -49.2, 2227.03, 53.67, -46.73],
        [2227.03, 53.67, -46.73, 2223.5, 53.73, -49.2, 2226.15, 53.13, -45.36],
        [2229.49, 53.13, -43.2, 2226.15, 53.13, -45.36, 2227.67, 52.02, -40.38],
        [2231.02, 52.02, -38.22, 2230.39, 52.02, -38.63, 2230.55, 51.73, -37.49],
        [2230.39, 52.02, -38.63, 2227.67, 52.02, -40.38, 2230.55, 51.73, -37.49],
        [2230.55, 51.73, -37.49, 2227.67, 52.02, -40.38, 2219.61, 51.73, -44.55],
        [2227.67, 52.02, -40.38, 2226.15, 53.13, -45.36, 2219.61, 51.73, -44.55],
        [2226.15, 53.13, -45.36, 2223.5, 53.73, -49.2, 2219.61, 51.73, -44.55],
        [2223.5, 53.73, -49.2, 2222.87, 53.73, -49.6, 2219.61, 51.73, -44.55]
      ]
    }],
    steps: [
      [2230.39, 52.02, -38.63, 2230.33, 51.98, -38.53, 2230.39, 46.06, -38.63],
      [2230.39, 46.06, -38.63, 2230.33, 51.98, -38.53, 2230.33, 46.06, -38.53],
      [2230.33, 46.06, -38.53, 2230.33, 51.98, -38.53, 2223.95, 46.06, -42.64],
      [2230.33, 51.98, -38.53, 2220.65, 51.98, -44.77, 2223.95, 46.06, -42.64],
      [2227.96, 53.18, -48.17, 2227.96, 54.78, -48.17, 2231.3, 53.18, -46.02],
      [2227.96, 54.78, -48.17, 2233.9, 54.78, -44.34, 2231.3, 53.18, -46.02],
      [2231.3, 53.18, -46.02, 2233.9, 54.78, -44.34, 2233.9, 53.18, -44.34],
      [2233.9, 53.18, -44.34, 2233.9, 54.78, -44.34, 2233.06, 53.73, -43.03],
      [2233.9, 54.78, -44.34, 2232.97, 55.35, -42.9, 2233.06, 53.73, -43.03],
      [2232.97, 55.35, -42.9, 2232.09, 54.78, -41.52, 2233.06, 53.73, -43.03],
      [2233.06, 53.73, -43.03, 2232.09, 54.78, -41.52, 2232.09, 53.13, -41.52],
      [2232.09, 53.13, -41.52, 2232.09, 54.78, -41.52, 2229.49, 53.13, -43.2],
      [2232.09, 54.78, -41.52, 2226.15, 54.78, -45.35, 2229.49, 53.13, -43.2],
      [2229.49, 53.13, -43.2, 2226.15, 54.78, -45.35, 2226.15, 53.13, -45.35],
      [2226.15, 53.13, -45.35, 2226.15, 54.78, -45.35, 2227.03, 53.67, -46.73],
      [2226.15, 54.78, -45.35, 2227.03, 55.35, -46.73, 2227.03, 53.67, -46.73],
      [2227.03, 53.67, -46.73, 2227.03, 55.35, -46.73, 2227.12, 53.73, -46.87],
      [2227.03, 55.35, -46.73, 2227.12, 55.29, -46.87, 2227.12, 53.73, -46.87],
      [2227.12, 55.29, -46.87, 2227.96, 54.78, -48.17, 2227.12, 53.73, -46.87],
      [2227.96, 54.78, -48.17, 2227.96, 53.18, -48.17, 2227.12, 53.73, -46.87]
    ],
    outline: [[2238.56, -33.36], [2246.18, -45.19], [2235.29, -52.21], [2233.32, -49.15], [2226.36, -53.64], [2220.65, -44.77], [2223.95, -42.64], [2233.32, -49.15], [2227.67, -40.38], [2230.39, -38.62], [2230.33, -38.53], [2223.95, -42.64], [2222.02, -39.67], [2234.4, -31.62], [2236.43, -34.74]],
    balconies: [
      { on: [[2238.56, -33.36], [2246.18, -45.19]], s0: 0.5, s1: 13, floors: [46.23], depth: 1.1, rail: 'carved' },
      { on: [[2238.56, -33.36], [2246.18, -45.19]], s0: 0.5, s1: 13.5, floors: [49.34], depth: 1.1, rail: 'carved' },
      { on: [[2238.56, -33.36], [2246.18, -45.19]], s0: 2.5, s1: 8.25, floors: [52.45], depth: 1.1, rail: 'carved' },
      { on: [[2223.95, -42.64], [2233.32, -49.15]], s0: 0.5, s1: 10.25, floors: [46.23, 49.34], depth: 1.1, rail: 'carved' },
      { on: [[2223.95, -42.64], [2233.32, -49.15]], s0: 4.25, s1: 6.75, floors: [52.45], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[2238.56, -33.36], [2246.18, -45.19]], s: 7.04, w: 1.1, colour: [0.22, 0.11, 0.05] },
      { on: [[2222.02, -39.67], [2234.4, -31.62]], s: 3.69, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true },
      { on: [[2222.02, -39.67], [2234.4, -31.62]], s: 11.08, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true }
    ],
    chimneys: [[2231.38, -45, 56.25]]
  },
  {
    // A barn of 1900 at Dischmaweg 5.1 under a red saddle roof (batches 4 and 1 of 11/1761/1008) (the survey's slab at the
    // ground south-west of it, batches 0 and 2, is taken out with it). Mapillary has no photograph of it and the web
    // search found none: dark boards over a rubble foot and a hay door are guessed; the roof is red as in the aerial view.
    id: 'w314876861', name: 'the barn at Dischmaweg 5.1',
    exclude: [{ x: 2238, z: 71.2, r: 3 }, { x: 2234.2, z: 76.3, r: 3 }, { x: 2229.8, z: 83.4, r: 3 }],
    floor: 32.36, storey: 2.65, base: 31.31, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 35.01, colour: C.barn },
    winUpTo: 35.01,
    parts: [
      { ring: [[2243.55, 70.11], [2238.97, 76.87], [2232.42, 72.42], [2237.01, 65.67]], roof: 0 },
      { ring: [[2232.42, 72.42], [2229.44, 76.8], [2235.46, 80.89], [2238.43, 76.51]], roof: 1 }
    ],
    roofs: [{
      skin: 'tiles',
      tris: [
        [2236.81, 40.03, 64.62, 2240.34, 42.06, 67.93, 2240.77, 42.06, 67.31],
        [2240.77, 42.06, 67.31, 2240.34, 42.06, 67.93, 2244.6, 40.03, 69.91],
        [2244.6, 40.03, 69.91, 2240.34, 42.06, 67.93, 2239.16, 40.03, 77.91],
        [2240.34, 42.06, 67.93, 2235.75, 42.06, 74.69, 2239.16, 40.03, 77.91],
        [2239.16, 40.03, 77.91, 2235.75, 42.06, 74.69, 2235.33, 42.06, 75.31],
        [2235.33, 42.06, 75.31, 2235.75, 42.06, 74.69, 2231.38, 40.03, 72.62],
        [2231.38, 40.03, 72.62, 2235.75, 42.06, 74.69, 2232.69, 40.03, 70.68],
        [2235.75, 42.06, 74.69, 2240.34, 42.06, 67.93, 2232.69, 40.03, 70.68],
        [2240.34, 42.06, 67.93, 2236.81, 40.03, 64.62, 2232.69, 40.03, 70.68]
      ]
    }, {
      skin: 'tiles',
      tris: [
        [2228.4, 41.72, 77, 2232.76, 43.52, 79.06, 2231.38, 41.72, 72.62],
        [2233.31, 42.01, 71.11, 2232.69, 41.72, 70.68, 2232.42, 42.01, 72.42],
        [2232.69, 41.72, 70.68, 2231.38, 41.72, 72.62, 2232.42, 42.01, 72.42],
        [2231.38, 41.72, 72.62, 2232.76, 43.52, 79.06, 2232.42, 42.01, 72.42],
        [2232.42, 42.01, 72.42, 2232.76, 43.52, 79.06, 2235.74, 43.52, 74.68],
        [2235.74, 43.52, 74.68, 2232.76, 43.52, 79.06, 2238.43, 41.99, 76.51],
        [2239.86, 41.69, 75.55, 2238.97, 41.69, 76.87, 2239.95, 41.64, 75.61],
        [2239.95, 41.64, 75.61, 2238.97, 41.69, 76.87, 2235.66, 41.64, 81.93],
        [2238.97, 41.69, 76.87, 2238.43, 41.99, 76.51, 2235.66, 41.64, 81.93],
        [2238.43, 41.99, 76.51, 2232.76, 43.52, 79.06, 2235.66, 41.64, 81.93],
        [2235.66, 41.64, 81.93, 2232.76, 43.52, 79.06, 2232.34, 43.52, 79.68],
        [2232.76, 43.52, 79.06, 2228.4, 41.72, 77, 2232.34, 43.52, 79.68]
      ]
    }],
    outline: [[2237.01, 65.67], [2229.44, 76.8], [2235.46, 80.89], [2238.43, 76.51], [2238.97, 76.87], [2243.55, 70.11]],
    doors: [
      { on: [[2229.44, 76.8], [2235.46, 80.89]], s: 3.64, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[2238.97, 76.87], [2243.55, 70.11]], s: 4.08, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The holiday house of 1900 at Dischmastrasse 69 (two storeys) under a dark saddle roof (batch 5 of 11/1761/1009). The
    // web search showed other Walser houses of Davos only: a whitewashed stone ground floor under dark logs, green
    // shutters and a carved balcony are guessed.
    id: 'w314876864', name: 'the holiday house at Dischmastrasse 69',
    exclude: [{ x: 2255.3, z: -90.6, r: 3 }],
    floor: 66.34, storey: 2.65, base: 65.29, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 71.64, colour: C.logs },
    parts: [
      { ring: [[2257.26, -86.12], [2260.13, -90.92], [2253.23, -95.04], [2250.36, -90.24]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [2257.11, 76.12, -93.88, 2256.59, 76.12, -93.03, 2261.5, 73.82, -91.27],
        [2256.59, 76.12, -93.03, 2253.73, 76.12, -88.23, 2261.5, 73.82, -91.27],
        [2261.5, 73.82, -91.27, 2253.73, 76.12, -88.23, 2257.61, 73.82, -84.75],
        [2257.61, 73.82, -84.75, 2253.73, 76.12, -88.23, 2253.22, 76.12, -87.37],
        [2253.22, 76.12, -87.37, 2253.73, 76.12, -88.23, 2248.99, 73.69, -89.9],
        [2248.99, 73.69, -89.9, 2253.73, 76.12, -88.23, 2252.88, 73.69, -96.41],
        [2253.73, 76.12, -88.23, 2256.59, 76.12, -93.03, 2252.88, 73.69, -96.41],
        [2256.59, 76.12, -93.03, 2257.11, 76.12, -93.88, 2252.88, 73.69, -96.41]
      ]
    }],
    outline: [[2257.26, -86.12], [2260.13, -90.92], [2253.23, -95.04], [2250.36, -90.24]],
    balconies: [
      { on: [[2257.26, -86.12], [2260.13, -90.92]], s0: 0.5, s1: 3.75, floors: [68.99], depth: 1.1, rail: 'carved' },
      { on: [[2257.26, -86.12], [2260.13, -90.92]], s0: 0.5, s1: 5, floors: [71.64], depth: 1.1, rail: 'carved' },
      { on: [[2250.36, -90.24], [2257.26, -86.12]], s0: 0.5, s1: 7.5, floors: [68.99, 71.64], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[2250.36, -90.24], [2257.26, -86.12]], s: 4.02, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[2254.98, -92.06, 77.02]]
  },
  {
    // A small barn of 1900 at Dischmaweg 8.1 under a dark saddle roof (batch 0 of 11/1762/1005). Mapillary has no
    // photograph of it and the web search found none: dark boards over a rubble foot and a hay door are guessed.
    id: 'w1525800379', name: 'the barn at Dischmaweg 8.1',
    exclude: [{ x: 2451.8, z: 372.4, r: 3 }],
    floor: 35.39, storey: 3.27, base: 34.34, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 38.66, colour: C.barn },
    winUpTo: 38.66,
    parts: [
      { ring: [[2451.04, 376.67], [2455.91, 373.7], [2452.52, 368.14], [2447.65, 371.11]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [2452.86, 42.08, 366.76, 2454.28, 43.29, 371.02, 2455.13, 43.29, 370.5],
        [2455.13, 43.29, 370.5, 2454.28, 43.29, 371.02, 2457.28, 41.97, 374.03],
        [2454.28, 43.29, 371.02, 2449.41, 43.29, 373.99, 2457.28, 41.97, 374.03],
        [2457.28, 41.97, 374.03, 2449.41, 43.29, 373.99, 2450.7, 41.97, 378.04],
        [2450.7, 41.97, 378.04, 2449.41, 43.29, 373.99, 2448.55, 43.29, 374.51],
        [2448.55, 43.29, 374.51, 2449.41, 43.29, 373.99, 2446.28, 42.08, 370.78],
        [2449.41, 43.29, 373.99, 2454.28, 43.29, 371.02, 2446.28, 42.08, 370.78],
        [2454.28, 43.29, 371.02, 2452.86, 42.08, 366.76, 2446.28, 42.08, 370.78]
      ]
    }],
    outline: [[2451.04, 376.67], [2455.91, 373.7], [2452.52, 368.14], [2447.65, 371.11]],
    doors: [
      { on: [[2455.91, 373.7], [2452.52, 368.14]], s: 3.26, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The holiday house at Dischmastrasse 71 (one storey over a basement and an attic) under a dark saddle roof (batch 1
    // of 11/1763/1007). The web search showed other chalets of Davos only: a whitewashed stone ground floor under dark
    // logs and brown shutters are guessed.
    id: 'w314876856', name: 'the holiday house at Dischmastrasse 71',
    exclude: [{ x: 2468.9, z: 122.1, r: 3 }],
    floor: 54.34, storey: 2.65, base: 53.29, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 59.64, colour: C.logs },
    parts: [
      { ring: [[2468.28, 128.23], [2474.4, 124.66], [2469.42, 116.1], [2463.3, 119.67]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [2469.78, 61.84, 114.74, 2471.98, 63.87, 120.5, 2472.85, 63.87, 120],
        [2472.85, 63.87, 120, 2471.98, 63.87, 120.5, 2475.77, 61.9, 125.02],
        [2471.98, 63.87, 120.5, 2465.86, 63.87, 124.07, 2475.77, 61.9, 125.02],
        [2475.77, 61.9, 125.02, 2465.86, 63.87, 124.07, 2467.92, 61.9, 129.59],
        [2467.92, 61.9, 129.59, 2465.86, 63.87, 124.07, 2465, 63.87, 124.57],
        [2465, 63.87, 124.57, 2465.86, 63.87, 124.07, 2461.93, 61.84, 119.31],
        [2465.86, 63.87, 124.07, 2471.98, 63.87, 120.5, 2461.93, 61.84, 119.31],
        [2471.98, 63.87, 120.5, 2469.78, 61.84, 114.74, 2461.93, 61.84, 119.31]
      ]
    }],
    outline: [[2468.28, 128.23], [2474.4, 124.66], [2469.42, 116.1], [2463.3, 119.67]],
    doors: [
      { on: [[2463.3, 119.67], [2468.28, 128.23]], s: 4.95, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[2469.65, 120.82, 64.77]]
  },
  {
    // A barn of 1900 at Dischmastrasse 68.1 under a red-brown saddle roof (batch 0 of 11/1763/1006). Mapillary has no
    // photograph of it and the web search found none: dark boards over a rubble foot and a hay door are guessed; the roof
    // is red-brown as in the aerial view.
    id: 'w314876887', name: 'the barn at Dischmastrasse 68.1',
    exclude: [{ x: 2475.8, z: 280.4, r: 3 }],
    floor: 31.37, storey: 2.85, base: 30.32, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 34.22, colour: C.barn },
    winUpTo: 34.22,
    parts: [
      { ring: [[2482.12, 284.25], [2475.73, 273.06], [2469.34, 276.72], [2475.73, 287.9]], roof: 0 }
    ],
    roofs: [{
      skin: 'tiles',
      tris: [
        [2479.29, 41.57, 287.02, 2478.79, 41.57, 286.15, 2475.35, 39.94, 289.26],
        [2478.79, 41.57, 286.15, 2472.4, 41.57, 274.97, 2475.35, 39.94, 289.26],
        [2475.35, 39.94, 289.26, 2472.4, 41.57, 274.97, 2467.97, 39.94, 276.34],
        [2467.97, 39.94, 276.34, 2472.4, 41.57, 274.97, 2471.91, 41.57, 274.1],
        [2471.91, 41.57, 274.1, 2472.4, 41.57, 274.97, 2476.1, 39.94, 271.7],
        [2476.1, 39.94, 271.7, 2472.4, 41.57, 274.97, 2483.48, 39.94, 284.62],
        [2472.4, 41.57, 274.97, 2478.79, 41.57, 286.15, 2483.48, 39.94, 284.62],
        [2478.79, 41.57, 286.15, 2479.29, 41.57, 287.02, 2483.48, 39.94, 284.62]
      ]
    }],
    outline: [[2482.12, 284.25], [2475.73, 273.06], [2469.34, 276.72], [2475.73, 287.9]],
    doors: [
      { on: [[2482.12, 284.25], [2475.73, 273.06]], s: 6.44, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable of 1951 at Dischmastrasse 71.1 under a pale grey saddle roof with a small lean-to (batches 0 and 2 of
    // 11/1763/1007). Mapillary has no photograph of it and the web search found none: dark boards over a rubble foot and a
    // hay door are guessed; the roof is pale grey as in the aerial view.
    id: 'w314876888', name: 'the stable at Dischmastrasse 71.1',
    exclude: [{ x: 2479.1, z: 197.3, r: 3 }, { x: 2483.6, z: 193.6, r: 3 }],
    floor: 30.72, storey: 2.8, base: 29.67, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 33.52, colour: C.barn },
    winUpTo: 33.52,
    parts: [
      { ring: [[2480.55, 201], [2482.26, 199.64], [2477.51, 193.65]], roof: 0 },
      { ring: [[2482.38, 199.79], [2489.83, 193.87], [2484.71, 187.42], [2477.26, 193.33]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [2475.79, 35.83, 195.02, 2475.82, 35.83, 195.05, 2477.51, 36.16, 193.65],
        [2477.51, 36.16, 193.65, 2475.82, 35.83, 195.05, 2482.26, 36.16, 199.64],
        [2475.82, 35.83, 195.05, 2480.55, 35.83, 201, 2482.26, 36.16, 199.64]
      ]
    }, {
      skin: 'slate',
      tris: [
        [2484.79, 39.44, 186.71, 2487.21, 41.04, 190.56, 2487.6, 41.04, 190.25],
        [2487.6, 41.04, 190.25, 2487.21, 41.04, 190.56, 2490.53, 39.3, 193.95],
        [2490.53, 39.3, 193.95, 2487.21, 41.04, 190.56, 2482.3, 39.3, 200.49],
        [2487.21, 41.04, 190.56, 2479.75, 41.04, 196.48, 2482.3, 39.3, 200.49],
        [2482.3, 39.3, 200.49, 2479.75, 41.04, 196.48, 2479.36, 41.04, 196.79],
        [2479.36, 41.04, 196.79, 2479.75, 41.04, 196.48, 2476.55, 39.44, 193.25],
        [2479.75, 41.04, 196.48, 2487.21, 41.04, 190.56, 2476.55, 39.44, 193.25],
        [2487.21, 41.04, 190.56, 2484.79, 39.44, 186.71, 2476.55, 39.44, 193.25]
      ]
    }],
    outline: [[2482.38, 199.79], [2489.83, 193.87], [2484.71, 187.42], [2477.26, 193.33], [2477.51, 193.65], [2480.55, 201], [2482.26, 199.64]],
    doors: [
      { on: [[2477.51, 193.65], [2480.55, 201]], s: 3.98, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[2482.38, 199.79], [2489.83, 193.87]], s: 4.76, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The farmhouse at Dischmastrasse 73 (two storeys): the house under grey saddle roofs at three heights (batches 6, 5
    // and 4 of 11/1763/1005), its barn on the west under a red roof (batch 0) and a flat-roofed porch between them (batch
    // 3). Mapillary has no photograph of it and the web search found none: a whitewashed stone ground floor under dark
    // logs, green shutters and a carved balcony on the house and dark boards on the barn are guessed; the roofs' colours
    // are the aerial view's.
    id: 'w314876908', name: 'the farmhouse at Dischmastrasse 73',
    exclude: [{ x: 2584.8, z: 329.3, r: 3 }, { x: 2575.7, z: 328.9, r: 3 }, { x: 2581, z: 331.1, r: 3 }, { x: 2571.3, z: 330.7, r: 3 }, { x: 2569, z: 320.2, r: 3 }],
    floor: 31.29, storey: 2.74, base: 30.24, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 36.77, colour: C.logs },
    parts: [
      { ring: [[2579.32, 326.63], [2582.58, 323.75], [2589.13, 331.14], [2584.77, 335], [2579.49, 329.04]], roof: 0 },
      { ring: [[2579.65, 326.34], [2577.23, 323.62], [2572.24, 328.03], [2577.64, 334.14]], roof: 0 },
      { ring: [[2584.13, 334.28], [2580.56, 337.44], [2574.65, 330.76], [2575.09, 330.38]], roof: 0 },
      { ring: [[2568.02, 330.54], [2570.25, 328.56], [2570.42, 328.75], [2571.77, 327.55], [2574.54, 330.63], [2570.93, 333.83]], top: 37.8 },
      { ring: [[2577.23, 323.62], [2566.78, 311.81], [2560.42, 317.45], [2570.42, 328.75], [2571.77, 327.55], [2572.24, 328.03]], roof: 1, colour: C.barn, timber: 'all' }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [2585.29, 43.73, 326.81, 2580.93, 43.73, 330.67, 2590.54, 41.64, 331.23],
        [2590.54, 41.64, 331.23, 2580.93, 43.73, 330.67, 2584.68, 41.64, 336.41],
        [2584.68, 41.64, 336.41, 2580.93, 43.73, 330.67, 2580.18, 43.73, 331.33],
        [2580.18, 43.73, 331.33, 2580.93, 43.73, 330.67, 2579.5, 43.34, 330.55],
        [2579.5, 43.34, 330.55, 2580.93, 43.73, 330.67, 2579.42, 42.88, 328.95],
        [2580.93, 43.73, 330.67, 2585.29, 43.73, 326.81, 2579.42, 42.88, 328.95],
        [2579.42, 42.88, 328.95, 2585.29, 43.73, 326.81, 2579.3, 42.21, 326.65],
        [2578.98, 41.83, 325.6, 2579.26, 41.99, 325.91, 2581.49, 41.83, 323.38],
        [2579.26, 41.99, 325.91, 2579.3, 42.21, 326.65, 2581.49, 41.83, 323.38],
        [2579.3, 42.21, 326.65, 2585.29, 43.73, 326.81, 2581.49, 41.83, 323.38],
        [2581.49, 41.83, 323.38, 2585.29, 43.73, 326.81, 2582.67, 41.83, 322.33],
        [2582.67, 41.83, 322.33, 2585.29, 43.73, 326.81, 2586.04, 43.73, 326.14],
        [2585.29, 43.73, 326.81, 2590.54, 41.64, 331.23, 2586.04, 43.73, 326.14],
        [2579.42, 42.88, 328.95, 2579.49, 42.88, 329.04, 2580.93, 43.73, 330.67],
        [2570.83, 40.37, 327.95, 2574.9, 42.29, 325.68, 2574.24, 42.29, 324.93],
        [2574.24, 42.29, 324.93, 2574.9, 42.29, 325.68, 2577.32, 40.37, 322.21],
        [2577.32, 40.37, 322.21, 2574.9, 42.29, 325.68, 2579.04, 40.37, 324.15],
        [2580.4, 40.37, 325.68, 2579.04, 40.37, 324.15, 2579.65, 40.84, 326.35],
        [2579.65, 40.84, 326.35, 2579.04, 40.37, 324.15, 2579.32, 41.04, 326.63],
        [2579.32, 41.04, 326.63, 2579.04, 40.37, 324.15, 2579.3, 41.05, 326.65],
        [2579.04, 40.37, 324.15, 2574.9, 42.29, 325.68, 2579.3, 41.05, 326.65],
        [2579.3, 41.05, 326.65, 2574.9, 42.29, 325.68, 2579.42, 41.72, 328.95],
        [2579.49, 41.72, 329.04, 2579.42, 41.72, 328.95, 2579.63, 42.29, 331.03],
        [2579.42, 41.72, 328.95, 2574.9, 42.29, 325.68, 2579.63, 42.29, 331.03],
        [2579.63, 42.29, 331.03, 2574.9, 42.29, 325.68, 2575.09, 41.04, 330.38],
        [2574.9, 42.29, 325.68, 2570.83, 40.37, 327.95, 2575.09, 41.04, 330.38],
        [2575.09, 41.04, 330.38, 2570.83, 40.37, 327.95, 2574.65, 40.79, 330.76],
        [2570.83, 40.37, 327.95, 2577.56, 40.37, 335.55, 2574.65, 40.79, 330.76],
        [2574.65, 40.79, 330.76, 2577.56, 40.37, 335.55, 2577.64, 40.79, 334.14],
        [2577.64, 40.79, 334.14, 2577.56, 40.37, 335.55, 2578.12, 40.79, 334.68],
        [2577.56, 40.37, 335.55, 2578.3, 40.37, 334.89, 2578.12, 40.79, 334.68],
        [2579.32, 41.04, 326.63, 2582.16, 41.04, 324.12, 2579.27, 40.84, 325.92],
        [2578.98, 40.68, 325.6, 2579.27, 40.84, 325.92, 2581.49, 40.68, 323.38],
        [2579.27, 40.84, 325.92, 2582.16, 41.04, 324.12, 2581.49, 40.68, 323.38],
        [2579.49, 41.72, 329.04, 2579.63, 42.29, 331.03, 2580.93, 42.5, 330.67],
        [2579.63, 42.29, 331.03, 2577.36, 42.5, 333.82, 2580.93, 42.5, 330.67],
        [2580.93, 42.5, 330.67, 2577.36, 42.5, 333.82, 2584.13, 40.73, 334.28],
        [2588.7, 40.38, 331.52, 2584.77, 40.38, 335, 2588.73, 40.36, 331.55],
        [2588.73, 40.36, 331.55, 2584.77, 40.38, 335, 2580.48, 40.36, 338.85],
        [2584.77, 40.38, 335, 2584.13, 40.73, 334.28, 2580.48, 40.36, 338.85],
        [2584.13, 40.73, 334.28, 2577.36, 42.5, 333.82, 2580.48, 40.36, 338.85],
        [2580.48, 40.36, 338.85, 2577.36, 42.5, 333.82, 2576.61, 42.5, 334.49],
        [2573.99, 40.68, 330.02, 2573.24, 40.68, 330.68, 2574.2, 40.79, 330.25],
        [2574.2, 40.79, 330.25, 2573.24, 40.68, 330.68, 2575.09, 41.04, 330.38],
        [2573.24, 40.68, 330.68, 2576.61, 42.5, 334.49, 2575.09, 41.04, 330.38],
        [2576.61, 42.5, 334.49, 2577.36, 42.5, 333.82, 2575.09, 41.04, 330.38],
        [2577.36, 42.5, 333.82, 2579.63, 42.29, 331.03, 2575.09, 41.04, 330.38]
      ]
    }, {
      skin: 'tiles',
      tris: [
        [2574.72, 41.86, 325.84, 2564.27, 41.86, 314.04, 2572.24, 40.59, 328.03],
        [2573.3, 40.59, 329.23, 2572.64, 40.59, 328.48, 2572.54, 40.2, 329.91],
        [2572.54, 40.2, 329.91, 2572.64, 40.59, 328.48, 2571.69, 40.2, 328.96],
        [2572.64, 40.59, 328.48, 2572.24, 40.59, 328.03, 2571.69, 40.2, 328.96],
        [2571.69, 40.2, 328.96, 2572.24, 40.59, 328.03, 2570.33, 39.5, 330.16],
        [2570.33, 39.5, 330.16, 2572.24, 40.59, 328.03, 2559.01, 39.5, 317.36],
        [2572.24, 40.59, 328.03, 2564.27, 41.86, 314.04, 2559.01, 39.5, 317.36],
        [2559.01, 39.5, 317.36, 2564.27, 41.86, 314.04, 2563.61, 41.86, 313.29],
        [2563.61, 41.86, 313.29, 2564.27, 41.86, 314.04, 2566.87, 40.44, 310.4],
        [2566.87, 40.44, 310.4, 2564.27, 41.86, 314.04, 2577.32, 40.44, 322.21],
        [2564.27, 41.86, 314.04, 2574.72, 41.86, 325.84, 2577.32, 40.44, 322.21],
        [2578.29, 40.76, 324.81, 2579.04, 40.44, 324.15, 2577.23, 40.76, 323.62],
        [2579.04, 40.44, 324.15, 2577.32, 40.44, 322.21, 2577.23, 40.76, 323.62],
        [2577.32, 40.44, 322.21, 2574.72, 41.86, 325.84, 2577.23, 40.76, 323.62]
      ]
    }],
    outline: [[2566.78, 311.81], [2560.42, 317.45], [2570.25, 328.56], [2568.02, 330.54], [2570.93, 333.83], [2574.54, 330.63], [2580.56, 337.44], [2584.13, 334.28], [2578.26, 331.75], [2579.37, 327.41], [2579.49, 329.04], [2584.77, 335], [2589.13, 331.14], [2582.58, 323.75], [2579.65, 326.34]],
    balconies: [
      { on: [[2579.49, 329.04], [2584.77, 335]], s0: 0.5, s1: 6, floors: [34.03, 36.77, 39.51], depth: 1.1, rail: 'carved' },
      { on: [[2584.77, 335], [2589.13, 331.14]], s0: 0.5, s1: 5.25, floors: [36.77], depth: 1.1, rail: 'carved' },
      { on: [[2572.24, 328.03], [2577.64, 334.14]], s0: 3.5, s1: 7.5, floors: [34.03, 36.77], depth: 1.1, rail: 'carved' },
      { on: [[2577.64, 334.14], [2579.65, 326.34]], s0: 2.5, s1: 5.75, floors: [34.03, 36.77], depth: 1.1, rail: 'carved' },
      { on: [[2577.64, 334.14], [2579.65, 326.34]], s0: 2.5, s1: 5, floors: [39.51], depth: 1.1, rail: 'carved' },
      { on: [[2574.65, 330.76], [2580.56, 337.44]], s0: 0.5, s1: 8.25, floors: [34.03, 36.77], depth: 1.1, rail: 'carved' },
      { on: [[2574.65, 330.76], [2580.56, 337.44]], s0: 2.75, s1: 5.5, floors: [39.51], depth: 1.1, rail: 'carved' },
      { on: [[2580.56, 337.44], [2584.13, 334.28]], s0: 0.5, s1: 4.25, floors: [34.03, 36.77], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[2572.24, 328.03], [2577.64, 334.14]], s: 4.08, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[2582.83, 330.19, 44.63]]
  },
  {
    // A stable of 1991 at Dischmastrasse 79.2 under a brown saddle roof (batch 7 of 11/1763/1005). Mapillary has no
    // photograph of it and the web search found none: dark boards over a rubble foot and a hay door are guessed.
    id: 'w314876874', name: 'the stable at Dischmastrasse 79.2',
    exclude: [{ x: 2616.1, z: 396.2, r: 3 }],
    floor: 32, storey: 3.03, base: 30.95, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 35.03, colour: C.barn },
    winUpTo: 35.03,
    parts: [
      { ring: [[2622.23, 398.15], [2614.68, 389.9], [2609.96, 394.23], [2617.51, 402.47]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [2611.8, 39.65, 391.18, 2612.47, 39.65, 391.92, 2614.74, 38.04, 388.49],
        [2612.47, 39.65, 391.92, 2620.03, 39.65, 400.17, 2614.74, 38.04, 388.49],
        [2614.74, 38.04, 388.49, 2620.03, 39.65, 400.17, 2623.64, 38.04, 398.21],
        [2623.64, 38.04, 398.21, 2620.03, 39.65, 400.17, 2620.7, 39.65, 400.91],
        [2620.7, 39.65, 400.91, 2620.03, 39.65, 400.17, 2617.45, 38.05, 403.89],
        [2617.45, 38.05, 403.89, 2620.03, 39.65, 400.17, 2608.54, 38.05, 394.16],
        [2620.03, 39.65, 400.17, 2612.47, 39.65, 391.92, 2608.54, 38.05, 394.16],
        [2612.47, 39.65, 391.92, 2611.8, 39.65, 391.18, 2608.54, 38.05, 394.16]
      ]
    }],
    outline: [[2622.23, 398.15], [2614.68, 389.9], [2609.96, 394.23], [2617.51, 402.47]],
    doors: [
      { on: [[2614.68, 389.9], [2609.96, 394.23]], s: 3.2, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[2622.23, 398.15], [2614.68, 389.9]], s: 5.59, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The house at Dischmastrasse 77 (four storeys on the slope) under two grey saddle roofs (batches 2 and 1 of
    // 11/1763/1005). Mapillary has no photograph of it and the web search found none: white render, green shutters, larch
    // on the top storey and timber balconies are guessed.
    id: 'w314876916', name: 'the house at Dischmastrasse 77',
    exclude: [{ x: 2609.9, z: 349.2, r: 3 }, { x: 2622.3, z: 349.2, r: 3 }],
    floor: 32.08, storey: 3.3, base: 31.03, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 38.68, colour: C.larch },
    parts: [
      { ring: [[2617.7, 350.83], [2611.89, 357.04], [2602.75, 348.49], [2609.44, 341.33], [2615.61, 347.09]], roof: 0 },
      { ring: [[2629.74, 350.4], [2620.55, 341.81], [2614.72, 348.04], [2623.91, 356.63]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [2606.63, 44.9, 353.49, 2607.31, 44.9, 352.76, 2601.33, 42.54, 348.54],
        [2601.33, 42.54, 348.54, 2607.31, 44.9, 352.76, 2609.4, 42.54, 339.91],
        [2607.31, 44.9, 352.76, 2614.01, 44.9, 345.59, 2609.4, 42.54, 339.91],
        [2609.4, 42.54, 339.91, 2614.01, 44.9, 345.59, 2614.69, 44.9, 344.86],
        [2616.3, 44.01, 346.36, 2614.69, 44.9, 344.86, 2615.61, 44.01, 347.09],
        [2614.69, 44.9, 344.86, 2614.01, 44.9, 345.59, 2615.61, 44.01, 347.09],
        [2615.61, 44.01, 347.09, 2614.01, 44.9, 345.59, 2614.72, 44.01, 348.04],
        [2614.01, 44.9, 345.59, 2607.31, 44.9, 352.76, 2614.72, 44.01, 348.04],
        [2618.43, 41.98, 351.51, 2617.7, 42.38, 350.83, 2611.94, 41.98, 358.46],
        [2617.7, 42.38, 350.83, 2614.72, 44.01, 348.04, 2611.94, 41.98, 358.46],
        [2614.72, 44.01, 348.04, 2607.31, 44.9, 352.76, 2611.94, 41.98, 358.46],
        [2607.31, 44.9, 352.76, 2606.63, 44.9, 353.49, 2611.94, 41.98, 358.46]
      ]
    }, {
      skin: 'slate',
      tris: [
        [2625.01, 50.15, 345.97, 2619.18, 50.15, 352.2, 2631.86, 47.19, 350.32],
        [2631.86, 47.19, 350.32, 2619.18, 50.15, 352.2, 2623.99, 47.19, 358.75],
        [2623.99, 47.19, 358.75, 2619.18, 50.15, 352.2, 2618.15, 50.15, 353.3],
        [2618.15, 50.15, 353.3, 2619.18, 50.15, 352.2, 2612.61, 47.17, 348.12],
        [2619.18, 50.15, 352.2, 2625.01, 50.15, 345.97, 2612.61, 47.17, 348.12],
        [2612.61, 47.17, 348.12, 2625.01, 50.15, 345.97, 2620.48, 47.17, 339.69],
        [2620.48, 47.17, 339.69, 2625.01, 50.15, 345.97, 2626.03, 50.15, 344.87],
        [2625.01, 50.15, 345.97, 2631.86, 47.19, 350.32, 2626.03, 50.15, 344.87]
      ]
    }],
    outline: [[2615.61, 347.09], [2609.44, 341.33], [2602.75, 348.49], [2611.89, 357.04], [2617.7, 350.83], [2623.91, 356.63], [2629.74, 350.4], [2620.55, 341.81]],
    balconies: [
      { on: [[2602.75, 348.49], [2611.89, 357.04]], s0: 0.5, s1: 12, floors: [35.38, 38.68], depth: 1.3, rail: 'timber' },
      { on: [[2602.75, 348.49], [2611.89, 357.04]], s0: 5, s1: 7.25, floors: [41.98], depth: 1.3, rail: 'timber' },
      { on: [[2611.89, 357.04], [2617.7, 350.83]], s0: 0.5, s1: 8, floors: [35.38, 38.68], depth: 1.3, rail: 'timber' },
      { on: [[2614.72, 348.04], [2623.91, 356.63]], s0: 4.25, s1: 7.5, floors: [35.38], depth: 1.3, rail: 'timber' },
      { on: [[2614.72, 348.04], [2623.91, 356.63]], s0: 4.25, s1: 12, floors: [38.68, 41.98], depth: 1.3, rail: 'timber' },
      { on: [[2614.72, 348.04], [2623.91, 356.63]], s0: 0.5, s1: 12, floors: [45.28], depth: 1.3, rail: 'timber' },
      { on: [[2623.91, 356.63], [2629.74, 350.4]], s0: 0.5, s1: 5, floors: [41.98], depth: 1.3, rail: 'timber' },
      { on: [[2623.91, 356.63], [2629.74, 350.4]], s0: 0.5, s1: 8, floors: [45.28], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[2614.72, 348.04], [2623.91, 356.63]], s: 6.29, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[2610.11, 351.08, 45.8]]
  },
  {
    // The family house of 1967 at Dischmastrasse 75 (one storey and an attic) on the slope above the road under a dark
    // saddle roof (batch 0 of 11/1764/1006). Mapillary has no photograph of it and the web search found none: broken white
    // render, brown shutters, larch in the gable and a timber balcony are guessed.
    id: 'w1302884854', name: 'the house at Dischmastrasse 75',
    exclude: [{ x: 2635, z: 299.9, r: 3 }],
    floor: 63.57, storey: 2.91, base: 62.52, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 66.48, colour: C.larch },
    parts: [
      { ring: [[2640.52, 302.42], [2634.48, 293.87], [2629.44, 297.44], [2635.48, 305.99]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [2631.56, 70.99, 294.71, 2632.14, 70.99, 295.53, 2634.72, 69.69, 292.48],
        [2634.72, 69.69, 292.48, 2632.14, 70.99, 295.53, 2641.92, 69.69, 302.66],
        [2632.14, 70.99, 295.53, 2638.18, 70.99, 304.08, 2641.92, 69.69, 302.66],
        [2641.92, 69.69, 302.66, 2638.18, 70.99, 304.08, 2638.76, 70.99, 304.89],
        [2638.76, 70.99, 304.89, 2638.18, 70.99, 304.08, 2635.24, 69.38, 307.38],
        [2638.18, 70.99, 304.08, 2632.14, 70.99, 295.53, 2635.24, 69.38, 307.38],
        [2635.24, 69.38, 307.38, 2632.14, 70.99, 295.53, 2628.04, 69.38, 297.2],
        [2632.14, 70.99, 295.53, 2631.56, 70.99, 294.71, 2628.04, 69.38, 297.2]
      ]
    }],
    outline: [[2640.52, 302.42], [2634.48, 293.87], [2629.44, 297.44], [2635.48, 305.99]],
    balconies: [
      { on: [[2635.48, 305.99], [2640.52, 302.42]], s0: 0.5, s1: 5.5, floors: [66.48], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[2629.44, 297.44], [2635.48, 305.99]], s: 5.23, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[2633.35, 298.79, 71.89]]
  },
  {
    // A big barn of 1973 at Dischmastrasse 79.1 under a long dark saddle roof (batch 1 of 11/1764/1005). Mapillary has no
    // photograph of it and the web search found none: dark boards over a rubble foot and hay doors are guessed.
    id: 'w314876884', name: 'the barn at Dischmastrasse 79.1',
    exclude: [{ x: 2639.7, z: 381.5, r: 3 }],
    floor: 32.29, storey: 3.3, base: 31.24, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 35.59, colour: C.barn },
    winUpTo: 35.59,
    parts: [
      { ring: [[2643.21, 393.31], [2651.52, 384.81], [2636.22, 369.83], [2627.9, 378.33]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [2626.49, 42.33, 378.35, 2631.93, 45.25, 374.22, 2631.22, 45.25, 373.51],
        [2631.22, 45.25, 373.51, 2631.93, 45.25, 374.22, 2636.2, 42.36, 368.42],
        [2636.2, 42.36, 368.42, 2631.93, 45.25, 374.22, 2652.94, 42.36, 384.8],
        [2631.93, 45.25, 374.22, 2647.24, 45.25, 389.19, 2652.94, 42.36, 384.8],
        [2652.94, 42.36, 384.8, 2647.24, 45.25, 389.19, 2647.95, 45.25, 389.89],
        [2647.95, 45.25, 389.89, 2647.24, 45.25, 389.19, 2643.22, 42.33, 394.73],
        [2647.24, 45.25, 389.19, 2631.93, 45.25, 374.22, 2643.22, 42.33, 394.73],
        [2631.93, 45.25, 374.22, 2626.49, 42.33, 378.35, 2643.22, 42.33, 394.73]
      ]
    }],
    outline: [[2643.21, 393.31], [2651.52, 384.81], [2636.22, 369.83], [2627.9, 378.33]],
    doors: [
      { on: [[2636.22, 369.83], [2627.9, 378.33]], s: 5.95, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[2627.9, 378.33], [2643.21, 393.31]], s: 10.71, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The family house of 1900 at Dischmastrasse 79 (two storeys) under a red-brown saddle roof (batch 0 of 11/1764/1005).
    // The web search showed other houses of Davos only: a whitewashed stone ground floor under dark logs, green shutters
    // and a carved balcony are guessed; the roof is red-brown as in the aerial view.
    id: 'w314876890', name: 'the house at Dischmastrasse 79',
    exclude: [{ x: 2661.7, z: 395, r: 3 }],
    floor: 34.54, storey: 2.96, base: 33.49, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 40.46, colour: C.logs },
    parts: [
      { ring: [[2661.21, 402.18], [2668.88, 395.06], [2662.2, 387.87], [2654.53, 395]], roof: 0 }
    ],
    roofs: [{
      skin: 'tiles',
      tris: [
        [2665.75, 45.75, 391.7, 2658.08, 45.75, 398.82, 2661.16, 43.61, 403.6],
        [2661.16, 43.61, 403.6, 2658.08, 45.75, 398.82, 2657.35, 45.75, 399.51],
        [2657.35, 45.75, 399.51, 2658.08, 45.75, 398.82, 2653.12, 43.39, 394.95],
        [2653.12, 43.39, 394.95, 2658.08, 45.75, 398.82, 2662.25, 43.39, 386.46],
        [2658.08, 45.75, 398.82, 2665.75, 45.75, 391.7, 2662.25, 43.39, 386.46],
        [2662.25, 43.39, 386.46, 2665.75, 45.75, 391.7, 2666.49, 45.75, 391.01],
        [2666.49, 45.75, 391.01, 2665.75, 45.75, 391.7, 2670.29, 43.61, 395.11],
        [2665.75, 45.75, 391.7, 2661.16, 43.61, 403.6, 2670.29, 43.61, 395.11]
      ]
    }],
    outline: [[2661.21, 402.18], [2668.88, 395.06], [2662.2, 387.87], [2654.53, 395]],
    balconies: [
      { on: [[2661.21, 402.18], [2668.88, 395.06]], s0: 0.5, s1: 7.75, floors: [37.5], depth: 1.1, rail: 'carved' },
      { on: [[2661.21, 402.18], [2668.88, 395.06]], s0: 0.5, s1: 9.75, floors: [40.46], depth: 1.1, rail: 'carved' },
      { on: [[2654.53, 395], [2661.21, 402.18]], s0: 0.5, s1: 9.25, floors: [37.5, 40.46], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[2662.2, 387.87], [2654.53, 395]], s: 5.24, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[2661.16, 397.19, 46.65]]
  },
  {
    // A flat-roofed garage that OpenStreetMap lacks between the double houses at In den Büelen 59–65 (batch 7 of
    // 11/1760/1011): no module excluded it, so it stood as a blank box. Mapillary has no photograph of it (no web search
    // for an unnamed building): white render and two grey garage doors are guessed.
    id: null, name: 'the garage between In den Büelen 61 and 65 (OpenStreetMap lacks it)',
    exclude: [{ x: 2097.6, z: -232.8, r: 3 }],
    floor: 75.92, storey: 2.65, base: 74.87, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: 78.57,
    parts: [
      { ring: [[2091.46, -234.23], [2099.49, -226.78], [2103.6, -231.21], [2095.58, -238.66]], top: 81.48 }
    ],
    roofs: [],
    outline: [[2091.46, -234.23], [2099.49, -226.78], [2103.6, -231.21], [2095.58, -238.66]],
    cornice: { out: 0.25, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    doors: [
      { on: [[2091.46, -234.23], [2099.49, -226.78]], s: 2.74, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[2091.46, -234.23], [2099.49, -226.78]], s: 8.22, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A flat-roofed shed that OpenStreetMap lacks south of the house at Dischmastrasse 79 (batch 2 of 11/1764/1004): no
    // module excluded it, so it stood as a blank box. Mapillary has no photograph of it (no web search for an unnamed
    // building): white render and two grey garage doors are guessed.
    id: null, name: 'the shed south of Dischmastrasse 79 (OpenStreetMap lacks it)',
    exclude: [{ x: 2656.9, z: 417.5, r: 3 }],
    floor: 32.5, storey: 2.65, base: 31.45, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: 35.15,
    parts: [
      { ring: [[2650.84, 418.15], [2658.33, 411.63], [2662.98, 416.96], [2655.49, 423.49]], top: 37.59 }
    ],
    roofs: [],
    outline: [[2650.84, 418.15], [2658.33, 411.63], [2662.98, 416.96], [2655.49, 423.49]],
    cornice: { out: 0.25, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    doors: [
      { on: [[2650.84, 418.15], [2655.49, 423.49]], s: 1.77, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[2650.84, 418.15], [2655.49, 423.49]], s: 5.31, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  }
];

/**
 * The buildings the survey has under today's ground (the terrain model runs over them): their batches taken out, their
 * OpenStreetMap footprints given no walls (js/landmarks.js), nothing drawn
 */
export const BURIED = [
  { id: 'w1528041310', name: 'the underground garage at the Dischmastrasse west of the Shima', exclude: [{ x: 1447.8, z: -249.3, r: 3 }] },
  { id: 'w328492015', name: 'the hut at Brämabüelweg 6.1 by the Jakobshorn (its roof at most 0.7 m over the slope, its low eaves under it)', exclude: [{ x: 1542.9, z: 1623.3, r: 3 }] },
  { id: 'w1528041303', name: 'the underground hall east of the flat-roofed building w1528041302 (its roof with skylights at the ground)', exclude: [{ x: 1598.5, z: -253.5, r: 3 }] }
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
 * OpenStreetMap does not have (js/dischmaweg.js gives it colliders of its own)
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
  dischma63: [1505, 14, -190, 1470, 6, -228], dischma66: [1905, 40, -45, 1875, 34, -95],
  bueelen: [1990, 82, -300, 2040, 66, -235], dischmaweg: [2212, 48, 104, 2238, 37, 72], farther: [2560, 45, 390, 2610, 38, 350]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
