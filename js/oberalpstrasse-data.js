// The houses of Monstein village east and up the Oberalpstrasse (js/oberalpstrasse.js), grouped by hamlet: on the lower
// Hauptstrasse (44–50) the houses at 44 and 46, the stables and the shed of 44, the joinery at 48 with its barns, the new house
// at 50 and the barn beside it, the studios at 25a; on the Hauptstrasse 19–25 the farmhouse at 19, the double house at 21 and
// 21a split along its ridge, the barn at 21.1, the Mengahus and the Restaurant Veltlinerstübli; at Chäscher the stable at 4.1,
// the houses at 2, 3 and 4 and their sheds; at Furra and on the upper Hauptstrasse the houses at 52, Furra 1, the Furrahüttli,
// the Dreibündehaus, the new house at 35 and the barns at 54.1 and 56.1; on the Roggawägli a house, two barns and an alp hut;
// below the village the sawmill on the Sagastrasse and its barn; up the Oberalpstrasse the old hut at 7 and the huts, barns
// and stables of the Oberalp: the round's buildings (md-a … md-zv) by hand in one module, with the lean-to of the farmhouse at
// Hauptstrasse 19 its batches hold. Each its surveyed volumes, its roofs and its look.
// Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
//
// Photographs: Mapillary has no street view of any of these buildings. Web searches (one per named house): for the Restaurant
// Veltlinerstübli five photographs of the inn (sure: its own, its sign by the door), its look taken; for the Mengahus two of
// its gable with the village fountain before it (fairly sure), taken; for the mountain restaurant OberalpTraum one of
// its long side with the balcony (fairly sure), taken; for the Furrahüttli, the Dreibündehaus and the sawmill
// other houses only (the village's look taken from them). The rest is built in its hamlet's style and each one's note says
// what is guessed.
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
    // A barn of 1900 at Hauptstrasse 48.3 below the village (ridge 65.9; batch 0 of 11/1722/921, 37 m²) on a slope falling
    // 1.6 m across it. No photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark
    // boards over a rubble foot and a hay door are guessed after the barns of Monstein (dark boards over a rubble foot, a
    // hay door).
    id: 'w314194616', name: 'the barn at Hauptstrasse 48.3',
    exclude: [{ x: -4133.4, z: 9633.5, r: 3 }],
    floor: 56.93, storey: 2.65, base: 55.88, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 59.58, colour: C.barn },
    winUpTo: 59.58,
    parts: [
      { ring: [[-4133.66, 9637.92], [-4129.23, 9634.54], [-4133.27, 9629.1], [-4137.62, 9632.61]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4135.93, 65.91, 9629.96, -4135.34, 65.91, 9630.77, -4133.09, 64.69, 9627.67],
        [-4133.09, 64.69, 9627.67, -4135.34, 65.91, 9630.77, -4127.83, 64.69, 9634.73],
        [-4135.34, 65.91, 9630.77, -4131.33, 65.91, 9636.14, -4127.83, 64.69, 9634.73],
        [-4127.83, 64.69, 9634.73, -4131.33, 65.91, 9636.14, -4130.73, 65.91, 9636.94],
        [-4130.73, 65.91, 9636.94, -4131.33, 65.91, 9636.14, -4133.86, 64.8, 9639.33],
        [-4133.86, 64.8, 9639.33, -4131.33, 65.91, 9636.14, -4139, 64.8, 9632.43],
        [-4131.33, 65.91, 9636.14, -4135.34, 65.91, 9630.77, -4139, 64.8, 9632.43],
        [-4135.34, 65.91, 9630.77, -4135.93, 65.91, 9629.96, -4139, 64.8, 9632.43]
      ]
    }],
    outline: [[-4133.66, 9637.92], [-4129.23, 9634.54], [-4133.27, 9629.1], [-4137.62, 9632.61]],
    doors: [
      { on: [[-4133.66, 9637.92], [-4129.23, 9634.54]], s: 2.79, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-4129.23, 9634.54], [-4133.27, 9629.1]], s: 3.39, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house at Hauptstrasse 44 (four storeys in the GWR, Swiss building register) under a saddle roof (ridge 80.7;
    // batches 32 and 18 of 11/1722/922, 139 m²) at the foot of the village. No photograph shows it (Mapillary has no views
    // here; no web search for an unnamed building): a whitewashed ground floor under dark logs, brown shutters and a
    // carved balcony to the valley are guessed after the Walser houses of Monstein (dark weathered logs over a whitewashed
    // stone ground floor, small windows with green or brown shutters, roofs of grey slabs). Its annex on the north-east is
    // OpenStreetMap's small building w1531632016, which its batches hold.
    id: 'w314192798', name: 'the house at Hauptstrasse 44',
    exclude: [{ x: -4124.5, z: 9491, r: 3 }, { x: -4119.6, z: 9486.6, r: 3 }],
    floor: 67.59, storey: 2.65, base: 66.54, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1531632016'],
    timber: { from: 70.24, colour: C.logs },
    parts: [
      { ring: [[-4131.31, 9491.5], [-4125.45, 9497.77], [-4122.02, 9494.55], [-4121.27, 9495.35], [-4119.95, 9494.11], [-4120.66, 9493.28], [-4117.72, 9490.53], [-4123.57, 9484.27]], roof: 0 },
      { ring: [[-4124.56, 9485.14], [-4120.78, 9481.6], [-4114.67, 9488.13], [-4118.45, 9491.67]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4123.5, 78.05, 9482.15, -4120.56, 80.73, 9487.49, -4119.47, 80.73, 9486.46],
        [-4119.47, 80.73, 9486.46, -4120.56, 80.73, 9487.49, -4115.6, 77.95, 9490.6],
        [-4115.6, 77.95, 9490.6, -4120.56, 80.73, 9487.49, -4118.59, 77.95, 9493.4],
        [-4121.35, 77.41, 9497.47, -4117.88, 77.41, 9494.22, -4122.09, 77.95, 9496.67],
        [-4117.88, 77.41, 9494.22, -4118.59, 77.95, 9493.4, -4122.09, 77.95, 9496.67],
        [-4118.59, 77.95, 9493.4, -4120.56, 80.73, 9487.49, -4122.09, 77.95, 9496.67],
        [-4120.56, 80.73, 9487.49, -4128.3, 80.73, 9494.72, -4122.09, 77.95, 9496.67],
        [-4122.09, 77.95, 9496.67, -4128.3, 80.73, 9494.72, -4125.52, 77.95, 9499.89],
        [-4125.52, 77.95, 9499.89, -4128.3, 80.73, 9494.72, -4129.4, 80.73, 9495.75],
        [-4129.4, 80.73, 9495.75, -4128.3, 80.73, 9494.72, -4133.43, 78.05, 9491.43],
        [-4128.3, 80.73, 9494.72, -4120.56, 80.73, 9487.49, -4133.43, 78.05, 9491.43],
        [-4120.56, 80.73, 9487.49, -4123.5, 78.05, 9482.15, -4133.43, 78.05, 9491.43]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-4119.04, 79.96, 9491.77, -4118.48, 79.96, 9492.38, -4118.68, 79.79, 9491.43],
        [-4118.68, 79.79, 9491.43, -4118.48, 79.96, 9492.38, -4117.72, 79.36, 9490.53],
        [-4124.9, 79.96, 9485.51, -4124.53, 79.79, 9485.17, -4125.27, 79.96, 9485.11],
        [-4124.53, 79.79, 9485.17, -4123.57, 79.36, 9484.27, -4125.27, 79.96, 9485.11],
        [-4125.27, 79.96, 9485.11, -4123.57, 79.36, 9484.27, -4120.75, 77.94, 9480.89],
        [-4123.57, 79.36, 9484.27, -4117.72, 79.36, 9490.53, -4120.75, 77.94, 9480.89],
        [-4120.75, 77.94, 9480.89, -4117.72, 79.36, 9490.53, -4113.96, 77.94, 9488.16],
        [-4117.72, 79.36, 9490.53, -4118.48, 79.96, 9492.38, -4113.96, 77.94, 9488.16]
      ]
    }],
    outline: [[-4131.31, 9491.5], [-4125.45, 9497.77], [-4122.02, 9494.55], [-4121.27, 9495.35], [-4119.95, 9494.11], [-4120.66, 9493.28], [-4118.68, 9491.43], [-4118.45, 9491.67], [-4114.67, 9488.13], [-4120.78, 9481.6], [-4124.56, 9485.14], [-4124.53, 9485.17]],
    balconies: [
      { on: [[-4131.31, 9491.5], [-4125.45, 9497.77]], s0: 0.5, s1: 8, floors: [70.24, 72.89, 75.54], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-4114.67, 9488.13], [-4120.78, 9481.6]], s: 4.47, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4123.56, 9489.05, 81.63]]
  },
  {
    // A big stable of 1980 at Hauptstrasse 44.2 (ridge 83.6; batch 3 of 11/1722/922, 309 m²), an outbuilding of the farm
    // at Hauptstrasse 44, on a slope falling 4 m across it. No photograph shows it (Mapillary has no views here; no web
    // search for an unnamed building): a concrete foot with a row of small windows under larch boards and a hay door are
    // guessed.
    id: 'w314192800', name: 'the stable at Hauptstrasse 44.2',
    exclude: [{ x: -4086.8, z: 9512.1, r: 3 }],
    floor: 70.04, storey: 3.09, base: 68.99, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 73.13, colour: C.larch },
    winUpTo: 73.13,
    parts: [
      { ring: [[-4090.38, 9500.72], [-4087.78, 9503.6], [-4084.19, 9500.14], [-4074.93, 9510.33], [-4078.45, 9513.53], [-4076.11, 9516.21], [-4084.67, 9523.99], [-4098.83, 9508.41]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-4080.42, 83.61, 9520.13, -4094.58, 83.61, 9504.55, -4084.73, 81.37, 9525.4],
        [-4084.73, 81.37, 9525.4, -4094.58, 83.61, 9504.55, -4100.25, 81.37, 9508.34],
        [-4100.25, 81.37, 9508.34, -4094.58, 83.61, 9504.55, -4095.26, 83.61, 9503.81],
        [-4095.26, 83.61, 9503.81, -4094.58, 83.61, 9504.55, -4090.3, 81.14, 9499.3],
        [-4090.3, 81.14, 9499.3, -4094.58, 83.61, 9504.55, -4087.73, 81.14, 9502.17],
        [-4094.58, 83.61, 9504.55, -4080.42, 83.61, 9520.13, -4087.73, 81.14, 9502.17],
        [-4084.15, 79.3, 9498.71, -4087.73, 81.14, 9502.17, -4073.51, 79.3, 9510.4],
        [-4073.51, 79.3, 9510.4, -4087.73, 81.14, 9502.17, -4077.05, 81.07, 9513.61],
        [-4087.73, 81.14, 9502.17, -4080.42, 83.61, 9520.13, -4077.05, 81.07, 9513.61],
        [-4077.05, 81.07, 9513.61, -4080.42, 83.61, 9520.13, -4074.71, 81.09, 9516.29],
        [-4074.71, 81.09, 9516.29, -4080.42, 83.61, 9520.13, -4079.75, 83.61, 9520.87],
        [-4080.42, 83.61, 9520.13, -4084.73, 81.37, 9525.4, -4079.75, 83.61, 9520.87]
      ]
    }],
    outline: [[-4090.38, 9500.72], [-4087.78, 9503.6], [-4084.19, 9500.14], [-4074.93, 9510.33], [-4078.45, 9513.53], [-4076.11, 9516.21], [-4084.67, 9523.99], [-4098.83, 9508.41]],
    doors: [
      { on: [[-4074.93, 9510.33], [-4084.19, 9500.14]], s: 6.88, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-4098.83, 9508.41], [-4084.67, 9523.99]], s: 10.53, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A shed of 2004 at Hauptstrasse 44.3 with a low annex (ridge 79.2; batches 10 and 9 of 11/1722/922, 116 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): a concrete foot under
    // larch boards and a wide door are guessed.
    id: 'w314192801', name: 'the shed at Hauptstrasse 44.3',
    exclude: [{ x: -4081.1, z: 9532, r: 3 }, { x: -4075.2, z: 9527, r: 3 }],
    floor: 68.31, storey: 3.03, base: 67.26, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 71.34, colour: C.larch },
    winUpTo: 71.34,
    parts: [
      { ring: [[-4082.32, 9528.63], [-4084.89, 9531.06], [-4080.31, 9535.93], [-4077.73, 9533.5]], roof: 0 },
      { ring: [[-4068.17, 9525.43], [-4077.27, 9533.99], [-4082.32, 9528.63], [-4073.22, 9520.07]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-4081.33, 76.53, 9527.7, -4081.84, 76.53, 9527.16, -4082.32, 76, 9528.64],
        [-4081.84, 76.53, 9527.16, -4085.95, 74.33, 9531.03, -4082.32, 76, 9528.64],
        [-4082.32, 76, 9528.64, -4085.95, 74.33, 9531.03, -4077.73, 76, 9533.5],
        [-4085.95, 74.33, 9531.03, -4080.34, 74.33, 9536.99, -4077.73, 76, 9533.5],
        [-4077.73, 76, 9533.5, -4080.34, 74.33, 9536.99, -4077.27, 76, 9533.99],
        [-4076.28, 76.53, 9533.06, -4077.27, 76, 9533.99, -4076.23, 76.53, 9533.12],
        [-4077.27, 76, 9533.99, -4080.34, 74.33, 9536.99, -4076.23, 76.53, 9533.12]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-4080.33, 79.22, 9531.84, -4079.78, 79.22, 9531.33, -4083.38, 77.47, 9528.6],
        [-4079.78, 79.22, 9531.33, -4070.68, 79.22, 9522.76, -4083.38, 77.47, 9528.6],
        [-4083.38, 77.47, 9528.6, -4070.68, 79.22, 9522.76, -4073.19, 77.47, 9519.01],
        [-4073.19, 77.47, 9519.01, -4070.68, 79.22, 9522.76, -4070.14, 79.22, 9522.25],
        [-4070.14, 79.22, 9522.25, -4070.68, 79.22, 9522.76, -4067.11, 77.47, 9525.46],
        [-4067.11, 77.47, 9525.46, -4070.68, 79.22, 9522.76, -4077.3, 77.47, 9535.06],
        [-4070.68, 79.22, 9522.76, -4079.78, 79.22, 9531.33, -4077.3, 77.47, 9535.06],
        [-4079.78, 79.22, 9531.33, -4080.33, 79.22, 9531.84, -4077.3, 77.47, 9535.06]
      ]
    }],
    outline: [[-4073.22, 9520.07], [-4084.89, 9531.06], [-4080.31, 9535.93], [-4077.73, 9533.5], [-4077.27, 9533.99], [-4068.17, 9525.43]],
    doors: [
      { on: [[-4068.17, 9525.43], [-4073.22, 9520.07]], s: 3.68, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // The farmhouse at Hauptstrasse 19 and 19.1 (1900 in the register) with its barn on the slope behind it and a lean-to
    // (ridge 90.2; batches 28 and 17 and 15 and 14 and 11 of 11/1722/922, 314 m²), the slope falling 8 m across it; the
    // lean-to on its upper side is OpenStreetMap's small building w1531632010, which its batches hold. No photograph shows
    // it (Mapillary has no views here; no web search for an unnamed building): a whitewashed ground floor under dark logs,
    // green shutters and a carved balcony are guessed after the Walser houses of Monstein (dark weathered logs over a
    // whitewashed stone ground floor, small windows with green or brown shutters, roofs of grey slabs).
    id: 'w314192806', name: 'the farmhouse at Hauptstrasse 19',
    exclude: [{ x: -4069.7, z: 9485.4, r: 3 }, { x: -4069.2, z: 9476.2, r: 3 }, { x: -4080.9, z: 9482.1, r: 3 }, { x: -4083.7, z: 9484.3, r: 3 }, { x: -4063.4, z: 9477.4, r: 3 }],
    floor: 73.22, storey: 2.85, base: 72.17, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1531632010'],
    timber: { from: 76.07, colour: C.logs },
    parts: [
      { ring: [[-4083.97, 9488.05], [-4074.1, 9476.29], [-4069.38, 9481.2], [-4065.36, 9477.33], [-4055.42, 9487.69], [-4062.62, 9494.6], [-4072.66, 9484.14], [-4079.27, 9492]], roof: 0 },
      { ring: [[-4068.48, 9480.33], [-4073.35, 9475.26], [-4070.75, 9472.57], [-4065.67, 9477.64]], roof: 1 },
      { ring: [[-4078.64, 9481.7], [-4080.75, 9479.81], [-4083.13, 9482.49], [-4080.94, 9484.44]], roof: 2 },
      { ring: [[-4084.4, 9481.38], [-4086.83, 9484.24], [-4083.3, 9487.24], [-4080.62, 9484.06], [-4082.42, 9482.45], [-4081.94, 9481.9], [-4082.32, 9481.58], [-4083.13, 9482.49]], top: 78.09 },
      { ring: [[-4059.7, 9477.97], [-4062.33, 9480.49], [-4065.36, 9477.33], [-4066.66, 9478.58], [-4067.18, 9478.04], [-4063.25, 9474.27]], roof: 3 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4082.11, 83.36, 9490.59, -4081.63, 83.36, 9490.01, -4085.03, 82.34, 9488.14],
        [-4081.63, 83.36, 9490.01, -4071.97, 83.36, 9478.5, -4085.03, 82.34, 9488.14],
        [-4085.03, 82.34, 9488.14, -4071.97, 83.36, 9478.5, -4074.13, 82.34, 9475.17],
        [-4074.13, 82.34, 9475.17, -4071.97, 83.36, 9478.5, -4071.48, 83.36, 9477.93],
        [-4069.38, 81.88, 9481.2, -4068.84, 81.85, 9480.68, -4069.82, 82.14, 9480.73],
        [-4069.82, 82.14, 9480.73, -4068.84, 81.85, 9480.68, -4069.9, 82.18, 9480.65],
        [-4068.84, 81.85, 9480.68, -4071.48, 83.36, 9477.93, -4069.9, 82.18, 9480.65],
        [-4071.48, 83.36, 9477.93, -4071.97, 83.36, 9478.5, -4069.9, 82.18, 9480.65],
        [-4069.9, 82.18, 9480.65, -4071.97, 83.36, 9478.5, -4073.62, 82.4, 9484.22],
        [-4071.97, 83.36, 9478.5, -4081.63, 83.36, 9490.01, -4073.62, 82.4, 9484.22],
        [-4073.62, 82.4, 9484.22, -4081.63, 83.36, 9490.01, -4073.15, 82.13, 9484.71],
        [-4072.66, 82.13, 9484.13, -4073.15, 82.13, 9484.71, -4072.14, 81.83, 9484.68],
        [-4072.14, 81.83, 9484.68, -4073.15, 82.13, 9484.71, -4079.17, 81.83, 9493.06],
        [-4073.15, 82.13, 9484.71, -4081.63, 83.36, 9490.01, -4079.17, 81.83, 9493.06],
        [-4081.63, 83.36, 9490.01, -4082.11, 83.36, 9490.59, -4079.17, 81.83, 9493.06],
        [-4054.36, 85.53, 9487.71, -4058.99, 87.83, 9491.11, -4058.47, 87.83, 9491.65],
        [-4058.47, 87.83, 9491.65, -4058.99, 87.83, 9491.11, -4062.64, 85.53, 9495.66],
        [-4062.64, 85.53, 9495.66, -4058.99, 87.83, 9491.11, -4073.15, 85.53, 9484.71],
        [-4058.99, 87.83, 9491.11, -4068.92, 87.83, 9480.76, -4073.15, 85.53, 9484.71],
        [-4073.62, 85.53, 9484.22, -4073.15, 85.53, 9484.71, -4069.9, 87.58, 9480.65],
        [-4073.15, 85.53, 9484.71, -4068.92, 87.83, 9480.76, -4069.9, 87.58, 9480.65],
        [-4069.9, 87.58, 9480.65, -4068.92, 87.83, 9480.76, -4069.44, 87.83, 9480.22],
        [-4069.44, 87.83, 9480.22, -4068.92, 87.83, 9480.76, -4065.33, 85.53, 9476.27],
        [-4068.92, 87.83, 9480.76, -4058.99, 87.83, 9491.11, -4065.33, 85.53, 9476.27],
        [-4058.99, 87.83, 9491.11, -4054.36, 85.53, 9487.71, -4065.33, 85.53, 9476.27]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-4068.84, 89.75, 9480.68, -4068.52, 89.75, 9480.37, -4074.05, 87.47, 9475.26],
        [-4068.52, 89.75, 9480.37, -4068.48, 89.75, 9480.33, -4074.05, 87.47, 9475.26],
        [-4068.48, 89.75, 9480.33, -4065.82, 89.75, 9477.78, -4074.05, 87.47, 9475.26],
        [-4074.05, 87.47, 9475.26, -4065.82, 89.75, 9477.78, -4070.76, 87.47, 9471.86],
        [-4065.82, 89.75, 9477.78, -4065.67, 89.75, 9477.64, -4070.76, 87.47, 9471.86],
        [-4065.67, 89.75, 9477.64, -4065.36, 89.75, 9477.33, -4070.76, 87.47, 9471.86],
        [-4070.76, 87.47, 9471.86, -4065.36, 89.75, 9477.33, -4065.05, 89.86, 9477.55],
        [-4065.05, 89.86, 9477.55, -4065.36, 89.75, 9477.33, -4065.07, 89.88, 9477.63],
        [-4064.38, 90.15, 9478.22, -4064.81, 89.96, 9477.79, -4064.56, 90.1, 9478.16],
        [-4064.56, 90.1, 9478.16, -4064.81, 89.96, 9477.79, -4064.84, 89.98, 9477.87]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-4078.64, 81.12, 9481.7, -4080.75, 80.59, 9479.81, -4078.96, 81.12, 9482.08],
        [-4080.75, 80.59, 9479.81, -4083.13, 80.59, 9482.49, -4078.96, 81.12, 9482.08],
        [-4078.96, 81.12, 9482.08, -4083.13, 80.59, 9482.49, -4080.62, 81.13, 9484.06],
        [-4080.62, 81.13, 9484.06, -4083.13, 80.59, 9482.49, -4080.94, 81.14, 9484.44]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-4062.33, 83.63, 9480.49, -4059.7, 83.04, 9477.97, -4064.84, 83.63, 9477.87],
        [-4059.7, 83.04, 9477.97, -4063.25, 83.04, 9474.27, -4064.84, 83.63, 9477.87],
        [-4064.84, 83.63, 9477.87, -4063.25, 83.04, 9474.27, -4065.36, 83.63, 9477.33],
        [-4066.66, 83.93, 9478.58, -4065.36, 83.63, 9477.33, -4067.18, 83.93, 9478.04],
        [-4065.36, 83.63, 9477.33, -4063.25, 83.04, 9474.27, -4067.18, 83.93, 9478.04]
      ]
    }],
    steps: [
      [-4069.9, 82.18, 9480.65, -4073.62, 82.4, 9484.22, -4073.62, 85.53, 9484.22],
      [-4073.62, 85.53, 9484.22, -4073.62, 82.4, 9484.22, -4073.15, 85.53, 9484.71],
      [-4073.62, 82.4, 9484.22, -4073.15, 82.13, 9484.71, -4073.15, 85.53, 9484.71],
      [-4069.9, 82.18, 9480.65, -4073.62, 85.53, 9484.22, -4069.9, 87.58, 9480.66]
    ],
    outline: [[-4079.27, 9492], [-4072.66, 9484.14], [-4062.62, 9494.6], [-4055.42, 9487.69], [-4062.33, 9480.49], [-4059.7, 9477.97], [-4063.25, 9474.27], [-4066.21, 9477.11], [-4070.75, 9472.57], [-4073.35, 9475.26], [-4068.48, 9480.33], [-4069.38, 9481.2], [-4074.1, 9476.29], [-4078.64, 9481.7], [-4080.75, 9479.81], [-4083.13, 9482.49], [-4084.4, 9481.38], [-4086.83, 9484.24], [-4083.3, 9487.24], [-4083.97, 9488.05]],
    balconies: [
      { on: [[-4072.66, 9484.14], [-4062.62, 9494.6]], s0: 0.5, s1: 13.75, floors: [76.07, 78.92, 81.77], depth: 1.1, rail: 'carved' },
      { on: [[-4083.97, 9488.05], [-4079.27, 9492]], s0: 0.5, s1: 5.5, floors: [76.07, 78.92], depth: 1.1, rail: 'carved' },
      { on: [[-4073.35, 9475.26], [-4068.48, 9480.33]], s0: 0.5, s1: 5.75, floors: [81.77], depth: 1.1, rail: 'carved' },
      { on: [[-4073.35, 9475.26], [-4068.48, 9480.33]], s0: 0.5, s1: 6.5, floors: [84.62], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-4083.97, 9488.05], [-4079.27, 9492]], s: 3.07, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4061.66, 9487.03, 88.73]]
  },
  {
    // The sawmill (Sägerei in the register, one storey) at Sagastrasse 6 by the Landwasser below the village, a long shed
    // under a saddle roof (ridge 41.7; batch 0 of 11/1722/919, 119 m²). No photograph shows it for sure (the web search
    // for the sawmill found others only): dark boards over a rubble foot and wide doors are guessed.
    id: 'w314194610', name: 'the sawmill at Sagastrasse 6',
    exclude: [{ x: -4062.9, z: 9787.2, r: 3 }],
    floor: 29.25, storey: 3.15, base: 28.2, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 32.4, colour: C.barn },
    winUpTo: 32.4,
    parts: [
      { ring: [[-4071.68, 9792.03], [-4052.99, 9788.71], [-4054.08, 9782.54], [-4072.78, 9785.86]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4053.68, 38.68, 9781.96, -4053.57, 41.67, 9785.46, -4053.07, 41.67, 9785.37],
        [-4053.07, 41.67, 9785.37, -4053.57, 41.67, 9785.46, -4052.41, 38.68, 9789.12],
        [-4053.57, 41.67, 9785.46, -4072.26, 41.67, 9788.77, -4052.41, 38.68, 9789.12],
        [-4052.41, 38.68, 9789.12, -4072.26, 41.67, 9788.77, -4072.09, 38.68, 9792.61],
        [-4072.09, 38.68, 9792.61, -4072.26, 41.67, 9788.77, -4072.75, 41.67, 9788.86],
        [-4072.75, 41.67, 9788.86, -4072.26, 41.67, 9788.77, -4073.36, 38.68, 9785.45],
        [-4072.26, 41.67, 9788.77, -4053.57, 41.67, 9785.46, -4073.36, 38.68, 9785.45],
        [-4053.57, 41.67, 9785.46, -4053.68, 38.68, 9781.96, -4073.36, 38.68, 9785.45]
      ]
    }],
    outline: [[-4071.68, 9792.03], [-4052.99, 9788.71], [-4054.08, 9782.54], [-4072.78, 9785.86]],
    doors: [
      { on: [[-4071.68, 9792.03], [-4052.99, 9788.71]], s: 9.49, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-4054.08, 9782.54], [-4072.78, 9785.86]], s: 9.5, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1942 at Sagastrasse 7.1 by the sawmill with a lean-to (ridge 41.1; batches 2 and 1 of 11/1722/919, 49 m²).
    // No photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a
    // rubble foot and a hay door are guessed after the barns of Monstein (dark boards over a rubble foot, a hay door).
    id: 'w314194611', name: 'the barn at Sagastrasse 7.1',
    exclude: [{ x: -4060.8, z: 9811.8, r: 3 }, { x: -4064, z: 9812.2, r: 3 }],
    floor: 32.28, storey: 3.3, base: 31.23, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 35.58, colour: C.barn },
    winUpTo: 35.58,
    parts: [
      { ring: [[-4063.32, 9815.1], [-4057.54, 9814.36], [-4058.28, 9808.56], [-4064.06, 9809.3]], roof: 0 },
      { ring: [[-4063.37, 9814.7], [-4066.24, 9815.08], [-4066.92, 9809.99], [-4064.02, 9809.6]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4063.75, 39.66, 9814.75, -4061.1, 41.08, 9814.81, -4063.46, 39.86, 9813.97],
        [-4063.46, 39.86, 9813.97, -4061.1, 41.08, 9814.81, -4062.78, 40.36, 9812.11],
        [-4061.1, 41.08, 9814.81, -4061.84, 41.08, 9809.02, -4062.78, 40.36, 9812.11],
        [-4062.78, 40.36, 9812.11, -4061.84, 41.08, 9809.02, -4063.92, 39.86, 9810.4],
        [-4063.92, 39.86, 9810.4, -4061.84, 41.08, 9809.02, -4064.42, 39.65, 9809.65],
        [-4064.52, 39.59, 9809.67, -4064.42, 39.65, 9809.65, -4064.62, 39.59, 9808.87],
        [-4064.62, 39.59, 9808.87, -4064.42, 39.65, 9809.65, -4061.91, 41.08, 9808.52],
        [-4064.42, 39.65, 9809.65, -4061.84, 41.08, 9809.02, -4061.91, 41.08, 9808.52],
        [-4061.91, 41.08, 9808.52, -4061.84, 41.08, 9809.02, -4057.85, 39.59, 9808],
        [-4057.85, 39.59, 9808, -4061.84, 41.08, 9809.02, -4056.98, 39.59, 9814.79],
        [-4061.84, 41.08, 9809.02, -4061.1, 41.08, 9814.81, -4056.98, 39.59, 9814.79],
        [-4056.98, 39.59, 9814.79, -4061.1, 41.08, 9814.81, -4061.04, 41.08, 9815.31],
        [-4061.1, 41.08, 9814.81, -4063.75, 39.66, 9814.75, -4061.04, 41.08, 9815.31],
        [-4061.04, 41.08, 9815.31, -4063.75, 39.66, 9814.75, -4063.75, 39.59, 9815.65],
        [-4063.75, 39.59, 9815.65, -4063.75, 39.66, 9814.75, -4063.87, 39.59, 9814.77]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-4061.05, 39.45, 9808.92, -4061.11, 39.33, 9808.46, -4064.06, 39.44, 9809.3],
        [-4063.92, 39.75, 9810.4, -4066.57, 40.24, 9812.62, -4062.78, 40.24, 9812.11],
        [-4062.78, 40.24, 9812.11, -4066.57, 40.24, 9812.62, -4063.46, 39.75, 9813.97],
        [-4060.28, 39.42, 9814.71, -4063.32, 39.42, 9815.1, -4060.23, 39.33, 9815.04],
        [-4060.23, 39.33, 9815.04, -4063.32, 39.42, 9815.1, -4066.89, 39.32, 9815.93],
        [-4063.32, 39.42, 9815.1, -4063.37, 39.54, 9814.7, -4066.89, 39.32, 9815.93],
        [-4063.37, 39.54, 9814.7, -4063.46, 39.75, 9813.97, -4066.89, 39.32, 9815.93],
        [-4063.46, 39.75, 9813.97, -4066.57, 40.24, 9812.62, -4066.89, 39.32, 9815.93],
        [-4066.89, 39.32, 9815.93, -4066.57, 40.24, 9812.62, -4067.32, 40.24, 9812.72],
        [-4067.32, 40.24, 9812.72, -4066.57, 40.24, 9812.62, -4067.77, 39.33, 9809.34],
        [-4066.57, 40.24, 9812.62, -4063.92, 39.75, 9810.4, -4067.77, 39.33, 9809.34],
        [-4063.92, 39.75, 9810.4, -4064.02, 39.53, 9809.6, -4067.77, 39.33, 9809.34],
        [-4064.02, 39.53, 9809.6, -4064.06, 39.44, 9809.3, -4067.77, 39.33, 9809.34],
        [-4064.06, 39.44, 9809.3, -4061.11, 39.33, 9808.46, -4067.77, 39.33, 9809.34]
      ]
    }],
    outline: [[-4063.32, 9815.1], [-4057.54, 9814.36], [-4058.28, 9808.56], [-4064.06, 9809.3], [-4064.02, 9809.6], [-4066.92, 9809.99], [-4066.24, 9815.08], [-4063.37, 9814.7]],
    doors: [
      { on: [[-4058.28, 9808.56], [-4064.06, 9809.3]], s: 2.91, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The Walser house of 1703 at Hauptstrasse 21 (Mehrfamilienhaus in the register, two storeys), the north-western half
    // of a double house under one saddle roof (ridge 86.1; batch 8 of 11/1722/922, 219 m²; OpenStreetMap splits it along
    // its ridge, and so is it split here). No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): a whitewashed ground floor under dark logs, green shutters and a carved balcony are guessed after
    // the Walser houses of Monstein (dark weathered logs over a whitewashed stone ground floor, small windows with green
    // or brown shutters, roofs of grey slabs).
    id: 'w1531632009', name: 'the house at Hauptstrasse 21',
    exclude: [{ x: -4055.7, z: 9501, r: 3 }],
    floor: 74.62, storey: 2.92, base: 73.57, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 77.54, colour: C.logs },
    parts: [
      { ring: [[-4062.55, 9506.97], [-4066.71, 9502.62], [-4054.2, 9490.63], [-4050.3, 9494.25], [-4051.57, 9495.46], [-4051.07, 9495.99]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4063.06, 86.11, 9507.51, -4062.52, 86.11, 9507, -4067.77, 83.46, 9502.6],
        [-4062.52, 86.11, 9507, -4051.05, 86.11, 9496, -4067.77, 83.46, 9502.6],
        [-4067.77, 83.46, 9502.6, -4051.05, 86.11, 9496, -4054.2, 83.46, 9489.6],
        [-4051.05, 86.11, 9496, -4050.51, 86.11, 9495.48, -4054.2, 83.46, 9489.6],
        [-4050.51, 86.11, 9495.48, -4049.21, 86.11, 9494.24, -4054.2, 83.46, 9489.6]
      ]
    }],
    outline: [[-4062.55, 9506.97], [-4066.71, 9502.62], [-4054.2, 9490.63], [-4050.3, 9494.25], [-4051.57, 9495.46], [-4051.07, 9495.99]],
    balconies: [
      { on: [[-4066.71, 9502.62], [-4062.55, 9506.97]], s0: 0.5, s1: 5.5, floors: [77.54, 80.46], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-4066.71, 9502.62], [-4062.55, 9506.97]], s: 3.01, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4057.59, 9503.52, 87.01]]
  },
  {
    // The house at Hauptstrasse 21a (two storeys in the register), the south-eastern half of the double house with
    // Hauptstrasse 21 and its wing (the same batch). No photograph shows it (Mapillary has no views here; no web search
    // for an unnamed building): a whitewashed ground floor under dark logs, brown shutters and a carved balcony are
    // guessed after the Walser houses of Monstein (dark weathered logs over a whitewashed stone ground floor, small
    // windows with green or brown shutters, roofs of grey slabs).
    id: 'w314192804', name: 'the house at Hauptstrasse 21a',
    exclude: [],
    floor: 74.98, storey: 2.79, base: 73.93, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 77.77, colour: C.logs },
    parts: [
      { ring: [[-4048.22, 9506.18], [-4050.34, 9503.97], [-4058.21, 9511.5], [-4062.55, 9506.97], [-4051.07, 9495.99], [-4044.61, 9502.72]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4051.05, 83.72, 9496, -4046.68, 83.72, 9500.57, -4050.51, 83.46, 9495.48],
        [-4046.68, 83.72, 9500.57, -4045.67, 83.46, 9500.53, -4050.51, 83.46, 9495.48],
        [-4045.67, 83.46, 9500.53, -4046.68, 83.72, 9500.57, -4046.21, 83.46, 9501.05],
        [-4045.67, 83.46, 9500.53, -4050.51, 86.11, 9495.48, -4046.68, 83.72, 9500.57],
        [-4046.68, 83.72, 9500.57, -4046.64, 84.68, 9504.67, -4045.67, 83.46, 9500.53],
        [-4045.67, 83.46, 9500.53, -4046.64, 84.68, 9504.67, -4043.55, 83.46, 9502.75],
        [-4043.55, 83.46, 9502.75, -4046.64, 84.68, 9504.67, -4046.13, 84.68, 9505.21],
        [-4046.13, 84.68, 9505.21, -4046.64, 84.68, 9504.67, -4048.25, 83.46, 9507.24],
        [-4050.88, 83.46, 9504.49, -4048.25, 83.46, 9507.24, -4050.39, 83.75, 9504.02],
        [-4048.25, 83.46, 9507.24, -4046.64, 84.68, 9504.67, -4050.39, 83.75, 9504.02],
        [-4050.39, 83.75, 9504.02, -4046.64, 84.68, 9504.67, -4050.46, 84.68, 9500.69],
        [-4046.64, 84.68, 9504.67, -4046.68, 83.72, 9500.57, -4050.46, 84.68, 9500.69],
        [-4046.68, 83.72, 9500.57, -4050.51, 86.11, 9495.48, -4050.46, 84.68, 9500.69],
        [-4050.51, 86.11, 9495.48, -4051.05, 86.11, 9496, -4050.46, 84.68, 9500.69],
        [-4051.05, 86.11, 9496, -4062.52, 86.11, 9507, -4050.46, 84.68, 9500.69],
        [-4050.46, 84.68, 9500.69, -4062.52, 86.11, 9507, -4050.39, 83.75, 9504.02],
        [-4050.34, 83.75, 9503.97, -4050.39, 83.75, 9504.02, -4049.82, 83.46, 9504.51],
        [-4049.82, 83.46, 9504.51, -4050.39, 83.75, 9504.02, -4058.23, 83.46, 9512.56],
        [-4050.39, 83.75, 9504.02, -4062.52, 86.11, 9507, -4058.23, 83.46, 9512.56],
        [-4058.23, 83.46, 9512.56, -4062.52, 86.11, 9507, -4063.06, 86.11, 9507.51]
      ]
    }],
    outline: [[-4048.22, 9506.18], [-4050.34, 9503.97], [-4058.21, 9511.5], [-4062.55, 9506.97], [-4051.07, 9495.99], [-4044.61, 9502.72]],
    balconies: [
      { on: [[-4062.55, 9506.97], [-4058.21, 9511.5]], s0: 0.5, s1: 5.75, floors: [77.77, 80.56], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-4050.34, 9503.97], [-4048.22, 9506.18]], s: 1.53, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4055.53, 9499.04, 87.01]]
  },
  {
    // A house at Hauptstrasse 46 and 46.1 (two storeys in the register) under a saddle roof (ridge 85.8; batch 4 of
    // 11/1722/922, 78 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a
    // whitewashed ground floor under dark logs, green shutters and a carved balcony are guessed after the Walser houses of
    // Monstein (dark weathered logs over a whitewashed stone ground floor, small windows with green or brown shutters,
    // roofs of grey slabs).
    id: 'w314192802', name: 'the house at Hauptstrasse 46',
    exclude: [{ x: -4051.6, z: 9527.4, r: 3 }],
    floor: 75.32, storey: 2.87, base: 74.27, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 78.19, colour: C.logs },
    parts: [
      { ring: [[-4049.78, 9533.54], [-4045.18, 9527.7], [-4053.4, 9521.33], [-4058.13, 9527.08]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4056.45, 85.85, 9523.46, -4055.66, 85.85, 9524.07, -4053.56, 83.86, 9519.94],
        [-4055.66, 85.85, 9524.07, -4047.38, 85.85, 9530.49, -4053.56, 83.86, 9519.94],
        [-4053.56, 83.86, 9519.94, -4047.38, 85.85, 9530.49, -4043.77, 83.86, 9527.53],
        [-4043.77, 83.86, 9527.53, -4047.38, 85.85, 9530.49, -4046.59, 85.85, 9531.1],
        [-4046.59, 85.85, 9531.1, -4047.38, 85.85, 9530.49, -4049.61, 84.08, 9534.94],
        [-4047.38, 85.85, 9530.49, -4055.66, 85.85, 9524.07, -4049.61, 84.08, 9534.94],
        [-4049.61, 84.08, 9534.94, -4055.66, 85.85, 9524.07, -4059.55, 84.08, 9527.24],
        [-4055.66, 85.85, 9524.07, -4056.45, 85.85, 9523.46, -4059.55, 84.08, 9527.24]
      ]
    }],
    outline: [[-4049.78, 9533.54], [-4045.18, 9527.7], [-4053.4, 9521.33], [-4058.13, 9527.08]],
    balconies: [
      { on: [[-4053.4, 9521.33], [-4058.13, 9527.08]], s0: 0.5, s1: 6.75, floors: [78.19, 81.06], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-4045.18, 9527.7], [-4053.4, 9521.33]], s: 5.2, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4053.55, 9526.85, 86.75]]
  },
  {
    // A tall barn of 1900 at Hauptstrasse 21.1 (ridge 88.3; batch 7 of 11/1722/922, 103 m²). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a hay door
    // are guessed after the barns of Monstein (dark boards over a rubble foot, a hay door).
    id: 'w314192803', name: 'the barn at Hauptstrasse 21.1',
    exclude: [{ x: -4039.4, z: 9520.1, r: 3 }],
    floor: 75.89, storey: 2.65, base: 74.84, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 78.54, colour: C.barn },
    winUpTo: 78.54,
    parts: [
      { ring: [[-4032.27, 9520.34], [-4040.09, 9513.01], [-4046.67, 9520.28], [-4039.2, 9527.29]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4048.07, 86.19, 9520.33, -4043.36, 88.29, 9516.62, -4044.09, 88.29, 9515.94],
        [-4044.09, 88.29, 9515.94, -4043.36, 88.29, 9516.62, -4040.14, 86.19, 9511.59],
        [-4043.36, 88.29, 9516.62, -4035.71, 88.29, 9523.8, -4040.14, 86.19, 9511.59],
        [-4040.14, 86.19, 9511.59, -4035.71, 88.29, 9523.8, -4030.84, 86.19, 9520.32],
        [-4030.84, 86.19, 9520.32, -4035.71, 88.29, 9523.8, -4034.99, 88.29, 9524.48],
        [-4034.99, 88.29, 9524.48, -4035.71, 88.29, 9523.8, -4039.17, 86.19, 9528.68],
        [-4035.71, 88.29, 9523.8, -4043.36, 88.29, 9516.62, -4039.17, 86.19, 9528.68],
        [-4043.36, 88.29, 9516.62, -4048.07, 86.19, 9520.33, -4039.17, 86.19, 9528.68]
      ]
    }],
    outline: [[-4032.27, 9520.34], [-4040.09, 9513.01], [-4046.67, 9520.28], [-4039.2, 9527.29]],
    doors: [
      { on: [[-4046.67, 9520.28], [-4039.2, 9527.29]], s: 5.12, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-4032.27, 9520.34], [-4040.09, 9513.01]], s: 5.36, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The joinery (Schreinerei in the register, two storeys) at Hauptstrasse 48, a long workshop under a saddle roof
    // (ridge 87.5; batch 1 of 11/1722/921, 289 m²) on a slope falling 4 m across it. No photograph shows it for sure (the
    // web search for the joinery of Monstein found its van only): a rendered ground floor with windows under larch boards
    // and a wide workshop door are guessed.
    id: 'w314193174', name: 'the joinery at Hauptstrasse 48',
    exclude: [{ x: -4036.2, z: 9556.9, r: 3 }],
    floor: 72.34, storey: 2.93, base: 71.29, colour: C.offWhite, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 75.27, colour: C.larch },
    winUpTo: 75.27,
    parts: [
      { ring: [[-4038.58, 9544.51], [-4023.96, 9560.07], [-4033.82, 9569.34], [-4048.44, 9553.77]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-4026.98, 87.55, 9563.94, -4027.5, 87.55, 9563.4, -4033.85, 84.13, 9570.4],
        [-4042.63, 87.55, 9547.28, -4049.5, 84.13, 9553.73, -4042.12, 87.55, 9547.83],
        [-4042.12, 87.55, 9547.83, -4049.5, 84.13, 9553.73, -4041.93, 87.55, 9548.03],
        [-4049.5, 84.13, 9553.73, -4033.85, 84.13, 9570.4, -4041.93, 87.55, 9548.03],
        [-4033.85, 84.13, 9570.4, -4027.5, 87.55, 9563.4, -4041.93, 87.55, 9548.03],
        [-4042.63, 87.55, 9547.28, -4042.12, 87.55, 9547.83, -4038.55, 85.56, 9543.45],
        [-4042.12, 87.55, 9547.83, -4041.93, 87.55, 9548.03, -4038.55, 85.56, 9543.45],
        [-4038.55, 85.56, 9543.45, -4041.93, 87.55, 9548.03, -4022.9, 85.56, 9560.11],
        [-4041.93, 87.55, 9548.03, -4027.5, 87.55, 9563.4, -4022.9, 85.56, 9560.11],
        [-4027.5, 87.55, 9563.4, -4026.98, 87.55, 9563.94, -4022.9, 85.56, 9560.11]
      ]
    }],
    outline: [[-4038.58, 9544.51], [-4023.96, 9560.07], [-4033.82, 9569.34], [-4048.44, 9553.77]],
    doors: [
      { on: [[-4023.96, 9560.07], [-4038.58, 9544.51]], s: 17.08, w: 1.1, colour: [0.22, 0.11, 0.05] },
      { on: [[-4023.96, 9560.07], [-4038.58, 9544.51]], s: 7.47, w: 3.2, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // The Mengahus at Hauptstrasse 23 (two storeys in the register; a guest house) under a saddle roof (ridge 90.2;
    // batches 11 and 4 of 11/1723/922, 95 m²) with a small annex up the slope. Two photographs found by the web search for
    // the Mengahus (fairly sure: the guest house's own, the village fountain before its gable, which stands 7 m west of
    // the house here) show its gable: dark logs over a white rendered ground floor, two rows of windows with green
    // shutters, a small window in the gable, a balcony on its side. The other sides are guessed.
    id: 'w314192805', name: 'the Mengahus',
    exclude: [{ x: -4029.4, z: 9527.2, r: 3 }, { x: -4024.8, z: 9520.3, r: 3 }],
    floor: 76.47, storey: 3.1, base: 75.42, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 79.57, colour: C.logs },
    parts: [
      { ring: [[-4023.01, 9523.75], [-4031.03, 9534.27], [-4035.78, 9530.65], [-4027.75, 9520.13]], roof: 0 },
      { ring: [[-4027.38, 9520.41], [-4025.35, 9517.77], [-4021.61, 9520.64], [-4023.64, 9523.27]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4024.84, 87.56, 9521.09, -4025.45, 87.56, 9521.88, -4021.61, 85.68, 9523.56],
        [-4025.45, 87.56, 9521.88, -4033.47, 87.56, 9532.41, -4021.61, 85.68, 9523.56],
        [-4021.61, 85.68, 9523.56, -4033.47, 87.56, 9532.41, -4030.84, 85.68, 9535.67],
        [-4030.84, 85.68, 9535.67, -4033.47, 87.56, 9532.41, -4034.08, 87.56, 9533.21],
        [-4034.08, 87.56, 9533.21, -4033.47, 87.56, 9532.41, -4037.18, 85.68, 9530.84],
        [-4037.18, 85.68, 9530.84, -4033.47, 87.56, 9532.41, -4027.94, 85.68, 9518.73],
        [-4033.47, 87.56, 9532.41, -4025.45, 87.56, 9521.88, -4027.94, 85.68, 9518.73],
        [-4025.45, 87.56, 9521.88, -4024.84, 87.56, 9521.09, -4027.94, 85.68, 9518.73]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-4028.58, 90.24, 9521.21, -4027.75, 89.97, 9520.13, -4028.55, 90.23, 9521.12],
        [-4027.75, 89.97, 9520.13, -4025.44, 89.21, 9517.07, -4028.55, 90.23, 9521.12],
        [-4023.24, 89.97, 9523.57, -4020.91, 89.21, 9520.55, -4023.64, 89.97, 9523.27],
        [-4020.91, 89.21, 9520.55, -4025.44, 89.21, 9517.07, -4023.64, 89.97, 9523.27],
        [-4023.64, 89.97, 9523.27, -4025.44, 89.21, 9517.07, -4027.38, 89.97, 9520.41],
        [-4027.38, 89.97, 9520.41, -4025.44, 89.21, 9517.07, -4027.75, 89.97, 9520.13]
      ]
    }],
    outline: [[-4027.75, 9520.13], [-4035.78, 9530.65], [-4031.03, 9534.27], [-4023.01, 9523.75], [-4023.64, 9523.27], [-4021.61, 9520.64], [-4025.35, 9517.77], [-4027.38, 9520.41]],
    balconies: [
      { on: [[-4035.78, 9530.65], [-4031.03, 9534.27]], s0: 0.5, s1: 5.25, floors: [79.57, 82.67], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-4035.78, 9530.65], [-4031.03, 9534.27]], s: 2.99, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4028.79, 9524.79, 88.46]]
  },
  {
    // A small barn of 1900 at Hauptstrasse 48.2 (ridge 85.9; batch 14 of 11/1723/922, 33 m²). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a hay door
    // are guessed after the barns of Monstein (dark boards over a rubble foot, a hay door).
    id: 'w314193175', name: 'the barn at Hauptstrasse 48.2',
    exclude: [{ x: -4022.8, z: 9547.9, r: 3 }],
    floor: 77, storey: 2.65, base: 75.95, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 79.65, colour: C.barn },
    winUpTo: 79.65,
    parts: [
      { ring: [[-4018.82, 9547.15], [-4023.65, 9544.03], [-4026.79, 9548.67], [-4021.85, 9551.86]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4020.18, 85.93, 9549.27, -4025.06, 85.93, 9546.12, -4021.63, 84.3, 9552.89],
        [-4021.63, 84.3, 9552.89, -4025.06, 85.93, 9546.12, -4027.85, 84.3, 9548.89],
        [-4027.85, 84.3, 9548.89, -4025.06, 85.93, 9546.12, -4025.69, 85.93, 9545.72],
        [-4025.69, 85.93, 9545.72, -4025.06, 85.93, 9546.12, -4023.85, 84.31, 9543.01],
        [-4025.06, 85.93, 9546.12, -4020.18, 85.93, 9549.27, -4023.85, 84.31, 9543.01],
        [-4023.85, 84.31, 9543.01, -4020.18, 85.93, 9549.27, -4017.78, 84.31, 9546.93],
        [-4017.78, 84.31, 9546.93, -4020.18, 85.93, 9549.27, -4019.55, 85.93, 9549.68],
        [-4020.18, 85.93, 9549.27, -4021.63, 84.3, 9552.89, -4019.55, 85.93, 9549.68]
      ]
    }],
    outline: [[-4018.82, 9547.15], [-4023.65, 9544.03], [-4026.79, 9548.67], [-4021.85, 9551.86]],
    doors: [
      { on: [[-4018.82, 9547.15], [-4023.65, 9544.03]], s: 2.88, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn west of the house at Hauptstrasse 50, with no entry of its own in the register (ridge 82.6; batch 9 of
    // 11/1723/921, 75 m²), against the new house's west wall. No photograph shows it (Mapillary has no views here; no web
    // search for an unnamed building): dark boards over a rubble foot and a hay door are guessed after the barns of
    // Monstein (dark boards over a rubble foot, a hay door).
    id: 'w1531632013', name: 'the barn beside Hauptstrasse 50',
    exclude: [{ x: -4018.9, z: 9575, r: 3 }],
    floor: 74.06, storey: 3.24, base: 73.01, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 77.3, colour: C.barn },
    winUpTo: 77.3,
    parts: [
      { ring: [[-4015.02, 9579.75], [-4023.67, 9578.86], [-4022.79, 9570.29], [-4014.13, 9571.18]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4014.36, 80.91, 9573.4, -4014.13, 80.91, 9571.18, -4014.45, 80.94, 9573.4],
        [-4014.13, 80.91, 9571.18, -4018.36, 82.57, 9570.75, -4014.45, 80.94, 9573.4],
        [-4014.95, 80.91, 9579.12, -4015.04, 80.94, 9579.11, -4015.02, 80.91, 9579.76],
        [-4015.02, 80.91, 9579.76, -4015.04, 80.94, 9579.11, -4019.25, 82.57, 9579.32],
        [-4015.04, 80.94, 9579.11, -4014.45, 80.94, 9573.4, -4019.25, 82.57, 9579.32],
        [-4014.45, 80.94, 9573.4, -4018.36, 82.57, 9570.75, -4019.25, 82.57, 9579.32],
        [-4018.36, 82.57, 9570.75, -4022.79, 80.91, 9570.29, -4019.25, 82.57, 9579.32],
        [-4019.25, 82.57, 9579.32, -4022.79, 80.91, 9570.29, -4023.67, 80.91, 9578.86]
      ]
    }],
    outline: [[-4015.02, 9579.75], [-4023.67, 9578.86], [-4022.79, 9570.29], [-4014.13, 9571.18]],
    doors: [
      { on: [[-4014.13, 9571.18], [-4022.79, 9570.29]], s: 4.35, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A small house of 2016 at Hauptstrasse 25a (Studios in the register, two storeys) under a saddle roof (ridge 86.7;
    // batch 12 of 11/1723/922, 44 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): white render under larch boards and dark frames are guessed.
    id: 'w314193177', name: 'the studios at Hauptstrasse 25a',
    exclude: [{ x: -4016, z: 9538.1, r: 3 }],
    floor: 77.13, storey: 2.65, base: 76.08, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 79.78, colour: C.freshLarch },
    parts: [
      { ring: [[-4015.38, 9542.68], [-4011.39, 9536.93], [-4017.06, 9533.54], [-4020.76, 9538.86]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-4013.9, 86.67, 9534.55, -4014.33, 86.67, 9535.17, -4010.31, 85.34, 9536.69],
        [-4010.31, 85.34, 9536.69, -4014.33, 86.67, 9535.17, -4015.2, 85.34, 9543.73],
        [-4014.33, 86.67, 9535.17, -4018.17, 86.67, 9540.7, -4015.2, 85.34, 9543.73],
        [-4015.2, 85.34, 9543.73, -4018.17, 86.67, 9540.7, -4018.59, 86.67, 9541.32],
        [-4018.59, 86.67, 9541.32, -4018.17, 86.67, 9540.7, -4021.8, 85.12, 9539.05],
        [-4021.8, 85.12, 9539.05, -4018.17, 86.67, 9540.7, -4017.28, 85.12, 9532.53],
        [-4018.17, 86.67, 9540.7, -4014.33, 86.67, 9535.17, -4017.28, 85.12, 9532.53],
        [-4014.33, 86.67, 9535.17, -4013.9, 86.67, 9534.55, -4017.28, 85.12, 9532.53]
      ]
    }],
    outline: [[-4015.38, 9542.68], [-4011.39, 9536.93], [-4017.06, 9533.54], [-4020.76, 9538.86]],
    doors: [
      { on: [[-4020.76, 9538.86], [-4015.38, 9542.68]], s: 3.3, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4016.28, 9536.41, 87.57]]
  },
  {
    // A stable of 1930 at Hauptstrasse 48.1 (Stall in the register, one storey; ridge 86.6; batch 11 of 11/1723/921, 48
    // m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a
    // rubble foot and a stable door are guessed after the barns of Monstein (dark boards over a rubble foot, a hay door).
    id: 'w314193178', name: 'the stable at Hauptstrasse 48.1',
    exclude: [{ x: -4015.2, z: 9554.2, r: 3 }],
    floor: 76.85, storey: 2.73, base: 75.8, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 79.58, colour: C.barn },
    winUpTo: 79.58,
    parts: [
      { ring: [[-4015.02, 9549.27], [-4020.01, 9555.2], [-4015.24, 9559.22], [-4010.41, 9553.52]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4017.89, 86.64, 9556.98, -4017.53, 86.48, 9557.29, -4012.98, 86.64, 9551.15],
        [-4017.53, 86.48, 9557.29, -4011.15, 85.44, 9554.4, -4012.98, 86.64, 9551.15],
        [-4012.98, 86.64, 9551.15, -4011.15, 85.44, 9554.4, -4012.34, 86.64, 9550.39],
        [-4012.34, 86.64, 9550.39, -4011.15, 85.44, 9554.4, -4009.03, 85.1, 9553.43],
        [-4009.03, 85.1, 9553.43, -4011.15, 85.44, 9554.4, -4015.12, 85.02, 9560.63],
        [-4011.15, 85.44, 9554.4, -4017.53, 86.48, 9557.29, -4015.12, 85.02, 9560.63],
        [-4015.12, 85.02, 9560.63, -4017.53, 86.48, 9557.29, -4018.54, 86.64, 9557.75],
        [-4017.53, 86.48, 9557.29, -4017.89, 86.64, 9556.98, -4018.54, 86.64, 9557.75],
        [-4018.54, 86.64, 9557.75, -4017.89, 86.64, 9556.98, -4021.42, 85.1, 9555.32],
        [-4012.34, 86.64, 9550.39, -4015.11, 85.1, 9547.83, -4012.98, 86.64, 9551.15],
        [-4015.11, 85.1, 9547.83, -4021.42, 85.1, 9555.32, -4012.98, 86.64, 9551.15],
        [-4021.42, 85.1, 9555.32, -4017.89, 86.64, 9556.98, -4012.98, 86.64, 9551.15]
      ]
    }],
    outline: [[-4015.02, 9549.27], [-4020.01, 9555.2], [-4015.24, 9559.22], [-4010.41, 9553.52]],
    doors: [
      { on: [[-4010.41, 9553.52], [-4015.02, 9549.27]], s: 3.14, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-4015.02, 9549.27], [-4020.01, 9555.2]], s: 3.88, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of 2018 at Hauptstrasse 50 (Einfamilienhaus in the register, two storeys) under a saddle roof (ridge 87.3;
    // batch 4 of 11/1723/921, 147 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): white render under larch boards, dark frames and a timber balcony to the valley are guessed.
    id: 'w965237053', name: 'the house at Hauptstrasse 50',
    exclude: [{ x: -4008.1, z: 9580.6, r: 3 }],
    floor: 75.16, storey: 2.85, base: 74.11, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 78.01, colour: C.freshLarch },
    parts: [
      { ring: [[-4001.45, 9574.74], [-4002.04, 9580.46], [-4004.07, 9580.25], [-4004.86, 9587.92], [-4014.15, 9586.96], [-4013.36, 9579.29], [-4015.04, 9579.11], [-4014.45, 9573.4]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-4015.34, 83.6, 9572.3, -4008.27, 87.32, 9574.04, -4008.16, 87.32, 9573.04],
        [-4008.16, 87.32, 9573.04, -4008.27, 87.32, 9574.04, -4000.35, 83.6, 9573.85],
        [-4001.15, 83.6, 9581.56, -4000.35, 83.6, 9573.85, -4003.18, 84.57, 9581.35],
        [-4000.35, 83.6, 9573.85, -4008.27, 87.32, 9574.04, -4003.18, 84.57, 9581.35],
        [-4008.27, 87.32, 9574.04, -4009.65, 87.32, 9587.42, -4003.18, 84.57, 9581.35],
        [-4003.18, 84.57, 9581.35, -4009.65, 87.32, 9587.42, -4003.97, 84.57, 9589.02],
        [-4003.97, 84.57, 9589.02, -4009.65, 87.32, 9587.42, -4009.76, 87.32, 9588.42],
        [-4009.76, 87.32, 9588.42, -4009.65, 87.32, 9587.42, -4015.25, 84.47, 9587.85],
        [-4015.25, 84.47, 9587.85, -4009.65, 87.32, 9587.42, -4014.46, 84.47, 9580.18],
        [-4009.65, 87.32, 9587.42, -4008.27, 87.32, 9574.04, -4014.46, 84.47, 9580.18],
        [-4008.27, 87.32, 9574.04, -4015.34, 83.6, 9572.3, -4014.46, 84.47, 9580.18],
        [-4014.46, 84.47, 9580.18, -4015.34, 83.6, 9572.3, -4016.14, 83.6, 9580.01]
      ]
    }],
    outline: [[-4001.45, 9574.74], [-4002.04, 9580.46], [-4004.07, 9580.25], [-4004.86, 9587.92], [-4014.15, 9586.96], [-4013.36, 9579.29], [-4015.04, 9579.11], [-4014.45, 9573.4]],
    balconies: [
      { on: [[-4014.45, 9573.4], [-4015.04, 9579.11]], s0: 0.5, s1: 5, floors: [78.01, 80.86], depth: 1.3, rail: 'timber' },
      { on: [[-4013.36, 9579.29], [-4014.15, 9586.96]], s0: 0.5, s1: 7, floors: [78.01, 80.86], depth: 1.3, rail: 'timber' },
      { on: [[-4014.15, 9586.96], [-4004.86, 9587.92]], s0: 0.5, s1: 8.75, floors: [78.01, 80.86], depth: 1.3, rail: 'timber' },
      { on: [[-4014.15, 9586.96], [-4004.86, 9587.92]], s0: 2.5, s1: 6.75, floors: [83.71], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-4004.86, 9587.92], [-4004.07, 9580.25]], s: 3.86, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4009.62, 9578.33, 88.22]]
  },
  {
    // The big stable of 1991 at Chäscher 4.1 with its two annexes (ridge 101.3; batches 18 and 17 and 16 of 11/1723/922,
    // 401 m²), on a slope falling 6 m across it. No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): a concrete foot with a row of small windows under larch boards and a hay door are guessed.
    id: 'w314193168', name: 'the stable at Chäscher 4.1',
    exclude: [{ x: -4006.5, z: 9479, r: 3 }, { x: -4011.7, z: 9488.4, r: 3 }, { x: -4020, z: 9480.2, r: 3 }],
    floor: 84.17, storey: 2.65, base: 83.12, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 86.82, colour: C.larch },
    winUpTo: 86.82,
    parts: [
      { ring: [[-4011.02, 9476.24], [-4007.81, 9473.09], [-3998.87, 9482.17], [-4002.07, 9485.32]], roof: 0 },
      { ring: [[-3999.49, 9487.95], [-4012.46, 9500.72], [-4024.02, 9488.98], [-4011.05, 9476.21]], roof: 1 },
      { ring: [[-4020.15, 9485.18], [-4024.46, 9480.8], [-4019.33, 9475.74], [-4015.02, 9480.12]], roof: 2 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-4007.81, 98.08, 9472.38, -4005.96, 98.97, 9474.97, -4005.6, 98.97, 9474.62],
        [-4005.96, 98.97, 9474.97, -4002.15, 101.26, 9478.84, -4005.6, 98.97, 9474.62],
        [-4005.6, 98.97, 9474.62, -4002.15, 101.26, 9478.84, -4001.79, 101.26, 9478.49],
        [-4001.79, 101.26, 9478.49, -4002.15, 101.26, 9478.84, -3998.16, 99.22, 9482.18],
        [-4001.72, 99.22, 9485.68, -3998.16, 99.22, 9482.18, -4002.07, 99.42, 9485.32],
        [-3998.16, 99.22, 9482.18, -4002.15, 101.26, 9478.84, -4002.07, 99.42, 9485.32],
        [-4002.07, 99.42, 9485.32, -4002.15, 101.26, 9478.84, -4005.35, 101.26, 9481.99],
        [-4005.35, 101.26, 9481.99, -4002.15, 101.26, 9478.84, -4009.16, 98.97, 9478.12],
        [-4002.15, 101.26, 9478.84, -4005.96, 98.97, 9474.97, -4009.16, 98.97, 9478.12],
        [-4009.16, 98.97, 9478.12, -4005.96, 98.97, 9474.97, -4011.02, 98.22, 9476.24],
        [-4005.96, 98.97, 9474.97, -4007.81, 98.08, 9472.38, -4011.02, 98.22, 9476.24],
        [-4011.02, 98.22, 9476.24, -4007.81, 98.08, 9472.38, -4011.05, 98.21, 9476.21],
        [-4014.43, 98.21, 9479.54, -4011.05, 98.21, 9476.21, -4014.75, 98.08, 9479.21],
        [-4011.05, 98.21, 9476.21, -4007.81, 98.08, 9472.38, -4014.75, 98.08, 9479.21]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-4018.22, 98.64, 9494.87, -4005.25, 98.64, 9482.09, -4011.04, 94.56, 9474.8],
        [-4011.04, 94.56, 9474.8, -4005.25, 98.64, 9482.09, -4004.54, 98.64, 9481.39],
        [-4004.54, 98.64, 9481.39, -4005.25, 98.64, 9482.09, -3998.08, 94.56, 9487.96],
        [-4005.25, 98.64, 9482.09, -4018.22, 98.64, 9494.87, -3998.08, 94.56, 9487.96],
        [-3998.08, 94.56, 9487.96, -4018.22, 98.64, 9494.87, -4012.47, 94.56, 9502.13],
        [-4012.47, 94.56, 9502.13, -4018.22, 98.64, 9494.87, -4018.93, 98.64, 9495.57],
        [-4018.93, 98.64, 9495.57, -4018.22, 98.64, 9494.87, -4025.43, 94.56, 9488.97],
        [-4018.22, 98.64, 9494.87, -4011.04, 94.56, 9474.8, -4025.43, 94.56, 9488.97]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-4020.69, 95.13, 9485.7, -4020.15, 95.13, 9485.18, -4025.52, 92.09, 9480.79],
        [-4025.52, 92.09, 9480.79, -4020.15, 95.13, 9485.18, -4019.32, 92.09, 9474.68],
        [-4020.15, 95.13, 9485.18, -4015.02, 95.13, 9480.12, -4019.32, 92.09, 9474.68],
        [-4015.02, 95.13, 9480.12, -4014.48, 95.13, 9479.59, -4019.32, 92.09, 9474.68]
      ]
    }],
    outline: [[-4011.05, 9476.21], [-4015.02, 9480.12], [-4019.33, 9475.74], [-4024.46, 9480.8], [-4020.16, 9485.17], [-4024.02, 9488.98], [-4012.46, 9500.72], [-3999.49, 9487.95], [-4002.07, 9485.32], [-3998.87, 9482.17], [-4007.81, 9473.09], [-4011.02, 9476.24]],
    doors: [
      { on: [[-4002.07, 9485.32], [-3998.87, 9482.17]], s: 2.25, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-4012.46, 9500.72], [-3999.49, 9487.95]], s: 9.1, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A shed of 2016 at Chäscher 3.1 (ridge 92.8; batch 6 of 11/1723/922, 39 m²). No photograph shows it (Mapillary has no
    // views here; no web search for an unnamed building): a concrete foot under larch boards and a garage door are
    // guessed.
    id: 'w965237047', name: 'the shed at Chäscher 3.1',
    exclude: [{ x: -4006.6, z: 9527, r: 3 }],
    floor: 83.46, storey: 2.65, base: 82.41, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 86.11, colour: C.larch },
    winUpTo: 86.11,
    parts: [
      { ring: [[-4006.33, 9531.41], [-4002.19, 9527.14], [-4006.88, 9522.59], [-4011.02, 9526.86]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-4001.83, 91.46, 9527.14, -4004.7, 92.8, 9524.71, -4006.33, 91.46, 9531.77],
        [-4004.7, 92.8, 9524.71, -4008.84, 92.8, 9528.98, -4006.33, 91.46, 9531.77],
        [-4006.33, 91.46, 9531.77, -4008.84, 92.8, 9528.98, -4009.01, 92.8, 9529.16],
        [-4009.01, 92.8, 9529.16, -4008.84, 92.8, 9528.98, -4011.37, 91.46, 9526.87],
        [-4011.37, 91.46, 9526.87, -4008.84, 92.8, 9528.98, -4006.88, 91.46, 9522.24],
        [-4008.84, 92.8, 9528.98, -4004.7, 92.8, 9524.71, -4006.88, 91.46, 9522.24],
        [-4006.88, 91.46, 9522.24, -4004.7, 92.8, 9524.71, -4004.52, 92.8, 9524.53],
        [-4004.7, 92.8, 9524.71, -4001.83, 91.46, 9527.14, -4004.52, 92.8, 9524.53]
      ]
    }],
    outline: [[-4006.33, 9531.41], [-4002.19, 9527.14], [-4006.88, 9522.59], [-4011.02, 9526.86]],
    doors: [
      { on: [[-4002.19, 9527.14], [-4006.88, 9522.59]], s: 3.27, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // A house of 2016 at Chäscher 3 (Wohnhaus in the register, three storeys) under a saddle roof (ridge 90.9; batch 2 of
    // 11/1723/922, 103 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // white render under larch boards, dark frames and a timber balcony to the valley are guessed.
    id: 'w965237048', name: 'the house at Chäscher 3',
    exclude: [{ x: -4006, z: 9540.5, r: 3 }],
    floor: 77.35, storey: 2.83, base: 76.3, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 80.18, colour: C.freshLarch },
    parts: [
      { ring: [[-3998.74, 9537.9], [-4004.58, 9532.92], [-4013.3, 9543.14], [-4007.46, 9548.13]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-4004.7, 88.62, 9531.51, -4002.02, 90.9, 9535.1, -4001.37, 90.9, 9534.34],
        [-4001.37, 90.9, 9534.34, -4002.02, 90.9, 9535.1, -3997.33, 88.62, 9537.79],
        [-4002.02, 90.9, 9535.1, -4010.74, 90.9, 9545.33, -3997.33, 88.62, 9537.79],
        [-3997.33, 88.62, 9537.79, -4010.74, 90.9, 9545.33, -4007.34, 88.62, 9549.54],
        [-4007.34, 88.62, 9549.54, -4010.74, 90.9, 9545.33, -4011.39, 90.9, 9546.09],
        [-4011.39, 90.9, 9546.09, -4010.74, 90.9, 9545.33, -4014.71, 88.62, 9543.26],
        [-4010.74, 90.9, 9545.33, -4002.02, 90.9, 9535.1, -4014.71, 88.62, 9543.26],
        [-4002.02, 90.9, 9535.1, -4004.7, 88.62, 9531.51, -4014.71, 88.62, 9543.26]
      ]
    }],
    outline: [[-3998.74, 9537.9], [-4004.58, 9532.92], [-4013.3, 9543.14], [-4007.46, 9548.13]],
    balconies: [
      { on: [[-4013.3, 9543.14], [-4007.46, 9548.13]], s0: 0.5, s1: 7, floors: [80.18, 83.01, 85.84], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-4013.3, 9543.14], [-4007.46, 9548.13]], s: 3.84, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4005.56, 9537.87, 91.8]]
  },
  {
    // The Restaurant Veltlinerstübli at Hauptstrasse 25 (1900 in the register, three storeys) under a saddle roof (ridge
    // 89.3; batches 9 and 8 of 11/1723/922, 123 m²). Five photographs found by the web search for the Veltlinerstübli
    // (sure: the inn's own, its name sign by the door) show its long front to the road and its gable: dark weathered logs
    // over a low whitewashed stone ground floor, three rows of windows with green shutters, a long carved balcony with
    // flowers on the upper storey, a roof of grey slabs. The back is guessed.
    id: 'w314193181', name: 'the Veltlinerstübli',
    exclude: [{ x: -4000.6, z: 9550.9, r: 3 }, { x: -3991.5, z: 9549.9, r: 3 }],
    floor: 77.64, storey: 3.25, base: 76.59, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 80.89, colour: C.logs },
    parts: [
      { ring: [[-3994.5, 9552.31], [-4000.7, 9557.87], [-4006.82, 9551.04], [-3999, 9544.03], [-3993.73, 9549.92]], roof: 0 },
      { ring: [[-3994.53, 9549.03], [-3991.28, 9546.11], [-3988.31, 9549.43], [-3993.18, 9553.79], [-3995.35, 9551.36]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4004.01, 89.26, 9554.18, -3996.19, 89.26, 9547.17, -3998.92, 87.45, 9542.62],
        [-3998.92, 87.45, 9542.62, -3996.19, 89.26, 9547.17, -3995.45, 89.26, 9546.5],
        [-3995.45, 89.26, 9546.5, -3996.19, 89.26, 9547.17, -3992.98, 88.14, 9549.26],
        [-3992.98, 88.14, 9549.26, -3996.19, 89.26, 9547.17, -3993.72, 88.14, 9549.92],
        [-3993.72, 88.14, 9549.92, -3996.19, 89.26, 9547.17, -3995.35, 88.14, 9551.36],
        [-3996.19, 89.26, 9547.17, -4004.01, 89.26, 9554.18, -3995.35, 88.14, 9551.36],
        [-3993.83, 87.45, 9553.06, -3994.5, 87.76, 9552.31, -4000.78, 87.45, 9559.28],
        [-3994.5, 87.76, 9552.31, -3995.35, 88.14, 9551.36, -4000.78, 87.45, 9559.28],
        [-3995.35, 88.14, 9551.36, -4004.01, 89.26, 9554.18, -4000.78, 87.45, 9559.28],
        [-4000.78, 87.45, 9559.28, -4004.01, 89.26, 9554.18, -4004.76, 89.26, 9554.84],
        [-4004.76, 89.26, 9554.84, -4004.01, 89.26, 9554.18, -4008.23, 87.45, 9550.96],
        [-4004.01, 89.26, 9554.18, -3998.92, 87.45, 9542.62, -4008.23, 87.45, 9550.96]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3989.73, 89.01, 9546.34, -3990.48, 89.01, 9547.01, -3986.9, 88.1, 9549.5],
        [-3996.09, 89.01, 9552.03, -3993.25, 88.1, 9555.2, -3995.35, 89.01, 9551.36],
        [-3995.35, 89.01, 9551.36, -3993.25, 88.1, 9555.2, -3993.72, 89.01, 9549.92],
        [-3993.25, 88.1, 9555.2, -3986.9, 88.1, 9549.5, -3993.72, 89.01, 9549.92],
        [-3986.9, 88.1, 9549.5, -3990.48, 89.01, 9547.01, -3993.72, 89.01, 9549.92],
        [-3991.2, 88.84, 9544.7, -3990.48, 89.01, 9547.01, -3989.73, 89.01, 9546.34],
        [-3993.72, 89.01, 9549.92, -3990.48, 89.01, 9547.01, -3993.73, 89.01, 9549.92],
        [-3993.73, 89.01, 9549.92, -3990.48, 89.01, 9547.01, -3994.53, 88.92, 9549.03],
        [-3994.53, 88.92, 9549.03, -3990.48, 89.01, 9547.01, -3995.2, 88.84, 9548.28],
        [-3990.48, 89.01, 9547.01, -3991.2, 88.84, 9544.7, -3995.2, 88.84, 9548.28]
      ]
    }],
    outline: [[-3994.53, 9549.03], [-3999, 9544.03], [-4006.82, 9551.04], [-4000.7, 9557.87], [-3994.5, 9552.31], [-3993.18, 9553.79], [-3988.31, 9549.43], [-3991.28, 9546.11]],
    balconies: [
      { on: [[-4006.82, 9551.04], [-4000.7, 9557.87]], s0: 0.5, s1: 8.5, floors: [80.89, 84.14], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3995.35, 9551.36], [-3993.18, 9553.79]], s: 1.63, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3999.31, 9548.75, 90.16]]
  },
  {
    // A house of 1988 at Chäscher 4 (three storeys in the register) under a saddle roof (ridge 95.9; batches 10 and 3 of
    // 11/1723/922, 165 m²), a low annex before it. No photograph shows it (Mapillary has no views here; no web search for
    // an unnamed building): white render under a storey of larch, brown shutters and a timber balcony to the valley are
    // guessed.
    id: 'w314193169', name: 'the house at Chäscher 4',
    exclude: [{ x: -3993.9, z: 9510.2, r: 3 }, { x: -3993.3, z: 9516.1, r: 3 }],
    floor: 83.86, storey: 3.08, base: 82.81, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 90.02, colour: C.larch },
    parts: [
      { ring: [[-4002.72, 9511.13], [-3995.38, 9519.06], [-3985.19, 9509.19], [-3992.6, 9501.32]], roof: 0 },
      { ring: [[-3992.69, 9513.2], [-3991.1, 9514.92], [-3994.66, 9518.36], [-3996.46, 9516.41]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3996.46, 94.65, 9516.41, -3996.16, 95.57, 9513.26, -3999.09, 95.9, 9515.06],
        [-3996.16, 95.57, 9513.26, -3995.79, 95.57, 9512.9, -3999.09, 95.9, 9515.06],
        [-3999.09, 95.9, 9515.06, -3995.79, 95.57, 9512.9, -3988.93, 95.9, 9505.21],
        [-3995.79, 95.57, 9512.9, -3992.69, 94.52, 9513.2, -3988.93, 95.9, 9505.21],
        [-3988.4, 95.9, 9504.69, -3988.93, 95.9, 9505.21, -3984.14, 93.14, 9509.21],
        [-3988.93, 95.9, 9505.21, -3992.69, 94.52, 9513.2, -3984.14, 93.14, 9509.21],
        [-3992.69, 94.52, 9513.2, -3991.1, 93.47, 9514.92, -3984.14, 93.14, 9509.21],
        [-3984.14, 93.14, 9509.21, -3991.1, 93.47, 9514.92, -3995.41, 93.14, 9520.14],
        [-3991.1, 93.47, 9514.92, -3994.66, 93.47, 9518.36, -3995.41, 93.14, 9520.14],
        [-3994.66, 93.47, 9518.36, -3996.46, 94.65, 9516.41, -3995.41, 93.14, 9520.14],
        [-3995.41, 93.14, 9520.14, -3996.46, 94.65, 9516.41, -3999.63, 95.9, 9515.58],
        [-3996.46, 94.65, 9516.41, -3999.09, 95.9, 9515.06, -3999.63, 95.9, 9515.58],
        [-3999.63, 95.9, 9515.58, -3999.09, 95.9, 9515.06, -4003.77, 93.14, 9511.1],
        [-3999.09, 95.9, 9515.06, -3988.93, 95.9, 9505.21, -4003.77, 93.14, 9511.1],
        [-4003.77, 93.14, 9511.1, -3988.93, 95.9, 9505.21, -3992.57, 93.14, 9500.25],
        [-3988.93, 95.9, 9505.21, -3988.4, 95.9, 9504.69, -3992.57, 93.14, 9500.25]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3996.55, 84.63, 9517.42, -3992.75, 85.95, 9516.52, -3996.46, 84.92, 9516.41],
        [-3996.46, 84.92, 9516.41, -3992.75, 85.95, 9516.52, -3996.16, 85.84, 9513.26],
        [-3992.75, 85.95, 9516.52, -3995.95, 85.95, 9513.06, -3996.16, 85.84, 9513.26],
        [-3996.16, 85.84, 9513.26, -3995.95, 85.95, 9513.06, -3996.12, 85.95, 9512.87],
        [-3996.12, 85.95, 9512.87, -3995.95, 85.95, 9513.06, -3995.79, 85.84, 9512.9],
        [-3995.95, 85.95, 9513.06, -3992.75, 85.95, 9516.52, -3995.79, 85.84, 9512.9],
        [-3995.79, 85.84, 9512.9, -3992.75, 85.95, 9516.52, -3992.69, 84.78, 9513.2],
        [-3992.69, 84.78, 9513.2, -3992.75, 85.95, 9516.52, -3991.57, 84.4, 9513.3],
        [-3991.57, 84.4, 9513.3, -3992.75, 85.95, 9516.52, -3990.06, 84.4, 9514.95],
        [-3990.06, 84.4, 9514.95, -3992.75, 85.95, 9516.52, -3992.24, 85.95, 9517.07],
        [-3992.24, 85.95, 9517.07, -3992.75, 85.95, 9516.52, -3994.69, 84.63, 9519.43],
        [-3992.75, 85.95, 9516.52, -3996.55, 84.63, 9517.42, -3994.69, 84.63, 9519.43]
      ]
    }],
    steps: [
      [-3995.95, 85.95, 9513.06, -3995.79, 85.83, 9512.9, -3996.16, 85.83, 9513.26]
    ],
    outline: [[-4002.72, 9511.13], [-3995.38, 9519.06], [-3985.19, 9509.19], [-3992.6, 9501.32]],
    balconies: [
      { on: [[-4002.72, 9511.13], [-3995.38, 9519.06]], s0: 0.5, s1: 10.25, floors: [86.94, 90.02], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-4002.72, 9511.13], [-3995.38, 9519.06]], s: 5.4, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3992.96, 9507.86, 96.8]]
  },
  {
    // A shed of 2006 at Chäscher 1.1 (ridge 87.1; batch 13 of 11/1723/921, 41 m²). No photograph shows it (Mapillary has
    // no views here; no web search for an unnamed building): a concrete foot under larch boards and a wide door are
    // guessed.
    id: 'w314193182', name: 'the shed at Chäscher 1.1',
    exclude: [{ x: -3986.9, z: 9567.5, r: 3 }],
    floor: 78.55, storey: 2.65, base: 77.5, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 81.2, colour: C.larch },
    winUpTo: 81.2,
    parts: [
      { ring: [[-3986.18, 9571.98], [-3982.5, 9566.37], [-3987.62, 9563.07], [-3991.33, 9568.69]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3988.86, 87.12, 9570.86, -3988.58, 87.12, 9570.44, -3992.02, 86.09, 9568.84],
        [-3992.02, 86.09, 9568.84, -3988.58, 87.12, 9570.44, -3987.78, 86.09, 9562.37],
        [-3988.58, 87.12, 9570.44, -3984.9, 87.12, 9564.82, -3987.78, 86.09, 9562.37],
        [-3987.78, 86.09, 9562.37, -3984.9, 87.12, 9564.82, -3984.62, 87.12, 9564.4],
        [-3984.62, 87.12, 9564.4, -3984.9, 87.12, 9564.82, -3981.8, 86.24, 9566.22],
        [-3981.8, 86.24, 9566.22, -3984.9, 87.12, 9564.82, -3986.03, 86.24, 9572.67],
        [-3984.9, 87.12, 9564.82, -3988.58, 87.12, 9570.44, -3986.03, 86.24, 9572.67],
        [-3988.58, 87.12, 9570.44, -3988.86, 87.12, 9570.86, -3986.03, 86.24, 9572.67]
      ]
    }],
    outline: [[-3986.18, 9571.98], [-3982.5, 9566.37], [-3987.62, 9563.07], [-3991.33, 9568.69]],
    doors: [
      { on: [[-3991.33, 9568.69], [-3986.18, 9571.98]], s: 3.06, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // A house at Hauptstrasse 52 (two storeys in the register) under a saddle roof (ridge 87.1; batch 1 of 11/1723/921,
    // 134 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a whitewashed
    // ground floor under dark logs, green shutters and a carved balcony are guessed after the Walser houses of Monstein
    // (dark weathered logs over a whitewashed stone ground floor, small windows with green or brown shutters, roofs of
    // grey slabs).
    id: 'w314194607', name: 'the house at Hauptstrasse 52',
    exclude: [{ x: -3974.5, z: 9597.4, r: 3 }],
    floor: 76.49, storey: 2.78, base: 75.44, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 79.27, colour: C.logs },
    parts: [
      { ring: [[-3965.95, 9596.88], [-3968.47, 9593.01], [-3971.18, 9589.66], [-3983.12, 9597], [-3977.57, 9605.19]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3967.34, 85.17, 9597.87, -3968.49, 87.12, 9592.98, -3980.2, 86.98, 9601.32],
        [-3980.2, 86.98, 9601.32, -3968.49, 87.12, 9592.98, -3980.39, 87.12, 9601.03],
        [-3980.57, 86.98, 9600.76, -3980.39, 87.12, 9601.03, -3972.69, 85.29, 9590.59],
        [-3980.39, 87.12, 9601.03, -3968.49, 87.12, 9592.98, -3972.69, 85.29, 9590.59],
        [-3972.69, 85.29, 9590.59, -3968.49, 87.12, 9592.98, -3970.95, 84.91, 9588.34],
        [-3970.95, 84.91, 9588.34, -3968.49, 87.12, 9592.98, -3967.66, 87.12, 9592.42],
        [-3968.49, 87.12, 9592.98, -3967.34, 85.17, 9597.87, -3967.66, 87.12, 9592.42],
        [-3967.66, 87.12, 9592.42, -3967.34, 85.17, 9597.87, -3964.59, 84.78, 9597.13],
        [-3964.59, 84.78, 9597.13, -3967.34, 85.17, 9597.87, -3977.83, 84.91, 9606.6],
        [-3967.34, 85.17, 9597.87, -3980.2, 86.98, 9601.32, -3977.83, 84.91, 9606.6],
        [-3977.83, 84.91, 9606.6, -3980.2, 86.98, 9601.32, -3981.22, 87.12, 9601.6],
        [-3980.2, 86.98, 9601.32, -3980.39, 87.12, 9601.03, -3981.22, 87.12, 9601.6],
        [-3980.39, 87.12, 9601.03, -3980.57, 86.98, 9600.76, -3981.22, 87.12, 9601.6],
        [-3981.22, 87.12, 9601.6, -3980.57, 86.98, 9600.76, -3984.53, 84.91, 9596.7],
        [-3980.57, 86.98, 9600.76, -3972.69, 85.29, 9590.59, -3984.53, 84.91, 9596.7],
        [-3972.69, 85.29, 9590.59, -3970.95, 84.91, 9588.34, -3984.53, 84.91, 9596.7]
      ]
    }],
    outline: [[-3965.95, 9596.88], [-3968.47, 9593.01], [-3971.18, 9589.66], [-3983.12, 9597], [-3977.57, 9605.19]],
    balconies: [
      { on: [[-3983.12, 9597], [-3977.57, 9605.19]], s0: 0.5, s1: 9.25, floors: [79.27, 82.05], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3968.47, 9593.01], [-3971.18, 9589.66]], s: 2.15, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3972.91, 9594.89, 88.02]]
  },
  {
    // A house at Furra 1 and 1.1 (two storeys in the register) under a saddle roof with a higher wing (ridge 93.7; batches
    // 10 and 5 of 11/1723/921, 171 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): a whitewashed ground floor under dark logs, brown shutters and a carved balcony are guessed after the
    // Walser houses of Monstein (dark weathered logs over a whitewashed stone ground floor, small windows with green or
    // brown shutters, roofs of grey slabs).
    id: 'w314193183', name: 'the house at Furra 1',
    exclude: [{ x: -3972, z: 9572.9, r: 3 }, { x: -3962.6, z: 9564.8, r: 3 }],
    floor: 79.11, storey: 3.25, base: 78.06, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 82.36, colour: C.logs },
    parts: [
      { ring: [[-3974.26, 9581.46], [-3963.64, 9569.98], [-3968.8, 9564.37], [-3980.31, 9575.86]], roof: 0 },
      { ring: [[-3957.72, 9565.82], [-3962.66, 9560.31], [-3967.51, 9564.01], [-3962.49, 9569.45]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3974.21, 89.12, 9582.87, -3977.22, 91, 9578.73, -3977.89, 91, 9579.46],
        [-3977.89, 91, 9579.46, -3977.22, 91, 9578.73, -3981.75, 88.79, 9575.89],
        [-3977.22, 91, 9578.73, -3966.37, 91, 9567.01, -3981.75, 88.79, 9575.89],
        [-3981.75, 88.79, 9575.89, -3966.37, 91, 9567.01, -3968.77, 89.09, 9562.92],
        [-3968.77, 89.09, 9562.92, -3966.37, 91, 9567.01, -3965.69, 91, 9566.27],
        [-3965.69, 91, 9566.27, -3966.37, 91, 9567.01, -3962.28, 89.12, 9569.98],
        [-3966.37, 91, 9567.01, -3977.22, 91, 9578.73, -3962.28, 89.12, 9569.98],
        [-3977.22, 91, 9578.73, -3974.21, 89.12, 9582.87, -3962.28, 89.12, 9569.98]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3962.13, 92.28, 9569.18, -3960.04, 93.54, 9563.24, -3965.05, 93.44, 9566.68],
        [-3960.04, 93.54, 9563.24, -3960.34, 93.68, 9562.9, -3965.05, 93.44, 9566.68],
        [-3965.05, 93.44, 9566.68, -3960.34, 93.68, 9562.9, -3965.33, 93.26, 9566.38],
        [-3965.33, 93.26, 9566.38, -3960.34, 93.68, 9562.9, -3963.08, 92.13, 9560.64],
        [-3962.56, 91.87, 9559.3, -3963.08, 92.13, 9560.64, -3959.75, 93.71, 9562.43],
        [-3963.08, 92.13, 9560.64, -3960.34, 93.68, 9562.9, -3959.75, 93.71, 9562.43],
        [-3960.34, 93.68, 9562.9, -3960.04, 93.54, 9563.24, -3959.75, 93.71, 9562.43],
        [-3959.75, 93.71, 9562.43, -3960.04, 93.54, 9563.24, -3956.61, 92.01, 9565.93],
        [-3960.04, 93.54, 9563.24, -3962.13, 92.28, 9569.18, -3956.61, 92.01, 9565.93],
        [-3956.61, 92.01, 9565.93, -3962.13, 92.28, 9569.18, -3962.58, 92.01, 9570.46],
        [-3962.58, 92.01, 9570.46, -3962.13, 92.28, 9569.18, -3965.63, 93.41, 9567.15],
        [-3962.13, 92.28, 9569.18, -3965.05, 93.44, 9566.68, -3965.63, 93.41, 9567.15],
        [-3965.05, 93.44, 9566.68, -3965.33, 93.26, 9566.38, -3965.63, 93.41, 9567.15],
        [-3965.63, 93.41, 9567.15, -3965.33, 93.26, 9566.38, -3968.62, 91.87, 9563.91],
        [-3965.33, 93.26, 9566.38, -3963.08, 92.13, 9560.64, -3968.62, 91.87, 9563.91],
        [-3963.08, 92.13, 9560.64, -3962.56, 91.87, 9559.3, -3968.62, 91.87, 9563.91]
      ]
    }],
    outline: [[-3974.26, 9581.46], [-3963.64, 9569.98], [-3968.8, 9564.37], [-3980.31, 9575.86]],
    more: [{ id: 'w314193183', ring: [[-3957.72, 9565.82], [-3962.66, 9560.31], [-3967.51, 9564.01], [-3962.49, 9569.45]] }],
    balconies: [
      { on: [[-3980.31, 9575.86], [-3974.26, 9581.46]], s0: 0.5, s1: 7.5, floors: [82.36, 85.61], depth: 1.1, rail: 'carved' },
      { on: [[-3967.51, 9564.01], [-3962.49, 9569.45]], s0: 0.5, s1: 6.75, floors: [82.36, 85.61, 88.86], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3974.26, 9581.46], [-3963.64, 9569.98]], s: 7.82, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3959.57, 9563.44, 94.61]]
  },
  {
    // A house at Chäscher 2 (three storeys in the register) under a saddle roof with two small annexes up the slope (ridge
    // 101.9; batches 13 and 5 and 0 of 11/1723/922, 181 m²), the slope falling 8 m across it. No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): a whitewashed ground floor under dark logs,
    // green shutters and a carved balcony are guessed after the Walser houses of Monstein (dark weathered logs over a
    // whitewashed stone ground floor, small windows with green or brown shutters, roofs of grey slabs).
    id: 'w314193171', name: 'the house at Chäscher 2',
    exclude: [{ x: -3961, z: 9526.4, r: 3 }, { x: -3962.4, z: 9533.6, r: 3 }, { x: -3969.3, z: 9530, r: 3 }],
    floor: 82.29, storey: 2.81, base: 81.24, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 85.1, colour: C.logs },
    parts: [
      { ring: [[-3964.74, 9524.17], [-3962.37, 9522.64], [-3957.98, 9529.48], [-3960.35, 9531]], roof: 0 },
      { ring: [[-3961.42, 9531.69], [-3960.27, 9533.47], [-3963.79, 9535.73], [-3965.01, 9533.83]], roof: 1 },
      { ring: [[-3964.93, 9533.95], [-3972.18, 9538.6], [-3978.36, 9528.98], [-3966.53, 9521.38], [-3962.77, 9527.24]], roof: 2 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3959.76, 101.89, 9525.31, -3960.4, 101.89, 9525.72, -3956.94, 99.91, 9529.7],
        [-3959.32, 99.91, 9531.23, -3956.94, 99.91, 9529.7, -3959.72, 100.19, 9530.6],
        [-3956.94, 99.91, 9529.7, -3960.4, 101.89, 9525.72, -3959.72, 100.19, 9530.6],
        [-3960.35, 100.19, 9531, -3959.72, 100.19, 9530.6, -3962.01, 101.35, 9528.42],
        [-3959.72, 100.19, 9530.6, -3960.4, 101.89, 9525.72, -3962.01, 101.35, 9528.42],
        [-3960.4, 101.89, 9525.72, -3962.14, 101.89, 9526.83, -3962.01, 101.35, 9528.42],
        [-3962.01, 101.35, 9528.42, -3962.14, 101.89, 9526.83, -3962.77, 101.89, 9527.24],
        [-3962.77, 101.89, 9527.24, -3962.14, 101.89, 9526.83, -3964.74, 99.96, 9524.17],
        [-3962.14, 101.89, 9526.83, -3960.4, 101.89, 9525.72, -3964.74, 99.96, 9524.17],
        [-3965.15, 99.57, 9523.54, -3964.74, 99.96, 9524.17, -3962.14, 99.57, 9521.61],
        [-3964.74, 99.96, 9524.17, -3960.4, 101.89, 9525.72, -3962.14, 99.57, 9521.61],
        [-3960.4, 101.89, 9525.72, -3959.76, 101.89, 9525.31, -3962.14, 99.57, 9521.61]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3965.03, 97.91, 9534.01, -3962, 98.91, 9534.58, -3965.01, 97.96, 9533.83],
        [-3965.01, 97.96, 9533.83, -3962, 98.91, 9534.58, -3964.58, 98.91, 9530.57],
        [-3964.58, 98.91, 9530.57, -3962, 98.91, 9534.58, -3961.5, 97.97, 9531.55],
        [-3961.5, 97.97, 9531.55, -3962, 98.91, 9534.58, -3961.3, 97.91, 9531.61],
        [-3961.3, 97.91, 9531.61, -3962, 98.91, 9534.58, -3961.11, 97.85, 9531.68],
        [-3961.3, 97.91, 9531.61, -3961.11, 97.85, 9531.68, -3960.78, 97.62, 9531.28],
        [-3960.78, 97.62, 9531.28, -3961.11, 97.85, 9531.68, -3959.23, 97.62, 9533.7],
        [-3961.11, 97.85, 9531.68, -3962, 98.91, 9534.58, -3959.23, 97.62, 9533.7],
        [-3959.23, 97.62, 9533.7, -3962, 98.91, 9534.58, -3961.59, 98.91, 9535.21],
        [-3961.59, 98.91, 9535.21, -3962, 98.91, 9534.58, -3964.01, 97.62, 9536.77],
        [-3962, 98.91, 9534.58, -3965.03, 97.91, 9534.01, -3964.01, 97.62, 9536.77],
        [-3965.03, 97.91, 9534.01, -3965.57, 97.62, 9534.35, -3964.01, 97.62, 9536.77]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3959.72, 93.89, 9530.6, -3960.35, 93.89, 9531, -3959.32, 93.61, 9531.23],
        [-3959.32, 93.61, 9531.23, -3960.35, 93.89, 9531, -3961.01, 93.61, 9532.32],
        [-3961.01, 93.61, 9532.32, -3960.35, 93.89, 9531, -3961.42, 93.89, 9531.69],
        [-3961.42, 93.89, 9531.69, -3960.35, 93.89, 9531, -3961.5, 93.95, 9531.55],
        [-3960.35, 93.89, 9531, -3962.01, 95.05, 9528.42, -3961.5, 93.95, 9531.55],
        [-3961.5, 93.95, 9531.55, -3962.01, 95.05, 9528.42, -3964.58, 94.9, 9530.57],
        [-3963.62, 96.19, 9525.91, -3975.45, 96.19, 9533.5, -3964.58, 94.9, 9530.57],
        [-3964.58, 94.9, 9530.57, -3975.45, 96.19, 9533.5, -3965.01, 93.94, 9533.83],
        [-3964.53, 93.61, 9534.58, -3964.93, 93.89, 9533.95, -3972.41, 93.6, 9539.64],
        [-3964.93, 93.89, 9533.95, -3965.01, 93.94, 9533.83, -3972.41, 93.6, 9539.64],
        [-3965.01, 93.94, 9533.83, -3975.45, 96.19, 9533.5, -3972.41, 93.6, 9539.64],
        [-3972.41, 93.6, 9539.64, -3975.45, 96.19, 9533.5, -3976.08, 96.19, 9533.91],
        [-3976.08, 96.19, 9533.91, -3975.45, 96.19, 9533.5, -3979.39, 93.61, 9528.76],
        [-3979.39, 93.61, 9528.76, -3975.45, 96.19, 9533.5, -3966.3, 93.61, 9520.35],
        [-3975.45, 96.19, 9533.5, -3963.62, 96.19, 9525.91, -3966.3, 93.61, 9520.35],
        [-3966.3, 93.61, 9520.35, -3963.62, 96.19, 9525.91, -3962.99, 96.19, 9525.5],
        [-3962.14, 95.59, 9526.83, -3962.99, 96.19, 9525.5, -3962.77, 95.59, 9527.24],
        [-3962.99, 96.19, 9525.5, -3963.62, 96.19, 9525.91, -3962.77, 95.59, 9527.24],
        [-3963.62, 96.19, 9525.91, -3964.58, 94.9, 9530.57, -3962.77, 95.59, 9527.24],
        [-3964.58, 94.9, 9530.57, -3962.01, 95.05, 9528.42, -3962.77, 95.59, 9527.24]
      ]
    }],
    outline: [[-3964.74, 9524.17], [-3966.53, 9521.38], [-3978.36, 9528.98], [-3972.18, 9538.6], [-3964.93, 9533.95], [-3963.79, 9535.73], [-3960.27, 9533.47], [-3961.42, 9531.69], [-3964.86, 9533.74], [-3962.77, 9527.24], [-3960.35, 9531], [-3957.98, 9529.48], [-3962.37, 9522.64]],
    balconies: [
      { on: [[-3964.74, 9524.17], [-3960.35, 9531]], s0: 4, s1: 7.5, floors: [90.72, 93.53], depth: 1.1, rail: 'carved' },
      { on: [[-3964.74, 9524.17], [-3960.35, 9531]], s0: 2.5, s1: 7.5, floors: [96.34], depth: 1.1, rail: 'carved' },
      { on: [[-3978.36, 9528.98], [-3972.18, 9538.6]], s0: 0.5, s1: 10.75, floors: [85.1, 87.91, 90.72], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3964.74, 9524.17], [-3960.35, 9531]], s: 4.06, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3971.01, 9531.72, 97.09]]
  },
  {
    // A barn of 1900 at Hauptstrasse 54.1 (ridge 90.6; batch 2 of 11/1723/921, 94 m²). No photograph shows it (Mapillary
    // has no views here; no web search for an unnamed building): dark boards over a rubble foot and a hay door are guessed
    // after the barns of Monstein (dark boards over a rubble foot, a hay door).
    id: 'w314194608', name: 'the barn at Hauptstrasse 54.1',
    exclude: [{ x: -3958.3, z: 9603, r: 3 }],
    floor: 78.15, storey: 3.21, base: 77.1, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 81.36, colour: C.barn },
    winUpTo: 81.36,
    parts: [
      { ring: [[-3956.42, 9610.16], [-3951.12, 9604.94], [-3960.26, 9595.96], [-3965.49, 9600.93]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3955, 90.6, 9599.73, -3955.71, 90.6, 9600.43, -3949.69, 88.28, 9604.95],
        [-3949.69, 88.28, 9604.95, -3955.71, 90.6, 9600.43, -3956.44, 88.28, 9611.57],
        [-3955.71, 90.6, 9600.43, -3960.94, 90.6, 9605.56, -3956.44, 88.28, 9611.57],
        [-3956.44, 88.28, 9611.57, -3960.94, 90.6, 9605.56, -3961.65, 90.6, 9606.26],
        [-3961.65, 90.6, 9606.26, -3960.94, 90.6, 9605.56, -3966.92, 87.77, 9600.91],
        [-3966.92, 87.77, 9600.91, -3960.94, 90.6, 9605.56, -3960.24, 87.83, 9594.57],
        [-3960.94, 90.6, 9605.56, -3955.71, 90.6, 9600.43, -3960.24, 87.83, 9594.57],
        [-3955.71, 90.6, 9600.43, -3955, 90.6, 9599.73, -3960.24, 87.83, 9594.57]
      ]
    }],
    outline: [[-3956.42, 9610.16], [-3951.12, 9604.94], [-3960.26, 9595.96], [-3965.49, 9600.93]],
    doors: [
      { on: [[-3951.12, 9604.94], [-3960.26, 9595.96]], s: 6.41, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3965.49, 9600.93], [-3956.42, 9610.16]], s: 6.47, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The Furrahüttli at Furra 2 (two storeys in the register; a holiday hut) under a saddle roof (ridge 90.3; batch 3 of
    // 11/1723/921, 38 m²). No photograph shows it for sure (Mapillary has no views here; the web search for its name found
    // other houses): (one photograph of a small log hut in the snow may be it, not sure) dark logs over a low whitewashed
    // ground floor and no shutters are guessed after the Walser houses of Monstein (dark weathered logs over a whitewashed
    // stone ground floor, small windows with green or brown shutters, roofs of grey slabs).
    id: 'w314193185', name: 'the Furrahüttli',
    exclude: [{ x: -3954.6, z: 9572.4, r: 3 }],
    floor: 80.64, storey: 2.77, base: 79.59, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 83.41, colour: C.logs },
    parts: [
      { ring: [[-3950.24, 9572.83], [-3955.1, 9576.68], [-3959.01, 9571.94], [-3954.24, 9568.18]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3951.64, 90.34, 9569.66, -3952.43, 90.34, 9570.28, -3948.8, 89.01, 9572.97],
        [-3948.8, 89.01, 9572.97, -3952.43, 90.34, 9570.28, -3955.25, 89.01, 9578.07],
        [-3952.43, 90.34, 9570.28, -3957.24, 90.34, 9574.09, -3955.25, 89.01, 9578.07],
        [-3955.25, 89.01, 9578.07, -3957.24, 90.34, 9574.09, -3958.02, 90.34, 9574.71],
        [-3958.02, 90.34, 9574.71, -3957.24, 90.34, 9574.09, -3960.43, 89.01, 9571.79],
        [-3960.43, 89.01, 9571.79, -3957.24, 90.34, 9574.09, -3954.11, 89.01, 9566.8],
        [-3957.24, 90.34, 9574.09, -3952.43, 90.34, 9570.28, -3954.11, 89.01, 9566.8],
        [-3952.43, 90.34, 9570.28, -3951.64, 90.34, 9569.66, -3954.11, 89.01, 9566.8]
      ]
    }],
    outline: [[-3950.24, 9572.83], [-3955.1, 9576.68], [-3959.01, 9571.94], [-3954.24, 9568.18]],
    doors: [
      { on: [[-3954.24, 9568.18], [-3959.01, 9571.94]], s: 3.04, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3954.43, 9570.72, 91.24]]
  },
  {
    // The Dreibündehaus at Furra 3 (two storeys in the register) under a saddle roof (ridge 97.3; batch 1 of 11/1723/922,
    // 101 m²). No photograph shows it for sure (Mapillary has no views here; the web search for its name found other
    // houses): a whitewashed ground floor under dark logs, green shutters and a carved balcony are guessed after the
    // Walser houses of Monstein (dark weathered logs over a whitewashed stone ground floor, small windows with green or
    // brown shutters, roofs of grey slabs).
    id: 'w314194603', name: 'the Dreibündehaus',
    exclude: [{ x: -3937.7, z: 9547.1, r: 3 }],
    floor: 87.27, storey: 2.65, base: 86.22, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 89.92, colour: C.logs },
    parts: [
      { ring: [[-3935.94, 9540.35], [-3930, 9547.39], [-3932.12, 9548.94], [-3932.77, 9548.03], [-3940.8, 9553.89], [-3945.56, 9547.37]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3935.07, 97.34, 9546.59, -3933.59, 96.38, 9548.62, -3932.35, 97.34, 9544.6],
        [-3935.07, 97.34, 9546.59, -3932.35, 97.34, 9544.6, -3935.9, 96.87, 9545.45],
        [-3938.94, 95.13, 9541.3, -3938.35, 95.47, 9542.1, -3935.78, 95.13, 9538.99],
        [-3938.35, 95.47, 9542.1, -3935.9, 96.87, 9545.45, -3935.78, 95.13, 9538.99],
        [-3935.9, 96.87, 9545.45, -3932.35, 97.34, 9544.6, -3935.78, 95.13, 9538.99],
        [-3935.78, 95.13, 9538.99, -3932.35, 97.34, 9544.6, -3931.55, 97.34, 9544.01],
        [-3931.55, 97.34, 9544.01, -3932.35, 97.34, 9544.6, -3928.54, 95.57, 9547.57],
        [-3932.35, 97.34, 9544.6, -3933.59, 96.38, 9548.62, -3928.54, 95.57, 9547.57],
        [-3933.59, 96.38, 9548.62, -3933, 96, 9549.43, -3928.54, 95.57, 9547.57],
        [-3928.54, 95.57, 9547.57, -3933, 96, 9549.43, -3932.34, 95.57, 9550.34],
        [-3941.02, 95.02, 9555.29, -3943.16, 96.9, 9550.66, -3943.97, 96.9, 9551.25],
        [-3943.97, 96.9, 9551.25, -3943.16, 96.9, 9550.66, -3946.96, 95.13, 9547.16],
        [-3938.94, 95.13, 9541.3, -3946.96, 95.13, 9547.16, -3938.35, 95.48, 9542.1],
        [-3946.96, 95.13, 9547.16, -3943.16, 96.9, 9550.66, -3938.35, 95.48, 9542.1],
        [-3938.35, 95.48, 9542.1, -3943.16, 96.9, 9550.66, -3935.95, 96.9, 9545.39],
        [-3935.95, 96.9, 9545.39, -3943.16, 96.9, 9550.66, -3935.9, 96.87, 9545.45],
        [-3935.9, 96.87, 9545.45, -3943.16, 96.9, 9550.66, -3935.07, 96.34, 9546.59],
        [-3935.07, 96.34, 9546.59, -3943.16, 96.9, 9550.66, -3933.59, 95.4, 9548.62],
        [-3943.16, 96.9, 9550.66, -3941.02, 95.02, 9555.29, -3933.59, 95.4, 9548.62],
        [-3933.59, 95.4, 9548.62, -3941.02, 95.02, 9555.29, -3933, 95.02, 9549.43],
        [-3935.9, 96.87, 9545.45, -3938.35, 95.47, 9542.1, -3935.95, 96.9, 9545.39]
      ]
    }],
    steps: [
      [-3935.9, 96.87, 9545.45, -3935.07, 96.34, 9546.59, -3935.07, 97.34, 9546.59],
      [-3935.95, 96.9, 9545.39, -3938.35, 95.47, 9542.1, -3938.35, 95.48, 9542.1],
      [-3935.07, 97.34, 9546.59, -3935.07, 96.34, 9546.59, -3933.59, 96.38, 9548.62],
      [-3935.07, 96.34, 9546.59, -3933.59, 95.4, 9548.62, -3933.59, 96.38, 9548.62]
    ],
    outline: [[-3935.94, 9540.35], [-3930, 9547.39], [-3932.12, 9548.94], [-3932.77, 9548.03], [-3940.8, 9553.89], [-3945.56, 9547.37]],
    balconies: [
      { on: [[-3945.56, 9547.37], [-3940.8, 9553.89]], s0: 0.5, s1: 7.5, floors: [89.92, 92.57], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3930, 9547.39], [-3935.94, 9540.35]], s: 4.61, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3933.31, 9546.41, 98.24]]
  },
  {
    // A barn of 1900 at Hauptstrasse 56.1 (ridge 91.6; batch 12 of 11/1723/921, 51 m²). No photograph shows it (Mapillary
    // has no views here; no web search for an unnamed building): dark boards over a rubble foot and a hay door are guessed
    // after the barns of Monstein (dark boards over a rubble foot, a hay door).
    id: 'w314194609', name: 'the barn at Hauptstrasse 56.1',
    exclude: [{ x: -3934.2, z: 9603.3, r: 3 }],
    floor: 80.26, storey: 3.21, base: 79.21, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 83.47, colour: C.barn },
    winUpTo: 83.47,
    parts: [
      { ring: [[-3929.11, 9604.6], [-3931.5, 9599.1], [-3939.34, 9601.95], [-3937.31, 9607.57]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3939.27, 91.57, 9605.08, -3938.33, 91.57, 9604.74, -3940.62, 89.8, 9601.35],
        [-3940.62, 89.8, 9601.35, -3938.33, 91.57, 9604.74, -3930.96, 89.8, 9597.84],
        [-3938.33, 91.57, 9604.74, -3930.31, 91.57, 9601.84, -3930.96, 89.8, 9597.84],
        [-3930.96, 89.8, 9597.84, -3930.31, 91.57, 9601.84, -3929.37, 91.57, 9601.49],
        [-3929.37, 91.57, 9601.49, -3930.31, 91.57, 9601.84, -3927.77, 89.8, 9605.18],
        [-3927.77, 89.8, 9605.18, -3930.31, 91.57, 9601.84, -3937.91, 89.8, 9608.85],
        [-3930.31, 91.57, 9601.84, -3938.33, 91.57, 9604.74, -3937.91, 89.8, 9608.85],
        [-3938.33, 91.57, 9604.74, -3939.27, 91.57, 9605.08, -3937.91, 89.8, 9608.85]
      ]
    }],
    outline: [[-3929.11, 9604.6], [-3931.5, 9599.1], [-3939.34, 9601.95], [-3937.31, 9607.57]],
    doors: [
      { on: [[-3931.5, 9599.1], [-3939.34, 9601.95]], s: 4.17, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3937.31, 9607.57], [-3929.11, 9604.6]], s: 4.36, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1902 at Roggawägli 3.1 above the village (ridge 115.5; batch 15 of 11/1723/922, 56 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a
    // hay door are guessed after the barns of Monstein (dark boards over a rubble foot, a hay door).
    id: 'w314193172', name: 'the barn at Roggawägli 3.1',
    exclude: [{ x: -3922.1, z: 9497.2, r: 3 }],
    floor: 104.12, storey: 3.2, base: 103.07, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 107.32, colour: C.barn },
    winUpTo: 107.32,
    parts: [
      { ring: [[-3921.74, 9502.66], [-3917.16, 9495.1], [-3922.6, 9491.81], [-3927.18, 9499.37]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3925.25, 115.51, 9501.71, -3924.73, 115.51, 9500.85, -3928.55, 113.67, 9499.71],
        [-3928.55, 113.67, 9499.71, -3924.73, 115.51, 9500.85, -3922.94, 113.67, 9490.43],
        [-3924.73, 115.51, 9500.85, -3920.15, 115.51, 9493.29, -3922.94, 113.67, 9490.43],
        [-3922.94, 113.67, 9490.43, -3920.15, 115.51, 9493.29, -3919.63, 115.51, 9492.43],
        [-3919.63, 115.51, 9492.43, -3920.15, 115.51, 9493.29, -3915.79, 113.67, 9494.76],
        [-3920.15, 115.51, 9493.29, -3924.73, 115.51, 9500.85, -3915.79, 113.67, 9494.76],
        [-3915.79, 113.67, 9494.76, -3924.73, 115.51, 9500.85, -3921.4, 113.67, 9504.04],
        [-3924.73, 115.51, 9500.85, -3925.25, 115.51, 9501.71, -3921.4, 113.67, 9504.04]
      ]
    }],
    outline: [[-3921.74, 9502.66], [-3917.16, 9495.1], [-3922.6, 9491.81], [-3927.18, 9499.37]],
    doors: [
      { on: [[-3927.18, 9499.37], [-3921.74, 9502.66]], s: 3.18, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3922.6, 9491.81], [-3927.18, 9499.37]], s: 4.42, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of 2021 at Hauptstrasse 35 (Einfamilienhaus in the register, two storeys) under a saddle roof (ridge 99.5;
    // batch 7 of 11/1723/921, 187 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): white render under larch boards, dark frames and a timber balcony to the valley are guessed.
    id: 'w1302848276', name: 'the house at Hauptstrasse 35',
    exclude: [{ x: -3906.6, z: 9557.3, r: 3 }],
    floor: 88.54, storey: 3.16, base: 87.49, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 91.7, colour: C.freshLarch },
    parts: [
      { ring: [[-3907.81, 9568.21], [-3897.85, 9560.48], [-3908.63, 9546.61], [-3913.7, 9550.55], [-3910.32, 9554.9], [-3915.21, 9558.69]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3912.31, 99.54, 9564.05, -3911.52, 99.54, 9563.44, -3916.61, 96.91, 9558.51],
        [-3916.61, 96.91, 9558.51, -3911.52, 99.54, 9563.44, -3911.73, 96.91, 9554.72],
        [-3911.52, 99.54, 9563.44, -3901.56, 99.54, 9555.7, -3911.73, 96.91, 9554.72],
        [-3915.1, 94.85, 9550.38, -3911.73, 96.91, 9554.72, -3908.45, 94.85, 9545.21],
        [-3911.73, 96.91, 9554.72, -3901.56, 99.54, 9555.7, -3908.45, 94.85, 9545.21],
        [-3908.45, 94.85, 9545.21, -3901.56, 99.54, 9555.7, -3900.77, 99.54, 9555.09],
        [-3900.77, 99.54, 9555.09, -3901.56, 99.54, 9555.7, -3896.45, 94.85, 9560.66],
        [-3901.56, 99.54, 9555.7, -3911.52, 99.54, 9563.44, -3896.45, 94.85, 9560.66],
        [-3896.45, 94.85, 9560.66, -3911.52, 99.54, 9563.44, -3907.98, 94.85, 9569.62],
        [-3911.52, 99.54, 9563.44, -3912.31, 99.54, 9564.05, -3907.98, 94.85, 9569.62]
      ]
    }],
    outline: [[-3907.81, 9568.21], [-3897.85, 9560.48], [-3908.63, 9546.61], [-3913.7, 9550.55], [-3910.32, 9554.9], [-3915.21, 9558.69]],
    balconies: [
      { on: [[-3913.7, 9550.55], [-3910.32, 9554.9]], s0: 0.5, s1: 5, floors: [91.7], depth: 1.3, rail: 'timber' },
      { on: [[-3915.21, 9558.69], [-3907.81, 9568.21]], s0: 0.5, s1: 11.5, floors: [91.7], depth: 1.3, rail: 'timber' },
      { on: [[-3915.21, 9558.69], [-3907.81, 9568.21]], s0: 0.5, s1: 9.25, floors: [94.86], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3913.7, 9550.55], [-3910.32, 9554.9]], s: 2.75, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3907.72, 9561.62, 100.44]]
  },
  {
    // A house at Roggawägli 2 (two storeys in the register) under a saddle roof (ridge 105.6; batch 7 of 11/1723/922, 77
    // m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a whitewashed
    // ground floor under dark logs, brown shutters and a carved balcony are guessed after the Walser houses of Monstein
    // (dark weathered logs over a whitewashed stone ground floor, small windows with green or brown shutters, roofs of
    // grey slabs).
    id: 'w314194604', name: 'the house at Roggawägli 2',
    exclude: [{ x: -3887.4, z: 9544.8, r: 3 }],
    floor: 96.02, storey: 3.3, base: 94.97, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 99.32, colour: C.logs },
    parts: [
      { ring: [[-3880.48, 9546.42], [-3886.95, 9538.95], [-3894.25, 9545.27], [-3889.59, 9550.66], [-3884.83, 9546.25], [-3882.88, 9548.5]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3892.01, 105.61, 9542.33, -3891.52, 105.61, 9542.9, -3886.87, 103.11, 9537.89],
        [-3882.97, 104.84, 9549.57, -3879.43, 103.11, 9546.5, -3883.01, 104.83, 9549.51],
        [-3883.01, 104.83, 9549.51, -3879.43, 103.11, 9546.5, -3884.89, 104.83, 9547.33],
        [-3879.43, 103.11, 9546.5, -3886.87, 103.11, 9537.89, -3884.89, 104.83, 9547.33],
        [-3886.87, 103.11, 9537.89, -3891.52, 105.61, 9542.9, -3884.89, 104.83, 9547.33],
        [-3891.52, 105.61, 9542.9, -3886.93, 105.61, 9548.2, -3884.89, 104.83, 9547.33],
        [-3884.89, 104.83, 9547.33, -3886.93, 105.61, 9548.2, -3886.44, 105.61, 9548.77],
        [-3886.44, 105.61, 9548.77, -3886.93, 105.61, 9548.2, -3889.65, 104.18, 9551.74],
        [-3889.65, 104.18, 9551.74, -3886.93, 105.61, 9548.2, -3895.31, 104.18, 9545.2],
        [-3886.93, 105.61, 9548.2, -3891.52, 105.61, 9542.9, -3895.31, 104.18, 9545.2],
        [-3891.52, 105.61, 9542.9, -3892.01, 105.61, 9542.33, -3895.31, 104.18, 9545.2]
      ]
    }],
    outline: [[-3880.48, 9546.42], [-3886.95, 9538.95], [-3894.25, 9545.27], [-3889.59, 9550.66], [-3884.83, 9546.25], [-3882.88, 9548.5]],
    balconies: [
      { on: [[-3894.25, 9545.27], [-3889.59, 9550.66]], s0: 0.5, s1: 6.5, floors: [99.32], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3886.95, 9538.95], [-3894.25, 9545.27]], s: 4.83, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3890.74, 9545.17, 106.51]]
  },
  {
    // A small barn of 1900 at Roggawägli 5.1 east of the village (ridge 133.6; batch 0 of 11/1724/922, 39 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot and a hay door are guessed after the barns of Monstein (dark boards over a rubble foot, a hay door).
    id: 'w314194605', name: 'the barn at Roggawägli 5.1',
    exclude: [{ x: -3786, z: 9523.6, r: 3 }],
    floor: 123.61, storey: 2.75, base: 122.56, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 126.36, colour: C.barn },
    winUpTo: 126.36,
    parts: [
      { ring: [[-3782.1, 9521.32], [-3788.24, 9519.8], [-3789.93, 9525.59], [-3783.65, 9527.35]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3788.53, 132.31, 9520.8, -3787.53, 133.25, 9526.32, -3785.41, 133.61, 9520.5],
        [-3787.53, 133.25, 9526.32, -3787.06, 133.46, 9526.46, -3785.41, 133.61, 9520.5],
        [-3785.41, 133.61, 9520.5, -3787.06, 133.46, 9526.46, -3782.93, 131.98, 9528.57],
        [-3782.93, 131.98, 9528.57, -3787.06, 133.46, 9526.46, -3787.33, 133.43, 9527.42],
        [-3787.06, 133.46, 9526.46, -3787.53, 133.25, 9526.32, -3787.33, 133.43, 9527.42],
        [-3787.33, 133.43, 9527.42, -3787.53, 133.25, 9526.32, -3791.17, 131.79, 9526.27],
        [-3787.53, 133.25, 9526.32, -3788.53, 132.31, 9520.8, -3791.17, 131.79, 9526.27],
        [-3791.17, 131.79, 9526.27, -3788.53, 132.31, 9520.8, -3788.94, 131.93, 9518.6],
        [-3788.94, 131.93, 9518.6, -3788.53, 132.31, 9520.8, -3785.14, 133.64, 9519.54],
        [-3788.53, 132.31, 9520.8, -3785.41, 133.61, 9520.5, -3785.14, 133.64, 9519.54],
        [-3785.41, 133.61, 9520.5, -3782.93, 131.98, 9528.57, -3785.14, 133.64, 9519.54],
        [-3785.14, 133.64, 9519.54, -3782.93, 131.98, 9528.57, -3780.89, 132.17, 9520.6],
        [-3780.89, 132.17, 9520.6, -3782.93, 131.98, 9528.57, -3780.88, 132.16, 9520.6]
      ]
    }],
    outline: [[-3782.1, 9521.32], [-3788.24, 9519.8], [-3789.93, 9525.59], [-3783.65, 9527.35]],
    doors: [
      { on: [[-3789.93, 9525.59], [-3783.65, 9527.35]], s: 3.26, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An alp hut at Roggawägli 5.2 (Alphütte in the register, one storey) under a saddle roof (ridge 143.3; batch 1 of
    // 11/1724/922, 146 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // grey weathered logs over a rubble ground floor and small windows are guessed after the huts and stables of the
    // Oberalp (grey weathered logs and boards on rubble feet, roofs of grey slabs).
    id: 'w314194606', name: 'the alp hut at Roggawägli 5.2',
    exclude: [{ x: -3751.8, z: 9522.7, r: 3 }],
    floor: 130.79, storey: 3.27, base: 129.74, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 134.06, colour: C.greyLogs },
    winUpTo: 134.06,
    parts: [
      { ring: [[-3743.31, 9522.77], [-3752.46, 9514.15], [-3760.43, 9522.62], [-3751.29, 9531.23]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3743.97, 140.95, 9522.15, -3756.06, 142.91, 9517.98, -3747.39, 143.24, 9526.95],
        [-3756.06, 142.91, 9517.98, -3756.3, 143.05, 9518.23, -3747.39, 143.24, 9526.95],
        [-3747.39, 143.24, 9526.95, -3756.3, 143.05, 9518.23, -3747.63, 143.12, 9527.22],
        [-3747.63, 143.12, 9527.22, -3756.3, 143.05, 9518.23, -3759.81, 140.97, 9523.2],
        [-3761.5, 140.67, 9522.65, -3759.81, 140.97, 9523.2, -3756.84, 143.03, 9517.71],
        [-3759.81, 140.97, 9523.2, -3756.3, 143.05, 9518.23, -3756.84, 143.03, 9517.71],
        [-3756.3, 143.05, 9518.23, -3756.06, 142.91, 9517.98, -3756.84, 143.03, 9517.71],
        [-3756.84, 143.03, 9517.71, -3756.06, 142.91, 9517.98, -3752.49, 140.67, 9513.09],
        [-3756.06, 142.91, 9517.98, -3743.97, 140.95, 9522.15, -3752.49, 140.67, 9513.09],
        [-3752.49, 140.67, 9513.09, -3743.97, 140.95, 9522.15, -3742.24, 140.67, 9522.74],
        [-3742.24, 140.67, 9522.74, -3743.97, 140.95, 9522.15, -3746.86, 143.26, 9527.48],
        [-3743.97, 140.95, 9522.15, -3747.39, 143.24, 9526.95, -3746.86, 143.26, 9527.48],
        [-3747.39, 143.24, 9526.95, -3747.63, 143.12, 9527.22, -3746.86, 143.26, 9527.48],
        [-3746.86, 143.26, 9527.48, -3747.63, 143.12, 9527.22, -3751.25, 140.67, 9532.3],
        [-3747.63, 143.12, 9527.22, -3759.81, 140.97, 9523.2, -3751.25, 140.67, 9532.3],
        [-3759.81, 140.97, 9523.2, -3761.5, 140.67, 9522.65, -3751.25, 140.67, 9532.3]
      ]
    }],
    outline: [[-3743.31, 9522.77], [-3752.46, 9514.15], [-3760.43, 9522.62], [-3751.29, 9531.23]],
    doors: [
      { on: [[-3743.31, 9522.77], [-3752.46, 9514.15]], s: 6.29, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3747.84, 9527.77, 144.16]]
  },
  {
    // An old hut of 1804 at Oberalpstrasse 7 on the way up to the Oberalp (one storey in the register) with a lean-to
    // (ridge 216.5; batches 1 and 0 of 11/1726/922, 85 m²). No photograph shows it (Mapillary has no views here; no web
    // search for an unnamed building): grey weathered logs over a rubble ground floor are guessed after the huts and
    // stables of the Oberalp (grey weathered logs and boards on rubble feet, roofs of grey slabs).
    id: 'w314195795', name: 'the hut at Oberalpstrasse 7',
    exclude: [{ x: -3398.5, z: 9480.9, r: 3 }, { x: -3401.9, z: 9484.3, r: 3 }],
    floor: 203.97, storey: 3.17, base: 202.92, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 207.14, colour: C.greyLogs },
    winUpTo: 207.14,
    parts: [
      { ring: [[-3395.95, 9478.05], [-3402.67, 9476], [-3404.66, 9482.54], [-3393.91, 9485.81], [-3392.39, 9480.8], [-3396.42, 9479.58]], roof: 0 },
      { ring: [[-3398.6, 9484.38], [-3399.33, 9486.79], [-3405.02, 9485.06], [-3404.29, 9482.65]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3401.9, 216.54, 9484.16, -3401.69, 216.54, 9483.45, -3405.6, 214.35, 9483.04],
        [-3405.6, 214.35, 9483.04, -3401.69, 216.54, 9483.45, -3403.17, 214.35, 9475.07],
        [-3401.69, 216.54, 9483.45, -3399.7, 216.54, 9476.91, -3403.17, 214.35, 9475.07],
        [-3403.17, 214.35, 9475.07, -3399.7, 216.54, 9476.91, -3399.48, 216.54, 9476.19],
        [-3399.48, 216.54, 9476.19, -3399.7, 216.54, 9476.91, -3395.02, 214.98, 9477.55],
        [-3395.02, 214.98, 9477.55, -3399.7, 216.54, 9476.91, -3395.48, 214.98, 9479.08],
        [-3399.7, 216.54, 9476.91, -3401.69, 216.54, 9483.45, -3395.48, 214.98, 9479.08],
        [-3391.45, 213.58, 9480.3, -3395.48, 214.98, 9479.08, -3393.41, 213.58, 9486.75],
        [-3395.48, 214.98, 9479.08, -3401.69, 216.54, 9483.45, -3393.41, 213.58, 9486.75],
        [-3401.69, 216.54, 9483.45, -3401.9, 216.54, 9484.16, -3393.41, 213.58, 9486.75]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3404.23, 213.43, 9481.14, -3404.58, 213.43, 9481.03, -3404.66, 213.07, 9482.54],
        [-3397.88, 213.07, 9484.6, -3398.6, 213.07, 9484.38, -3398.83, 212.27, 9487.73],
        [-3398.83, 212.27, 9487.73, -3398.6, 213.07, 9484.38, -3405.96, 212.27, 9485.56],
        [-3398.6, 213.07, 9484.38, -3404.29, 213.07, 9482.65, -3405.96, 212.27, 9485.56],
        [-3404.29, 213.07, 9482.65, -3404.66, 213.07, 9482.54, -3405.96, 212.27, 9485.56],
        [-3404.66, 213.07, 9482.54, -3404.58, 213.43, 9481.03, -3405.96, 212.27, 9485.56]
      ]
    }],
    outline: [[-3395.95, 9478.05], [-3402.67, 9476], [-3404.66, 9482.54], [-3404.29, 9482.65], [-3405.02, 9485.06], [-3399.33, 9486.79], [-3398.6, 9484.38], [-3393.91, 9485.81], [-3392.39, 9480.8], [-3396.42, 9479.58]],
    doors: [
      { on: [[-3393.91, 9485.81], [-3392.39, 9480.8]], s: 2.62, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3400.19, 9481.63, 217.44]]
  },
  {
    // A stable of 1968 at Oberalpstrasse 15.1 (ridge 335.4; batch 0 of 11/1729/920, 58 m²). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): a concrete foot under boards and a door are
    // guessed.
    id: 'w314196631', name: 'the stable at Oberalpstrasse 15.1',
    exclude: [{ x: -2871.9, z: 9707.6, r: 3 }],
    floor: 326.42, storey: 3.3, base: 325.37, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 329.72, colour: C.greyLogs },
    winUpTo: 329.72,
    parts: [
      { ring: [[-2868.59, 9702.9], [-2875.83, 9703.54], [-2875.52, 9707.18], [-2875.93, 9707.21], [-2875.7, 9709.84], [-2872.3, 9709.55], [-2871.91, 9712.21], [-2867.8, 9711.84]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2867.91, 334.09, 9702.09, -2868.33, 335.41, 9705.78, -2867.59, 335.41, 9705.72],
        [-2867.59, 335.41, 9705.72, -2868.33, 335.41, 9705.78, -2866.98, 333.4, 9712.52],
        [-2872.54, 333.4, 9713.02, -2866.98, 333.4, 9712.52, -2872.94, 334.19, 9710.36],
        [-2866.98, 333.4, 9712.52, -2868.33, 335.41, 9705.78, -2872.94, 334.19, 9710.36],
        [-2868.33, 335.41, 9705.78, -2875.59, 335.41, 9706.43, -2872.94, 334.19, 9710.36],
        [-2876.39, 334.19, 9710.67, -2872.94, 334.19, 9710.36, -2876.38, 334.2, 9710.64],
        [-2872.94, 334.19, 9710.36, -2875.59, 335.41, 9706.43, -2876.38, 334.2, 9710.64],
        [-2876.74, 335.41, 9706.53, -2876.38, 334.2, 9710.64, -2876.33, 335.41, 9706.5],
        [-2876.38, 334.2, 9710.64, -2875.59, 335.41, 9706.43, -2876.33, 335.41, 9706.5],
        [-2876.33, 335.41, 9706.5, -2875.59, 335.41, 9706.43, -2876.64, 334.09, 9702.86],
        [-2875.59, 335.41, 9706.43, -2868.33, 335.41, 9705.78, -2876.64, 334.09, 9702.86],
        [-2868.33, 335.41, 9705.78, -2867.91, 334.09, 9702.09, -2876.64, 334.09, 9702.86]
      ]
    }],
    outline: [[-2868.59, 9702.9], [-2875.83, 9703.54], [-2875.52, 9707.18], [-2875.93, 9707.21], [-2875.7, 9709.84], [-2872.3, 9709.55], [-2871.91, 9712.21], [-2867.8, 9711.84]],
    doors: [
      { on: [[-2875.83, 9703.54], [-2875.52, 9707.18]], s: 1.83, w: 2.75, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2867.8, 9711.84], [-2868.59, 9702.9]], s: 4.49, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An alp hut of 1900 at Oberalpstrasse 12 (one storey in the register; ridge 333.9; batch 2 of 11/1729/919, 34 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): grey weathered logs over a
    // rubble ground floor are guessed after the huts and stables of the Oberalp (grey weathered logs and boards on rubble
    // feet, roofs of grey slabs).
    id: 'w314196632', name: 'the hut at Oberalpstrasse 12',
    exclude: [{ x: -2869, z: 9808.4, r: 3 }],
    floor: 326.41, storey: 2.99, base: 325.36, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 329.4, colour: C.greyLogs },
    winUpTo: 329.4,
    parts: [
      { ring: [[-2866.69, 9811.95], [-2866.47, 9805.02], [-2871.39, 9804.87], [-2871.61, 9811.8]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2869.08, 333.9, 9804.19, -2869.1, 333.9, 9804.94, -2865.69, 332.43, 9804.3],
        [-2865.69, 332.43, 9804.3, -2869.1, 333.9, 9804.94, -2865.96, 332.43, 9812.73],
        [-2869.1, 333.9, 9804.94, -2869.33, 333.9, 9811.87, -2865.96, 332.43, 9812.73],
        [-2865.96, 332.43, 9812.73, -2869.33, 333.9, 9811.87, -2869.35, 333.9, 9812.62],
        [-2869.35, 333.9, 9812.62, -2869.33, 333.9, 9811.87, -2872.38, 332.43, 9812.52],
        [-2872.38, 332.43, 9812.52, -2869.33, 333.9, 9811.87, -2872.11, 332.43, 9804.09],
        [-2869.33, 333.9, 9811.87, -2869.1, 333.9, 9804.94, -2872.11, 332.43, 9804.09],
        [-2869.1, 333.9, 9804.94, -2869.08, 333.9, 9804.19, -2872.11, 332.43, 9804.09]
      ]
    }],
    outline: [[-2866.69, 9811.95], [-2866.47, 9805.02], [-2871.39, 9804.87], [-2871.61, 9811.8]],
    doors: [
      { on: [[-2866.47, 9805.02], [-2871.39, 9804.87]], s: 2.46, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2870.07, 9807.11, 334.8]]
  },
  {
    // An alp hut of 1850 at Oberalpstrasse 18 (one storey in the register; ridge 340.6; batches 3 and 0 and 1 of
    // 11/1729/919, 94 m²); the survey's flat slab at the ground beside it (a terrace) is left out. No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): grey weathered logs over a rubble ground floor
    // are guessed after the huts and stables of the Oberalp (grey weathered logs and boards on rubble feet, roofs of grey
    // slabs).
    id: 'w314196637', name: 'the hut at Oberalpstrasse 18',
    exclude: [{ x: -2843, z: 9839.4, r: 3 }, { x: -2840.9, z: 9834.3, r: 3 }],
    floor: 332.23, storey: 3.3, base: 331.18, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 335.53, colour: C.greyLogs },
    winUpTo: 335.53,
    parts: [
      { ring: [[-2848.07, 9843.93], [-2842.75, 9846.17], [-2838.06, 9835], [-2843.39, 9832.76]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2845.79, 340.56, 9844.89, -2841.1, 340.56, 9833.72, -2843.93, 339.3, 9831.45],
        [-2843.93, 339.3, 9831.45, -2841.1, 340.56, 9833.72, -2840.72, 340.56, 9832.8],
        [-2840.72, 340.56, 9832.8, -2841.1, 340.56, 9833.72, -2836.75, 339.3, 9834.46],
        [-2841.1, 340.56, 9833.72, -2845.79, 340.56, 9844.89, -2836.75, 339.3, 9834.46],
        [-2836.75, 339.3, 9834.46, -2845.79, 340.56, 9844.89, -2842.21, 339.3, 9847.48],
        [-2842.21, 339.3, 9847.48, -2845.79, 340.56, 9844.89, -2846.17, 340.56, 9845.82],
        [-2846.17, 340.56, 9845.82, -2845.79, 340.56, 9844.89, -2849.38, 339.3, 9844.47],
        [-2845.79, 340.56, 9844.89, -2843.93, 339.3, 9831.45, -2849.38, 339.3, 9844.47]
      ]
    }],
    outline: [[-2848.07, 9843.93], [-2842.75, 9846.17], [-2838.06, 9835], [-2843.39, 9832.76]],
    doors: [
      { on: [[-2842.75, 9846.17], [-2838.06, 9835]], s: 6.06, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2843.46, 9837.01, 341.46]]
  },
  {
    // A barn of 1937 at Oberalpstrasse 16.1 (ridge 345.3; batch 7 of 11/1730/919, 87 m²). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): grey boards over a rubble foot and a hay door
    // are guessed after the huts and stables of the Oberalp (grey weathered logs and boards on rubble feet, roofs of grey
    // slabs).
    id: 'w314196635', name: 'the barn at Oberalpstrasse 16.1',
    exclude: [{ x: -2829.2, z: 9819.8, r: 3 }],
    floor: 334.53, storey: 2.88, base: 333.48, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 337.41, colour: C.greyLogs },
    winUpTo: 337.41,
    parts: [
      { ring: [[-2833.74, 9814.95], [-2834.95, 9823.12], [-2824.43, 9824.67], [-2823.47, 9816.46]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2835.01, 345.25, 9818.37, -2834.27, 345.25, 9818.48, -2834.38, 343.26, 9814.1],
        [-2834.38, 343.26, 9814.1, -2834.27, 345.25, 9818.48, -2822.64, 343.26, 9815.83],
        [-2834.27, 345.25, 9818.48, -2823.89, 345.25, 9820.01, -2822.64, 343.26, 9815.83],
        [-2822.64, 343.26, 9815.83, -2823.89, 345.25, 9820.01, -2823.15, 345.25, 9820.12],
        [-2823.15, 345.25, 9820.12, -2823.89, 345.25, 9820.01, -2823.77, 343.26, 9825.52],
        [-2823.77, 343.26, 9825.52, -2823.89, 345.25, 9820.01, -2835.8, 343.26, 9823.75],
        [-2823.89, 345.25, 9820.01, -2834.27, 345.25, 9818.48, -2835.8, 343.26, 9823.75],
        [-2834.27, 345.25, 9818.48, -2835.01, 345.25, 9818.37, -2835.8, 343.26, 9823.75]
      ]
    }],
    outline: [[-2833.74, 9814.95], [-2834.95, 9823.12], [-2824.43, 9824.67], [-2823.47, 9816.46]],
    doors: [
      { on: [[-2824.43, 9824.67], [-2823.47, 9816.46]], s: 4.13, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2834.95, 9823.12], [-2824.43, 9824.67]], s: 5.32, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1940 at Oberalpstrasse 16.2 (ridge 346.9; batch 9 of 11/1730/919, 78 m²). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): grey boards over a rubble foot and a hay door
    // are guessed after the huts and stables of the Oberalp (grey weathered logs and boards on rubble feet, roofs of grey
    // slabs).
    id: 'w314196636', name: 'the barn at Oberalpstrasse 16.2',
    exclude: [{ x: -2827.3, z: 9835.9, r: 3 }],
    floor: 335.71, storey: 3.13, base: 334.66, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 338.84, colour: C.greyLogs },
    winUpTo: 338.84,
    parts: [
      { ring: [[-2822.04, 9832.55], [-2832.06, 9831.72], [-2832.7, 9839.43], [-2822.68, 9840.26]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2821.34, 346.89, 9836.14, -2822.33, 346.89, 9836.06, -2821.77, 345.49, 9841.34],
        [-2822.33, 346.89, 9836.06, -2832.35, 346.89, 9835.23, -2821.77, 345.49, 9841.34],
        [-2821.77, 345.49, 9841.34, -2832.35, 346.89, 9835.23, -2833.78, 345.49, 9840.35],
        [-2833.78, 345.49, 9840.35, -2832.35, 346.89, 9835.23, -2833.35, 346.89, 9835.14],
        [-2833.35, 346.89, 9835.14, -2832.35, 346.89, 9835.23, -2832.98, 345.05, 9830.64],
        [-2832.98, 345.05, 9830.64, -2832.35, 346.89, 9835.23, -2820.97, 345.05, 9831.63],
        [-2832.35, 346.89, 9835.23, -2822.33, 346.89, 9836.06, -2820.97, 345.05, 9831.63],
        [-2822.33, 346.89, 9836.06, -2821.34, 346.89, 9836.14, -2820.97, 345.05, 9831.63]
      ]
    }],
    outline: [[-2822.04, 9832.55], [-2832.06, 9831.72], [-2832.7, 9839.43], [-2822.68, 9840.26]],
    doors: [
      { on: [[-2822.68, 9840.26], [-2822.04, 9832.55]], s: 3.87, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2822.04, 9832.55], [-2832.06, 9831.72]], s: 5.03, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable of 1968 at Oberalpstrasse 20.1 with a lean-to (ridge 346.1; batches 2 and 0 of 11/1730/918, 54 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): a concrete foot under
    // boards and a door are guessed.
    id: 'w314196638', name: 'the stable at Oberalpstrasse 20.1',
    exclude: [{ x: -2823.4, z: 9848, r: 3 }, { x: -2822.5, z: 9844.8, r: 3 }],
    floor: 337.84, storey: 3.3, base: 336.79, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 341.14, colour: C.greyLogs },
    winUpTo: 341.14,
    parts: [
      { ring: [[-2820.6, 9844.73], [-2820.87, 9851.53], [-2826.19, 9851.25], [-2825.98, 9844.62]], roof: 0 },
      { ring: [[-2820.25, 9848.5], [-2820.75, 9848.46], [-2820.6, 9844.73], [-2825.24, 9844.64], [-2824.96, 9841.25], [-2819.91, 9841.67]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2826.47, 345.35, 9844.11, -2823.71, 346.11, 9844.67, -2823.71, 346.11, 9844.17],
        [-2823.71, 346.11, 9844.17, -2823.71, 346.11, 9844.67, -2820.08, 345.27, 9844.24],
        [-2823.71, 346.11, 9844.67, -2823.79, 346.11, 9851.38, -2820.08, 345.27, 9844.24],
        [-2820.08, 345.27, 9844.24, -2823.79, 346.11, 9851.38, -2820.39, 345.32, 9852.06],
        [-2820.39, 345.32, 9852.06, -2823.79, 346.11, 9851.38, -2823.79, 346.11, 9851.88],
        [-2823.79, 346.11, 9851.88, -2823.79, 346.11, 9851.38, -2826.7, 345.31, 9851.72],
        [-2823.79, 346.11, 9851.38, -2823.71, 346.11, 9844.67, -2826.7, 345.31, 9851.72],
        [-2823.71, 346.11, 9844.67, -2826.47, 345.35, 9844.11, -2826.7, 345.31, 9851.72]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-2820.75, 345.49, 9848.46, -2820.25, 345.49, 9848.5, -2820.6, 345.28, 9844.73],
        [-2820.25, 345.49, 9848.5, -2820.08, 345.26, 9844.24, -2820.6, 345.28, 9844.73],
        [-2825.24, 345.3, 9844.64, -2824.74, 345.3, 9844.65, -2824.96, 345.12, 9841.25],
        [-2824.74, 345.3, 9844.65, -2820.6, 345.28, 9844.73, -2824.96, 345.12, 9841.25],
        [-2824.96, 345.12, 9841.25, -2820.6, 345.28, 9844.73, -2819.91, 345.12, 9841.67],
        [-2820.6, 345.28, 9844.73, -2820.08, 345.26, 9844.24, -2819.91, 345.12, 9841.67]
      ]
    }],
    outline: [[-2825.98, 9844.62], [-2826.19, 9851.25], [-2820.87, 9851.53], [-2820.75, 9848.46], [-2820.25, 9848.5], [-2819.91, 9841.67], [-2824.96, 9841.25], [-2825.24, 9844.64]],
    doors: [
      { on: [[-2820.25, 9848.5], [-2819.91, 9841.67]], s: 3.42, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable of 1968 at Oberalpstrasse 23.1 (ridge 350.1; batch 1 of 11/1730/918, 67 m²). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): a concrete foot under boards and a door are
    // guessed.
    id: 'w314196639', name: 'the stable at Oberalpstrasse 23.1',
    exclude: [{ x: -2811.8, z: 9851.1, r: 3 }],
    floor: 340.33, storey: 2.65, base: 339.28, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 342.98, colour: C.greyLogs },
    winUpTo: 342.98,
    parts: [
      { ring: [[-2806.52, 9847.83], [-2817.05, 9847.86], [-2817.15, 9853.87], [-2806.53, 9854.44]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2810.54, 350.09, 9855.04, -2810.54, 350.09, 9854.29, -2810.7, 350.05, 9855.03],
        [-2810.54, 350.09, 9854.29, -2810.53, 350.09, 9847.84, -2810.7, 350.05, 9855.03],
        [-2810.53, 350.09, 9847.84, -2810.53, 350.09, 9847.09, -2810.7, 350.05, 9855.03],
        [-2810.7, 350.05, 9855.03, -2810.53, 350.09, 9847.09, -2817.91, 348.28, 9854.57],
        [-2817.91, 348.28, 9854.57, -2810.53, 350.09, 9847.09, -2817.78, 348.31, 9847.11],
        [-2810.53, 350.09, 9847.09, -2810.53, 350.09, 9847.84, -2805.77, 349.27, 9847.08],
        [-2810.53, 350.09, 9847.84, -2810.54, 350.09, 9854.29, -2805.77, 349.27, 9847.08],
        [-2805.77, 349.27, 9847.08, -2810.54, 350.09, 9854.29, -2805.79, 349.27, 9855.22],
        [-2805.79, 349.27, 9855.22, -2810.54, 350.09, 9854.29, -2810.54, 350.09, 9855.04]
      ]
    }],
    outline: [[-2806.52, 9847.83], [-2817.05, 9847.86], [-2817.15, 9853.87], [-2806.53, 9854.44]],
    doors: [
      { on: [[-2817.05, 9847.86], [-2817.15, 9853.87]], s: 3.01, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2817.15, 9853.87], [-2806.53, 9854.44]], s: 5.32, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 at Oberalpstrasse 21.2 with a higher part up the slope (ridge 354.7; batches 6 and 5 of 11/1730/919,
    // 98 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): grey boards
    // over a rubble foot and a hay door are guessed after the huts and stables of the Oberalp (grey weathered logs and
    // boards on rubble feet, roofs of grey slabs).
    id: 'w314196642', name: 'the barn at Oberalpstrasse 21.2',
    exclude: [{ x: -2799.2, z: 9839.9, r: 3 }, { x: -2804.9, z: 9839.6, r: 3 }],
    floor: 341.56, storey: 2.76, base: 340.51, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 344.32, colour: C.greyLogs },
    winUpTo: 344.32,
    parts: [
      { ring: [[-2802.16, 9837.03], [-2797.63, 9836.15], [-2796.31, 9842.91], [-2800.84, 9843.77]], roof: 0 },
      { ring: [[-2800.84, 9843.77], [-2810.2, 9844.91], [-2810.91, 9839.08], [-2807.14, 9838.63], [-2807.57, 9834.93], [-2804.37, 9834.54], [-2803.95, 9838.01], [-2802, 9837.83]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2801.66, 354.71, 9839.56, -2797.14, 354.71, 9838.68, -2797.04, 353.68, 9835.27],
        [-2797.04, 353.68, 9835.27, -2797.14, 354.71, 9838.68, -2796.4, 354.71, 9838.53],
        [-2796.4, 354.71, 9838.53, -2797.14, 354.71, 9838.68, -2795.43, 353.02, 9843.5],
        [-2795.43, 353.02, 9843.5, -2797.14, 354.71, 9838.68, -2800.29, 353.02, 9844.46],
        [-2797.14, 354.71, 9838.68, -2801.66, 354.71, 9839.56, -2800.29, 353.02, 9844.46],
        [-2800.29, 353.02, 9844.46, -2801.66, 354.71, 9839.56, -2801.44, 353.05, 9844.6],
        [-2801.44, 353.05, 9844.6, -2801.66, 354.71, 9839.56, -2802.4, 354.71, 9839.71],
        [-2802.4, 354.71, 9839.71, -2801.66, 354.71, 9839.56, -2803.04, 353.68, 9836.44],
        [-2801.66, 354.71, 9839.56, -2797.04, 353.68, 9835.27, -2803.04, 353.68, 9836.44]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-2798.02, 348.63, 9843.25, -2798.76, 348.61, 9843.39, -2797.93, 348.3, 9843.99],
        [-2797.93, 348.3, 9843.99, -2798.76, 348.61, 9843.39, -2800.29, 348.22, 9844.46],
        [-2798.76, 348.61, 9843.39, -2800.41, 348.56, 9843.71, -2800.29, 348.22, 9844.46],
        [-2800.41, 348.56, 9843.71, -2800.45, 348.56, 9843.72, -2800.29, 348.22, 9844.46],
        [-2800.45, 348.56, 9843.72, -2800.5, 348.56, 9843.73, -2800.29, 348.22, 9844.46],
        [-2800.5, 348.56, 9843.73, -2800.84, 348.56, 9843.77, -2800.29, 348.22, 9844.46],
        [-2800.29, 348.22, 9844.46, -2800.84, 348.56, 9843.77, -2810.86, 348.22, 9845.74],
        [-2800.84, 348.56, 9843.77, -2810.55, 349.84, 9842.07, -2810.86, 348.22, 9845.74],
        [-2810.86, 348.22, 9845.74, -2810.55, 349.84, 9842.07, -2811.29, 349.84, 9842.16],
        [-2811.29, 349.84, 9842.16, -2810.55, 349.84, 9842.07, -2811.75, 348.51, 9838.43],
        [-2811.75, 348.51, 9838.43, -2810.55, 349.84, 9842.07, -2807.97, 348.51, 9837.97],
        [-2803.67, 347.18, 9833.7, -2808.4, 347.18, 9834.27, -2803.71, 347.2, 9833.76],
        [-2803.71, 347.2, 9833.76, -2808.4, 347.18, 9834.27, -2803.29, 348.43, 9837.2],
        [-2808.4, 347.18, 9834.27, -2807.97, 348.51, 9837.97, -2803.29, 348.43, 9837.2],
        [-2802.15, 348.44, 9837.09, -2803.29, 348.43, 9837.2, -2802, 348.71, 9837.83],
        [-2802, 348.71, 9837.83, -2803.29, 348.43, 9837.2, -2801.39, 349.84, 9840.96],
        [-2803.29, 348.43, 9837.2, -2807.97, 348.51, 9837.97, -2801.39, 349.84, 9840.96],
        [-2807.97, 348.51, 9837.97, -2810.55, 349.84, 9842.07, -2801.39, 349.84, 9840.96],
        [-2810.55, 349.84, 9842.07, -2800.84, 348.56, 9843.77, -2801.39, 349.84, 9840.96]
      ]
    }],
    outline: [[-2802, 9837.83], [-2803.95, 9838.01], [-2804.37, 9834.54], [-2807.57, 9834.93], [-2807.14, 9838.63], [-2810.91, 9839.08], [-2810.2, 9844.91], [-2800.84, 9843.77], [-2796.31, 9842.91], [-2797.63, 9836.15], [-2802.16, 9837.03]],
    doors: [
      { on: [[-2807.57, 9834.93], [-2807.14, 9838.63]], s: 1.86, w: 2.82, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2810.2, 9844.91], [-2800.84, 9843.77]], s: 4.71, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An alp hut of 1900 at Oberalpstrasse 17 (one storey in the register; ridge 352.2; batch 10 of 11/1730/919, 73 m²).
    // No photograph shows it (Mapillary has no views here; no web search for an unnamed building): grey weathered logs
    // over a rubble ground floor are guessed after the huts and stables of the Oberalp (grey weathered logs and boards on
    // rubble feet, roofs of grey slabs).
    id: 'w314196644', name: 'the hut at Oberalpstrasse 17',
    exclude: [{ x: -2801.2, z: 9816.1, r: 3 }],
    floor: 342.4, storey: 2.65, base: 341.35, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 345.05, colour: C.greyLogs },
    winUpTo: 345.05,
    parts: [
      { ring: [[-2800.36, 9813.27], [-2799.84, 9811.66], [-2801.34, 9811.15], [-2801.75, 9812.67], [-2805.73, 9811.31], [-2807.69, 9817.08], [-2796.39, 9820.94], [-2794.74, 9815.29]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2807.38, 352.22, 9813.84, -2806.67, 352.22, 9814.09, -2806.19, 350.88, 9810.36],
        [-2806.19, 350.88, 9810.36, -2806.67, 352.22, 9814.09, -2802.27, 350.88, 9811.7],
        [-2801.86, 350.31, 9810.18, -2802.27, 350.88, 9811.7, -2798.89, 350.31, 9811.19],
        [-2798.89, 350.31, 9811.19, -2802.27, 350.88, 9811.7, -2799.42, 350.93, 9812.81],
        [-2802.27, 350.88, 9811.7, -2806.67, 352.22, 9814.09, -2799.42, 350.93, 9812.81],
        [-2806.67, 352.22, 9814.09, -2795.5, 352.22, 9817.9, -2799.42, 350.93, 9812.81],
        [-2799.42, 350.93, 9812.81, -2795.5, 352.22, 9817.9, -2793.83, 350.96, 9814.82],
        [-2793.83, 350.96, 9814.82, -2795.5, 352.22, 9817.9, -2794.79, 352.22, 9818.14],
        [-2794.79, 352.22, 9818.14, -2795.5, 352.22, 9817.9, -2795.88, 351.34, 9821.9],
        [-2795.88, 351.34, 9821.9, -2795.5, 352.22, 9817.9, -2808.65, 351.34, 9817.55],
        [-2795.5, 352.22, 9817.9, -2806.67, 352.22, 9814.09, -2808.65, 351.34, 9817.55],
        [-2806.67, 352.22, 9814.09, -2807.38, 352.22, 9813.84, -2808.65, 351.34, 9817.55]
      ]
    }],
    outline: [[-2800.36, 9813.27], [-2799.84, 9811.66], [-2801.34, 9811.15], [-2801.75, 9812.67], [-2805.73, 9811.31], [-2807.69, 9817.08], [-2796.39, 9820.94], [-2794.74, 9815.29]],
    doors: [
      { on: [[-2805.73, 9811.31], [-2807.69, 9817.08]], s: 3.05, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2803.26, 9816.2, 353.12]]
  },
  {
    // An alp hut at Oberalpstrasse 25 (Alphütte in the register, three storeys) with a higher wing up the slope (ridge
    // 357.2; batches 8 and 4 of 11/1730/919, 156 m²). No photograph shows it (Mapillary has no views here; no web search
    // for an unnamed building): grey weathered logs over a rubble ground floor, two rows of small windows are guessed
    // after the huts and stables of the Oberalp (grey weathered logs and boards on rubble feet, roofs of grey slabs).
    id: 'w314196646', name: 'the alp hut at Oberalpstrasse 25',
    exclude: [{ x: -2790.9, z: 9804.4, r: 3 }, { x: -2786.9, z: 9798.7, r: 3 }],
    floor: 344.1, storey: 2.65, base: 343.05, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 346.75, colour: C.greyLogs },
    winUpTo: 349.4,
    parts: [
      { ring: [[-2795.47, 9798.48], [-2797.48, 9808.2], [-2786.41, 9810.5], [-2784.4, 9800.77]], roof: 0 },
      { ring: [[-2788.71, 9794.35], [-2783.02, 9796.17], [-2785.26, 9803.14], [-2790.92, 9801.32]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2796.79, 354.54, 9804.85, -2785.72, 354.54, 9807.14, -2790.92, 352.76, 9801.32],
        [-2790.92, 352.76, 9801.32, -2785.72, 354.54, 9807.14, -2785.26, 353, 9803.14],
        [-2784.18, 351.66, 9799.79, -2784.49, 352.04, 9800.75, -2783.22, 351.66, 9799.99],
        [-2784.49, 352.04, 9800.75, -2785.26, 353, 9803.14, -2783.22, 351.66, 9799.99],
        [-2783.22, 351.66, 9799.99, -2785.26, 353, 9803.14, -2784.74, 354.54, 9807.34],
        [-2785.26, 353, 9803.14, -2785.72, 354.54, 9807.14, -2784.74, 354.54, 9807.34],
        [-2784.74, 354.54, 9807.34, -2785.72, 354.54, 9807.14, -2785.64, 353.5, 9811.68],
        [-2785.72, 354.54, 9807.14, -2796.79, 354.54, 9804.85, -2785.64, 353.5, 9811.68],
        [-2785.64, 353.5, 9811.68, -2796.79, 354.54, 9804.85, -2798.67, 353.5, 9808.98],
        [-2798.67, 353.5, 9808.98, -2796.79, 354.54, 9804.85, -2797.77, 354.54, 9804.64],
        [-2797.77, 354.54, 9804.64, -2796.79, 354.54, 9804.85, -2796.24, 351.66, 9797.29],
        [-2796.79, 354.54, 9804.85, -2790.92, 352.76, 9801.32, -2796.24, 351.66, 9797.29],
        [-2790.92, 352.76, 9801.32, -2790.35, 352.04, 9799.54, -2796.24, 351.66, 9797.29],
        [-2790.35, 352.04, 9799.54, -2790.05, 351.66, 9798.58, -2796.24, 351.66, 9797.29]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-2790.68, 357.22, 9797.25, -2789.72, 357.22, 9797.56, -2789.36, 355.53, 9793.09],
        [-2789.36, 355.53, 9793.09, -2789.72, 357.22, 9797.56, -2781.76, 355.53, 9795.52],
        [-2789.72, 357.22, 9797.56, -2784.05, 357.22, 9799.38, -2781.76, 355.53, 9795.52],
        [-2781.76, 355.53, 9795.52, -2784.05, 357.22, 9799.38, -2783.1, 357.22, 9799.68],
        [-2783.1, 357.22, 9799.68, -2784.05, 357.22, 9799.38, -2784.61, 355.53, 9804.39],
        [-2784.61, 355.53, 9804.39, -2784.05, 357.22, 9799.38, -2792.17, 355.53, 9801.97],
        [-2784.05, 357.22, 9799.38, -2789.72, 357.22, 9797.56, -2792.17, 355.53, 9801.97],
        [-2789.72, 357.22, 9797.56, -2790.68, 357.22, 9797.25, -2792.17, 355.53, 9801.97]
      ]
    }],
    outline: [[-2795.47, 9798.48], [-2797.48, 9808.2], [-2786.41, 9810.5], [-2784.4, 9800.77], [-2784.49, 9800.75], [-2783.02, 9796.17], [-2788.71, 9794.35], [-2790.36, 9799.54]],
    doors: [
      { on: [[-2786.41, 9810.5], [-2784.4, 9800.77]], s: 4.97, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2789.12, 9805.51, 355.44]]
  },
  {
    // The mountain restaurant OberalpTraum at Oberalpstrasse 24 (an Alphütte of 1938 in the register, two storeys; ridge
    // 364.4; batch 1 of 11/1730/919, 115 m²). A photograph found by the web search for the OberalpTraum (fairly sure: an
    // alp hut on the meadow, its guests on the balcony, the inn's heart sign) shows its long side: dark weathered logs
    // from a low rubble foot up, small windows with flower boxes, a balcony with steps up to it, a chimney. The other
    // sides are guessed.
    id: 'w314196645', name: 'the OberalpTraum',
    exclude: [{ x: -2772.2, z: 9822.6, r: 3 }],
    floor: 352.4, storey: 3.14, base: 351.35, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.6,
    timber: { from: 353.2, colour: C.logs },
    winUpTo: 358.68,
    parts: [
      { ring: [[-2765.28, 9817.38], [-2769.33, 9816.9], [-2769.66, 9819.65], [-2778.26, 9818.63], [-2779.22, 9826.72], [-2766.56, 9828.21]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2779.7, 364.43, 9822.25, -2778.7, 364.43, 9822.36, -2779.14, 362.8, 9817.52],
        [-2779.14, 362.8, 9817.52, -2778.7, 364.43, 9822.36, -2770.53, 362.8, 9818.54],
        [-2778.7, 364.43, 9822.36, -2766.05, 364.43, 9823.86, -2770.53, 362.8, 9818.54],
        [-2770.2, 361.85, 9815.8, -2770.53, 362.8, 9818.54, -2764.17, 361.85, 9816.51],
        [-2770.53, 362.8, 9818.54, -2766.05, 364.43, 9823.86, -2764.17, 361.85, 9816.51],
        [-2764.17, 361.85, 9816.51, -2766.05, 364.43, 9823.86, -2765.06, 364.43, 9823.98],
        [-2765.06, 364.43, 9823.98, -2766.05, 364.43, 9823.86, -2765.69, 362.66, 9829.32],
        [-2765.69, 362.66, 9829.32, -2766.05, 364.43, 9823.86, -2780.33, 362.66, 9827.59],
        [-2766.05, 364.43, 9823.86, -2778.7, 364.43, 9822.36, -2780.33, 362.66, 9827.59],
        [-2778.7, 364.43, 9822.36, -2779.7, 364.43, 9822.25, -2780.33, 362.66, 9827.59]
      ]
    }],
    outline: [[-2765.28, 9817.38], [-2769.33, 9816.9], [-2769.66, 9819.65], [-2778.26, 9818.63], [-2779.22, 9826.72], [-2766.56, 9828.21]],
    balconies: [
      { on: [[-2778.26, 9818.63], [-2779.22, 9826.72]], s0: 0.5, s1: 7.5, floors: [355.54, 358.68], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-2778.26, 9818.63], [-2779.22, 9826.72]], s: 4.07, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2774.68, 9823.75, 365.33]]
  }
];
lowerHouses('oberalpstrasse', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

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
  village: [-4000, 100, 9615, -4035, 80, 9525],
  veltlinerstuebli: [-4016, 79.5, 9568, -4001, 83, 9551],
  furra: [-3930, 115, 9640, -3960, 88, 9560],
  sawmill: [-4090, 55, 9850, -4062, 35, 9800],
  oberalp: [-2820, 375, 9760, -2815, 342, 9825]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
