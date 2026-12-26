// The houses of the Chumma hamlets between Frauenkirch and Glaris and the farms round them (js/chummastrasse.js), grouped by
// hamlet: the Gasthaus Mühle with its timber annex and stable, the farmhouses, houses of flats, stables and barns of the
// Chummastrasse, the Lengmattastrasse and the Landwasserstrasse 40–44 on the valley floor with the sawmill zur Mühle and the
// substation Unterschnitt; the farmhouses, barns and stables of Zün on the slope above; the farms of the Höfjistrasse; the
// barns of the Rinerhornstrasse and the old farmhouses of the Waldweg in the forest's clearings, and three sheds by the
// drag lifts' valley stations under the Rinerhorn: forty buildings of the round's list by hand in one module, and four sheds
// in no list. Each its surveyed volumes, its roofs and its look. Pure data and frame maths, shared by the browser module and
// the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
// Photographs: Mapillary has no street view of any of these buildings. Web searches (one per named building): for the
// Gasthaus Mühle at Chummastrasse 7 its own photographs (off-white render, green shutters, its name across the gable, a
// timber annex beside it). The searches for the Lärchahüs, the sawmill zur Mühle, Bärenfels, the Zünihus, the substation
// Unterschnitt and the Ferienhaus im Wald found other buildings. The rest is built in the style of its hamlet: Walser
// farmhouses (a whitewashed ground floor under dark logs) and chalets, stables and barns of dark boards on rubble feet (grey
// weathered boards in the forest's clearings), the houses of today in white render under a top storey of larch boards with
// glass balconies; each one's note says what is guessed.
import { lowerHouses } from './house-heights.js';
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

// the nominal storey the walls' material draws its window grid on (a house's own storey scales it)
export const STOREY = 2.9;
// a window (nominal m over its storey's foot), its half width; the bays' spacing along a wall (scaled by a house's `bay`)
export const WIN = { lo: 0.9, hi: 2.2, half: 0.58 };
export const BAY = 2.7;
// The names' atlas (js/chummastrasse.js paints it): the Gasthaus Mühle's name across its gable
export const ATLAS_SIZE = [512, 128];
export const ATLAS = { muehle: [0, 0, 512, 128] };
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
  greyLogs: [0.15, 0.135, 0.12],
  // (the Hotel Zur Alten Post's render)
  terracotta: [0.4, 0.15, 0.1]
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
    // The Gasthaus Mühle, the restaurant at Chummastrasse 7 (1850, two storeys in the register) on the slope by the stream
    // under a saddle roof (ridge −41.9; batch 0 of 11/1727/966, 200 m²). Web photographs of the inn (fairly sure: its name
    // on the gable, the stream with its footbridge beside it, the road before it, a gable front of two storeys over the
    // slope's ground floor) show off-white render, green shutters, white frames, a brown fascia under a dark roof,
    // "Gasthaus Mühle" in dark letters across the gable under its attic windows and a timber annex on its north-east side:
    // built after them (the gable towards the road on the east-south-east).
    id: 'w213210216', name: 'the Gasthaus Mühle at Chummastrasse 7',
    exclude: [{ x: -3364.8, z: 4748, r: 3 }],
    floor: -54.67, storey: 2.91, base: -55.72, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-3375.38, 4747.57], [-3370.25, 4738.84], [-3367.21, 4740.63], [-3366.97, 4740.24], [-3354.26, 4747.7], [-3359.93, 4757.34], [-3372.63, 4749.86], [-3372.33, 4749.36]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3367.22, -44.44, 4740.63, -3366.72, -44.44, 4739.76, -3367.95, -44.72, 4740.19],
        [-3367.95, -44.72, 4740.19, -3366.72, -44.44, 4739.76, -3368.07, -44.76, 4740.13],
        [-3366.72, -44.44, 4739.76, -3370.61, -45.92, 4737.47, -3368.07, -44.76, 4740.13],
        [-3368.07, -44.76, 4740.13, -3370.61, -45.92, 4737.47, -3373.2, -44.76, 4748.85],
        [-3370.61, -45.92, 4737.47, -3376.75, -45.92, 4747.92, -3373.2, -44.76, 4748.85],
        [-3372.35, -44.44, 4749.35, -3373.2, -44.76, 4748.85, -3372.86, -44.44, 4750.21],
        [-3373.2, -44.76, 4748.85, -3376.75, -45.92, 4747.92, -3372.86, -44.44, 4750.21],
        [-3352.89, -44.55, 4747.35, -3356.9, -41.89, 4752.19, -3356.04, -41.89, 4752.7],
        [-3356.04, -41.89, 4752.7, -3356.9, -41.89, 4752.19, -3359.57, -44.66, 4758.71],
        [-3374, -44.66, 4750.22, -3359.57, -44.66, 4758.71, -3373.2, -44.03, 4748.85],
        [-3359.57, -44.66, 4758.71, -3356.9, -41.89, 4752.19, -3373.2, -44.03, 4748.85],
        [-3373.2, -44.03, 4748.85, -3356.9, -41.89, 4752.19, -3370.47, -41.89, 4744.22],
        [-3370.47, -41.89, 4744.22, -3356.9, -41.89, 4752.19, -3368.07, -43.92, 4740.13],
        [-3356.9, -41.89, 4752.19, -3352.89, -44.55, 4747.35, -3368.07, -43.92, 4740.13],
        [-3352.89, -44.55, 4747.35, -3367.33, -44.55, 4738.87, -3368.07, -43.92, 4740.13]
      ]
    }],
    steps: [
      [-3368.07, -44.76, 4740.12, -3373.2, -44.76, 4748.85, -3370.47, -41.89, 4744.22],
      [-3370.47, -41.89, 4744.22, -3373.2, -44.76, 4748.85, -3373.2, -44.03, 4748.85],
      [-3368.07, -44.76, 4740.12, -3370.47, -41.89, 4744.22, -3368.07, -43.92, 4740.12]
    ],
    outline: [[-3375.38, 4747.57], [-3370.25, 4738.84], [-3367.21, 4740.63], [-3366.97, 4740.24], [-3354.26, 4747.7], [-3359.93, 4757.34], [-3372.63, 4749.86], [-3372.33, 4749.36]],
    doors: [
      { on: [[-3359.93, 4757.34], [-3354.26, 4747.7]], s: 5.59, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ],
    chimneys: [[-3360.63, 4748.96, -40.99]],
    letters: [
      { on: [[-3359.93, 4757.34], [-3354.26, 4747.7]], s: 5.59, w: 5.2, y0: -46.55, y1: -45.15, o: 0.04, key: 'muehle' }
    ]
  },
  {
    // A house of flats of 1927 at Landwasserstrasse 44 (three storeys) under a saddle roof (ridge −60.3; batch 17 of
    // 11/1727/963, 197 m²) and its two porches (batches 16 and 18). No photograph shows it (Mapillary has no views here;
    // no web search for an unnamed building): cream render, green shutters and a dark roof are guessed after the farms and
    // houses of the Chumma hamlets on the valley floor between Frauenkirch and Glaris (about 1490–1540 m).
    id: 'w213210207', name: 'the house of flats at Landwasserstrasse 44',
    exclude: [{ x: -3370.5, z: 5042.6, r: 3 }, { x: -3364.1, z: 5034, r: 3 }, { x: -3368.4, z: 5042.8, r: 3 }],
    floor: -75.42, storey: 3.04, base: -76.47, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-3369.44, 5040.43], [-3370.68, 5038.82], [-3374.14, 5041.49], [-3370.35, 5046.4], [-3366.89, 5043.73], [-3366.96, 5043.64], [-3369.01, 5045.21], [-3371.48, 5042]], top: -67.92 },
      { ring: [[-3366.88, 5043.74], [-3353.99, 5033.79], [-3361.36, 5024.24], [-3374.26, 5034.18]], roof: 0 },
      { ring: [[-3369.59, 5040.23], [-3371.83, 5041.96], [-3369.05, 5045.56], [-3365.08, 5042.5], [-3365.15, 5042.41], [-3366.88, 5043.74]], top: -63.16 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3357.64, -60.32, 5029.06, -3370.53, -60.32, 5039.01, -3367.02, -63.2, 5044.79],
        [-3367.02, -63.2, 5044.79, -3370.53, -60.32, 5039.01, -3371.13, -60.32, 5039.47],
        [-3371.13, -60.32, 5039.47, -3370.53, -60.32, 5039.01, -3375.31, -63.16, 5034.05],
        [-3370.53, -60.32, 5039.01, -3357.64, -60.32, 5029.06, -3375.31, -63.16, 5034.05],
        [-3375.31, -63.16, 5034.05, -3357.64, -60.32, 5029.06, -3361.23, -63.16, 5023.18],
        [-3361.23, -63.16, 5023.18, -3357.64, -60.32, 5029.06, -3357.05, -60.32, 5028.6],
        [-3357.05, -60.32, 5028.6, -3357.64, -60.32, 5029.06, -3352.94, -63.2, 5033.93],
        [-3357.64, -60.32, 5029.06, -3367.02, -63.2, 5044.79, -3352.94, -63.2, 5033.93]
      ]
    }],
    outline: [[-3365.15, 5042.41], [-3353.99, 5033.79], [-3361.36, 5024.24], [-3374.26, 5034.18], [-3370.68, 5038.82], [-3374.14, 5041.49], [-3370.35, 5046.4], [-3369.13, 5045.46], [-3369.05, 5045.56], [-3365.08, 5042.5]],
    doors: [
      { on: [[-3374.14, 5041.49], [-3370.35, 5046.4]], s: 3.1, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ],
    chimneys: [[-3365.65, 5036.38, -59.42]]
  },
  {
    // A barn of 1900 at Lengmattastrasse 38.1 under a saddle roof (ridge −4.3; batch 2 of 11/1727/970, 47 m²) and its
    // lean-to on the east (batch 0, 21 m²). No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): dark boards over a rubble foot and a hay door are guessed after the farms and houses of the
    // Chumma hamlets on the valley floor between Frauenkirch and Glaris (about 1490–1540 m).
    id: 'w128856468', name: 'the barn at Lengmattastrasse 38.1',
    exclude: [{ x: -3366.7, z: 4286.5, r: 3 }, { x: -3362.7, z: 4289.3, r: 3 }],
    floor: -16.2, storey: 3.3, base: -17.25, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -12.9, colour: C.barn },
    winUpTo: -12.9,
    parts: [
      { ring: [[-3366.19, 4291.34], [-3371.5, 4287.51], [-3367.28, 4281.65], [-3361.97, 4285.48]], roof: 0 },
      { ring: [[-3366.01, 4291.08], [-3363.42, 4292.95], [-3359.51, 4287.52], [-3362.1, 4285.65]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3363.94, -4.27, 4288.21, -3369.25, -4.27, 4284.39, -3366.02, -5.71, 4292.39],
        [-3366.02, -5.71, 4292.39, -3369.25, -4.27, 4284.39, -3372.55, -5.71, 4287.68],
        [-3372.55, -5.71, 4287.68, -3369.25, -4.27, 4284.39, -3369.86, -4.27, 4283.95],
        [-3369.86, -4.27, 4283.95, -3369.25, -4.27, 4284.39, -3367.45, -6.04, 4280.6],
        [-3367.45, -6.04, 4280.6, -3369.25, -4.27, 4284.39, -3360.93, -6.04, 4285.31],
        [-3369.25, -4.27, 4284.39, -3363.94, -4.27, 4288.21, -3360.93, -6.04, 4285.31],
        [-3360.93, -6.04, 4285.31, -3363.94, -4.27, 4288.21, -3363.33, -4.27, 4288.65],
        [-3363.94, -4.27, 4288.21, -3366.02, -5.71, 4292.39, -3363.33, -4.27, 4288.65]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3366.01, -8.9, 4291.08, -3363.42, -9.94, 4292.95, -3364.01, -8.9, 4288.31],
        [-3362.1, -8.9, 4285.65, -3364.01, -8.9, 4288.31, -3359.51, -9.94, 4287.52],
        [-3364.01, -8.9, 4288.31, -3363.42, -9.94, 4292.95, -3359.51, -9.94, 4287.52]
      ]
    }],
    outline: [[-3361.97, 4285.48], [-3367.28, 4281.65], [-3371.5, 4287.51], [-3366.19, 4291.34], [-3366.01, 4291.08], [-3363.42, 4292.95], [-3359.51, 4287.52], [-3362.1, 4285.65]],
    doors: [
      { on: [[-3363.42, 4292.95], [-3359.51, 4287.52]], s: 3.35, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3367.28, 4281.65], [-3371.5, 4287.51]], s: 3.61, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A farmhouse at Chummastrasse 3 (three storeys) under a saddle roof (ridge −54.3; batch 0 of 11/1727/964, 77 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): a whitewashed ground floor
    // under dark logs, green shutters and a carved balcony are guessed after the farms and houses of the Chumma hamlets on
    // the valley floor between Frauenkirch and Glaris (about 1490–1540 m).
    id: 'w213210158', name: 'the farmhouse at Chummastrasse 3',
    exclude: [{ x: -3356.3, z: 4919.5, r: 3 }],
    floor: -67.4, storey: 2.65, base: -68.45, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -59.45, colour: C.logs },
    parts: [
      { ring: [[-3353.63, 4913.9], [-3362.4, 4917.86], [-3359.09, 4925.19], [-3350.32, 4921.23]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3359.32, -54.26, 4914.82, -3358.7, -54.26, 4916.19, -3352.88, -57.14, 4911.92],
        [-3352.88, -57.14, 4911.92, -3358.7, -54.26, 4916.19, -3348.34, -57.14, 4921.98],
        [-3358.7, -54.26, 4916.19, -3355.39, -54.26, 4923.52, -3348.34, -57.14, 4921.98],
        [-3348.34, -57.14, 4921.98, -3355.39, -54.26, 4923.52, -3354.77, -54.26, 4924.89],
        [-3354.77, -54.26, 4924.89, -3355.39, -54.26, 4923.52, -3359.84, -56.69, 4927.18],
        [-3355.39, -54.26, 4923.52, -3358.7, -54.26, 4916.19, -3359.84, -56.69, 4927.18],
        [-3359.84, -56.69, 4927.18, -3358.7, -54.26, 4916.19, -3364.38, -56.69, 4917.11],
        [-3358.7, -54.26, 4916.19, -3359.32, -54.26, 4914.82, -3364.38, -56.69, 4917.11]
      ]
    }],
    outline: [[-3353.63, 4913.9], [-3362.4, 4917.86], [-3359.09, 4925.19], [-3350.32, 4921.23]],
    balconies: [
      { on: [[-3359.09, 4925.19], [-3350.32, 4921.23]], s0: 3.5, s1: 9, floors: [-64.75], depth: 1.1, rail: 'carved' },
      { on: [[-3359.09, 4925.19], [-3350.32, 4921.23]], s0: 0.5, s1: 9, floors: [-62.1, -59.45], depth: 1.1, rail: 'carved' },
      { on: [[-3350.32, 4921.23], [-3353.63, 4913.9]], s0: 0.5, s1: 5.5, floors: [-64.75], depth: 1.1, rail: 'carved' },
      { on: [[-3350.32, 4921.23], [-3353.63, 4913.9]], s0: 0.5, s1: 7.5, floors: [-62.1, -59.45], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3350.32, 4921.23], [-3353.63, 4913.9]], s: 4.02, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3358.55, 4918.72, -53.36]]
  },
  {
    // A barn of 1900 at Lengmattastrasse 42.1 under a saddle roof (ridge −15.2; batch 2 of 11/1727/969, 157 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot and hay doors are guessed after the farms and houses of the Chumma hamlets on the valley floor between
    // Frauenkirch and Glaris (about 1490–1540 m).
    id: 'w213210200', name: 'the barn at Lengmattastrasse 42.1',
    exclude: [{ x: -3353.3, z: 4415.6, r: 3 }],
    floor: -28.29, storey: 2.74, base: -29.34, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -25.55, colour: C.barn },
    winUpTo: -25.55,
    parts: [
      { ring: [[-3348.31, 4423.6], [-3348.47, 4407.59], [-3358.28, 4407.69], [-3358.12, 4423.7]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3359.04, -17.21, 4406.95, -3353.04, -15.15, 4407.64, -3353.05, -15.15, 4406.89],
        [-3353.05, -15.15, 4406.89, -3353.04, -15.15, 4407.64, -3347.73, -17.25, 4406.83],
        [-3347.73, -17.25, 4406.83, -3353.04, -15.15, 4407.64, -3347.56, -17.25, 4424.34],
        [-3353.04, -15.15, 4407.64, -3352.88, -15.15, 4423.65, -3347.56, -17.25, 4424.34],
        [-3347.56, -17.25, 4424.34, -3352.88, -15.15, 4423.65, -3352.88, -15.15, 4424.4],
        [-3352.88, -15.15, 4424.4, -3352.88, -15.15, 4423.65, -3358.87, -17.21, 4424.45],
        [-3352.88, -15.15, 4423.65, -3353.04, -15.15, 4407.64, -3358.87, -17.21, 4424.45],
        [-3353.04, -15.15, 4407.64, -3359.04, -17.21, 4406.95, -3358.87, -17.21, 4424.45]
      ]
    }],
    outline: [[-3348.31, 4423.6], [-3348.47, 4407.59], [-3358.28, 4407.69], [-3358.12, 4423.7]],
    doors: [
      { on: [[-3348.31, 4423.6], [-3348.47, 4407.59]], s: 8.01, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3358.28, 4407.69], [-3358.12, 4423.7]], s: 8.01, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of flats of 2012 at Chummastrasse 1 (three storeys) under a saddle roof (ridge −54.1; batch 4 of
    // 11/1727/964, 200 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // white render under a top storey of larch boards, dark frames and glass balconies are guessed.
    id: 'w213210164', name: 'the house of flats at Chummastrasse 1',
    exclude: [{ x: -3346.7, z: 4940.5, r: 3 }],
    floor: -70.84, storey: 3.14, base: -71.89, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -61.42, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-3336.8, 4943.02], [-3341.35, 4931.86], [-3356.72, 4938.13], [-3352.17, 4949.28]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3343.92, -54.07, 4947, -3344.29, -54.07, 4946.08, -3352.72, -58.39, 4950.59],
        [-3344.29, -54.07, 4946.08, -3348.84, -54.07, 4934.92, -3352.72, -58.39, 4950.59],
        [-3352.72, -58.39, 4950.59, -3348.84, -54.07, 4934.92, -3358.02, -58.38, 4937.58],
        [-3358.02, -58.38, 4937.58, -3348.84, -54.07, 4934.92, -3349.22, -54.07, 4933.99],
        [-3349.22, -54.07, 4933.99, -3348.84, -54.07, 4934.92, -3340.8, -58.38, 4930.56],
        [-3340.8, -58.38, 4930.56, -3348.84, -54.07, 4934.92, -3335.5, -58.38, 4943.57],
        [-3348.84, -54.07, 4934.92, -3344.29, -54.07, 4946.08, -3335.5, -58.38, 4943.57],
        [-3344.29, -54.07, 4946.08, -3343.92, -54.07, 4947, -3335.5, -58.38, 4943.57]
      ]
    }],
    outline: [[-3336.8, 4943.02], [-3341.35, 4931.86], [-3356.72, 4938.13], [-3352.17, 4949.28]],
    balconies: [
      { on: [[-3352.17, 4949.28], [-3336.8, 4943.02]], s0: 0.5, s1: 16, floors: [-67.7, -64.56, -61.42], depth: 1.6, rail: 'glass' },
      { on: [[-3352.17, 4949.28], [-3336.8, 4943.02]], s0: 4.75, s1: 12, floors: [-58.28], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[-3336.8, 4943.02], [-3341.35, 4931.86]], s: 6.03, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A stable of 1850 at Chummastrasse 7.3 under a saddle roof (ridge −41.5; batch 2 of 11/1727/966, 34 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot and a hay door are guessed after the farms and houses of the Chumma hamlets on the valley floor between
    // Frauenkirch and Glaris (about 1490–1540 m).
    id: 'w213210211', name: 'the stable at Chummastrasse 7.3',
    exclude: [{ x: -3343.6, z: 4704.8, r: 3 }],
    floor: -50.85, storey: 2.65, base: -51.9, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -48.2, colour: C.barn },
    winUpTo: -48.2,
    parts: [
      { ring: [[-3340.23, 4702.56], [-3345.8, 4701.34], [-3346.93, 4706.29], [-3347.06, 4707.18], [-3341.6, 4708.38]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3346.57, -42.89, 4700.15, -3347.91, -42.34, 4706.1, -3347.2, -42.89, 4703.18],
        [-3347.91, -42.34, 4706.1, -3348.19, -42.89, 4707.95, -3347.2, -42.89, 4703.19],
        [-3345.92, -42.4, 4701.92, -3345.97, -42.34, 4702.16, -3343.36, -42.59, 4701.88],
        [-3343.36, -42.59, 4701.88, -3345.97, -42.34, 4702.16, -3340.45, -42.34, 4703.5],
        [-3345.97, -42.34, 4702.16, -3346.43, -41.45, 4704.25, -3340.45, -42.34, 4703.5],
        [-3340.45, -42.34, 4703.5, -3346.43, -41.45, 4704.25, -3340.94, -41.45, 4705.59],
        [-3346.43, -41.45, 4704.25, -3346.93, -42.34, 4706.33, -3340.94, -41.45, 4705.59],
        [-3340.94, -41.45, 4705.59, -3346.93, -42.34, 4706.33, -3341.43, -42.34, 4707.67],
        [-3346.93, -42.34, 4706.33, -3343.71, -42.57, 4707.92, -3341.43, -42.34, 4707.67],
        [-3341.43, -42.34, 4707.67, -3343.71, -42.57, 4707.92, -3341.48, -42.41, 4707.9],
        [-3341.48, -42.41, 4707.9, -3343.71, -42.57, 4707.92, -3340.85, -42.89, 4709.57],
        [-3340.85, -42.89, 4709.57, -3343.71, -42.57, 4707.92, -3348.19, -42.89, 4707.95],
        [-3343.71, -42.57, 4707.92, -3346.93, -42.34, 4706.33, -3348.19, -42.89, 4707.95],
        [-3348.19, -42.89, 4707.95, -3346.93, -42.34, 4706.33, -3347.91, -42.34, 4706.1],
        [-3346.93, -42.34, 4706.33, -3346.43, -41.45, 4704.25, -3347.91, -42.34, 4706.1],
        [-3347.91, -42.34, 4706.1, -3346.43, -41.45, 4704.25, -3347.4, -41.45, 4704.02],
        [-3346.43, -41.45, 4704.25, -3345.97, -42.34, 4702.16, -3347.4, -41.45, 4704.02],
        [-3347.4, -41.45, 4704.02, -3345.97, -42.34, 4702.16, -3346.9, -42.34, 4701.94],
        [-3345.97, -42.34, 4702.16, -3345.92, -42.4, 4701.92, -3346.9, -42.34, 4701.94],
        [-3347.91, -42.34, 4706.1, -3346.9, -42.34, 4701.94, -3346.57, -42.89, 4700.15],
        [-3346.9, -42.34, 4701.94, -3345.92, -42.4, 4701.92, -3346.57, -42.89, 4700.15],
        [-3345.92, -42.4, 4701.92, -3343.36, -42.59, 4701.88, -3346.57, -42.89, 4700.15],
        [-3346.57, -42.89, 4700.15, -3343.36, -42.59, 4701.88, -3339.02, -42.89, 4701.8],
        [-3343.36, -42.59, 4701.88, -3340.45, -42.34, 4703.5, -3339.02, -42.89, 4701.8],
        [-3339.02, -42.89, 4701.8, -3340.45, -42.34, 4703.5, -3339.49, -42.34, 4703.73],
        [-3340.45, -42.34, 4703.5, -3340.94, -41.45, 4705.59, -3339.49, -42.34, 4703.73],
        [-3339.49, -42.34, 4703.73, -3340.94, -41.45, 4705.59, -3340, -41.45, 4705.81],
        [-3340.94, -41.45, 4705.59, -3341.43, -42.34, 4707.67, -3340, -41.45, 4705.81],
        [-3340, -41.45, 4705.81, -3341.43, -42.34, 4707.67, -3340.5, -42.34, 4707.89],
        [-3341.43, -42.34, 4707.67, -3341.48, -42.41, 4707.9, -3340.5, -42.34, 4707.89],
        [-3341.48, -42.41, 4707.9, -3340.85, -42.89, 4709.57, -3340.5, -42.34, 4707.89],
        [-3340.5, -42.34, 4707.89, -3340.85, -42.89, 4709.57, -3339.49, -42.71, 4703.73]
      ]
    }],
    steps: [
      [-3340.85, -42.89, 4709.57, -3339.02, -42.89, 4701.8, -3339.49, -42.34, 4703.73]
    ],
    outline: [[-3340.23, 4702.56], [-3345.8, 4701.34], [-3346.93, 4706.29], [-3347.06, 4707.18], [-3341.6, 4708.38]],
    doors: [
      { on: [[-3341.6, 4708.38], [-3340.23, 4702.56]], s: 2.99, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The Lärchahüs at Chummastrasse 2 (two storeys) under a saddle roof (ridge −55.2; batch 2 of 11/1727/965, 75 m²). The
    // web search for its name found other houses: white render under a top storey of larch boards (after its name), brown
    // shutters and timber balconies are guessed.
    id: 'w213210155', name: 'the Lärchahüs at Chummastrasse 2',
    exclude: [{ x: -3341.9, z: 4866, r: 3 }],
    floor: -65, storey: 2.65, base: -66.05, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -59.7, colour: C.larch },
    parts: [
      { ring: [[-3342.27, 4860.41], [-3344.71, 4860.82], [-3344.48, 4862.17], [-3346.49, 4862.51], [-3344.91, 4871.76], [-3337.35, 4870.47], [-3338.93, 4861.22], [-3342.05, 4861.75]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3346.46, -55.19, 4867.16, -3345.72, -55.19, 4867.03, -3347.35, -57.03, 4861.9],
        [-3347.35, -57.03, 4861.9, -3345.72, -55.19, 4867.03, -3345.35, -57.03, 4861.55],
        [-3341.43, -57.03, 4860.89, -3341.66, -57.51, 4859.54, -3342.17, -57.03, 4861.01],
        [-3342.17, -57.03, 4861.01, -3341.66, -57.51, 4859.54, -3344.61, -57.03, 4861.43],
        [-3341.66, -57.51, 4859.54, -3345.58, -57.51, 4860.21, -3344.61, -57.03, 4861.43],
        [-3345.58, -57.51, 4860.21, -3345.35, -57.03, 4861.55, -3344.61, -57.03, 4861.43],
        [-3345.35, -57.03, 4861.55, -3345.72, -55.19, 4867.03, -3344.61, -57.03, 4861.43],
        [-3344.61, -57.03, 4861.43, -3345.72, -55.19, 4867.03, -3342.17, -57.03, 4861.01],
        [-3345.72, -55.19, 4867.03, -3338.16, -55.19, 4865.74, -3342.17, -57.03, 4861.01],
        [-3342.17, -57.03, 4861.01, -3338.16, -55.19, 4865.74, -3341.43, -57.03, 4860.89],
        [-3341.43, -57.03, 4860.89, -3338.16, -55.19, 4865.74, -3338.31, -57.03, 4860.36],
        [-3338.31, -57.03, 4860.36, -3338.16, -55.19, 4865.74, -3337.42, -55.19, 4865.62],
        [-3337.42, -55.19, 4865.62, -3338.16, -55.19, 4865.74, -3336.49, -57.03, 4871.09],
        [-3338.16, -55.19, 4865.74, -3345.72, -55.19, 4867.03, -3336.49, -57.03, 4871.09],
        [-3336.49, -57.03, 4871.09, -3345.72, -55.19, 4867.03, -3345.53, -57.04, 4872.63],
        [-3345.72, -55.19, 4867.03, -3346.46, -55.19, 4867.16, -3345.53, -57.04, 4872.63]
      ]
    }],
    outline: [[-3342.27, 4860.41], [-3344.71, 4860.82], [-3344.48, 4862.17], [-3346.49, 4862.51], [-3344.91, 4871.76], [-3337.35, 4870.47], [-3338.93, 4861.22], [-3342.05, 4861.75]],
    balconies: [
      { on: [[-3337.35, 4870.47], [-3338.93, 4861.22]], s0: 0.5, s1: 8.75, floors: [-62.35, -59.7], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3346.49, 4862.51], [-3344.91, 4871.76]], s: 4.69, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3343.14, 4867.51, -54.29]]
  },
  {
    // A house at Landwasserstrasse 42 (four storeys in the register) under a saddle roof (ridge −63.0; batch 5 of
    // 11/1727/964, 153 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // cream render under a top storey of dark logs, green shutters and timber balconies are guessed after the farms and
    // houses of the Chumma hamlets on the valley floor between Frauenkirch and Glaris (about 1490–1540 m).
    id: 'w213210193', name: 'the house at Landwasserstrasse 42',
    exclude: [{ x: -3333, z: 5006.5, r: 3 }],
    floor: -76.08, storey: 2.9, base: -77.13, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -70.28, colour: C.logs },
    parts: [
      { ring: [[-3325.29, 5000.8], [-3331.77, 4998.26], [-3332.62, 5000.41], [-3336.19, 4999.01], [-3340.82, 5010.82], [-3330.77, 5014.76]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3327.7, -63.02, 5009.68, -3328.63, -63.02, 5009.31, -3330.2, -65.79, 5016.06],
        [-3330.2, -65.79, 5016.06, -3328.63, -63.02, 5009.31, -3342.12, -65.79, 5011.39],
        [-3328.63, -63.02, 5009.31, -3338.68, -63.02, 5005.37, -3342.12, -65.79, 5011.39],
        [-3342.12, -65.79, 5011.39, -3338.68, -63.02, 5005.37, -3339.61, -63.02, 5005.01],
        [-3339.61, -63.02, 5005.01, -3338.68, -63.02, 5005.37, -3336.75, -66.44, 4997.71],
        [-3336.75, -66.44, 4997.71, -3338.68, -63.02, 5005.37, -3333.18, -66.44, 4999.11],
        [-3338.68, -63.02, 5005.37, -3328.63, -63.02, 5009.31, -3333.18, -66.44, 4999.11],
        [-3332.34, -67.45, 4996.96, -3333.18, -66.44, 4999.11, -3324, -67.45, 5000.24],
        [-3333.18, -66.44, 4999.11, -3328.63, -63.02, 5009.31, -3324, -67.45, 5000.24],
        [-3328.63, -63.02, 5009.31, -3327.7, -63.02, 5009.68, -3324, -67.45, 5000.24]
      ]
    }],
    outline: [[-3325.29, 5000.8], [-3331.77, 4998.26], [-3332.62, 5000.41], [-3336.19, 4999.01], [-3340.82, 5010.82], [-3330.77, 5014.76]],
    balconies: [
      { on: [[-3330.77, 5014.76], [-3325.29, 5000.8]], s0: 0.5, s1: 14.25, floors: [-73.18, -70.28], depth: 1.3, rail: 'timber' },
      { on: [[-3330.77, 5014.76], [-3325.29, 5000.8]], s0: 1.25, s1: 10, floors: [-67.38], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3330.77, 5014.76], [-3325.29, 5000.8]], s: 7.5, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3331.54, 5007.21, -62.12]]
  },
  {
    // A house of flats of 1970 at Chummastrasse 11 (three storeys) under a saddle roof (ridge −18.2; batch 2 of
    // 11/1728/968, 191 m²), its small porch on the west (batch 3 of 11/1727/968, left out under the roof) and the
    // flat-roofed annex on the south (batch 3 of 11/1728/967). No photograph shows it (Mapillary has no views here; no web
    // search for an unnamed building): white render under a top storey of larch boards, brown shutters and timber
    // balconies are guessed.
    id: 'w213210153', name: 'the house of flats at Chummastrasse 11',
    exclude: [{ x: -3336.9, z: 4562.6, r: 3 }, { x: -3330.3, z: 4577.4, r: 3 }, { x: -3332.5, z: 4568, r: 3 }],
    floor: -30.15, storey: 2.65, base: -31.2, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -24.85, colour: C.larch },
    parts: [
      { ring: [[-3328.56, 4573.9], [-3329.23, 4576.44], [-3331.71, 4575.79], [-3332.36, 4578.29], [-3332.5, 4578.25], [-3332.93, 4579.91], [-3329.49, 4580.81], [-3327.74, 4574.11]], top: -24.09, timber: 'none' },
      { ring: [[-3336.25, 4562.58], [-3339.84, 4576.34], [-3332.36, 4578.29], [-3331.71, 4575.79], [-3329.23, 4576.44], [-3325.23, 4561.12], [-3337.23, 4557.99]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3324.92, -22.42, 4560.94, -3327.93, -18.18, 4571.47, -3327.69, -18.18, 4571.53],
        [-3327.69, -18.18, 4571.53, -3327.93, -18.18, 4571.47, -3329.05, -21.04, 4576.75],
        [-3329.05, -21.04, 4576.75, -3327.93, -18.18, 4571.47, -3331.53, -21.04, 4576.1],
        [-3327.93, -18.18, 4571.47, -3337.9, -18.18, 4568.87, -3331.53, -21.04, 4576.1],
        [-3332.18, -22.42, 4578.6, -3331.53, -21.04, 4576.1, -3340.15, -22.42, 4576.52],
        [-3331.53, -21.04, 4576.1, -3337.9, -18.18, 4568.87, -3340.15, -22.42, 4576.52],
        [-3340.15, -22.42, 4576.52, -3337.9, -18.18, 4568.87, -3338.14, -18.18, 4568.81],
        [-3338.14, -18.18, 4568.81, -3337.9, -18.18, 4568.87, -3336.5, -20.7, 4562.51],
        [-3337.9, -18.18, 4568.87, -3327.93, -18.18, 4571.47, -3336.5, -20.7, 4562.51],
        [-3336.5, -20.7, 4562.51, -3327.93, -18.18, 4571.47, -3336.37, -20.79, 4562.29],
        [-3327.93, -18.18, 4571.47, -3324.92, -22.42, 4560.94, -3336.37, -20.79, 4562.29],
        [-3338.29, -20.7, 4562.05, -3338.23, -20.79, 4561.8, -3338.54, -20.7, 4561.98],
        [-3338.54, -20.7, 4561.98, -3338.23, -20.79, 4561.8, -3337.41, -22.42, 4557.68],
        [-3338.23, -20.79, 4561.8, -3336.37, -20.79, 4562.29, -3337.41, -22.42, 4557.68],
        [-3334.3, -22.42, 4558.49, -3337.41, -22.42, 4557.68, -3334.42, -22.32, 4558.72],
        [-3337.41, -22.42, 4557.68, -3336.37, -20.79, 4562.29, -3334.42, -22.32, 4558.72],
        [-3334.42, -22.32, 4558.72, -3336.37, -20.79, 4562.29, -3334.36, -22.32, 4558.74],
        [-3336.37, -20.79, 4562.29, -3324.92, -22.42, 4560.94, -3334.36, -22.32, 4558.74],
        [-3334.36, -22.32, 4558.74, -3324.92, -22.42, 4560.94, -3334.3, -22.42, 4558.49],
        [-3334.42, -22.32, 4558.72, -3334.36, -22.32, 4558.73, -3337.2, -23.38, 4557.99]
      ]
    }],
    outline: [[-3336.25, 4562.58], [-3339.84, 4576.34], [-3332.5, 4578.25], [-3332.93, 4579.91], [-3329.49, 4580.81], [-3327.74, 4574.11], [-3328.56, 4573.9], [-3325.23, 4561.12], [-3337.23, 4557.99]],
    balconies: [
      { on: [[-3329.23, 4576.44], [-3325.23, 4561.12]], s0: 2.75, s1: 15.25, floors: [-27.5, -24.85], depth: 1.3, rail: 'timber' },
      { on: [[-3329.23, 4576.44], [-3325.23, 4561.12]], s0: 2.25, s1: 9, floors: [-22.2], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3329.49, 4580.81], [-3327.74, 4574.11]], s: 3.46, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3331.12, 4569.71, -17.28]]
  },
  {
    // The north wing of the house of flats at Chummastrasse 11 (1970, three storeys) under its own saddle roof (ridge
    // −23.6; batch 1 of 11/1728/968, 51 m²). No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): the look of the house beside it is guessed.
    id: 'w213210223', name: 'the north wing of Chummastrasse 11',
    exclude: [{ x: -3330.3, z: 4558, r: 3 }],
    floor: -30.45, storey: 2.68, base: -31.5, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -27.77, colour: C.larch },
    parts: [
      { ring: [[-3337.2, 4557.99], [-3336.28, 4554.46], [-3323.33, 4557.83], [-3324.33, 4561.68]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3337.38, -23.6, 4558.54, -3337.32, -23.66, 4558.33, -3337.59, -23.6, 4558.48],
        [-3337.32, -23.66, 4558.33, -3337.23, -23.75, 4557.99, -3337.59, -23.6, 4558.48],
        [-3337.59, -23.6, 4558.48, -3337.23, -23.75, 4557.99, -3336.46, -24.79, 4554.15],
        [-3337.23, -23.75, 4557.99, -3337.2, -23.75, 4557.99, -3336.46, -24.79, 4554.15],
        [-3337.2, -23.75, 4557.99, -3325.23, -23.75, 4561.12, -3336.46, -24.79, 4554.15],
        [-3336.46, -24.79, 4554.15, -3325.23, -23.75, 4561.12, -3323.02, -24.79, 4557.66],
        [-3323.02, -24.79, 4557.66, -3325.23, -23.75, 4561.12, -3324.15, -23.6, 4561.98],
        [-3325.23, -23.75, 4561.12, -3325.31, -23.66, 4561.42, -3324.15, -23.6, 4561.98],
        [-3325.31, -23.66, 4561.42, -3325.37, -23.6, 4561.67, -3324.15, -23.6, 4561.98]
      ]
    }],
    outline: [[-3337.2, 4557.99], [-3336.28, 4554.46], [-3323.33, 4557.83], [-3324.33, 4561.68]],
    doors: [
      { on: [[-3324.33, 4561.68], [-3323.33, 4557.83]], s: 1.99, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3333.11, 4560.58, -22.7]]
  },
  {
    // The sawmill zur Mühle of 1919 at Landwasserstrasse 42a under a saddle roof (ridge −64.8; batch 1 of 11/1728/964, 121
    // m²). The web search for it found the Gasthaus Mühle and other mills: larch boards over a rendered foot, a row of
    // windows and big doors are guessed.
    id: 'w213210176', name: 'the sawmill zur Mühle at Landwasserstrasse 42a',
    exclude: [{ x: -3322, z: 4970.4, r: 3 }],
    floor: -74.58, storey: 3.07, base: -75.63, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -71.51, colour: C.larch },
    winUpTo: -71.51,
    parts: [
      { ring: [[-3315.73, 4963.73], [-3322.36, 4961.22], [-3328.38, 4977.13], [-3321.76, 4979.64]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3329.67, -68.45, 4977.71, -3325.24, -64.82, 4968.84, -3326.18, -64.82, 4968.49],
        [-3326.18, -64.82, 4968.49, -3325.24, -64.82, 4968.84, -3322.94, -68.45, 4959.93],
        [-3322.94, -68.45, 4959.93, -3325.24, -64.82, 4968.84, -3314.44, -68.45, 4963.15],
        [-3325.24, -64.82, 4968.84, -3318.62, -64.82, 4971.35, -3314.44, -68.45, 4963.15],
        [-3314.44, -68.45, 4963.15, -3318.62, -64.82, 4971.35, -3317.68, -64.82, 4971.7],
        [-3317.68, -64.82, 4971.7, -3318.62, -64.82, 4971.35, -3321.18, -68.45, 4980.92],
        [-3318.62, -64.82, 4971.35, -3325.24, -64.82, 4968.84, -3321.18, -68.45, 4980.92],
        [-3325.24, -64.82, 4968.84, -3329.67, -68.45, 4977.71, -3321.18, -68.45, 4980.92]
      ]
    }],
    outline: [[-3315.73, 4963.73], [-3322.36, 4961.22], [-3328.38, 4977.13], [-3321.76, 4979.64]],
    doors: [
      { on: [[-3321.76, 4979.64], [-3315.73, 4963.73]], s: 8.51, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // Bärenfels, a house at Chummastrasse 9 (two storeys) under a saddle roof (ridge −35.8; batch 0 of 11/1728/967, 65
    // m²). The web search for its name found other houses: a whitewashed ground floor under dark logs, brown shutters and
    // a carved balcony are guessed after the farms and houses of the Chumma hamlets on the valley floor between
    // Frauenkirch and Glaris (about 1490–1540 m).
    id: 'w213210202', name: 'Bärenfels at Chummastrasse 9',
    exclude: [{ x: -3321.9, z: 4638.9, r: 3 }],
    floor: -45.71, storey: 2.65, base: -46.76, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -40.41, colour: C.logs },
    parts: [
      { ring: [[-3317.03, 4635.48], [-3323.15, 4633.07], [-3326.79, 4642.34], [-3320.68, 4644.74]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3318.32, -35.83, 4640.11, -3318.78, -35.83, 4639.93, -3320.4, -37.71, 4645.39],
        [-3318.78, -35.83, 4639.93, -3324.9, -35.83, 4637.53, -3320.4, -37.71, 4645.39],
        [-3320.4, -37.71, 4645.39, -3324.9, -35.83, 4637.53, -3327.44, -37.71, 4642.62],
        [-3327.44, -37.71, 4642.62, -3324.9, -35.83, 4637.53, -3325.36, -35.83, 4637.34],
        [-3325.36, -35.83, 4637.34, -3324.9, -35.83, 4637.53, -3323.43, -37.71, 4632.43],
        [-3323.43, -37.71, 4632.43, -3324.9, -35.83, 4637.53, -3316.38, -37.71, 4635.2],
        [-3324.9, -35.83, 4637.53, -3318.78, -35.83, 4639.93, -3316.38, -37.71, 4635.2],
        [-3318.78, -35.83, 4639.93, -3318.32, -35.83, 4640.11, -3316.38, -37.71, 4635.2]
      ]
    }],
    outline: [[-3317.03, 4635.48], [-3323.15, 4633.07], [-3326.79, 4642.34], [-3320.68, 4644.74]],
    balconies: [
      { on: [[-3326.79, 4642.34], [-3320.68, 4644.74]], s0: 0.5, s1: 6, floors: [-43.06, -40.41], depth: 1.1, rail: 'carved' },
      { on: [[-3320.68, 4644.74], [-3317.03, 4635.48]], s0: 0.5, s1: 9.25, floors: [-43.06, -40.41], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3320.68, 4644.74], [-3317.03, 4635.48]], s: 4.98, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3320.45, 4638.3, -34.93]]
  },
  {
    // A stable of 1934 at Chummastrasse 2.2 (also 2.1) under a saddle roof (ridge −60.3; batch 0 of 11/1728/964, 244 m²).
    // No photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a
    // rubble foot and hay doors are guessed after the farms and houses of the Chumma hamlets on the valley floor between
    // Frauenkirch and Glaris (about 1490–1540 m).
    id: 'w213210152', name: 'the stable at Chummastrasse 2.1 and 2.2',
    exclude: [{ x: -3315, z: 4936.9, r: 3 }],
    floor: -73.75, storey: 2.88, base: -74.8, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -70.87, colour: C.barn },
    winUpTo: -70.87,
    parts: [
      { ring: [[-3304.28, 4933.67], [-3320.99, 4927.37], [-3325.81, 4940.16], [-3309.09, 4946.45]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3324.06, -60.25, 4933.41, -3323.36, -60.25, 4933.67, -3321.43, -64.89, 4926.41],
        [-3321.43, -64.89, 4926.41, -3323.36, -60.25, 4933.67, -3303.31, -64.89, 4933.23],
        [-3323.36, -60.25, 4933.67, -3306.65, -60.25, 4939.97, -3303.31, -64.89, 4933.23],
        [-3303.31, -64.89, 4933.23, -3306.65, -60.25, 4939.97, -3305.95, -60.25, 4940.23],
        [-3305.95, -60.25, 4940.23, -3306.65, -60.25, 4939.97, -3308.66, -65.22, 4947.42],
        [-3306.65, -60.25, 4939.97, -3323.36, -60.25, 4933.67, -3308.66, -65.22, 4947.42],
        [-3308.66, -65.22, 4947.42, -3323.36, -60.25, 4933.67, -3326.77, -65.23, 4940.59],
        [-3323.36, -60.25, 4933.67, -3324.06, -60.25, 4933.41, -3326.77, -65.23, 4940.59]
      ]
    }],
    outline: [[-3304.28, 4933.67], [-3320.99, 4927.37], [-3325.81, 4940.16], [-3309.09, 4946.45]],
    doors: [
      { on: [[-3325.81, 4940.16], [-3309.09, 4946.45]], s: 8.93, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of flats of 1910 at Chummastrasse 4 (three storeys) under a roof of two saddles (ridge −45.5; batches 0, 3
    // and 5 of 11/1728/966). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // a whitewashed ground floor under dark logs, green shutters and carved balconies are guessed after the farms and
    // houses of the Chumma hamlets on the valley floor between Frauenkirch and Glaris (about 1490–1540 m). Its outline is
    // the survey's walls of its two wings and the two blocks between them, round the yard their roof covers.
    id: 'w213210209', name: 'the house of flats at Chummastrasse 4',
    exclude: [{ x: -3313.7, z: 4750, r: 3 }, { x: -3307.8, z: 4740.2, r: 3 }, { x: -3311.4, z: 4746.8, r: 3 }],
    floor: -58.62, storey: 2.98, base: -59.67, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -52.66, colour: C.logs },
    parts: [
      { ring: [[-3321.88, 4747.68], [-3317.62, 4749.93], [-3317.27, 4749.81], [-3310.81, 4753.22], [-3310.14, 4751.96], [-3305.73, 4754.29], [-3300.99, 4745.32], [-3304.85, 4743.28], [-3303.72, 4741.15], [-3310.44, 4737.6], [-3311.56, 4739.74], [-3311.79, 4739.62], [-3312.9, 4741.73], [-3317.47, 4739.32]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3314.6, -45.45, 4752.07, -3314.25, -45.45, 4751.41, -3318.28, -47.55, 4750.12],
        [-3318.28, -47.55, 4750.12, -3314.25, -45.45, 4751.41, -3316.9, -47.55, 4747.5],
        [-3316.9, -47.55, 4747.5, -3314.25, -45.45, 4751.41, -3315.86, -47.17, 4747.15],
        [-3315.86, -47.17, 4747.15, -3314.25, -45.45, 4751.41, -3312.15, -45.81, 4745.9],
        [-3314.25, -45.45, 4751.41, -3311.52, -45.45, 4746.23, -3312.15, -45.81, 4745.9],
        [-3312.15, -45.81, 4745.9, -3311.52, -45.45, 4746.23, -3311.17, -45.45, 4745.57],
        [-3311.17, -45.45, 4745.57, -3311.52, -45.45, 4746.23, -3310.81, -45.81, 4746.6],
        [-3311.52, -45.45, 4746.23, -3314.25, -45.45, 4751.41, -3310.81, -45.81, 4746.6],
        [-3310.81, -45.81, 4746.6, -3314.25, -45.45, 4751.41, -3309.45, -47.21, 4750.63],
        [-3309.11, -47.55, 4751.61, -3309.45, -47.21, 4750.63, -3310.5, -47.55, 4754.23],
        [-3309.45, -47.21, 4750.63, -3314.25, -45.45, 4751.41, -3310.5, -47.55, 4754.23],
        [-3314.25, -45.45, 4751.41, -3314.6, -45.45, 4752.07, -3310.5, -47.55, 4754.23],
        [-3304.22, -48.25, 4744.23, -3302.37, -49.56, 4740.73, -3305.1, -48.25, 4743.77],
        [-3305.1, -48.25, 4743.77, -3302.37, -49.56, 4740.73, -3311.82, -48.25, 4740.22],
        [-3302.37, -49.56, 4740.73, -3310.86, -49.56, 4736.25, -3311.82, -48.25, 4740.22],
        [-3311.82, -48.25, 4740.22, -3310.86, -49.56, 4736.25, -3312.04, -48.25, 4740.1],
        [-3312.52, -47.9, 4741.02, -3312.04, -48.25, 4740.1, -3313.19, -47.9, 4740.67],
        [-3312.04, -48.25, 4740.1, -3310.86, -49.56, 4736.25, -3313.19, -47.9, 4740.67],
        [-3309.45, -47.8, 4750.63, -3303.31, -46.04, 4749.72, -3310.81, -46.4, 4746.6],
        [-3303.31, -46.04, 4749.72, -3311.17, -46.04, 4745.57, -3310.81, -46.4, 4746.6],
        [-3310.81, -46.4, 4746.6, -3311.17, -46.04, 4745.57, -3312.15, -46.4, 4745.9],
        [-3315.86, -47.76, 4747.15, -3312.15, -46.4, 4745.9, -3318.67, -46.04, 4741.61],
        [-3312.15, -46.4, 4745.9, -3311.17, -46.04, 4745.57, -3318.67, -46.04, 4741.61],
        [-3318.67, -46.04, 4741.61, -3311.17, -46.04, 4745.57, -3313.21, -47.72, 4740.71],
        [-3311.21, -48.91, 4739.08, -3312.1, -48.91, 4738.61, -3311.56, -48.54, 4739.74],
        [-3311.56, -48.54, 4739.74, -3312.1, -48.91, 4738.61, -3311.82, -48.26, 4740.22],
        [-3312.1, -48.91, 4738.61, -3313.21, -47.72, 4740.71, -3311.82, -48.26, 4740.22],
        [-3313.21, -47.72, 4740.71, -3311.17, -46.04, 4745.57, -3311.82, -48.26, 4740.22],
        [-3311.82, -48.26, 4740.22, -3311.17, -46.04, 4745.57, -3305.1, -48.26, 4743.77],
        [-3311.17, -46.04, 4745.57, -3303.31, -46.04, 4749.72, -3305.1, -48.26, 4743.77],
        [-3304.5, -48.91, 4742.62, -3304.85, -48.54, 4743.28, -3299.98, -48.91, 4745.01],
        [-3304.85, -48.54, 4743.28, -3305.1, -48.26, 4743.77, -3299.98, -48.91, 4745.01],
        [-3305.1, -48.26, 4743.77, -3303.31, -46.04, 4749.72, -3299.98, -48.91, 4745.01],
        [-3299.98, -48.91, 4745.01, -3303.31, -46.04, 4749.72, -3302.65, -46.04, 4750.07],
        [-3302.65, -46.04, 4750.07, -3303.31, -46.04, 4749.72, -3305.41, -48.87, 4755.3],
        [-3303.31, -46.04, 4749.72, -3309.45, -47.8, 4750.63, -3305.41, -48.87, 4755.3],
        [-3305.41, -48.87, 4755.3, -3309.45, -47.8, 4750.63, -3309.83, -48.87, 4752.97],
        [-3309.45, -47.8, 4750.63, -3310.14, -48.51, 4751.95, -3309.83, -48.87, 4752.97],
        [-3310.14, -48.51, 4751.95, -3310.81, -49.2, 4753.22, -3309.83, -48.87, 4752.97],
        [-3309.83, -48.87, 4752.97, -3310.81, -49.2, 4753.22, -3310.5, -49.56, 4754.23],
        [-3310.5, -49.56, 4754.23, -3310.81, -49.2, 4753.22, -3317.18, -49.56, 4750.7],
        [-3310.81, -49.2, 4753.22, -3317.27, -49.2, 4749.81, -3317.18, -49.56, 4750.7],
        [-3317.18, -49.56, 4750.7, -3317.27, -49.2, 4749.81, -3317.31, -49.69, 4750.94],
        [-3317.31, -49.69, 4750.94, -3317.27, -49.2, 4749.81, -3322.89, -49.69, 4747.99],
        [-3317.27, -49.2, 4749.81, -3315.86, -47.76, 4747.15, -3322.89, -49.69, 4747.99],
        [-3315.86, -47.76, 4747.15, -3318.67, -46.04, 4741.61, -3322.89, -49.69, 4747.99],
        [-3322.89, -49.69, 4747.99, -3318.67, -46.04, 4741.61, -3319.34, -46.04, 4741.26],
        [-3319.34, -46.04, 4741.26, -3318.67, -46.04, 4741.61, -3317.78, -47.72, 4738.31],
        [-3318.67, -46.04, 4741.61, -3313.21, -47.72, 4740.71, -3317.78, -47.72, 4738.31]
      ]
    }],
    outline: [[-3321.88, 4747.68], [-3317.62, 4749.93], [-3317.27, 4749.81], [-3310.81, 4753.22], [-3310.14, 4751.96], [-3305.73, 4754.29], [-3300.99, 4745.32], [-3304.85, 4743.28], [-3303.72, 4741.15], [-3310.44, 4737.6], [-3311.56, 4739.74], [-3311.79, 4739.62], [-3312.9, 4741.73], [-3317.47, 4739.32]],
    balconies: [
      { on: [[-3305.73, 4754.29], [-3300.99, 4745.32]], s0: 0.5, s1: 9.5, floors: [-55.64, -52.66], depth: 1.1, rail: 'carved' },
      { on: [[-3305.73, 4754.29], [-3300.99, 4745.32]], s0: 2.75, s1: 7.5, floors: [-49.68], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3305.73, 4754.29], [-3300.99, 4745.32]], s: 5.07, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3312.6, 4750.22, -44.55]]
  },
  {
    // A stable of 1900 at Chummastrasse 4.3 under a saddle roof (ridge −36.1; batch 2 of 11/1728/967, 34 m²) and the shed
    // against it on the north (batch 1, OpenStreetMap's w1531317225, in no list). No photograph shows it (Mapillary has no
    // views here; no web search for an unnamed building): dark boards over a rubble foot and a hay door are guessed after
    // the farms and houses of the Chumma hamlets on the valley floor between Frauenkirch and Glaris (about 1490–1540 m).
    id: 'w213210188', name: 'the stable at Chummastrasse 4.3',
    exclude: [{ x: -3306, z: 4649.9, r: 3 }, { x: -3308.2, z: 4653.6, r: 3 }],
    floor: -46.67, storey: 3, base: -47.72, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w1531317225'],
    timber: { from: -43.67, colour: C.barn },
    winUpTo: -43.67,
    parts: [
      { ring: [[-3304.65, 4653.88], [-3302.02, 4648.87], [-3307.37, 4646.05], [-3310.01, 4651.07]], roof: 0 },
      { ring: [[-3304.79, 4653.81], [-3306.13, 4656.36], [-3311.64, 4653.46], [-3310.29, 4650.89]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3307.94, -36.14, 4653.28, -3307.48, -36.14, 4652.4, -3311.36, -37.68, 4651.49],
        [-3307.48, -36.14, 4652.4, -3304.84, -36.14, 4647.38, -3311.36, -37.68, 4651.49],
        [-3311.36, -37.68, 4651.49, -3304.84, -36.14, 4647.38, -3307.79, -37.68, 4644.7],
        [-3307.79, -37.68, 4644.7, -3304.84, -36.14, 4647.38, -3304.38, -36.13, 4646.5],
        [-3304.38, -36.13, 4646.5, -3304.84, -36.14, 4647.38, -3300.67, -37.68, 4648.45],
        [-3300.67, -37.68, 4648.45, -3304.84, -36.14, 4647.38, -3304.23, -37.68, 4655.24],
        [-3304.84, -36.14, 4647.38, -3307.48, -36.14, 4652.4, -3304.23, -37.68, 4655.24],
        [-3307.48, -36.14, 4652.4, -3307.94, -36.14, 4653.28, -3304.23, -37.68, 4655.24]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3309.77, -38.32, 4650.6, -3310.5, -38.32, 4650.22, -3309.99, -38.46, 4651.02],
        [-3309.99, -38.46, 4651.02, -3310.5, -38.32, 4650.22, -3310, -38.47, 4651.04],
        [-3310, -38.47, 4651.04, -3310.5, -38.32, 4650.22, -3310.01, -38.48, 4651.07],
        [-3310.5, -38.32, 4650.22, -3312.31, -39.49, 4653.67, -3310.01, -38.48, 4651.07],
        [-3312.31, -39.49, 4653.67, -3305.92, -39.49, 4657.03, -3310.01, -38.48, 4651.07],
        [-3310.01, -38.48, 4651.07, -3305.92, -39.49, 4657.03, -3304.79, -38.48, 4653.81],
        [-3304.79, -38.48, 4653.81, -3305.92, -39.49, 4657.03, -3304.65, -38.48, 4653.89],
        [-3305.92, -39.49, 4657.03, -3304.11, -38.32, 4653.58, -3304.65, -38.48, 4653.89],
        [-3304.65, -38.48, 4653.89, -3304.11, -38.32, 4653.58, -3304.42, -38.33, 4653.44]
      ]
    }],
    outline: [[-3304.65, 4653.88], [-3302.02, 4648.87], [-3307.37, 4646.05], [-3310, 4651.05], [-3310.29, 4650.89], [-3311.64, 4653.46], [-3306.13, 4656.36], [-3304.79, 4653.81]],
    doors: [
      { on: [[-3307.37, 4646.05], [-3310.01, 4651.07]], s: 2.84, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3311.64, 4653.46], [-3306.13, 4656.36]], s: 3.11, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable of 1935 at Chummastrasse 4.2 under a saddle roof (ridge −46.4; batches 1 and 2 of 11/1728/966, 164 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot and hay doors are guessed after the farms and houses of the Chumma hamlets on the valley floor between
    // Frauenkirch and Glaris (about 1490–1540 m).
    id: 'w213210199', name: 'the stable at Chummastrasse 4.2',
    exclude: [{ x: -3297.5, z: 4725.2, r: 3 }, { x: -3295, z: 4733.4, r: 3 }],
    floor: -60.04, storey: 2.77, base: -61.09, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -57.27, colour: C.barn },
    winUpTo: -57.27,
    parts: [
      { ring: [[-3294.86, 4724.14], [-3297.46, 4722.21], [-3300.63, 4726.49], [-3298.04, 4728.42]], roof: 0 },
      { ring: [[-3286.15, 4730.6], [-3295.16, 4742.73], [-3303.87, 4736.27], [-3294.86, 4724.14]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3294.11, -46.81, 4724.69, -3293.96, -46.81, 4724.49, -3294.31, -46.93, 4724.54],
        [-3294.31, -46.93, 4724.54, -3293.96, -46.81, 4724.49, -3294.86, -47.24, 4724.14],
        [-3298.19, -47.24, 4728.62, -3298.15, -47.24, 4728.57, -3300.98, -48.83, 4726.54],
        [-3298.15, -47.24, 4728.57, -3298.04, -47.24, 4728.42, -3300.98, -48.83, 4726.54],
        [-3298.04, -47.24, 4728.42, -3294.86, -47.24, 4724.14, -3300.98, -48.83, 4726.54],
        [-3300.98, -48.83, 4726.54, -3294.86, -47.24, 4724.14, -3297.51, -48.83, 4721.86],
        [-3294.86, -47.24, 4724.14, -3293.96, -46.81, 4724.49, -3297.51, -48.83, 4721.86]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3290.46, -46.35, 4727.09, -3290.61, -46.35, 4727.29, -3285.8, -48.67, 4730.55],
        [-3290.61, -46.35, 4727.29, -3299.62, -46.35, 4739.42, -3285.8, -48.67, 4730.55],
        [-3285.8, -48.67, 4730.55, -3299.62, -46.35, 4739.42, -3295.11, -48.67, 4743.08],
        [-3295.11, -48.67, 4743.08, -3299.62, -46.35, 4739.42, -3299.77, -46.35, 4739.62],
        [-3299.77, -46.35, 4739.62, -3299.62, -46.35, 4739.42, -3304.22, -48.69, 4736.32],
        [-3299.62, -46.35, 4739.42, -3290.61, -46.35, 4727.29, -3304.22, -48.69, 4736.32],
        [-3304.22, -48.69, 4736.32, -3290.61, -46.35, 4727.29, -3294.91, -48.69, 4723.79],
        [-3290.61, -46.35, 4727.29, -3290.46, -46.35, 4727.09, -3294.91, -48.69, 4723.79]
      ]
    }],
    outline: [[-3298.04, 4728.42], [-3303.87, 4736.27], [-3295.16, 4742.73], [-3286.15, 4730.6], [-3297.46, 4722.21], [-3300.63, 4726.49]],
    doors: [
      { on: [[-3303.87, 4736.27], [-3295.16, 4742.73]], s: 5.42, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3294.86, 4724.14], [-3303.87, 4736.27]], s: 7.56, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable of 1937 at Chummastrasse 4.4 under a saddle roof (ridge −21.4; batch 0 of 11/1728/968, 127 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot and hay doors are guessed after the farms and houses of the Chumma hamlets on the valley floor between
    // Frauenkirch and Glaris (about 1490–1540 m).
    id: 'w213210159', name: 'the stable at Chummastrasse 4.4',
    exclude: [{ x: -3289.3, z: 4542.2, r: 3 }],
    floor: -33.44, storey: 3.24, base: -34.49, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -30.2, colour: C.barn },
    winUpTo: -30.2,
    parts: [
      { ring: [[-3290.66, 4550.1], [-3281.6, 4544.03], [-3288.07, 4534.38], [-3297.13, 4540.45]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3284.33, -21.39, 4538.61, -3284.96, -21.39, 4539.03, -3280.56, -23.6, 4544.24],
        [-3284.96, -21.39, 4539.03, -3294.01, -21.39, 4545.1, -3280.56, -23.6, 4544.24],
        [-3280.56, -23.6, 4544.24, -3294.01, -21.39, 4545.1, -3290.87, -23.6, 4551.14],
        [-3290.87, -23.6, 4551.14, -3294.01, -21.39, 4545.1, -3294.64, -21.39, 4545.51],
        [-3294.64, -21.39, 4545.51, -3294.01, -21.39, 4545.1, -3298.17, -23.38, 4540.24],
        [-3298.17, -23.38, 4540.24, -3294.01, -21.39, 4545.1, -3287.86, -23.38, 4533.34],
        [-3294.01, -21.39, 4545.1, -3284.96, -21.39, 4539.03, -3287.86, -23.38, 4533.34],
        [-3284.96, -21.39, 4539.03, -3284.33, -21.39, 4538.61, -3287.86, -23.38, 4533.34]
      ]
    }],
    outline: [[-3290.66, 4550.1], [-3281.6, 4544.03], [-3288.07, 4534.38], [-3297.13, 4540.45]],
    doors: [
      { on: [[-3297.13, 4540.45], [-3290.66, 4550.1]], s: 5.81, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 at Zünstrasse 1.1 under a saddle roof (ridge 32.9; batch 0 of 11/1728/958, 65 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a
    // hay door are guessed after the farms of Zün on the slope above the Landwasserstrasse (about 1580–1600 m).
    id: 'w331003041', name: 'the barn at Zünstrasse 1.1',
    exclude: [{ x: -3226.1, z: 5567.3, r: 3 }],
    floor: 21.89, storey: 3.19, base: 20.84, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 25.08, colour: C.barn },
    winUpTo: 25.08,
    parts: [
      { ring: [[-3220.81, 5564.82], [-3230.28, 5563.19], [-3231.44, 5569.87], [-3221.96, 5571.5]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3232.01, 31.67, 5570.28, -3230.84, 32.92, 5566.41, -3231.33, 32.92, 5566.33],
        [-3231.33, 32.92, 5566.33, -3230.84, 32.92, 5566.41, -3230.69, 31.67, 5562.61],
        [-3230.84, 32.92, 5566.41, -3221.36, 32.92, 5568.04, -3230.69, 31.67, 5562.61],
        [-3230.69, 31.67, 5562.61, -3221.36, 32.92, 5568.04, -3220.23, 31.67, 5564.41],
        [-3220.23, 31.67, 5564.41, -3221.36, 32.92, 5568.04, -3220.87, 32.92, 5568.13],
        [-3220.87, 32.92, 5568.13, -3221.36, 32.92, 5568.04, -3221.55, 31.67, 5572.08],
        [-3221.36, 32.92, 5568.04, -3230.84, 32.92, 5566.41, -3221.55, 31.67, 5572.08],
        [-3230.84, 32.92, 5566.41, -3232.01, 31.67, 5570.28, -3221.55, 31.67, 5572.08]
      ]
    }],
    outline: [[-3220.81, 5564.82], [-3230.28, 5563.19], [-3231.44, 5569.87], [-3221.96, 5571.5]],
    doors: [
      { on: [[-3221.96, 5571.5], [-3220.81, 5564.82]], s: 3.39, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3231.44, 5569.87], [-3221.96, 5571.5]], s: 4.81, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The Zünihus at Zünstrasse 2 (two storeys) under a saddle roof (ridge 41.0; batch 0 of 11/1728/959, 136 m²). The web
    // search for its name found other houses: a whitewashed ground floor under dark logs, green shutters and a carved
    // balcony are guessed after the farms of Zün on the slope above the Landwasserstrasse (about 1580–1600 m).
    id: 'w331003039', name: 'the Zünihus at Zünstrasse 2',
    exclude: [{ x: -3197.3, z: 5512.1, r: 3 }],
    floor: 28.64, storey: 3.27, base: 27.59, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 35.18, colour: C.logs },
    parts: [
      { ring: [[-3191.65, 5517.87], [-3189.9, 5508.22], [-3204.29, 5506.52], [-3204.9, 5516.3]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3190.73, 40.98, 5512.82, -3204.58, 40.98, 5511.19, -3190.84, 38.77, 5518.97],
        [-3190.84, 38.77, 5518.97, -3204.58, 40.98, 5511.19, -3205.96, 38.77, 5517.18],
        [-3205.96, 38.77, 5517.18, -3204.58, 40.98, 5511.19, -3205.58, 40.98, 5511.07],
        [-3205.58, 40.98, 5511.07, -3204.58, 40.98, 5511.19, -3205.23, 38.33, 5505.4],
        [-3204.58, 40.98, 5511.19, -3190.73, 40.98, 5512.82, -3205.23, 38.33, 5505.4],
        [-3205.23, 38.33, 5505.4, -3190.73, 40.98, 5512.82, -3188.72, 38.33, 5507.35],
        [-3188.72, 38.33, 5507.35, -3190.73, 40.98, 5512.82, -3189.74, 40.98, 5512.94],
        [-3190.73, 40.98, 5512.82, -3190.84, 38.77, 5518.97, -3189.74, 40.98, 5512.94]
      ]
    }],
    outline: [[-3191.65, 5517.87], [-3189.9, 5508.22], [-3204.29, 5506.52], [-3204.9, 5516.3]],
    balconies: [
      { on: [[-3204.29, 5506.52], [-3204.9, 5516.3]], s0: 0.5, s1: 9.25, floors: [31.91, 35.18], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3204.29, 5506.52], [-3204.9, 5516.3]], s: 4.9, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3200.14, 5512.62, 41.88]]
  },
  {
    // A stable of 1892 at Zünstrasse 2.1 under a saddle roof (ridge 40.8; batch 1 of 11/1728/959, 66 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a
    // hay door are guessed after the farms of Zün on the slope above the Landwasserstrasse (about 1580–1600 m).
    id: 'w331003040', name: 'the stable at Zünstrasse 2.1',
    exclude: [{ x: -3194.1, z: 5494.5, r: 3 }],
    floor: 28.24, storey: 2.69, base: 27.19, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 30.93, colour: C.barn },
    winUpTo: 30.93,
    parts: [
      { ring: [[-3188.34, 5493.45], [-3196.89, 5489.3], [-3199.93, 5495.55], [-3191.39, 5499.71]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3189.11, 40.75, 5496.74, -3189.78, 40.75, 5496.41, -3191.04, 39.09, 5500.71],
        [-3189.78, 40.75, 5496.41, -3198.33, 40.75, 5492.25, -3191.04, 39.09, 5500.71],
        [-3191.04, 39.09, 5500.71, -3198.33, 40.75, 5492.25, -3200.94, 39.09, 5495.9],
        [-3200.94, 39.09, 5495.9, -3198.33, 40.75, 5492.25, -3199.01, 40.75, 5491.92],
        [-3199.01, 40.75, 5491.92, -3198.33, 40.75, 5492.25, -3197.24, 39.09, 5488.29],
        [-3197.24, 39.09, 5488.29, -3198.33, 40.75, 5492.25, -3187.34, 39.09, 5493.11],
        [-3198.33, 40.75, 5492.25, -3189.78, 40.75, 5496.41, -3187.34, 39.09, 5493.11],
        [-3189.78, 40.75, 5496.41, -3189.11, 40.75, 5496.74, -3187.34, 39.09, 5493.11]
      ]
    }],
    outline: [[-3188.34, 5493.45], [-3196.89, 5489.3], [-3199.93, 5495.55], [-3191.39, 5499.71]],
    doors: [
      { on: [[-3196.89, 5489.3], [-3199.93, 5495.55]], s: 3.48, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3188.34, 5493.45], [-3196.89, 5489.3]], s: 4.75, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable of 1900 at Landwasserstrasse 40.5 under a saddle roof (ridge −61.3; batch 2 of 11/1728/969, 44 m²); the
    // slab the survey has at the ground on its south (batches 0 and 1) is taken out. No photograph shows it (Mapillary has
    // no views here; no web search for an unnamed building): dark boards over a rubble foot and a hay door are guessed
    // after the farms and houses of the Chumma hamlets on the valley floor between Frauenkirch and Glaris (about 1490–1540
    // m).
    id: 'w213210194', name: 'the stable at Landwasserstrasse 40.5',
    exclude: [{ x: -3174.9, z: 4446.1, r: 3 }, { x: -3174.1, z: 4441.3, r: 3 }],
    floor: -71.52, storey: 2.76, base: -72.57, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -68.76, colour: C.barn },
    winUpTo: -68.76,
    parts: [
      { ring: [[-3178.69, 4448.89], [-3172.19, 4449.96], [-3171.12, 4443.44], [-3177.62, 4442.37]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3170.89, -61.29, 4446.64, -3171.63, -61.29, 4446.51, -3171.57, -63.21, 4450.82],
        [-3171.57, -63.21, 4450.82, -3171.63, -61.29, 4446.51, -3179.55, -63.21, 4449.51],
        [-3171.63, -61.29, 4446.51, -3178.13, -61.29, 4445.45, -3179.55, -63.21, 4449.51],
        [-3179.55, -63.21, 4449.51, -3178.13, -61.29, 4445.45, -3178.87, -61.29, 4445.33],
        [-3178.87, -61.29, 4445.33, -3178.13, -61.29, 4445.45, -3178.24, -62.98, 4441.51],
        [-3178.13, -61.29, 4445.45, -3171.63, -61.29, 4446.51, -3178.24, -62.98, 4441.51],
        [-3178.24, -62.98, 4441.51, -3171.63, -61.29, 4446.51, -3170.26, -62.98, 4442.82],
        [-3171.63, -61.29, 4446.51, -3170.89, -61.29, 4446.64, -3170.26, -62.98, 4442.82]
      ]
    }],
    outline: [[-3178.69, 4448.89], [-3172.19, 4449.96], [-3171.12, 4443.44], [-3177.62, 4442.37]],
    doors: [
      { on: [[-3172.19, 4449.96], [-3171.12, 4443.44]], s: 3.3, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The electricity substation Unterschnitt of 1982 at Landwasserstrasse 40b under a saddle roof (ridge −58.8; batch 3
    // of 11/1728/968, 274 m²). The web search for it found other substations and the theatre club of the same name: grey
    // render, a row of small windows and grey metal doors are guessed.
    id: 'w213210178', name: 'the substation Unterschnitt at Landwasserstrasse 40b',
    exclude: [{ x: -3173.8, z: 4474.8, r: 3 }],
    floor: -71.54, storey: 3.09, base: -72.59, colour: C.stoneGrey, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -68.45,
    parts: [
      { ring: [[-3165.06, 4483.4], [-3169.69, 4463.24], [-3182.58, 4466.2], [-3177.95, 4486.36]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3177.38, -58.77, 4463.98, -3177.16, -58.77, 4464.96, -3168.94, -62.31, 4462.04],
        [-3177.16, -58.77, 4464.96, -3172.53, -58.77, 4485.11, -3168.94, -62.31, 4462.04],
        [-3168.94, -62.31, 4462.04, -3172.53, -58.77, 4485.11, -3163.86, -62.31, 4484.15],
        [-3163.86, -62.31, 4484.15, -3172.53, -58.77, 4485.11, -3172.3, -58.77, 4486.09],
        [-3172.3, -58.77, 4486.09, -3172.53, -58.77, 4485.11, -3178.7, -61.21, 4487.56],
        [-3178.7, -61.21, 4487.56, -3172.53, -58.77, 4485.11, -3183.78, -61.21, 4465.45],
        [-3172.53, -58.77, 4485.11, -3177.16, -58.77, 4464.96, -3183.78, -61.21, 4465.45],
        [-3177.16, -58.77, 4464.96, -3177.38, -58.77, 4463.98, -3183.78, -61.21, 4465.45]
      ]
    }],
    outline: [[-3165.06, 4483.4], [-3169.69, 4463.24], [-3182.58, 4466.2], [-3177.95, 4486.36]],
    doors: [
      { on: [[-3165.06, 4483.4], [-3169.69, 4463.24]], s: 5.17, w: 2.6, colour: [0.22, 0.23, 0.24], garage: true },
      { on: [[-3165.06, 4483.4], [-3169.69, 4463.24]], s: 15.51, w: 2.6, colour: [0.22, 0.23, 0.24], garage: true }
    ]
  },
  {
    // A farmhouse at Zünstrasse 1 (two storeys) under a saddle roof (ridge 36.3; batches 3 and 1 of 11/1728/960) and the
    // low terrace on a stone foot on its east (batches 0 and 4, its top 1–2.4 m over the slope, without an OpenStreetMap
    // footprint of its own). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // a whitewashed ground floor under dark logs, brown shutters and a carved balcony are guessed after the farms of Zün
    // on the slope above the Landwasserstrasse (about 1580–1600 m).
    id: 'w331003046', name: 'the farmhouse at Zünstrasse 1',
    exclude: [{ x: -3169.5, z: 5335.8, r: 3 }, { x: -3171.3, z: 5330.4, r: 3 }, { x: -3161.6, z: 5334.1, r: 3 }],
    floor: 25.01, storey: 3.02, base: 23.96, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 31.05, colour: C.logs },
    parts: [
      { ring: [[-3176.73, 5332.5], [-3175.26, 5341.17], [-3162.38, 5339.36], [-3163.53, 5330.41], [-3168.19, 5331.01]], roof: 0 },
      { ring: [[-3168.07, 5331.95], [-3168.64, 5327.49], [-3174.43, 5328.5], [-3173.89, 5332.66]], roof: 1 },
      { ring: [[-3163.53, 5330.41], [-3159.77, 5329.56], [-3158.65, 5338.25], [-3162.38, 5339.36]], top: 28.8, closed: true, colour: C.stone, timber: 'none' }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3173.89, 34.85, 5332.66, -3176.09, 36.3, 5336.28, -3171.93, 35.58, 5334.08],
        [-3171.93, 35.58, 5334.08, -3176.09, 36.3, 5336.28, -3170.91, 35.58, 5333.95],
        [-3170.91, 35.58, 5333.95, -3176.09, 36.3, 5336.28, -3169.78, 35.58, 5333.81],
        [-3176.09, 36.3, 5336.28, -3163, 36.3, 5334.6, -3169.78, 35.58, 5333.81],
        [-3169.78, 35.58, 5333.81, -3163, 36.3, 5334.6, -3169.54, 35.58, 5333.78],
        [-3169.54, 35.58, 5333.78, -3163, 36.3, 5334.6, -3168.07, 34.87, 5331.95],
        [-3168.25, 34.24, 5330.52, -3168.19, 34.46, 5331.01, -3163.1, 34.24, 5329.85],
        [-3168.19, 34.46, 5331.01, -3168.07, 34.87, 5331.95, -3163.1, 34.24, 5329.85],
        [-3168.07, 34.87, 5331.95, -3163, 36.3, 5334.6, -3163.1, 34.24, 5329.85],
        [-3163.1, 34.24, 5329.85, -3163, 36.3, 5334.6, -3162.5, 36.3, 5334.53],
        [-3162.5, 36.3, 5334.53, -3163, 36.3, 5334.6, -3161.82, 34.3, 5339.79],
        [-3161.82, 34.3, 5339.79, -3163, 36.3, 5334.6, -3175.67, 34.24, 5341.73],
        [-3163, 36.3, 5334.6, -3176.09, 36.3, 5336.28, -3175.67, 34.24, 5341.73],
        [-3175.67, 34.24, 5341.73, -3176.09, 36.3, 5336.28, -3176.59, 36.3, 5336.34],
        [-3176.59, 36.3, 5336.34, -3176.09, 36.3, 5336.28, -3177.31, 34.41, 5332.07],
        [-3176.09, 36.3, 5336.28, -3173.89, 34.85, 5332.66, -3177.31, 34.41, 5332.07],
        [-3173.89, 34.85, 5332.66, -3173.96, 34.62, 5332.14, -3177.31, 34.41, 5332.07],
        [-3173.96, 34.62, 5332.14, -3174.02, 34.41, 5331.64, -3177.31, 34.41, 5332.07]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3176.1, 34.42, 5327.27, -3171.48, 36.27, 5327.99, -3171.67, 36.27, 5326.5],
        [-3171.67, 36.27, 5326.5, -3171.48, 36.27, 5327.99, -3167.35, 34.42, 5325.75],
        [-3166.7, 34.42, 5330.82, -3167.35, 34.42, 5325.75, -3167.22, 34.64, 5330.89],
        [-3167.35, 34.42, 5325.75, -3171.48, 36.27, 5327.99, -3167.22, 34.64, 5330.89],
        [-3167.22, 34.64, 5330.89, -3171.48, 36.27, 5327.99, -3168.07, 35.05, 5331.95],
        [-3171.48, 36.27, 5327.99, -3170.72, 36.27, 5333.93, -3168.07, 35.05, 5331.95],
        [-3168.07, 35.05, 5331.95, -3170.72, 36.27, 5333.93, -3169.54, 35.77, 5333.78],
        [-3169.54, 35.77, 5333.78, -3170.72, 36.27, 5333.93, -3170.57, 36.27, 5335.06],
        [-3170.57, 36.27, 5335.06, -3170.72, 36.27, 5333.93, -3171.93, 35.77, 5334.08],
        [-3171.93, 35.77, 5334.08, -3170.72, 36.27, 5333.93, -3173.89, 35.04, 5332.66],
        [-3170.72, 36.27, 5333.93, -3171.48, 36.27, 5327.99, -3173.89, 35.04, 5332.66],
        [-3173.89, 35.04, 5332.66, -3171.48, 36.27, 5327.99, -3174.51, 34.81, 5332.21],
        [-3171.48, 36.27, 5327.99, -3176.1, 34.42, 5327.27, -3174.51, 34.81, 5332.21],
        [-3174.51, 34.81, 5332.21, -3176.1, 34.42, 5327.27, -3175.45, 34.42, 5332.33]
      ]
    }],
    steps: [
      [-3171.93, 35.77, 5334.08, -3170.91, 35.77, 5333.95, -3170.91, 36.19, 5333.95],
      [-3170.91, 35.77, 5333.95, -3169.78, 35.77, 5333.81, -3170.91, 36.19, 5333.95],
      [-3170.91, 36.19, 5333.95, -3169.78, 35.77, 5333.81, -3170.72, 36.27, 5333.93],
      [-3169.78, 35.77, 5333.81, -3169.54, 35.77, 5333.78, -3170.72, 36.27, 5333.93]
    ],
    outline: [[-3176.73, 5332.5], [-3175.26, 5341.17], [-3162.38, 5339.36], [-3158.65, 5338.25], [-3159.77, 5329.56], [-3163.53, 5330.41], [-3168.19, 5331.01], [-3168.64, 5327.49], [-3174.43, 5328.5], [-3173.97, 5332.02]],
    balconies: [
      { on: [[-3176.73, 5332.5], [-3175.26, 5341.17]], s0: 0.5, s1: 8.25, floors: [28.03, 31.05], depth: 1.1, rail: 'carved' },
      { on: [[-3174.43, 5328.5], [-3173.89, 5332.66]], s0: 0.5, s1: 3.5, floors: [28.03, 31.05], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3168.07, 5331.95], [-3168.64, 5327.49]], s: 2.25, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3167.55, 5334.27, 37.2]]
  },
  {
    // A barn of 1900 at Zünstrasse 1.2 under a saddle roof (ridge 38.7; batch 2 of 11/1728/960, 82 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a
    // hay door are guessed after the farms of Zün on the slope above the Landwasserstrasse (about 1580–1600 m).
    id: 'w331003045', name: 'the barn at Zünstrasse 1.2',
    exclude: [{ x: -3162.6, z: 5381, r: 3 }],
    floor: 25.6, storey: 2.72, base: 24.55, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 28.32, colour: C.barn },
    winUpTo: 28.32,
    parts: [
      { ring: [[-3156.58, 5378.6], [-3166.64, 5375.95], [-3168.64, 5383.56], [-3158.58, 5386.21]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3157.04, 38.72, 5382.33, -3157.53, 38.72, 5382.2, -3158.23, 36.62, 5386.82],
        [-3158.23, 36.62, 5386.82, -3157.53, 38.72, 5382.2, -3169.25, 36.62, 5383.92],
        [-3157.53, 38.72, 5382.2, -3167.58, 38.72, 5379.55, -3169.25, 36.62, 5383.92],
        [-3169.25, 36.62, 5383.92, -3167.58, 38.72, 5379.55, -3168.07, 38.72, 5379.43],
        [-3168.07, 38.72, 5379.43, -3167.58, 38.72, 5379.55, -3166.99, 36.62, 5375.34],
        [-3167.58, 38.72, 5379.55, -3157.53, 38.72, 5382.2, -3166.99, 36.62, 5375.34],
        [-3166.99, 36.62, 5375.34, -3157.53, 38.72, 5382.2, -3155.97, 36.62, 5378.24],
        [-3157.53, 38.72, 5382.2, -3157.04, 38.72, 5382.33, -3155.97, 36.62, 5378.24]
      ]
    }],
    outline: [[-3156.58, 5378.6], [-3166.64, 5375.95], [-3168.64, 5383.56], [-3158.58, 5386.21]],
    doors: [
      { on: [[-3158.58, 5386.21], [-3156.58, 5378.6]], s: 3.93, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3156.58, 5378.6], [-3166.64, 5375.95]], s: 5.2, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable of 2004 at Zünstrasse 1.4 under a saddle roof (ridge 34.7; batch 0 of 11/1728/961, 52 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): larch boards over a concrete foot and
    // a door are guessed.
    id: 'w331003047', name: 'the stable at Zünstrasse 1.4',
    exclude: [{ x: -3161, z: 5317.7, r: 3 }],
    floor: 26.54, storey: 3.3, base: 25.49, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 29.84, colour: C.larch },
    winUpTo: 29.84,
    parts: [
      { ring: [[-3158.72, 5322.66], [-3157.55, 5313.62], [-3163.22, 5312.88], [-3164.4, 5321.93]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3160.51, 34.7, 5313.24, -3161.68, 34.7, 5322.28, -3158.08, 33.37, 5323.5],
        [-3158.08, 33.37, 5323.5, -3161.68, 34.7, 5322.28, -3161.78, 34.7, 5323.02],
        [-3161.78, 34.7, 5323.02, -3161.68, 34.7, 5322.28, -3165.24, 33.48, 5322.57],
        [-3165.24, 33.48, 5322.57, -3161.68, 34.7, 5322.28, -3163.87, 33.48, 5312.04],
        [-3161.68, 34.7, 5322.28, -3160.51, 34.7, 5313.24, -3163.87, 33.48, 5312.04],
        [-3163.87, 33.48, 5312.04, -3160.51, 34.7, 5313.24, -3160.41, 34.7, 5312.49],
        [-3160.41, 34.7, 5312.49, -3160.51, 34.7, 5313.24, -3156.71, 33.37, 5312.97],
        [-3160.51, 34.7, 5313.24, -3158.08, 33.37, 5323.5, -3156.71, 33.37, 5312.97]
      ]
    }],
    outline: [[-3158.72, 5322.66], [-3157.55, 5313.62], [-3163.22, 5312.88], [-3164.4, 5321.93]],
    doors: [
      { on: [[-3158.72, 5322.66], [-3157.55, 5313.62]], s: 4.56, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3163.22, 5312.88], [-3164.4, 5321.93]], s: 4.56, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable of 1850 at Landwasserstrasse 42.1 under a saddle roof (ridge −60.9; batch 0 of 11/1729/968, 61 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot and a hay door are guessed after the farms and houses of the Chumma hamlets on the valley floor between
    // Frauenkirch and Glaris (about 1490–1540 m).
    id: 'w213210165', name: 'the stable at Landwasserstrasse 42.1',
    exclude: [{ x: -3151.5, z: 4525.5, r: 3 }],
    floor: -72.05, storey: 2.83, base: -73.1, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -69.22, colour: C.barn },
    winUpTo: -69.22,
    parts: [
      { ring: [[-3157.02, 4527.22], [-3155.3, 4521.25], [-3152.08, 4522.18], [-3151.97, 4521.82], [-3146.05, 4523.34], [-3148.02, 4529.82]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3152.46, -62.52, 4522.07, -3152.26, -62.52, 4521.35, -3152.65, -62.57, 4522.01],
        [-3152.26, -62.52, 4521.35, -3155.81, -63.38, 4520.33, -3152.8, -62.6, 4521.97],
        [-3152.8, -62.6, 4521.97, -3155.81, -63.38, 4520.33, -3154.54, -62.61, 4527.94],
        [-3155.81, -63.38, 4520.33, -3157.95, -63.38, 4527.74, -3154.54, -62.61, 4527.94],
        [-3157.95, -63.38, 4527.74, -3154.39, -62.52, 4528.76, -3154.54, -62.61, 4527.94],
        [-3154.39, -62.52, 4528.76, -3154.19, -62.52, 4528.04, -3154.54, -62.61, 4527.94],
        [-3145.11, -62.6, 4522.8, -3152.49, -62.51, 4520.91, -3145.11, -62.59, 4522.82],
        [-3152.49, -62.51, 4520.91, -3152.8, -62.08, 4521.97, -3145.11, -62.59, 4522.82],
        [-3152.8, -62.08, 4521.97, -3147.07, -60.9, 4526.71, -3145.11, -62.59, 4522.82],
        [-3145.11, -62.59, 4522.82, -3147.07, -60.9, 4526.71, -3146.35, -60.9, 4526.92],
        [-3146.35, -60.9, 4526.92, -3147.07, -60.9, 4526.71, -3147.52, -62.52, 4530.75],
        [-3154.75, -62.52, 4528.66, -3147.52, -62.52, 4530.75, -3154.54, -62.22, 4527.94],
        [-3147.52, -62.52, 4530.75, -3147.07, -60.9, 4526.71, -3154.54, -62.22, 4527.94],
        [-3154.54, -62.22, 4527.94, -3147.07, -60.9, 4526.71, -3153.63, -60.9, 4524.82],
        [-3147.07, -60.9, 4526.71, -3152.8, -62.08, 4521.97, -3153.63, -60.9, 4524.82],
        [-3152.65, -62.57, 4522.01, -3152.26, -62.52, 4521.35, -3152.8, -62.6, 4521.97]
      ]
    }],
    steps: [
      [-3152.8, -62.6, 4521.97, -3154.54, -62.61, 4527.94, -3153.63, -60.9, 4524.82],
      [-3153.63, -60.9, 4524.82, -3154.54, -62.61, 4527.94, -3154.54, -62.22, 4527.94],
      [-3152.8, -62.6, 4521.97, -3153.63, -60.9, 4524.82, -3152.8, -62.07, 4521.97]
    ],
    outline: [[-3157.02, 4527.22], [-3155.3, 4521.25], [-3152.08, 4522.18], [-3151.97, 4521.82], [-3146.05, 4523.34], [-3148.02, 4529.82]],
    doors: [
      { on: [[-3148.02, 4529.82], [-3146.05, 4523.34]], s: 3.39, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3157.02, 4527.22], [-3148.02, 4529.82]], s: 4.68, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A shed of 1969 at Höfjistrasse 10.1 under a flat roof (top −69.4; batch 0 of 11/1729/966, 45 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): pale render, a grey door and an eaves
    // slab are guessed.
    id: 'w213210205', name: 'the shed at Höfjistrasse 10.1',
    exclude: [{ x: -3142.2, z: 4768.6, r: 3 }],
    floor: -77.07, storey: 2.65, base: -78.12, colour: C.greige, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -74.42,
    parts: [
      { ring: [[-3143.37, 4763.89], [-3146.45, 4771.15], [-3141.16, 4773.39], [-3138.08, 4766.13]], top: -69.42 }
    ],
    roofs: [],
    outline: [[-3143.37, 4763.89], [-3146.45, 4771.15], [-3141.16, 4773.39], [-3138.08, 4766.13]],
    cornice: { out: 0.2, thick: 0.25, colour: [0.55, 0.55, 0.52] },
    doors: [
      { on: [[-3138.08, 4766.13], [-3143.37, 4763.89]], s: 2.87, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A stable of 1973 at Zünstrasse 1.3 under a saddle roof (ridge 42.6; batch 0 of 11/1729/960, 148 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rendered foot and
    // hay doors are guessed after the farms of Zün on the slope above the Landwasserstrasse (about 1580–1600 m).
    id: 'w331003048', name: 'the stable at Zünstrasse 1.3',
    exclude: [{ x: -3142.1, z: 5331.3, r: 3 }],
    floor: 28.99, storey: 2.65, base: 27.94, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 31.64, colour: C.barn },
    winUpTo: 31.64,
    parts: [
      { ring: [[-3135.41, 5325.96], [-3147.22, 5324.36], [-3148.88, 5336.69], [-3137.08, 5338.28]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3143, 42.63, 5338.24, -3142.9, 42.63, 5337.5, -3149.73, 39.66, 5337.34],
        [-3149.73, 39.66, 5337.34, -3142.9, 42.63, 5337.5, -3147.86, 39.66, 5323.52],
        [-3142.9, 42.63, 5337.5, -3141.24, 42.63, 5325.17, -3147.86, 39.66, 5323.52],
        [-3147.86, 39.66, 5323.52, -3141.24, 42.63, 5325.17, -3141.14, 42.63, 5324.43],
        [-3141.14, 42.63, 5324.43, -3141.24, 42.63, 5325.17, -3134.57, 39.53, 5325.31],
        [-3141.24, 42.63, 5325.17, -3142.9, 42.63, 5337.5, -3134.57, 39.53, 5325.31],
        [-3134.57, 39.53, 5325.31, -3142.9, 42.63, 5337.5, -3136.43, 39.53, 5339.13],
        [-3142.9, 42.63, 5337.5, -3143, 42.63, 5338.24, -3136.43, 39.53, 5339.13]
      ]
    }],
    outline: [[-3135.41, 5325.96], [-3147.22, 5324.36], [-3148.88, 5336.69], [-3137.08, 5338.28]],
    doors: [
      { on: [[-3147.22, 5324.36], [-3148.88, 5336.69]], s: 6.22, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 at Rinerhornstrasse 5.1 under a saddle roof (ridge 99.3; batch 1 of 11/1729/958, 89 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): grey weathered boards over
    // a rubble foot and a hay door are guessed after the farms of the Rinerhornstrasse and the Waldweg in the clearings of
    // the forest towards the Rinerhorn (about 1650–1690 m).
    id: 'w117138562', name: 'the barn at Rinerhornstrasse 5.1',
    exclude: [{ x: -3060.3, z: 5630.8, r: 3 }],
    floor: 88.47, storey: 2.7, base: 87.42, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 91.17, colour: C.greyLogs },
    winUpTo: 91.17,
    parts: [
      { ring: [[-3063.36, 5636.78], [-3054.4, 5633.96], [-3057.24, 5624.92], [-3066.2, 5627.74]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3063.94, 98.49, 5634.96, -3054.97, 98.49, 5632.14, -3064.45, 99.3, 5633.31],
        [-3064.45, 99.3, 5633.31, -3054.97, 98.49, 5632.14, -3055.49, 99.3, 5630.49],
        [-3055.49, 99.3, 5630.49, -3054.97, 98.49, 5632.14, -3054.77, 99.3, 5630.27],
        [-3054.77, 99.3, 5630.27, -3054.97, 98.49, 5632.14, -3054.25, 98.49, 5631.91],
        [-3054.25, 98.49, 5631.91, -3054.97, 98.49, 5632.14, -3053.46, 97.48, 5634.45],
        [-3054.97, 98.49, 5632.14, -3063.94, 98.49, 5634.96, -3053.46, 97.48, 5634.45],
        [-3053.46, 97.48, 5634.45, -3063.94, 98.49, 5634.96, -3063.85, 97.48, 5637.72],
        [-3063.85, 97.48, 5637.72, -3063.94, 98.49, 5634.96, -3064.65, 98.49, 5635.18],
        [-3064.65, 98.49, 5635.18, -3063.94, 98.49, 5634.96, -3065.17, 99.3, 5633.54],
        [-3063.94, 98.49, 5634.96, -3064.45, 99.3, 5633.31, -3065.17, 99.3, 5633.54],
        [-3065.17, 99.3, 5633.54, -3064.45, 99.3, 5633.31, -3067.14, 96.63, 5627.25],
        [-3064.45, 99.3, 5633.31, -3055.49, 99.3, 5630.49, -3067.14, 96.63, 5627.25],
        [-3067.14, 96.63, 5627.25, -3055.49, 99.3, 5630.49, -3056.75, 96.63, 5623.98],
        [-3055.49, 99.3, 5630.49, -3054.77, 99.3, 5630.27, -3056.75, 96.63, 5623.98]
      ]
    }],
    outline: [[-3063.36, 5636.78], [-3054.4, 5633.96], [-3057.24, 5624.92], [-3066.2, 5627.74]],
    doors: [
      { on: [[-3063.36, 5636.78], [-3054.4, 5633.96]], s: 4.7, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3054.4, 5633.96], [-3057.24, 5624.92]], s: 4.74, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable of 1952 at Höfjistrasse 6.1 under a saddle roof (ridge −56.6; batch 0 of 11/1729/967, 89 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a
    // hay door are guessed after the farms of the Höfjistrasse on the valley floor (about 1500–1545 m).
    id: 'w128856455', name: 'the stable at Höfjistrasse 6.1',
    exclude: [{ x: -3000.6, z: 4637.9, r: 3 }],
    floor: -68.28, storey: 3.3, base: -69.33, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -64.98, colour: C.barn },
    winUpTo: -64.98,
    parts: [
      { ring: [[-3001.35, 4644.76], [-2993.98, 4636.56], [-2999.98, 4631.16], [-3007.36, 4639.36]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2996.42, -56.58, 4633.35, -2996.92, -56.58, 4633.91, -2992.92, -58.24, 4636.51],
        [-2996.92, -56.58, 4633.91, -3004.3, -56.58, 4642.11, -2992.92, -58.24, 4636.51],
        [-2992.92, -58.24, 4636.51, -3004.3, -56.58, 4642.11, -3001.3, -58.24, 4645.82],
        [-3001.3, -58.24, 4645.82, -3004.3, -56.58, 4642.11, -3004.8, -56.58, 4642.67],
        [-3004.8, -56.58, 4642.67, -3004.3, -56.58, 4642.11, -3008.42, -58.24, 4639.41],
        [-3008.42, -58.24, 4639.41, -3004.3, -56.58, 4642.11, -3000.04, -58.24, 4630.1],
        [-3004.3, -56.58, 4642.11, -2996.92, -56.58, 4633.91, -3000.04, -58.24, 4630.1],
        [-2996.92, -56.58, 4633.91, -2996.42, -56.58, 4633.35, -3000.04, -58.24, 4630.1]
      ]
    }],
    outline: [[-3001.35, 4644.76], [-2993.98, 4636.56], [-2999.98, 4631.16], [-3007.36, 4639.36]],
    doors: [
      { on: [[-2999.98, 4631.16], [-3007.36, 4639.36]], s: 5.52, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1850 at Höfjistrasse 4.2 under a saddle roof (ridge −51.0; batch 2 of 11/1730/967, 42 m²) and its lean-to
    // on the west (batch 8, without an OpenStreetMap footprint of its own). No photograph shows it (Mapillary has no views
    // here; no web search for an unnamed building): dark boards over a rubble foot and a hay door are guessed after the
    // farms of the Höfjistrasse on the valley floor (about 1500–1545 m).
    id: 'w128856425', name: 'the barn at Höfjistrasse 4.2',
    exclude: [{ x: -2993.1, z: 4572.5, r: 3 }, { x: -2988.6, z: 4571.8, r: 3 }],
    floor: -61.6, storey: 2.98, base: -62.65, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -58.62, colour: C.barn },
    winUpTo: -58.62,
    parts: [
      { ring: [[-2991.49, 4575.46], [-2994.47, 4575.8], [-2995.49, 4569.62], [-2992.24, 4569.26]], roof: 0 },
      { ring: [[-2991.49, 4575.46], [-2984.91, 4574.71], [-2986, 4568.23], [-2992.27, 4568.94]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2991.06, -53.14, 4568.81, -2991.08, -53.14, 4568.62, -2992.27, -53.52, 4568.94],
        [-2990.32, -53.14, 4575.33, -2991.49, -53.51, 4575.46, -2990.26, -53.14, 4575.82],
        [-2990.26, -53.14, 4575.82, -2991.49, -53.51, 4575.46, -2994.89, -54.59, 4576.35],
        [-2991.49, -53.51, 4575.46, -2992.24, -53.52, 4569.26, -2994.89, -54.59, 4576.35],
        [-2994.89, -54.59, 4576.35, -2992.24, -53.52, 4569.26, -2996.07, -54.7, 4569.19],
        [-2992.24, -53.52, 4569.26, -2992.27, -53.52, 4568.94, -2996.07, -54.7, 4569.19],
        [-2992.27, -53.52, 4568.94, -2991.08, -53.14, 4568.62, -2996.07, -54.7, 4569.19]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-2991.88, -50.95, 4572.22, -2985.45, -50.95, 4571.49, -2985.58, -52.5, 4567.68],
        [-2985.58, -52.5, 4567.68, -2985.45, -50.95, 4571.49, -2984.95, -50.95, 4571.43],
        [-2984.95, -50.95, 4571.43, -2985.45, -50.95, 4571.49, -2984.33, -52.43, 4575.15],
        [-2984.33, -52.43, 4575.15, -2985.45, -50.95, 4571.49, -2991.92, -52.43, 4576.01],
        [-2985.45, -50.95, 4571.49, -2991.88, -50.95, 4572.22, -2991.92, -52.43, 4576.01],
        [-2991.92, -52.43, 4576.01, -2991.88, -50.95, 4572.22, -2992.37, -50.95, 4572.28],
        [-2992.37, -50.95, 4572.28, -2991.88, -50.95, 4572.22, -2992.83, -52.5, 4568.5],
        [-2991.88, -50.95, 4572.22, -2985.58, -52.5, 4567.68, -2992.83, -52.5, 4568.5]
      ]
    }],
    outline: [[-2984.91, 4574.71], [-2986, 4568.23], [-2992.27, 4568.94], [-2992.23, 4569.26], [-2995.49, 4569.62], [-2994.47, 4575.8]],
    doors: [
      { on: [[-2995.49, 4569.62], [-2994.47, 4575.8]], s: 3.13, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2991.49, 4575.46], [-2984.91, 4574.71]], s: 3.31, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1850 at Höfjistrasse 4.1 under a saddle roof (ridge −51.2; batch 0 of 11/1730/968, 34 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a
    // hay door are guessed after the farms of the Höfjistrasse on the valley floor (about 1500–1545 m).
    id: 'w128856474', name: 'the barn at Höfjistrasse 4.1',
    exclude: [{ x: -2988.3, z: 4549.6, r: 3 }],
    floor: -60.45, storey: 2.65, base: -61.5, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -57.8, colour: C.barn },
    winUpTo: -57.8,
    parts: [
      { ring: [[-2990.82, 4552.89], [-2985.31, 4552.39], [-2985.86, 4546.34], [-2991.37, 4546.84]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2984.6, -51.21, 4549.14, -2985.6, -51.21, 4549.23, -2984.22, -52.98, 4553.3],
        [-2984.22, -52.98, 4553.3, -2985.6, -51.21, 4549.23, -2991.72, -52.98, 4553.98],
        [-2985.6, -51.21, 4549.23, -2991.1, -51.21, 4549.74, -2991.72, -52.98, 4553.98],
        [-2991.72, -52.98, 4553.98, -2991.1, -51.21, 4549.74, -2992.1, -51.21, 4549.83],
        [-2992.1, -51.21, 4549.83, -2991.1, -51.21, 4549.74, -2992.46, -52.98, 4545.94],
        [-2992.46, -52.98, 4545.94, -2991.1, -51.21, 4549.74, -2984.96, -52.98, 4545.25],
        [-2991.1, -51.21, 4549.74, -2985.6, -51.21, 4549.23, -2984.96, -52.98, 4545.25],
        [-2985.6, -51.21, 4549.23, -2984.6, -51.21, 4549.14, -2984.96, -52.98, 4545.25]
      ]
    }],
    outline: [[-2990.82, 4552.89], [-2985.31, 4552.39], [-2985.86, 4546.34], [-2991.37, 4546.84]],
    doors: [
      { on: [[-2991.37, 4546.84], [-2990.82, 4552.89]], s: 3.04, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2985.31, 4552.39], [-2985.86, 4546.34]], s: 3.04, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 at Rinerhornstrasse 7.1 under a saddle roof (ridge 101.7; batch 0 of 11/1729/959, 50 m²) and its
    // lean-to on the west (batch 1, without an OpenStreetMap footprint of its own). No photograph shows it (Mapillary has
    // no views here; no web search for an unnamed building): grey weathered boards over a rubble foot and a hay door are
    // guessed after the farms of the Rinerhornstrasse and the Waldweg in the clearings of the forest towards the Rinerhorn
    // (about 1650–1690 m).
    id: 'w331003044', name: 'the barn at Rinerhornstrasse 7.1',
    exclude: [{ x: -2992.2, z: 5475.3, r: 3 }, { x: -2987.6, z: 5477.3, r: 3 }],
    floor: 91.41, storey: 2.81, base: 90.36, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 94.22, colour: C.greyLogs },
    winUpTo: 94.22,
    parts: [
      { ring: [[-2991.92, 5478.81], [-2994.31, 5477.71], [-2991.77, 5472.22], [-2989.38, 5473.33]], roof: 0 },
      { ring: [[-2992.24, 5479.5], [-2986.38, 5482.21], [-2983.11, 5475.15], [-2988.97, 5472.44]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2992.23, 98.71, 5479.49, -2991.92, 98.71, 5478.81, -2995.3, 97.81, 5478.07],
        [-2991.92, 98.71, 5478.81, -2989.38, 98.7, 5473.33, -2995.3, 97.81, 5478.07],
        [-2995.3, 97.81, 5478.07, -2989.38, 98.7, 5473.33, -2992.14, 97.81, 5471.23],
        [-2989.38, 98.7, 5473.33, -2989.07, 98.7, 5472.65, -2992.14, 97.81, 5471.23]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-2990.6, 101.68, 5475.96, -2984.74, 101.68, 5478.67, -2982.12, 99.91, 5474.78],
        [-2982.12, 99.91, 5474.78, -2984.74, 101.68, 5478.67, -2984.06, 101.68, 5478.99],
        [-2984.06, 101.68, 5478.99, -2984.74, 101.68, 5478.67, -2986.01, 99.91, 5483.2],
        [-2984.74, 101.68, 5478.67, -2990.6, 101.68, 5475.96, -2986.01, 99.91, 5483.2],
        [-2986.01, 99.91, 5483.2, -2990.6, 101.68, 5475.96, -2993.23, 99.91, 5479.86],
        [-2993.23, 99.91, 5479.86, -2990.6, 101.68, 5475.96, -2991.28, 101.68, 5475.65],
        [-2991.28, 101.68, 5475.65, -2990.6, 101.68, 5475.96, -2989.34, 99.91, 5471.44],
        [-2990.6, 101.68, 5475.96, -2982.12, 99.91, 5474.78, -2989.34, 99.91, 5471.44]
      ]
    }],
    outline: [[-2992.24, 5479.5], [-2986.38, 5482.21], [-2983.11, 5475.15], [-2988.97, 5472.44], [-2989.38, 5473.33], [-2991.77, 5472.22], [-2994.31, 5477.71], [-2991.92, 5478.81]],
    doors: [
      { on: [[-2986.38, 5482.21], [-2983.11, 5475.15]], s: 3.89, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A farmhouse at Höfjistrasse 1 (two storeys) under a saddle roof (ridge −13.7; batch 3 of 11/1730/967, 69 m²) and its
    // low annex on the east (batches 0 and 1, 21 m², its top a metre or two over the ground). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): a whitewashed ground floor under dark logs,
    // green shutters and a carved balcony are guessed after the farms of the Höfjistrasse on the valley floor (about
    // 1500–1545 m).
    id: 'w128856405', name: 'the farmhouse at Höfjistrasse 1',
    exclude: [{ x: -2867.6, z: 4607.5, r: 3 }, { x: -2860, z: 4606.9, r: 3 }],
    floor: -24.2, storey: 2.96, base: -25.25, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -18.28, colour: C.logs },
    parts: [
      { ring: [[-2860.78, 4609.81], [-2861.02, 4604.64], [-2874.42, 4605.26], [-2874.18, 4610.43]], roof: 0 },
      { ring: [[-2861.02, 4604.64], [-2863.5, 4604.76], [-2863.52, 4604.44], [-2857.9, 4604.18], [-2857.76, 4607.14], [-2856.56, 4607.08], [-2856.44, 4609.54], [-2860.79, 4609.75]], roof: 1, closed: true, colour: C.stone, timber: 'none' }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2860.07, -15.43, 4603.59, -2860.9, -13.72, 4607.25, -2859.9, -13.72, 4607.2],
        [-2859.9, -13.72, 4607.2, -2860.9, -13.72, 4607.25, -2859.74, -15.38, 4610.76],
        [-2859.74, -15.38, 4610.76, -2860.9, -13.72, 4607.25, -2875.14, -15.38, 4611.47],
        [-2860.9, -13.72, 4607.25, -2874.3, -13.72, 4607.87, -2875.14, -15.38, 4611.47],
        [-2875.14, -15.38, 4611.47, -2874.3, -13.72, 4607.87, -2875.3, -13.72, 4607.91],
        [-2875.3, -13.72, 4607.91, -2874.3, -13.72, 4607.87, -2875.47, -15.43, 4604.31],
        [-2874.3, -13.72, 4607.87, -2860.9, -13.72, 4607.25, -2875.47, -15.43, 4604.31],
        [-2860.9, -13.72, 4607.25, -2860.07, -15.43, 4603.59, -2875.47, -15.43, 4604.31]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-2863.5, -20.4, 4604.76, -2861.02, -20.88, 4604.64, -2863.52, -20.4, 4604.44],
        [-2863.52, -20.4, 4604.44, -2861.02, -20.88, 4604.64, -2857.9, -21.49, 4604.18],
        [-2857.9, -21.49, 4604.18, -2861.02, -20.88, 4604.64, -2857.76, -21.49, 4607.14],
        [-2861.02, -20.88, 4604.64, -2860.79, -20.88, 4609.75, -2857.76, -21.49, 4607.14],
        [-2860.79, -20.88, 4609.75, -2856.44, -21.73, 4609.54, -2857.76, -21.49, 4607.14],
        [-2856.44, -21.73, 4609.54, -2856.56, -21.73, 4607.08, -2857.76, -21.49, 4607.14]
      ]
    }],
    outline: [[-2860.78, 4609.81], [-2860.78, 4609.75], [-2856.44, 4609.54], [-2856.56, 4607.08], [-2857.76, 4607.14], [-2857.9, 4604.18], [-2863.52, 4604.44], [-2863.5, 4604.75], [-2874.42, 4605.26], [-2874.18, 4610.43]],
    balconies: [
      { on: [[-2874.42, 4605.26], [-2874.18, 4610.43]], s0: 0.5, s1: 4.5, floors: [-21.24, -18.28], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-2860.79, 4609.75], [-2856.44, 4609.54]], s: 2.18, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2865.33, 4606.55, -12.82]]
  },
  {
    // A house at Höfjistrasse 3 (five storeys in the register, four over the ground on its low side) under a saddle roof
    // (ridge −12.0; batches 7 and 6 of 11/1730/967, 125 m²). No photograph shows it (Mapillary has no views here; no web
    // search for an unnamed building): white render under a top storey of dark logs, green shutters and timber balconies
    // are guessed after the farms of the Höfjistrasse on the valley floor (about 1500–1545 m).
    id: 'w128856377', name: 'the house at Höfjistrasse 3',
    exclude: [{ x: -2848.2, z: 4642.9, r: 3 }, { x: -2848.7, z: 4651.4, r: 3 }],
    floor: -25.73, storey: 2.77, base: -26.78, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -17.42, colour: C.logs },
    parts: [
      { ring: [[-2845.8, 4651.43], [-2841.3, 4643.38], [-2844.8, 4641.42], [-2844.05, 4640.07], [-2846.85, 4638.52], [-2845.91, 4636.84], [-2850.25, 4634.41], [-2853.48, 4640.19], [-2852.11, 4640.96], [-2855.07, 4646.25]], roof: 0 },
      { ring: [[-2849.8, 4649.2], [-2850.55, 4650.54], [-2846.55, 4652.78], [-2845.8, 4651.43]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2851.62, -12.01, 4649.32, -2851.13, -12.01, 4648.45, -2856.43, -14.08, 4646.64],
        [-2856.43, -14.08, 4646.64, -2851.13, -12.01, 4648.45, -2853.47, -14.08, 4641.34],
        [-2851.13, -12.01, 4648.45, -2845.89, -12.01, 4639.05, -2853.47, -14.08, 4641.34],
        [-2854.84, -14.67, 4640.58, -2853.47, -14.08, 4641.34, -2850.64, -14.67, 4633.06],
        [-2844.55, -12.05, 4636.45, -2850.64, -14.67, 4633.06, -2845.48, -12.05, 4638.13],
        [-2850.64, -14.67, 4633.06, -2853.47, -14.08, 4641.34, -2845.48, -12.05, 4638.13],
        [-2845.48, -12.05, 4638.13, -2853.47, -14.08, 4641.34, -2845.4, -12.01, 4638.18],
        [-2853.47, -14.08, 4641.34, -2845.89, -12.01, 4639.05, -2845.4, -12.01, 4638.18],
        [-2845.4, -12.01, 4638.18, -2845.89, -12.01, 4639.05, -2842.69, -13.12, 4639.69],
        [-2842.69, -13.12, 4639.69, -2845.89, -12.01, 4639.05, -2843.44, -13.12, 4641.04],
        [-2845.89, -12.01, 4639.05, -2851.13, -12.01, 4648.45, -2843.44, -13.12, 4641.04],
        [-2846.28, -14.2, 4652.3, -2845.41, -14.56, 4652.79, -2845.8, -14.2, 4651.43],
        [-2845.41, -14.56, 4652.79, -2839.94, -14.56, 4642.99, -2845.8, -14.2, 4651.43],
        [-2839.94, -14.56, 4642.99, -2843.44, -13.12, 4641.04, -2845.8, -14.2, 4651.43],
        [-2845.8, -14.2, 4651.43, -2843.44, -13.12, 4641.04, -2847.72, -13.41, 4650.36],
        [-2843.44, -13.12, 4641.04, -2851.13, -12.01, 4648.45, -2847.72, -13.41, 4650.36],
        [-2847.72, -13.41, 4650.36, -2851.13, -12.01, 4648.45, -2848.21, -13.41, 4651.23],
        [-2851.13, -12.01, 4648.45, -2851.62, -12.01, 4649.32, -2848.21, -13.41, 4651.23]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-2848.47, -12.83, 4651.7, -2848.21, -12.83, 4651.23, -2849.8, -13.56, 4649.2],
        [-2849.8, -13.56, 4649.2, -2848.21, -12.83, 4651.23, -2847.72, -12.83, 4650.36],
        [-2847.72, -12.83, 4650.36, -2848.21, -12.83, 4651.23, -2845.8, -13.62, 4651.43],
        [-2845.8, -13.62, 4651.43, -2848.21, -12.83, 4651.23, -2846.28, -13.62, 4652.3],
        [-2848.21, -12.83, 4651.23, -2848.47, -12.83, 4651.7, -2846.28, -13.62, 4652.3],
        [-2845.41, -13.97, 4652.79, -2846.28, -13.62, 4652.3, -2846.16, -13.97, 4654.14],
        [-2846.16, -13.97, 4654.14, -2846.28, -13.62, 4652.3, -2848.96, -12.83, 4652.57],
        [-2846.28, -13.62, 4652.3, -2848.47, -12.83, 4651.7, -2848.96, -12.83, 4652.57],
        [-2848.96, -12.83, 4652.57, -2848.47, -12.83, 4651.7, -2851.91, -13.86, 4650.93],
        [-2848.47, -12.83, 4651.7, -2849.8, -13.56, 4649.2, -2851.91, -13.86, 4650.93],
        [-2849.8, -13.56, 4649.2, -2850.67, -13.86, 4648.71, -2851.91, -13.86, 4650.93]
      ]
    }],
    outline: [[-2841.3, 4643.38], [-2844.8, 4641.42], [-2844.05, 4640.07], [-2846.85, 4638.52], [-2845.91, 4636.84], [-2850.25, 4634.41], [-2853.48, 4640.19], [-2852.11, 4640.96], [-2855.07, 4646.25], [-2849.8, 4649.2], [-2850.55, 4650.54], [-2846.55, 4652.78]],
    balconies: [
      { on: [[-2850.25, 4634.41], [-2853.48, 4640.19]], s0: 3.25, s1: 6, floors: [-22.96], depth: 1.3, rail: 'timber' },
      { on: [[-2850.25, 4634.41], [-2853.48, 4640.19]], s0: 0.5, s1: 6, floors: [-20.19, -17.42], depth: 1.3, rail: 'timber' },
      { on: [[-2852.11, 4640.96], [-2855.07, 4646.25]], s0: 0.5, s1: 5.5, floors: [-22.96, -20.19, -17.42], depth: 1.3, rail: 'timber' },
      { on: [[-2855.07, 4646.25], [-2845.8, 4651.43]], s0: 0.5, s1: 6, floors: [-22.96, -20.19, -17.42], depth: 1.3, rail: 'timber' },
      { on: [[-2850.55, 4650.54], [-2846.55, 4652.78]], s0: 0.5, s1: 4, floors: [-20.19, -17.42], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-2850.25, 4634.41], [-2853.48, 4640.19]], s: 3.31, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2848.36, 4645.25, -11.11]]
  },
  {
    // A barn of 1900 at Höfjistrasse 3.1 under a saddle roof (ridge −8.0; batch 5 of 11/1730/967, 109 m²) and its lean-to
    // on the west (batch 4, 37 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): dark boards over a rubble foot and hay doors are guessed after the farms of the Höfjistrasse on the
    // valley floor (about 1500–1545 m).
    id: 'w128856376', name: 'the barn at Höfjistrasse 3.1',
    exclude: [{ x: -2841.9, z: 4609.6, r: 3 }, { x: -2847.2, z: 4615.1, r: 3 }],
    floor: -22.12, storey: 2.65, base: -23.17, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -19.47, colour: C.barn },
    winUpTo: -19.47,
    parts: [
      { ring: [[-2849.61, 4611.25], [-2843.95, 4606.01], [-2843.78, 4606.2], [-2839.3, 4602.04], [-2834.21, 4607.51], [-2838.7, 4611.68], [-2838.35, 4612.05], [-2844.01, 4617.29]], roof: 0 },
      { ring: [[-2848.21, 4609.95], [-2848.3, 4609.86], [-2852.6, 4613.87], [-2845.94, 4620.45], [-2841.93, 4616.73], [-2842.61, 4615.99], [-2844.01, 4617.29], [-2849.61, 4611.25]], top: -12.26 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2847.43, -7.97, 4615.07, -2846.7, -7.97, 4614.39, -2851.02, -10.51, 4611.2],
        [-2843.9, -10.51, 4604.59, -2851.02, -10.51, 4611.2, -2843.05, -9.91, 4605.52],
        [-2851.02, -10.51, 4611.2, -2846.7, -7.97, 4614.39, -2843.05, -9.91, 4605.52],
        [-2843.05, -9.91, 4605.52, -2846.7, -7.97, 4614.39, -2840.31, -7.97, 4608.47],
        [-2840.31, -7.97, 4608.47, -2846.7, -7.97, 4614.39, -2837.96, -9.77, 4611],
        [-2836.94, -10.56, 4612.1, -2837.96, -9.77, 4611, -2844.06, -10.56, 4618.7],
        [-2837.96, -9.77, 4611, -2846.7, -7.97, 4614.39, -2844.06, -10.56, 4618.7],
        [-2846.7, -7.97, 4614.39, -2847.43, -7.97, 4615.07, -2844.06, -10.56, 4618.7],
        [-2837.28, -10.5, 4611.73, -2832.8, -11.69, 4607.56, -2837.96, -10.5, 4611],
        [-2837.96, -10.5, 4611, -2832.8, -11.69, 4607.56, -2843.05, -10.5, 4605.52],
        [-2832.8, -11.69, 4607.56, -2839.25, -11.69, 4600.62, -2843.05, -10.5, 4605.52],
        [-2839.25, -11.69, 4600.62, -2843.73, -10.5, 4604.79, -2843.05, -10.5, 4605.52]
      ]
    }],
    steps: [
      [-2843.05, -9.91, 4605.52, -2840.31, -7.97, 4608.47, -2843.05, -10.5, 4605.52],
      [-2843.05, -10.5, 4605.52, -2840.31, -7.97, 4608.47, -2837.96, -10.5, 4611],
      [-2840.31, -7.97, 4608.47, -2837.96, -9.77, 4611, -2837.96, -10.5, 4611]
    ],
    outline: [[-2842.61, 4615.99], [-2838.35, 4612.05], [-2838.7, 4611.68], [-2834.21, 4607.51], [-2839.3, 4602.04], [-2843.78, 4606.2], [-2843.95, 4606.01], [-2848.21, 4609.95], [-2848.3, 4609.86], [-2852.6, 4613.87], [-2845.94, 4620.45], [-2841.93, 4616.73]],
    doors: [
      { on: [[-2843.95, 4606.01], [-2849.61, 4611.25]], s: 3.86, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2852.6, 4613.87], [-2845.94, 4620.45]], s: 4.68, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An old farmhouse of 1708 at Waldweg 6 (one storey in the register; the slope's ground floor under it) under a saddle
    // roof (ridge 133.3; batch 0 of 11/1731/964, 195 m²). No photograph shows it (Mapillary has no views here; no web
    // search for an unnamed building): a whitewashed stone ground floor under dark logs, small windows without shutters
    // and a carved balcony are guessed after the farms of the Rinerhornstrasse and the Waldweg in the clearings of the
    // forest towards the Rinerhorn (about 1650–1690 m).
    id: 'w128856507', name: 'the old farmhouse at Waldweg 6',
    exclude: [{ x: -2666.8, z: 4905.1, r: 3 }],
    floor: 121.21, storey: 2.75, base: 120.16, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 126.71, colour: C.logs },
    parts: [
      { ring: [[-2665.83, 4915.27], [-2658.37, 4901.62], [-2670.47, 4895], [-2674.78, 4902.89], [-2672.18, 4904.31], [-2675.33, 4910.08]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2671.24, 133.3, 4913.17, -2670.88, 133.3, 4912.51, -2676.34, 130.77, 4910.38],
        [-2676.34, 130.77, 4910.38, -2670.88, 133.3, 4912.51, -2673.19, 130.77, 4904.61],
        [-2670.88, 133.3, 4912.51, -2663.42, 133.3, 4898.86, -2673.19, 130.77, 4904.61],
        [-2675.8, 129.48, 4903.19, -2673.19, 130.77, 4904.61, -2670.77, 129.48, 4893.98],
        [-2673.19, 130.77, 4904.61, -2663.42, 133.3, 4898.86, -2670.77, 129.48, 4893.98],
        [-2670.77, 129.48, 4893.98, -2663.42, 133.3, 4898.86, -2663.06, 133.3, 4898.2],
        [-2663.06, 133.3, 4898.2, -2663.42, 133.3, 4898.86, -2657.35, 130.76, 4901.32],
        [-2663.42, 133.3, 4898.86, -2670.88, 133.3, 4912.51, -2657.35, 130.76, 4901.32],
        [-2657.35, 130.76, 4901.32, -2670.88, 133.3, 4912.51, -2665.53, 130.76, 4916.29],
        [-2670.88, 133.3, 4912.51, -2671.24, 133.3, 4913.17, -2665.53, 130.76, 4916.29]
      ]
    }],
    outline: [[-2665.83, 4915.27], [-2658.37, 4901.62], [-2670.47, 4895], [-2674.78, 4902.89], [-2672.18, 4904.31], [-2675.33, 4910.08]],
    balconies: [
      { on: [[-2658.37, 4901.62], [-2670.47, 4895]], s0: 0.5, s1: 13.25, floors: [123.96, 126.71], depth: 1.1, rail: 'carved' },
      { on: [[-2658.37, 4901.62], [-2670.47, 4895]], s0: 2.25, s1: 8.75, floors: [129.46], depth: 1.1, rail: 'carved' },
      { on: [[-2670.47, 4895], [-2674.78, 4902.89]], s0: 0.5, s1: 8.25, floors: [123.96, 126.71], depth: 1.1, rail: 'carved' },
      { on: [[-2672.18, 4904.31], [-2675.33, 4910.08]], s0: 0.5, s1: 6, floors: [123.96, 126.71], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-2672.18, 4904.31], [-2675.33, 4910.08]], s: 3.29, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2667.59, 4908.36, 134.2]]
  },
  {
    // The Ferienhaus im Wald, a holiday house of 1900 at Waldweg 7 (one storey in the register over its stone ground
    // floor) under a saddle roof (ridge 128.5; batch 0 of 11/1732/965, 121 m²). The web search for its name found other
    // holiday houses: a whitewashed ground floor under dark logs, brown shutters and a carved balcony are guessed after
    // the farms of the Rinerhornstrasse and the Waldweg in the clearings of the forest towards the Rinerhorn (about
    // 1650–1690 m).
    id: 'w128856491', name: 'the Ferienhaus im Wald at Waldweg 7',
    exclude: [{ x: -2610.4, z: 4820.2, r: 3 }],
    floor: 117.56, storey: 2.76, base: 116.51, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 123.08, colour: C.logs },
    parts: [
      { ring: [[-2610.53, 4813.53], [-2612.3, 4812.67], [-2617.59, 4823.53], [-2608.77, 4827.83], [-2603.32, 4816.66], [-2610.38, 4813.22]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2606.15, 128.53, 4814.44, -2606.48, 128.53, 4815.12, -2602.32, 126.76, 4816.31],
        [-2602.32, 126.76, 4816.31, -2606.48, 128.53, 4815.12, -2608.42, 126.76, 4828.83],
        [-2606.48, 128.53, 4815.12, -2611.93, 128.53, 4826.29, -2608.42, 126.76, 4828.83],
        [-2608.42, 126.76, 4828.83, -2611.93, 128.53, 4826.29, -2612.26, 128.53, 4826.96],
        [-2612.26, 128.53, 4826.96, -2611.93, 128.53, 4826.29, -2618.59, 125.93, 4823.87],
        [-2612.64, 125.93, 4811.66, -2618.59, 125.93, 4823.87, -2610.88, 126.65, 4812.52],
        [-2618.59, 125.93, 4823.87, -2611.93, 128.53, 4826.29, -2610.88, 126.65, 4812.52],
        [-2611.93, 128.53, 4826.29, -2606.48, 128.53, 4815.12, -2610.88, 126.65, 4812.52],
        [-2606.48, 128.53, 4815.12, -2606.15, 128.53, 4814.44, -2610.88, 126.65, 4812.52],
        [-2610.88, 126.65, 4812.52, -2606.15, 128.53, 4814.44, -2610.73, 126.65, 4812.21]
      ]
    }],
    outline: [[-2610.53, 4813.53], [-2612.3, 4812.67], [-2617.59, 4823.53], [-2608.77, 4827.83], [-2603.32, 4816.66], [-2610.38, 4813.22]],
    balconies: [
      { on: [[-2612.3, 4812.67], [-2617.59, 4823.53]], s0: 0.5, s1: 11.5, floors: [120.32, 123.08], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-2617.59, 4823.53], [-2608.77, 4827.83]], s: 4.91, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2609.1, 4818.43, 129.43]]
  },
  {
    // The annex on the north-east side of the Gasthaus Mühle (OpenStreetMap's w1531317222, in no list of the round (under
    // 50 m²), its streamed volume would stand as a blank box: batch 1 of 11/1727/966, 18 m²) under a roof of one pitch.
    // The inn's web photographs show a timber annex with a brown roof beside the house there: dark boards over a rendered
    // foot and a door are built after them.
    id: 'w1531317222', name: 'the timber annex of the Gasthaus Mühle',
    exclude: [{ x: -3358.9, z: 4742.7, r: 3 }],
    floor: -51.73, storey: 2.76, base: -52.78, colour: C.offWhite, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -48.97, colour: C.larch },
    winUpTo: -48.97,
    parts: [
      { ring: [[-3362.12, 4743.09], [-3360.33, 4740.04], [-3355.82, 4742.69], [-3357.61, 4745.74]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3362.34, -42.05, 4742.96, -3362.12, -42.05, 4743.09, -3360.42, -43.16, 4739.7],
        [-3360.42, -43.16, 4739.7, -3362.12, -42.05, 4743.09, -3355.48, -43.16, 4742.61],
        [-3362.12, -42.05, 4743.09, -3357.61, -42.05, 4745.74, -3355.48, -43.16, 4742.61],
        [-3357.61, -42.05, 4745.74, -3357.42, -42.05, 4745.85, -3355.48, -43.16, 4742.61],
        [-3357.42, -42.05, 4745.85, -3357.4, -42.05, 4745.86, -3355.48, -43.16, 4742.61]
      ]
    }],
    outline: [[-3362.12, 4743.09], [-3360.33, 4740.04], [-3355.82, 4742.69], [-3357.61, 4745.74]],
    doors: [
      { on: [[-3357.61, 4745.74], [-3355.82, 4742.69]], s: 1.77, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // The shed north of the Juonli drag lifts' valley station (OpenStreetMap's w1531317212, in no list of the round (under
    // 50 m²), its streamed volume would stand as a blank box: batch 0 of 11/1734/960, 17 m²) under a saddle roof. No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): grey boards over a
    // rendered foot and a door are guessed.
    id: 'w1531317212', name: 'the shed north of the Juonli lifts\' station',
    exclude: [{ x: -2144.2, z: 5400.2, r: 3 }],
    floor: 378.58, storey: 2.88, base: 377.53, colour: C.stoneGrey, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: 381.46,
    parts: [
      { ring: [[-2142.9, 5402.78], [-2141.48, 5400.38], [-2142.46, 5397.52], [-2145.64, 5398.29], [-2146.9, 5400.41]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2142.14, 385.62, 5396.93, -2142.32, 385.76, 5397.93, -2141.98, 385.76, 5397.37],
        [-2141.98, 385.76, 5397.37, -2142.32, 385.76, 5397.93, -2140.93, 384.51, 5400.44],
        [-2142.32, 385.76, 5397.93, -2144.6, 385.76, 5401.78, -2140.93, 384.51, 5400.44],
        [-2140.93, 384.51, 5400.44, -2144.6, 385.76, 5401.78, -2142.73, 384.51, 5403.47],
        [-2142.73, 384.51, 5403.47, -2144.6, 385.76, 5401.78, -2144.86, 385.76, 5402.21],
        [-2144.86, 385.76, 5402.21, -2144.6, 385.76, 5401.78, -2147.58, 384.51, 5400.59],
        [-2147.58, 384.51, 5400.59, -2144.6, 385.76, 5401.78, -2145.96, 384.51, 5397.86],
        [-2144.6, 385.76, 5401.78, -2142.32, 385.76, 5397.93, -2145.96, 384.51, 5397.86],
        [-2142.32, 385.76, 5397.93, -2142.14, 385.62, 5396.93, -2145.96, 384.51, 5397.86]
      ]
    }],
    outline: [[-2142.9, 5402.78], [-2141.48, 5400.38], [-2142.46, 5397.52], [-2145.64, 5398.29], [-2146.9, 5400.41]],
    doors: [
      { on: [[-2141.48, 5400.38], [-2142.46, 5397.52]], s: 1.51, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // The shed east of the Juonli drag lifts' valley station (OpenStreetMap's w116881192, in no list of the round (under
    // 50 m²), its streamed volume would stand as a blank box: batch 0 of 11/1735/960, 17 m²) under a saddle roof. No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): white render and a grey
    // door are guessed.
    id: 'w116881192', name: 'the shed east of the Juonli lifts\' station',
    exclude: [{ x: -2117.2, z: 5384.8, r: 3 }],
    floor: 381.85, storey: 2.65, base: 380.8, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: 384.5,
    parts: [
      { ring: [[-2114.78, 5383.16], [-2118.04, 5381.96], [-2119.69, 5386.44], [-2116.43, 5387.64]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2119.82, 388.56, 5383.91, -2118.89, 388.56, 5384.26, -2118.63, 387.05, 5380.67],
        [-2118.63, 387.05, 5380.67, -2118.89, 388.56, 5384.26, -2113.5, 387.05, 5382.57],
        [-2118.89, 388.56, 5384.26, -2115.63, 388.56, 5385.46, -2113.5, 387.05, 5382.57],
        [-2113.5, 387.05, 5382.57, -2115.63, 388.56, 5385.46, -2114.69, 388.56, 5385.81],
        [-2114.69, 388.56, 5385.81, -2115.63, 388.56, 5385.46, -2115.84, 387.05, 5388.93],
        [-2115.84, 387.05, 5388.93, -2115.63, 388.56, 5385.46, -2120.97, 387.05, 5387.03],
        [-2115.63, 388.56, 5385.46, -2118.89, 388.56, 5384.26, -2120.97, 387.05, 5387.03],
        [-2118.89, 388.56, 5384.26, -2119.82, 388.56, 5383.91, -2120.97, 387.05, 5387.03]
      ]
    }],
    outline: [[-2114.78, 5383.16], [-2118.04, 5381.96], [-2119.69, 5386.44], [-2116.43, 5387.64]],
    doors: [
      { on: [[-2118.04, 5381.96], [-2119.69, 5386.44]], s: 2.39, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // The shed south-east of the Juonlimeder drag lift's valley station (OpenStreetMap's w1531317213, in no list of the
    // round (under 50 m²), its streamed volume would stand as a blank box: batch 0 of 11/1736/960, 18 m²) under a roof of
    // one gentle pitch. No photograph shows it (Mapillary has no views here; no web search for an unnamed building): white
    // render and a grey door are guessed.
    id: 'w1531317213', name: 'the shed by the Juonlimeder lift\'s station',
    exclude: [{ x: -1929.1, z: 5307.7, r: 3 }],
    floor: 419.87, storey: 2.65, base: 418.82, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: 422.52,
    parts: [
      { ring: [[-1926.07, 5307.91], [-1928.47, 5310.72], [-1932.24, 5307.5], [-1929.84, 5304.69]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1928.47, 425.8, 5310.72, -1926.07, 425.37, 5307.91, -1928.85, 425.8, 5310.39],
        [-1926.07, 425.37, 5307.91, -1929.84, 425.37, 5304.69, -1928.85, 425.8, 5310.39],
        [-1928.85, 425.8, 5310.39, -1929.84, 425.37, 5304.69, -1931.86, 425.8, 5307.82],
        [-1931.86, 425.8, 5307.82, -1929.84, 425.37, 5304.69, -1932.24, 425.8, 5307.5]
      ]
    }],
    outline: [[-1926.07, 5307.91], [-1928.47, 5310.72], [-1932.24, 5307.5], [-1929.84, 5304.69]],
    doors: [
      { on: [[-1926.07, 5307.91], [-1929.84, 5304.69]], s: 2.48, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  }
];
lowerHouses('chummastrasse', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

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
  gasthaus_muehle: [-3335, -53, 4765, -3357, -47, 4752],
  chummastrasse_4: [-3290, -57, 4768, -3310, -52, 4745],
  zuen: [-3148, 33.5, 5358, -3168, 31, 5336],
  hoefjistrasse: [-2888, -22.5, 4630, -2858, -18, 4614]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
