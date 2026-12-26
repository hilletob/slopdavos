// The houses, barns and stables of Litzirüti and of the way up to Medergen (js/medergerstrasse.js), grouped by hamlet: at
// Litzirüti the Kraftwerk Litzirüti with its switch house and a hay barn; in the meadows below it along the Arosastrasse
// (Ris, Im Wichel, Loch) the Casa Mondo, the houses at Arosastrasse 69 and 71 and the hay barns; on the Medergerstrasse in
// the Sunnarüti Im Rütiboda, the Grossviehstall, the farm at number 6, Haus Schulte, the house at number 8 and their barns;
// at the Sonnenrüti the farms at Arosastrasse 63–67; on the Furggaalpweg the hut at 54 and the Berghaus at 75; at the Walser
// hamlet of Tieja the houses, huts, barns and the alp stable of the Tiejaweg (16–30); and the hay barns of the Sitawis and the
// Gassa Hüschi on the way up to Medergen: the round's buildings (qf-a … qf-zr) by hand in one module.
// Each its surveyed volumes, its roofs and its look. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
//
// Photographs: Mapillary has no views of any of them, and the web image search could not be run this round (its helper was
// gone), so every look here is guessed after its hamlet's style (said at each house); the shapes and heights are the
// survey's, the names, years and storeys the register's.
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
// The names on the walls (the quarter's canvas atlas, js/medergerstrasse.js paints its cells): the power station's
export const ATLAS_SIZE = [1024, 128];
export const ATLAS = { kraftwerk: [0, 0, 1024, 128] };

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
    // The hydro power station of Litzirüti (KW Litzirüti) at Arosastrasse 85 by the Plessur (the Swiss building register
    // names it; ridge -149.0; batch 1 of 11/1692/1014, 157 m²), a hall under a flat roof. No photograph shows it
    // (Mapillary has no views here, and no web image search could be run this round): cream render, three rows of plain
    // windows, a pale cornice round the flat roof and its name in dark letters on the wall to the road are guessed after
    // the small power houses of the Schanfigg.
    id: 'w212021507', name: 'the Kraftwerk Litzirüti',
    exclude: [{ x: -9435.7, z: -219, r: 3 }],
    floor: -158.36, storey: 3.03, base: -159.41, colour: C.cream, shutters: SHUTTERS.none, bay: 1.15, plinth: 0.35,
    parts: [
      { ring: [[-9440.24, -214.42], [-9441.22, -214.5], [-9440.89, -218.49], [-9439.92, -218.41], [-9439.14, -227.91], [-9430.26, -227.18], [-9431.67, -210.06], [-9440.54, -210.79]], top: -148.98 }
    ],
    roofs: [],
    outline: [[-9440.24, -214.42], [-9441.22, -214.5], [-9440.89, -218.49], [-9439.92, -218.41], [-9439.14, -227.91], [-9430.26, -227.18], [-9431.67, -210.06], [-9440.54, -210.79]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    doors: [
      { on: [[-9431.67, -210.06], [-9430.26, -227.18]], s: 8.59, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ],
    letters: [
      { on: [[-9439.14, -227.91], [-9430.26, -227.18]], s: 4.45, w: 5, y0: -149.95, y1: -149.33, o: 0.04, key: 'kraftwerk' }
    ]
  },
  {
    // A low flat-roofed house south of the power station (ridge -153.6; batch 0 of 11/1692/1013, 37 m²), which
    // OpenStreetMap and the Swiss building register do not have: the streamed tiles would leave it a blank box. No
    // photograph shows it (Mapillary has no views here, and no web image search could be run this round): the power
    // station's cream render, a row of windows and a door are guessed: a switch house or a workshop of the plant.
    id: null, name: 'the switch house of the Kraftwerk Litzirüti',
    exclude: [{ x: -9428.6, z: -199.5, r: 3 }],
    floor: -159.33, storey: 2.74, base: -160.38, colour: C.cream, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    winUpTo: -156.59,
    parts: [
      { ring: [[-9425.99, -196.07], [-9431.75, -196.49], [-9431.28, -202.89], [-9425.51, -202.46]], top: -153.56 }
    ],
    roofs: [],
    outline: [[-9425.99, -196.07], [-9431.75, -196.49], [-9431.28, -202.89], [-9425.51, -202.46]],
    cornice: { out: 0.35, thick: 0.25, colour: [0.55, 0.55, 0.52] },
    doors: [
      { on: [[-9425.51, -202.46], [-9431.28, -202.89]], s: 2.89, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A hay barn in the meadow Under em Wasserfall west of Litzirüti (in no entry of the Swiss building register; ridge
    // -137.1; batch 0 of 11/1692/1014, 44 m²). No photograph shows it (Mapillary has no views here, and no web image
    // search could be run this round): dark boards over a rubble foot and a hay door are guessed after the houses and
    // barns of Litzirüti and of the meadows below it on the Arosastrasse (whitewashed or rendered ground floors under dark
    // logs or larch boards, brown or green shutters; hay barns of dark boards on rubble feet scattered in the meadows).
    id: 'w326914690', name: 'the hay barn under the Wasserfalltobel',
    exclude: [{ x: -9477, z: -279.8, r: 3 }],
    floor: -146.4, storey: 2.65, base: -147.45, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -143.75, colour: C.barn },
    winUpTo: -143.75,
    parts: [
      { ring: [[-9476.76, -275.02], [-9472.34, -280.07], [-9477.32, -284.43], [-9481.74, -279.38]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9477.41, -138.58, -285.84, -9474.7, -137.13, -282.14, -9474.04, -137.13, -282.9],
        [-9474.04, -137.13, -282.9, -9474.7, -137.13, -282.14, -9470.93, -138.58, -280.16],
        [-9474.7, -137.13, -282.14, -9479.13, -137.13, -277.09, -9470.93, -138.58, -280.16],
        [-9470.93, -138.58, -280.16, -9479.13, -137.13, -277.09, -9476.67, -138.58, -273.61],
        [-9476.67, -138.58, -273.61, -9479.13, -137.13, -277.09, -9479.79, -137.13, -276.34],
        [-9479.79, -137.13, -276.34, -9479.13, -137.13, -277.09, -9483.15, -138.58, -279.29],
        [-9479.13, -137.13, -277.09, -9474.7, -137.13, -282.14, -9483.15, -138.58, -279.29],
        [-9474.7, -137.13, -282.14, -9477.41, -138.58, -285.84, -9483.15, -138.58, -279.29]
      ]
    }],
    outline: [[-9476.76, -275.02], [-9472.34, -280.07], [-9477.32, -284.43], [-9481.74, -279.38]],
    doors: [
      { on: [[-9476.76, -275.02], [-9472.34, -280.07]], s: 3.36, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A hay barn in the meadow Ris below Litzirüti (in no entry of the Swiss building register; ridge -164.9; batch 0 of
    // 11/1693/1017, 49 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): grey weathered boards over a rubble foot and a hay door are guessed after the houses and barns of Litzirüti
    // and of the meadows below it on the Arosastrasse (whitewashed or rendered ground floors under dark logs or larch
    // boards, brown or green shutters; hay barns of dark boards on rubble feet scattered in the meadows).
    id: 'w326914695', name: 'the hay barn in the Ris',
    exclude: [{ x: -9393.8, z: -590.8, r: 3 }],
    floor: -174.26, storey: 2.65, base: -175.31, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -171.61, colour: C.greyLogs },
    winUpTo: -171.61,
    parts: [
      { ring: [[-9393.88, -585.8], [-9388.93, -591.13], [-9393.84, -595.69], [-9398.79, -590.36]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9396.2, -164.88, -587.95, -9391.25, -164.88, -593.28, -9393.89, -166.48, -597.11],
        [-9393.89, -166.48, -597.11, -9391.25, -164.88, -593.28, -9390.57, -164.88, -594.02],
        [-9390.57, -164.88, -594.02, -9391.25, -164.88, -593.28, -9387.51, -166.48, -591.18],
        [-9391.25, -164.88, -593.28, -9396.2, -164.88, -587.95, -9387.51, -166.48, -591.18],
        [-9387.51, -166.48, -591.18, -9396.2, -164.88, -587.95, -9393.83, -166.48, -584.38],
        [-9393.83, -166.48, -584.38, -9396.2, -164.88, -587.95, -9396.88, -164.88, -587.22],
        [-9396.88, -164.88, -587.22, -9396.2, -164.88, -587.95, -9400.21, -166.48, -590.31],
        [-9396.2, -164.88, -587.95, -9393.89, -166.48, -597.11, -9400.21, -166.48, -590.31]
      ]
    }],
    outline: [[-9393.88, -585.8], [-9388.93, -591.13], [-9393.84, -595.69], [-9398.79, -590.36]],
    doors: [
      { on: [[-9393.88, -585.8], [-9388.93, -591.13]], s: 3.64, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-9393.84, -595.69], [-9398.79, -590.36]], s: 3.64, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A hay barn above the Arosastrasse over the Ris (in no entry of the Swiss building register; ridge -138.1; batch 1 of
    // 11/1693/1018, 45 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): dark boards over a rubble foot and a hay door are guessed after the houses and barns of Litzirüti and of the
    // meadows below it on the Arosastrasse (whitewashed or rendered ground floors under dark logs or larch boards, brown
    // or green shutters; hay barns of dark boards on rubble feet scattered in the meadows).
    id: 'w326914696', name: 'the hay barn above the Ris',
    exclude: [{ x: -9276, z: -652.3, r: 3 }],
    floor: -147.93, storey: 2.71, base: -148.98, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -145.22, colour: C.barn },
    winUpTo: -145.22,
    parts: [
      { ring: [[-9278.43, -648.23], [-9271.93, -649.94], [-9273.61, -656.37], [-9280.12, -654.66]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9279.99, -138.08, -651.22, -9279.27, -138.08, -651.41, -9281.03, -139.74, -655.2],
        [-9281.03, -139.74, -655.2, -9279.27, -138.08, -651.41, -9273.08, -139.74, -657.28],
        [-9279.27, -138.08, -651.41, -9272.76, -138.08, -653.11, -9273.08, -139.74, -657.28],
        [-9273.08, -139.74, -657.28, -9272.76, -138.08, -653.11, -9272.04, -138.08, -653.3],
        [-9272.04, -138.08, -653.3, -9272.76, -138.08, -653.11, -9271.01, -139.5, -649.4],
        [-9271.01, -139.5, -649.4, -9272.76, -138.08, -653.11, -9278.97, -139.5, -647.32],
        [-9272.76, -138.08, -653.11, -9279.27, -138.08, -651.41, -9278.97, -139.5, -647.32],
        [-9279.27, -138.08, -651.41, -9279.99, -138.08, -651.22, -9278.97, -139.5, -647.32]
      ]
    }],
    outline: [[-9278.43, -648.23], [-9271.93, -649.94], [-9273.61, -656.37], [-9280.12, -654.66]],
    doors: [
      { on: [[-9271.93, -649.94], [-9273.61, -656.37]], s: 3.32, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-9273.61, -656.37], [-9280.12, -654.66]], s: 3.37, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The Casa Mondo at Arosastrasse 74, a house of 1961–70 (two storeys in the Swiss building register; ridge -119.9;
    // batches 2 and 0 of 11/1693/1018, 97 m², two halves under two roofs). No photograph shows it (Mapillary has no views
    // here, and no web image search could be run this round): cream render under a top storey of larch boards, brown
    // shutters and timber balconies to the valley are guessed after the houses and barns of Litzirüti and of the meadows
    // below it on the Arosastrasse (whitewashed or rendered ground floors under dark logs or larch boards, brown or green
    // shutters; hay barns of dark boards on rubble feet scattered in the meadows).
    id: 'w326914697', name: 'the Casa Mondo',
    exclude: [{ x: -9245.5, z: -683.2, r: 3 }, { x: -9240.9, z: -676.6, r: 3 }],
    floor: -133.13, storey: 2.65, base: -134.18, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -125.18, colour: C.larch },
    parts: [
      { ring: [[-9242.14, -679.65], [-9241.95, -686.65], [-9248.81, -686.83], [-9249.01, -679.59], [-9243.13, -679.44]], roof: 0 },
      { ring: [[-9244.8, -679.48], [-9244.95, -673.66], [-9237.11, -673.45], [-9236.95, -679.52], [-9243.12, -679.68]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9245.71, -121.18, -679.51, -9245.52, -121.18, -686.75, -9249.78, -122.76, -678.87],
        [-9249.78, -122.76, -678.87, -9245.52, -121.18, -686.75, -9249.54, -122.75, -687.6],
        [-9249.54, -122.75, -687.6, -9245.52, -121.18, -686.75, -9245.5, -121.18, -687.5],
        [-9245.5, -121.18, -687.5, -9245.52, -121.18, -686.75, -9241.18, -122.87, -687.38],
        [-9241.39, -122.87, -679.63, -9241.18, -122.87, -687.38, -9242.14, -122.58, -679.65],
        [-9242.14, -122.58, -679.65, -9241.18, -122.87, -687.38, -9243.12, -122.19, -679.68],
        [-9241.18, -122.87, -687.38, -9245.52, -121.18, -686.75, -9243.12, -122.19, -679.68],
        [-9245.52, -121.18, -686.75, -9245.71, -121.18, -679.51, -9243.12, -122.19, -679.68],
        [-9243.12, -122.19, -679.68, -9245.71, -121.18, -679.51, -9243.13, -122.19, -679.44],
        [-9243.15, -122.19, -678.69, -9243.13, -122.19, -679.44, -9245.73, -121.18, -678.76],
        [-9243.13, -122.19, -679.44, -9245.71, -121.18, -679.51, -9245.73, -121.18, -678.76],
        [-9245.71, -121.18, -679.51, -9249.78, -122.76, -678.87, -9245.73, -121.18, -678.76]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-9240.43, -119.86, -672.79, -9240.41, -119.86, -673.54, -9245.72, -121.87, -672.93],
        [-9245.55, -121.87, -679.5, -9245.72, -121.87, -672.93, -9244.8, -121.59, -679.48],
        [-9244.8, -121.59, -679.48, -9245.72, -121.87, -672.93, -9243.13, -120.95, -679.44],
        [-9245.72, -121.87, -672.93, -9240.41, -119.86, -673.54, -9243.13, -120.95, -679.44],
        [-9240.41, -119.86, -673.54, -9240.24, -119.86, -679.6, -9243.13, -120.95, -679.44],
        [-9243.13, -120.95, -679.44, -9240.24, -119.86, -679.6, -9243.12, -120.95, -679.68],
        [-9243.1, -120.95, -680.43, -9243.12, -120.95, -679.68, -9240.22, -119.86, -680.35],
        [-9243.12, -120.95, -679.68, -9240.24, -119.86, -679.6, -9240.22, -119.86, -680.35],
        [-9240.22, -119.86, -680.35, -9240.24, -119.86, -679.6, -9236.18, -121.99, -680.24],
        [-9236.18, -121.99, -680.24, -9240.24, -119.86, -679.6, -9236.38, -121.99, -672.68],
        [-9240.24, -119.86, -679.6, -9240.41, -119.86, -673.54, -9236.38, -121.99, -672.68],
        [-9240.41, -119.86, -673.54, -9240.43, -119.86, -672.79, -9236.38, -121.99, -672.68]
      ]
    }],
    outline: [[-9242.14, -679.65], [-9241.95, -686.65], [-9248.81, -686.83], [-9249.01, -679.59], [-9244.8, -679.48], [-9244.95, -673.66], [-9237.11, -673.45], [-9236.95, -679.52]],
    balconies: [
      { on: [[-9248.81, -686.83], [-9249.01, -679.59]], s0: 0.5, s1: 6.5, floors: [-130.48, -127.83, -125.18], depth: 1.3, rail: 'timber' },
      { on: [[-9244.8, -679.48], [-9244.95, -673.66]], s0: 0.5, s1: 5.25, floors: [-127.83, -125.18], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9237.11, -673.45], [-9236.95, -679.52]], s: 3.04, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9246.48, -684.46, -120.28]]
  },
  {
    // A hay barn in the meadow Im Wichel (in no entry of the Swiss building register; ridge -137.7; batch 0 of
    // 11/1693/1019, 42 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): dark boards over a rubble foot and a hay door are guessed after the houses and barns of Litzirüti and of the
    // meadows below it on the Arosastrasse (whitewashed or rendered ground floors under dark logs or larch boards, brown
    // or green shutters; hay barns of dark boards on rubble feet scattered in the meadows).
    id: 'w326914694', name: 'the hay barn in the Im Wichel',
    exclude: [{ x: -9330.4, z: -783.6, r: 3 }],
    floor: -146.55, storey: 2.65, base: -147.6, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -143.9, colour: C.barn },
    winUpTo: -143.9,
    parts: [
      { ring: [[-9332.43, -779.42], [-9326.76, -780.81], [-9328.45, -787.72], [-9334.05, -786.54]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9325.55, -139.22, -780.08, -9329.39, -137.67, -780.17, -9329.15, -137.67, -779.2],
        [-9329.15, -137.67, -779.2, -9329.39, -137.67, -780.17, -9333.18, -138.86, -778.21],
        [-9329.39, -137.67, -780.17, -9331.11, -137.67, -787.16, -9333.18, -138.86, -778.21],
        [-9333.18, -138.86, -778.21, -9331.11, -137.67, -787.16, -9335.25, -138.82, -787.31],
        [-9335.25, -138.82, -787.31, -9331.11, -137.67, -787.16, -9331.34, -137.67, -788.13],
        [-9331.34, -137.67, -788.13, -9331.11, -137.67, -787.16, -9327.71, -139.22, -788.9],
        [-9331.11, -137.67, -787.16, -9329.39, -137.67, -780.17, -9327.71, -139.22, -788.9],
        [-9329.39, -137.67, -780.17, -9325.55, -139.22, -780.08, -9327.71, -139.22, -788.9]
      ]
    }],
    outline: [[-9332.43, -779.42], [-9326.76, -780.81], [-9328.45, -787.72], [-9334.05, -786.54]],
    doors: [
      { on: [[-9326.76, -780.81], [-9328.45, -787.72]], s: 3.56, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-9334.05, -786.54], [-9332.43, -779.42]], s: 3.65, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable and hay barn in the meadow Im Wichel (in no entry of the Swiss building register; ridge -134.7; batch 1 of
    // 11/1693/1019, 54 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): grey weathered boards over a whitewashed rubble foot with a row of small stable windows and a hay door are
    // guessed after the houses and barns of Litzirüti and of the meadows below it on the Arosastrasse (whitewashed or
    // rendered ground floors under dark logs or larch boards, brown or green shutters; hay barns of dark boards on rubble
    // feet scattered in the meadows).
    id: 'w326914693', name: 'the stable in the Im Wichel',
    exclude: [{ x: -9333.8, z: -822, r: 3 }],
    floor: -144.82, storey: 2.85, base: -145.87, colour: C.offWhite, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -141.97, colour: C.greyLogs },
    winUpTo: -141.97,
    parts: [
      { ring: [[-9331.23, -817.44], [-9329.66, -825.23], [-9336.38, -826.58], [-9337.95, -818.8]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9330.45, -136.19, -816.27, -9334.67, -134.65, -818.14, -9334.87, -134.65, -817.16],
        [-9334.87, -134.65, -817.16, -9334.67, -134.65, -818.14, -9339.12, -136.3, -818.02],
        [-9334.67, -134.65, -818.14, -9333.1, -134.65, -825.92, -9339.12, -136.3, -818.02],
        [-9339.12, -136.3, -818.02, -9333.1, -134.65, -825.92, -9337.16, -136.3, -827.76],
        [-9337.16, -136.3, -827.76, -9333.1, -134.65, -825.92, -9332.91, -134.65, -826.9],
        [-9332.91, -134.65, -826.9, -9333.1, -134.65, -825.92, -9328.48, -136.19, -826.01],
        [-9333.1, -134.65, -825.92, -9334.67, -134.65, -818.14, -9328.48, -136.19, -826.01],
        [-9334.67, -134.65, -818.14, -9330.45, -136.19, -816.27, -9328.48, -136.19, -826.01]
      ]
    }],
    outline: [[-9331.23, -817.44], [-9329.66, -825.23], [-9336.38, -826.58], [-9337.95, -818.8]],
    doors: [
      { on: [[-9331.23, -817.44], [-9329.66, -825.23]], s: 3.97, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A hay barn below the first bend of the Medergerstrasse (in no entry of the Swiss building register; ridge -95.8;
    // batch 11 of 11/1694/1020, 45 m²). No photograph shows it (Mapillary has no views here, and no web image search could
    // be run this round): dark boards over a rubble foot and a hay door are guessed after the houses and barns of
    // Litzirüti and of the meadows below it on the Arosastrasse (whitewashed or rendered ground floors under dark logs or
    // larch boards, brown or green shutters; hay barns of dark boards on rubble feet scattered in the meadows).
    id: 'w326914704', name: 'the hay barn by the Medergerstrasse',
    exclude: [{ x: -9238.8, z: -862.6, r: 3 }],
    floor: -105.41, storey: 2.67, base: -106.46, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -102.74, colour: C.barn },
    winUpTo: -102.74,
    parts: [
      { ring: [[-9234.62, -860.4], [-9236.54, -866.76], [-9243.09, -864.97], [-9240.97, -858.42]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9235.57, -95.77, -863.35, -9242.01, -95.77, -861.58, -9235.41, -95.94, -862.87],
        [-9235.41, -95.94, -862.87, -9242.01, -95.77, -861.58, -9239.89, -96.9, -858.76],
        [-9241.61, -97.27, -857.18, -9239.89, -96.9, -858.76, -9242.98, -95.77, -861.32],
        [-9239.89, -96.9, -858.76, -9242.01, -95.77, -861.58, -9242.98, -95.77, -861.32],
        [-9242.98, -95.77, -861.32, -9242.01, -95.77, -861.58, -9244.35, -97.31, -865.66],
        [-9244.35, -97.31, -865.66, -9242.01, -95.77, -861.58, -9235.85, -97.31, -867.99],
        [-9242.01, -95.77, -861.58, -9235.57, -95.77, -863.35, -9235.85, -97.31, -867.99],
        [-9235.85, -97.31, -867.99, -9235.57, -95.77, -863.35, -9234.6, -95.77, -863.61],
        [-9235.57, -95.77, -863.35, -9235.41, -95.94, -862.87, -9234.6, -95.77, -863.61],
        [-9234.6, -95.77, -863.61, -9235.41, -95.94, -862.87, -9233.36, -97.5, -859.74],
        [-9235.41, -95.94, -862.87, -9239.89, -96.9, -858.76, -9233.36, -97.5, -859.74],
        [-9239.89, -96.9, -858.76, -9241.61, -97.27, -857.18, -9233.36, -97.5, -859.74]
      ]
    }],
    outline: [[-9234.62, -860.4], [-9236.54, -866.76], [-9243.09, -864.97], [-9240.97, -858.42]],
    doors: [
      { on: [[-9243.09, -864.97], [-9240.97, -858.42]], s: 3.44, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A hay barn in the meadow Loch by the Arosastrasse (in no entry of the Swiss building register; ridge -107.8; batch 0
    // of 11/1693/1020, 43 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run
    // this round): grey weathered boards over a rubble foot and a hay door are guessed after the houses and barns of
    // Litzirüti and of the meadows below it on the Arosastrasse (whitewashed or rendered ground floors under dark logs or
    // larch boards, brown or green shutters; hay barns of dark boards on rubble feet scattered in the meadows).
    id: 'w996118621', name: 'the hay barn in the Loch',
    exclude: [{ x: -9276.1, z: -899.1, r: 3 }],
    floor: -116.53, storey: 3.3, base: -117.58, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -113.23, colour: C.greyLogs },
    winUpTo: -113.23,
    parts: [
      { ring: [[-9272.64, -895.97], [-9273.12, -902.69], [-9279.64, -902.22], [-9278.91, -895.53]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9278.18, -109.24, -895.59, -9272.84, -108.22, -898.84, -9279.31, -107.8, -898.94],
        [-9272.84, -108.22, -898.84, -9272.87, -108.05, -899.24, -9279.31, -107.8, -898.94],
        [-9279.31, -107.8, -898.94, -9272.87, -108.05, -899.24, -9279.35, -107.95, -899.33],
        [-9272.87, -108.05, -899.24, -9273.85, -109.38, -902.64, -9279.35, -107.95, -899.33],
        [-9279.35, -107.95, -899.33, -9273.85, -109.38, -902.64, -9280.46, -109.51, -902.92],
        [-9280.46, -109.51, -902.92, -9273.85, -109.38, -902.64, -9272.43, -109.74, -903.49],
        [-9272.43, -109.74, -903.49, -9273.85, -109.38, -902.64, -9272.12, -108.08, -899.28],
        [-9273.85, -109.38, -902.64, -9272.87, -108.05, -899.24, -9272.12, -108.08, -899.28],
        [-9272.87, -108.05, -899.24, -9272.84, -108.22, -898.84, -9272.12, -108.08, -899.28],
        [-9272.12, -108.08, -899.28, -9272.84, -108.22, -898.84, -9271.83, -109.63, -895.27],
        [-9272.84, -108.22, -898.84, -9278.18, -109.24, -895.59, -9271.83, -109.63, -895.27],
        [-9271.83, -109.63, -895.27, -9278.18, -109.24, -895.59, -9279.57, -109.51, -894.74],
        [-9279.57, -109.51, -894.74, -9278.18, -109.24, -895.59, -9280.06, -107.77, -898.9],
        [-9278.18, -109.24, -895.59, -9279.31, -107.8, -898.94, -9280.06, -107.77, -898.9],
        [-9279.31, -107.8, -898.94, -9279.35, -107.95, -899.33, -9280.06, -107.77, -898.9],
        [-9279.35, -107.95, -899.33, -9280.46, -109.51, -902.92, -9280.06, -107.77, -898.9]
      ]
    }],
    outline: [[-9272.64, -895.97], [-9273.12, -902.69], [-9279.64, -902.22], [-9278.91, -895.53]],
    doors: [
      { on: [[-9272.64, -895.97], [-9273.12, -902.69]], s: 3.37, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of 1946–60 at Arosastrasse 71 on the slope under the Medergerstrasse (one storey and the attic in the Swiss
    // building register; ridge -100.6; batch 5 of 11/1694/1021, 63 m²). No photograph shows it (Mapillary has no views
    // here, and no web image search could be run this round): white render under a gable of dark logs, green shutters and
    // a timber balcony to the valley are guessed after the houses and barns of Litzirüti and of the meadows below it on
    // the Arosastrasse (whitewashed or rendered ground floors under dark logs or larch boards, brown or green shutters;
    // hay barns of dark boards on rubble feet scattered in the meadows).
    id: 'w326914711', name: 'the house at Arosastrasse 71',
    exclude: [{ x: -9245.2, z: -966.8, r: 3 }],
    floor: -107.84, storey: 2.94, base: -108.89, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -104.9, colour: C.logs },
    parts: [
      { ring: [[-9240.59, -970.47], [-9249.94, -970.49], [-9249.96, -964.96], [-9246.27, -964.95], [-9246.13, -962.95], [-9240.61, -962.94]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9239.85, -100.64, -966.06, -9240.6, -100.64, -966.06, -9239.86, -101.83, -962.19],
        [-9246.83, -101.83, -962.21, -9239.86, -101.83, -962.19, -9246.97, -101.22, -964.2],
        [-9239.86, -101.83, -962.19, -9240.6, -100.64, -966.06, -9246.97, -101.22, -964.2],
        [-9240.6, -100.64, -966.06, -9249.96, -100.64, -966.09, -9246.97, -101.22, -964.2],
        [-9246.97, -101.22, -964.2, -9249.96, -100.64, -966.09, -9250.71, -101.22, -964.21],
        [-9250.71, -101.22, -964.21, -9249.96, -100.64, -966.09, -9250.71, -100.64, -966.09],
        [-9250.71, -100.64, -966.09, -9249.96, -100.64, -966.09, -9250.69, -101.47, -971.25],
        [-9250.69, -101.47, -971.25, -9249.96, -100.64, -966.09, -9239.84, -101.47, -971.22],
        [-9249.96, -100.64, -966.09, -9240.6, -100.64, -966.06, -9239.84, -101.47, -971.22],
        [-9240.6, -100.64, -966.06, -9239.85, -100.64, -966.06, -9239.84, -101.47, -971.22]
      ]
    }],
    outline: [[-9240.59, -970.47], [-9249.94, -970.49], [-9249.96, -964.96], [-9246.27, -964.95], [-9246.13, -962.95], [-9240.61, -962.94]],
    balconies: [
      { on: [[-9249.94, -970.49], [-9249.96, -964.96]], s0: 0.5, s1: 5, floors: [-104.9], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9249.94, -970.49], [-9249.96, -964.96]], s: 2.77, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9243.65, -966.97, -99.74]]
  },
  {
    // A house of 1961–70 at Arosastrasse 69 (two storeys in the Swiss building register; ridge -93.7; batches 2 and 0 and
    // 3 of 11/1694/1021, 145 m², with the low lean-to on its east that OpenStreetMap draws apart). No photograph shows it
    // (Mapillary has no views here, and no web image search could be run this round): off-white render under a top storey
    // of larch boards, brown shutters and timber balconies to the valley are guessed after the houses and barns of
    // Litzirüti and of the meadows below it on the Arosastrasse (whitewashed or rendered ground floors under dark logs or
    // larch boards, brown or green shutters; hay barns of dark boards on rubble feet scattered in the meadows).
    id: 'w326914714', name: 'the house at Arosastrasse 69',
    exclude: [{ x: -9193, z: -1064.6, r: 3 }, { x: -9186.3, z: -1068.1, r: 3 }],
    floor: -104.58, storey: 2.71, base: -105.63, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1513894294'],
    timber: { from: -99.16, colour: C.larch },
    parts: [
      { ring: [[-9193.61, -1071.9], [-9200.44, -1064.58], [-9192.46, -1057.14], [-9185.63, -1064.47]], roof: 0 },
      { ring: [[-9190.6, -1069.1], [-9187.49, -1072.45], [-9182.09, -1067.42], [-9185.63, -1063.62]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9187.97, -93.72, -1060.87, -9188.52, -93.72, -1061.38, -9192.42, -96.4, -1056.08],
        [-9188.52, -93.72, -1061.38, -9196.49, -93.72, -1068.81, -9192.42, -96.4, -1056.08],
        [-9192.42, -96.4, -1056.08, -9196.49, -93.72, -1068.81, -9201.5, -96.4, -1064.54],
        [-9201.5, -96.4, -1064.54, -9196.49, -93.72, -1068.81, -9197.04, -93.72, -1069.32],
        [-9197.04, -93.72, -1069.32, -9196.49, -93.72, -1068.81, -9193.65, -95.87, -1072.96],
        [-9193.65, -95.87, -1072.96, -9196.49, -93.72, -1068.81, -9184.57, -95.87, -1064.51],
        [-9196.49, -93.72, -1068.81, -9188.52, -93.72, -1061.38, -9184.57, -95.87, -1064.51],
        [-9188.52, -93.72, -1061.38, -9187.97, -93.72, -1060.87, -9184.57, -95.87, -1064.51]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-9186.06, -98.54, -1064.02, -9185.63, -98.54, -1063.62, -9185.63, -98.7, -1064.47],
        [-9185.63, -98.54, -1063.62, -9182.09, -99.91, -1067.42, -9185.63, -98.7, -1064.47],
        [-9190.6, -98.7, -1069.1, -9185.63, -98.7, -1064.47, -9187.49, -99.91, -1072.45],
        [-9185.63, -98.7, -1064.47, -9182.09, -99.91, -1067.42, -9187.49, -99.91, -1072.45]
      ]
    }],
    outline: [[-9193.61, -1071.9], [-9200.44, -1064.58], [-9192.46, -1057.14], [-9186.02, -1064.05], [-9185.63, -1063.62], [-9182.09, -1067.42], [-9187.49, -1072.45], [-9190.6, -1069.1]],
    balconies: [
      { on: [[-9193.61, -1071.9], [-9200.44, -1064.58]], s0: 6.25, s1: 9.5, floors: [-99.16], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9193.61, -1071.9], [-9200.44, -1064.58]], s: 5.01, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9190.53, -1064.49, -92.82]]
  },
  {
    // A stable and barn south of the house at Arosastrasse 69 (in no entry of the Swiss building register; ridge -91.1;
    // batch 0 of 11/1694/1022, 94 m²). No photograph shows it (Mapillary has no views here, and no web image search could
    // be run this round): dark boards over a whitewashed rubble foot with a row of small stable windows and hay doors are
    // guessed after the houses and barns of Litzirüti and of the meadows below it on the Arosastrasse (whitewashed or
    // rendered ground floors under dark logs or larch boards, brown or green shutters; hay barns of dark boards on rubble
    // feet scattered in the meadows).
    id: 'w326914715', name: 'the stable south of Arosastrasse 69',
    exclude: [{ x: -9189.2, z: -1092, r: 3 }],
    floor: -102.25, storey: 3.02, base: -103.3, colour: C.offWhite, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -99.23, colour: C.barn },
    winUpTo: -99.23,
    parts: [
      { ring: [[-9186.43, -1085.51], [-9182.22, -1092.66], [-9192.02, -1098.45], [-9196.13, -1091.18]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9192.39, -93.12, -1099.83, -9187.16, -91.11, -1095.58, -9186.67, -91.11, -1096.45],
        [-9186.67, -91.11, -1096.45, -9187.16, -91.11, -1095.58, -9180.86, -93.12, -1093.01],
        [-9187.16, -91.11, -1095.58, -9191.25, -91.11, -1088.33, -9180.86, -93.12, -1093.01],
        [-9180.86, -93.12, -1093.01, -9191.25, -91.11, -1088.33, -9186.08, -93.07, -1084.14],
        [-9186.08, -93.07, -1084.14, -9191.25, -91.11, -1088.33, -9191.74, -91.11, -1087.46],
        [-9191.74, -91.11, -1087.46, -9191.25, -91.11, -1088.33, -9197.48, -93.12, -1090.81],
        [-9191.25, -91.11, -1088.33, -9187.16, -91.11, -1095.58, -9197.48, -93.12, -1090.81],
        [-9187.16, -91.11, -1095.58, -9192.39, -93.12, -1099.83, -9197.48, -93.12, -1090.81]
      ]
    }],
    outline: [[-9186.43, -1085.51], [-9182.22, -1092.66], [-9192.02, -1098.45], [-9196.13, -1091.18]],
    doors: [
      { on: [[-9196.13, -1091.18], [-9186.43, -1085.51]], s: 5.62, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-9182.22, -1092.66], [-9192.02, -1098.45]], s: 5.69, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // Im Rütiboda, a house of 1991–95 at Medergerstrasse 4 (two storeys in the Swiss building register; ridge -85.5;
    // batches 1 of 11/1694/1019, 0 and 6 of 11/1694/1020, 176 m², with the low annex on its south-east that OpenStreetMap
    // draws apart). No photograph shows it (Mapillary has no views here, and no web image search could be run this round):
    // off-white render under a top storey of larch boards, brown shutters and timber balconies to the valley are guessed
    // after the farms of the Sunnarüti on the Medergerstrasse above Litzirüti (whitewashed ground floors under dark logs,
    // green shutters, dark barns on rubble feet, the stables of today in larch boards).
    id: 'w326914703', name: 'Im Rütiboda',
    exclude: [{ x: -9188.6, z: -851.7, r: 3 }, { x: -9180.8, z: -855.6, r: 3 }],
    floor: -98.15, storey: 3.29, base: -99.2, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1513893005'],
    timber: { from: -91.57, colour: C.larch },
    parts: [
      { ring: [[-9196.99, -851.66], [-9192.92, -844.77], [-9186.1, -848.79], [-9185.11, -847.1], [-9180.21, -849.99], [-9185.27, -858.57]], roof: 0 },
      { ring: [[-9185.81, -858.53], [-9181.08, -861.32], [-9175.89, -852.52], [-9180.62, -849.73]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9198.35, -87.33, -852.02, -9195.1, -85.55, -848.46, -9184.92, -87.33, -859.94],
        [-9195.1, -85.55, -848.46, -9183.38, -85.55, -855.37, -9184.92, -87.33, -859.94],
        [-9184.92, -87.33, -859.94, -9183.38, -85.55, -855.37, -9182.52, -85.55, -855.88],
        [-9182.52, -85.55, -855.88, -9183.38, -85.55, -855.37, -9178.85, -88.28, -849.64],
        [-9185.47, -88.28, -845.74, -9178.85, -88.28, -849.64, -9186.46, -87.55, -847.42],
        [-9178.85, -88.28, -849.64, -9183.38, -85.55, -855.37, -9186.46, -87.55, -847.42],
        [-9183.38, -85.55, -855.37, -9195.1, -85.55, -848.46, -9186.46, -87.55, -847.42],
        [-9186.46, -87.55, -847.42, -9195.1, -85.55, -848.46, -9193.28, -87.55, -843.4],
        [-9193.28, -87.55, -843.4, -9195.1, -85.55, -848.46, -9195.96, -85.55, -847.96],
        [-9195.1, -85.55, -848.46, -9198.35, -87.33, -852.02, -9195.96, -85.55, -847.96]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-9180.62, -94.08, -849.73, -9175.89, -95.62, -852.52, -9180.21, -94.21, -849.99],
        [-9180.21, -94.21, -849.99, -9175.89, -95.62, -852.52, -9185.27, -94.21, -858.57],
        [-9185.68, -94.08, -858.32, -9185.27, -94.21, -858.57, -9185.81, -94.08, -858.53],
        [-9185.81, -94.08, -858.53, -9185.27, -94.21, -858.57, -9181.08, -95.62, -861.32],
        [-9185.27, -94.21, -858.57, -9175.89, -95.62, -852.52, -9181.08, -95.62, -861.32]
      ]
    }],
    outline: [[-9196.99, -851.66], [-9192.92, -844.77], [-9186.1, -848.79], [-9185.11, -847.1], [-9175.89, -852.52], [-9181.08, -861.32], [-9185.81, -858.53], [-9185.69, -858.32]],
    balconies: [
      { on: [[-9196.99, -851.66], [-9192.92, -844.77]], s0: 0.5, s1: 7.5, floors: [-94.86, -91.57], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9175.89, -852.52], [-9181.08, -861.32]], s: 5.11, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9187.68, -853.88, -84.65]]
  },
  {
    // The cattle stable and slaughterhouse of 2001–05 at Medergerstrasse 4.1 (one storey in the Swiss building register,
    // Grossviehstall/Schlachthof; ridge -79.9; batch 7 of 11/1694/1020, 414 m², with the store on its east that
    // OpenStreetMap draws apart; and the lean-to on its north, the register's second entry of the same name, which the
    // survey has as a roof and its walls in two batches of its own). No photograph shows it (Mapillary has no views here,
    // and no web image search could be run this round): a concrete foot under larch boards with a row of stable windows,
    // two wide doors and a roof of dark sheet are guessed after the stables of today round Langwies.
    id: 'w326914705', name: 'the Grossviehstall at Medergerstrasse 4.1',
    exclude: [{ x: -9177.7, z: -895, r: 3 }, { x: -9176.7, z: -908.7, r: 3 }],
    floor: -94.69, storey: 3.08, base: -95.74, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w1513893001', 'w1513893002'],
    timber: { from: -91.61, colour: C.larch },
    winUpTo: -91.61,
    parts: [
      { ring: [[-9176.1, -905], [-9178.43, -905.42], [-9178.53, -904.87], [-9187.15, -906.4], [-9190.61, -886.89], [-9171.46, -883.5], [-9170.35, -889.78], [-9165.61, -888.94], [-9164.57, -894.84], [-9169.31, -895.68], [-9168.03, -902.91], [-9176.22, -904.36]], roof: 0 },
      { ring: [[-9170.2, -903.29], [-9168.77, -911.39], [-9183.24, -913.95], [-9184.65, -905.96]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9180.87, -79.94, -885.17, -9177.32, -79.94, -905.22, -9179.75, -80.85, -906.61],
        [-9179.65, -80.85, -907.16, -9179.75, -80.85, -906.61, -9177.06, -79.94, -906.7],
        [-9179.75, -80.85, -906.61, -9177.32, -79.94, -905.22, -9177.06, -79.94, -906.7],
        [-9174.36, -80.92, -906.22, -9177.06, -79.94, -906.7, -9174.48, -80.92, -905.57],
        [-9177.06, -79.94, -906.7, -9177.32, -79.94, -905.22, -9174.48, -80.92, -905.57],
        [-9166.29, -83.91, -904.12, -9174.48, -80.92, -905.57, -9167.57, -83.91, -896.9],
        [-9174.48, -80.92, -905.57, -9177.32, -79.94, -905.22, -9167.57, -83.91, -896.9],
        [-9177.32, -79.94, -905.22, -9180.87, -79.94, -885.17, -9167.57, -83.91, -896.9],
        [-9164.4, -85.63, -887.2, -9162.83, -85.63, -896.06, -9169.14, -83.91, -888.04],
        [-9162.83, -85.63, -896.06, -9167.57, -83.91, -896.9, -9169.14, -83.91, -888.04],
        [-9167.57, -83.91, -896.9, -9180.87, -79.94, -885.17, -9169.14, -83.91, -888.04],
        [-9169.14, -83.91, -888.04, -9180.87, -79.94, -885.17, -9170.25, -83.91, -881.77],
        [-9170.25, -83.91, -881.77, -9180.87, -79.94, -885.17, -9181.13, -79.94, -883.69],
        [-9181.13, -79.94, -883.69, -9180.87, -79.94, -885.17, -9192.34, -83.91, -885.68],
        [-9180.87, -79.94, -885.17, -9179.75, -80.85, -906.61, -9192.34, -83.91, -885.68],
        [-9192.34, -83.91, -885.68, -9179.75, -80.85, -906.61, -9188.37, -83.91, -908.14]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-9170.2, -91.69, -903.29, -9168.77, -92.3, -911.39, -9183.24, -92.3, -913.95],
        [-9170.2, -91.69, -903.29, -9183.24, -92.3, -913.95, -9184.65, -91.73, -905.96]
      ]
    }],
    outline: [[-9184.65, -905.96], [-9187.15, -906.4], [-9190.61, -886.89], [-9171.46, -883.5], [-9170.35, -889.78], [-9165.61, -888.94], [-9164.57, -894.84], [-9169.31, -895.68], [-9168.03, -902.91], [-9170.2, -903.29], [-9168.77, -911.39], [-9183.24, -913.95]],
    doors: [
      { on: [[-9165.61, -888.94], [-9164.57, -894.84]], s: 1.5, w: 2.4, colour: [0.2, 0.11, 0.055], garage: true },
      { on: [[-9165.61, -888.94], [-9164.57, -894.84]], s: 4.49, w: 2.4, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // The barn of before 1919 west of the farmhouse at Medergerstrasse 6 (the register gives the farm's buildings one
    // number; ridge -88.5; batch 7 of 11/1694/1019, 73 m²). No photograph shows it (Mapillary has no views here, and no
    // web image search could be run this round): dark boards over a rubble foot with a row of small stable windows and a
    // hay door are guessed after the farms of the Sunnarüti on the Medergerstrasse above Litzirüti (whitewashed ground
    // floors under dark logs, green shutters, dark barns on rubble feet, the stables of today in larch boards).
    id: 'w326914702', name: 'the barn at Medergerstrasse 6',
    exclude: [{ x: -9180, z: -830.2, r: 3 }],
    floor: -98.08, storey: 2.65, base: -99.13, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -95.43, colour: C.barn },
    winUpTo: -95.43,
    parts: [
      { ring: [[-9173.2, -829.63], [-9176.15, -835.36], [-9186.83, -829.85], [-9184.26, -824.87], [-9179.44, -827.36], [-9179.07, -826.61]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9174.83, -88.48, -832.79, -9185.51, -88.48, -827.28, -9179.87, -90.03, -826.01],
        [-9179.87, -90.03, -826.01, -9185.51, -88.48, -827.28, -9184.69, -90.03, -823.52],
        [-9184.69, -90.03, -823.52, -9185.51, -88.48, -827.28, -9186.4, -88.48, -826.82],
        [-9186.4, -88.48, -826.82, -9185.51, -88.48, -827.28, -9188.18, -89.91, -830.28],
        [-9188.18, -89.91, -830.28, -9185.51, -88.48, -827.28, -9175.72, -89.91, -836.7],
        [-9185.51, -88.48, -827.28, -9174.83, -88.48, -832.79, -9175.72, -89.91, -836.7],
        [-9175.72, -89.91, -836.7, -9174.83, -88.48, -832.79, -9173.94, -88.48, -833.25],
        [-9174.83, -88.48, -832.79, -9179.87, -90.03, -826.01, -9173.94, -88.48, -833.25],
        [-9173.94, -88.48, -833.25, -9179.87, -90.03, -826.01, -9171.85, -90.38, -829.2],
        [-9171.85, -90.38, -829.2, -9179.87, -90.03, -826.01, -9179.49, -90.38, -825.27]
      ]
    }],
    outline: [[-9173.2, -829.63], [-9176.15, -835.36], [-9186.83, -829.85], [-9184.26, -824.87], [-9179.44, -827.36], [-9179.07, -826.61]],
    doors: [
      { on: [[-9176.15, -835.36], [-9186.83, -829.85]], s: 6.01, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The farmhouse of before 1919 at Medergerstrasse 6 (two storeys in the Swiss building register; ridge -84.1; batches
    // 9 and 8 and 6 of 11/1694/1019, 258 m²: the house, the lean-to stable on its east under a roof of one gentle pitch,
    // which OpenStreetMap draws apart and the register lists as a building of the same number, and the low annex on its
    // north that neither has). No photograph shows it (Mapillary has no views here, and no web image search could be run
    // this round): a whitewashed ground floor under dark logs, green shutters and a carved balcony to the valley are
    // guessed after the farms of the Sunnarüti on the Medergerstrasse above Litzirüti (whitewashed ground floors under
    // dark logs, green shutters, dark barns on rubble feet, the stables of today in larch boards).
    id: 'w326914701', name: 'the farmhouse at Medergerstrasse 6',
    exclude: [{ x: -9167.2, z: -819.3, r: 3 }, { x: -9160.5, z: -822.2, r: 3 }, { x: -9170.4, z: -814.2, r: 3 }],
    floor: -96.46, storey: 2.97, base: -97.51, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1513893007'],
    timber: { from: -93.49, colour: C.logs },
    parts: [
      { ring: [[-9159.85, -815.69], [-9167.34, -811.22], [-9170.76, -816.93], [-9174.65, -822.51], [-9167.21, -827.34]], roof: 0 },
      { ring: [[-9161.21, -814.1], [-9161.58, -814.66], [-9159.85, -815.69], [-9166.91, -826.87], [-9161.77, -830.26], [-9154.17, -818.74]], roof: 1, colour: C.barn, timber: 'all' },
      { ring: [[-9165.35, -812.41], [-9171.18, -808.92], [-9175.49, -816.14], [-9173.35, -817.41], [-9174.25, -818.92], [-9172.77, -819.81]], roof: 2 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9170.76, -84.12, -816.93, -9163.4, -84.12, -821.33, -9166.9, -87.63, -828.73],
        [-9166.9, -87.63, -828.73, -9163.4, -84.12, -821.33, -9162.54, -84.12, -821.85],
        [-9162.54, -84.12, -821.85, -9163.4, -84.12, -821.33, -9158.46, -87.56, -815.36],
        [-9158.46, -87.56, -815.36, -9163.4, -84.12, -821.33, -9167.68, -87.56, -809.85],
        [-9163.4, -84.12, -821.33, -9170.76, -84.12, -816.93, -9167.68, -87.56, -809.85],
        [-9167.68, -87.56, -809.85, -9170.76, -84.12, -816.93, -9171.61, -84.12, -816.42],
        [-9170.76, -84.12, -816.93, -9166.9, -87.63, -828.73, -9171.61, -84.12, -816.42],
        [-9171.61, -84.12, -816.42, -9166.9, -87.63, -828.73, -9176.06, -87.39, -822.78]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-9161.58, -87.04, -814.66, -9161.21, -87.04, -814.1, -9159.85, -87.16, -815.69],
        [-9166.91, -87.17, -826.87, -9166.51, -87.17, -826.24, -9161.77, -87.52, -830.26],
        [-9166.51, -87.17, -826.24, -9163.39, -87.16, -821.33, -9161.77, -87.52, -830.26],
        [-9163.39, -87.16, -821.33, -9163.38, -87.16, -821.31, -9161.77, -87.52, -830.26],
        [-9161.77, -87.52, -830.26, -9163.38, -87.16, -821.31, -9154.17, -87.52, -818.74],
        [-9163.38, -87.16, -821.31, -9159.94, -87.16, -815.83, -9154.17, -87.52, -818.74],
        [-9159.94, -87.16, -815.83, -9159.85, -87.16, -815.69, -9154.17, -87.52, -818.74],
        [-9159.85, -87.16, -815.69, -9161.21, -87.04, -814.1, -9154.17, -87.52, -818.74]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-9174.25, -88.24, -812.12, -9173.39, -88.24, -812.63, -9176.86, -90.35, -816.48],
        [-9176.86, -90.35, -816.48, -9173.39, -88.24, -812.63, -9174.72, -90.35, -817.76],
        [-9173.34, -91.08, -820.64, -9175.63, -91.08, -819.27, -9172.77, -90.67, -819.81],
        [-9175.63, -91.08, -819.27, -9174.72, -90.35, -817.76, -9172.77, -90.67, -819.81],
        [-9172.77, -90.67, -819.81, -9174.72, -90.35, -817.76, -9170.76, -89.21, -816.93],
        [-9174.72, -90.35, -817.76, -9173.39, -88.24, -812.63, -9170.76, -89.21, -816.93],
        [-9170.76, -89.21, -816.93, -9173.39, -88.24, -812.63, -9169.56, -88.24, -814.93],
        [-9169.56, -88.24, -814.93, -9173.39, -88.24, -812.63, -9167.34, -89.78, -811.22],
        [-9164.49, -89.78, -812.92, -9165.35, -89.78, -812.41, -9163.98, -90.13, -812.06],
        [-9165.35, -89.78, -812.41, -9167.34, -89.78, -811.22, -9163.98, -90.13, -812.06],
        [-9163.98, -90.13, -812.06, -9167.34, -89.78, -811.22, -9171.52, -90.13, -807.55],
        [-9167.34, -89.78, -811.22, -9173.39, -88.24, -812.63, -9171.52, -90.13, -807.55],
        [-9173.39, -88.24, -812.63, -9174.25, -88.24, -812.12, -9171.52, -90.13, -807.55]
      ]
    }],
    outline: [[-9167.21, -827.34], [-9174.65, -822.51], [-9172.77, -819.81], [-9174.25, -818.92], [-9173.35, -817.41], [-9175.49, -816.14], [-9171.18, -808.92], [-9161.58, -814.66], [-9161.21, -814.1], [-9154.17, -818.74], [-9161.77, -830.26], [-9166.91, -826.87]],
    balconies: [
      { on: [[-9167.21, -827.34], [-9174.65, -822.51]], s0: 0.5, s1: 8.25, floors: [-93.49, -90.52], depth: 1.1, rail: 'carved' },
      { on: [[-9175.49, -816.14], [-9171.18, -808.92]], s0: 0.5, s1: 7.75, floors: [-93.49], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-9167.21, -827.34], [-9174.65, -822.51]], s: 4.44, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9172.15, -812.33, -87.34]]
  },
  {
    // Haus Schulte, a house of 1961–70 at Medergerstrasse 3 (two storeys in the Swiss building register; ridge -80.3;
    // batches 10 and 4 of 11/1694/1020, 82 m², with the flat-roofed annex on its north). No photograph shows it (Mapillary
    // has no views here, and no web image search could be run this round): white render under a top storey of larch
    // boards, brown shutters and timber balconies to the valley are guessed after the farms of the Sunnarüti on the
    // Medergerstrasse above Litzirüti (whitewashed ground floors under dark logs, green shutters, dark barns on rubble
    // feet, the stables of today in larch boards).
    id: 'w326914708', name: 'Haus Schulte',
    exclude: [{ x: -9165.5, z: -942, r: 3 }, { x: -9163.6, z: -938.1, r: 3 }],
    floor: -91.06, storey: 2.99, base: -92.11, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -85.08, colour: C.larch },
    parts: [
      { ring: [[-9159.96, -944.23], [-9160.98, -938.09], [-9171, -939.75], [-9169.98, -945.89]], roof: 0 },
      { ring: [[-9166.6, -939.02], [-9167.09, -936.05], [-9161.25, -935.08], [-9160.23, -941.22], [-9160.46, -941.25], [-9160.98, -938.09]], top: -84.32 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9159.47, -80.28, -941.09, -9160.46, -80.28, -941.25, -9160.16, -82.18, -936.94],
        [-9160.16, -82.18, -936.94, -9160.46, -80.28, -941.25, -9172.15, -82.18, -938.93],
        [-9160.46, -80.28, -941.25, -9170.47, -80.28, -942.92, -9172.15, -82.18, -938.93],
        [-9172.15, -82.18, -938.93, -9170.47, -80.28, -942.92, -9171.46, -80.28, -943.08],
        [-9171.46, -80.28, -943.08, -9170.47, -80.28, -942.92, -9170.8, -82.06, -947.04],
        [-9170.8, -82.06, -947.04, -9170.47, -80.28, -942.92, -9158.81, -82.06, -945.05],
        [-9170.47, -80.28, -942.92, -9160.46, -80.28, -941.25, -9158.81, -82.06, -945.05],
        [-9160.46, -80.28, -941.25, -9159.47, -80.28, -941.09, -9158.81, -82.06, -945.05]
      ]
    }],
    outline: [[-9169.98, -945.89], [-9171, -939.75], [-9166.6, -939.02], [-9167.09, -936.05], [-9161.25, -935.08], [-9160.23, -941.22], [-9160.46, -941.25], [-9159.96, -944.23]],
    balconies: [
      { on: [[-9167.09, -936.05], [-9161.25, -935.08]], s0: 0.5, s1: 5.25, floors: [-88.07], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9167.09, -936.05], [-9161.25, -935.08]], s: 2.96, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9163.52, -942.67, -79.38]]
  },
  {
    // A house of 1919–45 at Medergerstrasse 8 (three storeys in the Swiss building register; ridge -79.0; batches 4 and 3
    // of 11/1694/1019, 102 m², with the lower wing on its west). No photograph shows it (Mapillary has no views here, and
    // no web image search could be run this round): a whitewashed ground floor under dark logs, green shutters and a
    // carved balcony to the valley are guessed after the farms of the Sunnarüti on the Medergerstrasse above Litzirüti
    // (whitewashed ground floors under dark logs, green shutters, dark barns on rubble feet, the stables of today in larch
    // boards).
    id: 'w326914707', name: 'the house at Medergerstrasse 8',
    exclude: [{ x: -9135.2, z: -837, r: 3 }, { x: -9141.4, z: -835.9, r: 3 }],
    floor: -91.38, storey: 3.07, base: -92.43, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -85.24, colour: C.logs },
    parts: [
      { ring: [[-9138.23, -830.92], [-9132.43, -830.76], [-9132.21, -842.95], [-9138.29, -843.13]], roof: 0 },
      { ring: [[-9138.24, -833.01], [-9143.58, -833.16], [-9143.42, -838.75], [-9138.27, -838.6]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9139.24, -80.98, -833.04, -9139.24, -81.37, -832.03, -9138.24, -80.98, -833.01],
        [-9139.24, -81.37, -832.03, -9139.23, -82.2, -829.94, -9138.24, -80.98, -833.01],
        [-9138.24, -80.98, -833.01, -9132.3, -79, -837.87, -9138.26, -79.87, -835.81],
        [-9132.3, -79, -837.87, -9138.27, -79, -838.04, -9138.26, -79.87, -835.81],
        [-9138.26, -79.87, -835.81, -9138.27, -79, -838.04, -9139.26, -79.87, -835.84],
        [-9139.26, -79.87, -835.84, -9138.27, -79, -838.04, -9139.27, -79, -838.07],
        [-9139.27, -79, -838.07, -9138.27, -79, -838.04, -9139.29, -81.25, -844.15],
        [-9139.29, -81.25, -844.15, -9138.27, -79, -838.04, -9131.19, -81.25, -843.93],
        [-9138.27, -79, -838.04, -9132.3, -79, -837.87, -9131.19, -81.25, -843.93],
        [-9131.19, -81.25, -843.93, -9132.3, -79, -837.87, -9131.3, -79, -837.84],
        [-9131.3, -79, -837.84, -9132.3, -79, -837.87, -9131.45, -82.18, -829.75],
        [-9132.3, -79, -837.87, -9138.24, -80.98, -833.01, -9131.45, -82.18, -829.75],
        [-9138.24, -80.98, -833.01, -9139.23, -82.2, -829.94, -9131.45, -82.18, -829.75],
        [-9139.23, -82.2, -829.94, -9131.45, -82.2, -829.72, -9131.45, -82.18, -829.75]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-9144.5, -80.57, -835.99, -9143.5, -80.57, -835.96, -9144.39, -81.95, -839.77],
        [-9138.27, -81.95, -839.6, -9144.39, -81.95, -839.77, -9138.27, -81.58, -838.6],
        [-9144.39, -81.95, -839.77, -9143.5, -80.57, -835.96, -9138.27, -81.58, -838.6],
        [-9143.5, -80.57, -835.96, -9139.26, -80.57, -835.84, -9138.27, -81.58, -838.6],
        [-9138.27, -81.58, -838.6, -9139.26, -80.57, -835.84, -9138.26, -80.57, -835.81],
        [-9138.24, -81.68, -833.01, -9138.26, -80.57, -835.81, -9139.24, -81.68, -833.04],
        [-9138.26, -80.57, -835.81, -9139.26, -80.57, -835.84, -9139.24, -81.68, -833.04],
        [-9139.26, -80.57, -835.84, -9143.5, -80.57, -835.96, -9139.24, -81.68, -833.04],
        [-9139.24, -82.07, -832.03, -9139.24, -81.68, -833.04, -9144.61, -82.07, -832.19],
        [-9139.24, -81.68, -833.04, -9143.5, -80.57, -835.96, -9144.61, -82.07, -832.19],
        [-9143.5, -80.57, -835.96, -9144.5, -80.57, -835.99, -9144.61, -82.07, -832.19]
      ]
    }],
    outline: [[-9138.23, -830.92], [-9132.43, -830.76], [-9132.21, -842.95], [-9138.29, -843.13], [-9138.27, -838.6], [-9143.42, -838.75], [-9143.58, -833.16], [-9138.24, -833.01]],
    balconies: [
      { on: [[-9143.42, -838.75], [-9143.58, -833.16]], s0: 0.5, s1: 5, floors: [-88.31, -85.24], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-9132.43, -830.76], [-9132.21, -842.95]], s: 6.1, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9136.51, -837.09, -78.1]]
  },
  {
    // A barn and stable by the Medergerstrasse east of the farmhouse at number 6 (in no entry of the Swiss building
    // register; ridge -77.3; batch 3 of 11/1694/1020, 72 m², with the hay shed on its north under the same roof that
    // OpenStreetMap draws apart). No photograph shows it (Mapillary has no views here, and no web image search could be
    // run this round): dark boards over a rubble foot with a row of small stable windows and a hay door are guessed after
    // the farms of the Sunnarüti on the Medergerstrasse above Litzirüti (whitewashed ground floors under dark logs, green
    // shutters, dark barns on rubble feet, the stables of today in larch boards).
    id: 'w326914706', name: 'the barn on the Medergerstrasse',
    exclude: [{ x: -9129.7, z: -869.8, r: 3 }],
    floor: -87.53, storey: 3.3, base: -88.58, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w1513893004'],
    timber: { from: -84.23, colour: C.barn },
    winUpTo: -84.23,
    parts: [
      { ring: [[-9132.9, -865.1], [-9132.55, -875.9], [-9125.85, -875.65], [-9126.2, -864.9]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9133.34, -78.85, -872.62, -9129.76, -77.35, -865.01, -9132.66, -78.56, -872.62],
        [-9132.66, -78.56, -872.62, -9129.76, -77.35, -865.01, -9129.77, -77.35, -872.63],
        [-9129.77, -77.35, -872.63, -9129.76, -77.35, -865.01, -9125.95, -78.73, -872.63],
        [-9124.84, -79.13, -872.63, -9125.95, -78.73, -872.63, -9124.84, -79.13, -862.98],
        [-9125.95, -78.73, -872.63, -9129.76, -77.35, -865.01, -9124.84, -79.13, -862.98],
        [-9124.84, -79.13, -862.98, -9129.76, -77.35, -865.01, -9129.76, -77.35, -862.98],
        [-9129.76, -77.35, -862.98, -9129.76, -77.35, -865.01, -9134.55, -79.36, -862.98],
        [-9129.76, -77.35, -865.01, -9133.34, -78.85, -872.62, -9134.55, -79.36, -862.98],
        [-9133.34, -78.85, -872.62, -9134.56, -79.36, -872.62, -9134.55, -79.36, -862.98],
        [-9125.7, -80.53, -876.32, -9127, -80.24, -875.69, -9125.7, -78.85, -872.63],
        [-9125.7, -78.85, -872.63, -9127, -80.24, -875.69, -9125.95, -78.85, -872.63],
        [-9127, -80.24, -875.69, -9132.64, -79, -872.96, -9125.95, -78.85, -872.63],
        [-9125.95, -78.85, -872.63, -9132.64, -79, -872.96, -9132.66, -78.85, -872.62],
        [-9132.66, -78.85, -872.62, -9132.64, -79, -872.96, -9133.34, -78.85, -872.62],
        [-9133.34, -78.85, -872.62, -9132.64, -79, -872.96, -9133.29, -80.49, -876.65],
        [-9132.64, -79, -872.96, -9127, -80.24, -875.69, -9133.29, -80.49, -876.65],
        [-9127, -80.24, -875.69, -9125.7, -80.53, -876.32, -9133.29, -80.49, -876.65]
      ]
    }],
    steps: [
      [-9132.66, -78.56, -872.62, -9129.77, -77.35, -872.63, -9132.66, -78.85, -872.62],
      [-9132.66, -78.85, -872.62, -9129.77, -77.35, -872.63, -9125.95, -78.85, -872.63],
      [-9129.77, -77.35, -872.63, -9125.95, -78.73, -872.63, -9125.95, -78.85, -872.63]
    ],
    outline: [[-9132.9, -865.1], [-9132.55, -875.9], [-9125.85, -875.65], [-9126.2, -864.9]],
    doors: [
      { on: [[-9132.9, -865.1], [-9126.2, -864.9]], s: 3.35, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-9132.55, -875.9], [-9132.9, -865.1]], s: 5.4, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A hay barn in the meadow of the Sunnarüti south of the Medergerstrasse (in no entry of the Swiss building register;
    // ridge -79.2; batch 1 of 11/1694/1021, 40 m²). No photograph shows it (Mapillary has no views here, and no web image
    // search could be run this round): grey weathered boards over a rubble foot and a hay door are guessed after the farms
    // of the Sunnarüti on the Medergerstrasse above Litzirüti (whitewashed ground floors under dark logs, green shutters,
    // dark barns on rubble feet, the stables of today in larch boards).
    id: 'w326914709', name: 'the hay barn in the Sunnarüti',
    exclude: [{ x: -9126.4, z: -992.5, r: 3 }],
    floor: -88.01, storey: 3.3, base: -89.06, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -84.71, colour: C.greyLogs },
    winUpTo: -84.71,
    parts: [
      { ring: [[-9124.86, -988.31], [-9122.19, -994.05], [-9127.88, -996.7], [-9130.56, -990.96]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9124.58, -79.24, -996.26, -9125, -79.24, -995.35, -9120.86, -80.78, -994.53],
        [-9120.86, -80.78, -994.53, -9125, -79.24, -995.35, -9124.38, -80.78, -986.98],
        [-9125, -79.24, -995.35, -9127.67, -79.24, -989.61, -9124.38, -80.78, -986.98],
        [-9124.38, -80.78, -986.98, -9127.67, -79.24, -989.61, -9128.09, -79.24, -988.71],
        [-9128.09, -79.24, -988.71, -9127.67, -79.24, -989.61, -9131.88, -80.78, -990.47],
        [-9131.88, -80.78, -990.47, -9127.67, -79.24, -989.61, -9128.37, -80.78, -998.03],
        [-9127.67, -79.24, -989.61, -9125, -79.24, -995.35, -9128.37, -80.78, -998.03],
        [-9125, -79.24, -995.35, -9124.58, -79.24, -996.26, -9128.37, -80.78, -998.03]
      ]
    }],
    outline: [[-9124.86, -988.31], [-9122.19, -994.05], [-9127.88, -996.7], [-9130.56, -990.96]],
    doors: [
      { on: [[-9124.86, -988.31], [-9122.19, -994.05]], s: 3.17, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-9127.88, -996.7], [-9130.56, -990.96]], s: 3.17, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The farmhouse of before 1919 at Arosastrasse 63 at the Sonnenrüti (two storeys in the Swiss building register; ridge
    // -95.6; batch 4 of 11/1695/1022, 62 m²). No photograph shows it (Mapillary has no views here, and no web image search
    // could be run this round): a whitewashed rubble ground floor under dark logs, green shutters and a carved balcony to
    // the valley are guessed after the old farms of the Sonnenrüti on the Arosastrasse (whitewashed rubble ground floors
    // under dark logs, small windows with shutters, dark barns on rubble feet).
    id: 'w326914719', name: 'the farmhouse at Arosastrasse 63',
    exclude: [{ x: -9060.9, z: -1173.8, r: 3 }],
    floor: -106.43, storey: 2.91, base: -107.48, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -103.52, colour: C.logs },
    parts: [
      { ring: [[-9065.63, -1178.02], [-9066.75, -1172.99], [-9061.59, -1171.84], [-9061.87, -1170.64], [-9056.48, -1169.43], [-9055.08, -1175.66]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9054.18, -95.64, -1172.84, -9055.64, -95.64, -1173.16, -9055.34, -98.01, -1167.64],
        [-9063.65, -98.01, -1169.5, -9055.34, -98.01, -1167.64, -9063.38, -97.46, -1170.7],
        [-9055.34, -98.01, -1167.64, -9055.64, -95.64, -1173.16, -9063.38, -97.46, -1170.7],
        [-9055.64, -95.64, -1173.16, -9066.19, -95.64, -1175.52, -9063.38, -97.46, -1170.7],
        [-9063.38, -97.46, -1170.7, -9066.19, -95.64, -1175.52, -9068.54, -97.46, -1171.86],
        [-9068.54, -97.46, -1171.86, -9066.19, -95.64, -1175.52, -9067.65, -95.64, -1175.85],
        [-9067.65, -95.64, -1175.85, -9066.19, -95.64, -1175.52, -9066.77, -97.41, -1179.81],
        [-9066.77, -97.41, -1179.81, -9066.19, -95.64, -1175.52, -9053.29, -97.41, -1176.8],
        [-9066.19, -95.64, -1175.52, -9055.64, -95.64, -1173.16, -9053.29, -97.41, -1176.8],
        [-9055.64, -95.64, -1173.16, -9054.18, -95.64, -1172.84, -9053.29, -97.41, -1176.8]
      ]
    }],
    outline: [[-9065.63, -1178.02], [-9066.75, -1172.99], [-9061.59, -1171.84], [-9061.87, -1170.64], [-9056.48, -1169.43], [-9055.08, -1175.66]],
    balconies: [
      { on: [[-9065.63, -1178.02], [-9066.75, -1172.99]], s0: 0.5, s1: 4.5, floors: [-103.52, -100.61], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-9061.87, -1170.64], [-9056.48, -1169.43]], s: 2.76, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9058.7, -1174.77, -94.74]]
  },
  {
    // The farmhouse of before 1919 at Arosastrasse 67 at the Sonnenrüti (two storeys in the Swiss building register; ridge
    // -87.1; batches 9 and 0 and 2 of 11/1695/1022, 74 m², with the low annex on its north that OpenStreetMap draws apart,
    // its roof and walls in two batches of the survey). No photograph shows it (Mapillary has no views here, and no web
    // image search could be run this round): a whitewashed rubble ground floor under dark logs, brown shutters and a
    // carved balcony to the valley are guessed after the old farms of the Sonnenrüti on the Arosastrasse (whitewashed
    // rubble ground floors under dark logs, small windows with shutters, dark barns on rubble feet).
    id: 'w1513894293', name: 'the farmhouse at Arosastrasse 67',
    exclude: [{ x: -9050.7, z: -1084.1, r: 3 }, { x: -9050, z: -1077.2, r: 3 }],
    floor: -97.14, storey: 2.89, base: -98.19, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w326914716'],
    timber: { from: -94.25, colour: C.logs },
    parts: [
      { ring: [[-9047.8, -1079.84], [-9045.73, -1083.87], [-9053.65, -1087.94], [-9055.72, -1083.91]], roof: 0 },
      { ring: [[-9051.45, -1080.36], [-9053.85, -1074.06], [-9049.7, -1072.85], [-9046.11, -1079.84]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9057.74, -88.75, -1083.26, -9054.59, -87.09, -1086.11, -9055.92, -87.09, -1086.8],
        [-9055.92, -87.09, -1086.8, -9054.59, -87.09, -1086.11, -9054.3, -88.75, -1089.96],
        [-9054.59, -87.09, -1086.11, -9046.67, -87.09, -1082.04, -9054.3, -88.75, -1089.96],
        [-9054.3, -88.75, -1089.96, -9046.67, -87.09, -1082.04, -9043.71, -88.75, -1084.52],
        [-9043.71, -88.75, -1084.52, -9046.67, -87.09, -1082.04, -9045.33, -87.09, -1081.36],
        [-9045.33, -87.09, -1081.36, -9046.67, -87.09, -1082.04, -9047.01, -88.62, -1078.08],
        [-9047.01, -88.62, -1078.08, -9046.67, -87.09, -1082.04, -9051.45, -88.62, -1080.36],
        [-9046.67, -87.09, -1082.04, -9054.59, -87.09, -1086.11, -9051.45, -88.62, -1080.36],
        [-9054.59, -87.09, -1086.11, -9057.74, -88.75, -1083.26, -9051.45, -88.62, -1080.36],
        [-9051.45, -88.62, -1080.36, -9057.74, -88.75, -1083.26, -9051.56, -88.75, -1080.08]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-9053.85, -94.27, -1074.06, -9049.7, -94.09, -1072.85, -9051.45, -92.82, -1080.36],
        [-9051.03, -92.56, -1081.49, -9051.45, -92.82, -1080.36, -9047.8, -92.56, -1079.84],
        [-9047.45, -92.39, -1080.53, -9047.8, -92.56, -1079.84, -9046.11, -92.39, -1079.84],
        [-9046.11, -92.39, -1079.84, -9047.8, -92.56, -1079.84, -9047.01, -92.82, -1078.08],
        [-9047.8, -92.56, -1079.84, -9051.45, -92.82, -1080.36, -9047.01, -92.82, -1078.08],
        [-9051.45, -92.82, -1080.36, -9049.7, -94.09, -1072.85, -9047.01, -92.82, -1078.08],
        [-9051.03, -92.56, -1081.49, -9053.85, -94.27, -1074.06, -9051.45, -92.72, -1080.36]
      ]
    }],
    steps: [
      [-9051.03, -92.46, -1081.49, -9051.03, -92.56, -1081.49, -9051.45, -92.72, -1080.36],
      [-9047.45, -92.39, -1080.53, -9047.45, -92.29, -1080.53, -9046.11, -92.39, -1079.84],
      [-9047.45, -92.29, -1080.53, -9046.11, -92.29, -1079.84, -9046.11, -92.39, -1079.84]
    ],
    outline: [[-9047.72, -1080], [-9045.73, -1083.87], [-9053.65, -1087.94], [-9055.72, -1083.91], [-9048.2, -1080.04], [-9051.45, -1080.36], [-9053.85, -1074.06], [-9049.7, -1072.85], [-9046.11, -1079.84]],
    balconies: [
      { on: [[-9053.65, -1087.94], [-9055.72, -1083.91]], s0: 0.5, s1: 4, floors: [-94.25, -91.36], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-9049.7, -1072.85], [-9046.11, -1079.84]], s: 3.93, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9052.62, -1084.1, -86.19]]
  },
  {
    // The barn of before 1919 above the farmhouse at Arosastrasse 67 (the register gives it the house's number; ridge
    // -82.5; batch 0 of 11/1695/1021, 35 m²). No photograph shows it (Mapillary has no views here, and no web image search
    // could be run this round): dark boards over a rubble foot and a hay door are guessed after the old farms of the
    // Sonnenrüti on the Arosastrasse (whitewashed rubble ground floors under dark logs, small windows with shutters, dark
    // barns on rubble feet).
    id: 'w1513894292', name: 'the barn at Arosastrasse 67',
    exclude: [{ x: -9045, z: -1066.2, r: 3 }],
    floor: -91.58, storey: 2.65, base: -92.63, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -88.93, colour: C.barn },
    winUpTo: -88.93,
    parts: [
      { ring: [[-9041.03, -1067.32], [-9046.38, -1070.13], [-9049.07, -1065.03], [-9043.72, -1062.21]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9041.4, -82.54, -1064.48, -9042.28, -82.54, -1064.95, -9043.3, -84.08, -1060.86],
        [-9042.28, -82.54, -1064.95, -9047.63, -82.54, -1067.76, -9043.3, -84.08, -1060.86],
        [-9043.3, -84.08, -1060.86, -9047.63, -82.54, -1067.76, -9050.42, -84.08, -1064.61],
        [-9050.42, -84.08, -1064.61, -9047.63, -82.54, -1067.76, -9048.51, -82.54, -1068.23],
        [-9048.51, -82.54, -1068.23, -9047.63, -82.54, -1067.76, -9046.8, -84.08, -1071.49],
        [-9046.8, -84.08, -1071.49, -9047.63, -82.54, -1067.76, -9039.68, -84.08, -1067.74],
        [-9047.63, -82.54, -1067.76, -9042.28, -82.54, -1064.95, -9039.68, -84.08, -1067.74],
        [-9042.28, -82.54, -1064.95, -9041.4, -82.54, -1064.48, -9039.68, -84.08, -1067.74]
      ]
    }],
    outline: [[-9041.03, -1067.32], [-9046.38, -1070.13], [-9049.07, -1065.03], [-9043.72, -1062.21]],
    doors: [
      { on: [[-9043.72, -1062.21], [-9041.03, -1067.32]], s: 2.89, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-9049.07, -1065.03], [-9043.72, -1062.21]], s: 3.02, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The farmhouse of before 1919 at Arosastrasse 65 at the Sonnenrüti (two storeys in the Swiss building register; ridge
    // -86.4; batch 3 of 11/1695/1022, 61 m²). No photograph shows it (Mapillary has no views here, and no web image search
    // could be run this round): a whitewashed rubble ground floor under dark logs, green shutters and a carved balcony to
    // the valley are guessed after the old farms of the Sonnenrüti on the Arosastrasse (whitewashed rubble ground floors
    // under dark logs, small windows with shutters, dark barns on rubble feet).
    id: 'w326914718', name: 'the farmhouse at Arosastrasse 65',
    exclude: [{ x: -9020.6, z: -1145.7, r: 3 }],
    floor: -97.15, storey: 2.97, base: -98.2, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -94.18, colour: C.logs },
    parts: [
      { ring: [[-9025.42, -1149.62], [-9026.26, -1144.36], [-9020.87, -1143.5], [-9021.01, -1142.58], [-9016.02, -1141.79], [-9015.04, -1147.97]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9027.4, -87.92, -1143.53, -9025.88, -86.43, -1146.75, -9026.87, -86.43, -1146.91],
        [-9026.87, -86.43, -1146.91, -9025.88, -86.43, -1146.75, -9026.25, -88.09, -1150.77],
        [-9026.25, -88.09, -1150.77, -9025.88, -86.43, -1146.75, -9013.9, -88.09, -1148.8],
        [-9025.88, -86.43, -1146.75, -9015.5, -86.43, -1145.1, -9013.9, -88.09, -1148.8],
        [-9013.9, -88.09, -1148.8, -9015.5, -86.43, -1145.1, -9014.51, -86.43, -1144.94],
        [-9014.51, -86.43, -1144.94, -9015.5, -86.43, -1145.1, -9015.19, -88.33, -1140.65],
        [-9022.16, -88.33, -1141.75, -9015.19, -88.33, -1140.65, -9022.01, -87.92, -1142.67],
        [-9015.19, -88.33, -1140.65, -9015.5, -86.43, -1145.1, -9022.01, -87.92, -1142.67],
        [-9015.5, -86.43, -1145.1, -9025.88, -86.43, -1146.75, -9022.01, -87.92, -1142.67],
        [-9025.88, -86.43, -1146.75, -9027.4, -87.92, -1143.53, -9022.01, -87.92, -1142.67]
      ]
    }],
    outline: [[-9025.42, -1149.62], [-9026.26, -1144.36], [-9020.87, -1143.5], [-9021.01, -1142.58], [-9016.02, -1141.79], [-9015.04, -1147.97]],
    balconies: [
      { on: [[-9025.42, -1149.62], [-9026.26, -1144.36]], s0: 0.5, s1: 4.75, floors: [-94.18, -91.21], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-9016.02, -1141.79], [-9015.04, -1147.97]], s: 3.13, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9022.69, -1145.33, -85.53]]
  },
  {
    // The barn of before 1919 east of the farmhouse at Arosastrasse 65 (the register gives it the house's number; ridge
    // -84.6; batch 5 of 11/1695/1022, 35 m²). No photograph shows it (Mapillary has no views here, and no web image search
    // could be run this round): dark boards over a rubble foot and a hay door are guessed after the old farms of the
    // Sonnenrüti on the Arosastrasse (whitewashed rubble ground floors under dark logs, small windows with shutters, dark
    // barns on rubble feet).
    id: 'w326914721', name: 'the barn at Arosastrasse 65',
    exclude: [{ x: -9007.9, z: -1154.2, r: 3 }],
    floor: -93.62, storey: 2.65, base: -94.67, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -90.97, colour: C.barn },
    winUpTo: -90.97,
    parts: [
      { ring: [[-9009.79, -1157.97], [-9010.47, -1156.23], [-9011.67, -1152.49], [-9006.12, -1150.3], [-9004.24, -1155.78]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9005.17, -84.63, -1153.07, -9010.78, -84.63, -1155.28, -9012.59, -86.17, -1152.05],
        [-9012.59, -86.17, -1152.05, -9010.78, -84.63, -1155.28, -9011.47, -84.63, -1155.56],
        [-9011.47, -84.63, -1155.56, -9010.78, -84.63, -1155.28, -9011.18, -85.07, -1156.48],
        [-9011.18, -85.07, -1156.48, -9010.78, -84.63, -1155.28, -9010.21, -86.29, -1158.94],
        [-9010.21, -86.29, -1158.94, -9010.78, -84.63, -1155.28, -9003.3, -86.29, -1156.21],
        [-9010.78, -84.63, -1155.28, -9005.17, -84.63, -1153.07, -9003.3, -86.29, -1156.21],
        [-9003.3, -86.29, -1156.21, -9005.17, -84.63, -1153.07, -9004.47, -84.63, -1152.79],
        [-9004.47, -84.63, -1152.79, -9005.17, -84.63, -1153.07, -9005.66, -86.17, -1149.31],
        [-9005.17, -84.63, -1153.07, -9012.59, -86.17, -1152.05, -9005.66, -86.17, -1149.31]
      ]
    }],
    outline: [[-9009.79, -1157.97], [-9010.47, -1156.23], [-9011.67, -1152.49], [-9006.12, -1150.3], [-9004.24, -1155.78]],
    doors: [
      { on: [[-9006.12, -1150.3], [-9004.24, -1155.78]], s: 2.9, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable and barn of two parts south of the farmhouse at Arosastrasse 65 (in no entry of the Swiss building
    // register; ridge -90.2; batches 8 and 1 of 11/1695/1022, 69 m²). No photograph shows it (Mapillary has no views here,
    // and no web image search could be run this round): grey weathered boards over a rubble foot with a row of small
    // stable windows and hay doors are guessed after the old farms of the Sonnenrüti on the Arosastrasse (whitewashed
    // rubble ground floors under dark logs, small windows with shutters, dark barns on rubble feet).
    id: 'w326914720', name: 'the stable south of Arosastrasse 65',
    exclude: [{ x: -9019.2, z: -1178.4, r: 3 }, { x: -9023.8, z: -1179.9, r: 3 }],
    floor: -99.56, storey: 3.3, base: -100.61, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -96.26, colour: C.greyLogs },
    winUpTo: -96.26,
    parts: [
      { ring: [[-9019.99, -1182.38], [-9016.13, -1180.57], [-9018.33, -1174.4], [-9021.59, -1175.92]], roof: 0 },
      { ring: [[-9021.68, -1175.62], [-9027.78, -1177.47], [-9025.75, -1184.1], [-9019.77, -1182.13]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9015.5, -91.48, -1180.84, -9017.33, -90.18, -1177.21, -9016.87, -90.18, -1177],
        [-9016.87, -90.18, -1177, -9017.33, -90.18, -1177.21, -9018.04, -91.37, -1173.72],
        [-9022.95, -91.37, -1176, -9018.04, -91.37, -1173.72, -9021.68, -91.3, -1175.62],
        [-9021.68, -91.3, -1175.62, -9018.04, -91.37, -1173.72, -9021.59, -91.19, -1175.92],
        [-9018.04, -91.37, -1173.72, -9017.33, -90.18, -1177.21, -9021.59, -91.19, -1175.92],
        [-9021.59, -91.19, -1175.92, -9017.33, -90.18, -1177.21, -9020.74, -90.18, -1178.8],
        [-9020.74, -90.18, -1178.8, -9017.33, -90.18, -1177.21, -9020.69, -90.24, -1178.99],
        [-9017.33, -90.18, -1177.21, -9015.5, -91.48, -1180.84, -9020.69, -90.24, -1178.99],
        [-9020.69, -90.24, -1178.99, -9015.5, -91.48, -1180.84, -9019.77, -91.28, -1182.13],
        [-9015.5, -91.48, -1180.84, -9020.23, -91.48, -1183.04, -9019.77, -91.28, -1182.13],
        [-9019.77, -91.28, -1182.13, -9020.23, -91.48, -1183.04, -9020.06, -91.27, -1182.22],
        [-9020.23, -91.48, -1183.04, -9020.54, -91.25, -1182.38, -9020.06, -91.27, -1182.22]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-9020.63, -90.81, -1179.2, -9026.64, -90.81, -1181.19, -9029.03, -92.12, -1176.81],
        [-9029.03, -92.12, -1176.81, -9026.64, -90.81, -1181.19, -9027.59, -90.81, -1181.51],
        [-9027.59, -90.81, -1181.51, -9026.64, -90.81, -1181.19, -9026.41, -92.47, -1185.37],
        [-9026.41, -92.47, -1185.37, -9026.64, -90.81, -1181.19, -9018.54, -92.47, -1182.77],
        [-9026.64, -90.81, -1181.19, -9020.63, -90.81, -1179.2, -9018.54, -92.47, -1182.77],
        [-9018.54, -92.47, -1182.77, -9020.63, -90.81, -1179.2, -9019.68, -90.81, -1178.89],
        [-9019.68, -90.81, -1178.89, -9020.63, -90.81, -1179.2, -9021.01, -92.07, -1174.37],
        [-9020.63, -90.81, -1179.2, -9029.03, -92.12, -1176.81, -9021.01, -92.07, -1174.37]
      ]
    }],
    outline: [[-9020.03, -1182.22], [-9025.75, -1184.1], [-9027.78, -1177.47], [-9021.68, -1175.62], [-9021.59, -1175.92], [-9018.33, -1174.4], [-9016.13, -1180.57], [-9019.99, -1182.38]],
    doors: [
      { on: [[-9018.33, -1174.4], [-9016.13, -1180.57]], s: 3.28, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-9025.75, -1184.1], [-9027.78, -1177.47]], s: 3.47, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An alp hut of 1946–60 at Furggaalpweg 54 in the Im Schärma under the Tiejer Hautji (one storey in the Swiss building
    // register; ridge 370.7; batch 0 of 11/1696/1004, 48 m²). No photograph shows it (Mapillary has no views here, and no
    // web image search could be run this round): silver-grey logs over a rubble ground floor, a row of small windows with
    // green shutters are guessed after the Walser alp hamlet of Tieja under the Tiejer Hautji (silver-grey and dark logs
    // on whitewashed rubble feet, small windows, roofs of grey slabs, dark barns).
    id: 'w1513894286', name: 'the hut at Furggaalpweg 54',
    exclude: [{ x: -8774.6, z: 808.8, r: 3 }],
    floor: 362.75, storey: 2.96, base: 361.7, colour: C.stone, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 365.71, colour: C.greyLogs },
    winUpTo: 365.71,
    parts: [
      { ring: [[-8770.97, 812.14], [-8771.57, 805], [-8778.22, 805.55], [-8777.62, 812.7]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-8778.76, 368.79, 805.1, -8775.03, 370.67, 805.29, -8775.07, 370.67, 804.79],
        [-8775.07, 370.67, 804.79, -8775.03, 370.67, 805.29, -8771.11, 368.79, 804.46],
        [-8771.11, 368.79, 804.46, -8775.03, 370.67, 805.29, -8770.43, 368.79, 812.6],
        [-8775.03, 370.67, 805.29, -8774.43, 370.67, 812.44, -8770.43, 368.79, 812.6],
        [-8770.43, 368.79, 812.6, -8774.43, 370.67, 812.44, -8774.39, 370.67, 812.93],
        [-8774.39, 370.67, 812.93, -8774.43, 370.67, 812.44, -8778.08, 368.79, 813.24],
        [-8774.43, 370.67, 812.44, -8775.03, 370.67, 805.29, -8778.08, 368.79, 813.24],
        [-8775.03, 370.67, 805.29, -8778.76, 368.79, 805.1, -8778.08, 368.79, 813.24]
      ]
    }],
    outline: [[-8770.97, 812.14], [-8771.57, 805], [-8778.22, 805.55], [-8777.62, 812.7]],
    doors: [
      { on: [[-8778.22, 805.55], [-8777.62, 812.7]], s: 3.59, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8775.73, 807.71, 371.57]]
  },
  {
    // The Berghaus, a house of 1919–45 at Furggaalpweg 75 below Tieja (three storeys in the Swiss building register, two
    // of them over the slope's foot and the attic; ridge 427.9; batches 1 and 0 of 11/1702/1006, 53 m², with the lean-to
    // on its north-east that OpenStreetMap draws apart). No photograph shows it (Mapillary has no views here, and no web
    // image search could be run this round): a whitewashed rubble ground floor under dark logs, green shutters and a
    // carved balcony to the valley are guessed after the Walser alp hamlet of Tieja under the Tiejer Hautji (silver-grey
    // and dark logs on whitewashed rubble feet, small windows, roofs of grey slabs, dark barns).
    id: 'w298104882', name: 'the Berghaus at Furggaalpweg 75',
    exclude: [{ x: -7824, z: 569.7, r: 3 }, { x: -7826.5, z: 572.5, r: 3 }],
    floor: 418.38, storey: 3.3, base: 417.33, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1513894284'],
    timber: { from: 421.68, colour: C.logs },
    parts: [
      { ring: [[-7822.17, 571.63], [-7820.3, 570.3], [-7824.94, 566.14], [-7826.06, 568.15]], roof: 0 },
      { ring: [[-7822.17, 571.63], [-7826.93, 576.96], [-7830.83, 573.47], [-7826.06, 568.14]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-7823.4, 427.87, 573.01, -7823.03, 427.87, 573.35, -7822.17, 427.53, 571.63],
        [-7827.3, 427.87, 569.52, -7826.06, 427.53, 568.15, -7827.67, 427.87, 569.19],
        [-7827.67, 427.87, 569.19, -7826.06, 427.53, 568.15, -7824.94, 427.11, 566.14],
        [-7826.06, 427.53, 568.15, -7822.17, 427.53, 571.63, -7824.94, 427.11, 566.14],
        [-7824.94, 427.11, 566.14, -7822.17, 427.53, 571.63, -7820.3, 427.11, 570.3],
        [-7822.17, 427.53, 571.63, -7823.03, 427.87, 573.35, -7820.3, 427.11, 570.3]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-7823.74, 427.21, 569.55, -7824.08, 427.21, 569.92, -7821.46, 425.45, 571.6],
        [-7821.46, 425.45, 571.6, -7824.08, 427.21, 569.92, -7826.9, 425.45, 577.66],
        [-7824.08, 427.21, 569.92, -7828.85, 427.21, 575.25, -7826.9, 425.45, 577.66],
        [-7826.9, 425.45, 577.66, -7828.85, 427.21, 575.25, -7829.18, 427.21, 575.62],
        [-7829.18, 427.21, 575.62, -7828.85, 427.21, 575.25, -7831.54, 425.45, 573.51],
        [-7831.54, 425.45, 573.51, -7828.85, 427.21, 575.25, -7826.1, 425.45, 567.44],
        [-7828.85, 427.21, 575.25, -7824.08, 427.21, 569.92, -7826.1, 425.45, 567.44],
        [-7824.08, 427.21, 569.92, -7823.74, 427.21, 569.55, -7826.1, 425.45, 567.44]
      ]
    }],
    outline: [[-7826.06, 568.15], [-7830.83, 573.47], [-7826.93, 576.96], [-7822.17, 571.63], [-7820.3, 570.3], [-7824.94, 566.14]],
    balconies: [
      { on: [[-7830.83, 573.47], [-7826.93, 576.96]], s0: 0.5, s1: 4.5, floors: [421.68], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-7826.93, 576.96], [-7822.17, 571.63]], s: 3.57, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-7826.31, 571.07, 428.11]]
  },
  {
    // A house of 1946–60 at Tiejaweg 16 at the Tschugga on the way to Tieja (three storeys in the Swiss building register,
    // the lower ones in the slope; ridge 474.5; batches 1 and 0 of 11/1702/1013, 91 m², with the lean-to on its
    // south-east). No photograph shows it (Mapillary has no views here, and no web image search could be run this round):
    // dark logs over a whitewashed rubble ground floor, two rows of small windows with brown shutters are guessed after
    // the Walser alp hamlet of Tieja under the Tiejer Hautji (silver-grey and dark logs on whitewashed rubble feet, small
    // windows, roofs of grey slabs, dark barns).
    id: 'w298105968', name: 'the hut at Tiejaweg 16',
    exclude: [{ x: -7786.2, z: -152.2, r: 3 }, { x: -7782.4, z: -154.3, r: 3 }],
    floor: 464.4, storey: 2.84, base: 463.35, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 467.24, colour: C.logs },
    winUpTo: 470.08,
    parts: [
      { ring: [[-7782.47, -146.67], [-7788.25, -149.23], [-7787.99, -149.81], [-7792.63, -151.86], [-7790.08, -157.62], [-7779.78, -153.06]], roof: 0 },
      { ring: [[-7780.45, -150.77], [-7780.7, -150.88], [-7779.78, -153.06], [-7786.27, -155.94], [-7785.45, -157.77], [-7778.67, -154.77]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-7791.39, 474.52, -154.66, -7781.04, 474.52, -150.07, -7779.13, 473.34, -153.32],
        [-7779.13, 473.34, -153.32, -7781.04, 474.52, -150.07, -7780.58, 474.52, -149.87],
        [-7780.58, 474.52, -149.87, -7781.04, 474.52, -150.07, -7782.21, 473.1, -146],
        [-7788.91, 473.1, -148.97, -7782.21, 473.1, -146, -7788.65, 473.31, -149.55],
        [-7782.21, 473.1, -146, -7781.04, 474.52, -150.07, -7788.65, 473.31, -149.55],
        [-7781.04, 474.52, -150.07, -7791.39, 474.52, -154.66, -7788.65, 473.31, -149.55],
        [-7788.65, 473.31, -149.55, -7791.39, 474.52, -154.66, -7793.29, 473.31, -151.61],
        [-7793.29, 473.31, -151.61, -7791.39, 474.52, -154.66, -7791.85, 474.52, -154.86],
        [-7791.85, 474.52, -154.86, -7791.39, 474.52, -154.66, -7790.33, 473.34, -158.28],
        [-7791.39, 474.52, -154.66, -7779.13, 473.34, -153.32, -7790.33, 473.34, -158.28]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-7780.7, 471.77, -150.88, -7780.45, 471.77, -150.77, -7780.6, 471.73, -151.11],
        [-7780.6, 471.73, -151.11, -7780.45, 471.77, -150.77, -7779.78, 471.34, -153.06],
        [-7786.27, 471.34, -155.94, -7786.04, 471.34, -155.83, -7785.45, 470.98, -157.77],
        [-7786.04, 471.34, -155.83, -7779.78, 471.34, -153.06, -7785.45, 470.98, -157.77],
        [-7785.45, 470.98, -157.77, -7779.78, 471.34, -153.06, -7778.67, 470.98, -154.77],
        [-7779.78, 471.34, -153.06, -7780.45, 471.77, -150.77, -7778.67, 470.98, -154.77]
      ]
    }],
    outline: [[-7786.27, -155.93], [-7790.08, -157.62], [-7792.63, -151.86], [-7787.99, -149.81], [-7788.25, -149.23], [-7782.47, -146.67], [-7780.7, -150.88], [-7780.45, -150.77], [-7778.67, -154.77], [-7785.45, -157.77]],
    doors: [
      { on: [[-7782.47, -146.67], [-7779.78, -153.06]], s: 3.47, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-7784.16, -152.44, 475.42]]
  },
  {
    // The barn of before 1919 at Tiejaweg 19 at Tieja (one storey in the Swiss building register; ridge 491.6; batch 3 of
    // 11/1702/1011, 43 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): grey weathered boards over a rubble foot and a hay door are guessed after the Walser alp hamlet of Tieja
    // under the Tiejer Hautji (silver-grey and dark logs on whitewashed rubble feet, small windows, roofs of grey slabs,
    // dark barns).
    id: 'w298105965', name: 'the barn at Tiejaweg 19',
    exclude: [{ x: -7777.9, z: 64, r: 3 }],
    floor: 482.84, storey: 3.3, base: 481.79, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 486.14, colour: C.greyLogs },
    winUpTo: 486.14,
    parts: [
      { ring: [[-7773.74, 65.99], [-7775.83, 59.92], [-7782.21, 62.12], [-7780.13, 68.18]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-7776.69, 491.56, 67.79, -7776.93, 491.55, 67.09, -7780.59, 489.55, 69.14],
        [-7776.93, 491.55, 67.09, -7779.02, 491.49, 61.02, -7780.59, 489.55, 69.14],
        [-7780.59, 489.55, 69.14, -7779.02, 491.49, 61.02, -7783.17, 489.47, 61.66],
        [-7783.17, 489.47, 61.66, -7779.02, 491.49, 61.02, -7779.27, 491.48, 60.32],
        [-7779.27, 491.48, 60.32, -7779.02, 491.49, 61.02, -7775.36, 489.47, 58.97],
        [-7775.36, 489.47, 58.97, -7779.02, 491.49, 61.02, -7772.79, 489.55, 66.45],
        [-7779.02, 491.49, 61.02, -7776.93, 491.55, 67.09, -7772.79, 489.55, 66.45],
        [-7776.93, 491.55, 67.09, -7776.69, 491.56, 67.79, -7772.79, 489.55, 66.45]
      ]
    }],
    outline: [[-7773.74, 65.99], [-7775.83, 59.92], [-7782.21, 62.12], [-7780.13, 68.18]],
    doors: [
      { on: [[-7773.74, 65.99], [-7775.83, 59.92]], s: 3.21, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-7780.13, 68.18], [-7773.74, 65.99]], s: 3.38, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The alp house of before 1919 at Tiejaweg 19 at Tieja (one storey in the Swiss building register; ridge 492.5;
    // batches 1 and 0 of 11/1702/1011, 47 m², with the small lean-to on its east that OpenStreetMap draws apart). No
    // photograph shows it (Mapillary has no views here, and no web image search could be run this round): silver-grey logs
    // over a whitewashed rubble ground floor, a row of small windows with green shutters are guessed after the Walser alp
    // hamlet of Tieja under the Tiejer Hautji (silver-grey and dark logs on whitewashed rubble feet, small windows, roofs
    // of grey slabs, dark barns).
    id: 'w298105966', name: 'the alp house at Tiejaweg 19',
    exclude: [{ x: -7762, z: 56.2, r: 3 }, { x: -7767.7, z: 56.4, r: 3 }],
    floor: 483.03, storey: 2.65, base: 481.98, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1513894283'],
    timber: { from: 485.68, colour: C.greyLogs },
    winUpTo: 485.68,
    parts: [
      { ring: [[-7763.51, 54.24], [-7760.49, 54.03], [-7760.19, 58.26], [-7763.56, 58.5]], roof: 0 },
      { ring: [[-7770.94, 59.03], [-7771.19, 54.7], [-7763.51, 54.2], [-7763.35, 58.49]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-7763.81, 492.47, 58.52, -7763.79, 492.47, 58.77, -7763.56, 492.39, 58.5],
        [-7763.56, 492.39, 58.5, -7763.79, 492.47, 58.77, -7763.35, 492.32, 58.49],
        [-7764.11, 492.47, 54.24, -7763.51, 492.27, 54.2, -7764.13, 492.47, 54.04],
        [-7764.13, 492.47, 54.04, -7763.51, 492.27, 54.2, -7760.26, 491.17, 53.76],
        [-7763.51, 492.27, 54.2, -7763.51, 492.27, 54.24, -7760.26, 491.17, 53.76],
        [-7763.51, 492.27, 54.24, -7763.44, 492.29, 56.11, -7760.26, 491.17, 53.76],
        [-7760.26, 491.17, 53.76, -7763.44, 492.29, 56.11, -7759.92, 491.17, 58.49],
        [-7763.44, 492.29, 56.11, -7763.35, 492.32, 58.49, -7759.92, 491.17, 58.49],
        [-7763.35, 492.32, 58.49, -7763.79, 492.47, 58.77, -7759.92, 491.17, 58.49]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-7762.94, 492.5, 56.07, -7763.44, 492.5, 56.11, -7762.83, 490.96, 58.95],
        [-7763.44, 492.5, 56.11, -7771.08, 492.5, 56.65, -7762.83, 490.96, 58.95],
        [-7762.83, 490.96, 58.95, -7771.08, 492.5, 56.65, -7772.19, 490.96, 59.62],
        [-7772.19, 490.96, 59.62, -7771.08, 492.5, 56.65, -7772.39, 492.5, 56.75],
        [-7772.39, 492.5, 56.75, -7771.08, 492.5, 56.65, -7772.6, 491.08, 53.85],
        [-7772.6, 491.08, 53.85, -7771.08, 492.5, 56.65, -7763.05, 491.08, 53.18],
        [-7771.08, 492.5, 56.65, -7763.44, 492.5, 56.11, -7763.05, 491.08, 53.18],
        [-7763.44, 492.5, 56.11, -7762.94, 492.5, 56.07, -7763.05, 491.08, 53.18]
      ]
    }],
    outline: [[-7763.51, 54.24], [-7763.51, 54.2], [-7771.19, 54.7], [-7770.94, 59.03], [-7760.19, 58.26], [-7760.49, 54.03]],
    doors: [
      { on: [[-7771.19, 54.7], [-7770.94, 59.03]], s: 2.17, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-7763.01, 57.05, 493.37]]
  },
  {
    // The long alp stable on the meadow of Tieja east of Tiejaweg 19 (in no entry of the Swiss building register; ridge
    // 498.0; batch 2 of 11/1702/1011, 206 m²). No photograph shows it (Mapillary has no views here, and no web image
    // search could be run this round): grey weathered boards over a rubble foot with a row of small stable windows and
    // stable doors are guessed after the Walser alp hamlet of Tieja under the Tiejer Hautji (silver-grey and dark logs on
    // whitewashed rubble feet, small windows, roofs of grey slabs, dark barns).
    id: 'w298105967', name: 'the alp stable at Tieja',
    exclude: [{ x: -7735.6, z: 43.9, r: 3 }],
    floor: 488.54, storey: 3.04, base: 487.49, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 491.58, colour: C.greyLogs },
    winUpTo: 491.58,
    parts: [
      { ring: [[-7745.12, 49.73], [-7725.64, 48.73], [-7726.19, 38.1], [-7745.65, 39.27]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-7725.41, 498.01, 43.53, -7725.91, 498.01, 43.55, -7725.12, 494.69, 49.21],
        [-7725.91, 498.01, 43.55, -7745.38, 498, 44.55, -7725.12, 494.69, 49.21],
        [-7725.12, 494.69, 49.21, -7745.38, 498, 44.55, -7745.59, 494.69, 50.26],
        [-7745.59, 494.69, 50.26, -7745.38, 498, 44.55, -7745.88, 498, 44.58],
        [-7745.88, 498, 44.58, -7745.38, 498, 44.55, -7746.18, 494.9, 38.8],
        [-7745.38, 498, 44.55, -7725.91, 498.01, 43.55, -7746.18, 494.9, 38.8],
        [-7746.18, 494.9, 38.8, -7725.91, 498.01, 43.55, -7725.72, 494.81, 37.57],
        [-7725.91, 498.01, 43.55, -7725.41, 498.01, 43.53, -7725.72, 494.81, 37.57]
      ]
    }],
    outline: [[-7745.12, 49.73], [-7725.64, 48.73], [-7726.19, 38.1], [-7745.65, 39.27]],
    doors: [
      { on: [[-7745.65, 39.27], [-7745.12, 49.73]], s: 5.24, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-7745.12, 49.73], [-7725.64, 48.73]], s: 9.75, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The Walser house of before 1919 at Tiejaweg 30 at Tieja (two storeys in the Swiss building register; ridge 463.2;
    // batch 1 of 11/1702/1007, 88 m²). No photograph shows it (Mapillary has no views here, and no web image search could
    // be run this round): a whitewashed rubble ground floor under dark logs, green shutters and a carved balcony to the
    // valley are guessed after the Walser alp hamlet of Tieja under the Tiejer Hautji (silver-grey and dark logs on
    // whitewashed rubble feet, small windows, roofs of grey slabs, dark barns).
    id: 'w298104884', name: 'the farmhouse at Tiejaweg 30',
    exclude: [{ x: -7742.7, z: 444.3, r: 3 }],
    floor: 453.32, storey: 3.3, base: 452.27, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 456.62, colour: C.logs },
    parts: [
      { ring: [[-7739.88, 451.05], [-7735.58, 445.65], [-7745.64, 437.63], [-7749.8, 442.86], [-7745.21, 446.8]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-7740.92, 463.23, 441.39, -7745.22, 463.23, 446.79, -7739.76, 460.86, 452.1],
        [-7739.76, 460.86, 452.1, -7745.22, 463.23, 446.79, -7745.69, 463.23, 447.37],
        [-7745.69, 463.23, 447.37, -7745.22, 463.23, 446.79, -7750.84, 460.32, 442.96],
        [-7745.22, 463.23, 446.79, -7740.92, 463.23, 441.39, -7750.84, 460.32, 442.96],
        [-7750.84, 460.32, 442.96, -7740.92, 463.23, 441.39, -7745.76, 460.32, 436.58],
        [-7745.76, 460.32, 436.58, -7740.92, 463.23, 441.39, -7740.46, 463.23, 440.81],
        [-7740.46, 463.23, 440.81, -7740.92, 463.23, 441.39, -7734.52, 460.86, 445.53],
        [-7740.92, 463.23, 441.39, -7739.76, 460.86, 452.1, -7734.52, 460.86, 445.53]
      ]
    }],
    outline: [[-7739.88, 451.05], [-7735.58, 445.65], [-7745.64, 437.63], [-7749.8, 442.86], [-7745.21, 446.8]],
    balconies: [
      { on: [[-7749.8, 442.86], [-7745.21, 446.8]], s0: 0.5, s1: 5.5, floors: [456.62], depth: 1.1, rail: 'carved' },
      { on: [[-7745.21, 446.8], [-7739.88, 451.05]], s0: 0.5, s1: 6.25, floors: [456.62], depth: 1.1, rail: 'carved' },
      { on: [[-7745.21, 446.8], [-7739.88, 451.05]], s0: 0.5, s1: 2.5, floors: [459.92], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-7739.88, 451.05], [-7735.58, 445.65]], s: 3.45, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-7743.16, 445.64, 464.13]]
  },
  {
    // A barn of before 1919 north of the house at Tiejaweg 30 (the register gives it the house's number; ridge 461.2;
    // batch 2 of 11/1702/1007, 57 m²). No photograph shows it (Mapillary has no views here, and no web image search could
    // be run this round): dark boards over a rubble foot and a hay door are guessed after the Walser alp hamlet of Tieja
    // under the Tiejer Hautji (silver-grey and dark logs on whitewashed rubble feet, small windows, roofs of grey slabs,
    // dark barns).
    id: 'w298104880', name: 'the barn at Tiejaweg 30',
    exclude: [{ x: -7727.8, z: 461.1, r: 3 }],
    floor: 452.09, storey: 3.3, base: 451.04, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 455.39, colour: C.barn },
    winUpTo: 455.39,
    parts: [
      { ring: [[-7725.22, 464.16], [-7721.86, 461.78], [-7725.78, 456.24], [-7733.71, 461.86], [-7730.69, 466.12], [-7726.13, 462.88]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-7723.54, 461.23, 457.68, -7724.35, 461.23, 458.26, -7720.46, 458.86, 462.02],
        [-7725.46, 458.86, 465.56, -7720.46, 458.86, 462.02, -7726.37, 459.56, 464.28],
        [-7720.46, 458.86, 462.02, -7724.35, 461.23, 458.26, -7726.37, 459.56, 464.28],
        [-7724.35, 461.23, 458.26, -7732.28, 461.23, 463.88, -7726.37, 459.56, 464.28],
        [-7726.37, 459.56, 464.28, -7732.28, 461.23, 463.88, -7730.93, 459.56, 467.51],
        [-7730.93, 459.56, 467.51, -7732.28, 461.23, 463.88, -7733.1, 461.23, 464.46],
        [-7733.1, 461.23, 464.46, -7732.28, 461.23, 463.88, -7735.11, 459.65, 461.62],
        [-7735.11, 459.65, 461.62, -7732.28, 461.23, 463.88, -7725.55, 459.65, 454.84],
        [-7732.28, 461.23, 463.88, -7724.35, 461.23, 458.26, -7725.55, 459.65, 454.84],
        [-7724.35, 461.23, 458.26, -7723.54, 461.23, 457.68, -7725.55, 459.65, 454.84]
      ]
    }],
    outline: [[-7725.22, 464.16], [-7721.86, 461.78], [-7725.78, 456.24], [-7733.71, 461.86], [-7730.69, 466.12], [-7726.13, 462.88]],
    doors: [
      { on: [[-7721.86, 461.78], [-7725.78, 456.24]], s: 3.39, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-7725.78, 456.24], [-7733.71, 461.86]], s: 4.86, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The stable and barn of before 1919 east of the house at Tiejaweg 30 (the register gives it the house's number; ridge
    // 462.8; batch 0 of 11/1702/1007, 95 m²). No photograph shows it (Mapillary has no views here, and no web image search
    // could be run this round): grey weathered boards over a rubble foot with a row of small stable windows and a hay door
    // are guessed after the Walser alp hamlet of Tieja under the Tiejer Hautji (silver-grey and dark logs on whitewashed
    // rubble feet, small windows, roofs of grey slabs, dark barns).
    id: 'w298104876', name: 'the stable at Tiejaweg 30',
    exclude: [{ x: -7719.9, z: 448.7, r: 3 }],
    floor: 454.26, storey: 2.65, base: 453.21, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 456.91, colour: C.greyLogs },
    winUpTo: 456.91,
    parts: [
      { ring: [[-7718.19, 456.22], [-7712.89, 451.77], [-7721.74, 441.23], [-7727.04, 445.67]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-7721.09, 462.79, 453.54, -7720.7, 462.79, 453.22, -7727.74, 459.55, 445.61],
        [-7720.7, 462.79, 453.22, -7715.41, 462.79, 448.77, -7727.74, 459.55, 445.61],
        [-7727.74, 459.55, 445.61, -7715.41, 462.79, 448.77, -7721.68, 459.55, 440.53],
        [-7721.68, 459.55, 440.53, -7715.41, 462.79, 448.77, -7715.02, 462.79, 448.45],
        [-7715.02, 462.79, 448.45, -7715.41, 462.79, 448.77, -7712.19, 461.37, 451.83],
        [-7715.41, 462.79, 448.77, -7720.7, 462.79, 453.22, -7712.19, 461.37, 451.83],
        [-7712.19, 461.37, 451.83, -7720.7, 462.79, 453.22, -7718.25, 461.37, 456.92],
        [-7720.7, 462.79, 453.22, -7721.09, 462.79, 453.54, -7718.25, 461.37, 456.92]
      ]
    }],
    outline: [[-7718.19, 456.22], [-7712.89, 451.77], [-7721.74, 441.23], [-7727.04, 445.67]],
    doors: [
      { on: [[-7727.04, 445.67], [-7718.19, 456.22]], s: 6.89, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The Walser house of before 1919 at Tiejaweg 28 at Tieja (two storeys in the Swiss building register; ridge 464.7;
    // batch 4 of 11/1702/1007, 45 m²). No photograph shows it (Mapillary has no views here, and no web image search could
    // be run this round): a whitewashed rubble ground floor under dark logs, brown shutters and a carved balcony to the
    // valley are guessed after the Walser alp hamlet of Tieja under the Tiejer Hautji (silver-grey and dark logs on
    // whitewashed rubble feet, small windows, roofs of grey slabs, dark barns).
    id: 'w298104888', name: 'the farmhouse at Tiejaweg 28',
    exclude: [{ x: -7736.5, z: 420.5, r: 3 }],
    floor: 455.41, storey: 3.3, base: 454.36, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 458.71, colour: C.logs },
    parts: [
      { ring: [[-7731.04, 419.57], [-7735.5, 415.57], [-7741.9, 422.69], [-7738.7, 425.58], [-7733.89, 420.24], [-7732.65, 421.36]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-7741.14, 464.69, 424.72, -7740.47, 464.69, 423.98, -7743.31, 463.26, 422.76],
        [-7743.31, 463.26, 422.76, -7740.47, 464.69, 423.98, -7735.57, 463.26, 414.15],
        [-7740.47, 464.69, 423.98, -7734.06, 464.69, 416.86, -7735.57, 463.26, 414.15],
        [-7735.57, 463.26, 414.15, -7734.06, 464.69, 416.86, -7733.39, 464.69, 416.11],
        [-7733.39, 464.69, 416.11, -7734.06, 464.69, 416.86, -7729.63, 462.56, 419.5],
        [-7732.57, 462.55, 422.77, -7729.63, 462.56, 419.5, -7733.82, 463.26, 421.65],
        [-7729.63, 462.56, 419.5, -7734.06, 464.69, 416.86, -7733.82, 463.26, 421.65],
        [-7734.06, 464.69, 416.86, -7740.47, 464.69, 423.98, -7733.82, 463.26, 421.65],
        [-7733.82, 463.26, 421.65, -7740.47, 464.69, 423.98, -7738.62, 463.26, 426.99],
        [-7740.47, 464.69, 423.98, -7741.14, 464.69, 424.72, -7738.62, 463.26, 426.99]
      ]
    }],
    outline: [[-7731.04, 419.57], [-7735.5, 415.57], [-7741.9, 422.69], [-7738.7, 425.58], [-7733.89, 420.24], [-7732.65, 421.36]],
    balconies: [
      { on: [[-7741.9, 422.69], [-7738.7, 425.58]], s0: 0.5, s1: 3.75, floors: [458.71], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-7731.04, 419.57], [-7735.5, 415.57]], s: 3, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-7737.76, 422.31, 465.59]]
  },
  {
    // The barn of before 1919 east of the house at Tiejaweg 28 (the register gives it the house's number; ridge 466.0;
    // batch 3 of 11/1702/1007, 45 m²). No photograph shows it (Mapillary has no views here, and no web image search could
    // be run this round): dark boards over a rubble foot and a hay door are guessed after the Walser alp hamlet of Tieja
    // under the Tiejer Hautji (silver-grey and dark logs on whitewashed rubble feet, small windows, roofs of grey slabs,
    // dark barns).
    id: 'w298104878', name: 'the barn at Tiejaweg 28',
    exclude: [{ x: -7717.1, z: 415.6, r: 3 }],
    floor: 457.59, storey: 3.3, base: 456.54, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 460.89, colour: C.barn },
    winUpTo: 460.89,
    parts: [
      { ring: [[-7716.22, 420.34], [-7712.45, 415.2], [-7718.13, 411.03], [-7721.91, 416.17]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-7719.73, 466.03, 419.01, -7719.14, 466.03, 418.21, -7723.31, 464.73, 416.39],
        [-7723.31, 464.73, 416.39, -7719.14, 466.03, 418.21, -7718.35, 464.73, 409.63],
        [-7719.14, 466.03, 418.21, -7715.37, 466.03, 413.06, -7718.35, 464.73, 409.63],
        [-7718.35, 464.73, 409.63, -7715.37, 466.03, 413.06, -7714.77, 466.03, 412.25],
        [-7714.77, 466.03, 412.25, -7715.37, 466.03, 413.06, -7711.05, 464.73, 414.98],
        [-7711.05, 464.73, 414.98, -7715.37, 466.03, 413.06, -7716.01, 464.73, 421.74],
        [-7715.37, 466.03, 413.06, -7719.14, 466.03, 418.21, -7716.01, 464.73, 421.74],
        [-7719.14, 466.03, 418.21, -7719.73, 466.03, 419.01, -7716.01, 464.73, 421.74]
      ]
    }],
    outline: [[-7716.22, 420.34], [-7712.45, 415.2], [-7718.13, 411.03], [-7721.91, 416.17]],
    doors: [
      { on: [[-7721.91, 416.17], [-7716.22, 420.34]], s: 3.53, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A hay barn in the meadow Sitawis on the way up to Medergen (in no entry of the Swiss building register; ridge 360.1;
    // batch 0 of 11/1705/1019, 51 m²). No photograph shows it (Mapillary has no views here, and no web image search could
    // be run this round): dark boards over a rubble foot and a hay door are guessed after the hay barns in the meadows on
    // the way up to Medergen (dark or silver-grey boards on rubble feet, small openings, roofs of grey slabs).
    id: 'w326950088', name: 'the hay barn in the Sitawis',
    exclude: [{ x: -7369.9, z: -873.1, r: 3 }],
    floor: 350.44, storey: 2.65, base: 349.39, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 353.09, colour: C.barn },
    winUpTo: 353.09,
    parts: [
      { ring: [[-7371.16, -868.09], [-7364.84, -872.6], [-7368.67, -877.96], [-7374.99, -873.44]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-7368.5, 358.51, -879, -7366.8, 360.06, -875.33, -7366.18, 360.06, -875.76],
        [-7366.18, 360.06, -875.76, -7366.8, 360.06, -875.33, -7363.8, 358.4, -872.42],
        [-7366.8, 360.06, -875.33, -7373.11, 360.06, -870.82, -7363.8, 358.4, -872.42],
        [-7363.8, 358.4, -872.42, -7373.11, 360.06, -870.82, -7371.34, 358.4, -867.04],
        [-7371.34, 358.4, -867.04, -7373.11, 360.06, -870.82, -7373.72, 360.06, -870.38],
        [-7373.72, 360.06, -870.38, -7373.11, 360.06, -870.82, -7376.04, 358.51, -873.62],
        [-7373.11, 360.06, -870.82, -7366.8, 360.06, -875.33, -7376.04, 358.51, -873.62],
        [-7366.8, 360.06, -875.33, -7368.5, 358.51, -879, -7376.04, 358.51, -873.62]
      ]
    }],
    outline: [[-7371.16, -868.09], [-7364.84, -872.6], [-7368.67, -877.96], [-7374.99, -873.44]],
    doors: [
      { on: [[-7368.67, -877.96], [-7374.99, -873.44]], s: 3.88, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A hay barn below the Gassa Hüschi on the way up to Medergen (in no entry of the Swiss building register; ridge
    // 378.6; batch 0 of 11/1705/1018, 42 m²). No photograph shows it (Mapillary has no views here, and no web image search
    // could be run this round): grey weathered boards over a rubble foot and a hay door are guessed after the hay barns in
    // the meadows on the way up to Medergen (dark or silver-grey boards on rubble feet, small openings, roofs of grey
    // slabs).
    id: 'w298107463', name: 'the hay barn below the Gassa Hüschi',
    exclude: [{ x: -7257.1, z: -764.9, r: 3 }],
    floor: 370.24, storey: 3.3, base: 369.19, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 373.54, colour: C.greyLogs },
    winUpTo: 373.54,
    parts: [
      { ring: [[-7253.82, -768], [-7260.15, -768.3], [-7260.46, -761.66], [-7254.13, -761.36]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-7260.3, 378.59, -765.09, -7253.97, 378.59, -764.79, -7252.77, 377.05, -768.95],
        [-7252.77, 377.05, -768.95, -7253.97, 378.59, -764.79, -7252.97, 378.59, -764.75],
        [-7252.97, 378.59, -764.75, -7253.97, 378.59, -764.79, -7253.18, 377.05, -760.31],
        [-7253.97, 378.59, -764.79, -7260.3, 378.59, -765.09, -7253.18, 377.05, -760.31],
        [-7253.18, 377.05, -760.31, -7260.3, 378.59, -765.09, -7261.51, 377.05, -760.71],
        [-7261.51, 377.05, -760.71, -7260.3, 378.59, -765.09, -7261.3, 378.59, -765.14],
        [-7261.3, 378.59, -765.14, -7260.3, 378.59, -765.09, -7261.1, 377.05, -769.35],
        [-7260.3, 378.59, -765.09, -7252.77, 377.05, -768.95, -7261.1, 377.05, -769.35]
      ]
    }],
    outline: [[-7253.82, -768], [-7260.15, -768.3], [-7260.46, -761.66], [-7254.13, -761.36]],
    doors: [
      { on: [[-7260.46, -761.66], [-7254.13, -761.36]], s: 3.17, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-7260.15, -768.3], [-7260.46, -761.66]], s: 3.32, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A hay barn in the meadow Gassa Hüschi below Medergen (in no entry of the Swiss building register; ridge 399.4; batch
    // 0 of 11/1706/1018, 45 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run
    // this round): dark boards over a rubble foot and a hay door are guessed after the hay barns in the meadows on the way
    // up to Medergen (dark or silver-grey boards on rubble feet, small openings, roofs of grey slabs).
    id: 'w298107471', name: 'the hay barn in the Gassa Hüschi',
    exclude: [{ x: -7155.4, z: -792.5, r: 3 }],
    floor: 390.47, storey: 3.3, base: 389.42, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 393.77, colour: C.barn },
    winUpTo: 393.77,
    parts: [
      { ring: [[-7158.34, -788.75], [-7151.79, -789.54], [-7152.59, -796.19], [-7159.17, -795.58]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-7160.27, 397.53, -796.48, -7158.76, 399.43, -792.2, -7151.71, 397.63, -797.28],
        [-7158.76, 399.43, -792.2, -7152.2, 399.43, -792.99, -7151.71, 397.63, -797.28],
        [-7151.71, 397.63, -797.28, -7152.2, 399.43, -792.99, -7151.21, 399.43, -793.11],
        [-7151.21, 399.43, -793.11, -7152.2, 399.43, -792.99, -7150.67, 397.77, -788.66],
        [-7152.2, 399.43, -792.99, -7158.76, 399.43, -792.2, -7150.67, 397.77, -788.66],
        [-7150.67, 397.77, -788.66, -7158.76, 399.43, -792.2, -7159.22, 397.77, -787.63],
        [-7159.22, 397.77, -787.63, -7158.76, 399.43, -792.2, -7159.75, 399.43, -792.08],
        [-7158.76, 399.43, -792.2, -7160.27, 397.53, -796.48, -7159.75, 399.43, -792.08],
        [-7159.75, 399.43, -792.08, -7160.27, 397.53, -796.48, -7160.28, 397.53, -796.48]
      ]
    }],
    outline: [[-7158.34, -788.75], [-7151.79, -789.54], [-7152.59, -796.19], [-7159.17, -795.58]],
    doors: [
      { on: [[-7158.34, -788.75], [-7151.79, -789.54]], s: 3.3, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-7159.17, -795.58], [-7158.34, -788.75]], s: 3.44, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A hay barn above the Gassa Hüschi below Medergen (in no entry of the Swiss building register; ridge 402.9; batch 1
    // of 11/1706/1018, 55 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run
    // this round): grey weathered boards over a rubble foot and a hay door are guessed after the hay barns in the meadows
    // on the way up to Medergen (dark or silver-grey boards on rubble feet, small openings, roofs of grey slabs).
    id: 'w298107474', name: 'the hay barn above the Gassa Hüschi',
    exclude: [{ x: -7137, z: -748.6, r: 3 }],
    floor: 394.34, storey: 3.3, base: 393.29, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 397.64, colour: C.greyLogs },
    winUpTo: 397.64,
    parts: [
      { ring: [[-7132.46, -751.11], [-7140.17, -752.8], [-7141.66, -745.99], [-7133.95, -744.3]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-7141.89, 402.86, -749.6, -7140.91, 402.86, -749.38, -7140.93, 401.2, -753.99],
        [-7140.93, 401.2, -753.99, -7140.91, 402.86, -749.38, -7131.27, 401.2, -751.88],
        [-7140.91, 402.86, -749.38, -7133.21, 402.86, -747.69, -7131.27, 401.2, -751.88],
        [-7131.27, 401.2, -751.88, -7133.21, 402.86, -747.69, -7132.23, 402.86, -747.48],
        [-7132.23, 402.86, -747.48, -7133.21, 402.86, -747.69, -7133.19, 401.08, -743.11],
        [-7133.21, 402.86, -747.69, -7140.91, 402.86, -749.38, -7133.19, 401.08, -743.11],
        [-7133.19, 401.08, -743.11, -7140.91, 402.86, -749.38, -7142.85, 401.08, -745.22],
        [-7140.91, 402.86, -749.38, -7141.89, 402.86, -749.6, -7142.85, 401.08, -745.22]
      ]
    }],
    outline: [[-7132.46, -751.11], [-7140.17, -752.8], [-7141.66, -745.99], [-7133.95, -744.3]],
    doors: [
      { on: [[-7141.66, -745.99], [-7133.95, -744.3]], s: 3.95, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  }
];
lowerHouses('medergerstrasse', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

/**
 * The buildings the survey has under today's ground (the terrain model runs over them): their batches taken out, their
 * OpenStreetMap footprints given no walls (js/landmarks.js), nothing drawn
 */
export const BURIED = [
  { id: 'w1513893006', name: 'the dug-in shed at Medergerstrasse 8', exclude: [{ x: -9123.6, z: -838.8, r: 3 }] }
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
  kraftwerk: [-9420, -152.5, -245, -9435, -153, -219],
  sunnaruti: [-9140, -89, -800, -9168, -91, -825],
  sonnenruti: [-9010, -86, -1115, -9035, -95, -1150],
  tieja: [-7705, 455.5, 470, -7735, 457, 440]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
