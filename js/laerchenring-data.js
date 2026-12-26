// The houses east of the Landwasser in Davos Platz (js/laerchenring.js): up the Rathausstutz and the Hintere Gasse
// below St. Johann, along the Brämabüelstrasse by the station and the Jakobshorn's valley station, the Skistrasse, the
// Dammstrasse, the Talstrasse and the Mattastrasse, and up the slope along the Lärchenring: thirty-four houses
// OpenStreetMap has (three of them holding a neighbour it draws apart, one both halves of the Campanula) and four small
// buildings it lacks, by hand in one module, each its surveyed volumes, its roofs and its look. Pure data and frame
// maths, shared by the browser module and the tests. (The Jakobshorn's valley station is js/bergbahnen.js's; Skistrasse
// 16.1 is a car park under the ground, its slab left as it is; so is the low hall by the old stable, batch 0 of
// 11/1745/1005, under whose roof a footway runs, and the small steep-roofed tower on the footway by the
// Brämabüelstrasse, batch 16 of 11/1744/1005.)
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them,
// heights in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from
// the Swiss building register. Photographs: Mapillary's street views (2013–2026) and a web search for each named house
// and block (one each). Matched are the Pfarrhaus (the parish's own photographs; sure), the garage and flats at
// Talstrasse 22 (sure), the stable by the valley station, the flats at Brämabüelstrasse 15, the twin blocks by the
// river, Talstrasse 33, Mattastrasse 9, the old house at Dammstrasse 6, the showroom and the block on the Landwasser
// (in the street views, fairly sure), the flats at Lärchenring 6 and the Chesa Surpreda (a rendering and photographs
// that fit; fairly sure), the Suvretta, the Campanula and the Haus Contra (photographs that fit without showing a name;
// not sure). The other looks are guessed after the quarter's style; each house's note says which. The quarter: blocks
// of flats of the 1960s–90s under flat roofs with balcony bands on the flat ground by the river and the station, a
// garage and a showroom on the Talstrasse, an old log house on the Dammstrasse, the larch-clad Pfarrhaus below the
// church, and up the slope of the Lärchenring chalets and houses of today under saddle roofs.
import { lowerHouses } from './house-heights.js';
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

// the nominal storey the walls' material draws its window grid on (a house's own storey scales it)
export const STOREY = 2.9;
// a window (nominal m over its storey's foot), its half width; the bays' spacing along a wall (scaled by a house's
// `bay`)
export const WIN = { lo: 0.9, hi: 2.2, half: 0.58 };
export const BAY = 2.7;

// --- Colours (linear) ----------------------------------------------------------------------------------------------------
export const COLOURS = {
  white: [0.6, 0.6, 0.575], offWhite: [0.57, 0.55, 0.5], cream: [0.57, 0.51, 0.37], ochre: [0.55, 0.42, 0.22],
  palePink: [0.58, 0.45, 0.41], lightGrey: [0.45, 0.45, 0.43], beige: [0.52, 0.46, 0.35], oxblood: [0.3, 0.075, 0.06],
  logs: [0.13, 0.068, 0.036], larch: [0.27, 0.13, 0.06],
  honeyLogs: [0.3, 0.15, 0.06], freshLarch: [0.44, 0.3, 0.16], barn: [0.12, 0.075, 0.045], stone: [0.42, 0.41, 0.38],
  concrete: [0.3, 0.29, 0.27],
  paleYellow: [0.6, 0.52, 0.27], blush: [0.6, 0.48, 0.44], salmon: [0.6, 0.42, 0.33], umber: [0.2, 0.11, 0.07]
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
 * own, skin: 'roof' (dark), 'brown' or 'slate' }), `steps` (walls standing between roofs, as surveyed), `outline` (the
 * parts' union at the ground: the player's walls, js/landmarks.js), `cornice` (an eaves slab round flat roofs: { out,
 * thick, colour }), `balconies` ({ on: a stretch of a wall, s0, s1, floors, depth, rail }), `doors` ({ on, s, w, colour,
 * garage? }), `chimneys` ([x, z, y top]).
 */
const C = COLOURS;
export const HOUSES = [
  {
    // The reformed parish's Pfarrhaus below St. Johann (Rathausstutz 2, four storeys and one more down the slope) under
    // a flat roof (10.9; batch 11 of 11/1744/1006) with its stair tower standing higher on the north (12.9). The
    // parish's own photographs (davosreformiert.ch, found by a web search; sure: the church's spire stands behind it
    // and the shape fits) and Mapillary's views up the Rathausstutz (2013) show it: a tall box clad all over in upright
    // larch boards, the stair tower in white render, dark frames. Its east side is guessed.
    id: 'w116881140', name: 'the Pfarrhaus at Rathausstutz 2',
    exclude: [{ x: -615.9, z: 314.6, r: 3 }],
    floor: -8.78, storey: 2.77, base: -9.83, colour: C.white, shutters: SHUTTERS.dark, bay: 1.1, plinth: 0.35,
    parts: [
      { ring: [[-615.16, 307.2], [-619.45, 304.46], [-625.96, 314.67], [-622.24, 317.04], [-623.17, 318.49], [-613.32, 324.78], [-605.88, 313.13], [-611.34, 309.64], [-613.13, 312.44], [-616.95, 310.01]], top: 10.88, colour: C.freshLarch, timber: 'all' },
      { ring: [[-616.95, 310.01], [-613.13, 312.44], [-610.49, 308.31], [-614.31, 305.87]], top: 12.9 }
    ],
    roofs: [],
    outline: [[-615.16, 307.2], [-619.45, 304.46], [-625.96, 314.67], [-622.24, 317.04], [-623.17, 318.49], [-613.32, 324.78], [-605.88, 313.13], [-611.34, 309.64], [-610.49, 308.31], [-614.31, 305.87]],
    cornice: { out: 0.25, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-605.88, 313.13], [-611.34, 309.64]], s: 3.24, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // Flats on the Brämabüelstrasse (7a, four storeys and one more down the slope) under a flat roof (−6.2; batch 2 of
    // 11/1744/1004). No photograph found: cream render, brown shutters and timber balconies to the south-west are
    // guessed.
    id: 'w124794950', name: 'the flats at Brämabüelstrasse 7a',
    exclude: [{ x: -603.1, z: 521.2, r: 3 }],
    floor: -21.88, storey: 3.09, base: -22.93, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-601.63, 528.4], [-597.72, 530.8], [-592.11, 521.66], [-598.44, 517.61], [-598.02, 516.93], [-600.78, 515.24], [-601.28, 516.05], [-608.5, 511.62], [-614.1, 520.75], [-610.5, 522.96], [-609.88, 521.94], [-601.01, 527.39]], top: -6.15 }
    ],
    roofs: [],
    outline: [[-601.63, 528.4], [-597.72, 530.8], [-592.11, 521.66], [-598.44, 517.61], [-598.02, 516.93], [-600.78, 515.24], [-601.28, 516.05], [-608.5, 511.62], [-614.1, 520.75], [-610.5, 522.96], [-609.88, 521.94], [-601.01, 527.39]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[-601.63, 528.4], [-597.72, 530.8]], s0: 0.5, s1: 4, floors: [-18.79, -15.7, -12.61, -9.52], depth: 1.4, rail: 'timber' },
      { on: [[-614.1, 520.75], [-610.5, 522.96]], s0: 0.5, s1: 3.5, floors: [-18.79, -15.7, -12.61, -9.52], depth: 1.4, rail: 'timber' },
      { on: [[-609.88, 521.94], [-601.01, 527.39]], s0: 0.5, s1: 9.75, floors: [-18.79, -15.7, -12.61, -9.52], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[-608.5, 511.62], [-614.1, 520.75]], s: 5.36, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A block of flats without a number in the register between the Talstrasse and the Brämabüelstrasse (five storeys)
    // under a flat roof (−7.3; batch 17 of 11/1744/1005). No photograph found: broken white render, plain windows and
    // metal balconies to the south-west are guessed.
    id: 'w97447416', name: 'the block west of the Brämabüelstrasse',
    exclude: [{ x: -595.4, z: 496.8, r: 3 }],
    floor: -21.77, storey: 2.83, base: -22.82, colour: C.offWhite, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-594.07, 508.65], [-584.03, 493.55], [-596.83, 485.04], [-606.87, 500.15]], top: -7.32 }
    ],
    roofs: [],
    outline: [[-594.07, 508.65], [-584.03, 493.55], [-596.83, 485.04], [-606.87, 500.15]],
    cornice: { out: 0.4, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[-606.87, 500.15], [-594.07, 508.65]], s0: 1, s1: 14.75, floors: [-18.94], depth: 1.5, rail: 'metal' },
      { on: [[-606.87, 500.15], [-594.07, 508.65]], s0: 0.5, s1: 14.75, floors: [-16.11, -13.28, -10.45], depth: 1.5, rail: 'metal' }
    ],
    doors: [
      { on: [[-596.83, 485.04], [-606.87, 500.15]], s: 9.07, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // Flats of 1997 (Brämabüelstrasse 7, four storeys and one more down the slope) under a flat roof (−7.6; batch 0 of
    // 11/1744/1004). No photograph found: light grey render, larch boards on the top storey, dark frames and glass
    // balconies to the south-west are guessed.
    id: 'w124794952', name: 'the flats at Brämabüelstrasse 7',
    exclude: [{ x: -585.1, z: 530.5, r: 3 }],
    floor: -23.74, storey: 3.17, base: -24.79, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 1.1, plinth: 0.35,
    timber: { from: -11.06, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-583.24, 524.5], [-583.68, 525.21], [-591.38, 520.48], [-596.84, 529.38], [-593.35, 531.52], [-592.72, 530.48], [-582.2, 536.94], [-582.84, 537.98], [-578.74, 540.49], [-573.49, 531.94], [-581.3, 526.79], [-580.81, 525.99]], top: -7.57 }
    ],
    roofs: [],
    outline: [[-583.24, 524.5], [-583.68, 525.21], [-591.38, 520.48], [-596.84, 529.38], [-593.35, 531.52], [-592.72, 530.48], [-582.2, 536.94], [-582.84, 537.98], [-578.74, 540.49], [-573.49, 531.94], [-581.3, 526.79], [-580.81, 525.99]],
    cornice: { out: 0.35, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[-596.84, 529.38], [-593.35, 531.52]], s0: 0.5, s1: 3.5, floors: [-17.4, -14.23, -11.06], depth: 1.6, rail: 'glass' },
      { on: [[-592.72, 530.48], [-582.2, 536.94]], s0: 0.5, s1: 11.75, floors: [-20.57, -17.4, -14.23, -11.06], depth: 1.6, rail: 'glass' },
      { on: [[-582.84, 537.98], [-578.74, 540.49]], s0: 0.5, s1: 4.25, floors: [-20.57, -17.4, -14.23, -11.06], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[-578.74, 540.49], [-573.49, 531.94]], s: 5.02, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // The stable of 1910 by the Jakobshorn's valley station (Brämabüelstrasse 11b; the register's), now an office and
    // shop, under flat roofs (−12.6 to −13.5; batch 6 of 11/1745/1005, which also holds the small house OpenStreetMap
    // draws apart, w1530254973). Mapillary's views from the valley station's forecourt (2013, 21–37 m off; the bearings
    // fit, sure) show it: cream render with a mountain hotels' sign on its gable wall, a dark timber front at the
    // ground. Its north side is guessed; its low hall along the tracks (batch 0), under whose broad roof a footway
    // runs, stays as the survey has it.
    id: 'w97447405', name: 'the old stable by the Jakobshorn\'s valley station',
    exclude: [{ x: -565.8, z: 421.6, r: 3 }],
    floor: -24.26, storey: 2.85, base: -25.31, colour: C.cream, shutters: SHUTTERS.none, bay: 1.2, plinth: 0.35,
    also: ['w1530254973'],
    parts: [
      { ring: [[-565.21, 412.66], [-563.95, 410.67], [-567.97, 408.12], [-573.21, 416.36], [-570.42, 418.13], [-566.44, 411.87]], top: -13.48 },
      { ring: [[-565.01, 435.25], [-554.84, 419.24], [-570.92, 431.49]], top: -12.94 },
      { ring: [[-576.61, 427.88], [-570.92, 431.49], [-566.44, 411.87]], top: -12.94 },
      { ring: [[-566.44, 411.87], [-570.92, 431.49], [-554.84, 419.24]], top: -12.57 }
    ],
    roofs: [],
    outline: [[-554.84, 419.24], [-565.21, 412.65], [-563.95, 410.67], [-567.97, 408.12], [-573.21, 416.36], [-570.42, 418.13], [-576.61, 427.88], [-565.01, 435.25]],
    cornice: { out: 0.7, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    doors: [
      { on: [[-565.01, 435.25], [-554.84, 419.24]], s: 9.48, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A block of flats without a number in the register on the Landwasser's west bank (six storeys) under a flat roof
    // (−7.0; batch 11 of 11/1745/1005). Mapillary's views across the river from the east (2013, 70–76 m off; fairly
    // sure): white render, plain windows in even rows, balconies. Its west side is guessed.
    id: 'w97447418', name: 'the block on the Landwasser at the Brämabüelstrasse',
    exclude: [{ x: -560.7, z: 493.3, r: 3 }],
    floor: -24.44, storey: 2.86, base: -25.49, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-573.5, 498.62], [-560.6, 507.19], [-547.89, 488.07], [-560.79, 479.49]], top: -6.96 }
    ],
    roofs: [],
    outline: [[-573.5, 498.62], [-560.6, 507.19], [-547.89, 488.07], [-560.79, 479.49]],
    cornice: { out: 0.4, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[-573.5, 498.62], [-560.6, 507.19]], s0: 3.25, s1: 14.75, floors: [-21.58], depth: 1.5, rail: 'metal' },
      { on: [[-573.5, 498.62], [-560.6, 507.19]], s0: 0.5, s1: 14.75, floors: [-18.72, -15.86, -13, -10.14], depth: 1.5, rail: 'metal' }
    ],
    doors: [
      { on: [[-560.6, 507.19], [-547.89, 488.07]], s: 11.48, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The Campanula (Hintere Gasse 4a and 4b, five storeys; OpenStreetMap draws the two halves apart, w1529628190 and
    // w123380400), a curved block of holiday flats below the church stepping down the slope under flat roofs (10.2 over
    // two lower terraces at 7.3 and 4.7; batch 5 of 11/1745/1007). After a holiday flat's photograph found by a web
    // search (not sure it is this house; the curve fits): deep balconies round the curve with a facing of brown boards
    // and a green iron rail, cream render. Its back to the lane is guessed.
    id: 'w1529628190', name: 'the Campanula at Hintere Gasse 4',
    exclude: [{ x: -538.5, z: 212.8, r: 3 }],
    floor: -10.21, storey: 2.87, base: -11.26, colour: C.cream, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    also: ['w123380400'],
    parts: [
      { ring: [[-549, 228], [-552.73, 226.67], [-552.11, 225.07], [-554.78, 224.13], [-554.34, 222.98], [-559.18, 221.98], [-558.51, 219.74], [-558.54, 219.61], [-561.6, 228.92], [-554.16, 231.05], [-554.36, 232.05], [-552.28, 232.42], [-550.5, 231.67], [-549.53, 230.69], [-549.12, 229.51], [-549.08, 228.26]], top: 4.68 },
      { ring: [[-524.69, 215.29], [-522.29, 214.17], [-521.03, 214.49], [-519.44, 214.25], [-517.7, 212.93], [-517.19, 211.06], [-517.81, 209.86], [-515.31, 204.44], [-519.99, 202.86], [-521.06, 205.62], [-518.48, 207.01], [-520.1, 211.66], [-525.37, 214.12]], top: 4.68 },
      { ring: [[-530.02, 209.48], [-526.99, 214.88], [-520.1, 211.66], [-518.48, 207.01], [-521.06, 205.62], [-519.85, 202.5], [-523.86, 200.91], [-525.73, 205.44], [-525.09, 205.67], [-526.86, 210.74]], top: 7.34 },
      { ring: [[-548.56, 220.91], [-549.95, 221.42], [-558.14, 218.47], [-559.18, 221.98], [-554.34, 222.98], [-554.78, 224.13], [-552.11, 225.07], [-552.73, 226.67], [-547.82, 228.42], [-545.69, 226.16]], top: 7.34 },
      { ring: [[-543.48, 193.91], [-545.13, 197.99], [-548.1, 199.93], [-551.71, 198.87], [-552.7, 201.87], [-553.98, 201.49], [-556.38, 209.32], [-555.49, 209.56], [-555.83, 210.47], [-556.46, 210.39], [-557.7, 214.66], [-557.08, 214.84], [-558.47, 218.35], [-549.95, 221.42], [-547.27, 220.43], [-545.88, 216.25], [-546.29, 215.03], [-543.03, 213.69], [-543.71, 211.89], [-542.75, 212.18], [-541.8, 212], [-541.09, 211.42], [-540.56, 210.38], [-539.33, 210.58], [-538.46, 210.25], [-537.57, 209.47], [-537.51, 208.34], [-536.7, 208.03], [-536.26, 209.11], [-534.44, 208.15], [-534.13, 208.85], [-531.19, 209.9], [-530.34, 209.36], [-526.86, 210.74], [-525.09, 205.67], [-525.73, 205.44], [-523.86, 200.9], [-540.32, 194.24], [-540.67, 195.04]], top: 10.18 }
    ],
    roofs: [],
    outline: [[-543.48, 193.91], [-545.13, 197.99], [-548.1, 199.93], [-551.71, 198.87], [-552.7, 201.87], [-553.98, 201.49], [-556.38, 209.32], [-555.49, 209.56], [-555.83, 210.47], [-556.46, 210.39], [-557.7, 214.66], [-557.08, 214.84], [-558.47, 218.35], [-558.14, 218.47], [-558.51, 219.73], [-558.54, 219.61], [-561.6, 228.92], [-554.16, 231.05], [-554.36, 232.05], [-552.28, 232.42], [-550.5, 231.67], [-549.53, 230.69], [-549.12, 229.51], [-549.08, 228.26], [-549, 228], [-547.82, 228.42], [-545.69, 226.16], [-548.56, 220.91], [-547.27, 220.43], [-545.88, 216.25], [-546.29, 215.03], [-543.03, 213.69], [-543.71, 211.89], [-542.75, 212.18], [-541.8, 212], [-541.09, 211.42], [-540.56, 210.38], [-539.33, 210.58], [-538.46, 210.25], [-537.57, 209.47], [-537.51, 208.34], [-536.7, 208.03], [-536.26, 209.11], [-534.44, 208.15], [-534.13, 208.85], [-531.19, 209.9], [-530.34, 209.36], [-530.02, 209.49], [-526.99, 214.88], [-525.37, 214.12], [-524.69, 215.29], [-522.29, 214.17], [-521.03, 214.49], [-519.44, 214.25], [-517.7, 212.93], [-517.19, 211.06], [-517.81, 209.86], [-515.31, 204.44], [-519.99, 202.86], [-519.85, 202.5], [-523.86, 200.9], [-540.32, 194.24], [-540.67, 195.04]],
    cornice: { out: 0.6, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[-561.6, 228.92], [-554.16, 231.05]], s0: 3, s1: 7, floors: [-7.34], depth: 1.8, rail: 'greenTimber' },
      { on: [[-561.6, 228.92], [-554.16, 231.05]], s0: 0.5, s1: 7, floors: [-4.47, -1.6, 1.27], depth: 1.8, rail: 'greenTimber' },
      { on: [[-517.81, 209.86], [-515.31, 204.44]], s0: 0.5, s1: 5.25, floors: [-4.47, -1.6, 1.27], depth: 1.8, rail: 'greenTimber' },
      { on: [[-547.27, 220.43], [-545.88, 216.25]], s0: 0.5, s1: 3.75, floors: [-4.47, -1.6, 1.27, 4.14, 7.01], depth: 1.8, rail: 'greenTimber' }
    ],
    doors: [
      { on: [[-558.54, 219.61], [-561.6, 228.92]], s: 4.9, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // Flats of 1995 (Brämabüelstrasse 15, four storeys) and Brämabüelstrasse 13 joined to them (OpenStreetMap draws it
    // apart, w116881137), stepping down to the tracks under flat roofs (−6.8 to −16.1; batch 6 of 11/1745/1006).
    // Mapillary's views from the station's platforms (2013; the bearings fit, sure) show them across the tracks: cream
    // and white render, brown timber balconies stacked on the south-west, flat roofs with dark eaves.
    id: 'w116881150', name: 'the flats at Brämabüelstrasse 15',
    exclude: [{ x: -535.5, z: 391.6, r: 3 }],
    floor: -25.05, storey: 3, base: -26.1, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w116881137'],
    parts: [
      { ring: [[-541.38, 406.59], [-542.12, 407.71], [-547.16, 404.34], [-545.92, 402.48], [-546.58, 402.05], [-550.93, 408.57], [-550.41, 412.64], [-541.81, 418.38], [-535.73, 409.28], [-536.33, 408.88], [-536.83, 409.63]], top: -16.12 },
      { ring: [[-536.83, 409.63], [-531.44, 401.55], [-537.99, 397.18], [-537.52, 396.47], [-540.56, 394.45], [-547.16, 404.34], [-542.12, 407.71], [-541.38, 406.59]], top: -12.75 },
      { ring: [[-537.99, 397.18], [-530.23, 402.36], [-519.16, 385.77], [-522.36, 383.63], [-526.98, 390.54], [-526.6, 390.79], [-530.01, 395.89], [-533.03, 396.73], [-534.29, 395.89], [-535.55, 397.79], [-537.52, 396.47]], top: -9.31 },
      { ring: [[-533.03, 396.73], [-530.01, 395.89], [-526.6, 390.79], [-526.98, 390.54], [-522.1, 383.24], [-533.11, 375.89], [-531.09, 372.87], [-542.54, 365.23], [-552.36, 379.94], [-542.66, 386.42], [-546.31, 391.88], [-541.84, 394.87], [-541.25, 393.99], [-535.55, 397.79], [-534.29, 395.89]], top: -6.77 }
    ],
    roofs: [],
    outline: [[-522.36, 383.63], [-522.1, 383.24], [-533.11, 375.89], [-531.09, 372.87], [-542.54, 365.23], [-552.36, 379.94], [-542.66, 386.42], [-546.31, 391.88], [-541.84, 394.87], [-541.25, 393.99], [-540.56, 394.45], [-545.92, 402.48], [-546.58, 402.05], [-550.93, 408.57], [-550.41, 412.64], [-541.81, 418.38], [-535.73, 409.28], [-536.33, 408.88], [-531.44, 401.55], [-530.23, 402.36], [-519.16, 385.77]],
    cornice: { out: 0.6, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[-550.93, 408.57], [-550.41, 412.64]], s0: 0.5, s1: 3.5, floors: [-19.05], depth: 1.6, rail: 'timber' },
      { on: [[-550.41, 412.64], [-541.81, 418.38]], s0: 0.5, s1: 9.75, floors: [-22.05, -19.05], depth: 1.6, rail: 'timber' },
      { on: [[-552.36, 379.94], [-542.66, 386.42]], s0: 3.75, s1: 11, floors: [-19.05], depth: 1.6, rail: 'timber' },
      { on: [[-552.36, 379.94], [-542.66, 386.42]], s0: 0.5, s1: 11, floors: [-16.05, -13.05, -10.05], depth: 1.6, rail: 'timber' },
      { on: [[-546.31, 391.88], [-541.84, 394.87]], s0: 0.5, s1: 4.75, floors: [-19.05, -16.05, -13.05, -10.05], depth: 1.6, rail: 'timber' }
    ],
    doors: [
      { on: [[-536.83, 409.63], [-531.44, 401.55]], s: 4.86, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A square block of flats without a number in the register (five storeys) between the Skistrasse and the river
    // under a flat roof (−9.3; batch 8 of 11/1745/1005). Mapillary's views along the river (2013; 62–67 m off, the
    // bearings fit) show it and its twin to the north: white render, plain windows, balconies with brown boards on the
    // south.
    id: 'w124794969', name: 'the block at the Skistrasse by the Landwasser',
    exclude: [{ x: -435, z: 471.1, r: 3 }],
    floor: -25.61, storey: 2.67, base: -26.66, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-432.8, 482.82], [-428.52, 484.83], [-425.7, 483.6], [-419.08, 469.54], [-444.4, 457.63], [-451.01, 471.67], [-449.88, 474.78], [-446, 476.6], [-445.22, 474.95], [-442.49, 476.24], [-443.27, 477.89], [-435.33, 481.62], [-434.6, 480.08], [-432.07, 481.28]], top: -9.31 }
    ],
    roofs: [],
    outline: [[-432.8, 482.82], [-428.52, 484.83], [-425.7, 483.6], [-419.08, 469.54], [-444.4, 457.63], [-451.01, 471.67], [-449.88, 474.78], [-446, 476.6], [-445.22, 474.95], [-442.49, 476.24], [-443.27, 477.89], [-435.33, 481.62], [-434.6, 480.08], [-432.07, 481.28]],
    cornice: { out: 0.4, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[-432.8, 482.82], [-428.52, 484.83]], s0: 0.5, s1: 3.25, floors: [-22.94], depth: 1.5, rail: 'timberWhite' },
      { on: [[-432.8, 482.82], [-428.52, 484.83]], s0: 0.5, s1: 4, floors: [-20.27, -17.6, -14.93, -12.26], depth: 1.5, rail: 'timberWhite' },
      { on: [[-449.88, 474.78], [-446, 476.6]], s0: 0.5, s1: 3.75, floors: [-22.94, -20.27, -17.6, -14.93, -12.26], depth: 1.5, rail: 'timberWhite' },
      { on: [[-443.27, 477.89], [-435.33, 481.62]], s0: 0.5, s1: 8.25, floors: [-22.94, -20.27, -17.6, -14.93, -12.26], depth: 1.5, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[-444.4, 457.63], [-451.01, 471.67]], s: 7.76, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The twin block to the north (five storeys; batch 4 of 11/1745/1005, −8.6). Mapillary's view from the north
    // (2013): white render, plain windows; the balconies on the south as its twin's.
    id: 'w124795000', name: 'the block north of it on the Skistrasse',
    exclude: [{ x: -418.3, z: 435.9, r: 3 }],
    floor: -25.14, storey: 2.71, base: -26.19, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-416.08, 447.53], [-411.8, 449.55], [-408.99, 448.32], [-402.37, 434.25], [-427.68, 422.34], [-434.29, 436.38], [-433.16, 439.5], [-429.29, 441.32], [-428.51, 439.67], [-425.78, 440.95], [-426.56, 442.61], [-418.62, 446.34], [-417.89, 444.8], [-415.36, 445.99]], top: -8.57 }
    ],
    roofs: [],
    outline: [[-416.08, 447.53], [-411.8, 449.55], [-408.99, 448.32], [-402.37, 434.25], [-427.68, 422.34], [-434.29, 436.38], [-433.16, 439.5], [-429.29, 441.32], [-428.51, 439.67], [-425.78, 440.95], [-426.56, 442.61], [-418.62, 446.34], [-417.89, 444.8], [-415.36, 445.99]],
    cornice: { out: 0.4, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[-416.08, 447.53], [-411.8, 449.55]], s0: 0.5, s1: 4, floors: [-22.43, -19.72, -17.01, -14.3, -11.59], depth: 1.5, rail: 'timberWhite' },
      { on: [[-433.16, 439.5], [-429.29, 441.32]], s0: 0.5, s1: 3.75, floors: [-22.43, -19.72, -17.01, -14.3, -11.59], depth: 1.5, rail: 'timberWhite' },
      { on: [[-426.56, 442.61], [-418.62, 446.34]], s0: 0.5, s1: 8.25, floors: [-22.43, -19.72, -17.01, -14.3, -11.59], depth: 1.5, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[-427.68, 422.34], [-434.29, 436.38]], s: 7.76, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The Gasthaus Suvretta of 1913 (Skistrasse 2, six storeys) under a hipped roof (eaves −8.3, ridge −3.8; batch 16
    // of 11/1746/1006). Mapillary's views from the Skistrasse (2013–2019, 18–60 m off; the bearings fit) and a web
    // photograph that fits it (not sure): white render, white frames in even rows, a dark roof, balconies with red
    // rails on the south, its name on the west front.
    id: 'w116881251', name: 'the Gasthaus Suvretta at Skistrasse 2',
    exclude: [{ x: -417.6, z: 299.8, r: 3 }],
    floor: -24.84, storey: 2.8, base: -25.89, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-406.73, 298.51], [-423.18, 290.4], [-428.51, 301.22], [-412.06, 309.33]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-428.46, -7.58, 301.13, -420.88, -3.76, 298.13, -423.21, -7.58, 290.46],
        [-423.21, -7.58, 290.46, -420.88, -3.76, 298.13, -406.76, -7.58, 298.57],
        [-420.88, -3.76, 298.13, -414.26, -3.76, 301.39, -406.76, -7.58, 298.57],
        [-406.76, -7.58, 298.57, -414.26, -3.76, 301.39, -412.01, -7.58, 309.23],
        [-414.26, -3.76, 301.39, -420.88, -3.76, 298.13, -412.01, -7.58, 309.23],
        [-420.88, -3.76, 298.13, -428.46, -7.58, 301.13, -412.01, -7.58, 309.23],
        [-412.01, -7.58, 309.23, -428.46, -7.58, 301.13, -411.6, -8.28, 310.66],
        [-411.6, -8.28, 310.66, -428.46, -7.58, 301.13, -429.85, -8.28, 301.67],
        [-429.85, -8.28, 301.67, -428.46, -7.58, 301.13, -423.64, -8.28, 289.06],
        [-428.46, -7.58, 301.13, -423.21, -7.58, 290.46, -423.64, -8.28, 289.06],
        [-423.21, -7.58, 290.46, -406.76, -7.58, 298.57, -423.64, -8.28, 289.06],
        [-423.64, -8.28, 289.06, -406.76, -7.58, 298.57, -405.39, -8.28, 298.05],
        [-406.76, -7.58, 298.57, -412.01, -7.58, 309.23, -405.39, -8.28, 298.05],
        [-412.01, -7.58, 309.23, -411.6, -8.28, 310.66, -405.39, -8.28, 298.05]
      ]
    }],
    outline: [[-406.73, 298.51], [-423.18, 290.4], [-428.51, 301.22], [-412.06, 309.33]],
    balconies: [
      { on: [[-428.51, 301.22], [-412.06, 309.33]], s0: 13, s1: 17.75, floors: [-22.04], depth: 1.4, rail: 'red' },
      { on: [[-428.51, 301.22], [-412.06, 309.33]], s0: 0.5, s1: 17.75, floors: [-19.24, -16.44, -13.64, -10.84], depth: 1.4, rail: 'red' }
    ],
    doors: [
      { on: [[-406.73, 298.51], [-423.18, 290.4]], s: 9.17, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ],
    letters: [
      { on: [[-406.73, 298.51], [-423.18, 290.4]], s: 9.17, w: 5.2, y0: -8.6, y1: -7.95, key: 'suvretta' }
    ]
  },
  {
    // The Haus Riva of 2010 (Talstrasse 14, five storeys) under a flat roof (−3.5; batch 9 of 11/1746/1007). No
    // photograph found: broken white render, larch on the top storey, dark frames and glass balconies are guessed.
    id: 'w124795030', name: 'the Haus Riva at Talstrasse 14',
    exclude: [{ x: -397.4, z: 184.1, r: 3 }],
    floor: -23.3, storey: 2.79, base: -24.35, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1.2, plinth: 0.35,
    timber: { from: -6.56, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-389.02, 193.84], [-382.83, 184.52], [-402.92, 171.18], [-412.02, 184.89], [-411.18, 188.62], [-408.4, 190.46], [-404.61, 189.64], [-403.96, 191.77], [-400.14, 194.14], [-398.68, 193.7], [-397.8, 195.85], [-395.52, 197.15], [-391.62, 195.99], [-390.54, 194.15]], top: -3.47 }
    ],
    roofs: [],
    outline: [[-389.02, 193.84], [-382.83, 184.52], [-402.92, 171.18], [-412.02, 184.89], [-411.18, 188.62], [-408.4, 190.46], [-404.61, 189.64], [-403.96, 191.77], [-400.14, 194.14], [-398.68, 193.7], [-397.8, 195.85], [-395.52, 197.15], [-391.62, 195.99], [-390.54, 194.15]],
    cornice: { out: 0.3, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[-403.96, 191.77], [-400.14, 194.14]], s0: 0.5, s1: 3.75, floors: [-20.51, -17.72, -14.93, -12.14, -9.35, -6.56], depth: 1.8, rail: 'glass' },
      { on: [[-395.52, 197.15], [-391.62, 195.99]], s0: 0.5, s1: 3.5, floors: [-17.72, -14.93, -12.14, -9.35, -6.56], depth: 1.8, rail: 'glass' }
    ],
    doors: [
      { on: [[-402.92, 171.18], [-412.02, 184.89]], s: 8.23, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // The house Domenica (Skistrasse 20, four storeys and one more under the roof's edge) under a flat roof (−8.9;
    // batch 2 of 11/1746/1005). No photograph that is sure of it: pale yellow render, green shutters, metal balconies
    // and its name are guessed.
    id: 'w124794998', name: 'the house Domenica at Skistrasse 20',
    exclude: [{ x: -390.5, z: 466.4, r: 3 }],
    floor: -25.48, storey: 2.72, base: -26.53, colour: C.paleYellow, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-380.26, 473.86], [-377.64, 468.36], [-379.23, 467.6], [-377.36, 463.68], [-396.56, 454.54], [-398.2, 457.98], [-399.95, 457.15], [-402.73, 463], [-401.01, 463.82], [-403.59, 469.23], [-384.31, 478.41], [-381.8, 473.13]], top: -8.87 }
    ],
    roofs: [],
    outline: [[-380.26, 473.86], [-377.64, 468.36], [-379.23, 467.6], [-377.36, 463.68], [-396.56, 454.54], [-398.2, 457.98], [-399.95, 457.15], [-402.73, 463], [-401.01, 463.82], [-403.59, 469.23], [-384.31, 478.41], [-381.8, 473.13]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[-403.59, 469.23], [-384.31, 478.41]], s0: 0.5, s1: 5.25, floors: [-22.76], depth: 1.6, rail: 'metal' },
      { on: [[-403.59, 469.23], [-384.31, 478.41]], s0: 0.5, s1: 20.75, floors: [-20.04, -17.32, -14.6, -11.88], depth: 1.6, rail: 'metal' }
    ],
    doors: [
      { on: [[-377.36, 463.68], [-396.56, 454.54]], s: 10.63, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ],
    letters: [
      { on: [[-377.36, 463.68], [-396.56, 454.54]], s: 10.63, w: 5.2, y0: -9.82, y1: -9.17, key: 'domenica' }
    ]
  },
  {
    // A house of 1895 (Dammstrasse 6, five storeys) under flat roofs of several heights (−4.7 to −9.6; batches 21, 20
    // and 11 of 11/1746/1007) with low white annexes to the south and east (batches 16, 19 and 7). Mapillary's view
    // down the Dammstrasse from the north-east (2013; 56 m off, the bearing fits) shows it: dark logs all over with
    // small windows in light frames. The annexes' look is guessed.
    id: 'w116881158', name: 'the old house at Dammstrasse 6',
    exclude: [{ x: -385.9, z: 255.6, r: 3 }, { x: -397.6, z: 264.5, r: 3 }, { x: -389.5, z: 249.5, r: 3 }, { x: -388.2, z: 240.6, r: 3 }, { x: -393, z: 255.2, r: 3 }, { x: -386.3, z: 260.6, r: 3 }],
    floor: -24.15, storey: 3.02, base: -25.2, colour: C.offWhite, shutters: SHUTTERS.none, bay: 1, plinth: 0.8,
    parts: [
      { ring: [[-392, 259.09], [-387.77, 261.44], [-380.04, 247.54], [-384.27, 245.19]], top: -9.63, colour: C.logs, timber: 'all' },
      { ring: [[-387.77, 261.44], [-400.14, 254.56], [-407.42, 267.66], [-395.05, 274.54]], top: -5.73, colour: C.logs, timber: 'all' },
      { ring: [[-393.69, 251.7], [-389.26, 254.16], [-385.27, 246.99], [-388.9, 244.97], [-389.71, 246.51], [-389.84, 246.44]], top: -17.73 },
      { ring: [[-391.97, 231.23], [-399.03, 244.68], [-393.16, 247.76], [-391.9, 245.36], [-389.71, 246.51], [-388.9, 244.97], [-385.27, 246.99], [-384.27, 245.19], [-380.04, 247.54], [-381.04, 249.35], [-380.04, 249.9], [-377.16, 244.39], [-387.88, 238.46], [-385.79, 234.47]], top: -15.2 },
      { ring: [[-396.84, 256.4], [-392, 259.09], [-389.26, 254.16], [-394.1, 251.47]], top: -4.69, colour: C.logs, timber: 'all' },
      { ring: [[-382.65, 254.94], [-383.8, 254.3], [-390.23, 265.86], [-388.14, 267.02], [-382.4, 256.7], [-383.34, 256.18]], top: -15.63 }
    ],
    roofs: [],
    outline: [[-396.84, 256.4], [-400.14, 254.56], [-407.42, 267.66], [-395.05, 274.54], [-390.23, 265.86], [-388.14, 267.02], [-382.4, 256.7], [-383.34, 256.18], [-382.65, 254.94], [-383.8, 254.3], [-381.05, 249.35], [-380.04, 249.9], [-377.16, 244.39], [-387.88, 238.46], [-385.79, 234.47], [-391.97, 231.23], [-399.03, 244.68], [-393.16, 247.76], [-391.9, 245.36], [-389.84, 246.44], [-393.69, 251.7], [-394.1, 251.47]],
    cornice: { out: 0.6, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    doors: [
      { on: [[-391.97, 231.23], [-399.03, 244.68]], s: 7.6, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // Flats of 1960 (Talstrasse 33, four storeys and the shops' storey) under a flat roof (−4.3; batch 5 of
    // 11/1746/1009) over low shops to the street (−15.3, −14.5). Mapillary's views up the Talstrasse from the south
    // (2015, 2021; 46–62 m off, the bearing fits, fairly sure): dark brown render, balconies in rows, the shops in
    // grey.
    id: 'w124795055', name: 'the flats at Talstrasse 33',
    exclude: [{ x: -378.9, z: 16.2, r: 3 }],
    floor: -21.35, storey: 2.79, base: -22.4, colour: C.umber, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-371.17, 20.68], [-368.03, 15.52], [-366.96, 16.16], [-363.26, 10.09], [-373.25, 4.01], [-380.1, 15.24]], top: -15.27, colour: C.lightGrey },
      { ring: [[-389.22, 14.39], [-387.13, 10.95], [-380.1, 15.24], [-373.25, 4.01], [-380.41, -0.35], [-389.34, 14.31]], top: -14.47, colour: C.lightGrey },
      { ring: [[-378.26, 32.93], [-370.9, 20.84], [-387.13, 10.95], [-394.49, 23.04]], top: -4.32 }
    ],
    roofs: [],
    outline: [[-378.26, 32.93], [-370.9, 20.84], [-371.17, 20.68], [-368.03, 15.52], [-366.96, 16.16], [-363.26, 10.09], [-380.41, -0.35], [-389.34, 14.31], [-389.22, 14.39], [-394.49, 23.04]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[-394.49, 23.04], [-378.26, 32.93]], s0: 0.5, s1: 18.5, floors: [-18.56, -15.77, -12.98, -10.19, -7.4], depth: 1.5, rail: 'metal' }
    ],
    doors: [
      { on: [[-387.13, 10.95], [-394.49, 23.04]], s: 7.08, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The stables of the Asta (Skistrasse 24a, two storeys; the register lists a garden house and three stables there)
    // under a low saddle roof (ridge −11.8, eaves −14.0; batch 0 of 11/1746/1004) at the foot of the Jakobshorn's
    // piste. Mapillary's views from the west show only the slope: a stone foot, dark boards with a few small windows,
    // hay doors and a brown roof are guessed after the valley's barns.
    id: 'w117012187', name: 'the stable Asta at Skistrasse 24a',
    exclude: [{ x: -374.8, z: 546.7, r: 3 }],
    floor: -21.94, storey: 2.66, base: -22.99, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -19.28, colour: C.barn },
    winUpTo: -19.28,
    parts: [
      { ring: [[-365.92, 547.09], [-379.24, 539.02], [-383.68, 546.35], [-370.35, 554.42]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-379.58, -13.96, 537.65, -381.86, -11.77, 543.34, -364.55, -13.96, 546.75],
        [-381.86, -11.77, 543.34, -368.53, -11.77, 551.41, -364.55, -13.96, 546.75],
        [-364.55, -13.96, 546.75, -368.53, -11.77, 551.41, -367.68, -11.77, 551.92],
        [-367.68, -11.77, 551.92, -368.53, -11.77, 551.41, -370.02, -13.82, 555.79],
        [-368.53, -11.77, 551.41, -381.86, -11.77, 543.34, -370.02, -13.82, 555.79],
        [-370.02, -13.82, 555.79, -381.86, -11.77, 543.34, -385.05, -13.82, 546.69],
        [-385.05, -13.82, 546.69, -381.86, -11.77, 543.34, -382.71, -11.77, 542.82],
        [-381.86, -11.77, 543.34, -379.58, -13.96, 537.65, -382.71, -11.77, 542.82]
      ]
    }],
    outline: [[-365.92, 547.09], [-379.24, 539.02], [-383.68, 546.35], [-370.35, 554.42]],
    doors: [
      { on: [[-383.68, 546.35], [-370.35, 554.42]], s: 7.79, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // Flats of 1975 (Dammstrasse 2, four storeys) under a flat roof (−8.6; batch 25 of 11/1746/1007) over two low wings
    // (−18.2, −17.7). Mapillary's views (2013, 2019; the bearings fit): cream render, windows in brown frames. The
    // balconies to the south-west are guessed.
    id: 'w116881276', name: 'the flats at Dammstrasse 2',
    exclude: [{ x: -370.9, z: 205.8, r: 3 }],
    floor: -23.94, storey: 3.02, base: -24.99, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-373.26, 207.34], [-372.83, 206.6], [-373.79, 206.04], [-367.57, 195.35], [-366.99, 195.77], [-365.71, 193.23], [-372.09, 188.24], [-384.04, 211.9], [-378.39, 214.74], [-373.88, 206.98]], top: -18.16 },
      { ring: [[-361.79, 209.22], [-357.81, 202.38], [-367.57, 195.35], [-373.79, 206.04], [-372.83, 206.6], [-371.17, 203.76]], top: -17.68 },
      { ring: [[-371.17, 203.76], [-373.26, 207.34], [-373.88, 206.98], [-378.66, 215.2], [-372.04, 219.05], [-372.75, 220.27], [-367.53, 223.31], [-359.95, 210.29]], top: -8.56 }
    ],
    roofs: [],
    outline: [[-378.39, 214.74], [-378.66, 215.2], [-372.04, 219.05], [-372.75, 220.27], [-367.53, 223.31], [-359.95, 210.29], [-361.79, 209.22], [-357.81, 202.38], [-366.99, 195.77], [-365.71, 193.23], [-372.09, 188.24], [-384.04, 211.9]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[-378.66, 215.2], [-372.04, 219.05]], s0: 2.5, s1: 7, floors: [-20.92], depth: 1.4, rail: 'timber' },
      { on: [[-378.66, 215.2], [-372.04, 219.05]], s0: 0.5, s1: 7, floors: [-17.9, -14.88, -11.86], depth: 1.4, rail: 'timber' },
      { on: [[-372.75, 220.27], [-367.53, 223.31]], s0: 0.5, s1: 5.5, floors: [-20.92, -17.9, -14.88, -11.86], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[-361.79, 209.22], [-357.81, 202.38]], s: 3.96, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house of flats (Mattastrasse 3a, four storeys and one more) under a flat roof (−5.6; batch 0 of 11/1746/1008).
    // No photograph shows it: pale pink render, white shutters, balconies with brown boards are guessed.
    id: 'w117012339', name: 'the house at Mattastrasse 3a',
    exclude: [{ x: -366, z: 92.5, r: 3 }],
    floor: -21.93, storey: 2.67, base: -22.98, colour: C.palePink, shutters: SHUTTERS.white, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-375.42, 98.61], [-373.24, 99.96], [-356.67, 97.99], [-350.95, 92.75], [-357.31, 85.15], [-360.81, 85.54], [-365.51, 85.74], [-376.91, 87.08], [-380.97, 93.9], [-374.73, 97.52]], top: -5.62 }
    ],
    roofs: [],
    outline: [[-375.42, 98.61], [-373.24, 99.96], [-356.67, 97.99], [-350.95, 92.75], [-357.31, 85.15], [-360.81, 85.54], [-365.51, 85.74], [-376.91, 87.08], [-380.97, 93.9], [-374.73, 97.52]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[-373.24, 99.96], [-356.67, 97.99]], s0: 0.5, s1: 16, floors: [-19.26, -16.59, -13.92, -11.25, -8.58], depth: 1.4, rail: 'timberWhite' },
      { on: [[-380.97, 93.9], [-374.73, 97.52]], s0: 0.5, s1: 6.5, floors: [-19.26, -16.59, -13.92, -11.25, -8.58], depth: 1.4, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[-360.81, 85.54], [-365.51, 85.74]], s: 2.35, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A garage with its shop and filling station on the ground floor and flats over it (Talstrasse 22, four storeys
    // over the garage; the register's "Garage, Wohngebäude und Gewerbe"), the garage's broad flat roof (−13.7) round
    // the flats' L-shaped block (−5.7; batch 12 of 11/1746/1009). Mapillary's views along the Talstrasse (2013–2026;
    // the bearings fit, sure): the flats in salmon render with balconies in rows, the garage's grey front with a band
    // of glass under a broad canopy.
    id: 'w117012167', name: 'the garage and flats at Talstrasse 22',
    exclude: [{ x: -360.8, z: 47.2, r: 3 }],
    floor: -21.47, storey: 2.65, base: -22.52, colour: C.salmon, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-356.19, 26.59], [-382.51, 65.96], [-374.4, 71.05], [-357.97, 69.53], [-341.39, 56.49], [-342.34, 47.81], [-338.59, 47.25], [-340.43, 29.53], [-341.9, 26.54], [-344.3, 24.66], [-347.07, 23.5], [-350.62, 23.47], [-353.76, 24.49]], top: -13.71, colour: C.lightGrey },
      { ring: [[-345.2, 57.26], [-343.19, 55.19], [-343.89, 48.6], [-341.84, 48.18], [-342.73, 42.02], [-340.54, 41.83], [-341.39, 33.88], [-354.87, 35.32], [-354.72, 36.12], [-356.39, 36.46], [-356.02, 39.65], [-357.08, 39.79], [-356.42, 43.96], [-353.63, 43.52], [-353.11, 48.17], [-358.41, 48.5], [-359.04, 47.15], [-359.98, 46.32], [-361.33, 46.13], [-362.89, 46.69], [-364.01, 48.24], [-364.27, 51.28], [-368.68, 51.59], [-371.3, 49.81], [-378.64, 62.39], [-378, 68.4], [-372.98, 67.86], [-373.11, 66.59], [-366.56, 65.89], [-366.71, 64.5], [-363.78, 64.19], [-364.02, 61.99], [-357.49, 61.29], [-357.63, 59.98], [-356.76, 59.89], [-356.66, 60.78], [-353.03, 60.4], [-353.13, 59.47], [-347.07, 58.82], [-347.21, 57.47]], top: -5.74 }
    ],
    roofs: [],
    outline: [[-356.19, 26.59], [-382.51, 65.96], [-374.4, 71.05], [-357.97, 69.53], [-341.39, 56.49], [-342.29, 48.27], [-341.84, 48.18], [-341.9, 47.74], [-338.59, 47.25], [-340.43, 29.53], [-341.9, 26.54], [-344.3, 24.66], [-347.07, 23.5], [-350.62, 23.47], [-353.76, 24.49]],
    cornice: { out: 0.6, thick: 0.35, colour: [0.55, 0.55, 0.52] },
    doors: [
      { on: [[-338.59, 47.25], [-340.43, 29.53]], s: 8.91, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ],
    glazing: [
      { on: [[-356.19, 26.59], [-382.51, 65.96]], s0: 0.6, s1: 46.76, y0: -21.09, y1: -18.09 },
      { on: [[-382.51, 65.96], [-374.4, 71.05]], s0: 0.6, s1: 8.97, y0: -21.05, y1: -18.05 }
    ]
  },
  {
    // A garage's showroom and workshop hall of one high storey and a gallery under a flat roof (−14.7, the two front
    // pavilions −13.7; batch 10 of 11/1746/1008), about 1,750 m². Mapillary's views from the west (2013, 64–84 m off;
    // the bearing fits, fairly sure): light grey panels, a band of glass along the front, cars parked before it.
    id: 'w117012248', name: 'the car showroom at the Jatzstrasse',
    exclude: [{ x: -311, z: 82.2, r: 3 }],
    floor: -22.29, storey: 2.65, base: -23.34, colour: C.lightGrey, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    parts: [
      { ring: [[-338.79, 81.64], [-316.41, 109.49], [-283.2, 82.8], [-305.57, 54.95]], top: -14.66 },
      { ring: [[-314.12, 78.82], [-303.79, 70.51], [-308.95, 64.09], [-322.86, 75.27], [-321.61, 76.82], [-318.03, 73.95]], top: -13.67 },
      { ring: [[-338.47, 81.53], [-330.2, 91.82], [-323.64, 86.55], [-331.91, 76.26]], top: -13.67 }
    ],
    roofs: [],
    outline: [[-338.79, 81.64], [-316.41, 109.49], [-283.2, 82.8], [-305.57, 54.95]],
    cornice: { out: 0.4, thick: 0.4, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-331.91, 76.26], [-338.47, 81.53]], s: 4.21, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ],
    glazing: [
      { on: [[-338.79, 81.64], [-316.41, 109.49]], s0: 0.6, s1: 35.13, y0: -21.01, y1: -17.61 }
    ]
  },
  {
    // A house at Skistrasse 10 (the register: new, 2025, five storeys) as the survey has it: a house under a saddle
    // roof (ridge −6.8; batch 13 of 11/1746/1006) with two flat-roofed wings (−11.8, −12.0; batches 21 and 1). No
    // photograph found: white render, larch on the top storey, dark frames are guessed.
    id: 'w124795041', name: 'the house at Skistrasse 10',
    exclude: [{ x: -284.2, z: 301.7, r: 3 }, { x: -292.2, z: 307.4, r: 3 }, { x: -282.5, z: 300.3, r: 3 }],
    floor: -21.27, storey: 3, base: -22.32, colour: C.white, shutters: SHUTTERS.dark, bay: 1.1, plinth: 0.35,
    timber: { from: -12.27, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-287.64, 299.4], [-282.18, 305.25], [-281.76, 304.85], [-287.22, 299]], top: -11.79 },
      { ring: [[-282.1, 305.34], [-295.01, 317.28], [-302.31, 309.46], [-289.44, 297.46]], roof: 0 },
      { ring: [[-277.64, 302], [-283.87, 295.33], [-287.49, 298.71], [-286.32, 298.17], [-280.86, 304.02], [-281.26, 305.38]], top: -12 },
      { ring: [[-280.87, 304.02], [-286.33, 298.17], [-287.49, 298.71], [-281.26, 305.38]], top: -11.68 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-289.4, -9.31, 296.05, -285.73, -6.8, 301.44, -285, -6.8, 300.76],
        [-285, -6.8, 300.76, -285.73, -6.8, 301.44, -280.68, -9.19, 305.38],
        [-280.68, -9.19, 305.38, -285.73, -6.8, 301.44, -295.01, -9.19, 318.75],
        [-285.73, -6.8, 301.44, -298.59, -6.8, 313.44, -295.01, -9.19, 318.75],
        [-295.01, -9.19, 318.75, -298.59, -6.8, 313.44, -299.33, -6.8, 314.12],
        [-299.33, -6.8, 314.12, -298.59, -6.8, 313.44, -303.72, -9.31, 309.42],
        [-298.59, -6.8, 313.44, -285.73, -6.8, 301.44, -303.72, -9.31, 309.42],
        [-285.73, -6.8, 301.44, -289.4, -9.31, 296.05, -303.72, -9.31, 309.42]
      ]
    }],
    outline: [[-289.44, 297.46], [-302.31, 309.46], [-295.01, 317.28], [-282.1, 305.34], [-282.18, 305.25], [-281.76, 304.85], [-281.26, 305.38], [-277.64, 302], [-283.87, 295.33], [-287.49, 298.71], [-287.22, 299], [-287.64, 299.4]],
    doors: [
      { on: [[-302.31, 309.46], [-295.01, 317.28]], s: 5.35, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A block of flats (Skistrasse 9a, five storeys and two more down the slope) under a flat roof (−1.2; batch 15 of
    // 11/1746/1007), beside the twins at Skistrasse 9 and 11 (js/skistrasse.js). No photograph found: broken white
    // render, plain windows and balconies with brown boards on white slabs are guessed.
    id: 'w124794961', name: 'the block at Skistrasse 9a',
    exclude: [{ x: -268, z: 270.5, r: 3 }],
    floor: -22.58, storey: 3.01, base: -23.63, colour: C.offWhite, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-270.17, 285.67], [-261.37, 289.12], [-258.41, 281.57], [-259.65, 281.09], [-256.31, 272.57], [-256.67, 269.24], [-258.24, 267.32], [-257.2, 264.09], [-258.41, 254.56], [-265.59, 251.75], [-269.61, 262.01], [-268.94, 262.27], [-270.28, 265.68], [-271.34, 265.26], [-271.61, 265.95], [-274.9, 264.66], [-279.41, 276.16], [-275.14, 277.84], [-275.67, 279.17], [-269.86, 281.44], [-270.78, 283.81], [-269.62, 284.27]], top: -1.24 }
    ],
    roofs: [],
    outline: [[-270.17, 285.67], [-261.37, 289.12], [-258.41, 281.57], [-259.65, 281.09], [-256.31, 272.57], [-256.67, 269.24], [-258.24, 267.32], [-257.2, 264.09], [-258.41, 254.56], [-265.59, 251.75], [-269.61, 262.01], [-268.94, 262.27], [-270.28, 265.68], [-271.34, 265.26], [-271.61, 265.95], [-274.9, 264.66], [-279.41, 276.16], [-275.14, 277.84], [-275.67, 279.17], [-269.86, 281.44], [-270.78, 283.81], [-269.62, 284.27]],
    cornice: { out: 0.6, thick: 0.35, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[-270.17, 285.67], [-261.37, 289.12]], s0: 0.5, s1: 8.75, floors: [-16.56, -13.55, -10.54, -7.53, -4.52], depth: 1.6, rail: 'timberWhite' },
      { on: [[-279.41, 276.16], [-275.14, 277.84]], s0: 0.5, s1: 4, floors: [-19.57, -16.56, -13.55, -10.54, -7.53, -4.52], depth: 1.6, rail: 'timberWhite' },
      { on: [[-275.67, 279.17], [-269.86, 281.44]], s0: 0.5, s1: 5.5, floors: [-19.57, -16.56, -13.55, -10.54, -7.53, -4.52], depth: 1.6, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[-268.94, 262.27], [-270.28, 265.68]], s: 1.83, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house of flats (Mattastrasse 9, four storeys and one more) under a flat roof (−5.7; batch 0 of 11/1747/1008).
    // Mapillary's views across the Landwasser from the north-west (2013, 2019; 56–75 m off, the bearings fit): pale
    // pink render, plain windows in rows, a dark ground floor. Its balconies to the south are guessed.
    id: 'w124794962', name: 'the house at Mattastrasse 9',
    exclude: [{ x: -218.1, z: 112.2, r: 3 }],
    floor: -22.69, storey: 2.78, base: -23.74, colour: C.blush, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-225.47, 102.29], [-232.53, 110.56], [-229.9, 112.81], [-230.49, 113.51], [-226.46, 116.95], [-225.87, 116.26], [-220.61, 120.75], [-221.19, 121.44], [-217.41, 124.66], [-216.68, 123.8], [-214, 126.08], [-207.31, 118.24], [-207.86, 117.77], [-203.85, 112.66], [-220.69, 98.3], [-224.67, 102.97]], top: -5.69 }
    ],
    roofs: [],
    outline: [[-225.47, 102.29], [-232.53, 110.56], [-229.9, 112.81], [-230.49, 113.51], [-226.46, 116.95], [-225.87, 116.26], [-220.61, 120.75], [-221.19, 121.44], [-217.41, 124.66], [-216.68, 123.8], [-214, 126.08], [-207.31, 118.24], [-207.86, 117.77], [-203.85, 112.66], [-220.69, 98.3], [-224.67, 102.97]],
    cornice: { out: 0.4, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[-230.49, 113.51], [-226.46, 116.95]], s0: 0.5, s1: 4.75, floors: [-19.91, -17.13, -14.35, -11.57, -8.79], depth: 1.4, rail: 'metal' },
      { on: [[-225.87, 116.26], [-220.61, 120.75]], s0: 0.5, s1: 6.25, floors: [-19.91, -17.13, -14.35, -11.57, -8.79], depth: 1.4, rail: 'metal' },
      { on: [[-221.19, 121.44], [-217.41, 124.66]], s0: 0.5, s1: 4.25, floors: [-19.91, -17.13, -14.35, -11.57, -8.79], depth: 1.4, rail: 'metal' },
      { on: [[-214, 126.08], [-207.31, 118.24]], s0: 0.5, s1: 9.75, floors: [-19.91, -17.13, -14.35, -11.57, -8.79], depth: 1.4, rail: 'metal' },
      { on: [[-207.86, 117.77], [-203.85, 112.66]], s0: 0.5, s1: 5.75, floors: [-19.91, -17.13, -14.35, -11.57, -8.79], depth: 1.4, rail: 'metal' }
    ],
    doors: [
      { on: [[-225.47, 102.29], [-232.53, 110.56]], s: 5.44, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The Haus Contra (Mattastrasse 16, three storeys and more down the slope) under a flat roof (−2.4; batch 8 of
    // 11/1747/1007) with lower wings stepping down to the west (−7.7 to −9.9; OpenStreetMap draws them apart,
    // w1528682842). After a web photograph of a long cream block with stepped brown balconies on the meadow (not sure
    // it is this house): cream render, timber balconies to the south-west.
    id: 'w124795033', name: 'the Haus Contra at Mattastrasse 16',
    exclude: [{ x: -186.3, z: 265.5, r: 3 }],
    floor: -17.99, storey: 3.05, base: -19.04, colour: C.cream, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    also: ['w1528682842'],
    parts: [
      { ring: [[-200.47, 266.14], [-205.59, 251.56], [-208.68, 252.64], [-202.88, 269.21], [-202.65, 269.13], [-203.23, 267.5], [-200.75, 266.36], [-200.79, 266.25]], top: -9.94 },
      { ring: [[-205.63, 251.44], [-200.47, 266.14], [-194.73, 264.08], [-199.88, 249.41]], top: -9.51 },
      { ring: [[-200.75, 266.36], [-203.23, 267.5], [-201.64, 271.95], [-199.17, 270.77]], top: -8.58 },
      { ring: [[-194.35, 263.94], [-200.79, 266.25], [-199.17, 270.77], [-201.77, 272.01], [-199.76, 276.22], [-191.39, 272.23], [-193.52, 267.72], [-193.07, 267.51]], top: -7.69 },
      { ring: [[-170.99, 257.08], [-193.52, 267.72], [-186.77, 282.02], [-164.24, 271.38]], top: -2.43 }
    ],
    roofs: [],
    outline: [[-170.99, 257.08], [-193.07, 267.51], [-194.35, 263.94], [-194.73, 264.08], [-199.88, 249.41], [-205.63, 251.44], [-205.59, 251.56], [-208.68, 252.64], [-202.88, 269.21], [-202.65, 269.13], [-201.64, 271.95], [-201.77, 272.01], [-199.76, 276.22], [-191.39, 272.23], [-186.77, 282.02], [-164.24, 271.38]],
    cornice: { out: 0.6, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[-203.23, 267.5], [-201.64, 271.95]], s0: 0.5, s1: 4, floors: [-11.89], depth: 1.6, rail: 'timber' },
      { on: [[-201.77, 272.01], [-199.76, 276.22]], s0: 0.5, s1: 3, floors: [-11.89], depth: 1.6, rail: 'timber' },
      { on: [[-193.52, 267.72], [-186.77, 282.02]], s0: 5, s1: 15.25, floors: [-11.89, -8.84], depth: 1.6, rail: 'timber' },
      { on: [[-193.52, 267.72], [-186.77, 282.02]], s0: 0.5, s1: 15.25, floors: [-5.79], depth: 1.6, rail: 'timber' }
    ],
    doors: [
      { on: [[-203.23, 267.5], [-201.64, 271.95]], s: 2.36, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house on the Lärchenring (8, two storeys and its gable) under two saddle roofs stepping up the slope (ridges
    // 9.3 and 10.7; batches 13 and 2 of 11/1747/1006) with a flat-roofed annex to the north (3.4; batch 14). No
    // photograph found: white render, dark logs on its top storey, green shutters, a timber balcony to the valley are
    // guessed.
    id: 'w124795056', name: 'the house at Lärchenring 8',
    exclude: [{ x: -168.9, z: 338.8, r: 3 }, { x: -168.8, z: 349, r: 3 }, { x: -170.7, z: 358.1, r: 3 }],
    floor: -2.42, storey: 3.01, base: -3.47, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 3.6, colour: C.logs },
    parts: [
      { ring: [[-168.5, 343.39], [-165.08, 337.32], [-171.47, 333.73], [-171.85, 334.41], [-172.57, 343.77], [-171.95, 344.13], [-170.77, 342.1]], top: 3.4 },
      { ring: [[-171.63, 353.61], [-175.99, 351.07], [-170.77, 342.1], [-167.18, 344.14], [-166.55, 343.07], [-161.66, 345.91], [-167.3, 355.6]], roof: 0 },
      { ring: [[-172.29, 353.22], [-175.74, 359.24], [-170.46, 362.25], [-165.84, 354.18], [-166.31, 353.91]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-172.72, 9.34, 345.46, -164.26, 9.34, 350.38, -167.55, 7.56, 342.79],
        [-166.92, 7.1, 341.7, -167.55, 7.56, 342.79, -160.29, 7.1, 345.55],
        [-167.55, 7.56, 342.79, -164.26, 9.34, 350.38, -160.29, 7.1, 345.55],
        [-160.29, 7.1, 345.55, -164.26, 9.34, 350.38, -163.4, 9.34, 350.89],
        [-167.54, 6.6, 357.14, -167.17, 6.6, 357.36, -167.2, 6.85, 356.55],
        [-167.17, 6.6, 357.36, -163.4, 9.34, 350.89, -167.2, 6.85, 356.55],
        [-167.2, 6.85, 356.55, -163.4, 9.34, 350.89, -167.3, 7.13, 355.6],
        [-167.3, 7.13, 355.6, -163.4, 9.34, 350.89, -167.55, 7.84, 353.2],
        [-163.4, 9.34, 350.89, -164.26, 9.34, 350.38, -167.55, 7.84, 353.2],
        [-167.55, 7.84, 353.2, -164.26, 9.34, 350.38, -168.27, 7.84, 352.79],
        [-164.26, 9.34, 350.38, -172.72, 9.34, 345.46, -168.27, 7.84, 352.79],
        [-168.27, 7.84, 352.79, -172.72, 9.34, 345.46, -171.63, 6.97, 353.61],
        [-171.63, 6.97, 353.61, -172.72, 9.34, 345.46, -172.66, 6.7, 353.85],
        [-172.79, 6.6, 354.09, -172.66, 6.7, 353.85, -177.36, 6.6, 351.43],
        [-172.66, 6.7, 353.85, -172.72, 9.34, 345.46, -177.36, 6.6, 351.43],
        [-177.36, 6.6, 351.43, -172.72, 9.34, 345.46, -173.59, 9.34, 344.96],
        [-173.59, 9.34, 344.96, -172.72, 9.34, 345.46, -171.14, 7.57, 340.75],
        [-172.72, 9.34, 345.46, -167.55, 7.56, 342.79, -171.14, 7.57, 340.75]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-172.46, 10.71, 361.11, -167.85, 10.71, 353.03, -171.63, 9.66, 353.61],
        [-171.63, 9.66, 353.61, -167.85, 10.71, 353.03, -168.27, 10.54, 352.79],
        [-168.27, 10.54, 352.79, -167.85, 10.71, 353.03, -167.61, 10.71, 352.63],
        [-167.61, 10.71, 352.63, -167.85, 10.71, 353.03, -167.55, 10.54, 353.2],
        [-167.55, 10.54, 353.2, -167.85, 10.71, 353.03, -167.3, 9.83, 355.6],
        [-167.85, 10.71, 353.03, -172.46, 10.71, 361.11, -167.3, 9.83, 355.6],
        [-165.81, 9.82, 353.05, -166.31, 9.82, 353.91, -164.48, 9.04, 353.81],
        [-166.31, 9.82, 353.91, -167.3, 9.83, 355.6, -164.48, 9.04, 353.81],
        [-164.48, 9.04, 353.81, -167.3, 9.83, 355.6, -170.09, 9.04, 363.62],
        [-167.3, 9.83, 355.6, -172.46, 10.71, 361.11, -170.09, 9.04, 363.62],
        [-170.09, 9.04, 363.62, -172.46, 10.71, 361.11, -172.96, 10.71, 361.98],
        [-172.96, 10.71, 361.98, -172.46, 10.71, 361.11, -177.1, 9.04, 359.61],
        [-172.46, 10.71, 361.11, -171.63, 9.66, 353.61, -177.1, 9.04, 359.61],
        [-171.63, 9.66, 353.61, -172.29, 9.39, 353.22, -177.1, 9.04, 359.61],
        [-172.29, 9.39, 353.22, -173.16, 9.04, 352.72, -177.1, 9.04, 359.61]
      ]
    }],
    steps: [
      [-167.85, 10.71, 353.03, -167.55, 10.54, 353.2, -168.27, 10.54, 352.79]
    ],
    outline: [[-166.31, 353.91], [-161.66, 345.91], [-166.55, 343.07], [-167.18, 344.14], [-168.5, 343.39], [-165.08, 337.32], [-171.47, 333.73], [-171.85, 334.41], [-172.57, 343.77], [-171.95, 344.13], [-175.99, 351.07], [-172.29, 353.22], [-175.74, 359.24], [-170.46, 362.25], [-165.84, 354.18]],
    balconies: [
      { on: [[-171.85, 334.41], [-172.57, 343.77]], s0: 0.5, s1: 8.5, floors: [0.59], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[-165.08, 337.32], [-171.47, 333.73]], s: 3.66, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-166.51, 348.04, 10.24]]
  },
  {
    // A house of 1990 (Lärchenring 14, four storeys down the slope) under a roof of several faces (ridge 24.1; batch 1
    // of 11/1747/1005). No photograph found: cream render, larch boards on the top storey, brown shutters, timber
    // balconies to the valley are guessed.
    id: 'w124795061', name: 'the house at Lärchenring 14',
    exclude: [{ x: -160.8, z: 416, r: 3 }],
    floor: 9.88, storey: 2.97, base: 8.83, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 15.82, colour: C.larch },
    parts: [
      { ring: [[-164.15, 419.44], [-159.09, 428.03], [-154.12, 425.02], [-158.31, 418.06], [-157.62, 416.37], [-152.72, 413.61], [-158.25, 403.8], [-164.11, 407.1], [-162.63, 409.73], [-164.36, 409.99], [-168.74, 417.02]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-162.63, 21.55, 409.73, -162.94, 21.55, 409.18, -163.69, 21.18, 409.89],
        [-163.69, 21.18, 409.89, -162.94, 21.55, 409.18, -164.21, 21.18, 408.96],
        [-156.62, 20.46, 406.7, -162.32, 22.31, 406.1, -160.33, 22.31, 409.63],
        [-162.09, 24.08, 415.65, -164.55, 24.08, 417.13, -164.76, 23.45, 419.08],
        [-164.76, 23.45, 419.08, -164.55, 24.08, 417.13, -166.68, 23.38, 417.93],
        [-166.68, 23.38, 417.93, -164.55, 24.08, 417.13, -167.74, 22.19, 417.36],
        [-167.74, 22.19, 417.36, -164.55, 24.08, 417.13, -164.87, 21.48, 410.81],
        [-164.55, 24.08, 417.13, -162.09, 24.08, 415.65, -164.87, 21.48, 410.81],
        [-164.87, 21.48, 410.81, -162.09, 24.08, 415.65, -164.48, 21.33, 410.18],
        [-164.48, 21.33, 410.18, -162.09, 24.08, 415.65, -163.91, 21.6, 409.92],
        [-163.91, 21.6, 409.92, -162.09, 24.08, 415.65, -160.33, 22.31, 409.63],
        [-160.33, 22.31, 409.63, -162.09, 24.08, 415.65, -157.8, 22.83, 416.8],
        [-157.8, 22.83, 416.8, -162.09, 24.08, 415.65, -158.1, 22.61, 417.55],
        [-152.75, 18.75, 425.36, -157.19, 22.27, 417.98, -159.44, 18.75, 429.4],
        [-159.44, 18.75, 429.4, -157.19, 22.27, 417.98, -164.88, 23.1, 420.17],
        [-157.19, 22.27, 417.98, -158.1, 22.61, 417.55, -164.88, 23.1, 420.17],
        [-158.1, 22.61, 417.55, -162.09, 24.08, 415.65, -164.88, 23.1, 420.17],
        [-162.09, 24.08, 415.65, -164.76, 23.45, 419.08, -164.88, 23.1, 420.17],
        [-164.76, 23.45, 419.08, -166.68, 23.38, 417.93, -164.88, 23.1, 420.17],
        [-164.88, 23.1, 420.17, -166.68, 23.38, 417.93, -167.87, 22.99, 418.38],
        [-166.68, 23.38, 417.93, -167.74, 22.19, 417.36, -167.87, 22.99, 418.38],
        [-167.87, 22.99, 418.38, -167.74, 22.19, 417.36, -170.26, 20.7, 417.55],
        [-167.74, 22.19, 417.36, -164.87, 21.48, 410.81, -170.26, 20.7, 417.55],
        [-170.26, 20.7, 417.55, -164.87, 21.48, 410.81, -164.97, 20.77, 409.07],
        [-164.87, 21.48, 410.81, -164.48, 21.33, 410.18, -164.97, 20.77, 409.07],
        [-164.97, 20.77, 409.07, -164.48, 21.33, 410.18, -164.21, 21.18, 408.96],
        [-164.48, 21.33, 410.18, -163.91, 21.6, 409.92, -164.21, 21.18, 408.96],
        [-164.21, 21.18, 408.96, -163.91, 21.6, 409.92, -162.94, 21.55, 409.18],
        [-163.91, 21.6, 409.92, -160.33, 22.31, 409.63, -162.94, 21.55, 409.18],
        [-160.33, 22.31, 409.63, -162.32, 22.31, 406.1, -162.94, 21.55, 409.18],
        [-162.94, 21.55, 409.18, -162.32, 22.31, 406.1, -164.21, 21.18, 408.96],
        [-164.21, 21.18, 408.96, -162.32, 22.31, 406.1, -165.47, 21.18, 406.72],
        [-165.47, 21.18, 406.72, -162.32, 22.31, 406.1, -162.81, 22.31, 405.23],
        [-162.81, 22.31, 405.23, -162.32, 22.31, 406.1, -157.87, 20.07, 402.44],
        [-162.32, 22.31, 406.1, -156.62, 20.46, 406.7, -157.87, 20.07, 402.44],
        [-157.87, 20.07, 402.44, -156.62, 20.46, 406.7, -155.82, 20.07, 406.07],
        [-155.82, 20.07, 406.07, -156.62, 20.46, 406.7, -153.61, 20.07, 410],
        [-156.62, 20.46, 406.7, -160.33, 22.31, 409.63, -153.61, 20.07, 410],
        [-160.33, 22.31, 409.63, -157.8, 22.83, 416.8, -153.61, 20.07, 410],
        [-151.36, 20.07, 413.99, -153.61, 20.07, 410, -156.82, 22.54, 417.07],
        [-153.61, 20.07, 410, -157.8, 22.83, 416.8, -156.82, 22.54, 417.07],
        [-157.8, 22.83, 416.8, -158.1, 22.61, 417.55, -156.82, 22.54, 417.07],
        [-158.1, 22.61, 417.55, -157.19, 22.27, 417.98, -156.82, 22.54, 417.07]
      ]
    }],
    steps: [
      [-166.68, 23.38, 417.93, -167.36, 22.58, 417.52, -164.76, 23.45, 419.08],
      [-164.76, 23.45, 419.08, -167.36, 22.58, 417.52, -164.15, 23.2, 419.44]
    ],
    outline: [[-164.15, 419.44], [-159.09, 428.03], [-154.12, 425.02], [-158.31, 418.06], [-157.62, 416.37], [-152.72, 413.61], [-158.25, 403.8], [-164.11, 407.1], [-162.63, 409.73], [-164.36, 409.99], [-168.74, 417.02]],
    balconies: [
      { on: [[-164.15, 419.44], [-159.09, 428.03]], s0: 0.5, s1: 4.75, floors: [18.79], depth: 1.3, rail: 'timber' },
      { on: [[-164.36, 409.99], [-168.74, 417.02]], s0: 0.5, s1: 7.75, floors: [15.82, 18.79], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-152.72, 413.61], [-158.25, 403.8]], s: 5.63, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-163.41, 415.4, 24.98]]
  },
  {
    // New flats of 2020 (Lärchenring 6, "MFH Lärchenring", two storeys and one more down the slope): two houses under
    // saddle roofs (ridges 4.7 and 6.9; batches 6 and 3 of 11/1747/1006) and the flat-roofed link between them (4.9;
    // batch 0). After an architect's rendering found by a web search (fairly sure: two gables side by side and the link
    // fit): grey stone below, larch boards on the top storey and in the gables, dark frames, a grey roof, glass rails
    // to the valley.
    id: 'w1159013598', name: 'the flats Lärchenring 6',
    exclude: [{ x: -151, z: 306.2, r: 3 }, { x: -159.9, z: 317.9, r: 3 }, { x: -154.8, z: 312, r: 3 }],
    floor: -11.11, storey: 3.06, base: -12.16, colour: C.stone, shutters: SHUTTERS.dark, bay: 1.2, plinth: 0.35,
    timber: { from: 1.13, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-159.88, 305.14], [-150.94, 297.31], [-142.18, 307.32], [-151.11, 315.15]], roof: 0 },
      { ring: [[-151.01, 319], [-159.97, 326.85], [-168.8, 316.78], [-159.84, 308.93]], roof: 1 },
      { ring: [[-150.93, 313.39], [-155.68, 307.97], [-158.8, 310.7], [-154.05, 316.12]], top: 4.93 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-152.28, 1.79, 314.58, -151.16, 1.79, 315.86, -151.9, 1.98, 314.25],
        [-151.9, 1.98, 314.25, -151.16, 1.79, 315.86, -150.93, 2.47, 313.39],
        [-151.16, 1.79, 315.86, -145.44, 4.66, 310.85, -150.93, 2.47, 313.39],
        [-145.44, 4.66, 310.85, -145.77, 4.66, 310.47, -150.93, 2.47, 313.39],
        [-150.93, 2.47, 313.39, -145.77, 4.66, 310.47, -155.68, 2.47, 307.97],
        [-145.77, 4.66, 310.47, -154.54, 4.66, 300.46, -155.68, 2.47, 307.97],
        [-157.03, 1.79, 309.15, -156.66, 1.98, 308.82, -160.59, 1.79, 305.1],
        [-156.66, 1.98, 308.82, -155.68, 2.47, 307.97, -160.59, 1.79, 305.1],
        [-155.68, 2.47, 307.97, -154.54, 4.66, 300.46, -160.59, 1.79, 305.1],
        [-160.59, 1.79, 305.1, -154.54, 4.66, 300.46, -154.87, 4.66, 300.09],
        [-154.87, 4.66, 300.09, -154.54, 4.66, 300.46, -150.9, 2.67, 296.61],
        [-150.9, 2.67, 296.61, -154.54, 4.66, 300.46, -141.47, 2.67, 307.36],
        [-154.54, 4.66, 300.46, -145.77, 4.66, 310.47, -141.47, 2.67, 307.36],
        [-145.77, 4.66, 310.47, -145.44, 4.66, 310.85, -141.47, 2.67, 307.36]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-163.8, 6.91, 311.73, -163.47, 6.91, 312.11, -159.79, 4.45, 308.22],
        [-158.13, 4.45, 310.12, -159.79, 4.45, 308.22, -158.51, 4.68, 310.45],
        [-158.51, 4.68, 310.45, -159.79, 4.45, 308.22, -158.8, 4.86, 310.7],
        [-159.79, 4.45, 308.22, -163.47, 6.91, 312.11, -158.8, 4.86, 310.7],
        [-158.8, 4.86, 310.7, -163.47, 6.91, 312.11, -154.05, 4.86, 316.12],
        [-163.47, 6.91, 312.11, -154.64, 6.91, 322.19, -154.05, 4.86, 316.12],
        [-153.38, 4.45, 315.54, -153.76, 4.68, 315.87, -150.3, 4.45, 319.05],
        [-153.76, 4.68, 315.87, -154.05, 4.86, 316.12, -150.3, 4.45, 319.05],
        [-154.05, 4.86, 316.12, -154.64, 6.91, 322.19, -150.3, 4.45, 319.05],
        [-150.3, 4.45, 319.05, -154.64, 6.91, 322.19, -154.31, 6.91, 322.56],
        [-154.31, 6.91, 322.56, -154.64, 6.91, 322.19, -160.01, 4.37, 327.56],
        [-160.01, 4.37, 327.56, -154.64, 6.91, 322.19, -169.5, 4.37, 316.73],
        [-154.64, 6.91, 322.19, -163.47, 6.91, 312.11, -169.5, 4.37, 316.73],
        [-163.47, 6.91, 312.11, -163.8, 6.91, 311.73, -169.5, 4.37, 316.73]
      ]
    }],
    outline: [[-159.84, 308.93], [-168.8, 316.78], [-159.97, 326.85], [-151.01, 319], [-153.76, 315.87], [-151.9, 314.24], [-151.11, 315.15], [-142.18, 307.32], [-150.94, 297.31], [-159.88, 305.14], [-156.65, 308.82], [-158.51, 310.45]],
    balconies: [
      { on: [[-168.8, 316.78], [-159.97, 326.85]], s0: 0.5, s1: 8, floors: [-1.93], depth: 1.6, rail: 'glass' },
      { on: [[-168.8, 316.78], [-159.97, 326.85]], s0: 0.5, s1: 12.75, floors: [1.13], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[-154.05, 316.12], [-150.93, 313.39]], s: 2.07, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A house on the Lärchenring (10, three storeys down the slope) under a saddle roof (ridge 11.0; batch 5 of
    // 11/1747/1006). No photograph found: broken white render, dark logs on its top storey, green shutters and timber
    // balconies to the valley are guessed.
    id: 'w124795059', name: 'the house at Lärchenring 10',
    exclude: [{ x: -142.5, z: 360.6, r: 3 }],
    floor: -1.58, storey: 2.7, base: -2.63, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 1.12, colour: C.logs },
    parts: [
      { ring: [[-137.29, 363.42], [-137.66, 359.75], [-138.19, 348.82], [-143.71, 349.1], [-143.31, 357.13], [-149.84, 357.51], [-149.41, 366.33], [-147.28, 366.22], [-143.58, 372.06], [-135.27, 366.63]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-149.64, 10.01, 361.61, -149.43, 9.99, 365.98, -147.87, 11.02, 363.65],
        [-147.87, 11.02, 363.65, -146.66, 9.37, 367.19, -137.32, 11.02, 363.13],
        [-146.66, 9.37, 367.19, -135.27, 9.37, 366.63, -137.32, 11.02, 363.13],
        [-136.66, 9.4, 359.7, -137.32, 11.02, 363.13, -136.32, 11.02, 363.09],
        [-137.32, 11.02, 363.13, -135.27, 9.37, 366.63, -136.32, 11.02, 363.09],
        [-136.32, 11.02, 363.09, -135.27, 9.37, 366.63, -134.12, 9.37, 366.58],
        [-134.12, 9.37, 366.58, -135.27, 9.37, 366.63, -134.1, 9.12, 367.13],
        [-134.1, 9.12, 367.13, -135.27, 9.37, 366.63, -143.88, 6.45, 373.45],
        [-135.27, 9.37, 366.63, -146.66, 9.37, 367.19, -143.88, 6.45, 373.45],
        [-143.88, 6.45, 373.45, -146.66, 9.37, 367.19, -147.81, 9.37, 367.25],
        [-146.66, 9.37, 367.19, -147.87, 11.02, 363.65, -147.81, 9.37, 367.25],
        [-147.87, 11.02, 363.65, -149.43, 9.99, 365.98, -147.81, 9.37, 367.25],
        [-147.81, 9.37, 367.25, -149.43, 9.99, 365.98, -150.36, 9.37, 367.38],
        [-150.36, 9.37, 367.38, -149.43, 9.99, 365.98, -150.7, 9.4, 360.39],
        [-149.43, 9.99, 365.98, -149.64, 10.01, 361.61, -150.7, 9.4, 360.39],
        [-150.89, 7.57, 356.57, -150.7, 9.4, 360.39, -144.36, 7.54, 356.19],
        [-150.7, 9.4, 360.39, -149.64, 10.01, 361.61, -144.36, 7.54, 356.19],
        [-149.64, 10.01, 361.61, -147.87, 11.02, 363.65, -144.36, 7.54, 356.19],
        [-147.87, 11.02, 363.65, -137.32, 11.02, 363.13, -144.36, 7.54, 356.19],
        [-137.32, 11.02, 363.13, -136.66, 9.4, 359.7, -144.36, 7.54, 356.19],
        [-144.76, 3.7, 348.15, -144.36, 7.54, 356.19, -137.24, 3.7, 347.78],
        [-144.36, 7.54, 356.19, -136.66, 9.4, 359.7, -137.24, 3.7, 347.78]
      ]
    }],
    outline: [[-137.29, 363.42], [-137.66, 359.75], [-138.19, 348.82], [-143.71, 349.1], [-143.31, 357.13], [-149.84, 357.51], [-149.41, 366.33], [-147.28, 366.22], [-143.58, 372.06], [-135.27, 366.63]],
    balconies: [
      { on: [[-143.71, 349.1], [-143.31, 357.13]], s0: 0.5, s1: 4.75, floors: [1.12], depth: 1.3, rail: 'timber' },
      { on: [[-143.71, 349.1], [-143.31, 357.13]], s0: 4.5, s1: 7.5, floors: [3.82], depth: 1.3, rail: 'timber' },
      { on: [[-149.84, 357.51], [-149.41, 366.33]], s0: 0.5, s1: 8.25, floors: [3.82], depth: 1.3, rail: 'timber' },
      { on: [[-149.84, 357.51], [-149.41, 366.33]], s0: 2, s1: 8.25, floors: [6.52], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-138.19, 348.82], [-143.71, 349.1]], s: 2.76, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-143.78, 364.35, 11.92]]
  },
  {
    // A house of 2008 (Lärchenring 2, three storeys down the slope) under a low saddle roof (ridge 0.8; batches 14 of
    // 11/1747/1007 and 1 of 11/1747/1006). No photograph found: light grey render, larch on the top storey, dark frames
    // and glass balconies to the valley are guessed.
    id: 'w313792702', name: 'the house at Lärchenring 2',
    exclude: [{ x: -130.6, z: 280.8, r: 3 }, { x: -126.5, z: 277.3, r: 3 }],
    floor: -14.31, storey: 2.65, base: -15.36, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 1.15, plinth: 0.35,
    timber: { from: -6.36, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-130.92, 275.93], [-134.67, 277.88], [-131.08, 284.79], [-127.34, 282.85]], roof: 0 },
      { ring: [[-129.44, 283.94], [-127.2, 288.24], [-116.42, 282.65], [-121.33, 272.84], [-120.09, 272.2], [-123.09, 266.4], [-136.55, 273.38], [-134.31, 277.69]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-131.51, -1.77, 286.14, -132.89, 0.76, 281.32, -133.78, 0.76, 281.77],
        [-133.78, 0.76, 281.77, -132.89, 0.76, 281.32, -136.02, -1.77, 277.45],
        [-136.02, -1.77, 277.45, -132.89, 0.76, 281.32, -132.33, -1.77, 275.54],
        [-132.33, -1.77, 275.54, -132.89, 0.76, 281.32, -130.92, -1.25, 275.94],
        [-130.92, -1.25, 275.94, -132.89, 0.76, 281.32, -126.73, 0.3, 277.12],
        [-132.89, 0.76, 281.32, -126.32, 0.76, 277.91, -126.73, 0.3, 277.12],
        [-126.73, 0.3, 277.12, -126.32, 0.76, 277.91, -125.48, 0.76, 277.47],
        [-125.48, 0.76, 277.47, -126.32, 0.76, 277.91, -125.91, 0.3, 278.71],
        [-126.32, 0.76, 277.91, -132.89, 0.76, 281.32, -125.91, 0.3, 278.71],
        [-125.91, 0.3, 278.71, -132.89, 0.76, 281.32, -127.34, -1.26, 282.85],
        [-127.34, -1.26, 282.85, -132.89, 0.76, 281.32, -127.82, -1.77, 284.23],
        [-132.89, 0.76, 281.32, -131.51, -1.77, 286.14, -127.82, -1.77, 284.23]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-130.92, -1.84, 275.93, -126.73, -0.29, 277.12, -129.13, 0.37, 269.53],
        [-126.73, -0.29, 277.12, -125.91, -0.29, 278.71, -129.13, 0.37, 269.53],
        [-129.13, 0.37, 269.53, -125.91, -0.29, 278.71, -121.07, 0.37, 285.06],
        [-125.91, -0.29, 278.71, -127.34, -1.84, 282.85, -121.07, 0.37, 285.06],
        [-115.08, -3.27, 283.08, -121.07, 0.37, 285.06, -120.61, 0.37, 285.95],
        [-120.61, 0.37, 285.95, -121.07, 0.37, 285.06, -127.63, -3.48, 289.59],
        [-121.07, 0.37, 285.06, -127.34, -1.84, 282.85, -127.63, -3.48, 289.59],
        [-127.34, -1.84, 282.85, -129.44, -2.99, 283.94, -127.63, -3.48, 289.59],
        [-127.63, -3.48, 289.59, -129.44, -2.99, 283.94, -130.24, -3.48, 284.55],
        [-129.44, -2.99, 283.94, -131.08, -3.9, 284.79, -130.24, -3.48, 284.55],
        [-130.24, -3.48, 284.55, -131.08, -3.9, 284.79, -131.53, -4.19, 285.22],
        [-131.08, -3.9, 284.79, -134.67, -3.89, 277.88, -131.53, -4.19, 285.22],
        [-131.53, -4.19, 285.22, -134.67, -3.89, 277.88, -137.89, -4.19, 272.95],
        [-134.67, -3.89, 277.88, -134.31, -3.7, 277.69, -137.89, -4.19, 272.95],
        [-134.31, -3.7, 277.69, -130.92, -1.84, 275.93, -137.89, -4.19, 272.95],
        [-130.92, -1.84, 275.93, -129.13, 0.37, 269.53, -137.89, -4.19, 272.95],
        [-137.89, -4.19, 272.95, -129.13, 0.37, 269.53, -129.59, 0.37, 268.65],
        [-129.59, 0.37, 268.65, -129.13, 0.37, 269.53, -122.67, -4.18, 265.06],
        [-118.74, -4.18, 272.63, -122.67, -4.18, 265.06, -120, -3.36, 273.28],
        [-122.67, -4.18, 265.06, -129.13, 0.37, 269.53, -120, -3.36, 273.28],
        [-129.13, 0.37, 269.53, -121.07, 0.37, 285.06, -120, -3.36, 273.28],
        [-121.07, 0.37, 285.06, -115.08, -3.27, 283.08, -120, -3.36, 273.28]
      ]
    }],
    steps: [
      [-126.32, 0.76, 277.91, -125.91, 0.3, 278.71, -126.73, 0.3, 277.12]
    ],
    outline: [[-129.44, 283.94], [-127.2, 288.24], [-116.42, 282.65], [-121.33, 272.84], [-120.09, 272.2], [-123.09, 266.4], [-136.55, 273.38], [-134.31, 277.69], [-134.67, 277.88], [-131.08, 284.79]],
    balconies: [
      { on: [[-134.67, 277.88], [-131.08, 284.79]], s0: 0.5, s1: 7.25, floors: [-9.01, -6.36, -3.71], depth: 1.6, rail: 'glass' },
      { on: [[-129.44, 283.94], [-127.2, 288.24]], s0: 0.5, s1: 4.25, floors: [-9.01, -6.36], depth: 1.6, rail: 'glass' },
      { on: [[-136.55, 273.38], [-134.31, 277.69]], s0: 0.5, s1: 4.25, floors: [-11.66, -9.01, -6.36], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[-123.09, 266.4], [-136.55, 273.38]], s: 7.58, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // Flats of 1973 (Lärchenring 12, four storeys down the slope) under saddle roofs stepping up the slope (ridges 17.9
    // and 21.7; batches 2 and 3 of 11/1747/1005). No photograph found: white render, larch boards on the top storey and
    // the gables, brown shutters, timber balconies to the valley are guessed.
    id: 'w124794940', name: 'the flats at Lärchenring 12',
    exclude: [{ x: -121.9, z: 397.6, r: 3 }, { x: -118, z: 390.5, r: 3 }],
    floor: 4.13, storey: 2.66, base: 3.08, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 12.11, colour: C.larch },
    parts: [
      { ring: [[-124.35, 393.94], [-126.18, 399.71], [-119.22, 401.93], [-117.38, 396.15]], roof: 0 },
      { ring: [[-117.75, 396.04], [-113.89, 397.27], [-110.46, 386.51], [-121.08, 383.12]], roof: 1 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-125.3, 19.83, 393.63, -127.44, 19.82, 400.35, -124.92, 20.03, 393.75],
        [-124.92, 20.03, 393.75, -127.44, 19.82, 400.35, -124.91, 20.04, 393.76],
        [-124.91, 20.04, 393.76, -127.44, 19.82, 400.35, -124.41, 20.3, 393.91],
        [-124.01, 20.46, 393.7, -123.58, 21.7, 400.54, -123.98, 20.47, 393.68],
        [-123.98, 20.47, 393.68, -123.58, 21.7, 400.54, -120.85, 21.7, 391.99],
        [-120.85, 21.7, 391.99, -123.58, 21.7, 400.54, -118.09, 20.46, 395.58],
        [-116.43, 19.83, 396.46, -116.81, 19.96, 396.34, -118.57, 19.82, 403.18],
        [-116.81, 19.96, 396.34, -117.38, 20.17, 396.16, -118.57, 19.82, 403.18],
        [-117.38, 20.17, 396.16, -117.75, 20.3, 396.04, -118.57, 19.82, 403.18],
        [-118.57, 19.82, 403.18, -117.75, 20.3, 396.04, -123.88, 21.7, 401.49],
        [-117.75, 20.3, 396.04, -118.09, 20.46, 395.58, -123.88, 21.7, 401.49],
        [-118.09, 20.46, 395.58, -123.58, 21.7, 400.54, -123.88, 21.7, 401.49],
        [-123.58, 21.7, 400.54, -124.01, 20.46, 393.7, -123.88, 21.7, 401.49],
        [-124.01, 20.46, 393.7, -124.41, 20.3, 393.91, -123.88, 21.7, 401.49],
        [-124.41, 20.3, 393.91, -127.44, 19.82, 400.35, -123.88, 21.7, 401.49],
        [-124.35, 20.3, 393.94, -126.18, 20.32, 399.71, -124.32, 20.33, 393.87]
      ]
    }, {
      skin: 'brown',
      tris: [
        [-123.22, 15.34, 382.72, -123.89, 17.85, 388.12, -122.27, 15.34, 383.02],
        [-122.27, 15.34, 383.02, -123.89, 17.85, 388.12, -121.16, 15.34, 383.38],
        [-121.08, 15.22, 383.12, -121.16, 15.34, 383.38, -120.13, 15.22, 383.42],
        [-121.16, 15.34, 383.38, -123.89, 17.85, 388.12, -120.13, 15.22, 383.42],
        [-123.89, 17.85, 388.12, -112.17, 17.85, 391.85, -120.13, 15.22, 383.42],
        [-119.83, 14.75, 382.47, -120.13, 15.22, 383.42, -109.21, 14.75, 385.86],
        [-120.13, 15.22, 383.42, -112.17, 17.85, 391.85, -109.21, 14.75, 385.86],
        [-109.21, 14.75, 385.86, -112.17, 17.85, 391.85, -111.22, 17.85, 392.16],
        [-111.22, 17.85, 392.16, -112.17, 17.85, 391.85, -113.25, 14.64, 398.52],
        [-117.46, 14.99, 396.42, -117.68, 14.64, 397.11, -117.11, 14.82, 396.89],
        [-117.68, 14.64, 397.11, -113.25, 14.64, 398.52, -117.11, 14.82, 396.89],
        [-113.25, 14.64, 398.52, -112.17, 17.85, 391.85, -117.11, 14.82, 396.89],
        [-117.11, 14.82, 396.89, -112.17, 17.85, 391.85, -117.75, 15.12, 396.04],
        [-117.75, 15.12, 396.04, -112.17, 17.85, 391.85, -118.09, 15.28, 395.58],
        [-118.09, 15.28, 395.58, -112.17, 17.85, 391.85, -120.85, 16.52, 391.99],
        [-112.17, 17.85, 391.85, -123.89, 17.85, 388.12, -120.85, 16.52, 391.99],
        [-120.85, 16.52, 391.99, -123.89, 17.85, 388.12, -123.98, 15.29, 393.68],
        [-124.41, 15.12, 393.92, -125.01, 14.88, 394.24, -124.35, 15.12, 393.94],
        [-124.35, 15.12, 393.94, -125.01, 14.88, 394.24, -124.65, 14.64, 394.89],
        [-124.65, 14.64, 394.89, -125.01, 14.88, 394.24, -126.87, 14.64, 394.18],
        [-125.01, 14.88, 394.24, -124.41, 15.12, 393.91, -126.87, 14.64, 394.18],
        [-126.87, 14.64, 394.18, -124.41, 15.12, 393.91, -124.85, 17.85, 387.81],
        [-124.41, 15.12, 393.91, -124.01, 15.28, 393.7, -124.85, 17.85, 387.81],
        [-124.01, 15.28, 393.7, -123.98, 15.29, 393.68, -124.85, 17.85, 387.81],
        [-123.98, 15.29, 393.68, -123.89, 17.85, 388.12, -124.85, 17.85, 387.81],
        [-123.89, 17.85, 388.12, -123.22, 15.34, 382.72, -124.85, 17.85, 387.81]
      ]
    }],
    outline: [[-117.38, 396.16], [-113.89, 397.27], [-110.46, 386.51], [-121.08, 383.12], [-117.75, 396.03], [-124.35, 393.94], [-126.18, 399.71], [-119.22, 401.93]],
    balconies: [
      { on: [[-124.35, 393.94], [-126.18, 399.71]], s0: 0.5, s1: 5.25, floors: [12.11], depth: 1.4, rail: 'timber' },
      { on: [[-124.35, 393.94], [-126.18, 399.71]], s0: 0.5, s1: 5.5, floors: [14.77, 17.43], depth: 1.4, rail: 'timber' },
      { on: [[-121.08, 383.12], [-117.75, 396.04]], s0: 0.5, s1: 5.75, floors: [6.79], depth: 1.4, rail: 'timber' },
      { on: [[-121.08, 383.12], [-117.75, 396.04]], s0: 0.5, s1: 8.75, floors: [9.45], depth: 1.4, rail: 'timber' },
      { on: [[-121.08, 383.12], [-117.75, 396.04]], s0: 0.5, s1: 12.75, floors: [12.11], depth: 1.4, rail: 'timber' },
      { on: [[-121.08, 383.12], [-117.75, 396.04]], s0: 5.25, s1: 8, floors: [14.77], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[-113.89, 397.27], [-110.46, 386.51]], s: 5.65, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-115.72, 389.78, 18.75]]
  },
  {
    // A house on the Lärchenring (12a, three storeys down the slope) under a roof of several faces (ridge 15.6; batches
    // 4 and 10 of 11/1747/1006). No photograph found: cream render, dark logs on its top storey, green shutters, timber
    // balconies to the valley are guessed.
    id: 'w124795012', name: 'the house at Lärchenring 12a',
    exclude: [{ x: -104.2, z: 354.8, r: 3 }, { x: -101.4, z: 361.5, r: 3 }],
    floor: -0.74, storey: 3, base: -1.79, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 8.26, colour: C.logs },
    parts: [
      { ring: [[-106.37, 355.87], [-106.81, 354.04], [-101.85, 352.87], [-101.42, 354.69]], roof: 0 },
      { ring: [[-97.09, 355.97], [-96.37, 355.86], [-94.7, 363.16], [-95.51, 363.35], [-99.38, 369.05], [-104.63, 370.25], [-108.29, 354.2], [-102.36, 352.85]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-100.83, 13.78, 353.75, -104.43, 15.45, 353.48, -101.42, 14.17, 354.69],
        [-101.42, 14.17, 354.69, -104.43, 15.45, 353.48, -102.62, 14.94, 356.58],
        [-102.62, 14.94, 356.58, -104.43, 15.45, 353.48, -102.64, 14.96, 356.62],
        [-102.64, 14.96, 356.62, -104.43, 15.45, 353.48, -102.88, 15.11, 356.99],
        [-102.88, 15.11, 356.99, -104.43, 15.45, 353.48, -103.39, 15.45, 357.88],
        [-103.39, 15.45, 357.88, -104.43, 15.45, 353.48, -104.21, 15.11, 357.29],
        [-104.21, 15.11, 357.29, -104.43, 15.45, 353.48, -104.48, 15, 357.12],
        [-104.48, 15, 357.12, -104.43, 15.45, 353.48, -106.37, 14.19, 355.87],
        [-106.37, 14.19, 355.87, -104.43, 15.45, 353.48, -107.59, 13.68, 355.07],
        [-107.59, 13.68, 355.07, -104.43, 15.45, 353.48, -108.01, 13.68, 353.29],
        [-108.01, 13.68, 353.29, -104.43, 15.45, 353.48, -104.66, 15.45, 352.5],
        [-104.66, 15.45, 352.5, -104.43, 15.45, 353.48, -101.11, 13.68, 351.67],
        [-104.43, 15.45, 353.48, -100.83, 13.78, 353.75, -101.11, 13.68, 351.67],
        [-101.11, 13.68, 351.67, -100.83, 13.78, 353.75, -100.58, 13.68, 353.9]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-106.02, 14.35, 364.15, -104.4, 15.55, 361.28, -107.15, 14.35, 359.19],
        [-104.48, 13.7, 357.12, -107.42, 13.81, 358.03, -104.21, 13.81, 357.29],
        [-107.42, 13.81, 358.03, -107.15, 14.35, 359.19, -104.21, 13.81, 357.29],
        [-104.21, 13.81, 357.29, -107.15, 14.35, 359.19, -103.39, 14.15, 357.88],
        [-107.15, 14.35, 359.19, -104.4, 15.55, 361.28, -103.39, 14.15, 357.88],
        [-102.62, 13.64, 356.58, -102.64, 13.66, 356.62, -97.45, 13.81, 355.75],
        [-102.64, 13.66, 356.62, -102.88, 13.81, 356.99, -97.45, 13.81, 355.75],
        [-97.45, 13.81, 355.75, -102.88, 13.81, 356.99, -95.59, 15.55, 359.27],
        [-102.88, 13.81, 356.99, -103.39, 14.15, 357.88, -95.59, 15.55, 359.27],
        [-103.39, 14.15, 357.88, -104.4, 15.55, 361.28, -95.59, 15.55, 359.27],
        [-95.59, 15.55, 359.27, -104.4, 15.55, 361.28, -94.8, 13.81, 362.73],
        [-94.8, 13.81, 362.73, -104.4, 15.55, 361.28, -105.77, 13.81, 365.23],
        [-104.4, 15.55, 361.28, -106.02, 14.35, 364.15, -105.77, 13.81, 365.23],
        [-105.38, 11.17, 371.45, -105.77, 13.81, 365.23, -106.75, 13.81, 365.45],
        [-105.77, 13.81, 365.23, -106.02, 14.35, 364.15, -106.75, 13.81, 365.45],
        [-106.02, 14.35, 364.15, -107.15, 14.35, 359.19, -106.75, 13.81, 365.45],
        [-106.75, 13.81, 365.45, -107.15, 14.35, 359.19, -108.39, 13.81, 358.25],
        [-107.15, 14.35, 359.19, -107.42, 13.81, 358.03, -108.39, 13.81, 358.25],
        [-107.42, 13.81, 358.03, -104.48, 13.7, 357.12, -108.39, 13.81, 358.25],
        [-104.48, 13.7, 357.12, -106.37, 12.89, 355.87, -108.39, 13.81, 358.25],
        [-108.39, 13.81, 358.25, -106.37, 12.89, 355.87, -109.49, 11.39, 353.45],
        [-106.37, 12.89, 355.87, -106.81, 11.96, 354.04, -109.49, 11.39, 353.45],
        [-109.49, 11.39, 353.45, -106.81, 11.96, 354.04, -102.19, 11.39, 351.79],
        [-106.81, 11.96, 354.04, -102.19, 11.95, 352.95, -102.19, 11.39, 351.79],
        [-102.19, 11.95, 352.95, -102.13, 11.95, 352.94, -102.19, 11.39, 351.79],
        [-102.13, 11.95, 352.94, -101.85, 11.95, 352.87, -102.19, 11.39, 351.79],
        [-102.19, 11.39, 351.79, -101.85, 11.95, 352.87, -96.89, 13.48, 354.93],
        [-101.85, 11.95, 352.87, -101.8, 12.04, 353.06, -96.89, 13.48, 354.93],
        [-101.8, 12.04, 353.06, -101.77, 12.11, 353.19, -96.89, 13.48, 354.93],
        [-101.77, 12.11, 353.19, -101.42, 12.86, 354.69, -96.89, 13.48, 354.93],
        [-101.42, 12.86, 354.69, -102.62, 13.64, 356.58, -96.89, 13.48, 354.93],
        [-102.62, 13.64, 356.58, -97.45, 13.81, 355.75, -96.89, 13.48, 354.93],
        [-95.6, 13.53, 354.74, -96.89, 13.48, 354.93, -95.47, 13.81, 355.3],
        [-96.89, 13.48, 354.93, -97.45, 13.81, 355.75, -95.47, 13.81, 355.3],
        [-97.45, 13.81, 355.75, -95.59, 15.55, 359.27, -95.47, 13.81, 355.3],
        [-95.47, 13.81, 355.3, -95.59, 15.55, 359.27, -94.62, 15.55, 359.05],
        [-95.59, 15.55, 359.27, -94.8, 13.81, 362.73, -94.62, 15.55, 359.05],
        [-94.62, 15.55, 359.05, -94.8, 13.81, 362.73, -93.83, 13.81, 362.51],
        [-93.83, 13.81, 362.51, -94.8, 13.81, 362.73, -93.51, 13.2, 363.91],
        [-93.51, 13.2, 363.91, -94.8, 13.81, 362.73, -94.9, 13.19, 364.24],
        [-94.8, 13.81, 362.73, -105.77, 13.81, 365.23, -94.9, 13.19, 364.24],
        [-94.9, 13.19, 364.24, -105.77, 13.81, 365.23, -98.77, 11.17, 369.94],
        [-105.77, 13.81, 365.23, -105.38, 11.17, 371.45, -98.77, 11.17, 369.94]
      ]
    }],
    outline: [[-102.36, 352.85], [-108.29, 354.2], [-104.63, 370.25], [-99.38, 369.05], [-95.51, 363.35], [-94.7, 363.16], [-96.37, 355.86], [-97.09, 355.97], [-101.77, 353.2], [-101.85, 352.87], [-102.19, 352.95]],
    balconies: [
      { on: [[-108.29, 354.2], [-104.63, 370.25]], s0: 0.5, s1: 3.75, floors: [2.26], depth: 1.3, rail: 'timber' },
      { on: [[-108.29, 354.2], [-104.63, 370.25]], s0: 0.5, s1: 15.75, floors: [5.26, 8.26], depth: 1.3, rail: 'timber' },
      { on: [[-108.29, 354.2], [-104.63, 370.25]], s0: 3.75, s1: 11.5, floors: [11.26], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-99.38, 369.05], [-95.51, 363.35]], s: 3.44, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-100.78, 361.38, 16.45]]
  },
  {
    // A house without a number in the register above the Mattastrasse (three storeys down the slope) under two saddle
    // roofs (ridges −5.3 and −1.0; batches 6 of 11/1747/1007 and 6 of 11/1748/1007) and a small flat-roofed porch
    // (batch 11). No photograph found: broken white render, larch boards on its top storey, brown shutters, timber
    // balconies are guessed.
    id: 'w124795050', name: 'the house above the Mattastrasse',
    exclude: [{ x: -90.2, z: 229.7, r: 3 }, { x: -78, z: 234.2, r: 3 }, { x: -82.3, z: 237.7, r: 3 }],
    floor: -18.4, storey: 2.65, base: -19.45, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -10.45, colour: C.larch },
    parts: [
      { ring: [[-90.45, 238.36], [-98.61, 228.08], [-89.93, 221.19], [-81.86, 231.36]], roof: 0 },
      { ring: [[-76.64, 236.97], [-75.68, 236.2], [-79.38, 231.54], [-80.34, 232.31]], top: -8.54 },
      { ring: [[-75.6, 238.28], [-83.29, 244.39], [-89.08, 237.1], [-81.39, 230.99]], roof: 1 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-99.67, -7.43, 227.96, -94.21, -5.33, 224.59, -94.67, -5.33, 224],
        [-94.67, -5.33, 224, -94.21, -5.33, 224.59, -89.81, -8, 220.14],
        [-80.84, -7.94, 231.69, -80.72, -8, 231.59, -81.39, -7.94, 230.99],
        [-80.72, -8, 231.59, -89.81, -8, 220.14, -81.39, -7.94, 230.99],
        [-81.39, -7.94, 230.99, -89.81, -8, 220.14, -81.86, -7.68, 231.36],
        [-89.81, -8, 220.14, -94.21, -5.33, 224.59, -81.86, -7.68, 231.36],
        [-81.86, -7.68, 231.36, -94.21, -5.33, 224.59, -86.14, -5.33, 234.76],
        [-86.14, -5.33, 234.76, -94.21, -5.33, 224.59, -89.08, -6.57, 237.09],
        [-94.21, -5.33, 224.59, -99.67, -7.43, 227.96, -89.08, -6.57, 237.09],
        [-88.53, -6.57, 237.79, -88.99, -6.57, 237.2, -90.58, -7.43, 239.42],
        [-88.99, -6.57, 237.2, -89.08, -6.57, 237.09, -90.58, -7.43, 239.42],
        [-89.08, -6.57, 237.09, -99.67, -7.43, 227.96, -90.58, -7.43, 239.42]
      ]
    }, {
      skin: 'brown',
      tris: [
        [-79.38, -0.97, 241.29, -85.17, -0.97, 233.99, -90.13, -3.32, 236.97],
        [-90.13, -3.32, 236.97, -85.17, -0.97, 233.99, -85.64, -0.97, 233.41],
        [-85.64, -0.97, 233.41, -85.17, -0.97, 233.99, -81.27, -3.46, 229.94],
        [-85.17, -0.97, 233.99, -79.38, -0.97, 241.29, -81.27, -3.46, 229.94],
        [-81.27, -3.46, 229.94, -79.38, -0.97, 241.29, -74.55, -3.46, 238.41],
        [-74.55, -3.46, 238.41, -79.38, -0.97, 241.29, -78.92, -0.97, 241.88],
        [-78.92, -0.97, 241.88, -79.38, -0.97, 241.29, -83.41, -3.32, 245.44],
        [-79.38, -0.97, 241.29, -90.13, -3.32, 236.97, -83.41, -3.32, 245.44]
      ]
    }],
    outline: [[-81.86, 231.36], [-89.93, 221.19], [-98.61, 228.08], [-90.45, 238.36], [-89.01, 237.19], [-83.29, 244.39], [-75.6, 238.28], [-76.64, 236.97], [-75.68, 236.2], [-79.38, 231.54], [-80.34, 232.31], [-81.39, 230.99]],
    balconies: [
      { on: [[-98.61, 228.08], [-90.45, 238.36]], s0: 0.5, s1: 12.5, floors: [-13.1, -10.45], depth: 1.3, rail: 'timber' },
      { on: [[-89.08, 237.1], [-83.29, 244.39]], s0: 0.5, s1: 8.75, floors: [-10.45, -7.8], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-83.29, 244.39], [-75.6, 238.28]], s: 4.91, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-92.39, 228.33, -4.43]]
  },
  {
    // The Chesa Surpreda (Lärchenring 7, three storeys down the slope) under two saddle roofs (ridges 1.8 and 4.7;
    // batches 10 of 11/1747/1007 and 16 of 11/1748/1007). After the photographs a web search found for its name (fairly
    // sure: a white Engadin house with a lower wing on a wooded slope, as the two roofs): thick white walls with small
    // windows in brown frames, a dark roof, its name painted on the front; the balcony is guessed.
    id: 'w124795053', name: 'the Chesa Surpreda at Lärchenring 7',
    exclude: [{ x: -90.1, z: 268.7, r: 3 }, { x: -81.7, z: 273.6, r: 3 }],
    floor: -12.55, storey: 2.75, base: -13.6, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-88.02, 277.92], [-97.9, 273.95], [-92.29, 259.98], [-82.41, 263.95]], roof: 0 },
      { ring: [[-88.61, 279.39], [-79.02, 283.24], [-74.61, 272.25], [-82.75, 268.84], [-81.01, 264.51], [-82.41, 263.95]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-99.2, -1.57, 274.5, -95.04, 1.81, 266.83, -95.97, 1.81, 266.46],
        [-95.97, 1.81, 266.46, -95.04, 1.81, 266.83, -92.84, -1.38, 258.68],
        [-82.96, -1.38, 262.65, -92.84, -1.38, 258.68, -83.34, -1, 263.57],
        [-92.84, -1.38, 258.68, -95.04, 1.81, 266.83, -83.34, -1, 263.57],
        [-95.04, 1.81, 266.83, -86.09, 1.81, 270.43, -83.34, -1, 263.57],
        [-82.41, -1, 263.95, -83.34, -1, 263.57, -85.16, 1.81, 270.8],
        [-83.34, -1, 263.57, -86.09, 1.81, 270.43, -85.16, 1.81, 270.8],
        [-85.16, 1.81, 270.8, -86.09, 1.81, 270.43, -88.02, -1.18, 277.92],
        [-86.09, 1.81, 270.43, -95.04, 1.81, 266.83, -88.02, -1.18, 277.92],
        [-95.04, 1.81, 266.83, -99.2, -1.57, 274.5, -88.02, -1.18, 277.92],
        [-88.02, -1.18, 277.92, -99.2, -1.57, 274.5, -88.39, -1.57, 278.84]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-76.89, 4.67, 277.95, -86.48, 4.67, 274.09, -78.46, 1.93, 284.54],
        [-78.46, 1.93, 284.54, -86.48, 4.67, 274.09, -89.91, 1.93, 279.95],
        [-89.91, 1.93, 279.95, -86.48, 4.67, 274.09, -87.41, 4.67, 273.72],
        [-86.09, 3.32, 270.43, -87.41, 4.67, 273.72, -85.16, 3.32, 270.8],
        [-87.41, 4.67, 273.72, -86.48, 4.67, 274.09, -85.16, 3.32, 270.8],
        [-86.48, 4.67, 274.09, -76.89, 4.67, 277.95, -85.16, 3.32, 270.8],
        [-76.89, 4.67, 277.95, -82.75, 2.28, 268.84, -85.16, 3.32, 270.8],
        [-85.16, 3.32, 270.8, -82.75, 2.28, 268.84, -82.41, 0.51, 263.95],
        [-82.75, 2.28, 268.84, -81.01, 0.51, 264.51, -82.41, 0.51, 263.95],
        [-83.34, 0.51, 263.57, -82.41, 0.51, 263.95, -82.96, 0.12, 262.65],
        [-82.96, 0.12, 262.65, -82.41, 0.51, 263.95, -79.71, 0.12, 263.95],
        [-82.41, 0.51, 263.95, -81.01, 0.51, 264.51, -79.71, 0.12, 263.95],
        [-79.71, 0.12, 263.95, -81.01, 0.51, 264.51, -81.45, 1.91, 268.3],
        [-81.01, 0.51, 264.51, -82.75, 2.28, 268.84, -81.45, 1.91, 268.3],
        [-82.75, 2.28, 268.84, -76.89, 4.67, 277.95, -81.45, 1.91, 268.3],
        [-81.45, 1.91, 268.3, -76.89, 4.67, 277.95, -73.31, 1.96, 271.71],
        [-73.31, 1.96, 271.71, -76.89, 4.67, 277.95, -75.96, 4.67, 278.32],
        [-76.89, 4.67, 277.95, -78.46, 1.93, 284.54, -75.96, 4.67, 278.32]
      ]
    }],
    outline: [[-92.29, 259.98], [-97.9, 273.95], [-88.02, 277.92], [-88.61, 279.39], [-79.02, 283.24], [-74.61, 272.25], [-82.75, 268.84], [-81.01, 264.51]],
    balconies: [
      { on: [[-92.29, 259.98], [-97.9, 273.95]], s0: 0.5, s1: 14.5, floors: [-9.8], depth: 1.2, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[-79.02, 283.24], [-74.61, 272.25]], s: 5.92, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-83.74, 276.17, 5.57]],
    letters: [
      { on: [[-79.02, 283.24], [-74.61, 272.25]], s: 5.92, w: 4.4, y0: 1.45, y1: 2.1, key: 'surpreda' }
    ]
  },
  {
    // An old house of 1900 (Lärchenring 18, two storeys and its gable) under saddle roofs (ridges 8.5 and 9.7; batches
    // 1 and 0 of 11/1748/1006). No photograph found: white render under dark logs on its top storey and gables, green
    // shutters, a carved balcony to the valley are guessed.
    id: 'w124794997', name: 'the old house at Lärchenring 18',
    exclude: [{ x: -59.1, z: 288.1, r: 3 }, { x: -62, z: 293, r: 3 }],
    floor: -6.21, storey: 2.98, base: -7.26, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 2.73, colour: C.logs },
    parts: [
      { ring: [[-65.53, 291.04], [-61.7, 280.05], [-53.51, 282.91], [-53.23, 283.46], [-53.91, 285.06], [-51.87, 285.65], [-53.53, 290.4], [-55.3, 289.78], [-57.59, 296.32], [-59.09, 295.8]], roof: 0 },
      { ring: [[-65.37, 290.57], [-67.78, 294.56], [-60.86, 298.74], [-57.92, 293.86]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-63.76, 8.5, 285.96, -53.26, 8.5, 289.63, -52.55, 6.55, 284.41],
        [-52.55, 6.55, 284.41, -53.26, 8.5, 289.63, -50.58, 6.51, 284.98],
        [-50.58, 6.51, 284.98, -53.26, 8.5, 289.63, -52.32, 8.5, 289.96],
        [-52.32, 8.5, 289.96, -53.26, 8.5, 289.63, -52.92, 7.94, 291.68],
        [-52.92, 7.94, 291.68, -53.26, 8.5, 289.63, -54.69, 7.94, 291.06],
        [-59.62, 5.77, 296.67, -56.97, 5.77, 297.59, -59.09, 6.09, 295.8],
        [-59.09, 6.09, 295.8, -56.97, 5.77, 297.59, -57.92, 6.78, 293.86],
        [-56.97, 5.77, 297.59, -54.69, 7.94, 291.06, -57.92, 6.78, 293.86],
        [-57.92, 6.78, 293.86, -54.69, 7.94, 291.06, -59.3, 7.99, 289.27],
        [-54.69, 7.94, 291.06, -53.26, 8.5, 289.63, -59.3, 7.99, 289.27],
        [-59.3, 7.99, 289.27, -53.26, 8.5, 289.63, -60.1, 8.05, 288.78],
        [-53.26, 8.5, 289.63, -63.76, 8.5, 285.96, -60.1, 8.05, 288.78],
        [-60.1, 8.05, 288.78, -63.76, 8.5, 285.96, -65.53, 6.82, 291.04],
        [-67.41, 5.77, 293.95, -65.69, 6.79, 291.11, -67.59, 5.77, 293.89],
        [-67.59, 5.77, 293.89, -65.69, 6.79, 291.11, -64.7, 8.5, 285.63],
        [-65.69, 6.79, 291.11, -65.53, 6.82, 291.04, -64.7, 8.5, 285.63],
        [-65.53, 6.82, 291.04, -63.76, 8.5, 285.96, -64.7, 8.5, 285.63],
        [-64.7, 8.5, 285.63, -63.76, 8.5, 285.96, -62.31, 5.76, 278.78],
        [-62.31, 5.76, 278.78, -63.76, 8.5, 285.96, -52.81, 5.76, 282.1],
        [-63.76, 8.5, 285.96, -52.55, 6.55, 284.41, -52.81, 5.76, 282.1],
        [-52.55, 6.55, 284.41, -52.13, 6.14, 283.42, -52.81, 5.76, 282.1]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-56.69, 7.98, 293.77, -54.88, 7.98, 290.76, -55.51, 8.23, 290.38],
        [-64.39, 9.72, 296.61, -59.78, 9.72, 288.98, -65.53, 8.37, 291.04],
        [-65.53, 8.37, 291.04, -59.78, 9.72, 288.98, -60.1, 9.59, 288.78],
        [-60.1, 9.59, 288.78, -59.78, 9.72, 288.98, -59.52, 9.72, 288.54],
        [-59.52, 9.72, 288.54, -59.78, 9.72, 288.98, -59.3, 9.53, 289.27],
        [-59.3, 9.53, 289.27, -59.78, 9.72, 288.98, -57.92, 8.32, 293.86],
        [-59.78, 9.72, 288.98, -64.39, 9.72, 296.61, -57.92, 8.32, 293.86],
        [-57.92, 8.32, 293.86, -64.39, 9.72, 296.61, -57.53, 7.98, 295.15],
        [-57.53, 7.98, 295.15, -64.39, 9.72, 296.61, -60.53, 7.98, 300.11],
        [-60.53, 7.98, 300.11, -64.39, 9.72, 296.61, -64.9, 9.72, 297.47],
        [-64.9, 9.72, 297.47, -64.39, 9.72, 296.61, -69.15, 7.98, 294.9],
        [-64.39, 9.72, 296.61, -65.53, 8.37, 291.04, -69.15, 7.98, 294.9],
        [-65.53, 8.37, 291.04, -65.37, 8.33, 290.57, -69.15, 7.98, 294.9],
        [-65.37, 8.33, 290.57, -63.77, 7.98, 285.98, -69.15, 7.98, 294.9]
      ]
    }],
    steps: [
      [-59.78, 9.72, 288.98, -59.3, 9.53, 289.27, -60.1, 9.59, 288.78]
    ],
    outline: [[-59.09, 295.8], [-57.59, 296.32], [-55.3, 289.78], [-53.53, 290.4], [-51.87, 285.65], [-53.91, 285.06], [-53.23, 283.46], [-53.51, 282.91], [-61.7, 280.05], [-65.37, 290.57], [-67.78, 294.56], [-60.86, 298.74]],
    balconies: [
      { on: [[-61.7, 280.05], [-65.53, 291.04]], s0: 0.5, s1: 11, floors: [-3.23], depth: 1.1, rail: 'carved' },
      { on: [[-65.37, 290.57], [-67.78, 294.56]], s0: 0.5, s1: 4, floors: [-3.23], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-61.7, 280.05], [-65.53, 291.04]], s: 5.82, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-56.36, 287.59, 9.4]]
  },
  {
    // A low building OpenStreetMap does not have, west of Brämabüelstrasse 7a, under two flat roofs (−11.5, −14.1;
    // batch 1 of 11/1744/1004): grey render, windows and a door; guessed.
    id: null, name: 'the low house by the Brämabüelstrasse 7a',
    exclude: [{ x: -621.4, z: 512.1, r: 3 }],
    floor: -18.74, storey: 3.3, base: -19.79, colour: C.lightGrey, shutters: SHUTTERS.none, bay: 1.1, plinth: 0.1,
    parts: [
      { ring: [[-613.52, 503.36], [-616.73, 501.28], [-620.3, 506.77], [-617.08, 508.86]], top: -14.11 },
      { ring: [[-620.41, 506.7], [-629.34, 520.49], [-625.44, 523.02], [-616.5, 509.23]], top: -11.48 }
    ],
    roofs: [],
    outline: [[-620.41, 506.7], [-629.34, 520.49], [-625.44, 523.02], [-616.5, 509.23], [-617.08, 508.86], [-613.52, 503.36], [-616.73, 501.28], [-620.3, 506.77]],
    cornice: { out: 0.4, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-613.52, 503.36], [-616.73, 501.28]], s: 1.91, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A low building of one storey OpenStreetMap does not have, west of the flats at Brämabüelstrasse 15 (−19.3; batch
    // 8 of 11/1745/1006): grey render, garage doors and a row of windows; guessed.
    id: null, name: 'the garages by the Brämabüelstrasse 15',
    exclude: [{ x: -518.5, z: 372.3, r: 3 }],
    floor: -24.98, storey: 2.7, base: -26.03, colour: C.lightGrey, shutters: SHUTTERS.none, bay: 1.2, plinth: 0.35,
    parts: [
      { ring: [[-524.33, 371.14], [-521.38, 373.01], [-523.6, 376.5], [-517.96, 380.09], [-515.74, 376.59], [-516.96, 375.81], [-512.77, 369.22], [-520.13, 364.54]], top: -19.29 }
    ],
    roofs: [],
    outline: [[-524.33, 371.14], [-521.38, 373.01], [-523.6, 376.5], [-517.96, 380.09], [-515.74, 376.59], [-516.96, 375.81], [-512.77, 369.22], [-520.13, 364.54]],
    cornice: { out: 0.4, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-517.96, 380.09], [-515.74, 376.59]], s: 2.07, w: 3, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  },
  {
    // A house of two storeys OpenStreetMap does not have, east of the Pfarrhaus (−2.7; batch 12 of 11/1744/1006):
    // broken white render, green shutters; guessed.
    id: null, name: 'the low house below the Rathausstutz',
    exclude: [{ x: -594.5, z: 328.7, r: 3 }],
    floor: -11.7, storey: 2.91, base: -12.75, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-586.73, 327.13], [-594.31, 320.76], [-602.34, 330.33], [-594.76, 336.69]], top: -2.68 }
    ],
    roofs: [],
    outline: [[-586.73, 327.13], [-594.31, 320.76], [-602.34, 330.33], [-594.76, 336.69]],
    cornice: { out: 0.4, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-594.31, 320.76], [-602.34, 330.33]], s: 6.25, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A low building OpenStreetMap does not have, south-east of the Haus Contra (−8.0; batch 17 of 11/1747/1006): grey
    // render, garage doors and a row of windows; guessed.
    id: null, name: 'the garages by the Haus Contra',
    exclude: [{ x: -179.9, z: 293.9, r: 3 }],
    floor: -13.56, storey: 2.66, base: -14.61, colour: C.lightGrey, shutters: SHUTTERS.none, bay: 1.2, plinth: 0.35,
    parts: [
      { ring: [[-172.1, 293.71], [-174.53, 288.3], [-187.68, 294.2], [-185.26, 299.61]], top: -7.95 }
    ],
    roofs: [],
    outline: [[-172.1, 293.71], [-174.53, 288.3], [-187.68, 294.2], [-185.26, 299.61]],
    cornice: { out: 0.4, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-174.53, 288.3], [-187.68, 294.2]], s: 7.21, w: 3, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  }
];
lowerHouses('laerchenring', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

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
 * OpenStreetMap does not have (js/albertistrasse.js gives it colliders of its own)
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
  // (the Rathausstutz from the south: the Pfarrhaus below St. Johann)
  pfarrhaus: [-617, -9.5, 362, -615, 1, 312],
  // (the Campanula's curve from the south-east, below the church)
  campanula: [-503, -13, 258, -538, -2, 214],
  // (the Talstrasse from the south-west: the garage and flats at Talstrasse 22, Talstrasse 33, the showroom beyond)
  talstrasse: [-400, -18, 86, -355, -10, 40],
  // (the Skistrasse and the Landwasser from the south-west: the twin blocks, the Domenica, the Suvretta beyond)
  skistrasse: [-470, -22, 520, -420, -14, 455],
  // (the Lärchenring from the west, up the slope: Lärchenring 6, 8, 10, 12)
  laerchenring: [-205, -1.5, 335, -150, 3, 340]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
