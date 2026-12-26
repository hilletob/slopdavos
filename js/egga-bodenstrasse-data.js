// The buildings along the Clavadelerstrasse, the Egga-Bodenstrasse and the Sertigerstrasse above Clavadel that the town's
// rounds left generic (js/egga-bodenstrasse.js): the farms below Clavadel along the Clavadelerstrasse (the Walser houses Ufm
// Heimet, Haus zum Hof, Muos-Chin and Uf Chlaasisch, Chalet Margrith and Eggali, the big barns and stables at 33 and their
// sheds); the houses, barns and stables of the Egga-Bodenstrasse and the Clavadelerstrasse's upper farms (a silo by the
// stable at Egga-Bodenstrasse 6.2, a flat-roofed house high on the slope); along the Sertigerstrasse the Schulhaus Sertig,
// the restaurant at Sertigerstrasse 8, Haus zum Hof and the farms and stables round them. Each its surveyed volumes, its
// roofs and its look, in one module; the roofs the survey has at the ground without walls over it (a building dug into the
// slope at Sertigerstrasse 3.18, three cellars) are taken out.
// Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
// Photographs: Mapillary has no street view of any of these buildings. Web searches, one per named house (Ufm Heimet, Haus
// zum Hof twice, Muos-Chin, Uf Chlaasisch, Chalet Margrith, Eggali, the Schulhaus Sertig, the restaurant at Sertigerstrasse
// 8): only Haus zum Hof at Clavadelerstrasse 26 was found (a holiday flat's photograph with its name on the wall; fairly
// sure); the rest showed other houses (a Chalet Margrith before the Jungfrau), the clinic at Clavadel, the inns of Sertig
// Dörfli and interiors. Everything else is built in the style of its street: Walser houses (a whitewashed stone ground
// floor under dark logs, a carved balcony), chalets of white or cream render under a timber top storey, barns of dark
// boards on rubble feet, stables of today in larch over concrete; each one's note says what is guessed.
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
  concrete: [0.3, 0.29, 0.27]
};
// The shutters' kinds (the walls' material draws them beside every window): none, green, white, brown, red; 5: none and
// the frames anthracite (the houses of today)
export const SHUTTERS = { none: 0, green: 1, white: 2, brown: 3, red: 4, dark: 5 };

/**
 * Each house: `id` (OpenStreetMap), `name`, `exclude` (swissBUILDINGS3D's batches' centres, r 3), `floor` (its storeys'
 * grid: the ground floor's foot), `storey` (its storeys' height, the window grid scaled to it), `base` (how far down
 * its walls reach), `colour` (its render), `bands` ([yTop, colour]: a colour under yTop), `shutters`, `bay` (its bays'
 * spacing as a share of BAY), `plinth` (the grey render along its foot, m over the ground), `timber` ({ from, colour }:
 * boards over `from`), `parts` ({ ring, top } flat-roofed; { ring, roof: i } under its pitched roof `roofs[i]`;
 * `stack`: a stack of balconies on the storeys' feet up to `top`, no walls; `deck`: a terrace at the ground, its slab
 * only; `railing` round a flat roof; `closed`: no windows; `timber`: 'all' boards from its foot, 'none' no boards),
 * `roofs` ({ tris: [x, y, z] × 3 each, the survey's own, skin: 'roof' (dark) or 'brown' }), `steps` (walls standing
 * between roofs, as surveyed), `outline` (the parts' union at the ground: the player's walls, js/landmarks.js),
 * `cornice` (an eaves slab round flat roofs: { out, thick, colour }), `balconies` ({ on: a stretch of a wall, s0, s1,
 * floors, depth, rail }), `doors` ({ on, s, w, colour, garage? }), `chimneys` ([x, z, y top]).
 */
const C = COLOURS;
export const HOUSES = [
  {
    // The barn of 1900 at Sertigerstrasse 3.16 under a gentle dark roof (batch 5 of 11/1743/976) with a flat-roofed annex
    // dug into the slope on its east (batch 0); the survey's slab at the ground on its west (batch 1, a yard over a
    // cellar) is taken out with it. No photograph shows it (Mapillary has no views of the Clavadelerstrasse's farms; no
    // web search for an unnamed building): dark boards over a rubble foot and a hay door are guessed.
    id: 'w128029530', name: 'the barn at Sertigerstrasse 3.16',
    exclude: [{ x: -798.6, z: 3546.6, r: 3 }, { x: -804.1, z: 3540.5, r: 3 }, { x: -794.2, z: 3543.6, r: 3 }],
    floor: 25.39, storey: 3.3, base: 24.34, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 28.69, colour: C.barn },
    winUpTo: 28.69,
    parts: [
      { ring: [[-799.79, 3540.06], [-804.84, 3543.67], [-798, 3553.22], [-792.36, 3549.18], [-798.88, 3540.1], [-799.49, 3540.54]], roof: 0 },
      { ring: [[-788.92, 3546.71], [-792.98, 3549.62], [-799.49, 3540.54], [-795.43, 3537.63]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-799.79, 33.26, 3540.06, -804.84, 32.99, 3543.67, -799.49, 33.26, 3540.54],
        [-804.84, 32.99, 3543.67, -798, 32.99, 3553.22, -799.49, 33.26, 3540.54],
        [-798, 32.99, 3553.22, -792.36, 33.29, 3549.18, -799.49, 33.26, 3540.54],
        [-799.49, 33.26, 3540.54, -792.36, 33.29, 3549.18, -798.88, 33.29, 3540.1]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-792.98, 29.93, 3549.62, -788.92, 29.34, 3546.71, -799.49, 29.93, 3540.54],
        [-799.49, 29.93, 3540.54, -788.92, 29.34, 3546.71, -795.43, 29.34, 3537.63]
      ]
    }],
    outline: [[-799.79, 3540.06], [-804.84, 3543.67], [-798, 3553.22], [-788.92, 3546.71], [-795.43, 3537.63], [-799.49, 3540.54]],
    doors: [
      { on: [[-804.84, 3543.67], [-798, 3553.22]], s: 5.87, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The barn of 1900 at Clavadelerstrasse 24.3 under a dark saddle roof (batch 0 of 11/1743/978). No photograph shows it
    // (Mapillary has no views of the Clavadelerstrasse's farms; no web search for an unnamed building): dark boards over a
    // rubble foot and a hay door are guessed.
    id: 'w121654800', name: 'the barn at Clavadelerstrasse 24.3',
    exclude: [{ x: -783.4, z: 3333.8, r: 3 }],
    floor: 89.46, storey: 2.65, base: 88.41, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 92.11, colour: C.barn },
    winUpTo: 92.11,
    parts: [
      { ring: [[-782.98, 3338.92], [-778.38, 3333.22], [-783.86, 3328.8], [-788.46, 3334.49]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-780.76, 98.88, 3330.02, -781.39, 98.88, 3330.79, -776.98, 97.32, 3333.07],
        [-781.39, 98.88, 3330.79, -785.99, 98.88, 3336.49, -776.98, 97.32, 3333.07],
        [-776.98, 97.32, 3333.07, -785.99, 98.88, 3336.49, -782.83, 97.32, 3340.32],
        [-782.83, 97.32, 3340.32, -785.99, 98.88, 3336.49, -786.62, 98.88, 3337.26],
        [-786.62, 98.88, 3337.26, -785.99, 98.88, 3336.49, -789.86, 97.33, 3334.64],
        [-789.86, 97.33, 3334.64, -785.99, 98.88, 3336.49, -784.01, 97.33, 3327.39],
        [-785.99, 98.88, 3336.49, -781.39, 98.88, 3330.79, -784.01, 97.33, 3327.39],
        [-781.39, 98.88, 3330.79, -780.76, 98.88, 3330.02, -784.01, 97.33, 3327.39]
      ]
    }],
    outline: [[-782.98, 3338.92], [-778.38, 3333.22], [-783.86, 3328.8], [-788.46, 3334.49]],
    doors: [
      { on: [[-782.98, 3338.92], [-778.38, 3333.22]], s: 3.66, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The big barn at Clavadelerstrasse 33.1 (Ökonomiegebäude) under a tall dark saddle roof (batch 2 of 11/1743/979), the
    // stables at 33.2 on its east. No photograph shows it (Mapillary has no views of the Clavadelerstrasse's farms; no web
    // search for an unnamed building): dark boards over a rubble foot and hay doors are guessed.
    id: 'w1530748711', name: 'the barn at Clavadelerstrasse 33.1',
    exclude: [{ x: -766.6, z: 3279, r: 3 }],
    floor: 98.05, storey: 2.65, base: 97, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 100.7, colour: C.barn },
    winUpTo: 100.7,
    parts: [
      { ring: [[-766.89, 3269.38], [-769.76, 3272.2], [-772.67, 3269.23], [-775.68, 3272.18], [-772.77, 3275.14], [-776.08, 3278.39], [-765.78, 3288.91], [-756.58, 3279.89]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-759.91, 114.33, 3285.26, -760.96, 114.33, 3284.18, -765.8, 111.02, 3291.03],
        [-778.2, 111.02, 3278.37, -765.8, 111.02, 3291.03, -774.89, 112.88, 3275.12],
        [-765.8, 111.02, 3291.03, -760.96, 114.33, 3284.18, -774.89, 112.88, 3275.12],
        [-760.96, 114.33, 3284.18, -774.17, 114.33, 3270.71, -774.89, 112.88, 3275.12],
        [-774.89, 112.88, 3275.12, -774.17, 114.33, 3270.71, -777.8, 112.88, 3272.16],
        [-777.8, 112.88, 3272.16, -774.17, 114.33, 3270.71, -775.22, 114.33, 3269.63],
        [-775.22, 114.33, 3269.63, -774.17, 114.33, 3270.71, -772.65, 112.77, 3267.11],
        [-772.65, 112.77, 3267.11, -774.17, 114.33, 3270.71, -769.74, 112.77, 3270.08],
        [-774.17, 114.33, 3270.71, -760.96, 114.33, 3284.18, -769.74, 112.77, 3270.08],
        [-754.98, 111.02, 3279.39, -766.87, 111.02, 3267.26, -757.29, 112.43, 3281.66],
        [-766.87, 111.02, 3267.26, -769.74, 112.77, 3270.08, -757.29, 112.43, 3281.66],
        [-769.74, 112.77, 3270.08, -760.96, 114.33, 3284.18, -757.29, 112.43, 3281.66],
        [-760.96, 114.33, 3284.18, -759.91, 114.33, 3285.26, -757.29, 112.43, 3281.66],
        [-757.29, 112.43, 3281.66, -759.91, 114.33, 3285.26, -756.78, 112.43, 3282.19]
      ]
    }],
    outline: [[-766.89, 3269.38], [-769.76, 3272.2], [-772.67, 3269.23], [-775.68, 3272.18], [-772.77, 3275.14], [-776.08, 3278.39], [-765.78, 3288.91], [-756.58, 3279.89]],
    doors: [
      { on: [[-775.68, 3272.18], [-772.77, 3275.14]], s: 2.08, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-776.08, 3278.39], [-765.78, 3288.91]], s: 7.36, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The stable of 1989 at Clavadelerstrasse 33.2 (Stall; 393 m²) under a long dark saddle roof (batch 3 of 11/1743/979),
    // with the narrow wedge between it and the big barn at 33.1 under a roof of its own (batch 1), which OpenStreetMap
    // draws apart as a long strip (w1530748710): built as one, its roofs as the survey has them. No photograph shows it
    // (Mapillary has no views of the Clavadelerstrasse's farms; no web search for an unnamed building): boards of larch
    // over a concrete foot, a row of small windows and wide doors are guessed.
    id: 'w121654781', name: 'the stable at Clavadelerstrasse 33.2',
    exclude: [{ x: -752.4, z: 3290.7, r: 3 }, { x: -754.2, z: 3278.6, r: 3 }],
    floor: 98.1, storey: 2.76, base: 97.05, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w1530748710'],
    timber: { from: 100.86, colour: C.larch },
    winUpTo: 100.86,
    parts: [
      { ring: [[-765.24, 3289.45], [-749.7, 3305.3], [-740.5, 3296.29], [-744.23, 3292.49], [-739.68, 3288.02], [-751.49, 3275.97]], roof: 0 },
      { ring: [[-746.63, 3280.93], [-755.04, 3272.35], [-759.59, 3276.82]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-760.43, 114.04, 3284.73, -744.88, 114.04, 3300.58, -742.11, 111.27, 3292.51],
        [-742.11, 111.27, 3292.51, -744.88, 114.04, 3300.58, -738.38, 111.27, 3296.31],
        [-738.38, 111.27, 3296.31, -744.88, 114.04, 3300.58, -743.83, 114.04, 3301.66],
        [-743.83, 114.04, 3301.66, -744.88, 114.04, 3300.58, -749.72, 110.84, 3307.43],
        [-766.29, 111.42, 3288.38, -767.36, 110.84, 3289.43, -765.78, 111.42, 3288.91],
        [-767.36, 110.84, 3289.43, -749.72, 110.84, 3307.43, -765.78, 111.42, 3288.91],
        [-749.72, 110.84, 3307.43, -744.88, 114.04, 3300.58, -765.78, 111.42, 3288.91],
        [-744.88, 114.04, 3300.58, -760.43, 114.04, 3284.73, -765.78, 111.42, 3288.91],
        [-765.78, 111.42, 3288.91, -760.43, 114.04, 3284.73, -760.96, 114.04, 3284.18],
        [-757.83, 112.45, 3281.12, -760.96, 114.04, 3284.18, -757.53, 112.45, 3281.42],
        [-760.96, 114.04, 3284.18, -760.43, 114.04, 3284.73, -757.53, 112.45, 3281.42],
        [-757.53, 112.45, 3281.42, -760.43, 114.04, 3284.73, -756.78, 112.45, 3282.19],
        [-760.43, 114.04, 3284.73, -742.11, 111.27, 3292.51, -756.78, 112.45, 3282.19],
        [-758.34, 112.45, 3280.59, -757.29, 112.45, 3281.66, -751.47, 108.96, 3273.85],
        [-757.29, 112.45, 3281.66, -756.78, 112.45, 3282.19, -751.47, 108.96, 3273.85],
        [-751.47, 108.96, 3273.85, -756.78, 112.45, 3282.19, -744.51, 108.96, 3280.95],
        [-756.78, 112.45, 3282.19, -742.11, 111.27, 3292.51, -744.51, 108.96, 3280.95],
        [-744.51, 108.96, 3280.95, -742.11, 111.27, 3292.51, -737.56, 108.96, 3288.04],
        [-763.09, 110.13, 3287.34, -762.02, 110.8, 3286.29, -763.63, 110.13, 3286.8],
        [-763.63, 110.13, 3286.8, -762.02, 110.8, 3286.29, -762.55, 110.8, 3285.75],
        [-762.55, 110.8, 3285.75, -762.02, 110.8, 3286.29, -759.46, 112.73, 3282.71],
        [-762.02, 110.8, 3286.29, -758.92, 112.73, 3283.25, -759.46, 112.73, 3282.71],
        [-759.46, 112.73, 3282.71, -758.92, 112.73, 3283.25, -756.58, 111.45, 3279.89],
        [-758.92, 112.73, 3283.25, -751.49, 109.42, 3275.97, -756.58, 111.45, 3279.89],
        [-756.58, 111.45, 3279.89, -751.49, 109.42, 3275.97, -759.59, 111.45, 3276.82],
        [-760.64, 111.45, 3275.75, -759.59, 111.45, 3276.82, -755.02, 108.94, 3270.23],
        [-755.02, 108.94, 3270.23, -759.59, 111.45, 3276.82, -751.47, 108.94, 3273.85],
        [-759.59, 111.45, 3276.82, -751.49, 109.42, 3275.97, -751.47, 108.94, 3273.85],
        [-751.47, 108.94, 3273.85, -751.49, 109.42, 3275.97, -744.51, 108.94, 3280.95],
        [-745.58, 109.42, 3282, -744.51, 108.94, 3280.95, -746.63, 109.42, 3280.93],
        [-744.51, 108.94, 3280.95, -751.49, 109.42, 3275.97, -746.63, 109.42, 3280.93]
      ]
    }],
    outline: [[-765.24, 3289.45], [-749.7, 3305.3], [-740.5, 3296.29], [-744.23, 3292.49], [-739.68, 3288.02], [-755.04, 3272.35], [-759.59, 3276.82], [-754.12, 3278.55]],
    doors: [
      { on: [[-765.24, 3289.45], [-749.7, 3305.3]], s: 11.1, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The barn of 1900 at Clavadelerstrasse 24.5 under a dark saddle roof (batch 3 of 11/1743/978). No photograph shows it
    // (Mapillary has no views of the Clavadelerstrasse's farms; no web search for an unnamed building): dark boards over a
    // rubble foot and a hay door are guessed.
    id: 'w121654796', name: 'the barn at Clavadelerstrasse 24.5',
    exclude: [{ x: -747.8, z: 3413.1, r: 3 }],
    floor: 71.44, storey: 2.65, base: 70.39, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 74.09, colour: C.barn },
    winUpTo: 74.09,
    parts: [
      { ring: [[-744.19, 3416.82], [-744.62, 3409.1], [-751.38, 3409.48], [-750.95, 3417.19]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-748, 80.95, 3408.29, -747.95, 80.95, 3409.29, -743.68, 79.01, 3408.05],
        [-743.68, 79.01, 3408.05, -747.95, 80.95, 3409.29, -743.14, 79.01, 3417.76],
        [-747.95, 80.95, 3409.29, -747.52, 80.95, 3417, -743.14, 79.01, 3417.76],
        [-743.14, 79.01, 3417.76, -747.52, 80.95, 3417, -747.46, 80.95, 3418],
        [-747.46, 80.95, 3418, -747.52, 80.95, 3417, -751.89, 79.5, 3418.25],
        [-751.89, 79.5, 3418.25, -747.52, 80.95, 3417, -752.43, 79.5, 3408.54],
        [-747.52, 80.95, 3417, -747.95, 80.95, 3409.29, -752.43, 79.5, 3408.54],
        [-747.95, 80.95, 3409.29, -748, 80.95, 3408.29, -752.43, 79.5, 3408.54]
      ]
    }],
    outline: [[-744.19, 3416.82], [-744.62, 3409.1], [-751.38, 3409.48], [-750.95, 3417.19]],
    doors: [
      { on: [[-744.62, 3409.1], [-751.38, 3409.48]], s: 3.39, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-744.19, 3416.82], [-744.62, 3409.1]], s: 3.87, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The farmhouse Ufm Heimet at Clavadelerstrasse 24 (three storeys) under a dark saddle roof (batch 2 of 11/1743/978)
    // with a lower wing on its east (batch 1). No photograph shows it (Mapillary has no views here; a web search for its
    // name and address found only other houses, the clinic at Clavadel and interiors of holiday flats): a Walser house is
    // guessed: whitewashed stone under dark logs, green shutters, a carved balcony.
    id: 'w121654802', name: 'Ufm Heimet (Clavadelerstrasse 24)',
    exclude: [{ x: -745, z: 3332.1, r: 3 }, { x: -737.9, z: 3328, r: 3 }],
    floor: 96.32, storey: 3.3, base: 95.27, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 102.92, colour: C.logs },
    parts: [
      { ring: [[-736.31, 3332.74], [-740.18, 3340.01], [-752.97, 3333.2], [-748.18, 3324.21], [-738.97, 3329.11]], roof: 0 },
      { ring: [[-742.83, 3327.06], [-740.83, 3323.29], [-733.38, 3327.25], [-736.31, 3332.74]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-746.59, 109.87, 3337.45, -746.23, 109.87, 3336.79, -753.99, 106.28, 3333.51],
        [-746.23, 109.87, 3336.79, -741.45, 109.87, 3327.79, -753.99, 106.28, 3333.51],
        [-753.99, 106.28, 3333.51, -741.45, 109.87, 3327.79, -748.49, 106.28, 3323.19],
        [-748.49, 106.28, 3323.19, -741.45, 109.87, 3327.79, -741.09, 109.87, 3327.13],
        [-738.61, 108.55, 3328.45, -741.09, 109.87, 3327.13, -738.96, 108.55, 3329.11],
        [-741.09, 109.87, 3327.13, -741.45, 109.87, 3327.79, -738.96, 108.55, 3329.11],
        [-738.96, 108.55, 3329.11, -741.45, 109.87, 3327.79, -739.88, 108.55, 3330.84],
        [-741.45, 109.87, 3327.79, -746.23, 109.87, 3336.79, -739.88, 108.55, 3330.84],
        [-736.31, 106.64, 3332.74, -739.88, 108.55, 3330.84, -736.66, 106.64, 3333.4],
        [-735.99, 106.28, 3333.75, -736.66, 106.64, 3333.4, -739.87, 106.28, 3341.03],
        [-736.66, 106.64, 3333.4, -739.88, 108.55, 3330.84, -739.87, 106.28, 3341.03],
        [-739.88, 108.55, 3330.84, -746.23, 109.87, 3336.79, -739.87, 106.28, 3341.03],
        [-746.23, 109.87, 3336.79, -746.59, 109.87, 3337.45, -739.87, 106.28, 3341.03]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-736.61, 110.83, 3324.68, -736.96, 110.83, 3325.34, -732.37, 108.56, 3326.94],
        [-732.37, 108.56, 3326.94, -736.96, 110.83, 3325.34, -734.37, 108.56, 3330.71],
        [-736.96, 110.83, 3325.34, -738.61, 110.83, 3328.45, -734.37, 108.56, 3330.71],
        [-736.66, 108.92, 3333.4, -735.99, 108.56, 3333.75, -736.31, 108.92, 3332.74],
        [-735.99, 108.56, 3333.75, -734.37, 108.56, 3330.71, -736.31, 108.92, 3332.74],
        [-739.88, 110.83, 3330.84, -736.31, 108.92, 3332.74, -738.96, 110.83, 3329.11],
        [-736.31, 108.92, 3332.74, -734.37, 108.56, 3330.71, -738.96, 110.83, 3329.11],
        [-734.37, 108.56, 3330.71, -738.61, 110.83, 3328.45, -738.96, 110.83, 3329.11],
        [-738.96, 110.83, 3329.11, -738.61, 110.83, 3328.45, -742.83, 108.89, 3327.06],
        [-738.61, 110.83, 3328.45, -736.96, 110.83, 3325.34, -742.83, 108.89, 3327.06],
        [-743.49, 108.56, 3326.7, -742.83, 108.89, 3327.06, -741.13, 108.56, 3322.27],
        [-742.83, 108.89, 3327.06, -736.96, 110.83, 3325.34, -741.13, 108.56, 3322.27],
        [-736.96, 110.83, 3325.34, -736.61, 110.83, 3324.68, -741.13, 108.56, 3322.27]
      ]
    }],
    outline: [[-742.83, 3327.06], [-748.18, 3324.21], [-752.97, 3333.2], [-740.18, 3340.01], [-733.38, 3327.25], [-740.83, 3323.29]],
    balconies: [
      { on: [[-752.97, 3333.2], [-740.18, 3340.01]], s0: 0.5, s1: 13.75, floors: [99.62], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-748.18, 3324.21], [-752.97, 3333.2]], s: 5.09, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-743.87, 3334.26, 110.77]]
  },
  {
    // The shed of 1985 at Clavadelerstrasse 33.4 under a dark saddle roof (batch 0 of 11/1743/979). No photograph shows it
    // (Mapillary has no views of the Clavadelerstrasse's farms; no web search for an unnamed building): boards of larch
    // over a concrete foot and a big door are guessed.
    id: 'w121654786', name: 'the shed at Clavadelerstrasse 33.4',
    exclude: [{ x: -720.4, z: 3312.9, r: 3 }],
    floor: 99.79, storey: 2.72, base: 98.74, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 102.51, colour: C.freshLarch },
    winUpTo: 102.51,
    parts: [
      { ring: [[-713.63, 3312.45], [-725.21, 3308.01], [-727.32, 3313.52], [-715.74, 3317.96]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-727.39, 109.36, 3310.91, -726.45, 109.36, 3311.27, -725.78, 108.02, 3306.72],
        [-726.45, 109.36, 3311.27, -714.88, 109.36, 3315.71, -725.78, 108.02, 3306.72],
        [-725.78, 108.02, 3306.72, -714.88, 109.36, 3315.71, -712.34, 108.02, 3311.88],
        [-712.34, 108.02, 3311.88, -714.88, 109.36, 3315.71, -713.94, 109.36, 3316.06],
        [-713.94, 109.36, 3316.06, -714.88, 109.36, 3315.71, -715.16, 108.02, 3319.25],
        [-714.88, 109.36, 3315.71, -726.45, 109.36, 3311.27, -715.16, 108.02, 3319.25],
        [-715.16, 108.02, 3319.25, -726.45, 109.36, 3311.27, -728.61, 108.01, 3314.09],
        [-726.45, 109.36, 3311.27, -727.39, 109.36, 3310.91, -728.61, 108.01, 3314.09]
      ]
    }],
    outline: [[-713.63, 3312.45], [-725.21, 3308.01], [-727.32, 3313.52], [-715.74, 3317.96]],
    doors: [
      { on: [[-713.63, 3312.45], [-725.21, 3308.01]], s: 6.2, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-727.32, 3313.52], [-715.74, 3317.96]], s: 6.2, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The farmhouse Haus zum Hof at Clavadelerstrasse 26 (three storeys) under a dark saddle roof (batch 4 of
    // 11/1743/978). A web search for its name found a photograph of a holiday flat's house with "Haus zum Hof" painted on
    // its wall by a road (fairly sure it is this one and not Haus zum Hof at Sertigerstrasse 9: it shows three storeys,
    // the road close before it): a whitewashed ground floor and storey with brown shutters over a garage door, a storey
    // and the gable of dark logs over them, balconies of upright dark boards on two storeys. Taken from it; which wall the
    // balconies stand on, the lettering and the garage door are left out.
    id: 'w121654789', name: 'Haus zum Hof (Clavadelerstrasse 26)',
    exclude: [{ x: -708.2, z: 3343.8, r: 3 }],
    floor: 95.35, storey: 2.69, base: 94.3, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 103.42, colour: C.logs },
    parts: [
      { ring: [[-702.56, 3345.79], [-701.79, 3338.57], [-713.35, 3337.34], [-714.64, 3349.43], [-705.28, 3350.42], [-704.76, 3345.56]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-709.1, 109.06, 3351.53, -708.94, 109.06, 3350.04, -716.29, 105.82, 3350.76],
        [-716.29, 105.82, 3350.76, -708.94, 109.06, 3350.04, -714.68, 105.82, 3335.69],
        [-708.94, 109.06, 3350.04, -707.65, 109.06, 3337.95, -714.68, 105.82, 3335.69],
        [-714.68, 105.82, 3335.69, -707.65, 109.06, 3337.95, -707.49, 109.06, 3336.45],
        [-707.49, 109.06, 3336.45, -707.65, 109.06, 3337.95, -700.14, 105.8, 3337.23],
        [-701.23, 105.8, 3347.44, -700.14, 105.8, 3337.23, -703.43, 106.78, 3347.21],
        [-700.14, 105.8, 3337.23, -707.65, 109.06, 3337.95, -703.43, 106.78, 3347.21],
        [-707.65, 109.06, 3337.95, -708.94, 109.06, 3350.04, -703.43, 106.78, 3347.21],
        [-703.43, 106.78, 3347.21, -708.94, 109.06, 3350.04, -703.94, 106.78, 3352.07],
        [-708.94, 109.06, 3350.04, -709.1, 109.06, 3351.53, -703.94, 106.78, 3352.07]
      ]
    }],
    outline: [[-702.56, 3345.79], [-701.79, 3338.57], [-713.35, 3337.34], [-714.64, 3349.43], [-705.28, 3350.42], [-704.76, 3345.56]],
    balconies: [
      { on: [[-713.35, 3337.34], [-714.64, 3349.43]], s0: 1.25, s1: 11.5, floors: [100.73], depth: 1.3, rail: 'timber' },
      { on: [[-714.64, 3349.43], [-705.28, 3350.42]], s0: 0.5, s1: 8.75, floors: [98.04, 100.73], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-701.79, 3338.57], [-713.35, 3337.34]], s: 5.81, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-707.64, 3346.35, 109.96]]
  },
  {
    // The small stable of 1900 at Clavadelerstrasse 33.5 alone on the slope above (batch 0 of 11/1743/980). No photograph
    // shows it (Mapillary has no views of the Clavadelerstrasse's farms; no web search for an unnamed building): dark
    // boards over a rubble foot and a door are guessed.
    id: 'w121654782', name: 'the stable at Clavadelerstrasse 33.5',
    exclude: [{ x: -686.2, z: 3200.7, r: 3 }],
    floor: 137.66, storey: 2.65, base: 136.61, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 140.31, colour: C.barn },
    winUpTo: 140.31,
    parts: [
      { ring: [[-685.18, 3205.2], [-681.69, 3200.04], [-687.35, 3196.22], [-690.83, 3201.38]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-684.81, 147.12, 3197.93, -688.3, 147.12, 3203.09, -680.3, 145.59, 3199.77],
        [-680.3, 145.59, 3199.77, -688.3, 147.12, 3203.09, -684.91, 145.59, 3206.59],
        [-684.91, 145.59, 3206.59, -688.3, 147.12, 3203.09, -688.86, 147.12, 3203.92],
        [-688.86, 147.12, 3203.92, -688.3, 147.12, 3203.09, -692.22, 145.4, 3201.65],
        [-692.22, 145.4, 3201.65, -688.3, 147.12, 3203.09, -687.62, 145.4, 3194.83],
        [-688.3, 147.12, 3203.09, -684.81, 147.12, 3197.93, -687.62, 145.4, 3194.83],
        [-687.62, 145.4, 3194.83, -684.81, 147.12, 3197.93, -684.26, 147.12, 3197.1],
        [-684.81, 147.12, 3197.93, -680.3, 145.59, 3199.77, -684.26, 147.12, 3197.1]
      ]
    }],
    outline: [[-685.18, 3205.2], [-681.69, 3200.04], [-687.35, 3196.22], [-690.83, 3201.38]],
    doors: [
      { on: [[-681.69, 3200.04], [-687.35, 3196.22]], s: 3.41, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The house Muos-Chin at Clavadelerstrasse 28 (two storeys) under a dark saddle roof (batch 8 of 11/1744/977). No
    // photograph shows it (Mapillary has no views here; a web search for its name and address found only other houses, the
    // clinic at Clavadel and interiors of holiday flats): a Walser house is guessed: whitewashed stone under dark logs,
    // green shutters, a carved balcony.
    id: 'w128029498', name: 'Muos-Chin (Clavadelerstrasse 28)',
    exclude: [{ x: -632.7, z: 3478.4, r: 3 }],
    floor: 78.99, storey: 2.65, base: 77.94, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 84.29, colour: C.logs },
    parts: [
      { ring: [[-630.4, 3484.79], [-626.01, 3477.23], [-634.97, 3472.03], [-639.35, 3479.59]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-634.74, 89.18, 3482.27, -630.36, 89.19, 3474.71, -635.51, 86.6, 3469.98],
        [-635.51, 86.6, 3469.98, -630.36, 89.19, 3474.71, -629.61, 89.19, 3473.41],
        [-629.61, 89.19, 3473.41, -630.36, 89.19, 3474.71, -623.96, 86.6, 3476.69],
        [-630.36, 89.19, 3474.71, -634.74, 89.18, 3482.27, -623.96, 86.6, 3476.69],
        [-623.96, 86.6, 3476.69, -634.74, 89.18, 3482.27, -629.85, 86.6, 3486.84],
        [-629.85, 86.6, 3486.84, -634.74, 89.18, 3482.27, -635.5, 89.18, 3483.56],
        [-635.5, 89.18, 3483.56, -634.74, 89.18, 3482.27, -641.4, 86.6, 3480.14],
        [-634.74, 89.18, 3482.27, -635.51, 86.6, 3469.98, -641.4, 86.6, 3480.14]
      ]
    }],
    outline: [[-630.4, 3484.79], [-626.01, 3477.23], [-634.97, 3472.03], [-639.35, 3479.59]],
    balconies: [
      { on: [[-639.35, 3479.59], [-630.4, 3484.79]], s0: 0.5, s1: 9.75, floors: [81.64], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-626.01, 3477.23], [-634.97, 3472.03]], s: 5.18, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-632.45, 3476.51, 90.09]]
  },
  {
    // The big barn by the Clavadelerstrasse (365 m²) under a tall dark saddle roof with a wing (batch 4 of 11/1744/978).
    // No photograph shows it (Mapillary has no views of the Clavadelerstrasse's farms; no web search for an unnamed
    // building): dark boards over a rubble foot and hay doors are guessed.
    id: 'w128029403', name: 'the big barn at the Clavadelerstrasse (w128029403)',
    exclude: [{ x: -630.9, z: 3365.4, r: 3 }],
    floor: 98.97, storey: 2.99, base: 97.92, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 101.96, colour: C.barn },
    winUpTo: 101.96,
    parts: [
      { ring: [[-639.9, 3368.7], [-627.85, 3385.9], [-612.4, 3375.05], [-615.3, 3370.85], [-618.3, 3372.95], [-629.9, 3356.4], [-635.25, 3356.05], [-630.9, 3362.25]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-611.3, 108.03, 3375, -622.9, 112.49, 3382.42, -622.5, 112.49, 3382.99],
        [-622.5, 112.49, 3382.99, -622.9, 112.49, 3382.42, -628.59, 108.46, 3387.33],
        [-641.55, 108.46, 3369.16, -628.59, 108.46, 3387.33, -639.65, 109.72, 3367.8],
        [-628.59, 108.46, 3387.33, -622.9, 112.49, 3382.42, -639.65, 109.72, 3367.8],
        [-622.9, 112.49, 3382.42, -635.13, 112.49, 3365.28, -639.65, 109.72, 3367.8],
        [-650.68, 109.72, 3352.32, -639.65, 109.72, 3367.8, -646.49, 112.49, 3349.35],
        [-639.65, 109.72, 3367.8, -635.13, 112.49, 3365.28, -646.49, 112.49, 3349.35],
        [-646.49, 112.49, 3349.35, -635.13, 112.49, 3365.28, -638.42, 109.29, 3343.64],
        [-638.42, 109.29, 3343.64, -635.13, 112.49, 3365.28, -618.56, 109.31, 3371.61],
        [-635.13, 112.49, 3365.28, -622.9, 112.49, 3382.42, -618.56, 109.31, 3371.61],
        [-622.9, 112.49, 3382.42, -611.3, 108.03, 3375, -618.56, 109.31, 3371.61],
        [-618.56, 109.31, 3371.61, -611.3, 108.03, 3375, -615.34, 108.03, 3369.32]
      ]
    }],
    outline: [[-639.9, 3368.7], [-627.85, 3385.9], [-612.4, 3375.05], [-615.3, 3370.85], [-618.3, 3372.95], [-629.9, 3356.4], [-635.25, 3356.05], [-630.9, 3362.25]],
    doors: [
      { on: [[-639.9, 3368.7], [-627.85, 3385.9]], s: 10.5, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The barn against the big barn's east end under two dark saddle roofs (batches 0 and 2 of 11/1744/978). No photograph
    // shows it (Mapillary has no views of the Clavadelerstrasse's farms; no web search for an unnamed building): dark
    // boards over a rubble foot and a hay door are guessed.
    id: 'w1530748716', name: 'the barn east of the big barn (w1530748716)',
    exclude: [{ x: -619.2, z: 3384.6, r: 3 }, { x: -614.2, z: 3380.7, r: 3 }],
    floor: 98.19, storey: 2.65, base: 97.14, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 100.84, colour: C.barn },
    winUpTo: 100.84,
    parts: [
      { ring: [[-612.77, 3390.32], [-614.59, 3391.62], [-616.88, 3388.51], [-620.23, 3390.89], [-627.25, 3381.04], [-622.04, 3377.32]], roof: 0 },
      { ring: [[-622.81, 3376.25], [-615.59, 3371.1], [-605.56, 3385.17], [-612.77, 3390.32]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-620.34, 105.21, 3391.59, -616.99, 106.45, 3389.2, -627.95, 105.21, 3380.92],
        [-622.33, 107.29, 3376.92, -627.95, 105.21, 3380.92, -622.04, 107.29, 3377.32],
        [-627.95, 105.21, 3380.92, -616.99, 106.45, 3389.2, -622.04, 107.29, 3377.32],
        [-622.04, 107.29, 3377.32, -616.99, 106.45, 3389.2, -612.77, 107.29, 3390.32],
        [-616.99, 106.45, 3389.2, -614.7, 106.47, 3392.31, -612.77, 107.29, 3390.32],
        [-610.81, 108.01, 3388.92, -612.77, 107.29, 3390.32, -610.52, 108.01, 3389.33],
        [-612.77, 107.29, 3390.32, -614.7, 106.47, 3392.31, -610.52, 108.01, 3389.33]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-621.16, 109.51, 3375.07, -611.12, 109.51, 3389.14, -604.86, 105.84, 3385.29],
        [-604.86, 105.84, 3385.29, -611.12, 109.51, 3389.14, -610.83, 109.51, 3389.55],
        [-610.83, 109.51, 3389.55, -611.12, 109.51, 3389.14, -612.89, 107.71, 3391.02],
        [-611.12, 109.51, 3389.14, -621.16, 109.51, 3375.07, -612.89, 107.71, 3391.02],
        [-612.89, 107.71, 3391.02, -621.16, 109.51, 3375.07, -623.51, 107.71, 3376.13],
        [-623.51, 107.71, 3376.13, -621.16, 109.51, 3375.07, -621.45, 109.51, 3374.66],
        [-621.45, 109.51, 3374.66, -621.16, 109.51, 3375.07, -615.47, 105.84, 3370.4],
        [-621.16, 109.51, 3375.07, -604.86, 105.84, 3385.29, -615.47, 105.84, 3370.4]
      ]
    }],
    outline: [[-605.56, 3385.17], [-615.59, 3371.1], [-622.81, 3376.25], [-622.04, 3377.32], [-627.25, 3381.04], [-620.23, 3390.89], [-616.88, 3388.51], [-614.59, 3391.62]],
    doors: [
      { on: [[-616.88, 3388.51], [-614.59, 3391.62]], s: 1.93, w: 2.96, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-605.56, 3385.17], [-615.59, 3371.1]], s: 8.64, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The house Uf Chlaasisch at Clavadelerstrasse 30 (two storeys) under a dark saddle roof (batch 5 of 11/1744/977). No
    // photograph shows it (Mapillary has no views here; a web search for its name and address found only other houses, the
    // clinic at Clavadel and interiors of holiday flats): a Walser house is guessed: whitewashed stone under dark logs,
    // brown shutters, a carved balcony.
    id: 'w128029556', name: 'Uf Chlaasisch (Clavadelerstrasse 30)',
    exclude: [{ x: -598.6, z: 3464.7, r: 3 }],
    floor: 84.26, storey: 2.73, base: 83.21, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 89.72, colour: C.logs },
    parts: [
      { ring: [[-594.22, 3466.72], [-591.42, 3464.01], [-597.56, 3457.66], [-604.09, 3463.98], [-602.65, 3465.47], [-605.82, 3468.54], [-602.48, 3472], [-595.55, 3465.35]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-602.52, 93.06, 3474.11, -604.6, 94.28, 3469.8, -605.68, 94.28, 3470.85],
        [-605.68, 94.28, 3470.85, -604.6, 94.28, 3469.8, -607.94, 93.04, 3468.51],
        [-607.94, 93.04, 3468.51, -604.6, 94.28, 3469.8, -604.77, 93.03, 3465.43],
        [-604.6, 94.28, 3469.8, -594.9, 94.28, 3460.41, -604.77, 93.03, 3465.43],
        [-606.21, 92.24, 3463.94, -604.77, 93.03, 3465.43, -597.53, 92.24, 3455.54],
        [-604.77, 93.03, 3465.43, -594.9, 94.28, 3460.41, -597.53, 92.24, 3455.54],
        [-597.53, 92.24, 3455.54, -594.9, 94.28, 3460.41, -593.82, 94.28, 3459.37],
        [-593.82, 94.28, 3459.37, -594.9, 94.28, 3460.41, -589.3, 92.54, 3464.04],
        [-594.26, 92.54, 3468.84, -589.3, 92.54, 3464.04, -595.59, 93.05, 3467.46],
        [-589.3, 92.54, 3464.04, -594.9, 94.28, 3460.41, -595.59, 93.05, 3467.46],
        [-594.9, 94.28, 3460.41, -604.6, 94.28, 3469.8, -595.59, 93.05, 3467.46],
        [-604.6, 94.28, 3469.8, -602.52, 93.06, 3474.11, -595.59, 93.05, 3467.46]
      ]
    }],
    outline: [[-594.22, 3466.72], [-591.42, 3464.01], [-597.56, 3457.66], [-604.09, 3463.98], [-602.65, 3465.47], [-605.82, 3468.54], [-602.48, 3472], [-595.55, 3465.35]],
    doors: [
      { on: [[-591.42, 3464.01], [-597.56, 3457.66]], s: 4.42, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-600.9, 3467.48, 95.18]]
  },
  {
    // Chalet Margrith at Clavadelerstrasse 35 (three storeys) under a dark saddle roof (batch 3 of 11/1744/978) with a
    // lower wing on its north-west (batch 1). No photograph shows it (Mapillary has no views here; a web search for its
    // name and address found only other houses, the clinic at Clavadel and interiors of holiday flats): white render under
    // a top storey of dark logs, green shutters and timber balconies are guessed (the web photographs of a Chalet Margrith
    // the search found stand before the Jungfrau, not here).
    id: 'w128029516', name: 'Chalet Margrith (Clavadelerstrasse 35)',
    exclude: [{ x: -590.3, z: 3408.6, r: 3 }, { x: -594.4, z: 3400.4, r: 3 }],
    floor: 95.55, storey: 2.99, base: 94.5, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 101.53, colour: C.logs },
    parts: [
      { ring: [[-582.66, 3407.77], [-589.14, 3416.28], [-598, 3409.53], [-591.52, 3401.03]], roof: 0 },
      { ring: [[-595.04, 3405.65], [-599.53, 3402.23], [-594.75, 3395.95], [-589.28, 3400.11], [-590.54, 3401.77]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-588.95, 104.47, 3417.68, -593.71, 107.19, 3412.8, -594.32, 107.19, 3413.59],
        [-594.32, 107.19, 3413.59, -593.71, 107.19, 3412.8, -599.4, 104.44, 3409.72],
        [-599.4, 104.44, 3409.72, -593.71, 107.19, 3412.8, -594.73, 104.44, 3403.59],
        [-594.73, 104.44, 3403.59, -593.71, 107.19, 3412.8, -593.29, 104.86, 3403.32],
        [-593.71, 107.19, 3412.8, -587.23, 107.19, 3404.29, -593.29, 104.86, 3403.32],
        [-593.29, 104.86, 3403.32, -587.23, 107.19, 3404.29, -593.07, 104.44, 3401.41],
        [-593.07, 104.44, 3401.41, -587.23, 107.19, 3404.29, -591.71, 104.44, 3399.62],
        [-591.71, 104.44, 3399.62, -587.23, 107.19, 3404.29, -586.63, 107.19, 3403.49],
        [-586.63, 107.19, 3403.49, -587.23, 107.19, 3404.29, -581.26, 104.47, 3407.58],
        [-587.23, 107.19, 3404.29, -593.71, 107.19, 3412.8, -581.26, 104.47, 3407.58],
        [-593.71, 107.19, 3412.8, -588.95, 104.47, 3417.68, -581.26, 104.47, 3407.58]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-597.77, 107.07, 3399.91, -593.29, 107.07, 3403.32, -591.52, 106.33, 3401.02],
        [-591.52, 106.33, 3401.02, -593.29, 107.07, 3403.32, -593.27, 107.07, 3403.33],
        [-593.27, 107.07, 3403.33, -593.29, 107.07, 3403.32, -595.04, 105.94, 3405.65],
        [-593.29, 107.07, 3403.32, -597.77, 107.07, 3399.91, -595.04, 105.94, 3405.65],
        [-595.64, 105.55, 3406.44, -595.04, 105.94, 3405.65, -600.93, 105.55, 3402.42],
        [-595.04, 105.94, 3405.65, -597.77, 107.07, 3399.91, -600.93, 105.55, 3402.42],
        [-600.93, 105.55, 3402.42, -597.77, 107.07, 3399.91, -598.56, 107.07, 3399.31],
        [-598.56, 107.07, 3399.31, -597.77, 107.07, 3399.91, -594.94, 105.55, 3394.55],
        [-597.77, 107.07, 3399.91, -591.52, 106.33, 3401.02, -594.94, 105.55, 3394.55],
        [-594.94, 105.55, 3394.55, -591.52, 106.33, 3401.02, -587.88, 105.55, 3399.92],
        [-591.52, 106.33, 3401.02, -590.54, 106.33, 3401.77, -587.88, 105.55, 3399.92],
        [-590.54, 106.33, 3401.77, -589.75, 106.33, 3402.38, -587.88, 105.55, 3399.92]
      ]
    }],
    outline: [[-595.04, 3405.65], [-598, 3409.53], [-589.14, 3416.28], [-582.66, 3407.77], [-590.54, 3401.77], [-589.28, 3400.11], [-594.75, 3395.95], [-599.53, 3402.23]],
    balconies: [
      { on: [[-598, 3409.53], [-589.14, 3416.28]], s0: 0.5, s1: 10.5, floors: [98.54, 101.53], depth: 1.3, rail: 'timber' },
      { on: [[-599.53, 3402.23], [-595.04, 3405.65]], s0: 0.5, s1: 5, floors: [101.53], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-598, 3409.53], [-589.14, 3416.28]], s: 5.57, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-594.58, 3401.21, 107.97]]
  },
  {
    // The house Eggali at Clavadelerstrasse 37 (two storeys) under a dark saddle roof (batch 7 of 11/1744/977); the
    // survey's slab at the ground west of it (batches 3 and 6, a yard over a cellar) is taken out with it. No photograph
    // shows it (Mapillary has no views here; a web search for its name and address found only other houses, the clinic at
    // Clavadel and interiors of holiday flats): cream render under a top storey of larch, brown shutters and timber
    // balconies are guessed.
    id: 'w128029435', name: 'Eggali (Clavadelerstrasse 37)',
    exclude: [{ x: -532.7, z: 3448.4, r: 3 }, { x: -540.6, z: 3433.8, r: 3 }],
    floor: 107.09, storey: 3.06, base: 106.04, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 113.21, colour: C.larch },
    parts: [
      { ring: [[-532.19, 3457.44], [-523.73, 3447.54], [-533.19, 3439.45], [-541.65, 3449.35]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-528.77, 119.22, 3443.24, -537.23, 119.22, 3453.13, -521.62, 116.04, 3447.38],
        [-521.62, 116.04, 3447.38, -537.23, 119.22, 3453.13, -532.03, 116.04, 3459.55],
        [-532.03, 116.04, 3459.55, -537.23, 119.22, 3453.13, -538.2, 119.22, 3454.27],
        [-538.2, 119.22, 3454.27, -537.23, 119.22, 3453.13, -543.77, 116.12, 3449.52],
        [-543.77, 116.12, 3449.52, -537.23, 119.22, 3453.13, -533.36, 116.12, 3437.34],
        [-537.23, 119.22, 3453.13, -528.77, 119.22, 3443.24, -533.36, 116.12, 3437.34],
        [-533.36, 116.12, 3437.34, -528.77, 119.22, 3443.24, -527.79, 119.22, 3442.1],
        [-528.77, 119.22, 3443.24, -521.62, 116.04, 3447.38, -527.79, 119.22, 3442.1]
      ]
    }],
    outline: [[-532.19, 3457.44], [-523.73, 3447.54], [-533.19, 3439.45], [-541.65, 3449.35]],
    balconies: [
      { on: [[-541.65, 3449.35], [-532.19, 3457.44]], s0: 0.5, s1: 11.75, floors: [110.15, 113.21], depth: 1.3, rail: 'timber' },
      { on: [[-541.65, 3449.35], [-532.19, 3457.44]], s0: 4.75, s1: 7, floors: [116.27], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-523.73, 3447.54], [-533.19, 3439.45]], s: 6.22, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-533.87, 3450.6, 120.12]]
  },
  {
    // The barn of 1900 at Clavadelerstrasse 39.1 under a dark saddle roof (batch 2 of 11/1744/977). No photograph shows it
    // (Mapillary has no views of the Clavadelerstrasse's farms; no web search for an unnamed building): dark boards over a
    // rubble foot and a hay door are guessed.
    id: 'w128029437', name: 'the barn at Clavadelerstrasse 39.1',
    exclude: [{ x: -526.6, z: 3499.9, r: 3 }],
    floor: 91.55, storey: 3.17, base: 90.5, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 94.72, colour: C.barn },
    winUpTo: 94.72,
    parts: [
      { ring: [[-517.74, 3500.47], [-528.82, 3491.29], [-535.6, 3499.47], [-524.52, 3508.65]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-528.96, 101.01, 3489.88, -532.07, 103.72, 3495.2, -516.33, 101.01, 3500.34],
        [-532.07, 103.72, 3495.2, -520.98, 103.72, 3504.39, -516.33, 101.01, 3500.34],
        [-516.33, 101.01, 3500.34, -520.98, 103.72, 3504.39, -520.21, 103.72, 3505.02],
        [-520.21, 103.72, 3505.02, -520.98, 103.72, 3504.39, -524.39, 101.01, 3510.06],
        [-520.98, 103.72, 3504.39, -532.07, 103.72, 3495.2, -524.39, 101.01, 3510.06],
        [-524.39, 101.01, 3510.06, -532.07, 103.72, 3495.2, -537.01, 101.01, 3499.6],
        [-537.01, 101.01, 3499.6, -532.07, 103.72, 3495.2, -532.84, 103.72, 3494.56],
        [-532.07, 103.72, 3495.2, -528.96, 101.01, 3489.88, -532.84, 103.72, 3494.56]
      ]
    }],
    outline: [[-517.74, 3500.47], [-528.82, 3491.29], [-535.6, 3499.47], [-524.52, 3508.65]],
    doors: [
      { on: [[-535.6, 3499.47], [-524.52, 3508.65]], s: 7.19, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The small shed south of the barn at Clavadelerstrasse 39.1 under a dark saddle roof (batch 1 of 11/1744/977). No
    // photograph shows it (Mapillary has no views of the Clavadelerstrasse's farms; no web search for an unnamed
    // building): dark boards over a rubble foot and a door are guessed.
    id: 'w128029438', name: 'the shed at the Clavadelerstrasse (w128029438)',
    exclude: [{ x: -526.1, z: 3520.3, r: 3 }],
    floor: 91.31, storey: 2.78, base: 90.26, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 94.09, colour: C.barn },
    winUpTo: 94.09,
    parts: [
      { ring: [[-522.15, 3520.05], [-526.78, 3516.38], [-530.17, 3520.47], [-525.62, 3524.24]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-523.16, 98.26, 3522.85, -523.93, 98.26, 3522.21, -525.49, 96.86, 3525.65],
        [-523.93, 98.26, 3522.21, -528.48, 98.26, 3518.43, -525.49, 96.86, 3525.65],
        [-525.49, 96.86, 3525.65, -528.48, 98.26, 3518.43, -531.58, 96.86, 3520.6],
        [-531.58, 96.86, 3520.6, -528.48, 98.26, 3518.43, -529.25, 98.26, 3517.79],
        [-529.25, 98.26, 3517.79, -528.48, 98.26, 3518.43, -526.92, 96.92, 3514.99],
        [-528.48, 98.26, 3518.43, -523.93, 98.26, 3522.21, -526.92, 96.92, 3514.99],
        [-526.92, 96.92, 3514.99, -523.93, 98.26, 3522.21, -520.72, 96.86, 3519.91],
        [-523.93, 98.26, 3522.21, -523.16, 98.26, 3522.85, -520.72, 96.86, 3519.91]
      ]
    }],
    outline: [[-522.15, 3520.05], [-526.78, 3516.38], [-530.17, 3520.47], [-525.62, 3524.24]],
    doors: [
      { on: [[-526.78, 3516.38], [-530.17, 3520.47]], s: 2.66, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The barn of 1900 at Clavadelerstrasse 37.2 under a dark saddle roof (batch 4 of 11/1744/977). No photograph shows it
    // (Mapillary has no views of the Clavadelerstrasse's farms; no web search for an unnamed building): dark boards over a
    // rubble foot and a hay door are guessed.
    id: 'w128029463', name: 'the barn at Clavadelerstrasse 37.2',
    exclude: [{ x: -503.7, z: 3421.9, r: 3 }],
    floor: 119.68, storey: 2.89, base: 118.63, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 122.57, colour: C.barn },
    winUpTo: 122.57,
    parts: [
      { ring: [[-506.11, 3415.14], [-510.86, 3422.5], [-501.36, 3428.63], [-496.61, 3421.27]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-512.24, 128.24, 3422.8, -508.23, 131.03, 3418.43, -509.07, 131.03, 3417.88],
        [-509.07, 131.03, 3417.88, -508.23, 131.03, 3418.43, -506.41, 128.24, 3413.76],
        [-506.41, 128.24, 3413.76, -508.23, 131.03, 3418.43, -495.23, 128.24, 3420.98],
        [-508.23, 131.03, 3418.43, -498.73, 131.03, 3424.56, -495.23, 128.24, 3420.98],
        [-495.23, 128.24, 3420.98, -498.73, 131.03, 3424.56, -497.89, 131.03, 3425.1],
        [-497.89, 131.03, 3425.1, -498.73, 131.03, 3424.56, -501.07, 128.24, 3430.02],
        [-498.73, 131.03, 3424.56, -508.23, 131.03, 3418.43, -501.07, 128.24, 3430.02],
        [-508.23, 131.03, 3418.43, -512.24, 128.24, 3422.8, -501.07, 128.24, 3430.02]
      ]
    }],
    outline: [[-506.11, 3415.14], [-510.86, 3422.5], [-501.36, 3428.63], [-496.61, 3421.27]],
    doors: [
      { on: [[-510.86, 3422.5], [-501.36, 3428.63]], s: 5.65, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The family house of 1900 at Clavadelerstrasse 39 (two storeys) under a dark saddle roof with a wing (batch 0 of
    // 11/1744/977). No photograph shows it (Mapillary has no views of the Clavadelerstrasse's farms; no web search for an
    // unnamed building): a Walser house is guessed: whitewashed stone under dark logs, green shutters, a carved balcony.
    id: 'w128029557', name: 'the family house at Clavadelerstrasse 39',
    exclude: [{ x: -505, z: 3505.2, r: 3 }],
    floor: 94.06, storey: 2.69, base: 93.01, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 99.44, colour: C.logs },
    parts: [
      { ring: [[-504.44, 3497.46], [-510.9, 3503.1], [-508.98, 3505.29], [-513.39, 3509.16], [-509.91, 3513.14], [-501.86, 3506.11], [-499.37, 3508.96], [-496.55, 3506.5]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-497.63, 102.21, 3503.75, -500.27, 102.21, 3500.72, -499.1, 102.84, 3503.58],
        [-499.1, 102.84, 3503.58, -500.27, 102.21, 3500.72, -500.84, 102.84, 3501.59],
        [-500.27, 102.21, 3500.72, -501.02, 102.23, 3501.38, -500.84, 102.84, 3501.59],
        [-497.63, 102.21, 3503.75, -499.1, 102.84, 3503.58, -498.38, 102.21, 3504.41],
        [-511.4, 104.07, 3511.43, -501.95, 104.03, 3503.28, -500.53, 104.07, 3501.94],
        [-497.63, 102.21, 3503.75, -499.78, 104.07, 3501.28, -499.1, 102.84, 3503.58],
        [-499.78, 104.07, 3501.28, -500.53, 104.07, 3501.94, -499.1, 102.84, 3503.58],
        [-500.53, 104.07, 3501.94, -501.91, 104.03, 3503.25, -499.1, 102.84, 3503.58],
        [-501.91, 104.03, 3503.25, -501.93, 104.04, 3503.27, -499.1, 102.84, 3503.58],
        [-501.93, 104.04, 3503.27, -498, 104.04, 3507.77, -499.1, 102.84, 3503.58],
        [-499.1, 102.84, 3503.58, -498, 104.04, 3507.77, -497.63, 102.21, 3503.75],
        [-497.63, 102.21, 3503.75, -498, 104.04, 3507.77, -495.14, 102.21, 3506.6],
        [-495.14, 102.21, 3506.6, -498, 104.04, 3507.77, -497.34, 104.04, 3508.52],
        [-497.34, 104.04, 3508.52, -498, 104.04, 3507.77, -499.46, 102.3, 3510.37],
        [-502.61, 102.3, 3506.77, -499.46, 102.3, 3510.37, -502.02, 102.78, 3506.26],
        [-499.46, 102.3, 3510.37, -498, 104.04, 3507.77, -502.02, 102.78, 3506.26],
        [-498, 104.04, 3507.77, -501.93, 104.04, 3503.27, -502.02, 102.78, 3506.26],
        [-501.93, 104.04, 3503.27, -501.95, 104.03, 3503.28, -502.02, 102.78, 3506.26],
        [-501.95, 104.03, 3503.28, -511.4, 104.07, 3511.43, -502.02, 102.78, 3506.26],
        [-501.86, 102.78, 3506.11, -502.02, 102.78, 3506.26, -501.2, 102.21, 3506.87],
        [-501.2, 102.21, 3506.87, -502.02, 102.78, 3506.26, -510, 102.21, 3514.56],
        [-502.02, 102.78, 3506.26, -511.4, 104.07, 3511.43, -510, 102.21, 3514.56],
        [-510, 102.21, 3514.56, -511.4, 104.07, 3511.43, -512.16, 104.07, 3512.09],
        [-512.16, 104.07, 3512.09, -511.4, 104.07, 3511.43, -514.79, 103, 3509.07],
        [-514.79, 103, 3509.07, -511.4, 104.07, 3511.43, -510.39, 102.99, 3505.2],
        [-511.4, 104.07, 3511.43, -500.53, 104.07, 3501.94, -510.39, 102.99, 3505.2],
        [-512.31, 102.21, 3503, -510.39, 102.99, 3505.2, -504.35, 102.21, 3496.05],
        [-510.39, 102.99, 3505.2, -500.53, 104.07, 3501.94, -504.35, 102.21, 3496.05],
        [-500.53, 104.07, 3501.94, -499.78, 104.07, 3501.28, -504.35, 102.21, 3496.05]
      ]
    }],
    outline: [[-504.44, 3497.46], [-510.9, 3503.1], [-508.98, 3505.29], [-513.39, 3509.16], [-509.91, 3513.14], [-501.86, 3506.11], [-499.37, 3508.96], [-496.55, 3506.5]],
    balconies: [
      { on: [[-513.39, 3509.16], [-509.91, 3513.14]], s0: 0.5, s1: 4.75, floors: [96.75], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-501.86, 3506.11], [-499.37, 3508.96]], s: 1.89, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-504.7, 3504.39, 104.97]]
  },
  {
    // The barn of 1900 at Sertigerstrasse 3.21 under a dark saddle roof (batch 0 of 11/1744/974). No photograph shows it
    // (Mapillary has no views of the Clavadelerstrasse's farms; no web search for an unnamed building): dark boards over a
    // rubble foot and a hay door are guessed.
    id: 'w128029457', name: 'the barn at Sertigerstrasse 3.21',
    exclude: [{ x: -500.6, z: 3753.5, r: 3 }],
    floor: 44.09, storey: 2.98, base: 43.04, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 47.07, colour: C.barn },
    winUpTo: 47.07,
    parts: [
      { ring: [[-494.6, 3753.72], [-499.13, 3747.66], [-506.73, 3753.36], [-502.2, 3759.41]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-496.08, 54.78, 3750.06, -496.88, 54.78, 3750.67, -493.2, 53.01, 3753.92],
        [-493.2, 53.01, 3753.92, -496.88, 54.78, 3750.67, -502.4, 53.01, 3760.81],
        [-496.88, 54.78, 3750.67, -504.48, 54.78, 3756.36, -502.4, 53.01, 3760.81],
        [-502.4, 53.01, 3760.81, -504.48, 54.78, 3756.36, -505.28, 54.78, 3756.96],
        [-505.28, 54.78, 3756.96, -504.48, 54.78, 3756.36, -508.13, 53.01, 3753.15],
        [-508.13, 53.01, 3753.15, -504.48, 54.78, 3756.36, -498.93, 53.01, 3746.26],
        [-504.48, 54.78, 3756.36, -496.88, 54.78, 3750.67, -498.93, 53.01, 3746.26],
        [-496.88, 54.78, 3750.67, -496.08, 54.78, 3750.06, -498.93, 53.01, 3746.26]
      ]
    }],
    outline: [[-494.6, 3753.72], [-499.13, 3747.66], [-506.73, 3753.36], [-502.2, 3759.41]],
    doors: [
      { on: [[-506.73, 3753.36], [-502.2, 3759.41]], s: 3.78, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-499.13, 3747.66], [-506.73, 3753.36]], s: 4.75, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The house at Egga-Bodenstrasse 2 (three storeys) under a dark saddle roof (batch 1 of 11/1745/976). No photograph
    // shows it (Mapillary has no views of the Egga-Bodenstrasse; no web search for an unnamed building): white render
    // under a top storey of dark logs, green shutters and timber balconies are guessed.
    id: 'w128029431', name: 'the house at Egga-Bodenstrasse 2',
    exclude: [{ x: -473.4, z: 3604.9, r: 3 }],
    floor: 100.01, storey: 2.88, base: 98.96, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 105.77, colour: C.logs },
    parts: [
      { ring: [[-476.4, 3598.95], [-480.15, 3604.53], [-470.68, 3610.95], [-466.79, 3605.16]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-471.05, 111.29, 3601.22, -471.06, 111.29, 3601.22, -465.39, 108.63, 3604.88],
        [-471.06, 111.29, 3601.22, -471.61, 111.29, 3602.05, -465.39, 108.63, 3604.88],
        [-465.39, 108.63, 3604.88, -471.61, 111.29, 3602.05, -470.41, 108.63, 3612.34],
        [-471.61, 111.29, 3602.05, -475.44, 111.29, 3607.73, -470.41, 108.63, 3612.34],
        [-470.41, 108.63, 3612.34, -475.44, 111.29, 3607.73, -475.99, 111.29, 3608.56],
        [-475.99, 111.29, 3608.56, -475.44, 111.29, 3607.73, -481.54, 108.63, 3604.8],
        [-481.54, 108.63, 3604.8, -475.44, 111.29, 3607.73, -476.68, 108.63, 3597.58],
        [-475.44, 111.29, 3607.73, -471.61, 111.29, 3602.05, -476.68, 108.63, 3597.58],
        [-471.61, 111.29, 3602.05, -471.06, 111.29, 3601.22, -476.68, 108.63, 3597.58]
      ]
    }],
    outline: [[-476.4, 3598.95], [-480.15, 3604.53], [-470.68, 3610.95], [-466.79, 3605.16]],
    balconies: [
      { on: [[-480.15, 3604.53], [-470.68, 3610.95]], s0: 0.5, s1: 3.75, floors: [105.77], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-466.79, 3605.16], [-476.4, 3598.95]], s: 5.72, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-473.53, 3603.29, 112.19]]
  },
  {
    // The house of 1962 at Egga-Bodenstrasse 4 (two storeys) under a dark saddle roof (batch 2 of 11/1745/976). No
    // photograph shows it (Mapillary has no views of the Egga-Bodenstrasse; no web search for an unnamed building): cream
    // render under a top storey of larch, brown shutters and timber balconies are guessed.
    id: 'w128029511', name: 'the house at Egga-Bodenstrasse 4',
    exclude: [{ x: -449.6, z: 3615.4, r: 3 }],
    floor: 101.78, storey: 2.81, base: 100.73, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 107.4, colour: C.larch },
    parts: [
      { ring: [[-445.46, 3620.53], [-443.15, 3613.87], [-453.9, 3610.39], [-456.13, 3616.79]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-451.17, 112.54, 3619.59, -450.84, 112.54, 3618.65, -457.4, 110.22, 3617.41],
        [-457.4, 110.22, 3617.41, -450.84, 112.54, 3618.65, -454.52, 110.22, 3609.13],
        [-450.84, 112.54, 3618.65, -448.57, 112.54, 3612.11, -454.52, 110.22, 3609.13],
        [-454.52, 110.22, 3609.13, -448.57, 112.54, 3612.11, -448.24, 112.54, 3611.17],
        [-448.24, 112.54, 3611.17, -448.57, 112.54, 3612.11, -441.87, 110.22, 3613.24],
        [-441.87, 110.22, 3613.24, -448.57, 112.54, 3612.11, -444.84, 110.22, 3621.81],
        [-448.57, 112.54, 3612.11, -450.84, 112.54, 3618.65, -444.84, 110.22, 3621.81],
        [-450.84, 112.54, 3618.65, -451.17, 112.54, 3619.59, -444.84, 110.22, 3621.81]
      ]
    }],
    outline: [[-445.46, 3620.53], [-443.15, 3613.87], [-453.9, 3610.39], [-456.13, 3616.79]],
    balconies: [
      { on: [[-453.9, 3610.39], [-456.13, 3616.79]], s0: 0.5, s1: 6.25, floors: [104.59, 107.4], depth: 1.3, rail: 'timber' },
      { on: [[-456.13, 3616.79], [-445.46, 3620.53]], s0: 0.5, s1: 3, floors: [104.59], depth: 1.3, rail: 'timber' },
      { on: [[-456.13, 3616.79], [-445.46, 3620.53]], s0: 0.5, s1: 10.75, floors: [107.4], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-443.15, 3613.87], [-453.9, 3610.39]], s: 5.65, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-449.29, 3616.94, 113.44]]
  },
  {
    // The house at Egga-Bodenstrasse 3 (three storeys) under a dark saddle roof with a lean-to on its north (batch 5 of
    // 11/1745/975). No photograph shows it (Mapillary has no views of the Egga-Bodenstrasse; no web search for an unnamed
    // building): a Walser house is guessed: whitewashed stone under dark logs, green shutters, a carved balcony.
    id: 'w128029466', name: 'the house at Egga-Bodenstrasse 3',
    exclude: [{ x: -367.7, z: 3643.1, r: 3 }],
    floor: 106.16, storey: 3.3, base: 105.11, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 109.46, colour: C.logs },
    parts: [
      { ring: [[-376.96, 3638.94], [-363.78, 3636.23], [-363.54, 3637.41], [-361.59, 3637.01], [-360.63, 3639.01], [-358.52, 3649.31], [-360.66, 3649.76], [-361.56, 3645.41], [-375.05, 3648.19]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-361.45, 114.35, 3645.95, -361.56, 114.35, 3645.41, -362.23, 114.58, 3645.55],
        [-362.23, 114.58, 3645.55, -361.45, 114.35, 3645.95, -360.99, 114.27, 3646.06],
        [-360.99, 114.27, 3646.06, -361.45, 114.35, 3645.95, -361.15, 114.27, 3646.1],
        [-363.54, 114.46, 3637.41, -362.8, 114.22, 3637.26, -363.66, 114.46, 3636.79],
        [-363.66, 114.46, 3636.79, -362.8, 114.22, 3637.26, -363.69, 114.46, 3636.68],
        [-363.69, 114.46, 3636.68, -362.8, 114.22, 3637.26, -361.17, 113.62, 3636.16],
        [-361.17, 113.62, 3636.16, -362.8, 114.22, 3637.26, -359.92, 113.38, 3638.77],
        [-362.8, 114.22, 3637.26, -360.99, 114.22, 3646.06, -359.92, 113.38, 3638.77],
        [-359.92, 113.38, 3638.77, -360.99, 114.22, 3646.06, -357.63, 113.38, 3649.9],
        [-357.63, 113.38, 3649.9, -360.99, 114.22, 3646.06, -361.25, 114.6, 3650.64],
        [-360.99, 114.22, 3646.06, -361.15, 114.27, 3646.1, -361.25, 114.6, 3650.64],
        [-361.15, 114.27, 3646.1, -361.45, 114.35, 3645.95, -361.25, 114.6, 3650.64],
        [-361.25, 114.6, 3650.64, -361.45, 114.35, 3645.95, -362.29, 114.6, 3645.56],
        [-361.45, 114.35, 3645.95, -362.23, 114.58, 3645.55, -362.29, 114.6, 3645.56],
        [-361.45, 114.35, 3645.95, -362.23, 114.58, 3645.55, -361.4, 114.27, 3646.15],
        [-362.23, 114.58, 3645.55, -362.29, 114.58, 3645.56, -361.4, 114.27, 3646.15],
        [-361.4, 114.27, 3646.15, -362.29, 114.58, 3645.56, -375.64, 114.27, 3649.07],
        [-362.29, 114.58, 3645.56, -362.3, 114.6, 3645.52, -375.64, 114.27, 3649.07],
        [-362.3, 114.6, 3645.52, -376.02, 116.59, 3643.47, -375.64, 114.27, 3649.07],
        [-375.64, 114.27, 3649.07, -376.02, 116.59, 3643.47, -376.76, 116.59, 3643.62],
        [-376.76, 116.59, 3643.62, -376.02, 116.59, 3643.47, -377.84, 114.27, 3638.35],
        [-363.2, 114.27, 3635.34, -377.84, 114.27, 3638.35, -362.8, 115.11, 3637.26],
        [-377.84, 114.27, 3638.35, -376.02, 116.59, 3643.47, -362.8, 115.11, 3637.26],
        [-362.8, 115.11, 3637.26, -376.02, 116.59, 3643.47, -362.12, 116.59, 3640.61],
        [-376.02, 116.59, 3643.47, -362.3, 114.6, 3645.52, -362.12, 116.59, 3640.61],
        [-362.3, 114.6, 3645.52, -362.23, 114.58, 3645.55, -362.12, 116.59, 3640.61],
        [-362.23, 114.58, 3645.55, -360.99, 114.27, 3646.06, -362.12, 116.59, 3640.61]
      ]
    }],
    steps: [
      [-362.8, 115.11, 3637.26, -362.12, 116.59, 3640.61, -362.8, 114.22, 3637.26],
      [-362.8, 114.22, 3637.26, -362.12, 116.59, 3640.61, -360.99, 114.22, 3646.06],
      [-362.12, 116.59, 3640.61, -360.99, 114.27, 3646.06, -360.99, 114.22, 3646.06]
    ],
    outline: [[-376.96, 3638.94], [-363.78, 3636.23], [-363.54, 3637.41], [-361.59, 3637.01], [-360.63, 3639.01], [-358.52, 3649.31], [-360.66, 3649.76], [-361.56, 3645.41], [-375.05, 3648.19]],
    balconies: [
      { on: [[-375.05, 3648.19], [-361.56, 3645.41]], s0: 0.5, s1: 13.25, floors: [109.46], depth: 1.1, rail: 'carved' },
      { on: [[-376.96, 3638.94], [-375.05, 3648.19]], s0: 0.5, s1: 8.75, floors: [109.46], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-361.56, 3645.41], [-360.66, 3649.76]], s: 2.22, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-371.45, 3643.45, 117.49]]
  },
  {
    // The house of flats of 1900 at Clavadelerstrasse 41 (two storeys on the slope) under a dark saddle roof (batch 2 of
    // 11/1745/975). No photograph shows it (Mapillary has no views of the Egga-Bodenstrasse; no web search for an unnamed
    // building): a Walser house is guessed: whitewashed stone under dark logs, green shutters, a carved balcony.
    id: 'w128029440', name: 'the house of flats at Clavadelerstrasse 41',
    exclude: [{ x: -360.6, z: 3725.4, r: 3 }],
    floor: 73.5, storey: 2.65, base: 72.45, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 78.8, colour: C.logs },
    parts: [
      { ring: [[-351.61, 3726.39], [-361.36, 3716.41], [-369.55, 3724.41], [-359.8, 3734.39]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-357.26, 84.73, 3719.18, -357.97, 84.73, 3719.88, -350.2, 81.33, 3726.41],
        [-350.2, 81.33, 3726.41, -357.97, 84.73, 3719.88, -359.82, 81.33, 3735.8],
        [-357.97, 84.73, 3719.88, -366.17, 84.73, 3727.87, -359.82, 81.33, 3735.8],
        [-359.82, 81.33, 3735.8, -366.17, 84.73, 3727.87, -366.88, 84.73, 3728.57],
        [-366.88, 84.73, 3728.57, -366.17, 84.73, 3727.87, -370.96, 82.51, 3724.39],
        [-370.96, 82.51, 3724.39, -366.17, 84.73, 3727.87, -361.34, 82.51, 3715],
        [-366.17, 84.73, 3727.87, -357.97, 84.73, 3719.88, -361.34, 82.51, 3715],
        [-357.97, 84.73, 3719.88, -357.26, 84.73, 3719.18, -361.34, 82.51, 3715]
      ]
    }],
    outline: [[-351.61, 3726.39], [-361.36, 3716.41], [-369.55, 3724.41], [-359.8, 3734.39]],
    balconies: [
      { on: [[-369.55, 3724.41], [-359.8, 3734.39]], s0: 0.5, s1: 5.75, floors: [76.15], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-369.55, 3724.41], [-359.8, 3734.39]], s: 6.98, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-361.26, 3721.82, 85.63]]
  },
  {
    // The barn of 1975 at Clavadelerstrasse 41.1 under a dark saddle roof (batch 0 of 11/1745/974). No photograph shows it
    // (Mapillary has no views of the Egga-Bodenstrasse; no web search for an unnamed building): dark boards over a rubble
    // foot and a hay door are guessed.
    id: 'w128029434', name: 'the barn at Clavadelerstrasse 41.1',
    exclude: [{ x: -338.9, z: 3754.3, r: 3 }],
    floor: 72.35, storey: 2.65, base: 71.3, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 75, colour: C.barn },
    winUpTo: 75,
    parts: [
      { ring: [[-332.3, 3755.93], [-340.87, 3747.91], [-345.45, 3752.8], [-336.88, 3760.82]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-343.15, 81.29, 3750.34, -334.57, 81.29, 3758.35, -330.89, 79.85, 3755.88],
        [-330.89, 79.85, 3755.88, -334.57, 81.29, 3758.35, -333.84, 81.29, 3759.04],
        [-333.84, 81.29, 3759.04, -334.57, 81.29, 3758.35, -336.83, 79.85, 3762.23],
        [-334.57, 81.29, 3758.35, -343.15, 81.29, 3750.34, -336.83, 79.85, 3762.23],
        [-336.83, 79.85, 3762.23, -343.15, 81.29, 3750.34, -346.86, 79.85, 3752.84],
        [-346.86, 79.85, 3752.84, -343.15, 81.29, 3750.34, -343.88, 81.29, 3749.65],
        [-343.88, 81.29, 3749.65, -343.15, 81.29, 3750.34, -340.92, 79.85, 3746.49],
        [-343.15, 81.29, 3750.34, -330.89, 79.85, 3755.88, -340.92, 79.85, 3746.49]
      ]
    }],
    outline: [[-332.3, 3755.93], [-340.87, 3747.91], [-345.45, 3752.8], [-336.88, 3760.82]],
    doors: [
      { on: [[-345.45, 3752.8], [-336.88, 3760.82]], s: 5.87, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-332.3, 3755.93], [-340.87, 3747.91]], s: 5.87, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The stable of 2010 at Egga-Bodenstrasse 5.3 (210 m²) under a gentle roof of one pitch (batch 0 of 11/1745/975). No
    // photograph shows it (Mapillary has no views of the Egga-Bodenstrasse; no web search for an unnamed building): boards
    // of fresh larch over a concrete foot, a grey roof and wide doors are guessed.
    id: 'w965237032', name: 'the stable at Egga-Bodenstrasse 5.3',
    exclude: [{ x: -335.7, z: 3626.5, r: 3 }],
    floor: 104.38, storey: 3.3, base: 103.33, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 107.68, colour: C.freshLarch },
    winUpTo: 107.68,
    parts: [
      { ring: [[-324.05, 3633.08], [-330.1, 3638.68], [-347.41, 3620.01], [-341.36, 3614.41]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-330.1, 112.53, 3638.68, -324.05, 111.78, 3633.08, -347.41, 112.53, 3620.01],
        [-347.41, 112.53, 3620.01, -324.05, 111.78, 3633.08, -341.36, 111.78, 3614.41]
      ]
    }],
    outline: [[-324.05, 3633.08], [-330.1, 3638.68], [-347.41, 3620.01], [-341.36, 3614.41]],
    doors: [
      { on: [[-347.41, 3620.01], [-330.1, 3638.68]], s: 12.73, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-324.05, 3633.08], [-341.36, 3614.41]], s: 12.73, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The house of flats of 1900 at Egga-Bodenstrasse 5 (three storeys) under a dark saddle roof (batch 6 of 11/1746/975).
    // No photograph shows it (Mapillary has no views of the Egga-Bodenstrasse; no web search for an unnamed building): a
    // Walser house is guessed: whitewashed stone under dark logs, brown shutters, a carved balcony.
    id: 'w128029491', name: 'the house of flats at Egga-Bodenstrasse 5',
    exclude: [{ x: -312.6, z: 3672.7, r: 3 }],
    floor: 106.79, storey: 2.65, base: 105.74, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 114.74, colour: C.logs },
    parts: [
      { ring: [[-304.99, 3669.76], [-316.81, 3665.76], [-320.16, 3675.65], [-308.34, 3679.65]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-316.48, 118.28, 3676.89, -312.66, 120.49, 3678.19, -313.13, 118.28, 3667],
        [-312.66, 120.49, 3678.19, -309.31, 120.49, 3668.3, -313.13, 118.28, 3667],
        [-313.13, 118.28, 3667, -309.31, 120.49, 3668.3, -312.81, 118.28, 3666.06],
        [-312.81, 118.28, 3666.06, -309.31, 120.49, 3668.3, -308.99, 120.49, 3667.35],
        [-308.99, 120.49, 3667.35, -309.31, 120.49, 3668.3, -303.73, 117.62, 3669.13],
        [-309.31, 120.49, 3668.3, -312.66, 120.49, 3678.19, -303.73, 117.62, 3669.13],
        [-303.73, 117.62, 3669.13, -312.66, 120.49, 3678.19, -307.72, 117.62, 3680.92],
        [-307.72, 117.62, 3680.92, -312.66, 120.49, 3678.19, -312.98, 120.49, 3679.14],
        [-312.66, 120.49, 3678.19, -316.48, 118.28, 3676.89, -312.98, 120.49, 3679.14],
        [-312.98, 120.49, 3679.14, -316.48, 118.28, 3676.89, -316.8, 118.28, 3677.84],
        [-316.8, 118.28, 3677.84, -316.48, 118.28, 3676.89, -321.43, 117.06, 3676.28],
        [-321.43, 117.06, 3676.28, -316.48, 118.28, 3676.89, -317.44, 117.06, 3664.49],
        [-316.48, 118.28, 3676.89, -313.13, 118.28, 3667, -317.44, 117.06, 3664.49],
        [-313.13, 118.28, 3667, -312.81, 118.28, 3666.06, -317.44, 117.06, 3664.49]
      ]
    }],
    outline: [[-304.99, 3669.76], [-316.81, 3665.76], [-320.16, 3675.65], [-308.34, 3679.65]],
    balconies: [
      { on: [[-316.81, 3665.76], [-320.16, 3675.65]], s0: 0.5, s1: 9.75, floors: [109.44], depth: 1.1, rail: 'carved' },
      { on: [[-320.16, 3675.65], [-308.34, 3679.65]], s0: 0.5, s1: 11.75, floors: [109.44], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-320.16, 3675.65], [-308.34, 3679.65]], s: 6.24, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-311.24, 3671.19, 121.39]]
  },
  {
    // The house at Clavadelerstrasse 43 (two storeys) under a dark saddle roof (batch 5 of 11/1746/974). No photograph
    // shows it (Mapillary has no views of the Egga-Bodenstrasse; no web search for an unnamed building): white render
    // under a top storey of dark logs, brown shutters and timber balconies are guessed.
    id: 'w128029405', name: 'the house at Clavadelerstrasse 43',
    exclude: [{ x: -312.8, z: 3780.8, r: 3 }],
    floor: 74.59, storey: 3.03, base: 73.54, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 80.65, colour: C.logs },
    parts: [
      { ring: [[-307.04, 3775.82], [-316.25, 3774.44], [-316.8, 3778.15], [-318.23, 3777.93], [-319.35, 3785.45], [-307.26, 3787.25], [-306.24, 3780.4]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-306.56, 85.08, 3779.01, -306.46, 86.01, 3781.86, -305.3, 85.08, 3779.2],
        [-305.3, 85.08, 3779.2, -306.46, 86.01, 3781.86, -305.72, 86.01, 3781.97],
        [-305.72, 86.01, 3781.97, -306.46, 86.01, 3781.86, -306.63, 84.13, 3788.1],
        [-306.63, 84.13, 3788.1, -306.46, 86.01, 3781.86, -320.2, 84.13, 3786.08],
        [-306.46, 86.01, 3781.86, -318.55, 86.01, 3780.06, -320.2, 84.13, 3786.08],
        [-320.2, 84.13, 3786.08, -318.55, 86.01, 3780.06, -319.29, 86.01, 3779.95],
        [-319.29, 86.01, 3779.95, -318.55, 86.01, 3780.06, -318.86, 85.05, 3777.08],
        [-318.86, 85.05, 3777.08, -318.55, 86.01, 3780.06, -317.44, 85.05, 3777.29],
        [-318.55, 86.01, 3780.06, -306.46, 86.01, 3781.86, -317.44, 85.05, 3777.29],
        [-306.46, 86.01, 3781.86, -306.56, 85.08, 3779.01, -317.44, 85.05, 3777.29],
        [-307.67, 83.8, 3774.96, -316.88, 83.8, 3773.59, -307.78, 84.05, 3775.71],
        [-316.88, 83.8, 3773.59, -317.44, 85.05, 3777.29, -307.78, 84.05, 3775.71],
        [-317.44, 85.05, 3777.29, -306.56, 85.08, 3779.01, -307.78, 84.05, 3775.71],
        [-307.04, 84.05, 3775.82, -307.78, 84.05, 3775.71, -307.14, 84.29, 3776.51],
        [-307.78, 84.05, 3775.71, -306.56, 85.08, 3779.01, -307.14, 84.29, 3776.51],
        [-307.14, 84.29, 3776.51, -306.56, 85.08, 3779.01, -306.95, 84.28, 3776.54],
        [-306.95, 84.28, 3776.54, -306.56, 85.08, 3779.01, -306.21, 84.28, 3776.65]
      ]
    }],
    steps: [
      [-306.95, 84.28, 3776.54, -307.42, 85.33, 3779.64, -307.42, 83.32, 3779.64],
      [-307.42, 83.32, 3779.64, -307.42, 85.33, 3779.64, -306.15, 83.32, 3779.83],
      [-307.42, 85.33, 3779.64, -306.15, 85.33, 3779.83, -306.15, 83.32, 3779.83],
      [-306.15, 83.32, 3779.83, -306.15, 85.33, 3779.83, -306.24, 83.15, 3780.4],
      [-306.15, 85.33, 3779.83, -306.46, 86.01, 3781.86, -306.24, 83.15, 3780.4]
    ],
    outline: [[-307.04, 3775.82], [-316.25, 3774.44], [-316.8, 3778.15], [-318.23, 3777.93], [-319.35, 3785.45], [-307.26, 3787.25], [-306.24, 3780.4]],
    balconies: [
      { on: [[-318.23, 3777.93], [-319.35, 3785.45]], s0: 0.5, s1: 7, floors: [77.62, 80.65], depth: 1.3, rail: 'timber' },
      { on: [[-319.35, 3785.45], [-307.26, 3787.25]], s0: 0.5, s1: 11.5, floors: [77.62, 80.65], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-307.26, 3787.25], [-306.24, 3780.4]], s: 3.46, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-310.34, 3780.37, 86.91]]
  },
  {
    // The barn of 1900 at Egga-Bodenstrasse 5.2 under two dark saddle roofs (batches 8 and 5 of 11/1746/975); the survey's
    // low slabs at the ground on its east and west (batches 2, 4, 1 and 9, a yard and a dung pit's cover) are taken out
    // with it. No photograph shows it (Mapillary has no views of the Egga-Bodenstrasse; no web search for an unnamed
    // building): dark boards over a rubble foot and hay doors are guessed.
    id: 'w128029412', name: 'the barn at Egga-Bodenstrasse 5.2',
    exclude: [{ x: -312.6, z: 3635.6, r: 3 }, { x: -304.2, z: 3641, r: 3 }, { x: -299.1, z: 3649.5, r: 3 }, { x: -311.7, z: 3646, r: 3 }],
    floor: 103.95, storey: 2.94, base: 102.9, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 106.89, colour: C.barn },
    winUpTo: 106.89,
    parts: [
      { ring: [[-313.06, 3639.78], [-318.78, 3633.34], [-311.91, 3627.23], [-306.18, 3633.67]], roof: 0 },
      { ring: [[-313.06, 3639.78], [-304.44, 3632.13], [-295.36, 3642.35], [-303.98, 3650]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-314.9, 113.36, 3628.88, -314.4, 113.36, 3629.44, -311.84, 111.65, 3626.17],
        [-305.62, 111.65, 3633.17, -311.84, 111.65, 3626.17, -306.18, 111.97, 3633.67],
        [-311.84, 111.65, 3626.17, -314.4, 113.36, 3629.44, -306.18, 111.97, 3633.67],
        [-306.18, 111.97, 3633.67, -314.4, 113.36, 3629.44, -308.67, 113.36, 3635.88],
        [-312.58, 111.49, 3639.36, -308.67, 113.36, 3635.88, -315.19, 111.49, 3636.42],
        [-308.67, 113.36, 3635.88, -314.4, 113.36, 3629.44, -315.19, 111.49, 3636.42],
        [-313.02, 111.28, 3639.75, -315.63, 111.28, 3636.81, -313.06, 111.26, 3639.78],
        [-308.95, 111.26, 3644.4, -313.06, 111.26, 3639.78, -309.51, 111, 3644.9],
        [-309.51, 111, 3644.9, -313.06, 111.26, 3639.78, -319.84, 111, 3633.27],
        [-313.06, 111.26, 3639.78, -315.63, 111.28, 3636.81, -319.84, 111, 3633.27],
        [-315.63, 111.28, 3636.81, -315.19, 111.49, 3636.42, -319.84, 111, 3633.27],
        [-315.19, 111.49, 3636.42, -314.4, 113.36, 3629.44, -319.84, 111, 3633.27],
        [-314.4, 113.36, 3629.44, -314.9, 113.36, 3628.88, -319.84, 111, 3633.27]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-294.3, 112.78, 3642.41, -299.65, 115.8, 3646.16, -299.15, 115.8, 3646.72],
        [-299.15, 115.8, 3646.72, -299.65, 115.8, 3646.16, -304.04, 113.18, 3651.06],
        [-304.04, 113.18, 3651.06, -299.65, 115.8, 3646.16, -314.12, 113.18, 3639.72],
        [-299.65, 115.8, 3646.16, -308.73, 115.8, 3635.94, -314.12, 113.18, 3639.72],
        [-314.12, 113.18, 3639.72, -308.73, 115.8, 3635.94, -309.23, 115.8, 3635.38],
        [-309.23, 115.8, 3635.38, -308.73, 115.8, 3635.94, -304.38, 112.78, 3631.07],
        [-308.73, 115.8, 3635.94, -299.65, 115.8, 3646.16, -304.38, 112.78, 3631.07],
        [-299.65, 115.8, 3646.16, -294.3, 112.78, 3642.41, -304.38, 112.78, 3631.07]
      ]
    }],
    outline: [[-303.98, 3650], [-295.36, 3642.35], [-304.44, 3632.13], [-306.18, 3633.67], [-311.91, 3627.23], [-318.78, 3633.34]],
    doors: [
      { on: [[-303.98, 3650], [-295.36, 3642.35]], s: 5.76, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-295.36, 3642.35], [-304.44, 3632.13]], s: 6.84, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The barn of 1900 at Clavadelerstrasse 45.1 under a tall dark saddle roof (batch 2 of 11/1746/974); the survey's slab
    // at the ground north-east of it (batches 0 and 7, a dung pit's cover) is taken out with it. No photograph shows it
    // (Mapillary has no views of the Egga-Bodenstrasse; no web search for an unnamed building): dark boards over a rubble
    // foot and a hay door are guessed.
    id: 'w128029531', name: 'the barn at Clavadelerstrasse 45.1',
    exclude: [{ x: -286, z: 3780.2, r: 3 }, { x: -281.9, z: 3774, r: 3 }],
    floor: 74.81, storey: 2.73, base: 73.76, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 77.54, colour: C.barn },
    winUpTo: 77.54,
    parts: [
      { ring: [[-276.76, 3778.47], [-289.19, 3771.39], [-295.25, 3782.02], [-282.79, 3789.12]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-278.59, 89.21, 3783.27, -279.24, 89.21, 3782.9, -282.51, 85.78, 3790.15],
        [-279.24, 89.21, 3782.9, -291.7, 89.21, 3775.8, -282.51, 85.78, 3790.15],
        [-282.51, 85.78, 3790.15, -291.7, 89.21, 3775.8, -296.27, 85.78, 3782.3],
        [-296.27, 85.78, 3782.3, -291.7, 89.21, 3775.8, -292.36, 89.21, 3775.43],
        [-292.36, 89.21, 3775.43, -291.7, 89.21, 3775.8, -289.47, 86.78, 3770.36],
        [-289.47, 86.78, 3770.36, -291.7, 89.21, 3775.8, -275.71, 86.78, 3778.21],
        [-291.7, 89.21, 3775.8, -279.24, 89.21, 3782.9, -275.71, 86.78, 3778.21],
        [-279.24, 89.21, 3782.9, -278.59, 89.21, 3783.27, -275.71, 86.78, 3778.21]
      ]
    }],
    outline: [[-276.76, 3778.47], [-289.19, 3771.39], [-295.25, 3782.02], [-282.79, 3789.12]],
    doors: [
      { on: [[-289.19, 3771.39], [-295.25, 3782.02]], s: 6.12, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-295.25, 3782.02], [-282.79, 3789.12]], s: 7.17, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The house at Clavadelerstrasse 45 (two storeys) under a dark saddle roof (batch 4 of 11/1746/974). No photograph
    // shows it (Mapillary has no views of the Egga-Bodenstrasse; no web search for an unnamed building): white render
    // under a top storey of larch, green shutters and timber balconies are guessed.
    id: 'w1452578186', name: 'the house at Clavadelerstrasse 45',
    exclude: [{ x: -281.6, z: 3797.2, r: 3 }],
    floor: 72.2, storey: 3.3, base: 71.15, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 75.5, colour: C.larch },
    parts: [
      { ring: [[-283.22, 3788.88], [-285.55, 3791.2], [-283.89, 3792.85], [-285.22, 3794.18], [-284.61, 3794.78], [-289.79, 3799.96], [-283.42, 3806.33], [-273.5, 3796.4], [-282.06, 3787.84]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-276.09, 82.76, 3792.75, -276.62, 82.76, 3793.28, -272.44, 81.1, 3796.4],
        [-276.62, 82.76, 3793.28, -286.55, 82.76, 3803.21, -272.44, 81.1, 3796.4],
        [-272.44, 81.1, 3796.4, -286.55, 82.76, 3803.21, -283.42, 81.1, 3807.39],
        [-283.42, 81.1, 3807.39, -286.55, 82.76, 3803.21, -287.08, 82.76, 3803.74],
        [-287.08, 82.76, 3803.74, -286.55, 82.76, 3803.21, -290.85, 80.55, 3799.96],
        [-290.85, 80.55, 3799.96, -286.55, 82.76, 3803.21, -285.68, 80.55, 3794.78],
        [-286.55, 82.76, 3803.21, -276.62, 82.76, 3793.28, -285.68, 80.55, 3794.78],
        [-286.28, 80.2, 3794.18, -285.68, 80.55, 3794.78, -284.95, 80.2, 3792.85],
        [-285.68, 80.55, 3794.78, -276.62, 82.76, 3793.28, -284.95, 80.2, 3792.85],
        [-283.9, 79.23, 3788.49, -286.61, 79.23, 3791.2, -283.22, 79.54, 3788.88],
        [-286.61, 79.23, 3791.2, -284.95, 80.2, 3792.85, -283.22, 79.54, 3788.88],
        [-283.22, 79.54, 3788.88, -284.95, 80.2, 3792.85, -282.79, 79.74, 3789.12],
        [-284.95, 80.2, 3792.85, -276.62, 82.76, 3793.28, -282.79, 79.74, 3789.12],
        [-276.62, 82.76, 3793.28, -276.09, 82.76, 3792.75, -282.79, 79.74, 3789.12],
        [-282.79, 79.74, 3789.12, -276.09, 82.76, 3792.75, -282.06, 79.57, 3787.84],
        [-282.06, 79.57, 3787.84, -276.09, 82.76, 3792.75, -281.67, 79.49, 3787.16]
      ]
    }],
    outline: [[-283.22, 3788.88], [-285.55, 3791.2], [-283.89, 3792.85], [-285.22, 3794.18], [-284.61, 3794.78], [-289.79, 3799.96], [-283.42, 3806.33], [-273.5, 3796.4], [-282.06, 3787.84]],
    balconies: [
      { on: [[-289.79, 3799.96], [-283.42, 3806.33]], s0: 0.5, s1: 8.5, floors: [75.5], depth: 1.3, rail: 'timber' },
      { on: [[-289.79, 3799.96], [-283.42, 3806.33]], s0: 1, s1: 8.5, floors: [78.8], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-283.42, 3806.33], [-273.5, 3796.4]], s: 7.02, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-280.57, 3795.96, 83.66]]
  },
  {
    // The old barn of 1820 at Sertigerstrasse 10.5 under a dark saddle roof (batch 5 of 11/1746/971). No photograph shows
    // it (Mapillary has no views of the Sertigerstrasse above Clavadel; no web search for an unnamed building): dark
    // boards over a rubble foot and a door are guessed.
    id: 'w967261896', name: 'the barn at Sertigerstrasse 10.5',
    exclude: [{ x: -276.8, z: 4089.3, r: 3 }],
    floor: 84.94, storey: 2.87, base: 83.89, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 87.81, colour: C.barn },
    winUpTo: 87.81,
    parts: [
      { ring: [[-273.07, 4086.48], [-279.69, 4085.69], [-280.48, 4092.26], [-273.86, 4093.05]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-272.96, 95.08, 4089.73, -273.45, 95.08, 4089.67, -273.43, 93.75, 4093.61],
        [-273.45, 95.08, 4089.67, -280.08, 95.08, 4088.88, -273.43, 93.75, 4093.61],
        [-273.43, 93.75, 4093.61, -280.08, 95.08, 4088.88, -281.04, 93.75, 4092.69],
        [-281.04, 93.75, 4092.69, -280.08, 95.08, 4088.88, -280.57, 95.08, 4088.82],
        [-280.57, 95.08, 4088.82, -280.08, 95.08, 4088.88, -280.13, 93.75, 4085.13],
        [-280.13, 93.75, 4085.13, -280.08, 95.08, 4088.88, -272.52, 93.75, 4086.04],
        [-280.08, 95.08, 4088.88, -273.45, 95.08, 4089.67, -272.52, 93.75, 4086.04],
        [-273.45, 95.08, 4089.67, -272.96, 95.08, 4089.73, -272.52, 93.75, 4086.04]
      ]
    }],
    outline: [[-273.07, 4086.48], [-279.69, 4085.69], [-280.48, 4092.26], [-273.86, 4093.05]],
    doors: [
      { on: [[-279.69, 4085.69], [-280.48, 4092.26]], s: 3.31, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-273.07, 4086.48], [-279.69, 4085.69]], s: 3.33, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The small stable of 1900 at Egga-Bodenstrasse 5.6 alone on the slope above (batch 0 of 11/1746/976). No photograph
    // shows it (Mapillary has no views of the Egga-Bodenstrasse; no web search for an unnamed building): dark boards over
    // a rubble foot and a door are guessed.
    id: 'w128029494', name: 'the stable at Egga-Bodenstrasse 5.6',
    exclude: [{ x: -251.9, z: 3596.5, r: 3 }],
    floor: 139.09, storey: 2.87, base: 138.04, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 141.96, colour: C.barn },
    winUpTo: 141.96,
    parts: [
      { ring: [[-253.2, 3600.46], [-247.82, 3597.14], [-250.57, 3592.69], [-255.95, 3596.02]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-249.22, 148.93, 3594.88, -254.59, 148.93, 3598.21, -253.52, 147.72, 3601.84],
        [-253.52, 147.72, 3601.84, -254.59, 148.93, 3598.21, -255.44, 148.93, 3598.73],
        [-255.44, 148.93, 3598.73, -254.59, 148.93, 3598.21, -257.32, 147.72, 3595.7],
        [-257.32, 147.72, 3595.7, -254.59, 148.93, 3598.21, -250.25, 147.72, 3591.32],
        [-254.59, 148.93, 3598.21, -249.22, 148.93, 3594.88, -250.25, 147.72, 3591.32],
        [-250.25, 147.72, 3591.32, -249.22, 148.93, 3594.88, -248.37, 148.93, 3594.35],
        [-248.37, 148.93, 3594.35, -249.22, 148.93, 3594.88, -246.45, 147.72, 3597.46],
        [-249.22, 148.93, 3594.88, -253.52, 147.72, 3601.84, -246.45, 147.72, 3597.46]
      ]
    }],
    outline: [[-253.2, 3600.46], [-247.82, 3597.14], [-250.57, 3592.69], [-255.95, 3596.02]],
    doors: [
      { on: [[-253.2, 3600.46], [-247.82, 3597.14]], s: 3.16, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-250.57, 3592.69], [-255.95, 3596.02]], s: 3.16, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The Schulhaus Sertig (1999; Sertigerstrasse 5, two storeys) by the junction of the Clavadelerstrasse and the
    // Sertigerstrasse, under a dark saddle roof (batch 2 of 11/1746/972) with a small porch roof on its west (batch 8);
    // the survey's slab at the ground west of it (batches 0 and 4) is taken out with it. A web search for it found other
    // schools and the inns of Sertig Dörfli, none of this one: white render under a top storey of larch and green shutters
    // are guessed.
    id: 'w328675125', name: 'the Schulhaus Sertig (Sertigerstrasse 5)',
    exclude: [{ x: -184.9, z: 3961.1, r: 3 }, { x: -179, z: 3962.1, r: 3 }, { x: -187.2, z: 3958.6, r: 3 }],
    floor: 65.16, storey: 2.69, base: 64.11, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 73.23, colour: C.larch },
    parts: [
      { ring: [[-185.49, 3960.23], [-186.42, 3965.19], [-183.84, 3965.67]], roof: 0 },
      { ring: [[-183.84, 3965.67], [-181.72, 3966.07], [-182.09, 3968.02], [-174.98, 3969.35], [-172.71, 3957.22], [-184.51, 3955.01], [-185.49, 3960.23]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-182.91, 75.93, 3960.71, -185.49, 75.16, 3960.23, -183.84, 75.93, 3965.67],
        [-182.54, 76.31, 3965.92, -183.84, 75.93, 3965.67, -182.63, 76.31, 3966.41],
        [-182.63, 76.31, 3966.41, -183.84, 75.93, 3965.67, -187, 75.01, 3965.59],
        [-183.84, 75.93, 3965.67, -185.49, 75.16, 3960.23, -187, 75.01, 3965.59],
        [-187, 75.01, 3965.59, -185.49, 75.16, 3960.23, -185.19, 75.01, 3955.89],
        [-185.19, 75.01, 3955.89, -185.49, 75.16, 3960.23, -184.69, 75.16, 3955.98]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-184.91, 76.12, 3954.43, -176.3, 79.29, 3956.55, -176.21, 79.29, 3956.06],
        [-176.21, 79.29, 3956.06, -176.3, 79.29, 3956.55, -172.13, 77.66, 3956.82],
        [-176.3, 79.29, 3956.55, -178.57, 79.29, 3968.68, -172.13, 77.66, 3956.82],
        [-172.13, 77.66, 3956.82, -178.57, 79.29, 3968.68, -174.59, 77.66, 3969.93],
        [-174.59, 77.66, 3969.93, -178.57, 79.29, 3968.68, -178.67, 79.29, 3969.17],
        [-178.67, 79.29, 3969.17, -178.57, 79.29, 3968.68, -182.67, 77.83, 3968.42],
        [-182.67, 77.83, 3968.42, -178.57, 79.29, 3968.68, -182.31, 77.83, 3966.47],
        [-178.57, 79.29, 3968.68, -176.3, 79.29, 3956.55, -182.31, 77.83, 3966.47],
        [-184.43, 77.06, 3966.07, -182.31, 77.83, 3966.47, -183.5, 77.06, 3961.11],
        [-182.31, 77.83, 3966.47, -176.3, 79.29, 3956.55, -183.5, 77.06, 3961.11],
        [-176.3, 79.29, 3956.55, -184.91, 76.12, 3954.43, -183.5, 77.06, 3961.11],
        [-183.5, 77.06, 3961.11, -184.91, 76.12, 3954.43, -186.07, 76.12, 3960.63]
      ]
    }],
    steps: [
      [-185.49, 73.96, 3960.23, -182.91, 74.73, 3960.71, -185.49, 76.3, 3960.23],
      [-185.49, 76.3, 3960.23, -182.91, 74.73, 3960.71, -182.91, 77.24, 3960.71],
      [-182.91, 77.24, 3960.71, -182.91, 74.73, 3960.71, -183.84, 77.24, 3965.67],
      [-182.91, 74.73, 3960.71, -183.84, 74.73, 3965.67, -183.84, 77.24, 3965.67]
    ],
    outline: [[-181.72, 3966.07], [-182.09, 3968.02], [-174.98, 3969.35], [-172.71, 3957.22], [-184.51, 3955.01], [-186.42, 3965.19]],
    doors: [
      { on: [[-182.09, 3968.02], [-174.98, 3969.35]], s: 3.62, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // The restaurant at Sertigerstrasse 8 and 8.1 (three storeys) under a dark saddle roof (batch 7 of 11/1746/972) with a
    // flat-roofed annex on its south (batch 6). A web search for a restaurant at its address found only the inns of Sertig
    // Dörfli further up the valley (Walserhuus, Bergführer, Mühle), none of this house; their look is taken for it, as the
    // valley's: whitewashed stone under a storey of dark logs, green shutters, a carved balcony to the sun. No name is
    // painted on it (none is known).
    id: 'w328675128', name: 'the restaurant at Sertigerstrasse 8',
    exclude: [{ x: -173.6, z: 4004.6, r: 3 }, { x: -173.9, z: 4011.3, r: 3 }],
    floor: 62.15, storey: 3.05, base: 61.1, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 68.25, colour: C.logs },
    parts: [
      { ring: [[-172.19, 4011.89], [-166.35, 4004.08], [-174.74, 3997.28], [-180.87, 4004.85]], roof: 0 },
      { ring: [[-177.14, 4007.87], [-179.38, 4010.67], [-174.16, 4014.86], [-168.6, 4007.93], [-168.99, 4007.62], [-172.19, 4011.89]], top: 69.09 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-168.67, 74.92, 4008.44, -169.25, 74.92, 4007.96, -172.05, 71.16, 4012.96],
        [-172.05, 71.16, 4012.96, -169.25, 74.92, 4007.96, -181.93, 71.16, 4004.96],
        [-169.25, 74.92, 4007.96, -177.79, 74.92, 4001.05, -181.93, 71.16, 4004.96],
        [-181.93, 71.16, 4004.96, -177.79, 74.92, 4001.05, -178.38, 74.92, 4000.57],
        [-178.38, 74.92, 4000.57, -177.79, 74.92, 4001.05, -174.85, 71.16, 3996.22],
        [-174.85, 71.16, 3996.22, -177.79, 74.92, 4001.05, -165.31, 71.16, 4003.95],
        [-177.79, 74.92, 4001.05, -169.25, 74.92, 4007.96, -165.31, 71.16, 4003.95],
        [-169.25, 74.92, 4007.96, -168.67, 74.92, 4008.44, -165.31, 71.16, 4003.95]
      ]
    }],
    outline: [[-168.99, 4007.62], [-166.35, 4004.08], [-174.74, 3997.28], [-180.87, 4004.85], [-177.14, 4007.87], [-179.38, 4010.67], [-174.16, 4014.86], [-168.6, 4007.93]],
    balconies: [
      { on: [[-179.38, 4010.67], [-174.16, 4014.86]], s0: 0.5, s1: 6, floors: [65.2], depth: 1.2, rail: 'carved' }
    ],
    doors: [
      { on: [[-166.35, 4004.08], [-174.74, 3997.28]], s: 5.4, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-171.5, 4004.99, 75.82]]
  },
  {
    // The house at Sertigerstrasse 10 (two storeys) under a dark saddle roof with a wing (batch 1 of 11/1746/971). No
    // photograph shows it (Mapillary has no views of the Sertigerstrasse above Clavadel; no web search for an unnamed
    // building): a Walser house is guessed: whitewashed stone under dark logs, brown shutters, a carved balcony.
    id: 'w328675129', name: 'the house at Sertigerstrasse 10',
    exclude: [{ x: -172.4, z: 4088.2, r: 3 }],
    floor: 74.96, storey: 2.65, base: 73.91, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 80.26, colour: C.logs },
    parts: [
      { ring: [[-171.76, 4084.02], [-173.27, 4080.73], [-175.92, 4081.94], [-174.4, 4085.24], [-181.1, 4088.3], [-177.84, 4096.03], [-163.77, 4089.71], [-167.28, 4081.97]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-165.64, 85.66, 4085.59, -179.58, 85.66, 4091.91, -162.78, 83.78, 4090.09],
        [-162.78, 83.78, 4090.09, -179.58, 85.66, 4091.91, -178.24, 83.8, 4097.03],
        [-178.24, 83.8, 4097.03, -179.58, 85.66, 4091.91, -180.26, 85.66, 4092.22],
        [-180.26, 85.66, 4092.22, -179.58, 85.66, 4091.91, -182.07, 83.85, 4087.93],
        [-182.07, 83.85, 4087.93, -179.58, 85.66, 4091.91, -175.4, 83.84, 4084.87],
        [-179.58, 85.66, 4091.91, -165.64, 85.66, 4085.59, -175.4, 83.84, 4084.87],
        [-172.9, 82.42, 4079.73, -176.91, 82.42, 4081.57, -171.39, 83.83, 4083.03],
        [-176.91, 82.42, 4081.57, -175.4, 83.84, 4084.87, -171.39, 83.83, 4083.03],
        [-175.4, 83.84, 4084.87, -165.64, 85.66, 4085.59, -171.39, 83.83, 4083.03],
        [-171.39, 83.83, 4083.03, -165.64, 85.66, 4085.59, -166.91, 83.82, 4080.97],
        [-166.91, 83.82, 4080.97, -165.64, 85.66, 4085.59, -164.96, 85.66, 4085.28],
        [-165.64, 85.66, 4085.59, -162.78, 83.78, 4090.09, -164.96, 85.66, 4085.28]
      ]
    }],
    outline: [[-171.76, 4084.02], [-173.27, 4080.73], [-175.92, 4081.94], [-174.4, 4085.24], [-181.1, 4088.3], [-177.84, 4096.03], [-163.77, 4089.71], [-167.28, 4081.97]],
    balconies: [
      { on: [[-177.84, 4096.03], [-163.77, 4089.71]], s0: 0.75, s1: 14.75, floors: [77.61], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-177.84, 4096.03], [-163.77, 4089.71]], s: 7.71, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-174.53, 4090.61, 86.56]]
  },
  {
    // The house at Egga-Bodenstrasse 6 (three storeys) under a dark saddle roof (batch 3 of 11/1746/974) with a lower wing
    // on its north-east (batch 1). No photograph shows it (Mapillary has no views of the Egga-Bodenstrasse; no web search
    // for an unnamed building): off-white render under a top storey of dark logs, green shutters and timber balconies are
    // guessed.
    id: 'w328676598', name: 'the house at Egga-Bodenstrasse 6',
    exclude: [{ x: -148, z: 3789.8, r: 3 }, { x: -144.9, z: 3786.5, r: 3 }],
    floor: 124.26, storey: 3.09, base: 123.21, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 130.44, colour: C.logs },
    parts: [
      { ring: [[-141.19, 3791.86], [-150.27, 3782.97], [-154.91, 3787.71], [-145.83, 3796.6]], roof: 0 },
      { ring: [[-150.27, 3782.97], [-148.45, 3781.12], [-139.37, 3790], [-141.19, 3791.86]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-151.31, 136.01, 3784.04, -142.23, 136.01, 3792.93, -140.13, 134.73, 3791.85],
        [-140.13, 134.73, 3791.85, -142.23, 136.01, 3792.93, -141.7, 136.01, 3793.45],
        [-141.7, 136.01, 3793.45, -142.23, 136.01, 3792.93, -145.82, 133.58, 3797.66],
        [-142.23, 136.01, 3792.93, -151.31, 136.01, 3784.04, -145.82, 133.58, 3797.66],
        [-145.82, 133.58, 3797.66, -151.31, 136.01, 3784.04, -155.97, 133.58, 3787.73],
        [-155.97, 133.58, 3787.73, -151.31, 136.01, 3784.04, -151.85, 136.01, 3783.51],
        [-151.85, 136.01, 3783.51, -151.31, 136.01, 3784.04, -150.28, 134.73, 3781.92],
        [-151.31, 136.01, 3784.04, -140.13, 134.73, 3791.85, -150.28, 134.73, 3781.92]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-141.88, 134.51, 3792.57, -141.34, 134.51, 3793.09, -141.19, 134.22, 3791.86],
        [-150.96, 134.51, 3783.68, -150.27, 134.22, 3782.97, -151.49, 134.51, 3783.15],
        [-151.49, 134.51, 3783.15, -150.27, 134.22, 3782.97, -148.46, 133.25, 3780.06],
        [-148.46, 133.25, 3780.06, -150.27, 134.22, 3782.97, -138.31, 133.25, 3789.99],
        [-150.27, 134.22, 3782.97, -141.19, 134.22, 3791.86, -138.31, 133.25, 3789.99],
        [-141.19, 134.22, 3791.86, -141.34, 134.51, 3793.09, -138.31, 133.25, 3789.99]
      ]
    }],
    outline: [[-154.91, 3787.71], [-145.83, 3796.6], [-139.37, 3790], [-148.45, 3781.12]],
    balconies: [
      { on: [[-154.91, 3787.71], [-145.83, 3796.6]], s0: 0.5, s1: 12, floors: [127.35, 130.44], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-139.37, 3790], [-148.45, 3781.12]], s: 6.35, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-144.62, 3789.33, 136.91]]
  },
  {
    // The shed of 1979 west of the stable at Sertigerstrasse 10.4 under a dark saddle roof (batch 0 of 11/1746/971). No
    // photograph shows it (Mapillary has no views of the Sertigerstrasse above Clavadel; no web search for an unnamed
    // building): boards of larch over a concrete foot and a door are guessed.
    id: 'w1530748728', name: 'the shed by the stable at Sertigerstrasse 10.4 (w1530748728)',
    exclude: [{ x: -142.6, z: 4127.1, r: 3 }],
    floor: 71.6, storey: 3.21, base: 70.55, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 74.81, colour: C.larch },
    winUpTo: 74.81,
    parts: [
      { ring: [[-144.87, 4129.01], [-147.07, 4124.09], [-140.17, 4120.94], [-137.88, 4125.94]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-143.83, 79.52, 4121.51, -143.41, 79.52, 4122.42, -139.67, 78.05, 4119.61],
        [-136.96, 78.05, 4125.54, -139.67, 78.05, 4119.61, -137.88, 78.37, 4125.94],
        [-139.67, 78.05, 4119.61, -143.41, 79.52, 4122.42, -137.88, 78.37, 4125.94],
        [-137.88, 78.37, 4125.94, -143.41, 79.52, 4122.42, -141.15, 79.52, 4127.38],
        [-141.15, 79.52, 4127.38, -143.41, 79.52, 4122.42, -144.87, 78.68, 4129.01],
        [-143.5, 78.46, 4134.61, -145.33, 78.58, 4129.21, -145.99, 78.48, 4128.95],
        [-144.87, 78.68, 4129.01, -143.41, 79.52, 4122.42, -148.39, 78.49, 4123.6],
        [-143.41, 79.52, 4122.42, -143.83, 79.52, 4121.51, -148.39, 78.49, 4123.6],
        [-143.05, 78.56, 4134.4, -145.33, 78.58, 4129.21, -143.5, 78.46, 4134.61],
        [-145.33, 78.58, 4129.21, -144.87, 78.68, 4129.01, -145.99, 78.48, 4128.95],
        [-145.99, 78.48, 4128.95, -144.87, 78.68, 4129.01, -148.39, 78.49, 4123.6]
      ]
    }],
    outline: [[-144.87, 4129.01], [-147.07, 4124.09], [-140.17, 4120.94], [-137.88, 4125.94]],
    doors: [
      { on: [[-140.17, 4120.94], [-147.07, 4124.09]], s: 3.79, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The house at Clavadelerstrasse 47 (two storeys) under a dark saddle roof (batch 0 of 11/1746/973). No photograph
    // shows it (Mapillary has no views of the Egga-Bodenstrasse; no web search for an unnamed building): a Walser house is
    // guessed: whitewashed stone under dark logs, green shutters, a carved balcony.
    id: 'w328675124', name: 'the house at Clavadelerstrasse 47',
    exclude: [{ x: -142.4, z: 3901.3, r: 3 }],
    floor: 85.9, storey: 2.93, base: 84.85, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 91.76, colour: C.logs },
    parts: [
      { ring: [[-141.18, 3894.38], [-149.26, 3901.98], [-144.36, 3908.24], [-135.63, 3900.41]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-137.56, 96.71, 3896.84, -141.13, 94.64, 3892.96, -138.31, 96.71, 3897.5],
        [-141.13, 94.64, 3892.96, -150.61, 94.76, 3901.88, -138.31, 96.71, 3897.5],
        [-138.31, 96.71, 3897.5, -150.61, 94.76, 3901.88, -146.8, 96.71, 3905.13],
        [-146.8, 96.71, 3905.13, -150.61, 94.76, 3901.88, -147.55, 96.71, 3905.8],
        [-147.55, 96.71, 3905.8, -144.49, 94.64, 3909.7, -146.8, 96.71, 3905.13],
        [-144.49, 94.64, 3909.7, -134.21, 94.64, 3900.47, -146.8, 96.71, 3905.13],
        [-146.8, 96.71, 3905.13, -134.21, 94.64, 3900.47, -138.31, 96.71, 3897.5],
        [-138.31, 96.71, 3897.5, -134.21, 94.64, 3900.47, -137.56, 96.71, 3896.84]
      ]
    }],
    outline: [[-141.18, 3894.38], [-149.26, 3901.98], [-144.36, 3908.24], [-135.63, 3900.41]],
    balconies: [
      { on: [[-149.26, 3901.98], [-144.36, 3908.24]], s0: 0.5, s1: 7.25, floors: [88.83], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-141.18, 3894.38], [-149.26, 3901.98]], s: 5.55, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-141.66, 3899.31, 97.61]]
  },
  {
    // The garage of 1978 at Sertigerstrasse 10.2 under a gentle dark roof (batch 3 of 11/1746/971). No photograph shows it
    // (Mapillary has no views of the Sertigerstrasse above Clavadel; no web search for an unnamed building): white render
    // and two brown garage doors are guessed.
    id: 'w1530748726', name: 'the garage at Sertigerstrasse 10.2',
    exclude: [{ x: -137.7, z: 4066, r: 3 }],
    floor: 65.42, storey: 2.65, base: 64.37, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: 68.07,
    parts: [
      { ring: [[-140.13, 4060.71], [-143.39, 4064.48], [-135.33, 4071.45], [-132.07, 4067.69]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-140.13, 73.12, 4060.71, -143.39, 73.6, 4064.48, -132.07, 73.12, 4067.69],
        [-132.07, 73.12, 4067.69, -143.39, 73.6, 4064.48, -135.33, 73.6, 4071.45]
      ]
    }],
    outline: [[-140.13, 4060.71], [-143.39, 4064.48], [-135.33, 4071.45], [-132.07, 4067.69]],
    doors: [
      { on: [[-132.07, 4067.69], [-140.13, 4060.71]], s: 2.67, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true },
      { on: [[-132.07, 4067.69], [-140.13, 4060.71]], s: 8, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true }
    ]
  },
  {
    // The stable of 1979 at Sertigerstrasse 10.4 (262 m²) under a dark saddle roof with a wing (batch 2 of 11/1746/971).
    // No photograph shows it (Mapillary has no views of the Sertigerstrasse above Clavadel; no web search for an unnamed
    // building): boards of larch over a concrete foot, a row of small windows and wide doors are guessed.
    id: 'w328675130', name: 'the stable at Sertigerstrasse 10.4',
    exclude: [{ x: -135.3, z: 4134.3, r: 3 }],
    floor: 69.69, storey: 3.3, base: 68.64, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 72.99, colour: C.larch },
    winUpTo: 72.99,
    parts: [
      { ring: [[-141.41, 4138.13], [-145.33, 4129.21], [-131.84, 4123.29], [-125.36, 4138.05], [-142.35, 4145.51], [-144.92, 4139.66]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-141.87, 78.76, 4138.33, -139.31, 78.76, 4144.17, -134.64, 80.75, 4142.12],
        [-134.64, 80.75, 4142.12, -139.31, 78.76, 4144.17, -139.11, 78.76, 4144.63],
        [-139.11, 78.76, 4144.63, -139.31, 78.76, 4144.17, -142.61, 77.49, 4146.17],
        [-142.61, 77.49, 4146.17, -139.31, 78.76, 4144.17, -145.58, 77.49, 4139.41],
        [-139.31, 78.76, 4144.17, -141.87, 78.76, 4138.33, -145.58, 77.49, 4139.41],
        [-145.58, 77.49, 4139.41, -141.87, 78.76, 4138.33, -142.07, 78.76, 4137.87],
        [-141.87, 78.76, 4138.33, -134.64, 80.75, 4142.12, -142.07, 78.76, 4137.87],
        [-134.64, 80.75, 4142.12, -141.12, 80.75, 4127.36, -142.07, 78.76, 4137.87],
        [-142.07, 78.76, 4137.87, -141.12, 80.75, 4127.36, -145.99, 78.76, 4128.95],
        [-145.99, 78.76, 4128.95, -141.12, 80.75, 4127.36, -141.32, 80.75, 4126.9],
        [-141.32, 80.75, 4126.9, -141.12, 80.75, 4127.36, -131.58, 76.92, 4122.63],
        [-131.58, 76.92, 4122.63, -141.12, 80.75, 4127.36, -124.7, 76.92, 4138.31],
        [-141.12, 80.75, 4127.36, -134.64, 80.75, 4142.12, -124.7, 76.92, 4138.31],
        [-124.7, 76.92, 4138.31, -134.64, 80.75, 4142.12, -134.44, 80.75, 4142.58],
        [-134.64, 80.75, 4142.12, -139.11, 78.76, 4144.63, -134.44, 80.75, 4142.58]
      ]
    }],
    outline: [[-141.41, 4138.13], [-145.33, 4129.21], [-131.84, 4123.29], [-125.36, 4138.05], [-142.35, 4145.51], [-144.92, 4139.66]],
    doors: [
      { on: [[-141.41, 4138.13], [-144.92, 4139.66]], s: 1.91, w: 2.93, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-142.35, 4145.51], [-125.36, 4138.05]], s: 9.28, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The stable of 1984 at Egga-Bodenstrasse 6.1 and 6.2 under a dark saddle roof with a wing (batch 3 of 11/1747/974);
    // the survey's slab at the ground on its east (batches 0 and 5, a dung pit's cover) is taken out with it. No
    // photograph shows it (Mapillary has no views of the Egga-Bodenstrasse; no web search for an unnamed building): boards
    // of larch over a concrete foot, a row of small windows and wide doors are guessed.
    id: 'w328676599', name: 'the stable at Egga-Bodenstrasse 6.2',
    exclude: [{ x: -137.6, z: 3773.8, r: 3 }, { x: -130.6, z: 3773, r: 3 }],
    floor: 124.08, storey: 3.3, base: 123.03, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 127.38, colour: C.larch },
    winUpTo: 127.38,
    parts: [
      { ring: [[-134.19, 3771.76], [-128.58, 3768.4], [-131.63, 3763.32], [-146.79, 3772.42], [-139.69, 3784.26], [-130.13, 3778.52]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-135.01, 135.2, 3781.45, -142.12, 135.2, 3769.61, -139.86, 133.13, 3784.95],
        [-139.86, 133.13, 3784.95, -142.12, 135.2, 3769.61, -147.48, 133.13, 3772.25],
        [-147.48, 133.13, 3772.25, -142.12, 135.2, 3769.61, -142.38, 135.2, 3769.19],
        [-127.9, 131.12, 3768.57, -131.46, 131.12, 3762.63, -133.77, 133.32, 3772.1],
        [-131.46, 131.12, 3762.63, -142.38, 135.2, 3769.19, -133.77, 133.32, 3772.1],
        [-142.38, 135.2, 3769.19, -142.12, 135.2, 3769.61, -133.77, 133.32, 3772.1],
        [-142.12, 135.2, 3769.61, -135.01, 135.2, 3781.45, -133.77, 133.32, 3772.1],
        [-133.77, 133.32, 3772.1, -135.01, 135.2, 3781.45, -131.28, 133.32, 3776.24],
        [-131.01, 133.22, 3776.08, -131.28, 133.32, 3776.24, -129.44, 133.22, 3778.7],
        [-131.28, 133.32, 3776.24, -135.01, 135.2, 3781.45, -129.44, 133.22, 3778.7],
        [-129.44, 133.22, 3778.7, -135.01, 135.2, 3781.45, -134.75, 135.2, 3781.88],
        [-135.01, 135.2, 3781.45, -139.86, 133.13, 3784.95, -134.75, 135.2, 3781.88]
      ]
    }],
    outline: [[-134.19, 3771.76], [-128.58, 3768.4], [-131.63, 3763.32], [-146.79, 3772.42], [-139.69, 3784.26], [-130.13, 3778.52]],
    doors: [
      { on: [[-128.58, 3768.4], [-131.63, 3763.32]], s: 2.96, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-131.63, 3763.32], [-146.79, 3772.42]], s: 8.84, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The house east of Egga-Bodenstrasse 6 (registered under that address, three storeys) under a gentle dark roof of one
    // pitch (batch 1 of 11/1747/974). No photograph shows it (Mapillary has no views of the Egga-Bodenstrasse; no web
    // search for an unnamed building): cream render under a top storey of larch, brown shutters and timber balconies are
    // guessed.
    id: 'w328676601', name: 'the house east of Egga-Bodenstrasse 6 (w328676601)',
    exclude: [{ x: -133.7, z: 3790.4, r: 3 }],
    floor: 124.82, storey: 2.65, base: 123.77, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 130.12, colour: C.larch },
    parts: [
      { ring: [[-127.19, 3787.52], [-130.95, 3783.87], [-140.17, 3793.39], [-136.41, 3797.04]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-136.39, 132.84, 3798.1, -126.13, 132.84, 3787.5, -141.23, 134.39, 3793.41],
        [-141.23, 134.39, 3793.41, -126.13, 132.84, 3787.5, -130.97, 134.39, 3782.81]
      ]
    }],
    outline: [[-127.19, 3787.52], [-130.95, 3783.87], [-140.17, 3793.39], [-136.41, 3797.04]],
    balconies: [
      { on: [[-140.17, 3793.39], [-136.41, 3797.04]], s0: 0.5, s1: 4.5, floors: [127.47, 130.12], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-127.19, 3787.52], [-130.95, 3783.87]], s: 2.62, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-136.99, 3790.33, 135.29]]
  },
  {
    // The barn of 1900 at Clavadelerstrasse 49.1 under a dark saddle roof (batch 0 of 11/1747/973). No photograph shows it
    // (Mapillary has no views of the Egga-Bodenstrasse; no web search for an unnamed building): dark boards over a rubble
    // foot and a hay door are guessed.
    id: 'w328675126', name: 'the barn at Clavadelerstrasse 49.1',
    exclude: [{ x: -129.1, z: 3913.7, r: 3 }],
    floor: 88.93, storey: 3.24, base: 87.88, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 92.17, colour: C.barn },
    winUpTo: 92.17,
    parts: [
      { ring: [[-122.28, 3914.35], [-128.27, 3906.93], [-135.93, 3913.11], [-129.93, 3920.53]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-132.1, 100.72, 3910.03, -126.11, 100.72, 3917.44, -120.88, 98.66, 3914.5],
        [-120.88, 98.66, 3914.5, -126.11, 100.72, 3917.44, -125.48, 100.72, 3918.22],
        [-125.48, 100.72, 3918.22, -126.11, 100.72, 3917.44, -130.08, 99.05, 3921.94],
        [-126.11, 100.72, 3917.44, -132.1, 100.72, 3910.03, -130.08, 99.05, 3921.94],
        [-130.08, 99.05, 3921.94, -132.1, 100.72, 3910.03, -137.33, 99.05, 3912.96],
        [-137.33, 99.05, 3912.96, -132.1, 100.72, 3910.03, -132.73, 100.72, 3909.25],
        [-132.73, 100.72, 3909.25, -132.1, 100.72, 3910.03, -128.13, 98.66, 3905.53],
        [-132.1, 100.72, 3910.03, -120.88, 98.66, 3914.5, -128.13, 98.66, 3905.53]
      ]
    }],
    outline: [[-122.28, 3914.35], [-128.27, 3906.93], [-135.93, 3913.11], [-129.93, 3920.53]],
    doors: [
      { on: [[-128.27, 3906.93], [-135.93, 3913.11]], s: 4.92, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The house at Sertigerstrasse 7 (two storeys) under a dark saddle roof (batch 0 of 11/1747/972). No photograph shows
    // it (Mapillary has no views of the Sertigerstrasse above Clavadel; no web search for an unnamed building): a Walser
    // house is guessed: whitewashed stone under dark logs, green shutters, a carved balcony.
    id: 'w328675122', name: 'the house at Sertigerstrasse 7',
    exclude: [{ x: -105, z: 4020.1, r: 3 }],
    floor: 74.63, storey: 2.69, base: 73.58, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 80.01, colour: C.logs },
    parts: [
      { ring: [[-106.98, 4028.03], [-97, 4018.51], [-102.89, 4012.33], [-113.01, 4021.98]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-108.94, 85.26, 4026.07, -98.91, 85.26, 4016.5, -102.87, 82.86, 4011.62],
        [-102.87, 82.86, 4011.62, -98.91, 85.26, 4016.5, -98.55, 85.26, 4016.16],
        [-98.55, 85.26, 4016.16, -98.91, 85.26, 4016.5, -96.29, 83.73, 4018.53],
        [-96.29, 83.73, 4018.53, -98.91, 85.26, 4016.5, -106.99, 83.73, 4028.73],
        [-98.91, 85.26, 4016.5, -108.94, 85.26, 4026.07, -106.99, 83.73, 4028.73],
        [-106.99, 83.73, 4028.73, -108.94, 85.26, 4026.07, -109.3, 85.26, 4026.41],
        [-109.3, 85.26, 4026.41, -108.94, 85.26, 4026.07, -113.73, 82.86, 4021.97],
        [-108.94, 85.26, 4026.07, -102.87, 82.86, 4011.62, -113.73, 82.86, 4021.97]
      ]
    }],
    outline: [[-106.98, 4028.03], [-97, 4018.51], [-102.89, 4012.33], [-113.01, 4021.98]],
    balconies: [
      { on: [[-113.01, 4021.98], [-106.98, 4028.03]], s0: 0.5, s1: 8, floors: [77.32], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-113.01, 4021.98], [-106.98, 4028.03]], s: 4.27, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-102.93, 4019.1, 86.16]]
  },
  {
    // The big stable of 1992 at Sertigerstrasse 9.1 (261 m²) under a tall dark saddle roof (batch 1 of 11/1747/971). No
    // photograph shows it (Mapillary has no views of the Sertigerstrasse above Clavadel; no web search for an unnamed
    // building): boards of larch over a concrete foot, a row of small windows and wide doors are guessed.
    id: 'w328675121', name: 'the stable at Sertigerstrasse 9.1',
    exclude: [{ x: -88.5, z: 4075.7, r: 3 }],
    floor: 66.71, storey: 2.91, base: 65.66, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 69.62, colour: C.larch },
    winUpTo: 69.62,
    parts: [
      { ring: [[-88.56, 4087.78], [-77.71, 4081.11], [-88.42, 4063.67], [-99.28, 4070.34]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-93.4, 80.79, 4066.72, -82.68, 80.78, 4084.17, -75.65, 78.28, 4081.6],
        [-75.65, 78.28, 4081.6, -82.68, 80.78, 4084.17, -81.9, 80.78, 4085.44],
        [-81.9, 80.78, 4085.44, -82.68, 80.78, 4084.17, -89.01, 78.29, 4089.82],
        [-82.68, 80.78, 4084.17, -93.4, 80.79, 4066.72, -89.01, 78.29, 4089.82],
        [-89.01, 78.29, 4089.82, -93.4, 80.79, 4066.72, -101.34, 78.28, 4069.84],
        [-101.34, 78.28, 4069.84, -93.4, 80.79, 4066.72, -94.18, 80.79, 4065.44],
        [-94.18, 80.79, 4065.44, -93.4, 80.79, 4066.72, -87.93, 78.28, 4061.6],
        [-93.4, 80.79, 4066.72, -75.65, 78.28, 4081.6, -87.93, 78.28, 4061.6],
        [-89.06, 78.28, 4089.85, -89.01, 78.29, 4089.82, -101.34, 78.28, 4069.84]
      ]
    }],
    outline: [[-88.56, 4087.78], [-77.71, 4081.11], [-88.42, 4063.67], [-99.28, 4070.34]],
    doors: [
      { on: [[-99.28, 4070.34], [-88.56, 4087.78]], s: 10.24, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The house at Egga-Bodenstrasse 8 (two storeys) under two flat roofs at two heights (batches 4 and 2 of 11/1747/974),
    // high on the slope. No photograph shows it (Mapillary has no views of the Egga-Bodenstrasse; no web search for an
    // unnamed building): white render under a top storey of fresh larch, dark frames, glass balconies and grey eaves slabs
    // are guessed.
    id: 'w328676602', name: 'the house at Egga-Bodenstrasse 8',
    exclude: [{ x: -83.6, z: 3811.8, r: 3 }, { x: -78, z: 3809.7, r: 3 }],
    floor: 131.83, storey: 2.65, base: 130.78, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 137.13, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-80.51, 3807.35], [-83.03, 3805.28], [-89.1, 3812.67], [-82.13, 3818.39], [-78.08, 3813.45], [-82.52, 3809.8]], top: 139.84 },
      { ring: [[-77.15, 3815.18], [-83.58, 3809.91], [-78.92, 3804.23], [-72.49, 3809.51]], top: 142.68 }
    ],
    roofs: [],
    outline: [[-81.09, 3806.87], [-83.03, 3805.28], [-89.1, 3812.67], [-82.13, 3818.39], [-78.55, 3814.03], [-77.15, 3815.18], [-72.49, 3809.51], [-78.92, 3804.23]],
    cornice: { out: 0.35, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[-89.1, 3812.67], [-82.13, 3818.39]], s0: 0.5, s1: 8.5, floors: [134.48, 137.13], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[-80.51, 3807.35], [-83.03, 3805.28]], s: 1.63, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // The barn of 1911 at Sertigerstrasse 7.1 under a dark saddle roof (batch 1 of 11/1747/972). No photograph shows it
    // (Mapillary has no views of the Egga-Bodenstrasse; no web search for an unnamed building): dark boards over a rubble
    // foot and a hay door are guessed.
    id: 'w328675127', name: 'the barn at Sertigerstrasse 7.1',
    exclude: [{ x: -79.2, z: 3943.7, r: 3 }],
    floor: 92.95, storey: 2.65, base: 91.9, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 95.6, colour: C.barn },
    winUpTo: 95.6,
    parts: [
      { ring: [[-82.46, 3954.14], [-69.59, 3939.3], [-76.45, 3933.41], [-88.8, 3948.28]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-85.85, 105.59, 3951, -73.14, 105.59, 3936.25, -89.14, 103.87, 3948.31],
        [-89.14, 103.87, 3948.31, -73.14, 105.59, 3936.25, -76.48, 103.72, 3933.05],
        [-76.48, 103.72, 3933.05, -73.14, 105.59, 3936.25, -72.98, 105.59, 3936.06],
        [-72.98, 105.59, 3936.06, -73.14, 105.59, 3936.25, -69.24, 103.79, 3939.27],
        [-73.14, 105.59, 3936.25, -85.85, 105.59, 3951, -69.24, 103.79, 3939.27],
        [-69.24, 103.79, 3939.27, -85.85, 105.59, 3951, -82.44, 103.81, 3954.49],
        [-82.44, 103.81, 3954.49, -85.85, 105.59, 3951, -86.02, 105.59, 3951.19],
        [-85.85, 105.59, 3951, -89.14, 103.87, 3948.31, -86.02, 105.59, 3951.19]
      ]
    }],
    outline: [[-82.46, 3954.14], [-69.59, 3939.3], [-76.45, 3933.41], [-88.8, 3948.28]],
    doors: [
      { on: [[-76.45, 3933.41], [-88.8, 3948.28]], s: 9.66, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-82.46, 3954.14], [-69.59, 3939.3]], s: 9.82, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The farmhouse Haus zum Hof at Sertigerstrasse 9 (two storeys) under a dark saddle roof with a wing (batch 3 of
    // 11/1747/971). No photograph shows it (Mapillary has no views here; a web search for its name and address found only
    // other houses, the clinic at Clavadel and interiors of holiday flats): a Walser house is guessed: whitewashed stone
    // under dark logs, green shutters, a carved balcony.
    id: 'w328675120', name: 'Haus zum Hof (Sertigerstrasse 9)',
    exclude: [{ x: -60.2, z: 4070.6, r: 3 }],
    floor: 76.05, storey: 3.18, base: 75, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 82.41, colour: C.logs },
    parts: [
      { ring: [[-52.29, 4075.67], [-59.45, 4060.49], [-66.09, 4063.66], [-63.64, 4068.42], [-68.01, 4070.3], [-65.51, 4075.35], [-62.3, 4080.78]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-54.81, 89.96, 4070.04, -65.5, 89.96, 4075.38, -54.59, 89.71, 4070.55],
        [-65.5, 89.96, 4075.38, -61.45, 87.13, 4080.35, -54.59, 89.71, 4070.55],
        [-54.59, 89.71, 4070.55, -61.45, 87.13, 4080.35, -50.99, 87.04, 4076.13],
        [-50.99, 87.04, 4076.13, -61.45, 87.13, 4080.35, -62.68, 86.67, 4082.1],
        [-62.68, 86.67, 4082.1, -61.45, 87.13, 4080.35, -66.39, 89.96, 4075.83],
        [-61.45, 87.13, 4080.35, -65.5, 89.96, 4075.38, -66.39, 89.96, 4075.83],
        [-66.39, 89.96, 4075.83, -65.5, 89.96, 4075.38, -69.38, 87.45, 4069.8],
        [-69.38, 87.45, 4069.8, -65.5, 89.96, 4075.38, -65.02, 87.55, 4067.92],
        [-65.5, 89.96, 4075.38, -54.81, 89.96, 4070.04, -65.02, 87.55, 4067.92],
        [-67.45, 85.57, 4063.21, -65.02, 87.55, 4067.92, -58.99, 85.63, 4059.16],
        [-65.02, 87.55, 4067.92, -54.81, 89.96, 4070.04, -58.99, 85.63, 4059.16],
        [-58.99, 85.63, 4059.16, -54.81, 89.96, 4070.04, -53.92, 89.96, 4069.59],
        [-54.81, 89.96, 4070.04, -54.59, 89.71, 4070.55, -53.92, 89.96, 4069.59],
        [-54.59, 89.71, 4070.55, -50.99, 87.04, 4076.13, -53.92, 89.96, 4069.59]
      ]
    }],
    outline: [[-52.29, 4075.67], [-59.45, 4060.49], [-66.09, 4063.66], [-63.64, 4068.42], [-68.01, 4070.3], [-65.51, 4075.35], [-62.3, 4080.78]],
    balconies: [
      { on: [[-66.09, 4063.66], [-63.64, 4068.42]], s0: 0.5, s1: 4.75, floors: [79.23], depth: 1.1, rail: 'carved' },
      { on: [[-68.01, 4070.3], [-65.51, 4075.35]], s0: 0.5, s1: 5, floors: [79.23], depth: 1.1, rail: 'carved' },
      { on: [[-65.51, 4075.35], [-62.3, 4080.78]], s0: 0.5, s1: 5.75, floors: [79.23], depth: 1.1, rail: 'carved' },
      { on: [[-62.3, 4080.78], [-52.29, 4075.67]], s0: 0.5, s1: 3, floors: [79.23], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-68.01, 4070.3], [-65.51, 4075.35]], s: 2.82, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-61.62, 4074.45, 90.86]]
  },
  {
    // The barn of 1952 at Sertigerstrasse 9.2 under a dark saddle roof (batch 2 of 11/1747/971) with a lean-to on its west
    // (batch 4). No photograph shows it (Mapillary has no views of the Sertigerstrasse above Clavadel; no web search for
    // an unnamed building): dark boards over a rubble foot and a door are guessed.
    id: 'w328675119', name: 'the barn at Sertigerstrasse 9.2',
    exclude: [{ x: 11.6, z: 4062, r: 3 }, { x: 15.7, z: 4060.1, r: 3 }],
    floor: 100.14, storey: 2.88, base: 99.09, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 103.02, colour: C.barn },
    winUpTo: 103.02,
    parts: [
      { ring: [[12.98, 4065.02], [10.65, 4066.17], [7.75, 4060.28], [10.15, 4059.09]], roof: 0 },
      { ring: [[21.37, 4061.53], [13.17, 4065.44], [9.99, 4058.76], [18.19, 4054.85]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [12.76, 107.4, 4057.44, 12.68, 107.4, 4057.29, 9.99, 106.75, 4058.76],
        [16.03, 107.4, 4064.08, 13.17, 106.73, 4065.44, 10.42, 106.07, 4066.84],
        [13.17, 106.73, 4065.44, 12.98, 106.73, 4065.02, 10.42, 106.07, 4066.84],
        [10.42, 106.07, 4066.84, 12.98, 106.73, 4065.02, 7.08, 106.07, 4060.05],
        [12.98, 106.73, 4065.02, 10.15, 106.75, 4059.09, 7.08, 106.07, 4060.05],
        [10.15, 106.75, 4059.09, 9.99, 106.75, 4058.76, 7.08, 106.07, 4060.05],
        [9.99, 106.75, 4058.76, 12.68, 107.4, 4057.29, 7.08, 106.07, 4060.05]
      ]
    }, {
      skin: 'roof',
      tris: [
        [10.93, 110.95, 4061.88, 11.38, 110.95, 4061.66, 9.33, 108.88, 4058.53],
        [11.38, 110.95, 4061.66, 19.58, 110.95, 4057.76, 9.33, 108.88, 4058.53],
        [9.33, 108.88, 4058.53, 19.58, 110.95, 4057.76, 18.43, 108.88, 4054.19],
        [18.43, 108.88, 4054.19, 19.58, 110.95, 4057.76, 20.03, 110.95, 4057.54],
        [20.03, 110.95, 4057.54, 19.58, 110.95, 4057.76, 22.04, 109.11, 4061.77],
        [19.58, 110.95, 4057.76, 11.38, 110.95, 4061.66, 22.04, 109.11, 4061.77],
        [22.04, 109.11, 4061.77, 11.38, 110.95, 4061.66, 12.94, 109.11, 4066.1],
        [11.38, 110.95, 4061.66, 10.93, 110.95, 4061.88, 12.94, 109.11, 4066.1]
      ]
    }],
    outline: [[18.19, 4054.85], [9.99, 4058.76], [10.15, 4059.09], [7.75, 4060.28], [10.65, 4066.17], [12.97, 4065.02], [13.17, 4065.44], [21.37, 4061.53]],
    doors: [
      { on: [[21.37, 4061.53], [18.19, 4054.85]], s: 3.7, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[18.19, 4054.85], [9.99, 4058.76]], s: 4.54, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The house at Sertigerstrasse 11 (three storeys) under a dark saddle roof (batch 1 of 11/1747/970). No photograph
    // shows it (Mapillary has no views of the Sertigerstrasse above Clavadel; no web search for an unnamed building): a
    // Walser house is guessed: whitewashed stone under dark logs, brown shutters, a carved balcony.
    id: 'w328675116', name: 'the house at Sertigerstrasse 11',
    exclude: [{ x: 37.5, z: 4243.3, r: 3 }],
    floor: 90.04, storey: 3.09, base: 88.99, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 96.22, colour: C.logs },
    parts: [
      { ring: [[42.79, 4236.08], [30.43, 4237.7], [31.93, 4249.16], [37.18, 4248.47], [37.32, 4250.44], [44.55, 4249.5]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [44.28, 102.08, 4241.7, 43.54, 102.08, 4241.8, 45.39, 99.43, 4250.14],
        [36.63, 99.43, 4251.29, 45.39, 99.43, 4250.14, 36.49, 100.04, 4249.32],
        [45.39, 99.43, 4250.14, 43.54, 102.08, 4241.8, 36.49, 100.04, 4249.32],
        [43.54, 102.08, 4241.8, 31.17, 102.08, 4243.42, 36.49, 100.04, 4249.32],
        [36.49, 100.04, 4249.32, 31.17, 102.08, 4243.42, 31.28, 100.04, 4250],
        [31.28, 100.04, 4250, 31.17, 102.08, 4243.42, 30.43, 102.08, 4243.52],
        [30.43, 102.08, 4243.52, 31.17, 102.08, 4243.42, 29.58, 99.65, 4237.05],
        [29.58, 99.65, 4237.05, 31.17, 102.08, 4243.42, 43.44, 99.65, 4235.24],
        [31.17, 102.08, 4243.42, 43.54, 102.08, 4241.8, 43.44, 99.65, 4235.24],
        [43.54, 102.08, 4241.8, 44.28, 102.08, 4241.7, 43.44, 99.65, 4235.24]
      ]
    }],
    outline: [[42.79, 4236.08], [30.43, 4237.7], [31.93, 4249.16], [37.18, 4248.47], [37.32, 4250.44], [44.55, 4249.5]],
    balconies: [
      { on: [[30.43, 4237.7], [31.93, 4249.16]], s0: 0.5, s1: 11, floors: [93.13], depth: 1.1, rail: 'carved' },
      { on: [[31.93, 4249.16], [37.18, 4248.47]], s0: 0.5, s1: 4.75, floors: [93.13], depth: 1.1, rail: 'carved' },
      { on: [[37.32, 4250.44], [44.55, 4249.5]], s0: 0.5, s1: 6.75, floors: [93.13], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[37.32, 4250.44], [44.55, 4249.5]], s: 3.65, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[39.32, 4241.44, 102.98]]
  },
  {
    // The barn of 1900 at Egga-Bodenstrasse 7.1 under a dark saddle roof (batch 1 of 11/1748/973) with a small flat-roofed
    // shed on its west (batch 0). No photograph shows it (Mapillary has no views of the Egga-Bodenstrasse; no web search
    // for an unnamed building): dark boards over a rubble foot and a hay door are guessed.
    id: 'w328675118', name: 'the barn at Egga-Bodenstrasse 7.1',
    exclude: [{ x: 47, z: 3933, r: 3 }, { x: 41.8, z: 3933.4, r: 3 }],
    floor: 149.12, storey: 3.14, base: 148.07, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 152.26, colour: C.barn },
    winUpTo: 152.26,
    parts: [
      { ring: [[44.23, 3939], [51.93, 3937.31], [49.67, 3927], [41.97, 3928.69]], roof: 0 },
      { ring: [[39.8, 3930.07], [42.17, 3929.6], [43.73, 3936.69], [41.21, 3937.19]], top: 157.04 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [48.81, 160.07, 3938.51, 48.7, 160.07, 3938.02, 43.85, 158.91, 3939.6],
        [48.7, 160.07, 3938.02, 46.44, 160.07, 3927.71, 43.85, 158.91, 3939.6],
        [43.85, 158.91, 3939.6, 46.44, 160.07, 3927.71, 41.38, 158.91, 3928.31],
        [41.38, 158.91, 3928.31, 46.44, 160.07, 3927.71, 46.33, 160.07, 3927.22],
        [46.33, 160.07, 3927.22, 46.44, 160.07, 3927.71, 50.05, 158.74, 3926.4],
        [50.05, 158.74, 3926.4, 46.44, 160.07, 3927.71, 52.53, 158.74, 3937.69],
        [46.44, 160.07, 3927.71, 48.7, 160.07, 3938.02, 52.53, 158.74, 3937.69],
        [48.7, 160.07, 3938.02, 48.81, 160.07, 3938.51, 52.53, 158.74, 3937.69]
      ]
    }],
    outline: [[44.23, 3939], [51.93, 3937.31], [49.67, 3927], [41.97, 3928.69], [42.17, 3929.6], [39.8, 3930.07], [41.21, 3937.19], [43.72, 3936.69]],
    doors: [
      { on: [[39.8, 3930.07], [41.21, 3937.19]], s: 3.63, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[51.93, 3937.31], [49.67, 3927]], s: 5.28, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The big barn of 1931 at Sertigerstrasse 11.1 (274 m²) under a tall dark saddle roof (batch 1 of 11/1748/970). No
    // photograph shows it (Mapillary has no views of the Sertigerstrasse above Clavadel; no web search for an unnamed
    // building): dark boards over a rubble foot and hay doors are guessed.
    id: 'w328675117', name: 'the barn at Sertigerstrasse 11.1',
    exclude: [{ x: 54.6, z: 4251.2, r: 3 }],
    floor: 91.88, storey: 2.77, base: 90.83, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 94.65, colour: C.barn },
    winUpTo: 94.65,
    parts: [
      { ring: [[63.17, 4259.57], [59, 4240.05], [46.87, 4242.64], [46.03, 4246.17], [49.75, 4262.44]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [46.21, 103.5, 4245.42, 46.38, 103.37, 4247.7, 50.81, 105.77, 4241.8],
        [50.81, 105.77, 4241.8, 46.38, 103.37, 4247.7, 52.3, 106.42, 4241.48],
        [52.3, 106.42, 4241.48, 46.38, 103.37, 4247.7, 56.46, 106.42, 4261],
        [56.46, 106.42, 4261, 46.38, 103.37, 4247.7, 56.13, 106.28, 4261.07],
        [56.13, 106.28, 4261.07, 46.38, 103.37, 4247.7, 49.18, 102.96, 4263.32],
        [49.18, 102.96, 4263.32, 46.38, 103.37, 4247.7, 45.26, 103.03, 4246.16],
        [46.38, 103.37, 4247.7, 46.21, 103.5, 4245.42, 45.26, 103.03, 4246.16],
        [45.26, 103.03, 4246.16, 46.21, 103.5, 4245.42, 46.25, 103.68, 4242],
        [46.21, 103.5, 4245.42, 50.81, 105.77, 4241.8, 46.25, 103.68, 4242],
        [46.25, 103.68, 4242, 50.81, 105.77, 4241.8, 52.14, 106.42, 4240.75],
        [50.81, 105.77, 4241.8, 52.3, 106.42, 4241.48, 52.14, 106.42, 4240.75],
        [52.14, 106.42, 4240.75, 52.3, 106.42, 4241.48, 59.58, 103.7, 4239.16],
        [64.06, 103.7, 4260.17, 59.58, 103.7, 4239.16, 64, 103.72, 4260.16],
        [59.58, 103.7, 4239.16, 52.3, 106.42, 4241.48, 64, 103.72, 4260.16],
        [52.3, 106.42, 4241.48, 56.46, 106.42, 4261, 64, 103.72, 4260.16],
        [64, 103.72, 4260.16, 56.46, 106.42, 4261, 56.62, 106.42, 4261.74],
        [56.46, 106.42, 4261, 56.13, 106.28, 4261.07, 56.62, 106.42, 4261.74],
        [56.13, 106.28, 4261.07, 49.18, 102.96, 4263.32, 56.62, 106.42, 4261.74]
      ]
    }],
    outline: [[63.17, 4259.57], [59, 4240.05], [46.87, 4242.64], [46.03, 4246.17], [49.75, 4262.44]],
    doors: [
      { on: [[46.03, 4246.17], [49.75, 4262.44]], s: 8.34, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[63.17, 4259.57], [59, 4240.05]], s: 9.98, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A flat-roofed shed 7.6 m high north-west of the garage at Sertigerstrasse 10.2 (batch 4 of 11/1746/971) that
    // OpenStreetMap lacks: no other module excluded it, so it stood as a blank box. No photograph shows it (Mapillary has
    // no views of the Sertigerstrasse above Clavadel; no web search for an unnamed building): boards of larch over a
    // concrete foot, a door and a grey eaves slab are guessed.
    id: null, name: 'the shed by the garage at Sertigerstrasse 10.2 (OpenStreetMap lacks it)',
    exclude: [{ x: -152.8, z: 4056.5, r: 3 }],
    floor: 64.42, storey: 3.3, base: 63.37, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 67.72, colour: C.larch },
    winUpTo: 67.72,
    parts: [
      { ring: [[-151.96, 4062.51], [-152.84, 4060.94], [-155.21, 4062.63], [-158.05, 4053.99], [-154.37, 4050.82], [-151.11, 4050.4], [-147.7, 4054.42], [-150.65, 4057.16], [-148.52, 4059.68]], top: 71.86 }
    ],
    roofs: [],
    outline: [[-151.96, 4062.51], [-152.84, 4060.94], [-155.21, 4062.63], [-158.05, 4053.99], [-154.37, 4050.82], [-151.11, 4050.4], [-147.7, 4054.42], [-150.65, 4057.16], [-148.52, 4059.68]],
    cornice: { out: 0.3, thick: 0.22, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-148.52, 4059.68], [-150.65, 4057.16]], s: 1.65, w: 2.4, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-158.05, 4053.99], [-155.21, 4062.63]], s: 4.55, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A slender round silo 2 m across and 9 m high east of the stable at Egga-Bodenstrasse 6.2 (batch 6 of 11/1747/974)
    // that OpenStreetMap lacks: no other module excluded it, so it stood as a blank box. No photograph shows it (Mapillary
    // has no views of the Egga-Bodenstrasse; no web search for an unnamed building): pale concrete and a door are guessed;
    // eight sides, a flat lid.
    id: null, name: 'the silo by the stable at Egga-Bodenstrasse 6.2 (OpenStreetMap lacks it)',
    exclude: [{ x: -129, z: 3776.4, r: 3 }],
    floor: 127.75, storey: 2.92, base: 126.7, colour: C.concrete, shutters: SHUTTERS.none, bay: 1, plinth: 0.2,
    parts: [
      { ring: [[-128.65, 3775.48], [-128.08, 3776.05], [-128.08, 3776.85], [-128.65, 3777.42], [-129.45, 3777.42], [-130.02, 3776.85], [-130.02, 3776.05], [-129.45, 3775.48]], top: 136.81, closed: true }
    ],
    roofs: [],
    outline: [[-128.65, 3775.48], [-128.08, 3776.05], [-128.08, 3776.85], [-128.65, 3777.42], [-129.45, 3777.42], [-130.02, 3776.85], [-130.02, 3776.05], [-129.45, 3775.48]],
    doors: [
      { on: [[-129.45, 3777.42], [-130.02, 3776.85]], s: 0.4, w: 0.6, colour: [0.3, 0.31, 0.32] }
    ]
  },
  {
    // The small shed against the house at Egga-Bodenstrasse 3's west end under a low dark roof (batch 4 of 11/1745/975; 28
    // m², left by the rounds' lists for its size, so it stood as a generic box). No photograph shows it (Mapillary has no
    // views of the Egga-Bodenstrasse; no web search for an unnamed building): white render, a brown door of boards are
    // guessed.
    id: 'w1530748719', name: 'the shed west of Egga-Bodenstrasse 3 (w1530748719)',
    exclude: [{ x: -374.1, z: 3635.5, r: 3 }],
    floor: 106.11, storey: 2.65, base: 105.06, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: 108.76,
    parts: [
      { ring: [[-376.91, 3638.93], [-377.8, 3634.61], [-371.64, 3632.1], [-370.51, 3637.61]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-376.91, 111.96, 3638.93, -376.42, 111.96, 3638.83, -377.8, 111.61, 3634.61],
        [-376.42, 111.96, 3638.83, -371, 111.96, 3637.71, -377.8, 111.61, 3634.61],
        [-377.8, 111.61, 3634.61, -371, 111.96, 3637.71, -371.64, 111.52, 3632.1],
        [-371, 111.96, 3637.71, -370.51, 111.96, 3637.61, -371.64, 111.52, 3632.1]
      ]
    }],
    outline: [[-376.91, 3638.93], [-377.8, 3634.61], [-371.64, 3632.1], [-370.51, 3637.61]],
    doors: [
      { on: [[-377.8, 3634.61], [-376.91, 3638.93]], s: 2.21, w: 2.2, colour: [0.2, 0.1, 0.05], garage: true }
    ]
  },
  {
    // The annex against the restaurant at Sertigerstrasse 8's west under a dark saddle roof (batch 9 of 11/1746/972; 45
    // m², left by the rounds' lists for its size, so it stood as a generic box). No photograph shows it (Mapillary has no
    // views of the Sertigerstrasse above Clavadel; no web search for an unnamed building): white render and a brown garage
    // door are guessed.
    id: 'w1530748725', name: 'the annex west of the restaurant (w1530748725)',
    exclude: [{ x: -182, z: 4007.5, r: 3 }],
    floor: 61.72, storey: 3.3, base: 60.67, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: 65.02,
    parts: [
      { ring: [[-176.94, 4008.03], [-180.87, 4004.85], [-178.62, 4002.06], [-179.2, 4001.59], [-181.93, 4004.96], [-183.05, 4004], [-186.95, 4008.87], [-181.28, 4013.43]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-176.94, 68.8, 4008.03, -177.08, 68.8, 4007.93, -181.28, 69.05, 4013.43],
        [-177.08, 68.8, 4007.93, -177.14, 68.8, 4007.87, -181.28, 69.05, 4013.43],
        [-183.05, 68.83, 4004, -186.95, 69.05, 4008.87, -181.93, 68.83, 4004.96],
        [-186.95, 69.05, 4008.87, -181.28, 69.05, 4013.43, -181.93, 68.83, 4004.96],
        [-181.28, 69.05, 4013.43, -177.14, 68.8, 4007.87, -181.93, 68.83, 4004.96],
        [-177.14, 68.8, 4007.87, -180.87, 68.8, 4004.85, -181.93, 68.83, 4004.96],
        [-181.93, 68.83, 4004.96, -180.87, 68.8, 4004.85, -179.2, 68.68, 4001.59],
        [-180.87, 68.8, 4004.85, -178.77, 68.69, 4002.26, -179.2, 68.68, 4001.59],
        [-178.77, 68.69, 4002.26, -178.62, 68.68, 4002.06, -179.2, 68.68, 4001.59]
      ]
    }],
    outline: [[-176.94, 4008.03], [-180.87, 4004.85], [-178.62, 4002.06], [-179.2, 4001.59], [-181.93, 4004.96], [-183.05, 4004], [-186.95, 4008.87], [-181.28, 4013.43]],
    doors: [
      { on: [[-179.2, 4001.59], [-181.93, 4004.96]], s: 2.17, w: 2.4, colour: [0.2, 0.1, 0.05], garage: true }
    ]
  },
  {
    // The small shed west of the barn at Sertigerstrasse 3.16 under a dark saddle roof (batch 6 of 11/1743/976; 39 m²,
    // left by the rounds' lists for its size, so it stood as a generic box). No photograph shows it (Mapillary has no
    // views of the Clavadelerstrasse's farms; no web search for an unnamed building): dark boards over a rubble foot and a
    // door are guessed.
    id: 'w128029416', name: 'the shed by the barn at Sertigerstrasse 3.16 (w128029416)',
    exclude: [{ x: -818.2, z: 3541.3, r: 3 }],
    floor: 24.34, storey: 3.21, base: 23.29, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 27.55, colour: C.barn },
    winUpTo: 27.55,
    parts: [
      { ring: [[-815.3, 3540.44], [-819.03, 3538.37], [-821.17, 3542.24], [-817.44, 3544.3]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-822.53, 30.56, 3542.63, -820.11, 32.33, 3540.32, -820.98, 32.33, 3539.83],
        [-820.98, 32.33, 3539.83, -820.11, 32.33, 3540.32, -819.43, 30.71, 3537.01],
        [-820.11, 32.33, 3540.32, -816.37, 32.33, 3542.38, -819.43, 30.71, 3537.01],
        [-819.43, 30.71, 3537.01, -816.37, 32.33, 3542.38, -813.94, 30.71, 3540.05],
        [-813.94, 30.71, 3540.05, -816.37, 32.33, 3542.38, -815.5, 32.33, 3542.86],
        [-815.5, 32.33, 3542.86, -816.37, 32.33, 3542.38, -817.04, 30.56, 3545.66],
        [-816.37, 32.33, 3542.38, -820.11, 32.33, 3540.32, -817.04, 30.56, 3545.66],
        [-820.11, 32.33, 3540.32, -822.53, 30.56, 3542.63, -817.04, 30.56, 3545.66]
      ]
    }],
    outline: [[-815.3, 3540.44], [-819.03, 3538.37], [-821.17, 3542.24], [-817.44, 3544.3]],
    doors: [
      { on: [[-821.17, 3542.24], [-817.44, 3544.3]], s: 2.13, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The small shed north-west of the house at Egga-Bodenstrasse 5 under a dark saddle roof (batch 6 of 11/1745/975; 32
    // m², left by the rounds' lists for its size, so it stood as a generic box). No photograph shows it (Mapillary has no
    // views of the Egga-Bodenstrasse; no web search for an unnamed building): dark boards over a rubble foot and a door
    // are guessed.
    id: 'w1530748720', name: 'the shed north of Egga-Bodenstrasse 5 (w1530748720)',
    exclude: [{ x: -325.1, z: 3664.1, r: 3 }],
    floor: 106.17, storey: 3.21, base: 105.12, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 109.38, colour: C.barn },
    winUpTo: 109.38,
    parts: [
      { ring: [[-321.71, 3664.01], [-327.57, 3661.69], [-328.63, 3664.34], [-322.76, 3666.66]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-328.56, 113.67, 3662.8, -328.09, 113.67, 3662.99, -327.86, 112.71, 3661.04],
        [-327.86, 112.71, 3661.04, -328.09, 113.67, 3662.99, -321.06, 112.71, 3663.73],
        [-328.09, 113.67, 3662.99, -322.23, 113.67, 3665.31, -321.06, 112.71, 3663.73],
        [-321.06, 112.71, 3663.73, -322.23, 113.67, 3665.31, -321.76, 113.67, 3665.49],
        [-321.76, 113.67, 3665.49, -322.23, 113.67, 3665.31, -322.48, 112.71, 3667.31],
        [-322.23, 113.67, 3665.31, -328.09, 113.67, 3662.99, -322.48, 112.71, 3667.31],
        [-322.48, 112.71, 3667.31, -328.09, 113.67, 3662.99, -329.28, 112.71, 3664.62],
        [-328.09, 113.67, 3662.99, -328.56, 113.67, 3662.8, -329.28, 112.71, 3664.62]
      ]
    }],
    outline: [[-321.71, 3664.01], [-327.57, 3661.69], [-328.63, 3664.34], [-322.76, 3666.66]],
    doors: [
      { on: [[-328.63, 3664.34], [-322.76, 3666.66]], s: 3.16, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The garage against the house at Clavadelerstrasse 43's north-east under a dark saddle roof (batch 6 of 11/1746/974;
    // 46 m², left by the rounds' lists for its size, so it stood as a generic box). No photograph shows it (Mapillary has
    // no views of the Egga-Bodenstrasse; no web search for an unnamed building): white render, larch in the gable and a
    // brown garage door are guessed.
    id: 'w1530748724', name: 'the garage north of Clavadelerstrasse 43 (w1530748724)',
    exclude: [{ x: -304, z: 3777, r: 3 }],
    floor: 75.24, storey: 2.72, base: 74.19, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: 77.96,
    parts: [
      { ring: [[-306.24, 3780.4], [-302.4, 3780.97], [-301.36, 3773.97], [-306.65, 3773.19], [-307.04, 3775.82]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-301.11, 84.91, 3777.41, -301.85, 84.91, 3777.3, -301.77, 83.54, 3781.82],
        [-306.35, 83.54, 3781.14, -301.77, 83.54, 3781.82, -306.24, 83.77, 3780.4],
        [-306.24, 83.77, 3780.4, -301.77, 83.54, 3781.82, -306.15, 83.95, 3779.83],
        [-301.77, 83.54, 3781.82, -301.85, 84.91, 3777.3, -306.15, 83.95, 3779.83],
        [-301.85, 84.91, 3777.3, -306.21, 84.91, 3776.65, -306.15, 83.95, 3779.83],
        [-306.15, 83.95, 3779.83, -306.21, 84.91, 3776.65, -307.42, 83.95, 3779.64],
        [-307.42, 83.95, 3779.64, -306.21, 84.91, 3776.65, -306.95, 84.91, 3776.54],
        [-307.14, 84.91, 3776.51, -306.95, 84.91, 3776.54, -307.04, 84.68, 3775.82],
        [-306.95, 84.91, 3776.54, -306.21, 84.91, 3776.65, -307.04, 84.68, 3775.82],
        [-307.78, 84.68, 3775.71, -307.04, 84.68, 3775.82, -307.67, 84.43, 3774.96],
        [-307.67, 84.43, 3774.96, -307.04, 84.68, 3775.82, -307.28, 83.54, 3772.33],
        [-307.28, 83.54, 3772.33, -307.04, 84.68, 3775.82, -300.51, 83.54, 3773.34],
        [-307.04, 84.68, 3775.82, -306.21, 84.91, 3776.65, -300.51, 83.54, 3773.34],
        [-306.21, 84.91, 3776.65, -301.85, 84.91, 3777.3, -300.51, 83.54, 3773.34],
        [-301.85, 84.91, 3777.3, -301.11, 84.91, 3777.41, -300.51, 83.54, 3773.34]
      ]
    }],
    outline: [[-306.24, 3780.4], [-302.4, 3780.97], [-301.36, 3773.97], [-306.65, 3773.19], [-307.04, 3775.82]],
    doors: [
      { on: [[-302.4, 3780.97], [-301.36, 3773.97]], s: 3.54, w: 2.4, colour: [0.2, 0.1, 0.05], garage: true }
    ]
  }
];
lowerHouses('egga-bodenstrasse', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

/**
 * The buildings the survey has under today's ground (the terrain model runs over them): their batches taken out, their
 * OpenStreetMap footprints given no walls (js/landmarks.js), nothing drawn
 */
export const BURIED = [
  { id: 'w128029427', name: 'the building at Sertigerstrasse 3.18 dug into the slope (its roof at the ground in the survey)', exclude: [{ x: -622, z: 3530.4, r: 3 }] },
  { id: 'w1530748722', name: 'the cellar west of Egga-Bodenstrasse 5 (its roof at the ground in the survey)', exclude: [{ x: -309.8, z: 3665.2, r: 3 }] },
  { id: 'w1530748721', name: 'the cellar east of Egga-Bodenstrasse 5 (its roof at the ground in the survey)', exclude: [{ x: -302, z: 3671, r: 3 }] },
  { id: 'w328675123', name: 'the cellar by the Sertigerstrasse (its roof at the ground in the survey)', exclude: [{ x: -100.5, z: 4058.8, r: 3 }] }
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
 * OpenStreetMap does not have (js/laerchenweg.js gives it colliders of its own)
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
  clavadelFarms: [-700, 132, 3255, -750, 104, 3310],
  margrith: [-560, 128, 3380, -600, 101, 3420],
  eggaBoden: [-250, 133, 3640, -320, 111, 3660],
  sertigSchool: [-120, 93, 3990, -175, 67, 3985],
  sertigFarms: [-20, 100, 4110, -70, 81, 4070],
  silo: [-100, 148, 3760, -133, 132, 3776]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
