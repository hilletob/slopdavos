// The small buildings along the Talstrasse, the Hofstrasse, the Bolgenstrasse and the Skistrasse in Davos Platz
// (js/talstrasse.js): the houses on the Tanzbühlstrasse, the Grischunaweg and the Ducanstrasse above the Bolgenstrasse,
// those down the Hofstrasse, the houses, garages and the stable up the Bolgenstrasse's bends, the houses on the Talstrasse's
// bank at the Berglistutz and along the Brämabüelstrasse, and the chalets, huts and flats on the Skistrasse by the Landwasser:
// the small houses, annexes, garages and sheds the earlier rounds left between their bigger neighbours, forty-three
// buildings (and two OpenStreetMap lacks) by hand in one module, each its surveyed volumes, its roofs and its look, and one
// building under the ground. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Where one batch holds two footprints
// OpenStreetMap draws apart (the houses at Tanzbühlstrasse 6 and 6a, cut on the line between their footprints; the flats at
// Bolgenstrasse 14 and their south end; Bolgenstrasse 18 and its wing) the house takes both. The sports shop at Talstrasse 4a,
// which the survey has only as part of the station canopy's roof, stands on OpenStreetMap's footprint under that roof. Two
// small buildings OpenStreetMap lacks (a hut by the Skistrasse, the stair house of the garage at Bolgenstrasse 10.2) return
// colliders of their own. Names, years and storeys from the Swiss building register.
// Photographs: Mapillary's street views (2013–2026) show the houses at Tanzbühlstrasse 6 and 6a and the Vinadi Casa from
// 20–35 m (their street walls taken from them), the block at Berglistutz 10 with the house at Talstrasse 13 and the
// Restaurant Frieden's house from the Talstrasse and the lane, and, from 27–62 m and not certain, the houses at Talstrasse
// 11.1, Skistrasse 14 and the Esslinger Chalet. Web searches by name and address (fourteen) found the Restaurant Frieden
// with St. Johann's spire behind it (as the street views), likely the larch-clad new block at Skistrasse 12b, the
// Bolgenhüttli and a white block that may be the Vinadi Casa, and for the RhB keeper's house only the line's type; the
// others (Picea, Belmont, Sulaj Chasa, Lucia, Nina, Casa Clevia, Buol, über'm Landwasser) showed other houses. All the
// others are built in their street's style, and each house's note says what is guessed.
// The quarter: flat-roofed houses of the 1920s–1970s in ochre, cream and pale render on the slope above the Bolgenstrasse,
// chalets of white render under dark or brown gabled roofs with logs or larch on their top storeys, a few new houses of
// 2012–2020 with larch boards and glass balconies, garages and a stable of about 1900 up the Bolgenstrasse's bends.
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
  concrete: [0.3, 0.29, 0.27],
  paleYellow: [0.6, 0.52, 0.27], blush: [0.6, 0.5, 0.45], paleCream: [0.6, 0.55, 0.42], salmon: [0.6, 0.45, 0.37], greige: [0.47, 0.45, 0.4],
  orange: [0.58, 0.3, 0.15], sage: [0.44, 0.47, 0.42]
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
    // The house Picea (Ducanstrasse 5, two storeys in the register over a basement the slope opens) under a flat roof of
    // -6.7 (batch 33 of 11/1743/1003; the small porch of -6.8 the survey has on its north left out and its north-west
    // corner cut back: the drive to the garages passes there). No photograph found (a web search for its name or address
    // showed other houses): pale yellow render, brown shutters, a dark eaves slab and timber balconies to the south are
    // guessed.
    id: 'w99062202', name: 'the house Picea at Ducanstrasse 5',
    exclude: [{ x: -881.2, z: 731.9, r: 3 }],
    floor: -16.74, storey: 3.25, base: -17.79, colour: C.paleYellow, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-885.61, 728.6], [-887.04, 729.97], [-885.75, 738.17], [-879.81, 737.23], [-879.69, 738.03], [-875.21, 737.32], [-876.81, 727.2]], top: -6.7 }
    ],
    roofs: [],
    outline: [[-885.61, 728.6], [-887.04, 729.97], [-885.75, 738.17], [-879.81, 737.23], [-879.69, 738.03], [-875.21, 737.32], [-876.81, 727.2]],
    cornice: { out: 0.45, thick: 0.28, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[-885.75, 738.17], [-879.81, 737.23]], s0: 0.5, s1: 5.5, floors: [-13.49, -10.24], depth: 1.3, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[-876.81, 727.2], [-880.19, 727.74]], s: 1.71, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The house Belmont (Grischunaweg 2, four storeys) under a saddle roof of 1.9–5.4 (batch 6 of 11/1743/1003), the
    // gabled dormer bay on its south (batch 16) and the flat-roofed wing of -4.5 to the west (batch 30). No photograph
    // found (a web search for its name or address showed other houses): white render, dark logs on the top storey and
    // gable, green shutters, carved balconies and a brown roof are guessed.
    id: 'w99066268', name: 'the house Belmont at Grischunaweg 2',
    exclude: [{ x: -880.4, z: 682.5, r: 3 }, { x: -876.9, z: 684.7, r: 3 }, { x: -876.5, z: 681, r: 3 }],
    floor: -12.64, storey: 2.95, base: -13.69, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -0.84, colour: C.logs },
    parts: [
      { ring: [[-881.75, 677.1], [-883.53, 676.92], [-884.54, 687.32], [-876.12, 688.14], [-875.97, 686.59], [-879.38, 686.26], [-879.37, 686.16], [-882.6, 685.85]], top: -4.53 },
      { ring: [[-879.12, 683.58], [-879.38, 686.26], [-874.53, 686.73], [-874.28, 684.18]], roof: 0 },
      { ring: [[-871.53, 686.92], [-870.48, 676.14], [-881.56, 675.06], [-882.6, 685.85]], roof: 1 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-873.63, 3.56, 687.82, -877.18, 5.18, 686.47, -877.28, 5.18, 687.47],
        [-877.28, 5.18, 687.47, -877.18, 5.18, 686.47, -880.47, 3.56, 687.16],
        [-880.47, 3.56, 687.16, -877.18, 5.18, 686.47, -880.21, 3.56, 684.49],
        [-880.21, 3.56, 684.49, -877.18, 5.18, 686.47, -879.12, 4.07, 683.58],
        [-879.12, 4.07, 683.58, -877.18, 5.18, 686.47, -876.71, 5.18, 681.57],
        [-876.71, 5.18, 681.57, -877.18, 5.18, 686.47, -874.28, 4, 684.18],
        [-874.28, 4, 684.18, -877.18, 5.18, 686.47, -873.37, 3.56, 685.16],
        [-877.18, 5.18, 686.47, -873.63, 3.56, 687.82, -873.37, 3.56, 685.16]
      ]
    }, {
      skin: 'brown',
      tris: [
        [-874.28, 3.74, 684.18, -870.97, 5.38, 681.19, -876.71, 4.91, 681.57],
        [-879.12, 3.8, 683.58, -876.71, 4.91, 681.57, -882.05, 5.38, 680.11],
        [-876.71, 4.91, 681.57, -870.97, 5.38, 681.19, -882.05, 5.38, 680.11],
        [-882.05, 5.38, 680.11, -870.97, 5.38, 681.19, -869.39, 1.91, 675.24],
        [-869.39, 1.91, 675.24, -870.97, 5.38, 681.19, -869.98, 5.38, 681.28],
        [-870.97, 5.38, 681.19, -874.28, 3.74, 684.18, -869.98, 5.38, 681.28],
        [-869.98, 5.38, 681.28, -874.28, 3.74, 684.18, -870.63, 2.02, 688.02],
        [-874.28, 3.74, 684.18, -874.52, 2.51, 686.63, -870.63, 2.02, 688.02],
        [-874.52, 2.51, 686.63, -874.53, 2.47, 686.73, -870.63, 2.02, 688.02],
        [-874.53, 2.47, 686.73, -879.38, 2.47, 686.26, -870.63, 2.02, 688.02],
        [-870.63, 2.02, 688.02, -879.38, 2.47, 686.26, -883.7, 2.02, 686.74],
        [-879.38, 2.47, 686.26, -879.37, 2.51, 686.16, -883.7, 2.02, 686.74],
        [-879.37, 2.51, 686.16, -879.12, 3.8, 683.58, -883.7, 2.02, 686.74],
        [-883.7, 2.02, 686.74, -879.12, 3.8, 683.58, -883.04, 5.38, 680.01],
        [-879.12, 3.8, 683.58, -882.05, 5.38, 680.11, -883.04, 5.38, 680.01],
        [-883.04, 5.38, 680.01, -882.05, 5.38, 680.11, -882.45, 1.91, 673.97],
        [-882.05, 5.38, 680.11, -869.39, 1.91, 675.24, -882.45, 1.91, 673.97]
      ]
    }],
    outline: [[-871.53, 686.92], [-870.48, 676.14], [-881.56, 675.06], [-881.76, 677.1], [-883.53, 676.92], [-884.54, 687.32], [-876.12, 688.14], [-875.97, 686.59], [-874.53, 686.73], [-874.52, 686.63]],
    balconies: [
      { on: [[-884.54, 687.32], [-876.12, 688.14]], s0: 0.5, s1: 7.75, floors: [-9.69], depth: 1.3, rail: 'carved' }
    ],
    doors: [
      { on: [[-883.53, 676.92], [-884.54, 687.32]], s: 5.22, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-874.46, 679.94, 6.28]]
  },
  {
    // A house of three storeys over a basement (Wildenerstrasse 8) under a flat roof of -6.2 (batch 4 of 11/1743/1002). No
    // photograph found: pale pink render, white shutters and light metal balconies to the south-east are guessed.
    id: 'w122816805', name: 'the house at Wildenerstrasse 8',
    exclude: [{ x: -857, z: 784.4, r: 3 }],
    floor: -20.29, storey: 2.75, base: -21.34, colour: C.palePink, shutters: SHUTTERS.white, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-850.74, 785.54], [-851.01, 785.27], [-848.04, 782.37], [-855.07, 775.15], [-866.04, 785.84], [-858.3, 793.79], [-856.27, 791.81], [-856.7, 791.36]], top: -6.24 }
    ],
    roofs: [],
    outline: [[-850.74, 785.54], [-851.01, 785.27], [-848.04, 782.37], [-855.07, 775.15], [-866.04, 785.84], [-858.3, 793.79], [-856.27, 791.81], [-856.7, 791.36]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[-856.7, 791.36], [-850.74, 785.54]], s0: 0.5, s1: 7.75, floors: [-17.54, -14.79, -12.04, -9.29], depth: 1.3, rail: 'metal' }
    ],
    doors: [
      { on: [[-855.07, 775.15], [-866.04, 785.84]], s: 7.66, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The Chasa Sulai (Grischunaweg 6, three storeys) under its gabled roofs of up to 1.5 (batches 18, 13 and 19 of
    // 11/1743/1003). No photograph found (a web search for its name or address showed other houses): cream render, larch
    // boards on the top storey, brown shutters and timber balconies to the south are guessed.
    id: 'w98789710', name: 'the Chasa Sulai at Grischunaweg 6',
    exclude: [{ x: -838.7, z: 699.4, r: 3 }, { x: -838.2, z: 702.1, r: 3 }, { x: -841.9, z: 700.3, r: 3 }],
    floor: -16.18, storey: 2.82, base: -17.23, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -7.72, colour: C.larch },
    parts: [
      { ring: [[-836.02, 698.17], [-835.84, 696.66], [-841.58, 695.97], [-841.77, 697.53]], roof: 0 },
      { ring: [[-835.94, 697.47], [-831.33, 698.03], [-832.52, 707.81], [-845.03, 706.3], [-844.76, 704.03]], roof: 1 },
      { ring: [[-838.21, 704.53], [-838.54, 707.27], [-843.1, 706.72], [-842.23, 699.54]], roof: 1 },
      { ring: [[-841.65, 696.53], [-845.75, 696.03], [-846.78, 704.57], [-844.85, 704.8]], roof: 2 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-836.89, -1.62, 698.79, -836.02, -2.48, 698.17, -836.88, -1.62, 698.75],
        [-836.88, -1.62, 698.75, -839.12, 1.14, 696.27, -837.91, -0.61, 699.53],
        [-837.91, -0.61, 699.53, -839.12, 1.14, 696.27, -839.67, 1.14, 700.8],
        [-839.67, 1.14, 700.8, -839.12, 1.14, 696.27, -841.05, -1.18, 698.66],
        [-841.05, -1.18, 698.66, -839.12, 1.14, 696.27, -841.35, -1.7, 698.13],
        [-841.98, -2.76, 697.21, -841.86, -2.54, 697.41, -841.8, -2.76, 695.69],
        [-841.86, -2.54, 697.41, -841.77, -2.4, 697.53, -841.8, -2.76, 695.69],
        [-841.77, -2.4, 697.53, -841.35, -1.7, 698.13, -841.8, -2.76, 695.69],
        [-841.35, -1.7, 698.13, -839.12, 1.14, 696.27, -841.8, -2.76, 695.69],
        [-841.8, -2.76, 695.69, -839.12, 1.14, 696.27, -839.09, 1.14, 696.02],
        [-839.12, 1.14, 696.27, -836.88, -1.62, 698.75, -839.09, 1.14, 696.02],
        [-839.09, 1.14, 696.02, -836.88, -1.62, 698.75, -835.56, -2.76, 696.44],
        [-836.88, -1.62, 698.75, -836.02, -2.48, 698.17, -835.56, -2.76, 696.44],
        [-836.02, -2.48, 698.17, -835.74, -2.76, 697.97, -835.56, -2.76, 696.44]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-844.32, -5.14, 696.21, -844.18, -4.93, 696.22, -844.29, -5.14, 695.96],
        [-844.29, -5.14, 695.96, -844.18, -4.93, 696.22, -843.88, -4.38, 696.7],
        [-832.4, -3.26, 706.83, -831.46, -3.28, 699.09, -833.2, 1.46, 702.9],
        [-840.43, 0.54, 702.78, -841.02, 1.01, 702.32, -841.33, 1.01, 704.93],
        [-841.33, 1.01, 704.93, -841.02, 1.01, 702.32, -841.03, 1, 702.33],
        [-840.93, 1.01, 701.59, -841, 1.01, 702.21, -840.68, 1.46, 702],
        [-841, 1.01, 702.21, -841.02, 1.01, 702.32, -840.68, 1.46, 702],
        [-841.02, 1.01, 702.32, -840.43, 0.54, 702.78, -840.68, 1.46, 702],
        [-840.43, 0.54, 702.78, -833.2, 1.46, 702.9, -840.68, 1.46, 702],
        [-840.68, 1.46, 702, -833.2, 1.46, 702.9, -837.11, -0.67, 700.62],
        [-833.2, 1.46, 702.9, -831.46, -3.28, 699.09, -837.11, -0.67, 700.62],
        [-837.11, -0.67, 700.62, -831.46, -3.28, 699.09, -836.89, -2.85, 698.79],
        [-836.89, -2.85, 698.79, -831.46, -3.28, 699.09, -836.02, -3.72, 698.17],
        [-836.02, -3.72, 698.17, -831.46, -3.28, 699.09, -835.94, -4.55, 697.47],
        [-835.88, -5.14, 696.97, -835.94, -4.55, 697.47, -830.78, -5.14, 697.59],
        [-835.94, -4.55, 697.47, -831.46, -3.28, 699.09, -830.78, -5.14, 697.59],
        [-830.78, -5.14, 697.59, -831.46, -3.28, 699.09, -832.08, -5.12, 708.37],
        [-831.46, -3.28, 699.09, -832.4, -3.26, 706.83, -832.08, -5.12, 708.37],
        [-845.59, -5.12, 706.74, -845.02, -4.35, 706.19, -845.35, -5.12, 704.74],
        [-845.35, -5.12, 704.74, -845.02, -4.35, 706.19, -845.3, -5.05, 704.75],
        [-845.3, -5.05, 704.75, -845.02, -4.35, 706.19, -844.75, -4.36, 703.98],
        [-842.41, -1.35, 701.03, -843.62, -2.93, 702.4, -842.77, -1.34, 704.02],
        [-843.62, -2.93, 702.4, -844.75, -4.36, 703.98, -842.77, -1.34, 704.02],
        [-844.75, -4.36, 703.98, -845.02, -4.35, 706.19, -842.77, -1.34, 704.02],
        [-842.77, -1.34, 704.02, -845.02, -4.35, 706.19, -843.1, -4.72, 706.72],
        [-845.02, -4.35, 706.19, -845.59, -5.12, 706.74, -843.1, -4.72, 706.72],
        [-843.1, -4.72, 706.72, -845.59, -5.12, 706.74, -838.54, -4.72, 707.27],
        [-845.59, -5.12, 706.74, -832.08, -5.12, 708.37, -838.54, -4.72, 707.27],
        [-832.08, -5.12, 708.37, -832.4, -3.26, 706.83, -838.54, -4.72, 707.27],
        [-838.54, -4.72, 707.27, -832.4, -3.26, 706.83, -838.21, -1.29, 704.53],
        [-832.4, -3.26, 706.83, -833.2, 1.46, 702.9, -838.21, -1.29, 704.53],
        [-833.2, 1.46, 702.9, -840.43, 0.54, 702.78, -838.21, -1.29, 704.53],
        [-838.21, -1.29, 704.53, -840.43, 0.54, 702.78, -838.54, -1.25, 707.27],
        [-840.43, 0.54, 702.78, -841.33, 1.01, 704.93, -838.54, -1.25, 707.27],
        [-838.54, -1.25, 707.27, -841.33, 1.01, 704.93, -843.1, -1.25, 706.72],
        [-843.1, -1.25, 706.72, -841.33, 1.01, 704.93, -842.77, -1.29, 704.02],
        [-841.33, 1.01, 704.93, -841.03, 1, 702.33, -842.77, -1.29, 704.02],
        [-841.03, 1, 702.33, -841, 1.01, 702.21, -842.77, -1.29, 704.02],
        [-841, 1.01, 702.21, -840.93, 1.01, 701.59, -842.77, -1.29, 704.02],
        [-842.77, -1.29, 704.02, -840.93, 1.01, 701.59, -842.22, -1.35, 699.43],
        [-842.23, -1.35, 699.54, -842.22, -1.35, 699.43, -842.8, -2.42, 698.45],
        [-842.8, -2.42, 698.45, -842.22, -1.35, 699.43, -841.05, -2.42, 698.66],
        [-841.05, -2.42, 698.66, -842.22, -1.35, 699.43, -839.67, -0.09, 700.8],
        [-842.22, -1.35, 699.43, -840.93, 1.01, 701.59, -839.67, -0.09, 700.8],
        [-840.93, 1.01, 701.59, -840.68, 1.46, 702, -839.67, -0.09, 700.8],
        [-840.68, 1.46, 702, -837.11, -0.67, 700.62, -839.67, -0.09, 700.8],
        [-839.67, -0.09, 700.8, -837.11, -0.67, 700.62, -837.91, -1.84, 699.53],
        [-841.75, -3.78, 697.42, -841.68, -4.55, 696.78, -841.86, -3.78, 697.41],
        [-841.86, -3.78, 697.41, -841.68, -4.55, 696.78, -843.54, -3.78, 697.21],
        [-843.54, -3.78, 697.21, -841.68, -4.55, 696.78, -843.87, -4.38, 696.66],
        [-841.68, -4.55, 696.78, -841.62, -5.14, 696.28, -843.87, -4.38, 696.66],
        [-843.87, -4.38, 696.66, -841.62, -5.14, 696.28, -844.29, -5.14, 695.96]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-837.91, -0.59, 699.53, -837.11, 0.58, 700.62, -836.88, -1.6, 698.75],
        [-836.61, -1.88, 698.55, -836.8, -1.68, 698.68, -836.63, -1.68, 698.7],
        [-836.88, -1.6, 698.75, -837.11, 0.58, 700.62, -836.63, -1.68, 698.7],
        [-837.11, 0.58, 700.62, -836.9, 0.93, 700.94, -836.63, -1.68, 698.7],
        [-844.36, 0.7, 700.04, -845.97, -1.4, 697.85, -846.45, -1.4, 701.79],
        [-846.48, -1.68, 702.06, -846.45, -1.4, 701.79, -846.73, -1.68, 702.03],
        [-846.73, -1.68, 702.03, -846.45, -1.4, 701.79, -846.19, -1.68, 697.55],
        [-846.45, -1.4, 701.79, -845.97, -1.4, 697.85, -846.19, -1.68, 697.55],
        [-845.97, -1.4, 697.85, -845.94, -1.68, 697.58, -846.19, -1.68, 697.55],
        [-846.19, -1.68, 697.55, -845.94, -1.68, 697.58, -845.97, -4, 695.76],
        [-841.68, -3.36, 696.78, -841.65, -3.68, 696.53, -843.85, -3.36, 696.51],
        [-841.65, -3.68, 696.53, -841.62, -4, 696.28, -843.85, -3.36, 696.51],
        [-841.62, -4, 696.28, -845.97, -4, 695.76, -843.85, -3.36, 696.51],
        [-843.85, -3.36, 696.51, -845.97, -4, 695.76, -843.86, -3.3, 696.56],
        [-843.86, -3.3, 696.56, -845.97, -4, 695.76, -843.88, -3.12, 696.7],
        [-845.97, -4, 695.76, -845.94, -1.68, 697.58, -843.88, -3.12, 696.7],
        [-843.88, -3.12, 696.7, -845.94, -1.68, 697.58, -843.54, -2.53, 697.21],
        [-841.75, -2.53, 697.42, -841.86, -2.53, 697.41, -841.77, -2.38, 697.53],
        [-841.86, -2.53, 697.41, -843.54, -2.53, 697.21, -841.77, -2.38, 697.53],
        [-841.77, -2.38, 697.53, -843.54, -2.53, 697.21, -841.35, -1.68, 698.13],
        [-843.54, -2.53, 697.21, -845.94, -1.68, 697.58, -841.35, -1.68, 698.13],
        [-841.05, -1.16, 698.66, -841.35, -1.68, 698.13, -842.8, -1.16, 698.45],
        [-841.35, -1.68, 698.13, -845.94, -1.68, 697.58, -842.8, -1.16, 698.45],
        [-845.94, -1.68, 697.58, -845.97, -1.4, 697.85, -842.8, -1.16, 698.45],
        [-845.97, -1.4, 697.85, -844.36, 0.7, 700.04, -842.8, -1.16, 698.45],
        [-842.8, -1.16, 698.45, -844.36, 0.7, 700.04, -842.23, -0.1, 699.54],
        [-842.23, -0.1, 699.54, -844.36, 0.7, 700.04, -842.17, 0.02, 699.66],
        [-842.17, 0.02, 699.66, -844.36, 0.7, 700.04, -841.75, 0.78, 700.36],
        [-841.75, 0.78, 700.36, -844.36, 0.7, 700.04, -842.32, 0.02, 700.93],
        [-842.32, 0.02, 700.93, -844.36, 0.7, 700.04, -842.41, -0.1, 701.03],
        [-842.41, -0.1, 701.03, -844.36, 0.7, 700.04, -843.62, -1.68, 702.4],
        [-844.36, 0.7, 700.04, -846.45, -1.4, 701.79, -843.62, -1.68, 702.4],
        [-846.45, -1.4, 701.79, -846.48, -1.68, 702.06, -843.62, -1.68, 702.4],
        [-843.62, -1.68, 702.4, -846.48, -1.68, 702.06, -844.75, -3.1, 703.98],
        [-844.88, -4, 705.05, -844.85, -3.79, 704.8, -847.06, -4, 704.79],
        [-844.85, -3.79, 704.8, -844.76, -3.14, 704.03, -847.06, -4, 704.79],
        [-844.76, -3.14, 704.03, -844.75, -3.1, 703.98, -847.06, -4, 704.79],
        [-844.75, -3.1, 703.98, -846.48, -1.68, 702.06, -847.06, -4, 704.79],
        [-846.48, -1.68, 702.06, -846.73, -1.68, 702.03, -847.06, -4, 704.79]
      ]
    }],
    steps: [
      [-843.85, -4.55, 696.51, -841.68, -4.55, 696.78, -843.85, -4.61, 696.51],
      [-843.85, -4.61, 696.51, -841.68, -4.55, 696.78, -841.68, -4.61, 696.78]
    ],
    outline: [[-844.85, 704.8], [-845.03, 706.3], [-843.08, 706.54], [-843.1, 706.72], [-838.54, 707.27], [-838.52, 707.09], [-832.52, 707.81], [-831.33, 698.03], [-835.94, 697.47], [-835.84, 696.66], [-841.58, 695.97], [-841.77, 697.53], [-836.77, 698.09], [-840.92, 701.17], [-842.23, 699.54], [-842.58, 702.41], [-844.47, 703.81], [-841.65, 696.53], [-845.75, 696.03], [-846.78, 704.57]],
    balconies: [
      { on: [[-845.03, 706.3], [-832.52, 707.81]], s0: 0.5, s1: 12, floors: [-13.36, -10.54, -7.72], depth: 1.3, rail: 'timber' },
      { on: [[-845.03, 706.3], [-832.52, 707.81]], s0: 2, s1: 6.5, floors: [-4.9], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-835.84, 696.66], [-841.58, 695.97]], s: 2.89, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-835.71, 701.69, 2.36]]
  },
  {
    // The house Lucia of 1927 (Tanzbühlstrasse 6), the west half of the flat-roofed block of 0.6 the survey has for it and
    // its twin (batch 25 of 11/1743/1003; cut on the line between their footprints in OpenStreetMap). Mapillary's views of
    // 2014–2026 down the Tanzbühlstrasse from the north-west (cameras at x -849 to -858, z 636–651, 22–32 m off) show it:
    // a cubic flat-roofed house of the 1920s in ochre render, plain windows without shutters in dark frames, a thin pale
    // coping; its south and east sides are guessed.
    id: 'w1530258242', name: 'the house Lucia at Tanzbühlstrasse 6',
    exclude: [{ x: -832.7, z: 666.6, r: 3 }],
    floor: -11.29, storey: 2.91, base: -12.34, colour: C.ochre, shutters: SHUTTERS.none, bay: 1.05, plinth: 0.35,
    parts: [
      { ring: [[-838.76, 656.72], [-844.34, 665.75], [-834.77, 671.66], [-829.19, 662.63]], top: 0.64 }
    ],
    roofs: [],
    outline: [[-838.76, 656.72], [-844.34, 665.75], [-834.77, 671.66], [-829.19, 662.63]],
    cornice: { out: 0.3, thick: 0.25, colour: [0.55, 0.55, 0.52] },
    doors: [
      { on: [[-838.76, 656.72], [-844.34, 665.75]], s: 5.31, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The house of 1928 at Tanzbühlstrasse 6a, the east half of the block of 0.6 it shares with the house Lucia (batch 25
    // of 11/1743/1003, excluded there). The same Mapillary views show it behind the Lucia: a cubic flat-roofed house in
    // pale render with small windows in dark frames and no shutters; its south and east sides are guessed.
    id: 'w97292421', name: 'the house at Tanzbühlstrasse 6a',
    exclude: [],
    floor: -11.21, storey: 2.89, base: -12.26, colour: C.offWhite, shutters: SHUTTERS.none, bay: 1.05, plinth: 0.35,
    parts: [
      { ring: [[-834.77, 671.66], [-826.71, 676.64], [-821.13, 667.61], [-829.19, 662.63]], top: 0.64 }
    ],
    roofs: [],
    outline: [[-834.77, 671.66], [-826.71, 676.64], [-821.13, 667.61], [-829.19, 662.63]],
    cornice: { out: 0.3, thick: 0.25, colour: [0.55, 0.55, 0.52] },
    doors: [
      { on: [[-821.13, 667.61], [-829.19, 662.63]], s: 4.74, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The multi-purpose building of about 1900 at Hofstrasse 4b under a flat roof of -9.6 (batch 1 of 11/1743/1002), cut
    // at the end wall of the long barn it stands against (js/hofstrasse.js). No photograph found: grey stone render, small
    // windows, a brown double door to the road and a dark eaves slab are guessed.
    id: 'w122816787', name: 'the multi-purpose building at Hofstrasse 4b',
    exclude: [{ x: -815.5, z: 774.7, r: 3 }],
    floor: -19.82, storey: 3.3, base: -20.87, colour: C.stone, shutters: SHUTTERS.none, bay: 1.4, plinth: 0.35,
    parts: [
      { ring: [[-816.76, 783.02], [-806.99, 767.01], [-813.18, 763.23], [-821.61, 779.29], [-821.68, 780.02]], top: -9.61 },
      { ring: [[-822.61, 778.68], [-821.61, 779.29], [-813.18, 763.23]], top: -9.34 }
    ],
    roofs: [],
    outline: [[-816.76, 783.02], [-806.99, 767.01], [-813.18, 763.23], [-822.61, 778.68], [-821.61, 779.29], [-821.68, 780.02]],
    cornice: { out: 0.35, thick: 0.25, colour: [0.11, 0.06, 0.032] },
    doors: [
      { on: [[-816.76, 783.02], [-806.99, 767.01]], s: 5.63, w: 3, colour: [0.2, 0.1, 0.05], garage: true }
    ]
  },
  {
    // A house of four storeys on the slope south of the Hofstrasse under a flat roof of -9.2 (batch 15 of 11/1743/1002;
    // the register names no address). No photograph found: light grey render, green shutters and metal balconies to the
    // south are guessed.
    id: 'w122816791', name: 'the house south of Hofstrasse 4b',
    exclude: [{ x: -812.3, z: 806.7, r: 3 }],
    floor: -24.85, storey: 3.06, base: -25.9, colour: C.lightGrey, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-810.27, 815.33], [-803.67, 804.79], [-814.3, 798.13], [-820.9, 808.68]], top: -9.24 }
    ],
    roofs: [],
    outline: [[-810.27, 815.33], [-803.67, 804.79], [-814.3, 798.13], [-820.9, 808.68]],
    cornice: { out: 0.4, thick: 0.28, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[-820.9, 808.68], [-810.27, 815.33]], s0: 0.5, s1: 12, floors: [-18.73, -15.67, -12.61], depth: 1.3, rail: 'metal' }
    ],
    doors: [
      { on: [[-814.3, 798.13], [-820.9, 808.68]], s: 6.22, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A small house of 1972 (Hofstrasse 9a) under a flat roof of -12.5 (batch 13 of 11/1743/1002). No photograph found:
    // beige render, brown shutters and a dark eaves slab are guessed.
    id: 'w122816764', name: 'the house at Hofstrasse 9a',
    exclude: [{ x: -803.1, z: 788.5, r: 3 }],
    floor: -22.43, storey: 3.21, base: -23.48, colour: C.beige, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-809.48, 789.42], [-800.93, 794.59], [-796.68, 787.55], [-805.23, 782.39]], top: -12.51 }
    ],
    roofs: [],
    outline: [[-809.48, 789.42], [-800.93, 794.59], [-796.68, 787.55], [-805.23, 782.39]],
    cornice: { out: 0.4, thick: 0.25, colour: [0.11, 0.06, 0.032] },
    doors: [
      { on: [[-805.23, 782.39], [-809.48, 789.42]], s: 4.11, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The house Vinadi Casa (Tanzbühlstrasse 8 and Grischunaweg 3, three storeys over the slope) under a flat roof of -5.2
    // (batch 28 of 11/1743/1003). Mapillary's views of 2014–2026 from the bend of the street to the west (cameras at x
    // -810 to -824, z 661–670, 20–35 m off) show its west and north walls: pale grey-white render, small windows in brown
    // frames without shutters, a thin dark roof edge, the slope falling away to the east; a holiday flat's photograph of a
    // white block with small windows on a slope is likely it. The east and south sides are guessed.
    id: 'w97292331', name: 'the house Vinadi Casa at Tanzbühlstrasse 8',
    exclude: [{ x: -790.4, z: 667.1, r: 3 }],
    floor: -22.35, storey: 2.82, base: -23.4, colour: C.white, shutters: SHUTTERS.none, bay: 1.1, plinth: 0.35,
    parts: [
      { ring: [[-782.16, 671.82], [-786.88, 667.12], [-788.15, 658.77], [-790.43, 656.69], [-798.57, 665.13], [-793.03, 670.92], [-793.83, 671.58], [-788.23, 677.5]], top: -5.15 }
    ],
    roofs: [],
    outline: [[-782.16, 671.82], [-786.88, 667.12], [-788.15, 658.77], [-790.43, 656.69], [-798.57, 665.13], [-793.03, 670.92], [-793.83, 671.58], [-788.23, 677.5]],
    cornice: { out: 0.25, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-790.43, 656.69], [-798.57, 665.13]], s: 5.86, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The Rhaetian Railway's keeper's house (Hofstrasse 2, two storeys) under a saddle roof of up to -12.4 with its
    // porches to the east (batches 21, 27 and 11 of 11/1743/1003, their walls taken together) and a flat-roofed annex of
    // -14.9 to the south (batch 29). Mapillary's three views from the Tanzbühlstrasse, 63–68 m off, show only the house
    // Vinadi Casa before it. A web search found only models and other keeper's houses of the line, the type: a rendered
    // ground floor, brown boards on the upper storey, red shutters and a dark roof, taken for it (its own look is not
    // known).
    id: 'w116881263', name: 'the RhB keeper\'s house at Hofstrasse 2',
    exclude: [{ x: -764.9, z: 706.6, r: 3 }, { x: -760.6, z: 701.7, r: 3 }, { x: -766.1, z: 701.5, r: 3 }, { x: -761.2, z: 704, r: 3 }],
    floor: -22.25, storey: 3.3, base: -23.3, colour: C.stone, shutters: SHUTTERS.red, bay: 1, plinth: 0.35,
    timber: { from: -18.95, colour: C.larch },
    parts: [
      { ring: [[-768.43, 705.25], [-768.57, 705.47], [-762.88, 709.12], [-761.24, 706.55], [-765.14, 704.04], [-766.65, 706.39]], top: -14.92 },
      { ring: [[-771.72, 703.14], [-767.65, 696.79], [-759.43, 702.05], [-760.15, 703.16], [-760.03, 703.24], [-761.64, 705.63], [-762.38, 705.16], [-762.61, 705.52], [-765.08, 703.94], [-766.65, 706.39]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-759.52, -17.58, 700.81, -760.06, -17.58, 701.65, -758.05, -18.26, 701.75],
        [-760.73, -17.91, 704.28, -759.98, -18.26, 704.76, -760.03, -17.92, 703.24],
        [-759.98, -18.26, 704.76, -758.05, -18.26, 701.75, -760.03, -17.92, 703.24],
        [-758.05, -18.26, 701.75, -760.06, -17.58, 701.65, -760.03, -17.92, 703.24],
        [-760.03, -17.92, 703.24, -760.06, -17.58, 701.65, -760.15, -17.87, 703.16],
        [-760.15, -17.87, 703.16, -760.06, -17.58, 701.65, -760.77, -17.58, 702.76],
        [-762.43, -18.08, 700.13, -762.76, -18.26, 698.73, -762.45, -18.08, 700.11],
        [-773.1, -14.18, 703.44, -769.07, -12.38, 704.84, -767.95, -14.18, 695.4],
        [-769.07, -12.38, 704.84, -764.99, -12.38, 698.49, -767.95, -14.18, 695.4],
        [-767.95, -14.18, 695.4, -764.99, -12.38, 698.49, -764.45, -12.38, 697.65],
        [-761.04, -13.87, 699.83, -764.45, -12.38, 697.65, -761.36, -13.87, 700.33],
        [-764.45, -12.38, 697.65, -764.99, -12.38, 698.49, -761.36, -13.87, 700.33],
        [-759.05, -14.88, 701.81, -761.36, -13.87, 700.33, -762.31, -14.88, 706.9],
        [-762.31, -14.88, 706.9, -761.36, -13.87, 700.33, -764.78, -13.8, 705.32],
        [-761.36, -13.87, 700.33, -764.99, -12.38, 698.49, -764.78, -13.8, 705.32],
        [-764.99, -12.38, 698.49, -769.07, -12.38, 704.84, -764.78, -13.8, 705.32],
        [-764.78, -13.8, 705.32, -769.07, -12.38, 704.84, -766.35, -13.8, 707.77],
        [-766.35, -13.8, 707.77, -769.07, -12.38, 704.84, -769.61, -12.38, 705.68],
        [-769.07, -12.38, 704.84, -773.1, -14.18, 703.44, -769.61, -12.38, 705.68],
        [-761.37, -17.37, 707, -761.27, -17.37, 706.84, -764.17, -15.67, 705.2],
        [-763.86, -15.67, 704.72, -764.17, -15.67, 705.2, -762.61, -16.42, 705.52],
        [-764.17, -15.67, 705.2, -761.27, -17.37, 706.84, -762.61, -16.42, 705.52],
        [-762.61, -16.42, 705.52, -761.27, -17.37, 706.84, -762.38, -16.42, 705.16],
        [-761.68, -15.67, 701.31, -761.12, -16, 701.67, -761.53, -15.67, 701.08],
        [-761.12, -16, 701.67, -760.43, -16.42, 702.12, -761.53, -15.67, 701.08],
        [-761.53, -15.67, 701.08, -760.43, -16.42, 702.12, -758.3, -17.63, 703.16],
        [-760.43, -16.42, 702.12, -760.61, -16.42, 702.4, -758.3, -17.63, 703.16],
        [-759.39, -17.63, 704.85, -758.3, -17.63, 703.16, -759.75, -17.4, 704.61],
        [-758.3, -17.63, 703.16, -760.61, -16.42, 702.4, -759.75, -17.4, 704.61],
        [-760.61, -16.42, 702.4, -760.82, -16.42, 702.73, -759.75, -17.4, 704.61],
        [-760.82, -16.42, 702.73, -762.38, -16.42, 705.16, -759.75, -17.4, 704.61],
        [-762.38, -16.42, 705.16, -761.27, -17.37, 706.84, -759.75, -17.4, 704.61],
        [-759.75, -17.4, 704.61, -761.27, -17.37, 706.84, -761.25, -17.38, 706.85],
        [-760.82, -17.59, 702.73, -760.77, -17.58, 702.76, -760.43, -17.59, 702.12],
        [-760.77, -17.58, 702.76, -760.06, -17.58, 701.65, -760.43, -17.59, 702.12],
        [-762.75, -18.08, 700.63, -760.43, -17.59, 702.12, -762.43, -18.08, 700.13],
        [-760.43, -17.59, 702.12, -760.06, -17.58, 701.65, -762.43, -18.08, 700.13],
        [-760.06, -17.58, 701.65, -759.52, -17.58, 700.81, -762.43, -18.08, 700.13],
        [-759.52, -17.58, 700.81, -762.76, -18.26, 698.73, -762.43, -18.08, 700.13],
        [-762.45, -18.08, 700.11, -762.76, -18.26, 698.73, -763.3, -18.26, 699.58]
      ]
    }],
    steps: [
      [-760.82, -16.42, 702.73, -760.82, -17.59, 702.73, -760.43, -16.42, 702.12],
      [-760.82, -17.59, 702.73, -760.43, -17.59, 702.12, -760.43, -16.42, 702.12],
      [-760.43, -17.59, 702.12, -762.75, -18.08, 700.63, -760.43, -16.42, 702.12],
      [-760.43, -16.42, 702.12, -762.75, -18.08, 700.63, -762.75, -13.5, 700.63],
      [-762.75, -13.5, 700.63, -762.75, -18.08, 700.63, -762.43, -13.5, 700.13],
      [-762.75, -18.08, 700.63, -762.43, -18.08, 700.13, -762.43, -13.5, 700.13],
      [-762.38, -16.43, 705.16, -760.82, -16.42, 702.73, -762.61, -14.51, 705.52],
      [-762.61, -14.51, 705.52, -760.82, -16.42, 702.73, -760.43, -14.51, 702.12],
      [-760.82, -16.42, 702.73, -760.43, -16.42, 702.12, -760.43, -14.51, 702.12],
      [-760.43, -16.42, 702.12, -762.75, -13.5, 700.63, -760.43, -14.51, 702.12],
      [-760.82, -17.59, 702.73, -760.82, -16.42, 702.73, -760.77, -17.58, 702.76],
      [-760.82, -16.42, 702.73, -760.03, -16.9, 703.24, -760.77, -17.58, 702.76],
      [-760.77, -17.58, 702.76, -760.03, -16.9, 703.24, -760.15, -17.87, 703.16]
    ],
    outline: [[-765.14, 704.04], [-765.08, 703.94], [-762.61, 705.52], [-762.38, 705.16], [-761.64, 705.63], [-760.03, 703.24], [-760.15, 703.16], [-759.43, 702.05], [-767.65, 696.79], [-771.72, 703.14], [-768.43, 705.25], [-768.57, 705.47], [-762.88, 709.12], [-761.24, 706.55]],
    doors: [
      { on: [[-762.88, 709.12], [-761.24, 706.55]], s: 1.52, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-767.01, 699.97, -11.48]]
  },
  {
    // A one-family house of about 1900 (Hofstrasse 1a) under a flat roof of -14.7 (batch 9 of 11/1743/1002) and the low
    // lean-to on its east (batch 9 of 11/1743/1003, -17.7/-17.4). No photograph found: blush render, green shutters and a
    // dark eaves slab are guessed.
    id: 'w116881275', name: 'the house at Hofstrasse 1a',
    exclude: [{ x: -758.4, z: 731.2, r: 3 }, { x: -756.9, z: 727.3, r: 3 }],
    floor: -25.41, storey: 2.65, base: -26.46, colour: C.blush, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-765.47, 728.01], [-762.81, 731.98], [-764.9, 733.38], [-762.72, 736.64], [-761.35, 735.72], [-759.31, 738.76], [-758.36, 738.12], [-757.82, 738.93], [-751.45, 734.67], [-758.87, 723.59]], top: -14.74 },
      { ring: [[-754, 731.76], [-752.23, 730.58], [-759.01, 724.29]], top: -17.74 },
      { ring: [[-759.01, 724.29], [-752.23, 730.58], [-757.4, 722.85]], top: -17.38 }
    ],
    roofs: [],
    outline: [[-765.47, 728.01], [-762.81, 731.98], [-764.9, 733.38], [-762.72, 736.64], [-761.35, 735.72], [-759.31, 738.76], [-758.36, 738.12], [-757.82, 738.93], [-751.45, 734.67], [-753.58, 731.48], [-752.23, 730.58], [-757.4, 722.85], [-758.63, 723.95], [-758.87, 723.59]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    doors: [
      { on: [[-758.87, 723.59], [-765.47, 728.01]], s: 3.97, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The house Nina (Bolgenstrasse 2, three storeys) under a saddle roof of up to -9.6 (batches 1 and 4 of 11/1743/1003)
    // and its flat-roofed wing of -16.4 to the west (batch 8). No photograph found (a web search for its name or address
    // showed other houses): white render, dark logs on the top storey and gable, brown shutters, carved balconies and a
    // band of windows along the wing's south-east wall are guessed.
    id: 'w116881271', name: 'the house Nina at Bolgenstrasse 2',
    exclude: [{ x: -754.6, z: 715.9, r: 3 }, { x: -745.6, z: 714.3, r: 3 }, { x: -745, z: 715, r: 3 }],
    floor: -22.08, storey: 3.19, base: -23.13, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -15.7, colour: C.logs },
    parts: [
      { ring: [[-748.7, 711.21], [-749.49, 710.11], [-760.97, 718.39], [-758.59, 721.69], [-751.05, 716.26], [-751.62, 715.47], [-748.2, 713.01], [-749.23, 711.59]], top: -16.44 },
      { ring: [[-747.09, 714.56], [-749.23, 711.59], [-747.34, 710.23], [-746.37, 711.58], [-744.73, 710.4], [-744.5, 710.71]], roof: 0 },
      { ring: [[-742.55, 708.94], [-738.5, 714.56], [-747.56, 721.09], [-751.62, 715.47]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-745.05, -9.64, 715.02, -748.11, -9.64, 710.78, -747.09, -10.67, 714.55],
        [-747.09, -10.67, 714.55, -748.11, -9.64, 710.78, -748.19, -11.23, 714.3],
        [-748.19, -11.23, 714.3, -748.11, -9.64, 710.78, -750.27, -11.23, 711.42],
        [-750.27, -11.23, 711.42, -748.11, -9.64, 710.78, -748.55, -9.64, 710.17],
        [-748.55, -9.64, 710.17, -748.11, -9.64, 710.78, -747.17, -10.84, 709.18],
        [-747.17, -10.84, 709.18, -748.11, -9.64, 710.78, -746.2, -10.84, 710.53],
        [-748.11, -9.64, 710.78, -745.05, -9.64, 715.02, -746.2, -10.84, 710.53],
        [-745.05, -9.64, 715.02, -744.5, -11.73, 710.71, -746.2, -10.84, 710.53],
        [-744.5, -11.73, 710.71, -744.45, -11.93, 710.3, -746.2, -10.84, 710.53],
        [-746.2, -10.84, 710.53, -744.45, -11.93, 710.3, -744.56, -12.26, 709.35],
        [-744.45, -11.93, 710.3, -744.07, -12.26, 710.03, -744.56, -12.26, 709.35],
        [-741, -11.15, 716.98, -743.18, -9.64, 717.62, -742.74, -9.64, 718.23],
        [-742.74, -9.64, 718.23, -743.18, -9.64, 717.62, -744.47, -11.23, 719.48],
        [-744.47, -11.23, 719.48, -743.18, -9.64, 717.62, -745.34, -11.23, 718.27],
        [-745.34, -11.23, 718.27, -743.18, -9.64, 717.62, -745.21, -10.67, 717.17],
        [-745.21, -10.67, 717.17, -743.18, -9.64, 717.62, -744.96, -9.64, 715.14],
        [-744.96, -9.64, 715.14, -743.18, -9.64, 717.62, -742.62, -10.81, 715.55],
        [-741.56, -11.34, 715.74, -742.62, -10.81, 715.55, -741.79, -11.15, 715.89],
        [-742.62, -10.81, 715.55, -743.18, -9.64, 717.62, -741.79, -11.15, 715.89],
        [-743.18, -9.64, 717.62, -741, -11.15, 716.98, -741.79, -11.15, 715.89]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-742.84, -11.02, 715.7, -742.05, -11.96, 716.81, -742.62, -11.03, 715.55],
        [-742.62, -11.03, 715.55, -740.48, -9.8, 711.82, -744.96, -9.85, 715.14],
        [-745.21, -10.89, 717.17, -744.96, -9.85, 715.14, -749.54, -9.8, 718.35],
        [-744.96, -9.85, 715.14, -740.48, -9.8, 711.82, -749.54, -9.8, 718.35],
        [-747.09, -10.89, 714.55, -749.54, -9.8, 718.35, -745.05, -9.85, 715.02],
        [-749.54, -9.8, 718.35, -740.48, -9.8, 711.82, -745.05, -9.85, 715.02],
        [-745.05, -9.85, 715.02, -740.48, -9.8, 711.82, -744.5, -11.95, 710.71],
        [-746.37, -12.21, 711.58, -744.73, -12.2, 710.4, -746.6, -12.48, 711.24],
        [-746.6, -12.48, 711.24, -744.73, -12.2, 710.4, -742.44, -12.48, 708.24],
        [-744.73, -12.2, 710.4, -744.68, -12.15, 710.47, -742.44, -12.48, 708.24],
        [-744.68, -12.15, 710.47, -744.5, -11.95, 710.71, -742.44, -12.48, 708.24],
        [-744.5, -11.95, 710.71, -740.48, -9.8, 711.82, -742.44, -12.48, 708.24],
        [-742.44, -12.48, 708.24, -740.48, -9.8, 711.82, -740.07, -9.8, 711.52],
        [-740.07, -9.8, 711.52, -740.48, -9.8, 711.82, -737.8, -12.48, 714.67],
        [-740.48, -9.8, 711.82, -742.62, -11.03, 715.55, -737.8, -12.48, 714.67],
        [-742.62, -11.03, 715.55, -742.05, -11.96, 716.81, -737.8, -12.48, 714.67],
        [-742.05, -11.96, 716.81, -744.3, -11.96, 718.43, -737.8, -12.48, 714.67],
        [-737.8, -12.48, 714.67, -744.3, -11.96, 718.43, -747.68, -12.48, 721.79],
        [-744.3, -11.96, 718.43, -745.21, -10.89, 717.17, -747.68, -12.48, 721.79],
        [-745.21, -10.89, 717.17, -749.54, -9.8, 718.35, -747.68, -12.48, 721.79],
        [-747.68, -12.48, 721.79, -749.54, -9.8, 718.35, -749.95, -9.8, 718.64],
        [-749.95, -9.8, 718.64, -749.54, -9.8, 718.35, -752.32, -12.48, 715.36],
        [-749.54, -9.8, 718.35, -747.09, -10.89, 714.55, -752.32, -12.48, 715.36],
        [-747.09, -10.89, 714.55, -748.2, -12.15, 713.01, -752.32, -12.48, 715.36],
        [-748.2, -12.15, 713.01, -748.49, -12.48, 712.6, -752.32, -12.48, 715.36]
      ]
    }],
    steps: [
      [-742.62, -10.81, 715.55, -742.84, -10.62, 715.7, -742.84, -10.81, 715.7]
    ],
    outline: [[-751.05, 716.26], [-747.56, 721.09], [-738.5, 714.56], [-742.55, 708.94], [-744.68, 710.47], [-744.73, 710.4], [-746.37, 711.58], [-747.34, 710.23], [-748.7, 711.21], [-749.49, 710.11], [-760.97, 718.39], [-758.59, 721.69]],
    balconies: [
      { on: [[-747.56, 721.09], [-738.5, 714.56]], s0: 0.5, s1: 10.5, floors: [-18.89, -15.7], depth: 1.3, rail: 'carved' }
    ],
    doors: [
      { on: [[-749.49, 710.11], [-760.97, 718.39]], s: 7.08, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-744.05, 713.28, -8.9]],
    glazing: [
      { on: [[-758.59, 721.69], [-751.05, 716.26]], s0: 1.2, s1: 8.1, y0: -18.9, y1: -17.2 }
    ]
  },
  {
    // The Casa Clevia (Hofstrasse 7, four storeys) under a flat roof of -14.8 (batch 7 of 11/1743/1002) and its low wing
    // of -21.7 to the west (batch 2). No photograph found (a web search for its name or address showed other houses):
    // salmon render, white shutters and metal balconies to the south-west are guessed.
    id: 'w965237025', name: 'the Casa Clevia at Hofstrasse 7',
    exclude: [{ x: -745.2, z: 786.2, r: 3 }, { x: -751.8, z: 781.5, r: 3 }],
    floor: -27.83, storey: 3.19, base: -28.88, colour: C.salmon, shutters: SHUTTERS.white, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-739.32, 783.03], [-742.7, 779.87], [-743.58, 780.81], [-746.58, 778.02], [-753.51, 785.45], [-743.9, 794.42], [-736.95, 786.98], [-740.19, 783.96]], top: -14.76 },
      { ring: [[-746.84, 779.03], [-750.55, 775.56], [-756.84, 782.31], [-751.32, 787.46], [-750.99, 787.11], [-752.81, 785.43]], top: -21.69 }
    ],
    roofs: [],
    outline: [[-739.32, 783.03], [-742.7, 779.87], [-743.58, 780.81], [-746.58, 778.02], [-747.2, 778.69], [-750.55, 775.56], [-756.84, 782.31], [-753.49, 785.43], [-753.51, 785.45], [-743.9, 794.42], [-736.95, 786.98], [-740.19, 783.96]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[-753.51, 785.45], [-743.9, 794.42]], s0: 0.5, s1: 12.5, floors: [-24.64, -21.45, -18.26], depth: 1.4, rail: 'metal' }
    ],
    doors: [
      { on: [[-750.55, 775.56], [-756.84, 782.31]], s: 4.61, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A small house of 2020 (Bolgenstrasse 10.4) under a gabled roof of -20.8 to -18.8 (batch 7 of 11/1744/1002). No
    // photograph found: white render, larch boards on the top storey, dark frames and a glass balcony are guessed.
    id: 'w121123864', name: 'the house at Bolgenstrasse 10.4',
    exclude: [{ x: -633.9, z: 803.6, r: 3 }],
    floor: -26.93, storey: 3.1, base: -27.98, colour: C.white, shutters: SHUTTERS.dark, bay: 1.05, plinth: 0.35,
    timber: { from: -23.83, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-628.02, 807.14], [-633.91, 796.77], [-639.83, 800.13], [-633.93, 810.51]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-637.32, -18.77, 797.56, -636.82, -18.77, 798.43, -633.53, -20.83, 795.41],
        [-633.53, -20.83, 795.41, -636.82, -18.77, 798.43, -626.65, -20.83, 807.52],
        [-636.82, -18.77, 798.43, -630.93, -18.77, 808.8, -626.65, -20.83, 807.52],
        [-626.65, -20.83, 807.52, -630.93, -18.77, 808.8, -630.44, -18.77, 809.67],
        [-630.44, -18.77, 809.67, -630.93, -18.77, 808.8, -634.31, -20.83, 811.87],
        [-634.31, -20.83, 811.87, -630.93, -18.77, 808.8, -641.19, -20.83, 799.76],
        [-630.93, -18.77, 808.8, -636.82, -18.77, 798.43, -641.19, -20.83, 799.76],
        [-636.82, -18.77, 798.43, -637.32, -18.77, 797.56, -641.19, -20.83, 799.76]
      ]
    }],
    outline: [[-628.02, 807.14], [-633.91, 796.77], [-639.83, 800.13], [-633.93, 810.51]],
    balconies: [
      { on: [[-633.93, 810.51], [-628.02, 807.14]], s0: 0.5, s1: 3, floors: [-23.83], depth: 1.4, rail: 'glass' }
    ],
    doors: [
      { on: [[-628.02, 807.14], [-633.91, 796.77]], s: 5.96, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // The sports shop of 2002 at Talstrasse 4a, one storey on the station square, which swissBUILDINGS3D has only as part
    // of the station canopy's roof (that roof, js/landmark-buildings.js, stays: these walls stand under it, up to -11.6,
    // on OpenStreetMap's footprint, its north corner cut back off the footway; nothing was streamed here). Mapillary's
    // views of 2013 from the north-east and north-west show a pavilion glazed to the square under the white canopy slab:
    // shop windows to the north and north-west, white piers; the rest of the walls are guessed.
    id: 'w712452960', name: 'the sports shop at Talstrasse 4a',
    exclude: [],
    floor: -17.76, storey: 2.93, base: -18.81, colour: C.white, shutters: SHUTTERS.dark, bay: 1.3, plinth: 0.35,
    winUpTo: -14.83,
    parts: [
      { ring: [[-602.6, 408.7], [-607.9, 416.4], [-609.6, 415.2], [-613.2, 413], [-609.94, 407.95], [-607.68, 405.76]], top: -11.6 }
    ],
    roofs: [],
    outline: [[-602.6, 408.7], [-607.9, 416.4], [-609.6, 415.2], [-613.2, 413], [-609.94, 407.95], [-607.68, 405.76]],
    doors: [
      { on: [[-607.68, 405.76], [-609.94, 407.95]], s: 1.57, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    glazing: [
      { on: [[-602.6, 408.7], [-607.68, 405.76]], s0: 0.4, s1: 5.47, y0: -17.5, y1: -13.2 },
      { on: [[-613.2, 413], [-609.94, 407.95]], s0: 0.4, s1: 5.61, y0: -17.5, y1: -13.2 }
    ]
  },
  {
    // A house of 1964 (Bolgenstrasse 18, three storeys) under a saddle roof of -0.7 to 2.5 (batch 2 of 11/1744/1001) and
    // the lower wing under its own roof to the east (batch 1, OpenStreetMap's w1530502384, in no other module: it stood as
    // a blank box), taken in. No photograph found: off-white render, larch boards on the top storey, brown shutters, a
    // timber balcony to the south and a brown roof are guessed.
    id: 'w121123891', name: 'the house at Bolgenstrasse 18',
    exclude: [{ x: -587.9, z: 850.1, r: 3 }, { x: -583.2, z: 845.7, r: 3 }],
    floor: -8.64, storey: 2.67, base: -9.69, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1530502384'],
    timber: { from: -3.3, colour: C.larch },
    parts: [
      { ring: [[-583.32, 854.91], [-584.16, 856.56], [-592.99, 856], [-592.21, 843.76], [-587.01, 844.1], [-587.2, 847.19], [-582.84, 847.46]], roof: 0 },
      { ring: [[-583.01, 850.12], [-580.91, 850.25], [-580.36, 841.66], [-586.18, 841.28], [-586.56, 847.23]], roof: 1 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-594.06, -0.2, 856.93, -592.69, 2.55, 851.22, -593.69, 2.55, 851.16],
        [-593.69, 2.55, 851.16, -592.69, 2.55, 851.22, -593.14, -0.65, 842.7],
        [-585.95, -0.65, 843.16, -593.14, -0.65, 842.7, -586.14, 0.52, 846.26],
        [-593.14, -0.65, 842.7, -592.69, 2.55, 851.22, -586.14, 0.52, 846.26],
        [-592.69, 2.55, 851.22, -583.12, 2.55, 851.83, -586.14, 0.52, 846.26],
        [-586.14, 0.52, 846.26, -583.12, 2.55, 851.83, -581.78, 0.52, 846.53],
        [-581.78, 0.52, 846.53, -583.12, 2.55, 851.83, -582.13, 2.55, 851.9],
        [-582.13, 2.55, 851.9, -583.12, 2.55, 851.83, -582.34, 0.99, 855.18],
        [-582.34, 0.99, 855.18, -583.12, 2.55, 851.83, -583.57, -0.2, 857.6],
        [-583.12, 2.55, 851.83, -592.69, 2.55, 851.22, -583.57, -0.2, 857.6],
        [-592.69, 2.55, 851.22, -594.06, -0.2, 856.93, -583.57, -0.2, 857.6]
      ]
    }, {
      skin: 'brown',
      tris: [
        [-587.2, 0.02, 847.19, -586.56, 0.02, 847.23, -587.01, -1.2, 844.1],
        [-586.56, 0.02, 847.23, -582.84, 0.02, 847.46, -587.01, -1.2, 844.1],
        [-587.36, -1.2, 844.07, -587.01, -1.2, 844.1, -587.11, -2.72, 840.22],
        [-587.11, -2.72, 840.22, -587.01, -1.2, 844.1, -579.3, -2.72, 840.72],
        [-587.01, -1.2, 844.1, -582.84, 0.02, 847.46, -579.3, -2.72, 840.72],
        [-582.84, 0.02, 847.46, -580.74, 0.03, 847.62, -579.3, -2.72, 840.72],
        [-579.3, -2.72, 840.72, -580.74, 0.03, 847.62, -579.74, 0.03, 847.69],
        [-579.74, 0.03, 847.69, -580.74, 0.03, 847.62, -579.98, -1.47, 851.31],
        [-583.08, -1.47, 851.11, -579.98, -1.47, 851.31, -583.01, -1.06, 850.12],
        [-579.98, -1.47, 851.31, -580.74, 0.03, 847.62, -583.01, -1.06, 850.12],
        [-583.01, -1.06, 850.12, -580.74, 0.03, 847.62, -582.84, 0.03, 847.49],
        [-580.74, 0.03, 847.62, -582.84, 0.02, 847.46, -582.84, 0.03, 847.49]
      ]
    }],
    outline: [[-586.56, 847.23], [-587.2, 847.19], [-587.01, 844.1], [-592.21, 843.76], [-592.99, 856], [-584.16, 856.56], [-583.32, 854.91], [-583.01, 850.12], [-580.91, 850.25], [-580.36, 841.66], [-586.18, 841.28]],
    balconies: [
      { on: [[-592.99, 856], [-584.16, 856.56]], s0: 0.5, s1: 8.25, floors: [-5.97, -3.3], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-580.36, 841.66], [-586.18, 841.28]], s: 2.92, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-584.65, 848.26, 0.93]]
  },
  {
    // A house of 2012 (Talstrasse 11.1 and Berglistutz 6.1) in two flat-roofed volumes of -10.0 and -9.2 on the steep bank
    // above the Talstrasse (batch 16 of 11/1744/1006 and batch 10 of 11/1745/1006). Mapillary's views of 2013 up the
    // Berglistutz from the north-west (camera at x -608, z 306, 37 m off) show at the right edge a white house with larch
    // boards on its upper storey and a dark door canopy, likely it (not certain); the other sides are guessed.
    id: 'w1529628187', name: 'the house at Talstrasse 11.1',
    exclude: [{ x: -588.1, z: 336.2, r: 3 }, { x: -584.5, z: 333.1, r: 3 }],
    floor: -17.36, storey: 2.65, base: -18.41, colour: C.white, shutters: SHUTTERS.dark, bay: 1.05, plinth: 0.35,
    timber: { from: -12.06, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-587.3, 339.44], [-584.86, 336.62], [-588.89, 333.13], [-591.33, 335.95]], top: -9.97 },
      { ring: [[-586.16, 337.36], [-585.94, 337.55], [-579.38, 329.9], [-579.84, 329.5], [-585.02, 328.76], [-589.75, 334.28], [-589.45, 334.54], [-588.84, 333.84], [-585.57, 336.67]], top: -9.15 }
    ],
    roofs: [],
    outline: [[-585.02, 336.48], [-579.38, 329.9], [-579.84, 329.5], [-585.02, 328.76], [-588.82, 333.19], [-588.89, 333.13], [-591.33, 335.95], [-587.3, 339.44], [-584.86, 336.62]],
    cornice: { out: 0.3, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-588.89, 333.13], [-591.33, 335.95]], s: 1.86, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // Flats of 1984 (Bolgenstrasse 12, two storeys and the attic) under a saddle roof of -11.5 to -8.6 (batch 2 of
    // 11/1744/1002). No photograph found: cream render, larch boards on the top storey, brown shutters, timber balconies
    // and a brown roof are guessed.
    id: 'w121123862', name: 'the flats at Bolgenstrasse 12',
    exclude: [{ x: -577.8, z: 823.5, r: 3 }],
    floor: -20.78, storey: 3.15, base: -21.83, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -14.48, colour: C.larch },
    parts: [
      { ring: [[-579.4, 830.31], [-570.68, 822.38], [-575.8, 816.74], [-584.92, 825.03]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-587.12, -10.61, 825.01, -581.1, -8.55, 821.56, -582.11, -8.55, 820.45],
        [-582.11, -8.55, 820.45, -581.1, -8.55, 821.56, -575.7, -11.48, 814.63],
        [-575.7, -11.48, 814.63, -581.1, -8.55, 821.56, -568.56, -11.48, 822.48],
        [-581.1, -8.55, 821.56, -575.97, -8.55, 827.19, -568.56, -11.48, 822.48],
        [-568.56, -11.48, 822.48, -575.97, -8.55, 827.19, -574.97, -8.55, 828.3],
        [-574.97, -8.55, 828.3, -575.97, -8.55, 827.19, -579.43, -10.38, 832.36],
        [-575.97, -8.55, 827.19, -581.1, -8.55, 821.56, -579.43, -10.38, 832.36],
        [-581.1, -8.55, 821.56, -587.12, -10.61, 825.01, -579.43, -10.38, 832.36]
      ]
    }],
    outline: [[-579.4, 830.31], [-570.68, 822.38], [-575.8, 816.74], [-584.92, 825.03]],
    doors: [
      { on: [[-575.8, 816.74], [-584.92, 825.03]], s: 6.16, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-580.28, 823.8, -7.65]]
  },
  {
    // The house Buol (Brämabüelstrasse 9, four storeys and more) under a flat roof of -5.8 (batch 7 of 11/1745/1005) with
    // its low flat-roofed wings of -16.7 to -13.8 round its west and south (batch 9). Mapillary's one view from the
    // Talstrasse 66 m to the west shows only its roofline; no photograph found (a web search for its name or address
    // showed other houses): pale cream render, green shutters and metal balconies are guessed.
    id: 'w97447407', name: 'the house Buol at Brämabüelstrasse 9',
    exclude: [{ x: -580.9, z: 463.2, r: 3 }, { x: -578.7, z: 464.2, r: 3 }],
    floor: -22.83, storey: 2.92, base: -23.88, colour: C.paleCream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-574.99, 476.39], [-573.22, 477.57], [-566.6, 467.61], [-572.08, 463.97], [-576.99, 471.36], [-585.03, 466.02], [-585.74, 467.13], [-588.88, 465.13], [-594.71, 473.9], [-592.26, 475.52], [-592.41, 475.75], [-588.23, 478.53], [-584.75, 473.3], [-576.55, 478.75]], top: -16.68 },
      { ring: [[-576.19, 452.18], [-574.67, 449.79], [-578.34, 447.45], [-589.41, 464.79], [-585.74, 467.13], [-585.03, 466.02], [-585.98, 465.38], [-582.46, 460.09], [-583.75, 459.24], [-578.18, 450.85]], top: -16.41 },
      { ring: [[-582.46, 460.09], [-580.43, 457.03], [-577.05, 459.27], [-574.11, 454.85], [-574.51, 453.29], [-578.18, 450.85], [-583.75, 459.24]], top: -13.83 },
      { ring: [[-570.05, 462.73], [-580.71, 455.64], [-587.37, 465.66], [-576.71, 472.74]], top: -5.82 }
    ],
    roofs: [],
    outline: [[-574.99, 476.39], [-573.22, 477.57], [-566.6, 467.61], [-571.24, 464.53], [-570.05, 462.73], [-576.5, 458.44], [-574.11, 454.85], [-574.51, 453.29], [-576.19, 452.18], [-574.67, 449.79], [-578.34, 447.45], [-589.41, 464.79], [-588.88, 465.13], [-594.71, 473.9], [-592.26, 475.52], [-592.41, 475.75], [-588.23, 478.53], [-584.75, 473.3], [-576.55, 478.75]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[-584.75, 473.3], [-576.55, 478.75]], s0: 7, s1: 9.25, floors: [-19.91], depth: 1.3, rail: 'metal' }
    ],
    doors: [
      { on: [[-578.34, 447.45], [-589.41, 464.79]], s: 10.29, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A low building under an almost flat roof of 9.4–10.2 (drawn flat at 9.4) against the north-west wall of the house
    // beside it (batch 1 of 11/1745/1000; the register names no address). No photograph found: grey render, two garage
    // doors and a row of small windows are guessed.
    id: 'w1530502381', name: 'the garages beside Bolgenstrasse 15',
    exclude: [{ x: -565.5, z: 972.4, r: 3 }],
    floor: 3.05, storey: 3.01, base: 2, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: 6.06,
    parts: [
      { ring: [[-567.9, 965.11], [-557.43, 971.45], [-559.18, 974.39], [-561.1, 973.24], [-565, 979.77], [-573.62, 974.55]], top: 9.37 }
    ],
    roofs: [],
    outline: [[-567.9, 965.11], [-557.43, 971.45], [-559.18, 974.39], [-561.1, 973.24], [-565, 979.77], [-573.62, 974.55]],
    cornice: { out: 0.3, thick: 0.22, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-557.43, 971.45], [-567.9, 965.11]], s: 3.67, w: 3.2, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-557.43, 971.45], [-567.9, 965.11]], s: 8.57, w: 3.2, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // The lower house at Talstrasse 13 under a lean-to roof falling from -5.3 to -9.6 against the block of Berglistutz 10
    // (batch 5 of 11/1745/1006). Mapillary's views of 2013 and 2026 along the Talstrasse from the south-west (cameras at x
    // -578 to -594, z 373–383, about 50 m off) show the pair: beige render, plain windows, the block's balconies with
    // yellow awnings over the street; the back is guessed.
    id: 'w221111396', name: 'the house at Talstrasse 13',
    exclude: [{ x: -560.5, z: 325.8, r: 3 }],
    floor: -18.63, storey: 3.02, base: -19.68, colour: C.beige, shutters: SHUTTERS.none, bay: 1.1, plinth: 0.35,
    parts: [
      { ring: [[-554.63, 324.71], [-560.1, 331.8], [-565.68, 327.48], [-560.64, 320.98], [-560.04, 321.44], [-559.54, 320.79]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-553.85, -6.1, 325.34, -554.63, -6.1, 324.72, -559.92, -9.56, 333.2],
        [-554.63, -6.1, 324.72, -559.54, -6.06, 320.79, -559.92, -9.56, 333.2],
        [-559.92, -9.56, 333.2, -559.54, -6.06, 320.79, -567.08, -9.56, 327.66],
        [-559.54, -6.06, 320.79, -560.03, -6.06, 320.4, -567.08, -9.56, 327.66],
        [-567.08, -9.56, 327.66, -560.03, -6.06, 320.4, -560.83, -6, 319.57],
        [-560.83, -6, 319.57, -560.03, -6.06, 320.4, -560.22, -6, 320.04],
        [-560.03, -6.06, 320.4, -558.49, -5.28, 318.77, -560.22, -6, 320.04],
        [-558.49, -5.28, 318.77, -558.96, -5.28, 318.41, -560.22, -6, 320.04]
      ]
    }],
    outline: [[-554.63, 324.71], [-560.1, 331.8], [-565.68, 327.48], [-560.64, 320.98], [-560.04, 321.44], [-559.54, 320.79]],
    doors: [
      { on: [[-560.1, 331.8], [-554.63, 324.71]], s: 4.48, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house under a saddle roof of 17.7–20.9 (batch 8 of 11/1745/1000; the register names no address). No photograph
    // found: white render, dark logs on the top storey and gable, green shutters and a carved balcony are guessed, as the
    // chalets round it.
    id: 'w1530502382', name: 'the house between the Bolgenstrasse\'s bends',
    exclude: [{ x: -557.1, z: 980.1, r: 3 }],
    floor: 5, storey: 3.18, base: 3.95, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 14.54, colour: C.logs },
    parts: [
      { ring: [[-553.07, 987.04], [-565.06, 979.88], [-561.1, 973.24], [-549.11, 980.4]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-561.45, 17.72, 971.87, -554.56, 20.94, 977.15, -554.04, 20.94, 976.29],
        [-554.04, 20.94, 976.29, -554.56, 20.94, 977.15, -547.74, 17.7, 980.06],
        [-547.74, 17.7, 980.06, -554.56, 20.94, 977.15, -552.72, 17.7, 988.41],
        [-554.56, 20.94, 977.15, -558.52, 20.94, 983.79, -552.72, 17.7, 988.41],
        [-552.72, 17.7, 988.41, -558.52, 20.94, 983.79, -559.03, 20.94, 984.64],
        [-559.03, 20.94, 984.64, -558.52, 20.94, 983.79, -566.44, 17.72, 980.23],
        [-558.52, 20.94, 983.79, -554.56, 20.94, 977.15, -566.44, 17.72, 980.23],
        [-554.56, 20.94, 977.15, -561.45, 17.72, 971.87, -566.44, 17.72, 980.23]
      ]
    }],
    outline: [[-553.07, 987.04], [-565.06, 979.88], [-561.1, 973.24], [-549.11, 980.4]],
    balconies: [
      { on: [[-565.06, 979.88], [-553.07, 987.04]], s0: 0.5, s1: 13.25, floors: [8.18, 11.36, 14.54], depth: 1.3, rail: 'carved' },
      { on: [[-565.06, 979.88], [-553.07, 987.04]], s0: 5.75, s1: 9.25, floors: [17.72], depth: 1.3, rail: 'carved' }
    ],
    doors: [
      { on: [[-553.07, 987.04], [-549.11, 980.4]], s: 3.87, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-556.56, 978.75, 21.84]]
  },
  {
    // The block at Berglistutz 10 (also Talstrasse 13) under a flat roof of -3.4 (batch 13 of 11/1745/1006), five storeys
    // over the Talstrasse. Mapillary's views of 2013 and 2026 from the Talstrasse to the south-west show its street front:
    // beige render, balconies on every storey with light rails and yellow awnings; the back is guessed.
    id: 'w1392132815', name: 'the block at Berglistutz 10',
    exclude: [{ x: -554.2, z: 320.9, r: 3 }],
    floor: -18.7, storey: 3.01, base: -19.75, colour: C.beige, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-561.13, 320.48], [-552.52, 327.36], [-547.31, 321.53], [-555.5, 314.52]], top: -3.35 }
    ],
    roofs: [],
    outline: [[-561.13, 320.48], [-552.52, 327.36], [-547.31, 321.53], [-555.5, 314.52]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[-561.13, 320.48], [-552.52, 327.36]], s0: 6.75, s1: 10.5, floors: [-15.69], depth: 1.5, rail: 'metal' },
      { on: [[-561.13, 320.48], [-552.52, 327.36]], s0: 0.5, s1: 10.5, floors: [-12.68, -9.67, -6.66], depth: 1.5, rail: 'metal' }
    ],
    doors: [
      { on: [[-552.52, 327.36], [-547.31, 321.53]], s: 3.91, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // Flats of 1964 (Bolgenstrasse 14, three storeys) under a saddle roof of -2.3 to 2.8 (batch 2 of 11/1745/1002), one
    // batch for both footprints OpenStreetMap draws (w121123863 and its south end, w1530502385). No photograph found:
    // white render, green shutters and metal balconies to the east are guessed.
    id: 'w121123863', name: 'the flats at Bolgenstrasse 14',
    exclude: [{ x: -543.1, z: 801.3, r: 3 }],
    floor: -14.32, storey: 3.01, base: -15.37, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1530502385'],
    parts: [
      { ring: [[-538, 791.29], [-547.27, 790.84], [-548.28, 811.37], [-539.01, 811.83]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-549.06, -2.32, 812.08, -547.94, 2.79, 804.4, -548.69, 2.79, 804.36],
        [-548.69, 2.79, 804.36, -547.94, 2.79, 804.4, -547.98, -2.2, 790.05],
        [-547.94, 2.79, 804.4, -538.67, 2.79, 804.85, -547.98, -2.2, 790.05],
        [-547.98, -2.2, 790.05, -538.67, 2.79, 804.85, -537.21, -2.2, 790.58],
        [-537.21, -2.2, 790.58, -538.67, 2.79, 804.85, -537.92, 2.79, 804.89],
        [-537.92, 2.79, 804.89, -538.67, 2.79, 804.85, -538.3, -2.31, 812.61],
        [-538.67, 2.79, 804.85, -547.94, 2.79, 804.4, -538.3, -2.31, 812.61],
        [-547.94, 2.79, 804.4, -549.06, -2.32, 812.08, -538.3, -2.31, 812.61]
      ]
    }],
    outline: [[-538, 791.29], [-547.27, 790.84], [-548.28, 811.37], [-539.01, 811.83]],
    balconies: [
      { on: [[-539.01, 811.83], [-538, 791.29]], s0: 6.75, s1: 20, floors: [-8.3], depth: 1.3, rail: 'metal' },
      { on: [[-539.01, 811.83], [-538, 791.29]], s0: 0.5, s1: 20, floors: [-5.29], depth: 1.3, rail: 'metal' },
      { on: [[-539.01, 811.83], [-538, 791.29]], s0: 3.25, s1: 14.25, floors: [-2.28], depth: 1.3, rail: 'metal' }
    ],
    doors: [
      { on: [[-539.01, 811.83], [-538, 791.29]], s: 10.28, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ],
    chimneys: [[-544.96, 805.44, 3.69]]
  },
  {
    // A flat-roofed garage block of 1974 (Bolgenstrasse 15a, top 16.6; batch 6 of 11/1745/1000) on the bend of the
    // Bolgenstrasse. No photograph found: off-white render, three brown garage doors and a row of small windows are
    // guessed.
    id: 'w1127562708', name: 'the garages at Bolgenstrasse 15a',
    exclude: [{ x: -526.7, z: 990.9, r: 3 }],
    floor: 9.94, storey: 3.2, base: 8.89, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: 13.14,
    parts: [
      { ring: [[-528.14, 998.47], [-521.38, 996.47], [-525.24, 983.43], [-532, 985.44]], top: 16.63 }
    ],
    roofs: [],
    outline: [[-528.14, 998.47], [-521.38, 996.47], [-525.24, 983.43], [-532, 985.44]],
    cornice: { out: 0.3, thick: 0.22, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-532, 985.44], [-528.14, 998.47]], s: 2.72, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true },
      { on: [[-532, 985.44], [-528.14, 998.47]], s: 6.79, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true },
      { on: [[-532, 985.44], [-528.14, 998.47]], s: 10.87, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true }
    ]
  },
  {
    // The Bolgenhüttli (Skistrasse 28.2, one storey) under a saddle roof of -18.9 to -17.6 (batch 5 of 11/1745/1002), a
    // hut at the foot of the Bolgen run. A web search found a dark log hut with a bar at the foot of a ski run, likely it
    // (not certain: the photos do not show the street): built of dark logs all round; the red shutters are guessed.
    id: 'w121123874', name: 'the Bolgenhüttli at Skistrasse 28.2',
    exclude: [{ x: -520.2, z: 726.7, r: 3 }],
    floor: -23.92, storey: 2.65, base: -24.97, colour: C.logs, shutters: SHUTTERS.red, bay: 1, plinth: 0.35,
    timber: { from: -21.27, colour: C.logs },
    parts: [
      { ring: [[-513.43, 729.51], [-521.7, 720.39], [-527.04, 725.23], [-524.65, 727.87], [-523.23, 726.59], [-517.35, 733.07]], roof: 0, colour: C.logs, timber: 'all' }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-517.37, -18.37, 733.42, -515.35, -17.59, 731.25, -523.25, -18.38, 726.94],
        [-515.35, -17.59, 731.25, -523.62, -17.6, 722.12, -523.25, -18.38, 726.94],
        [-524.66, -18.88, 728.22, -523.25, -18.38, 726.94, -527.4, -18.88, 725.21],
        [-523.25, -18.38, 726.94, -523.62, -17.6, 722.12, -527.4, -18.88, 725.21],
        [-527.4, -18.88, 725.21, -523.62, -17.6, 722.12, -523.79, -17.6, 721.94],
        [-523.79, -17.6, 721.94, -523.62, -17.6, 722.12, -521.69, -18.72, 720.04],
        [-523.62, -17.6, 722.12, -515.35, -17.59, 731.25, -521.69, -18.72, 720.04],
        [-521.69, -18.72, 720.04, -515.35, -17.59, 731.25, -513.08, -18.72, 729.53],
        [-513.08, -18.72, 729.53, -515.35, -17.59, 731.25, -515.18, -17.59, 731.44],
        [-515.35, -17.59, 731.25, -517.37, -18.37, 733.42, -515.18, -17.59, 731.44]
      ]
    }],
    outline: [[-513.43, 729.51], [-521.7, 720.39], [-527.04, 725.23], [-524.65, 727.87], [-523.23, 726.59], [-517.35, 733.07]],
    doors: [
      { on: [[-513.43, 729.51], [-521.7, 720.39]], s: 6.16, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-521.44, 725.87, -16.69]]
  },
  {
    // A small house of 1966 (Skistrasse 28) under a saddle roof of -20.1 to -17.4 (batch 2 of 11/1745/1003). It
    // holds the Bolgen T-bar's valley end (js/lift-terminals.js): dark weathered boards over a whitewashed foot, as the
    // barn beside the line has them (a photograph of 2019).
    id: 'w121123869', name: 'the house at Skistrasse 28',
    exclude: [{ x: -519.8, z: 682.5, r: 3 }],
    floor: -26.21, storey: 3.07, base: -27.26, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: -23.14, colour: C.barn },
    parts: [
      { ring: [[-514.06, 686.19], [-519.01, 675.74], [-525.68, 678.9], [-520.73, 689.35]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-521.17, -17.35, 675.65, -520.74, -17.35, 676.56, -518.53, -20.14, 674.41],
        [-518.53, -20.14, 674.41, -520.74, -17.35, 676.56, -512.73, -20.14, 686.67],
        [-520.74, -17.35, 676.56, -515.79, -17.35, 687.01, -512.73, -20.14, 686.67],
        [-512.73, -20.14, 686.67, -515.79, -17.35, 687.01, -515.37, -17.35, 687.92],
        [-515.37, -17.35, 687.92, -515.79, -17.35, 687.01, -521.21, -20.14, 690.68],
        [-521.21, -20.14, 690.68, -515.79, -17.35, 687.01, -527.01, -20.14, 678.42],
        [-515.79, -17.35, 687.01, -520.74, -17.35, 676.56, -527.01, -20.14, 678.42],
        [-520.74, -17.35, 676.56, -521.17, -17.35, 675.65, -527.01, -20.14, 678.42]
      ]
    }],
    outline: [[-514.06, 686.19], [-519.01, 675.74], [-525.68, 678.9], [-520.73, 689.35]],
    doors: [
      { on: [[-514.06, 686.19], [-519.01, 675.74]], s: 5.78, w: 2.6, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ],
    chimneys: [[-519.95, 680.33, -16.45]]
  },
  {
    // A house of two storeys and the attic (Bolgenstrasse 13) under a saddle roof of 19.5–21.5 (batch 15 of 11/1745/1000)
    // and its porch under its own roof to the south (batch 9, which OpenStreetMap draws inside the house). No photograph
    // found: cream render, dark logs in the gable, green shutters and a carved balcony are guessed.
    id: 'w313792703', name: 'the house at Bolgenstrasse 13',
    exclude: [{ x: -513.8, z: 954.3, r: 3 }, { x: -514.1, z: 960.5, r: 3 }],
    floor: 11.3, storey: 2.7, base: 10.25, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 16.7, colour: C.logs },
    parts: [
      { ring: [[-507.8, 957.73], [-506.46, 954.6], [-508.95, 953.46], [-508.25, 951.83], [-517.73, 947.78], [-521.11, 955.7], [-515.4, 958.14]], roof: 0 },
      { ring: [[-516.03, 957.87], [-517.24, 960.76], [-511.86, 963], [-510.67, 960.15]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-508.43, 19.77, 961.11, -509.12, 19.77, 960.82, -508.72, 19.47, 961.8],
        [-508.72, 19.47, 961.8, -509.12, 19.77, 960.82, -510.96, 19.47, 960.85],
        [-510.96, 19.47, 960.85, -509.12, 19.77, 960.82, -511.43, 19.77, 959.83],
        [-507.42, 21.52, 956.85, -519.42, 21.52, 951.74, -512.71, 20.61, 957.04],
        [-512.71, 20.61, 957.04, -519.42, 21.52, 951.74, -515.4, 19.77, 958.14],
        [-515.4, 19.77, 958.14, -519.42, 21.52, 951.74, -516.29, 19.5, 958.5],
        [-516.32, 19.47, 958.56, -516.29, 19.5, 958.5, -522.1, 19.47, 956.1],
        [-516.29, 19.5, 958.5, -519.42, 21.52, 951.74, -522.1, 19.47, 956.1],
        [-522.1, 19.47, 956.1, -519.42, 21.52, 951.74, -520.11, 21.52, 951.44],
        [-520.11, 21.52, 951.44, -519.42, 21.52, 951.74, -518.13, 19.55, 946.8],
        [-507.27, 19.55, 951.43, -518.13, 19.55, 946.8, -507.97, 20.25, 953.08],
        [-518.13, 19.55, 946.8, -519.42, 21.52, 951.74, -507.97, 20.25, 953.08],
        [-519.42, 21.52, 951.74, -507.42, 21.52, 956.85, -507.97, 20.25, 953.08],
        [-507.97, 20.25, 953.08, -507.42, 21.52, 956.85, -505.49, 20.28, 954.22],
        [-505.49, 20.28, 954.22, -507.42, 21.52, 956.85, -506.73, 21.52, 957.15],
        [-507.11, 21.13, 958.03, -506.73, 21.52, 957.15, -507.8, 21.13, 957.73],
        [-506.73, 21.52, 957.15, -507.42, 21.52, 956.85, -507.8, 21.13, 957.73],
        [-507.42, 21.52, 956.85, -512.71, 20.61, 957.04, -507.8, 21.13, 957.73],
        [-512.71, 20.61, 957.04, -511.43, 19.77, 959.83, -507.8, 21.13, 957.73],
        [-511.43, 19.77, 959.83, -509.12, 19.77, 960.82, -507.8, 21.13, 957.73]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-515, 21.4, 962.51, -514.71, 21.4, 961.81, -518.22, 19.98, 961.16],
        [-516.72, 19.98, 957.57, -518.22, 19.98, 961.16, -516.03, 20.29, 957.87],
        [-516.03, 20.29, 957.87, -518.22, 19.98, 961.16, -515.4, 20.56, 958.14],
        [-518.22, 19.98, 961.16, -514.71, 21.4, 961.81, -515.4, 20.56, 958.14],
        [-515.4, 20.56, 958.14, -514.71, 21.4, 961.81, -512.71, 21.4, 957.04],
        [-512.71, 21.4, 957.04, -514.71, 21.4, 961.81, -511.43, 20.56, 959.83],
        [-509.98, 19.98, 960.45, -510.67, 20.26, 960.15, -511.46, 19.98, 963.98],
        [-510.67, 20.26, 960.15, -511.43, 20.56, 959.83, -511.46, 19.98, 963.98],
        [-511.43, 20.56, 959.83, -514.71, 21.4, 961.81, -511.46, 19.98, 963.98],
        [-514.71, 21.4, 961.81, -515, 21.4, 962.51, -511.46, 19.98, 963.98]
      ]
    }],
    steps: [
      [-511.43, 19.77, 959.83, -510.67, 19.47, 960.15, -509.12, 19.77, 960.82]
    ],
    outline: [[-507.8, 957.73], [-506.46, 954.6], [-508.95, 953.46], [-508.25, 951.83], [-517.73, 947.78], [-521.11, 955.7], [-516.03, 957.87], [-517.24, 960.76], [-511.86, 963], [-510.67, 960.15], [-515.4, 958.14]],
    doors: [
      { on: [[-515.4, 958.14], [-507.8, 957.73]], s: 3.81, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-515.78, 954.27, 22.42]]
  },
  {
    // A house of two storeys over a basement (Brämabüelstrasse 17) under a flat roof of -15.7 (batch 12 of 11/1745/1006).
    // Mapillary's two views of 2019 from the north-west (camera at x -520, z 336, 19 m off) show a small white flat-roofed
    // hut with a grey grille door in front of it and white flat-roofed blocks behind; the house itself is not clear in
    // them: white render and dark frames are guessed.
    id: 'w116881139', name: 'the house at Brämabüelstrasse 17',
    exclude: [{ x: -508.1, z: 353.9, r: 3 }],
    floor: -24.63, storey: 2.89, base: -25.68, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-512.46, 346.76], [-512.87, 348.05], [-513.95, 347.71], [-515.34, 352.11], [-513.97, 352.55], [-515.43, 357.18], [-510.2, 358.84], [-510.41, 359.52], [-505.11, 361.2], [-504.9, 360.54], [-504.41, 360.7], [-500.89, 349.58], [-509.02, 347.01], [-509.27, 347.77]], top: -15.67 }
    ],
    roofs: [],
    outline: [[-512.46, 346.76], [-512.87, 348.05], [-513.95, 347.71], [-515.34, 352.11], [-513.97, 352.55], [-515.43, 357.18], [-510.2, 358.84], [-510.41, 359.52], [-505.11, 361.2], [-504.9, 360.54], [-504.41, 360.7], [-500.89, 349.58], [-509.02, 347.01], [-509.27, 347.77]],
    cornice: { out: 0.35, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-510.41, 359.52], [-505.11, 361.2]], s: 2.78, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The house of 1964 with the Restaurant Frieden (Berglistutz 3, three storeys) under a flat roof of -8.0 (batch 3 of
    // 11/1745/1007), cut at the west wall of the restaurant's house it stands against (js/talstrasse-2.js). Mapillary's
    // views of 2013 up the lane from the east (cameras at x -486 to -492, z 279–284, 18–26 m off) show its north-east
    // wall: white render over a dark brown ground-floor band, plain windows, dark timber eaves; web photographs of the
    // restaurant with the spire of St. Johann behind it show the same (the name over the door is left out). The other
    // sides are guessed.
    id: 'w1529628188', name: 'the Restaurant Frieden at Berglistutz 3',
    exclude: [{ x: -508.6, z: 274.7, r: 3 }],
    floor: -17.71, storey: 3.13, base: -18.76, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    bands: [[-14.58, C.oxblood]],
    parts: [
      { ring: [[-502.04, 274.71], [-514.23, 266.88], [-519.03, 274.35], [-506.98, 282.08]], top: -8.02 }
    ],
    roofs: [],
    outline: [[-502.04, 274.71], [-514.23, 266.88], [-519.03, 274.35], [-506.98, 282.08]],
    cornice: { out: 0.6, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    doors: [
      { on: [[-502.04, 274.71], [-514.23, 266.88]], s: 7.24, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house of two storeys (Bolgenstrasse 13, its second number) under a saddle roof of 20.3–22.8 (batch 3 of
    // 11/1745/1000). No photograph found: off-white render, larch boards in the gable, brown shutters and a brown roof are
    // guessed.
    id: 'w1530502383', name: 'the house east of Bolgenstrasse 13',
    exclude: [{ x: -503.4, z: 957.9, r: 3 }],
    floor: 13.01, storey: 3.3, base: 11.96, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 16.31, colour: C.larch },
    parts: [
      { ring: [[-509.12, 960.82], [-503.26, 963.31], [-498.9, 957.6], [-500.62, 956.95], [-499.47, 954.27], [-503.17, 952.69], [-503.56, 953.61], [-505.67, 952.78]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-500.45, 22.8, 960.87, -501.16, 22.8, 960.56, -503.02, 21.14, 964.23],
        [-508.72, 21.14, 961.8, -503.02, 21.14, 964.23, -508.43, 21.44, 961.11],
        [-503.02, 21.14, 964.23, -501.16, 22.8, 960.56, -508.43, 21.44, 961.11],
        [-501.16, 22.8, 960.56, -507.11, 22.8, 958.03, -508.43, 21.44, 961.11],
        [-508.43, 21.44, 961.11, -507.11, 22.8, 958.03, -509.12, 21.44, 960.82],
        [-509.12, 21.44, 960.82, -507.11, 22.8, 958.03, -507.8, 22.8, 957.73],
        [-507.8, 22.8, 957.73, -507.11, 22.8, 958.03, -506.54, 21.66, 954.77],
        [-508.78, 21.42, 953.06, -508.95, 21.57, 953.46, -506.93, 21.41, 953.81],
        [-508.95, 21.57, 953.46, -506.46, 21.6, 954.6, -506.93, 21.41, 953.81],
        [-506.08, 20.64, 951.81, -506.93, 21.41, 953.81, -503.97, 20.62, 952.64],
        [-506.93, 21.41, 953.81, -506.46, 21.6, 954.6, -503.97, 20.62, 952.64],
        [-503.57, 20.26, 951.7, -503.97, 20.62, 952.64, -498.49, 20.26, 953.87],
        [-498.49, 20.26, 953.87, -503.97, 20.62, 952.64, -499.62, 21.28, 956.52],
        [-503.97, 20.62, 952.64, -506.46, 21.6, 954.6, -499.62, 21.28, 956.52],
        [-506.46, 21.6, 954.6, -506.54, 21.66, 954.77, -499.62, 21.28, 956.52],
        [-506.54, 21.66, 954.77, -507.11, 22.8, 958.03, -499.62, 21.28, 956.52],
        [-507.11, 22.8, 958.03, -501.16, 22.8, 960.56, -499.62, 21.28, 956.52],
        [-501.16, 22.8, 960.56, -500.45, 22.8, 960.87, -499.62, 21.28, 956.52],
        [-499.62, 21.28, 956.52, -500.45, 22.8, 960.87, -497.69, 21.24, 957.25]
      ]
    }],
    outline: [[-509.12, 960.82], [-503.26, 963.31], [-498.9, 957.6], [-500.62, 956.95], [-499.47, 954.27], [-503.17, 952.69], [-503.56, 953.61], [-505.67, 952.78]],
    balconies: [
      { on: [[-503.26, 963.31], [-498.9, 957.6]], s0: 0.5, s1: 6.5, floors: [16.31], depth: 1.2, rail: 'timber' },
      { on: [[-503.26, 963.31], [-498.9, 957.6]], s0: 1.75, s1: 5.5, floors: [19.61], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[-509.12, 960.82], [-503.26, 963.31]], s: 3.18, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-502.67, 958.94, 23.7]]
  },
  {
    // A stable of about 1900 (Bolgenstrasse 15.1) under a saddle roof of 23.9–25.3 (batch 13 of 11/1745/1000). No
    // photograph found: dark boards over a rendered stable floor, a hay door and a stable door are guessed.
    id: 'w313792707', name: 'the stable at Bolgenstrasse 15.1',
    exclude: [{ x: -489.7, z: 988.5, r: 3 }],
    floor: 17.98, storey: 2.86, base: 16.93, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 20.84, colour: C.barn },
    winUpTo: 20.84,
    parts: [
      { ring: [[-489.28, 995.58], [-484.98, 985.12], [-493.65, 981.56], [-494.78, 984.32], [-489.14, 986.64], [-492.3, 994.33]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-489.15, 25.16, 986.67, -485.01, 24.07, 985.11, -493.92, 23.89, 980.9],
        [-493.92, 23.89, 980.9, -485.01, 24.07, 985.11, -484.33, 23.89, 984.85],
        [-484.33, 23.89, 984.85, -485.01, 24.07, 985.11, -489.01, 23.89, 996.23],
        [-485.01, 24.07, 985.11, -489.15, 25.16, 986.67, -489.01, 23.89, 996.23],
        [-492.96, 25.33, 994.61, -489.01, 23.89, 996.23, -489.79, 25.33, 986.92],
        [-489.01, 23.89, 996.23, -489.15, 25.16, 986.67, -489.79, 25.33, 986.92],
        [-489.15, 25.16, 986.67, -493.92, 23.89, 980.9, -489.79, 25.33, 986.92],
        [-489.79, 25.33, 986.92, -493.92, 23.89, 980.9, -495.44, 25.33, 984.59]
      ]
    }],
    outline: [[-489.28, 995.58], [-484.98, 985.12], [-493.65, 981.56], [-494.78, 984.32], [-489.14, 986.64], [-492.3, 994.33]],
    doors: [
      { on: [[-489.14, 986.64], [-492.3, 994.33]], s: 4.16, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-489.28, 995.58], [-484.98, 985.12]], s: 5.65, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of two storeys (Brämabüelstrasse 17a) under a flat roof of -19.2 (batch 7 of 11/1745/1006). Mapillary's
    // views of 2015 and 2019 from the south and the north-west, 45–59 m off, show it only small behind trees: light grey
    // render and brown shutters are guessed.
    id: 'w965237017', name: 'the house at Brämabüelstrasse 17a',
    exclude: [{ x: -487.1, z: 366, r: 3 }],
    floor: -25.08, storey: 2.82, base: -26.13, colour: C.lightGrey, shutters: SHUTTERS.brown, bay: 1.1, plinth: 0.35,
    parts: [
      { ring: [[-495.52, 364.99], [-482.24, 373.04], [-478.67, 367.15], [-491.97, 359.09], [-493.14, 361], [-493.7, 360.66], [-495.03, 362.86], [-494.44, 363.22]], top: -19.15 }
    ],
    roofs: [],
    outline: [[-495.52, 364.99], [-482.24, 373.04], [-478.67, 367.15], [-491.97, 359.09], [-493.14, 361], [-493.7, 360.66], [-495.03, 362.86], [-494.44, 363.22]],
    cornice: { out: 0.35, thick: 0.25, colour: [0.11, 0.06, 0.032] },
    doors: [
      { on: [[-495.52, 364.99], [-482.24, 373.04]], s: 7.76, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A garage of 1992 (Skistrasse 26.1) under a saddle roof of -19.9 to -18.1 (batch 5 of 11/1745/1004). Mapillary's two
    // views of 2015 from the north-west, 47–59 m off, show it only small in the snow: white render, a brown garage door
    // and a brown roof are guessed.
    id: 'w117012231', name: 'the garage at Skistrasse 26.1',
    exclude: [{ x: -422.5, z: 557.5, r: 3 }],
    floor: -25.52, storey: 2.79, base: -26.57, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -22.73,
    parts: [
      { ring: [[-419.25, 554.63], [-423.08, 553.21], [-425.79, 560.47], [-421.96, 561.9]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-425.2, -18.11, 556.02, -424.26, -18.11, 556.37, -423.67, -19.8, 551.92],
        [-423.67, -19.8, 551.92, -424.26, -18.11, 556.37, -417.97, -19.8, 554.04],
        [-424.26, -18.11, 556.37, -420.43, -18.11, 557.8, -417.97, -19.8, 554.04],
        [-417.97, -19.8, 554.04, -420.43, -18.11, 557.8, -419.49, -18.11, 558.14],
        [-419.49, -18.11, 558.14, -420.43, -18.11, 557.8, -421.38, -19.91, 563.19],
        [-420.43, -18.11, 557.8, -424.26, -18.11, 556.37, -421.38, -19.91, 563.19],
        [-421.38, -19.91, 563.19, -424.26, -18.11, 556.37, -427.08, -19.91, 561.06],
        [-424.26, -18.11, 556.37, -425.2, -18.11, 556.02, -427.08, -19.91, 561.06]
      ]
    }],
    outline: [[-419.25, 554.63], [-423.08, 553.21], [-425.79, 560.47], [-421.96, 561.9]],
    doors: [
      { on: [[-419.25, 554.63], [-423.08, 553.21]], s: 2.04, w: 3.2, colour: [0.2, 0.1, 0.05], garage: true }
    ]
  },
  {
    // The house über'm Landwasser (Skistrasse 14, three storeys and more) by the Landwasser under a flat roof of -12.1
    // (batch 3 of 11/1746/1006). Mapillary's view of 2013 from the south-west (x -417, z 375, 27 m off) shows at its edge
    // a pale yellow block with white balconies, likely it (not certain): pale yellow render, white balcony rails, no
    // shutters; the other sides are guessed.
    id: 'w124794975', name: 'the house über\'m Landwasser at Skistrasse 14',
    exclude: [{ x: -395, z: 361.4, r: 3 }],
    floor: -25.08, storey: 3.17, base: -26.13, colour: C.paleYellow, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-399.08, 352.74], [-404.35, 363.77], [-390.9, 370.19], [-385.64, 359.16]], top: -12.11 }
    ],
    roofs: [],
    outline: [[-399.08, 352.74], [-404.35, 363.77], [-390.9, 370.19], [-385.64, 359.16]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.6, 0.6, 0.58] },
    balconies: [
      { on: [[-404.35, 363.77], [-390.9, 370.19]], s0: 0.5, s1: 14.25, floors: [-21.91, -18.74, -15.57], depth: 1.4, rail: 'metal' }
    ],
    doors: [
      { on: [[-399.08, 352.74], [-404.35, 363.77]], s: 6.11, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The Esslinger Chalet of 1910 (Skistrasse 12, three storeys) under its gabled roofs of up to -10.7 (batches 11, 12
    // and 15 of 11/1746/1006). Mapillary's views of 2013 along the Skistrasse from the north and the south-west (45–62 m
    // off) show a dark timber chalet with balconies over a pale pink ground floor between the trees, likely it (not
    // certain): dark logs on its upper storeys, blush render below, green shutters and carved balconies.
    id: 'w124794948', name: 'the Esslinger Chalet at Skistrasse 12',
    exclude: [{ x: -383.3, z: 328.9, r: 3 }, { x: -380.9, z: 320.6, r: 3 }, { x: -381.9, z: 324.5, r: 3 }],
    floor: -24.76, storey: 3.14, base: -25.81, colour: C.blush, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -18.48, colour: C.logs },
    parts: [
      { ring: [[-384.08, 325.71], [-386.16, 329.73], [-382.04, 331.86], [-380, 327.91]], roof: 0 },
      { ring: [[-379.45, 322.92], [-378.06, 320.22], [-382.78, 317.77], [-384.2, 320.51]], roof: 1 },
      { ring: [[-383.99, 320.12], [-385.37, 319.41], [-388.1, 324.69], [-384.52, 326.55]], roof: 2 },
      { ring: [[-379.27, 322.57], [-375.76, 324.39], [-378.41, 329.67], [-380.4, 328.68]], roof: 2 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-381.83, -12.06, 332.53, -384.35, -10.8, 330.67, -384.58, -10.8, 331.11],
        [-384.58, -10.8, 331.11, -384.35, -10.8, 330.67, -386.84, -12.06, 329.94],
        [-386.84, -12.06, 329.94, -384.35, -10.8, 330.67, -384.71, -12.06, 325.84],
        [-384.71, -12.06, 325.84, -384.35, -10.8, 330.67, -384.08, -11.81, 325.71],
        [-384.08, -11.81, 325.71, -384.35, -10.8, 330.67, -381.52, -10.8, 325.2],
        [-381.52, -10.8, 325.2, -384.35, -10.8, 330.67, -380, -11.86, 327.91],
        [-380, -11.86, 327.91, -384.35, -10.8, 330.67, -379.7, -12.06, 328.43],
        [-384.35, -10.8, 330.67, -381.83, -12.06, 332.53, -379.7, -12.06, 328.43]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-378.27, -12.35, 320.64, -380.58, -11.12, 318.92, -381.81, -11.49, 323.16],
        [-381.81, -11.49, 323.16, -380.58, -11.12, 318.92, -382.81, -11.12, 323.23],
        [-382.81, -11.12, 323.23, -380.58, -11.12, 318.92, -383.25, -11.49, 322.41],
        [-380.58, -11.12, 318.92, -383.05, -12.32, 318.3, -383.25, -11.49, 322.41],
        [-383.25, -11.49, 322.41, -383.05, -12.32, 318.3, -384.2, -12.37, 320.51],
        [-384.2, -12.37, 320.51, -383.05, -12.32, 318.3, -384.47, -12.63, 319.96],
        [-384.47, -12.63, 319.96, -383.05, -12.32, 318.3, -383, -12.56, 317.1],
        [-383, -12.56, 317.1, -383.05, -12.32, 318.3, -380.35, -11.12, 318.47],
        [-383.05, -12.32, 318.3, -380.58, -11.12, 318.92, -380.35, -11.12, 318.47],
        [-380.58, -11.12, 318.92, -378.27, -12.35, 320.64, -380.35, -11.12, 318.47],
        [-380.35, -11.12, 318.47, -378.27, -12.35, 320.64, -377.38, -12.56, 320.01],
        [-377.38, -12.56, 320.01, -378.27, -12.35, 320.64, -378.86, -12.63, 322.86],
        [-378.86, -12.63, 322.86, -378.27, -12.35, 320.64, -379.45, -12.4, 322.92],
        [-378.27, -12.35, 320.64, -381.81, -11.49, 323.16, -379.45, -12.4, 322.92]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-376.95, -10.67, 326.85, -386.62, -10.67, 321.84, -381.52, -11.06, 325.2],
        [-381.52, -11.06, 325.2, -386.62, -10.67, 321.84, -384.08, -12.06, 325.71],
        [-384.86, -13.11, 327.22, -384.52, -12.65, 326.55, -389.11, -13.11, 325.01],
        [-384.52, -12.65, 326.55, -384.08, -12.06, 325.71, -389.11, -13.11, 325.01],
        [-384.08, -12.06, 325.71, -386.62, -10.67, 321.84, -389.11, -13.11, 325.01],
        [-389.11, -13.11, 325.01, -386.62, -10.67, 321.84, -387.29, -10.67, 321.49],
        [-383.65, -13.11, 319.45, -385.69, -13.11, 318.4, -384, -12.58, 320.12],
        [-384, -12.58, 320.12, -385.69, -13.11, 318.4, -384.2, -12.27, 320.51],
        [-385.69, -13.11, 318.4, -387.29, -10.67, 321.49, -384.2, -12.27, 320.51],
        [-387.29, -10.67, 321.49, -386.62, -10.67, 321.84, -384.2, -12.27, 320.51],
        [-384.2, -12.27, 320.51, -386.62, -10.67, 321.84, -383.25, -11.4, 322.41],
        [-383.25, -11.4, 322.41, -386.62, -10.67, 321.84, -382.81, -11.03, 323.23],
        [-386.62, -10.67, 321.84, -376.95, -10.67, 326.85, -382.81, -11.03, 323.23],
        [-382.81, -11.03, 323.23, -376.95, -10.67, 326.85, -381.81, -11.4, 323.16],
        [-381.81, -11.4, 323.16, -376.95, -10.67, 326.85, -379.45, -12.3, 322.92],
        [-378.93, -13.11, 321.9, -379.27, -12.58, 322.57, -374.68, -13.11, 324.1],
        [-379.27, -12.58, 322.57, -379.45, -12.3, 322.92, -374.68, -13.11, 324.1],
        [-379.45, -12.3, 322.92, -376.95, -10.67, 326.85, -374.68, -13.11, 324.1],
        [-374.68, -13.11, 324.1, -376.95, -10.67, 326.85, -376.28, -10.67, 327.19],
        [-376.28, -10.67, 327.19, -376.95, -10.67, 326.85, -378.1, -13.11, 330.71],
        [-380.74, -13.11, 329.35, -378.1, -13.11, 330.71, -380.4, -12.65, 328.68],
        [-380.4, -12.65, 328.68, -378.1, -13.11, 330.71, -380, -12.11, 327.91],
        [-378.1, -13.11, 330.71, -376.95, -10.67, 326.85, -380, -12.11, 327.91],
        [-376.95, -10.67, 326.85, -381.52, -11.06, 325.2, -380, -12.11, 327.91]
      ]
    }],
    outline: [[-384.08, 325.71], [-386.16, 329.73], [-382.04, 331.86], [-380.4, 328.68], [-378.41, 329.67], [-375.76, 324.39], [-379.27, 322.57], [-378.06, 320.22], [-382.78, 317.77], [-384, 320.12], [-385.37, 319.41], [-388.1, 324.69], [-384.52, 326.55], [-384.03, 320.6], [-379.45, 322.92], [-379.27, 322.57], [-380.23, 327.78]],
    balconies: [
      { on: [[-384.2, 320.51], [-379.45, 322.92]], s0: 0.5, s1: 4.75, floors: [-21.62, -18.48, -15.34], depth: 1.3, rail: 'carved' }
    ],
    doors: [
      { on: [[-385.37, 319.41], [-388.1, 324.69]], s: 2.97, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-383.85, 324.28, -9.77]]
  },
  {
    // A barn of about 1900 (Skistrasse 24a.1) under a saddle roof of -13.5 to -9.8 (batch 1 of 11/1746/1004). Mapillary's
    // one view of 2015 from the west, 63 m off, shows it only small: dark boards over a rendered stable floor, hay and
    // stable doors are guessed.
    id: 'w117012215', name: 'the barn at Skistrasse 24a.1',
    exclude: [{ x: -374.9, z: 534.1, r: 3 }],
    floor: -22.09, storey: 2.97, base: -23.14, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -19.12, colour: C.barn },
    winUpTo: -19.12,
    parts: [
      { ring: [[-368.62, 533.42], [-371.74, 539.43], [-381.25, 535.03], [-378.04, 528.84]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-372.42, -9.76, 530.46, -378.48, -13.02, 527.52, -372.88, -9.76, 531.35],
        [-372.88, -9.76, 531.35, -378.48, -13.02, 527.52, -376.04, -9.77, 537.44],
        [-378.48, -13.02, 527.52, -382.62, -13.02, 535.49, -376.04, -9.77, 537.44],
        [-382.62, -13.02, 535.49, -376.5, -9.77, 538.33, -376.04, -9.77, 537.44],
        [-376.5, -9.77, 538.33, -371.29, -13.46, 540.74, -376.04, -9.77, 537.44],
        [-376.04, -9.77, 537.44, -371.29, -13.46, 540.74, -372.88, -9.76, 531.35],
        [-371.29, -13.46, 540.74, -367.26, -13.46, 532.97, -372.88, -9.76, 531.35],
        [-372.88, -9.76, 531.35, -367.26, -13.46, 532.97, -372.42, -9.76, 530.46]
      ]
    }],
    outline: [[-368.62, 533.42], [-371.74, 539.43], [-381.25, 535.03], [-378.04, 528.84]],
    doors: [
      { on: [[-381.25, 535.03], [-371.74, 539.43]], s: 5.24, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // Flats of 2020 (Skistrasse 12b, four storeys and the attic) under a flat roof of -8.3 (batch 9 of 11/1746/1006). Web
    // searches for Skistrasse 12b and for its neighbour, the Esslinger Chalet, both found a new narrow block clad all
    // round in vertical larch boards, its windows in dark frames, beside a church spire, likely it (not certain): built
    // so, without balconies; its sides' windows are guessed.
    id: 'w1420409720', name: 'the flats at Skistrasse 12b',
    exclude: [{ x: -361, z: 338.1, r: 3 }],
    floor: -25.04, storey: 2.75, base: -26.09, colour: C.freshLarch, shutters: SHUTTERS.dark, bay: 1.05, plinth: 0.35,
    modern: true,
    parts: [
      { ring: [[-356.98, 343.5], [-355.58, 334.03], [-355.61, 333.4], [-355.94, 332.94], [-356.81, 332.46], [-365.22, 332.99], [-366.61, 335.72], [-366.17, 341.02], [-364.92, 343.63], [-361.16, 343.12]], top: -8.25, colour: C.freshLarch, timber: 'all' }
    ],
    roofs: [],
    outline: [[-356.98, 343.5], [-355.58, 334.03], [-355.61, 333.4], [-355.94, 332.94], [-356.81, 332.46], [-365.22, 332.99], [-366.61, 335.72], [-366.17, 341.02], [-364.92, 343.63], [-361.16, 343.12]],
    cornice: { out: 0.2, thick: 0.2, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-356.98, 343.5], [-355.58, 334.03]], s: 4.79, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A narrow shed under a saddle roof west of the house Belmont (batch 12 of 11/1743/1003; OpenStreetMap's w1530258241,
    // under 50 m² and in no other module: it stood as a blank box). No photograph found: larch boards and a door are
    // guessed.
    id: 'w1530258241', name: 'the shed at Grischunaweg 2',
    exclude: [{ x: -891.5, z: 682.3, r: 3 }],
    floor: -10.8, storey: 3.3, base: -11.85, colour: C.larch, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    winUpTo: -7.5,
    parts: [
      { ring: [[-890.01, 685.61], [-890.18, 678.98], [-892.96, 679.05], [-892.78, 685.69]], roof: 0, colour: C.larch, timber: 'all' }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-893.47, -3.6, 678.56, -891.48, -2.34, 679.01, -891.49, -2.34, 678.51],
        [-891.49, -2.34, 678.51, -891.48, -2.34, 679.01, -889.7, -3.6, 678.46],
        [-891.48, -2.34, 679.01, -891.3, -2.34, 685.65, -889.7, -3.6, 678.46],
        [-889.7, -3.6, 678.46, -891.3, -2.34, 685.65, -889.49, -3.6, 686.1],
        [-889.49, -3.6, 686.1, -891.3, -2.34, 685.65, -891.28, -2.34, 686.15],
        [-891.28, -2.34, 686.15, -891.3, -2.34, 685.65, -893.26, -3.6, 686.2],
        [-891.3, -2.34, 685.65, -891.48, -2.34, 679.01, -893.26, -3.6, 686.2],
        [-891.48, -2.34, 679.01, -893.47, -3.6, 678.56, -893.26, -3.6, 686.2]
      ]
    }],
    outline: [[-890.01, 685.61], [-890.18, 678.98], [-892.96, 679.05], [-892.78, 685.69]],
    doors: [
      { on: [[-890.01, 685.61], [-890.18, 678.98]], s: 3.32, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // A garage under a low saddle roof north of the house Picea (batch 15 of 11/1743/1003; OpenStreetMap's w1530258236, in
    // no other module: it stood as a blank box). No photograph found: white render and a brown garage door are guessed.
    id: 'w1530258236', name: 'the garage at Ducanstrasse 5',
    exclude: [{ x: -875.1, z: 717.7, r: 3 }],
    floor: -15.75, storey: 2.72, base: -16.8, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -13.03,
    parts: [
      { ring: [[-872.97, 721.61], [-872.75, 714.05], [-877.27, 713.92], [-877.5, 721.48]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-872.23, -10.09, 713.57, -877.76, -10.09, 713.41, -872.49, -7.8, 722.13],
        [-872.49, -7.8, 722.13, -877.76, -10.09, 713.41, -878.01, -7.8, 721.96]
      ]
    }],
    outline: [[-872.97, 721.61], [-872.75, 714.05], [-877.27, 713.92], [-877.5, 721.48]],
    doors: [
      { on: [[-877.5, 721.48], [-872.97, 721.61]], s: 2.27, w: 3.2, colour: [0.2, 0.1, 0.05], garage: true }
    ]
  },
  {
    // A flat-roofed garage block of -9.0 north-west of the house Picea (batch 3 of 11/1743/1003; OpenStreetMap's
    // w1530258240, in no other module: it stood as a blank box). No photograph found: grey render, two garage doors and a
    // row of small windows are guessed.
    id: 'w1530258240', name: 'the garages west of Ducanstrasse 5',
    exclude: [{ x: -888.2, z: 718.8, r: 3 }],
    floor: -15.42, storey: 3.04, base: -16.47, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -12.38,
    parts: [
      { ring: [[-883.2, 720.49], [-888.93, 713.58], [-893.34, 717.25], [-887.61, 724.15]], top: -9.04 }
    ],
    roofs: [],
    outline: [[-883.2, 720.49], [-888.93, 713.58], [-893.34, 717.25], [-887.61, 724.15]],
    cornice: { out: 0.3, thick: 0.22, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-887.61, 724.15], [-883.2, 720.49]], s: 1.72, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-887.61, 724.15], [-883.2, 720.49]], s: 4.01, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // The low annex under its own roof on the north of the house at Bolgenstrasse 16 (batch 1 of 11/1745/1002, cut at the
    // house's wall, js/bolgenstrasse.js; OpenStreetMap's w121123861, in no other module: it stood as a blank box). No
    // photograph found: the house's white render, green shutters and a door are guessed.
    id: 'w121123861', name: 'the porch of Bolgenstrasse 16',
    exclude: [{ x: -559.8, z: 822, r: 3 }],
    floor: -7.92, storey: 2.65, base: -8.97, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    winUpTo: -5.27,
    parts: [
      { ring: [[-562.58, 822.8], [-562.4, 820.12], [-557.04, 820.49], [-557.22, 823.1]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-556.47, -2.07, 823.14, -556.24, -2.8, 819.79, -557.22, -2.07, 823.1],
        [-563.25, -1.6, 824.85, -563.13, -2.06, 822.77, -563.47, -1.6, 824.84],
        [-563.47, -1.6, 824.84, -563.13, -2.06, 822.77, -563.1, -2.8, 819.32],
        [-563.13, -2.06, 822.77, -562.58, -2.06, 822.8, -563.1, -2.8, 819.32],
        [-562.58, -2.06, 822.8, -557.22, -2.07, 823.1, -563.1, -2.8, 819.32],
        [-557.22, -2.07, 823.1, -556.24, -2.8, 819.79, -563.1, -2.8, 819.32]
      ]
    }],
    outline: [[-562.58, 822.8], [-562.4, 820.12], [-557.04, 820.49], [-557.22, 823.1]],
    doors: [
      { on: [[-562.58, 822.8], [-557.22, 823.1]], s: 2.68, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // A small hut under a saddle roof east of the Bolgenhüttli (batch 1 of 11/1745/1003), which OpenStreetMap lacks and
    // which stood as a blank box. No photograph found: larch boards and a door are guessed.
    id: null, name: 'the hut by Skistrasse 28',
    exclude: [{ x: -507.3, z: 715.7, r: 3 }],
    floor: -24.06, storey: 2.65, base: -25.11, colour: C.larch, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    winUpTo: -21.41,
    parts: [
      { ring: [[-505.31, 716.88], [-507.19, 713.36], [-509.42, 714.55], [-507.55, 718.07]], roof: 0, colour: C.larch, timber: 'all' }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-508.02, -17.89, 713.8, -506.14, -17.89, 717.32, -504.64, -19.02, 717.08],
        [-504.64, -19.02, 717.08, -506.14, -17.89, 717.32, -505.9, -17.89, 717.76],
        [-505.9, -17.89, 717.76, -506.14, -17.89, 717.32, -507.75, -19, 718.75],
        [-507.75, -19, 718.75, -506.14, -17.89, 717.32, -510.1, -19, 714.34],
        [-506.14, -17.89, 717.32, -508.02, -17.89, 713.8, -510.1, -19, 714.34],
        [-510.1, -19, 714.34, -508.02, -17.89, 713.8, -508.25, -17.89, 713.36],
        [-508.25, -17.89, 713.36, -508.02, -17.89, 713.8, -506.99, -19.02, 712.68],
        [-508.02, -17.89, 713.8, -504.64, -19.02, 717.08, -506.99, -19.02, 712.68]
      ]
    }],
    outline: [[-505.31, 716.88], [-507.19, 713.36], [-509.42, 714.55], [-507.55, 718.07]],
    doors: [
      { on: [[-505.31, 716.88], [-507.19, 713.36]], s: 2, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // A small flat-roofed block of -21.1 west of the underground garage at Bolgenstrasse 10.2 (batch 2 of 11/1743/1001),
    // which OpenStreetMap lacks and which stood as a blank box: the garage's stair house, likely. No photograph found:
    // bare concrete and a door are guessed.
    id: null, name: 'the stair house of the garage at Bolgenstrasse 10.2',
    exclude: [{ x: -747.6, z: 846.7, r: 3 }],
    floor: -26.92, storey: 2.78, base: -27.97, colour: C.concrete, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    winUpTo: -24.14,
    parts: [
      { ring: [[-744.72, 847.05], [-746.09, 844.27], [-750.58, 846.49], [-749.21, 849.26]], top: -21.07 }
    ],
    roofs: [],
    outline: [[-744.72, 847.05], [-746.09, 844.27], [-750.58, 846.49], [-749.21, 849.26]],
    cornice: { out: 0.25, thick: 0.2, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-744.72, 847.05], [-746.09, 844.27]], s: 1.55, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  }
];
lowerHouses('talstrasse', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

// The buildings the survey has under today's ground: their batches out, no walls on their footprints, nothing drawn (`roof`:
// the survey's roof slab, level with the ground)
export const BURIED = [
  // the underground garage at Bolgenstrasse 10.2 (1996): the survey has only its roof, a slab at -27.1 to -26.7 level with the
  // ground round it (batches 3 and 4 of 11/1744/1001), its stair house beside it (the garage's entrance at Bolgenstrasse 10.2)
  { id: 'w122816811', name: 'the underground garage at Bolgenstrasse 10.2', exclude: [{ x: -739.7, z: 847.8, r: 3 }], roof: -26.9 }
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
 * OpenStreetMap does not have (js/talstrasse.js gives it colliders of its own)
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
  // on the Tanzbühlstrasse north-west of the house Lucia, where Mapillary's views of 2014–2026 were taken, looking south-east
  // down the street at the houses at Tanzbühlstrasse 6 and 6a
  tanzbuehl: [-851, -6.3, 641, -832, -3.3, 668],
  // on the Talstrasse south-west of the block at Berglistutz 10, where Mapillary's views were taken, looking north-east at it
  // and the house at Talstrasse 13 before it
  talstrasse: [-581, -16.5, 377, -556, -8.5, 324],
  // on the Hofstrasse west of the RhB keeper's house, looking east at it, the house at Hofstrasse 1a and the house Nina
  hofstrasse: [-792, -17, 735, -758, -12.3, 712],
  // on the Skistrasse north of the Esslinger Chalet, looking south at it and the flats at Skistrasse 12b
  skistrasse: [-373, -22.4, 282, -375, -16.7, 330],
  // below the Bolgenstrasse's upper bend, looking south at the garages and the houses at Bolgenstrasse 13 and 15
  bolgen: [-528, 7.9, 930, -540, 16, 975]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
