// The houses, farms and barns of Glaris north of the village, by the river (js/riedweg.js), grouped by street: the Blockhuus
// and a house on the Landwasserstrasse by the Rinerhorn's valley station; the Sporthotel Spinabad with its annexes; the
// farmhouse and the barns of the Riedweg; the Restaurant Mühle by the bridge with the house and shop beside it, the houses
// west of it and the farm at Landwasserstrasse 44; the farmhouses, chalets, houses of today and barns of the Chummastrasse and
// the Bockwaldjiweg; the farmhouse and the barns of the Lärchenweg and the Lengmattastrasse: the round's forty-two buildings in
// one module (three of them under a neighbour's roof), with the small neighbours their batches hold and three sheds that stood
// as blank boxes among them. Each its surveyed volumes, its roofs and its look. Pure data and frame maths, shared by the
// browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
// Photographs: Mapillary has no street view of any of these buildings. Web searches (one per named building): for the
// Sporthotel Spinabad its own photographs on the group-house and travel pages (a white block of three storeys and an attic
// over the road, dark red-brown window frames without shutters, `Sporthotel · Spinabad` painted along its front, the low
// white annex beside it); for the Blockhuus its own photographs (a low house of honey-coloured round logs by the valley
// station's car park); for the Restaurant Mühle a photograph on Wikimedia Commons of the bridge over the Landwasser at Glaris
// (cream render, white gables, brown tiles, the shop's canopy next door); the searches for Amselfluh and Machametti found other
// houses. The rest is built in the style of its street: Walser houses (a whitewashed stone ground floor under dark logs,
// shutters), chalets of white, cream or pale yellow render under a timber top storey, houses of today with larch boards and
// glass balconies, barns of dark or weathered grey boards on rubble feet, stables of today of larch boards on concrete; each
// one's note says what is guessed.
import { lowerHouses } from './house-heights.js';
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

// the nominal storey the walls' material draws its window grid on (a house's own storey scales it)
export const STOREY = 2.9;
// a window (nominal m over its storey's foot), its half width; the bays' spacing along a wall (scaled by a house's `bay`)
export const WIN = { lo: 0.9, hi: 2.2, half: 0.58 };
export const BAY = 2.7;
// The names' canvas atlas (js/riedweg.js paints it): the Spinabad's lettering
export const ATLAS_SIZE = [1024, 128];
export const ATLAS = { spinabad: [0, 0, 1024, 128] };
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
  // (the Rinerlodge's pale silver-grey boards)
  silverBoards: [0.34, 0.33, 0.31]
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
    // The Blockhuus (Aprés-Skihaus in the register; two storeys), the restaurant and bar by the Rinerhorn's valley
    // station, under a wide saddle roof (ridge −91.7; batch 3 of 11/1726/958, 113 m²). Its own photographs (the
    // restaurant's and the mountain railways' pages, sure: the name, the low log house by the valley station's car park)
    // show a house of honey-coloured round logs all the way up, small windows in pairs, its gable with a balcony over the
    // terrace; built after them in honey logs from the foot, the terrace left out.
    id: 'w965237041', name: 'the Blockhuus at Landwasserstrasse 49a',
    exclude: [{ x: -3568.7, z: 5648.1, r: 3 }],
    floor: -101.42, storey: 3.2, base: -102.47, colour: C.honeyLogs, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-3563.81, 5654.07], [-3561.56, 5645.29], [-3573.6, 5642.21], [-3575.84, 5650.99]], roof: 0, colour: C.honeyLogs, timber: 'all' }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3567.59, -91.7, 5643.75, -3569.84, -91.7, 5652.53, -3563.09, -95.13, 5655.29],
        [-3563.09, -95.13, 5655.29, -3569.84, -91.7, 5652.53, -3570.09, -91.7, 5653.5],
        [-3570.09, -91.7, 5653.5, -3569.84, -91.7, 5652.53, -3577.06, -95.13, 5651.71],
        [-3577.06, -95.13, 5651.71, -3569.84, -91.7, 5652.53, -3574.32, -95.13, 5641],
        [-3569.84, -91.7, 5652.53, -3567.59, -91.7, 5643.75, -3574.32, -95.13, 5641],
        [-3574.32, -95.13, 5641, -3567.59, -91.7, 5643.75, -3567.35, -91.7, 5642.78],
        [-3567.35, -91.7, 5642.78, -3567.59, -91.7, 5643.75, -3560.35, -95.12, 5644.57],
        [-3567.59, -91.7, 5643.75, -3563.09, -95.13, 5655.29, -3560.35, -95.12, 5644.57]
      ]
    }],
    outline: [[-3563.81, 5654.07], [-3561.56, 5645.29], [-3573.6, 5642.21], [-3575.84, 5650.99]],
    doors: [
      { on: [[-3563.81, 5654.07], [-3561.56, 5645.29]], s: 4.53, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3568.26, 5649.97, -90.8]]
  },
  {
    // A house for two families of 1900 at Chummastrasse 15 (two storeys) under a saddle roof (ridge −10.3; batch 1 of
    // 11/1726/966, 116 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a
    // Walser house is guessed after the farmhouses, chalets and barns of the Chummastrasse and the Bockwaldjiweg on the
    // slope above Glaris (1530–1580 m): a whitewashed ground floor under dark logs, green shutters, a carved balcony to
    // the valley.
    id: 'w213210215', name: 'the farmhouse at Chummastrasse 15',
    exclude: [{ x: -3563.5, z: 4715.8, r: 3 }],
    floor: -21.34, storey: 2.75, base: -22.39, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -15.84, colour: C.logs },
    parts: [
      { ring: [[-3556.41, 4712.52], [-3569.15, 4710.3], [-3570.6, 4718.59], [-3565.92, 4719.41], [-3566.15, 4720.76], [-3563.23, 4721.26], [-3563.09, 4720.44], [-3557.95, 4721.33]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3569.97, -12.5, 4709.15, -3569.89, -10.29, 4714.54, -3555.26, -12.5, 4711.7],
        [-3569.89, -10.29, 4714.54, -3557.15, -10.29, 4716.75, -3555.26, -12.5, 4711.7],
        [-3555.26, -12.5, 4711.7, -3557.15, -10.29, 4716.75, -3556.16, -10.29, 4716.92],
        [-3556.16, -10.29, 4716.92, -3557.15, -10.29, 4716.75, -3557.13, -12.79, 4722.49],
        [-3557.13, -12.79, 4722.49, -3557.15, -10.29, 4716.75, -3562.28, -12.79, 4721.6],
        [-3562.42, -13.16, 4722.42, -3562.28, -12.79, 4721.6, -3567.31, -13.16, 4721.57],
        [-3567.31, -13.16, 4721.57, -3562.28, -12.79, 4721.6, -3567.07, -12.55, 4720.22],
        [-3562.28, -12.79, 4721.6, -3557.15, -10.29, 4716.75, -3567.07, -12.55, 4720.22],
        [-3557.15, -10.29, 4716.75, -3569.89, -10.29, 4714.54, -3567.07, -12.55, 4720.22],
        [-3567.07, -12.55, 4720.22, -3569.89, -10.29, 4714.54, -3571.75, -12.55, 4719.41],
        [-3571.75, -12.55, 4719.41, -3569.89, -10.29, 4714.54, -3570.88, -10.29, 4714.37],
        [-3569.89, -10.29, 4714.54, -3569.97, -12.5, 4709.15, -3570.88, -10.29, 4714.37]
      ]
    }],
    outline: [[-3556.41, 4712.52], [-3569.15, 4710.3], [-3570.6, 4718.59], [-3565.92, 4719.41], [-3566.15, 4720.76], [-3563.23, 4721.26], [-3563.09, 4720.44], [-3557.95, 4721.33]],
    balconies: [
      { on: [[-3570.6, 4718.59], [-3565.92, 4719.41]], s0: 0.5, s1: 4.25, floors: [-15.84], depth: 1.1, rail: 'carved' },
      { on: [[-3563.09, 4720.44], [-3557.95, 4721.33]], s0: 0.5, s1: 4.5, floors: [-18.59, -15.84], depth: 1.1, rail: 'carved' },
      { on: [[-3557.95, 4721.33], [-3556.41, 4712.52]], s0: 0.5, s1: 8.25, floors: [-18.59, -15.84], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3557.95, 4721.33], [-3556.41, 4712.52]], s: 4.47, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3561.16, 4715.14, -9.39]]
  },
  {
    // A barn of 1870 at Chummastrasse 17.1 under a saddle roof (ridge −14.1; batch 0 of 11/1726/966, 40 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot with a
    // row of small windows, a hay door and a stable door are guessed after the farmhouses, chalets and barns of the
    // Chummastrasse and the Bockwaldjiweg on the slope above Glaris (1530–1580 m).
    id: 'w213210208', name: 'the barn at Chummastrasse 17.1',
    exclude: [{ x: -3558.2, z: 4742.9, r: 3 }],
    floor: -23.95, storey: 2.65, base: -25, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -21.3, colour: C.barn },
    winUpTo: -21.3,
    parts: [
      { ring: [[-3554.6, 4740.09], [-3559.73, 4738.61], [-3561.79, 4745.73], [-3556.66, 4747.21]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3562.72, -15.95, 4746.24, -3560.47, -14.07, 4741.17, -3561.19, -14.07, 4740.96],
        [-3561.19, -14.07, 4740.96, -3560.47, -14.07, 4741.17, -3560.24, -14.85, 4737.68],
        [-3560.47, -14.07, 4741.17, -3555.34, -14.07, 4742.65, -3560.24, -14.85, 4737.68],
        [-3560.24, -14.85, 4737.68, -3555.34, -14.07, 4742.65, -3553.67, -14.85, 4739.58],
        [-3553.67, -14.85, 4739.58, -3555.34, -14.07, 4742.65, -3554.62, -14.07, 4742.86],
        [-3554.62, -14.07, 4742.86, -3555.34, -14.07, 4742.65, -3556.15, -15.95, 4748.14],
        [-3555.34, -14.07, 4742.65, -3560.47, -14.07, 4741.17, -3556.15, -15.95, 4748.14],
        [-3560.47, -14.07, 4741.17, -3562.72, -15.95, 4746.24, -3556.15, -15.95, 4748.14]
      ]
    }],
    outline: [[-3554.6, 4740.09], [-3559.73, 4738.61], [-3561.79, 4745.73], [-3556.66, 4747.21]],
    doors: [
      { on: [[-3559.73, 4738.61], [-3561.79, 4745.73]], s: 3.71, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1850 at Riedweg 21.2 under a saddle roof (ridge −73.9; batch 0 of 11/1726/962, 167 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot with a
    // row of small windows, a hay door and a stable door are guessed after the houses, farmhouses and barns of the Riedweg
    // and of the Landwasserstrasse on the valley floor at Glaris (about 1460–1490 m).
    id: 'w221129680', name: 'the barn at Riedweg 21.2',
    exclude: [{ x: -3554.4, z: 5209.8, r: 3 }],
    floor: -84.81, storey: 2.72, base: -85.86, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -82.09, colour: C.barn },
    winUpTo: -82.09,
    parts: [
      { ring: [[-3558.46, 5218.41], [-3544.87, 5210.22], [-3550.29, 5201.23], [-3563.88, 5209.43]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3558.63, -76.46, 5219.1, -3561.85, -73.88, 5212.8, -3562.28, -73.88, 5213.06],
        [-3562.28, -73.88, 5213.06, -3561.85, -73.88, 5212.8, -3564.57, -75.65, 5209.25],
        [-3561.85, -73.88, 5212.8, -3548.25, -73.88, 5204.61, -3564.57, -75.65, 5209.25],
        [-3564.57, -75.65, 5209.25, -3548.25, -73.88, 5204.61, -3550.12, -75.65, 5200.54],
        [-3550.12, -75.65, 5200.54, -3548.25, -73.88, 5204.61, -3547.83, -73.88, 5204.35],
        [-3547.83, -73.88, 5204.35, -3548.25, -73.88, 5204.61, -3544.18, -76.46, 5210.39],
        [-3548.25, -73.88, 5204.61, -3561.85, -73.88, 5212.8, -3544.18, -76.46, 5210.39],
        [-3561.85, -73.88, 5212.8, -3558.63, -76.46, 5219.1, -3544.18, -76.46, 5210.39]
      ]
    }],
    outline: [[-3558.46, 5218.41], [-3544.87, 5210.22], [-3550.29, 5201.23], [-3563.88, 5209.43]],
    doors: [
      { on: [[-3558.46, 5218.41], [-3544.87, 5210.22]], s: 7.93, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3550.29, 5201.23], [-3563.88, 5209.43]], s: 7.94, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of flats of 1982 at Chummastrasse 12.1 under a saddle roof (ridge 23.4; batch 4 of 11/1726/968, 312 m²), its
    // tall stair block on the north (batch 7), its flat-roofed garage wing on the north (batch 5, which OpenStreetMap
    // lacks) and its annex on the south-west (batch 2); the low slabs at the ground before its west side (batches 0 and 8)
    // are taken out. No photograph shows it (Mapillary has no views here; no web search for an unnamed building): white
    // render under a top storey of larch boards, brown shutters, timber balconies to the valley and garage doors are
    // guessed after the farmhouses, chalets and barns of the Chummastrasse and the Bockwaldjiweg on the slope above Glaris
    // (1530–1580 m).
    id: 'w213210220', name: 'the house of flats at Chummastrasse 12.1',
    exclude: [{ x: -3537.9, z: 4532.6, r: 3 }, { x: -3534.4, z: 4532.4, r: 3 }, { x: -3546.1, z: 4540.1, r: 3 }, { x: -3555.1, z: 4549.9, r: 3 }, { x: -3544.7, z: 4547.1, r: 3 }, { x: -3544.7, z: 4547.8, r: 3 }],
    floor: 2.87, storey: 3.1, base: 1.82, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 15.27, colour: C.larch },
    parts: [
      { ring: [[-3542.48, 4532.77], [-3541.67, 4528.75], [-3533.56, 4530.38], [-3534.36, 4534.39]], roof: 0 },
      { ring: [[-3529.47, 4527.17], [-3540.82, 4525.17], [-3542.82, 4532.7], [-3534.14, 4534.43], [-3534.73, 4537.36], [-3527.88, 4539.61], [-3525.99, 4533.72], [-3530.85, 4532.07]], roof: 1, colour: C.white, timber: 'none' },
      { ring: [[-3557.02, 4542.96], [-3558.03, 4548], [-3548.05, 4549.99], [-3547.14, 4545.44], [-3536.75, 4547.52], [-3534.14, 4534.43], [-3553.57, 4530.55], [-3556.08, 4543.15]], roof: 2 },
      { ring: [[-3551.55, 4549.29], [-3552.31, 4553.08], [-3558.6, 4551.83], [-3557.84, 4548.03]], roof: 3 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3534.67, 17.29, 4537.07, -3534.4, 17.29, 4537.13, -3534.14, 16.63, 4534.43],
        [-3542.97, 16.63, 4532.67, -3542.48, 16.63, 4532.77, -3542.07, 15.51, 4528.17],
        [-3542.48, 16.63, 4532.77, -3534.36, 16.63, 4534.39, -3542.07, 15.51, 4528.17],
        [-3542.07, 15.51, 4528.17, -3534.36, 16.63, 4534.39, -3532.97, 15.51, 4529.98],
        [-3534.36, 16.63, 4534.39, -3534.14, 16.63, 4534.43, -3532.97, 15.51, 4529.98],
        [-3534.14, 16.63, 4534.43, -3534.4, 17.29, 4537.13, -3532.97, 15.51, 4529.98]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3530.9, 9.47, 4532.31, -3530.67, 9.47, 4532.39, -3530.85, 9.43, 4532.07],
        [-3530.85, 9.43, 4532.07, -3530.67, 9.47, 4532.39, -3525.99, 9.44, 4533.72],
        [-3530.67, 9.47, 4532.39, -3531.17, 9.86, 4534.57, -3525.99, 9.44, 4533.72],
        [-3527.88, 10.53, 4539.61, -3525.99, 9.44, 4533.72, -3528.12, 10.53, 4539.53],
        [-3525.99, 9.44, 4533.72, -3531.17, 9.86, 4534.57, -3528.12, 10.53, 4539.53],
        [-3534.38, 10.21, 4535.64, -3534.73, 10.52, 4537.36, -3531.93, 10.21, 4536.43],
        [-3534.73, 10.52, 4537.36, -3528.12, 10.53, 4539.53, -3531.93, 10.21, 4536.43],
        [-3528.12, 10.53, 4539.53, -3531.17, 9.86, 4534.57, -3531.93, 10.21, 4536.43],
        [-3531.93, 10.21, 4536.43, -3531.17, 9.86, 4534.57, -3531.45, 9.86, 4534.48],
        [-3531.17, 9.86, 4534.57, -3530.67, 9.8, 4532.39, -3531.45, 9.86, 4534.48],
        [-3534.38, 9.91, 4535.64, -3531.93, 9.92, 4536.43, -3534.14, 9.88, 4534.43],
        [-3531.93, 9.92, 4536.43, -3531.45, 9.86, 4534.48, -3534.14, 9.88, 4534.43],
        [-3531.45, 9.86, 4534.48, -3530.67, 9.8, 4532.39, -3534.14, 9.88, 4534.43],
        [-3534.36, 9.88, 4534.39, -3534.14, 9.88, 4534.43, -3533.56, 9.77, 4530.38],
        [-3534.14, 9.88, 4534.43, -3530.67, 9.8, 4532.39, -3533.56, 9.77, 4530.38],
        [-3530.67, 9.8, 4532.39, -3529.47, 9.66, 4527.17, -3533.56, 9.77, 4530.38],
        [-3529.47, 9.66, 4527.17, -3540.82, 9.69, 4525.17, -3533.56, 9.77, 4530.38],
        [-3533.56, 9.77, 4530.38, -3540.82, 9.69, 4525.17, -3541.52, 9.79, 4528.79],
        [-3541.52, 9.79, 4528.79, -3540.82, 9.69, 4525.17, -3541.67, 9.79, 4528.75],
        [-3542.48, 9.89, 4532.77, -3542.17, 9.85, 4531.25, -3542.57, 9.89, 4532.75],
        [-3542.57, 9.89, 4532.75, -3542.17, 9.85, 4531.25, -3542.82, 9.89, 4532.7],
        [-3542.17, 9.85, 4531.25, -3541.67, 9.79, 4528.75, -3542.82, 9.89, 4532.7],
        [-3541.67, 9.79, 4528.75, -3540.82, 9.69, 4525.17, -3542.82, 9.89, 4532.7]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3546.26, 23.38, 4546.38, -3546.11, 23.38, 4545.65, -3546.55, 23.25, 4546.32],
        [-3547.46, 23.25, 4550.87, -3546.55, 23.25, 4546.32, -3558.91, 18.4, 4548.59],
        [-3557.61, 18.4, 4542.08, -3558.91, 18.4, 4548.59, -3556.67, 18.8, 4542.26],
        [-3558.91, 18.4, 4548.59, -3546.55, 23.25, 4546.32, -3556.67, 18.8, 4542.26],
        [-3546.55, 23.25, 4546.32, -3546.11, 23.38, 4545.65, -3556.67, 18.8, 4542.26],
        [-3546.11, 23.38, 4545.65, -3543.5, 23.38, 4532.56, -3556.67, 18.8, 4542.26],
        [-3556.67, 18.8, 4542.26, -3543.5, 23.38, 4532.56, -3554.16, 18.8, 4529.67],
        [-3554.16, 18.8, 4529.67, -3543.5, 23.38, 4532.56, -3543.35, 23.38, 4531.83],
        [-3543.35, 23.38, 4531.83, -3543.5, 23.38, 4532.56, -3533.26, 19.23, 4533.84],
        [-3533.26, 19.23, 4533.84, -3543.5, 23.38, 4532.56, -3536.17, 19.23, 4548.4],
        [-3543.5, 23.38, 4532.56, -3546.11, 23.38, 4545.65, -3536.17, 19.23, 4548.4],
        [-3546.11, 23.38, 4545.65, -3546.26, 23.38, 4546.38, -3536.17, 19.23, 4548.4]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3557.66, 19.85, 4546.17, -3557.96, 19.85, 4546.11, -3558.03, 18.8, 4548],
        [-3551.06, 18.8, 4549.39, -3551.55, 18.8, 4549.29, -3551.92, 16.32, 4553.67],
        [-3551.92, 16.32, 4553.67, -3551.55, 18.8, 4549.29, -3559.19, 16.32, 4552.22],
        [-3551.55, 18.8, 4549.29, -3557.84, 18.8, 4548.04, -3559.19, 16.32, 4552.22],
        [-3557.84, 18.8, 4548.04, -3558.03, 18.8, 4548, -3559.19, 16.32, 4552.22],
        [-3558.03, 18.8, 4548, -3557.96, 19.85, 4546.11, -3559.19, 16.32, 4552.22]
      ]
    }],
    outline: [[-3557.02, 4542.96], [-3558.03, 4548], [-3557.84, 4548.04], [-3558.6, 4551.83], [-3552.31, 4553.08], [-3551.55, 4549.29], [-3548.05, 4549.99], [-3547.14, 4545.44], [-3536.75, 4547.52], [-3534.72, 4537.36], [-3527.88, 4539.61], [-3525.99, 4533.72], [-3530.85, 4532.07], [-3529.47, 4527.17], [-3540.82, 4525.17], [-3542.82, 4532.7], [-3553.57, 4530.55], [-3556.08, 4543.15]],
    balconies: [
      { on: [[-3548.05, 4549.99], [-3547.14, 4545.44]], s0: 0.5, s1: 4, floors: [9.07, 12.17, 15.27, 18.37], depth: 1.3, rail: 'timber' },
      { on: [[-3536.75, 4547.52], [-3534.14, 4534.43]], s0: 0.5, s1: 10.25, floors: [9.07], depth: 1.3, rail: 'timber' },
      { on: [[-3536.75, 4547.52], [-3534.14, 4534.43]], s0: 0.5, s1: 12.75, floors: [12.17, 15.27], depth: 1.3, rail: 'timber' },
      { on: [[-3534.14, 4534.43], [-3553.57, 4530.55]], s0: 9, s1: 16, floors: [9.07], depth: 1.3, rail: 'timber' },
      { on: [[-3534.14, 4534.43], [-3553.57, 4530.55]], s0: 8.75, s1: 19.25, floors: [12.17, 15.27], depth: 1.3, rail: 'timber' },
      { on: [[-3534.14, 4534.43], [-3553.57, 4530.55]], s0: 3.25, s1: 15.5, floors: [18.37], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3525.99, 4533.72], [-3530.85, 4532.07]], s: 2.57, w: 1.1, colour: [0.22, 0.11, 0.05] },
      { on: [[-3529.47, 4527.17], [-3540.82, 4525.17]], s: 2.88, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-3529.47, 4527.17], [-3540.82, 4525.17]], s: 8.64, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ],
    chimneys: [[-3530, 4537.97, 11.43]]
  },
  {
    // A house at Riedweg 21 (two storeys) under saddle roofs (ridge −59.0; batch 1 of 11/1726/963, 127 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): a Walser house is guessed after the
    // houses, farmhouses and barns of the Riedweg and of the Landwasserstrasse on the valley floor at Glaris (about
    // 1460–1490 m): a whitewashed ground floor under dark logs, green shutters, a carved balcony to the valley.
    id: 'w221129678', name: 'the farmhouse at Riedweg 21',
    exclude: [{ x: -3548.2, z: 5085.6, r: 3 }],
    floor: -69.06, storey: 2.67, base: -70.11, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -63.72, colour: C.logs },
    parts: [
      { ring: [[-3556.5, 5081.34], [-3554.84, 5092.34], [-3546.66, 5091.1], [-3547.65, 5084.59], [-3540.11, 5083.46], [-3540.66, 5078.94]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3547.7, -61, 5079.25, -3551.96, -61, 5079.9, -3548.61, -60.56, 5080.15],
        [-3548.61, -60.56, 5080.15, -3551.96, -61, 5079.9, -3551.85, -60.56, 5080.64],
        [-3550.64, -59.01, 5091.71, -3551.2, -59.34, 5082.69, -3552.3, -59.01, 5080.7],
        [-3552.3, -59.01, 5080.7, -3551.2, -59.34, 5082.69, -3548.61, -60.56, 5080.15],
        [-3551.2, -59.34, 5082.69, -3540.4, -59.34, 5081.06, -3548.61, -60.56, 5080.15],
        [-3548.61, -60.56, 5080.15, -3540.4, -59.34, 5081.06, -3547.7, -61, 5079.25],
        [-3547.7, -61, 5079.25, -3540.4, -59.34, 5081.06, -3540.01, -61, 5078.09],
        [-3540.01, -61, 5078.09, -3540.4, -59.34, 5081.06, -3539.66, -59.34, 5080.95],
        [-3539.66, -59.34, 5080.95, -3540.4, -59.34, 5081.06, -3539.28, -61, 5084.09],
        [-3547.54, -61, 5085.34, -3539.28, -61, 5084.09, -3547.63, -60.68, 5084.75],
        [-3539.28, -61, 5084.09, -3540.4, -59.34, 5081.06, -3547.63, -60.68, 5084.75],
        [-3540.4, -59.34, 5081.06, -3551.2, -59.34, 5082.69, -3547.63, -60.68, 5084.75],
        [-3551.2, -59.34, 5082.69, -3550.64, -59.01, 5091.71, -3547.63, -60.68, 5084.75],
        [-3547.65, -60.68, 5084.59, -3547.63, -60.68, 5084.75, -3546.91, -61, 5084.48],
        [-3546.91, -61, 5084.48, -3547.63, -60.68, 5084.75, -3545.81, -61, 5091.73],
        [-3547.63, -60.68, 5084.75, -3550.64, -59.01, 5091.71, -3545.81, -61, 5091.73],
        [-3545.81, -61, 5091.73, -3550.64, -59.01, 5091.71, -3550.52, -59.01, 5092.45],
        [-3550.52, -59.01, 5092.45, -3550.64, -59.01, 5091.71, -3555.47, -61, 5093.19],
        [-3550.64, -59.01, 5091.71, -3552.3, -59.01, 5080.7, -3555.47, -61, 5093.19],
        [-3555.47, -61, 5093.19, -3552.3, -59.01, 5080.7, -3557.35, -61, 5080.71],
        [-3557.35, -61, 5080.71, -3552.3, -59.01, 5080.7, -3552.41, -59.01, 5079.96],
        [-3552.3, -59.01, 5080.7, -3548.61, -60.56, 5080.15, -3552.41, -59.01, 5079.96],
        [-3552.41, -59.01, 5079.96, -3548.61, -60.56, 5080.15, -3547.7, -61, 5079.25],
        [-3547.7, -61, 5079.25, -3548.61, -60.56, 5080.15, -3547.59, -61, 5079.99]
      ]
    }],
    outline: [[-3556.5, 5081.34], [-3554.84, 5092.34], [-3546.66, 5091.1], [-3547.65, 5084.59], [-3540.11, 5083.46], [-3540.66, 5078.94]],
    balconies: [
      { on: [[-3554.84, 5092.34], [-3546.66, 5091.1]], s0: 0.5, s1: 7.75, floors: [-66.39, -63.72], depth: 1.1, rail: 'carved' },
      { on: [[-3547.65, 5084.59], [-3540.11, 5083.46]], s0: 0.5, s1: 7, floors: [-66.39, -63.72], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3554.84, 5092.34], [-3546.66, 5091.1]], s: 4.14, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3550.29, 5087.94, -58.11]]
  },
  {
    // A house of 1971 at Landwasserstrasse 47 (two storeys) under a saddle roof (ridge −90.3; batch 1 of 11/1726/958, 104
    // m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): white render under
    // a top storey of larch boards, brown shutters and timber balconies to the valley are guessed after the houses,
    // farmhouses and barns of the Riedweg and of the Landwasserstrasse on the valley floor at Glaris (about 1460–1490 m).
    id: 'w965237040', name: 'the house at Landwasserstrasse 47',
    exclude: [{ x: -3546.3, z: 5646.8, r: 3 }],
    floor: -99.95, storey: 2.96, base: -101, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -96.99, colour: C.larch },
    parts: [
      { ring: [[-3545.36, 5654.47], [-3540.2, 5642.43], [-3547.63, 5639.25], [-3552.46, 5651.47]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3553.36, -90.28, 5651.04, -3552.44, -90.28, 5651.44, -3548.18, -93.93, 5637.93],
        [-3548.18, -93.93, 5637.93, -3552.44, -90.28, 5651.44, -3538.89, -93.93, 5641.91],
        [-3552.44, -90.28, 5651.44, -3545.36, -90.28, 5654.47, -3538.89, -93.93, 5641.91],
        [-3538.89, -93.93, 5641.91, -3545.36, -90.28, 5654.47, -3544.44, -90.28, 5654.86],
        [-3544.44, -90.28, 5654.86, -3545.36, -90.28, 5654.47, -3544.85, -93.93, 5655.82],
        [-3544.85, -93.93, 5655.82, -3545.36, -90.28, 5654.47, -3553.75, -93.93, 5652.01],
        [-3545.36, -90.28, 5654.47, -3552.44, -90.28, 5651.44, -3553.75, -93.93, 5652.01],
        [-3552.44, -90.28, 5651.44, -3553.36, -90.28, 5651.04, -3553.75, -93.93, 5652.01]
      ]
    }],
    outline: [[-3545.36, 5654.47], [-3540.2, 5642.43], [-3547.63, 5639.25], [-3552.46, 5651.47]],
    balconies: [
      { on: [[-3547.63, 5639.25], [-3552.46, 5651.47]], s0: 7.5, s1: 12.5, floors: [-96.99], depth: 1.3, rail: 'timber' },
      { on: [[-3547.63, 5639.25], [-3552.46, 5651.47]], s0: 8.25, s1: 12.5, floors: [-94.03], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3545.36, 5654.47], [-3540.2, 5642.43]], s: 6.55, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3550.59, 5653.2, -89.38]]
  },
  {
    // The farm building (Ökonomiegebäude in the register; one storey) at Riedweg 21.1: one long barn under a wide saddle
    // roof (ridge −55.2; batch 0 of 11/1726/963, 734 m²), which holds OpenStreetMap's w221129692 and w1531327344 (the
    // round's ge-n and ge-o, its eastern half and its lean-to on the south-east) and w1531327345 (its lean-to on the
    // south, in no quarter's list). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): dark boards over a rubble foot with a row of small windows, a hay door and a stable door are guessed
    // after the houses, farmhouses and barns of the Riedweg and of the Landwasserstrasse on the valley floor at Glaris
    // (about 1460–1490 m).
    id: 'w1531327346', name: 'the farm building at Riedweg 21.1',
    exclude: [{ x: -3519.2, z: 5104.5, r: 3 }],
    floor: -72.38, storey: 2.85, base: -73.43, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w221129692', 'w1531327344', 'w1531327345'],
    timber: { from: -69.53, colour: C.barn },
    winUpTo: -69.53,
    parts: [
      { ring: [[-3537.21, 5109.07], [-3535.86, 5094.8], [-3531.55, 5095.21], [-3531.09, 5090.34], [-3517.46, 5091.64], [-3519.27, 5110.77]], roof: 0 },
      { ring: [[-3517.46, 5091.64], [-3501.22, 5093.18], [-3503.03, 5112.32], [-3519.27, 5110.77]], roof: 1 },
      { ring: [[-3503.03, 5112.32], [-3503.63, 5118.58], [-3514.08, 5117.58], [-3513.49, 5111.32]], roof: 2 },
      { ring: [[-3537.21, 5109.07], [-3524.9, 5110.24], [-3525.15, 5112.94], [-3532.97, 5112.2], [-3532.87, 5111.14], [-3537.37, 5110.71]], roof: 3 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3531.09, -60.62, 5090.35, -3531.55, -58.84, 5095.21, -3517.46, -60.62, 5091.64],
        [-3517.46, -60.62, 5091.64, -3531.55, -58.84, 5095.21, -3518.6, -56.2, 5103.74],
        [-3519.27, -59.73, 5110.77, -3518.6, -56.2, 5103.74, -3537.21, -59.74, 5109.07],
        [-3537.21, -59.74, 5109.07, -3518.6, -56.2, 5103.74, -3536.54, -56.2, 5102.03],
        [-3518.6, -56.2, 5103.74, -3531.55, -58.84, 5095.21, -3536.54, -56.2, 5102.03],
        [-3536.54, -56.2, 5102.03, -3531.55, -58.84, 5095.21, -3535.86, -58.84, 5094.8]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3501.22, -59.55, 5093.18, -3517.46, -59.55, 5091.64, -3502.4, -55.21, 5105.62],
        [-3517.46, -59.55, 5091.64, -3518.64, -55.21, 5104.08, -3502.4, -55.21, 5105.62],
        [-3518.64, -55.21, 5104.08, -3519.27, -59.55, 5110.77, -3502.4, -55.21, 5105.62],
        [-3502.4, -55.21, 5105.62, -3519.27, -59.55, 5110.77, -3503.03, -59.55, 5112.32]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3503.63, -64.04, 5118.57, -3503.03, -61.88, 5112.32, -3514.08, -64.04, 5117.58],
        [-3503.03, -61.88, 5112.32, -3513.49, -61.88, 5111.32, -3514.08, -64.04, 5117.58]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3532.97, -63.89, 5112.2, -3525.15, -63.89, 5112.94, -3532.87, -63.89, 5111.14],
        [-3525.15, -63.89, 5112.94, -3524.9, -63.89, 5110.24, -3532.87, -63.89, 5111.14],
        [-3524.9, -63.89, 5110.24, -3532.71, -63.89, 5109.5, -3532.87, -63.89, 5111.14],
        [-3532.71, -63.89, 5109.5, -3537.21, -63.89, 5109.07, -3532.87, -63.89, 5111.14],
        [-3537.21, -63.89, 5109.07, -3537.37, -63.89, 5110.71, -3532.87, -63.89, 5111.14]
      ]
    }],
    steps: [
      [-3517.46, -60.62, 5091.64, -3518.6, -56.2, 5103.74, -3517.46, -59.55, 5091.64],
      [-3517.46, -59.55, 5091.64, -3518.6, -56.2, 5103.74, -3518.64, -55.21, 5104.08],
      [-3518.64, -55.21, 5104.08, -3518.6, -56.2, 5103.74, -3519.27, -59.55, 5110.77],
      [-3518.6, -56.2, 5103.74, -3519.27, -59.74, 5110.77, -3519.27, -59.55, 5110.77],
      [-3524.9, -63.89, 5110.24, -3537.21, -59.74, 5109.07, -3532.71, -63.89, 5109.5],
      [-3532.71, -63.89, 5109.5, -3537.21, -59.74, 5109.07, -3537.21, -63.89, 5109.07]
    ],
    outline: [[-3531.09, 5090.34], [-3531.55, 5095.21], [-3535.86, 5094.8], [-3537.37, 5110.71], [-3532.87, 5111.14], [-3532.97, 5112.2], [-3525.15, 5112.94], [-3524.9, 5110.24], [-3513.49, 5111.32], [-3514.08, 5117.58], [-3503.63, 5118.58], [-3501.22, 5093.18]],
    doors: [
      { on: [[-3513.49, 5111.32], [-3514.08, 5117.58]], s: 3.14, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3503.03, 5112.32], [-3501.22, 5093.18]], s: 9.61, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house at Chummastrasse 12 (two storeys) under saddle roofs (ridge 14.3; batch 9 of 11/1726/968, 62 m²) and its
    // porch on the south (batch 6). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): off-white render under a top storey of dark logs, green shutters and timber balconies to the valley are
    // guessed after the farmhouses, chalets and barns of the Chummastrasse and the Bockwaldjiweg on the slope above Glaris
    // (1530–1580 m).
    id: 'w213210149', name: 'the house at Chummastrasse 12',
    exclude: [{ x: -3528.6, z: 4543.6, r: 3 }, { x: -3525.9, z: 4549.6, r: 3 }],
    floor: 2.51, storey: 3.16, base: 1.46, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 8.83, colour: C.logs },
    parts: [
      { ring: [[-3524.04, 4549.66], [-3523.61, 4549.8], [-3521.06, 4541.86], [-3534.73, 4537.36]], roof: 0 },
      { ring: [[-3528.14, 4548.33], [-3529.05, 4551.14], [-3524.8, 4552.51], [-3523.9, 4549.71]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3530.43, 14.33, 4542.91, -3535.51, 14.33, 4541.27, -3531.79, 12.67, 4547.15],
        [-3535.51, 14.33, 4541.27, -3536.64, 12.2, 4546.93, -3531.79, 12.67, 4547.15],
        [-3531.79, 12.67, 4547.15, -3536.64, 12.2, 4546.93, -3532.34, 12.01, 4548.84],
        [-3536.64, 12.2, 4546.93, -3536.74, 12.01, 4547.42, -3532.34, 12.01, 4548.84],
        [-3520.43, 12.34, 4541.54, -3522.24, 14.33, 4545.53, -3521.76, 14.33, 4545.69],
        [-3524.05, 12.12, 4550.18, -3523.29, 12.12, 4550.43, -3523.95, 12.27, 4549.88],
        [-3523.95, 12.27, 4549.88, -3523.29, 12.12, 4550.43, -3524.04, 12.35, 4549.66],
        [-3523.29, 12.12, 4550.43, -3521.76, 14.33, 4545.69, -3524.04, 12.35, 4549.66],
        [-3521.76, 14.33, 4545.69, -3522.24, 14.33, 4545.53, -3524.04, 12.35, 4549.66],
        [-3524.04, 12.35, 4549.66, -3522.24, 14.33, 4545.53, -3525.35, 13.45, 4546.63],
        [-3532.27, 12.35, 4546.99, -3532.42, 12.13, 4547.47, -3531.79, 12.35, 4547.15],
        [-3532.42, 12.13, 4547.47, -3528.3, 12.13, 4548.81, -3531.79, 12.35, 4547.15],
        [-3528.3, 12.13, 4548.81, -3528.19, 12.28, 4548.47, -3531.79, 12.35, 4547.15],
        [-3528.19, 12.28, 4548.47, -3528.03, 12.35, 4548.37, -3531.79, 12.35, 4547.15],
        [-3531.79, 12.35, 4547.15, -3528.03, 12.35, 4548.37, -3530.43, 14.33, 4542.91],
        [-3528.03, 12.35, 4548.37, -3525.35, 13.45, 4546.63, -3530.43, 14.33, 4542.91],
        [-3525.35, 13.45, 4546.63, -3522.24, 14.33, 4545.53, -3530.43, 14.33, 4542.9],
        [-3522.24, 14.33, 4545.53, -3520.43, 12.34, 4541.54, -3530.43, 14.33, 4542.9],
        [-3520.43, 12.34, 4541.54, -3534.63, 12.3, 4536.87, -3530.43, 14.33, 4542.9],
        [-3534.63, 12.3, 4536.87, -3534.73, 12.52, 4537.36, -3530.43, 14.33, 4542.9],
        [-3534.73, 12.52, 4537.36, -3535.51, 14.33, 4541.27, -3530.43, 14.33, 4542.9],
        [-3530.43, 14.33, 4542.91, -3525.35, 13.45, 4546.63, -3530.43, 14.33, 4542.9]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3527.16, 12.92, 4552.27, -3527.01, 12.92, 4551.8, -3529.68, 11.48, 4551.47],
        [-3528.62, 11.48, 4548.18, -3529.68, 11.48, 4551.47, -3528.14, 11.75, 4548.33],
        [-3528.14, 11.75, 4548.33, -3529.68, 11.48, 4551.47, -3528.03, 11.82, 4548.37],
        [-3529.68, 11.48, 4551.47, -3527.01, 12.92, 4551.8, -3528.03, 11.82, 4548.37],
        [-3528.03, 11.82, 4548.37, -3527.01, 12.92, 4551.8, -3525.35, 12.92, 4546.63],
        [-3525.35, 12.92, 4546.63, -3527.01, 12.92, 4551.8, -3524.04, 11.81, 4549.66],
        [-3522.36, 11.58, 4545.92, -3523.61, 11.58, 4549.8, -3522.17, 11.48, 4545.98],
        [-3522.17, 11.48, 4545.98, -3523.61, 11.58, 4549.8, -3524.47, 11.48, 4553.14],
        [-3523.61, 11.58, 4549.8, -3523.9, 11.73, 4549.71, -3524.47, 11.48, 4553.14],
        [-3523.9, 11.73, 4549.71, -3524.04, 11.81, 4549.66, -3524.47, 11.48, 4553.14],
        [-3524.04, 11.81, 4549.66, -3527.01, 12.92, 4551.8, -3524.47, 11.48, 4553.14],
        [-3527.01, 12.92, 4551.8, -3527.16, 12.92, 4552.27, -3524.47, 11.48, 4553.14]
      ]
    }],
    steps: [
      [-3532.66, 12.2, 4548.21, -3532.42, 12.13, 4547.47, -3532.27, 12.67, 4546.99],
      [-3532.42, 12.13, 4547.47, -3532.27, 12.35, 4546.99, -3532.27, 12.67, 4546.99],
      [-3532.27, 12.67, 4546.99, -3532.27, 12.35, 4546.99, -3531.79, 12.67, 4547.15],
      [-3530.43, 14.33, 4542.91, -3531.79, 12.67, 4547.15, -3531.79, 12.35, 4547.15],
      [-3531.79, 12.67, 4547.15, -3532.27, 12.35, 4546.99, -3531.79, 12.35, 4547.15],
      [-3528.03, 12.35, 4548.37, -3531.79, 12.35, 4547.15, -3528.14, 12.28, 4548.33]
    ],
    outline: [[-3523.9, 4549.71], [-3523.61, 4549.8], [-3521.06, 4541.86], [-3534.73, 4537.36], [-3524.04, 4549.66], [-3528.14, 4548.33], [-3529.05, 4551.14], [-3524.8, 4552.51]],
    balconies: [
      { on: [[-3523.61, 4549.8], [-3521.06, 4541.86]], s0: 0.5, s1: 7.75, floors: [5.67, 8.83], depth: 1.3, rail: 'timber' },
      { on: [[-3529.05, 4551.14], [-3524.8, 4552.51]], s0: 0.5, s1: 3.75, floors: [5.67, 8.83], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3523.9, 4549.71], [-3528.14, 4548.33]], s: 2.23, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3530.97, 4543.67, 15.23]]
  },
  {
    // A barn of 1900 at Lärchenweg 7.1 under a saddle roof (ridge 55.8; batch 1 of 11/1726/970, 60 m²) and its lean-to on
    // the east (batch 0, which OpenStreetMap lacks). No photograph shows it (Mapillary has no views here; no web search
    // for an unnamed building): weathered grey boards over a rubble foot are guessed after the barns and houses of the
    // Lärchenweg and the Lengmattastrasse high on the slope above Glaris (about 1600–1630 m).
    id: 'w128856447', name: 'the barn at Lärchenweg 7.1',
    exclude: [{ x: -3526.6, z: 4305.4, r: 3 }, { x: -3522.8, z: 4309.4, r: 3 }],
    floor: 43.96, storey: 3.3, base: 42.91, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 47.26, colour: C.greyLogs },
    winUpTo: 47.26,
    parts: [
      { ring: [[-3527, 4310.98], [-3532.18, 4305.68], [-3526.34, 4299.98], [-3521.16, 4305.29]], roof: 0 },
      { ring: [[-3521.33, 4305.45], [-3526.84, 4310.83], [-3524.28, 4313.44], [-3518.77, 4308.06]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3523.97, 55.84, 4308.03, -3529.15, 55.84, 4302.73, -3533.24, 54.08, 4305.67],
        [-3533.24, 54.08, 4305.67, -3529.15, 55.84, 4302.73, -3529.67, 55.84, 4302.19],
        [-3529.67, 55.84, 4302.19, -3529.15, 55.84, 4302.73, -3526.33, 54.14, 4298.92],
        [-3529.15, 55.84, 4302.73, -3523.97, 55.84, 4308.03, -3526.33, 54.14, 4298.92],
        [-3526.33, 54.14, 4298.92, -3523.97, 55.84, 4308.03, -3520.1, 54.14, 4305.3],
        [-3520.1, 54.14, 4305.3, -3523.97, 55.84, 4308.03, -3523.45, 55.84, 4308.56],
        [-3523.45, 55.84, 4308.56, -3523.97, 55.84, 4308.03, -3527.01, 54.08, 4312.05],
        [-3523.97, 55.84, 4308.03, -3533.24, 54.08, 4305.67, -3527.01, 54.08, 4312.05]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3521.33, 52.54, 4305.45, -3521.68, 52.54, 4305.8, -3518.77, 52.41, 4308.06],
        [-3518.77, 52.41, 4308.06, -3521.68, 52.54, 4305.8, -3524.28, 52.41, 4313.44],
        [-3521.68, 52.54, 4305.8, -3526.48, 52.54, 4310.48, -3524.28, 52.41, 4313.44],
        [-3526.48, 52.54, 4310.48, -3526.84, 52.54, 4310.83, -3524.28, 52.41, 4313.44]
      ]
    }],
    outline: [[-3521.16, 4305.29], [-3526.34, 4299.98], [-3532.18, 4305.68], [-3527, 4310.98], [-3526.84, 4310.83], [-3524.28, 4313.44], [-3518.77, 4308.06], [-3521.33, 4305.45]],
    doors: [
      { on: [[-3526.34, 4299.98], [-3532.18, 4305.68]], s: 4.08, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of 1998 at Chummastrasse 12a under a saddle roof (ridge 13.2; batch 10 of 11/1726/968, 127 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): white render under a top
    // storey of larch boards, dark frames and a glass balcony to the valley are guessed after the houses of today in the
    // farmhouses, chalets and barns of the Chummastrasse and the Bockwaldjiweg on the slope above Glaris (1530–1580 m).
    id: 'w213210160', name: 'the house at Chummastrasse 12a',
    exclude: [{ x: -3521.5, z: 4504.1, r: 3 }],
    floor: 0.65, storey: 2.65, base: -0.4, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 8.6, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-3520.06, 4512.13], [-3513.98, 4501.51], [-3522.83, 4496.21], [-3528.97, 4506.94]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3519.7, 10.86, 4513.5, -3525.16, 13.19, 4509.16, -3525.66, 13.19, 4510.03],
        [-3525.66, 13.19, 4510.03, -3525.16, 13.19, 4509.16, -3530.34, 11.47, 4507.3],
        [-3525.16, 13.19, 4509.16, -3519.04, 13.19, 4498.48, -3530.34, 11.47, 4507.3],
        [-3530.34, 11.47, 4507.3, -3519.04, 13.19, 4498.48, -3523.19, 11.47, 4494.83],
        [-3523.19, 11.47, 4494.83, -3519.04, 13.19, 4498.48, -3518.54, 13.19, 4497.62],
        [-3518.54, 13.19, 4497.62, -3519.04, 13.19, 4498.48, -3512.62, 10.86, 4501.16],
        [-3519.04, 13.19, 4498.48, -3525.16, 13.19, 4509.16, -3512.62, 10.86, 4501.16],
        [-3525.16, 13.19, 4509.16, -3519.7, 10.86, 4513.5, -3512.62, 10.86, 4501.16]
      ]
    }],
    outline: [[-3520.06, 4512.13], [-3513.98, 4501.51], [-3522.83, 4496.21], [-3528.97, 4506.94]],
    balconies: [
      { on: [[-3520.06, 4512.13], [-3513.98, 4501.51]], s0: 0.5, s1: 11.5, floors: [3.3, 5.95, 8.6], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[-3520.06, 4512.13], [-3513.98, 4501.51]], s: 6.12, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ],
    chimneys: [[-3522.39, 4506.13, 14.09]]
  },
  {
    // A house at Chummastrasse 16 (two storeys) under a saddle roof (ridge −11.7; batch 6 of 11/1726/967, 85 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): a Walser house is guessed
    // after the farmhouses, chalets and barns of the Chummastrasse and the Bockwaldjiweg on the slope above Glaris
    // (1530–1580 m): a whitewashed ground floor under dark logs, brown shutters, a carved balcony to the valley.
    id: 'w213210151', name: 'the farmhouse at Chummastrasse 16',
    exclude: [{ x: -3516.3, z: 4645.9, r: 3 }],
    floor: -21.81, storey: 2.7, base: -22.86, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -16.41, colour: C.logs },
    parts: [
      { ring: [[-3512.08, 4651.84], [-3513.49, 4647.33], [-3511.82, 4646.8], [-3514.46, 4638.39], [-3521.04, 4640.46], [-3516.98, 4653.38]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3518.94, -11.73, 4638.75, -3518.64, -11.73, 4639.71, -3513.81, -13.72, 4637.14],
        [-3510.57, -13.72, 4647.46, -3513.81, -13.72, 4637.14, -3512.24, -13.07, 4647.98],
        [-3513.81, -13.72, 4637.14, -3518.64, -11.73, 4639.71, -3512.24, -13.07, 4647.98],
        [-3518.64, -11.73, 4639.71, -3514.58, -11.73, 4652.62, -3512.24, -13.07, 4647.98],
        [-3512.24, -13.07, 4647.98, -3514.58, -11.73, 4652.62, -3510.82, -13.07, 4652.49],
        [-3510.82, -13.07, 4652.49, -3514.58, -11.73, 4652.62, -3514.28, -11.73, 4653.58],
        [-3514.28, -11.73, 4653.58, -3514.58, -11.73, 4652.62, -3517.64, -13.05, 4654.63],
        [-3514.58, -11.73, 4652.62, -3518.64, -11.73, 4639.71, -3517.64, -13.05, 4654.63],
        [-3517.64, -13.05, 4654.63, -3518.64, -11.73, 4639.71, -3522.3, -13.05, 4639.81],
        [-3518.64, -11.73, 4639.71, -3518.94, -11.73, 4638.75, -3522.3, -13.05, 4639.81]
      ]
    }],
    outline: [[-3512.08, 4651.84], [-3513.49, 4647.33], [-3511.82, 4646.8], [-3514.46, 4638.39], [-3521.04, 4640.46], [-3516.98, 4653.38]],
    balconies: [
      { on: [[-3516.98, 4653.38], [-3512.08, 4651.84]], s0: 0.5, s1: 4.5, floors: [-19.11, -16.41], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3516.98, 4653.38], [-3512.08, 4651.84]], s: 2.57, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3518.17, 4644.21, -10.83]]
  },
  {
    // A flat-roofed annex without an address in the register west of the Sporthotel Spinabad by the Landwasserstrasse (to
    // −85.7; batch 1 of 11/1726/960, 89 m²). No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): white render, dark frames, an eaves slab and a garage door to the road are guessed after the
    // houses by the Spinabad on the Landwasserstrasse at Glaris.
    id: 'w1531327342', name: 'the annex west of the Spinabad',
    exclude: [{ x: -3511.8, z: 5353.8, r: 3 }],
    floor: -93.24, storey: 2.65, base: -94.29, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-3510.52, 5345.52], [-3510.64, 5345.43], [-3518.34, 5355.64], [-3509.84, 5362.06], [-3505.71, 5356.58], [-3506.15, 5356.26], [-3505.23, 5355], [-3513.16, 5349.01]], top: -85.67 }
    ],
    roofs: [],
    outline: [[-3510.52, 5345.52], [-3510.64, 5345.43], [-3518.34, 5355.64], [-3509.84, 5362.06], [-3505.71, 5356.58], [-3506.15, 5356.26], [-3505.23, 5355], [-3513.16, 5349.01]],
    cornice: { out: 0.25, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-3510.64, 5345.43], [-3518.34, 5355.64]], s: 6.39, w: 1.4, colour: [0.2, 0.2, 0.21] },
      { on: [[-3510.64, 5345.43], [-3518.34, 5355.64]], s: 6.39, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A house at Lärchenweg 5 (three storeys in the register) under a saddle roof (ridge 72.2; batch 0 of 11/1727/971, 119
    // m²) and its annex on the west (batch 1, 28 m²). No photograph shows it (Mapillary has no views here; no web search
    // for an unnamed building): a Walser house is guessed after the barns and houses of the Lärchenweg and the
    // Lengmattastrasse high on the slope above Glaris (about 1600–1630 m): a whitewashed ground floor under two storeys of
    // dark logs, green shutters, a carved balcony to the valley.
    id: 'w128856433', name: 'the farmhouse at Lärchenweg 5',
    exclude: [{ x: -3505.9, z: 4204.5, r: 3 }, { x: -3499.8, z: 4206.7, r: 3 }],
    floor: 60.78, storey: 2.87, base: 59.73, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 63.65, colour: C.logs },
    parts: [
      { ring: [[-3506.4, 4208.67], [-3506.74, 4209.03], [-3509.53, 4206.23], [-3504.28, 4200.06], [-3502.27, 4201.97]], roof: 0 },
      { ring: [[-3506.89, 4208.2], [-3500.23, 4214.52], [-3492.09, 4205.94], [-3499.43, 4198.98], [-3507.05, 4207.01]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3502.81, 72.51, 4201.45, -3504.67, 71.74, 4200.52, -3507.18, 72.51, 4206.06],
        [-3504.67, 71.74, 4200.52, -3509.52, 71.74, 4206.22, -3507.18, 72.51, 4206.06],
        [-3507.18, 72.51, 4206.06, -3509.52, 71.74, 4206.22, -3507.57, 71.93, 4207.56],
        [-3507.57, 71.93, 4207.56, -3506.79, 71.73, 4208.98, -3506.9, 71.94, 4208.2],
        [-3506.9, 71.94, 4208.2, -3506.79, 71.73, 4208.98, -3506.4, 71.71, 4208.67],
        [-3506.39, 71.7, 4208.68, -3506.79, 71.73, 4208.98, -3506.22, 71.62, 4208.84],
        [-3506.22, 71.62, 4208.84, -3506.79, 71.73, 4208.98, -3506.74, 71.62, 4209.39],
        [-3506.79, 71.73, 4208.98, -3507.57, 71.93, 4207.56, -3506.74, 71.62, 4209.39],
        [-3506.74, 71.62, 4209.39, -3507.57, 71.93, 4207.56, -3509.87, 71.62, 4206.24],
        [-3507.57, 71.93, 4207.56, -3509.52, 71.74, 4206.22, -3509.87, 71.62, 4206.24],
        [-3509.52, 71.74, 4206.22, -3504.67, 71.74, 4200.52, -3509.87, 71.62, 4206.24],
        [-3509.87, 71.62, 4206.24, -3504.67, 71.74, 4200.52, -3504.3, 71.62, 4199.69],
        [-3504.3, 71.62, 4199.69, -3504.67, 71.74, 4200.52, -3502.64, 72.51, 4201.27],
        [-3504.67, 71.74, 4200.52, -3502.81, 72.51, 4201.45, -3502.64, 72.51, 4201.27],
        [-3502.1, 72.25, 4201.79, -3502.64, 72.51, 4201.27, -3502.27, 72.25, 4201.97],
        [-3502.64, 72.51, 4201.27, -3502.81, 72.51, 4201.45, -3502.27, 72.25, 4201.97],
        [-3502.81, 72.51, 4201.45, -3507.18, 72.51, 4206.06, -3502.27, 72.25, 4201.97],
        [-3502.27, 72.25, 4201.97, -3507.18, 72.51, 4206.06, -3507.05, 72.25, 4207.02],
        [-3507.18, 72.51, 4206.06, -3507.57, 71.93, 4207.56, -3507.05, 72.25, 4207.02]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3503.57, 72.2, 4203.34, -3496.22, 72.2, 4210.3, -3491.03, 69.43, 4205.91],
        [-3491.03, 69.43, 4205.91, -3496.22, 72.2, 4210.3, -3495.68, 72.2, 4210.82],
        [-3495.68, 72.2, 4210.82, -3496.22, 72.2, 4210.3, -3500.2, 69.43, 4215.58],
        [-3500.2, 69.43, 4215.58, -3496.22, 72.2, 4210.3, -3506.74, 69.43, 4209.39],
        [-3496.22, 72.2, 4210.3, -3503.57, 72.2, 4203.34, -3506.74, 69.43, 4209.39],
        [-3508.63, 69.43, 4207.59, -3506.74, 69.43, 4209.39, -3507.18, 70.32, 4206.06],
        [-3506.74, 69.43, 4209.39, -3503.57, 72.2, 4203.34, -3507.18, 70.32, 4206.06],
        [-3507.18, 70.32, 4206.06, -3503.57, 72.2, 4203.34, -3504.11, 72.2, 4202.82],
        [-3504.11, 72.2, 4202.82, -3503.57, 72.2, 4203.34, -3499.46, 69.43, 4197.92],
        [-3503.57, 72.2, 4203.34, -3491.03, 69.43, 4205.91, -3499.46, 69.43, 4197.92]
      ]
    }],
    outline: [[-3506.4, 4208.67], [-3500.23, 4214.52], [-3492.09, 4205.94], [-3499.43, 4198.98], [-3502.27, 4201.97], [-3504.28, 4200.06], [-3509.53, 4206.23], [-3506.74, 4209.03]],
    balconies: [
      { on: [[-3500.23, 4214.52], [-3492.09, 4205.94]], s0: 0.5, s1: 11.25, floors: [63.65, 66.52], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3504.28, 4200.06], [-3509.53, 4206.23]], s: 4.05, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3504.94, 4205, 73.41]]
  },
  {
    // A barn of 1900 at Chummastrasse 16.1 under saddle roofs (ridge −10.3; batches 4 and 5 of 11/1726/967, 80 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot with a row of small windows, a hay door and a stable door are guessed after the farmhouses, chalets and barns
    // of the Chummastrasse and the Bockwaldjiweg on the slope above Glaris (1530–1580 m).
    id: 'w213210217', name: 'the barn at Chummastrasse 16.1',
    exclude: [{ x: -3502.9, z: 4651.2, r: 3 }, { x: -3504.6, z: 4646.3, r: 3 }],
    floor: -21.75, storey: 3.22, base: -22.8, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -18.53, colour: C.barn },
    winUpTo: -18.53,
    parts: [
      { ring: [[-3507.34, 4650.9], [-3505.8, 4654.57], [-3498.53, 4651.53], [-3500.06, 4647.87]], roof: 0 },
      { ring: [[-3509.33, 4644.62], [-3502.62, 4641.81], [-3500.01, 4648.03], [-3506.73, 4650.84]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3507.34, -12.24, 4650.9, -3505.8, -13.05, 4654.57, -3506.73, -12.27, 4650.84],
        [-3506.73, -12.27, 4650.84, -3505.8, -13.05, 4654.57, -3503.5, -12.27, 4649.5],
        [-3500.06, -12.24, 4647.87, -3500.01, -12.27, 4648.03, -3498.53, -13.05, 4651.53],
        [-3500.01, -12.27, 4648.03, -3503.5, -12.27, 4649.5, -3498.53, -13.05, 4651.53],
        [-3503.5, -12.27, 4649.5, -3505.8, -13.05, 4654.57, -3498.53, -13.05, 4651.53],
        [-3506.8, -12.24, 4650.68, -3507.34, -12.24, 4650.9, -3506.73, -12.27, 4650.84]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3505.94, -10.34, 4643.2, -3503.33, -10.34, 4649.42, -3498.71, -12.11, 4648.57],
        [-3498.71, -12.11, 4648.57, -3503.33, -10.34, 4649.42, -3502.95, -10.34, 4650.34],
        [-3502.95, -10.34, 4650.34, -3503.33, -10.34, 4649.42, -3507.27, -12.11, 4652.15],
        [-3503.33, -10.34, 4649.42, -3505.94, -10.34, 4643.2, -3507.27, -12.11, 4652.15],
        [-3507.27, -12.11, 4652.15, -3505.94, -10.34, 4643.2, -3510.64, -12.11, 4644.08],
        [-3510.64, -12.11, 4644.08, -3505.94, -10.34, 4643.2, -3506.32, -10.34, 4642.27],
        [-3506.32, -10.34, 4642.27, -3505.94, -10.34, 4643.2, -3502.08, -12.11, 4640.5],
        [-3505.94, -10.34, 4643.2, -3498.71, -12.11, 4648.57, -3502.08, -12.11, 4640.5]
      ]
    }],
    outline: [[-3502.62, 4641.81], [-3509.33, 4644.62], [-3506.8, 4650.67], [-3507.34, 4650.9], [-3505.8, 4654.57], [-3498.53, 4651.53]],
    doors: [
      { on: [[-3505.8, 4654.57], [-3498.53, 4651.53]], s: 3.94, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The Sporthotel Spinabad (Spinabad in the register; three storeys) by the Landwasserstrasse: its long block under a
    // saddle roof (ridge −77.0; batch 2 of 11/1726/960, 206 m²) and the taller block behind it on the south-east (batch 0,
    // 136 m², flat in the survey to −75.8, under a saddle roof here). Photographs of its own (the group-house and travel
    // pages, sure: the name painted on it, the white block over the road and the railway at Spina) show white render, dark
    // red-brown window frames without shutters, a grey plinth, `Sporthotel · Spinabad` painted along the long front to the
    // road between the second and third storey's windows, a dark roof; built after them.
    id: 'w221129674', name: 'the Sporthotel Spinabad at Landwasserstrasse 39',
    exclude: [{ x: -3503, z: 5344.4, r: 3 }, { x: -3495.4, z: 5347, r: 3 }],
    floor: -92.99, storey: 3.3, base: -94.04, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-3500.85, 5350.22], [-3504.74, 5355.37], [-3513.16, 5349.01], [-3501.52, 5333.59], [-3492.84, 5340.14]], roof: 0 },
      { ring: [[-3495.4, 5354.65], [-3504.2, 5348], [-3497.84, 5339.57], [-3486.6, 5348.05], [-3490.38, 5353.06], [-3492.81, 5351.23]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3509.39, -79.39, 5343.78, -3508.94, -77, 5352.2, -3505.79, -77.4, 5346.5],
        [-3503.41, -79.39, 5335.85, -3499.8, -77.4, 5338.57, -3497.3, -77, 5336.78],
        [-3499.8, -77.4, 5338.57, -3505.79, -77.4, 5346.5, -3497.3, -77, 5336.78],
        [-3505.79, -77.4, 5346.5, -3508.94, -77, 5352.2, -3497.3, -77, 5336.78],
        [-3497.99, -77.54, 5339.77, -3497.3, -77, 5336.78, -3504.05, -77.54, 5347.8],
        [-3497.3, -77, 5336.78, -3508.94, -77, 5352.2, -3504.05, -77.54, 5347.8],
        [-3504.05, -77.54, 5347.8, -3508.94, -77, 5352.2, -3500.85, -79.3, 5350.22],
        [-3500.05, -79.73, 5350.82, -3500.85, -79.3, 5350.22, -3504.54, -79.73, 5356.77],
        [-3500.85, -79.3, 5350.22, -3508.94, -77, 5352.2, -3504.54, -79.73, 5356.77],
        [-3504.54, -79.73, 5356.77, -3508.94, -77, 5352.2, -3509.54, -77, 5353],
        [-3509.54, -77, 5353, -3508.94, -77, 5352.2, -3514.56, -79.76, 5349.21],
        [-3508.94, -77, 5352.2, -3509.39, -79.39, 5343.78, -3514.56, -79.76, 5349.21],
        [-3514.56, -79.76, 5349.21, -3509.39, -79.39, 5343.78, -3501.71, -79.76, 5332.19],
        [-3509.39, -79.39, 5343.78, -3503.41, -79.39, 5335.85, -3501.71, -79.76, 5332.19],
        [-3503.41, -79.39, 5335.85, -3497.3, -77, 5336.78, -3501.71, -79.76, 5332.19],
        [-3501.71, -79.76, 5332.19, -3497.3, -77, 5336.78, -3496.69, -77, 5335.98],
        [-3496.69, -77, 5335.98, -3497.3, -77, 5336.78, -3491.44, -79.87, 5339.94],
        [-3497.3, -77, 5336.78, -3497.99, -77.54, 5339.77, -3491.44, -79.87, 5339.94],
        [-3497.99, -77.54, 5339.77, -3494.53, -79.43, 5342.37, -3491.44, -79.87, 5339.94],
        [-3494.53, -79.43, 5342.37, -3493.85, -79.81, 5342.89, -3491.44, -79.87, 5339.94],
        [-3493.85, -79.81, 5342.89, -3493.74, -79.87, 5342.98, -3491.44, -79.87, 5339.94],
        [-3503.41, -77.77, 5335.85, -3509.39, -77.77, 5343.78, -3499.8, -77.4, 5338.57],
        [-3509.39, -77.77, 5343.78, -3505.79, -77.4, 5346.5, -3499.8, -77.4, 5338.57]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3493.22, -78.46, 5357.33, -3502.82, -78.46, 5350.08, -3499.34, -75.83, 5345.47],
        [-3493.22, -78.46, 5357.33, -3499.34, -75.83, 5345.47, -3489.74, -75.83, 5352.72],
        [-3495.85, -78.46, 5340.86, -3486.25, -78.46, 5348.11, -3489.74, -75.83, 5352.72],
        [-3495.85, -78.46, 5340.86, -3489.74, -75.83, 5352.72, -3499.34, -75.83, 5345.47]
      ]
    }],
    outline: [[-3492.84, 5340.14], [-3501.52, 5333.59], [-3513.16, 5349.01], [-3504.74, 5355.37], [-3501, 5350.42], [-3495.4, 5354.65], [-3492.81, 5351.23], [-3490.38, 5353.06], [-3486.6, 5348.05], [-3494.43, 5342.14]],
    doors: [
      { on: [[-3501.52, 5333.59], [-3513.16, 5349.01]], s: 9.66, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ],
    letters: [
      { on: [[-3501.52, 5333.59], [-3513.16, 5349.01]], s: 9.66, w: 11, y0: -83.65, y1: -82.28, o: 0.04, key: 'spinabad' }
    ]
  },
  {
    // The Spinabad's annex (Hotelanbau Spinabad in the register, 1900) north-east of the hotel under a roof of very low
    // pitch (−79.4; batch 4 of 11/1726/961, 247 m², which holds OpenStreetMap's w1531327340, the round's ge-w, too). The
    // hotel's aerial photograph (fairly sure: the low white wing beside the block) shows white render, dark frames and a
    // near flat roof; built after it.
    id: 'w1531327341', name: 'the hotel annex at Landwasserstrasse 39a',
    exclude: [{ x: -3490.2, z: 5328.5, r: 3 }],
    floor: -92.64, storey: 3.11, base: -93.69, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    also: ['w1531327340'],
    parts: [
      { ring: [[-3493.47, 5325.92], [-3486.06, 5316.11], [-3478.22, 5322.02], [-3485.68, 5331.9], [-3486.1, 5331.58], [-3493.08, 5340.83], [-3493.26, 5340.7], [-3492.84, 5340.14], [-3501.52, 5333.59], [-3501.94, 5334.15], [-3502.21, 5333.95], [-3495.18, 5324.63]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3491.78, -79.65, 5327.29, -3489.56, -79.41, 5328.96, -3491.73, -79.65, 5327.23],
        [-3493.47, -79.85, 5325.92, -3491.73, -79.65, 5327.23, -3486.06, -79.85, 5316.11],
        [-3486.06, -79.85, 5316.11, -3491.73, -79.65, 5327.23, -3482.11, -79.4, 5319.09],
        [-3491.73, -79.65, 5327.23, -3489.56, -79.41, 5328.96, -3482.11, -79.4, 5319.09],
        [-3486.1, -79.7, 5331.58, -3485.68, -79.74, 5331.9, -3486.05, -79.7, 5331.52],
        [-3485.68, -79.74, 5331.9, -3478.22, -79.74, 5322.02, -3486.05, -79.7, 5331.52],
        [-3486.05, -79.7, 5331.52, -3478.22, -79.74, 5322.02, -3486.61, -79.65, 5331.1],
        [-3478.22, -79.74, 5322.02, -3482.11, -79.4, 5319.09, -3486.61, -79.65, 5331.1],
        [-3482.11, -79.4, 5319.09, -3489.56, -79.41, 5328.96, -3486.61, -79.65, 5331.1],
        [-3489.56, -79.41, 5328.96, -3486.65, -79.65, 5331.16, -3486.61, -79.65, 5331.1],
        [-3486.05, -79.65, 5331.52, -3486.61, -79.65, 5331.1, -3486.1, -79.65, 5331.58],
        [-3486.61, -79.65, 5331.1, -3486.65, -79.65, 5331.16, -3486.1, -79.65, 5331.58],
        [-3493.26, -79.65, 5340.7, -3493.08, -79.65, 5340.83, -3492.84, -79.65, 5340.14],
        [-3493.08, -79.65, 5340.83, -3486.1, -79.65, 5331.58, -3492.84, -79.65, 5340.14],
        [-3486.1, -79.65, 5331.58, -3486.65, -79.65, 5331.16, -3492.84, -79.65, 5340.14],
        [-3486.65, -79.65, 5331.16, -3491.78, -79.65, 5327.29, -3492.84, -79.65, 5340.14],
        [-3492.84, -79.65, 5340.14, -3491.78, -79.65, 5327.29, -3501.52, -79.65, 5333.59],
        [-3501.94, -79.65, 5334.15, -3501.52, -79.65, 5333.59, -3502.21, -79.65, 5333.95],
        [-3502.21, -79.65, 5333.95, -3501.52, -79.65, 5333.59, -3495.18, -79.65, 5324.63],
        [-3501.52, -79.65, 5333.59, -3491.78, -79.65, 5327.29, -3495.18, -79.65, 5324.63],
        [-3491.78, -79.65, 5327.29, -3491.73, -79.65, 5327.23, -3495.18, -79.65, 5324.63]
      ]
    }],
    outline: [[-3493.47, 5325.92], [-3486.06, 5316.11], [-3478.22, 5322.02], [-3485.68, 5331.9], [-3486.1, 5331.58], [-3493.08, 5340.83], [-3493.26, 5340.7], [-3492.84, 5340.14], [-3501.52, 5333.59], [-3501.94, 5334.15], [-3502.21, 5333.95], [-3495.18, 5324.63]],
    doors: [
      { on: [[-3495.18, 5324.63], [-3502.21, 5333.95]], s: 5.84, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house without an address in the register south of the Sporthotel Spinabad: a block flat in the survey to −76.8
    // (batch 3 of 11/1726/960, 160 m²) and its lower wing on the west (batch 4, 52 m², to −82.5), both flat-roofed as
    // surveyed. No photograph shows it (Mapillary has no views here; no web search for an unnamed building): off-white
    // render, brown shutters and eaves slabs are guessed after the houses by the Spinabad on the Landwasserstrasse at
    // Glaris.
    id: 'w1531327343', name: 'the house south of the Spinabad',
    exclude: [{ x: -3497.9, z: 5355.9, r: 3 }, { x: -3491, z: 5359.1, r: 3 }],
    floor: -91.05, storey: 2.79, base: -92.1, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-3505.23, 5355], [-3506.15, 5356.26], [-3500.44, 5360.38], [-3499.66, 5359.29], [-3496.56, 5361.63], [-3496.27, 5361.22], [-3499.59, 5358.72], [-3495.96, 5353.91], [-3500.85, 5350.22], [-3504.74, 5355.37]], top: -82.53 },
      { ring: [[-3496.36, 5353.61], [-3500.29, 5358.82], [-3488.84, 5367.46], [-3481.74, 5358.06], [-3489.85, 5351.94], [-3490.43, 5352.71], [-3492.86, 5350.88], [-3495.44, 5354.3]], top: -76.81 }
    ],
    roofs: [],
    outline: [[-3499.66, 5359.29], [-3488.84, 5367.46], [-3481.74, 5358.06], [-3489.85, 5351.94], [-3490.43, 5352.71], [-3492.86, 5350.88], [-3495.44, 5354.3], [-3500.85, 5350.22], [-3504.74, 5355.37], [-3505.23, 5355], [-3506.15, 5356.26], [-3500.44, 5360.38]],
    cornice: { out: 0.25, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-3492.86, 5350.88], [-3495.44, 5354.3]], s: 2.14, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house at Chummastrasse 10 (two storeys) under a saddle roof (ridge 5.3; batch 5 of 11/1727/968, 157 m²) and its
    // flat-roofed annex on the south (batch 2, 54 m², to −1.9). No photograph shows it (Mapillary has no views here; no
    // web search for an unnamed building): pale yellow render under a top storey of dark logs, green shutters and timber
    // balconies to the valley are guessed after the farmhouses, chalets and barns of the Chummastrasse and the
    // Bockwaldjiweg on the slope above Glaris (1530–1580 m); the annex of render with a garage door.
    id: 'w213210169', name: 'the house at Chummastrasse 10',
    exclude: [{ x: -3484.2, z: 4491.1, r: 3 }, { x: -3486.4, z: 4501.4, r: 3 }],
    floor: -8.03, storey: 3.22, base: -9.08, colour: C.paleYellow, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -1.59, colour: C.logs },
    parts: [
      { ring: [[-3476.74, 4485.83], [-3486.45, 4482.45], [-3491.59, 4497.47], [-3486.67, 4499.18], [-3486.33, 4498.2], [-3481.61, 4499.84]], roof: 0 },
      { ring: [[-3486.33, 4498.2], [-3486.67, 4499.18], [-3491.22, 4497.59], [-3492.72, 4501.89], [-3482.98, 4505.28], [-3480.25, 4497.45], [-3480.72, 4497.29], [-3481.61, 4499.84]], top: -1.88, timber: 'none' }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3488.76, 5.28, 4489.19, -3479.08, 5.28, 4492.56, -3476.1, 2.04, 4485.52],
        [-3476.1, 2.04, 4485.52, -3479.08, 5.28, 4492.56, -3478.61, 5.28, 4492.72],
        [-3478.61, 5.28, 4492.72, -3479.08, 5.28, 4492.56, -3481.31, 2.2, 4500.48],
        [-3481.31, 2.2, 4500.48, -3479.08, 5.28, 4492.56, -3486.02, 2.2, 4498.84],
        [-3479.08, 5.28, 4492.56, -3488.76, 5.28, 4489.19, -3486.02, 2.2, 4498.84],
        [-3486.37, 1.81, 4499.81, -3486.02, 2.2, 4498.84, -3492.22, 1.81, 4497.78],
        [-3486.02, 2.2, 4498.84, -3488.76, 5.28, 4489.19, -3492.22, 1.81, 4497.78],
        [-3492.22, 1.81, 4497.78, -3488.76, 5.28, 4489.19, -3489.23, 5.28, 4489.02],
        [-3489.23, 5.28, 4489.02, -3488.76, 5.28, 4489.19, -3486.76, 2.04, 4481.81],
        [-3488.76, 5.28, 4489.19, -3476.1, 2.04, 4485.52, -3486.76, 2.04, 4481.81]
      ]
    }],
    outline: [[-3476.74, 4485.83], [-3486.45, 4482.45], [-3491.59, 4497.47], [-3491.22, 4497.6], [-3492.72, 4501.89], [-3482.98, 4505.28], [-3480.25, 4497.45], [-3480.72, 4497.29]],
    cornice: { out: 0.2, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[-3481.61, 4499.84], [-3476.74, 4485.83]], s0: 2.75, s1: 14.25, floors: [-4.81, -1.59], depth: 1.3, rail: 'timber' },
      { on: [[-3481.61, 4499.84], [-3476.74, 4485.83]], s0: 4.75, s1: 10.5, floors: [1.63], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3481.61, 4499.84], [-3476.74, 4485.83]], s: 7.42, w: 1.1, colour: [0.22, 0.11, 0.05] },
      { on: [[-3482.98, 4505.28], [-3480.25, 4497.45]], s: 2.07, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ],
    chimneys: [[-3482.03, 4490.58, 6.18]]
  },
  {
    // The house Amselfluh at Chummastrasse 14 (two storeys) under a saddle roof (ridge −0.3; batch 2 of 11/1727/967, 143
    // m²) and its porch on the south-west (batch 0). No photograph shows it (Mapillary has no views here; the web search
    // for its name found other houses): cream render under a top storey of dark logs, green shutters and timber balconies
    // to the valley are guessed after the farmhouses, chalets and barns of the Chummastrasse and the Bockwaldjiweg on the
    // slope above Glaris (1530–1580 m).
    id: 'w213210192', name: 'Amselfluh at Chummastrasse 14',
    exclude: [{ x: -3486.3, z: 4585.3, r: 3 }, { x: -3488.8, z: 4589.6, r: 3 }],
    floor: -10.49, storey: 2.67, base: -11.54, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -5.15, colour: C.logs },
    parts: [
      { ring: [[-3480.98, 4593.14], [-3476.85, 4585.72], [-3491.62, 4577.5], [-3495.75, 4584.91]], roof: 0 },
      { ring: [[-3490.62, 4587.77], [-3491.65, 4589.61], [-3486.74, 4592.34], [-3485.71, 4590.5]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3494.24, -0.28, 4580.66, -3493.58, -0.28, 4581.03, -3491.91, -2.38, 4576.48],
        [-3491.91, -2.38, 4576.48, -3493.58, -0.28, 4581.03, -3475.83, -2.38, 4585.43],
        [-3493.58, -0.28, 4581.03, -3478.82, -0.28, 4589.25, -3475.83, -2.38, 4585.43],
        [-3475.83, -2.38, 4585.43, -3478.82, -0.28, 4589.25, -3478.17, -0.28, 4589.62],
        [-3478.17, -0.28, 4589.62, -3478.82, -0.28, 4589.25, -3480.69, -2.44, 4594.15],
        [-3486.08, -2.44, 4591.16, -3480.69, -2.44, 4594.15, -3485.74, -2.15, 4590.55],
        [-3480.69, -2.44, 4594.15, -3478.82, -0.28, 4589.25, -3485.74, -2.15, 4590.55],
        [-3485.74, -2.15, 4590.55, -3478.82, -0.28, 4589.25, -3485.75, -2.13, 4590.48],
        [-3485.75, -2.13, 4590.48, -3478.82, -0.28, 4589.25, -3486.74, -0.72, 4586.06],
        [-3478.82, -0.28, 4589.25, -3493.58, -0.28, 4581.03, -3486.74, -0.72, 4586.06],
        [-3486.74, -0.72, 4586.06, -3493.58, -0.28, 4581.03, -3490.6, -2.11, 4587.73],
        [-3490.99, -2.44, 4588.42, -3490.62, -2.13, 4587.77, -3496.77, -2.44, 4585.2],
        [-3490.62, -2.13, 4587.77, -3490.6, -2.11, 4587.73, -3496.77, -2.44, 4585.2],
        [-3490.6, -2.11, 4587.73, -3493.58, -0.28, 4581.03, -3496.77, -2.44, 4585.2],
        [-3493.58, -0.28, 4581.03, -3494.24, -0.28, 4580.66, -3496.77, -2.44, 4585.2]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3486.54, -1.69, 4593.02, -3489.41, -0.03, 4590.85, -3489.66, -0.03, 4591.29],
        [-3489.66, -0.03, 4591.29, -3489.41, -0.03, 4590.85, -3492.33, -1.69, 4589.8],
        [-3491.06, -1.69, 4587.52, -3492.33, -1.69, 4589.8, -3490.65, -1.43, 4587.75],
        [-3492.33, -1.69, 4589.8, -3489.41, -0.03, 4590.85, -3490.65, -1.43, 4587.75],
        [-3490.65, -1.43, 4587.75, -3489.41, -0.03, 4590.85, -3490.6, -1.41, 4587.73],
        [-3490.6, -1.41, 4587.73, -3489.41, -0.03, 4590.85, -3486.74, -0.03, 4586.06],
        [-3486.74, -0.03, 4586.06, -3489.41, -0.03, 4590.85, -3485.75, -1.43, 4590.48],
        [-3489.41, -0.03, 4590.85, -3486.54, -1.69, 4593.02, -3485.75, -1.43, 4590.48],
        [-3485.75, -1.43, 4590.48, -3486.54, -1.69, 4593.02, -3485.71, -1.45, 4590.5],
        [-3485.71, -1.45, 4590.5, -3486.54, -1.69, 4593.02, -3485.27, -1.69, 4590.74]
      ]
    }],
    outline: [[-3480.98, 4593.14], [-3476.85, 4585.72], [-3491.62, 4577.5], [-3495.75, 4584.91], [-3490.62, 4587.77], [-3491.65, 4589.61], [-3486.74, 4592.34], [-3485.71, 4590.5]],
    balconies: [
      { on: [[-3480.98, 4593.14], [-3476.85, 4585.72]], s0: 0.5, s1: 7.75, floors: [-7.82, -5.15], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3476.85, 4585.72], [-3491.62, 4577.5]], s: 8.45, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3489.05, 4584.58, 0.62]]
  },
  {
    // A barn of 1900 at Lärchenweg 5.1 under a saddle roof (ridge 68.1; batch 2 of 11/1727/971, 55 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): weathered grey boards over a rubble
    // foot are guessed after the barns and houses of the Lärchenweg and the Lengmattastrasse high on the slope above
    // Glaris (about 1600–1630 m).
    id: 'w128856402', name: 'the barn at Lärchenweg 5.1',
    exclude: [{ x: -3485.7, z: 4200.6, r: 3 }],
    floor: 58.68, storey: 2.65, base: 57.63, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 61.33, colour: C.greyLogs },
    winUpTo: 61.33,
    parts: [
      { ring: [[-3487.31, 4195.3], [-3491.22, 4199.57], [-3484.21, 4206], [-3480.29, 4201.73]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3492.28, 66.87, 4199.62, -3489.34, 68.09, 4197.51, -3489.89, 68.09, 4197.01],
        [-3489.89, 68.09, 4197.01, -3489.34, 68.09, 4197.51, -3487.35, 66.65, 4194.24],
        [-3487.35, 66.65, 4194.24, -3489.34, 68.09, 4197.51, -3479.23, 66.65, 4201.68],
        [-3489.34, 68.09, 4197.51, -3482.32, 68.09, 4203.94, -3479.23, 66.65, 4201.68],
        [-3479.23, 66.65, 4201.68, -3482.32, 68.09, 4203.94, -3481.77, 68.09, 4204.45],
        [-3481.77, 68.09, 4204.45, -3482.32, 68.09, 4203.94, -3484.16, 66.87, 4207.06],
        [-3482.32, 68.09, 4203.94, -3489.34, 68.09, 4197.51, -3484.16, 66.87, 4207.06],
        [-3489.34, 68.09, 4197.51, -3492.28, 66.87, 4199.62, -3484.16, 66.87, 4207.06]
      ]
    }],
    outline: [[-3487.31, 4195.3], [-3491.22, 4199.57], [-3484.21, 4206], [-3480.29, 4201.73]],
    doors: [
      { on: [[-3487.31, 4195.3], [-3491.22, 4199.57]], s: 2.89, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3480.29, 4201.73], [-3487.31, 4195.3]], s: 4.76, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 at Chummastrasse 8.1 (with Chummastrasse 8) under a saddle roof (ridge 8.3; batch 1 of 11/1727/969,
    // 132 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards
    // over a rubble foot with a row of small windows, a hay door and a stable door are guessed after the farmhouses,
    // chalets and barns of the Chummastrasse and the Bockwaldjiweg on the slope above Glaris (1530–1580 m).
    id: 'w213210184', name: 'the barn at Chummastrasse 8.1',
    exclude: [{ x: -3480, z: 4448.4, r: 3 }],
    floor: -3.94, storey: 3.21, base: -4.99, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -0.73, colour: C.barn },
    winUpTo: -0.73,
    parts: [
      { ring: [[-3478.77, 4457.15], [-3487.04, 4452.66], [-3480.34, 4439.66], [-3472.73, 4443.76]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3473.12, 6.04, 4444.62, -3477.91, 8.31, 4440.9, -3484.14, 8.19, 4454.23],
        [-3484.14, 8.19, 4454.23, -3477.91, 8.31, 4440.9, -3484.41, 8.31, 4454.09],
        [-3484.41, 8.31, 4454.09, -3477.91, 8.31, 4440.9, -3485.77, 7.01, 4450.2],
        [-3477.91, 8.31, 4440.9, -3478.07, 8.24, 4440.82, -3485.77, 7.01, 4450.2],
        [-3485.77, 7.01, 4450.2, -3478.07, 8.24, 4440.82, -3480.66, 6.65, 4438.66],
        [-3480.66, 6.65, 4438.66, -3478.07, 8.24, 4440.82, -3477.58, 8.31, 4440.23],
        [-3478.07, 8.24, 4440.82, -3477.91, 8.31, 4440.9, -3477.58, 8.31, 4440.23],
        [-3477.58, 8.31, 4440.23, -3477.91, 8.31, 4440.9, -3472.4, 6.05, 4443.08],
        [-3477.91, 8.31, 4440.9, -3473.12, 6.04, 4444.62, -3472.4, 6.05, 4443.08],
        [-3472.4, 6.05, 4443.08, -3473.12, 6.04, 4444.62, -3472.19, 5.85, 4443.82],
        [-3472.19, 5.85, 4443.82, -3473.12, 6.04, 4444.62, -3472.08, 5.77, 4444.15],
        [-3472.08, 5.77, 4444.15, -3473.12, 6.04, 4444.62, -3478.42, 5.77, 4458.2],
        [-3473.12, 6.04, 4444.62, -3484.14, 8.19, 4454.23, -3478.42, 5.77, 4458.2],
        [-3478.42, 5.77, 4458.2, -3484.14, 8.19, 4454.23, -3484.74, 8.31, 4454.76],
        [-3484.14, 8.19, 4454.23, -3484.41, 8.31, 4454.09, -3484.74, 8.31, 4454.76],
        [-3484.74, 8.31, 4454.76, -3484.41, 8.31, 4454.09, -3488.04, 6.65, 4452.97],
        [-3484.41, 8.31, 4454.09, -3485.77, 7.01, 4450.2, -3488.04, 6.65, 4452.97],
        [-3485.77, 7.01, 4450.2, -3480.66, 6.65, 4438.66, -3488.04, 6.65, 4452.97]
      ]
    }],
    outline: [[-3478.77, 4457.15], [-3487.04, 4452.66], [-3480.34, 4439.66], [-3472.73, 4443.76]],
    doors: [
      { on: [[-3487.04, 4452.66], [-3478.77, 4457.15]], s: 4.71, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3478.77, 4457.15], [-3472.73, 4443.76]], s: 7.34, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house at Chummastrasse 8 (two storeys) under a saddle roof (ridge 9.0; batch 0 of 11/1727/969, 53 m²), against the
    // barn's east end. No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a
    // Walser house is guessed after the farmhouses, chalets and barns of the Chummastrasse and the Bockwaldjiweg on the
    // slope above Glaris (1530–1580 m): a whitewashed ground floor under dark logs, green shutters.
    id: 'w1531327366', name: 'the farmhouse at Chummastrasse 8',
    exclude: [{ x: -3468.4, z: 4443.9, r: 3 }],
    floor: -1.21, storey: 2.92, base: -2.26, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 4.63, colour: C.logs },
    parts: [
      { ring: [[-3473.13, 4444.66], [-3466.37, 4448.88], [-3463.39, 4444.11], [-3471.45, 4439.09], [-3473.94, 4443.09]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3473.13, 7.92, 4444.66, -3464.92, 8.96, 4446.56, -3472.73, 8.3, 4443.76],
        [-3464.92, 8.96, 4446.56, -3472.98, 8.96, 4441.54, -3472.73, 8.3, 4443.76],
        [-3472.73, 8.3, 4443.76, -3472.98, 8.96, 4441.54, -3473.94, 8.27, 4443.09],
        [-3474.6, 8.25, 4442.73, -3473.94, 8.27, 4443.09, -3473.61, 8.96, 4441.15],
        [-3473.94, 8.27, 4443.09, -3472.98, 8.96, 4441.54, -3473.61, 8.96, 4441.15],
        [-3473.61, 8.96, 4441.15, -3472.98, 8.96, 4441.54, -3471.69, 7.63, 4438.06],
        [-3471.69, 7.63, 4438.06, -3472.98, 8.96, 4441.54, -3462.36, 7.63, 4443.87],
        [-3472.98, 8.96, 4441.54, -3464.92, 8.96, 4446.56, -3462.36, 7.63, 4443.87],
        [-3462.36, 7.63, 4443.87, -3464.92, 8.96, 4446.56, -3464.28, 8.96, 4446.96],
        [-3464.28, 8.96, 4446.96, -3464.92, 8.96, 4446.56, -3466.13, 7.63, 4449.92],
        [-3464.92, 8.96, 4446.56, -3473.13, 7.92, 4444.66, -3466.13, 7.63, 4449.92],
        [-3473.13, 7.92, 4444.66, -3473.45, 7.63, 4445.35, -3466.13, 7.63, 4449.92]
      ]
    }],
    outline: [[-3473.13, 4444.66], [-3466.37, 4448.88], [-3463.39, 4444.11], [-3471.45, 4439.09], [-3473.94, 4443.09]],
    doors: [
      { on: [[-3473.13, 4444.66], [-3466.37, 4448.88]], s: 3.98, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3470.82, 4443.95, 9.86]]
  },
  {
    // A house of 1900 at Chummastrasse 13 (two storeys) under a saddle roof (ridge −14.9; batch 1 of 11/1727/967, 159 m²).
    // No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a Walser house is
    // guessed after the farmhouses, chalets and barns of the Chummastrasse and the Bockwaldjiweg on the slope above Glaris
    // (1530–1580 m): a whitewashed ground floor under dark logs, red shutters, a carved balcony to the valley.
    id: 'w213210157', name: 'the farmhouse at Chummastrasse 13',
    exclude: [{ x: -3467.4, z: 4644.6, r: 3 }],
    floor: -25.63, storey: 2.93, base: -26.68, colour: C.white, shutters: SHUTTERS.red, bay: 1, plinth: 0.35,
    timber: { from: -19.77, colour: C.logs },
    parts: [
      { ring: [[-3458.63, 4647.3], [-3469.18, 4634.74], [-3476.15, 4641.24], [-3471.42, 4646.26], [-3470.84, 4645.71], [-3468.8, 4647.88], [-3470.78, 4649.74], [-3466.28, 4654.51]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3473.69, -14.87, 4638.92, -3462.41, -14.87, 4650.87, -3457.95, -16.35, 4647.34],
        [-3457.95, -16.35, 4647.34, -3462.41, -14.87, 4650.87, -3462.07, -14.87, 4651.23],
        [-3462.07, -14.87, 4651.23, -3462.41, -14.87, 4650.87, -3466.3, -16.6, 4655.22],
        [-3471.48, -16.6, 4649.72, -3466.3, -16.6, 4655.22, -3469.51, -15.79, 4647.86],
        [-3466.3, -16.6, 4655.22, -3462.41, -14.87, 4650.87, -3469.51, -15.79, 4647.86],
        [-3469.51, -15.79, 4647.86, -3462.41, -14.87, 4650.87, -3470.86, -15.79, 4646.42],
        [-3462.41, -14.87, 4650.87, -3473.69, -14.87, 4638.92, -3470.86, -15.79, 4646.42],
        [-3471.44, -16.03, 4646.96, -3470.86, -15.79, 4646.42, -3476.86, -16.03, 4641.22],
        [-3470.86, -15.79, 4646.42, -3473.69, -14.87, 4638.92, -3476.86, -16.03, 4641.22],
        [-3476.86, -16.03, 4641.22, -3473.69, -14.87, 4638.92, -3474.03, -14.87, 4638.55],
        [-3474.03, -14.87, 4638.55, -3473.69, -14.87, 4638.92, -3469.14, -16.62, 4634.02],
        [-3473.69, -14.87, 4638.92, -3457.95, -16.35, 4647.34, -3469.14, -16.62, 4634.02]
      ]
    }],
    outline: [[-3458.63, 4647.3], [-3469.18, 4634.74], [-3476.15, 4641.24], [-3471.42, 4646.26], [-3470.84, 4645.71], [-3468.8, 4647.88], [-3470.78, 4649.74], [-3466.28, 4654.51]],
    balconies: [
      { on: [[-3466.28, 4654.51], [-3458.63, 4647.3]], s0: 0.5, s1: 10, floors: [-22.7, -19.77], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3469.18, 4634.74], [-3476.15, 4641.24]], s: 4.77, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3465.6, 4646.17, -13.97]]
  },
  {
    // A barn of 1900 at Bockwaldjiweg 3.1 under a saddle roof (ridge −36.9; batch 1 of 11/1727/965, 72 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): weathered grey boards over a rubble
    // foot are guessed after the farmhouses, chalets and barns of the Chummastrasse and the Bockwaldjiweg on the slope
    // above Glaris (1530–1580 m).
    id: 'w213210166', name: 'the barn at Bockwaldjiweg 3.1',
    exclude: [{ x: -3469.5, z: 4891.4, r: 3 }],
    floor: -47.58, storey: 2.91, base: -48.63, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -44.67, colour: C.greyLogs },
    winUpTo: -44.67,
    parts: [
      { ring: [[-3463.42, 4891.74], [-3470.53, 4885.46], [-3475.53, 4891.11], [-3468.42, 4897.39]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3465.35, -36.93, 4895.05, -3465.91, -36.93, 4894.55, -3468.35, -38.81, 4898.45],
        [-3465.91, -36.93, 4894.55, -3473.02, -36.93, 4888.27, -3468.35, -38.81, 4898.45],
        [-3468.35, -38.81, 4898.45, -3473.02, -36.93, 4888.27, -3476.59, -38.81, 4891.17],
        [-3476.59, -38.81, 4891.17, -3473.02, -36.93, 4888.27, -3473.58, -36.93, 4887.77],
        [-3473.58, -36.93, 4887.77, -3473.02, -36.93, 4888.27, -3470.6, -38.81, 4884.4],
        [-3470.6, -38.81, 4884.4, -3473.02, -36.93, 4888.27, -3462.36, -38.81, 4891.67],
        [-3473.02, -36.93, 4888.27, -3465.91, -36.93, 4894.55, -3462.36, -38.81, 4891.67],
        [-3465.91, -36.93, 4894.55, -3465.35, -36.93, 4895.05, -3462.36, -38.81, 4891.67]
      ]
    }],
    outline: [[-3463.42, 4891.74], [-3470.53, 4885.46], [-3475.53, 4891.11], [-3468.42, 4897.39]],
    doors: [
      { on: [[-3463.42, 4891.74], [-3470.53, 4885.46]], s: 4.74, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3475.53, 4891.11], [-3468.42, 4897.39]], s: 4.74, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1940 at Bockwaldjiweg 2.1 under a saddle roof (ridge −38.4; batch 3 of 11/1727/965, 57 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot with a
    // row of small windows, a hay door and a stable door are guessed after the farmhouses, chalets and barns of the
    // Chummastrasse and the Bockwaldjiweg on the slope above Glaris (1530–1580 m).
    id: 'w213210180', name: 'the barn at Bockwaldjiweg 2.1',
    exclude: [{ x: -3454, z: 4866.3, r: 3 }],
    floor: -47.34, storey: 2.65, base: -48.39, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -44.69, colour: C.barn },
    winUpTo: -44.69,
    parts: [
      { ring: [[-3448.98, 4864.51], [-3456.65, 4861.61], [-3459.1, 4868.08], [-3451.43, 4870.99]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3460.07, -40.01, 4868.52, -3457.92, -38.37, 4864.96, -3458.62, -38.37, 4864.7],
        [-3458.62, -38.37, 4864.7, -3457.92, -38.37, 4864.96, -3457.09, -39.99, 4860.64],
        [-3457.09, -39.99, 4860.64, -3457.92, -38.37, 4864.96, -3448.01, -39.99, 4864.08],
        [-3457.92, -38.37, 4864.96, -3450.24, -38.37, 4867.87, -3448.01, -39.99, 4864.08],
        [-3448.01, -39.99, 4864.08, -3450.24, -38.37, 4867.87, -3449.55, -38.37, 4868.14],
        [-3449.55, -38.37, 4868.14, -3450.24, -38.37, 4867.87, -3450.99, -40.01, 4871.95],
        [-3450.24, -38.37, 4867.87, -3457.92, -38.37, 4864.96, -3450.99, -40.01, 4871.95],
        [-3457.92, -38.37, 4864.96, -3460.07, -40.01, 4868.52, -3450.99, -40.01, 4871.95]
      ]
    }],
    outline: [[-3448.98, 4864.51], [-3456.65, 4861.61], [-3459.1, 4868.08], [-3451.43, 4870.99]],
    doors: [
      { on: [[-3459.1, 4868.08], [-3451.43, 4870.99]], s: 4.1, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1870 at Chummastrasse 6.1 under a saddle roof (ridge −4.1; batch 1 of 11/1727/968, 221 m²); the low roof
    // in the slope against its west side (batches 0 and 6, at the ground, without walls) is taken out. No photograph shows
    // it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot with a row
    // of small windows, a hay door and a stable door are guessed after the farmhouses, chalets and barns of the
    // Chummastrasse and the Bockwaldjiweg on the slope above Glaris (1530–1580 m).
    id: 'w213210163', name: 'the barn at Chummastrasse 6.1',
    exclude: [{ x: -3441.2, z: 4548, r: 3 }, { x: -3451.2, z: 4553.4, r: 3 }],
    floor: -19.05, storey: 2.95, base: -20.1, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -16.1, colour: C.barn },
    winUpTo: -16.1,
    parts: [
      { ring: [[-3448.5, 4555.71], [-3434.82, 4556.46], [-3433.93, 4540.35], [-3447.61, 4539.6]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3441.73, -4.13, 4556.58, -3441.71, -4.13, 4556.08, -3449.02, -7.11, 4556.18],
        [-3441.71, -4.13, 4556.08, -3440.82, -4.13, 4539.97, -3449.02, -7.11, 4556.18],
        [-3449.02, -7.11, 4556.18, -3440.82, -4.13, 4539.97, -3448.08, -7.11, 4539.07],
        [-3448.08, -7.11, 4539.07, -3440.82, -4.13, 4539.97, -3440.79, -4.13, 4539.47],
        [-3440.79, -4.13, 4539.47, -3440.82, -4.13, 4539.97, -3433.4, -6.67, 4539.88],
        [-3433.4, -6.67, 4539.88, -3440.82, -4.13, 4539.97, -3434.35, -6.67, 4556.99],
        [-3440.82, -4.13, 4539.97, -3441.71, -4.13, 4556.08, -3434.35, -6.67, 4556.99],
        [-3441.71, -4.13, 4556.08, -3441.73, -4.13, 4556.58, -3434.35, -6.67, 4556.99]
      ]
    }],
    outline: [[-3448.5, 4555.71], [-3434.82, 4556.46], [-3433.93, 4540.35], [-3447.61, 4539.6]],
    doors: [
      { on: [[-3447.61, 4539.6], [-3448.5, 4555.71]], s: 8.07, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3434.82, 4556.46], [-3433.93, 4540.35]], s: 8.07, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The house Machametti at Chummastrasse 6 (two storeys) under a saddle roof (ridge −6.7; batch 4 of 11/1727/968, 114
    // m²). No photograph shows it (Mapillary has no views here; the web search for its name found other houses): a Walser
    // house is guessed after the farmhouses, chalets and barns of the Chummastrasse and the Bockwaldjiweg on the slope
    // above Glaris (1530–1580 m): a whitewashed ground floor under dark logs, green shutters, a carved balcony to the
    // valley.
    id: 'w213210174', name: 'Machametti at Chummastrasse 6',
    exclude: [{ x: -3444.5, z: 4567.8, r: 3 }],
    floor: -17.93, storey: 3.1, base: -18.98, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -11.73, colour: C.logs },
    parts: [
      { ring: [[-3436.76, 4564.42], [-3451.79, 4563.62], [-3452.19, 4571.18], [-3437.16, 4571.98]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3452.98, -8.58, 4571.89, -3451.99, -6.7, 4567.39, -3452.74, -6.7, 4567.35],
        [-3452.74, -6.7, 4567.35, -3451.99, -6.7, 4567.39, -3452.5, -8.58, 4562.83],
        [-3451.99, -6.7, 4567.39, -3436.96, -6.7, 4568.18, -3452.5, -8.58, 4562.83],
        [-3452.5, -8.58, 4562.83, -3436.96, -6.7, 4568.18, -3435.97, -8.58, 4563.71],
        [-3435.97, -8.58, 4563.71, -3436.96, -6.7, 4568.18, -3436.21, -6.7, 4568.22],
        [-3436.21, -6.7, 4568.22, -3436.96, -6.7, 4568.18, -3436.45, -8.58, 4572.77],
        [-3436.96, -6.7, 4568.18, -3451.99, -6.7, 4567.39, -3436.45, -8.58, 4572.77],
        [-3451.99, -6.7, 4567.39, -3452.98, -8.58, 4571.89, -3436.45, -8.58, 4572.77]
      ]
    }],
    outline: [[-3436.76, 4564.42], [-3451.79, 4563.62], [-3452.19, 4571.18], [-3437.16, 4571.98]],
    balconies: [
      { on: [[-3452.19, 4571.18], [-3437.16, 4571.98]], s0: 3, s1: 14.5, floors: [-14.83], depth: 1.1, rail: 'carved' },
      { on: [[-3452.19, 4571.18], [-3437.16, 4571.98]], s0: 0.5, s1: 14.5, floors: [-11.73], depth: 1.1, rail: 'carved' },
      { on: [[-3437.16, 4571.98], [-3436.76, 4564.42]], s0: 0.5, s1: 7, floors: [-14.83, -11.73], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3451.79, 4563.62], [-3452.19, 4571.18]], s: 3.79, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3447, 4568.55, -5.8]]
  },
  {
    // A barn of 1900 at Lengmattastrasse 40.1 under a saddle roof (ridge 13.4; batch 1 of 11/1727/970, 38 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot with a row of small windows, a hay door and a stable door are guessed after the barns and houses of the
    // Lärchenweg and the Lengmattastrasse high on the slope above Glaris (about 1600–1630 m).
    id: 'w128856459', name: 'the barn at Lengmattastrasse 40.1',
    exclude: [{ x: -3428.7, z: 4310.8, r: 3 }],
    floor: 4.4, storey: 2.65, base: 3.35, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 7.05, colour: C.barn },
    winUpTo: 7.05,
    parts: [
      { ring: [[-3424.55, 4309.69], [-3430.05, 4306.65], [-3432.96, 4311.93], [-3427.46, 4314.97]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3431.44, 13.38, 4309.17, -3425.94, 13.38, 4312.21, -3423.19, 11.72, 4309.3],
        [-3423.19, 11.72, 4309.3, -3425.94, 13.38, 4312.21, -3425.06, 13.38, 4312.69],
        [-3425.06, 13.38, 4312.69, -3425.94, 13.38, 4312.21, -3427.07, 11.72, 4316.33],
        [-3425.94, 13.38, 4312.21, -3431.44, 13.38, 4309.17, -3427.07, 11.72, 4316.33],
        [-3427.07, 11.72, 4316.33, -3431.44, 13.38, 4309.17, -3434.32, 11.72, 4312.32],
        [-3434.32, 11.72, 4312.32, -3431.44, 13.38, 4309.17, -3432.31, 13.38, 4308.68],
        [-3432.31, 13.38, 4308.68, -3431.44, 13.38, 4309.17, -3430.44, 11.72, 4305.29],
        [-3431.44, 13.38, 4309.17, -3423.19, 11.72, 4309.3, -3430.44, 11.72, 4305.29]
      ]
    }],
    outline: [[-3424.55, 4309.69], [-3430.05, 4306.65], [-3432.96, 4311.93], [-3427.46, 4314.97]],
    doors: [
      { on: [[-3427.46, 4314.97], [-3424.55, 4309.69]], s: 3.01, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3424.55, 4309.69], [-3430.05, 4306.65]], s: 3.14, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn without an address in the register west of the farm at Landwasserstrasse 44 under a roof of one gentle pitch
    // (−59.6 to −61.0; batch 2 of 11/1727/963, 144 m²). No photograph shows it (Mapillary has no views here; no web search
    // for an unnamed building): dark boards over a rubble foot with a row of small windows, a hay door and a stable door
    // are guessed after the houses, farmhouses and barns of the Riedweg and of the Landwasserstrasse on the valley floor
    // at Glaris (about 1460–1490 m).
    id: 'w213210218', name: 'the barn west of Landwasserstrasse 44',
    exclude: [{ x: -3407.9, z: 5018.2, r: 3 }],
    floor: -68.83, storey: 2.65, base: -69.88, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -66.18, colour: C.barn },
    winUpTo: -66.18,
    parts: [
      { ring: [[-3399.5, 5019.03], [-3406.85, 5009.84], [-3416.38, 5017.47], [-3409.03, 5026.66]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3399.5, -59.61, 5019.03, -3406.85, -59.61, 5009.84, -3409.03, -61, 5026.66],
        [-3409.03, -61, 5026.66, -3406.85, -59.61, 5009.84, -3416.38, -61, 5017.47]
      ]
    }],
    outline: [[-3399.5, 5019.03], [-3406.85, 5009.84], [-3416.38, 5017.47], [-3409.03, 5026.66]],
    doors: [
      { on: [[-3409.03, 5026.66], [-3399.5, 5019.03]], s: 6.1, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3406.85, 5009.84], [-3416.38, 5017.47]], s: 6.1, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The stable's annex (Anbau Stall in the register) at Landwasserstrasse 44.2, against the north-west end of the long
    // stable under its own saddle roof (ridge −56.1; batch 3 of 11/1727/964, 94 m²). No photograph shows it (Mapillary has
    // no views here; no web search for an unnamed building): dark boards over a rubble foot with a row of small windows, a
    // hay door and a stable door are guessed after the houses, farmhouses and barns of the Riedweg and of the
    // Landwasserstrasse on the valley floor at Glaris (about 1460–1490 m).
    id: 'w213210154', name: 'the stable annex at Landwasserstrasse 44.2',
    exclude: [{ x: -3392.6, z: 5003.9, r: 3 }],
    floor: -69.23, storey: 3.11, base: -70.28, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -66.12, colour: C.barn },
    winUpTo: -66.12,
    parts: [
      { ring: [[-3387.96, 5009.51], [-3393.1, 5013.5], [-3402, 5002.05], [-3397, 4998.1]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3399.43, -56.11, 5006.83, -3398.73, -56.11, 5006.26, -3403.46, -58.77, 5001.78],
        [-3391.58, -58.28, 4993.84, -3392.33, -58.77, 4992.9, -3397, -58.29, 4998.1],
        [-3392.33, -58.77, 4992.9, -3403.46, -58.77, 5001.78, -3397, -58.29, 4998.1],
        [-3403.46, -58.77, 5001.78, -3398.73, -56.11, 5006.26, -3397, -58.29, 4998.1],
        [-3397, -58.29, 4998.1, -3398.73, -56.11, 5006.26, -3393.71, -56.11, 5002.26],
        [-3393.71, -56.11, 5002.26, -3398.73, -56.11, 5006.26, -3387.96, -59.54, 5009.51],
        [-3382.48, -59.57, 5005.25, -3387.96, -59.54, 5009.51, -3381.88, -59.93, 5006],
        [-3381.88, -59.93, 5006, -3387.96, -59.54, 5009.51, -3393, -59.93, 5014.88],
        [-3387.96, -59.54, 5009.51, -3398.73, -56.11, 5006.26, -3393, -59.93, 5014.88],
        [-3398.73, -56.11, 5006.26, -3399.43, -56.11, 5006.83, -3393, -59.93, 5014.88]
      ]
    }],
    outline: [[-3387.96, 5009.51], [-3393.1, 5013.5], [-3402, 5002.05], [-3397, 4998.1]],
    doors: [
      { on: [[-3393.1, 5013.5], [-3387.96, 5009.51]], s: 3.25, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3387.96, 5009.51], [-3397, 4998.1]], s: 7.28, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A small house (Einfamilienhaus in the register; one storey and its attic) at Landwasserstrasse 48 under a saddle
    // roof (ridge −69.0; batches 7 and 4 of 11/1727/963, 39 m²). No photograph shows it (Mapillary has no views here; no
    // web search for an unnamed building): white render under a gable of dark logs and green shutters are guessed after
    // the houses, farmhouses and barns of the Riedweg and of the Landwasserstrasse on the valley floor at Glaris (about
    // 1460–1490 m).
    id: 'w1442876873', name: 'the house at Landwasserstrasse 48',
    exclude: [{ x: -3391.1, z: 5058.8, r: 3 }, { x: -3395.1, z: 5060.9, r: 3 }],
    floor: -76.86, storey: 2.65, base: -77.91, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -74.21, colour: C.logs },
    parts: [
      { ring: [[-3387.34, 5057.76], [-3388.76, 5054.82], [-3394.98, 5057.83], [-3392.53, 5062.91], [-3389.25, 5061.33], [-3390.28, 5059.18]], roof: 0 },
      { ring: [[-3394.51, 5058.81], [-3396.66, 5059.85], [-3395.2, 5062.87], [-3393.05, 5061.83]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3392.76, -71.56, 5063.58, -3394.3, -69.05, 5059.23, -3394.75, -69.05, 5059.45],
        [-3394.75, -69.05, 5059.45, -3394.3, -69.05, 5059.23, -3395.65, -70.23, 5057.6],
        [-3395.65, -70.23, 5057.6, -3394.3, -69.05, 5059.23, -3388.52, -70.23, 5054.16],
        [-3394.3, -69.05, 5059.23, -3388.08, -69.05, 5056.22, -3388.52, -70.23, 5054.16],
        [-3388.52, -70.23, 5054.16, -3388.08, -69.05, 5056.22, -3387.63, -69.05, 5056.01],
        [-3387.63, -69.05, 5056.01, -3388.08, -69.05, 5056.22, -3386.67, -70.26, 5057.99],
        [-3386.67, -70.26, 5057.99, -3388.08, -69.05, 5056.22, -3389.62, -70.26, 5059.41],
        [-3388.08, -69.05, 5056.22, -3394.3, -69.05, 5059.23, -3389.62, -70.26, 5059.41],
        [-3394.3, -69.05, 5059.23, -3392.76, -71.56, 5063.58, -3389.62, -70.26, 5059.41],
        [-3389.62, -70.26, 5059.41, -3392.76, -71.56, 5063.58, -3388.58, -71.56, 5061.56]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3394.51, -71.24, 5058.81, -3395.9, -70.38, 5061.41, -3393.75, -70.38, 5060.37],
        [-3393.75, -70.38, 5060.37, -3395.9, -70.38, 5061.41, -3393.05, -71.23, 5061.83],
        [-3392.83, -71.49, 5062.28, -3393.05, -71.23, 5061.83, -3395.43, -71.49, 5063.54],
        [-3393.05, -71.23, 5061.83, -3395.9, -70.38, 5061.41, -3395.43, -71.49, 5063.54],
        [-3395.43, -71.49, 5063.54, -3395.9, -70.38, 5061.41, -3396.35, -70.38, 5061.63],
        [-3396.35, -70.38, 5061.63, -3395.9, -70.38, 5061.41, -3397.33, -71.49, 5059.62],
        [-3395.9, -70.38, 5061.41, -3394.51, -71.24, 5058.81, -3397.33, -71.49, 5059.62],
        [-3394.51, -71.24, 5058.81, -3394.73, -71.49, 5058.36, -3397.33, -71.49, 5059.62]
      ]
    }],
    outline: [[-3387.34, 5057.76], [-3388.76, 5054.82], [-3394.98, 5057.83], [-3394.51, 5058.81], [-3396.66, 5059.85], [-3395.2, 5062.87], [-3393.05, 5061.83], [-3392.53, 5062.91], [-3389.25, 5061.33], [-3390.28, 5059.18]],
    doors: [
      { on: [[-3396.66, 5059.85], [-3395.2, 5062.87]], s: 1.68, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3391.87, 5059.06, -68.15]]
  },
  {
    // The farm building with its dung yard (Landw. Betriebsgebäude / Mistlege in the register) at Chummastrasse 7.1 under
    // a saddle roof (ridge −42.9; batch 3 of 11/1727/966, 161 m²). No photograph shows it (Mapillary has no views here; no
    // web search for an unnamed building): a concrete foot under larch boards, a row of windows, hay and stable doors are
    // guessed after the farm buildings of today in the farmhouses, chalets and barns of the Chummastrasse and the
    // Bockwaldjiweg on the slope above Glaris (1530–1580 m).
    id: 'w213210150', name: 'the farm building at Chummastrasse 7.1',
    exclude: [{ x: -3389.8, z: 4790.4, r: 3 }],
    floor: -53.66, storey: 2.65, base: -54.71, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -51.01, colour: C.larch },
    winUpTo: -51.01,
    parts: [
      { ring: [[-3380.62, 4787.19], [-3385.66, 4798.4], [-3399.17, 4792.45], [-3396.73, 4787.05], [-3393.82, 4788.36], [-3391.16, 4782.45]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3386.65, -42.87, 4783.93, -3386.86, -42.87, 4784.38, -3379.95, -45.85, 4786.94],
        [-3379.95, -45.85, 4786.94, -3386.86, -42.87, 4784.38, -3385.41, -45.85, 4799.06],
        [-3386.86, -42.87, 4784.38, -3391.92, -42.87, 4795.64, -3385.41, -45.85, 4799.06],
        [-3385.41, -45.85, 4799.06, -3391.92, -42.87, 4795.64, -3392.13, -42.87, 4796.1],
        [-3392.13, -42.87, 4796.1, -3391.92, -42.87, 4795.64, -3399.83, -45.81, 4792.7],
        [-3396.99, -45.81, 4786.38, -3399.83, -45.81, 4792.7, -3394.07, -44.69, 4787.7],
        [-3399.83, -45.81, 4792.7, -3391.92, -42.87, 4795.64, -3394.07, -44.69, 4787.7],
        [-3391.92, -42.87, 4795.64, -3386.86, -42.87, 4784.38, -3394.07, -44.69, 4787.7],
        [-3394.07, -44.69, 4787.7, -3386.86, -42.87, 4784.38, -3391.41, -44.69, 4781.79],
        [-3386.86, -42.87, 4784.38, -3386.65, -42.87, 4783.93, -3391.41, -44.69, 4781.79]
      ]
    }],
    outline: [[-3380.62, 4787.19], [-3385.66, 4798.4], [-3399.17, 4792.45], [-3396.73, 4787.05], [-3393.82, 4788.36], [-3391.16, 4782.45]],
    doors: [
      { on: [[-3393.82, 4788.36], [-3396.73, 4787.05]], s: 1.6, w: 2.29, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3399.17, 4792.45], [-3385.66, 4798.4]], s: 7.38, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 at Landwasserstrasse 44.3 under a saddle roof (ridge −63.8; batch 11 of 11/1727/963, 105 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot with a row of small windows, a hay door and a stable door are guessed after the houses, farmhouses and barns of
    // the Riedweg and of the Landwasserstrasse on the valley floor at Glaris (about 1460–1490 m).
    id: 'w213210214', name: 'the barn at Landwasserstrasse 44.3',
    exclude: [{ x: -3388.4, z: 5040, r: 3 }],
    floor: -73.37, storey: 3.3, base: -74.42, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -70.07, colour: C.barn },
    winUpTo: -70.07,
    parts: [
      { ring: [[-3387.33, 5045.33], [-3381.14, 5040.99], [-3387, 5032.63], [-3395.78, 5038.79], [-3393.34, 5042.26], [-3392.43, 5041.63], [-3388.42, 5047.34], [-3386.75, 5046.16]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3382.23, -63.75, 5038.12, -3382.84, -63.75, 5038.55, -3380.09, -64.79, 5041.17],
        [-3380.09, -64.79, 5041.17, -3382.84, -63.75, 5038.55, -3386.29, -64.79, 5045.51],
        [-3382.84, -63.75, 5038.55, -3390.71, -63.75, 5044.07, -3386.29, -64.79, 5045.51],
        [-3385.7, -65.08, 5046.35, -3386.29, -64.79, 5045.51, -3388.61, -65.08, 5048.38],
        [-3386.29, -64.79, 5045.51, -3390.71, -63.75, 5044.07, -3388.61, -65.08, 5048.38],
        [-3388.61, -65.08, 5048.38, -3390.71, -63.75, 5044.07, -3391.33, -63.75, 5044.5],
        [-3391.33, -63.75, 5044.5, -3390.71, -63.75, 5044.07, -3392.62, -64.5, 5042.67],
        [-3390.71, -63.75, 5044.07, -3382.84, -63.75, 5038.55, -3392.62, -64.5, 5042.67],
        [-3393.53, -64.5, 5043.31, -3392.62, -64.5, 5042.67, -3396.83, -66.41, 5038.6],
        [-3396.83, -66.41, 5038.6, -3392.62, -64.5, 5042.67, -3386.82, -66.4, 5031.58],
        [-3392.62, -64.5, 5042.67, -3382.84, -63.75, 5038.55, -3386.82, -66.4, 5031.58],
        [-3382.84, -63.75, 5038.55, -3382.23, -63.75, 5038.12, -3386.82, -66.4, 5031.58]
      ]
    }],
    outline: [[-3387.33, 5045.33], [-3381.14, 5040.99], [-3387, 5032.63], [-3395.78, 5038.79], [-3393.34, 5042.26], [-3392.43, 5041.63], [-3388.42, 5047.34], [-3386.75, 5046.16]],
    doors: [
      { on: [[-3381.14, 5040.99], [-3387, 5032.63]], s: 5.1, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3387, 5032.63], [-3395.78, 5038.79]], s: 5.36, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The long stable of the farm at Landwasserstrasse 44 (without an address of its own in OpenStreetMap; the register's
    // 44.1) under a saddle roof (ridge −55.6; batch 2 of 11/1727/964, 438 m²). No photograph shows it (Mapillary has no
    // views here; no web search for an unnamed building): a concrete foot under larch boards, a row of windows, hay and
    // stable doors are guessed after the farm buildings of today in the houses, farmhouses and barns of the Riedweg and of
    // the Landwasserstrasse on the valley floor at Glaris (about 1460–1490 m).
    id: 'w213210222', name: 'the stable at Landwasserstrasse 44.1',
    exclude: [{ x: -3380.9, z: 4994.6, r: 3 }],
    floor: -71.97, storey: 3.24, base: -73.02, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -68.73, colour: C.larch },
    winUpTo: -68.73,
    parts: [
      { ring: [[-3387.96, 5009.51], [-3397, 4998.1], [-3389, 4991.8], [-3390, 4990.5], [-3387.6, 4988.55], [-3386.55, 4989.9], [-3373.65, 4979.8], [-3364.65, 4991.4]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3368.95, -55.62, 4985.12, -3369.4, -55.67, 4985.28, -3369.31, -55.62, 4985.4],
        [-3369.4, -55.67, 4985.28, -3390.87, -58.04, 4993.27, -3369.31, -55.62, 4985.4],
        [-3369.31, -55.62, 4985.4, -3390.87, -58.04, 4993.27, -3392.44, -55.62, 5003.86],
        [-3392.8, -55.62, 5004.15, -3392.44, -55.62, 5003.86, -3399.05, -58.94, 4996.32],
        [-3392.44, -55.62, 5003.86, -3390.87, -58.04, 4993.27, -3399.05, -58.94, 4996.32],
        [-3399.05, -58.94, 4996.32, -3390.87, -58.04, 4993.27, -3374.59, -58.94, 4977.5],
        [-3390.87, -58.04, 4993.27, -3369.4, -55.67, 4985.28, -3374.59, -58.94, 4977.5],
        [-3369.4, -55.67, 4985.28, -3368.95, -55.62, 4985.12, -3374.59, -58.94, 4977.5],
        [-3368.95, -55.62, 4985.12, -3369.31, -55.62, 4985.4, -3362.81, -58.77, 4992.81],
        [-3369.31, -55.62, 4985.4, -3392.44, -55.62, 5003.86, -3362.81, -58.77, 4992.81],
        [-3392.44, -55.62, 5003.86, -3392.8, -55.62, 5004.15, -3362.81, -58.77, 4992.81],
        [-3362.81, -58.77, 4992.81, -3392.8, -55.62, 5004.15, -3386.81, -58.78, 5011.77]
      ]
    }],
    steps: [
      [-3374.59, -58.94, 4977.5, -3368.95, -55.62, 4985.12, -3362.81, -58.77, 4992.81]
    ],
    outline: [[-3387.96, 5009.51], [-3397, 4998.1], [-3389, 4991.8], [-3390, 4990.5], [-3387.6, 4988.55], [-3386.55, 4989.9], [-3373.65, 4979.8], [-3364.65, 4991.4]],
    doors: [
      { on: [[-3387.96, 5009.51], [-3364.65, 4991.4]], s: 7.38, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3387.96, 5009.51], [-3364.65, 4991.4]], s: 22.14, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house without an address in the register west of the Restaurant Mühle by the Landwasserstrasse under saddle roofs
    // (ridge −72.5; batch 3 of 11/1727/963, 144 m²). No photograph shows it (Mapillary has no views here; no web search
    // for an unnamed building): off-white render under a top storey of dark logs and green shutters are guessed after the
    // houses, farmhouses and barns of the Riedweg and of the Landwasserstrasse on the valley floor at Glaris (about
    // 1460–1490 m).
    id: 'w213210148', name: 'the house west of the Mühle',
    exclude: [{ x: -3383.5, z: 5085.3, r: 3 }],
    floor: -83.04, storey: 2.65, base: -84.09, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -77.74, colour: C.logs },
    parts: [
      { ring: [[-3374.52, 5090.41], [-3380.78, 5095.48], [-3387.4, 5085.64], [-3387.03, 5085.35], [-3391.93, 5078.85], [-3386.03, 5075.11], [-3384.22, 5077.71]], roof: 0 }
    ],
    roofs: [{
      skin: 'tiles',
      tris: [
        [-3381.89, -74.45, 5081.13, -3381.3, -74.57, 5080.56, -3381.92, -74.65, 5081.11],
        [-3377.51, -72.64, 5092.83, -3377.33, -72.52, 5092.69, -3386.77, -74.34, 5086.59],
        [-3387.46, -74.04, 5084.8, -3386.77, -74.34, 5086.59, -3385.06, -72.52, 5083.14],
        [-3386.77, -74.34, 5086.59, -3377.33, -72.52, 5092.69, -3385.06, -72.52, 5083.14],
        [-3382.17, -74.16, 5080.8, -3382.3, -74.43, 5080.87, -3385.06, -72.52, 5083.14],
        [-3385.06, -72.52, 5083.14, -3382.3, -74.43, 5080.87, -3384.46, -74.04, 5082.53],
        [-3382.19, -74.45, 5080.78, -3382.17, -74.16, 5080.8, -3381.59, -74.49, 5080.32],
        [-3381.59, -74.49, 5080.32, -3382.17, -74.16, 5080.8, -3378.2, -74.49, 5084.51],
        [-3378.2, -74.49, 5084.51, -3382.17, -74.16, 5080.8, -3378.78, -74.16, 5084.98],
        [-3378.78, -74.16, 5084.98, -3382.17, -74.16, 5080.8, -3378.86, -74.12, 5085.04],
        [-3382.17, -74.16, 5080.8, -3385.06, -72.52, 5083.14, -3378.86, -74.12, 5085.04],
        [-3385.06, -72.52, 5083.14, -3377.33, -72.52, 5092.69, -3378.86, -74.12, 5085.04],
        [-3378.86, -74.12, 5085.04, -3377.33, -72.52, 5092.69, -3374.52, -74.12, 5090.41],
        [-3374.04, -74.12, 5090.99, -3374.52, -74.12, 5090.41, -3376.86, -72.52, 5093.27],
        [-3374.52, -74.12, 5090.41, -3377.33, -72.52, 5092.69, -3376.86, -72.52, 5093.27],
        [-3377.33, -72.52, 5092.69, -3377.51, -72.64, 5092.83, -3376.86, -72.52, 5093.27],
        [-3376.86, -72.52, 5093.27, -3377.51, -72.64, 5092.83, -3380.95, -74.49, 5096.58],
        [-3377.51, -72.64, 5092.83, -3386.77, -74.34, 5086.59, -3380.95, -74.49, 5096.58],
        [-3380.95, -74.49, 5096.58, -3386.77, -74.34, 5086.59, -3388.42, -74.64, 5085.47],
        [-3386.77, -74.34, 5086.59, -3387.46, -74.04, 5084.8, -3388.42, -74.64, 5085.47],
        [-3388.42, -74.64, 5085.47, -3387.46, -74.04, 5084.8, -3387.49, -74.62, 5084.76],
        [-3387.49, -74.62, 5084.76, -3387.46, -74.04, 5084.8, -3385.87, -74.58, 5083.54],
        [-3387.46, -74.04, 5084.8, -3385.06, -72.52, 5083.14, -3385.87, -74.58, 5083.54],
        [-3385.06, -72.52, 5083.14, -3384.46, -74.04, 5082.53, -3385.87, -74.58, 5083.54],
        [-3384.46, -74.04, 5082.53, -3388.96, -74.04, 5076.97, -3385.87, -74.58, 5083.54],
        [-3385.87, -74.58, 5083.54, -3388.96, -74.04, 5076.97, -3387.49, -75.23, 5084.76],
        [-3388.96, -74.04, 5076.97, -3389.13, -74.04, 5076.76, -3387.49, -75.23, 5084.76],
        [-3387.03, -75.23, 5085.36, -3387.38, -75.23, 5084.91, -3387.33, -75.35, 5085.58],
        [-3387.38, -75.23, 5084.91, -3387.49, -75.23, 5084.76, -3387.33, -75.35, 5085.58],
        [-3387.49, -75.23, 5084.76, -3389.13, -74.04, 5076.76, -3387.33, -75.35, 5085.58],
        [-3389.13, -74.04, 5076.76, -3389.08, -74.08, 5077.04, -3387.33, -75.35, 5085.58],
        [-3389.08, -74.08, 5077.04, -3387.77, -75.22, 5084.39, -3387.33, -75.35, 5085.58],
        [-3387.33, -75.35, 5085.58, -3387.77, -75.22, 5084.39, -3387.4, -75.38, 5085.64],
        [-3387.28, -75.39, 5085.82, -3387.4, -75.38, 5085.64, -3387.48, -75.47, 5086],
        [-3387.4, -75.38, 5085.64, -3387.77, -75.22, 5084.39, -3387.48, -75.47, 5086],
        [-3387.48, -75.47, 5086, -3387.77, -75.22, 5084.39, -3393.02, -75.25, 5078.65],
        [-3387.77, -75.22, 5084.39, -3389.08, -74.08, 5077.04, -3393.02, -75.25, 5078.65],
        [-3389.08, -74.08, 5077.04, -3389.13, -74.04, 5076.76, -3393.02, -75.25, 5078.65],
        [-3389.13, -74.04, 5076.76, -3385.83, -74.57, 5074.09, -3393.02, -75.25, 5078.65],
        [-3382.3, -74.43, 5080.87, -3382.69, -74.47, 5079.89, -3384.46, -74.04, 5082.53],
        [-3382.69, -74.47, 5079.89, -3388.85, -74.06, 5076.9, -3384.46, -74.04, 5082.53],
        [-3384.46, -74.04, 5082.53, -3388.85, -74.06, 5076.9, -3388.96, -74.04, 5076.97],
        [-3388.96, -74.04, 5076.97, -3388.85, -74.06, 5076.9, -3389.13, -74.04, 5076.76],
        [-3389.13, -74.04, 5076.76, -3388.85, -74.06, 5076.9, -3385.83, -74.57, 5074.09],
        [-3388.85, -74.06, 5076.9, -3382.69, -74.47, 5079.89, -3385.83, -74.57, 5074.09],
        [-3385.83, -74.57, 5074.09, -3382.69, -74.47, 5079.89, -3381.3, -74.57, 5080.56],
        [-3381.9, -74.45, 5081.14, -3381.3, -74.57, 5080.56, -3382.19, -74.45, 5080.78],
        [-3381.3, -74.57, 5080.56, -3382.69, -74.47, 5079.89, -3382.19, -74.45, 5080.78],
        [-3382.69, -74.47, 5079.89, -3382.3, -74.43, 5080.87, -3382.19, -74.45, 5080.78]
      ]
    }],
    steps: [
      [-3382.19, -74.5, 5080.78, -3382.19, -74.45, 5080.78, -3381.59, -74.49, 5080.32],
      [-3385.87, -74.58, 5083.54, -3387.49, -75.23, 5084.76, -3387.49, -74.62, 5084.76],
      [-3384.22, -76.08, 5077.71, -3382.69, -74.47, 5079.89, -3382.28, -76.08, 5080.47],
      [-3382.69, -74.47, 5079.89, -3382.28, -74.46, 5080.47, -3382.28, -76.08, 5080.47],
      [-3382.28, -76.08, 5080.47, -3382.28, -74.46, 5080.47, -3382.37, -76.08, 5080.55],
      [-3382.28, -74.46, 5080.47, -3382.37, -74.45, 5080.55, -3382.37, -76.08, 5080.55],
      [-3382.37, -74.45, 5080.55, -3382.19, -74.45, 5080.78, -3382.37, -76.08, 5080.55],
      [-3382.37, -76.08, 5080.55, -3382.19, -74.45, 5080.78, -3381.9, -76.08, 5081.14],
      [-3382.19, -74.45, 5080.78, -3381.9, -74.45, 5081.14, -3381.9, -76.08, 5081.14],
      [-3381.9, -76.08, 5081.14, -3381.9, -74.45, 5081.14, -3378.78, -76.08, 5084.98],
      [-3378.78, -76.08, 5084.98, -3381.9, -74.45, 5081.14, -3378.78, -74.16, 5084.98],
      [-3378.78, -74.16, 5084.98, -3381.9, -74.45, 5081.14, -3382.17, -74.16, 5080.8],
      [-3381.9, -74.45, 5081.14, -3382.19, -74.45, 5080.78, -3382.17, -74.16, 5080.8]
    ],
    outline: [[-3374.52, 5090.41], [-3380.78, 5095.48], [-3387.4, 5085.64], [-3387.03, 5085.35], [-3391.93, 5078.85], [-3386.03, 5075.11], [-3384.22, 5077.71]],
    doors: [
      { on: [[-3387.4, 5085.64], [-3380.78, 5095.48]], s: 5.93, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3382.89, 5087.25, -71.62]]
  },
  {
    // A house with a shop (Wohn- und Geschäftshaus in the register, 1900; two storeys) at Landwasserstrasse 46a south of
    // the Restaurant Mühle: its saddle roof on the south (ridge −72.5; batch 5 of 11/1727/963, 80 m²), the pitched block
    // on its north (batch 6, 106 m²), the flat-roofed wings between them and on the east (batches 1 and 0, to −71.8 and
    // −74.3); the slab at the ground before it (batch 8) is taken out. The photograph of the bridge (fairly sure, see the
    // Mühle) shows cream render, white gables, brown tiles and the shop's canopy over the ground floor; built after it,
    // without the shop's name.
    id: 'w1531317217', name: 'the house and shop at Landwasserstrasse 46a',
    exclude: [{ x: -3372.7, z: 5085.1, r: 3 }, { x: -3369.1, z: 5073.9, r: 3 }, { x: -3372.2, z: 5084.8, r: 3 }, { x: -3375.2, z: 5077.6, r: 3 }, { x: -3363.6, z: 5082.2, r: 3 }],
    floor: -84.05, storey: 3.16, base: -85.1, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-3367.11, 5070.27], [-3368.12, 5071.09], [-3372.01, 5066.28], [-3376.35, 5069.79], [-3373.94, 5072.77], [-3375.21, 5073.79], [-3371.15, 5078.8], [-3370.89, 5078.59], [-3368.34, 5081.74], [-3361.98, 5076.59]], roof: 0 },
      { ring: [[-3378.86, 5085.04], [-3373.93, 5091.14], [-3365.95, 5084.68], [-3370.89, 5078.59]], roof: 1 },
      { ring: [[-3370.89, 5078.59], [-3378.78, 5084.98], [-3382.37, 5080.55], [-3382.28, 5080.47], [-3384.22, 5077.71], [-3375.28, 5070.32], [-3373.24, 5072.84], [-3374.5, 5073.87], [-3368.53, 5081.25], [-3366.75, 5079.8], [-3366.1, 5080.81], [-3367.96, 5082.21]], top: -71.81 },
      { ring: [[-3364.83, 5087.23], [-3366.48, 5085.11], [-3365.95, 5084.68], [-3367.96, 5082.21], [-3366.1, 5080.81], [-3366.75, 5079.8], [-3363.61, 5077.26], [-3359.24, 5082.86]], top: -74.29 }
    ],
    roofs: [{
      skin: 'tiles',
      tris: [
        [-3367.11, -70.39, 5070.27, -3368.12, -70.47, 5071.09, -3361.98, -70.39, 5076.59],
        [-3368.34, -70.89, 5081.74, -3361.98, -70.39, 5076.59, -3370.89, -70.89, 5078.59],
        [-3361.98, -70.39, 5076.59, -3368.12, -70.47, 5071.09, -3370.89, -70.89, 5078.59],
        [-3371.15, -70.91, 5078.8, -3370.89, -70.89, 5078.59, -3375.21, -70.91, 5073.79],
        [-3375.21, -70.91, 5073.79, -3370.89, -70.89, 5078.59, -3373.94, -70.81, 5072.77],
        [-3370.89, -70.89, 5078.59, -3368.12, -70.47, 5071.09, -3373.94, -70.81, 5072.77],
        [-3376.35, -70.81, 5069.79, -3373.94, -70.81, 5072.77, -3372.01, -70.47, 5066.28],
        [-3373.94, -70.81, 5072.77, -3368.12, -70.47, 5071.09, -3372.01, -70.47, 5066.28]
      ]
    }, {
      skin: 'tiles',
      tris: [
        [-3373.06, -73.86, 5090.44, -3372.22, -72.7, 5085.57, -3376.24, -72.55, 5088.28],
        [-3376.24, -72.55, 5088.28, -3372.79, -72.7, 5084.87, -3378.08, -73.89, 5084.41],
        [-3378.08, -73.89, 5084.41, -3372.79, -72.7, 5084.87, -3372.2, -73.89, 5079.65],
        [-3372.2, -73.89, 5079.65, -3372.79, -72.7, 5084.87, -3368.27, -72.55, 5081.82],
        [-3372.79, -72.7, 5084.87, -3376.24, -72.55, 5088.28, -3368.27, -72.55, 5081.82],
        [-3376.24, -72.55, 5088.28, -3372.22, -72.7, 5085.57, -3368.27, -72.55, 5081.82],
        [-3372.22, -72.7, 5085.57, -3367.35, -73.86, 5085.81, -3368.27, -72.55, 5081.82],
        [-3368.27, -72.55, 5081.82, -3367.35, -73.86, 5085.81, -3364.55, -74.21, 5084.83],
        [-3364.55, -74.21, 5084.83, -3367.35, -73.86, 5085.81, -3365.85, -74.21, 5085.88],
        [-3367.35, -73.86, 5085.81, -3373.06, -73.86, 5090.44, -3365.85, -74.21, 5085.88],
        [-3365.85, -74.21, 5085.88, -3373.06, -73.86, 5090.44, -3373.32, -74.21, 5091.93],
        [-3373.32, -74.21, 5091.93, -3373.06, -73.86, 5090.44, -3374.07, -74.21, 5092.54],
        [-3374.07, -74.21, 5092.54, -3373.06, -73.86, 5090.44, -3377.02, -72.55, 5088.91],
        [-3373.06, -73.86, 5090.44, -3376.24, -72.55, 5088.28, -3377.02, -72.55, 5088.91],
        [-3377.02, -72.55, 5088.91, -3376.24, -72.55, 5088.28, -3379.86, -74.01, 5085.39],
        [-3376.24, -72.55, 5088.28, -3378.08, -73.89, 5084.41, -3379.86, -74.01, 5085.39],
        [-3379.9, -74.21, 5084.6, -3379.86, -74.01, 5085.39, -3379.51, -74.21, 5084.29],
        [-3379.86, -74.01, 5085.39, -3378.08, -73.89, 5084.41, -3379.51, -74.21, 5084.29],
        [-3379.51, -74.21, 5084.29, -3378.08, -73.89, 5084.41, -3372.04, -74.21, 5078.24],
        [-3378.08, -73.89, 5084.41, -3372.2, -73.89, 5079.65, -3372.04, -74.21, 5078.24],
        [-3372.04, -74.21, 5078.24, -3372.2, -73.89, 5079.65, -3370.74, -74.21, 5077.18],
        [-3370.74, -74.21, 5077.18, -3372.2, -73.89, 5079.65, -3367.49, -72.55, 5081.19],
        [-3372.2, -73.89, 5079.65, -3368.27, -72.55, 5081.82, -3367.49, -72.55, 5081.19],
        [-3368.27, -72.55, 5081.82, -3364.55, -74.21, 5084.83, -3367.49, -72.55, 5081.19],
        [-3373.06, -73.86, 5090.44, -3372.22, -72.7, 5085.57, -3367.35, -73.86, 5085.81]
      ]
    }],
    outline: [[-3367.11, 5070.27], [-3368.12, 5071.09], [-3372.01, 5066.28], [-3376.35, 5069.79], [-3375.66, 5070.64], [-3384.22, 5077.71], [-3382.28, 5080.47], [-3382.37, 5080.55], [-3378.78, 5084.98], [-3378.86, 5085.04], [-3373.93, 5091.14], [-3366.48, 5085.11], [-3364.83, 5087.23], [-3359.24, 5082.86], [-3363.3, 5077.66], [-3361.98, 5076.59]],
    cornice: { out: 0.25, thick: 0.25, colour: [0.55, 0.55, 0.52] },
    doors: [
      { on: [[-3364.83, 5087.23], [-3359.24, 5082.86]], s: 3.55, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3373.12, 5086.91, -71.65]]
  },
  {
    // A house of flats of 2005 at Bockwaldjiweg 1 (two storeys and its attic) under a saddle roof (ridge −48.9; batch 1 of
    // 11/1727/964, 93 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // white render under a top storey of larch boards, dark frames and glass balconies to the valley are guessed after the
    // houses of today in the farmhouses, chalets and barns of the Chummastrasse and the Bockwaldjiweg on the slope above
    // Glaris (1530–1580 m).
    id: 'w213210161', name: 'the house of flats at Bockwaldjiweg 1',
    exclude: [{ x: -3369.5, z: 4901.2, r: 3 }],
    floor: -61.12, storey: 3.27, base: -62.17, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -54.58, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-3367.74, 4904.96], [-3362.49, 4902.2], [-3365.38, 4895.42], [-3376.57, 4899.83], [-3374.74, 4904.47], [-3374.06, 4904.2], [-3372.95, 4907.02]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3361.21, -51.04, 4902.66, -3373.53, -51.26, 4908.28, -3367.32, -48.86, 4905.87],
        [-3373.53, -51.26, 4908.28, -3373.52, -51.03, 4908.32, -3367.32, -48.86, 4905.87],
        [-3370.63, -48.86, 4897.49, -3367.69, -48.86, 4904.94, -3369.94, -49.09, 4897.22],
        [-3367.69, -48.86, 4904.94, -3362.69, -50.72, 4901.74, -3369.94, -49.09, 4897.22],
        [-3369.94, -49.09, 4897.22, -3362.69, -50.72, 4901.74, -3364.84, -51.27, 4894.13],
        [-3364.84, -51.27, 4894.13, -3362.69, -50.72, 4901.74, -3361.21, -51.04, 4902.66],
        [-3361.21, -51.04, 4902.66, -3362.69, -50.72, 4901.74, -3367.32, -48.86, 4905.87],
        [-3362.69, -50.72, 4901.74, -3367.69, -48.86, 4904.94, -3367.32, -48.86, 4905.87],
        [-3367.32, -48.86, 4905.87, -3367.69, -48.86, 4904.94, -3373.52, -51.03, 4908.32],
        [-3373.52, -51.03, 4908.32, -3367.69, -48.86, 4904.94, -3374.63, -51.03, 4905.5],
        [-3367.69, -48.86, 4904.94, -3370.63, -48.86, 4897.49, -3374.63, -51.03, 4905.5],
        [-3375.31, -51.27, 4905.76, -3374.63, -51.03, 4905.5, -3377.87, -51.27, 4899.27],
        [-3374.63, -51.03, 4905.5, -3370.63, -48.86, 4897.49, -3377.87, -51.27, 4899.27],
        [-3377.87, -51.27, 4899.27, -3370.63, -48.86, 4897.49, -3370.99, -48.86, 4896.56],
        [-3370.63, -48.86, 4897.49, -3369.94, -49.09, 4897.22, -3370.99, -48.86, 4896.56],
        [-3369.94, -49.09, 4897.22, -3364.84, -51.27, 4894.13, -3370.99, -48.86, 4896.56]
      ]
    }],
    outline: [[-3367.74, 4904.96], [-3362.49, 4902.2], [-3365.38, 4895.42], [-3376.57, 4899.83], [-3374.74, 4904.47], [-3374.06, 4904.2], [-3372.95, 4907.02]],
    balconies: [
      { on: [[-3367.74, 4904.96], [-3362.49, 4902.2]], s0: 0.5, s1: 5.25, floors: [-57.85, -54.58], depth: 1.6, rail: 'glass' },
      { on: [[-3362.49, 4902.2], [-3365.38, 4895.42]], s0: 0.5, s1: 6.75, floors: [-57.85, -54.58], depth: 1.6, rail: 'glass' },
      { on: [[-3372.95, 4907.02], [-3367.74, 4904.96]], s0: 0.5, s1: 5, floors: [-57.85, -54.58], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[-3365.38, 4895.42], [-3376.57, 4899.83]], s: 6.01, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // The Restaurant Mühle (1934; four storeys in the register, with Landwasserstrasse 46.2) by the bridge over the
    // Landwasser at Glaris: its house under a saddle roof (ridge −61.9; batch 15 of 11/1727/963, 208 m²), its two small
    // roofs on the north-west (batches 9 and 10), the annex on the north-east (batch 14, half flat, half pitched) and the
    // lean-to along its south-east side (batch 13). A photograph on Wikimedia Commons of the bridge (Restaurant Mühle,
    // Brücke über das Landwasser, 2019; fairly sure: the house by the bridge, though it shows the shop of its neighbour at
    // 46a more than the inn) shows cream render, white gables and fascias, a roof of brown tiles, flower boxes; built
    // after it, brown shutters and timber balconies to the valley guessed.
    id: 'w213210219', name: 'the Restaurant Mühle at Landwasserstrasse 46',
    exclude: [{ x: -3366, z: 5061, r: 3 }, { x: -3358.8, z: 5056.8, r: 3 }, { x: -3363.3, z: 5068.4, r: 3 }, { x: -3372.7, z: 5064.2, r: 3 }, { x: -3375.6, z: 5054.1, r: 3 }],
    floor: -79.89, storey: 2.87, base: -80.94, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-3365.76, 5071.36], [-3355.93, 5063.06], [-3366.38, 5050.7], [-3376.2, 5058.99]], roof: 0 },
      { ring: [[-3361.17, 5051.22], [-3363.12, 5052.87], [-3360.01, 5056.56], [-3358.05, 5054.91]], top: -71.72 },
      { ring: [[-3363.12, 5052.87], [-3363.95, 5053.57], [-3356.51, 5062.38], [-3353.73, 5060.03], [-3358.05, 5054.91], [-3360.01, 5056.56]], roof: 1 },
      { ring: [[-3356.44, 5063.49], [-3365.76, 5071.36], [-3369.81, 5066.56], [-3371.43, 5067.8], [-3368.19, 5071.79], [-3367.18, 5070.97], [-3365.42, 5073.14], [-3355.39, 5064.74]], roof: 2 },
      { ring: [[-3369.9, 5065.26], [-3371.42, 5066.54], [-3374.77, 5062.57], [-3373.25, 5061.29]], roof: 3 },
      { ring: [[-3372.02, 5055.46], [-3375.71, 5051.09], [-3378.61, 5053.55], [-3374.92, 5057.92]], roof: 4 }
    ],
    roofs: [{
      skin: 'tiles',
      tris: [
        [-3376.55, -65.2, 5058.96, -3371.28, -61.88, 5054.84, -3371.44, -61.88, 5054.65],
        [-3371.44, -61.88, 5054.65, -3371.28, -61.88, 5054.84, -3366.35, -65.31, 5050.35],
        [-3366.35, -65.31, 5050.35, -3371.28, -61.88, 5054.84, -3355.58, -65.31, 5063.09],
        [-3371.28, -61.88, 5054.84, -3360.84, -61.88, 5067.21, -3355.58, -65.31, 5063.09],
        [-3355.58, -65.31, 5063.09, -3360.84, -61.88, 5067.21, -3360.68, -61.88, 5067.4],
        [-3360.68, -61.88, 5067.4, -3360.84, -61.88, 5067.21, -3365.79, -65.2, 5071.71],
        [-3370.68, -65.2, 5065.91, -3365.79, -65.2, 5071.71, -3370.59, -65.14, 5065.84],
        [-3370.59, -65.14, 5065.84, -3365.79, -65.2, 5071.71, -3370.49, -65.08, 5065.75],
        [-3370.49, -65.08, 5065.75, -3365.79, -65.2, 5071.71, -3369.9, -64.69, 5065.26],
        [-3365.79, -65.2, 5071.71, -3360.84, -61.88, 5067.21, -3369.9, -64.69, 5065.26],
        [-3360.84, -61.88, 5067.21, -3371.28, -61.88, 5054.84, -3369.9, -64.69, 5065.26],
        [-3369.9, -64.69, 5065.26, -3371.28, -61.88, 5054.84, -3373.25, -64.69, 5061.29],
        [-3371.28, -61.88, 5054.84, -3376.55, -65.2, 5058.96, -3373.25, -64.69, 5061.29],
        [-3373.25, -64.69, 5061.29, -3376.55, -65.2, 5058.96, -3373.84, -65.08, 5061.79],
        [-3373.84, -65.08, 5061.79, -3376.55, -65.2, 5058.96, -3373.88, -65.1, 5061.82],
        [-3376.55, -65.2, 5058.96, -3374.03, -65.2, 5061.95, -3373.88, -65.1, 5061.82]
      ]
    }, {
      skin: 'tiles',
      tris: [
        [-3363.12, -70.55, 5052.87, -3363.95, -70.4, 5053.57, -3360.01, -70.55, 5056.56],
        [-3363.95, -70.4, 5053.57, -3356.51, -70.41, 5062.38, -3360.01, -70.55, 5056.56],
        [-3356.51, -70.41, 5062.38, -3353.73, -70.9, 5060.03, -3360.01, -70.55, 5056.56],
        [-3360.01, -70.55, 5056.56, -3353.73, -70.9, 5060.03, -3358.05, -70.9, 5054.91]
      ]
    }, {
      skin: 'tiles',
      tris: [
        [-3356.44, -73.97, 5063.49, -3356.6, -73.97, 5063.62, -3355.39, -73.92, 5064.74],
        [-3356.6, -73.97, 5063.62, -3356.63, -73.97, 5063.65, -3355.39, -73.92, 5064.74],
        [-3356.63, -73.97, 5063.65, -3360.91, -73.97, 5067.26, -3355.39, -73.92, 5064.74],
        [-3355.39, -73.92, 5064.74, -3360.91, -73.97, 5067.26, -3365.42, -73.92, 5073.14],
        [-3360.91, -73.97, 5067.26, -3365.76, -73.97, 5071.36, -3365.42, -73.92, 5073.14],
        [-3365.42, -73.92, 5073.14, -3365.76, -73.97, 5071.36, -3365.58, -73.93, 5072.95],
        [-3365.58, -73.93, 5072.95, -3365.76, -73.97, 5071.36, -3367.18, -74, 5070.97],
        [-3365.76, -73.97, 5071.36, -3369.64, -74.13, 5066.75, -3367.18, -74, 5070.97],
        [-3368.19, -74, 5071.79, -3367.18, -74, 5070.97, -3368.44, -74.01, 5071.48],
        [-3367.18, -74, 5070.97, -3369.64, -74.13, 5066.75, -3368.44, -74.01, 5071.48],
        [-3368.44, -74.01, 5071.48, -3369.64, -74.13, 5066.75, -3371.27, -74.14, 5067.99],
        [-3369.64, -74.13, 5066.75, -3369.81, -74.14, 5066.56, -3371.27, -74.14, 5067.99],
        [-3369.81, -74.14, 5066.56, -3371.43, -74.14, 5067.8, -3371.27, -74.14, 5067.99]
      ]
    }, {
      skin: 'tiles',
      tris: [
        [-3373.9, -62.85, 5060.53, -3376.18, -63.46, 5062.46, -3373.25, -62.85, 5061.29],
        [-3376.18, -63.46, 5062.46, -3371.54, -63.46, 5067.95, -3373.25, -62.85, 5061.29],
        [-3373.25, -62.85, 5061.29, -3371.54, -63.46, 5067.95, -3369.9, -62.85, 5065.26],
        [-3369.9, -62.85, 5065.26, -3371.54, -63.46, 5067.95, -3369.26, -62.85, 5066.02]
      ]
    }, {
      skin: 'tiles',
      tris: [
        [-3372.02, -63.45, 5055.46, -3377.2, -62.69, 5052.35, -3373.51, -62.69, 5056.72],
        [-3373.51, -62.69, 5056.72, -3377.2, -62.69, 5052.35, -3374.92, -63.44, 5057.92],
        [-3375.68, -63.85, 5058.56, -3374.92, -63.44, 5057.92, -3380.02, -63.85, 5053.43],
        [-3374.92, -63.44, 5057.92, -3377.2, -62.69, 5052.35, -3380.02, -63.85, 5053.43],
        [-3380.02, -63.85, 5053.43, -3377.2, -62.69, 5052.35, -3377.84, -62.69, 5051.59],
        [-3377.84, -62.69, 5051.59, -3377.2, -62.69, 5052.35, -3375.59, -63.85, 5049.69],
        [-3377.2, -62.69, 5052.35, -3372.02, -63.45, 5055.46, -3375.59, -63.85, 5049.69],
        [-3372.02, -63.45, 5055.46, -3371.25, -63.85, 5054.82, -3375.59, -63.85, 5049.69]
      ]
    }],
    outline: [[-3356.44, 5063.49], [-3355.93, 5063.06], [-3356.51, 5062.38], [-3353.73, 5060.03], [-3361.17, 5051.22], [-3363.95, 5053.57], [-3366.38, 5050.7], [-3372.02, 5055.46], [-3375.71, 5051.09], [-3378.61, 5053.55], [-3374.93, 5057.91], [-3376.2, 5058.99], [-3373.84, 5061.79], [-3374.77, 5062.57], [-3371.42, 5066.54], [-3370.49, 5065.76], [-3369.81, 5066.56], [-3371.43, 5067.8], [-3368.19, 5071.79], [-3367.18, 5070.97], [-3365.42, 5073.14], [-3355.39, 5064.74]],
    balconies: [
      { on: [[-3365.42, 5073.14], [-3355.39, 5064.74]], s0: 0.5, s1: 12.5, floors: [-77.02], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[-3358.05, 5054.91], [-3361.17, 5051.22]], s: 2.42, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3368.36, 5059.69, -60.98]]
  },
  {
    // A tall narrow annex without an address in the register (OpenStreetMap's w1531317216, about 21 m², in no quarter's
    // list) west of the Restaurant Mühle, as high as the inn's own wings on its north-west, under a steep roof (ridge
    // −62.2; batch 12 of 11/1727/963, its outline the roof's edge 0.35 m in: the survey's walls close a loop of 11 m²
    // only); it stood as a blank box beside the inn. No photograph shows it (Mapillary has no views here; no web search
    // for an unnamed building): cream render, brown shutters and brown tiles like the Mühle's are guessed.
    id: 'w1531317216', name: 'the annex west of the Mühle',
    exclude: [{ x: -3379.1, z: 5058.1, r: 3 }],
    floor: -76.08, storey: 2.95, base: -77.13, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-3376.43, 5059.27], [-3376.7, 5058.96], [-3376.04, 5058.41], [-3378.82, 5054.85], [-3382.27, 5057.54], [-3379.22, 5061.45]], roof: 0 }
    ],
    roofs: [{
      skin: 'tiles',
      tris: [
        [-3377.82, -62.23, 5057.18, -3380.24, -62.23, 5059.08, -3376.2, -63.83, 5059],
        [-3375.92, -64.11, 5059.32, -3376.2, -63.83, 5059, -3379.28, -64.11, 5061.94],
        [-3376.2, -63.83, 5059, -3380.24, -62.23, 5059.08, -3379.28, -64.11, 5061.94],
        [-3379.28, -64.11, 5061.94, -3380.24, -62.23, 5059.08, -3381.03, -62.23, 5059.69],
        [-3381.03, -62.23, 5059.69, -3380.24, -62.23, 5059.08, -3382.76, -64.14, 5057.48],
        [-3380.24, -62.23, 5059.08, -3377.82, -62.23, 5057.18, -3382.76, -64.14, 5057.48],
        [-3382.76, -64.14, 5057.48, -3377.82, -62.23, 5057.18, -3378.76, -64.14, 5054.36],
        [-3378.76, -64.14, 5054.36, -3377.82, -62.23, 5057.18, -3377.03, -62.23, 5056.57],
        [-3377.82, -62.23, 5057.18, -3376.2, -63.83, 5059, -3377.03, -62.23, 5056.57],
        [-3377.03, -62.23, 5056.57, -3376.2, -63.83, 5059, -3375.56, -63.81, 5058.46]
      ]
    }],
    outline: [[-3376.43, 5059.27], [-3376.7, 5058.96], [-3376.04, 5058.41], [-3378.82, 5054.85], [-3382.27, 5057.54], [-3379.22, 5061.45]],
    doors: [
      { on: [[-3376.04, 5058.41], [-3378.82, 5054.85]], s: 2.26, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A shed without an address in the register west of the house at Bockwaldjiweg 1 (OpenStreetMap's w1117784098, 28 m²,
    // in no quarter's list) under a saddle roof (batch 0 of 11/1727/965); it stood as a blank box. No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): weathered grey boards over a rubble foot are
    // guessed after the farmhouses, chalets and barns of the Chummastrasse and the Bockwaldjiweg on the slope above Glaris
    // (1530–1580 m).
    id: 'w1117784098', name: 'the shed west of Bockwaldjiweg 1',
    exclude: [{ x: -3388.7, z: 4890.4, r: 3 }],
    floor: -57.4, storey: 2.91, base: -58.45, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -54.49, colour: C.greyLogs },
    winUpTo: -54.49,
    parts: [
      { ring: [[-3385.53, 4888.34], [-3391.09, 4887.49], [-3391.85, 4892.5], [-3386.29, 4893.34]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3391.45, -50.17, 4889.87, -3385.89, -50.17, 4890.72, -3384.96, -51.2, 4887.92],
        [-3384.96, -51.2, 4887.92, -3385.89, -50.17, 4890.72, -3385.4, -50.17, 4890.79],
        [-3385.4, -50.17, 4890.79, -3385.89, -50.17, 4890.72, -3385.87, -51.42, 4893.91],
        [-3385.89, -50.17, 4890.72, -3391.45, -50.17, 4889.87, -3385.87, -51.42, 4893.91],
        [-3385.87, -51.42, 4893.91, -3391.45, -50.17, 4889.87, -3392.42, -51.42, 4892.92],
        [-3392.42, -51.42, 4892.92, -3391.45, -50.17, 4889.87, -3391.95, -50.17, 4889.8],
        [-3391.95, -50.17, 4889.8, -3391.45, -50.17, 4889.87, -3391.51, -51.2, 4886.92],
        [-3391.45, -50.17, 4889.87, -3384.96, -51.2, 4887.92, -3391.51, -51.2, 4886.92]
      ]
    }],
    outline: [[-3385.53, 4888.34], [-3391.09, 4887.49], [-3391.85, 4892.5], [-3386.29, 4893.34]],
    doors: [
      { on: [[-3391.85, 4892.5], [-3386.29, 4893.34]], s: 2.81, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A shed without an address in the register (OpenStreetMap's w1531317215, in no quarter's list) against the south side
    // of the farm building at Chummastrasse 7.1 under a saddle roof (batch 4 of 11/1727/966, 42 m²); it stood as a blank
    // box beside it. No photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark
    // boards over a rubble foot with a row of small windows, a hay door and a stable door are guessed after the
    // farmhouses, chalets and barns of the Chummastrasse and the Bockwaldjiweg on the slope above Glaris (1530–1580 m).
    id: 'w1531317215', name: 'the shed by Chummastrasse 7.1',
    exclude: [{ x: -3387.6, z: 4780.8, r: 3 }],
    floor: -53.48, storey: 2.69, base: -54.53, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -50.79, colour: C.barn },
    winUpTo: -50.79,
    parts: [
      { ring: [[-3391.21, 4781.29], [-3391.72, 4781.05], [-3389.8, 4776.77], [-3383.18, 4779.75], [-3385.53, 4784.98], [-3391.16, 4782.45], [-3391.6, 4783.42], [-3392.05, 4783.21]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3391.72, -47.74, 4781.05, -3391.21, -47.71, 4781.29, -3389.8, -47.74, 4776.77],
        [-3389.8, -47.74, 4776.77, -3391.21, -47.71, 4781.29, -3383.18, -47.3, 4779.75],
        [-3385.53, -47.3, 4784.98, -3383.18, -47.3, 4779.75, -3385.99, -47.33, 4784.77],
        [-3383.18, -47.3, 4779.75, -3391.21, -47.71, 4781.29, -3385.99, -47.33, 4784.77],
        [-3385.99, -47.33, 4784.77, -3391.21, -47.71, 4781.29, -3391.16, -47.68, 4782.45],
        [-3391.6, -47.68, 4783.42, -3391.16, -47.68, 4782.45, -3392.05, -47.71, 4783.21],
        [-3392.05, -47.71, 4783.21, -3391.16, -47.68, 4782.45, -3391.41, -47.71, 4781.79],
        [-3391.16, -47.68, 4782.45, -3391.21, -47.71, 4781.29, -3391.41, -47.71, 4781.79]
      ]
    }],
    outline: [[-3391.21, 4781.29], [-3391.72, 4781.05], [-3389.8, 4776.77], [-3383.18, 4779.75], [-3385.53, 4784.98], [-3391.16, 4782.45], [-3391.6, 4783.42], [-3392.05, 4783.21]],
    doors: [
      { on: [[-3385.53, 4784.98], [-3383.18, 4779.75]], s: 2.87, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3383.18, 4779.75], [-3389.8, 4776.77]], s: 3.63, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  }
];
lowerHouses('riedweg', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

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
  spinabad: [-3528, -88, 5322, -3500, -84, 5345],
  blockhuus: [-3590, -98, 5670, -3560, -97, 5648],
  muehle: [-3340, -72, 5040, -3370, -70, 5070],
  riedweg: [-3550, -64, 5135, -3525, -66, 5100],
  chummastrasse: [-3488, -14, 4680, -3505, -16, 4648]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
