// The buildings of Frauenkirch's south-west and of Spina that the town's rounds left generic (js/laerchenweg.js), grouped
// by hamlet: the alp huts and stables of the Chummeralp high on the slope west of Frauenkirch; the farmhouses, barns, the
// sheep shed and the houses of the Lärchenweg on the slope above Frauenkirch; the Walser farmhouses, the barns and stables,
// the chalets, the houses of flats, garages and a workshop of the Chuchiweg and the Lengmattastrasse at Spina; the sewage
// works at the Höfjistrasse by the Landwasser (its halls, its offices, its round tanks). Each its surveyed volumes, its
// roofs and its look, in one module; the roofs the survey has at the ground without walls (the works' basins under their
// solar panels, a cellar by the barn at Lengmattastrasse 23.4) are taken out.
// Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
// Photographs: Mapillary has no street view of any of these buildings. Web searches (one per named place): for the sewage works
// at the Höfjistrasse an aerial photograph of the works (sure: the Gemeinde Davos's solar plant over the basins, the railway
// behind, the round tanks, the grey hall and the white building with red doors); for the Chummeralp photographs of Davos's alp
// huts (the style, not these huts). The rest is built in the style of its hamlet: Walser houses (a whitewashed stone ground
// floor under dark logs), chalets of white or cream render under a timber top storey, stables and barns of dark boards on rubble
// feet, alp huts of logs on stone feet; each one's note says what is guessed.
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
    // The alp hut of 1900 at Chummeralpstrasse 41 (one storey over a stone basement on the slope) under three saddle roofs
    // (batches 2, 1 and 0 of 11/1723/975), its lower annex on the south drawn apart by OpenStreetMap (w1530833909). No
    // photograph shows it (Mapillary has no views of the Chummeralp's track; the web search for the alp found photographs
    // of Davos's alps, huts of dark weathered logs on whitewashed stone feet under grey roofs, which give the style, not
    // this hut): the stone foot, the logs and the grey roofs are guessed.
    id: 'w326970933', name: 'the alp hut at Chummeralpstrasse 41',
    exclude: [{ x: -4085.1, z: 3779.8, r: 3 }, { x: -4088.1, z: 3775.2, r: 3 }, { x: -4088.2, z: 3784.9, r: 3 }],
    floor: 409.59, storey: 2.81, base: 408.54, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    also: ['w1530833909'],
    timber: { from: 415.21, colour: C.logs },
    parts: [
      { ring: [[-4089.48, 3779], [-4089.19, 3779.5], [-4089.32, 3779.58], [-4085.78, 3785.61], [-4079.86, 3782.13], [-4083.62, 3775.73], [-4083.96, 3775.93], [-4084.26, 3775.43]], roof: 0 },
      { ring: [[-4089.69, 3779.14], [-4092.12, 3775.01], [-4086.37, 3771.34], [-4084.05, 3775.29]], roof: 1 },
      { ring: [[-4085.05, 3785.33], [-4089.19, 3787.76], [-4091.37, 3784.05], [-4087.89, 3782.01]], roof: 2 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4091.49, 418.25, 3777.07, -4090.22, 418.25, 3779.23, -4091.06, 418.42, 3776.81],
        [-4091.06, 418.42, 3776.81, -4090.22, 418.25, 3779.23, -4089.69, 418.42, 3779.14],
        [-4089.48, 418.51, 3779, -4082.68, 419.74, 3783.79, -4086.64, 419.74, 3777.06],
        [-4086.64, 419.74, 3777.06, -4082.68, 419.74, 3783.79, -4084.26, 418.55, 3775.43],
        [-4084.75, 418.25, 3773.11, -4085.19, 418.45, 3773.36, -4083.7, 418.25, 3774.91],
        [-4085.19, 418.45, 3773.36, -4084.05, 418.45, 3775.29, -4083.7, 418.25, 3774.91],
        [-4083.7, 418.25, 3774.91, -4084.05, 418.45, 3775.29, -4083.35, 418.08, 3774.71],
        [-4083.35, 418.08, 3774.71, -4084.05, 418.45, 3775.29, -4078.84, 418.08, 3782.4],
        [-4084.05, 418.45, 3775.29, -4084.26, 418.55, 3775.43, -4078.84, 418.08, 3782.4],
        [-4084.26, 418.55, 3775.43, -4082.68, 419.74, 3783.79, -4078.84, 418.08, 3782.4],
        [-4078.84, 418.08, 3782.4, -4082.68, 419.74, 3783.79, -4082.3, 419.74, 3784.44],
        [-4082.3, 419.74, 3784.44, -4082.68, 419.74, 3783.79, -4086.04, 418.19, 3786.63],
        [-4082.68, 419.74, 3783.79, -4089.48, 418.51, 3779, -4086.04, 418.19, 3786.63],
        [-4089.48, 418.51, 3779, -4089.69, 418.42, 3779.14, -4086.04, 418.19, 3786.63],
        [-4089.69, 418.42, 3779.14, -4090.22, 418.25, 3779.23, -4086.04, 418.19, 3786.63],
        [-4090.22, 418.25, 3779.23, -4090.35, 418.19, 3779.31, -4086.04, 418.19, 3786.63]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-4089.26, 424.18, 3772.6, -4089.01, 424.18, 3773.03, -4086.2, 422.85, 3770.64],
        [-4086.2, 422.85, 3770.64, -4089.01, 424.18, 3773.03, -4083.38, 422.85, 3775.44],
        [-4089.01, 424.18, 3773.03, -4086.64, 424.18, 3777.06, -4083.38, 422.85, 3775.44],
        [-4083.38, 422.85, 3775.44, -4086.64, 424.18, 3777.06, -4086.38, 424.18, 3777.49],
        [-4086.38, 424.18, 3777.49, -4086.64, 424.18, 3777.06, -4089.85, 422.96, 3779.86],
        [-4089.85, 422.96, 3779.86, -4086.64, 424.18, 3777.06, -4092.79, 422.96, 3774.85],
        [-4086.64, 424.18, 3777.06, -4089.01, 424.18, 3773.03, -4092.79, 422.96, 3774.85],
        [-4089.01, 424.18, 3773.03, -4089.26, 424.18, 3772.6, -4092.79, 422.96, 3774.85]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-4088.14, 418.66, 3781.58, -4092.05, 417.71, 3783.88, -4087.89, 418.66, 3782.01],
        [-4087.89, 418.66, 3782.01, -4092.05, 417.71, 3783.88, -4085.78, 418.66, 3785.61],
        [-4084.69, 418.93, 3784.97, -4085.12, 418.82, 3785.22, -4084.37, 418.93, 3785.51],
        [-4085.12, 418.82, 3785.22, -4085.78, 418.66, 3785.61, -4084.37, 418.93, 3785.51],
        [-4084.37, 418.93, 3785.51, -4085.78, 418.66, 3785.61, -4089.37, 417.71, 3788.44],
        [-4085.78, 418.66, 3785.61, -4092.05, 417.71, 3783.88, -4089.37, 417.71, 3788.44]
      ]
    }],
    outline: [[-4089.48, 3779], [-4089.19, 3779.5], [-4089.32, 3779.58], [-4087.89, 3782.01], [-4091.37, 3784.05], [-4089.19, 3787.76], [-4085.05, 3785.33], [-4085.13, 3785.23], [-4079.86, 3782.13], [-4083.62, 3775.73], [-4083.96, 3775.93], [-4084.26, 3775.43], [-4084.05, 3775.29], [-4086.37, 3771.34], [-4092.12, 3775.01], [-4089.69, 3779.14]],
    doors: [
      { on: [[-4085.78, 3785.61], [-4079.86, 3782.13]], s: 3.43, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4085.9, 3780.1, 420.64]]
  },
  {
    // The alp's stable of 1928 at Chummeralpstrasse 39a (two storeys on the slope) under a dark saddle roof (batch 2 of
    // 11/1723/976). No photograph shows it (Mapillary has no views of the Chummeralp's track; the web search for the alp
    // found photographs of Davos's alps, huts of dark weathered logs on whitewashed stone feet under grey roofs, which
    // give the style, not this hut): dark boards over a rubble foot and a hay door are guessed.
    id: 'w307584615', name: 'the stable at Chummeralpstrasse 39a',
    exclude: [{ x: -4076.4, z: 3691, r: 3 }],
    floor: 431.78, storey: 2.81, base: 430.73, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 434.59, colour: C.barn },
    winUpTo: 434.59,
    parts: [
      { ring: [[-4072.65, 3690.7], [-4076.97, 3687.19], [-4080.32, 3691.6], [-4076.15, 3695]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-4073.28, 441.93, 3693.06, -4074.05, 441.93, 3692.43, -4076.01, 440.16, 3696.41],
        [-4076.01, 440.16, 3696.41, -4074.05, 441.93, 3692.43, -4081.7, 440.16, 3691.77],
        [-4074.05, 441.93, 3692.43, -4078.31, 441.93, 3688.96, -4081.7, 440.16, 3691.77],
        [-4081.7, 440.16, 3691.77, -4078.31, 441.93, 3688.96, -4079.09, 441.93, 3688.33],
        [-4079.09, 441.93, 3688.33, -4078.31, 441.93, 3688.96, -4077.14, 440.16, 3685.76],
        [-4077.14, 440.16, 3685.76, -4078.31, 441.93, 3688.96, -4071.24, 440.16, 3690.56],
        [-4078.31, 441.93, 3688.96, -4074.05, 441.93, 3692.43, -4071.24, 440.16, 3690.56],
        [-4074.05, 441.93, 3692.43, -4073.28, 441.93, 3693.06, -4071.24, 440.16, 3690.56]
      ]
    }],
    outline: [[-4072.65, 3690.7], [-4076.97, 3687.19], [-4080.32, 3691.6], [-4076.15, 3695]],
    doors: [
      { on: [[-4072.65, 3690.7], [-4076.97, 3687.19]], s: 2.78, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The alp hut of 1900 at Chummeralpstrasse 35 (one storey over a stone basement) under a grey saddle roof (batch 3 of
    // 11/1724/976); the survey's low roof lying on the slope below its east wall without walls (batches 0 and 2, a ramp or
    // a cellar dug into the slope) is taken out with it. No photograph shows it (Mapillary has no views of the
    // Chummeralp's track; the web search for the alp found photographs of Davos's alps, huts of dark weathered logs on
    // whitewashed stone feet under grey roofs, which give the style, not this hut): the stone foot, the logs and the grey
    // roof are guessed.
    id: 'w307584623', name: 'the alp hut at Chummeralpstrasse 35',
    exclude: [{ x: -4036.7, z: 3708.2, r: 3 }, { x: -4030, z: 3714.8, r: 3 }],
    floor: 420.3, storey: 3.3, base: 419.25, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 423.6, colour: C.logs },
    parts: [
      { ring: [[-4045.21, 3705.67], [-4040.38, 3700.1], [-4028.2, 3710.69], [-4033.23, 3716.48], [-4040.02, 3710.58], [-4039.55, 3710.05]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4046.3, 430.04, 3705.77, -4042.64, 431.55, 3702.7, -4043.2, 431.55, 3702.21],
        [-4043.2, 431.55, 3702.21, -4042.64, 431.55, 3702.7, -4040.45, 429.95, 3699.04],
        [-4034.22, 429.95, 3704.46, -4040.45, 429.95, 3699.04, -4034.71, 430.24, 3705.03],
        [-4040.45, 429.95, 3699.04, -4042.64, 431.55, 3702.7, -4034.71, 430.24, 3705.03],
        [-4034.71, 430.24, 3705.03, -4042.64, 431.55, 3702.7, -4036.97, 431.55, 3707.63],
        [-4036.97, 431.55, 3707.63, -4042.64, 431.55, 3702.7, -4039.76, 430.19, 3710.84],
        [-4042.64, 431.55, 3702.7, -4046.3, 430.04, 3705.77, -4039.76, 430.19, 3710.84],
        [-4027.14, 427.45, 3710.61, -4030.7, 429.4, 3713.57, -4030.14, 429.4, 3714.06],
        [-4030.14, 429.4, 3714.06, -4030.7, 429.4, 3713.57, -4033.16, 427.45, 3717.54],
        [-4039.55, 428.07, 3710.05, -4040.15, 428.05, 3709.59, -4040.02, 427.77, 3710.58],
        [-4040.15, 428.05, 3709.59, -4041.07, 427.45, 3710.66, -4040.02, 427.77, 3710.58],
        [-4040.02, 427.77, 3710.58, -4041.07, 427.45, 3710.66, -4039.76, 427.76, 3710.84],
        [-4041.07, 427.45, 3710.66, -4033.16, 427.45, 3717.54, -4039.76, 427.76, 3710.84],
        [-4039.76, 427.76, 3710.84, -4033.16, 427.45, 3717.54, -4039.75, 427.77, 3710.82],
        [-4033.16, 427.45, 3717.54, -4030.7, 429.4, 3713.57, -4039.75, 427.77, 3710.82],
        [-4039.75, 427.77, 3710.82, -4030.7, 429.4, 3713.57, -4037.21, 429.4, 3707.91],
        [-4037.21, 429.4, 3707.91, -4030.7, 429.4, 3713.57, -4034.71, 427.77, 3705.03],
        [-4030.7, 429.4, 3713.57, -4027.14, 427.45, 3710.61, -4034.71, 427.77, 3705.03],
        [-4027.14, 427.45, 3710.61, -4035.05, 427.45, 3703.73, -4034.71, 427.77, 3705.03],
        [-4034.71, 427.77, 3705.03, -4035.05, 427.45, 3703.73, -4035.55, 427.77, 3704.3]
      ]
    }],
    steps: [
      [-4034.71, 427.77, 3705.03, -4034.71, 430.24, 3705.03, -4037.21, 429.4, 3707.91],
      [-4034.71, 430.24, 3705.03, -4036.97, 431.55, 3707.63, -4037.21, 429.4, 3707.91],
      [-4036.97, 431.55, 3707.63, -4039.76, 430.19, 3710.84, -4037.21, 429.4, 3707.91],
      [-4037.21, 429.4, 3707.91, -4039.76, 430.19, 3710.84, -4039.75, 427.77, 3710.82]
    ],
    outline: [[-4045.21, 3705.67], [-4040.38, 3700.1], [-4028.2, 3710.69], [-4033.23, 3716.48], [-4040.02, 3710.58], [-4039.55, 3710.05]],
    doors: [
      { on: [[-4028.2, 3710.69], [-4040.38, 3700.1]], s: 8.07, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4041.61, 3704.79, 432.45]]
  },
  {
    // The alp hut of 1861 at Chummeralpstrasse 27 (one storey over a stone basement) under a grey saddle roof and its low
    // annex (batches 0 and 3 of 11/1724/975). No photograph shows it (Mapillary has no views of the Chummeralp's track;
    // the web search for the alp found photographs of Davos's alps, huts of dark weathered logs on whitewashed stone feet
    // under grey roofs, which give the style, not this hut): the stone foot, the logs and the grey roofs are guessed.
    id: 'w128856427', name: 'the alp hut at Chummeralpstrasse 27',
    exclude: [{ x: -3962.7, z: 3761.4, r: 3 }, { x: -3959.8, z: 3754.5, r: 3 }],
    floor: 376.43, storey: 2.98, base: 375.38, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 382.39, colour: C.logs },
    parts: [
      { ring: [[-3961.19, 3762.39], [-3964.42, 3763.86], [-3966, 3760.38], [-3962.77, 3758.91]], roof: 0 },
      { ring: [[-3966.64, 3750.42], [-3958.43, 3746.68], [-3952.98, 3758.66], [-3961.19, 3762.4]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3959.31, 385.44, 3761.55, -3959.74, 385.31, 3761.74, -3959.2, 385.45, 3761.76],
        [-3959.74, 385.31, 3761.74, -3961.19, 384.86, 3762.4, -3959.2, 385.45, 3761.76],
        [-3959.2, 385.45, 3761.76, -3961.19, 384.86, 3762.4, -3964.54, 383.79, 3764.19],
        [-3961.19, 384.86, 3762.4, -3961.19, 384.86, 3762.39, -3964.54, 383.79, 3764.19],
        [-3964.54, 383.79, 3764.19, -3961.19, 384.86, 3762.39, -3966.34, 383.79, 3760.26],
        [-3961.19, 384.86, 3762.39, -3962.77, 384.86, 3758.91, -3966.34, 383.79, 3760.26],
        [-3962.77, 384.86, 3758.91, -3962.81, 384.86, 3758.84, -3966.34, 383.79, 3760.26],
        [-3962.81, 384.86, 3758.84, -3962.88, 384.86, 3758.69, -3966.34, 383.79, 3760.26]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3962.63, 387.42, 3748.59, -3957.18, 387.42, 3760.58, -3952.31, 385.54, 3758.91],
        [-3952.31, 385.54, 3758.91, -3957.18, 387.42, 3760.58, -3956.97, 387.42, 3761.03],
        [-3956.97, 387.42, 3761.03, -3957.18, 387.42, 3760.58, -3961.43, 385.54, 3763.06],
        [-3957.18, 387.42, 3760.58, -3962.63, 387.42, 3748.59, -3961.43, 385.54, 3763.06],
        [-3961.43, 385.54, 3763.06, -3962.63, 387.42, 3748.59, -3967.3, 385.54, 3750.17],
        [-3967.3, 385.54, 3750.17, -3962.63, 387.42, 3748.59, -3962.84, 387.42, 3748.14],
        [-3962.84, 387.42, 3748.14, -3962.63, 387.42, 3748.59, -3958.18, 385.54, 3746.02],
        [-3962.63, 387.42, 3748.59, -3952.31, 385.54, 3758.91, -3958.18, 385.54, 3746.02]
      ]
    }],
    outline: [[-3952.98, 3758.66], [-3958.43, 3746.68], [-3966.64, 3750.42], [-3962.78, 3758.91], [-3966, 3760.38], [-3964.42, 3763.86]],
    doors: [
      { on: [[-3958.43, 3746.68], [-3966.64, 3750.42]], s: 4.51, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3958.31, 3761.95, 386.35]]
  },
  {
    // The alp hut of 1900 at Chummeralpstrasse 25 (Alphütte in the register; one storey over a stone basement) under a
    // grey saddle roof (batch 2 of 11/1724/975). No photograph shows it (Mapillary has no views of the Chummeralp's track;
    // the web search for the alp found photographs of Davos's alps, huts of dark weathered logs on whitewashed stone feet
    // under grey roofs, which give the style, not this hut): the stone foot, the logs, small green shutters and the grey
    // roof are guessed.
    id: 'w128856394', name: 'the alp hut at Chummeralpstrasse 25',
    exclude: [{ x: -3929.7, z: 3749, r: 3 }],
    floor: 377.85, storey: 3.3, base: 376.8, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 381.15, colour: C.logs },
    parts: [
      { ring: [[-3928.41, 3741.82], [-3935.77, 3744.3], [-3932.29, 3756.38], [-3924.84, 3754.24], [-3926.41, 3748.77], [-3923.87, 3748.04], [-3924.77, 3744.91], [-3927.31, 3745.64]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3928.52, 387.69, 3755.3, -3925.69, 385.73, 3748.56, -3932.05, 387.69, 3743.04],
        [-3925.69, 385.73, 3748.56, -3926.59, 385.73, 3745.43, -3932.05, 387.69, 3743.04],
        [-3932.25, 387.69, 3742.32, -3932.05, 387.69, 3743.04, -3927.91, 385.73, 3740.86],
        [-3927.91, 385.73, 3740.86, -3932.05, 387.69, 3743.04, -3926.8, 385.73, 3744.71],
        [-3932.05, 387.69, 3743.04, -3926.59, 385.73, 3745.43, -3926.8, 385.73, 3744.71],
        [-3926.8, 385.73, 3744.71, -3926.59, 385.73, 3745.43, -3924.25, 384.7, 3743.98],
        [-3926.59, 385.73, 3745.43, -3925.69, 385.73, 3748.56, -3924.25, 384.7, 3743.98],
        [-3924.25, 384.7, 3743.98, -3925.69, 385.73, 3748.56, -3922.94, 384.7, 3748.55],
        [-3922.94, 384.7, 3748.55, -3925.69, 385.73, 3748.56, -3925.48, 385.73, 3749.28],
        [-3925.69, 385.73, 3748.56, -3928.52, 387.69, 3755.3, -3925.48, 385.73, 3749.28],
        [-3925.48, 385.73, 3749.28, -3928.52, 387.69, 3755.3, -3923.91, 385.73, 3754.75],
        [-3923.91, 385.73, 3754.75, -3928.52, 387.69, 3755.3, -3928.31, 387.69, 3756.02],
        [-3928.31, 387.69, 3756.02, -3928.52, 387.69, 3755.3, -3932.8, 385.69, 3757.31],
        [-3932.8, 385.69, 3757.31, -3928.52, 387.69, 3755.3, -3936.69, 385.69, 3743.82],
        [-3928.52, 387.69, 3755.3, -3932.05, 387.69, 3743.04, -3936.69, 385.69, 3743.82],
        [-3932.05, 387.69, 3743.04, -3932.25, 387.69, 3742.32, -3936.69, 385.69, 3743.82]
      ]
    }],
    outline: [[-3928.41, 3741.82], [-3935.77, 3744.3], [-3932.29, 3756.38], [-3924.84, 3754.24], [-3926.41, 3748.77], [-3923.87, 3748.04], [-3924.77, 3744.91], [-3927.31, 3745.64]],
    doors: [
      { on: [[-3928.41, 3741.82], [-3935.77, 3744.3]], s: 3.88, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3931.74, 3747.36, 388.59]]
  },
  {
    // The alp hut of 1900 at Chummeralpstrasse 23 (one storey over a stone basement) under a grey saddle roof and a small
    // annex (batches 1 and 4 of 11/1724/975). No photograph shows it (Mapillary has no views of the Chummeralp's track;
    // the web search for the alp found photographs of Davos's alps, huts of dark weathered logs on whitewashed stone feet
    // under grey roofs, which give the style, not this hut): the stone foot, the logs and the grey roofs are guessed.
    id: 'w128856485', name: 'the alp hut at Chummeralpstrasse 23',
    exclude: [{ x: -3907.7, z: 3777.3, r: 3 }, { x: -3916.2, z: 3778.8, r: 3 }],
    floor: 366.28, storey: 2.71, base: 365.23, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 371.7, colour: C.logs },
    parts: [
      { ring: [[-3909.76, 3777.03], [-3907.63, 3775.33], [-3906.17, 3777.15], [-3908.29, 3778.86]], roof: 0 },
      { ring: [[-3908.05, 3779.15], [-3917.85, 3786.86], [-3924.48, 3778.62], [-3914.67, 3770.92]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3909.15, 373.89, 3780.01, -3909.06, 373.89, 3780.12, -3908.05, 373.49, 3779.15],
        [-3910.07, 373.49, 3776.64, -3909.76, 373.49, 3777.03, -3907.56, 372.56, 3774.62],
        [-3909.76, 373.49, 3777.03, -3908.29, 373.49, 3778.86, -3907.56, 372.56, 3774.62],
        [-3907.56, 372.56, 3774.62, -3908.29, 373.49, 3778.86, -3905.46, 372.56, 3777.23],
        [-3908.29, 373.49, 3778.86, -3908.05, 373.49, 3779.15, -3905.46, 372.56, 3777.23],
        [-3908.05, 373.49, 3779.15, -3909.06, 373.89, 3780.12, -3905.46, 372.56, 3777.23]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3919.91, 377.75, 3774.41, -3919.6, 377.75, 3774.79, -3914.59, 374.55, 3770.22],
        [-3919.6, 377.75, 3774.79, -3912.98, 377.75, 3783.03, -3914.59, 374.55, 3770.22],
        [-3914.59, 374.55, 3770.22, -3912.98, 377.75, 3783.03, -3907.35, 374.55, 3779.23],
        [-3907.35, 374.55, 3779.23, -3912.98, 377.75, 3783.03, -3912.67, 377.75, 3783.41],
        [-3912.67, 377.75, 3783.41, -3912.98, 377.75, 3783.03, -3917.93, 374.59, 3787.55],
        [-3912.98, 377.75, 3783.03, -3919.6, 377.75, 3774.79, -3917.93, 374.59, 3787.55],
        [-3917.93, 374.59, 3787.55, -3919.6, 377.75, 3774.79, -3925.18, 374.59, 3778.54],
        [-3919.6, 377.75, 3774.79, -3919.91, 377.75, 3774.41, -3925.18, 374.59, 3778.54]
      ]
    }],
    outline: [[-3914.67, 3770.92], [-3924.48, 3778.62], [-3917.85, 3786.86], [-3908.05, 3779.15], [-3908.29, 3778.86], [-3906.17, 3777.15], [-3907.63, 3775.33], [-3909.76, 3777.03]],
    doors: [
      { on: [[-3917.85, 3786.86], [-3908.05, 3779.15]], s: 6.23, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3918.08, 3778.12, 378.65]]
  },
  {
    // The small alp hut of 1900 at Chummeralpstrasse 19 (one storey) under a dark saddle roof (batch 1 of 11/1724/974). No
    // photograph shows it (Mapillary has no views of the Chummeralp's track; the web search for the alp found photographs
    // of Davos's alps, huts of dark weathered logs on whitewashed stone feet under grey roofs, which give the style, not
    // this hut): the stone foot, the logs and the roof are guessed.
    id: 'w128856391', name: 'the alp hut at Chummeralpstrasse 19',
    exclude: [{ x: -3914, z: 3858.8, r: 3 }],
    floor: 336.77, storey: 2.74, base: 335.72, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 342.25, colour: C.logs },
    parts: [
      { ring: [[-3909.89, 3861.59], [-3912.83, 3854.02], [-3918.16, 3856.08], [-3915.22, 3863.66]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3915.78, 346.59, 3854.09, -3915.42, 346.59, 3855.02, -3912.25, 344.93, 3852.72],
        [-3912.25, 344.93, 3852.72, -3915.42, 346.59, 3855.02, -3908.6, 344.93, 3862.16],
        [-3915.42, 346.59, 3855.02, -3912.48, 346.59, 3862.6, -3908.6, 344.93, 3862.16],
        [-3908.6, 344.93, 3862.16, -3912.48, 346.59, 3862.6, -3912.12, 346.59, 3863.53],
        [-3912.12, 346.59, 3863.53, -3912.48, 346.59, 3862.6, -3915.8, 344.93, 3864.95],
        [-3912.48, 346.59, 3862.6, -3915.42, 346.59, 3855.02, -3915.8, 344.93, 3864.95],
        [-3915.8, 344.93, 3864.95, -3915.42, 346.59, 3855.02, -3919.45, 344.93, 3855.51],
        [-3915.42, 346.59, 3855.02, -3915.78, 346.59, 3854.09, -3919.45, 344.93, 3855.51]
      ]
    }],
    outline: [[-3909.89, 3861.59], [-3912.83, 3854.02], [-3918.16, 3856.08], [-3915.22, 3863.66]],
    doors: [
      { on: [[-3912.83, 3854.02], [-3918.16, 3856.08]], s: 2.86, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3915.34, 3857.72, 347.49]]
  },
  {
    // The stable of 1941 at Chummeralpstrasse 22.1 below the alp under a dark saddle roof (batch 0 of 11/1726/973) with a
    // flat-roofed lean-to on its north (batch 1). No photograph shows it (Mapillary has no views of the Chummeralp's
    // track; the web search for the alp found photographs of Davos's alps, huts of dark weathered logs on whitewashed
    // stone feet under grey roofs, which give the style, not this hut): dark boards over a rubble foot and a hay door are
    // guessed.
    id: 'w128856457', name: 'the stable at Chummeralpstrasse 22.1',
    exclude: [{ x: -3663.4, z: 4030.8, r: 3 }, { x: -3662.5, z: 4026, r: 3 }],
    floor: 187.41, storey: 3.29, base: 186.36, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 190.7, colour: C.barn },
    winUpTo: 190.7,
    parts: [
      { ring: [[-3665.84, 4028.18], [-3667.51, 4029.12], [-3664.96, 4033.67], [-3659.35, 4030.52], [-3659.6, 4030.09], [-3663.53, 4032.29]], top: 194.52 },
      { ring: [[-3668.37, 4023.67], [-3661.45, 4019.79], [-3656.61, 4028.41], [-3663.53, 4032.29]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3662.84, 198.08, 4020.57, -3664.91, 199.19, 4021.73, -3658, 198.08, 4029.19],
        [-3658, 198.08, 4029.19, -3664.91, 199.19, 4021.73, -3660.07, 199.19, 4030.35],
        [-3660.07, 199.19, 4030.35, -3664.91, 199.19, 4021.73, -3662.14, 198.08, 4031.51],
        [-3662.14, 198.08, 4031.51, -3664.91, 199.19, 4021.73, -3666.98, 198.08, 4022.89],
        [-3667.23, 198.08, 4022.46, -3666.98, 198.08, 4022.89, -3665.16, 199.19, 4021.3],
        [-3666.98, 198.08, 4022.89, -3664.91, 199.19, 4021.73, -3665.16, 199.19, 4021.3],
        [-3665.16, 199.19, 4021.3, -3664.91, 199.19, 4021.73, -3663.09, 198.08, 4020.13],
        [-3664.91, 199.19, 4021.73, -3662.84, 198.08, 4020.57, -3663.09, 198.08, 4020.13],
        [-3663.09, 198.08, 4020.13, -3662.84, 198.08, 4020.57, -3661.26, 197.49, 4019.11],
        [-3662.84, 198.08, 4020.57, -3658, 198.08, 4029.19, -3661.26, 197.49, 4019.11],
        [-3661.26, 197.49, 4019.11, -3658, 198.08, 4029.19, -3655.93, 197.49, 4028.6],
        [-3655.93, 197.49, 4028.6, -3658, 198.08, 4029.19, -3657.76, 198.08, 4029.63],
        [-3658, 198.08, 4029.19, -3660.07, 199.19, 4030.35, -3657.76, 198.08, 4029.63],
        [-3657.76, 198.08, 4029.63, -3660.07, 199.19, 4030.35, -3659.83, 199.19, 4030.79],
        [-3659.83, 199.19, 4030.79, -3660.07, 199.19, 4030.35, -3661.9, 198.08, 4031.95],
        [-3660.07, 199.19, 4030.35, -3662.14, 198.08, 4031.51, -3661.9, 198.08, 4031.95],
        [-3661.9, 198.08, 4031.95, -3662.14, 198.08, 4031.51, -3663.72, 197.49, 4032.97],
        [-3663.72, 197.49, 4032.97, -3662.14, 198.08, 4031.51, -3669.05, 197.49, 4023.48],
        [-3662.14, 198.08, 4031.51, -3666.98, 198.08, 4022.89, -3669.05, 197.49, 4023.48],
        [-3666.98, 198.08, 4022.89, -3667.23, 198.08, 4022.46, -3669.05, 197.49, 4023.48]
      ]
    }],
    outline: [[-3659.6, 4030.09], [-3656.61, 4028.41], [-3661.45, 4019.79], [-3668.37, 4023.67], [-3665.84, 4028.18], [-3667.51, 4029.12], [-3664.96, 4033.67], [-3659.35, 4030.52]],
    doors: [
      { on: [[-3661.45, 4019.79], [-3668.37, 4023.67]], s: 3.97, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3656.61, 4028.41], [-3661.45, 4019.79]], s: 4.94, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The farmhouse at Lärchenweg 10 (two storeys) under a dark saddle roof (batches 2 and 1 of 11/1727/972). No
    // photograph shows it (Mapillary has no views of the Lärchenweg; no web search for an unnamed building): a Walser
    // house is guessed: a whitewashed stone ground floor under dark logs, green shutters, a carved balcony to the sun.
    id: 'w128856497', name: 'the house at Lärchenweg 10',
    exclude: [{ x: -3455.4, z: 4130.7, r: 3 }, { x: -3451.4, z: 4135.7, r: 3 }],
    floor: 66.58, storey: 3.03, base: 65.53, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 72.64, colour: C.logs },
    parts: [
      { ring: [[-3453.76, 4137.17], [-3461.87, 4131.93], [-3457, 4124.4], [-3448.89, 4129.65]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3451.52, 77.04, 4135.47, -3451.66, 77.43, 4133.93, -3452.32, 77.04, 4134.96],
        [-3453.76, 76.2, 4137.18, -3452.32, 77.04, 4134.96, -3459.77, 77.43, 4128.69],
        [-3452.32, 77.04, 4134.96, -3451.66, 77.43, 4133.93, -3459.77, 77.43, 4128.69],
        [-3459.77, 77.43, 4128.69, -3451.66, 77.43, 4133.93, -3447.51, 75.77, 4129.35],
        [-3447.51, 75.77, 4129.35, -3451.66, 77.43, 4133.93, -3450.82, 77.43, 4134.47],
        [-3451.66, 77.43, 4133.93, -3451.52, 77.04, 4135.47, -3450.82, 77.43, 4134.47],
        [-3450.82, 77.43, 4134.47, -3451.52, 77.04, 4135.47, -3451.48, 77.04, 4135.5],
        [-3451.52, 77.04, 4135.47, -3452.96, 76.19, 4137.69, -3451.48, 77.04, 4135.5],
        [-3451.48, 77.04, 4135.5, -3452.96, 76.19, 4137.69, -3453.46, 75.88, 4138.56],
        [-3452.96, 76.19, 4137.69, -3453.76, 76.2, 4137.18, -3453.46, 75.88, 4138.56],
        [-3453.46, 75.88, 4138.56, -3453.76, 76.2, 4137.18, -3463.25, 75.88, 4132.23],
        [-3453.76, 76.2, 4137.18, -3459.77, 77.43, 4128.69, -3463.25, 75.88, 4132.23],
        [-3463.25, 75.88, 4132.23, -3459.77, 77.43, 4128.69, -3460.61, 77.43, 4128.14],
        [-3460.61, 77.43, 4128.14, -3459.77, 77.43, 4128.69, -3457.3, 75.77, 4123.02],
        [-3459.77, 77.43, 4128.69, -3447.51, 75.77, 4129.35, -3457.3, 75.77, 4123.02]
      ]
    }],
    outline: [[-3453.76, 4137.17], [-3461.87, 4131.93], [-3457, 4124.4], [-3448.89, 4129.65]],
    balconies: [
      { on: [[-3453.76, 4137.17], [-3448.89, 4129.65]], s0: 0.5, s1: 8.25, floors: [69.61, 72.64], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3453.76, 4137.17], [-3448.89, 4129.65]], s: 4.48, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3453.76, 4131.5, 78.33]]
  },
  {
    // The barn of 1830 at Lärchenweg 10.1 beside the farmhouse (batch 0 of 11/1727/972). No photograph shows it (Mapillary
    // has no views of the Lärchenweg; no web search for an unnamed building): dark boards over a rubble foot and a hay
    // door are guessed.
    id: 'w128856503', name: 'the barn at Lärchenweg 10.1',
    exclude: [{ x: -3443.7, z: 4125.7, r: 3 }],
    floor: 65.54, storey: 2.9, base: 64.49, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 68.44, colour: C.barn },
    winUpTo: 68.44,
    parts: [
      { ring: [[-3441.95, 4132.25], [-3436.98, 4125.21], [-3445.48, 4119.21], [-3450.45, 4126.26]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3439.59, 76.5, 4128.91, -3448.09, 76.5, 4122.92, -3441.77, 74.38, 4133.3],
        [-3441.77, 74.38, 4133.3, -3448.09, 76.5, 4122.92, -3451.49, 74.38, 4126.44],
        [-3451.49, 74.38, 4126.44, -3448.09, 76.5, 4122.92, -3448.71, 76.5, 4122.49],
        [-3448.71, 76.5, 4122.49, -3448.09, 76.5, 4122.92, -3445.66, 74.29, 4118.17],
        [-3448.09, 76.5, 4122.92, -3439.59, 76.5, 4128.91, -3445.66, 74.29, 4118.17],
        [-3445.66, 74.29, 4118.17, -3439.59, 76.5, 4128.91, -3435.94, 74.29, 4125.03],
        [-3435.94, 74.29, 4125.03, -3439.59, 76.5, 4128.91, -3438.98, 76.5, 4129.35],
        [-3439.59, 76.5, 4128.91, -3441.77, 74.38, 4133.3, -3438.98, 76.5, 4129.35]
      ]
    }],
    outline: [[-3441.95, 4132.25], [-3436.98, 4125.21], [-3445.48, 4119.21], [-3450.45, 4126.26]],
    doors: [
      { on: [[-3441.95, 4132.25], [-3436.98, 4125.21]], s: 4.31, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3436.98, 4125.21], [-3445.48, 4119.21]], s: 5.2, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The sheep shed of 2008 at Lärchenweg 3.1 (Schafstall; one storey) under a long saddle roof (batch 3 of 11/1727/972).
    // No photograph shows it (Mapillary has no views of the Lärchenweg; no web search for an unnamed building): boards of
    // fresh larch over a concrete foot, a grey roof and a big door are guessed.
    id: 'w128856494', name: 'the sheep shed at Lärchenweg 3.1',
    exclude: [{ x: -3402.9, z: 4059.7, r: 3 }],
    floor: 68.26, storey: 3.3, base: 67.21, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 71.56, colour: C.freshLarch },
    winUpTo: 71.56,
    parts: [
      { ring: [[-3403.59, 4070.75], [-3392.86, 4055.27], [-3402.25, 4048.76], [-3412.98, 4064.23]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3396.99, 81.08, 4051.19, -3397.55, 81.08, 4052.01, -3391.47, 78.21, 4055.02],
        [-3397.55, 81.08, 4052.01, -3408.29, 81.08, 4067.49, -3391.47, 78.21, 4055.02],
        [-3391.47, 78.21, 4055.02, -3408.29, 81.08, 4067.49, -3403.34, 78.21, 4072.14],
        [-3403.34, 78.21, 4072.14, -3408.29, 81.08, 4067.49, -3408.86, 81.08, 4068.31],
        [-3408.86, 81.08, 4068.31, -3408.29, 81.08, 4067.49, -3414.37, 78.21, 4064.49],
        [-3414.37, 78.21, 4064.49, -3408.29, 81.08, 4067.49, -3402.5, 78.21, 4047.37],
        [-3408.29, 81.08, 4067.49, -3397.55, 81.08, 4052.01, -3402.5, 78.21, 4047.37],
        [-3397.55, 81.08, 4052.01, -3396.99, 81.08, 4051.19, -3402.5, 78.21, 4047.37]
      ]
    }],
    outline: [[-3403.59, 4070.75], [-3392.86, 4055.27], [-3402.25, 4048.76], [-3412.98, 4064.23]],
    doors: [
      { on: [[-3402.25, 4048.76], [-3412.98, 4064.23]], s: 9.41, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3403.59, 4070.75], [-3392.86, 4055.27]], s: 9.42, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The house at Lärchenweg 3 (two storeys) under a dark saddle roof (batches 3 and 2 of 11/1728/973). No photograph
    // shows it (Mapillary has no views of the Lärchenweg; no web search for an unnamed building): a Walser house is
    // guessed: whitewashed stone under dark logs, brown shutters, a carved balcony.
    id: 'w128856441', name: 'the house at Lärchenweg 3',
    exclude: [{ x: -3344.2, z: 3986.3, r: 3 }, { x: -3350.3, z: 3984.9, r: 3 }],
    floor: 66.51, storey: 3.2, base: 65.46, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 72.91, colour: C.logs },
    parts: [
      { ring: [[-3338.83, 3988.87], [-3345.36, 3980.52], [-3349.67, 3983.89], [-3343.14, 3992.24]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3347.54, 77.43, 3982.22, -3341, 77.43, 3990.57, -3337.43, 76.11, 3989.04],
        [-3337.43, 76.11, 3989.04, -3341, 77.43, 3990.57, -3340.39, 77.43, 3991.36],
        [-3340.39, 77.43, 3991.36, -3341, 77.43, 3990.57, -3343.31, 76.1, 3993.64],
        [-3341, 77.43, 3990.57, -3347.54, 77.43, 3982.22, -3343.31, 76.1, 3993.64],
        [-3343.31, 76.1, 3993.64, -3347.54, 77.43, 3982.22, -3351.08, 76.1, 3983.71],
        [-3351.08, 76.1, 3983.71, -3347.54, 77.43, 3982.22, -3348.15, 77.43, 3981.43],
        [-3348.15, 77.43, 3981.43, -3347.54, 77.43, 3982.22, -3345.19, 76.11, 3979.11],
        [-3347.54, 77.43, 3982.22, -3337.43, 76.11, 3989.04, -3345.19, 76.11, 3979.11]
      ]
    }],
    outline: [[-3338.83, 3988.87], [-3345.36, 3980.52], [-3349.67, 3983.89], [-3343.14, 3992.24]],
    balconies: [
      { on: [[-3343.14, 3992.24], [-3338.83, 3988.87]], s0: 0.5, s1: 4.75, floors: [69.71, 72.91], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3345.36, 3980.52], [-3349.67, 3983.89]], s: 2.74, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3342.4, 3987.33, 78.33]]
  },
  {
    // The stable of 1900 at Lärchenweg 8.6 under a dark saddle roof (batch 4 of 11/1728/973), with the lean-to on its
    // south-west that OpenStreetMap draws apart (w128856395, the same address) under the same roof. No photograph shows it
    // (Mapillary has no views of the Lärchenweg; no web search for an unnamed building): dark boards over a rubble foot
    // and a hay door are guessed.
    id: 'w128856495', name: 'the stable at Lärchenweg 8.6',
    exclude: [{ x: -3325, z: 3946.2, r: 3 }],
    floor: 70.38, storey: 2.95, base: 69.33, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w128856395'],
    timber: { from: 73.33, colour: C.barn },
    winUpTo: 73.33,
    parts: [
      { ring: [[-3333.86, 3950.39], [-3329.94, 3945.7], [-3329.65, 3945.95], [-3322.53, 3938.24], [-3316.19, 3944.04], [-3322.87, 3950.99], [-3324.91, 3949.02], [-3329.29, 3954.24]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3322.85, 80.23, 3952.05, -3319.31, 82.33, 3941.18, -3325.39, 81.71, 3949.6],
        [-3325.39, 81.71, 3949.6, -3319.31, 82.33, 3941.18, -3326.45, 82.33, 3948.58],
        [-3326.45, 82.33, 3948.58, -3319.31, 82.33, 3941.18, -3329.43, 80.63, 3945.71],
        [-3329.97, 80.32, 3945.19, -3329.43, 80.63, 3945.71, -3322.57, 80.23, 3937.18],
        [-3329.43, 80.63, 3945.71, -3319.31, 82.33, 3941.18, -3322.57, 80.23, 3937.18],
        [-3322.57, 80.23, 3937.18, -3319.31, 82.33, 3941.18, -3318.79, 82.33, 3940.64],
        [-3318.79, 82.33, 3940.64, -3319.31, 82.33, 3941.18, -3315.12, 80.24, 3944],
        [-3319.31, 82.33, 3941.18, -3322.85, 80.23, 3952.05, -3315.12, 80.24, 3944],
        [-3322.85, 80.23, 3952.05, -3315.1, 80.23, 3944.01, -3315.12, 80.24, 3944],
        [-3324.91, 80.26, 3949.02, -3325.39, 80.19, 3949.6, -3324.37, 80.27, 3949.54],
        [-3324.37, 80.27, 3949.54, -3325.39, 80.19, 3949.6, -3329.2, 79.56, 3955.29],
        [-3329.2, 79.56, 3955.29, -3325.39, 80.19, 3949.6, -3334.92, 79.52, 3950.48],
        [-3329.14, 80.23, 3945.4, -3330.03, 80.23, 3944.64, -3329.43, 80.19, 3945.71],
        [-3330.03, 80.23, 3944.64, -3334.92, 79.52, 3950.48, -3329.43, 80.19, 3945.71],
        [-3334.92, 79.52, 3950.48, -3325.39, 80.19, 3949.6, -3329.43, 80.19, 3945.71]
      ]
    }],
    steps: [
      [-3329.43, 80.19, 3945.71, -3325.39, 80.19, 3949.6, -3326.45, 82.33, 3948.58],
      [-3326.45, 82.33, 3948.58, -3325.39, 80.19, 3949.6, -3325.39, 81.71, 3949.6],
      [-3329.43, 80.19, 3945.71, -3326.45, 82.33, 3948.58, -3329.43, 80.63, 3945.71]
    ],
    outline: [[-3333.86, 3950.39], [-3329.94, 3945.7], [-3329.65, 3945.95], [-3322.53, 3938.24], [-3316.19, 3944.04], [-3322.87, 3950.99], [-3324.91, 3949.02], [-3329.29, 3954.24]],
    doors: [
      { on: [[-3322.87, 3950.99], [-3316.19, 3944.04]], s: 4.82, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3322.53, 3938.24], [-3329.65, 3945.95]], s: 5.25, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The farmhouse at Chuchiweg 3 (two storeys) under a dark saddle roof (batch 0 of 11/1728/972). No photograph shows it
    // (Mapillary has no views of the Lengmattastrasse and the Chuchiweg; no web search for an unnamed building): a Walser
    // house is guessed: whitewashed stone under dark logs, green shutters, a carved balcony.
    id: 'w128856498', name: 'the house at Chuchiweg 3',
    exclude: [{ x: -3293.9, z: 4125, r: 3 }],
    floor: -1.17, storey: 2.81, base: -2.22, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 4.45, colour: C.logs },
    parts: [
      { ring: [[-3302.38, 4124], [-3291.88, 4116.73], [-3285.47, 4125.98], [-3295.96, 4133.25]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3299.11, 10.54, 4130.47, -3296.22, 8.11, 4134.65, -3298.29, 10.54, 4129.9],
        [-3296.22, 8.11, 4134.65, -3284.08, 8.11, 4126.23, -3298.29, 10.54, 4129.9],
        [-3298.29, 10.54, 4129.9, -3284.08, 8.11, 4126.23, -3287.8, 10.54, 4122.62],
        [-3284.08, 8.11, 4126.23, -3286.98, 10.54, 4122.06, -3287.8, 10.54, 4122.62],
        [-3299.11, 10.54, 4130.47, -3298.29, 10.54, 4129.9, -3303.77, 7.22, 4123.75],
        [-3303.77, 7.22, 4123.75, -3298.29, 10.54, 4129.9, -3291.63, 7.23, 4115.34],
        [-3298.29, 10.54, 4129.9, -3287.8, 10.54, 4122.62, -3291.63, 7.23, 4115.34],
        [-3287.8, 10.54, 4122.62, -3286.98, 10.54, 4122.06, -3291.63, 7.23, 4115.34]
      ]
    }],
    outline: [[-3302.38, 4124], [-3291.88, 4116.73], [-3285.47, 4125.98], [-3295.96, 4133.25]],
    balconies: [
      { on: [[-3295.96, 4133.25], [-3285.47, 4125.98]], s0: 0.5, s1: 12.25, floors: [1.64, 4.45], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3285.47, 4125.98], [-3291.88, 4116.73]], s: 5.63, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3294.35, 4128.27, 11.44]]
  },
  {
    // The barn of 1900 at Chuchiweg 5.1 under a dark saddle roof with a lower lean-to (batches 3 and 1 of 11/1728/971). No
    // photograph shows it (Mapillary has no views of the Lengmattastrasse and the Chuchiweg; no web search for an unnamed
    // building): dark boards over a rubble foot and a hay door are guessed.
    id: 'w128856411', name: 'the barn at Chuchiweg 5.1',
    exclude: [{ x: -3271.2, z: 4187.5, r: 3 }, { x: -3267.4, z: 4192.3, r: 3 }],
    floor: -23.58, storey: 2.74, base: -24.63, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -20.84, colour: C.barn },
    winUpTo: -20.84,
    parts: [
      { ring: [[-3271.05, 4193.22], [-3276.86, 4186.58], [-3271.46, 4181.86], [-3265.65, 4188.5]], roof: 0 },
      { ring: [[-3271.04, 4193.21], [-3268.89, 4195.68], [-3263.72, 4191.16], [-3265.88, 4188.69]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3268.37, -10.63, 4190.88, -3274.18, -10.63, 4184.24, -3271.1, -12.51, 4193.93],
        [-3271.1, -12.51, 4193.93, -3274.18, -10.63, 4184.24, -3277.57, -12.51, 4186.53],
        [-3277.57, -12.51, 4186.53, -3274.18, -10.63, 4184.24, -3274.51, -10.63, 4183.86],
        [-3274.51, -10.63, 4183.86, -3274.18, -10.63, 4184.24, -3271.41, -12.29, 4181.15],
        [-3271.41, -12.29, 4181.15, -3274.18, -10.63, 4184.24, -3264.95, -12.29, 4188.54],
        [-3274.18, -10.63, 4184.24, -3268.37, -10.63, 4190.88, -3264.95, -12.29, 4188.54],
        [-3264.95, -12.29, 4188.54, -3268.37, -10.63, 4190.88, -3268.04, -10.63, 4191.25],
        [-3268.37, -10.63, 4190.88, -3271.1, -12.51, 4193.93, -3268.04, -10.63, 4191.25]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3271.26, -16.04, 4192.98, -3271.45, -16.04, 4193.14, -3271.1, -16.12, 4193.16],
        [-3271.1, -16.12, 4193.16, -3271.45, -16.04, 4193.14, -3271.05, -16.14, 4193.22],
        [-3271.45, -16.04, 4193.14, -3268.91, -17.26, 4196.03, -3271.05, -16.14, 4193.22],
        [-3271.05, -16.14, 4193.22, -3268.91, -17.26, 4196.03, -3271.04, -16.14, 4193.21],
        [-3271.04, -16.14, 4193.21, -3268.91, -17.26, 4196.03, -3268.46, -16.14, 4190.95],
        [-3268.91, -17.26, 4196.03, -3263.37, -17.26, 4191.18, -3268.46, -16.14, 4190.95],
        [-3268.46, -16.14, 4190.95, -3263.37, -17.26, 4191.18, -3265.88, -16.14, 4188.69],
        [-3265.88, -16.14, 4188.69, -3263.37, -17.26, 4191.18, -3265.69, -16.14, 4188.53]
      ]
    }],
    outline: [[-3265.65, 4188.5], [-3271.46, 4181.86], [-3276.86, 4186.58], [-3268.89, 4195.68], [-3263.72, 4191.16], [-3265.87, 4188.7]],
    doors: [
      { on: [[-3268.89, 4195.68], [-3263.72, 4191.16]], s: 3.43, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3265.65, 4188.5], [-3271.46, 4181.86]], s: 4.41, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The barn of 1900 at Lengmattastrasse 29.1 under a dark saddle roof (batch 0 of 11/1728/970). No photograph shows it
    // (Mapillary has no views of the Lengmattastrasse and the Chuchiweg; no web search for an unnamed building): dark
    // boards over a rubble foot and a hay door are guessed.
    id: 'w213210197', name: 'the barn at Lengmattastrasse 29.1',
    exclude: [{ x: -3252.2, z: 4260.7, r: 3 }],
    floor: -31.24, storey: 3.27, base: -32.29, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -27.97, colour: C.barn },
    winUpTo: -27.97,
    parts: [
      { ring: [[-3246.21, 4264.65], [-3248.22, 4254.83], [-3258.23, 4256.87], [-3256.22, 4266.69]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3258.82, -21.24, 4256.48, -3253.09, -18.96, 4255.83, -3253.19, -18.96, 4255.33],
        [-3253.19, -18.96, 4255.33, -3253.09, -18.96, 4255.83, -3247.82, -21.28, 4254.24],
        [-3247.82, -21.28, 4254.24, -3253.09, -18.96, 4255.83, -3245.62, -21.28, 4265.04],
        [-3253.09, -18.96, 4255.83, -3251.08, -18.96, 4265.64, -3245.62, -21.28, 4265.04],
        [-3245.62, -21.28, 4265.04, -3251.08, -18.96, 4265.64, -3250.99, -18.96, 4266.13],
        [-3250.99, -18.96, 4266.13, -3251.08, -18.96, 4265.64, -3256.61, -21.24, 4267.28],
        [-3251.08, -18.96, 4265.64, -3253.09, -18.96, 4255.83, -3256.61, -21.24, 4267.28],
        [-3253.09, -18.96, 4255.83, -3258.82, -21.24, 4256.48, -3256.61, -21.24, 4267.28]
      ]
    }],
    outline: [[-3246.21, 4264.65], [-3248.22, 4254.83], [-3258.23, 4256.87], [-3256.22, 4266.69]],
    doors: [
      { on: [[-3248.22, 4254.83], [-3258.23, 4256.87]], s: 5.11, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The big barn of 1900 at Lärchenweg 8.1 under a dark saddle roof (batch 4 of 11/1728/975). No photograph shows it
    // (Mapillary has no views of the Lärchenweg; no web search for an unnamed building): dark boards over a rubble foot
    // and hay doors are guessed.
    id: 'w128856518', name: 'the barn at Lärchenweg 8.1',
    exclude: [{ x: -3233, z: 3781.7, r: 3 }],
    floor: 80.67, storey: 2.65, base: 79.62, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 83.32, colour: C.barn },
    winUpTo: 83.32,
    parts: [
      { ring: [[-3230.89, 3790.93], [-3223.35, 3776.67], [-3231.59, 3772.41], [-3236.04, 3781], [-3239.78, 3779.07], [-3242.75, 3784.8]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3231.91, 89.9, 3771.4, -3228.36, 91.5, 3774.08, -3228.02, 91.5, 3773.41],
        [-3228.02, 91.5, 3773.41, -3228.36, 91.5, 3774.08, -3222.33, 88.62, 3776.35],
        [-3222.33, 88.62, 3776.35, -3228.36, 91.5, 3774.08, -3230.57, 88.69, 3791.94],
        [-3228.36, 91.5, 3774.08, -3235.77, 91.5, 3788.4, -3230.57, 88.69, 3791.94],
        [-3230.57, 88.69, 3791.94, -3235.77, 91.5, 3788.4, -3236.11, 91.5, 3789.07],
        [-3236.11, 91.5, 3789.07, -3235.77, 91.5, 3788.4, -3243.76, 88.35, 3785.12],
        [-3240.11, 88.35, 3778.05, -3243.76, 88.35, 3785.12, -3236.36, 89.9, 3779.99],
        [-3243.76, 88.35, 3785.12, -3235.77, 91.5, 3788.4, -3236.36, 89.9, 3779.99],
        [-3235.77, 91.5, 3788.4, -3228.36, 91.5, 3774.08, -3236.36, 89.9, 3779.99],
        [-3228.36, 91.5, 3774.08, -3231.91, 89.9, 3771.4, -3236.36, 89.9, 3779.99]
      ]
    }],
    outline: [[-3230.89, 3790.93], [-3223.35, 3776.67], [-3231.59, 3772.41], [-3236.04, 3781], [-3239.78, 3779.07], [-3242.75, 3784.8]],
    doors: [
      { on: [[-3223.35, 3776.67], [-3231.59, 3772.41]], s: 4.64, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3230.89, 3790.93], [-3223.35, 3776.67]], s: 8.07, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The small house of 1981 at Lengmattastrasse 25.1 (one storey under the roof) under a dark saddle roof (batch 4 of
    // 11/1728/970). No photograph shows it (Mapillary has no views of the Lengmattastrasse and the Chuchiweg; no web
    // search for an unnamed building): white render, larch in the gable, brown shutters are guessed.
    id: 'w213210182', name: 'the house at Lengmattastrasse 25.1',
    exclude: [{ x: -3231.7, z: 4257.6, r: 3 }],
    floor: -28.48, storey: 2.88, base: -29.53, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -25.6, colour: C.larch },
    parts: [
      { ring: [[-3234.3, 4263.3], [-3225.57, 4256.45], [-3229.06, 4252], [-3237.79, 4258.85]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3227.41, -20.88, 4254.11, -3236.14, -20.88, 4260.95, -3234.43, -22.73, 4264.35],
        [-3234.43, -22.73, 4264.35, -3236.14, -20.88, 4260.95, -3236.73, -20.88, 4261.41],
        [-3236.73, -20.88, 4261.41, -3236.14, -20.88, 4260.95, -3238.84, -22.73, 4258.72],
        [-3236.14, -20.88, 4260.95, -3227.41, -20.88, 4254.11, -3238.84, -22.73, 4258.72],
        [-3238.84, -22.73, 4258.72, -3227.41, -20.88, 4254.11, -3228.93, -22.73, 4250.95],
        [-3228.93, -22.73, 4250.95, -3227.41, -20.88, 4254.11, -3226.82, -20.88, 4253.64],
        [-3226.82, -20.88, 4253.64, -3227.41, -20.88, 4254.11, -3224.52, -22.73, 4256.58],
        [-3227.41, -20.88, 4254.11, -3234.43, -22.73, 4264.35, -3224.52, -22.73, 4256.58]
      ]
    }],
    outline: [[-3234.3, 4263.3], [-3225.57, 4256.45], [-3229.06, 4252], [-3237.79, 4258.85]],
    doors: [
      { on: [[-3229.06, 4252], [-3237.79, 4258.85]], s: 5.55, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3232.71, 4259.4, -19.98]]
  },
  {
    // The house at Lengmattastrasse 25 (three storeys) under a dark saddle roof with a flat-roofed porch (batches 1 and 3
    // of 11/1728/970). No photograph shows it (Mapillary has no views of the Lengmattastrasse and the Chuchiweg; no web
    // search for an unnamed building): cream render under a top storey of larch, green shutters and timber balconies are
    // guessed.
    id: 'w213210168', name: 'the house at Lengmattastrasse 25',
    exclude: [{ x: -3232.5, z: 4280.8, r: 3 }, { x: -3231.6, z: 4274.2, r: 3 }],
    floor: -29.89, storey: 2.65, base: -30.94, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -24.59, colour: C.larch },
    parts: [
      { ring: [[-3231.47, 4278.74], [-3234.86, 4281.42], [-3233.65, 4282.94], [-3230.27, 4280.27]], top: -22.82 },
      { ring: [[-3230.27, 4280.27], [-3230.06, 4280.54], [-3223.13, 4275.06], [-3229.62, 4266.85], [-3240.15, 4275.16], [-3235.08, 4281.59], [-3234.86, 4281.42]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3228.16, -18.89, 4279.68, -3228.47, -18.89, 4279.28, -3230.14, -19.95, 4281.24],
        [-3230.14, -19.95, 4281.24, -3228.47, -18.89, 4279.28, -3231.56, -19.95, 4279.45],
        [-3228.47, -18.89, 4279.28, -3234.96, -18.89, 4271.07, -3231.56, -19.95, 4279.45],
        [-3235.16, -21.87, 4282.29, -3231.56, -19.95, 4279.45, -3240.85, -21.87, 4275.08],
        [-3231.56, -19.95, 4279.45, -3234.96, -18.89, 4271.07, -3240.85, -21.87, 4275.08],
        [-3240.85, -21.87, 4275.08, -3234.96, -18.89, 4271.07, -3235.27, -18.89, 4270.67],
        [-3235.27, -18.89, 4270.67, -3234.96, -18.89, 4271.07, -3229.53, -21.98, 4266.14],
        [-3234.96, -18.89, 4271.07, -3228.47, -18.89, 4279.28, -3229.53, -21.98, 4266.14],
        [-3229.53, -21.98, 4266.14, -3228.47, -18.89, 4279.28, -3222.42, -21.98, 4275.15],
        [-3228.47, -18.89, 4279.28, -3228.16, -18.89, 4279.68, -3222.42, -21.98, 4275.15]
      ]
    }],
    steps: [
      [-3234.86, -22.87, 4281.42, -3231.47, -22.87, 4278.74, -3235.08, -21.66, 4281.59],
      [-3235.08, -21.66, 4281.59, -3231.47, -22.87, 4278.74, -3231.47, -19.74, 4278.74],
      [-3231.47, -22.87, 4278.74, -3230.27, -22.87, 4280.27, -3231.47, -19.74, 4278.74],
      [-3231.47, -19.74, 4278.74, -3230.27, -22.87, 4280.27, -3230.06, -19.74, 4280.54]
    ],
    outline: [[-3230.27, 4280.27], [-3230.06, 4280.54], [-3223.13, 4275.06], [-3229.62, 4266.85], [-3240.15, 4275.16], [-3235.08, 4281.59], [-3234.86, 4281.42], [-3233.65, 4282.94]],
    balconies: [
      { on: [[-3233.65, 4282.94], [-3230.27, 4280.27]], s0: 0.5, s1: 3.75, floors: [-27.24], depth: 1.3, rail: 'timber' },
      { on: [[-3230.06, 4280.54], [-3223.13, 4275.06]], s0: 0.5, s1: 8.25, floors: [-27.24, -24.59], depth: 1.3, rail: 'timber' },
      { on: [[-3230.06, 4280.54], [-3223.13, 4275.06]], s0: 0.75, s1: 3.25, floors: [-21.94], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3229.62, 4266.85], [-3240.15, 4275.16]], s: 6.71, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3229.94, 4275.97, -17.99]]
  },
  {
    // The farmhouse at Lärchenweg 8 (two storeys) under a dark saddle roof with a lower wing on its south (batches 5 and 1
    // of 11/1728/975). No photograph shows it (Mapillary has no views of the Lärchenweg; no web search for an unnamed
    // building): a Walser house is guessed: whitewashed stone under dark logs, green shutters, a carved balcony.
    id: 'w128856536', name: 'the house at Lärchenweg 8',
    exclude: [{ x: -3211.8, z: 3718, r: 3 }, { x: -3211.4, z: 3712.3, r: 3 }],
    floor: 87.75, storey: 2.91, base: 86.7, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 93.57, colour: C.logs },
    parts: [
      { ring: [[-3205.07, 3719.29], [-3208.92, 3714.97], [-3206.81, 3713.09], [-3208.93, 3710.69], [-3218.45, 3719.15], [-3216.37, 3721.49], [-3215.79, 3720.98], [-3211.9, 3725.36]], roof: 0 },
      { ring: [[-3207.28, 3711.42], [-3210.11, 3708.24], [-3215.65, 3713.17], [-3212.82, 3716.34]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3207.87, 99.82, 3723.12, -3208.54, 99.82, 3722.37, -3211.98, 97.69, 3726.77],
        [-3211.98, 97.69, 3726.77, -3208.54, 99.82, 3722.37, -3215.88, 97.69, 3722.39],
        [-3208.54, 99.82, 3722.37, -3214.51, 99.82, 3715.65, -3215.88, 97.69, 3722.39],
        [-3216.45, 97.39, 3722.9, -3215.88, 97.69, 3722.39, -3219.86, 97.39, 3719.07],
        [-3215.88, 97.69, 3722.39, -3214.51, 99.82, 3715.65, -3219.86, 97.39, 3719.07],
        [-3219.86, 97.39, 3719.07, -3214.51, 99.82, 3715.65, -3215.17, 99.82, 3714.9],
        [-3215.17, 99.82, 3714.9, -3214.51, 99.82, 3715.65, -3208.85, 96.43, 3709.28],
        [-3205.4, 96.43, 3713.17, -3208.85, 96.43, 3709.28, -3207.51, 97.56, 3715.05],
        [-3208.85, 96.43, 3709.28, -3214.51, 99.82, 3715.65, -3207.51, 97.56, 3715.05],
        [-3214.51, 99.82, 3715.65, -3208.54, 99.82, 3722.37, -3207.51, 97.56, 3715.05],
        [-3207.51, 97.56, 3715.05, -3208.54, 99.82, 3722.37, -3203.66, 97.56, 3719.38],
        [-3208.54, 99.82, 3722.37, -3207.87, 99.82, 3723.12, -3203.66, 97.56, 3719.38]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3211.15, 98.83, 3715.19, -3211.31, 98.83, 3715, -3212.84, 97.74, 3716.69],
        [-3211.31, 98.83, 3715, -3214.14, 98.83, 3711.83, -3212.84, 97.74, 3716.69],
        [-3212.84, 97.74, 3716.69, -3214.14, 98.83, 3711.83, -3216, 97.74, 3713.14],
        [-3216, 97.74, 3713.14, -3214.14, 98.83, 3711.83, -3214.31, 98.83, 3711.64],
        [-3214.31, 98.83, 3711.64, -3214.14, 98.83, 3711.83, -3210.09, 96.56, 3707.89],
        [-3210.09, 96.56, 3707.89, -3214.14, 98.83, 3711.83, -3206.93, 96.56, 3711.44],
        [-3214.14, 98.83, 3711.83, -3211.31, 98.83, 3715, -3206.93, 96.56, 3711.44],
        [-3211.31, 98.83, 3715, -3211.15, 98.83, 3715.19, -3206.93, 96.56, 3711.44]
      ]
    }],
    outline: [[-3205.07, 3719.29], [-3208.92, 3714.97], [-3206.81, 3713.09], [-3207.84, 3711.92], [-3207.28, 3711.42], [-3210.11, 3708.24], [-3215.65, 3713.17], [-3213.91, 3715.12], [-3218.45, 3719.15], [-3216.37, 3721.49], [-3215.79, 3720.98], [-3211.9, 3725.36]],
    balconies: [
      { on: [[-3211.9, 3725.36], [-3205.07, 3719.29]], s0: 0.5, s1: 8.5, floors: [90.66, 93.57], depth: 1.1, rail: 'carved' },
      { on: [[-3211.9, 3725.36], [-3205.07, 3719.29]], s0: 2.25, s1: 6.5, floors: [96.48], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3211.9, 3725.36], [-3205.07, 3719.29]], s: 4.57, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3209.75, 3719.65, 100.72]]
  },
  {
    // The family house of 1967 at Lengmattastrasse 27 (two storeys) under a dark saddle roof (batch 2 of 11/1728/970). No
    // photograph shows it (Mapillary has no views of the Lengmattastrasse and the Chuchiweg; no web search for an unnamed
    // building): white render under a top storey of larch, brown shutters and timber balconies are guessed.
    id: 'w213210189', name: 'the house at Lengmattastrasse 27',
    exclude: [{ x: -3211.2, z: 4299.3, r: 3 }],
    floor: -31.14, storey: 3.3, base: -32.19, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -27.84, colour: C.larch },
    parts: [
      { ring: [[-3203.9, 4300.74], [-3206.76, 4297.08], [-3206.07, 4296.54], [-3209.82, 4291.75], [-3218.44, 4298.5], [-3211.82, 4306.95]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3214.43, -21.38, 4294.09, -3213.82, -21.38, 4294.88, -3209.65, -24.48, 4290.34],
        [-3204.66, -24.48, 4296.71, -3209.65, -24.48, 4290.34, -3205.36, -24.03, 4297.26],
        [-3209.65, -24.48, 4290.34, -3213.82, -21.38, 4294.88, -3205.36, -24.03, 4297.26],
        [-3213.82, -21.38, 4294.88, -3207.2, -21.39, 4303.33, -3205.36, -24.03, 4297.26],
        [-3205.36, -24.03, 4297.26, -3207.2, -21.39, 4303.33, -3202.5, -24.03, 4300.91],
        [-3202.5, -24.03, 4300.91, -3207.2, -21.39, 4303.33, -3206.58, -21.39, 4304.11],
        [-3206.58, -21.39, 4304.11, -3207.2, -21.39, 4303.33, -3211.99, -24.48, 4308.35],
        [-3207.2, -21.39, 4303.33, -3213.82, -21.38, 4294.88, -3211.99, -24.48, 4308.35],
        [-3211.99, -24.48, 4308.35, -3213.82, -21.38, 4294.88, -3219.84, -24.48, 4298.33],
        [-3213.82, -21.38, 4294.88, -3214.43, -21.38, 4294.09, -3219.84, -24.48, 4298.33]
      ]
    }],
    outline: [[-3203.9, 4300.74], [-3206.76, 4297.08], [-3206.07, 4296.54], [-3209.82, 4291.75], [-3218.44, 4298.5], [-3211.82, 4306.95]],
    balconies: [
      { on: [[-3211.82, 4306.95], [-3203.9, 4300.74]], s0: 0.5, s1: 9.5, floors: [-27.84], depth: 1.3, rail: 'timber' },
      { on: [[-3211.82, 4306.95], [-3203.9, 4300.74]], s0: 4.5, s1: 7, floors: [-24.54], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3209.82, 4291.75], [-3218.44, 4298.5]], s: 5.47, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3212.39, 4298.15, -20.48]]
  },
  {
    // The garage of 1989 at Lengmattastrasse 27.1 beside the house (batch 5 of 11/1728/970) under a dark saddle roof. No
    // photograph shows it (Mapillary has no views of the Lengmattastrasse and the Chuchiweg; no web search for an unnamed
    // building): white render and a grey door are guessed.
    id: 'w213210171', name: 'the garage at Lengmattastrasse 27.1',
    exclude: [{ x: -3199, z: 4297.8, r: 3 }],
    floor: -30.32, storey: 2.77, base: -31.37, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -27.55,
    parts: [
      { ring: [[-3195.04, 4298.18], [-3198.52, 4293.78], [-3203.09, 4297.4], [-3199.6, 4301.8]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3200.82, -23.27, 4295.61, -3197.34, -23.27, 4300.01, -3193.98, -24.71, 4298.31],
        [-3193.98, -24.71, 4298.31, -3197.34, -23.27, 4300.01, -3196.87, -23.27, 4300.59],
        [-3196.87, -23.27, 4300.59, -3197.34, -23.27, 4300.01, -3199.73, -24.6, 4302.86],
        [-3197.34, -23.27, 4300.01, -3200.82, -23.27, 4295.61, -3199.73, -24.6, 4302.86],
        [-3199.73, -24.6, 4302.86, -3200.82, -23.27, 4295.61, -3204.14, -24.59, 4297.28],
        [-3204.14, -24.59, 4297.28, -3200.82, -23.27, 4295.61, -3201.29, -23.27, 4295.02],
        [-3201.29, -23.27, 4295.02, -3200.82, -23.27, 4295.61, -3198.4, -24.71, 4292.73],
        [-3200.82, -23.27, 4295.61, -3193.98, -24.71, 4298.31, -3198.4, -24.71, 4292.73]
      ]
    }],
    outline: [[-3195.04, 4298.18], [-3198.52, 4293.78], [-3203.09, 4297.4], [-3199.6, 4301.8]],
    doors: [
      { on: [[-3203.09, 4297.4], [-3199.6, 4301.8]], s: 2.81, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // The house at Lärchenweg 4 (two storeys) under a dark saddle roof (batch 6 of 11/1729/975); the survey's low roof at
    // the ground west of it (batches 0 and 2 of 11/1728/975, a cellar or a terrace dug into the slope) is taken out with
    // it. No photograph shows it (Mapillary has no views of the Lärchenweg; no web search for an unnamed building): a
    // Walser house is guessed: whitewashed stone under dark logs, brown shutters, a carved balcony.
    id: 'w128856523', name: 'the house at Lärchenweg 4',
    exclude: [{ x: -3197.6, z: 3726.2, r: 3 }, { x: -3189.1, z: 3727.2, r: 3 }],
    floor: 81.58, storey: 3.12, base: 80.53, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 87.82, colour: C.logs },
    parts: [
      { ring: [[-3196.49, 3724.19], [-3187.93, 3735.18], [-3181.68, 3730.31], [-3190.24, 3719.32]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3194.07, 93.1, 3721.35, -3193.61, 93.1, 3721.94, -3190.11, 90.99, 3718.26],
        [-3190.11, 90.99, 3718.26, -3193.61, 93.1, 3721.94, -3180.63, 90.99, 3730.44],
        [-3193.61, 93.1, 3721.94, -3185.05, 93.1, 3732.93, -3180.63, 90.99, 3730.44],
        [-3180.63, 90.99, 3730.44, -3185.05, 93.1, 3732.93, -3184.59, 93.1, 3733.53],
        [-3184.59, 93.1, 3733.53, -3185.05, 93.1, 3732.93, -3188.06, 91.1, 3736.23],
        [-3188.06, 91.1, 3736.23, -3185.05, 93.1, 3732.93, -3197.55, 91.1, 3724.06],
        [-3185.05, 93.1, 3732.93, -3193.61, 93.1, 3721.94, -3197.55, 91.1, 3724.06],
        [-3193.61, 93.1, 3721.94, -3194.07, 93.1, 3721.35, -3197.55, 91.1, 3724.06]
      ]
    }],
    outline: [[-3196.49, 3724.19], [-3187.93, 3735.18], [-3181.68, 3730.31], [-3190.24, 3719.32]],
    balconies: [
      { on: [[-3187.93, 3735.18], [-3181.68, 3730.31]], s0: 0.5, s1: 7.25, floors: [84.7, 87.82], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3187.93, 3735.18], [-3181.68, 3730.31]], s: 3.96, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3191.46, 3726.17, 94]]
  },
  {
    // The small house of 1962 at Lengmattastrasse 28 (one storey and the roof) under a dark saddle roof (batch 0 of
    // 11/1728/973). No photograph shows it (Mapillary has no views of the Lengmattastrasse and the Chuchiweg; no web
    // search for an unnamed building): pale yellow render, larch in the gable and green shutters are guessed.
    id: 'w128856409', name: 'the house at Lengmattastrasse 28',
    exclude: [{ x: -3184.8, z: 4026.5, r: 3 }],
    floor: 10.21, storey: 3.27, base: 9.16, colour: C.paleYellow, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 13.48, colour: C.larch },
    parts: [
      { ring: [[-3180.21, 4029.06], [-3183.05, 4021.67], [-3189.36, 4024.1], [-3186.52, 4031.49]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3186.58, 18.47, 4021.96, -3186.22, 18.47, 4022.89, -3182.47, 16.7, 4020.38],
        [-3186.22, 18.47, 4022.89, -3183.38, 18.47, 4030.28, -3182.47, 16.7, 4020.38],
        [-3182.47, 16.7, 4020.38, -3183.38, 18.47, 4030.28, -3178.92, 16.7, 4029.64],
        [-3178.92, 16.7, 4029.64, -3183.38, 18.47, 4030.28, -3183.03, 18.47, 4031.21],
        [-3183.03, 18.47, 4031.21, -3183.38, 18.47, 4030.28, -3187.1, 16.81, 4032.78],
        [-3187.1, 16.81, 4032.78, -3183.38, 18.47, 4030.28, -3190.65, 16.81, 4023.52],
        [-3183.38, 18.47, 4030.28, -3186.22, 18.47, 4022.89, -3190.65, 16.81, 4023.52],
        [-3186.22, 18.47, 4022.89, -3186.58, 18.47, 4021.96, -3190.65, 16.81, 4023.52]
      ]
    }],
    outline: [[-3180.21, 4029.06], [-3183.05, 4021.67], [-3189.36, 4024.1], [-3186.52, 4031.49]],
    doors: [
      { on: [[-3180.21, 4029.06], [-3183.05, 4021.67]], s: 3.96, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3186.18, 4025.52, 19.37]]
  },
  {
    // The barn of 1900 at Chuchiweg 1.1 under a dark saddle roof (batch 4 of 11/1728/971). No photograph shows it
    // (Mapillary has no views of the Lengmattastrasse and the Chuchiweg; no web search for an unnamed building): dark
    // boards over a rubble foot and a hay door are guessed.
    id: 'w128856527', name: 'the barn at Chuchiweg 1.1',
    exclude: [{ x: -3182.5, z: 4155.5, r: 3 }],
    floor: -17.94, storey: 2.79, base: -18.99, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -15.15, colour: C.barn },
    winUpTo: -15.15,
    parts: [
      { ring: [[-3175.67, 4157.19], [-3175.38, 4154.5], [-3184.55, 4153.2], [-3184.14, 4150.29], [-3188.37, 4149.68], [-3189.59, 4160.98], [-3184.74, 4161.66], [-3184.38, 4159.11], [-3175.9, 4160.33]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3190.46, -6.84, 4155, -3188.97, -6.84, 4155.22, -3189.7, -9.6, 4147.98],
        [-3182.44, -9.6, 4149.01, -3189.7, -9.6, 4147.98, -3182.86, -8.45, 4151.92],
        [-3189.7, -9.6, 4147.98, -3188.97, -6.84, 4155.22, -3182.86, -8.45, 4151.92],
        [-3188.97, -6.84, 4155.22, -3175.66, -6.84, 4157.1, -3182.86, -8.45, 4151.92],
        [-3182.86, -8.45, 4151.92, -3175.66, -6.84, 4157.1, -3173.76, -8.45, 4153.21],
        [-3173.76, -8.45, 4153.21, -3175.66, -6.84, 4157.1, -3174.04, -7.22, 4156.36],
        [-3174.04, -7.22, 4156.36, -3175.66, -6.84, 4157.1, -3174.18, -6.84, 4157.32],
        [-3174.18, -6.84, 4157.32, -3175.66, -6.84, 4157.1, -3174.23, -7.3, 4158.45],
        [-3174.23, -7.3, 4158.45, -3175.66, -6.84, 4157.1, -3174.54, -8.77, 4162.04],
        [-3174.54, -8.77, 4162.04, -3175.66, -6.84, 4157.1, -3183.11, -8.77, 4160.81],
        [-3175.66, -6.84, 4157.1, -3188.97, -6.84, 4155.22, -3183.11, -8.77, 4160.81],
        [-3183.47, -9.82, 4163.36, -3183.11, -8.77, 4160.81, -3191.24, -9.82, 4162.26],
        [-3183.11, -8.77, 4160.81, -3188.97, -6.84, 4155.22, -3191.24, -9.82, 4162.26],
        [-3188.97, -6.84, 4155.22, -3190.46, -6.84, 4155, -3191.24, -9.82, 4162.26]
      ]
    }],
    outline: [[-3175.67, 4157.19], [-3175.38, 4154.5], [-3184.55, 4153.2], [-3184.14, 4150.29], [-3188.37, 4149.68], [-3189.59, 4160.98], [-3184.74, 4161.66], [-3184.38, 4159.11], [-3175.9, 4160.33]],
    doors: [
      { on: [[-3175.9, 4160.33], [-3175.67, 4157.19]], s: 1.57, w: 2.25, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3188.37, 4149.68], [-3189.59, 4160.98]], s: 5.68, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The farmhouse at Chuchiweg 1 (two storeys) under a dark saddle roof with lower wings on its north-east and east
    // (batches 2 and 0 of 11/1728/971, batch 10 of 11/1729/971). No photograph shows it (Mapillary has no views of the
    // Lengmattastrasse and the Chuchiweg; no web search for an unnamed building): a Walser house is guessed: whitewashed
    // stone under dark logs, green shutters, a carved balcony.
    id: 'w128856509', name: 'the house at Chuchiweg 1',
    exclude: [{ x: -3180.7, z: 4189.4, r: 3 }, { x: -3177.3, z: 4182.7, r: 3 }, { x: -3176.1, z: 4192.5, r: 3 }],
    floor: -21.17, storey: 2.74, base: -22.22, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -15.69, colour: C.logs },
    parts: [
      { ring: [[-3174.27, 4185.09], [-3181.53, 4181.9], [-3187.27, 4193.7], [-3180.07, 4196.98]], roof: 0 },
      { ring: [[-3182.08, 4182.79], [-3180.21, 4178.96], [-3172.65, 4182.65], [-3174.52, 4186.49]], roof: 1 },
      { ring: [[-3175.9, 4186.93], [-3180.36, 4196.07], [-3176.25, 4198.08], [-3171.79, 4188.93]], roof: 2 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3177.75, -10.6, 4183.55, -3183.54, -10.6, 4195.4, -3176.23, -12.06, 4187.6],
        [-3176.23, -12.06, 4187.6, -3183.54, -10.6, 4195.4, -3180.03, -12.06, 4195.4],
        [-3178.76, -12.71, 4196.02, -3178.77, -12.7, 4196.01, -3179.72, -12.71, 4197.97],
        [-3178.77, -12.7, 4196.01, -3179.44, -12.36, 4195.69, -3179.72, -12.71, 4197.97],
        [-3179.44, -12.36, 4195.69, -3180.03, -12.06, 4195.4, -3179.72, -12.71, 4197.97],
        [-3179.72, -12.71, 4197.97, -3180.03, -12.06, 4195.4, -3183.87, -10.6, 4196.07],
        [-3180.03, -12.06, 4195.4, -3183.54, -10.6, 4195.4, -3183.87, -10.6, 4196.07],
        [-3183.87, -10.6, 4196.07, -3183.54, -10.6, 4195.4, -3188.27, -12.94, 4194.07],
        [-3188.29, -12.95, 4194.06, -3188.27, -12.94, 4194.07, -3181.88, -12.95, 4180.92],
        [-3188.27, -12.94, 4194.07, -3183.54, -10.6, 4195.4, -3181.88, -12.95, 4180.92],
        [-3183.54, -10.6, 4195.4, -3177.75, -10.6, 4183.55, -3181.88, -12.95, 4180.92],
        [-3181.88, -12.95, 4180.92, -3177.75, -10.6, 4183.55, -3177.43, -10.6, 4182.88],
        [-3177.43, -10.6, 4182.88, -3177.75, -10.6, 4183.55, -3173.26, -12.7, 4184.71],
        [-3177.75, -10.6, 4183.55, -3176.23, -12.06, 4187.6, -3173.26, -12.7, 4184.71],
        [-3176.23, -12.06, 4187.6, -3175.64, -12.36, 4187.89, -3173.26, -12.7, 4184.71],
        [-3175.64, -12.36, 4187.89, -3174.97, -12.7, 4188.22, -3173.26, -12.7, 4184.71],
        [-3174.97, -12.7, 4188.22, -3174.96, -12.7, 4188.22, -3173.26, -12.7, 4184.71],
        [-3173.26, -12.7, 4184.71, -3174.96, -12.7, 4188.22, -3173.25, -12.7, 4184.72]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3182.09, -10.76, 4183.06, -3181.99, -10.81, 4182.84, -3182.42, -10.76, 4182.91],
        [-3174.98, -10.76, 4186.54, -3174.41, -10.76, 4186.82, -3174.87, -10.8, 4186.33],
        [-3174.87, -10.81, 4186.32, -3174.41, -10.76, 4186.82, -3174.27, -11.06, 4185.09],
        [-3181.99, -10.81, 4182.84, -3181.53, -11, 4181.9, -3182.42, -10.76, 4182.91],
        [-3182.42, -10.76, 4182.91, -3181.53, -11, 4181.9, -3180.33, -11.64, 4178.63],
        [-3181.53, -11, 4181.9, -3174.27, -11.06, 4185.09, -3180.33, -11.64, 4178.63],
        [-3180.33, -11.64, 4178.63, -3174.27, -11.06, 4185.09, -3172.32, -11.64, 4182.54],
        [-3174.27, -11.06, 4185.09, -3174.41, -10.76, 4186.82, -3172.32, -11.64, 4182.54]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3175.9, -12.08, 4186.93, -3176.23, -12.08, 4187.6, -3171.79, -12.62, 4188.93],
        [-3171.79, -12.62, 4188.93, -3176.23, -12.08, 4187.6, -3176.25, -12.62, 4198.08],
        [-3176.23, -12.08, 4187.6, -3180.03, -12.08, 4195.4, -3176.25, -12.62, 4198.08],
        [-3180.03, -12.08, 4195.4, -3180.36, -12.08, 4196.07, -3176.25, -12.62, 4198.08]
      ]
    }],
    outline: [[-3181.99, 4182.84], [-3187.27, 4193.7], [-3180.07, 4196.98], [-3179.77, 4196.36], [-3176.25, 4198.08], [-3171.79, 4188.93], [-3175.31, 4187.22], [-3174.87, 4186.32], [-3174.52, 4186.49], [-3172.65, 4182.65], [-3180.21, 4178.96], [-3182.08, 4182.79]],
    balconies: [
      { on: [[-3187.27, 4193.7], [-3180.07, 4196.98]], s0: 0.5, s1: 7.25, floors: [-18.43, -15.69], depth: 1.1, rail: 'carved' },
      { on: [[-3174.52, 4186.49], [-3172.65, 4182.65]], s0: 0.5, s1: 3.75, floors: [-15.69], depth: 1.1, rail: 'carved' },
      { on: [[-3180.36, 4196.07], [-3176.25, 4198.08]], s0: 0.75, s1: 4, floors: [-18.43, -15.69], depth: 1.1, rail: 'carved' },
      { on: [[-3176.25, 4198.08], [-3171.79, 4188.93]], s0: 0.5, s1: 5.25, floors: [-18.43], depth: 1.1, rail: 'carved' },
      { on: [[-3176.25, 4198.08], [-3171.79, 4188.93]], s0: 0.5, s1: 9.5, floors: [-15.69], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3171.79, 4188.93], [-3175.9, 4186.93]], s: 2.29, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3180.81, 4191.85, -9.7]]
  },
  {
    // The stable of 1900 at Lengmattastrasse 26.1 under dark saddle roofs at three heights (batches 6, 4 and 0 of
    // 11/1729/973). No photograph shows it (Mapillary has no views of the Lengmattastrasse and the Chuchiweg; no web
    // search for an unnamed building): dark boards over a rubble foot and a hay door are guessed.
    id: 'w128856516', name: 'the stable at Lengmattastrasse 26.1',
    exclude: [{ x: -3160.5, z: 3961, r: 3 }, { x: -3160.3, z: 3956.2, r: 3 }, { x: -3162.2, z: 3964.9, r: 3 }],
    floor: 19.68, storey: 2.99, base: 18.63, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 22.67, colour: C.barn },
    winUpTo: 22.67,
    parts: [
      { ring: [[-3155.33, 3957.75], [-3155.83, 3964.91], [-3165.63, 3964.23], [-3165.14, 3957.07]], roof: 0 },
      { ring: [[-3155.71, 3957.72], [-3155.45, 3954.01], [-3164.89, 3953.36], [-3165.23, 3958.39]], roof: 1 },
      { ring: [[-3159.11, 3964.68], [-3159.28, 3967.23], [-3165.12, 3966.83], [-3164.94, 3964.28]], roof: 2 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3161.5, 31.37, 3956.82, -3161.53, 31.37, 3957.32, -3154.8, 28.83, 3957.28],
        [-3154.8, 28.83, 3957.28, -3161.53, 31.37, 3957.32, -3155.36, 28.83, 3965.44],
        [-3161.53, 31.37, 3957.32, -3162.03, 31.37, 3964.48, -3155.36, 28.83, 3965.44],
        [-3155.36, 28.83, 3965.44, -3162.03, 31.37, 3964.48, -3162.06, 31.37, 3964.98],
        [-3162.06, 31.37, 3964.98, -3162.03, 31.37, 3964.48, -3166.17, 29.6, 3964.7],
        [-3166.17, 29.6, 3964.7, -3162.03, 31.37, 3964.48, -3165.76, 29.6, 3958.86],
        [-3162.03, 31.37, 3964.48, -3161.53, 31.37, 3957.32, -3165.76, 29.6, 3958.86],
        [-3165.76, 29.6, 3958.86, -3161.53, 31.37, 3957.32, -3165.61, 29.6, 3956.54],
        [-3161.53, 31.37, 3957.32, -3161.5, 31.37, 3956.82, -3165.61, 29.6, 3956.54]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3155.71, 29.97, 3957.72, -3161.28, 32.21, 3953.61, -3161.53, 32.21, 3957.32],
        [-3161.53, 32.21, 3957.32, -3161.28, 32.21, 3953.61, -3165.14, 30.75, 3957.07],
        [-3165.27, 30.75, 3958.89, -3165.23, 30.75, 3958.39, -3165.76, 30.55, 3958.86],
        [-3165.76, 30.55, 3958.86, -3165.23, 30.75, 3958.39, -3165.61, 30.55, 3956.54],
        [-3165.23, 30.75, 3958.39, -3165.14, 30.75, 3957.07, -3165.61, 30.55, 3956.54],
        [-3165.14, 30.75, 3957.07, -3161.28, 32.21, 3953.61, -3165.61, 30.55, 3956.54],
        [-3165.61, 30.55, 3956.54, -3161.28, 32.21, 3953.61, -3165.35, 30.55, 3952.83],
        [-3165.35, 30.55, 3952.83, -3161.28, 32.21, 3953.61, -3161.24, 32.21, 3953.11],
        [-3161.24, 32.21, 3953.11, -3161.28, 32.21, 3953.61, -3154.92, 29.77, 3953.54],
        [-3161.28, 32.21, 3953.61, -3155.71, 29.97, 3957.72, -3154.92, 29.77, 3953.54],
        [-3155.71, 29.97, 3957.72, -3155.33, 29.82, 3957.75, -3154.92, 29.77, 3953.54],
        [-3154.92, 29.77, 3953.54, -3155.33, 29.82, 3957.75, -3155.34, 29.77, 3959.57],
        [-3155.34, 29.77, 3959.57, -3155.33, 29.82, 3957.75, -3155.46, 29.82, 3959.57]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3165.46, 27.86, 3961.75, -3165.52, 27.86, 3961.75, -3165.63, 27.1, 3964.23],
        [-3158.36, 27.1, 3964.73, -3159.11, 27.1, 3964.68, -3158.59, 26.09, 3968.03],
        [-3158.59, 26.09, 3968.03, -3159.11, 27.1, 3964.68, -3165.92, 26.09, 3967.53],
        [-3159.11, 27.1, 3964.68, -3164.94, 27.1, 3964.28, -3165.92, 26.09, 3967.53],
        [-3164.94, 27.1, 3964.28, -3165.63, 27.1, 3964.23, -3165.92, 26.09, 3967.53],
        [-3165.63, 27.1, 3964.23, -3165.52, 27.86, 3961.75, -3165.92, 26.09, 3967.53]
      ]
    }],
    outline: [[-3165.63, 3964.23], [-3164.94, 3964.28], [-3165.12, 3966.83], [-3159.28, 3967.23], [-3159.11, 3964.68], [-3155.83, 3964.91], [-3155.33, 3957.75], [-3155.71, 3957.72], [-3155.45, 3954.01], [-3164.89, 3953.36]],
    doors: [
      { on: [[-3155.71, 3957.72], [-3155.45, 3954.01]], s: 1.86, w: 2.82, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3155.45, 3954.01], [-3164.89, 3953.36]], s: 4.73, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The house at Lärchenweg 2 (two storeys) under a dark saddle roof (batch 5 of 11/1729/975). No photograph shows it
    // (Mapillary has no views of the Lärchenweg; no web search for an unnamed building): cream render under a top storey
    // of larch, green shutters and a timber balcony are guessed.
    id: 'w128856401', name: 'the house at Lärchenweg 2',
    exclude: [{ x: -3150.7, z: 3741.4, r: 3 }],
    floor: 65.71, storey: 2.82, base: 64.66, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 71.35, colour: C.larch },
    parts: [
      { ring: [[-3149.47, 3747.84], [-3156.36, 3739.02], [-3151.32, 3735.09], [-3148.97, 3738.12], [-3149.63, 3738.63], [-3145.1, 3744.43]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3157.76, 74.27, 3738.85, -3154.07, 76.19, 3737.24, -3154.69, 76.19, 3736.45],
        [-3154.69, 76.19, 3736.45, -3154.07, 76.19, 3737.24, -3151.15, 74.05, 3733.69],
        [-3147.56, 74.05, 3738.28, -3151.15, 74.05, 3733.69, -3148.23, 74.45, 3738.8],
        [-3151.15, 74.05, 3733.69, -3154.07, 76.19, 3737.24, -3148.23, 74.45, 3738.8],
        [-3154.07, 76.19, 3737.24, -3147.19, 76.19, 3746.06, -3148.23, 74.45, 3738.8],
        [-3148.23, 74.45, 3738.8, -3147.19, 76.19, 3746.06, -3143.7, 74.45, 3744.6],
        [-3143.7, 74.45, 3744.6, -3147.19, 76.19, 3746.06, -3146.57, 76.19, 3746.85],
        [-3146.57, 76.19, 3746.85, -3147.19, 76.19, 3746.06, -3149.65, 74.27, 3749.25],
        [-3147.19, 76.19, 3746.06, -3154.07, 76.19, 3737.24, -3149.65, 74.27, 3749.25],
        [-3154.07, 76.19, 3737.24, -3157.76, 74.27, 3738.85, -3149.65, 74.27, 3749.25]
      ]
    }],
    outline: [[-3149.47, 3747.84], [-3156.36, 3739.02], [-3151.32, 3735.09], [-3148.97, 3738.12], [-3149.63, 3738.63], [-3145.1, 3744.43]],
    balconies: [
      { on: [[-3149.47, 3747.84], [-3145.1, 3744.43]], s0: 0.5, s1: 5, floors: [68.53, 71.35], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3151.32, 3735.09], [-3156.36, 3739.02]], s: 3.2, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3152.56, 3740.64, 77.09]]
  },
  {
    // The small stable of 1900 at Lärchenweg 2.1 (batch 8 of 11/1729/975). No photograph shows it (Mapillary has no views
    // of the Lärchenweg; no web search for an unnamed building): dark boards over a rubble foot and a door are guessed.
    id: 'w128856430', name: 'the stable at Lärchenweg 2.1',
    exclude: [{ x: -3150.5, z: 3763.4, r: 3 }],
    floor: 61.88, storey: 2.73, base: 60.83, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 64.61, colour: C.barn },
    winUpTo: 64.61,
    parts: [
      { ring: [[-3150.22, 3768.28], [-3145.59, 3763.32], [-3150.82, 3758.61], [-3155.37, 3763.63]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3147.75, 72.09, 3760.36, -3148.26, 72.09, 3760.91, -3144.52, 70.1, 3763.27],
        [-3144.52, 70.1, 3763.27, -3148.26, 72.09, 3760.91, -3150.17, 70.1, 3769.33],
        [-3148.26, 72.09, 3760.91, -3152.88, 72.09, 3765.87, -3150.17, 70.1, 3769.33],
        [-3150.17, 70.1, 3769.33, -3152.88, 72.09, 3765.87, -3153.4, 72.09, 3766.42],
        [-3153.4, 72.09, 3766.42, -3152.88, 72.09, 3765.87, -3156.43, 70.37, 3763.68],
        [-3156.43, 70.37, 3763.68, -3152.88, 72.09, 3765.87, -3150.87, 70.32, 3757.55],
        [-3152.88, 72.09, 3765.87, -3148.26, 72.09, 3760.91, -3150.87, 70.32, 3757.55],
        [-3148.26, 72.09, 3760.91, -3147.75, 72.09, 3760.36, -3150.87, 70.32, 3757.55]
      ]
    }],
    outline: [[-3150.22, 3768.28], [-3145.59, 3763.32], [-3150.82, 3758.61], [-3155.37, 3763.63]],
    doors: [
      { on: [[-3150.22, 3768.28], [-3145.59, 3763.32]], s: 3.39, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3145.59, 3763.32], [-3150.82, 3758.61]], s: 3.52, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The house of flats of 2006 at Lengmattastrasse 26 (three storeys) under a grey saddle roof (batch 1 of 11/1729/973).
    // No photograph shows it (Mapillary has no views of the Lengmattastrasse and the Chuchiweg; no web search for an
    // unnamed building): white render under a top storey of fresh larch, dark frames and balconies of larch are guessed.
    id: 'w128856436', name: 'the house at Lengmattastrasse 26',
    exclude: [{ x: -3146, z: 3978.9, r: 3 }],
    floor: 14.71, storey: 2.65, base: 13.66, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 25.31, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-3138.64, 3983.51], [-3140.52, 3972.25], [-3153.34, 3974.39], [-3151.45, 3985.65]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3147.08, 30.2, 3972.33, -3146.92, 30.2, 3973.32, -3139.7, 27.88, 3971.1],
        [-3139.7, 27.88, 3971.1, -3146.92, 30.2, 3973.32, -3137.49, 27.88, 3984.33],
        [-3146.92, 30.2, 3973.32, -3145.03, 30.2, 3984.58, -3137.49, 27.88, 3984.33],
        [-3137.49, 27.88, 3984.33, -3145.03, 30.2, 3984.58, -3144.87, 30.2, 3985.57],
        [-3144.87, 30.2, 3985.57, -3145.03, 30.2, 3984.58, -3152.28, 27.88, 3986.81],
        [-3145.03, 30.2, 3984.58, -3146.92, 30.2, 3973.32, -3152.28, 27.88, 3986.81],
        [-3152.28, 27.88, 3986.81, -3146.92, 30.2, 3973.32, -3154.49, 27.88, 3973.57],
        [-3146.92, 30.2, 3973.32, -3147.08, 30.2, 3972.33, -3154.49, 27.88, 3973.57]
      ]
    }],
    outline: [[-3138.64, 3983.51], [-3140.52, 3972.25], [-3153.34, 3974.39], [-3151.45, 3985.65]],
    balconies: [
      { on: [[-3138.64, 3983.51], [-3140.52, 3972.25]], s0: 0.5, s1: 7.5, floors: [17.36], depth: 1.6, rail: 'timberLight' },
      { on: [[-3138.64, 3983.51], [-3140.52, 3972.25]], s0: 0.5, s1: 10.75, floors: [20.01, 22.66, 25.31], depth: 1.6, rail: 'timberLight' },
      { on: [[-3151.45, 3985.65], [-3138.64, 3983.51]], s0: 0.5, s1: 12.25, floors: [17.36, 20.01, 22.66, 25.31], depth: 1.6, rail: 'timberLight' }
    ],
    doors: [
      { on: [[-3151.45, 3985.65], [-3138.64, 3983.51]], s: 6.49, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // The farmhouse at Lengmattastrasse 30 (two storeys) under a dark saddle roof (batch 0 of 11/1729/972). No photograph
    // shows it (Mapillary has no views of the Lengmattastrasse and the Chuchiweg; no web search for an unnamed building):
    // a Walser house is guessed: whitewashed stone under dark logs, green shutters, a carved balcony.
    id: 'w128856521', name: 'the house at Lengmattastrasse 30',
    exclude: [{ x: -3143, z: 4093.7, r: 3 }],
    floor: -3.98, storey: 2.65, base: -5.03, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 1.32, colour: C.logs },
    parts: [
      { ring: [[-3137.25, 4100.01], [-3138.52, 4095.06], [-3136.77, 4094.63], [-3139.3, 4085.14], [-3149.5, 4087.46], [-3146.14, 4102.33]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3142.02, 6.81, 4101.25, -3145.57, 6.81, 4086.56, -3150.7, 5.02, 4086.7],
        [-3150.7, 5.02, 4086.7, -3145.57, 6.81, 4086.56, -3145.81, 6.81, 4085.59],
        [-3145.81, 6.81, 4085.59, -3145.57, 6.81, 4086.56, -3138.58, 3.93, 4083.95],
        [-3135.55, 3.82, 4095.36, -3138.58, 3.93, 4083.95, -3137.3, 4.52, 4095.79],
        [-3138.58, 3.93, 4083.95, -3145.57, 6.81, 4086.56, -3137.3, 4.52, 4095.79],
        [-3145.57, 6.81, 4086.56, -3142.02, 6.81, 4101.25, -3137.3, 4.52, 4095.79],
        [-3137.3, 4.52, 4095.79, -3142.02, 6.81, 4101.25, -3136.03, 4.5, 4100.73],
        [-3136.03, 4.5, 4100.73, -3142.02, 6.81, 4101.25, -3141.78, 6.81, 4102.22],
        [-3141.78, 6.81, 4102.22, -3142.02, 6.81, 4101.25, -3146.89, 4.93, 4103.55],
        [-3142.02, 6.81, 4101.25, -3150.7, 5.02, 4086.7, -3146.89, 4.93, 4103.55]
      ]
    }],
    outline: [[-3137.25, 4100.01], [-3138.52, 4095.06], [-3136.77, 4094.63], [-3139.3, 4085.14], [-3149.5, 4087.46], [-3146.14, 4102.33]],
    balconies: [
      { on: [[-3137.25, 4100.01], [-3138.52, 4095.06]], s0: 0.5, s1: 4.5, floors: [-1.33, 1.32], depth: 1.1, rail: 'carved' },
      { on: [[-3136.77, 4094.63], [-3139.3, 4085.14]], s0: 0.5, s1: 4, floors: [-1.33], depth: 1.1, rail: 'carved' },
      { on: [[-3136.77, 4094.63], [-3139.3, 4085.14]], s0: 0.5, s1: 9.25, floors: [1.32], depth: 1.1, rail: 'carved' },
      { on: [[-3146.14, 4102.33], [-3137.25, 4100.01]], s0: 0.5, s1: 8.5, floors: [-1.33, 1.32], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3149.5, 4087.46], [-3146.14, 4102.33]], s: 7.62, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3145.27, 4091.62, 7.71]]
  },
  {
    // The barn of 1750 at Lengmattastrasse 30.1 under a dark saddle roof (batch 2 of 11/1729/972). No photograph shows it
    // (Mapillary has no views of the Lengmattastrasse and the Chuchiweg; no web search for an unnamed building): dark
    // boards over a rubble foot and a hay door are guessed.
    id: 'w128856506', name: 'the barn at Lengmattastrasse 30.1',
    exclude: [{ x: -3119, z: 4097.2, r: 3 }],
    floor: -4.98, storey: 3.3, base: -6.03, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -1.68, colour: C.barn },
    winUpTo: -1.68,
    parts: [
      { ring: [[-3113.86, 4099.45], [-3115.4, 4093.1], [-3121.68, 4094.63], [-3121.19, 4096.63], [-3124.03, 4097.32], [-3123.02, 4101.47]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3122.59, 3.22, 4094.08, -3118.08, 4.87, 4093.75, -3118.25, 4.87, 4093.02],
        [-3118.25, 4.87, 4093.02, -3118.08, 4.87, 4093.75, -3114.85, 3.21, 4092.2],
        [-3118.08, 4.87, 4093.75, -3116.55, 4.87, 4100.04, -3114.85, 3.21, 4092.2],
        [-3114.85, 3.21, 4092.2, -3116.55, 4.87, 4100.04, -3112.95, 3.21, 4100.02],
        [-3112.95, 3.21, 4100.02, -3116.55, 4.87, 4100.04, -3116.37, 4.87, 4100.77],
        [-3116.37, 4.87, 4100.77, -3116.55, 4.87, 4100.04, -3123.57, 2.14, 4102.36],
        [-3124.93, 2.14, 4096.77, -3123.57, 2.14, 4102.36, -3122.1, 3.22, 4096.08],
        [-3123.57, 2.14, 4102.36, -3116.55, 4.87, 4100.04, -3122.1, 3.22, 4096.08],
        [-3116.55, 4.87, 4100.04, -3118.08, 4.87, 4093.75, -3122.1, 3.22, 4096.08],
        [-3118.08, 4.87, 4093.75, -3122.59, 3.22, 4094.08, -3122.1, 3.22, 4096.08]
      ]
    }],
    outline: [[-3113.86, 4099.45], [-3115.4, 4093.1], [-3121.68, 4094.63], [-3121.19, 4096.63], [-3124.03, 4097.32], [-3123.02, 4101.47]],
    doors: [
      { on: [[-3124.03, 4097.32], [-3123.02, 4101.47]], s: 2.14, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3123.02, 4101.47], [-3113.86, 4099.45]], s: 4.69, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The big barn of 1900 at Lengmattastrasse 23.4, a garage in the register, under a dark saddle roof (batch 15 of
    // 11/1729/971). The survey's low roof on its north-east at the ground without walls (batches 0 and 9, over
    // w1530838208, a cellar dug into the slope) is taken out (see BURIED). No photograph shows it (Mapillary has no views
    // of the Lengmattastrasse and the Chuchiweg; no web search for an unnamed building): dark boards over a rubble foot, a
    // hay door and two garage doors in its foot are guessed.
    id: 'w128856496', name: 'the barn at Lengmattastrasse 23.4',
    exclude: [{ x: -3119.6, z: 4204.9, r: 3 }],
    floor: -20.88, storey: 3.01, base: -21.93, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -17.87, colour: C.barn },
    winUpTo: -17.87,
    parts: [
      { ring: [[-3127, 4213.7], [-3130.01, 4200.05], [-3112.28, 4196.15], [-3109.27, 4209.8]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3117.98, -7.35, 4212.49, -3118.14, -7.35, 4211.76, -3127.57, -11.4, 4214.6],
        [-3118.14, -7.35, 4211.76, -3121.15, -7.35, 4198.1, -3127.57, -11.4, 4214.6],
        [-3127.57, -11.4, 4214.6, -3121.15, -7.35, 4198.1, -3130.9, -11.4, 4199.48],
        [-3130.9, -11.4, 4199.48, -3121.15, -7.35, 4198.1, -3121.31, -7.35, 4197.37],
        [-3121.31, -7.35, 4197.37, -3121.15, -7.35, 4198.1, -3111.71, -11.84, 4195.25],
        [-3111.71, -11.84, 4195.25, -3121.15, -7.35, 4198.1, -3109.21, -11.84, 4206.61],
        [-3121.15, -7.35, 4198.1, -3118.14, -7.35, 4211.76, -3109.21, -11.84, 4206.61],
        [-3109.21, -11.84, 4206.61, -3118.14, -7.35, 4211.76, -3108.38, -11.84, 4210.37],
        [-3118.14, -7.35, 4211.76, -3117.98, -7.35, 4212.49, -3108.38, -11.84, 4210.37]
      ]
    }],
    outline: [[-3127, 4213.7], [-3130.01, 4200.05], [-3112.28, 4196.15], [-3109.27, 4209.8]],
    doors: [
      { on: [[-3112.28, 4196.15], [-3130.01, 4200.05]], s: 9.08, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3130.01, 4200.05], [-3127, 4213.7]], s: 3.49, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true },
      { on: [[-3130.01, 4200.05], [-3127, 4213.7]], s: 10.48, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true }
    ]
  },
  {
    // The barn of 1870 at Lengmattastrasse 30.2 under a dark saddle roof (batch 1 of 11/1729/972). No photograph shows it
    // (Mapillary has no views of the Lengmattastrasse and the Chuchiweg; no web search for an unnamed building): dark
    // boards over a rubble foot and a hay door are guessed.
    id: 'w128856465', name: 'the barn at Lengmattastrasse 30.2',
    exclude: [{ x: -3109.4, z: 4095.3, r: 3 }],
    floor: -4.67, storey: 2.66, base: -5.72, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -2.01, colour: C.barn },
    winUpTo: -2.01,
    parts: [
      { ring: [[-3105.34, 4097.48], [-3106.96, 4091.23], [-3113.57, 4092.94], [-3111.9, 4099.38]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3108.73, 5.12, 4098.47, -3110.37, 5.12, 4092.12, -3114.79, 3.24, 4092.22],
        [-3114.79, 3.24, 4092.22, -3110.37, 5.12, 4092.12, -3110.62, 5.12, 4091.15],
        [-3110.62, 5.12, 4091.15, -3110.37, 5.12, 4092.12, -3106.24, 3.35, 4090.01],
        [-3106.24, 3.35, 4090.01, -3110.37, 5.12, 4092.12, -3104.13, 3.35, 4098.17],
        [-3110.37, 5.12, 4092.12, -3108.73, 5.12, 4098.47, -3104.13, 3.35, 4098.17],
        [-3104.13, 3.35, 4098.17, -3108.73, 5.12, 4098.47, -3108.48, 5.12, 4099.43],
        [-3108.48, 5.12, 4099.43, -3108.73, 5.12, 4098.47, -3112.61, 3.24, 4100.63],
        [-3108.73, 5.12, 4098.47, -3114.79, 3.24, 4092.22, -3112.61, 3.24, 4100.63]
      ]
    }],
    outline: [[-3105.34, 4097.48], [-3106.96, 4091.23], [-3113.57, 4092.94], [-3111.9, 4099.38]],
    doors: [
      { on: [[-3111.9, 4099.38], [-3105.34, 4097.48]], s: 3.41, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The farmhouse at Lengmattastrasse 23 and 23.6 (Anbau in the register, 1850; two storeys) under dark saddle roofs:
    // the house (batch 5 of 11/1729/971) and its wing to the barn on the north (batch 14, the survey has few of its walls:
    // one outline under both roofs), lower annexes on the west and south (batches 7 and 3). No photograph shows it
    // (Mapillary has no views of the Lengmattastrasse and the Chuchiweg; no web search for an unnamed building): a Walser
    // house is guessed: whitewashed stone under dark logs, green shutters, a carved balcony.
    id: 'w128856380', name: 'the farmhouse at Lengmattastrasse 23',
    exclude: [{ x: -3113.3, z: 4213.1, r: 3 }, { x: -3111.3, z: 4220.9, r: 3 }, { x: -3122.7, z: 4217.3, r: 3 }, { x: -3107.8, z: 4226.2, r: 3 }],
    floor: -21.71, storey: 2.79, base: -22.76, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -16.13, colour: C.logs },
    parts: [
      { ring: [[-3121.66, 4212.53], [-3109.5, 4209.85], [-3108.36, 4213.93], [-3105.5, 4213.3], [-3105.09, 4215.16], [-3104.7, 4215.07], [-3102.69, 4224.23], [-3113.62, 4226.64], [-3113.99, 4224.98], [-3117.5, 4225.75], [-3119.08, 4218.58], [-3120.27, 4218.84]], roof: 0 },
      { ring: [[-3121.15, 4214.88], [-3123.62, 4215.43], [-3123.59, 4215.6], [-3125.9, 4216.11], [-3125.13, 4219.63], [-3120.33, 4218.58]], roof: 1 },
      { ring: [[-3114.08, 4225], [-3112.68, 4231.36], [-3101.65, 4228.93], [-3102.69, 4224.23]], roof: 2 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3114.47, -8.75, 4216.45, -3107.63, -12, 4213.77, -3114.65, -8.75, 4215.61],
        [-3118.27, -9.92, 4211.79, -3114.65, -8.75, 4215.61, -3118.16, -9.88, 4211.76],
        [-3118.16, -9.88, 4211.76, -3114.65, -8.75, 4215.61, -3115.62, -8.75, 4211.2],
        [-3115.62, -8.75, 4211.2, -3114.65, -8.75, 4215.61, -3109.27, -11.67, 4209.8],
        [-3109.94, -11.67, 4206.77, -3109.78, -11.67, 4207.5, -3109.21, -12, 4206.61],
        [-3109.21, -12, 4206.61, -3109.78, -11.67, 4207.5, -3108.38, -12, 4210.37],
        [-3109.78, -11.67, 4207.5, -3109.27, -11.67, 4209.8, -3108.38, -12, 4210.37],
        [-3108.38, -12, 4210.37, -3109.27, -11.67, 4209.8, -3107.79, -12, 4213.04],
        [-3109.27, -11.67, 4209.8, -3114.65, -8.75, 4215.61, -3107.79, -12, 4213.04],
        [-3114.65, -8.75, 4215.61, -3107.63, -12, 4213.77, -3107.79, -12, 4213.04],
        [-3107.79, -12, 4213.04, -3107.63, -12, 4213.77, -3104.92, -13.32, 4212.41],
        [-3104.47, -13.16, 4216.13, -3104.12, -13.32, 4216.06, -3104.7, -13.16, 4215.07],
        [-3104.12, -13.32, 4216.06, -3104.92, -13.32, 4212.41, -3104.7, -13.16, 4215.07],
        [-3104.7, -13.16, 4215.07, -3104.92, -13.32, 4212.41, -3105.09, -12.98, 4215.16],
        [-3104.92, -13.32, 4212.41, -3107.63, -12, 4213.77, -3105.09, -12.98, 4215.16],
        [-3105.09, -12.98, 4215.16, -3107.63, -12, 4213.77, -3107.22, -12, 4215.63],
        [-3107.63, -12, 4213.77, -3114.47, -8.75, 4216.45, -3107.22, -12, 4215.63],
        [-3107.22, -12, 4215.63, -3114.47, -8.75, 4216.45, -3114.3, -8.75, 4217.18],
        [-3114.23, -8.75, 4217.51, -3114.3, -8.75, 4217.18, -3119.08, -10.9, 4218.58],
        [-3114.3, -8.75, 4217.18, -3114.47, -8.75, 4216.45, -3119.08, -10.9, 4218.58],
        [-3114.47, -8.75, 4216.45, -3114.65, -8.75, 4215.61, -3119.08, -10.9, 4218.58],
        [-3114.65, -8.75, 4215.61, -3118.27, -9.92, 4211.79, -3119.08, -10.9, 4218.58],
        [-3118.27, -9.92, 4211.79, -3121.66, -11.42, 4212.53, -3119.08, -10.9, 4218.58],
        [-3119.08, -10.9, 4218.58, -3121.66, -11.42, 4212.53, -3120.27, -11.42, 4218.84],
        [-3121.66, -11.42, 4212.53, -3122.39, -11.75, 4212.69, -3120.27, -11.42, 4218.84],
        [-3122.39, -11.75, 4212.69, -3120.84, -11.75, 4219.74, -3120.27, -11.42, 4218.84],
        [-3120.84, -11.75, 4219.74, -3118.92, -10.9, 4219.31, -3120.27, -11.42, 4218.84],
        [-3120.27, -11.42, 4218.84, -3118.92, -10.9, 4219.31, -3119.08, -10.9, 4218.58],
        [-3119.08, -11.31, 4218.58, -3118.92, -11.31, 4219.31, -3114.23, -9.17, 4217.51],
        [-3111.55, -8.84, 4226.18, -3113.57, -8.84, 4217.02, -3114.23, -9.17, 4217.51],
        [-3114.23, -9.17, 4217.51, -3113.57, -8.84, 4217.02, -3114.3, -9.17, 4217.18],
        [-3114.3, -9.17, 4217.18, -3113.57, -8.84, 4217.02, -3114.47, -9.16, 4216.45],
        [-3114.47, -9.16, 4216.45, -3113.57, -8.84, 4217.02, -3113.73, -8.84, 4216.29],
        [-3113.73, -8.84, 4216.29, -3113.57, -8.84, 4217.02, -3104.13, -13.15, 4214.18],
        [-3113.57, -8.84, 4217.02, -3111.55, -8.84, 4226.18, -3104.13, -13.15, 4214.18],
        [-3104.13, -13.15, 4214.18, -3111.55, -8.84, 4226.18, -3101.79, -13.15, 4224.8],
        [-3101.79, -13.15, 4224.8, -3111.55, -8.84, 4226.18, -3111.39, -8.84, 4226.91],
        [-3111.39, -8.84, 4226.91, -3111.55, -8.84, 4226.18, -3114.19, -10.08, 4227.53],
        [-3114.19, -10.08, 4227.53, -3111.55, -8.84, 4226.18, -3114.56, -10.08, 4225.87],
        [-3111.55, -8.84, 4226.18, -3114.23, -9.17, 4217.51, -3114.56, -10.08, 4225.87],
        [-3114.23, -9.17, 4217.51, -3118.92, -11.31, 4219.31, -3114.56, -10.08, 4225.87],
        [-3114.56, -10.08, 4225.87, -3118.92, -11.31, 4219.31, -3118.07, -11.63, 4226.65],
        [-3118.07, -11.63, 4226.65, -3118.92, -11.31, 4219.31, -3119.65, -11.63, 4219.48]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3121.14, -14.7, 4214.88, -3124.07, -15.53, 4215.71, -3120.33, -14.7, 4218.58],
        [-3124.07, -15.53, 4215.71, -3123.3, -15.53, 4219.23, -3120.33, -14.7, 4218.58],
        [-3120.33, -14.7, 4218.58, -3123.3, -15.53, 4219.23, -3120.27, -14.7, 4218.84],
        [-3119.08, -14.36, 4218.58, -3120.27, -14.7, 4218.84, -3119.03, -14.36, 4218.81],
        [-3119.03, -14.36, 4218.81, -3120.27, -14.7, 4218.84, -3123.19, -15.53, 4219.72],
        [-3120.27, -14.7, 4218.84, -3123.3, -15.53, 4219.23, -3123.19, -15.53, 4219.72],
        [-3123.19, -15.53, 4219.72, -3123.3, -15.53, 4219.23, -3125.51, -17.21, 4220.23],
        [-3125.51, -17.21, 4220.23, -3123.3, -15.53, 4219.23, -3126.5, -17.21, 4215.73],
        [-3123.3, -15.53, 4219.23, -3124.07, -15.53, 4215.71, -3126.5, -17.21, 4215.73],
        [-3126.5, -17.21, 4215.73, -3124.07, -15.53, 4215.71, -3124.18, -15.53, 4215.22],
        [-3124.07, -15.53, 4215.71, -3121.14, -14.7, 4214.88, -3124.18, -15.53, 4215.22],
        [-3121.14, -14.7, 4214.88, -3121.25, -14.7, 4214.39, -3124.18, -15.53, 4215.22],
        [-3124.18, -15.53, 4215.22, -3121.25, -14.7, 4214.39, -3124.22, -15.53, 4215.04]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3113.99, -13.28, 4224.98, -3114.08, -13.32, 4225, -3113.62, -13.28, 4226.64],
        [-3114.08, -13.32, 4225, -3114.82, -13.66, 4225.16, -3113.62, -13.28, 4226.64],
        [-3113.62, -13.28, 4226.64, -3107.15, -10.79, 4230.14, -3108.18, -10.79, 4225.44],
        [-3108.18, -10.79, 4225.44, -3107.15, -10.79, 4230.14, -3102.69, -13.45, 4224.23],
        [-3103.54, -13.45, 4220.34, -3102.69, -13.45, 4224.23, -3102.81, -13.81, 4220.18],
        [-3102.81, -13.81, 4220.18, -3102.69, -13.45, 4224.23, -3100.76, -13.81, 4229.5],
        [-3102.69, -13.45, 4224.23, -3107.15, -10.79, 4230.14, -3100.76, -13.81, 4229.5],
        [-3100.76, -13.81, 4229.5, -3107.15, -10.79, 4230.14, -3106.99, -10.79, 4230.87],
        [-3106.99, -10.79, 4230.87, -3107.15, -10.79, 4230.14, -3113.26, -13.66, 4232.25],
        [-3107.15, -10.79, 4230.14, -3113.62, -13.28, 4226.64, -3113.26, -13.66, 4232.25],
        [-3113.62, -13.28, 4226.64, -3114.82, -13.66, 4225.16, -3113.26, -13.66, 4232.25]
      ]
    }],
    outline: [[-3120.27, 4218.84], [-3119.08, 4218.58], [-3117.5, 4225.75], [-3114.08, 4225], [-3112.68, 4231.36], [-3101.65, 4228.93], [-3104.7, 4215.07], [-3105.09, 4215.16], [-3105.5, 4213.3], [-3108.36, 4213.93], [-3109.5, 4209.85], [-3121.66, 4212.53], [-3121.14, 4214.88], [-3123.62, 4215.43], [-3123.59, 4215.6], [-3125.9, 4216.11], [-3125.13, 4219.63], [-3120.33, 4218.58]],
    balconies: [
      { on: [[-3102.69, 4224.23], [-3104.7, 4215.07]], s0: 0.5, s1: 8.75, floors: [-18.92, -16.13], depth: 1.1, rail: 'carved' },
      { on: [[-3108.36, 4213.93], [-3109.5, 4209.85]], s0: 0.5, s1: 3.5, floors: [-16.13], depth: 1.1, rail: 'carved' },
      { on: [[-3125.13, 4219.63], [-3120.33, 4218.58]], s0: 0.75, s1: 4.25, floors: [-18.92], depth: 1.1, rail: 'carved' },
      { on: [[-3112.68, 4231.36], [-3101.65, 4228.93]], s0: 0.5, s1: 10.75, floors: [-18.92, -16.13], depth: 1.1, rail: 'carved' },
      { on: [[-3101.65, 4228.93], [-3102.69, 4224.23]], s0: 0.5, s1: 4.25, floors: [-18.92, -16.13], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3109.5, 4209.85], [-3121.66, 4212.53]], s: 6.23, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3116.01, 4213.6, -7.85]]
  },
  {
    // The small store of 1900 at Lengmattastrasse 23.3 (Spiicher, Hütte; batch 1 of 11/1729/970) under a dark saddle roof.
    // No photograph shows it (Mapillary has no views of the Lengmattastrasse and the Chuchiweg; no web search for an
    // unnamed building): logs on a stone foot and a door are guessed.
    id: 'w128856423', name: 'the store at Lengmattastrasse 23.3',
    exclude: [{ x: -3103.3, z: 4254, r: 3 }],
    floor: -24.82, storey: 3.3, base: -25.87, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -21.52, colour: C.logs },
    winUpTo: -21.52,
    parts: [
      { ring: [[-3104.92, 4257.07], [-3100.36, 4255.95], [-3101.55, 4251.07], [-3106.27, 4252.22]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3105.58, -16.61, 4254.68, -3100.95, -16.61, 4253.54, -3100.45, -17.82, 4249.25],
        [-3100.45, -17.82, 4249.25, -3100.95, -16.61, 4253.54, -3099.49, -16.61, 4253.19],
        [-3099.49, -16.61, 4253.19, -3100.95, -16.61, 4253.54, -3098.54, -17.79, 4257.05],
        [-3098.54, -17.79, 4257.05, -3100.95, -16.61, 4253.54, -3105.97, -17.79, 4258.87],
        [-3100.95, -16.61, 4253.54, -3105.58, -16.61, 4254.68, -3105.97, -17.79, 4258.87],
        [-3105.97, -17.79, 4258.87, -3105.58, -16.61, 4254.68, -3107.04, -16.61, 4255.04],
        [-3107.04, -16.61, 4255.04, -3105.58, -16.61, 4254.68, -3108.12, -17.82, 4251.13],
        [-3105.58, -16.61, 4254.68, -3100.45, -17.82, 4249.25, -3108.12, -17.82, 4251.13]
      ]
    }],
    outline: [[-3104.92, 4257.07], [-3100.36, 4255.95], [-3101.55, 4251.07], [-3106.27, 4252.22]],
    doors: [
      { on: [[-3101.55, 4251.07], [-3106.27, 4252.22]], s: 2.43, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The house at Lärchenweg 1 (three storeys) under a dark saddle roof (batch 2 of 11/1729/975) and its wing to the lane
    // on the north (batch 10), which OpenStreetMap draws apart (w1530838216, the same address); the survey's slab at the
    // ground before the wing (batches 0 and 12, a forecourt over a cellar) is built as a paved terrace. No photograph
    // shows it (Mapillary has no views of the Lärchenweg; no web search for an unnamed building): white render under a top
    // storey of dark logs, brown shutters and timber balconies are guessed.
    id: 'w128856400', name: 'the house at Lärchenweg 1',
    exclude: [{ x: -3090.9, z: 3798, r: 3 }, { x: -3088.3, z: 3806, r: 3 }, { x: -3092.9, z: 3793, r: 3 }],
    floor: 47.43, storey: 3.2, base: 46.38, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1530838216'],
    timber: { from: 53.83, colour: C.logs },
    parts: [
      { ring: [[-3083.97, 3800.62], [-3084.85, 3800.91], [-3086.09, 3797.17], [-3094.74, 3800.04], [-3093.52, 3803.79], [-3094.89, 3804.24], [-3097.82, 3795.42], [-3086.9, 3791.8]], roof: 0 },
      { ring: [[-3086.09, 3797.17], [-3081.48, 3811.06], [-3090.2, 3813.95], [-3094.74, 3800.04]], roof: 1 },
      { ring: [[-3097.16, 3797.41], [-3098.96, 3791.98], [-3088.68, 3788.57], [-3086.81, 3794.18]], top: 53.28, deck: true }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3084.85, 60.23, 3800.91, -3083.97, 60.22, 3800.62, -3086.09, 60.23, 3797.17],
        [-3093.52, 60.33, 3803.79, -3094.74, 60.33, 3800.04, -3094.89, 60.34, 3804.24],
        [-3094.89, 60.34, 3804.24, -3094.74, 60.33, 3800.04, -3097.82, 60.34, 3795.42],
        [-3097.82, 60.34, 3795.42, -3094.74, 60.33, 3800.04, -3086.9, 60.22, 3791.8],
        [-3094.74, 60.33, 3800.04, -3086.09, 60.23, 3797.17, -3086.9, 60.22, 3791.8],
        [-3086.09, 60.23, 3797.17, -3083.97, 60.22, 3800.62, -3086.9, 60.22, 3791.8]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3090.77, 59.87, 3797.94, -3090.54, 59.87, 3798.65, -3085.44, 56.88, 3796.17],
        [-3090.54, 59.87, 3798.65, -3085.93, 59.87, 3812.53, -3085.44, 56.88, 3796.17],
        [-3085.44, 56.88, 3796.17, -3085.93, 59.87, 3812.53, -3080.07, 56.88, 3812.35],
        [-3080.07, 56.88, 3812.35, -3085.93, 59.87, 3812.53, -3085.4, 59.87, 3814.12],
        [-3085.4, 59.87, 3814.12, -3085.93, 59.87, 3812.53, -3090.99, 57.4, 3815.97],
        [-3090.99, 57.4, 3815.97, -3085.93, 59.87, 3812.53, -3092.91, 57.4, 3810.19],
        [-3094.74, 56.6, 3810.8, -3092.91, 57.4, 3810.19, -3096.49, 56.6, 3805.52],
        [-3096.49, 56.6, 3805.52, -3092.91, 57.4, 3810.19, -3094.69, 57.4, 3804.84],
        [-3092.91, 57.4, 3810.19, -3085.93, 59.87, 3812.53, -3094.69, 57.4, 3804.84],
        [-3085.93, 59.87, 3812.53, -3090.54, 59.87, 3798.65, -3094.69, 57.4, 3804.84],
        [-3094.69, 57.4, 3804.84, -3090.54, 59.87, 3798.65, -3096.36, 57.4, 3799.79],
        [-3090.54, 59.87, 3798.65, -3090.77, 59.87, 3797.94, -3096.36, 57.4, 3799.79]
      ]
    }],
    outline: [[-3093.52, 3803.79], [-3090.2, 3813.95], [-3081.48, 3811.06], [-3084.85, 3800.91], [-3083.97, 3800.62], [-3086.9, 3791.8], [-3097.82, 3795.42], [-3094.89, 3804.24]],
    balconies: [
      { on: [[-3083.97, 3800.62], [-3086.9, 3791.8]], s0: 0.5, s1: 8.75, floors: [53.83, 57.03], depth: 1.3, rail: 'timber' },
      { on: [[-3090.2, 3813.95], [-3081.48, 3811.06]], s0: 0.5, s1: 8.5, floors: [50.63, 53.83], depth: 1.3, rail: 'timber' },
      { on: [[-3081.48, 3811.06], [-3086.09, 3797.17]], s0: 0.5, s1: 7.25, floors: [50.63], depth: 1.3, rail: 'timber' },
      { on: [[-3081.48, 3811.06], [-3086.09, 3797.17]], s0: 0.5, s1: 10.5, floors: [53.83], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3086.9, 3791.8], [-3097.82, 3795.42]], s: 5.75, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3089.74, 3803.89, 60.77]]
  },
  {
    // The shed of 1870 at Lengmattastrasse 24.2 (Remise; batch 0 of 11/1729/974) on the slope under a dark saddle roof. No
    // photograph shows it (Mapillary has no views of the Lärchenweg; no web search for an unnamed building): dark boards
    // over a rubble foot and a wide door are guessed.
    id: 'w128856420', name: 'the shed at Lengmattastrasse 24.2',
    exclude: [{ x: -3085.8, z: 3881.7, r: 3 }],
    floor: 32, storey: 3.28, base: 30.95, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 35.28, colour: C.barn },
    winUpTo: 35.28,
    parts: [
      { ring: [[-3081.26, 3886.19], [-3082.76, 3876.07], [-3090.3, 3877.19], [-3088.8, 3887.31]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3086.67, 43.76, 3876.15, -3086.6, 43.76, 3876.64, -3082.34, 41.99, 3875.5],
        [-3082.34, 41.99, 3875.5, -3086.6, 43.76, 3876.64, -3080.69, 41.99, 3886.61],
        [-3086.6, 43.76, 3876.64, -3085.09, 43.76, 3886.76, -3080.69, 41.99, 3886.61],
        [-3080.69, 41.99, 3886.61, -3085.09, 43.76, 3886.76, -3085.02, 43.76, 3887.25],
        [-3085.02, 43.76, 3887.25, -3085.09, 43.76, 3886.76, -3089.22, 42.13, 3887.88],
        [-3085.09, 43.76, 3886.76, -3086.6, 43.76, 3876.64, -3089.22, 42.13, 3887.88],
        [-3089.22, 42.13, 3887.88, -3086.6, 43.76, 3876.64, -3090.87, 42.13, 3876.77],
        [-3086.6, 43.76, 3876.64, -3086.67, 43.76, 3876.15, -3090.87, 42.13, 3876.77]
      ]
    }],
    outline: [[-3081.26, 3886.19], [-3082.76, 3876.07], [-3090.3, 3877.19], [-3088.8, 3887.31]],
    doors: [
      { on: [[-3082.76, 3876.07], [-3090.3, 3877.19]], s: 3.81, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3081.26, 3886.19], [-3082.76, 3876.07]], s: 5.12, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The stable with an annex of 1922 at Lärchenweg 1.1 (Stall mit Anbau; two storeys) under a dark saddle roof (batch 7
    // of 11/1729/975), the round silo of 3.4 m by its north-west corner (batch 3, 11.7 m high, which OpenStreetMap lacks);
    // the survey's slab at the ground east of it (batches 1 and 4, a dung pit's cover) is taken out with it. No photograph
    // shows it (Mapillary has no views of the Lärchenweg; no web search for an unnamed building): dark boards over a
    // rubble foot, hay doors and a silo of pale concrete are guessed.
    id: 'w128856469', name: 'the stable at Lärchenweg 1.1 and its silo',
    exclude: [{ x: -3074.5, z: 3783.3, r: 3 }, { x: -3082.4, z: 3786.6, r: 3 }, { x: -3069.5, z: 3789, r: 3 }],
    floor: 49.64, storey: 2.88, base: 48.59, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 52.52, colour: C.barn },
    winUpTo: 52.52,
    parts: [
      { ring: [[-3084.08, 3780.42], [-3075.56, 3773.45], [-3064.95, 3786.29], [-3073.53, 3793.31]], roof: 0 },
      { ring: [[-3081.87, 3785.02], [-3081.02, 3785.64], [-3080.69, 3786.64], [-3081.02, 3787.64], [-3081.87, 3788.26], [-3082.93, 3788.26], [-3083.78, 3787.64], [-3084.11, 3786.64], [-3083.78, 3785.64], [-3082.93, 3785.02]], top: 63.73, closed: true, colour: C.concrete, timber: 'none' }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3067.89, 61.4, 3782.75, -3071.49, 59.55, 3778.42, -3076.45, 61.4, 3789.75],
        [-3076.45, 61.4, 3789.75, -3071.49, 59.55, 3778.42, -3080.01, 59.55, 3785.4],
        [-3071.49, 59.55, 3778.42, -3067.89, 61.4, 3782.75, -3071.1, 59.55, 3778.11],
        [-3071.1, 59.55, 3778.11, -3067.89, 61.4, 3782.75, -3067.51, 61.4, 3782.43],
        [-3067.51, 61.4, 3782.43, -3067.89, 61.4, 3782.75, -3064.24, 59.55, 3786.35],
        [-3064.24, 59.55, 3786.35, -3067.89, 61.4, 3782.75, -3073.6, 59.55, 3794.02],
        [-3067.89, 61.4, 3782.75, -3076.45, 61.4, 3789.75, -3073.6, 59.55, 3794.02],
        [-3073.6, 59.55, 3794.02, -3076.45, 61.4, 3789.75, -3076.84, 61.4, 3790.07],
        [-3076.84, 61.4, 3790.07, -3076.45, 61.4, 3789.75, -3080.4, 59.55, 3785.72],
        [-3076.45, 61.4, 3789.75, -3080.01, 59.55, 3785.4, -3080.4, 59.55, 3785.72],
        [-3080.01, 59.55, 3785.4, -3071.49, 59.55, 3778.42, -3075.49, 58.56, 3772.74],
        [-3075.49, 58.56, 3772.74, -3071.49, 59.55, 3778.42, -3071.1, 59.55, 3778.11],
        [-3080.4, 59.55, 3785.72, -3080.01, 59.55, 3785.4, -3084.79, 58.56, 3780.35],
        [-3080.01, 59.55, 3785.4, -3075.49, 58.56, 3772.74, -3084.79, 58.56, 3780.35]
      ]
    }],
    outline: [[-3073.53, 3793.31], [-3064.95, 3786.29], [-3075.56, 3773.45], [-3084.08, 3780.42]],
    more: [{ id: 'w128856469', ring: [[-3082.93, 3785.02], [-3083.78, 3785.64], [-3084.11, 3786.64], [-3083.78, 3787.64], [-3082.93, 3788.26], [-3081.87, 3788.26], [-3081.02, 3787.64], [-3080.69, 3786.64], [-3081.02, 3785.64], [-3081.87, 3785.02]] }],
    doors: [
      { on: [[-3075.56, 3773.45], [-3084.08, 3780.42]], s: 5.5, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3084.08, 3780.42], [-3073.53, 3793.31]], s: 8.33, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The house Soppen of 1963 at Lengmattastrasse 21 (two storeys) under a dark saddle roof (batch 8 of 11/1729/971). No
    // photograph shows it (Mapillary has no views of the Lengmattastrasse and the Chuchiweg; no web search for an unnamed
    // building): white render under a top storey of dark logs, green shutters and timber balconies are guessed.
    id: 'w128856504', name: 'the house Soppen at Lengmattastrasse 21',
    exclude: [{ x: -3062.8, z: 4206.7, r: 3 }],
    floor: -21.76, storey: 2.9, base: -22.81, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -18.86, colour: C.logs },
    parts: [
      { ring: [[-3056.74, 4199.02], [-3073.07, 4204.92], [-3070.55, 4211.9], [-3061.6, 4208.66], [-3057.36, 4214.11], [-3052.44, 4210.94]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3071.65, -13.37, 4208.85, -3055.32, -13.37, 4202.95, -3056.29, -14.7, 4198.06],
        [-3056.29, -14.7, 4198.06, -3055.32, -13.37, 4202.95, -3054.62, -13.37, 4202.7],
        [-3054.62, -13.37, 4202.7, -3055.32, -13.37, 4202.95, -3051.53, -15.44, 4211.24],
        [-3057.53, -15.8, 4215.12, -3051.53, -15.44, 4211.24, -3061.86, -14.28, 4209.55],
        [-3051.53, -15.44, 4211.24, -3055.32, -13.37, 4202.95, -3061.86, -14.28, 4209.55],
        [-3055.32, -13.37, 4202.95, -3071.65, -13.37, 4208.85, -3061.86, -14.28, 4209.55],
        [-3061.86, -14.28, 4209.55, -3071.65, -13.37, 4208.85, -3071, -14.28, 4212.86],
        [-3071, -14.28, 4212.86, -3071.65, -13.37, 4208.85, -3072.36, -13.37, 4209.11],
        [-3072.36, -13.37, 4209.11, -3071.65, -13.37, 4208.85, -3074.03, -14.7, 4204.48],
        [-3071.65, -13.37, 4208.85, -3056.29, -14.7, 4198.06, -3074.03, -14.7, 4204.48]
      ]
    }],
    outline: [[-3056.74, 4199.02], [-3073.07, 4204.92], [-3070.55, 4211.9], [-3061.6, 4208.66], [-3057.36, 4214.11], [-3052.44, 4210.94]],
    balconies: [
      { on: [[-3070.55, 4211.9], [-3061.6, 4208.66]], s0: 0.5, s1: 9, floors: [-18.86], depth: 1.3, rail: 'timber' },
      { on: [[-3057.36, 4214.11], [-3052.44, 4210.94]], s0: 0.5, s1: 5.25, floors: [-18.86], depth: 1.3, rail: 'timber' },
      { on: [[-3052.44, 4210.94], [-3056.74, 4199.02]], s0: 0.5, s1: 8, floors: [-18.86], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3056.74, 4199.02], [-3073.07, 4204.92]], s: 8.68, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3061.13, 4204.1, -12.47]]
  },
  {
    // The small stable of 1840 at Lengmattastrasse 24.5 (batch 3 of 11/1729/973). No photograph shows it (Mapillary has no
    // views of the Lengmattastrasse and the Chuchiweg; no web search for an unnamed building): dark boards over a rubble
    // foot and a door are guessed.
    id: 'w128856481', name: 'the stable at Lengmattastrasse 24.5',
    exclude: [{ x: -3055, z: 3986, r: 3 }],
    floor: 10.34, storey: 2.78, base: 9.29, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 13.12, colour: C.barn },
    winUpTo: 13.12,
    parts: [
      { ring: [[-3056.69, 3989.54], [-3051.7, 3987.96], [-3053.41, 3982.54], [-3058.41, 3984.12]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3057.55, 20.03, 3986.83, -3052.56, 20.03, 3985.26, -3052.76, 18.7, 3981.29],
        [-3052.76, 18.7, 3981.29, -3052.56, 20.03, 3985.26, -3051.6, 20.03, 3984.95],
        [-3051.6, 20.03, 3984.95, -3052.56, 20.03, 3985.26, -3050.45, 18.7, 3988.61],
        [-3052.56, 20.03, 3985.26, -3057.55, 20.03, 3986.83, -3050.45, 18.7, 3988.61],
        [-3050.45, 18.7, 3988.61, -3057.55, 20.03, 3986.83, -3057.35, 18.7, 3990.79],
        [-3057.35, 18.7, 3990.79, -3057.55, 20.03, 3986.83, -3058.5, 20.03, 3987.13],
        [-3058.5, 20.03, 3987.13, -3057.55, 20.03, 3986.83, -3059.66, 18.7, 3983.47],
        [-3057.55, 20.03, 3986.83, -3052.76, 18.7, 3981.29, -3059.66, 18.7, 3983.47]
      ]
    }],
    outline: [[-3056.69, 3989.54], [-3051.7, 3987.96], [-3053.41, 3982.54], [-3058.41, 3984.12]],
    doors: [
      { on: [[-3056.69, 3989.54], [-3051.7, 3987.96]], s: 2.62, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The house of flats of 1982 at Lengmattastrasse 24 (two storeys and the roof) under a dark saddle roof (batch 2 of
    // 11/1729/973), the small building OpenStreetMap draws on its east (w1530838205) inside its outline: its walls are the
    // house's. No photograph shows it (Mapillary has no views of the Lengmattastrasse and the Chuchiweg; no web search for
    // an unnamed building): cream render under a top storey of larch, brown shutters and timber balconies are guessed.
    id: 'w128856415', name: 'the house of flats at Lengmattastrasse 24',
    exclude: [{ x: -3049.4, z: 4018.3, r: 3 }],
    floor: 4.95, storey: 2.7, base: 3.9, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1530838205'],
    timber: { from: 10.35, colour: C.larch },
    parts: [
      { ring: [[-3056.28, 4012.02], [-3048.23, 4009.58], [-3047.66, 4011.45], [-3046.83, 4011.16], [-3042.69, 4024.36], [-3051.97, 4027.17], [-3055.86, 4014.32], [-3055.6, 4014.23]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3055.82, 14.1, 4013.53, -3055.89, 13.99, 4013.28, -3056.78, 14.1, 4013.82],
        [-3056.78, 14.1, 4013.82, -3055.89, 13.99, 4013.28, -3057.52, 12.99, 4011.35],
        [-3055.89, 13.99, 4013.28, -3047.95, 13.83, 4010.49, -3057.52, 12.99, 4011.35],
        [-3057.52, 12.99, 4011.35, -3047.95, 13.83, 4010.49, -3047.56, 13, 4008.33],
        [-3047.56, 13, 4008.33, -3047.95, 13.83, 4010.49, -3046.82, 14.08, 4010.77],
        [-3047.95, 13.83, 4010.49, -3047.91, 13.89, 4010.62, -3046.82, 14.08, 4010.77],
        [-3047.91, 13.89, 4010.62, -3047.78, 14.09, 4011.06, -3046.82, 14.08, 4010.77],
        [-3055.89, 14.56, 4013.28, -3047.54, 16.53, 4025.83, -3051.78, 16.53, 4011.84],
        [-3051.78, 16.53, 4011.84, -3047.54, 16.53, 4025.83, -3047.95, 14.54, 4010.49],
        [-3046.18, 13.62, 4009.87, -3047.95, 14.54, 4010.49, -3041.43, 13.55, 4025.02],
        [-3047.95, 14.54, 4010.49, -3047.54, 16.53, 4025.83, -3041.43, 13.55, 4025.02],
        [-3041.43, 13.55, 4025.02, -3047.54, 16.53, 4025.83, -3047.25, 16.53, 4026.78],
        [-3047.25, 16.53, 4026.78, -3047.54, 16.53, 4025.83, -3052.63, 13.99, 4028.42],
        [-3047.54, 16.53, 4025.83, -3055.89, 14.56, 4013.28, -3052.63, 13.99, 4028.42],
        [-3055.89, 14.56, 4013.28, -3057.1, 13.99, 4013.7, -3052.63, 13.99, 4028.42]
      ]
    }],
    steps: [
      [-3047.95, 13.83, 4010.49, -3055.89, 13.99, 4013.28, -3051.78, 16.53, 4011.83],
      [-3051.78, 16.53, 4011.83, -3055.89, 13.99, 4013.28, -3055.89, 14.56, 4013.28],
      [-3047.95, 13.83, 4010.49, -3051.78, 16.53, 4011.83, -3047.95, 14.54, 4010.49]
    ],
    outline: [[-3056.28, 4012.02], [-3048.23, 4009.58], [-3047.66, 4011.45], [-3046.83, 4011.16], [-3042.69, 4024.36], [-3051.97, 4027.17], [-3055.86, 4014.32], [-3055.6, 4014.23]],
    balconies: [
      { on: [[-3051.97, 4027.17], [-3042.69, 4024.36]], s0: 0.5, s1: 9, floors: [7.65, 10.35], depth: 1.3, rail: 'timber' },
      { on: [[-3051.97, 4027.17], [-3042.69, 4024.36]], s0: 2.5, s1: 6.5, floors: [13.05], depth: 1.3, rail: 'timber' },
      { on: [[-3042.69, 4024.36], [-3046.83, 4011.16]], s0: 0.5, s1: 13.25, floors: [7.65, 10.35], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3042.69, 4024.36], [-3046.83, 4011.16]], s: 6.92, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3051.06, 4017.33, 17.43]]
  },
  {
    // The stable of 1840 at Lengmattastrasse 24.3 and 24.4 (two storeys) under a dark saddle roof (batch 5 of
    // 11/1729/973). No photograph shows it (Mapillary has no views of the Lengmattastrasse and the Chuchiweg; no web
    // search for an unnamed building): dark boards over a rubble foot and a hay door are guessed.
    id: 'w128856489', name: 'the stable at Lengmattastrasse 24.3',
    exclude: [{ x: -3022.7, z: 4009, r: 3 }],
    floor: 4.41, storey: 2.69, base: 3.36, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 7.1, colour: C.barn },
    winUpTo: 7.1,
    parts: [
      { ring: [[-3015.16, 4013.59], [-3017.22, 4002.16], [-3030.35, 4004.53], [-3028.29, 4015.95]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3029.1, 12.43, 4017.11, -3029.58, 15.75, 4008.8, -3030.57, 15.75, 4008.98],
        [-3030.57, 15.75, 4008.98, -3029.58, 15.75, 4008.8, -3031.51, 13.65, 4003.72],
        [-3031.51, 13.65, 4003.72, -3029.58, 15.75, 4008.8, -3016.41, 13.65, 4001],
        [-3029.58, 15.75, 4008.8, -3016.45, 15.75, 4006.44, -3016.41, 13.65, 4001],
        [-3016.41, 13.65, 4001, -3016.45, 15.75, 4006.44, -3015.47, 15.75, 4006.26],
        [-3015.47, 15.75, 4006.26, -3016.45, 15.75, 4006.44, -3014, 12.43, 4014.39],
        [-3016.45, 15.75, 4006.44, -3029.58, 15.75, 4008.8, -3014, 12.43, 4014.39],
        [-3029.58, 15.75, 4008.8, -3029.1, 12.43, 4017.11, -3014, 12.43, 4014.39]
      ]
    }],
    outline: [[-3015.16, 4013.59], [-3017.22, 4002.16], [-3030.35, 4004.53], [-3028.29, 4015.95]],
    doors: [
      { on: [[-3017.22, 4002.16], [-3030.35, 4004.53]], s: 6.67, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The workshop and store of 1950 at Lengmattastrasse 17a (Werkstatt / Lager; one storey) under a dark saddle roof
    // (batch 3 of 11/1729/972). No photograph shows it (Mapillary has no views of the Lengmattastrasse and the Chuchiweg;
    // no web search for an unnamed building): white render, a row of windows and a wide door are guessed.
    id: 'w128856517', name: 'the workshop at Lengmattastrasse 17a',
    exclude: [{ x: -3017.9, z: 4129.7, r: 3 }],
    floor: -12.96, storey: 3.3, base: -14.01, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -9.66,
    parts: [
      { ring: [[-3011.32, 4131.6], [-3014.67, 4124.56], [-3024.43, 4129.34], [-3022.28, 4133.86], [-3019.16, 4132.38], [-3018.01, 4134.78]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3018.03, -3.15, 4126.2, -3014.7, -3.15, 4133.21, -3010.66, -4.85, 4131.84],
        [-3010.66, -4.85, 4131.84, -3014.7, -3.15, 4133.21, -3014.48, -3.15, 4133.66],
        [-3014.48, -3.15, 4133.66, -3014.7, -3.15, 4133.21, -3018.25, -4.51, 4135.45],
        [-3018.25, -4.51, 4135.45, -3014.7, -3.15, 4133.21, -3019.39, -4.51, 4133.04],
        [-3014.7, -3.15, 4133.21, -3018.03, -3.15, 4126.2, -3019.39, -4.51, 4133.04],
        [-3022.52, -5.63, 4134.53, -3019.39, -4.51, 4133.04, -3025.1, -5.63, 4129.11],
        [-3019.39, -4.51, 4133.04, -3018.03, -3.15, 4126.2, -3025.1, -5.63, 4129.11],
        [-3025.1, -5.63, 4129.11, -3018.03, -3.15, 4126.2, -3018.24, -3.15, 4125.75],
        [-3018.24, -3.15, 4125.75, -3018.03, -3.15, 4126.2, -3014.44, -4.85, 4123.89],
        [-3018.03, -3.15, 4126.2, -3010.66, -4.85, 4131.84, -3014.44, -4.85, 4123.89]
      ]
    }],
    outline: [[-3011.32, 4131.6], [-3014.67, 4124.56], [-3024.43, 4129.34], [-3022.28, 4133.86], [-3019.16, 4132.38], [-3018.01, 4134.78]],
    doors: [
      { on: [[-3022.28, 4133.86], [-3019.16, 4132.38]], s: 2.76, w: 1.1, colour: [0.22, 0.11, 0.05] },
      { on: [[-3022.28, 4133.86], [-3019.16, 4132.38]], s: 1.73, w: 2.85, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // The sewage works of Davos at the Höfjistrasse (1977) between the Landwasser and the railway to Filisur. A web
    // photograph from the air (searching for the works; sure: the Gemeinde Davos's solar plant over its basins, the
    // railway behind, the round tanks and the halls match the survey) shows it; taken from it: the round tank of pale
    // concrete at Höfjistrasse 2.7 under its low cone of grey metal (batch 3 of 11/1729/969), a door in its foot; ten
    // sides.
    id: 'w128856384', name: 'the sewage works\' covered tank (Höfjistrasse 2.7)',
    exclude: [{ x: -3012.3, z: 4423.8, r: 3 }],
    floor: -69.03, storey: 2.91, base: -70.08, colour: C.concrete, shutters: SHUTTERS.none, bay: 1, plinth: 0.2,
    parts: [
      { ring: [[-3010.76, 4419.07], [-3008.28, 4420.88], [-3007.33, 4423.8], [-3008.28, 4426.72], [-3010.76, 4428.53], [-3013.84, 4428.53], [-3016.32, 4426.72], [-3017.27, 4423.8], [-3016.32, 4420.88], [-3013.84, 4419.07]], roof: 0, closed: true }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3009.65, -59.9, 4427.85, -3012.3, -58.9, 4423.8, -3010.74, -59.9, 4428.38],
        [-3010.74, -59.9, 4428.38, -3012.3, -58.9, 4423.8, -3011.92, -59.9, 4428.63],
        [-3011.92, -59.9, 4428.63, -3012.3, -58.9, 4423.8, -3013.14, -59.9, 4428.57],
        [-3013.14, -59.9, 4428.57, -3012.3, -58.9, 4423.8, -3014.29, -59.9, 4428.21],
        [-3014.29, -59.9, 4428.21, -3012.3, -58.9, 4423.8, -3014.32, -59.9, 4428.19],
        [-3014.32, -59.9, 4428.19, -3012.3, -58.9, 4423.8, -3015.33, -59.9, 4427.57],
        [-3015.33, -59.9, 4427.57, -3012.3, -58.9, 4423.8, -3016.17, -59.9, 4426.7],
        [-3016.17, -59.9, 4426.7, -3012.3, -58.9, 4423.8, -3016.77, -59.9, 4425.65],
        [-3016.77, -59.9, 4425.65, -3012.3, -58.9, 4423.8, -3017.09, -59.9, 4424.48],
        [-3017.09, -59.9, 4424.48, -3012.3, -58.9, 4423.8, -3017.1, -59.9, 4423.26],
        [-3017.1, -59.9, 4423.26, -3012.3, -58.9, 4423.8, -3016.82, -59.9, 4422.08],
        [-3016.82, -59.9, 4422.08, -3012.3, -58.9, 4423.8, -3016.25, -59.9, 4421.01],
        [-3016.25, -59.9, 4421.01, -3012.3, -58.9, 4423.8, -3015.43, -59.9, 4420.12],
        [-3015.43, -59.9, 4420.12, -3012.3, -58.9, 4423.8, -3014.42, -59.9, 4419.45],
        [-3014.42, -59.9, 4419.45, -3012.3, -58.9, 4423.8, -3013.27, -59.9, 4419.06],
        [-3013.27, -59.9, 4419.06, -3012.3, -58.9, 4423.8, -3012.06, -59.9, 4418.97],
        [-3012.06, -59.9, 4418.97, -3012.3, -58.9, 4423.8, -3010.87, -59.9, 4419.18],
        [-3010.87, -59.9, 4419.18, -3012.3, -58.9, 4423.8, -3009.76, -59.9, 4419.68],
        [-3009.76, -59.9, 4419.68, -3012.3, -58.9, 4423.8, -3008.82, -59.9, 4420.44],
        [-3008.82, -59.9, 4420.44, -3012.3, -58.9, 4423.8, -3008.09, -59.9, 4421.41],
        [-3008.09, -59.9, 4421.41, -3012.3, -58.9, 4423.8, -3007.63, -59.9, 4422.53],
        [-3007.63, -59.9, 4422.53, -3012.3, -58.9, 4423.8, -3007.46, -59.9, 4423.73],
        [-3007.46, -59.9, 4423.73, -3012.3, -58.9, 4423.8, -3007.59, -59.9, 4424.94],
        [-3007.59, -59.9, 4424.94, -3012.3, -58.9, 4423.8, -3008.02, -59.9, 4426.07],
        [-3008.02, -59.9, 4426.07, -3012.3, -58.9, 4423.8, -3008.72, -59.9, 4427.06],
        [-3012.3, -58.9, 4423.8, -3009.65, -59.9, 4427.85, -3008.72, -59.9, 4427.06]
      ]
    }],
    outline: [[-3010.76, 4419.07], [-3008.28, 4420.88], [-3007.33, 4423.8], [-3008.28, 4426.72], [-3010.76, 4428.53], [-3013.84, 4428.53], [-3016.32, 4426.72], [-3017.27, 4423.8], [-3016.32, 4420.88], [-3013.84, 4419.07]],
    doors: [
      { on: [[-3008.28, 4426.72], [-3007.33, 4423.8]], s: 1.54, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // The sewage works of Davos at the Höfjistrasse (1977) between the Landwasser and the railway to Filisur. A web
    // photograph from the air (searching for the works; sure: the Gemeinde Davos's solar plant over its basins, the
    // railway behind, the round tanks and the halls match the survey) shows it; taken from it: the works' white
    // flat-roofed building of two storeys with a taller block (batch 2 of 11/1730/969, tops 7.1 and 10.4 m over the yard),
    // red doors on the yard, rows of windows, a grey eaves slab.
    id: 'w128856508', name: 'the sewage works\' hall (Höfjistrasse 2)',
    exclude: [{ x: -2997.1, z: 4373.2, r: 3 }],
    floor: -69.15, storey: 3.3, base: -70.2, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-3004.99, 4373.24], [-3012.83, 4384.54], [-3001.17, 4392.64], [-2993.33, 4381.34]], top: -58.83 },
      { ring: [[-2981.33, 4364.07], [-2993.33, 4381.34], [-3004.99, 4373.24], [-3009.04, 4379.07], [-3011.95, 4377.05], [-2995.9, 4353.94]], top: -62.14 }
    ],
    roofs: [],
    outline: [[-2995.9, 4353.94], [-3011.95, 4377.05], [-3009.04, 4379.07], [-3012.83, 4384.54], [-3001.17, 4392.64], [-2981.33, 4364.07]],
    cornice: { out: 0.3, thick: 0.35, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-2981.33, 4364.07], [-2995.9, 4353.94]], s: 8.87, w: 1.4, colour: [0.2, 0.2, 0.21] },
      { on: [[-2993.33, 4381.34], [-2981.33, 4364.07]], s: 5.26, w: 3, colour: [0.36, 0.05, 0.05], garage: true },
      { on: [[-2993.33, 4381.34], [-2981.33, 4364.07]], s: 15.77, w: 3, colour: [0.36, 0.05, 0.05], garage: true }
    ]
  },
  {
    // The sewage works of Davos at the Höfjistrasse (1977) between the Landwasser and the railway to Filisur. A web
    // photograph from the air (searching for the works; sure: the Gemeinde Davos's solar plant over its basins, the
    // railway behind, the round tanks and the halls match the survey) shows it; taken from it: the long hall of 1998 at
    // Höfjistrasse 2.6 (batch 0 of 11/1730/969) under a low roof of grey corrugated metal, its walls of pale grey
    // sheeting; two grey doors.
    id: 'w128856417', name: 'the sewage works\' shed (Höfjistrasse 2.6)',
    exclude: [{ x: -2996.4, z: 4409, r: 3 }],
    floor: -68.94, storey: 3.3, base: -69.99, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -65.64,
    parts: [
      { ring: [[-2985.46, 4404.51], [-2997, 4420.91], [-3007.34, 4413.64], [-2995.8, 4397.25]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2997, -61.11, 4420.91, -2985.46, -61.11, 4404.51, -3002.04, -61.65, 4417.37],
        [-2985.46, -61.11, 4404.51, -2990.49, -61.65, 4400.97, -3002.04, -61.65, 4417.37],
        [-2990.49, -61.65, 4400.97, -2995.8, -61.33, 4397.25, -3002.04, -61.65, 4417.37],
        [-3002.04, -61.65, 4417.37, -2995.8, -61.33, 4397.25, -3007.34, -61.33, 4413.64]
      ]
    }],
    outline: [[-2985.46, 4404.51], [-2997, 4420.91], [-3007.34, 4413.64], [-2995.8, 4397.25]],
    doors: [
      { on: [[-2997, 4420.91], [-2985.46, 4404.51]], s: 5.01, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-2997, 4420.91], [-2985.46, 4404.51]], s: 15.04, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // The sewage works of Davos at the Höfjistrasse (1977) between the Landwasser and the railway to Filisur. A web
    // photograph from the air (searching for the works; sure: the Gemeinde Davos's solar plant over its basins, the
    // railway behind, the round tanks and the halls match the survey) shows it; taken from it: the row of three
    // flat-roofed blocks at Höfjistrasse 2.1 (batch 0 of 11/1730/970, tops 8.4 and 10.1 m over the yard), which
    // OpenStreetMap draws as three buildings (w128856510, w128856502, w128856439): white render on the ground floor, brown
    // boards over it, rows of windows, a grey eaves slab.
    id: 'w128856510', name: 'the sewage works\' offices (Höfjistrasse 2.1)',
    exclude: [{ x: -2992, z: 4328.3, r: 3 }],
    floor: -70.34, storey: 3.2, base: -71.39, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    also: ['w128856502', 'w128856439'],
    bands: [[-67.14, C.white], [-41.54, C.larch]],
    parts: [
      { ring: [[-2982.06, 4319.95], [-2988.46, 4315.57], [-2997.8, 4329.24], [-2988.21, 4335.8], [-2984.12, 4329.81], [-2987.31, 4327.63]], top: -60.29 },
      { ring: [[-2993.87, 4341.07], [-3002.06, 4335.47], [-2997.8, 4329.24], [-2989.61, 4334.84]], top: -61.95 }
    ],
    roofs: [],
    outline: [[-2982.06, 4319.95], [-2988.46, 4315.57], [-3002.06, 4335.47], [-2993.87, 4341.07], [-2989.61, 4334.84], [-2988.21, 4335.8], [-2984.12, 4329.81], [-2987.31, 4327.63]],
    cornice: { out: 0.3, thick: 0.35, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-2993.87, 4341.07], [-2989.61, 4334.84]], s: 3.77, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The sewage works of Davos at the Höfjistrasse (1977) between the Landwasser and the railway to Filisur. A web
    // photograph from the air (searching for the works; sure: the Gemeinde Davos's solar plant over its basins, the
    // railway behind, the round tanks and the halls match the survey) shows it; taken from it: the open round tank of pale
    // concrete at Höfjistrasse 2.5 (batch 3 of 11/1730/969), a door in its foot; twelve sides, its top a flat lid.
    id: 'w128856383', name: 'the sewage works\' round tank at Höfjistrasse 2.5',
    exclude: [{ x: -2988.6, z: 4392.8, r: 3 }],
    floor: -69, storey: 2.65, base: -70.05, colour: C.concrete, shutters: SHUTTERS.none, bay: 1, plinth: 0.2,
    parts: [
      { ring: [[-2986.88, 4386.43], [-2983.91, 4388.15], [-2982.19, 4391.12], [-2982.19, 4394.54], [-2983.91, 4397.51], [-2986.88, 4399.23], [-2990.3, 4399.23], [-2993.27, 4397.51], [-2994.99, 4394.54], [-2994.99, 4391.12], [-2993.27, 4388.15], [-2990.3, 4386.43]], top: -58.17, closed: true }
    ],
    roofs: [],
    outline: [[-2986.88, 4386.43], [-2983.91, 4388.15], [-2982.19, 4391.12], [-2982.19, 4394.54], [-2983.91, 4397.51], [-2986.88, 4399.23], [-2990.3, 4399.23], [-2993.27, 4397.51], [-2994.99, 4394.54], [-2994.99, 4391.12], [-2993.27, 4388.15], [-2990.3, 4386.43]],
    doors: [
      { on: [[-2983.91, 4397.51], [-2982.19, 4394.54]], s: 1.72, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // The sewage works of Davos at the Höfjistrasse (1977) between the Landwasser and the railway to Filisur. A web
    // photograph from the air (searching for the works; sure: the Gemeinde Davos's solar plant over its basins, the
    // railway behind, the round tanks and the halls match the survey) shows it; taken from it: the open round tank of pale
    // concrete at Höfjistrasse 2.3 (batch 1 of 11/1730/969), a door in its foot; twelve sides, its top a flat lid.
    id: 'w128856382', name: 'the sewage works\' round tank at Höfjistrasse 2.3',
    exclude: [{ x: -2976.2, z: 4375.5, r: 3 }],
    floor: -68.95, storey: 2.65, base: -70, colour: C.concrete, shutters: SHUTTERS.none, bay: 1, plinth: 0.2,
    parts: [
      { ring: [[-2974.51, 4368.4], [-2971.47, 4370.16], [-2969.71, 4373.2], [-2969.71, 4376.72], [-2971.47, 4379.76], [-2974.51, 4381.52], [-2978.03, 4381.52], [-2981.07, 4379.76], [-2982.83, 4376.72], [-2982.83, 4373.2], [-2981.07, 4370.16], [-2978.03, 4368.4]], top: -58.11, closed: true }
    ],
    roofs: [],
    outline: [[-2974.51, 4368.4], [-2971.47, 4370.16], [-2969.71, 4373.2], [-2969.71, 4376.72], [-2971.47, 4379.76], [-2974.51, 4381.52], [-2978.03, 4381.52], [-2981.07, 4379.76], [-2982.83, 4376.72], [-2982.83, 4373.2], [-2981.07, 4370.16], [-2978.03, 4368.4]],
    doors: [
      { on: [[-2971.47, 4379.76], [-2969.71, 4376.72]], s: 1.76, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // The garage and shed of 1972 at Lengmattastrasse 17.1 under a dark saddle roof (batch 2 of 11/1730/972). No
    // photograph shows it (Mapillary has no views of the Lengmattastrasse and the Chuchiweg; no web search for an unnamed
    // building): white render and two garage doors are guessed.
    id: 'w128856473', name: 'the garage at Lengmattastrasse 17.1',
    exclude: [{ x: -2970.6, z: 4123.3, r: 3 }],
    floor: -14.51, storey: 2.8, base: -15.56, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -11.71,
    parts: [
      { ring: [[-2975.22, 4119.34], [-2970.36, 4117.2], [-2968.23, 4122.03], [-2968.48, 4122.14], [-2966.11, 4127.51], [-2970.74, 4129.55]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2968.18, -7.32, 4122.82, -2972.83, -6.44, 4118.29, -2970.4, -6.44, 4123.8],
        [-2970.4, -6.44, 4123.8, -2972.83, -6.44, 4118.29, -2972.8, -7.41, 4124.86],
        [-2973.47, -7.69, 4125.16, -2972.8, -7.41, 4124.86, -2976.21, -7.69, 4118.96],
        [-2972.8, -7.41, 4124.86, -2972.83, -6.44, 4118.29, -2976.21, -7.69, 4118.96],
        [-2976.21, -7.69, 4118.96, -2972.83, -6.44, 4118.29, -2973.13, -6.44, 4117.6],
        [-2973.13, -6.44, 4117.6, -2972.83, -6.44, 4118.29, -2969.98, -7.69, 4116.21],
        [-2972.83, -6.44, 4118.29, -2968.18, -7.32, 4122.82, -2969.98, -7.69, 4116.21],
        [-2968.18, -7.32, 4122.82, -2967.25, -7.69, 4122.41, -2969.98, -7.69, 4116.21],
        [-2973.05, -8.4, 4124.28, -2973.75, -8.82, 4124.58, -2972.8, -8.4, 4124.86],
        [-2973.75, -8.82, 4124.58, -2971.12, -8.82, 4130.54, -2972.8, -8.4, 4124.86],
        [-2971.12, -8.82, 4130.54, -2968.8, -7.25, 4128.69, -2972.8, -8.4, 4124.86],
        [-2972.8, -8.4, 4124.86, -2968.8, -7.25, 4128.69, -2970.86, -7.25, 4124],
        [-2970.86, -7.25, 4124, -2968.8, -7.25, 4128.69, -2968.18, -8.54, 4122.82],
        [-2968.44, -8.54, 4122.24, -2968.18, -8.54, 4122.82, -2967.75, -8.87, 4121.94],
        [-2967.75, -8.87, 4121.94, -2968.18, -8.54, 4122.82, -2965.13, -8.87, 4127.89],
        [-2968.18, -8.54, 4122.82, -2968.8, -7.25, 4128.69, -2965.13, -8.87, 4127.89],
        [-2965.13, -8.87, 4127.89, -2968.8, -7.25, 4128.69, -2968.49, -7.25, 4129.38],
        [-2968.8, -7.25, 4128.69, -2971.12, -8.82, 4130.54, -2968.49, -7.25, 4129.38]
      ]
    }],
    steps: [
      [-2968.18, -8.54, 4122.82, -2968.18, -7.32, 4122.82, -2970.86, -7.25, 4124],
      [-2968.18, -7.32, 4122.82, -2970.4, -6.44, 4123.8, -2970.86, -7.25, 4124],
      [-2970.4, -6.44, 4123.8, -2972.8, -7.41, 4124.86, -2970.86, -7.25, 4124],
      [-2972.8, -7.41, 4124.86, -2972.8, -8.4, 4124.86, -2970.86, -7.25, 4124]
    ],
    outline: [[-2975.22, 4119.34], [-2970.36, 4117.2], [-2968.23, 4122.03], [-2968.48, 4122.14], [-2966.11, 4127.51], [-2970.74, 4129.55]],
    doors: [
      { on: [[-2968.23, 4122.03], [-2970.36, 4117.2]], s: 1.32, w: 2.04, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-2968.23, 4122.03], [-2970.36, 4117.2]], s: 3.96, w: 2.04, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // The stable of 1840 at Lengmattastrasse 24.1 (batch 9 of 11/1730/972), a flat block 5.5 m high in the survey, built
    // under a dark saddle roof. No photograph shows it (Mapillary has no views of the Lengmattastrasse and the Chuchiweg;
    // no web search for an unnamed building): dark boards over a rubble foot and a door are guessed.
    id: 'w1530844611', name: 'the stable at Lengmattastrasse 24.1',
    exclude: [{ x: -2964.4, z: 4062.8, r: 3 }],
    floor: -8.13, storey: 3.3, base: -9.18, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -4.83, colour: C.barn },
    winUpTo: -4.83,
    parts: [
      { ring: [[-2959.19, 4063.47], [-2962.95, 4057.79], [-2969.64, 4062.22], [-2965.88, 4067.9]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2958.64, -4.63, 4063.58, -2965.99, -4.63, 4068.45, -2968.09, -2.84, 4065.28],
        [-2958.64, -4.63, 4063.58, -2968.09, -2.84, 4065.28, -2960.74, -2.84, 4060.41],
        [-2970.19, -4.63, 4062.11, -2962.84, -4.63, 4057.24, -2960.74, -2.84, 4060.41],
        [-2970.19, -4.63, 4062.11, -2960.74, -2.84, 4060.41, -2968.09, -2.84, 4065.28]
      ]
    }],
    outline: [[-2959.19, 4063.47], [-2962.95, 4057.79], [-2969.64, 4062.22], [-2965.88, 4067.9]],
    doors: [
      { on: [[-2965.88, 4067.9], [-2959.19, 4063.47]], s: 4.01, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The farmhouse of 1700 at Lengmattastrasse 22 (Einfamilienhaus; two storeys) under dark saddle roofs: the house
    // (batch 10 of 11/1730/972) and its barn-end on the east, which OpenStreetMap draws apart as w128856499 (batch 6); the
    // survey's low roof at the ground on its west (batches 0 and 1) is taken out with it. No photograph shows it
    // (Mapillary has no views of the Lengmattastrasse and the Chuchiweg; no web search for an unnamed building): a Walser
    // house is guessed: whitewashed stone under dark logs, brown shutters, a carved balcony, the east end in dark boards.
    id: 'w128856378', name: 'the farmhouse at Lengmattastrasse 22',
    exclude: [{ x: -2950.2, z: 4053.2, r: 3 }, { x: -2942.3, z: 4048.9, r: 3 }, { x: -2957.8, z: 4048.8, r: 3 }],
    floor: -7.68, storey: 2.67, base: -8.73, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w128856499'],
    timber: { from: -2.34, colour: C.logs },
    parts: [
      { ring: [[-2944.06, 4055.86], [-2950.71, 4046.19], [-2957.15, 4050.62], [-2950.5, 4060.29]], roof: 0 },
      { ring: [[-2935.4, 4050.67], [-2943.67, 4055.76], [-2949.2, 4047.29], [-2940.7, 4042.06]], roof: 1, colour: C.barn, timber: 'all' }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2954.32, 2.23, 4048.68, -2947.67, 2.23, 4058.34, -2949.2, 0.28, 4047.29],
        [-2949.2, 0.28, 4047.29, -2947.67, 2.23, 4058.34, -2943.67, 0.37, 4055.76],
        [-2943.14, 0.13, 4055.43, -2943.67, 0.37, 4055.76, -2942.67, 0.13, 4056.11],
        [-2942.67, 0.13, 4056.11, -2943.67, 0.37, 4055.76, -2947.1, 2.23, 4059.17],
        [-2943.67, 0.37, 4055.76, -2947.67, 2.23, 4058.34, -2947.1, 2.23, 4059.17],
        [-2947.1, 2.23, 4059.17, -2947.67, 2.23, 4058.34, -2950.76, 0.53, 4061.68],
        [-2957.72, 0.53, 4051.56, -2950.76, 0.53, 4061.68, -2956.89, 0.91, 4050.99],
        [-2950.76, 0.53, 4061.68, -2947.67, 2.23, 4058.34, -2956.89, 0.91, 4050.99],
        [-2956.89, 0.91, 4050.99, -2947.67, 2.23, 4058.34, -2955.53, 1.55, 4050.05],
        [-2947.67, 2.23, 4058.34, -2954.32, 2.23, 4048.68, -2955.53, 1.55, 4050.05],
        [-2955.53, 1.55, 4050.05, -2954.32, 2.23, 4048.68, -2955.78, 1.55, 4049.68],
        [-2956.35, 1.55, 4048.86, -2955.78, 1.55, 4049.68, -2954.88, 2.23, 4047.85],
        [-2955.78, 1.55, 4049.68, -2954.32, 2.23, 4048.68, -2954.88, 2.23, 4047.85],
        [-2954.88, 2.23, 4047.85, -2954.32, 2.23, 4048.68, -2950.45, 0.13, 4044.8],
        [-2954.32, 2.23, 4048.68, -2949.2, 0.28, 4047.29, -2950.45, 0.13, 4044.8],
        [-2950.45, 0.13, 4044.8, -2949.2, 0.28, 4047.29, -2948.88, 0.13, 4047.09]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-2938.4, 3.37, 4044.84, -2938.83, 3.37, 4045.1, -2934.71, 0.49, 4050.84],
        [-2944.16, 0.74, 4055.92, -2943.82, 0.49, 4056.44, -2944.06, 0.75, 4055.86],
        [-2943.82, 0.49, 4056.44, -2934.71, 0.49, 4050.84, -2944.06, 0.75, 4055.86],
        [-2944.06, 0.75, 4055.86, -2934.71, 0.49, 4050.84, -2944.1, 0.77, 4055.81],
        [-2934.71, 0.49, 4050.84, -2938.83, 3.37, 4045.1, -2944.1, 0.77, 4055.81],
        [-2938.83, 3.37, 4045.1, -2947.25, 3.37, 4050.28, -2944.1, 0.77, 4055.81],
        [-2944.1, 0.77, 4055.81, -2947.25, 3.37, 4050.28, -2944.25, 0.82, 4055.78],
        [-2944.25, 0.82, 4055.78, -2947.25, 3.37, 4050.28, -2947.68, 3.37, 4050.54],
        [-2947.68, 3.37, 4050.54, -2947.25, 3.37, 4050.28, -2949.9, 1.82, 4047.13],
        [-2949.9, 1.82, 4047.13, -2947.25, 3.37, 4050.28, -2940.53, 1.82, 4041.37],
        [-2947.25, 3.37, 4050.28, -2938.83, 3.37, 4045.1, -2940.53, 1.82, 4041.37],
        [-2938.83, 3.37, 4045.1, -2938.4, 3.37, 4044.84, -2940.53, 1.82, 4041.37]
      ]
    }],
    outline: [[-2944.06, 4055.86], [-2950.71, 4046.19], [-2957.15, 4050.62], [-2950.5, 4060.29]],
    more: [{ id: 'w128856499', ring: [[-2940.7, 4042.06], [-2949.2, 4047.29], [-2943.67, 4055.76], [-2935.4, 4050.67]] }],
    balconies: [
      { on: [[-2950.5, 4060.29], [-2944.06, 4055.86]], s0: 0.5, s1: 7.25, floors: [-5.01, -2.34], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-2950.5, 4060.29], [-2944.06, 4055.86]], s: 3.91, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2949.08, 4054.7, 3.13]]
  },
  {
    // A flat-roofed building OpenStreetMap lacks (top −13.7, 5.6 m high; batch 13 of 11/1729/971) north-east of the
    // farmhouse at Chuchiweg 1: no other module excluded it, so it stood as a blank box. No photograph shows it (Mapillary
    // has no views of the Lengmattastrasse and the Chuchiweg; no web search for an unnamed building): white render, two
    // garage doors and a grey eaves slab are guessed.
    id: null, name: 'the shed between Chuchiweg 1 and Lengmattastrasse 23.4 (OpenStreetMap lacks it)',
    exclude: [{ x: -3141.8, z: 4183.2, r: 3 }],
    floor: -19.19, storey: 2.65, base: -20.24, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -16.54,
    parts: [
      { ring: [[-3135.16, 4182.56], [-3144.98, 4189.15], [-3148.53, 4183.86], [-3138.71, 4177.27]], top: -13.74 }
    ],
    roofs: [],
    outline: [[-3135.16, 4182.56], [-3144.98, 4189.15], [-3148.53, 4183.86], [-3138.71, 4177.27]],
    cornice: { out: 0.4, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-3148.53, 4183.86], [-3144.98, 4189.15]], s: 1.59, w: 2.59, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-3148.53, 4183.86], [-3144.98, 4189.15]], s: 4.78, w: 2.59, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // The sewage works of Davos at the Höfjistrasse (1977) between the Landwasser and the railway to Filisur. A web
    // photograph from the air (searching for the works; sure: the Gemeinde Davos's solar plant over its basins, the
    // railway behind, the round tanks and the halls match the survey) shows it; taken from it: the small round tank of
    // pale concrete south of the covered one (batch 2 of 11/1729/969; in OpenStreetMap, in no list of the round, so no
    // other module builds it): eight sides, a flat lid, a door.
    id: 'w128856385', name: 'the sewage works\' small round tank (w128856385)',
    exclude: [{ x: -3018, z: 4436.1, r: 3 }],
    floor: -68.75, storey: 2.65, base: -69.8, colour: C.concrete, shutters: SHUTTERS.none, bay: 1, plinth: 0.2,
    parts: [
      { ring: [[-3016.42, 4432.18], [-3014.08, 4434.52], [-3014.08, 4437.82], [-3016.42, 4440.16], [-3019.72, 4440.16], [-3022.06, 4437.82], [-3022.06, 4434.52], [-3019.72, 4432.18]], top: -60.95, closed: true }
    ],
    roofs: [],
    outline: [[-3016.42, 4432.18], [-3014.08, 4434.52], [-3014.08, 4437.82], [-3016.42, 4440.16], [-3019.72, 4440.16], [-3022.06, 4437.82], [-3022.06, 4434.52], [-3019.72, 4432.18]],
    doors: [
      { on: [[-3014.08, 4437.82], [-3014.08, 4434.52]], s: 1.65, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  }
];
lowerHouses('laerchenweg', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

/**
 * The buildings the survey has under today's ground (the terrain model runs over them): their batches taken out, their
 * OpenStreetMap footprints given no walls (js/landmarks.js), nothing drawn
 */
export const BURIED = [
  { id: 'w1531317226', name: 'the basins of the sewage works at the Höfjistrasse (their roof at the ground in the survey, 2159 m², the solar panels over them left out)', exclude: [{ x: -3032.2, z: 4383.5, r: 3 }] },
  { id: 'w1530838208', name: 'the cellar north-east of the barn at Lengmattastrasse 23.4 (its roof at the ground)', exclude: [{ x: -3110.5, z: 4200.9, r: 3 }] }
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
  chummeralp: [-3900, 395, 3800, -4000, 401, 3745], laerchenweg: [-3120, 80, 3830, -3190, 83, 3760],
  lengmatta: [-3060, 8, 4120, -3140, -11, 4170], spina: [-3040, -25, 4280, -3110, -17, 4220], ara: [-2940, -50, 4330, -3000, -65, 4395]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
