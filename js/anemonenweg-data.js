// The small houses along the Edenstrasse, the Oberwiesstrasse, the Edelweissweg, the Anemonenweg and the Obere Strasse in
// Davos Platz, below the Schatzalp (js/anemonenweg.js): the chalets and the small blocks the earlier rounds left between
// their bigger neighbours, the garages and annexes beside them, and the old houses of the Obere Strasse and the Promenade:
// 34 houses OpenStreetMap has and a row of garages it lacks, by hand in one module, each its surveyed volumes, its
// roofs and its look. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Where one batch holds two footprints
// OpenStreetMap draws apart (Alexander-Spengler-Strasse 2 and its wing and annex, Grüenistrasse 6 and its wing, the house
// Läckerli's two, Oberwiesstrasse 10 and 10a, Obere Strasse 6 and 6b), the house takes both: the neighbour's footprint gets
// no walls of its own. Names, years and storeys from the Swiss building register.
// Photographs: Mapillary's street views of 2014–2015 on the Promenade show the staff house at Promenade 20 (dark timber
// over a white ground floor); one web search for each named house (Läckerli, Gauschla, the Heidi Chalet, Andrea, Pintga,
// Legföhre, Saxifraga, Barth Casa, Randulina, the Sursés chalet) and for Oberwiesstrasse 24 found only other houses. All
// the others are built in their street's style, and each house's note says what is guessed.
// The quarter: chalets of white render under dark gabled roofs with logs or boards on their top storeys up the steep
// Edenstrasse and Oberwiesstrasse, small flat-roofed blocks of the 1950s–90s in pale render stepping down the slope, the
// white new houses of 2006–2014 with dark frames, the old houses of about 1900 on the Obere Strasse under slate roofs.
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
    // A house of two storeys over the slope (Alexander-Spengler-Strasse 2) under a flat roof of 44.4, its low east wing of
    // 41.5 and a small west annex of 43.8, all in batch 4 of 11/1742/1006, which also holds the two footprints
    // OpenStreetMap draws apart for the wing and the annex (w1530028805, w1530028804). No photograph found (a web search
    // for its name or address showed other houses): pale yellow render, green shutters, white balconies with brown boards
    // to the south-east are guessed.
    id: 'w127671906', name: 'the house at Alexander-Spengler-Strasse 2',
    exclude: [{ x: -1087.1, z: 403.3, r: 3 }],
    floor: 35.32, storey: 2.91, base: 34.27, colour: C.paleYellow, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1530028805', 'w1530028804'],
    parts: [
      { ring: [[-1080.12, 402.46], [-1076.44, 404.84], [-1073.37, 400.1], [-1084.38, 392.98], [-1086.92, 396.9], [-1079.59, 401.65]], top: 41.51 },
      { ring: [[-1095.62, 407.04], [-1096.76, 406.2], [-1100.76, 411.67], [-1097.53, 414.02], [-1095.5, 411.24], [-1097.5, 409.94]], top: 43.8 },
      { ring: [[-1083.28, 407.36], [-1079.59, 401.65], [-1087.2, 396.72], [-1088.06, 398.05], [-1089.29, 397.26], [-1097.5, 409.94], [-1091.59, 413.76], [-1086.22, 405.46]], top: 44.35 }
    ],
    roofs: [],
    outline: [[-1083.28, 407.36], [-1080.12, 402.46], [-1076.44, 404.84], [-1073.37, 400.1], [-1084.38, 392.98], [-1086.92, 396.9], [-1087.2, 396.72], [-1088.06, 398.05], [-1089.29, 397.26], [-1095.62, 407.04], [-1096.76, 406.2], [-1100.76, 411.67], [-1097.53, 414.02], [-1095.5, 411.24], [-1091.59, 413.76], [-1086.22, 405.46]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[-1091.59, 413.76], [-1086.22, 405.46]], s0: 3.25, s1: 9.25, floors: [38.23], depth: 1.3, rail: 'timberWhite' },
      { on: [[-1091.59, 413.76], [-1086.22, 405.46]], s0: 0.5, s1: 9.25, floors: [41.14], depth: 1.3, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[-1096.76, 406.2], [-1100.76, 411.67]], s: 3.39, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house of two storeys (Grüenistrasse 6) under a flat roof of 27.3 with two low wings of 24.5 (batch 1 of
    // 11/1742/1004; the east wing is the footprint OpenStreetMap draws apart, w1530028807). No photograph found (a web
    // search for its name or address showed other houses): white render, brown shutters and a timber balcony to the
    // south-west are guessed.
    id: 'w123385345', name: 'the house at Grüenistrasse 6',
    exclude: [{ x: -1062.2, z: 527.1, r: 3 }],
    floor: 18.51, storey: 2.83, base: 17.46, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1530028807'],
    parts: [
      { ring: [[-1071.78, 530.63], [-1070.97, 536.95], [-1064.52, 536.13], [-1065.55, 528.01], [-1066.06, 528.07], [-1065.83, 529.87]], top: 24.5 },
      { ring: [[-1058.74, 519.48], [-1057.86, 526.38], [-1057.53, 526.34], [-1056.58, 527.22], [-1051.49, 526.57], [-1057.77, 519.35]], top: 24.5 },
      { ring: [[-1057.78, 527.02], [-1059, 517.45], [-1073.23, 519.27], [-1071.78, 530.63], [-1065.83, 529.87], [-1066.06, 528.07]], top: 27.3 }
    ],
    roofs: [],
    outline: [[-1057.78, 527.02], [-1057.86, 526.38], [-1057.53, 526.34], [-1056.58, 527.22], [-1051.49, 526.57], [-1057.77, 519.35], [-1058.74, 519.48], [-1059, 517.45], [-1073.23, 519.27], [-1070.97, 536.95], [-1064.52, 536.13], [-1065.55, 528.01]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[-1073.23, 519.27], [-1071.78, 530.63]], s0: 0.5, s1: 10.75, floors: [24.17], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-1056.58, 527.22], [-1051.49, 526.57]], s: 2.57, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The house Läckerli (Edenstrasse 21, two storeys in the register, three down the slope) under flat roofs of 64.6 and
    // its north-west wing of 64.1 (batch 16 of 11/1742/1008, for both footprints OpenStreetMap draws, w1529977476 and
    // w127672007). No photograph found (a web search for its name or address showed other houses): cream render, brown
    // shutters and timber balconies to the south-west are guessed.
    id: 'w1529977476', name: 'the house Läckerli at Edenstrasse 21',
    exclude: [{ x: -1040.7, z: 162.9, r: 3 }],
    floor: 55.78, storey: 2.83, base: 54.73, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w127672007'],
    parts: [
      { ring: [[-1045.1, 164.27], [-1047.87, 163.4], [-1052.11, 169.25], [-1048.24, 172.05], [-1046.32, 169.4], [-1043.68, 171.31], [-1041.68, 168.54], [-1045.96, 165.45]], top: 64.05 },
      { ring: [[-1037.6, 153.91], [-1045.96, 165.45], [-1037.66, 171.46], [-1029.3, 159.92]], top: 64.57 }
    ],
    roofs: [],
    outline: [[-1037.6, 153.91], [-1045.1, 164.27], [-1047.87, 163.4], [-1052.11, 169.25], [-1048.24, 172.05], [-1046.32, 169.4], [-1043.68, 171.31], [-1041.68, 168.55], [-1037.66, 171.46], [-1029.3, 159.92]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[-1052.11, 169.25], [-1048.24, 172.05]], s0: 0.5, s1: 4.25, floors: [61.44], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-1047.87, 163.4], [-1052.11, 169.25]], s: 3.61, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house of three storeys high over the slope below the Edenstrasse (Edenstrasse 20) under a gabled roof of 67.7
    // (batch 6 of 11/1742/1008). No photograph found (a web search for its name or address showed other houses): built as
    // the street's chalets: white render, dark logs on the top storey, green shutters, a carved balcony to the south-east.
    id: 'w127671929', name: 'the house at Edenstrasse 20',
    exclude: [{ x: -1038.7, z: 108.3, r: 3 }],
    floor: 55.7, storey: 3.05, base: 54.65, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 61.8, colour: C.logs },
    parts: [
      { ring: [[-1030.66, 108.49], [-1035.11, 101.15], [-1046.76, 108.21], [-1042.31, 115.55]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1036.31, 67.69, 111.91, -1040.76, 67.69, 104.58, -1048.13, 64.85, 107.88],
        [-1048.13, 64.85, 107.88, -1040.76, 67.69, 104.58, -1041.28, 67.69, 103.72],
        [-1041.28, 67.69, 103.72, -1040.76, 67.69, 104.58, -1034.77, 64.89, 99.78],
        [-1034.77, 64.89, 99.78, -1040.76, 67.69, 104.58, -1029.29, 64.89, 108.82],
        [-1040.76, 67.69, 104.58, -1036.31, 67.69, 111.91, -1029.29, 64.89, 108.82],
        [-1029.29, 64.89, 108.82, -1036.31, 67.69, 111.91, -1035.79, 67.69, 112.77],
        [-1035.79, 67.69, 112.77, -1036.31, 67.69, 111.91, -1042.64, 64.85, 116.92],
        [-1036.31, 67.69, 111.91, -1048.13, 64.85, 107.88, -1042.64, 64.85, 116.92]
      ]
    }],
    outline: [[-1030.66, 108.49], [-1035.11, 101.15], [-1046.76, 108.21], [-1042.31, 115.55]],
    balconies: [
      { on: [[-1042.31, 115.55], [-1030.66, 108.49]], s0: 5.75, s1: 9.25, floors: [58.75], depth: 1.3, rail: 'carved' },
      { on: [[-1042.31, 115.55], [-1030.66, 108.49]], s0: 0.5, s1: 13, floors: [61.8], depth: 1.3, rail: 'carved' },
      { on: [[-1042.31, 115.55], [-1030.66, 108.49]], s0: 6, s1: 8, floors: [64.85], depth: 1.3, rail: 'carved' }
    ],
    doors: [
      { on: [[-1042.31, 115.55], [-1030.66, 108.49]], s: 6.81, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1040.13, 107.35, 68.59]]
  },
  {
    // The house Gauschla (Edenstrasse 19, two storeys in the register, three down the slope) under a flat roof of 64.6
    // (batch 10 of 11/1742/1008). No photograph found (a web search for its name or address showed other houses): pale
    // pink render, white shutters and light metal balconies to the south are guessed.
    id: 'w127671972', name: 'the house Gauschla at Edenstrasse 19',
    exclude: [{ x: -1021, z: 136.9, r: 3 }],
    floor: 56.1, storey: 2.74, base: 55.05, colour: C.palePink, shutters: SHUTTERS.white, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-1025.95, 145.28], [-1023.22, 143.44], [-1022.82, 144.05], [-1011.33, 136.28], [-1016.51, 128.62], [-1030.71, 138.23]], top: 64.63 }
    ],
    roofs: [],
    outline: [[-1025.95, 145.28], [-1023.22, 143.44], [-1022.82, 144.05], [-1011.33, 136.28], [-1016.51, 128.62], [-1030.71, 138.23]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[-1022.82, 144.05], [-1011.33, 136.28]], s0: 0.5, s1: 13.25, floors: [58.84, 61.58], depth: 1.3, rail: 'metal' }
    ],
    doors: [
      { on: [[-1016.51, 128.62], [-1030.71, 138.23]], s: 8.57, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The Heidi Chalet (Oberwiesstrasse 20, three storeys) under a gabled roof of 59.7 (batch 7 of 11/1742/1008). No
    // photograph found (a web search for its name or address showed other houses): a chalet as its name says: white
    // render, dark logs on the top storey and the gable, green shutters, a carved balcony to the south.
    id: 'w127671951', name: 'the Heidi Chalet at Oberwiesstrasse 20',
    exclude: [{ x: -1016.5, z: 189.7, r: 3 }],
    floor: 46.57, storey: 2.78, base: 45.52, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 54.91, colour: C.logs },
    parts: [
      { ring: [[-1012.82, 194.56], [-1010.92, 187.41], [-1020.13, 184.96], [-1022.03, 192.11]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1017.58, 59.7, 194.33, -1017.32, 59.7, 193.37, -1023.26, 57.69, 192.82],
        [-1023.26, 57.69, 192.82, -1017.32, 59.7, 193.37, -1020.84, 57.69, 183.74],
        [-1017.32, 59.7, 193.37, -1015.41, 59.7, 186.22, -1020.84, 57.69, 183.74],
        [-1020.84, 57.69, 183.74, -1015.41, 59.7, 186.22, -1015.16, 59.7, 185.25],
        [-1015.16, 59.7, 185.25, -1015.41, 59.7, 186.22, -1009.69, 57.69, 186.7],
        [-1009.69, 57.69, 186.7, -1015.41, 59.7, 186.22, -1012.12, 57.69, 195.79],
        [-1015.41, 59.7, 186.22, -1017.32, 59.7, 193.37, -1012.12, 57.69, 195.79],
        [-1017.32, 59.7, 193.37, -1017.58, 59.7, 194.33, -1012.12, 57.69, 195.79]
      ]
    }],
    outline: [[-1012.82, 194.56], [-1010.92, 187.41], [-1020.13, 184.96], [-1022.03, 192.11]],
    balconies: [
      { on: [[-1022.03, 192.11], [-1012.82, 194.56]], s0: 2, s1: 9, floors: [49.35], depth: 1.3, rail: 'carved' },
      { on: [[-1022.03, 192.11], [-1012.82, 194.56]], s0: 0.5, s1: 9, floors: [52.13, 54.91], depth: 1.3, rail: 'carved' }
    ],
    doors: [
      { on: [[-1012.82, 194.56], [-1010.92, 187.41]], s: 3.7, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1015.86, 191.38, 60.6]]
  },
  {
    // A house of flats of 1960 (Oberwiesstrasse 24, four storeys) under a flat roof of 53.6 (batch 10 of 11/1742/1007). No
    // photograph found (a web search for its name or address showed other houses): light grey render, brown shutters and
    // metal balconies to the south, as the blocks of its years round it.
    id: 'w127672001', name: 'the flats at Oberwiesstrasse 24',
    exclude: [{ x: -1013.1, z: 231.2, r: 3 }],
    floor: 38.95, storey: 2.87, base: 37.9, colour: C.lightGrey, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-1013.31, 240.32], [-1005.18, 230.78], [-1015.3, 222.16], [-1017.59, 224.84], [-1016.01, 226.18], [-1020.97, 232.01], [-1017.31, 235.13], [-1018.19, 236.16]], top: 53.59 }
    ],
    roofs: [],
    outline: [[-1013.31, 240.32], [-1005.18, 230.78], [-1015.3, 222.16], [-1017.59, 224.84], [-1016.01, 226.18], [-1020.97, 232.01], [-1017.31, 235.13], [-1018.19, 236.16]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[-1013.31, 240.32], [-1005.18, 230.78]], s0: 7.5, s1: 12, floors: [41.82], depth: 1.4, rail: 'metal' },
      { on: [[-1013.31, 240.32], [-1005.18, 230.78]], s0: 0.5, s1: 12, floors: [44.69, 47.56, 50.43], depth: 1.4, rail: 'metal' }
    ],
    doors: [
      { on: [[-1013.31, 240.32], [-1005.18, 230.78]], s: 6.27, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A small house of 2014 (Oberwiesstrasse 16.1) under flat roofs of 56.5 to 57.2 (batch 0 of 11/1742/1008). No
    // photograph found (a web search for its name or address showed other houses): white render, dark frames and larch
    // boards on its top storey, as the new houses of the quarter.
    id: 'w1529977475', name: 'the house at Oberwiesstrasse 16.1',
    exclude: [{ x: -1003.4, z: 153.6, r: 3 }],
    floor: 48.48, storey: 2.73, base: 47.43, colour: C.white, shutters: SHUTTERS.dark, bay: 1.1, plinth: 0.35,
    timber: { from: 53.94, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-1006.7, 151.01], [-1006.76, 156.56], [-1002.68, 149.48], [-1005.8, 149.45]], top: 56.47 },
      { ring: [[-1006.76, 156.56], [-1000.3, 160.02], [-1002.68, 149.48]], top: 56.96 },
      { ring: [[-1000.3, 160.02], [-1000.16, 147.55], [-1002.68, 149.48]], top: 57.15 }
    ],
    roofs: [],
    outline: [[-1006.76, 156.56], [-1000.3, 160.02], [-1000.16, 147.55], [-1002.68, 149.48], [-1005.8, 149.45], [-1006.7, 151.01]],
    cornice: { out: 0.3, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-1000.3, 160.02], [-1000.16, 147.55]], s: 6.24, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // The house Andrea (Oberwiesstrasse 18, three storeys) under a gabled roof of 58.9 (batch 22 of 11/1742/1008). No
    // photograph found (a web search for its name or address showed other houses): broken white render, larch boards on
    // the top storey, brown shutters and a brown roof are guessed.
    id: 'w127671990', name: 'the house Andrea at Oberwiesstrasse 18',
    exclude: [{ x: -1003.6, z: 168.7, r: 3 }],
    floor: 46.83, storey: 2.95, base: 45.78, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 52.73, colour: C.larch },
    parts: [
      { ring: [[-998.37, 170.9], [-998.66, 170.93], [-998.51, 172.22], [-1007.93, 173.3], [-1008.89, 165.04], [-1000.79, 164.11], [-1000.66, 164.94], [-999.07, 164.76]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-1003.75, 56.43, 164.45, -1000.79, 56.43, 164.11, -1003.76, 56.34, 164.29],
        [-1003.76, 56.34, 164.29, -1000.79, 56.43, 164.11, -998.19, 56.34, 163.65],
        [-1004.37, 58.85, 163.52, -1009.99, 55.94, 164.16, -1004.26, 58.85, 164.51],
        [-1004.26, 58.85, 164.51, -1009.99, 55.94, 164.16, -1003.31, 58.85, 172.77],
        [-1009.99, 55.94, 164.16, -1008.81, 55.94, 174.41, -1003.31, 58.85, 172.77],
        [-1008.81, 55.94, 174.41, -1003.19, 58.85, 173.77, -1003.31, 58.85, 172.77],
        [-1004.26, 58.85, 164.51, -1003.31, 58.85, 172.77, -1003.05, 58.36, 167.69],
        [-998.19, 56.34, 163.65, -998.79, 58.36, 167.2, -997.8, 58.36, 167.08],
        [-998.55, 55.62, 171.92, -997.26, 55.62, 171.78, -998.63, 56.03, 171.23],
        [-997.26, 55.62, 171.78, -997.8, 58.36, 167.08, -998.63, 56.03, 171.23],
        [-997.8, 58.36, 167.08, -998.79, 58.36, 167.2, -998.63, 56.03, 171.23],
        [-998.79, 58.36, 167.2, -1003.05, 58.36, 167.69, -998.63, 56.03, 171.23],
        [-1003.05, 58.36, 167.69, -1003.31, 58.85, 172.77, -998.63, 56.03, 171.23],
        [-1003.31, 58.85, 172.77, -1003.19, 58.85, 173.77, -998.63, 56.03, 171.23],
        [-1003.19, 58.85, 173.77, -997.41, 55.45, 173.1, -998.63, 56.03, 171.23],
        [-998.66, 56.03, 170.93, -998.63, 56.03, 171.23, -998.37, 55.86, 170.9],
        [-998.63, 56.03, 171.23, -997.41, 55.45, 173.1, -998.37, 55.86, 170.9],
        [-997.41, 55.45, 173.1, -998.44, 55.45, 164.12, -998.37, 55.86, 170.9],
        [-998.37, 55.86, 170.9, -998.44, 55.45, 164.12, -999.07, 55.86, 164.76],
        [-998.44, 55.45, 164.12, -999.76, 56.22, 164.27, -999.07, 55.86, 164.76],
        [-999.07, 55.86, 164.76, -999.76, 56.22, 164.27, -1000.66, 56.79, 164.94],
        [-1000.66, 56.79, 164.94, -999.76, 56.22, 164.27, -1000.69, 56.8, 164.73],
        [-999.76, 56.22, 164.27, -999.96, 56.26, 163.01, -1000.69, 56.8, 164.73],
        [-999.96, 56.26, 163.01, -1004.37, 58.85, 163.52, -1000.69, 56.8, 164.73],
        [-1004.37, 58.85, 163.52, -1004.26, 58.85, 164.51, -1000.69, 56.8, 164.73],
        [-1004.26, 58.85, 164.51, -1003.05, 58.36, 167.69, -1000.69, 56.8, 164.73],
        [-1003.05, 58.36, 167.69, -998.79, 58.36, 167.2, -1000.69, 56.8, 164.73],
        [-998.79, 58.36, 167.2, -998.19, 56.34, 163.65, -1000.69, 56.8, 164.73],
        [-998.19, 56.34, 163.65, -1000.79, 56.43, 164.11, -1000.69, 56.8, 164.73]
      ]
    }],
    outline: [[-998.37, 170.9], [-998.66, 170.93], [-998.51, 172.22], [-1007.93, 173.3], [-1008.89, 165.04], [-1000.79, 164.11], [-1000.66, 164.94], [-999.07, 164.76]],
    balconies: [
      { on: [[-1007.93, 173.3], [-998.51, 172.22]], s0: 0.5, s1: 8.75, floors: [49.78, 52.73], depth: 1.3, rail: 'timberWhite' },
      { on: [[-1007.93, 173.3], [-998.51, 172.22]], s0: 3.5, s1: 5.75, floors: [55.68], depth: 1.3, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[-998.37, 170.9], [-999.07, 164.76]], s: 3.09, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1004.85, 167.21, 59.75]]
  },
  {
    // The house Pintga (Oberwiesstrasse 22, three storeys) under a steep gabled roof of 54.7 (batch 0 of 11/1742/1007). No
    // photograph found (a web search for its name or address showed other houses): cream render, dark logs on the top
    // storey, green shutters and a carved balcony to the south are guessed.
    id: 'w127671935', name: 'the house Pintga at Oberwiesstrasse 22',
    exclude: [{ x: -996.9, z: 200.5, r: 3 }],
    floor: 41.27, storey: 3.23, base: 40.22, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 47.73, colour: C.logs },
    parts: [
      { ring: [[-997.64, 194.64], [-1002.45, 202.87], [-996.19, 206.53], [-991.38, 198.3]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-992.53, 54.74, 203.25, -993.82, 54.74, 202.49, -995.65, 50.35, 208.58],
        [-993.82, 54.74, 202.49, -1000.09, 54.74, 198.83, -995.65, 50.35, 208.58],
        [-995.65, 50.35, 208.58, -1000.09, 54.74, 198.83, -1004.5, 50.35, 203.41],
        [-1004.5, 50.35, 203.41, -1000.09, 54.74, 198.83, -1001.38, 54.74, 198.07],
        [-1001.38, 54.74, 198.07, -1000.09, 54.74, 198.83, -998.17, 50.24, 192.58],
        [-998.17, 50.24, 192.58, -1000.09, 54.74, 198.83, -989.32, 50.24, 197.76],
        [-1000.09, 54.74, 198.83, -993.82, 54.74, 202.49, -989.32, 50.24, 197.76],
        [-993.82, 54.74, 202.49, -992.53, 54.74, 203.25, -989.32, 50.24, 197.76]
      ]
    }],
    outline: [[-997.64, 194.64], [-1002.45, 202.87], [-996.19, 206.53], [-991.38, 198.3]],
    balconies: [
      { on: [[-1002.45, 202.87], [-996.19, 206.53]], s0: 1.75, s1: 6.75, floors: [44.5], depth: 1.3, rail: 'carved' },
      { on: [[-1002.45, 202.87], [-996.19, 206.53]], s0: 0.5, s1: 6.75, floors: [47.73], depth: 1.3, rail: 'carved' }
    ],
    doors: [
      { on: [[-991.38, 198.3], [-997.64, 194.64]], s: 3.63, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-995.17, 200.66, 55.64]]
  },
  {
    // The house Kaufmann (Oberwiesstrasse 16, of about 1900, two storeys in the register, three down the slope) under a
    // flat roof of 57.7 and its south annex of 54.4 (batches 13 and 8 of 11/1742/1008). No photograph found (a web search
    // for its name or address showed other houses): ochre render, green shutters, dark eaves and a timber balcony to the
    // south-east are guessed.
    id: 'w127671989', name: 'the house Kaufmann at Oberwiesstrasse 16',
    exclude: [{ x: -995, z: 142.1, r: 3 }, { x: -994.2, z: 149.5, r: 3 }],
    floor: 48.79, storey: 2.86, base: 47.74, colour: C.ochre, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-988.87, 136.77], [-1000.85, 136.34], [-1001.25, 147.51], [-989.27, 147.94]], top: 57.67 },
      { ring: [[-998.48, 147.61], [-998.61, 151.14], [-989.99, 151.45], [-989.86, 147.92]], top: 54.4 }
    ],
    roofs: [],
    outline: [[-988.87, 136.77], [-1000.85, 136.34], [-1001.25, 147.51], [-998.48, 147.61], [-998.61, 151.14], [-989.99, 151.45], [-989.86, 147.92], [-989.27, 147.94]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[-989.27, 147.94], [-988.87, 136.77]], s0: 0.5, s1: 10.5, floors: [51.65, 54.51], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-989.99, 151.45], [-989.86, 147.92]], s: 1.77, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house of flats of 1995 (Anemonenweg 3, four storeys) under a flat roof of 21.1, stepping down the slope to roofs
    // of 18.0 and 12.1 (batch 4 of 11/1742/1004). No photograph found (a web search for its name or address showed other
    // houses): a blush render, brown shutters and white balconies with brown boards to the south-east are guessed.
    id: 'w123384797', name: 'the flats at Anemonenweg 3',
    exclude: [{ x: -983.6, z: 559.1, r: 3 }],
    floor: 6.61, storey: 2.84, base: 5.56, colour: C.blush, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-978.77, 560.15], [-977.47, 558.2], [-976.59, 558.78], [-974.52, 555.68], [-984.64, 548.94], [-985.92, 550.86], [-984.71, 551.66], [-984.6, 551.5], [-976.81, 556.68], [-979.01, 559.99]], top: 12.14 },
      { ring: [[-987.83, 563], [-989.57, 565.61], [-990.17, 565.21], [-990.72, 566.05], [-985.65, 569.42], [-983.35, 565.98]], top: 18.01 },
      { ring: [[-983.1, 566.14], [-976.81, 556.68], [-984.6, 551.5], [-992.63, 563.57], [-989.57, 565.61], [-987.83, 563]], top: 21.09 }
    ],
    roofs: [],
    outline: [[-983.1, 566.14], [-979.01, 559.99], [-978.77, 560.15], [-977.47, 558.2], [-976.59, 558.78], [-974.52, 555.68], [-984.64, 548.94], [-985.92, 550.86], [-984.71, 551.66], [-992.63, 563.57], [-990.17, 565.21], [-990.72, 566.05], [-985.65, 569.42], [-983.35, 565.98]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[-983.1, 566.14], [-976.81, 556.68]], s0: 0.5, s1: 9.5, floors: [9.45, 12.29], depth: 1.4, rail: 'timberWhite' },
      { on: [[-983.1, 566.14], [-976.81, 556.68]], s0: 0.5, s1: 10.75, floors: [15.13, 17.97], depth: 1.4, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[-992.63, 563.57], [-989.57, 565.61]], s: 1.84, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A garage of 2019 (Oberwiesstrasse 14.1) under a low gabled roof of 50.1 (batch 5 of 11/1742/1008). No photograph
    // found (a web search for its name or address showed other houses): larch boards, a brown roof and a timber door to
    // the lane are guessed.
    id: 'w127671973', name: 'the garage at Oberwiesstrasse 14.1',
    exclude: [{ x: -980.9, z: 187.5, r: 3 }],
    floor: 43.75, storey: 2.65, base: 42.7, colour: C.freshLarch, shutters: SHUTTERS.none, bay: 1.3, plinth: 0.35,
    winUpTo: 46.4,
    parts: [
      { ring: [[-980.6, 191.81], [-976.67, 186.62], [-981.19, 183.2], [-985.12, 188.39]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-983.32, 50.13, 190.39, -983.01, 50.13, 189.99, -985.82, 49.23, 188.49],
        [-985.82, 49.23, 188.49, -983.01, 50.13, 189.99, -981.29, 49.23, 182.5],
        [-983.01, 50.13, 189.99, -979.08, 50.13, 184.8, -981.29, 49.23, 182.5],
        [-981.29, 49.23, 182.5, -979.08, 50.13, 184.8, -978.78, 50.13, 184.4],
        [-978.78, 50.13, 184.4, -979.08, 50.13, 184.8, -975.97, 49.23, 186.53],
        [-975.97, 49.23, 186.53, -979.08, 50.13, 184.8, -980.51, 49.23, 192.51],
        [-979.08, 50.13, 184.8, -983.01, 50.13, 189.99, -980.51, 49.23, 192.51],
        [-983.01, 50.13, 189.99, -983.32, 50.13, 190.39, -980.51, 49.23, 192.51]
      ]
    }],
    outline: [[-980.6, 191.81], [-976.67, 186.62], [-981.19, 183.2], [-985.12, 188.39]],
    doors: [
      { on: [[-980.6, 191.81], [-976.67, 186.62]], s: 3.26, w: 2.8, colour: [0.3, 0.2, 0.11], garage: true }
    ]
  },
  {
    // A low building of 1950 (Obere Strasse 5.1) under a flat roof of 14.2 (batch 8 of 11/1742/1004). No photograph found
    // (a web search for its name or address showed other houses): grey render and a garage door to the lane are guessed.
    id: 'w123384804', name: 'the garages at Obere Strasse 5.1',
    exclude: [{ x: -976.3, z: 545, r: 3 }],
    floor: 8.58, storey: 2.66, base: 7.53, colour: C.lightGrey, shutters: SHUTTERS.none, bay: 1.3, plinth: 0.35,
    winUpTo: 11.24,
    parts: [
      { ring: [[-980.99, 546.5], [-975.73, 549.85], [-971.72, 543.55], [-976.97, 540.2]], top: 14.19 }
    ],
    roofs: [],
    outline: [[-980.99, 546.5], [-975.73, 549.85], [-971.72, 543.55], [-976.97, 540.2]],
    cornice: { out: 0.25, thick: 0.2, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-976.97, 540.2], [-980.99, 546.5]], s: 3.74, w: 2.8, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  },
  {
    // A house of 1962 (Edenstrasse 14, two storeys in the register, three down the slope) under a gabled roof of 58.5
    // (batch 5 of 11/1742/1009). No photograph found (a web search for its name or address showed other houses): white
    // render, brown boards on the top storey, brown shutters and a timber balcony to the south are guessed.
    id: 'w127672013', name: 'the house at Edenstrasse 14',
    exclude: [{ x: -976.1, z: 80.5, r: 3 }],
    floor: 46.99, storey: 3.05, base: 45.94, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 53.09, colour: C.larch },
    parts: [
      { ring: [[-969.43, 80.63], [-971.77, 74.2], [-980.57, 77.4], [-979.67, 79.93], [-982.85, 81.09], [-980.76, 86.83], [-971.41, 83.43], [-972.12, 81.61]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-981.21, 57.39, 77.1, -977.8, 58.46, 76.39, -977.97, 58.46, 75.92],
        [-977.97, 58.46, 75.92, -977.8, 58.46, 76.39, -971.48, 56.34, 73.56],
        [-968.79, 56.34, 80.93, -971.48, 56.34, 73.56, -971.47, 57.21, 81.9],
        [-971.48, 56.34, 73.56, -977.8, 58.46, 76.39, -971.47, 57.21, 81.9],
        [-977.8, 58.46, 76.39, -974.79, 58.46, 84.66, -971.47, 57.21, 81.9],
        [-971.47, 57.21, 81.9, -974.79, 58.46, 84.66, -970.76, 57.2, 83.72],
        [-970.76, 57.2, 83.72, -974.79, 58.46, 84.66, -974.62, 58.46, 85.13],
        [-974.62, 58.46, 85.13, -974.79, 58.46, 84.66, -981.05, 56.34, 87.47],
        [-983.49, 56.34, 80.79, -981.05, 56.34, 87.47, -980.31, 57.39, 79.63],
        [-981.05, 56.34, 87.47, -974.79, 58.46, 84.66, -980.31, 57.39, 79.63],
        [-974.79, 58.46, 84.66, -977.8, 58.46, 76.39, -980.31, 57.39, 79.63],
        [-977.8, 58.46, 76.39, -981.21, 57.39, 77.1, -980.31, 57.39, 79.63]
      ]
    }],
    outline: [[-969.43, 80.63], [-971.77, 74.2], [-980.57, 77.4], [-979.67, 79.93], [-982.85, 81.09], [-980.76, 86.83], [-971.41, 83.43], [-972.12, 81.61]],
    balconies: [
      { on: [[-980.76, 86.83], [-971.41, 83.43]], s0: 1, s1: 9.25, floors: [50.04], depth: 1.3, rail: 'timber' },
      { on: [[-980.76, 86.83], [-971.41, 83.43]], s0: 0.5, s1: 9.25, floors: [53.09], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-980.76, 86.83], [-971.41, 83.43]], s: 4.97, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-977.64, 79.45, 59.36]]
  },
  {
    // A house of two storeys (Oberwiesstrasse 14, three down the slope) under a flat roof of 52.8 (batch 3 of
    // 11/1742/1008). No photograph found (a web search for its name or address showed other houses): pale cream render,
    // green shutters and timber balconies to the south are guessed.
    id: 'w127671991', name: 'the house at Oberwiesstrasse 14',
    exclude: [{ x: -972.7, z: 156.6, r: 3 }],
    floor: 43.78, storey: 2.91, base: 42.73, colour: C.paleCream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-972.57, 162.08], [-966.8, 163.84], [-963.82, 154.08], [-979.19, 149.39], [-981.66, 157.49], [-972.07, 160.42]], top: 52.82 }
    ],
    roofs: [],
    outline: [[-972.57, 162.08], [-966.8, 163.84], [-963.82, 154.08], [-979.19, 149.39], [-981.66, 157.49], [-972.07, 160.42]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[-981.66, 157.49], [-972.07, 160.42]], s0: 5.75, s1: 9.5, floors: [46.69], depth: 1.3, rail: 'timber' },
      { on: [[-981.66, 157.49], [-972.07, 160.42]], s0: 0.5, s1: 9.5, floors: [49.6], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-966.8, 163.84], [-963.82, 154.08]], s: 5.1, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house of two storeys (Edenstrasse 15) under two gabled roofs of 53.9 and 53.1 (batches 9 and 2 of 11/1742/1008).
    // No photograph found (a web search for its name or address showed other houses): white render, dark logs on the top
    // storey, green shutters and a carved balcony to the south.
    id: 'w127671997', name: 'the house at Edenstrasse 15',
    exclude: [{ x: -971.7, z: 128.4, r: 3 }, { x: -969.3, z: 133.1, r: 3 }],
    floor: 44.06, storey: 2.65, base: 43.01, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 49.36, colour: C.logs },
    parts: [
      { ring: [[-969.5, 131.27], [-976.74, 131.88], [-977.25, 125.85], [-966.47, 124.95], [-966.11, 129.35]], roof: 0 },
      { ring: [[-966.1, 129.35], [-965.52, 136.38], [-972.64, 136.97], [-973.09, 131.57]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-965.42, 51.59, 128.54, -965.79, 51.59, 124.14, -966.17, 51.88, 128.6],
        [-965.79, 51.59, 124.14, -971.8, 53.91, 125.39, -966.17, 51.88, 128.6],
        [-966.11, 51.88, 129.35, -966.17, 51.88, 128.6, -969.63, 53.22, 129.65],
        [-966.17, 51.88, 128.6, -971.8, 53.91, 125.39, -969.63, 53.22, 129.65],
        [-971.8, 53.91, 125.39, -971.3, 53.91, 131.42, -969.63, 53.22, 129.65],
        [-969.63, 53.22, 129.65, -971.3, 53.91, 131.42, -969.5, 53.22, 131.27],
        [-969.5, 53.22, 131.27, -971.3, 53.91, 131.42, -969.43, 53.22, 132.02],
        [-969.43, 53.22, 132.02, -971.3, 53.91, 131.42, -971.23, 53.91, 132.17],
        [-971.23, 53.91, 132.17, -971.3, 53.91, 131.42, -977.43, 51.75, 132.69],
        [-971.3, 53.91, 131.42, -971.8, 53.91, 125.39, -977.43, 51.75, 132.69],
        [-977.43, 51.75, 132.69, -971.8, 53.91, 125.39, -978.06, 51.75, 125.16],
        [-978.06, 51.75, 125.16, -971.8, 53.91, 125.39, -971.86, 53.91, 124.64],
        [-971.8, 53.91, 125.39, -965.79, 51.59, 124.14, -971.86, 53.91, 124.64]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-969.04, 53.09, 136.68, -969.43, 53.09, 132.02, -971.44, 52.46, 131.44],
        [-971.44, 52.46, 131.44, -969.43, 53.09, 132.02, -971.31, 52.5, 131.43],
        [-971.31, 52.5, 131.43, -969.43, 53.09, 132.02, -969.5, 53.09, 131.27],
        [-969.63, 53.09, 129.65, -969.5, 53.09, 131.27, -966.11, 51.75, 129.35],
        [-966.17, 51.75, 128.6, -966.11, 51.75, 129.35, -965.42, 51.46, 128.54],
        [-965.42, 51.46, 128.54, -966.11, 51.75, 129.35, -965.16, 51.46, 131.66],
        [-966.11, 51.75, 129.35, -969.5, 53.09, 131.27, -965.16, 51.46, 131.66],
        [-969.5, 53.09, 131.27, -969.43, 53.09, 132.02, -965.16, 51.46, 131.66],
        [-969.43, 53.09, 132.02, -969.04, 53.09, 136.68, -965.16, 51.46, 131.66],
        [-965.16, 51.46, 131.66, -969.04, 53.09, 136.68, -964.71, 51.46, 137.06],
        [-964.71, 51.46, 137.06, -969.04, 53.09, 136.68, -968.98, 53.09, 137.42],
        [-968.98, 53.09, 137.42, -969.04, 53.09, 136.68, -973.32, 51.68, 137.78],
        [-969.04, 53.09, 136.68, -971.44, 52.46, 131.44, -973.32, 51.68, 137.78],
        [-971.44, 52.46, 131.44, -973.09, 51.93, 131.57, -973.32, 51.68, 137.78],
        [-973.09, 51.93, 131.57, -973.84, 51.68, 131.64, -973.32, 51.68, 137.78]
      ]
    }],
    outline: [[-966.47, 124.95], [-977.25, 125.85], [-976.74, 131.88], [-973.09, 131.57], [-972.64, 136.97], [-965.52, 136.38]],
    balconies: [
      { on: [[-976.74, 131.88], [-969.5, 131.27]], s0: 0.5, s1: 3.5, floors: [49.36], depth: 1.3, rail: 'carved' }
    ],
    doors: [
      { on: [[-966.11, 129.35], [-966.47, 124.95]], s: 2.21, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-970.3, 132.44, 53.99]]
  },
  {
    // The house of flats Legföhre (Edenstrasse 13, of 1960, two storeys) under gabled roofs of 55.9 and 56.4 (batches 23
    // and 19 of 11/1742/1008). No photograph found (a web search for its name or address showed other houses): cream
    // render, larch boards on the top storey, brown shutters and a brown roof are guessed.
    id: 'w127671928', name: 'the house Legföhre at Edenstrasse 13',
    exclude: [{ x: -962.2, z: 107.9, r: 3 }, { x: -959.8, z: 107.8, r: 3 }],
    floor: 44.48, storey: 2.91, base: 43.43, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 50.3, colour: C.larch },
    parts: [
      { ring: [[-968.72, 104.24], [-956.32, 103.44], [-955.92, 104.44], [-955.52, 110.24], [-955.92, 111.64], [-968.12, 112.44]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-962.21, 55.9, 112.7, -962.26, 55.9, 111.96, -968.73, 53.34, 113.11],
        [-962.8, 55.9, 103.27, -969.32, 53.34, 103.68, -962.75, 55.9, 104.02],
        [-962.75, 55.9, 104.02, -969.32, 53.34, 103.68, -963.59, 55.5, 106.89],
        [-963.59, 55.5, 106.89, -969.32, 53.34, 103.68, -963.45, 55.5, 109.15],
        [-969.32, 53.34, 103.68, -968.73, 53.34, 113.11, -963.45, 55.5, 109.15],
        [-968.73, 53.34, 113.11, -962.26, 55.9, 111.96, -963.45, 55.5, 109.15],
        [-963.45, 55.5, 109.15, -962.26, 55.9, 111.96, -962.5, 55.9, 108.07],
        [-962.5, 55.9, 108.07, -962.26, 55.9, 111.96, -959.49, 54.87, 110.49],
        [-962.26, 55.9, 111.96, -962.21, 55.9, 112.7, -959.49, 54.87, 110.49],
        [-962.21, 55.9, 112.7, -955.2, 53.37, 112.27, -959.49, 54.87, 110.49],
        [-959.49, 54.87, 110.49, -955.2, 53.37, 112.27, -956.08, 53.64, 110.28],
        [-956.08, 53.64, 110.28, -955.2, 53.37, 112.27, -956.02, 53.61, 110.28],
        [-956.02, 53.61, 110.28, -955.2, 53.37, 112.27, -956.35, 53.62, 105.06],
        [-955.2, 53.37, 112.27, -955.79, 53.37, 102.84, -956.35, 53.62, 105.06],
        [-956.35, 53.62, 105.06, -955.79, 53.37, 102.84, -956.41, 53.64, 105.06],
        [-956.41, 53.64, 105.06, -955.79, 53.37, 102.84, -959.92, 54.91, 105.28],
        [-955.79, 53.37, 102.84, -962.8, 55.9, 103.27, -959.92, 54.91, 105.28],
        [-962.8, 55.9, 103.27, -962.75, 55.9, 104.02, -959.92, 54.91, 105.28],
        [-959.92, 54.91, 105.28, -962.75, 55.9, 104.02, -962.52, 55.9, 107.75],
        [-962.75, 55.9, 104.02, -963.59, 55.5, 106.89, -962.52, 55.9, 107.75],
        [-958.34, 54.87, 111.42, -956.19, 56.36, 107.51, -959.49, 55.27, 110.49],
        [-959.49, 55.27, 110.49, -956.19, 56.36, 107.51, -962.5, 56.3, 108.07],
        [-956.19, 56.36, 107.51, -963.53, 56.36, 107.97, -962.5, 56.3, 108.07],
        [-962.5, 56.3, 108.07, -963.53, 56.36, 107.97, -963.45, 55.9, 109.15],
        [-964.39, 55.5, 110.2, -963.45, 55.9, 109.15, -964.53, 56.36, 108.03],
        [-963.45, 55.9, 109.15, -963.53, 56.36, 107.97, -964.53, 56.36, 108.03],
        [-964.65, 55.5, 106.04, -964.53, 56.36, 108.03, -963.59, 55.9, 106.89],
        [-964.53, 56.36, 108.03, -963.53, 56.36, 107.97, -963.59, 55.9, 106.89],
        [-963.59, 55.9, 106.89, -963.53, 56.36, 107.97, -962.52, 56.3, 107.75],
        [-963.53, 56.36, 107.97, -956.19, 56.36, 107.51, -962.52, 56.3, 107.75],
        [-962.52, 56.3, 107.75, -956.19, 56.36, 107.51, -959.92, 55.3, 105.28],
        [-959.92, 55.3, 105.28, -956.19, 56.36, 107.51, -958.79, 54.87, 104.21],
        [-958.79, 54.87, 104.21, -956.19, 56.36, 107.51, -955.41, 54.87, 104],
        [-955.41, 54.87, 104, -956.19, 56.36, 107.51, -955.2, 56.36, 107.45],
        [-955.2, 56.36, 107.45, -956.19, 56.36, 107.51, -954.96, 54.87, 111.21],
        [-956.19, 56.36, 107.51, -958.34, 54.87, 111.42, -954.96, 54.87, 111.21]
      ]
    }],
    steps: [
      [-963.53, 56.36, 107.97, -963.59, 55.9, 106.89, -963.45, 55.9, 109.15]
    ],
    outline: [[-968.72, 104.24], [-956.32, 103.44], [-955.92, 104.44], [-955.52, 110.24], [-955.92, 111.64], [-968.12, 112.44]],
    balconies: [
      { on: [[-968.12, 112.44], [-955.92, 111.64]], s0: 0.5, s1: 11.5, floors: [47.39, 50.3], depth: 1.3, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[-956.32, 103.44], [-968.72, 104.24]], s: 6.21, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-961.21, 108.73, 57.26]]
  },
  {
    // A house of 2013 (Obere Strasse 7, two storeys) under a flat roof of 15.0 (batch 12 of 11/1742/1005). No photograph
    // found (a web search for its name or address showed other houses): white render, dark frames, larch on the top storey
    // and a glass balcony to the south, as the new houses of its years.
    id: 'w123384809', name: 'the house at Obere Strasse 7',
    exclude: [{ x: -955.5, z: 517, r: 3 }],
    floor: 7.2, storey: 2.65, base: 6.15, colour: C.white, shutters: SHUTTERS.dark, bay: 1.1, plinth: 0.35,
    timber: { from: 12.5, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-957.81, 511.38], [-961.56, 517.42], [-953.17, 522.62], [-949.42, 516.59]], top: 15 }
    ],
    roofs: [],
    outline: [[-957.81, 511.38], [-961.56, 517.42], [-953.17, 522.62], [-949.42, 516.59]],
    cornice: { out: 0.3, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[-961.56, 517.42], [-953.17, 522.62]], s0: 1.25, s1: 9.25, floors: [9.85], depth: 1.5, rail: 'glass' },
      { on: [[-961.56, 517.42], [-953.17, 522.62]], s0: 0.5, s1: 9.25, floors: [12.5], depth: 1.5, rail: 'glass' }
    ],
    doors: [
      { on: [[-953.17, 522.62], [-949.42, 516.59]], s: 3.55, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A house of flats of about 1900 (Edenstrasse 12, three storeys) under a gabled roof of 56.9 and its low annex to the
    // north of 55.6 (batches 4 and 0 of 11/1742/1009). No photograph found (a web search for its name or address showed
    // other houses): pale yellow render, green shutters, a slate roof and a timber balcony to the south, as the town's
    // houses of its years.
    id: 'w127671938', name: 'the house at Edenstrasse 12',
    exclude: [{ x: -954.5, z: 82, r: 3 }, { x: -956.9, z: 76, r: 3 }],
    floor: 45.15, storey: 2.99, base: 44.1, colour: C.paleYellow, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-960.92, 77.81], [-960.58, 86.79], [-948.14, 86.32], [-948.48, 77.35]], roof: 0 },
      { ring: [[-953.35, 74.22], [-960.55, 74.49], [-960.43, 77.79], [-953.23, 77.52]], top: 55.61 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-962.47, 54.15, 76.37, -954.74, 56.92, 77.58, -954.8, 56.92, 76.08],
        [-954.8, 56.92, 76.08, -954.74, 56.92, 77.58, -947.04, 53.91, 75.79],
        [-954.74, 56.92, 77.58, -954.41, 56.92, 86.56, -947.04, 53.91, 75.79],
        [-947.04, 53.91, 75.79, -954.41, 56.92, 86.56, -946.59, 53.91, 87.77],
        [-946.59, 53.91, 87.77, -954.41, 56.92, 86.56, -954.35, 56.92, 88.06],
        [-954.35, 56.92, 88.06, -954.41, 56.92, 86.56, -962.02, 54.15, 88.34],
        [-954.41, 56.92, 86.56, -954.74, 56.92, 77.58, -962.02, 54.15, 88.34],
        [-954.74, 56.92, 77.58, -962.47, 54.15, 76.37, -962.02, 54.15, 88.34]
      ]
    }],
    outline: [[-960.92, 77.81], [-960.58, 86.79], [-948.14, 86.32], [-948.48, 77.35], [-953.23, 77.53], [-953.35, 74.22], [-960.55, 74.49], [-960.43, 77.79]],
    balconies: [
      { on: [[-960.58, 86.79], [-948.14, 86.32]], s0: 0.5, s1: 11.75, floors: [48.14, 51.13], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-960.58, 86.79], [-948.14, 86.32]], s: 6.22, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-955.54, 80.31, 57.82]]
  },
  {
    // The houses at Oberwiesstrasse 10a (2006) and 10, stepping down the slope under flat roofs of 43.1, 40.1 and 34.3
    // (batch 9 of 11/1742/1007, for both footprints OpenStreetMap draws, w127671900 and w1529977471). No photograph found
    // (a web search for its name or address showed other houses): white render, dark frames and glass balconies to the
    // south are guessed.
    id: 'w127671900', name: 'the houses at Oberwiesstrasse 10 and 10a',
    exclude: [{ x: -941.8, z: 234, r: 3 }],
    floor: 29.89, storey: 3.3, base: 28.84, colour: C.white, shutters: SHUTTERS.dark, bay: 1.1, plinth: 0.35,
    also: ['w1529977471'],
    modern: true,
    parts: [
      { ring: [[-949.88, 237.67], [-955.71, 245.41], [-949.39, 250.17], [-941.67, 239.92], [-942.29, 239.45], [-944.18, 241.96]], top: 34.25 },
      { ring: [[-939.68, 224.81], [-940.76, 223.99], [-950.64, 237.1], [-944.18, 241.96], [-935.48, 230.41], [-941.03, 227.01]], top: 40.11 },
      { ring: [[-930.14, 221.09], [-935.43, 217.86], [-941.03, 227.01], [-932.65, 232.14], [-927.87, 224.33], [-930.96, 222.43]], top: 43.11 }
    ],
    roofs: [],
    outline: [[-939.68, 224.81], [-940.76, 223.99], [-950.64, 237.1], [-949.88, 237.67], [-955.71, 245.41], [-949.39, 250.17], [-941.67, 239.92], [-942.29, 239.45], [-935.48, 230.41], [-932.65, 232.14], [-927.87, 224.33], [-930.96, 222.43], [-930.14, 221.09], [-935.43, 217.86]],
    cornice: { out: 0.35, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[-944.18, 241.96], [-935.48, 230.41]], s0: 3.25, s1: 9.5, floors: [33.19], depth: 1.6, rail: 'glass' },
      { on: [[-944.18, 241.96], [-935.48, 230.41]], s0: 0.5, s1: 13.75, floors: [36.49], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[-955.71, 245.41], [-949.39, 250.17]], s: 3.96, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A small building with no address (OpenStreetMap w1529977472) west of the house at Edelweissweg 1 under a gabled roof
    // of 42.0 and a flat one of 41.1 (batches 11 and 7 of 11/1742/1007). No photograph found (a web search for its name or
    // address showed other houses): built as a garage of grey rubble render with its door to the Edelweissweg.
    id: 'w1529977472', name: 'the garage by Edelweissweg 1',
    exclude: [{ x: -930.4, z: 200.2, r: 3 }, { x: -932.6, z: 205.3, r: 3 }],
    floor: 33.97, storey: 3.28, base: 32.92, colour: C.stone, shutters: SHUTTERS.none, bay: 1.3, plinth: 0.35,
    winUpTo: 37.25,
    parts: [
      { ring: [[-926.18, 198.85], [-933.08, 195.53], [-934.63, 198.75], [-933.81, 201.21], [-934.24, 202.2], [-928.6, 204.92], [-926.31, 200.17]], roof: 0 },
      { ring: [[-936.7, 206.66], [-930.84, 209.51], [-928.61, 204.91], [-934.24, 202.2], [-933.83, 201.35], [-934.06, 201.24]], top: 41.09 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-928.48, 40.84, 205.25, -927.54, 41.33, 203.3, -928.53, 40.86, 205.09],
        [-926.55, 41.98, 200.68, -927.83, 41.98, 200.06, -928.6, 40.89, 204.92],
        [-928.6, 40.89, 204.92, -927.83, 41.98, 200.06, -929.87, 40.89, 204.31],
        [-929.95, 40.85, 204.47, -929.87, 40.89, 204.31, -934.57, 40.84, 202.32],
        [-934.57, 40.84, 202.32, -929.87, 40.89, 204.31, -934.06, 41.11, 201.24],
        [-929.87, 40.89, 204.31, -927.83, 41.98, 200.06, -934.06, 41.11, 201.24],
        [-927.83, 41.98, 200.06, -933.86, 41.98, 197.16, -934.06, 41.11, 201.24],
        [-934.06, 41.11, 201.24, -933.86, 41.98, 197.16, -934.9, 41.55, 198.73],
        [-934.9, 41.55, 198.73, -933.86, 41.98, 197.16, -934.09, 41.98, 197.05],
        [-934.09, 41.98, 197.05, -933.86, 41.98, 197.16, -933.19, 41.47, 195.19],
        [-933.86, 41.98, 197.16, -927.83, 41.98, 200.06, -933.19, 41.47, 195.19],
        [-933.19, 41.47, 195.19, -927.83, 41.98, 200.06, -926.06, 41.47, 198.62],
        [-926.06, 41.47, 198.62, -927.83, 41.98, 200.06, -926.18, 41.53, 198.85],
        [-926.18, 41.53, 198.85, -927.83, 41.98, 200.06, -926.77, 41.85, 200],
        [-927.83, 41.98, 200.06, -926.55, 41.98, 200.68, -926.77, 41.85, 200],
        [-926.77, 41.85, 200, -926.55, 41.98, 200.68, -926.45, 41.84, 200.1],
        [-926.45, 41.84, 200.1, -926.55, 41.98, 200.68, -926.31, 41.84, 200.17],
        [-926.55, 41.98, 200.68, -926.33, 41.98, 200.79, -926.31, 41.84, 200.17],
        [-926.33, 41.98, 200.79, -926.08, 41.84, 200.27, -926.31, 41.84, 200.17],
        [-929.98, 40.84, 204.53, -929.95, 40.85, 204.47, -934.57, 40.84, 202.32]
      ]
    }],
    outline: [[-926.18, 198.85], [-933.08, 195.53], [-934.63, 198.75], [-933.81, 201.21], [-933.86, 201.33], [-934.06, 201.24], [-936.7, 206.66], [-930.84, 209.51], [-928.6, 204.92], [-926.31, 200.17]],
    doors: [
      { on: [[-926.18, 198.85], [-933.08, 195.53]], s: 3.83, w: 2.6, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  },
  {
    // The house Saxifraga (Edenstrasse 10, two storeys in the register, three down the slope) under a gabled roof of 60.3
    // (batch 9 of 11/1743/1009). No photograph found (a web search for its name or address showed other houses): white
    // render, dark logs on the top storey, green shutters and a carved balcony to the south.
    id: 'w127671963', name: 'the house Saxifraga at Edenstrasse 10',
    exclude: [{ x: -928.1, z: 63.5, r: 3 }],
    floor: 47.33, storey: 3.29, base: 46.28, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 53.91, colour: C.logs },
    parts: [
      { ring: [[-922.67, 68.79], [-921.53, 61.52], [-928.58, 60.42], [-928.33, 59.04], [-933.29, 58.27], [-934.64, 66.92]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-926.49, 60.28, 60.75, -927.63, 60.28, 68.02, -920.68, 57.86, 60.9],
        [-920.68, 57.86, 60.9, -927.63, 60.28, 68.02, -922.05, 57.86, 69.65],
        [-922.05, 57.86, 69.65, -927.63, 60.28, 68.02, -927.74, 60.28, 68.76],
        [-927.74, 60.28, 68.76, -927.63, 60.28, 68.02, -935.5, 57.28, 67.55],
        [-927.46, 59.78, 58.42, -933.91, 57.28, 57.41, -927.71, 59.77, 59.8],
        [-933.91, 57.28, 57.41, -935.5, 57.28, 67.55, -927.71, 59.77, 59.8],
        [-935.5, 57.28, 67.55, -927.63, 60.28, 68.02, -927.71, 59.77, 59.8],
        [-927.63, 60.28, 68.02, -926.49, 60.28, 60.75, -927.71, 59.77, 59.8],
        [-927.71, 59.77, 59.8, -926.49, 60.28, 60.75, -926.37, 60.28, 60.01],
        [-926.49, 60.28, 60.75, -920.68, 57.86, 60.9, -926.37, 60.28, 60.01]
      ]
    }],
    outline: [[-922.67, 68.79], [-921.53, 61.52], [-928.58, 60.42], [-928.33, 59.04], [-933.29, 58.27], [-934.64, 66.92]],
    balconies: [
      { on: [[-934.64, 66.92], [-922.67, 68.79]], s0: 1.5, s1: 11.5, floors: [50.62], depth: 1.3, rail: 'carved' },
      { on: [[-934.64, 66.92], [-922.67, 68.79]], s0: 0.5, s1: 11.5, floors: [53.91], depth: 1.3, rail: 'carved' },
      { on: [[-934.64, 66.92], [-922.67, 68.79]], s0: 5.5, s1: 8.5, floors: [57.2], depth: 1.3, rail: 'carved' }
    ],
    doors: [
      { on: [[-928.33, 59.04], [-933.29, 58.27]], s: 2.51, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-926.37, 65.84, 61.18]]
  },
  {
    // The house Barth Casa (Edelweissweg 1, two storeys) under a gabled roof of 42.3 and its flat-roofed wing of 41.0 to
    // the west (batches 16 and 9 of 11/1743/1007). No photograph found (a web search for its name or address showed other
    // houses): cream render, larch boards on the top storey, brown shutters and a brown roof are guessed.
    id: 'w127672011', name: 'the house Barth Casa at Edelweissweg 1',
    exclude: [{ x: -921.8, z: 196.5, r: 3 }, { x: -928.7, z: 195.8, r: 3 }],
    floor: 31.96, storey: 2.75, base: 30.91, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 37.46, colour: C.larch },
    parts: [
      { ring: [[-920, 203.1], [-914.35, 190.8], [-921.05, 187.65], [-926.77, 200]], roof: 0 },
      { ring: [[-923.37, 192.74], [-928.5, 190.36], [-932.77, 194.23], [-934.1, 197.09], [-933.88, 197.19], [-933.08, 195.53], [-926.18, 198.85]], top: 41 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-916.86, 42.27, 197.05, -917.16, 42.27, 196.91, -921.37, 39.88, 206.42],
        [-929.95, 39.42, 204.47, -929.33, 39.41, 204.84, -929.87, 39.46, 204.31],
        [-929.87, 39.46, 204.31, -929.33, 39.41, 204.84, -928.6, 39.46, 204.92],
        [-928.54, 39.43, 205.09, -927.54, 39.91, 203.3, -928.6, 39.46, 204.92],
        [-928.6, 39.46, 204.92, -927.54, 39.91, 203.3, -926.55, 40.55, 200.68],
        [-927.53, 39.91, 203.29, -921.37, 39.88, 206.42, -926.55, 40.55, 200.68],
        [-921.37, 39.88, 206.42, -917.16, 42.27, 196.91, -926.55, 40.55, 200.68],
        [-917.16, 42.27, 196.91, -923.81, 42.27, 193.7, -926.55, 40.55, 200.68],
        [-926.55, 40.55, 200.68, -923.81, 42.27, 193.7, -927.83, 40.55, 200.06],
        [-927.83, 40.55, 200.06, -923.81, 42.27, 193.7, -924.59, 42.27, 193.33],
        [-924.59, 42.27, 193.33, -923.81, 42.27, 193.7, -921.37, 40.4, 186.65],
        [-921.37, 40.4, 186.65, -923.81, 42.27, 193.7, -913.64, 40.4, 190.38],
        [-923.81, 42.27, 193.7, -917.16, 42.27, 196.91, -913.64, 40.4, 190.38],
        [-917.16, 42.27, 196.91, -916.86, 42.27, 197.05, -913.64, 40.4, 190.38],
        [-929.98, 39.41, 204.53, -929.33, 39.41, 204.84, -929.95, 39.42, 204.47],
        [-929.33, 39.41, 204.84, -928.59, 39.41, 205.2, -928.6, 39.46, 204.92]
      ]
    }],
    outline: [[-920, 203.1], [-914.35, 190.8], [-921.05, 187.65], [-923.4, 192.73], [-928.5, 190.36], [-932.77, 194.23], [-934.1, 197.09], [-933.88, 197.19], [-933.08, 195.53], [-926.23, 198.83], [-926.77, 200]],
    balconies: [
      { on: [[-933.08, 195.53], [-926.18, 198.85]], s0: 0.5, s1: 7, floors: [37.46], depth: 1.3, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[-928.5, 190.36], [-932.77, 194.23]], s: 2.88, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-919.18, 194.94, 43.17]]
  },
  {
    // A house of flats of 1890 (Obere Strasse 15, four storeys down the slope) under hipped roofs of 17.8 with two small
    // gabled heads, and its flat-roofed wing of 12.7 on the north-west (batches 4 and 15 of 11/1743/1005 and 7 of
    // 11/1742/1005). No photograph found (a web search for its name or address showed other houses): broken white render,
    // green shutters and a slate roof, as the old houses of the Obere Strasse.
    id: 'w123384801', name: 'the house at Obere Strasse 15',
    exclude: [{ x: -922.7, z: 484.9, r: 3 }, { x: -918.9, z: 491.4, r: 3 }, { x: -918.7, z: 491.4, r: 3 }],
    floor: 5.36, storey: 2.9, base: 3.21, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-920.56, 475.13], [-929.79, 491.99], [-924.8, 494.73], [-925.11, 492.87], [-921.02, 485.29], [-915.57, 477.86]], top: 12.72 },
      { ring: [[-915.57, 477.86], [-921.02, 485.29], [-919.95, 485.87]], top: 13 },
      { ring: [[-919.64, 489.09], [-918.43, 486.75], [-915.34, 488.35], [-916.56, 490.71]], roof: 0 },
      { ring: [[-918.18, 493.85], [-919.36, 496.14], [-922.45, 494.54], [-921.22, 492.17]], roof: 0 },
      { ring: [[-915.88, 488.07], [-921.02, 485.29], [-925.11, 492.87], [-922.36, 494.36]], roof: 1 },
      { ring: [[-915.34, 488.36], [-912.38, 489.96], [-916.48, 497.53], [-919.3, 496.01]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-919.21, 17.71, 491.8, -921.01, 17.71, 495.29, -918.18, 16.65, 493.85],
        [-918.18, 16.65, 493.85, -921.01, 17.71, 495.29, -917.91, 16.36, 494.41],
        [-917.91, 16.36, 494.41, -921.01, 17.71, 495.29, -919.15, 16.36, 496.81],
        [-919.15, 16.36, 496.81, -921.01, 17.71, 495.29, -921.24, 17.71, 495.73],
        [-921.24, 17.71, 495.73, -921.01, 17.71, 495.29, -923.13, 16.36, 494.76],
        [-923.13, 16.36, 494.76, -921.01, 17.71, 495.29, -921.85, 16.36, 492.28],
        [-921.85, 16.36, 492.28, -921.01, 17.71, 495.29, -921.22, 16.68, 492.17],
        [-921.01, 17.71, 495.29, -919.21, 17.71, 491.8, -921.22, 16.68, 492.17],
        [-918.84, 17.71, 491.09, -916.99, 17.71, 487.5, -919.64, 16.68, 489.09],
        [-919.64, 16.68, 489.09, -916.99, 17.71, 487.5, -919.88, 16.36, 488.48],
        [-919.88, 16.36, 488.48, -916.99, 17.71, 487.5, -918.64, 16.36, 486.08],
        [-918.64, 16.36, 486.08, -916.99, 17.71, 487.5, -916.76, 17.71, 487.06],
        [-916.76, 17.71, 487.06, -916.99, 17.71, 487.5, -914.66, 16.36, 488.14],
        [-914.66, 16.36, 488.14, -916.99, 17.71, 487.5, -915.94, 16.36, 490.61],
        [-915.94, 16.36, 490.61, -916.99, 17.71, 487.5, -916.56, 16.65, 490.71],
        [-916.99, 17.71, 487.5, -918.84, 17.71, 491.09, -916.56, 16.65, 490.71]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-921.22, 16.43, 492.17, -919.21, 17.46, 491.8, -923.15, 17.77, 489.23],
        [-923.15, 17.77, 489.23, -918.84, 17.46, 491.09, -919.64, 16.43, 489.09],
        [-916.56, 16.4, 490.71, -918.84, 17.46, 491.09, -914.51, 17.77, 493.9],
        [-918.84, 17.46, 491.09, -923.15, 17.77, 489.23, -914.51, 17.77, 493.9],
        [-923.15, 17.77, 489.23, -919.21, 17.46, 491.8, -914.51, 17.77, 493.9],
        [-919.21, 17.46, 491.8, -918.18, 16.4, 493.85, -914.51, 17.77, 493.9],
        [-914.07, 17.77, 494.14, -914.51, 17.77, 493.9, -916.27, 14.05, 498.21],
        [-914.51, 17.77, 493.9, -918.18, 16.4, 493.85, -916.27, 14.05, 498.21],
        [-918.18, 16.4, 493.85, -919.3, 14.45, 496.01, -916.27, 14.05, 498.21],
        [-919.3, 14.45, 496.01, -919.36, 14.33, 496.14, -916.27, 14.05, 498.21],
        [-919.36, 14.33, 496.14, -922.45, 14.28, 494.54, -916.27, 14.05, 498.21],
        [-916.27, 14.05, 498.21, -922.45, 14.28, 494.54, -925.79, 14.05, 493.07],
        [-922.45, 14.28, 494.54, -922.36, 14.45, 494.36, -925.79, 14.05, 493.07],
        [-922.36, 14.45, 494.36, -921.22, 16.43, 492.17, -925.79, 14.05, 493.07],
        [-921.22, 16.43, 492.17, -923.15, 17.77, 489.23, -925.79, 14.05, 493.07],
        [-925.79, 14.05, 493.07, -923.15, 17.77, 489.23, -923.59, 17.77, 488.99],
        [-923.59, 17.77, 488.99, -923.15, 17.77, 489.23, -921.22, 14.05, 484.62],
        [-923.15, 17.77, 489.23, -919.64, 16.43, 489.09, -921.22, 14.05, 484.62],
        [-919.64, 16.43, 489.09, -918.43, 14.46, 486.76, -921.22, 14.05, 484.62],
        [-918.43, 14.46, 486.76, -915.88, 14.42, 488.07, -921.22, 14.05, 484.62],
        [-921.22, 14.05, 484.62, -915.88, 14.42, 488.07, -911.71, 14.05, 489.76],
        [-915.88, 14.42, 488.07, -915.34, 14.42, 488.35, -911.71, 14.05, 489.76],
        [-915.34, 14.42, 488.36, -916.56, 16.4, 490.71, -911.71, 14.05, 489.76],
        [-916.56, 16.4, 490.71, -914.51, 17.77, 493.9, -911.71, 14.05, 489.76],
        [-914.51, 17.77, 493.9, -914.07, 17.77, 494.14, -911.71, 14.05, 489.76],
        [-915.34, 14.42, 488.35, -915.34, 14.42, 488.36, -911.71, 14.05, 489.76]
      ]
    }],
    outline: [[-920.56, 475.13], [-929.79, 491.99], [-924.8, 494.73], [-925.11, 492.87], [-922.36, 494.36], [-922.45, 494.54], [-919.36, 496.14], [-919.29, 496.01], [-916.48, 497.53], [-912.38, 489.96], [-919.95, 485.87], [-915.57, 477.86]],
    doors: [
      { on: [[-919.3, 496.01], [-916.48, 497.53]], s: 1.6, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-916.97, 491.55, 18.67]]
  },
  {
    // A house of 1959 (Edenstrasse 8, three storeys) under a gabled roof of 55.6 (batch 0 of 11/1743/1009). No photograph
    // found (a web search for its name or address showed other houses): white render, brown boards on the top storey,
    // brown shutters and white balconies with brown boards to the south.
    id: 'w127671954', name: 'the house at Edenstrasse 8',
    exclude: [{ x: -909.9, z: 74.9, r: 3 }],
    floor: 42.85, storey: 3.3, base: 41.8, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 49.45, colour: C.larch },
    parts: [
      { ring: [[-903.4, 78.23], [-905.29, 69.29], [-916.53, 71.66], [-914.64, 80.61]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-908.9, 55.63, 80.42, -909.11, 55.63, 79.44, -915.41, 52.79, 81.79],
        [-909.11, 55.63, 79.44, -910.99, 55.63, 70.49, -915.41, 52.79, 81.79],
        [-915.41, 52.79, 81.79, -910.99, 55.63, 70.49, -917.71, 52.79, 70.89],
        [-917.71, 52.79, 70.89, -910.99, 55.63, 70.49, -911.2, 55.63, 69.51],
        [-911.2, 55.63, 69.51, -910.99, 55.63, 70.49, -904.52, 52.72, 68.1],
        [-904.52, 52.72, 68.1, -910.99, 55.63, 70.49, -902.22, 52.72, 79.01],
        [-910.99, 55.63, 70.49, -909.11, 55.63, 79.44, -902.22, 52.72, 79.01],
        [-909.11, 55.63, 79.44, -908.9, 55.63, 80.42, -902.22, 52.72, 79.01]
      ]
    }],
    outline: [[-903.4, 78.23], [-905.29, 69.29], [-916.53, 71.66], [-914.64, 80.61]],
    balconies: [
      { on: [[-914.64, 80.61], [-903.4, 78.23]], s0: 0.5, s1: 10.75, floors: [46.15, 49.45], depth: 1.3, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[-914.64, 80.61], [-903.4, 78.23]], s: 5.74, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-908.82, 76.42, 56.53]]
  },
  {
    // A house of flats of 1890 (Obere Strasse 13, four storeys) under a hipped roof of 20.7 (batch 9 of 11/1743/1005). No
    // photograph found (a web search for its name or address showed other houses): pale pink render, green shutters, a
    // slate roof and light iron balconies, as the old houses of the street.
    id: 'w97292415', name: 'the house at Obere Strasse 13',
    exclude: [{ x: -905.8, z: 490.5, r: 3 }],
    floor: 3.84, storey: 2.67, base: 2.79, colour: C.palePink, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-899.94, 487.42], [-908.01, 484.22], [-911.72, 493.59], [-903.64, 496.78]], roof: 0 },
      { ring: [[-907.72, 493.56], [-911.81, 491.94], [-909.41, 485.88], [-905.32, 487.49]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-908.43, 17.03, 483.25, -904, 20.7, 485.81, -903.72, 20.7, 485.11],
        [-903.72, 20.7, 485.11, -904, 20.7, 485.81, -898.96, 17.2, 486.99],
        [-904, 20.7, 485.81, -907.7, 20.7, 495.18, -898.96, 17.2, 486.99],
        [-898.96, 17.2, 486.99, -907.7, 20.7, 495.18, -903.22, 17.2, 497.76],
        [-903.22, 17.2, 497.76, -907.7, 20.7, 495.18, -907.98, 20.7, 495.87],
        [-912.69, 17.03, 494.01, -907.98, 20.7, 495.87, -907.72, 20.26, 493.56],
        [-907.98, 20.7, 495.87, -907.7, 20.7, 495.18, -907.72, 20.26, 493.56],
        [-907.72, 20.26, 493.56, -907.7, 20.7, 495.18, -905.32, 20.26, 487.49],
        [-907.7, 20.7, 495.18, -904, 20.7, 485.81, -905.32, 20.26, 487.49],
        [-904, 20.7, 485.81, -908.43, 17.03, 483.25, -905.32, 20.26, 487.49],
        [-905.32, 20.26, 487.49, -908.43, 17.03, 483.25, -909.41, 17.07, 485.87],
        [-908.43, 17.03, 483.25, -912.69, 17.03, 494.01, -909.41, 17.07, 485.87],
        [-909.41, 17.07, 485.87, -912.69, 17.03, 494.01, -911.81, 17.07, 491.94],
        [-912.69, 17.03, 494.01, -907.72, 20.26, 493.56, -911.81, 17.07, 491.94],
        [-909.41, 20.25, 485.88, -911.81, 20.25, 491.95, -905.32, 20.26, 487.49],
        [-911.81, 20.25, 491.95, -907.72, 20.26, 493.56, -905.32, 20.26, 487.49]
      ]
    }],
    outline: [[-899.94, 487.42], [-908.01, 484.22], [-908.77, 486.13], [-909.41, 485.88], [-911.81, 491.94], [-911.17, 492.19], [-911.72, 493.59], [-903.64, 496.78]],
    balconies: [
      { on: [[-903.64, 496.78], [-899.94, 487.42]], s0: 0.5, s1: 9.5, floors: [6.51, 9.18, 11.85, 14.52], depth: 1.2, rail: 'metal' }
    ],
    doors: [
      { on: [[-903.64, 496.78], [-899.94, 487.42]], s: 5.03, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-906.05, 488.54, 21.6]]
  },
  {
    // The house Randulina (Edenstrasse 4, of about 1900, two storeys) under a gabled roof of 47.2 and its annex's of 47.1
    // (batches 7 and 29 of 11/1743/1008). No photograph found (a web search for its name or address showed other houses):
    // white render, dark logs on the top storey, green shutters and a carved balcony to the south.
    id: 'w127671953', name: 'the house Randulina at Edenstrasse 4',
    exclude: [{ x: -895.8, z: 111.4, r: 3 }, { x: -892.1, z: 117.3, r: 3 }],
    floor: 36.1, storey: 2.89, base: 35.05, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 41.88, colour: C.logs },
    parts: [
      { ring: [[-898.13, 113.72], [-898.63, 113.68], [-898.36, 110.43], [-893.37, 110.84], [-893.58, 113.36]], roof: 0 },
      { ring: [[-896.23, 113.14], [-886.01, 113.98], [-886.65, 121.73], [-898, 120.8], [-897.6, 115.77], [-898.29, 115.72], [-898.13, 113.72]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-895.94, 47.1, 109.63, -896.02, 47.1, 110.62, -892.29, 46.07, 109.93],
        [-892.58, 46.07, 113.44, -892.29, 46.07, 109.93, -893.58, 46.35, 113.36],
        [-892.29, 46.07, 109.93, -896.02, 47.1, 110.62, -893.58, 46.35, 113.36],
        [-896.02, 47.1, 110.62, -896.1, 47.1, 111.65, -893.58, 46.35, 113.36],
        [-893.58, 46.35, 113.36, -896.1, 47.1, 111.65, -896.23, 47.1, 113.14],
        [-896.23, 47.1, 113.14, -896.1, 47.1, 111.65, -898.07, 46.5, 112.99],
        [-898.13, 46.5, 113.72, -898.07, 46.5, 112.99, -898.63, 46.34, 113.68],
        [-898.63, 46.34, 113.68, -898.07, 46.5, 112.99, -898.44, 46.34, 111.46],
        [-898.07, 46.5, 112.99, -896.1, 47.1, 111.65, -898.44, 46.34, 111.46],
        [-896.1, 47.1, 111.65, -896.02, 47.1, 110.62, -898.44, 46.34, 111.46],
        [-896.02, 47.1, 110.62, -895.94, 47.1, 109.63, -898.44, 46.34, 111.46],
        [-899.44, 46.02, 111.37, -898.44, 46.34, 111.46, -899.28, 46.02, 109.35],
        [-898.44, 46.34, 111.46, -895.94, 47.1, 109.63, -899.28, 46.02, 109.35]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-891.72, 47.19, 113.51, -892.36, 47.19, 121.27, -885.28, 44.97, 123.35],
        [-885.28, 44.97, 123.35, -892.36, 47.19, 121.27, -892.48, 47.19, 122.76],
        [-892.48, 47.19, 122.76, -892.36, 47.19, 121.27, -899.61, 44.89, 122.18],
        [-899.61, 44.89, 122.18, -892.36, 47.19, 121.27, -899.22, 44.88, 117.15],
        [-898.44, 44.98, 111.46, -899.44, 44.66, 111.37, -898.63, 44.98, 113.68],
        [-899.44, 44.66, 111.37, -899.91, 44.66, 117.09, -898.63, 44.98, 113.68],
        [-899.91, 44.66, 117.09, -899.22, 44.88, 117.15, -898.63, 44.98, 113.68],
        [-898.63, 44.98, 113.68, -899.22, 44.88, 117.15, -898.13, 45.14, 113.72],
        [-898.07, 45.14, 112.99, -898.13, 45.14, 113.72, -896.23, 45.74, 113.14],
        [-898.13, 45.14, 113.72, -899.22, 44.88, 117.15, -896.23, 45.74, 113.14],
        [-899.22, 44.88, 117.15, -892.36, 47.19, 121.27, -896.23, 45.74, 113.14],
        [-892.36, 47.19, 121.27, -891.72, 47.19, 113.51, -896.23, 45.74, 113.14],
        [-896.23, 45.74, 113.14, -891.72, 47.19, 113.51, -896.1, 45.74, 111.65],
        [-896.1, 45.74, 111.65, -891.72, 47.19, 113.51, -891.6, 47.19, 112.02],
        [-891.6, 47.19, 112.02, -891.72, 47.19, 113.51, -884.4, 44.97, 112.61],
        [-891.72, 47.19, 113.51, -885.28, 44.97, 123.35, -884.4, 44.97, 112.61]
      ]
    }],
    outline: [[-898.13, 113.72], [-898.29, 115.72], [-897.6, 115.77], [-898, 120.8], [-886.65, 121.73], [-886.01, 113.98], [-893.58, 113.36], [-893.37, 110.84], [-898.36, 110.43], [-898.63, 113.68]],
    balconies: [
      { on: [[-898, 120.8], [-886.65, 121.73]], s0: 0.5, s1: 10.75, floors: [38.99, 41.88], depth: 1.3, rail: 'carved' }
    ],
    doors: [
      { on: [[-897.6, 115.77], [-898, 120.8]], s: 2.52, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-891.28, 119.07, 48.09]]
  },
  {
    // The houses at Obere Strasse 6b (of about 1900) and 6 stepping down the slope to the Obere Strasse under flat roofs
    // of 17.3, 15.4, 11.9 and 8.6 (batch 18 of 11/1743/1005, for both footprints OpenStreetMap draws, w97292437 and
    // w1529981153). No photograph found (a web search for its name or address showed other houses): beige render, green
    // shutters, dark eaves and timber balconies to the south-east are guessed.
    id: 'w97292437', name: 'the houses at Obere Strasse 6 and 6b',
    exclude: [{ x: -853.9, z: 443.8, r: 3 }],
    floor: 0.02, storey: 2.82, base: -1.03, colour: C.beige, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1529981153'],
    parts: [
      { ring: [[-850.9, 457.26], [-852.64, 456.19], [-848.14, 448.86], [-853.55, 445.54], [-853.07, 444.77], [-854.77, 443.72], [-860.13, 452.45], [-851.28, 457.88]], top: 8.62 },
      { ring: [[-848.14, 448.86], [-852.64, 456.19], [-848.14, 458.96], [-842.42, 449.65], [-844.5, 448.37], [-845.72, 450.35]], top: 11.86 },
      { ring: [[-853.07, 444.77], [-853.55, 445.54], [-845.72, 450.35], [-842.64, 445.34], [-843.99, 444.5], [-846.6, 448.74]], top: 15.35 },
      { ring: [[-856.39, 442.02], [-864.67, 436.94], [-865.36, 438.07], [-856.88, 443.28], [-856.5, 442.66], [-856.71, 442.53]], top: 15.35 },
      { ring: [[-865.64, 436.34], [-856.39, 442.02], [-856.71, 442.53], [-846.6, 448.74], [-842.42, 441.95], [-843.01, 439.68], [-860.93, 428.67]], top: 17.25 }
    ],
    roofs: [],
    outline: [[-865.64, 436.34], [-864.67, 436.94], [-865.36, 438.07], [-856.88, 443.28], [-856.5, 442.66], [-854.77, 443.72], [-860.13, 452.45], [-851.28, 457.88], [-850.9, 457.26], [-848.14, 458.96], [-842.42, 449.65], [-844.5, 448.37], [-842.64, 445.34], [-843.99, 444.5], [-842.42, 441.95], [-843.01, 439.68], [-860.93, 428.67]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[-848.14, 458.96], [-842.42, 449.65]], s0: 0.5, s1: 10.25, floors: [2.84, 5.66, 8.48], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-854.77, 443.72], [-860.13, 452.45]], s: 5.12, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The staff house at Promenade 20 (of about 1900, three storeys) under a gabled roof of 4.9 with a cross gable of 7.2
    // and a low flat-roofed porch (batches 8, 2 and 24 of 11/1743/1004). Mapillary's view of 2015 from the north on the
    // Promenade (fairly sure: the house lies at its bearing, 26° left of its heading) shows a chalet of dark boards over a
    // white ground floor under a broad dark roof, and the views of 2014–2015 from the north-east show the same dark timber
    // over white render beside the white block behind it: white render, the two top storeys in dark logs, brown shutters.
    // Its south and west sides are guessed.
    id: 'w97292388', name: 'the staff house at Promenade 20',
    exclude: [{ x: -837.8, z: 552.3, r: 3 }, { x: -836.6, z: 559, r: 3 }, { x: -838.9, z: 561.5, r: 3 }],
    floor: -8.94, storey: 2.91, base: -9.99, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -3.12, colour: C.logs },
    parts: [
      { ring: [[-834.65, 552.07], [-838.23, 549.93], [-840.99, 554.55], [-840.59, 554.79], [-839.37, 552.74], [-836.19, 554.65]], top: 4.39 },
      { ring: [[-843.45, 559.56], [-839.37, 552.74], [-829.84, 558.44], [-833.92, 565.26]], roof: 0 },
      { ring: [[-839.36, 558.55], [-841.32, 561.84], [-838.06, 563.79], [-836.1, 560.5]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-837.62, 3.07, 563.05, -831.8, 4.89, 561.72, -836.1, 4.38, 560.5],
        [-836.1, 4.38, 560.5, -831.8, 4.89, 561.72, -837.13, 4.87, 558.58],
        [-840.88, 3.07, 561.1, -839.36, 4.37, 558.55, -841.33, 4.89, 556.02],
        [-839.36, 4.37, 558.55, -837.13, 4.87, 558.58, -841.33, 4.89, 556.02],
        [-837.13, 4.87, 558.58, -831.8, 4.89, 561.72, -841.33, 4.89, 556.02],
        [-842.19, 4.89, 555.51, -841.33, 4.89, 556.02, -839.72, 2.63, 551.37],
        [-839.72, 2.63, 551.37, -841.33, 4.89, 556.02, -828.47, 2.63, 558.09],
        [-841.33, 4.89, 556.02, -831.8, 4.89, 561.72, -828.47, 2.63, 558.09],
        [-828.47, 2.63, 558.09, -831.8, 4.89, 561.72, -830.94, 4.89, 562.23],
        [-830.94, 4.89, 562.23, -831.8, 4.89, 561.72, -833.57, 2.63, 566.63],
        [-831.8, 4.89, 561.72, -837.62, 3.07, 563.05, -833.57, 2.63, 566.63],
        [-837.62, 3.07, 563.05, -838.06, 2.69, 563.79, -833.57, 2.63, 566.63],
        [-833.57, 2.63, 566.63, -838.06, 2.69, 563.79, -844.82, 2.63, 559.91],
        [-838.06, 2.69, 563.79, -841.32, 2.69, 561.84, -844.82, 2.63, 559.91],
        [-841.32, 2.69, 561.84, -840.88, 3.07, 561.1, -844.82, 2.63, 559.91],
        [-840.88, 3.07, 561.1, -841.33, 4.89, 556.02, -844.82, 2.63, 559.91],
        [-841.33, 4.89, 556.02, -842.19, 4.89, 555.51, -844.82, 2.63, 559.91]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-839.94, 6.52, 558.55, -839.67, 7.15, 562.82, -839.36, 6.65, 558.55],
        [-839.36, 6.65, 558.55, -839.67, 7.15, 562.82, -837.13, 7.15, 558.58],
        [-837.13, 7.15, 558.58, -839.67, 7.15, 562.82, -836.1, 6.65, 560.5],
        [-836.1, 6.65, 560.5, -839.67, 7.15, 562.82, -835.82, 6.52, 561.01],
        [-835.82, 6.52, 561.01, -839.67, 7.15, 562.82, -837.89, 6.52, 564.47],
        [-837.89, 6.52, 564.47, -839.67, 7.15, 562.82, -839.93, 7.15, 563.25],
        [-839.93, 7.15, 563.25, -839.67, 7.15, 562.82, -842.01, 6.52, 562.01],
        [-839.67, 7.15, 562.82, -839.94, 6.52, 558.55, -842.01, 6.52, 562.01]
      ]
    }],
    outline: [[-833.92, 565.26], [-829.84, 558.44], [-836.19, 554.64], [-834.65, 552.07], [-838.23, 549.93], [-840.99, 554.55], [-840.59, 554.79], [-843.45, 559.56], [-840.88, 561.1], [-841.32, 561.84], [-838.06, 563.79], [-837.62, 563.05]],
    balconies: [
      { on: [[-833.92, 565.26], [-829.84, 558.44]], s0: 0.5, s1: 7.25, floors: [-6.03, -3.12, -0.21], depth: 1.3, rail: 'carved' }
    ],
    doors: [
      { on: [[-836.19, 554.65], [-834.65, 552.07]], s: 1.5, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-838.71, 558.63, 5.79]]
  },
  {
    // The Sursés chalet (Promenade 24, four storeys down the slope to the Bahnhofstrasse) under a gabled roof of 4.3
    // (batch 5 of 11/1743/1004). Mapillary's four views of 2014–2015 from the north-east on the Promenade show it only
    // hidden behind the Charly Haus. No photograph found (a web search for its name or address showed other houses): a
    // chalet as its name says: white render, dark logs on the two top storeys, green shutters and carved balconies to the
    // south-east.
    id: 'w97292373', name: 'the Sursés chalet at Promenade 24',
    exclude: [{ x: -816.2, z: 538.6, r: 3 }],
    floor: -11.53, storey: 3.14, base: -12.58, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -5.25, colour: C.logs },
    parts: [
      { ring: [[-819.36, 530.87], [-824.34, 539.31], [-817.64, 543.23], [-817.92, 543.72], [-813.34, 546.42], [-808.09, 537.52]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-810.64, 4.26, 541.85, -821.91, 4.26, 535.2, -818.33, 1.41, 543.41],
        [-818.33, 1.41, 543.41, -821.91, 4.26, 535.2, -825.03, 1.4, 539.49],
        [-825.03, 1.4, 539.49, -821.91, 4.26, 535.2, -822.34, 4.26, 534.94],
        [-822.34, 4.26, 534.94, -821.91, 4.26, 535.2, -819.53, 1.11, 530.18],
        [-819.53, 1.11, 530.18, -821.91, 4.26, 535.2, -807.4, 1.11, 537.34],
        [-821.91, 4.26, 535.2, -810.64, 4.26, 541.85, -807.4, 1.11, 537.34],
        [-807.4, 1.11, 537.34, -810.64, 4.26, 541.85, -810.21, 4.26, 542.1],
        [-810.21, 4.26, 542.1, -810.64, 4.26, 541.85, -813.16, 1.11, 547.11],
        [-810.64, 4.26, 541.85, -818.33, 1.41, 543.41, -813.16, 1.11, 547.11],
        [-813.16, 1.11, 547.11, -818.33, 1.41, 543.41, -818.61, 1.11, 543.89]
      ]
    }],
    outline: [[-819.36, 530.87], [-824.34, 539.31], [-817.64, 543.23], [-817.92, 543.72], [-813.34, 546.42], [-808.09, 537.52]],
    balconies: [
      { on: [[-813.34, 546.42], [-808.09, 537.52]], s0: 0.5, s1: 9.75, floors: [-8.39, -5.25, -2.11], depth: 1.3, rail: 'carved' },
      { on: [[-813.34, 546.42], [-808.09, 537.52]], s0: 4, s1: 6.5, floors: [1.03], depth: 1.3, rail: 'carved' }
    ],
    doors: [
      { on: [[-813.34, 546.42], [-808.09, 537.52]], s: 5.17, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-818.55, 538.22, 5.16]]
  },
  {
    // A house of flats of about 1900 (Obere Strasse 18, four storeys) under two gabled roofs of 27.0 (batches 18 and 13 of
    // 11/1744/1007). No photograph found (a web search for its name or address showed other houses): salmon render, white
    // shutters, a slate roof and light iron balconies, as the old houses of the Obere Strasse.
    id: 'w123385339', name: 'the house at Obere Strasse 18',
    exclude: [{ x: -758.4, z: 198.4, r: 3 }, { x: -759.6, z: 203.2, r: 3 }],
    floor: 12.41, storey: 3.24, base: 11.36, colour: C.salmon, shutters: SHUTTERS.white, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-754.33, 201.43], [-754.19, 200.46], [-753.7, 200.43], [-753.15, 196.86], [-763.03, 195.37], [-763.73, 200.03]], roof: 0 },
      { ring: [[-762.77, 200.17], [-763.78, 206.89], [-757.64, 207.81], [-757.06, 203.57], [-755.81, 203.76], [-755.43, 201.27]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-752.82, 25.88, 201.38, -752.48, 27.03, 199.13, -753.32, 25.83, 201.41],
        [-752.48, 27.03, 199.13, -753.48, 27.03, 198.98, -753.32, 25.83, 201.41],
        [-753.5, 25.23, 202.58, -753.32, 25.83, 201.41, -756.01, 25.23, 202.2],
        [-756.01, 25.23, 202.2, -753.32, 25.83, 201.41, -757.17, 25.74, 201.01],
        [-753.32, 25.83, 201.41, -753.48, 27.03, 198.98, -757.17, 25.74, 201.01],
        [-757.17, 25.74, 201.01, -753.48, 27.03, 198.98, -758.97, 26.53, 199.15],
        [-753.48, 27.03, 198.98, -763.35, 27.03, 197.5, -758.97, 26.53, 199.15],
        [-758.97, 26.53, 199.15, -763.35, 27.03, 197.5, -760.34, 26.53, 198.95],
        [-760.34, 26.53, 198.95, -763.35, 27.03, 197.5, -762.39, 25.74, 200.23],
        [-762.39, 25.74, 200.23, -763.35, 27.03, 197.5, -762.82, 25.57, 200.5],
        [-762.92, 25.23, 201.16, -762.82, 25.57, 200.5, -764.87, 25.23, 200.87],
        [-764.87, 25.23, 200.87, -762.82, 25.57, 200.5, -764.34, 27.03, 197.35],
        [-762.82, 25.57, 200.5, -763.35, 27.03, 197.5, -764.34, 27.03, 197.35],
        [-764.34, 27.03, 197.35, -763.35, 27.03, 197.5, -763.87, 25.3, 194.23],
        [-763.35, 27.03, 197.5, -753.48, 27.03, 198.98, -763.87, 25.3, 194.23],
        [-763.87, 25.3, 194.23, -753.48, 27.03, 198.98, -752.01, 25.3, 196.02],
        [-753.48, 27.03, 198.98, -752.48, 27.03, 199.13, -752.01, 25.3, 196.02]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-762.77, 25.77, 200.17, -760.94, 27.02, 207.32, -762.39, 25.94, 200.23],
        [-760.94, 27.02, 207.32, -759.7, 27.02, 199.04, -762.39, 25.94, 200.23],
        [-762.39, 25.94, 200.23, -759.7, 27.02, 199.04, -760.34, 26.73, 198.95],
        [-760.34, 26.73, 198.95, -759.7, 27.02, 199.04, -759.61, 27.02, 198.49],
        [-759.61, 27.02, 198.49, -759.7, 27.02, 199.04, -758.97, 26.74, 199.15],
        [-758.97, 26.74, 199.15, -759.7, 27.02, 199.04, -757.17, 25.94, 201.01],
        [-759.7, 27.02, 199.04, -760.94, 27.02, 207.32, -757.17, 25.94, 201.01],
        [-754.19, 24.84, 200.46, -754.32, 24.84, 201.32, -753.79, 24.69, 200.44],
        [-754.32, 24.84, 201.32, -754.33, 24.84, 201.43, -753.79, 24.69, 200.44],
        [-753.79, 24.69, 200.44, -754.33, 24.84, 201.43, -754.55, 24.69, 205.46],
        [-754.55, 24.69, 205.46, -754.33, 24.84, 201.43, -755.78, 25.17, 205.28],
        [-754.33, 24.84, 201.43, -755.43, 25.27, 201.27, -755.78, 25.17, 205.28],
        [-755.43, 25.27, 201.27, -757.17, 25.94, 201.01, -755.78, 25.17, 205.28],
        [-757.17, 25.94, 201.01, -760.94, 27.02, 207.32, -755.78, 25.17, 205.28],
        [-755.78, 25.17, 205.28, -760.94, 27.02, 207.32, -756.36, 25.15, 209.52],
        [-756.36, 25.15, 209.52, -760.94, 27.02, 207.32, -761.17, 27.02, 208.8],
        [-761.17, 27.02, 208.8, -760.94, 27.02, 207.32, -765.49, 25.12, 208.15],
        [-760.94, 27.02, 207.32, -762.77, 25.77, 200.17, -765.49, 25.12, 208.15],
        [-762.77, 25.77, 200.17, -763.73, 25.35, 200.03, -765.49, 25.12, 208.15],
        [-765.49, 25.12, 208.15, -763.73, 25.35, 200.03, -763.79, 25.12, 196.91],
        [-763.27, 25.1, 196.99, -763.79, 25.12, 196.91, -763.28, 25.35, 197.05],
        [-763.79, 25.12, 196.91, -763.73, 25.35, 200.03, -763.28, 25.35, 197.05]
      ]
    }],
    steps: [
      [-759.7, 27.02, 199.04, -758.97, 26.73, 199.15, -760.34, 26.73, 198.95]
    ],
    outline: [[-754.33, 201.43], [-754.19, 200.46], [-753.7, 200.43], [-753.15, 196.86], [-763.03, 195.37], [-763.73, 200.03], [-762.77, 200.17], [-763.78, 206.89], [-757.64, 207.81], [-757.06, 203.57], [-755.81, 203.76], [-755.43, 201.27]],
    balconies: [
      { on: [[-763.78, 206.89], [-757.64, 207.81]], s0: 0.5, s1: 5.5, floors: [15.65, 18.89, 22.13], depth: 1.2, rail: 'metal' }
    ],
    doors: [
      { on: [[-763.03, 195.37], [-763.73, 200.03]], s: 2.36, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-761.05, 201.96, 27.92]]
  },
  {
    // A garage OpenStreetMap draws (w127671941) north-east of the house at Oberwiesstrasse 14 under a gabled roof (batch
    // 15 of 11/1742/1008), left out of the earlier rounds. No photograph found (a web search for its name or address
    // showed other houses): white render and a garage door to the lane.
    id: 'w127671941', name: 'the garage by Oberwiesstrasse 14',
    exclude: [{ x: -963, z: 145.6, r: 3 }],
    floor: 43.85, storey: 2.74, base: 42.8, colour: C.white, shutters: SHUTTERS.none, bay: 1.3, plinth: 0.35,
    winUpTo: 46.59,
    parts: [
      { ring: [[-962.7, 149.3], [-959.68, 144.17], [-963.31, 142.04], [-966.33, 147.16]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-963.58, 49.41, 141.01, -961.51, 50.51, 143.1, -961.13, 50.51, 142.45],
        [-961.13, 50.51, 142.45, -961.51, 50.51, 143.1, -958.66, 49.41, 143.91],
        [-961.51, 50.51, 143.1, -964.53, 50.51, 148.22, -958.66, 49.41, 143.91],
        [-958.66, 49.41, 143.91, -964.53, 50.51, 148.22, -962.44, 49.41, 150.33],
        [-962.44, 49.41, 150.33, -964.53, 50.51, 148.22, -964.91, 50.51, 148.87],
        [-964.91, 50.51, 148.87, -964.53, 50.51, 148.22, -967.36, 49.41, 147.43],
        [-964.53, 50.51, 148.22, -961.51, 50.51, 143.1, -967.36, 49.41, 147.43],
        [-961.51, 50.51, 143.1, -963.58, 49.41, 141.01, -967.36, 49.41, 147.43]
      ]
    }],
    outline: [[-962.7, 149.3], [-959.68, 144.17], [-963.31, 142.04], [-966.33, 147.16]],
    doors: [
      { on: [[-959.68, 144.17], [-963.31, 142.04]], s: 2.1, w: 2.6, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  },
  {
    // The annex of the house at Edenstrasse 14 (Edenstrasse 14.1, OpenStreetMap w127671978) under a gabled roof (batch 8
    // of 11/1742/1009). No photograph found (a web search for its name or address showed other houses): built as a garage
    // in the house's white render with its door to the Edenstrasse.
    id: 'w127671978', name: 'the garage at Edenstrasse 14.1',
    exclude: [{ x: -970.4, z: 70.7, r: 3 }],
    floor: 48.46, storey: 3.25, base: 47.41, colour: C.white, shutters: SHUTTERS.none, bay: 1.3, plinth: 0.35,
    winUpTo: 51.71,
    parts: [
      { ring: [[-971.99, 73.99], [-967.17, 72.23], [-968.84, 67.66], [-973.66, 69.42]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-972.37, 55.25, 74.41, -972.72, 55.93, 71.99, -973.19, 55.93, 72.16],
        [-967.43, 55.93, 70.06, -967.9, 55.93, 70.23, -966.53, 55.19, 72.53],
        [-971.7, 55.19, 74.41, -966.53, 55.19, 72.53, -971.78, 55.25, 74.2],
        [-966.53, 55.19, 72.53, -967.9, 55.93, 70.23, -971.78, 55.25, 74.2],
        [-967.9, 55.93, 70.23, -972.72, 55.93, 71.99, -971.78, 55.25, 74.2],
        [-972.72, 55.93, 71.99, -972.37, 55.25, 74.41, -971.78, 55.25, 74.2],
        [-973.19, 55.93, 72.16, -972.72, 55.93, 71.99, -974.3, 55.62, 69.12],
        [-974.3, 55.62, 69.12, -972.72, 55.93, 71.99, -968.54, 55.62, 67.02],
        [-972.72, 55.93, 71.99, -967.9, 55.93, 70.23, -968.54, 55.62, 67.02],
        [-968.54, 55.62, 67.02, -967.9, 55.93, 70.23, -967.43, 55.93, 70.06]
      ]
    }],
    outline: [[-971.99, 73.99], [-967.17, 72.23], [-968.84, 67.66], [-973.66, 69.42]],
    doors: [
      { on: [[-971.99, 73.99], [-967.17, 72.23]], s: 2.57, w: 2.6, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  },
  {
    // A low flat-roofed building of 2.1 that OpenStreetMap does not have (batch 3 of 11/1743/1004), west of the staff
    // house at Promenade 20, which the streamed tiles left as a blank box. No photograph found (a web search for its name
    // or address showed other houses): built as garages of grey concrete with their doors to the Promenade.
    id: null, name: 'the garages by Promenade 20',
    exclude: [{ x: -848.1, z: 550.1, r: 3 }],
    floor: -4.23, storey: 3.01, base: -5.28, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.3, plinth: 0.35,
    winUpTo: -1.22,
    parts: [
      { ring: [[-846.52, 556.5], [-841.76, 548.54], [-849.82, 543.72], [-854.58, 551.69]], top: 2.09 }
    ],
    roofs: [],
    outline: [[-846.52, 556.5], [-841.76, 548.54], [-849.82, 543.72], [-854.58, 551.69]],
    cornice: { out: 0.2, thick: 0.2, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-849.82, 543.72], [-854.58, 551.69]], s: 4.64, w: 3, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  }
];
lowerHouses('anemonenweg', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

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
 * OpenStreetMap does not have (js/anemonenweg.js gives it colliders of its own)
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
  // on the slope below the Edenstrasse, looking north-west up at the house Gauschla, the chalet at Edenstrasse 20 and
  // the house Läckerli
  edenstrasse: [-1000, 54.2, 95, -1035, 65, 140],
  // on the Oberwiesstrasse's lane east of the garage at 14.1, looking north-west at the Heidi Chalet, the house Andrea
  // and the house Pintga
  oberwies: [-975, 40.7, 220, -1005, 52, 180],
  // on the Promenade north of the staff house at Promenade 20, where Mapillary's view of 2015 was taken, looking south at
  // its dark timber over the white ground floor, the Sursés chalet and the garages beside it
  promenade: [-831, 0.5, 496, -838, 2, 557],
  // on the Obere Strasse east of number 13, looking west at its pink front and the house at number 15 behind it
  obere: [-882, 3, 510, -912, 12.5, 488]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
