// The small buildings of Davos Platz east of the Landwasser (js/mattastrasse.js): the Jenny house and the Haus Notar Engi on
// the Guggerbachstrasse, the garages, sheds and small houses along the Skistrasse and the Mattastrasse, the block Neutral on
// the Riedstrasse, the house and the shed by the Talstrasse and the Mittelstrasse, the old stables, the Mattaböckli, the
// small houses and chalets of flats along the Lärchenring, the Mattastrasse's upper end and the Föhrenweg: thirty-four
// buildings of the brief by hand in one module (four of them holding parts OpenStreetMap draws apart: the Neutral's garage,
// the Luegete row's two other houses, a wing and a shed), and three OpenStreetMap has beside them in no other module (the
// Haus Notar Engi, a garage, the east wing of s'Matta-Schlössli), which stood as generic houses or blank boxes; each its
// surveyed volumes, its roofs and its look. Two carports the survey has only as slabs at the ground are built as flat roofs
// on posts; two underground buildings are only taken out. Pure data and frame maths, shared by the browser module and the
// tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
// Photographs: Mapillary has street photographs of a few of these houses (the Jenny house and the Haus Notar Engi, the
// house at Mattastrasse 8, the Mattaböckli, the shed at Mattastrasse 5.2, the garage block at Skistrasse 3.2); the others it
// shows far off or not at all. A web search for each named house (Jenny, Haus Anita, Neutral, Danielle, Saskia, Ruth,
// Laresch, Abendsonne, Amalie, Nicolette, tauna d'uolps, Semada Casa, Luegete, Mattabörtji, Mattaböckli) and the addresses
// found holiday flats and houses of the same names elsewhere and nothing that fits these for sure. Most buildings are built
// in the quarter's style, and each one's note says which and what is guessed. The quarter: by the river the old town's
// rendered houses and a few flat-roofed blocks of flats with garage blocks and sheds between them; up the Lärchenring the
// chalets of flats of the 1950s–2000s, rendered storeys under broad roofs, boards or logs on the top storey, timber
// balconies to the south; old stables of dark boards on rendered feet.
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
  concrete: [0.3, 0.29, 0.27]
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
    // The Jenny house of 1900 (three storeys and an attic, flats over a shop) at the corner of the Guggerbachstrasse under
    // a saddle roof (ridge -3.8, eaves -6.8; batch 3 of 11/1745/1008), and its flat-roofed wing round its west and north
    // sides that OpenStreetMap does not have (tops -11.3 and -12.8; batch 14). From the west and the south in 2013 and
    // 2015 (Mapillary, 459932231748354, 471640007455648, 1552091588327617; looking east and north at it, sure): dark grey
    // render with pale grey corners, plain windows without shutters, the shop's window on the street (the shop's board
    // "CAPRIZZI" is not drawn); a web search for the name found houses of the same name elsewhere and nothing that fits
    // this one. The east side by the Haus Notar Engi and the north side are guessed.
    id: 'w221123488', name: 'the Jenny house (Guggerbachstrasse 9)',
    exclude: [{ x: -441.8, z: 99, r: 3 }, { x: -437.5, z: 103.6, r: 3 }],
    floor: -20.31, storey: 3.25, base: -21.36, colour: C.concrete, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-435.79, 95.73], [-436.3, 95.42], [-436.23, 95.31], [-441.35, 92.14], [-438.49, 87.52], [-432.86, 91.01]], top: -12.84 },
      { ring: [[-436.23, 95.31], [-437.56, 97.45], [-439.45, 96.28], [-445.01, 105.24], [-443.11, 106.42], [-445.63, 110.48], [-450.79, 107.28], [-441.39, 92.11]], top: -11.3 },
      { ring: [[-435.61, 111.06], [-445.01, 105.24], [-439.45, 96.28], [-430.05, 102.1]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-442.88, -3.82, 100.38, -442.24, -3.82, 100.78, -439.69, -6.8, 95.24],
        [-429.51, -6.34, 102.65, -429.02, -6.8, 101.86, -430.15, -6.34, 102.25],
        [-430.15, -6.34, 102.25, -429.02, -6.8, 101.86, -431.83, -6.34, 101.21],
        [-429.02, -6.8, 101.86, -439.69, -6.8, 95.24, -431.83, -6.34, 101.21],
        [-439.69, -6.8, 95.24, -442.24, -3.82, 100.78, -431.83, -6.34, 101.21],
        [-431.83, -6.34, 101.21, -442.24, -3.82, 100.78, -434.53, -3.82, 105.56],
        [-434.53, -3.82, 105.56, -442.24, -3.82, 100.78, -437.2, -6.34, 109.87],
        [-434.87, -6.34, 111.31, -435.51, -6.34, 110.91, -435.36, -6.8, 112.1],
        [-435.51, -6.34, 110.91, -437.2, -6.34, 109.87, -435.36, -6.8, 112.1],
        [-435.36, -6.8, 112.1, -437.2, -6.34, 109.87, -446.04, -6.8, 105.48],
        [-437.2, -6.34, 109.87, -442.24, -3.82, 100.78, -446.04, -6.8, 105.48],
        [-442.24, -3.82, 100.78, -442.88, -3.82, 100.38, -446.04, -6.8, 105.48]
      ]
    }],
    outline: [[-430.05, 102.1], [-437.56, 97.45], [-436.3, 95.42], [-435.79, 95.73], [-432.86, 91.01], [-438.49, 87.52], [-441.35, 92.14], [-441.39, 92.11], [-450.79, 107.28], [-445.63, 110.48], [-443.11, 106.42], [-435.61, 111.06]],
    doors: [
      { on: [[-450.79, 107.28], [-445.63, 110.48]], s: 3.04, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A flat-roofed workshop of 1940 (one storey, a tall one: top -14.15; batch 5 of 11/1746/1008, its two roof slabs one
    // outline). No photograph (Mapillary has none that shows it, a web search found nothing that fits): pale grey render,
    // a row of windows, two garage doors to the street are guessed.
    id: 'w124795058', name: 'the workshop at Mattastrasse 6b',
    exclude: [{ x: -378.8, z: 170, r: 3 }],
    floor: -22.01, storey: 2.65, base: -23.06, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 2, plinth: 0.35,
    winUpTo: -19.36,
    parts: [
      { ring: [[-381.92, 161.63], [-369.62, 169.11], [-375.33, 178.44], [-388.01, 170.66]], top: -14.12 }
    ],
    roofs: [],
    outline: [[-381.92, 161.63], [-369.62, 169.11], [-375.33, 178.44], [-388.01, 170.66]],
    cornice: { out: 0.3, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-369.62, 169.11], [-381.92, 161.63]], s: 3.6, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-369.62, 169.11], [-381.92, 161.63]], s: 10.8, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A flat-roofed garage of 2003 (top -19.2; batch 17 of 11/1746/1006). No photograph (Mapillary has none that shows it,
    // a web search found nothing that fits): white render and two grey doors are guessed.
    id: 'w124795007', name: 'the garage at Skistrasse 4.1',
    exclude: [{ x: -378, z: 312.3, r: 3 }],
    floor: -24.79, storey: 2.65, base: -25.84, colour: C.white, shutters: SHUTTERS.dark, bay: 2, plinth: 0.35,
    winUpTo: -22.14,
    parts: [
      { ring: [[-372.51, 311.6], [-375.15, 317.07], [-383.57, 313], [-380.93, 307.53]], top: -19.24 }
    ],
    roofs: [],
    outline: [[-372.51, 311.6], [-375.15, 317.07], [-383.57, 313], [-380.93, 307.53]],
    cornice: { out: 0.3, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-380.93, 307.53], [-383.57, 313]], s: 1.52, w: 2.44, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-380.93, 307.53], [-383.57, 313]], s: 4.56, w: 2.44, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // Haus Anita (two storeys and an attic) under a saddle roof (ridge -14.9, eaves -16.7; batch 18 of 11/1746/1006) and
    // its flat-roofed annex to the north that OpenStreetMap does not have (top -18.7; batch 14). No photograph (Mapillary
    // has none that shows it, a web search found nothing that fits) (a web search for the name found houses of the same
    // name elsewhere and nothing that fits this one): white render, brown shutters, larch boards on the top storey, a
    // timber balcony and a brown roof are guessed.
    id: 'w124794979', name: 'Haus Anita (Skistrasse 8)',
    exclude: [{ x: -359.5, z: 316.2, r: 3 }],
    floor: -24.78, storey: 2.71, base: -25.83, colour: C.white, shutters: SHUTTERS.brown, bay: 0.9, plinth: 0.35,
    timber: { from: -16.36, colour: C.larch },
    parts: [
      { ring: [[-353.87, 311.74], [-359.25, 323.52], [-365.24, 320.78], [-359.86, 309.01]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-366.56, -16.71, 321.27, -362.03, -14.87, 322.24, -360.35, -16.71, 307.68],
        [-362.03, -14.87, 322.24, -356.65, -14.87, 310.47, -360.35, -16.71, 307.68],
        [-360.35, -16.71, 307.68, -356.65, -14.87, 310.47, -356.23, -14.87, 309.56],
        [-356.23, -14.87, 309.56, -356.65, -14.87, 310.47, -352.54, -16.56, 311.25],
        [-356.65, -14.87, 310.47, -362.03, -14.87, 322.24, -352.54, -16.56, 311.25],
        [-352.54, -16.56, 311.25, -362.03, -14.87, 322.24, -358.76, -16.56, 324.84],
        [-358.76, -16.56, 324.84, -362.03, -14.87, 322.24, -362.45, -14.87, 323.15],
        [-362.03, -14.87, 322.24, -366.56, -16.71, 321.27, -362.45, -14.87, 323.15]
      ]
    }],
    outline: [[-353.87, 311.74], [-359.25, 323.52], [-365.24, 320.78], [-359.86, 309.01]],
    balconies: [
      { on: [[-365.24, 320.78], [-359.25, 323.52]], s0: 0.5, s1: 6, floors: [-22.07, -19.36], depth: 1.3, rail: 'timber' },
      { on: [[-359.25, 323.52], [-353.87, 311.74]], s0: 0.5, s1: 12.25, floors: [-22.07, -19.36], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-359.86, 309.01], [-365.24, 320.78]], s: 6.47, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-359.23, 313.94, -13.97]]
  },
  {
    // A long flat-roofed garage block of 1973 by the river path (top -18.5; batch 17 of 11/1746/1007). From the south-west
    // in 2013 (Mapillary 478546663390298, at the right edge, fairly sure): a long low white block, plain walls; the four
    // doors to the Skistrasse are guessed.
    id: 'w124794967', name: 'the garages at Skistrasse 3.2',
    exclude: [{ x: -347.2, z: 247.5, r: 3 }],
    floor: -24.09, storey: 2.67, base: -25.14, colour: C.white, shutters: SHUTTERS.dark, bay: 2, plinth: 0.35,
    winUpTo: -21.42,
    parts: [
      { ring: [[-349.91, 257.7], [-354.95, 254.67], [-344.57, 237.43], [-339.53, 240.47]], top: -18.45 }
    ],
    roofs: [],
    outline: [[-349.91, 257.7], [-354.95, 254.67], [-344.57, 237.43], [-339.53, 240.47]],
    cornice: { out: 0.3, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-344.57, 237.43], [-354.95, 254.67]], s: 2.52, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-344.57, 237.43], [-354.95, 254.67]], s: 7.55, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-344.57, 237.43], [-354.95, 254.67]], s: 12.58, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-344.57, 237.43], [-354.95, 254.67]], s: 17.61, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A flat-roofed garage of 1974 (top -16.1; batch 17 of 11/1746/1008). No photograph (Mapillary has none that shows it,
    // a web search found nothing that fits): white render and two grey doors are guessed.
    id: 'w1529537269', name: 'the garage at Mattastrasse 3b.1',
    exclude: [{ x: -343.7, z: 93.1, r: 3 }],
    floor: -21.72, storey: 2.66, base: -22.77, colour: C.white, shutters: SHUTTERS.dark, bay: 2, plinth: 0.35,
    winUpTo: -19.06,
    parts: [
      { ring: [[-337.56, 95.53], [-342.33, 99.36], [-345.77, 95.08], [-346.34, 95.54], [-349.07, 92.15], [-348.87, 90.32], [-344.54, 86.84]], top: -16.11 }
    ],
    roofs: [],
    outline: [[-337.56, 95.53], [-342.33, 99.36], [-345.77, 95.08], [-346.34, 95.54], [-349.07, 92.15], [-348.87, 90.32], [-344.54, 86.84]],
    cornice: { out: 0.3, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-345.77, 95.08], [-342.33, 99.36]], s: 1.37, w: 2.15, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-345.77, 95.08], [-342.33, 99.36]], s: 4.12, w: 2.15, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A flat-roofed block of flats of four storeys and a top floor (top -8.3; batch 20 of 11/1746/1006) with a stack of
    // balconies along its south side (the survey's strip, top -10.4). No photograph (Mapillary has none that shows it, a
    // web search found nothing that fits): broken white render, dark frames, light metal railings are guessed.
    id: 'w124794980', name: 'the house at Skistrasse 8b',
    exclude: [{ x: -343.1, z: 352.3, r: 3 }],
    floor: -23.45, storey: 2.96, base: -24.5, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-335.38, 355.76], [-336.85, 355.34], [-334.93, 348.53], [-338.97, 347.39], [-338.62, 346.17], [-342.21, 345.16], [-342.5, 346.19], [-346.82, 344.97], [-348.8, 352.02], [-350.22, 351.61], [-350.81, 353.7], [-346.3, 354.96], [-346.58, 355.96], [-340.62, 357.64], [-340.28, 356.58], [-335.95, 357.79]], top: -8.34 },
      { ring: [[-346.3, 354.96], [-350.81, 353.7], [-351.33, 355.56], [-337.09, 359.57], [-336.54, 357.63], [-340.28, 356.58], [-340.62, 357.64], [-346.58, 355.96]], top: -10.38, stack: true, rail: 'metal' }
    ],
    roofs: [],
    outline: [[-335.38, 355.76], [-336.85, 355.34], [-334.93, 348.53], [-338.97, 347.39], [-338.62, 346.17], [-342.21, 345.16], [-342.5, 346.19], [-346.82, 344.97], [-348.8, 352.02], [-350.22, 351.61], [-351.33, 355.56], [-337.09, 359.57], [-336.54, 357.63], [-335.95, 357.79]],
    cornice: { out: 0.35, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-336.85, 355.34], [-334.93, 348.53]], s: 3.54, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A small white house of three storeys under a saddle roof whose gable faces the bridge (ridge -10.9, eaves -13.1;
    // batch 1 of 11/1746/1008), the register's administration building. From the south-east and the north in 2013, 2014
    // and 2019 (Mapillary 755098891855933, 257049486104516, 315039000256609; sure): white render, red shutters, a dark
    // roof. The west side is guessed.
    id: 'w116881187', name: 'the house at Mattastrasse 8',
    exclude: [{ x: -338.5, z: 157.1, r: 3 }],
    floor: -22.4, storey: 2.92, base: -23.75, colour: C.white, shutters: SHUTTERS.red, bay: 0.85, plinth: 0.35,
    parts: [
      { ring: [[-333.01, 157.13], [-338.92, 151.66], [-344.08, 157.23], [-338.16, 162.7]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-341.61, -10.89, 154.57, -335.7, -10.89, 160.04, -332.3, -13.06, 157.1],
        [-332.3, -13.06, 157.1, -335.7, -10.89, 160.04, -335.33, -10.89, 160.38],
        [-335.33, -10.89, 160.38, -335.7, -10.89, 160.04, -338.14, -13.06, 163.41],
        [-335.7, -10.89, 160.04, -341.61, -10.89, 154.57, -338.14, -13.06, 163.41],
        [-338.14, -13.06, 163.41, -341.61, -10.89, 154.57, -344.78, -13.06, 157.26],
        [-344.78, -13.06, 157.26, -341.61, -10.89, 154.57, -341.98, -10.89, 154.23],
        [-341.98, -10.89, 154.23, -341.61, -10.89, 154.57, -338.95, -13.06, 150.95],
        [-341.61, -10.89, 154.57, -332.3, -13.06, 157.1, -338.95, -13.06, 150.95]
      ]
    }],
    outline: [[-333.01, 157.13], [-338.92, 151.66], [-344.08, 157.23], [-338.16, 162.7]],
    doors: [
      { on: [[-333.01, 157.13], [-338.92, 151.66]], s: 4.03, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-337.05, 157.57, -9.99]]
  },
  {
    // A flat-roofed garage block of 1977 (top -16.7; batch 13 of 11/1746/1008). No photograph (Mapillary has none that
    // shows it, a web search found nothing that fits): pale grey render and three grey doors are guessed.
    id: 'w1530254972', name: 'the garages at Mattastrasse 5.1',
    exclude: [{ x: -310, z: 130.4, r: 3 }],
    floor: -22.1, storey: 2.65, base: -23.15, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 2, plinth: 0.35,
    winUpTo: -19.45,
    parts: [
      { ring: [[-312.09, 137.37], [-315.66, 134.58], [-315.04, 133.79], [-317.72, 131.71], [-307.55, 123.44], [-302.42, 127.44], [-304.99, 130.73], [-305.49, 130.34], [-308.93, 134.74], [-309.62, 134.21]], top: -16.66 }
    ],
    roofs: [],
    outline: [[-312.09, 137.37], [-315.66, 134.58], [-315.04, 133.79], [-317.72, 131.71], [-307.55, 123.44], [-302.42, 127.44], [-304.99, 130.73], [-305.49, 130.34], [-308.93, 134.74], [-309.62, 134.21]],
    cornice: { out: 0.3, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-315.66, 134.58], [-312.09, 137.37]], s: 0.76, w: 0.91, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-315.66, 134.58], [-312.09, 137.37]], s: 2.27, w: 0.91, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-315.66, 134.58], [-312.09, 137.37]], s: 3.78, w: 0.91, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A house of three storeys under a saddle roof (ridge -13.6, eaves -15.0; batch 8 of 11/1746/1007), in the register
    // without an address. No photograph (Mapillary has none that shows it, a web search found nothing that fits): cream
    // render, green shutters, logs on the top storey, a timber balcony and a dark roof are guessed.
    id: 'w1530312553', name: 'the house south of Skistrasse 7',
    exclude: [{ x: -308, z: 226.5, r: 3 }],
    floor: -23.35, storey: 2.67, base: -24.4, colour: C.cream, shutters: SHUTTERS.green, bay: 0.9, plinth: 0.35,
    timber: { from: -18.01, colour: C.logs },
    parts: [
      { ring: [[-305.47, 232.32], [-300.26, 223.86], [-305.02, 220.93], [-311.35, 220.92], [-315.98, 228.43], [-312.6, 229.6], [-311.5, 228.6], [-308.5, 230.3], [-306.3, 231.9]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-303.19, -13.6, 221.76, -303.33, -13.6, 221.97, -299.91, -15.04, 223.78],
        [-305.26, -15.04, 232.45, -299.91, -15.04, 223.78, -305.47, -14.94, 232.32],
        [-299.91, -15.04, 223.78, -303.33, -13.6, 221.97, -305.47, -14.94, 232.32],
        [-305.47, -14.94, 232.32, -303.33, -13.6, 221.97, -308.58, -13.6, 230.5],
        [-316.19, -15.04, 228.31, -315.98, -14.99, 228.43, -311.49, -15.04, 220.67],
        [-304.95, -13.99, 220.68, -303.33, -13.6, 221.97, -303.19, -13.6, 221.76],
        [-303.33, -13.6, 221.97, -304.95, -13.99, 220.68, -308.58, -13.6, 230.5],
        [-308.58, -13.6, 230.5, -304.95, -13.99, 220.68, -311.5, -14.24, 228.79],
        [-312.49, -14.23, 230.48, -311.5, -14.24, 228.79, -315.98, -14.99, 228.43],
        [-315.98, -14.99, 228.43, -311.5, -14.24, 228.79, -311.49, -15.04, 220.67],
        [-311.5, -14.24, 228.79, -304.95, -13.99, 220.68, -311.49, -15.04, 220.67]
      ]
    }],
    outline: [[-305.47, 232.32], [-300.26, 223.86], [-305.02, 220.93], [-311.35, 220.92], [-315.98, 228.43], [-312.6, 229.6], [-311.5, 228.6], [-308.5, 230.3], [-306.3, 231.9]],
    balconies: [
      { on: [[-305.47, 232.32], [-300.26, 223.86]], s0: 0.5, s1: 9.25, floors: [-20.68, -18.01], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-305.47, 232.32], [-300.26, 223.86]], s: 4.97, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-305.84, 224.35, -12.7]]
  },
  {
    // A shed of 1979 under a saddle roof (ridge -15.1, eaves -17.1; batch 22 of 11/1746/1008). From the north-west in 2019
    // (Mapillary 178279497517932, its snowed-in roof and a wall of dark boards, fairly sure): dark boards over a rendered
    // foot; the doors are guessed.
    id: 'w126271030', name: 'the shed at Mattastrasse 5.2',
    exclude: [{ x: -288.5, z: 113.4, r: 3 }],
    floor: -22.75, storey: 2.84, base: -23.8, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -19.91, colour: C.barn },
    winUpTo: -19.91,
    parts: [
      { ring: [[-282.77, 111.88], [-287.88, 107.53], [-294.24, 114.99], [-289.13, 119.34]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-281.71, -16.74, 111.8, -285.28, -15.11, 109.74, -289.05, -16.74, 120.4],
        [-285.28, -15.11, 109.74, -291.64, -15.11, 117.2, -289.05, -16.74, 120.4],
        [-289.05, -16.74, 120.4, -291.64, -15.11, 117.2, -292.13, -15.11, 117.77],
        [-292.13, -15.11, 117.77, -291.64, -15.11, 117.2, -295.3, -17.07, 115.07],
        [-295.3, -17.07, 115.07, -291.64, -15.11, 117.2, -287.96, -17.07, 106.47],
        [-291.64, -15.11, 117.2, -285.28, -15.11, 109.74, -287.96, -17.07, 106.47],
        [-287.96, -17.07, 106.47, -285.28, -15.11, 109.74, -284.79, -15.11, 109.17],
        [-285.28, -15.11, 109.74, -281.71, -16.74, 111.8, -284.79, -15.11, 109.17]
      ]
    }],
    outline: [[-282.77, 111.88], [-287.88, 107.53], [-294.24, 114.99], [-289.13, 119.34]],
    doors: [
      { on: [[-289.13, 119.34], [-282.77, 111.88]], s: 4.9, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The block of flats Neutral on the Riedstrasse (five storeys, flat roof at -5.9) with its lower wing to the west (top
    // -14.1) and its garage to the south (top -17.3; OpenStreetMap's w1529537265 taken in), all three batch 3 of
    // 11/1746/1009. From the south-west in 2013, far off (Mapillary 371996017419977, 555637675413769; not sure which of
    // the blocks is this one): cream render, brown shutters, balconies with brown parapets on white slabs; a web search
    // for the name found houses of the same name elsewhere and nothing that fits this one. Mostly guessed.
    id: 'w124795054', name: 'the house Neutral (Riedstrasse 4)',
    exclude: [{ x: -288.4, z: 23.9, r: 3 }],
    floor: -22.76, storey: 2.76, base: -23.81, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1529537265'],
    parts: [
      { ring: [[-279.54, 33.82], [-287.24, 34.35], [-287.76, 26.67], [-280.06, 26.15]], top: -17.32 },
      { ring: [[-291.26, 19.51], [-291.63, 14], [-297.93, 14.43], [-297.36, 22.86], [-295.6, 22.74], [-295.8, 19.82]], top: -14.1 },
      { ring: [[-291.64, 13.94], [-291.26, 19.51], [-295.8, 19.82], [-295.43, 25.15], [-290.59, 24.82], [-290.45, 26.86], [-279.09, 26.08], [-279.97, 13.14]], top: -5.89 }
    ],
    roofs: [],
    outline: [[-291.64, 13.94], [-291.64, 14], [-297.93, 14.43], [-297.36, 22.86], [-295.6, 22.74], [-295.43, 25.15], [-290.59, 24.82], [-290.45, 26.86], [-287.76, 26.68], [-287.24, 34.35], [-279.54, 33.82], [-280.06, 26.15], [-279.09, 26.08], [-279.97, 13.14]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[-287.24, 34.35], [-279.54, 33.82]], s0: 0.5, s1: 7, floors: [-20], depth: 1.3, rail: 'timberWhite' },
      { on: [[-295.43, 25.15], [-290.59, 24.82]], s0: 0.5, s1: 4.25, floors: [-20, -17.24, -14.48, -11.72, -8.96], depth: 1.3, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[-291.63, 14], [-297.93, 14.43]], s: 3.16, w: 1.4, colour: [0.2, 0.2, 0.21] },
      { on: [[-279.54, 33.82], [-287.24, 34.35]], s: 3.85, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A narrow flat-roofed house of two storeys and a half (top -13.7; batch 10 of 11/1746/1010) behind the Talstrasse, in
    // the register without an address. From the south-west in 2021 (Mapillary 307651577828358, far off behind the blocks
    // on the street: not sure). Beige render, green shutters are guessed.
    id: 'w1529537274', name: 'the house at Talstrasse west of the Mittelstrasse',
    exclude: [{ x: -272.5, z: -46.3, r: 3 }],
    floor: -21.74, storey: 2.65, base: -22.79, colour: C.beige, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-268.69, -35.85], [-269.2, -44.09], [-268.74, -44.12], [-269.54, -57.01], [-276.6, -56.58], [-276.54, -55.58], [-275.73, -55.63], [-275.06, -44.78], [-275.87, -44.72], [-275.3, -35.44]], top: -13.69 }
    ],
    roofs: [],
    outline: [[-268.69, -35.85], [-269.2, -44.09], [-268.74, -44.12], [-269.54, -57.01], [-276.6, -56.58], [-276.54, -55.58], [-275.73, -55.63], [-275.06, -44.78], [-275.87, -44.72], [-275.3, -35.44]],
    cornice: { out: 0.4, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-269.54, -57.01], [-276.6, -56.58]], s: 3.54, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The Danielle's garage under a small saddle roof (ridge -15.4, eaves -16.9; batch 3 of 11/1747/1007). From the
    // north-west in 2015 (Mapillary 261537362419705, small and far: not sure). White render, a brown door are guessed.
    id: 'w124795005', name: 'the garage of the Danielle (Mattastrasse 14.1)',
    exclude: [{ x: -248.5, z: 211.9, r: 3 }],
    floor: -22.24, storey: 2.65, base: -23.29, colour: C.white, shutters: SHUTTERS.dark, bay: 2, plinth: 0.35,
    winUpTo: -19.59,
    parts: [
      { ring: [[-244.2, 210.68], [-250.98, 208.24], [-252.8, 213.29], [-246.03, 215.73]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-244.61, -15.45, 213.27, -245.08, -15.45, 213.11, -245.73, -16.86, 216.37],
        [-245.08, -15.45, 213.11, -251.85, -15.45, 210.66, -245.73, -16.86, 216.37],
        [-245.73, -16.86, 216.37, -251.85, -15.45, 210.66, -253.44, -16.86, 213.59],
        [-253.44, -16.86, 213.59, -251.85, -15.45, 210.66, -252.32, -15.45, 210.49],
        [-252.32, -15.45, 210.49, -251.85, -15.45, 210.66, -251.28, -16.9, 207.6],
        [-251.28, -16.9, 207.6, -251.85, -15.45, 210.66, -243.57, -16.9, 210.38],
        [-251.85, -15.45, 210.66, -245.08, -15.45, 213.11, -243.57, -16.9, 210.38],
        [-245.08, -15.45, 213.11, -244.61, -15.45, 213.27, -243.57, -16.9, 210.38]
      ]
    }],
    outline: [[-244.2, 210.68], [-250.98, 208.24], [-252.8, 213.29], [-246.03, 215.73]],
    doors: [
      { on: [[-244.2, 210.68], [-250.98, 208.24]], s: 1.8, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true }
    ]
  },
  {
    // A flat-roofed shed (top -17.0; batch 1 of 11/1747/1009), in the register without an address. No photograph
    // (Mapillary has none that shows it, a web search found nothing that fits): white render, a grey door are guessed.
    id: 'w1529537271', name: 'the shed north of the Mittelstrasse',
    exclude: [{ x: -238.1, z: -10.9, r: 3 }],
    floor: -23.32, storey: 3.03, base: -24.37, colour: C.white, shutters: SHUTTERS.dark, bay: 2, plinth: 0.35,
    winUpTo: -20.29,
    parts: [
      { ring: [[-241.33, -16.86], [-241.53, -16.85], [-240.63, -4.68], [-234.72, -5.12], [-235.35, -13.72], [-241.06, -13.3]], top: -16.96 }
    ],
    roofs: [],
    outline: [[-241.33, -16.86], [-241.53, -16.85], [-240.63, -4.68], [-234.72, -5.12], [-235.35, -13.72], [-241.06, -13.3]],
    cornice: { out: 0.3, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-240.63, -4.68], [-234.72, -5.12]], s: 1.48, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // An old stable of 1900 by the Riedstrasse under a flat roof (top -15.5; batch 7 of 11/1747/1009). From the east in
    // 2013 (Mapillary 747246599491039, far off: not sure). Dark boards over a rendered foot and a hay door are guessed.
    id: 'w124794996', name: 'the old stable at Riedstrasse 8.1',
    exclude: [{ x: -208.4, z: 18.2, r: 3 }],
    floor: -22.68, storey: 3.3, base: -23.73, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -19.38, colour: C.barn },
    winUpTo: -19.38,
    parts: [
      { ring: [[-210.32, 10.93], [-215.4, 15.27], [-206.54, 25.61], [-201.47, 21.26]], top: -15.54 }
    ],
    roofs: [],
    outline: [[-210.32, 10.93], [-215.4, 15.27], [-206.54, 25.61], [-201.47, 21.26]],
    cornice: { out: 0.5, thick: 0.25, colour: [0.11, 0.06, 0.032] },
    doors: [
      { on: [[-210.32, 10.93], [-215.4, 15.27]], s: 3.34, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-215.4, 15.27], [-206.54, 25.61]], s: 6.81, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of flats of 2006 (three storeys and an attic on the steep slope) under a saddle roof (ridge 29.0, eaves
    // 25.3; batch 0 of 11/1747/1005). No photograph (Mapillary has none that shows it, a web search found nothing that
    // fits): white render, dark frames, larch boards on its top storey and a timber balcony are guessed after the new
    // houses of the slope.
    id: 'w124794943', name: 'the house at Lärchenring 14a',
    exclude: [{ x: -147.7, z: 438.1, r: 3 }],
    floor: 14.04, storey: 2.83, base: 12.99, colour: C.white, shutters: SHUTTERS.dark, bay: 0.9, plinth: 0.35,
    timber: { from: 22.53, colour: C.freshLarch },
    parts: [
      { ring: [[-143.59, 443.72], [-143.46, 442.56], [-140.33, 439.89], [-142.04, 437.8], [-142.3, 434.38], [-145.85, 434.15], [-145.87, 432.68], [-150.46, 432.45], [-155.56, 434.65], [-155.61, 435.19], [-152.33, 441.58], [-152.43, 443.09]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-148.86, 29, 444.35, -148.78, 29, 443.35, -153.5, 26.96, 444.02],
        [-153.5, 26.96, 444.02, -148.78, 29, 443.35, -153.35, 26.94, 441.79],
        [-148.78, 29, 443.35, -147.88, 29.01, 432.58, -153.35, 26.94, 441.79],
        [-156.51, 25.27, 433.97, -156.63, 25.27, 435.4, -150.64, 27.75, 431.44],
        [-156.63, 25.27, 435.4, -153.35, 26.94, 441.79, -150.64, 27.75, 431.44],
        [-153.35, 26.94, 441.79, -147.88, 29.01, 432.58, -150.64, 27.75, 431.44],
        [-150.64, 27.75, 431.44, -147.88, 29.01, 432.58, -147.8, 29.01, 431.58],
        [-147.8, 29.01, 431.58, -147.88, 29.01, 432.58, -144.89, 28, 431.73],
        [-144.89, 28, 431.73, -147.88, 29.01, 432.58, -144.86, 27.95, 433.21],
        [-147.88, 29.01, 432.58, -148.78, 29, 443.35, -144.86, 27.95, 433.21],
        [-141.37, 26.75, 433.44, -144.86, 27.95, 433.21, -141.06, 26.53, 437.42],
        [-144.86, 27.95, 433.21, -148.78, 29, 443.35, -141.06, 26.53, 437.42],
        [-138.94, 25.72, 440.02, -141.06, 26.53, 437.42, -142.51, 26.86, 443.06],
        [-141.06, 26.53, 437.42, -148.78, 29, 443.35, -142.51, 26.86, 443.06],
        [-142.51, 26.86, 443.06, -148.78, 29, 443.35, -142.7, 26.88, 444.79],
        [-148.78, 29, 443.35, -148.86, 29, 444.35, -142.7, 26.88, 444.79]
      ]
    }],
    outline: [[-143.59, 443.72], [-143.46, 442.56], [-140.33, 439.89], [-142.04, 437.8], [-142.3, 434.38], [-145.85, 434.15], [-145.87, 432.68], [-150.46, 432.45], [-155.56, 434.65], [-155.61, 435.19], [-152.33, 441.58], [-152.43, 443.09]],
    balconies: [
      { on: [[-143.46, 442.56], [-140.33, 439.89]], s0: 0.5, s1: 3.5, floors: [22.53], depth: 1.4, rail: 'timberLight' },
      { on: [[-152.43, 443.09], [-143.59, 443.72]], s0: 1, s1: 7, floors: [25.36], depth: 1.4, rail: 'timberLight' }
    ],
    doors: [
      { on: [[-142.3, 434.38], [-145.85, 434.15]], s: 1.78, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-147.59, 439.95, 29.91]]
  },
  {
    // The house Saskia (two storeys and an attic over the slope) under two saddle roofs (ridges 5.8 and 5.0; batches 11
    // and 9 of 11/1747/1006). No photograph (Mapillary has none that shows it, a web search found nothing that fits) (a
    // web search for the name found houses of the same name elsewhere and nothing that fits this one): cream render, brown
    // shutters, larch boards on its top storey, timber balconies and a brown roof are guessed.
    id: 'w124795051', name: 'Saskia (Lärchenring 9)',
    exclude: [{ x: -131.2, z: 325.8, r: 3 }, { x: -127.2, z: 328.1, r: 3 }],
    floor: -5.55, storey: 3.11, base: -6.6, colour: C.cream, shutters: SHUTTERS.brown, bay: 0.9, plinth: 0.35,
    timber: { from: -2.44, colour: C.larch },
    parts: [
      { ring: [[-124.71, 321.7], [-127.84, 318.79], [-133.53, 324.41], [-135.26, 323.83], [-137.7, 330.43], [-130.3, 333.16]], roof: 0 },
      { ring: [[-124.76, 321.82], [-123.54, 323.01], [-125.18, 326.78], [-124.58, 327.46], [-127.63, 335.71], [-130.81, 334.53], [-128.85, 329.21]], roof: 1 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-128.85, 5.3, 329.21, -129.55, 5.3, 328.95, -130.3, 3.62, 333.16],
        [-129.55, 5.3, 328.95, -136.24, 5.3, 326.48, -130.3, 3.62, 333.16],
        [-130.57, 3.32, 333.86, -130.3, 3.62, 333.16, -138.66, 3.32, 330.87],
        [-130.3, 3.62, 333.16, -136.24, 5.3, 326.48, -138.66, 3.32, 330.87],
        [-138.66, 3.32, 330.87, -136.24, 5.3, 326.48, -136.94, 5.3, 326.22],
        [-133.96, 3.34, 322.37, -135.33, 3.34, 321.87, -134.32, 3.78, 323.35],
        [-135.33, 3.34, 321.87, -136.94, 5.3, 326.22, -134.32, 3.78, 323.35],
        [-136.94, 5.3, 326.22, -136.24, 5.3, 326.48, -134.32, 3.78, 323.35],
        [-134.32, 3.78, 323.35, -136.24, 5.3, 326.48, -133.73, 3.78, 323.56],
        [-136.24, 5.3, 326.48, -129.55, 5.3, 328.95, -133.73, 3.78, 323.56],
        [-123.89, 1.57, 321.63, -123.84, 1.51, 321.49, -126.06, 1.05, 319.5],
        [-123.84, 1.51, 321.49, -127.86, 0.62, 317.75, -126.06, 1.05, 319.5],
        [-126.06, 1.05, 319.5, -127.86, 0.62, 317.75, -126.32, 1.36, 320.21],
        [-127.86, 0.62, 317.75, -133.73, 3.78, 323.56, -126.32, 1.36, 320.21],
        [-124.76, 1.77, 321.82, -124.71, 1.72, 321.7, -125.75, 1.54, 320.85],
        [-124.71, 1.72, 321.7, -126.32, 1.36, 320.21, -125.75, 1.54, 320.85],
        [-126.32, 1.36, 320.21, -133.73, 3.78, 323.56, -125.75, 1.54, 320.85],
        [-133.73, 3.78, 323.56, -129.55, 5.3, 328.95, -125.75, 1.54, 320.85],
        [-125.75, 1.54, 320.85, -129.55, 5.3, 328.95, -128.85, 5.3, 329.21]
      ]
    }, {
      skin: 'brown',
      tris: [
        [-124.3, 3.75, 326.64, -125.93, 5.77, 331.13, -123.72, 3.93, 327.3],
        [-123.72, 3.93, 327.3, -125.93, 5.77, 331.13, -125.23, 5.77, 331.39],
        [-125.23, 5.77, 331.39, -125.93, 5.77, 331.13, -127.18, 3.58, 336.67],
        [-127.18, 3.58, 336.67, -125.93, 5.77, 331.13, -131.78, 3.58, 334.97],
        [-125.93, 5.77, 331.13, -129.12, 5.77, 329.95, -131.78, 3.58, 334.97],
        [-131.78, 3.58, 334.97, -129.12, 5.77, 329.95, -129.82, 5.77, 329.69],
        [-129.82, 5.77, 329.69, -129.12, 5.77, 329.95, -129.55, 5.44, 328.95],
        [-129.55, 5.44, 328.95, -129.12, 5.77, 329.95, -128.85, 5.44, 329.21],
        [-129.12, 5.77, 329.95, -125.93, 5.77, 331.13, -128.85, 5.44, 329.21],
        [-125.93, 5.77, 331.13, -124.3, 3.75, 326.64, -128.85, 5.44, 329.21],
        [-128.85, 5.44, 329.21, -124.3, 3.75, 326.64, -125.75, 1.67, 320.85],
        [-125.75, 1.67, 320.85, -124.3, 3.75, 326.64, -124.76, 1.91, 321.82],
        [-126.32, 1.5, 320.21, -124.71, 1.85, 321.7, -126.06, 1.18, 319.5],
        [-126.06, 1.18, 319.5, -124.71, 1.85, 321.7, -123.89, 1.7, 321.63],
        [-124.71, 1.85, 321.7, -124.76, 1.91, 321.82, -123.89, 1.7, 321.63],
        [-123.89, 1.7, 321.63, -124.76, 1.91, 321.82, -122.65, 2, 322.83],
        [-124.76, 1.91, 321.82, -124.3, 3.75, 326.64, -122.65, 2, 322.83]
      ]
    }],
    outline: [[-124.71, 321.7], [-127.84, 318.79], [-133.53, 324.41], [-135.26, 323.83], [-137.7, 330.43], [-130.3, 333.16], [-130.81, 334.53], [-127.63, 335.71], [-124.58, 327.46], [-125.18, 326.78], [-123.54, 323.01], [-124.76, 321.82]],
    balconies: [
      { on: [[-137.7, 330.43], [-130.3, 333.16]], s0: 0.5, s1: 7.25, floors: [0.67], depth: 1.3, rail: 'timber' },
      { on: [[-127.63, 335.71], [-124.58, 327.46]], s0: 0.5, s1: 8.25, floors: [0.67], depth: 1.3, rail: 'timber' },
      { on: [[-125.18, 326.78], [-123.54, 323.01]], s0: 1, s1: 3.5, floors: [-2.44], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-127.84, 318.79], [-133.53, 324.41]], s: 4, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-131.37, 327.32, 6.2]]
  },
  {
    // The house of flats of 1973 at Lärchenring 12 (three storeys) under a saddle roof (ridge 14.6, eaves 11.7; batch 15
    // of 11/1747/1006), beside the larger block. No photograph (Mapillary has none that shows it, a web search found
    // nothing that fits): white render, brown shutters, larch boards on its top storey, a timber balcony and a dark roof
    // are guessed.
    id: 'w1528682844', name: 'the house at Lärchenring 12',
    exclude: [{ x: -123.8, z: 382, r: 3 }],
    floor: 3.38, storey: 2.81, base: 2.33, colour: C.white, shutters: SHUTTERS.brown, bay: 0.9, plinth: 0.35,
    timber: { from: 9, colour: C.larch },
    parts: [
      { ring: [[-121.08, 383.12], [-119.6, 378.45], [-124.9, 376.76], [-127.94, 386.31], [-123.74, 387.64], [-122.4, 383.2]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-123.22, 14.6, 382.72, -126.47, 14.6, 381.69, -123.74, 12.35, 387.64],
        [-124.05, 11.88, 388.6, -123.74, 12.35, 387.64, -129.2, 11.88, 386.95],
        [-123.74, 12.35, 387.64, -126.47, 14.6, 381.69, -129.2, 11.88, 386.95],
        [-129.2, 11.88, 386.95, -126.47, 14.6, 381.69, -127.42, 14.6, 381.38],
        [-127.42, 14.6, 381.38, -126.47, 14.6, 381.69, -125.55, 11.71, 375.5],
        [-126.47, 14.6, 381.69, -123.22, 14.6, 382.72, -125.55, 11.71, 375.5],
        [-125.55, 11.71, 375.5, -123.22, 14.6, 382.72, -118.34, 11.71, 377.8],
        [-118.34, 11.71, 377.8, -123.22, 14.6, 382.72, -119.83, 14, 382.47],
        [-120.13, 14.47, 383.42, -119.83, 14, 382.47, -121.08, 14.47, 383.12],
        [-121.16, 14.6, 383.38, -121.08, 14.47, 383.12, -122.27, 14.6, 383.02],
        [-121.08, 14.47, 383.12, -119.83, 14, 382.47, -122.27, 14.6, 383.02],
        [-119.83, 14, 382.47, -123.22, 14.6, 382.72, -122.27, 14.6, 383.02],
        [-123.22, 14.6, 382.72, -123.74, 12.35, 387.64, -122.27, 14.6, 383.02]
      ]
    }],
    outline: [[-121.08, 383.12], [-119.6, 378.45], [-124.9, 376.76], [-127.94, 386.31], [-123.74, 387.64], [-122.4, 383.2]],
    balconies: [
      { on: [[-127.94, 386.31], [-123.74, 387.64]], s0: 0.5, s1: 3.75, floors: [9], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-119.6, 378.45], [-124.9, 376.76]], s: 2.78, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-125.5, 382.94, 15.5]]
  },
  {
    // The Mattaböckli, an old stable turned into a house (one storey over a stone foot, a loft) under a saddle roof (ridge
    // -10.7, eaves -12.7; batch 1 of 11/1747/1007). From the west in 2015 (Mapillary 485318966222944: a house of dark
    // boards on a stone foot with a lit window, right of the street: fairly sure). The doors are guessed.
    id: 'w124794965', name: 'Mattaböckli (Mattastrasse 20)',
    exclude: [{ x: -112.4, z: 204.5, r: 3 }],
    floor: -20.63, storey: 2.66, base: -21.68, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -17.97, colour: C.barn },
    winUpTo: -17.97,
    parts: [
      { ring: [[-107.24, 205.66], [-110.64, 199.55], [-117.68, 203.48], [-114.28, 209.58]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-113.9, -10.73, 201.37, -110.5, -10.73, 207.47, -105.88, -12.61, 206.04],
        [-105.88, -12.61, 206.04, -110.5, -10.73, 207.47, -110.01, -10.73, 208.34],
        [-110.01, -10.73, 208.34, -110.5, -10.73, 207.47, -114.67, -12.66, 210.94],
        [-110.5, -10.73, 207.47, -113.9, -10.73, 201.37, -114.67, -12.66, 210.94],
        [-114.67, -12.66, 210.94, -113.9, -10.73, 201.37, -119.05, -12.66, 203.1],
        [-119.05, -12.66, 203.1, -113.9, -10.73, 201.37, -114.38, -10.73, 200.5],
        [-114.38, -10.73, 200.5, -113.9, -10.73, 201.37, -110.26, -12.61, 198.19],
        [-113.9, -10.73, 201.37, -105.88, -12.61, 206.04, -110.26, -12.61, 198.19]
      ]
    }],
    outline: [[-107.24, 205.66], [-110.64, 199.55], [-117.68, 203.48], [-114.28, 209.58]],
    doors: [
      { on: [[-110.64, 199.55], [-117.68, 203.48]], s: 4.03, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The house Ruth (two storeys and an attic over the slope) under two saddle roofs (ridges 8.6 and 7.9; batches 12 and
    // 7 of 11/1747/1006). No photograph (Mapillary has none that shows it, a web search found nothing that fits) (a web
    // search for the name found houses of the same name elsewhere and nothing that fits this one): white render, green
    // shutters, dark logs on its top storey, timber balconies and a dark roof are guessed.
    id: 'w124795031', name: 'Ruth (Lärchenring 11)',
    exclude: [{ x: -106.9, z: 323.3, r: 3 }, { x: -101.5, z: 326.6, r: 3 }],
    floor: -4.3, storey: 2.65, base: -5.35, colour: C.white, shutters: SHUTTERS.green, bay: 0.9, plinth: 0.35,
    timber: { from: 1, colour: C.logs },
    parts: [
      { ring: [[-102.08, 321.12], [-109.94, 318.18], [-112.79, 325.79], [-104.93, 328.74]], roof: 0 },
      { ring: [[-101.99, 320.89], [-97.65, 322.51], [-101.13, 331.82], [-105.47, 330.19]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-113.76, 3.37, 326.23, -111.28, 5.73, 321.76, -111.99, 5.73, 321.5],
        [-111.99, 5.73, 321.5, -111.28, 5.73, 321.76, -110.38, 3.23, 317.21],
        [-110.38, 3.23, 317.21, -111.28, 5.73, 321.76, -102.28, 3.23, 320.24],
        [-111.28, 5.73, 321.76, -103.89, 5.73, 324.53, -102.28, 3.23, 320.24],
        [-100.31, 3.5, 321.51, -100.14, 3.23, 321.05, -101.99, 3.5, 320.89],
        [-100.14, 3.23, 321.05, -102.28, 3.23, 320.24, -101.99, 3.5, 320.89],
        [-101.99, 3.5, 320.89, -102.28, 3.23, 320.24, -102.08, 3.64, 321.12],
        [-102.28, 3.23, 320.24, -103.89, 5.73, 324.53, -102.08, 3.64, 321.12],
        [-102.44, 5.73, 325.07, -101.1, 3.64, 321.49, -103.42, 5.73, 324.71],
        [-101.1, 3.64, 321.49, -102.08, 3.64, 321.12, -103.42, 5.73, 324.71],
        [-102.08, 3.64, 321.12, -103.89, 5.73, 324.53, -103.42, 5.73, 324.71],
        [-103.42, 5.73, 324.71, -103.89, 5.73, 324.53, -104.93, 3.72, 328.74],
        [-103.89, 5.73, 324.53, -111.28, 5.73, 321.76, -104.93, 3.72, 328.74],
        [-111.28, 5.73, 321.76, -113.76, 3.37, 326.23, -104.93, 3.72, 328.74],
        [-104.93, 3.72, 328.74, -113.76, 3.37, 326.23, -105.19, 3.37, 329.44]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-104.11, 8.55, 325.13, -103.65, 8.55, 325.31, -103.89, 8.2, 324.53],
        [-103.89, 8.2, 324.53, -103.65, 8.55, 325.31, -103.42, 8.2, 324.71],
        [-103.42, 8.2, 324.71, -103.65, 8.55, 325.31, -102.44, 8.2, 325.07],
        [-103.65, 8.55, 325.31, -99.3, 8.55, 326.93, -102.44, 8.2, 325.07],
        [-102.08, 6.1, 321.12, -101.1, 6.1, 321.49, -101.99, 5.97, 320.89],
        [-101.99, 5.97, 320.89, -101.1, 6.1, 321.49, -100.31, 5.97, 321.51],
        [-101.1, 6.1, 321.49, -102.44, 8.2, 325.07, -100.31, 5.97, 321.51],
        [-102.44, 8.2, 325.07, -99.3, 8.55, 326.93, -100.31, 5.97, 321.51],
        [-100.14, 5.69, 321.05, -100.31, 5.97, 321.51, -97, 5.69, 322.22],
        [-100.31, 5.97, 321.51, -99.3, 8.55, 326.93, -97, 5.69, 322.22],
        [-97, 5.69, 322.22, -99.3, 8.55, 326.93, -98.83, 8.55, 327.11],
        [-98.83, 8.55, 327.11, -99.3, 8.55, 326.93, -100.84, 6.07, 332.46],
        [-99.3, 8.55, 326.93, -103.65, 8.55, 325.31, -100.84, 6.07, 332.46],
        [-100.84, 6.07, 332.46, -103.65, 8.55, 325.31, -106.12, 6.07, 330.48],
        [-103.65, 8.55, 325.31, -104.11, 8.55, 325.13, -106.12, 6.07, 330.48]
      ]
    }],
    outline: [[-102.08, 321.12], [-109.94, 318.18], [-112.79, 325.79], [-104.93, 328.74], [-105.47, 330.19], [-101.13, 331.82], [-97.65, 322.51], [-101.99, 320.89]],
    balconies: [
      { on: [[-112.79, 325.79], [-104.93, 328.74]], s0: 0.5, s1: 7.75, floors: [1], depth: 1.3, rail: 'timber' },
      { on: [[-105.47, 330.19], [-101.13, 331.82]], s0: 0.5, s1: 4, floors: [1, 3.65], depth: 1.3, rail: 'timber' },
      { on: [[-101.13, 331.82], [-97.65, 322.51]], s0: 0.5, s1: 9.25, floors: [1, 3.65], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-101.13, 331.82], [-97.65, 322.51]], s: 4.97, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-108.96, 323.59, 6.63]]
  },
  {
    // A small old stable (one storey and a loft) under a saddle roof (ridge -9.9, eaves -11.6; batch 5 of 11/1747/1007).
    // From the west in 2015 (Mapillary 485318966222944, behind the trees: not sure). Dark boards on a rendered foot and a
    // hay door are guessed.
    id: 'w124794985', name: 'the stable at Lärchenring 1',
    exclude: [{ x: -104.9, z: 217, r: 3 }],
    floor: -18.18, storey: 3.25, base: -19.23, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -14.93, colour: C.barn },
    winUpTo: -14.93,
    parts: [
      { ring: [[-100.1, 218.31], [-103.48, 212.29], [-109.77, 215.82], [-106.39, 221.85]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-110.45, -11.43, 215.63, -106.08, -9.92, 213.75, -106.32, -9.92, 213.31],
        [-106.32, -9.92, 213.31, -106.08, -9.92, 213.75, -103.29, -11.56, 211.61],
        [-103.29, -11.56, 211.61, -106.08, -9.92, 213.75, -99.42, -11.56, 218.5],
        [-106.08, -9.92, 213.75, -102.69, -9.92, 219.77, -99.42, -11.56, 218.5],
        [-99.42, -11.56, 218.5, -102.69, -9.92, 219.77, -102.45, -9.92, 220.21],
        [-102.45, -9.92, 220.21, -102.69, -9.92, 219.77, -106.58, -11.43, 222.53],
        [-102.69, -9.92, 219.77, -106.08, -9.92, 213.75, -106.58, -11.43, 222.53],
        [-106.08, -9.92, 213.75, -110.45, -11.43, 215.63, -106.58, -11.43, 222.53]
      ]
    }],
    outline: [[-100.1, 218.31], [-103.48, 212.29], [-109.77, 215.82], [-106.39, 221.85]],
    doors: [
      { on: [[-109.77, 215.82], [-106.39, 221.85]], s: 3.46, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-106.39, 221.85], [-100.1, 218.31]], s: 3.61, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of three storeys on the steep slope under a saddle roof with a small cross gable (ridge 14.9; batches 8 and
    // 16 of 11/1747/1006). No photograph (Mapillary has none that shows it, a web search found nothing that fits): broken
    // white render, brown shutters, larch boards on its top storey, timber balconies and a brown roof are guessed.
    id: 'w124795011', name: 'the house at Lärchenring 12b',
    exclude: [{ x: -86.4, z: 333.8, r: 3 }, { x: -84.7, z: 339.1, r: 3 }],
    floor: -1.14, storey: 3.13, base: -2.19, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 0.9, plinth: 0.35,
    timber: { from: 8.25, colour: C.larch },
    parts: [
      { ring: [[-88.8, 334.78], [-89.13, 333.37], [-83.64, 332.1], [-83.32, 333.48]], roof: 0 },
      { ring: [[-77.93, 344.85], [-80.54, 333.64], [-83.3, 331.93], [-91.41, 333.82], [-88.62, 345.78], [-83.38, 344.56], [-83.04, 346.04]], roof: 1 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-83.71, -0.13, 334.06, -86.43, 0.9, 332.75, -84.96, 0.58, 335.84],
        [-84.96, 0.58, 335.84, -86.43, 0.9, 332.75, -85.51, 0.9, 336.71],
        [-85.51, 0.9, 336.71, -86.43, 0.9, 332.75, -86.37, 0.58, 336.18],
        [-86.37, 0.58, 336.18, -86.43, 0.9, 332.75, -88.24, -0.13, 335.12],
        [-89.98, -0.8, 334.11, -89.65, -0.67, 334.3, -90.33, -0.79, 332.63],
        [-89.65, -0.67, 334.3, -88.24, -0.13, 335.12, -90.33, -0.79, 332.63],
        [-88.24, -0.13, 335.12, -86.43, 0.9, 332.75, -90.33, -0.79, 332.63],
        [-90.33, -0.79, 332.63, -86.43, 0.9, 332.75, -86.66, 0.9, 331.77],
        [-86.66, 0.9, 331.77, -86.43, 0.9, 332.75, -82.9, -0.79, 330.9],
        [-86.43, 0.9, 332.75, -83.71, -0.13, 334.06, -82.9, -0.79, 330.9],
        [-83.71, -0.13, 334.06, -82.77, -0.68, 332.68, -82.9, -0.79, 330.9],
        [-82.9, -0.79, 330.9, -82.77, -0.68, 332.68, -82.56, -0.79, 332.38]
      ]
    }, {
      skin: 'brown',
      tris: [
        [-83.32, 12.52, 333.48, -82.77, 12.21, 332.68, -83.64, 11.84, 332.1],
        [-88.8, 12.54, 334.78, -89.12, 11.84, 333.37, -89.65, 12.21, 334.3],
        [-89.65, 12.21, 334.3, -90.63, 13.46, 337.17, -88.24, 12.76, 335.12],
        [-88.24, 12.76, 335.12, -90.63, 13.46, 337.17, -86.37, 13.46, 336.18],
        [-90.63, 13.46, 337.17, -90.33, 14.04, 338.43, -86.37, 13.46, 336.18],
        [-82.77, 12.21, 332.68, -83.71, 12.76, 334.06, -80.28, 13.46, 334.76],
        [-83.71, 12.76, 334.06, -84.96, 13.46, 335.84, -80.28, 13.46, 334.76],
        [-80.28, 13.46, 334.76, -84.96, 13.46, 335.84, -79.56, 14.9, 337.86],
        [-84.96, 13.46, 335.84, -85.51, 13.78, 336.71, -79.56, 14.9, 337.86],
        [-79.56, 14.9, 337.86, -85.51, 13.78, 336.71, -88.01, 14.9, 339.83],
        [-85.51, 13.78, 336.71, -86.37, 13.46, 336.18, -88.01, 14.9, 339.83],
        [-86.37, 13.46, 336.18, -90.33, 14.04, 338.43, -88.01, 14.9, 339.83],
        [-88.01, 14.9, 339.83, -90.33, 14.04, 338.43, -89.48, 14.04, 342.11],
        [-89.48, 14.04, 342.11, -90.33, 14.04, 338.43, -90.23, 13.61, 343.28],
        [-90.23, 13.61, 343.28, -90.33, 14.04, 338.43, -91.53, 13.61, 337.71],
        [-90.33, 14.04, 338.43, -90.63, 13.46, 337.17, -91.53, 13.61, 337.71],
        [-91.53, 13.61, 337.71, -90.63, 13.46, 337.17, -91.6, 13.46, 337.39],
        [-90.63, 13.46, 337.17, -89.65, 12.21, 334.3, -91.6, 13.46, 337.39],
        [-91.6, 13.46, 337.39, -89.65, 12.21, 334.3, -92.61, 11.31, 333.07],
        [-89.65, 12.21, 334.3, -89.12, 11.84, 333.37, -92.61, 11.31, 333.07],
        [-92.61, 11.31, 333.07, -89.12, 11.84, 333.37, -83.12, 11.31, 330.86],
        [-89.12, 11.84, 333.37, -83.64, 11.84, 332.1, -83.12, 11.31, 330.86],
        [-83.64, 11.84, 332.1, -82.77, 12.21, 332.68, -83.12, 11.31, 330.86],
        [-83.12, 11.31, 330.86, -82.77, 12.21, 332.68, -79.66, 12.7, 333],
        [-82.77, 12.21, 332.68, -80.28, 13.46, 334.76, -79.66, 12.7, 333],
        [-79.66, 12.7, 333, -80.28, 13.46, 334.76, -79.31, 13.46, 334.53],
        [-79.31, 13.46, 334.53, -80.28, 13.46, 334.76, -78.58, 14.9, 337.63],
        [-80.28, 13.46, 334.76, -79.56, 14.9, 337.86, -78.58, 14.9, 337.63],
        [-78.58, 14.9, 337.63, -79.56, 14.9, 337.86, -77.86, 13.46, 340.73],
        [-79.56, 14.9, 337.86, -88.01, 14.9, 339.83, -77.86, 13.46, 340.73],
        [-83.79, 11.31, 347.24, -76.73, 11.31, 345.59, -84.13, 11.96, 345.76],
        [-76.73, 11.31, 345.59, -77.86, 13.46, 340.73, -84.13, 11.96, 345.76],
        [-77.86, 13.46, 340.73, -88.01, 14.9, 339.83, -84.13, 11.96, 345.76],
        [-89.37, 11.96, 346.98, -84.13, 11.96, 345.76, -90.16, 13.46, 343.59],
        [-84.13, 11.96, 345.76, -88.01, 14.9, 339.83, -90.16, 13.46, 343.59],
        [-88.01, 14.9, 339.83, -89.48, 14.04, 342.11, -90.16, 13.46, 343.59],
        [-89.48, 14.04, 342.11, -90.23, 13.61, 343.28, -90.16, 13.46, 343.59]
      ]
    }],
    outline: [[-77.93, 344.85], [-80.54, 333.64], [-83.3, 331.93], [-91.41, 333.82], [-88.62, 345.78], [-83.38, 344.56], [-83.04, 346.04]],
    balconies: [
      { on: [[-88.62, 345.78], [-83.38, 344.56]], s0: 0.5, s1: 4.25, floors: [8.25], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-83.04, 346.04], [-77.93, 344.85]], s: 2.62, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-84.51, 339.94, 15.8]]
  },
  {
    // The house at Mattastrasse 24 (two storeys and an attic) under a saddle roof (ridge -8.2, eaves -11.3; batch 2 of
    // 11/1748/1007). From the west in 2015 (Mapillary 900780014103671, far off: a pale ochre house with a brown roof, not
    // sure). Brown shutters, larch boards on its top storey and a timber balcony are guessed.
    id: 'w124874506', name: 'the house at Mattastrasse 24',
    exclude: [{ x: -82.1, z: 198.1, r: 3 }],
    floor: -18.95, storey: 2.65, base: -20, colour: C.cream, shutters: SHUTTERS.brown, bay: 0.9, plinth: 0.35,
    timber: { from: -13.65, colour: C.larch },
    parts: [
      { ring: [[-84.22, 204.85], [-89.04, 199.44], [-80.12, 191.47], [-75.29, 196.87]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-90.1, -11.27, 199.38, -83.41, -8.16, 194.41, -83.91, -8.16, 193.85],
        [-83.91, -8.16, 193.85, -83.41, -8.16, 194.41, -80.06, -10.73, 190.41],
        [-83.41, -8.16, 194.41, -78.59, -8.16, 199.82, -80.06, -10.73, 190.41],
        [-80.06, -10.73, 190.41, -78.59, -8.16, 199.82, -74.23, -10.73, 196.93],
        [-74.23, -10.73, 196.93, -78.59, -8.16, 199.82, -78.09, -8.16, 200.38],
        [-78.09, -8.16, 200.38, -78.59, -8.16, 199.82, -84.28, -11.27, 205.9],
        [-78.59, -8.16, 199.82, -83.41, -8.16, 194.41, -84.28, -11.27, 205.9],
        [-83.41, -8.16, 194.41, -90.1, -11.27, 199.38, -84.28, -11.27, 205.9]
      ]
    }],
    outline: [[-84.22, 204.85], [-89.04, 199.44], [-80.12, 191.47], [-75.29, 196.87]],
    balconies: [
      { on: [[-89.04, 199.44], [-84.22, 204.85]], s0: 0.5, s1: 6.5, floors: [-16.3, -13.65], depth: 1.3, rail: 'timber' },
      { on: [[-84.22, 204.85], [-75.29, 196.87]], s0: 1.25, s1: 11.25, floors: [-16.3], depth: 1.3, rail: 'timber' },
      { on: [[-84.22, 204.85], [-75.29, 196.87]], s0: 0.5, s1: 11.25, floors: [-13.65], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-80.12, 191.47], [-89.04, 199.44]], s: 5.98, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-82.54, 196.73, -7.26]]
  },
  {
    // The smaller house of Mattastrasse 24 (two storeys) under a saddle roof (ridge -10.6, eaves -12.2; batch 12 of
    // 11/1748/1007). No photograph (Mapillary has none that shows it, a web search found nothing that fits): white render,
    // brown shutters, larch boards in its gable and a brown roof are guessed.
    id: 'w1530312555', name: 'the annex of Mattastrasse 24',
    exclude: [{ x: -73.4, z: 193.9, r: 3 }],
    floor: -18.63, storey: 3.09, base: -19.68, colour: C.white, shutters: SHUTTERS.brown, bay: 0.9, plinth: 0.35,
    timber: { from: -12.16, colour: C.larch },
    parts: [
      { ring: [[-78.97, 192.09], [-77, 190.66], [-76.26, 191.67], [-72.34, 188.81], [-68, 194.76], [-73.89, 199.06]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-76.16, -11.88, 190.97, -70.04, -10.6, 191.97, -72.24, -11.88, 188.11],
        [-72.24, -11.88, 188.11, -70.04, -10.6, 191.97, -69.64, -10.6, 191.67],
        [-69.64, -10.6, 191.67, -70.04, -10.6, 191.97, -67.31, -12.24, 194.87],
        [-75.78, -10.98, 197.32, -74, -12.24, 199.76, -75.41, -10.96, 196.98],
        [-75.41, -10.96, 196.98, -74, -12.24, 199.76, -75.29, -10.96, 196.87],
        [-74, -12.24, 199.76, -67.31, -12.24, 194.87, -75.29, -10.96, 196.87],
        [-67.31, -12.24, 194.87, -70.04, -10.6, 191.97, -75.29, -10.96, 196.87],
        [-75.29, -10.96, 196.87, -70.04, -10.6, 191.97, -75.87, -10.6, 196.22],
        [-75.87, -10.6, 196.22, -70.04, -10.6, 191.97, -76.36, -10.81, 195.67],
        [-70.04, -10.6, 191.97, -76.16, -11.88, 190.97, -76.36, -10.81, 195.67],
        [-76.36, -10.81, 195.67, -76.16, -11.88, 190.97, -79.66, -12.24, 191.98],
        [-76.16, -11.88, 190.97, -76.9, -12.24, 189.96, -79.66, -12.24, 191.98]
      ]
    }],
    outline: [[-78.97, 192.09], [-77, 190.66], [-76.26, 191.67], [-72.34, 188.81], [-68, 194.76], [-73.89, 199.06]],
    doors: [
      { on: [[-72.34, 188.81], [-76.26, 191.67]], s: 2.43, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-72.35, 192.54, -9.7]]
  },
  {
    // The house Laresch of 1961 (two storeys and an attic, a third down the slope) under a saddle roof (ridge 10.8, eaves
    // 7.9; batch 2 of 11/1748/1006). No photograph (Mapillary has none that shows it, a web search found nothing that
    // fits) (a web search for the name found houses of the same name elsewhere and nothing that fits this one): white
    // render, green shutters, dark logs on its top storey, a timber balcony and a dark roof are guessed.
    id: 'w124794968', name: 'Laresch (Lärchenring 16)',
    exclude: [{ x: -67.5, z: 312.6, r: 3 }],
    floor: -3.17, storey: 2.75, base: -4.22, colour: C.white, shutters: SHUTTERS.green, bay: 0.9, plinth: 0.35,
    timber: { from: 5.08, colour: C.logs },
    parts: [
      { ring: [[-70.34, 319.93], [-62, 318.09], [-64.8, 305.42], [-73.14, 307.26]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-70.91, 8.19, 320.83, -71.74, 10.85, 313.6, -72.47, 10.85, 313.76],
        [-72.47, 10.85, 313.76, -71.74, 10.85, 313.6, -74.03, 7.87, 306.7],
        [-71.74, 10.85, 313.6, -63.4, 10.85, 311.75, -74.03, 7.87, 306.7],
        [-74.03, 7.87, 306.7, -63.4, 10.85, 311.75, -64.23, 7.87, 304.53],
        [-64.23, 7.87, 304.53, -63.4, 10.85, 311.75, -62.67, 10.85, 311.59],
        [-62.67, 10.85, 311.59, -63.4, 10.85, 311.75, -61.1, 8.19, 318.66],
        [-63.4, 10.85, 311.75, -71.74, 10.85, 313.6, -61.1, 8.19, 318.66],
        [-71.74, 10.85, 313.6, -70.91, 8.19, 320.83, -61.1, 8.19, 318.66]
      ]
    }],
    outline: [[-70.34, 319.93], [-62, 318.09], [-64.8, 305.42], [-73.14, 307.26]],
    balconies: [
      { on: [[-70.34, 319.93], [-62, 318.09]], s0: 0.5, s1: 8, floors: [5.08], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-73.14, 307.26], [-70.34, 319.93]], s: 6.49, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-68.85, 313.88, 11.75]]
  },
  {
    // The house of flats Abendsonne of 1958 (two storeys and an attic over a ground floor) under a saddle roof (ridge
    // -8.6, eaves -11.3; batch 15 of 11/1748/1007). From the west in 2015 (Mapillary 389541285401211, far off past the
    // s'Matta-Schlössli: not sure); a web search for the name found houses of the same name elsewhere and nothing that
    // fits this one. Pale yellow render, brown shutters, larch boards on its top storey and timber balconies are guessed.
    id: 'w124874498', name: 'Abendsonne (Mattastrasse 26)',
    exclude: [{ x: -63, z: 176, r: 3 }],
    floor: -20, storey: 2.88, base: -21.05, colour: C.paleYellow, shutters: SHUTTERS.brown, bay: 0.9, plinth: 0.35,
    timber: { from: -14.24, colour: C.larch },
    parts: [
      { ring: [[-61.05, 172.15], [-63.56, 170.02], [-69.37, 176.89], [-63.15, 182.16], [-56.62, 174.45], [-60.34, 171.31]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-55.57, -11.32, 174.36, -60.17, -8.63, 178.65, -59.6, -8.63, 179.13],
        [-59.6, -8.63, 179.13, -60.17, -8.63, 178.65, -63.06, -10.97, 183.22],
        [-60.17, -8.63, 178.65, -66.4, -8.63, 173.38, -63.06, -10.97, 183.22],
        [-63.06, -10.97, 183.22, -66.4, -8.63, 173.38, -70.43, -10.97, 176.98],
        [-70.43, -10.97, 176.98, -66.4, -8.63, 173.38, -66.97, -8.63, 172.89],
        [-66.97, -8.63, 172.89, -66.4, -8.63, 173.38, -63.64, -10.85, 168.96],
        [-63.64, -10.85, 168.96, -66.4, -8.63, 173.38, -61.13, -10.84, 171.09],
        [-66.4, -8.63, 173.38, -60.17, -8.63, 178.65, -61.13, -10.84, 171.09],
        [-60.17, -8.63, 178.65, -55.57, -11.32, 174.36, -61.13, -10.84, 171.09],
        [-61.13, -10.84, 171.09, -55.57, -11.32, 174.36, -60.42, -11.32, 170.26]
      ]
    }],
    outline: [[-61.05, 172.15], [-63.56, 170.02], [-69.37, 176.89], [-63.15, 182.16], [-56.62, 174.45], [-60.34, 171.31]],
    balconies: [
      { on: [[-69.37, 176.89], [-63.15, 182.16]], s0: 0.5, s1: 6, floors: [-17.12], depth: 1.3, rail: 'timber' },
      { on: [[-69.37, 176.89], [-63.15, 182.16]], s0: 0.5, s1: 7.5, floors: [-14.24], depth: 1.3, rail: 'timber' },
      { on: [[-63.15, 182.16], [-56.62, 174.45]], s0: 0.5, s1: 9.5, floors: [-14.24], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-63.56, 170.02], [-69.37, 176.89]], s: 4.5, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-61.6, 176.26, -7.73]]
  },
  {
    // The small house Amalie (two storeys) under a saddle roof (ridge -13.5, eaves -15.1; batch 6 of 11/1748/1008). No
    // photograph (Mapillary has none that shows it, a web search found nothing that fits) (a web search for the name found
    // houses of the same name elsewhere and nothing that fits this one): pale pink render, green shutters, logs in its
    // gable and a dark roof are guessed.
    id: 'w124874500', name: 'Amalie (Mattastrasse 26a)',
    exclude: [{ x: -49, z: 150.6, r: 3 }],
    floor: -20.91, storey: 2.81, base: -21.96, colour: C.palePink, shutters: SHUTTERS.green, bay: 0.9, plinth: 0.35,
    timber: { from: -14.99, colour: C.logs },
    parts: [
      { ring: [[-52.03, 154.06], [-53.98, 152.8], [-49.74, 146.26], [-44.09, 149.92], [-47.68, 155.47], [-50.35, 153.6], [-51.35, 153.05]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-47.68, -14.91, 155.47, -46.8, -13.48, 148.17, -50.39, -13.48, 153.72],
        [-50.39, -13.48, 153.72, -46.8, -13.48, 148.17, -51.39, -13.97, 153.07],
        [-52.31, -13.97, 154.48, -52.03, -13.97, 154.06, -54.67, -15.13, 152.95],
        [-52.03, -13.97, 154.06, -51.39, -13.97, 153.07, -54.67, -15.13, 152.95],
        [-54.67, -15.13, 152.95, -51.39, -13.97, 153.07, -49.89, -15.13, 145.57],
        [-51.39, -13.97, 153.07, -46.8, -13.48, 148.17, -49.89, -15.13, 145.57],
        [-49.89, -15.13, 145.57, -46.8, -13.48, 148.17, -46.53, -13.48, 147.75],
        [-46.53, -13.48, 147.75, -46.8, -13.48, 148.17, -43.4, -15.13, 149.78],
        [-46.8, -13.48, 148.17, -47.68, -14.91, 155.47, -43.4, -15.13, 149.78],
        [-47.68, -14.91, 155.47, -47.27, -15.13, 155.74, -43.4, -15.13, 149.78]
      ]
    }],
    outline: [[-52.03, 154.06], [-53.98, 152.8], [-49.74, 146.26], [-44.09, 149.92], [-47.68, 155.47], [-50.35, 153.6], [-51.35, 153.05]],
    doors: [
      { on: [[-49.74, 146.26], [-53.98, 152.8]], s: 3.9, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-48.28, 152.12, -12.58]]
  },
  {
    // The house of flats Nicolette of 1970 (two storeys and an attic over a ground floor down the slope) under a saddle
    // roof (ridge 2.6, eaves -0.4; batch 4 of 11/1748/1007). No photograph (Mapillary has none that shows it, a web search
    // found nothing that fits) (a web search for the name found houses of the same name elsewhere and nothing that fits
    // this one): light grey render, brown shutters, larch boards on its top storey, timber balconies and a brown roof are
    // guessed.
    id: 'w124795025', name: 'Nicolette (Lärchenring 20)',
    exclude: [{ x: -48.4, z: 260.5, r: 3 }],
    floor: -9.42, storey: 3.02, base: -10.47, colour: C.lightGrey, shutters: SHUTTERS.brown, bay: 0.9, plinth: 0.35,
    timber: { from: -3.38, colour: C.larch },
    parts: [
      { ring: [[-40.55, 258.04], [-47.26, 252.85], [-49.29, 255.46], [-50.52, 254.5], [-56.4, 262.1], [-48.46, 268.25]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-43.29, 2.58, 263.21, -44.08, 2.58, 262.6, -48.28, -0.36, 269.66],
        [-48.28, -0.36, 269.66, -44.08, 2.58, 262.6, -57.81, -0.36, 262.28],
        [-44.08, 2.58, 262.6, -52.03, 2.58, 256.45, -57.81, -0.36, 262.28],
        [-57.81, -0.36, 262.28, -52.03, 2.58, 256.45, -52.82, 2.58, 255.84],
        [-52.82, 2.58, 255.84, -52.03, 2.58, 256.45, -50.7, 1.15, 253.1],
        [-50.7, 1.15, 253.1, -52.03, 2.58, 256.45, -49.47, 1.15, 254.06],
        [-52.03, 2.58, 256.45, -44.08, 2.58, 262.6, -49.47, 1.15, 254.06],
        [-47.44, -0.21, 251.44, -49.47, 1.15, 254.06, -39.15, -0.21, 257.86],
        [-49.47, 1.15, 254.06, -44.08, 2.58, 262.6, -39.15, -0.21, 257.86],
        [-44.08, 2.58, 262.6, -43.29, 2.58, 263.21, -39.15, -0.21, 257.86]
      ]
    }],
    outline: [[-40.55, 258.04], [-47.26, 252.85], [-49.29, 255.46], [-50.52, 254.5], [-56.4, 262.1], [-48.46, 268.25]],
    balconies: [
      { on: [[-56.4, 262.1], [-48.46, 268.25]], s0: 0.5, s1: 8.5, floors: [-6.4], depth: 1.3, rail: 'timber' },
      { on: [[-56.4, 262.1], [-48.46, 268.25]], s0: 0.5, s1: 9.5, floors: [-3.38], depth: 1.3, rail: 'timber' },
      { on: [[-48.46, 268.25], [-40.55, 258.04]], s0: 0.5, s1: 5, floors: [-3.38], depth: 1.3, rail: 'timber' },
      { on: [[-48.46, 268.25], [-40.55, 258.04]], s0: 6, s1: 8.25, floors: [-0.36], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-50.52, 254.5], [-56.4, 262.1]], s: 4.8, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-46.07, 259.92, 3.48]]
  },
  {
    // The house tauna d'uolps (two storeys and an attic) under a saddle roof (ridge 10.2, eaves 6.8; batch 19 of
    // 11/1748/1007). No photograph (Mapillary has none that shows it, a web search found nothing that fits) (a web search
    // for the name found houses of the same name elsewhere and nothing that fits this one): white render, brown shutters,
    // dark logs on its top storey, timber balconies and a dark roof are guessed.
    id: 'w124794970', name: 'tauna d\'uolps (Lärchenring 22)',
    exclude: [{ x: -30, z: 275.2, r: 3 }],
    floor: -1.55, storey: 2.83, base: -2.6, colour: C.white, shutters: SHUTTERS.brown, bay: 0.9, plinth: 0.35,
    timber: { from: 4.11, colour: C.logs },
    parts: [
      { ring: [[-22.05, 274.91], [-29.94, 267.01], [-32.4, 269.48], [-31.98, 269.92], [-38.02, 275.94], [-30.56, 283.41]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-34.54, 10.15, 271.06, -33.83, 10.15, 271.77, -33.38, 9.39, 269.9],
        [-33.83, 10.15, 271.77, -26.38, 10.15, 279.23, -33.38, 9.39, 269.9],
        [-33.8, 9.39, 269.46, -33.38, 9.39, 269.9, -29.94, 6.85, 265.6],
        [-29.94, 6.85, 265.6, -33.38, 9.39, 269.9, -20.64, 6.85, 274.91],
        [-33.38, 9.39, 269.9, -26.38, 10.15, 279.23, -20.64, 6.85, 274.91],
        [-20.64, 6.85, 274.91, -26.38, 10.15, 279.23, -25.67, 10.15, 279.94],
        [-25.67, 10.15, 279.94, -26.38, 10.15, 279.23, -30.56, 7.39, 284.82],
        [-26.38, 10.15, 279.23, -33.83, 10.15, 271.77, -30.56, 7.39, 284.82],
        [-30.56, 7.39, 284.82, -33.83, 10.15, 271.77, -39.43, 7.39, 275.94],
        [-33.83, 10.15, 271.77, -34.54, 10.15, 271.06, -39.43, 7.39, 275.94]
      ]
    }],
    outline: [[-22.05, 274.91], [-29.94, 267.01], [-32.4, 269.48], [-31.98, 269.92], [-38.02, 275.94], [-30.56, 283.41]],
    balconies: [
      { on: [[-38.02, 275.94], [-30.56, 283.41]], s0: 0.5, s1: 6.25, floors: [1.28], depth: 1.3, rail: 'timber' },
      { on: [[-38.02, 275.94], [-30.56, 283.41]], s0: 0.5, s1: 10, floors: [4.11], depth: 1.3, rail: 'timber' },
      { on: [[-30.56, 283.41], [-22.05, 274.91]], s0: 0.5, s1: 11.5, floors: [4.11], depth: 1.3, rail: 'timber' },
      { on: [[-30.56, 283.41], [-22.05, 274.91]], s0: 4.25, s1: 7.5, floors: [6.94], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-29.94, 267.01], [-32.4, 269.48]], s: 1.74, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-32.07, 274.8, 11.05]]
  },
  {
    // The house Semada Casa (two storeys and an attic over the slope) under a flat saddle roof (ridge 0.9, eaves -1.0;
    // batch 13 of 11/1748/1007). No photograph (Mapillary has none that shows it, a web search found nothing that fits) (a
    // web search for the name found houses of the same name elsewhere and nothing that fits this one): cream render, green
    // shutters, larch boards on its top storey, timber balconies and a brown roof are guessed.
    id: 'w124795008', name: 'Semada Casa (Lärchenring 24)',
    exclude: [{ x: -27.9, z: 243.2, r: 3 }],
    floor: -9.26, storey: 2.69, base: -10.31, colour: C.cream, shutters: SHUTTERS.green, bay: 0.9, plinth: 0.35,
    timber: { from: -3.88, colour: C.larch },
    parts: [
      { ring: [[-21.53, 240.76], [-32.09, 237.85], [-34.28, 245.81], [-23.73, 248.72]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-20.92, -1.03, 240.41, -22.67, 0.9, 244.88, -22.19, 0.9, 245.01],
        [-22.19, 0.9, 245.01, -22.67, 0.9, 244.88, -23.38, -1.02, 249.34],
        [-22.67, 0.9, 244.88, -33.22, 0.9, 241.97, -23.38, -1.02, 249.34],
        [-23.38, -1.02, 249.34, -33.22, 0.9, 241.97, -34.9, -1.02, 246.16],
        [-34.9, -1.02, 246.16, -33.22, 0.9, 241.97, -33.71, 0.9, 241.84],
        [-33.71, 0.9, 241.84, -33.22, 0.9, 241.97, -32.44, -1.03, 237.23],
        [-33.22, 0.9, 241.97, -22.67, 0.9, 244.88, -32.44, -1.03, 237.23],
        [-22.67, 0.9, 244.88, -20.92, -1.03, 240.41, -32.44, -1.03, 237.23]
      ]
    }],
    outline: [[-21.53, 240.76], [-32.09, 237.85], [-34.28, 245.81], [-23.73, 248.72]],
    balconies: [
      { on: [[-34.28, 245.81], [-23.73, 248.72]], s0: 0.5, s1: 4.25, floors: [-3.88], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-32.09, 237.85], [-34.28, 245.81]], s: 4.13, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-25.98, 243.03, 1.8]]
  },
  {
    // The row Luegete at Lärchenring 17 (two storeys and an attic over the slope) under one long roof stepping down the
    // slope (ridge -1.3; batch 5 of 11/1748/1007, which holds all three houses of the row: OpenStreetMap's w1530312557 and
    // w1530312558 taken in). No photograph (Mapillary has none that shows it, a web search found nothing that fits) (a web
    // search for the name found houses of the same name elsewhere and nothing that fits this one): broken white render,
    // brown shutters, larch boards on its top storey, timber balconies and a brown roof are guessed.
    id: 'w124794949', name: 'Luegete (Lärchenring 17)',
    exclude: [{ x: -20.6, z: 183.2, r: 3 }],
    floor: -13.87, storey: 3.3, base: -14.92, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 0.9, plinth: 0.35,
    also: ['w1530312557', 'w1530312558'],
    timber: { from: -10.57, colour: C.larch },
    parts: [
      { ring: [[-21.32, 187.81], [-21.93, 188.52], [-27.86, 183.43], [-27.2, 182.66], [-32.39, 178.19], [-28.01, 173.08], [-22.74, 177.6], [-22.89, 177.77], [-14.2, 185.23], [-13.08, 183.92], [-8.96, 187.45], [-14.11, 193.46], [-16.23, 191.61], [-16.53, 191.95]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-33.8, -7.06, 178.3, -30.18, -5.47, 175.61, -30.94, -5.47, 174.96],
        [-30.94, -5.47, 174.96, -30.18, -5.47, 175.61, -28.11, -6.97, 171.67],
        [-22.89, -6.55, 177.77, -22.13, -6.55, 178.42, -22.74, -6.63, 177.6],
        [-22.13, -6.55, 178.42, -21.33, -6.97, 177.49, -22.74, -6.63, 177.6],
        [-22.74, -6.63, 177.6, -21.33, -6.97, 177.49, -23.56, -6.63, 176.89],
        [-21.33, -6.97, 177.49, -28.11, -6.97, 171.67, -23.56, -6.63, 176.89],
        [-28.11, -6.97, 171.67, -30.18, -5.47, 175.61, -23.56, -6.63, 176.89],
        [-23.56, -6.63, 176.89, -30.18, -5.47, 175.61, -25.74, -5.47, 179.42],
        [-25.74, -5.47, 179.42, -30.18, -5.47, 175.61, -27.95, -6.7, 182.01],
        [-30.18, -5.47, 175.61, -33.8, -7.06, 178.3, -27.95, -6.7, 182.01],
        [-27.2, -6.7, 182.66, -27.95, -6.7, 182.01, -27.85, -7.06, 183.42],
        [-27.95, -6.7, 182.01, -33.8, -7.06, 178.3, -27.85, -7.06, 183.42],
        [-19.92, -4.08, 190.35, -19.27, -3.63, 189.59, -21.22, -4.08, 189.23],
        [-19.27, -3.63, 189.59, -17.45, -2.38, 187.48, -21.22, -4.08, 189.23],
        [-21.83, -4.5, 189.93, -21.22, -4.08, 189.23, -29.27, -4.5, 183.54],
        [-29.27, -4.5, 183.54, -21.22, -4.08, 189.23, -27.95, -3.59, 182.01],
        [-27.95, -3.59, 182.01, -21.22, -4.08, 189.23, -26.2, -2.38, 179.97],
        [-21.22, -4.08, 189.23, -17.45, -2.38, 187.48, -26.2, -2.38, 179.97],
        [-17.45, -2.38, 187.48, -14.95, -4.23, 184.57, -26.2, -2.38, 179.97],
        [-26.2, -2.38, 179.97, -14.95, -4.23, 184.57, -23.56, -4.34, 176.89],
        [-23.56, -4.34, 176.89, -14.95, -4.23, 184.57, -23.06, -4.71, 176.3],
        [-23.06, -4.71, 176.3, -14.95, -4.23, 184.57, -13.55, -4.71, 184.47],
        [-14.95, -4.23, 184.57, -14.85, -4.23, 184.66, -13.55, -4.71, 184.47],
        [-14.85, -4.23, 184.66, -14.2, -4.23, 185.23, -13.55, -4.71, 184.47],
        [-17.45, -2.38, 187.48, -10.95, -1.26, 189.77, -15.83, -1.26, 185.58],
        [-15.83, -1.26, 185.58, -10.95, -1.26, 189.77, -14.95, -2.06, 184.57],
        [-13.18, -3.69, 182.51, -14.95, -2.06, 184.57, -7.55, -3.69, 187.35],
        [-14.95, -2.06, 184.57, -10.95, -1.26, 189.77, -7.55, -3.69, 187.35],
        [-7.55, -3.69, 187.35, -10.95, -1.26, 189.77, -10.19, -1.26, 190.42],
        [-10.19, -1.26, 190.42, -10.95, -1.26, 189.77, -14.01, -3.89, 194.87],
        [-14.01, -3.89, 194.87, -10.95, -1.26, 189.77, -16.13, -3.88, 193.02],
        [-10.95, -1.26, 189.77, -17.45, -2.38, 187.48, -16.13, -3.88, 193.02],
        [-17.45, -2.38, 187.48, -19.27, -3.63, 189.59, -16.13, -3.88, 193.02],
        [-19.27, -3.63, 189.59, -19.92, -4.08, 190.35, -16.13, -3.88, 193.02],
        [-16.13, -3.88, 193.02, -19.92, -4.08, 190.35, -16.42, -4.09, 193.37]
      ]
    }],
    steps: [
      [-17.45, -2.38, 187.48, -15.83, -1.26, 185.58, -14.96, -4.23, 184.57],
      [-23.56, -6.63, 176.89, -25.74, -5.47, 179.42, -23.56, -4.34, 176.89],
      [-23.56, -4.34, 176.89, -25.74, -5.47, 179.42, -26.2, -2.38, 179.97],
      [-26.2, -2.38, 179.97, -25.74, -5.47, 179.42, -27.95, -3.59, 182.01],
      [-25.74, -5.47, 179.42, -27.95, -6.7, 182.01, -27.95, -3.59, 182.01],
      [-14.96, -4.23, 184.57, -15.83, -1.26, 185.58, -14.96, -2.06, 184.57]
    ],
    outline: [[-21.32, 187.81], [-21.93, 188.52], [-27.86, 183.43], [-27.2, 182.66], [-32.39, 178.19], [-28.01, 173.08], [-22.74, 177.6], [-22.89, 177.77], [-14.2, 185.23], [-13.08, 183.92], [-8.96, 187.45], [-14.11, 193.46], [-16.23, 191.61], [-16.53, 191.95]],
    balconies: [
      { on: [[-14.11, 193.46], [-8.96, 187.45]], s0: 0.5, s1: 4.75, floors: [-7.27], depth: 1.3, rail: 'timber' },
      { on: [[-32.39, 178.19], [-27.2, 182.66]], s0: 0.5, s1: 6.25, floors: [-10.57], depth: 1.3, rail: 'timber' },
      { on: [[-27.86, 183.43], [-21.93, 188.52]], s0: 0.5, s1: 7.25, floors: [-7.27], depth: 1.3, rail: 'timber' },
      { on: [[-21.32, 187.81], [-16.53, 191.95]], s0: 0.5, s1: 5.75, floors: [-7.27], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-14.11, 193.46], [-8.96, 187.45]], s: 3.96, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-14.44, 187.96, -0.36]]
  },
  {
    // The house of 1960 at Mattastrasse 28 (two storeys and an attic) under a saddle roof (ridge -8.2, eaves -11.4;
    // batches 7 and 18 of 11/1748/1008), and its lower wing to the north (OpenStreetMap's w1530312556, in no other module,
    // taken in). No photograph (Mapillary has none that shows it, a web search found nothing that fits): cream render,
    // green shutters, dark logs on its top storey, a timber balcony and a dark roof are guessed.
    id: 'w124874510', name: 'the house at Mattastrasse 28',
    exclude: [{ x: -22.4, z: 141.9, r: 3 }, { x: -23, z: 147.9, r: 3 }],
    floor: -19.52, storey: 2.7, base: -20.57, colour: C.cream, shutters: SHUTTERS.green, bay: 0.9, plinth: 0.35,
    also: ['w1530312556'],
    timber: { from: -14.12, colour: C.logs },
    parts: [
      { ring: [[-29.49, 150.69], [-24.55, 144.52], [-26.71, 142.78], [-26.56, 142.59], [-26.64, 142.52], [-23.98, 139.19], [-23.89, 139.26], [-23.74, 139.06], [-17.68, 143.91], [-19.14, 145.5], [-16.54, 147.61], [-23.11, 155.8]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-18.52, -10.09, 146.01, -18.05, -10.43, 145.42, -19.14, -10.1, 145.5],
        [-19.14, -10.1, 145.5, -18.05, -10.43, 145.42, -17.68, -11.07, 143.91],
        [-18.05, -10.43, 145.42, -16.7, -11.41, 143.74, -17.68, -11.07, 143.91],
        [-25.4, -9.92, 140.98, -25.32, -9.92, 141.04, -23.89, -10.96, 139.26],
        [-23.89, -10.96, 139.26, -25.32, -9.92, 141.04, -22.31, -10.96, 140.53],
        [-19.54, -9.92, 145.68, -18.11, -10.96, 143.89, -23.74, -9.92, 142.31],
        [-18.11, -10.96, 143.89, -22.31, -10.96, 140.53, -23.74, -9.92, 142.31],
        [-22.31, -10.96, 140.53, -25.32, -9.92, 141.04, -23.74, -9.92, 142.31],
        [-23.74, -9.92, 142.31, -25.32, -9.92, 141.04, -24.98, -10.92, 143.85],
        [-24.98, -10.92, 143.85, -25.32, -9.92, 141.04, -26.56, -10.92, 142.59],
        [-25.32, -9.92, 141.04, -25.4, -9.92, 140.98, -26.56, -10.92, 142.59],
        [-24.55, -11.05, 144.52, -25.13, -11.05, 144.05, -25.02, -11.43, 145.1],
        [-25.13, -11.05, 144.05, -26.71, -11.05, 142.78, -25.02, -11.43, 145.1],
        [-25.02, -11.43, 145.1, -26.71, -11.05, 142.78, -28.05, -11.43, 142.68],
        [-26.71, -11.05, 142.78, -26.56, -10.92, 142.59, -28.05, -11.43, 142.68],
        [-28.05, -11.43, 142.68, -26.56, -10.92, 142.59, -26.18, -9.92, 140.35],
        [-26.56, -10.92, 142.59, -25.4, -9.92, 140.98, -26.18, -9.92, 140.35],
        [-25.4, -9.92, 140.98, -23.89, -10.96, 139.26, -26.18, -9.92, 140.35],
        [-26.18, -9.92, 140.35, -23.89, -10.96, 139.26, -24.13, -11.41, 137.79],
        [-23.89, -10.96, 139.26, -23.74, -11.07, 139.06, -24.13, -11.41, 137.79],
        [-24.13, -11.41, 137.79, -23.74, -11.07, 139.06, -21.69, -11.41, 139.74],
        [-23.74, -11.07, 139.06, -22.16, -11.07, 140.33, -21.69, -11.41, 139.74],
        [-22.16, -11.07, 140.33, -17.68, -11.07, 143.91, -21.69, -11.41, 139.74],
        [-17.68, -11.07, 143.91, -16.7, -11.41, 143.74, -21.69, -11.41, 139.74],
        [-26.71, -11.04, 142.78, -25.13, -11.04, 144.05, -26.56, -10.91, 142.59],
        [-26.56, -10.91, 142.59, -25.13, -11.04, 144.05, -24.98, -10.91, 143.85],
        [-16.7, -11.4, 143.74, -18.05, -10.42, 145.42, -16.59, -11.4, 143.83],
        [-26.11, -8.19, 145.26, -25.52, -8.19, 145.73, -25.13, -8.9, 144.05],
        [-23.74, -9.91, 142.31, -25.13, -8.9, 144.05, -19.54, -9.91, 145.68],
        [-25.13, -8.9, 144.05, -25.52, -8.19, 145.73, -19.54, -9.91, 145.68],
        [-25.52, -8.19, 145.73, -19.14, -8.19, 150.85, -19.54, -9.91, 145.68],
        [-23.74, -11.06, 139.06, -23.89, -10.95, 139.26, -22.16, -11.06, 140.33],
        [-23.89, -10.95, 139.26, -22.31, -10.95, 140.53, -22.16, -11.06, 140.33],
        [-22.31, -10.95, 140.53, -18.11, -10.95, 143.89, -22.16, -11.06, 140.33],
        [-22.16, -11.06, 140.33, -18.11, -10.95, 143.89, -17.68, -11.06, 143.91],
        [-17.68, -11.06, 143.91, -18.11, -10.95, 143.89, -19.14, -10.08, 145.5],
        [-18.11, -10.95, 143.89, -19.54, -9.91, 145.68, -19.14, -10.08, 145.5],
        [-19.14, -10.08, 145.5, -19.54, -9.91, 145.68, -18.52, -10.08, 146.01],
        [-19.54, -9.91, 145.68, -19.14, -8.19, 150.85, -18.52, -10.08, 146.01],
        [-18.05, -10.42, 145.42, -18.52, -10.08, 146.01, -15.49, -10.41, 147.49],
        [-18.52, -10.08, 146.01, -19.14, -8.19, 150.85, -15.49, -10.41, 147.49],
        [-15.49, -10.41, 147.49, -19.14, -8.19, 150.85, -18.55, -8.19, 151.32],
        [-18.55, -8.19, 151.32, -19.14, -8.19, 150.85, -22.99, -11.31, 156.86],
        [-19.14, -8.19, 150.85, -25.52, -8.19, 145.73, -22.99, -11.31, 156.86],
        [-22.99, -11.31, 156.86, -25.52, -8.19, 145.73, -30.55, -11.31, 150.81],
        [-25.52, -8.19, 145.73, -26.11, -8.19, 145.26, -30.55, -11.31, 150.81]
      ]
    }],
    steps: [
      [-25.13, -11.04, 144.05, -25.13, -8.9, 144.05, -24.98, -10.91, 143.85],
      [-25.13, -8.9, 144.05, -23.74, -9.91, 142.31, -24.98, -10.91, 143.85]
    ],
    outline: [[-29.49, 150.69], [-24.55, 144.52], [-26.71, 142.78], [-26.56, 142.59], [-26.64, 142.52], [-23.98, 139.19], [-23.89, 139.26], [-23.74, 139.06], [-17.68, 143.91], [-19.14, 145.5], [-16.54, 147.61], [-23.11, 155.8]],
    balconies: [
      { on: [[-23.11, 155.8], [-16.54, 147.61]], s0: 0.5, s1: 9.75, floors: [-14.12], depth: 1.3, rail: 'timber' },
      { on: [[-23.11, 155.8], [-16.54, 147.61]], s0: 4.75, s1: 8, floors: [-11.42], depth: 1.3, rail: 'timber' },
      { on: [[-29.49, 150.69], [-23.11, 155.8]], s0: 0.5, s1: 7.5, floors: [-16.82, -14.12], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-24.55, 144.52], [-29.49, 150.69]], s: 3.95, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-24.03, 148.08, -7.29]]
  },
  {
    // The house of flats Mattabörtji of 1971 (three storeys and an attic) under saddle roofs stepping down the slope
    // (ridge 2.6; batches 25, 13 and 11 of 11/1748/1008; the shed at its east corner, OpenStreetMap's w1528681118, taken
    // in). No photograph (Mapillary has none that shows it, a web search found nothing that fits) (a web search for the
    // name found houses of the same name elsewhere and nothing that fits this one): white render, brown shutters, larch
    // boards on its top storey, timber balconies and a brown roof are guessed.
    id: 'w124795022', name: 'Mattabörtji (Föhrenweg 1)',
    exclude: [{ x: 63.7, z: 134.7, r: 3 }, { x: 60.2, z: 132.1, r: 3 }, { x: 64.8, z: 126.1, r: 3 }],
    floor: -11.71, storey: 2.68, base: -12.76, colour: C.white, shutters: SHUTTERS.brown, bay: 0.9, plinth: 0.35,
    also: ['w1528681118'],
    timber: { from: -9.03, colour: C.larch },
    parts: [
      { ring: [[54.45, 133.42], [64.97, 123.06], [68.71, 126.84], [66.32, 129.21], [69.3, 132.22], [61.07, 140.35], [58.02, 137.27], [58.14, 137.15]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [62.14, 2.57, 133.2, 65.19, 2.57, 136.28, 70.36, -0.16, 132.23],
        [70.36, -0.16, 132.23, 65.19, 2.57, 136.28, 65.72, 2.57, 136.81],
        [65.72, 2.57, 136.81, 65.19, 2.57, 136.28, 61.06, 0.26, 141.41],
        [65.19, 2.57, 136.28, 62.14, 2.57, 133.2, 61.06, 0.26, 141.41],
        [61.06, 0.26, 141.41, 62.14, 2.57, 133.2, 56.96, 0.26, 137.27],
        [56.96, 0.26, 137.27, 62.14, 2.57, 133.2, 61.62, 2.57, 132.66],
        [61.62, 2.57, 132.66, 62.14, 2.57, 133.2, 66.25, -0.16, 128.08],
        [62.14, 2.57, 133.2, 70.36, -0.16, 132.23, 66.25, -0.16, 128.08],
        [65.17, -2.45, 130.2, 58.59, -0.97, 129.33, 62.28, -0.97, 133.06],
        [62.28, -0.97, 133.06, 58.59, -0.97, 129.33, 58.14, -2.68, 137.15],
        [60.38, -2.73, 139.65, 58.02, -2.73, 137.27, 59.78, -2.98, 140.24],
        [59.78, -2.98, 140.24, 58.02, -2.73, 137.27, 53.04, -2.98, 133.41],
        [58.02, -2.73, 137.27, 58.14, -2.68, 137.15, 53.04, -2.98, 133.41],
        [58.14, -2.68, 137.15, 58.59, -0.97, 129.33, 53.04, -2.98, 133.41],
        [53.04, -2.98, 133.41, 58.59, -0.97, 129.33, 57.89, -0.97, 128.62],
        [57.89, -0.97, 128.62, 58.59, -0.97, 129.33, 62.56, -3.37, 124],
        [58.59, -0.97, 129.33, 65.17, -2.45, 130.2, 62.56, -3.37, 124],
        [65.17, -2.45, 130.2, 66.25, -3.01, 129.14, 62.56, -3.37, 124],
        [62.56, -3.37, 124, 66.25, -3.01, 129.14, 67.31, -3.37, 128.81],
        [67.31, -3.37, 128.81, 66.25, -3.01, 129.14, 66.61, -3.01, 129.5],
        [64.83, -4.91, 129.85, 65.17, -4.91, 130.2, 65.9, -5.24, 128.8],
        [65.17, -4.91, 130.2, 66.25, -5.25, 129.14, 65.9, -5.24, 128.8],
        [60.32, -4.55, 127.62, 62.55, -5.24, 125.41, 59.81, -4.55, 127.1],
        [59.81, -4.55, 127.1, 62.55, -5.24, 125.41, 64.97, -6.15, 121.99],
        [62.55, -5.24, 125.41, 62.57, -5.24, 125.43, 64.97, -6.15, 121.99],
        [62.57, -5.24, 125.43, 65.9, -5.24, 128.8, 64.97, -6.15, 121.99],
        [64.97, -6.15, 121.99, 65.9, -5.24, 128.8, 69.77, -6.15, 126.84],
        [65.9, -5.24, 128.8, 66.25, -5.25, 129.14, 69.77, -6.15, 126.84],
        [66.85, -5.25, 129.74, 69.77, -6.15, 126.84, 66.32, -5.25, 129.21],
        [69.77, -6.15, 126.84, 66.25, -5.25, 129.14, 66.32, -5.25, 129.21]
      ]
    }],
    steps: [
      [65.17, -1.12, 130.2, 66.25, -1.68, 129.14, 65.17, -3.58, 130.2],
      [65.17, -3.58, 130.2, 66.25, -1.68, 129.14, 66.25, -3.92, 129.14],
      [66.25, -1.68, 129.14, 65.17, -1.12, 130.2, 66.25, 0.16, 129.14],
      [66.25, 0.16, 129.14, 65.17, -1.12, 130.2, 62.14, 2.57, 133.2],
      [65.17, -1.12, 130.2, 62.28, 0.36, 133.06, 62.14, 2.57, 133.2],
      [62.14, 2.57, 133.2, 62.28, 0.36, 133.06, 58.02, 0.52, 137.27],
      [62.28, 0.36, 133.06, 58.14, -1.35, 137.15, 58.02, 0.52, 137.27],
      [62.55, -3, 125.41, 65.9, -3, 128.8, 62.57, -5.24, 125.43],
      [62.57, -5.24, 125.43, 65.9, -3, 128.8, 65.89, -5.24, 128.8],
      [65.89, -5.24, 128.8, 65.9, -3, 128.8, 64.83, -4.91, 129.85],
      [65.9, -3, 128.8, 64.83, -2.46, 129.85, 64.83, -4.91, 129.85],
      [64.83, -4.91, 129.85, 64.83, -2.46, 129.85, 65.17, -4.91, 130.2],
      [64.83, -2.46, 129.85, 65.17, -2.45, 130.2, 65.17, -4.91, 130.2]
    ],
    outline: [[54.45, 133.42], [64.97, 123.06], [68.71, 126.84], [66.32, 129.21], [69.3, 132.22], [61.07, 140.35], [58.02, 137.27], [58.14, 137.15]],
    balconies: [
      { on: [[58.02, 137.27], [61.07, 140.35]], s0: 0.5, s1: 3.75, floors: [-6.35, -3.67], depth: 1.3, rail: 'timber' },
      { on: [[61.07, 140.35], [69.3, 132.22]], s0: 0.5, s1: 10.5, floors: [-6.35], depth: 1.3, rail: 'timber' },
      { on: [[61.07, 140.35], [69.3, 132.22]], s0: 0.5, s1: 11, floors: [-3.67], depth: 1.3, rail: 'timber' },
      { on: [[61.07, 140.35], [69.3, 132.22]], s0: 2.75, s1: 8.25, floors: [-0.99], depth: 1.3, rail: 'timber' },
      { on: [[54.45, 133.42], [58.14, 137.15]], s0: 0.5, s1: 4.5, floors: [-6.35], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[61.07, 140.35], [69.3, 132.22]], s: 5.78, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[64.93, 134.72, 3.47]]
  },
  {
    // The Haus Notar Engi on the Guggerbachstrasse, the eastern half of the pair with the Jenny house (four storeys under
    // a saddle roof; batch 4 of 11/1745/1008), which no module took and stood as a generic house. From the south-east in
    // 2014 (Mapillary 477041876969977, 317888616593704; its name on the wall: sure): salmon render over a dark red plinth,
    // plain windows, a dark timber balcony over the entrance with its stair to the east. The north side is guessed.
    id: 'w221123485', name: 'Haus Notar Engi',
    exclude: [{ x: -430.1, z: 108.2, r: 3 }],
    floor: -20.31, storey: 2.9, base: -21.36, colour: C.palePink, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    bands: [[-19.29, C.oxblood]],
    parts: [
      { ring: [[-428.49, 115.26], [-423.13, 106.6], [-431.83, 101.21], [-437.2, 109.87]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-435.24, -2.89, 105.28, -434.6, -2.89, 105.67, -432.08, -5.79, 100.18],
        [-434.6, -2.89, 105.67, -425.89, -2.89, 111.07, -432.08, -5.79, 100.18],
        [-432.08, -5.79, 100.18, -425.89, -2.89, 111.07, -422.1, -5.79, 106.36],
        [-422.1, -5.79, 106.36, -425.89, -2.89, 111.07, -425.26, -2.89, 111.46],
        [-425.26, -2.89, 111.46, -425.89, -2.89, 111.07, -428.25, -5.79, 116.29],
        [-425.89, -2.89, 111.07, -434.6, -2.89, 105.67, -428.25, -5.79, 116.29],
        [-428.25, -5.79, 116.29, -434.6, -2.89, 105.67, -438.23, -5.79, 110.11],
        [-434.6, -2.89, 105.67, -435.24, -2.89, 105.28, -438.23, -5.79, 110.11]
      ]
    }],
    outline: [[-428.49, 115.26], [-423.13, 106.6], [-431.83, 101.21], [-437.2, 109.87]],
    balconies: [
      { on: [[-428.49, 115.26], [-423.13, 106.6]], s0: 0.5, s1: 9.5, floors: [-17.41], depth: 1.1, rail: 'timber' }
    ],
    doors: [
      { on: [[-428.49, 115.26], [-423.13, 106.6]], s: 5.09, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A flat-roofed garage east of the workshop at Mattastrasse 6b (top -15.6; batch 16 of 11/1746/1008), in no other
    // module (it stood as a blank box). No photograph (Mapillary has none that shows it, a web search found nothing that
    // fits): white render and a brown door are guessed.
    id: 'w1530254975', name: 'the garage beside Mattastrasse 6b',
    exclude: [{ x: -368.4, z: 164.3, r: 3 }],
    floor: -20.82, storey: 2.65, base: -21.87, colour: C.white, shutters: SHUTTERS.dark, bay: 2, plinth: 0.35,
    winUpTo: -18.17,
    parts: [
      { ring: [[-369.66, 169.44], [-372.99, 166.99], [-367.25, 159.16], [-363.92, 161.61]], top: -15.56 }
    ],
    roofs: [],
    outline: [[-369.66, 169.44], [-372.99, 166.99], [-367.25, 159.16], [-363.92, 161.61]],
    cornice: { out: 0.3, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-363.92, 161.61], [-367.25, 159.16]], s: 2.07, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true }
    ]
  },
  {
    // The low wing under a saddle roof east of s'Matta-Schlössli (OpenStreetMap's w1530308090; batch 4 of 11/1747/1008),
    // in no other module (it stood as a generic house; the Schlössli itself is js/mattastrasse-1.js). From the south-west
    // in 2015 (Mapillary 205377667809919, behind the trees: not sure) it takes the Schlössli's look: beige render, brown
    // shutters, larch boards above.
    id: 'w1530308090', name: 'the east wing of s\'Matta-Schlössli',
    exclude: [{ x: -86.5, z: 156, r: 3 }],
    floor: -21.72, storey: 2.76, base: -22.77, colour: C.beige, shutters: SHUTTERS.brown, bay: 0.9, plinth: 0.35,
    timber: { from: -16.2, colour: C.larch },
    parts: [
      { ring: [[-91.03, 155.13], [-86.54, 150.79], [-82.41, 155.07], [-86.9, 159.3], [-88.95, 157.2]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-86.91, -13.08, 159.4, -84.45, -12.26, 152.96, -88.94, -12.26, 157.3],
        [-88.94, -12.26, 157.3, -84.45, -12.26, 152.96, -91.03, -13.06, 155.13],
        [-91.38, -13.19, 154.77, -91.03, -13.06, 155.13, -86.53, -13.19, 150.08],
        [-91.03, -13.06, 155.13, -84.45, -12.26, 152.96, -86.53, -13.19, 150.08],
        [-86.53, -13.19, 150.08, -84.45, -12.26, 152.96, -84.09, -12.26, 152.61],
        [-84.09, -12.26, 152.61, -84.45, -12.26, 152.96, -81.7, -13.22, 155.08],
        [-84.45, -12.26, 152.96, -86.91, -13.08, 159.4, -81.7, -13.22, 155.08],
        [-81.7, -13.22, 155.08, -86.91, -13.08, 159.4, -88.85, -13.22, 161.99],
        [-86.91, -13.08, 159.4, -88.85, -13.08, 161.27, -88.85, -13.22, 161.99],
        [-88.85, -13.08, 161.27, -89.21, -13.08, 161.62, -88.85, -13.22, 161.99]
      ]
    }],
    outline: [[-91.03, 155.13], [-86.54, 150.79], [-82.41, 155.07], [-86.9, 159.3], [-88.95, 157.2]],
    doors: [
      { on: [[-86.9, 159.3], [-82.41, 155.07]], s: 3.08, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  }
];
lowerHouses('mattastrasse', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

/**
 * The buildings the survey has under today's ground (the terrain model runs over them): their batches taken out, their
 * OpenStreetMap footprints given no walls (js/landmarks.js), nothing drawn
 */
export const BURIED = [
  // Mittelstrasse 1.1 (the register's underground building of 2010): the survey's slabs (batches 1 and 5 of 11/1747/1010)
  // lie at the ground's height
  { id: 'w1529537275', name: 'the underground building at Mittelstrasse 1.1', exclude: [{ x: -233.8, z: -43.6, r: 3 }] },
  // Mattastrasse 21.1 (the register's underground building of 2009): the survey's slabs (batches 1 and 5 of 11/1748/1008)
  // lie at the ground's height, under the lawn by the street
  { id: 'w124874488', name: 'the underground building at Mattastrasse 21.1', exclude: [{ x: -79.5, z: 145.7, r: 3 }] }
];

/**
 * The carports the survey has only as a slab at the ground (its batches taken out): `ring` OpenStreetMap's footprint, the
 * roof's top `top`; no walls on the footprint (js/landmarks.js), posts where the roof stands 1.5 m and more over the ground
 */
export const CARPORTS = [
  // Dammstrasse 6.1 (the register's car shelter of 2014): the survey has only a slab at the ground (batches 2 and 26 of
  // 11/1746/1007); the shelter stands at the foot of the embankment, its roof level with the ground behind it. From the
  // north-west in 2019 (Mapillary 463123448093383: a flat snowed-in roof by the embankment, fairly sure); posts, a dark
  // fascia and a larch soffit are guessed.
  {
    id: 'w1530254974', name: 'the car shelter at Dammstrasse 6.1', exclude: [{ x: -405.8, z: 278.2, r: 3 }], top: -21.3,
    ring: [[-415.1, 277.7], [-412.3, 271.7], [-396.3, 279.2], [-399.2, 285.2]]
  },
  // Skistrasse 12b.1 (the register's carport of 2020): the survey has only a slab at the ground (batches 0 and 4 of
  // 11/1746/1006). No photograph (Mapillary has none that shows it, a web search found nothing that fits): a flat roof on posts between the houses is guessed.
  {
    id: 'w1530312552', name: 'the carport at Skistrasse 12b', exclude: [{ x: -367.3, z: 329.2, r: 3 }], top: -22.35,
    ring: [[-374.4, 324.3], [-374, 323.6], [-356.4, 332.6], [-364.7, 333.4], [-366.2, 332.7], [-368.9, 335.6], [-377, 330.4], [-377.2, 330.1]]
  }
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
 * OpenStreetMap does not have (js/jenatschstrasse.js gives it colliders of its own)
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
  // on the Guggerbachstrasse west of the Jenny house, looking east at its grey front and the Haus Notar Engi behind
  guggerbach: [-462, -14.4, 99, -438, -12, 104],
  // on the bridge south-east of Mattastrasse 8, looking north-west at it and the garages behind (as the 2014 photographs)
  mattastrasse: [-308, -21.3, 171, -338, -16, 157],
  // on the Skistrasse north-west of Haus Anita, looking south-east at it, the carport and the garage at Skistrasse 4.1
  skistrasse: [-388, -22.7, 300, -362, -19, 318],
  // on the Mattastrasse west of the Mattaböckli, looking east at it and up the slope to Mattastrasse 24 (as the 2015 photographs)
  mattaboeckli: [-150, -19, 215, -105, -12, 205]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
