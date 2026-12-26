// The farms, huts and houses on the slopes south and west of Davos Platz (js/clavadeleralp.js), grouped by hamlet: the
// alpine hut and stable of the Lochalp and the shepherds' hut of the Podestatenalp, the huts and the Walser house of the
// Grüenialp, the Villa Guarda, the Chalet Schatzalp and their neighbours by the Berghotel Schatzalp with the stables along
// the Strelaalpstrasse, the house Spinnelen and the stables of the Clavadelerstrasse and the Bolgen, the farm by the lower
// Clavadeleralpstrasse (a big stable, a house with its stable, a hut), the huts and stables of the Ischalp by the Jschalp,
// the Clavadeler Alp with its stable, the Restaurant Fuxägufer on the Ischmäder, the farm at Mattastrasse 64 by
// the golf course with the Golf Club's restaurant house, and the stable of 1758 at Dischmastrasse 46: forty buildings by hand
// in one module (and three the survey has under today's ground), each its surveyed volumes, its roofs and its look. Two are
// left to the streamed tiles: the Schatzalpbahn's top station (Bobbahnstrasse 21, w117012176), whose funicular hall
// js/bergbahnen.js carves through them, and the Usser Isch-Express' valley station by the Clavadeler Alp (w328492022), in
// which js/bergbahnen.js draws the chairlift's terminal: a station open to the chairs belongs with the lifts, not with
// these closed houses. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
// Photographs: Mapillary has no street view of any of these buildings. Web searches for the named ones found the Villa Guarda
// and the Chalet Schatzalp (the Berghotel Schatzalp's own photographs), the Restaurant Fuxägufer, the Golf Club's clubhouse
// and the Clavadeler Alp's restaurant; for Spinnelen, the Ischalp's and the Grüenialp's huts they found other
// houses or nothing. The rest: Walser houses (a whitewashed stone ground floor under dark weathered logs), alpine huts of
// silver-grey logs on whitewashed feet, stables and barns of dark boards on rubble feet, all built in that style; each
// building's note says what is guessed.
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
    // An alpine hut of 1900 at Lochalpstrasse 4 (one storey in the register, on a slope that drops 4 m along it) under a
    // saddle roof (ridge 456.6, eaves 454.5; batch 0 of 11/1732/1011, 124 m²). Mapillary has no photograph of it and the
    // web search found none: a whitewashed stone foot under silver-grey logs, a grey slab roof, brown shutters are guessed
    // after the alps of the Lochalp above the Schatzalp (about 2000 m).
    id: 'w796809689', name: 'the alpine hut at Lochalpstrasse 4',
    exclude: [{ x: -2652.3, z: -146.5, r: 3 }],
    floor: 444.32, storey: 3.25, base: 443.27, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 450.82, colour: C.greyLogs },
    parts: [
      { ring: [[-2659.57, -141.13], [-2654.22, -138.01], [-2652.23, -141.25], [-2650.13, -140.02], [-2645.04, -148.75], [-2647.12, -149.96], [-2646.19, -151.65], [-2651.59, -154.8]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2649.2, 456.63, -153.4, -2657.17, 456.63, -139.73, -2652.06, 455.14, -140.57],
        [-2652.06, 455.14, -140.57, -2657.17, 456.63, -139.73, -2654.05, 455.17, -137.33],
        [-2654.05, 455.17, -137.33, -2657.17, 456.63, -139.73, -2657.43, 456.63, -139.3],
        [-2657.43, 456.63, -139.3, -2657.17, 456.63, -139.73, -2660.26, 454.52, -140.95],
        [-2657.17, 456.63, -139.73, -2649.2, 456.63, -153.4, -2660.26, 454.52, -140.95],
        [-2660.26, 454.52, -140.95, -2649.2, 456.63, -153.4, -2651.77, 454.52, -155.49],
        [-2651.77, 454.52, -155.49, -2649.2, 456.63, -153.4, -2648.94, 456.63, -153.83],
        [-2648.94, 456.63, -153.83, -2649.2, 456.63, -153.4, -2645.52, 455.15, -151.83],
        [-2645.52, 455.15, -151.83, -2649.2, 456.63, -153.4, -2646.45, 455.13, -150.15],
        [-2649.2, 456.63, -153.4, -2652.06, 455.14, -140.57, -2646.45, 455.13, -150.15],
        [-2644.35, 454.23, -148.93, -2646.45, 455.13, -150.15, -2649.95, 454.23, -139.34],
        [-2646.45, 455.13, -150.15, -2652.06, 455.14, -140.57, -2649.95, 454.23, -139.34]
      ]
    }],
    outline: [[-2659.57, -141.13], [-2654.22, -138.01], [-2652.23, -141.25], [-2650.13, -140.02], [-2645.04, -148.75], [-2647.12, -149.96], [-2646.19, -151.65], [-2651.59, -154.8]],
    doors: [
      { on: [[-2654.22, -138.01], [-2652.23, -141.25]], s: 1.9, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2653.68, -143.93, 457.53]]
  },
  {
    // The stable of the same alp (Lochalpstrasse 4, 1900) under a saddle roof (ridge 453.4; batch 1 of 11/1732/1011, 67
    // m²). Mapillary has no photograph of it and the web search found none: a rubble foot with small windows under
    // silver-grey boards and a hay door are guessed.
    id: 'w1528447720', name: 'the stable at Lochalpstrasse 4',
    exclude: [{ x: -2641.1, z: -152.7, r: 3 }],
    floor: 442.9, storey: 2.69, base: 441.85, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 445.59, colour: C.greyLogs },
    winUpTo: 445.59,
    parts: [
      { ring: [[-2646.24, -151.56], [-2638.84, -147.24], [-2635.39, -153.16], [-2643.79, -158.07], [-2647.2, -152.24]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2645.85, 453.35, -155.52, -2645.42, 453.35, -155.27, -2643.97, 451.07, -158.75],
        [-2645.42, 453.35, -155.27, -2637.02, 453.35, -150.37, -2643.97, 451.07, -158.75],
        [-2643.97, 451.07, -158.75, -2637.02, 453.35, -150.37, -2634.7, 451.07, -153.34],
        [-2634.7, 451.07, -153.34, -2637.02, 453.35, -150.37, -2636.58, 453.35, -150.11],
        [-2636.58, 453.35, -150.11, -2637.02, 453.35, -150.37, -2638.66, 451.07, -146.55],
        [-2646.48, 451.07, -151.12, -2638.66, 451.07, -146.55, -2646.24, 451.34, -151.56],
        [-2646.24, 451.34, -151.56, -2638.66, 451.07, -146.55, -2646.19, 451.4, -151.65],
        [-2638.66, 451.07, -146.55, -2637.02, 453.35, -150.37, -2646.19, 451.4, -151.65],
        [-2637.02, 453.35, -150.37, -2645.42, 453.35, -155.27, -2646.19, 451.4, -151.65],
        [-2646.19, 451.4, -151.65, -2645.42, 453.35, -155.27, -2647.2, 451.4, -152.24],
        [-2645.42, 453.35, -155.27, -2645.85, 453.35, -155.52, -2647.2, 451.4, -152.24],
        [-2645.85, 453.35, -155.52, -2647.63, 451.4, -152.49, -2647.2, 451.4, -152.24]
      ]
    }],
    outline: [[-2646.24, -151.56], [-2638.84, -147.24], [-2635.39, -153.16], [-2643.79, -158.07], [-2647.2, -152.24]],
    doors: [
      { on: [[-2638.84, -147.24], [-2635.39, -153.16]], s: 3.43, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2635.39, -153.16], [-2643.79, -158.07]], s: 4.86, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A hut of 1954 at Grüenialpweg 7 (one storey and an attic) under a saddle roof (ridge 365.1; batch 0 of 11/1736/1004,
    // 80 m²). Mapillary has no photograph of it and the web search found none: a whitewashed foot under silver-grey logs
    // and green shutters are guessed after the alps of the Grüenialp on the slope west of Davos Platz (about 1900 m).
    id: 'w117138676', name: 'the hut at Grüenialpweg 7',
    exclude: [{ x: -2001.4, z: 569.1, r: 3 }],
    floor: 356.43, storey: 2.65, base: 355.38, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 359.08, colour: C.greyLogs },
    parts: [
      { ring: [[-1997.46, 563.87], [-2003.13, 563.44], [-2003.06, 562.54], [-2004.4, 562.43], [-2005.33, 574.13], [-2000.8, 574.46], [-2000.9, 575.72], [-1998.42, 575.92]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1998.05, 362.88, 571.26, -1997.73, 365.1, 567.24, -2005.06, 362.88, 570.7],
        [-1997.73, 365.1, 567.24, -2004.74, 365.1, 566.68, -2005.06, 362.88, 570.7],
        [-2005.06, 362.88, 570.7, -2004.74, 365.1, 566.68, -2005.81, 362.88, 570.64],
        [-2005.81, 362.88, 570.64, -2004.74, 365.1, 566.68, -2005.49, 365.1, 566.62],
        [-2005.49, 365.1, 566.62, -2004.74, 365.1, 566.68, -2005.09, 362.63, 561.62],
        [-2002.25, 362.63, 561.85, -2005.09, 362.63, 561.62, -2002.32, 363.08, 562.75],
        [-2005.09, 362.63, 561.62, -2004.74, 365.1, 566.68, -2002.32, 363.08, 562.75],
        [-2004.74, 365.1, 566.68, -1997.73, 365.1, 567.24, -2002.32, 363.08, 562.75],
        [-2002.32, 363.08, 562.75, -1997.73, 365.1, 567.24, -1996.66, 363.06, 563.17],
        [-1996.66, 363.06, 563.17, -1997.73, 365.1, 567.24, -1996.98, 365.1, 567.3],
        [-1997.73, 365.1, 567.24, -1998.05, 362.88, 571.26, -1996.98, 365.1, 567.3],
        [-1996.98, 365.1, 567.3, -1998.05, 362.88, 571.26, -1997.3, 362.88, 571.32],
        [-1997.3, 362.88, 571.32, -1998.05, 362.88, 571.26, -1997.73, 361.53, 576.72],
        [-2001.71, 361.53, 576.41, -1997.73, 361.53, 576.72, -2001.61, 361.84, 575.16],
        [-1997.73, 361.53, 576.72, -1998.05, 362.88, 571.26, -2001.61, 361.84, 575.16],
        [-1998.05, 362.88, 571.26, -2005.06, 362.88, 570.7, -2001.61, 361.84, 575.16],
        [-2001.61, 361.84, 575.16, -2005.06, 362.88, 570.7, -2006.14, 361.84, 574.82],
        [-2005.06, 362.88, 570.7, -2005.81, 362.88, 570.64, -2006.14, 361.84, 574.82]
      ]
    }],
    outline: [[-1997.46, 563.87], [-2003.13, 563.44], [-2003.06, 562.54], [-2004.4, 562.43], [-2005.33, 574.13], [-2000.8, 574.46], [-2000.9, 575.72], [-1998.42, 575.92]],
    doors: [
      { on: [[-1998.42, 575.92], [-1997.46, 563.87]], s: 6.04, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2002.58, 567.76, 366]]
  },
  {
    // A house (Wohnhaus) of 1920 at Grüenialpweg 8 (one storey and an attic in the register) under two saddle roofs
    // (ridges 367.0 and 363.8; batches 1 and 0 of 11/1736/1005), its narrower west part higher. Mapillary has no
    // photograph of it and the web search found none: a Walser house is guessed: a white ground floor under dark logs,
    // green shutters, a carved balcony to the south.
    id: 'w117138663', name: 'the house at Grüenialpweg 8',
    exclude: [{ x: -2002.6, z: 517.8, r: 3 }, { x: -1998, z: 518.3, r: 3 }],
    floor: 354.96, storey: 3.3, base: 353.91, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 358.26, colour: C.logs },
    parts: [
      { ring: [[-2001, 522.63], [-2004.86, 522.38], [-2004.25, 513.15], [-2000.39, 513.4]], roof: 0 },
      { ring: [[-2000.95, 521.94], [-1999.99, 522.02], [-2000.04, 522.77], [-1994.21, 523.16], [-1993.59, 513.73], [-1998.99, 513.38], [-1999.04, 514.17], [-2000.44, 514.11]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2005.55, 367.01, 517.68, -2004.55, 367.01, 517.75, -2005.18, 365.14, 512.09],
        [-2005.18, 365.14, 512.09, -2004.55, 367.01, 517.75, -1999.33, 365.14, 512.47],
        [-2004.55, 367.01, 517.75, -2000.69, 367.01, 518, -1999.33, 365.14, 512.47],
        [-1999.33, 365.14, 512.47, -2000.69, 367.01, 518, -1999.7, 367.01, 518.07],
        [-1999.7, 367.01, 518.07, -2000.69, 367.01, 518, -2000.07, 365.09, 523.7],
        [-2000.07, 365.09, 523.7, -2000.69, 367.01, 518, -2005.92, 365.09, 523.31],
        [-2000.69, 367.01, 518, -2004.55, 367.01, 517.75, -2005.92, 365.09, 523.31],
        [-2004.55, 367.01, 517.75, -2005.55, 367.01, 517.68, -2005.92, 365.09, 523.31]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-1992.53, 361.72, 512.8, -1993.91, 363.8, 518.56, -1992.91, 363.8, 518.63],
        [-1992.91, 363.8, 518.63, -1993.91, 363.8, 518.56, -1993.28, 361.73, 524.22],
        [-2001.1, 361.73, 523.71, -1993.28, 361.73, 524.22, -2001.05, 362.01, 522.93],
        [-2003.49, 362.03, 522.73, -2001.05, 362.01, 522.93, -2003.48, 362.13, 522.47],
        [-2003.48, 362.13, 522.47, -2001.05, 362.01, 522.93, -2001, 362.13, 522.64],
        [-2001.05, 362.01, 522.93, -1993.28, 361.73, 524.22, -2001, 362.13, 522.64],
        [-2001, 362.13, 522.64, -1993.28, 361.73, 524.22, -2000.95, 362.38, 521.94],
        [-1993.28, 361.73, 524.22, -1993.91, 363.8, 518.56, -2000.95, 362.38, 521.94],
        [-2000.95, 362.38, 521.94, -1993.91, 363.8, 518.56, -2000.7, 363.8, 518.11],
        [-2000.7, 363.8, 518.11, -1993.91, 363.8, 518.56, -2000.44, 362.37, 514.11],
        [-2002.87, 362.12, 513.24, -2000.39, 362.12, 513.4, -2002.85, 362.03, 513],
        [-2002.85, 362.03, 513, -2000.39, 362.12, 513.4, -1999.97, 362.01, 513.13],
        [-2000.39, 362.12, 513.4, -2000.44, 362.37, 514.11, -1999.97, 362.01, 513.13],
        [-2000.44, 362.37, 514.11, -1993.91, 363.8, 518.56, -1999.97, 362.01, 513.13],
        [-1993.91, 363.8, 518.56, -1992.53, 361.72, 512.8, -1999.97, 362.01, 513.13],
        [-1992.53, 361.72, 512.8, -1999.92, 361.72, 512.31, -1999.97, 362.01, 513.13]
      ]
    }],
    outline: [[-2000.95, 521.94], [-1999.99, 522.02], [-2000.04, 522.77], [-1994.21, 523.16], [-1993.59, 513.73], [-1998.99, 513.38], [-1999.04, 514.17], [-2000.44, 514.11], [-2000.39, 513.4], [-2004.25, 513.15], [-2004.86, 522.38], [-2001, 522.63]],
    balconies: [
      { on: [[-2000.04, 522.77], [-1994.21, 523.16]], s0: 0.5, s1: 5.25, floors: [358.26], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-1994.21, 523.16], [-1993.59, 513.73]], s: 4.73, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1995.58, 517.55, 364.7]]
  },
  {
    // An alpine hut (Alphütte) of 1950 at Grüenialpweg 10 (two storeys) under a saddle roof (ridge 351.8; batch 0 of
    // 11/1736/1006, 63 m²). The web search for the alp found nothing of it; a whitewashed ground floor under silver-grey
    // logs, brown shutters and a timber balcony to the south are guessed.
    id: 'w117138683', name: 'the Alphütte at Grüenialpweg 10',
    exclude: [{ x: -1977.9, z: 424.1, r: 3 }],
    floor: 343.24, storey: 3.3, base: 342.19, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 346.54, colour: C.greyLogs },
    parts: [
      { ring: [[-1980.51, 429.25], [-1973.16, 427.25], [-1975.42, 419], [-1982.64, 421.44]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1973.06, 351.77, 423.83, -1974.03, 351.77, 424.09, -1971.94, 350.16, 427.95],
        [-1971.94, 350.16, 427.95, -1974.03, 351.77, 424.09, -1981.21, 350.16, 430.48],
        [-1974.03, 351.77, 424.09, -1981.37, 351.77, 426.1, -1981.21, 350.16, 430.48],
        [-1981.21, 350.16, 430.48, -1981.37, 351.77, 426.1, -1982.34, 351.77, 426.36],
        [-1982.34, 351.77, 426.36, -1981.37, 351.77, 426.1, -1983.86, 350.08, 420.8],
        [-1981.37, 351.77, 426.1, -1974.03, 351.77, 424.09, -1983.86, 350.08, 420.8],
        [-1983.86, 350.08, 420.8, -1974.03, 351.77, 424.09, -1974.73, 349.92, 417.72],
        [-1974.03, 351.77, 424.09, -1973.06, 351.77, 423.83, -1974.73, 349.92, 417.72]
      ]
    }],
    outline: [[-1980.51, 429.25], [-1973.16, 427.25], [-1975.42, 419], [-1982.64, 421.44]],
    balconies: [
      { on: [[-1980.51, 429.25], [-1973.16, 427.25]], s0: 2.25, s1: 7, floors: [346.54], depth: 1.1, rail: 'timber' }
    ],
    doors: [
      { on: [[-1980.51, 429.25], [-1973.16, 427.25]], s: 3.81, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1976.54, 423.85, 352.67]]
  },
  {
    // The shepherds' hut (Hirtenhütte) of 1900 at Podestatenalpweg 5 (one storey), set into the slope under a roof of one
    // gentle pitch (434.2 to 433.2; batch 0 of 11/1737/1013, 133 m²). Mapillary has no photograph of it and the web search
    // found none: a whitewashed stone foot under silver-grey logs is guessed after the alps of the Lochalp above the
    // Schatzalp (about 2000 m).
    id: 'w260996479', name: 'the shepherds\' hut at Podestatenalpweg 5',
    exclude: [{ x: -1814.8, z: -414.1, r: 3 }],
    floor: 427.55, storey: 2.65, base: 426.5, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 430.2, colour: C.greyLogs },
    parts: [
      { ring: [[-1805.32, -419.38], [-1825.62, -414.97], [-1824.26, -408.7], [-1803.95, -413.12]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1805.32, 434.21, -419.38, -1825.62, 434.21, -414.97, -1803.95, 433.2, -413.12],
        [-1803.95, 433.2, -413.12, -1825.62, 434.21, -414.97, -1824.26, 433.2, -408.7]
      ]
    }],
    outline: [[-1805.32, -419.38], [-1825.62, -414.97], [-1824.26, -408.7], [-1803.95, -413.12]],
    doors: [
      { on: [[-1824.26, -408.7], [-1803.95, -413.12]], s: 10.39, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // The Villa Guarda of 1908 (Bobbahnstrasse 27, a suite of the Berghotel Schatzalp) whose survey has a flat block (top
    // 328.7; batch 21 of 11/1741/1015, 195 m²) standing for its pitched roof: a saddle roof is laid over it (ridge at the
    // block's top, eaves 2.6 m under it). Two web photographs (the hotel's, of the "Suite Villa Guarda", fairly sure:
    // three storeys on the slope, the size fits) show a cream villa with green shutters, a brown roof with timber gables
    // and timber balconies on the valley side; built after them (the wintergarden on one corner left out).
    id: 'w117012188', name: 'Villa Guarda (Bobbahnstrasse 27)',
    exclude: [{ x: -1288.7, z: -596.4, r: 3 }],
    floor: 313.55, storey: 3.06, base: 312.5, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 326.08, colour: C.larch },
    parts: [
      { ring: [[-1279.34, -591.63], [-1297.48, -590.41], [-1298.2, -601.13], [-1280.06, -602.36]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-1278.7, 325.85, -591.07, -1298.04, 325.85, -589.77, -1298.44, 328.74, -595.73],
        [-1278.7, 325.85, -591.07, -1298.44, 328.74, -595.73, -1279.1, 328.74, -597.03],
        [-1298.84, 325.85, -601.69, -1279.5, 325.85, -602.99, -1279.1, 328.74, -597.03],
        [-1298.84, 325.85, -601.69, -1279.1, 328.74, -597.03, -1298.44, 328.74, -595.73]
      ]
    }],
    outline: [[-1279.34, -591.63], [-1297.48, -590.41], [-1298.2, -601.13], [-1280.06, -602.36]],
    balconies: [
      { on: [[-1297.48, -590.41], [-1279.34, -591.63]], s0: 0.5, s1: 5.25, floors: [316.61], depth: 1.3, rail: 'timber' },
      { on: [[-1297.48, -590.41], [-1279.34, -591.63]], s0: 0.5, s1: 17.5, floors: [319.67, 322.73], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-1280.06, -602.36], [-1298.2, -601.13]], s: 9.09, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1291.61, -595.29, 329.64]]
  },
  {
    // The Chalet Schatzalp of 2008 (Bobbahnstrasse 25, three storeys, a chalet of the Berghotel Schatzalp) under a saddle
    // roof (ridge 325.9; batch 17 of 11/1741/1015, 146 m²). A web photograph of it (the hotel's, sure: its name, the
    // chalet among firs) shows a log house of light honey-coloured timber all over on a rubble plinth, brown window
    // frames, a timber balcony; built after it.
    id: 'w117012340', name: 'Chalet Schatzalp (Bobbahnstrasse 25)',
    exclude: [{ x: -1268.2, z: -601, r: 3 }],
    floor: 314.86, storey: 2.69, base: 313.81, colour: C.freshLarch, shutters: SHUTTERS.none, bay: 1, plinth: 0.9,
    parts: [
      { ring: [[-1260.15, -598.64], [-1262.55, -602.84], [-1261.62, -603.39], [-1265.15, -609.35], [-1276.24, -602.77], [-1270.25, -592.66]], roof: 0, colour: C.freshLarch, timber: 'all' }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1265.05, 325.88, -595.74, -1271.04, 325.88, -605.85, -1277.61, 323.33, -603.12],
        [-1277.61, 323.33, -603.12, -1271.04, 325.88, -605.85, -1271.55, 325.88, -606.72],
        [-1271.55, 325.88, -606.72, -1271.04, 325.88, -605.85, -1264.8, 322.92, -610.72],
        [-1260.25, 322.92, -603.04, -1264.8, 322.92, -610.72, -1261.19, 323.34, -602.48],
        [-1264.8, 322.92, -610.72, -1271.04, 325.88, -605.85, -1261.19, 323.34, -602.48],
        [-1271.04, 325.88, -605.85, -1265.05, 325.88, -595.74, -1261.19, 323.34, -602.48],
        [-1261.19, 323.34, -602.48, -1265.05, 325.88, -595.74, -1258.79, 323.37, -598.28],
        [-1258.79, 323.37, -598.28, -1265.05, 325.88, -595.74, -1264.54, 325.88, -594.88],
        [-1264.54, 325.88, -594.88, -1265.05, 325.88, -595.74, -1270.6, 323.33, -591.29],
        [-1265.05, 325.88, -595.74, -1277.61, 323.33, -603.12, -1270.6, 323.33, -591.29]
      ]
    }],
    outline: [[-1260.15, -598.64], [-1262.55, -602.84], [-1261.62, -603.39], [-1265.15, -609.35], [-1276.24, -602.77], [-1270.25, -592.66]],
    balconies: [
      { on: [[-1270.25, -592.66], [-1260.15, -598.64]], s0: 0.5, s1: 11, floors: [317.55, 320.24], depth: 1.3, rail: 'timber' },
      { on: [[-1270.25, -592.66], [-1260.15, -598.64]], s0: 4.75, s1: 7.25, floors: [322.93], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-1265.15, -609.35], [-1276.24, -602.77]], s: 6.45, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1269.87, -602.12, 326.78]]
  },
  {
    // A house of 1958 at Bobbahnstrasse 23c under a saddle roof (ridge 329.7; batch 23 of 11/1741/1015, 336 m²) and its
    // low annex to the east (batch 1 and its walls in batch 24). Mapillary has no photograph of it and the web search
    // found none: white render, brown shutters, a top storey of dark logs and timber balconies to the south are guessed
    // after the houses of the Schatzalp and the Strelaalpstrasse (about 1860–1890 m). The annex lies in the slope, its
    // roof at or under today's ground: taken out, nothing drawn.
    id: 'w99952108', name: 'the house at Bobbahnstrasse 23c',
    exclude: [{ x: -1138.7, z: -641.5, r: 3 }, { x: -1129.2, z: -634.2, r: 3 }],
    floor: 317.35, storey: 3.3, base: 316.3, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 323.95, colour: C.logs },
    parts: [
      { ring: [[-1125.18, -641.87], [-1132.99, -629.2], [-1152.24, -641.07], [-1144.43, -653.73]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1146.55, 329.72, -648.87, -1128.58, 329.72, -637.79, -1125.18, 328.75, -641.87],
        [-1125.18, 328.75, -641.87, -1128.58, 329.72, -637.79, -1127.94, 329.72, -637.4],
        [-1127.94, 329.72, -637.4, -1128.58, 329.72, -637.79, -1132.99, 327.86, -629.2],
        [-1128.58, 329.72, -637.79, -1146.55, 329.72, -648.87, -1132.99, 327.86, -629.2],
        [-1132.99, 327.86, -629.2, -1146.55, 329.72, -648.87, -1152.24, 327.86, -641.07],
        [-1152.24, 327.86, -641.07, -1146.55, 329.72, -648.87, -1147.19, 329.72, -649.26],
        [-1147.19, 329.72, -649.26, -1146.55, 329.72, -648.87, -1144.43, 328.75, -653.73],
        [-1146.55, 329.72, -648.87, -1125.18, 328.75, -641.87, -1144.43, 328.75, -653.73]
      ]
    }],
    outline: [[-1125.18, -641.87], [-1132.99, -629.2], [-1152.24, -641.07], [-1144.43, -653.73]],
    balconies: [
      { on: [[-1152.24, -641.07], [-1132.99, -629.2]], s0: 14.75, s1: 22, floors: [320.65], depth: 1.3, rail: 'timber' },
      { on: [[-1152.24, -641.07], [-1132.99, -629.2]], s0: 0.5, s1: 22, floors: [323.95], depth: 1.3, rail: 'timber' },
      { on: [[-1132.99, -629.2], [-1125.18, -641.87]], s0: 0.5, s1: 14.25, floors: [320.65, 323.95], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-1144.43, -653.73], [-1152.24, -641.07]], s: 7.44, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1134.21, -642.32, 330.62]]
  },
  {
    // The house Spinnelen (Clavadelerstrasse 6, three storeys) under three saddle roofs (ridges -18.1, -17.4 and -13.6;
    // batches 2, 1 and 0 of 11/1741/991, 348 m² in all). The web search for its name found other houses; a white rendered
    // house under a top storey of dark logs, green shutters and timber balconies to the south are guessed.
    id: 'w127947087', name: 'Spinnelen (Clavadelerstrasse 6)',
    exclude: [{ x: -1113.8, z: 1975.7, r: 3 }, { x: -1100.5, z: 1979.8, r: 3 }, { x: -1107.8, z: 1984.3, r: 3 }],
    floor: -29.45, storey: 3.19, base: -30.5, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -19.88, colour: C.logs },
    parts: [
      { ring: [[-1118.02, 1984.23], [-1120.1, 1983.84], [-1117.09, 1967.63], [-1107.58, 1969.41], [-1109.59, 1980.24]], roof: 0 },
      { ring: [[-1097.71, 1980.74], [-1096.61, 1974.84], [-1103.64, 1973.53], [-1104.74, 1979.43]], roof: 1 },
      { ring: [[-1097.36, 1980.8], [-1099.03, 1989.77], [-1118.38, 1986.17], [-1117.03, 1978.93], [-1109.16, 1980.32], [-1108.85, 1978.66]], roof: 2 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1117.89, -20.67, 1966.47, -1110.87, -18.14, 1968.79, -1110.69, -18.14, 1967.81],
        [-1110.69, -18.14, 1967.81, -1110.87, -18.14, 1968.79, -1106.41, -20.22, 1968.6],
        [-1108.3, -20.22, 1978.76, -1106.41, -20.22, 1968.6, -1108.85, -19.96, 1978.66],
        [-1106.41, -20.22, 1968.6, -1110.87, -18.14, 1968.79, -1108.85, -19.96, 1978.66],
        [-1109.16, -19.96, 1980.32, -1108.85, -19.96, 1978.66, -1109.6, -19.75, 1980.24],
        [-1109.6, -19.75, 1980.24, -1108.85, -19.96, 1978.66, -1112.9, -18.14, 1979.66],
        [-1108.85, -19.96, 1978.66, -1110.87, -18.14, 1968.79, -1112.9, -18.14, 1979.66],
        [-1112.9, -18.14, 1979.66, -1110.87, -18.14, 1968.79, -1117.03, -19.59, 1978.93],
        [-1110.87, -18.14, 1968.79, -1117.89, -20.67, 1966.47, -1117.03, -19.59, 1978.93],
        [-1118.2, -19.59, 1985.22, -1118.02, -19.59, 1984.23, -1121.27, -20.67, 1984.64],
        [-1118.02, -19.59, 1984.23, -1117.03, -19.59, 1978.93, -1121.27, -20.67, 1984.64],
        [-1117.03, -19.59, 1978.93, -1117.89, -20.67, 1966.47, -1121.27, -20.67, 1984.64]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-1098.5, -19.17, 1986.89, -1098.1, -19.34, 1986.96, -1097.36, -19.17, 1980.8],
        [-1097.71, -19.02, 1980.74, -1100.24, -17.45, 1974.16, -1101.34, -17.46, 1980.06],
        [-1101.34, -17.46, 1980.06, -1100.24, -17.45, 1974.16, -1104.74, -18.88, 1979.43],
        [-1105.47, -19.18, 1979.29, -1104.74, -18.88, 1979.43, -1104.24, -19.18, 1972.65],
        [-1104.74, -18.88, 1979.43, -1100.24, -17.45, 1974.16, -1104.24, -19.18, 1972.65],
        [-1104.24, -19.18, 1972.65, -1100.24, -17.45, 1974.16, -1100.1, -17.45, 1973.42],
        [-1100.1, -17.45, 1973.42, -1100.24, -17.45, 1974.16, -1095.73, -19.34, 1974.24],
        [-1100.24, -17.45, 1974.16, -1097.71, -19.02, 1980.74, -1095.73, -19.34, 1974.24],
        [-1097.71, -19.02, 1980.74, -1097.36, -19.17, 1980.8, -1095.73, -19.34, 1974.24],
        [-1097.36, -19.17, 1980.8, -1098.1, -19.34, 1986.96, -1095.73, -19.34, 1974.24]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-1096.78, -15.91, 1980.4, -1098.36, -13.64, 1986.13, -1097.87, -13.64, 1986.22],
        [-1097.87, -13.64, 1986.22, -1098.36, -13.64, 1986.13, -1098.63, -16.69, 1990.35],
        [-1098.63, -16.69, 1990.35, -1098.36, -13.64, 1986.13, -1118.96, -16.69, 1986.57],
        [-1098.36, -13.64, 1986.13, -1117.7, -13.64, 1982.53, -1118.96, -16.69, 1986.57],
        [-1118.96, -16.69, 1986.57, -1117.7, -13.64, 1982.53, -1118.19, -13.64, 1982.44],
        [-1118.19, -13.64, 1982.44, -1117.7, -13.64, 1982.53, -1117.43, -15.24, 1978.35],
        [-1117.43, -15.24, 1978.35, -1117.7, -13.64, 1982.53, -1109.56, -15.26, 1979.74],
        [-1117.7, -13.64, 1982.53, -1098.36, -13.64, 1986.13, -1109.56, -15.26, 1979.74],
        [-1098.36, -13.64, 1986.13, -1096.78, -15.91, 1980.4, -1109.56, -15.26, 1979.74],
        [-1109.56, -15.26, 1979.74, -1096.78, -15.91, 1980.4, -1109.25, -15.91, 1978.08]
      ]
    }],
    outline: [[-1108.85, 1978.66], [-1109.16, 1980.32], [-1109.59, 1980.24], [-1107.58, 1969.41], [-1117.09, 1967.63], [-1120.1, 1983.84], [-1118.02, 1984.23], [-1118.38, 1986.17], [-1099.03, 1989.77], [-1097.36, 1980.8], [-1097.71, 1980.73], [-1096.61, 1974.84], [-1103.64, 1973.53], [-1104.74, 1979.43]],
    balconies: [
      { on: [[-1109.59, 1980.24], [-1107.58, 1969.41]], s0: 0.5, s1: 10.5, floors: [-23.07], depth: 1.3, rail: 'timber' },
      { on: [[-1097.71, 1980.74], [-1096.61, 1974.84]], s0: 0.5, s1: 5.5, floors: [-23.07], depth: 1.3, rail: 'timber' },
      { on: [[-1118.38, 1986.17], [-1099.03, 1989.77]], s0: 0.5, s1: 19, floors: [-23.07, -19.88], depth: 1.3, rail: 'timber' },
      { on: [[-1099.03, 1989.77], [-1097.36, 1980.8]], s0: 0.5, s1: 8.5, floors: [-23.07, -19.88], depth: 1.3, rail: 'timber' },
      { on: [[-1099.03, 1989.77], [-1097.36, 1980.8]], s0: 3, s1: 5, floors: [-16.69], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-1097.71, 1980.74], [-1096.61, 1974.84]], s: 3, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1112.35, 1971.79, -17.24]]
  },
  {
    // A small stable of 1924 by the Strelaalpstrasse (its address 1.2, 29 m²) under a saddle roof (ridge 333.8; batch 0 of
    // 11/1742/1016). Mapillary has no photograph of it and the web search found none: a rubble foot under dark boards and
    // a door are guessed.
    id: 'w99952127', name: 'the stable at Strelaalpstrasse 1.2',
    exclude: [{ x: -1106.5, z: -713, r: 3 }],
    floor: 326.32, storey: 3.08, base: 325.27, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 329.4, colour: C.barn },
    winUpTo: 329.4,
    parts: [
      { ring: [[-1102.67, -712.46], [-1105.74, -716.67], [-1110.28, -713.37], [-1107.22, -709.15]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1104.96, 333.76, -710.8, -1108.02, 333.76, -715.01, -1107.44, 332.54, -707.76],
        [-1107.44, 332.54, -707.76, -1108.02, 333.76, -715.01, -1111.68, 332.54, -713.59],
        [-1111.68, 332.54, -713.59, -1108.02, 333.76, -715.01, -1108.61, 333.76, -715.82],
        [-1108.61, 333.76, -715.82, -1108.02, 333.76, -715.01, -1105.52, 332.51, -718.07],
        [-1105.52, 332.51, -718.07, -1108.02, 333.76, -715.01, -1101.28, 332.51, -712.24],
        [-1108.02, 333.76, -715.01, -1104.96, 333.76, -710.8, -1101.28, 332.51, -712.24],
        [-1101.28, 332.51, -712.24, -1104.96, 333.76, -710.8, -1104.37, 333.76, -709.99],
        [-1104.96, 333.76, -710.8, -1107.44, 332.54, -707.76, -1104.37, 333.76, -709.99]
      ]
    }],
    outline: [[-1102.67, -712.46], [-1105.74, -716.67], [-1110.28, -713.37], [-1107.22, -709.15]],
    doors: [
      { on: [[-1102.67, -712.46], [-1105.74, -716.67]], s: 2.61, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable of 1900 by the Strelaalpstrasse (its address 2.1, 83 m²) under a saddle roof (ridge 342.0; batch 0 of
    // 11/1742/1017). Mapillary has no photograph of it and the web search found none: a rubble foot with small windows
    // under dark boards and a hay door are guessed after the farm buildings of the Schatzalp and the Strelaalpstrasse
    // (about 1860–1890 m).
    id: 'w117012266', name: 'the stable at Strelaalpstrasse 2.1',
    exclude: [{ x: -1067.5, z: -771.6, r: 3 }],
    floor: 332.75, storey: 3.13, base: 331.7, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 335.88, colour: C.barn },
    winUpTo: 335.88,
    parts: [
      { ring: [[-1060.67, -771.44], [-1064.26, -777.59], [-1074.34, -771.69], [-1070.75, -765.55]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1067.17, 341.99, -767.06, -1067.42, 341.99, -767.49, -1070.93, 340.4, -764.86],
        [-1067.42, 341.99, -767.49, -1071.02, 341.99, -773.63, -1070.93, 340.4, -764.86],
        [-1070.93, 340.4, -764.86, -1071.02, 341.99, -773.63, -1075.02, 340.4, -771.87],
        [-1075.02, 340.4, -771.87, -1071.02, 341.99, -773.63, -1071.27, 341.99, -774.06],
        [-1071.27, 341.99, -774.06, -1071.02, 341.99, -773.63, -1064.08, 339.2, -778.27],
        [-1064.08, 339.2, -778.27, -1071.02, 341.99, -773.63, -1059.98, 339.2, -771.27],
        [-1071.02, 341.99, -773.63, -1067.42, 341.99, -767.49, -1059.98, 339.2, -771.27],
        [-1067.42, 341.99, -767.49, -1067.17, 341.99, -767.06, -1059.98, 339.2, -771.27]
      ]
    }],
    outline: [[-1060.67, -771.44], [-1064.26, -777.59], [-1074.34, -771.69], [-1070.75, -765.55]],
    doors: [
      { on: [[-1064.26, -777.59], [-1074.34, -771.69]], s: 5.84, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable of 1900 at the foot of the Strelaalpstrasse (its address 1.1, 36 m²) under a saddle roof (ridge 314.2;
    // batch 0 of 11/1743/1017). Mapillary has no photograph of it and the web search found none: a rubble foot under dark
    // boards and a door are guessed.
    id: 'w117012200', name: 'the stable at Strelaalpstrasse 1.1',
    exclude: [{ x: -867.8, z: -794, r: 3 }],
    floor: 304.73, storey: 2.65, base: 303.68, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 307.38, colour: C.barn },
    winUpTo: 307.38,
    parts: [
      { ring: [[-868.08, -789.68], [-863.59, -793.92], [-867.6, -798.17], [-872.09, -793.93]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-867.57, 312.6, -799.23, -869.96, 314.19, -795.95, -862.53, 312.6, -793.89],
        [-869.96, 314.19, -795.95, -865.95, 314.19, -791.69, -862.53, 312.6, -793.89],
        [-862.53, 312.6, -793.89, -865.95, 314.19, -791.69, -865.43, 314.19, -791.15],
        [-865.43, 314.19, -791.15, -865.95, 314.19, -791.69, -868.11, 312.92, -788.62],
        [-865.95, 314.19, -791.69, -869.96, 314.19, -795.95, -868.11, 312.92, -788.62],
        [-868.11, 312.92, -788.62, -869.96, 314.19, -795.95, -873.15, 312.92, -793.96],
        [-873.15, 312.92, -793.96, -869.96, 314.19, -795.95, -870.47, 314.19, -796.49],
        [-869.96, 314.19, -795.95, -867.57, 312.6, -799.23, -870.47, 314.19, -796.49]
      ]
    }],
    outline: [[-868.08, -789.68], [-863.59, -793.92], [-867.6, -798.17], [-872.09, -793.93]],
    doors: [
      { on: [[-863.59, -793.92], [-867.6, -798.17]], s: 2.92, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-868.08, -789.68], [-863.59, -793.92]], s: 3.09, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable of 1900 at Clavadelerstrasse 13 (its address 13.4, 46 m²) under a saddle roof (ridge 17.8; batch 0 of
    // 11/1743/993). Mapillary has no photograph of it and the web search found none: a rubble foot under dark boards and a
    // hay door are guessed.
    id: 'w127946976', name: 'the stable at Clavadelerstrasse 13.4',
    exclude: [{ x: -839.7, z: 1734.4, r: 3 }],
    floor: 7.74, storey: 2.76, base: 6.69, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 10.5, colour: C.barn },
    winUpTo: 10.5,
    parts: [
      { ring: [[-841.68, 1730.05], [-843.84, 1736.92], [-837.72, 1738.84], [-835.56, 1731.97]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-835.64, 17.78, 1735.56, -836.59, 17.78, 1735.26, -837.06, 16, 1740.1],
        [-836.59, 17.78, 1735.26, -842.71, 17.78, 1733.34, -837.06, 16, 1740.1],
        [-837.06, 16, 1740.1, -842.71, 17.78, 1733.34, -845.09, 16, 1737.57],
        [-845.09, 16, 1737.57, -842.71, 17.78, 1733.34, -843.67, 17.78, 1733.04],
        [-843.67, 17.78, 1733.04, -842.71, 17.78, 1733.34, -842.33, 16, 1728.79],
        [-842.33, 16, 1728.79, -842.71, 17.78, 1733.34, -834.3, 16, 1731.31],
        [-842.71, 17.78, 1733.34, -836.59, 17.78, 1735.26, -834.3, 16, 1731.31],
        [-836.59, 17.78, 1735.26, -835.64, 17.78, 1735.56, -834.3, 16, 1731.31]
      ]
    }],
    outline: [[-841.68, 1730.05], [-843.84, 1736.92], [-837.72, 1738.84], [-835.56, 1731.97]],
    doors: [
      { on: [[-837.72, 1738.84], [-835.56, 1731.97]], s: 3.6, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-841.68, 1730.05], [-843.84, 1736.92]], s: 3.6, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable of 1900 at Bolgenstrasse 32 (its address 32.1, 74 m²) under a saddle roof (ridge 70.3; batch 2 of
    // 11/1745/997). Mapillary has no photograph of it and the web search found none: a rubble foot with small windows
    // under dark boards and a hay door are guessed.
    id: 'w313792713', name: 'the stable at Bolgenstrasse 32.1',
    exclude: [{ x: -542.9, z: 1289.6, r: 3 }],
    floor: 59.69, storey: 2.77, base: 58.64, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 62.46, colour: C.barn },
    winUpTo: 62.46,
    parts: [
      { ring: [[-539.89, 1294.92], [-537.31, 1287.1], [-545.89, 1284.27], [-548.47, 1292.09]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-543.13, 70.32, 1294.64, -542.89, 70.32, 1293.93, -549.42, 68.12, 1292.57],
        [-549.42, 68.12, 1292.57, -542.89, 70.32, 1293.93, -546.37, 68.12, 1283.32],
        [-542.89, 70.32, 1293.93, -540.31, 70.32, 1286.11, -546.37, 68.12, 1283.32],
        [-540.31, 70.32, 1286.11, -540.08, 70.32, 1285.4, -546.37, 68.12, 1283.32],
        [-540.08, 70.32, 1285.4, -540.31, 70.32, 1286.11, -536.36, 69.59, 1286.62],
        [-540.31, 70.32, 1286.11, -542.89, 70.32, 1293.93, -536.36, 69.59, 1286.62],
        [-536.36, 69.59, 1286.62, -542.89, 70.32, 1293.93, -539.41, 69.59, 1295.87],
        [-539.41, 69.59, 1295.87, -542.89, 70.32, 1293.93, -543.13, 70.32, 1294.64]
      ]
    }],
    outline: [[-539.89, 1294.92], [-537.31, 1287.1], [-545.89, 1284.27], [-548.47, 1292.09]],
    doors: [
      { on: [[-537.31, 1287.1], [-545.89, 1284.27]], s: 4.52, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-548.47, 1292.09], [-539.89, 1294.92]], s: 4.52, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The house at Bolgenstrasse 23 (two storeys) under a saddle roof (ridge 55.9; batch 0 of 11/1745/998, 107 m²).
    // Mapillary has no photograph of it and the web search found none: a Walser house is guessed: a white ground floor
    // under dark logs, green shutters, a carved balcony to the south.
    id: 'w313792711', name: 'the house at Bolgenstrasse 23',
    exclude: [{ x: -450.9, z: 1170.6, r: 3 }],
    floor: 44.84, storey: 2.78, base: 43.79, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 50.4, colour: C.logs },
    parts: [
      { ring: [[-443.74, 1172.23], [-450.69, 1163.3], [-458.12, 1169.09], [-451.16, 1178.01]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-446.38, 55.87, 1175.55, -446.99, 55.87, 1174.76, -451.34, 53.81, 1179.42],
        [-451.34, 53.81, 1179.42, -446.99, 55.87, 1174.76, -459.52, 53.81, 1168.91],
        [-446.99, 55.87, 1174.76, -453.94, 55.87, 1165.84, -459.52, 53.81, 1168.91],
        [-459.52, 53.81, 1168.91, -453.94, 55.87, 1165.84, -454.56, 55.87, 1165.05],
        [-454.56, 55.87, 1165.05, -453.94, 55.87, 1165.84, -450.52, 52.97, 1161.9],
        [-453.94, 55.87, 1165.84, -446.99, 55.87, 1174.76, -450.52, 52.97, 1161.9],
        [-450.52, 52.97, 1161.9, -446.99, 55.87, 1174.76, -442.33, 52.97, 1172.4],
        [-446.99, 55.87, 1174.76, -446.38, 55.87, 1175.55, -442.33, 52.97, 1172.4]
      ]
    }],
    outline: [[-443.74, 1172.23], [-450.69, 1163.3], [-458.12, 1169.09], [-451.16, 1178.01]],
    balconies: [
      { on: [[-451.16, 1178.01], [-443.74, 1172.23]], s0: 0.5, s1: 8.75, floors: [50.4], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-458.12, 1169.09], [-451.16, 1178.01]], s: 5.66, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-448.53, 1171.32, 56.77]]
  },
  {
    // A stable of 1930 at Bolgenstrasse 25 (its address 25.1) under a saddle roof (ridge 60.6; batch 3 of 11/1745/998, 88
    // m²) and its lean-to to the east (batch 1, which holds OpenStreetMap's shed w313792712 too, in no other module).
    // Mapillary has no photograph of it and the web search found none: a rubble foot with small windows under dark boards
    // and hay doors are guessed.
    id: 'w1530502378', name: 'the stable at Bolgenstrasse 25.1',
    exclude: [{ x: -450.5, z: 1190.3, r: 3 }, { x: -443.2, z: 1186.2, r: 3 }],
    floor: 47.83, storey: 3.3, base: 46.78, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w313792712'],
    timber: { from: 51.13, colour: C.barn },
    winUpTo: 51.13,
    parts: [
      { ring: [[-443.85, 1189.39], [-451.06, 1197.05], [-457.12, 1191.35], [-449.92, 1183.69]], roof: 0 },
      { ring: [[-445.12, 1192.12], [-445.81, 1191.47], [-443.85, 1189.39], [-448.72, 1184.82], [-443.18, 1180.48], [-437.71, 1185.62], [-442.32, 1190.52], [-442.97, 1189.91]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-454.04, 60.63, 1195.62, -453.36, 60.63, 1194.89, -458.54, 57.74, 1191.39],
        [-453.36, 60.63, 1194.89, -446.16, 60.63, 1187.23, -458.54, 57.74, 1191.39],
        [-458.54, 57.74, 1191.39, -446.16, 60.63, 1187.23, -449.96, 57.74, 1182.28],
        [-449.96, 57.74, 1182.28, -446.16, 60.63, 1187.23, -445.47, 60.63, 1186.5],
        [-445.47, 60.63, 1186.5, -446.16, 60.63, 1187.23, -442.44, 58.94, 1189.35],
        [-442.44, 58.94, 1189.35, -446.16, 60.63, 1187.23, -451.01, 58.94, 1198.47],
        [-446.16, 60.63, 1187.23, -453.36, 60.63, 1194.89, -451.01, 58.94, 1198.47],
        [-453.36, 60.63, 1194.89, -454.04, 60.63, 1195.62, -451.01, 58.94, 1198.47]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-445.81, 59.66, 1191.47, -445.12, 59.66, 1192.12, -443.85, 59.28, 1189.39],
        [-448.72, 59.28, 1184.82, -447.98, 59.28, 1185.51, -443.18, 58.33, 1180.48],
        [-447.98, 59.28, 1185.51, -443.86, 59.28, 1189.39, -443.18, 58.33, 1180.48],
        [-443.18, 58.33, 1180.48, -443.86, 59.28, 1189.39, -437.71, 58.33, 1185.62],
        [-442.32, 59.24, 1190.52, -437.71, 58.33, 1185.62, -442.97, 59.24, 1189.91],
        [-437.71, 58.33, 1185.62, -443.86, 59.28, 1189.39, -442.97, 59.24, 1189.91],
        [-443.85, 59.28, 1189.39, -445.12, 59.66, 1192.12, -442.97, 59.24, 1189.91]
      ]
    }],
    outline: [[-449.92, 1183.69], [-457.12, 1191.35], [-451.06, 1197.05], [-445.81, 1191.47], [-445.12, 1192.12], [-442.97, 1189.91], [-442.32, 1190.52], [-437.71, 1185.62], [-443.18, 1180.48], [-448.72, 1184.82]],
    doors: [
      { on: [[-443.18, 1180.48], [-448.72, 1184.82]], s: 3.52, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-451.06, 1197.05], [-443.85, 1189.39]], s: 5.26, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A big alpine stable without an address in the register by the Clavadeleralpstrasse (565 m²) under a saddle roof
    // (ridge 475.7; batch 1 of 11/1747/987), north of the house with its stable at Clavadeleralpstrasse 15. Mapillary has
    // no photograph of it (no web search for an unnamed building): a rubble foot with a row of small windows under dark
    // boards, hay doors and a brown roof are guessed after the alps of the Clavadeleralp and the Jakobshorn's alps (about
    // 2020–2140 m).
    id: 'w99438665', name: 'the big stable by the Clavadeleralpstrasse',
    exclude: [{ x: -163.3, z: 2409.3, r: 3 }],
    floor: 465.65, storey: 3.14, base: 464.6, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 468.79, colour: C.barn },
    winUpTo: 468.79,
    parts: [
      { ring: [[-164.77, 2423.59], [-172.29, 2424.26], [-174.78, 2396.29], [-154.24, 2394.46], [-151.88, 2420.98], [-159.27, 2421.63], [-159.25, 2421.86]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-153.78, 472.98, 2421.45, -164.13, 475.69, 2395.34, -159.25, 474.84, 2421.86],
        [-159.25, 474.84, 2421.86, -164.13, 475.69, 2395.34, -161.76, 475.69, 2422.05],
        [-161.76, 475.69, 2422.05, -164.13, 475.69, 2395.34, -164.87, 474.7, 2422.29],
        [-164.7, 474.69, 2424.58, -164.77, 474.7, 2423.59, -173.2, 471.98, 2425.34],
        [-164.77, 474.7, 2423.59, -164.87, 474.7, 2422.29, -173.2, 471.98, 2425.34],
        [-173.2, 471.98, 2425.34, -164.87, 474.7, 2422.29, -175.86, 471.99, 2395.38],
        [-164.87, 474.7, 2422.29, -164.13, 475.69, 2395.34, -175.86, 471.99, 2395.38],
        [-175.86, 471.99, 2395.38, -164.13, 475.69, 2395.34, -164.22, 475.69, 2394.35],
        [-164.22, 475.69, 2394.35, -164.13, 475.69, 2395.34, -153.33, 471.99, 2393.38],
        [-164.13, 475.69, 2395.34, -153.78, 472.98, 2421.45, -153.33, 471.99, 2393.38],
        [-153.33, 471.99, 2393.38, -153.78, 472.98, 2421.45, -150.79, 471.99, 2421.89],
        [-150.79, 471.99, 2421.89, -153.78, 472.98, 2421.45, -153.73, 472.99, 2422.15]
      ]
    }],
    outline: [[-164.77, 2423.59], [-172.29, 2424.26], [-174.78, 2396.29], [-154.24, 2394.46], [-151.88, 2420.98], [-159.27, 2421.63], [-159.25, 2421.86]],
    doors: [
      { on: [[-151.88, 2420.98], [-154.24, 2394.46]], s: 13.31, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-174.78, 2396.29], [-172.29, 2424.26]], s: 7.02, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-174.78, 2396.29], [-172.29, 2424.26]], s: 21.06, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house with its stable (Wohnhaus mit Stall) of 1925 at Clavadeleralpstrasse 15 (one storey and an attic): the house
    // the southern part under its saddle roof (ridge 476.4; batch 3 of 11/1747/986), the stable the two parts north of it
    // (ridges 477.2 and 479.0; batch 1 of 11/1747/986 and batch 0 of 11/1747/987). Mapillary has no photograph of it and
    // the web search found none: a Walser house is guessed: a white ground floor under dark logs, green shutters, a carved
    // balcony to the south; the stable dark boards over a rubble foot with a hay door.
    id: 'w99438801', name: 'the house with its stable at Clavadeleralpstrasse 15',
    exclude: [{ x: -159.5, z: 2445.9, r: 3 }, { x: -158.4, z: 2437.7, r: 3 }, { x: -159, z: 2426.3, r: 3 }],
    floor: 465.83, storey: 2.65, base: 464.78, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 471.13, colour: C.logs },
    parts: [
      { ring: [[-152.3, 2440.5], [-163.9, 2441.3], [-167.5, 2441.6], [-167.1, 2451.4], [-154.2, 2450.5], [-151.7, 2449.2]], roof: 0 },
      { ring: [[-164.3, 2430.79], [-153.22, 2430.32], [-152.73, 2440.55], [-163.86, 2441.34]], roof: 1, colour: C.barn, timber: 'all' },
      { ring: [[-164.87, 2422.29], [-153.78, 2421.45], [-153.11, 2430.31], [-164.2, 2431.15]], roof: 2, colour: C.barn, timber: 'all' }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-151.41, 476.35, 2445.47, -151.91, 476.35, 2445.51, -151.03, 473.65, 2450.74],
        [-167.55, 473.65, 2451.91, -167.26, 476.35, 2446.6, -167.76, 476.35, 2446.64],
        [-167.76, 476.35, 2446.64, -167.26, 476.35, 2446.6, -167.99, 473.24, 2441.13],
        [-163.89, 473.24, 2440.84, -167.99, 473.24, 2441.13, -163.86, 473.52, 2441.34],
        [-163.86, 473.52, 2441.34, -167.99, 473.24, 2441.13, -163.79, 474.53, 2443.12],
        [-167.99, 473.24, 2441.13, -167.26, 476.35, 2446.6, -163.79, 474.53, 2443.12],
        [-163.79, 474.53, 2443.12, -167.26, 476.35, 2446.6, -159.1, 476.35, 2446.02],
        [-159.1, 476.35, 2446.02, -167.26, 476.35, 2446.6, -159.52, 476.18, 2446.39],
        [-167.26, 476.35, 2446.6, -167.55, 473.65, 2451.91, -159.52, 476.18, 2446.39],
        [-167.55, 473.65, 2451.91, -151.03, 473.65, 2450.74, -159.52, 476.18, 2446.39],
        [-159.52, 476.18, 2446.39, -151.03, 473.65, 2450.74, -155.94, 476.04, 2446.42],
        [-151.03, 473.65, 2450.74, -151.91, 476.35, 2445.51, -155.94, 476.04, 2446.42],
        [-155.94, 476.04, 2446.42, -151.91, 476.35, 2445.51, -156.69, 476.35, 2445.85],
        [-156.69, 476.35, 2445.85, -151.91, 476.35, 2445.51, -152.66, 474.53, 2442.34],
        [-151.91, 476.35, 2445.51, -151.41, 476.35, 2445.47, -152.66, 474.53, 2442.34],
        [-152.75, 473.24, 2440.05, -152.73, 473.52, 2440.55, -151.8, 473.24, 2439.98],
        [-152.73, 473.52, 2440.55, -152.66, 474.53, 2442.34, -151.8, 473.24, 2439.98],
        [-152.66, 474.53, 2442.34, -151.41, 476.35, 2445.47, -151.8, 473.24, 2439.98]
      ]
    }, {
      skin: 'brown',
      tris: [
        [-152.67, 474.62, 2429.89, -153.15, 474.83, 2429.83, -155.41, 474.63, 2430.01],
        [-153.15, 474.83, 2429.83, -158.53, 477.16, 2429.05, -155.41, 474.63, 2430.01],
        [-155.41, 474.63, 2430.01, -158.53, 477.16, 2429.05, -158.51, 475.98, 2429.56],
        [-158.51, 475.98, 2429.56, -158.53, 477.16, 2429.05, -161.85, 474.63, 2430.27],
        [-164.81, 474.64, 2430.39, -161.85, 474.63, 2430.27, -164.27, 474.86, 2430.28],
        [-161.85, 474.63, 2430.27, -158.53, 477.16, 2429.05, -164.27, 474.86, 2430.28],
        [-153.15, 474.83, 2429.83, -153.11, 474.82, 2430.31, -152.67, 474.62, 2429.89],
        [-152.67, 474.62, 2429.89, -153.11, 474.82, 2430.31, -152.18, 474.62, 2441.92],
        [-153.11, 474.82, 2430.31, -153.22, 474.87, 2430.32, -152.18, 474.62, 2441.92],
        [-153.22, 474.87, 2430.32, -158.46, 477.16, 2430.87, -152.18, 474.62, 2441.92],
        [-152.18, 474.62, 2441.92, -158.46, 477.16, 2430.87, -152.66, 474.84, 2442.34],
        [-158.46, 477.16, 2430.87, -157.86, 477.16, 2445.49, -152.66, 474.84, 2442.34],
        [-152.66, 474.84, 2442.34, -157.86, 477.16, 2445.49, -156.69, 476.66, 2445.85],
        [-156.69, 476.66, 2445.85, -157.86, 477.16, 2445.49, -155.94, 476.35, 2446.42],
        [-155.94, 476.35, 2446.42, -157.86, 477.16, 2445.49, -159.52, 476.49, 2446.39],
        [-159.52, 476.49, 2446.39, -157.86, 477.16, 2445.49, -159.1, 476.66, 2446.02],
        [-159.1, 476.66, 2446.02, -157.86, 477.16, 2445.49, -163.79, 474.84, 2443.12],
        [-157.86, 477.16, 2445.49, -158.46, 477.16, 2430.87, -163.79, 474.84, 2443.12],
        [-163.79, 474.84, 2443.12, -158.46, 477.16, 2430.87, -164.3, 474.64, 2442.81],
        [-164.27, 474.86, 2430.28, -164.81, 474.64, 2430.39, -164.23, 474.86, 2430.78],
        [-164.23, 474.86, 2430.78, -164.81, 474.64, 2430.39, -164.2, 474.87, 2431.15],
        [-164.81, 474.64, 2430.39, -164.3, 474.64, 2442.81, -164.2, 474.87, 2431.15],
        [-164.3, 474.64, 2442.81, -158.46, 477.16, 2430.87, -164.2, 474.87, 2431.15],
        [-164.2, 474.87, 2431.15, -158.46, 477.16, 2430.87, -158.46, 477.16, 2430.72],
        [-158.46, 477.16, 2430.87, -153.22, 474.87, 2430.32, -158.46, 477.16, 2430.72]
      ]
    }, {
      skin: 'brown',
      tris: [
        [-153.2, 479.02, 2425.86, -153.45, 479.02, 2425.88, -152.85, 477.48, 2430.54],
        [-158.38, 477.48, 2430.96, -152.85, 477.48, 2430.54, -158.46, 477.51, 2430.87],
        [-152.85, 477.48, 2430.54, -153.45, 479.02, 2425.88, -158.46, 477.51, 2430.87],
        [-153.45, 479.02, 2425.88, -164.54, 479.02, 2426.72, -158.46, 477.51, 2430.87],
        [-158.46, 477.51, 2430.87, -164.54, 479.02, 2426.72, -158.54, 477.48, 2430.97],
        [-158.54, 477.48, 2430.97, -164.54, 479.02, 2426.72, -164.43, 477.48, 2431.42],
        [-164.43, 477.48, 2431.42, -164.54, 479.02, 2426.72, -164.79, 479.02, 2426.74],
        [-164.79, 479.02, 2426.74, -164.54, 479.02, 2426.72, -165.14, 477.48, 2422.06],
        [-164.54, 479.02, 2426.72, -153.45, 479.02, 2425.88, -165.14, 477.48, 2422.06],
        [-165.14, 477.48, 2422.06, -153.45, 479.02, 2425.88, -153.55, 477.48, 2421.18],
        [-153.45, 479.02, 2425.88, -153.2, 479.02, 2425.86, -153.55, 477.48, 2421.18],
        [-164.2, 477.56, 2431.15, -158.46, 477.51, 2430.72, -153.11, 477.56, 2430.31]
      ]
    }],
    steps: [
      [-167.07, 473.91, 2451.38, -154.16, 471.23, 2450.46, -151.57, 473.91, 2450.27],
      [-154.16, 471.23, 2450.46, -151.57, 471.23, 2450.27, -151.57, 473.91, 2450.27],
      [-151.57, 471.23, 2450.27, -151.65, 471.23, 2449.15, -151.57, 473.91, 2450.27],
      [-151.57, 473.91, 2450.27, -151.65, 471.23, 2449.15, -151.91, 476.35, 2445.51],
      [-151.91, 476.35, 2445.51, -151.65, 471.23, 2449.15, -152.26, 473.52, 2440.52],
      [-163.79, 474.84, 2443.12, -164.3, 474.84, 2430.79, -163.86, 473.83, 2441.34],
      [-152.73, 473.83, 2440.55, -153.15, 474.84, 2430.33, -152.66, 474.84, 2442.34]
    ],
    outline: [[-152.3, 2440.5], [-152.73, 2440.53], [-153.22, 2430.32], [-153.11, 2430.31], [-153.78, 2421.45], [-164.87, 2422.29], [-164.23, 2430.79], [-164.3, 2430.79], [-163.86, 2441.3], [-167.5, 2441.6], [-167.1, 2451.4], [-154.2, 2450.5], [-151.7, 2449.2]],
    balconies: [
      { on: [[-167.1, 2451.4], [-154.2, 2450.5]], s0: 0.5, s1: 12.25, floors: [468.48, 471.13], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-152.73, 2440.55], [-153.22, 2430.32]], s: 5.12, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-159.19, 2434.84, 478.06]]
  },
  {
    // A hut of 1932 at Clavadeleralpstrasse 22 (one storey and an attic) under a saddle roof (ridge 493.9; batch 2 of
    // 11/1747/986, 95 m²). Mapillary has no photograph of it and the web search found none: a whitewashed foot under
    // silver-grey logs, green shutters are guessed after the alps of the Clavadeleralp and the Jakobshorn's alps (about
    // 2020–2140 m).
    id: 'w337414026', name: 'the hut at Clavadeleralpstrasse 22',
    exclude: [{ x: -77.8, z: 2488.8, r: 3 }],
    floor: 482.48, storey: 3.3, base: 481.43, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 489.08, colour: C.greyLogs },
    parts: [
      { ring: [[-83.84, 2493.37], [-70.86, 2491.51], [-71.89, 2484.34], [-84.87, 2486.2]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-70.39, 493.89, 2487.75, -71.38, 493.89, 2487.9, -69.73, 492.42, 2492.36],
        [-71.38, 493.89, 2487.9, -84.36, 493.89, 2489.76, -69.73, 492.42, 2492.36],
        [-69.73, 492.42, 2492.36, -84.36, 493.89, 2489.76, -84.69, 492.42, 2494.5],
        [-84.69, 492.42, 2494.5, -84.36, 493.89, 2489.76, -85.35, 493.89, 2489.9],
        [-85.35, 493.89, 2489.9, -84.36, 493.89, 2489.76, -86, 492.42, 2485.35],
        [-86, 492.42, 2485.35, -84.36, 493.89, 2489.76, -71.04, 492.42, 2483.2],
        [-84.36, 493.89, 2489.76, -71.38, 493.89, 2487.9, -71.04, 492.42, 2483.2],
        [-71.38, 493.89, 2487.9, -70.39, 493.89, 2487.75, -71.04, 492.42, 2483.2]
      ]
    }],
    outline: [[-83.84, 2493.37], [-70.86, 2491.51], [-71.89, 2484.34], [-84.87, 2486.2]],
    doors: [
      { on: [[-71.89, 2484.34], [-84.87, 2486.2]], s: 6.56, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-75.75, 2487.61, 494.79]]
  },
  {
    // A small stable of 1900 at Clavadeleralpstrasse 18 (31 m²) under a saddle roof (ridge 528.5; batch 0 of 11/1748/985).
    // Mapillary has no photograph of it and the web search found none: a rubble foot under silver-grey boards and a door
    // are guessed.
    id: 'w337414028', name: 'the stable at Clavadeleralpstrasse 18',
    exclude: [{ x: 130.2, z: 2559.6, r: 3 }],
    floor: 521.92, storey: 2.65, base: 520.87, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 524.57, colour: C.greyLogs },
    winUpTo: 524.57,
    parts: [
      { ring: [[129.02, 2563.71], [133.16, 2562.7], [131.41, 2555.56], [127.26, 2556.57]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [134.37, 526.54, 2563.43, 132.07, 528.53, 2558.24, 128.28, 526.54, 2564.92],
        [132.07, 528.53, 2558.24, 127.92, 528.53, 2559.26, 128.28, 526.54, 2564.92],
        [128.28, 526.54, 2564.92, 127.92, 528.53, 2559.26, 126.95, 528.53, 2559.5],
        [126.95, 528.53, 2559.5, 127.92, 528.53, 2559.26, 126.06, 527.42, 2555.84],
        [126.06, 527.42, 2555.84, 127.92, 528.53, 2559.26, 132.14, 527.42, 2554.35],
        [127.92, 528.53, 2559.26, 132.07, 528.53, 2558.24, 132.14, 527.42, 2554.35],
        [132.14, 527.42, 2554.35, 132.07, 528.53, 2558.24, 133.04, 528.53, 2558],
        [132.07, 528.53, 2558.24, 134.37, 526.54, 2563.43, 133.04, 528.53, 2558]
      ]
    }],
    outline: [[129.02, 2563.71], [133.16, 2562.7], [131.41, 2555.56], [127.26, 2556.57]],
    doors: [
      { on: [[131.41, 2555.56], [127.26, 2556.57]], s: 2.14, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[127.26, 2556.57], [129.02, 2563.71]], s: 3.68, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An alpine hut (Alphütte) of 1954 at Ischalp 9 (two storeys) under a saddle roof (ridge 333.4; batch 3 of
    // 11/1749/1000, 97 m²). The web search for the Ischalp's huts found the Jschalp's restaurant and other alps; a
    // whitewashed ground floor under silver-grey logs, brown shutters and a timber balcony to the south are guessed after
    // the huts of the Ischalp by the Jakobshornbahn's middle station (about 1880–1940 m).
    id: 'w117012201', name: 'the Alphütte at Ischalp 9',
    exclude: [{ x: 149.3, z: 971.4, r: 3 }],
    floor: 323.96, storey: 3.3, base: 322.91, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 327.26, colour: C.greyLogs },
    parts: [
      { ring: [[145.45, 965.15], [141.99, 972.29], [153.04, 977.65], [156.5, 970.52]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [155.61, 333.42, 974.65, 154.71, 333.42, 974.21, 153.5, 331.21, 978.99],
        [154.71, 333.42, 974.21, 143.66, 333.42, 968.85, 153.5, 331.21, 978.99],
        [153.5, 331.21, 978.99, 143.66, 333.42, 968.85, 140.65, 331.21, 972.75],
        [140.65, 331.21, 972.75, 143.66, 333.42, 968.85, 142.76, 333.42, 968.41],
        [142.76, 333.42, 968.41, 143.66, 333.42, 968.85, 144.99, 330.91, 963.82],
        [144.99, 330.91, 963.82, 143.66, 333.42, 968.85, 157.84, 330.91, 970.05],
        [143.66, 333.42, 968.85, 154.71, 333.42, 974.21, 157.84, 330.91, 970.05],
        [154.71, 333.42, 974.21, 155.61, 333.42, 974.65, 157.84, 330.91, 970.05]
      ]
    }],
    outline: [[145.45, 965.15], [141.99, 972.29], [153.04, 977.65], [156.5, 970.52]],
    balconies: [
      { on: [[141.99, 972.29], [153.04, 977.65]], s0: 0.5, s1: 11.25, floors: [327.26], depth: 1.1, rail: 'timber' }
    ],
    doors: [
      { on: [[153.04, 977.65], [156.5, 970.52]], s: 3.96, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[151.51, 971.66, 334.32]]
  },
  {
    // A stable of 1932 at Ischalp 11 (its address 11.1, 46 m²) under a saddle roof (ridge 333.5; batch 7 of 11/1749/1000).
    // Mapillary has no photograph of it and the web search found none: a rubble foot under silver-grey boards and a door
    // are guessed.
    id: 'w117012285', name: 'the stable at Ischalp 11.1',
    exclude: [{ x: 163.7, z: 953.4, r: 3 }],
    floor: 325.37, storey: 2.94, base: 324.32, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 328.31, colour: C.greyLogs },
    winUpTo: 328.31,
    parts: [
      { ring: [[168.59, 951.59], [162.89, 948.76], [161.84, 951.7], [158.89, 957.11], [161.4, 958.35], [162.82, 955.49], [165.94, 956.95]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [167.87, 333.49, 954.73, 167.2, 333.49, 954.4, 166.28, 332.39, 957.94],
        [166.28, 332.39, 957.94, 167.2, 333.49, 954.4, 163.17, 332.37, 956.48],
        [167.2, 333.49, 954.4, 161.83, 333.49, 951.73, 163.17, 332.37, 956.48],
        [161.74, 331.37, 959.36, 163.17, 332.37, 956.48, 157.86, 331.37, 957.43],
        [163.17, 332.37, 956.48, 161.83, 333.49, 951.73, 157.86, 331.37, 957.43],
        [157.86, 331.37, 957.43, 161.83, 333.49, 951.73, 161.15, 333.49, 951.4],
        [161.15, 333.49, 951.4, 161.83, 333.49, 951.73, 162.46, 332.08, 947.71],
        [162.46, 332.08, 947.71, 161.83, 333.49, 951.73, 169.6, 332.08, 951.25],
        [161.83, 333.49, 951.73, 167.2, 333.49, 954.4, 169.6, 332.08, 951.25],
        [167.2, 333.49, 954.4, 167.87, 333.49, 954.73, 169.6, 332.08, 951.25]
      ]
    }],
    outline: [[168.59, 951.59], [162.89, 948.76], [161.84, 951.7], [158.89, 957.11], [161.4, 958.35], [162.82, 955.49], [165.94, 956.95]],
    doors: [
      { on: [[161.4, 958.35], [162.82, 955.49]], s: 1.6, w: 2.29, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[168.59, 951.59], [162.89, 948.76]], s: 3.18, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An alpine hut (Alphütte) of 1960 at Ischalp 11 (one storey and an attic) under a saddle roof (ridge 335.7; batch 0
    // of 11/1749/1000, 72 m²). Mapillary has no photograph of it and the web search found none: a whitewashed foot under
    // silver-grey logs, green shutters are guessed.
    id: 'w117012239', name: 'the Alphütte at Ischalp 11',
    exclude: [{ x: 166.4, z: 942.4, r: 3 }],
    floor: 324.51, storey: 3.1, base: 323.46, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 330.71, colour: C.greyLogs },
    parts: [
      { ring: [[172.13, 940.82], [165.12, 936.57], [160.54, 944.12], [167.56, 948.37]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [162.05, 335.67, 939.71, 162.9, 335.67, 940.23, 164.78, 333.98, 935.2],
        [164.78, 333.98, 935.2, 162.9, 335.67, 940.23, 173.5, 333.98, 940.49],
        [162.9, 335.67, 940.23, 169.91, 335.67, 944.49, 173.5, 333.98, 940.49],
        [173.5, 333.98, 940.49, 169.91, 335.67, 944.49, 170.77, 335.67, 945],
        [170.77, 335.67, 945, 169.91, 335.67, 944.49, 167.89, 333.84, 949.74],
        [169.91, 335.67, 944.49, 162.9, 335.67, 940.23, 167.89, 333.84, 949.74],
        [167.89, 333.84, 949.74, 162.9, 335.67, 940.23, 159.17, 333.84, 944.46],
        [162.9, 335.67, 940.23, 162.05, 335.67, 939.71, 159.17, 333.84, 944.46]
      ]
    }],
    outline: [[172.13, 940.82], [165.12, 936.57], [160.54, 944.12], [167.56, 948.37]],
    doors: [
      { on: [[167.56, 948.37], [172.13, 940.82]], s: 4.41, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[164.64, 942.33, 336.57]]
  },
  {
    // An alpine hut (Alphütte) at Ischalp 13 (its address 13.1) under a saddle roof over a notched plan (ridge 332.7;
    // batch 0 of 11/1749/1001, 84 m²). Mapillary has no photograph of it and the web search found none: a whitewashed foot
    // under silver-grey logs, brown shutters are guessed.
    id: 'w117012286', name: 'the Alphütte at Ischalp 13.1',
    exclude: [{ x: 175.4, z: 897.6, r: 3 }],
    floor: 322.73, storey: 2.71, base: 321.68, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 328.15, colour: C.greyLogs },
    parts: [
      { ring: [[181.82, 896.96], [172.63, 891.29], [168.89, 897.34], [173.2, 900.02], [172.59, 901], [177.47, 904.01]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [169.43, 332.69, 894.57, 170.28, 332.69, 895.1, 172.31, 330.89, 889.91],
        [172.31, 330.89, 889.91, 170.28, 332.69, 895.1, 183.2, 330.89, 896.64],
        [170.28, 332.69, 895.1, 179.47, 332.69, 900.78, 183.2, 330.89, 896.64],
        [183.2, 330.89, 896.64, 179.47, 332.69, 900.78, 180.32, 332.69, 901.3],
        [180.32, 332.69, 901.3, 179.47, 332.69, 900.78, 177.79, 331.11, 905.39],
        [171.22, 331.11, 901.33, 177.79, 331.11, 905.39, 171.83, 331.49, 900.34],
        [177.79, 331.11, 905.39, 179.47, 332.69, 900.78, 171.83, 331.49, 900.34],
        [179.47, 332.69, 900.78, 170.28, 332.69, 895.1, 171.83, 331.49, 900.34],
        [171.83, 331.49, 900.34, 170.28, 332.69, 895.1, 167.52, 331.5, 897.66],
        [170.28, 332.69, 895.1, 169.43, 332.69, 894.57, 167.52, 331.5, 897.66]
      ]
    }],
    outline: [[181.82, 896.96], [172.63, 891.29], [168.89, 897.34], [173.2, 900.02], [172.59, 901], [177.47, 904.01]],
    doors: [
      { on: [[177.47, 904.01], [181.82, 896.96]], s: 4.14, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[172.77, 897.69, 333.59]]
  },
  {
    // A hut of 1969 at Clavadeleralpstrasse 25 (one storey and an attic) under a saddle roof (ridge 489.9; batch 0 of
    // 11/1749/991, 55 m²). Mapillary has no photograph of it and the web search found none: a whitewashed foot under
    // silver-grey logs is guessed after the alps of the Clavadeleralp and the Jakobshorn's alps (about 2020–2140 m).
    id: 'w328492023', name: 'the hut at Clavadeleralpstrasse 25',
    exclude: [{ x: 179.4, z: 1889.4, r: 3 }],
    floor: 481.25, storey: 3.3, base: 480.2, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 484.55, colour: C.greyLogs },
    parts: [
      { ring: [[178.05, 1894.55], [184.2, 1891.48], [180.64, 1884.34], [174.49, 1887.4]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [184.06, 489.86, 1888.96, 183.17, 489.86, 1889.41, 185.54, 488.56, 1891.93],
        [183.17, 489.86, 1889.41, 177.01, 489.86, 1892.47, 185.54, 488.56, 1891.93],
        [185.54, 488.56, 1891.93, 177.01, 489.86, 1892.47, 177.6, 488.56, 1895.89],
        [177.6, 488.56, 1895.89, 177.01, 489.86, 1892.47, 176.12, 489.86, 1892.91],
        [176.12, 489.86, 1892.91, 177.01, 489.86, 1892.47, 173.15, 488.26, 1886.96],
        [173.15, 488.26, 1886.96, 177.01, 489.86, 1892.47, 181.09, 488.26, 1883],
        [177.01, 489.86, 1892.47, 183.17, 489.86, 1889.41, 181.09, 488.26, 1883],
        [183.17, 489.86, 1889.41, 184.06, 489.86, 1888.96, 181.09, 488.26, 1883]
      ]
    }],
    outline: [[178.05, 1894.55], [184.2, 1891.48], [180.64, 1884.34], [174.49, 1887.4]],
    doors: [
      { on: [[184.2, 1891.48], [180.64, 1884.34]], s: 3.99, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[180.88, 1889.54, 490.76]]
  },
  {
    // The Clavadeler Alp without an address in the register: the house and barn under a saddle roof over an L-shaped plan
    // (ridge 517.4; batch 3 of 11/1749/991, 424 m²) and the long low stable to the south-west, whose survey has a flat
    // block (top 509.9; batch 4, without an OpenStreetMap footprint of its own) standing for its roof: a roof of one
    // gentle pitch laid over it, falling from the block's top against the house to 1.4 m under it at the south-west. Web
    // photographs of the Clavadeler Alp's restaurant show a long low stable under a red roof, a house of grey rubble stone
    // with dark logs over it and a barn of dark boards under brown roofs; the look of the hamlet is taken from them
    // (fairly sure: the long low part, the house and the barn match the survey's outlines). Grey rubble stone on the
    // ground floor, dark logs over it, a brown roof; the stable whitewashed.
    id: 'w328492021', name: 'the Clavadeler Alp (its house, barn and stable)',
    exclude: [{ x: 246.3, z: 1940.4, r: 3 }, { x: 255.5, z: 1919.6, r: 3 }],
    floor: 502.18, storey: 2.6, base: 501.13, colour: C.stoneGrey, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 509.98, colour: C.logs },
    parts: [
      { ring: [[242.77, 1932.3], [251.22, 1914.71], [249.96, 1914.1], [255.87, 1901.8], [268.13, 1907.69], [253.76, 1937.59]], roof: 0 },
      { ring: [[242.77, 1932.3], [235.87, 1946.57], [247.94, 1952.37], [256.57, 1934.41]], roof: 1, colour: C.white }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [254.23, 513.59, 1938.92, 251.51, 516.62, 1936.5, 251.08, 516.62, 1937.41],
        [251.08, 516.62, 1937.41, 251.51, 516.62, 1936.5, 241.43, 513.59, 1932.77],
        [251.22, 513.87, 1914.71, 250.32, 513.59, 1914.28, 250.79, 513.87, 1915.61],
        [250.32, 513.59, 1914.28, 241.43, 513.59, 1932.77, 250.79, 513.87, 1915.61],
        [241.43, 513.59, 1932.77, 251.51, 516.62, 1936.5, 250.79, 513.87, 1915.61],
        [250.79, 513.87, 1915.61, 251.51, 516.62, 1936.5, 259.53, 516.62, 1919.82],
        [259.53, 516.62, 1919.82, 251.51, 516.62, 1936.5, 261.78, 514.46, 1920.9],
        [251.51, 516.62, 1936.5, 254.23, 513.59, 1938.92, 261.78, 514.46, 1920.9],
        [266.41, 514.46, 1911.28, 261.78, 514.46, 1920.9, 267.31, 513.59, 1911.71],
        [261.78, 514.46, 1920.9, 254.23, 513.59, 1938.92, 267.31, 513.59, 1911.71],
        [266.26, 517.4, 1905.68, 265.82, 517.4, 1906.59, 269.46, 514.37, 1907.23],
        [262.68, 514.37, 1921.33, 269.46, 514.37, 1907.23, 261.78, 515.22, 1920.9],
        [269.46, 514.37, 1907.23, 265.82, 517.4, 1906.59, 261.78, 515.22, 1920.9],
        [261.78, 515.22, 1920.9, 265.82, 517.4, 1906.59, 259.48, 517.4, 1919.79],
        [259.48, 517.4, 1919.79, 265.82, 517.4, 1906.59, 250.79, 514.97, 1915.61],
        [248.62, 514.37, 1914.57, 250.79, 514.97, 1915.61, 255.4, 514.37, 1900.47],
        [250.79, 514.97, 1915.61, 265.82, 517.4, 1906.59, 255.4, 514.37, 1900.47],
        [265.82, 517.4, 1906.59, 266.26, 517.4, 1905.68, 255.4, 514.37, 1900.47]
      ]
    }, {
      skin: 'brown',
      tris: [
        [242.77, 509.9, 1932.3, 235.87, 508.5, 1946.57, 247.94, 508.5, 1952.37],
        [242.77, 509.9, 1932.3, 247.94, 508.5, 1952.37, 256.57, 509.9, 1934.41]
      ]
    }],
    steps: [
      [261.78, 514.46, 1920.9, 261.78, 515.22, 1920.9, 259.54, 516.62, 1919.82],
      [261.78, 515.22, 1920.9, 259.48, 517.4, 1919.79, 259.54, 516.62, 1919.82],
      [259.48, 517.4, 1919.79, 250.79, 514.97, 1915.61, 259.54, 516.62, 1919.82],
      [259.54, 516.62, 1919.82, 250.79, 514.97, 1915.61, 250.79, 513.87, 1915.61]
    ],
    outline: [[255.38, 1934.23], [268.13, 1907.69], [255.87, 1901.8], [249.96, 1914.1], [251.22, 1914.71], [242.77, 1932.3], [235.87, 1946.57], [247.94, 1952.37], [256.57, 1934.41]],
    balconies: [
      { on: [[253.76, 1937.59], [268.13, 1907.69]], s0: 4, s1: 32.5, floors: [507.38, 509.98], depth: 1.3, rail: 'timber' },
      { on: [[253.76, 1937.59], [268.13, 1907.69]], s0: 18.75, s1: 32.5, floors: [512.58], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[251.22, 1914.71], [242.77, 1932.3]], s: 9.76, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[263.08, 1910.23, 518.3]]
  },
  {
    // A building of 1997 at Jakobshorn 15 (its address 15.1) under two saddle roofs (ridges 521.0 and 522.8; batches 2 and
    // 0 of 11/1749/990, 162 m²) south of the Clavadeler Alp. Mapillary has no photograph of it and the web search found
    // none: a whitewashed ground floor under larch boards is guessed after the alp's newer buildings.
    id: 'w328492020', name: 'the building at Jakobshorn 15.1',
    exclude: [{ x: 250.6, z: 2008.3, r: 3 }, { x: 254.3, z: 2004.3, r: 3 }],
    floor: 512.56, storey: 2.83, base: 511.51, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 518.22, colour: C.larch },
    parts: [
      { ring: [[247.05, 2003.04], [243.44, 2007.1], [252.7, 2015.35], [256.31, 2011.29]], roof: 0 },
      { ring: [[256.31, 2011.29], [261.39, 2005.59], [252.13, 1997.34], [247.05, 2003.04]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [248.81, 521.01, 2001.07, 248.44, 521.01, 2000.73, 247.05, 520.27, 2003.04],
        [258.08, 521.01, 2009.32, 256.31, 520.27, 2011.29, 258.45, 521.01, 2009.65],
        [258.45, 521.01, 2009.65, 256.31, 520.27, 2011.29, 252.74, 518.61, 2016.06],
        [256.31, 520.27, 2011.29, 247.05, 520.27, 2003.04, 252.74, 518.61, 2016.06],
        [252.74, 518.61, 2016.06, 247.05, 520.27, 2003.04, 242.73, 518.61, 2007.14],
        [247.05, 520.27, 2003.04, 248.44, 521.01, 2000.73, 242.73, 518.61, 2007.14]
      ]
    }, {
      skin: 'roof',
      tris: [
        [249.4, 522.81, 1999.65, 249.78, 522.81, 1999.99, 252.09, 521.23, 1996.63],
        [252.09, 521.23, 1996.63, 249.78, 522.81, 1999.99, 262.1, 521.23, 2005.55],
        [249.78, 522.81, 1999.99, 259.04, 522.81, 2008.24, 262.1, 521.23, 2005.55],
        [262.1, 521.23, 2005.55, 259.04, 522.81, 2008.24, 259.41, 522.81, 2008.57],
        [259.41, 522.81, 2008.57, 259.04, 522.81, 2008.24, 256.36, 521.23, 2012],
        [259.04, 522.81, 2008.24, 249.78, 522.81, 1999.99, 256.36, 521.23, 2012],
        [256.36, 521.23, 2012, 249.78, 522.81, 1999.99, 246.35, 521.23, 2003.08],
        [249.78, 522.81, 1999.99, 249.4, 522.81, 1999.65, 246.35, 521.23, 2003.08]
      ]
    }],
    outline: [[261.39, 2005.59], [252.13, 1997.34], [243.44, 2007.1], [252.7, 2015.35]],
    doors: [
      { on: [[252.13, 1997.34], [247.05, 2003.04]], s: 3.82, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // A lean-to without an address in the register on the north-east side of the Jschalp's long white building
    // (w117012247, js/jschalp.js) under a roof of one pitch falling from that building's wall (380.7) to the north-east
    // (377.7; batch 2 of 11/1750/1000, outline set by hand: the survey's walls stand on three sides). Mapillary has no
    // photograph of it (no web search for an unnamed building): white render as its neighbour, two grey garage doors to
    // the track and a window row are guessed.
    id: 'w1530502376', name: 'the lean-to by the Jschalp\'s long building',
    exclude: [{ x: 288.6, z: 934.7, r: 3 }],
    floor: 367.74, storey: 3.3, base: 366.69, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: 371.04,
    parts: [
      { ring: [[283, 935.5], [285.5, 930.7], [294.5, 935.4], [291.9, 940.2]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [282.09, 380.71, 935.07, 282.97, 380.71, 935.53, 285.05, 377.66, 929.36],
        [294.97, 377.66, 934.51, 285.05, 377.66, 929.36, 294.5, 378.13, 935.39],
        [285.05, 377.66, 929.36, 282.97, 380.71, 935.53, 294.5, 378.13, 935.39],
        [282.97, 380.71, 935.53, 291.94, 380.71, 940.18, 294.5, 378.13, 935.39]
      ]
    }],
    outline: [[283, 935.5], [285.5, 930.7], [294.5, 935.4], [291.9, 940.2]],
    doors: [
      { on: [[294.5, 935.4], [285.5, 930.7]], s: 2.54, w: 2.8, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[294.5, 935.4], [285.5, 930.7]], s: 7.61, w: 2.8, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A building of 2007 at Clavadeleralpstrasse 28 (308 m²) on the slope south-east of the Clavadeler Alp whose survey
    // has a flat block (top 517.1; batch 2 of 11/1749/991) standing for its roof: a saddle roof of a gentle pitch laid
    // over it (eaves 1.6 m under the block's top). Mapillary has no photograph of it and the web search found none: the
    // alp's new stable is guessed: a rendered foot with a row of windows, dark boards over it, a brown roof, hay doors.
    id: 'w117012214', name: 'the stable at Clavadeleralpstrasse 28',
    exclude: [{ x: 303.4, z: 1910.7, r: 3 }],
    floor: 506.21, storey: 2.97, base: 505.16, colour: C.white, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 509.18, colour: C.barn },
    winUpTo: 509.18,
    parts: [
      { ring: [[290.99, 1913.12], [297.82, 1899.43], [315.83, 1908.42], [309, 1922.11]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [297.6, 515.37, 1898.76, 316.5, 515.37, 1908.2, 312.86, 517.07, 1915.49],
        [297.6, 515.37, 1898.76, 312.86, 517.07, 1915.49, 293.96, 517.07, 1906.05],
        [309.22, 515.37, 1922.78, 290.32, 515.37, 1913.34, 293.96, 517.07, 1906.05],
        [309.22, 515.37, 1922.78, 293.96, 517.07, 1906.05, 312.86, 517.07, 1915.49]
      ]
    }],
    outline: [[290.99, 1913.12], [297.82, 1899.43], [315.83, 1908.42], [309, 1922.11]],
    doors: [
      { on: [[297.82, 1899.43], [290.99, 1913.12]], s: 7.65, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[315.83, 1908.42], [297.82, 1899.43]], s: 10.06, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A hut of 2010 at Clavadeleralpstrasse 24 (one storey) under a saddle roof (ridge 566.9; batch 0 of 11/1750/987, 47
    // m²). Mapillary has no photograph of it and the web search found none: a whitewashed foot under larch boards is
    // guessed.
    id: 'w1530502374', name: 'the hut at Clavadeleralpstrasse 24',
    exclude: [{ x: 333, z: 2398.7, r: 3 }],
    floor: 558.2, storey: 3.3, base: 557.15, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 561.5, colour: C.larch },
    parts: [
      { ring: [[329.84, 2402.47], [336.58, 2401.91], [336.01, 2394.99], [329.26, 2395.55]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [332.88, 566.94, 2403.22, 332.8, 566.94, 2402.22, 328.92, 565.02, 2403.55],
        [328.92, 565.02, 2403.55, 332.8, 566.94, 2402.22, 328.18, 565.02, 2394.64],
        [332.8, 566.94, 2402.22, 332.23, 566.94, 2395.3, 328.18, 565.02, 2394.64],
        [328.18, 565.02, 2394.64, 332.23, 566.94, 2395.3, 332.14, 566.94, 2394.31],
        [332.14, 566.94, 2394.31, 332.23, 566.94, 2395.3, 336.92, 564.96, 2393.91],
        [336.92, 564.96, 2393.91, 332.23, 566.94, 2395.3, 337.66, 564.96, 2402.82],
        [332.23, 566.94, 2395.3, 332.8, 566.94, 2402.22, 337.66, 564.96, 2402.82],
        [332.8, 566.94, 2402.22, 332.88, 566.94, 2403.22, 337.66, 564.96, 2402.82]
      ]
    }],
    outline: [[329.84, 2402.47], [336.58, 2401.91], [336.01, 2394.99], [329.26, 2395.55]],
    doors: [
      { on: [[336.01, 2394.99], [329.26, 2395.55]], s: 3.39, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // A flat-roofed building of 2008 at Ischalp 2 (top 387.2; batch 1 of 11/1750/1000, 124 m²) east of the Jschalp, the
    // slope 5 m high along it. Mapillary has no photograph of it and the web search found none: a store of larch boards on
    // a concrete foot with two grey doors on its downhill side is guessed.
    id: 'w117012306', name: 'the building at Ischalp 2',
    exclude: [{ x: 338.9, z: 963.9, r: 3 }],
    floor: 380.12, storey: 3.3, base: 379.07, colour: C.freshLarch, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.8,
    winUpTo: 383.42,
    parts: [
      { ring: [[342, 960.86], [343.8, 961.83], [341.97, 965.23], [345.93, 967.36], [343.14, 972.56], [332.02, 966.58], [338.09, 955.29], [343.44, 958.17]], top: 387.15 }
    ],
    roofs: [],
    outline: [[342, 960.86], [343.8, 961.83], [341.97, 965.23], [345.93, 967.36], [343.14, 972.56], [332.02, 966.58], [338.09, 955.29], [343.44, 958.17]],
    cornice: { out: 0.3, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[338.09, 955.29], [332.02, 966.58]], s: 3.2, w: 3, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[338.09, 955.29], [332.02, 966.58]], s: 9.61, w: 3, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // The Restaurant Fuxägufer on the Ischmäder (Jakobshorn 14, 1995) under a saddle roof over its main hall (ridge 597.7;
    // batch 0 of 11/1751/989, 393 m²) and the flat-roofed block of its terrace to the north-west (top 591.1; batch 1,
    // without an OpenStreetMap footprint of its own). Web photographs of the Fuxägufer (sure: its name, the ski slope)
    // show a chalet of round honey-brown logs all over, a balcony with a pale railing, a wide timber deck; built after
    // them, the terrace block's roof a deck with a timber parapet.
    id: 'w328492019', name: 'Restaurant Fuxägufer (Ischmäder, Jakobshorn 14)',
    exclude: [{ x: 523.5, z: 2192.3, r: 3 }, { x: 533, z: 2179.4, r: 3 }],
    floor: 582.61, storey: 2.8, base: 581.56, colour: C.honeyLogs, shutters: SHUTTERS.none, bay: 1, plinth: 0.35, hand: 'fux', extra: true,
    bare: [[[518.75, 2182.96], [542.06, 2189.89]]],
    parts: [
      { ring: [[519.55, 2185.86], [520.88, 2186.25], [517.13, 2198.89], [525.28, 2201.31], [529.76, 2186.24], [520.27, 2183.42]], top: 591.07, colour: C.honeyLogs, timber: 'all' },
      { ring: [[521.68, 2173.08], [518.75, 2182.96], [542.06, 2189.89], [547.04, 2173.12], [533.08, 2168.97], [532.37, 2171.37], [524.62, 2169.07], [523.29, 2173.56]], roof: 0, colour: C.honeyLogs, timber: 'all' }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [543.48, 597.73, 2185.12, 520.16, 597.73, 2178.2, 518.44, 594.44, 2183.13],
        [518.44, 594.44, 2183.13, 520.16, 597.73, 2178.2, 519.92, 597.73, 2178.12],
        [519.92, 597.73, 2178.12, 520.16, 597.73, 2178.2, 521.51, 595.24, 2172.77],
        [521.51, 595.24, 2172.77, 520.16, 597.73, 2178.2, 523.12, 595.24, 2173.25],
        [524.45, 593.16, 2168.76, 523.12, 595.24, 2173.25, 532.2, 593.16, 2171.06],
        [523.12, 595.24, 2173.25, 520.16, 597.73, 2178.2, 532.2, 593.16, 2171.06],
        [520.16, 597.73, 2178.2, 543.48, 597.73, 2185.12, 532.2, 593.16, 2171.06],
        [532.91, 592.04, 2168.66, 532.2, 593.16, 2171.06, 547.36, 592.04, 2172.95],
        [532.2, 593.16, 2171.06, 543.48, 597.73, 2185.12, 547.36, 592.04, 2172.95],
        [547.36, 592.04, 2172.95, 543.48, 597.73, 2185.12, 543.72, 597.73, 2185.19],
        [543.72, 597.73, 2185.19, 543.48, 597.73, 2185.12, 542.23, 594.44, 2190.2],
        [543.48, 597.73, 2185.12, 518.44, 594.44, 2183.13, 542.23, 594.44, 2190.2]
      ]
    }],
    outline: [[521.68, 2173.08], [518.75, 2182.96], [520.27, 2183.41], [519.55, 2185.86], [520.88, 2186.25], [517.13, 2198.89], [525.28, 2201.31], [529.76, 2186.24], [542.06, 2189.89], [547.04, 2173.12], [533.08, 2168.97], [532.37, 2171.37], [524.62, 2169.07], [523.29, 2173.56]],
    doors: [
      { on: [[524.62, 2169.07], [523.29, 2173.56]], s: 2.34, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[527.99, 2181.46, 598.63]]
  },
  {
    // A building the register calls the Golf Club's restaurant (Mattastrasse 25, 1950, one storey) east of its clubhouse
    // (w37390893, js/mattastrasse-2.js) under a roof of one pitch (1.4 to 0.4; batch 6 of 11/1753/1012, 55 m²). Web
    // photographs of the clubhouse (sure for the clubhouse, not for this annex) show white render, green shutters and a
    // brown roof with a timber gable; this house is built in that look.
    id: 'w1527846277', name: 'the Golf Club\'s restaurant house (Mattastrasse 25)',
    exclude: [{ x: 806.3, z: -370.4, r: 3 }],
    floor: -7.04, storey: 3.3, base: -8.09, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[800.48, -370.34], [809.55, -365.61], [812.06, -370.42], [802.98, -375.15]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [800.48, 0.36, -370.34, 809.55, 0.36, -365.61, 802.98, 1.41, -375.15],
        [802.98, 1.41, -375.15, 809.55, 0.36, -365.61, 812.06, 1.41, -370.42]
      ]
    }],
    outline: [[800.48, -370.34], [809.55, -365.61], [812.06, -370.42], [802.98, -375.15]],
    doors: [
      { on: [[800.48, -370.34], [809.55, -365.61]], s: 5.11, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // A garage of 1982 at Mattastrasse 64 (its address 64.1, 48 m²) under a saddle roof (ridge 1.2; batch 12 of
    // 11/1753/1012). Mapillary has no photograph of it and the web search found none: white render, a brown garage door
    // and a window row are guessed.
    id: 'w124874487', name: 'the garage at Mattastrasse 64.1',
    exclude: [{ x: 887.5, z: -329.9, r: 3 }],
    floor: -6.31, storey: 2.79, base: -7.36, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -3.52,
    parts: [
      { ring: [[891.41, -326.83], [884.11, -326.3], [883.64, -332.91], [890.93, -333.44]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [887.64, 1.16, -326.56, 887.16, 1.16, -333.16, 883.88, -0.36, -326.03],
        [883.88, -0.36, -326.03, 887.16, 1.16, -333.16, 883.37, -0.36, -333.14],
        [883.37, -0.36, -333.14, 887.16, 1.16, -333.16, 887.14, 1.16, -333.41],
        [887.14, 1.16, -333.41, 887.16, 1.16, -333.16, 891.16, -0.47, -333.7],
        [891.16, -0.47, -333.7, 887.16, 1.16, -333.16, 891.67, -0.47, -326.6],
        [887.16, 1.16, -333.16, 887.64, 1.16, -326.56, 891.67, -0.47, -326.6],
        [891.67, -0.47, -326.6, 887.64, 1.16, -326.56, 887.66, 1.16, -326.31],
        [887.64, 1.16, -326.56, 883.88, -0.36, -326.03, 887.66, 1.16, -326.31]
      ]
    }],
    outline: [[891.41, -326.83], [884.11, -326.3], [883.64, -332.91], [890.93, -333.44]],
    doors: [
      { on: [[883.64, -332.91], [884.11, -326.3]], s: 3.31, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true }
    ]
  },
  {
    // A stable of 1900 of the farm at Mattastrasse 64 (its address 64.2, 124 m²) under a saddle roof (ridge 1.9; batch 11
    // of 11/1753/1012). Mapillary has no photograph of it and the web search found none: a rubble foot with small windows
    // under dark boards and a hay door are guessed after the farm buildings of the valley floor.
    id: 'w124874511', name: 'the stable at Mattastrasse 64.2',
    exclude: [{ x: 897.9, z: -325.7, r: 3 }],
    floor: -6.05, storey: 2.65, base: -7.1, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -3.4, colour: C.barn },
    winUpTo: -3.4,
    parts: [
      { ring: [[892.13, -331.01], [892.97, -319.52], [903.7, -320.3], [902.87, -331.79]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [900.08, 1.85, -320.04, 899.25, 1.85, -331.53, 891.87, -0.67, -331.25],
        [891.87, -0.67, -331.25, 899.25, 1.85, -331.53, 899.23, 1.85, -331.78],
        [899.23, 1.85, -331.78, 899.25, 1.85, -331.53, 903.1, 0.09, -332.06],
        [899.25, 1.85, -331.53, 900.08, 1.85, -320.04, 903.1, 0.09, -332.06],
        [903.1, 0.09, -332.06, 900.08, 1.85, -320.04, 903.97, 0.09, -320.07],
        [903.97, 0.09, -320.07, 900.08, 1.85, -320.04, 900.1, 1.85, -319.79],
        [900.1, 1.85, -319.79, 900.08, 1.85, -320.04, 892.73, -0.67, -319.26],
        [900.08, 1.85, -320.04, 891.87, -0.67, -331.25, 892.73, -0.67, -319.26]
      ]
    }],
    outline: [[892.13, -331.01], [892.97, -319.52], [903.7, -320.3], [902.87, -331.79]],
    doors: [
      { on: [[903.7, -320.3], [902.87, -331.79]], s: 5.76, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[892.13, -331.01], [892.97, -319.52]], s: 5.76, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The farmhouse at Mattastrasse 64 (two storeys) whose survey has a flat block (top 2.6; batch 14 of 11/1753/1012, 94
    // m²) standing for its roof: a saddle roof laid over it (eaves 2.0 m under the block's top). Mapillary has no
    // photograph of it and the web search found none: a Walser farmhouse is guessed: a white ground floor under dark logs,
    // green shutters, a carved balcony to the south.
    id: 'w1527846274', name: 'the farmhouse at Mattastrasse 64',
    exclude: [{ x: 899.5, z: -337.7, r: 3 }],
    floor: -6.13, storey: 3.18, base: -7.18, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -2.95, colour: C.logs },
    parts: [
      { ring: [[895.23, -343.45], [896.1, -331.37], [903.82, -331.93], [902.94, -344.01]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [903.5, 0.28, -344.65, 904.46, 0.28, -331.37, 900, 2.59, -331.05],
        [903.5, 0.28, -344.65, 900, 2.59, -331.05, 899.04, 2.59, -344.33],
        [895.54, 0.28, -330.73, 894.59, 0.28, -344.01, 899.04, 2.59, -344.33],
        [895.54, 0.28, -330.73, 899.04, 2.59, -344.33, 900, 2.59, -331.05]
      ]
    }],
    outline: [[895.23, -343.45], [896.1, -331.37], [903.82, -331.93], [902.94, -344.01]],
    balconies: [
      { on: [[896.1, -331.37], [903.82, -331.93]], s0: 0.5, s1: 7, floors: [-2.95], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[903.82, -331.93], [902.94, -344.01]], s: 6.06, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[900.56, -335.76, 3.49]]
  },
  {
    // The barn of 1900 of the same farm (its address 64.2 too) south of the stable, under two roofs (ridges -0.8 and -0.2;
    // batches 7 and 0 of 11/1753/1012, batch 0 holding a strip of the shed south of it as well): one outline set by hand
    // under both. Mapillary has no photograph of it and the web search found none: a rubble foot with small windows under
    // dark boards and hay doors are guessed.
    id: 'w1527846273', name: 'the barn at Mattastrasse 64.2',
    exclude: [{ x: 894.6, z: -316, r: 3 }, { x: 900.1, z: -316.3, r: 3 }],
    floor: -6.12, storey: 2.65, base: -7.17, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -3.47, colour: C.barn },
    winUpTo: -3.47,
    parts: [
      { ring: [[892.97, -319.52], [903.7, -320.3], [904.03, -311.04], [901.81, -311.16], [893.08, -311.71]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [893.95, -1.02, -309.64, 893.98, -1.01, -310.15, 892.93, -1.09, -309.61],
        [893.98, -1.01, -310.15, 894.01, -1.01, -310.65, 892.93, -1.09, -309.61],
        [892.77, -1.07, -322.22, 892.52, -1.09, -322.21, 892.97, -1.06, -319.52],
        [892.52, -1.09, -322.21, 892.93, -1.09, -309.61, 892.97, -1.06, -319.52],
        [892.93, -1.09, -309.61, 894.01, -1.01, -310.65, 892.97, -1.06, -319.52],
        [892.97, -1.06, -319.52, 894.01, -1.01, -310.65, 893.11, -1.05, -319.53],
        [893.11, -1.05, -319.53, 894.01, -1.01, -310.65, 896.23, -0.83, -319.76],
        [894.01, -1.01, -310.65, 896.54, -0.83, -310.49, 896.23, -0.83, -319.76],
        [903.96, -0.43, -309.98, 904.28, -0.44, -309.98, 903.98, -0.43, -310.22],
        [903.98, -0.43, -310.22, 904.28, -0.44, -309.98, 904, -0.43, -310.68],
        [904, -0.43, -310.68, 904.28, -0.44, -309.98, 904.03, -0.43, -311.04],
        [900.25, -0.32, -310.26, 900.29, -0.32, -310.97, 896.54, -0.21, -310.49],
        [895.98, -0.2, -319.74, 896.29, -0.2, -310.5, 896.23, -0.21, -319.76],
        [896.29, -0.2, -310.5, 896.54, -0.21, -310.49, 896.23, -0.21, -319.76],
        [896.54, -0.21, -310.49, 900.29, -0.32, -310.97, 896.23, -0.21, -319.76],
        [896.23, -0.21, -319.76, 900.29, -0.32, -310.97, 903.69, -0.43, -320.3],
        [900.29, -0.32, -310.97, 903.99, -0.43, -311.04, 903.69, -0.43, -320.3],
        [903.99, -0.43, -311.04, 904.03, -0.43, -311.04, 903.69, -0.43, -320.3],
        [903.69, -0.43, -320.3, 904.03, -0.43, -311.04, 903.7, -0.43, -320.3],
        [904.03, -0.43, -311.04, 904.28, -0.44, -309.98, 903.7, -0.43, -320.3],
        [904.28, -0.44, -309.98, 903.86, -0.44, -322.7, 903.7, -0.43, -320.3],
        [903.7, -0.43, -320.3, 903.86, -0.44, -322.7, 903.68, -0.43, -320.58],
        [903.68, -0.43, -320.58, 903.86, -0.44, -322.7, 903.55, -0.43, -322.44],
        [903.55, -0.43, -322.44, 903.86, -0.44, -322.7, 903.53, -0.43, -322.67]
      ]
    }],
    outline: [[892.97, -319.52], [903.7, -320.3], [904.03, -311.04], [901.81, -311.16], [893.08, -311.71]],
    doors: [
      { on: [[904.03, -311.04], [903.7, -320.3]], s: 4.63, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[903.7, -320.3], [892.97, -319.52]], s: 5.38, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The southern building of the farm at Mattastrasse 64 (no address in the register) under two roofs (ridges 0.2 and
    // 0.9; batches 13 and 5 of 11/1753/1012, 94 m²). Mapillary has no photograph of it and the web search found none: a
    // rubble foot under dark boards and a hay door are guessed.
    id: 'w1527846272', name: 'the shed of the farm at Mattastrasse 64',
    exclude: [{ x: 897.4, z: -308.1, r: 3 }, { x: 902, z: -307.5, r: 3 }],
    floor: -6.15, storey: 2.65, base: -7.2, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -3.5, colour: C.barn },
    winUpTo: -3.5,
    parts: [
      { ring: [[901.8, -310.99], [901.81, -311.16], [893.08, -311.71], [892.81, -307.37], [894.59, -307.26], [894.43, -304.78], [901.39, -304.35], [901.41, -304.71], [899.93, -305.09], [900.29, -310.97]], roof: 0 },
      { ring: [[898.88, -304.33], [899.33, -311.13], [905, -311.04], [904.52, -302.88]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [901.8, 0.16, -310.99, 901.81, 0.16, -311.16, 900.29, -0.06, -310.97],
        [901.41, 0.16, -304.71, 899.93, -0.06, -305.09, 901.39, 0.16, -304.35],
        [901.39, 0.16, -304.35, 899.93, -0.06, -305.09, 894.43, -0.83, -304.78],
        [899.93, -0.06, -305.09, 899.95, -0.06, -305.44, 894.43, -0.83, -304.78],
        [894.43, -0.83, -304.78, 899.95, -0.06, -305.44, 894.59, -0.83, -307.26],
        [899.95, -0.06, -305.44, 900.25, -0.06, -310.26, 894.59, -0.83, -307.26],
        [892.81, -1.08, -307.37, 894.59, -0.83, -307.26, 893.08, -1.08, -311.71],
        [894.59, -0.83, -307.26, 900.25, -0.06, -310.26, 893.08, -1.08, -311.71],
        [900.25, -0.06, -310.26, 900.29, -0.06, -310.97, 893.08, -1.08, -311.71],
        [900.29, -0.06, -310.97, 901.81, 0.16, -311.16, 893.08, -1.08, -311.71]
      ]
    }, {
      skin: 'slate',
      tris: [
        [899.35, 0.93, -311.95, 898.88, 0.93, -304.33, 905.09, 0.74, -312.06],
        [905.09, 0.74, -312.06, 898.88, 0.93, -304.33, 904.52, 0.74, -302.88]
      ]
    }],
    outline: [[901.81, -311.09], [901.81, -311.16], [893.08, -311.71], [892.81, -307.37], [894.59, -307.26], [894.43, -304.78], [898.89, -304.5], [898.88, -304.33], [904.52, -302.88], [905, -311.04]],
    doors: [
      { on: [[904.52, -302.88], [905, -311.04]], s: 4.09, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[901.81, -311.16], [893.08, -311.71]], s: 4.37, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable of 1758 at Dischmastrasse 46 (its address 46.1) under a saddle roof (ridge 3.5; batch 14 of 11/1754/1014,
    // 63 m²), against the stable js/schwarzhornweg.js rebuilt west of it. The survey's walls close only on three sides;
    // its outline set by hand on them. Mapillary has no photograph of it and the web search found none: a rubble foot with
    // small windows under dark boards and a hay door are guessed.
    id: 'w126895502', name: 'the stable at Dischmastrasse 46.1',
    exclude: [{ x: 950.2, z: -595.9, r: 3 }],
    floor: -6.99, storey: 2.89, base: -8.04, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -4.1, colour: C.barn },
    winUpTo: -4.1,
    parts: [
      { ring: [[945.26, -599.94], [955.52, -598.34], [954.56, -592.19], [944.3, -593.79]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [954.36, 2.59, -592.37, 955, 3.51, -594.99, 953.7, 2.3, -591.61],
        [944.03, 2.04, -592.36, 953.11, 2.04, -590.94, 944.15, 2.3, -593.1],
        [944.15, 2.3, -593.1, 953.11, 2.04, -590.94, 944.52, 3.08, -595.35],
        [953.11, 2.04, -590.94, 953.7, 2.3, -591.61, 944.52, 3.08, -595.35],
        [953.7, 2.3, -591.61, 955, 3.51, -594.99, 944.52, 3.08, -595.35],
        [944.52, 3.08, -595.35, 955, 3.51, -594.99, 944.72, 3.51, -596.59],
        [944.72, 3.51, -596.59, 955, 3.51, -594.99, 945.26, 2.03, -599.94],
        [945.38, 1.7, -600.68, 945.26, 2.03, -599.94, 956.38, 1.7, -598.96],
        [945.26, 2.03, -599.94, 955, 3.51, -594.99, 956.38, 1.7, -598.96],
        [956.38, 1.7, -598.96, 955, 3.51, -594.99, 955.74, 3.51, -594.87],
        [955, 3.51, -594.99, 954.36, 2.59, -592.37, 955.74, 3.51, -594.87],
        [955.23, 2.37, -591.6, 955.74, 3.51, -594.87, 954.56, 2.54, -592.19],
        [955.74, 3.51, -594.87, 954.36, 2.59, -592.37, 954.56, 2.54, -592.19]
      ]
    }],
    outline: [[945.26, -599.94], [955.52, -598.34], [954.56, -592.19], [944.3, -593.79]],
    doors: [
      { on: [[955.52, -598.34], [945.26, -599.94]], s: 5.19, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  }
];
lowerHouses('clavadeleralp', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

/**
 * The buildings the survey has under today's ground (the terrain model runs over them): their batches taken out, their
 * OpenStreetMap footprints given no walls (js/landmarks.js), nothing drawn
 */
export const BURIED = [
  { id: 'w425943697', name: 'the low building between the Berghotel Schatzalp and the top station of the Schatzalpbahn', exclude: [{ x: -1127.6, z: -577, r: 3 }, { x: -1117.4, z: -579.5, r: 3 }] },
  { id: 'w724269445', name: 'the building at Bolgenstrasse 32.2', exclude: [{ x: -517.1, z: 1291.1, r: 3 }] },
  { id: 'w328492017', name: 'the building at Jakobshorn 11.1', exclude: [{ x: 488.9, z: 2220.6, r: 3 }] }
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
 * OpenStreetMap does not have (js/clavadeleralp.js gives it colliders of its own)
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
  schatzalp: [-1240, 333, -640, -1275, 321, -598], clavadeleralp: [215, 507, 1965, 262, 511, 1925],
  mattastrasse64: [860, -1, -300, 898, -2, -325], ischalp: [120, 321, 990, 160, 329, 950],
  fuxaegufer: [480, 580, 2150, 530, 590, 2182], clavadeleralpstrasse: [-120, 482, 2440, -160, 471, 2430]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
