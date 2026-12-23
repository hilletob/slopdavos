// The houses of Davos Platz south-east, below the Jakobshorn (js/bolgenstrasse.js): along the Ducanstrasse, the
// Grischunaweg and the Tanzbühlstrasse above the Promenade's east end, the Bahnhofstrasse's vocational school, the Hofstrasse's
// and the Bolgenstrasse's blocks and new houses by the station, the Brämabüelstrasse's flats by the river, and the old
// farmhouses, chalets and barns up the Bolgenstrasse to the meadows: thirty-eight houses OpenStreetMap has and three
// buildings it lacks, by hand in one module, each its surveyed volumes, its roofs and its look. Pure data and frame
// maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
// Photographs: a web search for each named house and address (one per house), and Mapillary's street views of 2013–2026
// along the Tanzbühlstrasse, the Talstrasse and the river path. Each house's note says what was matched and how sure.
// The quarter: flat-roofed blocks of flats of the 1950s–80s on the slope in white, cream, salmon, pale yellow or pale
// green render with balcony bands to the south, the three new houses of 2019 on the Bolgenstrasse, the vocational school
// and the old engine shed by the station, and up the Bolgenstrasse farmhouses of 1790–1900 with their barns and chalets
// under dark roofs.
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
  paleGreen: [0.33, 0.4, 0.29], salmon: [0.58, 0.38, 0.3], paleYellow: [0.6, 0.52, 0.27], greige: [0.42, 0.39, 0.34],
  paleCream: [0.6, 0.55, 0.42], paleLime: [0.52, 0.55, 0.3]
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
 * garage?, hole?: no door but an opening up to that height, js/craft-beer-brewery.js hangs its gate in it }), `chimneys` ([x, z, y top]).
 */
const C = COLOURS;
/** The Davoser Craft Beer's roller gate: the wall it stands in (a → b: from the left for someone before it), its middle
 *  `s` m along it, its width, the yard's height before it, its height, how deep it is set back in the wall */
export const BREWERY_GATE = { a: [-681.95, 633.47], b: [-672.53, 641.24], s: 3.4, w: 3.2, y: -19.98, h: 3.4, deep: 0.85 };
export const HOUSES = [
  {
    // The house Belval (Ducanstrasse 1, three storeys over the slope) under a flat roof (1.45; batch 15 of 11/1742/1003).
    // A web search for its name found no photograph of it: cream render, green shutters, timber balconies on white slabs
    // to the south and a dark eaves are guessed after the blocks of the street.
    id: 'w122816780', name: 'the house Belval',
    exclude: [{ x: -921.3, z: 690.6, r: 3 }],
    floor: -10.25, storey: 2.85, base: -11.3, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-910.53, 694.56], [-915.94, 688.5], [-915.27, 687.9], [-918.14, 684.68], [-918.76, 685.23], [-923.94, 679.43], [-932.15, 686.76], [-918.69, 701.84]], top: 1.45 }
    ],
    roofs: [],
    outline: [[-910.53, 694.56], [-915.94, 688.5], [-915.27, 687.9], [-918.14, 684.68], [-918.76, 685.23], [-923.94, 679.43], [-932.15, 686.76], [-918.69, 701.84]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[-918.69, 701.84], [-910.53, 694.56]], s0: 0.5, s1: 10.25, floors: [-7.4, -4.55, -1.7], depth: 1.4, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[-915.27, 687.9], [-918.14, 684.68]], s: 2.16, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The house Auricula (Ducanstrasse 3, 1912, flats, four storeys down the slope) under a hipped roof (to 4.2, eaves
    // 0.7; batch 20 of 11/1743/1003). No photograph found (the web search for its name shows other houses): pale yellow
    // render, green shutters, carved balconies to the south and a brown roof are guessed after the cure houses of
    // 1900–1916.
    id: 'w122816774', name: 'the house Auricula',
    exclude: [{ x: -903.8, z: 715.7, r: 3 }],
    floor: -15.24, storey: 2.67, base: -16.29, colour: C.paleYellow, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-903.42, 724.65], [-894.93, 716.54], [-904.29, 706.74], [-912.78, 714.85]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-903.45, 0.72, 726.07, -908.06, 4.17, 719.79, -908.79, 4.17, 720.48],
        [-908.79, 4.17, 720.48, -908.06, 4.17, 719.79, -914.19, 0.68, 714.82],
        [-908.06, 4.17, 719.79, -899.57, 4.17, 711.68, -914.19, 0.68, 714.82],
        [-914.19, 0.68, 714.82, -899.57, 4.17, 711.68, -904.26, 0.68, 705.33],
        [-904.26, 0.68, 705.33, -899.57, 4.17, 711.68, -898.85, 4.17, 710.99],
        [-898.85, 4.17, 710.99, -899.57, 4.17, 711.68, -893.51, 0.72, 716.57],
        [-899.57, 4.17, 711.68, -908.06, 4.17, 719.79, -893.51, 0.72, 716.57],
        [-908.06, 4.17, 719.79, -903.45, 0.72, 726.07, -893.51, 0.72, 716.57]
      ]
    }],
    outline: [[-903.42, 724.65], [-894.93, 716.54], [-904.29, 706.74], [-912.78, 714.85]],
    balconies: [
      { on: [[-903.42, 724.65], [-894.93, 716.54]], s0: 0.5, s1: 11, floors: [-12.57, -9.9, -7.23, -4.56, -1.89], depth: 1.2, rail: 'carvedWhite' }
    ],
    doors: [
      { on: [[-904.29, 706.74], [-912.78, 714.85]], s: 5.87, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-904.69, 717.81, 5.07]]
  },
  {
    // A long low block of 1969 (Grischunaweg 2.2, the register's Ducanstrasse 3.1 too) dug into the slope under a flat
    // roof (−7.57; batch 22 of 11/1743/1003): one storey to the road, two down the slope. No photograph: grey render,
    // garage doors to the road and a row of windows below are guessed.
    id: 'w122816796', name: 'the garages on the Grischunaweg',
    exclude: [{ x: -889.7, z: 698.4, r: 3 }],
    floor: -14.56, storey: 3.3, base: -15.61, colour: C.lightGrey, shutters: SHUTTERS.none, bay: 1.2, plinth: 0.35,
    parts: [
      { ring: [[-900.69, 689.31], [-885.51, 712.07], [-878.73, 707.54], [-893.9, 684.79]], top: -7.57 }
    ],
    roofs: [],
    outline: [[-900.69, 689.31], [-885.51, 712.07], [-878.73, 707.54], [-893.9, 684.79]],
    doors: [
      { on: [[-878.73, 707.54], [-893.9, 684.79]], s: 5.42, w: 2.7, colour: [0.34, 0.35, 0.36], garage: true },
      { on: [[-878.73, 707.54], [-893.9, 684.79]], s: 8.72, w: 2.7, colour: [0.34, 0.35, 0.36], garage: true },
      { on: [[-878.73, 707.54], [-893.9, 684.79]], s: 12.02, w: 2.7, colour: [0.34, 0.35, 0.36], garage: true },
      { on: [[-878.73, 707.54], [-893.9, 684.79]], s: 15.32, w: 2.7, colour: [0.34, 0.35, 0.36], garage: true },
      { on: [[-878.73, 707.54], [-893.9, 684.79]], s: 18.62, w: 2.7, colour: [0.34, 0.35, 0.36], garage: true },
      { on: [[-878.73, 707.54], [-893.9, 684.79]], s: 21.92, w: 2.7, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  },
  {
    // Flats (Tanzbühlstrasse 4) under flat roofs (4.19 to 4.59) with a low wing to the south-west (−4.01; batches 14 and
    // 17 of 11/1743/1003). Mapillary's views of 2015 and 2021 from the Tanzbühlstrasse's west end show it far off among
    // the trees, in white render (a reading of the same views in js/facade-hints-data.js agrees: grey-white, flat): plain
    // windows without shutters and metal balconies to the south are guessed.
    id: 'w97292319', name: 'the flats at Tanzbühlstrasse 4',
    exclude: [{ x: -879.2, z: 656.2, r: 3 }, { x: -868.2, z: 649.4, r: 3 }],
    floor: -9.97, storey: 2.85, base: -11.02, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-889.35, 658.2], [-875.06, 667.56], [-868.95, 658.23], [-869.43, 657.92], [-870.41, 659.42], [-877.67, 654.65], [-876.69, 653.16], [-880.45, 650.69], [-881.37, 652.09], [-887.07, 648.36], [-885.27, 645.6], [-886.33, 644.91], [-888.69, 648.52]], top: -4.01 },
      { ring: [[-881.95, 643.67], [-883.39, 642.73], [-887.07, 648.36], [-881.37, 652.09], [-880.45, 650.69], [-884.72, 647.9]], top: 4.19 },
      { ring: [[-877.67, 654.65], [-870.41, 659.42], [-869.43, 657.92], [-876.69, 653.16]], top: 4.19 },
      { ring: [[-861.11, 643.16], [-862.77, 645.69], [-877.11, 636.29], [-884.72, 647.9], [-868.88, 658.27], [-867.19, 655.68], [-856.87, 662.44], [-849.31, 650.89]], top: 4.59 }
    ],
    roofs: [],
    outline: [[-861.11, 643.16], [-862.77, 645.69], [-877.11, 636.29], [-881.95, 643.67], [-883.39, 642.73], [-885.27, 645.6], [-886.33, 644.91], [-888.69, 648.52], [-889.35, 658.2], [-875.06, 667.56], [-868.95, 658.23], [-868.88, 658.27], [-867.19, 655.68], [-856.87, 662.44], [-849.31, 650.89]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[-889.35, 658.2], [-875.06, 667.56]], s0: 0.5, s1: 16.5, floors: [-7.12], depth: 1.4, rail: 'metal' },
      { on: [[-856.87, 662.44], [-849.31, 650.89]], s0: 0.5, s1: 13.25, floors: [-7.12, -4.27, -1.42, 1.43], depth: 1.4, rail: 'metal' }
    ],
    doors: [
      { on: [[-888.69, 648.52], [-889.35, 658.2]], s: 4.85, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The flats Valbella (Grischunaweg 4, 1979, four storeys over the slope) under a flat roof (−3.26) with its stair head
    // (−0.91; batch 23 of 11/1743/1003). No photograph found: broken white render, brown shutters, timber balconies to the
    // south and a broad dark eaves are guessed.
    id: 'w99062820', name: 'the house Valbella',
    exclude: [{ x: -859.7, z: 703.6, r: 3 }],
    floor: -16.87, storey: 2.66, base: -17.92, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-869, 709.03], [-869.39, 713.23], [-852.35, 714.81], [-851.69, 707.16], [-852.65, 706.21], [-852.43, 703.74], [-850.03, 703.97], [-849.83, 701.83], [-850.83, 701.74], [-850.1, 693.86], [-865, 692.9], [-865.54, 698.03], [-867.96, 697.8], [-868.72, 706.01], [-867.63, 706.11], [-867.91, 709.13]], top: -3.26 },
      { ring: [[-862.96, 700.16], [-863.29, 703.69], [-859.56, 704.04], [-859.23, 700.51]], top: -0.91 }
    ],
    roofs: [],
    outline: [[-869, 709.03], [-869.39, 713.23], [-852.35, 714.81], [-851.69, 707.16], [-852.65, 706.21], [-852.43, 703.74], [-850.03, 703.97], [-849.83, 701.83], [-850.83, 701.74], [-850.1, 693.86], [-865, 692.9], [-865.54, 698.03], [-867.96, 697.8], [-868.72, 706.01], [-867.63, 706.11], [-867.91, 709.13]],
    cornice: { out: 0.6, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[-869.39, 713.23], [-852.35, 714.81]], s0: 1, s1: 16.5, floors: [-14.21], depth: 1.5, rail: 'timber' },
      { on: [[-869.39, 713.23], [-852.35, 714.81]], s0: 0.5, s1: 16.5, floors: [-11.55, -8.89, -6.23], depth: 1.5, rail: 'timber' }
    ],
    doors: [
      { on: [[-850.1, 693.86], [-865, 692.9]], s: 7.47, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The house Adula (Tanzbühlstrasse 1, four storeys) under a flat roof (11.07; batch 11 of 11/1743/1004). Mapillary's
    // views of 2026 from the Tanzbühlstrasse's west end (sure: the camera looks along the street straight at its west
    // corner, where the views' bearing meets it) show a broken white house of four storeys under a low roof with broad
    // dark eaves, plain windows in dark frames and dark timber balconies stacked on its west side: built so, the low roof
    // as a flat one under a deep eaves slab. (A web search for its name found the hotels of that name in Flims and Ticino
    // only.) Its east and north sides are guessed.
    id: 'w97292403', name: 'the house Adula',
    exclude: [{ x: -851.4, z: 611.5, r: 3 }],
    floor: -6.36, storey: 2.86, base: -7.41, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-858.19, 614.73], [-858.78, 615.64], [-852.04, 620], [-851.5, 619.16], [-847.66, 621.65], [-840.72, 610.95], [-855.26, 601.52], [-862.16, 612.16]], top: 11.07 }
    ],
    roofs: [],
    outline: [[-858.19, 614.73], [-858.78, 615.64], [-852.04, 620], [-851.5, 619.16], [-847.66, 621.65], [-840.72, 610.95], [-855.26, 601.52], [-862.16, 612.16]],
    cornice: { out: 0.9, thick: 0.35, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[-858.78, 615.64], [-852.04, 620]], s0: 0.5, s1: 7.5, floors: [-3.5, -0.64, 2.22, 5.08, 7.94], depth: 1.4, rail: 'timber' },
      { on: [[-862.16, 612.16], [-858.19, 614.73]], s0: 0.5, s1: 4, floors: [-3.5, -0.64, 2.22, 5.08, 7.94], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[-858.78, 615.64], [-852.04, 620]], s: 4.01, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // Flats of 1977 (Wildenerstrasse 9, four storeys) under a flat roof (−2.2; batch 7 of 11/1743/1003). No photograph:
    // pale pink render, white frames and metal balconies to the south are guessed.
    id: 'w99069453', name: 'the flats at Wildenerstrasse 9',
    exclude: [{ x: -830.4, z: 729.8, r: 3 }],
    floor: -18.25, storey: 3.15, base: -19.3, colour: C.palePink, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-833.07, 723.2], [-831.36, 722.82], [-831.33, 723.49], [-835.47, 728.7], [-836.84, 728.78], [-838.51, 730.91], [-838.47, 732.53], [-839.28, 733.25], [-840.83, 736.39], [-837.33, 737.91], [-838.05, 740.05], [-832.42, 742.67], [-821.33, 728.37], [-819.83, 727.71], [-820.14, 725.94], [-820.96, 725.22], [-821.84, 721.94], [-821.2, 721.26], [-822.41, 716.84], [-833.74, 719.47]], top: -2.2 }
    ],
    roofs: [],
    outline: [[-833.07, 723.2], [-831.36, 722.82], [-831.33, 723.49], [-835.47, 728.7], [-836.84, 728.78], [-838.51, 730.91], [-838.47, 732.53], [-839.28, 733.25], [-840.83, 736.39], [-837.33, 737.91], [-838.05, 740.05], [-832.42, 742.67], [-821.33, 728.37], [-819.83, 727.71], [-820.14, 725.94], [-820.96, 725.22], [-821.84, 721.94], [-821.2, 721.26], [-822.41, 716.84], [-833.74, 719.47]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[-832.42, 742.67], [-821.33, 728.37]], s0: 0.5, s1: 17.5, floors: [-15.1, -11.95, -8.8, -5.65], depth: 1.4, rail: 'metal' },
      { on: [[-838.05, 740.05], [-832.42, 742.67]], s0: 0.5, s1: 5.5, floors: [-15.1, -11.95, -8.8, -5.65], depth: 1.4, rail: 'metal' }
    ],
    doors: [
      { on: [[-832.42, 742.67], [-821.33, 728.37]], s: 9.05, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // Flats (Tanzbühlstrasse 3, four storeys over a garage storey) under a flat roof (5.86; batch 2 of 11/1743/1003).
    // Mapillary's views of 2014–2015 from the Tanzbühlstrasse's bend north of it (sure: the camera looks south straight at
    // its north front) show it: salmon render, plain windows in white frames, garage doors at the foot of the north front,
    // balconies stacked on the west side, a thin dark eaves. The south and east sides are guessed.
    id: 'w97292343', name: 'the flats at Tanzbühlstrasse 3',
    exclude: [{ x: -824.1, z: 623.5, r: 3 }],
    floor: -11.95, storey: 2.92, base: -13, colour: C.salmon, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-815.87, 628.4], [-809.53, 620.47], [-825.19, 607.93], [-828.93, 612.59], [-829.45, 612.17], [-831.71, 614.99], [-829.21, 616.99], [-835.92, 625.37], [-836.46, 624.93], [-838.75, 627.79], [-835.6, 630.31], [-837.01, 632.08], [-828.85, 638.62], [-827.44, 636.86], [-824.52, 639.2], [-822.25, 636.36], [-822.63, 636.05], [-816.26, 628.08]], top: 5.86 }
    ],
    roofs: [],
    outline: [[-815.87, 628.4], [-809.53, 620.47], [-825.19, 607.93], [-828.93, 612.59], [-829.45, 612.17], [-831.71, 614.99], [-829.21, 616.99], [-835.92, 625.37], [-836.46, 624.93], [-838.75, 627.79], [-835.6, 630.31], [-837.01, 632.08], [-828.85, 638.62], [-827.44, 636.86], [-824.52, 639.2], [-822.25, 636.36], [-822.63, 636.05], [-816.26, 628.08]],
    cornice: { out: 0.55, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[-837.01, 632.08], [-828.85, 638.62]], s0: 0.5, s1: 9.75, floors: [-6.11, -3.19, -0.27, 2.65], depth: 1.3, rail: 'metal' },
      { on: [[-838.75, 627.79], [-835.6, 630.31]], s0: 0.5, s1: 3.5, floors: [-6.11, -3.19, -0.27, 2.65], depth: 1.3, rail: 'metal' }
    ],
    doors: [
      { on: [[-838.75, 627.79], [-835.6, 630.31]], s: 2.02, w: 1.4, colour: [0.2, 0.2, 0.21] },
      { on: [[-825.19, 607.93], [-809.53, 620.47]], s: 3.2, w: 2.6, colour: [0.34, 0.35, 0.36], garage: true },
      { on: [[-825.19, 607.93], [-809.53, 620.47]], s: 6.2, w: 2.6, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  },
  {
    // A long house on the slope below the Tanzbühlstrasse (no address in the register; three storeys to the street, more
    // down the slope) under a flat roof (6.08; batch 32 of 11/1743/1003). Mapillary's views of 2021 and 2026 from the
    // street north-west of it (sure: the camera looks along its street front) show a plain pale cream front with rows of
    // tall windows in white frames and no balconies: built so. Its south-east side is guessed.
    id: 'w97292362', name: 'the long house at the Tanzbühlstrasse',
    exclude: [{ x: -809.3, z: 681.8, r: 3 }],
    floor: -17.73, storey: 2.94, base: -18.78, colour: C.paleCream, shutters: SHUTTERS.none, bay: 1.1, plinth: 0.35,
    parts: [
      { ring: [[-793.23, 680.46], [-791.84, 679.52], [-799.49, 668.19], [-800.42, 668.82]], top: -6.58 },
      { ring: [[-816.24, 670.99], [-826.69, 689.9], [-816.32, 695.53], [-792.92, 680.96], [-800.85, 668.12], [-810.31, 673.87]], top: 6.08 }
    ],
    roofs: [],
    outline: [[-816.24, 670.99], [-826.69, 689.9], [-816.32, 695.53], [-792.92, 680.96], [-793.23, 680.46], [-791.84, 679.52], [-799.49, 668.19], [-800.42, 668.82], [-800.85, 668.12], [-810.31, 673.87]],
    cornice: { out: 0.3, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    doors: [
      { on: [[-800.85, 668.12], [-810.31, 673.87]], s: 5.54, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house (Tanzbühlstrasse 7, four storeys) stepping down the slope under two flat roofs (1.61 and −2.28; batches 31
    // and 26 of 11/1743/1003). Mapillary's views from the street's bend north of it see it only behind the trees between
    // the old cream house at Talstrasse 2 and the salmon flats: white render, green shutters and timber balconies on white
    // slabs to the south are guessed.
    id: 'w97292410', name: 'the house at Tanzbühlstrasse 7',
    exclude: [{ x: -809.4, z: 641, r: 3 }, { x: -802, z: 638.6, r: 3 }],
    floor: -14.79, storey: 2.68, base: -15.84, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-817.81, 638.36], [-815.31, 640.38], [-818.5, 644.34], [-810.3, 650.94], [-807.4, 647.34], [-804.71, 649.5], [-800.12, 643.79], [-807.13, 638.15], [-805.76, 636.45], [-812.14, 631.32]], top: 1.61 },
      { ring: [[-802.35, 645.77], [-797.76, 649.46], [-792.73, 639.86], [-807.71, 627.8], [-811.49, 632.49], [-806.47, 636.53], [-807.83, 638.22], [-800.82, 643.87]], top: -2.28 }
    ],
    roofs: [],
    outline: [[-817.81, 638.36], [-815.31, 640.38], [-818.5, 644.34], [-810.3, 650.94], [-807.4, 647.34], [-804.71, 649.5], [-801.96, 646.08], [-797.76, 649.46], [-792.73, 639.86], [-807.71, 627.8], [-811.17, 632.1], [-812.14, 631.32]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[-797.76, 649.46], [-792.73, 639.86]], s0: 0.5, s1: 10.25, floors: [-12.11, -9.43, -6.75], depth: 1.3, rail: 'timberWhite' },
      { on: [[-818.5, 644.34], [-810.3, 650.94]], s0: 0.5, s1: 10, floors: [-6.75, -4.07, -1.39], depth: 1.3, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[-797.76, 649.46], [-792.73, 639.86]], s: 5.42, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The flats Granita (Hofstrasse 9, 1985, four storeys) stepping down the slope under four flat roofs (−21.24 to −7.8;
    // batch 14 of 11/1743/1002). No photograph found: beige render, brown shutters, timber balconies to the south and a
    // dark eaves are guessed after the blocks of the 1980s.
    id: 'w122816739', name: 'the house Granita',
    exclude: [{ x: -787, z: 806.9, r: 3 }],
    floor: -27.75, storey: 2.85, base: -28.8, colour: C.beige, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-791.16, 799.44], [-800.88, 807.95], [-787.96, 821.87], [-788.72, 822.54], [-788.48, 822.81], [-775.3, 811.26], [-779.47, 806.63], [-781.26, 808.24], [-786.66, 802.24], [-787.75, 803.23]], top: -21.24 },
      { ring: [[-801.34, 808.7], [-805.72, 806.18], [-810.59, 813.95], [-811.98, 813.08], [-813.45, 815.41], [-803.78, 830.97], [-796.4, 826.47], [-795.11, 828.19], [-787.96, 821.87], [-800.9, 807.94]], top: -18.13 },
      { ring: [[-767.9, 791.29], [-771.84, 794.84], [-782.34, 783.17], [-795.31, 794.83], [-787.75, 803.23], [-786.66, 802.24], [-781.26, 808.24], [-779.47, 806.62], [-775.16, 811.42], [-767.3, 804.35], [-766.78, 804.93], [-760.62, 799.38]], top: -10.36 },
      { ring: [[-774.71, 792.19], [-778.88, 795.94], [-775.33, 799.89], [-771.16, 796.14]], top: -7.8 }
    ],
    roofs: [],
    outline: [[-767.9, 791.29], [-771.84, 794.84], [-782.34, 783.17], [-795.31, 794.83], [-791.16, 799.44], [-800.88, 807.95], [-800.9, 807.94], [-801.34, 808.7], [-805.72, 806.18], [-810.59, 813.95], [-811.98, 813.08], [-813.45, 815.41], [-803.78, 830.97], [-796.4, 826.47], [-795.11, 828.19], [-788.72, 822.54], [-788.48, 822.81], [-775.3, 811.26], [-775.16, 811.42], [-767.3, 804.35], [-766.78, 804.93], [-760.62, 799.38]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[-788.48, 822.81], [-775.3, 811.26]], s0: 0.5, s1: 17, floors: [-24.9], depth: 1.5, rail: 'timber' },
      { on: [[-775.16, 811.42], [-767.3, 804.35]], s0: 0.5, s1: 10, floors: [-24.9, -22.05, -19.2, -16.35, -13.5], depth: 1.5, rail: 'timber' }
    ],
    doors: [
      { on: [[-766.78, 804.93], [-760.62, 799.38]], s: 4.15, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The house Clothilda (Haus C of the three new houses at Bolgenstrasse 6–8a, 2019, four storeys) under a flat roof
    // (−10.19; batch 16 of 11/1743/1002). No photograph found: broken white render, larch boards on the top storey, dark
    // frames and glass balconies are guessed after the new houses of the town.
    id: 'w122816779', name: 'the house Clothilda',
    exclude: [{ x: -748.2, z: 753.2, r: 3 }],
    floor: -26.37, storey: 3.18, base: -27.42, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -13.65, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-762.69, 748.26], [-747.89, 768.96], [-733.57, 761.76], [-750.91, 737.49]], top: -10.19 }
    ],
    roofs: [],
    outline: [[-762.69, 748.26], [-747.89, 768.96], [-733.57, 761.76], [-750.91, 737.49]],
    balconies: [
      { on: [[-747.89, 768.96], [-733.57, 761.76]], s0: 0.5, s1: 15.5, floors: [-23.19, -20.01, -16.83, -13.65], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[-762.69, 748.26], [-747.89, 768.96]], s: 12.72, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // Flats of 1978 (Bolgenstrasse 4, five storeys) under a flat roof (−9.88) with its stair head (−7.7) and two garages
    // beside it (−21.28; batch 9 of 11/1744/1003). No photograph found: cream render, brown shutters and timber balconies
    // on white slabs to the south are guessed.
    id: 'w122816814', name: 'the flats at Bolgenstrasse 4',
    exclude: [{ x: -730.1, z: 726.9, r: 3 }],
    floor: -27.43, storey: 2.87, base: -28.48, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1530261041'],
    parts: [
      { ring: [[-742.03, 735.76], [-737.97, 741.24], [-733.13, 737.65], [-737.18, 732.17]], top: -21.28 },
      { ring: [[-722.92, 721.12], [-719.03, 718.24], [-723.13, 712.7], [-728.26, 716.5], [-727.55, 717.47], [-726.3, 716.55]], top: -21.28 },
      { ring: [[-739.33, 726.91], [-740.46, 727.75], [-731.29, 740.12], [-727.39, 737.23], [-728.21, 736.11], [-720.91, 730.71], [-721.3, 730.18], [-718.01, 727.74], [-726.3, 716.55], [-739.68, 726.45]], top: -9.88 },
      { ring: [[-728.49, 723.49], [-731.51, 725.73], [-729.14, 728.92], [-726.12, 726.69]], top: -7.7 }
    ],
    roofs: [],
    outline: [[-739.33, 726.91], [-740.46, 727.75], [-737.18, 732.17], [-742.03, 735.76], [-737.97, 741.24], [-733.13, 737.65], [-731.29, 740.12], [-727.39, 737.23], [-728.21, 736.11], [-720.91, 730.71], [-721.3, 730.18], [-718.01, 727.74], [-722.92, 721.12], [-719.03, 718.24], [-723.13, 712.7], [-728.26, 716.5], [-727.55, 717.47], [-739.68, 726.45]],
    cornice: { out: 0.55, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[-728.21, 736.11], [-720.91, 730.71]], s0: 0.5, s1: 8.5, floors: [-24.56, -21.69, -18.82, -15.95, -13.08], depth: 1.4, rail: 'timberWhite' },
      { on: [[-737.97, 741.24], [-733.13, 737.65]], s0: 0.5, s1: 5.5, floors: [-24.56], depth: 1.4, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[-718.01, 727.74], [-726.3, 716.55]], s: 6.96, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The Rhaetian Railway's former engine shed (Bolgenstrasse 3a, offices today) under a flat roof (−11.56; batch 8 of
    // 11/1744/1003), a long hall of one tall storey and a second over it. Mapillary's views from the station's side show
    // the grey house west of it instead: grey render, wide windows in rows and a grey eaves are guessed.
    id: 'w116881277', name: 'the old engine shed on the Bolgenstrasse',
    exclude: [{ x: -729.9, z: 679.9, r: 3 }],
    floor: -21.01, storey: 3.05, base: -22.06, colour: C.stone, shutters: SHUTTERS.none, bay: 1.4, plinth: 0.35,
    parts: [
      { ring: [[-748.25, 689.08], [-730.44, 700.44], [-711.5, 670.75], [-729.31, 659.39]], top: -11.56 }
    ],
    roofs: [],
    outline: [[-748.25, 689.08], [-730.44, 700.44], [-711.5, 670.75], [-729.31, 659.39]],
    cornice: { out: 0.6, thick: 0.35, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-730.44, 700.44], [-711.5, 670.75]], s: 17.61, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The vocational school (Bahnhofstrasse 5, 1990, three storeys over the slope) behind the Hotel Grischa: a tall block
    // (8.44) and lower wings stepping down to the Talstrasse (−14.4 to 0.27; batches 1, 2, 4 and 13 of 11/1744/1005).
    // Mapillary's views of 2014–2015 from the Talstrasse show its plain grey wall at the street and a grey block behind:
    // light grey render, windows in dark frames and a grey eaves are guessed for the sides they do not show.
    id: 'w99094513', name: 'the vocational school',
    exclude: [{ x: -717.8, z: 471.5, r: 3 }, { x: -714.3, z: 458, r: 3 }, { x: -724.5, z: 453.7, r: 3 }, { x: -708.7, z: 458.5, r: 3 }],
    floor: -17.26, storey: 2.82, base: -18.31, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 1.2, plinth: 0.35,
    parts: [
      { ring: [[-715.98, 467.15], [-716.99, 468.72], [-720.66, 466.37], [-721.5, 467.68], [-723.22, 466.58], [-725.64, 470.2], [-715.95, 476.69], [-713.62, 473.2], [-713.19, 473.49], [-710.16, 468.96], [-712.09, 467.73], [-712.96, 469.09]], top: -4.99 },
      { ring: [[-704.25, 458.19], [-702.32, 455.17], [-715.55, 446.7], [-718.45, 451.22], [-717.8, 451.63], [-726.16, 464.7], [-721.5, 467.68], [-720.66, 466.37], [-716.99, 468.72], [-715.98, 467.15], [-712.96, 469.09], [-712.09, 467.73], [-709.79, 469.2], [-709.47, 468.69], [-710.54, 468.01], [-707.25, 462.88], [-712.27, 459.52], [-712.9, 460.47], [-713.18, 460.28], [-715.3, 463.45], [-722.24, 458.81], [-716.81, 450.69], [-713.55, 452.88], [-713.37, 452.62], [-712, 453.54], [-711.75, 453.17]], top: -1.37 },
      { ring: [[-716.81, 450.69], [-722.24, 458.81], [-715.3, 463.45], [-713.18, 460.28], [-716.85, 457.82], [-713.55, 452.88]], top: -0.52 },
      { ring: [[-713.37, 452.62], [-716.85, 457.82], [-712.9, 460.47], [-709.42, 455.27]], top: 0.27 },
      { ring: [[-717.8, 451.63], [-718.45, 451.22], [-714.17, 444.54], [-720.66, 440.38], [-734.86, 462.56], [-727.72, 467.13]], top: 8.44 },
      { ring: [[-705.62, 463.97], [-702.53, 459.34], [-711.75, 453.17], [-714.85, 457.8]], top: -14.4 }
    ],
    roofs: [],
    outline: [[-715.55, 446.7], [-714.17, 444.54], [-720.66, 440.38], [-734.86, 462.56], [-727.72, 467.13], [-726.16, 464.7], [-723.22, 466.58], [-725.64, 470.2], [-715.95, 476.69], [-713.62, 473.2], [-713.19, 473.49], [-710.16, 468.96], [-709.79, 469.2], [-709.47, 468.69], [-710.54, 468.01], [-707.25, 462.88], [-705.62, 463.97], [-702.53, 459.34], [-704.25, 458.19], [-702.32, 455.17]],
    cornice: { out: 0.4, thick: 0.35, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-714.17, 444.54], [-720.66, 440.38]], s: 3.85, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The house Mathilda (Haus B at Bolgenstrasse 8, 2019; three storeys over the ground) under a flat roof (−16.34; batch
    // 5 of 11/1744/1002). No photograph found: built like its two neighbours, guessed.
    id: 'w965237023', name: 'the house Mathilda',
    exclude: [{ x: -718.2, z: 757.7, r: 3 }],
    floor: -26.85, storey: 2.65, base: -27.9, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -18.9, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-717.65, 747.89], [-718.27, 749.06], [-722.5, 746.83], [-725.57, 752.64], [-725.02, 752.93], [-729.05, 760.57], [-713.67, 768.69], [-708.84, 759.54], [-710.38, 758.73], [-707.49, 753.26]], top: -16.34 }
    ],
    roofs: [],
    outline: [[-717.65, 747.89], [-718.27, 749.06], [-722.5, 746.83], [-725.57, 752.64], [-725.02, 752.93], [-729.05, 760.57], [-713.67, 768.69], [-708.84, 759.54], [-710.38, 758.73], [-707.49, 753.26]],
    balconies: [
      { on: [[-729.05, 760.57], [-713.67, 768.69]], s0: 0.5, s1: 16.75, floors: [-24.2, -21.55, -18.9], depth: 1.6, rail: 'glass' },
      { on: [[-713.67, 768.69], [-708.84, 759.54]], s0: 0.5, s1: 9.75, floors: [-24.2, -21.55, -18.9], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[-710.38, 758.73], [-707.49, 753.26]], s: 3.09, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // The house Romilda (Haus A at Bolgenstrasse 6, 2019, four storeys) under a flat roof (−10.66) with a lower wing
    // (−13.61; batches 6 and 4 of 11/1744/1002). Mapillary's one view (2013) shows the house that stood here before: the
    // new one is built like its two neighbours, guessed.
    id: 'w122816766', name: 'the house Romilda',
    exclude: [{ x: -694.5, z: 734.7, r: 3 }, { x: -698.6, z: 741.4, r: 3 }],
    floor: -26.51, storey: 3.11, base: -27.56, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -14.07, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-678.45, 735.59], [-705.32, 721.51], [-710.5, 736.14], [-687.78, 748.04]], top: -10.66 },
      { ring: [[-711.11, 737.85], [-688.87, 749.5], [-687.78, 748.04], [-710.5, 736.14]], top: -13.61 }
    ],
    roofs: [],
    outline: [[-678.45, 735.59], [-705.32, 721.51], [-711.11, 737.85], [-688.87, 749.5]],
    balconies: [
      { on: [[-711.11, 737.85], [-688.87, 749.5]], s0: 0.5, s1: 24.5, floors: [-23.4, -20.29, -17.18], depth: 1.6, rail: 'glass' },
      { on: [[-687.78, 748.04], [-678.45, 735.59]], s0: 0.5, s1: 15, floors: [-23.4, -20.29, -17.18, -14.07], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[-687.78, 748.04], [-678.45, 735.59]], s: 7.78, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // Flats of 1967 (Brämabüelstrasse 1, six storeys over the slope) under a flat roof (−5.74) with its stair head (−3.35;
    // batch 2 of 11/1744/1003). A web search for the address found photographs of the Bolgenhof guest house, a white block
    // of five storeys with rows of plain windows under broad dark eaves beside the car park at the Bolgen's slope (not
    // sure: the name shows, the address does not): white render, plain windows and the dark eaves, built so; the balconies
    // to the south are guessed.
    id: 'w122816834', name: 'the Bolgenhof',
    exclude: [{ x: -689, z: 687.2, r: 3 }],
    floor: -26.25, storey: 2.89, base: -27.3, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-692.41, 701.38], [-674.84, 683.66], [-675.67, 682.84], [-674.96, 682.13], [-684.07, 673.1], [-691.13, 680.22], [-690.42, 680.92], [-689.72, 680.21], [-688.71, 681.21], [-693.51, 686.06], [-694.52, 685.05], [-693.81, 684.35], [-694.52, 683.64], [-702.78, 691.96], [-702.13, 692.6], [-703.05, 693.53], [-701.21, 695.35], [-700.43, 694.56], [-693.74, 701.19], [-693.17, 700.62]], top: -5.74 },
      { ring: [[-688.71, 681.21], [-692.41, 677.54], [-694.47, 679.61], [-693.98, 680.09], [-696.73, 682.86], [-693.51, 686.06]], top: -3.35 }
    ],
    roofs: [],
    outline: [[-692.41, 701.38], [-674.84, 683.66], [-675.67, 682.84], [-674.96, 682.13], [-684.07, 673.1], [-690.42, 679.51], [-692.41, 677.54], [-694.47, 679.61], [-693.98, 680.09], [-696.73, 682.86], [-695.23, 684.35], [-702.78, 691.96], [-702.13, 692.6], [-703.05, 693.53], [-701.21, 695.35], [-700.43, 694.56], [-693.74, 701.19], [-693.17, 700.62]],
    cornice: { out: 0.7, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[-692.41, 701.38], [-674.84, 683.66]], s0: 0.5, s1: 24.25, floors: [-20.47, -17.58, -14.69, -11.8, -8.91], depth: 1.3, rail: 'metal' }
    ],
    doors: [
      { on: [[-684.07, 673.1], [-691.13, 680.22]], s: 5.01, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The old slaughterhouse behind the station (Bolgenstrasse 1, 1908 in the building register), since 2018 the brewery
    // of the Davoser Craft Beer: five flat-roofed blocks along the slope (−15.54 to −10.98; batch 5 of 11/1744/1003), the
    // yard to the tracks on their uphill side. After swissimage (flat roofs, no balconies, the terrace on the south wing)
    // and a photograph of the gate (blog.brunnenbraeu.eu, 2023): beige render on a granite plinth, the roller gate set
    // back in the west end wall (the user, who knows the place) under a concrete slab; how far along that wall is
    // guessed. Gate, slab, signs and brewhouse are js/craft-beer-brewery.js'. The windows are guessed too.
    id: 'w124795039', name: 'the old slaughterhouse (Davoser Craft Beer)',
    exclude: [{ x: -663.7, z: 624.8, r: 3 }],
    floor: -25.6, storey: 3.35, base: -26.54, colour: [0.47, 0.375, 0.25], shutters: SHUTTERS.dark, bay: 1, plinth: 0.45, modern: true,
    also: ['w1530261040'],
    parts: [
      { ring: [[-660.86, 605.7], [-668.92, 599.26], [-676.61, 608.88], [-667.58, 616.1], [-667.14, 615.56], [-668.24, 614.65]], top: -15.54 },
      { ring: [[-673.28, 640.62], [-677.4, 645.61], [-671.16, 650.75], [-652.26, 627.82], [-657.74, 623.3], [-672.53, 641.24]], top: -14.1, railing: [0.2, 0.21, 0.22] },
      { ring: [[-667.14, 615.56], [-671.51, 620.85], [-673.86, 620.6], [-675.02, 622.01], [-674.74, 624.54], [-674.65, 624.61], [-681.95, 633.47], [-672.53, 641.24], [-657.74, 623.3]], top: -11.79 },
      { ring: [[-652.09, 627.96], [-644.69, 618.98], [-660.84, 605.67], [-668.24, 614.65]], top: -10.98 }
    ],
    roofs: [],
    outline: [[-667.58, 616.1], [-671.51, 620.85], [-673.86, 620.6], [-675.02, 622.01], [-674.74, 624.54], [-674.65, 624.61], [-681.95, 633.47], [-673.28, 640.62], [-677.4, 645.61], [-671.16, 650.75], [-652.26, 627.82], [-652.09, 627.96], [-644.69, 618.98], [-660.84, 605.67], [-660.86, 605.7], [-668.92, 599.26], [-676.61, 608.88]],
    cornice: { out: 0.3, thick: 0.25, colour: [0.3, 0.29, 0.27] },
    doors: [
      { on: [BREWERY_GATE.a, BREWERY_GATE.b], s: BREWERY_GATE.s, w: BREWERY_GATE.w, hole: BREWERY_GATE.y + BREWERY_GATE.h },
      { on: [[-668.92, 599.26], [-676.61, 608.88]], s: 6.16, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house of four storeys (Bolgenstrasse 3) under a flat roof (−9.99; batch 7 of 11/1744/1003). No photograph: pale
    // yellow render, green shutters and metal balconies are guessed.
    id: 'w124794972', name: 'the house at Bolgenstrasse 3',
    exclude: [{ x: -647.2, z: 639, r: 3 }],
    floor: -26.4, storey: 2.68, base: -27.45, colour: C.paleYellow, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-654.12, 647.39], [-653.48, 646.63], [-650, 649.54], [-642.78, 640.92], [-642.28, 641.33], [-636.86, 634.85], [-644.3, 628.62], [-657.59, 644.48]], top: -9.99 }
    ],
    roofs: [],
    outline: [[-654.12, 647.39], [-653.48, 646.63], [-650, 649.54], [-642.78, 640.92], [-642.28, 641.33], [-636.86, 634.85], [-644.3, 628.62], [-657.59, 644.48]],
    cornice: { out: 0.4, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[-650, 649.54], [-642.78, 640.92]], s0: 0.5, s1: 10.5, floors: [-23.72, -21.04, -18.36, -15.68, -13], depth: 1.3, rail: 'metal' },
      { on: [[-642.28, 641.33], [-636.86, 634.85]], s0: 0.5, s1: 7.75, floors: [-23.72, -21.04, -18.36, -15.68, -13], depth: 1.3, rail: 'metal' }
    ],
    doors: [
      { on: [[-644.3, 628.62], [-657.59, 644.48]], s: 10.35, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A block of flats (no address in the register, four storeys) under a flat roof (−11.73; batch 3 of 11/1744/1003).
    // Mapillary's view of 2013 from the river path north-east of it shows it behind its yellow neighbour: a pale
    // grey-white front with rows of plain windows, built so (not sure); balconies are guessed.
    id: 'w121123876', name: 'the block by the Brämabüelstrasse',
    exclude: [{ x: -645.9, z: 682.8, r: 3 }],
    floor: -27.54, storey: 3.1, base: -28.59, colour: C.lightGrey, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-641.1, 676.98], [-641.85, 677.73], [-651.81, 667.71], [-661.86, 677.69], [-651.17, 688.46], [-650.3, 687.6], [-640, 697.95], [-630.07, 688.08]], top: -11.73 }
    ],
    roofs: [],
    outline: [[-641.1, 676.98], [-641.85, 677.73], [-651.81, 667.71], [-661.86, 677.69], [-651.17, 688.46], [-650.3, 687.6], [-640, 697.95], [-630.07, 688.08]],
    cornice: { out: 0.4, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[-640, 697.95], [-630.07, 688.08]], s0: 0.5, s1: 13.5, floors: [-24.44, -21.34, -18.24, -15.14], depth: 1.3, rail: 'metal' }
    ],
    doors: [
      { on: [[-651.81, 667.71], [-661.86, 677.69]], s: 7.08, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // Flats of 1971 (Brämabüelstrasse 5 and 5a, six storeys) under one flat roof (−1.1) with a lower wing (−17.76; batch 6
    // of 11/1744/1004, which holds both houses OpenStreetMap draws apart, w124795013 and w124795015). No photograph found:
    // white render, brown shutters and timber balconies on white slabs are guessed.
    id: 'w124795013', name: 'the flats at Brämabüelstrasse 5 and 5a',
    exclude: [{ x: -638.3, z: 556.9, r: 3 }],
    floor: -22.85, storey: 3.06, base: -23.9, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w124795015'],
    parts: [
      { ring: [[-630.61, 554.41], [-634.03, 559.76], [-635.18, 559.03], [-638.64, 564.45], [-637.34, 565.28], [-637.44, 565.43], [-632.44, 568.62], [-625.42, 557.6], [-629.56, 554.96], [-629.61, 555.05]], top: -17.76 },
      { ring: [[-629.61, 555.05], [-624.64, 547.25], [-625.79, 546.52], [-622.18, 540.86], [-629.91, 535.93], [-635.05, 543.98], [-635.93, 543.42], [-637.77, 546.3], [-636.68, 546.99], [-641.58, 554.69], [-642.74, 553.95], [-647.81, 561.9], [-648.77, 561.29], [-650.74, 564.37], [-649.5, 565.16], [-654.52, 573.03], [-646.77, 577.96], [-643.41, 572.69], [-642.46, 573.3], [-637.34, 565.28], [-638.64, 564.45], [-635.18, 559.03], [-634.03, 559.76], [-630.61, 554.41]], top: -1.1 }
    ],
    roofs: [],
    outline: [[-629.55, 554.96], [-624.64, 547.25], [-625.79, 546.52], [-622.18, 540.86], [-629.91, 535.93], [-635.05, 543.98], [-635.93, 543.42], [-637.77, 546.3], [-636.68, 546.99], [-641.58, 554.69], [-642.74, 553.95], [-647.81, 561.9], [-648.77, 561.29], [-650.74, 564.37], [-649.5, 565.16], [-654.52, 573.03], [-646.77, 577.96], [-643.41, 572.69], [-642.46, 573.3], [-637.44, 565.43], [-632.44, 568.62], [-625.42, 557.6]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[-642.46, 573.3], [-637.34, 565.28]], s0: 0.5, s1: 9, floors: [-19.79, -16.73, -13.67, -10.61, -7.55, -4.49], depth: 1.4, rail: 'timberWhite' },
      { on: [[-629.61, 555.05], [-624.64, 547.25]], s0: 0.5, s1: 8.5, floors: [-19.79, -16.73, -13.67, -10.61, -7.55, -4.49], depth: 1.4, rail: 'timberWhite' },
      { on: [[-654.52, 573.03], [-646.77, 577.96]], s0: 0.5, s1: 8.5, floors: [-16.73, -13.67, -10.61, -7.55, -4.49], depth: 1.4, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[-625.42, 557.6], [-629.56, 554.96]], s: 2.46, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // Flats of 1964 (Brämabüelstrasse 4, four storeys) under a flat roof (−11.48; batch 1 of 11/1744/1003). Mapillary's
    // view of 2013 from the river path north-east of it (sure: the nearest house on the camera's right) shows a pale
    // yellow-green front with plain windows in white frames and a grey plinth: built so; balconies none seen.
    id: 'w121123888', name: 'the flats at Brämabüelstrasse 4',
    exclude: [{ x: -624.2, z: 659.6, r: 3 }],
    floor: -26.9, storey: 3.02, base: -27.95, colour: C.paleLime, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-629.86, 645.09], [-640.38, 655.54], [-630.68, 665.3], [-629.72, 664.35], [-620, 674.14], [-608.16, 662.37], [-617.84, 652.64], [-620.11, 654.9]], top: -11.48 }
    ],
    roofs: [],
    outline: [[-629.86, 645.09], [-640.38, 655.54], [-630.68, 665.3], [-629.72, 664.35], [-620, 674.14], [-608.16, 662.37], [-617.84, 652.64], [-620.11, 654.9]],
    cornice: { out: 0.4, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    doors: [
      { on: [[-629.86, 645.09], [-640.38, 655.54]], s: 7.41, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // Flats of 1971 (Brämabüelstrasse 3, three storeys) under a flat roof (−9.39; batch 3 of 11/1744/1004). No photograph:
    // broken white render, green shutters and timber balconies are guessed.
    id: 'w116881185', name: 'the flats at Brämabüelstrasse 3',
    exclude: [{ x: -624.8, z: 599.5, r: 3 }],
    floor: -24.58, storey: 2.98, base: -25.63, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-612.12, 600.94], [-631.54, 588.67], [-637.52, 598.13], [-618.09, 610.4]], top: -9.39 }
    ],
    roofs: [],
    outline: [[-612.12, 600.94], [-631.54, 588.67], [-637.52, 598.13], [-618.09, 610.4]],
    cornice: { out: 0.4, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[-637.52, 598.13], [-618.09, 610.4]], s0: 0.5, s1: 22.25, floors: [-21.6, -18.62, -15.64, -12.66], depth: 1.3, rail: 'timberWhite' },
      { on: [[-618.09, 610.4], [-612.12, 600.94]], s0: 0.5, s1: 10.5, floors: [-21.6, -18.62, -15.64, -12.66], depth: 1.3, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[-618.09, 610.4], [-612.12, 600.94]], s: 5.59, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house (Brämabüelstrasse 5b, three storeys) under a flat roof (−7.09) beside a low wide wing (−18.37; batch 4 of
    // 11/1744/1004). No photograph: cream render, brown shutters and timber balconies are guessed.
    id: 'w116881213', name: 'the house at Brämabüelstrasse 5b',
    exclude: [{ x: -609.4, z: 574.2, r: 3 }],
    floor: -24.24, storey: 2.78, base: -25.29, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-615.81, 563.87], [-628.13, 583.18], [-608.92, 595.42], [-596.55, 576.02], [-597.41, 575.47], [-597.46, 575.56]], top: -18.37 },
      { ring: [[-597.02, 559.66], [-602.01, 556.48], [-602.7, 557.56], [-609.85, 553], [-616.5, 563.43], [-597.46, 575.56], [-590.76, 565.04], [-597.65, 560.65]], top: -7.09 }
    ],
    roofs: [],
    outline: [[-615.81, 563.87], [-628.13, 583.18], [-608.92, 595.42], [-596.55, 576.02], [-597.4, 575.47], [-590.76, 565.04], [-597.65, 560.65], [-597.02, 559.66], [-602.01, 556.48], [-602.7, 557.56], [-609.85, 553], [-616.5, 563.43]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[-608.92, 595.42], [-596.55, 576.02]], s0: 0.5, s1: 22.5, floors: [-21.46], depth: 1.4, rail: 'timber' },
      { on: [[-628.13, 583.18], [-608.92, 595.42]], s0: 0.5, s1: 22.25, floors: [-21.46], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[-597.46, 575.56], [-590.76, 565.04]], s: 6.24, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house (no address in the register) under a saddle roof with two dormers (ridge −12.8, eaves −16.1; batch 0 of
    // 11/1744/1002). No photograph: white render, green shutters, dark boards on the top storey and a timber balcony are
    // guessed after the chalets of the street.
    id: 'w121123893', name: 'the chalet by the Bolgenstrasse',
    exclude: [{ x: -597.7, z: 803.2, r: 3 }],
    floor: -25.72, storey: 3.25, base: -26.77, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -19.22, colour: C.logs },
    parts: [
      { ring: [[-603.46, 812.85], [-587.54, 805.44], [-593.02, 793.69], [-607.45, 800.41], [-605.62, 804.33], [-607.84, 805.36], [-606, 809.32], [-603.53, 808.12], [-601.83, 811.77], [-603.59, 812.57]], roof: 0 },
      { ring: [[-600.62, 799.71], [-601.84, 797.1], [-595.04, 793.92], [-593.82, 796.54]], roof: 0 },
      { ring: [[-592.58, 805.91], [-591.5, 808.2], [-597.93, 811.2], [-599.01, 808.9]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-591.5, -14.83, 808.2, -592.58, -14.82, 805.91, -594.69, -13.08, 809.69],
        [-592.58, -14.82, 805.91, -594.62, -14.09, 805, -594.69, -13.08, 809.69],
        [-594.62, -14.09, 805, -597.44, -13.08, 803.78, -594.69, -13.08, 809.69],
        [-597.93, -14.83, 811.2, -594.69, -13.08, 809.69, -599.01, -14.82, 808.9],
        [-599.01, -14.82, 808.9, -594.69, -13.08, 809.69, -598.36, -14.09, 806.74],
        [-594.69, -13.08, 809.69, -597.44, -13.08, 803.78, -598.36, -14.09, 806.74],
        [-598.36, -14.09, 806.74, -597.44, -13.08, 803.78, -606.91, -12.76, 807.38],
        [-595.85, -13.1, 801.35, -598.03, -13.13, 802.31, -598.07, -13.08, 802.44],
        [-598.07, -13.08, 802.44, -598.19, -13.13, 802.39, -606.91, -12.76, 807.38],
        [-595.85, -13.1, 801.35, -598.7, -14.02, 800.36, -598.02, -13.13, 802.28],
        [-598.02, -13.13, 802.28, -598.7, -14.02, 800.36, -598.22, -13.13, 802.38],
        [-598.22, -13.13, 802.38, -598.7, -14.02, 800.36, -600.62, -14.63, 799.71],
        [-601.84, -14.62, 797.1, -600.62, -14.63, 799.71, -598.54, -13.1, 795.56],
        [-600.62, -14.63, 799.71, -598.7, -14.02, 800.36, -598.54, -13.1, 795.56],
        [-598.7, -14.02, 800.36, -595.85, -13.1, 801.35, -598.54, -13.1, 795.56],
        [-595.85, -13.1, 801.35, -594.64, -14.02, 798.46, -598.54, -13.1, 795.56],
        [-595.04, -14.62, 793.92, -598.54, -13.1, 795.56, -593.82, -14.63, 796.54],
        [-598.54, -13.1, 795.56, -594.64, -14.02, 798.46, -593.82, -14.63, 796.54],
        [-593.82, -14.63, 796.54, -594.64, -14.02, 798.46, -590.26, -12.76, 799.62],
        [-594.64, -14.02, 798.46, -595.85, -13.1, 801.35, -590.26, -12.76, 799.62],
        [-595.85, -13.1, 801.35, -598.07, -13.08, 802.44, -590.26, -12.76, 799.62],
        [-598.07, -13.08, 802.44, -606.91, -12.76, 807.38, -590.26, -12.76, 799.62],
        [-606.91, -12.76, 807.38, -597.44, -13.08, 803.78, -590.26, -12.76, 799.62],
        [-597.44, -13.08, 803.78, -594.62, -14.09, 805, -590.26, -12.76, 799.62],
        [-594.62, -14.09, 805, -592.58, -14.82, 805.91, -590.26, -12.76, 799.62],
        [-590.26, -12.76, 799.62, -592.58, -14.82, 805.91, -586.21, -16, 805.92],
        [-592.58, -14.82, 805.91, -591.5, -15.93, 808.2, -586.21, -16, 805.92],
        [-591.5, -15.93, 808.2, -597.93, -15.93, 811.2, -586.21, -16, 805.92],
        [-586.21, -16, 805.92, -597.93, -15.93, 811.2, -603.94, -16, 814.18],
        [-604.92, -14.99, 812.08, -603.94, -16, 814.18, -603.16, -15, 811.28],
        [-603.94, -16, 814.18, -597.93, -15.93, 811.2, -603.16, -15, 811.28],
        [-597.93, -15.93, 811.2, -599.01, -14.82, 808.9, -603.16, -15, 811.28],
        [-603.16, -15, 811.28, -599.01, -14.82, 808.9, -604.01, -14.12, 809.46],
        [-599.01, -14.82, 808.9, -598.36, -14.09, 806.74, -604.01, -14.12, 809.46],
        [-598.36, -14.09, 806.74, -606.91, -12.76, 807.38, -604.01, -14.12, 809.46],
        [-604.01, -14.12, 809.46, -606.91, -12.76, 807.38, -606.48, -14.14, 810.66],
        [-606.48, -14.14, 810.66, -606.91, -12.76, 807.38, -607.81, -12.76, 807.8],
        [-607.81, -12.76, 807.8, -606.91, -12.76, 807.38, -609.17, -14.16, 804.88],
        [-609.17, -14.16, 804.88, -606.91, -12.76, 807.38, -606.95, -14.16, 803.84],
        [-606.91, -12.76, 807.38, -598.22, -13.13, 802.38, -606.95, -14.16, 803.84],
        [-598.22, -13.13, 802.38, -600.62, -14.63, 799.71, -606.95, -14.16, 803.84],
        [-606.95, -14.16, 803.84, -600.62, -14.63, 799.71, -608.78, -16.05, 799.93],
        [-600.62, -14.63, 799.71, -601.84, -15.89, 797.1, -608.78, -16.05, 799.93],
        [-608.78, -16.05, 799.93, -601.84, -15.89, 797.1, -592.53, -16.05, 792.36],
        [-601.84, -15.89, 797.1, -595.04, -15.89, 793.92, -592.53, -16.05, 792.36],
        [-595.04, -15.89, 793.92, -593.82, -14.63, 796.54, -592.53, -16.05, 792.36],
        [-592.53, -16.05, 792.36, -593.82, -14.63, 796.54, -589.35, -12.76, 799.19],
        [-593.82, -14.63, 796.54, -590.26, -12.76, 799.62, -589.35, -12.76, 799.19],
        [-590.26, -12.76, 799.62, -586.21, -16, 805.92, -589.35, -12.76, 799.19],
        [-606.91, -12.76, 807.38, -598.19, -13.13, 802.39, -598.22, -13.13, 802.38],
        [-598.03, -13.13, 802.31, -595.85, -13.1, 801.35, -598.02, -13.13, 802.28]
      ]
    }],
    outline: [[-603.46, 812.85], [-598.29, 810.44], [-597.93, 811.2], [-591.5, 808.2], [-591.85, 807.45], [-587.54, 805.44], [-593.02, 793.69], [-594.77, 794.5], [-595.04, 793.92], [-601.84, 797.1], [-601.57, 797.67], [-607.45, 800.41], [-605.62, 804.33], [-607.84, 805.36], [-606, 809.32], [-603.53, 808.12], [-601.83, 811.77], [-603.59, 812.57]],
    balconies: [
      { on: [[-607.84, 805.36], [-606, 809.32]], s0: 0.5, s1: 3.75, floors: [-22.47, -19.22, -15.97], depth: 1.3, rail: 'timber' },
      { on: [[-607.45, 800.41], [-605.62, 804.33]], s0: 0.5, s1: 3.75, floors: [-22.47, -19.22], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-595.04, 793.92], [-601.84, 797.1]], s: 3.75, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-600.97, 805.6, -11.86]]
  },
  {
    // A block of flats (no address in the register, five storeys) under a flat roof (−8.51; batch 0 of 11/1744/1003).
    // Mapillary's views of 2013 from the meadow east of it (fairly sure: the bearing meets it) show a white block with
    // balconies to the south-east: white render, plain windows, metal balconies, built so.
    id: 'w121123868', name: 'the white block on the Brämabüelstrasse',
    exclude: [{ x: -599.8, z: 631.9, r: 3 }],
    floor: -27.35, storey: 3.09, base: -28.4, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-584.01, 631.82], [-606.62, 617.67], [-615.67, 632.14], [-593.05, 646.29]], top: -8.51 }
    ],
    roofs: [],
    outline: [[-584.01, 631.82], [-606.62, 617.67], [-615.67, 632.14], [-593.05, 646.29]],
    cornice: { out: 0.4, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[-615.67, 632.14], [-593.05, 646.29]], s0: 0.5, s1: 26, floors: [-21.17, -18.08, -14.99, -11.9], depth: 1.4, rail: 'metal' },
      { on: [[-593.05, 646.29], [-584.01, 631.82]], s0: 0.5, s1: 16.5, floors: [-24.26, -21.17, -18.08, -14.99, -11.9], depth: 1.4, rail: 'metal' }
    ],
    doors: [
      { on: [[-606.62, 617.67], [-615.67, 632.14]], s: 8.53, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house of three storeys (Bolgenstrasse 7a) under a saddle roof (ridge −12.2, eaves −15.9; batch 1 of 11/1744/1002).
    // No photograph: cream render, brown shutters, dark boards on the top storey and a timber balcony are guessed.
    id: 'w121123880', name: 'the chalet at Bolgenstrasse 7a',
    exclude: [{ x: -575.7, z: 771.7, r: 3 }],
    floor: -24.4, storey: 2.9, base: -25.45, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -18.6, colour: C.logs },
    parts: [
      { ring: [[-585.3, 773.93], [-582.01, 772.39], [-584.08, 767.98], [-571.83, 762.25], [-565.97, 774.77], [-579.71, 781.2], [-581.65, 777.07], [-583.44, 777.91]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-576.61, -15.32, 779.75, -576.78, -15.41, 779.83, -577.07, -15.79, 781.07],
        [-576.78, -15.41, 779.83, -577.49, -15.8, 780.16, -577.07, -15.79, 781.07],
        [-566.73, -15.32, 775.13, -565.29, -15.79, 775.56, -566.53, -15.41, 775.03],
        [-566.53, -15.41, 775.03, -565.29, -15.79, 775.56, -565.97, -15.68, 774.77],
        [-565.29, -15.79, 775.56, -568.56, -15.9, 768.56, -565.97, -15.68, 774.77],
        [-568.56, -15.9, 768.56, -568.82, -15.78, 768.68, -565.97, -15.68, 774.77],
        [-582.01, -15.27, 772.39, -582.26, -15.28, 771.86, -582.92, -15.74, 772.81],
        [-582.92, -15.74, 772.81, -582.26, -15.28, 771.86, -583.34, -15.75, 771.91],
        [-582.26, -15.28, 771.86, -582.77, -15.28, 770.78, -583.34, -15.75, 771.91],
        [-582.77, -15.28, 770.78, -584.03, -15.3, 768.08, -583.34, -15.75, 771.91],
        [-584.03, -15.3, 768.08, -585.41, -15.79, 767.5, -583.34, -15.75, 771.91],
        [-574.84, -15.34, 763.66, -574.09, -15.78, 763.31, -574.8, -15.4, 763.5],
        [-574.8, -15.4, 763.5, -574.09, -15.78, 763.31, -574.51, -15.78, 762.4],
        [-576.61, -15.32, 779.75, -577.07, -15.79, 781.07, -566.73, -15.32, 775.13],
        [-566.73, -15.32, 775.13, -577.07, -15.79, 781.07, -565.29, -15.79, 775.56],
        [-574.22, -12.91, 772.86, -568.82, -12.22, 768.69, -584.36, -12.22, 775.95],
        [-584.36, -12.22, 775.95, -568.82, -12.22, 768.69, -576.85, -12.8, 771],
        [-576.85, -12.8, 771, -568.82, -12.22, 768.69, -574.84, -15.34, 763.66],
        [-574.51, -15.78, 762.4, -574.8, -15.4, 763.5, -571.35, -15.78, 760.92],
        [-574.8, -15.4, 763.5, -574.84, -15.34, 763.66, -571.35, -15.78, 760.92],
        [-574.84, -15.34, 763.66, -568.82, -12.22, 768.69, -571.35, -15.78, 760.92],
        [-571.35, -15.78, 760.92, -568.82, -12.22, 768.69, -567.92, -12.22, 768.26],
        [-565.29, -15.79, 775.56, -564.64, -15.79, 775.25, -566.73, -15.32, 775.13],
        [-564.64, -15.79, 775.25, -567.92, -12.22, 768.26, -566.73, -15.32, 775.13],
        [-567.92, -12.22, 768.26, -568.82, -12.22, 768.69, -566.73, -15.32, 775.13],
        [-568.82, -12.22, 768.69, -574.22, -12.91, 772.86, -566.73, -15.32, 775.13],
        [-574.22, -12.91, 772.86, -572.01, -12.91, 777.6, -566.73, -15.32, 775.13],
        [-565.29, -15.79, 775.56, -566.73, -15.32, 775.13, -571.59, -12.91, 778.5],
        [-566.73, -15.32, 775.13, -572.01, -12.91, 777.6, -571.59, -12.91, 778.5],
        [-577.07, -15.79, 781.07, -571.59, -12.91, 778.5, -576.61, -15.32, 779.75],
        [-571.59, -12.91, 778.5, -572.01, -12.91, 777.6, -576.61, -15.32, 779.75],
        [-572.01, -12.91, 777.6, -574.22, -12.91, 772.86, -576.61, -15.32, 779.75],
        [-577.07, -15.79, 781.07, -576.61, -15.32, 779.75, -580.2, -15.79, 782.53],
        [-580.2, -15.79, 782.53, -576.61, -15.32, 779.75, -582.13, -13.68, 778.4],
        [-576.61, -15.32, 779.75, -574.22, -12.91, 772.86, -582.13, -13.68, 778.4],
        [-574.22, -12.91, 772.86, -584.36, -12.22, 775.95, -582.13, -13.68, 778.4],
        [-582.13, -13.68, 778.4, -584.36, -12.22, 775.95, -583.93, -13.68, 779.24],
        [-583.93, -13.68, 779.24, -584.36, -12.22, 775.95, -585.26, -12.22, 776.38],
        [-585.26, -12.22, 776.38, -584.36, -12.22, 775.95, -586.63, -13.65, 773.45],
        [-586.63, -13.65, 773.45, -584.36, -12.22, 775.95, -583.34, -13.65, 771.91],
        [-584.36, -12.22, 775.95, -576.85, -12.8, 771, -583.34, -13.65, 771.91],
        [-576.85, -12.8, 771, -581.85, -14.53, 768.99, -583.34, -13.65, 771.91],
        [-585.41, -15.79, 767.5, -583.34, -13.65, 771.91, -584.03, -15.3, 768.08],
        [-583.34, -13.65, 771.91, -581.85, -14.53, 768.99, -584.03, -15.3, 768.08],
        [-585.41, -15.79, 767.5, -584.03, -15.3, 768.08, -579.73, -12.8, 764.84],
        [-584.03, -15.3, 768.08, -581.85, -14.53, 768.99, -579.73, -12.8, 764.84],
        [-581.85, -14.53, 768.99, -576.85, -12.8, 771, -579.73, -12.8, 764.84],
        [-576.85, -12.8, 771, -574.84, -15.34, 763.66, -579.73, -12.8, 764.84],
        [-574.84, -15.34, 763.66, -574.8, -15.4, 763.5, -579.73, -12.8, 764.84],
        [-579.73, -12.8, 764.84, -574.8, -15.4, 763.5, -574.51, -15.78, 762.4]
      ]
    }],
    steps: [
      [-574.51, -15.79, 762.4, -585.4, -15.78, 767.5, -579.73, -12.8, 764.84]
    ],
    outline: [[-585.3, 773.93], [-582.01, 772.39], [-584.08, 767.98], [-571.83, 762.25], [-565.97, 774.77], [-579.71, 781.2], [-581.65, 777.07], [-583.44, 777.91]],
    balconies: [
      { on: [[-584.08, 767.98], [-582.01, 772.39]], s0: 0.5, s1: 4.25, floors: [-21.5, -18.6], depth: 1.3, rail: 'timber' },
      { on: [[-581.65, 777.07], [-579.71, 781.2]], s0: 0.5, s1: 3.5, floors: [-21.5], depth: 1.3, rail: 'timber' },
      { on: [[-581.65, 777.07], [-579.71, 781.2]], s0: 0.5, s1: 4, floors: [-18.6], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-582.01, 772.39], [-585.3, 773.93]], s: 1.82, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-574.37, 770.29, -11.32]]
  },
  {
    // The Chesa sul Muot (Bolgenstrasse 20, two storeys and its gable) under two saddle roofs (ridges 6.5 and 7.6; batch 0
    // of 11/1744/1001 and 2 of 11/1745/1001). No photograph found: white render, green shutters, dark boards in the gables
    // and a carved balcony are guessed.
    id: 'w121123881', name: 'the Chesa sul Muot',
    exclude: [{ x: -571.8, z: 864.8, r: 3 }, { x: -563.9, z: 867.2, r: 3 }],
    floor: -5.82, storey: 3.21, base: -6.87, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 0.6, colour: C.logs },
    parts: [
      { ring: [[-569.07, 872.14], [-576.27, 870.55], [-573.45, 857.77], [-566.25, 859.36]], roof: 0 },
      { ring: [[-566.25, 859.37], [-565.69, 859.49], [-566.18, 861.67], [-558.54, 863.29], [-561.13, 875.01], [-569.31, 873.21]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-577.47, 3.84, 871.31, -574.92, 6.46, 864.43, -575.9, 6.46, 864.21],
        [-575.9, 6.46, 864.21, -574.92, 6.46, 864.43, -574.21, 3.55, 856.58],
        [-567.01, 3.55, 858.17, -574.21, 3.55, 856.58, -567.23, 3.92, 859.15],
        [-574.21, 3.55, 856.58, -574.92, 6.46, 864.43, -567.23, 3.92, 859.15],
        [-574.92, 6.46, 864.43, -568.7, 6.46, 865.8, -567.23, 3.92, 859.15],
        [-566.25, 3.92, 859.37, -567.23, 3.92, 859.15, -567.72, 6.46, 866.02],
        [-567.23, 3.92, 859.15, -568.7, 6.46, 865.8, -567.72, 6.46, 866.02],
        [-567.72, 6.46, 866.02, -568.7, 6.46, 865.8, -569.07, 4.2, 872.14],
        [-568.7, 6.46, 865.8, -574.92, 6.46, 864.43, -569.07, 4.2, 872.14],
        [-574.92, 6.46, 864.43, -577.47, 3.84, 871.31, -569.07, 4.2, 872.14],
        [-569.07, 4.2, 872.14, -577.47, 3.84, 871.31, -569.29, 3.84, 873.12]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-564.98, 4.63, 860.9, -560.08, 7.63, 870.25, -557.35, 4.6, 862.52],
        [-557.35, 4.6, 862.52, -560.08, 7.63, 870.25, -559.1, 7.63, 870.47],
        [-559.1, 7.63, 870.47, -560.08, 7.63, 870.25, -560.37, 5.69, 876.21],
        [-560.37, 5.69, 876.21, -560.08, 7.63, 870.25, -570.5, 5.69, 873.96],
        [-560.08, 7.63, 870.25, -568.26, 7.63, 868.44, -570.5, 5.69, 873.96],
        [-570.5, 5.69, 873.96, -568.26, 7.63, 868.44, -569.23, 7.63, 868.23],
        [-568.7, 6.7, 865.8, -569.23, 7.63, 868.23, -567.72, 6.7, 866.02],
        [-569.23, 7.63, 868.23, -568.26, 7.63, 868.44, -567.72, 6.7, 866.02],
        [-568.26, 7.63, 868.44, -560.08, 7.63, 870.25, -567.72, 6.7, 866.02],
        [-560.08, 7.63, 870.25, -564.98, 4.63, 860.9, -567.72, 6.7, 866.02],
        [-567.72, 6.7, 866.02, -564.98, 4.63, 860.9, -566.25, 4.17, 859.36],
        [-567.23, 4.17, 859.15, -566.25, 4.17, 859.36, -567.01, 3.79, 858.17],
        [-567.01, 3.79, 858.17, -566.25, 4.17, 859.36, -564.5, 3.79, 858.73],
        [-566.25, 4.17, 859.36, -564.98, 4.63, 860.9, -564.5, 3.79, 858.73]
      ]
    }],
    outline: [[-569.31, 873.21], [-561.13, 875.01], [-558.54, 863.29], [-566.18, 861.67], [-565.69, 859.49], [-573.45, 857.77], [-576.27, 870.55], [-569.07, 872.14]],
    balconies: [
      { on: [[-573.45, 857.77], [-576.27, 870.55]], s0: 0.5, s1: 12.5, floors: [-2.61, 0.6], depth: 1.2, rail: 'carved' }
    ],
    doors: [
      { on: [[-561.13, 875.01], [-558.54, 863.29]], s: 6, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-562.45, 868.81, 8.53]]
  },
  {
    // The Bea Casa (Bolgenstrasse 22, two storeys and its gable; a house with a workshop, a granary and a hut in the
    // register) under a saddle roof (ridge 12.5, eaves 8.9; batch 1 of 11/1745/1001). No photograph found: broken white
    // render, brown shutters, dark boards in the gable and a timber balcony are guessed.
    id: 'w121123865', name: 'the Bea Casa',
    exclude: [{ x: -563.5, z: 903.2, r: 3 }],
    floor: -1.74, storey: 2.69, base: -2.79, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 6.33, colour: C.logs },
    parts: [
      { ring: [[-561.67, 897.49], [-561.69, 896.73], [-570.72, 896.99], [-570.41, 908.31], [-561.44, 908.12], [-561.4, 909.62], [-556.32, 909.48], [-556.66, 897.32]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-555.52, 12.51, 902.24, -556.52, 12.51, 902.26, -555.3, 8.93, 910.45],
        [-562.37, 8.93, 910.65, -555.3, 8.93, 910.45, -562.41, 9.59, 909.14],
        [-555.3, 8.93, 910.45, -556.52, 12.51, 902.26, -562.41, 9.59, 909.14],
        [-556.52, 12.51, 902.26, -570.56, 12.5, 902.65, -562.41, 9.59, 909.14],
        [-562.41, 9.59, 909.14, -570.56, 12.5, 902.65, -571.38, 9.61, 909.33],
        [-571.38, 9.61, 909.33, -570.56, 12.5, 902.65, -571.56, 12.5, 902.68],
        [-571.56, 12.5, 902.68, -570.56, 12.5, 902.65, -571.75, 9.5, 896.01],
        [-560.72, 9.5, 895.71, -571.75, 9.5, 896.01, -560.7, 9.84, 896.45],
        [-571.75, 9.5, 896.01, -570.56, 12.5, 902.65, -560.7, 9.84, 896.45],
        [-570.56, 12.5, 902.65, -556.52, 12.51, 902.26, -560.7, 9.84, 896.45],
        [-560.7, 9.84, 896.45, -556.52, 12.51, 902.26, -555.69, 9.82, 896.29],
        [-556.52, 12.51, 902.26, -555.52, 12.51, 902.24, -555.69, 9.82, 896.29]
      ]
    }],
    outline: [[-561.67, 897.49], [-561.69, 896.73], [-570.72, 896.99], [-570.41, 908.31], [-561.44, 908.12], [-561.4, 909.62], [-556.32, 909.48], [-556.66, 897.32]],
    balconies: [
      { on: [[-570.72, 896.99], [-570.41, 908.31]], s0: 0.5, s1: 10.75, floors: [0.95, 3.64, 6.33], depth: 1.2, rail: 'timber' },
      { on: [[-570.72, 896.99], [-570.41, 908.31]], s0: 3.5, s1: 8, floors: [9.02], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[-556.32, 909.48], [-556.66, 897.32]], s: 6.08, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-561.16, 901.49, 13.41]]
  },
  {
    // A house of three storeys (Bolgenstrasse 16) under a saddle roof (ridge 4.3, eaves 0.8) with a lower annex under its
    // own roof and a flat-roofed porch (batches 4, 0 of 11/1745/1002 and 0 of 11/1745/1001). No photograph: white render,
    // green shutters, dark boards on the top storey and a timber balcony are guessed.
    id: 'w121123871', name: 'the house at Bolgenstrasse 16',
    exclude: [{ x: -556.9, z: 838.1, r: 3 }, { x: -558.6, z: 829.5, r: 3 }, { x: -553.3, z: 827.2, r: 3 }],
    floor: -7.77, storey: 2.88, base: -8.82, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -2.01, colour: C.logs },
    parts: [
      { ring: [[-559.42, 836.09], [-559.64, 839.93], [-554.33, 840.23], [-554.12, 836.39]], top: 1.74 },
      { ring: [[-553.33, 823.32], [-554.06, 836.39], [-563.86, 835.84], [-563.13, 822.77]], roof: 0 },
      { ring: [[-553.34, 823.52], [-550.04, 823.71], [-550.46, 831.22], [-553.76, 831.04]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-564.59, 4.31, 830.88, -563.59, 4.31, 830.93, -564.07, 0.84, 821.71],
        [-564.07, 0.84, 821.71, -563.59, 4.31, 830.93, -552.27, 0.84, 822.37],
        [-563.59, 4.31, 830.93, -553.78, 4.31, 831.48, -552.27, 0.84, 822.37],
        [-552.27, 0.84, 822.37, -553.78, 4.31, 831.48, -552.79, 4.31, 831.54],
        [-552.79, 4.31, 831.54, -553.78, 4.31, 831.48, -553.12, 1.8, 837.44],
        [-553.78, 4.31, 831.48, -563.59, 4.31, 830.93, -553.12, 1.8, 837.44],
        [-553.12, 1.8, 837.44, -563.59, 4.31, 830.93, -564.92, 1.8, 836.78],
        [-563.59, 4.31, 830.93, -564.59, 4.31, 830.88, -564.92, 1.8, 836.78]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-553.58, 2.44, 827.82, -550.27, 2.44, 828, -553.34, 0.72, 823.52],
        [-557.72, 0.64, 823.07, -553.33, 0.64, 823.32, -557.69, 0.42, 822.53],
        [-557.69, 0.42, 822.53, -553.33, 0.64, 823.32, -549.24, 0.42, 823],
        [-553.33, 0.64, 823.32, -553.34, 0.72, 823.52, -549.24, 0.42, 823],
        [-553.34, 0.72, 823.52, -550.27, 2.44, 828, -549.24, 0.42, 823],
        [-549.24, 0.42, 823, -550.27, 2.44, 828, -549.53, 2.44, 828.04],
        [-549.53, 2.44, 828.04, -550.27, 2.44, 828, -549.75, 0.44, 832.01],
        [-553.8, 0.44, 831.79, -549.75, 0.44, 832.01, -553.76, 0.82, 831.04],
        [-549.75, 0.44, 832.01, -550.27, 2.44, 828, -553.76, 0.82, 831.04],
        [-550.27, 2.44, 828, -553.58, 2.44, 827.82, -553.76, 0.82, 831.04]
      ]
    }],
    outline: [[-563.13, 822.77], [-563.86, 835.84], [-559.42, 836.09], [-559.64, 839.93], [-554.33, 840.23], [-554.12, 836.39], [-554.06, 836.39], [-553.76, 831.04], [-550.46, 831.22], [-550.04, 823.71], [-553.34, 823.52], [-553.33, 823.32]],
    balconies: [
      { on: [[-563.13, 822.77], [-563.86, 835.84]], s0: 0.5, s1: 12.5, floors: [-4.89, -2.01], depth: 1.2, rail: 'timber' },
      { on: [[-563.13, 822.77], [-563.86, 835.84]], s0: 5.75, s1: 10.25, floors: [0.87], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[-550.46, 831.22], [-550.04, 823.71]], s: 3.76, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-552.21, 828.8, 3.34]]
  },
  {
    // A stable (Bolgenstrasse 26.1, one storey and its loft) under a saddle roof (ridge 19.4, eaves 15.1; batch 16 of
    // 11/1745/1000). No photograph: a rubble plinth storey, dark boards over it, hay doors and a dark roof are guessed.
    id: 'w121123885', name: 'the stable at Bolgenstrasse 26',
    exclude: [{ x: -549.7, z: 972.6, r: 3 }],
    floor: 5.26, storey: 3.23, base: 4.21, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 8.49, colour: C.barn },
    winUpTo: 8.49,
    parts: [
      { ring: [[-548.6, 979.78], [-547.17, 980.64], [-540.44, 969.37], [-540.68, 967.66], [-551.36, 961.28], [-559.18, 974.39], [-554.6, 977.1]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-546.48, 19.38, 963.62, -546.74, 19.38, 964.05, -540.22, 15.73, 967.35],
        [-540.22, 15.73, 967.35, -546.74, 19.38, 964.05, -539.92, 15.05, 969.47],
        [-546.99, 15.05, 981.32, -539.92, 15.05, 969.47, -548.42, 15.89, 980.47],
        [-551.57, 16.2, 984.53, -551.02, 15.87, 984.86, -551.31, 16.2, 984.1],
        [-551.02, 15.87, 984.86, -548.42, 15.89, 980.47, -551.31, 16.2, 984.1],
        [-551.31, 16.2, 984.1, -548.42, 15.89, 980.47, -549.11, 16.2, 980.4],
        [-548.42, 15.89, 980.47, -539.92, 15.05, 969.47, -549.11, 16.2, 980.4],
        [-539.92, 15.05, 969.47, -546.74, 19.38, 964.05, -549.11, 16.2, 980.4],
        [-549.11, 16.2, 980.4, -546.74, 19.38, 964.05, -554.56, 19.38, 977.15],
        [-554.56, 19.38, 977.15, -546.74, 19.38, 964.05, -559.18, 16.71, 974.39],
        [-559.61, 16.46, 974.13, -559.18, 16.71, 974.39, -551.53, 16.46, 960.6],
        [-559.18, 16.71, 974.39, -546.74, 19.38, 964.05, -551.53, 16.46, 960.6],
        [-546.74, 19.38, 964.05, -546.48, 19.38, 963.62, -551.53, 16.46, 960.6]
      ]
    }],
    outline: [[-548.6, 979.78], [-547.17, 980.64], [-540.44, 969.37], [-540.68, 967.66], [-551.36, 961.28], [-559.18, 974.39], [-554.6, 977.1]],
    doors: [
      { on: [[-547.17, 980.64], [-540.44, 969.37]], s: 6.56, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-551.36, 961.28], [-559.18, 974.39]], s: 7.63, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of 1981 (Bolgenstrasse 26, three storeys) under a saddle roof (ridge 19.8) with two small annexes under
    // their own roofs (batches 11, 7 and 5 of 11/1745/1000). No photograph: white render, brown shutters, dark boards on
    // the top storey and a timber balcony are guessed.
    id: 'w121123866', name: 'the house at Bolgenstrasse 26',
    exclude: [{ x: -546.5, z: 1002, r: 3 }, { x: -541.5, z: 1006.1, r: 3 }, { x: -543.8, z: 1006.1, r: 3 }],
    floor: 7.22, storey: 2.96, base: 6.17, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 13.14, colour: C.logs },
    parts: [
      { ring: [[-551.22, 1009.07], [-551.68, 995.36], [-541.81, 995.03], [-541.35, 1008.74]], roof: 0 },
      { ring: [[-541.52, 1003.61], [-538.42, 1003.5], [-538.25, 1008.58], [-541.35, 1008.68]], roof: 1 },
      { ring: [[-546.05, 1005.6], [-545.94, 1008.94], [-541.49, 1008.8], [-541.6, 1005.55]], roof: 2 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-552.19, 15.99, 1010.1, -551.45, 19.8, 1002.17, -552.45, 19.8, 1002.2],
        [-552.45, 19.8, 1002.2, -551.45, 19.8, 1002.17, -552.71, 16.06, 994.39],
        [-552.71, 16.06, 994.39, -551.45, 19.8, 1002.17, -540.84, 16.06, 993.99],
        [-551.45, 19.8, 1002.17, -541.58, 19.8, 1001.84, -540.84, 16.06, 993.99],
        [-540.84, 16.06, 993.99, -541.58, 19.8, 1001.84, -540.58, 19.8, 1001.81],
        [-540.32, 15.99, 1009.71, -540.58, 19.8, 1001.81, -541.6, 18.01, 1005.55],
        [-540.58, 19.8, 1001.81, -541.58, 19.8, 1001.84, -541.6, 18.01, 1005.55],
        [-541.6, 18.01, 1005.55, -541.58, 19.8, 1001.84, -544.08, 18.98, 1003.62],
        [-541.58, 19.8, 1001.84, -551.45, 19.8, 1002.17, -544.08, 18.98, 1003.62],
        [-544.08, 18.98, 1003.62, -551.45, 19.8, 1002.17, -546.05, 18.06, 1005.6],
        [-551.45, 19.8, 1002.17, -552.19, 15.99, 1010.1, -546.05, 18.06, 1005.6],
        [-546.05, 18.06, 1005.6, -552.19, 15.99, 1010.1, -545.94, 16.47, 1008.89],
        [-545.94, 16.47, 1008.89, -552.19, 15.99, 1010.1, -545.94, 16.45, 1008.94],
        [-552.19, 15.99, 1010.1, -540.32, 15.99, 1009.71, -545.94, 16.45, 1008.94],
        [-545.94, 16.45, 1008.94, -540.32, 15.99, 1009.71, -541.49, 16.44, 1008.8],
        [-541.49, 16.44, 1008.8, -540.32, 15.99, 1009.71, -541.5, 16.47, 1008.74],
        [-540.32, 15.99, 1009.71, -541.6, 18.01, 1005.55, -541.5, 16.47, 1008.74]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-541.54, 17.42, 1003.11, -541.52, 17.66, 1003.61, -537.94, 17.42, 1002.99],
        [-541.52, 17.66, 1003.61, -538.33, 18.92, 1006.09, -537.94, 17.42, 1002.99],
        [-537.94, 17.42, 1002.99, -538.33, 18.92, 1006.09, -537.84, 18.92, 1006.08],
        [-537.84, 18.92, 1006.08, -538.33, 18.92, 1006.09, -537.74, 17.42, 1009.06],
        [-545.12, 17.62, 1008.92, -545.1, 17.42, 1009.31, -541.49, 17.62, 1008.8],
        [-545.1, 17.42, 1009.31, -537.74, 17.42, 1009.06, -541.49, 17.62, 1008.8],
        [-541.49, 17.62, 1008.8, -537.74, 17.42, 1009.06, -541.35, 17.64, 1008.74],
        [-541.35, 17.64, 1008.74, -537.74, 17.42, 1009.06, -541.35, 17.67, 1008.68],
        [-537.74, 17.42, 1009.06, -538.33, 18.92, 1006.09, -541.35, 17.67, 1008.68],
        [-541.35, 17.67, 1008.68, -538.33, 18.92, 1006.09, -541.44, 18.92, 1006.2],
        [-538.33, 18.92, 1006.09, -541.52, 17.66, 1003.61, -541.44, 18.92, 1006.2]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-540.46, 18.96, 1009.76, -543.91, 20.33, 1008.88, -543.87, 20.33, 1009.88],
        [-543.87, 20.33, 1009.88, -543.91, 20.33, 1008.88, -546.91, 18.96, 1009.98],
        [-546.91, 18.96, 1009.98, -543.91, 20.33, 1008.88, -547.02, 18.96, 1006.57],
        [-547.02, 18.96, 1006.57, -543.91, 20.33, 1008.88, -546.05, 19.41, 1005.6],
        [-546.05, 19.41, 1005.6, -543.91, 20.33, 1008.88, -544.08, 20.33, 1003.62],
        [-544.08, 20.33, 1003.62, -543.91, 20.33, 1008.88, -541.6, 19.36, 1005.55],
        [-541.6, 19.36, 1005.55, -543.91, 20.33, 1008.88, -541.45, 19.3, 1005.67],
        [-543.91, 20.33, 1008.88, -540.46, 18.96, 1009.76, -541.45, 19.3, 1005.67],
        [-541.57, 19.3, 1002.26, -541.45, 19.3, 1005.67, -540.71, 18.96, 1002.23],
        [-541.45, 19.3, 1005.67, -540.46, 18.96, 1009.76, -540.71, 18.96, 1002.23]
      ]
    }],
    outline: [[-541.35, 1008.74], [-541.35, 1008.68], [-538.25, 1008.58], [-538.42, 1003.5], [-541.52, 1003.61], [-541.81, 995.03], [-551.68, 995.36], [-551.22, 1009.07], [-545.94, 1008.89], [-545.94, 1008.94], [-541.49, 1008.8], [-541.49, 1008.74]],
    balconies: [
      { on: [[-551.68, 995.36], [-551.22, 1009.07]], s0: 0.5, s1: 13, floors: [10.18, 13.14], depth: 1.2, rail: 'timber' },
      { on: [[-551.68, 995.36], [-551.22, 1009.07]], s0: 4.25, s1: 9.25, floors: [16.1], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[-541.35, 1008.74], [-541.81, 995.03]], s: 6.86, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-548.27, 1002.96, 20.7]]
  },
  {
    // An old house of 1900 (Bolgenstrasse 15, four storeys down the slope) under saddle roofs (ridges 31.1 and 31.9) with
    // a flat-roofed annex (26.28; batches 0, 4, 12 and 19 of 11/1745/1000). No photograph: broken white render, green
    // shutters, dark logs on the top storey and a carved balcony are guessed after the farmhouses of the valley.
    id: 'w313792704', name: 'the old house at Bolgenstrasse 15',
    exclude: [{ x: -500.8, z: 1000.1, r: 3 }, { x: -505.9, z: 993.7, r: 3 }, { x: -507.1, z: 985.6, r: 3 }, { x: -505.4, z: 988.5, r: 3 }],
    floor: 14.99, storey: 3.16, base: 13.94, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1530502380'],
    timber: { from: 24.47, colour: C.logs },
    parts: [
      { ring: [[-502.93, 998.25], [-503.59, 1002.08], [-499.06, 1002.86], [-498.12, 997.4]], roof: 0 },
      { ring: [[-507.3, 988.72], [-513.34, 987.68], [-514.92, 996.87], [-503.05, 998.92]], roof: 1 },
      { ring: [[-498.41, 998.99], [-496.94, 990.51], [-504.05, 989.28]], roof: 1 },
      { ring: [[-504.05, 989.28], [-503.65, 989.35], [-502.59, 983.23], [-510.69, 981.84], [-511.75, 987.95], [-507.3, 988.72], [-507.01, 987.05], [-503.76, 987.61]], top: 26.28 },
      { ring: [[-507.46, 989.66], [-507.01, 987.05], [-503.76, 987.61], [-504.19, 990.09]], roof: 2 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-503.66, 29.06, 998.82, -501.29, 31.07, 1002.48, -502.93, 29.48, 998.25],
        [-501.29, 31.07, 1002.48, -500.35, 31.07, 997.02, -502.93, 29.48, 998.25],
        [-502.93, 29.48, 998.25, -500.35, 31.07, 997.02, -501.17, 30.51, 996.88],
        [-501.17, 30.51, 996.88, -500.35, 31.07, 997.02, -500.19, 31.07, 996.12],
        [-500.19, 31.07, 996.12, -500.35, 31.07, 997.02, -499.55, 30.51, 997.16],
        [-499.55, 30.51, 997.16, -500.35, 31.07, 997.02, -498.41, 29.51, 998.99],
        [-500.35, 31.07, 997.02, -501.29, 31.07, 1002.48, -498.41, 29.51, 998.99],
        [-497.96, 29.5, 996.42, -498.13, 29.51, 997.4, -496.96, 28.8, 996.59],
        [-498.13, 29.51, 997.4, -498.41, 29.51, 998.99, -496.96, 28.8, 996.59],
        [-496.96, 28.8, 996.59, -498.41, 29.51, 998.99, -498.24, 28.8, 1004.02],
        [-498.41, 29.51, 998.99, -501.29, 31.07, 1002.48, -498.24, 28.8, 1004.02],
        [-498.24, 28.8, 1004.02, -501.29, 31.07, 1002.48, -501.46, 31.07, 1003.46],
        [-501.46, 31.07, 1003.46, -501.29, 31.07, 1002.48, -504.75, 28.8, 1002.89],
        [-501.29, 31.07, 1002.48, -503.66, 29.06, 998.82, -504.75, 28.8, 1002.89],
        [-504.75, 28.8, 1002.89, -503.66, 29.06, 998.82, -504.03, 28.8, 998.75]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-499.55, 29.42, 997.16, -497.68, 31.08, 994.78, -501.17, 29.42, 996.88],
        [-497.68, 31.08, 994.78, -514.07, 31.08, 991.95, -501.17, 29.42, 996.88],
        [-501.17, 29.42, 996.88, -514.07, 31.08, 991.95, -502.93, 28.4, 998.25],
        [-503.17, 27.51, 999.66, -503.05, 27.98, 998.92, -515.79, 27.51, 997.48],
        [-503.05, 27.98, 998.92, -502.93, 28.4, 998.25, -515.79, 27.51, 997.48],
        [-502.93, 28.4, 998.25, -514.07, 31.08, 991.95, -515.79, 27.51, 997.48],
        [-515.79, 27.51, 997.48, -514.07, 31.08, 991.95, -514.81, 31.08, 991.82],
        [-514.81, 31.08, 991.82, -514.07, 31.08, 991.95, -513.95, 27.51, 986.81],
        [-507.17, 27.51, 987.98, -513.95, 27.51, 986.81, -507.3, 28.04, 988.72],
        [-507.3, 28.04, 988.72, -513.95, 27.51, 986.81, -507.46, 28.71, 989.67],
        [-513.95, 27.51, 986.81, -514.07, 31.08, 991.95, -507.46, 28.71, 989.67],
        [-507.46, 28.71, 989.67, -514.07, 31.08, 991.95, -507.1, 29.01, 990.16],
        [-507.1, 29.01, 990.16, -514.07, 31.08, 991.95, -506.29, 29.69, 991.28],
        [-514.07, 31.08, 991.95, -497.68, 31.08, 994.78, -506.29, 29.69, 991.28],
        [-506.29, 29.69, 991.28, -497.68, 31.08, 994.78, -504.52, 28.79, 990.28],
        [-504.52, 28.79, 990.28, -497.68, 31.08, 994.78, -503.08, 28.04, 989.45],
        [-504.19, 28.61, 990.09, -503.66, 28.34, 989.78, -504.05, 28.04, 989.28],
        [-503.66, 28.34, 989.78, -503.08, 28.04, 989.45, -504.05, 28.04, 989.28],
        [-504.05, 28.04, 989.28, -503.08, 28.04, 989.45, -503.92, 27.51, 988.54],
        [-503.92, 27.51, 988.54, -503.08, 28.04, 989.45, -496.08, 27.51, 989.9],
        [-503.08, 28.04, 989.45, -497.68, 31.08, 994.78, -496.08, 27.51, 989.9],
        [-496.08, 27.51, 989.9, -497.68, 31.08, 994.78, -496.94, 31.08, 994.9],
        [-497.68, 31.08, 994.78, -499.55, 29.42, 997.16, -496.94, 31.08, 994.9],
        [-498.64, 27.51, 1000.44, -497.92, 27.51, 1000.57, -498.39, 28.41, 999.01],
        [-497.92, 27.51, 1000.57, -496.94, 31.08, 994.9, -498.39, 28.41, 999.01],
        [-498.39, 28.41, 999.01, -496.94, 31.08, 994.9, -498.41, 28.43, 998.99],
        [-496.94, 31.08, 994.9, -499.55, 29.42, 997.16, -498.41, 28.43, 998.99]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-507.78, 30.63, 989.23, -507.59, 30.78, 989.48, -507.83, 30.2, 985.89],
        [-507.78, 30.63, 989.23, -507.43, 30.74, 988.23, -508.27, 30.22, 988.55],
        [-504.52, 30.97, 990.28, -505.6, 31.87, 987.29, -506.29, 31.87, 991.28],
        [-506.29, 31.87, 991.28, -505.6, 31.87, 987.29, -507.1, 31.19, 990.16],
        [-505.6, 31.87, 987.29, -507.43, 30.74, 988.23, -507.1, 31.19, 990.16],
        [-507.1, 31.19, 990.16, -507.43, 30.74, 988.23, -507.46, 30.89, 989.66],
        [-507.46, 30.89, 989.66, -507.43, 30.74, 988.23, -507.83, 30.2, 985.89],
        [-507.43, 30.74, 988.23, -505.6, 31.87, 987.29, -507.83, 30.2, 985.89],
        [-507.83, 30.2, 985.89, -505.6, 31.87, 987.29, -505.43, 31.87, 986.31],
        [-505.6, 31.87, 987.29, -504.52, 30.97, 990.28, -505.43, 31.87, 986.31],
        [-504.52, 30.97, 990.28, -503.08, 30.22, 989.45, -505.43, 31.87, 986.31],
        [-505.43, 31.87, 986.31, -503.08, 30.22, 989.45, -502.61, 30.2, 986.79],
        [-502.61, 30.2, 986.79, -503.08, 30.22, 989.45, -503.06, 30.21, 989.45]
      ]
    }],
    steps: [
      [-500.35, 31.07, 997.02, -499.55, 30.51, 997.16, -501.17, 30.51, 996.88]
    ],
    outline: [[-511.75, 987.95], [-513.34, 987.68], [-514.92, 996.87], [-503.05, 998.92], [-506.88, 989.74], [-504.19, 990.09], [-504.05, 989.28], [-499.22, 997.59], [-502.93, 998.25], [-503.59, 1002.08], [-499.06, 1002.86], [-496.94, 990.51], [-503.65, 989.35], [-502.59, 983.23], [-510.69, 981.84]],
    balconies: [
      { on: [[-504.05, 989.28], [-498.41, 998.99]], s0: 0.5, s1: 9.25, floors: [21.31, 24.47], depth: 1.2, rail: 'carved' },
      { on: [[-504.05, 989.28], [-498.41, 998.99]], s0: 4, s1: 7.75, floors: [27.63], depth: 1.2, rail: 'carved' },
      { on: [[-513.34, 987.68], [-514.92, 996.87]], s0: 0.5, s1: 8.75, floors: [21.31, 24.47], depth: 1.2, rail: 'carved' },
      { on: [[-513.34, 987.68], [-514.92, 996.87]], s0: 3, s1: 5.75, floors: [27.63], depth: 1.2, rail: 'carved' }
    ],
    doors: [
      { on: [[-510.69, 981.84], [-511.75, 987.95]], s: 3.1, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-508.71, 993.78, 31.98]]
  },
  {
    // A barn of 1900 (Bolgenstrasse 9.1, no storeys in the register) under a saddle roof (ridge 5.7, eaves 1.2; batch 3 of
    // 11/1745/1002). No photograph: a rubble plinth storey, dark boards over it, hay doors and a dark roof are guessed.
    id: 'w121123860', name: 'the barn at Bolgenstrasse 9',
    exclude: [{ x: -481.5, z: 785.4, r: 3 }],
    floor: -11.04, storey: 3.12, base: -12.09, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -7.92, colour: C.barn },
    winUpTo: -7.92,
    parts: [
      { ring: [[-482.6, 796.39], [-470.59, 784.37], [-480.47, 774.5], [-492.48, 786.52]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-482.6, 1.64, 797.8, -487.62, 5.72, 791.38, -488.33, 5.72, 792.08],
        [-488.33, 5.72, 792.08, -487.62, 5.72, 791.38, -493.89, 1.23, 786.52],
        [-493.89, 1.23, 786.52, -487.62, 5.72, 791.38, -480.47, 1.23, 773.08],
        [-487.62, 5.72, 791.38, -475.61, 5.72, 779.36, -480.47, 1.23, 773.08],
        [-480.47, 1.23, 773.08, -475.61, 5.72, 779.36, -474.9, 5.72, 778.65],
        [-474.9, 5.72, 778.65, -475.61, 5.72, 779.36, -469.18, 1.64, 784.37],
        [-475.61, 5.72, 779.36, -487.62, 5.72, 791.38, -469.18, 1.64, 784.37],
        [-487.62, 5.72, 791.38, -482.6, 1.64, 797.8, -469.18, 1.64, 784.37]
      ]
    }],
    outline: [[-482.6, 796.39], [-470.59, 784.37], [-480.47, 774.5], [-492.48, 786.52]],
    doors: [
      { on: [[-480.47, 774.5], [-492.48, 786.52]], s: 8.5, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-482.6, 796.39], [-470.59, 784.37]], s: 8.5, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of three storeys (Bolgenstrasse 17) under a saddle roof (ridge 33.0) with a small annex and a flat-roofed
    // porch (batches 14, 17 and 18 of 11/1745/1000). No photograph: cream render, brown shutters, dark boards on the top
    // storey and a timber balcony are guessed.
    id: 'w313792705', name: 'the house at Bolgenstrasse 17',
    exclude: [{ x: -482.6, z: 1004.1, r: 3 }, { x: -480.9, z: 1014.8, r: 3 }, { x: -480.7, z: 1011.4, r: 3 }],
    floor: 18.96, storey: 2.71, base: 17.91, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1530502379'],
    timber: { from: 27.09, colour: C.logs },
    parts: [
      { ring: [[-477.49, 1000.1], [-486.12, 998.86], [-486, 1005.12], [-478.37, 1006.21]], top: 27.11 },
      { ring: [[-478.8, 1013.42], [-479.35, 1017.19], [-482.76, 1016.7], [-482.2, 1012.82]], roof: 0 },
      { ring: [[-475.45, 1017.85], [-473.86, 1006.86], [-486, 1005.12], [-487.59, 1016.1]], roof: 1 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-481.33, 22.85, 1017.91, -481.19, 22.85, 1016.92, -483.89, 21.55, 1017.54],
        [-483.89, 21.55, 1017.54, -481.19, 22.85, 1016.92, -483.35, 21.55, 1013.79],
        [-483.35, 21.55, 1013.79, -481.19, 22.85, 1016.92, -482.2, 22.05, 1012.82],
        [-482.2, 22.05, 1012.82, -481.19, 22.85, 1016.92, -480.38, 22.85, 1011.28],
        [-480.38, 22.85, 1011.28, -481.19, 22.85, 1016.92, -478.8, 22, 1013.42],
        [-478.8, 22, 1013.42, -481.19, 22.85, 1016.92, -477.96, 21.55, 1014.57],
        [-477.96, 21.55, 1014.57, -481.19, 22.85, 1016.92, -478.5, 21.55, 1018.32],
        [-481.19, 22.85, 1016.92, -481.33, 22.85, 1017.91, -478.5, 21.55, 1018.32]
      ]
    }, {
      skin: 'brown',
      tris: [
        [-478.8, 31.91, 1013.42, -474.55, 32.98, 1011.59, -480.38, 32.75, 1011.28],
        [-474.55, 32.98, 1011.59, -486.68, 32.98, 1009.85, -480.38, 32.75, 1011.28],
        [-480.38, 32.75, 1011.28, -486.68, 32.98, 1009.85, -482.2, 31.96, 1012.82],
        [-482.76, 30.22, 1016.7, -482.2, 31.96, 1012.82, -488.43, 29.84, 1016.74],
        [-482.2, 31.96, 1012.82, -486.68, 32.98, 1009.85, -488.43, 29.84, 1016.74],
        [-488.43, 29.84, 1016.74, -486.68, 32.98, 1009.85, -487.43, 32.98, 1009.74],
        [-487.43, 32.98, 1009.74, -486.68, 32.98, 1009.85, -486.64, 30.16, 1004.27],
        [-486.64, 30.16, 1004.27, -486.68, 32.98, 1009.85, -473.02, 30.16, 1006.23],
        [-486.68, 32.98, 1009.85, -474.55, 32.98, 1011.59, -473.02, 30.16, 1006.23],
        [-473.02, 30.16, 1006.23, -474.55, 32.98, 1011.59, -473.8, 32.98, 1011.7],
        [-473.8, 32.98, 1011.7, -474.55, 32.98, 1011.59, -474.81, 29.84, 1018.7],
        [-474.55, 32.98, 1011.59, -478.8, 31.91, 1013.42, -474.81, 29.84, 1018.7],
        [-478.8, 31.91, 1013.42, -479.35, 30.22, 1017.19, -474.81, 29.84, 1018.7],
        [-479.35, 30.22, 1017.19, -482.76, 30.22, 1016.7, -474.81, 29.84, 1018.7],
        [-482.76, 30.22, 1016.7, -488.43, 29.84, 1016.74, -474.81, 29.84, 1018.7]
      ]
    }],
    outline: [[-475.45, 1017.85], [-473.86, 1006.86], [-478.37, 1006.21], [-477.49, 1000.1], [-486.12, 998.86], [-486, 1005.12], [-487.59, 1016.1]],
    balconies: [
      { on: [[-486, 1005.12], [-487.59, 1016.1]], s0: 0.5, s1: 10.5, floors: [21.67, 24.38, 27.09], depth: 1.2, rail: 'timber' },
      { on: [[-486, 1005.12], [-487.59, 1016.1]], s0: 3.5, s1: 6.25, floors: [29.8], depth: 1.2, rail: 'timber' },
      { on: [[-486.12, 998.86], [-486, 1005.12]], s0: 0.5, s1: 5.75, floors: [21.67, 24.38], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[-486.12, 998.86], [-486, 1005.12]], s: 3.13, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-482.79, 1011.32, 33.88]]
  },
  {
    // A farmhouse of 1790 (Bolgenstrasse 19 and 19.1, two storeys and its gable) at the top of the street under two saddle
    // roofs (ridges 42.5 and 41.1; batches 10 and 2 of 11/1745/1000): the house and its barn. No photograph: the house in
    // broken white render with green shutters and dark logs in its gable, the barn to the west in dark boards, are
    // guessed.
    id: 'w313792708', name: 'the farmhouse at Bolgenstrasse 19',
    exclude: [{ x: -442.7, z: 1033.1, r: 3 }, { x: -449.5, z: 1031.5, r: 3 }],
    floor: 28.92, storey: 2.66, base: 27.87, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 36.9, colour: C.logs },
    parts: [
      { ring: [[-448.81, 1032.59], [-448.59, 1036.23], [-442.89, 1036.2], [-442.87, 1039.55], [-436.72, 1039.17], [-436.7, 1026.47], [-445.4, 1027.01]], roof: 0 },
      { ring: [[-445.07, 1032.36], [-445.44, 1026.41], [-454.3, 1026.96], [-453.7, 1036.67], [-446.53, 1036.22]], roof: 1, colour: C.barn, timber: 'all' }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-449.81, 42.16, 1032.65, -449.52, 40.76, 1037.24, -448.81, 42.16, 1032.59],
        [-448.81, 42.16, 1032.59, -449.52, 40.76, 1037.24, -445.07, 42.16, 1032.35],
        [-449.52, 40.76, 1037.24, -443.89, 40.66, 1037.21, -445.07, 42.16, 1032.35],
        [-443.89, 40.66, 1037.21, -436.71, 42.47, 1030.8, -445.07, 42.16, 1032.35],
        [-445.07, 42.16, 1032.35, -436.71, 42.47, 1030.8, -445.14, 42.47, 1031.32],
        [-445.14, 42.47, 1031.32, -436.71, 42.47, 1030.8, -445.4, 40.59, 1027.01],
        [-450.18, 40.33, 1026.7, -445.44, 40.33, 1026.41, -450.21, 40.16, 1026.31],
        [-450.21, 40.16, 1026.31, -445.44, 40.33, 1026.41, -435.7, 40.16, 1025.4],
        [-445.44, 40.33, 1026.41, -445.4, 40.59, 1027.01, -435.7, 40.16, 1025.4],
        [-445.4, 40.59, 1027.01, -436.71, 42.47, 1030.8, -435.7, 40.16, 1025.4],
        [-435.7, 40.16, 1025.4, -436.71, 42.47, 1030.8, -435.71, 42.47, 1030.73],
        [-435.71, 42.47, 1030.73, -436.71, 42.47, 1030.8, -435.72, 39.62, 1040.11],
        [-436.71, 42.47, 1030.8, -443.89, 40.66, 1037.21, -435.72, 39.62, 1040.11],
        [-443.89, 40.66, 1037.21, -443.86, 39.62, 1040.62, -435.72, 39.62, 1040.11]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-444.51, 38.83, 1025.35, -445.14, 41.1, 1031.2, -444.15, 41.1, 1031.14],
        [-444.07, 40.5, 1032.29, -444.15, 41.1, 1031.14, -445.07, 40.5, 1032.35],
        [-444.15, 41.1, 1031.14, -445.14, 41.1, 1031.2, -445.07, 40.5, 1032.35],
        [-445.07, 40.5, 1032.35, -445.14, 41.1, 1031.2, -448.81, 40.5, 1032.59],
        [-445.14, 41.1, 1031.2, -454.01, 41.1, 1031.75, -448.81, 40.5, 1032.59],
        [-448.81, 40.5, 1032.59, -454.01, 41.1, 1031.75, -448.59, 38.64, 1036.23],
        [-443.83, 38.5, 1036.21, -446.53, 38.58, 1036.22, -443.78, 38.07, 1037.05],
        [-446.53, 38.58, 1036.22, -448.59, 38.64, 1036.23, -443.78, 38.07, 1037.05],
        [-443.78, 38.07, 1037.05, -448.59, 38.64, 1036.23, -454.63, 38.07, 1037.73],
        [-448.59, 38.64, 1036.23, -454.01, 41.1, 1031.75, -454.63, 38.07, 1037.73],
        [-454.63, 38.07, 1037.73, -454.01, 41.1, 1031.75, -455, 41.1, 1031.81],
        [-455, 41.1, 1031.81, -454.01, 41.1, 1031.75, -455.36, 38.83, 1026.02],
        [-454.01, 41.1, 1031.75, -445.14, 41.1, 1031.2, -455.36, 38.83, 1026.02],
        [-445.14, 41.1, 1031.2, -444.51, 38.83, 1025.35, -455.36, 38.83, 1026.02]
      ]
    }],
    outline: [[-446.53, 1036.22], [-442.89, 1036.2], [-442.87, 1039.55], [-436.72, 1039.17], [-436.7, 1026.47], [-445.4, 1027.01], [-445.44, 1026.41], [-454.3, 1026.96], [-453.7, 1036.67]],
    doors: [
      { on: [[-454.3, 1026.96], [-453.7, 1036.67]], s: 4.86, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-441.78, 1032.01, 43.37]]
  },
  {
    // A low building OpenStreetMap does not have, west of the house Belval (two flat roofs at −0.11 and 0.44; batch 6 of
    // 11/1742/1003): grey render, garage doors and a row of windows; guessed.
    id: null, name: 'the garages west of the house Belval',
    exclude: [{ x: -952.2, z: 683.9, r: 3 }],
    floor: -6.82, storey: 3.3, base: -7.87, colour: C.lightGrey, shutters: SHUTTERS.none, bay: 1.2, plinth: 0.35,
    parts: [
      { ring: [[-949.49, 693.16], [-943.56, 688.13], [-947.45, 683.54], [-953.38, 688.58]], top: -0.11 },
      { ring: [[-947.45, 683.54], [-954.89, 674.79], [-960.82, 679.83], [-953.38, 688.58]], top: 0.44 }
    ],
    roofs: [],
    outline: [[-954.89, 674.79], [-960.82, 679.83], [-949.49, 693.16], [-943.56, 688.13]],
    doors: [
      { on: [[-960.82, 679.83], [-953.38, 688.58]], s: 5.74, w: 3, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  },
  {
    // A low hall of one tall storey under a flat roof (−20.87; batch 6 of 11/1744/1003), about 30 m square with its
    // corners notched, which OpenStreetMap does not have: grey render, a band of windows and a door to the street;
    // guessed.
    id: null, name: 'the low hall between the Bolgenstrasse and the Brämabüelstrasse',
    exclude: [{ x: -668.6, z: 707.2, r: 3 }],
    floor: -27.04, storey: 2.93, base: -28.09, colour: C.lightGrey, shutters: SHUTTERS.none, bay: 1.5, plinth: 0.35,
    parts: [
      { ring: [[-660.42, 693.87], [-664.37, 689.97], [-666.31, 691.93], [-671.24, 687.06], [-688.88, 704.95], [-666.05, 727.46], [-648.41, 709.58], [-653.4, 704.66], [-651.47, 702.71], [-655.87, 698.36], [-657.71, 700.22], [-662.25, 695.73]], top: -20.87 }
    ],
    roofs: [],
    outline: [[-660.42, 693.87], [-664.37, 689.97], [-666.31, 691.93], [-671.24, 687.06], [-688.88, 704.95], [-666.05, 727.46], [-648.41, 709.58], [-653.4, 704.66], [-651.47, 702.71], [-655.87, 698.36], [-657.71, 700.22], [-662.25, 695.73]],
    cornice: { out: 0.4, thick: 0.4, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-671.24, 687.06], [-688.88, 704.95]], s: 12.56, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A shed OpenStreetMap does not have, south of the farmhouse at the top of the Bolgenstrasse, dug into the slope under
    // a flat roof (34.58; batch 2 of 11/1745/999): dark boards over a grey plinth, a row of small windows and a deep dark
    // eaves; guessed.
    id: null, name: 'the shed south of the farmhouse at Bolgenstrasse 19',
    exclude: [{ x: -450.1, z: 1046.3, r: 3 }],
    floor: 28.33, storey: 2.98, base: 27.28, colour: C.barn, shutters: SHUTTERS.none, bay: 1.4, plinth: 0.5,
    parts: [
      { ring: [[-454.6, 1038.12], [-454.54, 1054.64], [-445.73, 1054.6], [-445.79, 1038.09]], top: 34.58 }
    ],
    roofs: [],
    outline: [[-454.6, 1038.12], [-454.54, 1054.64], [-445.73, 1054.6], [-445.79, 1038.09]],
    cornice: { out: 0.5, thick: 0.25, colour: [0.11, 0.06, 0.032] }
  }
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
 * OpenStreetMap does not have (js/bolgenstrasse.js gives it colliders of its own)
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
  // (the Tanzbühlstrasse's west end, where the 2026 street views were taken: the house Adula ahead with its balconies)
  adula: [-896, -4.3, 632, -853, 0, 614],
  // (the Tanzbühlstrasse's bend north of the salmon flats at number 3, looking south at its garages and the house at 7)
  tanzbuehl: [-818, -11.9, 598, -826, -2, 628],
  // (the river path north-east of the Brämabüelstrasse's blocks, looking south-west at the yellow-green flats at number 4)
  braemabuel: [-594, -24.3, 649, -640, -18, 680],
  // (up the Bolgenstrasse below the old house at number 15, the stable and the house at 26)
  farms: [-535, 9, 955, -505, 20, 1000]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
