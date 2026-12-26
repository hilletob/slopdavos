// The huts, farms and barns above Glaris along the Leidbachalpstrasse, the Rinerhornstrasse and the Rieberalpstrasse
// (js/leidbachalpstrasse.js), grouped by hamlet: the farmhouses and barns of Kännelen and the Chännjeweg on the slope above
// Glaris; the farms, Maiensässe and alp buildings along the Rinerhornstrasse in the forest's clearings; the alp huts, stables
// and barns of the Leidbachalp and of the Rieberalp; the Bergrestaurant Jatzmeder, a house and the piste machines' hall by the
// Rinerhorn's top station: the round's buildings (gi-a … gi-zo) by hand in one module, but the top station of the Rinerhorn
// gondola and the valley station of the Nüllisch drag lifts (left to the streamed tiles), with the stables and sheds in no list
// that stood as blank boxes beside them and a slab at the ground taken out. Each its surveyed volumes, its roofs and its look.
// Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
// Photographs: Mapillary has no street view of any of these buildings. Web searches (one per named place): for the
// Bergrestaurant Jatzmeder its own photographs (fairly sure: the long low timber building with its sun terrace on the
// Jatzmeder by the gondola's top station), taken for its look; for the Alphütte Riederalp at Rinerhornstrasse 10 huts of
// the Riederalp in the Valais and one dark log hut with a balcony beside a lattice pylon that cannot be matched to it for
// sure, taken for its look only; for Kännelen, the Alphütte of the Leidbachalp and of the Rieberalp other huts, inns and
// houses round Davos. The rest is built in the style of its hamlet: Walser farmhouses (a whitewashed ground floor under dark
// logs), alp huts of weathered grey or dark logs on rubble feet, barns and stables of dark or grey boards on rubble feet;
// each one's note says what is guessed.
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
  concrete: [0.3, 0.29, 0.27],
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
    // A farmhouse on the Chännjeweg (no address in the register; OpenStreetMap's w1531319150) under a saddle roof (ridge
    // 82.4; batch 2 of 11/1728/954, 103 m²), its north wall against the barn w331003014 that another quarter builds. No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): a whitewashed ground floor
    // under dark logs, green shutters and a carved balcony are guessed after the farms of Kännelen and the Chännjeweg on
    // the slope above Glaris (about 1630–1700 m).
    id: 'w1531319150', name: 'the farmhouse south of the barn at the Chännjeweg',
    exclude: [{ x: -3136.4, z: 6059.3, r: 3 }],
    floor: 70.34, storey: 3.01, base: 69.29, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 76.36, colour: C.logs },
    parts: [
      { ring: [[-3131.67, 6062.91], [-3131.41, 6061.02], [-3132.29, 6060.9], [-3130.61, 6053.42], [-3140.28, 6051.25], [-3142.5, 6061.98]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3142.04, 79.75, 6059.02, -3142.58, 79.58, 6058.95, -3142.07, 79.75, 6059.16],
        [-3142.58, 79.58, 6058.95, -3143.02, 79.58, 6062.08, -3142.07, 79.75, 6059.16],
        [-3132.28, 80.78, 6060.9, -3131.79, 80.64, 6060.97, -3132.17, 80.77, 6060.41],
        [-3132.17, 80.77, 6060.41, -3131.79, 80.64, 6060.97, -3130.84, 80.39, 6060.6],
        [-3131.79, 80.64, 6060.97, -3131.9, 80.65, 6061.45, -3130.84, 80.39, 6060.6],
        [-3132.23, 80.49, 6067.93, -3131.88, 80.39, 6067.98, -3132.01, 80.53, 6065.37],
        [-3131.88, 80.39, 6067.98, -3130.84, 80.39, 6060.6, -3132.01, 80.53, 6065.37],
        [-3130.84, 80.39, 6060.6, -3131.9, 80.65, 6061.45, -3132.01, 80.53, 6065.37],
        [-3131.9, 80.65, 6061.45, -3135.8, 81.79, 6060.57, -3132.02, 80.53, 6065.37],
        [-3132.02, 80.53, 6065.37, -3135.8, 81.79, 6060.57, -3135.01, 81.31, 6067.03],
        [-3135.8, 81.79, 6060.57, -3136.68, 81.79, 6066.8, -3135.01, 81.31, 6067.03],
        [-3134.42, 81.12, 6067.62, -3135.01, 81.31, 6067.04, -3136.75, 81.79, 6067.29],
        [-3135.01, 81.31, 6067.04, -3136.68, 81.79, 6066.8, -3136.75, 81.79, 6067.29],
        [-3138.58, 81.2, 6067.04, -3136.75, 81.79, 6067.29, -3138.19, 81.31, 6066.76],
        [-3136.75, 81.79, 6067.29, -3136.68, 81.79, 6066.8, -3138.19, 81.31, 6066.76],
        [-3138.19, 81.31, 6066.76, -3136.68, 81.79, 6066.8, -3138.41, 81.23, 6066.56],
        [-3136.68, 81.79, 6066.8, -3135.8, 81.79, 6060.57, -3138.41, 81.23, 6066.56],
        [-3138.41, 81.23, 6066.56, -3135.8, 81.79, 6060.57, -3142.57, 79.74, 6062.51],
        [-3135.8, 81.79, 6060.57, -3142.07, 79.75, 6059.16, -3142.57, 79.74, 6062.51],
        [-3142.07, 79.75, 6059.16, -3143.02, 79.58, 6062.08, -3142.57, 79.74, 6062.51],
        [-3130.01, 80.89, 6053.04, -3133.88, 82.37, 6052.69, -3131.79, 80.89, 6060.97],
        [-3131.9, 80.89, 6061.45, -3131.79, 80.89, 6060.97, -3135.66, 82.37, 6060.6],
        [-3131.79, 80.89, 6060.97, -3133.88, 82.37, 6052.69, -3135.66, 82.37, 6060.6],
        [-3135.66, 82.37, 6060.6, -3133.88, 82.37, 6052.69, -3139.02, 81.04, 6059.84],
        [-3142.54, 79.64, 6059.05, -3142.07, 79.83, 6059.16, -3140.66, 79.64, 6050.65],
        [-3140.66, 79.64, 6050.65, -3142.07, 79.83, 6059.16, -3137.14, 81.04, 6051.44],
        [-3142.07, 79.83, 6059.16, -3139.02, 81.04, 6059.84, -3137.14, 81.04, 6051.44],
        [-3139.02, 81.04, 6059.84, -3133.88, 82.37, 6052.69, -3137.14, 81.04, 6051.44],
        [-3137.14, 81.04, 6051.44, -3133.88, 82.37, 6052.69, -3133.77, 82.37, 6052.2],
        [-3133.88, 82.37, 6052.69, -3130.01, 80.89, 6053.04, -3133.77, 82.37, 6052.2],
        [-3132.01, 80.53, 6065.37, -3131.9, 80.65, 6061.45, -3132.02, 80.53, 6065.37]
      ]
    }],
    steps: [
      [-3136.68, 81.79, 6066.8, -3138.41, 81.23, 6066.56, -3135.01, 81.31, 6067.03],
      [-3132.02, 80.53, 6065.37, -3131.99, 80.45, 6065.17, -3131.41, 80.53, 6061.02],
      [-3131.99, 80.45, 6065.17, -3131.67, 79.52, 6062.92, -3131.41, 80.53, 6061.02],
      [-3131.79, 80.64, 6060.97, -3131.79, 80.89, 6060.97, -3131.9, 80.65, 6061.44],
      [-3131.79, 80.89, 6060.97, -3131.9, 80.89, 6061.44, -3131.9, 80.65, 6061.44],
      [-3131.9, 80.65, 6061.44, -3131.9, 80.89, 6061.44, -3135.8, 81.79, 6060.57],
      [-3131.9, 80.89, 6061.44, -3135.66, 82.37, 6060.6, -3135.8, 81.79, 6060.57],
      [-3135.66, 82.37, 6060.6, -3139.02, 81.04, 6059.84, -3135.8, 81.79, 6060.57],
      [-3135.8, 81.79, 6060.57, -3139.02, 81.04, 6059.84, -3142.07, 79.75, 6059.16],
      [-3139.02, 81.04, 6059.84, -3142.07, 79.83, 6059.16, -3142.07, 79.75, 6059.16],
      [-3142.07, 79.83, 6059.16, -3140.28, 79.83, 6051.25, -3142.07, 79.75, 6059.16],
      [-3142.57, 79.74, 6062.51, -3142.15, 79.74, 6059.51, -3142.5, 79.52, 6061.98]
    ],
    outline: [[-3131.67, 6062.91], [-3131.41, 6061.02], [-3132.29, 6060.9], [-3130.61, 6053.42], [-3140.28, 6051.25], [-3142.5, 6061.98]],
    balconies: [
      { on: [[-3140.28, 6051.25], [-3142.5, 6061.98]], s0: 0.5, s1: 10.25, floors: [73.35, 76.36], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3132.29, 6060.9], [-3130.61, 6053.42]], s: 3.83, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3134.12, 6057.86, 83.27]]
  },
  {
    // A chalet at Chännjeweg 2 (one storey in the register; three over the ground under the eaves) under a saddle roof
    // (ridge 81.0; batch 5 of 11/1728/953, 43 m²). No photograph shows it (Mapillary has no views here; no web search for
    // an unnamed building): white render under a storey of dark logs, brown shutters and a timber balcony are guessed
    // after the farms of Kännelen and the Chännjeweg on the slope above Glaris (about 1630–1700 m).
    id: 'w1117491313', name: 'the chalet at Chännjeweg 2',
    exclude: [{ x: -3136.7, z: 6089, r: 3 }],
    floor: 69.33, storey: 3.19, base: 68.28, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 75.71, colour: C.logs },
    parts: [
      { ring: [[-3133.58, 6085.54], [-3139.57, 6085.3], [-3139.86, 6092.53], [-3133.87, 6092.77]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3137.05, 80.95, 6093.4, -3137.02, 80.95, 6092.65, -3140.64, 78.8, 6093.25],
        [-3140.64, 78.8, 6093.25, -3137.02, 80.95, 6092.65, -3140.29, 78.8, 6084.52],
        [-3137.02, 80.95, 6092.65, -3136.72, 80.95, 6085.42, -3140.29, 78.8, 6084.52],
        [-3140.29, 78.8, 6084.52, -3136.72, 80.95, 6085.42, -3136.69, 80.95, 6084.67],
        [-3136.69, 80.95, 6084.67, -3136.72, 80.95, 6085.42, -3132.8, 78.85, 6084.83],
        [-3136.72, 80.95, 6085.42, -3137.02, 80.95, 6092.65, -3132.8, 78.85, 6084.83],
        [-3132.8, 78.85, 6084.83, -3137.02, 80.95, 6092.65, -3133.15, 78.85, 6093.55],
        [-3137.02, 80.95, 6092.65, -3137.05, 80.95, 6093.4, -3133.15, 78.85, 6093.55]
      ]
    }],
    outline: [[-3133.58, 6085.54], [-3139.57, 6085.3], [-3139.86, 6092.53], [-3133.87, 6092.77]],
    balconies: [
      { on: [[-3139.57, 6085.3], [-3139.86, 6092.53]], s0: 0.5, s1: 6.5, floors: [72.52, 75.71], depth: 1.3, rail: 'timber' },
      { on: [[-3139.86, 6092.53], [-3133.87, 6092.77]], s0: 0.5, s1: 5.25, floors: [72.52, 75.71], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3139.57, 6085.3], [-3139.86, 6092.53]], s: 3.62, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3136.02, 6090.38, 81.85]]
  },
  {
    // A barn of 1900 at Leidbachalpstrasse 2.1 under a saddle roof (ridge 97.1; batch 2 of 11/1728/949, 64 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot and a hay door are guessed after the farms of Kännelen and the Chännjeweg on the slope above Glaris (about
    // 1630–1700 m).
    id: 'w1117489810', name: 'the barn at Leidbachalpstrasse 2.1',
    exclude: [{ x: -3121.6, z: 6556.2, r: 3 }],
    floor: 87.01, storey: 3.3, base: 85.96, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 90.31, colour: C.barn },
    winUpTo: 90.31,
    parts: [
      { ring: [[-3116.92, 6552.86], [-3123.35, 6550.74], [-3126.29, 6559.69], [-3119.86, 6561.81]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3117.46, 97.13, 6556.11, -3117.94, 97.13, 6555.96, -3119.54, 94.17, 6562.44],
        [-3119.54, 94.17, 6562.44, -3117.94, 97.13, 6555.96, -3126.92, 94.17, 6560.01],
        [-3117.94, 97.13, 6555.96, -3124.36, 97.13, 6553.84, -3126.92, 94.17, 6560.01],
        [-3126.92, 94.17, 6560.01, -3124.36, 97.13, 6553.84, -3124.84, 97.13, 6553.69],
        [-3124.84, 97.13, 6553.69, -3124.36, 97.13, 6553.84, -3123.66, 95.2, 6550.11],
        [-3123.66, 95.2, 6550.11, -3124.36, 97.13, 6553.84, -3116.29, 95.2, 6552.54],
        [-3124.36, 97.13, 6553.84, -3117.94, 97.13, 6555.96, -3116.29, 95.2, 6552.54],
        [-3117.94, 97.13, 6555.96, -3117.46, 97.13, 6556.11, -3116.29, 95.2, 6552.54]
      ]
    }],
    outline: [[-3116.92, 6552.86], [-3123.35, 6550.74], [-3126.29, 6559.69], [-3119.86, 6561.81]],
    doors: [
      { on: [[-3116.92, 6552.86], [-3123.35, 6550.74]], s: 3.39, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3119.86, 6561.81], [-3116.92, 6552.86]], s: 4.71, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 at Chännjeweg 3.1 under a saddle roof (ridge 93.0; batch 0 of 11/1729/954, 32 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a
    // hay door are guessed after the farms of Kännelen and the Chännjeweg on the slope above Glaris (about 1630–1700 m).
    id: 'w331003013', name: 'the barn at Chännjeweg 3.1',
    exclude: [{ x: -3105.3, z: 6067.5, r: 3 }],
    floor: 83.97, storey: 2.65, base: 82.92, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 86.62, colour: C.barn },
    winUpTo: 86.62,
    parts: [
      { ring: [[-3102.37, 6064.9], [-3107.74, 6064.45], [-3108.22, 6070.24], [-3102.77, 6070.69]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3101.84, 91.76, 6071.77, -3105.45, 92.95, 6070.47, -3105.53, 92.95, 6071.47],
        [-3105.53, 92.95, 6071.47, -3105.45, 92.95, 6070.47, -3109.3, 91.73, 6071.16],
        [-3109.3, 91.73, 6071.16, -3105.45, 92.95, 6070.47, -3108.66, 91.73, 6063.38],
        [-3105.45, 92.95, 6070.47, -3104.97, 92.95, 6064.68, -3108.66, 91.73, 6063.38],
        [-3108.66, 91.73, 6063.38, -3104.97, 92.95, 6064.68, -3104.89, 92.95, 6063.69],
        [-3104.89, 92.95, 6063.69, -3104.97, 92.95, 6064.68, -3101.3, 91.79, 6063.98],
        [-3104.97, 92.95, 6064.68, -3105.45, 92.95, 6070.47, -3101.3, 91.79, 6063.98],
        [-3105.45, 92.95, 6070.47, -3101.84, 91.76, 6071.77, -3101.3, 91.79, 6063.98]
      ]
    }],
    outline: [[-3102.37, 6064.9], [-3107.74, 6064.45], [-3108.22, 6070.24], [-3102.77, 6070.69]],
    doors: [
      { on: [[-3102.77, 6070.69], [-3102.37, 6064.9]], s: 2.9, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An old barn of 1800 at Chännjeweg 2.2 under a saddle roof (ridge 107.6; batch 1 of 11/1729/952, 61 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot and a hay door are guessed after the farms of Kännelen and the Chännjeweg on the slope above Glaris (about
    // 1630–1700 m).
    id: 'w117138640', name: 'the barn at Chännjeweg 2.2',
    exclude: [{ x: -3074.5, z: 6230.9, r: 3 }],
    floor: 96.18, storey: 3.08, base: 95.13, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 99.26, colour: C.barn },
    winUpTo: 99.26,
    parts: [
      { ring: [[-3078.71, 6234.59], [-3070.02, 6234.25], [-3070.29, 6227.22], [-3078.98, 6227.56]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3079.43, 105.42, 6235.37, -3078.85, 107.64, 6230.85, -3079.6, 107.64, 6230.88],
        [-3079.6, 107.64, 6230.88, -3078.85, 107.64, 6230.85, -3079.76, 105.87, 6226.83],
        [-3079.76, 105.87, 6226.83, -3078.85, 107.64, 6230.85, -3069.57, 105.87, 6226.44],
        [-3078.85, 107.64, 6230.85, -3070.16, 107.64, 6230.51, -3069.57, 105.87, 6226.44],
        [-3069.57, 105.87, 6226.44, -3070.16, 107.64, 6230.51, -3069.41, 107.64, 6230.49],
        [-3069.41, 107.64, 6230.49, -3070.16, 107.64, 6230.51, -3069.24, 105.43, 6234.97],
        [-3070.16, 107.64, 6230.51, -3078.85, 107.64, 6230.85, -3069.24, 105.43, 6234.97],
        [-3078.85, 107.64, 6230.85, -3079.43, 105.42, 6235.37, -3069.24, 105.43, 6234.97]
      ]
    }],
    outline: [[-3078.71, 6234.59], [-3070.02, 6234.25], [-3070.29, 6227.22], [-3078.98, 6227.56]],
    doors: [
      { on: [[-3078.98, 6227.56], [-3078.71, 6234.59]], s: 3.52, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3078.71, 6234.59], [-3070.02, 6234.25]], s: 4.35, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An old barn of 1800 at Chännjeweg 2.1 under a saddle roof (ridge 110.5; batch 2 of 11/1729/952, 88 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot and hay doors are guessed after the farms of Kännelen and the Chännjeweg on the slope above Glaris (about
    // 1630–1700 m).
    id: 'w117138567', name: 'the barn at Chännjeweg 2.1',
    exclude: [{ x: -3071.5, z: 6289.9, r: 3 }],
    floor: 97.81, storey: 3.2, base: 96.76, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 101.01, colour: C.barn },
    winUpTo: 101.01,
    parts: [
      { ring: [[-3075.84, 6294.94], [-3066.58, 6294.41], [-3067.14, 6284.87], [-3076.38, 6285.63]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3065.78, 110.52, 6290.99, -3066.78, 110.52, 6291.05, -3065.53, 108.64, 6295.35],
        [-3066.78, 110.52, 6291.05, -3076.03, 110.52, 6291.58, -3065.53, 108.64, 6295.35],
        [-3065.53, 108.64, 6295.35, -3076.03, 110.52, 6291.58, -3076.78, 108.64, 6296],
        [-3076.78, 108.64, 6296, -3076.03, 110.52, 6291.58, -3077.03, 110.52, 6291.64],
        [-3077.03, 110.52, 6291.64, -3076.03, 110.52, 6291.58, -3077.43, 107.43, 6284.71],
        [-3076.03, 110.52, 6291.58, -3066.78, 110.52, 6291.05, -3077.43, 107.43, 6284.71],
        [-3077.43, 107.43, 6284.71, -3066.78, 110.52, 6291.05, -3066.2, 107.31, 6283.79],
        [-3066.78, 110.52, 6291.05, -3065.78, 110.52, 6290.99, -3066.2, 107.31, 6283.79]
      ]
    }],
    outline: [[-3075.84, 6294.94], [-3066.58, 6294.41], [-3067.14, 6284.87], [-3076.38, 6285.63]],
    doors: [
      { on: [[-3075.84, 6294.94], [-3066.58, 6294.41]], s: 4.64, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3066.58, 6294.41], [-3067.14, 6284.87]], s: 4.78, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable of 1900 at Rinerhornstrasse 4.1 under two saddle roofs (ridges 108.4 and 107.5; batches 4 and 0 of
    // 11/1729/956, 267 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // dark boards over a rubble foot and hay doors are guessed after the farms and Maiensässe along the Rinerhornstrasse
    // in the clearings of the forest above Glaris (about 1650–1780 m).
    id: 'w331003030', name: 'the stable at Rinerhornstrasse 4.1',
    exclude: [{ x: -3070.6, z: 5780.3, r: 3 }, { x: -3068.8, z: 5773.9, r: 3 }],
    floor: 96.45, storey: 3.03, base: 95.4, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 99.48, colour: C.barn },
    winUpTo: 99.48,
    parts: [
      { ring: [[-3065.93, 5773.45], [-3066.14, 5779.61], [-3064.79, 5779.65], [-3065.07, 5787.65], [-3076.28, 5787.26], [-3075.78, 5773.11]], roof: 0 },
      { ring: [[-3075.53, 5773.12], [-3075.34, 5767.76], [-3062.47, 5768.2], [-3063.16, 5780.21], [-3064.81, 5780.15]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3064.83, 106.61, 5787.91, -3069.44, 108.38, 5787.5, -3069.45, 108.38, 5787.75],
        [-3069.45, 108.38, 5787.75, -3069.44, 108.38, 5787.5, -3076.53, 105.8, 5787.5],
        [-3075.52, 105.98, 5772.87, -3076.02, 105.8, 5772.85, -3075.53, 105.98, 5773.12],
        [-3076.02, 105.8, 5772.85, -3076.53, 105.8, 5787.5, -3075.53, 105.98, 5773.12],
        [-3076.53, 105.8, 5787.5, -3069.44, 108.38, 5787.5, -3075.53, 105.98, 5773.12],
        [-3075.53, 105.98, 5773.12, -3069.44, 108.38, 5787.5, -3069.81, 108.07, 5773.32],
        [-3069.44, 108.38, 5787.5, -3068.94, 108.38, 5773.35, -3069.81, 108.07, 5773.32],
        [-3069.81, 108.07, 5773.32, -3068.94, 108.38, 5773.35, -3069.8, 108.07, 5773.07],
        [-3069.8, 108.07, 5773.07, -3068.94, 108.38, 5773.35, -3068.93, 108.38, 5773.1],
        [-3068.93, 108.38, 5773.1, -3068.94, 108.38, 5773.35, -3065.67, 107.13, 5773.21],
        [-3065.67, 107.13, 5773.21, -3068.94, 108.38, 5773.35, -3065.89, 107.13, 5779.37],
        [-3068.94, 108.38, 5773.35, -3069.44, 108.38, 5787.5, -3065.89, 107.13, 5779.37],
        [-3069.44, 108.38, 5787.5, -3064.83, 106.61, 5787.91, -3065.89, 107.13, 5779.37],
        [-3065.89, 107.13, 5779.37, -3064.83, 106.61, 5787.91, -3064.53, 106.61, 5779.41]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3069.8, 107.47, 5773.07, -3069.62, 107.47, 5767.95, -3075.52, 105.39, 5772.87],
        [-3076.02, 105.2, 5772.85, -3075.52, 105.39, 5772.87, -3075.83, 105.21, 5767.24],
        [-3075.52, 105.39, 5772.87, -3069.62, 107.47, 5767.95, -3075.83, 105.21, 5767.24],
        [-3075.83, 105.21, 5767.24, -3069.62, 107.47, 5767.95, -3069.61, 107.47, 5767.45],
        [-3069.61, 107.47, 5767.45, -3069.62, 107.47, 5767.95, -3061.94, 104.69, 5767.72],
        [-3064.82, 105.57, 5780.65, -3062.68, 104.79, 5780.73, -3064.81, 105.57, 5780.15],
        [-3064.81, 105.57, 5780.15, -3062.68, 104.79, 5780.73, -3064.79, 105.57, 5779.65],
        [-3066.14, 106.06, 5779.61, -3064.79, 105.57, 5779.65, -3066.13, 106.06, 5779.44],
        [-3066.13, 106.06, 5779.44, -3064.79, 105.57, 5779.65, -3065.93, 106.06, 5773.45],
        [-3064.79, 105.57, 5779.65, -3062.68, 104.79, 5780.73, -3065.93, 106.06, 5773.45],
        [-3062.68, 104.79, 5780.73, -3061.94, 104.69, 5767.72, -3065.93, 106.06, 5773.45],
        [-3061.94, 104.69, 5767.72, -3069.62, 107.47, 5767.95, -3065.93, 106.06, 5773.45],
        [-3069.62, 107.47, 5767.95, -3069.8, 107.47, 5773.07, -3065.93, 106.06, 5773.45],
        [-3065.93, 106.06, 5773.45, -3069.8, 107.47, 5773.07, -3069.81, 107.47, 5773.32],
        [-3069.8, 107.47, 5773.07, -3075.52, 105.39, 5772.87, -3069.81, 107.47, 5773.32],
        [-3069.81, 107.47, 5773.32, -3075.52, 105.39, 5772.87, -3075.53, 105.39, 5773.12]
      ]
    }],
    outline: [[-3075.78, 5773.11], [-3076.28, 5787.26], [-3065.07, 5787.65], [-3064.81, 5780.15], [-3063.16, 5780.21], [-3062.47, 5768.2], [-3075.34, 5767.76], [-3075.53, 5773.12]],
    doors: [
      { on: [[-3075.34, 5767.76], [-3075.53, 5773.12]], s: 2.68, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3075.78, 5773.11], [-3076.28, 5787.26]], s: 7.08, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The farmhouse at Rinerhornstrasse 4 (Wohnhaus in the register, 1900, two storeys) under a saddle roof (ridge 110.2;
    // batches 5, 1 and 3 of 11/1729/956, 149 m²). No photograph shows it (Mapillary has no views here; no web search for
    // an unnamed building): a whitewashed ground floor under dark logs, green shutters and a carved balcony are guessed
    // after the farms and Maiensässe along the Rinerhornstrasse in the clearings of the forest above Glaris (about
    // 1650–1780 m).
    id: 'w331003029', name: 'the farmhouse at Rinerhornstrasse 4',
    exclude: [{ x: -3065.9, z: 5794.7, r: 3 }, { x: -3060.7, z: 5790, r: 3 }, { x: -3059, z: 5796.7, r: 3 }],
    floor: 98.96, storey: 2.65, base: 97.91, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 104.26, colour: C.logs },
    parts: [
      { ring: [[-3064.21, 5800.54], [-3064.44, 5799.01], [-3069.57, 5799.78], [-3071.57, 5790.11], [-3062.25, 5788.7], [-3060.2, 5799.94]], roof: 0 },
      { ring: [[-3063.2, 5788.85], [-3063.32, 5788.11], [-3058.87, 5787.44], [-3058.18, 5792.07]], roof: 1 },
      { ring: [[-3061.54, 5792.57], [-3057.71, 5792], [-3056.35, 5801.04], [-3059.34, 5801.49], [-3059.54, 5800.09], [-3061.58, 5800.4]], roof: 2 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3060.68, 110.24, 5793.14, -3061.42, 110.24, 5793.25, -3059.32, 106.92, 5800.56],
        [-3064.84, 106.92, 5801.39, -3059.32, 106.92, 5800.56, -3065.07, 107.6, 5799.87],
        [-3059.32, 106.92, 5800.56, -3061.42, 110.24, 5793.25, -3065.07, 107.6, 5799.87],
        [-3061.42, 110.24, 5793.25, -3070.64, 110.24, 5794.64, -3065.07, 107.6, 5799.87],
        [-3065.07, 107.6, 5799.87, -3070.64, 110.24, 5794.64, -3070.17, 107.6, 5800.63],
        [-3070.17, 107.6, 5800.63, -3070.64, 110.24, 5794.64, -3071.38, 110.24, 5794.75],
        [-3071.38, 110.24, 5794.75, -3070.64, 110.24, 5794.64, -3072.47, 107.51, 5789.49],
        [-3072.47, 107.51, 5789.49, -3070.64, 110.24, 5794.64, -3061.64, 107.51, 5787.86],
        [-3070.64, 110.24, 5794.64, -3061.42, 110.24, 5793.25, -3061.64, 107.51, 5787.86],
        [-3061.42, 110.24, 5793.25, -3060.68, 110.24, 5793.14, -3061.64, 107.51, 5787.86]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3061.54, 107.79, 5792.57, -3058.17, 106.45, 5792.07, -3062.25, 107.83, 5788.7],
        [-3058.17, 106.45, 5792.07, -3058.87, 106.45, 5787.44, -3062.25, 107.83, 5788.7],
        [-3058.87, 106.45, 5787.44, -3063.32, 108.22, 5788.11, -3062.25, 107.83, 5788.7],
        [-3062.25, 107.83, 5788.7, -3063.32, 108.22, 5788.11, -3063.2, 108.22, 5788.85]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3057.29, 108.54, 5791.43, -3057.31, 110.09, 5794.65, -3056.82, 110.09, 5794.57],
        [-3056.82, 110.09, 5794.57, -3057.31, 110.09, 5794.65, -3055.78, 107.28, 5801.46],
        [-3059.77, 107.28, 5802.06, -3055.78, 107.28, 5801.46, -3059.96, 107.85, 5800.66],
        [-3062.11, 108.16, 5800.22, -3062, 107.85, 5800.96, -3061.62, 108.16, 5800.15],
        [-3062, 107.85, 5800.96, -3059.96, 107.85, 5800.66, -3061.62, 108.16, 5800.15],
        [-3061.62, 108.16, 5800.15, -3059.96, 107.85, 5800.66, -3060.2, 108.16, 5799.94],
        [-3059.96, 107.85, 5800.66, -3055.78, 107.28, 5801.46, -3060.2, 108.16, 5799.94],
        [-3055.78, 107.28, 5801.46, -3057.31, 110.09, 5794.65, -3060.2, 108.16, 5799.94],
        [-3060.2, 108.16, 5799.94, -3057.31, 110.09, 5794.65, -3061.06, 110.09, 5795.21],
        [-3061.06, 110.09, 5795.21, -3057.31, 110.09, 5794.65, -3061.54, 108.78, 5792.57],
        [-3057.31, 110.09, 5794.65, -3057.29, 108.54, 5791.43, -3061.54, 108.78, 5792.57],
        [-3061.54, 108.78, 5792.57, -3057.29, 108.54, 5791.43, -3061.63, 108.54, 5792.08]
      ]
    }],
    outline: [[-3063.2, 5788.84], [-3071.57, 5790.11], [-3069.57, 5799.78], [-3064.44, 5799.01], [-3064.21, 5800.54], [-3061.58, 5800.15], [-3061.58, 5800.4], [-3059.54, 5800.09], [-3059.34, 5801.49], [-3056.35, 5801.04], [-3057.71, 5792], [-3058.18, 5792.07], [-3058.87, 5787.44], [-3063.32, 5788.11]],
    balconies: [
      { on: [[-3071.57, 5790.11], [-3069.57, 5799.78]], s0: 0.5, s1: 9.25, floors: [101.61, 104.26], depth: 1.1, rail: 'carved' },
      { on: [[-3071.57, 5790.11], [-3069.57, 5799.78]], s0: 3, s1: 6.5, floors: [106.91], depth: 1.1, rail: 'carved' },
      { on: [[-3063.2, 5788.85], [-3058.18, 5792.07]], s0: 1.75, s1: 3.75, floors: [101.61], depth: 1.1, rail: 'carved' },
      { on: [[-3063.2, 5788.85], [-3058.18, 5792.07]], s0: 1.75, s1: 5, floors: [104.26], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3071.57, 5790.11], [-3069.57, 5799.78]], s: 4.94, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3058.44, 5793.9, 110.99]]
  },
  {
    // An old barn of 1728 at Leidbachalpstrasse 3.1 under a saddle roof (ridge 138.9; batches 2, 0 and 1 of 11/1729/949,
    // 77 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards
    // over a rubble foot and a hay door are guessed after the farms of Kännelen and the Chännjeweg on the slope above
    // Glaris (about 1630–1700 m).
    id: 'w331002981', name: 'the barn at Leidbachalpstrasse 3.1',
    exclude: [{ x: -3013.8, z: 6519.6, r: 3 }, { x: -3016.6, z: 6512.9, r: 3 }],
    floor: 128.54, storey: 2.74, base: 127.49, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 131.28, colour: C.greyLogs },
    winUpTo: 131.28,
    parts: [
      { ring: [[-3007.65, 6520.19], [-3013.69, 6513.47], [-3020.03, 6519.17], [-3014, 6525.88]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3010.52, 138.91, 6517, -3016.86, 138.91, 6522.7, -3006.6, 137.24, 6520.25],
        [-3006.6, 137.24, 6520.25, -3016.86, 138.91, 6522.7, -3014.05, 137.24, 6526.94],
        [-3014.05, 137.24, 6526.94, -3016.86, 138.91, 6522.7, -3017.42, 138.91, 6523.2],
        [-3017.42, 138.91, 6523.2, -3016.86, 138.91, 6522.7, -3021.09, 136.85, 6519.11],
        [-3021.09, 136.85, 6519.11, -3016.86, 138.91, 6522.7, -3013.63, 136.85, 6512.41],
        [-3016.86, 138.91, 6522.7, -3010.52, 138.91, 6517, -3013.63, 136.85, 6512.41],
        [-3013.63, 136.85, 6512.41, -3010.52, 138.91, 6517, -3009.96, 138.91, 6516.5],
        [-3010.52, 138.91, 6517, -3006.6, 137.24, 6520.25, -3009.96, 138.91, 6516.5]
      ]
    }],
    outline: [[-3007.65, 6520.19], [-3013.69, 6513.47], [-3020.03, 6519.17], [-3014, 6525.88]],
    doors: [
      { on: [[-3020.03, 6519.17], [-3014, 6525.88]], s: 4.51, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3007.65, 6520.19], [-3013.69, 6513.47]], s: 4.52, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // Kännelen, the farmhouse at Chännjeweg 4 (two storeys in the register) under a saddle roof (ridge 132.2; batch 0 of
    // 11/1729/953, 55 m²). The web search for its name found nothing of it: a whitewashed ground floor under dark logs,
    // green shutters and a carved balcony are guessed after the farms of Kännelen and the Chännjeweg on the slope above
    // Glaris (about 1630–1700 m).
    id: 'w117138612', name: 'Kännelen at Chännjeweg 4',
    exclude: [{ x: -3008.2, z: 6101.1, r: 3 }],
    floor: 121.58, storey: 3.07, base: 120.53, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 127.72, colour: C.logs },
    parts: [
      { ring: [[-3003.19, 6099], [-3011.89, 6097.16], [-3013.17, 6103.23], [-3004.47, 6105.07]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3013.5, 132.21, 6099.95, -3012.52, 132.21, 6100.15, -3012.66, 130.81, 6095.98],
        [-3012.66, 130.81, 6095.98, -3012.52, 132.21, 6100.15, -3002, 130.81, 6098.23],
        [-3012.52, 132.21, 6100.15, -3003.82, 132.21, 6101.99, -3002, 130.81, 6098.23],
        [-3002, 130.81, 6098.23, -3003.82, 132.21, 6101.99, -3002.84, 132.21, 6102.2],
        [-3002.84, 132.21, 6102.2, -3003.82, 132.21, 6101.99, -3003.7, 130.81, 6106.26],
        [-3003.82, 132.21, 6101.99, -3012.52, 132.21, 6100.15, -3003.7, 130.81, 6106.26],
        [-3003.7, 130.81, 6106.26, -3012.52, 132.21, 6100.15, -3014.36, 130.81, 6104],
        [-3012.52, 132.21, 6100.15, -3013.5, 132.21, 6099.95, -3014.36, 130.81, 6104]
      ]
    }],
    outline: [[-3003.19, 6099], [-3011.89, 6097.16], [-3013.17, 6103.23], [-3004.47, 6105.07]],
    balconies: [
      { on: [[-3011.89, 6097.16], [-3013.17, 6103.23]], s0: 0.5, s1: 5.5, floors: [124.65, 127.72], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3011.89, 6097.16], [-3013.17, 6103.23]], s: 3.1, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3009.95, 6101.62, 133.11]]
  },
  {
    // A house at Rinerhornstrasse 6 (two storeys in the register) under a saddle roof (ridge 130.9; batch 1 of
    // 11/1729/955, 75 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a
    // whitewashed ground floor under dark logs, brown shutters and a carved balcony are guessed after the farms and
    // Maiensässe along the Rinerhornstrasse in the clearings of the forest above Glaris (about 1650–1780 m).
    id: 'w117138651', name: 'the house at Rinerhornstrasse 6',
    exclude: [{ x: -2999.9, z: 5931.2, r: 3 }],
    floor: 121.47, storey: 2.65, base: 120.42, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 126.77, colour: C.logs },
    parts: [
      { ring: [[-2993.37, 5934.52], [-2992.86, 5928.99], [-3006.4, 5928.02], [-3006.91, 5933.51]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3006.6, 130.92, 5930.1, -2993.07, 130.92, 5931.34, -2992.04, 129.59, 5928.3],
        [-2992.04, 129.59, 5928.3, -2993.07, 130.92, 5931.34, -2992.33, 130.92, 5931.41],
        [-2992.33, 130.92, 5931.41, -2993.07, 130.92, 5931.34, -2992.69, 129.57, 5935.32],
        [-2993.07, 130.92, 5931.34, -3006.6, 130.92, 5930.1, -2992.69, 129.57, 5935.32],
        [-2992.69, 129.57, 5935.32, -3006.6, 130.92, 5930.1, -3007.73, 129.48, 5934.2],
        [-3007.73, 129.48, 5934.2, -3006.6, 130.92, 5930.1, -3007.34, 130.92, 5930.03],
        [-3007.34, 130.92, 5930.03, -3006.6, 130.92, 5930.1, -3007.08, 129.72, 5927.22],
        [-3006.6, 130.92, 5930.1, -2992.04, 129.59, 5928.3, -3007.08, 129.72, 5927.22]
      ]
    }],
    outline: [[-2993.37, 5934.52], [-2992.86, 5928.99], [-3006.4, 5928.02], [-3006.91, 5933.51]],
    balconies: [
      { on: [[-3006.4, 5928.02], [-3006.91, 5933.51]], s0: 0.5, s1: 5, floors: [124.12, 126.77], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3006.91, 5933.51], [-2993.37, 5934.52]], s: 6.79, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2997.5, 5930.03, 131.82]]
  },
  {
    // An old barn of 1800 at Chännjeweg 4.1 under a saddle roof (ridge 146.4; batch 0 of 11/1729/952, 53 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot and a hay door are guessed after the farms of Kännelen and the Chännjeweg on the slope above Glaris (about
    // 1630–1700 m).
    id: 'w117138642', name: 'the barn at Chännjeweg 4.1',
    exclude: [{ x: -2984.7, z: 6205.1, r: 3 }],
    floor: 136.09, storey: 2.87, base: 135.04, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 138.96, colour: C.barn },
    winUpTo: 138.96,
    parts: [
      { ring: [[-2980.44, 6202.38], [-2988.48, 6201.46], [-2988.9, 6208.01], [-2980.91, 6208.84]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2980.64, 146.25, 6206.19, -2980.61, 146.42, 6205.75, -2987.42, 145.09, 6208.16],
        [-2980.61, 146.42, 6205.75, -2988.68, 146.42, 6204.56, -2987.42, 145.09, 6208.16],
        [-2987.42, 145.09, 6208.16, -2988.68, 146.42, 6204.56, -2989.96, 144.65, 6208.91],
        [-2989.96, 144.65, 6208.91, -2988.68, 146.42, 6204.56, -2989.67, 146.42, 6204.41],
        [-2989.67, 146.42, 6204.41, -2988.68, 146.42, 6204.56, -2989.42, 144.78, 6200.35],
        [-2989.42, 144.78, 6200.35, -2988.68, 146.42, 6204.56, -2979.39, 144.65, 6201.49],
        [-2988.68, 146.42, 6204.56, -2980.61, 146.42, 6205.75, -2979.39, 144.65, 6201.49],
        [-2979.39, 144.65, 6201.49, -2980.61, 146.42, 6205.75, -2979.61, 146.42, 6205.89],
        [-2980.61, 146.42, 6205.75, -2980.64, 146.25, 6206.19, -2979.61, 146.42, 6205.89],
        [-2979.61, 146.42, 6205.89, -2980.64, 146.25, 6206.19, -2980.02, 144.65, 6209.94],
        [-2980.64, 146.25, 6206.19, -2987.42, 145.09, 6208.16, -2980.02, 144.65, 6209.94],
        [-2987.42, 145.09, 6208.16, -2989.96, 144.65, 6208.91, -2980.02, 144.65, 6209.94]
      ]
    }],
    outline: [[-2980.44, 6202.38], [-2988.48, 6201.46], [-2988.9, 6208.01], [-2980.91, 6208.84]],
    doors: [
      { on: [[-2988.48, 6201.46], [-2988.9, 6208.01]], s: 3.28, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2980.44, 6202.38], [-2988.48, 6201.46]], s: 4.05, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 at Rinerhornstrasse 4.3 under a saddle roof (ridge 141.5; batch 2 of 11/1729/956, 54 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot and a hay door are guessed after the farms and Maiensässe along the Rinerhornstrasse in the clearings of the
    // forest above Glaris (about 1650–1780 m).
    id: 'w117138615', name: 'the barn at Rinerhornstrasse 4.3',
    exclude: [{ x: -2973.9, z: 5820.7, r: 3 }],
    floor: 131.66, storey: 2.8, base: 130.61, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 134.46, colour: C.barn },
    winUpTo: 134.46,
    parts: [
      { ring: [[-2969.41, 5817.68], [-2978.31, 5817.63], [-2978.35, 5823.74], [-2969.45, 5823.8]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2969.43, 141.54, 5820.75, -2978.33, 141.54, 5820.69, -2968.7, 140.14, 5824.55],
        [-2968.7, 140.14, 5824.55, -2978.33, 141.54, 5820.69, -2979.1, 140.14, 5824.48],
        [-2979.1, 140.14, 5824.48, -2978.33, 141.54, 5820.69, -2979.08, 141.54, 5820.68],
        [-2979.08, 141.54, 5820.68, -2978.33, 141.54, 5820.69, -2979.06, 140.18, 5816.87],
        [-2979.06, 140.18, 5816.87, -2978.33, 141.54, 5820.69, -2968.65, 140.18, 5816.94],
        [-2978.33, 141.54, 5820.69, -2969.43, 141.54, 5820.75, -2968.65, 140.18, 5816.94],
        [-2968.65, 140.18, 5816.94, -2969.43, 141.54, 5820.75, -2968.68, 141.54, 5820.75],
        [-2969.43, 141.54, 5820.75, -2968.7, 140.14, 5824.55, -2968.68, 141.54, 5820.75]
      ]
    }],
    outline: [[-2969.41, 5817.68], [-2978.31, 5817.63], [-2978.35, 5823.74], [-2969.45, 5823.8]],
    doors: [
      { on: [[-2978.31, 5817.63], [-2978.35, 5823.74]], s: 3.06, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2978.35, 5823.74], [-2969.45, 5823.8]], s: 4.45, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 at Rinerhornstrasse 4.4 under a saddle roof (ridge 168.2; batch 0 of 11/1730/956, 42 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): grey weathered boards over
    // a rubble foot and a hay door are guessed after the farms and Maiensässe along the Rinerhornstrasse in the clearings
    // of the forest above Glaris (about 1650–1780 m).
    id: 'w117138647', name: 'the barn at Rinerhornstrasse 4.4',
    exclude: [{ x: -2884.6, z: 5788.6, r: 3 }],
    floor: 157.6, storey: 2.96, base: 156.55, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 160.56, colour: C.greyLogs },
    winUpTo: 160.56,
    parts: [
      { ring: [[-2881.1, 5785.78], [-2887.56, 5785.12], [-2888.21, 5791.53], [-2881.75, 5792.19]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2881.38, 168.22, 5788.57, -2887.85, 168.22, 5787.91, -2880.86, 166.45, 5793.28],
        [-2880.86, 166.45, 5793.28, -2887.85, 168.22, 5787.91, -2889.31, 166.45, 5792.43],
        [-2889.31, 166.45, 5792.43, -2887.85, 168.22, 5787.91, -2888.84, 168.22, 5787.81],
        [-2888.84, 168.22, 5787.81, -2887.85, 168.22, 5787.91, -2888.46, 166.53, 5784.03],
        [-2888.46, 166.53, 5784.03, -2887.85, 168.22, 5787.91, -2880.01, 166.53, 5784.88],
        [-2887.85, 168.22, 5787.91, -2881.38, 168.22, 5788.57, -2880.01, 166.53, 5784.88],
        [-2880.01, 166.53, 5784.88, -2881.38, 168.22, 5788.57, -2880.39, 168.22, 5788.67],
        [-2881.38, 168.22, 5788.57, -2880.86, 166.45, 5793.28, -2880.39, 168.22, 5788.67]
      ]
    }],
    outline: [[-2881.1, 5785.78], [-2887.56, 5785.12], [-2888.21, 5791.53], [-2881.75, 5792.19]],
    doors: [
      { on: [[-2881.75, 5792.19], [-2881.1, 5785.78]], s: 3.22, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2881.1, 5785.78], [-2887.56, 5785.12]], s: 3.25, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 at Chännjeweg 4.2 under a saddle roof (ridge 196.2; batch 0 of 11/1730/952, 47 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): grey weathered boards over a rubble
    // foot and a hay door are guessed after the farms of Kännelen and the Chännjeweg on the slope above Glaris (about
    // 1630–1700 m).
    id: 'w117138606', name: 'the barn at Chännjeweg 4.2',
    exclude: [{ x: -2842, z: 6245.5, r: 3 }],
    floor: 187.95, storey: 2.86, base: 186.9, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 190.81, colour: C.greyLogs },
    winUpTo: 190.81,
    parts: [
      { ring: [[-2838.21, 6242.17], [-2843.31, 6240.56], [-2845.93, 6248.86], [-2840.83, 6250.47]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2846.55, 195.06, 6249.19, -2844.99, 196.17, 6245.9, -2845.47, 196.17, 6245.75],
        [-2845.47, 196.17, 6245.75, -2844.99, 196.17, 6245.9, -2843.64, 193.84, 6239.93],
        [-2843.64, 193.84, 6239.93, -2844.99, 196.17, 6245.9, -2837.59, 193.84, 6241.84],
        [-2844.99, 196.17, 6245.9, -2839.9, 196.17, 6247.5, -2837.59, 193.84, 6241.84],
        [-2837.59, 193.84, 6241.84, -2839.9, 196.17, 6247.5, -2839.42, 196.17, 6247.65],
        [-2839.42, 196.17, 6247.65, -2839.9, 196.17, 6247.5, -2840.51, 195.06, 6251.1],
        [-2839.9, 196.17, 6247.5, -2844.99, 196.17, 6245.9, -2840.51, 195.06, 6251.1],
        [-2844.99, 196.17, 6245.9, -2846.55, 195.06, 6249.19, -2840.51, 195.06, 6251.1]
      ]
    }],
    outline: [[-2838.21, 6242.17], [-2843.31, 6240.56], [-2845.93, 6248.86], [-2840.83, 6250.47]],
    doors: [
      { on: [[-2840.83, 6250.47], [-2838.21, 6242.17]], s: 4.35, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A Maiensäss hut of 1900 at Rinerhornstrasse 8 (one storey in the register over the slope's stone ground floor) under
    // a saddle roof (ridge 206.4; batch 2 of 11/1731/956, 92 m²) and its stable under a gentle roof on the west (batch 4,
    // 29 m², with the shed OpenStreetMap draws apart as w1531319159). No photograph shows it (Mapillary has no views here;
    // no web search for an unnamed building): a rubble foot under weathered grey logs, small windows and a door are
    // guessed after the farms and Maiensässe along the Rinerhornstrasse in the clearings of the forest above Glaris (about
    // 1650–1780 m).
    id: 'w117138645', name: 'the hut at Rinerhornstrasse 8',
    exclude: [{ x: -2731.5, z: 5763.5, r: 3 }, { x: -2732.5, z: 5757.7, r: 3 }, { x: -2750.8, z: 5770.6, r: 3 }],
    floor: 195.87, storey: 2.68, base: 194.82, colour: C.stone, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1531319159'],
    timber: { from: 198.55, colour: C.logs },
    parts: [
      { ring: [[-2727.68, 5762.03], [-2728.19, 5766], [-2735.38, 5765.07], [-2734.86, 5761.1]], roof: 0 },
      { ring: [[-2727.28, 5753.53], [-2736.6, 5752.32], [-2737.67, 5762.15], [-2728.29, 5763.14]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2728.19, 202.88, 5766, -2727.68, 203.69, 5762.03, -2735.38, 202.88, 5765.07],
        [-2735.38, 202.88, 5765.07, -2727.68, 203.69, 5762.03, -2734.86, 203.69, 5761.1]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-2727.4, 203.95, 5764.23, -2727.76, 206.42, 5758.14, -2738.78, 203.84, 5763.04],
        [-2727.76, 206.42, 5758.14, -2737.1, 206.42, 5756.93, -2738.78, 203.84, 5763.04],
        [-2738.78, 203.84, 5763.04, -2737.1, 206.42, 5756.93, -2738.09, 206.42, 5756.8],
        [-2738.09, 206.42, 5756.8, -2737.1, 206.42, 5756.93, -2737.48, 204.13, 5751.2],
        [-2737.48, 204.13, 5751.2, -2737.1, 206.42, 5756.93, -2726.18, 204.13, 5752.66],
        [-2737.1, 206.42, 5756.93, -2727.76, 206.42, 5758.14, -2726.18, 204.13, 5752.66],
        [-2726.18, 204.13, 5752.66, -2727.76, 206.42, 5758.14, -2726.77, 206.42, 5758.27],
        [-2727.76, 206.42, 5758.14, -2727.4, 203.95, 5764.23, -2726.77, 206.42, 5758.27]
      ]
    }],
    outline: [[-2727.28, 5753.53], [-2736.6, 5752.32], [-2737.67, 5762.15], [-2735.03, 5762.43], [-2735.38, 5765.07], [-2728.19, 5766], [-2727.68, 5762.03], [-2728.17, 5761.97]],
    doors: [
      { on: [[-2728.29, 5763.14], [-2727.28, 5753.53]], s: 4.83, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2734.24, 5758.21, 207.32]]
  },
  {
    // A hut of 1900 at Rinerhornstrasse 8a (one storey in the register) under a saddle roof (ridge 208.7; batch 3 of
    // 11/1731/956, 57 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a
    // rubble foot under weathered grey logs, small windows and a door are guessed after the farms and Maiensässe along the
    // Rinerhornstrasse in the clearings of the forest above Glaris (about 1650–1780 m).
    id: 'w117138614', name: 'the hut at Rinerhornstrasse 8a',
    exclude: [{ x: -2715.9, z: 5769.4, r: 3 }],
    floor: 198.36, storey: 2.85, base: 197.31, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 201.21, colour: C.greyLogs },
    parts: [
      { ring: [[-2720.01, 5772.87], [-2719.26, 5765.27], [-2711.86, 5765.94], [-2712.68, 5773.65]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2712.27, 208.67, 5769.83, -2719.63, 208.67, 5769.05, -2720.83, 207.01, 5773.54],
        [-2720.83, 207.01, 5773.54, -2719.63, 208.67, 5769.05, -2720.35, 208.67, 5768.97],
        [-2719.94, 207.01, 5764.46, -2720.35, 208.67, 5768.97, -2711.04, 207.01, 5765.27],
        [-2720.35, 208.67, 5768.97, -2719.63, 208.67, 5769.05, -2711.04, 207.01, 5765.27],
        [-2719.63, 208.67, 5769.05, -2712.27, 208.67, 5769.83, -2711.04, 207.01, 5765.27],
        [-2711.04, 207.01, 5765.27, -2712.27, 208.67, 5769.83, -2711.53, 208.67, 5769.91],
        [-2711.53, 208.67, 5769.91, -2712.27, 208.67, 5769.83, -2712.01, 207.01, 5774.47],
        [-2712.27, 208.67, 5769.83, -2720.83, 207.01, 5773.54, -2712.01, 207.01, 5774.47]
      ]
    }],
    outline: [[-2720.01, 5772.87], [-2719.26, 5765.27], [-2711.86, 5765.94], [-2712.68, 5773.65]],
    doors: [
      { on: [[-2712.68, 5773.65], [-2711.86, 5765.94]], s: 3.88, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2717.36, 5770.19, 209.57]]
  },
  {
    // An alp hut of 1900 at Leidbachalpstrasse 17 (one storey in the register) under a saddle roof (ridge 245.8; batch 2
    // of 11/1731/948, 95 m²) and its low stable on the west (batches 0 and 1, 28 m², its roof a metre over the slope's
    // high side, its eaves at the ground on its low side: sunk into the slope, its batches taken out and not built). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): a rubble foot under
    // weathered grey logs, small windows and a door are guessed after the huts and barns of the Leidbachalp (about
    // 1790–1830 m).
    id: 'w331002985', name: 'the alp hut at Leidbachalpstrasse 17',
    exclude: [{ x: -2711.7, z: 6684.9, r: 3 }, { x: -2716.7, z: 6682, r: 3 }],
    floor: 235.01, storey: 2.97, base: 233.96, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 237.98, colour: C.greyLogs },
    parts: [
      { ring: [[-2719.16, 6682.8], [-2717.92, 6689.51], [-2704.3, 6686.99], [-2705.54, 6680.28]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2704.2, 245.85, 6683.38, -2704.94, 245.85, 6683.52, -2703.42, 244.31, 6687.59],
        [-2703.42, 244.31, 6687.59, -2704.94, 245.85, 6683.52, -2718.52, 244.31, 6690.38],
        [-2704.94, 245.85, 6683.52, -2718.56, 245.85, 6686.04, -2718.52, 244.31, 6690.38],
        [-2718.52, 244.31, 6690.38, -2718.56, 245.85, 6686.04, -2719.3, 245.85, 6686.18],
        [-2719.3, 245.85, 6686.18, -2718.56, 245.85, 6686.04, -2720.04, 243.92, 6682.2],
        [-2720.04, 243.92, 6682.2, -2718.56, 245.85, 6686.04, -2704.94, 243.92, 6679.41],
        [-2718.56, 245.85, 6686.04, -2704.94, 245.85, 6683.52, -2704.94, 243.92, 6679.41],
        [-2704.94, 245.85, 6683.52, -2704.2, 245.85, 6683.38, -2704.94, 243.92, 6679.41]
      ]
    }],
    outline: [[-2719.16, 6682.8], [-2717.92, 6689.51], [-2704.3, 6686.99], [-2705.54, 6680.28]],
    doors: [
      { on: [[-2717.92, 6689.51], [-2704.3, 6686.99]], s: 6.93, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2709.65, 6683.48, 246.75]]
  },
  {
    // The southern of the two huts of the Alphütte at Leidbachalpstrasse 15 (one storey in the register) under a saddle
    // roof (ridge 245.4; batch 6 of 11/1731/947, 34 m²). No photograph shows it for sure (Mapillary has no views here; the
    // web search for its name found other houses): a rubble foot under weathered grey logs, small windows and a door are
    // guessed after the huts and barns of the Leidbachalp (about 1790–1830 m).
    id: 'w1531319149', name: 'the Alphütte at Leidbachalpstrasse 15 (south)',
    exclude: [{ x: -2708.3, z: 6722.8, r: 3 }],
    floor: 234.46, storey: 3.02, base: 233.41, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 237.48, colour: C.greyLogs },
    parts: [
      { ring: [[-2704.78, 6720.59], [-2709.98, 6719.19], [-2711.77, 6725.18], [-2706.4, 6726.62]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2704.61, 245.38, 6723.79, -2705.57, 245.38, 6723.53, -2705.66, 243.88, 6727.71],
        [-2705.66, 243.88, 6727.71, -2705.57, 245.38, 6723.53, -2708.76, 243.88, 6726.88],
        [-2705.57, 245.38, 6723.53, -2710.85, 245.38, 6722.12, -2708.76, 243.88, 6726.88],
        [-2708.8, 243.83, 6727.01, -2708.76, 243.88, 6726.88, -2713.02, 243.83, 6725.88],
        [-2708.76, 243.88, 6726.88, -2710.85, 245.38, 6722.12, -2713.02, 243.83, 6725.88],
        [-2713.02, 243.83, 6725.88, -2710.85, 245.38, 6722.12, -2711.82, 245.38, 6721.86],
        [-2711.82, 245.38, 6721.86, -2710.85, 245.38, 6722.12, -2710.65, 243.4, 6717.97],
        [-2710.85, 245.38, 6722.12, -2705.57, 245.38, 6723.53, -2710.65, 243.4, 6717.97],
        [-2710.65, 243.4, 6717.97, -2705.57, 245.38, 6723.53, -2703.56, 243.4, 6719.88],
        [-2705.57, 245.38, 6723.53, -2704.61, 245.38, 6723.79, -2703.56, 243.4, 6719.88]
      ]
    }],
    outline: [[-2704.78, 6720.59], [-2709.98, 6719.19], [-2711.77, 6725.18], [-2706.4, 6726.62]],
    doors: [
      { on: [[-2709.98, 6719.19], [-2711.77, 6725.18]], s: 3.13, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2706.9, 6722.25, 246.28]]
  },
  {
    // The northern of the two huts of the Alphütte at Leidbachalpstrasse 15 (one storey in the register) under a saddle
    // roof (ridge 248.8; batch 5 of 11/1731/947, 47 m²). No photograph shows it for sure (Mapillary has no views here; the
    // web search for its name found other houses): a rubble foot under weathered grey logs, small windows and a door are
    // guessed after the huts and barns of the Leidbachalp (about 1790–1830 m).
    id: 'w331002986', name: 'the Alphütte at Leidbachalpstrasse 15 (north)',
    exclude: [{ x: -2704.8, z: 6730.5, r: 3 }],
    floor: 236.28, storey: 2.74, base: 235.23, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 239.02, colour: C.logs },
    parts: [
      { ring: [[-2699.66, 6729.32], [-2708.76, 6726.88], [-2710.05, 6731.66], [-2700.65, 6734.19]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2700.03, 247.27, 6735.13, -2700.27, 248.82, 6731.56, -2710.97, 247.27, 6732.19],
        [-2700.27, 248.82, 6731.56, -2709.36, 248.82, 6729.12, -2710.97, 247.27, 6732.19],
        [-2710.97, 247.27, 6732.19, -2709.36, 248.82, 6729.12, -2710.09, 248.82, 6728.92],
        [-2710.09, 248.82, 6728.92, -2709.36, 248.82, 6729.12, -2709.29, 247.27, 6725.96],
        [-2709.29, 247.27, 6725.96, -2709.36, 248.82, 6729.12, -2698.74, 247.27, 6728.79],
        [-2709.36, 248.82, 6729.12, -2700.27, 248.82, 6731.56, -2698.74, 247.27, 6728.79],
        [-2698.74, 247.27, 6728.79, -2700.27, 248.82, 6731.56, -2699.54, 248.82, 6731.76],
        [-2700.27, 248.82, 6731.56, -2700.03, 247.27, 6735.13, -2699.54, 248.82, 6731.76]
      ]
    }],
    outline: [[-2699.66, 6729.32], [-2708.76, 6726.88], [-2710.05, 6731.66], [-2700.65, 6734.19]],
    doors: [
      { on: [[-2708.76, 6726.88], [-2710.05, 6731.66]], s: 2.48, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2706.63, 6730.78, 249.72]]
  },
  {
    // An alp hut of 1900 at Leidbachalpstrasse 13 (one storey in the register) under a saddle roof (ridge 250.0; batch 1
    // of 11/1731/947, 72 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // a rubble foot under weathered grey logs, small windows and a door are guessed after the huts and barns of the
    // Leidbachalp (about 1790–1830 m).
    id: 'w331002992', name: 'the alp hut at Leidbachalpstrasse 13',
    exclude: [{ x: -2683.8, z: 6743.4, r: 3 }],
    floor: 239.27, storey: 2.65, base: 238.22, colour: C.stone, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 241.92, colour: C.logs },
    parts: [
      { ring: [[-2684.09, 6740.56], [-2685.09, 6738.21], [-2687.04, 6739.03], [-2686.03, 6741.39], [-2689.9, 6743.03], [-2687.52, 6748.87], [-2677.75, 6744.72], [-2680.22, 6738.92]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2688.06, 247.85, 6750.19, -2688.77, 250, 6745.81, -2689.69, 250, 6746.2],
        [-2689.69, 250, 6746.2, -2688.77, 250, 6745.81, -2691.2, 248.12, 6742.5],
        [-2691.2, 248.12, 6742.5, -2688.77, 250, 6745.81, -2687.35, 248.12, 6740.86],
        [-2688.77, 250, 6745.81, -2679.05, 250, 6741.67, -2687.35, 248.12, 6740.86],
        [-2684.56, 246.91, 6736.89, -2688.35, 246.91, 6738.5, -2683.56, 248.12, 6739.25],
        [-2688.35, 246.91, 6738.5, -2687.35, 248.12, 6740.86, -2683.56, 248.12, 6739.25],
        [-2687.35, 248.12, 6740.86, -2679.05, 250, 6741.67, -2683.56, 248.12, 6739.25],
        [-2683.56, 248.12, 6739.25, -2679.05, 250, 6741.67, -2679.69, 248.12, 6737.61],
        [-2679.69, 248.12, 6737.61, -2679.05, 250, 6741.67, -2678.13, 250, 6741.28],
        [-2678.13, 250, 6741.28, -2679.05, 250, 6741.67, -2676.44, 247.85, 6745.25],
        [-2679.05, 250, 6741.67, -2688.77, 250, 6745.81, -2676.44, 247.85, 6745.25],
        [-2688.77, 250, 6745.81, -2688.06, 247.85, 6750.19, -2676.44, 247.85, 6745.25]
      ]
    }],
    outline: [[-2684.09, 6740.56], [-2685.09, 6738.21], [-2687.04, 6739.03], [-2686.03, 6741.39], [-2689.9, 6743.03], [-2687.52, 6748.87], [-2677.75, 6744.72], [-2680.22, 6738.92]],
    doors: [
      { on: [[-2687.52, 6748.87], [-2677.75, 6744.72]], s: 5.31, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2685.29, 6745.31, 250.9]]
  },
  {
    // A stable of 1966 at Leidbachalpstrasse 19.1 under a saddle roof (ridge 240.1; batch 3 of 11/1731/947, 47 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): larch boards over a
    // concrete foot and a hay door are guessed after the huts and barns of the Leidbachalp (about 1790–1830 m).
    id: 'w331002994', name: 'the stable at Leidbachalpstrasse 19.1',
    exclude: [{ x: -2680.7, z: 6800.7, r: 3 }],
    floor: 228.91, storey: 3.05, base: 227.86, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 231.96, colour: C.larch },
    winUpTo: 231.96,
    parts: [
      { ring: [[-2681.87, 6805.46], [-2676.13, 6802.41], [-2679.55, 6795.99], [-2685.29, 6799.04]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2677.54, 240.06, 6798.71, -2677.98, 240.06, 6798.94, -2675.46, 238.51, 6802.62],
        [-2675.46, 238.51, 6802.62, -2677.98, 240.06, 6798.94, -2682.07, 238.51, 6806.14],
        [-2677.98, 240.06, 6798.94, -2683.71, 240.06, 6801.99, -2682.07, 238.51, 6806.14],
        [-2682.07, 238.51, 6806.14, -2683.71, 240.06, 6801.99, -2684.15, 240.06, 6802.23],
        [-2684.15, 240.06, 6802.23, -2683.71, 240.06, 6801.99, -2685.96, 238.17, 6798.83],
        [-2685.96, 238.17, 6798.83, -2683.71, 240.06, 6801.99, -2679.35, 238.17, 6795.31],
        [-2683.71, 240.06, 6801.99, -2677.98, 240.06, 6798.94, -2679.35, 238.17, 6795.31],
        [-2677.98, 240.06, 6798.94, -2677.54, 240.06, 6798.71, -2679.35, 238.17, 6795.31]
      ]
    }],
    outline: [[-2681.87, 6805.46], [-2676.13, 6802.41], [-2679.55, 6795.99], [-2685.29, 6799.04]],
    doors: [
      { on: [[-2685.29, 6799.04], [-2681.87, 6805.46]], s: 3.64, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2676.13, 6802.41], [-2679.55, 6795.99]], s: 3.64, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The Alphütte of 1935 at Leidbachalpstrasse 11 (one storey in the register) under a saddle roof (ridge 254.6; batch 2
    // of 11/1731/947, 87 m²) and its stable under a lower roof on the west (batch 4, 23 m²). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): a rubble foot under weathered grey logs, small
    // windows and a door are guessed after the huts and barns of the Leidbachalp (about 1790–1830 m).
    id: 'w331002991', name: 'the Alphütte at Leidbachalpstrasse 11',
    exclude: [{ x: -2680.9, z: 6762.3, r: 3 }, { x: -2675.5, z: 6760.6, r: 3 }],
    floor: 239.83, storey: 2.93, base: 238.78, colour: C.stone, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 242.76, colour: C.greyLogs },
    parts: [
      { ring: [[-2679.04, 6766.06], [-2682.11, 6766.24], [-2682.56, 6758.7], [-2679.64, 6758.53]], roof: 0 },
      { ring: [[-2679.02, 6766.32], [-2671.2, 6765.99], [-2671.83, 6755], [-2679.89, 6755.34]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2679.66, 248.77, 6758.28, -2682.82, 247.6, 6758.47, -2679.64, 248.77, 6758.53],
        [-2679.02, 248.83, 6766.31, -2679.02, 248.83, 6766.23, -2682.35, 247.6, 6766.5],
        [-2679.02, 248.83, 6766.23, -2679.04, 248.83, 6766.06, -2682.35, 247.6, 6766.5],
        [-2679.04, 248.83, 6766.06, -2679.64, 248.77, 6758.53, -2682.35, 247.6, 6766.5],
        [-2679.64, 248.77, 6758.53, -2682.82, 247.6, 6758.47, -2682.35, 247.6, 6766.5]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-2671.53, 254.63, 6760.28, -2679.47, 254.64, 6760.62, -2679.7, 251.63, 6767.1],
        [-2679.7, 251.63, 6767.1, -2679.47, 254.64, 6760.62, -2680.22, 254.64, 6760.65],
        [-2680.22, 254.64, 6760.65, -2679.47, 254.64, 6760.62, -2680.7, 251.54, 6754.62],
        [-2680.7, 251.54, 6754.62, -2679.47, 254.64, 6760.62, -2671.12, 251.54, 6754.22],
        [-2679.47, 254.64, 6760.62, -2671.53, 254.63, 6760.28, -2671.12, 251.54, 6754.22],
        [-2671.12, 251.54, 6754.22, -2671.53, 254.63, 6760.28, -2670.78, 254.63, 6760.25],
        [-2670.78, 254.63, 6760.25, -2671.53, 254.63, 6760.28, -2670.41, 251.63, 6766.71],
        [-2671.53, 254.63, 6760.28, -2679.7, 251.63, 6767.1, -2670.41, 251.63, 6766.71]
      ]
    }],
    outline: [[-2679.02, 6766.32], [-2671.2, 6765.99], [-2671.83, 6755], [-2679.89, 6755.34], [-2679.64, 6758.53], [-2682.56, 6758.7], [-2682.11, 6766.24], [-2679.04, 6766.06]],
    doors: [
      { on: [[-2682.56, 6758.7], [-2682.11, 6766.24]], s: 3.78, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2676.88, 6761.41, 255.54]]
  },
  {
    // An alp hut of 1900 at Rieberalpstrasse 8 (one storey in the register) under a saddle roof (ridge 250.8; batch 4 of
    // 11/1731/952, 85 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a
    // rubble foot under weathered grey logs, small windows and a door are guessed after the huts and barns of the
    // Rieberalp (about 1800–1880 m).
    id: 'w117138598', name: 'the alp hut at Rieberalpstrasse 8',
    exclude: [{ x: -2659, z: 6218.1, r: 3 }],
    floor: 240.59, storey: 2.68, base: 239.54, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 243.27, colour: C.greyLogs },
    parts: [
      { ring: [[-2652.84, 6215.84], [-2661.67, 6212.23], [-2665.17, 6220.49], [-2656.31, 6224.06]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2654.59, 250.77, 6219.99, -2663.54, 250.77, 6216.65, -2655.92, 248.67, 6225.03],
        [-2655.92, 248.67, 6225.03, -2663.54, 250.77, 6216.65, -2666.16, 248.78, 6220.91],
        [-2666.16, 248.78, 6220.91, -2663.54, 250.77, 6216.65, -2664.25, 250.77, 6216.38],
        [-2664.25, 250.77, 6216.38, -2663.54, 250.77, 6216.65, -2662.08, 248.71, 6211.25],
        [-2663.54, 250.77, 6216.65, -2654.59, 250.77, 6219.99, -2662.08, 248.71, 6211.25],
        [-2662.08, 248.71, 6211.25, -2654.59, 250.77, 6219.99, -2651.86, 248.83, 6215.44],
        [-2651.86, 248.83, 6215.44, -2654.59, 250.77, 6219.99, -2653.89, 250.77, 6220.26],
        [-2654.59, 250.77, 6219.99, -2655.92, 248.67, 6225.03, -2653.89, 250.77, 6220.26],
        [-2653.89, 250.77, 6220.26, -2655.92, 248.67, 6225.03, -2655.91, 248.67, 6225.03]
      ]
    }],
    outline: [[-2652.84, 6215.84], [-2661.67, 6212.23], [-2665.17, 6220.49], [-2656.31, 6224.06]],
    doors: [
      { on: [[-2656.31, 6224.06], [-2652.84, 6215.84]], s: 4.46, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2660.94, 6218.58, 251.67]]
  },
  {
    // A barn of 1900 at Rinerhornstrasse 11.1 under a saddle roof (ridge 214.2; batch 0 of 11/1731/957, 41 m²) and its
    // lean-to on the west (batch 1, 21 m²). No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): grey weathered boards over a rubble foot and a hay door are guessed after the farms and
    // Maiensässe along the Rinerhornstrasse in the clearings of the forest above Glaris (about 1650–1780 m).
    id: 'w117138592', name: 'the barn at Rinerhornstrasse 11.1',
    exclude: [{ x: -2640.1, z: 5702.1, r: 3 }, { x: -2636.2, z: 5701, r: 3 }],
    floor: 206.37, storey: 3.05, base: 205.32, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 209.42, colour: C.greyLogs },
    winUpTo: 209.42,
    parts: [
      { ring: [[-2639.04, 5698.25], [-2639.97, 5698.59], [-2638.41, 5705.22], [-2637.39, 5704.9], [-2637.34, 5705.08], [-2641.25, 5706.05], [-2642.95, 5699.23]], roof: 0 },
      { ring: [[-2632.47, 5703.37], [-2638.41, 5705.22], [-2639.97, 5698.59], [-2634.49, 5696.89]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2639.03, 212.39, 5698.3, -2639.04, 212.39, 5698.25, -2639.97, 212.23, 5698.59],
        [-2637.39, 212.39, 5704.9, -2638.41, 212.22, 5705.22, -2637.34, 212.39, 5705.08],
        [-2637.34, 212.39, 5705.08, -2638.41, 212.22, 5705.22, -2641.25, 211.73, 5706.05],
        [-2638.41, 212.22, 5705.22, -2638.61, 212.22, 5704.36, -2641.25, 211.73, 5706.05],
        [-2638.61, 212.22, 5704.36, -2639.66, 212.23, 5699.91, -2641.25, 211.73, 5706.05],
        [-2641.25, 211.73, 5706.05, -2639.66, 212.23, 5699.91, -2642.95, 211.73, 5699.23],
        [-2639.66, 212.23, 5699.91, -2639.77, 212.23, 5699.46, -2642.95, 211.73, 5699.23],
        [-2639.77, 212.23, 5699.46, -2639.97, 212.23, 5698.59, -2642.95, 211.73, 5699.23],
        [-2639.97, 212.23, 5698.59, -2639.04, 212.39, 5698.25, -2642.95, 211.73, 5699.23]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-2632.63, 214.21, 5699.49, -2633.59, 214.21, 5699.78, -2631.22, 212.72, 5704.03],
        [-2633.59, 214.21, 5699.78, -2639.27, 214.21, 5701.55, -2631.22, 212.72, 5704.03],
        [-2631.22, 212.72, 5704.03, -2639.27, 214.21, 5701.55, -2639.14, 212.72, 5706.49],
        [-2639.14, 212.72, 5706.49, -2639.27, 214.21, 5701.55, -2640.23, 214.21, 5701.85],
        [-2640.23, 214.21, 5701.85, -2639.27, 214.21, 5701.55, -2641.16, 212.39, 5697.92],
        [-2639.27, 214.21, 5701.55, -2633.59, 214.21, 5699.78, -2641.16, 212.39, 5697.92],
        [-2641.16, 212.39, 5697.92, -2633.59, 214.21, 5699.78, -2633.83, 212.39, 5695.63],
        [-2633.59, 214.21, 5699.78, -2632.63, 214.21, 5699.49, -2633.83, 212.39, 5695.63]
      ]
    }],
    outline: [[-2634.49, 5696.89], [-2639.97, 5698.59], [-2639.04, 5698.25], [-2642.95, 5699.23], [-2641.25, 5706.05], [-2637.34, 5705.08], [-2637.39, 5704.9], [-2632.47, 5703.37]],
    doors: [
      { on: [[-2638.41, 5705.22], [-2632.47, 5703.37]], s: 3.11, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2642.95, 5699.23], [-2641.25, 5706.05]], s: 3.51, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An alp building of 1900 at Rinerhornstrasse 9 (Alpgebäude in the register, one storey) under a saddle roof (ridge
    // 217.7; batch 2 of 11/1731/957, 84 m²). No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): a rubble foot under weathered grey logs, small windows and a door are guessed after the farms and
    // Maiensässe along the Rinerhornstrasse in the clearings of the forest above Glaris (about 1650–1780 m).
    id: 'w117138671', name: 'the Alpgebäude at Rinerhornstrasse 9',
    exclude: [{ x: -2633, z: 5729.4, r: 3 }],
    floor: 207.14, storey: 2.82, base: 206.09, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 209.96, colour: C.logs },
    parts: [
      { ring: [[-2627.11, 5725.46], [-2629.94, 5725.33], [-2629.98, 5726.16], [-2638.71, 5725.75], [-2639.05, 5732.76], [-2627.48, 5733.31]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2626.32, 215.64, 5724.75, -2627.3, 217.71, 5729.44, -2626.55, 217.71, 5729.48],
        [-2626.55, 217.71, 5729.48, -2627.3, 217.71, 5729.44, -2626.77, 215.98, 5734.1],
        [-2626.77, 215.98, 5734.1, -2627.3, 217.71, 5729.44, -2639.83, 215.98, 5733.48],
        [-2627.3, 217.71, 5729.44, -2638.86, 217.71, 5728.89, -2639.83, 215.98, 5733.48],
        [-2639.83, 215.98, 5733.48, -2638.86, 217.71, 5728.89, -2639.61, 217.71, 5728.86],
        [-2639.61, 217.71, 5728.86, -2638.86, 217.71, 5728.89, -2639.43, 216.01, 5724.96],
        [-2639.43, 216.01, 5724.96, -2638.86, 217.71, 5728.89, -2630.7, 216.01, 5725.38],
        [-2638.86, 217.71, 5728.89, -2627.3, 217.71, 5729.44, -2630.7, 216.01, 5725.38],
        [-2627.3, 217.71, 5729.44, -2626.32, 215.64, 5724.75, -2630.7, 216.01, 5725.38],
        [-2630.7, 216.01, 5725.38, -2626.32, 215.64, 5724.75, -2630.66, 215.64, 5724.54]
      ]
    }],
    outline: [[-2627.11, 5725.46], [-2629.94, 5725.33], [-2629.98, 5726.16], [-2638.71, 5725.75], [-2639.05, 5732.76], [-2627.48, 5733.31]],
    doors: [
      { on: [[-2627.48, 5733.31], [-2627.11, 5725.46]], s: 3.93, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2631.08, 5728.36, 218.61]]
  },
  {
    // A barn of 1900 at Leidbachalpstrasse 17.1 under a saddle roof (ridge 276.3; batch 3 of 11/1731/948, 49 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): grey weathered boards over
    // a rubble foot and a hay door are guessed after the huts and barns of the Leidbachalp (about 1790–1830 m).
    id: 'w331002993', name: 'the barn at Leidbachalpstrasse 17.1',
    exclude: [{ x: -2629.2, z: 6698.3, r: 3 }],
    floor: 266.52, storey: 2.65, base: 265.47, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 269.17, colour: C.greyLogs },
    winUpTo: 269.17,
    parts: [
      { ring: [[-2624.74, 6700.47], [-2626.91, 6693.98], [-2633.65, 6696.23], [-2631.49, 6702.72]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2627.77, 276.33, 6702.01, -2627.93, 276.33, 6701.54, -2631.8, 274.44, 6703.35],
        [-2627.93, 276.33, 6701.54, -2630.1, 276.33, 6695.04, -2631.8, 274.44, 6703.35],
        [-2631.8, 274.44, 6703.35, -2630.1, 276.33, 6695.04, -2634.29, 274.44, 6695.92],
        [-2634.29, 274.44, 6695.92, -2630.1, 276.33, 6695.04, -2630.26, 276.33, 6694.57],
        [-2630.26, 276.33, 6694.57, -2630.1, 276.33, 6695.04, -2626.59, 274.44, 6693.35],
        [-2626.59, 274.44, 6693.35, -2630.1, 276.33, 6695.04, -2624.11, 274.44, 6700.78],
        [-2630.1, 276.33, 6695.04, -2627.93, 276.33, 6701.54, -2624.11, 274.44, 6700.78],
        [-2627.93, 276.33, 6701.54, -2627.77, 276.33, 6702.01, -2624.11, 274.44, 6700.78]
      ]
    }],
    outline: [[-2624.74, 6700.47], [-2626.91, 6693.98], [-2633.65, 6696.23], [-2631.49, 6702.72]],
    doors: [
      { on: [[-2633.65, 6696.23], [-2631.49, 6702.72]], s: 3.42, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2631.49, 6702.72], [-2624.74, 6700.47]], s: 3.56, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The Alphütte of 1924 at Rieberalpstrasse 6 (one storey in the register) under a saddle roof (ridge 263.0; batch 1 of
    // 11/1731/952, 113 m²) and its lean-to on the west (batch 0, 25 m²). No photograph shows it for sure (Mapillary has no
    // views here; the web search for its name found other houses): a rubble foot under weathered grey logs, small windows
    // and a door are guessed after the huts and barns of the Rieberalp (about 1800–1880 m).
    id: 'w117138570', name: 'the Alphütte at Rieberalpstrasse 6',
    exclude: [{ x: -2626.6, z: 6181.8, r: 3 }, { x: -2631.9, z: 6179.7, r: 3 }],
    floor: 249.83, storey: 2.69, base: 248.78, colour: C.stone, shutters: SHUTTERS.red, bay: 1, plinth: 0.35,
    timber: { from: 252.52, colour: C.logs },
    parts: [
      { ring: [[-2633.15, 6185.63], [-2623.92, 6188.95], [-2620.03, 6178.11], [-2629.26, 6174.79]], roof: 0 },
      { ring: [[-2633, 6185.23], [-2635.16, 6184.45], [-2631.42, 6174.06], [-2629.27, 6174.83]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2624.32, 262.97, 6175.5, -2624.65, 262.97, 6176.44, -2618.75, 260.54, 6177.5],
        [-2618.75, 260.54, 6177.5, -2624.65, 262.97, 6176.44, -2623.32, 260.54, 6190.23],
        [-2624.65, 262.97, 6176.44, -2628.55, 262.97, 6187.28, -2623.32, 260.54, 6190.23],
        [-2623.32, 260.54, 6190.23, -2628.55, 262.97, 6187.28, -2628.89, 262.97, 6188.22],
        [-2628.89, 262.97, 6188.22, -2628.55, 262.97, 6187.28, -2634.43, 260.54, 6186.23],
        [-2634.43, 260.54, 6186.23, -2628.55, 262.97, 6187.28, -2629.86, 260.54, 6173.51],
        [-2628.55, 262.97, 6187.28, -2624.65, 262.97, 6176.44, -2629.86, 260.54, 6173.51],
        [-2624.65, 262.97, 6176.44, -2624.32, 262.97, 6175.5, -2629.86, 260.54, 6173.51]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-2627.92, 258.47, 6175.27, -2627.68, 258.47, 6174.61, -2629.26, 257.99, 6174.79],
        [-2631.81, 258.47, 6186.11, -2633.15, 257.99, 6185.63, -2631.92, 258.47, 6186.42],
        [-2631.92, 258.47, 6186.42, -2633.15, 257.99, 6185.63, -2636.12, 256.96, 6184.91],
        [-2633.15, 257.99, 6185.63, -2633, 257.99, 6185.23, -2636.12, 256.96, 6184.91],
        [-2636.12, 256.96, 6184.91, -2633, 257.99, 6185.23, -2631.88, 256.96, 6173.1],
        [-2633, 257.99, 6185.23, -2629.27, 257.99, 6174.83, -2631.88, 256.96, 6173.1],
        [-2629.27, 257.99, 6174.83, -2629.26, 257.99, 6174.79, -2631.88, 256.96, 6173.1],
        [-2629.26, 257.99, 6174.79, -2627.68, 258.47, 6174.61, -2631.88, 256.96, 6173.1]
      ]
    }],
    outline: [[-2633.15, 6185.63], [-2623.92, 6188.95], [-2620.03, 6178.11], [-2629.26, 6174.79], [-2629.27, 6174.83], [-2631.42, 6174.06], [-2635.16, 6184.45], [-2633.01, 6185.23]],
    doors: [
      { on: [[-2623.92, 6188.95], [-2620.03, 6178.11]], s: 5.76, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2626.77, 6179.65, 263.87]]
  },
  {
    // An alp hut of 1900 at Rieberalpstrasse 5 (one storey in the register) under a saddle roof (ridge 269.9; batch 5 of
    // 11/1731/952, 73 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a
    // rubble foot under weathered grey logs, small windows and a door are guessed after the huts and barns of the
    // Rieberalp (about 1800–1880 m).
    id: 'w117138693', name: 'the alp hut at Rieberalpstrasse 5',
    exclude: [{ x: -2614.5, z: 6228.7, r: 3 }],
    floor: 261.33, storey: 3.17, base: 260.28, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 264.5, colour: C.greyLogs },
    parts: [
      { ring: [[-2610.8, 6230.78], [-2612.88, 6230.47], [-2611.63, 6222], [-2616.03, 6221.35], [-2618.04, 6235.09], [-2611.57, 6236.04]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2616.01, 269.88, 6236.4, -2615.86, 269.88, 6235.41, -2619.18, 268.48, 6235.94],
        [-2619.18, 268.48, 6235.94, -2615.86, 269.88, 6235.41, -2616.87, 268.48, 6220.22],
        [-2615.86, 269.88, 6235.41, -2613.84, 269.88, 6221.67, -2616.87, 268.48, 6220.22],
        [-2616.87, 268.48, 6220.22, -2613.84, 269.88, 6221.67, -2613.7, 269.88, 6220.68],
        [-2613.7, 269.88, 6220.68, -2613.84, 269.88, 6221.67, -2610.5, 268.5, 6221.15],
        [-2610.5, 268.5, 6221.15, -2613.84, 269.88, 6221.67, -2611.74, 268.5, 6229.63],
        [-2613.84, 269.88, 6221.67, -2615.86, 269.88, 6235.41, -2611.74, 268.5, 6229.63],
        [-2609.66, 267.6, 6229.93, -2611.74, 268.5, 6229.63, -2610.73, 267.6, 6237.18],
        [-2611.74, 268.5, 6229.63, -2615.86, 269.88, 6235.41, -2610.73, 267.6, 6237.18],
        [-2615.86, 269.88, 6235.41, -2616.01, 269.88, 6236.4, -2610.73, 267.6, 6237.18]
      ]
    }],
    outline: [[-2610.8, 6230.78], [-2612.88, 6230.47], [-2611.63, 6222], [-2616.03, 6221.35], [-2618.04, 6235.09], [-2611.57, 6236.04]],
    doors: [
      { on: [[-2616.03, 6221.35], [-2618.04, 6235.09]], s: 6.94, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2614.31, 6231.03, 270.78]]
  },
  {
    // A barn of 1900 at Rieberalpstrasse 7.1 under a saddle roof (ridge 273.7; batch 1 of 11/1732/952, 41 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): grey weathered boards over
    // a rubble foot and a hay door are guessed after the huts and barns of the Rieberalp (about 1800–1880 m).
    id: 'w117138634', name: 'the barn at Rieberalpstrasse 7.1',
    exclude: [{ x: -2602.5, z: 6249.9, r: 3 }],
    floor: 264.51, storey: 2.65, base: 263.46, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 267.16, colour: C.greyLogs },
    winUpTo: 267.16,
    parts: [
      { ring: [[-2597.32, 6248.86], [-2607.07, 6247.07], [-2607.81, 6251.11], [-2598.06, 6252.89]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2608.45, 273.67, 6249.03, -2607.46, 273.67, 6249.21, -2607.87, 272.23, 6245.91],
        [-2607.46, 273.67, 6249.21, -2597.71, 273.67, 6250.99, -2607.87, 272.23, 6245.91],
        [-2607.87, 272.23, 6245.91, -2597.71, 273.67, 6250.99, -2596.16, 272.23, 6248.05],
        [-2596.16, 272.23, 6248.05, -2597.71, 273.67, 6250.99, -2596.73, 273.67, 6251.17],
        [-2596.73, 273.67, 6251.17, -2597.71, 273.67, 6250.99, -2597.26, 272.3, 6254.05],
        [-2597.71, 273.67, 6250.99, -2607.46, 273.67, 6249.21, -2597.26, 272.3, 6254.05],
        [-2597.26, 272.3, 6254.05, -2607.46, 273.67, 6249.21, -2608.97, 272.3, 6251.91],
        [-2607.46, 273.67, 6249.21, -2608.45, 273.67, 6249.03, -2608.97, 272.3, 6251.91]
      ]
    }],
    outline: [[-2597.32, 6248.86], [-2607.07, 6247.07], [-2607.81, 6251.11], [-2598.06, 6252.89]],
    doors: [
      { on: [[-2607.07, 6247.07], [-2607.81, 6251.11]], s: 2.05, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2597.32, 6248.86], [-2607.07, 6247.07]], s: 4.96, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The Alphütte of 1928 at Leidbachalpstrasse 21 (one storey in the register over the slope's stone ground floor) under
    // a saddle roof (ridge 269.5; batch 1 of 11/1732/946, 75 m²) and its stable under a lower roof on the south (batch 0,
    // 68 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a rubble foot
    // under weathered grey logs, small windows and a door are guessed after the huts and barns of the Leidbachalp (about
    // 1790–1830 m).
    id: 'w331002995', name: 'the Alphütte at Leidbachalpstrasse 21',
    exclude: [{ x: -2570.4, z: 6910.7, r: 3 }, { x: -2575.6, z: 6908.7, r: 3 }],
    floor: 256.1, storey: 2.84, base: 255.05, colour: C.stone, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 258.94, colour: C.logs },
    parts: [
      { ring: [[-2565.24, 6914.01], [-2566.51, 6906.03], [-2575.66, 6907.48], [-2574.4, 6915.45]], roof: 0 },
      { ring: [[-2578.88, 6902.45], [-2573.4, 6901.59], [-2572.55, 6906.99], [-2572.82, 6915.2], [-2576.54, 6915.78], [-2577.96, 6908.23]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2575.09, 269.53, 6911.09, -2565.93, 269.53, 6909.64, -2566.09, 267.6, 6905.46],
        [-2566.09, 267.6, 6905.46, -2565.93, 269.53, 6909.64, -2565.44, 269.53, 6909.56],
        [-2565.44, 269.53, 6909.56, -2565.93, 269.53, 6909.64, -2564.67, 267.62, 6914.43],
        [-2564.67, 267.62, 6914.43, -2565.93, 269.53, 6909.64, -2574.82, 267.63, 6916.02],
        [-2565.93, 269.53, 6909.64, -2575.09, 269.53, 6911.09, -2574.82, 267.63, 6916.02],
        [-2574.82, 267.63, 6916.02, -2575.09, 269.53, 6911.09, -2575.58, 269.53, 6911.17],
        [-2575.58, 269.53, 6911.17, -2575.09, 269.53, 6911.09, -2576.23, 267.6, 6907.06],
        [-2575.09, 269.53, 6911.09, -2566.09, 267.6, 6905.46, -2576.23, 267.6, 6907.06]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-2575.52, 264.37, 6908.35, -2577.65, 263.53, 6908.68, -2574.4, 264.37, 6915.45],
        [-2572.33, 265.18, 6915.12, -2572.82, 264.99, 6915.2, -2572.25, 265.18, 6915.62],
        [-2572.82, 264.99, 6915.2, -2574.4, 264.37, 6915.45, -2572.25, 265.18, 6915.62],
        [-2572.25, 265.18, 6915.62, -2574.4, 264.37, 6915.45, -2576.95, 263.34, 6916.36],
        [-2574.4, 264.37, 6915.45, -2577.65, 263.53, 6908.68, -2576.95, 263.34, 6916.36],
        [-2577.65, 263.53, 6908.68, -2578.15, 263.34, 6908.76, -2576.95, 263.34, 6916.36],
        [-2579.45, 263.63, 6902.04, -2576.35, 265.05, 6902.06, -2576.43, 265.05, 6901.56],
        [-2576.43, 265.05, 6901.56, -2576.35, 265.05, 6902.06, -2572.98, 263.63, 6901.02],
        [-2572.06, 263.63, 6906.91, -2572.98, 263.63, 6901.02, -2572.55, 263.83, 6906.99],
        [-2572.98, 263.63, 6901.02, -2576.35, 265.05, 6902.06, -2572.55, 263.83, 6906.99],
        [-2572.55, 263.83, 6906.99, -2576.35, 265.05, 6902.06, -2575.51, 265.05, 6907.45],
        [-2575.51, 265.05, 6907.45, -2576.35, 265.05, 6902.06, -2575.66, 264.98, 6907.48],
        [-2576.35, 265.05, 6902.06, -2579.45, 263.63, 6902.04, -2575.66, 264.98, 6907.48],
        [-2575.52, 264.98, 6908.35, -2575.66, 264.98, 6907.48, -2577.65, 263.98, 6908.68],
        [-2575.66, 264.98, 6907.48, -2579.45, 263.63, 6902.04, -2577.65, 263.98, 6908.68],
        [-2577.65, 263.98, 6908.68, -2579.45, 263.63, 6902.04, -2578.39, 263.63, 6908.8]
      ]
    }],
    steps: [
      [-2575.52, 264.98, 6908.35, -2577.65, 263.98, 6908.68, -2575.52, 264.37, 6908.35],
      [-2575.52, 264.37, 6908.35, -2577.65, 263.98, 6908.68, -2577.65, 263.53, 6908.68],
      [-2577.65, 263.98, 6908.68, -2577.73, 263.98, 6908.19, -2577.65, 263.53, 6908.68]
    ],
    outline: [[-2565.24, 6914.01], [-2566.51, 6906.03], [-2572.55, 6906.99], [-2573.4, 6901.59], [-2578.88, 6902.45], [-2577.96, 6908.23], [-2576.54, 6915.78]],
    doors: [
      { on: [[-2577.96, 6908.23], [-2576.54, 6915.78]], s: 3.84, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2573.19, 6915.44, 266.08]]
  },
  {
    // The Alphütte Riederalp, a hut of 1920 at Rinerhornstrasse 10 (two storeys in the register) by the gondola's line
    // under a saddle roof (ridge 230.5; batch 0 of 11/1732/957, 101 m²). The web search for its name found huts of the
    // Riederalp in the Valais and a dark log hut with a balcony beside a lattice pylon that cannot be matched to it for
    // sure: dark logs over a whitewashed stone ground floor, brown shutters and a timber balcony to the valley are taken
    // from that one, not sure.
    id: 'w117138705', name: 'the Alphütte Riederalp at Rinerhornstrasse 10',
    exclude: [{ x: -2572.5, z: 5721.2, r: 3 }],
    floor: 220.38, storey: 3.3, base: 219.33, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 223.68, colour: C.logs },
    parts: [
      { ring: [[-2573.77, 5714.04], [-2567.47, 5717.05], [-2568.72, 5719.66], [-2566.28, 5720.83], [-2569.89, 5728.37], [-2578.65, 5724.17]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2574.59, 228.59, 5715.74, -2576.75, 230.47, 5720.22, -2568.29, 228.59, 5718.76],
        [-2568.29, 228.59, 5718.76, -2576.75, 230.47, 5720.22, -2567.99, 230.47, 5724.41],
        [-2567.99, 230.47, 5724.41, -2576.75, 230.47, 5720.22, -2569.42, 228.59, 5729.7],
        [-2569.42, 228.59, 5729.7, -2576.75, 230.47, 5720.22, -2579.98, 228.59, 5724.64],
        [-2579.98, 228.59, 5724.64, -2576.75, 230.47, 5720.22, -2577.66, 230.47, 5719.79],
        [-2575.51, 228.59, 5715.3, -2577.66, 230.47, 5719.79, -2575.49, 228.59, 5715.31],
        [-2577.66, 230.47, 5719.79, -2576.75, 230.47, 5720.22, -2575.49, 228.59, 5715.31],
        [-2576.75, 230.47, 5720.22, -2574.59, 228.59, 5715.74, -2575.49, 228.59, 5715.31],
        [-2575.49, 228.59, 5715.31, -2574.59, 228.59, 5715.74, -2574.23, 227.59, 5712.71],
        [-2574.59, 228.59, 5715.74, -2568.29, 228.59, 5718.76, -2574.23, 227.59, 5712.71],
        [-2574.23, 227.59, 5712.71, -2568.29, 228.59, 5718.76, -2566.14, 227.59, 5716.59],
        [-2566.14, 227.59, 5716.59, -2568.29, 228.59, 5718.76, -2567.39, 228.59, 5719.19],
        [-2568.29, 228.59, 5718.76, -2567.99, 230.47, 5724.41, -2567.39, 228.59, 5719.19],
        [-2567.39, 228.59, 5719.19, -2567.99, 230.47, 5724.41, -2564.95, 228.59, 5720.36],
        [-2564.95, 228.59, 5720.36, -2567.99, 230.47, 5724.41, -2567.09, 230.47, 5724.84],
        [-2567.99, 230.47, 5724.41, -2569.42, 228.59, 5729.7, -2567.09, 230.47, 5724.84]
      ]
    }],
    outline: [[-2573.77, 5714.04], [-2567.47, 5717.05], [-2568.72, 5719.66], [-2566.28, 5720.83], [-2569.89, 5728.37], [-2578.65, 5724.17]],
    balconies: [
      { on: [[-2573.77, 5714.04], [-2578.65, 5724.17]], s0: 0.5, s1: 10.5, floors: [223.68], depth: 1.2, rail: 'timber' },
      { on: [[-2573.77, 5714.04], [-2578.65, 5724.17]], s0: 4.25, s1: 9.75, floors: [226.98], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[-2573.77, 5714.04], [-2578.65, 5724.17]], s: 5.62, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2574.35, 5722.37, 231.37]]
  },
  {
    // A holiday house of 1945 at Rieberalpstrasse 3 (Ferienhaus in the register, one storey over the slope's ground floor)
    // under a saddle roof (ridge 266.9; batch 0 of 11/1732/954, 57 m²). No photograph shows it (Mapillary has no views
    // here; no web search for an unnamed building): white render under a storey of dark logs, green shutters and a timber
    // balcony are guessed after the huts and barns of the Rieberalp (about 1800–1880 m).
    id: 'w117138561', name: 'the Ferienhaus at Rieberalpstrasse 3',
    exclude: [{ x: -2550.5, z: 6030, r: 3 }],
    floor: 258.16, storey: 3.08, base: 257.11, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 261.24, colour: C.logs },
    parts: [
      { ring: [[-2545.81, 6027.45], [-2553.88, 6025.83], [-2555.24, 6032.57], [-2547.17, 6034.19]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2545.47, 266.85, 6030.82, -2546.45, 266.85, 6030.63, -2546.38, 264.08, 6035.37],
        [-2546.38, 264.08, 6035.37, -2546.45, 266.85, 6030.63, -2556.42, 264.08, 6033.35],
        [-2546.45, 266.85, 6030.63, -2554.52, 266.85, 6029, -2556.42, 264.08, 6033.35],
        [-2556.42, 264.08, 6033.35, -2554.52, 266.85, 6029, -2555.5, 266.85, 6028.8],
        [-2555.5, 266.85, 6028.8, -2554.52, 266.85, 6029, -2554.66, 264.08, 6024.65],
        [-2554.52, 266.85, 6029, -2546.45, 266.85, 6030.63, -2554.66, 264.08, 6024.65],
        [-2554.66, 264.08, 6024.65, -2546.45, 266.85, 6030.63, -2544.63, 264.08, 6026.67],
        [-2546.45, 266.85, 6030.63, -2545.47, 266.85, 6030.82, -2544.63, 264.08, 6026.67]
      ]
    }],
    outline: [[-2545.81, 6027.45], [-2553.88, 6025.83], [-2555.24, 6032.57], [-2547.17, 6034.19]],
    balconies: [
      { on: [[-2553.88, 6025.83], [-2555.24, 6032.57]], s0: 0.5, s1: 6.25, floors: [261.24], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-2553.88, 6025.83], [-2555.24, 6032.57]], s: 3.44, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2548.8, 6029.23, 267.75]]
  },
  {
    // An alp hut of 1900 at Rieberalpstrasse 12 (one storey in the register) under a saddle roof (ridge 325.9; batch 1 of
    // 11/1733/952, 101 m²), its higher end on the north (batch 2, 25 m²) and two stables under lower roofs (batch 3 of
    // 11/1733/952 and batch 0 of 11/1732/952, 23 m²). No photograph shows it (Mapillary has no views here; no web search
    // for an unnamed building): a rubble foot under weathered grey logs, small windows and a door are guessed after the
    // huts and barns of the Rieberalp (about 1800–1880 m).
    id: 'w117138789', name: 'the alp hut at Rieberalpstrasse 12',
    exclude: [{ x: -2439.3, z: 6232.7, r: 3 }, { x: -2433.8, z: 6232.8, r: 3 }, { x: -2431.9, z: 6243.3, r: 3 }, { x: -2435.4, z: 6238.4, r: 3 }],
    floor: 316.75, storey: 3.26, base: 315.7, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 320.01, colour: C.logs },
    parts: [
      { ring: [[-2441.4, 6234.93], [-2441.63, 6234.88], [-2440.86, 6230.73], [-2436.64, 6231.51]], roof: 0 },
      { ring: [[-2430.57, 6233.85], [-2430.54, 6233.6], [-2432.72, 6233.4], [-2432.62, 6231.75], [-2436.59, 6231.15], [-2437.09, 6234.47]], roof: 1 },
      { ring: [[-2429.42, 6240.92], [-2430.26, 6247.11], [-2434.58, 6246.31], [-2433.55, 6240.78]], roof: 2 },
      { ring: [[-2442.02, 6241.82], [-2441.32, 6234.08], [-2432.36, 6234.9], [-2432.25, 6233.69], [-2428.78, 6234.01], [-2429.6, 6242.96]], roof: 3 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2436.61, 321.33, 6231.26, -2441.06, 321.33, 6230.44, -2436.64, 321.45, 6231.51],
        [-2437.09, 322.78, 6234.47, -2436.64, 321.45, 6231.51, -2441.32, 322.95, 6234.08],
        [-2436.64, 321.45, 6231.51, -2441.06, 321.33, 6230.44, -2441.32, 322.95, 6234.08],
        [-2441.42, 323.44, 6235.18, -2441.4, 323.32, 6234.93, -2441.93, 323.44, 6235.08],
        [-2441.4, 323.32, 6234.93, -2441.32, 322.95, 6234.08, -2441.93, 323.44, 6235.08],
        [-2441.32, 322.95, 6234.08, -2441.06, 321.33, 6230.44, -2441.93, 323.44, 6235.08]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-2430.33, 323.27, 6233.87, -2430.25, 323.07, 6233.37, -2430.54, 323.28, 6233.85],
        [-2430.25, 323.07, 6233.37, -2432.46, 323.13, 6233.17, -2430.57, 323.28, 6233.85],
        [-2430.57, 323.28, 6233.85, -2432.46, 323.13, 6233.17, -2432.25, 323.32, 6233.69],
        [-2432.25, 323.32, 6233.69, -2432.46, 323.13, 6233.17, -2432.36, 323.8, 6234.9],
        [-2432.36, 323.8, 6234.9, -2432.46, 323.13, 6233.17, -2437.09, 323.91, 6234.47],
        [-2437.34, 323.92, 6234.45, -2437.33, 323.92, 6234.45, -2436.8, 322.48, 6230.86],
        [-2437.33, 323.92, 6234.45, -2437.09, 323.91, 6234.47, -2436.8, 322.48, 6230.86],
        [-2437.09, 323.91, 6234.47, -2432.46, 323.13, 6233.17, -2436.8, 322.48, 6230.86],
        [-2436.8, 322.48, 6230.86, -2432.46, 323.13, 6233.17, -2432.36, 322.48, 6231.53]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-2434.17, 325.83, 6241.4, -2432.63, 327.16, 6246.67, -2433.55, 326.1, 6240.78],
        [-2432.63, 327.16, 6246.67, -2431.28, 327.16, 6239.37, -2433.55, 326.1, 6240.78],
        [-2433.55, 326.1, 6240.78, -2431.28, 327.16, 6239.37, -2432.05, 326.75, 6239.3],
        [-2432.05, 326.75, 6239.3, -2431.28, 327.16, 6239.37, -2431.59, 326.95, 6238.85],
        [-2431.59, 326.95, 6238.85, -2431.28, 327.16, 6239.37, -2431.19, 327.16, 6238.88],
        [-2431.19, 327.16, 6238.88, -2431.28, 327.16, 6239.37, -2430.72, 326.95, 6238.92],
        [-2430.72, 326.95, 6238.92, -2431.28, 327.16, 6239.37, -2430.38, 326.75, 6239.46],
        [-2430.38, 326.75, 6239.46, -2431.28, 327.16, 6239.37, -2429.42, 326.2, 6240.92],
        [-2429.25, 326.27, 6239.06, -2429.42, 326.2, 6240.92, -2428.75, 326.05, 6239.1],
        [-2428.75, 326.05, 6239.1, -2429.42, 326.2, 6240.92, -2429.15, 325.86, 6243.5],
        [-2429.42, 326.2, 6240.92, -2431.28, 327.16, 6239.37, -2429.15, 325.86, 6243.5],
        [-2431.28, 327.16, 6239.37, -2432.63, 327.16, 6246.67, -2429.15, 325.86, 6243.5],
        [-2429.15, 325.86, 6243.5, -2432.63, 327.16, 6246.67, -2429.67, 325.83, 6246.67],
        [-2429.67, 325.83, 6246.67, -2432.63, 327.16, 6246.67, -2429.86, 325.83, 6247.69],
        [-2429.86, 325.83, 6247.69, -2432.63, 327.16, 6246.67, -2432.73, 327.16, 6247.16],
        [-2432.73, 327.16, 6247.16, -2432.63, 327.16, 6246.67, -2435.16, 325.83, 6246.71],
        [-2432.63, 327.16, 6246.67, -2434.17, 325.83, 6241.4, -2435.16, 325.83, 6246.71]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-2441.67, 325.86, 6237.92, -2431.59, 325.86, 6238.85, -2441.35, 324.31, 6234.47],
        [-2441.35, 324.31, 6234.47, -2431.59, 325.86, 6238.85, -2428.93, 324.31, 6235.6],
        [-2431.59, 325.86, 6238.85, -2430.72, 325.86, 6238.92, -2428.93, 324.31, 6235.6],
        [-2430.72, 325.86, 6238.92, -2429.25, 325.86, 6239.06, -2428.93, 324.31, 6235.6],
        [-2428.43, 324.31, 6235.65, -2428.93, 324.31, 6235.6, -2428.75, 325.86, 6239.1],
        [-2428.93, 324.31, 6235.6, -2429.25, 325.86, 6239.06, -2428.75, 325.86, 6239.1],
        [-2429.65, 324.09, 6243.45, -2429.15, 324.09, 6243.5, -2429.6, 324.29, 6242.96],
        [-2429.6, 324.29, 6242.96, -2429.15, 324.09, 6243.5, -2429.42, 325.11, 6240.92],
        [-2429.15, 324.09, 6243.5, -2428.75, 325.86, 6239.1, -2429.42, 325.11, 6240.92],
        [-2428.75, 325.86, 6239.1, -2429.25, 325.86, 6239.06, -2429.42, 325.11, 6240.92],
        [-2429.42, 325.11, 6240.92, -2429.25, 325.86, 6239.06, -2430.38, 325.66, 6239.46],
        [-2429.25, 325.86, 6239.06, -2430.72, 325.86, 6238.92, -2430.38, 325.66, 6239.46],
        [-2430.72, 325.86, 6238.92, -2431.59, 325.86, 6238.85, -2430.38, 325.66, 6239.46],
        [-2430.38, 325.66, 6239.46, -2431.59, 325.86, 6238.85, -2432.05, 325.66, 6239.3],
        [-2431.59, 325.86, 6238.85, -2441.67, 325.86, 6237.92, -2432.05, 325.66, 6239.3],
        [-2432.05, 325.66, 6239.3, -2441.67, 325.86, 6237.92, -2433.55, 325.01, 6240.78],
        [-2433.97, 324.09, 6243.06, -2433.88, 324.29, 6242.56, -2442.57, 324.09, 6242.27],
        [-2433.88, 324.29, 6242.56, -2433.55, 325.01, 6240.78, -2442.57, 324.09, 6242.27],
        [-2433.55, 325.01, 6240.78, -2441.67, 325.86, 6237.92, -2442.57, 324.09, 6242.27],
        [-2442.57, 324.09, 6242.27, -2441.67, 325.86, 6237.92, -2442.17, 325.86, 6237.88],
        [-2442.17, 325.86, 6237.88, -2441.67, 325.86, 6237.92, -2441.85, 324.31, 6234.42],
        [-2441.67, 325.86, 6237.92, -2441.35, 324.31, 6234.47, -2441.85, 324.31, 6234.42],
        [-2441.85, 324.31, 6234.42, -2441.35, 324.31, 6234.47, -2441.77, 323.94, 6233.54],
        [-2441.77, 323.94, 6233.54, -2441.35, 324.31, 6234.47, -2432.81, 323.94, 6234.36],
        [-2441.35, 324.31, 6234.47, -2428.93, 324.31, 6235.6, -2432.81, 323.94, 6234.36],
        [-2432.7, 323.43, 6233.15, -2432.81, 323.94, 6234.36, -2428.24, 323.43, 6233.56],
        [-2432.81, 323.94, 6234.36, -2428.93, 324.31, 6235.6, -2428.24, 323.43, 6233.56],
        [-2428.93, 324.31, 6235.6, -2428.43, 324.31, 6235.65, -2428.24, 323.43, 6233.56]
      ]
    }],
    steps: [
      [-2431.28, 327.16, 6239.37, -2430.37, 326.75, 6239.46, -2432.05, 326.75, 6239.3]
    ],
    outline: [[-2429.6, 6242.96], [-2428.78, 6234.01], [-2430.57, 6233.84], [-2430.54, 6233.6], [-2432.72, 6233.4], [-2432.62, 6231.75], [-2436.59, 6231.15], [-2436.64, 6231.51], [-2440.86, 6230.73], [-2441.63, 6234.88], [-2441.4, 6234.93], [-2442.02, 6241.82], [-2433.88, 6242.57], [-2434.58, 6246.31], [-2430.26, 6247.11], [-2429.7, 6242.95]],
    doors: [
      { on: [[-2433.55, 6240.78], [-2434.58, 6246.31]], s: 2.81, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2433.37, 6237.78, 326.76]]
  },
  {
    // A barn of 1900 at Rieberalpstrasse 13.1 under a saddle roof (ridge 322.3; batch 0 of 11/1733/952, 33 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): grey weathered boards over
    // a rubble foot and a hay door are guessed after the huts and barns of the Rieberalp (about 1800–1880 m).
    id: 'w117138571', name: 'the barn at Rieberalpstrasse 13.1',
    exclude: [{ x: -2430.8, z: 6167.1, r: 3 }],
    floor: 314.02, storey: 3.3, base: 312.97, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 317.32, colour: C.greyLogs },
    winUpTo: 317.32,
    parts: [
      { ring: [[-2427.22, 6164.96], [-2434.16, 6164.52], [-2434.47, 6169.28], [-2427.53, 6169.72]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2435.26, 321.23, 6169.98, -2434.3, 322.34, 6166.64, -2435.05, 322.34, 6166.59],
        [-2435.05, 322.34, 6166.59, -2434.3, 322.34, 6166.64, -2434.87, 321.01, 6163.72],
        [-2434.3, 322.34, 6166.64, -2427.36, 322.34, 6167.08, -2434.87, 321.01, 6163.72],
        [-2434.87, 321.01, 6163.72, -2427.36, 322.34, 6167.08, -2426.43, 321.01, 6164.26],
        [-2426.43, 321.01, 6164.26, -2427.36, 322.34, 6167.08, -2426.61, 322.34, 6167.13],
        [-2426.61, 322.34, 6167.13, -2427.36, 322.34, 6167.08, -2426.82, 321.23, 6170.52],
        [-2427.36, 322.34, 6167.08, -2434.3, 322.34, 6166.64, -2426.82, 321.23, 6170.52],
        [-2434.3, 322.34, 6166.64, -2435.26, 321.23, 6169.98, -2426.82, 321.23, 6170.52]
      ]
    }],
    outline: [[-2427.22, 6164.96], [-2434.16, 6164.52], [-2434.47, 6169.28], [-2427.53, 6169.72]],
    doors: [
      { on: [[-2427.53, 6169.72], [-2427.22, 6164.96]], s: 2.39, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2427.22, 6164.96], [-2434.16, 6164.52]], s: 3.48, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A hut of 1971 at Rinerhornstrasse 14 (one storey in the register) under a saddle roof (ridge 380.2; batch 0 of
    // 11/1734/955, 35 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // larch boards over a rendered foot, a door and small windows with brown shutters are guessed.
    id: 'w1531317211', name: 'the hut at Rinerhornstrasse 14',
    exclude: [{ x: -2188.8, z: 5903.2, r: 3 }],
    floor: 373.8, storey: 2.69, base: 372.75, colour: C.concrete, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 376.49, colour: C.larch },
    parts: [
      { ring: [[-2186.24, 5907.11], [-2187.43, 5898.71], [-2191.49, 5899.29], [-2190.29, 5907.68]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2192.62, 379.21, 5898.44, -2189.36, 380.24, 5898.99, -2189.5, 380.24, 5898],
        [-2189.5, 380.24, 5898, -2189.36, 380.24, 5898.99, -2186.58, 379.21, 5897.58],
        [-2186.58, 379.21, 5897.58, -2189.36, 380.24, 5898.99, -2185.1, 379.21, 5907.95],
        [-2189.36, 380.24, 5898.99, -2188.16, 380.24, 5907.38, -2185.1, 379.21, 5907.95],
        [-2185.1, 379.21, 5907.95, -2188.16, 380.24, 5907.38, -2188.02, 380.24, 5908.37],
        [-2188.02, 380.24, 5908.37, -2188.16, 380.24, 5907.38, -2191.14, 379.21, 5908.81],
        [-2188.16, 380.24, 5907.38, -2189.36, 380.24, 5898.99, -2191.14, 379.21, 5908.81],
        [-2189.36, 380.24, 5898.99, -2192.62, 379.21, 5898.44, -2191.14, 379.21, 5908.81]
      ]
    }],
    outline: [[-2186.24, 5907.11], [-2187.43, 5898.71], [-2191.49, 5899.29], [-2190.29, 5907.68]],
    doors: [
      { on: [[-2186.24, 5907.11], [-2187.43, 5898.71]], s: 4.24, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2189.87, 5901.76, 381.14]]
  },
  {
    // The Bergrestaurant Jatzmeder by the Rinerhorn's top station (no address in the register; OpenStreetMap's w116881147)
    // under its long roofs of a gentle pitch (ridges 504.8 and 503.3; batches 0 and 2 of 11/1736/957, 954 m²). Web
    // photographs of the restaurant (fairly sure: the long low building on the Jatzmeder, the station's ropes beside it, a
    // sun terrace along its valley side) show brown timber walls (a foot of brown render under larch boards here), a
    // shallow grey roof and a long terrace with a timber parapet: built after them, the terrace as a balcony on the valley
    // side at the storey of the uphill door.
    id: 'w116881147', name: 'the Bergrestaurant Jatzmeder',
    exclude: [{ x: -1881.6, z: 5686.5, r: 3 }, { x: -1870.2, z: 5707, r: 3 }],
    floor: 490.14, storey: 3.02, base: 489.09, colour: C.larch, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 493.16, colour: C.larch },
    parts: [
      { ring: [[-1883.1, 5693.88], [-1889.94, 5689.15], [-1882.14, 5677.88], [-1875.48, 5682.48]], roof: 0 },
      { ring: [[-1871.08, 5685.68], [-1869.35, 5682.66], [-1860.74, 5688.47], [-1862.65, 5691.24], [-1857.9, 5694.5], [-1860.92, 5730.88], [-1878.83, 5729.27], [-1876.29, 5698.59], [-1883.1, 5693.87], [-1875.45, 5682.44]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1875.48, 501.57, 5682.48, -1885.37, 503.26, 5682.54, -1878.63, 503.26, 5687.2],
        [-1878.63, 503.26, 5687.2, -1885.37, 503.26, 5682.54, -1883.1, 500.58, 5693.88],
        [-1880.23, 500.58, 5695.86, -1883.1, 500.58, 5693.88, -1880.8, 500.24, 5696.68],
        [-1880.8, 500.24, 5696.68, -1883.1, 500.58, 5693.88, -1891.33, 500.24, 5689.41],
        [-1883.1, 500.58, 5693.88, -1885.37, 503.26, 5682.54, -1891.33, 500.24, 5689.41],
        [-1891.33, 500.24, 5689.41, -1885.37, 503.26, 5682.54, -1886.19, 503.26, 5681.98],
        [-1886.19, 503.26, 5681.98, -1885.37, 503.26, 5682.54, -1882.4, 501.27, 5676.48],
        [-1885.37, 503.26, 5682.54, -1875.48, 501.57, 5682.48, -1882.4, 501.27, 5676.48],
        [-1882.4, 501.27, 5676.48, -1875.45, 501.56, 5682.44, -1871.87, 501.27, 5683.76],
        [-1872.47, 501.59, 5684.64, -1871.87, 501.27, 5683.76, -1873.28, 501.58, 5684.04],
        [-1873.28, 501.58, 5684.04, -1871.87, 501.27, 5683.76, -1874.18, 501.57, 5683.38],
        [-1871.87, 501.27, 5683.76, -1875.45, 501.56, 5682.44, -1874.18, 501.57, 5683.38],
        [-1875.48, 501.57, 5682.48, -1875.45, 501.56, 5682.44, -1882.4, 501.27, 5676.48]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-1879.9, 502.51, 5730.05, -1866.56, 504.84, 5733.11, -1872.89, 502.74, 5730.63],
        [-1872.89, 502.74, 5730.63, -1866.56, 504.84, 5733.11, -1866.55, 503.84, 5732.09],
        [-1866.55, 503.84, 5732.09, -1866.56, 504.84, 5733.11, -1863.42, 503.04, 5731.42],
        [-1863.42, 503.04, 5731.42, -1866.56, 504.84, 5733.11, -1859.99, 503.15, 5731.7],
        [-1870.42, 503.03, 5684.53, -1870.55, 503.1, 5684.76, -1862.86, 502.57, 5687.04],
        [-1862.86, 502.57, 5687.04, -1870.55, 503.1, 5684.76, -1862.09, 503.14, 5690.42],
        [-1862.09, 503.14, 5690.42, -1870.55, 503.1, 5684.76, -1874.58, 504.84, 5689.79],
        [-1878.55, 504.84, 5687.08, -1882.22, 503.02, 5692.55, -1876.45, 504.84, 5688.51],
        [-1882.22, 503.02, 5692.55, -1877.24, 502.77, 5697.93, -1876.45, 504.84, 5688.51],
        [-1876.45, 504.84, 5688.51, -1877.24, 502.77, 5697.93, -1874.58, 504.84, 5689.79],
        [-1877.24, 502.77, 5697.93, -1876.31, 502.71, 5698.86, -1874.58, 504.84, 5689.79],
        [-1874.58, 504.84, 5689.79, -1876.31, 502.71, 5698.86, -1864.98, 504.84, 5696.36],
        [-1857.9, 503.41, 5694.5, -1863.56, 504.84, 5697.33, -1864.44, 504.84, 5707.99],
        [-1876.31, 502.71, 5698.86, -1877.24, 502.77, 5697.93, -1877.33, 502.51, 5699.08],
        [-1877.33, 502.51, 5699.08, -1877.24, 502.77, 5697.93, -1884.48, 502.3, 5694.14],
        [-1877.24, 502.77, 5697.93, -1882.22, 503.02, 5692.55, -1884.48, 502.3, 5694.14],
        [-1884.48, 502.3, 5694.14, -1882.22, 503.02, 5692.55, -1879.38, 504.84, 5686.51],
        [-1882.22, 503.02, 5692.55, -1878.55, 504.84, 5687.08, -1879.38, 504.84, 5686.51],
        [-1879.38, 504.84, 5686.51, -1878.55, 504.84, 5687.08, -1875.7, 503.09, 5681.01],
        [-1878.55, 504.84, 5687.08, -1876.45, 504.84, 5688.51, -1875.7, 503.09, 5681.01],
        [-1875.7, 503.09, 5681.01, -1876.45, 504.84, 5688.51, -1871.39, 503.09, 5684.2],
        [-1876.45, 504.84, 5688.51, -1874.58, 504.84, 5689.79, -1871.39, 503.09, 5684.2],
        [-1874.58, 504.84, 5689.79, -1870.55, 503.1, 5684.76, -1871.39, 503.09, 5684.2],
        [-1870.55, 503.1, 5684.76, -1870.42, 503.03, 5684.53, -1871.39, 503.09, 5684.2],
        [-1871.39, 503.09, 5684.2, -1870.42, 503.03, 5684.53, -1869.68, 502.35, 5681.22],
        [-1870.42, 503.03, 5684.53, -1862.86, 502.57, 5687.04, -1869.68, 502.35, 5681.22],
        [-1869.68, 502.35, 5681.22, -1862.86, 502.57, 5687.04, -1859.34, 502.35, 5688.21],
        [-1862.86, 502.57, 5687.04, -1862.09, 503.14, 5690.42, -1859.34, 502.35, 5688.21],
        [-1859.34, 502.35, 5688.21, -1862.09, 503.14, 5690.42, -1861.26, 503.15, 5690.98],
        [-1862.09, 503.14, 5690.42, -1874.58, 504.84, 5689.79, -1861.26, 503.15, 5690.98],
        [-1874.58, 504.84, 5689.79, -1864.98, 504.84, 5696.36, -1861.26, 503.15, 5690.98],
        [-1864.98, 504.84, 5696.36, -1863.56, 504.84, 5697.33, -1861.26, 503.15, 5690.98],
        [-1863.56, 504.84, 5697.33, -1857.9, 503.41, 5694.5, -1861.26, 503.15, 5690.98],
        [-1861.26, 503.15, 5690.98, -1857.9, 503.41, 5694.5, -1856.86, 503.15, 5693.98],
        [-1857.9, 503.41, 5694.5, -1864.44, 504.84, 5707.99, -1856.86, 503.15, 5693.98],
        [-1856.86, 503.15, 5693.98, -1864.44, 504.84, 5707.99, -1859.99, 503.15, 5731.7],
        [-1864.44, 504.84, 5707.99, -1866.47, 504.84, 5732.07, -1859.99, 503.15, 5731.7],
        [-1859.99, 503.15, 5731.7, -1866.47, 504.84, 5732.07, -1866.56, 504.84, 5733.11],
        [-1863.56, 504.84, 5697.33, -1864.98, 504.84, 5696.36, -1864.44, 504.84, 5707.99],
        [-1864.44, 504.84, 5707.99, -1864.98, 504.84, 5696.36, -1876.38, 502.68, 5699.74],
        [-1864.98, 504.84, 5696.36, -1876.31, 502.71, 5698.86, -1876.38, 502.68, 5699.74],
        [-1876.38, 502.68, 5699.74, -1876.31, 502.71, 5698.86, -1877.33, 502.51, 5699.08],
        [-1866.56, 504.84, 5733.11, -1866.47, 504.84, 5732.07, -1879.9, 502.51, 5730.05],
        [-1866.47, 504.84, 5732.07, -1864.44, 504.84, 5707.99, -1879.9, 502.51, 5730.05],
        [-1864.44, 504.84, 5707.99, -1876.38, 502.68, 5699.74, -1879.9, 502.51, 5730.05],
        [-1876.38, 502.68, 5699.74, -1877.33, 502.51, 5699.08, -1879.9, 502.51, 5730.05]
      ]
    }],
    steps: [
      [-1878.83, 491.49, 5729.27, -1866.55, 491.49, 5732.09, -1878.83, 502.68, 5729.27],
      [-1866.55, 491.49, 5732.09, -1866.55, 503.84, 5732.09, -1878.83, 502.68, 5729.27],
      [-1878.83, 502.68, 5729.27, -1866.55, 503.84, 5732.09, -1866.55, 504.82, 5732.09],
      [-1866.55, 504.82, 5732.09, -1866.55, 503.84, 5732.09, -1866.47, 504.84, 5732.07],
      [-1866.47, 504.84, 5732.07, -1866.55, 503.84, 5732.09, -1860.92, 503.41, 5730.88],
      [-1866.55, 503.84, 5732.09, -1866.55, 491.49, 5732.09, -1860.92, 503.41, 5730.88],
      [-1866.55, 491.49, 5732.09, -1860.92, 491.49, 5730.88, -1860.92, 503.41, 5730.88]
    ],
    outline: [[-1875.45, 5682.44], [-1875.48, 5682.48], [-1882.14, 5677.88], [-1889.94, 5689.15], [-1876.29, 5698.59], [-1878.83, 5729.27], [-1860.92, 5730.88], [-1857.9, 5694.5], [-1862.65, 5691.24], [-1860.74, 5688.47], [-1869.35, 5682.66], [-1871.08, 5685.68]],
    balconies: [
      { on: [[-1882.14, 5677.88], [-1889.94, 5689.15]], s0: 0.5, s1: 13, floors: [496.18], depth: 2.4, rail: 'timber' },
      { on: [[-1876.29, 5698.59], [-1878.83, 5729.27]], s0: 0.5, s1: 30.25, floors: [496.18], depth: 2.4, rail: 'timber' }
    ],
    doors: [
      { on: [[-1860.92, 5730.88], [-1857.9, 5694.5]], s: 18.25, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // A house of 1969 at Rinerhornstrasse 20a by the Rinerhorn's top station under a saddle roof (ridge 502.9; batch 0 of
    // 11/1736/956, 52 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // white render under larch boards and brown shutters are guessed.
    id: 'w116881174', name: 'the house at Rinerhornstrasse 20a',
    exclude: [{ x: -1852.1, z: 5742.1, r: 3 }],
    floor: 495.93, storey: 2.76, base: 494.88, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 498.69, colour: C.larch },
    parts: [
      { ring: [[-1854.95, 5747.15], [-1849.9, 5747.41], [-1849.36, 5737.1], [-1854.4, 5736.83]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1848.71, 501.44, 5743.87, -1849.66, 501.84, 5742.81, -1849.71, 501.44, 5743.81],
        [-1854.7, 501.84, 5742.53, -1855.76, 501.44, 5743.5, -1854.76, 501.44, 5743.55],
        [-1855.76, 501.44, 5743.5, -1854.7, 501.84, 5742.53, -1855.56, 501.44, 5739.74],
        [-1855.56, 501.44, 5739.74, -1854.7, 501.84, 5742.53, -1854.56, 501.84, 5739.79],
        [-1849.51, 501.84, 5740.06, -1849.66, 501.84, 5742.81, -1848.51, 501.44, 5740.11],
        [-1849.66, 501.84, 5742.81, -1848.71, 501.44, 5743.87, -1848.51, 501.44, 5740.11],
        [-1849.51, 502.92, 5740.06, -1854.56, 502.92, 5739.79, -1852.07, 502.84, 5740.11],
        [-1848.96, 501.44, 5748.47, -1852.45, 502.84, 5747.28, -1852.51, 502.84, 5748.28],
        [-1852.51, 502.84, 5748.28, -1852.45, 502.84, 5747.28, -1856, 501.44, 5748.09],
        [-1856, 501.44, 5748.09, -1852.45, 502.84, 5747.28, -1855.76, 501.44, 5743.5],
        [-1855.76, 501.44, 5743.5, -1852.45, 502.84, 5747.28, -1854.7, 501.84, 5742.53],
        [-1852.45, 502.84, 5747.28, -1852.07, 502.84, 5740.11, -1854.7, 501.84, 5742.53],
        [-1852.07, 502.84, 5740.11, -1854.56, 502.92, 5739.79, -1854.7, 501.84, 5742.53],
        [-1855.76, 501.44, 5743.5, -1854.7, 501.84, 5742.53, -1855.56, 502.92, 5739.74],
        [-1854.7, 501.84, 5742.53, -1854.56, 502.92, 5739.79, -1855.56, 502.92, 5739.74],
        [-1855.56, 502.92, 5739.74, -1854.56, 502.92, 5739.79, -1855.35, 501.44, 5735.78],
        [-1855.35, 501.44, 5735.78, -1854.56, 502.92, 5739.79, -1848.3, 501.44, 5736.15],
        [-1854.56, 502.92, 5739.79, -1849.51, 502.92, 5740.06, -1848.3, 501.44, 5736.15],
        [-1848.3, 501.44, 5736.15, -1849.51, 502.92, 5740.06, -1848.51, 502.92, 5740.11],
        [-1848.71, 501.44, 5743.87, -1848.51, 502.92, 5740.11, -1849.66, 501.84, 5742.81],
        [-1848.51, 502.92, 5740.11, -1849.51, 502.92, 5740.06, -1849.66, 501.84, 5742.81],
        [-1849.51, 502.92, 5740.06, -1852.07, 502.84, 5740.11, -1849.66, 501.84, 5742.81],
        [-1852.07, 502.84, 5740.11, -1852.45, 502.84, 5747.28, -1849.66, 501.84, 5742.81],
        [-1849.66, 501.84, 5742.81, -1852.45, 502.84, 5747.28, -1848.71, 501.44, 5743.87],
        [-1852.45, 502.84, 5747.28, -1848.96, 501.44, 5748.47, -1848.71, 501.44, 5743.87]
      ]
    }],
    outline: [[-1854.95, 5747.15], [-1849.9, 5747.41], [-1849.36, 5737.1], [-1854.4, 5736.83]],
    doors: [
      { on: [[-1854.4, 5736.83], [-1854.95, 5747.15]], s: 5.17, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1853.14, 5740.77, 503.82]]
  },
  {
    // A hall of 1969 at Rinerhornstrasse 20 against the east wall of the Rinerhorn's top station (which the streamed tiles
    // keep: js/bergbahnen.js measured the ropes' exit against it) under a steep saddle roof (ridge 508.6; batch 1 of
    // 11/1736/956, 395 m²): the piste machines' garage by its look. No photograph shows it (Mapillary has no views here;
    // no web search for an unnamed building): a grey rendered foot under larch boards, a row of windows and four wide
    // garage doors are guessed.
    id: 'w116881165', name: 'the hall at Rinerhornstrasse 20',
    exclude: [{ x: -1844.1, z: 5789.4, r: 3 }],
    floor: 495.09, storey: 2.78, base: 494.04, colour: C.stoneGrey, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    timber: { from: 497.87, colour: C.larch },
    winUpTo: 497.87,
    parts: [
      { ring: [[-1838.09, 5769.63], [-1847.78, 5769.05], [-1850.16, 5809.19], [-1840.24, 5809.78]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1838.02, 508.55, 5782.36, -1838.77, 508.55, 5782.31, -1839.53, 500.81, 5810.57],
        [-1839.53, 500.81, 5810.57, -1838.77, 508.55, 5782.31, -1850.96, 500.81, 5809.89],
        [-1838.77, 508.55, 5782.31, -1848.54, 508.55, 5781.73, -1850.96, 500.81, 5809.89],
        [-1850.96, 500.81, 5809.89, -1848.54, 508.55, 5781.73, -1849.29, 508.55, 5781.69],
        [-1849.29, 508.55, 5781.69, -1848.54, 508.55, 5781.73, -1848.49, 504.91, 5768.26],
        [-1848.49, 504.91, 5768.26, -1848.54, 508.55, 5781.73, -1837.3, 504.91, 5768.92],
        [-1848.54, 508.55, 5781.73, -1838.77, 508.55, 5782.31, -1837.3, 504.91, 5768.92],
        [-1838.77, 508.55, 5782.31, -1838.02, 508.55, 5782.36, -1837.3, 504.91, 5768.92]
      ]
    }],
    outline: [[-1838.09, 5769.63], [-1847.78, 5769.05], [-1850.16, 5809.19], [-1840.24, 5809.78]],
    doors: [
      { on: [[-1847.78, 5769.05], [-1850.16, 5809.19]], s: 5.03, w: 4.2, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-1847.78, 5769.05], [-1850.16, 5809.19]], s: 15.08, w: 4.2, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-1847.78, 5769.05], [-1850.16, 5809.19]], s: 25.13, w: 4.2, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-1847.78, 5769.05], [-1850.16, 5809.19]], s: 35.18, w: 4.2, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // The shed west of the hut at Rinerhornstrasse 8a (OpenStreetMap's w1531319160, in no list of the round (under 50 m²
    // there), its streamed volume would stand as a blank box: batch 1 of 11/1731/956, 22 m²) under a saddle roof. No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): grey boards over a rubble
    // foot and a door are guessed after the farms and Maiensässe along the Rinerhornstrasse in the clearings of the forest
    // above Glaris (about 1650–1780 m).
    id: 'w1531319160', name: 'the shed by the hut at Rinerhornstrasse 8a',
    exclude: [{ x: -2715.6, z: 5764.4, r: 3 }],
    floor: 198.5, storey: 2.88, base: 197.45, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 201.38, colour: C.greyLogs },
    winUpTo: 201.38,
    parts: [
      { ring: [[-2719.2, 5765.28], [-2718.86, 5762.04], [-2712, 5762.76], [-2712.34, 5765.9]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2712.05, 205.96, 5767.69, -2711.78, 205.96, 5767.72, -2711.86, 205.48, 5765.94],
        [-2719.42, 205.96, 5766.91, -2719.26, 205.51, 5765.27, -2720.12, 205.96, 5766.83],
        [-2720.12, 205.96, 5766.83, -2719.26, 205.51, 5765.27, -2719.52, 204.41, 5761.21],
        [-2719.26, 205.51, 5765.27, -2719.2, 205.51, 5765.28, -2719.52, 204.41, 5761.21],
        [-2719.2, 205.51, 5765.28, -2712.34, 205.48, 5765.9, -2719.52, 204.41, 5761.21],
        [-2719.52, 204.41, 5761.21, -2712.34, 205.48, 5765.9, -2711.18, 204.41, 5762.1],
        [-2712.34, 205.48, 5765.9, -2711.86, 205.48, 5765.94, -2711.18, 204.41, 5762.1],
        [-2711.86, 205.48, 5765.94, -2711.78, 205.96, 5767.72, -2711.18, 204.41, 5762.1]
      ]
    }],
    outline: [[-2719.2, 5765.28], [-2718.86, 5762.04], [-2712, 5762.76], [-2712.34, 5765.9]],
    doors: [
      { on: [[-2712.34, 5765.9], [-2712, 5762.76]], s: 1.58, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // Two stables west of the Alphütte at Leidbachalpstrasse 15 (OpenStreetMap's w331002988 and w331002989, in no list of
    // the round, their streamed volumes would stand as blank boxes: batches 8 and 0 of 11/1731/947, 77 m²) under saddle
    // roofs. No photograph shows it (Mapillary has no views here; no web search for an unnamed building): grey weathered
    // boards over a rubble foot and hay doors are guessed after the huts and barns of the Leidbachalp (about 1790–1830 m).
    id: 'w331002988', name: 'the stables west of the Alphütte at Leidbachalpstrasse 15',
    exclude: [{ x: -2725, z: 6733.9, r: 3 }, { x: -2720, z: 6735.2, r: 3 }],
    floor: 228.22, storey: 2.75, base: 227.17, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w331002989'],
    timber: { from: 230.97, colour: C.greyLogs },
    winUpTo: 230.97,
    parts: [
      { ring: [[-2722.97, 6732.31], [-2723.18, 6732.33], [-2723.23, 6730.56], [-2728.95, 6730.72], [-2728.89, 6732.71], [-2729.54, 6732.73], [-2729.4, 6737.44], [-2722.53, 6737.23]], roof: 0 },
      { ring: [[-2717.11, 6738.19], [-2717.67, 6731.84], [-2722.97, 6732.31], [-2722.41, 6738.67]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2730.06, 237.51, 6732.24, -2729.97, 238.83, 6735.12, -2729.4, 237.51, 6732.22],
        [-2729.97, 238.83, 6735.12, -2729.47, 238.83, 6735.11, -2729.4, 237.51, 6732.22],
        [-2720.1, 237.33, 6731.55, -2722.7, 237.4, 6731.79, -2720.09, 237.56, 6732.05],
        [-2720.09, 237.56, 6732.05, -2722.7, 237.4, 6731.79, -2722.97, 237.64, 6732.31],
        [-2722.7, 237.4, 6731.79, -2722.75, 236.6, 6730.04, -2722.97, 237.64, 6732.31],
        [-2722.75, 236.6, 6730.04, -2729.46, 236.6, 6730.24, -2722.97, 237.64, 6732.31],
        [-2729.46, 236.6, 6730.24, -2729.4, 237.51, 6732.22, -2722.97, 237.64, 6732.31],
        [-2729.4, 237.51, 6732.22, -2729.47, 238.83, 6735.11, -2722.97, 237.64, 6732.31],
        [-2722.97, 237.64, 6732.31, -2729.47, 238.83, 6735.11, -2722.74, 238.83, 6734.91],
        [-2722.74, 238.83, 6734.91, -2729.47, 238.83, 6735.11, -2722.53, 237.63, 6737.23],
        [-2722.49, 237.37, 6737.73, -2722.53, 237.63, 6737.23, -2729.89, 237.37, 6737.95],
        [-2722.53, 237.63, 6737.23, -2729.47, 238.83, 6735.11, -2729.89, 237.37, 6737.95],
        [-2729.47, 238.83, 6735.11, -2729.97, 238.83, 6735.12, -2729.89, 237.37, 6737.95]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-2717.22, 241.12, 6731.3, -2717.4, 242.76, 6734.92, -2716.9, 242.76, 6734.87],
        [-2716.9, 242.76, 6734.87, -2717.4, 242.76, 6734.92, -2716.56, 241.12, 6738.65],
        [-2717.4, 242.76, 6734.92, -2722.7, 242.76, 6735.39, -2716.56, 241.12, 6738.65],
        [-2716.56, 241.12, 6738.65, -2722.7, 242.76, 6735.39, -2722.86, 241.12, 6739.21],
        [-2722.86, 241.12, 6739.21, -2722.7, 242.76, 6735.39, -2723.2, 242.76, 6735.43],
        [-2723.2, 242.76, 6735.43, -2722.7, 242.76, 6735.39, -2723.52, 241.12, 6731.86],
        [-2722.7, 242.76, 6735.39, -2717.4, 242.76, 6734.92, -2723.52, 241.12, 6731.86],
        [-2717.4, 242.76, 6734.92, -2717.22, 241.12, 6731.3, -2723.52, 241.12, 6731.86]
      ]
    }],
    outline: [[-2723.18, 6732.33], [-2723.23, 6730.56], [-2728.95, 6730.72], [-2728.89, 6732.71], [-2729.54, 6732.73], [-2729.4, 6737.44], [-2722.54, 6737.23], [-2722.41, 6738.67], [-2717.11, 6738.19], [-2717.67, 6731.84]],
    doors: [
      { on: [[-2717.11, 6738.19], [-2717.67, 6731.84]], s: 3.19, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2729.4, 6737.44], [-2722.53, 6737.23]], s: 3.44, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A shed north of the stable at Leidbachalpstrasse 19.1 (OpenStreetMap's w331002990, in no list of the round (under 50
    // m² there), its streamed volume would stand as a blank box: batch 7 of 11/1731/947, 24 m²) under a saddle roof. No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): grey weathered boards over
    // a rubble foot and a door are guessed after the huts and barns of the Leidbachalp (about 1790–1830 m).
    id: 'w331002990', name: 'the shed north of the stable at Leidbachalpstrasse 19.1',
    exclude: [{ x: -2692.8, z: 6780.5, r: 3 }],
    floor: 232.54, storey: 3.3, base: 231.49, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 235.84, colour: C.greyLogs },
    winUpTo: 235.84,
    parts: [
      { ring: [[-2689.32, 6780.34], [-2693.43, 6777.12], [-2696.28, 6780.76], [-2692.17, 6783.98]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2696.98, 239.75, 6780.84, -2694.84, 241.04, 6778.92, -2695.24, 241.04, 6778.61],
        [-2695.24, 241.04, 6778.61, -2694.84, 241.04, 6778.92, -2693.52, 239.75, 6776.42],
        [-2693.52, 239.75, 6776.42, -2694.84, 241.04, 6778.92, -2688.62, 239.75, 6780.26],
        [-2694.84, 241.04, 6778.92, -2690.73, 241.04, 6782.14, -2688.62, 239.75, 6780.26],
        [-2688.62, 239.75, 6780.26, -2690.73, 241.04, 6782.14, -2690.33, 241.04, 6782.45],
        [-2690.33, 241.04, 6782.45, -2690.73, 241.04, 6782.14, -2692.08, 239.75, 6784.68],
        [-2690.73, 241.04, 6782.14, -2694.84, 241.04, 6778.92, -2692.08, 239.75, 6784.68],
        [-2694.84, 241.04, 6778.92, -2696.98, 239.75, 6780.84, -2692.08, 239.75, 6784.68]
      ]
    }],
    outline: [[-2689.32, 6780.34], [-2693.43, 6777.12], [-2696.28, 6780.76], [-2692.17, 6783.98]],
    doors: [
      { on: [[-2696.28, 6780.76], [-2692.17, 6783.98]], s: 2.61, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // A flat-roofed shed east of the Bergrestaurant Jatzmeder (no OpenStreetMap building; its streamed volume would stand
    // as a blank box: batch 1 of 11/1736/957, 62 m², its roof 502.2). No photograph shows it (Mapillary has no views here;
    // no web search for an unnamed building): grey render, a dark eaves slab and a garage door are guessed.
    id: null, name: 'the shed east of the Bergrestaurant Jatzmeder',
    exclude: [{ x: -1848.4, z: 5707.8, r: 3 }],
    floor: 496.25, storey: 2.82, base: 495.2, colour: C.stoneGrey, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: 499.07,
    parts: [
      { ring: [[-1844.98, 5703.05], [-1851.02, 5702.52], [-1851.9, 5712.72], [-1845.86, 5713.25]], top: 502.18 }
    ],
    roofs: [],
    outline: [[-1844.98, 5703.05], [-1851.02, 5702.52], [-1851.9, 5712.72], [-1845.86, 5713.25]],
    cornice: { out: 0.2, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-1851.02, 5702.52], [-1851.9, 5712.72]], s: 5.12, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  }
];
lowerHouses('leidbachalpstrasse', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

/**
 * The buildings the survey has under today's ground (the terrain model runs over them): their batches taken out, their
 * OpenStreetMap footprints given no walls (js/landmarks.js), nothing drawn
 */
export const BURIED = [
  { id: 'w1531319158', name: 'the slab east of the house at Rinerhornstrasse 6 (in no list of the round; its top at most a metre over the slope in the survey)', exclude: [{ x: -2991.6, z: 5931.8, r: 3 }] }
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
  chaennjeweg: [-3110, 85, 6030, -3125, 76, 6065],
  rinerhornstrasse: [-2690, 214, 5800, -2725, 202, 5765],
  leidbachalp: [-2765, 228, 6700, -2705, 240, 6735],
  jatzmeder: [-1910, 498, 5660, -1870, 496, 5705],
  station: [-1815, 512, 5805, -1846, 500, 5785]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
