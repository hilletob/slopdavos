// The houses along the Flüelapassstrasse up the Flüela valley from Dörfji to the pass (js/tschuggen.js), grouped by hamlet:
// the barns, the alp hut and the holiday hut of Dörfji; the Gasthaus Alpenrose with its rear wing, its garage, the house
// Alpenrose across the road, its stable and the small house in the Alperosewald; the barns, the alp hut, the house and the new
// stable of Schindelboda; the alp hut and the barns of Engialp with the new stable at Flüelapassstrasse 31a; the farmhouse, the
// barn and the stable of Flüelapassstrasse 31; the holiday hut Flüela Bergmad and the alp hut and the long stable of the
// Flüelameder alp; at Tschuggen the Gasthaus zum Tschuggen with its barn wing and its hall, the chapel Maria zum Schnee, the
// huts above it; the Wägerhus with its barn, the Wägerhütta and the house Passhöhe on the pass: the round's buildings (xb-a
// … xb-zl) by hand in one module, the three OpenStreetMap buildings of the stable at Flüelapassstrasse 31a as one, with the
// sheds and lean-tos in no list that stood as blank boxes beside them. Each its surveyed volumes, its roofs and its look.
// Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
// Photographs: Mapillary has no street view of any of these buildings. Web searches (one per named place): for the
// Tschuggenkapelle seven photographs of the chapel Maria zum Schnee (sure: the parish's own and two of its terrace with the
// Gasthaus beside it), its look taken; for the Gasthaus zum Tschuggen its west front with its name, its north gable and two
// aerial views (sure), taken for it, its barn wing and the hall west of it; for the Gasthaus Alpenrose three photographs of the
// inn by the road with its name on the wall (sure), taken; for the Wägerhus a signpost photograph with the Wägerhütta behind it
// (fairly sure), taken for that hut; for the pass a photograph of the house Passhöhe across the road from the Hospiz (fairly
// sure), taken; for the Ferienhaus Flüela Bergmad other houses only. The rest is built in its hamlet's style and each one's note
// says what is guessed.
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
  greyLogs: [0.15, 0.135, 0.12],
  // (the chapel's rough grey plinth and the dry stone of its terrace)
  plinthGrey: [0.34, 0.34, 0.33], rubble: [0.25, 0.24, 0.22]
};
// The shutters' kinds (the walls' material draws them beside every window): none, green, white, brown, red; 5: none and
// the frames anthracite (the houses of today)
// The names' atlas (js/tschuggen.js paints it): the two inns' names and the Gasthaus zum Tschuggen's sgraffito frieze
export const ATLAS_SIZE = [512, 160];
export const ATLAS = { tschuggen: [0, 0, 512, 64], alpenrose: [0, 64, 512, 64], frieze: [0, 128, 512, 32] };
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
    // A barn of 1932 at Flüelapassstrasse 23.2 under a saddle roof (ridge 259.6; batch 2 of 11/1778/1016, 133 m²) on a
    // slope falling 3 m across it. No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): dark boards over a rubble foot and a hay door are guessed after the farms and huts of Dörfji at the foot
    // of the pass road (Walser log houses on rubble feet, barns of dark boards).
    id: 'w255811274', name: 'the barn at Flüelapassstrasse 23.2',
    exclude: [{ x: 5116.4, z: -921.9, r: 3 }],
    floor: 247.4, storey: 3.27, base: 246.35, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 250.67, colour: C.barn },
    winUpTo: 250.67,
    parts: [
      { ring: [[5124.27, -919.84], [5118.18, -929.79], [5108.48, -923.85], [5114.57, -913.91]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [5113.35, 259.62, -926.83, 5119.44, 259.62, -916.88, 5125.64, 257.22, -919.51],
        [5125.64, 257.22, -919.51, 5119.44, 259.62, -916.88, 5119.96, 259.62, -916.03],
        [5119.96, 259.62, -916.03, 5119.44, 259.62, -916.88, 5114.24, 257.43, -912.53],
        [5119.44, 259.62, -916.88, 5113.35, 259.62, -926.83, 5114.24, 257.43, -912.53],
        [5114.24, 257.43, -912.53, 5113.35, 259.62, -926.83, 5107.11, 257.43, -924.19],
        [5107.11, 257.43, -924.19, 5113.35, 259.62, -926.83, 5112.83, 259.62, -927.69],
        [5112.83, 259.62, -927.69, 5113.35, 259.62, -926.83, 5118.51, 257.22, -931.16],
        [5113.35, 259.62, -926.83, 5125.64, 257.22, -919.51, 5118.51, 257.22, -931.16]
      ]
    }],
    outline: [[5124.27, -919.84], [5118.18, -929.79], [5108.48, -923.85], [5114.57, -913.91]],
    doors: [
      { on: [[5114.57, -913.91], [5124.27, -919.84]], s: 5.68, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[5124.27, -919.84], [5118.18, -929.79]], s: 5.83, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An old house at Flüelapassstrasse 23 (Alphütte in the register, one storey; two over the ground on its lower side)
    // under a saddle roof (ridge 258.2; batch 0 of 11/1779/1016, 152 m²). No photograph shows it (Mapillary has no views
    // here; no web search for an unnamed building): a whitewashed ground floor under dark logs, green shutters and a
    // carved balcony are guessed after the farms and huts of Dörfji at the foot of the pass road (Walser log houses on
    // rubble feet, barns of dark boards).
    id: 'w255811288', name: 'the alp hut at Flüelapassstrasse 23',
    exclude: [{ x: 5127.3, z: -902.6, r: 3 }],
    floor: 247.97, storey: 3.3, base: 246.92, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 251.27, colour: C.logs },
    parts: [
      { ring: [[5122.34, -895.07], [5117.72, -902.65], [5129.57, -909.87], [5134.59, -901.62], [5135.63, -902.26], [5136.98, -900.04], [5129.46, -895.47], [5127.75, -898.29]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [5119.13, 258.17, -898.4, 5119.99, 258.17, -898.92, 5116.34, 256.44, -902.98],
        [5116.34, 256.44, -902.98, 5119.99, 258.17, -898.92, 5129.9, 256.44, -911.24],
        [5119.99, 258.17, -898.92, 5131.84, 258.17, -906.14, 5129.9, 256.44, -911.24],
        [5129.9, 256.44, -911.24, 5131.84, 258.17, -906.14, 5132.69, 258.17, -906.66],
        [5132.69, 258.17, -906.66, 5131.84, 258.17, -906.14, 5134.92, 256.64, -903],
        [5135.96, 256.64, -903.64, 5134.92, 256.64, -903, 5138.35, 255, -899.71],
        [5138.35, 255, -899.71, 5134.92, 256.64, -903, 5129.13, 255, -894.09],
        [5129.13, 255, -894.09, 5134.92, 256.64, -903, 5127.41, 256.18, -896.92],
        [5134.92, 256.64, -903, 5131.84, 258.17, -906.14, 5127.41, 256.18, -896.92],
        [5131.84, 258.17, -906.14, 5119.99, 258.17, -898.92, 5127.41, 256.18, -896.92],
        [5127.41, 256.18, -896.92, 5119.99, 258.17, -898.92, 5122, 256.2, -893.7],
        [5119.99, 258.17, -898.92, 5119.13, 258.17, -898.4, 5122, 256.2, -893.7]
      ]
    }],
    outline: [[5122.34, -895.07], [5117.72, -902.65], [5129.57, -909.87], [5134.59, -901.62], [5135.63, -902.26], [5136.98, -900.04], [5129.46, -895.47], [5127.75, -898.29]],
    balconies: [
      { on: [[5117.72, -902.65], [5122.34, -895.07]], s0: 0.5, s1: 8.25, floors: [251.27], depth: 1.1, rail: 'carved' },
      { on: [[5117.72, -902.65], [5122.34, -895.07]], s0: 1, s1: 7.5, floors: [254.57], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[5129.57, -909.87], [5117.72, -902.65]], s: 6.94, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[5124.34, -900.52, 259.07]]
  },
  {
    // A holiday hut of 1975 at Flüelapassstrasse 25 (Hütte in the register, two storeys) under a saddle roof (ridge 265.7;
    // batch 2 of 11/1779/1016, 88 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): white render under a storey of larch, brown shutters and a timber balcony to the valley are guessed after
    // the farms and huts of Dörfji at the foot of the pass road (Walser log houses on rubble feet, barns of dark boards).
    id: 'w255811272', name: 'the hut at Flüelapassstrasse 25',
    exclude: [{ x: 5149, z: -941.6, r: 3 }],
    floor: 256.04, storey: 2.65, base: 254.99, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 261.34, colour: C.larch },
    parts: [
      { ring: [[5146.94, -935.19], [5155.61, -940.89], [5150.94, -947.97], [5142.28, -942.27]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [5143.77, 265.69, -938.2, 5144.6, 265.69, -938.75, 5140.89, 263.88, -942.55],
        [5140.89, 263.88, -942.55, 5144.6, 265.69, -938.75, 5151.23, 263.88, -949.36],
        [5144.6, 265.69, -938.75, 5153.26, 265.69, -944.45, 5151.23, 263.88, -949.36],
        [5151.23, 263.88, -949.36, 5153.26, 265.69, -944.45, 5154.1, 265.69, -945],
        [5154.1, 265.69, -945, 5153.26, 265.69, -944.45, 5156.99, 263.85, -940.61],
        [5156.99, 263.85, -940.61, 5153.26, 265.69, -944.45, 5146.66, 263.85, -933.8],
        [5153.26, 265.69, -944.45, 5144.6, 265.69, -938.75, 5146.66, 263.85, -933.8],
        [5144.6, 265.69, -938.75, 5143.77, 265.69, -938.2, 5146.66, 263.85, -933.8]
      ]
    }],
    outline: [[5146.94, -935.19], [5155.61, -940.89], [5150.94, -947.97], [5142.28, -942.27]],
    balconies: [
      { on: [[5142.28, -942.27], [5146.94, -935.19]], s0: 0.5, s1: 7.75, floors: [258.69, 261.34], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[5146.94, -935.19], [5155.61, -940.89]], s: 5.19, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[5147.88, -939.83, 266.59]]
  },
  {
    // A barn of 1900 at Flüelapassstrasse 25.1 under a saddle roof (ridge 290.4; batch 0 of 11/1779/1017, 82 m²) on a
    // slope falling 4 m across it. No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): dark boards over a rubble foot and a hay door are guessed after the farms and huts of Dörfji at the foot
    // of the pass road (Walser log houses on rubble feet, barns of dark boards).
    id: 'w255811286', name: 'the barn at Flüelapassstrasse 25.1',
    exclude: [{ x: 5200.7, z: -970.3, r: 3 }],
    floor: 278.46, storey: 3.3, base: 277.41, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 281.76, colour: C.barn },
    winUpTo: 281.76,
    parts: [
      { ring: [[5195.72, -966.02], [5206.39, -967], [5205.69, -974.6], [5195.02, -973.62]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [5206.77, 290.38, -971.07, 5206.02, 290.38, -971, 5207.2, 288.47, -966.32],
        [5206.02, 290.38, -971, 5195.35, 290.38, -970.02, 5207.2, 288.47, -966.32],
        [5207.2, 288.47, -966.32, 5195.35, 290.38, -970.02, 5195.04, 288.47, -965.2],
        [5195.04, 288.47, -965.2, 5195.35, 290.38, -970.02, 5194.6, 290.38, -969.95],
        [5194.6, 290.38, -969.95, 5195.35, 290.38, -970.02, 5194.21, 288.51, -974.3],
        [5194.21, 288.51, -974.3, 5195.35, 290.38, -970.02, 5206.37, 288.51, -975.41],
        [5195.35, 290.38, -970.02, 5206.02, 290.38, -971, 5206.37, 288.51, -975.41],
        [5206.02, 290.38, -971, 5206.77, 290.38, -971.07, 5206.37, 288.51, -975.41]
      ]
    }],
    outline: [[5195.72, -966.02], [5206.39, -967], [5205.69, -974.6], [5195.02, -973.62]],
    doors: [
      { on: [[5195.72, -966.02], [5206.39, -967]], s: 5.36, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A holiday hut of 1967 at Flüelamederweg 8 and 8.1 (Ferienhaus Flüela Bergmad in the register, one storey) under a
    // saddle roof (ridge 448.9; batch 0 of 11/1779/1021, 62 m²). No photograph shows it for sure (Mapillary has no views
    // here; the web search for its name found other houses): grey logs over a rubble ground floor and a door are guessed
    // after the alp huts and stables of the Flüela valley (grey weathered logs and boards on rubble feet, roofs of grey
    // slabs).
    id: 'w328282294', name: 'the hut Flüela Bergmad at Flüelamederweg 8',
    exclude: [{ x: 5201.2, z: -1457.2, r: 3 }],
    floor: 442.11, storey: 2.65, base: 441.06, colour: C.stone, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 444.76, colour: C.greyLogs },
    winUpTo: 444.76,
    parts: [
      { ring: [[5206.08, -1454.31], [5206.35, -1461.58], [5200.81, -1461.79], [5200.66, -1457.82], [5196.08, -1457.99], [5195.97, -1454.96], [5200.11, -1454.81], [5200.03, -1452.83], [5204.65, -1452.65], [5204.72, -1454.36]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [5200.33, 448.16, -1462.31, 5202.67, 448.92, -1461.72, 5202.69, 448.92, -1462.22],
        [5202.69, 448.92, -1462.22, 5202.67, 448.92, -1461.72, 5206.87, 447.13, -1462.06],
        [5206.56, 447.13, -1453.79, 5206.87, 447.13, -1462.06, 5205.2, 447.71, -1453.84],
        [5206.87, 447.13, -1462.06, 5202.67, 448.92, -1461.72, 5205.2, 447.71, -1453.84],
        [5202.67, 448.92, -1461.72, 5202.34, 448.92, -1452.74, 5205.2, 447.71, -1453.84],
        [5205.2, 447.71, -1453.84, 5202.34, 448.92, -1452.74, 5205.13, 447.71, -1452.14],
        [5205.13, 447.71, -1452.14, 5202.34, 448.92, -1452.74, 5202.32, 448.92, -1452.24],
        [5202.32, 448.92, -1452.24, 5202.34, 448.92, -1452.74, 5199.51, 448.02, -1452.35],
        [5199.51, 448.02, -1452.35, 5202.34, 448.92, -1452.74, 5199.59, 448.02, -1454.33],
        [5195.45, 446.71, -1454.48, 5199.59, 448.02, -1454.33, 5195.6, 446.71, -1458.51],
        [5195.6, 446.71, -1458.51, 5199.59, 448.02, -1454.33, 5200.18, 448.17, -1458.34],
        [5199.59, 448.02, -1454.33, 5202.34, 448.92, -1452.74, 5200.18, 448.17, -1458.34],
        [5202.34, 448.92, -1452.74, 5202.67, 448.92, -1461.72, 5200.18, 448.17, -1458.34],
        [5202.67, 448.92, -1461.72, 5200.33, 448.16, -1462.31, 5200.18, 448.17, -1458.34]
      ]
    }],
    outline: [[5206.08, -1454.31], [5206.35, -1461.58], [5200.81, -1461.79], [5200.66, -1457.82], [5196.08, -1457.99], [5195.97, -1454.96], [5200.11, -1454.81], [5200.03, -1452.83], [5204.65, -1452.65], [5204.72, -1454.36]],
    doors: [
      { on: [[5196.08, -1457.99], [5195.97, -1454.96]], s: 1.52, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[5201.66, -1458.76, 449.82]]
  },
  {
    // A garage of 1982 at Flüelapassstrasse 29.1 under a low roof (ridge 262.4; batch 1 of 11/1780/1014, 38 m²) west of
    // the inn. No photograph shows it (Mapillary has no views here; no web search for an unnamed building): white render
    // and a garage door to the road are guessed.
    id: 'w328287592', name: 'the garage at Flüelapassstrasse 29.1',
    exclude: [{ x: 5304.4, z: -742.9, r: 3 }],
    floor: 256.8, storey: 2.65, base: 255.75, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: 259.45,
    parts: [
      { ring: [[5300.73, -740.26], [5307.97, -740.11], [5308.08, -745.41], [5300.84, -745.56]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [5300.73, 262.4, -740.26, 5307.97, 262.4, -740.11, 5300.84, 261.72, -745.56],
        [5300.84, 261.72, -745.56, 5307.97, 262.4, -740.11, 5308.08, 261.72, -745.41]
      ]
    }],
    outline: [[5300.73, -740.26], [5307.97, -740.11], [5308.08, -745.41], [5300.84, -745.56]],
    doors: [
      { on: [[5300.73, -740.26], [5307.97, -740.11]], s: 3.62, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // The house Alpenrose at Flüelapassstrasse 4 (two storeys in the register) across the road south of the inn, under a
    // saddle roof (ridge 259.7; batch 3 of 11/1780/1014, 79 m²). No photograph shows it for sure (Mapillary has no views
    // here; the web search for its name found other houses): cream render as at the inn, green shutters and a timber
    // balcony to the valley are guessed.
    id: 'w255811280', name: 'the house Alpenrose at Flüelapassstrasse 4',
    exclude: [{ x: 5307.7, z: -699.7, r: 3 }],
    floor: 250.61, storey: 3.3, base: 249.56, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[5308.49, -693.32], [5313.58, -702.34], [5306.92, -706.1], [5301.83, -697.08]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [5304.55, 259.7, -694.4, 5305.04, 259.7, -695.27, 5300.47, 257.65, -696.7],
        [5305.04, 259.7, -695.27, 5310.13, 259.7, -704.28, 5300.47, 257.65, -696.7],
        [5300.47, 257.65, -696.7, 5310.13, 259.7, -704.28, 5306.54, 257.65, -707.46],
        [5306.54, 257.65, -707.46, 5310.13, 259.7, -704.28, 5310.62, 259.7, -705.16],
        [5310.62, 259.7, -705.16, 5310.13, 259.7, -704.28, 5314.95, 257.65, -702.72],
        [5310.13, 259.7, -704.28, 5305.04, 259.7, -695.27, 5314.95, 257.65, -702.72],
        [5314.95, 257.65, -702.72, 5305.04, 259.7, -695.27, 5308.87, 257.65, -691.96],
        [5305.04, 259.7, -695.27, 5304.55, 259.7, -694.4, 5308.87, 257.65, -691.96]
      ]
    }],
    outline: [[5308.49, -693.32], [5313.58, -702.34], [5306.92, -706.1], [5301.83, -697.08]],
    balconies: [
      { on: [[5308.49, -693.32], [5313.58, -702.34]], s0: 0.5, s1: 4, floors: [253.91], depth: 1.2, rail: 'timber' },
      { on: [[5301.83, -697.08], [5308.49, -693.32]], s0: 0.5, s1: 7, floors: [253.91], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[5313.58, -702.34], [5306.92, -706.1]], s: 3.82, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[5307.46, -697.72, 260.6]]
  },
  {
    // The rear wing of the Gasthaus Alpenrose (no address in the register) under a hipped roof (ridge 273.2; batch 4 of
    // 11/1780/1014, 72 m²), built into the slope on the inn's north side. No photograph shows it for sure (Mapillary has
    // no views here; the web search for its name found other houses): the inn's cream render and red shutters are carried
    // over, a back door to the slope guessed.
    id: 'w328287593', name: 'the rear wing of the Gasthaus Alpenrose',
    exclude: [{ x: 5319.9, z: -745.9, r: 3 }],
    floor: 261.6, storey: 2.91, base: 260.55, colour: C.cream, shutters: SHUTTERS.red, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[5327.91, -744], [5327.91, -744.2], [5318.95, -752.55], [5311.95, -746.67], [5313.12, -745.11], [5313.1, -744.54]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [5320.66, 273.21, -751.47, 5320.64, 273.21, -750.81, 5328.42, 270.85, -744.41],
        [5327.71, 271, -738.68, 5328.21, 270.85, -738.66, 5327.91, 271, -744],
        [5328.21, 270.85, -738.66, 5328.42, 270.85, -744.41, 5327.91, 271, -744],
        [5328.42, 270.85, -744.41, 5320.64, 273.21, -750.81, 5327.91, 271, -744],
        [5327.91, 271, -744, 5320.64, 273.21, -750.81, 5321.3, 272.94, -744.24],
        [5321.3, 272.94, -744.24, 5320.64, 273.21, -750.81, 5320.38, 273.21, -743.82],
        [5320.38, 273.21, -743.82, 5320.64, 273.21, -750.81, 5319.49, 272.94, -744.31],
        [5319.49, 272.94, -744.31, 5320.64, 273.21, -750.81, 5313.1, 271.06, -744.54],
        [5312.91, 271.06, -739.23, 5313.1, 271.06, -744.54, 5312.41, 270.91, -739.25],
        [5312.41, 270.91, -739.25, 5313.1, 271.06, -744.54, 5312.62, 270.91, -744.96],
        [5313.1, 271.06, -744.54, 5320.64, 273.21, -750.81, 5312.62, 270.91, -744.96],
        [5312.62, 270.91, -744.96, 5320.64, 273.21, -750.81, 5311.26, 270.5, -746.75],
        [5311.26, 270.5, -746.75, 5320.64, 273.21, -750.81, 5318.99, 272.7, -753.23],
        [5320.64, 273.21, -750.81, 5320.66, 273.21, -751.47, 5318.99, 272.7, -753.23]
      ]
    }],
    outline: [[5327.91, -744], [5327.91, -744.2], [5318.95, -752.55], [5311.95, -746.67], [5313.12, -745.11], [5313.1, -744.54]],
    doors: [
      { on: [[5318.95, -752.55], [5311.95, -746.67]], s: 4.57, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // The Gasthaus Alpenrose at Flüelapassstrasse 29 (Bergrestaurant in the register, three storeys; OpenStreetMap and
    // swissNAMES3D name it) under a saddle roof (ridge 272.1; batch 2 of 11/1780/1014, 178 m²), the pass road along its
    // south side. Three photographs found by the web search for the Gasthaus Alpenrose on the Flüelapass (sure: its name
    // on the wall, the road beside it) show its south wall to the road and its east gable: cream render, windows with dark
    // red frames and dark red shutters, a dark roof with brown eaves, "GASTHAUS ALPENROSE" in dark red capitals on a white
    // band on the wall to the road, the door under a little roof on that side. The north and west sides are guessed.
    id: 'w255811283', name: 'the Gasthaus Alpenrose',
    exclude: [{ x: 5320.3, z: -738.3, r: 3 }],
    floor: 258.5, storey: 3.28, base: 256.32, colour: C.cream, shutters: SHUTTERS.red, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[5313.1, -744.54], [5312.66, -732.53], [5327.46, -731.98], [5327.91, -744]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [5318.53, 268.41, -744.84, 5312.88, 272.15, -738.58, 5319.49, 268.7, -744.31],
        [5319.49, 268.7, -744.31, 5312.88, 272.15, -738.58, 5320.38, 268.97, -743.82],
        [5312.88, 272.15, -738.58, 5327.69, 272.15, -738.04, 5320.38, 268.97, -743.82],
        [5320.38, 268.97, -743.82, 5327.69, 272.15, -738.04, 5321.3, 268.7, -744.24],
        [5321.3, 268.7, -744.24, 5327.69, 272.15, -738.04, 5322.3, 268.41, -744.7],
        [5322.3, 268.41, -744.7, 5327.69, 272.15, -738.04, 5328.42, 268.41, -744.48],
        [5328.42, 268.41, -744.48, 5327.69, 272.15, -738.04, 5328.19, 272.15, -738.02],
        [5328.19, 272.15, -738.02, 5327.69, 272.15, -738.04, 5327.94, 268.41, -731.46],
        [5327.69, 272.15, -738.04, 5312.88, 272.15, -738.58, 5327.94, 268.41, -731.46],
        [5327.94, 268.41, -731.46, 5312.88, 272.15, -738.58, 5312.14, 268.41, -732.05],
        [5312.14, 268.41, -732.05, 5312.88, 272.15, -738.58, 5312.38, 272.15, -738.6],
        [5312.38, 272.15, -738.6, 5312.88, 272.15, -738.58, 5312.62, 268.41, -745.06],
        [5312.88, 272.15, -738.58, 5318.53, 268.41, -744.84, 5312.62, 268.41, -745.06]
      ]
    }],
    outline: [[5313.1, -744.54], [5312.66, -732.53], [5327.46, -731.98], [5327.91, -744]],
    doors: [
      { on: [[5312.66, -732.53], [5327.46, -731.98]], s: 7.41, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[5322.69, -739.12, 273.05]],
    letters: [
      { on: [[5312.66, -732.53], [5327.46, -731.98]], s: 7.4, w: 8.4, y0: 267.7, y1: 268.45, o: 0.04, key: 'alpenrose' }
    ]
  },
  {
    // A stable of 2002 at Flüelapassstrasse 4.1 under a saddle roof (ridge 263.9; batch 0 of 11/1780/1014, 147 m²) east of
    // the house Alpenrose. No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a
    // concrete foot under larch boards and a wide door are guessed.
    id: 'w255811285', name: 'the stable at Flüelapassstrasse 4.1',
    exclude: [{ x: 5327, z: -703.6, r: 3 }],
    floor: 251.34, storey: 3.07, base: 250.29, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 254.41, colour: C.larch },
    winUpTo: 254.41,
    parts: [
      { ring: [[5335.29, -705.75], [5329.68, -695.43], [5318.7, -701.39], [5324.3, -711.72]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [5321.27, 263.92, -708.23, 5322.15, 263.92, -707.75, 5323.9, 261.73, -713.07],
        [5323.9, 261.73, -713.07, 5322.15, 263.92, -707.75, 5336.64, 261.73, -706.16],
        [5322.15, 263.92, -707.75, 5333.13, 263.92, -701.78, 5336.64, 261.73, -706.16],
        [5336.64, 261.73, -706.16, 5333.13, 263.92, -701.78, 5334.01, 263.92, -701.31],
        [5334.01, 263.92, -701.31, 5333.13, 263.92, -701.78, 5330.08, 260.5, -694.07],
        [5330.08, 260.5, -694.07, 5333.13, 263.92, -701.78, 5317.34, 260.5, -700.99],
        [5333.13, 263.92, -701.78, 5322.15, 263.92, -707.75, 5317.34, 260.5, -700.99],
        [5322.15, 263.92, -707.75, 5321.27, 263.92, -708.23, 5317.34, 260.5, -700.99]
      ]
    }],
    outline: [[5335.29, -705.75], [5329.68, -695.43], [5318.7, -701.39], [5324.3, -711.72]],
    doors: [
      { on: [[5324.3, -711.72], [5318.7, -701.39]], s: 5.88, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[5335.29, -705.75], [5324.3, -711.72]], s: 6.25, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1981 at Dischmastrasse 123.1 at Gadmestutz in the Dischma valley, the round's one building off the pass
    // road, under a saddle roof (ridge 269.1; batch 0 of 11/1780/967, 46 m²). No photograph shows it (Mapillary has no
    // views here; no web search for an unnamed building): dark boards over a rubble foot and a hay door are guessed.
    id: 'w314873975', name: 'the barn at Dischmastrasse 123.1',
    exclude: [{ x: 5468.1, z: 4333.9, r: 3 }],
    floor: 262.41, storey: 2.66, base: 261.36, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 265.07, colour: C.barn },
    winUpTo: 265.07,
    parts: [
      { ring: [[5467.61, 4338.78], [5472.88, 4334.04], [5468.51, 4329.17], [5463.23, 4333.91]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [5471.46, 269.14, 4330.96, 5470.71, 269.14, 4331.63, 5474.29, 267.77, 4334.12],
        [5474.29, 267.77, 4334.12, 5470.71, 269.14, 4331.63, 5467.53, 267.77, 4340.19],
        [5470.71, 269.14, 4331.63, 5465.43, 269.14, 4336.36, 5467.53, 267.77, 4340.19],
        [5467.53, 267.77, 4340.19, 5465.43, 269.14, 4336.36, 5464.69, 269.14, 4337.03],
        [5464.69, 269.14, 4337.03, 5465.43, 269.14, 4336.36, 5461.82, 267.77, 4333.83],
        [5465.43, 269.14, 4336.36, 5470.71, 269.14, 4331.63, 5461.82, 267.77, 4333.83],
        [5461.82, 267.77, 4333.83, 5470.71, 269.14, 4331.63, 5468.59, 267.77, 4327.76],
        [5470.71, 269.14, 4331.63, 5471.46, 269.14, 4330.96, 5468.59, 267.77, 4327.76]
      ]
    }],
    outline: [[5467.61, 4338.78], [5472.88, 4334.04], [5468.51, 4329.17], [5463.23, 4333.91]],
    doors: [
      { on: [[5463.23, 4333.91], [5467.61, 4338.78]], s: 3.27, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[5468.51, 4329.17], [5463.23, 4333.91]], s: 3.55, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A small house of 1952 at Flüelapassstrasse 29a in the Alperosewald (Einfamilienhaus in the register, one storey)
    // under a saddle roof (ridge 287.7; batch 0 of 11/1781/1013, 29 m²). No photograph shows it (Mapillary has no views
    // here; no web search for an unnamed building): a whitewashed foot under dark logs and green shutters are guessed.
    id: 'w1526290967', name: 'the small house at Flüelapassstrasse 29a',
    exclude: [{ x: 5469.7, z: -616.6, r: 3 }],
    floor: 279.83, storey: 2.86, base: 278.78, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 282.69, colour: C.logs },
    parts: [
      { ring: [[5472.24, -614.08], [5473.75, -615.84], [5468.82, -620.08], [5465.6, -616.34], [5469.49, -612.98], [5471.27, -614.92]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [5471.13, 287.66, -618.76, 5470.8, 287.66, -618.38, 5474.46, 285.68, -615.89],
        [5472.29, 285.68, -613.37, 5474.46, 285.68, -615.89, 5471.31, 286.27, -614.22],
        [5474.46, 285.68, -615.89, 5470.8, 287.66, -618.38, 5471.31, 286.27, -614.22],
        [5470.8, 287.66, -618.38, 5467.57, 287.66, -614.64, 5471.31, 286.27, -614.22],
        [5471.31, 286.27, -614.22, 5467.57, 287.66, -614.64, 5469.53, 286.3, -612.29],
        [5469.53, 286.3, -612.29, 5467.57, 287.66, -614.64, 5467.25, 287.66, -614.26],
        [5467.25, 287.66, -614.26, 5467.57, 287.66, -614.64, 5464.89, 286.02, -616.29],
        [5464.89, 286.02, -616.29, 5467.57, 287.66, -614.64, 5468.77, 286.02, -620.79],
        [5467.57, 287.66, -614.64, 5470.8, 287.66, -618.38, 5468.77, 286.02, -620.79],
        [5470.8, 287.66, -618.38, 5471.13, 287.66, -618.76, 5468.77, 286.02, -620.79]
      ]
    }],
    outline: [[5472.24, -614.08], [5473.75, -615.84], [5468.82, -620.08], [5465.6, -616.34], [5469.49, -612.98], [5471.27, -614.92]],
    doors: [
      { on: [[5465.6, -616.34], [5469.49, -612.98]], s: 2.57, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[5469.09, -617.77, 288.56]]
  },
  {
    // A barn of 1900 at Flüelapassstrasse 6.1 (and 6.2 in the register) under a saddle roof (ridge 268.7; batch 1 of
    // 11/1781/1011, 97 m²) with a lean-to on its south-west side (batch 2, 21 m², no OpenStreetMap building). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot and a hay door are guessed.
    id: 'w328283673', name: 'the barn at Flüelapassstrasse 6.1',
    exclude: [{ x: 5512.4, z: -412.1, r: 3 }, { x: 5510.4, z: -406.2, r: 3 }],
    floor: 258.76, storey: 2.65, base: 257.71, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 261.41, colour: C.barn },
    winUpTo: 261.41,
    parts: [
      { ring: [[5508.89, -412.93], [5511.1, -415.31], [5516.15, -410.62], [5514.21, -408.54]], roof: 0 },
      { ring: [[5503.27, -406.36], [5508.77, -413.03], [5517.44, -405.88], [5511.94, -399.22]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [5508.4, 267.34, -412.57, 5508.77, 267.19, -413.03, 5508.3, 267.34, -412.66],
        [5508.3, 267.34, -412.66, 5508.77, 267.19, -413.03, 5511.08, 266.25, -415.67],
        [5508.77, 267.19, -413.03, 5508.89, 267.18, -412.93, 5511.08, 266.25, -415.67],
        [5508.89, 267.18, -412.93, 5514.21, 267.08, -408.54, 5511.08, 266.25, -415.67],
        [5511.08, 266.25, -415.67, 5514.21, 267.08, -408.54, 5516.5, 266.25, -410.64],
        [5514.21, 267.08, -408.54, 5514.41, 267.07, -408.38, 5516.5, 266.25, -410.64]
      ]
    }, {
      skin: 'slate',
      tris: [
        [5506.5, 268.72, -410.27, 5515.17, 268.72, -403.13, 5518.84, 266.98, -406.02],
        [5518.84, 266.98, -406.02, 5515.17, 268.72, -403.13, 5515.94, 268.72, -402.49],
        [5515.94, 268.72, -402.49, 5515.17, 268.72, -403.13, 5512.08, 266.03, -397.81],
        [5515.17, 268.72, -403.13, 5506.5, 268.72, -410.27, 5512.08, 266.03, -397.81],
        [5512.08, 266.03, -397.81, 5506.5, 268.72, -410.27, 5501.87, 266.03, -406.22],
        [5501.87, 266.03, -406.22, 5506.5, 268.72, -410.27, 5505.73, 268.72, -410.91],
        [5505.73, 268.72, -410.91, 5506.5, 268.72, -410.27, 5508.63, 266.98, -414.43],
        [5506.5, 268.72, -410.27, 5518.84, 266.98, -406.02, 5508.63, 266.98, -414.43]
      ]
    }],
    outline: [[5511.94, -399.22], [5517.44, -405.88], [5514.21, -408.54], [5516.15, -410.62], [5511.1, -415.31], [5508.89, -412.93], [5508.77, -413.03], [5503.27, -406.36]],
    doors: [
      { on: [[5508.77, -413.03], [5503.27, -406.36]], s: 4.32, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[5503.27, -406.36], [5511.94, -399.22]], s: 5.62, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An alp hut of 1950 at Flüelapassstrasse 6 (Alphütte in the register, one storey) under a saddle roof (ridge 268.2;
    // batch 0 of 11/1781/1011, 70 m²) beside the barn. No photograph shows it (Mapillary has no views here; no web search
    // for an unnamed building): a whitewashed ground floor under dark logs and green shutters are guessed.
    id: 'w328283674', name: 'the alp hut at Flüelapassstrasse 6',
    exclude: [{ x: 5520, z: -398.4, r: 3 }],
    floor: 259.86, storey: 3.2, base: 258.81, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 263.06, colour: C.logs },
    parts: [
      { ring: [[5519.45, -392.46], [5525.86, -398.36], [5520.4, -404.29], [5513.99, -398.39]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [5519.39, 266.2, -391.04, 5516.87, 268.24, -395.26, 5516.13, 268.24, -394.58],
        [5516.13, 268.24, -394.58, 5516.87, 268.24, -395.26, 5512.58, 266.58, -398.44],
        [5512.58, 266.58, -398.44, 5516.87, 268.24, -395.26, 5520.46, 266.58, -405.7],
        [5516.87, 268.24, -395.26, 5523.28, 268.24, -401.16, 5520.46, 266.58, -405.7],
        [5520.46, 266.58, -405.7, 5523.28, 268.24, -401.16, 5524.01, 268.24, -401.84],
        [5524.01, 268.24, -401.84, 5523.28, 268.24, -401.16, 5527.27, 266.2, -398.3],
        [5523.28, 268.24, -401.16, 5516.87, 268.24, -395.26, 5527.27, 266.2, -398.3],
        [5516.87, 268.24, -395.26, 5519.39, 266.2, -391.04, 5527.27, 266.2, -398.3]
      ]
    }],
    outline: [[5519.45, -392.46], [5525.86, -398.36], [5520.4, -404.29], [5513.99, -398.39]],
    doors: [
      { on: [[5513.99, -398.39], [5519.45, -392.46]], s: 4.03, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[5519.5, -396.46, 269.14]]
  },
  {
    // A stable of 2021 at Flüelapassstrasse 6a under a flat roof (280.5; batch 0 of 11/1781/1012, 167 m²) dug into the
    // slope. No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a concrete foot
    // under larch boards and a wide door are guessed.
    id: 'w1204931597', name: 'the stable at Flüelapassstrasse 6a',
    exclude: [{ x: 5536.9, z: -493.1, r: 3 }],
    floor: 272.07, storey: 2.71, base: 271.02, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 274.78, colour: C.larch },
    winUpTo: 274.78,
    parts: [
      { ring: [[5533.99, -483.68], [5543.65, -485.93], [5539.83, -502.37], [5530.18, -500.13]], top: 280.51 }
    ],
    roofs: [],
    outline: [[5533.99, -483.68], [5543.65, -485.93], [5539.83, -502.37], [5530.18, -500.13]],
    cornice: { out: 0.3, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[5530.18, -500.13], [5533.99, -483.68]], s: 8.44, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 at Flüelapassstrasse 8.1 under a saddle roof (ridge 277.3; batch 2 of 11/1782/1010, 154 m²) with a
    // lean-to on its west side (batch 0, 31 m²). No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): dark boards over a rubble foot and hay doors are guessed.
    id: 'w255807587', name: 'the barn at Flüelapassstrasse 8.1',
    exclude: [{ x: 5660.3, z: -224.8, r: 3 }, { x: 5655.1, z: -228.1, r: 3 }],
    floor: 266.28, storey: 2.81, base: 265.23, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 269.09, colour: C.barn },
    winUpTo: 269.09,
    parts: [
      { ring: [[5659.7, -234.27], [5667.99, -229.93], [5661.07, -215.16], [5652.6, -219.13]], roof: 0 },
      { ring: [[5655.81, -233.22], [5658.59, -231.92], [5654.34, -222.85], [5651.56, -224.15]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [5655.52, 277.33, -216.93, 5655.83, 277.33, -217.61, 5651.6, 275.81, -218.77],
        [5655.83, 277.33, -217.61, 5662.87, 277.33, -232.61, 5651.6, 275.81, -218.77],
        [5651.6, 275.81, -218.77, 5662.87, 277.33, -232.61, 5659.35, 275.81, -235.3],
        [5659.35, 275.81, -235.3, 5662.87, 277.33, -232.61, 5663.19, 277.33, -233.29],
        [5663.19, 277.33, -233.29, 5662.87, 277.33, -232.61, 5668.98, 274.79, -230.26],
        [5662.87, 277.33, -232.61, 5655.83, 277.33, -217.61, 5668.98, 274.79, -230.26],
        [5668.98, 274.79, -230.26, 5655.83, 277.33, -217.61, 5661.43, 274.79, -214.16],
        [5655.83, 277.33, -217.61, 5655.52, 277.33, -216.93, 5661.43, 274.79, -214.16]
      ]
    }, {
      skin: 'slate',
      tris: [
        [5658.59, 274.24, -231.92, 5655.81, 274.07, -233.22, 5658.27, 274.24, -231.24],
        [5654.34, 274.24, -222.85, 5654.66, 274.24, -223.53, 5651.56, 274.07, -224.15],
        [5654.66, 274.24, -223.53, 5658.27, 274.24, -231.24, 5651.56, 274.07, -224.15],
        [5658.27, 274.24, -231.24, 5655.81, 274.07, -233.22, 5651.56, 274.07, -224.15]
      ]
    }],
    outline: [[5652.6, -219.13], [5661.07, -215.16], [5667.99, -229.93], [5659.7, -234.27], [5658.6, -231.92], [5655.81, -233.22], [5651.56, -224.15], [5654.34, -222.85]],
    doors: [
      { on: [[5667.99, -229.93], [5659.7, -234.27]], s: 4.68, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[5661.07, -215.16], [5667.99, -229.93]], s: 8.16, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of 1950 at Flüelapassstrasse 8 (Einfamilienhaus in the register, two storeys) under a saddle roof (ridge
    // 276.8; batch 1 of 11/1782/1010, 76 m²) east of the barn. No photograph shows it (Mapillary has no views here; no web
    // search for an unnamed building): a whitewashed ground floor under dark logs, brown shutters and a carved balcony are
    // guessed.
    id: 'w255807613', name: 'the house at Flüelapassstrasse 8',
    exclude: [{ x: 5675.3, z: -227.9, r: 3 }],
    floor: 266.73, storey: 2.73, base: 265.68, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 272.19, colour: C.logs },
    parts: [
      { ring: [[5681.24, -225.92], [5674.64, -234.42], [5669.35, -229.76], [5675.92, -221.29]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [5678.47, 276.8, -223.5, 5671.88, 276.8, -231.99, 5668.32, 274.96, -229.86],
        [5668.32, 274.96, -229.86, 5671.88, 276.8, -231.99, 5671.42, 276.8, -232.59],
        [5671.42, 276.8, -232.59, 5671.88, 276.8, -231.99, 5674.74, 274.96, -235.51],
        [5674.74, 274.96, -235.51, 5671.88, 276.8, -231.99, 5682.27, 274.96, -225.82],
        [5671.88, 276.8, -231.99, 5678.47, 276.8, -223.5, 5682.27, 274.96, -225.82],
        [5682.27, 274.96, -225.82, 5678.47, 276.8, -223.5, 5678.93, 276.8, -222.91],
        [5678.93, 276.8, -222.91, 5678.47, 276.8, -223.5, 5675.82, 274.96, -220.2],
        [5678.47, 276.8, -223.5, 5668.32, 274.96, -229.86, 5675.82, 274.96, -220.2]
      ]
    }],
    outline: [[5681.24, -225.92], [5674.64, -234.42], [5669.35, -229.76], [5675.92, -221.29]],
    balconies: [
      { on: [[5669.35, -229.76], [5675.92, -221.29]], s0: 0.5, s1: 10, floors: [269.46, 272.19], depth: 1.1, rail: 'carved' },
      { on: [[5675.92, -221.29], [5681.24, -225.92]], s0: 0.5, s1: 6.5, floors: [269.46, 272.19], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[5674.64, -234.42], [5669.35, -229.76]], s: 3.52, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[5673.34, -228.65, 277.7]]
  },
  {
    // An alp hut at Flüelapassstrasse 10 (Alphütte in the register, one storey) under a saddle roof (ridge 310.6; batch 1
    // of 11/1784/1007, 119 m²) on a slope falling 5 m across it. No photograph shows it (Mapillary has no views here; no
    // web search for an unnamed building): grey logs over a rubble ground floor are guessed after the alp huts and stables
    // of the Flüela valley (grey weathered logs and boards on rubble feet, roofs of grey slabs).
    id: 'w255807600', name: 'the alp hut at Flüelapassstrasse 10',
    exclude: [{ x: 6074.5, z: 20.7, r: 3 }],
    floor: 299.24, storey: 3.02, base: 298.19, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 302.26, colour: C.greyLogs },
    winUpTo: 302.26,
    parts: [
      { ring: [[6075.56, 28.56], [6081.45, 16.07], [6073.44, 12.95], [6070.83, 18.47], [6069.31, 17.75], [6069.02, 18.36], [6070.29, 18.96], [6067.49, 24.77]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [6067.69, 308.33, 18.84, 6068.95, 308.77, 19.43, 6068.83, 308.33, 16.42],
        [6068.83, 308.33, 16.42, 6068.95, 308.77, 19.43, 6070.35, 308.86, 17.14],
        [6068.95, 308.77, 19.43, 6072, 310.63, 26.89, 6070.35, 308.86, 17.14],
        [6072, 310.63, 26.89, 6077.77, 310.63, 14.64, 6070.35, 308.86, 17.14],
        [6070.35, 308.86, 17.14, 6077.77, 310.63, 14.64, 6072.94, 308.86, 11.68],
        [6072.94, 308.86, 11.68, 6077.77, 310.63, 14.64, 6078.19, 310.63, 13.73],
        [6078.19, 310.63, 13.73, 6077.77, 310.63, 14.64, 6082.81, 308.29, 15.53],
        [6082.81, 308.29, 15.53, 6077.77, 310.63, 14.64, 6076.04, 308.29, 29.9],
        [6077.77, 310.63, 14.64, 6072, 310.63, 26.89, 6076.04, 308.29, 29.9],
        [6076.04, 308.29, 29.9, 6072, 310.63, 26.89, 6071.57, 310.63, 27.79],
        [6071.57, 310.63, 27.79, 6072, 310.63, 26.89, 6066.16, 308.75, 25.24],
        [6072, 310.63, 26.89, 6068.95, 308.77, 19.43, 6066.16, 308.75, 25.24]
      ]
    }],
    outline: [[6075.56, 28.56], [6081.45, 16.07], [6073.44, 12.95], [6070.83, 18.47], [6069.31, 17.75], [6069.02, 18.36], [6070.29, 18.96], [6067.49, 24.77]],
    doors: [
      { on: [[6081.45, 16.07], [6073.44, 12.95]], s: 4.3, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[6075.06, 18.27, 311.53]]
  },
  {
    // An alp hut of 1970 at Flüelamederweg 21 on the Flüelameder alp (Alp Hütte in the register, one storey) under a
    // saddle roof (ridge 707.5; batch 0 of 11/1784/1020, 68 m²). No photograph shows it (Mapillary has no views here; no
    // web search for an unnamed building): grey logs over a rubble ground floor are guessed after the alp huts and stables
    // of the Flüela valley (grey weathered logs and boards on rubble feet, roofs of grey slabs).
    id: 'w255811278', name: 'the alp hut at Flüelamederweg 21',
    exclude: [{ x: 6092.2, z: -1367.4, r: 3 }],
    floor: 699.07, storey: 3.22, base: 698.02, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 702.29, colour: C.greyLogs },
    winUpTo: 702.29,
    parts: [
      { ring: [[6091.66, -1361.53], [6097.99, -1366.99], [6092.66, -1373.18], [6086.32, -1367.72]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [6095.85, 707.54, -1370.63, 6095.28, 707.54, -1370.14, 6099.05, 705.59, -1366.92],
        [6099.05, 705.59, -1366.92, 6095.28, 707.54, -1370.14, 6091.58, 705.59, -1360.47],
        [6095.28, 707.54, -1370.14, 6088.94, 707.54, -1364.68, 6091.58, 705.59, -1360.47],
        [6091.58, 705.59, -1360.47, 6088.94, 707.54, -1364.68, 6088.38, 707.54, -1364.19],
        [6088.38, 707.54, -1364.19, 6088.94, 707.54, -1364.68, 6085.27, 705.57, -1367.8],
        [6085.27, 705.57, -1367.8, 6088.94, 707.54, -1364.68, 6092.74, 705.57, -1374.24],
        [6088.94, 707.54, -1364.68, 6095.28, 707.54, -1370.14, 6092.74, 705.57, -1374.24],
        [6095.28, 707.54, -1370.14, 6095.85, 707.54, -1370.63, 6092.74, 705.57, -1374.24]
      ]
    }],
    outline: [[6091.66, -1361.53], [6097.99, -1366.99], [6092.66, -1373.18], [6086.32, -1367.72]],
    doors: [
      { on: [[6091.66, -1361.53], [6097.99, -1366.99]], s: 4.18, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[6092.65, -1369.06, 708.44]]
  },
  {
    // A barn of 1900 at Flüelapassstrasse 14.1 under a saddle roof (ridge 304.4; batch 0 of 11/1784/1006, 75 m²), its
    // batch holding the lean-to on its west side too (OpenStreetMap's w1526290969, 17 m², in no list of the round). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot and a hay door are guessed after the alp huts and stables of the Flüela valley (grey weathered logs and boards
    // on rubble feet, roofs of grey slabs).
    id: 'w255807614', name: 'the barn at Flüelapassstrasse 14.1',
    exclude: [{ x: 6102, z: 88, r: 3 }],
    floor: 294.74, storey: 2.65, base: 293.69, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w1526290969'],
    timber: { from: 297.39, colour: C.greyLogs },
    winUpTo: 297.39,
    parts: [
      { ring: [[6096.03, 89.66], [6098.65, 87.99], [6097.4, 86.03], [6103.77, 81.96], [6107.91, 88.43], [6098.9, 94.16]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [6098.4, 300.7, 88.15, 6098.13, 300.7, 87.73, 6098.23, 300.65, 88.26],
        [6098.13, 300.7, 87.73, 6095.34, 299.86, 89.51, 6098.23, 300.65, 88.26],
        [6095.34, 299.86, 89.51, 6098.75, 299.86, 94.85, 6098.23, 300.65, 88.26],
        [6098.23, 300.65, 88.26, 6098.75, 299.86, 94.85, 6101.11, 300.65, 92.77],
        [6101.28, 300.7, 92.66, 6101.11, 300.65, 92.77, 6101.54, 300.7, 93.07],
        [6101.11, 300.65, 92.77, 6098.75, 299.86, 94.85, 6101.54, 300.7, 93.07],
        [6106.28, 304.38, 84.95, 6105.86, 304.38, 85.22, 6108.6, 302.64, 88.58],
        [6101.38, 302.64, 93.19, 6108.6, 302.64, 88.58, 6101.11, 302.84, 92.77],
        [6108.6, 302.64, 88.58, 6105.86, 304.38, 85.22, 6101.11, 302.84, 92.77],
        [6101.11, 302.84, 92.77, 6105.86, 304.38, 85.22, 6099.06, 304.38, 89.56],
        [6099.06, 304.38, 89.56, 6105.86, 304.38, 85.22, 6098.23, 303.8, 88.26],
        [6096.71, 302.75, 85.88, 6098.23, 303.8, 88.26, 6103.93, 302.75, 81.27],
        [6098.23, 303.8, 88.26, 6105.86, 304.38, 85.22, 6103.93, 302.75, 81.27],
        [6105.86, 304.38, 85.22, 6106.28, 304.38, 84.95, 6103.93, 302.75, 81.27]
      ]
    }],
    steps: [
      [6101.11, 302.84, 92.77, 6099.06, 304.38, 89.56, 6101.11, 300.65, 92.77],
      [6101.11, 300.65, 92.77, 6099.06, 304.38, 89.56, 6098.23, 300.65, 88.26],
      [6099.06, 304.38, 89.56, 6098.23, 303.8, 88.26, 6098.23, 300.65, 88.26]
    ],
    outline: [[6096.03, 89.66], [6098.65, 87.99], [6097.4, 86.03], [6103.77, 81.96], [6107.91, 88.43], [6098.9, 94.16]],
    doors: [
      { on: [[6107.91, 88.43], [6103.77, 81.96]], s: 3.84, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[6098.9, 94.16], [6107.91, 88.43]], s: 5.34, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The long alp stable of 1910 at Flüelamederweg 23.1 on the Flüelameder alp under a saddle roof (ridge 705.3; batch 1
    // of 11/1784/1020, 475 m², 42 m long) with a small shed at its east end (batch 0 of 11/1784/1019, 16 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): grey boards over a rubble
    // foot and hay doors are guessed after the alp huts and stables of the Flüela valley (grey weathered logs and boards
    // on rubble feet, roofs of grey slabs).
    id: 'w255811275', name: 'the alp stable at Flüelamederweg 23.1',
    exclude: [{ x: 6118.8, z: -1310.9, r: 3 }, { x: 6105.3, z: -1330.2, r: 3 }],
    floor: 696.07, storey: 2.84, base: 695.02, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 698.91, colour: C.greyLogs },
    winUpTo: 698.91,
    parts: [
      { ring: [[6118.72, -1313.85], [6121.44, -1310.84], [6118.55, -1308.23], [6115.82, -1311.24]], roof: 0 },
      { ring: [[6123.56, -1318.24], [6095.25, -1349.55], [6086.91, -1342], [6115.22, -1310.69]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [6122.15, 701.12, -1310.81, 6120.16, 703.04, -1309.69, 6120.5, 703.04, -1309.32],
        [6120.5, 703.04, -1309.32, 6120.16, 703.04, -1309.69, 6118.51, 701.12, -1307.52],
        [6115.45, 701.12, -1310.91, 6118.51, 701.12, -1307.52, 6115.82, 701.48, -1311.24],
        [6118.51, 701.12, -1307.52, 6120.16, 703.04, -1309.69, 6115.82, 701.48, -1311.24],
        [6115.82, 701.48, -1311.24, 6120.16, 703.04, -1309.69, 6117.44, 703.04, -1312.7],
        [6117.44, 703.04, -1312.7, 6120.16, 703.04, -1309.69, 6118.72, 701.55, -1313.85],
        [6120.16, 703.04, -1309.69, 6122.15, 701.12, -1310.81, 6118.72, 701.55, -1313.85],
        [6118.72, 701.55, -1313.85, 6122.15, 701.12, -1310.81, 6119.09, 701.12, -1314.19]
      ]
    }, {
      skin: 'slate',
      tris: [
        [6119.47, 705.25, -1314.54, 6091.16, 705.25, -1345.85, 6086.2, 701.86, -1342.04],
        [6086.2, 701.86, -1342.04, 6091.16, 705.25, -1345.85, 6090.82, 705.25, -1346.22],
        [6090.82, 705.25, -1346.22, 6091.16, 705.25, -1345.85, 6095.29, 701.82, -1350.26],
        [6095.29, 701.82, -1350.26, 6091.16, 705.25, -1345.85, 6124.27, 701.82, -1318.2],
        [6091.16, 705.25, -1345.85, 6119.47, 705.25, -1314.54, 6124.27, 701.82, -1318.2],
        [6124.27, 701.82, -1318.2, 6119.47, 705.25, -1314.54, 6119.81, 705.25, -1314.17],
        [6119.81, 705.25, -1314.17, 6119.47, 705.25, -1314.54, 6115.18, 701.86, -1309.99],
        [6119.47, 705.25, -1314.54, 6086.2, 701.86, -1342.04, 6115.18, 701.86, -1309.99]
      ]
    }],
    outline: [[6123.56, -1318.24], [6095.25, -1349.55], [6086.91, -1342], [6115.22, -1310.69], [6115.82, -1311.24], [6118.55, -1308.23], [6121.44, -1310.84], [6118.72, -1313.85]],
    doors: [
      { on: [[6118.55, -1308.23], [6121.44, -1310.84]], s: 1.95, w: 2.99, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[6123.56, -1318.24], [6095.25, -1349.55]], s: 7.04, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[6123.56, -1318.24], [6095.25, -1349.55]], s: 21.11, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[6123.56, -1318.24], [6095.25, -1349.55]], s: 35.18, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 at Flüelapassstrasse 12.1 under a saddle roof (ridge 310.0; batch 0 of 11/1784/1007, 85 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot and a hay door are guessed after the alp huts and stables of the Flüela valley (grey weathered logs and boards
    // on rubble feet, roofs of grey slabs).
    id: 'w255807612', name: 'the barn at Flüelapassstrasse 12.1',
    exclude: [{ x: 6124.8, z: 76.5, r: 3 }],
    floor: 299.56, storey: 2.8, base: 298.51, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 302.36, colour: C.barn },
    winUpTo: 302.36,
    parts: [
      { ring: [[6124.07, 83.07], [6131.33, 76.79], [6125.55, 70.11], [6118.29, 76.38]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [6123.96, 307.94, 84.48, 6121.18, 310.03, 79.72, 6120.42, 310.03, 80.38],
        [6120.42, 310.03, 80.38, 6121.18, 310.03, 79.72, 6116.88, 308.07, 76.28],
        [6121.18, 310.03, 79.72, 6128.44, 310.03, 73.45, 6116.88, 308.07, 76.28],
        [6116.88, 308.07, 76.28, 6128.44, 310.03, 73.45, 6125.65, 308.07, 68.7],
        [6125.65, 308.07, 68.7, 6128.44, 310.03, 73.45, 6129.2, 310.03, 72.8],
        [6129.2, 310.03, 72.8, 6128.44, 310.03, 73.45, 6132.74, 307.94, 76.9],
        [6128.44, 310.03, 73.45, 6121.18, 310.03, 79.72, 6132.74, 307.94, 76.9],
        [6121.18, 310.03, 79.72, 6123.96, 307.94, 84.48, 6132.74, 307.94, 76.9]
      ]
    }],
    outline: [[6124.07, 83.07], [6131.33, 76.79], [6125.55, 70.11], [6118.29, 76.38]],
    doors: [
      { on: [[6125.55, 70.11], [6118.29, 76.38]], s: 4.8, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[6124.07, 83.07], [6131.33, 76.79]], s: 4.8, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A farmhouse of 1900 at Flüelapassstrasse 31 (Alphütte in the register, two storeys) under a saddle roof (ridge
    // 395.1; batch 2 of 11/1785/1008, 107 m²). No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): a whitewashed ground floor under dark logs, green shutters and a carved balcony are guessed after
    // the alp huts and stables of the Flüela valley (grey weathered logs and boards on rubble feet, roofs of grey slabs).
    id: 'w255817290', name: 'the farmhouse at Flüelapassstrasse 31',
    exclude: [{ x: 6232.5, z: -115.4, r: 3 }],
    floor: 386.27, storey: 3.3, base: 385.22, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 389.57, colour: C.logs },
    parts: [
      { ring: [[6235.86, -111.47], [6239.21, -118.92], [6231, -122.62], [6225.82, -111.13], [6232.6, -108.07], [6234.41, -112.12]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [6228.9, 395.15, -108.92, 6229.21, 395.15, -109.6, 6224.83, 393.85, -110.75],
        [6224.83, 393.85, -110.75, 6229.21, 395.15, -109.6, 6230.62, 393.85, -123.61],
        [6229.21, 395.15, -109.6, 6234.38, 395.15, -121.09, 6230.62, 393.85, -123.61],
        [6230.62, 393.85, -123.61, 6234.38, 395.15, -121.09, 6234.69, 395.15, -121.78],
        [6234.69, 395.15, -121.78, 6234.38, 395.15, -121.09, 6240.2, 393.37, -119.29],
        [6236.23, 393.37, -110.48, 6240.2, 393.37, -119.29, 6234.79, 393.84, -111.13],
        [6240.2, 393.37, -119.29, 6234.38, 395.15, -121.09, 6234.79, 393.84, -111.13],
        [6234.38, 395.15, -121.09, 6229.21, 395.15, -109.6, 6234.79, 393.84, -111.13],
        [6234.79, 393.84, -111.13, 6229.21, 395.15, -109.6, 6232.97, 393.84, -107.08],
        [6229.21, 395.15, -109.6, 6228.9, 395.15, -108.92, 6232.97, 393.84, -107.08]
      ]
    }],
    outline: [[6235.86, -111.47], [6239.21, -118.92], [6231, -122.62], [6225.82, -111.13], [6232.6, -108.07], [6234.41, -112.12]],
    balconies: [
      { on: [[6225.82, -111.13], [6232.6, -108.07]], s0: 0.5, s1: 6.75, floors: [389.57], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[6235.86, -111.47], [6239.21, -118.92]], s: 4.08, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[6231.75, -113.05, 396.05]]
  },
  {
    // A barn of 1900 at Flüelapassstrasse 31.1 under a saddle roof (ridge 394.6; batch 1 of 11/1785/1008, 68 m²) and the
    // shed on its east side (batch 3, 19 m², no OpenStreetMap building). No photograph shows it (Mapillary has no views
    // here; no web search for an unnamed building): dark boards over a rubble foot and a hay door are guessed.
    id: 'w255817340', name: 'the barn at Flüelapassstrasse 31.1',
    exclude: [{ x: 6253.6, z: -112.3, r: 3 }, { x: 6247, z: -112.5, r: 3 }],
    floor: 385.63, storey: 3.3, base: 384.58, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 388.93, colour: C.greyLogs },
    winUpTo: 388.93,
    parts: [
      { ring: [[6251.49, -109.46], [6255.88, -110.22], [6255.06, -114.96], [6251.5, -114.34]], roof: 0 },
      { ring: [[6251.49, -108.71], [6242.48, -108.72], [6242.49, -116.29], [6251.5, -116.28]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [6251.49, 391.65, -109.46, 6255.88, 390.82, -110.22, 6251.49, 391.63, -109.97],
        [6251.49, 391.63, -109.97, 6255.88, 390.82, -110.22, 6251.5, 391.56, -112.23],
        [6255.88, 390.82, -110.22, 6255.06, 390.82, -114.96, 6251.5, 391.56, -112.23],
        [6251.5, 391.56, -112.23, 6255.06, 390.82, -114.96, 6251.5, 391.51, -113.84],
        [6251.5, 391.51, -113.84, 6255.06, 390.82, -114.96, 6251.5, 391.49, -114.34]
      ]
    }, {
      skin: 'slate',
      tris: [
        [6242.49, 394.55, -112.37, 6251.5, 394.55, -112.36, 6252, 393, -116.78],
        [6252, 393, -116.78, 6251.5, 394.55, -112.36, 6251.99, 394.55, -112.36],
        [6251.99, 394.55, -112.36, 6251.5, 394.55, -112.36, 6251.99, 393.02, -108.21],
        [6251.5, 394.55, -112.36, 6242.49, 394.55, -112.37, 6251.99, 393.02, -108.21],
        [6251.99, 393.02, -108.21, 6242.49, 394.55, -112.37, 6241.98, 393.02, -108.22],
        [6241.98, 393.02, -108.22, 6242.49, 394.55, -112.37, 6241.99, 394.55, -112.37],
        [6241.99, 394.55, -112.37, 6242.49, 394.55, -112.37, 6241.99, 393, -116.79],
        [6242.49, 394.55, -112.37, 6252, 393, -116.78, 6241.99, 393, -116.79]
      ]
    }],
    outline: [[6251.5, -116.28], [6242.49, -116.29], [6242.48, -108.72], [6251.49, -108.71], [6251.49, -109.46], [6255.88, -110.22], [6255.06, -114.96], [6251.5, -114.34]],
    doors: [
      { on: [[6251.49, -109.46], [6255.88, -110.22]], s: 2.23, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[6251.5, -116.28], [6242.49, -116.29]], s: 4.51, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable of 1939 at Flüelapassstrasse 31.2 under a saddle roof (ridge 391.8; batch 4 of 11/1785/1008, 171 m²) and
    // the shed on its south side (batch 0, 23 m², no OpenStreetMap building). No photograph shows it (Mapillary has no
    // views here; no web search for an unnamed building): dark boards over a rubble foot and hay doors are guessed.
    id: 'w255817314', name: 'the stable at Flüelapassstrasse 31.2',
    exclude: [{ x: 6251.4, z: -76.6, r: 3 }, { x: 6255.3, z: -85.4, r: 3 }],
    floor: 378.55, storey: 2.65, base: 377.5, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 381.2, colour: C.barn },
    winUpTo: 381.2,
    parts: [
      { ring: [[6258.98, -82.18], [6254.53, -67.69], [6243.75, -71], [6248.2, -85.49]], roof: 0 },
      { ring: [[6251.88, -84.36], [6257.48, -82.64], [6258.64, -86.42], [6253.04, -88.14]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [6247.87, 389.11, -86.11, 6253.53, 391.77, -83.85, 6253.67, 391.77, -84.33],
        [6253.67, 391.77, -84.33, 6253.53, 391.77, -83.85, 6259.61, 389.39, -82.51],
        [6253.53, 391.77, -83.85, 6249.07, 391.77, -69.36, 6259.61, 389.39, -82.51],
        [6259.61, 389.39, -82.51, 6249.07, 391.77, -69.36, 6254.86, 389.39, -67.06],
        [6254.86, 389.39, -67.06, 6249.07, 391.77, -69.36, 6248.92, 391.77, -68.89],
        [6248.92, 391.77, -68.89, 6249.07, 391.77, -69.36, 6243.12, 389.11, -70.67],
        [6249.07, 391.77, -69.36, 6253.53, 391.77, -83.85, 6243.12, 389.11, -70.67],
        [6253.53, 391.77, -83.85, 6247.87, 389.11, -86.11, 6243.12, 389.11, -70.67]
      ]
    }, {
      skin: 'slate',
      tris: [
        [6251.88, 387.1, -84.36, 6252.36, 387.1, -84.21, 6253.04, 386.52, -88.14],
        [6253.04, 386.52, -88.14, 6252.36, 387.1, -84.21, 6258.64, 386.52, -86.42],
        [6252.36, 387.1, -84.21, 6257, 387.1, -82.78, 6258.64, 386.52, -86.42],
        [6257, 387.1, -82.78, 6257.48, 387.1, -82.64, 6258.64, 386.52, -86.42]
      ]
    }],
    outline: [[6248.2, -85.49], [6243.75, -71], [6254.53, -67.69], [6258.98, -82.18], [6257.48, -82.64], [6258.64, -86.42], [6253.04, -88.14], [6251.88, -84.36]],
    doors: [
      { on: [[6258.64, -86.42], [6253.04, -88.14]], s: 2.93, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[6254.53, -67.69], [6258.98, -82.18]], s: 7.58, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable of 2009 at Flüelapassstrasse 31a (one storey in the register; three OpenStreetMap buildings, this one and
    // w1526290972 and w1526290971, the same address in the register) on the slope above the pass road: its hall under a
    // hipped roof (ridge 345.5; batches 0 of 11/1786/1006 and 0 of 11/1785/1006) and its long wing under a saddle roof
    // (ridge 347.5; batch 1 of 11/1786/1006, 95 m², over both of the other footprints). No photograph shows it (Mapillary
    // has no views here; no web search for an unnamed building): a concrete foot under larch boards and a wide door are
    // guessed.
    id: 'w328283670', name: 'the stable at Flüelapassstrasse 31a',
    exclude: [{ x: 6335.7, z: 114.7, r: 3 }, { x: 6342.6, z: 113.5, r: 3 }, { x: 6349.8, z: 109.7, r: 3 }],
    floor: 332.82, storey: 3.11, base: 331.77, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w1526290972', 'w1526290971'],
    timber: { from: 335.93, colour: C.larch },
    winUpTo: 335.93,
    parts: [
      { ring: [[6335.13, 109.12], [6340.16, 112.08], [6336.86, 117.67], [6339.24, 119.08], [6338.55, 120.25], [6331.15, 115.88]], roof: 0 },
      { ring: [[6349.03, 112.78], [6343.74, 121.74], [6336.86, 117.67], [6342.21, 108.61]], roof: 1 },
      { ring: [[6354.7, 116.29], [6357.88, 110.89], [6344.85, 103.2], [6341.66, 108.59]], roof: 2 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [6340.16, 342.7, 112.08, 6335.13, 341.71, 109.12, 6339.65, 342.7, 112.95],
        [6339.65, 342.7, 112.95, 6335.13, 341.71, 109.12, 6336.86, 342.7, 117.67],
        [6335.13, 341.71, 109.12, 6331.15, 341.71, 115.88, 6336.86, 342.7, 117.67],
        [6331.15, 341.71, 115.88, 6338.55, 343.17, 120.25, 6336.86, 342.7, 117.67],
        [6336.86, 342.7, 117.67, 6338.55, 343.17, 120.25, 6338.38, 343, 118.57],
        [6338.38, 343, 118.57, 6338.55, 343.17, 120.25, 6339.24, 343.17, 119.08]
      ]
    }, {
      skin: 'roof',
      tris: [
        [6337.95, 343.77, 115.83, 6340.01, 345.52, 119.54, 6346.96, 345.53, 107.77],
        [6346.96, 345.53, 107.77, 6340.01, 345.52, 119.54, 6344.63, 343.71, 120.23],
        [6349.82, 343.19, 113.41, 6344.63, 343.71, 120.23, 6344.09, 343.29, 123.11],
        [6344.09, 343.29, 123.11, 6344.63, 343.71, 120.23, 6339.51, 345.52, 120.4],
        [6344.63, 343.71, 120.23, 6340.01, 345.52, 119.54, 6339.51, 345.52, 120.4],
        [6339.51, 345.52, 120.4, 6340.01, 345.52, 119.54, 6335.49, 343.29, 118.03],
        [6340.01, 345.52, 119.54, 6337.95, 343.77, 115.83, 6335.49, 343.29, 118.03],
        [6344.29, 343.14, 104.13, 6343.85, 343.14, 103.87, 6344.19, 343.41, 104.3],
        [6344.19, 343.41, 104.3, 6343.85, 343.14, 103.87, 6341.66, 343.46, 108.59],
        [6343.85, 343.14, 103.87, 6335.49, 343.29, 118.03, 6341.66, 343.46, 108.59],
        [6335.49, 343.29, 118.03, 6337.95, 343.77, 115.83, 6341.66, 343.46, 108.59],
        [6341.66, 343.46, 108.59, 6337.95, 343.77, 115.83, 6341.83, 343.56, 108.69],
        [6341.83, 343.56, 108.69, 6337.95, 343.77, 115.83, 6342.21, 343.7, 108.61],
        [6337.95, 343.77, 115.83, 6346.96, 345.53, 107.77, 6342.21, 343.7, 108.61],
        [6342.21, 343.7, 108.61, 6346.96, 345.53, 107.77, 6346.85, 345.44, 107.62],
        [6346.85, 345.44, 107.62, 6346.96, 345.53, 107.77, 6347.17, 345.44, 107.81],
        [6347.17, 345.44, 107.81, 6346.96, 345.53, 107.77, 6349.03, 343.64, 112.78],
        [6346.96, 345.53, 107.77, 6344.63, 343.71, 120.23, 6349.03, 343.64, 112.78],
        [6349.03, 343.64, 112.78, 6344.63, 343.71, 120.23, 6349.11, 343.56, 112.99],
        [6344.63, 343.71, 120.23, 6349.82, 343.19, 113.41, 6349.11, 343.56, 112.99]
      ]
    }, {
      skin: 'roof',
      tris: [
        [6342.57, 347.52, 105.08, 6343.43, 347.52, 105.59, 6344.49, 345.1, 101.83],
        [6344.49, 345.1, 101.83, 6343.43, 347.52, 105.59, 6359.25, 345.1, 110.54],
        [6343.43, 347.52, 105.59, 6356.47, 347.52, 113.29, 6359.25, 345.1, 110.54],
        [6359.25, 345.1, 110.54, 6356.47, 347.52, 113.29, 6357.33, 347.52, 113.8],
        [6357.33, 347.52, 113.8, 6356.47, 347.52, 113.29, 6355.05, 345.08, 117.66],
        [6348.45, 345.08, 113.76, 6355.05, 345.08, 117.66, 6348.96, 345.63, 112.9],
        [6348.96, 345.63, 112.9, 6355.05, 345.08, 117.66, 6349.03, 345.7, 112.78],
        [6355.05, 345.08, 117.66, 6356.47, 347.52, 113.29, 6349.03, 345.7, 112.78],
        [6349.03, 345.7, 112.78, 6356.47, 347.52, 113.29, 6347.17, 347.51, 107.81],
        [6356.47, 347.52, 113.29, 6343.43, 347.52, 105.59, 6347.17, 347.51, 107.81],
        [6346.85, 347.51, 107.62, 6343.43, 347.52, 105.59, 6342.21, 345.77, 108.61],
        [6343.43, 347.52, 105.59, 6342.57, 347.52, 105.08, 6342.21, 345.77, 108.61],
        [6341.56, 345.08, 109.7, 6342.07, 345.63, 108.84, 6340.29, 345.08, 108.95],
        [6342.07, 345.63, 108.84, 6342.21, 345.77, 108.61, 6340.29, 345.08, 108.95],
        [6342.21, 345.77, 108.61, 6342.57, 347.52, 105.08, 6340.29, 345.08, 108.95]
      ]
    }],
    outline: [[6354.7, 116.29], [6357.88, 110.89], [6344.85, 103.2], [6341.66, 108.59], [6342.08, 108.84], [6340.16, 112.08], [6335.13, 109.12], [6331.15, 115.88], [6338.55, 120.25], [6339.24, 119.08], [6343.74, 121.74], [6348.96, 112.9]],
    doors: [
      { on: [[6331.15, 115.88], [6338.55, 120.25]], s: 4.3, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[6357.88, 110.89], [6344.85, 103.2]], s: 7.57, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The hall of 1910 at Flüelapassstrasse 33.1 west of the inn under a saddle roof (ridge 395.0; batch 1 of
    // 11/1789/1000, 212 m²). Two aerial photographs of the Gasthaus zum Tschuggen (sure) show it from the south-west:
    // white render, a row of large dark windows under the eaves and dark boards in its east gable, a dark grey roof; the
    // garage doors at the ground are guessed.
    id: 'w177950624', name: 'the hall west of the Gasthaus zum Tschuggen',
    exclude: [{ x: 6892.1, z: 763.9, r: 3 }],
    floor: 380.91, storey: 2.71, base: 379.86, colour: C.white, shutters: SHUTTERS.dark, bay: 1.4, plinth: 0.35,
    timber: { from: 392.05, colour: C.barn },
    winUpTo: 386.33,
    parts: [
      { ring: [[6883.38, 770.08], [6900.98, 769.89], [6900.85, 757.85], [6883.25, 758.04]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [6901.91, 395.02, 763.84, 6900.91, 395.02, 763.86, 6901.99, 391.63, 770.88],
        [6900.91, 395.02, 763.86, 6883.32, 395.02, 764.05, 6901.99, 391.63, 770.88],
        [6901.99, 391.63, 770.88, 6883.32, 395.02, 764.05, 6882.39, 391.63, 771.09],
        [6882.39, 391.63, 771.09, 6883.32, 395.02, 764.05, 6882.32, 395.02, 764.06],
        [6882.32, 395.02, 764.06, 6883.32, 395.02, 764.05, 6882.24, 391.63, 757.05],
        [6882.24, 391.63, 757.05, 6883.32, 395.02, 764.05, 6901.83, 391.63, 756.84],
        [6883.32, 395.02, 764.05, 6900.91, 395.02, 763.86, 6901.83, 391.63, 756.84],
        [6900.91, 395.02, 763.86, 6901.91, 395.02, 763.84, 6901.83, 391.63, 756.84]
      ]
    }],
    outline: [[6883.38, 770.08], [6900.98, 769.89], [6900.85, 757.85], [6883.25, 758.04]],
    doors: [
      { on: [[6900.98, 769.89], [6900.85, 757.85]], s: 2.01, w: 3, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[6900.98, 769.89], [6900.85, 757.85]], s: 6.02, w: 3, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[6900.98, 769.89], [6900.85, 757.85]], s: 10.03, w: 3, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // The Gasthaus zum Tschuggen at Flüelapassstrasse 33, an inn of 1910 (three storeys in the register) under a saddle
    // roof (ridge 393.6; batch 0 of 11/1789/1000, 180 m²). Photographs found by the web search for the Gasthaus zum
    // Tschuggen (sure: its name over the door) show its west front to the car park and the road: pale pink render with
    // grey sgraffito quoins and friezes, dark brown shutters, three storeys, the arched door of red-brown boards right of
    // the middle and "GASTHAUS zum TSCHUGGEN" in grey letters beside it, a dark roof; and (the aerial views and one from
    // the north) its north gable with four rows of windows. Its name (drawn over the door, where the windows leave room),
    // a frieze under the top storey and the door are taken from them; the sgraffito quoins are left out; the east side is
    // guessed.
    id: 'w177950623', name: 'the Gasthaus zum Tschuggen',
    exclude: [{ x: 6918.7, z: 759, r: 3 }],
    floor: 379.7, storey: 3.08, base: 377.4, colour: C.palePink, shutters: SHUTTERS.brown, bay: 1.15, plinth: 0.35,
    parts: [
      { ring: [[6923.07, 763.15], [6926.49, 753.1], [6916.06, 749.55], [6910.78, 765.05], [6920.92, 768.5]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [6915.69, 393.59, 766.72, 6920.97, 393.59, 751.22, 6915.59, 389.32, 748.6],
        [6915.59, 389.32, 748.6, 6920.97, 393.59, 751.22, 6921.21, 393.59, 750.51],
        [6921.21, 393.59, 750.51, 6920.97, 393.59, 751.22, 6927.45, 389.32, 752.63],
        [6927.45, 389.32, 752.63, 6920.97, 393.59, 751.22, 6923.97, 389.32, 762.84],
        [6923.97, 389.32, 762.84, 6920.97, 393.59, 751.22, 6923.07, 389.81, 763.15],
        [6923.07, 389.81, 763.15, 6920.97, 393.59, 751.22, 6919.12, 391.95, 764.48],
        [6920.97, 393.59, 751.22, 6915.69, 393.59, 766.72, 6919.12, 391.95, 764.48],
        [6919.12, 391.95, 764.48, 6915.69, 393.59, 766.72, 6920.92, 390.01, 768.5],
        [6921.34, 389.56, 769.44, 6920.92, 390.01, 768.5, 6915.45, 393.59, 767.43],
        [6920.92, 390.01, 768.5, 6915.69, 393.59, 766.72, 6915.45, 393.59, 767.43],
        [6915.45, 393.59, 767.43, 6915.69, 393.59, 766.72, 6909.83, 389.32, 765.52],
        [6915.69, 393.59, 766.72, 6915.59, 389.32, 748.6, 6909.83, 389.32, 765.52]
      ]
    }],
    outline: [[6923.07, 763.15], [6926.49, 753.1], [6916.06, 749.55], [6910.78, 765.05], [6920.92, 768.5]],
    doors: [
      { on: [[6916.06, 749.55], [6910.78, 765.05]], s: 11.28, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[6918.34, 756.14, 394.49]],
    letters: [
      { on: [[6916.06, 749.55], [6910.78, 765.05]], s: 11.28, w: 3.2, y0: 382.5, y1: 383.5, o: 0.04, key: 'tschuggen' },
      { on: [[6916.06, 749.55], [6910.78, 765.05]], s: 8.18, w: 15.6, y0: 385.6, y1: 386.05, o: 0.035, key: 'frieze' }
    ]
  },
  {
    // The long wing south-east of the Gasthaus zum Tschuggen (no address in the register, OpenStreetMap's w1526290974)
    // under a saddle roof (ridge 393.6; batch 3 of 11/1789/1000, 226 m²): stables, rooms and the hay barn. A photograph
    // from the north (fairly sure: the inn's gable beside it, the hairpin of the road) shows white render with small
    // windows and a door at the ground, dark boards under the eaves and a barn's gable of red-brown boards at its east
    // end; the boards are drawn over the upper storey all along, the south side is guessed.
    id: 'w1526290974', name: 'the barn wing of the Gasthaus zum Tschuggen',
    exclude: [{ x: 6930.1, z: 771.1, r: 3 }],
    floor: 380.25, storey: 3.23, base: 379.2, colour: C.white, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 383.48, colour: C.larch },
    winUpTo: 383.48,
    parts: [
      { ring: [[6923.58, 761.65], [6943.75, 772.23], [6939.49, 780.33], [6916.27, 768.14], [6916.81, 767.1]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [6944.76, 389.76, 771.92, 6941.61, 393.55, 776.29, 6942.28, 393.55, 776.64],
        [6942.28, 393.55, 776.64, 6941.61, 393.55, 776.29, 6939.81, 389.76, 781.34],
        [6916.1, 391.05, 766.86, 6915.26, 389.76, 768.45, 6916.81, 391.13, 767.1],
        [6916.81, 391.13, 767.1, 6915.26, 389.76, 768.45, 6920.92, 391.61, 768.5],
        [6915.26, 389.76, 768.45, 6939.81, 389.76, 781.34, 6920.92, 391.61, 768.5],
        [6939.81, 389.76, 781.34, 6941.61, 393.55, 776.29, 6920.92, 391.61, 768.5],
        [6920.92, 391.61, 768.5, 6941.61, 393.55, 776.29, 6919.12, 393.55, 764.48],
        [6919.12, 393.55, 764.48, 6941.61, 393.55, 776.29, 6923.07, 391.4, 763.15],
        [6941.61, 393.55, 776.29, 6944.76, 389.76, 771.92, 6923.07, 391.4, 763.15],
        [6923.07, 391.4, 763.15, 6944.76, 389.76, 771.92, 6923.58, 390.29, 761.65],
        [6923.58, 390.29, 761.65, 6944.76, 389.76, 771.92, 6923.83, 389.76, 760.93]
      ]
    }],
    outline: [[6923.58, 761.65], [6943.75, 772.23], [6939.49, 780.33], [6916.27, 768.14], [6916.81, 767.1]],
    doors: [
      { on: [[6916.27, 768.14], [6939.49, 780.33]], s: 13.11, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The Tschuggen chapel Maria zum Schnee at Flüelapassstrasse 33a (1887 in the register; built 1870 as the region's
    // first Catholic church, a pilgrims' chapel; its stained glass by Peter Schmid): its nave under a saddle roof (ridge
    // 390.7) with the polygonal choir to the east-north-east (batch 2 of 11/1789/1000, 51 m²), its front to the road.
    // Seven photographs found by the web search for the Tschuggenkapelle (sure: the chapel of the parish of Davos on its
    // stone terrace, the Gasthaus beside it) show the west front with the pointed door, the round window over it and the
    // steps up from the road, both long sides with two pointed windows each, the choir: cream-white render over a grey
    // rough plinth, the terrace's dry-stone wall under it, a roof of silver-grey diamond slates and the ridge turret over
    // the choir (a grey metal foot, a belfry of dark weathered boards with a louvred opening and a gable on each side, a
    // dark spire, a gilt cross). The walls stand on the ground the terrain model has, which falls to the road under the
    // terrace: the terrace's stone is drawn along their foot up to the door's sill, a landing and steps lead down from the
    // door to the ground. The turret, the spire, the windows, the door and the steps are js/tschuggen.js's own (the engine
    // has no pointed windows).
    id: 'w129090481', name: 'the chapel Maria zum Schnee',
    exclude: [{ x: 7001.4, z: 719.9, r: 3 }],
    floor: 380.88, storey: 2.65, base: 379.83, colour: C.offWhite, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    bands: [[382.2, C.rubble], [382.9, C.plinthGrey]],
    parts: [
      { ring: [[6997.51, 723.63], [7005.46, 720.91], [7007, 718.91], [7006.18, 716.89], [7003.42, 716.1], [6995.82, 718.69]], roof: 0, closed: true }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [6996.63, 390.67, 721.06, 7004.79, 390.67, 718.18, 7003.84, 388.9, 716.22],
        [7003.84, 388.9, 716.22, 7004.79, 390.67, 718.18, 7006.12, 388.9, 716.87],
        [7006.12, 388.9, 716.87, 7004.79, 390.67, 718.18, 7006.95, 388.85, 718.77],
        [7006.95, 388.85, 718.77, 7004.79, 390.67, 718.18, 7005.63, 388.74, 720.69],
        [7004.79, 390.67, 718.18, 6996.63, 390.67, 721.06, 7005.63, 388.74, 720.69],
        [7005.63, 388.74, 720.69, 6996.63, 390.67, 721.06, 7005.91, 388.08, 721.55],
        [6996.63, 390.67, 721.06, 6996.12, 390.67, 721.24, 7005.91, 388.08, 721.55],
        [7005.91, 388.08, 721.55, 6996.12, 390.67, 721.24, 6997.04, 388.08, 724.58],
        [6994.87, 388.08, 718.22, 6996.12, 390.67, 721.24, 7003.4, 388.08, 715.31],
        [6996.12, 390.67, 721.24, 6996.63, 390.67, 721.06, 7003.4, 388.08, 715.31],
        [6996.63, 390.67, 721.06, 7003.84, 388.9, 716.22, 7003.4, 388.08, 715.31],
        [7003.4, 388.08, 715.31, 7003.84, 388.9, 716.22, 7006.74, 388.08, 716.26],
        [7003.84, 388.9, 716.22, 7006.12, 388.9, 716.87, 7006.74, 388.08, 716.26],
        [7006.12, 388.9, 716.87, 7006.95, 388.85, 718.77, 7006.74, 388.08, 716.26],
        [7006.74, 388.08, 716.26, 7006.95, 388.85, 718.77, 7007.86, 388.08, 719.02],
        [7006.95, 388.85, 718.77, 7005.63, 388.74, 720.69, 7007.86, 388.08, 719.02],
        [7005.63, 388.74, 720.69, 7005.91, 388.08, 721.55, 7007.86, 388.08, 719.02]
      ]
    }],
    outline: [[6997.51, 723.63], [7005.46, 720.91], [7007, 718.91], [7006.18, 716.89], [7003.42, 716.1], [6995.82, 718.69]]
  },
  {
    // A hut of 1966 at Flüelapassstrasse 33b above Tschuggen (one storey in the register) under a low roof (ridge 436.3;
    // batch 0 of 11/1790/1002, 66 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): a concrete foot under larch boards and a door are guessed.
    id: 'w328283329', name: 'the hut at Flüelapassstrasse 33b',
    exclude: [{ x: 7071.2, z: 493.1, r: 3 }],
    floor: 429.34, storey: 3.2, base: 428.29, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 432.54, colour: C.larch },
    winUpTo: 432.54,
    parts: [
      { ring: [[7071.11, 487.3], [7076.85, 494.06], [7071.15, 498.9], [7065.41, 492.14]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [7076.85, 436.34, 494.06, 7071.11, 436.34, 487.3, 7071.15, 436.1, 498.9],
        [7071.15, 436.1, 498.9, 7071.11, 436.34, 487.3, 7065.41, 436.1, 492.14]
      ]
    }],
    outline: [[7071.11, 487.3], [7076.85, 494.06], [7071.15, 498.9], [7065.41, 492.14]],
    doors: [
      { on: [[7071.15, 498.9], [7076.85, 494.06]], s: 3.74, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // A holiday hut of 1965 at Flüelapassstrasse 35 in the Säss (Hütte in the register, one storey) under a steep saddle
    // roof (ridge 424.1; batch 0 of 11/1791/995, 101 m²). No photograph shows it (Mapillary has no views here; no web
    // search for an unnamed building): white render under larch in its gables, green shutters and a timber balcony to the
    // valley are guessed.
    id: 'w255817351', name: 'the hut at Flüelapassstrasse 35',
    exclude: [{ x: 7304, z: 1281, r: 3 }],
    floor: 415.07, storey: 2.65, base: 414.02, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 417.72, colour: C.larch },
    parts: [
      { ring: [[7301.56, 1275.32], [7300, 1279.4], [7296.51, 1278.05], [7295.36, 1281.04], [7309.77, 1286.59], [7312.49, 1279.52]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [7307.62, 424.07, 1276.58, 7307.27, 424.07, 1277.51, 7313.78, 421.24, 1278.95],
        [7307.27, 424.07, 1277.51, 7304.54, 424.07, 1284.58, 7313.78, 421.24, 1278.95],
        [7313.78, 421.24, 1278.95, 7304.54, 424.07, 1284.58, 7310.34, 421.24, 1287.88],
        [7310.34, 421.24, 1287.88, 7304.54, 424.07, 1284.58, 7304.18, 424.07, 1285.51],
        [7295.94, 419.54, 1276.76, 7294.07, 419.54, 1281.62, 7299.43, 421.1, 1278.1],
        [7294.07, 419.54, 1281.62, 7304.18, 424.07, 1285.51, 7299.43, 421.1, 1278.1],
        [7304.18, 424.07, 1285.51, 7304.54, 424.07, 1284.58, 7299.43, 421.1, 1278.1],
        [7304.54, 424.07, 1284.58, 7307.27, 424.07, 1277.51, 7299.43, 421.1, 1278.1],
        [7299.43, 421.1, 1278.1, 7307.27, 424.07, 1277.51, 7300.99, 421.1, 1274.02],
        [7307.27, 424.07, 1277.51, 7307.62, 424.07, 1276.58, 7300.99, 421.1, 1274.02]
      ]
    }],
    outline: [[7301.56, 1275.32], [7300, 1279.4], [7296.51, 1278.05], [7295.36, 1281.04], [7309.77, 1286.59], [7312.49, 1279.52]],
    balconies: [
      { on: [[7312.49, 1279.52], [7301.56, 1275.32]], s0: 0.5, s1: 11, floors: [417.72], depth: 1.3, rail: 'timber' },
      { on: [[7312.49, 1279.52], [7301.56, 1275.32]], s0: 2.75, s1: 8.5, floors: [420.37], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[7296.51, 1278.05], [7295.36, 1281.04]], s: 1.6, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[7305.58, 1279.38, 424.97]]
  },
  {
    // The Wägerhus at Flüelapassstrasse 36, the road keeper's house of 1900 (Wegerhaus in the register; OpenStreetMap and
    // swissNAMES3D name it, 2030 m) under a hipped roof (ridge 480.4; batch 0 of 11/1793/993, 83 m²) with a lean-to on its
    // north-west side (18 m²) and a porch (batch 1). No photograph shows it for sure (Mapillary has no views here; the web
    // search for its name found other houses): (a signpost photograph names the Wägerhus at 2207 m: the hut by it is the
    // Wägerhütta) white render, green shutters and a grey roof are guessed. Its walls are set 0.3 m in under the survey's
    // low hipped roof, which ends flush with them.
    id: 'w1131550038', name: 'the Wägerhus',
    exclude: [{ x: 7584.5, z: 1539.8, r: 3 }, { x: 7588.9, z: 1537.5, r: 3 }],
    floor: 468.82, storey: 2.65, base: 467.77, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[7584.9, 1536.98], [7584.97, 1537.02], [7583.71, 1539.23], [7586.54, 1540.86], [7585.47, 1542.72], [7582.57, 1541.05]], roof: 0 },
      { ring: [[7589.92, 1534.28], [7590.16, 1533.85], [7584.67, 1530.69], [7581.95, 1535.42], [7584.92, 1537.12], [7585.17, 1536.69], [7584.73, 1536.44], [7586.95, 1532.58]], roof: 1 },
      { ring: [[7591.49, 1543.94], [7595.38, 1537.18], [7587.32, 1532.54], [7583.43, 1539.3]], roof: 2 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [7584.97, 479.08, 1537.02, 7584.9, 479.08, 1536.98, 7583.71, 478.85, 1539.23],
        [7586.54, 478.85, 1540.86, 7586.1, 478.85, 1540.61, 7585.47, 478.65, 1542.72],
        [7585.47, 478.65, 1542.72, 7586.1, 478.85, 1540.61, 7582.57, 478.65, 1541.05],
        [7586.1, 478.85, 1540.61, 7584.07, 478.85, 1539.44, 7582.57, 478.65, 1541.05],
        [7584.07, 478.85, 1539.44, 7583.71, 478.85, 1539.23, 7582.57, 478.65, 1541.05],
        [7583.71, 478.85, 1539.23, 7584.9, 479.08, 1536.98, 7582.57, 478.65, 1541.05]
      ]
    }, {
      skin: 'slate',
      tris: [
        [7589.92, 474.77, 1534.28, 7590.16, 474.77, 1533.85, 7586.95, 474.44, 1532.58],
        [7590.16, 474.77, 1533.85, 7584.67, 474.15, 1530.69, 7586.95, 474.44, 1532.58],
        [7586.95, 474.44, 1532.58, 7584.67, 474.15, 1530.69, 7584.73, 474.44, 1536.44],
        [7584.67, 474.15, 1530.69, 7581.95, 474.15, 1535.42, 7584.73, 474.44, 1536.44],
        [7585.17, 474.48, 1536.69, 7584.73, 474.44, 1536.44, 7584.92, 474.48, 1537.12],
        [7584.73, 474.44, 1536.44, 7581.95, 474.15, 1535.42, 7584.92, 474.48, 1537.12]
      ]
    }, {
      skin: 'slate',
      tris: [
        [7583.02, 479.63, 1539.41, 7587.68, 480.35, 1541.52, 7584.73, 479.63, 1536.44],
        [7587.68, 480.35, 1541.52, 7591.37, 480.35, 1535.11, 7584.73, 479.63, 1536.44],
        [7584.73, 479.63, 1536.44, 7591.37, 480.35, 1535.11, 7586.95, 479.63, 1532.58],
        [7586.95, 479.63, 1532.58, 7591.37, 480.35, 1535.11, 7587.21, 479.63, 1532.13],
        [7587.21, 479.63, 1532.13, 7591.37, 480.35, 1535.11, 7591.62, 480.35, 1534.67],
        [7591.62, 480.35, 1534.67, 7591.37, 480.35, 1535.11, 7595.79, 479.62, 1537.07],
        [7595.79, 479.62, 1537.07, 7591.37, 480.35, 1535.11, 7591.6, 479.62, 1544.35],
        [7591.37, 480.35, 1535.11, 7587.68, 480.35, 1541.52, 7591.6, 479.62, 1544.35],
        [7591.6, 479.62, 1544.35, 7587.68, 480.35, 1541.52, 7587.43, 480.35, 1541.95],
        [7587.68, 480.35, 1541.52, 7583.02, 479.63, 1539.41, 7587.43, 480.35, 1541.95]
      ]
    }],
    outline: [[7591.49, 1543.94], [7595.38, 1537.18], [7590.02, 1534.1], [7590.16, 1533.85], [7584.67, 1530.69], [7581.95, 1535.42], [7584.74, 1537.02], [7583.43, 1539.3], [7583.54, 1539.36], [7582.57, 1541.05], [7585.47, 1542.72], [7586.44, 1541.03]],
    doors: [
      { on: [[7581.95, 1535.42], [7584.92, 1537.12]], s: 1.71, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[7589.37, 1536.77, 481.25]]
  },
  {
    // A barn of 1900 at Flüelapassstrasse 35.1 by the Wägerhus under a low roof (ridge 483.1; batch 0 of 11/1793/992, 54
    // m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): grey boards over a
    // rubble foot and a door are guessed after the alp huts and stables of the Flüela valley (grey weathered logs and
    // boards on rubble feet, roofs of grey slabs).
    id: 'w1131550037', name: 'the barn at Flüelapassstrasse 35.1',
    exclude: [{ x: 7675.2, z: 1559.6, r: 3 }],
    floor: 476.45, storey: 2.65, base: 475.4, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 479.1, colour: C.greyLogs },
    winUpTo: 479.1,
    parts: [
      { ring: [[7669.92, 1560.1], [7677.13, 1564.55], [7680.47, 1559.12], [7673.26, 1554.68]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [7669.92, 483.07, 1560.1, 7677.13, 483.07, 1564.55, 7673.26, 481.87, 1554.68],
        [7673.26, 481.87, 1554.68, 7677.13, 483.07, 1564.55, 7680.47, 481.87, 1559.12]
      ]
    }],
    outline: [[7669.92, 1560.1], [7677.13, 1564.55], [7680.47, 1559.12], [7673.26, 1554.68]],
    doors: [
      { on: [[7669.92, 1560.1], [7677.13, 1564.55]], s: 4.24, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The Wägerhütta at Flüelapassstrasse 37 and 37.1 (Hütte in the register, one storey; OpenStreetMap and swissNAMES3D
    // name it, 2216 m), a long low hut (13.7 m) under a saddle roof (ridge 663.0; batch 0 of 11/1799/978, 56 m²). A
    // photograph found by the web search for the Wägerhus (fairly sure: the signpost "Wägerhus 2207 m" before it, 35
    // minutes below the pass) shows its long side: walls of dark weathered boards over a low rubble foot, small windows
    // with white frames, a roof of rusty brown sheet (drawn dark: the quarter keeps to eight meshes) and a chimney. The
    // other sides are guessed.
    id: 'w311166610', name: 'the Wägerhütta',
    exclude: [{ x: 8694, z: 3067.1, r: 3 }],
    floor: 656.83, storey: 2.65, base: 655.78, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.6,
    timber: { from: 657.45, colour: C.logs },
    winUpTo: 659.48,
    parts: [
      { ring: [[8693.48, 3060.03], [8689.67, 3061.41], [8694.37, 3074.31], [8698.17, 3072.93]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [8691.39, 663.01, 3060.78, 8696.09, 663.01, 3073.69, 8699.13, 661.54, 3073.37],
        [8699.13, 661.54, 3073.37, 8696.09, 663.01, 3073.69, 8696.34, 663.01, 3074.39],
        [8696.34, 663.01, 3074.39, 8696.09, 663.01, 3073.69, 8693.92, 661.54, 3075.27],
        [8696.09, 663.01, 3073.69, 8691.39, 663.01, 3060.78, 8693.92, 661.54, 3075.27],
        [8693.92, 661.54, 3075.27, 8691.39, 663.01, 3060.78, 8688.71, 661.54, 3060.96],
        [8688.71, 661.54, 3060.96, 8691.39, 663.01, 3060.78, 8691.14, 663.01, 3060.08],
        [8691.14, 663.01, 3060.08, 8691.39, 663.01, 3060.78, 8693.93, 661.54, 3059.07],
        [8691.39, 663.01, 3060.78, 8699.13, 661.54, 3073.37, 8693.93, 661.54, 3059.07]
      ]
    }],
    outline: [[8693.48, 3060.03], [8689.67, 3061.41], [8694.37, 3074.31], [8698.17, 3072.93]],
    doors: [
      { on: [[8689.67, 3061.41], [8694.37, 3074.31]], s: 6.86, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[8695.37, 3069.07, 663.91]]
  },
  {
    // The house Passhöhe on the Flüelapass across the road from the Hospiz (no address in the register; OpenStreetMap
    // names it; 2383 m) under a saddle roof (ridge 834.8; batch 1 of 11/1801/962, 85 m²). A photograph found by the web
    // search for the pass (fairly sure: the house beside the pass road, two storeys, the Hospiz's look) shows its long
    // side to the road: beige render with grey stone quoins, dark red shutters on the upper storey, a door of boards, a
    // small window and a garage door at the ground, a dark roof. The other sides are guessed.
    id: 'w207590512', name: 'the kiosk Passhöhe on the Flüelapass',
    exclude: [{ x: 9169.2, z: 4748.1, r: 3 }],
    floor: 825.01, storey: 2.65, base: 823.96, colour: C.beige, shutters: SHUTTERS.red, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[9175.58, 4750.58], [9168.47, 4741.31], [9162.69, 4745.75], [9169.8, 4755.01]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [9165.17, 834.77, 4742.9, 9165.62, 834.77, 4743.49, 9168.61, 832.33, 4740.26],
        [9165.62, 834.77, 4743.49, 9172.74, 834.77, 4752.76, 9168.61, 832.33, 4740.26],
        [9168.61, 832.33, 4740.26, 9172.74, 834.77, 4752.76, 9176.63, 832.33, 4750.71],
        [9176.63, 832.33, 4750.71, 9172.74, 834.77, 4752.76, 9173.19, 834.77, 4753.35],
        [9173.19, 834.77, 4753.35, 9172.74, 834.77, 4752.76, 9169.66, 832.46, 4756.06],
        [9169.66, 832.46, 4756.06, 9172.74, 834.77, 4752.76, 9161.63, 832.46, 4745.61],
        [9172.74, 834.77, 4752.76, 9165.62, 834.77, 4743.49, 9161.63, 832.46, 4745.61],
        [9165.62, 834.77, 4743.49, 9165.17, 834.77, 4742.9, 9161.63, 832.46, 4745.61]
      ]
    }],
    outline: [[9175.58, 4750.58], [9168.47, 4741.31], [9162.69, 4745.75], [9169.8, 4755.01]],
    doors: [
      { on: [[9162.69, 4745.75], [9169.8, 4755.01]], s: 2.33, w: 1.1, colour: [0.22, 0.11, 0.05] },
      { on: [[9162.69, 4745.75], [9169.8, 4755.01]], s: 8.76, w: 2.6, colour: [0.42, 0.3, 0.28], garage: true }
    ],
    chimneys: [[9167.26, 4747.11, 835.67]]
  }
];
lowerHouses('tschuggen', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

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
  chapel: [6977, 384, 728, 7002, 387, 719.5],
  tschuggen: [6893, 387, 733, 6916, 385, 757],
  tschuggenAbove: [6960, 425, 830, 6955, 385, 745],
  alpenrose: [5336, 262, -711, 5320, 264, -738],
  pass: [9150, 829, 4734, 9169, 829, 4748]
};

// --- The chapel Maria zum Schnee ---------------------------------------------------------------------------------------------
/**
 * What js/tschuggen.js builds for the chapel beyond the engine (which has no pointed windows): its walls by name ([a, b] on
 * its outline, the outside on (−u.z, u.x), js/spital-data.js wallFrame); the terrace's top (the door's sill) and the grey
 * plinth's; the pointed windows (two in each long wall, their middles at `at` × the wall's length from a), the pointed door in
 * the front and the round window over it; the ridge turret over the choir (its middle, its axis along the nave, its square's
 * half side; the heights of its metal foot's top, its belfry's top, its gables' peaks, its spire's tip and its cross's top);
 * the steps up to the door from the landing before it
 */
export const CHAPEL = {
  id: 'w129090481',
  front: [[6995.82, 718.69], [6997.51, 723.63]],
  south: [[6997.51, 723.63], [7005.46, 720.91]],
  north: [[7003.42, 716.1], [6995.82, 718.69]],
  terrace: 382.2, plinth: 382.9,
  windows: { at: [0.3, 0.7], half: 0.45, sill: 383.0, spring: 384.6 },
  door: { half: 0.6, spring: 383.8 },
  oculus: { y: 386.4, r: 0.38 },
  turret: { x: 7005.08, z: 718.1, u: [0.945, -0.326], half: 0.95, foot: 386.1, base: 389.0, belfry: 391.4, gable: 392.35, spire: 396.0, cross: 397.3 },
  steps: { half: 0.85, landing: 1.0, tread: 0.28, rise: 0.2 }
};
/**
 * A pointed (equilateral) arch's outline in a wall's plane: [s, y] round from its foot, `half` its half width, its sides
 * straight from `y0` to `spring`, each side's arc drawn about the other side's springing point (`n` points per arc)
 */
export function pointedArch(half, y0, spring, n = 3) {
  const pts = [[-half, y0], [half, y0], [half, spring]];
  for (let k = 1; k <= n; k++) { const a = ((Math.PI / 3) * k) / n; pts.push([-half + 2 * half * Math.cos(a), spring + 2 * half * Math.sin(a)]); }
  for (let k = n - 1; k >= 1; k--) { const a = ((Math.PI / 3) * k) / n; pts.push([half - 2 * half * Math.cos(a), spring + 2 * half * Math.sin(a)]); }
  pts.push([-half, spring]);
  return pts;
}
/** The steps up to the chapel's door: each tread's [s0, s1] out of the front wall and its top (the lowest one ending on the ground) */
export function chapelSteps(ground) {
  const F = wallFrame(...CHAPEL.front), mid = F.len / 2, out = [];
  for (let k = 0; k < 30; k++) {
    const top = CHAPEL.terrace - CHAPEL.steps.rise * (k + 1), s0 = CHAPEL.steps.landing + k * CHAPEL.steps.tread;
    const g = Math.max(...[-1, 0, 1].map((d) => ground(...onWall(F, mid + d * CHAPEL.steps.half, s0 + CHAPEL.steps.tread / 2))));
    if (top < g + 0.04) break;
    const r = (v) => Math.round(v * 100) / 100;
    out.push({ s0: r(s0), s1: r(s0 + CHAPEL.steps.tread), top: r(top) });
  }
  return out;
}

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
