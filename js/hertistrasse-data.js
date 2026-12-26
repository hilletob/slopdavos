// The houses of the Herti quarter between Davos Platz and Dorf (js/hertistrasse.js): along the Talstrasse, the
// Linardstrasse and the Heimstrasse, up the Hertistrasse to the golf course and on the Mattastrasse: thirty-nine houses
// OpenStreetMap has, blocks of flats of the 1960s–70s, the Riedwiese's houses of the 1960s and 1990s, the Carlton am
// Golfplatz, the Hertihof's tower, the new houses of 2006–2019, and three buildings OpenStreetMap lacks (a shed, a garage
// under a deck, the low wing between the house at Hertistrasse 5 and the Casanna), by hand in one module, each its
// surveyed volumes, its roofs and its look. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Where one batch holds two houses
// OpenStreetMap draws apart (Linardstrasse 1 and 3, 5 and 7, Talstrasse 42a and 42b, 44a and 44b, Hertistrasse 25 and 27,
// Hertistrasse 19e and its neighbour on the north-west), its roof's outline is cut on their common wall and each half is its
// house's. Names, years and storeys from the Swiss building register.
// Photographs: Mapillary's street views (CC BY-SA, 2013–2016) along the Talstrasse and the Hertistrasse, and a web search
// for each named house or block (one per house). Matched are the Hertihof, the Riedwiese's house with the practices and
// its house B, the Carlton am Golfplatz (its sign C 46), the flats at Hertistrasse 5 and 27, Talstrasse 47 (sure), the staff
// house at Hertistrasse 2, La Perla, the house Golfblick, the Golfpark's house B and Talstrasse 42a (fairly sure), the row
// of blocks on the Linardstrasse and the house Riedheim (fairly unsure which is which). The other looks are guessed after
// the quarter's style; each house's note says which.
// The quarter: flat-roofed blocks of flats of four or five storeys on the valley floor, in white, light grey, cream,
// pale yellow, salmon or apricot render, balcony bands or stacks on the south and west with timber, metal or glass
// rails, dark frames on the new houses; a few houses under pitched roofs on the Mattastrasse and the Heimstrasse.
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
  concrete: [0.3, 0.29, 0.27],
  paleYellow: [0.6, 0.52, 0.27], blush: [0.6, 0.5, 0.45], paleCream: [0.6, 0.55, 0.42], salmon: [0.6, 0.45, 0.37], greige: [0.47, 0.45, 0.4],
  orange: [0.58, 0.3, 0.15]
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
    // The house Trautheim (Talstrasse 32, four storeys in the register, five under its flat roof of −3.8; batch 15 of
    // 11/1748/1012). A web search for its name found holiday flats' rooms and balconies, no front that is surely it: cream
    // render, green shutters, timber balconies to the south and dark eaves are guessed after the pensions of the
    // Talstrasse.
    id: 'w126270998', name: 'the house Trautheim',
    exclude: [{ x: -41.7, z: -266.2, r: 3 }],
    floor: -19.7, storey: 3.12, base: -20.75, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-48.8, -261.42], [-48.29, -263.03], [-38.16, -259.77], [-38.68, -258.17], [-33.74, -256.58], [-29.64, -269.34], [-49.73, -275.8], [-53.84, -263.04]], top: -3.8 }
    ],
    roofs: [],
    outline: [[-48.8, -261.42], [-48.29, -263.03], [-38.16, -259.77], [-38.68, -258.17], [-33.74, -256.58], [-29.64, -269.34], [-49.73, -275.8], [-53.84, -263.04]],
    cornice: { out: 0.6, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[-48.29, -263.03], [-38.16, -259.77]], s0: 0.5, s1: 10, floors: [-16.58, -13.46, -10.34, -7.22], depth: 1.3, rail: 'timberWhite' },
      { on: [[-38.68, -258.17], [-33.74, -256.58]], s0: 0.5, s1: 4.5, floors: [-16.58, -13.46, -10.34, -7.22], depth: 1.3, rail: 'timberWhite' },
      { on: [[-53.84, -263.04], [-48.8, -261.42]], s0: 0.5, s1: 4.75, floors: [-16.58, -13.46, -10.34, -7.22], depth: 1.3, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[-49.73, -275.8], [-53.84, -263.04]], s: 6.7, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house of flats of 2012 (Talstrasse 47, five storeys) under one flat roof (−1.2; batch 16 of 11/1748/1012).
    // Mapillary's two views of 2014 from the north-west along the Talstrasse (sure: its bearing, the block among the firs)
    // show a white block with dark frames and a band of oxblood red along its foot; its south side with glass balconies is
    // guessed.
    id: 'w116881204', name: 'the flats at Talstrasse 47',
    exclude: [{ x: -37.9, z: -359.6, r: 3 }],
    floor: -19.59, storey: 3.02, base: -20.64, colour: C.white, shutters: SHUTTERS.dark, bay: 1.1, plinth: 0.35,
    modern: true,
    bands: [[-18.08, C.oxblood]],
    parts: [
      { ring: [[-24.55, -356.59], [-41.4, -372.78], [-51.21, -362.59], [-34.36, -346.39]], top: -1.16 }
    ],
    roofs: [],
    outline: [[-24.55, -356.59], [-41.4, -372.78], [-51.21, -362.59], [-34.36, -346.39]],
    cornice: { out: 0.3, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[-51.21, -362.59], [-34.36, -346.39]], s0: 0.5, s1: 22.75, floors: [-16.57, -13.55, -10.53, -7.51, -4.49], depth: 1.6, rail: 'glass' },
      { on: [[-34.36, -346.39], [-24.55, -356.59]], s0: 0.5, s1: 13.5, floors: [-16.57, -13.55, -10.53, -7.51, -4.49], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[-24.55, -356.59], [-41.4, -372.78]], s: 11.68, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // The house Buin (Linardstrasse 3, four storeys), the west half of the long flat roof (−4.1; batch 5 of 11/1748/1011)
    // it shares with Linardstrasse 1, cut on their common wall. A web search for its name found the Hotel Piz Buin in
    // Klosters, not it; a photograph of the street's row (found by the search for Linardstrasse 1 and 5) shows white, grey
    // and pale yellow blocks of flats with balcony bands: white render, light balconies to the south and a grey eaves,
    // fairly unsure.
    id: 'w126270995', name: 'the house Buin',
    exclude: [],
    floor: -19.87, storey: 3.1, base: -20.92, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-10.23, -235.33], [-13.3, -236.34], [-12.89, -237.58], [-25.29, -241.69], [-25.68, -240.52], [-29.5, -241.79], [-32.89, -231.59], [-29.44, -230.44], [-30.15, -228.31], [-25.14, -226.65], [-24.91, -227.34], [-17.41, -224.85], [-17.63, -224.16], [-14.47, -223.11]], top: -4.06 }
    ],
    roofs: [],
    outline: [[-10.23, -235.33], [-13.3, -236.34], [-12.89, -237.58], [-25.29, -241.69], [-25.68, -240.52], [-29.5, -241.79], [-32.89, -231.59], [-29.44, -230.44], [-30.15, -228.31], [-25.14, -226.65], [-24.91, -227.34], [-17.41, -224.85], [-17.63, -224.16], [-14.47, -223.11]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[-30.15, -228.31], [-25.14, -226.65]], s0: 0.5, s1: 4.75, floors: [-16.77, -13.67, -10.57, -7.47], depth: 1.4, rail: 'metal' },
      { on: [[-24.91, -227.34], [-17.41, -224.85]], s0: 0.5, s1: 7.25, floors: [-16.77, -13.67, -10.57, -7.47], depth: 1.4, rail: 'metal' }
    ],
    doors: [
      { on: [[-25.68, -240.52], [-29.5, -241.79]], s: 2.01, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house of four storeys (Heimstrasse 2) under a hipped roof (batch 20 of 11/1748/1012). No photograph found: cream
    // render, dark logs on the top storey, brown shutters, timber balconies to the south and a brown roof are guessed.
    id: 'w117012274', name: 'the house at Heimstrasse 2',
    exclude: [{ x: -4.2, z: -288.4, r: 3 }],
    floor: -19.76, storey: 2.67, base: -20.81, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -11.75, colour: C.logs },
    parts: [
      { ring: [[-14.95, -284.54], [-10.15, -298.34], [6.45, -292.74], [1.65, -278.34], [-14.55, -283.74], [-14.95, -283.94]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [1.99, -8.76, -277.61, -6.64, -3.37, -281.61, -6.96, -3.37, -280.67],
        [-6.96, -3.37, -280.67, -6.64, -3.37, -281.61, -15.75, -9, -283.67],
        [-15.75, -9, -283.67, -6.64, -3.37, -281.61, -10.47, -9, -299.14],
        [-6.64, -3.37, -281.61, -2, -3.37, -295.19, -10.47, -9, -299.14],
        [-10.47, -9, -299.14, -2, -3.37, -295.19, -1.68, -3.37, -296.13],
        [-1.68, -3.37, -296.13, -2, -3.37, -295.19, 7.27, -8.76, -293.08],
        [-2, -3.37, -295.19, -6.64, -3.37, -281.61, 7.27, -8.76, -293.08],
        [-6.64, -3.37, -281.61, 1.99, -8.76, -277.61, 7.27, -8.76, -293.08]
      ]
    }],
    outline: [[-14.95, -284.54], [-10.15, -298.34], [6.45, -292.74], [1.65, -278.34], [-14.55, -283.74], [-14.95, -283.94]],
    balconies: [
      { on: [[-14.55, -283.74], [1.65, -278.34]], s0: 0.5, s1: 16.5, floors: [-17.09, -14.42, -11.75], depth: 1.3, rail: 'timber' },
      { on: [[-14.55, -283.74], [1.65, -278.34]], s0: 3, s1: 13.75, floors: [-9.08], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[6.45, -292.74], [-10.15, -298.34]], s: 8.76, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4.26, -285.79, -2.47]]
  },
  {
    // A block of flats of 1967 (Linardstrasse 1, four storeys), the east half of the flat roof (−4.1; batch 5 of
    // 11/1748/1011) it shares with the house Buin. A web search for its address found a photograph of the street's row of
    // white, grey and pale yellow blocks (fairly unsure which is which): light grey render, light balconies to the south
    // and a grey eaves.
    id: 'w126270997', name: 'the flats at Linardstrasse 1',
    exclude: [{ x: -11.6, z: -229.7, r: 3 }],
    floor: -20.02, storey: 3.13, base: -21.07, colour: C.lightGrey, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[6.45, -218.88], [9.66, -228.55], [6.23, -229.69], [6.69, -231.08], [-5.79, -235.22], [-6.2, -233.99], [-10.23, -235.33], [-14.47, -223.11], [-10.25, -221.71], [-10.05, -222.31], [-2.68, -219.86], [-2.88, -219.26], [2.51, -217.47], [3.32, -219.92]], top: -4.06 }
    ],
    roofs: [],
    outline: [[6.45, -218.88], [9.66, -228.55], [6.23, -229.69], [6.69, -231.08], [-5.79, -235.22], [-6.2, -233.99], [-10.23, -235.33], [-14.47, -223.11], [-10.25, -221.71], [-10.05, -222.31], [-2.68, -219.86], [-2.88, -219.26], [2.51, -217.47], [3.32, -219.92]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[-14.47, -223.11], [-10.25, -221.71]], s0: 0.5, s1: 3.75, floors: [-16.89, -13.76, -10.63, -7.5], depth: 1.5, rail: 'metal' },
      { on: [[-10.05, -222.31], [-2.68, -219.86]], s0: 0.5, s1: 7.25, floors: [-16.89, -13.76, -10.63, -7.5], depth: 1.5, rail: 'metal' },
      { on: [[-2.88, -219.26], [2.51, -217.47]], s0: 0.5, s1: 5, floors: [-16.89, -13.76, -10.63, -7.5], depth: 1.5, rail: 'metal' }
    ],
    doors: [
      { on: [[6.69, -231.08], [-5.79, -235.22]], s: 6.57, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A low building of 2001 (Linardstrasse 1.1) under a flat roof 5.6 m over the ground (−14.6; batch 10 of
    // 11/1748/1011), between the block and the Talstrasse. No photograph found: grey render, a row of dark windows and a
    // garage door are guessed.
    id: 'w126271025', name: 'the low annex at Linardstrasse 1',
    exclude: [{ x: 12.4, z: -213.8, r: 3 }],
    floor: -20.09, storey: 2.65, base: -21.14, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 1.2, plinth: 0.35,
    winUpTo: -17.44,
    modern: true,
    parts: [
      { ring: [[4.83, -201.96], [24.49, -220.56], [19.82, -225.5], [0.16, -206.89]], top: -14.61 }
    ],
    roofs: [],
    outline: [[4.83, -201.96], [24.49, -220.56], [19.82, -225.5], [0.16, -206.89]],
    cornice: { out: 0.2, thick: 0.2, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[4.83, -201.96], [24.49, -220.56]], s: 13.53, w: 1.4, colour: [0.08, 0.085, 0.09] },
      { on: [[4.83, -201.96], [24.49, -220.56]], s: 8.12, w: 3, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  },
  {
    // A block of flats of 1972 (Linardstrasse 7, four storeys), the west half of the flat roof (−5.1; batch 15 of
    // 11/1748/1011) it shares with the house Fanin. The photograph of the street's row (see the house Buin) shows a pale
    // yellow block with balconies at its end: pale yellow render, white eaves and light balconies to the south, fairly
    // unsure.
    id: 'w126895310', name: 'the flats at Linardstrasse 7',
    exclude: [],
    floor: -20.25, storey: 2.97, base: -21.3, colour: C.paleYellow, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[26.81, -252.54], [22.8, -253.87], [23.21, -255.08], [12.04, -258.79], [11.61, -257.49], [7.75, -258.77], [4.69, -249.55], [7.8, -248.52], [7.36, -247.2], [22.95, -242.02]], top: -5.08 }
    ],
    roofs: [],
    outline: [[26.81, -252.54], [22.8, -253.87], [23.21, -255.08], [12.04, -258.79], [11.61, -257.49], [7.75, -258.77], [4.69, -249.55], [7.8, -248.52], [7.36, -247.2], [22.95, -242.02]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.6, 0.6, 0.58] },
    balconies: [
      { on: [[7.36, -247.2], [22.95, -242.02]], s0: 0.5, s1: 15.75, floors: [-17.28, -14.31, -11.34, -8.37], depth: 1.5, rail: 'metal' }
    ],
    doors: [
      { on: [[7.36, -247.2], [22.95, -242.02]], s: 8.21, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The house Riedheim (Heimstrasse 4, four storeys) under one flat roof (−3.7; batch 9 of 11/1748/1012). A web search
    // for its name found a white block of flats with stacks of balconies and a broad white eaves (fairly unsure: no name
    // shows): white render, light balconies to the south and west.
    id: 'w117012252', name: 'the house Riedheim',
    exclude: [{ x: 20.6, z: -282.4, r: 3 }],
    floor: -19.81, storey: 3.16, base: -20.86, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[9.24, -280.2], [11.41, -279.45], [10.9, -277.96], [14.52, -276.73], [14.8, -277.57], [22.2, -275.05], [21.91, -274.2], [25.4, -273.01], [25.95, -274.6], [27.98, -273.91], [31.85, -285.24], [13.14, -291.63]], top: -3.71 }
    ],
    roofs: [],
    outline: [[9.24, -280.2], [11.41, -279.45], [10.9, -277.96], [14.52, -276.73], [14.8, -277.57], [22.2, -275.05], [21.91, -274.2], [25.4, -273.01], [25.95, -274.6], [27.98, -273.91], [31.85, -285.24], [13.14, -291.63]],
    cornice: { out: 0.6, thick: 0.3, colour: [0.6, 0.6, 0.58] },
    balconies: [
      { on: [[14.8, -277.57], [22.2, -275.05]], s0: 0.5, s1: 7.25, floors: [-16.65, -13.49, -10.33, -7.17], depth: 1.6, rail: 'metal' },
      { on: [[13.14, -291.63], [9.24, -280.2]], s0: 0.5, s1: 11.5, floors: [-16.65, -13.49, -10.33, -7.17], depth: 1.6, rail: 'metal' }
    ],
    doors: [
      { on: [[31.85, -285.24], [13.14, -291.63]], s: 9.89, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house of 1900 (Heimstrasse 1, four storeys) under a flat roof (−5.7; batch 3 of 11/1748/1012) with a low wing on
    // its east which OpenStreetMap draws as part of it (−12.9; batch 27). No photograph found: ochre render, green
    // shutters, carved balconies to the south and broad dark eaves are guessed after the cure houses of its time.
    id: 'w126271000', name: 'the house at Heimstrasse 1',
    exclude: [{ x: 38.4, z: -310.8, r: 3 }, { x: 24.5, z: -308, r: 3 }],
    floor: -20.02, storey: 2.81, base: -21.07, colour: C.ochre, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[31.9, -300.67], [34.45, -300.09], [45.14, -311.59], [46.51, -317.69], [31.02, -321.17], [29.93, -316.31], [37.25, -314.66], [35.33, -306.13], [33.24, -306.6]], top: -12.94 },
      { ring: [[24.69, -299.89], [31.39, -298.39], [33.24, -306.6], [35.33, -306.13], [37.25, -314.66], [23.93, -317.66], [13.53, -310.9], [11.71, -302.81], [18.44, -301.3], [18.8, -302.92], [25.06, -301.51]], top: -5.66 }
    ],
    roofs: [],
    outline: [[24.69, -299.89], [31.39, -298.39], [31.9, -300.67], [34.45, -300.09], [45.14, -311.59], [46.51, -317.69], [31.02, -321.17], [29.93, -316.31], [23.93, -317.66], [13.53, -310.9], [11.71, -302.81], [18.44, -301.3], [18.8, -302.92], [25.06, -301.51]],
    cornice: { out: 0.7, thick: 0.35, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[34.45, -300.09], [45.14, -311.59]], s0: 0.5, s1: 15, floors: [-17.21], depth: 1.3, rail: 'carved' },
      { on: [[24.69, -299.89], [31.39, -298.39]], s0: 0.5, s1: 6.25, floors: [-17.21, -14.4, -11.59, -8.78], depth: 1.3, rail: 'carved' },
      { on: [[11.71, -302.81], [18.44, -301.3]], s0: 0.5, s1: 6.25, floors: [-17.21, -14.4, -11.59, -8.78], depth: 1.3, rail: 'carved' },
      { on: [[18.8, -302.92], [25.06, -301.51]], s0: 0.5, s1: 5.75, floors: [-17.21, -14.4, -11.59, -8.78], depth: 1.3, rail: 'carved' }
    ],
    doors: [
      { on: [[18.8, -302.92], [25.06, -301.51]], s: 3.21, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The house Fanin (Linardstrasse 5, of 1972, four storeys), the east half of the flat roof (−5.1; batch 15 of
    // 11/1748/1011) it shares with Linardstrasse 7. A web search for its name found the street's row of blocks again and a
    // salmon block with stacked balconies (fairly unsure it is this one): salmon render, pale eaves, light balconies.
    id: 'w126895314', name: 'the house Fanin',
    exclude: [{ x: 25.4, z: -247.8, r: 3 }],
    floor: -20.25, storey: 2.97, base: -21.3, colour: C.salmon, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[43.01, -237.17], [46, -246.18], [42.32, -247.4], [42.72, -248.6], [31.55, -252.31], [31.15, -251.1], [26.81, -252.54], [22.95, -242.02], [39.19, -236.63], [39.73, -238.26]], top: -5.08 }
    ],
    roofs: [],
    outline: [[43.01, -237.17], [46, -246.18], [42.32, -247.4], [42.72, -248.6], [31.55, -252.31], [31.15, -251.1], [26.81, -252.54], [22.95, -242.02], [39.19, -236.63], [39.73, -238.26]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[22.95, -242.02], [39.19, -236.63]], s0: 0.5, s1: 16.5, floors: [-17.28, -14.31, -11.34, -8.37], depth: 1.5, rail: 'metal' }
    ],
    doors: [
      { on: [[43.01, -237.17], [46, -246.18]], s: 4.75, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The house Wiesenheim (Heimstrasse 6, four storeys) under one flat roof (−3.8; batch 24 of 11/1748/1012). A web
    // search for its name found other houses only: cream render, brown shutters, timber balconies to the south and dark
    // eaves are guessed.
    id: 'w117012278', name: 'the house Wiesenheim',
    exclude: [{ x: 47.2, z: -273.3, r: 3 }],
    floor: -19.79, storey: 3.14, base: -20.84, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[48.72, -265.68], [52.63, -264.39], [53.08, -265.77], [54.36, -265.35], [57.92, -276.1], [39.82, -282.09], [36.32, -271.5], [38.08, -270.92], [37.56, -269.37], [41.22, -268.16], [41.5, -269.03], [49, -266.55]], top: -3.8 }
    ],
    roofs: [],
    outline: [[48.72, -265.68], [52.63, -264.39], [53.08, -265.77], [54.36, -265.35], [57.92, -276.1], [39.82, -282.09], [36.32, -271.5], [38.08, -270.92], [37.56, -269.37], [41.22, -268.16], [41.5, -269.03], [49, -266.55]],
    cornice: { out: 0.6, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[48.72, -265.68], [52.63, -264.39]], s0: 0.5, s1: 3.5, floors: [-16.65, -13.51, -10.37, -7.23], depth: 1.3, rail: 'timberWhite' },
      { on: [[41.5, -269.03], [49, -266.55]], s0: 0.5, s1: 7.25, floors: [-16.65, -13.51, -10.37, -7.23], depth: 1.3, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[57.92, -276.1], [39.82, -282.09]], s: 9.53, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house of flats of 2008 (Heimstrasse 3, four storeys) under one flat roof (−2.2; batch 17 of 11/1748/1012). No
    // photograph found: broken white render, larch boards on the top storey, dark frames and glass balconies to the south
    // are guessed after the town's new houses.
    id: 'w965238320', name: 'the flats at Heimstrasse 3',
    exclude: [{ x: 67.2, z: -302.9, r: 3 }],
    floor: -20.08, storey: 2.93, base: -21.13, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1.1, plinth: 0.35,
    timber: { from: -5.43, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[81.58, -304.72], [83.36, -304.47], [84.52, -312.94], [74.85, -314.27], [74.58, -312.35], [68.1, -313.23], [67.7, -310.26], [55.28, -311.96], [54.79, -308.41], [53.19, -308.63], [52.24, -301.65], [51.19, -301.79], [49.84, -291.95], [54.06, -291.37], [54.39, -293.82], [61.24, -292.88], [61.54, -295.07], [74.37, -293.31], [74.59, -294.89], [77.89, -294.43], [78.54, -299.18], [80.78, -298.87]], top: -2.22 }
    ],
    roofs: [],
    outline: [[81.58, -304.72], [83.36, -304.47], [84.52, -312.94], [74.85, -314.27], [74.58, -312.35], [68.1, -313.23], [67.7, -310.26], [55.28, -311.96], [54.79, -308.41], [53.19, -308.63], [52.24, -301.65], [51.19, -301.79], [49.84, -291.95], [54.06, -291.37], [54.39, -293.82], [61.24, -292.88], [61.54, -295.07], [74.37, -293.31], [74.59, -294.89], [77.89, -294.43], [78.54, -299.18], [80.78, -298.87]],
    cornice: { out: 0.3, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[49.84, -291.95], [54.06, -291.37]], s0: 0.5, s1: 3.75, floors: [-17.15, -14.22, -11.29, -8.36, -5.43], depth: 1.8, rail: 'glass' },
      { on: [[54.39, -293.82], [61.24, -292.88]], s0: 0.5, s1: 6.25, floors: [-17.15, -14.22, -11.29, -8.36, -5.43], depth: 1.8, rail: 'glass' },
      { on: [[61.54, -295.07], [74.37, -293.31]], s0: 0.5, s1: 12.25, floors: [-17.15, -14.22, -11.29, -8.36, -5.43], depth: 1.8, rail: 'glass' }
    ],
    doors: [
      { on: [[74.59, -294.89], [77.89, -294.43]], s: 1.67, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // The Riedwiese's house B (Talstrasse 42b, of 1965, four storeys), the west half of the flat roof (−3.0; batch 6 of
    // 11/1749/1012) it shares with Talstrasse 42a, cut on their common wall. Mapillary's view of 2014 from the north-west
    // on the Talstrasse (sure: its bearing) shows a white block with long bands of windows and a pale eaves; its south
    // side with light balconies is guessed.
    id: 'w221123481', name: 'the Riedwiese\'s house B',
    exclude: [{ x: 101.7, z: -337.3, r: 3 }],
    floor: -19.8, storey: 2.74, base: -20.85, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[102.54, -345.19], [102.37, -344.29], [85.18, -347.4], [82.54, -332.83], [100.82, -329.52], [103.79, -344.96]], top: -3.04 }
    ],
    roofs: [],
    outline: [[102.54, -345.19], [102.37, -344.29], [85.18, -347.4], [82.54, -332.83], [100.82, -329.52], [103.79, -344.96]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[82.54, -332.83], [100.82, -329.52]], s0: 0.5, s1: 18, floors: [-17.06, -14.32, -11.58, -8.84, -6.1], depth: 1.5, rail: 'metal' }
    ],
    doors: [
      { on: [[102.37, -344.29], [85.18, -347.4]], s: 8.73, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A block of flats of 1965 (Talstrasse 42a, four storeys), the east half of the Riedwiese's flat roof (−3.0; batch 6
    // of 11/1749/1012). Mapillary's view of 2014 from the north-west (fairly sure: its bearing) shows a greige block with
    // white window frames under a broad flat eaves; its south side with light balconies is guessed.
    id: 'w221123484', name: 'the flats at Talstrasse 42a',
    exclude: [],
    floor: -19.62, storey: 2.71, base: -20.67, colour: C.greige, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[100.82, -329.52], [101.18, -329.45], [101.33, -330.27], [118.18, -327.22], [120.84, -341.87], [103.79, -344.96]], top: -3.04 }
    ],
    roofs: [],
    outline: [[100.82, -329.52], [101.18, -329.45], [101.33, -330.27], [118.18, -327.22], [120.84, -341.87], [103.79, -344.96]],
    cornice: { out: 0.7, thick: 0.35, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[101.33, -330.27], [118.18, -327.22]], s0: 0.5, s1: 16.5, floors: [-16.91, -14.2, -11.49, -8.78, -6.07], depth: 1.5, rail: 'metal' }
    ],
    doors: [
      { on: [[120.84, -341.87], [103.79, -344.96]], s: 8.66, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The Riedwiese's house B of 1997 (Talstrasse 42f, four storeys) under one flat roof (−2.7; batch 14 of 11/1749/1012).
    // Mapillary's two views of 2014 from the north on the Talstrasse (sure: the RIEDWIESE sign before it) show light grey
    // render, long bands of dark-framed windows and a broad flat roof; its practices' signs are left to the shops' layer.
    // Its south side with glass balconies is guessed.
    id: 'w117012221', name: 'the Riedwiese\'s house with the practices',
    exclude: [{ x: 148.7, z: -345.2, r: 3 }],
    floor: -17.73, storey: 2.95, base: -18.78, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 1.1, plinth: 0.35,
    modern: true,
    parts: [
      { ring: [[150.58, -357.89], [135.91, -346.86], [146.74, -332.45], [161.41, -343.48]], top: -2.69 }
    ],
    roofs: [],
    outline: [[150.58, -357.89], [135.91, -346.86], [146.74, -332.45], [161.41, -343.48]],
    cornice: { out: 0.6, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[146.74, -332.45], [161.41, -343.48]], s0: 0.5, s1: 17.75, floors: [-14.78, -11.83, -8.88, -5.93], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[161.41, -343.48], [150.58, -357.89]], s: 9.01, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // The Riedwiese's house C of 1997 (Talstrasse 42g, four storeys) under one flat roof (−2.7; batch 8 of 11/1749/1012),
    // built with the house B before it. No photograph of its own: built as its twin.
    id: 'w117012191', name: 'the Riedwiese\'s house C',
    exclude: [{ x: 166.4, z: -321.7, r: 3 }],
    floor: -17.72, storey: 2.95, base: -18.77, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 1.1, plinth: 0.35,
    modern: true,
    parts: [
      { ring: [[179.12, -319.99], [168.3, -334.42], [153.65, -323.41], [164.47, -308.99]], top: -2.68 }
    ],
    roofs: [],
    outline: [[179.12, -319.99], [168.3, -334.42], [153.65, -323.41], [164.47, -308.99]],
    cornice: { out: 0.6, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[164.47, -308.99], [179.12, -319.99]], s0: 0.5, s1: 17.75, floors: [-14.77, -11.82, -8.87, -5.92], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[179.12, -319.99], [168.3, -334.42]], s: 9.02, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A house of flats and shops of 2006 (Talstrasse 44a, four storeys), the west half of the flat roof (−2.5; batch 4 of
    // 11/1749/1012) it shares with Talstrasse 44b, and the low annex on its north OpenStreetMap draws apart (−10.8; batch
    // 3). A web search for its address found nothing that is surely it: broken white render, larch boards on the top
    // storey, dark frames and glass balconies to the south-west are guessed.
    id: 'w124874479', name: 'the house of flats and shops at Talstrasse 44a',
    exclude: [{ x: 190.4, z: -371.5, r: 3 }],
    floor: -18.16, storey: 3.08, base: -19.21, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1.1, plinth: 0.35,
    also: ['w1528797221'],
    timber: { from: -5.84, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[176.41, -369.64], [171.39, -360.37], [187.94, -351.43], [194.6, -363.41], [179.19, -371.75], [177.67, -368.95]], top: -2.48 },
      { ring: [[185.93, -368.1], [189.93, -365.93], [194.78, -374.77], [190.79, -376.96]], top: -10.77 }
    ],
    roofs: [],
    outline: [[176.41, -369.64], [171.39, -360.37], [187.94, -351.43], [194.6, -363.41], [189.93, -365.94], [194.78, -374.77], [190.79, -376.96], [185.93, -368.1], [179.19, -371.75], [177.67, -368.95]],
    cornice: { out: 0.3, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[171.39, -360.37], [187.94, -351.43]], s0: 0.5, s1: 18.25, floors: [-15.08, -12, -8.92, -5.84], depth: 1.8, rail: 'glass' }
    ],
    doors: [
      { on: [[171.39, -360.37], [187.94, -351.43]], s: 9.41, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A long building of three storeys without an address in the register under a flat roof (−8.0; batch 14 of
    // 11/1749/1009) and its east wing towards the Mattastrasse's houses, which OpenStreetMap partly lacks (−10.0 to −8.8;
    // batch 3). Mapillary's two views of 2015 from the west show the dark chalet before it, not this house: light grey
    // render and light balconies to the south are guessed.
    id: 'w124794953', name: 'the long block north of the Mattastrasse',
    exclude: [{ x: 196.5, z: -41.5, r: 3 }, { x: 228.1, z: -55.1, r: 3 }],
    floor: -17.04, storey: 2.9, base: -18.09, colour: C.lightGrey, shutters: SHUTTERS.none, bay: 1.2, plinth: 0.35,
    parts: [
      { ring: [[175.25, -50.24], [175.94, -50.66], [181.13, -42.5], [180.88, -40.83], [188.82, -28.97], [187.66, -21.81], [192.03, -15.08], [218.97, -32.58], [208.79, -48.25], [204.56, -49.06], [205.24, -53.71], [196.52, -67.13], [193.36, -67.6], [178.72, -58.09], [178.99, -57.63], [174.17, -54.53], [173.97, -52.05]], top: -8.04 },
      { ring: [[225.81, -65.24], [222.22, -62.09], [224.4, -59.59], [218.69, -54.6], [218.91, -54.35], [219.77, -55.1], [227.63, -46.12], [246.02, -62.21], [239.27, -69.92], [239.09, -69.79], [238.08, -71.28], [237.43, -72.02], [226.33, -64.48]], top: -9.97 },
      { ring: [[220.73, -42.72], [222.04, -41.23], [227.63, -46.12], [219.77, -55.1], [214.18, -50.21], [214.44, -49.91], [214.75, -50.17], [221.04, -42.99]], top: -9.39 },
      { ring: [[221.04, -42.99], [214.75, -50.17], [210.15, -46.15], [215.41, -38.06]], top: -8.82 }
    ],
    roofs: [],
    outline: [[175.25, -50.24], [175.94, -50.66], [181.13, -42.5], [180.88, -40.83], [188.82, -28.97], [187.66, -21.81], [192.03, -15.08], [218.97, -32.58], [215.41, -38.06], [220.73, -42.72], [222.04, -41.23], [246.02, -62.21], [239.27, -69.92], [239.09, -69.79], [238.08, -71.28], [237.43, -72.02], [226.33, -64.48], [225.81, -65.24], [222.22, -62.09], [224.4, -59.59], [218.69, -54.6], [218.91, -54.35], [214.18, -50.21], [214.44, -49.91], [210.15, -46.15], [208.79, -48.25], [204.56, -49.06], [205.24, -53.71], [196.52, -67.13], [193.36, -67.6], [178.72, -58.09], [178.99, -57.63], [174.17, -54.53], [173.97, -52.05]],
    cornice: { out: 0.4, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[215.41, -38.06], [221.04, -42.99]], s0: 3.75, s1: 6.75, floors: [-11.24], depth: 1.4, rail: 'metal' }
    ],
    doors: [
      { on: [[237.43, -72.02], [226.33, -64.48]], s: 6.71, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The staff house of 2019 (Hertistrasse 2, six storeys under its flat roof of 5.3; batch 2 of 11/1749/1014) and the
    // small block on its north OpenStreetMap draws apart (−5.0; batch 1). Mapillary's views of 2014–2015 from the south
    // and east show the salmon house that stood here before. A web search for the staff house found photographs of a new
    // white block of six storeys by the golf course with bands of balconies round its corners (fairly sure: its height,
    // its place in the aerial view): white render, dark frames, balcony slabs with glass rails on the south, west and
    // east.
    id: 'w116881245', name: 'the staff house at Hertistrasse 2',
    exclude: [{ x: 197.8, z: -522.9, r: 3 }, { x: 181.7, z: -535.1, r: 3 }],
    floor: -13.3, storey: 3.06, base: -14.35, colour: C.white, shutters: SHUTTERS.dark, bay: 1.1, plinth: 0.35,
    also: ['w1528713044'],
    modern: true,
    parts: [
      { ring: [[210.43, -526.53], [201.86, -526.83], [201.97, -530.2], [183.45, -530.83], [183.03, -518.62], [189.82, -518.39], [189.73, -515.69], [212.45, -514.92], [212.68, -521.69], [210.27, -521.77]], top: 5.33 },
      { ring: [[184.97, -531.76], [185.18, -538.14], [178.33, -538.37], [178.12, -532]], top: -4.96 }
    ],
    roofs: [],
    outline: [[210.43, -526.53], [201.86, -526.83], [201.97, -530.2], [183.45, -530.83], [183.03, -518.62], [189.82, -518.39], [189.73, -515.69], [212.45, -514.92], [212.68, -521.69], [210.27, -521.77]],
    more: [{ id: 'w1528713044', ring: [[184.97, -531.76], [185.18, -538.14], [178.33, -538.37], [178.12, -532]] }],
    cornice: { out: 0.3, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[183.03, -518.62], [189.82, -518.39]], s0: 0.5, s1: 6.25, floors: [-7.18, -4.12, -1.06, 2, -7.18, -4.12, -1.06, 2], depth: 1.8, rail: 'glass' },
      { on: [[189.73, -515.69], [212.45, -514.92]], s0: 0.5, s1: 22, floors: [-10.24, -7.18, -4.12, -1.06, 2, -10.24, -7.18, -4.12, -1.06, 2], depth: 1.8, rail: 'glass' },
      { on: [[183.45, -530.83], [183.03, -518.62]], s0: 0.5, s1: 11.5, floors: [-7.18, -4.12, -1.06, 2], depth: 1.8, rail: 'glass' },
      { on: [[201.86, -526.83], [201.97, -530.2]], s0: 0.5, s1: 2.75, floors: [-7.18, -4.12, -1.06, 2], depth: 1.8, rail: 'glass' },
      { on: [[212.45, -514.92], [212.68, -521.69]], s0: 0.5, s1: 6.25, floors: [-10.24, -7.18, -4.12, -1.06, 2], depth: 1.8, rail: 'glass' },
      { on: [[210.27, -521.77], [210.43, -526.53]], s0: 0.5, s1: 4.25, floors: [-10.24, -7.18, -4.12, -1.06, 2], depth: 1.8, rail: 'glass' }
    ],
    doors: [
      { on: [[201.86, -526.83], [201.97, -530.2]], s: 1.69, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A house of flats of 2006 (Talstrasse 44b, four storeys), the east half of the flat roof (−2.5; batch 4 of
    // 11/1749/1012) it shares with Talstrasse 44a, and a small cube on its north (−9.2; batch 12). No photograph found:
    // greige render, larch boards on the top storey, dark frames and glass balconies are guessed.
    id: 'w221123490', name: 'the flats at Talstrasse 44b',
    exclude: [{ x: 204, z: -363.1, r: 3 }, { x: 192.1, z: -356.7, r: 3 }],
    floor: -17.1, storey: 2.86, base: -18.15, colour: C.greige, shutters: SHUTTERS.dark, bay: 1.1, plinth: 0.35,
    timber: { from: -5.66, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[204.03, -358.3], [208.01, -365.57], [203.99, -367.78], [199.99, -360.49]], top: -9.17 },
      { ring: [[187.94, -351.43], [206.18, -341.59], [212.66, -353.63], [194.6, -363.41]], top: -2.48 }
    ],
    roofs: [],
    outline: [[187.94, -351.43], [206.18, -341.59], [212.66, -353.63], [204.03, -358.3], [208.01, -365.57], [203.99, -367.78], [199.99, -360.49], [194.6, -363.41]],
    cornice: { out: 0.3, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[187.94, -351.43], [206.18, -341.59]], s0: 0.5, s1: 20, floors: [-14.24, -11.38, -8.52, -5.66], depth: 1.8, rail: 'glass' }
    ],
    doors: [
      { on: [[187.94, -351.43], [206.18, -341.59]], s: 10.36, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A block of flats without an address in the register (four storeys) under one flat roof (−2.2; batch 2 of
    // 11/1749/1012). No photograph found: beige render, light balconies to the south and a grey eaves are guessed.
    id: 'w124874467', name: 'the block east of Talstrasse 44',
    exclude: [{ x: 223.6, z: -375.3, r: 3 }],
    floor: -16.79, storey: 2.85, base: -17.84, colour: C.beige, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[212.26, -384.98], [207.9, -376.65], [232.77, -363.42], [239.25, -375.59], [217.42, -387.23], [215.34, -383.32]], top: -2.22 }
    ],
    roofs: [],
    outline: [[212.26, -384.98], [207.9, -376.65], [232.77, -363.42], [239.25, -375.59], [217.42, -387.23], [215.34, -383.32]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[207.9, -376.65], [232.77, -363.42]], s0: 0.5, s1: 27.5, floors: [-13.94, -11.09, -8.24, -5.39], depth: 1.5, rail: 'metal' }
    ],
    doors: [
      { on: [[207.9, -376.65], [232.77, -363.42]], s: 14.09, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The house La Perla (Hertistrasse 1, four storeys) under flat roofs of 8.6 and 6.6 (batch 3 of 11/1749/1014, batch 8
    // of 11/1749/1015). A Mapillary view of 2013 from the south-east on the Hertistrasse shows a pale pink block with
    // stacked balconies in its direction (fairly sure); Mapillary's own view from the north shows the street beside it:
    // pale pink render, white eaves and light balconies.
    id: 'w117012341', name: 'the house La Perla',
    exclude: [{ x: 230.2, z: -578.2, r: 3 }, { x: 228.3, z: -595.3, r: 3 }],
    floor: -8.06, storey: 2.72, base: -9.11, colour: C.palePink, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[244.31, -571.94], [235.47, -592.22], [216.03, -587.31], [226.02, -564.07]], top: 8.56 },
      { ring: [[235.56, -590.12], [238.81, -590.53], [237.2, -603.14], [231.87, -602.46], [231.97, -601.72], [217.78, -599.9], [219.38, -587.38], [235.03, -591.34]], top: 6.63 }
    ],
    roofs: [],
    outline: [[244.31, -571.94], [236.34, -590.22], [238.81, -590.53], [237.2, -603.14], [231.87, -602.46], [231.97, -601.72], [217.78, -599.9], [219.28, -588.13], [216.03, -587.31], [226.02, -564.07]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.6, 0.6, 0.58] },
    balconies: [
      { on: [[226.02, -564.07], [244.31, -571.94]], s0: 0.5, s1: 19.25, floors: [-5.34, -2.62, 0.1, 2.82, 5.54], depth: 1.5, rail: 'metal' },
      { on: [[216.03, -587.31], [226.02, -564.07]], s0: 2, s1: 24.75, floors: [-5.34], depth: 1.5, rail: 'metal' },
      { on: [[216.03, -587.31], [226.02, -564.07]], s0: 0.5, s1: 24.75, floors: [-2.62, 0.1, 2.82, 5.54], depth: 1.5, rail: 'metal' },
      { on: [[217.78, -599.9], [219.38, -587.38]], s0: 0.5, s1: 11.75, floors: [-2.62, 0.1, 2.82], depth: 1.5, rail: 'metal' }
    ],
    doors: [
      { on: [[217.78, -599.9], [219.38, -587.38]], s: 6.31, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The Hertihof (Hertistrasse 3, seven storeys) under a flat roof (7.3) with its lift's head (9.2; batch 5 of
    // 11/1750/1014). Mapillary's views of 2014 from the south-west on the Hertistrasse (sure: its height and the fir
    // before it) show bands of balconies across its south-west front, dark brown boards over pale cream panels, a glazed
    // ground floor: pale cream render, brown balcony bands round the south-west and south-east fronts; its north side is
    // guessed.
    id: 'w116881191', name: 'the Hertihof',
    exclude: [{ x: 249.3, z: -532.1, r: 3 }],
    floor: -14.95, storey: 2.74, base: -16, colour: C.paleCream, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[245.77, -543.58], [237.38, -530.2], [252.82, -520.52], [261.21, -533.91]], top: 7.31 },
      { ring: [[246.55, -535.95], [251.27, -532.99], [254.15, -537.59], [249.43, -540.55]], top: 9.21 }
    ],
    roofs: [],
    outline: [[245.77, -543.58], [237.38, -530.2], [252.82, -520.52], [261.21, -533.91]],
    cornice: { out: 0.4, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[237.38, -530.2], [252.82, -520.52]], s0: 3.25, s1: 17.5, floors: [-12.21], depth: 1.6, rail: 'timberWhite' },
      { on: [[237.38, -530.2], [252.82, -520.52]], s0: 0.5, s1: 17.5, floors: [-9.47, -6.73, -3.99, -1.25, 1.49, 4.23], depth: 1.6, rail: 'timberWhite' },
      { on: [[252.82, -520.52], [261.21, -533.91]], s0: 0.5, s1: 15.25, floors: [-12.21, -9.47, -6.73, -3.99, -1.25, 1.49, 4.23], depth: 1.6, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[252.82, -520.52], [261.21, -533.91]], s: 7.9, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The Carlton am Golfplatz's west house (Talstrasse 46a, of 1980, four storeys) under a flat roof (−1.1) with two
    // stair heads (0.9; batch 3 of 11/1750/1013). A Mapillary view of 2013 from the north-west shows its twin on
    // Talstrasse 48a (sure), and a web search for its name found the holiday flats' photographs with the house's sign C 46
    // on its corner (sure): salmon render, a broad white eaves, balconies with dark brown timber rails, built the same as
    // its twin.
    id: 'w121860624', name: 'the Carlton am Golfplatz at Talstrasse 46a',
    exclude: [{ x: 254.8, z: -404.2, r: 3 }],
    floor: -16.54, storey: 3.03, base: -17.59, colour: C.salmon, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[257.55, -410.23], [257.29, -411.2], [248.46, -408.74], [249.89, -404.48], [247.12, -403.71], [246.17, -407.13], [236.72, -404.51], [237.65, -401.16], [236.94, -400.96], [238.65, -394.82], [239.54, -395.06], [241.57, -387.72], [249.44, -389.9], [249.97, -387.99], [259.57, -390.66], [258.77, -393.54], [262.31, -394.53], [261.11, -398.85], [269.26, -401.11], [268.85, -402.56], [272.82, -403.66], [270.68, -411.36], [271.51, -411.59], [268.98, -420.71], [258.64, -417.84], [259.99, -412.96], [260.95, -413.23], [260.69, -414.19], [261.12, -414.31], [262.68, -408.71], [257.35, -407.23], [256.59, -409.96]], top: -1.08 },
      { ring: [[245.75, -403.67], [247.47, -397.49], [252.85, -398.98], [251.13, -405.17]], top: 0.92 },
      { ring: [[255.79, -412.83], [257.35, -407.23], [262.68, -408.71], [261.12, -414.31]], top: 0.92 }
    ],
    roofs: [],
    outline: [[256.32, -410.93], [248.46, -408.74], [249.78, -404.79], [247.03, -404.03], [246.17, -407.13], [236.72, -404.51], [237.65, -401.16], [236.94, -400.96], [238.65, -394.82], [239.54, -395.06], [241.57, -387.72], [249.44, -389.9], [249.97, -387.99], [259.57, -390.66], [258.77, -393.54], [262.31, -394.53], [261.11, -398.85], [269.26, -401.11], [268.85, -402.56], [272.82, -403.66], [270.68, -411.36], [271.51, -411.59], [268.98, -420.71], [258.64, -417.84], [259.72, -413.92], [255.79, -412.83]],
    cornice: { out: 0.8, thick: 0.35, colour: [0.6, 0.6, 0.58] },
    balconies: [
      { on: [[241.57, -387.72], [249.44, -389.9]], s0: 0.5, s1: 7.5, floors: [-13.51, -10.48, -7.45, -4.42], depth: 1.6, rail: 'timber' },
      { on: [[249.97, -387.99], [259.57, -390.66]], s0: 0.5, s1: 9.25, floors: [-13.51, -10.48, -7.45, -4.42], depth: 1.6, rail: 'timber' },
      { on: [[258.77, -393.54], [262.31, -394.53]], s0: 0.5, s1: 3, floors: [-13.51, -10.48, -7.45, -4.42], depth: 1.6, rail: 'timber' },
      { on: [[261.11, -398.85], [269.26, -401.11]], s0: 0.5, s1: 7.75, floors: [-13.51, -10.48, -7.45, -4.42], depth: 1.6, rail: 'timber' },
      { on: [[268.85, -402.56], [272.82, -403.66]], s0: 0.5, s1: 3.5, floors: [-13.51, -10.48, -7.45, -4.42], depth: 1.6, rail: 'timber' },
      { on: [[248.46, -408.74], [249.89, -404.48]], s0: 0.5, s1: 3.75, floors: [-13.51, -10.48, -7.45, -4.42], depth: 1.6, rail: 'timber' },
      { on: [[236.72, -404.51], [237.65, -401.16]], s0: 0.5, s1: 2.75, floors: [-13.51, -10.48, -7.45, -4.42], depth: 1.6, rail: 'timber' },
      { on: [[236.94, -400.96], [238.65, -394.82]], s0: 0.5, s1: 5.75, floors: [-13.51, -10.48, -7.45, -4.42], depth: 1.6, rail: 'timber' },
      { on: [[239.54, -395.06], [241.57, -387.72]], s0: 0.5, s1: 7, floors: [-13.51, -10.48, -7.45, -4.42], depth: 1.6, rail: 'timber' },
      { on: [[258.64, -417.84], [259.99, -412.96]], s0: 0.5, s1: 4, floors: [-13.51, -10.48, -7.45, -4.42], depth: 1.6, rail: 'timber' }
    ],
    doors: [
      { on: [[251.13, -405.17], [245.75, -403.67]], s: 2.79, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A commercial building of 1972 (Mattastrasse 50, two storeys) under flat roofs of −4.2, −3.3 and −0.8 (batch 14 of
    // 11/1750/1010). A web search for its address found nothing of it: grey concrete, plain windows and a garage door are
    // guessed.
    id: 'w124874473', name: 'the workshops at Mattastrasse 50',
    exclude: [{ x: 279.3, z: -82.9, r: 3 }],
    floor: -14.51, storey: 3.3, base: -15.56, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.3, plinth: 0.35,
    parts: [
      { ring: [[286.29, -83.29], [276.9, -94.71], [267.59, -87.03], [269.36, -84.9], [260.75, -77.8], [261.36, -77.05], [260.99, -76.74], [269.66, -66.23], [274.38, -70.13], [276.71, -67.29], [290.28, -78.48], [287.51, -81.85]], top: -4.22 },
      { ring: [[279.03, -92.08], [286.29, -83.29], [285.45, -82.6], [286.65, -81.14], [287.52, -81.86], [288.76, -80.35], [297.73, -87.75], [288.03, -99.5]], top: -3.33 },
      { ring: [[280.92, -89.38], [269.39, -79.74], [274.49, -73.63], [286.03, -83.27]], top: -0.84 }
    ],
    roofs: [],
    outline: [[279.05, -92.1], [276.9, -94.71], [267.59, -87.03], [269.36, -84.9], [260.75, -77.8], [261.36, -77.05], [260.99, -76.74], [269.66, -66.23], [274.38, -70.13], [276.71, -67.29], [290.28, -78.48], [288.76, -80.35], [297.73, -87.75], [288.03, -99.5]],
    cornice: { out: 0.3, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[288.03, -99.5], [279.03, -92.08]], s: 5.83, w: 1.4, colour: [0.2, 0.2, 0.21] },
      { on: [[288.03, -99.5], [279.03, -92.08]], s: 3.5, w: 3.6, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  },
  {
    // A block of flats of 1973 (Hertistrasse 5, four storeys) under flat roofs of −0.3, −2.9 and −3.5, its low annexes on
    // the west (−9.8, −10.1), all in batch 0 of 11/1750/1014, which also holds the Casanna (js/einzelbauten-6.js, on
    // OpenStreetMap's outline) and the low wing between them (built apart, below). Mapillary's views of 2016 from the
    // Casanna on the north-east and of 2015 from the south-west on the Hertistrasse (sure: their bearings) show a pale
    // yellow block with white eaves and light balconies.
    id: 'w117012299', name: 'the flats at Hertistrasse 5',
    exclude: [{ x: 299.8, z: -568, r: 3 }],
    floor: -15.14, storey: 2.91, base: -16.19, colour: C.paleYellow, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[271.5, -543.65], [274.35, -545.83], [270.8, -550.95], [267.51, -548.43]], top: -10.07 },
      { ring: [[260.07, -533.51], [271.81, -543.27], [267.41, -548.56], [254.1, -537.48], [260.17, -533.67]], top: -9.76 },
      { ring: [[289.29, -557.12], [290.07, -557.66], [293.61, -552.54], [287.79, -548.5], [288.88, -546.93], [288.3, -546.52], [288.66, -546], [291.04, -547.64], [290.66, -548.19], [295.12, -551.28], [295.5, -550.73], [298.24, -552.63], [297.91, -553.1], [299.69, -554.33], [293.33, -563.52], [283.63, -556.81], [283.93, -556.38], [287.91, -559.13]], top: -3.46 },
      { ring: [[278.55, -553.4], [277.18, -555.37], [270.8, -550.96], [278.46, -539.89], [280.82, -541.53], [274.53, -550.62]], top: -2.92 },
      { ring: [[277.03, -555.6], [278.55, -553.4], [274.53, -550.62], [280.91, -541.41], [288.88, -546.93], [287.79, -548.5], [293.61, -552.54], [290.07, -557.66], [289.29, -557.12], [287.91, -559.13], [283.93, -556.38], [282.06, -559.08]], top: -0.31 }
    ],
    roofs: [],
    outline: [[277.03, -555.6], [277.19, -555.37], [270.8, -550.95], [267.51, -548.43], [267.41, -548.56], [254.1, -537.48], [260.17, -533.67], [260.07, -533.51], [271.81, -543.27], [271.5, -543.65], [274.35, -545.83], [278.46, -539.89], [280.82, -541.53], [280.91, -541.41], [288.3, -546.53], [288.66, -546], [291.04, -547.64], [290.66, -548.19], [295.12, -551.28], [295.5, -550.73], [298.24, -552.63], [297.91, -553.1], [299.69, -554.33], [293.33, -563.52], [283.63, -556.81], [282.06, -559.08]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.6, 0.6, 0.58] },
    balconies: [
      { on: [[260.07, -533.51], [271.81, -543.27]], s0: 0.5, s1: 14.75, floors: [-12.23], depth: 1.5, rail: 'metal' },
      { on: [[254.1, -537.48], [260.17, -533.67]], s0: 4.25, s1: 6.5, floors: [-12.23, -12.23], depth: 1.5, rail: 'metal' },
      { on: [[290.66, -548.19], [295.12, -551.28]], s0: 0.5, s1: 4.75, floors: [-12.23, -9.32, -6.41], depth: 1.5, rail: 'metal' },
      { on: [[280.91, -541.41], [288.88, -546.93]], s0: 0.5, s1: 8.75, floors: [-12.23, -9.32, -6.41, -3.5], depth: 1.5, rail: 'metal' },
      { on: [[270.8, -550.96], [278.46, -539.89]], s0: 6.5, s1: 12.75, floors: [-12.23], depth: 1.5, rail: 'metal' },
      { on: [[270.8, -550.96], [278.46, -539.89]], s0: 0.5, s1: 12.75, floors: [-9.32, -6.41], depth: 1.5, rail: 'metal' }
    ],
    doors: [
      { on: [[271.5, -543.65], [274.35, -545.83]], s: 1.79, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The Carlton am Golfplatz's east house (Talstrasse 48a, of 1980, five storeys) under a flat roof (−1.0) with two
    // stair heads (1.0; batch 0 of 11/1750/1013). Mapillary's view of 2013 from the north-west (sure: its bearing) shows
    // salmon render, a broad white eaves and stacks of balconies with dark brown rails, as its twin at 46a.
    id: 'w121860613', name: 'the Carlton am Golfplatz at Talstrasse 48a',
    exclude: [{ x: 296.9, z: -440.5, r: 3 }],
    floor: -16.43, storey: 3.03, base: -17.48, colour: C.salmon, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[299.64, -446.51], [299.37, -447.47], [290.55, -445.02], [291.98, -440.76], [289.21, -439.99], [288.26, -443.41], [278.81, -440.78], [279.74, -437.44], [279.03, -437.24], [280.73, -431.09], [281.62, -431.34], [283.66, -423.99], [291.53, -426.18], [292.06, -424.27], [301.66, -426.93], [300.86, -429.82], [304.4, -430.8], [303.2, -435.12], [311.35, -437.39], [310.94, -438.84], [314.91, -439.94], [312.77, -447.64], [313.6, -447.87], [311.07, -456.99], [300.72, -454.11], [302.08, -449.23], [303.04, -449.5], [302.78, -450.47], [303.21, -450.59], [304.76, -444.99], [299.44, -443.51], [298.68, -446.24]], top: -0.98 },
      { ring: [[287.84, -439.94], [289.56, -433.76], [294.94, -435.26], [293.22, -441.44]], top: 1.01 },
      { ring: [[297.88, -449.11], [299.44, -443.51], [304.76, -444.99], [303.21, -450.59]], top: 1.01 }
    ],
    roofs: [],
    outline: [[298.41, -447.2], [290.55, -445.02], [291.88, -441.07], [289.12, -440.3], [288.26, -443.41], [278.81, -440.78], [279.74, -437.44], [279.03, -437.24], [280.73, -431.09], [281.62, -431.34], [283.66, -423.99], [291.53, -426.18], [292.06, -424.27], [301.66, -426.93], [300.86, -429.82], [304.4, -430.8], [303.2, -435.12], [311.35, -437.39], [310.94, -438.84], [314.91, -439.94], [312.77, -447.64], [313.6, -447.87], [311.07, -456.99], [300.72, -454.11], [301.81, -450.2], [297.88, -449.11]],
    cornice: { out: 0.8, thick: 0.35, colour: [0.6, 0.6, 0.58] },
    balconies: [
      { on: [[283.66, -423.99], [291.53, -426.18]], s0: 0.5, s1: 7.5, floors: [-13.4, -10.37, -7.34, -4.31], depth: 1.6, rail: 'timber' },
      { on: [[292.06, -424.27], [301.66, -426.93]], s0: 0.5, s1: 9.25, floors: [-13.4, -10.37, -7.34, -4.31], depth: 1.6, rail: 'timber' },
      { on: [[300.86, -429.82], [304.4, -430.8]], s0: 0.5, s1: 3, floors: [-13.4, -10.37, -7.34, -4.31], depth: 1.6, rail: 'timber' },
      { on: [[303.2, -435.12], [311.35, -437.39]], s0: 0.5, s1: 7.75, floors: [-13.4, -10.37, -7.34, -4.31], depth: 1.6, rail: 'timber' },
      { on: [[310.94, -438.84], [314.91, -439.94]], s0: 0.5, s1: 3.5, floors: [-13.4, -10.37, -7.34, -4.31], depth: 1.6, rail: 'timber' },
      { on: [[290.55, -445.02], [291.98, -440.76]], s0: 0.5, s1: 3.75, floors: [-13.4, -10.37, -7.34, -4.31], depth: 1.6, rail: 'timber' },
      { on: [[278.81, -440.78], [279.74, -437.44]], s0: 0.5, s1: 2.75, floors: [-13.4, -10.37, -7.34, -4.31], depth: 1.6, rail: 'timber' },
      { on: [[279.03, -437.24], [280.73, -431.09]], s0: 0.5, s1: 5.75, floors: [-13.4, -10.37, -7.34, -4.31], depth: 1.6, rail: 'timber' },
      { on: [[281.62, -431.34], [283.66, -423.99]], s0: 0.5, s1: 7, floors: [-13.4, -10.37, -7.34, -4.31], depth: 1.6, rail: 'timber' },
      { on: [[300.72, -454.11], [302.08, -449.23]], s0: 0.5, s1: 4, floors: [-13.4, -10.37, -7.34, -4.31], depth: 1.6, rail: 'timber' }
    ],
    doors: [
      { on: [[314.91, -439.94], [312.77, -447.64]], s: 4, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The Golfpark's house B (Hertistrasse 6, three storeys) under one flat roof (−2.3; batch 2 of 11/1750/1012).
    // Mapillary's view of 2015 from the south-east (fairly sure: its bearing) shows a plain white block: white render and
    // plain windows; its balconies to the south are guessed.
    id: 'w124874507', name: 'the Golfpark\'s house B',
    exclude: [{ x: 381, z: -277, r: 3 }],
    floor: -15.36, storey: 3.2, base: -16.41, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[392.61, -275.08], [385.63, -288.05], [384.74, -287.57], [383.37, -290.12], [368.59, -282.17], [378.43, -263.87], [393.29, -271.86], [391.79, -274.64]], top: -2.28 }
    ],
    roofs: [],
    outline: [[392.61, -275.08], [385.63, -288.05], [384.74, -287.57], [383.37, -290.12], [368.59, -282.17], [378.43, -263.87], [393.29, -271.86], [391.79, -274.64]],
    cornice: { out: 0.3, thick: 0.25, colour: [0.6, 0.6, 0.58] },
    balconies: [
      { on: [[378.43, -263.87], [393.29, -271.86]], s0: 0.5, s1: 10.75, floors: [-12.16], depth: 1.4, rail: 'metal' },
      { on: [[378.43, -263.87], [393.29, -271.86]], s0: 0.5, s1: 16.25, floors: [-8.96, -5.76], depth: 1.4, rail: 'metal' }
    ],
    doors: [
      { on: [[392.61, -275.08], [385.63, -288.05]], s: 7.36, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The house Golfblick (Hertistrasse 13, four storeys) under a flat roof (−2.9; batch 1 of 11/1751/1013) and its
    // pitched wing on the west (batch 1 of 11/1750/1013). Mapillary's views of 2015 from the south on the Hertistrasse
    // (fairly sure: their bearing) show a white block with long balcony bands and dark rails: white render, dark timber
    // balconies.
    id: 'w124874485', name: 'the house Golfblick',
    exclude: [{ x: 387.7, z: -429.7, r: 3 }, { x: 407.9, z: -428, r: 3 }],
    floor: -16.84, storey: 2.73, base: -17.89, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[394.56, -430.6], [385.34, -422.16], [380.78, -427.14], [391.71, -437.14]], roof: 0 },
      { ring: [[413.18, -434.03], [401.2, -447.14], [388.61, -435.62], [401.63, -421.39], [402.42, -422.12], [414.63, -408.77], [427.09, -420.17], [415.18, -433.19], [411.78, -430.08], [410.45, -431.53]], top: -2.91 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [391.71, -11.55, -437.14, 380.78, -11.57, -427.14, 390.02, -11.56, -435.56],
        [391.73, -11.55, -437.12, 391.71, -11.55, -437.14, 390.02, -11.56, -435.56],
        [394.56, -11.56, -430.6, 390.02, -11.56, -435.56, 385.34, -11.57, -422.16],
        [390.02, -11.56, -435.56, 380.78, -11.57, -427.14, 385.34, -11.57, -422.16]
      ]
    }],
    outline: [[413.18, -434.03], [401.2, -447.14], [388.61, -435.62], [389.27, -434.9], [380.78, -427.14], [385.34, -422.16], [393.82, -429.92], [401.63, -421.39], [402.42, -422.12], [414.63, -408.77], [427.09, -420.17], [415.18, -433.19], [411.78, -430.08], [410.45, -431.53]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[385.34, -422.16], [394.56, -430.6]], s0: 0.5, s1: 11.25, floors: [-14.11], depth: 1.6, rail: 'timber' },
      { on: [[414.63, -408.77], [427.09, -420.17]], s0: 0.5, s1: 16.25, floors: [-14.11, -11.38, -8.65, -5.92], depth: 1.6, rail: 'timber' }
    ],
    doors: [
      { on: [[415.18, -433.19], [411.78, -430.08]], s: 2.3, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A block of flats of 1972 (Hertistrasse 27, four storeys) under a flat roof (2.8), the south half of batch 3 of
    // 11/1751/1012 (its north half is Hertistrasse 25). Mapillary's view of 2015 from the south on the Hertistrasse (sure:
    // its bearing, the block at the street's end) shows pale cream render, stacked balconies with brown rails and garage
    // doors in its foot.
    id: 'w124874499', name: 'the flats at Hertistrasse 27',
    exclude: [{ x: 426, z: -289.1, r: 3 }],
    floor: -14.56, storey: 2.84, base: -15.61, colour: C.paleCream, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[420.4, -288.32], [419.46, -288.65], [413.59, -271.86], [418.06, -270.3], [418.48, -271.5], [426.81, -268.59], [432.25, -284.19], [430.83, -284.69], [430.52, -283.81], [420.1, -287.45]], top: 2.77 }
    ],
    roofs: [],
    outline: [[420.4, -288.32], [419.46, -288.65], [413.59, -271.86], [418.06, -270.3], [418.48, -271.5], [426.81, -268.59], [432.25, -284.19], [430.83, -284.69], [430.52, -283.81], [420.1, -287.45]],
    cornice: { out: 0.4, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[413.59, -271.86], [418.06, -270.3]], s0: 0.5, s1: 4, floors: [-11.72, -8.88, -6.04, -3.2, -0.36], depth: 1.4, rail: 'timber' },
      { on: [[418.48, -271.5], [426.81, -268.59]], s0: 0.5, s1: 8.25, floors: [-11.72, -8.88, -6.04, -3.2, -0.36], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[419.46, -288.65], [413.59, -271.86]], s: 8.89, w: 1.4, colour: [0.2, 0.2, 0.21] },
      { on: [[419.46, -288.65], [413.59, -271.86]], s: 8.89, w: 2.6, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  },
  {
    // A block of flats (Hertistrasse 25, five storeys) under a flat roof (5.8), the north half of batch 3 of 11/1751/1012.
    // Mapillary's view from the south shows it behind Hertistrasse 27: beige render and brown balconies, fairly unsure.
    id: 'w124874504', name: 'the flats at Hertistrasse 25',
    exclude: [],
    floor: -15.42, storey: 2.99, base: -16.47, colour: C.beige, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[417.85, -288.23], [431.47, -283.48], [438.52, -303.68], [421.83, -309.5], [418.16, -298.98], [420.05, -298.33], [418.04, -292.56], [419.22, -292.15]], top: 5.78 }
    ],
    roofs: [],
    outline: [[417.85, -288.23], [431.47, -283.48], [438.52, -303.68], [421.83, -309.5], [418.16, -298.98], [420.05, -298.33], [418.04, -292.56], [419.22, -292.15]],
    cornice: { out: 0.4, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[421.83, -309.5], [418.16, -298.98]], s0: 0.5, s1: 10.5, floors: [-12.43, -9.44, -6.45, -3.46, -0.47, 2.52], depth: 1.4, rail: 'timber' },
      { on: [[420.05, -298.33], [418.04, -292.56]], s0: 0.5, s1: 5.5, floors: [-12.43, -9.44, -6.45, -3.46, -0.47, 2.52], depth: 1.4, rail: 'timber' },
      { on: [[419.22, -292.15], [417.85, -288.23]], s0: 0.5, s1: 3.5, floors: [-12.43, -9.44, -6.45, -3.46, -0.47, 2.52], depth: 1.4, rail: 'timber' },
      { on: [[431.47, -283.48], [438.52, -303.68]], s0: 0.5, s1: 20.75, floors: [-9.44, -6.45, -3.46, -0.47, 2.52], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[420.05, -298.33], [418.04, -292.56]], s: 3.06, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house without an address in the register under flat roofs stepping from −0.4 to −5.8 and −11.2 (batch 4 of
    // 11/1751/1013). No photograph found: broken white render and light balconies to the south are guessed.
    id: 'w124874494', name: 'the stepped house on the Hertistrasse',
    exclude: [{ x: 434.2, z: -472, r: 3 }],
    floor: -17.15, storey: 2.74, base: -18.2, colour: C.offWhite, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[440.45, -456.41], [440.35, -455.92], [445.48, -455.21], [452.05, -471.09], [448.47, -474.68], [449.72, -476.25], [441.17, -485.64], [441.76, -486.47], [439.41, -489.29], [433.47, -484.35], [439.92, -475.97], [435.92, -471.77], [436.1, -471.59], [440.67, -476.03], [449.35, -467.09], [441.06, -459.05], [441.02, -456.42]], top: -11.24 },
      { ring: [[449.35, -467.09], [440.67, -476.03], [436.1, -471.59], [436.8, -470.87], [431.13, -465.32], [436.23, -460.06], [435.26, -459.12], [437.98, -456.32], [441.02, -456.43], [441.06, -459.05]], top: -5.8 },
      { ring: [[426.87, -461.15], [436.8, -470.87], [426.19, -481.71], [416.26, -471.99]], top: -0.4 }
    ],
    roofs: [],
    outline: [[426.87, -461.15], [431.13, -465.32], [436.23, -460.06], [435.26, -459.12], [437.98, -456.32], [440.45, -456.41], [440.35, -455.92], [445.48, -455.21], [452.05, -471.09], [448.47, -474.68], [449.72, -476.25], [441.17, -485.64], [441.76, -486.47], [439.41, -489.29], [433.47, -484.35], [439.92, -475.97], [435.92, -471.77], [426.19, -481.71], [416.26, -471.99]],
    cornice: { out: 0.4, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[440.35, -455.92], [445.48, -455.21]], s0: 0.5, s1: 4.5, floors: [-14.41], depth: 1.4, rail: 'metal' }
    ],
    doors: [
      { on: [[439.41, -489.29], [433.47, -484.35]], s: 3.86, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house of three storeys (Hertistrasse 19a) under one flat roof (−4.3; batch 5 of 11/1751/1013). Mapillary's view
    // from the south-west shows a yellow house under a steep roof further off, not this one: cream render, brown shutters
    // and timber balconies are guessed.
    id: 'w124874514', name: 'the house at Hertistrasse 19a',
    exclude: [{ x: 440.9, z: -393.1, r: 3 }],
    floor: -15.97, storey: 2.84, base: -17.02, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[432.29, -392.69], [432.66, -391.28], [430.15, -390.61], [432.72, -380.4], [448.38, -384.34], [446.16, -392.5], [451.56, -394.08], [448.64, -405.66], [433.43, -401.83], [434.5, -396.51]], top: -4.32 }
    ],
    roofs: [],
    outline: [[432.29, -392.69], [432.66, -391.28], [430.15, -390.61], [432.72, -380.4], [448.38, -384.34], [446.16, -392.5], [451.56, -394.08], [448.64, -405.66], [433.43, -401.83], [434.5, -396.51]],
    cornice: { out: 0.6, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[432.72, -380.4], [448.38, -384.34]], s0: 0.5, s1: 15.5, floors: [-13.13, -10.29, -7.45], depth: 1.4, rail: 'timberWhite' },
      { on: [[446.16, -392.5], [451.56, -394.08]], s0: 0.5, s1: 5, floors: [-13.13, -10.29, -7.45], depth: 1.4, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[448.64, -405.66], [433.43, -401.83]], s: 7.84, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A block of flats of 1973 (Hertistrasse 11a, three storeys) under flat roofs of −3.3 and −3.6 (batch 0 of
    // 11/1751/1013). No photograph found: light grey render, green shutters and timber balconies are guessed.
    id: 'w124874475', name: 'the flats at Hertistrasse 11a',
    exclude: [{ x: 457.6, z: -443.6, r: 3 }],
    floor: -16.06, storey: 3.12, base: -17.11, colour: C.lightGrey, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[457.92, -430.97], [445.8, -444.91], [444.41, -443.71], [456.58, -429.71]], top: -3.63 },
      { ring: [[449.55, -450.47], [450.69, -449.17], [445.8, -444.92], [457.92, -430.97], [465.67, -437.7], [466.82, -436.38], [469.34, -438.56], [468.17, -439.9], [470.84, -442.22], [457.6, -457.46]], top: -3.29 }
    ],
    roofs: [],
    outline: [[449.55, -450.47], [450.69, -449.17], [444.41, -443.71], [456.58, -429.71], [457.92, -430.97], [465.67, -437.7], [466.82, -436.38], [469.34, -438.56], [468.17, -439.9], [470.84, -442.22], [457.6, -457.46]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[457.92, -430.97], [465.67, -437.7]], s0: 0.5, s1: 9.75, floors: [-12.94, -9.82, -6.7], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[468.17, -439.9], [470.84, -442.22]], s: 1.77, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The house Auf der Matta (Hertistrasse 19b, three storeys) under one flat roof (−2.8; batch 2 of 11/1751/1012). A web
    // search for its name found nothing of it: pale cream render, brown shutters, timber balconies and dark eaves are
    // guessed.
    id: 'w124874471', name: 'the house Auf der Matta at Hertistrasse 19b',
    exclude: [{ x: 466, z: -372, r: 3 }],
    floor: -15.05, storey: 2.99, base: -16.1, colour: C.paleCream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[471.87, -381.28], [467.99, -377.02], [461.8, -382.65], [451.07, -370.85], [459.1, -363.54], [460.99, -365.61], [462.24, -364.48], [466.45, -364.82], [470.24, -361.29], [480.93, -373.03]], top: -2.81 }
    ],
    roofs: [],
    outline: [[471.87, -381.28], [467.99, -377.02], [461.8, -382.65], [451.07, -370.85], [459.1, -363.54], [460.99, -365.61], [462.24, -364.48], [466.45, -364.82], [470.24, -361.29], [480.93, -373.03]],
    cornice: { out: 0.6, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[451.07, -370.85], [459.1, -363.54]], s0: 0.5, s1: 10.25, floors: [-12.06, -9.07, -6.08], depth: 1.5, rail: 'timber' },
      { on: [[462.24, -364.48], [466.45, -364.82]], s0: 0.5, s1: 3.5, floors: [-12.06, -9.07, -6.08], depth: 1.5, rail: 'timber' },
      { on: [[466.45, -364.82], [470.24, -361.29]], s0: 0.5, s1: 4.5, floors: [-12.06, -9.07, -6.08], depth: 1.5, rail: 'timber' },
      { on: [[470.24, -361.29], [480.93, -373.03]], s0: 0.5, s1: 15.25, floors: [-12.06, -9.07, -6.08], depth: 1.5, rail: 'timber' }
    ],
    doors: [
      { on: [[451.07, -370.85], [459.1, -363.54]], s: 5.43, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The house Auf der Matta's second block (Hertistrasse 19c, three storeys) under one flat roof (−2.8; batch 2 of
    // 11/1751/1013): built as its twin at 19b.
    id: 'w124874517', name: 'the house Auf der Matta at Hertistrasse 19c',
    exclude: [{ x: 477.2, z: -412.4, r: 3 }],
    floor: -15.75, storey: 3.15, base: -16.8, colour: C.paleCream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[468.5, -403.55], [477.49, -394.83], [490.24, -407.95], [481.77, -416.17], [486.29, -420.82], [476.99, -429.88], [464.15, -416.67], [469.56, -411.12], [468.76, -410.41], [468.91, -406.93], [469.63, -407.05], [469.58, -404.66]], top: -2.84 }
    ],
    roofs: [],
    outline: [[468.5, -403.55], [477.49, -394.83], [490.24, -407.95], [481.77, -416.17], [486.29, -420.82], [476.99, -429.88], [464.15, -416.67], [469.56, -411.12], [468.76, -410.41], [468.91, -406.93], [469.63, -407.05], [469.58, -404.66]],
    cornice: { out: 0.6, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[468.5, -403.55], [477.49, -394.83]], s0: 0.5, s1: 12, floors: [-12.6, -9.45, -6.3], depth: 1.5, rail: 'timber' },
      { on: [[477.49, -394.83], [490.24, -407.95]], s0: 0.5, s1: 17.75, floors: [-12.6, -9.45, -6.3], depth: 1.5, rail: 'timber' },
      { on: [[481.77, -416.17], [486.29, -420.82]], s0: 0.5, s1: 5.75, floors: [-12.6, -9.45, -6.3], depth: 1.5, rail: 'timber' }
    ],
    doors: [
      { on: [[476.99, -429.88], [464.15, -416.67]], s: 9.21, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A large house without an address in the register under hipped roofs of several heights (batches 10, 14 and 5 of
    // 11/1751/1011, one outline under all of them). No photograph found: broken white render, green shutters, balconies to
    // the south and a dark roof are guessed.
    id: 'w124874516', name: 'the house under the big roofs east of the Mattastrasse',
    exclude: [{ x: 461.9, z: -188.2, r: 3 }, { x: 478.8, z: -200.8, r: 3 }, { x: 483.3, z: -212.8, r: 3 }],
    floor: -11.14, storey: 2.94, base: -12.19, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[458.25, -190.37], [458.65, -190.77], [458.45, -193.97], [468.65, -194.57], [470.65, -194.77], [471.25, -195.17], [475.65, -205.17], [474.65, -206.97], [472.85, -212.57], [486.85, -217.57], [487.85, -217.57], [491.45, -218.97], [492.05, -218.77], [498.85, -199.17], [498.65, -198.37], [499.85, -185.57], [487.85, -184.57], [487.45, -190.77], [487.05, -192.17], [482.85, -192.17], [481.85, -190.77], [480.85, -187.57], [479.05, -186.17], [478.85, -183.37], [459.25, -182.17]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [463.7, 6.48, -185.59, 458.25, 7.34, -187.73, 463.48, 6.4, -185.32],
        [463.48, 6.4, -185.32, 458.25, 7.34, -187.73, 458.33, 6.4, -184.74],
        [458.33, 6.4, -184.74, 458.25, 7.34, -187.73, 458, 7.34, -187.7],
        [458, 7.34, -187.7, 458.25, 7.34, -187.73, 457.65, 6.4, -190.82],
        [457.65, 6.4, -190.82, 458.25, 7.34, -187.73, 463.07, 6.4, -191.43],
        [463.07, 6.4, -191.43, 458.25, 7.34, -187.73, 463.31, 6.47, -191.2],
        [463.31, 6.47, -191.2, 458.25, 7.34, -187.73, 466.05, 7.34, -188.61],
        [458.25, 7.34, -187.73, 463.7, 6.48, -185.59, 466.05, 7.34, -188.61],
        [469.02, 8.24, -183.21, 469.56, 8, -185.53, 468.4, 8.24, -192.44],
        [466.53, 7.65, -194.13, 468.4, 8.24, -192.44, 470.25, 7.57, -194.38],
        [474.1, 6.31, -192.61, 471.65, 7.08, -195.08, 473.17, 6.64, -191.96],
        [471.65, 7.08, -195.08, 470.25, 7.57, -194.38, 473.17, 6.64, -191.96],
        [470.25, 7.57, -194.38, 468.4, 8.24, -192.44, 473.17, 6.64, -191.96],
        [468.4, 8.24, -192.44, 469.56, 8, -185.53, 473.17, 6.64, -191.96],
        [475.65, 6.64, -193.71, 473.17, 6.64, -191.96, 477.48, 8, -191.1],
        [473.17, 6.64, -191.96, 469.56, 8, -185.53, 477.48, 8, -191.1],
        [480.45, 6.38, -186.87, 479.98, 6.64, -187.53, 478.57, 6.38, -185.54],
        [479.98, 6.64, -187.53, 477.48, 8, -191.1, 478.57, 6.38, -185.54],
        [478.57, 6.38, -185.54, 477.48, 8, -191.1, 475.91, 6.38, -183.68],
        [469.75, 7.39, -183.26, 470.42, 7.02, -182.31, 473.19, 6.82, -183.5],
        [470.42, 7.02, -182.31, 474.33, 6.38, -182.57, 473.19, 6.82, -183.5],
        [474.33, 6.38, -182.57, 475.91, 6.38, -183.68, 473.19, 6.82, -183.5],
        [475.91, 6.38, -183.68, 477.48, 8, -191.1, 473.19, 6.82, -183.5],
        [477.48, 8, -191.1, 469.56, 8, -185.53, 473.19, 6.82, -183.5],
        [469.56, 8, -185.53, 469.02, 8.24, -183.21, 473.19, 6.82, -183.5],
        [478.29, 5.06, -185.34, 475.91, 5.9, -183.68, 478.35, 5.04, -185.28],
        [478.5, 4.96, -186.57, 478.58, 4.96, -185.43, 479.46, 4.62, -187.2],
        [479.46, 4.62, -187.2, 478.58, 4.96, -185.43, 479.75, 4.62, -182.93],
        [478.58, 4.96, -185.43, 478.35, 5.04, -185.28, 479.75, 4.62, -182.93],
        [478.35, 5.04, -185.28, 475.91, 5.9, -183.68, 479.75, 4.62, -182.93],
        [475.91, 5.9, -183.68, 473.19, 6.82, -183.5, 479.75, 4.62, -182.93],
        [479.75, 4.62, -182.93, 473.19, 6.82, -183.5, 469.09, 8.24, -182.22],
        [473.19, 6.82, -183.5, 469.02, 8.24, -183.21, 469.09, 8.24, -182.22],
        [458.55, 4.74, -185.02, 458.73, 4.73, -181.52, 459.49, 5.06, -185.12],
        [459.49, 5.06, -185.12, 458.73, 4.73, -181.52, 463.7, 6.49, -185.59],
        [458.73, 4.73, -181.52, 469.09, 8.24, -182.22, 463.7, 6.49, -185.59],
        [469.09, 8.24, -182.22, 469.02, 8.24, -183.21, 463.7, 6.49, -185.59],
        [463.7, 6.49, -185.59, 469.02, 8.24, -183.21, 466.05, 7.36, -188.61],
        [469.02, 8.24, -183.21, 468.4, 8.24, -192.44, 466.05, 7.36, -188.61],
        [466.05, 7.36, -188.61, 468.4, 8.24, -192.44, 463.31, 6.49, -191.2],
        [468.4, 8.24, -192.44, 466.53, 7.65, -194.13, 463.31, 6.49, -191.2],
        [458.12, 4.73, -190.62, 459.11, 5.06, -190.73, 457.86, 4.73, -194.54],
        [459.11, 5.06, -190.73, 463.31, 6.49, -191.2, 457.86, 4.73, -194.54],
        [457.86, 4.73, -194.54, 463.31, 6.49, -191.2, 465.49, 7.32, -195.06],
        [463.31, 6.49, -191.2, 466.53, 7.65, -194.13, 465.49, 7.32, -195.06],
        [466.53, 7.65, -194.13, 470.25, 7.57, -194.38, 465.49, 7.32, -195.06],
        [465.49, 7.32, -195.06, 470.25, 7.57, -194.38, 471.28, 7.2, -195.45],
        [470.25, 7.57, -194.38, 471.65, 7.08, -195.08, 471.28, 7.2, -195.45],
        [476.24, 4.57, -195.8, 475.85, 4.72, -196.06, 475.11, 4.56, -193.32],
        [474.1, 4.75, -192.61, 475.11, 4.56, -193.32, 472.92, 5.24, -193.79],
        [475.11, 4.56, -193.32, 475.85, 4.72, -196.06, 472.92, 5.24, -193.79],
        [471.35, 4.29, -194.45, 471.65, 4.29, -195.08, 470.21, 3.73, -194.37],
        [470.21, 3.73, -194.37, 471.65, 4.29, -195.08, 473.85, 3.73, -202.1],
        [474.76, 4.29, -201.67, 473.85, 3.73, -202.1, 474.43, 4.29, -200.97],
        [473.85, 3.73, -202.1, 471.65, 4.29, -195.08, 474.43, 4.29, -200.97],
        [474.43, 4.29, -200.97, 471.65, 4.29, -195.08, 474.75, 4.49, -200.82],
        [474.75, 4.49, -200.82, 471.65, 4.29, -195.08, 475.97, 5.24, -200.26],
        [471.65, 4.29, -195.08, 472.92, 5.24, -193.79, 475.97, 5.24, -200.26],
        [472.92, 5.24, -193.79, 475.85, 4.72, -196.06, 475.97, 5.24, -200.26],
        [476.47, 5.07, -200.04, 475.97, 5.24, -200.26, 477.06, 4.68, -198.32],
        [475.97, 5.24, -200.26, 475.85, 4.72, -196.06, 477.06, 4.68, -198.32],
        [479.82, 5.09, -195.93, 480.9, 5.32, -197.04, 479.57, 5.24, -196.33],
        [479.57, 5.24, -196.33, 480.9, 5.32, -197.04, 481, 5.38, -197.27],
        [480.9, 5.32, -197.04, 481.34, 5.56, -197.49, 481, 5.38, -197.27],
        [498.35, 3.86, -198.47, 499.46, 3.86, -198.85, 498.3, 4.08, -199.14],
        [499.46, 3.86, -198.85, 499.24, 4.09, -199.5, 498.3, 4.08, -199.14],
        [498.3, 4.08, -199.14, 499.24, 4.09, -199.5, 498.28, 4.11, -199.22],
        [498.28, 4.11, -199.22, 499.24, 4.09, -199.5, 498.13, 4.27, -199.67],
        [499.24, 4.09, -199.5, 496.64, 6.75, -207.02, 498.13, 4.27, -199.67],
        [483.26, 6.75, -202.39, 485.52, 8.09, -206.61, 477.92, 8.25, -204.38],
        [478.11, 5.08, -213.83, 475.07, 6.75, -207.46, 479.5, 6.49, -209.82],
        [479.5, 6.49, -209.82, 475.07, 6.75, -207.46, 480.54, 6.75, -209.35],
        [475.07, 6.75, -207.46, 475.8, 7.41, -205.92, 480.54, 6.75, -209.35],
        [475.8, 7.41, -205.92, 477.92, 8.25, -204.38, 480.54, 6.75, -209.35],
        [480.54, 6.75, -209.35, 477.92, 8.25, -204.38, 485.43, 8.01, -207.61],
        [487.37, 5.08, -217.03, 488.75, 6.49, -213.02, 493.25, 6.75, -213.75],
        [488.75, 6.49, -213.02, 488.22, 6.75, -212.01, 493.25, 6.75, -213.75],
        [493.25, 6.75, -213.75, 488.22, 6.75, -212.01, 493.6, 7.17, -212.74],
        [495.36, 7.17, -207.65, 493.6, 7.17, -212.74, 492.07, 8.25, -209.28],
        [493.6, 7.17, -212.74, 488.22, 6.75, -212.01, 492.07, 8.25, -209.28],
        [488.22, 6.75, -212.01, 485.43, 8.01, -207.61, 492.07, 8.25, -209.28],
        [485.43, 8.01, -207.61, 477.92, 8.25, -204.38, 492.07, 8.25, -209.28],
        [477.92, 8.25, -204.38, 485.52, 8.09, -206.61, 492.07, 8.25, -209.28],
        [492.07, 8.25, -209.28, 485.52, 8.09, -206.61, 486.06, 8.04, -206.68],
        [486.06, 8.04, -206.68, 485.52, 8.09, -206.61, 485.68, 8.17, -206.58],
        [485.52, 8.09, -206.61, 483.26, 6.75, -202.39, 485.68, 8.17, -206.58],
        [489.51, 4.62, -185.16, 497.97, 4.69, -185.86, 493.23, 6.15, -189.52],
        [497.97, 4.69, -185.86, 499.16, 4.23, -188.65, 493.23, 6.15, -189.52],
        [493.23, 6.15, -189.52, 499.16, 4.23, -188.65, 492.99, 6.15, -192.5],
        [492.99, 6.15, -192.5, 499.16, 4.23, -188.65, 492.93, 6.15, -193.09],
        [486.41, 8.17, -197.74, 492.93, 6.15, -193.09, 486.41, 8.17, -197.81],
        [486.41, 8.17, -197.81, 492.93, 6.15, -193.09, 486.39, 8.17, -198.04],
        [486.39, 8.17, -198.04, 492.93, 6.15, -193.09, 490.15, 6.75, -204.77],
        [490.15, 6.75, -204.77, 492.93, 6.15, -193.09, 498.13, 4.27, -199.67],
        [494.95, 3.9, -209.74, 494.65, 3.9, -209.71, 495.19, 4.97, -209.15],
        [494.65, 3.9, -209.71, 494.87, 5.08, -209.07, 495.19, 4.97, -209.15],
        [494.87, 5.08, -209.07, 495.7, 4.87, -206.68, 495.19, 4.97, -209.15],
        [495.19, 4.97, -209.15, 495.7, 4.87, -206.68, 499.24, 3.9, -199.5],
        [495.7, 4.87, -206.68, 498.13, 4.27, -199.67, 499.24, 3.9, -199.5],
        [499.24, 3.9, -199.5, 498.13, 4.27, -199.67, 499.41, 3.9, -197.74],
        [498.13, 4.27, -199.67, 492.93, 6.15, -193.09, 499.41, 3.9, -197.74],
        [492.93, 6.15, -193.09, 499.16, 4.23, -188.65, 499.41, 3.9, -197.74],
        [499.41, 3.9, -197.74, 499.16, 4.23, -188.65, 500.23, 3.9, -187.89],
        [499.16, 4.23, -188.65, 497.97, 4.69, -185.86, 500.23, 3.9, -187.89],
        [500.46, 3.9, -185.06, 500.23, 3.9, -187.89, 499.14, 4.33, -184.95],
        [500.23, 3.9, -187.89, 497.97, 4.69, -185.86, 499.14, 4.33, -184.95],
        [499.14, 4.33, -184.95, 497.97, 4.69, -185.86, 488.59, 4.24, -184.08],
        [497.97, 4.69, -185.86, 489.51, 4.62, -185.16, 488.59, 4.24, -184.08],
        [487.59, 4.14, -192.83, 486.59, 3.76, -192.76, 488.1, 4.14, -186.72],
        [486.59, 3.76, -192.76, 487.32, 3.76, -183.98, 488.1, 4.14, -186.72],
        [487.32, 3.76, -183.98, 488.59, 4.24, -184.08, 488.1, 4.14, -186.72],
        [488.1, 4.14, -186.72, 488.59, 4.24, -184.08, 488.12, 4.15, -186.72],
        [488.59, 4.24, -184.08, 489.51, 4.62, -185.16, 488.12, 4.15, -186.72],
        [489.51, 4.62, -185.16, 493.23, 6.15, -189.52, 488.12, 4.15, -186.72],
        [493.23, 6.15, -189.52, 492.98, 6.15, -192.51, 488.12, 4.15, -186.72],
        [487.4, 4.15, -186.67, 488.1, 4.15, -186.72, 487.17, 6.03, -191.8],
        [488.1, 4.15, -186.72, 488.12, 4.15, -186.72, 487.17, 6.03, -191.8],
        [488.12, 4.15, -186.72, 492.98, 6.15, -192.51, 487.17, 6.03, -191.8],
        [492.98, 6.15, -192.51, 492.93, 6.36, -193.09, 487.17, 6.03, -191.8],
        [492.93, 6.36, -193.09, 486.41, 8.22, -197.74, 487.17, 6.03, -191.8],
        [482.14, 6.39, -192.46, 481.76, 6.03, -191.46, 482.2, 6.39, -192.46],
        [481.76, 6.03, -191.46, 482.85, 6.02, -191.5, 482.2, 6.39, -192.46],
        [482.85, 6.02, -191.5, 487.17, 6.03, -191.8, 482.2, 6.39, -192.46],
        [487.17, 6.03, -191.8, 486.41, 8.22, -197.74, 482.2, 6.39, -192.46],
        [482.2, 6.39, -192.46, 486.41, 8.22, -197.74, 480.9, 7.11, -194.35],
        [480.9, 7.28, -194.35, 480.59, 7.49, -194.81, 479.95, 7.44, -193.37],
        [480.59, 7.49, -194.81, 479.2, 7.19, -193.88, 479.95, 7.44, -193.37],
        [480.9, 7.28, -194.35, 479.95, 7.44, -193.37, 482.2, 6.42, -192.46],
        [479.95, 7.44, -193.37, 481.44, 6.33, -190.62, 482.2, 6.42, -192.46],
        [482.2, 6.42, -192.46, 481.44, 6.33, -190.62, 482.85, 5.99, -191.5],
        [482.85, 5.99, -191.5, 481.44, 6.33, -190.62, 481.17, 5.99, -187.11],
        [478.35, 5.99, -185.28, 478.58, 5.99, -185.43, 478.32, 6.03, -185.37],
        [478.32, 6.03, -185.37, 478.58, 5.99, -185.43, 478.57, 6.03, -185.54],
        [478.58, 5.99, -185.43, 481.17, 5.99, -187.11, 478.57, 6.03, -185.54],
        [478.5, 6.43, -186.57, 478.57, 6.03, -185.54, 479.95, 6.43, -187.51],
        [478.57, 6.03, -185.54, 481.17, 5.99, -187.11, 479.95, 6.43, -187.51],
        [479.95, 6.43, -187.51, 481.17, 5.99, -187.11, 479.98, 6.42, -187.53],
        [481.17, 5.99, -187.11, 481.44, 6.33, -190.62, 479.98, 6.42, -187.53],
        [479.98, 6.42, -187.53, 481.44, 6.33, -190.62, 478.92, 6.94, -189.05],
        [478.92, 6.94, -189.05, 481.44, 6.33, -190.62, 478.37, 7.3, -189.84],
        [481.44, 6.33, -190.62, 479.95, 7.44, -193.37, 478.37, 7.3, -189.84],
        [478.37, 7.3, -189.84, 479.95, 7.44, -193.37, 476.71, 6.65, -192.2],
        [479.95, 7.44, -193.37, 479.2, 7.19, -193.88, 476.71, 6.65, -192.2],
        [475.11, 5.99, -193.32, 475.65, 6.11, -193.71, 476.24, 5.99, -195.8],
        [476.24, 5.99, -195.8, 475.65, 6.11, -193.71, 478.58, 6.94, -194.3],
        [475.65, 6.11, -193.71, 476.71, 6.65, -192.2, 478.58, 6.94, -194.3],
        [476.71, 6.65, -192.2, 479.2, 7.19, -193.88, 478.58, 6.94, -194.3],
        [479.82, 7.09, -195.93, 479.56, 6.96, -196.31, 479.36, 7.02, -195.46],
        [479.56, 6.96, -196.31, 478.58, 6.94, -194.3, 479.36, 7.02, -195.46],
        [479.36, 7.02, -195.46, 478.58, 6.94, -194.3, 479.42, 7.18, -194.45],
        [478.58, 6.94, -194.3, 479.2, 7.19, -193.88, 479.42, 7.18, -194.45],
        [479.2, 7.19, -193.88, 480.59, 7.49, -194.81, 479.42, 7.18, -194.45],
        [480.59, 7.49, -194.81, 480.39, 7.39, -195.09, 479.42, 7.18, -194.45],
        [479.42, 7.18, -194.45, 480.39, 7.39, -195.09, 479.36, 7.55, -195.46],
        [479.36, 7.55, -195.46, 480.39, 7.39, -195.09, 481.34, 8.25, -197.49],
        [480.39, 7.39, -195.09, 480.59, 7.28, -194.81, 481.34, 8.25, -197.49],
        [480.59, 7.28, -194.81, 480.9, 7.11, -194.35, 481.34, 8.25, -197.49],
        [480.9, 7.11, -194.35, 486.41, 8.22, -197.74, 481.34, 8.25, -197.49],
        [486.41, 8.22, -197.74, 486.41, 8.25, -197.81, 481.34, 8.25, -197.49],
        [486.41, 8.25, -197.81, 486.39, 8.17, -198.03, 481.34, 8.25, -197.49],
        [480.59, 7.51, -194.81, 479.87, 7.71, -194.32, 479.98, 7.66, -194.33],
        [480.59, 7.5, -194.8, 479.98, 7.66, -194.33, 480.38, 7.5, -194.34],
        [479.57, 8.25, -196.33, 480.59, 7.51, -194.81, 481.34, 8.25, -197.49],
        [481.34, 8.25, -197.49, 480.59, 7.5, -194.8, 480.9, 7.28, -194.35],
        [480.59, 7.5, -194.8, 480.38, 7.5, -194.34, 480.9, 7.28, -194.35],
        [480.9, 7.28, -194.35, 480.38, 7.5, -194.34, 479.95, 7.44, -193.37],
        [480.38, 7.5, -194.34, 479.98, 7.66, -194.33, 479.95, 7.44, -193.37],
        [479.98, 7.66, -194.33, 479.87, 7.71, -194.32, 479.95, 7.44, -193.37],
        [479.95, 7.44, -193.37, 479.87, 7.71, -194.32, 478.58, 8.25, -194.3],
        [479.87, 7.71, -194.32, 480.59, 7.51, -194.81, 478.58, 8.25, -194.3],
        [480.59, 7.51, -194.81, 479.57, 8.25, -196.33, 478.58, 8.25, -194.3],
        [478.58, 8.25, -194.3, 479.57, 8.25, -196.33, 475.85, 6.75, -196.06],
        [475.85, 6.75, -196.06, 479.57, 8.25, -196.33, 477.63, 7.18, -199.37],
        [479.57, 8.25, -196.33, 481.34, 8.25, -197.49, 477.63, 7.18, -199.37],
        [477.63, 7.18, -199.37, 481.34, 8.25, -197.49, 479.03, 7.18, -200.46],
        [479.03, 7.18, -200.46, 481.34, 8.25, -197.49, 484.23, 7.18, -200.79],
        [481.34, 8.25, -197.49, 486.39, 8.17, -198.03, 484.23, 7.18, -200.79],
        [486.39, 8.17, -198.03, 485.68, 8.17, -206.58, 484.23, 7.18, -200.79],
        [485.68, 8.17, -206.58, 483.26, 6.75, -202.39, 484.23, 7.18, -200.79],
        [484.23, 7.18, -200.79, 483.26, 6.75, -202.39, 482.51, 6.29, -200.68],
        [482.51, 6.29, -200.68, 483.26, 6.75, -202.39, 479.03, 6.6, -200.46],
        [477.06, 6.14, -198.32, 477.63, 6.41, -199.37, 476.47, 6.75, -200.04],
        [477.63, 6.41, -199.37, 479.03, 6.6, -200.46, 476.47, 6.75, -200.04],
        [479.03, 6.6, -200.46, 483.26, 6.75, -202.39, 476.47, 6.75, -200.04],
        [483.26, 6.75, -202.39, 477.92, 8.25, -204.38, 476.47, 6.75, -200.04],
        [476.47, 6.75, -200.04, 477.92, 8.25, -204.38, 474.75, 7.29, -200.82],
        [473.37, 6.76, -201.45, 474.43, 7.16, -200.97, 474.99, 7.15, -205.28],
        [474.43, 7.16, -200.97, 474.75, 7.29, -200.82, 474.99, 7.15, -205.28],
        [474.75, 7.29, -200.82, 477.92, 8.25, -204.38, 474.99, 7.15, -205.28],
        [477.92, 8.25, -204.38, 475.8, 7.41, -205.92, 474.99, 7.15, -205.28],
        [474.99, 7.15, -205.28, 475.8, 7.41, -205.92, 474.12, 6.75, -207.13],
        [475.8, 7.41, -205.92, 475.07, 6.75, -207.46, 474.12, 6.75, -207.13],
        [474.12, 6.75, -207.13, 475.07, 6.75, -207.46, 472.15, 4.75, -212.83],
        [475.07, 6.75, -207.46, 478.11, 5.08, -213.83, 472.15, 4.75, -212.83],
        [478.11, 5.08, -213.83, 477.81, 4.79, -214.68, 472.15, 4.75, -212.83],
        [472.15, 4.75, -212.83, 477.81, 4.79, -214.68, 492.22, 4.75, -219.77],
        [477.81, 4.79, -214.68, 487.07, 4.79, -217.88, 492.22, 4.75, -219.77],
        [487.07, 4.79, -217.88, 487.37, 5.08, -217.03, 492.22, 4.75, -219.77],
        [487.37, 5.08, -217.03, 493.25, 6.75, -213.75, 492.22, 4.75, -219.77],
        [492.22, 4.75, -219.77, 493.25, 6.75, -213.75, 494.2, 6.75, -214.08],
        [493.25, 6.75, -213.75, 493.6, 7.17, -212.74, 494.2, 6.75, -214.08],
        [494.2, 6.75, -214.08, 493.6, 7.17, -212.74, 496.64, 6.75, -207.02],
        [493.6, 7.17, -212.74, 495.36, 7.17, -207.65, 496.64, 6.75, -207.02],
        [496.64, 6.75, -207.02, 495.36, 7.17, -207.65, 495.7, 6.75, -206.68],
        [495.7, 6.75, -206.68, 495.36, 7.17, -207.65, 495.66, 6.75, -206.68],
        [495.66, 6.75, -206.68, 495.36, 7.17, -207.65, 490.15, 6.75, -204.77],
        [495.36, 7.17, -207.65, 492.07, 8.25, -209.28, 490.15, 6.75, -204.77],
        [492.07, 8.25, -209.28, 486.06, 8.04, -206.68, 490.15, 6.75, -204.77],
        [486.06, 8.04, -206.68, 485.68, 8.17, -206.58, 490.15, 6.75, -204.77],
        [485.68, 8.17, -206.58, 486.39, 8.17, -198.04, 490.15, 6.75, -204.77],
        [490.15, 6.75, -204.77, 498.13, 4.27, -199.67, 495.7, 6.75, -206.68],
        [498.13, 4.27, -199.67, 496.64, 6.75, -207.02, 495.7, 6.75, -206.68],
        [458.42, 4.73, -186.18, 458.73, 4.73, -181.52, 458.55, 4.74, -185.02],
        [492.98, 6.15, -192.51, 493.23, 6.15, -189.52, 492.99, 6.15, -192.5],
        [482.35, 8.2, -216.51, 482.43, 8.2, -216.28, 487.23, 6.6, -218.2],
        [488.91, 6.6, -213.32, 487.23, 6.6, -218.2, 488.84, 6.64, -213.2],
        [487.23, 6.6, -218.2, 482.43, 8.2, -216.28, 488.84, 6.64, -213.2],
        [488.84, 6.64, -213.2, 482.43, 8.2, -216.28, 488.75, 6.68, -213.02],
        [488.75, 6.68, -213.02, 482.43, 8.2, -216.28, 488.22, 6.94, -212.01],
        [488.22, 6.94, -212.01, 482.43, 8.2, -216.28, 485.43, 8.2, -207.61],
        [485.43, 8.2, -207.61, 482.43, 8.2, -216.28, 480.54, 6.94, -209.35],
        [480.54, 6.94, -209.35, 482.43, 8.2, -216.28, 479.5, 6.68, -209.82],
        [479.18, 6.6, -209.96, 479.5, 6.68, -209.82, 477.5, 6.6, -214.83],
        [479.5, 6.68, -209.82, 482.43, 8.2, -216.28, 477.5, 6.6, -214.83],
        [482.43, 8.2, -216.28, 482.35, 8.2, -216.51, 477.5, 6.6, -214.83]
      ]
    }],
    steps: [
      [480.9, 7.28, -194.35, 480.9, 7.11, -194.35, 480.59, 7.28, -194.81],
      [478.58, 6.94, -194.3, 478.58, 8.25, -194.3, 479.56, 6.96, -196.31],
      [478.58, 8.25, -194.3, 479.57, 8.25, -196.33, 479.56, 6.96, -196.31],
      [479.56, 5.23, -196.31, 479.56, 6.96, -196.31, 479.57, 5.24, -196.33],
      [479.56, 6.96, -196.31, 479.57, 8.25, -196.33, 479.57, 5.24, -196.33],
      [479.57, 5.24, -196.33, 479.57, 8.25, -196.33, 481, 5.38, -197.27],
      [481.34, 5.56, -197.49, 481, 5.38, -197.27, 481.34, 8.25, -197.49],
      [481, 5.38, -197.27, 479.57, 8.25, -196.33, 481.34, 8.25, -197.49],
      [480.9, 7.28, -194.35, 480.9, 7.11, -194.35, 481.34, 8.25, -197.49],
      [492.99, 6.15, -192.5, 492.93, 6.15, -193.09, 492.93, 6.36, -193.09],
      [492.93, 6.15, -193.09, 486.41, 8.17, -197.74, 492.93, 6.36, -193.09],
      [492.93, 6.36, -193.09, 486.41, 8.17, -197.74, 486.41, 8.22, -197.74],
      [480.59, 7.49, -194.81, 480.59, 7.28, -194.81, 480.39, 7.39, -195.09],
      [479.42, 7.18, -194.45, 479.36, 7.55, -195.46, 479.36, 7.02, -195.46],
      [479.36, 7.02, -195.46, 479.36, 7.55, -195.46, 479.82, 7.09, -195.93],
      [479.36, 7.55, -195.46, 481.34, 8.25, -197.49, 479.82, 7.09, -195.93],
      [479.82, 5.09, -195.93, 479.82, 7.09, -195.93, 480.9, 5.32, -197.04],
      [480.9, 5.32, -197.04, 479.82, 7.09, -195.93, 481.34, 5.56, -197.49],
      [479.82, 7.09, -195.93, 481.34, 8.25, -197.49, 481.34, 5.56, -197.49],
      [479.56, 6.96, -196.31, 479.82, 7.09, -195.93, 479.56, 5.23, -196.31],
      [479.82, 7.09, -195.93, 479.82, 5.09, -195.93, 479.56, 5.23, -196.31],
      [479.95, 7.44, -193.37, 478.58, 8.25, -194.3, 479.2, 7.19, -193.88],
      [479.2, 7.19, -193.88, 478.58, 8.25, -194.3, 478.58, 6.94, -194.3],
      [475.85, 4.72, -196.06, 476.24, 4.57, -195.8, 476.24, 5.99, -195.8],
      [476.24, 5.99, -195.8, 476.24, 4.57, -195.8, 475.11, 5.99, -193.32],
      [476.24, 4.57, -195.8, 475.11, 4.56, -193.32, 475.11, 5.99, -193.32],
      [475.11, 4.56, -193.32, 474.1, 4.75, -192.61, 475.11, 5.99, -193.32],
      [475.91, 5.9, -183.68, 478.29, 5.06, -185.34, 478.29, 5.99, -185.34],
      [478.29, 5.99, -185.34, 478.29, 5.06, -185.34, 478.35, 5.99, -185.28],
      [478.29, 5.06, -185.34, 478.35, 5.04, -185.28, 478.35, 5.99, -185.28],
      [478.35, 5.99, -185.28, 478.35, 5.04, -185.28, 478.58, 5.99, -185.43],
      [478.35, 5.04, -185.28, 478.58, 4.96, -185.43, 478.58, 5.99, -185.43],
      [480.9, 7.28, -194.35, 482.2, 6.43, -192.46, 480.9, 7.11, -194.35],
      [480.9, 7.11, -194.35, 482.2, 6.43, -192.46, 482.2, 6.39, -192.46],
      [498.42, 4.23, -197.66, 498.3, 4.08, -199.14, 498.3, 4.22, -199.14],
      [498.28, 4.23, -199.22, 498.28, 4.11, -199.22, 498.13, 4.27, -199.67],
      [498.13, 4.27, -199.67, 495.7, 4.87, -206.68, 495.7, 6.75, -206.68],
      [495.7, 6.75, -206.69, 495.7, 4.87, -206.68, 495.36, 7.17, -207.65],
      [495.36, 7.17, -207.65, 495.7, 4.87, -206.68, 493.6, 7.17, -212.74],
      [493.6, 7.17, -212.74, 495.7, 4.87, -206.68, 493.25, 6.75, -213.75],
      [475.91, 5.9, -183.68, 478.29, 5.99, -185.34, 475.91, 6.38, -183.68],
      [475.91, 6.38, -183.68, 478.29, 5.99, -185.34, 478.57, 6.38, -185.54],
      [478.32, 6.03, -185.37, 478.57, 6.03, -185.54, 478.57, 6.38, -185.54],
      [479.98, 6.42, -187.54, 478.93, 6.94, -189.04, 479.98, 6.63, -187.54],
      [478.93, 6.94, -189.04, 478.37, 7.3, -189.84, 479.98, 6.63, -187.54],
      [479.98, 6.63, -187.54, 478.37, 7.3, -189.84, 477.48, 8, -191.1],
      [478.37, 7.3, -189.84, 476.71, 6.65, -192.2, 477.48, 8, -191.1],
      [477.48, 8, -191.1, 476.71, 6.65, -192.2, 475.65, 6.64, -193.71],
      [476.71, 6.65, -192.2, 475.65, 6.11, -193.71, 475.65, 6.64, -193.71],
      [475.65, 6.11, -193.71, 475.11, 5.99, -193.32, 475.65, 6.64, -193.71],
      [473.17, 6.64, -191.96, 475.65, 6.64, -193.71, 474.1, 6.31, -192.61],
      [475.65, 6.64, -193.71, 475.11, 5.99, -193.32, 474.1, 6.31, -192.61],
      [475.11, 5.99, -193.32, 474.1, 4.75, -192.61, 474.1, 6.31, -192.61],
      [474.1, 4.75, -192.61, 472.92, 5.24, -193.79, 474.1, 6.31, -192.61],
      [474.1, 6.31, -192.61, 472.92, 5.24, -193.79, 471.65, 7.08, -195.08],
      [472.92, 5.24, -193.79, 471.65, 4.29, -195.08, 471.65, 7.08, -195.08],
      [474.43, 4.29, -200.97, 474.75, 4.49, -200.82, 474.43, 7.16, -200.97],
      [474.43, 7.16, -200.97, 474.75, 4.49, -200.82, 474.75, 7.29, -200.82],
      [474.75, 4.49, -200.82, 475.98, 5.24, -200.26, 474.75, 7.29, -200.82],
      [474.75, 7.29, -200.82, 475.98, 5.24, -200.26, 476.47, 6.75, -200.04],
      [475.98, 5.24, -200.26, 476.47, 5.07, -200.04, 476.47, 6.75, -200.04],
      [476.47, 6.75, -200.04, 476.47, 5.07, -200.04, 477.06, 6.14, -198.32],
      [476.47, 5.07, -200.04, 477.06, 4.68, -198.32, 477.06, 6.14, -198.32],
      [477.06, 4.68, -198.32, 475.85, 4.72, -196.06, 477.06, 6.14, -198.32],
      [484.23, 7.18, -200.79, 482.51, 6.29, -200.68, 479.03, 7.18, -200.46],
      [482.51, 6.29, -200.68, 479.03, 6.6, -200.46, 479.03, 7.18, -200.46],
      [479.03, 7.18, -200.46, 479.03, 6.6, -200.46, 477.63, 7.18, -199.37],
      [479.03, 6.6, -200.46, 477.63, 6.41, -199.37, 477.63, 7.18, -199.37],
      [477.63, 6.41, -199.37, 477.06, 6.14, -198.32, 477.63, 7.18, -199.37],
      [477.63, 7.18, -199.37, 477.06, 6.14, -198.32, 475.85, 6.75, -196.06],
      [477.06, 6.14, -198.32, 475.85, 4.72, -196.06, 475.85, 6.75, -196.06],
      [475.85, 4.72, -196.06, 476.24, 5.99, -195.8, 475.85, 6.75, -196.06],
      [476.24, 5.99, -195.8, 478.58, 6.94, -194.3, 475.85, 6.75, -196.06],
      [475.85, 6.75, -196.06, 478.58, 6.94, -194.3, 478.58, 8.25, -194.3]
    ],
    outline: [[458.25, -190.37], [458.65, -190.77], [458.45, -193.97], [468.65, -194.57], [470.65, -194.77], [471.25, -195.17], [475.65, -205.17], [474.65, -206.97], [472.85, -212.57], [486.85, -217.57], [487.85, -217.57], [491.45, -218.97], [492.05, -218.77], [498.85, -199.17], [498.65, -198.37], [499.85, -185.57], [487.85, -184.57], [487.45, -190.77], [487.05, -192.17], [482.85, -192.17], [481.85, -190.77], [480.85, -187.57], [479.05, -186.17], [478.85, -183.37], [459.25, -182.17]],
    balconies: [
      { on: [[459.25, -182.17], [478.85, -183.37]], s0: 0.5, s1: 19, floors: [-8.2, -5.26, -2.32, 0.62], depth: 1.4, rail: 'timberWhite' },
      { on: [[459.25, -182.17], [478.85, -183.37]], s0: 3.5, s1: 16.25, floors: [3.56], depth: 1.4, rail: 'timberWhite' },
      { on: [[482.85, -192.17], [487.05, -192.17]], s0: 0.5, s1: 3.5, floors: [-8.2, -5.26, -2.32, 0.62, 3.56], depth: 1.4, rail: 'timberWhite' },
      { on: [[487.85, -184.57], [499.85, -185.57]], s0: 0.5, s1: 11.5, floors: [-8.2, -5.26, -2.32, 0.62], depth: 1.4, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[498.85, -199.17], [492.05, -218.77]], s: 10.37, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[477.82, -191.11, 9.15]]
  },
  {
    // A house of three storeys (Hertistrasse 19e), the south-east half of the flat roof (−2.8; batch 3 of 11/1751/1013) it
    // shares with its neighbour on the north-west, cut on their common wall. No photograph found: broken white render and
    // light balconies are guessed.
    id: 'w124874478', name: 'the house at Hertistrasse 19e',
    exclude: [{ x: 515.5, z: -434.2, r: 3 }],
    floor: -14.65, storey: 2.88, base: -15.7, colour: C.offWhite, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[514.95, -423.56], [515.89, -422.45], [514.38, -421.16], [521.72, -412.55], [535.79, -424.53], [530.23, -431.06], [533.79, -434.1], [525.63, -443.69], [512.11, -432.23], [515.19, -428.6]], top: -2.82 }
    ],
    roofs: [],
    outline: [[514.95, -423.56], [515.89, -422.45], [514.38, -421.16], [521.72, -412.55], [535.79, -424.53], [530.23, -431.06], [533.79, -434.1], [525.63, -443.69], [512.11, -432.23], [515.19, -428.6]],
    cornice: { out: 0.4, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[521.72, -412.55], [535.79, -424.53]], s0: 0.5, s1: 17.75, floors: [-11.77, -8.89, -6.01], depth: 1.5, rail: 'metal' },
      { on: [[530.23, -431.06], [533.79, -434.1]], s0: 0.5, s1: 4, floors: [-11.77, -8.89, -6.01], depth: 1.5, rail: 'metal' }
    ],
    doors: [
      { on: [[525.63, -443.69], [512.11, -432.23]], s: 8.86, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A shed OpenStreetMap does not have, north of Heimstrasse 3 (−13.8; batch 19 of 11/1748/1012), 5.8 m high: grey
    // render, a garage door and a row of windows.
    id: null, name: 'the shed north of Heimstrasse 3',
    exclude: [{ x: 64, z: -316.4, r: 3 }],
    floor: -19.47, storey: 2.7, base: -20.52, colour: C.lightGrey, shutters: SHUTTERS.none, bay: 1.2, plinth: 0.35,
    winUpTo: -16.77,
    parts: [
      { ring: [[67.84, -317.85], [60.62, -318.83], [60.08, -314.86], [67.29, -313.88]], top: -13.77 }
    ],
    roofs: [],
    outline: [[67.84, -317.85], [60.62, -318.83], [60.08, -314.86], [67.29, -313.88]],
    doors: [
      { on: [[60.08, -314.86], [67.29, -313.88]], s: 3.64, w: 2.6, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  },
  {
    // The north-west half of batch 3 of 11/1751/1013 (−2.8), a house of three storeys OpenStreetMap draws apart from
    // Hertistrasse 19e: built here with it, since the batch holds both. No photograph found: cream render, green shutters
    // and timber balconies are guessed.
    id: 'w1528678999', name: 'the house north-west of Hertistrasse 19e',
    exclude: [],
    floor: -16.03, storey: 3.23, base: -17.08, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[525.63, -443.69], [518.28, -452.32], [514.78, -449.34], [509.33, -455.73], [495.2, -443.7], [502.62, -434.98], [504.13, -436.27], [505.31, -434.88], [509.85, -434.88], [512.11, -432.23]], top: -2.82 }
    ],
    roofs: [],
    outline: [[525.63, -443.69], [518.28, -452.32], [514.78, -449.34], [509.33, -455.73], [495.2, -443.7], [502.62, -434.98], [504.13, -436.27], [505.31, -434.88], [509.85, -434.88], [512.11, -432.23]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[495.2, -443.7], [502.62, -434.98]], s0: 0.5, s1: 10.75, floors: [-12.8, -9.57, -6.34], depth: 1.4, rail: 'timberWhite' },
      { on: [[505.31, -434.88], [509.85, -434.88]], s0: 0.5, s1: 4, floors: [-12.8, -9.57, -6.34], depth: 1.4, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[518.28, -452.32], [514.78, -449.34]], s: 2.3, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The garage OpenStreetMap does not have between Hertistrasse 25 and the Herti blocks (js/herti.js), its deck at −11.0
    // (batch 1 of 11/1751/1012), its north side on the blocks' south walls: concrete, a garage door and a row of windows.
    id: null, name: 'the garage under the deck south of the Herti blocks',
    exclude: [{ x: 428.5, z: -315.9, r: 3 }],
    floor: -16.48, storey: 2.65, base: -17.53, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.3, plinth: 0.35,
    winUpTo: -13.83,
    parts: [
      { ring: [[437.19, -302.92], [438.43, -302.49], [444.62, -320.24], [443.81, -320.53], [443.34, -319.19], [425.36, -325.46], [425.72, -326.49], [421.66, -327.9], [421.77, -328.22], [418.63, -329.32], [412.43, -311.57], [422.4, -308.09], [422.45, -308.23], [437.24, -303.07]], top: -11.03 }
    ],
    roofs: [],
    outline: [[437.19, -302.92], [438.43, -302.49], [444.62, -320.24], [443.81, -320.53], [443.34, -319.19], [425.36, -325.46], [425.72, -326.49], [421.66, -327.9], [421.77, -328.22], [418.63, -329.32], [412.43, -311.57], [422.4, -308.09], [422.45, -308.23], [437.24, -303.07]],
    doors: [
      { on: [[418.63, -329.32], [412.43, -311.57]], s: 9.4, w: 3, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  },
  {
    // The long low wing OpenStreetMap does not have between the flats at Hertistrasse 5 and the Casanna (−8.7) and its
    // head against the hotel's south wall (−7.9), both in batch 0 of 11/1750/1014: grey render and a row of windows.
    id: null, name: 'the low wing between Hertistrasse 5 and the Casanna',
    exclude: [],
    floor: -14.95, storey: 2.98, base: -16, colour: C.lightGrey, shutters: SHUTTERS.none, bay: 1.2, plinth: 0.35,
    winUpTo: -11.97,
    parts: [
      { ring: [[305.29, -553.84], [332.52, -568.76], [332.37, -569.04], [331.67, -568.61], [328.09, -574.37], [302.06, -560.11], [300.28, -562.62], [296.03, -559.63], [299.26, -554.96], [303.16, -557.72]], top: -8.69 },
      { ring: [[326.65, -576.67], [331.67, -568.61], [346.06, -577.57], [343.7, -583.3], [337.4, -579.5], [336.6, -580.8], [332.5, -578.4], [330.69, -579.19]], top: -7.86 }
    ],
    roofs: [],
    outline: [[305.29, -553.84], [332.52, -568.76], [332.37, -569.04], [346.06, -577.57], [343.7, -583.3], [337.4, -579.5], [336.6, -580.8], [332.5, -578.4], [330.69, -579.19], [326.65, -576.67], [328.08, -574.37], [302.06, -560.11], [300.28, -562.62], [296.03, -559.63], [299.26, -554.96], [303.16, -557.72]],
    cornice: { out: 0.3, thick: 0.25, colour: [0.2, 0.2, 0.21] }
  }
];
lowerHouses('hertistrasse', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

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
 * OpenStreetMap does not have (js/rossweidstrasse.js gives it colliders of its own)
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
  // (on the Hertistrasse south-west of the Hertihof where the street views of 2014 were taken, looking north-east at its
  // balcony bands, La Perla on the left)
  hertihof: [233, -11.8, -510, 250, -6.1, -535],
  // (on the Talstrasse north of the Riedwiese where the street views of 2014 were taken, looking south at the house with
  // the practices and the houses B and 42a)
  riedwiese: [132, -15.7, -402, 115, -11.6, -345],
  // (on the Talstrasse south of the Linardstrasse, looking north-west at the low annex and the row of blocks behind it)
  linardstrasse: [20, -18.6, -200, -5, -12.0, -235],
  // (on the Talstrasse north-west of the Carlton am Golfplatz where the street view of 2013 was taken, looking south-south-
  // east at its two salmon houses)
  carlton: [275, -13.9, -498, 290, -8.3, -430],
  // (at the Hertistrasse's south end, looking north at Hertistrasse 27 and 25 and the garage behind them)
  hertistrasse: [421, -11.3, -235, 425, -6.2, -285]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
