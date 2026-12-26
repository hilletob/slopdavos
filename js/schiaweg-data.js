// The houses between Davos Platz and Dorf above the Promenade (js/schiaweg.js): along the Schiaweg, the Bobbahnstrasse
// and the Horlaubenstrasse, from the Actaea and the Schiarain down to the new blocks on the Promenade, the Zürcherhof,
// the New Apostolic Church and the Hotel Cresta on the Talstrasse: forty-five houses by hand in one module, each its
// surveyed volumes, its roofs and its look. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register. The look after Mapillary's street views (CC BY-SA, 2013–2014: most of the new blocks on the
// Promenade are younger than them) and photographs on the web found by the houses' names and addresses; each house's
// note says which and what is guessed. Where nothing shows a house, the quarter's style: blocks of the 1950s–80s in white,
// cream, pale pink or yellow render with balcony bands, chalets with dark timber top storeys, the new houses of the 2000s
// in broken white with dark frames and glass balconies.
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
  blush: [0.6, 0.5, 0.45], paleGrey: [0.5, 0.5, 0.49], salmon: [0.58, 0.4, 0.32], dustyPink: [0.46, 0.33, 0.29],
  paleYellow: [0.6, 0.52, 0.27], blueGrey: [0.26, 0.31, 0.37]
};
// The shutters' kinds (the walls' material draws them beside every window): none, green, white, brown, red; 5: none and
// the frames anthracite (the houses of today)
export const SHUTTERS = { none: 0, green: 1, white: 2, brown: 3, red: 4, dark: 5 };

/**
 * Each house: `id` (OpenStreetMap; null for the two buildings it does not have), `name`, `exclude` (swissBUILDINGS3D's
 * batches' centres, r 3), `floor` (its storeys' grid: the ground floor's foot), `storey` (its storeys' height, the window
 * grid scaled to it), `base` (how far down its walls reach), `colour` (its render), `bands` ([yTop, colour]: a colour
 * under yTop), `shutters`, `bay` (its bays' spacing as a share of BAY), `plinth` (the grey render along its foot, m over
 * the ground), `timber` ({ from, colour }: boards over `from`), `parts` ({ ring, top } flat-roofed; { ring, roof: i }
 * under its pitched roof `roofs[i]`; `stack`: a stack of balconies on the storeys' feet up to `top`, no walls; `deck`: a
 * terrace at the ground, its slab only; `railing` round a flat roof), `roofs` ({ tris: [x, y, z] × 3 each, the survey's
 * own, skin: 'roof' (dark), 'brown' or 'tiles' }), `steps` (walls standing between roofs, as surveyed), `outline` (the
 * parts' union at the ground: the player's walls, js/landmarks.js), `cornice` (an eaves slab round flat roofs: { out,
 * thick, colour }), `balconies` ({ on: a stretch of a wall, s0, s1, floors, depth, rail }), `doors` ({ on, s, w, colour,
 * garage? }), `chimneys` ([x, z, y top]), `glazing` ({ on, s0, s1, y0, y1, shop? }: a pane before a wall's stretch, shop
 * windows or a glazed hall's, a part with `glass` its closed walls behind), `letters` ({ on, s, w, y0, y1, key }: a name
 * or an emblem from the atlas on a wall), `cross` ([x, z, y]: a cross standing on the roof's point), `also` (the
 * neighbours OpenStreetMap draws apart that a house's batch holds: their walls are the house's).
 */
const C = COLOURS;
export const HOUSES = [
  {
    // A single family's house of 1984 under a hipped roof of several faces (eaves 46.6, ridge 49.8; batch 6 of
    // 11/1749/1018) on the slope above the Bobbahnstrasse. Its two street views (2013) show it far off behind trees: white
    // render, a dark timber top storey, brown shutters, a timber balcony and a brown roof are guessed after its
    // neighbours.
    id: 'w118240543', name: 'the house at Bobbahnstrasse 19',
    exclude: [{ x: 144.9, z: -967.8, r: 3 }],
    floor: 37.93, storey: 2.77, base: 36.74, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 43.47, colour: C.logs },
    parts: [
      { ring: [[147.6, -977.04], [154.42, -975.85], [152.29, -965.58], [145.42, -958.67], [141.7, -963.06], [135.1, -969.44], [138.82, -973.18], [144.74, -974.17]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [147.6, 47.81, -977.04, 144.74, 47.81, -974.17, 154.42, 49.77, -975.85],
        [145.42, 48.07, -958.67, 152.29, 48.07, -965.58, 141.7, 49.77, -963.06],
        [152.29, 48.07, -965.58, 154.42, 49.77, -975.85, 141.7, 49.77, -963.06],
        [154.42, 49.77, -975.85, 144.74, 47.81, -974.17, 141.7, 49.77, -963.06],
        [144.74, 47.81, -974.17, 138.82, 46.59, -973.18, 141.7, 49.77, -963.06],
        [141.7, 49.77, -963.06, 138.82, 46.59, -973.18, 135.1, 46.59, -969.44]
      ]
    }],
    outline: [[147.6, -977.04], [154.42, -975.85], [152.29, -965.58], [145.42, -958.67], [141.7, -963.06], [135.1, -969.44], [138.82, -973.18], [144.74, -974.17]],
    balconies: [
      { on: [[135.1, -969.44], [141.7, -963.06]], s0: 0.5, s1: 8.5, floors: [43.47], depth: 1.3, rail: 'timber' },
      { on: [[135.1, -969.44], [141.7, -963.06]], s0: 6.25, s1: 8.5, floors: [46.24], depth: 1.3, rail: 'timber' },
      { on: [[141.7, -963.06], [145.42, -958.67]], s0: 0.5, s1: 5.25, floors: [40.7, 43.47], depth: 1.3, rail: 'timber' },
      { on: [[141.7, -963.06], [145.42, -958.67]], s0: 0.5, s1: 3.5, floors: [46.24], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[144.74, -974.17], [138.82, -973.18]], s: 3, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[149.33, -972.01, 50.67]]
  },
  {
    // The holiday flats Actaea (Bobbahnstrasse 17, four storeys) under a low saddle roof (51.0 to 54.3; batch 4 of
    // 11/1749/1018). A street view (2013, from the Bobbahnstrasse north of it, at the right edge) shows its north wall
    // with the name in thin dark letters by the door, and a holiday-flat photograph on the web its gable (sure: the name):
    // pale blush render, small white windows without shutters, broad dark eaves; balconies with rendered parapets on its
    // south side after the flats' own photographs, the rest guessed.
    id: 'w117012225', name: 'the house Actaea',
    exclude: [{ x: 169.2, z: -960.2, r: 3 }],
    floor: 36.4, storey: 2.87, base: 35.33, colour: C.blush, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[159.89, -966.4], [177.62, -967.41], [178.4, -953.85], [160.67, -952.84]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [165.86, 54.28, -967.24, 165.89, 54.28, -966.74, 168.84, 53.47, -967.41],
        [178.93, 50.95, -953.38, 178.1, 50.95, -967.94, 169.67, 53.47, -952.85],
        [178.1, 50.95, -967.94, 168.84, 53.47, -967.41, 169.67, 53.47, -952.85],
        [168.84, 53.47, -967.41, 165.89, 54.28, -966.74, 169.67, 53.47, -952.85],
        [165.89, 54.28, -966.74, 166.67, 54.28, -953.18, 169.67, 53.47, -952.85],
        [166.67, 54.28, -953.18, 166.7, 54.28, -952.68, 169.67, 53.47, -952.85],
        [168.87, 53.47, -966.92, 168.84, 53.47, -967.41, 165.89, 52.79, -966.74],
        [168.84, 53.47, -967.41, 159.37, 51.31, -966.87, 165.89, 52.79, -966.74],
        [169.64, 53.47, -953.35, 166.67, 52.79, -953.18, 169.67, 53.47, -952.85],
        [169.67, 53.47, -952.85, 166.67, 52.79, -953.18, 160.2, 51.31, -952.31],
        [166.67, 52.79, -953.18, 165.89, 52.79, -966.74, 160.2, 51.31, -952.31],
        [165.89, 52.79, -966.74, 159.37, 51.31, -966.87, 160.2, 51.31, -952.31]
      ]
    }],
    outline: [[159.89, -966.4], [177.62, -967.41], [178.4, -953.85], [160.67, -952.84]],
    balconies: [
      { on: [[160.67, -952.84], [178.4, -953.85]], s0: 0.5, s1: 17.25, floors: [39.27, 42.14, 45.01, 47.88], depth: 1.4, rail: 'render' },
      { on: [[160.67, -952.84], [178.4, -953.85]], s0: 6.25, s1: 9.75, floors: [50.75], depth: 1.4, rail: 'render' }
    ],
    doors: [
      { on: [[159.89, -966.4], [160.67, -952.84]], s: 6.79, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ],
    letters: [
      { on: [[177.62, -967.41], [159.89, -966.4]], s: 11.01, w: 2.4, y0: 38, y1: 38.45, key: 'actaea' }
    ]
  },
  {
    // The house Schiaboden (Bobbahnstrasse 12, two storeys over a garden storey) under a very low hipped roof (48.8 to
    // 52.3; batch 0 of 11/1749/1019). Three street views (2013, from the path south-east of it, sure by the bearing) show
    // a white house with broad flat eaves and dark balcony bands on its south and east sides; its north side is guessed.
    id: 'w117012280', name: 'the house Schiaboden',
    exclude: [{ x: 189.3, z: -1040.1, r: 3 }],
    floor: 37.56, storey: 2.83, base: 36.39, colour: C.white, shutters: SHUTTERS.dark, bay: 1.15, plinth: 0.35,
    parts: [
      { ring: [[197.38, -1033], [197.15, -1047.41], [181.14, -1047.16], [181.37, -1032.75]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [186.76, 52.32, -1032.83, 186.54, 52.32, -1047.24, 179.62, 49.23, -1048.63],
        [179.62, 49.23, -1048.63, 186.54, 52.32, -1047.24, 186.51, 52.32, -1048.74],
        [186.51, 52.32, -1048.74, 186.54, 52.32, -1047.24, 198.63, 48.81, -1048.93],
        [186.54, 52.32, -1047.24, 186.76, 52.32, -1032.83, 198.63, 48.81, -1048.93],
        [198.63, 48.81, -1048.93, 186.76, 52.32, -1032.83, 198.9, 48.81, -1031.52],
        [198.9, 48.81, -1031.52, 186.76, 52.32, -1032.83, 186.78, 52.32, -1031.33],
        [186.78, 52.32, -1031.33, 186.76, 52.32, -1032.83, 179.89, 49.23, -1031.22],
        [186.76, 52.32, -1032.83, 179.62, 49.23, -1048.63, 179.89, 49.23, -1031.22]
      ]
    }],
    outline: [[197.38, -1033], [197.15, -1047.41], [181.14, -1047.16], [181.37, -1032.75]],
    balconies: [
      { on: [[181.37, -1032.75], [197.38, -1033]], s0: 0.5, s1: 15.5, floors: [40.39, 43.22, 46.05], depth: 1.5, rail: 'dark' },
      { on: [[181.37, -1032.75], [197.38, -1033]], s0: 3.25, s1: 8.75, floors: [48.88], depth: 1.5, rail: 'dark' }
    ],
    doors: [
      { on: [[197.38, -1033], [197.15, -1047.41]], s: 7.21, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A block of flats of 1963 (three storeys, four down the slope) under a low saddle roof with broad eaves (49.7 to
    // 53.0; batch 8 of 11/1749/1018). A street view (2013, from the Bobbahnstrasse north-west of it, sure by the bearing)
    // shows its north-west gable: broken white render, small windows in white frames without shutters, the staircase as a
    // dark strip of glass down the middle; its other sides are guessed.
    id: 'w117012258', name: 'the house at Bobbahnstrasse 15',
    exclude: [{ x: 199.7, z: -959.2, r: 3 }],
    floor: 32.86, storey: 2.77, base: 31.81, colour: C.offWhite, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[190.38, -965.43], [208.11, -966.44], [208.88, -952.88], [191.15, -951.87]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [199.35, 52.24, -965.94, 199.32, 52.24, -966.44, 196.38, 51.57, -965.77],
        [199.32, 52.24, -966.44, 189.85, 50.09, -965.9, 196.38, 51.57, -965.77],
        [189.85, 50.09, -965.9, 190.68, 50.09, -951.34, 196.38, 51.57, -965.77],
        [196.38, 51.57, -965.77, 190.68, 50.09, -951.34, 197.15, 51.56, -952.2],
        [190.68, 50.09, -951.34, 200.15, 52.24, -951.88, 197.15, 51.56, -952.2],
        [200.15, 52.24, -951.88, 200.12, 52.24, -952.37, 197.15, 51.56, -952.2],
        [196.35, 53.05, -966.27, 196.38, 53.05, -965.77, 199.32, 52.24, -966.44],
        [208.58, 49.72, -966.97, 199.32, 52.24, -966.44, 209.41, 49.72, -952.41],
        [209.41, 49.72, -952.41, 199.32, 52.24, -966.44, 200.15, 52.24, -951.88],
        [199.32, 52.24, -966.44, 196.38, 53.05, -965.77, 200.15, 52.24, -951.88],
        [196.38, 53.05, -965.77, 197.15, 53.05, -952.2, 200.15, 52.24, -951.88],
        [197.15, 53.05, -952.2, 197.18, 53.05, -951.71, 200.15, 52.24, -951.88]
      ]
    }],
    outline: [[190.38, -965.43], [208.11, -966.44], [208.88, -952.88], [191.15, -951.87]],
    doors: [
      { on: [[208.11, -966.44], [190.38, -965.43]], s: 8.88, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ],
    glazing: [
      { on: [[208.11, -966.44], [190.38, -965.43]], s0: 8.33, s1: 9.43, y0: 34.06, y1: 50.83 }
    ]
  },
  {
    // The house Stolzenegg (Horlaubenstrasse 19, 1971, three storeys over the slope) under three flat roofs (38.46, 41.80,
    // 44.72; batch 7 of 11/1749/1018). Seven street views (2013, from the Bobbahnstrasse west and east of it): white
    // render, dark brown timber balconies stacked at its east corner, a thin dark eaves (sure by the bearing); its south
    // side is guessed.
    id: 'w118240619', name: 'the house Stolzenegg',
    exclude: [{ x: 217, z: -1016.4, r: 3 }],
    floor: 32.94, storey: 2.87, base: 31.84, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[217.93, -1008.72], [227.32, -1007.36], [229.15, -1020.03], [224.08, -1020.77]], top: 38.46 },
      { ring: [[213.6, -1011.11], [217.96, -1008.77], [217.33, -1007.53], [212.88, -1009.8]], top: 41.8 },
      { ring: [[208.57, -1017.3], [211.07, -1022.2], [212.78, -1021.27], [214.84, -1025.57], [224.12, -1020.85], [217.96, -1008.77], [213.6, -1011.11], [212.65, -1009.39], [204.74, -1013.43], [207.1, -1018.05]], top: 44.72 }
    ],
    roofs: [],
    outline: [[207.1, -1018.05], [204.74, -1013.43], [212.65, -1009.39], [212.88, -1009.8], [217.33, -1007.53], [217.93, -1008.72], [227.32, -1007.36], [229.15, -1020.03], [224.08, -1020.77], [224.12, -1020.85], [214.84, -1025.57], [212.78, -1021.27], [211.07, -1022.2], [208.57, -1017.3]],
    cornice: { out: 0.35, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[217.93, -1008.72], [227.32, -1007.36]], s0: 0.5, s1: 8.75, floors: [35.81], depth: 1.4, rail: 'timber' },
      { on: [[227.32, -1007.36], [229.15, -1020.03]], s0: 0.5, s1: 12.25, floors: [35.81], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[217.93, -1008.72], [227.32, -1007.36]], s: 4.74, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The house Williamine (Richtstattweg 6, 1964, three storeys) under a saddle roof (38.3 to 40.9; batch 5 of
    // 11/1750/1018) with its flat-roofed wing on the north (33.25, 34.70; batch 12 of 11/1750/1017). No photograph: cream
    // render, brown shutters, a dark timber top storey, timber balconies and a brown roof are guessed.
    id: 'w117012287', name: 'the house Williamine',
    exclude: [{ x: 224.2, z: -915.6, r: 3 }, { x: 226.4, z: -922.1, r: 3 }],
    floor: 27.5, storey: 2.67, base: 26.43, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 35.51, colour: C.logs },
    parts: [
      { ring: [[215.55, -917.07], [218.13, -917.19], [218.24, -914.52], [226.6, -914.87], [226.76, -911.4], [215.83, -910.91]], top: 33.25 },
      { ring: [[218.02, -919.74], [219.11, -919.78], [219.36, -915.73], [232.78, -916.55], [232.84, -915.14], [218.24, -914.52]], top: 34.7 },
      { ring: [[234.14, -916.63], [233.42, -928.34], [228.6, -928.04], [228.64, -927.32], [218.69, -926.71], [219.36, -915.73]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [224.39, 40.91, -927.81, 224.44, 40.91, -927.06, 227.85, 40.01, -928.02],
        [224.44, 40.91, -927.06, 225.11, 40.91, -916.08, 227.85, 40.01, -928.02],
        [227.8, 40.01, -928.75, 227.85, 40.01, -928.02, 234.13, 38.34, -929.13],
        [234.13, 38.34, -929.13, 227.85, 40.01, -928.02, 234.93, 38.34, -915.93],
        [227.85, 40.01, -928.02, 225.11, 40.91, -916.08, 234.93, 38.34, -915.93],
        [234.93, 38.34, -915.93, 225.11, 40.91, -916.08, 225.16, 40.91, -915.34],
        [225.16, 40.91, -915.34, 225.11, 40.91, -916.08, 218.65, 38.81, -914.94],
        [218.65, 38.81, -914.94, 225.11, 40.91, -916.08, 217.89, 38.81, -927.42],
        [225.11, 40.91, -916.08, 224.44, 40.91, -927.06, 217.89, 38.81, -927.42],
        [224.44, 40.91, -927.06, 224.39, 40.91, -927.81, 217.89, 38.81, -927.42]
      ]
    }],
    outline: [[234.14, -916.63], [233.42, -928.34], [228.6, -928.04], [228.64, -927.32], [218.69, -926.71], [219.11, -919.78], [218.02, -919.74], [218.13, -917.19], [215.55, -917.07], [215.83, -910.91], [226.76, -911.4], [226.6, -914.87], [232.84, -915.14], [232.78, -916.55]],
    balconies: [
      { on: [[215.83, -910.91], [226.76, -911.4]], s0: 0.5, s1: 10.25, floors: [30.17], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[215.83, -910.91], [226.76, -911.4]], s: 5.47, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[223.76, -923.39, 41.81]]
  },
  {
    // A house of 1900 (four storeys) under a low roof of several faces and a lower wing (43.3 to 48.6; batch 11 of
    // 11/1750/1018). Three street views (2013, from the Bobbahnstrasse west of it, sure by the bearing) show its west end:
    // white render, windows without shutters, the top storey a dark band under the eaves; its south and east sides
    // guessed.
    id: 'w117012219', name: 'the house at Bobbahnstrasse 10',
    exclude: [{ x: 245.2, z: -977.6, r: 3 }],
    floor: 28.88, storey: 2.88, base: 27.69, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 40.4, colour: C.logs },
    parts: [
      { ring: [[230.39, -974.36], [234.59, -988.13], [259.93, -980.4], [258.25, -974.9], [257.21, -975.22], [254.58, -966.98]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [240.12, 46.25, -986.29, 236.21, 46.25, -973.49, 246.54, 48.61, -984.48],
        [236.21, 46.25, -973.49, 242.34, 48.61, -970.71, 246.54, 48.61, -984.48],
        [252.91, 46.23, -982.38, 246.54, 48.61, -984.48, 249.01, 46.23, -969.59],
        [246.54, 48.61, -984.48, 242.34, 48.61, -970.71, 249.01, 46.23, -969.59],
        [258.91, 43.28, -973.65, 258.83, 44.03, -980.58, 257.86, 43.67, -973.97],
        [258.83, 44.03, -980.58, 254.93, 44.03, -967.78, 257.86, 43.67, -973.97],
        [257.86, 43.67, -973.97, 254.93, 44.03, -967.78, 255.23, 43.71, -965.73],
        [254.93, 44.03, -967.78, 249.01, 46.23, -969.59, 255.23, 43.71, -965.73],
        [255.23, 43.71, -965.73, 249.01, 46.23, -969.59, 242.05, 48.61, -969.76],
        [249.01, 46.23, -969.59, 242.34, 48.61, -970.71, 242.05, 48.61, -969.76],
        [242.34, 48.61, -970.71, 236.21, 46.25, -973.49, 242.05, 48.61, -969.76],
        [242.05, 48.61, -969.76, 236.21, 46.25, -973.49, 229.14, 43.83, -973.69],
        [236.21, 46.25, -973.49, 230.46, 44.11, -975.25, 229.14, 43.83, -973.69],
        [229.14, 43.83, -973.69, 230.46, 44.11, -975.25, 233.93, 43.83, -989.37],
        [230.46, 44.11, -975.25, 234.36, 44.11, -988.04, 233.93, 43.83, -989.37],
        [234.36, 44.11, -988.04, 240.12, 46.25, -986.29, 233.93, 43.83, -989.37],
        [233.93, 43.83, -989.37, 240.12, 46.25, -986.29, 246.83, 48.61, -985.44],
        [240.12, 46.25, -986.29, 246.54, 48.61, -984.48, 246.83, 48.61, -985.44],
        [246.54, 48.61, -984.48, 252.91, 46.23, -982.38, 246.83, 48.61, -985.44],
        [246.83, 48.61, -985.44, 252.91, 46.23, -982.38, 261.17, 43.28, -981.06],
        [252.91, 46.23, -982.38, 258.83, 44.03, -980.58, 261.17, 43.28, -981.06],
        [258.83, 44.03, -980.58, 258.91, 43.28, -973.65, 261.17, 43.28, -981.06],
        [234.36, 45.48, -988.04, 230.46, 45.48, -975.25, 240.12, 46.25, -986.29],
        [230.46, 45.48, -975.25, 236.21, 46.25, -973.49, 240.12, 46.25, -986.29],
        [254.93, 45.48, -967.78, 258.83, 45.48, -980.58, 249.01, 46.23, -969.59],
        [258.83, 45.48, -980.58, 252.91, 46.23, -982.38, 249.01, 46.23, -969.59]
      ]
    }],
    steps: [
      [252.91, 46.23, -982.38, 258.83, 45.48, -980.58, 258.83, 44.03, -980.58],
      [258.83, 44.03, -980.58, 258.83, 45.48, -980.58, 254.93, 44.03, -967.78],
      [258.83, 45.48, -980.58, 254.93, 45.48, -967.78, 254.93, 44.03, -967.78],
      [254.93, 45.48, -967.78, 249.01, 46.23, -969.59, 254.93, 44.03, -967.78]
    ],
    outline: [[230.39, -974.36], [234.59, -988.13], [259.93, -980.4], [258.25, -974.9], [257.21, -975.22], [254.58, -966.98]],
    balconies: [
      { on: [[230.39, -974.36], [254.58, -966.98]], s0: 22.25, s1: 24.75, floors: [31.76], depth: 1.3, rail: 'timber' },
      { on: [[230.39, -974.36], [254.58, -966.98]], s0: 0.5, s1: 24.75, floors: [34.64, 37.52, 40.4], depth: 1.3, rail: 'timber' },
      { on: [[230.39, -974.36], [254.58, -966.98]], s0: 4.5, s1: 20.5, floors: [43.28], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[230.39, -974.36], [254.58, -966.98]], s: 12.65, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // A house of flats of 1900 (four storeys) under a saddle roof (41.0 to 45.8; batches 12 and 16 of 11/1750/1018). Its
    // three street views (2013) look past it from the Bobbahnstrasse: pale ochre render, green shutters, a dark timber top
    // storey and carved balconies after the old houses of the quarter are guessed.
    id: 'w117012311', name: 'the house at Bobbahnstrasse 11',
    exclude: [{ x: 252.5, z: -936.3, r: 3 }, { x: 259.6, z: -942.7, r: 3 }],
    floor: 28.23, storey: 3.22, base: 26.85, colour: C.ochre, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 37.89, colour: C.logs },
    parts: [
      { ring: [[269.64, -937.95], [269.19, -948.23], [249.58, -947.38], [250.03, -937.11]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [259.5, 45.77, -947.81, 252.59, 43.07, -937.21, 259.94, 45.77, -937.53],
        [252.59, 43.07, -937.21, 252.63, 43.07, -936.29, 259.94, 45.77, -937.53],
        [259.94, 45.77, -937.53, 252.63, 43.07, -936.29, 259.99, 45.77, -936.53],
        [259.99, 45.77, -936.53, 252.63, 43.07, -936.29, 252.64, 43.07, -936.22],
        [252.45, 43, -936.29, 250.07, 42.13, -936.19, 252.47, 43.01, -936.21],
        [252.47, 43.01, -936.21, 250.07, 42.13, -936.19, 249.07, 41.76, -936.06],
        [250.07, 42.13, -936.19, 250.03, 42.13, -937.11, 249.07, 41.76, -936.06],
        [249.07, 41.76, -936.06, 250.03, 42.13, -937.11, 248.54, 41.76, -948.34],
        [250.03, 42.13, -937.11, 252.59, 43.07, -937.21, 248.54, 41.76, -948.34],
        [252.59, 43.07, -937.21, 259.5, 45.77, -947.81, 248.54, 41.76, -948.34],
        [248.54, 41.76, -948.34, 259.5, 45.77, -947.81, 259.46, 45.77, -948.81],
        [259.46, 45.77, -948.81, 259.5, 45.77, -947.81, 270.15, 41.03, -949.27],
        [270.15, 41.03, -949.27, 259.5, 45.77, -947.81, 270.68, 41.03, -936.99],
        [259.5, 45.77, -947.81, 259.94, 45.77, -937.53, 270.68, 41.03, -936.99],
        [259.94, 45.77, -937.53, 259.99, 45.77, -936.53, 270.68, 41.03, -936.99]
      ]
    }],
    outline: [[269.64, -937.95], [269.19, -948.23], [249.58, -947.38], [250.03, -937.11]],
    balconies: [
      { on: [[250.03, -937.11], [269.64, -937.95]], s0: 0.5, s1: 19, floors: [31.45, 34.67, 37.89], depth: 1.2, rail: 'carved' },
      { on: [[250.03, -937.11], [269.64, -937.95]], s0: 4, s1: 14.75, floors: [41.11], depth: 1.2, rail: 'carved' }
    ],
    doors: [
      { on: [[269.19, -948.23], [249.58, -947.38]], s: 9.81, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[260.7, -940.87, 46.67]]
  },
  {
    // Two houses of flats of 2018 (Horlaubenstrasse 21, house B; two storeys over the slope, three below) under low saddle
    // roofs (38.0 to 42.5; batch 3 of 11/1750/1019). No photograph: grey render, larch on the top storey, dark frames,
    // glass balconies and roofs of grey slabs are guessed after the new houses of the quarter.
    id: 'w965239517', name: 'the new houses at Horlaubenstrasse 21',
    exclude: [{ x: 259.8, z: -1083.4, r: 3 }],
    floor: 29.55, storey: 3.13, base: 27.72, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 1, plinth: 0.8,
    timber: { from: 35.81, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[248.8, -1072.84], [258.97, -1067.51], [272.21, -1092.81], [262.04, -1098.14]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [258.97, 39.3, -1067.51, 272.21, 39.3, -1092.81, 253.68, 42.45, -1070.29],
        [272.21, 39.3, -1092.81, 266.92, 42.46, -1095.58, 253.68, 42.45, -1070.29],
        [266.92, 42.46, -1095.58, 262.04, 39.3, -1098.14, 253.68, 42.45, -1070.29],
        [253.68, 42.45, -1070.29, 262.04, 39.3, -1098.14, 248.8, 39.3, -1072.84],
        [272.21, 38.05, -1092.81, 258.97, 38.05, -1067.51, 259.22, 38.05, -1066.45],
        [258.97, 38.05, -1067.51, 248.8, 38.05, -1072.84, 259.22, 38.05, -1066.45],
        [259.22, 38.05, -1066.45, 248.8, 38.05, -1072.84, 247.77, 38.05, -1072.44],
        [248.8, 38.05, -1072.84, 262.04, 38.05, -1098.14, 247.77, 38.05, -1072.44],
        [247.77, 38.05, -1072.44, 262.04, 38.05, -1098.14, 261.93, 38.05, -1099.51],
        [261.93, 38.05, -1099.51, 262.04, 38.05, -1098.14, 273.38, 38.05, -1093.52],
        [262.04, 38.05, -1098.14, 272.21, 38.05, -1092.81, 273.38, 38.05, -1093.52],
        [272.21, 38.05, -1092.81, 259.22, 38.05, -1066.45, 273.38, 38.05, -1093.52]
      ]
    }],
    outline: [[248.8, -1072.84], [258.97, -1067.51], [272.21, -1092.81], [262.04, -1098.14]],
    balconies: [
      { on: [[248.8, -1072.84], [258.97, -1067.51]], s0: 7.25, s1: 10.75, floors: [32.68], depth: 1.8, rail: 'glass' },
      { on: [[248.8, -1072.84], [258.97, -1067.51]], s0: 2.25, s1: 10.75, floors: [35.81], depth: 1.8, rail: 'glass' },
      { on: [[248.8, -1072.84], [258.97, -1067.51]], s0: 3.75, s1: 7.25, floors: [38.94], depth: 1.8, rail: 'glass' },
      { on: [[258.97, -1067.51], [272.21, -1092.81]], s0: 0.5, s1: 28, floors: [32.68, 35.81], depth: 1.8, rail: 'glass' }
    ],
    doors: [
      { on: [[258.97, -1067.51], [272.21, -1092.81]], s: 14.28, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A block of flats without an address in the building register: flat roofs at 44.42 and 36.41 (batch 11 of
    // 11/1750/1019) and its low north end (37.44; batch 4, which OpenStreetMap does not draw). Two street views (2013,
    // from the Bobbahnstrasse west of it, far off): pale grey render, dark frames and balconies with terracotta-red
    // parapets on its west side (sure by the bearing); its east side is guessed.
    id: 'w118240412', name: 'the block at the Horlaubenstrasse\'s bend',
    exclude: [{ x: 270.2, z: -1039.4, r: 3 }, { x: 273.1, z: -1055.8, r: 3 }],
    floor: 27.3, storey: 2.8, base: 26.25, colour: C.paleGrey, shutters: SHUTTERS.dark, bay: 1.1, plinth: 0.35,
    parts: [
      { ring: [[266.12, -1028.34], [267.73, -1031.16], [269.03, -1030.42], [272.71, -1036.86], [271.3, -1037.66], [273.35, -1041.25], [277.6, -1038.79], [276.45, -1036.8], [285.23, -1031.7], [280.96, -1024.33], [276.91, -1026.68], [275.82, -1024.8], [271.31, -1027.41], [270.41, -1025.85]], top: 36.41 },
      { ring: [[269.03, -1030.42], [272.71, -1036.86], [271.3, -1037.66], [274.15, -1042.63], [275.55, -1041.83], [279.22, -1048.26], [277.56, -1049.21], [279.46, -1052.54], [278.23, -1053.24], [268.69, -1054.74], [263.47, -1045.61], [264.17, -1045.21], [255.54, -1030.11], [264.28, -1025.12], [267.73, -1031.16]], top: 44.42 },
      { ring: [[279.3, -1052.7], [279.5, -1053.1], [274.3, -1057.8], [270.6, -1059.7], [266.8, -1051.7], [266.9, -1051.6], [268.6, -1054.7], [278.23, -1053.24]], top: 37.44 }
    ],
    roofs: [],
    outline: [[273.36, -1041.25], [274.15, -1042.63], [275.55, -1041.83], [279.22, -1048.26], [277.56, -1049.21], [279.46, -1052.54], [278.23, -1053.24], [279.3, -1052.7], [279.5, -1053.1], [274.3, -1057.8], [270.6, -1059.7], [266.8, -1051.7], [266.9, -1051.6], [263.47, -1045.61], [264.17, -1045.21], [255.54, -1030.11], [264.28, -1025.12], [266.12, -1028.34], [270.41, -1025.85], [271.31, -1027.41], [275.82, -1024.8], [276.91, -1026.68], [280.96, -1024.33], [285.23, -1031.7], [276.45, -1036.8], [277.6, -1038.79]],
    cornice: { out: 0.3, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[271.31, -1027.41], [275.82, -1024.8]], s0: 0.5, s1: 4.5, floors: [30.1, 32.9], depth: 1.6, rail: 'red' },
      { on: [[276.91, -1026.68], [280.96, -1024.33]], s0: 0.5, s1: 4, floors: [30.1, 32.9], depth: 1.6, rail: 'red' },
      { on: [[266.12, -1028.34], [270.41, -1025.85]], s0: 0.5, s1: 4.25, floors: [30.1, 32.9], depth: 1.6, rail: 'red' },
      { on: [[268.69, -1054.74], [263.47, -1045.61]], s0: 0.5, s1: 10, floors: [32.9, 35.7, 38.5, 41.3], depth: 1.6, rail: 'red' },
      { on: [[264.17, -1045.21], [255.54, -1030.11]], s0: 0.5, s1: 16.75, floors: [32.9, 35.7, 38.5, 41.3], depth: 1.6, rail: 'red' },
      { on: [[255.54, -1030.11], [264.28, -1025.12]], s0: 3.75, s1: 9.5, floors: [32.9], depth: 1.6, rail: 'red' },
      { on: [[255.54, -1030.11], [264.28, -1025.12]], s0: 0.5, s1: 9.5, floors: [35.7, 38.5, 41.3], depth: 1.6, rail: 'red' },
      { on: [[270.6, -1059.7], [266.8, -1051.7]], s0: 0.5, s1: 8.25, floors: [32.9], depth: 1.6, rail: 'red' }
    ],
    doors: [
      { on: [[264.17, -1045.21], [255.54, -1030.11]], s: 8.7, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The house Schiarain at Bobbahnstrasse 8 (four storeys) under a broad low saddle roof (39.2 to 44.8; batch 1 of
    // 11/1750/1018). Its two street views (2013) show its west corner behind trees: cream render, brown shutters, timber
    // balconies and a brown roof are guessed after its namesake at Bobbahnstrasse 6.
    id: 'w117012211', name: 'the house Schiarain at Bobbahnstrasse 8',
    exclude: [{ x: 284.8, z: -968.3, r: 3 }],
    floor: 25, storey: 2.89, base: 23.93, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[294.72, -957.72], [299.02, -971.15], [274.82, -978.9], [270.51, -965.48]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [287.09, 44.76, -974.97, 282.78, 44.76, -961.54, 295.69, 39.46, -955.83],
        [295.69, 39.46, -955.83, 282.78, 44.76, -961.54, 282.33, 44.76, -960.12],
        [282.33, 44.76, -960.12, 282.78, 44.76, -961.54, 268.63, 39.24, -964.5],
        [268.63, 39.24, -964.5, 282.78, 44.76, -961.54, 273.85, 39.24, -980.79],
        [282.78, 44.76, -961.54, 287.09, 44.76, -974.97, 273.85, 39.24, -980.79],
        [273.85, 39.24, -980.79, 287.09, 44.76, -974.97, 287.54, 44.76, -976.4],
        [287.54, 44.76, -976.4, 287.09, 44.76, -974.97, 300.91, 39.46, -972.12],
        [287.09, 44.76, -974.97, 295.69, 39.46, -955.83, 300.91, 39.46, -972.12]
      ]
    }],
    outline: [[294.72, -957.72], [299.02, -971.15], [274.82, -978.9], [270.51, -965.48]],
    balconies: [
      { on: [[270.51, -965.48], [294.72, -957.72]], s0: 16, s1: 24.75, floors: [27.89], depth: 1.4, rail: 'timber' },
      { on: [[270.51, -965.48], [294.72, -957.72]], s0: 0.5, s1: 24.75, floors: [30.78, 33.67, 36.56], depth: 1.4, rail: 'timber' },
      { on: [[270.51, -965.48], [294.72, -957.72]], s0: 5.5, s1: 20.25, floors: [39.45], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[270.51, -965.48], [294.72, -957.72]], s: 12.71, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house of flats of 1952 (four storeys) under a saddle roof (36.4 to 40.6; batch 9 of 11/1750/1018). Three street
    // views (2013, from the Bobbahnstrasse north-west of it, sure by the bearing): grey-white render, dark brown shutters,
    // the top storey in dark boards under the eaves, a chimney; its south side is guessed.
    id: 'w117012198', name: 'the house at Bobbahnstrasse 7',
    exclude: [{ x: 293.8, z: -929, r: 3 }],
    floor: 23.35, storey: 2.65, base: 22.3, colour: C.lightGrey, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 33.95, colour: C.logs },
    parts: [
      { ring: [[303.52, -924.59], [302.97, -934.46], [283.95, -933.4], [284.5, -923.53]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [293.56, 40.62, -934.94, 293.62, 40.62, -933.94, 303.91, 36.43, -935.52],
        [303.91, 36.43, -935.52, 293.62, 40.62, -933.94, 304.58, 36.43, -923.65],
        [293.62, 40.62, -933.94, 294.17, 40.62, -924.07, 304.58, 36.43, -923.65],
        [304.58, 36.43, -923.65, 294.17, 40.62, -924.07, 294.23, 40.62, -923.07],
        [294.23, 40.62, -923.07, 294.17, 40.62, -924.07, 283.56, 36.43, -922.48],
        [283.56, 36.43, -922.48, 294.17, 40.62, -924.07, 282.89, 36.43, -934.34],
        [294.17, 40.62, -924.07, 293.62, 40.62, -933.94, 282.89, 36.43, -934.34],
        [293.62, 40.62, -933.94, 293.56, 40.62, -934.94, 282.89, 36.43, -934.34]
      ]
    }],
    outline: [[303.52, -924.59], [302.97, -934.46], [283.95, -933.4], [284.5, -923.53]],
    doors: [
      { on: [[302.97, -934.46], [283.95, -933.4]], s: 9.52, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[292.9, -930.73, 41.52]]
  },
  {
    // A house of 1896 on the steep slope above the Horlaubenstrasse (a storey over the slope, more below) under a saddle
    // roof (43.4 to 46.7; batch 14 of 11/1750/1019). No photograph: beige render, green shutters, dark boards in its gable
    // and a brown roof are guessed.
    id: 'w118240466', name: 'the old house at Horlaubenstrasse 23',
    exclude: [{ x: 296.2, z: -1125.1, r: 3 }],
    floor: 32.51, storey: 2.79, base: 31.42, colour: C.beige, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 40.88, colour: C.logs },
    parts: [
      { ring: [[303.91, -1124.34], [293.63, -1132.35], [288.48, -1125.73], [298.75, -1117.72]], roof: 0 },
      { ring: [[290.34, -1129.6], [287.19, -1125.55], [293.14, -1120.91], [296.3, -1124.96]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [293.14, 43.43, -1120.91, 301.33, 46.74, -1121.03, 296.3, 46.74, -1124.96],
        [296.3, 46.74, -1124.96, 291.06, 46.74, -1129.04, 293.14, 45.24, -1120.91],
        [293.14, 45.24, -1120.91, 291.06, 46.74, -1129.04, 287.19, 45.24, -1125.55],
        [287.19, 45.24, -1125.55, 291.06, 46.74, -1129.04, 290.34, 46.74, -1129.6],
        [287.19, 43.43, -1125.55, 290.34, 46.74, -1129.6, 290.27, 46.74, -1129.66],
        [290.27, 46.74, -1129.66, 290.34, 46.74, -1129.6, 293.46, 44.14, -1133.75],
        [290.34, 46.74, -1129.6, 291.06, 46.74, -1129.04, 293.46, 44.14, -1133.75],
        [291.06, 46.74, -1129.04, 296.3, 46.74, -1124.96, 293.46, 44.14, -1133.75],
        [293.46, 44.14, -1133.75, 296.3, 46.74, -1124.96, 305.31, 44.14, -1124.51],
        [296.3, 46.74, -1124.96, 301.33, 46.74, -1121.03, 305.31, 44.14, -1124.51],
        [305.31, 44.14, -1124.51, 301.33, 46.74, -1121.03, 302.12, 46.74, -1120.42],
        [302.12, 46.74, -1120.42, 301.33, 46.74, -1121.03, 298.93, 43.39, -1116.32],
        [301.33, 46.74, -1121.03, 293.14, 43.43, -1120.91, 298.93, 43.39, -1116.32],
        [298.93, 43.39, -1116.32, 293.14, 43.43, -1120.91, 287.07, 43.39, -1125.56],
        [293.14, 43.43, -1120.91, 287.19, 43.43, -1125.55, 287.07, 43.39, -1125.56],
        [287.19, 43.43, -1125.55, 290.27, 46.74, -1129.66, 287.07, 43.39, -1125.56]
      ]
    }],
    outline: [[303.91, -1124.34], [293.63, -1132.35], [291.06, -1129.04], [290.34, -1129.6], [287.19, -1125.55], [293.14, -1120.91], [293.72, -1121.65], [298.75, -1117.72]],
    doors: [
      { on: [[298.75, -1117.72], [303.91, -1124.34]], s: 4.2, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[293.86, -1125.72, 47.64]]
  },
  {
    // A block of flats of 2013 (five storeys) under flat roofs (44.91, its stair tower 47.24; batch 1 of 11/1750/1019). No
    // photograph: broken white render, larch on the top storey, dark frames and glass balconies are guessed after the
    // Muchetta next door.
    id: 'w118240588', name: 'the new block at Horlaubenstrasse 13a',
    exclude: [{ x: 298.4, z: -1050.9, r: 3 }],
    floor: 25.65, storey: 2.71, base: 24.6, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1.15, plinth: 0.35,
    timber: { from: 41.91, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[295.15, -1054.49], [298.57, -1053.32], [296.68, -1047.79], [293.26, -1048.96]], top: 47.24 },
      { ring: [[295.15, -1054.49], [298.57, -1053.32], [296.68, -1047.79], [293.26, -1048.95]], top: 44.91 },
      { ring: [[298.13, -1058.76], [299.37, -1062.65], [310.26, -1061.17], [304.71, -1043.49], [303.3, -1044.07], [302.06, -1040.18], [297.91, -1041.26], [297.14, -1039.06], [286.45, -1042], [288.51, -1061.83]], top: 44.91 }
    ],
    roofs: [],
    outline: [[288.51, -1061.83], [286.45, -1042], [297.14, -1039.06], [297.91, -1041.26], [302.06, -1040.18], [303.3, -1044.07], [304.71, -1043.49], [310.26, -1061.17], [299.37, -1062.65], [298.13, -1058.76]],
    cornice: { out: 0.3, thick: 0.35, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[286.45, -1042], [297.14, -1039.06]], s0: 0.5, s1: 10.5, floors: [28.36, 31.07, 33.78, 36.49, 39.2, 41.91], depth: 1.8, rail: 'glass' },
      { on: [[297.91, -1041.26], [302.06, -1040.18]], s0: 0.5, s1: 3.75, floors: [28.36, 31.07, 33.78, 36.49, 39.2, 41.91], depth: 1.8, rail: 'glass' },
      { on: [[302.06, -1040.18], [303.3, -1044.07]], s0: 0.5, s1: 3.5, floors: [28.36, 31.07, 33.78, 36.49, 39.2, 41.91], depth: 1.8, rail: 'glass' },
      { on: [[304.71, -1043.49], [310.26, -1061.17]], s0: 0.5, s1: 18, floors: [28.36, 31.07, 33.78, 36.49, 39.2, 41.91], depth: 1.8, rail: 'glass' }
    ],
    doors: [
      { on: [[302.06, -1040.18], [303.3, -1044.07]], s: 2.04, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A house of two storeys under a saddle roof (33.7 to 39.2; batch 10 of 11/1750/1018). Three street views (2013, from
    // the path south-east of it) show its corner over a retaining wall: white render and dark timber balconies; brown
    // shutters, the boards in the gable and its other sides are guessed.
    id: 'w118240593', name: 'the house at Horlaubenstrasse 11',
    exclude: [{ x: 309.8, z: -1021.3, r: 3 }],
    floor: 25.78, storey: 2.83, base: 24.72, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 31.44, colour: C.logs },
    parts: [
      { ring: [[313.76, -1014.28], [316.99, -1024.22], [304.44, -1028.3], [302.5, -1022.32], [304.4, -1021.7], [303.11, -1017.74]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [311.89, 39.19, -1027.46, 311.43, 39.19, -1026.03, 318.88, 34.78, -1025.19],
        [318.88, 34.78, -1025.19, 311.43, 39.19, -1026.03, 314.73, 34.78, -1012.39],
        [311.43, 39.19, -1026.03, 308.2, 39.19, -1016.09, 314.73, 34.78, -1012.39],
        [314.73, 34.78, -1012.39, 308.2, 39.19, -1016.09, 307.74, 39.19, -1014.66],
        [307.74, 39.19, -1014.66, 308.2, 39.19, -1016.09, 301.22, 34.93, -1016.78],
        [301.22, 34.93, -1016.78, 308.2, 39.19, -1016.09, 302.51, 34.93, -1020.74],
        [308.2, 39.19, -1016.09, 311.43, 39.19, -1026.03, 302.51, 34.93, -1020.74],
        [300.61, 33.69, -1021.36, 302.51, 34.93, -1020.74, 303.48, 33.69, -1030.19],
        [302.51, 34.93, -1020.74, 311.43, 39.19, -1026.03, 303.48, 33.69, -1030.19],
        [311.43, 39.19, -1026.03, 311.89, 39.19, -1027.46, 303.48, 33.69, -1030.19]
      ]
    }],
    outline: [[313.76, -1014.28], [316.99, -1024.22], [304.44, -1028.3], [302.5, -1022.32], [304.4, -1021.7], [303.11, -1017.74]],
    balconies: [
      { on: [[313.76, -1014.28], [316.99, -1024.22]], s0: 0.5, s1: 9.75, floors: [28.61, 31.44], depth: 1.3, rail: 'timber' },
      { on: [[303.11, -1017.74], [313.76, -1014.28]], s0: 0.5, s1: 10.5, floors: [28.61, 31.44], depth: 1.3, rail: 'timber' },
      { on: [[303.11, -1017.74], [313.76, -1014.28]], s0: 1.5, s1: 9.25, floors: [34.27], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[304.4, -1021.7], [303.11, -1017.74]], s: 2.08, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[309.58, -1023.26, 40.09]]
  },
  {
    // A house of flats of 2007 (five storeys down the slope) under low saddle roofs (37.9 to 44.4; batches 15 and 12 of
    // 11/1750/1019). No photograph: broken white render, larch on the top storey, dark frames, glass balconies and roofs
    // of grey slabs are guessed after the new houses of the street.
    id: 'w118240517', name: 'the house A at Horlaubenstrasse 8',
    exclude: [{ x: 312.7, z: -1105.2, r: 3 }, { x: 319.7, z: -1110.4, r: 3 }],
    floor: 21.61, storey: 2.75, base: 20.2, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1.1, plinth: 0.35,
    timber: { from: 35.36, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[313.44, -1113.23], [304.55, -1105.63], [311.91, -1097.01], [320.81, -1104.61]], roof: 0 },
      { ring: [[319.75, -1103.7], [321.62, -1105.3], [322.13, -1104.69], [329.76, -1111.21], [322.42, -1119.81], [313.32, -1112.04]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [314.74, 39.38, -1113.25, 313.56, 39.38, -1114.64, 313.98, 40.09, -1112.61],
        [313.98, 40.09, -1112.61, 313.56, 39.38, -1114.64, 313.32, 40.7, -1112.04],
        [313.56, 39.38, -1114.64, 308.16, 44.42, -1110.03, 313.32, 40.7, -1112.04],
        [308.16, 44.42, -1110.03, 308.81, 44.42, -1109.27, 313.32, 40.7, -1112.04],
        [313.32, 40.7, -1112.04, 308.81, 44.42, -1109.27, 312.94, 44.17, -1104.98],
        [308.81, 44.42, -1109.27, 316.17, 44.42, -1100.65, 312.94, 44.17, -1104.98],
        [312.94, 44.17, -1104.98, 316.17, 44.42, -1100.65, 313.02, 44.17, -1104.89],
        [313.02, 44.17, -1104.89, 316.17, 44.42, -1100.65, 319.75, 41.08, -1103.7],
        [321.57, 39.38, -1105.26, 320.81, 40.09, -1104.61, 322.22, 39.38, -1104.5],
        [320.81, 40.09, -1104.61, 319.75, 41.08, -1103.7, 322.22, 39.38, -1104.5],
        [322.22, 39.38, -1104.5, 319.75, 41.08, -1103.7, 316.82, 44.42, -1099.89],
        [319.75, 41.08, -1103.7, 316.17, 44.42, -1100.65, 316.82, 44.42, -1099.89],
        [316.82, 44.42, -1099.89, 316.17, 44.42, -1100.65, 311.8, 39.38, -1095.6],
        [316.17, 44.42, -1100.65, 308.81, 44.42, -1109.27, 311.8, 39.38, -1095.6],
        [311.8, 39.38, -1095.6, 308.81, 44.42, -1109.27, 303.14, 39.38, -1105.75],
        [308.81, 44.42, -1109.27, 308.16, 44.42, -1110.03, 303.14, 39.38, -1105.75]
      ]
    }, {
      skin: 'slate',
      tris: [
        [325.78, 42.08, -1115.87, 312.97, 42.08, -1104.94, 319.75, 38.95, -1103.7],
        [319.75, 38.95, -1103.7, 312.97, 42.08, -1104.94, 313.02, 42.04, -1104.89],
        [312.94, 42.04, -1104.98, 312.97, 42.08, -1104.94, 313.32, 38.58, -1112.04],
        [312.97, 42.08, -1104.94, 325.78, 42.08, -1115.87, 313.32, 38.58, -1112.04],
        [313.32, 38.58, -1112.04, 325.78, 42.08, -1115.87, 313.38, 38.02, -1113.18],
        [308.33, 38.02, -1108.87, 313.38, 38.02, -1113.18, 308.2, 37.9, -1108.99],
        [308.2, 37.9, -1108.99, 313.38, 38.02, -1113.18, 322.53, 37.9, -1121.22],
        [313.38, 38.02, -1113.18, 325.78, 42.08, -1115.87, 322.53, 37.9, -1121.22],
        [322.53, 37.9, -1121.22, 325.78, 42.08, -1115.87, 326.54, 42.08, -1116.52],
        [326.54, 42.08, -1116.52, 325.78, 42.08, -1115.87, 331.17, 37.9, -1111.1],
        [322.02, 37.9, -1103.28, 331.17, 37.9, -1111.1, 321.5, 38.37, -1103.89],
        [331.17, 37.9, -1111.1, 325.78, 42.08, -1115.87, 321.5, 38.37, -1103.89],
        [325.78, 42.08, -1115.87, 319.75, 38.95, -1103.7, 321.5, 38.37, -1103.89],
        [321.5, 38.37, -1103.89, 319.75, 38.95, -1103.7, 316.38, 38.37, -1099.51],
        [319.75, 38.95, -1103.7, 315.8, 38.95, -1100.33, 316.38, 38.37, -1099.51],
        [315.8, 38.95, -1100.33, 315.68, 37.9, -1100.23, 316.38, 38.37, -1099.51],
        [316.38, 38.37, -1099.51, 315.68, 37.9, -1100.23, 316.33, 37.9, -1099.47]
      ]
    }],
    outline: [[321.62, -1105.3], [322.13, -1104.69], [329.76, -1111.21], [322.42, -1119.81], [313.98, -1112.6], [313.44, -1113.23], [304.55, -1105.63], [311.91, -1097.01]],
    balconies: [
      { on: [[304.55, -1105.63], [311.91, -1097.01]], s0: 7.25, s1: 10.75, floors: [29.86], depth: 1.8, rail: 'glass' },
      { on: [[304.55, -1105.63], [311.91, -1097.01]], s0: 2, s1: 10.75, floors: [32.61], depth: 1.8, rail: 'glass' },
      { on: [[304.55, -1105.63], [311.91, -1097.01]], s0: 0.5, s1: 10.75, floors: [35.36], depth: 1.8, rail: 'glass' },
      { on: [[311.91, -1097.01], [320.81, -1104.61]], s0: 0.5, s1: 11, floors: [27.11, 29.86, 32.61, 35.36], depth: 1.8, rail: 'glass' },
      { on: [[311.91, -1097.01], [320.81, -1104.61]], s0: 0.75, s1: 11, floors: [38.11], depth: 1.8, rail: 'glass' },
      { on: [[311.91, -1097.01], [320.81, -1104.61]], s0: 4.25, s1: 7, floors: [40.86], depth: 1.8, rail: 'glass' },
      { on: [[322.13, -1104.69], [329.76, -1111.21]], s0: 4.25, s1: 9.5, floors: [24.36], depth: 1.8, rail: 'glass' },
      { on: [[322.13, -1104.69], [329.76, -1111.21]], s0: 0.5, s1: 9.5, floors: [27.11, 29.86, 32.61, 35.36], depth: 1.8, rail: 'glass' }
    ],
    doors: [
      { on: [[313.44, -1113.23], [304.55, -1105.63]], s: 5.85, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // The house Schiarain (Bobbahnstrasse 6; the building register counts eleven storeys, the survey has six or seven down
    // the slope) under a broad saddle roof (35.4 to 41.0; batch 0 of 11/1750/1018). A holiday-flat photograph on the web
    // (fairly sure: the name, the slope and the broad roof match) shows it white with bands of balconies in light larch
    // boards on white slabs round its south-west corner; the street views (2013, from the Bobbahnstrasse west of it) show
    // it before its renovation, peach with dark balconies. Its north side is guessed.
    id: 'w117012293', name: 'the house Schiarain at Bobbahnstrasse 6',
    exclude: [{ x: 323.9, z: -950.3, r: 3 }],
    floor: 15.34, storey: 2.87, base: 12.44, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[309.75, -949.86], [312.87, -954.85], [311.57, -955.64], [316.1, -963.13], [338.09, -949.81], [330.51, -937.3]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [319.82, 40.95, -942.6, 330.85, 35.73, -935.92, 320.34, 40.95, -943.45],
        [320.34, 40.95, -943.45, 330.85, 35.73, -935.92, 327.92, 40.95, -955.97],
        [330.85, 35.73, -935.92, 339.46, 35.73, -950.15, 327.92, 40.95, -955.97],
        [339.46, 35.73, -950.15, 328.44, 40.95, -956.83, 327.92, 40.95, -955.97],
        [319.82, 40.95, -942.6, 320.34, 40.95, -943.46, 308.37, 35.94, -949.53],
        [308.37, 35.94, -949.53, 320.34, 40.95, -943.46, 311.48, 35.97, -954.52],
        [320.34, 40.95, -943.46, 327.92, 40.95, -955.97, 311.48, 35.97, -954.52],
        [310.19, 35.41, -955.3, 311.48, 35.97, -954.52, 315.76, 35.41, -964.5],
        [311.48, 35.97, -954.52, 327.92, 40.95, -955.97, 315.76, 35.41, -964.5],
        [327.92, 40.95, -955.97, 328.44, 40.95, -956.83, 315.76, 35.41, -964.5]
      ]
    }],
    outline: [[309.75, -949.86], [312.87, -954.85], [311.57, -955.64], [316.1, -963.13], [338.09, -949.81], [330.51, -937.3]],
    balconies: [
      { on: [[309.75, -949.86], [330.51, -937.3]], s0: 12.25, s1: 23.75, floors: [23.95], depth: 1.6, rail: 'timberLight' },
      { on: [[309.75, -949.86], [330.51, -937.3]], s0: 0.5, s1: 23.75, floors: [26.82, 29.69, 32.56], depth: 1.6, rail: 'timberLight' },
      { on: [[309.75, -949.86], [330.51, -937.3]], s0: 4.25, s1: 19.75, floors: [35.43], depth: 1.6, rail: 'timberLight' },
      { on: [[330.51, -937.3], [338.09, -949.81]], s0: 3, s1: 14, floors: [18.21], depth: 1.6, rail: 'timberLight' },
      { on: [[330.51, -937.3], [338.09, -949.81]], s0: 0.75, s1: 14, floors: [21.08], depth: 1.6, rail: 'timberLight' },
      { on: [[330.51, -937.3], [338.09, -949.81]], s0: 0.5, s1: 14, floors: [23.95, 26.82, 29.69, 32.56], depth: 1.6, rail: 'timberLight' }
    ],
    doors: [
      { on: [[309.75, -949.86], [330.51, -937.3]], s: 12.13, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The house Muchetta (Horlaubenstrasse 7, 2004, five storeys) under flat roofs at five heights (36.72 to 42.88; batch
    // 0 of 11/1750/1019). Two photographs on the web (sure: the name on the drive's wall): broken white render, tall
    // windows in dark frames, balconies of green glass stacked on its south side and a glazed stair; its north side is
    // guessed.
    id: 'w118240425', name: 'the house Muchetta',
    exclude: [{ x: 337.1, z: -1043.3, r: 3 }],
    floor: 21.22, storey: 2.72, base: 20.13, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1.1, plinth: 0.35,
    modern: true,
    parts: [
      { ring: [[340.22, -1031.88], [340.92, -1034.63], [346.07, -1033.32], [346.89, -1036.52], [349.02, -1035.98], [347.51, -1030.03]], top: 36.72 },
      { ring: [[351.61, -1048.43], [354.04, -1047.81], [355.46, -1053.38], [353.03, -1053.99]], top: 36.72 },
      { ring: [[335.8, -1042.28], [337.15, -1047.43], [342.63, -1046.03], [341.32, -1040.87]], top: 42.88 },
      { ring: [[319.73, -1040.03], [322.25, -1039.39], [321.3, -1035.66], [327.36, -1034.11], [326.79, -1031.86], [322.71, -1032.9], [323.12, -1034.51], [318.62, -1035.65]], top: 38.88 },
      { ring: [[329.39, -1036.22], [333.06, -1035.28], [332.22, -1031.98], [336.37, -1030.92], [337.54, -1035.5], [329.72, -1037.49]], top: 38.88 },
      { ring: [[338.17, -1035.34], [339.68, -1041.29], [341.32, -1040.87], [342.63, -1046.03], [337.15, -1047.43], [338.16, -1051.39], [339.32, -1051.1], [339.96, -1053.61], [340.55, -1053.46], [341.44, -1056.95], [353.03, -1053.99], [351.07, -1046.29], [349.48, -1046.7], [346.07, -1033.32]], top: 40.54 },
      { ring: [[325.34, -1051.52], [333.2, -1049.52], [332.51, -1046.78], [336.68, -1045.72], [335.8, -1042.28], [339.68, -1041.29], [338.17, -1035.34], [329.72, -1037.49], [328.77, -1033.76], [321.3, -1035.66]], top: 41.28 }
    ],
    roofs: [],
    outline: [[346.89, -1036.52], [349.48, -1046.7], [351.07, -1046.29], [351.61, -1048.43], [354.04, -1047.81], [355.46, -1053.38], [341.44, -1056.95], [340.55, -1053.46], [339.96, -1053.61], [339.32, -1051.1], [338.16, -1051.39], [337.15, -1047.43], [335.8, -1042.28], [336.68, -1045.72], [332.51, -1046.78], [333.2, -1049.52], [325.34, -1051.52], [322.25, -1039.39], [319.73, -1040.03], [318.62, -1035.65], [323.12, -1034.51], [322.71, -1032.9], [326.79, -1031.86], [327.36, -1034.11], [328.77, -1033.76], [329.4, -1036.22], [333.06, -1035.28], [332.22, -1031.98], [336.37, -1030.92], [337.54, -1035.5], [340.92, -1034.64], [340.22, -1031.88], [347.51, -1030.03], [349.02, -1035.98]],
    cornice: { out: 0.25, thick: 0.3, colour: [0.58, 0.58, 0.56] },
    balconies: [
      { on: [[347.51, -1030.03], [349.02, -1035.98]], s0: 0.5, s1: 5.5, floors: [23.94, 26.66, 29.38, 32.1], depth: 1.7, rail: 'greenGlass' },
      { on: [[340.22, -1031.88], [347.51, -1030.03]], s0: 2, s1: 7, floors: [23.94], depth: 1.7, rail: 'greenGlass' },
      { on: [[340.22, -1031.88], [347.51, -1030.03]], s0: 0.5, s1: 7, floors: [26.66, 29.38, 32.1], depth: 1.7, rail: 'greenGlass' },
      { on: [[354.04, -1047.81], [355.46, -1053.38]], s0: 0.5, s1: 5, floors: [23.94, 26.66, 29.38, 32.1], depth: 1.7, rail: 'greenGlass' },
      { on: [[318.62, -1035.65], [323.12, -1034.51]], s0: 0.5, s1: 4, floors: [26.66, 29.38, 32.1, 34.82], depth: 1.7, rail: 'greenGlass' },
      { on: [[322.71, -1032.9], [326.79, -1031.86]], s0: 0.5, s1: 3.5, floors: [26.66, 29.38, 32.1, 34.82], depth: 1.7, rail: 'greenGlass' },
      { on: [[332.22, -1031.98], [336.37, -1030.92]], s0: 0.5, s1: 3.75, floors: [26.66, 29.38, 32.1, 34.82], depth: 1.7, rail: 'greenGlass' },
      { on: [[336.37, -1030.92], [337.54, -1035.5]], s0: 0.5, s1: 4, floors: [26.66, 29.38, 32.1, 34.82], depth: 1.7, rail: 'greenGlass' },
      { on: [[346.07, -1033.32], [349.48, -1046.7]], s0: 3.5, s1: 13.25, floors: [23.94, 26.66, 29.38, 32.1, 34.82], depth: 1.7, rail: 'greenGlass' },
      { on: [[346.07, -1033.32], [349.48, -1046.7]], s0: 0.5, s1: 13.25, floors: [37.54], depth: 1.7, rail: 'greenGlass' }
    ],
    doors: [
      { on: [[338.16, -1051.39], [337.15, -1047.43]], s: 2.04, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A house of flats of 2007 (five storeys down the slope) under a low roof of several faces (38.0 to 42.9; batch 6 of
    // 11/1750/1019). No photograph: like its twin at Horlaubenstrasse 8, all guessed.
    id: 'w118240451', name: 'the house B at Horlaubenstrasse 8a',
    exclude: [{ x: 338.5, z: -1135.4, r: 3 }],
    floor: 21.88, storey: 2.73, base: 17.03, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1.1, plinth: 0.35,
    timber: { from: 35.53, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[349.75, -1141.34], [340.13, -1148.02], [327.17, -1129.38], [336.78, -1122.69]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [333.19, 38.05, -1139.35, 333.42, 38.6, -1138.37, 333.81, 38.05, -1138.93],
        [343.42, 38.05, -1132.24, 343.04, 38.6, -1131.69, 344.04, 38.05, -1131.81],
        [334.58, 38.6, -1140.03, 335.25, 42.9, -1130.72, 344.93, 42.9, -1144.69],
        [344.04, 38.05, -1131.81, 343.04, 38.6, -1131.69, 340.66, 42.9, -1126.96],
        [343.04, 38.6, -1131.69, 335.26, 42.9, -1130.72, 340.66, 42.9, -1126.96],
        [335.25, 42.9, -1130.71, 335.24, 42.9, -1130.71, 336.77, 38.61, -1122.7],
        [336.77, 38.61, -1122.7, 335.24, 42.9, -1130.71, 327.18, 38.61, -1129.37],
        [327.18, 38.61, -1129.37, 335.24, 42.9, -1130.71, 335.25, 42.9, -1130.72],
        [335.25, 42.9, -1130.71, 336.77, 38.61, -1122.7, 340.66, 42.9, -1126.96],
        [340.66, 42.9, -1126.96, 336.77, 38.61, -1122.7, 336.97, 38.05, -1121.65],
        [336.77, 38.61, -1122.7, 327.18, 38.61, -1129.37, 336.97, 38.05, -1121.65],
        [336.97, 38.05, -1121.65, 327.18, 38.61, -1129.37, 326.12, 38.05, -1129.19],
        [326.12, 38.05, -1129.19, 327.18, 38.61, -1129.37, 329.81, 42.9, -1134.5],
        [327.18, 38.61, -1129.37, 335.25, 42.9, -1130.72, 329.81, 42.9, -1134.5],
        [333.19, 38.05, -1139.35, 329.81, 42.9, -1134.5, 333.42, 38.6, -1138.37],
        [329.81, 42.9, -1134.5, 335.25, 42.9, -1130.72, 333.42, 38.6, -1138.37],
        [335.25, 42.9, -1130.72, 334.58, 38.6, -1140.03, 333.42, 38.6, -1138.37],
        [333.42, 38.6, -1138.37, 334.58, 38.6, -1140.03, 333.19, 38.05, -1139.35],
        [333.19, 38.05, -1139.35, 334.58, 38.6, -1140.03, 339.95, 38.05, -1149.07],
        [339.95, 38.05, -1149.07, 334.58, 38.6, -1140.03, 345.35, 42.9, -1145.31],
        [334.58, 38.6, -1140.03, 344.93, 42.9, -1144.69, 345.35, 42.9, -1145.31],
        [345.35, 42.9, -1145.31, 344.93, 42.9, -1144.69, 350.79, 38.05, -1141.52],
        [344.93, 42.9, -1144.69, 335.26, 42.9, -1130.72, 350.79, 38.05, -1141.52],
        [335.26, 42.9, -1130.72, 343.04, 38.6, -1131.69, 350.79, 38.05, -1141.52],
        [350.79, 38.05, -1141.52, 343.04, 38.6, -1131.69, 344.04, 38.05, -1131.81],
        [336.77, 38.61, -1122.7, 327.18, 38.61, -1129.37, 336.78, 38.6, -1122.69],
        [344.93, 42.9, -1144.69, 335.25, 42.9, -1130.72, 335.26, 42.9, -1130.72],
        [335.26, 42.9, -1130.72, 335.25, 42.9, -1130.72, 340.66, 42.9, -1126.96]
      ]
    }],
    steps: [
      [333.19, 38.05, -1139.35, 326.12, 38.05, -1129.19, 329.81, 42.9, -1134.5],
      [336.97, 38.05, -1121.65, 344.04, 38.05, -1131.81, 340.66, 42.9, -1126.96]
    ],
    outline: [[349.75, -1141.34], [340.13, -1148.02], [327.17, -1129.38], [336.78, -1122.69]],
    balconies: [
      { on: [[327.17, -1129.38], [336.78, -1122.69]], s0: 7.75, s1: 11, floors: [27.34], depth: 1.8, rail: 'glass' },
      { on: [[327.17, -1129.38], [336.78, -1122.69]], s0: 5.5, s1: 11, floors: [30.07], depth: 1.8, rail: 'glass' },
      { on: [[327.17, -1129.38], [336.78, -1122.69]], s0: 3.25, s1: 11, floors: [32.8], depth: 1.8, rail: 'glass' },
      { on: [[327.17, -1129.38], [336.78, -1122.69]], s0: 0.5, s1: 11, floors: [35.53], depth: 1.8, rail: 'glass' },
      { on: [[336.78, -1122.69], [349.75, -1141.34]], s0: 9.25, s1: 20, floors: [24.61], depth: 1.8, rail: 'glass' },
      { on: [[336.78, -1122.69], [349.75, -1141.34]], s0: 0.5, s1: 22, floors: [27.34, 30.07, 32.8, 35.53], depth: 1.8, rail: 'glass' },
      { on: [[336.78, -1122.69], [349.75, -1141.34]], s0: 3, s1: 8.25, floors: [38.26], depth: 1.8, rail: 'glass' }
    ],
    doors: [
      { on: [[340.13, -1148.02], [327.17, -1129.38]], s: 11.35, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // The house Valplana (Aelastrasse 9, four storeys) under a flat roof (34.69; batch 7 of 11/1750/1018). Three street
    // views (2013, from the Aelastrasse south-east of it, sure by the bearing): white render, bands of dark brown timber
    // balconies along its south-east side, a dark eaves; its north-west side is guessed.
    id: 'w118240414', name: 'the house Valplana',
    exclude: [{ x: 344.9, z: -995.6, r: 3 }],
    floor: 20.44, storey: 2.79, base: 19.39, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[330.52, -988.1], [331.36, -992.84], [332.21, -992.69], [333.21, -998.31], [339.26, -997.24], [340.2, -1002.54], [346.76, -1001.38], [347.29, -1004.37], [359.2, -1002.26], [356.68, -988.02], [353.67, -988.56], [353.55, -987.87], [348.96, -988.68], [348.75, -987.48], [345.95, -987.98], [345.72, -987.52], [340.98, -988.35], [340.74, -986.95], [338.81, -987.29], [338.7, -986.65]], top: 34.69 }
    ],
    roofs: [],
    outline: [[330.52, -988.1], [331.36, -992.84], [332.21, -992.69], [333.21, -998.31], [339.26, -997.24], [340.2, -1002.54], [346.76, -1001.38], [347.29, -1004.37], [359.2, -1002.26], [356.68, -988.02], [353.67, -988.56], [353.55, -987.87], [348.96, -988.68], [348.75, -987.48], [345.95, -987.98], [345.72, -987.52], [340.98, -988.35], [340.74, -986.95], [338.81, -987.29], [338.7, -986.65]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[340.98, -988.35], [345.72, -987.52]], s0: 0.5, s1: 4.25, floors: [23.23, 26.02, 28.81, 31.6], depth: 1.5, rail: 'timber' },
      { on: [[348.96, -988.68], [353.55, -987.87]], s0: 0.5, s1: 4, floors: [23.23, 26.02, 28.81, 31.6], depth: 1.5, rail: 'timber' },
      { on: [[356.68, -988.02], [359.2, -1002.26]], s0: 0.5, s1: 13.75, floors: [23.23, 26.02, 28.81, 31.6], depth: 1.5, rail: 'timber' },
      { on: [[330.52, -988.1], [338.7, -986.65]], s0: 0.5, s1: 7.75, floors: [23.23, 26.02, 28.81, 31.6], depth: 1.5, rail: 'timber' }
    ],
    doors: [
      { on: [[353.67, -988.56], [356.68, -988.02]], s: 1.53, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house of flats of 2005 (six storeys down the steep slope) under two low saddle roofs (44.3 to 49.8; batches 21 and
    // 9 of 11/1750/1020). No photograph: broken white render, larch on the top storey, dark frames, glass balconies and
    // roofs of grey slabs are guessed.
    id: 'w118240644', name: 'the house at Horlaubenstrasse 16',
    exclude: [{ x: 344.4, z: -1187.2, r: 3 }, { x: 349.5, z: -1196.2, r: 3 }],
    floor: 26.49, storey: 2.7, base: 25.4, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1.1, plinth: 0.35,
    timber: { from: 42.69, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[341.12, -1193.28], [336.51, -1181.36], [348.06, -1176.9], [352.68, -1188.86]], roof: 0 },
      { ring: [[354.37, -1188.17], [358.47, -1198.81], [344.55, -1204.18], [340.44, -1193.55]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [342.43, 44.49, -1198.7, 342.17, 44.32, -1198.8, 340.44, 44.49, -1193.55],
        [342.17, 44.32, -1198.8, 335.22, 44.32, -1180.79, 340.44, 44.49, -1193.55],
        [340.44, 44.49, -1193.55, 335.22, 44.32, -1180.79, 341.12, 44.95, -1193.28],
        [341.12, 44.95, -1193.28, 335.22, 44.32, -1180.79, 341.16, 44.97, -1193.27],
        [335.22, 44.32, -1180.79, 342.53, 48.98, -1179.04, 341.16, 44.97, -1193.27],
        [342.53, 48.98, -1179.04, 348.76, 48.98, -1195.18, 341.16, 44.97, -1193.27],
        [341.16, 44.97, -1193.27, 348.76, 48.98, -1195.18, 347.19, 47.92, -1195.79],
        [347.19, 47.92, -1195.79, 348.76, 48.98, -1195.18, 348.52, 48.57, -1196.35],
        [348.52, 48.57, -1196.35, 348.76, 48.98, -1195.18, 349.12, 48.98, -1196.12],
        [349.12, 48.98, -1196.12, 348.76, 48.98, -1195.18, 349.69, 48.57, -1195.9],
        [349.69, 48.57, -1195.9, 348.76, 48.98, -1195.18, 350.23, 47.92, -1194.62],
        [350.23, 47.92, -1194.62, 348.76, 48.98, -1195.18, 352.68, 44.99, -1188.86],
        [348.76, 48.98, -1195.18, 342.53, 48.98, -1179.04, 352.68, 44.99, -1188.86],
        [352.68, 44.99, -1188.86, 342.53, 48.98, -1179.04, 352.69, 44.97, -1188.82],
        [353.6, 44.32, -1188.47, 352.69, 44.97, -1188.82, 348.63, 44.32, -1175.61],
        [352.69, 44.97, -1188.82, 342.53, 48.98, -1179.04, 348.63, 44.32, -1175.61],
        [348.63, 44.32, -1175.61, 342.53, 48.98, -1179.04, 342.17, 48.98, -1178.1],
        [342.53, 48.98, -1179.04, 335.22, 44.32, -1180.79, 342.17, 48.98, -1178.1]
      ]
    }, {
      skin: 'slate',
      tris: [
        [342.43, 49.37, -1198.71, 348.57, 49.37, -1196.34, 347.05, 47.48, -1200.21],
        [347.99, 47.48, -1202.66, 347.05, 47.48, -1200.21, 351.18, 49.78, -1201.43],
        [347.05, 47.48, -1200.21, 348.57, 49.37, -1196.34, 351.18, 49.78, -1201.43],
        [348.57, 49.37, -1196.34, 349.12, 49.78, -1196.11, 351.18, 49.78, -1201.43],
        [349.12, 49.78, -1196.11, 349.65, 49.37, -1195.92, 351.18, 49.78, -1201.43],
        [354.18, 47.48, -1200.28, 351.18, 49.78, -1201.43, 353.23, 47.48, -1197.82],
        [351.18, 49.78, -1201.43, 349.65, 49.37, -1195.92, 353.23, 47.48, -1197.82],
        [349.65, 49.37, -1195.92, 356.36, 49.37, -1193.33, 353.23, 47.48, -1197.82],
        [354.18, 45.85, -1200.28, 353.23, 47.48, -1197.82, 359.76, 45.12, -1199.38],
        [353.23, 47.48, -1197.82, 356.36, 49.37, -1193.33, 359.76, 45.12, -1199.38],
        [359.76, 45.12, -1199.38, 356.36, 49.37, -1193.33, 357.29, 49.37, -1192.97],
        [352.31, 45.12, -1187.89, 354.94, 45.12, -1186.88, 352.67, 45.77, -1188.83],
        [352.67, 45.77, -1188.83, 354.94, 45.12, -1186.88, 352.68, 45.79, -1188.86],
        [354.94, 45.12, -1186.88, 357.29, 49.37, -1192.97, 352.68, 45.79, -1188.86],
        [357.29, 49.37, -1192.97, 356.36, 49.37, -1193.33, 352.68, 45.79, -1188.86],
        [352.68, 45.79, -1188.86, 356.36, 49.37, -1193.33, 350.23, 48.72, -1194.62],
        [356.36, 49.37, -1193.33, 349.65, 49.37, -1195.91, 350.23, 48.72, -1194.62],
        [349.65, 49.37, -1195.91, 348.56, 49.37, -1196.33, 350.23, 48.72, -1194.62],
        [350.23, 48.72, -1194.62, 348.56, 49.37, -1196.33, 347.19, 48.72, -1195.79],
        [348.56, 49.37, -1196.33, 342.43, 49.37, -1198.71, 347.19, 48.72, -1195.79],
        [347.19, 48.72, -1195.79, 342.43, 49.37, -1198.71, 341.16, 45.77, -1193.27],
        [340.76, 45.12, -1192.35, 341.1, 45.75, -1193.25, 339.15, 45.12, -1192.97],
        [341.1, 45.75, -1193.25, 341.16, 45.77, -1193.27, 339.15, 45.12, -1192.97],
        [339.15, 45.12, -1192.97, 341.16, 45.77, -1193.27, 341.5, 49.37, -1199.07],
        [341.16, 45.77, -1193.27, 342.43, 49.37, -1198.71, 341.5, 49.37, -1199.07],
        [341.5, 49.37, -1199.07, 342.43, 49.37, -1198.71, 343.98, 45.12, -1205.47],
        [342.43, 49.37, -1198.71, 347.05, 47.48, -1200.21, 343.98, 45.12, -1205.47],
        [347.05, 47.48, -1200.21, 347.99, 45.85, -1202.66, 343.98, 45.12, -1205.47],
        [347.99, 45.85, -1202.66, 354.18, 45.85, -1200.28, 343.98, 45.12, -1205.47],
        [354.18, 45.85, -1200.28, 359.76, 45.12, -1199.38, 343.98, 45.12, -1205.47],
        [356.36, 49.37, -1193.33, 349.65, 49.37, -1195.92, 349.65, 49.37, -1195.91],
        [348.56, 49.37, -1196.33, 348.57, 49.37, -1196.34, 342.43, 49.37, -1198.71]
      ]
    }],
    steps: [
      [348.76, 48.98, -1195.18, 350.23, 47.92, -1194.62, 347.19, 47.92, -1195.79],
      [348.56, 49.37, -1196.33, 349.65, 49.37, -1195.91, 349.12, 49.78, -1196.12]
    ],
    outline: [[354.37, -1188.17], [358.47, -1198.81], [344.55, -1204.18], [340.44, -1193.55], [341.12, -1193.29], [336.51, -1181.36], [348.06, -1176.9], [352.67, -1188.83]],
    balconies: [
      { on: [[336.51, -1181.36], [348.06, -1176.9]], s0: 9.75, s1: 11.75, floors: [31.89], depth: 1.8, rail: 'glass' },
      { on: [[336.51, -1181.36], [348.06, -1176.9]], s0: 7, s1: 11.75, floors: [34.59], depth: 1.8, rail: 'glass' },
      { on: [[336.51, -1181.36], [348.06, -1176.9]], s0: 3.75, s1: 11.75, floors: [37.29], depth: 1.8, rail: 'glass' },
      { on: [[336.51, -1181.36], [348.06, -1176.9]], s0: 0.5, s1: 11.75, floors: [39.99, 42.69], depth: 1.8, rail: 'glass' },
      { on: [[336.51, -1181.36], [348.06, -1176.9]], s0: 4.75, s1: 8, floors: [45.39], depth: 1.8, rail: 'glass' },
      { on: [[348.06, -1176.9], [352.68, -1188.86]], s0: 0.5, s1: 12.25, floors: [29.19, 31.89, 34.59, 37.29, 39.99], depth: 1.8, rail: 'glass' },
      { on: [[354.37, -1188.17], [358.47, -1198.81]], s0: 0.5, s1: 10.5, floors: [29.19], depth: 1.8, rail: 'glass' },
      { on: [[354.37, -1188.17], [358.47, -1198.81]], s0: 0.5, s1: 10.75, floors: [31.89, 34.59, 37.29, 39.99, 42.69], depth: 1.8, rail: 'glass' },
      { on: [[354.37, -1188.17], [358.47, -1198.81]], s0: 3.25, s1: 7.75, floors: [45.39], depth: 1.8, rail: 'glass' }
    ],
    doors: [
      { on: [[344.55, -1204.18], [340.44, -1193.55]], s: 5.7, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A block of flats with shops of 2022 (Promenade 119f, six storeys over the Schiaweg) under a flat roof (34.0; batch
    // 14 of 11/1750/1018). The street views are older than it; the project's renderings on the web (fairly sure: they name
    // the Promenade and show the row of tall slim blocks): white render, small windows in dark frames, a broad dark eaves,
    // timber balconies on its side, shop windows on its low side to the Schiaweg.
    id: 'w1179831836', name: 'the new block at Promenade 119f',
    exclude: [{ x: 350.5, z: -927.6, r: 3 }],
    floor: 11.22, storey: 2.81, base: 9.88, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    modern: true,
    parts: [
      { ring: [[339.34, -927.1], [347.08, -938.16], [361.59, -928], [353.86, -916.94]], top: 34 }
    ],
    roofs: [],
    outline: [[339.34, -927.1], [347.08, -938.16], [361.59, -928], [353.86, -916.94]],
    cornice: { out: 0.6, thick: 0.45, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[353.86, -916.94], [361.59, -928]], s0: 6.5, s1: 12.75, floors: [14.03], depth: 1.6, rail: 'timberLight' },
      { on: [[353.86, -916.94], [361.59, -928]], s0: 5.25, s1: 12.75, floors: [16.84], depth: 1.6, rail: 'timberLight' },
      { on: [[353.86, -916.94], [361.59, -928]], s0: 4, s1: 12.75, floors: [19.65], depth: 1.6, rail: 'timberLight' },
      { on: [[353.86, -916.94], [361.59, -928]], s0: 0.5, s1: 12.75, floors: [22.46, 25.27, 28.08, 30.89], depth: 1.6, rail: 'timberLight' }
    ],
    doors: [
      { on: [[339.34, -927.1], [353.86, -916.94]], s: 8.86, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ],
    glazing: [
      { on: [[361.59, -928], [347.08, -938.16]], s0: 0.6, s1: 12.1, y0: 11.59, y1: 13.68, shop: true }
    ]
  },
  {
    // A house of flats (four storeys) under flat roofs at three heights (22.6 to 34.1; batch 2 of 11/1750/1019). No
    // photograph: pale ochre render, brown shutters, balconies with light bars and a dark eaves are guessed.
    id: 'w118240675', name: 'the house at Horlaubenstrasse 6',
    exclude: [{ x: 353.7, z: -1095.8, r: 3 }],
    floor: 17.29, storey: 2.75, base: 15.8, colour: C.ochre, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[354.33, -1107.35], [360.86, -1105.66], [360.15, -1102.92]], top: 22.64 },
      { ring: [[354.33, -1107.35], [360.15, -1102.92], [353.61, -1104.59]], top: 22.74 },
      { ring: [[350.26, -1096.98], [350.92, -1099.92], [356.06, -1098.63], [355.45, -1095.77], [358.16, -1095.04], [355.97, -1087.21], [352.44, -1087.33], [352, -1084.2], [344.4, -1084.28]], top: 34.12 },
      { ring: [[344.4, -1084.28], [352.44, -1087.33], [344.64, -1095.5]], top: 34.14 },
      { ring: [[355.45, -1095.78], [358.16, -1095.05], [358.93, -1086.71], [363.02, -1102.18], [353.02, -1104.75], [351.82, -1099.69], [356.06, -1098.63]], top: 31.45 },
      { ring: [[358.16, -1095.05], [358.93, -1086.71], [356.01, -1087.37]], top: 31.37 }
    ],
    roofs: [],
    outline: [[344.4, -1084.28], [352, -1084.2], [352.44, -1087.33], [355.97, -1087.21], [356.01, -1087.37], [358.93, -1086.71], [363.02, -1102.18], [360.15, -1102.92], [360.86, -1105.66], [354.33, -1107.35], [353.61, -1104.6], [353.02, -1104.75], [351.82, -1099.69], [350.92, -1099.92], [350.26, -1096.98], [347.97, -1092.01], [344.64, -1095.5]],
    cornice: { out: 0.4, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[344.4, -1084.28], [352, -1084.2]], s0: 3, s1: 7, floors: [22.79], depth: 1.4, rail: 'metal' },
      { on: [[344.4, -1084.28], [352, -1084.2]], s0: 0.5, s1: 7, floors: [25.54, 28.29, 31.04], depth: 1.4, rail: 'metal' },
      { on: [[358.93, -1086.71], [363.02, -1102.18]], s0: 2.5, s1: 15.5, floors: [20.04], depth: 1.4, rail: 'metal' },
      { on: [[358.93, -1086.71], [363.02, -1102.18]], s0: 0.5, s1: 15.5, floors: [22.79, 25.54, 28.29], depth: 1.4, rail: 'metal' }
    ],
    doors: [
      { on: [[353.02, -1104.75], [351.82, -1099.69]], s: 2.6, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The lowest of the new blocks between the Promenade and the Bobbahnstrasse (four storeys on the Promenade side, one
    // on the upper side), under a flat roof (23.24; batch 8 of 11/1750/1018). After the row's renderings on the web, one
    // of whose blocks is painted blue-grey: blue-grey render, white frames, a dark eaves and a shop window are guessed.
    id: 'w1179831835', name: 'the new block between the Promenade and the Bobbahnstrasse',
    exclude: [{ x: 361.2, z: -950.8, r: 3 }],
    floor: 11.35, storey: 2.9, base: 10.02, colour: C.blueGrey, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    modern: true,
    parts: [
      { ring: [[348.32, -958.9], [370.12, -938.63], [374.1, -942.88], [352.71, -962.97]], top: 23.24 }
    ],
    roofs: [],
    outline: [[348.32, -958.9], [370.12, -938.63], [374.1, -942.88], [352.71, -962.97]],
    cornice: { out: 0.5, thick: 0.4, colour: [0.11, 0.06, 0.032] },
    doors: [
      { on: [[374.1, -942.88], [352.71, -962.97]], s: 14.67, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ],
    glazing: [
      { on: [[348.32, -958.9], [370.12, -938.63]], s0: 19.1, s1: 29.1, y0: 11.47, y1: 13.9, shop: true }
    ]
  },
  {
    // A house of flats (three storeys) under flat roofs at three heights (24.19 to 30.29; batch 5 of 11/1750/1019, which
    // also holds the two small buildings beside it that OpenStreetMap draws apart). No photograph: pale pink render, green
    // shutters, timber balconies and a dark eaves are guessed.
    id: 'w118240582', name: 'the house at Horlaubenstrasse 5',
    exclude: [{ x: 361.2, z: -1062.8, r: 3 }],
    floor: 18.9, storey: 2.77, base: 17.85, colour: C.palePink, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1527728686', 'w1527728687'],
    parts: [
      { ring: [[355.16, -1067.84], [355.34, -1068.82], [349.88, -1069.82], [348.86, -1064.25], [354.32, -1063.24], [354.66, -1065.11], [353.75, -1065.27], [354.25, -1068]], top: 27.16 },
      { ring: [[367.09, -1057.92], [372.22, -1056.98], [373.5, -1063.97], [368.47, -1064.9], [368.28, -1063.91], [369.27, -1063.73], [368.35, -1058.71], [367.37, -1058.89], [367.2, -1058]], top: 24.19 },
      { ring: [[368.11, -1057.43], [369.93, -1067.35], [354.65, -1070.16], [353.57, -1064.29], [354.68, -1064.09], [353.46, -1057.46], [365.2, -1055.31]], top: 30.29 }
    ],
    roofs: [],
    outline: [[368.11, -1057.43], [368.16, -1057.72], [372.22, -1056.98], [373.5, -1063.97], [369.45, -1064.72], [369.93, -1067.35], [354.65, -1070.16], [354.43, -1068.99], [349.88, -1069.82], [348.86, -1064.25], [354.32, -1063.24], [354.48, -1064.13], [354.68, -1064.09], [353.46, -1057.46], [365.2, -1055.31]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[348.86, -1064.25], [354.32, -1063.24]], s0: 0.5, s1: 5, floors: [24.44], depth: 1.3, rail: 'timber' },
      { on: [[367.09, -1057.92], [372.22, -1056.98]], s0: 1, s1: 4.5, floors: [21.67], depth: 1.3, rail: 'timber' },
      { on: [[372.22, -1056.98], [373.5, -1063.97]], s0: 0.5, s1: 6.5, floors: [21.67], depth: 1.3, rail: 'timber' },
      { on: [[353.46, -1057.46], [365.2, -1055.31]], s0: 4.5, s1: 11.25, floors: [21.67], depth: 1.3, rail: 'timber' },
      { on: [[353.46, -1057.46], [365.2, -1055.31]], s0: 0.5, s1: 11.25, floors: [24.44, 27.21], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[355.34, -1068.82], [349.88, -1069.82]], s: 2.78, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A block of flats with shops of 2022 (Promenade 119e, five storeys over the Schiaweg) under a flat roof (30.08; batch
    // 16 of 11/1750/1017). After the project's renderings on the web (fairly sure, as at 119f): pale cream render, dark
    // frames, a broad dark eaves, timber balconies on its side and shop windows on its low side to the Schiaweg.
    id: 'w1179831837', name: 'the new block at Promenade 119e',
    exclude: [{ x: 365.7, z: -916.4, r: 3 }],
    floor: 10.05, storey: 2.82, base: 8.91, colour: C.cream, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    modern: true,
    parts: [
      { ring: [[353.84, -917.35], [358.43, -914.44], [360.91, -927.46], [361.23, -927.91], [360.89, -928.19], [361.09, -928.38], [377.56, -913.47], [369.27, -904.32], [358.38, -914.17]], top: 30.08 },
      { ring: [[353.84, -917.35], [358.43, -914.44], [360.91, -927.46]], top: 30.14 }
    ],
    roofs: [],
    outline: [[358.38, -914.17], [369.27, -904.32], [377.56, -913.47], [361.09, -928.38], [360.89, -928.19], [361.23, -927.91], [353.84, -917.35]],
    cornice: { out: 0.6, thick: 0.45, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[369.27, -904.32], [377.56, -913.47]], s0: 6.75, s1: 11.75, floors: [12.87], depth: 1.6, rail: 'timberLight' },
      { on: [[369.27, -904.32], [377.56, -913.47]], s0: 5, s1: 11.75, floors: [15.69], depth: 1.6, rail: 'timberLight' },
      { on: [[369.27, -904.32], [377.56, -913.47]], s0: 0.5, s1: 11.75, floors: [18.51, 21.33, 24.15, 26.97], depth: 1.6, rail: 'timberLight' }
    ],
    doors: [
      { on: [[358.38, -914.17], [369.27, -904.32]], s: 7.34, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ],
    glazing: [
      { on: [[377.56, -913.47], [361.09, -928.38]], s0: 0.6, s1: 14.1, y0: 10.56, y1: 12.52, shop: true }
    ]
  },
  {
    // The Zürcherhof's house B (Bobbahnstrasse 1a, four storeys) under a flat roof (29.44; batch 1 of 11/1750/1017). Three
    // street views (2013, from the Bobbahnstrasse north-west of it) show the Zürcherhof's yellow walls beyond the trees:
    // pale yellow render and plain windows; its balconies with light bars and its south side are guessed.
    id: 'w127653844', name: 'the Zürcherhof B',
    exclude: [{ x: 364.7, z: -858.2, r: 3 }],
    floor: 12.96, storey: 2.7, base: 11.84, colour: C.paleYellow, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[368.18, -851.2], [376.66, -850.32], [378.01, -863.41], [352.72, -866.02], [351.37, -852.93], [360.11, -852.03], [360.18, -852.59], [368.24, -851.72]], top: 29.44 }
    ],
    roofs: [],
    outline: [[368.18, -851.2], [376.66, -850.32], [378.01, -863.41], [352.72, -866.02], [351.37, -852.93], [360.11, -852.03], [360.18, -852.59], [368.24, -851.72]],
    cornice: { out: 0.35, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[368.18, -851.2], [376.66, -850.32]], s0: 0.5, s1: 8, floors: [15.66, 18.36, 21.06, 23.76, 26.46], depth: 1.4, rail: 'metal' },
      { on: [[351.37, -852.93], [360.11, -852.03]], s0: 0.5, s1: 8.25, floors: [15.66, 18.36, 21.06, 23.76, 26.46], depth: 1.4, rail: 'metal' },
      { on: [[360.18, -852.59], [368.24, -851.72]], s0: 0.5, s1: 7.5, floors: [15.66, 18.36, 21.06, 23.76, 26.46], depth: 1.4, rail: 'metal' }
    ],
    doors: [
      { on: [[351.37, -852.93], [360.11, -852.03]], s: 4.39, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A block of flats (four storeys over the Bobbahnstrasse, more down the slope) under a flat roof (27.01; batch 14 of
    // 11/1750/1017). Two street views (2013, from the Bobbahnstrasse west of it, sure by the bearing): white render, bands
    // of balconies with dark timber rails; its east side is guessed.
    id: 'w118240618', name: 'the house at Bobbahnstrasse 2',
    exclude: [{ x: 387, z: -893.9, r: 3 }],
    floor: 8.39, storey: 3.05, base: 7.23, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[373.24, -897.56], [380.68, -905.38], [382.04, -904.08], [384.61, -906.79], [400.7, -891.48], [390.68, -880.95]], top: 27.01 }
    ],
    roofs: [],
    outline: [[373.24, -897.56], [380.68, -905.38], [382.04, -904.08], [384.61, -906.79], [400.7, -891.48], [390.68, -880.95]],
    cornice: { out: 0.4, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[373.24, -897.56], [390.68, -880.95]], s0: 0.5, s1: 23.5, floors: [17.54, 20.59, 23.64], depth: 1.5, rail: 'timber' },
      { on: [[390.68, -880.95], [400.7, -891.48]], s0: 8.25, s1: 14, floors: [11.44], depth: 1.5, rail: 'timber' },
      { on: [[390.68, -880.95], [400.7, -891.48]], s0: 3.25, s1: 14, floors: [14.49], depth: 1.5, rail: 'timber' },
      { on: [[390.68, -880.95], [400.7, -891.48]], s0: 0.5, s1: 14, floors: [17.54, 20.59, 23.64], depth: 1.5, rail: 'timber' }
    ],
    doors: [
      { on: [[400.7, -891.48], [384.61, -906.79]], s: 11.11, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The Zürcherhof (Bobbahnstrasse 1, four storeys) under a flat roof (26.86; batch 11 of 11/1750/1017). Three street
    // views (2013, from the Bobbahnstrasse north of it, sure by the bearing): pale yellow render, plain windows without
    // shutters; its balconies and its south side are guessed.
    id: 'w127653840', name: 'the Zürcherhof',
    exclude: [{ x: 387, z: -855.1, r: 3 }],
    floor: 11.68, storey: 2.98, base: 10.4, colour: C.paleYellow, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[373.71, -849.74], [373.91, -851.61], [375.76, -851.42], [376.91, -862.52], [375.12, -862.7], [375.14, -862.93], [400.2, -860.2], [398.84, -847.72], [396.96, -847.92], [396.88, -847.21], [390.21, -847.94], [390.29, -848.65], [382.44, -849.51], [382.36, -848.79]], top: 26.86 }
    ],
    roofs: [],
    outline: [[373.71, -849.74], [373.91, -851.61], [375.76, -851.42], [376.91, -862.52], [375.12, -862.7], [375.14, -862.93], [400.2, -860.2], [398.84, -847.72], [396.96, -847.92], [396.88, -847.21], [390.21, -847.94], [390.29, -848.65], [382.44, -849.51], [382.36, -848.79]],
    cornice: { out: 0.35, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[382.44, -849.51], [390.29, -848.65]], s0: 0.5, s1: 7.25, floors: [14.66, 17.64, 20.62, 23.6], depth: 1.4, rail: 'metal' },
      { on: [[390.21, -847.94], [396.88, -847.21]], s0: 0.5, s1: 6, floors: [14.66, 17.64, 20.62, 23.6], depth: 1.4, rail: 'metal' },
      { on: [[373.71, -849.74], [382.36, -848.79]], s0: 0.5, s1: 8, floors: [14.66, 17.64, 20.62, 23.6], depth: 1.4, rail: 'metal' }
    ],
    doors: [
      { on: [[390.21, -847.94], [396.88, -847.21]], s: 3.35, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The house Azalea (Salzgäbastrasse 3b, 1984, five storeys down the slope) under two saddle roofs (29.8 to 36.7;
    // batches 2 and 3 of 11/1751/1020). No photograph: white render, brown shutters, a dark timber top storey, timber
    // balconies and a brown roof are guessed after the chalets of the Salzgäbastrasse.
    id: 'w118240559', name: 'the house Azalea',
    exclude: [{ x: 383.1, z: -1220.5, r: 3 }, { x: 395, z: -1221.4, r: 3 }],
    floor: 18.06, storey: 3.06, base: 17.01, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 27.24, colour: C.logs },
    parts: [
      { ring: [[396.7, -1227.55], [392.27, -1233.17], [370.56, -1216.03], [377.08, -1207.77], [392.45, -1219.9]], roof: 0 },
      { ring: [[396.7, -1227.55], [400.48, -1222.76], [390.72, -1215.04], [389.02, -1217.19]], roof: 1 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [379.73, 36.74, -1223.26, 386.25, 36.74, -1215, 390.36, 33.73, -1222.54],
        [396.08, 30.66, -1228.33, 390.36, 33.73, -1222.54, 396.7, 30.66, -1227.55],
        [390.36, 33.73, -1222.54, 386.25, 36.74, -1215, 392.45, 33.73, -1219.9],
        [393.07, 33.73, -1219.12, 392.45, 33.73, -1219.9, 386.86, 36.74, -1214.22],
        [392.45, 33.73, -1219.9, 386.25, 36.74, -1215, 386.86, 36.74, -1214.22],
        [386.86, 36.74, -1214.22, 386.25, 36.74, -1215, 376.91, 32.44, -1206.37],
        [386.25, 36.74, -1215, 379.73, 36.74, -1223.26, 376.91, 32.44, -1206.37],
        [376.91, 32.44, -1206.37, 379.73, 36.74, -1223.26, 369.15, 32.44, -1216.19],
        [369.15, 32.44, -1216.19, 379.73, 36.74, -1223.26, 379.11, 36.74, -1224.05],
        [379.73, 36.74, -1223.26, 390.36, 33.73, -1222.54, 379.11, 36.74, -1224.05],
        [379.11, 36.74, -1224.05, 390.36, 33.73, -1222.54, 392.43, 30.28, -1234.57],
        [390.36, 33.73, -1222.54, 396.08, 30.66, -1228.33, 392.43, 30.28, -1234.57],
        [392.43, 30.28, -1234.57, 396.08, 30.66, -1228.33, 396.87, 30.28, -1228.95]
      ]
    }, {
      skin: 'brown',
      tris: [
        [396.08, 30.14, -1228.33, 396.7, 30.14, -1227.55, 396.87, 29.76, -1228.95],
        [396.87, 29.76, -1228.95, 396.7, 30.14, -1227.55, 401.89, 29.76, -1222.59],
        [396.7, 30.14, -1227.55, 393.07, 33.21, -1219.12, 401.89, 29.76, -1222.59],
        [393.07, 33.21, -1219.12, 394.15, 33.21, -1217.75, 401.89, 29.76, -1222.59],
        [401.89, 29.76, -1222.59, 394.15, 33.21, -1217.75, 394.77, 33.21, -1216.97],
        [394.77, 33.21, -1216.97, 394.15, 33.21, -1217.75, 390.55, 31.06, -1213.64],
        [388.23, 31.06, -1216.57, 390.55, 31.06, -1213.64, 389.02, 31.46, -1217.19],
        [390.55, 31.06, -1213.64, 394.15, 33.21, -1217.75, 389.02, 31.46, -1217.19],
        [394.15, 33.21, -1217.75, 393.07, 33.21, -1219.12, 389.02, 31.46, -1217.19],
        [389.02, 31.46, -1217.19, 393.07, 33.21, -1219.12, 392.45, 33.21, -1219.9],
        [393.07, 33.21, -1219.12, 396.7, 30.14, -1227.55, 392.45, 33.21, -1219.9],
        [396.7, 30.14, -1227.55, 390.36, 33.21, -1222.54, 392.45, 33.21, -1219.9]
      ]
    }],
    outline: [[392.27, -1233.17], [370.56, -1216.03], [377.08, -1207.77], [389.02, -1217.19], [390.72, -1215.04], [400.48, -1222.76]],
    balconies: [
      { on: [[377.08, -1207.77], [392.45, -1219.9]], s0: 0.5, s1: 15, floors: [24.18, 27.24, 30.3], depth: 1.4, rail: 'timber' },
      { on: [[377.08, -1207.77], [392.45, -1219.9]], s0: 9, s1: 14, floors: [33.36], depth: 1.4, rail: 'timber' },
      { on: [[390.72, -1215.04], [400.48, -1222.76]], s0: 0.5, s1: 11.75, floors: [21.12, 24.18, 27.24], depth: 1.4, rail: 'timber' },
      { on: [[390.72, -1215.04], [400.48, -1222.76]], s0: 3.25, s1: 5.5, floors: [30.3], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[396.7, -1227.55], [392.27, -1233.17]], s: 3.58, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[384.85, -1218.22, 37.64]]
  },
  {
    // A block of flats without an address in the building register (five storeys) under a flat roof (32.9; batch 1 of
    // 11/1751/1019). No photograph: light grey render, plain windows, balconies with light bars and a grey eaves are
    // guessed.
    id: 'w118240431', name: 'the block south of the Horlaubenstrasse',
    exclude: [{ x: 391.8, z: -1049.6, r: 3 }],
    floor: 16.03, storey: 2.76, base: 14.96, colour: C.lightGrey, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[385.7, -1041.7], [389.28, -1040.02], [389.91, -1041.36], [401.52, -1035.92], [402.7, -1038.44], [401.62, -1038.94], [405.21, -1046.63], [406.76, -1045.9], [408.06, -1048.7], [406.67, -1049.35], [407.42, -1050.96], [393.13, -1057.43], [393.79, -1058.58], [383.03, -1063.26], [376.4, -1060.49], [376.72, -1059.66], [375.24, -1059.15], [376.71, -1055.07], [378.32, -1055.67], [381.13, -1048.51], [380.43, -1048.19], [381.73, -1044.79], [386.17, -1042.71]], top: 32.9 }
    ],
    roofs: [],
    outline: [[385.7, -1041.7], [389.28, -1040.02], [389.91, -1041.36], [401.52, -1035.92], [402.7, -1038.44], [401.62, -1038.94], [405.21, -1046.63], [406.76, -1045.9], [408.06, -1048.7], [406.67, -1049.35], [407.42, -1050.96], [393.13, -1057.43], [393.79, -1058.58], [383.03, -1063.26], [376.4, -1060.49], [376.72, -1059.66], [375.24, -1059.15], [376.71, -1055.07], [378.32, -1055.67], [381.13, -1048.51], [380.43, -1048.19], [381.73, -1044.79], [386.17, -1042.71]],
    cornice: { out: 0.35, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[389.91, -1041.36], [401.52, -1035.92]], s0: 0.5, s1: 12.25, floors: [18.79, 21.55, 24.31, 27.07, 29.83], depth: 1.5, rail: 'metal' },
      { on: [[401.62, -1038.94], [405.21, -1046.63]], s0: 0.5, s1: 7.75, floors: [18.79, 21.55, 24.31, 27.07, 29.83], depth: 1.5, rail: 'metal' },
      { on: [[381.73, -1044.79], [386.17, -1042.71]], s0: 1.75, s1: 4.25, floors: [18.79], depth: 1.5, rail: 'metal' },
      { on: [[381.73, -1044.79], [386.17, -1042.71]], s0: 0.5, s1: 4.25, floors: [21.55, 24.31, 27.07, 29.83], depth: 1.5, rail: 'metal' }
    ],
    doors: [
      { on: [[407.42, -1050.96], [393.13, -1057.43]], s: 7.84, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house of flats and shops of 2019 (Promenade 119b, five storeys over the Schiaweg) under a flat roof (30.22; batch
    // 3 of 11/1751/1017). After the project's renderings on the web (fairly sure: a slim block painted blue-grey, its
    // flared pale eaves, small windows, shops on the street): blue-grey render, a pale eaves, shop windows on its low side
    // to the Schiaweg.
    id: 'w118240477', name: 'the new block at Promenade 119b',
    exclude: [{ x: 409.8, z: -876, r: 3 }],
    floor: 7.24, storey: 2.83, base: 6.18, colour: C.blueGrey, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    modern: true,
    parts: [
      { ring: [[418.03, -868.24], [421.8, -872.3], [405.77, -887.21], [397.85, -878.69], [412.85, -864.74], [416.99, -869.2]], top: 30.22 }
    ],
    roofs: [],
    outline: [[418.03, -868.24], [421.8, -872.3], [405.77, -887.21], [397.85, -878.69], [412.85, -864.74], [416.99, -869.2]],
    cornice: { out: 0.6, thick: 0.45, colour: [0.55, 0.55, 0.52] },
    doors: [
      { on: [[421.8, -872.3], [405.77, -887.21]], s: 10.95, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ],
    glazing: [
      { on: [[421.8, -872.3], [405.77, -887.21]], s0: 0.6, s1: 9.75, y0: 7.73, y1: 9.72, shop: true }
    ]
  },
  {
    // A house of flats and shops (Promenade 119c, five storeys over the Schiaweg) under a flat roof (27.64; batch 6 of
    // 11/1751/1017). After the project's renderings on the web (fairly sure): white render, a dark eaves, timber balconies
    // on its side, shop windows on its low side to the Schiaweg.
    id: 'w118240457', name: 'the new block at Promenade 119c',
    exclude: [{ x: 422.9, z: -863.4, r: 3 }],
    floor: 6.53, storey: 2.97, base: 5.48, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    modern: true,
    parts: [
      { ring: [[410.76, -866.69], [410.93, -866.87], [412.84, -865.1], [416.98, -869.55], [418.01, -868.59], [421.45, -872.29], [418.51, -875.03], [418.68, -875.21], [435, -860.04], [427.08, -851.52]], top: 27.64 }
    ],
    roofs: [],
    outline: [[410.76, -866.69], [410.93, -866.87], [412.84, -865.1], [416.98, -869.55], [418.01, -868.59], [421.45, -872.29], [418.51, -875.03], [418.68, -875.21], [435, -860.04], [427.08, -851.52]],
    cornice: { out: 0.6, thick: 0.45, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[427.08, -851.52], [435, -860.04]], s0: 2.5, s1: 11, floors: [9.5], depth: 1.6, rail: 'timberLight' },
      { on: [[427.08, -851.52], [435, -860.04]], s0: 0.5, s1: 11, floors: [12.47, 15.44, 18.41, 21.38, 24.35], depth: 1.6, rail: 'timberLight' }
    ],
    doors: [
      { on: [[435, -860.04], [418.68, -875.21]], s: 11.14, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ],
    glazing: [
      { on: [[435, -860.04], [418.68, -875.21]], s0: 0.6, s1: 9.94, y0: 7.01, y1: 9.15, shop: true }
    ]
  },
  {
    // A block of flats without an address in the building register (five storeys) under a flat roof (30.51; batch 12 of
    // 11/1751/1019). Its one street view (2013, from the east) is too far off to tell: cream render, brown shutters,
    // timber balconies and a dark eaves are guessed.
    id: 'w118240390', name: 'the block west of the Horlaubenstrasse\'s foot',
    exclude: [{ x: 429.3, z: -1069.7, r: 3 }],
    floor: 12.81, storey: 2.9, base: 11.76, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[418.92, -1057.86], [420.52, -1075.78], [422.69, -1075.59], [423.78, -1087.83], [439.55, -1086.42], [437.73, -1066.09], [435.54, -1066.29], [434.22, -1051.52], [429.32, -1051.95], [429.48, -1053.76], [426.17, -1054.06], [426.31, -1055.63], [422.4, -1055.98], [422.54, -1057.53]], top: 30.51 }
    ],
    roofs: [],
    outline: [[418.92, -1057.86], [420.52, -1075.78], [422.69, -1075.59], [423.78, -1087.83], [439.55, -1086.42], [437.73, -1066.09], [435.54, -1066.29], [434.22, -1051.52], [429.32, -1051.95], [429.48, -1053.76], [426.17, -1054.06], [426.31, -1055.63], [422.4, -1055.98], [422.54, -1057.53]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[429.32, -1051.95], [434.22, -1051.52]], s0: 0.5, s1: 4.25, floors: [15.71, 18.61, 21.51, 24.41, 27.31], depth: 1.5, rail: 'timber' }
    ],
    doors: [
      { on: [[418.92, -1057.86], [422.54, -1057.53]], s: 1.82, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A block of flats of 2006 (Promenade 121d, four storeys and more down the slope) under a flat roof (30.67; batch 2 of
    // 11/1751/1017; the paved deck round it at the ground, batches 1 and 16, stays as it is). No photograph: broken white
    // render, dark frames and glass balconies are guessed.
    id: 'w118240330', name: 'the block at Promenade 121d',
    exclude: [{ x: 467.6, z: -918.2, r: 3 }],
    floor: 9.93, storey: 2.92, base: 8.88, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1.15, plinth: 0.35,
    modern: true,
    parts: [
      { ring: [[453.55, -933.31], [460.5, -931.46], [460.2, -930.34], [487.08, -923.18], [484.53, -913.6], [483.32, -913.93], [480.4, -902.97], [454.49, -909.88], [454.83, -911.15], [448.12, -912.94]], top: 30.67 }
    ],
    roofs: [],
    outline: [[453.55, -933.31], [460.5, -931.46], [460.2, -930.34], [487.08, -923.18], [484.53, -913.6], [483.32, -913.93], [480.4, -902.97], [454.49, -909.88], [454.83, -911.15], [448.12, -912.94]],
    cornice: { out: 0.3, thick: 0.35, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[448.12, -912.94], [454.83, -911.15]], s0: 0.5, s1: 6.25, floors: [12.85, 15.77, 18.69, 21.61, 24.53, 27.45], depth: 1.8, rail: 'glass' },
      { on: [[454.49, -909.88], [480.4, -902.97]], s0: 0.5, s1: 26.25, floors: [12.85, 15.77, 18.69, 21.61, 24.53, 27.45], depth: 1.8, rail: 'glass' }
    ],
    doors: [
      { on: [[448.12, -912.94], [454.83, -911.15]], s: 3.47, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A house of flats of 2007 (four storeys) under a flat roof (23.55; batch 9 of 11/1751/1019). Its street views (2013,
    // from the Horlaubenstrasse south-east of it) show only its neighbour: white render after it, glass balconies guessed.
    id: 'w118240622', name: 'the house at Horlaubenstrasse 2a',
    exclude: [{ x: 466.8, z: -1059.9, r: 3 }],
    floor: 9.23, storey: 2.8, base: 7.93, colour: C.white, shutters: SHUTTERS.none, bay: 1.15, plinth: 0.35,
    modern: true,
    parts: [
      { ring: [[453.17, -1052.74], [477.45, -1048.81], [480.39, -1066.99], [456.12, -1070.92]], top: 23.55 }
    ],
    roofs: [],
    outline: [[453.17, -1052.74], [477.45, -1048.81], [480.39, -1066.99], [456.12, -1070.92]],
    cornice: { out: 0.25, thick: 0.35, colour: [0.58, 0.58, 0.56] },
    balconies: [
      { on: [[453.17, -1052.74], [477.45, -1048.81]], s0: 0.5, s1: 24, floors: [12.03, 14.83, 17.63, 20.43], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[477.45, -1048.81], [480.39, -1066.99]], s: 9.21, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // The Villa Ella (Horlaubenstrasse 2, 2007, four storeys) under a flat roof (21.02; batch 10 of 11/1751/1019). Four
    // street views (2013, from the Horlaubenstrasse south-east of it, sure by the bearing; less sure that the name seen on
    // the left of one of them is its own): a white house with broad windows in white frames, its name in grey letters; its
    // north side is guessed.
    id: 'w118240663', name: 'the Villa Ella',
    exclude: [{ x: 492.9, z: -1035.6, r: 3 }],
    floor: 6.71, storey: 2.8, base: 5.66, colour: C.white, shutters: SHUTTERS.none, bay: 1.15, plinth: 0.35,
    modern: true,
    parts: [
      { ring: [[481.41, -1027.98], [484.33, -1046.27], [504.25, -1043.09], [501.33, -1024.8]], top: 21.02 }
    ],
    roofs: [],
    outline: [[481.41, -1027.98], [484.33, -1046.27], [504.25, -1043.09], [501.33, -1024.8]],
    cornice: { out: 0.25, thick: 0.35, colour: [0.58, 0.58, 0.56] },
    doors: [
      { on: [[504.25, -1043.09], [484.33, -1046.27]], s: 10.09, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ],
    letters: [
      { on: [[501.33, -1024.8], [504.25, -1043.09]], s: 5.56, w: 2.6, y0: 9.31, y1: 9.63, key: 'villaElla' }
    ]
  },
  {
    // The New Apostolic Church (Schiaweg 3, 1958): a hall under a steep pyramid roof of grey slates rising to a point
    // (10.6) with a cross on it, and its flat-roofed porch on the south (4.24, 4.44; batch 14 of 11/1751/1016). After a
    // photograph on the web (sure: the roof, the cross, the church's emblem and the yellow block beside it): cream render,
    // a copper-brown fascia, the emblem on the porch's wall; a street view (2013) shows it far off. Its north side is
    // guessed.
    id: 'w117012115', name: 'the New Apostolic Church',
    exclude: [{ x: 510, z: -770.4, r: 3 }],
    floor: -1.67, storey: 2.65, base: -3.09, colour: C.cream, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    parts: [
      { ring: [[502.22, -769.6], [509.69, -779.82], [515.4, -774.13], [514.84, -773.67], [517.63, -773.73], [517.6, -768.54], [511.38, -761], [507.29, -761.06], [504.9, -763.33], [504.3, -767.19]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [511.63, 4.44, -772.42, 504.84, 4.44, -768.04, 509.24, 10.58, -765.65],
        [509.24, 10.58, -765.65, 504.84, 4.44, -768.04, 505.12, 4.44, -766.23],
        [511.63, 4.44, -772.42, 509.24, 10.58, -765.65, 513.34, 4.44, -772.46],
        [514.84, 3.37, -773.67, 513.34, 4.44, -772.46, 517.63, 3.38, -773.73],
        [513.34, 4.44, -772.46, 509.24, 10.58, -765.65, 517.63, 3.38, -773.73],
        [517.63, 3.38, -773.73, 509.24, 10.58, -765.65, 517.6, 3.38, -768.54],
        [517.6, 3.38, -768.54, 509.24, 10.58, -765.65, 511.38, 3.41, -761],
        [511.38, 3.41, -761, 509.24, 10.58, -765.65, 507.29, 3.41, -761.06],
        [507.29, 3.41, -761.06, 509.24, 10.58, -765.65, 507.23, 3.41, -761.12],
        [507.23, 3.41, -761.12, 509.24, 10.58, -765.65, 504.9, 3.41, -763.33],
        [509.24, 10.58, -765.65, 505.12, 4.44, -766.23, 504.9, 3.41, -763.33],
        [504.9, 3.41, -763.33, 505.12, 4.44, -766.23, 504.3, 3.41, -767.19],
        [505.12, 4.44, -766.23, 504.84, 4.44, -768.04, 502.22, 4.44, -769.6],
        [504.84, 4.44, -768.04, 511.63, 4.44, -772.42, 502.22, 4.44, -769.6],
        [509.69, 4.24, -779.82, 502.22, 4.44, -769.6, 515.4, 4.44, -774.13],
        [502.22, 4.44, -769.6, 511.63, 4.44, -772.42, 515.4, 4.44, -774.13],
        [515.4, 4.44, -774.13, 511.63, 4.44, -772.42, 513.34, 4.44, -772.46]
      ]
    }],
    steps: [
      [513.34, 4.44, -772.46, 514.84, 3.37, -773.67, 515.4, 4.44, -774.13],
      [505.12, 4.44, -766.23, 502.22, 4.44, -769.6, 504.3, 3.41, -767.19]
    ],
    outline: [[502.22, -769.6], [509.69, -779.82], [515.4, -774.13], [514.84, -773.67], [517.63, -773.73], [517.6, -768.54], [511.38, -761], [507.29, -761.06], [504.9, -763.33], [504.3, -767.19]],
    doors: [
      { on: [[511.38, -761], [517.6, -768.54]], s: 4.89, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    letters: [
      { on: [[509.69, -779.82], [502.22, -769.6]], s: 6.33, w: 1.1, y0: -0.37, y1: 0.73, key: 'nak' }
    ],
    cross: [509.24, -765.65, 10.58]
  },
  {
    // The flats Cresta (Talstrasse 57a, 1968) beside the Hotel Cresta: a block under a flat roof (11.22) and a low annex
    // on its south (0.85), in batch 8 of 11/1751/1016 with the hotel and the wing south of it (the batch's roofs given to
    // the houses by OpenStreetMap's outlines). After the hotel's photographs on the web (sure for the hotel; the flats
    // guessed in its colours): salmon render, honey-brown timber balconies on its south-west side, a dark eaves.
    id: 'w221127690', name: 'the flats Cresta',
    exclude: [{ x: 545.1, z: -743.6, r: 3 }],
    floor: -8.14, storey: 2.72, base: -9.36, colour: C.salmon, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[550.2, -749.64], [542.82, -735.32], [521.38, -746.38], [528.76, -760.7]], top: 11.22 },
      { ring: [[550.2, -749.64], [552.86, -743.21], [548.14, -745.64]], top: 11.15 },
      { ring: [[549.43, -754.67], [549.54, -754.89], [541.9, -758.83], [539.79, -754.74], [540.12, -754.84], [547.32, -751.13], [549.21, -754.78]], top: 0.85 }
    ],
    roofs: [],
    outline: [[528.76, -760.7], [521.38, -746.38], [542.82, -735.32], [548.14, -745.64], [552.86, -743.21], [550.2, -749.64], [547.32, -751.13], [549.21, -754.78], [549.43, -754.67], [549.54, -754.89], [541.9, -758.83], [539.9, -754.95]],
    cornice: { out: 0.35, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[521.38, -746.38], [542.82, -735.32]], s0: 7, s1: 23.5, floors: [-2.7], depth: 1.4, rail: 'honey' },
      { on: [[521.38, -746.38], [542.82, -735.32]], s0: 0.5, s1: 23.5, floors: [0.02, 2.74, 5.46, 8.18], depth: 1.4, rail: 'honey' },
      { on: [[548.14, -745.64], [552.86, -743.21]], s0: 0.5, s1: 4.75, floors: [-2.7, 0.02, 2.74, 5.46, 8.18], depth: 1.4, rail: 'honey' }
    ],
    doors: [
      { on: [[550.2, -749.64], [528.76, -760.7]], s: 12.06, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The three storeys south of the Hotel Cresta under a flat roof (0.52; in the hotel's batch 8 of 11/1751/1016). After
    // a photograph of the hotel's neighbourhood on the web (not sure that it shows this wing): a dusty pink render under a
    // broad dark eaves; the rest guessed.
    id: 'w1528476317', name: 'the low wing south of the Cresta',
    exclude: [],
    floor: -8.05, storey: 2.76, base: -9.15, colour: C.dustyPink, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[528.89, -742.64], [529.11, -742.53], [529.05, -742.42], [542.82, -735.32], [543.78, -737.2], [546.55, -735.78], [546, -734.7], [548.74, -733.29], [544.99, -726.02], [527.23, -735.18], [528.35, -737.35], [526.62, -738.25]], top: 0.52 }
    ],
    roofs: [],
    outline: [[528.89, -742.64], [529.11, -742.53], [529.05, -742.42], [542.82, -735.32], [543.78, -737.2], [546.55, -735.78], [546, -734.7], [548.74, -733.29], [544.99, -726.02], [527.23, -735.18], [528.35, -737.35], [526.62, -738.25]],
    cornice: { out: 0.6, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    doors: [
      { on: [[528.89, -742.64], [526.62, -738.25]], s: 2.47, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The Hotel Cresta Sun (Talstrasse 57; the building register counts six storeys) under a flat roof (8.42) with its
    // glazed restaurant and entrance in front (−0.66, −2.35), in batch 8 of 11/1751/1016. After the hotel's photographs on
    // the web (sure: its name on the wall and the yellow pylon): pale salmon-pink render, plain windows, honey-brown
    // balconies on its side, a thin dark eaves, a low glazed hall; the name stays on the street's sign (js/shops-data.js).
    id: 'w221127692', name: 'the Hotel Cresta Sun',
    exclude: [],
    floor: -8.46, storey: 2.76, base: -9.53, colour: C.palePink, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[547.53, -739.27], [548.12, -738.97], [546.49, -735.81], [543.78, -737.2], [546.79, -743.02], [548.9, -741.94]], top: -0.66, glass: true, closed: true },
      { ring: [[560.46, -732.61], [568.54, -748.27], [550.62, -757.51], [547.32, -751.13], [554.92, -747.21], [552.86, -743.21], [548.14, -745.64], [546.79, -743.03], [548.9, -741.93], [547.53, -739.27]], top: 8.42 },
      { ring: [[559.67, -733.01], [559.78, -733.23], [560.01, -733.12], [558.03, -729.29], [550.18, -733.34], [549.86, -732.71], [546, -734.7], [548.12, -738.97]], top: -2.35, glass: true, closed: true }
    ],
    roofs: [],
    outline: [[560.46, -732.61], [568.54, -748.27], [550.62, -757.51], [547.32, -751.13], [554.92, -747.21], [552.86, -743.21], [548.14, -745.64], [543.78, -737.2], [546.49, -735.81], [548.12, -738.97], [546, -734.7], [549.86, -732.71], [550.18, -733.34], [558.03, -729.29], [559.9, -732.9]],
    cornice: { out: 0.35, thick: 0.25, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[560.46, -732.61], [568.54, -748.27]], s0: 0.5, s1: 13.25, floors: [-5.7], depth: 1.4, rail: 'honey' },
      { on: [[560.46, -732.61], [568.54, -748.27]], s0: 0.5, s1: 17, floors: [-2.94, -0.18, 2.58, 5.34], depth: 1.4, rail: 'honey' }
    ],
    doors: [
      { on: [[568.54, -748.27], [550.62, -757.51]], s: 10.08, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ],
    glazing: [
      { on: [[546.79, -743.02], [543.78, -737.2]], s0: 0.2, s1: 6.35, y0: -5.06, y1: -1.01 },
      { on: [[543.78, -737.2], [546.49, -735.81]], s0: 0.2, s1: 2.85, y0: -7.26, y1: -1.01 },
      { on: [[546, -734.7], [549.86, -732.71]], s0: 0.2, s1: 4.14, y0: -7.75, y1: -2.7 },
      { on: [[550.18, -733.34], [558.03, -729.29]], s0: 0.2, s1: 8.63, y0: -8.16, y1: -2.7 },
      { on: [[558.03, -729.29], [560.01, -733.12]], s0: 0.2, s1: 4.11, y0: -8.45, y1: -2.7 }
    ]
  },
  {
    // A house of three storeys under a flat roof (0.57; batch 4 of 11/1752/1015). Its one street view (2013, from the
    // Talstrasse south of it) is far off: pale ochre render, green shutters, timber balconies and a dark eaves are
    // guessed.
    id: 'w126895348', name: 'the house at Talstrasse 60',
    exclude: [{ x: 622.8, z: -713.4, r: 3 }],
    floor: -12.83, storey: 2.65, base: -14.3, colour: C.ochre, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[612.75, -711.34], [619.72, -723.14], [632.72, -715.46], [625.75, -703.66]], top: 0.57 }
    ],
    roofs: [],
    outline: [[612.75, -711.34], [619.72, -723.14], [632.72, -715.46], [625.75, -703.66]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[612.75, -711.34], [625.75, -703.66]], s0: 0.5, s1: 14.5, floors: [-7.53, -4.88, -2.23], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[619.72, -723.14], [612.75, -711.34]], s: 6.85, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The Innere Herti (Talstrasse 64, three storeys) under a flat roof as the survey has it (0.69; batch 5 of
    // 11/1752/1016). No photograph: white render, green shutters, a timber balcony and a dark eaves are guessed after the
    // old houses of the Herti.
    id: 'w126895496', name: 'the Innere Herti',
    exclude: [{ x: 627.5, z: -744, r: 3 }],
    floor: -11.79, storey: 3.04, base: -12.91, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[617.67, -748.55], [618.18, -748.44], [616.93, -742.37], [617.98, -742.16], [617.71, -740.85], [624.47, -739.47], [624.36, -738.91], [631.2, -737.51], [630.51, -734.14], [636.76, -732.85], [637.8, -737.92], [636.29, -738.23], [636.95, -741.42], [636.41, -741.53], [637.86, -748.59], [635.31, -749.12], [635.44, -749.78], [626.71, -751.57], [627.19, -753.9], [622.13, -754.94], [622.02, -754.39], [618.99, -755.01]], top: 0.69 }
    ],
    roofs: [],
    outline: [[617.67, -748.55], [618.18, -748.44], [616.93, -742.37], [617.98, -742.16], [617.71, -740.85], [624.47, -739.47], [624.36, -738.91], [631.2, -737.51], [630.51, -734.14], [636.76, -732.85], [637.8, -737.92], [636.29, -738.23], [636.95, -741.42], [636.41, -741.53], [637.86, -748.59], [635.31, -749.12], [635.44, -749.78], [626.71, -751.57], [627.19, -753.9], [622.13, -754.94], [622.02, -754.39], [618.99, -755.01]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[617.71, -740.85], [624.47, -739.47]], s0: 0.5, s1: 6.25, floors: [-5.71, -2.67], depth: 1.2, rail: 'timber' },
      { on: [[624.36, -738.91], [631.2, -737.51]], s0: 1.25, s1: 6.25, floors: [-8.75], depth: 1.2, rail: 'timber' },
      { on: [[624.36, -738.91], [631.2, -737.51]], s0: 0.5, s1: 6.25, floors: [-5.71, -2.67], depth: 1.2, rail: 'timber' },
      { on: [[630.51, -734.14], [636.76, -732.85]], s0: 0.5, s1: 5.75, floors: [-8.75, -5.71, -2.67], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[618.18, -748.44], [616.93, -742.37]], s: 3.1, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A hall of two storeys under a flat roof (7.47; batch 22 of 11/1751/1016) that OpenStreetMap does not draw. No
    // photograph: grey render, a row of windows, a garage door and a grey eaves are guessed.
    id: null, name: 'the hall north of the New Apostolic Church',
    exclude: [{ x: 490.2, z: -786, r: 3 }],
    floor: 1.9, storey: 2.65, base: 0.8, colour: C.lightGrey, shutters: SHUTTERS.none, bay: 1.3, plinth: 0.35,
    parts: [
      { ring: [[489.33, -775.01], [500.81, -788.58], [491.07, -796.83], [479.59, -783.25]], top: 7.47 }
    ],
    roofs: [],
    outline: [[489.33, -775.01], [500.81, -788.58], [491.07, -796.83], [479.59, -783.25]],
    cornice: { out: 0.25, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[500.81, -788.58], [491.07, -796.83]], s: 6.38, w: 1.4, colour: [0.2, 0.2, 0.21] },
      { on: [[500.81, -788.58], [491.07, -796.83]], s: 3.19, w: 3.2, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A row of two storeys stepping along the slope under a flat roof (16.4; batch 10 of 11/1751/1020) that OpenStreetMap
    // does not draw. No photograph: broken white render, brown shutters and a dark eaves are guessed.
    id: null, name: 'the row of studios east of the Azalea',
    exclude: [{ x: 397.6, z: -1175.6, r: 3 }],
    floor: 10.75, storey: 2.69, base: 9.69, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[394.6, -1166.2], [389.8, -1170.5], [393.3, -1175.2], [400.5, -1184.9], [405.3, -1181.3], [403.1, -1178.9], [403.4, -1178.6], [402.3, -1177.4], [401.3, -1176.4], [401.6, -1176.1], [399.9, -1174.1], [399.6, -1173.8], [400, -1173.6], [397.9, -1171.2], [398.2, -1171], [397, -1169.6], [396.2, -1168.8], [396.4, -1168.6]], top: 16.42 }
    ],
    roofs: [],
    outline: [[394.6, -1166.2], [389.8, -1170.5], [393.3, -1175.2], [400.5, -1184.9], [405.3, -1181.3], [403.1, -1178.9], [403.4, -1178.6], [402.3, -1177.4], [401.3, -1176.4], [401.6, -1176.1], [399.9, -1174.1], [399.6, -1173.8], [400, -1173.6], [397.9, -1171.2], [398.2, -1171], [397, -1169.6], [396.2, -1168.8], [396.4, -1168.6]],
    cornice: { out: 0.4, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    doors: [
      { on: [[389.8, -1170.5], [394.6, -1166.2]], s: 3.22, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  }
];
lowerHouses('schiaweg', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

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
 * the ground, its loops apart (a house's annex, a neighbour the batch holds) under their own id
 */
export function groundOutlines(house) {
  // (a house OpenStreetMap does not have registers none: it returns its own colliders, js/schiaweg.js)
  const out = new Map(house.id ? [[house.id, [house.outline]]] : []);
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
  // (the Bobbahnstrasse at the Schiarain, looking south-east down the street at the Schiarain and the chalet blocks)
  bobbahnstrasse: [266, 30.4, -955, 318.5, 33.4, -925.9],
  // (the Schiaweg below the Cresta, looking north-east at the New Apostolic Church and the Cresta Sun)
  church: [475, 1.1, -745, 513.2, 4.1, -768.9],
  // (the Promenade at the new blocks of Promenade 119, looking north-west up the slope)
  promenade: [520, 4.8, -870, 468, 7.8, -900],
  // (the Horlaubenstrasse's bend, looking north-east at the blocks and the Villa Ella)
  horlaubenstrasse: [300, 28, -1072, 352, 32, -1102]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
