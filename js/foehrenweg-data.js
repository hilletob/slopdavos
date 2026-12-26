// The small buildings along the Heimstrasse, the Föhrenweg, the Riedstrasse and the Talstrasse between Davos Platz and Dorf, and
// the last ones by the Mattastrasse, the Alteinstrasse, the Casannastrasse and the Reginaweg (js/foehrenweg.js): the double
// houses of the 1940s on the Heimstrasse, the chalets of the 1970s on the slope of the Föhrenweg (Arolina, Rondinella, Lisa),
// Talgrund and Delizia on the Talstrasse, the old houses at Flurstrasse 5 and 7, the flat-roofed houses of the Casannastrasse,
// the stables by the Mattastrasse, the garages and sheds between them: forty-one buildings OpenStreetMap has (five of them
// halves of a double house or a neighbour the survey holds in one batch with the house) and eight small ones that stood as
// blank boxes, by hand in one module, each its surveyed volumes, its roofs and its look. Pure data and frame maths, shared by
// the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
// Photographs: Mapillary has street views of 2013–2026 along the Talstrasse, the Hertistrasse, the Reginaweg and the
// Mattastrasse; most show the big neighbours, and each house's note says which of them shows it and how sure the bearing is.
// Web searches for the named houses (Arolina, Rondinella, Lisa, Talgrund, Flurstrasse 5) found other houses only. The
// quarter: double houses of the 1940s in pale render with green shutters under dark roofs, chalets of the 1970s with larch on
// their upper storeys, older flat-roofed houses of the Casannastrasse, stables in the meadows by the Mattastrasse. Most
// buildings are built in that style, and each one's note says what is guessed.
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
    // A long low shed of 2012 by the sports field on the Talstrasse under a roof of a gentle pitch (eaves -15.2, ridge
    // -14.8; batch 8 of 11/1747/1011). Five Mapillary street views of 2026 from the Talstrasse to its south-west (camera
    // at about -230/-160, looking up the street to the north-east past the field's white wall) show a low pale grey-beige
    // building with grey doors behind the wall: fairly unsure, it is far off. Pale render, grey doors and a high window
    // band are taken from them; the side to the field is guessed.
    id: 'w965238321', name: 'the shed by the sports field (Talstrasse 41.2)',
    exclude: [{ x: -182.2, z: -194.1, r: 3 }],
    floor: -21.06, storey: 2.77, base: -22.11, colour: C.greige, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -18.29,
    parts: [
      { ring: [[-179.38, -201.87], [-189.71, -190.5], [-185.08, -186.29], [-174.74, -197.66]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-179.38, -14.75, -201.87, -189.71, -14.75, -190.5, -174.74, -15.15, -197.66],
        [-174.74, -15.15, -197.66, -189.71, -14.75, -190.5, -185.08, -15.15, -186.29]
      ]
    }],
    outline: [[-179.38, -201.87], [-189.71, -190.5], [-185.08, -186.29], [-174.74, -197.66]],
    doors: [
      { on: [[-185.08, -186.29], [-174.74, -197.66]], s: 2.56, w: 2.4, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-185.08, -186.29], [-174.74, -197.66]], s: 7.68, w: 2.4, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-185.08, -186.29], [-174.74, -197.66]], s: 12.81, w: 2.4, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // The house of flats Pfeifer of 1913 (four storeys) on the Flurstrasse under a dark saddle roof with dormers (eaves
    // -6.8, ridge -2.4; batch 14 of 11/1747/1010), a glazed porch on its south (Flurstrasse 5a). No photograph shows it:
    // the web search for its address found other houses; cream render, green shutters and light metal balconies after the
    // old houses of Davos Platz are guessed.
    id: 'w126271053', name: 'Mehrfamilienhaus Pfeifer (Flurstrasse 5)',
    exclude: [{ x: -144.8, z: -121.5, r: 3 }],
    floor: -21.77, storey: 3, base: -22.82, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-151.5, -128.14], [-138.93, -128.82], [-138.78, -126.22], [-139.1, -126.2], [-138.67, -118.48], [-138.36, -118.5], [-138.23, -116.22], [-140.15, -116.12], [-140.07, -114.68], [-148.53, -114.22], [-148.6, -115.65], [-150.81, -115.53], [-150.93, -117.81], [-150.3, -117.85], [-150.72, -125.56], [-151.36, -125.53]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-150.3, -6.34, -117.85, -150.93, -6.79, -117.81, -150.27, -6.34, -117.38],
        [-150.93, -6.79, -117.81, -150.81, -6.79, -115.53, -150.27, -6.34, -117.38],
        [-150.27, -6.34, -117.38, -150.81, -6.79, -115.53, -145.55, -3.03, -117.64],
        [-150.81, -6.79, -115.53, -144.52, -2.38, -115.88, -145.55, -3.03, -117.64],
        [-150.76, -4.35, -126.28, -150.27, -4.35, -117.38, -146.04, -3.03, -126.54],
        [-150.27, -4.35, -117.38, -145.55, -3.03, -117.64, -146.04, -3.03, -126.54],
        [-145.55, -3.03, -117.64, -144.52, -2.38, -115.88, -146.04, -3.03, -126.54],
        [-150.72, -6.34, -125.56, -150.76, -6.34, -126.28, -151.36, -6.79, -125.53],
        [-151.36, -6.79, -125.53, -150.76, -6.34, -126.28, -151.5, -6.79, -128.14],
        [-150.76, -6.34, -126.28, -146.04, -3.03, -126.54, -151.5, -6.79, -128.14],
        [-151.5, -6.79, -128.14, -146.04, -3.03, -126.54, -145.21, -2.38, -128.48],
        [-146.04, -3.03, -126.54, -144.52, -2.38, -115.88, -145.21, -2.38, -128.48],
        [-139.1, -6.57, -126.2, -138.78, -6.79, -126.25, -139.14, -6.57, -126.91],
        [-138.78, -6.79, -126.25, -138.93, -6.79, -128.82, -139.14, -6.57, -126.91],
        [-139.14, -6.57, -126.91, -138.93, -6.79, -128.82, -144.21, -3.01, -126.64],
        [-138.93, -6.79, -128.82, -145.21, -2.38, -128.48, -144.21, -3.01, -126.64],
        [-145.21, -2.38, -128.48, -144.52, -2.38, -115.88, -144.21, -3.01, -126.64],
        [-139.14, -4.35, -126.91, -144.21, -3.01, -126.64, -139.1, -4.35, -126.2],
        [-138.65, -4.35, -118.02, -139.1, -4.35, -126.2, -143.72, -3.01, -117.74],
        [-139.1, -4.35, -126.2, -144.21, -3.01, -126.64, -143.72, -3.01, -117.74],
        [-144.21, -3.01, -126.64, -144.52, -2.38, -115.88, -143.72, -3.01, -117.74],
        [-144.52, -2.38, -115.88, -138.23, -6.79, -116.22, -143.72, -3.01, -117.74],
        [-143.72, -3.01, -117.74, -138.23, -6.79, -116.22, -138.65, -6.57, -118.02],
        [-138.23, -6.79, -116.22, -138.32, -6.79, -117.82, -138.65, -6.57, -118.02],
        [-138.65, -6.57, -118.02, -138.32, -6.79, -117.82, -138.67, -6.57, -118.48],
        [-138.67, -6.57, -118.48, -138.32, -6.79, -117.82, -138.54, -6.66, -118.49],
        [-138.32, -6.79, -117.82, -138.36, -6.79, -118.5, -138.54, -6.66, -118.49],
        [-148.6, -6.82, -115.65, -148.53, -6.82, -114.21, -140.15, -6.82, -116.12],
        [-148.53, -6.82, -114.21, -140.07, -6.82, -114.68, -140.15, -6.82, -116.12]
      ]
    }],
    steps: [
      [-138.7, -6.57, -118.99, -139.03, -6.57, -124.97, -138.65, -4.35, -118.02],
      [-138.65, -4.35, -118.02, -139.03, -6.57, -124.97, -139.1, -4.35, -126.2],
      [-144.21, -3.01, -126.64, -139.14, -4.35, -126.92, -139.14, -6.57, -126.92],
      [-139.14, -4.35, -126.92, -139.1, -4.35, -126.2, -139.14, -6.57, -126.92],
      [-139.14, -6.57, -126.92, -139.1, -4.35, -126.2, -139.1, -6.57, -126.2],
      [-146.04, -3.03, -126.54, -150.76, -6.34, -126.28, -150.76, -4.35, -126.28],
      [-150.76, -6.34, -126.28, -150.72, -6.34, -125.56, -150.76, -4.35, -126.28],
      [-150.76, -4.35, -126.28, -150.72, -6.34, -125.56, -150.27, -4.35, -117.38],
      [-145.55, -3.03, -117.64, -150.27, -4.35, -117.38, -150.27, -6.34, -117.38],
      [-150.27, -6.34, -117.38, -150.27, -4.35, -117.38, -150.3, -6.34, -117.85],
      [-150.27, -4.35, -117.38, -150.72, -6.34, -125.56, -150.3, -6.34, -117.85],
      [-150.81, -6.79, -115.53, -148.6, -6.82, -115.65, -144.52, -2.38, -115.88],
      [-148.6, -6.82, -115.65, -140.15, -6.82, -116.12, -144.52, -2.38, -115.88],
      [-144.52, -2.38, -115.88, -140.15, -6.82, -116.12, -138.23, -6.79, -116.22],
      [-138.7, -6.57, -118.99, -138.65, -4.35, -118.02, -138.67, -6.57, -118.49],
      [-138.67, -6.57, -118.49, -138.65, -4.35, -118.02, -138.65, -6.57, -118.02],
      [-138.65, -4.35, -118.02, -143.72, -3.01, -117.74, -138.65, -6.57, -118.02]
    ],
    outline: [[-151.5, -128.14], [-138.93, -128.82], [-138.78, -126.22], [-139.1, -126.2], [-138.67, -118.48], [-138.36, -118.5], [-138.23, -116.22], [-140.15, -116.12], [-140.07, -114.68], [-148.53, -114.22], [-148.6, -115.65], [-150.81, -115.53], [-150.93, -117.81], [-150.3, -117.85], [-150.72, -125.56], [-151.36, -125.53]],
    balconies: [
      { on: [[-148.53, -114.22], [-140.07, -114.68]], s0: 0.5, s1: 7.75, floors: [-18.77, -15.77, -12.77, -9.77], depth: 1.2, rail: 'metal' }
    ],
    doors: [
      { on: [[-148.53, -114.22], [-140.07, -114.68]], s: 4.24, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-143.86, -120.34, -1.48]]
  },
  {
    // The house of flats of 1920 at Flurstrasse 7 (OpenStreetMap's w126270999) and its annex of 2002 on its west (7a,
    // w1530028812), flat roofs at -4.1 (batch 4 of 11/1747/1010, which holds both: one house here) with a low wing on the
    // north (-16.5). No photograph shows it: broken white render, a light grey wing, brown shutters, a dark eaves board
    // and metal balconies are guessed.
    id: 'w126270999', name: 'the houses at Flurstrasse 7 and 7a',
    exclude: [{ x: -108.4, z: -123.8, r: 3 }],
    floor: -21.1, storey: 3, base: -22.6, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1530028812'],
    parts: [
      { ring: [[-109.25, -114.01], [-109.75, -120.27], [-108.2, -120.39], [-108.12, -119.33], [-97.86, -120.15], [-97.94, -121.2], [-97.23, -121.26], [-98.13, -132.45], [-110.05, -131.5], [-109.94, -130.16], [-119.7, -129.38], [-118.42, -113.27]], top: -4.12 },
      { ring: [[-109.51, -131.54], [-109.7, -133.9], [-119.01, -133.16], [-118.71, -129.46], [-109.94, -130.15], [-110.05, -131.5]], top: -16.51, colour: C.lightGrey }
    ],
    roofs: [],
    outline: [[-109.25, -114.01], [-109.75, -120.27], [-108.2, -120.39], [-108.12, -119.33], [-97.86, -120.15], [-97.94, -121.2], [-97.23, -121.26], [-98.13, -132.45], [-109.51, -131.54], [-109.7, -133.9], [-119.01, -133.16], [-118.71, -129.46], [-119.7, -129.38], [-118.42, -113.27]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[-108.12, -119.33], [-97.86, -120.15]], s0: 0.5, s1: 9.75, floors: [-18.1, -15.1, -12.1, -9.1], depth: 1.4, rail: 'metal' },
      { on: [[-118.42, -113.27], [-109.25, -114.01]], s0: 0.5, s1: 8.5, floors: [-18.1, -15.1, -12.1, -9.1], depth: 1.4, rail: 'metal' }
    ],
    doors: [
      { on: [[-118.42, -113.27], [-109.25, -114.01]], s: 4.6, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A garage of 2000 on the Riedstrasse under a roof of a gentle pitch (eaves -15.1, ridge -14.8; batch 3 of
    // 11/1748/1010). No photograph shows it: white render and two grey garage doors to the street are guessed.
    id: 'w1529534142', name: 'the garage at Riedstrasse 18.1',
    exclude: [{ x: -58, z: -137.8, r: 3 }],
    floor: -20.44, storey: 2.65, base: -21.49, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -17.79,
    parts: [
      { ring: [[-52.33, -140.08], [-56.39, -143.66], [-63.69, -135.39], [-59.64, -131.81]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-52.33, -15.1, -140.08, -56.39, -14.83, -143.66, -59.64, -15.11, -131.81],
        [-59.64, -15.11, -131.81, -56.39, -14.83, -143.66, -63.69, -14.83, -135.39]
      ]
    }],
    outline: [[-52.33, -140.08], [-56.39, -143.66], [-63.69, -135.39], [-59.64, -131.81]],
    doors: [
      { on: [[-56.39, -143.66], [-63.69, -135.39]], s: 2.76, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-56.39, -143.66], [-63.69, -135.39]], s: 8.27, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A row of garages of 1994 on the Riedstrasse against the house w126271012 under a roof of a gentle pitch (eaves
    // -15.3, ridge -14.5; batch 13 of 11/1748/1011). No photograph shows it: white render and four brown garage doors to
    // the street are guessed.
    id: 'w1529534146', name: 'the garages at Riedstrasse 1.1',
    exclude: [{ x: -52.2, z: -169.1, r: 3 }],
    floor: -20.25, storey: 2.65, base: -21.3, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -17.6,
    parts: [
      { ring: [[-44.2, -166.56], [-44.36, -171.96], [-60.23, -171.49], [-60.07, -166.09]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-44.2, -14.49, -166.56, -44.36, -15.35, -171.96, -60.07, -14.49, -166.09],
        [-60.07, -14.49, -166.09, -44.36, -15.35, -171.96, -60.23, -15.35, -171.49]
      ]
    }],
    outline: [[-44.2, -166.56], [-44.36, -171.96], [-60.23, -171.49], [-60.07, -166.09]],
    doors: [
      { on: [[-60.07, -166.09], [-44.2, -166.56]], s: 1.98, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true },
      { on: [[-60.07, -166.09], [-44.2, -166.56]], s: 5.95, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true },
      { on: [[-60.07, -166.09], [-44.2, -166.56]], s: 9.92, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true },
      { on: [[-60.07, -166.09], [-44.2, -166.56]], s: 13.89, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true }
    ]
  },
  {
    // A long flat-roofed building of 2012 (OpenStreetMap's w1529540821) beside the house of flats at Talstrasse 47, which
    // the survey has only as its footprint at the ground (batches 1 and 25 of 11/1748/1012: it stood as a collider with no
    // house). The aerial photograph shows a white roof with a short shadow, one storey; the register's five storeys are
    // the main house's. One storey of white render under a grey coping is guessed: the Mapillary views from the Talstrasse
    // show the neighbour (a white block with a red ground floor and the salmon block), not this one.
    id: 'w1529540821', name: 'the pavilion at Talstrasse 47',
    exclude: [{ x: -47.7, z: -350.2, r: 3 }],
    floor: -19.59, storey: 3.3, base: -20.64, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-37.72, -344.46], [-41.72, -340.34], [-57.79, -355.95], [-53.79, -360.06]], top: -15.83 }
    ],
    roofs: [],
    outline: [[-37.72, -344.46], [-41.72, -340.34], [-57.79, -355.95], [-53.79, -360.06]],
    cornice: { out: 0.3, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-53.79, -360.06], [-57.79, -355.95]], s: 2.87, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The house Delizia (three storeys) on the Talstrasse under a saddle roof (eaves -13.8, ridge -8.4; batch 12 of
    // 11/1748/1012) with a small flat-roofed porch on its east (batch 13). Three Mapillary street views of 2021 and 2026
    // from the Talstrasse to its west (camera at -100/-273, the house at 67° where they look 47°) show it far off at their
    // right edge: a chalet with a top storey of dark timber over a pale foot; unsure. The web search for its name found
    // other houses.
    id: 'w116881168', name: 'Delizia (Talstrasse 34)',
    exclude: [{ x: -39.2, z: -296.4, r: 3 }, { x: -44.9, z: -295.2, r: 3 }],
    floor: -19.57, storey: 2.9, base: -20.62, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -13.77, colour: C.logs },
    parts: [
      { ring: [[-40.62, -292.02], [-40.78, -292.29], [-38.5, -293.66], [-41.97, -299.44], [-40.06, -300.59], [-36.42, -294.54]], roof: 0 },
      { ring: [[-38.5, -293.66], [-46.69, -288.74], [-51.42, -296.6], [-43.23, -301.53]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-40.78, -13.45, -292.29, -40.62, -13.45, -292.02, -38.5, -13.64, -293.66],
        [-41.97, -13.64, -299.44, -41.71, -13.64, -299.01, -40.06, -13.8, -300.59],
        [-40.06, -13.8, -300.59, -41.71, -13.64, -299.01, -36.42, -13.8, -294.54],
        [-41.71, -13.64, -299.01, -38.59, -13.64, -293.82, -36.42, -13.8, -294.54],
        [-38.59, -13.64, -293.82, -38.5, -13.64, -293.66, -36.42, -13.8, -294.54],
        [-38.5, -13.64, -293.66, -40.62, -13.45, -292.02, -36.42, -13.8, -294.54]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-47.03, -10.88, -287.36, -49.05, -8.45, -292.66, -49.91, -8.45, -292.15],
        [-49.91, -8.45, -292.15, -49.05, -8.45, -292.66, -52.79, -10.94, -296.95],
        [-49.05, -8.45, -292.66, -40.86, -8.45, -297.59, -52.79, -10.94, -296.95],
        [-52.79, -10.94, -296.95, -40.86, -8.45, -297.59, -42.89, -10.94, -302.9],
        [-42.89, -10.94, -302.9, -40.86, -8.45, -297.59, -40, -8.45, -298.1],
        [-40, -8.45, -298.1, -40.86, -8.45, -297.59, -37.12, -10.88, -293.32],
        [-40.86, -8.45, -297.59, -49.05, -8.45, -292.66, -37.12, -10.88, -293.32],
        [-49.05, -8.45, -292.66, -47.03, -10.88, -287.36, -37.12, -10.88, -293.32]
      ]
    }],
    outline: [[-43.23, -301.53], [-51.42, -296.6], [-46.69, -288.74], [-40.78, -292.29], [-40.62, -292.02], [-36.42, -294.54], [-40.06, -300.59], [-41.97, -299.44]],
    balconies: [
      { on: [[-40.62, -292.02], [-36.42, -294.54]], s0: 0.5, s1: 4.25, floors: [-16.67], depth: 1.2, rail: 'timber' },
      { on: [[-46.69, -288.74], [-38.5, -293.66]], s0: 0.5, s1: 9, floors: [-16.67, -13.77], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[-43.23, -301.53], [-51.42, -296.6]], s: 4.78, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-45.98, -293.46, -7.55]]
  },
  {
    // The house Talgrund (four storeys) on the Talstrasse under crossing saddle roofs (eaves -5.6, ridge -2.3; batches 22
    // and 26 of 11/1748/1012, one roof each: its walls the rectangle of the four surveyed wall lines). No photograph shows
    // it: the Mapillary view from the north-west shows a neighbour and the web search other houses; cream render, green
    // shutters, larch gables and carved balconies are guessed.
    id: 'w116881218', name: 'Talgrund (Talstrasse 49)',
    exclude: [{ x: -11, z: -341.1, r: 3 }],
    floor: -19.09, storey: 3.05, base: -20.14, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -5.53, colour: C.larch },
    parts: [
      { ring: [[-18.74, -341.13], [-9.51, -348.7], [-3.21, -341], [-12.38, -333.49]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-14.37, -2.58, -345.38, -14.05, -2.58, -344.99, -11.03, -4.83, -348.13],
        [-10.12, -4.83, -347.02, -11.03, -4.83, -348.13, -10.25, -4.57, -346.39],
        [-11.03, -4.83, -348.13, -14.05, -2.58, -344.99, -10.25, -4.57, -346.39],
        [-10.25, -4.57, -346.39, -14.05, -2.58, -344.99, -11.26, -2.58, -341.6],
        [-11.26, -2.58, -341.6, -14.05, -2.58, -344.99, -16.41, -4.59, -341.36],
        [-14.05, -2.58, -344.99, -14.37, -2.58, -345.38, -16.41, -4.59, -341.36],
        [-14.37, -2.58, -345.38, -17.94, -4.83, -342.44, -16.41, -4.59, -341.36],
        [-16.41, -4.59, -341.36, -17.94, -4.83, -342.44, -17.03, -4.83, -341.33],
        [-11.79, -4.59, -335.74, -7.72, -2.58, -337.29, -10.62, -2.58, -340.81],
        [-10.62, -2.58, -340.81, -7.72, -2.58, -337.29, -5.66, -4.57, -340.82],
        [-5.01, -4.83, -340.82, -5.66, -4.57, -340.82, -4.06, -4.83, -339.65],
        [-5.66, -4.57, -340.82, -7.72, -2.58, -337.29, -4.06, -4.83, -339.65],
        [-4.06, -4.83, -339.65, -7.72, -2.58, -337.29, -7.4, -2.58, -336.9],
        [-7.4, -2.58, -336.9, -7.72, -2.58, -337.29, -10.97, -4.83, -333.97],
        [-7.72, -2.58, -337.29, -11.79, -4.59, -335.74, -10.97, -4.83, -333.97],
        [-11.79, -4.59, -335.74, -11.93, -4.83, -335.13, -10.97, -4.83, -333.97],
        [-11.26, -2.58, -341.6, -16.41, -4.59, -341.36, -15.59, -2.26, -337.39],
        [-15.59, -2.26, -337.39, -16.41, -4.59, -341.36, -16.36, -2.26, -336.75],
        [-16.36, -2.26, -336.75, -16.41, -4.59, -341.36, -19.67, -5.64, -340.77],
        [-16.41, -4.59, -341.36, -16.8, -4.99, -341.84, -19.67, -5.64, -340.77],
        [-16.8, -4.99, -341.84, -17.24, -5.44, -342.37, -19.67, -5.64, -340.77],
        [-17.24, -5.44, -342.37, -11.09, -5.44, -347.42, -19.67, -5.64, -340.77],
        [-19.67, -5.64, -340.77, -11.09, -5.44, -347.42, -8.97, -5.64, -349.57],
        [-11.09, -5.44, -347.42, -10.66, -4.99, -346.89, -8.97, -5.64, -349.57],
        [-10.66, -4.99, -346.89, -10.25, -4.57, -346.39, -8.97, -5.64, -349.57],
        [-8.97, -5.64, -349.57, -10.25, -4.57, -346.39, -5.66, -2.26, -345.55],
        [-5.66, -2.26, -345.55, -10.25, -4.57, -346.39, -6.44, -2.26, -344.92],
        [-10.25, -4.57, -346.39, -11.26, -2.58, -341.6, -6.44, -2.26, -344.92],
        [-11.26, -2.58, -341.6, -15.59, -2.26, -337.39, -6.44, -2.26, -344.92],
        [-6.44, -2.26, -344.92, -15.59, -2.26, -337.39, -10.62, -2.58, -340.81],
        [-10.62, -2.58, -340.81, -15.59, -2.26, -337.39, -11.79, -4.59, -335.74],
        [-15.59, -2.26, -337.39, -16.36, -2.26, -336.75, -11.79, -4.59, -335.74],
        [-16.36, -2.26, -336.75, -12.97, -5.64, -332.62, -11.79, -4.59, -335.74],
        [-11.79, -4.59, -335.74, -12.97, -5.64, -332.62, -11.37, -5.01, -335.23],
        [-11.37, -5.01, -335.23, -12.97, -5.64, -332.62, -10.91, -5.47, -334.67],
        [-10.91, -5.47, -334.67, -12.97, -5.64, -332.62, -4.76, -5.47, -339.72],
        [-12.97, -5.64, -332.62, -2.27, -5.64, -341.42, -4.76, -5.47, -339.72],
        [-4.76, -5.47, -339.72, -2.27, -5.64, -341.42, -5.23, -5, -340.28],
        [-5.23, -5, -340.28, -2.27, -5.64, -341.42, -5.66, -4.57, -340.82],
        [-2.27, -5.64, -341.42, -5.66, -2.26, -345.55, -5.66, -4.57, -340.82],
        [-5.66, -2.26, -345.55, -6.44, -2.26, -344.92, -5.66, -4.57, -340.82],
        [-6.44, -2.26, -344.92, -10.62, -2.58, -340.81, -5.66, -4.57, -340.82]
      ]
    }],
    outline: [[-18.74, -341.13], [-9.51, -348.7], [-3.21, -341], [-12.38, -333.49]],
    balconies: [
      { on: [[-12.38, -333.49], [-3.21, -341]], s0: 0.5, s1: 11.25, floors: [-16.04, -12.99, -9.94], depth: 1.2, rail: 'carved' },
      { on: [[-12.38, -333.49], [-3.21, -341]], s0: 2.25, s1: 9.5, floors: [-6.89], depth: 1.2, rail: 'carved' }
    ],
    doors: [
      { on: [[-12.38, -333.49], [-3.21, -341]], s: 5.93, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-12.04, -339.13, -1.36]]
  },
  {
    // A lean-to annex against the east of Talgrund under a roof of a gentle pitch (eaves -13.3, ridge -13.1; batch 11 of
    // 11/1748/1012). No photograph shows it: the house's cream render and a garage door are guessed.
    id: 'w1388767246', name: 'the annex of Talgrund (w1388767246)',
    exclude: [{ x: -1.1, z: -347.1, r: 3 }],
    floor: -18.88, storey: 2.65, base: -19.93, colour: C.cream, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -16.23,
    parts: [
      { ring: [[-0.09, -344.4], [-0.19, -344.53], [-3.73, -341.62], [-6.63, -345.15], [-3.09, -348.06], [-3.62, -348.7], [0.92, -352.43], [4.45, -348.14]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-0.19, -13.32, -344.53, -0.09, -13.32, -344.4, 0.05, -13.31, -344.73],
        [-0.09, -13.32, -344.4, 4.45, -13.06, -348.14, 0.05, -13.31, -344.73],
        [0.05, -13.31, -344.73, 4.45, -13.06, -348.14, -2.85, -13.31, -348.25],
        [-3.09, -13.32, -348.06, -2.85, -13.31, -348.25, -3.62, -13.32, -348.7],
        [-3.62, -13.32, -348.7, -2.85, -13.31, -348.25, 0.92, -13.06, -352.43],
        [-2.85, -13.31, -348.25, 4.45, -13.06, -348.14, 0.92, -13.06, -352.43],
        [-2.85, -13.3, -348.25, -3.09, -13.28, -348.06, 0.05, -13.3, -344.73],
        [0.05, -13.3, -344.73, -3.09, -13.28, -348.06, -3.73, -13.06, -341.62],
        [-3.09, -13.28, -348.06, -6.63, -13.06, -345.15, -3.73, -13.06, -341.62]
      ]
    }],
    outline: [[-0.09, -344.4], [-0.19, -344.53], [-3.73, -341.62], [-6.63, -345.15], [-3.09, -348.06], [-3.62, -348.7], [0.92, -352.43], [4.45, -348.14]],
    doors: [
      { on: [[-3.73, -341.62], [-0.19, -344.53]], s: 2.29, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true }
    ]
  },
  {
    // A house of two storeys on the Heimstrasse under a dark saddle roof (eaves -10.1, ridge -8.0; batch 3 of
    // 11/1748/1011). No photograph shows it: white render, brown shutters, a top storey of dark logs and a timber balcony
    // are guessed.
    id: 'w117012184', name: 'the house at Heimstrasse 8',
    exclude: [{ x: 63.1, z: -230.5, r: 3 }],
    floor: -20.13, storey: 3.3, base: -21.18, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -13.53, colour: C.logs },
    parts: [
      { ring: [[66.21, -224.76], [69.05, -233], [60, -236.12], [57.15, -227.88]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [66.83, -10.14, -223.49, 61.79, -8, -226.28, 61.46, -8, -225.34],
        [61.46, -8, -225.34, 61.79, -8, -226.28, 55.88, -10.14, -227.26],
        [55.88, -10.14, -227.26, 61.79, -8, -226.28, 59.38, -10.14, -237.39],
        [61.79, -8, -226.28, 64.63, -8, -234.52, 59.38, -10.14, -237.39],
        [59.38, -10.14, -237.39, 64.63, -8, -234.52, 64.95, -8, -235.47],
        [64.95, -8, -235.47, 64.63, -8, -234.52, 70.32, -10.14, -233.62],
        [64.63, -8, -234.52, 61.79, -8, -226.28, 70.32, -10.14, -233.62],
        [61.79, -8, -226.28, 66.83, -10.14, -223.49, 70.32, -10.14, -233.62]
      ]
    }],
    outline: [[66.21, -224.76], [69.05, -233], [60, -236.12], [57.15, -227.88]],
    balconies: [
      { on: [[66.21, -224.76], [69.05, -233]], s0: 0.5, s1: 8, floors: [-16.83, -13.53], depth: 1.2, rail: 'timber' },
      { on: [[57.15, -227.88], [66.21, -224.76]], s0: 0.5, s1: 9, floors: [-16.83, -13.53], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[60, -236.12], [57.15, -227.88]], s: 4.36, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[63.53, -228.59, -7.1]]
  },
  {
    // A small house without an address in the building register under two saddle roofs (eaves -9.4, ridge -7.6; batches 19
    // and 9 of 11/1748/1008). No photograph shows it: broken white render, green shutters and a larch gable are guessed.
    id: 'w1528681119', name: 'the small house by the Riedstrasse (w1528681119)',
    exclude: [{ x: 62.9, z: 95.9, r: 3 }, { x: 66.4, z: 100.8, r: 3 }],
    floor: -15.03, storey: 2.65, base: -16.08, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -9.47, colour: C.larch },
    parts: [
      { ring: [[57.91, 96.18], [61.79, 100.3], [66.02, 96.32], [67.4, 97.78], [67.94, 97.27], [62.69, 91.69]], roof: 0 },
      { ring: [[63.3, 104.28], [64.33, 105.37], [69.74, 100.28], [66.02, 96.32], [61.79, 100.3], [63.4, 102], [64.5, 103.2]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [57.91, -9.41, 96.18, 58.59, -9.34, 96.91, 62.69, -9.41, 91.69],
        [67.4, -8.85, 97.78, 67.94, -8.85, 97.27, 66.02, -9, 96.32],
        [67.94, -8.85, 97.27, 62.69, -9.41, 91.69, 66.02, -9, 96.32],
        [66.02, -9, 96.32, 62.69, -9.41, 91.69, 65.84, -9, 96.49],
        [62.69, -9.41, 91.69, 58.59, -9.34, 96.91, 65.84, -9, 96.49],
        [58.59, -9.34, 96.91, 61.64, -9.02, 100.14, 65.84, -9, 96.49],
        [61.64, -9.02, 100.14, 61.79, -9, 100.3, 65.84, -9, 96.49]
      ]
    }, {
      skin: 'roof',
      tris: [
        [62.58, -8.25, 104.97, 64.28, -9.28, 106.78, 63.3, -8.25, 104.28],
        [63.3, -8.25, 104.28, 64.28, -9.28, 106.78, 64.48, -8.25, 103.18],
        [64.48, -8.25, 103.18, 67.62, -7.59, 98.02, 63.38, -7.59, 102],
        [61.64, -8.88, 100.14, 61.79, -8.77, 100.3, 65.69, -8.88, 96.33],
        [61.79, -8.77, 100.3, 63.38, -7.59, 102, 65.69, -8.88, 96.33],
        [63.38, -7.59, 102, 67.62, -7.59, 98.02, 65.69, -8.88, 96.33],
        [65.15, -9.28, 95.76, 65.69, -8.88, 96.33, 66.07, -9.28, 94.91],
        [66.07, -9.28, 94.91, 65.69, -8.88, 96.33, 68.35, -7.59, 97.34],
        [65.69, -8.88, 96.33, 67.62, -7.59, 98.02, 68.35, -7.59, 97.34],
        [68.35, -7.59, 97.34, 67.62, -7.59, 98.02, 71.16, -9.28, 100.32],
        [67.62, -7.59, 98.02, 64.48, -8.25, 103.18, 71.16, -9.28, 100.32],
        [64.48, -8.25, 103.18, 64.28, -9.28, 106.78, 71.16, -9.28, 100.32]
      ]
    }],
    outline: [[57.91, 96.18], [63.4, 102], [64.5, 103.2], [63.3, 104.28], [64.33, 105.37], [69.74, 100.28], [67.4, 97.78], [67.94, 97.27], [62.69, 91.69]],
    doors: [
      { on: [[57.91, 96.18], [61.79, 100.3]], s: 2.83, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[65.74, 101.03, -6.69]]
  },
  {
    // The chalet Arolina (two storeys) on the slope of the Föhrenweg under a brown saddle roof (eaves -2.0, ridge 0.7;
    // batch 4 of 11/1749/1008), the ground 3 m higher on its north. No photograph shows it: the web search for its name
    // returned other chalets; white render, a top storey of larch and a timber balcony are guessed.
    id: 'w124795024', name: 'Arolina (Föhrenweg 3)',
    exclude: [{ x: 83.4, z: 119.3, r: 3 }],
    floor: -10.46, storey: 2.83, base: -11.51, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -4.8, colour: C.larch },
    parts: [
      { ring: [[91.61, 118.43], [84.73, 111.11], [75.11, 120.14], [81.99, 127.46]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [77.88, 0.74, 115.48, 78.91, 0.74, 116.57, 84.79, -2.05, 108.99],
        [84.79, -2.05, 108.99, 78.91, 0.74, 116.57, 93.73, -2.05, 118.49],
        [78.91, 0.74, 116.57, 85.79, 0.74, 123.89, 93.73, -2.05, 118.49],
        [93.73, -2.05, 118.49, 85.79, 0.74, 123.89, 86.82, 0.74, 124.98],
        [86.82, 0.74, 124.98, 85.79, 0.74, 123.89, 81.93, -1, 129.58],
        [85.79, 0.74, 123.89, 78.91, 0.74, 116.57, 81.93, -1, 129.58],
        [81.93, -1, 129.58, 78.91, 0.74, 116.57, 72.99, -1, 120.08],
        [78.91, 0.74, 116.57, 77.88, 0.74, 115.48, 72.99, -1, 120.08]
      ]
    }],
    outline: [[91.61, 118.43], [84.73, 111.11], [75.11, 120.14], [81.99, 127.46]],
    balconies: [
      { on: [[75.11, 120.14], [81.99, 127.46]], s0: 0.5, s1: 9.5, floors: [-4.8], depth: 1.3, rail: 'timber' },
      { on: [[81.99, 127.46], [91.61, 118.43]], s0: 0.5, s1: 12.5, floors: [-4.8], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[81.99, 127.46], [91.61, 118.43]], s: 6.6, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[80.35, 119.42, 1.64]]
  },
  {
    // A double house of 1946 (two storeys) on the Heimstrasse under one saddle roof (eaves -9.7, ridge -7.5; batch 0 of
    // 11/1749/1011, which holds both halves, OpenStreetMap's w1388767248 and w117012338: one house here). The aerial
    // photograph shows a new timber roof deck and solar panels on it. No photograph shows it: cream render, green shutters
    // and larch gables are guessed.
    id: 'w1388767248', name: 'the double house at Heimstrasse 10 and 12',
    exclude: [{ x: 90, z: -254.1, r: 3 }],
    floor: -19.74, storey: 2.65, base: -20.79, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w117012338'],
    timber: { from: -9.24, colour: C.larch },
    parts: [
      { ring: [[98.95, -256.1], [84.6, -260.9], [82, -253.15], [96.4, -248.4]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [98.29, -7.48, -251.38, 97.47, -7.48, -251.64, 96.42, -9.72, -245.49],
        [97.47, -7.48, -251.64, 83.03, -7.48, -256.22, 96.42, -9.72, -245.49],
        [96.42, -9.72, -245.49, 83.03, -7.48, -256.22, 79.77, -9.72, -250.78],
        [79.77, -9.72, -250.78, 83.03, -7.48, -256.22, 81.63, -7.48, -256.67],
        [81.63, -7.48, -256.67, 83.03, -7.48, -256.22, 83.55, -9.66, -262.7],
        [83.55, -9.66, -262.7, 83.03, -7.48, -256.22, 100.21, -9.66, -257.42],
        [83.03, -7.48, -256.22, 97.47, -7.48, -251.64, 100.21, -9.66, -257.42],
        [97.47, -7.48, -251.64, 98.29, -7.48, -251.38, 100.21, -9.66, -257.42]
      ]
    }],
    outline: [[98.95, -256.1], [84.6, -260.9], [82, -253.15], [96.4, -248.4]],
    balconies: [
      { on: [[82, -253.15], [96.4, -248.4]], s0: 0.5, s1: 14.5, floors: [-17.09, -14.44, -11.79], depth: 1.2, rail: 'timber' },
      { on: [[96.4, -248.4], [98.95, -256.1]], s0: 0.5, s1: 7.5, floors: [-17.09, -14.44, -11.79], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[98.95, -256.1], [84.6, -260.9]], s: 7.57, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[92.73, -254.09, -6.58]]
  },
  {
    // A double house of 1947 (two to three storeys) on the Heimstrasse under one saddle roof (eaves -12.3, ridge -7.0;
    // batch 18 of 11/1749/1012, which holds both halves, OpenStreetMap's w1388767247 and w126271052) and a small annex on
    // its north (batch 1). No photograph shows it: pale yellow render and green shutters are guessed.
    id: 'w1388767247', name: 'the double house at Heimstrasse 5 and 7',
    exclude: [{ x: 104.2, z: -295.8, r: 3 }, { x: 106.7, z: -303.7, r: 3 }],
    floor: -19.03, storey: 3.27, base: -20.08, colour: C.paleYellow, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w126271052'],
    parts: [
      { ring: [[98.7, -302.7], [96.1, -294.95], [110.45, -290.2], [113.05, -297.9]], roof: 0 },
      { ring: [[108.32, -301.24], [109.46, -304.54], [105, -306.07], [103.86, -302.77]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [112.49, -6.95, -293.23, 111.58, -6.95, -293.54, 110.39, -9.36, -287.12],
        [111.58, -6.95, -293.54, 97.28, -6.95, -298.46, 110.39, -9.36, -287.12],
        [110.39, -9.36, -287.12, 97.28, -6.95, -298.46, 93.9, -9.36, -292.79],
        [93.9, -9.36, -292.79, 97.28, -6.95, -298.46, 96, -6.95, -298.9],
        [96, -6.95, -298.9, 97.28, -6.95, -298.46, 97.89, -9.36, -304.4],
        [97.89, -9.36, -304.4, 97.28, -6.95, -298.46, 114.39, -9.36, -298.74],
        [97.28, -6.95, -298.46, 111.58, -6.95, -293.54, 114.39, -9.36, -298.74],
        [111.58, -6.95, -293.54, 112.49, -6.95, -293.23, 114.39, -9.36, -298.74]
      ]
    }, {
      skin: 'roof',
      tris: [
        [107.41, -11.33, -305.77, 107.25, -11.33, -305.3, 110.09, -12.34, -304.85],
        [107.25, -11.33, -305.3, 106.12, -11.33, -302, 110.09, -12.34, -304.85],
        [110.09, -12.34, -304.85, 106.12, -11.33, -302, 108.63, -12.34, -300.61],
        [108.63, -12.34, -300.61, 106.12, -11.33, -302, 105.95, -11.33, -301.53],
        [105.95, -11.33, -301.53, 106.12, -11.33, -302, 103.23, -12.34, -302.46],
        [106.12, -11.33, -302, 107.25, -11.33, -305.3, 103.23, -12.34, -302.46],
        [103.23, -12.34, -302.46, 107.25, -11.33, -305.3, 104.69, -12.34, -306.71],
        [107.25, -11.33, -305.3, 107.41, -11.33, -305.77, 104.69, -12.34, -306.71]
      ]
    }],
    outline: [[98.7, -302.7], [96.1, -294.95], [110.45, -290.2], [113.05, -297.9]],
    more: [{ id: 'w1388767247', ring: [[108.32, -301.24], [109.46, -304.54], [105, -306.07], [103.86, -302.77]] }],
    balconies: [
      { on: [[96.1, -294.95], [110.45, -290.2]], s0: 0.5, s1: 14.5, floors: [-15.76, -12.49], depth: 1.2, rail: 'timber' },
      { on: [[110.45, -290.2], [113.05, -297.9]], s0: 0.5, s1: 7.5, floors: [-15.76, -12.49], depth: 1.2, rail: 'timber' },
      { on: [[103.86, -302.77], [108.32, -301.24]], s0: 0.5, s1: 4, floors: [-15.76], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[96.1, -294.95], [110.45, -290.2]], s: 7.56, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[107.01, -296.07, -6.05]]
  },
  {
    // The chalet Rondinella of 1977 (two storeys) on the slope of the Föhrenweg under two brown saddle roofs (eaves -1.5,
    // ridge 5.7; batches 10 and 9 of 11/1749/1008), the ground 3 m higher on its north. No photograph shows it: the web
    // search for its name found a block of flats elsewhere; white render, a top storey of larch and timber balconies are
    // guessed.
    id: 'w124795032', name: 'Rondinella (Föhrenweg 9)',
    exclude: [{ x: 129.4, z: 58.1, r: 3 }, { x: 123.7, z: 55.7, r: 3 }],
    floor: -9.9, storey: 2.66, base: -10.95, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 0.74, colour: C.larch },
    parts: [
      { ring: [[126.3, 64.46], [123.89, 61.8], [127.25, 58.76], [125.35, 56.63], [130.52, 51.95], [134.85, 56.74]], roof: 0 },
      { ring: [[128.37, 49.56], [127.91, 49.05], [119.46, 56.69], [124, 61.7]], roof: 1 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [131.29, 5.71, 61.3, 130.63, 5.71, 60.56, 126.23, 3.48, 65.88],
        [122.48, 3.48, 61.73, 126.23, 3.48, 65.88, 125.84, 4.96, 58.69],
        [126.23, 3.48, 65.88, 130.63, 5.71, 60.56, 125.84, 4.96, 58.69],
        [130.63, 5.71, 60.56, 126.3, 5.71, 55.77, 125.84, 4.96, 58.69],
        [125.84, 4.96, 58.69, 126.3, 5.71, 55.77, 123.94, 4.97, 56.56],
        [123.94, 4.97, 56.56, 126.3, 5.71, 55.77, 125.63, 5.71, 55.03],
        [125.63, 5.71, 55.03, 126.3, 5.71, 55.77, 130.59, 3.39, 50.54],
        [131.74, 3.39, 51.81, 130.59, 3.39, 50.54, 131.72, 3.45, 52.02],
        [130.59, 3.39, 50.54, 126.3, 5.71, 55.77, 131.72, 3.45, 52.02],
        [126.3, 5.71, 55.77, 130.63, 5.71, 60.56, 131.72, 3.45, 52.02],
        [131.94, 3.39, 52.03, 131.72, 3.45, 52.02, 136.26, 3.39, 56.81],
        [131.72, 3.45, 52.02, 130.63, 5.71, 60.56, 136.26, 3.39, 56.81],
        [130.63, 5.71, 60.56, 131.29, 5.71, 61.3, 136.26, 3.39, 56.81]
      ]
    }, {
      skin: 'brown',
      tris: [
        [129.06, -0.52, 53.27, 127.88, -0.52, 51.96, 126.13, 0.83, 55.92],
        [127.88, -0.52, 51.96, 123.52, 0.83, 53.02, 126.13, 0.83, 55.92],
        [126.13, 0.83, 55.92, 123.52, 0.83, 53.02, 125.35, 0.45, 56.63],
        [127.25, 0.44, 58.76, 125.35, 0.45, 56.63, 124, -1.17, 61.7],
        [125.12, -1.22, 63.16, 123.89, -1.22, 61.8, 124.48, -1.53, 63.73],
        [124.48, -1.53, 63.73, 123.89, -1.22, 61.8, 118.05, -1.53, 56.61],
        [123.89, -1.22, 61.8, 124, -1.17, 61.7, 118.05, -1.53, 56.61],
        [124, -1.17, 61.7, 125.35, 0.45, 56.63, 118.05, -1.53, 56.61],
        [125.35, 0.45, 56.63, 123.52, 0.83, 53.02, 118.05, -1.53, 56.61],
        [118.05, -1.53, 56.61, 123.52, 0.83, 53.02, 122.84, 0.83, 52.28],
        [123.52, 0.83, 53.02, 127.88, -0.52, 51.96, 122.84, 0.83, 52.28],
        [129.11, -1.53, 48.89, 127.98, -1.53, 47.64, 128.37, -1.19, 49.56],
        [128.37, -1.19, 49.56, 127.98, -1.53, 47.64, 128.09, -1.07, 49.81],
        [127.98, -1.53, 47.64, 122.84, 0.83, 52.28, 128.09, -1.07, 49.81],
        [122.84, 0.83, 52.28, 127.88, -0.52, 51.96, 128.09, -1.07, 49.81]
      ]
    }],
    outline: [[134.85, 56.74], [130.52, 51.95], [126.05, 55.99], [128.37, 49.56], [127.91, 49.05], [119.46, 56.69], [124, 61.7], [125.69, 57.01], [127.25, 58.76], [123.89, 61.8], [126.3, 64.46]],
    balconies: [
      { on: [[126.3, 64.46], [134.85, 56.74]], s0: 0.5, s1: 11, floors: [-4.58, -1.92, 0.74], depth: 1.3, rail: 'timber' },
      { on: [[119.46, 56.69], [124, 61.7]], s0: 0.5, s1: 3, floors: [-7.24], depth: 1.3, rail: 'timber' },
      { on: [[119.46, 56.69], [124, 61.7]], s0: 0.5, s1: 6.25, floors: [-4.58], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[126.3, 64.46], [134.85, 56.74]], s: 5.76, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[125.65, 54.04, 1.73]]
  },
  {
    // The chalet Lisa (two storeys) on the slope of the Föhrenweg, an L under a grey roof (eaves 2.6, ridge 4.3; batch 6
    // of 11/1749/1008), the ground 7 m higher on its east. No photograph shows it: the web search for its name found other
    // houses; cream render, a top storey of honey larch and timber balconies are guessed.
    id: 'w124795026', name: 'Lisa (Föhrenweg 4)',
    exclude: [{ x: 132.3, z: 107.9, r: 3 }],
    floor: -6.33, storey: 2.99, base: -7.38, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -0.35, colour: C.honeyLogs },
    parts: [
      { ring: [[131.29, 117.43], [139.01, 104.71], [133.24, 98.5], [128.42, 103.01], [130.7, 105.63], [125.71, 113.94]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [131.88, 4.28, 101.92, 130.7, 3.01, 105.63, 134.86, 4.28, 105.09],
        [130.7, 3.01, 105.63, 132.45, 4.28, 109.16, 134.86, 4.28, 105.09],
        [131.8, 3.03, 116.7, 140.25, 2.68, 104.59, 138.44, 3.05, 105.65],
        [140.25, 2.68, 104.59, 139, 3.05, 104.71, 138.44, 3.05, 105.65],
        [139, 3.05, 104.71, 134.86, 4.28, 105.09, 138.44, 3.05, 105.65],
        [134.86, 4.28, 105.09, 132.45, 4.28, 109.16, 138.44, 3.05, 105.65],
        [138.44, 3.05, 105.65, 132.45, 4.28, 109.16, 131.8, 3.03, 116.7],
        [132.45, 4.28, 109.16, 128.56, 4.28, 115.72, 131.8, 3.03, 116.7],
        [138.44, 3.05, 105.65, 131.8, 3.03, 116.7, 131.62, 2.68, 118.82],
        [131.62, 2.68, 118.82, 131.8, 3.03, 116.7, 128.04, 4.28, 116.58],
        [131.8, 3.03, 116.7, 128.56, 4.28, 115.72, 128.04, 4.28, 116.58],
        [128.04, 4.28, 116.58, 128.56, 4.28, 115.72, 124.34, 2.65, 114.26],
        [128.56, 4.28, 115.72, 132.45, 4.28, 109.16, 124.34, 2.65, 114.26],
        [124.34, 2.65, 114.26, 132.45, 4.28, 109.16, 129.51, 2.65, 105.79],
        [132.45, 4.28, 109.16, 130.7, 3.01, 105.63, 129.51, 2.65, 105.79],
        [130.7, 3.01, 105.63, 131.88, 4.28, 101.92, 129.51, 2.65, 105.79],
        [129.51, 2.65, 105.79, 131.88, 4.28, 101.92, 127.04, 2.65, 102.94],
        [131.88, 4.28, 101.92, 130.8, 4.28, 100.78, 127.04, 2.65, 102.94],
        [127.04, 2.65, 102.94, 130.8, 4.28, 100.78, 130.12, 4.28, 100.05],
        [130.12, 4.28, 100.05, 130.8, 4.28, 100.78, 133.28, 2.65, 97.08],
        [130.8, 4.28, 100.78, 131.88, 4.28, 101.92, 133.28, 2.65, 97.08],
        [131.88, 4.28, 101.92, 134.86, 4.28, 105.09, 133.28, 2.65, 97.08],
        [134.86, 4.28, 105.09, 139, 3.05, 104.71, 133.28, 2.65, 97.08],
        [139, 3.05, 104.71, 140.25, 2.68, 104.59, 133.28, 2.65, 97.08]
      ]
    }],
    outline: [[131.29, 117.43], [139.01, 104.71], [133.24, 98.5], [128.42, 103.01], [130.7, 105.63], [125.71, 113.94]],
    doors: [
      { on: [[130.7, 105.63], [125.71, 113.94]], s: 4.85, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[129.66, 110.91, 5.18]]
  },
  {
    // A double house of 1945 (two storeys) on the Heimstrasse under one saddle roof (eaves -9.7, ridge -7.4; batch 7 of
    // 11/1749/1012, which holds both halves, OpenStreetMap's w126271047 and w126271033). No photograph shows it: broken
    // white render and green shutters are guessed.
    id: 'w126271047', name: 'the double house at Heimstrasse 9 and 11',
    exclude: [{ x: 134.9, z: -290.3, r: 3 }],
    floor: -19.09, storey: 3.17, base: -20.14, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w126271033'],
    parts: [
      { ring: [[141.45, -284.7], [143.95, -292.35], [129.6, -297.1], [127.05, -289.5]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [126.58, -7.43, -293.33, 128.16, -7.43, -292.79, 128.5, -9.68, -298.93],
        [128.5, -9.68, -298.93, 128.16, -7.43, -292.79, 145.14, -9.68, -293.23],
        [128.16, -7.43, -292.79, 142.49, -7.43, -287.88, 145.14, -9.68, -293.23],
        [145.14, -9.68, -293.23, 142.49, -7.43, -287.88, 143.22, -7.43, -287.63],
        [143.22, -7.43, -287.63, 142.49, -7.43, -287.88, 141.17, -9.66, -281.65],
        [142.49, -7.43, -287.88, 128.16, -7.43, -292.79, 141.17, -9.66, -281.65],
        [141.17, -9.66, -281.65, 128.16, -7.43, -292.79, 124.53, -9.66, -287.35],
        [128.16, -7.43, -292.79, 126.58, -7.43, -293.33, 124.53, -9.66, -287.35]
      ]
    }],
    outline: [[141.45, -284.7], [143.95, -292.35], [129.6, -297.1], [127.05, -289.5]],
    balconies: [
      { on: [[141.45, -284.7], [143.95, -292.35]], s0: 0.5, s1: 7.5, floors: [-15.92, -12.75], depth: 1.2, rail: 'timber' },
      { on: [[127.05, -289.5], [141.45, -284.7]], s0: 0.5, s1: 14.5, floors: [-15.92, -12.75], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[127.05, -289.5], [141.45, -284.7]], s: 7.59, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[132.11, -290.48, -6.53]]
  },
  {
    // The second house of the chalet Rondinella of 1977 east of it under its own brown saddle roof (eaves -1.1, ridge 0.8;
    // batch 2 of 11/1749/1009). No photograph shows it: Rondinella's look is guessed.
    id: 'w1528681117', name: 'the wing of Rondinella (Föhrenweg 9)',
    exclude: [{ x: 132.8, z: 50.2, r: 3 }],
    floor: -9.4, storey: 2.75, base: -10.45, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -3.9, colour: C.larch },
    parts: [
      { ring: [[128.1, 49.8], [133.14, 45.24], [138.74, 51.44], [133.96, 55.76]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [131.09, 0.77, 52.59, 131.72, 0.77, 52.02, 130.52, 0.44, 51.95],
        [128.32, 0.44, 53.95, 129.06, 0.44, 53.27, 127.74, 0.12, 53.31],
        [127.74, 0.12, 53.31, 129.06, 0.44, 53.27, 127.88, -0.23, 51.96],
        [129.06, 0.44, 53.27, 130.52, 0.44, 51.95, 127.88, -0.23, 51.96],
        [127.88, -0.23, 51.96, 130.52, 0.44, 51.95, 128.09, -0.78, 49.81],
        [128.09, -0.78, 49.81, 130.52, 0.44, 51.95, 128.14, -0.9, 49.31],
        [130.52, 0.44, 51.95, 131.72, 0.77, 52.02, 128.14, -0.9, 49.31],
        [131.72, 0.77, 52.02, 135.87, 0.77, 48.26, 128.14, -0.9, 49.31],
        [125.7, -1.04, 51.05, 127.91, -1.04, 49.05, 125.49, -1.15, 50.81],
        [125.49, -1.15, 50.81, 127.91, -1.04, 49.05, 133.21, -1.15, 43.83],
        [127.91, -1.04, 49.05, 128.14, -0.9, 49.31, 133.21, -1.15, 43.83],
        [128.14, -0.9, 49.31, 135.87, 0.77, 48.26, 133.21, -1.15, 43.83],
        [133.21, -1.15, 43.83, 135.87, 0.77, 48.26, 136.62, 0.77, 47.59],
        [136.62, 0.77, 47.59, 135.87, 0.77, 48.26, 140.15, -1.15, 51.51],
        [134.63, -1.15, 56.5, 140.15, -1.15, 51.51, 133.96, -0.79, 55.76],
        [140.15, -1.15, 51.51, 135.87, 0.77, 48.26, 133.96, -0.79, 55.76],
        [135.87, 0.77, 48.26, 131.72, 0.77, 52.02, 133.96, -0.79, 55.76],
        [131.72, 0.77, 52.02, 131.09, 0.77, 52.59, 133.96, -0.79, 55.76]
      ]
    }],
    steps: [
      [127.88, -0.23, 51.96, 129.06, -0.23, 53.27, 129.06, 0.44, 53.27]
    ],
    outline: [[128.1, 49.8], [133.14, 45.24], [138.74, 51.44], [133.96, 55.76]],
    doors: [
      { on: [[133.96, 55.76], [138.74, 51.44]], s: 3.22, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[133.63, 51.51, 1.67]]
  },
  {
    // The low house behind the double house at Heimstrasse 9 and 11 under a brown saddle roof with a skylight (eaves
    // -12.9, ridge -11.4; batch 10 of 11/1749/1012), joined to the double house by a passage under its own roof (batch 17,
    // which the survey has without a closed wall: its walls the hull of their foot). No photograph shows it: the double
    // house's render and green shutters are guessed.
    id: 'w126271057', name: 'the house at Heimstrasse 11.1',
    exclude: [{ x: 137.4, z: -298.2, r: 3 }, { x: 140.8, z: -302.9, r: 3 }],
    floor: -18.59, storey: 2.74, base: -19.64, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[134.37, -295.49], [136.22, -300.88], [140.41, -299.44], [138.6, -294.13]], roof: 0 },
      { ring: [[132.15, -302.27], [134.35, -308.69], [141.52, -306.24], [149.52, -302.61], [147.59, -296.98]], roof: 1 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [135.51, -13.04, -301.12, 133.66, -13.04, -295.73, 136, -12.85, -300.95],
        [133.66, -13.04, -295.73, 134.37, -12.76, -295.49, 136, -12.85, -300.95],
        [134.37, -12.76, -295.49, 134.8, -12.59, -295.35, 136, -12.85, -300.95],
        [139.31, -13.04, -293.9, 141.12, -13.04, -299.19, 138.85, -12.87, -294.05],
        [141.12, -13.04, -299.19, 140.62, -12.85, -299.37, 138.85, -12.87, -294.05],
        [138.85, -12.87, -294.05, 140.62, -12.85, -299.37, 138.6, -12.77, -294.13],
        [138.6, -12.77, -294.13, 140.62, -12.85, -299.37, 136.45, -11.94, -294.82],
        [140.62, -12.85, -299.37, 140.49, -12.77, -299.66, 136.45, -11.94, -294.82],
        [140.49, -12.77, -299.66, 139.13, -11.94, -302.64, 136.45, -11.94, -294.82],
        [139.13, -11.94, -302.64, 136.3, -12.76, -301.12, 136.45, -11.94, -294.82],
        [136.3, -12.76, -301.12, 136, -12.85, -300.95, 136.45, -11.94, -294.82],
        [136, -12.85, -300.95, 134.8, -12.59, -295.35, 136.45, -11.94, -294.82]
      ]
    }, {
      skin: 'brown',
      tris: [
        [150.14, -12.17, -302.87, 148.84, -11.39, -300.62, 149.31, -11.39, -300.46],
        [149.31, -11.39, -300.46, 148.84, -11.39, -300.62, 147.9, -12.92, -296.34],
        [140.25, -12.92, -298.96, 147.9, -12.92, -296.34, 140.41, -12.74, -299.44],
        [140.41, -12.74, -299.44, 147.9, -12.92, -296.34, 140.49, -12.66, -299.66],
        [147.9, -12.92, -296.34, 148.84, -11.39, -300.62, 140.49, -12.66, -299.66],
        [140.49, -12.66, -299.66, 148.84, -11.39, -300.62, 139.13, -11.83, -302.64],
        [148.84, -11.39, -300.62, 133.4, -11.39, -305.92, 139.13, -11.83, -302.64],
        [139.13, -11.83, -302.64, 133.4, -11.39, -305.92, 136.3, -12.65, -301.12],
        [136.06, -12.92, -300.4, 136.22, -12.74, -300.88, 131.51, -12.92, -301.96],
        [136.22, -12.74, -300.88, 136.3, -12.65, -301.12, 131.51, -12.92, -301.96],
        [136.3, -12.65, -301.12, 133.4, -11.39, -305.92, 131.51, -12.92, -301.96],
        [131.51, -12.92, -301.96, 133.4, -11.39, -305.92, 132.92, -11.39, -306.08],
        [132.92, -11.39, -306.08, 133.4, -11.39, -305.92, 134.04, -12.44, -309.33],
        [134.04, -12.44, -309.33, 133.4, -11.39, -305.92, 141.7, -12.44, -306.7],
        [133.4, -11.39, -305.92, 148.84, -11.39, -300.62, 141.7, -12.44, -306.7],
        [148.84, -11.39, -300.62, 150.14, -12.17, -302.87, 141.7, -12.44, -306.7]
      ]
    }],
    steps: [
      [138.6, -12.77, -294.13, 140.41, -12.85, -299.44, 140.49, -12.77, -299.66],
      [136.22, -12.85, -300.88, 134.37, -12.76, -295.49, 136.3, -12.76, -301.12]
    ],
    outline: [[147.59, -296.98], [149.52, -302.61], [141.52, -306.24], [134.35, -308.69], [132.15, -302.27], [136.22, -300.88], [134.37, -295.49], [138.6, -294.13], [140.41, -299.44]],
    doors: [
      { on: [[134.37, -295.49], [138.6, -294.13]], s: 2.22, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[143.87, -303.28, -10.49]]
  },
  {
    // The underground car park of 1997 between the office block Riedwiese and the block w117012221, which the survey has
    // only as its roof at the ground (batches 0 and 16 of 11/1749/1012). The aerial photograph shows a pale grey flat roof
    // with a short shadow on OpenStreetMap's outline: a low entrance hall over the ramp, built on that outline. One storey
    // of concrete with a garage door is guessed; the Mapillary views from the north show the office block.
    id: 'w1528797225', name: 'the car park entrance at Talstrasse 42.1',
    exclude: [{ x: 141.1, z: -355.8, r: 3 }],
    floor: -17.74, storey: 3.3, base: -18.79, colour: C.concrete, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -14.44,
    parts: [
      { ring: [[148.9, -358.8], [144.2, -355.3], [143.6, -356.1], [135.5, -350.1], [132.5, -354.3], [140.5, -360.2], [139.7, -361.3], [144.4, -364.8]], top: -13.99 }
    ],
    roofs: [],
    outline: [[148.9, -358.8], [144.2, -355.3], [143.6, -356.1], [135.5, -350.1], [132.5, -354.3], [140.5, -360.2], [139.7, -361.3], [144.4, -364.8]],
    doors: [
      { on: [[148.9, -358.8], [144.4, -364.8]], s: 3.75, w: 3.2, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A chalet Lisa (two storeys) on the slope of the Föhrenweg under a grey saddle roof (eaves 6.4, ridge 8.8; batch 7 of
    // 11/1749/1008), the ground 6 m higher on its north-east. No photograph shows it: white render, a top storey of honey
    // larch and timber balconies are guessed. The flat block the survey has between it and Föhrenweg 8 (batch 1, no
    // OpenStreetMap building) is a garden with trees in the aerial photograph: taken out, not rebuilt.
    id: 'w124794971', name: 'Lisa (Föhrenweg 6)',
    exclude: [{ x: 149.9, z: 88.5, r: 3 }, { x: 156.2, z: 77.2, r: 3 }],
    floor: -5.14, storey: 2.89, base: -6.19, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 3.53, colour: C.honeyLogs },
    parts: [
      { ring: [[146.94, 80.97], [141.76, 89.2], [152.84, 96.17], [158.02, 87.93]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [156.42, 8.84, 92.35, 155.58, 8.84, 91.82, 153.16, 6.4, 97.55],
        [155.58, 8.84, 91.82, 144.5, 8.84, 84.86, 153.16, 6.4, 97.55],
        [153.16, 6.4, 97.55, 144.5, 8.84, 84.86, 140.38, 6.39, 89.52],
        [140.38, 6.39, 89.52, 144.5, 8.84, 84.86, 143.65, 8.84, 84.32],
        [143.65, 8.84, 84.32, 144.5, 8.84, 84.86, 146.62, 6.4, 79.59],
        [146.62, 6.4, 79.59, 144.5, 8.84, 84.86, 159.4, 6.4, 87.62],
        [144.5, 8.84, 84.86, 155.58, 8.84, 91.82, 159.4, 6.4, 87.62],
        [155.58, 8.84, 91.82, 156.42, 8.84, 92.35, 159.4, 6.4, 87.62]
      ]
    }],
    outline: [[146.94, 80.97], [141.76, 89.2], [152.84, 96.17], [158.02, 87.93]],
    balconies: [
      { on: [[141.76, 89.2], [152.84, 96.17]], s0: 0.5, s1: 8.75, floors: [0.64], depth: 1.3, rail: 'timber' },
      { on: [[141.76, 89.2], [152.84, 96.17]], s0: 0.5, s1: 12.5, floors: [3.53], depth: 1.3, rail: 'timber' },
      { on: [[152.84, 96.17], [158.02, 87.93]], s0: 0.5, s1: 9, floors: [3.53], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[146.94, 80.97], [141.76, 89.2]], s: 4.86, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[152.43, 88.78, 9.74]]
  },
  {
    // A chalet Lisa (two storeys) on the slope of the Föhrenweg under a grey saddle roof (eaves 2.8, ridge 4.8; batch 0 of
    // 11/1749/1008). No photograph shows it: cream render, a top storey of honey larch and timber balconies are guessed.
    id: 'w124794984', name: 'Lisa (Föhrenweg 8)',
    exclude: [{ x: 157.6, z: 64.1, r: 3 }],
    floor: -6.54, storey: 3.15, base: -7.59, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -0.24, colour: C.honeyLogs },
    parts: [
      { ring: [[165.24, 63.55], [154.49, 57.12], [149.92, 64.75], [160.67, 71.19]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [151.08, 4.85, 59.9, 152.37, 4.85, 60.67, 153.97, 2.78, 55.06],
        [153.97, 2.78, 55.06, 152.37, 4.85, 60.67, 167.29, 2.78, 63.04],
        [152.37, 4.85, 60.67, 163.11, 4.85, 67.1, 167.29, 2.78, 63.04],
        [167.29, 2.78, 63.04, 163.11, 4.85, 67.1, 164.4, 4.85, 67.87],
        [164.4, 4.85, 67.87, 163.11, 4.85, 67.1, 161.19, 2.78, 73.24],
        [161.19, 2.78, 73.24, 163.11, 4.85, 67.1, 147.86, 2.78, 65.27],
        [163.11, 4.85, 67.1, 152.37, 4.85, 60.67, 147.86, 2.78, 65.27],
        [152.37, 4.85, 60.67, 151.08, 4.85, 59.9, 147.86, 2.78, 65.27]
      ]
    }],
    outline: [[165.24, 63.55], [154.49, 57.12], [149.92, 64.75], [160.67, 71.19]],
    balconies: [
      { on: [[149.92, 64.75], [160.67, 71.19]], s0: 0.5, s1: 8.25, floors: [-3.39], depth: 1.3, rail: 'timber' },
      { on: [[149.92, 64.75], [160.67, 71.19]], s0: 0.5, s1: 12, floors: [-0.24], depth: 1.3, rail: 'timber' },
      { on: [[160.67, 71.19], [165.24, 63.55]], s0: 0.5, s1: 8.25, floors: [-0.24], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[154.49, 57.12], [149.92, 64.75]], s: 4.45, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[155.28, 63.46, 5.75]]
  },
  {
    // An old stable of 1900 in the meadow by the Mattastrasse under a grey saddle roof (eaves -9.4, ridge -7.0; batch 3 of
    // 11/1749/1011). No photograph shows it: dark boards over a rubble foot and a hay door are guessed.
    id: 'w124874491', name: 'the stable at Mattastrasse 23.2',
    exclude: [{ x: 168.9, z: -162.3, r: 3 }],
    floor: -16.92, storey: 2.65, base: -17.97, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -14.27, colour: C.barn },
    winUpTo: -14.27,
    parts: [
      { ring: [[172.81, -162.75], [172.09, -163.19], [173.68, -165.69], [169.7, -168.21], [164.03, -159.25], [168.72, -156.28]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [165.43, -7.02, -163.32, 166.27, -7.02, -162.79, 169.39, -9.36, -169.58],
        [175.06, -9.36, -166, 169.39, -9.36, -169.58, 173.47, -8.43, -163.5],
        [169.39, -9.36, -169.58, 166.27, -7.02, -162.79, 173.47, -8.43, -163.5],
        [166.27, -7.02, -162.79, 170.96, -7.02, -159.82, 173.47, -8.43, -163.5],
        [174.19, -8.43, -163.05, 173.47, -8.43, -163.5, 171.81, -7.02, -159.29],
        [173.47, -8.43, -163.5, 170.96, -7.02, -159.82, 171.81, -7.02, -159.29],
        [171.81, -7.02, -159.29, 170.96, -7.02, -159.82, 169.03, -8.63, -154.9],
        [170.96, -7.02, -159.82, 166.27, -7.02, -162.79, 169.03, -8.63, -154.9],
        [169.03, -8.63, -154.9, 166.27, -7.02, -162.79, 162.65, -8.63, -158.94],
        [166.27, -7.02, -162.79, 165.43, -7.02, -163.32, 162.65, -8.63, -158.94]
      ]
    }],
    outline: [[172.81, -162.75], [172.09, -163.19], [173.68, -165.69], [169.7, -168.21], [164.03, -159.25], [168.72, -156.28]],
    doors: [
      { on: [[168.72, -156.28], [172.81, -162.75]], s: 3.83, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[169.7, -168.21], [164.03, -159.25]], s: 5.3, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of 1953 (five storeys down the slope) below the Promenade under a dark saddle roof (eaves 2.9, ridge 6.7;
    // batches 3 of 11/1750/1014 and 18 of 11/1750/1015), the ground 3 m higher on its north. No photograph shows it: pale
    // pink render, green shutters and timber balconies are guessed.
    id: 'w117012284', name: 'the house at Promenade 96a',
    exclude: [{ x: 262, z: -592.8, r: 3 }, { x: 258.1, z: -598.1, r: 3 }],
    floor: -6.65, storey: 3.14, base: -7.7, colour: C.palePink, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[268.44, -597.29], [268.56, -588.51], [255.53, -588.33], [255.41, -597.12]], roof: 0 },
      { ring: [[260.76, -597.19], [260.74, -598.53], [255.4, -598.45], [255.41, -597.12]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [263.49, 6.02, -587.94, 263.48, 6.02, -588.44, 255.04, 2.94, -587.83],
        [255.04, 2.94, -587.83, 263.48, 6.02, -588.44, 255, 2.94, -591.16],
        [255.41, 3.12, -597.62, 254.91, 2.94, -597.61, 255.41, 3.12, -597.12],
        [254.91, 2.94, -597.61, 255, 2.94, -591.16, 255.41, 3.12, -597.12],
        [255.41, 3.12, -597.12, 255, 2.94, -591.16, 258.55, 4.26, -597.16],
        [255, 2.94, -591.16, 263.48, 6.02, -588.44, 258.55, 4.26, -597.16],
        [263.48, 6.02, -588.44, 263.36, 6.02, -597.22, 258.55, 4.26, -597.16],
        [258.55, 4.26, -597.66, 258.55, 4.26, -597.16, 263.35, 6.02, -597.72],
        [258.55, 4.26, -597.16, 263.36, 6.02, -597.22, 263.35, 6.02, -597.72],
        [263.35, 6.02, -597.72, 263.36, 6.02, -597.22, 268.93, 3.8, -597.8],
        [268.93, 3.8, -597.8, 263.36, 6.02, -597.22, 269.06, 3.8, -588.02],
        [263.36, 6.02, -597.22, 263.48, 6.02, -588.44, 269.06, 3.8, -588.02],
        [263.48, 6.02, -588.44, 263.49, 6.02, -587.94, 269.06, 3.8, -588.02]
      ]
    }, {
      skin: 'roof',
      tris: [
        [258.53, 6.65, -598.99, 258.54, 6.65, -598.49, 261.24, 5.47, -599.03],
        [261.26, 5.47, -597.2, 261.24, 5.47, -599.03, 260.76, 5.69, -597.19],
        [261.24, 5.47, -599.03, 258.54, 6.65, -598.49, 260.76, 5.69, -597.19],
        [258.54, 6.65, -598.49, 258.55, 6.65, -597.66, 260.76, 5.69, -597.19],
        [260.76, 5.69, -597.19, 258.55, 6.65, -597.66, 258.55, 6.65, -597.16],
        [258.55, 6.65, -597.16, 258.55, 6.65, -597.66, 255.41, 5.51, -597.11],
        [255.41, 5.51, -597.11, 258.55, 6.65, -597.66, 255.41, 5.51, -597.62],
        [258.55, 6.65, -597.66, 258.54, 6.65, -598.49, 255.41, 5.51, -597.62],
        [258.54, 6.65, -598.49, 258.53, 6.65, -598.99, 255.41, 5.51, -597.62],
        [254.91, 5.33, -597.61, 255.41, 5.51, -597.62, 254.89, 5.33, -598.95],
        [255.41, 5.51, -597.62, 258.53, 6.65, -598.99, 254.89, 5.33, -598.95]
      ]
    }],
    outline: [[255.53, -588.33], [268.56, -588.51], [268.44, -597.29], [260.76, -597.19], [260.74, -598.53], [255.4, -598.45]],
    balconies: [
      { on: [[255.53, -588.33], [268.56, -588.51]], s0: 0.5, s1: 12.5, floors: [-3.51, -0.37], depth: 1.2, rail: 'timber' },
      { on: [[255.53, -588.33], [268.56, -588.51]], s0: 6, s1: 9.75, floors: [2.77], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[268.56, -588.51], [268.44, -597.29]], s: 4.39, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[264.34, -591.38, 6.92]]
  },
  {
    // An office pavilion of 2024 (one storey) beside the AVIA by the Mattastrasse (OpenStreetMap's w1528681122), which the
    // survey has only as a footprint at the ground (batches 2 and 16 of 11/1750/1010): built on OpenStreetMap's outline,
    // its pale flat roof as in the aerial photograph. The Mapillary views of 2015 predate it; light grey render and dark
    // frames are guessed.
    id: 'w1528681122', name: 'the office pavilion at Mattastrasse 50d',
    exclude: [{ x: 276.1, z: -105.4, r: 3 }],
    floor: -14.86, storey: 3.3, base: -15.91, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[280.5, -103.5], [276.1, -99.3], [270, -105.5], [274.3, -109.6]], top: -10.65 }
    ],
    roofs: [],
    outline: [[280.5, -103.5], [276.1, -99.3], [270, -105.5], [274.3, -109.6]],
    cornice: { out: 0.25, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[274.3, -109.6], [270, -105.5]], s: 2.97, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house of 1900 on the Alteinstrasse under a flat roof with solar panels (top 5.4; batch 12 of 11/1750/1015). No
    // photograph shows it: greige render, green shutters and a dark eaves board are guessed.
    id: 'w117012273', name: 'the house at Alteinstrasse 4',
    exclude: [{ x: 322.2, z: -603.3, r: 3 }],
    floor: -5.95, storey: 3.1, base: -7, colour: C.greige, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[324.2, -608.64], [326.15, -610.9], [331.03, -606.68], [321.09, -595.21], [313.26, -601.99], [321.24, -611.2]], top: 5.41 }
    ],
    roofs: [],
    outline: [[324.2, -608.64], [326.15, -610.9], [331.03, -606.68], [321.09, -595.21], [313.26, -601.99], [321.24, -611.2]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[313.26, -601.99], [321.09, -595.21]], s0: 0.5, s1: 9.75, floors: [-2.85, 0.25], depth: 1.2, rail: 'metal' },
      { on: [[321.09, -595.21], [331.03, -606.68]], s0: 0.5, s1: 14.5, floors: [-2.85, 0.25], depth: 1.2, rail: 'metal' }
    ],
    doors: [
      { on: [[324.2, -608.64], [321.24, -611.2]], s: 1.96, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // Three houses of 1900 and 1961 in a row between the Casannastrasse and the Alteinstrasse under flat roofs (batch 6 of
    // 11/1750/1015 holds all three: one house here): Casannastrasse 2 (OpenStreetMap's w116881193, top 3.6) on the north,
    // Casannastrasse 4 (w784639665, 1.5) and the low Chesetta (w1528476310, -0.8) on the south. A Mapillary view from the
    // south-east shows the street, the houses behind trees. Cream, white and ochre render, green shutters and dark eaves
    // boards are guessed.
    id: 'w784639665', name: 'the houses at Casannastrasse 2 and 4 and Chesetta (Alteinstrasse 3)',
    exclude: [{ x: 344.3, z: -613, r: 3 }],
    floor: -6.85, storey: 3.3, base: -7.9, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w116881193', 'w1528476310'],
    parts: [
      { ring: [[347.15, -600.01], [355.42, -605.26], [352.09, -610.51], [343.82, -605.26]], top: -0.8, colour: C.ochre },
      { ring: [[344.47, -625.96], [349.32, -618.32], [338.04, -611.16], [333.19, -618.8]], top: 3.58, colour: C.cream },
      { ring: [[338.55, -611.48], [342.88, -604.66], [353.79, -611.59], [348.06, -620.63], [347.92, -620.53], [349.32, -618.32]], top: 1.46 }
    ],
    roofs: [],
    outline: [[333.19, -618.8], [338.04, -611.16], [338.55, -611.48], [342.88, -604.66], [343.82, -605.26], [347.15, -600.01], [355.42, -605.26], [352.09, -610.51], [353.79, -611.59], [348.06, -620.63], [347.92, -620.53], [344.47, -625.96]],
    cornice: { out: 0.4, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    doors: [
      { on: [[338.55, -611.48], [342.88, -604.66]], s: 4.04, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house of two storeys on the Hertistrasse by the railway under a red tiled hipped roof (eaves -8.7, ridge -6.2;
    // batch 2 of 11/1750/1013, which also holds the small annex OpenStreetMap has as w1528797227 on its west: one house
    // here); the red tiles are the aerial photograph's. The Mapillary views from the Hertistrasse show garages and the
    // neighbours, not this house: white render and green shutters are guessed.
    id: 'w124874501', name: 'the house at Hertistrasse 9',
    exclude: [{ x: 347.9, z: -459.1, r: 3 }],
    floor: -15.91, storey: 3.3, base: -16.96, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1528797227'],
    parts: [
      { ring: [[348.64, -462.39], [346.68, -464.61], [343.61, -461.9], [345.43, -459.84], [343.15, -457.83], [347.02, -453.44], [352.73, -458.48], [349, -462.71]], roof: 0 }
    ],
    roofs: [{
      skin: 'tiles',
      tris: [
        [351.64, -6.24, -461.23, 350.89, -6.24, -460.56, 354.15, -8.24, -458.39],
        [350.89, -6.24, -460.56, 345.18, -6.24, -455.53, 354.15, -8.24, -458.39],
        [354.15, -8.24, -458.39, 345.18, -6.24, -455.53, 346.94, -8.24, -452.03],
        [346.94, -8.24, -452.03, 345.18, -6.24, -455.53, 344.43, -6.24, -454.87],
        [344.43, -6.24, -454.87, 345.18, -6.24, -455.53, 341.74, -7.72, -457.92],
        [341.74, -7.72, -457.92, 345.18, -6.24, -455.53, 344.02, -7.72, -459.93],
        [345.18, -6.24, -455.53, 350.89, -6.24, -460.56, 344.02, -7.72, -459.93],
        [342.2, -8.71, -461.99, 344.02, -7.72, -459.93, 346.77, -8.71, -466.02],
        [346.77, -8.71, -466.02, 344.02, -7.72, -459.93, 348.73, -7.64, -463.8],
        [344.02, -7.72, -459.93, 350.89, -6.24, -460.56, 348.73, -7.64, -463.8],
        [350.89, -6.24, -460.56, 351.64, -6.24, -461.23, 348.73, -7.64, -463.8],
        [351.64, -6.24, -461.23, 349.09, -7.64, -464.12, 348.73, -7.64, -463.8]
      ]
    }],
    outline: [[348.64, -462.39], [346.68, -464.61], [343.61, -461.9], [345.43, -459.84], [343.15, -457.83], [347.02, -453.44], [352.73, -458.48], [349, -462.71]],
    balconies: [
      { on: [[343.15, -457.83], [347.02, -453.44]], s0: 0.5, s1: 5.25, floors: [-12.61], depth: 1.1, rail: 'timber' },
      { on: [[343.15, -457.83], [347.02, -453.44]], s0: 1.5, s1: 4, floors: [-9.31], depth: 1.1, rail: 'timber' },
      { on: [[347.02, -453.44], [352.73, -458.48]], s0: 0.5, s1: 7, floors: [-12.61], depth: 1.1, rail: 'timber' }
    ],
    doors: [
      { on: [[343.15, -457.83], [347.02, -453.44]], s: 2.93, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[348.52, -459.68, -5.34]]
  },
  {
    // The house Lisa on the Reginaweg under a flat roof (top 8.0; batch 13 of 11/1750/1015). Three Mapillary street views
    // of 2014 and 2015 from the Reginaweg to its north (camera at 370/-698, the house at 166° where they look 152–182°:
    // fairly sure) show its north wall: a tall beige render over a grey plinth, small windows without shutters, a dark
    // eaves line and a carved door; its other sides are guessed.
    id: 'w117012295', name: 'Lisa (Reginaweg 2)',
    exclude: [{ x: 378.7, z: -666.7, r: 3 }],
    floor: -3.36, storey: 3, base: -4.41, colour: C.beige, shutters: SHUTTERS.none, bay: 1, plinth: 0.9,
    parts: [
      { ring: [[370.58, -670.38], [373.32, -666.02], [372.78, -665.68], [377.81, -657.68], [386.67, -663.25], [378.9, -675.6]], top: 8 }
    ],
    roofs: [],
    outline: [[370.58, -670.38], [373.32, -666.02], [372.78, -665.68], [377.81, -657.68], [386.67, -663.25], [378.9, -675.6]],
    cornice: { out: 0.45, thick: 0.35, colour: [0.11, 0.06, 0.032] },
    doors: [
      { on: [[386.67, -663.25], [378.9, -675.6]], s: 7.3, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A children's play house of 2016 (one storey and its roof) by the Mattastrasse under a roof of a gentle pitch (eaves
    // -4.5, ridge -3.0; batch 4 of 11/1751/1011). No photograph shows it: larch boards and dark frames are guessed.
    id: 'w1159013593', name: 'the play house at Mattastrasse 58d',
    exclude: [{ x: 431.2, z: -184.6, r: 3 }],
    floor: -10.98, storey: 3.11, base: -12.03, colour: C.freshLarch, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    modern: true,
    parts: [
      { ring: [[438.31, -188.82], [429.58, -189.11], [423.96, -186.91], [426.67, -180], [430.9, -181.45], [438.02, -181.34]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [429.58, -4.34, -189.11, 425.31, -3.03, -183.46, 430.24, -3.03, -185.39],
        [425.31, -3.03, -183.46, 430.82, -4.34, -181.61, 430.24, -3.03, -185.39],
        [430.24, -3.03, -185.39, 430.82, -4.34, -181.61, 438.16, -3.03, -185.08],
        [438.16, -3.03, -185.08, 430.82, -4.34, -181.61, 438.5, -4.51, -180.82],
        [438.5, -4.51, -180.82, 430.82, -4.34, -181.61, 430.9, -4.51, -181.12],
        [430.9, -4.51, -181.12, 430.82, -4.34, -181.61, 426.39, -4.51, -179.35],
        [430.82, -4.34, -181.61, 425.31, -3.03, -183.46, 426.39, -4.51, -179.35],
        [426.39, -4.51, -179.35, 425.31, -3.03, -183.46, 424.84, -3.03, -183.28],
        [424.84, -3.03, -183.28, 425.31, -3.03, -183.46, 423.31, -4.51, -187.2],
        [425.31, -3.03, -183.46, 429.58, -4.34, -189.11, 423.31, -4.51, -187.2],
        [423.31, -4.51, -187.2, 429.58, -4.34, -189.11, 429.49, -4.51, -189.62],
        [429.49, -4.51, -189.62, 429.58, -4.34, -189.11, 438.83, -4.51, -189.3],
        [429.58, -4.34, -189.11, 430.24, -3.03, -185.39, 438.83, -4.51, -189.3],
        [430.24, -3.03, -185.39, 438.16, -3.03, -185.08, 438.83, -4.51, -189.3],
        [438.83, -4.51, -189.3, 438.16, -3.03, -185.08, 438.66, -3.03, -185.06],
        [438.16, -3.03, -185.08, 438.5, -4.51, -180.82, 438.66, -3.03, -185.06]
      ]
    }],
    outline: [[438.31, -188.82], [429.58, -189.11], [423.96, -186.91], [426.67, -180], [430.9, -181.45], [438.02, -181.34]],
    doors: [
      { on: [[429.58, -189.11], [423.96, -186.91]], s: 3.02, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // An annex of 2003 by the Mattastrasse under a roof of a gentle pitch (eaves -6.9, ridge -5.4; batch 7 of
    // 11/1751/1011). The Mapillary views from the west show the hotel behind it. White render and two garage doors are
    // guessed.
    id: 'w1159013592', name: 'the annex at Mattastrasse 60.1',
    exclude: [{ x: 447.2, z: -236.8, r: 3 }],
    floor: -12.44, storey: 2.65, base: -13.49, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -9.79,
    parts: [
      { ring: [[445.32, -231.18], [451.27, -233.46], [450.51, -235.44], [452.2, -236.08], [449.8, -242.34], [442.17, -239.42]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [443.36, -5.4, -236.3, 451, -5.4, -239.22, 441.85, -6.87, -239.57],
        [441.85, -6.87, -239.57, 451, -5.4, -239.22, 449.95, -6.86, -242.66],
        [449.95, -6.86, -242.66, 451, -5.4, -239.22, 451.23, -5.4, -239.31],
        [451.23, -5.4, -239.31, 451, -5.4, -239.22, 452.52, -6.32, -235.93],
        [452.52, -6.32, -235.93, 451, -5.4, -239.22, 450.84, -6.32, -235.3],
        [451, -5.4, -239.22, 443.36, -5.4, -236.3, 450.84, -6.32, -235.3],
        [451.59, -6.87, -233.31, 450.84, -6.32, -235.3, 445.17, -6.87, -230.86],
        [450.84, -6.32, -235.3, 443.36, -5.4, -236.3, 445.17, -6.87, -230.86],
        [445.17, -6.87, -230.86, 443.36, -5.4, -236.3, 443.13, -5.4, -236.21],
        [443.36, -5.4, -236.3, 441.85, -6.87, -239.57, 443.13, -5.4, -236.21]
      ]
    }],
    outline: [[445.32, -231.18], [451.27, -233.46], [450.51, -235.44], [452.2, -236.08], [449.8, -242.34], [442.17, -239.42]],
    doors: [
      { on: [[449.8, -242.34], [442.17, -239.42]], s: 2.04, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[449.8, -242.34], [442.17, -239.42]], s: 6.13, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A long low building without an address in the building register by the car park west of the Mattastrasse, which the
    // survey has only as its footprint (batches 0 and 1 of 11/1751/1014). Two Mapillary street views of 2014 from the
    // north-west (camera at 417/-625, the building at 126° where they look 146°: fairly sure) show a low yellow building
    // with a flat roof under a white coping and a grey garage door; one storey of pale yellow render with garage doors is
    // taken from them, the grey roof from the aerial photograph.
    id: 'w126895398', name: 'the garages by the Mattastrasse (w126895398)',
    exclude: [{ x: 451.4, z: -599.5, r: 3 }],
    floor: -13.45, storey: 3.3, base: -14.5, colour: C.paleYellow, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -10.15,
    parts: [
      { ring: [[457.63, -608.17], [461.67, -602.49], [445.18, -590.77], [441.14, -596.45]], top: -8.8 }
    ],
    roofs: [],
    outline: [[457.63, -608.17], [461.67, -602.49], [445.18, -590.77], [441.14, -596.45]],
    cornice: { out: 0.2, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    doors: [
      { on: [[441.14, -596.45], [445.18, -590.77]], s: 0.87, w: 1.14, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[441.14, -596.45], [445.18, -590.77]], s: 2.61, w: 1.14, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[441.14, -596.45], [445.18, -590.77]], s: 4.36, w: 1.14, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[441.14, -596.45], [445.18, -590.77]], s: 6.1, w: 1.14, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A long stable of 2009 in the meadow by the Mattastrasse under a red roof of a gentle pitch (eaves -4.0, ridge -2.1;
    // batches 1 and 0 of 11/1752/1013); the red roof is the aerial photograph's. No photograph shows it: boards over a
    // rendered foot and doors are guessed.
    id: 'w124874493', name: 'the stable at Mattastrasse 25.2',
    exclude: [{ x: 670.5, z: -412.3, r: 3 }, { x: 660.2, z: -421.9, r: 3 }],
    floor: -10.36, storey: 3.3, base: -11.41, colour: C.stoneGrey, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -7.06, colour: C.barn },
    winUpTo: -7.06,
    parts: [
      { ring: [[663.73, -422.84], [681.33, -405.92], [677.21, -401.64], [659.61, -418.55]], roof: 0 },
      { ring: [[665.07, -420.86], [665.29, -421.09], [659.21, -426.94], [655.01, -422.58], [661.09, -416.73], [661.64, -417.3], [660.32, -418.57], [663.75, -422.14]], roof: 1 }
    ],
    roofs: [{
      skin: 'tiles',
      tris: [
        [681.33, -2.96, -405.92, 663.73, -2.96, -422.84, 677.21, -2.15, -401.64],
        [677.21, -2.15, -401.64, 663.73, -2.96, -422.84, 659.61, -2.15, -418.55]
      ]
    }, {
      skin: 'tiles',
      tris: [
        [665.07, -3.98, -420.86, 665.29, -4.02, -421.09, 663.75, -3.97, -422.14],
        [661.64, -3.34, -417.3, 661.1, -3.34, -417.82, 661.09, -3.24, -416.73],
        [661.1, -3.34, -417.82, 660.32, -3.34, -418.57, 661.09, -3.24, -416.73],
        [661.09, -3.24, -416.73, 660.32, -3.34, -418.57, 655.01, -3.24, -422.58],
        [655.01, -3.24, -422.58, 660.32, -3.34, -418.57, 659.21, -4.02, -426.94],
        [660.32, -3.34, -418.57, 663.45, -3.92, -421.83, 659.21, -4.02, -426.94],
        [663.45, -3.92, -421.83, 663.75, -3.97, -422.14, 659.21, -4.02, -426.94],
        [663.75, -3.97, -422.14, 665.29, -4.02, -421.09, 659.21, -4.02, -426.94]
      ]
    }],
    outline: [[661.29, -416.94], [677.21, -401.64], [681.33, -405.92], [663.73, -422.84], [663.61, -422.71], [659.21, -426.94], [655.01, -422.58], [661.09, -416.73]],
    doors: [
      { on: [[677.21, -401.64], [681.33, -405.92]], s: 2.97, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[681.33, -405.92], [663.73, -422.84]], s: 12.21, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An old barn of 1900 by the Mattastrasse under a grey saddle roof (eaves -0.7, ridge 1.4; batch 2 of 11/1752/1013).
    // No photograph shows it: dark boards over a rubble foot and a hay door are guessed.
    id: 'w784442878', name: 'the barn at Mattastrasse 25.1',
    exclude: [{ x: 682.8, z: -411.8, r: 3 }],
    floor: -9.34, storey: 2.87, base: -10.39, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -6.47, colour: C.barn },
    winUpTo: -6.47,
    parts: [
      { ring: [[687.12, -414.17], [680.63, -416.19], [678.5, -409.36], [684.99, -407.34]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [685.48, -0.57, -406.4, 685.94, 1.4, -410.41, 677.56, -0.57, -408.87],
        [685.94, 1.4, -410.41, 679.46, 1.4, -412.44, 677.56, -0.57, -408.87],
        [677.56, -0.57, -408.87, 679.46, 1.4, -412.44, 678.75, 1.4, -412.66],
        [678.75, 1.4, -412.66, 679.46, 1.4, -412.44, 680.14, -0.69, -417.13],
        [680.14, -0.69, -417.13, 679.46, 1.4, -412.44, 688.06, -0.69, -414.66],
        [679.46, 1.4, -412.44, 685.94, 1.4, -410.41, 688.06, -0.69, -414.66],
        [688.06, -0.69, -414.66, 685.94, 1.4, -410.41, 686.66, 1.4, -410.19],
        [685.94, 1.4, -410.41, 685.48, -0.57, -406.4, 686.66, 1.4, -410.19]
      ]
    }],
    outline: [[687.12, -414.17], [680.63, -416.19], [678.5, -409.36], [684.99, -407.34]],
    doors: [
      { on: [[684.99, -407.34], [687.12, -414.17]], s: 3.58, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A long stable of 2003 by the Mattastrasse with a wing on its east under a brown roof of a gentle pitch (eaves -3.2,
    // ridge -2.0; batch 0 of 11/1752/1012). No photograph shows it: boards over a rendered foot and doors are guessed.
    id: 'w784442877', name: 'the stable at Mattastrasse 25.3',
    exclude: [{ x: 694.7, z: -388.7, r: 3 }],
    floor: -9.22, storey: 2.85, base: -10.27, colour: C.stoneGrey, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -6.37, colour: C.barn },
    winUpTo: -6.37,
    parts: [
      { ring: [[684.89, -400.6], [690.16, -403.43], [692.91, -398.29], [696.2, -400.05], [699.2, -394.47], [695.86, -392.68], [704.4, -376.76], [699.18, -373.97]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [704.4, -2.7, -376.76, 695.86, -2.7, -392.68, 699.18, -1.98, -373.97],
        [699.18, -1.98, -373.97, 695.86, -2.7, -392.68, 684.89, -1.98, -400.6],
        [690.16, -2.7, -403.43, 684.89, -1.98, -400.6, 692.91, -2.7, -398.29],
        [684.89, -1.98, -400.6, 695.86, -2.7, -392.68, 692.91, -2.7, -398.29],
        [695.86, -2.7, -392.68, 699.2, -3.16, -394.47, 692.91, -2.7, -398.29],
        [692.91, -2.7, -398.29, 699.2, -3.16, -394.47, 696.2, -3.16, -400.05]
      ]
    }],
    outline: [[684.89, -400.6], [690.16, -403.43], [692.91, -398.29], [696.2, -400.05], [699.2, -394.47], [695.86, -392.68], [704.4, -376.76], [699.18, -373.97]],
    doors: [
      { on: [[699.2, -394.47], [696.2, -400.05]], s: 3.17, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[684.89, -400.6], [699.18, -373.97]], s: 7.56, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[684.89, -400.6], [699.18, -373.97]], s: 22.67, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A garage east of Heimstrasse 8 that OpenStreetMap lacks under a roof of a gentle pitch (batch 1 of 11/1749/1011): it
    // stood as a blank box. No photograph shows it: white render and a garage door are guessed.
    id: null, name: 'the garage by Heimstrasse 8',
    exclude: [{ x: 75, z: -228.5, r: 3 }],
    floor: -19.94, storey: 2.95, base: -20.99, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -16.99,
    parts: [
      { ring: [[77.15, -224.75], [79.14, -229.67], [72.75, -232.25], [70.76, -227.34]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [77.15, -12.96, -224.75, 79.14, -13.69, -229.67, 70.76, -12.96, -227.34],
        [70.76, -12.96, -227.34, 79.14, -13.69, -229.67, 72.75, -13.69, -232.25]
      ]
    }],
    outline: [[77.15, -224.75], [79.14, -229.67], [72.75, -232.25], [70.76, -227.34]],
    doors: [
      { on: [[72.75, -232.25], [70.76, -227.34]], s: 2.65, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A small shed east of Heimstrasse 12 that OpenStreetMap lacks (batch 2 of 11/1749/1011): it stood as a blank box. No
    // photograph shows it: white render and a door are guessed.
    id: null, name: 'the shed by Heimstrasse 12',
    exclude: [{ x: 112.7, z: -256.5, r: 3 }],
    floor: -18.7, storey: 2.65, base: -19.75, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -16.05,
    parts: [
      { ring: [[115.34, -255.25], [112.87, -259.46], [109.92, -257.73], [112.39, -253.52]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [111.42, -12.78, -258.61, 113.89, -12.78, -254.39, 116.02, -13.94, -255.07],
        [116.02, -13.94, -255.07, 113.89, -12.78, -254.39, 114.14, -12.78, -253.96],
        [114.14, -12.78, -253.96, 113.89, -12.78, -254.39, 112.21, -13.94, -252.83],
        [113.89, -12.78, -254.39, 111.42, -12.78, -258.61, 112.21, -13.94, -252.83],
        [112.21, -13.94, -252.83, 111.42, -12.78, -258.61, 109.24, -13.94, -257.91],
        [109.24, -13.94, -257.91, 111.42, -12.78, -258.61, 111.16, -12.78, -259.04],
        [111.16, -12.78, -259.04, 111.42, -12.78, -258.61, 113.05, -13.94, -260.14],
        [111.42, -12.78, -258.61, 116.02, -13.94, -255.07, 113.05, -13.94, -260.14]
      ]
    }],
    outline: [[115.34, -255.25], [112.87, -259.46], [109.92, -257.73], [112.39, -253.52]],
    doors: [
      { on: [[115.34, -255.25], [112.87, -259.46]], s: 2.44, w: 1.4, colour: [0.2, 0.1, 0.05], garage: true }
    ]
  },
  {
    // A garage east of the double house at Heimstrasse 9 and 11 that OpenStreetMap lacks (batch 5 of 11/1749/1012): it
    // stood as a blank box. No photograph shows it: white render and a garage door are guessed.
    id: null, name: 'the garage by Heimstrasse 9',
    exclude: [{ x: 149.9, z: -288.1, r: 3 }],
    floor: -18.5, storey: 2.65, base: -19.55, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -15.85,
    parts: [
      { ring: [[153.21, -288.51], [149.22, -291.38], [146.55, -287.66], [150.54, -284.8]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [146.2, -13.46, -287.6, 147.72, -12.42, -289.28, 147.52, -12.42, -289.43],
        [147.52, -12.42, -289.43, 147.72, -12.42, -289.28, 149.17, -13.46, -291.73],
        [147.72, -12.42, -289.28, 151.71, -12.42, -286.42, 149.17, -13.46, -291.73],
        [149.17, -13.46, -291.73, 151.71, -12.42, -286.42, 153.56, -13.46, -288.57],
        [153.56, -13.46, -288.57, 151.71, -12.42, -286.42, 151.91, -12.42, -286.27],
        [151.91, -12.42, -286.27, 151.71, -12.42, -286.42, 150.6, -13.46, -284.45],
        [151.71, -12.42, -286.42, 147.72, -12.42, -289.28, 150.6, -13.46, -284.45],
        [147.72, -12.42, -289.28, 146.2, -13.46, -287.6, 150.6, -13.46, -284.45]
      ]
    }],
    outline: [[153.21, -288.51], [149.22, -291.38], [146.55, -287.66], [150.54, -284.8]],
    doors: [
      { on: [[146.55, -287.66], [150.54, -284.8]], s: 2.45, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A garage west of Talgrund (OpenStreetMap's w1529540822, under 50 m² and in no other module; batch 6 of
    // 11/1748/1012): it stood as a blank box. No photograph shows it: white render and a garage door are guessed.
    id: 'w1529540822', name: 'the garage by Talgrund (w1529540822)',
    exclude: [{ x: -23.7, z: -351.5, r: 3 }],
    floor: -19.35, storey: 2.65, base: -20.4, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -16.7,
    parts: [
      { ring: [[-24.19, -346.83], [-28.3, -350.74], [-23.22, -356.08], [-19.11, -352.16]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-28.3, -13.7, -350.74, -24.19, -13.88, -346.83, -23.22, -13.7, -356.08],
        [-23.22, -13.7, -356.08, -24.19, -13.88, -346.83, -19.11, -13.88, -352.16]
      ]
    }],
    outline: [[-24.19, -346.83], [-28.3, -350.74], [-23.22, -356.08], [-19.11, -352.16]],
    doors: [
      { on: [[-19.11, -352.16], [-23.22, -356.08]], s: 2.84, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A small shed east of Delizia (OpenStreetMap's w1529534145, under 50 m² and in no other module; batch 4 of
    // 11/1748/1012): it stood as a blank box. No photograph shows it: white render and a plank door are guessed.
    id: 'w1529534145', name: 'the shed by Delizia (w1529534145)',
    exclude: [{ x: -35.6, z: -291.1, r: 3 }],
    floor: -19.3, storey: 2.65, base: -20.35, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -16.65,
    parts: [
      { ring: [[-36.1, -288.92], [-33.47, -290.5], [-35.1, -293.2], [-37.72, -291.63]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-38.06, -13.75, -291.71, -36.18, -14.58, -288.58, -35.01, -13.75, -293.55],
        [-35.01, -13.75, -293.55, -36.18, -14.58, -288.58, -33.13, -14.58, -290.42]
      ]
    }],
    outline: [[-36.1, -288.92], [-33.47, -290.5], [-35.1, -293.2], [-37.72, -291.63]],
    doors: [
      { on: [[-35.1, -293.2], [-37.72, -291.63]], s: 1.53, w: 1.2, colour: [0.2, 0.1, 0.05], garage: true }
    ]
  },
  {
    // A garage north of the double house at Heimstrasse 10 and 12 (OpenStreetMap's w1528797220, under 50 m² and in no
    // other module; batch 4 of 11/1749/1011): it stood as a blank box. No photograph shows it: white render and a garage
    // door are guessed.
    id: 'w1528797220', name: 'the garage by Heimstrasse 10 (w1528797220)',
    exclude: [{ x: 92.8, z: -262.2, r: 3 }],
    floor: -19.05, storey: 2.65, base: -20.1, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -16.4,
    parts: [
      { ring: [[94.66, -260], [95.53, -262.75], [90.84, -264.24], [89.96, -261.49]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [92.47, -12.62, -260.7, 93.34, -12.62, -263.45, 90.35, -13.63, -265.18],
        [90.35, -13.63, -265.18, 93.34, -12.62, -263.45, 93.56, -12.62, -264.16],
        [93.56, -12.62, -264.16, 93.34, -12.62, -263.45, 96.47, -13.63, -263.24],
        [96.47, -13.63, -263.24, 93.34, -12.62, -263.45, 95.14, -13.63, -259.06],
        [93.34, -12.62, -263.45, 92.47, -12.62, -260.7, 95.14, -13.63, -259.06],
        [95.14, -13.63, -259.06, 92.47, -12.62, -260.7, 92.24, -12.62, -259.98],
        [92.24, -12.62, -259.98, 92.47, -12.62, -260.7, 89.02, -13.63, -261],
        [92.47, -12.62, -260.7, 90.35, -13.63, -265.18, 89.02, -13.63, -261]
      ]
    }],
    outline: [[94.66, -260], [95.53, -262.75], [90.84, -264.24], [89.96, -261.49]],
    doors: [
      { on: [[95.53, -262.75], [90.84, -264.24]], s: 2.46, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A garage west of Heimstrasse 11.1 (OpenStreetMap's w1528797223, under 50 m² and in no other module; batch 13 of
    // 11/1749/1012): it stood as a blank box. No photograph shows it: white render and a garage door are guessed.
    id: 'w1528797223', name: 'the garage by Heimstrasse 11 (w1528797223)',
    exclude: [{ x: 128.4, z: -305.8, r: 3 }],
    floor: -18.53, storey: 3.3, base: -19.58, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -15.23,
    parts: [
      { ring: [[129.22, -302.6], [130.76, -307.92], [127.53, -308.86], [125.99, -303.54]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [125.68, -14.03, -303.36, 127.63, -13.01, -303.06, 127.36, -14.03, -309.16],
        [127.63, -13.01, -303.06, 129.17, -13.01, -308.38, 127.36, -14.03, -309.16],
        [127.36, -14.03, -309.16, 129.17, -13.01, -308.38, 129.24, -13.01, -308.62],
        [129.24, -13.01, -308.62, 129.17, -13.01, -308.38, 131.07, -13.99, -308.09],
        [129.17, -13.01, -308.38, 127.63, -13.01, -303.06, 131.07, -13.99, -308.09],
        [131.07, -13.99, -308.09, 127.63, -13.01, -303.06, 129.39, -13.99, -302.29],
        [129.39, -13.99, -302.29, 127.63, -13.01, -303.06, 127.56, -13.01, -302.82],
        [127.63, -13.01, -303.06, 125.68, -14.03, -303.36, 127.56, -13.01, -302.82]
      ]
    }],
    outline: [[129.22, -302.6], [130.76, -307.92], [127.53, -308.86], [125.99, -303.54]],
    doors: [
      { on: [[130.76, -307.92], [127.53, -308.86]], s: 1.68, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A small shed north of Heimstrasse 7 (OpenStreetMap's w1528797222, under 50 m² and in no other module; batch 11 of
    // 11/1749/1012): it stood as a blank box. No photograph shows it: white render and a plank door are guessed.
    id: 'w1528797222', name: 'the shed by Heimstrasse 7 (w1528797222)',
    exclude: [{ x: 116, z: -306.2, r: 3 }],
    floor: -18.48, storey: 2.65, base: -19.53, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -15.83,
    parts: [
      { ring: [[117.64, -304.06], [118.58, -306.62], [114.31, -308.18], [113.37, -305.61]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [112.41, -12.73, -305.17, 118.09, -12.73, -303.09, 113.86, -13.76, -309.14],
        [113.86, -13.76, -309.14, 118.09, -12.73, -303.09, 119.54, -13.76, -307.07]
      ]
    }],
    outline: [[117.64, -304.06], [118.58, -306.62], [114.31, -308.18], [113.37, -305.61]],
    doors: [
      { on: [[118.58, -306.62], [114.31, -308.18]], s: 2.27, w: 1.2, colour: [0.2, 0.1, 0.05], garage: true }
    ]
  }
];
lowerHouses('foehrenweg', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

/**
 * The buildings the survey has under today's ground (the terrain model runs over them): their batches taken out, their
 * OpenStreetMap footprints given no walls (js/landmarks.js), nothing drawn; none here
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
 * OpenStreetMap does not have (js/foehrenweg.js gives it colliders of its own)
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
export const VIEWS = { heimstrasse: [60, -15, -275, 118, -15, -292], foehrenweg: [95, -13, 25, 140, -3, 80], talstrasse: [-72, -16.5, -300, -15, -12, -338], casanna: [300, -4, -575, 345, -1, -612] };

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
