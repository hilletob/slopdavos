// The houses, farms and barns of Glaris east, Spina and the Rinerhorn valley station (js/spinerstrasse.js), grouped by
// street and hamlet: the house and the barn of the Gadenstättliweg by the Rinerhorn's valley station; the farms, barns,
// stables and the house of the Bordstrasse and the upper Spinerstrasse on the slope east of Glaris; in the hamlet of Spina
// the Tomischhus, the houses Uf Nadisch, Chalet Guarda, Haus Minsch, the Restaurant Spina, the Walserhof and their barns
// along the Spinerstrasse and the Chännjeweg; the farms of the Rinerhornstrasse above it; the farms of the
// Wissigenbodenstrasse; the barns of the Rotschstrasse and the Spinerweg: the round's buildings (gh-b … gh-zp; gh-a, the
// gondola's valley station, is js/bergbahnen.js's and stays the streamed hall) by hand in one module, with the three sheds in
// no list that stood as blank boxes beside them, and the three cellars and garages under the ground taken out. Each its
// surveyed volumes, its roofs and its look. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
// Photographs: Mapillary has no street view of any of these buildings. Web searches (one per named house): for the
// Restaurant Spina photographs of the inn itself (sure: its board "Restaurant Spina" on the log front, the glazed dining room
// over the terrace), taken for its look; for the Walserhof, the Tomischhus, Chalet Guarda, Haus Minsch, the houses Uf Nadisch
// and the house the register calls "Talstation" hotels, holiday flats and houses elsewhere that cannot be matched to them. The
// rest is built in the style of its hamlet: Walser farmhouses (a whitewashed stone ground floor under dark logs), chalets of
// white or cream render under a timber top storey, barns and stables of dark boards on rubble or concrete feet, sheds and
// garages; each one's note says what is guessed.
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
// The names on the walls: one 512 × 128 atlas (the Restaurant Spina's board)
export const ATLAS_SIZE = [512, 128];
export const ATLAS = { spina: [0, 0, 512, 128] };

const C = COLOURS;
export const HOUSES = [
  {
    // The house at Gadenstättliweg 1 (three storeys; the register names it "Talstation", the valley station's house, the
    // station itself being js/bergbahnen.js's) under a saddle roof (ridge −53.2; batch 4 of 11/1726/957, 114 m²), 90 m
    // east of the gondola's hall and 25 m north of its rope. No photograph shows it for sure (Mapillary has no views here;
    // the web search for its name found other houses): white render under a top storey of larch boards, brown shutters and
    // timber balconies to the valley are guessed after the houses and barns of the Gadenstättliweg by the Rinerhorn valley
    // station (about 1490–1500 m).
    id: 'w331003043', name: 'the house at Gadenstättliweg 1',
    exclude: [{ x: -3473.5, z: 5663.1, r: 3 }],
    floor: -66.7, storey: 2.65, base: -67.75, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -58.75, colour: C.larch },
    parts: [
      { ring: [[-3474.51, 5670.78], [-3466.47, 5666.31], [-3472.48, 5655.48], [-3480.52, 5659.95]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3468.63, -53.22, 5660.35, -3469.5, -53.22, 5660.84, -3465.11, -56.31, 5666.69],
        [-3465.11, -56.31, 5666.69, -3469.5, -53.22, 5660.84, -3474.9, -56.31, 5672.14],
        [-3469.5, -53.22, 5660.84, -3477.55, -53.21, 5665.31, -3474.9, -56.31, 5672.14],
        [-3474.9, -56.31, 5672.14, -3477.55, -53.21, 5665.31, -3478.42, -53.21, 5665.79],
        [-3478.42, -53.21, 5665.79, -3477.55, -53.21, 5665.31, -3481.88, -56.31, 5659.56],
        [-3481.88, -56.31, 5659.56, -3477.55, -53.21, 5665.31, -3472.09, -56.31, 5654.12],
        [-3477.55, -53.21, 5665.31, -3469.5, -53.22, 5660.84, -3472.09, -56.31, 5654.12],
        [-3469.5, -53.22, 5660.84, -3468.63, -53.22, 5660.35, -3472.09, -56.31, 5654.12]
      ]
    }],
    outline: [[-3474.51, 5670.78], [-3466.47, 5666.31], [-3472.48, 5655.48], [-3480.52, 5659.95]],
    balconies: [
      { on: [[-3480.52, 5659.95], [-3474.51, 5670.78]], s0: 0.5, s1: 11.75, floors: [-64.05, -61.4, -58.75], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3474.51, 5670.78], [-3466.47, 5666.31]], s: 4.6, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3472.49, 5661.47, -52.31]]
  },
  {
    // A small barn of 1900 at Bordstrasse 3.2 under a saddle roof (ridge 13.1; batch 1 of 11/1726/952, 30 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot are guessed after the farms and barns of the Bordstrasse on the slope east of Glaris (about 1570–1600 m).
    id: 'w331003001', name: 'the barn at Bordstrasse 3.2',
    exclude: [{ x: -3464.6, z: 6198.6, r: 3 }],
    floor: 3.56, storey: 2.71, base: 2.51, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 6.27, colour: C.barn },
    winUpTo: 6.27,
    parts: [
      { ring: [[-3461.31, 6196.72], [-3466.76, 6195.38], [-3468.03, 6200.54], [-3462.58, 6201.89]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3460.91, 13.14, 6199.29, -3461.88, 13.14, 6199.05, -3461.85, 11.67, 6203.1],
        [-3461.88, 13.14, 6199.05, -3467.33, 13.14, 6197.7, -3461.85, 11.67, 6203.1],
        [-3461.85, 11.67, 6203.1, -3467.33, 13.14, 6197.7, -3469.24, 11.67, 6201.27],
        [-3469.24, 11.67, 6201.27, -3467.33, 13.14, 6197.7, -3468.3, 13.14, 6197.46],
        [-3468.3, 13.14, 6197.46, -3467.33, 13.14, 6197.7, -3467.49, 11.67, 6194.17],
        [-3467.33, 13.14, 6197.7, -3461.88, 13.14, 6199.05, -3467.49, 11.67, 6194.17],
        [-3467.49, 11.67, 6194.17, -3461.88, 13.14, 6199.05, -3460.1, 11.67, 6195.99],
        [-3461.88, 13.14, 6199.05, -3460.91, 13.14, 6199.29, -3460.1, 11.67, 6195.99]
      ]
    }],
    outline: [[-3461.31, 6196.72], [-3466.76, 6195.38], [-3468.03, 6200.54], [-3462.58, 6201.89]],
    doors: [
      { on: [[-3462.58, 6201.89], [-3461.31, 6196.72]], s: 2.66, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 at Gadenstättliweg 2.1 under a saddle roof (ridge −48.8; batch 1 of 11/1727/957, 64 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot and a hay door are guessed after the houses and barns of the Gadenstättliweg by the Rinerhorn valley station
    // (about 1490–1500 m).
    id: 'w331003042', name: 'the barn at Gadenstättliweg 2.1',
    exclude: [{ x: -3444.1, z: 5668.2, r: 3 }],
    floor: -59.11, storey: 2.86, base: -60.16, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -56.25, colour: C.barn },
    winUpTo: -56.25,
    parts: [
      { ring: [[-3439.72, 5672.11], [-3439.16, 5665.49], [-3448.52, 5664.46], [-3449.1, 5671.32]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3448.81, -48.82, 5667.88, -3439.43, -48.82, 5668.67, -3438.35, -50.36, 5664.82],
        [-3438.35, -50.36, 5664.82, -3439.43, -48.82, 5668.67, -3438.68, -48.82, 5668.73],
        [-3438.68, -48.82, 5668.73, -3439.43, -48.82, 5668.67, -3439.03, -50.32, 5672.92],
        [-3439.43, -48.82, 5668.67, -3448.81, -48.82, 5667.88, -3439.03, -50.32, 5672.92],
        [-3439.03, -50.32, 5672.92, -3448.81, -48.82, 5667.88, -3449.91, -50.32, 5672.01],
        [-3449.91, -50.32, 5672.01, -3448.81, -48.82, 5667.88, -3449.56, -48.82, 5667.82],
        [-3449.56, -48.82, 5667.82, -3448.81, -48.82, 5667.88, -3449.2, -50.48, 5663.63],
        [-3448.81, -48.82, 5667.88, -3438.35, -50.36, 5664.82, -3449.2, -50.48, 5663.63]
      ]
    }],
    outline: [[-3439.72, 5672.11], [-3439.16, 5665.49], [-3448.52, 5664.46], [-3449.1, 5671.32]],
    doors: [
      { on: [[-3439.72, 5672.11], [-3439.16, 5665.49]], s: 3.32, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3439.16, 5665.49], [-3448.52, 5664.46]], s: 4.71, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable of 1905 at Bordstrasse 2.2 and 2.3 under a saddle roof (ridge 28.1; batch 2 of 11/1727/953, 105 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot, hay and stable doors are guessed after the farms and barns of the Bordstrasse on the slope east of Glaris
    // (about 1570–1600 m).
    id: 'w331003003', name: 'the stable at Bordstrasse 2.2',
    exclude: [{ x: -3410.2, z: 6187.8, r: 3 }],
    floor: 14.1, storey: 2.85, base: 13.05, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 16.95, colour: C.barn },
    winUpTo: 16.95,
    parts: [
      { ring: [[-3416.32, 6191.8], [-3406.65, 6194.18], [-3404.12, 6183.94], [-3413.79, 6181.56]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3408.59, 28.06, 6182.32, -3408.71, 28.06, 6182.81, -3403.52, 25.63, 6183.57],
        [-3408.71, 28.06, 6182.81, -3411.23, 28.06, 6193.05, -3403.52, 25.63, 6183.57],
        [-3403.52, 25.63, 6183.57, -3411.23, 28.06, 6193.05, -3406.28, 25.63, 6194.78],
        [-3406.28, 25.63, 6194.78, -3411.23, 28.06, 6193.05, -3411.35, 28.06, 6193.53],
        [-3411.35, 28.06, 6193.53, -3411.23, 28.06, 6193.05, -3416.92, 25.63, 6192.16],
        [-3416.92, 25.63, 6192.16, -3411.23, 28.06, 6193.05, -3414.16, 25.63, 6180.95],
        [-3411.23, 28.06, 6193.05, -3408.71, 28.06, 6182.81, -3414.16, 25.63, 6180.95],
        [-3408.71, 28.06, 6182.81, -3408.59, 28.06, 6182.32, -3414.16, 25.63, 6180.95]
      ]
    }],
    outline: [[-3416.32, 6191.8], [-3406.65, 6194.18], [-3404.12, 6183.94], [-3413.79, 6181.56]],
    doors: [
      { on: [[-3406.65, 6194.18], [-3404.12, 6183.94]], s: 5.27, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1917 at Rotschstrasse 3.1 under a saddle roof (ridge 46.8; batch 0 of 11/1727/948, 64 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot are
    // guessed after the barns of the Rotschstrasse and the Spinerweg on the slope above Glaris (about 1595–1640 m).
    id: 'w796866081', name: 'the barn at Rotschstrasse 3.1',
    exclude: [{ x: -3404.6, z: 6645.9, r: 3 }],
    floor: 36.24, storey: 2.94, base: 35.19, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 39.18, colour: C.barn },
    winUpTo: 39.18,
    parts: [
      { ring: [[-3399.12, 6644.02], [-3408.21, 6641.46], [-3410.03, 6647.95], [-3400.94, 6650.51]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3398.5, 45.22, 6643.67, -3399.97, 46.77, 6647.05, -3399.49, 46.77, 6647.19],
        [-3399.49, 46.77, 6647.19, -3399.97, 46.77, 6647.05, -3400.6, 45.22, 6651.12],
        [-3399.97, 46.77, 6647.05, -3409.06, 46.77, 6644.49, -3400.6, 45.22, 6651.12],
        [-3400.6, 45.22, 6651.12, -3409.06, 46.77, 6644.49, -3410.65, 45.22, 6648.29],
        [-3410.65, 45.22, 6648.29, -3409.06, 46.77, 6644.49, -3409.54, 46.77, 6644.36],
        [-3409.54, 46.77, 6644.36, -3409.06, 46.77, 6644.49, -3408.55, 45.22, 6640.84],
        [-3409.06, 46.77, 6644.49, -3399.97, 46.77, 6647.05, -3408.55, 45.22, 6640.84],
        [-3399.97, 46.77, 6647.05, -3398.5, 45.22, 6643.67, -3408.55, 45.22, 6640.84]
      ]
    }],
    outline: [[-3399.12, 6644.02], [-3408.21, 6641.46], [-3410.03, 6647.95], [-3400.94, 6650.51]],
    doors: [
      { on: [[-3399.12, 6644.02], [-3408.21, 6641.46]], s: 4.72, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A shed of 1992 at Bordstrasse 2.1 under a saddle roof (ridge 25.5; batch 0 of 11/1727/953, 65 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): a concrete foot under larch boards
    // and a wide door are guessed.
    id: 'w331003005', name: 'the shed at Bordstrasse 2.1',
    exclude: [{ x: -3386.9, z: 6190.1, r: 3 }],
    floor: 17.35, storey: 2.86, base: 16.3, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 20.21, colour: C.larch },
    winUpTo: 20.21,
    parts: [
      { ring: [[-3382.18, 6186.83], [-3389.32, 6184.92], [-3391.6, 6193.35], [-3384.45, 6195.27]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3390.79, 25.53, 6190.33, -3383.63, 25.53, 6192.25, -3390.14, 24.43, 6187.92],
        [-3383.63, 25.53, 6192.25, -3382.99, 24.43, 6189.84, -3390.14, 24.43, 6187.92],
        [-3390.14, 24.43, 6187.92, -3382.99, 24.43, 6189.84, -3389.68, 23.28, 6184.31],
        [-3389.68, 23.28, 6184.31, -3382.99, 24.43, 6189.84, -3381.57, 23.28, 6186.48],
        [-3381.57, 23.28, 6186.48, -3382.99, 24.43, 6189.84, -3382.51, 24.43, 6189.97],
        [-3382.99, 24.43, 6189.84, -3383.63, 25.53, 6192.25, -3382.51, 24.43, 6189.97],
        [-3382.51, 24.43, 6189.97, -3383.63, 25.53, 6192.25, -3383.15, 25.53, 6192.38],
        [-3383.15, 25.53, 6192.38, -3383.63, 25.53, 6192.25, -3384.09, 24.21, 6195.88],
        [-3383.63, 25.53, 6192.25, -3390.79, 25.53, 6190.33, -3384.09, 24.21, 6195.88],
        [-3384.09, 24.21, 6195.88, -3390.79, 25.53, 6190.33, -3392.21, 24.21, 6193.71],
        [-3392.21, 24.21, 6193.71, -3390.79, 25.53, 6190.33, -3391.27, 25.53, 6190.2],
        [-3391.27, 25.53, 6190.2, -3390.79, 25.53, 6190.33, -3390.63, 24.43, 6187.79],
        [-3390.79, 25.53, 6190.33, -3390.14, 24.43, 6187.92, -3390.63, 24.43, 6187.79],
        [-3390.14, 24.43, 6187.92, -3389.68, 23.28, 6184.31, -3390.63, 24.43, 6187.79]
      ]
    }],
    outline: [[-3382.18, 6186.83], [-3389.32, 6184.92], [-3391.6, 6193.35], [-3384.45, 6195.27]],
    doors: [
      { on: [[-3389.32, 6184.92], [-3391.6, 6193.35]], s: 4.37, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3384.45, 6195.27], [-3382.18, 6186.83]], s: 4.37, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A farmhouse at Bordstrasse 2 (two storeys) under a saddle roof over a notched plan (ridge 30.8; batch 3 of
    // 11/1727/952, 140 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a
    // Walser house is guessed after the farms and barns of the Bordstrasse on the slope east of Glaris (about 1570–1600
    // m): a whitewashed ground floor under dark logs, green shutters, a carved balcony to the valley.
    id: 'w331003004', name: 'the farmhouse at Bordstrasse 2',
    exclude: [{ x: -3384.3, z: 6219, r: 3 }],
    floor: 18.47, storey: 3.21, base: 17.42, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 24.89, colour: C.logs },
    parts: [
      { ring: [[-3377.04, 6214.31], [-3377.72, 6223.91], [-3383.29, 6223.51], [-3383.39, 6224.9], [-3386.75, 6224.67], [-3386.66, 6223.38], [-3391.65, 6223.03], [-3390.97, 6213.32]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3392.3, 30.79, 6217.94, -3391.3, 30.79, 6218.01, -3391.9, 28.47, 6212.25],
        [-3391.9, 28.47, 6212.25, -3391.3, 30.79, 6218.01, -3375.97, 28.47, 6213.38],
        [-3391.3, 30.79, 6218.01, -3377.37, 30.79, 6218.99, -3375.97, 28.47, 6213.38],
        [-3375.97, 28.47, 6213.38, -3377.37, 30.79, 6218.99, -3376.37, 30.79, 6219.06],
        [-3376.37, 30.79, 6219.06, -3377.37, 30.79, 6218.99, -3376.79, 28.6, 6224.98],
        [-3376.79, 28.6, 6224.98, -3377.37, 30.79, 6218.99, -3382.36, 28.6, 6224.58],
        [-3377.37, 30.79, 6218.99, -3391.3, 30.79, 6218.01, -3382.36, 28.6, 6224.58],
        [-3387.81, 28.08, 6225.59, -3382.46, 28.08, 6225.97, -3387.72, 28.56, 6224.31],
        [-3382.46, 28.08, 6225.97, -3382.36, 28.6, 6224.58, -3387.72, 28.56, 6224.31],
        [-3382.36, 28.6, 6224.58, -3391.3, 30.79, 6218.01, -3387.72, 28.56, 6224.31],
        [-3387.72, 28.56, 6224.31, -3391.3, 30.79, 6218.01, -3392.72, 28.56, 6223.96],
        [-3391.3, 30.79, 6218.01, -3392.3, 30.79, 6217.94, -3392.72, 28.56, 6223.96]
      ]
    }],
    outline: [[-3377.04, 6214.31], [-3377.72, 6223.91], [-3383.29, 6223.51], [-3383.39, 6224.9], [-3386.75, 6224.67], [-3386.66, 6223.38], [-3391.65, 6223.03], [-3390.97, 6213.32]],
    balconies: [
      { on: [[-3390.97, 6213.32], [-3391.65, 6223.03]], s0: 0.5, s1: 9, floors: [21.68, 24.89], depth: 1.1, rail: 'carved' },
      { on: [[-3377.04, 6214.31], [-3390.97, 6213.32]], s0: 4.75, s1: 13.25, floors: [21.68], depth: 1.1, rail: 'carved' },
      { on: [[-3377.04, 6214.31], [-3390.97, 6213.32]], s0: 0.5, s1: 13.25, floors: [24.89], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3383.29, 6223.51], [-3377.72, 6223.91]], s: 2.79, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3386.79, 6219.23, 31.69]]
  },
  {
    // The house Uf Nadisch at Spinerstrasse 4 (of 1953; one storey in the register over a ground floor on the slope) under
    // a saddle roof over an L-shaped plan (ridge 20.3; batch 0 of 11/1727/956, 216 m²). No photograph shows it for sure
    // (Mapillary has no views here; the web search for its name found other houses): white render under a top storey of
    // larch boards, green shutters and timber balconies are guessed after the farms, barns and chalets of the hamlet of
    // Spina along the Spinerstrasse (about 1570–1630 m).
    id: 'w331003021', name: 'Uf Nadisch (Spinerstrasse 4)',
    exclude: [{ x: -3363.3, z: 5861, r: 3 }],
    floor: 11.02, storey: 3.3, base: 9.97, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 14.32, colour: C.larch },
    parts: [
      { ring: [[-3373.93, 5851.01], [-3359.42, 5852.64], [-3352.62, 5867.57], [-3360.44, 5871.13], [-3364.88, 5861.39], [-3372.61, 5860.53], [-3371.86, 5854.02], [-3374.24, 5853.76]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3361.59, 20.34, 5856.27, -3355.78, 20.34, 5869.01, -3351.29, 17.68, 5868.06],
        [-3351.29, 17.68, 5868.06, -3355.78, 20.34, 5869.01, -3355.37, 20.34, 5869.92],
        [-3355.37, 20.34, 5869.92, -3355.78, 20.34, 5869.01, -3360.93, 17.68, 5872.46],
        [-3366.04, 17.68, 5861.26, -3360.93, 17.68, 5872.46, -3364.94, 18.1, 5861.38],
        [-3360.93, 17.68, 5872.46, -3355.78, 20.34, 5869.01, -3364.94, 18.1, 5861.38],
        [-3355.78, 20.34, 5869.01, -3361.59, 20.34, 5856.27, -3364.94, 18.1, 5861.38],
        [-3361.59, 20.34, 5856.27, -3371.99, 20.34, 5855.1, -3364.94, 18.1, 5861.38],
        [-3364.88, 18.1, 5861.39, -3364.94, 18.1, 5861.38, -3364.39, 17.68, 5862.45],
        [-3364.39, 17.68, 5862.45, -3364.94, 18.1, 5861.38, -3373.71, 17.68, 5861.41],
        [-3364.94, 18.1, 5861.38, -3371.99, 20.34, 5855.1, -3373.71, 17.68, 5861.41],
        [-3373.71, 17.68, 5861.41, -3371.99, 20.34, 5855.1, -3372.98, 20.34, 5854.99],
        [-3372.98, 20.34, 5854.99, -3371.99, 20.34, 5855.1, -3372.97, 20.29, 5854.9],
        [-3371.99, 20.34, 5855.1, -3361.59, 20.34, 5856.27, -3372.97, 20.29, 5854.9],
        [-3375.34, 20.29, 5854.64, -3372.97, 20.29, 5854.9, -3374.81, 17.68, 5849.91],
        [-3358.75, 17.68, 5851.71, -3374.81, 17.68, 5849.91, -3359.38, 18.28, 5852.73],
        [-3374.81, 17.68, 5849.91, -3372.97, 20.29, 5854.9, -3359.38, 18.28, 5852.73],
        [-3372.97, 20.29, 5854.9, -3361.59, 20.34, 5856.27, -3359.38, 18.28, 5852.73],
        [-3361.59, 20.34, 5856.27, -3351.29, 17.68, 5868.06, -3359.38, 18.28, 5852.73],
        [-3351.29, 17.68, 5868.06, -3358.75, 17.68, 5851.71, -3359.38, 18.28, 5852.73],
        [-3359.38, 18.28, 5852.73, -3358.75, 17.68, 5851.71, -3359.42, 18.19, 5852.64],
        [-3358.75, 17.68, 5851.71, -3360.52, 17.68, 5852.52, -3359.42, 18.19, 5852.64]
      ]
    }],
    outline: [[-3373.93, 5851.01], [-3359.42, 5852.64], [-3352.62, 5867.57], [-3360.44, 5871.13], [-3364.88, 5861.39], [-3372.61, 5860.53], [-3371.86, 5854.02], [-3374.24, 5853.76]],
    balconies: [
      { on: [[-3371.86, 5854.02], [-3372.61, 5860.53]], s0: 0.5, s1: 6, floors: [14.32], depth: 1.3, rail: 'timber' },
      { on: [[-3364.88, 5861.39], [-3360.44, 5871.13]], s0: 0.5, s1: 10, floors: [14.32], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3352.62, 5867.57], [-3359.42, 5852.64]], s: 8.2, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3360.95, 5864.01, 21.24]]
  },
  {
    // A barn of 1900 at Spinerweg 2.1 under a saddle roof (ridge 93.0; batch 1 of 11/1727/948, 90 m²), the highest of the
    // round. No photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over
    // a rubble foot are guessed after the barns of the Rotschstrasse and the Spinerweg on the slope above Glaris (about
    // 1595–1640 m).
    id: 'w796866080', name: 'the barn at Spinerweg 2.1',
    exclude: [{ x: -3340.6, z: 6729.3, r: 3 }],
    floor: 80.62, storey: 3.3, base: 79.57, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 83.92, colour: C.barn },
    winUpTo: 83.92,
    parts: [
      { ring: [[-3333.81, 6728.18], [-3343.67, 6723.25], [-3347.53, 6730.33], [-3337.41, 6735.39]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3348.22, 90.79, 6730.55, -3345.42, 92.98, 6726.47, -3345.87, 92.98, 6726.24],
        [-3345.87, 92.98, 6726.24, -3345.42, 92.98, 6726.47, -3343.87, 90.66, 6722.59],
        [-3345.42, 92.98, 6726.47, -3335.44, 92.98, 6731.45, -3343.87, 90.66, 6722.59],
        [-3343.87, 90.66, 6722.59, -3335.44, 92.98, 6731.45, -3333.14, 90.66, 6727.96],
        [-3333.14, 90.66, 6727.96, -3335.44, 92.98, 6731.45, -3335, 92.98, 6731.68],
        [-3335, 92.98, 6731.68, -3335.44, 92.98, 6731.45, -3337.19, 90.79, 6736.06],
        [-3335.44, 92.98, 6731.45, -3345.42, 92.98, 6726.47, -3337.19, 90.79, 6736.06],
        [-3345.42, 92.98, 6726.47, -3348.22, 90.79, 6730.55, -3337.19, 90.79, 6736.06]
      ]
    }],
    outline: [[-3333.81, 6728.18], [-3343.67, 6723.25], [-3347.53, 6730.33], [-3337.41, 6735.39]],
    doors: [
      { on: [[-3337.41, 6735.39], [-3333.81, 6728.18]], s: 4.03, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3347.53, 6730.33], [-3337.41, 6735.39]], s: 5.66, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A small barn of 1900 at Spinerstrasse 10.3 under a saddle roof (ridge 36.2; batch 1 of 11/1727/952, 35 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot are guessed after the farms and barns of the Bordstrasse on the slope east of Glaris (about 1570–1600 m).
    id: 'w331003006', name: 'the barn at Spinerstrasse 10.3',
    exclude: [{ x: -3334.3, z: 6220, r: 3 }],
    floor: 26.23, storey: 2.81, base: 25.18, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 29.04, colour: C.barn },
    winUpTo: 29.04,
    parts: [
      { ring: [[-3331.6, 6223.17], [-3331.06, 6217.37], [-3337.1, 6216.81], [-3337.65, 6222.6]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3334.81, 36.2, 6223.87, -3334.72, 36.2, 6222.87, -3338.73, 34.84, 6223.5],
        [-3338.73, 34.84, 6223.5, -3334.72, 36.2, 6222.87, -3338.01, 34.84, 6215.72],
        [-3334.72, 36.2, 6222.87, -3334.18, 36.2, 6217.08, -3338.01, 34.84, 6215.72],
        [-3338.01, 34.84, 6215.72, -3334.18, 36.2, 6217.08, -3334.09, 36.21, 6216.09],
        [-3334.09, 36.21, 6216.09, -3334.18, 36.2, 6217.08, -3329.97, 34.66, 6216.47],
        [-3334.18, 36.2, 6217.08, -3334.72, 36.2, 6222.87, -3329.97, 34.66, 6216.47],
        [-3329.97, 34.66, 6216.47, -3334.72, 36.2, 6222.87, -3330.7, 34.66, 6224.25],
        [-3334.72, 36.2, 6222.87, -3334.81, 36.2, 6223.87, -3330.7, 34.66, 6224.25]
      ]
    }],
    outline: [[-3331.6, 6223.17], [-3331.06, 6217.37], [-3337.1, 6216.81], [-3337.65, 6222.6]],
    doors: [
      { on: [[-3337.65, 6222.6], [-3331.6, 6223.17]], s: 3.04, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 at Spinerstrasse 6.1 under a saddle roof (ridge 22.4; batch 2 of 11/1727/955, 90 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot are
    // guessed after the farms, barns and chalets of the hamlet of Spina along the Spinerstrasse (about 1570–1630 m).
    id: 'w331003020', name: 'the barn at Spinerstrasse 6.1',
    exclude: [{ x: -3314.2, z: 5926.1, r: 3 }],
    floor: 10.88, storey: 2.8, base: 9.83, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 13.68, colour: C.barn },
    winUpTo: 13.68,
    parts: [
      { ring: [[-3310.85, 5932.02], [-3308.96, 5921.96], [-3317.56, 5920.34], [-3319.45, 5930.41]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3314.1, 22.37, 5932.17, -3313.96, 22.37, 5931.44, -3320.33, 19.27, 5931.01],
        [-3320.33, 19.27, 5931.01, -3313.96, 22.37, 5931.44, -3318.16, 19.27, 5919.47],
        [-3313.96, 22.37, 5931.44, -3312.07, 22.37, 5921.38, -3318.16, 19.27, 5919.47],
        [-3318.16, 19.27, 5919.47, -3312.07, 22.37, 5921.38, -3311.93, 22.37, 5920.64],
        [-3311.93, 22.37, 5920.64, -3312.07, 22.37, 5921.38, -3308.09, 20.49, 5921.36],
        [-3308.09, 20.49, 5921.36, -3312.07, 22.37, 5921.38, -3310.25, 20.49, 5932.9],
        [-3312.07, 22.37, 5921.38, -3313.96, 22.37, 5931.44, -3310.25, 20.49, 5932.9],
        [-3313.96, 22.37, 5931.44, -3314.1, 22.37, 5932.17, -3310.25, 20.49, 5932.9]
      ]
    }],
    outline: [[-3310.85, 5932.02], [-3308.96, 5921.96], [-3317.56, 5920.34], [-3319.45, 5930.41]],
    doors: [
      { on: [[-3310.85, 5932.02], [-3308.96, 5921.96]], s: 5.12, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3317.56, 5920.34], [-3319.45, 5930.41]], s: 5.12, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable of 1943 at Spinerstrasse 6.2 under a saddle roof (ridge 26.7; batch 0 of 11/1727/955, 130 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot, hay and stable doors are guessed after the farms, barns and chalets of the hamlet of Spina along the
    // Spinerstrasse (about 1570–1630 m).
    id: 'w331003019', name: 'the stable at Spinerstrasse 6.2',
    exclude: [{ x: -3309.3, z: 5942.5, r: 3 }],
    floor: 11.8, storey: 3.05, base: 10.75, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 14.85, colour: C.barn },
    winUpTo: 14.85,
    parts: [
      { ring: [[-3302.82, 5937.56], [-3313.45, 5935.53], [-3315.9, 5947.12], [-3305.28, 5949.43]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3307.77, 26.69, 5936.12, -3307.88, 26.69, 5936.59, -3302.99, 24.36, 5938.41],
        [-3302.99, 24.36, 5938.41, -3307.88, 26.69, 5936.59, -3310.3, 26.56, 5948.34],
        [-3310.3, 26.56, 5948.34, -3307.88, 26.69, 5936.59, -3310.59, 26.69, 5948.28],
        [-3310.59, 26.69, 5948.28, -3307.88, 26.69, 5936.59, -3314.03, 24.04, 5934.65],
        [-3307.88, 26.69, 5936.59, -3307.77, 26.69, 5936.12, -3314.03, 24.04, 5934.65],
        [-3314.03, 24.04, 5934.65, -3307.77, 26.69, 5936.12, -3301.93, 24.04, 5936.96],
        [-3307.77, 26.69, 5936.12, -3302.99, 24.36, 5938.41, -3301.93, 24.04, 5936.96],
        [-3301.93, 24.04, 5936.96, -3302.99, 24.36, 5938.41, -3304.7, 24.04, 5950.33],
        [-3302.99, 24.36, 5938.41, -3310.3, 26.56, 5948.34, -3304.7, 24.04, 5950.33],
        [-3304.7, 24.04, 5950.33, -3310.3, 26.56, 5948.34, -3310.74, 26.69, 5948.94],
        [-3310.3, 26.56, 5948.34, -3310.59, 26.69, 5948.28, -3310.74, 26.69, 5948.94],
        [-3310.59, 26.69, 5948.28, -3314.03, 24.04, 5934.65, -3310.74, 26.69, 5948.94],
        [-3314.03, 24.04, 5934.65, -3316.79, 24.04, 5947.69, -3310.74, 26.69, 5948.94]
      ]
    }],
    outline: [[-3302.82, 5937.56], [-3313.45, 5935.53], [-3315.9, 5947.12], [-3305.28, 5949.43]],
    doors: [
      { on: [[-3305.28, 5949.43], [-3302.82, 5937.56]], s: 6.06, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 at Spinerstrasse 2.1 under a saddle roof (ridge 22.7; batch 0 of 11/1727/957, 99 m²) and its lean-to
    // on the north (batch 2 of 11/1727/957, 14 m²). No photograph shows it (Mapillary has no views here; no web search for
    // an unnamed building): dark boards over a rubble foot are guessed after the farms, barns and chalets of the hamlet of
    // Spina along the Spinerstrasse (about 1570–1630 m).
    id: 'w331003036', name: 'the barn at Spinerstrasse 2.1',
    exclude: [{ x: -3308.2, z: 5752.1, r: 3 }, { x: -3307.4, z: 5757.5, r: 3 }],
    floor: 10.76, storey: 3.19, base: 9.71, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 13.95, colour: C.barn },
    winUpTo: 13.95,
    parts: [
      { ring: [[-3312.43, 5752.52], [-3312.58, 5750.83], [-3304.21, 5750.09], [-3304.06, 5751.78]], roof: 0 },
      { ring: [[-3303.29, 5751.71], [-3302.33, 5762.51], [-3311.47, 5763.32], [-3312.43, 5752.52]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3303.06, 18.91, 5754.31, -3302.83, 18.91, 5754.29, -3303.29, 18.26, 5751.71],
        [-3312.2, 18.91, 5755.13, -3312.43, 18.26, 5752.52, -3313.2, 18.91, 5755.21],
        [-3313.2, 18.91, 5755.21, -3312.43, 18.26, 5752.52, -3313.67, 17.58, 5749.92],
        [-3313.67, 17.58, 5749.92, -3312.43, 18.26, 5752.52, -3303.3, 17.58, 5749],
        [-3312.43, 18.26, 5752.52, -3304.06, 18.26, 5751.78, -3303.3, 17.58, 5749],
        [-3304.06, 18.26, 5751.78, -3303.29, 18.26, 5751.71, -3303.3, 17.58, 5749],
        [-3303.29, 18.26, 5751.71, -3302.83, 18.91, 5754.29, -3303.3, 17.58, 5749]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3301.79, 22.72, 5757.29, -3302.78, 22.72, 5757.38, -3301.24, 20.29, 5763.42],
        [-3301.24, 20.29, 5763.42, -3302.78, 22.72, 5757.38, -3312.38, 20.29, 5764.41],
        [-3302.78, 22.72, 5757.38, -3311.93, 22.72, 5758.19, -3312.38, 20.29, 5764.41],
        [-3312.38, 20.29, 5764.41, -3311.93, 22.72, 5758.19, -3312.92, 22.72, 5758.28],
        [-3312.92, 22.72, 5758.28, -3311.93, 22.72, 5758.19, -3313.52, 20.51, 5751.62],
        [-3311.93, 22.72, 5758.19, -3302.78, 22.72, 5757.38, -3313.52, 20.51, 5751.62],
        [-3313.52, 20.51, 5751.62, -3302.78, 22.72, 5757.38, -3302.38, 20.51, 5750.63],
        [-3302.78, 22.72, 5757.38, -3301.79, 22.72, 5757.29, -3302.38, 20.51, 5750.63]
      ]
    }],
    outline: [[-3311.47, 5763.32], [-3302.33, 5762.51], [-3303.29, 5751.71], [-3304.06, 5751.78], [-3304.21, 5750.09], [-3312.58, 5750.83]],
    doors: [
      { on: [[-3302.33, 5762.51], [-3303.29, 5751.71]], s: 5.42, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 at Wissigenbodenstrasse 2.1 under a saddle roof (ridge 60.4; batch 5 of 11/1727/950, 119 m²); the low
    // slab the survey has at its east side (batches 0 and 2, 1 m over the ground: a ramp to the hay floor) is taken out.
    // No photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a
    // rubble foot, hay doors are guessed after the farms of the Wissigenbodenstrasse above Glaris (about 1600–1640 m).
    id: 'w123368206', name: 'the barn at Wissigenbodenstrasse 2.1',
    exclude: [{ x: -3305.4, z: 6489.9, r: 3 }, { x: -3299.9, z: 6484.1, r: 3 }],
    floor: 47.7, storey: 2.65, base: 46.65, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 50.35, colour: C.barn },
    winUpTo: 50.35,
    parts: [
      { ring: [[-3303.76, 6497.57], [-3298.42, 6486.42], [-3307.04, 6482.3], [-3312.44, 6493.59]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3308.65, 60.38, 6496.43, -3308.22, 60.38, 6495.53, -3313.78, 58.28, 6494.08],
        [-3313.78, 58.28, 6494.08, -3308.22, 60.38, 6495.53, -3307.51, 58.28, 6480.97],
        [-3308.22, 60.38, 6495.53, -3302.85, 60.39, 6484.3, -3307.51, 58.28, 6480.97],
        [-3307.51, 58.28, 6480.97, -3302.85, 60.39, 6484.3, -3302.42, 60.39, 6483.4],
        [-3302.42, 60.39, 6483.4, -3302.85, 60.39, 6484.3, -3297.09, 58.28, 6485.95],
        [-3297.09, 58.28, 6485.95, -3302.85, 60.39, 6484.3, -3303.28, 58.28, 6498.89],
        [-3302.85, 60.39, 6484.3, -3308.22, 60.38, 6495.53, -3303.28, 58.28, 6498.89],
        [-3308.22, 60.38, 6495.53, -3308.65, 60.38, 6496.43, -3303.28, 58.28, 6498.89]
      ]
    }],
    outline: [[-3303.76, 6497.57], [-3298.42, 6486.42], [-3307.04, 6482.3], [-3312.44, 6493.59]],
    doors: [
      { on: [[-3307.04, 6482.3], [-3312.44, 6493.59]], s: 6.26, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A small barn of 1900 at Spinerstrasse 2.3 under a saddle roof (ridge 26.5; batch 1 of 11/1727/956, 35 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot are guessed after the farms, barns and chalets of the hamlet of Spina along the Spinerstrasse (about 1570–1630
    // m).
    id: 'w331003023', name: 'the barn at Spinerstrasse 2.3',
    exclude: [{ x: -3301.8, z: 5855.6, r: 3 }],
    floor: 16.98, storey: 2.66, base: 15.93, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 19.64, colour: C.barn },
    winUpTo: 19.64,
    parts: [
      { ring: [[-3298.45, 5853.17], [-3304.18, 5852.17], [-3305.2, 5858.08], [-3299.47, 5859.07]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3306.36, 24.94, 5858.89, -3304.69, 26.49, 5855.15, -3305.68, 26.49, 5854.98],
        [-3305.68, 26.49, 5854.98, -3304.69, 26.49, 5855.15, -3304.99, 24.94, 5851.02],
        [-3304.99, 24.94, 5851.02, -3304.69, 26.49, 5855.15, -3297.29, 24.94, 5852.35],
        [-3304.69, 26.49, 5855.15, -3298.96, 26.49, 5856.15, -3297.29, 24.94, 5852.35],
        [-3297.29, 24.94, 5852.35, -3298.96, 26.49, 5856.15, -3297.98, 26.49, 5856.32],
        [-3297.98, 26.49, 5856.32, -3298.96, 26.49, 5856.15, -3298.66, 24.94, 5860.23],
        [-3298.96, 26.49, 5856.15, -3304.69, 26.49, 5855.15, -3298.66, 24.94, 5860.23],
        [-3304.69, 26.49, 5855.15, -3306.36, 24.94, 5858.89, -3298.66, 24.94, 5860.23]
      ]
    }],
    outline: [[-3298.45, 5853.17], [-3304.18, 5852.17], [-3305.2, 5858.08], [-3299.47, 5859.07]],
    doors: [
      { on: [[-3305.2, 5858.08], [-3299.47, 5859.07]], s: 2.91, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A farmhouse at Wissigenbodenstrasse 2 (two storeys) under a saddle roof (ridge 57.4; batch 6 of 11/1727/950, 177 m²)
    // and its porch on the north (batch 4 of 11/1727/950, 21 m²). No photograph shows it (Mapillary has no views here; no
    // web search for an unnamed building): a Walser house is guessed after the farms of the Wissigenbodenstrasse above
    // Glaris (about 1600–1640 m): a whitewashed ground floor under dark logs, brown shutters, a carved balcony.
    id: 'w123368205', name: 'the farmhouse at Wissigenbodenstrasse 2',
    exclude: [{ x: -3302, z: 6456.2, r: 3 }, { x: -3303.1, z: 6449, r: 3 }],
    floor: 45.61, storey: 2.83, base: 44.56, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 51.27, colour: C.logs },
    parts: [
      { ring: [[-3291.65, 6454.2], [-3294.55, 6463.2], [-3311.93, 6458.13], [-3309.15, 6448.6]], roof: 0 },
      { ring: [[-3306.08, 6449.82], [-3304.89, 6445.8], [-3299.91, 6447.41], [-3301.16, 6451.16]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3309.9, 54.22, 6447.88, -3311.45, 57.42, 6453.49, -3310.65, 57.42, 6453.74],
        [-3305.88, 54.22, 6449.12, -3309.9, 54.22, 6447.88, -3306.02, 54.49, 6449.6],
        [-3306.02, 54.49, 6449.6, -3309.9, 54.22, 6447.88, -3306.08, 54.61, 6449.82],
        [-3304.51, 55.99, 6452.9, -3293.23, 57.42, 6459.11, -3301.34, 54.52, 6451.1],
        [-3301.34, 54.52, 6451.1, -3293.23, 57.42, 6459.11, -3301.09, 54.41, 6450.96],
        [-3291.22, 54.67, 6454.5, -3290.98, 54.22, 6453.71, -3291.6, 54.43, 6453.92],
        [-3291.6, 54.43, 6453.92, -3290.98, 54.22, 6453.71, -3291.81, 54.43, 6453.86],
        [-3290.98, 54.22, 6453.71, -3300.98, 54.22, 6450.63, -3291.81, 54.43, 6453.86],
        [-3300.98, 54.22, 6450.63, -3301.09, 54.41, 6450.96, -3291.81, 54.43, 6453.86],
        [-3301.09, 54.41, 6450.96, -3293.23, 57.42, 6459.11, -3291.81, 54.43, 6453.86],
        [-3291.81, 54.43, 6453.86, -3293.23, 57.42, 6459.11, -3291.28, 54.77, 6454.67],
        [-3291.28, 54.77, 6454.67, -3293.23, 57.42, 6459.11, -3292.7, 57.42, 6459.27],
        [-3292.7, 57.42, 6459.27, -3293.23, 57.42, 6459.11, -3294.13, 54.77, 6463.91],
        [-3294.13, 54.77, 6463.91, -3293.23, 57.42, 6459.11, -3294.89, 54.48, 6464.23],
        [-3294.18, 54.67, 6464.09, -3294.68, 54.48, 6464.3, -3294.36, 54.32, 6464.68],
        [-3294.68, 54.48, 6464.3, -3294.89, 54.48, 6464.23, -3294.36, 54.32, 6464.68],
        [-3294.36, 54.32, 6464.68, -3294.89, 54.48, 6464.23, -3313.06, 54.11, 6459.33],
        [-3311.45, 57.42, 6453.49, -3313.06, 54.11, 6459.33, -3310.65, 57.42, 6453.74],
        [-3310.65, 57.42, 6453.74, -3313.06, 54.11, 6459.33, -3310.64, 57.42, 6453.74],
        [-3313.06, 54.11, 6459.33, -3294.89, 54.48, 6464.23, -3310.64, 57.42, 6453.74],
        [-3294.89, 54.48, 6464.23, -3293.23, 57.42, 6459.11, -3310.64, 57.42, 6453.74],
        [-3293.23, 57.42, 6459.11, -3304.51, 55.99, 6452.9, -3310.64, 57.42, 6453.74],
        [-3304.51, 55.99, 6452.9, -3306.08, 54.61, 6449.82, -3310.64, 57.42, 6453.74],
        [-3306.08, 54.61, 6449.82, -3309.9, 54.22, 6447.88, -3310.64, 57.42, 6453.74],
        [-3309.9, 54.22, 6447.88, -3310.65, 57.42, 6453.74, -3310.64, 57.42, 6453.74]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3300.84, 54.53, 6451.26, -3299.55, 54.53, 6447.07, -3301.16, 54.73, 6451.16],
        [-3301.16, 54.73, 6451.16, -3299.55, 54.53, 6447.07, -3301.34, 54.84, 6451.1],
        [-3299.55, 54.53, 6447.07, -3302.55, 56.3, 6446.55, -3301.34, 54.84, 6451.1],
        [-3301.34, 54.84, 6451.1, -3302.55, 56.3, 6446.55, -3304.51, 56.3, 6452.9],
        [-3304.51, 56.3, 6452.9, -3302.55, 56.3, 6446.55, -3306.08, 54.93, 6449.82],
        [-3306.08, 54.93, 6449.82, -3302.55, 56.3, 6446.55, -3306.23, 54.81, 6449.53],
        [-3306.69, 54.53, 6449.39, -3306.23, 54.81, 6449.53, -3305.42, 54.53, 6445.26],
        [-3306.23, 54.81, 6449.53, -3302.55, 56.3, 6446.55, -3305.42, 54.53, 6445.26],
        [-3305.42, 54.53, 6445.26, -3302.55, 56.3, 6446.55, -3302.44, 56.3, 6446.18],
        [-3302.55, 56.3, 6446.55, -3299.55, 54.53, 6447.07, -3302.44, 56.3, 6446.18]
      ]
    }],
    outline: [[-3309.15, 6448.6], [-3311.93, 6458.13], [-3294.55, 6463.2], [-3291.65, 6454.2], [-3301.16, 6451.16], [-3299.91, 6447.41], [-3304.89, 6445.8], [-3306.02, 6449.6]],
    balconies: [
      { on: [[-3309.15, 6448.6], [-3311.93, 6458.13]], s0: 0.5, s1: 9.25, floors: [48.44, 51.27], depth: 1.1, rail: 'carved' },
      { on: [[-3309.15, 6448.6], [-3311.93, 6458.13]], s0: 4, s1: 6.75, floors: [54.1], depth: 1.1, rail: 'carved' },
      { on: [[-3291.65, 6454.2], [-3309.15, 6448.6]], s0: 15.25, s1: 17.75, floors: [48.44], depth: 1.1, rail: 'carved' },
      { on: [[-3291.65, 6454.2], [-3309.15, 6448.6]], s0: 0.5, s1: 9.75, floors: [51.27], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3301.16, 6451.16], [-3299.91, 6447.41]], s: 1.98, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3305.15, 6456.37, 58.32]]
  },
  {
    // The farmhouse of 1834 at Spinerstrasse 6 (two storeys) under a saddle roof over a notched plan (ridge 27.1; batch 1
    // of 11/1727/955, 132 m², which holds the porch OpenStreetMap draws apart as w1531319154). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): a Walser house is guessed after the farms,
    // barns and chalets of the hamlet of Spina along the Spinerstrasse (about 1570–1630 m): a whitewashed ground floor
    // under dark logs, green shutters, a carved balcony to the valley.
    id: 'w331003018', name: 'the farmhouse at Spinerstrasse 6',
    exclude: [{ x: -3294.3, z: 5957.6, r: 3 }],
    floor: 15.42, storey: 2.8, base: 14.37, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1531319154'],
    timber: { from: 21.02, colour: C.logs },
    parts: [
      { ring: [[-3288.07, 5962.74], [-3286.66, 5953.88], [-3300.55, 5951.67], [-3301.96, 5960.53], [-3296.56, 5961.39], [-3296.88, 5963.43], [-3294.1, 5963.87], [-3293.78, 5961.83]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3302.27, 27.1, 5956.11, -3301.28, 27.1, 5956.27, -3301.38, 24.56, 5950.52],
        [-3301.38, 24.56, 5950.52, -3301.28, 27.1, 5956.27, -3285.52, 24.56, 5953.05],
        [-3301.28, 27.1, 5956.27, -3287.39, 27.1, 5958.48, -3285.52, 24.56, 5953.05],
        [-3285.52, 24.56, 5953.05, -3287.39, 27.1, 5958.48, -3286.41, 27.1, 5958.63],
        [-3286.41, 27.1, 5958.63, -3287.39, 27.1, 5958.48, -3287.24, 24.67, 5963.88],
        [-3287.24, 24.67, 5963.88, -3287.39, 27.1, 5958.48, -3292.95, 24.67, 5962.97],
        [-3287.39, 27.1, 5958.48, -3301.28, 27.1, 5956.27, -3292.95, 24.67, 5962.97],
        [-3293.27, 23.72, 5965.02, -3292.95, 24.67, 5962.97, -3298.03, 23.72, 5964.26],
        [-3298.03, 23.72, 5964.26, -3292.95, 24.67, 5962.97, -3297.7, 24.67, 5962.22],
        [-3292.95, 24.67, 5962.97, -3301.28, 27.1, 5956.27, -3297.7, 24.67, 5962.22],
        [-3297.7, 24.67, 5962.22, -3301.28, 27.1, 5956.27, -3303.1, 24.67, 5961.36],
        [-3301.28, 27.1, 5956.27, -3302.27, 27.1, 5956.11, -3303.1, 24.67, 5961.36]
      ]
    }],
    outline: [[-3288.07, 5962.74], [-3286.66, 5953.88], [-3300.55, 5951.67], [-3301.96, 5960.53], [-3296.56, 5961.39], [-3296.88, 5963.43], [-3294.1, 5963.87], [-3293.78, 5961.83]],
    balconies: [
      { on: [[-3300.55, 5951.67], [-3301.96, 5960.53]], s0: 0.5, s1: 8.25, floors: [18.22, 21.02], depth: 1.1, rail: 'carved' },
      { on: [[-3300.55, 5951.67], [-3301.96, 5960.53]], s0: 3, s1: 6.25, floors: [23.82], depth: 1.1, rail: 'carved' },
      { on: [[-3301.96, 5960.53], [-3296.56, 5961.39]], s0: 0.5, s1: 4.75, floors: [18.22, 21.02], depth: 1.1, rail: 'carved' },
      { on: [[-3293.78, 5961.83], [-3288.07, 5962.74]], s0: 0.5, s1: 5.25, floors: [21.02], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3288.07, 5962.74], [-3286.66, 5953.88]], s: 4.49, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3296.86, 5957.88, 28]]
  },
  {
    // The second house Uf Nadisch, at Spinerstrasse 2 (of 1962, two storeys) under a saddle roof (ridge 29.0; batch 1 of
    // 11/1728/955, 84 m²). No photograph shows it for sure (Mapillary has no views here; the web search for its name found
    // other houses): off-white render under a top storey of larch boards, brown shutters and timber balconies are guessed
    // after the farms, barns and chalets of the hamlet of Spina along the Spinerstrasse (about 1570–1630 m).
    id: 'w331003022', name: 'the house Uf Nadisch at Spinerstrasse 2',
    exclude: [{ x: -3290.3, z: 5868.5, r: 3 }],
    floor: 17.86, storey: 2.95, base: 16.81, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 23.76, colour: C.larch },
    parts: [
      { ring: [[-3291.81, 5874.87], [-3284.04, 5870.05], [-3288.9, 5862.22], [-3296.67, 5867.04]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3288.58, 26.76, 5860.84, -3286.52, 28.98, 5866.06, -3285.67, 28.98, 5865.53],
        [-3285.67, 28.98, 5865.53, -3286.52, 28.98, 5866.06, -3282.66, 26.65, 5870.38],
        [-3286.52, 28.98, 5866.06, -3294.29, 28.98, 5870.88, -3282.66, 26.65, 5870.38],
        [-3282.66, 26.65, 5870.38, -3294.29, 28.98, 5870.88, -3292.13, 26.65, 5876.25],
        [-3292.13, 26.65, 5876.25, -3294.29, 28.98, 5870.88, -3295.14, 28.98, 5871.4],
        [-3295.14, 28.98, 5871.4, -3294.29, 28.98, 5870.88, -3298.05, 26.76, 5866.72],
        [-3294.29, 28.98, 5870.88, -3286.52, 28.98, 5866.06, -3298.05, 26.76, 5866.72],
        [-3286.52, 28.98, 5866.06, -3288.58, 26.76, 5860.84, -3298.05, 26.76, 5866.72]
      ]
    }],
    outline: [[-3291.81, 5874.87], [-3284.04, 5870.05], [-3288.9, 5862.22], [-3296.67, 5867.04]],
    balconies: [
      { on: [[-3296.67, 5867.04], [-3291.81, 5874.87]], s0: 0.5, s1: 8.5, floors: [20.81, 23.76], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3288.9, 5862.22], [-3296.67, 5867.04]], s: 4.57, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3289.46, 5866.82, 29.88]]
  },
  {
    // A barn without an address in the register north of the Tomischhus under a saddle roof (ridge 22.2; batch 0 of
    // 11/1728/957, 77 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // dark boards over a rubble foot are guessed after the farms, barns and chalets of the hamlet of Spina along the
    // Spinerstrasse (about 1570–1630 m).
    id: 'w1531319155', name: 'the barn by the Tomischhus',
    exclude: [{ x: -3286.6, z: 5759.3, r: 3 }],
    floor: 12.35, storey: 2.8, base: 11.3, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 15.15, colour: C.barn },
    winUpTo: 15.15,
    parts: [
      { ring: [[-3291.56, 5764.04], [-3288.5, 5753.46], [-3281.8, 5755.4], [-3284.85, 5765.92]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3284.88, 22.21, 5753.73, -3285.08, 22.21, 5754.45, -3280.87, 20.88, 5754.89],
        [-3284.13, 20.88, 5766.12, -3280.87, 20.88, 5754.89, -3284.85, 21.12, 5765.92],
        [-3288.1, 22.2, 5764.98, -3284.85, 21.12, 5765.92, -3287.69, 22.2, 5763.57],
        [-3284.85, 21.12, 5765.92, -3280.87, 20.88, 5754.89, -3287.69, 22.2, 5763.57],
        [-3280.87, 20.88, 5754.89, -3285.08, 22.21, 5754.45, -3287.69, 22.2, 5763.57],
        [-3287.69, 22.2, 5763.57, -3285.08, 22.21, 5754.45, -3287.72, 22.21, 5763.56],
        [-3287.72, 22.21, 5763.56, -3285.08, 22.21, 5754.45, -3290.58, 21.29, 5762.74],
        [-3291, 21.29, 5764.2, -3290.58, 21.29, 5762.74, -3291.56, 21.11, 5764.04],
        [-3291.56, 21.11, 5764.04, -3290.58, 21.29, 5762.74, -3292.28, 20.88, 5763.83],
        [-3292.28, 20.88, 5763.83, -3290.58, 21.29, 5762.74, -3289.01, 20.88, 5752.53],
        [-3290.58, 21.29, 5762.74, -3285.08, 22.21, 5754.45, -3289.01, 20.88, 5752.53],
        [-3285.08, 22.21, 5754.45, -3284.88, 22.21, 5753.73, -3289.01, 20.88, 5752.53]
      ]
    }],
    outline: [[-3291.56, 5764.04], [-3288.5, 5753.46], [-3281.8, 5755.4], [-3284.85, 5765.92]],
    doors: [
      { on: [[-3288.5, 5753.46], [-3291.56, 5764.04]], s: 5.51, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A garage of 1970 at Spinerstrasse 2.2 under a saddle roof (ridge 27.3; batch 7 of 11/1728/956, 37 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): white render, a grey door and a gable
    // of larch boards are guessed.
    id: 'w331003024', name: 'the garage at Spinerstrasse 2.2',
    exclude: [{ x: -3287.8, z: 5843.5, r: 3 }],
    floor: 17.79, storey: 2.65, base: 16.74, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    timber: { from: 26.05, colour: C.larch },
    winUpTo: 20.44,
    parts: [
      { ring: [[-3288.86, 5839.39], [-3291.95, 5844.85], [-3286.8, 5847.76], [-3283.71, 5842.29]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3293.31, 25.72, 5845.23, -3290.39, 27.34, 5842.09, -3291.26, 27.34, 5841.6],
        [-3291.26, 27.34, 5841.6, -3290.39, 27.34, 5842.09, -3289.24, 25.72, 5838.02],
        [-3289.24, 25.72, 5838.02, -3290.39, 27.34, 5842.09, -3282.35, 25.72, 5841.91],
        [-3290.39, 27.34, 5842.09, -3285.23, 27.34, 5844.99, -3282.35, 25.72, 5841.91],
        [-3282.35, 25.72, 5841.91, -3285.23, 27.34, 5844.99, -3284.36, 27.34, 5845.48],
        [-3284.36, 27.34, 5845.48, -3285.23, 27.34, 5844.99, -3286.42, 25.72, 5849.12],
        [-3285.23, 27.34, 5844.99, -3290.39, 27.34, 5842.09, -3286.42, 25.72, 5849.12],
        [-3290.39, 27.34, 5842.09, -3293.31, 25.72, 5845.23, -3286.42, 25.72, 5849.12]
      ]
    }],
    outline: [[-3288.86, 5839.39], [-3291.95, 5844.85], [-3286.8, 5847.76], [-3283.71, 5842.29]],
    doors: [
      { on: [[-3286.8, 5847.76], [-3283.71, 5842.29]], s: 3.14, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // The Tomischhus at Spinerstrasse 1 (three storeys) under a saddle roof over a notched plan (ridge 25.3; batch 8 of
    // 11/1728/956, 104 m²) and the higher lean-to on its east (to 27.7; batch 9 of 11/1728/956, 21 m²). No photograph
    // shows it for sure (Mapillary has no views here; the web search for its name found other houses): an old Walser house
    // is guessed after the farms, barns and chalets of the hamlet of Spina along the Spinerstrasse (about 1570–1630 m): a
    // whitewashed ground floor under dark logs, green shutters, a carved balcony to the valley.
    id: 'w331003035', name: 'the Tomischhus (Spinerstrasse 1)',
    exclude: [{ x: -3280.6, z: 5771.4, r: 3 }, { x: -3287.9, z: 5769.1, r: 3 }],
    floor: 12.7, storey: 2.65, base: 11.65, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 20.65, colour: C.logs },
    parts: [
      { ring: [[-3278.19, 5768.78], [-3279.99, 5774.98], [-3283.06, 5774.09], [-3281.26, 5767.89]], roof: 0 },
      { ring: [[-3292.64, 5763.73], [-3294.83, 5771.29], [-3288.08, 5773.25], [-3288.53, 5774.81], [-3285.84, 5775.59], [-3285.34, 5773.86], [-3283.17, 5774.48], [-3281.01, 5767.03], [-3288.1, 5764.97], [-3287.69, 5763.57], [-3290.57, 5762.74], [-3291, 5764.2]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3279.99, 27.39, 5774.98, -3278.19, 27.39, 5768.78, -3283.06, 27.69, 5774.09],
        [-3283.06, 27.69, 5774.09, -3278.19, 27.39, 5768.78, -3281.26, 27.69, 5767.89]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3280.08, 23.68, 5766.51, -3282.1, 25.27, 5770.78, -3281.38, 25.27, 5770.99],
        [-3281.38, 25.27, 5770.99, -3282.1, 25.27, 5770.78, -3282.66, 23.76, 5775.41],
        [-3282.66, 23.76, 5775.41, -3282.1, 25.27, 5770.78, -3284.82, 23.76, 5774.79],
        [-3289.46, 23.17, 5775.32, -3285.33, 23.17, 5776.52, -3289.01, 23.7, 5773.76],
        [-3285.33, 23.17, 5776.52, -3284.82, 23.76, 5774.79, -3289.01, 23.7, 5773.76],
        [-3284.82, 23.76, 5774.79, -3282.1, 25.27, 5770.78, -3289.01, 23.7, 5773.76],
        [-3282.1, 25.27, 5770.78, -3293.71, 25.27, 5767.42, -3289.01, 23.7, 5773.76],
        [-3289.01, 23.7, 5773.76, -3293.71, 25.27, 5767.42, -3295.76, 23.7, 5771.81],
        [-3295.76, 23.7, 5771.81, -3293.71, 25.27, 5767.42, -3294.43, 25.27, 5767.21],
        [-3294.43, 25.27, 5767.21, -3293.71, 25.27, 5767.42, -3293.15, 23.7, 5762.8],
        [-3293.15, 23.7, 5762.8, -3293.71, 25.27, 5767.42, -3291.51, 23.7, 5763.28],
        [-3286.76, 23.17, 5763.06, -3291.08, 23.17, 5761.81, -3287.17, 23.68, 5764.46],
        [-3291.08, 23.17, 5761.81, -3291.51, 23.7, 5763.28, -3287.17, 23.68, 5764.46],
        [-3291.51, 23.7, 5763.28, -3293.71, 25.27, 5767.42, -3287.17, 23.68, 5764.46],
        [-3293.71, 25.27, 5767.42, -3282.1, 25.27, 5770.78, -3287.17, 23.68, 5764.46],
        [-3282.1, 25.27, 5770.78, -3280.08, 23.68, 5766.51, -3287.17, 23.68, 5764.46]
      ]
    }],
    outline: [[-3292.64, 5763.73], [-3294.83, 5771.29], [-3288.08, 5773.25], [-3288.53, 5774.81], [-3285.84, 5775.59], [-3285.34, 5773.86], [-3283.17, 5774.48], [-3283.06, 5774.09], [-3279.99, 5774.98], [-3278.19, 5768.78], [-3281.26, 5767.89], [-3281.01, 5767.03], [-3288.1, 5764.97], [-3287.69, 5763.57], [-3290.57, 5762.74], [-3291, 5764.2]],
    balconies: [
      { on: [[-3292.64, 5763.73], [-3294.83, 5771.29]], s0: 0.5, s1: 7.25, floors: [15.35, 18, 20.65], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3292.64, 5763.73], [-3294.83, 5771.29]], s: 3.94, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3285.7, 5768.8, 26.17]]
  },
  {
    // A farmhouse at Spinerstrasse 10 (two storeys) under a saddle roof (ridge 47.0; batch 9 of 11/1728/952, 139 m²), its
    // lower annexes on the north (batch 2 of 11/1728/952, 58 m²) and the east (batch 3 of 11/1728/952, 20 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): a Walser house is guessed
    // after the farms and barns of the Bordstrasse on the slope east of Glaris (about 1570–1600 m): a whitewashed ground
    // floor under dark logs, brown shutters, a carved balcony; the annexes of dark boards.
    id: 'w331003007', name: 'the farmhouse at Spinerstrasse 10',
    exclude: [{ x: -3275.3, z: 6217.6, r: 3 }, { x: -3266.2, z: 6221.3, r: 3 }, { x: -3275.1, z: 6209.2, r: 3 }],
    floor: 33.92, storey: 2.7, base: 32.87, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 42.02, colour: C.logs },
    parts: [
      { ring: [[-3274.13, 6213.48], [-3266.6, 6216.02], [-3269.47, 6224.52], [-3284, 6219.63], [-3281.03, 6210.82]], roof: 0 },
      { ring: [[-3267.33, 6218.18], [-3263.7, 6219.4], [-3265.38, 6224.4], [-3269.02, 6223.17]], roof: 1, colour: C.barn, timber: 'all' },
      { ring: [[-3272.97, 6213.87], [-3270.45, 6206.39], [-3277.59, 6203.98], [-3280.01, 6211.16]], roof: 2, colour: C.barn, timber: 'all' }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3279.27, 45.09, 6211.41, -3282.54, 47, 6215.3, -3277.48, 46.21, 6214.93],
        [-3282.54, 47, 6215.3, -3268.01, 47, 6220.19, -3277.48, 46.21, 6214.93],
        [-3277.48, 46.21, 6214.93, -3268.01, 47, 6220.19, -3274.13, 45.22, 6213.48],
        [-3274.13, 45.22, 6213.48, -3268.01, 47, 6220.19, -3272.76, 44.81, 6212.89],
        [-3272.76, 44.81, 6212.89, -3268.01, 47, 6220.19, -3265.34, 44.81, 6215.39],
        [-3265.34, 44.81, 6215.39, -3268.01, 47, 6220.19, -3267.06, 47, 6220.51],
        [-3267.06, 47, 6220.51, -3268.01, 47, 6220.19, -3268.84, 44.9, 6225.79],
        [-3268.01, 47, 6220.19, -3282.54, 47, 6215.3, -3268.84, 44.9, 6225.79],
        [-3268.84, 44.9, 6225.79, -3282.54, 47, 6215.3, -3285.27, 44.9, 6220.26],
        [-3285.27, 44.9, 6220.26, -3282.54, 47, 6215.3, -3283.49, 47, 6214.98],
        [-3282.54, 47, 6215.3, -3279.27, 45.09, 6211.41, -3283.49, 47, 6214.98],
        [-3283.49, 47, 6214.98, -3279.27, 45.09, 6211.41, -3281.66, 44.68, 6209.55],
        [-3279.27, 45.09, 6211.41, -3279.76, 44.78, 6210.45, -3281.66, 44.68, 6209.55],
        [-3279.76, 44.78, 6210.45, -3279.72, 44.72, 6210.3, -3281.66, 44.68, 6209.55],
        [-3281.66, 44.68, 6209.55, -3279.72, 44.72, 6210.3, -3279.69, 44.68, 6210.21]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3269.02, 48.03, 6223.18, -3264.38, 49.36, 6221.42, -3268.01, 49.36, 6220.19],
        [-3268.01, 49.36, 6220.19, -3264.38, 49.36, 6221.42, -3267.33, 48.27, 6218.17],
        [-3267.25, 48.15, 6217.94, -3267.33, 48.27, 6218.17, -3263.38, 48.15, 6219.24],
        [-3267.33, 48.27, 6218.17, -3264.38, 49.36, 6221.42, -3263.38, 48.15, 6219.24],
        [-3263.38, 48.15, 6219.24, -3264.38, 49.36, 6221.42, -3264.14, 49.36, 6221.5],
        [-3264.14, 49.36, 6221.5, -3264.38, 49.36, 6221.42, -3265.23, 47.93, 6224.71],
        [-3264.38, 49.36, 6221.42, -3269.02, 48.03, 6223.18, -3265.23, 47.93, 6224.71],
        [-3269.02, 48.03, 6223.18, -3269.1, 47.93, 6223.41, -3265.23, 47.93, 6224.71]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3277.74, 43.97, 6203.67, -3274.18, 45.49, 6205.13, -3274.1, 45.49, 6204.9],
        [-3274.1, 45.49, 6204.9, -3274.18, 45.49, 6205.13, -3270.13, 43.97, 6206.23],
        [-3272.74, 43.97, 6213.95, -3270.13, 43.97, 6206.23, -3272.97, 44.06, 6213.87],
        [-3272.97, 44.06, 6213.87, -3270.13, 43.97, 6206.23, -3274.13, 44.5, 6213.48],
        [-3270.13, 43.97, 6206.23, -3274.18, 45.49, 6205.13, -3274.13, 44.5, 6213.48],
        [-3274.13, 44.5, 6213.48, -3274.18, 45.49, 6205.13, -3277.48, 45.49, 6214.93],
        [-3277.48, 45.49, 6214.93, -3274.18, 45.49, 6205.13, -3279.27, 44.37, 6211.41],
        [-3274.18, 45.49, 6205.13, -3277.74, 43.97, 6203.67, -3279.27, 44.37, 6211.41],
        [-3279.27, 44.37, 6211.41, -3277.74, 43.97, 6203.67, -3280.01, 44.06, 6211.16],
        [-3280.01, 44.06, 6211.16, -3277.74, 43.97, 6203.67, -3280.24, 43.97, 6211.08]
      ]
    }],
    outline: [[-3272.97, 6213.87], [-3270.45, 6206.39], [-3277.59, 6203.98], [-3280.01, 6211.16]],
    more: [{ id: 'w331003007', ring: [[-3281.03, 6210.82], [-3284, 6219.63], [-3269.47, 6224.52], [-3269.01, 6223.17], [-3265.38, 6224.4], [-3263.7, 6219.4], [-3267.33, 6218.18], [-3266.6, 6216.02], [-3274.13, 6213.48]] }],
    balconies: [
      { on: [[-3281.03, 6210.82], [-3284, 6219.63]], s0: 0.5, s1: 7, floors: [36.62], depth: 1.1, rail: 'carved' },
      { on: [[-3281.03, 6210.82], [-3284, 6219.63]], s0: 0.5, s1: 8.75, floors: [39.32, 42.02], depth: 1.1, rail: 'carved' },
      { on: [[-3266.6, 6216.02], [-3274.13, 6213.48]], s0: 0.5, s1: 6.5, floors: [39.32, 42.02], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3284, 6219.63], [-3269.47, 6224.52]], s: 7.67, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3272.52, 6217.72, 47.9]]
  },
  {
    // Chalet Guarda at Spinerstrasse 3 (two storeys) under a saddle roof over a notched plan (ridge 31.4; batch 5 of
    // 11/1728/956, 109 m²). No photograph shows it for sure (Mapillary has no views here; the web search for its name
    // found other houses): white render under a top storey of dark logs, brown shutters and timber balconies to the valley
    // are guessed after the farms, barns and chalets of the hamlet of Spina along the Spinerstrasse (about 1570–1630 m).
    id: 'w331003025', name: 'Chalet Guarda (Spinerstrasse 3)',
    exclude: [{ x: -3258.8, z: 5864.7, r: 3 }],
    floor: 20.84, storey: 3.3, base: 19.79, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 24.14, colour: C.logs },
    parts: [
      { ring: [[-3253.72, 5869.13], [-3254.28, 5862.41], [-3251.47, 5862.18], [-3251.7, 5859.36], [-3266.31, 5860.57], [-3266.06, 5863.54], [-3264.23, 5863.39], [-3263.68, 5869.96]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3250.66, 27.62, 5862.87, -3251.01, 27.62, 5858.55, -3253.47, 28.79, 5863.1],
        [-3251.01, 27.62, 5858.55, -3260.06, 31.38, 5859.3, -3253.47, 28.79, 5863.1],
        [-3260.06, 31.38, 5859.3, -3260, 31.38, 5860.05, -3253.47, 28.79, 5863.1],
        [-3260, 31.38, 5860.05, -3259.21, 31.38, 5869.59, -3253.47, 28.79, 5863.1],
        [-3253.47, 28.79, 5863.1, -3259.21, 31.38, 5869.59, -3252.92, 28.79, 5869.82],
        [-3252.92, 28.79, 5869.82, -3259.21, 31.38, 5869.59, -3259.14, 31.38, 5870.34],
        [-3259.14, 31.38, 5870.34, -3259.21, 31.38, 5869.59, -3264.37, 29.41, 5870.77],
        [-3264.37, 29.41, 5870.77, -3259.21, 31.38, 5869.59, -3264.91, 29.41, 5864.2],
        [-3259.21, 31.38, 5869.59, -3260, 31.38, 5860.05, -3264.91, 29.41, 5864.2],
        [-3266.75, 28.72, 5864.35, -3264.91, 29.41, 5864.2, -3267.12, 28.72, 5859.88],
        [-3264.91, 29.41, 5864.2, -3260, 31.38, 5860.05, -3267.12, 28.72, 5859.88],
        [-3260, 31.38, 5860.05, -3260.06, 31.38, 5859.3, -3267.12, 28.72, 5859.88]
      ]
    }],
    outline: [[-3253.72, 5869.13], [-3254.28, 5862.41], [-3251.47, 5862.18], [-3251.7, 5859.36], [-3266.31, 5860.57], [-3266.06, 5863.54], [-3264.23, 5863.39], [-3263.68, 5869.96]],
    balconies: [
      { on: [[-3264.23, 5863.39], [-3263.68, 5869.96]], s0: 0.5, s1: 6, floors: [24.14], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3264.23, 5863.39], [-3263.68, 5869.96]], s: 3.3, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3260.63, 5863.24, 32.28]]
  },
  {
    // A stable of 1900 at Spinerstrasse 10.1 and 10.2 under a wide saddle roof (ridge 49.8; batch 7 of 11/1728/952, 192
    // m²), its lean-to on the north (batch 5 of 11/1728/952, 10 m²) and the round silo of 3 m on its north-east (to 52.4;
    // batch 1 of 11/1728/952, which OpenStreetMap lacks). No photograph shows it (Mapillary has no views here; no web
    // search for an unnamed building): dark boards over a rubble foot, hay and stable doors and a silo of grey concrete
    // are guessed after the farms and barns of the Bordstrasse on the slope east of Glaris (about 1570–1600 m).
    id: 'w331003008', name: 'the stable at Spinerstrasse 10.1 and its silo',
    exclude: [{ x: -3254, z: 6212.7, r: 3 }, { x: -3254.7, z: 6202.6, r: 3 }, { x: -3249.5, z: 6202.6, r: 3 }],
    floor: 37.18, storey: 3.3, base: 36.13, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 40.48, colour: C.barn },
    winUpTo: 40.48,
    parts: [
      { ring: [[-3245.58, 6207.33], [-3251.43, 6222.44], [-3262.49, 6218.15], [-3256.64, 6203.04]], roof: 0 },
      { ring: [[-3256.31, 6203.17], [-3255.17, 6200.23], [-3252.27, 6201.35], [-3253.41, 6204.29]], roof: 1 },
      { ring: [[-3248.11, 6202.1], [-3248.9, 6201.31], [-3250, 6201.31], [-3250.79, 6202.1], [-3250.79, 6203.2], [-3250, 6203.99], [-3248.9, 6203.99], [-3248.11, 6203.2]], top: 52.36, closed: true, colour: C.concrete, timber: 'none' }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3251.02, 49.81, 6205.22, -3256.88, 49.81, 6220.33, -3244.93, 47.49, 6207.04],
        [-3244.93, 47.49, 6207.04, -3256.88, 49.81, 6220.33, -3251.15, 47.49, 6223.08],
        [-3251.15, 47.49, 6223.08, -3256.88, 49.81, 6220.33, -3257.06, 49.81, 6220.8],
        [-3257.06, 49.81, 6220.8, -3256.88, 49.81, 6220.33, -3263.14, 47.38, 6218.44],
        [-3263.14, 47.38, 6218.44, -3256.88, 49.81, 6220.33, -3256.92, 47.38, 6202.4],
        [-3256.88, 49.81, 6220.33, -3251.02, 49.81, 6205.22, -3256.92, 47.38, 6202.4],
        [-3256.92, 47.38, 6202.4, -3251.02, 49.81, 6205.22, -3250.84, 49.81, 6204.75],
        [-3251.02, 49.81, 6205.22, -3244.93, 47.49, 6207.04, -3250.84, 49.81, 6204.75]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3252.94, 44.63, 6204.47, -3251.62, 43.76, 6201.07, -3253.41, 44.63, 6204.29],
        [-3251.62, 43.76, 6201.07, -3255.46, 43.76, 6199.58, -3253.41, 44.63, 6204.29],
        [-3253.41, 44.63, 6204.29, -3255.46, 43.76, 6199.58, -3256.31, 44.63, 6203.17],
        [-3256.31, 44.63, 6203.17, -3255.46, 43.76, 6199.58, -3256.64, 44.63, 6203.04],
        [-3257.69, 45.31, 6205.75, -3256.64, 44.63, 6203.04, -3257.83, 45.31, 6205.7],
        [-3256.64, 44.63, 6203.04, -3255.46, 43.76, 6199.58, -3257.83, 45.31, 6205.7]
      ]
    }],
    outline: [[-3256.64, 6203.04], [-3262.49, 6218.15], [-3251.43, 6222.44], [-3245.58, 6207.33], [-3253.41, 6204.29], [-3252.27, 6201.35], [-3255.17, 6200.23], [-3256.31, 6203.17]],
    more: [{ id: 'w331003008', ring: [[-3248.11, 6202.1], [-3248.9, 6201.31], [-3250, 6201.31], [-3250.79, 6202.1], [-3250.79, 6203.2], [-3250, 6203.99], [-3248.9, 6203.99], [-3248.11, 6203.2]] }],
    doors: [
      { on: [[-3251.43, 6222.44], [-3245.58, 6207.33]], s: 8.1, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3256.64, 6203.04], [-3262.49, 6218.15]], s: 8.1, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A small barn of 1900 at Spinerstrasse 5.2 under a saddle roof (ridge 35.2; batch 12 of 11/1728/954, 35 m², which
    // holds the lean-to OpenStreetMap draws apart as w1531319153). No photograph shows it (Mapillary has no views here; no
    // web search for an unnamed building): dark boards over a rubble foot are guessed after the farms, barns and chalets
    // of the hamlet of Spina along the Spinerstrasse (about 1570–1630 m).
    id: 'w331003017', name: 'the barn at Spinerstrasse 5.2',
    exclude: [{ x: -3252.9, z: 5977, r: 3 }],
    floor: 26.08, storey: 3.3, base: 25.03, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w1531319153'],
    timber: { from: 29.38, colour: C.barn },
    winUpTo: 29.38,
    parts: [
      { ring: [[-3251.33, 5974.38], [-3256.29, 5974.06], [-3256.66, 5979.68], [-3251.7, 5980], [-3251.61, 5978.56], [-3249.43, 5978.71], [-3249.23, 5975.72], [-3251.41, 5975.58]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3250.41, 34.05, 5975.64, -3254.11, 35.23, 5974.2, -3250.61, 34.05, 5978.63],
        [-3250.61, 34.05, 5978.63, -3254.11, 35.23, 5974.2, -3254.48, 35.23, 5979.82],
        [-3254.48, 35.23, 5979.82, -3254.11, 35.23, 5974.2, -3257.22, 34.05, 5972.99],
        [-3257.22, 34.05, 5972.99, -3254.11, 35.23, 5974.2, -3254.04, 35.23, 5973.2],
        [-3254.04, 35.23, 5973.2, -3254.11, 35.23, 5974.2, -3250.27, 34.05, 5973.45],
        [-3250.27, 34.05, 5973.45, -3254.11, 35.23, 5974.2, -3250.35, 34.05, 5974.64],
        [-3254.11, 35.23, 5974.2, -3250.41, 34.05, 5975.64, -3250.35, 34.05, 5974.64],
        [-3250.35, 34.05, 5974.64, -3250.41, 34.05, 5975.64, -3248.17, 32.8, 5974.79],
        [-3250.41, 34.05, 5975.64, -3250.61, 34.05, 5978.63, -3248.17, 32.8, 5974.79],
        [-3248.17, 32.8, 5974.79, -3250.61, 34.05, 5978.63, -3248.5, 32.8, 5979.77],
        [-3248.5, 32.8, 5979.77, -3250.61, 34.05, 5978.63, -3250.68, 34.05, 5979.63],
        [-3250.61, 34.05, 5978.63, -3254.48, 35.23, 5979.82, -3250.68, 34.05, 5979.63],
        [-3250.68, 34.05, 5979.63, -3254.48, 35.23, 5979.82, -3250.77, 34.05, 5981.06],
        [-3250.77, 34.05, 5981.06, -3254.48, 35.23, 5979.82, -3254.54, 35.23, 5980.82],
        [-3254.54, 35.23, 5980.82, -3254.48, 35.23, 5979.82, -3257.72, 34.05, 5980.61],
        [-3254.48, 35.23, 5979.82, -3257.22, 34.05, 5972.99, -3257.72, 34.05, 5980.61]
      ]
    }],
    outline: [[-3251.33, 5974.38], [-3256.29, 5974.06], [-3256.66, 5979.68], [-3251.7, 5980], [-3251.61, 5978.56], [-3249.43, 5978.71], [-3249.23, 5975.72], [-3251.41, 5975.58]],
    doors: [
      { on: [[-3256.29, 5974.06], [-3256.66, 5979.68]], s: 2.82, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house at Spinerstrasse 12 (two storeys) under a saddle roof (ridge 52.4; batch 10 of 11/1728/952, 117 m²) and its
    // wing on the east (ridge 52.7; batch 8 of 11/1728/952, 78 m²); the low slab the survey has at its south end (batches
    // 0 and 6, 0.3 m over the ground) is taken out. No photograph shows it (Mapillary has no views here; no web search for
    // an unnamed building): cream render under a top storey of larch boards, green shutters and timber balconies to the
    // valley are guessed after the farms and barns of the Bordstrasse on the slope east of Glaris (about 1570–1600 m).
    id: 'w331003009', name: 'the house at Spinerstrasse 12',
    exclude: [{ x: -3255.5, z: 6240.2, r: 3 }, { x: -3248.3, z: 6234.3, r: 3 }, { x: -3255, z: 6246.7, r: 3 }, { x: -3254.9, z: 6247.7, r: 3 }],
    floor: 39.31, storey: 2.65, base: 38.26, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 47.26, colour: C.larch },
    parts: [
      { ring: [[-3253.61, 6234.72], [-3258.76, 6233.24], [-3261.95, 6244.33], [-3251.74, 6247.26], [-3249.16, 6238.3]], roof: 0 },
      { ring: [[-3253.59, 6234.67], [-3251.28, 6227.45], [-3243.44, 6229.96], [-3245.91, 6237.67], [-3248.71, 6236.73], [-3250.03, 6241.3]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3254.1, 51.1, 6243.58, -3257.22, 49.88, 6245.63, -3251.95, 49.88, 6247.14],
        [-3251.88, 49.98, 6246.92, -3250.09, 52.41, 6241.53, -3254.04, 51.2, 6243.35],
        [-3257.16, 49.98, 6245.4, -3256.06, 50.41, 6244.68, -3260.31, 52.41, 6238.6],
        [-3256.06, 50.41, 6244.68, -3254.04, 51.2, 6243.35, -3260.31, 52.41, 6238.6],
        [-3254.04, 51.2, 6243.35, -3250.09, 52.41, 6241.53, -3260.31, 52.41, 6238.6],
        [-3261.27, 52.41, 6238.32, -3260.31, 52.41, 6238.6, -3259.45, 49.43, 6232],
        [-3253.3, 49.43, 6233.76, -3259.45, 49.43, 6232, -3253.59, 49.86, 6234.67],
        [-3259.45, 49.43, 6232, -3260.31, 52.41, 6238.6, -3253.59, 49.86, 6234.67],
        [-3253.59, 49.86, 6234.67, -3260.31, 52.41, 6238.6, -3253.56, 49.88, 6234.73],
        [-3253.56, 49.88, 6234.73, -3260.31, 52.41, 6238.6, -3251.09, 51.48, 6239.11],
        [-3260.31, 52.41, 6238.6, -3250.09, 52.41, 6241.53, -3251.09, 51.48, 6239.11],
        [-3251.09, 51.48, 6239.11, -3250.09, 52.41, 6241.53, -3249.16, 50.89, 6238.3],
        [-3248.71, 50.15, 6236.73, -3249.16, 50.89, 6238.3, -3247.76, 50.17, 6237.05],
        [-3247.76, 50.17, 6237.05, -3249.16, 50.89, 6238.3, -3249.13, 52.41, 6241.81],
        [-3249.16, 50.89, 6238.3, -3250.09, 52.41, 6241.53, -3249.13, 52.41, 6241.81],
        [-3250.09, 52.41, 6241.53, -3251.88, 49.98, 6246.92, -3249.13, 52.41, 6241.81],
        [-3249.13, 52.41, 6241.81, -3251.88, 49.98, 6246.92, -3251.05, 49.43, 6248.5],
        [-3251.88, 49.98, 6246.92, -3251.95, 49.88, 6247.14, -3251.05, 49.43, 6248.5],
        [-3251.95, 49.88, 6247.14, -3257.22, 49.88, 6245.63, -3251.05, 49.43, 6248.5],
        [-3251.05, 49.43, 6248.5, -3257.22, 49.88, 6245.63, -3263.19, 49.43, 6245.01],
        [-3257.22, 49.88, 6245.63, -3257.16, 49.98, 6245.4, -3263.19, 49.43, 6245.01],
        [-3257.16, 49.98, 6245.4, -3260.31, 52.41, 6238.6, -3263.19, 49.43, 6245.01],
        [-3260.31, 52.41, 6238.6, -3261.27, 52.41, 6238.32, -3263.19, 49.43, 6245.01]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3247.41, 52.73, 6227.64, -3247.72, 52.73, 6228.59, -3242.18, 50.68, 6229.32],
        [-3245.27, 50.68, 6238.94, -3242.18, 50.68, 6229.32, -3248.04, 51.77, 6238.01],
        [-3242.18, 50.68, 6229.32, -3247.72, 52.73, 6228.59, -3248.04, 51.77, 6238.01],
        [-3250.3, 52.09, 6242.27, -3249.35, 51.72, 6242.57, -3250.03, 52.1, 6241.3],
        [-3249.35, 51.72, 6242.57, -3248.04, 51.77, 6238.01, -3250.03, 52.1, 6241.3],
        [-3250.03, 52.1, 6241.3, -3248.04, 51.77, 6238.01, -3249.16, 52.14, 6238.3],
        [-3248.04, 51.77, 6238.01, -3247.72, 52.73, 6228.59, -3249.16, 52.14, 6238.3],
        [-3249.16, 52.14, 6238.3, -3247.72, 52.73, 6228.59, -3251.09, 52.73, 6239.11],
        [-3251.09, 52.73, 6239.11, -3247.72, 52.73, 6228.59, -3253.56, 51.13, 6234.73],
        [-3254.57, 50.68, 6234.44, -3253.61, 51.11, 6234.72, -3251.93, 50.68, 6226.19],
        [-3253.61, 51.11, 6234.72, -3253.56, 51.13, 6234.73, -3251.93, 50.68, 6226.19],
        [-3253.56, 51.13, 6234.73, -3247.72, 52.73, 6228.59, -3251.93, 50.68, 6226.19],
        [-3247.72, 52.73, 6228.59, -3247.41, 52.73, 6227.64, -3251.93, 50.68, 6226.19]
      ]
    }],
    outline: [[-3253.61, 6234.72], [-3258.76, 6233.24], [-3261.95, 6244.33], [-3251.74, 6247.26], [-3248.71, 6236.73], [-3245.91, 6237.67], [-3243.44, 6229.96], [-3251.28, 6227.45], [-3253.59, 6234.67], [-3253.53, 6234.79]],
    balconies: [
      { on: [[-3258.76, 6233.24], [-3261.95, 6244.33]], s0: 0.5, s1: 11, floors: [41.96, 44.61, 47.26], depth: 1.3, rail: 'timber' },
      { on: [[-3251.28, 6227.45], [-3253.59, 6234.67]], s0: 2.75, s1: 5.75, floors: [41.96], depth: 1.3, rail: 'timber' },
      { on: [[-3251.28, 6227.45], [-3253.59, 6234.67]], s0: 0.5, s1: 7, floors: [44.61, 47.26], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3251.74, 6247.26], [-3249.16, 6238.3]], s: 4.66, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3257.27, 6240.41, 53.31]]
  },
  {
    // Haus Minsch, a house of flats of 1962 at Spinerstrasse 5 (two storeys) under two saddle roofs (ridges 39.8 and 38.6;
    // batch 8 of 11/1728/954 and 6, 241 m²). No photograph shows it for sure (Mapillary has no views here; the web search
    // for its name found other houses): white render under a top storey of larch boards, brown shutters and timber
    // balconies storey by storey to the valley are guessed after the farms, barns and chalets of the hamlet of Spina along
    // the Spinerstrasse (about 1570–1630 m).
    id: 'w331003016', name: 'Haus Minsch (Spinerstrasse 5)',
    exclude: [{ x: -3252, z: 6004, r: 3 }, { x: -3250.3, z: 6013.5, r: 3 }],
    floor: 27.03, storey: 3.27, base: 25.98, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 33.57, colour: C.larch },
    parts: [
      { ring: [[-3246.78, 5998.75], [-3256.7, 5998.56], [-3257.31, 6009.39], [-3247.39, 6009.61]], roof: 0 },
      { ring: [[-3257.26, 6008.64], [-3257.8, 6018.08], [-3248.33, 6018.61], [-3248.29, 6017.85], [-3243.26, 6018.13], [-3242.78, 6009.46]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3251.76, 39.75, 5997.91, -3251.81, 39.75, 5998.66, -3245.98, 37.16, 5998.02],
        [-3245.98, 37.16, 5998.02, -3251.81, 39.75, 5998.66, -3246.68, 37.16, 6010.37],
        [-3251.81, 39.75, 5998.66, -3252.42, 39.75, 6009.49, -3246.68, 37.16, 6010.37],
        [-3246.68, 37.16, 6010.37, -3252.42, 39.75, 6009.49, -3252.46, 39.75, 6010.24],
        [-3252.46, 39.75, 6010.24, -3252.42, 39.75, 6009.49, -3258.1, 37.53, 6010.12],
        [-3258.1, 37.53, 6010.12, -3252.42, 39.75, 6009.49, -3257.4, 37.53, 5997.8],
        [-3252.42, 39.75, 6009.49, -3251.81, 39.75, 5998.66, -3257.4, 37.53, 5997.8],
        [-3251.81, 39.75, 5998.66, -3251.76, 39.75, 5997.91, -3257.4, 37.53, 5997.8]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3257.22, 36.98, 6007.9, -3257.97, 36.98, 6007.85, -3257.26, 37.21, 6008.64],
        [-3257.26, 37.21, 6008.64, -3257.97, 36.98, 6007.85, -3257.31, 37.43, 6009.39],
        [-3257.97, 36.98, 6007.85, -3258.28, 38.64, 6013.42, -3257.31, 37.43, 6009.39],
        [-3258.28, 38.64, 6013.42, -3257.54, 38.64, 6013.46, -3257.31, 37.43, 6009.39],
        [-3257.31, 37.43, 6009.39, -3257.54, 38.64, 6013.46, -3247.39, 37.33, 6009.6],
        [-3257.54, 38.64, 6013.46, -3243.04, 38.64, 6014.28, -3247.39, 37.33, 6009.6],
        [-3247.32, 36.98, 6008.45, -3247.37, 37.21, 6009.2, -3241.98, 36.98, 6008.75],
        [-3247.37, 37.21, 6009.2, -3247.39, 37.33, 6009.6, -3241.98, 36.98, 6008.75],
        [-3247.39, 37.33, 6009.6, -3243.04, 38.64, 6014.28, -3241.98, 36.98, 6008.75],
        [-3241.98, 36.98, 6008.75, -3243.04, 38.64, 6014.28, -3242.3, 38.64, 6014.32],
        [-3242.3, 38.64, 6014.32, -3243.04, 38.64, 6014.28, -3242.56, 37.31, 6018.92],
        [-3242.56, 37.31, 6018.92, -3243.04, 38.64, 6014.28, -3247.58, 37.31, 6018.64],
        [-3243.04, 38.64, 6014.28, -3257.54, 38.64, 6013.46, -3247.58, 37.31, 6018.64],
        [-3247.62, 37.09, 6019.4, -3247.58, 37.31, 6018.64, -3258.59, 37.09, 6018.78],
        [-3247.58, 37.31, 6018.64, -3257.54, 38.64, 6013.46, -3258.59, 37.09, 6018.78],
        [-3257.54, 38.64, 6013.46, -3258.28, 38.64, 6013.42, -3258.59, 37.09, 6018.78]
      ]
    }],
    outline: [[-3257.8, 6018.08], [-3248.33, 6018.61], [-3248.29, 6017.85], [-3243.26, 6018.13], [-3242.78, 6009.46], [-3247.37, 6009.2], [-3246.78, 5998.75], [-3256.7, 5998.56]],
    balconies: [
      { on: [[-3256.7, 5998.56], [-3257.31, 6009.39]], s0: 0.5, s1: 10.25, floors: [30.3, 33.57], depth: 1.3, rail: 'timber' },
      { on: [[-3257.26, 6008.64], [-3257.8, 6018.08]], s0: 0.5, s1: 8.75, floors: [30.3, 33.57], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3256.7, 5998.56], [-3257.31, 6009.39]], s: 5.42, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3252.74, 6014.63, 39.54]]
  },
  {
    // A house at Wissigenbodenstrasse 3 (two storeys) under a saddle roof over a notched plan (ridge 74.3; batch 0 of
    // 11/1728/949, 102 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // cream render under a top storey of larch boards, brown shutters and timber balconies are guessed after the farms of
    // the Wissigenbodenstrasse above Glaris (about 1600–1640 m).
    id: 'w123368315', name: 'the house at Wissigenbodenstrasse 3',
    exclude: [{ x: -3231.9, z: 6530.3, r: 3 }],
    floor: 63.96, storey: 2.65, base: 62.91, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 69.26, colour: C.larch },
    parts: [
      { ring: [[-3229.76, 6527.25], [-3237.59, 6525.35], [-3239.39, 6532.8], [-3227.09, 6535.35], [-3224.54, 6527.48], [-3229.4, 6525.77]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3225.94, 74.31, 6531.81, -3238.42, 74.31, 6528.79, -3226.58, 72.55, 6536.23],
        [-3226.58, 72.55, 6536.23, -3238.42, 74.31, 6528.79, -3240.3, 72.37, 6533.37],
        [-3240.3, 72.37, 6533.37, -3238.42, 74.31, 6528.79, -3239.15, 74.31, 6528.62],
        [-3239.15, 74.31, 6528.62, -3238.42, 74.31, 6528.79, -3238.14, 72.52, 6524.45],
        [-3238.14, 72.52, 6524.45, -3238.42, 74.31, 6528.79, -3230.31, 72.52, 6526.34],
        [-3238.42, 74.31, 6528.79, -3225.94, 74.31, 6531.81, -3230.31, 72.52, 6526.34],
        [-3229.94, 71.86, 6524.78, -3230.31, 72.52, 6526.34, -3223.6, 72.14, 6527.02],
        [-3230.31, 72.52, 6526.34, -3225.94, 74.31, 6531.81, -3223.6, 72.14, 6527.02],
        [-3223.6, 72.14, 6527.02, -3225.94, 74.31, 6531.81, -3225.21, 74.31, 6531.99],
        [-3225.94, 74.31, 6531.81, -3226.58, 72.55, 6536.23, -3225.21, 74.31, 6531.99]
      ]
    }],
    outline: [[-3229.76, 6527.25], [-3237.59, 6525.35], [-3239.39, 6532.8], [-3227.09, 6535.35], [-3224.54, 6527.48], [-3229.4, 6525.77]],
    balconies: [
      { on: [[-3237.59, 6525.35], [-3239.39, 6532.8]], s0: 0.5, s1: 7, floors: [66.61, 69.26], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3237.59, 6525.35], [-3239.39, 6532.8]], s: 3.83, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3234.48, 6530.67, 75.21]]
  },
  {
    // A long stable of 2001 at Spinerstrasse 13.1 under a wide saddle roof (ridge 54.7; batch 4 of 11/1728/952, 262 m²);
    // the four low slabs the survey has 15 m north of it (batches 0, 1, 3 and 4 of 11/1728/953, at the ground, a yard or a
    // buried manure pit OpenStreetMap lacks) are taken out with it. No photograph shows it (Mapillary has no views here;
    // no web search for an unnamed building): a concrete foot under larch boards, a row of windows and wide doors are
    // guessed (a stable of today).
    id: 'w331003010', name: 'the stable at Spinerstrasse 13.1',
    exclude: [{ x: -3227.5, z: 6212.1, r: 3 }, { x: -3232.2, z: 6178.8, r: 3 }, { x: -3233.4, z: 6185.1, r: 3 }],
    floor: 39.27, storey: 3, base: 38.22, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 42.27, colour: C.larch },
    winUpTo: 42.27,
    parts: [
      { ring: [[-3225.54, 6225.74], [-3219.46, 6200.88], [-3229.41, 6198.45], [-3235.49, 6223.3]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3230.55, 54.72, 6225.54, -3230.32, 54.72, 6224.57, -3236.7, 51.07, 6224.04],
        [-3236.7, 51.07, 6224.04, -3230.32, 54.72, 6224.57, -3230.15, 51.07, 6197.24],
        [-3230.32, 54.72, 6224.57, -3224.24, 54.72, 6199.71, -3230.15, 51.07, 6197.24],
        [-3230.15, 51.07, 6197.24, -3224.24, 54.72, 6199.71, -3224, 54.72, 6198.74],
        [-3224, 54.72, 6198.74, -3224.24, 54.72, 6199.71, -3218.25, 51.07, 6200.15],
        [-3224.24, 54.72, 6199.71, -3230.32, 54.72, 6224.57, -3218.25, 51.07, 6200.15],
        [-3218.25, 51.07, 6200.15, -3230.32, 54.72, 6224.57, -3224.8, 51.07, 6226.95],
        [-3230.32, 54.72, 6224.57, -3230.55, 54.72, 6225.54, -3224.8, 51.07, 6226.95]
      ]
    }],
    outline: [[-3225.54, 6225.74], [-3219.46, 6200.88], [-3229.41, 6198.45], [-3235.49, 6223.3]],
    doors: [
      { on: [[-3229.41, 6198.45], [-3235.49, 6223.3]], s: 12.79, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3225.54, 6225.74], [-3219.46, 6200.88]], s: 12.8, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable of 1900 at Spinerstrasse 9.1 under a saddle roof over a notched plan (ridge 48.6; batch 10 of 11/1728/954,
    // 134 m²) and its lean-to on the north (batch 1 of 11/1728/954, 25 m², which OpenStreetMap lacks); the low slab the
    // survey has between it and the inn (batches 0 and 3, 0.8 m over the ground: the yard) is taken out. No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot, hay
    // and stable doors are guessed after the farms, barns and chalets of the hamlet of Spina along the Spinerstrasse
    // (about 1570–1630 m).
    id: 'w1531319151', name: 'the stable at Spinerstrasse 9.1',
    exclude: [{ x: -3224.9, z: 6062.2, r: 3 }, { x: -3223.1, z: 6054.7, r: 3 }, { x: -3220.5, z: 6065.1, r: 3 }],
    floor: 33.36, storey: 2.66, base: 32.31, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 36.02, colour: C.barn },
    winUpTo: 36.02,
    parts: [
      { ring: [[-3216.38, 6058.25], [-3217.23, 6061.88], [-3223.34, 6060.45], [-3224.36, 6064.82], [-3222.84, 6065.17], [-3223.52, 6068.07], [-3224.58, 6067.82], [-3225, 6069.6], [-3233.34, 6067.65], [-3230.38, 6054.98]], roof: 0 },
      { ring: [[-3227.53, 6055.65], [-3226.82, 6052.63], [-3218.92, 6054.47], [-3219.62, 6057.49]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3224.44, 46.58, 6070.5, -3228.75, 48.58, 6068.72, -3228.92, 48.58, 6069.45],
        [-3228.92, 48.58, 6069.45, -3228.75, 48.58, 6068.72, -3234.24, 46.26, 6068.21],
        [-3234.24, 46.26, 6068.21, -3228.75, 48.58, 6068.72, -3230.94, 46.26, 6054.08],
        [-3228.75, 48.58, 6068.72, -3225.79, 48.58, 6056.05, -3230.94, 46.26, 6054.08],
        [-3230.94, 46.26, 6054.08, -3225.79, 48.58, 6056.05, -3225.62, 48.58, 6055.32],
        [-3216.67, 44.05, 6062.78, -3215.48, 44.05, 6057.69, -3222.78, 46.78, 6061.35],
        [-3215.48, 44.05, 6057.69, -3225.62, 48.58, 6055.32, -3222.78, 46.78, 6061.35],
        [-3225.62, 48.58, 6055.32, -3225.79, 48.58, 6056.05, -3222.78, 46.78, 6061.35],
        [-3222.78, 46.78, 6061.35, -3225.79, 48.58, 6056.05, -3223.46, 46.78, 6064.26],
        [-3225.79, 48.58, 6056.05, -3228.75, 48.58, 6068.72, -3223.46, 46.78, 6064.26],
        [-3222.96, 46.1, 6068.97, -3221.94, 46.1, 6064.61, -3224.02, 46.58, 6068.72],
        [-3221.94, 46.1, 6064.61, -3223.46, 46.78, 6064.26, -3224.02, 46.58, 6068.72],
        [-3223.46, 46.78, 6064.26, -3228.75, 48.58, 6068.72, -3224.02, 46.58, 6068.72],
        [-3228.75, 48.58, 6068.72, -3224.44, 46.58, 6070.5, -3224.02, 46.58, 6068.72]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3218.89, 45.3, 6057.67, -3218.02, 43.85, 6053.91, -3219.62, 45.3, 6057.49],
        [-3219.62, 45.3, 6057.49, -3218.02, 43.85, 6053.91, -3227.53, 45.3, 6055.65],
        [-3228.26, 45.3, 6055.48, -3227.53, 45.3, 6055.65, -3227.38, 43.85, 6051.73],
        [-3227.53, 45.3, 6055.65, -3218.02, 43.85, 6053.91, -3227.38, 43.85, 6051.73]
      ]
    }],
    outline: [[-3230.38, 6054.98], [-3233.34, 6067.65], [-3225, 6069.6], [-3224.58, 6067.82], [-3223.52, 6068.07], [-3222.84, 6065.17], [-3224.36, 6064.82], [-3223.34, 6060.45], [-3217.23, 6061.88], [-3216.38, 6058.25], [-3219.62, 6057.49], [-3218.92, 6054.47], [-3226.82, 6052.63], [-3227.53, 6055.65]],
    doors: [
      { on: [[-3230.38, 6054.98], [-3233.34, 6067.65]], s: 6.51, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The Restaurant Spina, the inn of the hamlet at Spinerstrasse 9 (two storeys) under a saddle roof (ridge 50.8; batch
    // 7 of 11/1728/954, 130 m²). Web photographs of the Restaurant Spina (searching for its name; sure: the inn's own
    // board "Restaurant Spina" on a log front, its terrace over the valley) show it: two storeys of dark weathered logs on
    // a whitewashed stone foot where the slope falls, a long row of glazed windows of the dining room on the ground floor
    // towards the terrace, small windows with green-blue shutters on the gable, the board under the first floor's windows,
    // a dark roof with a chimney. Taken from them; the windows' exact places and the terrace's deck are left out.
    id: 'w142932516', name: 'the Restaurant Spina (Spinerstrasse 9)',
    exclude: [{ x: -3218.1, z: 6077.5, r: 3 }],
    floor: 38.73, storey: 2.65, base: 37.68, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 41.38, colour: C.logs },
    parts: [
      { ring: [[-3223.1, 6071.7], [-3224.2, 6083.55], [-3216.2, 6084.3], [-3215.88, 6081.36], [-3212.05, 6081.55], [-3211.4, 6072.75]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3223.53, 50.78, 6076.28, -3211.74, 50.78, 6077.37, -3210.94, 47.53, 6071.73],
        [-3210.94, 47.53, 6071.73, -3211.74, 50.78, 6077.37, -3211.46, 50.78, 6077.39],
        [-3211.46, 50.78, 6077.39, -3211.74, 50.78, 6077.37, -3211.97, 47.73, 6082.89],
        [-3211.97, 47.73, 6082.89, -3211.74, 50.78, 6077.37, -3215.37, 47.73, 6082.58],
        [-3211.74, 50.78, 6077.37, -3223.53, 50.78, 6076.28, -3215.37, 47.73, 6082.58],
        [-3215.56, 46.56, 6084.68, -3215.37, 47.73, 6082.58, -3225.24, 46.56, 6083.79],
        [-3215.37, 47.73, 6082.58, -3223.53, 50.78, 6076.28, -3225.24, 46.56, 6083.79],
        [-3225.24, 46.56, 6083.79, -3223.53, 50.78, 6076.28, -3224.54, 50.78, 6076.19],
        [-3224.54, 50.78, 6076.19, -3223.53, 50.78, 6076.28, -3224.02, 47.53, 6070.53],
        [-3223.53, 50.78, 6076.28, -3210.94, 47.53, 6071.73, -3224.02, 47.53, 6070.53]
      ]
    }],
    outline: [[-3223.1, 6071.7], [-3224.2, 6083.55], [-3216.2, 6084.3], [-3215.88, 6081.36], [-3212.05, 6081.55], [-3211.4, 6072.75]],
    balconies: [
      { on: [[-3223.1, 6071.7], [-3224.2, 6083.55]], s0: 0.5, s1: 11.25, floors: [44.03], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3223.1, 6071.7], [-3224.2, 6083.55]], s: 5.95, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3215.96, 6076.07, 51.68]],
    glazing: [
      { on: [[-3223.1, 6071.7], [-3224.2, 6083.55]], s0: 0.7, s1: 5, y0: 41.68, y1: 43.25 },
      { on: [[-3223.1, 6071.7], [-3224.2, 6083.55]], s0: 6.9, s1: 11.2, y0: 41.68, y1: 43.25 }
    ],
    letters: [
      { on: [[-3223.1, 6071.7], [-3224.2, 6083.55]], s: 8.1, w: 2.6, y0: 43.33, y1: 43.98, o: 0.04, key: 'spina' }
    ]
  },
  {
    // A garage of 1994 at Wissigenbodenstrasse 1.1 under a saddle roof (ridge 69.7; batch 1 of 11/1728/950, 46 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): white render, a grey door
    // and a gable of larch boards are guessed.
    id: 'w123368317', name: 'the garage at Wissigenbodenstrasse 1.1',
    exclude: [{ x: -3215, z: 6489.5, r: 3 }],
    floor: 63.05, storey: 2.65, base: 62, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    timber: { from: 68.57, colour: C.larch },
    winUpTo: 65.7,
    parts: [
      { ring: [[-3213.88, 6494.51], [-3211.13, 6486.21], [-3216.18, 6484.54], [-3218.93, 6492.83]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3213.57, 68.44, 6495.14, -3216.41, 69.66, 6493.67, -3216.57, 69.66, 6494.14],
        [-3216.57, 69.66, 6494.14, -3216.41, 69.66, 6493.67, -3219.57, 68.63, 6493.15],
        [-3219.57, 68.63, 6493.15, -3216.41, 69.66, 6493.67, -3216.49, 68.63, 6483.9],
        [-3216.41, 69.66, 6493.67, -3213.66, 69.66, 6485.37, -3216.49, 68.63, 6483.9],
        [-3216.49, 68.63, 6483.9, -3213.66, 69.66, 6485.37, -3213.5, 69.66, 6484.9],
        [-3213.5, 69.66, 6484.9, -3213.66, 69.66, 6485.37, -3210.49, 68.44, 6485.9],
        [-3213.66, 69.66, 6485.37, -3216.41, 69.66, 6493.67, -3210.49, 68.44, 6485.9],
        [-3216.41, 69.66, 6493.67, -3213.57, 68.44, 6495.14, -3210.49, 68.44, 6485.9]
      ]
    }],
    outline: [[-3213.88, 6494.51], [-3211.13, 6486.21], [-3216.18, 6484.54], [-3218.93, 6492.83]],
    doors: [
      { on: [[-3213.88, 6494.51], [-3211.13, 6486.21]], s: 4.37, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A stable of 1958 at Wissigenbodenstrasse 3.1 and 3.2 under a wide saddle roof (ridge 78.8; batch 1 of 11/1728/949,
    // 177 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a concrete
    // foot under dark boards, hay and stable doors are guessed.
    id: 'w123368314', name: 'the stable at Wissigenbodenstrasse 3.1',
    exclude: [{ x: -3214.7, z: 6522.7, r: 3 }],
    floor: 63.88, storey: 2.77, base: 62.83, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 66.65, colour: C.barn },
    winUpTo: 66.65,
    parts: [
      { ring: [[-3206.37, 6518.54], [-3217.97, 6513.75], [-3223.05, 6526.8], [-3211.22, 6531.69]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3207.77, 78.83, 6525.25, -3208.7, 78.83, 6524.87, -3210.64, 74.83, 6533.01],
        [-3210.64, 74.83, 6533.01, -3208.7, 78.83, 6524.87, -3224.34, 74.83, 6527.35],
        [-3208.7, 78.83, 6524.87, -3220.41, 78.83, 6520.03, -3224.34, 74.83, 6527.35],
        [-3224.34, 74.83, 6527.35, -3220.41, 78.83, 6520.03, -3221.34, 78.83, 6519.64],
        [-3221.34, 78.83, 6519.64, -3220.41, 78.83, 6520.03, -3218.53, 74.83, 6512.44],
        [-3218.53, 74.83, 6512.44, -3220.41, 78.83, 6520.03, -3205.1, 74.83, 6517.99],
        [-3220.41, 78.83, 6520.03, -3208.7, 78.83, 6524.87, -3205.1, 74.83, 6517.99],
        [-3208.7, 78.83, 6524.87, -3207.77, 78.83, 6525.25, -3205.1, 74.83, 6517.99]
      ]
    }],
    outline: [[-3206.37, 6518.54], [-3217.97, 6513.75], [-3223.05, 6526.8], [-3211.22, 6531.69]],
    doors: [
      { on: [[-3206.37, 6518.54], [-3217.97, 6513.75]], s: 6.28, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3211.22, 6531.69], [-3206.37, 6518.54]], s: 7.01, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The east house of the Restaurant Spina (Spinerstrasse 9, two storeys; OpenStreetMap's w1531319152) under a saddle
    // roof (ridge 51.1; batch 4 of 11/1728/954, 70 m²). Web photographs of the Restaurant Spina (searching for its name;
    // sure: the inn's own board "Restaurant Spina" on a log front, its terrace over the valley) show it: two storeys of
    // dark weathered logs on a whitewashed stone foot where the slope falls, a long row of glazed windows of the dining
    // room on the ground floor towards the terrace, small windows with green-blue shutters on the gable, the board under
    // the first floor's windows, a dark roof with a chimney. Taken from them (the photographs show the main house; this
    // one is built to match it).
    id: 'w1531319152', name: 'the Restaurant Spina\'s east house',
    exclude: [{ x: -3212.4, z: 6075.2, r: 3 }],
    floor: 39.72, storey: 3.3, base: 38.67, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 43.02, colour: C.logs },
    parts: [
      { ring: [[-3212.05, 6081.54], [-3209.5, 6081.75], [-3208.86, 6073.62], [-3209.77, 6073.58], [-3209.42, 6068.9], [-3215.92, 6068.3], [-3216.3, 6072.31]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3216.77, 48.83, 6072.27, -3216.3, 48.83, 6072.31, -3216.35, 46.57, 6067.78],
        [-3216.3, 48.83, 6072.31, -3211.4, 48.82, 6072.75, -3216.35, 46.57, 6067.78],
        [-3216.35, 46.57, 6067.78, -3211.4, 48.82, 6072.75, -3208.84, 46.57, 6068.47],
        [-3208.84, 46.57, 6068.47, -3211.4, 48.82, 6072.75, -3209.26, 48.91, 6073.11],
        [-3211.4, 48.82, 6072.75, -3211.74, 51.14, 6077.37, -3209.26, 48.91, 6073.11],
        [-3211.74, 51.14, 6077.37, -3209.17, 51.14, 6077.6, -3209.26, 48.91, 6073.11],
        [-3209.26, 48.91, 6073.11, -3209.17, 51.14, 6077.6, -3208.29, 48.91, 6073.2],
        [-3208.29, 48.91, 6073.2, -3209.17, 51.14, 6077.6, -3208.69, 51.14, 6077.65],
        [-3208.69, 51.14, 6077.65, -3209.17, 51.14, 6077.6, -3209.15, 48.44, 6082.63],
        [-3215.88, 48.79, 6081.36, -3215.95, 48.44, 6082, -3212.05, 48.88, 6081.55],
        [-3215.95, 48.44, 6082, -3209.15, 48.44, 6082.63, -3212.05, 48.88, 6081.55],
        [-3209.15, 48.44, 6082.63, -3209.17, 51.14, 6077.6, -3212.05, 48.88, 6081.54],
        [-3209.17, 51.14, 6077.6, -3211.74, 51.14, 6077.37, -3212.05, 48.88, 6081.54],
        [-3212.05, 48.88, 6081.55, -3209.15, 48.44, 6082.63, -3212.05, 48.88, 6081.54]
      ]
    }],
    outline: [[-3212.05, 6081.54], [-3209.5, 6081.75], [-3208.86, 6073.62], [-3209.77, 6073.58], [-3209.42, 6068.9], [-3215.92, 6068.3], [-3216.3, 6072.31]],
    balconies: [
      { on: [[-3209.42, 6068.9], [-3215.92, 6068.3]], s0: 0.5, s1: 6, floors: [43.02], depth: 1.1, rail: 'carved' },
      { on: [[-3215.92, 6068.3], [-3216.3, 6072.31]], s0: 0.5, s1: 3.5, floors: [43.02], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3216.3, 6072.31], [-3212.05, 6081.54]], s: 5.08, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3210.75, 6078.36, 52.04]]
  },
  {
    // A farmhouse at Spinerstrasse 7 (two storeys) under a saddle roof (ridge 52.5; batch 9 of 11/1728/954, 85 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): a Walser house is guessed
    // after the farms, barns and chalets of the hamlet of Spina along the Spinerstrasse (about 1570–1630 m): a whitewashed
    // ground floor under dark logs, brown shutters, a carved balcony.
    id: 'w331003015', name: 'the farmhouse at Spinerstrasse 7',
    exclude: [{ x: -3207.3, z: 6013.5, r: 3 }],
    floor: 42.44, storey: 2.69, base: 41.39, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 47.82, colour: C.logs },
    parts: [
      { ring: [[-3202.81, 6008.72], [-3211.33, 6008.37], [-3211.74, 6018.38], [-3203.22, 6018.73]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3212.53, 52.53, 6013.35, -3211.54, 52.53, 6013.39, -3212.29, 50.54, 6007.33],
        [-3212.29, 50.54, 6007.33, -3211.54, 52.53, 6013.39, -3201.77, 50.54, 6007.76],
        [-3211.54, 52.53, 6013.39, -3203.01, 52.53, 6013.74, -3201.77, 50.54, 6007.76],
        [-3201.77, 50.54, 6007.76, -3203.01, 52.53, 6013.74, -3202.02, 52.53, 6013.78],
        [-3202.02, 52.53, 6013.78, -3203.01, 52.53, 6013.74, -3202.26, 50.54, 6019.77],
        [-3203.01, 52.53, 6013.74, -3211.54, 52.53, 6013.39, -3202.26, 50.54, 6019.77],
        [-3202.26, 50.54, 6019.77, -3211.54, 52.53, 6013.39, -3212.78, 50.54, 6019.33],
        [-3211.54, 52.53, 6013.39, -3212.53, 52.53, 6013.35, -3212.78, 50.54, 6019.33]
      ]
    }],
    outline: [[-3202.81, 6008.72], [-3211.33, 6008.37], [-3211.74, 6018.38], [-3203.22, 6018.73]],
    balconies: [
      { on: [[-3211.33, 6008.37], [-3211.74, 6018.38]], s0: 0.5, s1: 9.5, floors: [45.13, 47.82], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3211.33, 6008.37], [-3211.74, 6018.38]], s: 5.01, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3208.89, 6014.4, 53.43]]
  },
  {
    // A small barn of 1900 at Chännjeweg 1.1 under a saddle roof (ridge 57.8; batch 6 of 11/1728/953, 35 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot are guessed after the farms, barns and chalets of the hamlet of Spina along the Spinerstrasse (about 1570–1630
    // m).
    id: 'w331003012', name: 'the barn at Chännjeweg 1.1',
    exclude: [{ x: -3195.2, z: 6151, r: 3 }],
    floor: 47.76, storey: 2.72, base: 46.71, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 50.48, colour: C.barn },
    winUpTo: 50.48,
    parts: [
      { ring: [[-3192.36, 6154.18], [-3192.43, 6147.8], [-3197.84, 6147.87], [-3197.92, 6154.25]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3191.4, 57.76, 6150.8, -3192.4, 57.76, 6150.81, -3191.35, 55.85, 6155.17],
        [-3192.4, 57.76, 6150.81, -3197.87, 57.76, 6150.87, -3191.35, 55.85, 6155.17],
        [-3191.35, 55.85, 6155.17, -3197.87, 57.76, 6150.87, -3198.93, 55.85, 6155.26],
        [-3198.93, 55.85, 6155.26, -3197.87, 57.76, 6150.87, -3198.87, 57.76, 6150.88],
        [-3198.87, 57.76, 6150.88, -3197.87, 57.76, 6150.87, -3198.83, 56.07, 6146.88],
        [-3197.87, 57.76, 6150.87, -3192.4, 57.76, 6150.81, -3198.83, 56.07, 6146.88],
        [-3198.83, 56.07, 6146.88, -3192.4, 57.76, 6150.81, -3191.44, 56.07, 6146.79],
        [-3192.4, 57.76, 6150.81, -3191.4, 57.76, 6150.8, -3191.44, 56.07, 6146.79]
      ]
    }],
    outline: [[-3192.36, 6154.18], [-3192.43, 6147.8], [-3197.84, 6147.87], [-3197.92, 6154.25]],
    doors: [
      { on: [[-3192.36, 6154.18], [-3192.43, 6147.8]], s: 3.19, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3197.84, 6147.87], [-3197.92, 6154.25]], s: 3.19, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of 1994 at Wissigenbodenstrasse 1 (two storeys) under a saddle roof over a notched plan (ridge 79.1; batch 0
    // of 11/1728/950, 144 m²) and its lean-to on the east (batch 2 of 11/1728/950, 12 m², which holds the shed
    // OpenStreetMap draws apart as w1531319148). No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): white render under a top storey of larch boards, dark frames and timber balconies are guessed
    // after the farms of the Wissigenbodenstrasse above Glaris (about 1600–1640 m).
    id: 'w123368316', name: 'the house at Wissigenbodenstrasse 1',
    exclude: [{ x: -3188, z: 6494.5, r: 3 }, { x: -3196.2, z: 6495.1, r: 3 }],
    floor: 66.77, storey: 3.04, base: 65.72, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    also: ['w1531319148'],
    timber: { from: 72.85, colour: C.freshLarch },
    parts: [
      { ring: [[-3189.32, 6495.48], [-3185.72, 6496.71], [-3184.98, 6494.55], [-3191.39, 6492.35]], roof: 0 },
      { ring: [[-3190.82, 6490.01], [-3197.47, 6487.74], [-3198.29, 6490.14], [-3200.92, 6489.24], [-3202.87, 6493.27], [-3203.87, 6498.27], [-3191.76, 6502.42], [-3188.59, 6493.41], [-3191.41, 6492.44]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3189.4, 79.13, 6495.71, -3185.57, 79.13, 6497.02, -3189.32, 79.03, 6495.48],
        [-3189.32, 79.03, 6495.48, -3185.57, 79.13, 6497.02, -3188.59, 78.07, 6493.41],
        [-3185.57, 79.13, 6497.02, -3184.67, 77.92, 6494.39, -3188.59, 78.07, 6493.41],
        [-3184.67, 77.92, 6494.39, -3191.33, 77.92, 6492.11, -3188.59, 78.07, 6493.41],
        [-3191.41, 78.07, 6492.44, -3188.59, 78.07, 6493.41, -3191.39, 78.03, 6492.35],
        [-3191.39, 78.03, 6492.35, -3188.59, 78.07, 6493.41, -3191.34, 77.93, 6492.14],
        [-3188.59, 78.07, 6493.41, -3191.33, 77.92, 6492.11, -3191.34, 77.93, 6492.14]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3190.09, 79.06, 6497.65, -3202.87, 79.06, 6493.28, -3204.74, 76.62, 6498.77],
        [-3204.74, 76.62, 6498.77, -3202.87, 79.06, 6493.28, -3203.58, 79.06, 6493.03],
        [-3203.58, 79.06, 6493.03, -3202.87, 79.06, 6493.28, -3201.31, 76.98, 6488.32],
        [-3201.31, 76.98, 6488.32, -3202.87, 79.06, 6493.28, -3198.76, 76.98, 6489.19],
        [-3202.87, 79.06, 6493.28, -3190.09, 79.06, 6497.65, -3198.76, 76.98, 6489.19],
        [-3197.94, 75.96, 6486.78, -3198.76, 76.98, 6489.19, -3189.93, 75.96, 6489.53],
        [-3189.93, 75.96, 6489.53, -3198.76, 76.98, 6489.19, -3190.52, 76.96, 6491.96],
        [-3198.76, 76.98, 6489.19, -3190.09, 79.06, 6497.65, -3190.52, 76.96, 6491.96],
        [-3190.52, 76.96, 6491.96, -3190.09, 79.06, 6497.65, -3187.63, 76.96, 6492.94],
        [-3187.63, 76.96, 6492.94, -3190.09, 79.06, 6497.65, -3189.38, 79.06, 6497.89],
        [-3189.38, 79.06, 6497.89, -3190.09, 79.06, 6497.65, -3191.3, 76.62, 6503.37],
        [-3190.09, 79.06, 6497.65, -3204.74, 76.62, 6498.77, -3191.3, 76.62, 6503.37]
      ]
    }],
    outline: [[-3190.82, 6490.01], [-3197.47, 6487.74], [-3198.29, 6490.14], [-3200.92, 6489.24], [-3202.87, 6493.27], [-3203.87, 6498.27], [-3191.76, 6502.42], [-3189.32, 6495.48], [-3185.72, 6496.71], [-3184.98, 6494.55], [-3191.39, 6492.35]],
    balconies: [
      { on: [[-3200.92, 6489.24], [-3202.87, 6493.27]], s0: 0.5, s1: 3.75, floors: [69.81, 72.85], depth: 1.3, rail: 'timber' },
      { on: [[-3202.87, 6493.27], [-3203.87, 6498.27]], s0: 0.5, s1: 4.5, floors: [69.81, 72.85], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3202.87, 6493.27], [-3203.87, 6498.27]], s: 2.55, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3198.9, 6495.58, 79.96]]
  },
  {
    // The farm at Rinerhornstrasse 1 (two storeys): the house under the higher saddle roof (ridge 60.9; batch 4 of
    // 11/1728/955, 89 m²) and the stable under the lower one on its west (ridge 54.5; batch 2 of 11/1728/955, 155 m²); the
    // low slab the survey has at its west end (batches 0 and 3, under the ground) is taken out. No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): a Walser house is guessed after the farms of
    // the Rinerhornstrasse above Spina (about 1620–1640 m): a whitewashed ground floor under dark logs, green shutters, a
    // carved balcony; the stable of dark boards over a rubble foot.
    id: 'w331003026', name: 'the farm at Rinerhornstrasse 1',
    exclude: [{ x: -3185.3, z: 5898.4, r: 3 }, { x: -3192.9, z: 5892.1, r: 3 }, { x: -3196.9, z: 5897.5, r: 3 }],
    floor: 43.31, storey: 2.99, base: 42.26, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 55.27, colour: C.logs },
    parts: [
      { ring: [[-3190.83, 5902.06], [-3182.33, 5904.09], [-3180.49, 5900.57], [-3179.75, 5897.17], [-3180.27, 5897.05], [-3179.74, 5894.8], [-3187.92, 5892.85], [-3188.48, 5895.2], [-3189.16, 5895.03]], roof: 0 },
      { ring: [[-3184.61, 5893.64], [-3183.83, 5889.12], [-3200.21, 5886.29], [-3201.92, 5896.16], [-3189.92, 5898.24]], roof: 1, colour: C.barn, timber: 'all' }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3179.16, 59.32, 5896.8, -3180.52, 60.85, 5900.62, -3180.02, 60.85, 5900.74],
        [-3180.02, 60.85, 5900.74, -3180.52, 60.85, 5900.62, -3182.07, 59.19, 5904.67],
        [-3180.52, 60.85, 5900.62, -3189.95, 60.85, 5898.36, -3182.07, 59.19, 5904.67],
        [-3182.07, 59.19, 5904.67, -3189.95, 60.85, 5898.36, -3191.44, 59.19, 5902.43],
        [-3191.44, 59.19, 5902.43, -3189.95, 60.85, 5898.36, -3190.44, 60.85, 5898.25],
        [-3190.44, 60.85, 5898.25, -3189.95, 60.85, 5898.36, -3189.53, 59.36, 5894.43],
        [-3189.53, 59.36, 5894.43, -3189.95, 60.85, 5898.36, -3188.85, 59.36, 5894.59],
        [-3189.95, 60.85, 5898.36, -3180.52, 60.85, 5900.62, -3188.85, 59.36, 5894.59],
        [-3179.14, 58.45, 5894.43, -3188.29, 58.45, 5892.24, -3179.67, 59.32, 5896.68],
        [-3188.29, 58.45, 5892.24, -3188.85, 59.36, 5894.59, -3179.67, 59.32, 5896.68],
        [-3188.85, 59.36, 5894.59, -3180.52, 60.85, 5900.62, -3179.67, 59.32, 5896.68],
        [-3180.52, 60.85, 5900.62, -3179.16, 59.32, 5896.8, -3179.67, 59.32, 5896.68]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3191.96, 52.92, 5896.78, -3200.98, 54.55, 5890.71, -3201.36, 52.92, 5895.16],
        [-3201.36, 52.92, 5895.16, -3200.98, 54.55, 5890.71, -3201.47, 54.55, 5890.63],
        [-3201.47, 54.55, 5890.63, -3200.98, 54.55, 5890.71, -3200.62, 52.45, 5885.71],
        [-3183.25, 52.45, 5888.71, -3184.59, 54.55, 5893.55, -3184.1, 54.55, 5893.63],
        [-3184.12, 54.51, 5893.75, -3184.1, 54.55, 5893.63, -3184.61, 54.52, 5893.64],
        [-3184.1, 54.55, 5893.63, -3184.59, 54.55, 5893.55, -3184.61, 54.52, 5893.64],
        [-3184.61, 54.52, 5893.64, -3184.59, 54.55, 5893.55, -3186.04, 54.55, 5893.29],
        [-3184.59, 54.55, 5893.55, -3183.25, 52.45, 5888.71, -3186.04, 54.55, 5893.29],
        [-3186.04, 54.55, 5893.29, -3183.25, 52.45, 5888.71, -3187.92, 54.5, 5892.85],
        [-3183.25, 52.45, 5888.71, -3200.62, 52.45, 5885.71, -3187.92, 54.5, 5892.85],
        [-3200.62, 52.45, 5885.71, -3200.98, 54.55, 5890.71, -3187.92, 54.5, 5892.85],
        [-3187.92, 54.5, 5892.85, -3200.98, 54.55, 5890.71, -3187.95, 54.55, 5892.97],
        [-3200.98, 54.55, 5890.71, -3191.96, 52.92, 5896.78, -3187.95, 54.55, 5892.97],
        [-3188.48, 53.71, 5895.2, -3187.95, 54.55, 5892.97, -3189.16, 53.73, 5895.03],
        [-3187.95, 54.55, 5892.97, -3191.96, 52.92, 5896.78, -3189.16, 53.73, 5895.03],
        [-3189.16, 53.73, 5895.03, -3191.96, 52.92, 5896.78, -3189.92, 52.52, 5898.24],
        [-3191.96, 52.92, 5896.78, -3192.04, 52.75, 5897.23, -3189.92, 52.52, 5898.24],
        [-3189.92, 52.52, 5898.24, -3192.04, 52.75, 5897.23, -3190.04, 52.34, 5898.72],
        [-3190.04, 52.34, 5898.72, -3192.04, 52.75, 5897.23, -3202.5, 52.34, 5896.57],
        [-3192.04, 52.75, 5897.23, -3201.43, 52.75, 5895.61, -3202.5, 52.34, 5896.57],
        [-3201.43, 52.75, 5895.61, -3201.36, 52.92, 5895.16, -3202.5, 52.34, 5896.57],
        [-3201.36, 52.92, 5895.16, -3201.47, 54.55, 5890.63, -3202.5, 52.34, 5896.57]
      ]
    }],
    outline: [[-3184.61, 5893.64], [-3183.83, 5889.12], [-3200.21, 5886.29], [-3201.92, 5896.16], [-3189.92, 5898.24], [-3190.83, 5902.06], [-3182.33, 5904.09], [-3180.49, 5900.57], [-3179.75, 5897.17], [-3180.27, 5897.05], [-3179.74, 5894.8]],
    balconies: [
      { on: [[-3189.16, 5895.03], [-3190.83, 5902.06]], s0: 3.5, s1: 6.5, floors: [49.29, 52.28], depth: 1.1, rail: 'carved' },
      { on: [[-3189.16, 5895.03], [-3190.83, 5902.06]], s0: 0.5, s1: 6.5, floors: [55.27], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3182.33, 5904.09], [-3180.49, 5900.57]], s: 1.99, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3195.56, 5892.61, 55.45]]
  },
  {
    // A barn of 1907 at Rinerhornstrasse 3.1 under a saddle roof (ridge 80.1; batch 2 of 11/1728/956, 157 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot, hay doors are guessed after the farms of the Rinerhornstrasse above Spina (about 1620–1640 m).
    id: 'w331003032', name: 'the barn at Rinerhornstrasse 3.1',
    exclude: [{ x: -3171.1, z: 5779.2, r: 3 }],
    floor: 65.28, storey: 3.06, base: 64.23, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 68.34, colour: C.barn },
    winUpTo: 68.34,
    parts: [
      { ring: [[-3166.47, 5787.01], [-3165.29, 5772.22], [-3175.81, 5771.38], [-3177, 5786.17]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3171.69, 80.1, 5786.59, -3170.5, 80.1, 5771.8, -3176.73, 77.52, 5770.3],
        [-3176.73, 77.52, 5770.3, -3170.5, 80.1, 5771.8, -3170.42, 80.1, 5770.81],
        [-3170.42, 80.1, 5770.81, -3170.5, 80.1, 5771.8, -3164.21, 77.44, 5771.3],
        [-3170.5, 80.1, 5771.8, -3171.69, 80.1, 5786.59, -3164.21, 77.44, 5771.3],
        [-3164.21, 77.44, 5771.3, -3171.69, 80.1, 5786.59, -3165.56, 77.44, 5788.09],
        [-3165.56, 77.44, 5788.09, -3171.69, 80.1, 5786.59, -3171.77, 80.1, 5787.59],
        [-3171.77, 80.1, 5787.59, -3171.69, 80.1, 5786.59, -3178.07, 77.52, 5787.08],
        [-3171.69, 80.1, 5786.59, -3176.73, 77.52, 5770.3, -3178.07, 77.52, 5787.08]
      ]
    }],
    outline: [[-3166.47, 5787.01], [-3165.29, 5772.22], [-3175.81, 5771.38], [-3177, 5786.17]],
    doors: [
      { on: [[-3166.47, 5787.01], [-3165.29, 5772.22]], s: 7.42, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3175.81, 5771.38], [-3177, 5786.17]], s: 7.42, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house at Rinerhornstrasse 2 (three storeys) under a saddle roof (ridge 81.4; batch 3 of 11/1728/956, 113 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): off-white render under a
    // top storey of dark logs, green shutters and timber balconies to the valley are guessed after the farms of the
    // Rinerhornstrasse above Spina (about 1620–1640 m).
    id: 'w331003031', name: 'the house at Rinerhornstrasse 2',
    exclude: [{ x: -3157.5, z: 5798.6, r: 3 }],
    floor: 69.34, storey: 3.26, base: 68.29, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 75.86, colour: C.logs },
    parts: [
      { ring: [[-3164.11, 5802.67], [-3163.47, 5793.75], [-3150.9, 5794.65], [-3151.53, 5803.57]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3164.91, 79.18, 5803.36, -3163.78, 81.39, 5798.09, -3164.53, 81.39, 5798.04],
        [-3163.04, 79.18, 5793.03, -3164.17, 79.18, 5792.95, -3163.09, 79.36, 5793.45],
        [-3164.17, 79.18, 5792.95, -3164.53, 81.39, 5798.04, -3163.09, 79.36, 5793.45],
        [-3164.53, 81.39, 5798.04, -3163.78, 81.39, 5798.09, -3163.09, 79.36, 5793.45],
        [-3163.09, 79.36, 5793.45, -3163.78, 81.39, 5798.09, -3157.02, 79.36, 5793.89],
        [-3163.78, 81.39, 5798.09, -3151.2, 81.39, 5798.99, -3157.02, 79.36, 5793.89],
        [-3156.99, 79.18, 5793.46, -3157.02, 79.36, 5793.89, -3150.09, 79.18, 5793.95],
        [-3157.02, 79.36, 5793.89, -3151.2, 81.39, 5798.99, -3150.09, 79.18, 5793.95],
        [-3150.09, 79.18, 5793.95, -3151.2, 81.39, 5798.99, -3150.46, 81.39, 5799.04],
        [-3150.46, 81.39, 5799.04, -3151.2, 81.39, 5798.99, -3150.84, 79.18, 5804.37],
        [-3151.2, 81.39, 5798.99, -3163.78, 81.39, 5798.09, -3150.84, 79.18, 5804.37],
        [-3163.78, 81.39, 5798.09, -3164.91, 79.18, 5803.36, -3150.84, 79.18, 5804.37]
      ]
    }],
    outline: [[-3164.11, 5802.67], [-3163.47, 5793.75], [-3150.9, 5794.65], [-3151.53, 5803.57]],
    balconies: [
      { on: [[-3163.47, 5793.75], [-3164.11, 5802.67]], s0: 0.5, s1: 8.25, floors: [72.6, 75.86], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3163.47, 5793.75], [-3164.11, 5802.67]], s: 4.47, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3159.67, 5799.29, 82.29]]
  },
  {
    // The Walserhof at Chännjeweg 1 (two storeys) under a saddle roof over a notched plan (ridge 80.5; batch 5 of
    // 11/1728/954, 144 m²); the batch north of it (batch 2, which holds OpenStreetMap's w1531319150, a building of the
    // neighbouring quarter's list) is left to that quarter. No photograph shows it for sure (Mapillary has no views here;
    // the web search for its name found other houses): (hotels called Walserhof elsewhere) a Walser house is guessed after
    // the farms, barns and chalets of the hamlet of Spina along the Spinerstrasse (about 1570–1630 m): a whitewashed
    // ground floor under dark logs, green shutters, a carved balcony to the valley.
    id: 'w331003014', name: 'the Walserhof (Chännjeweg 1)',
    exclude: [{ x: -3139, z: 6068, r: 3 }],
    floor: 69.42, storey: 2.78, base: 68.37, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 74.98, colour: C.logs },
    parts: [
      { ring: [[-3145.56, 6061.72], [-3146.37, 6071.15], [-3139.61, 6071.74], [-3139.79, 6073.88], [-3134.16, 6074.37], [-3132.56, 6071.73], [-3131.8, 6062.91]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3138.19, 80.48, 6066.76, -3139.65, 78.49, 6072.24, -3135.01, 80.48, 6067.04],
        [-3139.65, 78.49, 6072.24, -3133.26, 78.49, 6072.79, -3135.01, 80.48, 6067.04],
        [-3131.67, 80.48, 6067.32, -3132.17, 80.48, 6067.28, -3132.07, 78.84, 6071.91],
        [-3132.17, 80.48, 6067.28, -3135.01, 80.48, 6067.04, -3132.07, 78.84, 6071.91],
        [-3135.01, 80.48, 6067.04, -3133.26, 78.49, 6072.79, -3132.07, 78.84, 6071.91],
        [-3132.07, 78.84, 6071.91, -3133.26, 78.49, 6072.79, -3132.72, 78.49, 6072.83],
        [-3132.72, 78.49, 6072.83, -3133.26, 78.49, 6072.79, -3133.88, 78.01, 6074.89],
        [-3133.26, 78.49, 6072.79, -3139.65, 78.49, 6072.24, -3133.88, 78.01, 6074.89],
        [-3133.88, 78.01, 6074.89, -3139.65, 78.49, 6072.24, -3140.33, 78.01, 6074.34],
        [-3140.33, 78.01, 6074.34, -3139.65, 78.49, 6072.24, -3140.15, 78.49, 6072.19],
        [-3139.65, 78.49, 6072.24, -3138.19, 80.48, 6066.76, -3140.15, 78.49, 6072.19],
        [-3138.19, 80.48, 6066.76, -3145.93, 80.48, 6066.1, -3140.15, 78.49, 6072.19],
        [-3140.15, 78.49, 6072.19, -3145.93, 80.48, 6066.1, -3146.91, 78.49, 6071.61],
        [-3146.91, 78.49, 6071.61, -3145.93, 80.48, 6066.1, -3146.43, 80.48, 6066.06],
        [-3146.43, 80.48, 6066.06, -3145.93, 80.48, 6066.1, -3146.01, 78.49, 6061.18],
        [-3142.43, 78.49, 6061.49, -3146.01, 78.49, 6061.18, -3142.5, 78.7, 6061.98],
        [-3142.5, 78.7, 6061.98, -3146.01, 78.49, 6061.18, -3142.57, 78.91, 6062.51],
        [-3146.01, 78.49, 6061.18, -3145.93, 80.48, 6066.1, -3142.57, 78.91, 6062.51],
        [-3142.57, 78.91, 6062.51, -3145.93, 80.48, 6066.1, -3138.41, 80.41, 6066.56],
        [-3145.93, 80.48, 6066.1, -3138.19, 80.48, 6066.76, -3138.41, 80.41, 6066.56],
        [-3138.41, 80.41, 6066.56, -3138.19, 80.48, 6066.76, -3135.01, 80.48, 6067.03],
        [-3135.01, 80.48, 6067.03, -3132.17, 80.48, 6067.28, -3132.02, 79.7, 6065.37],
        [-3132.17, 80.48, 6067.28, -3131.67, 80.48, 6067.32, -3132.02, 79.7, 6065.37],
        [-3132.02, 79.7, 6065.37, -3131.67, 80.48, 6067.32, -3131.99, 79.62, 6065.18],
        [-3131.67, 80.48, 6067.32, -3131.25, 78.49, 6062.45, -3131.99, 79.62, 6065.18],
        [-3131.99, 79.62, 6065.18, -3131.25, 78.49, 6062.45, -3131.67, 78.69, 6062.91],
        [-3131.67, 78.69, 6062.91, -3131.25, 78.49, 6062.45, -3131.6, 78.49, 6062.42],
        [-3138.19, 80.48, 6066.76, -3135.01, 80.48, 6067.04, -3135.01, 80.48, 6067.03],
        [-3135.01, 80.48, 6067.04, -3132.17, 80.48, 6067.28, -3135.01, 80.48, 6067.03]
      ]
    }],
    outline: [[-3145.56, 6061.72], [-3146.37, 6071.15], [-3139.61, 6071.74], [-3139.79, 6073.88], [-3134.16, 6074.37], [-3132.56, 6071.73], [-3131.8, 6062.91]],
    balconies: [
      { on: [[-3145.56, 6061.72], [-3146.37, 6071.15]], s0: 0.5, s1: 8.75, floors: [72.2, 74.98], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3134.16, 6074.37], [-3132.56, 6071.73]], s: 1.54, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3136.76, 6065.98, 81.38]]
  },
  {
    // A shed north-west of the stable at Bordstrasse 2.2, OpenStreetMap's w331003002 and the lean-to w1531360679 beside it
    // (batch 1 of 11/1727/953, 21 m² at the ground under a saddle roof to 25.2): in no list of the round and no other
    // module excluded it, so it stood as a blank box. No photograph shows it (Mapillary has no views here; no web search
    // for an unnamed building): dark boards over a rubble foot and a door are guessed.
    id: 'w331003002', name: 'the shed by Bordstrasse 2.2 (in no list)',
    exclude: [{ x: -3415.8, z: 6177.8, r: 3 }],
    floor: 14.57, storey: 3.17, base: 13.52, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w1531360679'],
    timber: { from: 17.74, colour: C.barn },
    winUpTo: 17.74,
    parts: [
      { ring: [[-3414.24, 6180.66], [-3412.85, 6176.53], [-3417.41, 6174.99], [-3418.81, 6179.11]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3413.76, 24.22, 6181.56, -3412.87, 25.2, 6178.94, -3413.79, 24.22, 6181.55],
        [-3412.87, 25.2, 6178.94, -3413.58, 25.2, 6178.7, -3413.79, 24.22, 6181.55],
        [-3413.58, 25.2, 6178.7, -3418.14, 25.19, 6177.15, -3413.79, 24.22, 6181.55],
        [-3413.81, 24.2, 6181.6, -3413.79, 24.22, 6181.55, -3419.76, 24.2, 6179.58],
        [-3413.79, 24.22, 6181.55, -3418.14, 25.19, 6177.15, -3419.76, 24.2, 6179.58],
        [-3419.76, 24.2, 6179.58, -3418.14, 25.19, 6177.15, -3418.85, 25.19, 6176.92],
        [-3418.85, 25.19, 6176.92, -3418.14, 25.19, 6177.15, -3417.88, 24.2, 6174.04],
        [-3417.88, 24.2, 6174.04, -3418.14, 25.19, 6177.15, -3411.9, 24.2, 6176.06],
        [-3418.14, 25.19, 6177.15, -3413.58, 25.2, 6178.7, -3411.9, 24.2, 6176.06],
        [-3413.58, 25.2, 6178.7, -3412.87, 25.2, 6178.94, -3411.9, 24.2, 6176.06]
      ]
    }],
    outline: [[-3414.24, 6180.66], [-3412.85, 6176.53], [-3417.41, 6174.99], [-3418.81, 6179.11]],
    doors: [
      { on: [[-3414.24, 6180.66], [-3412.85, 6176.53]], s: 2.18, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // A small shed west of Haus Minsch that OpenStreetMap lacks (batch 11 of 11/1728/954, 22 m², 5.8 m high): no other
    // module excluded it, so it stood as a blank box. No photograph shows it (Mapillary has no views here; no web search
    // for an unnamed building): a concrete foot under larch boards and a door are guessed.
    id: null, name: 'the shed west of Haus Minsch (OpenStreetMap lacks it)',
    exclude: [{ x: -3270.2, z: 6017.9, r: 3 }],
    floor: 25.28, storey: 2.85, base: 24.23, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 28.13, colour: C.larch },
    winUpTo: 28.13,
    parts: [
      { ring: [[-3272.45, 6015.45], [-3272.59, 6020.2], [-3268.04, 6020.34], [-3267.9, 6015.59]], top: 31.29 }
    ],
    roofs: [],
    outline: [[-3272.45, 6015.45], [-3272.59, 6020.2], [-3268.04, 6020.34], [-3267.9, 6015.59]],
    doors: [
      { on: [[-3268.04, 6020.34], [-3267.9, 6015.59]], s: 2.38, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // A shed north of the house at Rinerhornstrasse 2, OpenStreetMap's w1531319157 (batch 1 of 11/1728/956, 29 m² at the
    // ground under a saddle roof to 80.1): in no list of the round and no other module excluded it, so it stood as a blank
    // box. No photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a
    // rubble foot and a door are guessed.
    id: 'w1531319157', name: 'the shed by Rinerhornstrasse 2 (in no list)',
    exclude: [{ x: -3160, z: 5791.9, r: 3 }],
    floor: 69.4, storey: 2.93, base: 68.35, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 72.33, colour: C.barn },
    winUpTo: 72.33,
    parts: [
      { ring: [[-3157.05, 5794.21], [-3156.69, 5789.31], [-3162.58, 5788.91], [-3163.13, 5793.77]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3156.05, 79.6, 5794.28, -3155.63, 78.35, 5788.38, -3157.05, 79.6, 5794.21],
        [-3163.65, 80.12, 5796.22, -3163.47, 79.6, 5793.75, -3164.4, 80.12, 5796.17],
        [-3164.4, 80.12, 5796.17, -3163.47, 79.6, 5793.75, -3163.47, 78.35, 5787.84],
        [-3163.47, 79.6, 5793.75, -3163.13, 79.6, 5793.77, -3163.47, 78.35, 5787.84],
        [-3163.13, 79.6, 5793.77, -3157.05, 79.6, 5794.21, -3163.47, 78.35, 5787.84],
        [-3157.05, 79.6, 5794.21, -3155.63, 78.35, 5788.38, -3163.47, 78.35, 5787.84]
      ]
    }],
    outline: [[-3157.05, 5794.21], [-3156.69, 5789.31], [-3162.58, 5788.91], [-3163.13, 5793.77]],
    doors: [
      { on: [[-3162.58, 5788.91], [-3163.13, 5793.77]], s: 2.45, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  }
];
lowerHouses('spinerstrasse', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

/**
 * The buildings the survey has under today's ground (the terrain model runs over them): their batches taken out, their
 * OpenStreetMap footprints given no walls (js/landmarks.js), nothing drawn
 */
export const BURIED = [
  { id: 'w1531319147', name: 'the underground garage by Wissigenbodenstrasse 2 (in no list; its slab 0.6 m over the ground)', exclude: [{ x: -3291.4, z: 6459.6, r: 3 }] },
  { id: 'w1531360698', name: 'the underground garage by Bordstrasse 2 (in no list; its slab under the ground)', exclude: [{ x: -3384.4, z: 6211.6, r: 3 }] },
  { id: 'w331003033', name: 'the cellar by Rinerhornstrasse 3.1 (in no list; its slab under the ground)', exclude: [{ x: -3156.7, z: 5757.2, r: 3 }] }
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
  restaurantSpina: [-3255, 38, 6080, -3218, 44, 6076],
  spina: [-3266, 25, 5895, -3292, 22, 5858],
  bordstrasse: [-3300, 40, 6205, -3255, 44, 6220],
  wissigenboden: [-3270, 62, 6480, -3215, 68, 6505],
  rinerhornstrasse: [-3215, 44, 5870, -3180, 58, 5850],
  gadenstaettliweg: [-3455, -57, 5705, -3460, -58, 5667]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
