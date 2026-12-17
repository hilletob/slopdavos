// The small buildings along the Dischmastrasse, the Schwarzhornweg, the Schiaweg and the Spinnelenweg in Davos Dorf
// (js/schwarzhornweg.js): the garages and carports below the Promenade at the Aelastrasse and the two houses above them, the
// houses on the Alteinring, the Horlaubenstrasse, the Talstrasse and the Promenade, the farms, stables, garages and annexes
// along the Dischmastrasse from the level crossing to the Dischma, the double house on the Spinnelenweg and the terraced
// rows of the Solaria and the Büelweg: the small houses, annexes, garages and sheds the earlier rounds left between their
// bigger neighbours, thirty-three buildings OpenStreetMap has (eleven more it draws apart taken into them) and one it lacks,
// by hand in one module, each its surveyed volumes, its roofs and its look, and one building under the ground. Pure data and
// frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Where one batch holds several footprints
// OpenStreetMap draws apart (the carports at Promenade 119a, the farmhouse at Dischmastrasse 29 and its wing, the double
// house at Spinnelenweg 5 and 7, the terraced rows of the Solaria and the Büelweg) the house takes them all. Names, years and
// storeys from the Swiss building register. The row of eight terraced houses at Solaria 38–42 and its neighbours, one batch
// 60 m long over eight footprints (11/1755/1016 batch 8), is a whole block and stays as it was.
// Photographs: Mapillary's street views (2013–2025) show the yellow house at Aelastrasse 5 from the Aelastrasse (its
// north-east corner, fairly sure), and, not certain, the white flat-roofed house at Horlaubenstrasse 1 and the Brigitta at
// Dischmastrasse 28; the others they show only behind trees and neighbours. Web searches by name and address (ten: the house
// Tutein, the Brigitta, Horlaubenstrasse 1, Promenade 126, Talstrasse 57d, Spinnelenweg 11, the Solaria, the Büelweg,
// Dischmastrasse 22 and 13) found for the Solaria and the Büelweg an aerial view, a plan and holiday flats' photographs of the
// quarter's white flat-roofed rows with dark timber balconies (fairly sure of the quarter, not of the row), and for the
// others other houses. All the others are built in their street's style, and each house's note says what is guessed.
// The quarter: farms of about 1900 along the Dischmastrasse with their white rendered houses, dark log gables and stables of
// dark boards, garages and annexes of the 1970s–2010s beside them, houses of about 1900 in yellow, cream and ochre render on
// the bank below the Promenade, and the white flat-roofed rows of the Solaria quarter of the 1960s.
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
  orange: [0.58, 0.3, 0.15], sage: [0.44, 0.47, 0.42],
  paleConcrete: [0.38, 0.38, 0.37], paleLarch: [0.44, 0.26, 0.1]
};
// The shutters' kinds (the walls' material draws them beside every window): none, green, white, brown, red; 5: none and
// the frames anthracite (the houses of today)
export const SHUTTERS = { none: 0, green: 1, white: 2, brown: 3, red: 4, dark: 5 };
// The atlas of the names on the walls (js/schwarzhornweg.js paints it, a house's `letters` put them on): the shield of the
// house Felina; cells [x, y, w, h] in px, each in its letters' proportions
export const ATLAS_SIZE = [128, 128];
export const ATLAS = { felina: [0, 0, 90, 128] };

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
    // A row of garages under a flat roof of 18.3 (batch 6 of 11/1750/1018) dug into the bank below the Promenade: two
    // storeys over the lane on its south-east, its roof level with the slope on its north-west. No photograph found:
    // Mapillary's views of 2013 up the Aelastrasse show only the trees before it. Grey render, five brown garage doors and
    // a row of small windows are guessed.
    id: 'w1179831834', name: 'the garages at Promenade 119a.1',
    exclude: [{ x: 382.7, z: -931.6, r: 3 }],
    floor: 9.88, storey: 2.7, base: 8.83, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: 12.58,
    parts: [
      { ring: [[370.22, -938.74], [390.57, -919.63], [395.07, -924.47], [374.74, -943.56]], top: 18.28 }
    ],
    roofs: [],
    outline: [[370.22, -938.74], [390.57, -919.63], [395.07, -924.47], [374.74, -943.56]],
    cornice: { out: 0.3, thick: 0.22, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[395.07, -924.47], [374.74, -943.56]], s: 3.35, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true },
      { on: [[395.07, -924.47], [374.74, -943.56]], s: 8.65, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true },
      { on: [[395.07, -924.47], [374.74, -943.56]], s: 13.94, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true },
      { on: [[395.07, -924.47], [374.74, -943.56]], s: 19.24, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true },
      { on: [[395.07, -924.47], [374.74, -943.56]], s: 24.54, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true }
    ]
  },
  {
    // The next row of garages east of it under a flat roof of 16.0 (batch 10 of 11/1751/1017). No photograph found: grey
    // render, three brown garage doors and a row of small windows are guessed.
    id: 'w1179831833', name: 'the garages at Promenade 119a',
    exclude: [{ x: 397.6, z: -915.2, r: 3 }],
    floor: 8.75, storey: 3.3, base: 7.7, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: 12.05,
    parts: [
      { ring: [[389.59, -918.57], [402.4, -906.65], [406.73, -911.3], [394.4, -923.74]], top: 15.97 }
    ],
    roofs: [],
    outline: [[389.59, -918.57], [402.4, -906.65], [406.73, -911.3], [394.4, -923.74]],
    cornice: { out: 0.3, thick: 0.22, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[406.73, -911.3], [394.4, -923.74]], s: 3.5, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true },
      { on: [[406.73, -911.3], [394.4, -923.74]], s: 8.76, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true },
      { on: [[406.73, -911.3], [394.4, -923.74]], s: 14.01, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true }
    ]
  },
  {
    // A house of two storeys (Aelastrasse 7) under its saddle roof of 20.2–22.4 (batch 15 of 11/1751/1018). Mapillary's
    // views of 2013 down the Aelastrasse from the north-east show only its roof's edge behind the yellow house at number
    // 5: cream render, green shutters, a timber balcony and a brown roof are guessed.
    id: 'w117012296', name: 'the house at Aelastrasse 7',
    exclude: [{ x: 415.7, z: -926.4, r: 3 }],
    floor: 13.15, storey: 3.3, base: 12.1, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[420.47, -929.67], [412.13, -931.75], [411.19, -927.96], [412.2, -927.71], [410.97, -922.8], [418.3, -920.97]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [411.4, 20.21, -932.96, 416.85, 22.34, -930.58, 417.09, 22.35, -931.55],
        [417.09, 22.35, -931.55, 416.85, 22.34, -930.58, 421.68, 20.38, -930.4],
        [421.68, 20.38, -930.4, 416.85, 22.34, -930.58, 419.03, 20.38, -919.76],
        [416.85, 22.34, -930.58, 414.68, 22.34, -921.87, 419.03, 20.38, -919.76],
        [419.03, 20.38, -919.76, 414.68, 22.34, -921.87, 414.43, 22.34, -920.9],
        [414.43, 22.34, -920.9, 414.68, 22.34, -921.87, 409.76, 20.59, -922.07],
        [409.76, 20.59, -922.07, 414.68, 22.34, -921.87, 410.99, 20.59, -926.98],
        [414.68, 22.34, -921.87, 416.85, 22.34, -930.58, 410.99, 20.59, -926.98],
        [416.85, 22.34, -930.58, 411.4, 20.21, -932.96, 410.99, 20.59, -926.98],
        [410.99, 20.59, -926.98, 411.4, 20.21, -932.96, 409.97, 20.21, -927.23]
      ]
    }],
    outline: [[420.47, -929.67], [412.13, -931.75], [411.19, -927.96], [412.2, -927.71], [410.97, -922.8], [418.3, -920.97]],
    balconies: [
      { on: [[418.3, -920.97], [420.47, -929.67]], s0: 0.5, s1: 8.25, floors: [16.45], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[410.97, -922.8], [418.3, -920.97]], s: 3.78, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[415.29, -928.04, 23.25]]
  },
  {
    // The long flat-roofed carport row of 13.4 at the foot of the garages (batch 4 of 11/1751/1017), over both of
    // OpenStreetMap's carports (w118240510 and w118240539). No photograph found: off-white render, four brown doors and a
    // row of small windows are guessed.
    id: 'w118240510', name: 'the carports at Promenade 119a',
    exclude: [{ x: 413.9, z: -900.9, r: 3 }],
    floor: 7.77, storey: 2.65, base: 6.72, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    also: ['w118240539'],
    winUpTo: 10.42,
    parts: [
      { ring: [[406.73, -911.3], [402.4, -906.65], [422.06, -888.38], [425.39, -891.96]], top: 13.37 }
    ],
    roofs: [],
    outline: [[406.73, -911.3], [402.4, -906.65], [422.06, -888.38], [425.39, -891.96]],
    cornice: { out: 0.3, thick: 0.22, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[425.39, -891.96], [406.73, -911.3]], s: 4.03, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true },
      { on: [[425.39, -891.96], [406.73, -911.3]], s: 10.21, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true },
      { on: [[425.39, -891.96], [406.73, -911.3]], s: 16.66, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true },
      { on: [[425.39, -891.96], [406.73, -911.3]], s: 22.84, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true }
    ]
  },
  {
    // A house of about 1900 (Aelastrasse 5, two storeys) under its saddle roof of 22.2–24.4 (batch 12 of 11/1751/1018).
    // Mapillary's views of 2013 down the Aelastrasse from the north-east (cameras at x 436–444, z -966 to -970, 28–37 m
    // off, looking south-west) show its north-east corner on the left: yellow render, brown shutters, white window frames,
    // a dark roof with a chimney (fairly sure); its south and west sides are guessed.
    id: 'w117012312', name: 'the house at Aelastrasse 5',
    exclude: [{ x: 420.7, z: -943.7, r: 3 }],
    floor: 13.39, storey: 2.93, base: 12.34, colour: C.paleYellow, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[425.85, -948.16], [417.5, -950.43], [416.38, -946.3], [417.51, -945.99], [415.61, -938.91], [422.8, -936.95]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [422.9, 24.45, -950, 422.64, 24.45, -949.03, 427.08, 22.88, -948.87],
        [427.08, 22.88, -948.87, 422.64, 24.45, -949.03, 423.51, 22.88, -935.73],
        [422.64, 24.45, -949.03, 419.6, 24.45, -937.82, 423.51, 22.88, -935.73],
        [423.51, 22.88, -935.73, 419.6, 24.45, -937.82, 419.33, 24.45, -936.86],
        [419.33, 24.45, -936.86, 419.6, 24.45, -937.82, 414.38, 22.61, -938.2],
        [414.38, 22.61, -938.2, 419.6, 24.45, -937.82, 416.29, 22.6, -945.29],
        [419.6, 24.45, -937.82, 422.64, 24.45, -949.03, 416.29, 22.6, -945.29],
        [415.15, 22.18, -945.59, 416.29, 22.6, -945.29, 416.8, 22.18, -951.66],
        [416.29, 22.6, -945.29, 422.64, 24.45, -949.03, 416.8, 22.18, -951.66],
        [422.64, 24.45, -949.03, 422.9, 24.45, -950, 416.8, 22.18, -951.66]
      ]
    }],
    outline: [[425.85, -948.16], [417.5, -950.43], [416.38, -946.3], [417.51, -945.99], [415.61, -938.91], [422.8, -936.95]],
    balconies: [
      { on: [[422.8, -936.95], [425.85, -948.16]], s0: 0.5, s1: 11, floors: [16.32, 19.25], depth: 1.2, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[417.5, -950.43], [416.38, -946.3]], s: 2.14, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[420.78, -945.64, 25.35]]
  },
  {
    // A house of about 1900 (Alteinring 1, two storeys) under a flat roof of 6.7 (batch 13 of 11/1751/1016). No photograph
    // found: ochre render, green shutters, a dark eaves slab and timber balconies to the south are guessed.
    id: 'w116881246', name: 'the house at Alteinring 1',
    exclude: [{ x: 470.3, z: -729.2, r: 3 }],
    floor: -2.12, storey: 2.85, base: -3.17, colour: C.ochre, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[471.74, -719.32], [479.93, -727.63], [468.33, -739.05], [460.59, -731.18], [467.42, -724.45], [466.98, -724]], top: 6.72 }
    ],
    roofs: [],
    outline: [[471.74, -719.32], [479.93, -727.63], [468.33, -739.05], [460.59, -731.18], [467.42, -724.45], [466.98, -724]],
    cornice: { out: 0.4, thick: 0.28, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[471.74, -719.32], [479.93, -727.63]], s0: 0.5, s1: 11, floors: [0.73, 3.58], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[466.98, -724], [471.74, -719.32]], s: 3.34, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house of flats of 1912 (Horlaubenstrasse 1, three storeys) under a flat roof of 19.9 (batch 11 of 11/1751/1018).
    // Mapillary's views of 2013–2014 from the Horlaubenstrasse (cameras at x 461, z -1037, 37 m off, looking south, and at
    // x 529, z -996 from the east, 53 m off) show a white flat-roofed house of three storeys with plain windows in dark
    // frames and no shutters, likely it (not certain); a web search for its address showed other houses. Its south and
    // west sides are guessed.
    id: 'w118240653', name: 'the house at Horlaubenstrasse 1',
    exclude: [{ x: 476.1, z: -1006.7, r: 3 }],
    floor: 8, storey: 2.91, base: 6.95, colour: C.white, shutters: SHUTTERS.none, bay: 1.05, plinth: 0.35,
    parts: [
      { ring: [[474.77, -1000.47], [474.75, -1001.27], [483.99, -1001.47], [483.75, -1011.33], [480.19, -1011.24], [480.15, -1012.79], [468.14, -1012.5], [468.44, -1000.32]], top: 19.92 }
    ],
    roofs: [],
    outline: [[474.77, -1000.47], [474.75, -1001.27], [483.99, -1001.47], [483.75, -1011.33], [480.19, -1011.24], [480.15, -1012.79], [468.14, -1012.5], [468.44, -1000.32]],
    cornice: { out: 0.3, thick: 0.25, colour: [0.55, 0.55, 0.52] },
    doors: [
      { on: [[480.15, -1012.79], [468.14, -1012.5]], s: 6.01, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The house Tutein of 1910 (Alteinring 7, three storeys) under its saddle roof of 3.3–9.2 (batch 5 of 11/1751/1015).
    // No photograph found (a web search for its address showed other houses): white render, dark logs on the top storey
    // and gable, green shutters and carved balconies to the south are guessed.
    id: 'w126895381', name: 'the house Tutein at Alteinring 7',
    exclude: [{ x: 484.3, z: -677.8, r: 3 }],
    floor: -5.46, storey: 2.96, base: -6.51, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 0.46, colour: C.logs },
    parts: [
      { ring: [[476.39, -676.56], [485.99, -670.55], [492.06, -680.23], [484.36, -685.06], [481.42, -680.38], [479.53, -681.57]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [487.19, 9.18, -683.28, 481.12, 9.18, -673.6, 492.75, 3.33, -680.39],
        [492.75, 3.33, -680.39, 481.12, 9.18, -673.6, 486.14, 3.33, -669.86],
        [486.14, 3.33, -669.86, 481.12, 9.18, -673.6, 480.85, 9.18, -673.17],
        [480.85, 9.18, -673.17, 481.12, 9.18, -673.6, 475.7, 3.33, -676.41],
        [479.37, 3.33, -682.25, 475.7, 3.33, -676.41, 481.27, 5.48, -681.07],
        [475.7, 3.33, -676.41, 481.12, 9.18, -673.6, 481.27, 5.48, -681.07],
        [481.12, 9.18, -673.6, 487.19, 9.18, -683.28, 481.27, 5.48, -681.07],
        [481.27, 5.48, -681.07, 487.19, 9.18, -683.28, 484.2, 5.48, -685.75],
        [484.2, 5.48, -685.75, 487.19, 9.18, -683.28, 487.46, 9.18, -683.71],
        [487.19, 9.18, -683.28, 492.75, 3.33, -680.39, 487.46, 9.18, -683.71]
      ]
    }],
    outline: [[476.39, -676.56], [485.99, -670.55], [492.06, -680.23], [484.36, -685.06], [481.42, -680.38], [479.53, -681.57]],
    balconies: [
      { on: [[476.39, -676.56], [485.99, -670.55]], s0: 0.5, s1: 10.75, floors: [-2.5, 0.46], depth: 1.3, rail: 'carved' },
      { on: [[476.39, -676.56], [485.99, -670.55]], s0: 2.25, s1: 9, floors: [3.42], depth: 1.3, rail: 'carved' }
    ],
    doors: [
      { on: [[484.36, -685.06], [481.42, -680.38]], s: 2.76, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[483.93, -676.38, 10.08]]
  },
  {
    // A house of flats of 2002 (Talstrasse 57d, three storeys) under a flat roof of 9.0 (batch 12 of 11/1751/1016). No
    // photograph found (a web search for its address showed other houses): white render, larch boards on the top storey,
    // dark frames and glass balconies to the south-west are guessed.
    id: 'w117012300', name: 'the flats at Talstrasse 57d',
    exclude: [{ x: 541.4, z: -791.6, r: 3 }],
    floor: -2.57, storey: 2.82, base: -3.62, colour: C.white, shutters: SHUTTERS.dark, bay: 1.05, plinth: 0.35,
    timber: { from: 5.89, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[547.24, -787.19], [546.23, -787.74], [549.78, -794.32], [538.81, -800.24], [532.91, -789.32], [544.9, -782.85]], top: 9.02 }
    ],
    roofs: [],
    outline: [[547.24, -787.19], [546.23, -787.74], [549.78, -794.32], [538.81, -800.24], [532.91, -789.32], [544.9, -782.85]],
    cornice: { out: 0.3, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[532.91, -789.32], [544.9, -782.85]], s0: 0.5, s1: 13, floors: [0.25, 3.07, 5.89], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[532.91, -789.32], [544.9, -782.85]], s: 6.81, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A house of flats of about 1900 (Promenade 126, three storeys) under its saddle roof of 11.4–14.0 (batch 7 of
    // 11/1752/1018), behind its annex at Promenade 126a (js/spinnelenweg.js). No photograph found (a web search for its
    // address showed other houses): off-white render, larch on the top storey, brown shutters and timber balconies are
    // guessed.
    id: 'w126895408', name: 'the house at Promenade 126',
    exclude: [{ x: 583.6, z: -976, r: 3 }],
    floor: -1.42, storey: 2.65, base: -2.47, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 9.18, colour: C.larch },
    parts: [
      { ring: [[587.22, -970.31], [577.58, -972.85], [579.91, -981.68], [589.54, -979.14]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [585.08, 14.03, -981.87, 584.69, 14.03, -980.42, 591.37, 11.43, -980.21],
        [584.69, 14.03, -980.42, 582.37, 14.03, -971.59, 591.37, 11.43, -980.21],
        [591.37, 11.43, -980.21, 582.37, 14.03, -971.59, 588.28, 11.43, -968.48],
        [588.28, 11.43, -968.48, 582.37, 14.03, -971.59, 581.99, 14.03, -970.14],
        [581.99, 14.03, -970.14, 582.37, 14.03, -971.59, 575.75, 11.43, -971.79],
        [575.75, 11.43, -971.79, 582.37, 14.03, -971.59, 578.84, 11.43, -983.51],
        [582.37, 14.03, -971.59, 584.69, 14.03, -980.42, 578.84, 11.43, -983.51],
        [584.69, 14.03, -980.42, 585.08, 14.03, -981.87, 578.84, 11.43, -983.51]
      ]
    }],
    outline: [[587.22, -970.31], [577.58, -972.85], [579.91, -981.68], [589.54, -979.14]],
    balconies: [
      { on: [[587.22, -970.31], [589.54, -979.14]], s0: 0.5, s1: 8.5, floors: [1.23, 3.88, 6.53, 9.18], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[579.91, -981.68], [577.58, -972.85]], s: 4.57, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[583.13, -977.99, 14.93]]
  },
  {
    // A small annex of 2009 (Dischmastrasse 4.1) under a low saddle roof of 1.3–2.9 (batch 6 of 11/1752/1020) by the level
    // crossing. Mapillary's views from the Dischmastrasse (2013–2025) show it only behind cars and the chalet before it:
    // grey render, dark frames and a door are guessed.
    id: 'w857867784', name: 'the annex at Dischmastrasse 4.1',
    exclude: [{ x: 611.2, z: -1162.8, r: 3 }],
    floor: -3.98, storey: 2.65, base: -5.03, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 1.1, plinth: 0.35,
    modern: true,
    parts: [
      { ring: [[614.93, -1165.35], [608.44, -1166.42], [607.42, -1160.24], [613.91, -1159.17]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [614.94, 2.9, -1162.36, 614.45, 2.9, -1162.44, 614.32, 1.37, -1158.6],
        [614.32, 1.37, -1158.6, 614.45, 2.9, -1162.44, 606.85, 1.37, -1159.83],
        [614.45, 2.9, -1162.44, 607.96, 2.9, -1163.51, 606.85, 1.37, -1159.83],
        [606.85, 1.37, -1159.83, 607.96, 2.9, -1163.51, 607.47, 2.9, -1163.59],
        [607.47, 2.9, -1163.59, 607.96, 2.9, -1163.51, 608.03, 1.25, -1167],
        [608.03, 1.25, -1167, 607.96, 2.9, -1163.51, 615.5, 1.25, -1165.76],
        [607.96, 2.9, -1163.51, 614.45, 2.9, -1162.44, 615.5, 1.25, -1165.76],
        [614.45, 2.9, -1162.44, 614.94, 2.9, -1162.36, 615.5, 1.25, -1165.76]
      ]
    }],
    outline: [[614.93, -1165.35], [608.44, -1166.42], [607.42, -1160.24], [613.91, -1159.17]],
    doors: [
      { on: [[614.93, -1165.35], [608.44, -1166.42]], s: 3.29, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A house of 1961 (Dischmastrasse 22, three storeys) under its saddle roofs of 0.5–4.3 and 2.0–4.0 (batches 16 and 2
    // of 11/1753/1019), and the flat-roofed garage of -2.7 and -2.3 east of it that OpenStreetMap lacks (batch 12). No
    // photograph found (a web search for its address showed other houses): white render, larch on the top storey, brown
    // shutters, timber balconies and a grey garage with a brown door are guessed.
    id: 'w126895434', name: 'the house at Dischmastrasse 22',
    exclude: [{ x: 730.8, z: -1046.8, r: 3 }, { x: 744.9, z: -1046.7, r: 3 }, { x: 724.2, z: -1045.5, r: 3 }],
    floor: -8.63, storey: 3.02, base: -9.68, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -5.61, colour: C.larch },
    parts: [
      { ring: [[724.71, -1050.19], [730.04, -1053.68], [736.75, -1043.39], [731.42, -1039.91]], roof: 0 },
      { ring: [[754.72, -1049.35], [745.95, -1055.81], [739.52, -1052.38], [749.96, -1043.38]], top: -2.74, colour: C.lightGrey, hall: true },
      { ring: [[749.96, -1043.38], [739.52, -1052.38], [734.94, -1046.16], [736.75, -1043.39], [741.23, -1039.35], [745.7, -1037.61]], top: -2.3, colour: C.lightGrey, hall: true },
      { ring: [[728.54, -1044.32], [728.57, -1043.95], [725.98, -1043.75], [726.08, -1042.41], [720.65, -1042.01], [720.16, -1048.49], [725.55, -1048.9]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [726.53, 4.35, -1045.57, 727.36, 4.35, -1046.12, 723.32, 2.15, -1050.49],
        [727.36, 4.35, -1046.12, 732.7, 4.35, -1049.6, 723.32, 2.15, -1050.49],
        [723.32, 2.15, -1050.49, 732.7, 4.35, -1049.6, 730.33, 2.15, -1055.06],
        [730.33, 2.15, -1055.06, 732.7, 4.35, -1049.6, 733.53, 4.35, -1050.15],
        [733.53, 4.35, -1050.15, 732.7, 4.35, -1049.6, 738.14, 0.48, -1043.1],
        [738.14, 0.48, -1043.1, 732.7, 4.35, -1049.6, 731.13, 0.48, -1038.52],
        [732.7, 4.35, -1049.6, 727.36, 4.35, -1046.12, 731.13, 0.48, -1038.52],
        [727.36, 4.35, -1046.12, 726.53, 4.35, -1045.57, 731.13, 0.48, -1038.52]
      ]
    }, {
      skin: 'roof',
      tris: [
        [718.85, 3.97, -1045.87, 720.35, 3.97, -1045.98, 718.55, 2.39, -1049.88],
        [724.95, 2.39, -1050.35, 718.55, 2.39, -1049.88, 724.71, 2.45, -1050.19],
        [718.55, 2.39, -1049.88, 720.35, 3.97, -1045.98, 724.71, 2.45, -1050.19],
        [724.71, 2.45, -1050.19, 720.35, 3.97, -1045.98, 725.55, 2.98, -1048.9],
        [725.55, 2.98, -1048.9, 720.35, 3.97, -1045.98, 727.12, 3.97, -1046.49],
        [729.71, 2.48, -1042.53, 728.54, 3.15, -1044.32, 727.59, 2.48, -1042.37],
        [728.54, 3.15, -1044.32, 727.12, 3.97, -1046.49, 727.59, 2.48, -1042.37],
        [727.12, 3.97, -1046.49, 720.35, 3.97, -1045.98, 727.59, 2.48, -1042.37],
        [727.69, 2, -1041.03, 727.59, 2.48, -1042.37, 719.26, 2, -1040.4],
        [727.59, 2.48, -1042.37, 720.35, 3.97, -1045.98, 719.26, 2, -1040.4],
        [720.35, 3.97, -1045.98, 718.85, 3.97, -1045.87, 719.26, 2, -1040.4]
      ]
    }],
    outline: [[739.52, -1052.38], [734.94, -1046.16], [730.04, -1053.68], [724.71, -1050.19], [725.55, -1048.9], [720.16, -1048.49], [720.65, -1042.01], [726.08, -1042.41], [725.98, -1043.75], [728.57, -1043.95], [728.54, -1044.32], [731.42, -1039.91], [736.75, -1043.39], [741.23, -1039.35], [745.7, -1037.61], [749.96, -1043.38], [754.72, -1049.35], [745.95, -1055.81]],
    balconies: [
      { on: [[731.42, -1039.91], [736.75, -1043.39]], s0: 0.5, s1: 5.75, floors: [-5.61, -2.59], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[720.65, -1042.01], [726.08, -1042.41]], s: 2.72, w: 1.1, colour: [0.22, 0.11, 0.05] },
      { on: [[720.65, -1042.01], [726.08, -1042.41]], s: 2.72, w: 3, colour: [0.2, 0.1, 0.05], garage: true }
    ],
    chimneys: [[721.81, -1045.19, 4.87]]
  },
  {
    // A small flat-roofed building of 2012 (Dischmastrasse 32.5) of -4.2 (batch 3 of 11/1753/1016) in the meadow by the
    // farm at number 32. No photograph found: larch boards, dark frames and a door are guessed.
    id: 'w1527839865', name: 'the annex at Dischmastrasse 32.5',
    exclude: [{ x: 746.4, z: -770.9, r: 3 }],
    floor: -10.25, storey: 2.87, base: -11.3, colour: C.freshLarch, shutters: SHUTTERS.dark, bay: 1.1, plinth: 0.35,
    modern: true,
    parts: [
      { ring: [[750.48, -774.71], [744.06, -775.92], [742.37, -766.94], [748.79, -765.73]], top: -4.21 }
    ],
    roofs: [],
    outline: [[750.48, -774.71], [744.06, -775.92], [742.37, -766.94], [748.79, -765.73]],
    cornice: { out: 0.25, thick: 0.22, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[750.48, -774.71], [744.06, -775.92]], s: 3.27, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A stable (Dischmastrasse 32.8, one storey) under a saddle roof of -1.6 to 0.4 (batch 0 of 11/1753/1015) in the
    // meadow. No photograph found: dark boards over a rendered stable floor, a hay door and a stable door are guessed.
    id: 'w126895401', name: 'the stable at Dischmastrasse 32.8',
    exclude: [{ x: 756, z: -710.8, r: 3 }],
    floor: -10.37, storey: 2.89, base: -11.42, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -7.48, colour: C.barn },
    winUpTo: -7.48,
    parts: [
      { ring: [[761.21, -714.16], [754.14, -716.71], [750.74, -707.3], [757.82, -704.74]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [760.22, 0.39, -709.2, 759.52, 0.39, -709.46, 758.27, -1.58, -703.79],
        [759.52, 0.39, -709.46, 752.44, 0.39, -712.01, 758.27, -1.58, -703.79],
        [758.27, -1.58, -703.79, 752.44, 0.39, -712.01, 749.78, -1.58, -706.84],
        [749.78, -1.58, -706.84, 752.44, 0.39, -712.01, 751.74, 0.39, -712.26],
        [751.74, 0.39, -712.26, 752.44, 0.39, -712.01, 753.69, -1.58, -717.67],
        [753.69, -1.58, -717.67, 752.44, 0.39, -712.01, 762.17, -1.58, -714.61],
        [752.44, 0.39, -712.01, 759.52, 0.39, -709.46, 762.17, -1.58, -714.61],
        [759.52, 0.39, -709.46, 760.22, 0.39, -709.2, 762.17, -1.58, -714.61]
      ]
    }],
    outline: [[761.21, -714.16], [754.14, -716.71], [750.74, -707.3], [757.82, -704.74]],
    doors: [
      { on: [[761.21, -714.16], [754.14, -716.71]], s: 3.76, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[757.82, -704.74], [761.21, -714.16]], s: 5.01, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The farmhouse of about 1900 at Dischmastrasse 32.2 under its saddle roof of -2.9 to 0.1 (batch 10 of 11/1753/1017).
    // No photograph found: white render, dark logs on its upper storey and gable, green shutters and a carved balcony are
    // guessed.
    id: 'w126895501', name: 'the farmhouse at Dischmastrasse 32.2',
    exclude: [{ x: 765.7, z: -834.8, r: 3 }],
    floor: -10.05, storey: 3.3, base: -11.1, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -6.75, colour: C.logs },
    parts: [
      { ring: [[771.99, -840.52], [769.53, -827.43], [762.25, -828.79], [762.73, -831.64], [759.31, -832.28], [761.11, -841.85], [765.36, -841.05], [765.49, -841.74]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [768.7, 0.1, -842.16, 768.51, 0.1, -841.18, 773.16, -1.78, -841.32],
        [770.45, -1.78, -826.91, 773.16, -1.78, -841.32, 769.72, -1.47, -827.05],
        [773.16, -1.78, -841.32, 768.51, 0.1, -841.18, 769.72, -1.47, -827.05],
        [768.51, 0.1, -841.18, 766.05, 0.1, -828.08, 769.72, -1.47, -827.05],
        [769.59, -1.47, -826.4, 769.72, -1.47, -827.05, 765.87, 0.1, -827.1],
        [769.72, -1.47, -827.05, 766.05, 0.1, -828.08, 765.87, 0.1, -827.1],
        [765.87, 0.1, -827.1, 766.05, 0.1, -828.08, 761.1, -1.61, -827.99],
        [761.1, -1.61, -827.99, 766.05, 0.1, -828.08, 761.58, -1.63, -830.83],
        [766.05, 0.1, -828.08, 768.51, 0.1, -841.18, 761.58, -1.63, -830.83],
        [758.14, -2.86, -831.48, 761.58, -1.63, -830.83, 760.31, -2.86, -843.01],
        [760.31, -2.86, -843.01, 761.58, -1.63, -830.83, 764.56, -1.34, -842.22],
        [761.58, -1.63, -830.83, 768.51, 0.1, -841.18, 764.56, -1.34, -842.22],
        [768.51, 0.1, -841.18, 768.7, 0.1, -842.16, 764.56, -1.34, -842.22],
        [768.7, 0.1, -842.16, 764.69, -1.34, -842.91, 764.56, -1.34, -842.22]
      ]
    }],
    outline: [[771.99, -840.52], [769.53, -827.43], [762.25, -828.79], [762.73, -831.64], [759.31, -832.28], [761.11, -841.85], [765.36, -841.05], [765.49, -841.74]],
    balconies: [
      { on: [[762.25, -828.79], [769.53, -827.43]], s0: 0.5, s1: 6.75, floors: [-6.75], depth: 1.2, rail: 'carved' },
      { on: [[762.25, -828.79], [769.53, -827.43]], s0: 1, s1: 6.5, floors: [-3.45], depth: 1.2, rail: 'carved' }
    ],
    doors: [
      { on: [[769.53, -827.43], [771.99, -840.52]], s: 6.66, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[766.82, -837.06, 1]]
  },
  {
    // The stable of about 1900 at the farm's south end under a saddle roof of -4.9 to -3.1 (batch 11 of 11/1753/1017). No
    // photograph found: dark boards over a rendered stable floor, a hay door and a stable door are guessed.
    id: 'w1527839866', name: 'the stable at Dischmastrasse 32.2',
    exclude: [{ x: 765.8, z: -844.2, r: 3 }],
    floor: -10.06, storey: 2.65, base: -11.11, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -7.41, colour: C.barn },
    winUpTo: -7.41,
    parts: [
      { ring: [[760.9, -840.71], [760.42, -840.83], [762.09, -847.3], [771.15, -844.97], [770.09, -840.88]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [770.58, -3.8, -840.79, 771.75, -4.94, -845.32, 770.09, -3.8, -840.88],
        [770.09, -3.8, -840.88, 771.75, -4.94, -845.32, 765.49, -3.72, -841.74],
        [765.36, -3.55, -841.05, 765.49, -3.72, -841.74, 761.11, -3.48, -841.85],
        [760.8, -3.08, -840.21, 760.9, -3.2, -840.71, 759.81, -3.08, -840.47],
        [760.9, -3.2, -840.71, 761.11, -3.48, -841.85, 759.81, -3.08, -840.47],
        [759.81, -3.08, -840.47, 761.11, -3.48, -841.85, 761.73, -4.94, -847.91],
        [761.11, -3.48, -841.85, 765.49, -3.72, -841.74, 761.73, -4.94, -847.91],
        [765.49, -3.72, -841.74, 771.75, -4.94, -845.32, 761.73, -4.94, -847.91]
      ]
    }],
    outline: [[760.9, -840.71], [760.42, -840.83], [762.09, -847.3], [771.15, -844.97], [770.09, -840.88]],
    doors: [
      { on: [[770.09, -840.88], [771.15, -844.97]], s: 2.11, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[771.15, -844.97], [762.09, -847.3]], s: 4.68, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of 1953 (Dischmastrasse 13, two storeys) under its saddle roof of -0.1 to 1.9 (batch 6 of 11/1753/1019) and
    // the flat-roofed wing of -3.1 round it (batch 21). Mapillary's views of 2013–2014 along the Dischmastrasse show it
    // only behind the houses before it. No photograph found (a web search for its address showed other houses): cream
    // render, an off-white wing, brown shutters and a timber balcony are guessed.
    id: 'w126895364', name: 'the house at Dischmastrasse 13',
    exclude: [{ x: 781.1, z: -1100.5, r: 3 }, { x: 779.2, z: -1098.7, r: 3 }],
    floor: -8.85, storey: 2.71, base: -9.9, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[778.37, -1094.46], [778.59, -1093.98], [783.37, -1096.13], [786.03, -1090.18], [789.48, -1091.73], [780.91, -1110.82], [772.69, -1107.13], [775.46, -1100.95], [780.68, -1103.21], [783.5, -1096.68]], top: -3.13, colour: C.offWhite },
      { ring: [[783.5, -1096.68], [780.68, -1103.21], [774.93, -1100.72], [777.75, -1094.2]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [773.61, -0.12, -1101.24, 777.63, 1.93, -1101.89, 777.23, 1.93, -1102.81],
        [777.23, 1.93, -1102.81, 777.63, 1.93, -1101.89, 781.2, -0.12, -1104.52],
        [781.2, -0.12, -1104.52, 777.63, 1.93, -1101.89, 784.82, -0.12, -1096.16],
        [777.63, 1.93, -1101.89, 780.45, 1.93, -1095.36, 784.82, -0.12, -1096.16],
        [784.82, -0.12, -1096.16, 780.45, 1.93, -1095.36, 780.85, 1.93, -1094.44],
        [780.85, 1.93, -1094.44, 780.45, 1.93, -1095.36, 777.23, -0.12, -1092.88],
        [780.45, 1.93, -1095.36, 777.63, 1.93, -1101.89, 777.23, -0.12, -1092.88],
        [777.63, 1.93, -1101.89, 773.61, -0.12, -1101.24, 777.23, -0.12, -1092.88]
      ]
    }],
    outline: [[778.37, -1094.46], [778.59, -1093.98], [783.37, -1096.13], [786.03, -1090.18], [789.48, -1091.73], [780.91, -1110.82], [772.69, -1107.13], [775.46, -1100.95], [774.93, -1100.72], [777.75, -1094.2]],
    balconies: [
      { on: [[774.93, -1100.72], [777.75, -1094.2]], s0: 0.5, s1: 6.5, floors: [-6.14, -3.43], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[786.03, -1090.18], [789.48, -1091.73]], s: 1.89, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[777.67, -1099.52, 2.83]]
  },
  {
    // The house of flats Brigitta of about 1900 (Dischmastrasse 28) under its saddle roof of 0.1–2.6 (batch 8 of
    // 11/1753/1017). Mapillary's view of 2013 up the Dischmastrasse from the south-west (camera at x 788, z -902, 32 m
    // off, looking north-east) shows at its left edge a white gabled house with plain windows and no shutters, likely it
    // (not certain); a web search for its name showed other houses. The other sides are guessed.
    id: 'w126895415', name: 'the Brigitta at Dischmastrasse 28',
    exclude: [{ x: 794.9, z: -934.1, r: 3 }],
    floor: -9.17, storey: 3.02, base: -10.22, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[799.08, -927.65], [801.95, -936.95], [790.66, -940.43], [787.79, -931.13]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [796.41, 2.56, -938.66, 793.54, 2.56, -929.36, 799.25, 0.15, -927.33],
        [799.25, 0.15, -927.33, 793.54, 2.56, -929.36, 793.47, 2.56, -929.12],
        [793.47, 2.56, -929.12, 793.54, 2.56, -929.36, 787.48, 0.15, -930.96],
        [793.54, 2.56, -929.36, 796.41, 2.56, -938.66, 787.48, 0.15, -930.96],
        [787.48, 0.15, -930.96, 796.41, 2.56, -938.66, 790.49, 0.15, -940.74],
        [790.49, 0.15, -940.74, 796.41, 2.56, -938.66, 796.48, 2.56, -938.9],
        [796.48, 2.56, -938.9, 796.41, 2.56, -938.66, 802.26, 0.15, -937.11],
        [796.41, 2.56, -938.66, 799.25, 0.15, -927.33, 802.26, 0.15, -937.11]
      ]
    }],
    outline: [[799.08, -927.65], [801.95, -936.95], [790.66, -940.43], [787.79, -931.13]],
    balconies: [
      { on: [[787.79, -931.13], [799.08, -927.65]], s0: 0.5, s1: 11.25, floors: [-6.15, -3.13], depth: 1.2, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[799.08, -927.65], [801.95, -936.95]], s: 4.87, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[795.38, -932.28, 3.46]]
  },
  {
    // A flat-roofed garage of -4.3 (batch 0 of 11/1753/1017) west of the white house of flats with dark gables
    // (js/dischma-row-b.js), no entry in the building register. Mapillary's view of 2013 from the south-west (65 m off)
    // shows only the house behind it. Grey concrete, a brown garage door and a row of small windows are guessed.
    id: 'w1527839864', name: 'the garage west of the white house on the Dischmastrasse',
    exclude: [{ x: 804.1, z: -898.3, r: 3 }],
    floor: -9.65, storey: 2.65, base: -10.7, colour: C.concrete, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -7,
    parts: [
      { ring: [[804.09, -903.74], [799.26, -900.88], [804.05, -892.78], [808.88, -895.64]], top: -4.33 }
    ],
    roofs: [],
    outline: [[804.09, -903.74], [799.26, -900.88], [804.05, -892.78], [808.88, -895.64]],
    cornice: { out: 0.3, thick: 0.22, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[804.09, -903.74], [799.26, -900.88]], s: 2.81, w: 2.8, colour: [0.2, 0.1, 0.05], garage: true }
    ]
  },
  {
    // The flat-roofed garage of -2.6 beside it (batch 7 of 11/1753/1017), no entry in the building register. No photograph
    // found: grey render, two brown garage doors and a row of small windows are guessed.
    id: 'w1527839863', name: 'the garage north of it',
    exclude: [{ x: 809, z: -901.6, r: 3 }],
    floor: -9.17, storey: 3.15, base: -10.22, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -6.02,
    parts: [
      { ring: [[808.99, -907.38], [804.07, -904.47], [809.26, -895.71], [812.96, -897.91], [812.75, -898.27], [813.96, -898.99]], top: -2.58 }
    ],
    roofs: [],
    outline: [[808.99, -907.38], [804.07, -904.47], [809.26, -895.71], [812.96, -897.91], [812.75, -898.27], [813.96, -898.99]],
    cornice: { out: 0.3, thick: 0.22, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[808.99, -907.38], [804.07, -904.47]], s: 1.71, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true },
      { on: [[808.99, -907.38], [804.07, -904.47]], s: 4, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true }
    ]
  },
  {
    // An old stable of about 1900 (Mattastrasse 27.3) under a saddle roof of -1.6 to 0.3 (batch 2 of 11/1753/1013) with
    // the low slab of its lean-to (batches 0 and 1). No photograph found: dark boards over a rendered stable floor, a hay
    // door and a stable door are guessed.
    id: 'w124874468', name: 'the stable at Mattastrasse 27.3',
    exclude: [{ x: 812.2, z: -449, r: 3 }, { x: 816.7, z: -446.4, r: 3 }],
    floor: -9.5, storey: 2.65, base: -10.55, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -6.85, colour: C.barn },
    winUpTo: -6.85,
    parts: [
      { ring: [[808.68, -452.76], [808.69, -445.21], [815.77, -445.23], [815.76, -452.77]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [816.27, 0.31, -449.33, 815.77, 0.31, -449.33, 816.27, -1.58, -444.72],
        [815.77, 0.31, -449.33, 808.68, 0.31, -449.32, 816.27, -1.58, -444.72],
        [816.27, -1.58, -444.72, 808.68, 0.31, -449.32, 808.19, -1.58, -444.72],
        [808.19, -1.58, -444.72, 808.68, 0.31, -449.32, 808.18, 0.31, -449.32],
        [808.18, 0.31, -449.32, 808.68, 0.31, -449.32, 808.18, -1.26, -453.26],
        [808.18, -1.26, -453.26, 808.68, 0.31, -449.32, 816.26, -1.26, -453.27],
        [808.68, 0.31, -449.32, 815.77, 0.31, -449.33, 816.26, -1.26, -453.27],
        [815.77, 0.31, -449.33, 816.27, 0.31, -449.33, 816.26, -1.26, -453.27]
      ]
    }],
    outline: [[808.68, -452.76], [808.69, -445.21], [815.77, -445.23], [815.76, -452.77]],
    doors: [
      { on: [[815.76, -452.77], [808.68, -452.76]], s: 3.54, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[808.68, -452.76], [808.69, -445.21]], s: 3.78, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The stable of 1975 at the farm at Dischmastrasse 29 under its saddle roofs of 2.7–5.4 and 1.1–4.1 (batches 19 of
    // 11/1754/1017 and 0 of 11/1754/1018), between the barn and the pigsty (js/spinnelenweg.js). No photograph found: dark
    // boards over a rendered stable floor, hay doors and stable doors are guessed.
    id: 'w126895311', name: 'the stable at Dischmastrasse 29.3',
    exclude: [{ x: 905.5, z: -935.9, r: 3 }, { x: 905.9, z: -943.3, r: 3 }],
    floor: -7.95, storey: 2.65, base: -9, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -5.3, colour: C.barn },
    winUpTo: -5.3,
    parts: [
      { ring: [[910.5, -929.43], [899.66, -930.19], [900.51, -942.32], [911.35, -941.57]], roof: 0 },
      { ring: [[900.76, -942.31], [901.14, -947.75], [911.21, -947.04], [910.83, -941.6]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [910.13, 3.08, -929.46, 910.95, 5.38, -935.73, 900.08, 5.27, -936.2],
        [900.08, 5.27, -936.2, 910.95, 5.38, -935.73, 900.1, 5.38, -936.49],
        [900.1, 5.38, -936.49, 910.95, 5.38, -935.73, 900.12, 5.27, -936.76],
        [900.12, 5.27, -936.76, 910.95, 5.38, -935.73, 910.92, 3.09, -941.6],
        [910.92, 3.09, -941.6, 910.95, 5.38, -935.73, 911.44, 5.38, -935.69],
        [910.95, 5.38, -935.73, 910.13, 3.08, -929.46, 911.44, 5.38, -935.69],
        [911.44, 5.38, -935.69, 910.13, 3.08, -929.46, 910.97, 2.9, -928.9],
        [910.97, 2.9, -928.9, 910.13, 3.08, -929.46, 899.13, 2.69, -929.73],
        [910.13, 3.08, -929.46, 900.08, 5.27, -936.2, 899.13, 2.69, -929.73],
        [899.13, 2.69, -929.73, 900.08, 5.27, -936.2, 899.6, 5.38, -936.52],
        [900.08, 5.27, -936.2, 900.1, 5.38, -936.49, 899.6, 5.38, -936.52],
        [900.1, 5.38, -936.49, 900.12, 5.27, -936.76, 899.6, 5.38, -936.52],
        [899.6, 5.38, -936.52, 900.12, 5.27, -936.76, 900.05, 2.69, -942.86],
        [900.12, 5.27, -936.76, 910.92, 3.09, -941.6, 900.05, 2.69, -942.86],
        [900.05, 2.69, -942.86, 910.92, 3.09, -941.6, 911.89, 2.9, -942.03],
        [910.92, 3.09, -941.6, 911.44, 5.38, -935.69, 911.89, 2.9, -942.03]
      ]
    }, {
      skin: 'roof',
      tris: [
        [900.26, 4.06, -938.83, 900.51, 2.99, -942.32, 899.77, 4.06, -938.86],
        [899.77, 4.06, -938.86, 900.51, 2.99, -942.32, 900.43, 1.17, -948.32],
        [900.51, 2.99, -942.32, 900.76, 2.99, -942.31, 900.43, 1.17, -948.32],
        [900.43, 1.17, -948.32, 900.76, 2.99, -942.31, 900.65, 1.1, -948.54],
        [900.76, 2.99, -942.31, 910.83, 2.99, -941.6, 900.65, 1.1, -948.54],
        [900.65, 1.1, -948.54, 910.83, 2.99, -941.6, 912.01, 1.1, -947.74],
        [910.83, 2.99, -941.6, 911.35, 2.99, -941.57, 912.01, 1.1, -947.74],
        [912.01, 1.1, -947.74, 911.35, 2.99, -941.57, 911.33, 4.06, -938.05],
        [911.33, 4.06, -938.05, 911.35, 2.99, -941.57, 911.11, 4.06, -938.07]
      ]
    }],
    outline: [[911.35, -941.57], [910.83, -941.61], [911.21, -947.04], [901.14, -947.75], [900.76, -942.31], [900.51, -942.32], [899.66, -930.19], [910.5, -929.43]],
    doors: [
      { on: [[899.66, -930.19], [910.5, -929.43]], s: 5.43, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[910.5, -929.43], [911.35, -941.57]], s: 6.08, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A flat-roofed garage of 1995 (Dischmastrasse 35.1) of -2.2 (batch 13 of 11/1754/1016) by the Dischmastrasse. No
    // photograph found: white render, two brown garage doors and a row of small windows are guessed.
    id: 'w1527846265', name: 'the garage at Dischmastrasse 35.1',
    exclude: [{ x: 907.4, z: -800.6, r: 3 }],
    floor: -7.46, storey: 2.65, base: -8.51, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -4.81,
    parts: [
      { ring: [[901.19, -805.29], [908.9, -792.93], [913.5, -795.8], [905.79, -808.16]], top: -2.2 }
    ],
    roofs: [],
    outline: [[901.19, -805.29], [908.9, -792.93], [913.5, -795.8], [905.79, -808.16]],
    cornice: { out: 0.3, thick: 0.22, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[901.19, -805.29], [908.9, -792.93]], s: 4.37, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true },
      { on: [[901.19, -805.29], [908.9, -792.93]], s: 10.2, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true }
    ]
  },
  {
    // The farmhouse at Dischmastrasse 29 (three storeys) under its saddle roof of 6.7–10.8 (batch 12 of 11/1754/1017), its
    // south wing under a lower roof of 1.4–3.4 (batch 14; OpenStreetMap's w1527839868) and the tall link between them
    // (batch 13). No photograph found: white render, dark logs on the top storey and gable, green shutters and a carved
    // balcony are guessed after the farmhouses of the valley.
    id: 'w126895470', name: 'the farmhouse at Dischmastrasse 29',
    exclude: [{ x: 920.3, z: -909.5, r: 3 }, { x: 917.8, z: -920.5, r: 3 }, { x: 924.4, z: -914.7, r: 3 }],
    floor: -7.9, storey: 3.02, base: -8.95, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1527839868'],
    timber: { from: 4.18, colour: C.logs },
    parts: [
      { ring: [[925.66, -904.06], [914.11, -904.87], [914.81, -914.89], [926.36, -914.08]], roof: 0 },
      { ring: [[917.41, -924.4], [913.43, -924.68], [912.87, -916.72], [921.76, -916.1]], roof: 1 },
      { ring: [[917.64, -924.39], [922.79, -924.02], [922.36, -917.98]], roof: 1 },
      { ring: [[927.34, -917.88], [921.66, -918.28], [921.39, -914.43], [926.36, -914.08]], top: 8.76 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [919.79, 10.84, -904.48, 920.49, 10.84, -914.49, 913.42, 6.68, -916.49],
        [913.42, 6.68, -916.49, 920.49, 10.84, -914.49, 920.6, 10.84, -915.99],
        [920.6, 10.84, -915.99, 920.49, 10.84, -914.49, 927.97, 6.71, -915.47],
        [920.49, 10.84, -914.49, 919.79, 10.84, -904.48, 927.97, 6.71, -915.47],
        [927.97, 6.71, -915.47, 919.79, 10.84, -904.48, 927.05, 6.7, -902.46],
        [927.05, 6.7, -902.46, 919.79, 10.84, -904.48, 919.69, 10.84, -902.98],
        [919.69, 10.84, -902.98, 919.79, 10.84, -904.48, 912.51, 6.68, -903.48],
        [919.79, 10.84, -904.48, 913.42, 6.68, -916.49, 912.51, 6.68, -903.48]
      ]
    }, {
      skin: 'roof',
      tris: [
        [916.8, 3.39, -915.69, 916.86, 3.39, -916.44, 912.07, 1.55, -916.02],
        [912.07, 1.55, -916.02, 916.86, 3.39, -916.44, 912.73, 1.55, -925.48],
        [916.86, 3.39, -916.44, 917.41, 3.39, -924.4, 912.73, 1.55, -925.48],
        [912.73, 1.55, -925.48, 917.41, 3.39, -924.4, 917.47, 3.39, -925.15],
        [917.47, 3.39, -925.15, 917.41, 3.39, -924.4, 917.57, 3.36, -925.14],
        [917.57, 3.36, -925.14, 917.41, 3.39, -924.4, 917.51, 3.36, -924.4],
        [917.51, 3.36, -924.4, 917.41, 3.39, -924.4, 917.38, 3.36, -922.51],
        [917.41, 3.39, -924.4, 916.86, 3.39, -916.44, 917.38, 3.36, -922.51],
        [917.5, 3.33, -922.5, 917.38, 3.36, -922.51, 917.45, 3.33, -921.77],
        [917.38, 3.36, -922.51, 916.86, 3.39, -916.44, 917.45, 3.33, -921.77],
        [917.69, 3.33, -925.13, 917.64, 3.33, -924.39, 923.59, 1.53, -924.72],
        [917.64, 3.33, -924.39, 917.45, 3.33, -921.77, 923.59, 1.53, -924.72],
        [923.11, 1.53, -917.93, 923.59, 1.53, -924.72, 922.36, 1.76, -917.98],
        [922.36, 1.76, -917.98, 923.59, 1.53, -924.72, 921.89, 1.9, -918.01],
        [923.59, 1.53, -924.72, 917.45, 3.33, -921.77, 921.89, 1.9, -918.01],
        [917.45, 3.33, -921.77, 916.86, 3.39, -916.44, 921.89, 1.9, -918.01],
        [921.89, 1.9, -918.01, 916.86, 3.39, -916.44, 921.76, 1.9, -916.1],
        [916.86, 3.39, -916.44, 916.8, 3.39, -915.69, 921.76, 1.9, -916.1],
        [921.76, 1.9, -916.1, 916.8, 3.39, -915.69, 921.7, 1.9, -915.35],
        [917.51, 3.36, -924.4, 913.64, 1.41, -924.67, 917.41, 3.39, -924.4]
      ]
    }],
    outline: [[921.39, -914.43], [914.81, -914.89], [914.11, -904.87], [925.66, -904.06], [926.36, -914.08], [927.34, -917.88], [922.38, -918.23], [922.79, -924.02], [917.64, -924.39], [922.17, -918.24], [921.66, -918.28], [921.54, -916.53], [917.41, -924.4], [913.43, -924.68], [912.87, -916.72], [921.51, -916.12]],
    balconies: [
      { on: [[914.11, -904.87], [925.66, -904.06]], s0: 0.5, s1: 11, floors: [-1.86, 1.16], depth: 1.2, rail: 'carved' }
    ],
    doors: [
      { on: [[917.64, -924.39], [922.36, -917.98]], s: 3.98, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[917.93, -918.94, 4.29]]
  },
  {
    // A stable of 1758 (Dischmastrasse 46.1) under a saddle roof of 0.5–3.7 (batch 2 of 11/1754/1014). No photograph
    // found: dark boards over a rubble stable floor, a hay door and a stable door are guessed.
    id: 'w1527846268', name: 'the stable at Dischmastrasse 46.1',
    exclude: [{ x: 939.9, z: -596.6, r: 3 }],
    floor: -8.87, storey: 3.13, base: -9.92, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -5.74, colour: C.barn },
    winUpTo: -5.74,
    parts: [
      { ring: [[943.72, -590.46], [945.46, -601.2], [936.12, -602.72], [934.38, -591.96]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [945.28, 3.73, -595.38, 944.54, 3.73, -595.5, 944.34, 0.5, -589.59],
        [944.54, 3.73, -595.5, 935.2, 3.73, -597.02, 944.34, 0.5, -589.59],
        [944.34, 0.5, -589.59, 935.2, 3.73, -597.02, 933.52, 0.5, -591.34],
        [933.52, 0.5, -591.34, 935.2, 3.73, -597.02, 934.46, 3.73, -597.14],
        [934.46, 3.73, -597.14, 935.2, 3.73, -597.02, 935.5, 0.51, -603.57],
        [935.5, 0.51, -603.57, 935.2, 3.73, -597.02, 946.32, 0.51, -601.82],
        [935.2, 3.73, -597.02, 944.54, 3.73, -595.5, 946.32, 0.51, -601.82],
        [944.54, 3.73, -595.5, 945.28, 3.73, -595.38, 946.32, 0.51, -601.82]
      ]
    }],
    outline: [[943.72, -590.46], [945.46, -601.2], [936.12, -602.72], [934.38, -591.96]],
    doors: [
      { on: [[945.46, -601.2], [936.12, -602.72]], s: 4.73, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[936.12, -602.72], [934.38, -591.96]], s: 5.45, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The double house of about 1900 at Spinnelenweg 5 and 7 (two storeys) under one saddle roof of 9.2–12.9 (batch 25 of
    // 11/1754/1017, over both of OpenStreetMap's footprints, w1528038106 and w1528038107); the low slabs inside it (batch
    // 15) are left out, the stair head at its east end is the new flats' (js/spinnelenweg.js). No photograph found:
    // off-white render, dark logs on the top storey and gable, green shutters and carved balconies are guessed.
    id: 'w1528038106', name: 'the double house at Spinnelenweg 5 and 7',
    exclude: [{ x: 973.2, z: -894.7, r: 3 }, { x: 973.7, z: -895.1, r: 3 }],
    floor: -1.2, storey: 2.65, base: -2.25, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1528038107'],
    timber: { from: 6.75, colour: C.logs },
    parts: [
      { ring: [[971.57, -904.46], [964.04, -890.74], [974.79, -884.85], [982.31, -898.57]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [974.96, 12.53, -896.43, 976.89, 12.94, -901.54, 973.19, 12.53, -893.21],
        [977.86, 9.62, -890.65, 973.19, 12.53, -893.21, 969.37, 12.94, -887.82],
        [973.19, 12.53, -893.21, 976.89, 12.94, -901.54, 969.37, 12.94, -887.82],
        [967.75, 9.95, -896.2, 969.37, 12.94, -887.82, 971.84, 12.51, -893.96],
        [969.37, 12.94, -887.82, 976.89, 12.94, -901.54, 971.84, 12.51, -893.96],
        [971.84, 12.51, -893.96, 976.89, 12.94, -901.54, 973.61, 12.51, -897.17],
        [969.62, 10.01, -899.36, 973.61, 12.51, -897.17, 974.32, 11.36, -902.82],
        [974.32, 11.36, -902.82, 973.61, 12.51, -897.17, 975.88, 12.34, -901.96],
        [973.61, 12.51, -897.17, 976.89, 12.94, -901.54, 975.88, 12.34, -901.96],
        [975.88, 12.34, -901.96, 976.89, 12.94, -901.54, 975.94, 12.34, -902.07],
        [975.94, 12.34, -902.07, 976.89, 12.94, -901.54, 976.3, 12.34, -902.73],
        [976.3, 12.34, -902.73, 976.89, 12.94, -901.54, 977.25, 12.94, -902.2],
        [977.25, 12.94, -902.2, 976.89, 12.94, -901.54, 978.22, 12.34, -901.67],
        [978.22, 12.34, -901.67, 976.89, 12.94, -901.54, 977.86, 12.34, -901.01],
        [977.86, 12.34, -901.01, 976.89, 12.94, -901.54, 977.8, 12.34, -900.91],
        [976.89, 12.94, -901.54, 974.96, 12.53, -896.43, 977.8, 12.34, -900.91],
        [977.8, 12.34, -900.91, 974.96, 12.53, -896.43, 979.79, 11.1, -899.82],
        [974.96, 12.53, -896.43, 979.63, 9.62, -893.87, 979.79, 11.1, -899.82],
        [980.21, 11.1, -900.58, 979.85, 11.1, -899.92, 983.33, 9.16, -898.87],
        [979.85, 11.1, -899.92, 979.79, 11.1, -899.82, 983.33, 9.16, -898.87],
        [979.79, 11.1, -899.82, 979.63, 9.62, -893.87, 983.33, 9.16, -898.87],
        [979.63, 9.62, -893.87, 977.86, 9.62, -890.65, 983.33, 9.16, -898.87],
        [983.33, 9.16, -898.87, 977.86, 9.62, -890.65, 975.09, 9.16, -883.83],
        [977.86, 9.62, -890.65, 969.37, 12.94, -887.82, 975.09, 9.16, -883.83],
        [975.09, 9.16, -883.83, 969.37, 12.94, -887.82, 969.01, 12.94, -887.16],
        [969.01, 12.94, -887.16, 969.37, 12.94, -887.82, 963.03, 9.19, -890.45],
        [969.37, 12.94, -887.82, 967.75, 9.95, -896.2, 963.03, 9.19, -890.45],
        [963.03, 9.19, -890.45, 967.75, 9.95, -896.2, 971.27, 9.19, -905.48],
        [967.75, 9.95, -896.2, 969.52, 9.95, -899.42, 971.27, 9.19, -905.48],
        [969.52, 9.95, -899.42, 969.62, 10.01, -899.36, 971.27, 9.19, -905.48],
        [969.62, 10.01, -899.36, 974.32, 11.36, -902.82, 971.27, 9.19, -905.48],
        [974.32, 11.36, -902.82, 974.38, 11.36, -902.92, 971.27, 9.19, -905.48],
        [974.38, 11.36, -902.92, 974.74, 11.36, -903.58, 971.27, 9.19, -905.48]
      ]
    }],
    outline: [[971.57, -904.46], [964.04, -890.74], [974.79, -884.85], [982.31, -898.57]],
    balconies: [
      { on: [[964.04, -890.74], [974.79, -884.85]], s0: 0.5, s1: 11.75, floors: [1.45, 4.1, 6.75], depth: 1.2, rail: 'carved' },
      { on: [[964.04, -890.74], [974.79, -884.85]], s0: 4.25, s1: 8, floors: [9.4], depth: 1.2, rail: 'carved' }
    ],
    doors: [
      { on: [[974.79, -884.85], [982.31, -898.57]], s: 7.82, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[973.58, -897.37, 13.84]]
  },
  {
    // A small shed under a saddle roof of -0.8 to 1.0 (batch 3 of 11/1754/1015) without an entry in the building register,
    // east of the chalet on the Solaria lane (js/dischma-row-b.js); its walls stand 0.3–0.5 m in from the survey's, under
    // the hipped roof's ragged eaves. No photograph found: dark boards over a rendered foot and a wide door are guessed.
    id: 'w1527846253', name: 'the shed by the Solaria lane',
    exclude: [{ x: 981.5, z: -723.2, r: 3 }],
    floor: -7.02, storey: 3.24, base: -8.07, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -3.78, colour: C.barn },
    winUpTo: -3.78,
    parts: [
      { ring: [[978.6, -726.6], [984.6, -725.3], [983.3, -719.8], [977.6, -721.2]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [976.6, -0.8, -719.84, 982.49, -0.22, -719.45, 976.84, -0.37, -720.81],
        [976.84, -0.37, -720.81, 982.49, -0.22, -719.45, 977.46, 0.77, -723.4],
        [982.49, -0.22, -719.45, 984.39, 0.96, -722.26, 977.46, 0.77, -723.4],
        [977.46, 0.77, -723.4, 984.39, 0.96, -722.26, 977.58, 0.96, -723.89],
        [977.58, 0.96, -723.89, 984.39, 0.96, -722.26, 977.7, 0.77, -724.41],
        [984.39, 0.96, -722.26, 984.09, -0.24, -725.75, 977.7, 0.77, -724.41],
        [977.7, 0.77, -724.41, 984.09, -0.24, -725.75, 978.3, -0.29, -726.91],
        [977.22, -0.32, -727.17, 978.19, -0.29, -726.94, 977.5, -0.83, -728.36],
        [978.19, -0.29, -726.94, 978.3, -0.29, -726.91, 977.5, -0.83, -728.36],
        [978.3, -0.29, -726.91, 984.09, -0.24, -725.75, 977.5, -0.83, -728.36],
        [977.5, -0.83, -728.36, 984.09, -0.24, -725.75, 986.38, -0.6, -726.23],
        [986.38, -0.6, -726.23, 984.09, -0.24, -725.75, 985.36, 0.96, -722.02],
        [984.09, -0.24, -725.75, 984.39, 0.96, -722.26, 985.36, 0.96, -722.02],
        [984.39, 0.96, -722.26, 982.49, -0.22, -719.45, 985.36, 0.96, -722.02],
        [985.36, 0.96, -722.02, 982.49, -0.22, -719.45, 984.39, -0.6, -717.97],
        [982.49, -0.22, -719.45, 976.6, -0.8, -719.84, 984.39, -0.6, -717.97]
      ]
    }],
    outline: [[978.6, -726.6], [984.6, -725.3], [983.3, -719.8], [977.6, -721.2]],
    doors: [
      { on: [[983.3, -719.8], [984.6, -725.3]], s: 2.83, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[984.6, -725.3], [978.6, -726.6]], s: 3.07, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of 2016 (Spinnelenweg 11, three storeys) under a low saddle roof of 8.6–10.7 (batch 9 of 11/1754/1017), the
    // slab of its terrace at the ground (batches 1 and 11) left out. No photograph found (a web search for its address
    // showed other houses): white render, larch boards on the top storey, dark frames and glass balconies to the
    // south-west are guessed.
    id: 'w965239524', name: 'the house at Spinnelenweg 11',
    exclude: [{ x: 1015.3, z: -906, r: 3 }, { x: 1007.7, z: -906.7, r: 3 }],
    floor: -3.13, storey: 2.92, base: -4.18, colour: C.white, shutters: SHUTTERS.dark, bay: 1.05, plinth: 0.35,
    timber: { from: 5.63, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[1007.91, -906.29], [1018.89, -899.51], [1022.65, -905.59], [1011.66, -912.37]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1021.49, 10.7, -902.28, 1020.85, 10.7, -902.68, 1019.14, 8.56, -898.47],
        [1020.85, 10.7, -902.68, 1009.87, 10.7, -909.46, 1019.14, 8.56, -898.47],
        [1019.14, 8.56, -898.47, 1009.87, 10.7, -909.46, 1006.88, 8.56, -906.04],
        [1006.88, 8.56, -906.04, 1009.87, 10.7, -909.46, 1009.23, 10.7, -909.85],
        [1009.23, 10.7, -909.85, 1009.87, 10.7, -909.46, 1011.42, 8.56, -913.4],
        [1011.42, 8.56, -913.4, 1009.87, 10.7, -909.46, 1023.68, 8.56, -905.83],
        [1009.87, 10.7, -909.46, 1020.85, 10.7, -902.68, 1023.68, 8.56, -905.83],
        [1020.85, 10.7, -902.68, 1021.49, 10.7, -902.28, 1023.68, 8.56, -905.83]
      ]
    }],
    outline: [[1007.91, -906.29], [1018.89, -899.51], [1022.65, -905.59], [1011.66, -912.37]],
    balconies: [
      { on: [[1007.91, -906.29], [1018.89, -899.51]], s0: 4.75, s1: 12.25, floors: [-0.21], depth: 1.6, rail: 'glass' },
      { on: [[1007.91, -906.29], [1018.89, -899.51]], s0: 0.5, s1: 12.25, floors: [2.71, 5.63], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[1018.89, -899.51], [1022.65, -905.59]], s: 3.57, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // The row of four terraced houses at Solaria 30, 32, 34 and 36 (two storeys) under one flat roof of 2.3 (batch 8 of
    // 11/1754/1016, over OpenStreetMap's w1528038084, w1528038083, w126895326 and w1528038085). A web search for the
    // Solaria (the quarter's name) found an aerial view and a holiday flat's photographs of the quarter: white flat-roofed
    // houses of two storeys with bands of dark timber balconies (fairly sure it is this quarter, not certain which row);
    // white render, dark frames, a pale coping and dark timber balconies to the south after them, the other sides guessed.
    id: 'w1528038083', name: 'the row at Solaria 30–36',
    exclude: [{ x: 1029.9, z: -744.8, r: 3 }],
    floor: -6.25, storey: 2.76, base: -7.3, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    also: ['w1528038084', 'w126895326', 'w1528038085'],
    parts: [
      { ring: [[1024.33, -740.39], [1024.42, -741.8], [1034.91, -741.18], [1034.83, -739.77], [1043.93, -739.24], [1044.43, -747.75], [1035.99, -748.25], [1036.08, -749.96], [1024.48, -750.63], [1024.39, -748.99], [1015.88, -749.49], [1015.38, -740.91]], top: 2.34 }
    ],
    roofs: [],
    outline: [[1024.33, -740.39], [1024.42, -741.8], [1034.91, -741.18], [1034.83, -739.77], [1043.93, -739.24], [1044.43, -747.75], [1035.99, -748.25], [1036.08, -749.96], [1024.48, -750.63], [1024.39, -748.99], [1015.88, -749.49], [1015.38, -740.91]],
    cornice: { out: 0.35, thick: 0.25, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[1024.42, -741.8], [1034.91, -741.18]], s0: 0.5, s1: 10, floors: [-3.49, -0.73], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[1044.43, -747.75], [1035.99, -748.25]], s: 4.23, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The row of three terraced houses at Solaria 31, 33 and 35 (two storeys) under a flat roof of 2.3 (batch 2 of
    // 11/1754/1016, over OpenStreetMap's w126895482, w1528038097 and w1528038098). As the row at Solaria 30–36 (the web's
    // photographs of the quarter): off-white render, dark frames, a pale coping and dark timber balconies to the south,
    // the other sides guessed.
    id: 'w126895482', name: 'the row at Solaria 31–35',
    exclude: [{ x: 1032.8, z: -772.9, r: 3 }],
    floor: -6.05, storey: 2.67, base: -7.1, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    also: ['w1528038097', 'w1528038098'],
    parts: [
      { ring: [[1032.6, -777.93], [1032.53, -776.44], [1024.19, -776.87], [1023.76, -768.28], [1032.59, -767.84], [1032.66, -769.27], [1041.28, -768.83], [1041.72, -777.47]], top: 2.27 }
    ],
    roofs: [],
    outline: [[1032.6, -777.93], [1032.53, -776.44], [1024.19, -776.87], [1023.76, -768.28], [1032.59, -767.84], [1032.66, -769.27], [1041.28, -768.83], [1041.72, -777.47]],
    cornice: { out: 0.35, thick: 0.25, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[1023.76, -768.28], [1032.59, -767.84]], s0: 0.5, s1: 8.25, floors: [-3.38, -0.71], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[1032.66, -769.27], [1041.28, -768.83]], s: 4.32, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The row of three terraced houses of 1967 at Büelweg 2, 4 and 6 under a flat roof of 3.2 (batch 12 of 11/1754/1016,
    // over OpenStreetMap's w1528038102, w1528038103 and w126895370). A web search for the Büelweg found a plan of the
    // Solaria quarter and a view of its white flat-roofed cubes: white render, dark frames, a pale coping and dark timber
    // balconies to the south after them, the other sides guessed.
    id: 'w1528038103', name: 'the row at Büelweg 2–6',
    exclude: [{ x: 1038.2, z: -803, r: 3 }],
    floor: -5.54, storey: 2.81, base: -6.59, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    also: ['w1528038102', 'w126895370'],
    parts: [
      { ring: [[1029.39, -798.9], [1046.47, -797.87], [1047.02, -807], [1029.95, -808.03]], top: 3.2 }
    ],
    roofs: [],
    outline: [[1029.39, -798.9], [1046.47, -797.87], [1047.02, -807], [1029.95, -808.03]],
    cornice: { out: 0.35, thick: 0.25, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[1029.39, -798.9], [1046.47, -797.87]], s0: 0.5, s1: 16.5, floors: [-2.73, 0.08], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[1047.02, -807], [1029.95, -808.03]], s: 8.55, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The pair of terraced houses at Büelweg 8 and 10 (two storeys) under a flat roof of 3.3 (batch 5 of 11/1754/1016,
    // over OpenStreetMap's w1528038101 and w126895354). No photograph found: pale cream render, dark frames, a grey coping
    // and light metal balconies to the south are guessed after the quarter's other rows.
    id: 'w1528038101', name: 'the pair at Büelweg 8 and 10',
    exclude: [{ x: 1057.6, z: -798.8, r: 3 }],
    floor: -5.24, storey: 2.75, base: -6.29, colour: C.paleCream, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    also: ['w126895354'],
    parts: [
      { ring: [[1051.7, -794.69], [1062.96, -794.1], [1063.41, -802.84], [1052.16, -803.43]], top: 3.32 }
    ],
    roofs: [],
    outline: [[1051.7, -794.69], [1062.96, -794.1], [1063.41, -802.84], [1052.16, -803.43]],
    cornice: { out: 0.35, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[1051.7, -794.69], [1062.96, -794.1]], s0: 0.5, s1: 10.75, floors: [-2.49, 0.26], depth: 1.2, rail: 'metal' }
    ],
    doors: [
      { on: [[1063.41, -802.84], [1052.16, -803.43]], s: 5.63, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The new house Felina at Dischmastrasse 26 (building register: approved, 2 storeys, 409 m² with the flat-roofed wing
    // north of it, batch 2 of 11/1753/1018, which stays streamed) under a wide saddle roof of -3.6 to 1.9 running
    // north-north-west (batch 1 of 11/1753/1018), 20 m north of the Brigitta; OpenStreetMap lacks it. After the user's
    // photograph, December 2026 (IMG_5211): its south gable, the low west bump's eaves on the left and the ridge right of
    // the middle as the survey has them, lit by the low sun from the south-west, so the camera stood south-south-west of
    // it looking north-north-east (its GPS, 828/-953, and its compass, 205°, cannot show this side: both are taken to be
    // off). A ground storey of grey concrete with tall windows, light larch boards above in a frame of posts and rails,
    // French windows with slatted larch parapets, a balcony with a glass railing in the gable, purlins standing out
    // under the verges, the shield "Felina 26" on the gable, a chimney on the west slope. The roof's covering is under
    // snow (a dark one guessed); the east, west and north sides are guessed in the same style (the door on the east side
    // towards the street, no balconies there).
    id: null, name: 'Felina (Dischmastrasse 26)',
    exclude: [{ x: 786.5, z: -961.5, r: 3 }],
    floor: -9.69, storey: 3.02, base: -10.74, colour: C.paleConcrete, shutters: SHUTTERS.none, bay: 1, plinth: 0.2,
    timber: { from: -6.67, colour: C.paleLarch },
    parts: [
      { ring: [[778.12, -969.6], [776.59, -964.45], [780.66, -963.24], [779.5, -959.51], [789.79, -956.45], [789.38, -955.06], [794.11, -953.66], [796.32, -961.06], [792.17, -962.3], [793.04, -965.21]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [778.46, -3.15, -969.48, 778.12, -3.29, -969.6, 777.81, -3.19, -967.6],
        [778.12, -3.29, -969.6, 777.42, -3.59, -969.85, 777.81, -3.19, -967.6],
        [778.78, -3.11, -970.23, 778.57, -3.11, -969.51, 790.58, 1.85, -966.72],
        [778.57, -3.11, -969.51, 790.37, 1.85, -966, 790.58, 1.85, -966.72],
        [790.58, 1.85, -966.72, 790.37, 1.85, -966, 793.98, 0.4, -965.71],
        [793.98, 0.4, -965.71, 790.37, 1.85, -966, 793.1, 0.4, -962.8],
        [790.37, 1.85, -966, 787.71, 1.85, -957.07, 793.1, 0.4, -962.8],
        [797.25, -1.37, -961.57, 793.1, 0.4, -962.8, 794.62, -1.37, -952.72],
        [788.44, 1.27, -954.56, 794.62, -1.37, -952.72, 788.86, 1.27, -955.95],
        [794.62, -1.37, -952.72, 793.1, 0.4, -962.8, 788.86, 1.27, -955.95],
        [793.1, 0.4, -962.8, 787.71, 1.85, -957.07, 788.86, 1.27, -955.95],
        [788.86, 1.27, -955.95, 787.71, 1.85, -957.07, 787.5, 1.85, -956.35],
        [787.5, 1.85, -956.35, 787.71, 1.85, -957.07, 778.56, -1.91, -959.01],
        [778.56, -1.91, -959.01, 787.71, 1.85, -957.07, 779.72, -1.89, -962.74],
        [787.71, 1.85, -957.07, 790.37, 1.85, -966, 779.72, -1.89, -962.74],
        [790.37, 1.85, -966, 778.57, -3.11, -969.51, 779.72, -1.89, -962.74],
        [778.57, -3.11, -969.51, 777.98, -3.11, -967.54, 779.72, -1.89, -962.74],
        [779.72, -1.89, -962.74, 777.98, -3.11, -967.54, 775.66, -3.59, -963.94],
        [777.98, -3.11, -967.54, 777.81, -3.19, -967.6, 775.66, -3.59, -963.94],
        [777.81, -3.19, -967.6, 777.42, -3.59, -969.85, 775.66, -3.59, -963.94]
      ]
    }],
    outline: [[778.12, -969.6], [776.59, -964.45], [780.66, -963.24], [779.5, -959.51], [789.79, -956.45], [789.38, -955.06], [794.11, -953.66], [796.32, -961.06], [792.17, -962.3], [793.04, -965.21]],
    balconies: [
      // the south gable: slatted parapets before the first storey's French windows (the walls' bays: 2.67, 5.37 and
      // 8.07 m along it), the glass balcony over the two on the right, a parapet before the left one beside it
      ...[2.67, 5.37, 8.07].map((c) => ({ on: [[779.5, -959.51], [789.79, -956.45]], s0: c - 0.66, s1: c + 0.66, floors: [-6.67], depth: 0.14, rail: 'timberLight' })),
      { on: [[779.5, -959.51], [789.79, -956.45]], s0: 2.01, s1: 3.33, floors: [-3.65], depth: 0.14, rail: 'timberLight' },
      { on: [[779.5, -959.51], [789.79, -956.45]], s0: 4.5, s1: 9.6, floors: [-3.65], depth: 1.3, rail: 'glass' }
    ],
    doors: [
      { on: [[794.11, -953.66], [796.32, -961.06]], s: 3.86, w: 1.1, colour: [0.3, 0.2, 0.1] }
    ],
    chimneys: [[786.4, -962.6, 2.55]],
    // the shield on the gable between the first storey's left two windows
    letters: [{ on: [[779.5, -959.51], [789.79, -956.45]], s: 4.02, w: 0.62, y0: -5.95, y1: -5.07, key: 'felina' }]
  },
  {
    // A small flat-roofed shed of -0.3 (batch 6 of 11/1754/1016) between the rows of the Solaria and the Büelweg, no entry
    // in the building register. No photograph found: grey render, a brown door and small windows are guessed.
    id: 'w1302199060', name: 'the shed by the Büelweg',
    exclude: [{ x: 1028.3, z: -786, r: 3 }],
    floor: -5.73, storey: 2.65, base: -6.78, colour: C.stone, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -3.08,
    parts: [
      { ring: [[1025.18, -783.89], [1031.24, -783.58], [1031.46, -788.03], [1025.4, -788.34]], top: -0.32 }
    ],
    roofs: [],
    outline: [[1025.18, -783.89], [1031.24, -783.58], [1031.46, -788.03], [1025.4, -788.34]],
    cornice: { out: 0.3, thick: 0.22, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[1025.4, -788.34], [1025.18, -783.89]], s: 2.23, w: 2.4, colour: [0.2, 0.1, 0.05], garage: true }
    ]
  }
];

// The buildings the survey has under today's ground: their batches out, no walls on their footprints, nothing drawn (`roof`:
// the survey's roof slab at its lowest, level with the ground there)
export const BURIED = [
  // the underground garage of 2008 at Dischmastrasse 35a.1: the survey has only its roof, a slab tilted from -7.5 to -5.0
  // (batches 0 and 3 of 11/1754/1017) over ground of -7.7 to -7.2; its grassed roof is the meadow, its east edge left out
  { id: 'w1527846266', name: 'the underground garage at Dischmastrasse 35a.1', exclude: [{ x: 935.8, z: -851.1, r: 3 }], roof: -7.5 }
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
 * OpenStreetMap does not have (js/talstrasse.js gives it colliders of its own)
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
  // on the Aelastrasse north-east of the yellow house at number 5, where Mapillary's views of 2013 were taken, looking
  // south-west at it, the house at number 7 and the garages below the Promenade
  aelastrasse: [436, 15.2, -966, 414, 16.5, -935],
  // on the Dischmastrasse south-west of the Brigitta, where Mapillary's view of 2013 was taken, looking north-east at it and
  // Felina north of it
  brigitta: [788, -7.9, -902, 792, -5, -945],
  // in the meadow south-east of the farm at Dischmastrasse 29, looking north-west at its farmhouse, its wing and its stable
  dischma29: [930, -4.4, -958, 912, -3, -925],
  // on the Solaria lane west of the rows, looking east at the rows at Solaria 30–36 and 31–35 and the shed between them
  solaria: [1000, -4.8, -760, 1036, -3.5, -772],
  // on the Dischmastrasse south-west of the farm at number 32.2, looking north-east at its house and its stable
  dischma32: [740, -10.2, -856, 766, -7, -834],
  // south-west of Felina (Dischmastrasse 26), 20 m off between the trees of its garden, looking north-east at its south
  // gable and west side (from further south the Brigitta and the trees before it hide it)
  felina: [772, -8.7, -944, 786.5, -5.5, -960]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
