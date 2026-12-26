// The houses of Langwies in the Schanfigg on the Arosa line (js/arosastrasse.js), grouped by street: the station of the
// Rhaetian Railway, the Gleichrichtergebäude and the houses of the Bahnhofplatz with the Chalet Sunnaschyn across the tracks;
// the farmhouses, chalets and flats of the Alte Gasse and Bahnhofstrasse 44; the chalets, the old post house and the Alte
// Säge along the Bahnhofstrasse east of the village, the barn north of it; along the Arosastrasse below the village the house
// at number 29 and its workshop, the farmhouse at Wiseltistrasse 21, the double farmhouse at 30–32 with its barn, the big
// stable at 34 and the farm at 40; the houses of the Schluochtweg (5–11) and the transformer house at the Alte Gasse's
// foot: the round's buildings (qb-a … qb-zr) by hand in one module.
// Each its surveyed volumes, its roofs and its look. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
//
// Photographs: Mapillary has no views of any of them, and the web image search could not be run this round (its helper was
// gone), so every look here is guessed after the village's style (said at each house); the shapes and heights are the
// survey's.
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
// The names on the walls (the quarter's canvas atlas, js/arosastrasse.js paints its cells): the station's board and the
// post house's word
export const ATLAS_SIZE = [1024, 256];
export const ATLAS = { langwies: [0, 0, 1024, 170], post: [0, 170, 300, 86] };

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
    // The station building of the Rhaetian Railway at Langwies on the Chur–Arosa line, Bahnhofstrasse 45 (before 1919, the
    // line opened in 1914; two storeys in the Swiss building register; ridge -228.8; batch 12 of 11/1693/1034, 123 m²),
    // between the Bahnhofplatz and its platform; the tracks pass 5 m and more off its walls on the west, left clear. No
    // photograph shows it (Mapillary has no views here, and no web image search could be run this round): a cream rendered
    // ground floor under a storey of dark timber, green shutters, a roof of dark sheet, no balcony, the door to the
    // forecourt and the station's name in white on a blue board on the wall to the tracks are guessed after the small
    // chalet stations of the line.
    id: 'w209178216', name: 'the station of Langwies',
    exclude: [{ x: -9405.8, z: -2383.7, r: 3 }],
    floor: -241.42, storey: 3.12, base: -242.47, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -238.3, colour: C.logs },
    parts: [
      { ring: [[-9405.78, -2392.26], [-9412.98, -2388.64], [-9407.53, -2377.81], [-9406.11, -2378.53], [-9404.37, -2375.06], [-9398.59, -2377.96]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9407.98, -233.13, -2376.47, -9410.37, -228.83, -2383.45, -9411.26, -228.83, -2383],
        [-9411.26, -228.83, -2383, -9410.37, -228.83, -2383.45, -9414.32, -233.15, -2389.08],
        [-9414.32, -233.15, -2389.08, -9410.37, -228.83, -2383.45, -9405.33, -233.15, -2393.6],
        [-9410.37, -228.83, -2383.45, -9403.17, -228.83, -2387.07, -9405.33, -233.15, -2393.6],
        [-9405.33, -233.15, -2393.6, -9403.17, -228.83, -2387.07, -9402.28, -228.83, -2387.52],
        [-9402.28, -228.83, -2387.52, -9403.17, -228.83, -2387.07, -9397.25, -235.42, -2377.51],
        [-9404.81, -235.42, -2373.72, -9397.25, -235.42, -2377.51, -9406.55, -233.13, -2377.18],
        [-9397.25, -235.42, -2377.51, -9403.17, -228.83, -2387.07, -9406.55, -233.13, -2377.18],
        [-9403.17, -228.83, -2387.07, -9410.37, -228.83, -2383.45, -9406.55, -233.13, -2377.18],
        [-9410.37, -228.83, -2383.45, -9407.98, -233.13, -2376.47, -9406.55, -233.13, -2377.18]
      ]
    }],
    outline: [[-9405.78, -2392.26], [-9412.98, -2388.64], [-9407.53, -2377.81], [-9406.11, -2378.53], [-9404.37, -2375.06], [-9398.59, -2377.96]],
    doors: [
      { on: [[-9398.59, -2377.96], [-9405.78, -2392.26]], s: 8, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9407.71, -2383.78, -227.93]],
    letters: [
      { on: [[-9412.98, -2388.64], [-9407.53, -2377.81]], s: 6.06, w: 4.2, y0: -238.97, y1: -238.27, o: 0.04, key: 'langwies' }
    ]
  },
  {
    // The Gleichrichtergebäude, the rectifier building of the Arosa line's power supply at Bahnhofplatz 3 by the station
    // (before 1919, three storeys in the Swiss building register; ridge -224.6; batch 17 of 11/1693/1034, 107 m²). No
    // photograph shows it (Mapillary has no views here, and no web image search could be run this round): grey-beige
    // render, green shutters and a roof of dark sheet are guessed after the line's buildings of 1914.
    id: 'w307635196', name: 'the Gleichrichtergebäude',
    exclude: [{ x: -9430, z: -2432.4, r: 3 }],
    floor: -241.4, storey: 2.7, base: -242.45, colour: C.greige, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-9423.05, -2429.95], [-9428.24, -2439.52], [-9436.9, -2434.83], [-9431.7, -2425.25]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9426.78, -224.59, -2426.79, -9427.26, -224.59, -2427.67, -9432.11, -228.1, -2423.9],
        [-9427.26, -224.59, -2427.67, -9432.45, -224.59, -2437.24, -9432.11, -228.1, -2423.9],
        [-9432.11, -228.1, -2423.9, -9432.45, -224.59, -2437.24, -9438.25, -228.1, -2435.23],
        [-9438.25, -228.1, -2435.23, -9432.45, -224.59, -2437.24, -9432.93, -224.59, -2438.12],
        [-9432.93, -224.59, -2438.12, -9432.45, -224.59, -2437.24, -9427.84, -228.1, -2440.88],
        [-9427.84, -228.1, -2440.88, -9432.45, -224.59, -2437.24, -9421.69, -228.1, -2429.55],
        [-9432.45, -224.59, -2437.24, -9427.26, -224.59, -2427.67, -9421.69, -228.1, -2429.55],
        [-9427.26, -224.59, -2427.67, -9426.78, -224.59, -2426.79, -9421.69, -228.1, -2429.55]
      ]
    }],
    outline: [[-9423.05, -2429.95], [-9428.24, -2439.52], [-9436.9, -2434.83], [-9431.7, -2425.25]],
    doors: [
      { on: [[-9423.05, -2429.95], [-9428.24, -2439.52]], s: 5.44, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house of 1946–60 at Bahnhofplatz 5 (two storeys in the Swiss building register; ridge -227.9; batch 19 of
    // 11/1693/1034, 53 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): off-white render under larch boards, brown shutters and a timber balcony to the valley are guessed after the
    // houses of the village round the Alte Gasse and the station (whitewashed ground floors under dark logs or larch
    // boards, green or brown shutters, roofs of grey slabs or dark sheet).
    id: 'w307635202', name: 'the house at Bahnhofplatz 5',
    exclude: [{ x: -9422.1, z: -2453.2, r: 3 }],
    floor: -238.66, storey: 2.91, base: -239.71, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -232.84, colour: C.larch },
    parts: [
      { ring: [[-9416.51, -2453.09], [-9419.14, -2457.89], [-9427.63, -2453.23], [-9425.01, -2448.43]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9420.45, -227.95, -2450.07, -9420.81, -227.95, -2450.73, -9425.3, -229.8, -2447.41],
        [-9420.81, -227.95, -2450.73, -9423.44, -227.95, -2455.53, -9425.3, -229.8, -2447.41],
        [-9425.3, -229.8, -2447.41, -9423.44, -227.95, -2455.53, -9428.65, -229.8, -2453.53],
        [-9428.65, -229.8, -2453.53, -9423.44, -227.95, -2455.53, -9423.8, -227.95, -2456.19],
        [-9423.8, -227.95, -2456.19, -9423.44, -227.95, -2455.53, -9418.84, -229.8, -2458.9],
        [-9423.44, -227.95, -2455.53, -9420.81, -227.95, -2450.73, -9418.84, -229.8, -2458.9],
        [-9418.84, -229.8, -2458.9, -9420.81, -227.95, -2450.73, -9415.49, -229.8, -2452.79],
        [-9420.81, -227.95, -2450.73, -9420.45, -227.95, -2450.07, -9415.49, -229.8, -2452.79]
      ]
    }],
    outline: [[-9416.51, -2453.09], [-9419.14, -2457.89], [-9427.63, -2453.23], [-9425.01, -2448.43]],
    balconies: [
      { on: [[-9425.01, -2448.43], [-9416.51, -2453.09]], s0: 0.5, s1: 9, floors: [-235.75, -232.84], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9425.01, -2448.43], [-9416.51, -2453.09]], s: 4.85, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9420.83, -2452.64, -227.05]]
  },
  {
    // A house of 1946–60 at Bahnhofplatz 7 on the slope over the Bahnhofplatz (four storeys in the Swiss building
    // register, their lowest in the slope; ridge -225.9; batches 18 and 14 of 11/1693/1034, 136 m², two volumes under two
    // roofs). No photograph shows it (Mapillary has no views here, and no web image search could be run this round): white
    // render under a top storey of larch boards, green shutters and timber balconies to the valley are guessed after the
    // houses of the village round the Alte Gasse and the station (whitewashed ground floors under dark logs or larch
    // boards, green or brown shutters, roofs of grey slabs or dark sheet).
    id: 'w307635191', name: 'the house at Bahnhofplatz 7',
    exclude: [{ x: -9411.5, z: -2434.8, r: 3 }, { x: -9412.2, z: -2439.8, r: 3 }],
    floor: -240.13, storey: 2.85, base: -241.18, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -231.58, colour: C.larch },
    parts: [
      { ring: [[-9416.23, -2430.59], [-9406.22, -2431.28], [-9406.75, -2439.02], [-9416.76, -2438.33]], roof: 0 },
      { ring: [[-9416.57, -2435.61], [-9417.1, -2443.23], [-9407.8, -2443.87], [-9407.46, -2438.97]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9411.42, -225.88, -2439.7, -9411.35, -225.88, -2438.7, -9405.82, -228.82, -2440.08],
        [-9405.82, -228.82, -2440.08, -9411.35, -225.88, -2438.7, -9405.15, -228.82, -2430.35],
        [-9411.35, -225.88, -2438.7, -9410.82, -225.88, -2430.97, -9405.15, -228.82, -2430.35],
        [-9405.15, -228.82, -2430.35, -9410.82, -225.88, -2430.97, -9410.75, -225.88, -2429.97],
        [-9410.75, -225.88, -2429.97, -9410.82, -225.88, -2430.97, -9417.16, -228.82, -2429.53],
        [-9417.16, -228.82, -2429.53, -9410.82, -225.88, -2430.97, -9417.83, -228.82, -2439.26],
        [-9410.82, -225.88, -2430.97, -9411.35, -225.88, -2438.7, -9417.83, -228.82, -2439.26],
        [-9411.35, -225.88, -2438.7, -9411.42, -225.88, -2439.7, -9417.83, -228.82, -2439.26]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-9407.46, -229, -2438.97, -9411.69, -227.38, -2443.6, -9411.35, -227.38, -2438.7],
        [-9411.35, -227.38, -2438.7, -9411.69, -227.38, -2443.6, -9416.76, -230.33, -2438.33],
        [-9416.5, -230.33, -2434.61, -9416.57, -230.33, -2435.61, -9417.5, -230.87, -2434.54],
        [-9416.57, -230.33, -2435.61, -9416.76, -230.33, -2438.33, -9417.5, -230.87, -2434.54],
        [-9417.5, -230.87, -2434.54, -9416.76, -230.33, -2438.33, -9418.16, -230.87, -2444.16],
        [-9416.76, -230.33, -2438.33, -9411.69, -227.38, -2443.6, -9418.16, -230.87, -2444.16],
        [-9418.16, -230.87, -2444.16, -9411.69, -227.38, -2443.6, -9411.76, -227.38, -2444.6],
        [-9411.76, -227.38, -2444.6, -9411.69, -227.38, -2443.6, -9406.87, -229.41, -2444.94],
        [-9411.69, -227.38, -2443.6, -9407.46, -229, -2438.97, -9406.87, -229.41, -2444.94],
        [-9407.46, -229, -2438.97, -9406.75, -229.29, -2439.02, -9406.87, -229.41, -2444.94],
        [-9406.87, -229.41, -2444.94, -9406.75, -229.29, -2439.02, -9406.21, -229.41, -2435.32],
        [-9406.21, -229.41, -2435.32, -9406.75, -229.29, -2439.02, -9406.5, -229.29, -2435.3]
      ]
    }],
    outline: [[-9416.23, -2430.59], [-9406.22, -2431.28], [-9406.75, -2439.02], [-9407.46, -2438.97], [-9407.8, -2443.87], [-9417.1, -2443.23]],
    balconies: [
      { on: [[-9416.76, -2438.33], [-9416.23, -2430.59]], s0: 0.5, s1: 7.25, floors: [-237.28, -234.43, -231.58], depth: 1.3, rail: 'timber' },
      { on: [[-9417.1, -2443.23], [-9416.57, -2435.61]], s0: 0.5, s1: 7, floors: [-237.28, -234.43], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9416.76, -2438.33], [-9416.23, -2430.59]], s: 3.88, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9410.6, -2440.83, -226.48]]
  },
  {
    // The Chalet Sunnaschyn at Palätscherstrasse 1 across the tracks from the station (1981–85, two storeys in the Swiss
    // building register; ridge -232.4; batch 16 of 11/1693/1034, 67 m²). No photograph shows it (Mapillary has no views
    // here, and no web image search could be run this round): cream render under larch boards, brown shutters and a timber
    // balcony to the valley are guessed after the houses of the village round the Alte Gasse and the station (whitewashed
    // ground floors under dark logs or larch boards, green or brown shutters, roofs of grey slabs or dark sheet).
    id: 'w307635204', name: 'the Chalet Sunnaschyn',
    exclude: [{ x: -9445.7, z: -2376.6, r: 3 }],
    floor: -243.64, storey: 3.09, base: -244.69, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -237.46, colour: C.larch },
    parts: [
      { ring: [[-9446.8, -2370.82], [-9439.83, -2376.55], [-9444.56, -2382.31], [-9451.54, -2376.58]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9449.17, -232.43, -2373.7, -9442.2, -232.43, -2379.43, -9444.43, -234.44, -2383.72],
        [-9444.43, -234.44, -2383.72, -9442.2, -232.43, -2379.43, -9441.43, -232.43, -2380.07],
        [-9441.43, -232.43, -2380.07, -9442.2, -232.43, -2379.43, -9438.42, -234.44, -2376.41],
        [-9438.42, -234.44, -2376.41, -9442.2, -232.43, -2379.43, -9446.94, -234.44, -2369.41],
        [-9442.2, -232.43, -2379.43, -9449.17, -232.43, -2373.7, -9446.94, -234.44, -2369.41],
        [-9446.94, -234.44, -2369.41, -9449.17, -232.43, -2373.7, -9449.94, -232.43, -2373.07],
        [-9449.94, -232.43, -2373.07, -9449.17, -232.43, -2373.7, -9452.94, -234.44, -2376.72],
        [-9449.17, -232.43, -2373.7, -9444.43, -234.44, -2383.72, -9452.94, -234.44, -2376.72]
      ]
    }],
    outline: [[-9446.8, -2370.82], [-9439.83, -2376.55], [-9444.56, -2382.31], [-9451.54, -2376.58]],
    balconies: [
      { on: [[-9451.54, -2376.58], [-9446.8, -2370.82]], s0: 0.5, s1: 6.75, floors: [-240.55, -237.46], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9439.83, -2376.55], [-9444.56, -2382.31]], s: 3.73, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9444.98, -2378.32, -231.53]]
  },
  {
    // A farmhouse of before 1919 at Alte Gasse 18, the uppermost of the lane (two storeys in the Swiss building register;
    // ridge -223.3; batch 1 of 11/1693/1035, 76 m²). No photograph shows it (Mapillary has no views here, and no web image
    // search could be run this round): a whitewashed rubble ground floor under dark logs, green shutters and a carved
    // balcony to the valley are guessed after the houses of the village round the Alte Gasse and the station (whitewashed
    // ground floors under dark logs or larch boards, green or brown shutters, roofs of grey slabs or dark sheet).
    id: 'w307635206', name: 'the farmhouse at Alte Gasse 18',
    exclude: [{ x: -9404.7, z: -2470, r: 3 }],
    floor: -233.34, storey: 2.86, base: -234.39, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -230.48, colour: C.logs },
    parts: [
      { ring: [[-9404.73, -2462.66], [-9399.53, -2475.04], [-9404.72, -2477.22], [-9409.92, -2464.85]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9402.1, -223.26, -2476.12, -9401.82, -223.26, -2476.8, -9405.26, -224.82, -2478.53],
        [-9405.26, -224.82, -2478.53, -9401.82, -223.26, -2476.8, -9398.22, -224.65, -2475.57],
        [-9401.82, -223.26, -2476.8, -9402.1, -223.26, -2476.12, -9398.22, -224.65, -2475.57],
        [-9398.22, -224.65, -2475.57, -9402.1, -223.26, -2476.12, -9404.19, -224.65, -2461.35],
        [-9402.1, -223.26, -2476.12, -9407.3, -223.26, -2463.75, -9404.19, -224.65, -2461.35],
        [-9407.3, -223.26, -2463.75, -9407.59, -223.26, -2463.07, -9404.19, -224.65, -2461.35],
        [-9404.19, -224.65, -2461.35, -9407.59, -223.26, -2463.07, -9411.23, -224.82, -2464.31],
        [-9407.59, -223.26, -2463.07, -9407.3, -223.26, -2463.75, -9411.23, -224.82, -2464.31],
        [-9407.3, -223.26, -2463.75, -9402.1, -223.26, -2476.12, -9411.23, -224.82, -2464.31],
        [-9402.1, -223.26, -2476.12, -9405.26, -224.82, -2478.53, -9411.23, -224.82, -2464.31]
      ]
    }],
    outline: [[-9404.73, -2462.66], [-9399.53, -2475.04], [-9404.72, -2477.22], [-9409.92, -2464.85]],
    balconies: [
      { on: [[-9404.72, -2477.22], [-9409.92, -2464.85]], s0: 0.5, s1: 12.75, floors: [-230.48, -227.62], depth: 1.1, rail: 'carved' },
      { on: [[-9409.92, -2464.85], [-9404.73, -2462.66]], s0: 0.5, s1: 5, floors: [-230.48, -227.62], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-9409.92, -2464.85], [-9404.73, -2462.66]], s: 2.82, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9404.67, -2472.34, -222.36]]
  },
  {
    // The second house of before 1919 the register gives Alte Gasse 18, below the farmhouse (two storeys in the Swiss
    // building register; ridge -220.5; batches 22 and 13 of 11/1693/1034, 68 m², its narrow end to the lane a gable of its
    // own). No photograph shows it (Mapillary has no views here, and no web image search could be run this round): a
    // whitewashed rubble ground floor under dark logs, brown shutters and a carved balcony to the valley are guessed after
    // the houses of the village round the Alte Gasse and the station (whitewashed ground floors under dark logs or larch
    // boards, green or brown shutters, roofs of grey slabs or dark sheet).
    id: 'w307635221', name: 'the house at Alte Gasse 18',
    exclude: [{ x: -9398, z: -2454.4, r: 3 }, { x: -9393.2, z: -2451.5, r: 3 }],
    floor: -232.91, storey: 2.7, base: -233.96, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -230.21, colour: C.logs },
    parts: [
      { ring: [[-9395.15, -2455.81], [-9399.62, -2457.24], [-9401.1, -2452.67], [-9396.62, -2451.23]], roof: 0 },
      { ring: [[-9397.35, -2448.99], [-9391.33, -2447.05], [-9389.14, -2453.87], [-9395.15, -2455.81]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9394.03, -222.16, -2455.44, -9393.72, -222.16, -2456.39, -9395.15, -222.67, -2455.81],
        [-9396.93, -222.67, -2450.28, -9396.62, -222.67, -2451.23, -9402.36, -225.14, -2452.03],
        [-9402.36, -225.14, -2452.03, -9396.62, -222.67, -2451.23, -9400.27, -225.14, -2458.5],
        [-9396.62, -222.67, -2451.23, -9395.15, -222.67, -2455.81, -9400.27, -225.14, -2458.5],
        [-9395.15, -222.67, -2455.81, -9393.72, -222.16, -2456.39, -9400.27, -225.14, -2458.5]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-9391.8, -220.53, -2455.78, -9392.11, -220.53, -2454.83, -9387.88, -221.92, -2454.51],
        [-9387.88, -221.92, -2454.51, -9392.11, -220.53, -2454.83, -9390.69, -221.92, -2445.79],
        [-9392.11, -220.53, -2454.83, -9394.3, -220.53, -2448.01, -9390.69, -221.92, -2445.79],
        [-9390.69, -221.92, -2445.79, -9394.3, -220.53, -2448.01, -9394.61, -220.53, -2447.06],
        [-9394.61, -220.53, -2447.06, -9394.3, -220.53, -2448.01, -9398.6, -222.11, -2448.34],
        [-9398.6, -222.11, -2448.34, -9394.3, -220.53, -2448.01, -9395.8, -222.11, -2457.06],
        [-9394.3, -220.53, -2448.01, -9392.11, -220.53, -2454.83, -9395.8, -222.11, -2457.06],
        [-9392.11, -220.53, -2454.83, -9391.8, -220.53, -2455.78, -9395.8, -222.11, -2457.06]
      ]
    }],
    outline: [[-9397.35, -2448.99], [-9391.33, -2447.05], [-9389.14, -2453.87], [-9399.62, -2457.24], [-9401.1, -2452.67], [-9396.63, -2451.23]],
    balconies: [
      { on: [[-9399.62, -2457.24], [-9401.1, -2452.67]], s0: 0.5, s1: 4.25, floors: [-230.21, -227.51], depth: 1.1, rail: 'carved' },
      { on: [[-9401.1, -2452.67], [-9396.62, -2451.23]], s0: 0.5, s1: 4, floors: [-230.21, -227.51], depth: 1.1, rail: 'carved' },
      { on: [[-9397.35, -2448.99], [-9391.33, -2447.05]], s0: 0.5, s1: 5.75, floors: [-230.21, -227.51, -224.81], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-9397.35, -2448.99], [-9391.33, -2447.05]], s: 3.16, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9393.64, -2453, -219.63]]
  },
  {
    // The Chalet Marietta at Alte Gasse 11 (1919–45, two storeys in the Swiss building register; ridge -222.2; batches 23
    // and 21 of 11/1693/1034, 109 m², its lower wing on the west under a roof of its own). No photograph shows it
    // (Mapillary has no views here, and no web image search could be run this round): white render under dark logs, green
    // shutters and a timber balcony to the valley are guessed after the houses of the village round the Alte Gasse and the
    // station (whitewashed ground floors under dark logs or larch boards, green or brown shutters, roofs of grey slabs or
    // dark sheet).
    id: 'w307635208', name: 'the Chalet Marietta',
    exclude: [{ x: -9389.3, z: -2428.7, r: 3 }, { x: -9393.2, z: -2428.2, r: 3 }],
    floor: -234.23, storey: 3.3, base: -235.28, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -227.63, colour: C.logs },
    parts: [
      { ring: [[-9391.9, -2431.95], [-9391.7, -2433.78], [-9385.9, -2433.12], [-9386.99, -2423.5], [-9389.51, -2423.79]], roof: 0 },
      { ring: [[-9389.51, -2423.78], [-9397.82, -2424.72], [-9396.93, -2432.52], [-9388.63, -2431.58]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9392.58, -226.52, -2434.88, -9388.71, -225.51, -2433.44, -9388.59, -225.51, -2434.43],
        [-9388.59, -225.51, -2434.43, -9388.71, -225.51, -2433.44, -9384.79, -226.52, -2434],
        [-9393.89, -226.52, -2423.28, -9389.91, -225.51, -2422.83, -9393.78, -226.52, -2424.27],
        [-9393.78, -226.52, -2424.27, -9389.91, -225.51, -2422.83, -9389.8, -225.51, -2423.81],
        [-9389.8, -225.51, -2423.81, -9389.91, -225.51, -2422.83, -9389.51, -225.59, -2423.78],
        [-9389.91, -225.51, -2422.83, -9386.11, -226.52, -2422.4, -9389.51, -225.59, -2423.78],
        [-9389.51, -225.59, -2423.78, -9386.11, -226.52, -2422.4, -9389.51, -225.59, -2423.79],
        [-9389.51, -225.59, -2423.79, -9386.11, -226.52, -2422.4, -9388.63, -225.59, -2431.58],
        [-9386.11, -226.52, -2422.4, -9384.79, -226.52, -2434, -9388.63, -225.59, -2431.58],
        [-9384.79, -226.52, -2434, -9388.71, -225.51, -2433.44, -9388.63, -225.59, -2431.58],
        [-9388.63, -225.59, -2431.58, -9388.71, -225.51, -2433.44, -9388.91, -225.51, -2431.61],
        [-9388.91, -225.51, -2431.61, -9388.71, -225.51, -2433.44, -9391.9, -226.27, -2431.95],
        [-9388.71, -225.51, -2433.44, -9392.58, -226.52, -2434.88, -9391.9, -226.27, -2431.95],
        [-9391.9, -226.27, -2431.95, -9392.58, -226.52, -2434.88, -9392.9, -226.52, -2432.06]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-9388.63, -224.12, -2422.68, -9393.47, -222.16, -2424.23, -9393.58, -222.16, -2423.24],
        [-9393.58, -222.16, -2423.24, -9393.47, -222.16, -2424.23, -9398.92, -224.12, -2423.84],
        [-9393.47, -222.16, -2424.23, -9392.58, -222.16, -2432.03, -9398.92, -224.12, -2423.84],
        [-9398.92, -224.12, -2423.84, -9392.58, -222.16, -2432.03, -9397.82, -224.12, -2433.63],
        [-9397.82, -224.12, -2433.63, -9392.58, -222.16, -2432.03, -9392.47, -222.16, -2433.02],
        [-9392.47, -222.16, -2433.02, -9392.58, -222.16, -2432.03, -9387.52, -224.12, -2432.46],
        [-9392.58, -222.16, -2432.03, -9393.47, -222.16, -2424.23, -9387.52, -224.12, -2432.46],
        [-9393.47, -222.16, -2424.23, -9388.63, -224.12, -2422.68, -9387.52, -224.12, -2432.46]
      ]
    }],
    outline: [[-9391.9, -2431.95], [-9396.93, -2432.52], [-9397.82, -2424.72], [-9386.99, -2423.5], [-9385.9, -2433.12], [-9391.7, -2433.78]],
    balconies: [
      { on: [[-9397.82, -2424.72], [-9389.51, -2423.78]], s0: 0.5, s1: 7.75, floors: [-230.93, -227.63], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9396.93, -2432.52], [-9397.82, -2424.72]], s: 3.93, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9389.95, -2430.47, -224.61]]
  },
  {
    // A house of 1961–70 at Alte Gasse 14 (two storeys in the Swiss building register; ridge -220.2; batch 10 of
    // 11/1693/1034, 79 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): cream render under larch boards, brown shutters and a timber balcony to the valley are guessed after the
    // houses of the village round the Alte Gasse and the station (whitewashed ground floors under dark logs or larch
    // boards, green or brown shutters, roofs of grey slabs or dark sheet).
    id: 'w307635203', name: 'the house at Alte Gasse 14',
    exclude: [{ x: -9375.6, z: -2442.5, r: 3 }],
    floor: -231.35, storey: 2.8, base: -232.4, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -225.75, colour: C.larch },
    parts: [
      { ring: [[-9370.17, -2440.44], [-9369.12, -2444.59], [-9380.12, -2447.37], [-9382.11, -2439.51], [-9374.38, -2437.55], [-9373.44, -2441.26]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9378.69, -220.23, -2437.61, -9378.45, -220.23, -2438.58, -9383.32, -222.32, -2438.79],
        [-9383.32, -222.32, -2438.79, -9378.45, -220.23, -2438.58, -9380.85, -222.32, -2448.59],
        [-9378.45, -220.23, -2438.58, -9376.46, -220.23, -2446.44, -9380.85, -222.32, -2448.59],
        [-9380.85, -222.32, -2448.59, -9376.46, -220.23, -2446.44, -9376.22, -220.23, -2447.41],
        [-9376.22, -220.23, -2447.41, -9376.46, -220.23, -2446.44, -9367.91, -222.89, -2445.31],
        [-9369.45, -222.89, -2439.22, -9367.91, -222.89, -2445.31, -9372.72, -221.84, -2440.05],
        [-9367.91, -222.89, -2445.31, -9376.46, -220.23, -2446.44, -9372.72, -221.84, -2440.05],
        [-9376.46, -220.23, -2446.44, -9378.45, -220.23, -2438.58, -9372.72, -221.84, -2440.05],
        [-9372.72, -221.84, -2440.05, -9378.45, -220.23, -2438.58, -9373.66, -221.84, -2436.34],
        [-9378.45, -220.23, -2438.58, -9378.69, -220.23, -2437.61, -9373.66, -221.84, -2436.34]
      ]
    }],
    outline: [[-9370.17, -2440.44], [-9369.12, -2444.59], [-9380.12, -2447.37], [-9382.11, -2439.51], [-9374.38, -2437.55], [-9373.44, -2441.26]],
    balconies: [
      { on: [[-9382.11, -2439.51], [-9374.38, -2437.55]], s0: 0.5, s1: 7.25, floors: [-228.55, -225.75], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9382.11, -2439.51], [-9374.38, -2437.55]], s: 3.99, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9376.95, -2440.82, -219.33]]
  },
  {
    // A house of 1971–80 at Alte Gasse 12 (three storeys in the Swiss building register; ridge -218.7; batch 3 of
    // 11/1693/1034, 119 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run
    // this round): off-white render under a top storey of larch boards, brown shutters and timber balconies to the valley
    // are guessed after the houses of the village round the Alte Gasse and the station (whitewashed ground floors under
    // dark logs or larch boards, green or brown shutters, roofs of grey slabs or dark sheet).
    id: 'w307635195', name: 'the house at Alte Gasse 12',
    exclude: [{ x: -9364, z: -2431.1, r: 3 }],
    floor: -231.2, storey: 3.3, base: -232.25, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -224.6, colour: C.larch },
    parts: [
      { ring: [[-9362.55, -2423.43], [-9356.23, -2430.78], [-9365.52, -2438.76], [-9371.84, -2431.41]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9367.67, -218.65, -2427.17, -9367.35, -218.65, -2427.55, -9372.54, -221.02, -2431.36],
        [-9372.54, -221.02, -2431.36, -9367.35, -218.65, -2427.55, -9365.57, -221.02, -2439.47],
        [-9367.35, -218.65, -2427.55, -9361.02, -218.65, -2434.9, -9365.57, -221.02, -2439.47],
        [-9365.57, -221.02, -2439.47, -9361.02, -218.65, -2434.9, -9360.7, -218.65, -2435.28],
        [-9360.7, -218.65, -2435.28, -9361.02, -218.65, -2434.9, -9355.53, -220.19, -2430.84],
        [-9361.02, -218.65, -2434.9, -9367.35, -218.65, -2427.55, -9355.53, -220.19, -2430.84],
        [-9355.53, -220.19, -2430.84, -9367.35, -218.65, -2427.55, -9362.5, -220.19, -2422.72],
        [-9367.35, -218.65, -2427.55, -9367.67, -218.65, -2427.17, -9362.5, -220.19, -2422.72]
      ]
    }],
    outline: [[-9362.55, -2423.43], [-9356.23, -2430.78], [-9365.52, -2438.76], [-9371.84, -2431.41]],
    balconies: [
      { on: [[-9371.84, -2431.41], [-9362.55, -2423.43]], s0: 0.5, s1: 11.5, floors: [-227.9, -224.6], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9371.84, -2431.41], [-9362.55, -2423.43]], s: 6.12, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9364.55, -2429.42, -217.75]]
  },
  {
    // A block of holiday flats of 1971–80 at Alte Gasse 5 over the Bahnhofstrasse (five storeys in the Swiss building
    // register, two of them in its roof; ridge -218.0; batch 7 of 11/1693/1034, 175 m², its two small wings on the north
    // under the same roof). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): cream render under a top storey of larch boards, brown shutters and timber balconies to the valley are
    // guessed after the houses of the village round the Alte Gasse and the station (whitewashed ground floors under dark
    // logs or larch boards, green or brown shutters, roofs of grey slabs or dark sheet).
    id: 'w307635205', name: 'the house at Alte Gasse 5',
    exclude: [{ x: -9344.9, z: -2382.3, r: 3 }],
    floor: -231.7, storey: 2.82, base: -232.75, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -223.24, colour: C.larch },
    parts: [
      { ring: [[-9348.45, -2389.8], [-9352.75, -2381.35], [-9340.7, -2375.25], [-9336.4, -2383.7]], roof: 0 },
      { ring: [[-9348.37, -2381.63], [-9352.81, -2383.85], [-9350.67, -2388.13], [-9346.22, -2385.91]], roof: 1 },
      { ring: [[-9341.21, -2383.4], [-9336.92, -2381.25], [-9339.06, -2376.97], [-9343.35, -2379.11]], roof: 2 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9352.81, -218.82, -2383.85, -9348.37, -218.82, -2381.63, -9351.81, -217.99, -2385.85],
        [-9350.67, -218.82, -2388.13, -9351.81, -217.99, -2385.85, -9346.22, -218.82, -2385.91],
        [-9342.58, -217.99, -2386.83, -9346.22, -218.82, -2385.91, -9344.82, -217.99, -2382.35],
        [-9346.22, -218.82, -2385.91, -9351.81, -217.99, -2385.85, -9344.82, -217.99, -2382.35],
        [-9351.81, -217.99, -2385.85, -9348.37, -218.82, -2381.63, -9344.82, -217.99, -2382.35],
        [-9344.82, -217.99, -2382.35, -9348.37, -218.82, -2381.63, -9346.82, -217.99, -2378.35],
        [-9346.82, -217.99, -2378.35, -9348.37, -218.82, -2381.63, -9347.64, -217.99, -2376.71],
        [-9347.64, -217.99, -2376.71, -9348.37, -218.82, -2381.63, -9355.18, -220.45, -2380.48],
        [-9348.37, -218.82, -2381.63, -9352.81, -220.27, -2383.85, -9355.18, -220.45, -2380.48],
        [-9352.81, -220.27, -2383.85, -9350.67, -220.27, -2388.13, -9355.18, -220.45, -2380.48],
        [-9355.18, -220.45, -2380.48, -9350.67, -220.27, -2388.13, -9349.48, -220.42, -2391.63],
        [-9350.67, -220.27, -2388.13, -9346.22, -218.82, -2385.91, -9349.48, -220.42, -2391.63],
        [-9349.48, -220.42, -2391.63, -9346.22, -218.82, -2385.91, -9342.04, -217.99, -2387.9],
        [-9346.22, -218.82, -2385.91, -9342.58, -217.99, -2386.83, -9342.04, -217.99, -2387.9],
        [-9334.64, -220.48, -2384.19, -9342.04, -217.99, -2387.9, -9341.21, -218.82, -2383.4],
        [-9342.04, -217.99, -2387.9, -9342.58, -217.99, -2386.83, -9341.21, -218.82, -2383.4],
        [-9342.58, -217.99, -2386.83, -9344.82, -217.99, -2382.35, -9341.21, -218.82, -2383.4],
        [-9336.92, -218.82, -2381.25, -9341.21, -218.82, -2383.4, -9338.06, -217.99, -2378.97],
        [-9341.21, -218.82, -2383.4, -9344.82, -217.99, -2382.35, -9338.06, -217.99, -2378.97],
        [-9339.06, -218.82, -2376.96, -9338.06, -217.99, -2378.97, -9343.35, -218.82, -2379.11],
        [-9338.06, -217.99, -2378.97, -9344.82, -217.99, -2382.35, -9343.35, -218.82, -2379.11],
        [-9344.82, -217.99, -2382.35, -9346.82, -217.99, -2378.35, -9343.35, -218.82, -2379.11],
        [-9346.82, -217.99, -2378.35, -9347.64, -217.99, -2376.71, -9343.35, -218.82, -2379.11],
        [-9347.64, -217.99, -2376.71, -9340.24, -220.48, -2373.01, -9343.35, -218.82, -2379.11],
        [-9343.35, -218.82, -2379.11, -9340.24, -220.48, -2373.01, -9339.06, -220.27, -2376.96],
        [-9340.24, -220.48, -2373.01, -9334.64, -220.48, -2384.19, -9339.06, -220.27, -2376.96],
        [-9339.06, -220.27, -2376.96, -9334.64, -220.48, -2384.19, -9336.92, -220.27, -2381.25],
        [-9334.64, -220.48, -2384.19, -9341.21, -218.82, -2383.4, -9336.92, -220.27, -2381.25]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-9352.81, -218.82, -2383.85, -9348.37, -218.82, -2381.63, -9351.81, -217.99, -2385.85],
        [-9350.67, -218.82, -2388.13, -9351.81, -217.99, -2385.85, -9346.22, -218.82, -2385.91],
        [-9342.58, -217.99, -2386.83, -9346.22, -218.82, -2385.91, -9344.82, -217.99, -2382.35],
        [-9346.22, -218.82, -2385.91, -9351.81, -217.99, -2385.85, -9344.82, -217.99, -2382.35],
        [-9351.81, -217.99, -2385.85, -9348.37, -218.82, -2381.63, -9344.82, -217.99, -2382.35],
        [-9344.82, -217.99, -2382.35, -9348.37, -218.82, -2381.63, -9346.82, -217.99, -2378.35],
        [-9346.82, -217.99, -2378.35, -9348.37, -218.82, -2381.63, -9347.64, -217.99, -2376.71],
        [-9347.64, -217.99, -2376.71, -9348.37, -218.82, -2381.63, -9355.18, -220.45, -2380.48],
        [-9348.37, -218.82, -2381.63, -9352.81, -220.27, -2383.85, -9355.18, -220.45, -2380.48],
        [-9352.81, -220.27, -2383.85, -9350.67, -220.27, -2388.13, -9355.18, -220.45, -2380.48],
        [-9355.18, -220.45, -2380.48, -9350.67, -220.27, -2388.13, -9349.48, -220.42, -2391.63],
        [-9350.67, -220.27, -2388.13, -9346.22, -218.82, -2385.91, -9349.48, -220.42, -2391.63],
        [-9349.48, -220.42, -2391.63, -9346.22, -218.82, -2385.91, -9342.04, -217.99, -2387.9],
        [-9346.22, -218.82, -2385.91, -9342.58, -217.99, -2386.83, -9342.04, -217.99, -2387.9],
        [-9334.64, -220.48, -2384.19, -9342.04, -217.99, -2387.9, -9341.21, -218.82, -2383.4],
        [-9342.04, -217.99, -2387.9, -9342.58, -217.99, -2386.83, -9341.21, -218.82, -2383.4],
        [-9342.58, -217.99, -2386.83, -9344.82, -217.99, -2382.35, -9341.21, -218.82, -2383.4],
        [-9336.92, -218.82, -2381.25, -9341.21, -218.82, -2383.4, -9338.06, -217.99, -2378.97],
        [-9341.21, -218.82, -2383.4, -9344.82, -217.99, -2382.35, -9338.06, -217.99, -2378.97],
        [-9339.06, -218.82, -2376.96, -9338.06, -217.99, -2378.97, -9343.35, -218.82, -2379.11],
        [-9338.06, -217.99, -2378.97, -9344.82, -217.99, -2382.35, -9343.35, -218.82, -2379.11],
        [-9344.82, -217.99, -2382.35, -9346.82, -217.99, -2378.35, -9343.35, -218.82, -2379.11],
        [-9346.82, -217.99, -2378.35, -9347.64, -217.99, -2376.71, -9343.35, -218.82, -2379.11],
        [-9347.64, -217.99, -2376.71, -9340.24, -220.48, -2373.01, -9343.35, -218.82, -2379.11],
        [-9343.35, -218.82, -2379.11, -9340.24, -220.48, -2373.01, -9339.06, -220.27, -2376.96],
        [-9340.24, -220.48, -2373.01, -9334.64, -220.48, -2384.19, -9339.06, -220.27, -2376.96],
        [-9339.06, -220.27, -2376.96, -9334.64, -220.48, -2384.19, -9336.92, -220.27, -2381.25],
        [-9334.64, -220.48, -2384.19, -9341.21, -218.82, -2383.4, -9336.92, -220.27, -2381.25]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-9352.81, -218.82, -2383.85, -9348.37, -218.82, -2381.63, -9351.81, -217.99, -2385.85],
        [-9350.67, -218.82, -2388.13, -9351.81, -217.99, -2385.85, -9346.22, -218.82, -2385.91],
        [-9342.58, -217.99, -2386.83, -9346.22, -218.82, -2385.91, -9344.82, -217.99, -2382.35],
        [-9346.22, -218.82, -2385.91, -9351.81, -217.99, -2385.85, -9344.82, -217.99, -2382.35],
        [-9351.81, -217.99, -2385.85, -9348.37, -218.82, -2381.63, -9344.82, -217.99, -2382.35],
        [-9344.82, -217.99, -2382.35, -9348.37, -218.82, -2381.63, -9346.82, -217.99, -2378.35],
        [-9346.82, -217.99, -2378.35, -9348.37, -218.82, -2381.63, -9347.64, -217.99, -2376.71],
        [-9347.64, -217.99, -2376.71, -9348.37, -218.82, -2381.63, -9355.18, -220.45, -2380.48],
        [-9348.37, -218.82, -2381.63, -9352.81, -220.27, -2383.85, -9355.18, -220.45, -2380.48],
        [-9352.81, -220.27, -2383.85, -9350.67, -220.27, -2388.13, -9355.18, -220.45, -2380.48],
        [-9355.18, -220.45, -2380.48, -9350.67, -220.27, -2388.13, -9349.48, -220.42, -2391.63],
        [-9350.67, -220.27, -2388.13, -9346.22, -218.82, -2385.91, -9349.48, -220.42, -2391.63],
        [-9349.48, -220.42, -2391.63, -9346.22, -218.82, -2385.91, -9342.04, -217.99, -2387.9],
        [-9346.22, -218.82, -2385.91, -9342.58, -217.99, -2386.83, -9342.04, -217.99, -2387.9],
        [-9334.64, -220.48, -2384.19, -9342.04, -217.99, -2387.9, -9341.21, -218.82, -2383.4],
        [-9342.04, -217.99, -2387.9, -9342.58, -217.99, -2386.83, -9341.21, -218.82, -2383.4],
        [-9342.58, -217.99, -2386.83, -9344.82, -217.99, -2382.35, -9341.21, -218.82, -2383.4],
        [-9336.92, -218.82, -2381.25, -9341.21, -218.82, -2383.4, -9338.06, -217.99, -2378.97],
        [-9341.21, -218.82, -2383.4, -9344.82, -217.99, -2382.35, -9338.06, -217.99, -2378.97],
        [-9339.06, -218.82, -2376.96, -9338.06, -217.99, -2378.97, -9343.35, -218.82, -2379.11],
        [-9338.06, -217.99, -2378.97, -9344.82, -217.99, -2382.35, -9343.35, -218.82, -2379.11],
        [-9344.82, -217.99, -2382.35, -9346.82, -217.99, -2378.35, -9343.35, -218.82, -2379.11],
        [-9346.82, -217.99, -2378.35, -9347.64, -217.99, -2376.71, -9343.35, -218.82, -2379.11],
        [-9347.64, -217.99, -2376.71, -9340.24, -220.48, -2373.01, -9343.35, -218.82, -2379.11],
        [-9343.35, -218.82, -2379.11, -9340.24, -220.48, -2373.01, -9339.06, -220.27, -2376.96],
        [-9340.24, -220.48, -2373.01, -9334.64, -220.48, -2384.19, -9339.06, -220.27, -2376.96],
        [-9339.06, -220.27, -2376.96, -9334.64, -220.48, -2384.19, -9336.92, -220.27, -2381.25],
        [-9334.64, -220.48, -2384.19, -9341.21, -218.82, -2383.4, -9336.92, -220.27, -2381.25]
      ]
    }],
    outline: [[-9348.45, -2389.8], [-9349.58, -2387.58], [-9350.67, -2388.13], [-9352.81, -2383.85], [-9351.75, -2383.32], [-9352.75, -2381.35], [-9340.7, -2375.25], [-9339.67, -2377.27], [-9339.06, -2376.97], [-9336.92, -2381.25], [-9337.5, -2381.54], [-9336.4, -2383.7]],
    balconies: [
      { on: [[-9352.75, -2381.35], [-9340.7, -2375.25]], s0: 0.5, s1: 13, floors: [-228.88, -226.06, -223.24], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9336.4, -2383.7], [-9348.45, -2389.8]], s: 6.75, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9347.4, -2382.64, -217.09]]
  },
  {
    // The Müllershaus at Alte Gasse 4 (1919–45, two storeys in the Swiss building register; ridge -211.4; batches 9 and 4
    // of 11/1693/1034, 55 m², the narrow part on its north under a roof of its own). No photograph shows it (Mapillary has
    // no views here, and no web image search could be run this round): white render under dark logs, green shutters and a
    // timber balcony to the valley are guessed after the houses of the village round the Alte Gasse and the station
    // (whitewashed ground floors under dark logs or larch boards, green or brown shutters, roofs of grey slabs or dark
    // sheet).
    id: 'w307635217', name: 'the Müllershaus',
    exclude: [{ x: -9304.1, z: -2392.2, r: 3 }, { x: -9304, z: -2396.3, r: 3 }],
    floor: -225.88, storey: 3.3, base: -226.93, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -219.28, colour: C.logs },
    parts: [
      { ring: [[-9307.49, -2389.4], [-9306.88, -2395.58], [-9300.71, -2394.97], [-9301.33, -2388.79]], roof: 0 },
      { ring: [[-9300.64, -2397.51], [-9300.9, -2394.98], [-9306.88, -2395.58], [-9307.01, -2394.21], [-9307.33, -2394.24], [-9306.95, -2398.14]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9304.95, -213.72, -2388.14, -9304.86, -213.72, -2389.14, -9308.59, -215.26, -2388.51],
        [-9308.59, -215.26, -2388.51, -9304.86, -213.72, -2389.14, -9307.77, -215.26, -2396.68],
        [-9304.86, -213.72, -2389.14, -9304.24, -213.72, -2395.32, -9307.77, -215.26, -2396.68],
        [-9307.77, -215.26, -2396.68, -9304.24, -213.72, -2395.32, -9304.14, -213.72, -2396.31],
        [-9304.14, -213.72, -2396.31, -9304.24, -213.72, -2395.32, -9299.62, -215.97, -2395.86],
        [-9304.24, -213.72, -2395.32, -9304.86, -213.72, -2389.14, -9299.62, -215.97, -2395.86],
        [-9299.62, -215.97, -2395.86, -9304.86, -213.72, -2389.14, -9300.44, -215.97, -2387.69],
        [-9304.86, -213.72, -2389.14, -9304.95, -213.72, -2388.14, -9300.44, -215.97, -2387.69]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-9300.9, -211.51, -2394.98, -9300.64, -211.65, -2397.51, -9301.39, -211.51, -2395.03],
        [-9300.64, -211.65, -2397.51, -9306.95, -211.65, -2398.14, -9301.39, -211.51, -2395.03],
        [-9301.39, -211.51, -2395.03, -9306.95, -211.65, -2398.14, -9306.7, -211.51, -2395.56],
        [-9306.7, -211.51, -2395.56, -9306.95, -211.65, -2398.14, -9306.88, -211.51, -2395.58],
        [-9307.01, -211.43, -2394.21, -9306.88, -211.51, -2395.58, -9307.33, -211.43, -2394.24],
        [-9306.88, -211.51, -2395.58, -9306.95, -211.65, -2398.14, -9307.33, -211.43, -2394.24]
      ]
    }],
    outline: [[-9301.33, -2388.79], [-9300.71, -2394.97], [-9300.9, -2394.99], [-9300.64, -2397.51], [-9306.95, -2398.14], [-9307.33, -2394.24], [-9307.02, -2394.21], [-9307.49, -2389.4]],
    balconies: [
      { on: [[-9307.49, -2389.4], [-9301.33, -2388.79]], s0: 0.5, s1: 5.5, floors: [-222.58, -219.28], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9307.49, -2389.4], [-9301.33, -2388.79]], s: 3.1, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9303.77, -2390.91, -212.82]]
  },
  {
    // The double house of 1991–95 at Bahnhofstrasse 44 and 44a (three storeys each in the Swiss building register; ridge
    // -222.7; batch 8 of 11/1693/1034, 137 m², one volume under one roof that OpenStreetMap draws as two). No photograph
    // shows it (Mapillary has no views here, and no web image search could be run this round): white render under a top
    // storey of larch boards, brown shutters and timber balconies to the valley are guessed after the houses of the
    // village round the Alte Gasse and the station (whitewashed ground floors under dark logs or larch boards, green or
    // brown shutters, roofs of grey slabs or dark sheet).
    id: 'w307635220', name: 'the house at Bahnhofstrasse 44',
    exclude: [{ x: -9366.2, z: -2396.2, r: 3 }],
    floor: -235.16, storey: 3.12, base: -236.21, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1513978081'],
    timber: { from: -228.92, colour: C.larch },
    parts: [
      { ring: [[-9365.32, -2387.4], [-9358.15, -2394.36], [-9368.31, -2404.84], [-9371.52, -2401.74], [-9370.33, -2400.52], [-9374.31, -2396.66]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9361.92, -222.7, -2399.68, -9362.64, -222.7, -2398.99, -9356.73, -225.07, -2394.34],
        [-9356.73, -225.07, -2394.34, -9362.64, -222.7, -2398.99, -9365.35, -225.07, -2385.99],
        [-9362.64, -222.7, -2398.99, -9369.81, -222.7, -2392.03, -9365.35, -225.07, -2385.99],
        [-9365.35, -225.07, -2385.99, -9369.81, -222.7, -2392.03, -9370.53, -222.7, -2391.33],
        [-9370.53, -222.7, -2391.33, -9369.81, -222.7, -2392.03, -9375.72, -225.21, -2396.69],
        [-9375.72, -225.21, -2396.69, -9369.81, -222.7, -2392.03, -9371.75, -225.21, -2400.54],
        [-9369.81, -222.7, -2392.03, -9362.64, -222.7, -2398.99, -9371.75, -225.21, -2400.54],
        [-9372.93, -225.78, -2401.76, -9371.75, -225.21, -2400.54, -9368.29, -225.78, -2406.26],
        [-9371.75, -225.21, -2400.54, -9362.64, -222.7, -2398.99, -9368.29, -225.78, -2406.26],
        [-9362.64, -222.7, -2398.99, -9361.92, -222.7, -2399.68, -9368.29, -225.78, -2406.26]
      ]
    }],
    outline: [[-9365.32, -2387.4], [-9358.15, -2394.36], [-9368.31, -2404.84], [-9371.52, -2401.74], [-9370.33, -2400.52], [-9374.31, -2396.66]],
    balconies: [
      { on: [[-9374.31, -2396.66], [-9365.32, -2387.4]], s0: 0.5, s1: 12.25, floors: [-232.04, -228.92], depth: 1.3, rail: 'timber' },
      { on: [[-9374.31, -2396.66], [-9365.32, -2387.4]], s0: 4.75, s1: 8.25, floors: [-225.8], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9358.15, -2394.36], [-9368.31, -2404.84]], s: 7.3, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9365.56, -2397.4, -221.8]]
  },
  {
    // The double house of 1971–80 at Bahnhofstrasse 31 and 33 (three storeys each in the Swiss building register; ridge
    // -208.3; batch 8 of 11/1694/1034, 133 m², one volume under one roof that OpenStreetMap draws as two). No photograph
    // shows it (Mapillary has no views here, and no web image search could be run this round): white render under a top
    // storey of larch boards, brown shutters and timber balconies to the valley are guessed after the chalets of the
    // Bahnhofstrasse east of the village (render under larch boards, brown shutters, timber balconies to the valley).
    id: 'w1513978083', name: 'the houses at Bahnhofstrasse 31 and 33',
    exclude: [{ x: -9253, z: -2387.4, r: 3 }],
    floor: -220.34, storey: 3.1, base: -221.39, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w214121733'],
    timber: { from: -214.14, colour: C.larch },
    parts: [
      { ring: [[-9249.58, -2379.88], [-9244.91, -2388.93], [-9256.47, -2394.91], [-9261.15, -2385.86]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9255.78, -208.32, -2381.96, -9255.32, -208.32, -2382.85, -9262.5, -211.05, -2385.43],
        [-9255.32, -208.32, -2382.85, -9250.64, -208.32, -2391.9, -9262.5, -211.05, -2385.43],
        [-9262.5, -211.05, -2385.43, -9250.64, -208.32, -2391.9, -9256.9, -211.05, -2396.26],
        [-9256.9, -211.05, -2396.26, -9250.64, -208.32, -2391.9, -9250.19, -208.32, -2392.79],
        [-9250.19, -208.32, -2392.79, -9250.64, -208.32, -2391.9, -9243.56, -211.05, -2389.36],
        [-9250.64, -208.32, -2391.9, -9255.32, -208.32, -2382.85, -9243.56, -211.05, -2389.36],
        [-9243.56, -211.05, -2389.36, -9255.32, -208.32, -2382.85, -9249.15, -211.05, -2378.54],
        [-9255.32, -208.32, -2382.85, -9255.78, -208.32, -2381.96, -9249.15, -211.05, -2378.54]
      ]
    }],
    outline: [[-9249.58, -2379.88], [-9244.91, -2388.93], [-9256.47, -2394.91], [-9261.15, -2385.86]],
    balconies: [
      { on: [[-9261.15, -2385.86], [-9249.58, -2379.88]], s0: 0.5, s1: 12.5, floors: [-217.24, -214.14], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9261.15, -2385.86], [-9249.58, -2379.88]], s: 6.51, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9253.02, -2385.34, -207.42]]
  },
  {
    // A house of 1971–80 at Bahnhofstrasse 27 (two storeys in the Swiss building register; ridge -206.0; batch 18 of
    // 11/1694/1034, 78 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): cream render under larch boards, brown shutters and a timber balcony to the valley are guessed after the
    // chalets of the Bahnhofstrasse east of the village (render under larch boards, brown shutters, timber balconies to
    // the valley).
    id: 'w214121752', name: 'the house at Bahnhofstrasse 27',
    exclude: [{ x: -9234.9, z: -2400.7, r: 3 }],
    floor: -215.65, storey: 2.65, base: -216.7, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -210.35, colour: C.larch },
    parts: [
      { ring: [[-9232.87, -2394.78], [-9229.03, -2402.65], [-9236.99, -2406.52], [-9240.83, -2398.65]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9237.32, -205.97, -2395.83, -9236.89, -205.97, -2396.74, -9242.16, -207.75, -2398.19],
        [-9242.16, -207.75, -2398.19, -9236.89, -205.97, -2396.74, -9237.45, -207.75, -2407.86],
        [-9236.89, -205.97, -2396.74, -9233.05, -205.97, -2404.61, -9237.45, -207.75, -2407.86],
        [-9237.45, -207.75, -2407.86, -9233.05, -205.97, -2404.61, -9232.61, -205.97, -2405.51],
        [-9232.61, -205.97, -2405.51, -9233.05, -205.97, -2404.61, -9227.7, -207.51, -2403.11],
        [-9227.7, -207.51, -2403.11, -9233.05, -205.97, -2404.61, -9232.41, -207.51, -2393.44],
        [-9233.05, -205.97, -2404.61, -9236.89, -205.97, -2396.74, -9232.41, -207.51, -2393.44],
        [-9236.89, -205.97, -2396.74, -9237.32, -205.97, -2395.83, -9232.41, -207.51, -2393.44]
      ]
    }],
    outline: [[-9232.87, -2394.78], [-9229.03, -2402.65], [-9236.99, -2406.52], [-9240.83, -2398.65]],
    balconies: [
      { on: [[-9240.83, -2398.65], [-9232.87, -2394.78]], s0: 0.5, s1: 8.25, floors: [-213, -210.35], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9232.87, -2394.78], [-9229.03, -2402.65]], s: 4.38, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9234.86, -2398.82, -205.07]]
  },
  {
    // A house of 1971–80 at Bahnhofstrasse 25 (three storeys in the Swiss building register; ridge -203.8; batch 4 of
    // 11/1694/1034, 95 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): off-white render under a top storey of larch boards, brown shutters and timber balconies to the valley are
    // guessed after the chalets of the Bahnhofstrasse east of the village (render under larch boards, brown shutters,
    // timber balconies to the valley).
    id: 'w214121748', name: 'the house at Bahnhofstrasse 25',
    exclude: [{ x: -9235.1, z: -2422.6, r: 3 }],
    floor: -214.17, storey: 2.65, base: -215.22, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -208.87, colour: C.larch },
    parts: [
      { ring: [[-9242.82, -2422.5], [-9238.23, -2428.78], [-9227.44, -2420.9], [-9230.08, -2417.29], [-9232.26, -2418.88], [-9234.21, -2416.22]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9244.21, -205.47, -2422.29, -9239.19, -203.81, -2419.86, -9238.45, -205.47, -2430.18],
        [-9239.19, -203.81, -2419.86, -9234.61, -203.81, -2426.13, -9238.45, -205.47, -2430.18],
        [-9238.45, -205.47, -2430.18, -9234.61, -203.81, -2426.13, -9234.02, -203.81, -2426.94],
        [-9234.02, -203.81, -2426.94, -9234.61, -203.81, -2426.13, -9226.05, -206.66, -2421.12],
        [-9229.86, -206.66, -2415.89, -9226.05, -206.66, -2421.12, -9232.05, -205.88, -2417.48],
        [-9226.05, -206.66, -2421.12, -9234.61, -203.81, -2426.13, -9232.05, -205.88, -2417.48],
        [-9234.61, -203.81, -2426.13, -9239.19, -203.81, -2419.86, -9232.05, -205.88, -2417.48],
        [-9232.05, -205.88, -2417.48, -9239.19, -203.81, -2419.86, -9233.99, -205.88, -2414.82],
        [-9233.99, -205.88, -2414.82, -9239.19, -203.81, -2419.86, -9239.78, -203.81, -2419.05],
        [-9239.19, -203.81, -2419.86, -9244.21, -205.47, -2422.29, -9239.78, -203.81, -2419.05]
      ]
    }],
    outline: [[-9242.82, -2422.5], [-9238.23, -2428.78], [-9227.44, -2420.9], [-9230.08, -2417.29], [-9232.26, -2418.88], [-9234.21, -2416.22]],
    balconies: [
      { on: [[-9242.82, -2422.5], [-9234.21, -2416.22]], s0: 0.5, s1: 10, floors: [-211.52, -208.87], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9238.23, -2428.78], [-9242.82, -2422.5]], s: 3.89, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9236.76, -2424.71, -202.91]]
  },
  {
    // A house of 1961–70 at Bahnhofstrasse 23 (two storeys in the Swiss building register; ridge -203.4; batch 10 of
    // 11/1694/1034, 88 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): white render under larch boards, green shutters and a timber balcony to the valley are guessed after the
    // chalets of the Bahnhofstrasse east of the village (render under larch boards, brown shutters, timber balconies to
    // the valley).
    id: 'w214121743', name: 'the house at Bahnhofstrasse 23',
    exclude: [{ x: -9220.2, z: -2411.7, r: 3 }],
    floor: -213.43, storey: 2.68, base: -214.48, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -208.07, colour: C.larch },
    parts: [
      { ring: [[-9218.79, -2405.13], [-9213.5, -2411.7], [-9221.63, -2418.26], [-9226.93, -2411.69]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9217.09, -203.44, -2415.88, -9217.72, -203.44, -2415.1, -9212.09, -205.34, -2411.85],
        [-9217.72, -203.44, -2415.1, -9223.02, -203.44, -2408.54, -9212.09, -205.34, -2411.85],
        [-9212.09, -205.34, -2411.85, -9223.02, -203.44, -2408.54, -9218.64, -205.34, -2403.72],
        [-9218.64, -205.34, -2403.72, -9223.02, -203.44, -2408.54, -9223.65, -203.44, -2407.76],
        [-9223.65, -203.44, -2407.76, -9223.02, -203.44, -2408.54, -9228.33, -205.22, -2411.54],
        [-9228.33, -205.22, -2411.54, -9223.02, -203.44, -2408.54, -9221.78, -205.22, -2419.66],
        [-9223.02, -203.44, -2408.54, -9217.72, -203.44, -2415.1, -9221.78, -205.22, -2419.66],
        [-9217.72, -203.44, -2415.1, -9217.09, -203.44, -2415.88, -9221.78, -205.22, -2419.66]
      ]
    }],
    outline: [[-9218.79, -2405.13], [-9213.5, -2411.7], [-9221.63, -2418.26], [-9226.93, -2411.69]],
    balconies: [
      { on: [[-9226.93, -2411.69], [-9218.79, -2405.13]], s0: 0.5, s1: 9.75, floors: [-210.75, -208.07], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9218.79, -2405.13], [-9213.5, -2411.7]], s: 4.22, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9220.09, -2413.6, -202.54]]
  },
  {
    // The Stöckli at Bahnhofstrasse 21 (1971–80, two storeys in the Swiss building register; ridge -200.5; batch 11 of
    // 11/1694/1034, 75 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): cream render under dark logs, brown shutters and a timber balcony to the valley are guessed after the
    // chalets of the Bahnhofstrasse east of the village (render under larch boards, brown shutters, timber balconies to
    // the valley).
    id: 'w214121737', name: 'the Stöckli',
    exclude: [{ x: -9201.6, z: -2424.5, r: 3 }],
    floor: -211.03, storey: 2.67, base: -212.08, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -205.69, colour: C.logs },
    parts: [
      { ring: [[-9198.65, -2418.86], [-9195.1, -2423.65], [-9203.76, -2430.08], [-9208.16, -2424.14], [-9202.06, -2419.62], [-9201.22, -2420.76]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9200.19, -200.48, -2428.67, -9200.78, -200.48, -2427.87, -9193.7, -202.97, -2423.86],
        [-9198.45, -202.97, -2417.46, -9193.7, -202.97, -2423.86, -9201.01, -201.98, -2419.36],
        [-9193.7, -202.97, -2423.86, -9200.78, -200.48, -2427.87, -9201.01, -201.98, -2419.36],
        [-9200.78, -200.48, -2427.87, -9205.19, -200.48, -2421.93, -9201.01, -201.98, -2419.36],
        [-9201.01, -201.98, -2419.36, -9205.19, -200.48, -2421.93, -9201.86, -201.98, -2418.22],
        [-9201.86, -201.98, -2418.22, -9205.19, -200.48, -2421.93, -9205.78, -200.48, -2421.13],
        [-9205.78, -200.48, -2421.13, -9205.19, -200.48, -2421.93, -9209.56, -202.02, -2423.93],
        [-9209.56, -202.02, -2423.93, -9205.19, -200.48, -2421.93, -9203.97, -202.02, -2431.48],
        [-9205.19, -200.48, -2421.93, -9200.78, -200.48, -2427.87, -9203.97, -202.02, -2431.48],
        [-9200.78, -200.48, -2427.87, -9200.19, -200.48, -2428.67, -9203.97, -202.02, -2431.48]
      ]
    }],
    outline: [[-9198.65, -2418.86], [-9195.1, -2423.65], [-9203.76, -2430.08], [-9208.16, -2424.14], [-9202.06, -2419.62], [-9201.22, -2420.76]],
    balconies: [
      { on: [[-9208.16, -2424.14], [-9202.06, -2419.62]], s0: 0.5, s1: 7, floors: [-208.36, -205.69], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9198.65, -2418.86], [-9195.1, -2423.65]], s: 2.98, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9202.87, -2426.57, -199.58]]
  },
  {
    // The old post house of before 1919 at Bahnhofstrasse 17 and 19 (three storeys each in the Swiss building register,
    // which names both the Postgebäude; ridge -192.7; batch 2 of 11/1694/1034, 106 m², one volume under one roof that
    // OpenStreetMap draws as two). No photograph shows it (Mapillary has no views here, and no web image search could be
    // run this round): pale yellow render, green shutters, a roof of dark sheet and the word Post in dark letters over its
    // door are guessed after the old post houses of the valleys.
    id: 'w1513978086', name: 'the Postgebäude',
    exclude: [{ x: -9183.3, z: -2439.2, r: 3 }],
    floor: -207.8, storey: 3.11, base: -208.85, colour: C.paleYellow, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w214121731'],
    parts: [
      { ring: [[-9176.59, -2436.33], [-9179.41, -2445.32], [-9190.05, -2442.3], [-9187.14, -2433.03]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9185.17, -192.72, -2444.73, -9184.87, -192.72, -2443.77, -9178.75, -195.09, -2446.55],
        [-9184.87, -192.72, -2443.77, -9182.01, -192.72, -2434.63, -9178.75, -195.09, -2446.55],
        [-9178.75, -195.09, -2446.55, -9182.01, -192.72, -2434.63, -9175.34, -195.09, -2435.68],
        [-9175.34, -195.09, -2435.68, -9182.01, -192.72, -2434.63, -9181.71, -192.72, -2433.68],
        [-9181.71, -192.72, -2433.68, -9182.01, -192.72, -2434.63, -9187.79, -195.44, -2431.77],
        [-9182.01, -192.72, -2434.63, -9184.87, -192.72, -2443.77, -9187.79, -195.44, -2431.77],
        [-9187.79, -195.44, -2431.77, -9184.87, -192.72, -2443.77, -9191.31, -195.44, -2442.98],
        [-9184.87, -192.72, -2443.77, -9185.17, -192.72, -2444.73, -9191.31, -195.44, -2442.98]
      ]
    }],
    outline: [[-9176.59, -2436.33], [-9179.41, -2445.32], [-9190.05, -2442.3], [-9187.14, -2433.03]],
    doors: [
      { on: [[-9179.41, -2445.32], [-9190.05, -2442.3]], s: 5.53, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ],
    chimneys: [[-9184.82, -2440.59, -191.82]],
    letters: [
      { on: [[-9179.41, -2445.32], [-9190.05, -2442.3]], s: 5.53, w: 1.9, y0: -205.3, y1: -204.75, o: 0.04, key: 'post' }
    ]
  },
  {
    // A house of 1986–90 on the ground of the old sawmill at Bahnhofstrasse 15 (four storeys in the Swiss building
    // register, the register's Alte Säge; ridge -193.8; batch 13 of 11/1694/1034, 135 m²). No photograph shows it
    // (Mapillary has no views here, and no web image search could be run this round): white render under a top storey of
    // larch boards, brown shutters and timber balconies to the valley are guessed after the chalets of the Bahnhofstrasse
    // east of the village (render under larch boards, brown shutters, timber balconies to the valley).
    id: 'w214121720', name: 'the house at Bahnhofstrasse 15',
    exclude: [{ x: -9145.4, z: -2431.2, r: 3 }],
    floor: -205.5, storey: 2.91, base: -206.55, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -199.68, colour: C.larch },
    parts: [
      { ring: [[-9140.03, -2437.77], [-9151.12, -2437.43], [-9150.66, -2425.1], [-9140.16, -2425]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9150.9, -193.84, -2431.61, -9140.09, -193.84, -2431.5, -9139.02, -196.8, -2438.81],
        [-9139.02, -196.8, -2438.81, -9140.09, -193.84, -2431.5, -9139.1, -193.84, -2431.49],
        [-9139.1, -193.84, -2431.49, -9140.09, -193.84, -2431.5, -9139.17, -196.8, -2423.99],
        [-9139.17, -196.8, -2423.99, -9140.09, -193.84, -2431.5, -9151.62, -196.8, -2424.11],
        [-9140.09, -193.84, -2431.5, -9150.9, -193.84, -2431.61, -9151.62, -196.8, -2424.11],
        [-9151.62, -196.8, -2424.11, -9150.9, -193.84, -2431.61, -9151.9, -193.84, -2431.62],
        [-9151.9, -193.84, -2431.62, -9150.9, -193.84, -2431.61, -9152.16, -196.58, -2438.39],
        [-9150.9, -193.84, -2431.61, -9139.02, -196.8, -2438.81, -9152.16, -196.58, -2438.39]
      ]
    }],
    outline: [[-9140.03, -2437.77], [-9151.12, -2437.43], [-9150.66, -2425.1], [-9140.16, -2425]],
    balconies: [
      { on: [[-9151.12, -2437.43], [-9150.66, -2425.1]], s0: 0.5, s1: 11.75, floors: [-202.59, -199.68], depth: 1.3, rail: 'timber' },
      { on: [[-9151.12, -2437.43], [-9150.66, -2425.1]], s0: 4.75, s1: 7, floors: [-196.77], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9140.03, -2437.77], [-9151.12, -2437.43]], s: 5.55, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9143.57, -2432.44, -192.94]]
  },
  {
    // The houses of 1986–90 on the ground of the old sawmill at Bahnhofstrasse 13 and 15 (the Alte Säge, four storeys in
    // the Swiss building register; ridge -185.1; batch 7 of 11/1694/1034, 150 m² and its small back part up the slope,
    // ridge -182.6; batch 9 of 11/1694/1034, 26 m², all three OpenStreetMap buildings under one roof). No photograph shows
    // it (Mapillary has no views here, and no web image search could be run this round): off-white render under a top
    // storey of larch boards, brown shutters and timber balconies to the valley are guessed after the chalets of the
    // Bahnhofstrasse east of the village (render under larch boards, brown shutters, timber balconies to the valley).
    id: 'w1513978088', name: 'the Alte Säge',
    exclude: [{ x: -9126.9, z: -2453.5, r: 3 }, { x: -9121.4, z: -2460, r: 3 }],
    floor: -201.85, storey: 2.84, base: -202.9, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w214121726', 'w1513978087'],
    timber: { from: -190.49, colour: C.larch },
    parts: [
      { ring: [[-9119.71, -2458.67], [-9119.78, -2448.26], [-9134.16, -2448.36], [-9134.08, -2458.77]], roof: 0 },
      { ring: [[-9119.71, -2458.67], [-9119.65, -2466.11], [-9123.44, -2465.11], [-9123.48, -2458.7]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9127.09, -185.07, -2458.72, -9127.17, -185.07, -2448.31, -9118.29, -187.73, -2446.74],
        [-9118.29, -187.73, -2446.74, -9127.17, -185.07, -2448.31, -9127.18, -185.07, -2446.81],
        [-9127.18, -185.07, -2446.81, -9127.17, -185.07, -2448.31, -9135.67, -187.73, -2446.87],
        [-9127.17, -185.07, -2448.31, -9127.09, -185.07, -2458.72, -9135.67, -187.73, -2446.87],
        [-9135.67, -187.73, -2446.87, -9127.09, -185.07, -2458.72, -9135.57, -187.73, -2460.28],
        [-9135.57, -187.73, -2460.28, -9127.09, -185.07, -2458.72, -9127.08, -185.07, -2460.22],
        [-9127.08, -185.07, -2460.22, -9127.09, -185.07, -2458.72, -9118.2, -187.73, -2460.16],
        [-9127.09, -185.07, -2458.72, -9118.29, -187.73, -2446.74, -9118.2, -187.73, -2460.16]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-9119.75, -184.08, -2452, -9118.26, -184.52, -2451.98, -9119.71, -184.08, -2458.67],
        [-9124.98, -182.56, -2458.71, -9123.49, -182.99, -2458.7, -9124.93, -182.56, -2466.27],
        [-9123.49, -182.99, -2458.7, -9119.71, -184.08, -2458.67, -9124.93, -182.56, -2466.27],
        [-9124.93, -182.56, -2466.27, -9119.71, -184.08, -2458.67, -9118.14, -184.52, -2468.05],
        [-9119.71, -184.08, -2458.67, -9118.26, -184.52, -2451.98, -9118.14, -184.52, -2468.05]
      ]
    }],
    outline: [[-9134.08, -2458.77], [-9134.16, -2448.36], [-9119.78, -2448.26], [-9119.65, -2466.11], [-9123.44, -2465.11], [-9123.48, -2458.7]],
    balconies: [
      { on: [[-9134.16, -2448.36], [-9119.78, -2448.26]], s0: 0.5, s1: 13.75, floors: [-199.01, -196.17, -193.33, -190.49], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9119.65, -2466.11], [-9123.44, -2465.11]], s: 1.96, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9126.25, -2451.5, -184.17]]
  },
  {
    // A small house of 1971–80 at Bahnhofstrasse 11 (two storeys in the Swiss building register; ridge -189.4; batch 1 of
    // 11/1695/1034, 34 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): cream render under larch boards and brown shutters are guessed after the chalets of the Bahnhofstrasse east
    // of the village (render under larch boards, brown shutters, timber balconies to the valley).
    id: 'w214121750', name: 'the house at Bahnhofstrasse 11',
    exclude: [{ x: -9104.1, z: -2453.7, r: 3 }],
    floor: -197.93, storey: 3.11, base: -198.98, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -194.82, colour: C.larch },
    parts: [
      { ring: [[-9106.3, -2450.2], [-9100.44, -2451.74], [-9101.86, -2457.13], [-9107.72, -2455.59]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9100.33, -189.43, -2454.28, -9101.06, -189.43, -2454.09, -9099.53, -191.09, -2451.21],
        [-9101.06, -189.43, -2454.09, -9106.92, -189.43, -2452.55, -9099.53, -191.09, -2451.21],
        [-9099.53, -191.09, -2451.21, -9106.92, -189.43, -2452.55, -9106.84, -191.09, -2449.29],
        [-9106.84, -191.09, -2449.29, -9106.92, -189.43, -2452.55, -9107.65, -189.43, -2452.36],
        [-9107.65, -189.43, -2452.36, -9106.92, -189.43, -2452.55, -9108.64, -191.8, -2456.13],
        [-9108.64, -191.8, -2456.13, -9106.92, -189.43, -2452.55, -9101.33, -191.8, -2458.05],
        [-9106.92, -189.43, -2452.55, -9101.06, -189.43, -2454.09, -9101.33, -191.8, -2458.05],
        [-9101.06, -189.43, -2454.09, -9100.33, -189.43, -2454.28, -9101.33, -191.8, -2458.05]
      ]
    }],
    outline: [[-9106.3, -2450.2], [-9100.44, -2451.74], [-9101.86, -2457.13], [-9107.72, -2455.59]],
    doors: [
      { on: [[-9106.3, -2450.2], [-9100.44, -2451.74]], s: 3.03, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9103.12, -2454.48, -188.53]]
  },
  {
    // The double house of 1946–60 at Bahnhofstrasse 7 and 9 on the slope (three storeys each in the Swiss building
    // register; ridge -180.5; batch 7 of 11/1695/1034, 99 m², one volume under one roof that OpenStreetMap draws as two).
    // No photograph shows it (Mapillary has no views here, and no web image search could be run this round): white render
    // under a top storey of larch boards, green shutters and timber balconies to the valley are guessed after the chalets
    // of the Bahnhofstrasse east of the village (render under larch boards, brown shutters, timber balconies to the
    // valley).
    id: 'w1513978089', name: 'the houses at Bahnhofstrasse 7 and 9',
    exclude: [{ x: -9095.5, z: -2469.9, r: 3 }],
    floor: -195.66, storey: 3.13, base: -196.71, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w214121742'],
    timber: { from: -186.27, colour: C.larch },
    parts: [
      { ring: [[-9089.62, -2465.89], [-9098.55, -2463.43], [-9101.4, -2473.77], [-9092.46, -2476.23]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9097.01, -180.52, -2474.97, -9094.16, -180.52, -2464.64, -9087.77, -183.49, -2464.84],
        [-9087.77, -183.49, -2464.84, -9094.16, -180.52, -2464.64, -9093.77, -180.52, -2463.19],
        [-9093.77, -180.52, -2463.19, -9094.16, -180.52, -2464.64, -9099.6, -183.49, -2461.59],
        [-9094.16, -180.52, -2464.64, -9097.01, -180.52, -2474.97, -9099.6, -183.49, -2461.59],
        [-9099.6, -183.49, -2461.59, -9097.01, -180.52, -2474.97, -9103.25, -183.49, -2474.81],
        [-9103.25, -183.49, -2474.81, -9097.01, -180.52, -2474.97, -9097.41, -180.52, -2476.42],
        [-9097.41, -180.52, -2476.42, -9097.01, -180.52, -2474.97, -9091.42, -183.49, -2478.07],
        [-9097.01, -180.52, -2474.97, -9087.77, -183.49, -2464.84, -9091.42, -183.49, -2478.07]
      ]
    }],
    outline: [[-9089.62, -2465.89], [-9098.55, -2463.43], [-9101.4, -2473.77], [-9092.46, -2476.23]],
    balconies: [
      { on: [[-9098.55, -2463.43], [-9089.62, -2465.89]], s0: 0.5, s1: 8.75, floors: [-192.53, -189.4, -186.27], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9092.46, -2476.23], [-9101.4, -2473.77]], s: 4.64, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9094.18, -2468.06, -179.62]]
  },
  {
    // A big barn north of the Bahnhofstrasse between the village and the Alte Säge (the register has no entry for it;
    // ridge -196.6; batches 12 and 3 of 11/1694/1034, 243 m², its stable on the east under a roof of its own). No
    // photograph shows it (Mapillary has no views here, and no web image search could be run this round): dark boards over
    // a rubble foot with a row of small stable windows and hay doors are guessed after the farms along the Arosastrasse
    // below the village (whitewashed rubble ground floors under dark logs, green shutters, dark barns on rubble feet).
    id: 'w307635200', name: 'the barn north of the Bahnhofstrasse',
    exclude: [{ x: -9255.4, z: -2455.6, r: 3 }, { x: -9264.9, z: -2448.9, r: 3 }],
    floor: -212.44, storey: 3.08, base: -213.49, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -209.36, colour: C.barn },
    winUpTo: -209.36,
    parts: [
      { ring: [[-9256.19, -2451.6], [-9251.61, -2451.18], [-9250.87, -2459.09], [-9259.52, -2459.89], [-9260.08, -2453.77]], roof: 0 },
      { ring: [[-9257.01, -2442.84], [-9273.74, -2444.39], [-9272.76, -2454.95], [-9256.03, -2453.4]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9251.26, -196.55, -2454.94, -9259.9, -196.55, -2455.74, -9256.03, -197.37, -2453.4],
        [-9256.03, -197.37, -2453.4, -9259.9, -196.55, -2455.74, -9260.08, -197.37, -2453.77],
        [-9260.58, -197.37, -2453.82, -9260.08, -197.37, -2453.77, -9260.4, -196.55, -2455.79],
        [-9260.08, -197.37, -2453.77, -9259.9, -196.55, -2455.74, -9260.4, -196.55, -2455.79],
        [-9260.4, -196.55, -2455.79, -9259.9, -196.55, -2455.74, -9259.97, -198.09, -2460.43],
        [-9259.97, -198.09, -2460.43, -9259.9, -196.55, -2455.74, -9250.33, -198.09, -2459.54],
        [-9259.9, -196.55, -2455.74, -9251.26, -196.55, -2454.94, -9250.33, -198.09, -2459.54],
        [-9250.33, -198.09, -2459.54, -9251.26, -196.55, -2454.94, -9250.76, -196.55, -2454.89],
        [-9250.76, -196.55, -2454.89, -9251.26, -196.55, -2454.94, -9251.16, -198.32, -2450.64],
        [-9251.26, -196.55, -2454.94, -9256.03, -197.37, -2453.4, -9251.16, -198.32, -2450.64],
        [-9256.03, -197.37, -2453.4, -9256.19, -198.12, -2451.6, -9251.16, -198.32, -2450.64],
        [-9256.19, -198.12, -2451.6, -9256.24, -198.32, -2451.11, -9251.16, -198.32, -2450.64]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-9255.03, -197.81, -2447.96, -9256.52, -197.81, -2448.1, -9255.65, -200.3, -2441.21],
        [-9256.52, -197.81, -2448.1, -9273.26, -197.81, -2449.65, -9255.65, -200.3, -2441.21],
        [-9255.65, -200.3, -2441.21, -9273.26, -197.81, -2449.65, -9275.37, -200.3, -2443.04],
        [-9275.37, -200.3, -2443.04, -9273.26, -197.81, -2449.65, -9274.75, -197.81, -2449.79],
        [-9274.75, -197.81, -2449.79, -9273.26, -197.81, -2449.65, -9274.12, -200.18, -2456.58],
        [-9274.12, -200.18, -2456.58, -9273.26, -197.81, -2449.65, -9254.4, -200.18, -2454.75],
        [-9273.26, -197.81, -2449.65, -9256.52, -197.81, -2448.1, -9254.4, -200.18, -2454.75],
        [-9256.52, -197.81, -2448.1, -9255.03, -197.81, -2447.96, -9254.4, -200.18, -2454.75]
      ]
    }],
    outline: [[-9260.08, -2453.78], [-9272.76, -2454.95], [-9273.74, -2444.39], [-9257.01, -2442.84], [-9256.2, -2451.6], [-9251.61, -2451.18], [-9250.87, -2459.09], [-9259.52, -2459.89]],
    doors: [
      { on: [[-9256.19, -2451.6], [-9251.61, -2451.18]], s: 2.3, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-9256.03, -2453.4], [-9272.76, -2454.95]], s: 8.4, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of 1946–60 at Arosastrasse 29 at the western end of the village (two storeys in the Swiss building register;
    // ridge -170.6; batch 1 of 11/1692/1036, 51 m²). No photograph shows it (Mapillary has no views here, and no web image
    // search could be run this round): white render under larch boards, brown shutters and a timber balcony to the valley
    // are guessed after the houses of the village round the Alte Gasse and the station (whitewashed ground floors under
    // dark logs or larch boards, green or brown shutters, roofs of grey slabs or dark sheet).
    id: 'w331946320', name: 'the house at Arosastrasse 29',
    exclude: [{ x: -9475.1, z: -2578.9, r: 3 }],
    floor: -182.13, storey: 3.28, base: -183.18, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -175.57, colour: C.larch },
    parts: [
      { ring: [[-9479.96, -2577.22], [-9474.11, -2573.92], [-9470.37, -2580.58], [-9476.21, -2583.87]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9472.83, -170.58, -2583.11, -9473.32, -170.58, -2582.24, -9469, -172.22, -2580.96],
        [-9473.32, -170.58, -2582.24, -9477.07, -170.58, -2575.59, -9469, -172.22, -2580.96],
        [-9469, -172.22, -2580.96, -9477.07, -170.58, -2575.59, -9473.73, -172.22, -2572.56],
        [-9473.73, -172.22, -2572.56, -9477.07, -170.58, -2575.59, -9477.56, -170.58, -2574.72],
        [-9477.56, -170.58, -2574.72, -9477.07, -170.58, -2575.59, -9481.32, -172.35, -2576.83],
        [-9481.32, -172.35, -2576.83, -9477.07, -170.58, -2575.59, -9476.59, -172.35, -2585.23],
        [-9477.07, -170.58, -2575.59, -9473.32, -170.58, -2582.24, -9476.59, -172.35, -2585.23],
        [-9473.32, -170.58, -2582.24, -9472.83, -170.58, -2583.11, -9476.59, -172.35, -2585.23]
      ]
    }],
    outline: [[-9479.96, -2577.22], [-9474.11, -2573.92], [-9470.37, -2580.58], [-9476.21, -2583.87]],
    balconies: [
      { on: [[-9479.96, -2577.22], [-9474.11, -2573.92]], s0: 0.5, s1: 6, floors: [-178.85, -175.57], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9479.96, -2577.22], [-9474.11, -2573.92]], s: 3.36, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9475.27, -2580.62, -169.68]]
  },
  {
    // A flat-roofed workshop or garage south-west of Arosastrasse 29 (no OpenStreetMap building and no register entry; the
    // survey's block 0 of 11/1692/1036, 109 m², 6.9 m high), its streamed volume would stand as a blank box: No photograph
    // shows it (Mapillary has no views here, and no web image search could be run this round): off-white render, a row of
    // windows, a wide grey door to the lane and an eaves slab are guessed.
    id: null, name: 'the workshop by Arosastrasse 29',
    exclude: [{ x: -9489.6, z: -2596.7, r: 3 }],
    floor: -182.42, storey: 3.23, base: -183.47, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -179.19,
    parts: [
      { ring: [[-9493.13, -2589.99], [-9495.26, -2601.56], [-9486.14, -2603.24], [-9484.01, -2591.67]], top: -175.65 }
    ],
    roofs: [],
    outline: [[-9493.13, -2589.99], [-9495.26, -2601.56], [-9486.14, -2603.24], [-9484.01, -2591.67]],
    cornice: { out: 0.3, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-9495.26, -2601.56], [-9493.13, -2589.99]], s: 5.88, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A farmhouse of before 1919 at Wiseltistrasse 21 on the slope south of the Arosastrasse (two storeys in the Swiss
    // building register; ridge -165.7; batches 11 and 9 of 11/1693/1036, 73 m², its small part up the slope under a roof
    // of its own). No photograph shows it (Mapillary has no views here, and no web image search could be run this round):
    // a whitewashed rubble ground floor under dark logs, green shutters and a carved balcony to the valley are guessed
    // after the farms along the Arosastrasse below the village (whitewashed rubble ground floors under dark logs, green
    // shutters, dark barns on rubble feet).
    id: 'w396475676', name: 'the farmhouse at Wiseltistrasse 21',
    exclude: [{ x: -9394.8, z: -2652.8, r: 3 }, { x: -9388.3, z: -2646.4, r: 3 }],
    floor: -182.92, storey: 2.99, base: -183.97, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -179.93, colour: C.logs },
    parts: [
      { ring: [[-9395.74, -2649.94], [-9391.95, -2653.71], [-9393.68, -2655.56], [-9397.58, -2651.91]], roof: 0 },
      { ring: [[-9386.7, -2640.66], [-9382.67, -2644.67], [-9390.03, -2652.08], [-9394.07, -2648.08]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9393.03, -165.71, -2651.22, -9393.71, -165.71, -2651.95, -9395.77, -166.85, -2648.5],
        [-9395.77, -166.85, -2648.5, -9393.71, -165.71, -2651.95, -9398.99, -166.85, -2651.96],
        [-9393.71, -165.71, -2651.95, -9395.49, -165.71, -2653.86, -9398.99, -166.85, -2651.96],
        [-9398.99, -166.85, -2651.96, -9395.49, -165.71, -2653.86, -9396.18, -165.71, -2654.59],
        [-9396.18, -165.71, -2654.59, -9395.49, -165.71, -2653.86, -9393.63, -167.04, -2656.97],
        [-9393.63, -167.04, -2656.97, -9395.49, -165.71, -2653.86, -9390.55, -167.04, -2653.68],
        [-9395.49, -165.71, -2653.86, -9393.71, -165.71, -2651.95, -9390.55, -167.04, -2653.68],
        [-9393.71, -165.71, -2651.95, -9393.03, -165.71, -2651.22, -9390.55, -167.04, -2653.68]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-9385, -172.29, -2642.35, -9392.37, -172.29, -2649.77, -9396.19, -173.81, -2648.08],
        [-9396.19, -173.81, -2648.08, -9392.37, -172.29, -2649.77, -9393.42, -172.29, -2650.83],
        [-9393.42, -172.29, -2650.83, -9392.37, -172.29, -2649.77, -9390.03, -174.19, -2654.21],
        [-9390.03, -174.19, -2654.21, -9392.37, -172.29, -2649.77, -9380.55, -174.19, -2644.66],
        [-9392.37, -172.29, -2649.77, -9385, -172.29, -2642.35, -9380.55, -174.19, -2644.66],
        [-9380.55, -174.19, -2644.66, -9385, -172.29, -2642.35, -9383.94, -172.29, -2641.29],
        [-9383.94, -172.29, -2641.29, -9385, -172.29, -2642.35, -9386.71, -173.81, -2638.54],
        [-9385, -172.29, -2642.35, -9396.19, -173.81, -2648.08, -9386.71, -173.81, -2638.54]
      ]
    }],
    outline: [[-9386.7, -2640.66], [-9382.67, -2644.67], [-9390.03, -2652.08], [-9394.07, -2648.08]],
    more: [{ id: 'w396475676', ring: [[-9395.74, -2649.94], [-9391.95, -2653.71], [-9393.68, -2655.56], [-9397.58, -2651.91]] }],
    balconies: [
      { on: [[-9395.74, -2649.94], [-9391.95, -2653.71]], s0: 0.5, s1: 4.75, floors: [-170.96], depth: 1.1, rail: 'carved' },
      { on: [[-9386.7, -2640.66], [-9382.67, -2644.67]], s0: 0.5, s1: 5, floors: [-179.93, -176.94], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-9395.74, -2649.94], [-9391.95, -2653.71]], s: 2.67, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9393.48, -2653.01, -164.81]]
  },
  {
    // The double farmhouse of before 1919 at Arosastrasse 30 and 32 (three storeys each in the Swiss building register;
    // ridge -189.1; batch 5 of 11/1693/1036, 79 m², one volume under one roof that OpenStreetMap draws as two). No
    // photograph shows it (Mapillary has no views here, and no web image search could be run this round): a whitewashed
    // rubble ground floor under dark logs, green shutters and carved balconies to the valley are guessed after the farms
    // along the Arosastrasse below the village (whitewashed rubble ground floors under dark logs, green shutters, dark
    // barns on rubble feet).
    id: 'w1513898634', name: 'the farmhouses at Arosastrasse 30 and 32',
    exclude: [{ x: -9334.6, z: -2637.4, r: 3 }],
    floor: -201.56, storey: 2.98, base: -202.61, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w396475701'],
    timber: { from: -198.58, colour: C.logs },
    parts: [
      { ring: [[-9332.12, -2643.39], [-9341.21, -2637.21], [-9337.18, -2631.28], [-9328.09, -2637.47]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9332.1, -189.13, -2633.53, -9332.67, -189.13, -2634.35, -9337.45, -192.82, -2629.89],
        [-9332.67, -189.13, -2634.35, -9336.7, -189.13, -2640.28, -9337.45, -192.82, -2629.89],
        [-9337.45, -192.82, -2629.89, -9336.7, -189.13, -2640.28, -9342.6, -192.82, -2637.48],
        [-9342.6, -192.82, -2637.48, -9336.7, -189.13, -2640.28, -9337.26, -189.13, -2641.11],
        [-9337.26, -189.13, -2641.11, -9336.7, -189.13, -2640.28, -9331.86, -192.82, -2644.78],
        [-9331.86, -192.82, -2644.78, -9336.7, -189.13, -2640.28, -9326.7, -192.82, -2637.2],
        [-9336.7, -189.13, -2640.28, -9332.67, -189.13, -2634.35, -9326.7, -192.82, -2637.2],
        [-9332.67, -189.13, -2634.35, -9332.1, -189.13, -2633.53, -9326.7, -192.82, -2637.2]
      ]
    }],
    outline: [[-9332.12, -2643.39], [-9341.21, -2637.21], [-9337.18, -2631.28], [-9328.09, -2637.47]],
    balconies: [
      { on: [[-9337.18, -2631.28], [-9328.09, -2637.47]], s0: 0.5, s1: 10.25, floors: [-198.58, -195.6], depth: 1.1, rail: 'carved' },
      { on: [[-9337.18, -2631.28], [-9328.09, -2637.47]], s0: 3.75, s1: 7.25, floors: [-192.62], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-9337.18, -2631.28], [-9328.09, -2637.47]], s: 5.5, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9333.16, -2636.69, -188.23]]
  },
  {
    // The barn of 1946–60 at Arosastrasse 30.1 north of the farmhouses (ridge -192.9; batch 8 of 11/1693/1036, 113 m²). No
    // photograph shows it (Mapillary has no views here, and no web image search could be run this round): dark boards over
    // a rubble foot with a row of small stable windows and hay doors are guessed after the farms along the Arosastrasse
    // below the village (whitewashed rubble ground floors under dark logs, green shutters, dark barns on rubble feet).
    id: 'w396475700', name: 'the barn at Arosastrasse 30.1',
    exclude: [{ x: -9322.9, z: -2603.8, r: 3 }],
    floor: -203.23, storey: 2.67, base: -204.28, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -200.56, colour: C.barn },
    winUpTo: -200.56,
    parts: [
      { ring: [[-9321.07, -2596.54], [-9315.61, -2605.55], [-9324.77, -2611.09], [-9330.22, -2602.08]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9319.55, -192.93, -2609.11, -9320.07, -192.93, -2608.25, -9314.24, -195.21, -2605.89],
        [-9320.07, -192.93, -2608.25, -9325.53, -192.93, -2599.24, -9314.24, -195.21, -2605.89],
        [-9314.24, -195.21, -2605.89, -9325.53, -192.93, -2599.24, -9320.74, -195.21, -2595.16],
        [-9320.74, -195.21, -2595.16, -9325.53, -192.93, -2599.24, -9326.05, -192.93, -2598.38],
        [-9326.05, -192.93, -2598.38, -9325.53, -192.93, -2599.24, -9331.6, -195.21, -2601.74],
        [-9331.6, -195.21, -2601.74, -9325.53, -192.93, -2599.24, -9325.1, -195.21, -2612.47],
        [-9325.53, -192.93, -2599.24, -9320.07, -192.93, -2608.25, -9325.1, -195.21, -2612.47],
        [-9320.07, -192.93, -2608.25, -9319.55, -192.93, -2609.11, -9325.1, -195.21, -2612.47]
      ]
    }],
    outline: [[-9321.07, -2596.54], [-9315.61, -2605.55], [-9324.77, -2611.09], [-9330.22, -2602.08]],
    doors: [
      { on: [[-9315.61, -2605.55], [-9324.77, -2611.09]], s: 5.35, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The big loose-housing stable of 2006–10 at Arosastrasse 34 (one storey in the Swiss building register; ridge -182.7;
    // batches 4 and 2 of 11/1693/1036, 835 m², its flat-roofed lower wing along the south-west). No photograph shows it
    // (Mapillary has no views here, and no web image search could be run this round): a concrete foot with a row of stable
    // windows under larch boards, wide doors and a roof of dark sheet are guessed after the new stables round Davos.
    id: 'w396475699', name: 'the stable at Arosastrasse 34',
    exclude: [{ x: -9311.1, z: -2625.5, r: 3 }, { x: -9306.5, z: -2637.2, r: 3 }],
    floor: -202.96, storey: 3.08, base: -204.01, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -199.88, colour: C.larch },
    winUpTo: -199.88,
    parts: [
      { ring: [[-9318.96, -2635.78], [-9319.5, -2636.1], [-9319.47, -2636.15], [-9322.03, -2637.7], [-9326.98, -2629.5], [-9300.12, -2613.29], [-9295.17, -2621.49], [-9296.98, -2622.58], [-9299.77, -2617.96], [-9321.72, -2631.2]], top: -195.04 },
      { ring: [[-9321.72, -2631.2], [-9318.96, -2635.78], [-9319.5, -2636.1], [-9307.2, -2656.48], [-9291.45, -2646.98], [-9296.97, -2637.85], [-9292.74, -2635.3], [-9292.1, -2630.67], [-9299.77, -2617.96]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9290.42, -185.73, -2647.24, -9296.93, -182.72, -2650.29, -9296.32, -185.73, -2637.46],
        [-9303.5, -185.73, -2625.57, -9296.32, -185.73, -2637.46, -9309.62, -182.72, -2629.27],
        [-9296.32, -185.73, -2637.46, -9296.93, -182.72, -2650.29, -9309.62, -182.72, -2629.27],
        [-9309.62, -182.72, -2629.27, -9296.93, -182.72, -2650.29, -9319.35, -187.46, -2635.13],
        [-9320.53, -188.04, -2635.85, -9319.35, -187.46, -2635.13, -9307.45, -188.04, -2657.51],
        [-9319.35, -187.46, -2635.13, -9296.93, -182.72, -2650.29, -9307.45, -188.04, -2657.51],
        [-9307.45, -188.04, -2657.51, -9296.93, -182.72, -2650.29, -9296.55, -182.72, -2650.93],
        [-9296.93, -182.72, -2650.29, -9290.42, -185.73, -2647.24, -9296.55, -182.72, -2650.93],
        [-9318.47, -188.05, -2637.81, -9318.57, -188.05, -2637.87, -9319.5, -188.65, -2636.1],
        [-9318.57, -188.05, -2637.87, -9322.75, -190.49, -2630.95, -9319.5, -188.65, -2636.1],
        [-9318.96, -188.65, -2635.78, -9319.5, -188.65, -2636.1, -9319.35, -188.88, -2635.13],
        [-9319.5, -188.65, -2636.1, -9322.75, -190.49, -2630.95, -9319.35, -188.88, -2635.13],
        [-9319.35, -188.88, -2635.13, -9322.75, -190.49, -2630.95, -9303.5, -188.88, -2625.57],
        [-9303.5, -188.88, -2625.57, -9293.58, -186.65, -2628.22, -9299.68, -186.65, -2631.9],
        [-9296.97, -188.63, -2637.85, -9296.32, -188.63, -2637.46, -9296.58, -188.86, -2638.49],
        [-9296.58, -188.86, -2638.49, -9296.32, -188.63, -2637.46, -9292.04, -188.86, -2635.75],
        [-9296.32, -188.63, -2637.46, -9299.68, -186.65, -2631.9, -9292.04, -188.86, -2635.75],
        [-9292.04, -188.86, -2635.75, -9299.68, -186.65, -2631.9, -9291.32, -187.6, -2630.51],
        [-9299.68, -186.65, -2631.9, -9293.58, -186.65, -2628.22, -9291.32, -187.6, -2630.51],
        [-9291.32, -187.6, -2630.51, -9293.58, -186.65, -2628.22, -9292.94, -186.65, -2627.83],
        [-9292.94, -186.65, -2627.83, -9293.58, -186.65, -2628.22, -9299.51, -190.49, -2616.93],
        [-9293.58, -186.65, -2628.22, -9303.5, -188.88, -2625.57, -9299.51, -190.49, -2616.93],
        [-9303.5, -188.88, -2625.57, -9322.75, -190.49, -2630.95, -9299.51, -190.49, -2616.93]
      ]
    }],
    steps: [
      [-9296.32, -188.63, -2637.46, -9296.32, -185.73, -2637.46, -9299.68, -186.65, -2631.9],
      [-9296.32, -185.73, -2637.46, -9303.5, -185.73, -2625.57, -9299.68, -186.65, -2631.9],
      [-9299.68, -186.65, -2631.9, -9303.5, -185.73, -2625.57, -9303.5, -188.88, -2625.57],
      [-9303.5, -185.73, -2625.57, -9309.62, -182.72, -2629.27, -9303.5, -188.88, -2625.57],
      [-9303.5, -188.88, -2625.57, -9309.62, -182.72, -2629.27, -9319.35, -188.88, -2635.13],
      [-9309.62, -182.72, -2629.27, -9319.35, -187.46, -2635.13, -9319.35, -188.88, -2635.13]
    ],
    outline: [[-9296.98, -2622.58], [-9292.1, -2630.67], [-9292.74, -2635.3], [-9296.97, -2637.85], [-9291.45, -2646.98], [-9307.2, -2656.48], [-9319.47, -2636.15], [-9322.03, -2637.7], [-9326.98, -2629.5], [-9300.12, -2613.29], [-9295.17, -2621.49]],
    doors: [
      { on: [[-9322.03, -2637.7], [-9326.98, -2629.5]], s: 2.39, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true },
      { on: [[-9322.03, -2637.7], [-9326.98, -2629.5]], s: 7.18, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // The farmhouse of before 1919 at Arosastrasse 40 (two storeys in the Swiss building register, which gives the farm's
    // three buildings the one number; ridge -187.4; batch 3 of 11/1693/1035, 87 m²). No photograph shows it (Mapillary has
    // no views here, and no web image search could be run this round): a whitewashed rubble ground floor under dark logs,
    // green shutters and a carved balcony to the valley are guessed after the farms along the Arosastrasse below the
    // village (whitewashed rubble ground floors under dark logs, green shutters, dark barns on rubble feet).
    id: 'w307635216', name: 'the farmhouse at Arosastrasse 40',
    exclude: [{ x: -9310.8, z: -2510.5, r: 3 }],
    floor: -198.6, storey: 3.07, base: -199.65, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -195.53, colour: C.logs },
    parts: [
      { ring: [[-9310.71, -2503.79], [-9304.35, -2512.33], [-9310.88, -2517.19], [-9317.23, -2508.64]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9318.63, -189.41, -2508.44, -9313.88, -187.42, -2506.15, -9311.08, -189.41, -2518.59],
        [-9313.88, -187.42, -2506.15, -9307.52, -187.42, -2514.7, -9311.08, -189.41, -2518.59],
        [-9311.08, -189.41, -2518.59, -9307.52, -187.42, -2514.7, -9306.93, -187.42, -2515.5],
        [-9306.93, -187.42, -2515.5, -9307.52, -187.42, -2514.7, -9302.95, -189.26, -2512.54],
        [-9307.52, -187.42, -2514.7, -9313.88, -187.42, -2506.15, -9302.95, -189.26, -2512.54],
        [-9302.95, -189.26, -2512.54, -9313.88, -187.42, -2506.15, -9310.51, -189.26, -2502.39],
        [-9310.51, -189.26, -2502.39, -9313.88, -187.42, -2506.15, -9314.48, -187.42, -2505.34],
        [-9313.88, -187.42, -2506.15, -9318.63, -189.41, -2508.44, -9314.48, -187.42, -2505.34]
      ]
    }],
    outline: [[-9310.71, -2503.79], [-9304.35, -2512.33], [-9310.88, -2517.19], [-9317.23, -2508.64]],
    balconies: [
      { on: [[-9317.23, -2508.64], [-9310.71, -2503.79]], s0: 0.5, s1: 7.5, floors: [-195.53, -192.46], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-9304.35, -2512.33], [-9310.88, -2517.19]], s: 4.07, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9310.29, -2512.48, -186.52]]
  },
  {
    // The long stable and barn of before 1919 of the farm at Arosastrasse 40, north of the farmhouse (ridge -191.3; batch
    // 0 of 11/1693/1035, 105 m²). No photograph shows it (Mapillary has no views here, and no web image search could be
    // run this round): dark boards over a rubble foot with a row of small stable windows and hay doors are guessed after
    // the farms along the Arosastrasse below the village (whitewashed rubble ground floors under dark logs, green
    // shutters, dark barns on rubble feet).
    id: 'w307635197', name: 'the stable at Arosastrasse 40',
    exclude: [{ x: -9307.3, z: -2488, r: 3 }],
    floor: -202.03, storey: 2.65, base: -203.08, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -199.38, colour: C.barn },
    winUpTo: -199.38,
    parts: [
      { ring: [[-9299.48, -2489.88], [-9313.35, -2493.09], [-9315.17, -2486.05], [-9300.72, -2482.84]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9299.49, -194.29, -2489.84, -9306.52, -191.25, -2491.51, -9307.44, -191.62, -2484.33],
        [-9307.44, -191.62, -2484.33, -9306.52, -191.25, -2491.51, -9308.31, -191.25, -2484.52],
        [-9308.31, -191.25, -2484.52, -9306.52, -191.25, -2491.51, -9314.07, -194.33, -2494.28],
        [-9314.07, -194.33, -2494.28, -9306.52, -191.25, -2491.51, -9306.27, -191.25, -2492.48],
        [-9306.52, -191.25, -2491.51, -9299.49, -194.29, -2489.84, -9306.27, -191.25, -2492.48],
        [-9306.27, -191.25, -2492.48, -9299.49, -194.29, -2489.84, -9298.33, -194.68, -2490.64],
        [-9298.33, -194.68, -2490.64, -9299.49, -194.29, -2489.84, -9299.92, -194.45, -2481.63],
        [-9299.49, -194.29, -2489.84, -9307.44, -191.62, -2484.33, -9299.92, -194.45, -2481.63],
        [-9299.92, -194.45, -2481.63, -9307.44, -191.62, -2484.33, -9308.56, -191.25, -2483.55],
        [-9307.44, -191.62, -2484.33, -9308.31, -191.25, -2484.52, -9308.56, -191.25, -2483.55],
        [-9308.56, -191.25, -2483.55, -9308.31, -191.25, -2484.52, -9316.39, -194.33, -2485.29],
        [-9308.31, -191.25, -2484.52, -9314.07, -194.33, -2494.28, -9316.39, -194.33, -2485.29]
      ]
    }],
    outline: [[-9299.48, -2489.88], [-9313.35, -2493.09], [-9315.17, -2486.05], [-9300.72, -2482.84]],
    doors: [
      { on: [[-9299.48, -2489.88], [-9313.35, -2493.09]], s: 7.12, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-9315.17, -2486.05], [-9300.72, -2482.84]], s: 7.4, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The barn of before 1919 of the farm at Arosastrasse 40, south of the farmhouse (ridge -185.8; batch 2 of
    // 11/1693/1035, 60 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): dark boards over a rubble foot and a hay door are guessed after the farms along the Arosastrasse below the
    // village (whitewashed rubble ground floors under dark logs, green shutters, dark barns on rubble feet).
    id: 'w307635214', name: 'the barn at Arosastrasse 40',
    exclude: [{ x: -9306.1, z: -2524.6, r: 3 }],
    floor: -195.45, storey: 3.3, base: -196.5, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -192.15, colour: C.barn },
    winUpTo: -192.15,
    parts: [
      { ring: [[-9302.53, -2528.84], [-9309.41, -2529.17], [-9309.68, -2520.39], [-9302.96, -2520.06]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9309.49, -185.83, -2526.35, -9302.67, -185.83, -2526.02, -9301.75, -187.03, -2529.55],
        [-9301.75, -187.03, -2529.55, -9302.67, -185.83, -2526.02, -9301.92, -185.83, -2525.99],
        [-9301.92, -185.83, -2525.99, -9302.67, -185.83, -2526.02, -9302.24, -188.39, -2519.28],
        [-9302.24, -188.39, -2519.28, -9302.67, -185.83, -2526.02, -9310.45, -188.39, -2519.68],
        [-9302.67, -185.83, -2526.02, -9309.49, -185.83, -2526.35, -9310.45, -188.39, -2519.68],
        [-9310.45, -188.39, -2519.68, -9309.49, -185.83, -2526.35, -9310.24, -185.83, -2526.39],
        [-9310.24, -185.83, -2526.39, -9309.49, -185.83, -2526.35, -9310.13, -187.03, -2529.95],
        [-9309.49, -185.83, -2526.35, -9301.75, -187.03, -2529.55, -9310.13, -187.03, -2529.95]
      ]
    }],
    outline: [[-9302.53, -2528.84], [-9309.41, -2529.17], [-9309.68, -2520.39], [-9302.96, -2520.06]],
    doors: [
      { on: [[-9302.53, -2528.84], [-9309.41, -2529.17]], s: 3.44, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-9302.96, -2520.06], [-9302.53, -2528.84]], s: 4.4, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The Alpenblick at Schluochtweg 11, an old farmhouse of before 1919 (two storeys in the Swiss building register;
    // ridge -171.2; batch 7 of 11/1694/1036, 67 m²). No photograph shows it (Mapillary has no views here, and no web image
    // search could be run this round): a whitewashed rubble ground floor under dark logs, green shutters and a carved
    // balcony to the valley are guessed after the houses of the Schluochtweg south of the village (render under larch
    // boards, brown shutters, timber balconies).
    id: 'w396475698', name: 'the Alpenblick',
    exclude: [{ x: -9257.9, z: -2615.3, r: 3 }],
    floor: -184.04, storey: 2.65, base: -185.09, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -181.39, colour: C.logs },
    parts: [
      { ring: [[-9253.13, -2618.76], [-9255.27, -2610.63], [-9259.25, -2611.67], [-9259.75, -2609.77], [-9262.76, -2610.56], [-9260.12, -2620.6]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9253.38, -171.24, -2613.91, -9254.34, -171.24, -2614.16, -9254.56, -172.97, -2609.41],
        [-9254.56, -172.97, -2609.41, -9254.34, -171.24, -2614.16, -9258.54, -172.97, -2610.45],
        [-9254.34, -171.24, -2614.16, -9261.33, -171.24, -2616, -9258.54, -172.97, -2610.45],
        [-9259.04, -173.71, -2608.55, -9258.54, -172.97, -2610.45, -9263.98, -173.71, -2609.85],
        [-9258.54, -172.97, -2610.45, -9261.33, -171.24, -2616, -9263.98, -173.71, -2609.85],
        [-9263.98, -173.71, -2609.85, -9261.33, -171.24, -2616, -9262.29, -171.24, -2616.25],
        [-9262.29, -171.24, -2616.25, -9261.33, -171.24, -2616, -9260.83, -173.04, -2621.82],
        [-9260.83, -173.04, -2621.82, -9261.33, -171.24, -2616, -9251.91, -173.04, -2619.47],
        [-9261.33, -171.24, -2616, -9254.34, -171.24, -2614.16, -9251.91, -173.04, -2619.47],
        [-9254.34, -171.24, -2614.16, -9253.38, -171.24, -2613.91, -9251.91, -173.04, -2619.47]
      ]
    }],
    outline: [[-9253.13, -2618.76], [-9255.27, -2610.63], [-9259.25, -2611.67], [-9259.75, -2609.77], [-9262.76, -2610.56], [-9260.12, -2620.6]],
    balconies: [
      { on: [[-9260.12, -2620.6], [-9262.76, -2610.56]], s0: 0.5, s1: 9.75, floors: [-181.39, -178.74, -176.09], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-9260.12, -2620.6], [-9262.76, -2610.56]], s: 5.19, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9256.27, -2615.6, -170.34]]
  },
  {
    // The double house of 1971–80 at Schluochtweg 7 and 9 (four storeys each in the Swiss building register, the lowest in
    // the slope; ridge -165.8; batch 2 of 11/1694/1036, 92 m², one volume under one roof that OpenStreetMap draws as two).
    // No photograph shows it (Mapillary has no views here, and no web image search could be run this round): white render
    // under a top storey of larch boards, brown shutters and timber balconies to the valley are guessed after the houses
    // of the Schluochtweg south of the village (render under larch boards, brown shutters, timber balconies).
    id: 'w1513898639', name: 'the houses at Schluochtweg 7 and 9',
    exclude: [{ x: -9243.3, z: -2647.8, r: 3 }],
    floor: -180.5, storey: 2.76, base: -181.55, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w396475697'],
    timber: { from: -172.22, colour: C.larch },
    parts: [
      { ring: [[-9239.06, -2653.8], [-9246.07, -2654.63], [-9247.6, -2641.72], [-9240.58, -2640.9]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9248.15, -169.34, -2641.29, -9246.83, -165.83, -2648.21, -9247.33, -165.83, -2648.27],
        [-9247.33, -165.83, -2648.27, -9246.83, -165.83, -2648.21, -9246.51, -169.34, -2655.18],
        [-9246.83, -165.83, -2648.21, -9239.82, -165.83, -2647.38, -9246.51, -169.34, -2655.18],
        [-9246.51, -169.34, -2655.18, -9239.82, -165.83, -2647.38, -9238.51, -169.34, -2654.24],
        [-9238.51, -169.34, -2654.24, -9239.82, -165.83, -2647.38, -9239.32, -165.83, -2647.33],
        [-9239.32, -165.83, -2647.33, -9239.82, -165.83, -2647.38, -9240.15, -169.34, -2640.34],
        [-9239.82, -165.83, -2647.38, -9246.83, -165.83, -2648.21, -9240.15, -169.34, -2640.34],
        [-9246.83, -165.83, -2648.21, -9248.15, -169.34, -2641.29, -9240.15, -169.34, -2640.34]
      ]
    }],
    outline: [[-9239.06, -2653.8], [-9246.07, -2654.63], [-9247.6, -2641.72], [-9240.58, -2640.9]],
    balconies: [
      { on: [[-9246.07, -2654.63], [-9247.6, -2641.72]], s0: 0.5, s1: 12.5, floors: [-177.74, -174.98, -172.22], depth: 1.3, rail: 'timber' },
      { on: [[-9246.07, -2654.63], [-9247.6, -2641.72]], s0: 4.25, s1: 8.75, floors: [-169.46], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9246.07, -2654.63], [-9247.6, -2641.72]], s: 6.5, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9244.63, -2647.05, -164.93]]
  },
  {
    // A house of 1981–85 at Schluochtweg 5 (two storeys in the Swiss building register; ridge -169.4; batch 4 of
    // 11/1694/1036, 64 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): cream render under larch boards, brown shutters and a timber balcony to the valley are guessed after the
    // houses of the Schluochtweg south of the village (render under larch boards, brown shutters, timber balconies).
    id: 'w396475696', name: 'the house at Schluochtweg 5',
    exclude: [{ x: -9240.6, z: -2666.3, r: 3 }],
    floor: -181.28, storey: 3.21, base: -182.33, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -174.86, colour: C.larch },
    parts: [
      { ring: [[-9235.9, -2669.41], [-9244.77, -2670.15], [-9245.37, -2663.04], [-9236.49, -2662.3]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9235.19, -169.41, -2665.92, -9236.18, -169.41, -2666, -9235.58, -171.78, -2661.22],
        [-9236.18, -169.41, -2666, -9245.06, -169.41, -2666.74, -9235.58, -171.78, -2661.22],
        [-9235.58, -171.78, -2661.22, -9245.06, -169.41, -2666.74, -9246.45, -171.78, -2662.13],
        [-9246.45, -171.78, -2662.13, -9245.06, -169.41, -2666.74, -9246.05, -169.41, -2666.83],
        [-9246.05, -169.41, -2666.83, -9245.06, -169.41, -2666.74, -9245.68, -171.69, -2671.23],
        [-9245.68, -171.69, -2671.23, -9245.06, -169.41, -2666.74, -9234.82, -171.69, -2670.32],
        [-9245.06, -169.41, -2666.74, -9236.18, -169.41, -2666, -9234.82, -171.69, -2670.32],
        [-9236.18, -169.41, -2666, -9235.19, -169.41, -2665.92, -9234.82, -171.69, -2670.32]
      ]
    }],
    outline: [[-9235.9, -2669.41], [-9244.77, -2670.15], [-9245.37, -2663.04], [-9236.49, -2662.3]],
    balconies: [
      { on: [[-9244.77, -2670.15], [-9245.37, -2663.04]], s0: 0.5, s1: 6.5, floors: [-178.07, -174.86], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9244.77, -2670.15], [-9245.37, -2663.04]], s: 3.57, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9238.92, -2667.14, -168.51]]
  },
  {
    // A small flat-roofed building where the Alte Gasse meets the Bahnhofstrasse, its roof slab wide over its walls (no
    // OpenStreetMap building and no register entry; the survey's block 15 of 11/1694/1034, 26 m², 6.3 m high), its
    // streamed volume would stand as a blank box: No photograph shows it (Mapillary has no views here, and no web image
    // search could be run this round): a transformer house or a store of white render with a row of small windows, a grey
    // door and the wide eaves slab are guessed.
    id: null, name: 'the transformer house by the Bahnhofstrasse',
    exclude: [{ x: -9255.4, z: -2373, r: 3 }],
    floor: -221.87, storey: 2.95, base: -222.92, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -218.92,
    parts: [
      { ring: [[-9252.25, -2370.73], [-9252.08, -2374.87], [-9258.52, -2375.13], [-9258.69, -2370.99]], top: -215.67 }
    ],
    roofs: [],
    outline: [[-9252.25, -2370.73], [-9252.08, -2374.87], [-9258.52, -2375.13], [-9258.69, -2370.99]],
    cornice: { out: 0.75, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-9258.69, -2370.99], [-9252.25, -2370.73]], s: 3.22, w: 1.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  }
];
lowerHouses('arosastrasse', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

/**
 * The buildings the survey has under today's ground (the terrain model runs over them): their batches taken out, their
 * OpenStreetMap footprints given no walls (js/landmarks.js), nothing drawn
 */
export const BURIED = [
  { id: 'w1513898635', name: 'the garage under the ground at Arosastrasse 30.1', exclude: [{ x: -9304, z: -2611.7, r: 3 }] },
  { id: 'w1513898640', name: 'the slab south of the Alpenblick', exclude: [{ x: -9256.5, z: -2622.3, r: 3 }] }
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
  station: [-9425, -240.0, -2370, -9406, -236.4, -2383],
  alteGasse: [-9370, -231.2, -2405, -9395, -226.6, -2440],
  bahnhofstrasse: [-9200, -212.5, -2395, -9215, -205.9, -2420],
  alteSaege: [-9120, -198.6, -2420, -9130, -193.7, -2450],
  arosastrasse40: [-9285, -195.7, -2505, -9308, -192.7, -2505],
  arosastrasse30: [-9330, -200.9, -2610, -9320, -194.4, -2640]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
