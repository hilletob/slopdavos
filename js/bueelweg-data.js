// The buildings round Davos Dorf's south-east that the town's rounds left generic (js/bueelweg.js): the old houses, the
// stables and the chalets along the Dischmastrasse (46–62) and the Schwarzhornweg, the Solaria estate's flat-roofed blocks
// and rows of houses by the Büelweg (Girasole I, Büelweg 11, Büelweg 16 and Girasole III, the rows at Solaria 40–66 and their
// garage), the larch-clad houses of flats at Dischmastrasse 59a–c, and the chalets, stables and houses of flats on the slope
// of the Duchliweg and the Mattawaldstrasse's foot (8–15): forty-four buildings OpenStreetMap has (several of them drawn there
// as many small ones) and a chalet it lacks, by hand in one module, each its surveyed volumes, its roofs and its look, grouped
// by street. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
// Photographs: Mapillary has no street view of any of these buildings. Web searches: for Girasole and the Solaria an aerial
// photograph of the Solaria estate (its white flat-roofed blocks with timber balcony bands and its rows of two-storey white
// houses with flat roofs; sure for the estate), for Dischmastrasse 59 a photograph of larch-clad flat-roofed houses of flats
// with a pale lift tower (fairly sure); for Girasole III and the Mattawaldstrasse 8 other houses, rooms inside and
// renderings. The rest is built in the style of its street: Walser houses (a whitewashed stone ground floor under dark
// logs), chalets of white or cream render under a timber top storey, stables and barns of dark boards on rubble feet, the
// estate's white blocks; each one's note says what is guessed.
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
  logs: [0.13, 0.068, 0.036], larch: [0.27, 0.13, 0.06], greyLarch: [0.3, 0.22, 0.15],
  honeyLogs: [0.3, 0.15, 0.06], freshLarch: [0.44, 0.3, 0.16], barn: [0.12, 0.075, 0.045], stone: [0.42, 0.41, 0.38],
  paleYellow: [0.6, 0.52, 0.27], greige: [0.47, 0.45, 0.4], stoneGrey: [0.4, 0.4, 0.38],
  anthracite: [0.075, 0.08, 0.09], sage: [0.4, 0.43, 0.36],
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
    // An old house of 1900 at Dischmastrasse 46 (two storeys over a tall basement on the slope) under a dark saddle roof
    // (batch 1 of 11/1754/1014) with a lean-to annex on its west that OpenStreetMap draws as a small building of its own
    // (w1527846267, batch 6). Mapillary has no photograph of it and the web search found none: a whitewashed stone ground
    // floor under dark logs, green shutters and a carved balcony are guessed. The survey's slab at the ground west of it
    // (batches 0 and 15, a ramp or terrace no higher than the slope) is taken out with it.
    id: 'w126895504', name: 'the house at Dischmastrasse 46',
    exclude: [{ x: 944.8, z: -585.1, r: 3 }, { x: 953.7, z: -583.5, r: 3 }, { x: 941.1, z: -588.5, r: 3 }],
    floor: -8.33, storey: 3.21, base: -9.38, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1527846267'],
    timber: { from: -1.91, colour: C.logs },
    parts: [
      { ring: [[945.51, -582.29], [941.88, -585.47], [944.66, -588.64], [948.29, -585.45]], roof: 0 },
      { ring: [[962.13, -585.55], [952.95, -575.09], [945.18, -581.91], [954.36, -592.37]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [946.51, 1.35, -580.75, 945.18, 0.81, -581.91, 946.34, 1.35, -580.56],
        [946.34, 1.35, -580.56, 945.18, 0.81, -581.91, 940.82, -0.92, -585.41],
        [945.18, 0.81, -581.91, 945.51, 0.81, -582.29, 940.82, -0.92, -585.41],
        [945.51, 0.81, -582.29, 948.29, 0.8, -585.45, 940.82, -0.92, -585.41],
        [940.82, -0.92, -585.41, 948.29, 0.8, -585.45, 944.59, -0.92, -589.7],
        [948.29, 0.8, -585.45, 948.78, 0.8, -586.01, 944.59, -0.92, -589.7]
      ]
    }, {
      skin: 'roof',
      tris: [
        [943.77, 1.24, -581.82, 948.98, 3.81, -578.58, 953.06, 1.24, -592.4],
        [948.98, 3.81, -578.58, 958.15, 3.81, -589.03, 953.06, 1.24, -592.4],
        [953.06, 1.24, -592.4, 958.15, 3.81, -589.03, 954.71, 1.56, -593.11],
        [954.75, 1.51, -593.36, 954.71, 1.56, -593.11, 958.81, 3.81, -589.78],
        [954.71, 1.56, -593.11, 958.15, 3.81, -589.03, 958.81, 3.81, -589.78],
        [958.81, 3.81, -589.78, 958.15, 3.81, -589.03, 963.54, 1.25, -585.64],
        [958.15, 3.81, -589.03, 948.98, 3.81, -578.58, 963.54, 1.25, -585.64],
        [963.54, 1.25, -585.64, 948.98, 3.81, -578.58, 953.04, 1.25, -573.68],
        [953.04, 1.25, -573.68, 948.98, 3.81, -578.58, 948.32, 3.81, -577.83],
        [948.98, 3.81, -578.58, 943.77, 1.24, -581.82, 948.32, 3.81, -577.83]
      ]
    }],
    outline: [[954.36, -592.37], [948.29, -585.45], [944.66, -588.64], [941.88, -585.47], [945.51, -582.29], [945.18, -581.91], [952.95, -575.09], [962.13, -585.55]],
    balconies: [
      { on: [[941.88, -585.47], [945.51, -582.29]], s0: 0.5, s1: 4.25, floors: [-5.12], depth: 1.1, rail: 'carved' },
      { on: [[945.18, -581.91], [952.95, -575.09]], s0: 0.5, s1: 9.75, floors: [-5.12, -1.91], depth: 1.1, rail: 'carved' },
      { on: [[952.95, -575.09], [962.13, -585.55]], s0: 0.5, s1: 13.25, floors: [-5.12, -1.91], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[948.29, -585.45], [944.66, -588.64]], s: 2.42, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[954.46, -586.19, 4.71]]
  },
  {
    // A stable of 1754 beside Dischmastrasse 46 and 48 under a dark saddle roof reaching far over its walls (batch 11 of
    // 11/1754/1014). Mapillary has no photograph of it and the web search found none: dark boards over a rubble foot and a
    // hay door are guessed; its walls stand 0.4 m in from its roof's edges, the survey's walls under the roof being
    // broken.
    id: 'w126895464', name: 'the old stable at Dischmastrasse 48.1',
    exclude: [{ x: 966.3, z: -584.9, r: 3 }],
    floor: -7.07, storey: 2.87, base: -8.12, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -4.2, colour: C.barn },
    winUpTo: -4.2,
    parts: [
      { ring: [[961.05, -583.34], [964.86, -589.82], [971.57, -586.59], [968.31, -579.83]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [970.36, 3.54, -583.16, 969.46, 3.54, -583.59, 968.5, 1.72, -579.3],
        [961.51, 2.55, -584.85, 961.15, 2.32, -584.43, 962.05, 2.56, -584.62],
        [961.15, 2.32, -584.43, 960.48, 1.72, -583.17, 962.05, 2.56, -584.62],
        [960.48, 1.72, -583.17, 968.5, 1.72, -579.3, 962.05, 2.56, -584.62],
        [968.5, 1.72, -579.3, 969.46, 3.54, -583.59, 962.05, 2.56, -584.62],
        [969.46, 3.54, -583.59, 963.91, 3.54, -586.27, 962.05, 2.56, -584.62],
        [962.05, 2.56, -584.62, 963.91, 3.54, -586.27, 963.01, 3.54, -586.7],
        [963.01, 3.54, -586.7, 963.91, 3.54, -586.27, 964.7, 1.72, -590.34],
        [964.7, 1.72, -590.34, 963.91, 3.54, -586.27, 972.1, 1.72, -586.78],
        [963.91, 3.54, -586.27, 969.46, 3.54, -583.59, 972.1, 1.72, -586.78],
        [969.46, 3.54, -583.59, 970.36, 3.54, -583.16, 972.1, 1.72, -586.78]
      ]
    }],
    outline: [[961.05, -583.34], [964.86, -589.82], [971.57, -586.59], [968.31, -579.83]],
    doors: [
      { on: [[964.86, -589.82], [961.05, -583.34]], s: 3.76, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[961.05, -583.34], [968.31, -579.83]], s: 4.03, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of two storeys over a basement at Dischmastrasse 50 under a dark saddle roof (batch 12 of 11/1754/1014).
    // Mapillary has no photograph of it and the web search found none: a whitewashed stone ground floor under dark logs,
    // brown shutters and a carved balcony are guessed.
    id: 'w126895378', name: 'the house at Dischmastrasse 50',
    exclude: [{ x: 970.6, z: -562.7, r: 3 }],
    floor: -7.5, storey: 2.91, base: -8.55, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -1.68, colour: C.logs },
    parts: [
      { ring: [[971.48, -553.5], [978.87, -566.7], [969.71, -571.83], [962.32, -558.64]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [974.59, 3.65, -569.96, 974.23, 3.65, -569.31, 979.9, 1.48, -566.99],
        [974.23, 3.65, -569.31, 966.83, 3.65, -556.11, 979.9, 1.48, -566.99],
        [979.9, 1.48, -566.99, 966.83, 3.65, -556.11, 971.77, 1.48, -552.48],
        [971.77, 1.48, -552.48, 966.83, 3.65, -556.11, 966.47, 3.65, -555.45],
        [966.47, 3.65, -555.45, 966.83, 3.65, -556.11, 961.3, 1.28, -558.35],
        [961.3, 1.28, -558.35, 966.83, 3.65, -556.11, 969.42, 1.28, -572.86],
        [966.83, 3.65, -556.11, 974.23, 3.65, -569.31, 969.42, 1.28, -572.86],
        [974.23, 3.65, -569.31, 974.59, 3.65, -569.96, 969.42, 1.28, -572.86]
      ]
    }],
    outline: [[971.48, -553.5], [978.87, -566.7], [969.71, -571.83], [962.32, -558.64]],
    balconies: [
      { on: [[971.48, -553.5], [978.87, -566.7]], s0: 10, s1: 14.5, floors: [-4.59], depth: 1.1, rail: 'carved' },
      { on: [[971.48, -553.5], [978.87, -566.7]], s0: 0.5, s1: 14.5, floors: [-1.68], depth: 1.1, rail: 'carved' },
      { on: [[962.32, -558.64], [971.48, -553.5]], s0: 0.5, s1: 10, floors: [-4.59, -1.68], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[971.48, -553.5], [978.87, -566.7]], s: 7.56, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[970.96, -565.32, 4.55]]
  },
  {
    // The house at Dischmastrasse 41 (three storeys) under a grey saddle roof (batch 9 of 11/1754/1015) and its
    // flat-roofed wing of two storeys towards the road on the north (batches 7 and 8, top 5.6 m over the ground), which
    // OpenStreetMap splits into three buildings (w1528038077, w126895330, w1528038078). Mapillary has no photograph of it
    // and the web search found none: white render, brown shutters, larch on the top storey, timber balconies and two
    // garage doors in the wing to the road are guessed.
    id: 'w126895330', name: 'the house at Dischmastrasse 41',
    exclude: [{ x: 1023.1, z: -627.7, r: 3 }, { x: 1021.7, z: -638.9, r: 3 }, { x: 1017.7, z: -638.4, r: 3 }],
    floor: -6.45, storey: 2.83, base: -7.5, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1528038077', 'w1528038078'],
    timber: { from: -0.79, colour: C.larch },
    parts: [
      { ring: [[1026.11, -633.98], [1023.82, -632.72], [1021.73, -636.5], [1015.09, -632.84], [1022.86, -618.76], [1031.04, -623.27], [1027.42, -629.84], [1028.17, -630.26]], roof: 0 },
      { ring: [[1023.82, -632.72], [1026.11, -633.98], [1026.27, -633.69], [1026.61, -633.87], [1020.43, -645.07], [1017.6, -643.49], [1021.52, -636.38], [1021.73, -636.5]], top: -0.48 },
      { ring: [[1023.82, -632.72], [1024.04, -632.84], [1017.8, -644.17], [1011.4, -640.64], [1015.56, -633.1], [1021.73, -636.5]], top: -0.51 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1028.49, 6.08, -629.45, 1027.83, 6.08, -629.09, 1032.06, 2.47, -622.98],
        [1032.06, 2.47, -622.98, 1027.83, 6.08, -629.09, 1022.57, 2.47, -617.74],
        [1027.83, 6.08, -629.09, 1019.65, 6.08, -624.58, 1022.57, 2.47, -617.74],
        [1022.57, 2.47, -617.74, 1019.65, 6.08, -624.58, 1018.99, 6.08, -624.22],
        [1018.99, 6.08, -624.22, 1019.65, 6.08, -624.58, 1014.07, 2.12, -633.13],
        [1022.02, 2.12, -637.52, 1014.07, 2.12, -633.13, 1024.11, 3.8, -633.74],
        [1014.07, 2.12, -633.13, 1019.65, 6.08, -624.58, 1024.11, 3.8, -633.74],
        [1019.65, 6.08, -624.58, 1027.83, 6.08, -629.09, 1024.11, 3.8, -633.74],
        [1029.19, 6.04, -629.96, 1026.4, 3.8, -635, 1028.43, 6.04, -629.55],
        [1026.4, 3.8, -635, 1024.11, 3.8, -633.74, 1028.43, 6.04, -629.55],
        [1024.11, 3.8, -633.74, 1027.83, 6.08, -629.09, 1028.43, 6.04, -629.55],
        [1027.83, 6.08, -629.09, 1028.49, 6.08, -629.45, 1028.43, 6.04, -629.55]
      ]
    }],
    outline: [[1015.56, -633.1], [1015.09, -632.84], [1022.86, -618.76], [1031.04, -623.27], [1027.42, -629.84], [1028.17, -630.26], [1026.27, -633.69], [1026.61, -633.87], [1020.43, -645.07], [1018.04, -643.74], [1017.8, -644.17], [1011.4, -640.64]],
    balconies: [
      { on: [[1022.86, -618.76], [1031.04, -623.27]], s0: 0.5, s1: 8.75, floors: [-3.62, -0.79], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1011.4, -640.64], [1015.56, -633.1]], s: 4.31, w: 1.1, colour: [0.22, 0.11, 0.05] },
      { on: [[1017.8, -644.17], [1011.4, -640.64]], s: 1.83, w: 2.5, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[1017.8, -644.17], [1011.4, -640.64]], s: 5.48, w: 2.5, colour: [0.3, 0.31, 0.32], garage: true }
    ],
    chimneys: [[1023, -625.44, 6.98]]
  },
  {
    // A house of flats of 2013 at Schwarzhornweg 5 (three storeys and an attic) under a grey saddle roof (batch 6 of
    // 11/1754/1015) with a flat-roofed wing on its west (batch 4). Mapillary has no photograph of it and the web search
    // found none: greige render, dark frames, fresh larch on the top storey and balconies of glass are guessed (the aerial
    // view shows a pale house under a grey roof).
    id: 'w784518034', name: 'the house of flats at Schwarzhornweg 5',
    exclude: [{ x: 1028.7, z: -667.5, r: 3 }, { x: 1022.4, z: -662.4, r: 3 }],
    floor: -6.05, storey: 3.11, base: -7.1, colour: C.greige, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 3.28, colour: C.freshLarch },
    parts: [
      { ring: [[1028.39, -657.54], [1038.41, -665.93], [1028.88, -677.31], [1018.86, -668.91]], roof: 0 },
      { ring: [[1019.45, -668.2], [1027.63, -658.45], [1025.33, -656.52], [1017.15, -666.28]], top: 6.45 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1018.5, 6.68, -668.94, 1023.63, 9.14, -663.21, 1028.91, 6.68, -677.66],
        [1023.63, 9.14, -663.21, 1033.65, 9.14, -671.61, 1028.91, 6.68, -677.66],
        [1028.91, 6.68, -677.66, 1033.65, 9.14, -671.61, 1033.84, 9.14, -671.77],
        [1033.84, 9.14, -671.77, 1033.65, 9.14, -671.61, 1038.76, 6.82, -665.9],
        [1033.65, 9.14, -671.61, 1023.63, 9.14, -663.21, 1038.76, 6.82, -665.9],
        [1038.76, 6.82, -665.9, 1023.63, 9.14, -663.21, 1028.36, 6.82, -657.19],
        [1028.36, 6.82, -657.19, 1023.63, 9.14, -663.21, 1023.44, 9.14, -663.05],
        [1023.63, 9.14, -663.21, 1018.5, 6.68, -668.94, 1023.44, 9.14, -663.05]
      ]
    }],
    outline: [[1028.39, -657.54], [1038.41, -665.93], [1028.88, -677.31], [1018.86, -668.91], [1019.45, -668.2], [1017.15, -666.28], [1025.33, -656.52], [1027.63, -658.45]],
    balconies: [
      { on: [[1028.39, -657.54], [1038.41, -665.93]], s0: 0.5, s1: 12.5, floors: [-2.94, 0.17, 3.28], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[1028.88, -677.31], [1018.86, -668.91]], s: 6.54, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1029.62, -669.41, 10.04]]
  },
  {
    // A web photograph of the Solaria estate from the air (searching for Girasole and the Solaria) shows its flat-roofed
    // white blocks of six and seven storeys with bands of timber balconies and its rows of two-storey white houses with
    // flat roofs and timber balconies on the upper storey (sure for the estate: the blocks, the rows and the meadow match
    // the survey; which row is which cannot be told): the row of two-storey houses at Solaria 40–52 (built 1900 by the
    // register, which dates the estate's rows so) under flat roofs stepping down and up again from west to east (batch 8
    // of 11/1755/1016, one batch for eleven houses that OpenStreetMap draws one by one: w1528038086, w126895329,
    // w126895322 and nine smaller). The row's look is taken from the photograph's rows; the doors on the north are
    // guessed.
    id: 'w1528038086', name: 'the row of houses at Solaria 40–52',
    exclude: [{ x: 1081.7, z: -740.5, r: 3 }],
    floor: -5.68, storey: 2.65, base: -6.73, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    also: ['w126895329', 'w126895322', 'w1528038087', 'w1528038088', 'w1528038089', 'w1528038090', 'w1528038091', 'w1528038092', 'w1528038093'],
    parts: [
      { ring: [[1094.11, -744.1], [1094.2, -745.72], [1103.12, -745.2], [1103.02, -743.45], [1111.73, -742.94], [1111.25, -734.69], [1102.07, -735.23], [1102.15, -736.68], [1094.12, -737.15], [1094.04, -735.7], [1085.18, -736.22], [1085.67, -744.6]], top: 3.16 },
      { ring: [[1060.41, -737.75], [1060.5, -739.37], [1068.45, -738.91], [1068.36, -737.28], [1077.38, -736.76], [1077.88, -745.28], [1069.72, -745.76], [1069.82, -747.52], [1060.58, -748.06], [1060.48, -746.37], [1052.07, -746.86], [1051.56, -738.27]], top: 2.56 },
      { ring: [[1076.76, -732.92], [1076.99, -736.78], [1077.38, -736.76], [1077.88, -745.28], [1077.49, -745.3], [1077.57, -746.7], [1081.47, -746.47], [1081.36, -744.44], [1085.64, -744.19], [1085.18, -736.22], [1085.48, -736.2], [1085.25, -732.42]], top: 0.29 }
    ],
    roofs: [],
    outline: [[1060.41, -737.75], [1060.5, -739.37], [1068.45, -738.91], [1068.36, -737.28], [1076.99, -736.78], [1076.76, -732.92], [1085.25, -732.42], [1085.48, -736.2], [1094.04, -735.7], [1094.12, -737.15], [1102.15, -736.68], [1102.07, -735.23], [1111.25, -734.69], [1111.73, -742.94], [1103.02, -743.45], [1103.12, -745.2], [1094.2, -745.72], [1094.11, -744.1], [1085.67, -744.6], [1085.65, -744.19], [1081.36, -744.44], [1081.47, -746.47], [1077.57, -746.7], [1077.49, -745.3], [1069.72, -745.76], [1069.82, -747.52], [1060.58, -748.06], [1060.48, -746.37], [1052.07, -746.86], [1051.56, -738.27]],
    cornice: { out: 0.35, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[1085.18, -736.22], [1094.04, -735.7]], s0: 0.5, s1: 8.25, floors: [-3.03, -0.38], depth: 1.4, rail: 'timber' },
      { on: [[1094.12, -737.15], [1102.15, -736.68]], s0: 0.5, s1: 7.5, floors: [-3.03, -0.38], depth: 1.4, rail: 'timber' },
      { on: [[1102.07, -735.23], [1111.25, -734.69]], s0: 0.5, s1: 8.5, floors: [-3.03, -0.38], depth: 1.4, rail: 'timber' },
      { on: [[1060.5, -739.37], [1068.45, -738.91]], s0: 0.5, s1: 7.25, floors: [-3.03, -0.38], depth: 1.4, rail: 'timber' },
      { on: [[1068.36, -737.28], [1077.38, -736.76]], s0: 0.5, s1: 8.5, floors: [-3.03, -0.38], depth: 1.4, rail: 'timber' },
      { on: [[1051.56, -738.27], [1060.41, -737.75]], s0: 0.5, s1: 8.25, floors: [-3.03, -0.38], depth: 1.4, rail: 'timber' },
      { on: [[1076.76, -732.92], [1085.25, -732.42]], s0: 0.5, s1: 8, floors: [-3.03], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[1094.11, -744.1], [1085.67, -744.6]], s: 4.23, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A web photograph of the Solaria estate from the air (searching for Girasole and the Solaria) shows its flat-roofed
    // white blocks of six and seven storeys with bands of timber balconies and its rows of two-storey white houses with
    // flat roofs and timber balconies on the upper storey (sure for the estate: the blocks, the rows and the meadow match
    // the survey; which row is which cannot be told): the block Girasole I at Solaria 51 (five storeys by the register,
    // the survey's flat roof 20 m over the ground; batch 5 of 11/1755/1016) with its stair tower on the west. The block's
    // look is the photograph's high blocks: white render, dark frames, timber balconies in bands on the south.
    id: 'w126895489', name: 'Girasole I (Solaria 51)',
    exclude: [{ x: 1087.5, z: -768.4, r: 3 }],
    floor: -5.44, storey: 2.84, base: -6.49, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1091.16, -769.09], [1091.63, -774.8], [1084.23, -775.41], [1083.77, -769.69]], top: 16.3 },
      { ring: [[1076.98, -773.94], [1084.07, -773.36], [1083.77, -769.69], [1091.16, -769.09], [1091.46, -772.75], [1098.83, -772.14], [1097.95, -761.45], [1076.1, -763.24]], top: 14.74 }
    ],
    roofs: [],
    outline: [[1076.1, -763.24], [1097.95, -761.45], [1098.83, -772.14], [1091.46, -772.75], [1091.63, -774.8], [1084.23, -775.41], [1084.07, -773.36], [1076.98, -773.94]],
    cornice: { out: 0.35, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[1076.1, -763.24], [1097.95, -761.45]], s0: 0.5, s1: 21.25, floors: [-2.6, 0.24, 3.08, 5.92, 8.76, 11.6], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[1076.1, -763.24], [1097.95, -761.45]], s: 10.96, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The garage of the estate at Solaria 53.2 (one storey under a flat roof with a low pitched part, batch 4 of
    // 11/1755/1016) by the paved forecourt north of it. Mapillary has no photograph of it and the web search found none:
    // white render and four grey garage doors to the forecourt are guessed.
    id: 'w126895368', name: 'the garage at Solaria 53.2',
    exclude: [{ x: 1123.6, z: -761.9, r: 3 }],
    floor: -4.76, storey: 2.77, base: -5.81, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -1.99,
    parts: [
      { ring: [[1130.92, -755.88], [1131.19, -759.1], [1115.54, -760.38], [1115.27, -757.16]], roof: 0 },
      { ring: [[1116.15, -767.86], [1131.8, -766.57], [1131.19, -759.1], [1115.54, -760.38]], top: 1.07 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1130.92, 1.65, -755.88, 1130.94, 1.63, -756.13, 1118.39, 1.65, -756.91],
        [1130.94, 1.63, -756.13, 1131.19, 1.43, -759.1, 1118.39, 1.65, -756.91],
        [1131.19, 1.43, -759.1, 1115.54, 1.43, -760.38, 1118.39, 1.65, -756.91],
        [1115.54, 1.43, -760.38, 1115.52, 1.44, -760.21, 1118.39, 1.65, -756.91],
        [1115.52, 1.44, -760.21, 1115.27, 1.65, -757.16, 1118.39, 1.65, -756.91]
      ]
    }],
    outline: [[1131.8, -766.57], [1116.15, -767.86], [1115.27, -757.16], [1130.92, -755.88]],
    cornice: { out: 0.25, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    doors: [
      { on: [[1131.8, -766.57], [1116.15, -767.86]], s: 1.96, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[1131.8, -766.57], [1116.15, -767.86]], s: 5.89, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[1131.8, -766.57], [1116.15, -767.86]], s: 9.81, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[1131.8, -766.57], [1116.15, -767.86]], s: 13.74, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A web photograph of the Solaria estate from the air (searching for Girasole and the Solaria) shows its flat-roofed
    // white blocks of six and seven storeys with bands of timber balconies and its rows of two-storey white houses with
    // flat roofs and timber balconies on the upper storey (sure for the estate: the blocks, the rows and the meadow match
    // the survey; which row is which cannot be told): the block at Büelweg 11 (five storeys by the register, the survey's
    // flat roof 18 m over the ground; batch 3 of 11/1755/1016). Its look is the photograph's high blocks.
    id: 'w126895365', name: 'the block at Büelweg 11',
    exclude: [{ x: 1123.7, z: -823.4, r: 3 }],
    floor: -5.21, storey: 3.01, base: -6.26, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1124.77, -814.89], [1132.78, -811.3], [1137.09, -820.93], [1136.33, -821.26], [1137.93, -824.83], [1132.03, -827.47], [1132.29, -828.06], [1115.75, -835.46], [1114.14, -831.85], [1113.41, -832.18], [1109.39, -823.2], [1116.37, -820.08], [1116.13, -819.55], [1125.07, -815.55]], top: 13.15 }
    ],
    roofs: [],
    outline: [[1124.77, -814.89], [1132.78, -811.3], [1137.09, -820.93], [1136.33, -821.26], [1137.93, -824.83], [1132.03, -827.47], [1132.29, -828.06], [1115.75, -835.46], [1114.14, -831.85], [1113.41, -832.18], [1109.39, -823.2], [1116.37, -820.08], [1116.13, -819.55], [1125.07, -815.55]],
    cornice: { out: 0.35, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[1124.77, -814.89], [1132.78, -811.3]], s0: 0.5, s1: 8.25, floors: [-2.2, 0.81, 3.82, 6.83, 9.84], depth: 1.4, rail: 'timber' },
      { on: [[1132.78, -811.3], [1137.09, -820.93]], s0: 0.5, s1: 10, floors: [-2.2, 0.81, 3.82, 6.83, 9.84], depth: 1.4, rail: 'timber' },
      { on: [[1109.39, -823.2], [1116.37, -820.08]], s0: 0.5, s1: 7, floors: [-2.2, 0.81, 3.82, 6.83, 9.84], depth: 1.4, rail: 'timber' },
      { on: [[1116.13, -819.55], [1125.07, -815.55]], s0: 0.5, s1: 9.25, floors: [-2.2, 0.81, 3.82, 6.83, 9.84], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[1137.93, -824.83], [1132.03, -827.47]], s: 3.23, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A web photograph of the Solaria estate from the air (searching for Girasole and the Solaria) shows its flat-roofed
    // white blocks of six and seven storeys with bands of timber balconies and its rows of two-storey white houses with
    // flat roofs and timber balconies on the upper storey (sure for the estate: the blocks, the rows and the meadow match
    // the survey; which row is which cannot be told): the two-storey house at Solaria 56 under a flat roof (batch 1 of
    // 11/1755/1016), built like the estate's rows.
    id: 'w126895458', name: 'the house at Solaria 56',
    exclude: [{ x: 1126.3, z: -738.8, r: 3 }],
    floor: -4.61, storey: 2.91, base: -5.66, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1125.11, -742.74], [1125.21, -744.29], [1135.26, -743.7], [1134.67, -733.49], [1117.17, -734.52], [1117.68, -743.18]], top: 4.43 }
    ],
    roofs: [],
    outline: [[1125.11, -742.74], [1125.21, -744.29], [1135.26, -743.7], [1134.67, -733.49], [1117.17, -734.52], [1117.68, -743.18]],
    cornice: { out: 0.35, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[1117.17, -734.52], [1134.67, -733.49]], s0: 0.5, s1: 17, floors: [-1.7, 1.21], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[1125.11, -742.74], [1117.68, -743.18]], s: 3.72, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A web photograph of the Solaria estate from the air (searching for Girasole and the Solaria) shows its flat-roofed
    // white blocks of six and seven storeys with bands of timber balconies and its rows of two-storey white houses with
    // flat roofs and timber balconies on the upper storey (sure for the estate: the blocks, the rows and the meadow match
    // the survey; which row is which cannot be told): the block of flats of 1980 at Büelweg 16 (four storeys, the west
    // wing) and Girasole III at Büelweg 18 (three storeys, the east wing) joined by a low flat-roofed hall of two storeys
    // (Büelweg 16.1) and with a low wing on the south (Solaria 59.1), all one batch (6 of 11/1755/1016) that OpenStreetMap
    // draws as four buildings (w126895317, w126895505, w126895486, w1528038094), two stair heads on the wings' roofs. The
    // wings' look is the photograph's blocks; the hall and the south wing as garages (three doors to the parking on the
    // south) are guessed.
    id: 'w126895317', name: 'Büelweg 16 and Girasole III (Büelweg 18)',
    exclude: [{ x: 1165.1, z: -770.8, r: 3 }],
    floor: -4.34, storey: 2.72, base: -5.39, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    also: ['w126895505', 'w126895486', 'w1528038094'],
    parts: [
      { ring: [[1144.45, -785.8], [1148.54, -785.46], [1148.75, -788.03], [1144.66, -788.36]], top: 13.99, closed: true },
      { ring: [[1144.66, -788.36], [1148.75, -788.03], [1148.54, -785.46], [1144.45, -785.8]], top: 10.73, closed: true },
      { ring: [[1148.73, -786.37], [1148.87, -788.1], [1140.38, -788.79], [1140.24, -787.03], [1132.27, -787.69], [1131.33, -776.31], [1156.51, -774.24], [1157.45, -785.65]], top: 10.73 },
      { ring: [[1188.81, -775.66], [1188.8, -775.56], [1185.97, -775.79], [1185.73, -772.89], [1189.78, -772.56], [1189.88, -773.86], [1198.55, -773.15], [1197.6, -761.55], [1172.46, -763.61], [1173.4, -775.17], [1181.32, -774.52], [1181.46, -776.26]], top: 11.52 },
      { ring: [[1152.78, -753.65], [1171.75, -752.1], [1172.29, -758.7], [1153.32, -760.26]], top: 2.64 },
      { ring: [[1174.2, -775.11], [1174.78, -782.15], [1169.67, -782.56], [1169.73, -783.28], [1157.34, -784.3], [1156.51, -774.24], [1155.92, -774.29], [1154.76, -760.14], [1172.29, -758.7], [1172.14, -756.82], [1172.7, -756.77], [1173.25, -763.55], [1172.46, -763.61], [1173.4, -775.17]], top: 1.4 },
      { ring: [[1185.73, -772.89], [1189.78, -772.56], [1190.01, -775.46], [1185.97, -775.79]], top: 14.78, closed: true }
    ],
    roofs: [],
    outline: [[1174.2, -775.11], [1174.78, -782.15], [1169.67, -782.56], [1169.73, -783.28], [1157.34, -784.3], [1157.45, -785.65], [1148.73, -786.37], [1148.87, -788.1], [1140.38, -788.79], [1140.24, -787.03], [1132.27, -787.69], [1131.33, -776.31], [1155.92, -774.29], [1154.76, -760.14], [1153.32, -760.26], [1152.78, -753.65], [1171.75, -752.1], [1172.14, -756.82], [1172.7, -756.77], [1173.25, -763.55], [1197.6, -761.55], [1198.55, -773.15], [1189.88, -773.86], [1190.01, -775.46], [1188.8, -775.56], [1188.81, -775.66], [1181.46, -776.26], [1181.32, -774.52]],
    cornice: { out: 0.35, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[1131.33, -776.31], [1156.51, -774.24]], s0: 0.5, s1: 24.5, floors: [-1.62, 1.1], depth: 1.4, rail: 'timber' },
      { on: [[1131.33, -776.31], [1156.51, -774.24]], s0: 0.5, s1: 24.75, floors: [3.82, 6.54], depth: 1.4, rail: 'timber' },
      { on: [[1172.46, -763.61], [1197.6, -761.55]], s0: 1, s1: 24.5, floors: [-1.62, 1.1], depth: 1.4, rail: 'timber' },
      { on: [[1172.46, -763.61], [1197.6, -761.55]], s0: 0.5, s1: 24.5, floors: [3.82, 6.54], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[1140.24, -787.03], [1132.27, -787.69]], s: 4, w: 1.4, colour: [0.2, 0.2, 0.21] },
      { on: [[1152.78, -753.65], [1171.75, -752.1]], s: 3.17, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[1152.78, -753.65], [1171.75, -752.1]], s: 9.52, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[1152.78, -753.65], [1171.75, -752.1]], s: 15.86, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A web photograph of the Solaria estate from the air (searching for Girasole and the Solaria) shows its flat-roofed
    // white blocks of six and seven storeys with bands of timber balconies and its rows of two-storey white houses with
    // flat roofs and timber balconies on the upper storey (sure for the estate: the blocks, the rows and the meadow match
    // the survey; which row is which cannot be told): the house D2.1 at Solaria 62 (three storeys under a flat roof, batch
    // 9 of 11/1755/1016), built like the estate's rows.
    id: 'w126895391', name: 'Haus D2.1 (Solaria 62)',
    exclude: [{ x: 1176.6, z: -735.5, r: 3 }],
    floor: -3.34, storey: 2.77, base: -4.39, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1171.78, -731.38], [1180.65, -730.65], [1181.38, -739.52], [1172.51, -740.24]], top: 5.28 }
    ],
    roofs: [],
    outline: [[1171.78, -731.38], [1180.65, -730.65], [1181.38, -739.52], [1172.51, -740.24]],
    cornice: { out: 0.35, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[1171.78, -731.38], [1180.65, -730.65]], s0: 0.5, s1: 8.25, floors: [-0.57, 2.2], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[1181.38, -739.52], [1172.51, -740.24]], s: 4.45, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A web photograph of the Solaria estate from the air (searching for Girasole and the Solaria) shows its flat-roofed
    // white blocks of six and seven storeys with bands of timber balconies and its rows of two-storey white houses with
    // flat roofs and timber balconies on the upper storey (sure for the estate: the blocks, the rows and the meadow match
    // the survey; which row is which cannot be told): the house beside D2.1 (no address in the register; three storeys
    // under a flat roof, batch 0 of 11/1755/1016), built like the estate's rows.
    id: 'w126895386', name: 'the house east of Haus D2.1 (w126895386)',
    exclude: [{ x: 1191.3, z: -734.3, r: 3 }],
    floor: -2.91, storey: 2.73, base: -3.96, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1186.48, -730.08], [1187.22, -739.13], [1196, -738.41], [1195.26, -729.36]], top: 5.58 }
    ],
    roofs: [],
    outline: [[1186.48, -730.08], [1187.22, -739.13], [1196, -738.41], [1195.26, -729.36]],
    cornice: { out: 0.35, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[1186.48, -730.08], [1195.26, -729.36]], s0: 0.5, s1: 8.25, floors: [-0.18, 2.55], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[1196, -738.41], [1187.22, -739.13]], s: 4.4, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The house at Dischmastrasse 57 (three storeys) under a dark saddle roof (batch 7 of 11/1755/1013) and a lower roof
    // along its north side (batch 2), which OpenStreetMap draws as a building of its own (w1528041320). Mapillary has no
    // photograph of it and the web search found none: cream render, green shutters, dark logs on the top storey and timber
    // balconies are guessed.
    id: 'w126895313', name: 'the house at Dischmastrasse 57',
    exclude: [{ x: 1201.9, z: -482.8, r: 3 }, { x: 1205.1, z: -489.2, r: 3 }],
    floor: -2.04, storey: 2.73, base: -3.09, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1528041320'],
    timber: { from: 3.42, colour: C.logs },
    parts: [
      { ring: [[1212.93, -483.72], [1213.32, -483.6], [1209.46, -473.35], [1202.09, -476.12], [1200.54, -478.45], [1190.46, -481.58], [1194.45, -492.21], [1195.41, -491.85]], roof: 0 },
      { ring: [[1195.41, -491.85], [1197.67, -497.21], [1214.44, -488.29], [1212.94, -483.73]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1202.93, 9.64, -490.09, 1203.66, 10.2, -487.58, 1204.01, 10.2, -488.52],
        [1204.01, 10.2, -488.52, 1203.66, 10.2, -487.58, 1206.77, 9.16, -487.5],
        [1206.77, 9.16, -487.5, 1203.66, 10.2, -487.58, 1207.07, 8.96, -486.68],
        [1203.66, 10.2, -487.58, 1200.25, 10.2, -478.54, 1207.07, 8.96, -486.68],
        [1214.62, 6.16, -484.23, 1207.07, 8.96, -486.68, 1210.05, 6.16, -472.06],
        [1210.05, 6.16, -472.06, 1207.07, 8.96, -486.68, 1201.44, 9.41, -475.3],
        [1207.07, 8.96, -486.68, 1200.25, 10.2, -478.54, 1201.44, 9.41, -475.3],
        [1201.44, 9.41, -475.3, 1200.25, 10.2, -478.54, 1199.9, 10.2, -477.6],
        [1199.9, 10.2, -477.6, 1200.25, 10.2, -478.54, 1189.15, 6.18, -480.94],
        [1200.25, 10.2, -478.54, 1203.66, 10.2, -487.58, 1189.15, 6.18, -480.94],
        [1189.15, 6.18, -480.94, 1203.66, 10.2, -487.58, 1193.87, 6.18, -493.49],
        [1203.66, 10.2, -487.58, 1202.93, 9.64, -490.09, 1193.87, 6.18, -493.49]
      ]
    }, {
      skin: 'roof',
      tris: [
        [1211.96, 6.2, -480, 1213.36, 5.31, -482.63, 1212.99, 5.34, -482.73],
        [1212.99, 5.34, -482.73, 1213.36, 5.31, -482.63, 1213.02, 5.31, -482.81],
        [1213.02, 5.31, -482.81, 1213.36, 5.31, -482.63, 1213.32, 5.06, -483.6],
        [1206.3, 5.45, -485.88, 1212.94, 5.08, -483.73, 1205.99, 5.27, -486.72],
        [1203.36, 5.38, -487.69, 1205.99, 5.27, -486.72, 1202.29, 5.12, -489.26],
        [1194.71, 5.43, -492.11, 1195.41, 5.4, -491.85, 1197.3, 3.45, -498.26],
        [1195.41, 5.4, -491.85, 1202.29, 5.12, -489.26, 1197.3, 3.45, -498.26],
        [1197.3, 3.45, -498.26, 1202.29, 5.12, -489.26, 1215.35, 3.45, -488.65],
        [1202.29, 5.12, -489.26, 1205.99, 5.27, -486.72, 1215.35, 3.45, -488.65],
        [1205.99, 5.27, -486.72, 1212.94, 5.08, -483.73, 1215.35, 3.45, -488.65],
        [1212.94, 5.08, -483.73, 1213.32, 5.06, -483.6, 1215.35, 3.45, -488.65],
        [1213.32, 5.06, -483.6, 1213.36, 5.31, -482.63, 1215.35, 3.45, -488.65]
      ]
    }],
    outline: [[1195.41, -491.85], [1194.45, -492.21], [1190.46, -481.58], [1200.54, -478.45], [1202.09, -476.12], [1209.46, -473.35], [1213.32, -483.6], [1212.93, -483.72]],
    more: [{ id: 'w1528041320', ring: [[1212.94, -483.73], [1214.44, -488.29], [1197.67, -497.21], [1195.41, -491.85]] }],
    balconies: [
      { on: [[1190.46, -481.58], [1200.54, -478.45]], s0: 0.5, s1: 10, floors: [0.69, 3.42], depth: 1.3, rail: 'timber' },
      { on: [[1190.46, -481.58], [1200.54, -478.45]], s0: 6, s1: 10, floors: [6.15], depth: 1.3, rail: 'timber' },
      { on: [[1202.09, -476.12], [1209.46, -473.35]], s0: 0.5, s1: 7.25, floors: [0.69, 3.42], depth: 1.3, rail: 'timber' },
      { on: [[1209.46, -473.35], [1213.32, -483.6]], s0: 0.5, s1: 10.25, floors: [0.69, 3.42], depth: 1.3, rail: 'timber' },
      { on: [[1212.94, -483.73], [1214.44, -488.29]], s0: 0.5, s1: 4.25, floors: [0.69], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1197.67, -497.21], [1195.41, -491.85]], s: 2.91, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1201.73, -485.02, 11.1]]
  },
  {
    // A web photograph of the Solaria estate from the air (searching for Girasole and the Solaria) shows its flat-roofed
    // white blocks of six and seven storeys with bands of timber balconies and its rows of two-storey white houses with
    // flat roofs and timber balconies on the upper storey (sure for the estate: the blocks, the rows and the meadow match
    // the survey; which row is which cannot be told): the house D2.2 at Solaria 66 (three storeys under a flat roof, batch
    // 0 of 11/1755/1015), built like the estate's rows.
    id: 'w126895349', name: 'Haus D2.2 (Solaria 66)',
    exclude: [{ x: 1211, z: -731.7, r: 3 }],
    floor: -2.58, storey: 2.93, base: -3.63, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1219.81, -725.46], [1220.71, -736.39], [1202.19, -737.91], [1201.3, -726.98]], top: 6.52 }
    ],
    roofs: [],
    outline: [[1219.81, -725.46], [1220.71, -736.39], [1202.19, -737.91], [1201.3, -726.98]],
    cornice: { out: 0.35, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[1201.3, -726.98], [1219.81, -725.46]], s0: 0.5, s1: 18, floors: [0.35, 3.28], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[1220.71, -736.39], [1202.19, -737.91]], s: 9.29, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A web photograph of the Solaria estate from the air (searching for Girasole and the Solaria) shows its flat-roofed
    // white blocks of six and seven storeys with bands of timber balconies and its rows of two-storey white houses with
    // flat roofs and timber balconies on the upper storey (sure for the estate: the blocks, the rows and the meadow match
    // the survey; which row is which cannot be told): the house of 1976 at Solaria 65.1 (two storeys under a flat roof
    // with two chimneys in the aerial view, batch 7 of 11/1755/1016), built like the estate's rows.
    id: 'w126895396', name: 'the house at Solaria 65.1',
    exclude: [{ x: 1212.8, z: -762.9, r: 3 }],
    floor: -2.97, storey: 3.17, base: -4.02, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1217.11, -751.63], [1218.87, -773.16], [1208.34, -774.02], [1206.58, -752.49]], top: 3.67 }
    ],
    roofs: [],
    outline: [[1217.11, -751.63], [1218.87, -773.16], [1208.34, -774.02], [1206.58, -752.49]],
    cornice: { out: 0.35, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[1206.58, -752.49], [1217.11, -751.63]], s0: 0.5, s1: 10, floors: [0.2], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[1208.34, -774.02], [1206.58, -752.49]], s: 10.8, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A big barn without an address in the register under a brown saddle roof with a hipped south end (batch 0 of
    // 11/1755/1010) at the edge of the wood south of the house at Dischmastrasse 62. Mapillary has no photograph of it and
    // the web search found none: dark boards over a rubble foot and a hay door are guessed; the roof is brown as in the
    // aerial view.
    id: 'w1528041314', name: 'the barn south of Dischmastrasse 62 (w1528041314)',
    exclude: [{ x: 1255.7, z: -191.9, r: 3 }],
    floor: 2.84, storey: 2.65, base: 1.79, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 5.49, colour: C.barn },
    winUpTo: 5.49,
    parts: [
      { ring: [[1253.17, -202.5], [1248.42, -188.79], [1250.38, -182.11], [1253.48, -181.04], [1257.55, -184.4], [1262.68, -199.2]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [1263.32, 14.57, -199.51, 1259.13, 16.13, -200.43, 1257.97, 14.57, -184.1],
        [1259.13, 16.13, -200.43, 1252.52, 16.13, -181.37, 1257.97, 14.57, -184.1],
        [1257.97, 14.57, -184.1, 1252.52, 16.13, -181.37, 1253.58, 15.66, -180.48],
        [1253.58, 15.66, -180.48, 1252.52, 16.13, -181.37, 1252.36, 16.13, -180.9],
        [1252.36, 16.13, -180.9, 1252.52, 16.13, -181.37, 1249.98, 15.17, -181.73],
        [1249.98, 15.17, -181.73, 1252.52, 16.13, -181.37, 1247.89, 13.54, -188.8],
        [1252.52, 16.13, -181.37, 1259.13, 16.13, -200.43, 1247.89, 13.54, -188.8],
        [1247.89, 13.54, -188.8, 1259.13, 16.13, -200.43, 1252.86, 13.54, -203.13],
        [1252.86, 13.54, -203.13, 1259.13, 16.13, -200.43, 1259.29, 16.13, -200.9],
        [1259.13, 16.13, -200.43, 1263.32, 14.57, -199.51, 1259.29, 16.13, -200.9]
      ]
    }],
    outline: [[1253.17, -202.5], [1248.42, -188.79], [1250.38, -182.11], [1253.48, -181.04], [1257.55, -184.4], [1262.68, -199.2]],
    doors: [
      { on: [[1253.48, -181.04], [1257.55, -184.4]], s: 2.64, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[1257.55, -184.4], [1262.68, -199.2]], s: 7.83, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of two storeys at Dischmastrasse 62 under a dark saddle roof (batch 6 of 11/1756/1011), north of the barn.
    // Mapillary has no photograph of it and the web search found none: a whitewashed stone ground floor under dark logs,
    // green shutters and a carved balcony are guessed.
    id: 'w784450816', name: 'the house at Dischmastrasse 62',
    exclude: [{ x: 1261.5, z: -209.6, r: 3 }],
    floor: 0.44, storey: 2.65, base: -0.61, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 5.74, colour: C.logs },
    parts: [
      { ring: [[1255.31, -201.75], [1260.88, -219.08], [1267.4, -216.99], [1261.79, -199.51]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1254.84, 8.41, -201.92, 1255.31, 8.63, -201.75, 1260.55, 8.42, -219.71],
        [1255.31, 8.63, -201.75, 1264.01, 10.01, -218.08, 1260.55, 8.42, -219.71],
        [1260.55, 8.42, -219.71, 1264.01, 10.01, -218.08, 1264.17, 10.01, -218.55],
        [1264.17, 10.01, -218.55, 1264.01, 10.01, -218.08, 1268.03, 8.84, -217.31],
        [1262.26, 8.84, -199.35, 1268.03, 8.84, -217.31, 1261.79, 8.99, -199.51],
        [1268.03, 8.84, -217.31, 1264.01, 10.01, -218.08, 1261.79, 8.99, -199.51],
        [1261.79, 8.99, -199.51, 1264.01, 10.01, -218.08, 1258.42, 10.01, -200.68],
        [1264.01, 10.01, -218.08, 1255.31, 8.63, -201.75, 1258.42, 10.01, -200.68]
      ]
    }],
    outline: [[1255.31, -201.75], [1260.88, -219.08], [1267.4, -216.99], [1261.79, -199.51]],
    balconies: [
      { on: [[1261.79, -199.51], [1267.4, -216.99]], s0: 4.75, s1: 17.75, floors: [3.09], depth: 1.1, rail: 'carved' },
      { on: [[1261.79, -199.51], [1267.4, -216.99]], s0: 0.5, s1: 17.75, floors: [5.74], depth: 1.1, rail: 'carved' },
      { on: [[1255.31, -201.75], [1261.79, -199.51]], s0: 0.5, s1: 6.25, floors: [5.74], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[1267.4, -216.99], [1260.88, -219.08]], s: 3.42, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1261.3, -212.57, 10.91]]
  },
  {
    // The house at Duchliweg 1b (four storeys on the slope) under a dark saddle roof (batch 6 of 11/1756/1016) and the
    // flat-roofed garage dug into the slope south of it (batch 7, top 7.8; it has no OpenStreetMap building). Mapillary
    // has no photograph of it and the web search found none: white render, brown shutters, dark logs on the top storey,
    // timber balconies and two garage doors to the Duchliweg are guessed.
    id: 'w127034253', name: 'the house at Duchliweg 1b',
    exclude: [{ x: 1291.6, z: -808.6, r: 3 }, { x: 1286.1, z: -825.1, r: 3 }],
    floor: 2.08, storey: 2.71, base: 1.03, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 4.79, colour: C.logs },
    parts: [
      { ring: [[1284.27, -818.51], [1284.44, -818.52], [1284.63, -815.02], [1292.91, -815.47], [1292.72, -818.96], [1297.82, -819.24], [1298.96, -798.46], [1293.45, -798.16], [1293.34, -800.28], [1288.27, -800], [1288.19, -801.45], [1285.21, -801.29]], top: 7.79, railing: [0.13, 0.068, 0.036] },
      { ring: [[1292.13, -829.86], [1291.11, -829.81], [1290.82, -835.17], [1284.39, -834.82], [1284.47, -833.43], [1279.3, -833.14], [1279.75, -824.81], [1281.29, -824.77], [1281.53, -820.44], [1284.33, -820.56], [1284.63, -815.02], [1292.91, -815.47]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1278.19, 17.89, -825.87, 1279.69, 17.89, -825.96, 1277.72, 14.43, -834.55],
        [1277.72, 14.43, -834.55, 1279.69, 17.89, -825.96, 1282.89, 14.42, -834.84],
        [1279.69, 17.89, -825.96, 1292.31, 17.89, -826.64, 1282.89, 14.42, -834.84],
        [1282.81, 13.86, -836.24, 1282.89, 14.42, -834.84, 1292.24, 13.86, -836.75],
        [1292.24, 13.86, -836.75, 1282.89, 14.42, -834.84, 1292.53, 16.01, -831.39],
        [1282.89, 14.42, -834.84, 1292.31, 17.89, -826.64, 1292.53, 16.01, -831.39],
        [1293.55, 16.01, -831.44, 1292.53, 16.01, -831.39, 1293.8, 17.89, -826.72],
        [1292.53, 16.01, -831.39, 1292.31, 17.89, -826.64, 1293.8, 17.89, -826.72],
        [1293.8, 17.89, -826.72, 1292.31, 17.89, -826.64, 1294.49, 12.97, -814.05],
        [1283.21, 12.97, -813.44, 1294.49, 12.97, -814.05, 1282.91, 15.13, -819],
        [1294.49, 12.97, -814.05, 1292.31, 17.89, -826.64, 1282.91, 15.13, -819],
        [1280.11, 15.14, -818.88, 1282.91, 15.13, -819, 1279.87, 16.86, -823.31],
        [1282.91, 15.13, -819, 1292.31, 17.89, -826.64, 1279.87, 16.86, -823.31],
        [1292.31, 17.89, -826.64, 1279.69, 17.89, -825.96, 1279.87, 16.86, -823.31],
        [1279.87, 16.86, -823.31, 1279.69, 17.89, -825.96, 1278.33, 16.91, -823.36],
        [1279.69, 17.89, -825.96, 1278.19, 17.89, -825.87, 1278.33, 16.91, -823.36]
      ]
    }],
    outline: [[1285.21, -801.29], [1288.19, -801.45], [1288.27, -800], [1293.34, -800.28], [1293.45, -798.16], [1298.96, -798.46], [1297.82, -819.24], [1292.72, -818.96], [1292.13, -829.86], [1291.11, -829.81], [1290.82, -835.17], [1284.39, -834.82], [1284.47, -833.43], [1279.3, -833.14], [1279.75, -824.81], [1281.29, -824.77], [1281.53, -820.44], [1284.33, -820.56], [1284.44, -818.52], [1284.27, -818.51]],
    doors: [
      { on: [[1281.29, -824.77], [1281.53, -820.44]], s: 2.17, w: 1.1, colour: [0.22, 0.11, 0.05] },
      { on: [[1284.27, -818.51], [1285.21, -801.29]], s: 4.31, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true },
      { on: [[1284.27, -818.51], [1285.21, -801.29]], s: 12.93, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true }
    ],
    chimneys: [[1283.7, -825.27, 18.79]]
  },
  {
    // The house at Duchliweg 3 (four storeys on the slope) under a dark saddle roof (batch 10 of 11/1756/1016). Mapillary
    // has no photograph of it and the web search found none: broken white render, green shutters, dark logs on the top
    // storey and timber balconies are guessed.
    id: 'w127034444', name: 'the house at Duchliweg 3',
    exclude: [{ x: 1287.1, z: -795.4, r: 3 }],
    floor: 2.07, storey: 3.11, base: 1.02, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 8.29, colour: C.logs },
    parts: [
      { ring: [[1280.2, -801.01], [1280.75, -790.91], [1282.63, -790.96], [1282.7, -789.6], [1286.93, -789.87], [1286.96, -789.34], [1293.91, -789.72], [1293.34, -800.28], [1288.27, -800], [1288.19, -801.45]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1294.28, 12.67, -801.34, 1293.55, 14.63, -796.35, 1294.55, 14.63, -796.41],
        [1294.55, 14.63, -796.41, 1293.55, 14.63, -796.35, 1294.97, 11.33, -788.77],
        [1286.02, 11.33, -788.28, 1294.97, 11.33, -788.77, 1285.99, 11.56, -788.81],
        [1294.97, 11.33, -788.77, 1293.55, 14.63, -796.35, 1285.99, 11.56, -788.81],
        [1293.55, 14.63, -796.35, 1280.49, 14.63, -795.64, 1285.99, 11.56, -788.81],
        [1281.76, 11.54, -788.54, 1285.99, 11.56, -788.81, 1281.68, 12.14, -789.94],
        [1285.99, 11.56, -788.81, 1280.49, 14.63, -795.64, 1281.68, 12.14, -789.94],
        [1281.68, 12.14, -789.94, 1280.49, 14.63, -795.64, 1279.8, 12.16, -789.88],
        [1279.8, 12.16, -789.88, 1280.49, 14.63, -795.64, 1279.49, 14.63, -795.59],
        [1279.49, 14.63, -795.59, 1280.49, 14.63, -795.64, 1279.15, 12.1, -801.96],
        [1289.14, 12.1, -802.5, 1279.15, 12.1, -801.96, 1289.22, 12.67, -801.06],
        [1279.15, 12.1, -801.96, 1280.49, 14.63, -795.64, 1289.22, 12.67, -801.06],
        [1280.49, 14.63, -795.64, 1293.55, 14.63, -796.35, 1289.22, 12.67, -801.06],
        [1293.55, 14.63, -796.35, 1294.28, 12.67, -801.34, 1289.22, 12.67, -801.06]
      ]
    }],
    outline: [[1280.2, -801.01], [1280.75, -790.91], [1282.63, -790.96], [1282.7, -789.6], [1286.93, -789.87], [1286.96, -789.34], [1293.91, -789.72], [1293.34, -800.28], [1288.27, -800], [1288.19, -801.45]],
    balconies: [
      { on: [[1282.7, -789.6], [1286.93, -789.87]], s0: 0.5, s1: 3.5, floors: [5.18, 8.29], depth: 1.3, rail: 'timber' },
      { on: [[1286.96, -789.34], [1293.91, -789.72]], s0: 0.5, s1: 6, floors: [5.18], depth: 1.3, rail: 'timber' },
      { on: [[1286.96, -789.34], [1293.91, -789.72]], s0: 0.5, s1: 6.25, floors: [8.29], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1280.2, -801.01], [1280.75, -790.91]], s: 5.06, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1289.23, -797.02, 15.53]]
  },
  {
    // The family house of 2009 at Mattawaldstrasse 8 (two storeys over a basement) under a grey saddle roof (batch 9 of
    // 11/1756/1017). Mapillary has no photograph of it and the web search found none: white render, dark frames, fresh
    // larch on the top storey and timber balconies are guessed.
    id: 'w784406305', name: 'the house at Mattawaldstrasse 8',
    exclude: [{ x: 1304.1, z: -843.6, r: 3 }],
    floor: 6.47, storey: 3.3, base: 5.42, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 13.07, colour: C.freshLarch },
    parts: [
      { ring: [[1304.23, -850.49], [1302.53, -849.62], [1300.85, -850.32], [1299.96, -849.8], [1299.25, -847.73], [1297.31, -846.45], [1302.74, -837.18], [1305.79, -838.84], [1307.02, -836.74], [1310.94, -839.04]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1299.23, 20.44, -841.2, 1300.09, 20.44, -841.71, 1295.97, 18, -846.76],
        [1295.97, 18, -846.76, 1300.09, 20.44, -841.71, 1298.41, 17.94, -848.38],
        [1300.09, 20.44, -841.71, 1307.01, 20.44, -845.76, 1298.41, 17.94, -848.38],
        [1300.78, 17.4, -851.43, 1299.13, 17.4, -850.47, 1302.48, 17.96, -850.72],
        [1299.13, 17.4, -850.47, 1298.41, 17.94, -848.38, 1302.48, 17.96, -850.72],
        [1298.41, 17.94, -848.38, 1307.01, 20.44, -845.76, 1302.48, 17.96, -850.72],
        [1302.48, 17.96, -850.72, 1307.01, 20.44, -845.76, 1304.62, 18.01, -851.81],
        [1304.62, 18.01, -851.81, 1307.01, 20.44, -845.76, 1307.87, 20.44, -846.26],
        [1307.87, 20.44, -846.26, 1307.01, 20.44, -845.76, 1312.31, 16.43, -838.68],
        [1306.67, 16.43, -835.38, 1312.31, 16.43, -838.68, 1305.42, 17.55, -837.5],
        [1312.31, 16.43, -838.68, 1307.01, 20.44, -845.76, 1305.42, 17.55, -837.5],
        [1307.01, 20.44, -845.76, 1300.09, 20.44, -841.71, 1305.42, 17.55, -837.5],
        [1305.42, 17.55, -837.5, 1300.09, 20.44, -841.71, 1302.36, 17.6, -835.84],
        [1300.09, 20.44, -841.71, 1299.23, 20.44, -841.2, 1302.36, 17.6, -835.84]
      ]
    }],
    outline: [[1304.23, -850.49], [1302.53, -849.62], [1300.85, -850.32], [1299.96, -849.8], [1299.25, -847.73], [1297.31, -846.45], [1302.74, -837.18], [1305.79, -838.84], [1307.02, -836.74], [1310.94, -839.04]],
    doors: [
      { on: [[1310.94, -839.04], [1304.23, -850.49]], s: 6.64, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1302.71, -842.19, 21.34]]
  },
  {
    // A stable of 1900 on the slope by the Duchliweg under a dark saddle roof (batch 1 of 11/1756/1015). Mapillary has no
    // photograph of it and the web search found none: dark boards over a rubble foot and a hay door are guessed.
    id: 'w117012209', name: 'the stable at Duchliweg 5.1',
    exclude: [{ x: 1308.2, z: -718.6, r: 3 }],
    floor: 4.42, storey: 2.65, base: 3.37, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 7.07, colour: C.barn },
    winUpTo: 7.07,
    parts: [
      { ring: [[1305.42, -711.86], [1315.34, -717.85], [1310.88, -725.23], [1300.96, -719.24]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1313.63, 17.19, -721.64, 1313.21, 17.19, -721.38, 1316.02, 15.08, -717.68],
        [1313.21, 17.19, -721.38, 1303.29, 17.19, -715.39, 1316.02, 15.08, -717.68],
        [1316.02, 15.08, -717.68, 1303.29, 17.19, -715.39, 1305.25, 15.08, -711.18],
        [1305.25, 15.08, -711.18, 1303.29, 17.19, -715.39, 1302.86, 17.19, -715.13],
        [1302.86, 17.19, -715.13, 1303.29, 17.19, -715.39, 1300.28, 15.18, -719.41],
        [1300.28, 15.18, -719.41, 1303.29, 17.19, -715.39, 1311.05, 15.18, -725.92],
        [1303.29, 17.19, -715.39, 1313.21, 17.19, -721.38, 1311.05, 15.18, -725.92],
        [1313.21, 17.19, -721.38, 1313.63, 17.19, -721.64, 1311.05, 15.18, -725.92]
      ]
    }],
    outline: [[1305.42, -711.86], [1315.34, -717.85], [1310.88, -725.23], [1300.96, -719.24]],
    doors: [
      { on: [[1300.96, -719.24], [1305.42, -711.86]], s: 4.31, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[1310.88, -725.23], [1300.96, -719.24]], s: 5.79, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of flats of 2009 at Mattawaldstrasse 8a (three storeys) under a roof of red tiles (batch 11 of 11/1756/1016;
    // red in the aerial view). Mapillary has no photograph of it and the web search found none: cream render, dark frames,
    // fresh larch on the top storey and timber balconies are guessed.
    id: 'w784406306', name: 'the house of flats at Mattawaldstrasse 8a',
    exclude: [{ x: 1313, z: -816.6, r: 3 }],
    floor: 8.54, storey: 2.65, base: 7.49, colour: C.cream, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 16.49, colour: C.freshLarch },
    parts: [
      { ring: [[1310.07, -809.14], [1319.99, -812.82], [1315.87, -823.91], [1305.95, -820.23]], roof: 0 }
    ],
    roofs: [{
      skin: 'tiles',
      tris: [
        [1316.46, 19.05, -825.2, 1317.94, 22.11, -818.34, 1318.88, 22.11, -818.69],
        [1318.88, 22.11, -818.69, 1317.94, 22.11, -818.34, 1321.28, 19.05, -812.23],
        [1317.94, 22.11, -818.34, 1308.02, 22.11, -814.65, 1321.28, 19.05, -812.23],
        [1321.28, 19.05, -812.23, 1308.02, 22.11, -814.65, 1309.48, 19.04, -807.85],
        [1309.48, 19.04, -807.85, 1308.02, 22.11, -814.65, 1307.08, 22.11, -814.3],
        [1307.08, 22.11, -814.3, 1308.02, 22.11, -814.65, 1304.66, 19.05, -820.82],
        [1308.02, 22.11, -814.65, 1317.94, 22.11, -818.34, 1304.66, 19.05, -820.82],
        [1317.94, 22.11, -818.34, 1316.46, 19.05, -825.2, 1304.66, 19.05, -820.82]
      ]
    }],
    outline: [[1310.07, -809.14], [1319.99, -812.82], [1315.87, -823.91], [1305.95, -820.23]],
    balconies: [
      { on: [[1310.07, -809.14], [1319.99, -812.82]], s0: 0.5, s1: 3.25, floors: [11.19], depth: 1.3, rail: 'timber' },
      { on: [[1310.07, -809.14], [1319.99, -812.82]], s0: 0.5, s1: 7, floors: [13.84], depth: 1.3, rail: 'timber' },
      { on: [[1310.07, -809.14], [1319.99, -812.82]], s0: 0.5, s1: 10, floors: [16.49], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1319.99, -812.82], [1315.87, -823.91]], s: 5.92, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1314.44, -818, 23.01]]
  },
  {
    // A house of flats of 2009 at Mattawaldstrasse 8b (three storeys) under roofs of red tiles (batches 9, 0 and 1 of
    // 11/1756/1016; red in the aerial view). Mapillary has no photograph of it and the web search found none: cream
    // render, dark frames, fresh larch on the top storey and timber balconies are guessed.
    id: 'w784406307', name: 'the house of flats at Mattawaldstrasse 8b',
    exclude: [{ x: 1313.2, z: -785.6, r: 3 }, { x: 1313.8, z: -777.6, r: 3 }, { x: 1320.8, z: -780.7, r: 3 }],
    floor: 7.76, storey: 2.69, base: 6.71, colour: C.cream, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 21.21, colour: C.freshLarch },
    parts: [
      { ring: [[1321.47, -790.7], [1321.45, -791.27], [1304.98, -790.83], [1304.94, -779.82], [1314.54, -780.18]], roof: 0 },
      { ring: [[1315.68, -775.96], [1315.09, -775.22], [1312.37, -777.34], [1314.56, -780.14]], roof: 1 },
      { ring: [[1313.85, -782.75], [1320.08, -790.59], [1323.12, -790.84], [1327.82, -773.37], [1317.14, -770.51]], roof: 2 }
    ],
    roofs: [{
      skin: 'tiles',
      tris: [
        [1316.4, 22.83, -785.95, 1304.96, 22.83, -785.52, 1313.85, 21.45, -782.75],
        [1314.56, 20.28, -780.14, 1314.54, 20.3, -780.18, 1313.79, 19.86, -779.16],
        [1314.54, 20.3, -780.18, 1313.85, 21.45, -782.75, 1313.79, 19.86, -779.16],
        [1313.79, 19.86, -779.16, 1313.85, 21.45, -782.75, 1303.94, 19.86, -778.78],
        [1313.85, 21.45, -782.75, 1304.96, 22.83, -785.52, 1303.94, 19.86, -778.78],
        [1303.94, 19.86, -778.78, 1304.96, 22.83, -785.52, 1303.96, 22.83, -785.49],
        [1303.96, 22.83, -785.49, 1304.96, 22.83, -785.52, 1303.98, 19.79, -791.8],
        [1304.96, 22.83, -785.52, 1316.4, 22.83, -785.95, 1303.98, 19.79, -791.8],
        [1316.4, 22.83, -785.95, 1320.08, 20.66, -790.59, 1303.98, 19.79, -791.8],
        [1303.98, 19.79, -791.8, 1320.08, 20.66, -790.59, 1322.41, 19.88, -792.3],
        [1320.08, 20.66, -790.59, 1321.47, 20.63, -790.7, 1322.41, 19.88, -792.3],
        [1321.47, 20.63, -790.7, 1322.46, 20.61, -790.79, 1322.41, 19.88, -792.3]
      ]
    }, {
      skin: 'tiles',
      tris: [
        [1314.54, 24.28, -780.2, 1313.67, 25.05, -776.32, 1314.59, 24.3, -780.19],
        [1314.59, 24.3, -780.19, 1313.67, 25.05, -776.32, 1316.47, 25.05, -779.9],
        [1316.47, 25.05, -779.9, 1313.67, 25.05, -776.32, 1315.68, 24.28, -775.97],
        [1315.68, 24.28, -775.97, 1313.67, 25.05, -776.32, 1315.68, 24.28, -775.96],
        [1316, 23.85, -774.75, 1315.68, 24.28, -775.96, 1315.26, 23.85, -773.81],
        [1315.26, 23.85, -773.81, 1315.68, 24.28, -775.96, 1313.06, 25.05, -775.53],
        [1315.68, 24.28, -775.96, 1313.67, 25.05, -776.32, 1313.06, 25.05, -775.53],
        [1313.06, 25.05, -775.53, 1313.67, 25.05, -776.32, 1310.97, 23.85, -777.17],
        [1313.67, 25.05, -776.32, 1314.54, 24.28, -780.2, 1310.97, 23.85, -777.17],
        [1314.54, 24.28, -780.2, 1314.23, 23.85, -781.35, 1310.97, 23.85, -777.17]
      ]
    }, {
      skin: 'tiles',
      tris: [
        [1315.67, 24.28, -775.96, 1322.92, 26.86, -772.06, 1315.68, 24.28, -775.97],
        [1315.68, 24.28, -775.97, 1322.92, 26.86, -772.06, 1316.47, 25.05, -779.9],
        [1322.92, 26.86, -772.06, 1318.48, 26.86, -788.58, 1316.47, 25.05, -779.9],
        [1313.78, 23.85, -779.15, 1314.56, 24.28, -780.14, 1312.76, 23.85, -782.98],
        [1314.56, 24.28, -780.14, 1314.59, 24.3, -780.19, 1312.76, 23.85, -782.98],
        [1314.59, 24.3, -780.19, 1316.47, 25.05, -779.9, 1312.76, 23.85, -782.98],
        [1316.47, 25.05, -779.9, 1318.48, 26.86, -788.58, 1312.76, 23.85, -782.98],
        [1312.76, 23.85, -782.98, 1318.48, 26.86, -788.58, 1318.16, 26.86, -789.78],
        [1318.16, 26.86, -789.78, 1318.48, 26.86, -788.58, 1319.56, 26, -791.55],
        [1319.56, 26, -791.55, 1318.48, 26.86, -788.58, 1323.88, 23.98, -791.91],
        [1323.88, 23.98, -791.91, 1318.48, 26.86, -788.58, 1329.04, 23.97, -772.67],
        [1318.48, 26.86, -788.58, 1322.92, 26.86, -772.06, 1329.04, 23.97, -772.67],
        [1329.04, 23.97, -772.67, 1322.92, 26.86, -772.06, 1323.18, 26.86, -771.09],
        [1323.18, 26.86, -771.09, 1322.92, 26.86, -772.06, 1316.43, 23.85, -769.28],
        [1322.92, 26.86, -772.06, 1315.67, 24.28, -775.96, 1316.43, 23.85, -769.28],
        [1315.67, 24.28, -775.96, 1315.09, 23.95, -775.21, 1316.43, 23.85, -769.28],
        [1316.43, 23.85, -769.28, 1315.09, 23.95, -775.21, 1314.78, 23.85, -775.46]
      ]
    }],
    outline: [[1317.14, -770.51], [1327.82, -773.37], [1323.12, -790.84], [1321.47, -790.7], [1321.45, -791.27], [1304.98, -790.83], [1304.94, -779.82], [1314.54, -780.18], [1314.55, -780.13], [1312.37, -777.34], [1315.09, -775.22], [1315.68, -775.96]],
    balconies: [
      { on: [[1304.94, -779.82], [1314.54, -780.18]], s0: 0.5, s1: 9, floors: [10.45, 13.14, 15.83], depth: 1.3, rail: 'timber' },
      { on: [[1317.14, -770.51], [1327.82, -773.37]], s0: 0.5, s1: 3.5, floors: [13.14], depth: 1.3, rail: 'timber' },
      { on: [[1317.14, -770.51], [1327.82, -773.37]], s0: 0.5, s1: 8.5, floors: [15.83], depth: 1.3, rail: 'timber' },
      { on: [[1317.14, -770.51], [1327.82, -773.37]], s0: 0.5, s1: 10, floors: [18.52], depth: 1.3, rail: 'timber' },
      { on: [[1317.14, -770.51], [1327.82, -773.37]], s0: 0.5, s1: 10.5, floors: [21.21], depth: 1.3, rail: 'timber' },
      { on: [[1317.14, -770.51], [1327.82, -773.37]], s0: 5, s1: 7, floors: [23.9], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1327.82, -773.37], [1323.12, -790.84]], s: 9.05, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1319.05, -783.01, 27.76]]
  },
  {
    // An old house of 1900 at Mattawaldstrasse 9 (two storeys over a tall basement on the steep slope) under a dark saddle
    // roof (batch 5 of 11/1756/1017). Mapillary has no photograph of it and the web search found none: a whitewashed stone
    // ground floor under dark logs, green shutters and a carved balcony are guessed.
    id: 'w117012270', name: 'the house at Mattawaldstrasse 9',
    exclude: [{ x: 1338.1, z: -857.3, r: 3 }],
    floor: 12.45, storey: 2.65, base: 11.4, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 17.75, colour: C.logs },
    parts: [
      { ring: [[1339.23, -864.15], [1331.01, -860.07], [1335.89, -850.24], [1341.23, -852.88], [1342.33, -850.67], [1345.22, -852.1]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1339.91, 19.85, -866.16, 1342.14, 22.7, -858.29, 1343.49, 22.7, -858.96],
        [1343.49, 22.7, -858.96, 1342.14, 22.7, -858.29, 1347.23, 19.79, -851.42],
        [1341.66, 19.79, -848.65, 1347.23, 19.79, -851.42, 1340.56, 20.64, -850.87],
        [1347.23, 19.79, -851.42, 1342.14, 22.7, -858.29, 1340.56, 20.64, -850.87],
        [1342.14, 22.7, -858.29, 1333.92, 22.7, -854.2, 1340.56, 20.64, -850.87],
        [1340.56, 20.64, -850.87, 1333.92, 22.7, -854.2, 1335.21, 20.65, -848.23],
        [1335.21, 20.65, -848.23, 1333.92, 22.7, -854.2, 1332.58, 22.7, -853.53],
        [1332.58, 22.7, -853.53, 1333.92, 22.7, -854.2, 1328.99, 19.85, -860.74],
        [1333.92, 22.7, -854.2, 1342.14, 22.7, -858.29, 1328.99, 19.85, -860.74],
        [1342.14, 22.7, -858.29, 1339.91, 19.85, -866.16, 1328.99, 19.85, -860.74]
      ]
    }],
    outline: [[1339.23, -864.15], [1331.01, -860.07], [1335.89, -850.24], [1341.23, -852.88], [1342.33, -850.67], [1345.22, -852.1]],
    doors: [
      { on: [[1331.01, -860.07], [1335.89, -850.24]], s: 5.49, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1339.27, -857.87, 23.6]]
  },
  {
    // A house of three storeys on the slope at Mattawaldstrasse 11 under a dark saddle roof (batch 5 of 11/1756/1016).
    // Mapillary has no photograph of it and the web search found none: white render, brown shutters, dark logs on the top
    // storey and timber balconies are guessed.
    id: 'w117012277', name: 'the house at Mattawaldstrasse 11',
    exclude: [{ x: 1340.7, z: -824.6, r: 3 }],
    floor: 14.61, storey: 2.65, base: 13.56, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 19.91, colour: C.logs },
    parts: [
      { ring: [[1340.22, -817.66], [1346.37, -820.72], [1341.04, -831.45], [1334.89, -828.39]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1343.22, 25.5, -827.06, 1337.06, 25.5, -824, 1339.77, 22.5, -816.32],
        [1339.77, 22.5, -816.32, 1337.06, 25.5, -824, 1336.17, 25.5, -823.56],
        [1336.17, 25.5, -823.56, 1337.06, 25.5, -824, 1333.55, 23.02, -828.84],
        [1333.55, 23.02, -828.84, 1337.06, 25.5, -824, 1341.49, 23.02, -832.79],
        [1337.06, 25.5, -824, 1343.22, 25.5, -827.06, 1341.49, 23.02, -832.79],
        [1341.49, 23.02, -832.79, 1343.22, 25.5, -827.06, 1344.11, 25.5, -827.51],
        [1344.11, 25.5, -827.51, 1343.22, 25.5, -827.06, 1347.71, 22.5, -820.27],
        [1343.22, 25.5, -827.06, 1339.77, 22.5, -816.32, 1347.71, 22.5, -820.27]
      ]
    }],
    outline: [[1340.22, -817.66], [1346.37, -820.72], [1341.04, -831.45], [1334.89, -828.39]],
    doors: [
      { on: [[1334.89, -828.39], [1340.22, -817.66]], s: 5.99, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1339.35, -824.14, 26.4]]
  },
  {
    // A web photograph (searching for Dischmastrasse 59) shows flat-roofed houses of flats of four storeys clad in
    // weathered larch boards with a pale grey lift tower and balconies at the corners, looking south-west over Davos Dorf
    // (fairly sure: the age, the storeys and the flat roofs match); taken from it: the house of flats of 2008 at
    // Dischmastrasse 59a (three storeys and a top storey under flat roofs, batch 4 of 11/1756/1011). The user's
    // photograph IMG_5226 of December 2026 (from the Dischmastrasse west of it): larch weathered silver-grey, dark frames,
    // a white eaves slab and balconies with glass railings; the lift tower is left out.
    id: 'w155219043', name: 'the house of flats at Dischmastrasse 59a',
    exclude: [{ x: 1346, z: -267.2, r: 3 }],
    floor: 0.77, storey: 3.12, base: -0.28, colour: C.greyLarch, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    modern: true,
    parts: [
      { ring: [[1351.08, -271.61], [1355.5, -266.99], [1359.65, -270.97], [1349.43, -281.62], [1342.5, -274.97], [1344.09, -273.31], [1348.26, -277.31], [1352.46, -272.93]], top: 10.58, colour: C.greyLarch, timber: 'all' },
      { ring: [[1347.81, -256.64], [1346.31, -258.2], [1350.88, -262.58], [1352.38, -261.02], [1356.99, -265.44], [1351.08, -271.61], [1352.46, -272.93], [1348.26, -277.31], [1343.78, -273.01], [1342.33, -274.52], [1332.25, -264.85], [1343.81, -252.8]], top: 13.53, colour: C.greyLarch, timber: 'all' }
    ],
    roofs: [],
    outline: [[1347.81, -256.64], [1346.31, -258.2], [1350.88, -262.58], [1352.38, -261.02], [1356.99, -265.44], [1355.5, -266.99], [1359.65, -270.97], [1349.43, -281.62], [1342.5, -274.97], [1344.09, -273.31], [1343.78, -273.01], [1342.33, -274.52], [1332.25, -264.85], [1343.81, -252.8]],
    cornice: { out: 0.9, thick: 0.35, colour: [0.62, 0.62, 0.6] },
    // (the room-high glazing behind the balconies, IMG_5226)
    glazing: [
      { on: [[1355.5, -266.99], [1359.65, -270.97]], s0: 0.80, s1: 4.95, y0: 0.87, y1: 3.44 },
      { on: [[1355.5, -266.99], [1359.65, -270.97]], s0: 0.80, s1: 4.95, y0: 3.99, y1: 6.56 },
      { on: [[1355.5, -266.99], [1359.65, -270.97]], s0: 0.80, s1: 4.95, y0: 7.11, y1: 9.68 },
      { on: [[1346.31, -258.2], [1350.88, -262.58]], s0: 0.80, s1: 5.45, y0: 0.87, y1: 3.44 },
      { on: [[1346.31, -258.2], [1350.88, -262.58]], s0: 0.80, s1: 5.45, y0: 3.99, y1: 6.56 },
      { on: [[1346.31, -258.2], [1350.88, -262.58]], s0: 0.80, s1: 5.45, y0: 7.11, y1: 9.68 },
      { on: [[1346.31, -258.2], [1350.88, -262.58]], s0: 0.80, s1: 5.45, y0: 10.23, y1: 12.80 },
      { on: [[1352.38, -261.02], [1356.99, -265.44]], s0: 0.80, s1: 5.45, y0: 0.87, y1: 3.44 },
      { on: [[1352.38, -261.02], [1356.99, -265.44]], s0: 0.80, s1: 5.45, y0: 3.99, y1: 6.56 },
      { on: [[1352.38, -261.02], [1356.99, -265.44]], s0: 0.80, s1: 5.45, y0: 7.11, y1: 9.68 },
      { on: [[1352.38, -261.02], [1356.99, -265.44]], s0: 0.80, s1: 5.45, y0: 10.23, y1: 12.80 },
      { on: [[1332.25, -264.85], [1343.81, -252.8]], s0: 0.80, s1: 3.85, y0: 0.87, y1: 3.44 },
      { on: [[1332.25, -264.85], [1343.81, -252.8]], s0: 4.75, s1: 7.80, y0: 0.87, y1: 3.44 },
      { on: [[1332.25, -264.85], [1343.81, -252.8]], s0: 8.70, s1: 11.75, y0: 0.87, y1: 3.44 },
      { on: [[1332.25, -264.85], [1343.81, -252.8]], s0: 12.65, s1: 15.70, y0: 0.87, y1: 3.44 },
      { on: [[1332.25, -264.85], [1343.81, -252.8]], s0: 0.80, s1: 3.85, y0: 3.99, y1: 6.56 },
      { on: [[1332.25, -264.85], [1343.81, -252.8]], s0: 4.75, s1: 7.80, y0: 3.99, y1: 6.56 },
      { on: [[1332.25, -264.85], [1343.81, -252.8]], s0: 8.70, s1: 11.75, y0: 3.99, y1: 6.56 },
      { on: [[1332.25, -264.85], [1343.81, -252.8]], s0: 12.65, s1: 15.70, y0: 3.99, y1: 6.56 },
      { on: [[1332.25, -264.85], [1343.81, -252.8]], s0: 0.80, s1: 3.85, y0: 7.11, y1: 9.68 },
      { on: [[1332.25, -264.85], [1343.81, -252.8]], s0: 4.75, s1: 7.80, y0: 7.11, y1: 9.68 },
      { on: [[1332.25, -264.85], [1343.81, -252.8]], s0: 8.70, s1: 11.75, y0: 7.11, y1: 9.68 },
      { on: [[1332.25, -264.85], [1343.81, -252.8]], s0: 12.65, s1: 15.70, y0: 7.11, y1: 9.68 },
      { on: [[1332.25, -264.85], [1343.81, -252.8]], s0: 0.80, s1: 3.85, y0: 10.23, y1: 12.80 },
      { on: [[1332.25, -264.85], [1343.81, -252.8]], s0: 4.75, s1: 7.80, y0: 10.23, y1: 12.80 },
      { on: [[1332.25, -264.85], [1343.81, -252.8]], s0: 8.70, s1: 11.75, y0: 10.23, y1: 12.80 },
      { on: [[1332.25, -264.85], [1343.81, -252.8]], s0: 12.65, s1: 15.70, y0: 10.23, y1: 12.80 },
      { on: [[1343.81, -252.8], [1347.81, -256.64]], s0: 0.80, s1: 4.70, y0: 0.87, y1: 3.44 },
      { on: [[1343.81, -252.8], [1347.81, -256.64]], s0: 0.80, s1: 4.70, y0: 3.99, y1: 6.56 },
      { on: [[1343.81, -252.8], [1347.81, -256.64]], s0: 0.80, s1: 4.70, y0: 7.11, y1: 9.68 },
      { on: [[1343.81, -252.8], [1347.81, -256.64]], s0: 0.80, s1: 4.70, y0: 10.23, y1: 12.80 }
    ],
    balconies: [
      { on: [[1355.5, -266.99], [1359.65, -270.97]], s0: 0.5, s1: 5.25, floors: [3.89, 7.01], depth: 1.6, rail: 'glass' },
      { on: [[1346.31, -258.2], [1350.88, -262.58]], s0: 0.5, s1: 5.75, floors: [3.89, 7.01, 10.13], depth: 1.6, rail: 'glass' },
      { on: [[1352.38, -261.02], [1356.99, -265.44]], s0: 0.5, s1: 5.75, floors: [3.89, 7.01, 10.13], depth: 1.6, rail: 'glass' },
      { on: [[1332.25, -264.85], [1343.81, -252.8]], s0: 0.5, s1: 16, floors: [3.89, 7.01, 10.13], depth: 1.6, rail: 'glass' },
      { on: [[1343.81, -252.8], [1347.81, -256.64]], s0: 0.5, s1: 5, floors: [3.89, 7.01, 10.13], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[1332.25, -264.85], [1343.81, -252.8]], s: 8.35, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A small house of two storeys on the steep slope at Mattawaldstrasse 15 under a dark saddle roof (batch 7 of
    // 11/1756/1017). Mapillary has no photograph of it and the web search found none: broken white render, green shutters
    // and dark logs on the top storey are guessed.
    id: 'w117012242', name: 'the house at Mattawaldstrasse 15',
    exclude: [{ x: 1360.1, z: -855, r: 3 }],
    floor: 26.14, storey: 3.17, base: 25.09, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 32.48, colour: C.logs },
    parts: [
      { ring: [[1357.91, -851.66], [1363.25, -852.68], [1362.19, -858.24], [1356.85, -857.22]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1357.12, 35.51, -850.49, 1357.43, 37.5, -854.21, 1356.44, 37.5, -854.03],
        [1356.44, 37.5, -854.03, 1357.43, 37.5, -854.21, 1355.68, 35.53, -858.02],
        [1357.43, 37.5, -854.21, 1362.77, 37.5, -855.23, 1355.68, 35.53, -858.02],
        [1355.68, 35.53, -858.02, 1362.77, 37.5, -855.23, 1362.99, 35.53, -859.41],
        [1362.99, 35.53, -859.41, 1362.77, 37.5, -855.23, 1363.75, 37.5, -855.42],
        [1363.75, 37.5, -855.42, 1362.77, 37.5, -855.23, 1364.42, 35.51, -851.88],
        [1362.77, 37.5, -855.23, 1357.43, 37.5, -854.21, 1364.42, 35.51, -851.88],
        [1357.43, 37.5, -854.21, 1357.12, 35.51, -850.49, 1364.42, 35.51, -851.88]
      ]
    }],
    outline: [[1357.91, -851.66], [1363.25, -852.68], [1362.19, -858.24], [1356.85, -857.22]],
    doors: [
      { on: [[1363.25, -852.68], [1362.19, -858.24]], s: 2.83, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1359.17, -853.63, 38.4]]
  },
  {
    // A stable of 1900 on the slope by the Duchliweg under two dark saddle roofs (batches 0 and 2 of 11/1756/1015).
    // Mapillary has no photograph of it and the web search found none: dark boards over a rubble foot and a hay door are
    // guessed.
    id: 'w784406309', name: 'the stable at Duchliweg 7.1',
    exclude: [{ x: 1357, z: -655.2, r: 3 }, { x: 1358.2, z: -660.9, r: 3 }],
    floor: 8.24, storey: 3.16, base: 7.19, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 11.4, colour: C.barn },
    winUpTo: 11.4,
    parts: [
      { ring: [[1353.2, -656.69], [1354.16, -652.99], [1360.8, -654.72], [1360.05, -657.63]], roof: 0 },
      { ring: [[1364.51, -658.8], [1362.69, -665.8], [1351.93, -663], [1353.75, -656]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1353.49, 16.25, -657.02, 1352.89, 16.25, -656.87, 1353.55, 16.19, -656.79],
        [1353.55, 16.18, -656.78, 1352.89, 16.25, -656.87, 1353.75, 15.96, -656],
        [1360.29, 15.96, -657.7, 1360.09, 15.96, -657.65, 1361.11, 15.05, -654.54],
        [1360.09, 15.96, -657.65, 1360.05, 15.96, -657.63, 1361.11, 15.05, -654.54],
        [1360.05, 15.96, -657.63, 1353.75, 15.96, -656, 1361.11, 15.05, -654.54],
        [1361.11, 15.05, -654.54, 1353.75, 15.96, -656, 1353.98, 15.05, -652.68],
        [1353.75, 15.96, -656, 1352.89, 16.25, -656.87, 1353.98, 15.05, -652.68]
      ]
    }, {
      skin: 'slate',
      tris: [
        [1364.6, 19.5, -662.42, 1363.63, 19.5, -662.17, 1365.73, 17.69, -658.08],
        [1363.63, 19.5, -662.17, 1352.87, 19.5, -659.37, 1365.73, 17.69, -658.08],
        [1365.73, 17.69, -658.08, 1352.87, 19.5, -659.37, 1353.04, 17.69, -654.78],
        [1353.04, 17.69, -654.78, 1352.87, 19.5, -659.37, 1351.91, 19.5, -659.12],
        [1351.91, 19.5, -659.12, 1352.87, 19.5, -659.37, 1350.71, 17.69, -663.72],
        [1350.71, 17.69, -663.72, 1352.87, 19.5, -659.37, 1363.4, 17.69, -667.02],
        [1352.87, 19.5, -659.37, 1363.63, 19.5, -662.17, 1363.4, 17.69, -667.02],
        [1363.63, 19.5, -662.17, 1364.6, 19.5, -662.42, 1363.4, 17.69, -667.02]
      ]
    }],
    outline: [[1364.51, -658.8], [1362.69, -665.8], [1351.93, -663], [1353.56, -656.74], [1353.2, -656.69], [1354.16, -652.99], [1360.8, -654.72], [1360.05, -657.63]],
    doors: [
      { on: [[1351.93, -663], [1353.75, -656]], s: 3.62, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[1362.69, -665.8], [1351.93, -663]], s: 5.56, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of 2007 at Mattawaldstrasse 11b (three storeys on the slope) under a dark saddle roof with a skylight band
    // and a lower flat-pitched wing on its east (batch 8 of 11/1756/1016; its walls 0.3 m in from the roof's edges, the
    // survey's wall graph being broken). Mapillary has no photograph of it and the web search found none: greige render,
    // dark frames, fresh larch on the top storey and balconies of glass are guessed.
    id: 'w127034418', name: 'the house at Mattawaldstrasse 11b',
    exclude: [{ x: 1361.8, z: -829, r: 3 }],
    floor: 24.86, storey: 3.05, base: 23.81, colour: C.greige, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 34.01, colour: C.freshLarch },
    parts: [
      { ring: [[1354.86, -837.62], [1367.17, -840.24], [1367.97, -833.79], [1368.8, -819.67], [1359.06, -817.84]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1360.55, 37.34, -839.14, 1354.5, 37.33, -837.85, 1360.65, 37.47, -838.69],
        [1354.5, 37.33, -837.85, 1358.09, 40.34, -828.2, 1360.65, 37.47, -838.69],
        [1360.65, 37.47, -838.69, 1358.09, 40.34, -828.2, 1362.67, 40.34, -829.18],
        [1362.67, 40.34, -829.18, 1358.09, 40.34, -828.2, 1364.79, 37.46, -819.22],
        [1364.88, 37.33, -818.78, 1364.79, 37.46, -819.22, 1358.83, 37.33, -817.49],
        [1364.79, 37.46, -819.22, 1358.09, 40.34, -828.2, 1358.83, 37.33, -817.49],
        [1358.83, 37.33, -817.49, 1358.09, 40.34, -828.2, 1356.62, 40.34, -827.89],
        [1358.09, 40.34, -828.2, 1354.5, 37.33, -837.85, 1356.62, 40.34, -827.89],
        [1364.88, 37.33, -818.78, 1369.12, 37.51, -819.42, 1364.79, 37.33, -819.22],
        [1369.12, 37.51, -819.42, 1368.27, 37.51, -833.82, 1364.79, 37.33, -819.22],
        [1364.79, 37.33, -819.22, 1368.27, 37.51, -833.82, 1360.65, 37.34, -838.69],
        [1368.27, 37.51, -833.82, 1367.43, 37.51, -840.6, 1360.65, 37.34, -838.69],
        [1367.43, 37.51, -840.6, 1360.55, 37.34, -839.14, 1360.65, 37.34, -838.69]
      ]
    }],
    outline: [[1354.86, -837.62], [1367.17, -840.24], [1367.97, -833.79], [1368.8, -819.67], [1359.06, -817.84]],
    balconies: [
      { on: [[1359.06, -817.84], [1368.8, -819.67]], s0: 0.5, s1: 4, floors: [30.96], depth: 1.6, rail: 'glass' },
      { on: [[1359.06, -817.84], [1368.8, -819.67]], s0: 0.5, s1: 9.25, floors: [34.01], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[1368.8, -819.67], [1367.97, -833.79]], s: 7.07, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1360.36, -829.61, 41.24]]
  },
  {
    // The family house of 1977 at Mattawaldstrasse 11a (two storeys over a basement on the slope) under a grey saddle roof
    // (batch 4 of 11/1756/1016). Mapillary has no photograph of it and the web search found none: white render, brown
    // shutters, larch on the top storey and timber balconies are guessed.
    id: 'w127034502', name: 'the house at Mattawaldstrasse 11a',
    exclude: [{ x: 1361.8, z: -801.3, r: 3 }],
    floor: 26.36, storey: 3.3, base: 25.31, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 29.66, colour: C.larch },
    parts: [
      { ring: [[1357.91, -791.33], [1368.95, -794.96], [1365.7, -804.85], [1369.36, -806.05], [1367.67, -811.18], [1362.34, -809.43], [1363.37, -806.29], [1354.01, -803.22]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1367.59, 35.98, -803.89, 1367.16, 37.03, -800.4, 1368.58, 37.03, -800.87],
        [1368.58, 37.03, -800.87, 1367.16, 37.03, -800.4, 1370.84, 34.01, -794],
        [1367.16, 37.03, -800.4, 1356.13, 37.03, -796.78, 1370.84, 34.01, -794],
        [1370.84, 34.01, -794, 1356.13, 37.03, -796.78, 1356.96, 34.01, -789.44],
        [1356.96, 34.01, -789.44, 1356.13, 37.03, -796.78, 1354.7, 37.03, -796.31],
        [1354.7, 37.03, -796.31, 1356.13, 37.03, -796.78, 1352.12, 34.28, -804.18],
        [1352.12, 34.28, -804.18, 1356.13, 37.03, -796.78, 1361.48, 34.28, -807.25],
        [1356.13, 37.03, -796.78, 1367.16, 37.03, -800.4, 1361.48, 34.28, -807.25],
        [1367.16, 37.03, -800.4, 1367.59, 35.98, -803.89, 1361.48, 34.28, -807.25],
        [1360.45, 33.19, -810.39, 1361.48, 34.28, -807.25, 1368.63, 33.19, -813.08],
        [1361.48, 34.28, -807.25, 1367.59, 35.98, -803.89, 1368.63, 33.19, -813.08],
        [1368.63, 33.19, -813.08, 1367.59, 35.98, -803.89, 1371.25, 35.98, -805.09]
      ]
    }],
    outline: [[1357.91, -791.33], [1368.95, -794.96], [1365.7, -804.85], [1369.36, -806.05], [1367.67, -811.18], [1362.34, -809.43], [1363.37, -806.29], [1354.01, -803.22]],
    balconies: [
      { on: [[1357.91, -791.33], [1368.95, -794.96]], s0: 0.5, s1: 11, floors: [29.66], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1368.95, -794.96], [1365.7, -804.85]], s: 5.21, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1363.44, -800.13, 37.93]]
  },
  {
    // A web photograph (searching for Dischmastrasse 59) shows flat-roofed houses of flats of four storeys clad in
    // weathered larch boards with a pale grey lift tower and balconies at the corners, looking south-west over Davos Dorf
    // (fairly sure: the age, the storeys and the flat roofs match); taken from it: the house of flats of 2008 at
    // Dischmastrasse 59b (three storeys and a top storey under a flat roof, batch 3 of 11/1756/1011, its stair head on the
    // roof). The user's photograph IMG_5226 of December 2026: larch weathered silver-grey, dark frames, a white eaves
    // slab and balconies with glass railings.
    id: 'w155219067', name: 'the house of flats at Dischmastrasse 59b',
    exclude: [{ x: 1374.3, z: -288.4, r: 3 }],
    floor: 1.7, storey: 2.65, base: 0.65, colour: C.greyLarch, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    modern: true,
    parts: [
      { ring: [[1358.48, -286.77], [1363.44, -291.58], [1364.81, -290.16], [1359.86, -285.35]], top: 11.92, colour: C.greyLarch, timber: 'all' },
      { ring: [[1359.59, -285.08], [1370.83, -296], [1372.76, -294.01], [1379.61, -300.67], [1390.13, -289.83], [1376.1, -276.21], [1372.38, -280.04], [1368.31, -276.09]], top: 15.06, colour: C.greyLarch, timber: 'all' }
    ],
    roofs: [],
    outline: [[1368.31, -276.09], [1372.38, -280.04], [1376.1, -276.21], [1390.13, -289.83], [1379.61, -300.67], [1372.76, -294.01], [1370.83, -296], [1364.81, -290.16], [1363.44, -291.58], [1358.48, -286.77], [1359.86, -285.35], [1359.59, -285.08]],
    cornice: { out: 0.9, thick: 0.35, colour: [0.62, 0.62, 0.6] },
    // (the room-high glazing behind the balconies, IMG_5226)
    glazing: [
      { on: [[1368.31, -276.09], [1372.38, -280.04]], s0: 0.80, s1: 4.70, y0: 1.80, y1: 3.90 },
      { on: [[1368.31, -276.09], [1372.38, -280.04]], s0: 0.80, s1: 4.70, y0: 4.45, y1: 6.55 },
      { on: [[1368.31, -276.09], [1372.38, -280.04]], s0: 0.80, s1: 4.70, y0: 7.10, y1: 9.20 },
      { on: [[1368.31, -276.09], [1372.38, -280.04]], s0: 0.80, s1: 4.70, y0: 9.75, y1: 11.85 },
      { on: [[1368.31, -276.09], [1372.38, -280.04]], s0: 0.80, s1: 4.70, y0: 12.40, y1: 14.50 },
      { on: [[1372.38, -280.04], [1376.1, -276.21]], s0: 0.80, s1: 4.45, y0: 1.80, y1: 3.90 },
      { on: [[1372.38, -280.04], [1376.1, -276.21]], s0: 0.80, s1: 4.45, y0: 4.45, y1: 6.55 },
      { on: [[1372.38, -280.04], [1376.1, -276.21]], s0: 0.80, s1: 4.45, y0: 7.10, y1: 9.20 },
      { on: [[1372.38, -280.04], [1376.1, -276.21]], s0: 0.80, s1: 4.45, y0: 9.75, y1: 11.85 },
      { on: [[1372.38, -280.04], [1376.1, -276.21]], s0: 0.80, s1: 4.45, y0: 12.40, y1: 14.50 },
      { on: [[1376.1, -276.21], [1390.13, -289.83]], s0: 0.80, s1: 4.60, y0: 1.80, y1: 3.90 },
      { on: [[1376.1, -276.21], [1390.13, -289.83]], s0: 5.50, s1: 9.30, y0: 1.80, y1: 3.90 },
      { on: [[1376.1, -276.21], [1390.13, -289.83]], s0: 10.20, s1: 14.00, y0: 1.80, y1: 3.90 },
      { on: [[1376.1, -276.21], [1390.13, -289.83]], s0: 14.90, s1: 18.70, y0: 1.80, y1: 3.90 },
      { on: [[1376.1, -276.21], [1390.13, -289.83]], s0: 0.80, s1: 4.60, y0: 4.45, y1: 6.55 },
      { on: [[1376.1, -276.21], [1390.13, -289.83]], s0: 5.50, s1: 9.30, y0: 4.45, y1: 6.55 },
      { on: [[1376.1, -276.21], [1390.13, -289.83]], s0: 10.20, s1: 14.00, y0: 4.45, y1: 6.55 },
      { on: [[1376.1, -276.21], [1390.13, -289.83]], s0: 14.90, s1: 18.70, y0: 4.45, y1: 6.55 },
      { on: [[1376.1, -276.21], [1390.13, -289.83]], s0: 0.80, s1: 4.60, y0: 7.10, y1: 9.20 },
      { on: [[1376.1, -276.21], [1390.13, -289.83]], s0: 5.50, s1: 9.30, y0: 7.10, y1: 9.20 },
      { on: [[1376.1, -276.21], [1390.13, -289.83]], s0: 10.20, s1: 14.00, y0: 7.10, y1: 9.20 },
      { on: [[1376.1, -276.21], [1390.13, -289.83]], s0: 14.90, s1: 18.70, y0: 7.10, y1: 9.20 },
      { on: [[1376.1, -276.21], [1390.13, -289.83]], s0: 0.80, s1: 4.60, y0: 9.75, y1: 11.85 },
      { on: [[1376.1, -276.21], [1390.13, -289.83]], s0: 5.50, s1: 9.30, y0: 9.75, y1: 11.85 },
      { on: [[1376.1, -276.21], [1390.13, -289.83]], s0: 10.20, s1: 14.00, y0: 9.75, y1: 11.85 },
      { on: [[1376.1, -276.21], [1390.13, -289.83]], s0: 14.90, s1: 18.70, y0: 9.75, y1: 11.85 },
      { on: [[1376.1, -276.21], [1390.13, -289.83]], s0: 0.80, s1: 4.60, y0: 12.40, y1: 14.50 },
      { on: [[1376.1, -276.21], [1390.13, -289.83]], s0: 5.50, s1: 9.30, y0: 12.40, y1: 14.50 },
      { on: [[1376.1, -276.21], [1390.13, -289.83]], s0: 10.20, s1: 14.00, y0: 12.40, y1: 14.50 },
      { on: [[1376.1, -276.21], [1390.13, -289.83]], s0: 14.90, s1: 18.70, y0: 12.40, y1: 14.50 },
      { on: [[1359.59, -285.08], [1368.31, -276.09]], s0: 0.80, s1: 3.83, y0: 1.80, y1: 3.90 },
      { on: [[1359.59, -285.08], [1368.31, -276.09]], s0: 4.73, s1: 7.77, y0: 1.80, y1: 3.90 },
      { on: [[1359.59, -285.08], [1368.31, -276.09]], s0: 8.67, s1: 11.70, y0: 1.80, y1: 3.90 },
      { on: [[1359.59, -285.08], [1368.31, -276.09]], s0: 0.80, s1: 3.83, y0: 4.45, y1: 6.55 },
      { on: [[1359.59, -285.08], [1368.31, -276.09]], s0: 4.73, s1: 7.77, y0: 4.45, y1: 6.55 },
      { on: [[1359.59, -285.08], [1368.31, -276.09]], s0: 8.67, s1: 11.70, y0: 4.45, y1: 6.55 },
      { on: [[1359.59, -285.08], [1368.31, -276.09]], s0: 0.80, s1: 3.83, y0: 7.10, y1: 9.20 },
      { on: [[1359.59, -285.08], [1368.31, -276.09]], s0: 4.73, s1: 7.77, y0: 7.10, y1: 9.20 },
      { on: [[1359.59, -285.08], [1368.31, -276.09]], s0: 8.67, s1: 11.70, y0: 7.10, y1: 9.20 },
      { on: [[1359.59, -285.08], [1368.31, -276.09]], s0: 0.80, s1: 3.83, y0: 9.75, y1: 11.85 },
      { on: [[1359.59, -285.08], [1368.31, -276.09]], s0: 4.73, s1: 7.77, y0: 9.75, y1: 11.85 },
      { on: [[1359.59, -285.08], [1368.31, -276.09]], s0: 8.67, s1: 11.70, y0: 9.75, y1: 11.85 },
      { on: [[1359.59, -285.08], [1368.31, -276.09]], s0: 0.80, s1: 3.83, y0: 12.40, y1: 14.50 },
      { on: [[1359.59, -285.08], [1368.31, -276.09]], s0: 4.73, s1: 7.77, y0: 12.40, y1: 14.50 },
      { on: [[1359.59, -285.08], [1368.31, -276.09]], s0: 8.67, s1: 11.70, y0: 12.40, y1: 14.50 }
    ],
    balconies: [
      { on: [[1368.31, -276.09], [1372.38, -280.04]], s0: 0.5, s1: 5, floors: [4.35, 7, 9.65, 12.3], depth: 1.6, rail: 'glass' },
      { on: [[1372.38, -280.04], [1376.1, -276.21]], s0: 0.5, s1: 4.75, floors: [4.35, 7, 9.65, 12.3], depth: 1.6, rail: 'glass' },
      { on: [[1376.1, -276.21], [1390.13, -289.83]], s0: 0.5, s1: 19, floors: [4.35, 7, 9.65, 12.3], depth: 1.6, rail: 'glass' },
      { on: [[1359.59, -285.08], [1368.31, -276.09]], s0: 0.5, s1: 12, floors: [4.35, 7, 9.65, 12.3], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[1372.38, -280.04], [1376.1, -276.21]], s: 2.67, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A house of two storeys at Duchliweg 11 under two dark saddle roofs stepping up the slope (batches 1 and 0 of
    // 11/1756/1013). Mapillary has no photograph of it and the web search found none: a whitewashed stone ground floor
    // under dark logs, brown shutters and a carved balcony are guessed.
    id: 'w126895460', name: 'the house at Duchliweg 11',
    exclude: [{ x: 1375.3, z: -512.1, r: 3 }, { x: 1382.6, z: -514.9, r: 3 }],
    floor: 1.93, storey: 2.81, base: 0.88, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 7.55, colour: C.logs },
    parts: [
      { ring: [[1377.84, -517.58], [1376.9, -517.02], [1376.46, -517.73], [1374.71, -516.68], [1374.03, -517.77], [1373, -517.12], [1373.76, -515.9], [1369.56, -513.29], [1373.9, -506.3], [1381.8, -511.2]], roof: 0 },
      { ring: [[1377.28, -518.5], [1381.58, -521.16], [1387.78, -511.16], [1383.48, -508.49]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1376.78, 10.85, -519.11, 1375.04, 10.84, -518.05, 1377.23, 11.19, -518.38],
        [1377.32, 11.19, -518.43, 1377.23, 11.19, -518.38, 1377.84, 11.59, -517.58],
        [1377.23, 11.19, -518.38, 1375.04, 10.84, -518.05, 1377.84, 11.59, -517.58],
        [1377.84, 11.59, -517.58, 1375.04, 10.84, -518.05, 1379.43, 12.78, -515.03],
        [1379.43, 12.78, -515.03, 1371.52, 12.78, -510.12, 1381.8, 10.83, -511.2],
        [1382.33, 10.4, -510.35, 1381.8, 10.83, -511.2, 1373.58, 10.4, -504.92],
        [1381.8, 10.83, -511.2, 1371.52, 12.78, -510.12, 1373.58, 10.4, -504.92],
        [1373.58, 10.4, -504.92, 1371.52, 12.78, -510.12, 1370.67, 12.78, -509.6],
        [1370.67, 12.78, -509.6, 1371.52, 12.78, -510.12, 1368.19, 10.91, -513.61],
        [1368.19, 10.91, -513.61, 1371.52, 12.78, -510.12, 1372.38, 10.9, -516.22],
        [1371.52, 12.78, -510.12, 1379.43, 12.78, -515.03, 1372.38, 10.9, -516.22],
        [1379.43, 12.78, -515.03, 1375.04, 10.84, -518.05, 1372.38, 10.9, -516.22],
        [1372.38, 10.9, -516.22, 1375.04, 10.84, -518.05, 1371.62, 10.33, -517.45],
        [1371.62, 10.33, -517.45, 1375.04, 10.84, -518.05, 1374.36, 10.33, -519.14]
      ]
    }, {
      skin: 'roof',
      tris: [
        [1384.13, 15.8, -518, 1383.7, 15.8, -517.74, 1388.47, 12.65, -511],
        [1388.47, 12.65, -511, 1383.7, 15.8, -517.74, 1383.32, 12.65, -507.81],
        [1383.7, 15.8, -517.74, 1379.4, 15.8, -515.07, 1383.32, 12.65, -507.81],
        [1383.32, 12.65, -507.81, 1379.4, 15.8, -515.07, 1378.98, 15.8, -514.81],
        [1378.98, 15.8, -514.81, 1379.4, 15.8, -515.07, 1376.59, 13.85, -518.66],
        [1376.59, 13.85, -518.66, 1379.4, 15.8, -515.07, 1381.74, 13.85, -521.85],
        [1379.4, 15.8, -515.07, 1383.7, 15.8, -517.74, 1381.74, 13.85, -521.85],
        [1383.7, 15.8, -517.74, 1384.13, 15.8, -518, 1381.74, 13.85, -521.85]
      ]
    }],
    outline: [[1377.84, -517.58], [1376.9, -517.02], [1376.46, -517.73], [1374.71, -516.68], [1374.03, -517.77], [1373, -517.12], [1373.76, -515.9], [1369.56, -513.29], [1373.9, -506.3], [1381.8, -511.2], [1383.48, -508.49], [1387.78, -511.16], [1381.58, -521.16], [1377.28, -518.5]],
    balconies: [
      { on: [[1373.9, -506.3], [1381.8, -511.2]], s0: 0.5, s1: 7, floors: [4.74], depth: 1.1, rail: 'carved' },
      { on: [[1373.9, -506.3], [1381.8, -511.2]], s0: 0.5, s1: 8.75, floors: [7.55], depth: 1.1, rail: 'carved' },
      { on: [[1383.48, -508.49], [1387.78, -511.16]], s0: 0.5, s1: 4.5, floors: [7.55, 10.36], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[1369.56, -513.29], [1373.9, -506.3]], s: 4.11, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1375.89, -513.89, 13.68]]
  },
  {
    // A web photograph (searching for Dischmastrasse 59) shows flat-roofed houses of flats of four storeys clad in
    // weathered larch boards with a pale grey lift tower and balconies at the corners, looking south-west over Davos Dorf
    // (fairly sure: the age, the storeys and the flat roofs match); taken from it: the house of flats of 2005 at
    // Dischmastrasse 59c (four storeys under a flat roof, batch 7 of 11/1756/1011) and its lift tower on the north (batch
    // 2), pale grey as in the photograph.
    id: 'w155219061', name: 'the house of flats at Dischmastrasse 59c',
    exclude: [{ x: 1381.3, z: -251.9, r: 3 }, { x: 1382.5, z: -258.2, r: 3 }],
    floor: 1.37, storey: 3.1, base: 0.32, colour: C.greyLarch, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    modern: true,
    parts: [
      { ring: [[1368.93, -264.84], [1378.5, -260.03], [1377.74, -258.51], [1385.52, -254.59], [1386.29, -256.12], [1399.06, -249.71], [1393.62, -238.87], [1363.48, -254.01]], top: 17.15, colour: C.greyLarch, timber: 'all' },
      { ring: [[1385.52, -254.59], [1387.13, -257.78], [1379.34, -261.7], [1377.74, -258.51]], top: 18.29, colour: C.lightGrey }
    ],
    roofs: [],
    outline: [[1363.48, -254.01], [1393.62, -238.87], [1399.06, -249.71], [1386.29, -256.12], [1387.13, -257.78], [1379.34, -261.7], [1378.5, -260.03], [1368.93, -264.84]],
    cornice: { out: 0.9, thick: 0.35, colour: [0.62, 0.62, 0.6] },
    // (the room-high glazing behind the balconies, IMG_5226)
    glazing: [
      { on: [[1363.48, -254.01], [1393.62, -238.87]], s0: 0.80, s1: 4.59, y0: 4.57, y1: 7.12 },
      { on: [[1363.48, -254.01], [1393.62, -238.87]], s0: 5.49, s1: 9.27, y0: 4.57, y1: 7.12 },
      { on: [[1363.48, -254.01], [1393.62, -238.87]], s0: 10.17, s1: 13.96, y0: 4.57, y1: 7.12 },
      { on: [[1363.48, -254.01], [1393.62, -238.87]], s0: 14.86, s1: 18.64, y0: 4.57, y1: 7.12 },
      { on: [[1363.48, -254.01], [1393.62, -238.87]], s0: 19.54, s1: 23.33, y0: 4.57, y1: 7.12 },
      { on: [[1363.48, -254.01], [1393.62, -238.87]], s0: 24.23, s1: 28.01, y0: 4.57, y1: 7.12 },
      { on: [[1363.48, -254.01], [1393.62, -238.87]], s0: 28.91, s1: 32.70, y0: 4.57, y1: 7.12 },
      { on: [[1363.48, -254.01], [1393.62, -238.87]], s0: 0.80, s1: 4.59, y0: 7.67, y1: 10.22 },
      { on: [[1363.48, -254.01], [1393.62, -238.87]], s0: 5.49, s1: 9.27, y0: 7.67, y1: 10.22 },
      { on: [[1363.48, -254.01], [1393.62, -238.87]], s0: 10.17, s1: 13.96, y0: 7.67, y1: 10.22 },
      { on: [[1363.48, -254.01], [1393.62, -238.87]], s0: 14.86, s1: 18.64, y0: 7.67, y1: 10.22 },
      { on: [[1363.48, -254.01], [1393.62, -238.87]], s0: 19.54, s1: 23.33, y0: 7.67, y1: 10.22 },
      { on: [[1363.48, -254.01], [1393.62, -238.87]], s0: 24.23, s1: 28.01, y0: 7.67, y1: 10.22 },
      { on: [[1363.48, -254.01], [1393.62, -238.87]], s0: 28.91, s1: 32.70, y0: 7.67, y1: 10.22 },
      { on: [[1363.48, -254.01], [1393.62, -238.87]], s0: 0.80, s1: 4.59, y0: 10.77, y1: 13.32 },
      { on: [[1363.48, -254.01], [1393.62, -238.87]], s0: 5.49, s1: 9.27, y0: 10.77, y1: 13.32 },
      { on: [[1363.48, -254.01], [1393.62, -238.87]], s0: 10.17, s1: 13.96, y0: 10.77, y1: 13.32 },
      { on: [[1363.48, -254.01], [1393.62, -238.87]], s0: 14.86, s1: 18.64, y0: 10.77, y1: 13.32 },
      { on: [[1363.48, -254.01], [1393.62, -238.87]], s0: 19.54, s1: 23.33, y0: 10.77, y1: 13.32 },
      { on: [[1363.48, -254.01], [1393.62, -238.87]], s0: 24.23, s1: 28.01, y0: 10.77, y1: 13.32 },
      { on: [[1363.48, -254.01], [1393.62, -238.87]], s0: 28.91, s1: 32.70, y0: 10.77, y1: 13.32 },
      { on: [[1363.48, -254.01], [1393.62, -238.87]], s0: 0.80, s1: 4.59, y0: 13.87, y1: 16.42 },
      { on: [[1363.48, -254.01], [1393.62, -238.87]], s0: 5.49, s1: 9.27, y0: 13.87, y1: 16.42 },
      { on: [[1363.48, -254.01], [1393.62, -238.87]], s0: 10.17, s1: 13.96, y0: 13.87, y1: 16.42 },
      { on: [[1363.48, -254.01], [1393.62, -238.87]], s0: 14.86, s1: 18.64, y0: 13.87, y1: 16.42 },
      { on: [[1363.48, -254.01], [1393.62, -238.87]], s0: 19.54, s1: 23.33, y0: 13.87, y1: 16.42 },
      { on: [[1363.48, -254.01], [1393.62, -238.87]], s0: 24.23, s1: 28.01, y0: 13.87, y1: 16.42 },
      { on: [[1363.48, -254.01], [1393.62, -238.87]], s0: 28.91, s1: 32.70, y0: 13.87, y1: 16.42 },
      { on: [[1393.62, -238.87], [1399.06, -249.71]], s0: 0.80, s1: 3.67, y0: 4.57, y1: 7.12 },
      { on: [[1393.62, -238.87], [1399.06, -249.71]], s0: 4.57, s1: 7.43, y0: 4.57, y1: 7.12 },
      { on: [[1393.62, -238.87], [1399.06, -249.71]], s0: 8.33, s1: 11.20, y0: 4.57, y1: 7.12 },
      { on: [[1393.62, -238.87], [1399.06, -249.71]], s0: 0.80, s1: 3.67, y0: 7.67, y1: 10.22 },
      { on: [[1393.62, -238.87], [1399.06, -249.71]], s0: 4.57, s1: 7.43, y0: 7.67, y1: 10.22 },
      { on: [[1393.62, -238.87], [1399.06, -249.71]], s0: 8.33, s1: 11.20, y0: 7.67, y1: 10.22 },
      { on: [[1393.62, -238.87], [1399.06, -249.71]], s0: 0.80, s1: 3.67, y0: 10.77, y1: 13.32 },
      { on: [[1393.62, -238.87], [1399.06, -249.71]], s0: 4.57, s1: 7.43, y0: 10.77, y1: 13.32 },
      { on: [[1393.62, -238.87], [1399.06, -249.71]], s0: 8.33, s1: 11.20, y0: 10.77, y1: 13.32 },
      { on: [[1393.62, -238.87], [1399.06, -249.71]], s0: 0.80, s1: 3.67, y0: 13.87, y1: 16.42 },
      { on: [[1393.62, -238.87], [1399.06, -249.71]], s0: 4.57, s1: 7.43, y0: 13.87, y1: 16.42 },
      { on: [[1393.62, -238.87], [1399.06, -249.71]], s0: 8.33, s1: 11.20, y0: 13.87, y1: 16.42 }
    ],
    balconies: [
      { on: [[1363.48, -254.01], [1393.62, -238.87]], s0: 0.5, s1: 33, floors: [4.47, 7.57, 10.67, 13.77], depth: 1.6, rail: 'glass' },
      { on: [[1393.62, -238.87], [1399.06, -249.71]], s0: 0.5, s1: 11.5, floors: [4.47, 7.57, 10.67, 13.77], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[1363.48, -254.01], [1393.62, -238.87]], s: 16.86, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A house of three storeys on the slope at Mattawaldstrasse 12 under a dark saddle roof with a porch on its west
    // (batch 2 of 11/1756/1016; its walls 0.3 m in from the main roof's edges, the porch's little roof over the door on
    // its west, the survey's wall graph being broken). Mapillary has no photograph of it and the web search found none:
    // cream render, brown shutters, dark logs on the top storey and timber balconies are guessed.
    id: 'w1302199068', name: 'the house at Mattawaldstrasse 12',
    exclude: [{ x: 1392.9, z: -829, r: 3 }],
    floor: 32.26, storey: 2.65, base: 31.21, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 37.56, colour: C.logs },
    parts: [
      { ring: [[1383.14, -837.28], [1389.85, -840.54], [1402.44, -822.33], [1395.47, -817.5], [1385.14, -832.43]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1394.39, 42.38, -832.73, 1393.42, 41.4, -835.24, 1392.82, 41.4, -835.01],
        [1386.62, 41.77, -831.53, 1386.03, 41.4, -832.38, 1385.65, 41.77, -831.16],
        [1386.03, 41.4, -832.38, 1384.27, 41.4, -831.69, 1385.65, 41.77, -831.16],
        [1384.27, 41.4, -831.69, 1385.98, 43.13, -827.27, 1385.65, 41.77, -831.16],
        [1385.98, 43.13, -827.27, 1386.91, 43.13, -827.63, 1385.65, 41.77, -831.16],
        [1385.65, 41.77, -831.16, 1386.91, 43.13, -827.63, 1387.85, 43.13, -827.99],
        [1397.76, 44.71, -827.86, 1391.93, 44.71, -823.84, 1402.86, 42.08, -822.25],
        [1402.86, 42.08, -822.25, 1391.93, 44.71, -823.84, 1395.39, 42.08, -817.08],
        [1395.39, 42.08, -817.08, 1391.93, 44.71, -823.84, 1391.11, 44.71, -823.27],
        [1391.11, 44.71, -823.27, 1391.93, 44.71, -823.84, 1388.58, 43.52, -826.93],
        [1391.93, 44.71, -823.84, 1397.76, 44.71, -827.86, 1388.58, 43.52, -826.93],
        [1388.58, 43.52, -826.93, 1397.76, 44.71, -827.86, 1385.65, 42.15, -831.16],
        [1382.75, 40.33, -837.43, 1384.87, 41.78, -832.29, 1383.67, 40.33, -838.06],
        [1383.67, 40.33, -838.06, 1384.87, 41.78, -832.29, 1389.95, 40.66, -840.92],
        [1384.87, 41.78, -832.29, 1385.65, 42.15, -831.16, 1389.95, 40.66, -840.92],
        [1385.65, 42.15, -831.16, 1397.76, 44.71, -827.86, 1389.95, 40.66, -840.92],
        [1389.95, 40.66, -840.92, 1397.76, 44.71, -827.86, 1398.58, 44.71, -828.43],
        [1397.76, 44.71, -827.86, 1402.86, 42.08, -822.25, 1398.58, 44.71, -828.43],
        [1387.85, 43.13, -827.99, 1386.91, 43.13, -827.63, 1388.58, 42.9, -826.93],
        [1389.51, 42.91, -827.34, 1388.58, 42.9, -826.93, 1390.09, 42.72, -826.51],
        [1390.09, 42.72, -826.51, 1388.58, 42.9, -826.93, 1386.83, 42.69, -825.08],
        [1388.58, 42.9, -826.93, 1386.91, 43.13, -827.63, 1386.83, 42.69, -825.08],
        [1386.91, 43.13, -827.63, 1385.98, 43.13, -827.27, 1386.83, 42.69, -825.08]
      ]
    }],
    outline: [[1383.14, -837.28], [1389.85, -840.54], [1402.44, -822.33], [1395.47, -817.5], [1385.14, -832.43]],
    doors: [
      { on: [[1383.14, -837.28], [1385.14, -832.43]], s: 2.62, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1394.24, -824.34, 45.61]]
  },
  {
    // A house of two storeys over a basement on the slope at Mattawaldstrasse 10 under a dark saddle roof (batch 3 of
    // 11/1756/1016). Mapillary has no photograph of it and the web search found none: white render, green shutters, larch
    // on the top storey and timber balconies are guessed.
    id: 'w127034413', name: 'the house at Mattawaldstrasse 10',
    exclude: [{ x: 1390.6, z: -789.1, r: 3 }],
    floor: 27.48, storey: 2.67, base: 26.43, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 32.82, colour: C.larch },
    parts: [
      { ring: [[1388.03, -779.08], [1393.5, -782.16], [1392.8, -783.41], [1398.8, -786.85], [1391.99, -798.95], [1387.92, -796.66], [1389.94, -793.07], [1382.51, -788.89]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1383.71, 38.76, -784.73, 1384.58, 38.76, -785.22, 1381.15, 36.95, -789.28],
        [1381.15, 36.95, -789.28, 1384.58, 38.76, -785.22, 1388.58, 36.95, -793.45],
        [1384.58, 38.76, -785.22, 1396.07, 38.76, -791.69, 1388.58, 36.95, -793.45],
        [1386.56, 35.51, -797.05, 1388.58, 36.95, -793.45, 1392.37, 35.51, -800.32],
        [1388.58, 36.95, -793.45, 1396.07, 38.76, -791.69, 1392.37, 35.51, -800.32],
        [1392.37, 35.51, -800.32, 1396.07, 38.76, -791.69, 1396.95, 38.76, -792.18],
        [1396.95, 38.76, -792.18, 1396.07, 38.76, -791.69, 1400.16, 36.31, -786.47],
        [1400.16, 36.31, -786.47, 1396.07, 38.76, -791.69, 1394.15, 36.29, -783.03],
        [1396.07, 38.76, -791.69, 1384.58, 38.76, -785.22, 1394.15, 36.29, -783.03],
        [1394.86, 35.75, -781.78, 1394.15, 36.29, -783.03, 1387.65, 35.75, -777.72],
        [1394.15, 36.29, -783.03, 1384.58, 38.76, -785.22, 1387.65, 35.75, -777.72],
        [1384.58, 38.76, -785.22, 1383.71, 38.76, -784.73, 1387.65, 35.75, -777.72]
      ]
    }],
    outline: [[1388.03, -779.08], [1393.5, -782.16], [1392.8, -783.41], [1398.8, -786.85], [1391.99, -798.95], [1387.92, -796.66], [1389.94, -793.07], [1382.51, -788.89]],
    balconies: [
      { on: [[1388.03, -779.08], [1393.5, -782.16]], s0: 0.5, s1: 2.75, floors: [30.15], depth: 1.3, rail: 'timber' },
      { on: [[1388.03, -779.08], [1393.5, -782.16]], s0: 0.5, s1: 5.25, floors: [32.82], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1387.92, -796.66], [1389.94, -793.07]], s: 2.06, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1388.79, -786.55, 39.66]]
  },
  {
    // A web photograph of the Solaria estate from the air (searching for Girasole and the Solaria) shows its flat-roofed
    // white blocks of six and seven storeys with bands of timber balconies and its rows of two-storey white houses with
    // flat roofs and timber balconies on the upper storey (sure for the estate: the blocks, the rows and the meadow match
    // the survey; which row is which cannot be told): a row of three two-storey houses under one flat roof north of the
    // row at Solaria 40–52 (batch 10 of 11/1754/1016), which OpenStreetMap draws as three buildings (w1528038096,
    // w126895384, w1528038095) that no other module claimed: they stood as a blank box. Built like the estate's other
    // rows.
    id: 'w126895384', name: 'the row of three houses north of the Solaria road (w126895384)',
    exclude: [{ x: 1053.3, z: -773.8, r: 3 }],
    floor: -5.69, storey: 2.73, base: -6.74, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    also: ['w1528038096', 'w1528038095'],
    parts: [
      { ring: [[1045.12, -778.59], [1061.98, -777.59], [1061.47, -768.94], [1044.61, -769.95]], top: 2.8 }
    ],
    roofs: [],
    outline: [[1045.12, -778.59], [1061.98, -777.59], [1061.47, -768.94], [1044.61, -769.95]],
    cornice: { out: 0.35, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[1044.61, -769.95], [1061.47, -768.94]], s0: 0.5, s1: 16.25, floors: [-2.96, -0.23], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[1044.61, -769.95], [1061.47, -768.94]], s: 8.45, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A small chalet that OpenStreetMap lacks, west of the barn by the Dischmastrasse 62, under a brown saddle roof in two
    // parts (batches 0 and 1 of 11/1755/1011): no module excluded it, so it stood as a blank box. Mapillary has no
    // photograph of it and the web search found none: white render, a storey of dark logs and brown shutters are guessed;
    // the roof is brown as in the aerial view.
    id: null, name: 'the chalet west of Dischmastrasse 62 (OpenStreetMap lacks it)',
    exclude: [{ x: 1232, z: -206, r: 3 }, { x: 1224.5, z: -208.2, r: 3 }],
    floor: 2.08, storey: 2.65, base: 1.03, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 4.73, colour: C.logs },
    parts: [
      { ring: [[1235.1, -209.19], [1230.72, -210.29], [1228.83, -202.75], [1233.21, -201.65]], roof: 0 },
      { ring: [[1227.02, -209.97], [1223.04, -210.97], [1221.9, -206.42], [1225.88, -205.42]], roof: 1 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [1229.67, 8.44, -206.1, 1234.05, 8.44, -205, 1236.32, 6.52, -209.92],
        [1236.32, 6.52, -209.92, 1234.05, 8.44, -205, 1235.02, 8.44, -204.76],
        [1235.02, 8.44, -204.76, 1234.05, 8.44, -205, 1233.94, 6.87, -200.43],
        [1233.94, 6.87, -200.43, 1234.05, 8.44, -205, 1227.61, 6.87, -202.02],
        [1234.05, 8.44, -205, 1229.67, 8.44, -206.1, 1227.61, 6.87, -202.02],
        [1227.61, 6.87, -202.02, 1229.67, 8.44, -206.1, 1228.7, 8.44, -206.35],
        [1228.7, 8.44, -206.35, 1229.67, 8.44, -206.1, 1229.99, 6.52, -211.51],
        [1229.67, 8.44, -206.1, 1236.32, 6.52, -209.92, 1229.99, 6.52, -211.51]
      ]
    }, {
      skin: 'brown',
      tris: [
        [1221.48, 7.81, -208.87, 1222.45, 7.81, -208.62, 1222.31, 6.6, -212.18],
        [1222.31, 6.6, -212.18, 1222.45, 7.81, -208.62, 1228.24, 6.6, -210.69],
        [1222.45, 7.81, -208.62, 1226.43, 7.81, -207.62, 1228.24, 6.6, -210.69],
        [1228.24, 6.6, -210.69, 1226.43, 7.81, -207.62, 1227.41, 7.81, -207.38],
        [1227.41, 7.81, -207.38, 1226.43, 7.81, -207.62, 1226.61, 7.05, -204.2],
        [1226.61, 7.05, -204.2, 1226.43, 7.81, -207.62, 1220.68, 7.05, -205.69],
        [1226.43, 7.81, -207.62, 1222.45, 7.81, -208.62, 1220.68, 7.05, -205.69],
        [1222.45, 7.81, -208.62, 1221.48, 7.81, -208.87, 1220.68, 7.05, -205.69]
      ]
    }],
    outline: [[1235.1, -209.19], [1230.72, -210.29], [1228.83, -202.75], [1233.21, -201.65]],
    more: [{ id: null, ring: [[1227.02, -209.97], [1223.04, -210.97], [1221.9, -206.42], [1225.88, -205.42]] }],
    doors: [
      { on: [[1223.04, -210.97], [1221.9, -206.42]], s: 2.35, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1233.03, -206.19, 9.34]]
  }
];
lowerHouses('bueelweg', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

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
 * OpenStreetMap does not have (js/bueelweg.js gives it colliders of its own)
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
  dischmastrasse: [1005, 6, -545, 960, -3, -590], solaria: [1185, 22, -690, 1120, 2, -765],
  duchliweg: [1250, 22, -790, 1320, 12, -815], dischma59: [1330, 16, -215, 1365, 6, -268]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
