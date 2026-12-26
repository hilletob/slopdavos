// The houses between Davos Platz and Davos Dorf east of the river (js/riedstrasse.js): along the Riedstrasse, the
// Mittelstrasse, the Flurstrasse and the Talstrasse by the ice stadium on the valley floor, the Linardstrasse's blocks to the
// north, and up the slope east of them along the Lärchenring, the Mattastrasse and the Föhrenweg: thirty-seven houses of the
// quarter's list (Riedstrasse 14 and 14a stand under one roof), the three houses OpenStreetMap draws in the batches of
// Riedstrasse 4 and six volumes it does not have, by hand in one module, each its surveyed volumes, its roofs and its look.
// Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register. Photographs: Mapillary's street views of 2013–2026 show the house at Riedstrasse 2, the house
// Firnblick, the sports shop at Talstrasse 28, the flats behind Riedstrasse 4 and (not sure) the house Kranich's low wing;
// one web search per named house found none that fits the survey. The other houses are built in their street's style and
// say so in their notes; sides no photo shows are guessed.
// The quarter: flat-roofed blocks of flats of the 1950s–70s on the valley floor (white, cream, ochre, pale pink, grey
// render, balcony bands to the south), shops on the ground floors of the Mittelstrasse and the Talstrasse, a few older
// houses of about 1900, and up the Lärchenring's slope houses and small flats under saddle roofs with dark boards in their
// top storeys, the new ones in larch.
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
  paleGreen: [0.33, 0.4, 0.29], salmon: [0.58, 0.38, 0.3], paleYellow: [0.6, 0.52, 0.27], greige: [0.42, 0.39, 0.34],
  paleCream: [0.6, 0.55, 0.42], shopGrey: [0.12, 0.12, 0.125]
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
    // Flats over a shop (five storeys) under two flat roofs (-1.6 and -5.02; batch 7 of 11/1746/1009). Mapillary's views
    // of 2013 from the car park on its south-west show it (the block at 34° from the camera, sure): cream render, plain
    // windows, stacked brown timber balconies on the south and west, the shop's dark front on the ground floor (an
    // architect's drawing of the builders' society 'im Ried' found by a web search shows the same, not sure); the north
    // and east walls are guessed.
    id: 'w124795034', name: 'the house at Riedstrasse 2',
    exclude: [{ x: -316.4, z: 22.1, r: 3 }],
    floor: -21.88, storey: 2.85, base: -22.93, colour: C.cream, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    bands: [[-19.03, C.shopGrey]],
    parts: [
      { ring: [[-318.07, 19.73], [-327.56, 20.38], [-326.95, 29.37], [-316.52, 28.66], [-316.59, 27.7], [-317.52, 27.76]], top: -5.02 },
      { ring: [[-305.15, 26.92], [-305.97, 14.93], [-318.34, 15.77], [-317.52, 27.76]], top: -1.6 }
    ],
    roofs: [],
    outline: [[-305.15, 26.92], [-305.97, 14.93], [-318.34, 15.77], [-318.07, 19.73], [-327.56, 20.38], [-326.95, 29.37], [-316.52, 28.66], [-316.59, 27.7]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[-317.52, 27.76], [-305.15, 26.92]], s0: 1, s1: 11.75, floors: [-19.03, -16.18, -13.33, -10.48, -7.63, -4.78], depth: 1.4, rail: 'timber' },
      { on: [[-326.95, 29.37], [-316.52, 28.66]], s0: 0.5, s1: 9.75, floors: [-19.03, -16.18, -13.33, -10.48, -7.63], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[-305.97, 14.93], [-318.34, 15.77]], s: 6.2, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The house Kranich (Mittelstrasse 2, 1965, flats over shops): its block under a flat roof (-4.7) and the shops' low
    // wing along the Mittelstrasse (-15.4 and -16.74; batch 6 of 11/1746/1009, which also holds Mittelstrasse 4 and the
    // small wing OpenStreetMap draws apart, w1529537272). Mapillary's views of 2013 and 2015 from the Talstrasse's corner
    // show the low wing with the dairy's shop and the power company's window and a white block over it (not sure which of
    // the white walls is this one): white render, a pale grey shop floor, plain windows, light metal balconies to the
    // south.
    id: 'w124795038', name: 'the house Kranich',
    exclude: [],
    floor: -21.85, storey: 2.81, base: -22.9, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    also: ['w1529537272'],
    bands: [[-19.04, C.lightGrey]],
    parts: [
      { ring: [[-281.12, -16.17], [-289.14, -15.57], [-290.96, -18.57], [-275.82, -19.69]], top: -16.74 },
      { ring: [[-288.93, -12.74], [-289.14, -15.57], [-290.96, -18.57], [-290.52, -12.62]], top: -17.08 },
      { ring: [[-285.3, -1.79], [-294.31, -1.13], [-294.36, -1.76], [-296.37, -1.61], [-296.74, -6.68], [-291.71, -12.54], [-288.93, -12.74], [-289.14, -15.57], [-281.12, -16.17], [-280.03, -1.39], [-285.24, -1.01]], top: -4.7 },
      { ring: [[-285.3, -1.79], [-294.31, -1.13], [-294.36, -1.76], [-296.37, -1.61], [-296.74, -6.68], [-296.11, -7.42], [-299.13, -7.2], [-301.94, -4.14], [-301.91, -3.65], [-300.58, -1.77], [-301.69, -0.68], [-301.66, -0.28], [-300.33, 1.34], [-301.46, 2.4], [-301.43, 2.82], [-300.06, 4.51], [-299.48, 4.01], [-297.93, 4.88], [-277.42, 3.37], [-278.04, -5.07], [-280.28, -4.86], [-280.03, -1.39], [-285.24, -1.01]], top: -15.4 }
    ],
    roofs: [],
    outline: [[-280.29, -4.86], [-281.12, -16.17], [-275.82, -19.69], [-290.96, -18.57], [-290.52, -12.63], [-291.71, -12.54], [-296.11, -7.42], [-299.13, -7.2], [-301.94, -4.14], [-301.91, -3.65], [-300.58, -1.77], [-301.69, -0.68], [-301.66, -0.28], [-300.33, 1.34], [-301.46, 2.4], [-301.43, 2.82], [-300.06, 4.51], [-299.48, 4.01], [-297.93, 4.88], [-277.42, 3.37], [-278.04, -5.07]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[-297.93, 4.88], [-277.42, 3.37]], s0: 0.5, s1: 20, floors: [-19.04], depth: 1.3, rail: 'metal' }
    ],
    doors: [
      { on: [[-297.93, 4.88], [-277.42, 3.37]], s: 10.28, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // Flats (four storeys) under a flat roof (-5.32) with the low wing behind the shops (-16.74 and -17.08), in the batch
    // of the house Kranich (batch 6 of 11/1746/1009). No photograph shows it plainly: greige render, brown shutters and
    // timber balconies on white slabs to the south are guessed.
    id: 'w124794945', name: 'the house at Mittelstrasse 4',
    exclude: [{ x: -274.4, z: -8.5, r: 3 }],
    floor: -23.01, storey: 2.82, base: -24.06, colour: C.greige, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-264.55, -7.17], [-264.66, -9.21], [-257.96, -9.78], [-257.7, -7.67], [-251.38, -8.14], [-251.79, -13.72], [-252.82, -15.06], [-253.46, -21.68], [-258.97, -21.27], [-258.94, -20.77], [-264.79, -20.34], [-264.82, -20.84], [-270.71, -20.4], [-270.13, -11.56], [-271.11, -10.66], [-270.82, -6.7]], top: -5.32 },
      { ring: [[-246.77, -10.15], [-251.5, -9.8], [-251.79, -13.72], [-252.82, -15.06], [-253.38, -20.83], [-247.59, -21.26]], top: -16.74 },
      { ring: [[-264.55, -7.17], [-264.66, -9.21], [-257.96, -9.78], [-257.7, -7.67], [-251.76, -8.11], [-251.16, -0.01], [-274.94, 1.74], [-275.62, -7.58], [-276.99, -7.48], [-277.26, -11.23], [-280.73, -10.97], [-281.12, -16.17], [-275.82, -19.69], [-270.69, -20.12], [-270.13, -11.56], [-271.11, -10.66], [-270.82, -6.7]], top: -17.08 }
    ],
    roofs: [],
    outline: [[-270.69, -20.12], [-275.82, -19.69], [-281.12, -16.17], [-280.73, -10.97], [-277.26, -11.23], [-276.99, -7.48], [-275.62, -7.58], [-274.94, 1.74], [-251.16, -0.01], [-251.76, -8.11], [-251.38, -8.14], [-251.5, -9.8], [-246.77, -10.15], [-247.59, -21.26], [-253.38, -20.83], [-253.46, -21.68], [-258.97, -21.27], [-258.94, -20.77], [-264.79, -20.34], [-264.82, -20.84], [-270.71, -20.4]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[-274.94, 1.74], [-251.16, -0.01]], s0: 0.5, s1: 23.25, floors: [-20.19], depth: 1.4, rail: 'timberWhite' },
      { on: [[-251.5, -9.8], [-246.77, -10.15]], s0: 0.5, s1: 4, floors: [-20.19], depth: 1.4, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[-258.94, -20.77], [-264.79, -20.34]], s: 2.93, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The house Firnblick (Jatzstrasse 6, flats and a shop) under a flat roof (-7.28; batch 8 of 11/1746/1009).
    // Mapillary's views of 2013 from the Riedstrasse on its west show it (the block at 85° from the camera, sure): ochre
    // render on the end walls, bands of white balconies with solid parapets along the south and west, a white eaves; the
    // north wall is guessed.
    id: 'w117012161', name: 'the house Firnblick',
    exclude: [{ x: -263.1, z: 54, r: 3 }],
    floor: -23.21, storey: 3.13, base: -24.26, colour: C.ochre, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-243.93, 46.92], [-250.39, 55.16], [-251.72, 54.12], [-255.13, 58.46], [-253.8, 59.5], [-257.24, 63.88], [-257.83, 63.42], [-260.39, 66.69], [-282.68, 50.28], [-279.89, 46.73], [-278.45, 47.86], [-274.34, 42.62], [-267.02, 42.12], [-260.94, 46.88], [-256.63, 41.45], [-251.55, 40.95]], top: -7.28 }
    ],
    roofs: [],
    outline: [[-243.93, 46.92], [-250.39, 55.16], [-251.72, 54.12], [-255.13, 58.46], [-253.8, 59.5], [-257.24, 63.88], [-257.83, 63.42], [-260.39, 66.69], [-282.68, 50.28], [-279.89, 46.73], [-278.45, 47.86], [-274.34, 42.62], [-267.02, 42.12], [-260.94, 46.88], [-256.63, 41.45], [-251.55, 40.95]],
    cornice: { out: 0.5, thick: 0.35, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[-282.68, 50.28], [-260.39, 66.69]], s0: 0.5, s1: 27, floors: [-20.08, -16.95, -13.82, -10.69], depth: 1.5, rail: 'parapet' },
      { on: [[-250.39, 55.16], [-243.93, 46.92]], s0: 0.5, s1: 9.75, floors: [-20.08, -16.95, -13.82, -10.69], depth: 1.5, rail: 'parapet' },
      { on: [[-257.24, 63.88], [-253.8, 59.5]], s0: 0.5, s1: 5, floors: [-20.08, -16.95, -13.82, -10.69], depth: 1.5, rail: 'parapet' }
    ],
    doors: [
      { on: [[-274.34, 42.62], [-278.45, 47.86]], s: 3.33, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A low house of two storeys under a flat roof (-16.87) in the batch it shares with the block behind it and a second
    // low wing (batch 8 of 11/1747/1009). No photograph of it: broken white render and plain windows are guessed.
    id: 'w1529537266', name: 'the low house at Riedstrasse 4',
    exclude: [{ x: -256.9, z: 21.9, r: 3 }],
    floor: -23.04, storey: 2.93, base: -24.09, colour: C.offWhite, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-270.57, 32.63], [-270.71, 30.06], [-270.24, 30.04], [-270.26, 29.61], [-270.74, 29.63], [-271.14, 22.46], [-269.49, 22.37], [-269.35, 24.9], [-254.5, 24.07], [-254.45, 24.91], [-241.8, 24.21], [-241.51, 29.39], [-247.63, 29.73], [-247.6, 30.28], [-254.97, 30.69], [-254.94, 31.13], [-261.86, 31.52], [-261.83, 32.14]], top: -16.87 }
    ],
    roofs: [],
    outline: [[-270.57, 32.63], [-270.71, 30.06], [-270.24, 30.04], [-270.26, 29.61], [-270.74, 29.63], [-271.14, 22.46], [-269.49, 22.37], [-269.35, 24.9], [-254.5, 24.07], [-254.45, 24.91], [-241.8, 24.21], [-241.51, 29.39], [-247.63, 29.73], [-247.6, 30.28], [-254.97, 30.69], [-254.94, 31.13], [-261.86, 31.52], [-261.83, 32.14]],
    cornice: { out: 0.35, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-254.5, 24.07], [-269.35, 24.9]], s: 7.44, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // Flats of five storeys under a flat roof (-5.67) with a low wing on its west (-13.77), in the batch of the low house
    // at Riedstrasse 4 (batch 8 of 11/1747/1009; OpenStreetMap w124794942, which no quarter took). Mapillary's view of
    // 2013 from the Riedstrasse (the block on the left at about 50° from the camera, not sure) shows a pale pink block
    // with dark timber balconies: built so; the north and east walls are guessed.
    id: 'w124794942', name: 'the flats behind Riedstrasse 4',
    exclude: [],
    floor: -23.03, storey: 2.84, base: -24.08, colour: C.palePink, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-269.35, 24.9], [-269.73, 18.01], [-265.55, 17.78], [-265.86, 12.23], [-254.4, 11.59], [-253.7, 24.03]], top: -5.67 },
      { ring: [[-265.55, 17.78], [-265.85, 12.52], [-272.44, 12.88], [-271.97, 21.32], [-269.56, 21.19], [-269.73, 18.01]], top: -13.77 }
    ],
    roofs: [],
    outline: [[-253.7, 24.03], [-254.4, 11.59], [-265.86, 12.23], [-265.84, 12.52], [-272.44, 12.88], [-271.97, 21.32], [-269.56, 21.19], [-269.35, 24.9]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[-269.35, 24.9], [-253.7, 24.03]], s0: 0.5, s1: 15, floors: [-20.19, -17.35, -14.51, -11.67, -8.83], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[-254.4, 11.59], [-265.86, 12.23]], s: 5.74, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A low wing of two storeys under a flat roof (-16.45) in the same batch (batch 8 of 11/1747/1009; OpenStreetMap
    // w1529537270, which no quarter took). No photograph: grey render and plain windows are guessed.
    id: 'w1529537270', name: 'the low wing east of Riedstrasse 4',
    exclude: [],
    floor: -22.41, storey: 2.83, base: -23.46, colour: C.lightGrey, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-253.7, 24.02], [-254.08, 17.26], [-242.22, 16.6], [-241.8, 24.21], [-254.45, 24.91], [-254.5, 24.07]], top: -16.45 }
    ],
    roofs: [],
    outline: [[-253.7, 24.02], [-254.08, 17.26], [-242.22, 16.6], [-241.8, 24.21], [-254.45, 24.91], [-254.5, 24.07]],
    cornice: { out: 0.3, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-242.22, 16.6], [-254.08, 17.26]], s: 5.94, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // Flats of five storeys under two flat roofs (-4.52 and -4.76) with a lower wing on the north (-12.95; batch 12 of
    // 11/1747/1010; the register names a garage under the ground here, 2010). No photograph: white render, green shutters
    // and light metal balconies to the south are guessed after the blocks of the Mittelstrasse.
    id: 'w126270994', name: 'the flats at Mittelstrasse 1',
    exclude: [{ x: -252.5, z: -48.2, r: 3 }],
    floor: -22.15, storey: 2.89, base: -23.2, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-243.61, -54.21], [-243.89, -58.75], [-249.11, -58.5], [-248.83, -53.89]], top: -4.76 },
      { ring: [[-249.75, -35.99], [-250.29, -44.7], [-248.26, -44.82], [-248.53, -49.11], [-242.01, -49.52], [-241.2, -36.52]], top: -12.95 },
      { ring: [[-249.18, -59.65], [-254.72, -59.31], [-254.79, -60.4], [-263.4, -59.87], [-263.24, -57.33], [-263.83, -57.29], [-263, -43.91], [-248.26, -44.82]], top: -4.52 }
    ],
    roofs: [],
    outline: [[-249.18, -59.65], [-254.72, -59.31], [-254.79, -60.4], [-263.4, -59.87], [-263.24, -57.33], [-263.83, -57.29], [-263, -43.91], [-250.29, -44.69], [-249.75, -35.99], [-241.2, -36.52], [-242.01, -49.52], [-248.53, -49.11], [-248.82, -53.89], [-243.61, -54.21], [-243.89, -58.75], [-249.11, -58.5]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[-263, -43.91], [-248.26, -44.82]], s0: 0.5, s1: 12.5, floors: [-19.26, -16.37, -13.48], depth: 1.4, rail: 'metal' },
      { on: [[-263, -43.91], [-248.26, -44.82]], s0: 0.5, s1: 14.25, floors: [-10.59, -7.7], depth: 1.4, rail: 'metal' },
      { on: [[-249.75, -35.99], [-241.2, -36.52]], s0: 0.5, s1: 8, floors: [-19.26, -16.37], depth: 1.4, rail: 'metal' }
    ],
    doors: [
      { on: [[-249.18, -59.65], [-254.72, -59.31]], s: 2.78, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The house Caluori (Mittelstrasse 6, flats, built about 1900; four storeys) under a flat roof (-6.25; batch 4 of
    // 11/1747/1009). A web search for its name found no photograph that fits: pale cream render, green shutters, a deep
    // dark eaves and carved timber balconies to the south are guessed after the town's houses of its age.
    id: 'w124795004', name: 'the house Caluori',
    exclude: [{ x: -232.4, z: -18.7, r: 3 }],
    floor: -23.31, storey: 2.79, base: -24.36, colour: C.paleCream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-222.36, -13.92], [-223.17, -24.88], [-242.56, -23.45], [-241.76, -12.49]], top: -6.25 }
    ],
    roofs: [],
    outline: [[-222.36, -13.92], [-223.17, -24.88], [-242.56, -23.45], [-241.76, -12.49]],
    cornice: { out: 0.55, thick: 0.35, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[-241.76, -12.49], [-222.36, -13.92]], s0: 0.5, s1: 18.75, floors: [-20.52, -17.73, -14.94, -12.15, -9.36], depth: 1.2, rail: 'carved' }
    ],
    doors: [
      { on: [[-223.17, -24.88], [-242.56, -23.45]], s: 9.72, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house of two storeys and a roof storey with the sports shop on its ground floor (Talstrasse 28, opposite the ice
    // stadium) under a brown saddle roof (ridge -7.64 and -7.93; batches 2 and 18 of 11/1747/1010) with flat-roofed wings
    // on its east (-11.59 to -15.53; batch 6). Mapillary's views of 2014, 2021 and 2026 from the Talstrasse on its
    // south-west show it (sure): yellow render up to the eaves, plain windows (the shop's wide ones drawn as the house's)
    // and a timber balcony on the east; the painted badge and the shop's lettering are left out.
    id: 'w126271001', name: 'the house at Talstrasse 28',
    exclude: [{ x: -232.8, z: -110.8, r: 3 }, { x: -229.9, z: -113.1, r: 3 }, { x: -230.1, z: -113.2, r: 3 }],
    floor: -21.15, storey: 3.09, base: -22.2, colour: C.paleYellow, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-227.4, -107.41], [-227.44, -108.59], [-225.77, -108.65], [-225.44, -101.38], [-229.45, -101.13], [-229.68, -107.32]], top: -15.53 },
      { ring: [[-235.14, -115.41], [-236.94, -115.34], [-245.29, -106.14], [-245.06, -100.09], [-229.43, -100.67], [-229.68, -107.32], [-232.33, -107.22], [-232.37, -108.4], [-234.87, -108.31]], top: -11.59 },
      { ring: [[-225.42, -101.01], [-225.77, -108.65], [-224.71, -108.69], [-220.01, -101.25]], top: -14.13 },
      { ring: [[-220.92, -121.53], [-226.33, -121.29], [-226.18, -117.78], [-225.05, -117.82]], top: -14.13 },
      { ring: [[-220.01, -101.25], [-220.92, -121.53], [-224.71, -108.69]], top: -14.49 },
      { ring: [[-235.22, -117.44], [-232.71, -117.54], [-232.77, -118.96], [-227.84, -119.15], [-227.78, -117.72], [-225.05, -117.83], [-224.71, -108.69], [-227.44, -108.59], [-227.4, -107.41], [-232.33, -107.22], [-232.37, -108.4], [-234.87, -108.31]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-230.04, -7.99, -113.51, -235.04, -7.64, -112.83, -224.88, -7.64, -113.21],
        [-227.52, -9.43, -110.67, -224.88, -7.64, -113.21, -230.01, -7.99, -112.54],
        [-224.88, -7.64, -113.21, -235.04, -7.64, -112.83, -230.01, -7.99, -112.54],
        [-230.01, -7.99, -112.54, -235.04, -7.64, -112.83, -232.45, -9.44, -110.47],
        [-232.35, -11.33, -107.9, -232.37, -10.96, -108.4, -235.36, -11.33, -107.79],
        [-232.37, -10.96, -108.4, -232.45, -9.44, -110.47, -235.36, -11.33, -107.79],
        [-235.36, -11.33, -107.79, -232.45, -9.44, -110.47, -235.54, -7.64, -112.82],
        [-232.45, -9.44, -110.47, -235.04, -7.64, -112.83, -235.54, -7.64, -112.82],
        [-232.73, -11.35, -118.04, -235.74, -11.35, -117.92, -232.71, -10.99, -117.54],
        [-232.71, -10.99, -117.54, -235.74, -11.35, -117.92, -232.63, -9.44, -115.41],
        [-235.74, -11.35, -117.92, -235.54, -7.64, -112.82, -232.63, -9.44, -115.41],
        [-235.54, -7.64, -112.82, -235.04, -7.64, -112.83, -232.63, -9.44, -115.41],
        [-235.04, -7.64, -112.83, -230.04, -7.99, -113.51, -232.63, -9.44, -115.41],
        [-230.04, -7.99, -113.51, -224.88, -7.64, -113.21, -227.71, -9.43, -115.58],
        [-227.8, -11.35, -118.22, -227.79, -10.99, -117.72, -224.57, -11.35, -118.34],
        [-227.79, -10.99, -117.72, -227.71, -9.43, -115.58, -224.57, -11.35, -118.34],
        [-224.57, -11.35, -118.34, -227.71, -9.43, -115.58, -224.38, -7.64, -113.23],
        [-227.71, -9.43, -115.58, -224.88, -7.64, -113.21, -224.38, -7.64, -113.23],
        [-224.88, -7.64, -113.21, -227.52, -9.43, -110.67, -224.38, -7.64, -113.23],
        [-224.38, -7.64, -113.23, -227.52, -9.43, -110.67, -224.19, -11.33, -108.21],
        [-227.52, -9.43, -110.67, -227.44, -10.96, -108.59, -224.19, -11.33, -108.21],
        [-227.44, -10.96, -108.59, -227.42, -11.33, -108.09, -224.19, -11.33, -108.21],
        [-230.01, -7.93, -112.54, -229.81, -7.93, -107.32, -227.52, -9.37, -110.67],
        [-227.52, -9.37, -110.67, -229.81, -7.93, -107.32, -227.01, -9.67, -110.28],
        [-227.01, -9.67, -110.28, -229.81, -7.93, -107.32, -226.88, -9.67, -106.93],
        [-226.88, -9.67, -106.93, -229.81, -7.93, -107.32, -229.79, -7.93, -106.82],
        [-229.79, -7.93, -106.82, -229.81, -7.93, -107.32, -232.81, -9.67, -106.7],
        [-232.81, -9.67, -106.7, -229.81, -7.93, -107.32, -232.93, -9.67, -110.06],
        [-232.93, -9.67, -110.06, -229.81, -7.93, -107.32, -232.45, -9.38, -110.47],
        [-229.81, -7.93, -107.32, -230.01, -7.93, -112.54, -232.45, -9.38, -110.47],
        [-230.04, -7.93, -113.51, -230.25, -7.93, -119.06, -232.63, -9.38, -115.41],
        [-232.63, -9.38, -115.41, -230.25, -7.93, -119.06, -233.15, -9.67, -115.79],
        [-233.15, -9.67, -115.79, -230.25, -7.93, -119.06, -233.29, -9.67, -119.44],
        [-233.29, -9.67, -119.44, -230.25, -7.93, -119.06, -230.27, -7.93, -119.56],
        [-230.27, -7.93, -119.56, -230.25, -7.93, -119.06, -227.36, -9.67, -119.67],
        [-227.36, -9.67, -119.67, -230.25, -7.93, -119.06, -227.22, -9.67, -116.01],
        [-227.22, -9.67, -116.01, -230.25, -7.93, -119.06, -227.71, -9.37, -115.58],
        [-230.25, -7.93, -119.06, -230.04, -7.93, -113.51, -227.71, -9.37, -115.58]
      ]
    }],
    steps: [
      [-232.63, -9.38, -115.41, -232.77, -9.38, -118.96, -232.71, -10.93, -117.54],
      [-227.79, -10.92, -117.72, -227.84, -9.37, -119.15, -227.71, -9.37, -115.58],
      [-232.45, -9.38, -110.47, -232.37, -10.9, -108.4, -232.33, -9.38, -107.22],
      [-227.52, -9.37, -110.67, -227.4, -9.37, -107.41, -227.44, -10.9, -108.59]
    ],
    outline: [[-235.14, -115.41], [-236.94, -115.34], [-245.29, -106.14], [-245.06, -100.09], [-229.43, -100.67], [-229.45, -101.13], [-225.44, -101.38], [-225.42, -101.01], [-220.01, -101.25], [-220.92, -121.53], [-224.71, -108.69], [-225.05, -117.82], [-220.92, -121.53], [-226.33, -121.29], [-226.18, -117.78], [-227.78, -117.72], [-227.84, -119.15], [-232.77, -118.96], [-232.71, -117.54], [-235.22, -117.44]],
    balconies: [
      { on: [[-224.71, -108.69], [-225.05, -117.83]], s0: 1.25, s1: 8.5, floors: [-14.97], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[-245.06, -100.09], [-229.43, -100.67]], s: 7.82, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // The house Senda (Riedstrasse 8, three storeys) under a flat roof (-12.08; batch 2 of 11/1747/1009). A Mapillary view
    // of 2013 from across the river shows yellow-ochre blocks with timber balconies here (far off, not sure which); a web
    // search found none that fits: ochre render, brown shutters and timber balconies to the south are guessed.
    id: 'w124794976', name: 'the house Senda',
    exclude: [{ x: -222.7, z: 8, r: 3 }],
    floor: -22.7, storey: 2.65, base: -23.75, colour: C.ochre, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-212.83, 9.64], [-222.86, -2.02], [-232.69, 6.44], [-222.66, 18.1]], top: -12.08 },
      { ring: [[-216.1, 4.89], [-222.01, -1.97], [-222.47, -1.57], [-216.57, 5.29]], top: -15.3 }
    ],
    roofs: [],
    outline: [[-212.83, 9.64], [-216.57, 5.29], [-216.1, 4.89], [-222.01, -1.97], [-222.47, -1.57], [-222.86, -2.02], [-232.69, 6.44], [-222.66, 18.1]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[-232.69, 6.44], [-222.66, 18.1]], s0: 0.5, s1: 14.75, floors: [-20.05, -17.4, -14.75], depth: 1.3, rail: 'timber' },
      { on: [[-222.66, 18.1], [-212.83, 9.64]], s0: 0.5, s1: 12.25, floors: [-20.05, -17.4, -14.75], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-222.86, -2.02], [-232.69, 6.44]], s: 6.48, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // Flats of 2001 (four storeys) under a flat roof (-5.72) with a stair head (-3.56), in the batch of Mittelstrasse 5
    // (batch 7 of 11/1747/1010). No photograph: broken white render, dark frames and glass balconies are guessed.
    id: 'w126271038', name: 'the flats at Mittelstrasse 3',
    exclude: [],
    floor: -22.32, storey: 2.72, base: -23.37, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    modern: true,
    parts: [
      { ring: [[-215.41, -53.85], [-215.83, -53.83], [-215.9, -54.99], [-216.5, -54.95], [-216.64, -57.32], [-208.09, -57.85], [-208.01, -56.54], [-211.26, -56.33], [-210.58, -45.38], [-207.33, -45.58], [-207.32, -45.31], [-229.41, -43.95], [-230.18, -56.48], [-219.88, -57.12], [-219.43, -49.9], [-215.18, -50.16]], top: -5.72 },
      { ring: [[-216.68, -57.84], [-219.91, -57.65], [-219.43, -49.9], [-215.18, -50.16], [-215.41, -53.85], [-215.83, -53.82], [-215.9, -54.99], [-216.5, -54.95]], top: -3.56 }
    ],
    roofs: [],
    outline: [[-219.88, -57.12], [-230.18, -56.48], [-229.41, -43.95], [-207.32, -45.31], [-207.33, -45.58], [-210.58, -45.38], [-211.26, -56.33], [-208.01, -56.54], [-208.09, -57.85], [-216.64, -57.32], [-216.68, -57.84], [-219.91, -57.65]],
    cornice: { out: 0.4, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[-229.41, -43.95], [-207.32, -45.31]], s0: 0.5, s1: 21.5, floors: [-19.6, -16.88, -14.16, -11.44, -8.72], depth: 1.5, rail: 'glass' }
    ],
    doors: [
      { on: [[-216.68, -57.84], [-219.91, -57.65]], s: 1.62, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // The house Surselva (Flurstrasse 1, four storeys) under a flat roof (-4.53; batch 10 of 11/1747/1010). Mapillary's
    // views of 2013 from the Flurstrasse on its north show a white house among the trees here (not sure); a web search
    // found none that fits: white render, brown shutters, timber balconies on white slabs.
    id: 'w116881230', name: 'the house Surselva',
    exclude: [{ x: -210.8, z: -113.5, r: 3 }],
    floor: -21.15, storey: 2.72, base: -22.2, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-204.67, -120.79], [-217.85, -119.95], [-216.96, -106.07], [-203.78, -106.92]], top: -4.53 }
    ],
    roofs: [],
    outline: [[-204.67, -120.79], [-217.85, -119.95], [-216.96, -106.07], [-203.78, -106.92]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[-216.96, -106.07], [-203.78, -106.92]], s0: 0.5, s1: 12.5, floors: [-18.43, -15.71, -12.99, -10.27, -7.55], depth: 1.3, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[-204.67, -120.79], [-217.85, -119.95]], s: 6.6, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house of three storeys under a low hipped roof (to -5.48; batch 3 of 11/1747/1009) with its low wings and the two
    // small houses OpenStreetMap draws apart on its north (-13.95 to -16.74; batch 0). No photograph: cream render, green
    // shutters and timber balconies to the south are guessed.
    id: 'w124795010', name: 'the house at Riedstrasse 10',
    exclude: [{ x: -202.3, z: -11.5, r: 3 }, { x: -192.2, z: 1.2, r: 3 }],
    floor: -22.44, storey: 3.1, base: -23.49, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w124795029', 'w1529534140'],
    parts: [
      { ring: [[-210.45, -12.02], [-201.62, -19.59], [-194.12, -10.84], [-202.95, -3.27]], roof: 0 },
      { ring: [[-195.57, 15.66], [-200.17, 10.3], [-190.02, 1.59], [-185.41, 6.96]], top: -16.74 },
      { ring: [[-190.2, -7.59], [-190.94, -8.45], [-190.29, -9.01], [-180.05, 2.94], [-185.13, 7.29]], top: -16.74 },
      { ring: [[-185.13, 7.29], [-194.63, -3.79], [-190.2, -7.59]], top: -16.36 },
      { ring: [[-204.37, -4.92], [-204.62, -4.71], [-199.93, 0.76], [-190.2, -7.59], [-194.88, -13.05], [-195.53, -12.49], [-194.12, -10.84], [-202.95, -3.27]], top: -13.95 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-206.06, -5.48, -17.1, -205.41, -5.48, -16.34, -201.51, -9.39, -21],
        [-205.41, -5.48, -16.34, -197.91, -5.48, -7.59, -201.51, -9.39, -21],
        [-201.51, -9.39, -21, -197.91, -5.48, -7.59, -192.71, -9.39, -10.74],
        [-192.71, -9.39, -10.74, -197.91, -5.48, -7.59, -197.26, -5.48, -6.84],
        [-197.26, -5.48, -6.84, -197.91, -5.48, -7.59, -203.06, -10.31, -1.86],
        [-203.06, -10.31, -1.86, -197.91, -5.48, -7.59, -211.86, -10.31, -12.13],
        [-197.91, -5.48, -7.59, -205.41, -5.48, -16.34, -211.86, -10.31, -12.13],
        [-205.41, -5.48, -16.34, -206.06, -5.48, -17.1, -211.86, -10.31, -12.13]
      ]
    }],
    outline: [[-195.53, -12.49], [-201.62, -19.59], [-210.45, -12.02], [-204.37, -4.92], [-204.62, -4.71], [-199.93, 0.76], [-194.63, -3.79], [-190.02, 1.59], [-200.17, 10.3], [-195.57, 15.66], [-185.41, 6.96], [-185.13, 7.29], [-180.05, 2.94], [-190.29, -9.01], [-190.94, -8.45], [-194.88, -13.05]],
    balconies: [
      { on: [[-195.57, 15.66], [-185.41, 6.96]], s0: 0.5, s1: 12.75, floors: [-19.34], depth: 1.3, rail: 'timber' },
      { on: [[-199.93, 0.76], [-190.2, -7.59]], s0: 0.5, s1: 6.75, floors: [-19.34], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-190.02, 1.59], [-200.17, 10.3]], s: 6.69, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // Flats of 1963 (five storeys over a raised ground floor) under a flat roof (-2.94) with a low wing on the east
    // (-16.46; batch 7 of 11/1747/1010, which also holds Mittelstrasse 3 and the wing OpenStreetMap draws apart,
    // w1529537264). No photograph: light grey render and metal balconies to the south are guessed after the blocks of the
    // 1960s here.
    id: 'w126271043', name: 'the flats at Mittelstrasse 5',
    exclude: [{ x: -201.9, z: -54.2, r: 3 }],
    floor: -22.16, storey: 2.7, base: -23.21, colour: C.lightGrey, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    also: ['w1529537264'],
    parts: [
      { ring: [[-173.83, -57.46], [-185.58, -56.74], [-185.65, -57.89], [-186.05, -57.86], [-186.41, -63.69], [-174.26, -64.44]], top: -16.46 },
      { ring: [[-184.97, -46.85], [-185.65, -57.89], [-194.81, -57.32], [-194.88, -58.41], [-198.17, -58.21], [-198.11, -57.15], [-211.26, -56.33], [-210.58, -45.38], [-203.54, -45.82], [-203.47, -44.62], [-192.93, -45.27], [-192.99, -46.35]], top: -2.94 }
    ],
    roofs: [],
    outline: [[-184.97, -46.85], [-185.58, -56.74], [-173.83, -57.46], [-174.26, -64.44], [-186.41, -63.69], [-186.05, -57.87], [-194.81, -57.32], [-194.88, -58.41], [-198.17, -58.21], [-198.11, -57.15], [-211.26, -56.33], [-210.58, -45.38], [-203.54, -45.82], [-203.47, -44.62], [-192.93, -45.27], [-192.99, -46.35]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[-185.58, -56.74], [-173.83, -57.46]], s0: 0.5, s1: 11.25, floors: [-19.46], depth: 1.4, rail: 'metal' },
      { on: [[-203.47, -44.62], [-192.93, -45.27]], s0: 0.5, s1: 10, floors: [-19.46, -16.76, -14.06, -11.36, -8.66, -5.96], depth: 1.4, rail: 'metal' }
    ],
    doors: [
      { on: [[-198.11, -57.15], [-211.26, -56.33]], s: 6.59, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The house Flurheim (Flurstrasse 3, built about 1900, three storeys and an attic) under a flat roof (-6.93; batch 13
    // of 11/1747/1010). A web search found no photograph that fits: pale cream render, green shutters, a deep eaves and
    // carved balconies are guessed.
    id: 'w117012335', name: 'the house Flurheim',
    exclude: [{ x: -170, z: -115.9, r: 3 }],
    floor: -21.25, storey: 2.8, base: -22.3, colour: C.paleCream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-173.91, -121.69], [-180.8, -121.28], [-180.08, -109.28], [-159.31, -110.52], [-160.03, -122.52], [-170.85, -121.88], [-170.74, -120.13], [-173.81, -119.94]], top: -6.93 }
    ],
    roofs: [],
    outline: [[-173.91, -121.69], [-180.8, -121.28], [-180.08, -109.28], [-159.31, -110.52], [-160.03, -122.52], [-170.85, -121.88], [-170.74, -120.13], [-173.81, -119.94]],
    cornice: { out: 0.55, thick: 0.35, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[-180.08, -109.28], [-159.31, -110.52]], s0: 0.5, s1: 20.25, floors: [-18.45, -15.65, -12.85, -10.05], depth: 1.2, rail: 'carved' }
    ],
    doors: [
      { on: [[-170.74, -120.13], [-173.81, -119.94]], s: 1.54, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house of three storeys over a raised ground floor under a flat roof (-9.02; batch 5 of 11/1747/1009). No
    // photograph: salmon render, white shutters and metal balconies are guessed.
    id: 'w126271022', name: 'the house at Riedstrasse 12',
    exclude: [{ x: -168.5, z: -28.9, r: 3 }],
    floor: -22.07, storey: 3.19, base: -23.12, colour: C.salmon, shutters: SHUTTERS.white, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-166.57, -14.32], [-182.62, -32.63], [-170.41, -43.34], [-154.36, -25.04]], top: -9.02 }
    ],
    roofs: [],
    outline: [[-166.57, -14.32], [-182.62, -32.63], [-170.41, -43.34], [-154.36, -25.04]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[-182.62, -32.63], [-166.57, -14.32]], s0: 0.5, s1: 23.75, floors: [-18.88, -15.69, -12.5], depth: 1.3, rail: 'metal' },
      { on: [[-166.57, -14.32], [-154.36, -25.04]], s0: 0.5, s1: 15.5, floors: [-18.88, -15.69, -12.5], depth: 1.3, rail: 'metal' }
    ],
    doors: [
      { on: [[-170.41, -43.34], [-182.62, -32.63]], s: 8.12, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The flats of 1971 at Riedstrasse 14 and 14a (Ried A, five storeys) under one long stepped flat roof (-6.76) and the
    // garages' low wing towards number 16 (-16.39; batch 17 of 11/1747/1010, which also holds number 16 and the wing
    // OpenStreetMap draws apart, w1529534139; OpenStreetMap draws 14a apart, w1530028813). Web searches for the street
    // found, again and again, photographs of a row of blocks of the 1970s across the river and the railway with a row of
    // garages before them (not sure: the five storeys and the row fit, no name shows, and which wall faces the river is
    // unclear): pale yellow and pale green render, stacked loggia balconies with light rails (their red awnings left out):
    // built so.
    id: 'w126271040', name: 'the flats Ried A at Riedstrasse 14 and 14a',
    exclude: [{ x: -122.8, z: -70.6, r: 3 }],
    floor: -21.97, storey: 2.98, base: -23.02, colour: C.paleCream, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    also: ['w1530028813', 'w1529534139'],
    parts: [
      { ring: [[-120.04, -64.8], [-123.77, -61.57], [-124.29, -62.17], [-130.68, -56.65], [-130.16, -56.06], [-133.9, -52.82], [-134.77, -53.83], [-137.15, -51.78], [-137.58, -52.27], [-143.86, -46.85], [-143.39, -46.31], [-147.34, -42.89], [-156.75, -53.78], [-142.7, -65.91], [-141.69, -64.74], [-129.27, -75.47]], top: -6.76 },
      { ring: [[-128.85, -74.84], [-129.08, -75.11], [-129.01, -75.17], [-125.43, -71.03], [-126, -70.54], [-125.51, -69.98], [-110.32, -83.09], [-110.81, -83.66], [-110.92, -83.57], [-114.28, -87.46], [-114.17, -87.55], [-114.88, -88.37], [-130.14, -75.19], [-129.42, -74.35]], top: -16.39 }
    ],
    roofs: [],
    outline: [[-129.91, -74.92], [-141.69, -64.74], [-142.7, -65.91], [-156.75, -53.78], [-147.34, -42.89], [-143.39, -46.31], [-143.86, -46.85], [-137.58, -52.27], [-137.15, -51.78], [-134.77, -53.83], [-133.9, -52.82], [-130.16, -56.06], [-130.68, -56.65], [-124.29, -62.17], [-123.77, -61.57], [-120.04, -64.8], [-124.94, -70.47], [-110.32, -83.09], [-110.81, -83.66], [-110.92, -83.57], [-114.28, -87.46], [-114.17, -87.55], [-114.88, -88.37], [-130.14, -75.19]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[-125.51, -69.98], [-110.32, -83.09]], s0: 0.75, s1: 19.5, floors: [-18.99], depth: 1.5, rail: 'metal' },
      { on: [[-156.75, -53.78], [-147.34, -42.89]], s0: 0.5, s1: 13.75, floors: [-18.99, -16.01, -13.03, -10.05], depth: 1.5, rail: 'metal' }
    ],
    doors: [
      { on: [[-142.7, -65.91], [-156.75, -53.78]], s: 9.28, w: 1.4, colour: [0.2, 0.2, 0.21] },
      { on: [[-142.7, -65.91], [-156.75, -53.78]], s: 5.57, w: 2.8, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  },
  {
    // The flats of 1971 at Riedstrasse 16 (five storeys) under a flat roof (-6.26), in the batch of the Ried A (batch 17
    // of 11/1747/1010). Built like its twin in the pale green of the row's photographs (not sure).
    id: 'w116881243', name: 'the flats at Riedstrasse 16',
    exclude: [],
    floor: -21.35, storey: 2.96, base: -22.4, colour: C.paleGreen, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-100.52, -71.53], [-88.77, -81.68], [-103.02, -98.17], [-114.77, -88.03]], top: -6.26 }
    ],
    roofs: [],
    outline: [[-100.52, -71.53], [-88.77, -81.68], [-103.02, -98.17], [-114.77, -88.03]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[-114.77, -88.03], [-100.52, -71.53]], s0: 0.5, s1: 21.25, floors: [-18.39, -15.43, -12.47, -9.51], depth: 1.5, rail: 'metal' },
      { on: [[-100.52, -71.53], [-88.77, -81.68]], s0: 0.5, s1: 15, floors: [-18.39, -15.43, -12.47, -9.51], depth: 1.5, rail: 'metal' }
    ],
    doors: [
      { on: [[-103.02, -98.17], [-114.77, -88.03]], s: 7.76, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A store (Riedstrasse 16a, built about 1900) round a yard under flat roofs (-13.16 to -15.42; batches 0 and 2 of
    // 11/1748/1010, which also hold the corner OpenStreetMap draws apart, w126271023). No photograph: grey render below,
    // dark boards above, a row of small windows and wide doors of planks are guessed.
    id: 'w126271054', name: 'the store at Riedstrasse 16a',
    exclude: [{ x: -71.8, z: -108.6, r: 3 }, { x: -86.1, z: -97.2, r: 3 }],
    floor: -21.01, storey: 2.65, base: -22.06, colour: C.lightGrey, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w126271023'],
    timber: { from: -18.36, colour: C.barn },
    winUpTo: -18.36,
    parts: [
      { ring: [[-87.52, -93.34], [-92.07, -89.34], [-87.38, -84.01], [-82.16, -88.59], [-82.49, -88.97], [-82.62, -88.86], [-79.41, -85], [-48.25, -111], [-70.75, -132.59], [-95.55, -111.82], [-72.58, -122.39], [-70.76, -131.91], [-69.3, -122.36], [-49.89, -111.89], [-57.43, -110.49], [-49.08, -110.96], [-59.9, -108.31], [-78.27, -93.66], [-77.6, -87.16], [-78.35, -92.99], [-80.22, -95.2], [-85.32, -90.79]], top: -15.42 },
      { ring: [[-70.76, -131.91], [-72.58, -122.39], [-70.84, -123.19], [-58.1, -110.46], [-59.9, -108.31], [-49.08, -110.96], [-57.43, -110.49], [-49.89, -111.89], [-69.3, -122.36]], top: -14.85 },
      { ring: [[-80, -95.39], [-86.71, -103.15], [-86.46, -103.35], [-78.27, -93.66], [-77.6, -87.16], [-78.35, -92.99], [-80.22, -95.2]], top: -15.01 },
      { ring: [[-90.79, -106.55], [-93.83, -112.62], [-95.55, -111.82]], top: -15.01 },
      { ring: [[-70.84, -123.19], [-72.58, -122.39], [-90.79, -106.55]], top: -14.77 },
      { ring: [[-85.32, -90.79], [-92.31, -98.89], [-87, -103.49], [-80, -95.39]], top: -13.16 }
    ],
    roofs: [],
    outline: [[-82.62, -88.86], [-79.41, -85], [-48.25, -111], [-70.75, -132.59], [-95.55, -111.82], [-90.79, -106.55], [-70.84, -123.19], [-58.1, -110.46], [-59.9, -108.31], [-78.27, -93.66], [-86.46, -103.35], [-86.71, -103.15], [-87, -103.49], [-92.31, -98.89], [-87.52, -93.34]],
    more: [{ id: 'w126271023', ring: [[-87.52, -93.34], [-92.07, -89.34], [-87.38, -84.01], [-82.16, -88.59]] }],
    cornice: { out: 0.4, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-70.75, -132.59], [-95.55, -111.82]], s: 8.09, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-70.75, -132.59], [-95.55, -111.82]], s: 24.26, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-79.41, -85], [-48.25, -111]], s: 10.15, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-79.41, -85], [-48.25, -111]], s: 30.44, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // Flats of six storeys under a flat roof (-0.97) with a stair head (-0.27) and a low wing on the north (-15.16; batch
    // 6 of 11/1748/1011). No photograph: beige render and metal balconies to the south are guessed.
    id: 'w126271012', name: 'the flats at Riedstrasse 1',
    exclude: [{ x: -72.7, z: -163.7, r: 3 }],
    floor: -20.98, storey: 2.82, base: -22.03, colour: C.beige, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-75.44, -171.56], [-85.31, -171.32], [-85.01, -158.95], [-80.57, -159.06], [-80.52, -156.87], [-75.52, -156.99], [-75.57, -159.24], [-69.59, -159.38], [-69.54, -157.14], [-64.3, -157.26], [-64.35, -159.52], [-60.25, -159.62], [-60.54, -171.92], [-70.39, -171.68], [-70.29, -167.54], [-75.34, -167.42]], top: -0.97 },
      { ring: [[-64.3, -157.26], [-64.35, -159.52], [-60.82, -159.61], [-60.71, -155.06], [-84.06, -154.49], [-84.16, -158.97], [-80.57, -159.06], [-80.52, -156.87], [-75.52, -156.99], [-75.57, -159.24], [-69.6, -159.38], [-69.54, -157.14]], top: -15.16 },
      { ring: [[-70.29, -167.54], [-75.34, -167.42], [-75.47, -172.62], [-70.42, -172.74]], top: -0.27 }
    ],
    roofs: [],
    outline: [[-75.44, -171.56], [-85.31, -171.32], [-85.01, -158.95], [-84.16, -158.97], [-84.06, -154.49], [-60.71, -155.06], [-60.82, -159.61], [-60.25, -159.62], [-60.54, -171.92], [-70.39, -171.68], [-70.42, -172.74], [-75.47, -172.62]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[-84.06, -154.49], [-60.71, -155.06]], s0: 0.5, s1: 22.75, floors: [-18.16], depth: 1.5, rail: 'metal' }
    ],
    doors: [
      { on: [[-60.25, -159.62], [-60.54, -171.92]], s: 6.15, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // Flats of 2017 (three storeys over the slope) under two saddle roofs (ridges -4.26 and 1.1; batches 14 and 8 of
    // 11/1748/1007). No photograph: white render, larch on the top storey, dark frames and glass balconies to the west are
    // guessed after the new houses of the Lärchenring.
    id: 'w124794939', name: 'the flats at Lärchenring 13',
    exclude: [{ x: -67.3, z: 217.5, r: 3 }, { x: -62.1, z: 223.2, r: 3 }],
    floor: -15.64, storey: 3.08, base: -16.69, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -9.48, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-66.81, 227.46], [-76.87, 214.56], [-67.88, 207.55], [-57.82, 220.44]], roof: 0 },
      { ring: [[-63.75, 229.48], [-55.68, 223.19], [-60.53, 216.97], [-68.6, 223.26]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-78.27, -6.32, 214.39, -72, -4.26, 210.77, -72.62, -4.26, 209.98],
        [-72.62, -4.26, 209.98, -72, -4.26, 210.77, -67.71, -6.32, 206.14],
        [-57.2, -5.99, 221.23, -56.41, -6.32, 220.62, -57.82, -5.99, 220.44],
        [-57.82, -5.99, 220.44, -56.41, -6.32, 220.62, -60.53, -5.99, 216.97],
        [-56.41, -6.32, 220.62, -67.71, -6.32, 206.14, -60.53, -5.99, 216.97],
        [-67.71, -6.32, 206.14, -72, -4.26, 210.77, -60.53, -5.99, 216.97],
        [-60.53, -5.99, 216.97, -72, -4.26, 210.77, -64.65, -4.26, 220.18],
        [-64.65, -4.26, 220.18, -72, -4.26, 210.77, -68.6, -5.7, 223.26],
        [-72, -4.26, 210.77, -78.27, -6.32, 214.39, -68.6, -5.7, 223.26],
        [-65.27, -5.7, 227.53, -65.89, -5.7, 226.74, -66.98, -6.32, 228.86],
        [-65.89, -5.7, 226.74, -68.6, -5.7, 223.26, -66.98, -6.32, 228.86],
        [-68.6, -5.7, 223.26, -78.27, -6.32, 214.39, -66.98, -6.32, 228.86]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-59.18, 1.1, 227.19, -59.8, 1.1, 226.4, -63.92, -1.6, 230.89],
        [-59.8, 1.1, 226.4, -64.65, 1.1, 220.18, -63.92, -1.6, 230.89],
        [-63.92, -1.6, 230.89, -64.65, 1.1, 220.18, -70, -1.6, 223.09],
        [-70, -1.6, 223.09, -64.65, 1.1, 220.18, -65.27, 1.1, 219.4],
        [-65.27, 1.1, 219.4, -64.65, 1.1, 220.18, -60.36, -1.6, 215.56],
        [-60.36, -1.6, 215.56, -64.65, 1.1, 220.18, -54.27, -1.6, 223.36],
        [-64.65, 1.1, 220.18, -59.8, 1.1, 226.4, -54.27, -1.6, 223.36],
        [-59.8, 1.1, 226.4, -59.18, 1.1, 227.19, -54.27, -1.6, 223.36]
      ]
    }],
    outline: [[-67.88, 207.55], [-76.87, 214.56], [-66.81, 227.46], [-65.89, 226.74], [-63.75, 229.48], [-55.68, 223.19]],
    balconies: [
      { on: [[-76.87, 214.56], [-66.81, 227.46]], s0: 0.5, s1: 11.25, floors: [-12.56], depth: 1.6, rail: 'glass' },
      { on: [[-76.87, 214.56], [-66.81, 227.46]], s0: 0.5, s1: 15.75, floors: [-9.48], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[-63.75, 229.48], [-55.68, 223.19]], s: 5.12, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // Flats of 2014 (four storeys) under a flat roof (-3.34) with stair heads (-2.04 to -3.47; batches 1, 4, 9 and 16 of
    // 11/1748/1011). No photograph: broken white render, dark frames and glass balconies are guessed.
    id: 'w965238322', name: 'the flats at Linardstrasse 3a',
    exclude: [{ x: -52.9, z: -231.2, r: 3 }, { x: -65.9, z: -230.1, r: 3 }, { x: -41.2, z: -239.8, r: 3 }, { x: -42, z: -218.8, r: 3 }],
    floor: -19.86, storey: 2.7, base: -20.91, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    modern: true,
    parts: [
      { ring: [[-63.91, -227.14], [-64.91, -233.29], [-59.87, -234.16], [-47.74, -244.85], [-41.7, -242.7], [-43.51, -237.83], [-40.65, -221.82], [-45.26, -217.96], [-48.53, -221.82]], top: -3.34 },
      { ring: [[-63.91, -227.14], [-64.91, -233.29], [-67.96, -232.76], [-67.02, -226.83]], top: -3.47 },
      { ring: [[-40.51, -237.25], [-43.31, -236.72], [-43.51, -237.83], [-41.7, -242.7], [-38.99, -241.73]], top: -2.04 },
      { ring: [[-38.71, -219.81], [-40.65, -221.82], [-45.26, -217.96], [-43.33, -215.67]], top: -3.4 }
    ],
    roofs: [],
    outline: [[-48.53, -221.82], [-43.33, -215.67], [-38.71, -219.81], [-40.65, -221.82], [-43.31, -236.72], [-40.51, -237.25], [-38.99, -241.73], [-47.74, -244.85], [-59.87, -234.16], [-67.96, -232.76], [-67.02, -226.83], [-63.91, -227.14]],
    cornice: { out: 0.35, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[-63.91, -227.14], [-48.53, -221.82]], s0: 0.5, s1: 15.75, floors: [-17.16, -14.46, -11.76, -9.06, -6.36], depth: 1.6, rail: 'glass' },
      { on: [[-43.33, -215.67], [-38.71, -219.81]], s0: 0.5, s1: 5.5, floors: [-17.16, -14.46, -11.76, -9.06, -6.36], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[-64.91, -233.29], [-67.96, -232.76]], s: 1.55, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // The house Amalie (Mattastrasse 26a, three storeys) under two saddle roofs (ridges -9.33 and -8.45; batches 15 and 17
    // of 11/1748/1008). Mapillary's views of 2015 from the Mattastrasse look past it (it stands behind the firs at 70°
    // from the camera; the house they show is its neighbour): white render, brown shutters, dark boards in the top storey
    // and timber balconies are guessed.
    id: 'w124874469', name: 'the house Amalie',
    exclude: [{ x: -51, z: 159.4, r: 3 }, { x: -45, z: 164.4, r: 3 }],
    floor: -20.95, storey: 3.17, base: -22, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -14.61, colour: C.logs },
    parts: [
      { ring: [[-49.11, 166.3], [-56.76, 161.35], [-51.39, 153.07], [-44.01, 157.85], [-44.71, 158.93], [-44.44, 159.1]], roof: 0 },
      { ring: [[-44.31, 158.9], [-39.79, 161.63], [-45.91, 171.08], [-50.34, 168.21]], roof: 1 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-58.14, -11.31, 161.64, -54.09, -9.33, 157.23, -54.93, -9.33, 156.69],
        [-54.93, -9.33, 156.69, -54.09, -9.33, 157.23, -51.69, -11.42, 151.69],
        [-43.83, -11.42, 156.78, -51.69, -11.42, 151.69, -44.37, -11.07, 157.62],
        [-51.69, -11.42, 151.69, -54.09, -9.33, 157.23, -44.37, -11.07, 157.62],
        [-44.01, -11.07, 157.85, -44.37, -11.07, 157.62, -44.71, -10.62, 158.93],
        [-44.37, -11.07, 157.62, -54.09, -9.33, 157.23, -44.71, -10.62, 158.93],
        [-54.09, -9.33, 157.23, -47.07, -9.33, 161.78, -44.71, -10.62, 158.93],
        [-44.44, -10.62, 159.1, -44.71, -10.62, 158.93, -46.44, -9.33, 162.19],
        [-44.71, -10.62, 158.93, -47.07, -9.33, 161.78, -46.44, -9.33, 162.19],
        [-46.44, -9.33, 162.19, -47.07, -9.33, 161.78, -49.11, -10.98, 166.3],
        [-47.07, -9.33, 161.78, -54.09, -9.33, 157.23, -49.11, -10.98, 166.3],
        [-54.09, -9.33, 157.23, -58.14, -11.31, 161.64, -49.11, -10.98, 166.3],
        [-49.11, -10.98, 166.3, -58.14, -11.31, 161.64, -49.65, -11.31, 167.14]
      ]
    }, {
      skin: 'brown',
      tris: [
        [-51.38, -10.5, 168.43, -47.33, -8.45, 163.57, -47.96, -8.45, 163.16],
        [-47.07, -9.03, 161.78, -47.96, -8.45, 163.16, -46.44, -9.03, 162.19],
        [-47.96, -8.45, 163.16, -47.33, -8.45, 163.57, -46.44, -9.03, 162.19],
        [-47.33, -8.45, 163.57, -42.91, -8.45, 166.44, -46.44, -9.03, 162.19],
        [-44.71, -10.32, 158.93, -44.44, -10.32, 159.1, -44.01, -10.77, 157.85],
        [-44.37, -10.77, 157.62, -44.01, -10.77, 157.85, -43.83, -11.12, 156.78],
        [-43.83, -11.12, 156.78, -44.01, -10.77, 157.85, -42.63, -11.12, 157.56],
        [-42.63, -11.12, 157.56, -44.01, -10.77, 157.85, -43.32, -10.68, 158.63],
        [-44.01, -10.77, 157.85, -44.44, -10.32, 159.1, -43.32, -10.68, 158.63],
        [-43.32, -10.68, 158.63, -44.44, -10.32, 159.1, -38.74, -10.74, 161.39],
        [-44.44, -10.32, 159.1, -46.44, -9.03, 162.19, -38.74, -10.74, 161.39],
        [-46.44, -9.03, 162.19, -42.91, -8.45, 166.44, -38.74, -10.74, 161.39],
        [-38.74, -10.74, 161.39, -42.91, -8.45, 166.44, -42.28, -8.45, 166.84],
        [-42.28, -8.45, 166.84, -42.91, -8.45, 166.44, -45.69, -10.5, 172.11],
        [-42.91, -8.45, 166.44, -47.33, -8.45, 163.57, -45.69, -10.5, 172.11],
        [-47.33, -8.45, 163.57, -51.38, -10.5, 168.43, -45.69, -10.5, 172.11]
      ]
    }],
    outline: [[-44.44, 159.1], [-44.71, 158.93], [-44.01, 157.85], [-51.39, 153.07], [-56.76, 161.35], [-49.11, 166.3], [-50.34, 168.21], [-45.91, 171.08], [-39.79, 161.63], [-44.31, 158.9]],
    balconies: [
      { on: [[-56.76, 161.35], [-49.11, 166.3]], s0: 0.5, s1: 8.5, floors: [-17.78, -14.61], depth: 1.2, rail: 'timber' },
      { on: [[-50.34, 168.21], [-45.91, 171.08]], s0: 0.5, s1: 4.75, floors: [-17.78, -14.61], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[-51.39, 153.07], [-56.76, 161.35]], s: 4.93, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-46.46, 165.2, -7.55]]
  },
  {
    // The house Miraval (Linardstrasse 4, four storeys) under a flat roof (-4.46; batch 2 of 11/1748/1011, which also
    // holds the house OpenStreetMap draws apart on its west, w126271044). No photograph found: pale yellow render, brown
    // shutters and timber balconies are guessed.
    id: 'w126271041', name: 'the house Miraval',
    exclude: [{ x: -52.6, z: -201.4, r: 3 }],
    floor: -19.88, storey: 3.02, base: -20.93, colour: C.paleYellow, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w126271044'],
    parts: [
      { ring: [[-58.93, -196.22], [-58.66, -197.05], [-66.7, -199.6], [-66.97, -198.77], [-70.19, -199.79], [-70, -200.38], [-72.02, -201.02], [-69.05, -210.39], [-61.86, -208.11], [-61.65, -208.77], [-57.89, -207.58], [-58.1, -206.93], [-52.29, -205.08], [-51.53, -207.46], [-44.31, -205.16], [-44.13, -205.72], [-40.11, -204.44], [-40.3, -203.84], [-33.32, -201.63], [-36.25, -192.4], [-38.12, -192.99], [-38.35, -192.27], [-41.21, -193.18], [-40.97, -193.96], [-51.83, -197.4], [-52.38, -195.64], [-53.62, -196.04], [-53.91, -195.14], [-55.45, -195.62], [-55.6, -195.17]], top: -4.46 }
    ],
    roofs: [],
    outline: [[-58.93, -196.22], [-58.66, -197.05], [-66.7, -199.6], [-66.97, -198.77], [-70.19, -199.79], [-70, -200.38], [-72.02, -201.02], [-69.05, -210.39], [-61.86, -208.11], [-61.65, -208.77], [-57.89, -207.58], [-58.1, -206.93], [-52.29, -205.08], [-51.53, -207.46], [-44.31, -205.16], [-44.13, -205.72], [-40.11, -204.44], [-40.3, -203.84], [-33.32, -201.63], [-36.25, -192.4], [-38.12, -192.99], [-38.35, -192.27], [-41.21, -193.18], [-40.97, -193.96], [-51.83, -197.4], [-52.38, -195.64], [-53.62, -196.04], [-53.91, -195.14], [-55.45, -195.62], [-55.6, -195.17]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[-51.83, -197.4], [-40.97, -193.96]], s0: 0.5, s1: 10.75, floors: [-16.86, -13.84, -10.82, -7.8], depth: 1.4, rail: 'timber' },
      { on: [[-66.7, -199.6], [-58.66, -197.05]], s0: 0.5, s1: 7.75, floors: [-16.86, -13.84, -10.82, -7.8], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[-44.31, -205.16], [-51.53, -207.46]], s: 3.79, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // Flats of 2019 (three storeys over the slope) under saddle roofs (ridges -1.21 and 3.43; batches 0, 3 and 18 of
    // 11/1748/1007). No photograph: broken white render, larch on the top storey, dark frames and glass balconies to the
    // west are guessed.
    id: 'w124795048', name: 'the flats at Lärchenring 15',
    exclude: [{ x: -46.8, z: 198, r: 3 }, { x: -45.9, z: 197, r: 3 }, { x: -36.9, z: 206.4, r: 3 }],
    floor: -14.54, storey: 2.7, base: -15.59, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -6.44, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-55.21, 198.66], [-50.18, 188.95], [-45.23, 191.51], [-44.86, 190.8], [-41.41, 192.59], [-41.78, 193.3], [-36.66, 195.96], [-39.19, 200.83], [-37.54, 201.74], [-35.59, 197.98], [-33.58, 199.02], [-34.21, 200.24], [-30.57, 202.13], [-37.19, 214.9], [-43.35, 211.7], [-42.29, 209.66], [-43.43, 209.07], [-41.7, 205.67], [-44.39, 204.27], [-44.88, 205.22], [-52.23, 201.41], [-51.74, 200.47]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-51.11, -2.51, 199.25, -48.95, -1.22, 203.11, -46.32, -1.22, 198.04],
        [-46.32, -1.22, 198.04, -48.95, -1.22, 203.11, -43.83, -2.57, 203.18],
        [-43.28, -2.86, 204.31, -43.83, -2.57, 203.18, -44.46, -2.86, 206.57],
        [-43.83, -2.57, 203.18, -48.95, -1.22, 203.11, -44.46, -2.86, 206.57],
        [-44.46, -2.86, 206.57, -48.95, -1.22, 203.11, -49.41, -1.22, 204],
        [-49.41, -1.22, 204, -48.95, -1.22, 203.11, -53.57, -2.87, 201.84],
        [-48.95, -1.22, 203.11, -51.11, -2.51, 199.25, -53.57, -2.87, 201.84],
        [-51.11, -2.51, 199.25, -52.4, -2.86, 199.58, -53.57, -2.87, 201.84],
        [-46.54, -1.93, 194.05, -43.05, -1.22, 191.73, -47.02, -2.28, 192.8],
        [-47.02, -2.28, 192.8, -43.05, -1.22, 191.73, -45.29, -2.28, 189.45],
        [-45.29, -2.28, 189.45, -43.05, -1.22, 191.73, -42.59, -1.22, 190.85],
        [-42.59, -1.22, 190.85, -43.05, -1.22, 191.73, -40.07, -2.06, 192.16],
        [-40.07, -2.06, 192.16, -43.05, -1.22, 191.73, -42.06, -2.06, 196.01],
        [-42.06, -2.06, 196.01, -43.05, -1.22, 191.73, -43.3, -1.76, 196.22],
        [-43.3, -1.76, 196.22, -43.05, -1.22, 191.73, -45.58, -1.22, 196.6],
        [-43.05, -1.22, 191.73, -46.54, -1.93, 194.05, -45.58, -1.22, 196.6],
        [-35.31, -3.76, 195.53, -39.19, -1.21, 200.83, -38.3, -1.21, 201.29],
        [-38.32, -1.23, 201.33, -38.3, -1.21, 201.29, -39.19, -1.23, 200.89],
        [-38.3, -1.21, 201.29, -39.19, -1.21, 200.83, -39.19, -1.23, 200.89],
        [-44.85, -3.76, 205.16, -42.13, -3.76, 206.57, -44.39, -3.37, 204.27],
        [-44.39, -3.37, 204.27, -42.13, -3.76, 206.57, -43.83, -2.88, 203.18],
        [-42.13, -3.76, 206.57, -39.19, -1.23, 200.89, -43.83, -2.88, 203.18],
        [-39.19, -1.23, 200.89, -39.19, -1.21, 200.83, -43.83, -2.88, 203.18],
        [-43.83, -2.88, 203.18, -39.19, -1.21, 200.83, -46.32, -1.53, 198.04],
        [-39.19, -1.21, 200.83, -52.7, -1.21, 193.82, -46.32, -1.53, 198.04],
        [-46.32, -1.53, 198.04, -52.7, -1.21, 193.82, -51.11, -2.82, 199.25],
        [-52.2, -3.76, 201.35, -51.74, -3.37, 200.47, -56.56, -3.76, 199.09],
        [-51.74, -3.37, 200.47, -51.11, -2.82, 199.25, -56.56, -3.76, 199.09],
        [-51.11, -2.82, 199.25, -52.7, -1.21, 193.82, -56.56, -3.76, 199.09],
        [-56.56, -3.76, 199.09, -52.7, -1.21, 193.82, -53.59, -1.21, 193.36],
        [-53.59, -1.21, 193.36, -52.7, -1.21, 193.82, -50.6, -3.76, 187.6],
        [-50.6, -3.76, 187.6, -52.7, -1.21, 193.82, -46.54, -2.24, 194.05],
        [-46.54, -2.24, 194.05, -52.7, -1.21, 193.82, -45.58, -1.53, 196.6],
        [-52.7, -1.21, 193.82, -39.19, -1.21, 200.83, -45.58, -1.53, 196.6],
        [-45.58, -1.53, 196.6, -39.19, -1.21, 200.83, -43.3, -2.07, 196.22],
        [-39.19, -1.21, 200.83, -35.31, -3.76, 195.53, -43.3, -2.07, 196.22],
        [-43.3, -2.07, 196.22, -35.31, -3.76, 195.53, -41.78, -3.37, 193.3],
        [-41.78, -3.37, 193.3, -35.31, -3.76, 195.53, -41.41, -3.68, 192.59],
        [-35.31, -3.76, 195.53, -50.6, -3.76, 187.6, -41.41, -3.68, 192.59],
        [-41.41, -3.68, 192.59, -50.6, -3.76, 187.6, -44.86, -3.68, 190.8],
        [-44.86, -3.68, 190.8, -50.6, -3.76, 187.6, -45.23, -3.37, 191.51],
        [-50.6, -3.76, 187.6, -46.54, -2.24, 194.05, -45.23, -3.37, 191.51],
        [-41.48, 3.43, 203.14, -40.59, 3.43, 203.6, -39.61, 1.57, 199.54],
        [-39.61, 1.57, 199.54, -40.59, 3.43, 203.6, -37.97, 1.57, 200.39],
        [-40.59, 3.43, 203.6, -33.3, 3.43, 207.39, -37.97, 1.57, 200.39],
        [-32.23, -0.37, 198.59, -36.02, -0.37, 196.63, -32.87, 0.26, 199.81],
        [-36.02, -0.37, 196.63, -37.97, 1.57, 200.39, -32.87, 0.26, 199.81],
        [-37.97, 1.57, 200.39, -33.3, 3.43, 207.39, -32.87, 0.26, 199.81],
        [-32.87, 0.26, 199.81, -33.3, 3.43, 207.39, -29.22, 0.26, 201.7],
        [-29.22, 0.26, 201.7, -33.3, 3.43, 207.39, -32.41, 3.43, 207.85],
        [-32.41, 3.43, 207.85, -33.3, 3.43, 207.39, -36.76, -0.37, 216.24],
        [-44.69, -0.37, 212.13, -36.76, -0.37, 216.24, -43.63, 0.55, 210.09],
        [-36.76, -0.37, 216.24, -33.3, 3.43, 207.39, -43.63, 0.55, 210.09],
        [-33.3, 3.43, 207.39, -40.59, 3.43, 203.6, -43.63, 0.55, 210.09],
        [-43.63, 0.55, 210.09, -40.59, 3.43, 203.6, -44.78, 0.55, 209.5],
        [-40.59, 3.43, 203.6, -41.48, 3.43, 203.14, -44.78, 0.55, 209.5]
      ]
    }],
    steps: [
      [-43.83, -2.57, 203.18, -44.88, -2.57, 205.22, -44.39, -3.05, 204.27],
      [-51.74, -3.05, 200.47, -52.23, -2.51, 201.41, -51.11, -2.51, 199.25],
      [-43.3, -1.76, 196.22, -41.78, -3.06, 193.3, -41.41, -1.76, 192.58],
      [-46.54, -1.93, 194.05, -44.86, -1.93, 190.8, -45.23, -3.06, 191.51],
      [-39.19, 2.03, 200.89, -39.19, 0.78, 200.89, -40.59, 3.43, 203.6],
      [-40.59, 3.43, 203.6, -39.19, 0.78, 200.89, -43.43, 0.96, 209.07]
    ],
    outline: [[-55.21, 198.66], [-50.18, 188.95], [-45.23, 191.51], [-44.86, 190.8], [-41.41, 192.59], [-41.78, 193.3], [-36.66, 195.96], [-39.19, 200.83], [-37.54, 201.74], [-35.59, 197.98], [-33.58, 199.02], [-34.21, 200.24], [-30.57, 202.13], [-37.19, 214.9], [-43.35, 211.7], [-42.29, 209.66], [-43.43, 209.07], [-41.7, 205.67], [-44.39, 204.27], [-44.88, 205.22], [-52.23, 201.41], [-51.74, 200.47]],
    balconies: [
      { on: [[-50.18, 188.95], [-55.21, 198.66]], s0: 0.5, s1: 10.25, floors: [-11.84, -9.14, -6.44], depth: 1.6, rail: 'glass' },
      { on: [[-52.23, 201.41], [-44.88, 205.22]], s0: 0.5, s1: 7.75, floors: [-11.84, -9.14, -6.44], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[-39.19, 200.83], [-36.66, 195.96]], s: 2.74, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // The flats Das Band (Riedstrasse 18a, 1977, four storeys) under a flat roof (-5.28; batch 1 of 11/1748/1010). A web
    // search found no photograph that fits: light grey render and long bands of metal balconies to the south are guessed
    // after its name.
    id: 'w126270996', name: 'the flats Das Band',
    exclude: [{ x: -32.2, z: -146.8, r: 3 }],
    floor: -20.32, storey: 2.95, base: -21.37, colour: C.lightGrey, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-42.62, -151.77], [-52.21, -141.07], [-42.27, -132.16], [-41.78, -132.7], [-41.21, -132.19], [-38.94, -134.71], [-38.47, -134.29], [-35.22, -137.92], [-36.02, -138.64], [-32.71, -142.34], [-32.07, -141.76], [-27.95, -146.36], [-16.17, -142.64], [-12.32, -155.36], [-31.4, -161.12], [-33.48, -158.55], [-34.22, -159.28], [-35.42, -158.04], [-35.88, -158.47], [-42.21, -151.37]], top: -5.28 }
    ],
    roofs: [],
    outline: [[-42.62, -151.77], [-52.21, -141.07], [-42.27, -132.16], [-41.78, -132.7], [-41.21, -132.19], [-38.94, -134.71], [-38.47, -134.29], [-35.22, -137.92], [-36.02, -138.64], [-32.71, -142.34], [-32.07, -141.76], [-27.95, -146.36], [-16.17, -142.64], [-12.32, -155.36], [-31.4, -161.12], [-33.48, -158.55], [-34.22, -159.28], [-35.42, -158.04], [-35.88, -158.47], [-42.21, -151.37]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[-52.21, -141.07], [-42.27, -132.16]], s0: 0.5, s1: 12.75, floors: [-17.37, -14.42, -11.47, -8.52], depth: 1.6, rail: 'metal' },
      { on: [[-27.95, -146.36], [-16.17, -142.64]], s0: 0.5, s1: 11.75, floors: [-17.37, -14.42, -11.47, -8.52], depth: 1.6, rail: 'metal' }
    ],
    doors: [
      { on: [[-42.62, -151.77], [-52.21, -141.07]], s: 7.18, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The house Mirasol (Linardstrasse 6, five storeys) under a flat roof (-2.36; batch 8 of 11/1748/1011). No photograph
    // found: salmon render, white shutters and metal balconies to the south are guessed.
    id: 'w117012227', name: 'the house Mirasol',
    exclude: [{ x: -10.9, z: -189.2, r: 3 }],
    floor: -20.09, storey: 2.91, base: -21.14, colour: C.salmon, shutters: SHUTTERS.white, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-19.35, -197.42], [0.66, -191.07], [-2.57, -180.89], [-22.58, -187.24]], top: -2.36 }
    ],
    roofs: [],
    outline: [[-19.35, -197.42], [0.66, -191.07], [-2.57, -180.89], [-22.58, -187.24]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[-22.58, -187.24], [-2.57, -180.89]], s0: 0.5, s1: 20.25, floors: [-17.18, -14.27, -11.36, -8.45, -5.54], depth: 1.4, rail: 'metal' }
    ],
    doors: [
      { on: [[0.66, -191.07], [-19.35, -197.42]], s: 10.5, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // Flats of 1973 (two storeys over a slope storey) under a saddle roof (ridge 6.12; batch 1 of 11/1748/1007). No
    // photograph: cream render, brown shutters, dark boards in the top storey and timber balconies to the west.
    id: 'w124795002', name: 'the flats at Lärchenring 26',
    exclude: [{ x: -1.4, z: 218.8, r: 3 }],
    floor: -8.55, storey: 2.82, base: -9.6, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -0.09, colour: C.logs },
    parts: [
      { ring: [[8.06, 217.57], [-1.61, 209.26], [-10.97, 220.16], [-1.29, 228.47]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-13.08, 2.47, 220.32, -6.08, 6.12, 214.46, -7.21, 6.12, 213.48],
        [-7.21, 6.12, 213.48, -6.08, 6.12, 214.46, -1.77, 2.49, 207.14],
        [-1.77, 2.49, 207.14, -6.08, 6.12, 214.46, 10.18, 2.49, 217.41],
        [-6.08, 6.12, 214.46, 3.6, 6.12, 222.77, 10.18, 2.49, 217.41],
        [10.18, 2.49, 217.41, 3.6, 6.12, 222.77, 4.74, 6.12, 223.74],
        [4.74, 6.12, 223.74, 3.6, 6.12, 222.77, -1.13, 2.47, 230.58],
        [3.6, 6.12, 222.77, -6.08, 6.12, 214.46, -1.13, 2.47, 230.58],
        [-6.08, 6.12, 214.46, -13.08, 2.47, 220.32, -1.13, 2.47, 230.58]
      ]
    }],
    outline: [[8.06, 217.57], [-1.61, 209.26], [-10.97, 220.16], [-1.29, 228.47]],
    balconies: [
      { on: [[-10.97, 220.16], [-1.29, 228.47]], s0: 0.5, s1: 3, floors: [-5.73], depth: 1.3, rail: 'timber' },
      { on: [[-10.97, 220.16], [-1.29, 228.47]], s0: 0.5, s1: 11, floors: [-2.91], depth: 1.3, rail: 'timber' },
      { on: [[-10.97, 220.16], [-1.29, 228.47]], s0: 0.5, s1: 12.25, floors: [-0.09], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-1.61, 209.26], [-10.97, 220.16]], s: 7.18, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3.61, 217.75, 7.02]]
  },
  {
    // A house of 1972 (two storeys over the slope) under saddle roofs (ridges 3.3 and -0.72; batches 7 and 14 of
    // 11/1748/1007/1008) with a flat-roofed garage wing on its east (-1.31; batch 8, OpenStreetMap w1530312559). No
    // photograph: white render, green shutters, dark boards in the top storey and carved balconies.
    id: 'w124794936', name: 'the house at Lärchenring 19',
    exclude: [{ x: 4.3, z: 169.3, r: 3 }, { x: 0.9, z: 158.8, r: 3 }, { x: 12.7, z: 157.9, r: 3 }],
    floor: -12.97, storey: 3.08, base: -14.02, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1530312559'],
    timber: { from: -3.73, colour: C.logs },
    parts: [
      { ring: [[-3.92, 168.92], [5.63, 178.13], [12.54, 170.95], [5.57, 164.55], [8.37, 161.64], [5.69, 158.95]], roof: 0 },
      { ring: [[-0.19, 165.05], [-5.75, 159.69], [1.52, 152.14], [4.74, 155.23], [3.04, 157], [5.35, 159.31]], roof: 1 },
      { ring: [[6.33, 163.76], [8.56, 165.92], [19.46, 154.61], [14.64, 149.96], [5.83, 159.09], [8.37, 161.64]], top: -1.31 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [13.97, 0.91, 170.91, 9.35, 3.3, 174.28, 10.06, 3.3, 174.97],
        [10.06, 3.3, 174.97, 9.35, 3.3, 174.28, 5.66, 1.04, 179.54],
        [9.35, 3.3, 174.28, -0.21, 3.3, 165.07, 5.66, 1.04, 179.54],
        [5.66, 1.04, 179.54, -0.21, 3.3, 165.07, -5.33, 1.04, 168.95],
        [-5.33, 1.04, 168.95, -0.21, 3.3, 165.07, -0.93, 3.3, 164.38],
        [-0.93, 3.3, 164.38, -0.21, 3.3, 165.07, 2.83, 1.01, 160.48],
        [2.83, 1.01, 160.48, -0.21, 3.3, 165.07, 3.55, 1.01, 161.18],
        [3.55, 1.01, 161.18, -0.21, 3.3, 165.07, 5.92, 1.01, 163.46],
        [3.55, 1.01, 161.18, 7.67, -0.06, 161.65, 5.35, -0.09, 159.31],
        [5.35, -0.09, 159.31, 7.67, -0.06, 161.65, 5.69, -0.3, 158.95],
        [5.69, -0.3, 158.95, 7.67, -0.06, 161.65, 8.37, -0.27, 161.64],
        [8.37, -0.27, 161.64, 7.67, -0.06, 161.65, 6.28, 1.01, 163.81],
        [7.67, -0.06, 161.65, 5.92, 1.01, 163.46, 6.28, 1.01, 163.81],
        [5.92, 1.01, 163.46, -0.21, 3.3, 165.07, 6.28, 1.01, 163.81],
        [6.28, 1.01, 163.81, -0.21, 3.3, 165.07, 7, 1.01, 164.5],
        [-0.21, 3.3, 165.07, 9.35, 3.3, 174.28, 7, 1.01, 164.5],
        [9.35, 3.3, 174.28, 13.97, 0.91, 170.91, 7, 1.01, 164.5]
      ]
    }, {
      skin: 'roof',
      tris: [
        [3.55, -0.72, 161.18, 2.83, -0.72, 160.48, -0.19, -2.97, 165.05],
        [2.83, -0.72, 160.48, -2.02, -0.72, 155.81, -0.19, -2.97, 165.05],
        [-1.23, -3.6, 166.13, -0.19, -2.97, 165.05, -7.87, -3.6, 159.73],
        [-0.19, -2.97, 165.05, -2.02, -0.72, 155.81, -7.87, -3.6, 159.73],
        [-7.87, -3.6, 159.73, -2.02, -0.72, 155.81, -3.1, -0.72, 154.77],
        [-3.1, -0.72, 154.77, -2.02, -0.72, 155.81, 1.49, -3.51, 150.02],
        [6.86, -3.51, 155.19, 1.49, -3.51, 150.02, 5.14, -2.47, 156.98],
        [1.49, -3.51, 150.02, -2.02, -0.72, 155.81, 5.14, -2.47, 156.98],
        [-2.02, -0.72, 155.81, 2.83, -0.72, 160.48, 5.14, -2.47, 156.98],
        [9.45, -0.77, 166.71, 7, -0.72, 164.5, 9.37, -0.72, 166.79],
        [9.37, -0.72, 166.79, 7, -0.72, 164.5, 8.73, -1.1, 167.45],
        [8.73, -1.1, 167.45, 7, -0.72, 164.5, 5.57, -1.15, 164.55],
        [5.57, -1.15, 164.55, 7, -0.72, 164.5, 6.28, -0.72, 163.81],
        [6.28, -0.72, 163.81, 7, -0.72, 164.5, 8.37, -1.99, 161.64],
        [7, -0.72, 164.5, 9.77, -2.41, 161.63, 8.37, -1.99, 161.64],
        [8.37, -1.99, 161.64, 9.77, -2.41, 161.63, 5.69, -2.03, 158.95],
        [9.77, -2.41, 161.63, 5.14, -2.47, 156.98, 5.69, -2.03, 158.95],
        [5.69, -2.03, 158.95, 5.14, -2.47, 156.98, 5.35, -1.81, 159.31],
        [5.14, -2.47, 156.98, 2.83, -0.72, 160.48, 5.35, -1.81, 159.31],
        [2.83, -0.72, 160.48, 3.55, -0.72, 161.18, 5.35, -1.81, 159.31],
        [7.67, -1.79, 161.65, 3.55, -0.72, 161.18, 5.92, -0.72, 163.46]
      ]
    }],
    outline: [[-3.92, 168.92], [5.63, 178.13], [12.54, 170.95], [5.57, 164.55], [6.33, 163.76], [8.56, 165.92], [19.46, 154.61], [14.64, 149.96], [5.83, 159.09], [5.69, 158.95], [5.35, 159.31], [3.04, 157], [4.74, 155.23], [1.52, 152.14], [-5.75, 159.69], [-0.19, 165.05]],
    balconies: [
      { on: [[-3.92, 168.92], [5.63, 178.13]], s0: 0.5, s1: 12.75, floors: [-6.81, -3.73], depth: 1.2, rail: 'carved' },
      { on: [[-5.75, 159.69], [-0.19, 165.05]], s0: 0.5, s1: 7, floors: [-9.89, -6.81], depth: 1.2, rail: 'carved' }
    ],
    doors: [
      { on: [[8.56, 165.92], [19.46, 154.61]], s: 7.85, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[0.64, 159.62, 0.18]]
  },
  {
    // A house of two storeys over the slope under a roof of several pitches (to -0.79; batch 4 of 11/1748/1008). No
    // photograph: broken white render, brown shutters, dark boards in the top storey and timber balconies.
    id: 'w124794944', name: 'the house at Lärchenring 21',
    exclude: [{ x: 26.9, z: 132.7, r: 3 }],
    floor: -13.67, storey: 2.65, base: -14.72, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -8.37, colour: C.logs },
    parts: [
      { ring: [[20.29, 133.17], [19.86, 131.13], [18.2, 129.47], [21.01, 126.63], [22.47, 126.81], [24.41, 124.78], [26.21, 124.8], [30.93, 120.41], [35.16, 124.72], [31.34, 128.33], [35.21, 132.41], [34.57, 135.69], [33.47, 140.54], [28.55, 144.87], [22.29, 138.51], [22.1, 135.5]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [28.03, -5.54, 123.05, 28.58, -5.82, 122.53, 27.9, -5.83, 121.79],
        [27.9, -5.83, 121.79, 28.58, -5.82, 122.53, 28.61, -5.83, 122.5],
        [35.55, -2.6, 135.9, 34.52, -2.32, 135.94, 35.29, -2.46, 136.16],
        [34.52, -2.32, 135.94, 29.44, -0.98, 136.12, 35.29, -2.46, 136.16],
        [25.52, -3.04, 130.41, 24.23, -3.04, 129.13, 24.73, -3.47, 131.21],
        [24.73, -3.47, 131.21, 24.23, -3.04, 129.13, 22.2, -4.14, 131.17],
        [24.23, -3.04, 129.13, 24.21, -3.04, 129.12, 22.2, -4.14, 131.17],
        [24.21, -3.04, 129.12, 21.81, -3.04, 126.73, 22.2, -4.14, 131.17],
        [22.2, -4.14, 131.17, 22.01, -2.92, 135.39, 24.72, -3.47, 131.22],
        [24.22, -3.04, 129.13, 25.52, -3.04, 130.42, 24.43, -2.93, 128.92],
        [24.43, -2.93, 128.92, 25.75, -3.02, 127.59, 24.21, -3.04, 129.12],
        [24.21, -3.04, 129.12, 25.75, -3.02, 127.59, 28.21, -5.15, 124.78],
        [25.75, -3.02, 127.59, 25.82, -2.2, 127.66, 28.21, -5.15, 124.78],
        [31.25, -5.3, 120.74, 29.27, -5.52, 121.91, 31.48, -5.02, 122.09],
        [29.27, -5.52, 121.91, 28.21, -5.15, 124.78, 31.48, -5.02, 122.09],
        [31.48, -5.02, 122.09, 28.21, -5.15, 124.78, 25.83, -2.18, 127.67],
        [28.21, -5.15, 124.78, 25.82, -2.2, 127.66, 25.83, -2.18, 127.67],
        [25.83, -2.18, 127.67, 25.82, -2.2, 127.66, 24.5, -2.89, 128.86],
        [25.82, -2.2, 127.66, 25.75, -2.2, 127.59, 24.5, -2.89, 128.86],
        [24.43, -2.93, 128.92, 25.52, -3.04, 130.42, 24.5, -2.89, 128.86],
        [24.5, -2.89, 128.86, 25.52, -3.04, 130.42, 25.82, -2.2, 127.67],
        [25.82, -2.2, 127.67, 25.52, -3.04, 130.42, 29.48, -2.2, 131.3],
        [25.52, -3.04, 130.42, 24.72, -3.47, 131.22, 29.48, -2.2, 131.3],
        [24.72, -3.47, 131.22, 22.01, -2.92, 135.39, 29.48, -2.2, 131.3],
        [34.52, -2.32, 135.94, 29.48, -2.2, 131.3, 29.44, -0.98, 136.12],
        [29.48, -2.2, 131.3, 22.01, -2.92, 135.39, 29.44, -0.98, 136.12],
        [24.61, -0.82, 140.87, 28.64, -2.89, 144.8, 29.44, -0.98, 136.12],
        [28.64, -2.89, 144.8, 33.54, -2.98, 140.23, 29.44, -0.98, 136.12],
        [29.44, -0.98, 136.12, 33.54, -2.98, 140.23, 34.52, -2.32, 135.94],
        [34.52, -2.32, 135.94, 33.54, -2.98, 140.23, 35.55, -2.6, 135.9],
        [35.55, -2.6, 135.9, 33.54, -2.98, 140.23, 34.37, -3.39, 141.07],
        [33.54, -2.98, 140.23, 28.64, -2.89, 144.8, 34.37, -3.39, 141.07],
        [34.37, -3.39, 141.07, 28.64, -2.89, 144.8, 28.5, -3.21, 146.25],
        [28.5, -3.21, 146.25, 28.64, -2.89, 144.8, 23.9, -0.79, 141.57],
        [28.64, -2.89, 144.8, 24.61, -0.82, 140.87, 23.9, -0.79, 141.57],
        [23.9, -0.79, 141.57, 24.61, -0.82, 140.87, 21.32, -2.15, 138.95],
        [24.61, -0.82, 140.87, 29.44, -0.98, 136.12, 21.32, -2.15, 138.95],
        [21.32, -2.15, 138.95, 29.44, -0.98, 136.12, 21.12, -3.01, 135.87],
        [29.44, -0.98, 136.12, 22.01, -2.92, 135.39, 21.12, -3.01, 135.87],
        [18.85, -5.04, 131.09, 19.35, -4.14, 133.6, 19.86, -4.78, 131.11],
        [19.35, -4.14, 133.6, 21.12, -3.01, 135.87, 19.86, -4.78, 131.11],
        [19.86, -4.78, 131.11, 21.12, -3.01, 135.87, 19.87, -4.76, 131.13],
        [21.12, -3.01, 135.87, 22.01, -2.92, 135.39, 19.87, -4.76, 131.13],
        [22.01, -2.92, 135.39, 22.2, -4.14, 131.17, 19.87, -4.76, 131.13],
        [22.2, -4.14, 131.17, 21.81, -3.04, 126.73, 19.87, -4.76, 131.13],
        [19.87, -4.76, 131.13, 21.81, -3.04, 126.73, 19.86, -4.77, 131.13],
        [20.23, -5.15, 132.89, 19.86, -4.77, 131.13, 16.78, -5.15, 129.47],
        [19.86, -4.77, 131.13, 21.81, -3.04, 126.73, 16.78, -5.15, 129.47],
        [16.78, -5.15, 129.47, 21.81, -3.04, 126.73, 20.65, -3.04, 125.58],
        [20.65, -3.04, 125.58, 21.81, -3.04, 126.73, 22.09, -3.36, 125.76],
        [21.81, -3.04, 126.73, 24.21, -3.04, 129.12, 22.09, -3.36, 125.76],
        [22.09, -3.36, 125.76, 24.21, -3.04, 129.12, 23.98, -4.34, 123.77],
        [23.98, -4.34, 123.77, 24.21, -3.04, 129.12, 25.81, -4.8, 123.79],
        [24.21, -3.04, 129.12, 28.21, -5.15, 124.78, 25.81, -4.8, 123.79],
        [27.9, -5.83, 121.79, 25.81, -4.8, 123.79, 28.03, -5.54, 123.05],
        [25.81, -4.8, 123.79, 28.21, -5.15, 124.78, 28.03, -5.54, 123.05],
        [28.21, -5.15, 124.78, 29.27, -5.52, 121.91, 28.03, -5.54, 123.05],
        [28.03, -5.54, 123.05, 29.27, -5.52, 121.91, 27.9, -5.83, 121.79],
        [27.9, -5.83, 121.79, 29.27, -5.52, 121.91, 30.97, -5.65, 119.03],
        [29.27, -5.52, 121.91, 31.25, -5.3, 120.74, 30.97, -5.65, 119.03],
        [30.97, -5.65, 119.03, 31.25, -5.3, 120.74, 36.59, -5.65, 124.74],
        [31.25, -5.3, 120.74, 31.48, -5.02, 122.09, 36.59, -5.65, 124.74],
        [36.59, -5.65, 124.74, 31.48, -5.02, 122.09, 32.76, -3.77, 128.37],
        [31.48, -5.02, 122.09, 25.83, -2.18, 127.67, 32.76, -3.77, 128.37],
        [25.83, -2.18, 127.67, 29.48, -2.2, 131.3, 32.76, -3.77, 128.37],
        [32.76, -3.77, 128.37, 29.48, -2.2, 131.3, 36.29, -3.74, 132.1],
        [29.48, -2.2, 131.3, 34.52, -2.32, 135.94, 36.29, -3.74, 132.1],
        [36.29, -3.74, 132.1, 34.52, -2.32, 135.94, 35.55, -2.6, 135.9],
        [29.48, -2.2, 131.3, 25.83, -2.18, 127.67, 25.82, -2.2, 127.67]
      ]
    }],
    steps: [
      [24.43, -2.93, 128.92, 25.75, -2.2, 127.59, 25.75, -3.02, 127.59],
      [25.75, -2.2, 127.59, 25.82, -2.2, 127.66, 25.75, -3.02, 127.59],
      [22.2, -4.14, 131.17, 24.23, -3.04, 129.13, 22.2, -4.15, 131.17],
      [24.23, -3.04, 129.13, 24.43, -2.93, 128.92, 24.43, -3.15, 128.92],
      [35.55, -2.6, 135.9, 35.29, -2.46, 136.16, 35.29, -2.58, 136.16],
      [35.29, -2.46, 136.16, 29.44, -0.98, 136.12, 35.29, -2.58, 136.16]
    ],
    outline: [[20.29, 133.17], [19.86, 131.13], [18.2, 129.47], [21.01, 126.63], [22.47, 126.81], [24.41, 124.78], [26.21, 124.8], [30.93, 120.41], [35.16, 124.72], [31.34, 128.33], [35.21, 132.41], [34.57, 135.69], [33.47, 140.54], [28.55, 144.87], [22.29, 138.51], [22.1, 135.5]],
    balconies: [
      { on: [[22.29, 138.51], [28.55, 144.87]], s0: 0.5, s1: 8.25, floors: [-8.37, -5.72], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[34.57, 135.69], [35.21, 132.41]], s: 1.67, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[23.73, 140.47, 0.11]]
  },
  {
    // Flats of 1973 (four storeys down the slope) under a saddle roof (ridge 5.41; batch 10 of 11/1748/1007). No
    // photograph: white render, brown shutters, dark boards in the top storey and timber balconies on white slabs.
    id: 'w124794991', name: 'the flats at Lärchenring 28',
    exclude: [{ x: 28.7, z: 190.7, r: 3 }],
    floor: -8.28, storey: 3.23, base: -9.33, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -1.82, colour: C.logs },
    parts: [
      { ring: [[38.56, 188.96], [28.31, 180.66], [18.75, 192.48], [29, 200.77]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [34.74, 5.41, 195.26, 33.97, 5.41, 194.63, 29.14, 1.72, 202.18],
        [29.14, 1.72, 202.18, 33.97, 5.41, 194.63, 17.34, 1.72, 192.62],
        [33.97, 5.41, 194.63, 23.72, 5.41, 186.33, 17.34, 1.72, 192.62],
        [17.34, 1.72, 192.62, 23.72, 5.41, 186.33, 22.94, 5.41, 185.71],
        [22.94, 5.41, 185.71, 23.72, 5.41, 186.33, 28.16, 1.29, 179.26],
        [23.72, 5.41, 186.33, 33.97, 5.41, 194.63, 28.16, 1.29, 179.26],
        [28.16, 1.29, 179.26, 33.97, 5.41, 194.63, 39.97, 1.29, 188.82],
        [33.97, 5.41, 194.63, 34.74, 5.41, 195.26, 39.97, 1.29, 188.82]
      ]
    }],
    outline: [[38.56, 188.96], [28.31, 180.66], [18.75, 192.48], [29, 200.77]],
    balconies: [
      { on: [[18.75, 192.48], [29, 200.77]], s0: 0.5, s1: 12.5, floors: [-1.82], depth: 1.4, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[28.31, 180.66], [18.75, 192.48]], s: 7.6, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[31.18, 191.22, 6.31]]
  },
  {
    // The house Monika (Lärchenring 30, 1972, flats; three storeys) under a saddle roof (ridge 1.83; batch 16 of
    // 11/1748/1008). A web search found no photograph that fits: cream render, green shutters, dark boards in the top
    // storey and carved balconies.
    id: 'w124794974', name: 'the house Monika',
    exclude: [{ x: 49.5, z: 164.4, r: 3 }],
    floor: -9.36, storey: 2.65, base: -10.41, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -4.06, colour: C.logs },
    parts: [
      { ring: [[58.34, 162.58], [51.77, 155.68], [40.62, 166.31], [47.19, 173.2]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [52.55, 1.83, 168.1, 45.98, 1.83, 161.21, 47.17, -1.13, 173.91],
        [47.17, -1.13, 173.91, 45.98, 1.83, 161.21, 39.91, -1.13, 166.29],
        [39.91, -1.13, 166.29, 45.98, 1.83, 161.21, 45.63, 1.83, 160.84],
        [45.63, 1.83, 160.84, 45.98, 1.83, 161.21, 51.79, -1.32, 154.97],
        [51.79, -1.32, 154.97, 45.98, 1.83, 161.21, 59.05, -1.32, 162.59],
        [45.98, 1.83, 161.21, 52.55, 1.83, 168.1, 59.05, -1.32, 162.59],
        [59.05, -1.32, 162.59, 52.55, 1.83, 168.1, 52.89, 1.83, 168.46],
        [52.55, 1.83, 168.1, 47.17, -1.13, 173.91, 52.89, 1.83, 168.46]
      ]
    }],
    outline: [[58.34, 162.58], [51.77, 155.68], [40.62, 166.31], [47.19, 173.2]],
    balconies: [
      { on: [[40.62, 166.31], [47.19, 173.2]], s0: 0.5, s1: 9, floors: [-4.06], depth: 1.2, rail: 'carved' }
    ],
    doors: [
      { on: [[51.77, 155.68], [40.62, 166.31]], s: 7.7, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[47.52, 164.13, 2.73]]
  },
  {
    // The house Sima (Lärchenring 32, two storeys) under a saddle roof (ridge -4.32; batch 22 of 11/1748/1008). A web
    // search found no photograph that fits: white render, brown shutters, dark boards in the gables and timber balconies.
    id: 'w124795045', name: 'the house Sima',
    exclude: [{ x: 55.5, z: 102.5, r: 3 }],
    floor: -15.1, storey: 2.71, base: -16.15, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -9.68, colour: C.logs },
    parts: [
      { ring: [[55.56, 111.57], [46.39, 101.81], [55.32, 93.42], [64.48, 103.18]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [50.11, -4.32, 96.95, 50.79, -4.32, 97.67, 55.36, -6.89, 92.01],
        [50.79, -4.32, 97.67, 59.96, -4.32, 107.43, 55.36, -6.89, 92.01],
        [55.36, -6.89, 92.01, 59.96, -4.32, 107.43, 65.9, -6.89, 103.22],
        [65.9, -6.89, 103.22, 59.96, -4.32, 107.43, 60.64, -4.32, 108.16],
        [60.64, -4.32, 108.16, 59.96, -4.32, 107.43, 55.51, -7, 112.98],
        [55.51, -7, 112.98, 59.96, -4.32, 107.43, 44.97, -7, 101.77],
        [59.96, -4.32, 107.43, 50.79, -4.32, 97.67, 44.97, -7, 101.77],
        [50.79, -4.32, 97.67, 50.11, -4.32, 96.95, 44.97, -7, 101.77]
      ]
    }],
    outline: [[55.56, 111.57], [46.39, 101.81], [55.32, 93.42], [64.48, 103.18]],
    balconies: [
      { on: [[46.39, 101.81], [55.56, 111.57]], s0: 0.5, s1: 12.75, floors: [-12.39, -9.68], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[46.39, 101.81], [55.56, 111.57]], s: 6.7, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[53.14, 101.49, -3.42]]
  },
  {
    // A single family's house of 2017 (two storeys over the slope) under a saddle roof (ridge 13.07; batch 17 of
    // 11/1748/1007). No photograph: greige render, larch on the top storey, dark frames and glass balconies.
    id: 'w1528682846', name: 'the house at Lärchenring 30a',
    exclude: [{ x: 61.3, z: 177.8, r: 3 }],
    floor: -1.2, storey: 3.15, base: -2.25, colour: C.greige, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 8.25, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[70.15, 173.5], [65.64, 168.59], [52.44, 180.7], [58.18, 186.96], [63.3, 182.26], [62.59, 181.49], [66.98, 177.45]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [57.62, 11.4, 174.59, 57.6, 11.76, 175.97, 58.3, 11.4, 175.33],
        [54.99, 11.76, 178.36, 57.6, 11.76, 175.97, 54.32, 11.4, 177.62],
        [57.6, 11.76, 175.97, 57.62, 11.4, 174.59, 54.32, 11.4, 177.62],
        [62.59, 11.76, 181.49, 63.26, 11.4, 182.23, 62.62, 11.76, 181.45],
        [68.16, 13.07, 171.33, 57.51, 13.07, 181.1, 62.62, 11.76, 181.45],
        [57.51, 13.07, 181.1, 60.73, 13.07, 184.62, 62.62, 11.76, 181.45],
        [63.32, 11.4, 180.81, 62.62, 11.76, 181.45, 64.71, 11.4, 182.32],
        [64.71, 11.4, 182.32, 62.62, 11.76, 181.45, 61.41, 13.07, 185.35],
        [62.62, 11.76, 181.45, 60.73, 13.07, 184.62, 61.41, 13.07, 185.35],
        [61.41, 13.07, 185.35, 60.73, 13.07, 184.62, 58.12, 11.4, 188.37],
        [60.73, 13.07, 184.62, 57.51, 13.07, 181.1, 58.12, 11.4, 188.37],
        [58.12, 11.4, 188.37, 57.51, 13.07, 181.1, 51.03, 11.4, 180.64],
        [57.51, 13.07, 181.1, 54.99, 13.07, 178.36, 51.03, 11.4, 180.64],
        [51.03, 11.4, 180.64, 54.99, 13.07, 178.36, 54.32, 13.07, 177.62],
        [57.62, 11.4, 174.59, 54.32, 13.07, 177.62, 57.6, 11.76, 175.97],
        [54.32, 13.07, 177.62, 54.99, 13.07, 178.36, 57.6, 11.76, 175.97],
        [54.99, 13.07, 178.36, 57.51, 13.07, 181.1, 57.6, 11.76, 175.97],
        [57.51, 13.07, 181.1, 68.16, 13.07, 171.33, 57.6, 11.76, 175.97],
        [57.6, 11.76, 175.97, 68.16, 13.07, 171.33, 57.62, 11.4, 174.59],
        [57.62, 11.4, 174.59, 68.16, 13.07, 171.33, 65.7, 11.4, 167.18],
        [65.7, 11.4, 167.18, 68.16, 13.07, 171.33, 68.89, 13.07, 170.66],
        [68.89, 13.07, 170.66, 68.16, 13.07, 171.33, 71.47, 11.73, 173.46],
        [71.47, 11.73, 173.46, 68.16, 13.07, 171.33, 67.72, 11.4, 178.14],
        [68.16, 13.07, 171.33, 62.62, 11.76, 181.45, 67.72, 11.4, 178.14],
        [62.62, 11.76, 181.45, 63.26, 11.4, 182.23, 67.72, 11.4, 178.14]
      ]
    }],
    outline: [[70.15, 173.5], [65.64, 168.59], [52.44, 180.7], [58.18, 186.96], [63.3, 182.26], [62.59, 181.49], [66.98, 177.45]],
    balconies: [
      { on: [[52.44, 180.7], [58.18, 186.96]], s0: 0.5, s1: 7.25, floors: [5.1], depth: 1.5, rail: 'glass' },
      { on: [[52.44, 180.7], [58.18, 186.96]], s0: 0.5, s1: 7.75, floors: [8.25], depth: 1.5, rail: 'glass' }
    ],
    doors: [
      { on: [[65.64, 168.59], [52.44, 180.7]], s: 8.96, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A house (no address in the register) under two saddle roofs (ridges -0.61 and 2.52; batches 8 and 11 of
    // 11/1749/1008). No photograph: white render, green shutters, dark boards in the top storey, timber balconies.
    id: 'w124795027', name: 'the house below the Föhrenweg',
    exclude: [{ x: 92.1, z: 96.9, r: 3 }, { x: 99, z: 101.9, r: 3 }],
    floor: -11.57, storey: 2.71, base: -12.62, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -3.44, colour: C.logs },
    parts: [
      { ring: [[90.97, 105.63], [83.84, 98.04], [94.2, 88.31], [99.84, 94.31]], roof: 0 },
      { ring: [[95.92, 110.42], [108.26, 98.82], [103.17, 93.41], [101.07, 95.38], [99.97, 94.19], [89.72, 103.82]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [99.84, -3.21, 94.31, 89.3, -0.61, 92.9, 94.95, -0.61, 98.91],
        [94.95, -0.61, 98.91, 89.3, -0.61, 92.9, 89.72, -2.79, 103.82],
        [91.89, -2.79, 106.13, 91.21, -2.79, 105.4, 90.92, -3.2, 107.04],
        [91.21, -2.79, 105.4, 89.72, -2.79, 103.82, 90.92, -3.2, 107.04],
        [90.92, -3.2, 107.04, 89.72, -2.79, 103.82, 82.42, -3.2, 98],
        [89.72, -2.79, 103.82, 89.3, -0.61, 92.9, 82.42, -3.2, 98],
        [82.42, -3.2, 98, 89.3, -0.61, 92.9, 88.62, -0.61, 92.18],
        [88.62, -0.61, 92.18, 89.3, -0.61, 92.9, 94.24, -3.6, 86.89],
        [89.3, -0.61, 92.9, 99.84, -3.21, 94.31, 94.24, -3.6, 86.89],
        [99.84, -3.21, 94.31, 99.97, -3.28, 94.19, 94.24, -3.6, 86.89],
        [94.24, -3.6, 86.89, 99.97, -3.28, 94.19, 101.68, -3.6, 94.81],
        [99.97, -3.28, 94.19, 101.07, -3.28, 95.38, 101.68, -3.6, 94.81]
      ]
    }, {
      skin: 'roof',
      tris: [
        [102.3, 2.52, 104.42, 96.11, 2.52, 97.83, 95.88, -0.71, 111.83],
        [95.88, -0.71, 111.83, 96.11, 2.52, 97.83, 88.31, -0.71, 103.78],
        [88.31, -0.71, 103.78, 96.11, 2.52, 97.83, 95.42, 2.52, 97.1],
        [95.42, 2.52, 97.1, 96.11, 2.52, 97.83, 100.03, 0.63, 92.77],
        [100.03, 0.63, 92.77, 96.11, 2.52, 97.83, 101.12, 0.64, 93.96],
        [96.11, 2.52, 97.83, 102.3, 2.52, 104.42, 101.12, 0.64, 93.96],
        [103.21, -0.22, 91.99, 101.12, 0.64, 93.96, 109.67, -0.22, 98.86],
        [101.12, 0.64, 93.96, 102.3, 2.52, 104.42, 109.67, -0.22, 98.86],
        [109.67, -0.22, 98.86, 102.3, 2.52, 104.42, 102.99, 2.52, 105.15],
        [102.3, 2.52, 104.42, 95.88, -0.71, 111.83, 102.99, 2.52, 105.15]
      ]
    }],
    outline: [[95.92, 110.42], [108.26, 98.82], [103.17, 93.41], [101.07, 95.38], [99.97, 94.19], [99.84, 94.31], [94.2, 88.31], [83.84, 98.04], [90.97, 105.63], [91.17, 105.37]],
    balconies: [
      { on: [[83.84, 98.04], [90.97, 105.63]], s0: 0.5, s1: 7.25, floors: [-8.86], depth: 1.2, rail: 'timber' },
      { on: [[83.84, 98.04], [90.97, 105.63]], s0: 0.5, s1: 9.75, floors: [-6.15], depth: 1.2, rail: 'timber' },
      { on: [[89.72, 103.82], [95.92, 110.42]], s0: 0.5, s1: 3.25, floors: [-6.15], depth: 1.2, rail: 'timber' },
      { on: [[89.72, 103.82], [95.92, 110.42]], s0: 0.5, s1: 8.5, floors: [-3.44], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[95.92, 110.42], [108.26, 98.82]], s: 8.47, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[93.39, 95.94, 0.29]]
  },
  {
    // The Rekingerhaus (Föhrenweg 2, three storeys down the steep slope) under two saddle roofs (ridges 6.2 and 9.46;
    // batches 2 and 3 of 11/1749/1008). A web search for its name found photographs of a group house (its rooms of bunks
    // and its kitchen, an R on the wall; fairly sure: a house of this name on the Föhrenweg, the slope and the storeys
    // fit): white render over a storey of rubble stone with garage doors on the downhill side, brown window frames, a long
    // timber balcony along the stone storey's top, dark boards on the side wing, a brown roof.
    id: 'w124795044', name: 'the Rekingerhaus',
    exclude: [{ x: 100.2, z: 144.5, r: 3 }, { x: 99.8, z: 153.7, r: 3 }],
    floor: -6.72, storey: 2.65, base: -7.77, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -1.42, colour: C.logs },
    bands: [[-4.07, C.stone]],
    parts: [
      { ring: [[91.13, 157.83], [85.97, 151.56], [92.94, 145.82], [92.02, 144.71], [108.42, 131.21], [114.5, 138.59]], roof: 0 },
      { ring: [[91.13, 157.83], [93.25, 160.4], [107.22, 148.9], [105.1, 146.33]], roof: 1 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [107.09, 6.2, 145.98, 106.46, 6.2, 145.21, 99.16, 3.52, 152.51],
        [99.16, 3.52, 152.51, 106.46, 6.2, 145.21, 98.53, 3.52, 151.74],
        [106.46, 6.2, 145.21, 100.38, 6.2, 137.83, 98.53, 3.52, 151.74],
        [91.76, 1.03, 158.6, 91.13, 1.03, 157.83, 90.99, 0.76, 159.24],
        [90.99, 0.76, 159.24, 91.13, 1.03, 157.83, 84.56, 0.76, 151.43],
        [84.56, 0.76, 151.43, 91.13, 1.03, 157.83, 91.53, 3.12, 145.69],
        [91.13, 1.03, 157.83, 98.53, 3.52, 151.74, 91.53, 3.12, 145.69],
        [98.53, 3.52, 151.74, 100.38, 6.2, 137.83, 91.53, 3.12, 145.69],
        [91.53, 3.12, 145.69, 100.38, 6.2, 137.83, 90.62, 3.12, 144.58],
        [90.62, 3.12, 144.58, 100.38, 6.2, 137.83, 99.75, 6.2, 137.06],
        [99.75, 6.2, 137.06, 100.38, 6.2, 137.83, 108.56, 2.65, 129.81],
        [108.56, 2.65, 129.81, 100.38, 6.2, 137.83, 115.9, 2.65, 138.73],
        [100.38, 6.2, 137.83, 106.46, 6.2, 145.21, 115.9, 2.65, 138.73],
        [106.46, 6.2, 145.21, 107.09, 6.2, 145.98, 115.9, 2.65, 138.73]
      ]
    }, {
      skin: 'brown',
      tris: [
        [99.16, 9.46, 152.51, 100.65, 9.46, 154.32, 105.1, 7.09, 146.33],
        [105.87, 6.81, 145.7, 105.1, 7.09, 146.33, 108.62, 6.81, 149.04],
        [105.1, 7.09, 146.33, 100.65, 9.46, 154.32, 108.62, 6.81, 149.04],
        [108.62, 6.81, 149.04, 100.65, 9.46, 154.32, 101.28, 9.46, 155.08],
        [90.99, 6.7, 159.24, 93.11, 6.7, 161.81, 91.76, 6.96, 158.6],
        [93.11, 6.7, 161.81, 101.28, 9.46, 155.08, 91.76, 6.96, 158.6],
        [101.28, 9.46, 155.08, 100.65, 9.46, 154.32, 91.76, 6.96, 158.6],
        [100.65, 9.46, 154.32, 99.16, 9.46, 152.51, 91.76, 6.96, 158.6],
        [91.13, 6.96, 157.83, 91.76, 6.96, 158.6, 98.53, 9.46, 151.74],
        [91.76, 6.96, 158.6, 99.16, 9.46, 152.51, 98.53, 9.46, 151.74],
        [99.16, 9.46, 152.51, 105.1, 7.09, 146.33, 98.53, 9.46, 151.74]
      ]
    }],
    outline: [[114.5, 138.59], [108.42, 131.21], [92.02, 144.71], [92.94, 145.82], [85.97, 151.56], [93.25, 160.4], [107.22, 148.9], [105.1, 146.33]],
    doors: [
      { on: [[92.94, 145.82], [85.97, 151.56]], s: 4.51, w: 1.1, colour: [0.22, 0.11, 0.05] },
      { on: [[92.94, 145.82], [85.97, 151.56]], s: 3.16, w: 3, colour: [0.34, 0.35, 0.36], garage: true }
    ],
    chimneys: [[105.22, 142.29, 7.1]]
  },
  {
    // The house La Sonda (Föhrenweg 7, two storeys over the slope) under a saddle roof (ridge 1.72; batch 5 of
    // 11/1749/1008). A web search found no photograph that fits: white render, brown shutters, dark boards in the gable,
    // timber balconies.
    id: 'w124795003', name: 'the house La Sonda',
    exclude: [{ x: 111.6, z: 76.5, r: 3 }],
    floor: -10.19, storey: 2.93, base: -11.24, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -4.33, colour: C.logs },
    parts: [
      { ring: [[121.14, 75.72], [112.33, 66.35], [102.02, 76.05], [106.82, 81.26], [105.34, 82.65], [109.29, 86.85]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [116.64, 1.72, 81.32, 115.96, 1.72, 80.59, 109.25, -1.33, 88.26],
        [103.93, -1.33, 82.6, 109.25, -1.33, 88.26, 105.41, -0.72, 81.21],
        [109.25, -1.33, 88.26, 115.96, 1.72, 80.59, 105.41, -0.72, 81.21],
        [115.96, 1.72, 80.59, 107.15, 1.72, 71.22, 105.41, -0.72, 81.21],
        [105.41, -0.72, 81.21, 107.15, 1.72, 71.22, 100.61, -0.7, 76],
        [100.61, -0.7, 76, 107.15, 1.72, 71.22, 106.47, 1.72, 70.5],
        [106.47, 1.72, 70.5, 107.15, 1.72, 71.22, 112.38, -1.08, 64.94],
        [112.38, -1.08, 64.94, 107.15, 1.72, 71.22, 122.55, -1.08, 75.76],
        [107.15, 1.72, 71.22, 115.96, 1.72, 80.59, 122.55, -1.08, 75.76],
        [115.96, 1.72, 80.59, 116.64, 1.72, 81.32, 122.55, -1.08, 75.76]
      ]
    }],
    outline: [[121.14, 75.72], [112.33, 66.35], [102.02, 76.05], [106.82, 81.26], [105.34, 82.65], [109.29, 86.85]],
    balconies: [
      { on: [[102.02, 76.05], [106.82, 81.26]], s0: 0.5, s1: 6.25, floors: [-7.26], depth: 1.2, rail: 'timber' },
      { on: [[102.02, 76.05], [106.82, 81.26]], s0: 0.5, s1: 6.5, floors: [-4.33], depth: 1.2, rail: 'timber' },
      { on: [[105.34, 82.65], [109.29, 86.85]], s0: 0.5, s1: 5.25, floors: [-4.33], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[109.29, 86.85], [121.14, 75.72]], s: 8.13, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[113.74, 76.92, 2.62]]
  },
  {
    // The house Sin Prada (Föhrenweg 10, 1972, flats; two storeys) under a saddle roof (ridge 3.7; batch 12 of
    // 11/1749/1009) with two small flat-roofed and pitched wings (batches 4 and 15). A web search found no photograph that
    // fits: cream render, green shutters, dark boards in the top storey, timber balconies.
    id: 'w124795020', name: 'the house Sin Prada',
    exclude: [{ x: 164.8, z: 37.6, r: 3 }, { x: 155.4, z: 37.3, r: 3 }, { x: 164.2, z: 41.2, r: 3 }],
    floor: -6.83, storey: 2.76, base: -7.88, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -1.31, colour: C.logs },
    parts: [
      { ring: [[163.54, 32.4], [164.42, 38.51], [169.32, 38.57]], top: -1.74 },
      { ring: [[154.59, 29.46], [146.97, 36.59], [153.19, 43.23], [154.58, 41.93], [157.53, 45.22], [163.83, 39.33]], roof: 0 },
      { ring: [[164.42, 38.51], [166.61, 40.85], [163.16, 44.07], [161.11, 41.87]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [150.89, 3.7, 32.92, 160.13, 3.7, 42.79, 165.24, 1.44, 39.37],
        [165.24, 1.44, 39.37, 160.13, 3.7, 42.79, 160.81, 3.7, 43.52],
        [160.81, 3.7, 43.52, 160.13, 3.7, 42.79, 157.47, 2.13, 46.65],
        [157.47, 2.13, 46.65, 160.13, 3.7, 42.79, 154.52, 2.16, 43.35],
        [160.13, 3.7, 42.79, 150.89, 3.7, 32.92, 154.52, 2.16, 43.35],
        [153.14, 1.52, 44.64, 154.52, 2.16, 43.35, 145.56, 1.52, 36.54],
        [154.52, 2.16, 43.35, 150.89, 3.7, 32.92, 145.56, 1.52, 36.54],
        [145.56, 1.52, 36.54, 150.89, 3.7, 32.92, 150.21, 3.7, 32.19],
        [150.21, 3.7, 32.19, 150.89, 3.7, 32.92, 154.64, 1.44, 28.05],
        [150.89, 3.7, 32.92, 165.24, 1.44, 39.37, 154.64, 1.44, 28.05]
      ]
    }, {
      skin: 'roof',
      tris: [
        [161.11, -0.82, 41.87, 164.56, -0.31, 42.76, 162.51, -0.31, 40.56],
        [162.51, -0.31, 40.56, 164.56, -0.31, 42.76, 163.83, -0.71, 39.33],
        [163.01, -0.71, 38.46, 163.7, -0.71, 39.19, 164.47, -1.15, 37.1],
        [163.7, -0.71, 39.19, 163.83, -0.71, 39.33, 164.47, -1.15, 37.1],
        [164.47, -1.15, 37.1, 163.83, -0.71, 39.33, 168.02, -1.15, 40.9],
        [163.83, -0.71, 39.33, 164.56, -0.31, 42.76, 168.02, -1.15, 40.9],
        [168.02, -1.15, 40.9, 164.56, -0.31, 42.76, 165.25, -0.31, 43.49],
        [165.25, -0.31, 43.49, 164.56, -0.31, 42.76, 163.12, -1.08, 45.48],
        [164.56, -0.31, 42.76, 161.11, -0.82, 41.87, 163.12, -1.08, 45.48],
        [161.11, -0.82, 41.87, 160.38, -1.08, 42.56, 163.12, -1.08, 45.48]
      ]
    }],
    outline: [[154.59, 29.46], [146.97, 36.59], [153.19, 43.23], [154.58, 41.93], [157.53, 45.22], [161.11, 41.87], [163.16, 44.07], [166.61, 40.85], [164.42, 38.51], [169.32, 38.57], [163.54, 32.4], [164.42, 38.51], [163.72, 39.22]],
    balconies: [
      { on: [[146.97, 36.59], [153.19, 43.23]], s0: 0.5, s1: 8.5, floors: [-4.07, -1.31], depth: 1.2, rail: 'timber' },
      { on: [[154.58, 41.93], [157.53, 45.22]], s0: 0.5, s1: 3.75, floors: [-4.07, -1.31], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[154.58, 41.93], [157.53, 45.22]], s: 2.21, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[157.76, 38.94, 4.6]]
  },
  {
    // A low block OpenStreetMap does not have, west of the house Firnblick (-17.7; batch 2 of 11/1746/1009): grey render,
    // garage doors and a row of windows over them; guessed.
    id: null, name: 'the garages by the house Firnblick',
    exclude: [{ x: -278.8, z: 57.2, r: 3 }],
    floor: -23.05, storey: 2.65, base: -24.1, colour: C.lightGrey, shutters: SHUTTERS.none, bay: 1.2, plinth: 0.35,
    parts: [
      { ring: [[-280.58, 48.01], [-281.72, 47.18], [-283.8, 50.03], [-285.52, 48.78], [-289.77, 54.64], [-272.46, 67.22], [-267.85, 60.89], [-282.32, 50.23]], top: -17.7 }
    ],
    roofs: [],
    outline: [[-280.58, 48.01], [-281.72, 47.18], [-283.8, 50.03], [-285.52, 48.78], [-289.77, 54.64], [-272.46, 67.22], [-267.85, 60.89], [-282.32, 50.23]],
    doors: [
      { on: [[-281.72, 47.18], [-283.8, 50.03]], s: 1.76, w: 2.8, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  },
  {
    // A house of four storeys OpenStreetMap does not have, between the Mittelstrasse and the Flurstrasse (-8.68; batch 16
    // of 11/1747/1010): cream render and brown shutters; guessed.
    id: null, name: 'the house on the lane south of Mittelstrasse 5',
    exclude: [{ x: -180.6, z: -88.2, r: 3 }],
    floor: -21.86, storey: 3.22, base: -22.91, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-186.4, -83.33], [-186.95, -92.24], [-185.02, -92.35], [-185.15, -94.39], [-177.35, -94.87], [-177.17, -91.99], [-176.65, -92.02], [-176.03, -81.88], [-181.25, -81.56], [-181.37, -83.63]], top: -8.68 },
      { ring: [[-174.37, -89.69], [-176.5, -89.56], [-176.65, -92.02], [-177.17, -91.99], [-177.33, -94.55], [-174.67, -94.72]], top: -16.22 }
    ],
    roofs: [],
    outline: [[-181.37, -83.63], [-181.25, -81.56], [-176.03, -81.88], [-176.5, -89.56], [-174.37, -89.69], [-174.67, -94.72], [-177.33, -94.55], [-177.35, -94.87], [-185.15, -94.39], [-185.02, -92.35], [-186.95, -92.24], [-186.4, -83.33]],
    cornice: { out: 0.4, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    doors: [
      { on: [[-177.35, -94.87], [-185.15, -94.39]], s: 3.91, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A block of five storeys OpenStreetMap does not have, between the Mittelstrasse and the Flurstrasse (-5.28; batch 3
    // of 11/1747/1010): white render, metal balconies to the south; guessed.
    id: null, name: 'the flats on the lane north of the Flurstrasse',
    exclude: [{ x: -154.4, z: -88.6, r: 3 }],
    floor: -21.48, storey: 3.18, base: -22.53, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-141.86, -92.52], [-142.86, -94.19], [-143.04, -96.15], [-167.5, -94.45], [-166.55, -80.94], [-142.22, -82.63], [-142.63, -88.4], [-141.62, -89.19], [-143.11, -91.52]], top: -5.28 }
    ],
    roofs: [],
    outline: [[-141.86, -92.52], [-142.86, -94.19], [-143.04, -96.15], [-167.5, -94.45], [-166.55, -80.94], [-142.22, -82.63], [-142.63, -88.4], [-141.62, -89.19], [-143.11, -91.52]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[-166.55, -80.94], [-142.22, -82.63]], s0: 0.5, s1: 23.75, floors: [-18.3, -15.12, -11.94, -8.76], depth: 1.4, rail: 'metal' }
    ],
    doors: [
      { on: [[-143.04, -96.15], [-167.5, -94.45]], s: 12.26, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house OpenStreetMap does not have, east of the house Flurheim, under a hipped roof (to -6.56; batch 11 of
    // 11/1747/1010): white render, brown shutters, dark boards in the top storey; guessed.
    id: null, name: 'the house east of the house Flurheim',
    exclude: [{ x: -133.7, z: -119, r: 3 }],
    floor: -22, storey: 3.02, base: -23.05, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -9.92, colour: C.logs },
    parts: [
      { ring: [[-139.03, -124.96], [-136.91, -125.08], [-136.95, -125.82], [-129.56, -126.22], [-128.79, -112.14], [-136.18, -111.74], [-136.58, -119.1], [-138.7, -118.99]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-139.05, -6.56, -124.96, -136.91, -6.56, -125.08, -139.03, -6.58, -124.97],
        [-138.7, -6.56, -118.48, -137.06, -6.56, -118.57, -138.72, -6.56, -118.98],
        [-138.72, -6.56, -118.98, -137.06, -6.56, -118.57, -139.05, -6.56, -124.96],
        [-139.08, -6.56, -125.46, -139.05, -6.56, -124.96, -137.44, -6.56, -125.55],
        [-139.05, -6.56, -124.96, -137.06, -6.56, -118.57, -137.44, -6.56, -125.55],
        [-137.48, -6.56, -126.29, -137.44, -6.56, -125.55, -129.09, -6.56, -126.75],
        [-137.44, -6.56, -125.55, -137.06, -6.56, -118.57, -129.09, -6.56, -126.75],
        [-129.09, -6.56, -126.75, -137.06, -6.56, -118.57, -128.26, -6.56, -111.67],
        [-128.26, -6.56, -111.67, -137.06, -6.56, -118.57, -136.65, -6.56, -111.21]
      ]
    }],
    outline: [[-139.03, -124.96], [-136.91, -125.08], [-136.95, -125.82], [-129.56, -126.22], [-128.79, -112.14], [-136.18, -111.74], [-136.58, -119.1], [-138.7, -118.99]],
    doors: [
      { on: [[-136.18, -111.74], [-128.79, -112.14]], s: 3.7, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // A long low block OpenStreetMap does not have, south of the Flurstrasse (-15.48; batch 8 of 11/1747/1010): grey
    // render, garage doors, a row of windows; guessed.
    id: null, name: 'the garages south of the Flurstrasse',
    exclude: [{ x: -152.8, z: -144.1, r: 3 }],
    floor: -20.82, storey: 2.65, base: -21.87, colour: C.lightGrey, shutters: SHUTTERS.none, bay: 1.2, plinth: 0.35,
    parts: [
      { ring: [[-140.36, -152.56], [-145.93, -155.46], [-166.12, -137.88], [-161.59, -132.68], [-139.67, -151.77]], top: -15.48 }
    ],
    roofs: [],
    outline: [[-140.36, -152.56], [-145.93, -155.46], [-166.12, -137.88], [-161.59, -132.68], [-139.67, -151.77]],
    doors: [
      { on: [[-145.93, -155.46], [-166.12, -137.88]], s: 6.69, w: 3, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  },
  {
    // A low house OpenStreetMap does not have, west of Lärchenring 26 on the slope (-3.55; batch 9 of 11/1748/1007):
    // broken white render, brown shutters; guessed.
    id: null, name: 'the house below Lärchenring 26',
    exclude: [{ x: -18, z: 226.5, r: 3 }],
    floor: -8.91, storey: 2.65, base: -9.96, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-21.28, 234.24], [-25.96, 229.08], [-14.71, 218.86], [-10.02, 224.02]], top: -3.55 }
    ],
    roofs: [],
    outline: [[-21.28, 234.24], [-25.96, 229.08], [-14.71, 218.86], [-10.02, 224.02]],
    cornice: { out: 0.4, thick: 0.25, colour: [0.11, 0.06, 0.032] },
    doors: [
      { on: [[-14.71, 218.86], [-25.96, 229.08]], s: 7.6, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  }
];
lowerHouses('riedstrasse', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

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
 * OpenStreetMap does not have (js/riedstrasse.js gives it colliders of its own)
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
  // the house at Riedstrasse 2 and the house Firnblick from the car park on the Riedstrasse, to the north-east (a Mapillary
  // view of 2013)
  riedstrasse: [-342, -19.7, 65, -300, -12, 30],
  // the sports shop at Talstrasse 28 from the Talstrasse, to the north-east (a Mapillary view of 2026)
  talstrasse: [-272, -19.6, -91, -229, -14, -112],
  // the Ried A and Riedstrasse 16 from the lane south of the Mittelstrasse, to the east
  ried: [-175, -19.5, -75, -130, -12, -60],
  // the houses up the Lärchenring's slope from the road below Lärchenring 26, to the north-east
  laerchenring: [-5, -6, 200, 45, -4, 150]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
