// The small buildings on the Tschuggenstrasse, the Dorfbachweg, the Arbaweg and the Seewerstrasse in Davos Dorf, between
// the Dorfstrasse and the lake (js/arbaweg.js): the flat-roofed houses of the 1960s along the Tschuggenstrasse, the
// chalets, garages, huts and stables on the slope above the lake, the Seeturm by the Dorfstrasse and a block of flats
// below it: thirty-three buildings OpenStreetMap has and two of its small ones that stood as blank boxes beside them, by
// hand in one module, each its surveyed volumes, its roofs and its look. Pure data and frame maths, shared by the browser
// module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register; roof shapes and colours checked against the SWISSIMAGE aerial photograph (data/hires/swissimage).
// Photographs: Mapillary has two street views of the Seeturm (2017, 2018, from the Dorfstrasse to its south) and none of
// the others. A web search for each named house (the Villa Bossi, Chesa Charrer, Casa Rustica, Rustica, Chesetta, Arbaweg 9,
// Chesa Surlej, Seewerstrasse 6, Chalet Seelein, Marienburg, Casa Claere, Chalet au lune, Seeturm, Dorfstrasse 16) found
// other houses of the same names elsewhere and one holiday chalet on the Arbaweg that the searches for four of them showed
// (cream render, dark logs on top, a brown roof; which house it is stays unsure: taken for the Chesetta). Roof shapes and
// colours are read from the SWISSIMAGE aerial photograph: flat roofs on the Tschuggenstrasse's houses of the 1960s (one with
// solar panels), brown and dark saddle roofs on the slope, a grey-blue metal one on the Casa Claere. Most buildings are built
// in the quarter's style, and each one's note says which and what is guessed.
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
  concrete: [0.3, 0.29, 0.27], slateBlue: [0.085, 0.1, 0.13]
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
    // A villa of 1962 on the slope above the Tschuggenstrasse, two flat-roofed volumes a split level apart (tops 84.2 and
    // 80.4; batches 12 and 2 of 11/1752/1026), solar panels on both roofs in the aerial photograph. No photograph (the web
    // search for it found other houses only): white render, dark frames, a slim grey eaves slab and glass balconies to the
    // south-west are guessed.
    id: 'w117138749', name: 'the Villa Bossi (Tschuggenstrasse 39)',
    exclude: [{ x: 584.4, z: -1879.1, r: 3 }, { x: 590.9, z: -1879.1, r: 3 }],
    floor: 72.08, storey: 2.96, base: 71.03, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[582.77, -1885.3], [590.4, -1881.16], [585.92, -1872.9], [578.29, -1877.04]], top: 84.2 },
      { ring: [[586.15, -1874.36], [590.34, -1872.09], [595.67, -1881.91], [588.35, -1885.89], [587.03, -1882.42], [589.73, -1880.96]], top: 80.41 }
    ],
    roofs: [],
    outline: [[578.29, -1877.04], [585.92, -1872.9], [586.58, -1874.12], [590.34, -1872.09], [595.67, -1881.91], [588.35, -1885.89], [587.21, -1882.89], [582.77, -1885.3]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[578.29, -1877.04], [585.92, -1872.9]], s0: 0.5, s1: 8, floors: [78, 80.96], depth: 1.6, rail: 'glass' },
      { on: [[586.15, -1874.36], [590.34, -1872.09]], s0: 0.5, s1: 4.25, floors: [78], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[590.34, -1872.09], [595.67, -1881.91]], s: 5.59, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A flat-roofed house (the register: 1900, two storeys) on the Tschuggenstrasse (top 77.2; batch 1 of 11/1752/1026,
    // which also holds its west wing, OpenStreetMap's w1526378517: one house here). The aerial photograph shows a flat
    // roof with a chimney. No photograph (the web search for it found other houses only): cream render, green shutters, a
    // dark eaves slab and timber balconies to the south are guessed after the flat-roofed houses of the street.
    id: 'w117138586', name: 'the house at Tschuggenstrasse 29',
    exclude: [{ x: 611.2, z: -1849.2, r: 3 }],
    floor: 68.51, storey: 2.78, base: 67.46, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1526378517'],
    parts: [
      { ring: [[604.55, -1847.41], [606.23, -1848.04], [608.52, -1841.93], [620.15, -1846.29], [617.97, -1852.11], [618.96, -1852.48], [617.69, -1855.88], [610.62, -1853.24], [609.46, -1856.33], [602.23, -1853.62]], top: 77.15 }
    ],
    roofs: [],
    outline: [[604.55, -1847.41], [606.23, -1848.04], [608.52, -1841.93], [620.15, -1846.29], [617.97, -1852.11], [618.96, -1852.48], [617.69, -1855.88], [610.62, -1853.24], [609.46, -1856.33], [602.23, -1853.62]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[608.52, -1841.93], [620.15, -1846.29]], s0: 0.5, s1: 11.75, floors: [71.29, 74.07], depth: 1.4, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[617.69, -1855.88], [610.62, -1853.24]], s: 3.77, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A flat-roofed house of two storeys on the Tschuggenstrasse (top 76.6; batch 3 of 11/1752/1026; a flat roof with a
    // chimney in the aerial photograph). No photograph (the web search for it found other houses only): white render,
    // brown shutters, a dark eaves slab and timber balconies to the south are guessed.
    id: 'w117138611', name: 'the house at Tschuggenstrasse 27',
    exclude: [{ x: 630.7, z: -1853.1, r: 3 }],
    floor: 67.43, storey: 2.96, base: 66.38, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[632.18, -1857.45], [635.54, -1858.58], [638.26, -1850.48], [626.4, -1846.5], [623.01, -1856.61], [631.51, -1859.47]], top: 76.6 }
    ],
    roofs: [],
    outline: [[632.18, -1857.45], [635.54, -1858.58], [638.26, -1850.48], [626.4, -1846.5], [623.01, -1856.61], [631.51, -1859.47]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[626.4, -1846.5], [638.26, -1850.48]], s0: 0.5, s1: 9.5, floors: [70.39], depth: 1.3, rail: 'timber' },
      { on: [[626.4, -1846.5], [638.26, -1850.48]], s0: 0.5, s1: 12, floors: [73.35], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[635.54, -1858.58], [632.18, -1857.45]], s: 1.77, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The Chesa Charrer of 1960 on the Tschuggenstrasse, flat-roofed (top 75.6; batch 11 of 11/1752/1026; a flat roof with
    // a skylight in the aerial photograph). No photograph (the web search for it found other houses only): pale yellow
    // render, green shutters, a pale eaves slab and light metal balconies to the south are guessed.
    id: 'w117138696', name: 'Chesa Charrer (Tschuggenstrasse 25)',
    exclude: [{ x: 650.9, z: -1852, r: 3 }],
    floor: 66.57, storey: 2.91, base: 65.52, colour: C.paleYellow, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[647.68, -1855.27], [654.57, -1858.69], [658.6, -1850.79], [647.68, -1845.23], [643.06, -1854.31], [647.12, -1856.38]], top: 75.59 }
    ],
    roofs: [],
    outline: [[647.68, -1855.27], [654.57, -1858.69], [658.6, -1850.79], [647.68, -1845.23], [643.06, -1854.31], [647.12, -1856.38]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[647.68, -1845.23], [658.6, -1850.79]], s0: 0.5, s1: 8, floors: [69.48], depth: 1.3, rail: 'metal' },
      { on: [[647.68, -1845.23], [658.6, -1850.79]], s0: 0.5, s1: 11.75, floors: [72.39], depth: 1.3, rail: 'metal' }
    ],
    doors: [
      { on: [[654.57, -1858.69], [647.68, -1855.27]], s: 3.85, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A flat-roofed house of two storeys over a garden storey on the Tschuggenstrasse (top 75.3; batch 6 of 11/1752/1026;
    // the aerial photograph shows a dark flat roof and a white band of balconies along its south side). No photograph (the
    // web search for it found other houses only): light grey render, dark frames, glass balconies to the south are
    // guessed.
    id: 'w117138709', name: 'the house at Tschuggenstrasse 23',
    exclude: [{ x: 669.7, z: -1852.6, r: 3 }],
    floor: 64.76, storey: 2.65, base: 63.71, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[670.23, -1857.4], [673.38, -1859.33], [677.71, -1852.26], [667.07, -1845.75], [661.54, -1854.77], [669.03, -1859.36]], top: 75.26 }
    ],
    roofs: [],
    outline: [[670.23, -1857.4], [673.38, -1859.33], [677.71, -1852.26], [667.07, -1845.75], [661.54, -1854.77], [669.03, -1859.36]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[661.54, -1854.77], [667.07, -1845.75]], s0: 4.25, s1: 10, floors: [70.06], depth: 1.6, rail: 'glass' },
      { on: [[661.54, -1854.77], [667.07, -1845.75]], s0: 0.5, s1: 10, floors: [72.71], depth: 1.6, rail: 'glass' },
      { on: [[667.07, -1845.75], [677.71, -1852.26]], s0: 0.5, s1: 4.75, floors: [67.41], depth: 1.6, rail: 'glass' },
      { on: [[667.07, -1845.75], [677.71, -1852.26]], s0: 0.5, s1: 11.75, floors: [70.06, 72.71], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[673.38, -1859.33], [670.23, -1857.4]], s: 1.85, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A small hut of 1900 alone in the meadow below the Tschuggenstrasse under a grey hipped roof (eaves 82.3, ridge 83.5;
    // batch 0 of 11/1753/1029). No photograph (the web search for it found other houses only): dark boards over a rubble
    // foot and a plank door are guessed.
    id: 'w327139374', name: 'the hut at Tschuggenstrasse 16.1',
    exclude: [{ x: 692.2, z: -2139, r: 3 }],
    floor: 76.83, storey: 2.71, base: 75.78, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 79.54, colour: C.barn },
    winUpTo: 79.54,
    parts: [
      { ring: [[696.8, -2139.23], [692.4, -2143.63], [687.56, -2138.79], [691.97, -2134.39]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [689.94, 83.55, -2141.17, 694.35, 83.55, -2136.77, 698.22, 82.64, -2139.23],
        [695.05, 83.55, -2136.06, 694.35, 83.55, -2136.77, 691.97, 82.32, -2132.97],
        [694.35, 83.55, -2136.77, 689.94, 83.55, -2141.17, 691.97, 82.32, -2132.97],
        [691.97, 82.32, -2132.97, 689.94, 83.55, -2141.17, 686.15, 82.32, -2138.78],
        [686.15, 82.32, -2138.78, 689.94, 83.55, -2141.17, 689.23, 83.55, -2141.87],
        [689.94, 83.55, -2141.17, 698.22, 82.64, -2139.23, 692.4, 82.64, -2145.04],
        [698.22, 82.64, -2139.23, 694.35, 83.55, -2136.77, 695.05, 83.55, -2136.06],
        [689.23, 83.55, -2141.87, 689.94, 83.55, -2141.17, 692.4, 82.64, -2145.04]
      ]
    }],
    outline: [[696.8, -2139.23], [692.4, -2143.63], [687.56, -2138.79], [691.97, -2134.39]],
    doors: [
      { on: [[687.56, -2138.79], [691.97, -2134.39]], s: 3.11, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[692.4, -2143.63], [687.56, -2138.79]], s: 3.42, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The Casa Rustica of 1961 on the Dorfbachweg: a small house under a saddle roof (batches 2 and 9 of 11/1753/1026) and
    // a flat-roofed annex north of it (batch 8, top 55.1, which also holds the shed OpenStreetMap draws as w1526378519:
    // its walls are the annex's). No photograph (the web search for it found other houses only): white render, dark logs
    // on its top storey, brown shutters, a timber balcony and a brown roof are guessed.
    id: 'w117138764', name: 'Casa Rustica (Dorfbachweg 1)',
    exclude: [{ x: 708.2, z: -1831.6, r: 3 }, { x: 703.4, z: -1828.5, r: 3 }, { x: 705.3, z: -1834.1, r: 3 }],
    floor: 49.32, storey: 2.76, base: 48.27, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1526378519'],
    timber: { from: 52.08, colour: C.logs },
    parts: [
      { ring: [[705.69, -1830.8], [706.62, -1828.75], [710.31, -1830.43], [708.52, -1834.36], [707.96, -1834.11]], roof: 0 },
      { ring: [[699.1, -1832.49], [702.55, -1834.05], [704.3, -1830.18], [705.07, -1830.52], [707.71, -1824.71], [703.5, -1822.8]], top: 55.13 },
      { ring: [[708.82, -1832.21], [706.19, -1838.03], [701.67, -1835.99], [704.3, -1830.18]], roof: 1 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [705.69, 56.08, -1830.8, 709.11, 57.21, -1829.88, 708.18, 57.21, -1831.92],
        [708.18, 57.21, -1831.92, 709.11, 57.21, -1829.88, 708.82, 56.74, -1832.22],
        [707.55, 56.74, -1835.02, 707.96, 56.74, -1834.11, 709.02, 55.67, -1835.69],
        [707.96, 56.74, -1834.11, 708.82, 56.74, -1832.22, 709.02, 55.67, -1835.69],
        [709.02, 55.67, -1835.69, 708.82, 56.74, -1832.22, 711.63, 55.67, -1829.93],
        [708.82, 56.74, -1832.22, 709.11, 57.21, -1829.88, 711.63, 55.67, -1829.93],
        [711.63, 55.67, -1829.93, 709.11, 57.21, -1829.88, 709.52, 57.21, -1828.97],
        [709.52, 57.21, -1828.97, 709.11, 57.21, -1829.88, 706.12, 55.67, -1827.43],
        [709.11, 57.21, -1829.88, 705.69, 56.08, -1830.8, 706.12, 55.67, -1827.43],
        [705.69, 56.08, -1830.8, 704.78, 55.67, -1830.39, 706.12, 55.67, -1827.43]
      ]
    }, {
      skin: 'brown',
      tris: [
        [707.27, 59.04, -1830.69, 706.96, 59.04, -1831.38, 703.92, 57.9, -1829.18],
        [706.96, 59.04, -1831.38, 704.33, 59.04, -1837.19, 703.92, 57.9, -1829.18],
        [703.92, 57.9, -1829.18, 704.33, 59.04, -1837.19, 700.68, 57.9, -1836.37],
        [700.68, 57.9, -1836.37, 704.33, 59.04, -1837.19, 704.03, 59.04, -1837.88],
        [704.03, 59.04, -1837.88, 704.33, 59.04, -1837.19, 706.57, 57.79, -1839.03],
        [706.57, 57.79, -1839.03, 704.33, 59.04, -1837.19, 709.81, 57.79, -1831.84],
        [704.33, 59.04, -1837.19, 706.96, 59.04, -1831.38, 709.81, 57.79, -1831.84],
        [706.96, 59.04, -1831.38, 707.27, 59.04, -1830.69, 709.81, 57.79, -1831.84],
        [708.82, 58.13, -1832.21, 706.96, 59.04, -1831.38, 706.85, 59, -1831.32]
      ]
    }],
    outline: [[703.5, -1822.8], [707.71, -1824.71], [705.07, -1830.52], [705.69, -1830.8], [706.62, -1828.75], [710.31, -1830.43], [708.52, -1834.36], [707.96, -1834.11], [706.19, -1838.03], [701.67, -1835.99], [702.55, -1834.05], [699.1, -1832.49]],
    balconies: [
      { on: [[706.62, -1828.75], [710.31, -1830.43]], s0: 0.5, s1: 3.5, floors: [52.08], depth: 1.2, rail: 'timber' },
      { on: [[703.5, -1822.8], [707.71, -1824.71]], s0: 0.5, s1: 4, floors: [52.08], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[706.62, -1828.75], [710.31, -1830.43]], s: 2.03, w: 1.1, colour: [0.22, 0.11, 0.05] },
      { on: [[703.5, -1822.8], [707.71, -1824.71]], s: 2.31, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true }
    ],
    chimneys: [[707.83, -1830.52, 58.11]]
  },
  {
    // The house Rustica on the Dorfbachweg under a broad saddle roof (eaves 60.7, ridge 63.8; batch 7 of 11/1753/1026)
    // with a narrow dormer strip on its south gable (batch 4). No photograph (the web search for it found other houses
    // only): broken white render, green shutters, dark logs on its top storey, a carved balcony to the south and a brown
    // roof are guessed.
    id: 'w117138710', name: 'Rustica (Dorfbachweg 3)',
    exclude: [{ x: 724.2, z: -1847.3, r: 3 }, { x: 723.3, z: -1854.5, r: 3 }],
    floor: 51.79, storey: 2.99, base: 50.74, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 57.77, colour: C.logs },
    parts: [
      { ring: [[720.04, -1854.09], [717.57, -1842.88], [728.26, -1840.53], [730.73, -1851.74]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [729.02, 61.27, -1839.34, 724.32, 63.78, -1841.4, 724.11, 63.78, -1840.42],
        [724.11, 63.78, -1840.42, 724.32, 63.78, -1841.4, 716.38, 60.72, -1842.12],
        [716.38, 60.72, -1842.12, 724.32, 63.78, -1841.4, 718.17, 60.72, -1850.25],
        [724.32, 63.78, -1841.4, 726.79, 63.78, -1852.61, 718.17, 60.72, -1850.25],
        [720.25, 61.11, -1855.07, 719.28, 60.72, -1855.29, 720.04, 61.11, -1854.09],
        [719.28, 60.72, -1855.29, 718.17, 60.72, -1850.25, 720.04, 61.11, -1854.09],
        [720.04, 61.11, -1854.09, 718.17, 60.72, -1850.25, 720.98, 61.48, -1853.89],
        [718.17, 60.72, -1850.25, 726.79, 63.78, -1852.61, 720.98, 61.48, -1853.89],
        [720.98, 61.48, -1853.89, 726.79, 63.78, -1852.61, 721.2, 61.48, -1854.86],
        [721.2, 61.48, -1854.86, 726.79, 63.78, -1852.61, 727, 63.78, -1853.59],
        [727, 63.78, -1853.59, 726.79, 63.78, -1852.61, 731.92, 61.27, -1852.51],
        [726.79, 63.78, -1852.61, 724.32, 63.78, -1841.4, 731.92, 61.27, -1852.51],
        [724.32, 63.78, -1841.4, 729.02, 61.27, -1839.34, 731.92, 61.27, -1852.51]
      ]
    }],
    outline: [[720.04, -1854.09], [717.57, -1842.88], [728.26, -1840.53], [730.73, -1851.74]],
    balconies: [
      { on: [[717.57, -1842.88], [728.26, -1840.53]], s0: 1.25, s1: 10.25, floors: [54.78], depth: 1.2, rail: 'carved' },
      { on: [[717.57, -1842.88], [728.26, -1840.53]], s0: 0.5, s1: 10.25, floors: [57.77], depth: 1.2, rail: 'carved' },
      { on: [[717.57, -1842.88], [728.26, -1840.53]], s0: 5.5, s1: 8, floors: [60.76], depth: 1.2, rail: 'carved' }
    ],
    doors: [
      { on: [[717.57, -1842.88], [728.26, -1840.53]], s: 5.47, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[726, -1844.84, 64.68]]
  },
  {
    // A house of 1900 above the Dorfstrasse: a part under a saddle roof on the east (eaves 25.2, ridge 27.8; batch 16 of
    // 11/1753/1025) and a flat-roofed part on the west (26.1; batch 0, a roof terrace in the aerial photograph). No
    // photograph (the web search for it found other houses only): cream render, green shutters, dark logs in the gable and
    // a railing round the terrace are guessed.
    id: 'w117012189', name: 'the house at Dorfstrasse 21',
    exclude: [{ x: 812.1, z: -1713.2, r: 3 }, { x: 807, z: -1716.2, r: 3 }],
    floor: 15.94, storey: 3.3, base: 14.89, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 22.54, colour: C.logs },
    parts: [
      { ring: [[807.47, -1710.75], [812.43, -1707.94], [816.75, -1715.56], [811.79, -1718.37]], roof: 0 },
      { ring: [[799.55, -1714.93], [807.47, -1710.75], [811.79, -1718.37], [804.25, -1723.22]], top: 26.14, railing: [0.13, 0.068, 0.036] }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [807.14, 25.21, -1711.2, 806.78, 25.21, -1710.56, 807.58, 25.59, -1710.95],
        [807.58, 25.59, -1710.95, 806.78, 25.21, -1710.56, 807.62, 25.63, -1710.93],
        [806.78, 25.21, -1710.56, 809.68, 27.77, -1708.92, 807.62, 25.63, -1710.93],
        [809.68, 27.77, -1708.92, 809.92, 27.77, -1709.36, 807.62, 25.63, -1710.93],
        [809.92, 27.77, -1709.36, 814.25, 27.77, -1716.98, 807.62, 25.63, -1710.93],
        [807.62, 25.63, -1710.93, 814.25, 27.77, -1716.98, 811.83, 25.63, -1718.35],
        [811.35, 25.21, -1718.62, 811.79, 25.59, -1718.37, 811.6, 25.21, -1719.06],
        [811.79, 25.59, -1718.37, 811.83, 25.63, -1718.35, 811.6, 25.21, -1719.06],
        [811.6, 25.21, -1719.06, 811.83, 25.63, -1718.35, 814.49, 27.77, -1717.41],
        [811.83, 25.63, -1718.35, 814.25, 27.77, -1716.98, 814.49, 27.77, -1717.41],
        [814.49, 27.77, -1717.41, 814.25, 27.77, -1716.98, 817.43, 25.21, -1715.75],
        [814.25, 27.77, -1716.98, 809.92, 27.77, -1709.36, 817.43, 25.21, -1715.75],
        [817.43, 25.21, -1715.75, 809.92, 27.77, -1709.36, 812.62, 25.21, -1707.26],
        [809.92, 27.77, -1709.36, 809.68, 27.77, -1708.92, 812.62, 25.21, -1707.26]
      ]
    }],
    outline: [[799.55, -1714.93], [807.47, -1710.75], [812.43, -1707.94], [816.75, -1715.56], [811.79, -1718.37], [804.25, -1723.22]],
    doors: [
      { on: [[799.55, -1714.93], [807.47, -1710.75]], s: 4.48, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[812.15, -1711.45, 28.67]]
  },
  {
    // A house of two storeys below the Tschuggenstrasse under a saddle roof (eaves 71.8, ridge 75.3; batch 0 of
    // 11/1753/1028; brown in the aerial photograph). No photograph (the web search for it found other houses only): white
    // render, brown shutters, dark logs on its top storey and a timber balcony to the south are guessed.
    id: 'w127047369', name: 'the house at Tschuggenstrasse 14',
    exclude: [{ x: 820.9, z: -2035.4, r: 3 }],
    floor: 65.16, storey: 3.3, base: 64.11, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 68.46, colour: C.logs },
    parts: [
      { ring: [[827.97, -2033.64], [826.33, -2039.79], [813.72, -2036.41], [814.97, -2031.74], [817.77, -2032.48], [818.21, -2031.02]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [823.5, 75.28, -2031.41, 823.24, 75.28, -2032.37, 817.52, 72.9, -2029.81],
        [817.52, 72.9, -2029.81, 823.24, 75.28, -2032.37, 817.09, 72.89, -2031.27],
        [823.24, 75.28, -2032.37, 821.59, 75.28, -2038.52, 817.09, 72.89, -2031.27],
        [814.27, 71.76, -2030.51, 817.09, 72.89, -2031.27, 812.5, 71.76, -2037.12],
        [817.09, 72.89, -2031.27, 821.59, 75.28, -2038.52, 812.5, 71.76, -2037.12],
        [812.5, 71.76, -2037.12, 821.59, 75.28, -2038.52, 821.34, 75.28, -2039.49],
        [821.34, 75.28, -2039.49, 821.59, 75.28, -2038.52, 827.03, 72.81, -2041.01],
        [821.59, 75.28, -2038.52, 823.24, 75.28, -2032.37, 827.03, 72.81, -2041.01],
        [827.03, 72.81, -2041.01, 823.24, 75.28, -2032.37, 829.2, 72.81, -2032.93],
        [823.24, 75.28, -2032.37, 823.5, 75.28, -2031.41, 829.2, 72.81, -2032.93]
      ]
    }],
    outline: [[827.97, -2033.64], [826.33, -2039.79], [813.72, -2036.41], [814.97, -2031.74], [817.77, -2032.48], [818.21, -2031.02]],
    balconies: [
      { on: [[818.21, -2031.02], [827.97, -2033.64]], s0: 0.5, s1: 9.5, floors: [68.46], depth: 1.2, rail: 'timber' },
      { on: [[818.21, -2031.02], [827.97, -2033.64]], s0: 2.5, s1: 7.5, floors: [71.76], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[818.21, -2031.02], [827.97, -2033.64]], s: 5.05, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[823.61, -2034.47, 76.18]]
  },
  {
    // A flat-roofed house on the slope below the Tschuggenstrasse (top 62.7; batch 3 of 11/1753/1027; the ground falls 8 m
    // across it, so its south side stands three storeys high). No photograph (the web search for it found other houses
    // only): beige render, brown shutters, a dark eaves slab and balconies of brown boards on white slabs to the south are
    // guessed.
    id: 'w127047356', name: 'the house at Tschuggenstrasse 11',
    exclude: [{ x: 852.5, z: -1988.2, r: 3 }],
    floor: 53.24, storey: 3.06, base: 52.19, colour: C.beige, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[847.08, -1994.74], [859.91, -1992.23], [857.83, -1981.59], [845, -1984.1]], top: 62.72 }
    ],
    roofs: [],
    outline: [[847.08, -1994.74], [859.91, -1992.23], [857.83, -1981.59], [845, -1984.1]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[845, -1984.1], [857.83, -1981.59]], s0: 4, s1: 12.5, floors: [56.3], depth: 1.4, rail: 'timberWhite' },
      { on: [[845, -1984.1], [857.83, -1981.59]], s0: 0.5, s1: 12.5, floors: [59.36], depth: 1.4, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[859.91, -1992.23], [847.08, -1994.74]], s: 6.54, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house of three storeys on the slope under a saddle roof (eaves 70.0, ridge 72.6; batch 9 of 11/1754/1028; brown in
    // the aerial photograph). No photograph (the web search for it found other houses only): broken white render, green
    // shutters, dark logs on its top storey and carved balconies to the south are guessed.
    id: 'w127047348', name: 'the house at Tschuggenstrasse 12',
    exclude: [{ x: 865, z: -2014.8, r: 3 }],
    floor: 60.25, storey: 3.23, base: 59.2, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 66.71, colour: C.logs },
    parts: [
      { ring: [[871.83, -2010.81], [870.46, -2020.47], [858.15, -2018.72], [859.53, -2009.06]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [866.03, 72.6, -2008.97, 865.88, 72.6, -2009.96, 858.68, 69.95, -2007.93],
        [858.68, 69.95, -2007.93, 865.88, 72.6, -2009.96, 857.02, 69.95, -2019.57],
        [865.88, 72.6, -2009.96, 864.51, 72.6, -2019.63, 857.02, 69.95, -2019.57],
        [857.02, 69.95, -2019.57, 864.51, 72.6, -2019.63, 864.37, 72.6, -2020.62],
        [864.37, 72.6, -2020.62, 864.51, 72.6, -2019.63, 871.31, 69.96, -2021.6],
        [871.31, 69.96, -2021.6, 864.51, 72.6, -2019.63, 872.96, 69.95, -2009.96],
        [864.51, 72.6, -2019.63, 865.88, 72.6, -2009.96, 872.96, 69.95, -2009.96],
        [865.88, 72.6, -2009.96, 866.03, 72.6, -2008.97, 872.96, 69.95, -2009.96]
      ]
    }],
    outline: [[871.83, -2010.81], [870.46, -2020.47], [858.15, -2018.72], [859.53, -2009.06]],
    balconies: [
      { on: [[859.53, -2009.06], [871.83, -2010.81]], s0: 4, s1: 7.25, floors: [63.48], depth: 1.2, rail: 'carved' },
      { on: [[859.53, -2009.06], [871.83, -2010.81]], s0: 0.5, s1: 11.75, floors: [66.71], depth: 1.2, rail: 'carved' }
    ],
    doors: [
      { on: [[859.53, -2009.06], [871.83, -2010.81]], s: 6.21, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[866.34, -2013.17, 73.5]]
  },
  {
    // A flat-roofed annex of 2005 in the bend of the Tschuggenstrasse (top 62.5; batch 12 of 11/1754/1027). No photograph
    // (the web search for it found other houses only): grey render, two garage doors to the road and a row of windows are
    // guessed.
    id: 'w127047354', name: 'the garage at Tschuggenstrasse 11.1',
    exclude: [{ x: 885.4, z: -1994.1, r: 3 }],
    floor: 56.86, storey: 2.67, base: 55.81, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[880.02, -1990.59], [885.88, -2000.37], [890.7, -1997.49], [884.84, -1987.71]], top: 62.49 }
    ],
    roofs: [],
    outline: [[880.02, -1990.59], [885.88, -2000.37], [890.7, -1997.49], [884.84, -1987.71]],
    cornice: { out: 0.3, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[885.88, -2000.37], [880.02, -1990.59]], s: 2.85, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[885.88, -2000.37], [880.02, -1990.59]], s: 8.55, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A small house of two storeys by the Arbaweg under a saddle roof (eaves 63.2, ridge 64.9; batch 7 of 11/1754/1028).
    // No photograph (the web search for it found other houses only): white render, dark red shutters, dark logs on its top
    // storey are guessed.
    id: 'w127047385', name: 'the house at Arbaweg 1a',
    exclude: [{ x: 906.9, z: -2032.4, r: 3 }],
    floor: 55.06, storey: 2.65, base: 54.01, colour: C.white, shutters: SHUTTERS.red, bay: 1, plinth: 0.35,
    timber: { from: 60.36, colour: C.logs },
    parts: [
      { ring: [[911.18, -2034.14], [906.55, -2036.99], [902.57, -2030.53], [907.21, -2027.68]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [904.71, 64.94, -2034, 909.34, 64.94, -2031.15, 911.87, 63.19, -2034.31],
        [911.87, 63.19, -2034.31, 909.34, 64.94, -2031.15, 909.77, 64.94, -2030.89],
        [909.77, 64.94, -2030.89, 909.34, 64.94, -2031.15, 907.38, 63.19, -2026.99],
        [907.38, 63.19, -2026.99, 909.34, 64.94, -2031.15, 901.89, 63.19, -2030.37],
        [909.34, 64.94, -2031.15, 904.71, 64.94, -2034, 901.89, 63.19, -2030.37],
        [901.89, 63.19, -2030.37, 904.71, 64.94, -2034, 904.28, 64.94, -2034.26],
        [904.28, 64.94, -2034.26, 904.71, 64.94, -2034, 906.38, 63.19, -2037.68],
        [904.71, 64.94, -2034, 911.87, 63.19, -2034.31, 906.38, 63.19, -2037.68]
      ]
    }],
    outline: [[911.18, -2034.14], [906.55, -2036.99], [902.57, -2030.53], [907.21, -2027.68]],
    doors: [
      { on: [[906.55, -2036.99], [902.57, -2030.53]], s: 3.79, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // A house of two storeys on the Arbaweg under a saddle roof (eaves 62.9, ridge 65.9; batch 6 of 11/1754/1028; dark in
    // the aerial photograph). No photograph (the web search for it found other houses only): cream render, brown shutters,
    // dark logs on its top storey and a timber balcony to the south are guessed.
    id: 'w127047416', name: 'the house at Arbaweg 1',
    exclude: [{ x: 921.1, z: -2048.9, r: 3 }],
    floor: 55.07, storey: 2.65, base: 54.02, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 60.37, colour: C.logs },
    parts: [
      { ring: [[928.39, -2049.48], [922.75, -2055.46], [913.81, -2047.02], [916.87, -2043.77], [918.28, -2045.1], [920.84, -2042.36]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [912.39, 62.89, -2047.06, 919.02, 65.91, -2051.94, 918.33, 65.91, -2052.67],
        [918.33, 65.91, -2052.67, 919.02, 65.91, -2051.94, 922.79, 63.53, -2056.87],
        [922.79, 63.53, -2056.87, 919.02, 65.91, -2051.94, 929.8, 63.53, -2049.44],
        [919.02, 65.91, -2051.94, 924.66, 65.91, -2045.96, 929.8, 63.53, -2049.44],
        [929.8, 63.53, -2049.44, 924.66, 65.91, -2045.96, 925.35, 65.91, -2045.23],
        [925.35, 65.91, -2045.23, 924.66, 65.91, -2045.96, 920.79, 63.59, -2040.94],
        [920.79, 63.59, -2040.94, 924.66, 65.91, -2045.96, 918.23, 63.6, -2043.68],
        [924.66, 65.91, -2045.96, 919.02, 65.91, -2051.94, 918.23, 63.6, -2043.68],
        [919.02, 65.91, -2051.94, 912.39, 62.89, -2047.06, 918.23, 63.6, -2043.68],
        [918.23, 63.6, -2043.68, 912.39, 62.89, -2047.06, 916.83, 62.89, -2042.36]
      ]
    }],
    outline: [[928.39, -2049.48], [922.75, -2055.46], [913.81, -2047.02], [916.87, -2043.77], [918.28, -2045.1], [920.84, -2042.36]],
    balconies: [
      { on: [[913.81, -2047.02], [916.87, -2043.77]], s0: 0.5, s1: 3.75, floors: [60.37], depth: 1.2, rail: 'timber' },
      { on: [[920.84, -2042.36], [928.39, -2049.48]], s0: 0.5, s1: 9.75, floors: [57.72, 60.37], depth: 1.2, rail: 'timber' },
      { on: [[920.84, -2042.36], [928.39, -2049.48]], s0: 4.25, s1: 6.25, floors: [63.02], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[920.84, -2042.36], [928.39, -2049.48]], s: 5.19, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[920.13, -2049.45, 66.81]]
  },
  {
    // A low annex of 1991 by the lane below the Tschuggenstrasse under a roof of a gentle pitch (61.8–61.9; batch 1 of
    // 11/1754/1027). No photograph (the web search for it found other houses only): white render, two brown garage doors
    // and a dark eaves board are guessed.
    id: 'w127047350', name: 'the annex at Tschuggenstrasse 10.2',
    exclude: [{ x: 925.7, z: -1998.6, r: 3 }],
    floor: 55.67, storey: 2.98, base: 54.62, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[925.14, -1992.1], [931.5, -2001.27], [919.85, -1995.77]], top: 61.76 },
      { ring: [[919.85, -1995.77], [931.5, -2001.27], [926.21, -2004.94]], top: 61.94 }
    ],
    roofs: [],
    outline: [[931.5, -2001.27], [926.21, -2004.94], [919.85, -1995.77], [925.14, -1992.1]],
    cornice: { out: 0.4, thick: 0.25, colour: [0.11, 0.06, 0.032] },
    doors: [
      { on: [[926.21, -2004.94], [919.85, -1995.77]], s: 2.79, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true },
      { on: [[926.21, -2004.94], [919.85, -1995.77]], s: 8.37, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true }
    ]
  },
  {
    // A flat-roofed block of four storeys over the Dorfstrasse (tops 19.95 and, set back, 22.4; batch 1 of 11/1754/1026)
    // with two low wings, the one to the east OpenStreetMap's w1526385233 (7.6), the one to the south-west 6.7. No
    // photograph (the web search for it found other houses only): white render, dark frames, a grey eaves slab and light
    // metal balconies to the south-west are guessed.
    id: 'w117012243', name: 'the house at Dorfstrasse 16',
    exclude: [{ x: 933.4, z: -1806, r: 3 }],
    floor: 1.35, storey: 3.05, base: 0.3, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    also: ['w1526385233'],
    parts: [
      { ring: [[923.68, -1810.23], [932.22, -1805.21], [935.56, -1810.9], [928.73, -1814.91], [929.31, -1815.91], [926.55, -1817.54], [924.11, -1813.38], [925.16, -1812.76]], top: 22.41, railing: [0.2, 0.25, 0.27] },
      { ring: [[931.48, -1800.64], [937.86, -1811.49], [926.59, -1818.11], [920.22, -1807.25]], top: 19.95 },
      { ring: [[935.49, -1807.45], [945.03, -1800.31], [949.26, -1806.18], [938.08, -1814.54], [936.43, -1812.33]], top: 7.56 },
      { ring: [[921.52, -1806.49], [931.3, -1800.74], [931, -1800.28], [934.07, -1798.3], [930.93, -1793.44], [926.45, -1796.34], [925.56, -1794.92], [917.67, -1800.53]], top: 6.71 }
    ],
    roofs: [],
    outline: [[931.48, -1800.64], [935.49, -1807.45], [945.03, -1800.31], [949.26, -1806.18], [938.08, -1814.54], [936.43, -1812.33], [926.59, -1818.11], [920.22, -1807.25], [921.52, -1806.49], [917.67, -1800.53], [925.56, -1794.92], [926.45, -1796.34], [930.93, -1793.44], [934.07, -1798.3], [931, -1800.28], [931.3, -1800.74]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[935.49, -1807.45], [945.03, -1800.31]], s0: 0.5, s1: 11.25, floors: [4.4], depth: 1.4, rail: 'metal' }
    ],
    doors: [
      { on: [[945.03, -1800.31], [949.26, -1806.18]], s: 3.62, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house of two storeys on the Arbaweg under a saddle roof (eaves 63.7, ridge 66.9; batch 3 of 11/1754/1028; brown in
    // the aerial photograph). No photograph (the web search for it found other houses only): white render, green shutters,
    // dark logs on its top storey and a carved balcony to the south are guessed.
    id: 'w221104955', name: 'the house at Arbaweg 3',
    exclude: [{ x: 934.5, z: -2069.6, r: 3 }],
    floor: 56.29, storey: 2.65, base: 55.24, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 61.59, colour: C.logs },
    parts: [
      { ring: [[936.35, -2062.71], [940.86, -2072.6], [932.63, -2076.35], [928.13, -2066.46]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [926.8, 63.73, -2065.97, 932.15, 66.9, -2064.63, 932.14, 63.73, -2077.68],
        [932.15, 66.9, -2064.63, 936.66, 66.9, -2074.52, 932.14, 63.73, -2077.68],
        [932.14, 63.73, -2077.68, 936.66, 66.9, -2074.52, 937.07, 66.9, -2075.43],
        [937.07, 66.9, -2075.43, 936.66, 66.9, -2074.52, 942.18, 64.48, -2073.1],
        [942.18, 64.48, -2073.1, 936.66, 66.9, -2074.52, 936.85, 64.48, -2061.39],
        [936.66, 66.9, -2074.52, 932.15, 66.9, -2064.63, 936.85, 64.48, -2061.39],
        [936.85, 64.48, -2061.39, 932.15, 66.9, -2064.63, 931.74, 66.9, -2063.72],
        [932.15, 66.9, -2064.63, 926.8, 63.73, -2065.97, 931.74, 66.9, -2063.72]
      ]
    }],
    outline: [[936.35, -2062.71], [940.86, -2072.6], [932.63, -2076.35], [928.13, -2066.46]],
    balconies: [
      { on: [[928.13, -2066.46], [936.35, -2062.71]], s0: 3, s1: 8.5, floors: [58.94], depth: 1.2, rail: 'carved' },
      { on: [[928.13, -2066.46], [936.35, -2062.71]], s0: 0.5, s1: 8.5, floors: [61.59], depth: 1.2, rail: 'carved' }
    ],
    doors: [
      { on: [[936.35, -2062.71], [940.86, -2072.6]], s: 5.43, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[934.39, -2071.7, 67.8]]
  },
  {
    // A house of 1960 on the Arbaweg under a saddle roof (eaves 61.4, ridge 66.1; batch 11 of 11/1754/1029) with a
    // flat-roofed annex on its north (63.8; batch 9, which OpenStreetMap leaves out: it touches the house and is taken
    // in). No photograph (the web search for it found other houses only): pale pink render, white shutters, dark logs on
    // its top storey and a timber balcony are guessed.
    id: 'w127047360', name: 'the house at Arbaweg 7',
    exclude: [{ x: 936.9, z: -2163.7, r: 3 }, { x: 937.4, z: -2157.8, r: 3 }],
    floor: 56.05, storey: 2.65, base: 55, colour: C.palePink, shutters: SHUTTERS.white, bay: 1, plinth: 0.35,
    timber: { from: 58.7, colour: C.logs },
    parts: [
      { ring: [[933.2, -2160.58], [933.48, -2162.1], [930.19, -2162.65], [930.73, -2168.33], [933.69, -2167.82], [933.8, -2168.33], [943.55, -2164.63], [942.06, -2159.76], [941.73, -2159.8], [941.58, -2159.01]], roof: 0 },
      { ring: [[934.22, -2155.85], [934.75, -2160.42], [940.52, -2159.7], [939.99, -2155.18]], top: 63.77 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [934.21, 66.11, -2160.49, 941.68, 65.98, -2159.56, 933.99, 65.64, -2161.76],
        [930.5, 63.23, -2168.62, 929.92, 65.64, -2162.44, 933.49, 63.23, -2168.1],
        [929.92, 65.64, -2162.44, 933.44, 65.64, -2161.85, 933.49, 63.23, -2168.1],
        [933.44, 65.64, -2161.85, 933.99, 65.64, -2161.76, 933.49, 63.23, -2168.1],
        [933.61, 63.01, -2168.67, 933.49, 63.23, -2168.1, 943.86, 63.83, -2164.78],
        [933.49, 63.23, -2168.1, 933.99, 65.64, -2161.76, 943.86, 63.83, -2164.78],
        [933.99, 65.64, -2161.76, 941.68, 65.98, -2159.56, 943.86, 63.83, -2164.78],
        [941.68, 65.98, -2159.56, 942.24, 65.97, -2159.49, 943.86, 63.83, -2164.78],
        [933.49, 63.42, -2162.1, 933.24, 63.41, -2162.14, 933.44, 63.13, -2161.85],
        [933.24, 63.41, -2162.14, 932.91, 61.35, -2160.38, 933.44, 63.13, -2161.85],
        [933.99, 63.14, -2161.76, 933.44, 63.13, -2161.85, 934.21, 61.75, -2160.49],
        [933.44, 63.13, -2161.85, 932.91, 61.35, -2160.38, 934.21, 61.75, -2160.49],
        [935.25, 61.82, -2160.36, 934.21, 61.75, -2160.49, 935.23, 61.64, -2160.2],
        [935.23, 61.64, -2160.2, 934.21, 61.75, -2160.49, 935.2, 61.35, -2159.95],
        [934.21, 61.75, -2160.49, 932.91, 61.35, -2160.38, 935.2, 61.35, -2159.95],
        [940.02, 62.16, -2159.76, 939.97, 61.64, -2159.31, 941.68, 62.28, -2159.56],
        [941.73, 62.57, -2159.8, 941.68, 62.28, -2159.56, 941.98, 62.59, -2159.77],
        [941.98, 62.59, -2159.77, 941.68, 62.28, -2159.56, 941.78, 61.35, -2158.72],
        [941.68, 62.28, -2159.56, 939.97, 61.64, -2159.31, 941.78, 61.35, -2158.72],
        [939.97, 61.64, -2159.31, 939.94, 61.35, -2159.06, 941.78, 61.35, -2158.72]
      ]
    }],
    steps: [
      [940.02, 62.16, -2159.76, 941.68, 62.28, -2159.56, 940.02, 64.05, -2159.76],
      [941.68, 62.28, -2159.56, 941.68, 65.98, -2159.56, 940.02, 64.05, -2159.76],
      [941.68, 65.98, -2159.56, 934.21, 66.11, -2160.49, 940.02, 64.05, -2159.76],
      [940.02, 64.05, -2159.76, 934.21, 66.11, -2160.49, 935.25, 64.06, -2160.36],
      [935.25, 61.82, -2160.36, 935.25, 64.06, -2160.36, 934.21, 61.75, -2160.49],
      [935.25, 64.06, -2160.36, 934.21, 66.11, -2160.49, 934.21, 61.75, -2160.49],
      [934.21, 61.75, -2160.49, 934.21, 66.11, -2160.49, 933.99, 63.14, -2161.76],
      [934.21, 66.11, -2160.49, 933.99, 65.64, -2161.76, 933.99, 63.14, -2161.76],
      [933.99, 65.64, -2161.76, 933.44, 65.64, -2161.85, 933.99, 63.14, -2161.76],
      [933.99, 63.14, -2161.76, 933.44, 65.64, -2161.85, 933.44, 63.13, -2161.85]
    ],
    outline: [[941.58, -2159.01], [941.73, -2159.8], [942.06, -2159.76], [943.55, -2164.63], [933.8, -2168.33], [933.69, -2167.82], [930.73, -2168.33], [930.19, -2162.65], [933.48, -2162.1], [933.2, -2160.58], [934.74, -2160.29], [934.22, -2155.85], [939.99, -2155.18], [940.46, -2159.22]],
    balconies: [
      { on: [[934.22, -2155.85], [939.99, -2155.18]], s0: 0.5, s1: 5.25, floors: [58.7, 61.35], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[942.06, -2159.76], [943.55, -2164.63]], s: 2.55, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[934.21, -2160.49, 67.01]]
  },
  {
    // The Chesetta on the Arbaweg, a storey and an attic under a saddle roof (eaves 63.4, ridge 66.5; batch 10 of
    // 11/1754/1028). The web search for the Arbaweg's named houses found one holiday chalet again and again (cream render,
    // a top storey of dark logs, dark green shutters, a brown roof, the lake below): it may be this one or a neighbour
    // (not sure, no address on the photographs); its look is taken for the Chesetta, the sides are guessed.
    id: 'w127047365', name: 'Chesetta (Arbaweg 5)',
    exclude: [{ x: 938.5, z: -2090.5, r: 3 }],
    floor: 56.35, storey: 3.3, base: 55.3, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 59.65, colour: C.logs },
    parts: [
      { ring: [[942.11, -2084.46], [943.97, -2094.86], [934.93, -2096.48], [933.08, -2086.07]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [934.53, 63.36, -2097.06, 938.97, 66.47, -2095.76, 939.06, 66.47, -2096.25],
        [939.06, 66.47, -2096.25, 938.97, 66.47, -2095.76, 944.55, 64.04, -2095.27],
        [944.55, 64.04, -2095.27, 938.97, 66.47, -2095.76, 942.52, 64.04, -2083.88],
        [938.97, 66.47, -2095.76, 937.11, 66.47, -2085.35, 942.52, 64.04, -2083.88],
        [942.52, 64.04, -2083.88, 937.11, 66.47, -2085.35, 937.03, 66.47, -2084.86],
        [937.03, 66.47, -2084.86, 937.11, 66.47, -2085.35, 932.5, 63.36, -2085.66],
        [937.11, 66.47, -2085.35, 938.97, 66.47, -2095.76, 932.5, 63.36, -2085.66],
        [938.97, 66.47, -2095.76, 934.53, 63.36, -2097.06, 932.5, 63.36, -2085.66]
      ]
    }],
    outline: [[942.11, -2084.46], [943.97, -2094.86], [934.93, -2096.48], [933.08, -2086.07]],
    balconies: [
      { on: [[933.08, -2086.07], [942.11, -2084.46]], s0: 3.5, s1: 8.5, floors: [59.65], depth: 1.2, rail: 'timber' },
      { on: [[933.08, -2086.07], [942.11, -2084.46]], s0: 2.75, s1: 6.5, floors: [62.95], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[942.11, -2084.46], [943.97, -2094.86]], s: 5.28, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[937.46, -2092.42, 67.37]]
  },
  {
    // A block of flats of 1969 (three storeys) at the end of the Arbaweg, flat-roofed (tops 70.2, 69.3 and 67.9; batches
    // 8, 0 and 7 of 11/1754/1029; flat in the aerial photograph). No photograph (the web search for it found other houses
    // only): ochre render, brown shutters, a dark eaves slab and balconies of brown boards on white slabs are guessed.
    id: 'w127047395', name: 'the flats at Arbaweg 9',
    exclude: [{ x: 957.9, z: -2204.8, r: 3 }, { x: 964.6, z: -2199.9, r: 3 }, { x: 965.1, z: -2204.2, r: 3 }],
    floor: 58.54, storey: 2.85, base: 57.49, colour: C.ochre, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[962.42, -2201.65], [963.18, -2201.64], [963.16, -2200.04], [952.5, -2200.18], [952.63, -2209.44], [963.28, -2209.3], [963.24, -2206.3], [962.48, -2206.31]], top: 70.22 },
      { ring: [[961.46, -2197.99], [961.49, -2200.56], [962.66, -2200.55], [962.67, -2201.15], [962, -2201.16], [961.92, -2201.22], [961.92, -2201.88], [967.6, -2201.8], [967.54, -2197.9]], top: 67.93 },
      { ring: [[961.92, -2201.88], [961.99, -2206.53], [968.2, -2206.44], [968.14, -2201.79]], top: 69.32 }
    ],
    roofs: [],
    outline: [[963.24, -2206.51], [963.28, -2209.3], [952.63, -2209.44], [952.5, -2200.18], [961.48, -2200.06], [961.46, -2197.99], [967.54, -2197.9], [967.6, -2201.8], [968.14, -2201.79], [968.2, -2206.44]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[952.5, -2200.18], [963.16, -2200.04]], s0: 5, s1: 8.75, floors: [61.39], depth: 1.4, rail: 'timberWhite' },
      { on: [[952.5, -2200.18], [963.16, -2200.04]], s0: 0.5, s1: 8.75, floors: [64.24, 67.09], depth: 1.4, rail: 'timberWhite' },
      { on: [[961.46, -2197.99], [967.54, -2197.9]], s0: 0.5, s1: 5.5, floors: [61.39, 64.24], depth: 1.4, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[952.5, -2200.18], [963.16, -2200.04]], s: 5.33, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The Chesa Surlej (three storeys) by the Arbaweg under two saddle roofs (batches 16 and 5 of 11/1754/1028; the lower
    // one on the south also holds OpenStreetMap's w1526307044: one house here). No photograph (the web search for it found
    // other houses only): white render, green shutters, dark logs on its top storey and carved balconies are guessed.
    id: 'w127047423', name: 'Chesa Surlej (Arbaweg 4)',
    exclude: [{ x: 984.8, z: -2119.3, r: 3 }, { x: 983.6, z: -2124, r: 3 }],
    floor: 57.46, storey: 2.65, base: 56.41, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1526307044'],
    timber: { from: 62.76, colour: C.logs },
    parts: [
      { ring: [[979.43, -2115.39], [979.32, -2122.92], [990.2, -2123.08], [990.31, -2115.55]], roof: 0 },
      { ring: [[979.76, -2122.92], [979.69, -2127.26], [987.39, -2127.38], [987.46, -2123.04]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [983.75, 67.73, -2122.98, 983.86, 67.73, -2115.45, 991.32, 64.69, -2114.57],
        [991.32, 64.69, -2114.57, 983.86, 67.73, -2115.45, 983.88, 67.73, -2114.45],
        [983.88, 67.73, -2114.45, 983.86, 67.73, -2115.45, 978.45, 65.39, -2114.37],
        [983.86, 67.73, -2115.45, 983.75, 67.73, -2122.98, 978.45, 65.39, -2114.37],
        [978.45, 65.39, -2114.37, 983.75, 67.73, -2122.98, 978.31, 65.39, -2123.9],
        [978.31, 65.39, -2123.9, 983.75, 67.73, -2122.98, 983.74, 67.73, -2123.98],
        [983.74, 67.73, -2123.98, 983.75, 67.73, -2122.98, 991.18, 64.69, -2124.09],
        [983.75, 67.73, -2122.98, 991.32, 64.69, -2114.57, 991.18, 64.69, -2124.09]
      ]
    }, {
      skin: 'roof',
      tris: [
        [987.46, 64.76, -2123.04, 983.62, 66.29, -2127.32, 983.69, 66.29, -2122.98],
        [983.69, 66.29, -2122.98, 983.62, 66.29, -2127.32, 979.76, 64.76, -2122.92],
        [979.37, 64.59, -2119.48, 979.32, 64.59, -2122.92, 978.81, 64.37, -2119.47],
        [978.81, 64.37, -2119.47, 979.32, 64.59, -2122.92, 978.68, 64.37, -2128.25],
        [979.32, 64.59, -2122.92, 979.76, 64.76, -2122.92, 978.68, 64.37, -2128.25],
        [979.76, 64.76, -2122.92, 983.62, 66.29, -2127.32, 978.68, 64.37, -2128.25],
        [978.68, 64.37, -2128.25, 983.62, 66.29, -2127.32, 983.61, 66.29, -2128.32],
        [983.61, 66.29, -2128.32, 983.62, 66.29, -2127.32, 988.38, 64.35, -2128.39],
        [983.62, 66.29, -2127.32, 987.46, 64.76, -2123.04, 988.38, 64.35, -2128.39],
        [987.46, 64.76, -2123.04, 988.46, 64.35, -2123.05, 988.38, 64.35, -2128.39]
      ]
    }],
    outline: [[990.31, -2115.55], [990.2, -2123.08], [987.46, -2123.04], [987.39, -2127.38], [979.69, -2127.26], [979.76, -2122.93], [979.32, -2122.92], [979.43, -2115.39]],
    balconies: [
      { on: [[979.43, -2115.39], [990.31, -2115.55]], s0: 0.5, s1: 10.25, floors: [60.11, 62.76], depth: 1.2, rail: 'carved' }
    ],
    doors: [
      { on: [[990.31, -2115.55], [990.2, -2123.08]], s: 3.77, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[984.56, -2124.86, 67.19]]
  },
  {
    // A house of 1963 (three storeys) on the Arbaweg under three saddle roofs (batches 6, 2 and 10 of 11/1754/1029). No
    // photograph (the web search for it found other houses only): cream render, brown shutters, dark logs on its top
    // storey and timber balconies are guessed.
    id: 'w127047396', name: 'the house at Arbaweg 11',
    exclude: [{ x: 990.7, z: -2164.1, r: 3 }, { x: 986.4, z: -2166.7, r: 3 }, { x: 993.4, z: -2168.3, r: 3 }],
    floor: 55.79, storey: 2.94, base: 54.74, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 61.67, colour: C.logs },
    parts: [
      { ring: [[990.54, -2169.07], [990.11, -2170.28], [987.63, -2169.4], [987.15, -2170.86], [980.94, -2168.68], [983.12, -2162.47], [990.66, -2165.11]], roof: 0 },
      { ring: [[990.28, -2169.79], [995.33, -2171.56], [997.06, -2166.65], [992.58, -2165.07]], roof: 0 },
      { ring: [[988.32, -2164.29], [988.83, -2162.86], [993, -2164.32], [992.72, -2165.12]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [991.24, 67.52, -2163.44, 991.16, 67.52, -2163.68, 988.67, 66.09, -2162.54],
        [988.08, 66.09, -2164.21, 988.67, 66.09, -2162.54, 988.32, 66.23, -2164.29],
        [988.32, 66.23, -2164.29, 988.67, 66.09, -2162.54, 989.53, 66.89, -2164.72],
        [988.67, 66.09, -2162.54, 991.16, 67.52, -2163.68, 989.53, 66.89, -2164.72],
        [991.16, 67.52, -2163.68, 990.99, 67.52, -2164.17, 989.53, 66.89, -2164.72],
        [989.53, 66.89, -2164.72, 990.99, 67.52, -2164.17, 990.66, 67.52, -2165.11],
        [990.66, 67.52, -2165.11, 990.99, 67.52, -2164.17, 991.65, 66.89, -2165.46],
        [991.65, 66.89, -2165.46, 990.99, 67.52, -2164.17, 992.58, 66.46, -2165.07],
        [990.99, 67.52, -2164.17, 991.16, 67.52, -2163.68, 992.58, 66.46, -2165.07],
        [992.72, 66.37, -2165.12, 992.58, 66.46, -2165.07, 992.76, 66.37, -2164.99],
        [992.76, 66.37, -2164.99, 992.58, 66.46, -2165.07, 992.83, 66.37, -2164.81],
        [992.58, 66.46, -2165.07, 991.16, 67.52, -2163.68, 992.83, 66.37, -2164.81],
        [991.16, 67.52, -2163.68, 991.24, 67.52, -2163.44, 992.83, 66.37, -2164.81],
        [993.06, 66.22, -2164.9, 992.83, 66.37, -2164.81, 993.32, 66.22, -2164.17],
        [992.83, 66.37, -2164.81, 991.24, 67.52, -2163.44, 993.32, 66.22, -2164.17],
        [992.83, 64.61, -2164.81, 993.06, 64.46, -2164.9, 992.76, 64.61, -2164.99],
        [992.72, 64.61, -2165.12, 992.76, 64.61, -2164.99, 992.95, 64.46, -2165.2],
        [992.76, 64.61, -2164.99, 993.06, 64.46, -2164.9, 992.95, 64.46, -2165.2],
        [979.66, 64.3, -2169.29, 985.11, 67.86, -2170.14, 984.78, 67.86, -2171.09],
        [984.78, 67.86, -2171.09, 985.11, 67.86, -2170.14, 987.78, 65.98, -2172.14],
        [987.78, 65.98, -2172.14, 985.11, 67.86, -2170.14, 988.26, 66, -2170.68],
        [991.23, 64.46, -2170.12, 990.73, 64.46, -2171.55, 990.94, 64.64, -2170.02],
        [990.73, 64.46, -2171.55, 988.26, 66, -2170.68, 990.94, 64.64, -2170.02],
        [990.94, 64.64, -2170.02, 988.26, 66, -2170.68, 990.54, 65.05, -2169.07],
        [990.54, 65.05, -2169.07, 988.26, 66, -2170.68, 989.41, 66.2, -2166.41],
        [988.26, 66, -2170.68, 985.11, 67.86, -2170.14, 989.41, 66.2, -2166.41],
        [985.11, 67.86, -2170.14, 987.29, 67.86, -2163.93, 989.41, 66.2, -2166.41],
        [991.65, 65.13, -2165.46, 989.41, 66.2, -2166.41, 990.66, 65.76, -2165.11],
        [989.41, 66.2, -2166.41, 987.29, 67.86, -2163.93, 990.66, 65.76, -2165.11],
        [990.99, 65.76, -2164.17, 990.66, 65.76, -2165.11, 987.62, 67.86, -2162.99],
        [990.66, 65.76, -2165.11, 987.29, 67.86, -2163.93, 987.62, 67.86, -2162.99],
        [987.62, 67.86, -2162.99, 987.29, 67.86, -2163.93, 982.5, 64.3, -2161.19],
        [987.29, 67.86, -2163.93, 985.11, 67.86, -2170.14, 982.5, 64.3, -2161.19],
        [985.11, 67.86, -2170.14, 979.66, 64.3, -2169.29, 982.5, 64.3, -2161.19],
        [989.3, 65.16, -2164.35, 989.53, 65.34, -2164.72, 989.21, 65.34, -2164.6],
        [995.64, 64.58, -2172.2, 996.3, 66.4, -2168.82, 996.77, 66.4, -2168.99],
        [996.77, 66.4, -2168.99, 996.3, 66.4, -2168.82, 997.7, 64.58, -2166.34],
        [992.88, 64.58, -2164.65, 997.7, 64.58, -2166.34, 992.76, 64.81, -2164.99],
        [997.7, 64.58, -2166.34, 996.3, 66.4, -2168.82, 992.76, 64.81, -2164.99],
        [992.76, 64.81, -2164.99, 996.3, 66.4, -2168.82, 992.58, 64.9, -2165.07],
        [992.58, 64.9, -2165.07, 996.3, 66.4, -2168.82, 991.65, 65.34, -2165.46],
        [991.65, 65.34, -2165.46, 996.3, 66.4, -2168.82, 989.41, 66.4, -2166.41],
        [989.41, 66.4, -2166.41, 996.3, 66.4, -2168.82, 990.54, 65.26, -2169.07],
        [996.3, 66.4, -2168.82, 995.64, 64.58, -2172.2, 990.54, 65.26, -2169.07],
        [990.54, 65.26, -2169.07, 995.64, 64.58, -2172.2, 990.28, 64.85, -2169.79],
        [990.28, 64.85, -2169.79, 995.64, 64.58, -2172.2, 990.12, 64.58, -2170.26]
      ]
    }],
    outline: [[990.54, -2169.07], [990.3, -2169.76], [992.57, -2165.09], [988.32, -2164.29], [988.83, -2162.86], [993, -2164.32], [992.72, -2165.12], [997.06, -2166.65], [995.33, -2171.56], [990.28, -2169.79], [990.11, -2170.28], [987.63, -2169.4], [987.15, -2170.86], [980.94, -2168.68], [983.12, -2162.47], [990.66, -2165.11]],
    balconies: [
      { on: [[983.12, -2162.47], [990.66, -2165.11]], s0: 0.5, s1: 5.5, floors: [61.67], depth: 1.2, rail: 'timber' },
      { on: [[983.12, -2162.47], [990.66, -2165.11]], s0: 3.25, s1: 5.5, floors: [64.61], depth: 1.2, rail: 'timber' },
      { on: [[992.58, -2165.07], [997.06, -2166.65]], s0: 0.75, s1: 4.25, floors: [58.73], depth: 1.2, rail: 'timber' },
      { on: [[992.58, -2165.07], [997.06, -2166.65]], s0: 0.5, s1: 4.25, floors: [61.67], depth: 1.2, rail: 'timber' },
      { on: [[988.83, -2162.86], [993, -2164.32]], s0: 0.5, s1: 3.75, floors: [61.67], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[983.12, -2162.47], [990.66, -2165.11]], s: 2.5, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[984.92, -2167.96, 68.76]]
  },
  {
    // A block of flats of 1962 (three storeys) on the slope above the Seewerstrasse under a grey saddle roof (eaves 55.2,
    // ridge 59.4; batch 15 of 11/1754/1028). No photograph (the web search for it found other houses only): white render,
    // brown shutters, larch on its top storey and timber balconies are guessed.
    id: 'w127047347', name: 'the flats at Seewerstrasse 6',
    exclude: [{ x: 994.5, z: -2058.8, r: 3 }],
    floor: 47.59, storey: 2.65, base: 46.54, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 52.89, colour: C.larch },
    parts: [
      { ring: [[998.58, -2052.33], [1002, -2059.95], [990.39, -2065.15], [986.97, -2057.52]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [992.88, 59.41, -2053.78, 993.29, 59.41, -2054.7, 985.65, 55.22, -2057.02],
        [985.65, 55.22, -2057.02, 993.29, 59.41, -2054.7, 989.88, 55.22, -2066.47],
        [993.29, 59.41, -2054.7, 996.7, 59.41, -2062.32, 989.88, 55.22, -2066.47],
        [989.88, 55.22, -2066.47, 996.7, 59.41, -2062.32, 997.11, 59.41, -2063.24],
        [997.11, 59.41, -2063.24, 996.7, 59.41, -2062.32, 1003.32, 55.47, -2060.46],
        [996.7, 59.41, -2062.32, 993.29, 59.41, -2054.7, 1003.32, 55.47, -2060.46],
        [1003.32, 55.47, -2060.46, 993.29, 59.41, -2054.7, 999.09, 55.47, -2051.01],
        [993.29, 59.41, -2054.7, 992.88, 59.41, -2053.78, 999.09, 55.47, -2051.01]
      ]
    }],
    outline: [[998.58, -2052.33], [1002, -2059.95], [990.39, -2065.15], [986.97, -2057.52]],
    balconies: [
      { on: [[986.97, -2057.52], [998.58, -2052.33]], s0: 4, s1: 12, floors: [50.24], depth: 1.3, rail: 'timber' },
      { on: [[986.97, -2057.52], [998.58, -2052.33]], s0: 0.5, s1: 12, floors: [52.89], depth: 1.3, rail: 'timber' },
      { on: [[986.97, -2057.52], [998.58, -2052.33]], s0: 4.5, s1: 9.25, floors: [55.54], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[998.58, -2052.33], [1002, -2059.95]], s: 4.18, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[995.18, -2056.72, 60.31]]
  },
  {
    // A flat-roofed house of 1960 on the Arbaweg (tops 65.0 and, its lower east part, 62.1; batch 12 of 11/1754/1029; a
    // pale flat roof in the aerial photograph). No photograph (the web search for it found other houses only): broken
    // white render, green shutters, a pale eaves slab and light metal balconies are guessed.
    id: 'w127047376', name: 'the house at Arbaweg 8',
    exclude: [{ x: 996.1, z: -2142.4, r: 3 }],
    floor: 54.63, storey: 3.3, base: 53.58, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[993.35, -2138.96], [1003.29, -2135.83], [1005.71, -2143.52], [1001.92, -2144.62], [999.76, -2137.77], [993.59, -2139.71]], top: 62.08 },
      { ring: [[986.44, -2141.96], [999.76, -2137.77], [1001.92, -2144.62], [988.6, -2148.82]], top: 64.97 }
    ],
    roofs: [],
    outline: [[986.44, -2141.96], [993.59, -2139.71], [993.35, -2138.96], [1003.29, -2135.83], [1005.71, -2143.52], [1001.92, -2144.62], [988.6, -2148.82]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[986.44, -2141.96], [999.76, -2137.77]], s0: 0.5, s1: 7.25, floors: [61.23], depth: 1.3, rail: 'metal' }
    ],
    doors: [
      { on: [[986.44, -2141.96], [999.76, -2137.77]], s: 6.98, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // An old house (the register: 1900) on the steep slope between the Arbaweg and the Seewerstrasse under a saddle roof
    // (eaves 60.8, ridge 63.3; batch 12 of 11/1754/1028), the ground 10 m lower on its south than on its north. No
    // photograph (the web search for it found other houses only): cream render, green shutters, dark logs on its top
    // storey and carved balconies are guessed.
    id: 'w221104956', name: 'the house at Arbaweg 2a',
    exclude: [{ x: 1008.5, z: -2083, r: 3 }],
    floor: 46.25, storey: 2.92, base: 45.2, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 57.93, colour: C.logs },
    parts: [
      { ring: [[1015.47, -2084.09], [1007.6, -2090.74], [1001.73, -2083.79], [1001.17, -2080.73], [1007.86, -2075.08]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1007.48, 60.82, -2092.15, 1011.55, 63.26, -2087.4, 1012.19, 63.26, -2088.17],
        [1012.19, 63.26, -2088.17, 1011.55, 63.26, -2087.4, 1016.88, 61.01, -2084.21],
        [1011.55, 63.26, -2087.4, 1003.94, 63.26, -2078.39, 1016.88, 61.01, -2084.21],
        [1016.88, 61.01, -2084.21, 1003.94, 63.26, -2078.39, 1007.98, 61.01, -2073.67],
        [1007.98, 61.01, -2073.67, 1003.94, 63.26, -2078.39, 1003.29, 63.26, -2077.63],
        [1003.29, 63.26, -2077.63, 1003.94, 63.26, -2078.39, 1000.08, 61.6, -2080.34],
        [1000.08, 61.6, -2080.34, 1003.94, 63.26, -2078.39, 1000.8, 60.82, -2084.23],
        [1003.94, 63.26, -2078.39, 1011.55, 63.26, -2087.4, 1000.8, 60.82, -2084.23],
        [1011.55, 63.26, -2087.4, 1007.48, 60.82, -2092.15, 1000.8, 60.82, -2084.23]
      ]
    }],
    outline: [[1015.47, -2084.09], [1007.6, -2090.74], [1001.73, -2083.79], [1001.17, -2080.73], [1007.86, -2075.08]],
    balconies: [
      { on: [[1001.17, -2080.73], [1007.86, -2075.08]], s0: 6, s1: 8.25, floors: [55.01], depth: 1.2, rail: 'carved' },
      { on: [[1001.17, -2080.73], [1007.86, -2075.08]], s0: 0.5, s1: 8.25, floors: [57.93], depth: 1.2, rail: 'carved' },
      { on: [[1007.86, -2075.08], [1015.47, -2084.09]], s0: 0.5, s1: 5.75, floors: [49.17], depth: 1.2, rail: 'carved' },
      { on: [[1007.86, -2075.08], [1015.47, -2084.09]], s0: 0.5, s1: 11.25, floors: [52.09, 55.01, 57.93], depth: 1.2, rail: 'carved' }
    ],
    doors: [
      { on: [[1001.73, -2083.79], [1001.17, -2080.73]], s: 1.56, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1008.39, -2085.06, 64.16]]
  },
  {
    // A house of 1983 against the south of Arbaweg 2a under a saddle roof (eaves 57.0, ridge 59.1; batch 18 of
    // 11/1754/1028) and its flat-roofed garage to the east (52.9; batch 11, which OpenStreetMap leaves out). No photograph
    // (the web search for it found other houses only): white render, brown shutters, dark logs on its top storey, a timber
    // balcony and garage doors to the road are guessed.
    id: 'w221104954', name: 'the house at Seewerstrasse 4a',
    exclude: [{ x: 1007.9, z: -2074.5, r: 3 }, { x: 1012.7, z: -2071.3, r: 3 }],
    floor: 46.44, storey: 2.65, base: 45.39, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 54.39, colour: C.logs },
    parts: [
      { ring: [[1012, -2079.98], [1014.7, -2077.67], [1007.82, -2069.63], [1006.42, -2070.8], [1005.93, -2070.21], [1000.99, -2074.44], [1004.19, -2078.18]], roof: 0 },
      { ring: [[1006.76, -2069.68], [1007.18, -2070.17], [1007.82, -2069.63], [1014.23, -2077.11], [1018.59, -2073.38], [1011.75, -2065.4]], top: 52.85 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1008.35, 59.1, -2075.66, 1011.02, 59.1, -2073.37, 1012, 57.28, -2079.98],
        [1012.64, 56.95, -2080.75, 1012, 57.28, -2079.98, 1016.11, 56.95, -2077.78],
        [1012, 57.28, -2079.98, 1011.02, 59.1, -2073.37, 1016.11, 56.95, -2077.78],
        [1016.11, 56.95, -2077.78, 1011.02, 59.1, -2073.37, 1011.78, 59.1, -2072.72],
        [1011.78, 59.1, -2072.72, 1011.02, 59.1, -2073.37, 1007.94, 57.47, -2068.23],
        [1007.94, 57.47, -2068.23, 1011.02, 59.1, -2073.37, 1006.54, 57.47, -2069.4],
        [1006.03, 57.25, -2068.81, 1006.54, 57.47, -2069.4, 999.58, 57.25, -2074.33],
        [1003.42, 58.88, -2078.83, 999.58, 57.25, -2074.33, 1004.19, 58.88, -2078.18],
        [1004.19, 58.88, -2078.18, 999.58, 57.25, -2074.33, 1007.86, 58.89, -2075.08],
        [999.58, 57.25, -2074.33, 1006.54, 57.47, -2069.4, 1007.86, 58.89, -2075.08],
        [1006.54, 57.47, -2069.4, 1011.02, 59.1, -2073.37, 1007.86, 58.89, -2075.08],
        [1011.02, 59.1, -2073.37, 1008.35, 59.1, -2075.66, 1007.86, 58.89, -2075.08]
      ]
    }],
    outline: [[1004.19, -2078.18], [1000.99, -2074.44], [1005.93, -2070.21], [1006.42, -2070.8], [1007.18, -2070.17], [1006.76, -2069.68], [1011.75, -2065.4], [1018.59, -2073.38], [1014.23, -2077.11], [1014.7, -2077.67], [1012, -2079.98]],
    balconies: [
      { on: [[1000.99, -2074.44], [1005.93, -2070.21]], s0: 2.75, s1: 6, floors: [54.39], depth: 1.2, rail: 'timber' },
      { on: [[1011.75, -2065.4], [1018.59, -2073.38]], s0: 0.5, s1: 10, floors: [49.09], depth: 1.2, rail: 'timber' },
      { on: [[1006.76, -2069.68], [1011.75, -2065.4]], s0: 2, s1: 6, floors: [49.09], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[1011.75, -2065.4], [1018.59, -2073.38]], s: 5.26, w: 1.1, colour: [0.22, 0.11, 0.05] },
      { on: [[1011.75, -2065.4], [1018.59, -2073.38]], s: 2.63, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true },
      { on: [[1011.75, -2065.4], [1018.59, -2073.38]], s: 7.88, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true }
    ]
  },
  {
    // The Chalet Seelein, a storey and an attic under a saddle roof at the end of the Arbaweg (eaves 57.6, ridge 60.7;
    // batch 3 of 11/1754/1029). No photograph (the web search for it found other houses only): white render, a top storey
    // of brown logs, green shutters and a carved balcony are guessed.
    id: 'w127047402', name: 'Chalet Seelein (Arbaweg 13)',
    exclude: [{ x: 1013.1, z: -2178.1, r: 3 }],
    floor: 51.85, storey: 2.83, base: 50.8, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 54.68, colour: C.larch },
    parts: [
      { ring: [[1012.34, -2181.38], [1011.21, -2183.81], [1007.33, -2182], [1011.9, -2172.19], [1018.71, -2175.36], [1015.27, -2182.73]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [1019.7, 58.78, -2175, 1017.25, 60.74, -2178.49, 1011.53, 58.78, -2171.19],
        [1017.25, 60.74, -2178.49, 1010.44, 60.74, -2175.32, 1011.53, 58.78, -2171.19],
        [1011.53, 58.78, -2171.19, 1010.44, 60.74, -2175.32, 1009.76, 60.74, -2175],
        [1009.76, 60.74, -2175, 1010.44, 60.74, -2175.32, 1006.33, 57.58, -2182.36],
        [1011.57, 57.58, -2184.8, 1006.33, 57.58, -2182.36, 1012.7, 58.63, -2182.37],
        [1006.33, 57.58, -2182.36, 1010.44, 60.74, -2175.32, 1012.7, 58.63, -2182.37],
        [1010.44, 60.74, -2175.32, 1017.25, 60.74, -2178.49, 1012.7, 58.63, -2182.37],
        [1012.7, 58.63, -2182.37, 1017.25, 60.74, -2178.49, 1015.64, 58.63, -2183.72],
        [1015.64, 58.63, -2183.72, 1017.25, 60.74, -2178.49, 1017.93, 60.74, -2178.81],
        [1017.25, 60.74, -2178.49, 1019.7, 58.78, -2175, 1017.93, 60.74, -2178.81]
      ]
    }],
    outline: [[1012.34, -2181.38], [1011.21, -2183.81], [1007.33, -2182], [1011.9, -2172.19], [1018.71, -2175.36], [1015.27, -2182.73]],
    balconies: [
      { on: [[1011.9, -2172.19], [1018.71, -2175.36]], s0: 0.5, s1: 7, floors: [54.68], depth: 1.2, rail: 'carved' }
    ],
    doors: [
      { on: [[1007.33, -2182], [1011.9, -2172.19]], s: 5.41, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1013, -2175.52, 61.64]]
  },
  {
    // The house Marienburg (three storeys) on the slope above the Seewerstrasse under a saddle roof (eaves 57.0, ridge
    // 59.4; batch 13 of 11/1754/1028) with a paved terrace on its east (batch 0, at the ground). No photograph (the web
    // search for it found other houses only): pale pink render, green shutters and light metal balconies are guessed after
    // the old pensions of Davos Dorf.
    id: 'w127047342', name: 'Marienburg (Arbaweg 6)',
    exclude: [{ x: 1013.9, z: -2117.6, r: 3 }, { x: 1016.2, z: -2115.1, r: 3 }],
    floor: 45.73, storey: 2.81, base: 44.13, colour: C.palePink, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1019.13, -2112.15], [1020.72, -2120.63], [1008.53, -2122.91], [1006.94, -2114.44]], roof: 0 },
      { ring: [[1009.33, -2112.5], [1009.6, -2113.94], [1019.13, -2112.15], [1020.62, -2120.11], [1022.96, -2119.67], [1021.19, -2110.27]], top: 45.62, deck: true }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1019.92, 56.98, -2110.99, 1013.18, 59.42, -2113.27, 1012.99, 59.42, -2112.29],
        [1012.99, 59.42, -2112.29, 1013.18, 59.42, -2113.27, 1005.77, 57.38, -2113.65],
        [1005.77, 57.38, -2113.65, 1013.18, 59.42, -2113.27, 1007.73, 57.38, -2124.08],
        [1013.18, 59.42, -2113.27, 1014.77, 59.42, -2121.74, 1007.73, 57.38, -2124.08],
        [1007.73, 57.38, -2124.08, 1014.77, 59.42, -2121.74, 1014.96, 59.42, -2122.72],
        [1014.96, 59.42, -2122.72, 1014.77, 59.42, -2121.74, 1021.88, 56.98, -2121.42],
        [1014.77, 59.42, -2121.74, 1013.18, 59.42, -2113.27, 1021.88, 56.98, -2121.42],
        [1013.18, 59.42, -2113.27, 1019.92, 56.98, -2110.99, 1021.88, 56.98, -2121.42]
      ]
    }],
    outline: [[1019.13, -2112.15], [1020.72, -2120.63], [1008.53, -2122.91], [1006.94, -2114.44]],
    cornice: { out: 0.4, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[1006.94, -2114.44], [1019.13, -2112.15]], s0: 9.5, s1: 11.75, floors: [54.16], depth: 1.3, rail: 'metal' }
    ],
    doors: [
      { on: [[1008.53, -2122.91], [1006.94, -2114.44]], s: 4.31, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ],
    chimneys: [[1014.56, -2115.77, 60.32]]
  },
  {
    // The Casa Claere, a house of flats of 1967 above the Seewerstrasse under a grey saddle roof (eaves 52.1, ridge 54.6;
    // batch 5 of 11/1754/1029; grey-blue metal in the aerial photograph), and the flat-roofed garage east of it (46.6;
    // batch 8 of 11/1755/1029, which OpenStreetMap leaves out; its roof a forecourt in the aerial photograph). No
    // photograph (the web search for it found other houses only): white render, brown shutters, dark logs on its top
    // storey, timber balconies and a row of garage doors are guessed.
    id: 'w127047362', name: 'Casa Claere (Seewerstrasse 4)',
    exclude: [{ x: 1019.8, z: -2136.3, r: 3 }, { x: 1028.3, z: -2134.4, r: 3 }],
    floor: 42.54, storey: 2.9, base: 41.49, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 48.34, colour: C.logs },
    parts: [
      { ring: [[1025.8, -2140.39], [1015.65, -2142.24], [1013.8, -2132.08], [1023.94, -2130.23]], roof: 0 },
      { ring: [[1022.15, -2126.86], [1022.81, -2130.44], [1023.94, -2130.23], [1025.8, -2140.39], [1024.66, -2140.59], [1025.19, -2143.49], [1034.38, -2141.82], [1031.35, -2125.18]], top: 46.55 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1014.7, 54.61, -2137.02, 1024.85, 54.61, -2135.16, 1026.96, 52.11, -2141.19],
        [1026.96, 52.11, -2141.19, 1024.85, 54.61, -2135.16, 1025.83, 54.61, -2134.98],
        [1025.83, 54.61, -2134.98, 1024.85, 54.61, -2135.16, 1024.75, 52.3, -2129.07],
        [1024.85, 54.61, -2135.16, 1014.7, 54.61, -2137.02, 1024.75, 52.3, -2129.07],
        [1024.75, 52.3, -2129.07, 1014.7, 54.61, -2137.02, 1012.63, 52.3, -2131.27],
        [1012.63, 52.3, -2131.27, 1014.7, 54.61, -2137.02, 1013.71, 54.61, -2137.19],
        [1013.71, 54.61, -2137.19, 1014.7, 54.61, -2137.02, 1014.84, 52.11, -2143.4],
        [1014.7, 54.61, -2137.02, 1026.96, 52.11, -2141.19, 1014.84, 52.11, -2143.4]
      ]
    }],
    outline: [[1031.35, -2125.18], [1034.38, -2141.82], [1025.19, -2143.49], [1024.66, -2140.6], [1015.65, -2142.24], [1013.8, -2132.08], [1022.81, -2130.44], [1022.15, -2126.86]],
    doors: [
      { on: [[1031.35, -2125.18], [1034.38, -2141.82]], s: 8.46, w: 1.1, colour: [0.22, 0.11, 0.05] },
      { on: [[1031.35, -2125.18], [1034.38, -2141.82]], s: 2.11, w: 2.6, colour: [0.5, 0.5, 0.48], garage: true },
      { on: [[1031.35, -2125.18], [1034.38, -2141.82]], s: 6.34, w: 2.6, colour: [0.5, 0.5, 0.48], garage: true },
      { on: [[1031.35, -2125.18], [1034.38, -2141.82]], s: 10.57, w: 2.6, colour: [0.5, 0.5, 0.48], garage: true },
      { on: [[1031.35, -2125.18], [1034.38, -2141.82]], s: 14.8, w: 2.6, colour: [0.5, 0.5, 0.48], garage: true }
    ],
    chimneys: [[1021.75, -2136.64, 55.51]]
  },
  {
    // The Chalet au lune at the foot of the Arbaweg under a brown saddle roof (eaves 55.2, ridge 57.8; batch 1 of
    // 11/1755/1029) with a flat-roofed annex round its south (51.5; batch 6). No photograph (the web search for it found
    // other houses only): white render, brown shutters, dark logs on its top storey and a carved balcony are guessed.
    id: 'w127047351', name: 'Chalet au lune (Arbaweg 15)',
    exclude: [{ x: 1029.7, z: -2205.7, r: 3 }, { x: 1027.9, z: -2200.3, r: 3 }],
    floor: 45.94, storey: 2.9, base: 44.89, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 51.74, colour: C.logs },
    parts: [
      { ring: [[1032.22, -2201.44], [1034.83, -2201.07], [1035.92, -2208.71], [1024.57, -2210.32], [1023.49, -2202.67], [1023.94, -2202.61], [1024.56, -2207.04], [1032.85, -2205.87]], top: 51.52 },
      { ring: [[1031.1, -2193.52], [1022.82, -2194.69], [1024.56, -2207.04], [1032.85, -2205.87]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [1031.99, 57.8, -2199.84, 1023.71, 57.8, -2201.01, 1021.69, 55.2, -2193.84],
        [1021.69, 55.2, -2193.84, 1023.71, 57.8, -2201.01, 1022.72, 57.8, -2201.15],
        [1022.72, 57.8, -2201.15, 1023.71, 57.8, -2201.01, 1023.71, 55.2, -2208.17],
        [1023.71, 55.2, -2208.17, 1023.71, 57.8, -2201.01, 1033.98, 55.2, -2206.72],
        [1023.71, 57.8, -2201.01, 1031.99, 57.8, -2199.84, 1033.98, 55.2, -2206.72],
        [1033.98, 55.2, -2206.72, 1031.99, 57.8, -2199.84, 1032.98, 57.8, -2199.7],
        [1032.98, 57.8, -2199.7, 1031.99, 57.8, -2199.84, 1031.95, 55.2, -2192.39],
        [1031.99, 57.8, -2199.84, 1021.69, 55.2, -2193.84, 1031.95, 55.2, -2192.39]
      ]
    }],
    outline: [[1023.94, -2202.61], [1022.82, -2194.69], [1031.1, -2193.52], [1032.22, -2201.44], [1034.83, -2201.07], [1035.92, -2208.71], [1024.57, -2210.32], [1023.49, -2202.67]],
    balconies: [
      { on: [[1022.82, -2194.69], [1031.1, -2193.52]], s0: 4.5, s1: 7.75, floors: [48.84], depth: 1.2, rail: 'carved' },
      { on: [[1022.82, -2194.69], [1031.1, -2193.52]], s0: 0.5, s1: 7.75, floors: [51.74], depth: 1.2, rail: 'carved' }
    ],
    doors: [
      { on: [[1024.56, -2207.04], [1022.82, -2194.69]], s: 6.24, w: 1.1, colour: [0.22, 0.11, 0.05] },
      { on: [[1024.57, -2210.32], [1023.49, -2202.67]], s: 3.86, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true }
    ],
    chimneys: [[1026.19, -2199.75, 58.7]]
  },
  {
    // The Seeturm, a block of flats of five storeys by the Dorfstrasse (top 19.85; batch 8 of 11/1755/1026) with a stack
    // of glazed balconies round its south-west corner (15.2). Two Mapillary street views of 2017 and 2018 from the
    // Dorfstrasse to its south (by their bearing, sure) show it: a skin of dark blue-grey panels, rows of windows, glass
    // balconies on the corner. Taken as such; its north and east sides are guessed.
    id: 'w117138618', name: 'Seeturm (Dorfstrasse 20)',
    exclude: [{ x: 1072.6, z: -1892.8, r: 3 }],
    floor: 3.35, storey: 3.2, base: 2.3, colour: C.slateBlue, shutters: SHUTTERS.dark, bay: 1.3, plinth: 0.35,
    modern: true,
    parts: [
      { ring: [[1077.9, -1899.8], [1080.2, -1894.02], [1075.67, -1890.27], [1067.51, -1887.02], [1064.54, -1894.48]], top: 19.85 },
      { ring: [[1064.16, -1893.68], [1064.76, -1893.93], [1067.51, -1887.02], [1075.67, -1890.27], [1079.94, -1893.8], [1080.98, -1891.34], [1067.52, -1885.68]], top: 15.21, stack: true, rail: 'glass' }
    ],
    roofs: [],
    outline: [[1064.54, -1894.48], [1064.76, -1893.93], [1064.16, -1893.68], [1067.52, -1885.68], [1080.98, -1891.34], [1079.94, -1893.8], [1080.2, -1894.02], [1077.9, -1899.8]],
    cornice: { out: 0.15, thick: 0.25, colour: [0.07, 0.075, 0.085] },
    doors: [
      { on: [[1077.9, -1899.8], [1064.54, -1894.48]], s: 7.19, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A stable of 1900 behind the houses of the Dorfstrasse under a saddle roof (eaves 30.6, ridge 33.0; batch 0 of
    // 11/1755/1027). No photograph (the web search for it found other houses only): dark boards over a rubble foot and a
    // hay door are guessed.
    id: 'w117138653', name: 'the stable at Dorfstrasse 33.1',
    exclude: [{ x: 1085.5, z: -1957.5, r: 3 }],
    floor: 21.89, storey: 2.96, base: 20.84, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 24.85, colour: C.barn },
    winUpTo: 24.85,
    parts: [
      { ring: [[1084.71, -1952.45], [1090.45, -1956.48], [1086.19, -1962.54], [1080.46, -1958.51]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1089.2, 33.03, -1959.99, 1088.38, 33.03, -1959.42, 1091.84, 30.61, -1956.24],
        [1091.84, 30.61, -1956.24, 1088.38, 33.03, -1959.42, 1084.47, 30.61, -1951.06],
        [1088.38, 33.03, -1959.42, 1082.65, 33.03, -1955.39, 1084.47, 30.61, -1951.06],
        [1084.47, 30.61, -1951.06, 1082.65, 33.03, -1955.39, 1081.83, 33.03, -1954.81],
        [1081.83, 33.03, -1954.81, 1082.65, 33.03, -1955.39, 1079.06, 31.4, -1958.75],
        [1079.06, 31.4, -1958.75, 1082.65, 33.03, -1955.39, 1086.43, 31.4, -1963.93],
        [1082.65, 33.03, -1955.39, 1088.38, 33.03, -1959.42, 1086.43, 31.4, -1963.93],
        [1088.38, 33.03, -1959.42, 1089.2, 33.03, -1959.99, 1086.43, 31.4, -1963.93]
      ]
    }],
    outline: [[1084.71, -1952.45], [1090.45, -1956.48], [1086.19, -1962.54], [1080.46, -1958.51]],
    doors: [
      { on: [[1086.19, -1962.54], [1080.46, -1958.51]], s: 3.5, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[1090.45, -1956.48], [1086.19, -1962.54]], s: 3.7, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A small flat-roofed annex by the Tschuggenstrasse (top 58.9; batch 5 of 11/1754/1027; OpenStreetMap's w127047343,
    // under 50 m² and in no other module: it stood as a blank box). No photograph: grey render, a door and a window or two
    // are guessed.
    id: 'w127047343', name: 'the shed by Tschuggenstrasse 11',
    exclude: [{ x: 866.5, z: -1959.3, r: 3 }],
    floor: 51.42, storey: 3.3, base: 50.37, colour: C.stone, shutters: SHUTTERS.none, bay: 1.3, plinth: 0.35,
    parts: [
      { ring: [[868.21, -1956.69], [869.26, -1960.65], [864.76, -1961.85], [863.7, -1957.88]], top: 58.93 }
    ],
    roofs: [],
    outline: [[868.21, -1956.69], [869.26, -1960.65], [864.76, -1961.85], [863.7, -1957.88]],
    cornice: { out: 0.3, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[864.76, -1961.85], [863.7, -1957.88]], s: 2.05, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A shed under a small saddle roof by the Seewerstrasse (eaves 50.3, ridge 50.9; batch 13 of 11/1754/1029;
    // OpenStreetMap's w127047372, under 50 m² and in no other module: it stood as a blank box). No photograph: dark boards
    // and a plank door are guessed.
    id: 'w127047372', name: 'the shed by Seewerstrasse 4',
    exclude: [{ x: 1025, z: -2149.9, r: 3 }],
    floor: 45.11, storey: 2.65, base: 44.06, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 47.76, colour: C.barn },
    winUpTo: 47.76,
    parts: [
      { ring: [[1025.85, -2147.63], [1026.55, -2151.71], [1024.11, -2152.13], [1023.4, -2148.05]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [1026.25, 50.32, -2147.05, 1024.73, 50.91, -2147.82, 1024.65, 50.91, -2147.33],
        [1024.65, 50.91, -2147.33, 1024.73, 50.91, -2147.82, 1022.82, 50.45, -2147.64],
        [1024.73, 50.91, -2147.82, 1025.43, 50.91, -2151.9, 1022.82, 50.45, -2147.64],
        [1022.82, 50.45, -2147.64, 1025.43, 50.91, -2151.9, 1023.7, 50.45, -2152.71],
        [1023.7, 50.45, -2152.71, 1025.43, 50.91, -2151.9, 1025.52, 50.91, -2152.39],
        [1025.52, 50.91, -2152.39, 1025.43, 50.91, -2151.9, 1027.13, 50.32, -2152.12],
        [1025.43, 50.91, -2151.9, 1024.73, 50.91, -2147.82, 1027.13, 50.32, -2152.12],
        [1024.73, 50.91, -2147.82, 1026.25, 50.32, -2147.05, 1027.13, 50.32, -2152.12]
      ]
    }],
    outline: [[1025.85, -2147.63], [1026.55, -2151.71], [1024.11, -2152.13], [1023.4, -2148.05]],
    doors: [
      { on: [[1025.85, -2147.63], [1026.55, -2151.71]], s: 2.07, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  }
];
lowerHouses('arbaweg', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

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
  // the meadow below the flat-roofed houses at Tschuggenstrasse 29–23, looking north at their south sides
  tschuggenstrasse: [640, 74, -1812, 632, 73, -1855],
  // the Dorfstrasse where the 2017 and 2018 street views were taken, looking north-north-west at the Seeturm
  seeturm: [1091, 3.8, -1823, 1072, 10, -1892],
  // the Seewerstrasse south-east of the Arbaweg, looking north-west at Seewerstrasse 4, Arbaweg 6 and Arbaweg 4
  arbaweg: [1060, 56, -2085, 1000, 54, -2130],
  // the Dorfbachweg below the Casa Rustica and Rustica, looking north
  dorfbachweg: [712, 48.4, -1800, 716, 54, -1840],
  // the lane by the Dorfstrasse south of number 16, looking north at it
  dorfstrasse: [930, 5.5, -1780, 932, 10, -1808],
  // the Tschuggenstrasse north-west of numbers 11–14, looking south-east at them
  tschuggenUnten: [835, 72, -1965, 875, 60, -2010]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
