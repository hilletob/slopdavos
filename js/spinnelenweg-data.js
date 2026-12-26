// The houses along the Spinnelenweg, the Dischmastrasse and the Bündastrasse in Davos Dorf, south-east of the Promenade
// towards the Dischma (js/spinnelenweg.js): from the flats behind the Rathaus and the annexes below the Promenade past the
// Carlina, the staff house and the Viglino on the Dischmastrasse, the blocks of the Bündastrasse, the farm at
// Dischmastrasse 29 and the new houses at number 35, the houses of the Spinnelenweg, the Büelweg and the Solaria to the
// Bünda houses on the Museumstrasse, the flats on the Mühlestrasse and the houses of the Mattawaldstrasse: thirty-seven
// houses OpenStreetMap has and two small buildings it lacks, by hand in one module, each its surveyed volumes, its roofs
// and its look. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
// Photographs: Mapillary has street views from 2013/2014 along the Horlaubenstrasse, the Dischmastrasse, the Bündastrasse
// and the Mattawaldstrasse and a dashcam run of 2025 on the Dischmastrasse; besides, a web search was made for the named
// houses and street numbers (Horlaubenstrasse 2b, the Carlina, the staff house, Dischmastrasse 9, the Viglino, Dischmastrasse
// 30 and 31, Bündastrasse 1a, 5 and 8, Dischmastrasse 33 and 35, Mühlestrasse 1b, the Bünda-Brücke, Spinnelenweg 1–9, the
// Bünda-Wiese, the Bünda-Mühle, Büelweg 5 and 7, Mattawaldstrasse 1 and 2). Matched are Mühlestrasse 1b (sure: the street
// views of 2019 and an estate agent's photographs of the white cube with glass corner balconies), the Bünda-Brücke (sure: its
// name on the wall), Mattawaldstrasse 2 (sure: a street view of 2014), Dischmastrasse 31 (fairly sure: the architects' photos
// of its renovation, named after the street), Horlaubenstrasse 2b and the staff house at Dischmastrasse 7a (fairly sure: the
// street views from the south). Most web results were holiday flats elsewhere in Davos and were not used. The other houses
// had no photograph that fits and are built in the quarter's style; each house's note says which and what is guessed. The
// quarter: blocks of flats of the 1960s–1990s under low saddle roofs with balcony bands on the Dischmastrasse and the
// Bündastrasse, white flat-roofed blocks of the 2010s on the Dischmastrasse and the Spinnelenweg, chalets and a barn with
// its pigsty from the old farms, and small houses on the Büelweg and the Mattawaldstrasse.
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
  concrete: [0.3, 0.29, 0.27], weatheredGrey: [0.2, 0.19, 0.17], salmon: [0.6, 0.45, 0.37],
  paleCream: [0.6, 0.55, 0.42], blush: [0.6, 0.5, 0.45], sage: [0.15, 0.2, 0.14]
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
    // Flats of 2007 (four storeys) under a flat roof (21.35; batch 4 of 11/1751/1019) behind the Rathaus. Three Mapillary
    // views from the path to its south (2013, looking north at it) show its south front: beige render, rows of loggias
    // with grey glass parapets between grey posts, plain windows with dark frames; the other sides are built the same.
    id: 'w118240670', name: 'the flats at Horlaubenstrasse 2b',
    exclude: [{ x: 502.1, z: -1068.6, r: 3 }],
    floor: 6.95, storey: 2.82, base: 5.9, colour: C.beige, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[488.59, -1061.43], [512.66, -1057.56], [515.58, -1075.69], [491.51, -1079.56]], top: 21.35 }
    ],
    roofs: [],
    outline: [[488.59, -1061.43], [512.66, -1057.56], [515.58, -1075.69], [491.51, -1079.56]],
    cornice: { out: 0.25, thick: 0.35, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[488.59, -1061.43], [512.66, -1057.56]], s0: 0.5, s1: 23.75, floors: [9.77, 12.59, 15.41, 18.23], depth: 1.7, rail: 'glass' }
    ],
    doors: [
      { on: [[491.51, -1079.56], [488.59, -1061.43]], s: 9.18, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The annex of 1985 behind Promenade 126 (two storeys over the slope, three where it falls): three flat roofs (10.55,
    // 9.75 and 8.32; batches 10, 4 and 8 of 11/1752/1018). No photograph found: white render, green shutters, timber
    // balconies to the south and a dark eaves slab are guessed after the houses of the Promenade.
    id: 'w126895448', name: 'the annex at Promenade 126a',
    exclude: [{ x: 586.4, z: -987.1, r: 3 }, { x: 590.7, z: -996.6, r: 3 }, { x: 575.2, z: -993.6, r: 3 }],
    floor: -2.56, storey: 3, base: -3.61, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[578.89, -982.4], [583.11, -998.42], [594.91, -995.31], [590.72, -979.4]], top: 10.55 },
      { ring: [[584.56, -998.59], [585.11, -998.45], [584.79, -997.2], [594, -994.77], [592.36, -988.55], [593.08, -988.36], [596.65, -1001.89], [586.16, -1004.65]], top: 8.32 },
      { ring: [[565.03, -988.79], [568.28, -1001.1], [575.34, -999.24], [575.78, -1000.91], [585.29, -998.4], [584.96, -997.16], [583.65, -997.5], [580.62, -986.02], [573.13, -988], [572.8, -986.74]], top: 9.75 }
    ],
    roofs: [],
    outline: [[572.8, -986.74], [573.13, -988], [579.89, -986.21], [578.89, -982.4], [590.72, -979.4], [596.65, -1001.89], [586.16, -1004.65], [584.56, -998.59], [575.78, -1000.91], [575.34, -999.24], [568.28, -1001.1], [565.03, -988.79]],
    cornice: { out: 0.4, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[578.89, -982.4], [590.72, -979.4]], s0: 8.5, s1: 11.5, floors: [0.44], depth: 1.3, rail: 'timberWhite' },
      { on: [[578.89, -982.4], [590.72, -979.4]], s0: 0.5, s1: 11.5, floors: [3.44, 6.44], depth: 1.3, rail: 'timberWhite' },
      { on: [[573.13, -988], [580.62, -986.02]], s0: 0.5, s1: 6.75, floors: [3.44, 6.44], depth: 1.3, rail: 'timberWhite' },
      { on: [[565.03, -988.79], [572.8, -986.74]], s0: 0.5, s1: 7.5, floors: [3.44, 6.44], depth: 1.3, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[596.65, -1001.89], [586.16, -1004.65]], s: 5.42, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house below the Promenade under a saddle roof (ridge 11.7, eaves 6.4; batch 3 of 11/1752/1018); the register gives
    // it a single storey over the slope. No photograph found: cream render, green shutters, a dark log top storey, carved
    // balconies and a brown roof are guessed after the old houses of the Promenade.
    id: 'w126895480', name: 'the house at Promenade 130a',
    exclude: [{ x: 582.4, z: -1029.2, r: 3 }],
    floor: -0.98, storey: 2.65, base: -2.03, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 4.32, colour: C.logs },
    parts: [
      { ring: [[574.1, -1024.9], [585.49, -1019.53], [592.62, -1036.02], [585.68, -1039.02], [584.67, -1036.67], [579.78, -1038.72], [580.05, -1037.55]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [573.11, 9.6, -1027.73, 588.44, 11.68, -1026.37, 575.29, 11.68, -1032.06],
        [578.57, 8.19, -1038.58, 578.34, 8.43, -1038.14, 579.08, 8.19, -1038.36],
        [578.34, 8.43, -1038.14, 575.29, 11.68, -1032.06, 579.08, 8.19, -1038.36],
        [579.52, 7.66, -1039.37, 579.08, 8.19, -1038.36, 584.4, 7.63, -1037.32],
        [579.08, 8.19, -1038.36, 575.29, 11.68, -1032.06, 584.4, 7.63, -1037.32],
        [575.29, 11.68, -1032.06, 588.44, 11.68, -1026.37, 584.4, 7.63, -1037.32],
        [585.42, 6.4, -1039.68, 584.4, 7.63, -1037.32, 593.28, 6.4, -1036.28],
        [584.4, 7.63, -1037.32, 588.44, 11.68, -1026.37, 593.28, 6.4, -1036.28],
        [593.28, 6.4, -1036.28, 588.44, 11.68, -1026.37, 588.9, 11.68, -1026.17],
        [588.9, 11.68, -1026.17, 588.44, 11.68, -1026.37, 585.75, 8.26, -1018.87],
        [588.44, 11.68, -1026.37, 573.11, 9.6, -1027.73, 585.75, 8.26, -1018.87],
        [573.11, 9.6, -1027.73, 573.09, 9.58, -1027.68, 585.75, 8.26, -1018.87],
        [585.75, 8.26, -1018.87, 573.09, 9.58, -1027.68, 571.42, 8.26, -1025.07],
        [573.09, 9.58, -1027.68, 572.64, 9.59, -1027.9, 571.42, 8.26, -1025.07]
      ]
    }],
    outline: [[574.1, -1024.9], [585.49, -1019.53], [592.62, -1036.02], [585.68, -1039.02], [584.67, -1036.67], [579.78, -1038.72], [580.05, -1037.55]],
    balconies: [
      { on: [[574.1, -1024.9], [585.49, -1019.53]], s0: 5, s1: 12, floors: [1.67], depth: 1.2, rail: 'carved' },
      { on: [[574.1, -1024.9], [585.49, -1019.53]], s0: 0.5, s1: 12, floors: [4.32], depth: 1.2, rail: 'carved' },
      { on: [[585.49, -1019.53], [592.62, -1036.02]], s0: 0.5, s1: 17.25, floors: [1.67, 4.32], depth: 1.2, rail: 'carved' },
      { on: [[585.49, -1019.53], [592.62, -1036.02]], s0: 2.25, s1: 12, floors: [6.97], depth: 1.2, rail: 'carved' }
    ],
    doors: [
      { on: [[574.1, -1024.9], [585.49, -1019.53]], s: 6.3, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[579.7, -1029.17, 12.58]]
  },
  {
    // The Carlina (Dischmastrasse 10): a flat-roofed block of four storeys on the north (2.87) and a wing of two before it
    // to the south (-2.36), the narrow store at its east end that OpenStreetMap draws apart (w1527742203) in the same
    // batch (batch 4 of 11/1752/1019). The street views from the Talstrasse (2025) are too far to read it: pale yellow
    // render, brown shutters, balconies to the south and a dark eaves slab are guessed.
    id: 'w126895469', name: 'the Carlina at Dischmastrasse 10',
    exclude: [{ x: 686.2, z: -1105.2, r: 3 }],
    floor: -9.05, storey: 3.2, base: -10.1, colour: C.paleYellow, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1527742203'],
    parts: [
      { ring: [[669.74, -1111.83], [670.33, -1099], [674.71, -1095.54], [689.26, -1087.63], [695.14, -1098.46], [696.85, -1097.54], [702.29, -1107.53], [698.52, -1109.99], [692.73, -1099.34]], top: -2.36 },
      { ring: [[669.74, -1111.83], [675.53, -1122.49], [698.52, -1109.99], [692.73, -1099.34]], top: 2.87 }
    ],
    roofs: [],
    outline: [[669.74, -1111.83], [670.33, -1099], [674.71, -1095.54], [689.26, -1087.63], [695.14, -1098.46], [696.85, -1097.54], [702.29, -1107.53], [698.52, -1109.99], [675.53, -1122.49]],
    cornice: { out: 0.4, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[670.33, -1099], [674.71, -1095.54]], s0: 0.5, s1: 5, floors: [-5.85], depth: 1.4, rail: 'timberWhite' },
      { on: [[674.71, -1095.54], [689.26, -1087.63]], s0: 0.5, s1: 16, floors: [-5.85], depth: 1.4, rail: 'timberWhite' },
      { on: [[689.26, -1087.63], [695.14, -1098.46]], s0: 0.5, s1: 11.75, floors: [-5.85], depth: 1.4, rail: 'timberWhite' },
      { on: [[696.85, -1097.54], [702.29, -1107.53]], s0: 0.5, s1: 10.75, floors: [-5.85], depth: 1.4, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[698.52, -1109.99], [675.53, -1122.49]], s: 13.08, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A staff house of 1991 (four storeys) under a flat roof (7.01) with a low wing of two storeys to the north (-2.91),
    // both in the batch of the block north of it (batch 9 of 11/1753/1020, which that house excludes). A Mapillary view
    // from the Dischmastrasse to the south (2014) shows, fairly sure, a pale cream block of four storeys with balconies of
    // dark rails across its east-south-east front; the other sides are guessed.
    id: 'w1527441798', name: 'the staff house at Dischmastrasse 7a',
    exclude: [],
    floor: -8.21, storey: 2.98, base: -9.26, colour: C.paleCream, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[723.56, -1230.78], [723.63, -1231.14], [724.4, -1230.89], [723.28, -1225.46], [708.07, -1230.33], [709.61, -1235.15]], top: -2.91 },
      { ring: [[714.55, -1205.46], [717.67, -1208.23], [719.33, -1213.39], [720.42, -1213.04], [724.28, -1225.14], [708.07, -1230.33], [700.55, -1206.8], [704.78, -1205.44], [705.2, -1206.76], [708.35, -1205.76], [708.83, -1207.27]], top: 7.01 }
    ],
    roofs: [],
    outline: [[714.55, -1205.46], [717.67, -1208.23], [719.33, -1213.39], [720.42, -1213.04], [724.28, -1225.14], [723.28, -1225.46], [724.4, -1230.89], [723.63, -1231.14], [723.56, -1230.78], [709.61, -1235.15], [700.55, -1206.8], [704.78, -1205.44], [705.2, -1206.76], [708.35, -1205.76], [708.83, -1207.27]],
    cornice: { out: 0.35, thick: 0.35, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[720.42, -1213.04], [724.28, -1225.14]], s0: 0.5, s1: 12, floors: [-5.23, -2.25, 0.73, 3.71], depth: 1.5, rail: 'timber' }
    ],
    doors: [
      { on: [[717.67, -1208.23], [719.33, -1213.39]], s: 2.71, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A flat-roofed block of three storeys (2.47, its east end 1.55; batch 9 of 11/1753/1020) without an entry in the
    // building register, between the Talstrasse and the Dischmastrasse. The street views from the Talstrasse (2025) show
    // only its grey garden wall: grey render, dark frames, a garage door and a grey eaves slab are guessed.
    id: 'w117012173', name: 'the block north of the staff house at Dischmastrasse 7a',
    exclude: [{ x: 718.8, z: -1237, r: 3 }],
    floor: -7.86, storey: 3.3, base: -8.91, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 1.15, plinth: 0.35,
    parts: [
      { ring: [[725.95, -1242.19], [732.22, -1240.83], [739.17, -1251.44], [733.35, -1253.9], [726.36, -1244.09]], top: 1.55 },
      { ring: [[709.61, -1235.15], [712.76, -1245.49], [697.57, -1250.37], [702.63, -1266.82], [704.59, -1267.96], [733.52, -1254.14], [726.36, -1244.09], [723.56, -1230.78]], top: 2.47 }
    ],
    roofs: [],
    outline: [[723.56, -1230.78], [725.96, -1242.19], [732.22, -1240.83], [739.17, -1251.44], [733.35, -1253.9], [733.52, -1254.14], [704.59, -1267.96], [702.63, -1266.82], [697.57, -1250.37], [712.76, -1245.49], [709.61, -1235.15]],
    cornice: { out: 0.3, thick: 0.35, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[697.57, -1250.37], [712.76, -1245.49]], s: 7.98, w: 1.4, colour: [0.2, 0.2, 0.21] },
      { on: [[697.57, -1250.37], [712.76, -1245.49]], s: 4.79, w: 3.2, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  },
  {
    // Flats of 2012 (four storeys) under a flat roof (7.57; batch 5 of 11/1753/1020). No photograph that fits found: white
    // render, the top storey in larch boards, dark frames and glass balconies to the south are guessed after the new
    // houses of the street.
    id: 'w127025165', name: 'the flats at Dischmastrasse 9',
    exclude: [{ x: 734, z: -1197.6, r: 3 }],
    floor: -7.92, storey: 3.04, base: -8.97, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 4.24, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[728.55, -1202.28], [730.02, -1201.46], [732.71, -1205.89], [731.26, -1206.76], [735.02, -1212.97], [747.11, -1205.65], [732.86, -1182.11], [720.77, -1189.43]], top: 7.57 }
    ],
    roofs: [],
    outline: [[728.55, -1202.28], [730.02, -1201.46], [732.71, -1205.89], [731.26, -1206.76], [735.02, -1212.97], [747.11, -1205.65], [732.86, -1182.11], [720.77, -1189.43]],
    cornice: { out: 0.25, thick: 0.3, colour: [0.58, 0.58, 0.56] },
    balconies: [
      { on: [[720.77, -1189.43], [732.86, -1182.11]], s0: 0.5, s1: 13.5, floors: [-4.88, -1.84, 1.2, 4.24], depth: 1.8, rail: 'glass' },
      { on: [[732.86, -1182.11], [747.11, -1205.65]], s0: 0.5, s1: 27, floors: [-4.88, -1.84, 1.2, 4.24], depth: 1.8, rail: 'glass' }
    ],
    doors: [
      { on: [[728.55, -1202.28], [720.77, -1189.43]], s: 7.51, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // The Viglino (Dischmastrasse 11; three storeys): flat roofs stepping down the plot to the east (3.61, 1.46 and -1.23;
    // batch 11 of 11/1753/1020). The street views from the Talstrasse (2025) are too far to read it: greige render, brown
    // shutters, balconies with light metal rails and a dark eaves slab are guessed.
    id: 'w117012142', name: 'the Viglino at Dischmastrasse 11',
    exclude: [{ x: 752.3, z: -1225.8, r: 3 }],
    floor: -7.65, storey: 2.74, base: -8.7, colour: C.greige, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[748.8, -1219.29], [748.94, -1219.21], [747.18, -1215.74], [752.95, -1212.81], [750.86, -1208.7], [744.95, -1211.7]], top: -1.23 },
      { ring: [[750.35, -1237.1], [756.96, -1233.74], [754.8, -1229.5], [761.46, -1226.12], [766.29, -1235.64], [752.3, -1242.74], [749.99, -1238.19], [750.72, -1237.82]], top: -1.23 },
      { ring: [[747.18, -1215.74], [751.15, -1223.57], [751.66, -1223.31], [754.8, -1229.5], [761.46, -1226.12], [756.71, -1216.77], [756.11, -1217.08], [753.74, -1212.41]], top: 1.46 },
      { ring: [[737.82, -1230.33], [751.66, -1223.31], [756.96, -1233.74], [750.35, -1237.1], [750.72, -1237.82], [747.27, -1239.57], [746.78, -1238.61], [741.55, -1241.26], [738.2, -1234.68], [739.65, -1233.94]], top: 3.61 }
    ],
    roofs: [],
    outline: [[737.82, -1230.33], [751.15, -1223.57], [748.94, -1219.21], [748.8, -1219.29], [744.95, -1211.7], [750.86, -1208.7], [752.95, -1212.81], [753.74, -1212.41], [756.11, -1217.08], [756.71, -1216.77], [766.29, -1235.64], [752.3, -1242.74], [749.99, -1238.19], [747.27, -1239.57], [746.78, -1238.61], [741.55, -1241.26], [738.2, -1234.68], [739.65, -1233.94]],
    cornice: { out: 0.35, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[744.95, -1211.7], [750.86, -1208.7]], s0: 0.5, s1: 6, floors: [-4.91], depth: 1.4, rail: 'metal' },
      { on: [[750.86, -1208.7], [752.95, -1212.81]], s0: 0.5, s1: 4, floors: [-4.91], depth: 1.4, rail: 'metal' },
      { on: [[761.46, -1226.12], [766.29, -1235.64]], s0: 0.5, s1: 10, floors: [-4.91], depth: 1.4, rail: 'metal' },
      { on: [[753.74, -1212.41], [756.11, -1217.08]], s0: 0.5, s1: 4.5, floors: [-4.91, -2.17], depth: 1.4, rail: 'metal' },
      { on: [[756.71, -1216.77], [761.46, -1226.12]], s0: 0.5, s1: 9.75, floors: [-4.91, -2.17], depth: 1.4, rail: 'metal' },
      { on: [[737.82, -1230.33], [751.66, -1223.31]], s0: 0.5, s1: 14.75, floors: [-4.91, -2.17, 0.57], depth: 1.4, rail: 'metal' }
    ],
    doors: [
      { on: [[739.65, -1233.94], [737.82, -1230.33]], s: 2.02, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // Flats of 2013 (three storeys) under a wide saddle roof (ridge 6.5, eaves 1.3; batch 1 of 11/1753/1017), its eaves
    // reaching out over narrow bays on the east and the north (batches 12 and 3), a garage of a storey under a low roof on
    // the north (batch 2, which OpenStreetMap does not draw apart). A Mapillary view from the south (2013) shows it in
    // scaffolding under its roof: white render, a larch top storey, dark frames and glass balconies are guessed.
    id: 'w126895449', name: 'the flats at Dischmastrasse 30',
    exclude: [{ x: 775.9, z: -901.3, r: 3 }, { x: 764.9, z: -915.3, r: 3 }, { x: 770.3, z: -915, r: 3 }, { x: 767, z: -904.3, r: 3 }],
    floor: -9.65, storey: 2.71, base: -10.7, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -1.52, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[775.15, -896.53], [776.69, -895.97], [780.61, -906.71], [779.08, -907.27]], roof: 0 },
      { ring: [[758.91, -916.17], [759.45, -917.64], [770.31, -913.67], [769.77, -912.2]], roof: 1 },
      { ring: [[771.47, -911.58], [773.01, -915.8], [768.2, -917.57], [767.19, -914.81]], roof: 2, colour: C.lightGrey },
      { ring: [[776.36, -896.09], [774.98, -892.29], [753.1, -900.28], [758.91, -916.17]], roof: 3 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [775.83, 1.91, -895.48, 777.13, 1.91, -895.01, 775.15, 2.32, -896.53],
        [777.13, 1.91, -895.01, 779.35, 5.49, -901.07, 775.15, 2.32, -896.53],
        [779.35, 5.49, -901.07, 778.65, 5.49, -901.33, 775.15, 2.32, -896.53],
        [775.15, 2.32, -896.53, 778.65, 5.49, -901.33, 769.99, 5.49, -904.49],
        [769.99, 5.49, -904.49, 778.65, 5.49, -901.33, 779.08, 2.32, -907.27],
        [778.65, 5.49, -901.33, 779.35, 5.49, -901.07, 779.08, 2.32, -907.27],
        [779.35, 5.49, -901.07, 781.58, 1.91, -907.16, 779.08, 2.32, -907.27],
        [779.08, 2.32, -907.27, 781.58, 1.91, -907.16, 780.27, 1.91, -907.63]
      ]
    }, {
      skin: 'slate',
      tris: [
        [758.91, 1.62, -916.17, 766.61, 4.89, -914.16, 759.17, 1.62, -916.88],
        [766.61, 4.89, -914.16, 766.89, 4.89, -914.92, 759.17, 1.62, -916.88],
        [758.47, 1.31, -917.14, 759.17, 1.62, -916.88, 759, 1.31, -918.6],
        [759, 1.31, -918.6, 759.17, 1.62, -916.88, 767.15, 4.89, -915.63],
        [759.17, 1.62, -916.88, 766.89, 4.89, -914.92, 767.15, 4.89, -915.63],
        [767.15, 4.89, -915.63, 766.89, 4.89, -914.92, 771.27, 3.03, -914.12],
        [770.48, 3.03, -911.95, 771.27, 3.03, -914.12, 769.77, 3.35, -912.2],
        [771.27, 3.03, -914.12, 766.89, 4.89, -914.92, 769.77, 3.35, -912.2],
        [766.89, 4.89, -914.92, 766.61, 4.89, -914.16, 769.77, 3.35, -912.2],
        [769.77, 3.35, -912.2, 766.61, 4.89, -914.16, 766.36, 4.89, -913.45],
        [766.61, 4.89, -914.16, 758.91, 1.62, -916.17, 766.36, 4.89, -913.45]
      ]
    }, {
      skin: 'slate',
      tris: [
        [769.77, -0.5, -912.2, 771.47, -1.34, -911.58, 770.31, -0.5, -913.67],
        [771.47, -1.34, -911.58, 772.17, -1.68, -911.33, 770.31, -0.5, -913.67],
        [772.17, -1.68, -911.33, 773.97, -1.68, -916.25, 770.31, -0.5, -913.67],
        [773.97, -1.68, -916.25, 770.58, -0.14, -916.69, 770.31, -0.5, -913.67],
        [770.31, -0.5, -913.67, 770.58, -0.14, -916.69, 769.58, -0.14, -913.94],
        [769.58, -0.14, -913.94, 770.58, -0.14, -916.69, 767.19, -1.33, -914.81],
        [766.48, -1.68, -915.07, 767.19, -1.33, -914.81, 767.75, -1.68, -918.53],
        [767.19, -1.33, -914.81, 770.58, -0.14, -916.69, 767.75, -1.68, -918.53],
        [767.75, -1.68, -918.53, 770.58, -0.14, -916.69, 770.84, -0.14, -917.4],
        [770.58, -0.14, -916.69, 773.97, -1.68, -916.25, 770.84, -0.14, -917.4]
      ]
    }, {
      skin: 'slate',
      tris: [
        [759.17, 1.58, -916.88, 758.47, 1.26, -917.14, 758.91, 1.58, -916.17],
        [779.08, 2.3, -907.27, 770.12, 6.5, -912.08, 769.99, 5.47, -904.49],
        [775.15, 2.3, -896.53, 769.99, 5.47, -904.49, 764.31, 6.5, -896.19],
        [769.99, 5.47, -904.49, 770.12, 6.5, -912.08, 764.31, 6.5, -896.19],
        [764.31, 6.5, -896.19, 770.12, 6.5, -912.08, 766.36, 4.84, -913.45],
        [766.61, 4.84, -914.16, 766.36, 4.84, -913.45, 770.38, 6.5, -912.78],
        [766.36, 4.84, -913.45, 770.12, 6.5, -912.08, 770.38, 6.5, -912.78],
        [770.12, 6.5, -912.08, 779.08, 2.3, -907.27, 770.38, 6.5, -912.78],
        [770.38, 6.5, -912.78, 779.08, 2.3, -907.27, 781.75, 1.45, -908.62],
        [779.08, 2.3, -907.27, 780.29, 1.76, -906.83, 781.75, 1.45, -908.62],
        [780.29, 1.76, -906.83, 780.62, 1.62, -906.71, 781.75, 1.45, -908.62],
        [780.62, 1.62, -906.71, 778.6, 1.62, -901.19, 781.75, 1.45, -908.62],
        [781.75, 1.45, -908.62, 778.6, 1.62, -901.19, 775.42, 1.45, -891.33],
        [778.6, 1.62, -901.19, 776.69, 1.62, -895.97, 775.42, 1.45, -891.33],
        [776.69, 1.62, -895.97, 776.36, 1.76, -896.09, 775.42, 1.45, -891.33],
        [776.36, 1.76, -896.09, 775.15, 2.3, -896.53, 775.42, 1.45, -891.33],
        [775.42, 1.45, -891.33, 775.15, 2.3, -896.53, 764.06, 6.5, -895.48],
        [775.15, 2.3, -896.53, 764.31, 6.5, -896.19, 764.06, 6.5, -895.48],
        [764.06, 6.5, -895.48, 764.31, 6.5, -896.19, 752.14, 1.26, -899.84],
        [764.31, 6.5, -896.19, 766.36, 4.84, -913.45, 752.14, 1.26, -899.84],
        [766.36, 4.84, -913.45, 758.91, 1.58, -916.17, 752.14, 1.26, -899.84],
        [758.91, 1.58, -916.17, 758.47, 1.26, -917.14, 752.14, 1.26, -899.84]
      ]
    }],
    outline: [[758.91, -916.17], [753.1, -900.28], [774.98, -892.29], [776.36, -896.09], [776.69, -895.97], [780.61, -906.71], [779.08, -907.27], [775.4, -897.2]],
    more: [{ id: 'w126895449', ring: [[771.47, -911.58], [773.01, -915.8], [768.2, -917.57], [767.19, -914.81], [759.45, -917.64], [758.91, -916.17], [769.77, -912.2], [769.96, -912.72]] }],
    balconies: [
      { on: [[776.69, -895.97], [780.61, -906.71]], s0: 0.5, s1: 10.75, floors: [-6.94, -4.23, -1.52], depth: 1.5, rail: 'glass' },
      { on: [[776.69, -895.97], [780.61, -906.71]], s0: 2.5, s1: 9, floors: [1.19], depth: 1.5, rail: 'glass' },
      { on: [[758.91, -916.17], [769.77, -912.2]], s0: 0.75, s1: 11, floors: [-6.94, -4.23, -1.52], depth: 1.5, rail: 'glass' },
      { on: [[758.91, -916.17], [769.77, -912.2]], s0: 5, s1: 10.75, floors: [1.19], depth: 1.5, rail: 'glass' },
      { on: [[771.47, -911.58], [773.01, -915.8]], s0: 0.5, s1: 3.75, floors: [-6.94, -4.23], depth: 1.5, rail: 'glass' },
      { on: [[753.1, -900.28], [774.98, -892.29]], s0: 0.5, s1: 22.75, floors: [-6.94, -4.23, -1.52], depth: 1.5, rail: 'glass' },
      { on: [[753.1, -900.28], [774.98, -892.29]], s0: 5.25, s1: 18.75, floors: [1.19], depth: 1.5, rail: 'glass' }
    ],
    doors: [
      { on: [[776.69, -895.97], [780.61, -906.71]], s: 5.72, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // Flats of 1992 (the register's Mehrfamilienhaus B, five storeys): a block of many corners under a flat roof (8.9)
    // with its top storey set back (11.96; batch 6 of 11/1753/1020). No photograph that fits found: blush render, brown
    // shutters, timber balconies to the south and a dark eaves slab are guessed after the blocks of the Bündastrasse.
    id: 'w127025149', name: 'the flats B at Bündastrasse 1a',
    exclude: [{ x: 789, z: -1188.9, r: 3 }],
    floor: -6.03, storey: 2.93, base: -7.08, colour: C.blush, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[782.97, -1179.6], [783.38, -1180.32], [788.75, -1179.23], [794.84, -1179.42], [795.95, -1180.42], [804.2, -1180.67], [803.79, -1193.77], [802.29, -1193.68], [802.18, -1197.8], [788.06, -1197.11], [787.98, -1198.42], [781.02, -1198.2], [773.8, -1196.21], [775.68, -1190.21], [774.2, -1183.41], [776.4, -1180.85]], top: 8.9 },
      { ring: [[780.81, -1197.42], [787.34, -1197.78], [787.31, -1196.31], [799.97, -1196.74], [800.37, -1192.31], [798.95, -1191.03], [800.38, -1188.63], [796.65, -1186.33], [796.37, -1184.74], [792.41, -1181.79], [789.9, -1181.82], [788.57, -1183.42], [787.37, -1182.56], [784.77, -1183.26], [783.7, -1185.03], [782.57, -1184.21], [777.63, -1190.87], [778.8, -1191.44], [777.33, -1193.91], [780.89, -1196.15]], top: 11.96 }
    ],
    roofs: [],
    outline: [[782.97, -1179.6], [783.38, -1180.32], [788.75, -1179.23], [794.84, -1179.42], [795.95, -1180.42], [804.2, -1180.67], [803.79, -1193.77], [802.29, -1193.68], [802.18, -1197.8], [788.06, -1197.11], [787.98, -1198.42], [781.02, -1198.2], [773.8, -1196.21], [775.68, -1190.21], [774.2, -1183.41], [776.4, -1180.85]],
    cornice: { out: 0.45, thick: 0.35, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[783.38, -1180.32], [788.75, -1179.23]], s0: 0.5, s1: 4.75, floors: [-3.1, -0.17, 2.76, 5.69], depth: 1.6, rail: 'timberWhite' },
      { on: [[788.75, -1179.23], [794.84, -1179.42]], s0: 0.5, s1: 5.5, floors: [-3.1, -0.17, 2.76, 5.69], depth: 1.6, rail: 'timberWhite' },
      { on: [[795.95, -1180.42], [804.2, -1180.67]], s0: 0.5, s1: 7.75, floors: [-3.1, -0.17, 2.76, 5.69], depth: 1.6, rail: 'timberWhite' },
      { on: [[776.4, -1180.85], [782.97, -1179.6]], s0: 0.5, s1: 6, floors: [-3.1, -0.17, 2.76, 5.69], depth: 1.6, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[781.02, -1198.2], [773.8, -1196.21]], s: 3.74, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // Flats of five storeys: a block of many corners under a flat roof (9.2; batch 8 of 11/1753/1020), its top storeys set
    // back (12.24; batch 1). No photograph that fits found: pale cream render, green shutters, timber balconies to the
    // south and a dark eaves slab are guessed.
    id: 'w127025151', name: 'the flats at Bündastrasse 1b',
    exclude: [{ x: 819.6, z: -1224.7, r: 3 }, { x: 818.9, z: -1225.1, r: 3 }],
    floor: -5.01, storey: 2.78, base: -6.06, colour: C.paleCream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[836.3, -1216.33], [837.25, -1216.39], [837.62, -1210.17], [830.89, -1209.76], [830.86, -1210.38], [826.66, -1210.13], [826.52, -1212.37], [821.85, -1212.08], [821.75, -1213.72], [819.66, -1213.59], [819.42, -1217.61], [813.69, -1217.27], [813.82, -1215], [802.95, -1214.34], [802.57, -1220.76], [803.49, -1220.81], [802.97, -1229.34], [802.05, -1229.28], [801.78, -1233.71], [802.93, -1233.78], [802.83, -1235.37], [811.07, -1235.87], [810.86, -1239.25], [821.07, -1239.87], [821.26, -1236.82], [821.99, -1236.87], [822.24, -1232.79], [836.35, -1231.2], [836.68, -1225.75], [835.73, -1225.69]], top: 9.2 },
      { ring: [[807.42, -1234.54], [812.27, -1234.83], [812.33, -1233.85], [818.82, -1234.24], [818.89, -1233.09], [824.05, -1233.4], [824.36, -1228.42], [834.23, -1229.02], [834.75, -1220.36], [832.81, -1220.24], [833.08, -1215.74], [825.52, -1215.28], [825.46, -1216.35], [822.97, -1216.2], [822.72, -1220.43], [820.22, -1220.28], [820.11, -1222.04], [815.13, -1221.74], [815.2, -1220.61], [806.75, -1220.1], [806.37, -1226.44], [803.36, -1226.26], [802.98, -1232.64], [807.52, -1232.91]], top: 12.24 }
    ],
    roofs: [],
    outline: [[835.73, -1225.69], [836.68, -1225.75], [836.35, -1231.2], [824.1, -1232.58], [824.05, -1233.4], [822.21, -1233.29], [821.99, -1236.87], [821.26, -1236.82], [821.07, -1239.87], [810.86, -1239.25], [811.07, -1235.87], [802.83, -1235.37], [802.93, -1233.78], [801.78, -1233.71], [802.05, -1229.28], [802.97, -1229.34], [803.49, -1220.81], [802.57, -1220.76], [802.95, -1214.34], [813.82, -1215], [813.69, -1217.27], [819.42, -1217.61], [819.66, -1213.59], [821.75, -1213.72], [821.85, -1212.08], [826.52, -1212.37], [826.66, -1210.13], [830.86, -1210.38], [830.89, -1209.76], [837.62, -1210.17], [837.25, -1216.39], [836.3, -1216.33]],
    cornice: { out: 0.4, thick: 0.35, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[802.95, -1214.34], [813.82, -1215]], s0: 0.5, s1: 10.25, floors: [-2.23, 0.55, 3.33, 6.11], depth: 1.6, rail: 'timber' },
      { on: [[813.69, -1217.27], [819.42, -1217.61]], s0: 0.5, s1: 5, floors: [-2.23, 0.55, 3.33, 6.11], depth: 1.6, rail: 'timber' },
      { on: [[830.89, -1209.76], [837.62, -1210.17]], s0: 0.5, s1: 6, floors: [-2.23, 0.55, 3.33, 6.11], depth: 1.6, rail: 'timber' }
    ],
    doors: [
      { on: [[836.35, -1231.2], [822.24, -1232.79]], s: 7.1, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // Flats of 1990 (five storeys): a block of many corners under a flat roof (8.76) with its top storey set back (11.77;
    // batch 0 of 11/1753/1020). No photograph that fits found: salmon render, white shutters, balconies with light rails
    // to the south-east and a pale eaves slab are guessed.
    id: 'w127025173', name: 'the flats at Bündastrasse 5',
    exclude: [{ x: 866, z: -1201.4, r: 3 }],
    floor: -6.64, storey: 3.02, base: -7.69, colour: C.salmon, shutters: SHUTTERS.white, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[852.69, -1199.65], [854.34, -1194.32], [870.58, -1184.93], [873.81, -1185.59], [880.53, -1199.73], [868.08, -1206.53], [870.2, -1210.53], [858.32, -1217.65], [851.34, -1215.83], [853.4, -1208.49], [851.34, -1207.63], [853.36, -1199.94]], top: 8.76 },
      { ring: [[863.32, -1210.87], [867.24, -1208.13], [866.41, -1206.7], [870.95, -1204.08], [870.16, -1202.75], [872.82, -1201.31], [873.53, -1202.54], [878.63, -1199.65], [874.02, -1190.46], [869.71, -1192.9], [869.09, -1192], [867.93, -1192.67], [867.6, -1192.05], [864.08, -1194.26], [861.84, -1193.51], [859.67, -1195], [859.38, -1196.86], [856.96, -1198.42], [855.87, -1201.27], [856.51, -1202.23], [855.77, -1202.66], [857.07, -1204.86], [854.75, -1206.39], [853.31, -1212.08], [857.44, -1213.26], [858.53, -1215.69], [861.99, -1215.4]], top: 11.77 }
    ],
    roofs: [],
    outline: [[852.69, -1199.65], [854.34, -1194.32], [870.58, -1184.93], [873.81, -1185.59], [880.53, -1199.73], [868.08, -1206.53], [870.2, -1210.53], [858.32, -1217.65], [851.34, -1215.83], [853.4, -1208.49], [851.34, -1207.63], [853.36, -1199.94]],
    cornice: { out: 0.4, thick: 0.35, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[873.81, -1185.59], [880.53, -1199.73]], s0: 0.5, s1: 15, floors: [-3.62, -0.6, 2.42, 5.44], depth: 1.6, rail: 'metal' }
    ],
    doors: [
      { on: [[880.53, -1199.73], [868.08, -1206.53]], s: 7.09, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A long farm building under a low saddle roof (ridge 1.8, eaves -2.9; batch 0 of 11/1753/1018) without an entry in
    // the building register, by the farm at Dischmastrasse 29. No photograph found: a stone foot, dark boards with a row
    // of small windows, hay doors and a brown roof are guessed after the barns of the valley.
    id: 'w126895499', name: 'the barn by Dischmastrasse 29',
    exclude: [{ x: 891.9, z: -943.3, r: 3 }],
    floor: -8.06, storey: 2.71, base: -9.11, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -5.35, colour: C.barn },
    winUpTo: -5.35,
    parts: [
      { ring: [[899.2, -931.4], [891.31, -932.21], [890.33, -922.44], [880.98, -923.38], [885.06, -963.85], [902.4, -962.1]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [896.14, 1.83, -964.24, 895.99, 1.83, -962.75, 904.46, -1.18, -963.4],
        [902.86, -1.18, -947.63, 904.46, -1.18, -963.4, 901.37, -0.64, -947.73],
        [901.37, -0.64, -947.73, 904.46, -1.18, -963.4, 901.14, -0.56, -947.75],
        [904.46, -1.18, -963.4, 895.99, 1.83, -962.75, 901.14, -0.56, -947.75],
        [895.99, 1.83, -962.75, 892.9, 1.83, -932.06, 901.14, -0.56, -947.75],
        [900.76, -0.62, -942.31, 901.14, -0.56, -947.75, 900.51, -0.53, -942.32],
        [901.14, -0.56, -947.75, 892.9, 1.83, -932.06, 900.51, -0.53, -942.32],
        [900.51, -0.53, -942.32, 892.9, 1.83, -932.06, 899.8, -0.64, -932.16],
        [899.8, -0.64, -932.16, 892.9, 1.83, -932.06, 899.66, -0.66, -930.19],
        [901.1, -1.18, -930.09, 899.66, -0.66, -930.19, 901.06, -1.18, -929.73],
        [901.06, -1.18, -929.73, 899.66, -0.66, -930.19, 892.75, 1.83, -930.57],
        [899.66, -0.66, -930.19, 892.9, 1.83, -932.06, 892.75, 1.83, -930.57],
        [892.75, 1.83, -930.57, 892.9, 1.83, -932.06, 892.66, 1.79, -930.58],
        [891.67, 1.79, -920.8, 892.66, 1.79, -930.58, 879.34, -2.85, -922.04],
        [892.66, 1.79, -930.58, 892.9, 1.83, -932.06, 879.34, -2.85, -922.04],
        [879.34, -2.85, -922.04, 892.9, 1.83, -932.06, 883.72, -2.85, -965.49],
        [892.9, 1.83, -932.06, 895.99, 1.83, -962.75, 883.72, -2.85, -965.49],
        [895.99, 1.83, -962.75, 896.14, 1.83, -964.24, 883.72, -2.85, -965.49]
      ]
    }],
    outline: [[899.2, -931.4], [891.31, -932.21], [890.33, -922.44], [880.98, -923.38], [885.06, -963.85], [902.4, -962.1]],
    doors: [
      { on: [[880.98, -923.38], [890.33, -922.44]], s: 4.7, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[885.06, -963.85], [880.98, -923.38]], s: 10.17, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[885.06, -963.85], [880.98, -923.38]], s: 30.51, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // Flats of 2016 (three storeys) under a low saddle roof (ridge 5.2, eaves 3.6; batch 11 of 11/1754/1019), two
    // flat-roofed stair heads on its north (batches 13 and 21). The Mapillary views from the north (2014) were taken
    // before it was built: grey render, a larch top storey, dark frames and glass balconies are guessed after the new
    // houses of the street.
    id: 'w965239525', name: 'the flats at Bündastrasse 8a and 8b',
    exclude: [{ x: 908.8, z: -1120.7, r: 3 }, { x: 906.7, z: -1118, r: 3 }, { x: 912.4, z: -1110.7, r: 3 }, { x: 917.3, z: -1106.8, r: 3 }],
    floor: -7.74, storey: 2.74, base: -8.79, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 0.48, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[906.19, -1119.21], [906.42, -1122.51], [911.29, -1122.18], [911.07, -1118.88]], top: 4.46 },
      { ring: [[902.3, -1117.03], [910.87, -1116.4], [911.05, -1118.88], [902.48, -1119.46]], top: 3.53 },
      { ring: [[918.98, -1115.8], [918.15, -1104.61], [905.76, -1105.53], [906.58, -1116.71]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [918.62, 3.56, -1110.94, 912.37, 5.24, -1110.66, 918.15, 3.56, -1104.61],
        [918.15, 3.56, -1104.61, 912.37, 5.24, -1110.66, 913.6, 3.56, -1104.95],
        [913.6, 3.56, -1104.95, 912.37, 5.24, -1110.66, 905.76, 3.56, -1105.53],
        [905.76, 3.56, -1105.53, 912.37, 5.24, -1110.66, 906.58, 3.56, -1116.71],
        [906.58, 3.56, -1116.71, 912.37, 5.24, -1110.66, 910.87, 3.56, -1116.4],
        [910.87, 3.56, -1116.4, 912.37, 5.24, -1110.66, 918.98, 3.56, -1115.8],
        [912.37, 5.24, -1110.66, 918.62, 3.56, -1110.94, 918.98, 3.56, -1115.8]
      ]
    }],
    outline: [[906.58, -1116.71], [905.76, -1105.53], [918.15, -1104.61], [918.98, -1115.8], [910.87, -1116.4], [911.05, -1118.88], [911.07, -1118.88], [911.29, -1122.18], [906.42, -1122.51], [906.19, -1119.21], [902.48, -1119.46], [902.3, -1117.03]],
    balconies: [
      { on: [[905.76, -1105.53], [918.15, -1104.61]], s0: 0.5, s1: 11.75, floors: [-5, -2.26, 0.48], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[918.98, -1115.8], [906.58, -1116.71]], s: 6.22, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // Flats of 2008 (three storeys) under a saddle roof (ridge 7.8, eaves 3.0; batch 22 of 11/1754/1017), one of the three
    // houses at Dischmastrasse 35. No photograph that fits found: white render, a larch top storey, dark frames, glass
    // balconies and a slate roof are guessed, the same for all three.
    id: 'w126895367', name: 'the flats at Dischmastrasse 35a',
    exclude: [{ x: 916.8, z: -834.4, r: 3 }],
    floor: -7.75, storey: 2.72, base: -8.8, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 0.41, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[928.88, -831.61], [919.42, -846.32], [904.69, -837.21], [913.81, -822.43]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [904.7, 7.79, -837.21, 928.88, 7.79, -831.61, 919.73, 3.02, -847.68],
        [919.73, 3.02, -847.68, 928.88, 7.79, -831.61, 930.28, 7.79, -831.28],
        [930.28, 7.79, -831.28, 928.88, 7.79, -831.6, 913.48, 3.02, -821.06],
        [928.88, 7.79, -831.6, 928.88, 7.79, -831.61, 913.48, 3.02, -821.06],
        [928.88, 7.79, -831.61, 904.7, 7.79, -837.21, 913.48, 3.02, -821.06],
        [913.48, 3.02, -821.06, 904.7, 7.79, -837.21, 903.31, 7.79, -837.53],
        [904.7, 7.79, -837.21, 919.73, 3.02, -847.68, 903.31, 7.79, -837.53]
      ]
    }],
    outline: [[928.88, -831.61], [919.42, -846.32], [904.69, -837.21], [913.81, -822.43]],
    balconies: [
      { on: [[904.69, -837.21], [913.81, -822.43]], s0: 0.5, s1: 16.75, floors: [-5.03, -2.31, 0.41], depth: 1.6, rail: 'glass' },
      { on: [[904.69, -837.21], [913.81, -822.43]], s0: 0.5, s1: 8.75, floors: [3.13], depth: 1.6, rail: 'glass' },
      { on: [[913.81, -822.43], [928.88, -831.61]], s0: 0.5, s1: 17, floors: [-5.03, -2.31, 0.41], depth: 1.6, rail: 'glass' },
      { on: [[913.81, -822.43], [928.88, -831.61]], s0: 8.75, s1: 17, floors: [3.13], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[919.42, -846.32], [904.69, -837.21]], s: 8.66, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // The farm's pigsty of about 1900 and its sheds (Dischmastrasse 29.1 and 29.4): a barn under a saddle roof (ridge 3.9,
    // eaves 1.6; batch 10 of 11/1754/1017), a flat-roofed shed to the east (2.94; batch 4), a long low shed to the west
    // (-2.62; batch 8) and lean-tos on the north (batch 23 of 11/1754/1017, batch 1 of 11/1754/1018), which OpenStreetMap
    // does not draw apart. No photograph found: a stone foot, dark boards with a row of small windows, doors and a brown
    // roof are guessed.
    id: 'w126895324', name: 'the pigsty at Dischmastrasse 29',
    exclude: [{ x: 911.4, z: -932.7, r: 3 }, { x: 918.5, z: -929.1, r: 3 }, { x: 905.3, z: -922.5, r: 3 }, { x: 925.8, z: -931.6, r: 3 }, { x: 915.4, z: -940.2, r: 3 }],
    floor: -8.1, storey: 2.65, base: -9.15, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -5.45, colour: C.barn },
    winUpTo: -5.45,
    parts: [
      { ring: [[914.4, -935.56], [913.64, -929.19], [910.51, -929.56]], roof: 0 },
      { ring: [[913.64, -924.67], [914.42, -935.92], [923.56, -935.27], [922.78, -924.03]], roof: 1 },
      { ring: [[913.64, -924.67], [913.74, -926.2], [897.83, -927.81], [896.9, -918.64], [912.89, -917.03], [913.43, -924.68]], top: -2.62 },
      { ring: [[929.45, -924.81], [930.37, -937.86], [923.76, -938.32], [922.86, -925.27]], top: 2.94 },
      { ring: [[912.8, -936.1], [914.44, -935.93], [919.38, -935.57], [919.96, -940.47], [914, -940.95], [914.35, -946.4], [912.8, -946.6]], roof: 2 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [907.93, -0.27, -929.61, 913.86, -0.27, -928.91, 910.23, -0.23, -929.45],
        [910.5, -0.23, -929.43, 913.86, -0.27, -928.91, 910.51, -0.18, -929.56],
        [913.86, -0.27, -928.91, 914.03, 0.22, -930.37, 910.51, -0.18, -929.56],
        [910.51, -0.18, -929.56, 914.03, 0.22, -930.37, 910.8, 1.2, -933.72],
        [914.03, 0.22, -930.37, 914.13, 1.2, -933.32, 910.8, 1.2, -933.72],
        [910.8, 1.2, -933.72, 914.13, 1.2, -933.32, 910.94, 0.7, -935.69],
        [914.69, 0.53, -935.9, 914.72, 0.47, -936.15, 914.44, 0.53, -935.91],
        [914.72, 0.47, -936.15, 911.01, 0.47, -936.59, 914.42, 0.53, -935.91],
        [911.01, 0.47, -936.59, 910.99, 0.53, -936.34, 914.42, 0.53, -935.91],
        [910.99, 0.53, -936.34, 910.94, 0.7, -935.69, 914.42, 0.53, -935.91],
        [914.42, 0.53, -935.91, 910.94, 0.7, -935.69, 914.4, 0.63, -935.56],
        [910.94, 0.7, -935.69, 914.13, 1.2, -933.32, 914.4, 0.63, -935.56],
        [914.4, 0.63, -935.56, 914.13, 1.2, -933.32, 914.24, 1.2, -933.31],
        [914.13, 1.2, -933.32, 914.03, 0.22, -930.37, 914.24, 1.2, -933.31],
        [910.23, -0.23, -929.45, 913.86, -0.27, -928.91, 910.5, -0.23, -929.43]
      ]
    }, {
      skin: 'brown',
      tris: [
        [917.51, 3.91, -924.4, 918.31, 3.91, -935.64, 913.64, 1.95, -924.67],
        [913.25, 1.85, -922.05, 913.43, 1.85, -924.68, 912.7, 1.57, -922.09],
        [912.7, 1.57, -922.09, 913.43, 1.85, -924.68, 913.73, 1.57, -936.71],
        [913.43, 1.85, -924.68, 913.64, 1.95, -924.67, 913.73, 1.57, -936.71],
        [913.64, 1.95, -924.67, 918.31, 3.91, -935.64, 913.73, 1.57, -936.71],
        [913.73, 1.57, -936.71, 918.31, 3.91, -935.64, 918.36, 3.91, -936.39],
        [918.36, 3.91, -936.39, 918.31, 3.91, -935.64, 924.17, 1.65, -935.98],
        [924.17, 1.65, -935.98, 918.31, 3.91, -935.64, 923.46, 1.65, -925.73],
        [922.6, 1.86, -921.39, 923.34, 1.57, -921.34, 922.79, 1.86, -924.03],
        [923.34, 1.57, -921.34, 923.65, 1.57, -925.72, 922.79, 1.86, -924.03],
        [923.65, 1.57, -925.72, 923.46, 1.65, -925.73, 922.79, 1.86, -924.03],
        [922.79, 1.86, -924.03, 923.46, 1.65, -925.73, 922.78, 1.87, -924.03],
        [922.78, 1.87, -924.03, 923.46, 1.65, -925.73, 917.64, 3.87, -924.39],
        [923.46, 1.65, -925.73, 918.31, 3.91, -935.64, 917.64, 3.87, -924.39],
        [918.31, 3.91, -935.64, 917.39, 3.91, -922.51, 917.64, 3.87, -924.39],
        [917.64, 3.87, -924.39, 917.39, 3.91, -922.51, 917.5, 3.87, -922.5],
        [917.5, 3.87, -922.5, 917.39, 3.91, -922.51, 917.45, 3.87, -921.77],
        [917.39, 3.91, -922.51, 917.34, 3.91, -921.76, 917.45, 3.87, -921.77],
        [917.39, 3.91, -922.51, 918.31, 3.91, -935.64, 917.51, 3.91, -924.4]
      ]
    }, {
      skin: 'brown',
      tris: [
        [914.34, 1.03, -934.71, 914.4, 0.8, -935.56, 914.3, 1.03, -934.72],
        [914.69, 0.69, -935.9, 915.25, -0.66, -940.68, 914.44, 0.69, -935.93],
        [915.25, -0.66, -940.68, 911.32, -0.66, -941.15, 914.44, 0.69, -935.93],
        [914.44, 0.69, -935.93, 911.32, -0.66, -941.15, 910.99, 0.69, -936.34],
        [914.69, -0.36, -935.9, 919.38, -0.39, -935.57, 915.25, -1.03, -940.68],
        [919.38, -0.39, -935.57, 919.96, -1.07, -940.47, 915.25, -1.03, -940.68],
        [919.96, -1.07, -940.47, 914.59, -1.07, -941.11, 915.25, -1.03, -940.68],
        [915.25, -1.03, -940.68, 914.59, -1.07, -941.11, 914.55, -1.03, -940.77],
        [914.24, 0, -933.3, 914.34, -0.2, -934.71, 914.13, 0, -933.32],
        [914.13, 0, -933.32, 914.34, -0.2, -934.71, 914.3, -0.2, -934.72],
        [911.32, -1.27, -941.15, 913.81, -1.27, -940.86, 911.35, -1.27, -941.57],
        [910.83, -1.27, -941.6, 911.35, -1.27, -941.57, 911.2, -1.27, -946.89],
        [911.2, -1.27, -946.89, 911.35, -1.27, -941.57, 914.48, -1.27, -946.51],
        [911.35, -1.27, -941.57, 913.81, -1.27, -940.86, 914.48, -1.27, -946.51]
      ]
    }],
    steps: [
      [910.99, 0.46, -936.34, 910.99, 0.53, -936.34, 914.44, 0.46, -935.93],
      [914.44, 0.46, -935.93, 910.99, 0.53, -936.34, 914.44, 0.53, -935.93],
      [911.32, -1.27, -941.15, 911.32, -0.66, -941.15, 913.81, -1.27, -940.86],
      [913.81, -1.27, -940.86, 911.32, -0.66, -941.15, 914.55, -1.03, -940.77],
      [911.32, -0.66, -941.15, 915.25, -0.66, -940.68, 914.55, -1.03, -940.77],
      [914.55, -1.03, -940.77, 915.25, -0.66, -940.68, 915.25, -1.03, -940.68],
      [915.25, -1.03, -940.68, 915.25, -0.66, -940.68, 914.69, -0.36, -935.9],
      [915.25, -0.66, -940.68, 914.69, 0.69, -935.9, 914.69, -0.36, -935.9],
      [914.3, 1.03, -934.72, 914.3, -0.2, -934.72, 914.34, 1.03, -934.71],
      [914.34, 1.03, -934.71, 914.3, -0.2, -934.72, 914.34, -0.2, -934.71]
    ],
    outline: [[913.74, -926.2], [897.83, -927.81], [896.9, -918.64], [912.89, -917.03], [913.43, -924.68], [922.78, -924.03], [922.87, -925.27], [929.45, -924.81], [930.37, -937.86], [923.76, -938.32], [923.55, -935.27], [919.38, -935.57], [919.96, -940.47], [914, -940.95], [914.35, -946.4], [912.8, -946.6], [912.8, -936.1], [914.44, -935.93]],
    more: [{ id: 'w126895324', ring: [[914.39, -935.55], [910.51, -929.56], [913.64, -929.19]] }],
    doors: [
      { on: [[910.51, -929.56], [913.64, -929.19]], s: 1.58, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[896.9, -918.64], [912.89, -917.03]], s: 8.04, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // Flats of 2005 (four storeys) under a flat roof (14.43, its lower east wing 11.52; batch 3 of 11/1754/1023).
    // Mapillary views from the Mühlestrasse to its north-west (2019, sure: the bearing and the cube of the next house)
    // show white render, windows with dark frames, glass balconies set into the corners and a thin white eaves slab; the
    // south is built the same.
    id: 'w116881167', name: 'the flats at Mühlestrasse 1b',
    exclude: [{ x: 940.8, z: -1534.7, r: 3 }],
    floor: -0.35, storey: 2.9, base: -1.4, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[944.18, -1526.8], [952.2, -1525.09], [954.8, -1537.33], [946.78, -1539.04]], top: 11.52 },
      { ring: [[929.72, -1544.28], [941.79, -1541.72], [941.46, -1540.17], [946.78, -1539.04], [944.18, -1526.8], [926.79, -1530.5]], top: 14.43 }
    ],
    roofs: [],
    outline: [[926.79, -1530.5], [952.2, -1525.09], [954.8, -1537.33], [941.46, -1540.17], [941.79, -1541.72], [929.72, -1544.28]],
    cornice: { out: 0.3, thick: 0.25, colour: [0.58, 0.58, 0.56] },
    balconies: [
      { on: [[944.18, -1526.8], [952.2, -1525.09]], s0: 0.5, s1: 7.5, floors: [2.55, 5.45, 8.35], depth: 1.6, rail: 'glass' },
      { on: [[926.79, -1530.5], [944.18, -1526.8]], s0: 14.75, s1: 17.25, floors: [2.55], depth: 1.6, rail: 'glass' },
      { on: [[926.79, -1530.5], [944.18, -1526.8]], s0: 0.5, s1: 17.25, floors: [5.45, 8.35, 11.25], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[929.72, -1544.28], [926.79, -1530.5]], s: 7.04, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // Flats of 1961 (four storeys over the slope and the attic) under a saddle roof (ridge 11.8, eaves 6.4; batch 18 of
    // 11/1754/1017). Two web photographs of a house on the Dischmastrasse, before and after its renovation by Deuring
    // Oehninger (fairly sure: the architects' pictures are named after the Dischmastrasse, and the storeys and the roof
    // fit), show white render, a stack of balconies of brown boards across its gable front, shutters of natural wood and a
    // brown roof; the other sides are built the same.
    id: 'w126895420', name: 'the flats at Dischmastrasse 31',
    exclude: [{ x: 948.1, z: -874.9, r: 3 }],
    floor: -7.03, storey: 2.7, base: -8.08, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[954.37, -865.15], [959.65, -874.6], [941.75, -884.6], [936.47, -875.14]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [954.76, 6.36, -863.79, 945.51, 11.78, -870.09, 945.02, 11.78, -869.22],
        [945.02, 11.78, -869.22, 945.51, 11.78, -870.09, 935.11, 6.41, -874.75],
        [935.11, 6.41, -874.75, 945.51, 11.78, -870.09, 941.36, 6.41, -885.96],
        [945.51, 11.78, -870.09, 950.79, 11.78, -879.55, 941.36, 6.41, -885.96],
        [941.36, 6.41, -885.96, 950.79, 11.78, -879.55, 951.28, 11.78, -880.42],
        [951.28, 11.78, -880.42, 950.79, 11.78, -879.55, 961.01, 6.36, -874.99],
        [950.79, 11.78, -879.55, 945.51, 11.78, -870.09, 961.01, 6.36, -874.99],
        [945.51, 11.78, -870.09, 954.76, 6.36, -863.79, 961.01, 6.36, -874.99]
      ]
    }],
    outline: [[954.37, -865.15], [959.65, -874.6], [941.75, -884.6], [936.47, -875.14]],
    balconies: [
      { on: [[954.37, -865.15], [959.65, -874.6]], s0: 0.5, s1: 4.25, floors: [-4.33], depth: 1.5, rail: 'timber' },
      { on: [[954.37, -865.15], [959.65, -874.6]], s0: 0.5, s1: 10.25, floors: [-1.63, 1.07, 3.77], depth: 1.5, rail: 'timber' },
      { on: [[936.47, -875.14], [954.37, -865.15]], s0: 0.5, s1: 19.75, floors: [-4.33, -1.63, 1.07, 3.77], depth: 1.5, rail: 'timber' },
      { on: [[936.47, -875.14], [954.37, -865.15]], s0: 4.5, s1: 16, floors: [6.47], depth: 1.5, rail: 'timber' }
    ],
    doors: [
      { on: [[936.47, -875.14], [954.37, -865.15]], s: 10.25, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ],
    chimneys: [[948, -872.7, 12.68]]
  },
  {
    // Flats of 2008 (four storeys) under a saddle roof (ridge 8.9, eaves 4.1; batch 0 of 11/1754/1016), one of the three
    // houses at Dischmastrasse 35, built like the others.
    id: 'w126895405', name: 'the flats at Dischmastrasse 35b',
    exclude: [{ x: 950, z: -829.6, r: 3 }],
    floor: -6.96, storey: 2.82, base: -8.01, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 1.5, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[960.14, -832.37], [947.09, -839.69], [939.69, -826.91], [952.36, -819.36]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [960.14, 8.93, -832.37, 939.7, 8.93, -826.92, 952.71, 4.26, -817.99],
        [952.71, 4.26, -817.99, 939.7, 8.93, -826.92, 938.33, 8.93, -826.55],
        [938.33, 8.93, -826.55, 939.7, 8.93, -826.92, 946.71, 4.09, -841.04],
        [939.7, 8.93, -826.92, 960.14, 8.93, -832.37, 946.71, 4.09, -841.04],
        [946.71, 4.09, -841.04, 960.14, 8.93, -832.37, 961.53, 8.93, -832.74],
        [960.14, 8.93, -832.37, 952.71, 4.26, -817.99, 961.53, 8.93, -832.74]
      ]
    }],
    outline: [[960.14, -832.37], [947.09, -839.69], [939.69, -826.91], [952.36, -819.36]],
    balconies: [
      { on: [[939.69, -826.91], [952.36, -819.36]], s0: 0.5, s1: 14, floors: [-4.14, -1.32, 1.5], depth: 1.6, rail: 'glass' },
      { on: [[939.69, -826.91], [952.36, -819.36]], s0: 0.5, s1: 7.5, floors: [4.32], depth: 1.6, rail: 'glass' },
      { on: [[952.36, -819.36], [960.14, -832.37]], s0: 0.5, s1: 14.5, floors: [-4.14, -1.32, 1.5], depth: 1.6, rail: 'glass' },
      { on: [[952.36, -819.36], [960.14, -832.37]], s0: 7.25, s1: 14.5, floors: [4.32], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[960.14, -832.37], [947.09, -839.69]], s: 7.48, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // Flats of 2008 (four storeys) under a saddle roof (ridge 7.3, eaves 2.4; batch 1 of 11/1754/1016), one of the three
    // houses at Dischmastrasse 35, built like the others.
    id: 'w126895376', name: 'the flats at Dischmastrasse 35c',
    exclude: [{ x: 971, z: -805.9, r: 3 }],
    floor: -7.15, storey: 3.27, base: -8.2, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -0.61, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[981.4, -808.85], [968.11, -816.3], [960.47, -803.25], [973.42, -795.49]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [960.48, 7.35, -803.26, 981.4, 7.35, -808.85, 967.74, 2.44, -817.65],
        [967.74, 2.44, -817.65, 981.4, 7.35, -808.85, 982.79, 7.35, -809.22],
        [982.79, 7.35, -809.22, 981.4, 7.35, -808.85, 973.76, 2.58, -794.12],
        [981.4, 7.35, -808.85, 960.48, 7.35, -803.26, 973.76, 2.58, -794.12],
        [973.76, 2.58, -794.12, 960.48, 7.35, -803.26, 959.1, 7.35, -802.9],
        [960.48, 7.35, -803.26, 967.74, 2.44, -817.65, 959.1, 7.35, -802.9]
      ]
    }],
    outline: [[981.4, -808.85], [968.11, -816.3], [960.47, -803.25], [973.42, -795.49]],
    balconies: [
      { on: [[960.47, -803.25], [973.42, -795.49]], s0: 0.5, s1: 14.5, floors: [-3.88, -0.61], depth: 1.6, rail: 'glass' },
      { on: [[960.47, -803.25], [973.42, -795.49]], s0: 0.5, s1: 8, floors: [2.66], depth: 1.6, rail: 'glass' },
      { on: [[973.42, -795.49], [981.4, -808.85]], s0: 0.5, s1: 15, floors: [-3.88, -0.61], depth: 1.6, rail: 'glass' },
      { on: [[973.42, -795.49], [981.4, -808.85]], s0: 7.5, s1: 15, floors: [2.66], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[981.4, -808.85], [968.11, -816.3]], s: 7.62, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // The Bünda-Brücke (Museumstrasse 11; four storeys) under a saddle roof (ridge 15.3, eaves 11.6; batch 7 of
    // 11/1754/1022). A web photograph shows its name on the wall (sure): pale render, plain windows without shutters, dark
    // brown garage doors on the ground floor, a flat canopy over the door and dark eaves; the balconies to the south and
    // the sides it does not show are guessed.
    id: 'w116881179', name: 'the Bünda-Brücke at Museumstrasse 11',
    exclude: [{ x: 975.6, z: -1448.8, r: 3 }],
    floor: -3.45, storey: 3.02, base: -4.5, colour: C.offWhite, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[977.65, -1438.36], [986.13, -1450.15], [973.52, -1459.21], [965.04, -1447.41]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [972.03, 15.33, -1441.16, 972.61, 15.33, -1441.97, 963.65, 11.63, -1447.18],
        [963.65, 11.63, -1447.18, 972.61, 15.33, -1441.97, 973.29, 11.63, -1460.61],
        [972.61, 15.33, -1441.97, 981.09, 15.33, -1453.77, 973.29, 11.63, -1460.61],
        [973.29, 11.63, -1460.61, 981.09, 15.33, -1453.77, 981.67, 15.33, -1454.58],
        [981.67, 15.33, -1454.58, 981.09, 15.33, -1453.77, 987.52, 12.59, -1450.38],
        [987.52, 12.59, -1450.38, 981.09, 15.33, -1453.77, 977.88, 12.58, -1436.96],
        [981.09, 15.33, -1453.77, 972.61, 15.33, -1441.97, 977.88, 12.58, -1436.96],
        [972.61, 15.33, -1441.97, 972.03, 15.33, -1441.16, 977.88, 12.58, -1436.96]
      ]
    }],
    outline: [[977.65, -1438.36], [986.13, -1450.15], [973.52, -1459.21], [965.04, -1447.41]],
    balconies: [
      { on: [[977.65, -1438.36], [986.13, -1450.15]], s0: 0.5, s1: 14, floors: [-0.43, 2.59, 5.61, 8.63], depth: 1.4, rail: 'metal' },
      { on: [[965.04, -1447.41], [977.65, -1438.36]], s0: 0.5, s1: 15, floors: [-0.43, 2.59, 5.61, 8.63], depth: 1.4, rail: 'metal' },
      { on: [[965.04, -1447.41], [977.65, -1438.36]], s0: 6, s1: 12.5, floors: [11.65], depth: 1.4, rail: 'metal' }
    ],
    doors: [
      { on: [[973.52, -1459.21], [965.04, -1447.41]], s: 12.35, w: 1.4, colour: [0.2, 0.2, 0.21] },
      { on: [[973.52, -1459.21], [965.04, -1447.41]], s: 2.09, w: 2.6, colour: [0.16, 0.09, 0.06], garage: true },
      { on: [[973.52, -1459.21], [965.04, -1447.41]], s: 5.09, w: 2.6, colour: [0.16, 0.09, 0.06], garage: true },
      { on: [[973.52, -1459.21], [965.04, -1447.41]], s: 8.09, w: 2.6, colour: [0.16, 0.09, 0.06], garage: true }
    ]
  },
  {
    // Flats of 2005 (three storeys) under a flat roof (9.77; batch 7 of 11/1754/1023), built with Mühlestrasse 1b and in
    // its look (white render, dark frames, glass balconies, a thin white eaves slab); no photograph of its own.
    id: 'w116881200', name: 'the flats at Mühlestrasse 3c',
    exclude: [{ x: 977.9, z: -1520.7, r: 3 }],
    floor: -1.87, storey: 2.84, base: -2.92, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[970.42, -1529.73], [988.31, -1525.93], [985.28, -1511.7], [967.39, -1515.5]], top: 9.77 }
    ],
    roofs: [],
    outline: [[970.42, -1529.73], [988.31, -1525.93], [985.28, -1511.7], [967.39, -1515.5]],
    cornice: { out: 0.3, thick: 0.25, colour: [0.58, 0.58, 0.56] },
    balconies: [
      { on: [[967.39, -1515.5], [985.28, -1511.7]], s0: 0.5, s1: 17.75, floors: [0.97, 3.81, 6.65], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[985.28, -1511.7], [988.31, -1525.93]], s: 7.27, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // Flats of 2013 (four storeys) under a low saddle roof (ridge 14.3, eaves 10.8; batch 20 of 11/1754/1017), its stair
    // head on the south-west (13.6; batch 24). No photograph that fits found: white render, a larch top storey, dark
    // frames and glass balconies to the south-west are guessed after the new houses of the Spinnelenweg.
    id: 'w1302199053', name: 'the flats at Spinnelenweg 5, 7 and 9',
    exclude: [{ x: 978.2, z: -903.4, r: 3 }, { x: 979.9, z: -908, r: 3 }],
    floor: -0.55, storey: 2.91, base: -1.6, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 8.18, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[977.8, -900.91], [979.79, -899.82], [982.06, -903.95], [976.59, -906.97], [974.32, -902.82], [975.88, -901.96], [975.94, -902.07], [977.86, -901.01]], top: 13.6 },
      { ring: [[986.91, -898.57], [991.59, -907.1], [972.78, -917.41], [968.11, -908.89]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [988.91, 11.67, -908.57, 989.29, 14.35, -902.9, 992.94, 11.11, -907.49],
        [992.94, 11.11, -907.49, 989.29, 14.35, -902.9, 990.16, 14.35, -902.42],
        [990.16, 14.35, -902.42, 989.29, 14.35, -902.9, 987.31, 11.11, -897.22],
        [989.29, 14.35, -902.9, 984.32, 11.66, -899.99, 987.31, 11.11, -897.22],
        [987.31, 11.11, -897.22, 984.32, 11.66, -899.99, 980.43, 11.02, -900.99],
        [980.43, 11.02, -900.99, 984.32, 11.66, -899.99, 980.92, 11.61, -901.86],
        [980.92, 11.61, -901.86, 984.32, 11.66, -899.99, 981.39, 12.19, -902.73],
        [981.39, 12.19, -902.73, 984.32, 11.66, -899.99, 982.06, 12.95, -903.95],
        [977.23, 12.95, -906.6, 970.36, 14.21, -912.99, 976.59, 12.95, -906.97],
        [974.96, 10.94, -903.99, 975.44, 11.54, -904.87, 966.75, 10.84, -908.49],
        [975.44, 11.54, -904.87, 976.59, 12.95, -906.97, 966.75, 10.84, -908.49],
        [976.59, 12.95, -906.97, 970.36, 14.21, -912.99, 966.75, 10.84, -908.49],
        [966.75, 10.84, -908.49, 970.36, 14.21, -912.99, 969.61, 14.35, -913.7],
        [970.36, 14.21, -912.99, 970.48, 14.35, -913.22, 969.61, 14.35, -913.7],
        [970.48, 14.35, -913.22, 970.6, 14.21, -913.43, 969.61, 14.35, -913.7],
        [969.61, 14.35, -913.7, 970.6, 14.21, -913.43, 972.39, 10.84, -918.77],
        [992.94, 11.11, -907.49, 972.39, 10.84, -918.77, 980.8, 10.97, -914.11],
        [980.8, 10.97, -914.11, 972.39, 10.84, -918.77, 979.18, 13.02, -911.15],
        [972.39, 10.84, -918.77, 970.6, 14.21, -913.43, 979.18, 13.02, -911.15],
        [979.18, 13.02, -911.15, 970.6, 14.21, -913.43, 978.04, 14.35, -909.07],
        [970.6, 14.21, -913.43, 970.48, 14.35, -913.22, 978.04, 14.35, -909.07],
        [970.48, 14.35, -913.22, 970.36, 14.21, -912.99, 978.04, 14.35, -909.07],
        [970.36, 14.21, -912.99, 977.23, 12.95, -906.6, 978.04, 14.35, -909.07],
        [977.23, 12.95, -906.6, 982.06, 12.95, -903.95, 978.04, 14.35, -909.07],
        [980.8, 12.37, -914.11, 978.04, 14.35, -909.07, 987.76, 12.37, -910.29],
        [987.76, 12.37, -910.29, 978.04, 14.35, -909.07, 985, 14.35, -905.25],
        [978.04, 14.35, -909.07, 982.06, 12.95, -903.95, 985, 14.35, -905.25],
        [982.06, 12.95, -903.95, 984.32, 11.66, -899.99, 985, 14.35, -905.25],
        [984.32, 11.66, -899.99, 989.29, 14.35, -902.9, 985, 14.35, -905.25],
        [989.29, 14.35, -902.9, 988.91, 11.67, -908.57, 985, 14.35, -905.25],
        [985, 14.35, -905.25, 988.91, 11.67, -908.57, 987.08, 11.92, -909.05],
        [987.08, 11.92, -909.05, 988.91, 11.67, -908.57, 987.76, 11.07, -910.29],
        [988.91, 11.67, -908.57, 992.94, 11.11, -907.49, 987.76, 11.07, -910.29],
        [992.94, 11.11, -907.49, 980.8, 10.97, -914.11, 987.76, 11.07, -910.29]
      ]
    }],
    outline: [[986.91, -898.57], [991.59, -907.1], [972.78, -917.41], [968.11, -908.89], [975.44, -904.87], [974.32, -902.82], [975.88, -901.96], [975.94, -902.07], [977.86, -901.01], [977.8, -900.91], [979.79, -899.82], [980.91, -901.86]],
    balconies: [
      { on: [[968.11, -908.89], [986.91, -898.57]], s0: 0.5, s1: 7.85, floors: [2.36, 5.27, 8.18], depth: 1.6, rail: 'glass' },
      { on: [[968.11, -908.89], [986.91, -898.57]], s0: 15.1, s1: 20.9, floors: [2.36, 5.27, 8.18], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[991.59, -907.1], [972.78, -917.41]], s: 10.73, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // The Büel (Dischmastrasse 33; five storeys over the slope) under a saddle roof (ridge 10.9, eaves 6.2; batch 5 of
    // 11/1754/1017). No photograph that fits found: white render, green shutters, a top storey of dark logs, timber
    // balconies to the south and a dark roof are guessed.
    id: 'w126895409', name: 'the Büel at Dischmastrasse 33',
    exclude: [{ x: 992.9, z: -844.2, r: 3 }],
    floor: -6.95, storey: 3.2, base: -8, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 2.65, colour: C.logs },
    parts: [
      { ring: [[1005.94, -844.51], [986.33, -855.45], [979.86, -843.86], [999.47, -832.92]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [986.33, 6.23, -855.45, 979.86, 6.23, -843.86, 996.04, 10.87, -850.03],
        [1005.94, 6.21, -844.51, 996.04, 10.87, -850.03, 999.47, 6.21, -832.92],
        [999.47, 6.21, -832.92, 996.04, 10.87, -850.03, 989.58, 10.87, -838.44],
        [996.04, 10.87, -850.03, 979.86, 6.23, -843.86, 989.58, 10.87, -838.44]
      ]
    }],
    outline: [[1005.94, -844.51], [986.33, -855.45], [979.86, -843.86], [999.47, -832.92]],
    balconies: [
      { on: [[979.86, -843.86], [999.47, -832.92]], s0: 0.5, s1: 21.75, floors: [-3.75, -0.55, 2.65], depth: 1.3, rail: 'timber' },
      { on: [[979.86, -843.86], [999.47, -832.92]], s0: 5, s1: 17.25, floors: [5.85], depth: 1.3, rail: 'timber' },
      { on: [[999.47, -832.92], [1005.94, -844.51]], s0: 0.5, s1: 4.75, floors: [-3.75], depth: 1.3, rail: 'timber' },
      { on: [[999.47, -832.92], [1005.94, -844.51]], s0: 0.5, s1: 12.75, floors: [-0.55, 2.65], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[979.86, -843.86], [999.47, -832.92]], s: 11.23, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[992.99, -846.41, 11.77]]
  },
  {
    // The garage of 2014 at Spinnelenweg 9.1 under a flat roof (5.49; batch 6 of 11/1754/1017), two storeys over the lane.
    // No photograph: grey concrete, a wide garage door, a row of windows over it are guessed.
    id: 'w1528038105', name: 'the garage at Spinnelenweg 9.1',
    exclude: [{ x: 994.2, z: -918.8, r: 3 }, { x: 982.1, z: -925.6, r: 3 }],
    floor: -0.79, storey: 2.99, base: -1.84, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.2, plinth: 0.35,
    parts: [
      { ring: [[981.83, -921.79], [985.1, -927.7], [1006.56, -915.82], [1003.29, -909.91]], top: 5.49 }
    ],
    roofs: [],
    outline: [[981.83, -921.79], [985.1, -927.7], [1006.56, -915.82], [1003.29, -909.91]],
    cornice: { out: 0.15, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[981.83, -921.79], [1003.29, -909.91]], s: 12.26, w: 1.4, colour: [0.2, 0.2, 0.21] },
      { on: [[981.83, -921.79], [1003.29, -909.91]], s: 12.26, w: 5, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  },
  {
    // Flats of 2006 (four storeys) under a saddle roof with gables to the side (ridge 11.8, eaves 6.7; batch 1 of
    // 11/1754/1015). No photograph that fits found: pale cream render, a larch top storey, dark frames, balconies of larch
    // boards to the south and a brown roof are guessed.
    id: 'w126895418', name: 'the flats at Schwarzhornweg 4',
    exclude: [{ x: 995.1, z: -683.2, r: 3 }],
    floor: -6.08, storey: 3.18, base: -7.13, colour: C.paleCream, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 3.46, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[1002.31, -668.76], [1011.14, -682.42], [987.82, -697.48], [978.99, -683.82]], roof: 0 },
      { ring: [[985.21, -685.37], [982.26, -687.27], [986.62, -694.01], [989.57, -692.11]], roof: 0 },
      { ring: [[1005.1, -682.08], [1008.45, -679.91], [1004.1, -673.17], [1000.74, -675.34]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [1008.45, 8.69, -679.91, 1005.1, 8.69, -682.08, 1006.46, 10.1, -676.82],
        [1005.1, 8.69, -682.08, 999.67, 10.1, -681.21, 1006.46, 10.1, -676.82],
        [1004.1, 8.69, -673.17, 1006.46, 10.1, -676.82, 1000.74, 8.69, -675.34],
        [1006.46, 10.1, -676.82, 999.67, 10.1, -681.21, 1000.74, 8.69, -675.34],
        [1000.74, 8.69, -675.34, 999.67, 10.1, -681.21, 990.58, 11.82, -676.34],
        [991.14, 10.1, -686.72, 990.58, 11.82, -676.34, 999.41, 11.82, -689.99],
        [990.58, 11.82, -676.34, 999.67, 10.1, -681.21, 999.41, 11.82, -689.99],
        [999.67, 10.1, -681.21, 1005.1, 8.69, -682.08, 999.41, 11.82, -689.99],
        [999.41, 11.82, -689.99, 1005.1, 8.69, -682.08, 999.95, 11.82, -690.83],
        [999.95, 11.82, -690.83, 1005.1, 8.69, -682.08, 1012.52, 6.66, -682.71],
        [1005.1, 8.69, -682.08, 1008.45, 7.31, -679.91, 1012.52, 6.66, -682.71],
        [1008.45, 7.31, -679.91, 1004.1, 7.31, -673.17, 1012.52, 6.66, -682.71],
        [1012.52, 6.66, -682.71, 1004.1, 7.31, -673.17, 1002.61, 6.66, -667.38],
        [1004.1, 7.31, -673.17, 1000.74, 8.69, -675.34, 1002.61, 6.66, -667.38],
        [1002.61, 6.66, -667.38, 1000.74, 8.69, -675.34, 990.04, 11.82, -675.5],
        [1000.74, 8.69, -675.34, 990.58, 11.82, -676.34, 990.04, 11.82, -675.5],
        [977.61, 6.9, -683.52, 990.04, 11.82, -675.5, 985.21, 8.69, -685.37],
        [990.04, 11.82, -675.5, 990.58, 11.82, -676.34, 985.21, 8.69, -685.37],
        [990.58, 11.82, -676.34, 991.14, 10.1, -686.72, 985.21, 8.69, -685.37],
        [982.26, 8.69, -687.27, 985.21, 8.69, -685.37, 984.62, 10.1, -690.93],
        [985.21, 8.69, -685.37, 991.14, 10.1, -686.72, 984.62, 10.1, -690.93],
        [986.62, 8.69, -694.01, 984.62, 10.1, -690.93, 989.57, 8.69, -692.11],
        [984.62, 10.1, -690.93, 991.14, 10.1, -686.72, 989.57, 8.69, -692.11],
        [991.14, 10.1, -686.72, 999.41, 11.82, -689.99, 989.57, 8.69, -692.11],
        [999.41, 11.82, -689.99, 999.95, 11.82, -690.83, 989.57, 8.69, -692.11],
        [999.95, 11.82, -690.83, 987.52, 6.9, -698.86, 989.57, 8.69, -692.11],
        [989.57, 8.69, -692.11, 987.52, 6.9, -698.86, 986.62, 7.52, -694.01],
        [986.62, 7.52, -694.01, 987.52, 6.9, -698.86, 982.26, 7.52, -687.27],
        [987.52, 6.9, -698.86, 977.61, 6.9, -683.52, 982.26, 7.52, -687.27],
        [977.61, 6.9, -683.52, 985.21, 8.69, -685.37, 982.26, 7.52, -687.27]
      ]
    }],
    outline: [[1002.31, -668.76], [1011.14, -682.42], [987.82, -697.48], [978.99, -683.82]],
    balconies: [
      { on: [[1002.31, -668.76], [1011.14, -682.42]], s0: 0.5, s1: 15.75, floors: [-2.9, 0.28, 3.46], depth: 1.6, rail: 'timberLight' },
      { on: [[978.99, -683.82], [1002.31, -668.76]], s0: 0.5, s1: 27.25, floors: [-2.9, 0.28, 3.46], depth: 1.6, rail: 'timberLight' },
      { on: [[978.99, -683.82], [1002.31, -668.76]], s0: 5.75, s1: 21.5, floors: [6.64], depth: 1.6, rail: 'timberLight' }
    ],
    doors: [
      { on: [[1002.31, -668.76], [1011.14, -682.42]], s: 8.13, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A row of four flat-roofed buildings of two storeys along the Solaria lane (-1.51, -0.91, 2.28 and 0.95, falling to
    // the west; batch 9 of 11/1754/1016, one batch over all four): the garage at Solaria 7.1 at its east end and the three
    // OpenStreetMap draws west of it (w126895439, w126895320, w126895503; the biogas round's "Solaria" stop names the west
    // end). No photograph: grey, white, greige and cream render, rows of windows and a garage door are guessed.
    id: 'w126895428', name: 'the low row along the Solaria lane',
    exclude: [{ x: 972.9, z: -776.9, r: 3 }],
    floor: -7.07, storey: 2.65, base: -8.12, colour: C.lightGrey, shutters: SHUTTERS.none, bay: 1.2, plinth: 0.35,
    also: ['w126895503', 'w126895320', 'w126895439'],
    parts: [
      { ring: [[943.5, -783.66], [943.64, -786.06], [939.62, -786.31], [939.24, -780.08], [942.65, -779.87], [942.5, -777.48], [954.15, -776.76], [954.36, -780.16], [954.5, -780.15], [954.67, -782.97]], top: -1.51, colour: C.greige },
      { ring: [[953.87, -772.17], [954.36, -780.16], [959.78, -779.82], [959.7, -778.65], [964.82, -778.34], [964.72, -776.83], [974.38, -776.23], [973.93, -768.94], [958.12, -769.92], [958.24, -771.89]], top: -0.91, colour: C.offWhite },
      { ring: [[1005.55, -767.94], [989.1, -768.96], [989.51, -775.5], [989.13, -775.53], [989.54, -782.17], [1006.37, -781.13]], top: 0.95 },
      { ring: [[973.86, -767.81], [988.98, -766.88], [989.51, -775.5], [974.4, -776.44]], top: 2.28, colour: C.cream }
    ],
    roofs: [],
    outline: [[1006.37, -781.13], [989.54, -782.17], [989.13, -775.53], [974.4, -776.44], [974.39, -776.23], [964.72, -776.83], [964.82, -778.34], [959.7, -778.65], [959.78, -779.82], [954.5, -780.15], [954.67, -782.97], [943.5, -783.66], [943.64, -786.06], [939.62, -786.31], [939.24, -780.08], [942.65, -779.87], [942.5, -777.48], [954.15, -776.76], [953.87, -772.17], [958.24, -771.89], [958.12, -769.92], [973.93, -768.94], [973.86, -767.81], [988.98, -766.88], [989.11, -768.96], [1005.55, -767.94]],
    cornice: { out: 0.2, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[953.87, -772.17], [958.24, -771.89]], s: 2.19, w: 1.4, colour: [0.2, 0.2, 0.21] },
      { on: [[953.87, -772.17], [958.24, -771.89]], s: 2.19, w: 3, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  },
  {
    // The flats Bünda-Wiese of 1969 (four storeys) under a saddle roof (ridge 15.6, eaves 11.8; batch 2 of 11/1754/1022).
    // No photograph that fits found: white render, brown shutters, timber balconies to the south and a brown roof are
    // guessed.
    id: 'w116881207', name: 'the Bünda-Wiese at Museumstrasse 9',
    exclude: [{ x: 997.2, z: -1473.9, r: 3 }],
    floor: -3.35, storey: 3.03, base: -4.4, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[999.09, -1463.4], [1007.73, -1475.01], [995.27, -1484.27], [986.63, -1472.66]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [1003.15, 15.58, -1479.66, 1002.56, 15.58, -1478.85, 1009.13, 12.37, -1475.22],
        [1009.13, 12.37, -1475.22, 1002.56, 15.58, -1478.85, 999.3, 12.37, -1462],
        [1002.56, 15.58, -1478.85, 993.92, 15.57, -1467.24, 999.3, 12.37, -1462],
        [999.3, 12.37, -1462, 993.92, 15.57, -1467.24, 993.32, 15.57, -1466.44],
        [993.32, 15.57, -1466.44, 993.92, 15.57, -1467.24, 985.23, 11.77, -1472.45],
        [985.23, 11.77, -1472.45, 993.92, 15.57, -1467.24, 995.06, 11.77, -1485.67],
        [993.92, 15.57, -1467.24, 1002.56, 15.58, -1478.85, 995.06, 11.77, -1485.67],
        [1002.56, 15.58, -1478.85, 1003.15, 15.58, -1479.66, 995.06, 11.77, -1485.67]
      ]
    }],
    outline: [[999.09, -1463.4], [1007.73, -1475.01], [995.27, -1484.27], [986.63, -1472.66]],
    balconies: [
      { on: [[999.09, -1463.4], [1007.73, -1475.01]], s0: 0.5, s1: 13.75, floors: [-0.32, 2.71, 5.74, 8.77], depth: 1.4, rail: 'timber' },
      { on: [[986.63, -1472.66], [999.09, -1463.4]], s0: 0.5, s1: 15, floors: [-0.32, 2.71, 5.74, 8.77], depth: 1.4, rail: 'timber' },
      { on: [[986.63, -1472.66], [999.09, -1463.4]], s0: 5.75, s1: 12, floors: [11.8], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[995.27, -1484.27], [986.63, -1472.66]], s: 7.24, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The flats Heimgut of 1984 (two storeys over the slope, three on the north) under flat roofs (3.72, its lower south
    // wing 0.67; batch 11 of 11/1754/1016). No photograph that fits found: cream render, brown shutters, timber balconies
    // and a dark eaves slab are guessed.
    id: 'w126895492', name: 'the Heimgut at Spinnelenweg 1',
    exclude: [{ x: 1001.6, z: -796, r: 3 }],
    floor: -6.23, storey: 3.22, base: -7.28, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1006.82, -782.79], [992.15, -783.69], [992.78, -793.84], [995.18, -793.69], [995.09, -792.16], [1007.35, -791.4]], top: 0.67 },
      { ring: [[1009.38, -791.28], [995.09, -792.16], [995.39, -797.05], [993.27, -797.18], [993.64, -803.15], [996.11, -803], [996.48, -809.07], [1011.08, -808.17], [1010.35, -796.3], [1009.69, -796.33]], top: 3.72 }
    ],
    roofs: [],
    outline: [[1009.69, -796.33], [1010.35, -796.3], [1011.08, -808.17], [996.48, -809.07], [996.11, -803], [993.64, -803.15], [993.27, -797.18], [995.39, -797.05], [995.18, -793.69], [992.78, -793.84], [992.15, -783.69], [1006.82, -782.79], [1007.35, -791.4], [1009.38, -791.28]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[992.15, -783.69], [1006.82, -782.79]], s0: 0.5, s1: 14, floors: [-3.01], depth: 1.4, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[1006.82, -782.79], [1007.35, -791.4]], s: 4.31, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // Flats of 1971 (three storeys) under a saddle roof (ridge 9.8, eaves 6.3; batch 21 of 11/1754/1017). No photograph
    // that fits found: pale pink render, green shutters, a log top storey, carved balconies and a brown roof are guessed.
    id: 'w126895459', name: 'the flats at Spinnelenweg 3',
    exclude: [{ x: 1004.8, z: -886.7, r: 3 }],
    floor: -3.13, storey: 3.11, base: -4.18, colour: C.palePink, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 3.09, colour: C.logs },
    parts: [
      { ring: [[1001.65, -895.17], [994, -884.31], [1003.04, -877.95], [1008.58, -885.81], [1012.56, -883], [1015.66, -887.4], [1007.78, -892.95], [1006.79, -891.55]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [1012.75, 6.32, -881.96, 1016.7, 6.32, -887.58, 1008.76, 7.9, -884.77],
        [1016.7, 6.32, -887.58, 1007.95, 9.78, -893.74, 1008.76, 7.9, -884.77],
        [1007.95, 9.78, -893.74, 1006.54, 9.78, -891.73, 1008.76, 7.9, -884.77],
        [1006.54, 9.78, -891.73, 998.89, 9.78, -880.87, 1008.76, 7.9, -884.77],
        [1008.76, 7.9, -884.77, 998.89, 9.78, -880.87, 1003.22, 7.9, -876.9],
        [1003.22, 7.9, -876.9, 998.89, 9.78, -880.87, 998.46, 9.78, -880.26],
        [998.46, 9.78, -880.26, 998.89, 9.78, -880.87, 992.95, 8.2, -884.13],
        [992.95, 8.2, -884.13, 998.89, 9.78, -880.87, 1001.46, 8.2, -896.22],
        [998.89, 9.78, -880.87, 1006.54, 9.78, -891.73, 1001.46, 8.2, -896.22],
        [1001.46, 8.2, -896.22, 1006.54, 9.78, -891.73, 1006.61, 9.68, -892.6],
        [1006.54, 9.78, -891.73, 1007.95, 9.78, -893.74, 1006.61, 9.68, -892.6],
        [1006.61, 9.68, -892.6, 1007.95, 9.78, -893.74, 1007.59, 9.68, -893.99]
      ]
    }],
    outline: [[1001.65, -895.17], [994, -884.31], [1003.04, -877.95], [1008.58, -885.81], [1012.56, -883], [1015.66, -887.4], [1007.78, -892.95], [1006.79, -891.55]],
    balconies: [
      { on: [[994, -884.31], [1003.04, -877.95]], s0: 0.5, s1: 10.5, floors: [-0.02, 3.09], depth: 1.2, rail: 'carved' },
      { on: [[994, -884.31], [1003.04, -877.95]], s0: 1.25, s1: 9.25, floors: [6.2], depth: 1.2, rail: 'carved' },
      { on: [[1003.04, -877.95], [1008.58, -885.81]], s0: 0.5, s1: 9, floors: [-0.02, 3.09], depth: 1.2, rail: 'carved' },
      { on: [[1008.58, -885.81], [1012.56, -883]], s0: 0.5, s1: 4.25, floors: [-0.02, 3.09], depth: 1.2, rail: 'carved' },
      { on: [[1012.56, -883], [1015.66, -887.4]], s0: 0.5, s1: 4.75, floors: [-0.02, 3.09], depth: 1.2, rail: 'carved' }
    ],
    doors: [
      { on: [[1001.65, -895.17], [994, -884.31]], s: 6.64, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1003.89, -889.54, 10.68]]
  },
  {
    // The flats Bünda-Mühle of 1968 (four storeys) under a long saddle roof (ridge 19.1, eaves 14.2; batch 10 of
    // 11/1754/1023), which holds the house OpenStreetMap draws apart to its east (w1527437011). No photograph that fits
    // found: pale yellow render, green shutters, timber balconies to the south and a brown roof are guessed.
    id: 'w116881262', name: 'the Bünda-Mühle at Museumstrasse 7 and 7a',
    exclude: [{ x: 1032.2, z: -1498.4, r: 3 }],
    floor: -2.65, storey: 2.79, base: -3.7, colour: C.paleYellow, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1527437011'],
    parts: [
      { ring: [[1035.01, -1506.43], [1021.73, -1512.2], [1014.82, -1496.28], [1041.97, -1484.49], [1049.48, -1501.78], [1035.61, -1507.81]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [1038.69, 19.06, -1507.56, 1038.29, 19.06, -1506.64, 1050.8, 14.35, -1502.3],
        [1038.29, 19.06, -1506.64, 1030.78, 19.06, -1489.35, 1050.8, 14.35, -1502.3],
        [1050.8, 14.35, -1502.3, 1030.78, 19.06, -1489.35, 1042.49, 14.35, -1483.17],
        [1042.49, 14.35, -1483.17, 1030.78, 19.06, -1489.35, 1030.38, 19.06, -1488.43],
        [1030.38, 19.06, -1488.43, 1030.78, 19.06, -1489.35, 1013.51, 14.16, -1495.77],
        [1021.22, 14.16, -1513.52, 1013.51, 14.16, -1495.77, 1034.5, 18.02, -1507.75],
        [1013.51, 14.16, -1495.77, 1030.78, 19.06, -1489.35, 1034.5, 18.02, -1507.75],
        [1030.78, 19.06, -1489.35, 1038.29, 19.06, -1506.64, 1034.5, 18.02, -1507.75],
        [1034.5, 18.02, -1507.75, 1038.29, 19.06, -1506.64, 1035.09, 18.02, -1509.12],
        [1038.29, 19.06, -1506.64, 1038.69, 19.06, -1507.56, 1035.09, 18.02, -1509.12]
      ]
    }],
    outline: [[1035.01, -1506.43], [1021.73, -1512.2], [1014.82, -1496.28], [1041.97, -1484.49], [1049.48, -1501.78], [1035.61, -1507.81]],
    balconies: [
      { on: [[1014.82, -1496.28], [1041.97, -1484.49]], s0: 0.5, s1: 29, floors: [0.14, 2.93, 5.72, 8.51, 11.3], depth: 1.4, rail: 'timber' },
      { on: [[1014.82, -1496.28], [1041.97, -1484.49]], s0: 8, s1: 24.25, floors: [14.09], depth: 1.4, rail: 'timber' },
      { on: [[1041.97, -1484.49], [1049.48, -1501.78]], s0: 0.5, s1: 18.25, floors: [0.14, 2.93, 5.72, 8.51, 11.3], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[1035.01, -1506.43], [1021.73, -1512.2]], s: 7.24, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house of three storeys under a flat roof (6.09; batch 16 of 11/1754/1017). No photograph that fits found: white
    // render, green shutters, balconies with light rails to the south and a dark eaves slab are guessed.
    id: 'w126895325', name: 'the house at Büelweg 1',
    exclude: [{ x: 1033.2, z: -836.1, r: 3 }],
    floor: -6, storey: 2.95, base: -7.05, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1025.81, -832.17], [1034.86, -828.13], [1034.68, -827.72], [1042.52, -824.21], [1046.87, -833.94], [1046.03, -834.32], [1047.44, -837.46], [1041.48, -840.12], [1041.75, -840.73], [1025.35, -848.07], [1023.87, -844.76], [1022.95, -845.17], [1018.82, -835.94], [1026.05, -832.7]], top: 6.09 }
    ],
    roofs: [],
    outline: [[1025.81, -832.17], [1034.86, -828.13], [1034.68, -827.72], [1042.52, -824.21], [1046.87, -833.94], [1046.03, -834.32], [1047.44, -837.46], [1041.48, -840.12], [1041.75, -840.73], [1025.35, -848.07], [1023.87, -844.76], [1022.95, -845.17], [1018.82, -835.94], [1026.05, -832.7]],
    cornice: { out: 0.4, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[1025.81, -832.17], [1034.86, -828.13]], s0: 0.5, s1: 9.25, floors: [-3.05, -0.1, 2.85], depth: 1.4, rail: 'metal' },
      { on: [[1034.68, -827.72], [1042.52, -824.21]], s0: 0.5, s1: 8, floors: [-3.05, -0.1, 2.85], depth: 1.4, rail: 'metal' },
      { on: [[1042.52, -824.21], [1046.87, -833.94]], s0: 0.5, s1: 10, floors: [-3.05, -0.1, 2.85], depth: 1.4, rail: 'metal' },
      { on: [[1018.82, -835.94], [1026.05, -832.7]], s0: 0.5, s1: 7.25, floors: [-3.05, -0.1, 2.85], depth: 1.4, rail: 'metal' }
    ],
    doors: [
      { on: [[1047.44, -837.46], [1041.48, -840.12]], s: 3.26, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house of three storeys under a saddle roof and a lower wing on its north (ridge 8.9, eaves 1.5; batch 7 of
    // 11/1754/1017, which holds the wing OpenStreetMap draws apart, w1528038104). No photograph found: cream render, brown
    // shutters, a log top storey, carved balconies and a brown roof are guessed.
    id: 'w126895467', name: 'the house at Spinnelenweg 8',
    exclude: [{ x: 1037.1, z: -892.6, r: 3 }],
    floor: -3.99, storey: 2.65, base: -5.04, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1528038104'],
    timber: { from: -1.34, colour: C.logs },
    parts: [
      { ring: [[1027.07, -885.26], [1028.51, -896.91], [1036.78, -895.89], [1037.5, -901.73], [1046.98, -900.56], [1046.26, -894.73], [1046.83, -894.66], [1045.57, -884.42], [1041.45, -884.93], [1041.26, -883.51]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [1041.26, 7.29, -883.51, 1041.45, 7.29, -884.93, 1036.05, 8.87, -884.15],
        [1027.07, 5.89, -885.26, 1036.05, 8.87, -884.15, 1028.51, 5.89, -896.91],
        [1028.51, 5.89, -896.91, 1036.05, 8.87, -884.15, 1037.48, 8.87, -895.81],
        [1036.05, 8.87, -884.15, 1041.45, 7.29, -884.93, 1037.48, 8.87, -895.81],
        [1037.48, 8.87, -895.81, 1041.45, 7.29, -884.93, 1046.83, 6.04, -894.66],
        [1046.83, 6.04, -894.66, 1041.45, 7.29, -884.93, 1045.57, 6.04, -884.42],
        [1046.26, 1.47, -894.73, 1046.98, 1.47, -900.56, 1041.72, 3.59, -895.29],
        [1046.98, 1.47, -900.56, 1042.44, 3.59, -901.12, 1041.72, 3.59, -895.29],
        [1042.44, 3.59, -901.12, 1037.5, 1.47, -901.73, 1041.72, 3.59, -895.29],
        [1037.5, 1.47, -901.73, 1036.78, 1.47, -895.89, 1041.72, 3.59, -895.29]
      ]
    }],
    steps: [
      [1028.51, 5.89, -896.91, 1037.48, 8.87, -895.81, 1036.78, 1.47, -895.89],
      [1036.78, 1.47, -895.89, 1037.48, 8.87, -895.81, 1041.72, 3.59, -895.29],
      [1037.48, 8.87, -895.81, 1046.83, 6.04, -894.66, 1041.72, 3.59, -895.29],
      [1041.72, 3.59, -895.29, 1046.83, 6.04, -894.66, 1046.26, 1.47, -894.73]
    ],
    outline: [[1027.07, -885.26], [1028.51, -896.91], [1036.78, -895.89], [1037.5, -901.73], [1046.98, -900.56], [1046.26, -894.73], [1046.83, -894.66], [1045.57, -884.42], [1041.45, -884.93], [1041.26, -883.51]],
    balconies: [
      { on: [[1041.45, -884.93], [1045.57, -884.42]], s0: 0.5, s1: 3.5, floors: [-1.34, 1.31], depth: 1.2, rail: 'carved' },
      { on: [[1041.45, -884.93], [1045.57, -884.42]], s0: 0.5, s1: 2.75, floors: [3.96], depth: 1.2, rail: 'carved' },
      { on: [[1027.07, -885.26], [1041.26, -883.51]], s0: 0.5, s1: 13.75, floors: [-1.34, 1.31], depth: 1.2, rail: 'carved' },
      { on: [[1027.07, -885.26], [1041.26, -883.51]], s0: 1.75, s1: 13.75, floors: [3.96], depth: 1.2, rail: 'carved' }
    ],
    doors: [
      { on: [[1028.51, -896.91], [1027.07, -885.26]], s: 5.87, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1037.44, -888.12, 9.77]]
  },
  {
    // Flats of 1960 (seven storeys): a tower under a flat roof (14.87) over a long wing of two storeys (1.78; batch 2 of
    // 11/1755/1017). No photograph that fits found: white render, rows of plain windows, balconies with light metal rails
    // to the south and a grey eaves slab are guessed after the blocks of that time.
    id: 'w126895339', name: 'the flats at Büelweg 5',
    exclude: [{ x: 1074, z: -866.4, r: 3 }],
    floor: -5.6, storey: 3.3, base: -6.65, colour: C.white, shutters: SHUTTERS.none, bay: 0.95, plinth: 0.35,
    parts: [
      { ring: [[1083.35, -882.73], [1089.53, -879.96], [1089.12, -879.04], [1096.73, -875.63], [1093.87, -869.24], [1093.29, -869.5], [1090.06, -861.74], [1083.24, -864.79], [1083.02, -864.3], [1076.23, -867.34], [1076.4, -867.73], [1071.26, -870.03], [1072.4, -872.56], [1057.78, -879.1], [1055.35, -873.67], [1052.31, -875.03], [1047.78, -864.89], [1055.68, -861.36], [1056.89, -864.05], [1073.37, -856.69], [1071.74, -853.06], [1081.81, -848.56], [1086.28, -858.55], [1089.12, -857.28], [1092.64, -865.16], [1093.73, -864.67], [1096.57, -871.03], [1097.6, -870.53], [1100, -875.75], [1083.62, -883.34]], top: 1.78 },
      { ring: [[1079.22, -884.57], [1089.53, -879.96], [1089.12, -879.04], [1096.73, -875.63], [1093.87, -869.24], [1093.29, -869.5], [1090.06, -861.74], [1083.24, -864.79], [1083.02, -864.3], [1076.23, -867.34], [1076.4, -867.73], [1071.26, -870.03], [1075.15, -878.71], [1076.36, -878.17]], top: 14.87 }
    ],
    roofs: [],
    outline: [[1072.39, -872.56], [1057.78, -879.1], [1055.35, -873.67], [1052.31, -875.03], [1047.78, -864.89], [1055.68, -861.36], [1056.89, -864.05], [1073.37, -856.69], [1071.74, -853.06], [1081.81, -848.56], [1086.28, -858.55], [1089.12, -857.28], [1092.64, -865.16], [1093.73, -864.67], [1096.57, -871.03], [1097.6, -870.53], [1100, -875.75], [1083.62, -883.34], [1083.35, -882.73], [1079.22, -884.57], [1076.36, -878.17], [1075.15, -878.71]],
    cornice: { out: 0.3, thick: 0.35, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[1047.78, -864.89], [1055.68, -861.36]], s0: 0.5, s1: 8, floors: [-2.3], depth: 1.5, rail: 'metal' },
      { on: [[1056.89, -864.05], [1073.37, -856.69]], s0: 0.5, s1: 17.5, floors: [-2.3], depth: 1.5, rail: 'metal' },
      { on: [[1071.74, -853.06], [1081.81, -848.56]], s0: 0.5, s1: 10.5, floors: [-2.3], depth: 1.5, rail: 'metal' },
      { on: [[1081.81, -848.56], [1086.28, -858.55]], s0: 0.5, s1: 10.25, floors: [-2.3], depth: 1.5, rail: 'metal' },
      { on: [[1089.12, -857.28], [1092.64, -865.16]], s0: 0.5, s1: 8, floors: [-2.3], depth: 1.5, rail: 'metal' },
      { on: [[1093.73, -864.67], [1096.57, -871.03]], s0: 0.5, s1: 6.25, floors: [-2.3], depth: 1.5, rail: 'metal' }
    ],
    doors: [
      { on: [[1072.4, -872.56], [1057.78, -879.1]], s: 8.01, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house of four storeys under a flat roof (8.93; batch 2 of 11/1755/1016). No photograph that fits found: pale pink
    // render, white shutters, balconies with light rails to the south and a pale eaves slab are guessed.
    id: 'w126895413', name: 'the house at Büelweg 7',
    exclude: [{ x: 1078.6, z: -832.3, r: 3 }],
    floor: -5.88, storey: 2.9, base: -6.93, colour: C.palePink, shutters: SHUTTERS.white, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1071.25, -828.28], [1080.29, -824.24], [1080.11, -823.83], [1087.95, -820.32], [1092.31, -830.05], [1091.47, -830.43], [1092.87, -833.56], [1086.91, -836.23], [1087.18, -836.84], [1070.78, -844.17], [1069.3, -840.86], [1068.38, -841.28], [1064.25, -832.05], [1071.48, -828.81]], top: 8.93 }
    ],
    roofs: [],
    outline: [[1071.25, -828.28], [1080.29, -824.24], [1080.11, -823.83], [1087.95, -820.32], [1092.31, -830.05], [1091.47, -830.43], [1092.87, -833.56], [1086.91, -836.23], [1087.18, -836.84], [1070.78, -844.17], [1069.3, -840.86], [1068.38, -841.28], [1064.25, -832.05], [1071.48, -828.81]],
    cornice: { out: 0.4, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[1071.25, -828.28], [1080.29, -824.24]], s0: 0.5, s1: 9.25, floors: [-2.98, -0.08, 2.82, 5.72], depth: 1.4, rail: 'metal' },
      { on: [[1080.11, -823.83], [1087.95, -820.32]], s0: 0.5, s1: 8, floors: [-2.98, -0.08, 2.82, 5.72], depth: 1.4, rail: 'metal' },
      { on: [[1087.95, -820.32], [1092.31, -830.05]], s0: 0.5, s1: 10, floors: [-2.98, -0.08, 2.82, 5.72], depth: 1.4, rail: 'metal' },
      { on: [[1064.25, -832.05], [1071.48, -828.81]], s0: 0.5, s1: 7.25, floors: [-2.98, -0.08, 2.82, 5.72], depth: 1.4, rail: 'metal' }
    ],
    doors: [
      { on: [[1087.18, -836.84], [1070.78, -844.17]], s: 8.98, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house of two storeys and the attic under a saddle roof (ridge 8.4, eaves 5.3; batch 8 of 11/1755/1019) with a
    // lower wing under a roof of its own on the east (batch 3). Mapillary views from the Mattawaldstrasse to its
    // north-west (2014, sure: the bearing) show white render, a gable of brown boards, a chimney and a carport under the
    // wing's roof; the register's 2026 for it is a rebuilding after the survey.
    id: 'w127034491', name: 'the house at Mattawaldstrasse 2',
    exclude: [{ x: 1143.5, z: -1073.8, r: 3 }, { x: 1152.5, z: -1076.3, r: 3 }],
    floor: -4.01, storey: 3.09, base: -5.06, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 2.17, colour: C.larch },
    parts: [
      { ring: [[1152.09, -1072.01], [1145.72, -1065.26], [1134.91, -1075.46], [1141.29, -1082.21]], roof: 0 },
      { ring: [[1146.3, -1077.48], [1150.55, -1081.98], [1157.91, -1075.03], [1153.71, -1070.57]], roof: 1 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [1140.08, 8.43, -1070.58, 1146.46, 8.43, -1077.33, 1141.25, 5.26, -1083.63],
        [1141.25, 5.26, -1083.63, 1146.46, 8.43, -1077.33, 1147.14, 8.43, -1078.06],
        [1147.14, 8.43, -1078.06, 1146.46, 8.43, -1077.33, 1153.51, 5.26, -1072.05],
        [1146.46, 8.43, -1077.33, 1140.08, 8.43, -1070.58, 1153.51, 5.26, -1072.05],
        [1153.51, 5.26, -1072.05, 1140.08, 8.43, -1070.58, 1145.76, 5.26, -1063.84],
        [1145.76, 5.26, -1063.84, 1140.08, 8.43, -1070.58, 1139.4, 8.43, -1069.85],
        [1139.4, 8.43, -1069.85, 1140.08, 8.43, -1070.58, 1133.5, 5.26, -1075.42],
        [1140.08, 8.43, -1070.58, 1141.25, 5.26, -1083.63, 1133.5, 5.26, -1075.42]
      ]
    }, {
      skin: 'brown',
      tris: [
        [1152.09, 2.8, -1072.01, 1154.14, 3.78, -1078.59, 1150.67, 3.44, -1073.36],
        [1150.67, 3.44, -1073.36, 1154.14, 3.78, -1078.59, 1149.89, 3.78, -1074.09],
        [1149.89, 3.78, -1074.09, 1154.14, 3.78, -1078.59, 1146.3, 2.36, -1077.48],
        [1145.57, 2.07, -1078.17, 1146.3, 2.36, -1077.48, 1150.5, 2.07, -1083.39],
        [1146.3, 2.36, -1077.48, 1154.14, 3.78, -1078.59, 1150.5, 2.07, -1083.39],
        [1150.5, 2.07, -1083.39, 1154.14, 3.78, -1078.59, 1154.83, 3.78, -1079.31],
        [1154.83, 3.78, -1079.31, 1154.14, 3.78, -1078.59, 1159.33, 1.76, -1075.06],
        [1154.14, 3.78, -1078.59, 1152.09, 2.8, -1072.01, 1159.33, 1.76, -1075.06],
        [1159.33, 1.76, -1075.06, 1152.09, 2.8, -1072.01, 1153.75, 1.76, -1069.16],
        [1153.75, 1.76, -1069.16, 1152.09, 2.8, -1072.01, 1151.45, 2.79, -1071.33]
      ]
    }],
    outline: [[1141.29, -1082.21], [1134.91, -1075.46], [1145.72, -1065.26], [1152.09, -1072.01]],
    more: [{ id: 'w127034491', ring: [[1153.71, -1070.57], [1157.91, -1075.03], [1150.55, -1081.98], [1146.3, -1077.48]] }],
    doors: [
      { on: [[1157.91, -1075.03], [1150.55, -1081.98]], s: 5.06, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1152.27, -1075.3, 4.68]]
  },
  {
    // Flats in a house of about 1900 (three storeys) on the slope under a saddle roof (ridge 20.0, eaves 15.7; batch 4 of
    // 11/1756/1018). No photograph found: cream render, green shutters, a log top storey, carved balconies and a brown
    // roof are guessed after the old houses of the valley.
    id: 'w127034451', name: 'the house at Mattawaldstrasse 1',
    exclude: [{ x: 1260, z: -1005.7, r: 3 }],
    floor: 7.91, storey: 2.65, base: 6.86, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 13.21, colour: C.logs },
    parts: [
      { ring: [[1260.35, -994.09], [1269.11, -999.64], [1258.02, -1017.16], [1250.8, -1012.58], [1258.19, -1000.9], [1256.62, -999.99]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [1263.74, 19.98, -1009.99, 1262.9, 19.98, -1009.46, 1270.49, 15.71, -999.33],
        [1255.21, 18.77, -1000.33, 1260.04, 15.71, -992.71, 1256.79, 18.74, -1001.25],
        [1260.04, 15.71, -992.71, 1270.49, 15.71, -999.33, 1256.79, 18.74, -1001.25],
        [1270.49, 15.71, -999.33, 1262.9, 19.98, -1009.46, 1256.79, 18.74, -1001.25],
        [1262.9, 19.98, -1009.46, 1255.67, 19.98, -1004.88, 1256.79, 18.74, -1001.25],
        [1256.79, 18.74, -1001.25, 1255.67, 19.98, -1004.88, 1254.83, 19.98, -1004.35],
        [1254.83, 19.98, -1004.35, 1255.67, 19.98, -1004.88, 1249.42, 16.66, -1012.89],
        [1255.67, 19.98, -1004.88, 1262.9, 19.98, -1009.46, 1249.42, 16.66, -1012.89],
        [1249.42, 16.66, -1012.89, 1262.9, 19.98, -1009.46, 1258.33, 16.66, -1018.54],
        [1262.9, 19.98, -1009.46, 1263.74, 19.98, -1009.99, 1258.33, 16.66, -1018.54]
      ]
    }],
    outline: [[1260.35, -994.09], [1269.11, -999.64], [1258.02, -1017.16], [1250.8, -1012.58], [1258.19, -1000.9], [1256.62, -999.99]],
    balconies: [
      { on: [[1260.35, -994.09], [1269.11, -999.64]], s0: 0.5, s1: 9.75, floors: [10.56, 13.21], depth: 1.2, rail: 'carved' },
      { on: [[1250.8, -1012.58], [1258.19, -1000.9]], s0: 0.5, s1: 4.25, floors: [10.56], depth: 1.2, rail: 'carved' },
      { on: [[1250.8, -1012.58], [1258.19, -1000.9]], s0: 0.5, s1: 13.25, floors: [13.21], depth: 1.2, rail: 'carved' },
      { on: [[1250.8, -1012.58], [1258.19, -1000.9]], s0: 4.25, s1: 13.25, floors: [15.86], depth: 1.2, rail: 'carved' },
      { on: [[1256.62, -999.99], [1260.35, -994.09]], s0: 0.75, s1: 6.25, floors: [10.56], depth: 1.2, rail: 'carved' },
      { on: [[1256.62, -999.99], [1260.35, -994.09]], s0: 0.5, s1: 6.25, floors: [13.21], depth: 1.2, rail: 'carved' }
    ],
    doors: [
      { on: [[1260.35, -994.09], [1269.11, -999.64]], s: 5.19, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1260.14, -1008.78, 20.88]]
  },
  {
    // A flat-roofed garage and store of two low storeys (-3.41; batch 16 of 11/1752/1019) that OpenStreetMap does not
    // have; the streamed tiles left it a blank box. No photograph: grey concrete, a few windows and a garage door are
    // guessed.
    id: null, name: 'the garage on the Dischmastrasse',
    exclude: [{ x: 717.5, z: -1089.4, r: 3 }],
    floor: -9.09, storey: 2.69, base: -10.14, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.2, plinth: 0.35,
    parts: [
      { ring: [[723.24, -1082.32], [726.03, -1090.96], [712.32, -1096.33], [708.97, -1088.27]], top: -3.41 }
    ],
    roofs: [],
    outline: [[723.24, -1082.32], [726.03, -1090.96], [712.32, -1096.33], [708.97, -1088.27]],
    cornice: { out: 0.15, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[726.03, -1090.96], [712.32, -1096.33]], s: 7.36, w: 1.4, colour: [0.2, 0.2, 0.21] },
      { on: [[726.03, -1090.96], [712.32, -1096.33]], s: 5.15, w: 3.2, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  },
  {
    // A flat-roofed building of two low storeys (-0.97; batch 2 of 11/1753/1020) that OpenStreetMap does not have, between
    // the flats at Dischmastrasse 9 and Bündastrasse 1a; the streamed tiles left it a blank box. No photograph: greige
    // render, a few windows and a garage door are guessed.
    id: null, name: 'the shed by the Bündastrasse',
    exclude: [{ x: 768.9, z: -1168.5, r: 3 }],
    floor: -6.91, storey: 2.82, base: -7.96, colour: C.greige, shutters: SHUTTERS.none, bay: 1.2, plinth: 0.35,
    parts: [
      { ring: [[758.99, -1166.4], [759.32, -1161.24], [770.7, -1162.3], [773.47, -1168.11], [778.11, -1168.55], [778.82, -1170.09], [768.17, -1175.32], [763.95, -1166.95]], top: -0.97 }
    ],
    roofs: [],
    outline: [[758.99, -1166.4], [759.32, -1161.24], [770.7, -1162.3], [773.47, -1168.11], [778.11, -1168.55], [778.82, -1170.09], [768.17, -1175.32], [763.95, -1166.95]],
    cornice: { out: 0.15, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[759.32, -1161.24], [770.7, -1162.3]], s: 5.71, w: 1.4, colour: [0.2, 0.2, 0.21] },
      { on: [[759.32, -1161.24], [770.7, -1162.3]], s: 3.43, w: 3.2, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  }
];
lowerHouses('spinnelenweg', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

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
 * OpenStreetMap does not have (js/spinnelenweg.js gives it colliders of its own)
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
  // on the path south of the flats at Horlaubenstrasse 2b where the street views were taken, looking north at its loggias
  horlauben: [507, 8.7, -1029, 502, 14, -1068],
  // on the Dischmastrasse south-east of the staff house, looking north-west at it, the flats at Dischmastrasse 9 to the
  // right and the Viglino behind
  dischma: [732, -5.4, -1148, 712, 0.7, -1205],
  // on the Bündastrasse south of the flats at Bündastrasse 1b and 5, looking north at their balconies
  buenda: [848, -5.8, -1150, 845, 4.1, -1205],
  // on the Spinnelenweg south-east of the flats at Spinnelenweg 5–9, looking north-west at them, the garage before them and
  // Spinnelenweg 3 and 8 to the right
  spinnelen: [1032, -2.6, -942, 990, 6.6, -908],
  // on the Mühlestrasse north-west of the flats at Mühlestrasse 1b where the street views were taken
  muehle: [904, 3.2, -1562, 942, 8.9, -1535],
  // north-west of the Bünda-Brücke, looking at its name, its door and its garages
  bruecke: [950, -1.0, -1468, 972, 4.5, -1452]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
