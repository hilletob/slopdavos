// The farms, alpine huts and houses on the Stafelalp side of Frauenkirch, west of the Landwasser (js/staflerstrasse.js),
// grouped by hamlet: the house, stable and huts of the Chummeralp, the huts of the Stafelalp with the Berghaus Stafelalp, the
// huts, stables and holiday chalets of the Erbalp and the Frauentobel, the farmhouses, barns and newer houses along the lower
// Staflerstrasse, the Lärchenweg and the Lusiweg (the Thomischhus, the farmhouse of 1679 at Staflerstrasse 3), and the farms
// of the Mattaweg (Haus Höhi, Haus Rupp of 1580, the new stable and shed): fifty-nine buildings by hand in one module (and a
// lean-to the survey has at the ground), each its surveyed volumes, its roofs and its look. Pure data and frame maths, shared
// by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
// Photographs: Mapillary has no street view of any of these buildings. Web searches for the named ones found the Berghaus
// Stafelalp and its alp (the restaurant's and visitors' photographs); for the Thomischhus, Haus Höhi and Haus Rupp they found
// other houses of Frauenkirch. The rest: the Stafelalp's and the Chummeralp's huts of dark (or silver-grey) weathered logs on
// whitewashed stone feet under grey slab roofs, Walser farmhouses (a whitewashed ground floor under dark logs), stables and
// barns of dark boards on rubble feet, the newer chalets white under larch boards, all built in that style; each building's
// note says what is guessed.
import { lowerHouses } from './house-heights.js';
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

// the nominal storey the walls' material draws its window grid on (a house's own storey scales it)
export const STOREY = 2.9;
// a window (nominal m over its storey's foot), its half width; the bays' spacing along a wall (scaled by a house's `bay`)
export const WIN = { lo: 0.9, hi: 2.2, half: 0.58 };
export const BAY = 2.7;
// the decals' atlas: the Berghaus Stafelalp's name ([x, y, w, h] px)
export const ATLAS_SIZE = [512, 192];
export const ATLAS = { stafelalp: [0, 0, 512, 176] };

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
    // The house and stable of 1828 at Chummeralpstrasse 39 (39, 39a and 39.1 in the register): the house under the higher
    // saddle roof to the south-west (ridge 444.2; batch 4 of 11/1723/976, 46 m²), the stable under the lower one
    // north-east of it (ridge 441.4; batch 0). Mapillary has no photograph of it and the web search found none: a
    // whitewashed stone ground floor under dark logs is guessed after the huts of the Chummeralp above the Stafelalp
    // (about 1980–2000 m); the stable dark boards over a rubble foot.
    id: 'w307584619', name: 'the farm at Chummeralpstrasse 39',
    exclude: [{ x: -4084.9, z: 3686.6, r: 3 }, { x: -4080.6, z: 3679.8, r: 3 }],
    floor: 433.93, storey: 2.73, base: 432.88, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 439.39, colour: C.logs },
    parts: [
      { ring: [[-4080.21, 3685.62], [-4085.76, 3681.93], [-4089.56, 3687.66], [-4084.01, 3691.34]], roof: 0 },
      { ring: [[-4075.65, 3679.78], [-4082.4, 3675.3], [-4085.61, 3679.86], [-4078.8, 3684.38]], roof: 1, colour: C.barn, timber: 'all' }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4088.41, 444.18, 3684.11, -4087.57, 444.18, 3684.66, -4086.04, 441.97, 3680.54],
        [-4086.04, 441.97, 3680.54, -4087.57, 444.18, 3684.66, -4078.82, 441.97, 3685.33],
        [-4087.57, 444.18, 3684.66, -4082.02, 444.18, 3688.35, -4078.82, 441.97, 3685.33],
        [-4078.82, 441.97, 3685.33, -4082.02, 444.18, 3688.35, -4081.19, 444.18, 3688.9],
        [-4081.19, 444.18, 3688.9, -4082.02, 444.18, 3688.35, -4083.73, 442.19, 3692.73],
        [-4082.02, 444.18, 3688.35, -4087.57, 444.18, 3684.66, -4083.73, 442.19, 3692.73],
        [-4083.73, 442.19, 3692.73, -4087.57, 444.18, 3684.66, -4090.95, 442.19, 3687.94],
        [-4087.57, 444.18, 3684.66, -4088.41, 444.18, 3684.11, -4090.95, 442.19, 3687.94]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-4074.25, 439.86, 3679.51, -4077.04, 441.41, 3681.81, -4076.21, 441.41, 3682.36],
        [-4076.21, 441.41, 3682.36, -4077.04, 441.41, 3681.81, -4078.53, 440.08, 3685.76],
        [-4077.04, 441.41, 3681.81, -4083.81, 441.41, 3677.32, -4078.53, 440.08, 3685.76],
        [-4078.53, 440.08, 3685.76, -4083.81, 441.41, 3677.32, -4087.01, 440.08, 3680.13],
        [-4087.01, 440.08, 3680.13, -4083.81, 441.41, 3677.32, -4084.65, 441.41, 3676.76],
        [-4084.65, 441.41, 3676.76, -4083.81, 441.41, 3677.32, -4082.65, 439.86, 3673.93],
        [-4083.81, 441.41, 3677.32, -4077.04, 441.41, 3681.81, -4082.65, 439.86, 3673.93],
        [-4077.04, 441.41, 3681.81, -4074.25, 439.86, 3679.51, -4082.65, 439.86, 3673.93]
      ]
    }],
    outline: [[-4080.21, 3685.62], [-4085.76, 3681.93], [-4089.56, 3687.66], [-4084.01, 3691.34]],
    more: [{ id: 'w307584619', ring: [[-4075.65, 3679.78], [-4082.4, 3675.3], [-4085.61, 3679.86], [-4078.8, 3684.38]] }],
    doors: [
      { on: [[-4080.21, 3685.62], [-4085.76, 3681.93]], s: 3.33, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4086.38, 3686.54, 445.08]]
  },
  {
    // A hunting hut (Jagdhütte) of 1900 at Chummeralpstrasse 37 (one storey) under a saddle roof (ridge 441.5; batch 1 of
    // 11/1723/976, 83 m²) and the higher small part at its north-west end (ridge 442.6; batch 3). Mapillary has no
    // photograph of it and the web search found none: a whitewashed foot under silver-grey logs is guessed after the huts
    // of the Chummeralp above the Stafelalp (about 1980–2000 m).
    id: 'w307584627', name: 'the hunting hut at Chummeralpstrasse 37',
    exclude: [{ x: -4070.9, z: 3666.9, r: 3 }, { x: -4067.9, z: 3672.5, r: 3 }],
    floor: 432.4, storey: 2.91, base: 431.35, colour: C.white, shutters: SHUTTERS.brown, bay: 1.4, plinth: 0.35,
    timber: { from: 435.31, colour: C.greyLogs },
    parts: [
      { ring: [[-4074.93, 3667.16], [-4069.69, 3663.1], [-4066.89, 3666.89], [-4072.11, 3670.75]], roof: 0 },
      { ring: [[-4067.32, 3665.85], [-4061.84, 3672.61], [-4070.44, 3679.22], [-4073.86, 3674.78], [-4070.96, 3672.64], [-4072.92, 3669.98]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4072.59, 442.57, 3664.4, -4072.14, 442.57, 3665, -4069.54, 441.14, 3662.04],
        [-4069.54, 441.14, 3662.04, -4072.14, 442.57, 3665, -4065.84, 441.14, 3667.05],
        [-4072.14, 442.57, 3665, -4069.38, 442.57, 3668.74, -4065.84, 441.14, 3667.05],
        [-4065.84, 441.14, 3667.05, -4069.38, 442.57, 3668.74, -4068.94, 442.57, 3669.34],
        [-4068.94, 442.57, 3669.34, -4069.38, 442.57, 3668.74, -4072.25, 441.2, 3671.78],
        [-4069.38, 442.57, 3668.74, -4072.14, 442.57, 3665, -4072.25, 441.2, 3671.78],
        [-4072.25, 441.2, 3671.78, -4072.14, 442.57, 3665, -4075.99, 441.14, 3667.03],
        [-4072.14, 442.57, 3665, -4072.59, 442.57, 3664.4, -4075.99, 441.14, 3667.03]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-4073.1, 440.09, 3669.49, -4073.62, 439.82, 3669.88, -4072.79, 440.09, 3669.89],
        [-4072.79, 440.09, 3669.89, -4073.62, 439.82, 3669.88, -4072.11, 440.1, 3670.75],
        [-4069.38, 441.48, 3668.74, -4064.79, 441.48, 3674.96, -4066.89, 440.28, 3666.89],
        [-4067.84, 440.28, 3665.61, -4067.54, 440.28, 3666.01, -4067.23, 439.99, 3665.16],
        [-4067.54, 440.28, 3666.01, -4066.89, 440.28, 3666.89, -4067.23, 439.99, 3665.16],
        [-4067.23, 439.99, 3665.16, -4066.89, 440.28, 3666.89, -4061.14, 439.82, 3672.69],
        [-4066.89, 440.28, 3666.89, -4064.79, 441.48, 3674.96, -4061.14, 439.82, 3672.69],
        [-4061.14, 439.82, 3672.69, -4064.79, 441.48, 3674.96, -4064.49, 441.48, 3675.36],
        [-4071.66, 439.82, 3672.53, -4074.57, 438.38, 3674.68, -4071.36, 439.82, 3672.93],
        [-4074.57, 438.38, 3674.68, -4070.55, 438.43, 3679.91, -4071.36, 439.82, 3672.93],
        [-4071.36, 439.82, 3672.93, -4070.55, 438.43, 3679.91, -4067.98, 439.82, 3677.51],
        [-4070.55, 438.43, 3679.91, -4067.69, 439.82, 3677.92, -4067.98, 439.82, 3677.51],
        [-4067.69, 439.82, 3677.92, -4064.49, 441.48, 3675.36, -4067.98, 439.82, 3677.51],
        [-4064.49, 441.48, 3675.36, -4064.79, 441.48, 3674.96, -4067.98, 439.82, 3677.51],
        [-4067.98, 439.82, 3677.51, -4064.79, 441.48, 3674.96, -4071.36, 439.82, 3672.94],
        [-4064.79, 441.48, 3674.96, -4069.38, 441.48, 3668.74, -4071.36, 439.82, 3672.94],
        [-4071.36, 439.82, 3672.94, -4069.38, 441.48, 3668.74, -4071.66, 439.82, 3672.53],
        [-4069.38, 441.48, 3668.74, -4072.11, 440.1, 3670.75, -4071.66, 439.82, 3672.53],
        [-4072.11, 440.1, 3670.75, -4073.62, 439.82, 3669.88, -4071.66, 439.82, 3672.53]
      ]
    }],
    outline: [[-4072.92, 3669.98], [-4070.96, 3672.64], [-4073.86, 3674.78], [-4070.44, 3679.22], [-4061.84, 3672.61], [-4067.32, 3665.85], [-4067.54, 3666.01], [-4069.69, 3663.1], [-4074.93, 3667.16], [-4072.79, 3669.88]],
    doors: [
      { on: [[-4066.89, 3666.89], [-4069.69, 3663.1]], s: 2.36, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4068.39, 3671.59, 442.38]]
  },
  {
    // A shepherds' hut (Hirtenhütte) of 1900 at Chummeralpstrasse 34 (one storey) by the bend of the alp road, under a
    // saddle roof (ridge 428.3; batch 1 of 11/1724/976, 79 m²). Mapillary has no photograph of it and the web search found
    // none: a whitewashed foot under silver-grey logs and green shutters are guessed after the huts of the Chummeralp
    // above the Stafelalp (about 1980–2000 m).
    id: 'w307584625', name: 'the shepherds\' hut at Chummeralpstrasse 34',
    exclude: [{ x: -3996.1, z: 3663.8, r: 3 }],
    floor: 419.08, storey: 2.65, base: 418.03, colour: C.white, shutters: SHUTTERS.green, bay: 1.4, plinth: 0.35,
    timber: { from: 421.73, colour: C.greyLogs },
    parts: [
      { ring: [[-3995.36, 3660.04], [-3997.68, 3658.12], [-4002.39, 3663.98], [-3995.6, 3669.61], [-3990.74, 3663.76], [-3991.46, 3663.16], [-3989.94, 3661.33], [-3993.79, 3658.14]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3993.22, 428.26, 3666.75, -4000.06, 428.26, 3661.08, -4003.09, 425.79, 3664.05],
        [-4003.09, 425.79, 3664.05, -4000.06, 428.26, 3661.08, -4000.45, 428.26, 3660.76],
        [-4000.45, 428.26, 3660.76, -4000.06, 428.26, 3661.08, -3997.75, 425.44, 3657.41],
        [-3997.75, 425.44, 3657.41, -4000.06, 428.26, 3661.08, -3995.43, 425.44, 3659.34],
        [-4000.06, 428.26, 3661.08, -3993.22, 428.26, 3666.75, -3995.43, 425.44, 3659.34],
        [-3989.24, 423.83, 3661.26, -3993.85, 423.83, 3657.44, -3990.76, 425.39, 3663.1],
        [-3993.85, 423.83, 3657.44, -3995.43, 425.44, 3659.34, -3990.76, 425.39, 3663.1],
        [-3995.43, 425.44, 3659.34, -3993.22, 428.26, 3666.75, -3990.76, 425.39, 3663.1],
        [-3990.76, 425.39, 3663.1, -3993.22, 428.26, 3666.75, -3990.04, 425.39, 3663.69],
        [-3990.04, 425.39, 3663.69, -3993.22, 428.26, 3666.75, -3992.84, 428.26, 3667.07],
        [-3992.84, 428.26, 3667.07, -3993.22, 428.26, 3666.75, -3995.53, 425.78, 3670.32],
        [-3993.22, 428.26, 3666.75, -4003.09, 425.79, 3664.05, -3995.53, 425.78, 3670.32]
      ]
    }],
    outline: [[-3995.36, 3660.04], [-3997.68, 3658.12], [-4002.39, 3663.98], [-3995.6, 3669.61], [-3990.74, 3663.76], [-3991.46, 3663.16], [-3989.94, 3661.33], [-3993.79, 3658.14]],
    doors: [
      { on: [[-3995.6, 3669.61], [-3990.74, 3663.76]], s: 3.8, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3998.36, 3663.66, 429.16]]
  },
  {
    // A hut of 1900 at Staflerstrasse 15 (one storey) under a saddle roof over a notched plan (ridge 344.5; batch 1 of
    // 11/1727/982, 75 m²). Web photographs of the Berghaus Stafelalp and its alp (the restaurant's and visitors', sure for
    // the alp: its name on the gable, the cluster of huts) show huts of dark brown weathered logs on a whitewashed stone
    // foot where the slope drops, small windows in white frames, grey stone-slab roofs; this hut is built in that look
    // (guessed).
    id: 'w132452126', name: 'the hut at Staflerstrasse 15',
    exclude: [{ x: -3382.8, z: 2982.4, r: 3 }],
    floor: 336.35, storey: 2.8, base: 335.3, colour: C.white, shutters: SHUTTERS.none, bay: 1.4, plinth: 0.35,
    timber: { from: 339.15, colour: C.logs },
    parts: [
      { ring: [[-3387.81, 2983.94], [-3385.42, 2982.98], [-3387.45, 2977.92], [-3382.1, 2975.76], [-3377.58, 2986.99], [-3382.94, 2989.14], [-3384.62, 2984.96], [-3387.01, 2985.92]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3385.42, 343.03, 2982.98, -3385.79, 343.03, 2982.05, -3386.34, 342.75, 2983.35],
        [-3385.79, 343.03, 2982.05, -3389.11, 342.04, 2983.39, -3386.34, 342.75, 2983.35],
        [-3389.11, 342.04, 2983.39, -3387.57, 342.04, 2987.22, -3386.34, 342.75, 2983.35],
        [-3386.34, 342.75, 2983.35, -3387.57, 342.04, 2987.22, -3385.55, 342.75, 2985.33],
        [-3384.62, 343.03, 2984.96, -3385.55, 342.75, 2985.33, -3384.25, 343.03, 2985.89],
        [-3385.55, 342.75, 2985.33, -3387.57, 342.04, 2987.22, -3384.25, 343.03, 2985.89],
        [-3383.49, 343.2, 2990.44, -3380.67, 344.5, 2988.23, -3385.55, 343.2, 2985.33],
        [-3385.55, 343.2, 2985.33, -3380.67, 344.5, 2988.23, -3386.34, 343.2, 2983.35],
        [-3380.67, 344.5, 2988.23, -3385.19, 344.5, 2977.01, -3386.34, 343.2, 2983.35],
        [-3386.34, 343.2, 2983.35, -3385.19, 344.5, 2977.01, -3388.75, 343.2, 2977.36],
        [-3388.75, 343.2, 2977.36, -3385.19, 344.5, 2977.01, -3385.56, 344.5, 2976.08],
        [-3385.56, 344.5, 2976.08, -3385.19, 344.5, 2977.01, -3381.54, 343.03, 2974.46],
        [-3385.19, 344.5, 2977.01, -3380.67, 344.5, 2988.23, -3381.54, 343.03, 2974.46],
        [-3381.54, 343.03, 2974.46, -3380.67, 344.5, 2988.23, -3376.28, 343.03, 2987.54],
        [-3376.28, 343.03, 2987.54, -3380.67, 344.5, 2988.23, -3380.3, 344.5, 2989.16],
        [-3380.67, 344.5, 2988.23, -3383.49, 343.2, 2990.44, -3380.3, 344.5, 2989.16]
      ]
    }],
    outline: [[-3387.81, 2983.94], [-3385.42, 2982.98], [-3387.45, 2977.92], [-3382.1, 2975.76], [-3377.58, 2986.99], [-3382.94, 2989.14], [-3384.62, 2984.96], [-3387.01, 2985.92]],
    doors: [
      { on: [[-3382.1, 2975.76], [-3387.45, 2977.92]], s: 2.88, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3384.55, 2980.99, 345.4]]
  },
  {
    // A hut of 1916 at Staflerstrasse 17 (one storey) under a saddle roof (ridge 347.3; batch 5 of 11/1728/982, 100 m²).
    // Web photographs of the Berghaus Stafelalp and its alp (the restaurant's and visitors', sure for the alp: its name on
    // the gable, the cluster of huts) show huts of dark brown weathered logs on a whitewashed stone foot where the slope
    // drops, small windows in white frames, grey stone-slab roofs; this hut is built in that look (guessed), brown
    // shutters.
    id: 'w132452114', name: 'the hut at Staflerstrasse 17',
    exclude: [{ x: -3372.7, z: 2967.8, r: 3 }],
    floor: 337.49, storey: 2.65, base: 336.44, colour: C.white, shutters: SHUTTERS.brown, bay: 1.4, plinth: 0.35,
    timber: { from: 342.79, colour: C.logs },
    parts: [
      { ring: [[-3370.73, 2975.1], [-3365.39, 2968.95], [-3375.85, 2960.59], [-3380.14, 2966.33]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3378.24, 347.34, 2963.8, -3368.36, 347.34, 2972.38, -3363.95, 345.21, 2968.82],
        [-3363.95, 345.21, 2968.82, -3368.36, 347.34, 2972.38, -3367.61, 347.34, 2973.03],
        [-3367.61, 347.34, 2973.03, -3368.36, 347.34, 2972.38, -3370.66, 345.47, 2976.54],
        [-3370.66, 345.47, 2976.54, -3368.36, 347.34, 2972.38, -3381.47, 345.68, 2966.45],
        [-3368.36, 347.34, 2972.38, -3378.24, 347.34, 2963.8, -3381.47, 345.68, 2966.45],
        [-3381.47, 345.68, 2966.45, -3378.24, 347.34, 2963.8, -3379, 347.34, 2963.14],
        [-3379, 347.34, 2963.14, -3378.24, 347.34, 2963.8, -3376.03, 345.45, 2959.16],
        [-3378.24, 347.34, 2963.8, -3363.95, 345.21, 2968.82, -3376.03, 345.45, 2959.16]
      ]
    }],
    outline: [[-3370.73, 2975.1], [-3365.39, 2968.95], [-3375.85, 2960.59], [-3380.14, 2966.33]],
    doors: [
      { on: [[-3375.85, 2960.59], [-3380.14, 2966.33]], s: 3.58, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3371.01, 2968.89, 348.24]]
  },
  {
    // An alpine hut (Alphütte) at Staflerstrasse 19 (one storey) under a saddle roof (ridge 345.2; batch 10 of
    // 11/1728/983, 77 m²). Web photographs of the Berghaus Stafelalp and its alp (the restaurant's and visitors', sure for
    // the alp: its name on the gable, the cluster of huts) show huts of dark brown weathered logs on a whitewashed stone
    // foot where the slope drops, small windows in white frames, grey stone-slab roofs; this hut is built in that look
    // (guessed), its logs weathered silver.
    id: 'w132452118', name: 'the Alphütte at Staflerstrasse 19',
    exclude: [{ x: -3364.4, z: 2959, r: 3 }],
    floor: 337.01, storey: 3.3, base: 335.96, colour: C.white, shutters: SHUTTERS.none, bay: 1.4, plinth: 0.35,
    timber: { from: 340.31, colour: C.greyLogs },
    parts: [
      { ring: [[-3357.74, 2960.47], [-3367.59, 2952.56], [-3371.13, 2956.79], [-3362.21, 2965.5]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3360.14, 345.24, 2963.18, -3369.51, 345.24, 2954.85, -3372.15, 344.18, 2956.84],
        [-3372.15, 344.18, 2956.84, -3369.51, 345.24, 2954.85, -3370.07, 345.24, 2954.35],
        [-3370.07, 345.24, 2954.35, -3369.51, 345.24, 2954.85, -3367.7, 344.07, 2951.51],
        [-3367.7, 344.07, 2951.51, -3369.51, 345.24, 2954.85, -3356.65, 343.85, 2960.38],
        [-3369.51, 345.24, 2954.85, -3360.14, 345.24, 2963.18, -3356.65, 343.85, 2960.38],
        [-3356.65, 343.85, 2960.38, -3360.14, 345.24, 2963.18, -3359.58, 345.24, 2963.67],
        [-3359.58, 345.24, 2963.67, -3360.14, 345.24, 2963.18, -3362.17, 343.97, 2966.59],
        [-3360.14, 345.24, 2963.18, -3372.15, 344.18, 2956.84, -3362.17, 343.97, 2966.59]
      ]
    }],
    outline: [[-3357.74, 2960.47], [-3367.59, 2952.56], [-3371.13, 2956.79], [-3362.21, 2965.5]],
    doors: [
      { on: [[-3367.59, 2952.56], [-3371.13, 2956.79]], s: 2.76, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3367, 2958.28, 346.14]]
  },
  {
    // An alpine hut (Alphütte) at Staflerstrasse 11 (one storey) under a saddle roof (ridge 343.3; batch 9 of 11/1728/982,
    // 70 m²) and its lean-to at the south-west end (ridge 341.4; batch 8, without an OpenStreetMap footprint of its own).
    // Web photographs of the Berghaus Stafelalp and its alp (the restaurant's and visitors', sure for the alp: its name on
    // the gable, the cluster of huts) show huts of dark brown weathered logs on a whitewashed stone foot where the slope
    // drops, small windows in white frames, grey stone-slab roofs; this hut is built in that look (guessed), its lean-to
    // of boards.
    id: 'w132452130', name: 'the Alphütte at Staflerstrasse 11',
    exclude: [{ x: -3361.9, z: 3010.5, r: 3 }, { x: -3364.1, z: 3015.4, r: 3 }],
    floor: 334.31, storey: 3.3, base: 333.26, colour: C.white, shutters: SHUTTERS.none, bay: 1.4, plinth: 0.35,
    timber: { from: 337.61, colour: C.logs },
    parts: [
      { ring: [[-3367.99, 3009.79], [-3363.08, 3004.58], [-3355.96, 3011.3], [-3360.88, 3016.51]], roof: 0 },
      { ring: [[-3360.9, 3016.49], [-3362.91, 3018.52], [-3364.99, 3016.45], [-3365.26, 3016.73], [-3367.81, 3014.18], [-3365.65, 3012]], roof: 1, colour: C.barn, timber: 'all' }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3365.72, 343.27, 3006.65, -3365.35, 343.27, 3006.99, -3363.1, 341.24, 3003.88],
        [-3363.1, 341.24, 3003.88, -3365.35, 343.27, 3006.99, -3355.25, 341.24, 3011.28],
        [-3365.35, 343.27, 3006.99, -3358.24, 343.27, 3013.71, -3355.25, 341.24, 3011.28],
        [-3355.25, 341.24, 3011.28, -3358.24, 343.27, 3013.71, -3357.87, 343.27, 3014.06],
        [-3357.87, 343.27, 3014.06, -3358.24, 343.27, 3013.71, -3360.86, 341.47, 3017.21],
        [-3358.24, 343.27, 3013.71, -3365.35, 343.27, 3006.99, -3360.86, 341.47, 3017.21],
        [-3360.86, 341.47, 3017.21, -3365.35, 343.27, 3006.99, -3368.7, 341.47, 3009.81],
        [-3365.35, 343.27, 3006.99, -3365.72, 343.27, 3006.65, -3368.7, 341.47, 3009.81]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3365.26, 339.89, 3017.43, -3364.99, 340.01, 3017.16, -3368.52, 339.89, 3014.18],
        [-3366.01, 341.03, 3011.66, -3368.52, 339.89, 3014.18, -3365.65, 341.04, 3012],
        [-3368.52, 339.89, 3014.18, -3364.99, 340.01, 3017.16, -3365.65, 341.04, 3012],
        [-3365.65, 341.04, 3012, -3364.99, 340.01, 3017.16, -3360.9, 341.09, 3016.49],
        [-3360.14, 341.43, 3015.73, -3360.88, 341.09, 3016.51, -3359.79, 341.43, 3016.08],
        [-3359.79, 341.43, 3016.08, -3360.88, 341.09, 3016.51, -3362.91, 340.01, 3019.22],
        [-3360.88, 341.09, 3016.51, -3360.9, 341.09, 3016.49, -3362.91, 340.01, 3019.22],
        [-3360.9, 341.09, 3016.49, -3364.99, 340.01, 3017.16, -3362.91, 340.01, 3019.22]
      ]
    }],
    outline: [[-3360.88, 3016.51], [-3355.96, 3011.3], [-3363.08, 3004.58], [-3367.99, 3009.79], [-3365.65, 3012], [-3367.81, 3014.18], [-3365.26, 3016.73], [-3364.99, 3016.45], [-3362.91, 3018.52], [-3360.9, 3016.49]],
    doors: [
      { on: [[-3355.96, 3011.3], [-3363.08, 3004.58]], s: 4.9, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3363.59, 3009.9, 344.17]]
  },
  {
    // A hut of 1900 at Staflerstrasse 21 (one storey) under a saddle roof (ridge 346.0; batch 1 of 11/1728/983, 91 m²) and
    // its lean-to at the north-west end (ridge 344.8; batch 2, without an OpenStreetMap footprint of its own). Web
    // photographs of the Berghaus Stafelalp and its alp (the restaurant's and visitors', sure for the alp: its name on the
    // gable, the cluster of huts) show huts of dark brown weathered logs on a whitewashed stone foot where the slope
    // drops, small windows in white frames, grey stone-slab roofs; this hut is built in that look (guessed), its lean-to
    // of boards.
    id: 'w132452115', name: 'the hut at Staflerstrasse 21',
    exclude: [{ x: -3356.5, z: 2939.1, r: 3 }, { x: -3351.4, z: 2942.3, r: 3 }],
    floor: 336.15, storey: 3.3, base: 335.1, colour: C.white, shutters: SHUTTERS.none, bay: 1.4, plinth: 0.35,
    timber: { from: 339.45, colour: C.logs },
    parts: [
      { ring: [[-3357.37, 2943.62], [-3359.45, 2942.3], [-3354.93, 2935.2], [-3352.83, 2936.53]], roof: 0, colour: C.barn, timber: 'all' },
      { ring: [[-3357.92, 2944.48], [-3350.99, 2949.19], [-3344.99, 2940.37], [-3352.16, 2935.49]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3357.91, 344.78, 2944.46, -3357.37, 344.78, 2943.62, -3360.83, 343.95, 2942.61],
        [-3360.83, 343.95, 2942.61, -3357.37, 344.78, 2943.62, -3355.24, 343.95, 2933.82],
        [-3357.37, 344.78, 2943.62, -3352.83, 344.79, 2936.54, -3355.24, 343.95, 2933.82],
        [-3352.83, 344.79, 2936.54, -3352.29, 344.79, 2935.69, -3355.24, 343.95, 2933.82]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3356.1, 345.98, 2939.78, -3355.28, 345.98, 2940.35, -3352.45, 343.3, 2934.09],
        [-3352.45, 343.3, 2934.09, -3355.28, 345.98, 2940.35, -3343.6, 343.3, 2940.1],
        [-3355.28, 345.98, 2940.35, -3348.23, 345.98, 2945.14, -3343.6, 343.3, 2940.1],
        [-3343.6, 343.3, 2940.1, -3348.23, 345.98, 2945.14, -3347.41, 345.98, 2945.7],
        [-3347.41, 345.98, 2945.7, -3348.23, 345.98, 2945.14, -3350.73, 343.9, 2950.58],
        [-3350.73, 343.9, 2950.58, -3348.23, 345.98, 2945.14, -3359.29, 343.9, 2944.76],
        [-3348.23, 345.98, 2945.14, -3355.28, 345.98, 2940.35, -3359.29, 343.9, 2944.76],
        [-3355.28, 345.98, 2940.35, -3356.1, 345.98, 2939.78, -3359.29, 343.9, 2944.76]
      ]
    }],
    outline: [[-3357.92, 2944.48], [-3350.99, 2949.19], [-3344.99, 2940.37], [-3352.16, 2935.49], [-3352.83, 2936.53], [-3354.93, 2935.2], [-3359.45, 2942.3], [-3357.37, 2943.62]],
    doors: [
      { on: [[-3354.93, 2935.2], [-3359.45, 2942.3]], s: 4.21, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3353.57, 2942.6, 346.88]]
  },
  {
    // An alpine hut (Alphütte) of 1935 at Staflerstrasse 13 (one storey) under a saddle roof (ridge 342.8; batch 3 of
    // 11/1728/982, 64 m²). Web photographs of the Berghaus Stafelalp and its alp (the restaurant's and visitors', sure for
    // the alp: its name on the gable, the cluster of huts) show huts of dark brown weathered logs on a whitewashed stone
    // foot where the slope drops, small windows in white frames, grey stone-slab roofs; this hut is built in that look
    // (guessed).
    id: 'w132452119', name: 'the Alphütte at Staflerstrasse 13',
    exclude: [{ x: -3349.7, z: 2981.8, r: 3 }],
    floor: 333.73, storey: 2.65, base: 332.68, colour: C.white, shutters: SHUTTERS.green, bay: 1.4, plinth: 0.35,
    timber: { from: 339.03, colour: C.logs },
    parts: [
      { ring: [[-3344.12, 2981.14], [-3350.63, 2976.2], [-3355.37, 2982.45], [-3348.86, 2987.39]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3356.77, 341.44, 2982.64, -3353.17, 342.76, 2979.55, -3353.97, 342.76, 2978.94],
        [-3353.97, 342.76, 2978.94, -3353.17, 342.76, 2979.55, -3350.82, 341.13, 2974.8],
        [-3350.82, 341.13, 2974.8, -3353.17, 342.76, 2979.55, -3342.72, 341.13, 2980.95],
        [-3353.17, 342.76, 2979.55, -3346.65, 342.76, 2984.49, -3342.72, 341.13, 2980.95],
        [-3342.72, 341.13, 2980.95, -3346.65, 342.76, 2984.49, -3345.86, 342.76, 2985.09],
        [-3345.86, 342.76, 2985.09, -3346.65, 342.76, 2984.49, -3348.66, 341.44, 2988.79],
        [-3346.65, 342.76, 2984.49, -3353.17, 342.76, 2979.55, -3348.66, 341.44, 2988.79],
        [-3353.17, 342.76, 2979.55, -3356.77, 341.44, 2982.64, -3348.66, 341.44, 2988.79]
      ]
    }],
    outline: [[-3344.12, 2981.14], [-3350.63, 2976.2], [-3355.37, 2982.45], [-3348.86, 2987.39]],
    doors: [
      { on: [[-3348.86, 2987.39], [-3344.12, 2981.14]], s: 3.92, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3351.68, 2981.81, 343.66]]
  },
  {
    // The Berghaus Stafelalp, the alp's restaurant (Staflerstrasse 11a, 1900, two storeys in the register) under a saddle
    // roof (ridge 341.5; batch 4 of 11/1728/982, 84 m²). Web photographs of the Berghaus Stafelalp and its alp (the
    // restaurant's and visitors', sure for the alp: its name on the gable, the cluster of huts) show huts of dark brown
    // weathered logs on a whitewashed stone foot where the slope drops, small windows in white frames, grey stone-slab
    // roofs; of the Berghaus itself (fairly sure: the name, two storeys of logs under a gable on a white stone foot where
    // the slope drops) a house of dark logs all over its upper storeys, white window frames with flower boxes, BERGHAUS
    // STAFELALP painted in white on the gable, a timber balcony to the valley; built after them.
    id: 'w132452110', name: 'Berghaus Stafelalp (Staflerstrasse 11a)',
    exclude: [{ x: -3348.1, z: 2996.6, r: 3 }],
    floor: 331.99, storey: 2.65, base: 330.94, colour: C.white, shutters: SHUTTERS.none, bay: 1.4, plinth: 0.35,
    timber: { from: 337.29, colour: C.logs },
    parts: [
      { ring: [[-3344.35, 3003.02], [-3340.79, 2997.89], [-3351.9, 2990.2], [-3355.45, 2995.33]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3354.5, 341.52, 2992.2, -3353.68, 341.52, 2992.77, -3352.15, 339.23, 2988.81],
        [-3353.68, 341.52, 2992.77, -3342.58, 341.52, 3000.46, -3352.15, 339.23, 2988.81],
        [-3352.15, 339.23, 2988.81, -3342.58, 341.52, 3000.46, -3339.4, 339.23, 2997.64],
        [-3339.4, 339.23, 2997.64, -3342.58, 341.52, 3000.46, -3341.75, 341.52, 3001.03],
        [-3341.75, 341.52, 3001.03, -3342.58, 341.52, 3000.46, -3344.09, 339.96, 3004.41],
        [-3344.09, 339.96, 3004.41, -3342.58, 341.52, 3000.46, -3356.84, 339.96, 2995.58],
        [-3342.58, 341.52, 3000.46, -3353.68, 341.52, 2992.77, -3356.84, 339.96, 2995.58],
        [-3353.68, 341.52, 2992.77, -3354.5, 341.52, 2992.2, -3356.84, 339.96, 2995.58]
      ]
    }],
    outline: [[-3344.35, 3003.02], [-3340.79, 2997.89], [-3351.9, 2990.2], [-3355.45, 2995.33]],
    balconies: [
      { on: [[-3344.35, 3003.02], [-3340.79, 2997.89]], s0: 0.5, s1: 5.5, floors: [334.64, 337.29], depth: 1.4, rail: 'timber' },
      { on: [[-3340.79, 2997.89], [-3351.9, 2990.2]], s0: 0.5, s1: 8.5, floors: [334.64], depth: 1.4, rail: 'timber' },
      { on: [[-3340.79, 2997.89], [-3351.9, 2990.2]], s0: 0.5, s1: 13, floors: [337.29], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[-3344.35, 3003.02], [-3340.79, 2997.89]], s: 3.12, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3350.55, 2996.03, 342.42]],
    letters: [
      { on: [[-3344.35, 3003.02], [-3340.79, 2997.89]], s: 3.15, w: 2.4, y0: 339.7, y1: 340.53, o: 0.04, key: 'stafelalp' }
    ]
  },
  {
    // A hut of 1900 at Staflerstrasse 23 (23, 23.2 and 25 in the register, one storey) under a saddle roof (ridge 345.9;
    // batch 0 of 11/1728/983, 74 m²). Web photographs of the Berghaus Stafelalp and its alp (the restaurant's and
    // visitors', sure for the alp: its name on the gable, the cluster of huts) show huts of dark brown weathered logs on a
    // whitewashed stone foot where the slope drops, small windows in white frames, grey stone-slab roofs; this hut is
    // built in that look (guessed).
    id: 'w132452112', name: 'the hut at Staflerstrasse 23',
    exclude: [{ x: -3337.7, z: 2920.1, r: 3 }],
    floor: 336.67, storey: 2.65, base: 335.62, colour: C.white, shutters: SHUTTERS.red, bay: 1.4, plinth: 0.35,
    timber: { from: 341.97, colour: C.logs },
    parts: [
      { ring: [[-3331.56, 2921.56], [-3339.05, 2913.9], [-3343.97, 2918.72], [-3336.48, 2926.38]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3342.42, 345.89, 2915.8, -3341.72, 345.89, 2916.52, -3339.04, 343.87, 2912.49],
        [-3341.72, 345.89, 2916.52, -3334.23, 345.89, 2924.17, -3339.04, 343.87, 2912.49],
        [-3339.04, 343.87, 2912.49, -3334.23, 345.89, 2924.17, -3330.15, 343.87, 2921.57],
        [-3330.15, 343.87, 2921.57, -3334.23, 345.89, 2924.17, -3333.53, 345.89, 2924.89],
        [-3333.53, 345.89, 2924.89, -3334.23, 345.89, 2924.17, -3336.5, 344.25, 2927.79],
        [-3334.23, 345.89, 2924.17, -3341.72, 345.89, 2916.52, -3336.5, 344.25, 2927.79],
        [-3336.5, 344.25, 2927.79, -3341.72, 345.89, 2916.52, -3345.39, 344.25, 2918.71],
        [-3341.72, 345.89, 2916.52, -3342.42, 345.89, 2915.8, -3345.39, 344.25, 2918.71]
      ]
    }],
    outline: [[-3331.56, 2921.56], [-3339.05, 2913.9], [-3343.97, 2918.72], [-3336.48, 2926.38]],
    doors: [
      { on: [[-3343.97, 2918.72], [-3336.48, 2926.38]], s: 5.36, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3339.95, 2919.61, 346.79]]
  },
  {
    // A hut of 1900 at Staflerstrasse 25 (one storey) under a saddle roof (ridge 346.0; batch 5 of 11/1728/983, 77 m²) and
    // the lower part at its north-east end (ridge 342.9; batch 11). Web photographs of the Berghaus Stafelalp and its alp
    // (the restaurant's and visitors', sure for the alp: its name on the gable, the cluster of huts) show huts of dark
    // brown weathered logs on a whitewashed stone foot where the slope drops, small windows in white frames, grey
    // stone-slab roofs; this hut is built in that look (guessed), the lower part a stable of boards.
    id: 'w132452113', name: 'the hut at Staflerstrasse 25',
    exclude: [{ x: -3324.7, z: 2910.7, r: 3 }, { x: -3330.3, z: 2914, r: 3 }],
    floor: 336.54, storey: 3.3, base: 335.49, colour: C.white, shutters: SHUTTERS.none, bay: 1.4, plinth: 0.35,
    timber: { from: 339.84, colour: C.greyLogs },
    parts: [
      { ring: [[-3324.45, 2914.36], [-3321.22, 2911.53], [-3325.49, 2907.3], [-3328.4, 2909.85]], roof: 0, colour: C.barn, timber: 'all' },
      { ring: [[-3330.16, 2907.84], [-3336.49, 2913.37], [-3330.47, 2920.25], [-3324.14, 2914.72]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3324.29, 342.95, 2914.55, -3320.85, 341.62, 2911.55, -3324.33, 342.95, 2914.5],
        [-3324.33, 342.95, 2914.5, -3320.85, 341.62, 2911.55, -3324.45, 342.95, 2914.36],
        [-3328.57, 342.95, 2909.66, -3328.44, 342.95, 2909.81, -3325.48, 341.75, 2906.96],
        [-3328.44, 342.95, 2909.81, -3328.4, 342.95, 2909.85, -3325.48, 341.75, 2906.96],
        [-3328.4, 342.95, 2909.85, -3324.45, 342.95, 2914.36, -3325.48, 341.75, 2906.96],
        [-3324.45, 342.95, 2914.36, -3320.85, 341.62, 2911.55, -3325.48, 341.75, 2906.96]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3333.77, 345.98, 2909.67, -3333.11, 345.98, 2910.42, -3330.07, 343.06, 2906.43],
        [-3330.07, 343.06, 2906.43, -3333.11, 345.98, 2910.42, -3322.73, 343.06, 2914.81],
        [-3333.11, 345.98, 2910.42, -3327.1, 345.98, 2917.3, -3322.73, 343.06, 2914.81],
        [-3322.73, 343.06, 2914.81, -3327.1, 345.98, 2917.3, -3326.44, 345.98, 2918.05],
        [-3326.44, 345.98, 2918.05, -3327.1, 345.98, 2917.3, -3330.56, 342.97, 2921.66],
        [-3327.1, 345.98, 2917.3, -3333.11, 345.98, 2910.42, -3330.56, 342.97, 2921.66],
        [-3330.56, 342.97, 2921.66, -3333.11, 345.98, 2910.42, -3337.9, 342.97, 2913.28],
        [-3333.11, 345.98, 2910.42, -3333.77, 345.98, 2909.67, -3337.9, 342.97, 2913.28]
      ]
    }],
    outline: [[-3330.16, 2907.84], [-3336.49, 2913.37], [-3330.47, 2920.25], [-3324.14, 2914.72], [-3324.45, 2914.36], [-3321.22, 2911.53], [-3325.49, 2907.3], [-3328.4, 2909.85]],
    doors: [
      { on: [[-3336.49, 2913.37], [-3330.47, 2920.25]], s: 4.57, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3331.88, 2913.2, 346.88]]
  },
  {
    // A hut of 1850 at Staflerstrasse 27 (27 and 27.2 in the register, one storey) under a saddle roof (ridge 346.1; batch
    // 7 of 11/1728/983, 84 m²). Web photographs of the Berghaus Stafelalp and its alp (the restaurant's and visitors',
    // sure for the alp: its name on the gable, the cluster of huts) show huts of dark brown weathered logs on a
    // whitewashed stone foot where the slope drops, small windows in white frames, grey stone-slab roofs; this hut is
    // built in that look (guessed).
    id: 'w132452128', name: 'the hut at Staflerstrasse 27',
    exclude: [{ x: -3315.9, z: 2896.8, r: 3 }],
    floor: 336, storey: 2.74, base: 334.95, colour: C.white, shutters: SHUTTERS.brown, bay: 1.4, plinth: 0.35,
    timber: { from: 341.48, colour: C.logs },
    parts: [
      { ring: [[-3308.75, 2897.77], [-3319.64, 2890.43], [-3323.18, 2895.36], [-3312.78, 2903.25]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3311.05, 346.09, 2900.89, -3321.59, 346.09, 2893.14, -3324.56, 344.32, 2895.57],
        [-3324.56, 344.32, 2895.57, -3321.59, 346.09, 2893.14, -3322.39, 346.09, 2892.55],
        [-3322.39, 346.09, 2892.55, -3321.59, 346.09, 2893.14, -3319.89, 344.41, 2889.06],
        [-3321.59, 346.09, 2893.14, -3311.05, 346.09, 2900.89, -3319.89, 344.41, 2889.06],
        [-3319.89, 344.41, 2889.06, -3311.05, 346.09, 2900.89, -3307.33, 344.17, 2897.53],
        [-3307.33, 344.17, 2897.53, -3311.05, 346.09, 2900.89, -3310.24, 346.09, 2901.48],
        [-3310.24, 346.09, 2901.48, -3311.05, 346.09, 2900.89, -3312.57, 344.22, 2904.66],
        [-3311.05, 346.09, 2900.89, -3324.56, 344.32, 2895.57, -3312.57, 344.22, 2904.66]
      ]
    }],
    outline: [[-3308.75, 2897.77], [-3319.64, 2890.43], [-3323.18, 2895.36], [-3312.78, 2903.25]],
    doors: [
      { on: [[-3312.78, 2903.25], [-3308.75, 2897.77]], s: 3.4, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3318.67, 2896.4, 346.99]]
  },
  {
    // A hut of 1900 at Staflerstrasse 12 (one storey) under a saddle roof (ridge 339.5; batch 1 of 11/1728/982, 77 m²).
    // Web photographs of the Berghaus Stafelalp and its alp (the restaurant's and visitors', sure for the alp: its name on
    // the gable, the cluster of huts) show huts of dark brown weathered logs on a whitewashed stone foot where the slope
    // drops, small windows in white frames, grey stone-slab roofs; this hut is built in that look (guessed), green
    // shutters.
    id: 'w132452125', name: 'the hut at Staflerstrasse 12',
    exclude: [{ x: -3316.2, z: 2972.4, r: 3 }],
    floor: 329.64, storey: 2.73, base: 328.59, colour: C.white, shutters: SHUTTERS.green, bay: 1.4, plinth: 0.35,
    timber: { from: 335.1, colour: C.logs },
    parts: [
      { ring: [[-3309.79, 2974.83], [-3317.9, 2965.84], [-3322.63, 2970.11], [-3314.52, 2979.09]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3312.12, 339.54, 2976.93, -3320.23, 339.54, 2967.94, -3314.6, 337.91, 2980.51],
        [-3314.6, 337.91, 2980.51, -3320.23, 339.54, 2967.94, -3324.04, 337.91, 2970.03],
        [-3324.04, 337.91, 2970.03, -3320.23, 339.54, 2967.94, -3320.9, 339.54, 2967.2],
        [-3320.9, 339.54, 2967.2, -3320.23, 339.54, 2967.94, -3317.82, 337.77, 2964.43],
        [-3317.82, 337.77, 2964.43, -3320.23, 339.54, 2967.94, -3308.38, 337.77, 2974.9],
        [-3320.23, 339.54, 2967.94, -3312.12, 339.54, 2976.93, -3308.38, 337.77, 2974.9],
        [-3308.38, 337.77, 2974.9, -3312.12, 339.54, 2976.93, -3311.45, 339.54, 2977.67],
        [-3312.12, 339.54, 2976.93, -3314.6, 337.91, 2980.51, -3311.45, 339.54, 2977.67]
      ]
    }],
    outline: [[-3309.79, 2974.83], [-3317.9, 2965.84], [-3322.63, 2970.11], [-3314.52, 2979.09]],
    doors: [
      { on: [[-3317.9, 2965.84], [-3322.63, 2970.11]], s: 3.19, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3318.26, 2971.47, 340.44]]
  },
  {
    // A small stable of 1995 at Staflerstrasse 9 (its address 9.6, 34 m²) below the alp under a saddle roof (ridge 331.5;
    // batch 7 of 11/1728/982). Mapillary has no photograph of it (no web search for an unnamed building): a rubble foot
    // under dark boards and a door are guessed.
    id: 'w132452116', name: 'the stable at Staflerstrasse 9.6',
    exclude: [{ x: -3313.8, z: 3007.7, r: 3 }],
    floor: 322.65, storey: 3.3, base: 321.6, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 325.95, colour: C.barn },
    winUpTo: 325.95,
    parts: [
      { ring: [[-3309.68, 3007.82], [-3313.24, 3003.61], [-3317.94, 3007.59], [-3314.38, 3011.8]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3311.55, 331.46, 3010.71, -3312.19, 331.46, 3009.95, -3314.5, 329.9, 3013.21],
        [-3312.19, 331.46, 3009.95, -3315.76, 331.46, 3005.74, -3314.5, 329.9, 3013.21],
        [-3314.5, 329.9, 3013.21, -3315.76, 331.46, 3005.74, -3319.35, 329.9, 3007.47],
        [-3319.35, 329.9, 3007.47, -3315.76, 331.46, 3005.74, -3316.4, 331.46, 3004.97],
        [-3316.4, 331.46, 3004.97, -3315.76, 331.46, 3005.74, -3313.13, 329.2, 3002.2],
        [-3313.13, 329.2, 3002.2, -3315.76, 331.46, 3005.74, -3308.27, 329.2, 3007.94],
        [-3315.76, 331.46, 3005.74, -3312.19, 331.46, 3009.95, -3308.27, 329.2, 3007.94],
        [-3312.19, 331.46, 3009.95, -3311.55, 331.46, 3010.71, -3308.27, 329.2, 3007.94]
      ]
    }],
    outline: [[-3309.68, 3007.82], [-3313.24, 3003.61], [-3317.94, 3007.59], [-3314.38, 3011.8]],
    doors: [
      { on: [[-3313.24, 3003.61], [-3317.94, 3007.59]], s: 3.08, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An alpine hut (Alphütte) at Staflerstrasse 14 (two storeys) under a saddle roof (ridge 343.1; batch 3 of
    // 11/1728/983, 89 m²), the lean-to along its north-west end (batches 2 and 6 of 11/1728/982, the second without an
    // OpenStreetMap footprint of its own). Web photographs of the Berghaus Stafelalp and its alp (the restaurant's and
    // visitors', sure for the alp: its name on the gable, the cluster of huts) show huts of dark brown weathered logs on a
    // whitewashed stone foot where the slope drops, small windows in white frames, grey stone-slab roofs; this hut is
    // built in that look (guessed), the lean-to of boards.
    id: 'w132452129', name: 'the Alphütte at Staflerstrasse 14',
    exclude: [{ x: -3313.9, z: 2961, r: 3 }, { x: -3308.5, z: 2961.7, r: 3 }, { x: -3307.7, z: 2955, r: 3 }],
    floor: 332.41, storey: 3.03, base: 331.36, colour: C.white, shutters: SHUTTERS.none, bay: 1.4, plinth: 0.35,
    timber: { from: 338.47, colour: C.logs },
    parts: [
      { ring: [[-3313.59, 2958.45], [-3315.57, 2960.24], [-3313.08, 2963], [-3311.45, 2961.53]], roof: 0, colour: C.barn, timber: 'all' },
      { ring: [[-3312.16, 2960.03], [-3312.88, 2960.68], [-3309, 2964.99], [-3304.27, 2960.72], [-3306.39, 2958.37], [-3310.4, 2961.98]], roof: 1, colour: C.barn, timber: 'all' },
      { ring: [[-3300.54, 2953.09], [-3305.03, 2948.12], [-3314.88, 2957.01], [-3310.4, 2961.98]], roof: 2 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3314.72, 340.34, 2958.12, -3314.05, 340.34, 2958.86, -3314.26, 340.17, 2957.71],
        [-3314.26, 340.17, 2957.71, -3314.05, 340.34, 2958.86, -3313.59, 340.17, 2958.45],
        [-3311.83, 340.17, 2960.41, -3313.59, 340.17, 2958.45, -3312.18, 340.3, 2960.72],
        [-3313.59, 340.17, 2958.45, -3314.05, 340.34, 2958.86, -3312.18, 340.3, 2960.72],
        [-3314.05, 340.34, 2958.86, -3311.55, 340.34, 2961.63, -3312.18, 340.3, 2960.72],
        [-3312.18, 340.3, 2960.72, -3311.55, 340.34, 2961.63, -3311.45, 340.3, 2961.53],
        [-3310.78, 340.3, 2962.27, -3311.45, 340.3, 2961.53, -3310.89, 340.34, 2962.37],
        [-3311.45, 340.3, 2961.53, -3311.55, 340.34, 2961.63, -3310.89, 340.34, 2962.37],
        [-3310.89, 340.34, 2962.37, -3311.55, 340.34, 2961.63, -3313.15, 339.16, 2964.41],
        [-3311.55, 340.34, 2961.63, -3314.05, 340.34, 2958.86, -3313.15, 339.16, 2964.41],
        [-3313.15, 339.16, 2964.41, -3314.05, 340.34, 2958.86, -3316.98, 339.16, 2960.17],
        [-3314.05, 340.34, 2958.86, -3314.72, 340.34, 2958.12, -3316.98, 339.16, 2960.17]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3312.16, 340.49, 2960.03, -3312.88, 340.49, 2960.68, -3311.83, 340.42, 2960.41],
        [-3311.83, 340.42, 2960.41, -3312.88, 340.49, 2960.68, -3310.4, 340.12, 2961.98],
        [-3312.88, 340.49, 2960.68, -3309, 339.67, 2964.99, -3310.4, 340.12, 2961.98],
        [-3306.39, 340.12, 2958.37, -3306.76, 340.12, 2958.7, -3304.27, 339.67, 2960.72],
        [-3306.76, 340.12, 2958.7, -3310.4, 340.12, 2961.98, -3304.27, 339.67, 2960.72],
        [-3310.4, 340.12, 2961.98, -3309, 339.67, 2964.99, -3304.27, 339.67, 2960.72]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3317, 341.36, 2956.9, -3312.32, 343.14, 2959.86, -3304.92, 341.36, 2946],
        [-3312.32, 343.14, 2959.86, -3302.46, 343.14, 2950.97, -3304.92, 341.36, 2946],
        [-3304.92, 341.36, 2946, -3302.46, 343.14, 2950.97, -3301.35, 343.14, 2949.96],
        [-3301.35, 343.14, 2949.96, -3302.46, 343.14, 2950.97, -3298.42, 341.33, 2953.2],
        [-3302.46, 343.14, 2950.97, -3312.32, 343.14, 2959.86, -3298.42, 341.33, 2953.2],
        [-3298.42, 341.33, 2953.2, -3312.32, 343.14, 2959.86, -3310.51, 341.33, 2964.1],
        [-3310.51, 341.33, 2964.1, -3312.32, 343.14, 2959.86, -3313.43, 343.14, 2960.86],
        [-3312.32, 343.14, 2959.86, -3317, 341.36, 2956.9, -3313.43, 343.14, 2960.86]
      ]
    }],
    outline: [[-3300.54, 2953.09], [-3305.03, 2948.12], [-3314.88, 2957.01], [-3313.59, 2958.45], [-3315.57, 2960.24], [-3313.08, 2963], [-3311.82, 2961.86], [-3309, 2964.99], [-3304.27, 2960.72], [-3306.39, 2958.37]],
    doors: [
      { on: [[-3305.03, 2948.12], [-3314.88, 2957.01]], s: 6.63, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3313.99, 2960.19, 341.24]]
  },
  {
    // A hut of 1644 at Staflerstrasse 16 (one storey), the alp's oldest, under a saddle roof over a notched plan (ridge
    // 342.0; batch 9 of 11/1728/983, 96 m²). Web photographs of the Berghaus Stafelalp and its alp (the restaurant's and
    // visitors', sure for the alp: its name on the gable, the cluster of huts) show huts of dark brown weathered logs on a
    // whitewashed stone foot where the slope drops, small windows in white frames, grey stone-slab roofs; this hut is
    // built in that look (guessed), its logs weathered silver.
    id: 'w132452124', name: 'the hut at Staflerstrasse 16',
    exclude: [{ x: -3298.7, z: 2938.7, r: 3 }],
    floor: 331.92, storey: 3.3, base: 330.87, colour: C.white, shutters: SHUTTERS.none, bay: 1.4, plinth: 0.35,
    timber: { from: 335.22, colour: C.greyLogs },
    parts: [
      { ring: [[-3299.13, 2945.88], [-3291.82, 2935.14], [-3297.12, 2931.63], [-3300.25, 2936.21], [-3303.1, 2934.43], [-3305.67, 2938.3], [-3302.2, 2940.6], [-3303.73, 2942.83]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3301.93, 342.03, 2945.22, -3301.38, 342.03, 2944.39, -3305.13, 340.64, 2943.1],
        [-3305.13, 340.64, 2943.1, -3301.38, 342.03, 2944.39, -3303.6, 340.65, 2940.88],
        [-3303.4, 339.14, 2933.07, -3307.06, 339.14, 2938.59, -3300.54, 340.37, 2934.86],
        [-3307.06, 339.14, 2938.59, -3303.6, 340.65, 2940.88, -3300.54, 340.37, 2934.86],
        [-3303.6, 340.65, 2940.88, -3301.38, 342.03, 2944.39, -3300.54, 340.37, 2934.86],
        [-3301.38, 342.03, 2944.39, -3294.2, 342.03, 2933.57, -3300.54, 340.37, 2934.86],
        [-3300.54, 340.37, 2934.86, -3294.2, 342.03, 2933.57, -3297.39, 340.39, 2930.25],
        [-3297.39, 340.39, 2930.25, -3294.2, 342.03, 2933.57, -3293.65, 342.03, 2932.73],
        [-3293.65, 342.03, 2932.73, -3294.2, 342.03, 2933.57, -3290.42, 339.84, 2934.87],
        [-3290.42, 339.84, 2934.87, -3294.2, 342.03, 2933.57, -3298.86, 339.95, 2947.26],
        [-3294.2, 342.03, 2933.57, -3301.38, 342.03, 2944.39, -3298.86, 339.95, 2947.26],
        [-3301.38, 342.03, 2944.39, -3301.93, 342.03, 2945.22, -3298.86, 339.95, 2947.26]
      ]
    }],
    outline: [[-3299.13, 2945.88], [-3291.82, 2935.14], [-3297.12, 2931.63], [-3300.25, 2936.21], [-3303.1, 2934.43], [-3305.67, 2938.3], [-3302.2, 2940.6], [-3303.73, 2942.83]],
    doors: [
      { on: [[-3297.12, 2931.63], [-3300.25, 2936.21]], s: 2.77, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3298.28, 2941.35, 342.93]]
  },
  {
    // A hut of 1900 at Staflerstrasse 18 (one storey) under a saddle roof (ridge 337.7; batch 8 of 11/1728/983, 82 m²).
    // Web photographs of the Berghaus Stafelalp and its alp (the restaurant's and visitors', sure for the alp: its name on
    // the gable, the cluster of huts) show huts of dark brown weathered logs on a whitewashed stone foot where the slope
    // drops, small windows in white frames, grey stone-slab roofs; this hut is built in that look (guessed), brown
    // shutters.
    id: 'w132452120', name: 'the hut at Staflerstrasse 18',
    exclude: [{ x: -3282.9, z: 2928.1, r: 3 }],
    floor: 328.03, storey: 2.65, base: 326.98, colour: C.white, shutters: SHUTTERS.brown, bay: 1.4, plinth: 0.35,
    timber: { from: 333.33, colour: C.logs },
    parts: [
      { ring: [[-3284.94, 2935.07], [-3276.32, 2925.61], [-3281.22, 2921.16], [-3289.64, 2931.07]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3278.57, 337.7, 2923.57, -3286.91, 337.7, 2933.39, -3280.33, 335.5, 2931.2],
        [-3280.33, 335.5, 2931.2, -3286.91, 337.7, 2933.39, -3284.83, 335.51, 2936.47],
        [-3284.83, 335.51, 2936.47, -3286.91, 337.7, 2933.39, -3287.56, 337.7, 2934.16],
        [-3287.56, 337.7, 2934.16, -3286.91, 337.7, 2933.39, -3291.05, 335.77, 2931.19],
        [-3286.91, 337.7, 2933.39, -3278.57, 337.7, 2923.57, -3291.05, 335.77, 2931.19],
        [-3291.05, 335.77, 2931.19, -3278.57, 337.7, 2923.57, -3281.32, 335.77, 2919.73],
        [-3281.32, 335.77, 2919.73, -3278.57, 337.7, 2923.57, -3277.92, 337.7, 2922.81],
        [-3277.92, 337.7, 2922.81, -3278.57, 337.7, 2923.57, -3274.88, 335.2, 2925.57],
        [-3278.57, 337.7, 2923.57, -3280.33, 335.5, 2931.2, -3274.88, 335.2, 2925.57]
      ]
    }],
    outline: [[-3284.94, 2935.07], [-3276.32, 2925.61], [-3281.22, 2921.16], [-3289.64, 2931.07]],
    doors: [
      { on: [[-3281.22, 2921.16], [-3289.64, 2931.07]], s: 6.5, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3283.5, 2930.77, 338.6]]
  },
  {
    // A hut of 1850 at Staflerstrasse 20 (one storey) under a saddle roof over a stepped plan (ridge 332.3; batch 6 of
    // 11/1728/983, 104 m²) below the alp. Web photographs of the Berghaus Stafelalp and its alp (the restaurant's and
    // visitors', sure for the alp: its name on the gable, the cluster of huts) show huts of dark brown weathered logs on a
    // whitewashed stone foot where the slope drops, small windows in white frames, grey stone-slab roofs; this hut is
    // built in that look (guessed).
    id: 'w132452127', name: 'the hut at Staflerstrasse 20',
    exclude: [{ x: -3262.3, z: 2895.5, r: 3 }],
    floor: 322.7, storey: 3.07, base: 321.65, colour: C.white, shutters: SHUTTERS.none, bay: 1.4, plinth: 0.35,
    timber: { from: 325.77, colour: C.logs },
    parts: [
      { ring: [[-3254.86, 2891.7], [-3260.46, 2889.04], [-3262.42, 2893.17], [-3267, 2891], [-3269.88, 2897.08], [-3259.68, 2901.9]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3253.52, 328.8, 2891.22, -3258.08, 332.27, 2898.51, -3257.17, 332.27, 2898.94],
        [-3257.17, 332.27, 2898.94, -3258.08, 332.27, 2898.51, -3259.21, 330.34, 2903.23],
        [-3258.08, 332.27, 2898.51, -3268.27, 332.27, 2893.69, -3259.21, 330.34, 2903.23],
        [-3259.21, 330.34, 2903.23, -3268.27, 332.27, 2893.69, -3271.21, 330.34, 2897.55],
        [-3271.21, 330.34, 2897.55, -3268.27, 332.27, 2893.69, -3269.17, 332.27, 2893.26],
        [-3269.17, 332.27, 2893.26, -3268.27, 332.27, 2893.69, -3267.48, 330.65, 2889.67],
        [-3267.48, 330.65, 2889.67, -3268.27, 332.27, 2893.69, -3262.89, 330.65, 2891.84],
        [-3268.27, 332.27, 2893.69, -3258.08, 332.27, 2898.51, -3262.89, 330.65, 2891.84],
        [-3258.08, 332.27, 2898.51, -3253.52, 328.8, 2891.22, -3262.89, 330.65, 2891.84],
        [-3262.89, 330.65, 2891.84, -3253.52, 328.8, 2891.22, -3260.94, 328.8, 2887.71]
      ]
    }],
    outline: [[-3254.86, 2891.7], [-3260.46, 2889.04], [-3262.42, 2893.17], [-3267, 2891], [-3269.88, 2897.08], [-3259.68, 2901.9]],
    doors: [
      { on: [[-3260.46, 2889.04], [-3262.42, 2893.17]], s: 2.29, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3260.98, 2896.14, 333.17]]
  },
  {
    // A hut of 1900 at Staflerstrasse 29 (one storey), the alp's southernmost, under a saddle roof (ridge 342.0; batch 2
    // of 11/1728/984, 57 m²) and the small higher part at its west end (ridge 342.8; batch 1, without an OpenStreetMap
    // footprint of its own). Web photographs of the Berghaus Stafelalp and its alp (the restaurant's and visitors', sure
    // for the alp: its name on the gable, the cluster of huts) show huts of dark brown weathered logs on a whitewashed
    // stone foot where the slope drops, small windows in white frames, grey stone-slab roofs; this hut is built in that
    // look (guessed).
    id: 'w132452121', name: 'the hut at Staflerstrasse 29',
    exclude: [{ x: -3259.1, z: 2817.2, r: 3 }, { x: -3263.7, z: 2814.7, r: 3 }],
    floor: 333.29, storey: 3.3, base: 332.24, colour: C.white, shutters: SHUTTERS.none, bay: 1.4, plinth: 0.35,
    timber: { from: 336.59, colour: C.logs },
    parts: [
      { ring: [[-3264.3, 2818.79], [-3256.82, 2822.1], [-3253.98, 2815.69], [-3261.46, 2812.38]], roof: 0 },
      { ring: [[-3261.73, 2812.97], [-3263.57, 2812.15], [-3265.65, 2816.86], [-3263.81, 2817.68]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3263.89, 341.99, 2815.39, -3262.97, 341.99, 2815.79, -3261.97, 340.58, 2811.06],
        [-3261.97, 340.58, 2811.06, -3262.97, 341.99, 2815.79, -3252.66, 340.58, 2815.18],
        [-3262.97, 341.99, 2815.79, -3255.49, 341.99, 2819.11, -3252.66, 340.58, 2815.18],
        [-3252.66, 340.58, 2815.18, -3255.49, 341.99, 2819.11, -3254.58, 341.99, 2819.51],
        [-3254.58, 341.99, 2819.51, -3255.49, 341.99, 2819.11, -3256.31, 340.65, 2823.42],
        [-3255.49, 341.99, 2819.11, -3262.97, 341.99, 2815.79, -3256.31, 340.65, 2823.42],
        [-3256.31, 340.65, 2823.42, -3262.97, 341.99, 2815.79, -3265.62, 340.65, 2819.3],
        [-3262.97, 341.99, 2815.79, -3263.89, 341.99, 2815.39, -3265.62, 340.65, 2819.3]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3264.72, 342.81, 2817.27, -3262.64, 342.81, 2812.56, -3264.08, 342.19, 2810.83],
        [-3264.08, 342.19, 2810.83, -3262.64, 342.81, 2812.56, -3262.23, 342.81, 2811.65],
        [-3260.55, 342.19, 2812.78, -3260.41, 342.19, 2812.46, -3261.46, 342.5, 2812.38],
        [-3260.41, 342.19, 2812.46, -3262.23, 342.81, 2811.65, -3261.46, 342.5, 2812.38],
        [-3262.23, 342.81, 2811.65, -3262.64, 342.81, 2812.56, -3261.46, 342.5, 2812.38],
        [-3261.46, 342.5, 2812.38, -3262.64, 342.81, 2812.56, -3261.72, 342.5, 2812.97],
        [-3262.64, 342.81, 2812.56, -3264.72, 342.81, 2817.27, -3261.72, 342.5, 2812.97],
        [-3261.72, 342.5, 2812.97, -3264.72, 342.81, 2817.27, -3263.81, 342.5, 2817.68],
        [-3264.21, 342.5, 2818.6, -3263.81, 342.5, 2817.68, -3265.13, 342.81, 2818.19],
        [-3263.81, 342.5, 2817.68, -3264.72, 342.81, 2817.27, -3265.13, 342.81, 2818.19],
        [-3265.13, 342.81, 2818.19, -3264.72, 342.81, 2817.27, -3266.97, 342.19, 2817.37],
        [-3264.72, 342.81, 2817.27, -3264.08, 342.19, 2810.83, -3266.97, 342.19, 2817.37]
      ]
    }],
    outline: [[-3264.3, 2818.79], [-3256.82, 2822.1], [-3253.98, 2815.69], [-3261.46, 2812.38], [-3261.72, 2812.97], [-3263.57, 2812.15], [-3265.65, 2816.86], [-3263.81, 2817.68]],
    doors: [
      { on: [[-3256.82, 2822.1], [-3253.98, 2815.69]], s: 3.51, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3264.07, 2813.57, 343.71]]
  },
  {
    // A small hut of 1900 at Frauetobelweg 20 (one storey) under a saddle roof reaching far over its walls (ridge 341.9;
    // batch 0 of 11/1728/988, 20 m² of walls). Mapillary has no photograph of it (no web search for an unnamed building):
    // a whitewashed foot under silver-grey logs is guessed after the huts of the Erbalp and the Frauentobel above
    // Frauenkirch (about 1890–2030 m).
    id: 'w307590626', name: 'the hut at Frauetobelweg 20',
    exclude: [{ x: -3256.5, z: 2359.7, r: 3 }],
    floor: 334.91, storey: 2.78, base: 333.86, colour: C.white, shutters: SHUTTERS.none, bay: 1.4, plinth: 0.35,
    timber: { from: 337.69, colour: C.greyLogs },
    parts: [
      { ring: [[-3253.18, 2360.63], [-3253.96, 2357.37], [-3259.85, 2358.78], [-3259.07, 2362.04]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3261.66, 340.33, 2357.67, -3256.6, 341.94, 2358, -3256.95, 341.94, 2356.54],
        [-3256.95, 341.94, 2356.54, -3256.6, 341.94, 2358, -3252.85, 340.33, 2355.56],
        [-3252.85, 340.33, 2355.56, -3256.6, 341.94, 2358, -3251.37, 340.33, 2361.74],
        [-3256.6, 341.94, 2358, -3255.81, 341.94, 2361.26, -3251.37, 340.33, 2361.74],
        [-3251.37, 340.33, 2361.74, -3255.81, 341.94, 2361.26, -3255.46, 341.94, 2362.72],
        [-3255.46, 341.94, 2362.72, -3255.81, 341.94, 2361.26, -3260.17, 340.33, 2363.85],
        [-3255.81, 341.94, 2361.26, -3256.6, 341.94, 2358, -3260.17, 340.33, 2363.85],
        [-3256.6, 341.94, 2358, -3261.66, 340.33, 2357.67, -3260.17, 340.33, 2363.85]
      ]
    }],
    outline: [[-3253.18, 2360.63], [-3253.96, 2357.37], [-3259.85, 2358.78], [-3259.07, 2362.04]],
    doors: [
      { on: [[-3259.07, 2362.04], [-3253.18, 2360.63]], s: 3.03, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // The barn of 1900 by the Thomischhus (Lärchenweg 6.1) under a saddle roof (ridge 117.8; batch 1 of 11/1728/976, 63
    // m²) with a lower lean-to on each end (batches 2 and 0, without OpenStreetMap footprints of their own). Mapillary has
    // no photograph of it (no web search for an unnamed building): a rubble foot with small windows under dark boards and
    // a hay door are guessed.
    id: 'w128856478', name: 'the barn at Lärchenweg 6.1',
    exclude: [{ x: -3231.7, z: 3649.6, r: 3 }, { x: -3228.6, z: 3645, r: 3 }, { x: -3225.4, z: 3648.7, r: 3 }],
    floor: 106.02, storey: 3.21, base: 104.97, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 109.23, colour: C.barn },
    winUpTo: 109.23,
    parts: [
      { ring: [[-3228.64, 3649.66], [-3229.97, 3651.99], [-3234.63, 3649.32], [-3233.26, 3646.86]], roof: 0 },
      { ring: [[-3227.26, 3650.5], [-3234.02, 3646.4], [-3229.9, 3639.59], [-3223.14, 3643.67]], roof: 1 },
      { ring: [[-3227.14, 3650.31], [-3225.26, 3651.44], [-3222.54, 3646.93], [-3224.42, 3645.8]], roof: 2 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3233.69, 116.11, 3646.6, -3235.31, 115.27, 3649.51, -3233.26, 116.11, 3646.86],
        [-3233.26, 116.11, 3646.86, -3235.31, 115.27, 3649.51, -3228.64, 116.11, 3649.66],
        [-3228.22, 116.11, 3649.92, -3228.29, 116.11, 3649.88, -3229.79, 115.31, 3652.67],
        [-3228.29, 116.11, 3649.88, -3228.64, 116.11, 3649.66, -3229.79, 115.31, 3652.67],
        [-3228.64, 116.11, 3649.66, -3235.31, 115.27, 3649.51, -3229.79, 115.31, 3652.67]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3225.31, 117.78, 3647.27, -3232.08, 117.78, 3643.19, -3225.43, 117.67, 3647.47],
        [-3225.43, 117.67, 3647.47, -3232.08, 117.78, 3643.19, -3233.56, 116.03, 3646.68],
        [-3233.56, 116.03, 3646.68, -3232.08, 117.78, 3643.19, -3232.5, 117.78, 3642.93],
        [-3232.5, 117.78, 3642.93, -3232.08, 117.78, 3643.19, -3230.07, 115.79, 3638.9],
        [-3232.08, 117.78, 3643.19, -3225.31, 117.78, 3647.27, -3230.07, 115.79, 3638.9],
        [-3230.07, 115.79, 3638.9, -3225.31, 117.78, 3647.27, -3222.45, 115.79, 3643.5],
        [-3222.45, 115.79, 3643.5, -3225.31, 117.78, 3647.27, -3224.88, 117.78, 3647.52],
        [-3225.31, 117.78, 3647.27, -3225.43, 117.67, 3647.47, -3224.88, 117.78, 3647.52],
        [-3224.88, 117.78, 3647.52, -3225.43, 117.67, 3647.47, -3227.09, 115.87, 3651.19],
        [-3225.43, 117.67, 3647.47, -3233.56, 116.03, 3646.68, -3227.09, 115.87, 3651.19],
        [-3227.09, 115.87, 3651.19, -3233.56, 116.03, 3646.68, -3234.7, 115.79, 3646.57],
        [-3233.56, 116.03, 3646.68, -3232.5, 117.78, 3642.93, -3234.7, 115.79, 3646.57],
        [-3232.5, 117.78, 3642.93, -3234.71, 115.79, 3646.57, -3234.7, 115.79, 3646.57]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3228.64, 114.04, 3649.66, -3228.66, 114.04, 3649.68, -3227.26, 113.65, 3650.5],
        [-3228.66, 114.04, 3649.68, -3225.18, 113.06, 3651.78, -3227.26, 113.65, 3650.5],
        [-3227.26, 113.65, 3650.5, -3225.18, 113.06, 3651.78, -3227.14, 113.65, 3650.31],
        [-3227.14, 113.65, 3650.31, -3225.18, 113.06, 3651.78, -3225.41, 113.65, 3647.43],
        [-3224.29, 113.65, 3645.58, -3224.35, 113.65, 3645.69, -3222.2, 113.06, 3646.85],
        [-3224.35, 113.65, 3645.69, -3224.42, 113.65, 3645.8, -3222.2, 113.06, 3646.85],
        [-3224.42, 113.65, 3645.8, -3225.32, 113.65, 3647.29, -3222.2, 113.06, 3646.85],
        [-3225.32, 113.65, 3647.29, -3225.35, 113.65, 3647.34, -3222.2, 113.06, 3646.85],
        [-3225.35, 113.65, 3647.34, -3225.41, 113.65, 3647.43, -3222.2, 113.06, 3646.85],
        [-3225.41, 113.65, 3647.43, -3225.18, 113.06, 3651.78, -3222.2, 113.06, 3646.85]
      ]
    }],
    outline: [[-3223.14, 3643.67], [-3229.9, 3639.59], [-3234.02, 3646.4], [-3233.26, 3646.86], [-3234.63, 3649.32], [-3229.97, 3651.99], [-3228.64, 3649.66], [-3227.26, 3650.5], [-3227.14, 3650.31], [-3225.26, 3651.44], [-3222.54, 3646.93], [-3224.42, 3645.8]],
    doors: [
      { on: [[-3225.26, 3651.44], [-3222.54, 3646.93]], s: 2.63, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3229.9, 3639.59], [-3234.02, 3646.4]], s: 3.98, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An alpine hut (Alphütte) of 1999 at Staflerstrasse 22 below the alp, under a saddle roof (ridge 329.7; batch 0 of
    // 11/1728/984, 82 m²) and the low lean-to on its east (batch 0 of 11/1729/984, which holds OpenStreetMap's shed
    // w1530833920 too, in no other module). Web photographs of the Berghaus Stafelalp and its alp (the restaurant's and
    // visitors', sure for the alp: its name on the gable, the cluster of huts) show huts of dark brown weathered logs on a
    // whitewashed stone foot where the slope drops, small windows in white frames, grey stone-slab roofs; the newest of
    // them is built in that look with fresh larch logs (guessed), the lean-to of boards.
    id: 'w132452123', name: 'the Alphütte at Staflerstrasse 22',
    exclude: [{ x: -3219.5, z: 2820.4, r: 3 }, { x: -3213.5, z: 2813.3, r: 3 }],
    floor: 319.42, storey: 2.86, base: 318.37, colour: C.white, shutters: SHUTTERS.none, bay: 1.4, plinth: 0.35,
    also: ['w1530833920'],
    timber: { from: 325.14, colour: C.larch },
    parts: [
      { ring: [[-3224.65, 2815.1], [-3227.5, 2820.85], [-3216.05, 2826.5], [-3213.2, 2820.75]], roof: 0 },
      { ring: [[-3209.56, 2812.23], [-3215.9, 2809.93], [-3217.51, 2814.38], [-3211.17, 2816.68]], roof: 1, colour: C.barn, timber: 'all' }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3226.96, 329.74, 2817.61, -3226.11, 329.74, 2818.04, -3225.34, 328.48, 2814.45],
        [-3225.34, 328.48, 2814.45, -3226.11, 329.74, 2818.04, -3220.56, 328.48, 2816.9],
        [-3226.11, 329.74, 2818.04, -3214.75, 329.74, 2823.88, -3220.56, 328.48, 2816.9],
        [-3216.77, 326.87, 2813.8, -3218.51, 326.87, 2812.91, -3216.87, 326.98, 2814.08],
        [-3218.51, 326.87, 2812.91, -3220.56, 328.48, 2816.9, -3216.87, 326.98, 2814.08],
        [-3216.87, 326.98, 2814.08, -3220.56, 328.48, 2816.9, -3214.67, 326.87, 2814.88],
        [-3220.56, 328.48, 2816.9, -3214.75, 329.74, 2823.88, -3214.67, 326.87, 2814.88],
        [-3214.67, 326.87, 2814.88, -3214.75, 329.74, 2823.88, -3211.17, 326.87, 2816.68],
        [-3211.17, 326.87, 2816.68, -3214.75, 329.74, 2823.88, -3210.39, 326.87, 2817.08],
        [-3210.39, 326.87, 2817.08, -3214.75, 329.74, 2823.88, -3214.06, 329.74, 2824.23],
        [-3214.06, 329.74, 2824.23, -3214.75, 329.74, 2823.88, -3215.87, 328.01, 2827.75],
        [-3214.75, 329.74, 2823.88, -3226.11, 329.74, 2818.04, -3215.87, 328.01, 2827.75],
        [-3215.87, 328.01, 2827.75, -3226.11, 329.74, 2818.04, -3228.77, 328.01, 2821.13],
        [-3226.11, 329.74, 2818.04, -3226.96, 329.74, 2817.61, -3228.77, 328.01, 2821.13]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3209.56, 326.17, 2812.23, -3215.9, 326.44, 2809.93, -3211.17, 326.17, 2816.68],
        [-3215.9, 326.44, 2809.93, -3217.51, 326.44, 2814.38, -3211.17, 326.17, 2816.68]
      ]
    }],
    outline: [[-3209.56, 2812.23], [-3215.9, 2809.93], [-3217.51, 2814.38], [-3211.17, 2816.68]],
    more: [{ id: 'w132452123', ring: [[-3224.65, 2815.1], [-3227.5, 2820.85], [-3216.05, 2826.5], [-3213.2, 2820.75]] }],
    doors: [
      { on: [[-3216.05, 2826.5], [-3213.2, 2820.75]], s: 3.21, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3222.86, 2820.73, 330.64]]
  },
  {
    // The Thomischhus at Lärchenweg 6 (two storeys) under a saddle roof over a notched plan (ridge 94.4; batch 0 of
    // 11/1729/976, 96 m², which holds OpenStreetMap's shed w1530838218 against its north-west wall too, in no other
    // module). The web search for its name found other houses of Frauenkirch; a Walser house is guessed: a white ground
    // floor under dark logs, green shutters, a carved balcony to the valley.
    id: 'w128856456', name: 'Thomischhus (Lärchenweg 6)',
    exclude: [{ x: -3181.7, z: 3671.3, r: 3 }],
    floor: 84.29, storey: 3.3, base: 83.24, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1530838218'],
    timber: { from: 87.59, colour: C.logs },
    parts: [
      { ring: [[-3188.52, 3674.06], [-3186.97, 3672.76], [-3187.82, 3671.76], [-3186.99, 3671.06], [-3188.49, 3669.28], [-3185.29, 3666.58], [-3183.79, 3668.36], [-3179.14, 3664.43], [-3174.99, 3669.35], [-3184.93, 3678.31]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3183.9, 93.05, 3668.22, -3183.33, 93.05, 3667.73, -3184.27, 92.83, 3667.78],
        [-3183.33, 93.05, 3667.73, -3185.2, 91.92, 3665.52, -3184.27, 92.83, 3667.78],
        [-3187.11, 93.05, 3670.92, -3187.47, 92.83, 3670.49, -3187.68, 93.05, 3671.4],
        [-3187.68, 93.05, 3671.4, -3187.47, 92.83, 3670.49, -3189.55, 91.92, 3669.19],
        [-3187.47, 92.83, 3670.49, -3184.27, 92.83, 3667.78, -3189.55, 91.92, 3669.19],
        [-3184.27, 92.83, 3667.78, -3185.2, 91.92, 3665.52, -3189.55, 91.92, 3669.19],
        [-3187.47, 93.38, 3670.49, -3180.85, 94.43, 3674.63, -3185.65, 94.43, 3668.95],
        [-3185.65, 94.43, 3668.95, -3180.85, 94.43, 3674.63, -3184.27, 93.72, 3667.78],
        [-3179.05, 91.04, 3663.37, -3184.27, 93.72, 3667.78, -3173.94, 91.04, 3669.42],
        [-3184.27, 93.72, 3667.78, -3180.85, 94.43, 3674.63, -3173.94, 91.04, 3669.42],
        [-3173.94, 91.04, 3669.42, -3180.85, 94.43, 3674.63, -3180.37, 94.43, 3675.2],
        [-3180.37, 94.43, 3675.2, -3180.85, 94.43, 3674.63, -3185, 91.69, 3679.38],
        [-3189.57, 91.69, 3673.97, -3185, 91.69, 3679.38, -3188.03, 92.58, 3672.67],
        [-3185, 91.69, 3679.38, -3180.85, 94.43, 3674.63, -3188.03, 92.58, 3672.67],
        [-3180.85, 94.43, 3674.63, -3187.47, 93.38, 3670.49, -3188.03, 92.58, 3672.67],
        [-3187.47, 93.38, 3670.49, -3188.87, 92.58, 3671.67, -3188.03, 92.58, 3672.67]
      ]
    }],
    steps: [
      [-3184.27, 92.83, 3667.79, -3187.47, 92.83, 3670.49, -3185.65, 94.43, 3668.95],
      [-3185.65, 94.43, 3668.95, -3187.47, 92.83, 3670.49, -3187.47, 93.38, 3670.49],
      [-3184.27, 92.83, 3667.79, -3185.65, 94.43, 3668.95, -3184.27, 93.72, 3667.79]
    ],
    outline: [[-3188.52, 3674.06], [-3186.97, 3672.76], [-3187.82, 3671.76], [-3186.99, 3671.06], [-3188.49, 3669.28], [-3185.29, 3666.58], [-3183.79, 3668.36], [-3179.14, 3664.43], [-3174.99, 3669.35], [-3184.93, 3678.31]],
    balconies: [
      { on: [[-3184.93, 3678.31], [-3174.99, 3669.35]], s0: 0.5, s1: 12.75, floors: [87.59], depth: 1.1, rail: 'carved' },
      { on: [[-3184.93, 3678.31], [-3174.99, 3669.35]], s0: 3.25, s1: 8.25, floors: [90.89], depth: 1.1, rail: 'carved' },
      { on: [[-3174.99, 3669.35], [-3179.14, 3664.43]], s0: 0.5, s1: 5.75, floors: [87.59], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3184.93, 3678.31], [-3174.99, 3669.35]], s: 6.69, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3184.49, 3671.72, 95.33]]
  },
  {
    // A small house of 1960 at Staflerstrasse 9 (one storey and an attic) set into a steep slope (6 m along it), under a
    // saddle roof (ridge 112.8; batch 0 of 11/1729/978, 35 m²). Mapillary has no photograph of it and the web search found
    // none: white render, green shutters and dark logs in its gable are guessed after the houses of the lower
    // Staflerstrasse, the Lärchenweg and the Lusiweg above Frauenkirch (about 1570–1700 m).
    id: 'w128856470', name: 'the house at Staflerstrasse 9',
    exclude: [{ x: -3178.9, z: 3486.5, r: 3 }],
    floor: 104.33, storey: 3.3, base: 103.28, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 111.62, colour: C.logs },
    parts: [
      { ring: [[-3174.73, 3485.79], [-3180.66, 3482.65], [-3183.11, 3487.26], [-3177.18, 3490.4]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3176.09, 112.84, 3488.35, -3182.02, 112.84, 3485.21, -3176.76, 111.28, 3491.76],
        [-3176.76, 111.28, 3491.76, -3182.02, 112.84, 3485.21, -3184.46, 111.28, 3487.68],
        [-3184.46, 111.28, 3487.68, -3182.02, 112.84, 3485.21, -3182.9, 112.84, 3484.74],
        [-3182.9, 112.84, 3484.74, -3182.02, 112.84, 3485.21, -3181.08, 111.28, 3481.29],
        [-3181.08, 111.28, 3481.29, -3182.02, 112.84, 3485.21, -3173.38, 111.28, 3485.37],
        [-3182.02, 112.84, 3485.21, -3176.09, 112.84, 3488.35, -3173.38, 111.28, 3485.37],
        [-3173.38, 111.28, 3485.37, -3176.09, 112.84, 3488.35, -3175.2, 112.84, 3488.82],
        [-3176.09, 112.84, 3488.35, -3176.76, 111.28, 3491.76, -3175.2, 112.84, 3488.82]
      ]
    }],
    outline: [[-3174.73, 3485.79], [-3180.66, 3482.65], [-3183.11, 3487.26], [-3177.18, 3490.4]],
    doors: [
      { on: [[-3183.11, 3487.26], [-3177.18, 3490.4]], s: 3.36, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3180.63, 3486.96, 113.74]]
  },
  {
    // A barn of 1900 at Mattaweg 2 (its address 2.1, 70 m²) under a saddle roof (ridge 107.1; batch 2 of 11/1729/978) on a
    // slope dropping 5 m along it, its lean-to along the south wall under a roof of one pitch (batch 1; the survey's floor
    // under it, batch 3, goes with it). Mapillary has no photograph of it (no web search for an unnamed building): a
    // rubble foot with small windows under dark boards, a hay door and a lean-to of boards are guessed.
    id: 'w128856414', name: 'the barn at Mattaweg 2.1',
    exclude: [{ x: -3173.3, z: 3428.9, r: 3 }, { x: -3173.2, z: 3433.5, r: 3 }, { x: -3173.2, z: 3434.1, r: 3 }],
    floor: 96.4, storey: 3.3, base: 95.35, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 99.7, colour: C.barn },
    winUpTo: 99.7,
    parts: [
      { ring: [[-3172.4, 3426.25], [-3178.98, 3426.16], [-3179.06, 3431.98], [-3167.63, 3432.14], [-3167.54, 3425.57], [-3172.39, 3425.51]], roof: 0 },
      { ring: [[-3177.08, 3432.01], [-3177.12, 3434.86], [-3169.29, 3434.97], [-3169.25, 3432.12]], roof: 1, colour: C.barn, timber: 'all' }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3175.97, 107.1, 3425.46, -3175.98, 107.1, 3426.21, -3173.14, 105.94, 3425.49],
        [-3175.98, 107.1, 3426.21, -3176.06, 107.1, 3432.02, -3173.14, 105.94, 3425.49],
        [-3173.13, 105.94, 3424.75, -3173.14, 105.94, 3425.49, -3166.78, 103.34, 3424.83],
        [-3166.78, 103.34, 3424.83, -3173.14, 105.94, 3425.49, -3166.89, 103.34, 3432.9],
        [-3173.14, 105.94, 3425.49, -3176.06, 107.1, 3432.02, -3166.89, 103.34, 3432.9],
        [-3166.89, 103.34, 3432.9, -3176.06, 107.1, 3432.02, -3176.07, 107.1, 3432.77],
        [-3176.07, 107.1, 3432.77, -3176.06, 107.1, 3432.02, -3179.82, 105.4, 3432.72],
        [-3179.82, 105.4, 3432.72, -3176.06, 107.1, 3432.02, -3179.72, 105.4, 3425.4],
        [-3176.06, 107.1, 3432.02, -3175.98, 107.1, 3426.21, -3179.72, 105.4, 3425.4],
        [-3175.98, 107.1, 3426.21, -3175.97, 107.1, 3425.46, -3179.72, 105.4, 3425.4]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3177.08, 104.17, 3432.01, -3177.12, 103.9, 3434.86, -3176.08, 104.17, 3432.02],
        [-3177.12, 103.9, 3434.86, -3169.29, 103.9, 3434.97, -3176.08, 104.17, 3432.02],
        [-3176.08, 104.17, 3432.02, -3169.29, 103.9, 3434.97, -3170.25, 104.17, 3432.1],
        [-3170.25, 104.17, 3432.1, -3169.29, 103.9, 3434.97, -3169.25, 104.17, 3432.12]
      ]
    }],
    outline: [[-3172.4, 3426.25], [-3178.98, 3426.16], [-3179.06, 3431.98], [-3177.08, 3432.01], [-3177.12, 3434.86], [-3169.29, 3434.97], [-3169.25, 3432.12], [-3167.63, 3432.14], [-3167.54, 3425.57], [-3172.39, 3425.51]],
    doors: [
      { on: [[-3178.98, 3426.16], [-3179.06, 3431.98]], s: 2.91, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3177.12, 3434.86], [-3169.29, 3434.97]], s: 3.92, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 at Staflerstrasse 7 (its address 7.6, 53 m²) under a saddle roof (ridge 111.7; batch 2 of
    // 11/1729/977) and its lower lean-to to the south-east (batch 0). Mapillary has no photograph of it (no web search for
    // an unnamed building): a rubble foot with small windows under dark boards and a hay door are guessed.
    id: 'w128856398', name: 'the barn at Staflerstrasse 7.6',
    exclude: [{ x: -3152.3, z: 3506.4, r: 3 }, { x: -3148.6, z: 3509.4, r: 3 }],
    floor: 100.92, storey: 2.97, base: 99.87, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 103.89, colour: C.barn },
    winUpTo: 103.89,
    parts: [
      { ring: [[-3151.95, 3511.57], [-3157.44, 3506.98], [-3152.7, 3501.29], [-3147.2, 3505.89]], roof: 0 },
      { ring: [[-3151.63, 3511.19], [-3149.61, 3512.88], [-3145.37, 3507.97], [-3147.47, 3506.22]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3149.45, 111.67, 3509.36, -3149.84, 111.67, 3509.04, -3151.89, 109.98, 3512.27],
        [-3149.84, 111.67, 3509.04, -3155.33, 111.67, 3504.45, -3151.89, 109.98, 3512.27],
        [-3151.89, 109.98, 3512.27, -3155.33, 111.67, 3504.45, -3158.15, 109.98, 3507.04],
        [-3158.15, 109.98, 3507.04, -3155.33, 111.67, 3504.45, -3155.71, 111.67, 3504.13],
        [-3155.71, 111.67, 3504.13, -3155.33, 111.67, 3504.45, -3152.76, 110.01, 3500.59],
        [-3155.33, 111.67, 3504.45, -3149.84, 111.67, 3509.04, -3152.76, 110.01, 3500.59],
        [-3152.76, 110.01, 3500.59, -3149.84, 111.67, 3509.04, -3146.5, 110.01, 3505.82],
        [-3149.84, 111.67, 3509.04, -3149.45, 111.67, 3509.36, -3146.5, 110.01, 3505.82]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3147.93, 109.74, 3505.28, -3147.2, 109.51, 3505.89, -3147.88, 109.74, 3505.22],
        [-3147.88, 109.74, 3505.22, -3147.2, 109.51, 3505.89, -3144.66, 108.76, 3507.92],
        [-3147.2, 109.51, 3505.89, -3147.47, 109.51, 3506.22, -3144.66, 108.76, 3507.92],
        [-3144.66, 108.76, 3507.92, -3147.47, 109.51, 3506.22, -3149.55, 108.78, 3513.58],
        [-3147.47, 109.51, 3506.22, -3151.63, 109.51, 3511.19, -3149.55, 108.78, 3513.58],
        [-3151.63, 109.51, 3511.19, -3151.95, 109.51, 3511.57, -3149.55, 108.78, 3513.58]
      ]
    }],
    outline: [[-3147.2, 3505.89], [-3152.7, 3501.29], [-3157.44, 3506.98], [-3151.95, 3511.57], [-3151.63, 3511.19], [-3149.61, 3512.88], [-3145.37, 3507.97], [-3147.47, 3506.22]],
    doors: [
      { on: [[-3147.2, 3505.89], [-3152.7, 3501.29]], s: 3.59, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3152.7, 3501.29], [-3157.44, 3506.98]], s: 3.7, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 at Staflerstrasse 4 (its address 4.2, 46 m²) under a saddle roof (ridge 102.8; batch 1 of
    // 11/1729/977). Mapillary has no photograph of it (no web search for an unnamed building): a rubble foot with small
    // windows under dark boards and a hay door are guessed.
    id: 'w128856458', name: 'the barn at Staflerstrasse 4.2',
    exclude: [{ x: -3115.3, z: 3523.1, r: 3 }],
    floor: 92.91, storey: 2.71, base: 91.86, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 95.62, colour: C.barn },
    winUpTo: 95.62,
    parts: [
      { ring: [[-3110.6, 3522.54], [-3115.65, 3518.35], [-3120.11, 3523.71], [-3115.07, 3527.91]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3111.96, 102.78, 3525.74, -3112.73, 102.78, 3525.1, -3114.94, 101.01, 3529.32],
        [-3112.73, 102.78, 3525.1, -3117.77, 102.78, 3520.91, -3114.94, 101.01, 3529.32],
        [-3114.94, 101.01, 3529.32, -3117.77, 102.78, 3520.91, -3121.52, 101.01, 3523.84],
        [-3121.52, 101.01, 3523.84, -3117.77, 102.78, 3520.91, -3118.54, 102.78, 3520.27],
        [-3118.54, 102.78, 3520.27, -3117.77, 102.78, 3520.91, -3115.77, 101.01, 3516.94],
        [-3115.77, 101.01, 3516.94, -3117.77, 102.78, 3520.91, -3109.2, 101.01, 3522.42],
        [-3117.77, 102.78, 3520.91, -3112.73, 102.78, 3525.1, -3109.2, 101.01, 3522.42],
        [-3112.73, 102.78, 3525.1, -3111.96, 102.78, 3525.74, -3109.2, 101.01, 3522.42]
      ]
    }],
    outline: [[-3110.6, 3522.54], [-3115.65, 3518.35], [-3120.11, 3523.71], [-3115.07, 3527.91]],
    doors: [
      { on: [[-3115.65, 3518.35], [-3120.11, 3523.71]], s: 3.49, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3115.07, 3527.91], [-3110.6, 3522.54]], s: 3.49, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 by the Mattaweg (Staflerstrasse 9.1 in the register, 46 m²) under a saddle roof (ridge 149.2; batch 3
    // of 11/1729/980). Mapillary has no photograph of it (no web search for an unnamed building): a rubble foot under dark
    // boards and a hay door are guessed.
    id: 'w128029430', name: 'the barn at Staflerstrasse 9.1',
    exclude: [{ x: -3088.2, z: 3263.7, r: 3 }],
    floor: 140.53, storey: 3.3, base: 139.48, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 143.83, colour: C.barn },
    winUpTo: 143.83,
    parts: [
      { ring: [[-3083.46, 3264.46], [-3087.38, 3258.97], [-3092.97, 3262.95], [-3089.05, 3268.44]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3094.36, 147.53, 3262.71, -3090.27, 149.22, 3261.03, -3090.85, 149.22, 3260.21],
        [-3090.85, 149.22, 3260.21, -3090.27, 149.22, 3261.03, -3087.14, 147.39, 3257.57],
        [-3087.14, 147.39, 3257.57, -3090.27, 149.22, 3261.03, -3082.07, 147.39, 3264.69],
        [-3090.27, 149.22, 3261.03, -3086.35, 149.22, 3266.52, -3082.07, 147.39, 3264.69],
        [-3082.07, 147.39, 3264.69, -3086.35, 149.22, 3266.52, -3085.77, 149.22, 3267.33],
        [-3085.77, 149.22, 3267.33, -3086.35, 149.22, 3266.52, -3089.28, 147.53, 3269.84],
        [-3086.35, 149.22, 3266.52, -3090.27, 149.22, 3261.03, -3089.28, 147.53, 3269.84],
        [-3090.27, 149.22, 3261.03, -3094.36, 147.53, 3262.71, -3089.28, 147.53, 3269.84]
      ]
    }],
    outline: [[-3083.46, 3264.46], [-3087.38, 3258.97], [-3092.97, 3262.95], [-3089.05, 3268.44]],
    doors: [
      { on: [[-3083.46, 3264.46], [-3087.38, 3258.97]], s: 3.37, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3089.05, 3268.44], [-3083.46, 3264.46]], s: 3.43, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 at Staflerstrasse 4 (its address 4.1, 46 m²) under a saddle roof (ridge 99.9; batch 3 of
    // 11/1729/977). Mapillary has no photograph of it (no web search for an unnamed building): a rubble foot under
    // silver-grey boards and a hay door are guessed.
    id: 'w128856397', name: 'the barn at Staflerstrasse 4.1',
    exclude: [{ x: -3076.5, z: 3527.8, r: 3 }],
    floor: 90.7, storey: 2.65, base: 89.65, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 93.35, colour: C.greyLogs },
    winUpTo: 93.35,
    parts: [
      { ring: [[-3072.15, 3525.81], [-3078.21, 3523.41], [-3080.84, 3529.92], [-3074.73, 3532.34]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3080.34, 99.89, 3526.03, -3079.41, 99.89, 3526.4, -3078.76, 98.12, 3522.12],
        [-3079.41, 99.89, 3526.4, -3073.33, 99.89, 3528.81, -3078.76, 98.12, 3522.12],
        [-3078.76, 98.12, 3522.12, -3073.33, 99.89, 3528.81, -3070.85, 98.12, 3525.25],
        [-3070.85, 98.12, 3525.25, -3073.33, 99.89, 3528.81, -3072.4, 99.89, 3529.17],
        [-3072.4, 99.89, 3529.17, -3073.33, 99.89, 3528.81, -3074.17, 98.23, 3533.64],
        [-3073.33, 99.89, 3528.81, -3079.41, 99.89, 3526.4, -3074.17, 98.23, 3533.64],
        [-3074.17, 98.23, 3533.64, -3079.41, 99.89, 3526.4, -3082.15, 98.23, 3530.48],
        [-3079.41, 99.89, 3526.4, -3080.34, 99.89, 3526.03, -3082.15, 98.23, 3530.48]
      ]
    }],
    outline: [[-3072.15, 3525.81], [-3078.21, 3523.41], [-3080.84, 3529.92], [-3074.73, 3532.34]],
    doors: [
      { on: [[-3080.84, 3529.92], [-3074.73, 3532.34]], s: 3.29, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3074.73, 3532.34], [-3072.15, 3525.81]], s: 3.51, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 by the Mattaweg (Staflerstrasse 6.1 and 8.1 in the register, 48 m²) under a saddle roof (ridge 146.7;
    // batch 2 of 11/1729/980). Mapillary has no photograph of it (no web search for an unnamed building): a rubble foot
    // under silver-grey boards and a hay door are guessed.
    id: 'w128029507', name: 'the barn at Staflerstrasse 6.1',
    exclude: [{ x: -3074.5, z: 3273.2, r: 3 }],
    floor: 137.44, storey: 2.65, base: 136.39, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 140.09, colour: C.greyLogs },
    winUpTo: 140.09,
    parts: [
      { ring: [[-3069.72, 3274.36], [-3073.59, 3268.49], [-3079.24, 3272.2], [-3075.37, 3278.08]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3068.34, 145.03, 3274.65, -3072.86, 146.7, 3276.43, -3072.31, 146.7, 3277.27],
        [-3072.31, 146.7, 3277.27, -3072.86, 146.7, 3276.43, -3075.65, 145.25, 3279.47],
        [-3072.86, 146.7, 3276.43, -3076.73, 146.7, 3270.55, -3075.65, 145.25, 3279.47],
        [-3075.65, 145.25, 3279.47, -3076.73, 146.7, 3270.55, -3080.62, 145.25, 3271.92],
        [-3080.62, 145.25, 3271.92, -3076.73, 146.7, 3270.55, -3077.28, 146.7, 3269.72],
        [-3073.31, 145.03, 3267.1, -3077.28, 146.7, 3269.72, -3072.82, 145.03, 3267.84],
        [-3077.28, 146.7, 3269.72, -3076.73, 146.7, 3270.55, -3072.82, 145.03, 3267.84],
        [-3076.73, 146.7, 3270.55, -3072.86, 146.7, 3276.43, -3072.82, 145.03, 3267.84],
        [-3072.86, 146.7, 3276.43, -3068.34, 145.03, 3274.65, -3072.82, 145.03, 3267.84]
      ]
    }],
    outline: [[-3069.72, 3274.36], [-3073.59, 3268.49], [-3079.24, 3272.2], [-3075.37, 3278.08]],
    doors: [
      { on: [[-3069.72, 3274.36], [-3073.59, 3268.49]], s: 3.52, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3079.24, 3272.2], [-3075.37, 3278.08]], s: 3.52, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1750 at Staflerstrasse 7 (its address 7.2, 48 m²) under a saddle roof (ridge 83.5; batch 1 of
    // 11/1729/976). Mapillary has no photograph of it (no web search for an unnamed building): a rubble foot with small
    // windows under dark boards and a hay door are guessed.
    id: 'w128856477', name: 'the barn at Staflerstrasse 7.2',
    exclude: [{ x: -3068.1, z: 3599.3, r: 3 }],
    floor: 73.93, storey: 2.65, base: 72.88, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 76.58, colour: C.barn },
    winUpTo: 76.58,
    parts: [
      { ring: [[-3063.36, 3598.09], [-3069.07, 3594.54], [-3072.93, 3600.48], [-3067.35, 3604.11]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3071.66, 83.49, 3597.15, -3071.04, 83.49, 3597.56, -3069.3, 81.89, 3593.52],
        [-3071.04, 83.49, 3597.56, -3065.42, 83.49, 3601.21, -3069.3, 81.89, 3593.52],
        [-3069.3, 81.89, 3593.52, -3065.42, 83.49, 3601.21, -3062.31, 81.83, 3597.86],
        [-3062.3, 81.83, 3597.87, -3062.31, 81.83, 3597.86, -3064.79, 83.49, 3601.62],
        [-3062.31, 81.83, 3597.86, -3065.42, 83.49, 3601.21, -3064.79, 83.49, 3601.62],
        [-3064.79, 83.49, 3601.62, -3065.42, 83.49, 3601.21, -3067.14, 81.83, 3605.14],
        [-3065.42, 83.49, 3601.21, -3071.04, 83.49, 3597.56, -3067.14, 81.83, 3605.14],
        [-3067.14, 81.83, 3605.14, -3071.04, 83.49, 3597.56, -3073.97, 81.83, 3600.7],
        [-3071.04, 83.49, 3597.56, -3071.66, 83.49, 3597.15, -3073.97, 81.83, 3600.7]
      ]
    }],
    outline: [[-3063.36, 3598.09], [-3069.07, 3594.54], [-3072.93, 3600.48], [-3067.35, 3604.11]],
    doors: [
      { on: [[-3063.36, 3598.09], [-3069.07, 3594.54]], s: 3.36, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3067.35, 3604.11], [-3063.36, 3598.09]], s: 3.61, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 by the Mattaweg (Staflerstrasse 8.1, 45 m²) under a saddle roof (ridge 147.5; batch 4 of
    // 11/1729/980); the low roof east of it (batches 0 and 1) lies at the ground: its hay bridge, taken out. Mapillary has
    // no photograph of it (no web search for an unnamed building): a rubble foot with small windows under dark boards and
    // a hay door are guessed.
    id: 'w128029533', name: 'the barn at Staflerstrasse 8.1',
    exclude: [{ x: -3066.7, z: 3268.2, r: 3 }, { x: -3061.8, z: 3266.5, r: 3 }],
    floor: 137.98, storey: 2.65, base: 136.93, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 140.63, colour: C.barn },
    winUpTo: 140.63,
    parts: [
      { ring: [[-3061.95, 3268.51], [-3066.1, 3263.54], [-3071.41, 3267.97], [-3067.27, 3272.94]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3069.57, 147.49, 3265.13, -3068.93, 147.49, 3265.9, -3065.97, 145.77, 3262.13],
        [-3065.97, 145.77, 3262.13, -3068.93, 147.49, 3265.9, -3060.55, 145.77, 3268.63],
        [-3068.93, 147.49, 3265.9, -3064.78, 147.49, 3270.87, -3060.55, 145.77, 3268.63],
        [-3060.55, 145.77, 3268.63, -3064.78, 147.49, 3270.87, -3064.15, 147.49, 3271.64],
        [-3064.15, 147.49, 3271.64, -3064.78, 147.49, 3270.87, -3067.4, 145.54, 3274.35],
        [-3064.78, 147.49, 3270.87, -3068.93, 147.49, 3265.9, -3067.4, 145.54, 3274.35],
        [-3067.4, 145.54, 3274.35, -3068.93, 147.49, 3265.9, -3072.82, 145.54, 3267.84],
        [-3068.93, 147.49, 3265.9, -3069.57, 147.49, 3265.13, -3072.82, 145.54, 3267.84]
      ]
    }],
    outline: [[-3061.95, 3268.51], [-3066.1, 3263.54], [-3071.41, 3267.97], [-3067.27, 3272.94]],
    doors: [
      { on: [[-3071.41, 3267.97], [-3067.27, 3272.94]], s: 3.23, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3067.27, 3272.94], [-3061.95, 3268.51]], s: 3.46, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A holiday chalet (Ferienhaus) of 1970 at Erbalpweg 18 (one storey and an attic) under a saddle roof over a notched
    // plan (ridge 414.8; batch 0 of 11/1730/989, 42 m²). Mapillary has no photograph of it (no web search for an unnamed
    // building): a whitewashed ground floor under larch boards, brown shutters and a timber balcony to the valley are
    // guessed.
    id: 'w132451934', name: 'the holiday chalet at Erbalpweg 18',
    exclude: [{ x: -3027.4, z: 2205.6, r: 3 }],
    floor: 407.27, storey: 2.85, base: 406.22, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 410.12, colour: C.larch },
    parts: [
      { ring: [[-3024.27, 2206.66], [-3023.94, 2202.37], [-3030.38, 2201.88], [-3030.94, 2209.21], [-3026.38, 2209.55], [-3026.1, 2206.52]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3028, 414.8, 2201.06, -3028.07, 414.8, 2202.06, -3022.87, 412.97, 2201.45],
        [-3023.35, 412.97, 2207.73, -3022.87, 412.97, 2201.45, -3025.19, 413.63, 2207.59],
        [-3022.87, 412.97, 2201.45, -3028.07, 414.8, 2202.06, -3025.19, 413.63, 2207.59],
        [-3028.07, 414.8, 2202.06, -3028.63, 414.8, 2209.38, -3025.19, 413.63, 2207.59],
        [-3025.19, 413.63, 2207.59, -3028.63, 414.8, 2209.38, -3025.48, 413.65, 2210.63],
        [-3025.48, 413.65, 2210.63, -3028.63, 414.8, 2209.38, -3028.71, 414.8, 2210.38],
        [-3028.71, 414.8, 2210.38, -3028.63, 414.8, 2209.38, -3032.02, 413.16, 2210.13],
        [-3028.63, 414.8, 2209.38, -3028.07, 414.8, 2202.06, -3032.02, 413.16, 2210.13],
        [-3032.02, 413.16, 2210.13, -3028.07, 414.8, 2202.06, -3031.3, 413.16, 2200.81],
        [-3028.07, 414.8, 2202.06, -3028, 414.8, 2201.06, -3031.3, 413.16, 2200.81]
      ]
    }],
    outline: [[-3024.27, 2206.66], [-3023.94, 2202.37], [-3030.38, 2201.88], [-3030.94, 2209.21], [-3026.38, 2209.55], [-3026.1, 2206.52]],
    balconies: [
      { on: [[-3030.94, 2209.21], [-3026.38, 2209.55]], s0: 0.5, s1: 4, floors: [410.12], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3030.94, 2209.21], [-3026.38, 2209.55]], s: 2.29, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3029.15, 2204.25, 415.7]]
  },
  {
    // A barn of 1900 at Staflerstrasse 7 (its address 7.3) under a saddle roof (ridge 79.5; batch 3 of 11/1730/977, 45 m²)
    // and the lower stable against its east end (ridge 75.9; batch 1, 27 m²). Mapillary has no photograph of it (no web
    // search for an unnamed building): a rubble foot with small windows under dark boards and a hay door are guessed.
    id: 'w128856406', name: 'the barn at Staflerstrasse 7.3',
    exclude: [{ x: -3021.3, z: 3574.4, r: 3 }, { x: -3016.9, z: 3577.3, r: 3 }],
    floor: 67.88, storey: 3.3, base: 66.83, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 71.18, colour: C.barn },
    winUpTo: 71.18,
    parts: [
      { ring: [[-3020.16, 3579.05], [-3025.94, 3575.54], [-3022.46, 3569.82], [-3016.68, 3573.32]], roof: 0 },
      { ring: [[-3020.06, 3578.88], [-3016.15, 3581.25], [-3013.13, 3576.28], [-3017.04, 3573.91]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3018.33, 79.5, 3576.05, -3024.11, 79.5, 3572.53, -3019.91, 78.11, 3580.08],
        [-3019.91, 78.11, 3580.08, -3024.11, 79.5, 3572.53, -3026.97, 78.11, 3575.79],
        [-3026.97, 78.11, 3575.79, -3024.11, 79.5, 3572.53, -3024.76, 79.5, 3572.14],
        [-3024.76, 79.5, 3572.14, -3024.11, 79.5, 3572.53, -3022.71, 78.06, 3568.78],
        [-3022.71, 78.06, 3568.78, -3024.11, 79.5, 3572.53, -3015.65, 78.06, 3573.07],
        [-3024.11, 79.5, 3572.53, -3018.33, 79.5, 3576.05, -3015.65, 78.06, 3573.07],
        [-3015.65, 78.06, 3573.07, -3018.33, 79.5, 3576.05, -3017.7, 79.5, 3576.43],
        [-3018.33, 79.5, 3576.05, -3019.91, 78.11, 3580.08, -3017.7, 79.5, 3576.43]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3021.56, 74.41, 3578.2, -3021.84, 74.17, 3578.67, -3020.16, 74.41, 3579.05],
        [-3020.06, 74.5, 3578.88, -3014.42, 75.94, 3578.4, -3018.32, 75.94, 3576.02],
        [-3018.32, 75.94, 3576.02, -3014.42, 75.94, 3578.4, -3017.04, 74.58, 3573.91],
        [-3018.08, 74.21, 3572.47, -3016.68, 74.21, 3573.32, -3018.05, 74.17, 3572.42],
        [-3018.05, 74.17, 3572.42, -3016.68, 74.21, 3573.32, -3012.1, 74.17, 3576.03],
        [-3016.68, 74.21, 3573.32, -3017.04, 74.58, 3573.91, -3012.1, 74.17, 3576.03],
        [-3017.04, 74.58, 3573.91, -3014.42, 75.94, 3578.4, -3012.1, 74.17, 3576.03],
        [-3012.1, 74.17, 3576.03, -3014.42, 75.94, 3578.4, -3013.78, 75.94, 3578.78],
        [-3013.78, 75.94, 3578.78, -3014.42, 75.94, 3578.4, -3015.9, 74.17, 3582.28],
        [-3014.42, 75.94, 3578.4, -3020.06, 74.5, 3578.88, -3015.9, 74.17, 3582.28],
        [-3020.06, 74.5, 3578.88, -3020.16, 74.41, 3579.05, -3015.9, 74.17, 3582.28],
        [-3020.16, 74.41, 3579.05, -3021.84, 74.17, 3578.67, -3015.9, 74.17, 3582.28]
      ]
    }],
    outline: [[-3016.68, 3573.32], [-3022.46, 3569.82], [-3025.94, 3575.54], [-3020.16, 3579.05], [-3020.06, 3578.88], [-3016.15, 3581.25], [-3013.13, 3576.28], [-3017.04, 3573.91]],
    doors: [
      { on: [[-3016.15, 3581.25], [-3013.13, 3576.28]], s: 2.91, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3025.94, 3575.54], [-3020.16, 3579.05]], s: 3.38, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A small barn of 1900 at Staflerstrasse 7 (its address 7.5, 29 m²) under a saddle roof (ridge 80.1; batch 5 of
    // 11/1730/977). Mapillary has no photograph of it (no web search for an unnamed building): a rubble foot under
    // silver-grey boards and a door are guessed.
    id: 'w128856453', name: 'the barn at Staflerstrasse 7.5',
    exclude: [{ x: -3017, z: 3548.3, r: 3 }],
    floor: 72.52, storey: 3.2, base: 71.47, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 75.72, colour: C.greyLogs },
    winUpTo: 75.72,
    parts: [
      { ring: [[-3014.72, 3551.4], [-3014.1, 3545.9], [-3019.34, 3545.31], [-3019.97, 3550.8]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3020, 79.04, 3544.48, -3016.82, 80.1, 3545.6, -3016.73, 80.1, 3544.85],
        [-3016.73, 80.1, 3544.85, -3016.82, 80.1, 3545.6, -3013.27, 79.11, 3545.24],
        [-3016.82, 80.1, 3545.6, -3017.44, 80.1, 3551.09, -3013.27, 79.11, 3545.24],
        [-3013.27, 79.11, 3545.24, -3017.44, 80.1, 3551.09, -3014.06, 79.11, 3552.23],
        [-3014.06, 79.11, 3552.23, -3017.44, 80.1, 3551.09, -3017.53, 80.1, 3551.83],
        [-3017.53, 80.1, 3551.83, -3017.44, 80.1, 3551.09, -3020.8, 79.04, 3551.46],
        [-3017.44, 80.1, 3551.09, -3016.82, 80.1, 3545.6, -3020.8, 79.04, 3551.46],
        [-3016.82, 80.1, 3545.6, -3020, 79.04, 3544.48, -3020.8, 79.04, 3551.46]
      ]
    }],
    outline: [[-3014.72, 3551.4], [-3014.1, 3545.9], [-3019.34, 3545.31], [-3019.97, 3550.8]],
    doors: [
      { on: [[-3014.1, 3545.9], [-3019.34, 3545.31]], s: 2.64, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1800 at Staflerstrasse 7 (its address 7.4, 34 m²) under a saddle roof (ridge 78.1; batch 2 of
    // 11/1730/977). Mapillary has no photograph of it (no web search for an unnamed building): a rubble foot under dark
    // boards and a door are guessed.
    id: 'w128856421', name: 'the barn at Staflerstrasse 7.4',
    exclude: [{ x: -3000.4, z: 3565.3, r: 3 }],
    floor: 69.64, storey: 3.3, base: 68.59, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 72.94, colour: C.barn },
    winUpTo: 72.94,
    parts: [
      { ring: [[-2997.17, 3562.73], [-3002.96, 3562.1], [-3003.59, 3567.98], [-2997.8, 3568.6]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3003.85, 76.85, 3561, -3000.33, 78.14, 3562.39, -3000.22, 78.14, 3561.39],
        [-3000.22, 78.14, 3561.39, -3000.33, 78.14, 3562.39, -2996.07, 76.74, 3561.84],
        [-3000.33, 78.14, 3562.39, -3000.96, 78.14, 3568.26, -2996.07, 76.74, 3561.84],
        [-2996.07, 76.74, 3561.84, -3000.96, 78.14, 3568.26, -2996.92, 76.74, 3569.7],
        [-2996.92, 76.74, 3569.7, -3000.96, 78.14, 3568.26, -3001.07, 78.14, 3569.26],
        [-3001.07, 78.14, 3569.26, -3000.96, 78.14, 3568.26, -3004.7, 76.85, 3568.87],
        [-3000.96, 78.14, 3568.26, -3000.33, 78.14, 3562.39, -3004.7, 76.85, 3568.87],
        [-3000.33, 78.14, 3562.39, -3003.85, 76.85, 3561, -3004.7, 76.85, 3568.87]
      ]
    }],
    outline: [[-2997.17, 3562.73], [-3002.96, 3562.1], [-3003.59, 3567.98], [-2997.8, 3568.6]],
    doors: [
      { on: [[-2997.8, 3568.6], [-2997.17, 3562.73]], s: 2.95, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // Haus Höhi at Mattaweg 2 (two storeys) under a saddle roof (ridge 113.9; batch 7 of 11/1730/979, 115 m²) and the
    // small part on its north-east (batch 8); the slab west of it at the ground (batches 0 and 2) is a terrace in the
    // slope, taken out, as the slab at the ground further west (batches 1 and 6, without an OpenStreetMap footprint). The
    // web search for its name found other houses; a white house under a top storey of dark logs, green shutters, timber
    // balconies to the valley are guessed after the houses of the Mattaweg above Frauenkirch (about 1660–1700 m).
    id: 'w128029551', name: 'Haus Höhi (Mattaweg 2)',
    exclude: [{ x: -2949.8, z: 3311.7, r: 3 }, { x: -2956.1, z: 3314.6, r: 3 }, { x: -2961.4, z: 3317.1, r: 3 }, { x: -2972.2, z: 3315.5, r: 3 }],
    floor: 100.52, storey: 2.74, base: 99.47, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 108.74, colour: C.logs },
    parts: [
      { ring: [[-2952.43, 3311.57], [-2949.78, 3309.45], [-2947.59, 3312.19], [-2950.25, 3314.31]], roof: 0 },
      { ring: [[-2956.13, 3306.93], [-2963.59, 3312.65], [-2955.93, 3322.27], [-2948.57, 3316.41]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2949.94, 112.64, 3314.7, -2946.89, 111.76, 3312.27, -2950.25, 112.64, 3314.31],
        [-2950.25, 112.64, 3314.31, -2946.89, 111.76, 3312.27, -2952.43, 112.64, 3311.57],
        [-2946.89, 111.76, 3312.27, -2949.69, 111.76, 3308.75, -2952.43, 112.64, 3311.57],
        [-2952.43, 112.64, 3311.57, -2949.69, 111.76, 3308.75, -2952.74, 112.64, 3311.18]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-2962.19, 111.85, 3314.37, -2958.86, 111.85, 3318.54, -2959.94, 113.93, 3309.86],
        [-2958.86, 111.85, 3318.54, -2952.33, 113.93, 3319.41, -2959.94, 113.93, 3309.86],
        [-2959.94, 113.93, 3309.86, -2952.33, 113.93, 3319.41, -2956, 111.66, 3305.89],
        [-2956, 111.66, 3305.89, -2952.33, 113.93, 3319.41, -2947.52, 111.66, 3316.53],
        [-2947.52, 111.66, 3316.53, -2952.33, 113.93, 3319.41, -2951.87, 113.93, 3319.99],
        [-2951.87, 113.93, 3319.99, -2952.33, 113.93, 3319.41, -2956.04, 111.5, 3323.32],
        [-2952.33, 113.93, 3319.41, -2958.86, 111.85, 3318.54, -2956.04, 111.5, 3323.32],
        [-2958.86, 111.85, 3318.54, -2958.88, 111.84, 3318.56, -2956.04, 111.5, 3323.32],
        [-2958.88, 111.84, 3318.56, -2959.04, 111.75, 3318.68, -2956.04, 111.5, 3323.32],
        [-2956.04, 111.5, 3323.32, -2959.04, 111.75, 3318.68, -2964.65, 111.5, 3312.52],
        [-2959.04, 111.75, 3318.68, -2962.37, 111.75, 3314.51, -2964.65, 111.5, 3312.52],
        [-2962.37, 111.75, 3314.51, -2962.21, 111.84, 3314.38, -2964.65, 111.5, 3312.52],
        [-2962.21, 111.84, 3314.38, -2962.19, 111.85, 3314.37, -2964.65, 111.5, 3312.52],
        [-2962.19, 111.85, 3314.37, -2959.94, 113.93, 3309.86, -2964.65, 111.5, 3312.52],
        [-2964.65, 111.5, 3312.52, -2959.94, 113.93, 3309.86, -2960.41, 113.93, 3309.27],
        [-2959.94, 113.93, 3309.86, -2956, 111.66, 3305.89, -2960.41, 113.93, 3309.27]
      ]
    }],
    outline: [[-2956.13, 3306.93], [-2963.59, 3312.65], [-2955.93, 3322.27], [-2948.57, 3316.41], [-2950.25, 3314.31], [-2947.59, 3312.19], [-2949.78, 3309.45], [-2952.43, 3311.57]],
    balconies: [
      { on: [[-2955.93, 3322.27], [-2948.57, 3316.41]], s0: 3, s1: 8.75, floors: [103.26], depth: 1.3, rail: 'timber' },
      { on: [[-2955.93, 3322.27], [-2948.57, 3316.41]], s0: 0.5, s1: 8.75, floors: [106, 108.74], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-2949.78, 3309.45], [-2952.43, 3311.57]], s: 1.7, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2954.16, 3315.68, 114.83]]
  },
  {
    // A farm shed (Einstellhalle) of 2020 at Mattaweg 1 (its address 1.1, 242 m²) under a saddle roof (ridge 118.9; batch
    // 6 of 11/1730/980) on a slope dropping 4 m across it. Mapillary has no photograph of it (no web search for an unnamed
    // building): a concrete foot under fresh larch boards, two wide doors to the lane and a brown roof are guessed after
    // the new farm buildings of the Mattaweg above Frauenkirch (about 1660–1700 m).
    id: 'w1530755026', name: 'the shed at Mattaweg 1.1',
    exclude: [{ x: -2952.1, z: 3259.1, r: 3 }],
    floor: 104.75, storey: 2.97, base: 103.7, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 107.72, colour: C.freshLarch },
    winUpTo: 107.72,
    parts: [
      { ring: [[-2950.03, 3270.12], [-2942.16, 3254.05], [-2954.31, 3248.1], [-2962.18, 3264.17]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-2954.54, 116.87, 3247.43, -2948.39, 118.89, 3251, -2948.17, 118.89, 3250.55],
        [-2948.17, 118.89, 3250.55, -2948.39, 118.89, 3251, -2941.49, 116.87, 3253.82],
        [-2941.49, 116.87, 3253.82, -2948.39, 118.89, 3251, -2949.8, 116.87, 3270.79],
        [-2948.39, 118.89, 3251, -2956.26, 118.89, 3267.07, -2949.8, 116.87, 3270.79],
        [-2949.8, 116.87, 3270.79, -2956.26, 118.89, 3267.07, -2956.48, 118.89, 3267.51],
        [-2956.48, 118.89, 3267.51, -2956.26, 118.89, 3267.07, -2962.85, 116.87, 3264.4],
        [-2956.26, 118.89, 3267.07, -2948.39, 118.89, 3251, -2962.85, 116.87, 3264.4],
        [-2948.39, 118.89, 3251, -2954.54, 116.87, 3247.43, -2962.85, 116.87, 3264.4]
      ]
    }],
    outline: [[-2950.03, 3270.12], [-2942.16, 3254.05], [-2954.31, 3248.1], [-2962.18, 3264.17]],
    doors: [
      { on: [[-2950.03, 3270.12], [-2942.16, 3254.05]], s: 4.47, w: 3.6, colour: [0.2, 0.1, 0.05], garage: true },
      { on: [[-2950.03, 3270.12], [-2942.16, 3254.05]], s: 13.42, w: 3.6, colour: [0.2, 0.1, 0.05], garage: true }
    ]
  },
  {
    // A stable of 1996 at Mattaweg 2 (its address 2.2, 213 m²) under a saddle roof (ridge 117.7; batch 9 of 11/1730/979)
    // and the lower part at its north-west end (batch 5, which holds OpenStreetMap's shed w1530755030 too, in no other
    // module). Mapillary has no photograph of it (no web search for an unnamed building): a concrete foot with a row of
    // windows under larch boards, hay doors and a brown roof are guessed.
    id: 'w128029552', name: 'the stable at Mattaweg 2.2',
    exclude: [{ x: -2943.8, z: 3293.9, r: 3 }, { x: -2952.1, z: 3300, r: 3 }],
    floor: 104.31, storey: 2.65, base: 103.26, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w1530755030'],
    timber: { from: 106.96, colour: C.larch },
    winUpTo: 106.96,
    parts: [
      { ring: [[-2943.34, 3283.15], [-2953.53, 3297.47], [-2943.24, 3304.79], [-2936.79, 3295.71], [-2937.93, 3294.9], [-2934.24, 3289.63]], roof: 0 },
      { ring: [[-2948.25, 3301.23], [-2950.2, 3303.97], [-2955.25, 3300.38], [-2953.3, 3297.63]], roof: 1 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-2949, 117.72, 3301.92, -2948.42, 117.72, 3301.1, -2954.92, 114.87, 3297.71],
        [-2954.92, 114.87, 3297.71, -2948.42, 117.72, 3301.1, -2943.58, 114.87, 3281.76],
        [-2948.42, 117.72, 3301.1, -2938.23, 117.72, 3286.79, -2943.58, 114.87, 3281.76],
        [-2943.58, 114.87, 3281.76, -2938.23, 117.72, 3286.79, -2937.65, 117.72, 3285.97],
        [-2937.65, 117.72, 3285.97, -2938.23, 117.72, 3286.79, -2932.85, 115.5, 3289.39],
        [-2932.85, 115.5, 3289.39, -2938.23, 117.72, 3286.79, -2936.54, 115.48, 3294.66],
        [-2938.23, 117.72, 3286.79, -2948.42, 117.72, 3301.1, -2936.54, 115.48, 3294.66],
        [-2935.39, 114.95, 3295.47, -2936.54, 115.48, 3294.66, -2943.01, 114.95, 3306.18],
        [-2936.54, 115.48, 3294.66, -2948.42, 117.72, 3301.1, -2943.01, 114.95, 3306.18],
        [-2948.42, 117.72, 3301.1, -2949, 117.72, 3301.92, -2943.01, 114.95, 3306.18]
      ]
    }, {
      skin: 'brown',
      tris: [
        [-2948.48, 114.77, 3301.55, -2953.53, 114.77, 3297.96, -2949.97, 113.56, 3305.37],
        [-2949.97, 113.56, 3305.37, -2953.53, 114.77, 3297.96, -2956.65, 113.56, 3300.61],
        [-2956.65, 113.56, 3300.61, -2953.53, 114.77, 3297.96, -2954.34, 114.77, 3297.38],
        [-2951.78, 113.56, 3295.01, -2952.36, 113.56, 3294.59, -2953.53, 114.63, 3297.47],
        [-2952.36, 113.56, 3294.59, -2954.34, 114.77, 3297.38, -2953.53, 114.63, 3297.47],
        [-2954.34, 114.77, 3297.38, -2953.53, 114.77, 3297.96, -2953.53, 114.63, 3297.47],
        [-2953.53, 114.63, 3297.47, -2953.53, 114.77, 3297.96, -2953.3, 114.63, 3297.63],
        [-2953.3, 114.63, 3297.63, -2953.53, 114.77, 3297.96, -2948.25, 114.63, 3301.23],
        [-2953.53, 114.77, 3297.96, -2948.48, 114.77, 3301.55, -2948.25, 114.63, 3301.23],
        [-2948.25, 114.63, 3301.23, -2948.48, 114.77, 3301.55, -2947.43, 114.63, 3301.8],
        [-2947.43, 114.63, 3301.8, -2948.48, 114.77, 3301.55, -2947.66, 114.77, 3302.13],
        [-2948.48, 114.77, 3301.55, -2949.97, 113.56, 3305.37, -2947.66, 114.77, 3302.13]
      ]
    }],
    outline: [[-2943.34, 3283.15], [-2953.53, 3297.47], [-2953.3, 3297.63], [-2955.25, 3300.38], [-2950.2, 3303.97], [-2948.25, 3301.23], [-2943.24, 3304.79], [-2936.79, 3295.71], [-2937.93, 3294.9], [-2934.24, 3289.63]],
    doors: [
      { on: [[-2943.34, 3283.15], [-2953.53, 3297.47]], s: 8.79, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A shed of 1996 at Mattaweg 2 (the address of the stable west of it, 42 m²) under a saddle roof (ridge 115.2; batch 4
    // of 11/1730/979). Mapillary has no photograph of it (no web search for an unnamed building): a concrete foot under
    // larch boards and a door are guessed.
    id: 'w1530755029', name: 'the shed at Mattaweg 2.2',
    exclude: [{ x: -2936.3, z: 3283.8, r: 3 }],
    floor: 104.79, storey: 2.94, base: 103.74, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 107.73, colour: C.larch },
    winUpTo: 107.73,
    parts: [
      { ring: [[-2941.17, 3284.7], [-2937.65, 3279.74], [-2932.03, 3283.73], [-2935.56, 3288.69]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-2934.75, 113.64, 3289.27, -2930.64, 113.64, 3283.49, -2935.56, 114, 3288.69],
        [-2930.64, 113.64, 3283.49, -2934.71, 115.18, 3281.83, -2935.56, 114, 3288.69],
        [-2935.56, 114, 3288.69, -2934.71, 115.18, 3281.83, -2938.24, 115.18, 3286.79],
        [-2938.24, 115.18, 3286.79, -2934.71, 115.18, 3281.83, -2941.17, 113.97, 3284.7],
        [-2941.99, 113.64, 3284.12, -2941.17, 113.97, 3284.7, -2937.88, 113.64, 3278.34],
        [-2941.17, 113.97, 3284.7, -2934.71, 115.18, 3281.83, -2937.88, 113.64, 3278.34],
        [-2937.88, 113.64, 3278.34, -2934.71, 115.18, 3281.83, -2934.13, 115.18, 3281.01],
        [-2934.71, 115.18, 3281.83, -2930.64, 113.64, 3283.49, -2934.13, 115.18, 3281.01]
      ]
    }],
    outline: [[-2941.17, 3284.7], [-2937.65, 3279.74], [-2932.03, 3283.73], [-2935.56, 3288.69]],
    doors: [
      { on: [[-2937.65, 3279.74], [-2941.17, 3284.7]], s: 3.04, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2932.03, 3283.73], [-2937.65, 3279.74]], s: 3.45, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The house of 1940 at Staflerstrasse 4 (two storeys) under a saddle roof over a notched plan (ridge 58.0; batch 0 of
    // 11/1730/977, 181 m²), and the flat-roofed block of its garage reaching out to the east, a terrace on its roof (top
    // 50.1; batch 4). Mapillary has no photograph of it and the web search found none: a white house under a top storey of
    // dark logs, brown shutters, timber balconies to the valley, a garage of white render with two grey doors under a
    // terrace are guessed.
    id: 'w128856534', name: 'the house at Staflerstrasse 4',
    exclude: [{ x: -2904, z: 3572.6, r: 3 }, { x: -2909.7, z: 3569.2, r: 3 }],
    floor: 43.73, storey: 3.19, base: 42.68, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 50.11, colour: C.logs },
    parts: [
      { ring: [[-2908.2, 3567.7], [-2909.94, 3575.28], [-2899.88, 3577.58], [-2898.15, 3570.01]], top: 50.14, railing: [0.13, 0.068, 0.036] },
      { ring: [[-2917.35, 3573.06], [-2913.26, 3574], [-2913.94, 3576.99], [-2907.76, 3578.41], [-2906.54, 3573.11], [-2904.52, 3573.57], [-2902.11, 3563.05], [-2914.4, 3560.23]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2915.73, 58.02, 3563.79, -2915.24, 58.02, 3563.9, -2914.77, 55.92, 3559.63],
        [-2914.77, 55.92, 3559.63, -2915.24, 58.02, 3563.9, -2901.51, 55.92, 3562.67],
        [-2915.24, 58.02, 3563.9, -2902.95, 58.02, 3566.72, -2901.51, 55.92, 3562.67],
        [-2901.51, 55.92, 3562.67, -2902.95, 58.02, 3566.72, -2902.46, 58.02, 3566.83],
        [-2902.46, 58.02, 3566.83, -2902.95, 58.02, 3566.72, -2904.15, 55.39, 3574.17],
        [-2904.15, 55.39, 3574.17, -2902.95, 58.02, 3566.72, -2906.17, 55.39, 3573.7],
        [-2902.95, 58.02, 3566.72, -2915.24, 58.02, 3563.9, -2906.17, 55.39, 3573.7],
        [-2914.54, 53.49, 3577.36, -2907.39, 53.49, 3579.01, -2913.85, 54.56, 3574.38],
        [-2907.39, 53.49, 3579.01, -2906.17, 55.39, 3573.7, -2913.85, 54.56, 3574.38],
        [-2906.17, 55.39, 3573.7, -2915.24, 58.02, 3563.9, -2913.85, 54.56, 3574.38],
        [-2913.85, 54.56, 3574.38, -2915.24, 58.02, 3563.9, -2917.94, 54.56, 3573.44],
        [-2915.24, 58.02, 3563.9, -2915.73, 58.02, 3563.79, -2917.94, 54.56, 3573.44]
      ]
    }],
    outline: [[-2917.35, 3573.06], [-2913.26, 3574], [-2913.94, 3576.99], [-2907.76, 3578.41], [-2907.18, 3575.91], [-2899.88, 3577.58], [-2898.15, 3570.01], [-2903.43, 3568.8], [-2902.11, 3563.05], [-2914.4, 3560.23]],
    balconies: [
      { on: [[-2904.52, 3573.57], [-2902.11, 3563.05]], s0: 5, s1: 7.25, floors: [46.92], depth: 1.3, rail: 'timber' },
      { on: [[-2904.52, 3573.57], [-2902.11, 3563.05]], s0: 5, s1: 10.25, floors: [50.11], depth: 1.3, rail: 'timber' },
      { on: [[-2904.52, 3573.57], [-2902.11, 3563.05]], s0: 0.75, s1: 10.25, floors: [53.3], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-2904.52, 3573.57], [-2902.11, 3563.05]], s: 5.4, w: 1.1, colour: [0.22, 0.11, 0.05] },
      { on: [[-2899.88, 3577.58], [-2898.15, 3570.01]], s: 1.94, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-2899.88, 3577.58], [-2898.15, 3570.01]], s: 5.82, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ],
    chimneys: [[-2911.29, 3565.73, 58.92]]
  },
  {
    // A barn of 1900 at Mattaweg 1 (its address 1.4, 123 m²) under a saddle roof (ridge 113.6; batch 4 of 11/1730/980) and
    // the small higher annex at its north corner (batch 2, which holds OpenStreetMap's shed w1530755025, in no other
    // module); its lean-to along the south-west wall (batch 5, OpenStreetMap's w1530755024) is a roof lying at the ground
    // there: taken out. Mapillary has no photograph of it (no web search for an unnamed building): a rubble foot with
    // small windows under dark boards and hay doors are guessed.
    id: 'w128029499', name: 'the barn at Mattaweg 1.4',
    exclude: [{ x: -2902.5, z: 3179.6, r: 3 }, { x: -2897, z: 3174.1, r: 3 }],
    floor: 102.58, storey: 2.81, base: 101.53, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w1530755025'],
    timber: { from: 105.39, colour: C.barn },
    winUpTo: 105.39,
    parts: [
      { ring: [[-2910.35, 3179.16], [-2902.81, 3187.47], [-2894.7, 3180.1], [-2902.23, 3171.8]], roof: 0 },
      { ring: [[-2899.82, 3174.45], [-2897.4, 3172.02], [-2895.06, 3174.35], [-2897.6, 3176.9]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2911.41, 111.32, 3179.11, -2906.79, 113.64, 3183.08, -2902.18, 111.32, 3170.74],
        [-2906.79, 113.64, 3183.08, -2898.68, 113.64, 3175.71, -2902.18, 111.32, 3170.74],
        [-2902.18, 111.32, 3170.74, -2898.68, 113.64, 3175.71, -2898.12, 113.64, 3175.21],
        [-2898.12, 113.64, 3175.21, -2898.68, 113.64, 3175.71, -2893.64, 111.07, 3180.15],
        [-2898.68, 113.64, 3175.71, -2906.79, 113.64, 3183.08, -2893.64, 111.07, 3180.15],
        [-2893.64, 111.07, 3180.15, -2906.79, 113.64, 3183.08, -2902.86, 111.07, 3188.53],
        [-2902.86, 111.07, 3188.53, -2906.79, 113.64, 3183.08, -2907.35, 113.64, 3183.58],
        [-2906.79, 113.64, 3183.08, -2911.41, 111.32, 3179.11, -2907.35, 113.64, 3183.58]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-2896.93, 111.93, 3177.64, -2893.64, 110.16, 3174.35, -2897.6, 111.91, 3176.9],
        [-2897.6, 111.91, 3176.9, -2893.64, 110.16, 3174.35, -2899.82, 111.85, 3174.45],
        [-2900.5, 111.83, 3173.71, -2899.82, 111.85, 3174.45, -2897.4, 110.16, 3170.6],
        [-2899.82, 111.85, 3174.45, -2893.64, 110.16, 3174.35, -2897.4, 110.16, 3170.6]
      ]
    }],
    outline: [[-2910.35, 3179.16], [-2902.81, 3187.47], [-2894.7, 3180.1], [-2897.6, 3176.9], [-2895.06, 3174.35], [-2897.4, 3172.02], [-2899.82, 3174.45], [-2902.23, 3171.8]],
    doors: [
      { on: [[-2897.6, 3176.9], [-2895.06, 3174.35]], s: 1.8, w: 2.7, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2910.35, 3179.16], [-2902.81, 3187.47]], s: 5.61, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The farmhouse at Mattaweg 1 (two storeys) under a saddle roof (ridge 114.7; batch 0 of 11/1730/981, 110 m²).
    // Mapillary has no photograph of it and the web search found none: a Walser farmhouse is guessed: a white ground floor
    // under dark logs, green shutters, a carved balcony to the valley.
    id: 'w128029423', name: 'the farmhouse at Mattaweg 1',
    exclude: [{ x: -2879.9, z: 3135.9, r: 3 }],
    floor: 104.16, storey: 2.67, base: 103.11, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 109.5, colour: C.logs },
    parts: [
      { ring: [[-2872.41, 3135.94], [-2880.98, 3128.59], [-2887.35, 3136.01], [-2878.79, 3143.36]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2875.48, 114.7, 3139.52, -2884.05, 114.7, 3132.16, -2878.68, 112.34, 3144.77],
        [-2878.68, 112.34, 3144.77, -2884.05, 114.7, 3132.16, -2888.76, 112.34, 3136.11],
        [-2888.76, 112.34, 3136.11, -2884.05, 114.7, 3132.16, -2884.8, 114.7, 3131.51],
        [-2884.8, 114.7, 3131.51, -2884.05, 114.7, 3132.16, -2881.08, 112.06, 3127.18],
        [-2881.08, 112.06, 3127.18, -2884.05, 114.7, 3132.16, -2871, 112.06, 3135.84],
        [-2884.05, 114.7, 3132.16, -2875.48, 114.7, 3139.52, -2871, 112.06, 3135.84],
        [-2871, 112.06, 3135.84, -2875.48, 114.7, 3139.52, -2874.73, 114.7, 3140.17],
        [-2875.48, 114.7, 3139.52, -2878.68, 112.34, 3144.77, -2874.73, 114.7, 3140.17]
      ]
    }],
    outline: [[-2872.41, 3135.94], [-2880.98, 3128.59], [-2887.35, 3136.01], [-2878.79, 3143.36]],
    balconies: [
      { on: [[-2887.35, 3136.01], [-2878.79, 3143.36]], s0: 2.25, s1: 10.75, floors: [106.83], depth: 1.1, rail: 'carved' },
      { on: [[-2887.35, 3136.01], [-2878.79, 3143.36]], s0: 0.5, s1: 10.75, floors: [109.5], depth: 1.1, rail: 'carved' },
      { on: [[-2878.79, 3143.36], [-2872.41, 3135.94]], s0: 0.5, s1: 9.25, floors: [106.83, 109.5], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-2878.79, 3143.36], [-2872.41, 3135.94]], s: 4.89, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2881.86, 3135.22, 115.6]]
  },
  {
    // The house at Mattaweg 4 (two storeys) under a saddle roof (ridge 113.9; batch 2 of 11/1731/980, 100 m²) and its
    // annex to the north-west (ridge 111.2; batch 1 of 11/1730/981). Mapillary has no photograph of it and the web search
    // found none: a cream house under a top storey of dark logs, brown shutters and timber balconies to the valley are
    // guessed. The low slab by the lane west of it (batches 0 and 3 of 11/1730/980, without an OpenStreetMap footprint,
    // 1.1 m over the ground) is taken out.
    id: 'w128029481', name: 'the house at Mattaweg 4',
    exclude: [{ x: -2872.4, z: 3157.2, r: 3 }, { x: -2868.9, z: 3164.5, r: 3 }, { x: -2880.6, z: 3163.2, r: 3 }],
    floor: 103.09, storey: 2.92, base: 102.04, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 108.93, colour: C.logs },
    parts: [
      { ring: [[-2870.96, 3157.66], [-2873.97, 3154.83], [-2876.51, 3157.53], [-2873.5, 3160.37]], roof: 0 },
      { ring: [[-2867.28, 3171.7], [-2861.71, 3165.79], [-2870.67, 3157.36], [-2876.24, 3163.27]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2870.96, 110.58, 3157.66, -2875.64, 111.2, 3156.6, -2872.62, 111.2, 3159.44],
        [-2872.62, 111.2, 3159.44, -2875.64, 111.2, 3156.6, -2873.5, 110.71, 3160.37],
        [-2873.5, 110.71, 3160.37, -2875.64, 111.2, 3156.6, -2874.18, 110.33, 3161.09],
        [-2874.18, 110.33, 3161.09, -2875.64, 111.2, 3156.6, -2877.93, 110.33, 3157.57],
        [-2877.93, 110.33, 3157.57, -2875.64, 111.2, 3156.6, -2876.37, 111.2, 3155.92],
        [-2876.37, 111.2, 3155.92, -2875.64, 111.2, 3156.6, -2874.01, 110.33, 3153.41],
        [-2875.64, 111.2, 3156.6, -2870.96, 110.58, 3157.66, -2874.01, 110.33, 3153.41],
        [-2870.96, 110.58, 3157.66, -2870.67, 110.47, 3157.36, -2874.01, 110.33, 3153.41],
        [-2874.01, 110.33, 3153.41, -2870.67, 110.47, 3157.36, -2866.78, 110.33, 3160.22],
        [-2870.67, 110.47, 3157.36, -2867.18, 110.47, 3160.64, -2866.78, 110.33, 3160.22]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-2877.65, 111.84, 3163.32, -2873.17, 113.93, 3160.01, -2873.9, 113.93, 3159.33],
        [-2873.9, 113.93, 3159.33, -2873.17, 113.93, 3160.01, -2870.72, 112.11, 3155.95],
        [-2873.17, 113.93, 3160.01, -2864.21, 113.93, 3168.44, -2870.72, 112.11, 3155.95],
        [-2870.72, 112.11, 3155.95, -2864.21, 113.93, 3168.44, -2860.3, 112.11, 3165.74],
        [-2860.3, 112.11, 3165.74, -2864.21, 113.93, 3168.44, -2863.48, 113.93, 3169.12],
        [-2863.48, 113.93, 3169.12, -2864.21, 113.93, 3168.44, -2867.23, 111.84, 3173.11],
        [-2864.21, 113.93, 3168.44, -2873.17, 113.93, 3160.01, -2867.23, 111.84, 3173.11],
        [-2873.17, 113.93, 3160.01, -2877.65, 111.84, 3163.32, -2867.23, 111.84, 3173.11]
      ]
    }],
    outline: [[-2867.28, 3171.7], [-2861.71, 3165.79], [-2870.67, 3157.36], [-2870.96, 3157.66], [-2873.97, 3154.83], [-2876.51, 3157.53], [-2873.5, 3160.37], [-2876.24, 3163.27]],
    balconies: [
      { on: [[-2876.51, 3157.53], [-2873.5, 3160.37]], s0: 0.5, s1: 3.5, floors: [106.01], depth: 1.3, rail: 'timber' },
      { on: [[-2876.24, 3163.27], [-2867.28, 3171.7]], s0: 0.5, s1: 11.75, floors: [106.01, 108.93], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-2873.97, 3154.83], [-2876.51, 3157.53]], s: 1.85, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2873.32, 3157.55, 112.1]]
  },
  {
    // The house at Staflerstrasse 7 (two storeys) under a saddle roof (ridge 41.8; batch 1 of 11/1730/976, 90 m²) on a
    // slope dropping 5 m along it, and the narrow flat-roofed block before its south-west wall (top 40.7; batch 0, without
    // an OpenStreetMap footprint of its own): a stack of balconies. Mapillary has no photograph of it and the web search
    // found none: a white house under a top storey of dark logs with green shutters is guessed after the houses of the
    // lower Staflerstrasse, the Lärchenweg and the Lusiweg above Frauenkirch (about 1570–1700 m).
    id: 'w128856505', name: 'the house at Staflerstrasse 7',
    exclude: [{ x: -2869.4, z: 3604.5, r: 3 }, { x: -2868.3, z: 3608.5, r: 3 }],
    floor: 30.51, storey: 2.65, base: 29.46, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 35.81, colour: C.logs },
    parts: [
      { ring: [[-2871.14, 3610.68], [-2871.39, 3611.03], [-2876.45, 3607.5], [-2869.44, 3598.07], [-2862.43, 3602.97], [-2864.99, 3606.62], [-2865.41, 3606.32]], roof: 0 },
      { ring: [[-2869.34, 3611.94], [-2871.14, 3610.68], [-2867.21, 3605.06], [-2865.41, 3606.32]], top: 40.71, stack: true, rail: 'timber' }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2877.15, 39.85, 3607.61, -2874.19, 41.81, 3604.46, -2874.6, 41.81, 3604.17],
        [-2874.6, 41.81, 3604.17, -2874.19, 41.81, 3604.46, -2869.55, 38.27, 3597.38],
        [-2864.86, 40.55, 3607.31, -2861.74, 38.27, 3602.84, -2867.09, 40.55, 3605.75],
        [-2861.74, 38.27, 3602.84, -2869.55, 38.27, 3597.38, -2867.09, 40.55, 3605.75],
        [-2869.55, 38.27, 3597.38, -2874.19, 41.81, 3604.46, -2867.09, 40.55, 3605.75],
        [-2874.19, 41.81, 3604.46, -2869.22, 41.81, 3607.93, -2867.09, 40.55, 3605.75],
        [-2867.09, 40.55, 3605.75, -2869.22, 41.81, 3607.93, -2868.81, 41.81, 3608.22],
        [-2868.81, 41.81, 3608.22, -2869.22, 41.81, 3607.93, -2871.27, 39.85, 3611.73],
        [-2869.22, 41.81, 3607.93, -2874.19, 41.81, 3604.46, -2871.27, 39.85, 3611.73],
        [-2874.19, 41.81, 3604.46, -2877.15, 39.85, 3607.61, -2871.27, 39.85, 3611.73]
      ]
    }],
    steps: [
      [-2864.99, 40.34, 3606.62, -2867.21, 40.35, 3605.06, -2865.41, 37.94, 3606.32],
      [-2865.41, 37.94, 3606.32, -2867.21, 40.35, 3605.06, -2867.21, 37.94, 3605.06],
      [-2867.21, 40.35, 3605.06, -2869.22, 41.81, 3607.93, -2867.21, 37.94, 3605.06],
      [-2867.21, 37.94, 3605.06, -2869.22, 41.81, 3607.93, -2871.14, 37.94, 3610.68],
      [-2869.22, 41.81, 3607.93, -2871.39, 40.08, 3611.03, -2871.14, 37.94, 3610.68]
    ],
    outline: [[-2865.41, 3606.32], [-2864.99, 3606.62], [-2862.43, 3602.97], [-2869.44, 3598.07], [-2876.45, 3607.5], [-2871.39, 3611.03], [-2871.14, 3610.68], [-2869.34, 3611.94]],
    doors: [
      { on: [[-2864.99, 3606.62], [-2862.43, 3602.97]], s: 2.23, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2873.09, 3606.32, 42.71]]
  },
  {
    // A farmhouse of 1920 at Mattaweg 5 (one storey and an attic in the register) on a slope dropping 3 m across it, under
    // a saddle roof (ridge 144.9; batch 5 of 11/1731/982, 90 m²). Mapillary has no photograph of it and the web search
    // found none: a Walser house is guessed: a white ground floor under dark logs, brown shutters, a carved balcony to the
    // valley.
    id: 'w128029474', name: 'the farmhouse at Mattaweg 5',
    exclude: [{ x: -2851, z: 2994.8, r: 3 }],
    floor: 132.38, storey: 2.65, base: 131.33, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 140.33, colour: C.logs },
    parts: [
      { ring: [[-2853.17, 3001.26], [-2844.51, 2996.47], [-2848.91, 2988.51], [-2857.57, 2993.3]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2855.31, 144.93, 2997.37, -2846.66, 144.93, 2992.59, -2848.52, 142.55, 2987.15],
        [-2848.52, 142.55, 2987.15, -2846.66, 144.93, 2992.59, -2845.78, 144.93, 2992.11],
        [-2845.78, 144.93, 2992.11, -2846.66, 144.93, 2992.59, -2843.15, 142.61, 2996.86],
        [-2846.66, 144.93, 2992.59, -2855.31, 144.93, 2997.37, -2843.15, 142.61, 2996.86],
        [-2843.15, 142.61, 2996.86, -2855.31, 144.93, 2997.37, -2853.56, 142.61, 3002.61],
        [-2853.56, 142.61, 3002.61, -2855.31, 144.93, 2997.37, -2856.19, 144.93, 2997.86],
        [-2856.19, 144.93, 2997.86, -2855.31, 144.93, 2997.37, -2858.92, 142.55, 2992.9],
        [-2855.31, 144.93, 2997.37, -2848.52, 142.55, 2987.15, -2858.92, 142.55, 2992.9]
      ]
    }],
    outline: [[-2853.17, 3001.26], [-2844.51, 2996.47], [-2848.91, 2988.51], [-2857.57, 2993.3]],
    balconies: [
      { on: [[-2853.17, 3001.26], [-2844.51, 2996.47]], s0: 0.5, s1: 9.25, floors: [135.03, 137.68, 140.33], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-2848.91, 2988.51], [-2857.57, 2993.3]], s: 4.95, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2849.86, 2993.33, 145.83]]
  },
  {
    // The house at Mattaweg 6 (two storeys) under a saddle roof over a notched plan (ridge 112.2; batch 3 of 11/1731/981,
    // 94 m²). Mapillary has no photograph of it and the web search found none: white render under a top storey of larch
    // boards, green shutters and timber balconies to the valley are guessed after the houses of the Mattaweg above
    // Frauenkirch (about 1660–1700 m).
    id: 'w128029476', name: 'the house at Mattaweg 6',
    exclude: [{ x: -2817.6, z: 3154.6, r: 3 }],
    floor: 102.68, storey: 3.3, base: 101.63, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 105.98, colour: C.larch },
    parts: [
      { ring: [[-2810.81, 3155.2], [-2815.61, 3151.26], [-2815.13, 3150.68], [-2818.77, 3147.7], [-2824.51, 3154.7], [-2816.07, 3161.62]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2813.73, 112.15, 3159.95, -2814.31, 112.15, 3159.47, -2815.96, 110.13, 3162.67],
        [-2814.31, 112.15, 3159.47, -2822.75, 112.15, 3152.56, -2815.96, 110.13, 3162.67],
        [-2815.96, 110.13, 3162.67, -2822.75, 112.15, 3152.56, -2825.56, 110.13, 3154.81],
        [-2825.56, 110.13, 3154.81, -2822.75, 112.15, 3152.56, -2823.33, 112.15, 3152.08],
        [-2823.33, 112.15, 3152.08, -2822.75, 112.15, 3152.56, -2818.87, 109.52, 3146.64],
        [-2814.08, 109.52, 3150.58, -2818.87, 109.52, 3146.64, -2814.56, 109.8, 3151.16],
        [-2818.87, 109.52, 3146.64, -2822.75, 112.15, 3152.56, -2814.56, 109.8, 3151.16],
        [-2822.75, 112.15, 3152.56, -2814.31, 112.15, 3159.47, -2814.56, 109.8, 3151.16],
        [-2814.56, 109.8, 3151.16, -2814.31, 112.15, 3159.47, -2809.76, 109.8, 3155.1],
        [-2814.31, 112.15, 3159.47, -2813.73, 112.15, 3159.95, -2809.76, 109.8, 3155.1]
      ]
    }],
    outline: [[-2810.81, 3155.2], [-2815.61, 3151.26], [-2815.13, 3150.68], [-2818.77, 3147.7], [-2824.51, 3154.7], [-2816.07, 3161.62]],
    balconies: [
      { on: [[-2824.51, 3154.7], [-2816.07, 3161.62]], s0: 0.5, s1: 10.25, floors: [105.98], depth: 1.3, rail: 'timber' },
      { on: [[-2816.07, 3161.62], [-2810.81, 3155.2]], s0: 0.5, s1: 7.75, floors: [105.98], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-2818.77, 3147.7], [-2824.51, 3154.7]], s: 4.53, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2816.52, 3156.5, 113.05]]
  },
  {
    // A garage of 1985 at Staflerstrasse 5 (its address 5.1, 41 m²) under a saddle roof (ridge 31.4; batch 1 of
    // 11/1731/977). Mapillary has no photograph of it (no web search for an unnamed building): white render, a brown
    // garage door and a window row are guessed.
    id: 'w128856493', name: 'the garage at Staflerstrasse 5.1',
    exclude: [{ x: -2816.8, z: 3588.4, r: 3 }],
    floor: 23.71, storey: 3.01, base: 22.66, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: 26.72,
    parts: [
      { ring: [[-2812.42, 3589.47], [-2816.38, 3583.91], [-2821.28, 3587.41], [-2817.32, 3592.96]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2814.28, 31.42, 3590.79, -2818.24, 31.42, 3585.23, -2817.5, 29.82, 3594],
        [-2817.5, 29.82, 3594, -2818.24, 31.42, 3585.23, -2822.33, 29.82, 3587.23],
        [-2822.33, 29.82, 3587.23, -2818.24, 31.42, 3585.23, -2818.67, 31.42, 3584.62],
        [-2818.67, 31.42, 3584.62, -2818.24, 31.42, 3585.23, -2816.21, 30.16, 3582.87],
        [-2816.21, 30.16, 3582.87, -2818.24, 31.42, 3585.23, -2811.38, 30.16, 3589.64],
        [-2818.24, 31.42, 3585.23, -2814.28, 31.42, 3590.79, -2811.38, 30.16, 3589.64],
        [-2811.38, 30.16, 3589.64, -2814.28, 31.42, 3590.79, -2813.84, 31.42, 3591.4],
        [-2814.28, 31.42, 3590.79, -2817.5, 29.82, 3594, -2813.84, 31.42, 3591.4]
      ]
    }],
    outline: [[-2812.42, 3589.47], [-2816.38, 3583.91], [-2821.28, 3587.41], [-2817.32, 3592.96]],
    doors: [
      { on: [[-2816.38, 3583.91], [-2821.28, 3587.41]], s: 3.01, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true }
    ]
  },
  {
    // Haus Rupp, a farmhouse of 1580 at Mattaweg 8 (Mattaweg 8 and 10 in the register, flats today, two storeys) under a
    // saddle roof over a long notched plan (ridge 115.3; batch 0 of 11/1731/981, 168 m²), the lower annex at its
    // north-west end (batch 4, which holds OpenStreetMap's shed w1530755023 too, in no other module), the flat-roofed part
    // at its east end (top 111.9; batch 5) and the hut east of it (batch 7, without an OpenStreetMap footprint of its
    // own). The web search for its name found other houses; a Walser farmhouse is guessed: a white ground floor under dark
    // logs, green shutters, a carved balcony to the valley; the annexes of boards.
    id: 'w128029526', name: 'Haus Rupp (Mattaweg 8)',
    exclude: [{ x: -2801.2, z: 3135.1, r: 3 }, { x: -2806.1, z: 3134, r: 3 }, { x: -2822.6, z: 3124.9, r: 3 }, { x: -2815.5, z: 3131.7, r: 3 }],
    floor: 105.36, storey: 2.65, base: 104.31, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1530755023'],
    timber: { from: 110.66, colour: C.logs },
    parts: [
      { ring: [[-2802.01, 3138.03], [-2798.24, 3134.57], [-2800.39, 3132.24], [-2804.15, 3135.7]], roof: 0, colour: C.barn, timber: 'all' },
      { ring: [[-2803.17, 3134.79], [-2806.75, 3130.9], [-2809.11, 3133.07], [-2805.37, 3137.22], [-2803.95, 3135.92], [-2804.15, 3135.7]], top: 111.86 },
      { ring: [[-2825.58, 3128.04], [-2828.54, 3124.77], [-2822.21, 3119.04], [-2819.25, 3122.32]], roof: 1, colour: C.barn, timber: 'all' },
      { ring: [[-2818.56, 3121.7], [-2808.84, 3132.45], [-2809.3, 3132.86], [-2805.31, 3137.29], [-2810.2, 3141.7], [-2815.79, 3135.49], [-2816.97, 3136.55], [-2821.27, 3131.87], [-2821.9, 3132.44], [-2825.74, 3128.19]], roof: 2 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2802.01, 111.42, 3138.03, -2800.16, 112.03, 3136.33, -2804.15, 111.42, 3135.7],
        [-2804.15, 111.42, 3135.7, -2800.16, 112.03, 3136.33, -2802.3, 112.03, 3134],
        [-2800.16, 112.03, 3136.33, -2798.36, 111.39, 3134.68, -2802.3, 112.03, 3134],
        [-2802.3, 112.03, 3134, -2798.36, 111.39, 3134.68, -2800.39, 111.35, 3132.24],
        [-2800.39, 111.35, 3132.24, -2798.36, 111.39, 3134.68, -2798.24, 111.35, 3134.57]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-2815.3, 111.47, 3125.3, -2815.25, 111.47, 3125.25, -2818.23, 112.68, 3122.07],
        [-2815.25, 111.47, 3125.25, -2818.17, 112.68, 3122.02, -2818.23, 112.68, 3122.07],
        [-2818.23, 112.68, 3122.07, -2818.17, 112.68, 3122.02, -2818.56, 112.5, 3121.7],
        [-2818.17, 112.68, 3122.02, -2822.14, 110.58, 3117.63, -2818.56, 112.5, 3121.7],
        [-2818.56, 112.5, 3121.7, -2822.14, 110.58, 3117.63, -2819.25, 112.5, 3122.32],
        [-2823.07, 111.47, 3132.32, -2822.49, 111.47, 3131.79, -2825.99, 112.68, 3129.08],
        [-2822.49, 111.47, 3131.79, -2825.41, 112.68, 3128.56, -2825.99, 112.68, 3129.08],
        [-2825.41, 112.68, 3128.56, -2825.74, 112.5, 3128.19, -2825.99, 112.68, 3129.08],
        [-2825.99, 112.68, 3129.08, -2825.74, 112.5, 3128.19, -2829.96, 110.58, 3124.69],
        [-2825.74, 112.5, 3128.19, -2825.58, 112.5, 3128.04, -2829.96, 110.58, 3124.69],
        [-2825.58, 112.5, 3128.04, -2819.25, 112.5, 3122.32, -2829.96, 110.58, 3124.69],
        [-2819.25, 112.5, 3122.32, -2822.14, 110.58, 3117.63, -2829.96, 110.58, 3124.69]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-2826.8, 113.03, 3128.14, -2821.33, 115.25, 3124.2, -2821.83, 115.25, 3123.64],
        [-2821.83, 115.25, 3123.64, -2821.33, 115.25, 3124.2, -2818.51, 113.11, 3120.64],
        [-2807.79, 113.11, 3132.51, -2818.51, 113.11, 3120.64, -2808.24, 113.41, 3132.92],
        [-2818.51, 113.11, 3120.64, -2821.33, 115.25, 3124.2, -2808.24, 113.41, 3132.92],
        [-2821.33, 115.25, 3124.2, -2807.61, 115.25, 3139.37, -2808.24, 113.41, 3132.92],
        [-2808.24, 113.41, 3132.92, -2807.61, 115.25, 3139.37, -2804.25, 113.41, 3137.34],
        [-2804.25, 113.41, 3137.34, -2807.61, 115.25, 3139.37, -2807.11, 115.25, 3139.93],
        [-2807.11, 115.25, 3139.93, -2807.61, 115.25, 3139.37, -2810.25, 113.85, 3142.76],
        [-2810.25, 113.85, 3142.76, -2807.61, 115.25, 3139.37, -2815.85, 113.85, 3136.55],
        [-2807.61, 115.25, 3139.37, -2821.33, 115.25, 3124.2, -2815.85, 113.85, 3136.55],
        [-2817.02, 113.33, 3137.6, -2815.85, 113.85, 3136.55, -2821.32, 113.31, 3132.93],
        [-2815.85, 113.85, 3136.55, -2821.33, 115.25, 3124.2, -2821.32, 113.31, 3132.93],
        [-2821.33, 115.25, 3124.2, -2826.8, 113.03, 3128.14, -2821.32, 113.31, 3132.93],
        [-2821.32, 113.31, 3132.93, -2826.8, 113.03, 3128.14, -2821.95, 113.03, 3133.5]
      ]
    }],
    outline: [[-2825.74, 3128.19], [-2821.9, 3132.44], [-2821.27, 3131.87], [-2816.97, 3136.55], [-2815.79, 3135.49], [-2810.2, 3141.7], [-2805.31, 3137.29], [-2805.37, 3137.22], [-2803.95, 3135.92], [-2802.01, 3138.03], [-2798.24, 3134.57], [-2800.39, 3132.24], [-2803.17, 3134.79], [-2806.75, 3130.9], [-2809.11, 3133.07], [-2809.3, 3132.86], [-2808.84, 3132.45], [-2818.56, 3121.7], [-2819.25, 3122.32], [-2822.21, 3119.04], [-2828.54, 3124.77], [-2825.58, 3128.04]],
    balconies: [
      { on: [[-2825.74, 3128.19], [-2821.9, 3132.44]], s0: 0.5, s1: 5, floors: [108.01, 110.66], depth: 1.1, rail: 'carved' },
      { on: [[-2821.27, 3131.87], [-2816.97, 3136.55]], s0: 0.5, s1: 5.75, floors: [108.01, 110.66], depth: 1.1, rail: 'carved' },
      { on: [[-2815.79, 3135.49], [-2810.2, 3141.7]], s0: 0.5, s1: 7.75, floors: [108.01, 110.66], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-2800.39, 3132.24], [-2804.15, 3135.7]], s: 2.55, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2817.35, 3129.94, 116.15]]
  },
  {
    // A house of 1900 at Mattaweg 10 (two storeys) under a saddle roof over a notched plan (ridge 116.2; batch 6 of
    // 11/1731/981, 35 m²) and the lower part on its north-west (ridge 114.2; batch 1, which holds OpenStreetMap's shed
    // w1530755022, in no other module). Mapillary has no photograph of it and the web search found none: a white house
    // under a top storey of dark logs, brown shutters are guessed.
    id: 'w128029445', name: 'the house at Mattaweg 10',
    exclude: [{ x: -2811.8, z: 3121.7, r: 3 }, { x: -2814.5, z: 3118.2, r: 3 }],
    floor: 105.84, storey: 2.93, base: 104.79, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1530755022'],
    timber: { from: 111.7, colour: C.logs },
    parts: [
      { ring: [[-2816.16, 3121.02], [-2813.92, 3123.62], [-2813.28, 3123.07], [-2810.69, 3125.9], [-2807.39, 3123.05], [-2812.13, 3117.55]], roof: 0 },
      { ring: [[-2815.85, 3120.75], [-2818.9, 3117.2], [-2814.87, 3113.72], [-2810.12, 3119.23], [-2810.44, 3119.51]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2805.98, 114.63, 3123.16, -2809.62, 116.16, 3124.97, -2808.97, 116.16, 3125.73],
        [-2808.97, 116.16, 3125.73, -2809.62, 116.16, 3124.97, -2810.78, 114.99, 3127.29],
        [-2810.78, 114.99, 3127.29, -2809.62, 116.16, 3124.97, -2813.37, 114.94, 3124.46],
        [-2809.62, 116.16, 3124.97, -2814.36, 116.16, 3119.47, -2813.37, 114.94, 3124.46],
        [-2814.03, 114.51, 3125.03, -2813.37, 114.94, 3124.46, -2817.57, 114.51, 3120.92],
        [-2813.37, 114.94, 3124.46, -2814.36, 116.16, 3119.47, -2817.57, 114.51, 3120.92],
        [-2817.57, 114.51, 3120.92, -2814.36, 116.16, 3119.47, -2815.02, 116.16, 3118.71],
        [-2815.02, 116.16, 3118.71, -2814.36, 116.16, 3119.47, -2812.03, 114.63, 3116.14],
        [-2814.36, 116.16, 3119.47, -2809.62, 116.16, 3124.97, -2812.03, 114.63, 3116.14],
        [-2809.62, 116.16, 3124.97, -2805.98, 114.63, 3123.16, -2812.03, 114.63, 3116.14]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-2812.07, 114.19, 3117.62, -2811.75, 114.19, 3117.34, -2812.13, 114.16, 3117.55],
        [-2816.1, 114.19, 3121.09, -2816.16, 114.16, 3121.02, -2816.54, 114.19, 3121.47],
        [-2816.54, 114.19, 3121.47, -2816.16, 114.16, 3121.02, -2820.31, 112.62, 3117.1],
        [-2816.16, 114.16, 3121.02, -2815.84, 114.16, 3120.75, -2820.31, 112.62, 3117.1],
        [-2815.84, 114.16, 3120.75, -2812.13, 114.16, 3117.55, -2820.31, 112.62, 3117.1],
        [-2820.31, 112.62, 3117.1, -2812.13, 114.16, 3117.55, -2814.77, 112.62, 3112.31],
        [-2812.13, 114.16, 3117.55, -2811.75, 114.19, 3117.34, -2814.77, 112.62, 3112.31],
        [-2814.77, 112.62, 3112.31, -2811.75, 114.19, 3117.34, -2810.99, 114.19, 3116.69],
        [-2810.44, 113.74, 3119.51, -2811.75, 114.19, 3117.34, -2812.07, 114.19, 3117.62],
        [-2813.28, 113.58, 3123.07, -2813.92, 113.58, 3123.62, -2813.18, 113.55, 3123.18],
        [-2813.18, 113.55, 3123.18, -2813.92, 113.58, 3123.62, -2814.26, 113.55, 3124.12],
        [-2814.26, 113.55, 3124.12, -2813.92, 113.58, 3123.62, -2816.54, 114.19, 3121.47],
        [-2813.92, 113.58, 3123.62, -2816.1, 114.19, 3121.09, -2816.54, 114.19, 3121.47],
        [-2811.75, 114.19, 3117.34, -2810.44, 113.74, 3119.51, -2810.99, 114.19, 3116.69],
        [-2810.99, 114.19, 3116.69, -2810.44, 113.74, 3119.51, -2808.71, 113.55, 3119.33],
        [-2810.44, 113.74, 3119.51, -2809.79, 113.55, 3120.26, -2808.71, 113.55, 3119.33]
      ]
    }],
    outline: [[-2816.16, 3121.02], [-2813.92, 3123.62], [-2813.28, 3123.07], [-2810.69, 3125.9], [-2807.39, 3123.05], [-2810.44, 3119.51], [-2810.12, 3119.23], [-2814.87, 3113.72], [-2818.9, 3117.2], [-2815.85, 3120.75]],
    doors: [
      { on: [[-2818.9, 3117.2], [-2815.85, 3120.75]], s: 2.34, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2814.01, 3120.48, 115.09]]
  },
  {
    // A house of 1994 at Mattaweg 3 (3.1 and 3.2 in the register) under three saddle roofs (ridges 127.6, 128.2 and 124.9;
    // batches 4, 3 and 1 of 11/1731/982, 81 m² in all); the slab south of it at the ground (batches 0 and 2) is a terrace
    // in the slope, taken out. Mapillary has no photograph of it and the web search found none: white render under larch
    // boards, dark frames and timber balconies to the valley are guessed after the newer houses of the Mattaweg above
    // Frauenkirch (about 1660–1700 m).
    id: 'w128029441', name: 'the house at Mattaweg 3',
    exclude: [{ x: -2808.9, z: 3033.2, r: 3 }, { x: -2810.2, z: 3030.3, r: 3 }, { x: -2802.8, z: 3032.1, r: 3 }, { x: -2807, z: 3037.4, r: 3 }],
    floor: 116.92, storey: 2.98, base: 115.87, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 122.88, colour: C.freshLarch },
    parts: [
      { ring: [[-2810.69, 3037.63], [-2813.4, 3031.77], [-2807.03, 3028.86], [-2804.36, 3034.74]], roof: 0 },
      { ring: [[-2807.22, 3028.95], [-2808.14, 3026.95], [-2814.12, 3029.67], [-2813.21, 3031.68]], roof: 1 },
      { ring: [[-2806.17, 3030.75], [-2802.3, 3028.98], [-2800.43, 3033.11], [-2805.24, 3035.3]], roof: 2 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2810.09, 127.62, 3030.25, -2807.4, 127.62, 3036.13, -2803.03, 125.8, 3035.24],
        [-2803.03, 125.8, 3035.24, -2807.4, 127.62, 3036.13, -2806.99, 127.62, 3037.04],
        [-2806.99, 127.62, 3037.04, -2807.4, 127.62, 3036.13, -2811.22, 125.97, 3038.97],
        [-2807.4, 127.62, 3036.13, -2810.09, 127.62, 3030.25, -2811.22, 125.97, 3038.97],
        [-2811.22, 125.97, 3038.97, -2810.09, 127.62, 3030.25, -2814.73, 125.97, 3031.27],
        [-2814.73, 125.97, 3031.27, -2810.09, 127.62, 3030.25, -2810.5, 127.62, 3029.35],
        [-2810.5, 127.62, 3029.35, -2810.09, 127.62, 3030.25, -2806.54, 125.8, 3027.54],
        [-2810.09, 127.62, 3030.25, -2803.03, 125.8, 3035.24, -2806.54, 125.8, 3027.54]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-2807.22, 126.97, 3028.95, -2811.33, 128.17, 3028.4, -2810.41, 128.17, 3030.4],
        [-2810.41, 128.17, 3030.4, -2811.33, 128.17, 3028.4, -2813.21, 127, 3031.68],
        [-2812.15, 126.91, 3034.52, -2813.4, 126.91, 3031.77, -2812.63, 126.71, 3034.74],
        [-2812.63, 126.71, 3034.74, -2813.4, 126.91, 3031.77, -2815.11, 126.71, 3029.3],
        [-2813.4, 126.91, 3031.77, -2813.21, 127, 3031.68, -2815.11, 126.71, 3029.3],
        [-2813.21, 127, 3031.68, -2811.33, 128.17, 3028.4, -2815.11, 126.71, 3029.3],
        [-2815.11, 126.71, 3029.3, -2811.33, 128.17, 3028.4, -2811.64, 128.17, 3027.72],
        [-2811.64, 128.17, 3027.72, -2811.33, 128.17, 3028.4, -2807.76, 126.71, 3025.95],
        [-2811.33, 128.17, 3028.4, -2807.22, 126.97, 3028.95, -2807.76, 126.71, 3025.95],
        [-2807.22, 126.97, 3028.95, -2807.03, 126.89, 3028.86, -2807.76, 126.71, 3025.95],
        [-2807.76, 126.71, 3025.95, -2807.03, 126.89, 3028.86, -2805.29, 126.71, 3031.39],
        [-2805.29, 126.71, 3031.39, -2807.03, 126.89, 3028.86, -2805.78, 126.89, 3031.62]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-2806.21, 124.9, 3035.59, -2805.74, 124.9, 3036.62, -2805.3, 124.64, 3035.17],
        [-2805.3, 124.64, 3035.17, -2805.74, 124.9, 3036.62, -2804.36, 124.38, 3034.74],
        [-2806.59, 124.38, 3029.84, -2806.17, 124.38, 3030.75, -2801.81, 123.04, 3027.66],
        [-2806.17, 124.38, 3030.75, -2804.36, 124.38, 3034.74, -2801.81, 123.04, 3027.66],
        [-2801.81, 123.04, 3027.66, -2804.36, 124.38, 3034.74, -2799.1, 123.04, 3033.6],
        [-2804.36, 124.38, 3034.74, -2805.74, 124.9, 3036.62, -2799.1, 123.04, 3033.6]
      ]
    }],
    outline: [[-2806.17, 3030.75], [-2807.03, 3028.86], [-2807.22, 3028.95], [-2808.14, 3026.95], [-2814.12, 3029.67], [-2813.21, 3031.68], [-2813.4, 3031.77], [-2810.69, 3037.63], [-2805.27, 3035.16], [-2805.24, 3035.3], [-2800.43, 3033.11], [-2802.3, 3028.98]],
    balconies: [
      { on: [[-2810.69, 3037.63], [-2804.36, 3034.74]], s0: 0.5, s1: 6.25, floors: [119.9, 122.88], depth: 1.3, rail: 'timber' },
      { on: [[-2805.24, 3035.3], [-2800.43, 3033.11]], s0: 0.5, s1: 4.75, floors: [119.9], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-2805.24, 3035.3], [-2800.43, 3033.11]], s: 2.64, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2810.02, 3029.09, 129.07]]
  },
  {
    // The larger house of 1995 at Staflerstrasse 5 (three storeys) under a saddle roof (ridge 30.4; batch 0 of
    // 11/1731/976, 127 m²). Mapillary has no photograph of it and the web search found none: white render under a top
    // storey of larch boards, dark window frames and timber balconies to the valley are guessed after the newer houses of
    // the lower Staflerstrasse, the Lärchenweg and the Lusiweg above Frauenkirch (about 1570–1700 m).
    id: 'w128856526', name: 'the house at Staflerstrasse 5',
    exclude: [{ x: -2807.4, z: 3643.1, r: 3 }],
    floor: 17.72, storey: 3.02, base: 16.67, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 23.76, colour: C.freshLarch },
    parts: [
      { ring: [[-2801.98, 3636.87], [-2799.62, 3645.86], [-2812.89, 3649.33], [-2815.25, 3640.35]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2805.31, 30.36, 3647.35, -2807.67, 30.36, 3638.36, -2817.08, 26.52, 3639.27],
        [-2817.08, 26.52, 3639.27, -2807.67, 30.36, 3638.36, -2808.05, 30.36, 3636.91],
        [-2808.05, 30.36, 3636.91, -2807.67, 30.36, 3638.36, -2800.91, 27.11, 3635.04],
        [-2807.67, 30.36, 3638.36, -2805.31, 30.36, 3647.35, -2800.91, 27.11, 3635.04],
        [-2800.91, 27.11, 3635.04, -2805.31, 30.36, 3647.35, -2797.79, 27.11, 3646.93],
        [-2797.79, 27.11, 3646.93, -2805.31, 30.36, 3647.35, -2804.93, 30.36, 3648.8],
        [-2804.93, 30.36, 3648.8, -2805.31, 30.36, 3647.35, -2813.96, 26.52, 3651.16],
        [-2805.31, 30.36, 3647.35, -2817.08, 26.52, 3639.27, -2813.96, 26.52, 3651.16]
      ]
    }],
    outline: [[-2801.98, 3636.87], [-2799.62, 3645.86], [-2812.89, 3649.33], [-2815.25, 3640.35]],
    balconies: [
      { on: [[-2812.89, 3649.33], [-2799.62, 3645.86]], s0: 0.5, s1: 13, floors: [20.74, 23.76], depth: 1.3, rail: 'timber' },
      { on: [[-2812.89, 3649.33], [-2799.62, 3645.86]], s0: 5.25, s1: 10.25, floors: [26.78], depth: 1.3, rail: 'timber' },
      { on: [[-2799.62, 3645.86], [-2801.98, 3636.87]], s0: 0.5, s1: 8.75, floors: [20.74, 23.76], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-2801.98, 3636.87], [-2815.25, 3640.35]], s: 6.86, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2807.83, 3641.3, 31.26]]
  },
  {
    // A barn of 1900 at Lusiweg 6 (its address 6.2, 43 m²) under a saddle roof (ridge 58.6; batch 1 of 11/1731/978).
    // Mapillary has no photograph of it (no web search for an unnamed building): a rubble foot under dark boards and a hay
    // door are guessed.
    id: 'w128029417', name: 'the barn at Lusiweg 6.2',
    exclude: [{ x: -2802.6, z: 3378.6, r: 3 }],
    floor: 48.76, storey: 2.65, base: 47.71, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 51.41, colour: C.barn },
    winUpTo: 51.41,
    parts: [
      { ring: [[-2798.13, 3379.86], [-2801.04, 3374.24], [-2807.11, 3377.39], [-2804.21, 3383]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2796.78, 56.37, 3380.29, -2801.34, 58.58, 3381.52, -2800.88, 58.58, 3382.4],
        [-2800.88, 58.58, 3382.4, -2801.34, 58.58, 3381.52, -2804.64, 56.62, 3384.35],
        [-2801.34, 58.58, 3381.52, -2804.24, 58.58, 3375.9, -2804.64, 56.62, 3384.35],
        [-2804.64, 56.62, 3384.35, -2804.24, 58.58, 3375.9, -2808.46, 56.62, 3376.96],
        [-2808.46, 56.62, 3376.96, -2804.24, 58.58, 3375.9, -2804.7, 58.58, 3375.01],
        [-2804.7, 58.58, 3375.01, -2804.24, 58.58, 3375.9, -2800.61, 56.37, 3372.9],
        [-2804.24, 58.58, 3375.9, -2801.34, 58.58, 3381.52, -2800.61, 56.37, 3372.9],
        [-2801.34, 58.58, 3381.52, -2796.78, 56.37, 3380.29, -2800.61, 56.37, 3372.9]
      ]
    }],
    outline: [[-2798.13, 3379.86], [-2801.04, 3374.24], [-2807.11, 3377.39], [-2804.21, 3383]],
    doors: [
      { on: [[-2804.21, 3383], [-2798.13, 3379.86]], s: 3.42, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The smaller house of 1995 at Staflerstrasse 5 (three storeys in the register, the same address) under a saddle roof
    // over a stepped plan (ridge 24.5; batch 2 of 11/1731/976, 81 m²) east of the larger one. Mapillary has no photograph
    // of it and the web search found none: built as its neighbour.
    id: 'w1530833918', name: 'the smaller house at Staflerstrasse 5',
    exclude: [{ x: -2797.9, z: 3635.5, r: 3 }],
    floor: 16.21, storey: 3.1, base: 15.16, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 19.31, colour: C.freshLarch },
    parts: [
      { ring: [[-2801.12, 3640.13], [-2790.25, 3637.28], [-2791.89, 3631.04], [-2802.68, 3633.86], [-2802.09, 3636.12], [-2805.58, 3637.04], [-2805.39, 3637.76]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2790.41, 24.46, 3633.69, -2791.14, 24.46, 3633.88, -2789.33, 22.4, 3637.82],
        [-2800.93, 22.4, 3640.86, -2789.33, 22.4, 3637.82, -2801.12, 22.76, 3640.13],
        [-2789.33, 22.4, 3637.82, -2791.14, 24.46, 3633.88, -2801.12, 22.76, 3640.13],
        [-2801.12, 22.76, 3640.13, -2791.14, 24.46, 3633.88, -2801.98, 24.39, 3636.87],
        [-2791.14, 24.46, 3633.88, -2805.43, 24.46, 3637.63, -2801.98, 24.39, 3636.87],
        [-2801.98, 24.39, 3636.87, -2805.43, 24.46, 3637.63, -2805.39, 24.39, 3637.76],
        [-2806.12, 24.39, 3637.96, -2805.39, 24.39, 3637.76, -2806.16, 24.46, 3637.82],
        [-2805.39, 24.39, 3637.76, -2805.43, 24.46, 3637.63, -2806.16, 24.46, 3637.82],
        [-2806.16, 24.46, 3637.82, -2805.43, 24.46, 3637.63, -2806.5, 23.89, 3636.51],
        [-2806.5, 23.89, 3636.51, -2805.43, 24.46, 3637.63, -2803, 23.89, 3635.59],
        [-2805.43, 24.46, 3637.63, -2791.14, 24.46, 3633.88, -2803, 23.89, 3635.59],
        [-2803, 23.89, 3635.59, -2791.14, 24.46, 3633.88, -2803.59, 22.92, 3633.33],
        [-2803.59, 22.92, 3633.33, -2791.14, 24.46, 3633.88, -2791.35, 22.92, 3630.12],
        [-2791.14, 24.46, 3633.88, -2790.41, 24.46, 3633.69, -2791.35, 22.92, 3630.12]
      ]
    }],
    outline: [[-2801.12, 3640.13], [-2790.25, 3637.28], [-2791.89, 3631.04], [-2802.68, 3633.86], [-2802.09, 3636.12], [-2805.58, 3637.04], [-2805.39, 3637.76]],
    balconies: [
      { on: [[-2801.12, 3640.13], [-2790.25, 3637.28]], s0: 0.5, s1: 10.5, floors: [19.31], depth: 1.3, rail: 'timber' },
      { on: [[-2805.39, 3637.76], [-2801.12, 3640.13]], s0: 2.25, s1: 4.25, floors: [19.31], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-2790.25, 3637.28], [-2791.89, 3631.04]], s: 3.23, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2796.15, 3634.26, 25.36]]
  },
  {
    // The barn of 1900 at Staflerstrasse 3 (its address 3.1, 155 m²) under a saddle roof (ridge 23.6; batch 1 of
    // 11/1731/976) and its lean-to on the south-east (batch 4, without an OpenStreetMap footprint of its own). Mapillary
    // has no photograph of it (no web search for an unnamed building): a rubble foot with small windows under dark boards
    // and hay doors are guessed.
    id: 'w128856396', name: 'the barn at Staflerstrasse 3.1',
    exclude: [{ x: -2765.5, z: 3644.7, r: 3 }, { x: -2773.6, z: 3649.6, r: 3 }],
    floor: 11.91, storey: 2.86, base: 10.86, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 14.77, colour: C.barn },
    winUpTo: 14.77,
    parts: [
      { ring: [[-2768.51, 3645.16], [-2766.36, 3641.9], [-2762.89, 3644.2], [-2765.04, 3647.45]], roof: 0 },
      { ring: [[-2765.04, 3647.45], [-2772.23, 3658.33], [-2782.12, 3651.79], [-2774.93, 3640.91]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2765.53, 19.15, 3648.19, -2764.9, 19.15, 3648.6, -2765.04, 18.89, 3647.45],
        [-2769.14, 18.89, 3644.74, -2768.51, 18.89, 3645.16, -2766.57, 17.49, 3640.86],
        [-2766.57, 17.49, 3640.86, -2768.51, 18.89, 3645.16, -2761.85, 17.49, 3643.98],
        [-2768.51, 18.89, 3645.16, -2765.04, 18.89, 3647.45, -2761.85, 17.49, 3643.98],
        [-2765.04, 18.89, 3647.45, -2764.9, 19.15, 3648.6, -2761.85, 17.49, 3643.98]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-2772.02, 20.55, 3659.37, -2777.89, 23.6, 3654.59, -2778.3, 23.6, 3655.22],
        [-2778.3, 23.6, 3655.22, -2777.89, 23.6, 3654.59, -2783.16, 21.39, 3652],
        [-2777.89, 23.6, 3654.59, -2770.7, 23.6, 3643.71, -2783.16, 21.39, 3652],
        [-2783.16, 21.39, 3652, -2770.7, 23.6, 3643.71, -2775.15, 21.39, 3639.87],
        [-2775.15, 21.39, 3639.87, -2770.7, 23.6, 3643.71, -2770.28, 23.6, 3643.09],
        [-2770.28, 23.6, 3643.09, -2770.7, 23.6, 3643.71, -2764, 20.55, 3647.24],
        [-2770.7, 23.6, 3643.71, -2777.89, 23.6, 3654.59, -2764, 20.55, 3647.24],
        [-2777.89, 23.6, 3654.59, -2772.02, 20.55, 3659.37, -2764, 20.55, 3647.24]
      ]
    }],
    outline: [[-2774.93, 3640.91], [-2782.12, 3651.79], [-2772.23, 3658.33], [-2762.89, 3644.2], [-2766.36, 3641.9], [-2768.51, 3645.16]],
    doors: [
      { on: [[-2765.04, 3647.45], [-2774.93, 3640.91]], s: 5.93, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2774.93, 3640.91], [-2782.12, 3651.79]], s: 6.52, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable of 1900 at Erbalpweg 12 (its address 12.2, 58 m²) high on the Erbalp, under a saddle roof (ridge 481.4;
    // batch 0 of 11/1731/992). Mapillary has no photograph of it (no web search for an unnamed building): a rubble foot
    // with small windows under silver-grey boards and a hay door are guessed.
    id: 'w117138594', name: 'the stable at Erbalpweg 12.2',
    exclude: [{ x: -2759.3, z: 1931.2, r: 3 }],
    floor: 474.64, storey: 2.65, base: 473.59, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 477.29, colour: C.greyLogs },
    winUpTo: 477.29,
    parts: [
      { ring: [[-2753.95, 1931.97], [-2759.71, 1925.83], [-2764.73, 1930.53], [-2758.97, 1936.67]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2762.62, 481.44, 1927.87, -2762.28, 481.44, 1928.23, -2759.69, 479.84, 1925.12],
        [-2762.28, 481.44, 1928.23, -2756.52, 481.44, 1934.37, -2759.69, 479.84, 1925.12],
        [-2759.69, 479.84, 1925.12, -2756.52, 481.44, 1934.37, -2753.25, 479.84, 1931.99],
        [-2753.25, 479.84, 1931.99, -2756.52, 481.44, 1934.37, -2756.18, 481.44, 1934.74],
        [-2756.18, 481.44, 1934.74, -2756.52, 481.44, 1934.37, -2759, 480.1, 1937.38],
        [-2759, 480.1, 1937.38, -2756.52, 481.44, 1934.37, -2765.43, 480.1, 1930.5],
        [-2756.52, 481.44, 1934.37, -2762.28, 481.44, 1928.23, -2765.43, 480.1, 1930.5],
        [-2762.28, 481.44, 1928.23, -2762.62, 481.44, 1927.87, -2765.43, 480.1, 1930.5]
      ]
    }],
    outline: [[-2753.95, 1931.97], [-2759.71, 1925.83], [-2764.73, 1930.53], [-2758.97, 1936.67]],
    doors: [
      { on: [[-2758.97, 1936.67], [-2753.95, 1931.97]], s: 3.44, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2753.95, 1931.97], [-2759.71, 1925.83]], s: 4.21, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A holiday chalet (Ferienhaus) of 1968 at Erbalpweg 16 (two storeys) under a saddle roof (ridge 377.3; batch 0 of
    // 11/1731/989, 102 m²). Mapillary has no photograph of it (no web search for an unnamed building): a cream ground
    // floor under larch boards, green shutters and a timber balcony to the valley are guessed after the chalets of the
    // Erbalp and the Frauentobel above Frauenkirch (about 1890–2030 m).
    id: 'w117138599', name: 'the holiday chalet at Erbalpweg 16',
    exclude: [{ x: -2756.6, z: 2258.1, r: 3 }],
    floor: 365.04, storey: 3.19, base: 363.99, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 371.42, colour: C.larch },
    parts: [
      { ring: [[-2756.24, 2265.34], [-2749.52, 2258.92], [-2757.09, 2251], [-2763.81, 2257.43]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2756.27, 374.61, 2266.76, -2760.68, 377.29, 2260.7, -2761.4, 377.29, 2261.39],
        [-2761.4, 377.29, 2261.39, -2760.68, 377.29, 2260.7, -2765.22, 375.53, 2257.4],
        [-2760.68, 377.29, 2260.7, -2753.96, 377.29, 2254.27, -2765.22, 375.53, 2257.4],
        [-2765.22, 375.53, 2257.4, -2753.96, 377.29, 2254.27, -2757.06, 375.53, 2249.59],
        [-2757.06, 375.53, 2249.59, -2753.96, 377.29, 2254.27, -2753.24, 377.29, 2253.58],
        [-2753.24, 377.29, 2253.58, -2753.96, 377.29, 2254.27, -2748.1, 374.61, 2258.95],
        [-2753.96, 377.29, 2254.27, -2760.68, 377.29, 2260.7, -2748.1, 374.61, 2258.95],
        [-2760.68, 377.29, 2260.7, -2756.27, 374.61, 2266.76, -2748.1, 374.61, 2258.95]
      ]
    }],
    outline: [[-2756.24, 2265.34], [-2749.52, 2258.92], [-2757.09, 2251], [-2763.81, 2257.43]],
    balconies: [
      { on: [[-2756.24, 2265.34], [-2749.52, 2258.92]], s0: 0.5, s1: 8.75, floors: [368.23, 371.42], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-2756.24, 2265.34], [-2749.52, 2258.92]], s: 4.65, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2757.92, 2259.31, 378.19]]
  },
  {
    // The farmhouse of 1679 at Staflerstrasse 3 and 3a (three storeys in the register) under one long saddle roof running
    // north-west to south-east over the house and its stable (ridge 21.5; batch 3 of 11/1731/976, 252 m²), with lower
    // roofs over the annexes on its north-east side. The batch holds OpenStreetMap's annex w1530833916 (in no other
    // module) and the east end OpenStreetMap draws as w128856528 (the stable under the same ridge, named in the
    // neighbouring quarter's list): one volume under one roof, built here whole; w128856528's footprint is left to that
    // quarter. Mapillary has no photograph of it and the web search found none: a Walser farmhouse is guessed: a white
    // ground floor under dark logs, green shutters, a carved balcony to the valley.
    id: 'w1530833917', name: 'the farmhouse at Staflerstrasse 3',
    exclude: [{ x: -2745.2, z: 3657.8, r: 3 }],
    floor: 10.34, storey: 3.3, base: 9.29, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1530833916'],
    timber: { from: 13.64, colour: C.logs },
    parts: [
      { ring: [[-2757.81, 3653.98], [-2752.24, 3646.59], [-2746.01, 3651.28], [-2744.32, 3649.04], [-2738.8, 3653.21], [-2740.48, 3655.44], [-2732.67, 3661.33], [-2738.87, 3669.04]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2748.75, 19.44, 3649.22, -2748.45, 19.44, 3648.82, -2749.3, 19.2, 3648.8],
        [-2748.45, 19.44, 3648.82, -2752.34, 17.77, 3645.89, -2749.3, 19.2, 3648.8],
        [-2752.34, 17.77, 3645.89, -2758.5, 17.77, 3654.07, -2749.3, 19.2, 3648.8],
        [-2749.3, 19.2, 3648.8, -2758.5, 17.77, 3654.07, -2754.92, 19.2, 3656.26],
        [-2758.5, 17.77, 3654.07, -2755.22, 19.2, 3656.65, -2754.92, 19.2, 3656.26],
        [-2754.91, 19.21, 3656.26, -2755.22, 19.2, 3656.65, -2754.38, 19.44, 3656.69],
        [-2755.22, 19.2, 3656.65, -2754.68, 19.44, 3657.09, -2754.38, 19.44, 3656.69],
        [-2735.28, 21.53, 3665.37, -2735.68, 21.53, 3665.07, -2738.79, 19.43, 3669.74],
        [-2755.22, 19.65, 3656.65, -2738.79, 19.43, 3669.74, -2754.92, 19.83, 3656.26],
        [-2738.79, 19.43, 3669.74, -2735.68, 21.53, 3665.07, -2754.92, 19.83, 3656.26],
        [-2754.92, 19.83, 3656.26, -2735.68, 21.53, 3665.07, -2752.19, 21.53, 3652.64],
        [-2749, 19.57, 3648.4, -2749.31, 19.76, 3648.8, -2746.11, 19.57, 3650.58],
        [-2749.31, 19.76, 3648.8, -2752.19, 21.53, 3652.64, -2746.11, 19.57, 3650.58],
        [-2739.78, 19.57, 3655.35, -2738.1, 18.53, 3653.11, -2740.18, 19.57, 3655.05],
        [-2740.18, 19.57, 3655.05, -2738.1, 18.53, 3653.11, -2745.71, 19.57, 3650.88],
        [-2738.1, 18.53, 3653.11, -2744.42, 18.53, 3648.35, -2745.71, 19.57, 3650.88],
        [-2744.42, 18.53, 3648.35, -2746.11, 19.57, 3650.58, -2745.71, 19.57, 3650.88],
        [-2746.11, 19.57, 3650.58, -2752.19, 21.53, 3652.64, -2745.71, 19.57, 3650.88],
        [-2745.71, 19.57, 3650.88, -2752.19, 21.53, 3652.64, -2740.18, 19.57, 3655.05],
        [-2752.19, 21.53, 3652.64, -2735.68, 21.53, 3665.07, -2740.18, 19.57, 3655.05],
        [-2740.18, 19.57, 3655.05, -2735.68, 21.53, 3665.07, -2739.78, 19.57, 3655.35],
        [-2739.78, 19.57, 3655.35, -2735.68, 21.53, 3665.07, -2731.96, 19.57, 3661.24],
        [-2735.68, 21.53, 3665.07, -2735.28, 21.53, 3665.37, -2731.96, 19.57, 3661.24]
      ]
    }],
    steps: [
      [-2749.31, 19.2, 3648.8, -2754.92, 19.2, 3656.26, -2752.19, 21.53, 3652.64],
      [-2752.19, 21.53, 3652.64, -2754.92, 19.2, 3656.26, -2754.92, 19.83, 3656.26],
      [-2749.31, 19.2, 3648.8, -2752.19, 21.53, 3652.64, -2749.31, 19.76, 3648.8]
    ],
    outline: [[-2757.81, 3653.98], [-2752.24, 3646.59], [-2746.01, 3651.28], [-2744.32, 3649.04], [-2738.8, 3653.21], [-2740.48, 3655.44], [-2732.67, 3661.33], [-2738.87, 3669.04]],
    balconies: [
      { on: [[-2732.67, 3661.33], [-2740.48, 3655.44]], s0: 0.5, s1: 9.25, floors: [13.64, 16.94], depth: 1.1, rail: 'carved' },
      { on: [[-2738.8, 3653.21], [-2744.32, 3649.04]], s0: 0.5, s1: 6.25, floors: [13.64], depth: 1.1, rail: 'carved' },
      { on: [[-2746.01, 3651.28], [-2752.24, 3646.59]], s0: 0.5, s1: 7.25, floors: [13.64], depth: 1.1, rail: 'carved' },
      { on: [[-2746.01, 3651.28], [-2752.24, 3646.59]], s0: 0.5, s1: 4, floors: [16.94], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-2746.01, 3651.28], [-2752.24, 3646.59]], s: 3.9, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2740.66, 3660.2, 22.43]]
  }
];
lowerHouses('staflerstrasse', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

/**
 * The buildings the survey has under today's ground (the terrain model runs over them): their batches taken out, their
 * OpenStreetMap footprints given no walls (js/landmarks.js), nothing drawn
 */
export const BURIED = [
  { id: 'w1530755024', name: 'the lean-to on the south-west of the barn at Mattaweg 1.4', exclude: [{ x: -2908.8, z: 3182.5, r: 3 }] }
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
 * OpenStreetMap does not have (js/staflerstrasse.js gives it colliders of its own)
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
  berghaus: [-3322, 333, 3012, -3346, 336, 2997], stafelalp: [-3260, 362, 2985, -3330, 338, 2950],
  mattaweg: [-2790, 135, 3230, -2870, 108, 3150], staflerstrasse3: [-2720, 40, 3600, -2770, 18, 3648],
  chummeralp: [-4045, 445, 3705, -4078, 438, 3682]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
