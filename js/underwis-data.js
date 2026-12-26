// The houses of Langwies's south-west (js/underwis.js), grouped by hamlet: below the village the farmhouses, chalets and
// barns of the lower Bahnhofstrasse and the Alte Gasse's foot with the Müllershaus, Müllershausen and Haus Brüggli, and the
// houses of the Underwis down to the Plessur; up the slope over the Arosastrasse the farm at Arosastrasse 60 and the stable
// and sheds at 62.1 at Sonnenrüti, the house at Büel, the farms of Rongg and Discha Rongg on the Ronggstrasse, the barn of
// Rütland, and the maiensäss houses and barns of Janettsch Boda on the Bodaweg: the round's buildings (qe-a … qe-zr) by
// hand in one module, with a shed the streamed tiles would leave as a blank box.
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
    // A barn west of the station of Langwies, below the Bahnhofstrasse (the register has no entry for it; ridge -235.7;
    // batch 12 of 11/1693/1033, 59 m²). No photograph shows it (Mapillary has no views here, and no web image search could
    // be run this round): dark boards over a rubble foot with a row of small stable windows and a hay door are guessed
    // after the farms on the slope over the Arosastrasse (whitewashed rubble ground floors under dark logs, dark barns of
    // boards on rubble feet, roofs of grey slabs or dark sheet).
    id: 'w307635198', name: 'the barn west of the station',
    exclude: [{ x: -9430.2, z: -2336.1, r: 3 }],
    floor: -244.89, storey: 2.65, base: -245.94, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -242.24, colour: C.barn },
    winUpTo: -242.24,
    parts: [
      { ring: [[-9432.9, -2331.43], [-9425.63, -2333.18], [-9427.46, -2340.8], [-9434.73, -2339.06]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9425.63, -235.7, -2337.46, -9426.6, -235.7, -2337.23, -9424.42, -237.47, -2332.44],
        [-9426.6, -235.7, -2337.23, -9433.87, -235.7, -2335.48, -9424.42, -237.47, -2332.44],
        [-9424.42, -237.47, -2332.44, -9433.87, -235.7, -2335.48, -9433.64, -237.47, -2330.23],
        [-9433.64, -237.47, -2330.23, -9433.87, -235.7, -2335.48, -9434.84, -235.7, -2335.24],
        [-9434.84, -235.7, -2335.24, -9433.87, -235.7, -2335.48, -9435.94, -237.7, -2339.79],
        [-9433.87, -235.7, -2335.48, -9426.6, -235.7, -2337.23, -9435.94, -237.7, -2339.79],
        [-9435.94, -237.7, -2339.79, -9426.6, -235.7, -2337.23, -9426.72, -237.7, -2342.01],
        [-9426.6, -235.7, -2337.23, -9425.63, -235.7, -2337.46, -9426.72, -237.7, -2342.01]
      ]
    }],
    outline: [[-9432.9, -2331.43], [-9425.63, -2333.18], [-9427.46, -2340.8], [-9434.73, -2339.06]],
    doors: [
      { on: [[-9425.63, -2333.18], [-9427.46, -2340.8]], s: 3.92, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-9434.73, -2339.06], [-9432.9, -2331.43]], s: 3.92, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A small shed west of Bahnhofstrasse 42 (no OpenStreetMap building and no register entry; the survey's batch 13 of
    // 11/1693/1033, 15 m², its walls 5.7 m high on the slope), whose streamed volume would stand as a blank box: No
    // photograph shows it (Mapillary has no views here, and no web image search could be run this round): dark boards over
    // a rubble foot and a door are guessed after the farms on the slope over the Arosastrasse (whitewashed rubble ground
    // floors under dark logs, dark barns of boards on rubble feet, roofs of grey slabs or dark sheet).
    id: null, name: 'the shed west of Bahnhofstrasse 42',
    exclude: [{ x: -9381.8, z: -2347.6, r: 3 }],
    floor: -241.12, storey: 2.65, base: -242.17, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -238.47, colour: C.barn },
    winUpTo: -238.47,
    parts: [
      { ring: [[-9382.14, -2344.64], [-9379.5, -2345.79], [-9381.52, -2350.43], [-9384.15, -2349.28]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9383.05, -234.51, -2350.3, -9382.85, -234.51, -2349.84, -9381.26, -235.84, -2351.08],
        [-9381.26, -235.84, -2351.08, -9382.85, -234.51, -2349.84, -9378.84, -235.83, -2345.53],
        [-9382.85, -234.51, -2349.84, -9380.83, -234.51, -2345.21, -9378.84, -235.83, -2345.53],
        [-9378.84, -235.83, -2345.53, -9380.83, -234.51, -2345.21, -9380.63, -234.51, -2344.75],
        [-9380.63, -234.51, -2344.75, -9380.83, -234.51, -2345.21, -9382.39, -235.84, -2343.99],
        [-9380.83, -234.51, -2345.21, -9382.85, -234.51, -2349.84, -9382.39, -235.84, -2343.99],
        [-9382.39, -235.84, -2343.99, -9382.85, -234.51, -2349.84, -9384.81, -235.84, -2349.54],
        [-9382.85, -234.51, -2349.84, -9383.05, -234.51, -2350.3, -9384.81, -235.84, -2349.54]
      ]
    }],
    outline: [[-9382.14, -2344.64], [-9379.5, -2345.79], [-9381.52, -2350.43], [-9384.15, -2349.28]],
    doors: [
      { on: [[-9384.15, -2349.28], [-9382.14, -2344.64]], s: 2.53, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A farmhouse of before 1919 at Bahnhofstrasse 43 (three storeys in the Swiss building register, the lowest in the
    // slope; ridge -234.8; batch 7 of 11/1693/1033, 70 m²). No photograph shows it (Mapillary has no views here, and no
    // web image search could be run this round): a whitewashed rubble ground floor under dark logs, green shutters and a
    // carved balcony to the valley are guessed after the old farmhouses of Langwies (whitewashed rubble ground floors
    // under dark weathered logs, small windows with green shutters, a carved balcony to the valley, roofs of grey slabs).
    id: 'w1177116262', name: 'the farmhouse at Bahnhofstrasse 43',
    exclude: [{ x: -9369.5, z: -2307.1, r: 3 }],
    floor: -242.49, storey: 2.65, base: -243.54, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -239.84, colour: C.logs },
    parts: [
      { ring: [[-9366.34, -2300.95], [-9367.26, -2313.52], [-9372.77, -2313.11], [-9371.85, -2300.54]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9366.31, -234.79, -2307.37, -9366.81, -234.79, -2307.33, -9365.8, -237.52, -2300.49],
        [-9366.81, -234.79, -2307.33, -9372.32, -234.79, -2306.93, -9365.8, -237.52, -2300.49],
        [-9365.8, -237.52, -2300.49, -9372.32, -234.79, -2306.93, -9372.31, -237.52, -2300.01],
        [-9372.31, -237.52, -2300.01, -9372.32, -234.79, -2306.93, -9372.82, -234.79, -2306.89],
        [-9372.82, -234.79, -2306.89, -9372.32, -234.79, -2306.93, -9373.31, -237.52, -2313.58],
        [-9373.31, -237.52, -2313.58, -9372.32, -234.79, -2306.93, -9366.8, -237.52, -2314.06],
        [-9372.32, -234.79, -2306.93, -9366.81, -234.79, -2307.33, -9366.8, -237.52, -2314.06],
        [-9366.81, -234.79, -2307.33, -9366.31, -234.79, -2307.37, -9366.8, -237.52, -2314.06]
      ]
    }],
    outline: [[-9366.34, -2300.95], [-9367.26, -2313.52], [-9372.77, -2313.11], [-9371.85, -2300.54]],
    balconies: [
      { on: [[-9366.34, -2300.95], [-9367.26, -2313.52]], s0: 0.5, s1: 12, floors: [-239.84], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-9372.77, -2313.11], [-9371.85, -2300.54]], s: 6.3, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9368.65, -2308.1, -233.89]]
  },
  {
    // A house of 1996–2000 at Bahnhofstrasse 42 (two storeys in the Swiss building register; ridge -224.3; batch 5 of
    // 11/1693/1034, 94 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): white render under larch boards, brown shutters and a timber balcony to the valley are guessed after the
    // houses of the Underwis and the lower Bahnhofstrasse below the village (render under larch boards or dark logs, brown
    // or green shutters, timber balconies to the valley, roofs of dark sheet or grey slabs).
    id: 'w307635219', name: 'the house at Bahnhofstrasse 42',
    exclude: [{ x: -9354.7, z: -2356.7, r: 3 }],
    floor: -235.24, storey: 2.75, base: -236.29, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -229.74, colour: C.larch },
    parts: [
      { ring: [[-9354.56, -2349.46], [-9348.1, -2355.33], [-9355.86, -2363.85], [-9359.16, -2360.85], [-9358.05, -2359.63], [-9361.21, -2356.76]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9358.61, -224.32, -2352.42, -9357.87, -224.32, -2353.09, -9362.62, -226.4, -2356.82],
        [-9362.62, -226.4, -2356.82, -9357.87, -224.32, -2353.09, -9359.47, -226.4, -2359.7],
        [-9357.87, -224.32, -2353.09, -9351.41, -224.32, -2358.97, -9359.47, -226.4, -2359.7],
        [-9360.57, -226.97, -2360.91, -9359.47, -226.4, -2359.7, -9355.8, -226.97, -2365.26],
        [-9359.47, -226.4, -2359.7, -9351.41, -224.32, -2358.97, -9355.8, -226.97, -2365.26],
        [-9355.8, -226.97, -2365.26, -9351.41, -224.32, -2358.97, -9350.67, -224.32, -2359.64],
        [-9350.67, -224.32, -2359.64, -9351.41, -224.32, -2358.97, -9346.69, -226.97, -2355.27],
        [-9351.41, -224.32, -2358.97, -9357.87, -224.32, -2353.09, -9346.69, -226.97, -2355.27],
        [-9346.69, -226.97, -2355.27, -9357.87, -224.32, -2353.09, -9354.62, -226.97, -2348.04],
        [-9357.87, -224.32, -2353.09, -9358.61, -224.32, -2352.42, -9354.62, -226.97, -2348.04]
      ]
    }],
    outline: [[-9354.56, -2349.46], [-9348.1, -2355.33], [-9355.86, -2363.85], [-9359.16, -2360.85], [-9358.05, -2359.63], [-9361.21, -2356.76]],
    balconies: [
      { on: [[-9361.21, -2356.76], [-9354.56, -2349.46]], s0: 0.5, s1: 9.25, floors: [-232.49, -229.74], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9361.21, -2356.76], [-9354.56, -2349.46]], s: 4.94, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9355.23, -2354.28, -223.42]]
  },
  {
    // A farmhouse of before 1919 at Bahnhofstrasse 39 on the steep slope (three storeys in the Swiss building register,
    // the lowest in the slope; ridge -221.5; batch 2 of 11/1693/1033, 95 m², one volume under one roof over its small
    // neighbour too, which OpenStreetMap draws as two small buildings of their own). No photograph shows it (Mapillary has
    // no views here, and no web image search could be run this round): a whitewashed rubble ground floor under dark logs,
    // green shutters and a carved balcony to the valley are guessed after the old farmhouses of Langwies (whitewashed
    // rubble ground floors under dark weathered logs, small windows with green shutters, a carved balcony to the valley,
    // roofs of grey slabs).
    id: 'w1177116259', name: 'the farmhouse at Bahnhofstrasse 39',
    exclude: [{ x: -9346.3, z: -2321.7, r: 3 }],
    floor: -237.71, storey: 2.65, base: -238.76, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w307635209', 'w1177116258'],
    timber: { from: -235.06, colour: C.logs },
    parts: [
      { ring: [[-9350.9, -2316.51], [-9340.98, -2317.38], [-9341.82, -2326.92], [-9351.73, -2326.06]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9339.9, -224.8, -2316.47, -9346.06, -221.48, -2316.94, -9345.98, -221.48, -2315.94],
        [-9345.98, -221.48, -2315.94, -9346.06, -221.48, -2316.94, -9351.81, -224.8, -2315.43],
        [-9346.06, -221.48, -2316.94, -9346.9, -221.48, -2326.48, -9351.81, -224.8, -2315.43],
        [-9351.81, -224.8, -2315.43, -9346.9, -221.48, -2326.48, -9352.82, -224.8, -2326.97],
        [-9352.82, -224.8, -2326.97, -9346.9, -221.48, -2326.48, -9346.99, -221.48, -2327.48],
        [-9346.99, -221.48, -2327.48, -9346.9, -221.48, -2326.48, -9340.91, -224.8, -2328.01],
        [-9346.9, -221.48, -2326.48, -9346.06, -221.48, -2316.94, -9340.91, -224.8, -2328.01],
        [-9346.06, -221.48, -2316.94, -9339.9, -224.8, -2316.47, -9340.91, -224.8, -2328.01]
      ]
    }],
    outline: [[-9350.9, -2316.51], [-9340.98, -2317.38], [-9341.82, -2326.92], [-9351.73, -2326.06]],
    balconies: [
      { on: [[-9350.9, -2316.51], [-9340.98, -2317.38]], s0: 0.5, s1: 9.25, floors: [-235.06, -232.41, -229.76, -227.11], depth: 1.1, rail: 'carved' },
      { on: [[-9351.73, -2326.06], [-9350.9, -2316.51]], s0: 5, s1: 9, floors: [-235.06], depth: 1.1, rail: 'carved' },
      { on: [[-9351.73, -2326.06], [-9350.9, -2316.51]], s0: 3, s1: 9, floors: [-232.41], depth: 1.1, rail: 'carved' },
      { on: [[-9351.73, -2326.06], [-9350.9, -2316.51]], s0: 0.5, s1: 9, floors: [-229.76, -227.11], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-9341.82, -2326.92], [-9351.73, -2326.06]], s: 4.97, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9345.44, -2320.06, -220.58]]
  },
  {
    // A house of 1946–60 at Bahnhofstrasse 40 (three storeys in the Swiss building register; ridge -217.5; batch 10 of
    // 11/1693/1033, 90 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): cream render under larch boards, brown shutters and timber balconies to the valley are guessed after the
    // houses of the Underwis and the lower Bahnhofstrasse below the village (render under larch boards or dark logs, brown
    // or green shutters, timber balconies to the valley, roofs of dark sheet or grey slabs).
    id: 'w307635210', name: 'the house at Bahnhofstrasse 40',
    exclude: [{ x: -9330.6, z: -2350.7, r: 3 }],
    floor: -230.27, storey: 3.29, base: -231.32, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -223.69, colour: C.larch },
    parts: [
      { ring: [[-9325.68, -2346.7], [-9323.51, -2351.4], [-9334.22, -2356.36], [-9337.77, -2348.7], [-9329.62, -2344.92], [-9328.25, -2347.89]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9334.02, -217.53, -2345.86, -9333.6, -217.53, -2346.76, -9339.1, -220.37, -2348.21],
        [-9339.1, -220.37, -2348.21, -9333.6, -217.53, -2346.76, -9334.71, -220.37, -2357.69],
        [-9333.6, -217.53, -2346.76, -9330.05, -217.52, -2354.43, -9334.71, -220.37, -2357.69],
        [-9334.71, -220.37, -2357.69, -9330.05, -217.52, -2354.43, -9329.63, -217.52, -2355.33],
        [-9329.63, -217.52, -2355.33, -9330.05, -217.52, -2354.43, -9322.18, -220.37, -2351.88],
        [-9325.2, -220.37, -2345.38, -9322.18, -220.37, -2351.88, -9327.76, -219.39, -2346.56],
        [-9322.18, -220.37, -2351.88, -9330.05, -217.52, -2354.43, -9327.76, -219.39, -2346.56],
        [-9330.05, -217.52, -2354.43, -9333.6, -217.53, -2346.76, -9327.76, -219.39, -2346.56],
        [-9327.76, -219.39, -2346.56, -9333.6, -217.53, -2346.76, -9329.14, -219.39, -2343.59],
        [-9333.6, -217.53, -2346.76, -9334.02, -217.53, -2345.86, -9329.14, -219.39, -2343.59]
      ]
    }],
    outline: [[-9325.68, -2346.7], [-9323.51, -2351.4], [-9334.22, -2356.36], [-9337.77, -2348.7], [-9329.62, -2344.92], [-9328.25, -2347.89]],
    balconies: [
      { on: [[-9334.22, -2356.36], [-9337.77, -2348.7]], s0: 0.5, s1: 7.75, floors: [-226.98, -223.69], depth: 1.3, rail: 'timber' },
      { on: [[-9337.77, -2348.7], [-9329.62, -2344.92]], s0: 0.5, s1: 8.25, floors: [-226.98, -223.69], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9325.68, -2346.7], [-9323.51, -2351.4]], s: 2.59, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9331.67, -2348.8, -216.62]]
  },
  {
    // A house of 1946–60 at Alte Gasse 3 (two storeys in the Swiss building register; ridge -217.7; batch 6 of
    // 11/1693/1034, 72 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): off-white render under dark logs, green shutters and a timber balcony to the valley are guessed after the
    // houses of the Underwis and the lower Bahnhofstrasse below the village (render under larch boards or dark logs, brown
    // or green shutters, timber balconies to the valley, roofs of dark sheet or grey slabs).
    id: 'w307635213', name: 'the house at Alte Gasse 3',
    exclude: [{ x: -9318.5, z: -2370.6, r: 3 }],
    floor: -228.36, storey: 2.71, base: -229.41, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -222.94, colour: C.logs },
    parts: [
      { ring: [[-9313.73, -2366.76], [-9313.94, -2374.74], [-9323.22, -2374.49], [-9323.02, -2366.91]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9324.25, -220.33, -2375.46, -9318.58, -217.67, -2374.61, -9318.61, -217.67, -2375.61],
        [-9318.61, -217.67, -2375.61, -9318.58, -217.67, -2374.61, -9312.97, -220.16, -2375.76],
        [-9318.58, -217.67, -2374.61, -9318.38, -217.67, -2366.83, -9312.97, -220.16, -2375.76],
        [-9312.97, -220.16, -2375.76, -9318.38, -217.67, -2366.83, -9312.7, -220.16, -2365.74],
        [-9312.7, -220.16, -2365.74, -9318.38, -217.67, -2366.83, -9318.35, -217.67, -2365.83],
        [-9318.35, -217.67, -2365.83, -9318.38, -217.67, -2366.83, -9324, -220.33, -2365.93],
        [-9318.38, -217.67, -2366.83, -9318.58, -217.67, -2374.61, -9324, -220.33, -2365.93],
        [-9318.58, -217.67, -2374.61, -9324.25, -220.33, -2375.46, -9324, -220.33, -2365.93]
      ]
    }],
    outline: [[-9313.73, -2366.76], [-9313.94, -2374.74], [-9323.22, -2374.49], [-9323.02, -2366.91]],
    balconies: [
      { on: [[-9323.22, -2374.49], [-9323.02, -2366.91]], s0: 0.5, s1: 7, floors: [-225.65, -222.94], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9313.94, -2374.74], [-9323.22, -2374.49]], s: 4.64, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9319.42, -2372.16, -216.77]]
  },
  {
    // The Müllershaus at Alte Gasse 1, the old mill house at the lane's foot (before 1919, three storeys in the Swiss
    // building register, which names it; the meadow north of it is the Müllersch Hus of swissNAMES3D; ridge -213.7; batch
    // 1 of 11/1693/1034, 77 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run
    // this round): a whitewashed rubble ground floor under dark logs, green shutters and a carved balcony to the valley
    // are guessed after the old farmhouses of Langwies (whitewashed rubble ground floors under dark weathered logs, small
    // windows with green shutters, a carved balcony to the valley, roofs of grey slabs).
    id: 'w307635193', name: 'the Müllershaus',
    exclude: [{ x: -9298, z: -2364.5, r: 3 }],
    floor: -225.12, storey: 3.01, base: -226.17, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -222.11, colour: C.logs },
    parts: [
      { ring: [[-9295.29, -2358.84], [-9292.23, -2366.65], [-9300.83, -2370.02], [-9303.89, -2362.21]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9296.19, -213.69, -2369.28, -9296.56, -213.69, -2368.35, -9290.93, -216.18, -2367.22],
        [-9296.56, -213.69, -2368.35, -9299.62, -213.69, -2360.53, -9290.93, -216.18, -2367.22],
        [-9290.93, -216.18, -2367.22, -9299.62, -213.69, -2360.53, -9294.73, -216.18, -2357.54],
        [-9294.73, -216.18, -2357.54, -9299.62, -213.69, -2360.53, -9299.98, -213.69, -2359.6],
        [-9299.98, -213.69, -2359.6, -9299.62, -213.69, -2360.53, -9305.19, -216.18, -2361.64],
        [-9305.19, -216.18, -2361.64, -9299.62, -213.69, -2360.53, -9301.39, -216.18, -2371.32],
        [-9299.62, -213.69, -2360.53, -9296.56, -213.69, -2368.35, -9301.39, -216.18, -2371.32],
        [-9296.56, -213.69, -2368.35, -9296.19, -213.69, -2369.28, -9301.39, -216.18, -2371.32]
      ]
    }],
    outline: [[-9295.29, -2358.84], [-9292.23, -2366.65], [-9300.83, -2370.02], [-9303.89, -2362.21]],
    balconies: [
      { on: [[-9300.83, -2370.02], [-9303.89, -2362.21]], s0: 0.5, s1: 7.75, floors: [-222.11, -219.1], depth: 1.1, rail: 'carved' },
      { on: [[-9303.89, -2362.21], [-9295.29, -2358.84]], s0: 0.5, s1: 8.5, floors: [-222.11, -219.1], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-9292.23, -2366.65], [-9300.83, -2370.02]], s: 4.62, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9298.35, -2366.22, -212.79]]
  },
  {
    // Müllershausen, the block of flats of 1981–85 at Bahnhofstrasse 37 (four storeys in the Swiss building register,
    // which names it; ridge -213.9; batch 3 of 11/1693/1033, 146 m², its stair tower and the stacked balconies along its
    // long sides flat-roofed volumes of their own). No photograph shows it (Mapillary has no views here, and no web image
    // search could be run this round): white render under a top storey of larch boards, brown shutters and timber
    // balconies are guessed after the houses of the Underwis and the lower Bahnhofstrasse below the village (render under
    // larch boards or dark logs, brown or green shutters, timber balconies to the valley, roofs of dark sheet or grey
    // slabs).
    id: 'w307635218', name: 'Müllershausen',
    exclude: [{ x: -9307.4, z: -2333.6, r: 3 }, { x: -9311.6, z: -2330.6, r: 3 }, { x: -9307.7, z: -2335, r: 3 }, { x: -9301.4, z: -2336.2, r: 3 }, { x: -9309.5, z: -2337.1, r: 3 }],
    floor: -231.05, storey: 2.75, base: -232.1, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -220.05, colour: C.larch },
    parts: [
      { ring: [[-9316.7, -2332.18], [-9316.79, -2332.12], [-9313.32, -2326.51], [-9308.02, -2329.79], [-9308.15, -2330], [-9311.88, -2327.7], [-9314.96, -2332.7], [-9316.45, -2331.78]], top: -220.78, stack: true, rail: 'timber' },
      { ring: [[-9302.36, -2339.71], [-9300.94, -2340.59], [-9298.07, -2335.93], [-9299.49, -2335.06]], top: -220.78, stack: true, rail: 'timber' },
      { ring: [[-9313.44, -2333.64], [-9315.18, -2332.57], [-9311.96, -2327.36], [-9308.02, -2329.79], [-9308.55, -2330.64], [-9310.75, -2329.28]], top: -215.79 },
      { ring: [[-9317.74, -2333.88], [-9318.59, -2333.36], [-9314.08, -2326.05], [-9308.02, -2329.79], [-9308.15, -2330], [-9313.24, -2326.86], [-9316.33, -2331.86], [-9316.45, -2331.78]], top: -222.89, stack: true, rail: 'timber' },
      { ring: [[-9299.49, -2335.06], [-9299.62, -2335.27], [-9298.41, -2336.01], [-9301.16, -2340.45], [-9300.28, -2340.99], [-9301.92, -2343.65], [-9301.4, -2343.97], [-9296.89, -2336.66]], top: -222.89, stack: true, rail: 'timber' },
      { ring: [[-9303.4, -2333.37], [-9301.21, -2334.72], [-9303.76, -2338.85], [-9302.15, -2339.84], [-9299.08, -2334.87], [-9302.88, -2332.52]], top: -217.99 },
      { ring: [[-9307.79, -2329.42], [-9302.84, -2332.47], [-9303.4, -2333.37], [-9301.21, -2334.72], [-9303.76, -2338.85], [-9300.28, -2340.99], [-9302.72, -2344.94], [-9318.75, -2335.52], [-9316.45, -2331.78], [-9313.44, -2333.64], [-9310.75, -2329.28], [-9308.55, -2330.64]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9304.52, -213.89, -2330.27, -9305.04, -213.89, -2331.12, -9308.12, -215.21, -2328.04],
        [-9308.12, -215.21, -2328.04, -9305.04, -213.89, -2331.12, -9308.87, -215.21, -2329.26],
        [-9311.07, -216.01, -2327.9, -9308.87, -215.21, -2329.26, -9313.77, -216.01, -2332.26],
        [-9308.87, -215.21, -2329.26, -9305.04, -213.89, -2331.12, -9313.77, -216.01, -2332.26],
        [-9305.04, -213.89, -2331.12, -9310.69, -213.89, -2340.26, -9313.77, -216.01, -2332.26],
        [-9316.77, -217.11, -2330.41, -9313.77, -216.01, -2332.26, -9320.14, -217.11, -2335.86],
        [-9313.77, -216.01, -2332.26, -9310.69, -213.89, -2340.26, -9320.14, -217.11, -2335.86],
        [-9320.14, -217.11, -2335.86, -9310.69, -213.89, -2340.26, -9311.21, -213.89, -2341.11],
        [-9311.21, -213.89, -2341.11, -9310.69, -213.89, -2340.26, -9302.38, -217.29, -2346.3],
        [-9298.91, -217.29, -2340.67, -9302.38, -217.29, -2346.3, -9302.38, -215.93, -2338.52],
        [-9302.38, -217.29, -2346.3, -9310.69, -213.89, -2340.26, -9302.38, -215.93, -2338.52],
        [-9310.69, -213.89, -2340.26, -9305.04, -213.89, -2331.12, -9302.38, -215.93, -2338.52],
        [-9299.84, -215.93, -2334.4, -9302.38, -215.93, -2338.52, -9302.02, -215.08, -2333.05],
        [-9302.38, -215.93, -2338.52, -9305.04, -213.89, -2331.12, -9302.02, -215.08, -2333.05],
        [-9302.02, -215.08, -2333.05, -9305.04, -213.89, -2331.12, -9301.47, -215.08, -2332.15],
        [-9305.04, -213.89, -2331.12, -9304.52, -213.89, -2330.27, -9301.47, -215.08, -2332.15]
      ]
    }],
    outline: [[-9307.79, -2329.42], [-9302.84, -2332.47], [-9302.87, -2332.52], [-9299.08, -2334.87], [-9299.28, -2335.19], [-9296.89, -2336.66], [-9301.4, -2343.97], [-9301.92, -2343.65], [-9302.72, -2344.94], [-9318.75, -2335.52], [-9317.74, -2333.88], [-9318.59, -2333.36], [-9314.08, -2326.05], [-9308.02, -2329.79]],
    balconies: [
      { on: [[-9311.96, -2327.36], [-9308.02, -2329.79]], s0: 0.5, s1: 4, floors: [-225.55, -222.8, -220.05], depth: 1.3, rail: 'timber' },
      { on: [[-9302.88, -2332.52], [-9299.08, -2334.87]], s0: 0.5, s1: 3.75, floors: [-228.3, -225.55, -222.8], depth: 1.3, rail: 'timber' },
      { on: [[-9307.79, -2329.42], [-9302.84, -2332.47]], s0: 2.5, s1: 5.25, floors: [-228.3], depth: 1.3, rail: 'timber' },
      { on: [[-9307.79, -2329.42], [-9302.84, -2332.47]], s0: 0.5, s1: 5.25, floors: [-225.55, -222.8, -220.05, -217.3], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9302.72, -2344.94], [-9318.75, -2335.52]], s: 9.3, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9306.1, -2334.54, -212.99]]
  },
  {
    // Haus Brüggli at Bahnhofstrasse 35 by the bridge over the stream (1996–2000, two storeys in the Swiss building
    // register, which names it; ridge -209.8; batch 1 of 11/1694/1034, 65 m²). No photograph shows it (Mapillary has no
    // views here, and no web image search could be run this round): cream render under larch boards, brown shutters and a
    // timber balcony to the valley are guessed after the houses of the Underwis and the lower Bahnhofstrasse below the
    // village (render under larch boards or dark logs, brown or green shutters, timber balconies to the valley, roofs of
    // dark sheet or grey slabs).
    id: 'w214121749', name: 'Haus Brüggli',
    exclude: [{ x: -9263.3, z: -2361.7, r: 3 }],
    floor: -226.17, storey: 2.8, base: -227.22, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -214.97, colour: C.larch },
    parts: [
      { ring: [[-9259.45, -2365.84], [-9267.91, -2365.07], [-9267.22, -2357.43], [-9258.76, -2358.2]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9268.13, -212.03, -2356.34, -9263.08, -209.78, -2357.8, -9269, -212.03, -2365.97],
        [-9263.08, -209.78, -2357.8, -9263.77, -209.78, -2365.44, -9269, -212.03, -2365.97],
        [-9269, -212.03, -2365.97, -9263.77, -209.78, -2365.44, -9263.86, -209.78, -2366.44],
        [-9263.86, -209.78, -2366.44, -9263.77, -209.78, -2365.44, -9258.55, -212.27, -2366.92],
        [-9258.55, -212.27, -2366.92, -9263.77, -209.78, -2365.44, -9257.68, -212.27, -2357.29],
        [-9263.77, -209.78, -2365.44, -9263.08, -209.78, -2357.8, -9257.68, -212.27, -2357.29],
        [-9257.68, -212.27, -2357.29, -9263.08, -209.78, -2357.8, -9262.99, -209.78, -2356.81],
        [-9263.08, -209.78, -2357.8, -9268.13, -212.03, -2356.34, -9262.99, -209.78, -2356.81]
      ]
    }],
    outline: [[-9259.45, -2365.84], [-9267.91, -2365.07], [-9267.22, -2357.43], [-9258.76, -2358.2]],
    balconies: [
      { on: [[-9267.22, -2357.43], [-9258.76, -2358.2]], s0: 1.5, s1: 7.75, floors: [-223.37], depth: 1.3, rail: 'timber' },
      { on: [[-9267.22, -2357.43], [-9258.76, -2358.2]], s0: 0.5, s1: 7.75, floors: [-220.57, -217.77, -214.97], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9259.45, -2365.84], [-9267.91, -2365.07]], s: 4.25, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9264.45, -2362.99, -208.88]]
  },
  {
    // The smaller of the two houses of 1971–80 at Underwis 17 (two storeys in the Swiss building register; ridge -225.4;
    // batch 4 of 11/1693/1033, 61 m²). No photograph shows it (Mapillary has no views here, and no web image search could
    // be run this round): cream render under larch boards, brown shutters and a timber balcony to the valley are guessed
    // after the houses of the Underwis and the lower Bahnhofstrasse below the village (render under larch boards or dark
    // logs, brown or green shutters, timber balconies to the valley, roofs of dark sheet or grey slabs).
    id: 'w307635199', name: 'the house at Underwis 17',
    exclude: [{ x: -9334.4, z: -2284.2, r: 3 }],
    floor: -235.37, storey: 2.79, base: -236.42, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -229.79, colour: C.larch },
    parts: [
      { ring: [[-9335.99, -2278.85], [-9329.15, -2282.38], [-9332.81, -2289.47], [-9339.65, -2285.95]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9337.77, -225.44, -2282.31, -9330.93, -225.44, -2285.83, -9340.66, -226.86, -2286.27],
        [-9340.66, -226.86, -2286.27, -9330.93, -225.44, -2285.83, -9332.49, -226.86, -2290.48],
        [-9332.49, -226.86, -2290.48, -9330.93, -225.44, -2285.83, -9330.27, -225.44, -2286.17],
        [-9330.27, -225.44, -2286.17, -9330.93, -225.44, -2285.83, -9328.14, -226.86, -2282.05],
        [-9330.93, -225.44, -2285.83, -9337.77, -225.44, -2282.31, -9328.14, -226.86, -2282.05],
        [-9328.14, -226.86, -2282.05, -9337.77, -225.44, -2282.31, -9336.31, -226.86, -2277.84],
        [-9336.31, -226.86, -2277.84, -9337.77, -225.44, -2282.31, -9338.44, -225.44, -2281.96],
        [-9337.77, -225.44, -2282.31, -9340.66, -226.86, -2286.27, -9338.44, -225.44, -2281.96]
      ]
    }],
    outline: [[-9335.99, -2278.85], [-9329.15, -2282.38], [-9332.81, -2289.47], [-9339.65, -2285.95]],
    balconies: [
      { on: [[-9339.65, -2285.95], [-9335.99, -2278.85]], s0: 0.5, s1: 7.25, floors: [-232.58, -229.79], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9335.99, -2278.85], [-9329.15, -2282.38]], s: 3.85, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9333.54, -2285.5, -224.54]]
  },
  {
    // The bigger of the two houses of 1971–80 at Underwis 17 (two storeys in the Swiss building register; ridge -220.1;
    // batch 1 of 11/1693/1033, 99 m²). No photograph shows it (Mapillary has no views here, and no web image search could
    // be run this round): white render under larch boards, green shutters and a timber balcony to the valley are guessed
    // after the houses of the Underwis and the lower Bahnhofstrasse below the village (render under larch boards or dark
    // logs, brown or green shutters, timber balconies to the valley, roofs of dark sheet or grey slabs).
    id: 'w214121753', name: 'the chalet at Underwis 17',
    exclude: [{ x: -9309.5, z: -2289.7, r: 3 }],
    floor: -233.13, storey: 2.65, base: -234.18, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -225.18, colour: C.larch },
    parts: [
      { ring: [[-9308.39, -2282.71], [-9302.59, -2290.62], [-9310.73, -2296.58], [-9316.53, -2288.67]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9313.34, -220.09, -2284.48, -9312.45, -220.09, -2285.69, -9318.62, -222.93, -2288.35],
        [-9318.62, -222.93, -2288.35, -9312.45, -220.09, -2285.69, -9311.05, -222.93, -2298.68],
        [-9312.45, -220.09, -2285.69, -9306.65, -220.09, -2293.59, -9311.05, -222.93, -2298.68],
        [-9311.05, -222.93, -2298.68, -9306.65, -220.09, -2293.59, -9305.76, -220.09, -2294.8],
        [-9305.76, -220.09, -2294.8, -9306.65, -220.09, -2293.59, -9300.5, -222.46, -2290.94],
        [-9306.65, -220.09, -2293.59, -9312.45, -220.09, -2285.69, -9300.5, -222.46, -2290.94],
        [-9300.5, -222.46, -2290.94, -9312.45, -220.09, -2285.69, -9308.07, -222.46, -2280.61],
        [-9312.45, -220.09, -2285.69, -9313.34, -220.09, -2284.48, -9308.07, -222.46, -2280.61]
      ]
    }],
    outline: [[-9308.39, -2282.71], [-9302.59, -2290.62], [-9310.73, -2296.58], [-9316.53, -2288.67]],
    balconies: [
      { on: [[-9310.73, -2296.58], [-9316.53, -2288.67]], s0: 0.5, s1: 9.25, floors: [-230.48, -227.83, -225.18], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9316.53, -2288.67], [-9308.39, -2282.71]], s: 5.04, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9309.96, -2287.56, -219.19]]
  },
  {
    // The farmhouse of before 1919 at Underwis 15 (three storeys in the Swiss building register, the lowest in the slope;
    // ridge -219.1; batch 0 of 11/1693/1033, 113 m²). No photograph shows it (Mapillary has no views here, and no web
    // image search could be run this round): a whitewashed rubble ground floor under dark logs, green shutters and a
    // carved balcony to the valley are guessed after the old farmhouses of Langwies (whitewashed rubble ground floors
    // under dark weathered logs, small windows with green shutters, a carved balcony to the valley, roofs of grey slabs).
    id: 'w307635222', name: 'the farmhouse at Underwis 15',
    exclude: [{ x: -9293, z: -2305.5, r: 3 }],
    floor: -232.37, storey: 3.17, base: -233.42, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -229.2, colour: C.logs },
    parts: [
      { ring: [[-9285.68, -2306.06], [-9284.59, -2305.23], [-9287.93, -2300.83], [-9288.59, -2301.33], [-9291.05, -2298.1], [-9293.42, -2299.91], [-9293.1, -2300.35], [-9301.48, -2307.06], [-9297.11, -2312.81], [-9292.33, -2309.01]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9291.95, -219.07, -2308.7, -9296.33, -219.07, -2302.94, -9289.06, -220.58, -2306.39],
        [-9296.33, -219.07, -2302.94, -9293.49, -220.55, -2300.66, -9289.06, -220.58, -2306.39],
        [-9289.06, -220.58, -2306.39, -9293.49, -220.55, -2300.66, -9293.48, -220.56, -2300.65],
        [-9293.49, -220.55, -2300.66, -9296.33, -219.07, -2302.94, -9293.49, -220.55, -2300.65],
        [-9293.79, -220.55, -2300.26, -9293.49, -220.55, -2300.65, -9296.64, -219.07, -2302.54],
        [-9293.49, -220.55, -2300.65, -9296.33, -219.07, -2302.94, -9296.64, -219.07, -2302.54],
        [-9296.64, -219.07, -2302.54, -9296.33, -219.07, -2302.94, -9302.17, -222.75, -2306.97],
        [-9296.33, -219.07, -2302.94, -9291.95, -219.07, -2308.7, -9302.17, -222.75, -2306.97],
        [-9302.17, -222.75, -2306.97, -9291.95, -219.07, -2308.7, -9297.2, -222.75, -2313.53],
        [-9297.2, -222.75, -2313.53, -9291.95, -219.07, -2308.7, -9291.65, -219.07, -2309.1],
        [-9291.65, -219.07, -2309.1, -9291.95, -219.07, -2308.7, -9288.76, -220.58, -2306.78],
        [-9291.95, -219.07, -2308.7, -9289.06, -220.58, -2306.39, -9288.76, -220.58, -2306.78],
        [-9287.67, -220.58, -2308.21, -9288.76, -220.58, -2306.78, -9283.89, -222.51, -2305.33],
        [-9288.76, -220.58, -2306.78, -9289.06, -220.58, -2306.39, -9283.89, -222.51, -2305.33],
        [-9287.83, -222.51, -2300.13, -9283.89, -222.51, -2305.33, -9288.49, -222.17, -2300.63],
        [-9283.89, -222.51, -2305.33, -9289.06, -220.58, -2306.39, -9288.49, -222.17, -2300.63],
        [-9289.06, -220.58, -2306.39, -9293.48, -220.56, -2300.65, -9288.49, -222.17, -2300.63],
        [-9288.49, -222.17, -2300.63, -9293.48, -220.56, -2300.65, -9290.95, -222.17, -2297.4],
        [-9294.12, -220.56, -2299.81, -9290.95, -222.17, -2297.4, -9293.78, -220.56, -2300.25],
        [-9290.95, -222.17, -2297.4, -9293.48, -220.56, -2300.65, -9293.78, -220.56, -2300.25]
      ]
    }],
    steps: [
      [-9288.99, -221.61, -2306.33, -9289.05, -221.59, -2306.39, -9288.99, -220.61, -2306.33],
      [-9288.99, -220.61, -2306.33, -9289.05, -221.59, -2306.39, -9289.06, -220.58, -2306.39],
      [-9289.05, -221.59, -2306.39, -9289.13, -221.56, -2306.45, -9289.06, -220.58, -2306.39],
      [-9289.06, -220.58, -2306.39, -9289.13, -221.56, -2306.45, -9291.95, -219.07, -2308.7],
      [-9289.13, -221.56, -2306.45, -9292.33, -222.76, -2309, -9291.95, -219.07, -2308.7],
      [-9291.95, -219.07, -2308.7, -9292.33, -222.76, -2309, -9297.11, -222.49, -2312.82],
      [-9284.59, -222.31, -2305.23, -9285.68, -222.41, -2306.06, -9287.58, -220.78, -2307.51],
      [-9285.68, -222.41, -2306.06, -9287.58, -221.7, -2307.51, -9287.58, -220.78, -2307.51],
      [-9287.58, -220.78, -2307.51, -9287.58, -221.7, -2307.51, -9288.67, -220.78, -2306.07],
      [-9287.58, -221.7, -2307.51, -9288.67, -221.73, -2306.07, -9288.67, -220.78, -2306.07],
      [-9288.67, -221.73, -2306.07, -9288.99, -221.61, -2306.33, -9288.67, -220.78, -2306.07],
      [-9288.99, -221.61, -2306.33, -9288.99, -220.61, -2306.33, -9288.67, -220.78, -2306.07]
    ],
    outline: [[-9285.68, -2306.06], [-9284.59, -2305.23], [-9287.93, -2300.83], [-9288.59, -2301.33], [-9291.05, -2298.1], [-9293.42, -2299.91], [-9293.1, -2300.35], [-9301.48, -2307.06], [-9297.11, -2312.81], [-9292.33, -2309.01]],
    balconies: [
      { on: [[-9297.11, -2312.81], [-9301.48, -2307.06]], s0: 0.5, s1: 6.5, floors: [-229.2, -226.03], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-9297.11, -2312.81], [-9301.48, -2307.06]], s: 3.61, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9294.18, -2304.29, -218.17]]
  },
  {
    // The barn of before 1919 of the farm at Underwis 15, east of the farmhouse (the register gives the farm's two
    // buildings the one number; ridge -221.2; batch 3 of 11/1694/1033, 88 m²). No photograph shows it (Mapillary has no
    // views here, and no web image search could be run this round): dark boards over a rubble foot with a row of small
    // stable windows and hay doors are guessed after the farms on the slope over the Arosastrasse (whitewashed rubble
    // ground floors under dark logs, dark barns of boards on rubble feet, roofs of grey slabs or dark sheet).
    id: 'w1513978082', name: 'the barn at Underwis 15',
    exclude: [{ x: -9285, z: -2313, r: 3 }],
    floor: -231.99, storey: 3.08, base: -233.04, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -228.91, colour: C.barn },
    winUpTo: -228.91,
    parts: [
      { ring: [[-9292.33, -2309.01], [-9283.42, -2319.35], [-9278.15, -2314.81], [-9285.68, -2306.06]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9277.09, -222.24, -2314.89, -9280.32, -221.18, -2316.68, -9285.08, -222.24, -2305.61],
        [-9285.08, -222.24, -2305.61, -9280.32, -221.18, -2316.68, -9285.68, -222.02, -2306.06],
        [-9285.68, -222.02, -2306.06, -9280.32, -221.18, -2316.68, -9287.58, -221.32, -2307.51],
        [-9288.67, -221.35, -2306.07, -9287.58, -221.32, -2307.51, -9288.99, -221.23, -2306.33],
        [-9288.99, -221.23, -2306.33, -9287.58, -221.32, -2307.51, -9289.05, -221.21, -2306.39],
        [-9289.05, -221.21, -2306.39, -9287.58, -221.32, -2307.51, -9289.13, -221.18, -2306.45],
        [-9287.58, -221.32, -2307.51, -9280.32, -221.18, -2316.68, -9289.13, -221.18, -2306.45],
        [-9289.13, -221.18, -2306.45, -9280.32, -221.18, -2316.68, -9292.33, -222.38, -2309],
        [-9292.92, -222.6, -2309.47, -9292.33, -222.38, -2309, -9283.5, -222.6, -2320.41],
        [-9292.33, -222.38, -2309, -9280.32, -221.18, -2316.68, -9283.5, -222.6, -2320.41],
        [-9283.5, -222.6, -2320.41, -9280.32, -221.18, -2316.68, -9279.83, -221.18, -2317.25],
        [-9280.32, -221.18, -2316.68, -9277.09, -222.24, -2314.89, -9279.83, -221.18, -2317.25]
      ]
    }],
    outline: [[-9292.33, -2309.01], [-9283.42, -2319.35], [-9278.15, -2314.81], [-9285.68, -2306.06]],
    doors: [
      { on: [[-9283.42, -2319.35], [-9292.33, -2309.01]], s: 6.82, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A small house of before 1919 at Underwis 10 (two storeys in the Swiss building register; ridge -219.1; batch 5 of
    // 11/1694/1033, 41 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): a whitewashed rubble ground floor under dark logs and brown shutters are guessed after the old farmhouses of
    // Langwies (whitewashed rubble ground floors under dark weathered logs, small windows with green shutters, a carved
    // balcony to the valley, roofs of grey slabs).
    id: 'w307635194', name: 'the house at Underwis 10',
    exclude: [{ x: -9283.6, z: -2344.1, r: 3 }],
    floor: -229.69, storey: 2.77, base: -230.74, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -226.92, colour: C.logs },
    parts: [
      { ring: [[-9283.87, -2348], [-9284.72, -2346.18], [-9286.68, -2347.1], [-9288.35, -2343.55], [-9281.37, -2340.27], [-9278.85, -2345.64]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9280.88, -219.07, -2347.42, -9281.19, -219.07, -2346.74, -9277.85, -220.26, -2346],
        [-9281.19, -219.07, -2346.74, -9283.72, -219.07, -2341.38, -9277.85, -220.26, -2346],
        [-9277.85, -220.26, -2346, -9283.72, -219.07, -2341.38, -9281.01, -220.26, -2339.28],
        [-9281.01, -220.26, -2339.28, -9283.72, -219.07, -2341.38, -9284.04, -219.07, -2340.7],
        [-9284.04, -219.07, -2340.7, -9283.72, -219.07, -2341.38, -9289.35, -221.32, -2343.19],
        [-9287.04, -221.32, -2348.1, -9289.35, -221.32, -2343.19, -9285.08, -220.49, -2347.18],
        [-9289.35, -221.32, -2343.19, -9283.72, -219.07, -2341.38, -9285.08, -220.49, -2347.18],
        [-9283.72, -219.07, -2341.38, -9281.19, -219.07, -2346.74, -9285.08, -220.49, -2347.18],
        [-9285.08, -220.49, -2347.18, -9281.19, -219.07, -2346.74, -9284.23, -220.49, -2349],
        [-9281.19, -219.07, -2346.74, -9280.88, -219.07, -2347.42, -9284.23, -220.49, -2349]
      ]
    }],
    outline: [[-9283.87, -2348], [-9284.72, -2346.18], [-9286.68, -2347.1], [-9288.35, -2343.55], [-9281.37, -2340.27], [-9278.85, -2345.64]],
    doors: [
      { on: [[-9281.37, -2340.27], [-9278.85, -2345.64]], s: 2.97, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9282.8, -2345.45, -218.17]]
  },
  {
    // A house of 2001–05 at Underwis 11 (three storeys in the Swiss building register; ridge -218.5; batches 4 and 1 of
    // 11/1694/1033, 98 m², its entrance wing on the north under a roof of its own). No photograph shows it (Mapillary has
    // no views here, and no web image search could be run this round): off-white render under fresh larch boards,
    // anthracite frames without shutters and timber balconies to the valley are guessed after the houses of the Underwis
    // and the lower Bahnhofstrasse below the village (render under larch boards or dark logs, brown or green shutters,
    // timber balconies to the valley, roofs of dark sheet or grey slabs).
    id: 'w214121728', name: 'the house at Underwis 11',
    exclude: [{ x: -9272.7, z: -2327.7, r: 3 }, { x: -9268.2, z: -2323.2, r: 3 }],
    floor: -229.94, storey: 3.11, base: -230.99, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -223.72, colour: C.freshLarch },
    parts: [
      { ring: [[-9278.75, -2328.67], [-9273.77, -2321.65], [-9266.68, -2326.69], [-9271.66, -2333.7]], roof: 0 },
      { ring: [[-9267.02, -2326.45], [-9271.75, -2323.09], [-9269.45, -2319.86], [-9264.72, -2323.21]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9277.22, -218.46, -2324.78, -9276.4, -218.46, -2325.36, -9280.14, -220.64, -2328.91],
        [-9280.14, -220.64, -2328.91, -9276.4, -218.46, -2325.36, -9271.42, -220.64, -2335.09],
        [-9276.4, -218.46, -2325.36, -9269.31, -218.46, -2330.39, -9271.42, -220.64, -2335.09],
        [-9271.42, -220.64, -2335.09, -9269.31, -218.46, -2330.39, -9268.49, -218.46, -2330.97],
        [-9268.49, -218.46, -2330.97, -9269.31, -218.46, -2330.39, -9265.29, -220.64, -2326.45],
        [-9269.31, -218.46, -2330.39, -9276.4, -218.46, -2325.36, -9265.29, -220.64, -2326.45],
        [-9265.29, -220.64, -2326.45, -9276.4, -218.46, -2325.36, -9274.01, -220.64, -2320.26],
        [-9276.4, -218.46, -2325.36, -9277.22, -218.46, -2324.78, -9274.01, -220.64, -2320.26]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-9267.02, -221.17, -2326.45, -9267.42, -221.17, -2326.16, -9264.72, -221.97, -2323.21],
        [-9267.42, -221.17, -2326.16, -9271.34, -221.17, -2323.38, -9264.72, -221.97, -2323.21],
        [-9264.72, -221.97, -2323.21, -9271.34, -221.17, -2323.38, -9269.45, -221.97, -2319.86],
        [-9271.34, -221.17, -2323.38, -9271.75, -221.17, -2323.09, -9269.45, -221.97, -2319.86]
      ]
    }],
    outline: [[-9278.75, -2328.67], [-9273.77, -2321.65], [-9271.75, -2323.09], [-9269.45, -2319.86], [-9264.72, -2323.21], [-9267.02, -2326.45], [-9266.68, -2326.69], [-9271.66, -2333.7]],
    balconies: [
      { on: [[-9278.75, -2328.67], [-9273.77, -2321.65]], s0: 0.5, s1: 8, floors: [-226.83, -223.72], depth: 1.3, rail: 'timber' },
      { on: [[-9271.66, -2333.7], [-9278.75, -2328.67]], s0: 0.5, s1: 8, floors: [-226.83, -223.72], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9271.66, -2333.7], [-9278.75, -2328.67]], s: 4.35, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9273.64, -2326.21, -217.56]]
  },
  {
    // A house of 2001–05 at Underwis 9 (three storeys in the Swiss building register; ridge -217.2; batch 7 of
    // 11/1694/1033, 65 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): white render under fresh larch boards, anthracite frames without shutters and timber balconies to the valley
    // are guessed after the houses of the Underwis and the lower Bahnhofstrasse below the village (render under larch
    // boards or dark logs, brown or green shutters, timber balconies to the valley, roofs of dark sheet or grey slabs).
    id: 'w214121839', name: 'the house at Underwis 9',
    exclude: [{ x: -9255.4, z: -2333.2, r: 3 }],
    floor: -227.51, storey: 3.23, base: -228.56, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -224.28, colour: C.freshLarch },
    parts: [
      { ring: [[-9261.55, -2333.36], [-9256.56, -2327.95], [-9254, -2330.31], [-9252.05, -2328.19], [-9249.19, -2330.83], [-9256.13, -2338.36]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9259.06, -217.18, -2330.65, -9253.32, -219.69, -2329.57, -9253.64, -217.18, -2335.65],
        [-9253.32, -219.69, -2329.57, -9250.46, -219.69, -2332.21, -9253.64, -217.18, -2335.65],
        [-9252.9, -217.18, -2336.33, -9253.64, -217.18, -2335.65, -9249.73, -219.69, -2332.89],
        [-9253.64, -217.18, -2335.65, -9250.46, -219.69, -2332.21, -9249.73, -219.69, -2332.89],
        [-9249.73, -219.69, -2332.89, -9250.46, -219.69, -2332.21, -9247.77, -221.23, -2330.77],
        [-9247.77, -221.23, -2330.77, -9250.46, -219.69, -2332.21, -9252.11, -221.23, -2326.78],
        [-9250.46, -219.69, -2332.21, -9253.32, -219.69, -2329.57, -9252.11, -221.23, -2326.78],
        [-9252.11, -221.23, -2326.78, -9253.32, -219.69, -2329.57, -9254.06, -219.69, -2328.89],
        [-9253.32, -219.69, -2329.57, -9259.06, -217.18, -2330.65, -9254.06, -219.69, -2328.89],
        [-9254.06, -219.69, -2328.89, -9259.06, -217.18, -2330.65, -9256.61, -219.69, -2326.53],
        [-9256.61, -219.69, -2326.53, -9259.06, -217.18, -2330.65, -9259.79, -217.18, -2329.97],
        [-9259.79, -217.18, -2329.97, -9259.06, -217.18, -2330.65, -9262.97, -219.69, -2333.42],
        [-9262.97, -219.69, -2333.42, -9259.06, -217.18, -2330.65, -9256.08, -219.69, -2339.77],
        [-9259.06, -217.18, -2330.65, -9253.64, -217.18, -2335.65, -9256.08, -219.69, -2339.77],
        [-9253.64, -217.18, -2335.65, -9252.9, -217.18, -2336.33, -9256.08, -219.69, -2339.77]
      ]
    }],
    outline: [[-9261.55, -2333.36], [-9256.56, -2327.95], [-9254, -2330.31], [-9252.05, -2328.19], [-9249.19, -2330.83], [-9256.13, -2338.36]],
    balconies: [
      { on: [[-9256.13, -2338.36], [-9261.55, -2333.36]], s0: 0.5, s1: 6.75, floors: [-224.28], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9256.13, -2338.36], [-9261.55, -2333.36]], s: 3.69, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9255.92, -2334.77, -216.28]]
  },
  {
    // The upper of the two houses of 1996–2000 at Underwis 5 (three storeys in the Swiss building register; ridge -215.8;
    // batch 0 of 11/1694/1033, 61 m²). No photograph shows it (Mapillary has no views here, and no web image search could
    // be run this round): cream render under larch boards, brown shutters and timber balconies to the valley are guessed
    // after the houses of the Underwis and the lower Bahnhofstrasse below the village (render under larch boards or dark
    // logs, brown or green shutters, timber balconies to the valley, roofs of dark sheet or grey slabs).
    id: 'w214121745', name: 'the house at Underwis 5',
    exclude: [{ x: -9250.6, z: -2345.9, r: 3 }],
    floor: -226.23, storey: 2.87, base: -227.28, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -220.49, colour: C.larch },
    parts: [
      { ring: [[-9251.85, -2340.45], [-9245.26, -2344.58], [-9249.42, -2351.21], [-9256.01, -2347.09]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9246.64, -215.85, -2348.19, -9247.28, -215.85, -2347.79, -9244.23, -217.51, -2344.34],
        [-9247.28, -215.85, -2347.79, -9253.87, -215.85, -2343.66, -9244.23, -217.51, -2344.34],
        [-9244.23, -217.51, -2344.34, -9253.87, -215.85, -2343.66, -9252.09, -217.52, -2339.41],
        [-9252.09, -217.52, -2339.41, -9253.87, -215.85, -2343.66, -9254.5, -215.85, -2343.27],
        [-9254.5, -215.85, -2343.27, -9253.87, -215.85, -2343.66, -9257.04, -217.52, -2347.32],
        [-9257.04, -217.52, -2347.32, -9253.87, -215.85, -2343.66, -9249.18, -217.51, -2352.25],
        [-9253.87, -215.85, -2343.66, -9247.28, -215.85, -2347.79, -9249.18, -217.51, -2352.25],
        [-9247.28, -215.85, -2347.79, -9246.64, -215.85, -2348.19, -9249.18, -217.51, -2352.25]
      ]
    }],
    outline: [[-9251.85, -2340.45], [-9245.26, -2344.58], [-9249.42, -2351.21], [-9256.01, -2347.09]],
    balconies: [
      { on: [[-9256.01, -2347.09], [-9251.85, -2340.45]], s0: 0.5, s1: 7.25, floors: [-223.36, -220.49], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9249.42, -2351.21], [-9256.01, -2347.09]], s: 3.89, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9249.87, -2347.23, -214.95]]
  },
  {
    // The lower of the two houses of 1996–2000 at Underwis 5 (three storeys in the Swiss building register; ridge -211.7;
    // batch 6 of 11/1694/1033, 72 m²). No photograph shows it (Mapillary has no views here, and no web image search could
    // be run this round): white render under larch boards, brown shutters and timber balconies to the valley are guessed
    // after the houses of the Underwis and the lower Bahnhofstrasse below the village (render under larch boards or dark
    // logs, brown or green shutters, timber balconies to the valley, roofs of dark sheet or grey slabs).
    id: 'w214121723', name: 'the chalet at Underwis 5',
    exclude: [{ x: -9236.2, z: -2343, r: 3 }],
    floor: -223.88, storey: 3.3, base: -224.93, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -217.28, colour: C.larch },
    parts: [
      { ring: [[-9236.47, -2336.78], [-9230.39, -2343.95], [-9236.48, -2349.11], [-9239.67, -2345.35], [-9239.21, -2344.97], [-9242.11, -2341.56]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9236.36, -213.83, -2335.37, -9239.15, -211.69, -2339.05, -9239.8, -211.69, -2338.29],
        [-9239.8, -211.69, -2338.29, -9239.15, -211.69, -2339.05, -9243.51, -213.59, -2341.44],
        [-9243.51, -213.59, -2341.44, -9239.15, -211.69, -2339.05, -9240.62, -213.59, -2344.85],
        [-9239.15, -211.69, -2339.05, -9233.07, -211.69, -2346.22, -9240.62, -213.59, -2344.85],
        [-9241.08, -213.83, -2345.23, -9240.62, -213.59, -2344.85, -9236.6, -213.83, -2350.52],
        [-9240.62, -213.59, -2344.85, -9233.07, -211.69, -2346.22, -9236.6, -213.83, -2350.52],
        [-9236.6, -213.83, -2350.52, -9233.07, -211.69, -2346.22, -9232.42, -211.69, -2346.98],
        [-9232.42, -211.69, -2346.98, -9233.07, -211.69, -2346.22, -9228.98, -213.83, -2344.07],
        [-9233.07, -211.69, -2346.22, -9239.15, -211.69, -2339.05, -9228.98, -213.83, -2344.07],
        [-9239.15, -211.69, -2339.05, -9236.36, -213.83, -2335.37, -9228.98, -213.83, -2344.07]
      ]
    }],
    outline: [[-9236.47, -2336.78], [-9230.39, -2343.95], [-9236.48, -2349.11], [-9239.67, -2345.35], [-9239.21, -2344.97], [-9242.11, -2341.56]],
    balconies: [
      { on: [[-9236.48, -2349.11], [-9239.67, -2345.35]], s0: 0.5, s1: 4.25, floors: [-220.58, -217.28], depth: 1.3, rail: 'timber' },
      { on: [[-9239.21, -2344.97], [-9242.11, -2341.56]], s0: 0.5, s1: 3.75, floors: [-220.58, -217.28], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9230.39, -2343.95], [-9236.48, -2349.11]], s: 3.99, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9236.53, -2340.75, -210.79]]
  },
  {
    // The long double house of 1991–95 at Underwis 3 (two storeys in the Swiss building register; ridge -207.2; batch 16
    // of 11/1694/1034, 275 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run
    // this round): off-white render under larch boards, green shutters and timber balconies to the valley are guessed
    // after the houses of the Underwis and the lower Bahnhofstrasse below the village (render under larch boards or dark
    // logs, brown or green shutters, timber balconies to the valley, roofs of dark sheet or grey slabs).
    id: 'w214121841', name: 'the houses at Underwis 3',
    exclude: [{ x: -9214.5, z: -2371.7, r: 3 }],
    floor: -220.28, storey: 3.3, base: -221.33, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -213.68, colour: C.larch },
    parts: [
      { ring: [[-9208.13, -2367.45], [-9215.89, -2359.69], [-9225.81, -2369.62], [-9211.77, -2383.66], [-9202.48, -2374.37]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9206.1, -207.17, -2379.4, -9206.8, -207.17, -2378.69, -9201.77, -209.34, -2375.07],
        [-9201.77, -209.34, -2375.07, -9206.8, -207.17, -2378.69, -9202.48, -209.34, -2374.37],
        [-9202.48, -209.34, -2374.37, -9206.8, -207.17, -2378.69, -9208.77, -209.34, -2368.08],
        [-9206.8, -207.17, -2378.69, -9220.84, -207.17, -2364.65, -9208.77, -209.34, -2368.08],
        [-9207.42, -210.01, -2366.74, -9208.13, -209.65, -2367.45, -9215.89, -210.01, -2358.28],
        [-9208.13, -209.65, -2367.45, -9208.77, -209.34, -2368.08, -9215.89, -210.01, -2358.28],
        [-9208.77, -209.34, -2368.08, -9220.84, -207.17, -2364.65, -9215.89, -210.01, -2358.28],
        [-9215.89, -210.01, -2358.28, -9220.84, -207.17, -2364.65, -9221.55, -207.17, -2363.94],
        [-9221.55, -207.17, -2363.94, -9220.84, -207.17, -2364.65, -9227.23, -210.25, -2369.62],
        [-9227.23, -210.25, -2369.62, -9220.84, -207.17, -2364.65, -9211.77, -210.25, -2385.07],
        [-9220.84, -207.17, -2364.65, -9206.8, -207.17, -2378.69, -9211.77, -210.25, -2385.07],
        [-9206.8, -207.17, -2378.69, -9206.1, -207.17, -2379.4, -9211.77, -210.25, -2385.07]
      ]
    }],
    outline: [[-9208.13, -2367.45], [-9215.89, -2359.69], [-9225.81, -2369.62], [-9211.77, -2383.66], [-9202.48, -2374.37]],
    balconies: [
      { on: [[-9225.81, -2369.62], [-9215.89, -2359.69]], s0: 0.5, s1: 13.5, floors: [-216.98, -213.68], depth: 1.3, rail: 'timber' },
      { on: [[-9225.81, -2369.62], [-9215.89, -2359.69]], s0: 5.25, s1: 9, floors: [-210.38], depth: 1.3, rail: 'timber' },
      { on: [[-9215.89, -2359.69], [-9208.13, -2367.45]], s0: 0.5, s1: 10.25, floors: [-216.98, -213.68], depth: 1.3, rail: 'timber' },
      { on: [[-9208.13, -2367.45], [-9202.48, -2374.37]], s0: 0.5, s1: 4.75, floors: [-216.98], depth: 1.3, rail: 'timber' },
      { on: [[-9208.13, -2367.45], [-9202.48, -2374.37]], s0: 0.5, s1: 8.25, floors: [-213.68], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9215.89, -2359.69], [-9208.13, -2367.45]], s: 5.49, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9212.14, -2374.63, -206.27]]
  },
  {
    // The second house of 1991–95 at Underwis 3, east of the long one (two storeys in the Swiss building register; ridge
    // -206.4; batch 5 of 11/1694/1034, 116 m²). No photograph shows it (Mapillary has no views here, and no web image
    // search could be run this round): cream render under larch boards, green shutters and timber balconies to the valley
    // are guessed after the houses of the Underwis and the lower Bahnhofstrasse below the village (render under larch
    // boards or dark logs, brown or green shutters, timber balconies to the valley, roofs of dark sheet or grey slabs).
    id: 'w214121840', name: 'the chalet at Underwis 3',
    exclude: [{ x: -9200.8, z: -2369.6, r: 3 }],
    floor: -219.61, storey: 2.65, base: -220.66, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -211.66, colour: C.larch },
    parts: [
      { ring: [[-9202.91, -2374.8], [-9200.38, -2377.33], [-9193.64, -2370.58], [-9202.45, -2361.77], [-9208.77, -2368.08]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9202.45, -208.19, -2360.35, -9204.65, -206.42, -2363.96, -9205.35, -206.42, -2363.25],
        [-9205.35, -206.42, -2363.25, -9204.65, -206.42, -2363.96, -9209.47, -208.65, -2367.37],
        [-9209.47, -208.65, -2367.37, -9204.65, -206.42, -2363.96, -9208.77, -208.65, -2368.08],
        [-9208.77, -208.65, -2368.08, -9204.65, -206.42, -2363.96, -9202.48, -208.65, -2374.37],
        [-9204.65, -206.42, -2363.96, -9195.83, -206.42, -2372.78, -9202.48, -208.65, -2374.37],
        [-9203.62, -209.26, -2375.5, -9202.91, -208.88, -2374.8, -9200.38, -209.26, -2378.74],
        [-9202.91, -208.88, -2374.8, -9202.48, -208.65, -2374.37, -9200.38, -209.26, -2378.74],
        [-9202.48, -208.65, -2374.37, -9195.83, -206.42, -2372.78, -9200.38, -209.26, -2378.74],
        [-9200.38, -209.26, -2378.74, -9195.83, -206.42, -2372.78, -9195.12, -206.42, -2373.48],
        [-9195.12, -206.42, -2373.48, -9195.83, -206.42, -2372.78, -9192.22, -208.19, -2370.58],
        [-9195.83, -206.42, -2372.78, -9204.65, -206.42, -2363.96, -9192.22, -208.19, -2370.58],
        [-9204.65, -206.42, -2363.96, -9202.45, -208.19, -2360.35, -9192.22, -208.19, -2370.58]
      ]
    }],
    outline: [[-9202.91, -2374.8], [-9200.38, -2377.33], [-9193.64, -2370.58], [-9202.45, -2361.77], [-9208.77, -2368.08]],
    balconies: [
      { on: [[-9208.77, -2368.08], [-9202.45, -2361.77]], s0: 0.5, s1: 8.25, floors: [-216.96, -214.31, -211.66], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9208.77, -2368.08], [-9202.45, -2361.77]], s: 4.47, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9201.13, -2366.19, -205.52]]
  },
  {
    // A barn at the west end of Sonnenrüti (the register has no entry for it; ridge -124.7; batch 0 of 11/1694/1024, 53
    // m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this round): dark
    // boards over a rubble foot with a row of small stable windows and a hay door are guessed after the farms on the slope
    // over the Arosastrasse (whitewashed rubble ground floors under dark logs, dark barns of boards on rubble feet, roofs
    // of grey slabs or dark sheet).
    id: 'w326914731', name: 'the barn at Sonnenrüti',
    exclude: [{ x: -9173.2, z: -1301, r: 3 }],
    floor: -133.49, storey: 3.3, base: -134.54, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -130.19, colour: C.barn },
    winUpTo: -130.19,
    parts: [
      { ring: [[-9171.51, -1303.96], [-9171.1, -1304.38], [-9172.93, -1306.21], [-9178.27, -1300.87], [-9175.85, -1298.18], [-9173.33, -1295.66], [-9168.27, -1300.72]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9170.1, -124.73, -1303.96, -9170.81, -124.73, -1303.25, -9166.86, -126.15, -1300.72],
        [-9170.81, -124.73, -1303.25, -9175.87, -124.73, -1298.19, -9166.86, -126.15, -1300.72],
        [-9166.86, -126.15, -1300.72, -9175.87, -124.73, -1298.19, -9173.33, -126.15, -1294.24],
        [-9173.33, -126.15, -1294.24, -9175.87, -124.73, -1298.19, -9176.57, -124.73, -1297.49],
        [-9176.57, -124.73, -1297.49, -9175.87, -124.73, -1298.19, -9179.65, -126.63, -1300.91],
        [-9175.87, -124.73, -1298.19, -9170.81, -124.73, -1303.25, -9179.65, -126.63, -1300.91],
        [-9179.65, -126.63, -1300.91, -9170.81, -124.73, -1303.25, -9172.93, -126.63, -1307.62],
        [-9170.81, -124.73, -1303.25, -9170.1, -124.73, -1303.96, -9172.93, -126.63, -1307.62],
        [-9170.1, -124.73, -1303.96, -9169.68, -124.73, -1304.37, -9172.93, -126.63, -1307.62]
      ]
    }],
    outline: [[-9171.51, -1303.96], [-9171.1, -1304.38], [-9172.93, -1306.21], [-9178.27, -1300.87], [-9175.85, -1298.18], [-9173.33, -1295.66], [-9168.27, -1300.72]],
    doors: [
      { on: [[-9173.33, -1295.66], [-9168.27, -1300.72]], s: 3.58, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-9172.93, -1306.21], [-9178.27, -1300.87]], s: 3.78, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The farmhouse of before 1919 at Arosastrasse 60 at Sonnenrüti (two storeys in the Swiss building register; ridge
    // -113.4; batch 2 of 11/1694/1024, 82 m²). No photograph shows it (Mapillary has no views here, and no web image
    // search could be run this round): a whitewashed rubble ground floor under dark logs, green shutters and a carved
    // balcony to the valley are guessed after the old farmhouses of Langwies (whitewashed rubble ground floors under dark
    // weathered logs, small windows with green shutters, a carved balcony to the valley, roofs of grey slabs).
    id: 'w326914728', name: 'the farmhouse at Arosastrasse 60',
    exclude: [{ x: -9139.2, z: -1294.4, r: 3 }],
    floor: -123.95, storey: 2.65, base: -125, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -121.3, colour: C.logs },
    parts: [
      { ring: [[-9133.72, -1298.74], [-9139.69, -1300.01], [-9140.44, -1296.49], [-9143.4, -1297.13], [-9143.98, -1294.43], [-9144.65, -1290.69], [-9135.62, -1288.9]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9132.55, -116.35, -1299.51, -9134.93, -113.38, -1292.48, -9133.95, -113.38, -1292.27],
        [-9133.95, -113.38, -1292.27, -9134.93, -113.38, -1292.48, -9134.83, -115.1, -1287.72],
        [-9134.83, -115.1, -1287.72, -9134.93, -113.38, -1292.48, -9145.81, -115.16, -1289.9],
        [-9134.93, -113.38, -1292.48, -9143.98, -113.38, -1294.41, -9145.81, -115.16, -1289.9],
        [-9145.81, -115.16, -1289.9, -9143.98, -113.38, -1294.41, -9144.96, -113.38, -1294.62],
        [-9144.96, -113.38, -1294.62, -9143.98, -113.38, -1294.41, -9144.17, -114.9, -1298.31],
        [-9144.17, -114.9, -1298.31, -9143.98, -113.38, -1294.41, -9141.21, -114.9, -1297.68],
        [-9143.98, -113.38, -1294.41, -9134.93, -113.38, -1292.48, -9141.21, -114.9, -1297.68],
        [-9134.93, -113.38, -1292.48, -9132.55, -116.35, -1299.51, -9141.21, -114.9, -1297.68],
        [-9141.21, -114.9, -1297.68, -9132.55, -116.35, -1299.51, -9140.46, -116.35, -1301.19]
      ]
    }],
    outline: [[-9133.72, -1298.74], [-9139.69, -1300.01], [-9140.44, -1296.49], [-9143.4, -1297.13], [-9143.98, -1294.43], [-9144.65, -1290.69], [-9135.62, -1288.9]],
    doors: [
      { on: [[-9135.62, -1288.9], [-9133.72, -1298.74]], s: 5.01, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9137.62, -1293.97, -112.48]]
  },
  {
    // The barn of before 1919 of the farm at Arosastrasse 60, south of the farmhouse (the register gives both the one
    // number; ridge -114.1; batch 1 of 11/1694/1024, 44 m²). No photograph shows it (Mapillary has no views here, and no
    // web image search could be run this round): dark boards over a rubble foot and a hay door are guessed after the farms
    // on the slope over the Arosastrasse (whitewashed rubble ground floors under dark logs, dark barns of boards on rubble
    // feet, roofs of grey slabs or dark sheet).
    id: 'w326914727', name: 'the barn at Arosastrasse 60',
    exclude: [{ x: -9129.8, z: -1311.4, r: 3 }],
    floor: -122.79, storey: 3.28, base: -123.84, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -119.51, colour: C.barn },
    winUpTo: -119.51,
    parts: [
      { ring: [[-9125.84, -1308.78], [-9126.51, -1314.8], [-9133.8, -1313.99], [-9133.13, -1307.97]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9128.65, -114.14, -1307.46, -9128.76, -114.14, -1308.45, -9134.02, -116.27, -1306.87],
        [-9128.76, -114.14, -1308.45, -9129.43, -114.14, -1314.47, -9134.02, -116.27, -1306.87],
        [-9134.02, -116.27, -1306.87, -9129.43, -114.14, -1314.47, -9134.9, -116.27, -1314.87],
        [-9134.9, -116.27, -1314.87, -9129.43, -114.14, -1314.47, -9129.54, -114.14, -1315.47],
        [-9129.54, -114.14, -1315.47, -9129.43, -114.14, -1314.47, -9125.63, -115.68, -1315.9],
        [-9125.63, -115.68, -1315.9, -9129.43, -114.14, -1314.47, -9124.74, -115.68, -1307.9],
        [-9129.43, -114.14, -1314.47, -9128.76, -114.14, -1308.45, -9124.74, -115.68, -1307.9],
        [-9128.76, -114.14, -1308.45, -9128.65, -114.14, -1307.46, -9124.74, -115.68, -1307.9]
      ]
    }],
    outline: [[-9125.84, -1308.78], [-9126.51, -1314.8], [-9133.8, -1313.99], [-9133.13, -1307.97]],
    doors: [
      { on: [[-9133.13, -1307.97], [-9125.84, -1308.78]], s: 3.67, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-9126.51, -1314.8], [-9133.8, -1313.99]], s: 3.67, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The big loose-housing stable of 1986–90 at Arosastrasse 62.1 at Sonnenrüti (ridge -112.1; batch 2 of 11/1694/1023,
    // 251 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this round): a
    // concrete foot with a row of stable windows under larch boards and wide doors are guessed after the farms on the
    // slope over the Arosastrasse (whitewashed rubble ground floors under dark logs, dark barns of boards on rubble feet,
    // roofs of grey slabs or dark sheet).
    id: 'w326914724', name: 'the stable at Arosastrasse 62.1',
    exclude: [{ x: -9102.8, z: -1241.1, r: 3 }],
    floor: -125.89, storey: 3.3, base: -126.94, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -122.59, colour: C.larch },
    winUpTo: -122.59,
    parts: [
      { ring: [[-9101.19, -1246.73], [-9097.85, -1247.46], [-9094.55, -1232.4], [-9107.73, -1229.51], [-9111.02, -1244.58], [-9108.21, -1245.19], [-9109.5, -1251.04], [-9102.48, -1252.59]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9106.24, -114.07, -1253.29, -9105.92, -114.07, -1251.83, -9101.34, -115.97, -1254.37],
        [-9099.73, -115.97, -1247.05, -9101.34, -115.97, -1254.37, -9101.14, -115.42, -1246.74],
        [-9101.34, -115.97, -1254.37, -9105.92, -114.07, -1251.83, -9101.14, -115.42, -1246.74],
        [-9105.92, -114.07, -1251.83, -9103.83, -114.07, -1242.38, -9101.14, -115.42, -1246.74],
        [-9101.19, -115.42, -1246.73, -9101.14, -115.42, -1246.74, -9101.51, -115.97, -1248.2],
        [-9101.51, -115.97, -1248.2, -9101.14, -115.42, -1246.74, -9096.7, -115.97, -1249.25],
        [-9094.41, -112.06, -1238.79, -9096.7, -115.97, -1249.25, -9095.88, -112.06, -1238.48],
        [-9096.7, -115.97, -1249.25, -9101.14, -115.42, -1246.74, -9095.88, -112.06, -1238.48],
        [-9101.14, -115.42, -1246.74, -9103.83, -114.07, -1242.38, -9095.88, -112.06, -1238.48],
        [-9095.88, -112.06, -1238.48, -9103.83, -114.07, -1242.38, -9109.05, -112.06, -1235.59],
        [-9094.41, -112.06, -1238.79, -9095.88, -112.06, -1238.47, -9092.76, -115.02, -1231.25],
        [-9095.88, -112.06, -1238.47, -9109.05, -112.06, -1235.59, -9092.76, -115.02, -1231.25],
        [-9092.76, -115.02, -1231.25, -9109.05, -112.06, -1235.59, -9108.87, -115.02, -1227.73],
        [-9108.87, -115.02, -1227.73, -9109.05, -112.06, -1235.59, -9110.52, -112.06, -1235.27],
        [-9108.53, -115.97, -1246.66, -9112.81, -115.97, -1245.73, -9108.21, -115.42, -1245.19],
        [-9112.81, -115.97, -1245.73, -9110.52, -112.06, -1235.27, -9108.21, -115.42, -1245.19],
        [-9110.52, -112.06, -1235.27, -9109.05, -112.06, -1235.59, -9108.21, -115.42, -1245.19],
        [-9109.05, -112.06, -1235.59, -9103.83, -114.07, -1242.38, -9108.21, -115.42, -1245.19],
        [-9103.83, -114.07, -1242.38, -9105.92, -114.07, -1251.83, -9108.21, -115.42, -1245.19],
        [-9109.67, -115.97, -1244.87, -9108.21, -115.42, -1245.19, -9111.28, -115.97, -1252.18],
        [-9108.21, -115.42, -1245.19, -9105.92, -114.07, -1251.83, -9111.28, -115.97, -1252.18],
        [-9105.92, -114.07, -1251.83, -9106.24, -114.07, -1253.29, -9111.28, -115.97, -1252.18]
      ]
    }],
    outline: [[-9101.19, -1246.73], [-9097.85, -1247.46], [-9094.55, -1232.4], [-9107.73, -1229.51], [-9111.02, -1244.58], [-9108.21, -1245.19], [-9109.5, -1251.04], [-9102.48, -1252.59]],
    doors: [
      { on: [[-9111.02, -1244.58], [-9107.73, -1229.51]], s: 7.71, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The western of the two sheds of 1986–90 north of the stable at Arosastrasse 62.1 (ridge -122.0; batch 5 of
    // 11/1694/1023, 47 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): a concrete foot under larch boards and a wide door are guessed after the farms on the slope over the
    // Arosastrasse (whitewashed rubble ground floors under dark logs, dark barns of boards on rubble feet, roofs of grey
    // slabs or dark sheet).
    id: 'w326914725', name: 'the shed west of the stable at Arosastrasse 62.1',
    exclude: [{ x: -9124.8, z: -1222.3, r: 3 }],
    floor: -131.09, storey: 2.65, base: -132.14, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -128.44, colour: C.larch },
    winUpTo: -128.44,
    parts: [
      { ring: [[-9126.82, -1217.88], [-9120.4, -1220.31], [-9122.8, -1226.68], [-9129.23, -1224.26]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9128.92, -122.04, -1220.6, -9127.98, -122.04, -1220.95, -9130.52, -123.7, -1224.84],
        [-9127.98, -122.04, -1220.95, -9121.56, -122.04, -1223.37, -9130.52, -123.7, -1224.84],
        [-9130.52, -123.7, -1224.84, -9121.56, -122.04, -1223.37, -9122.22, -123.7, -1227.97],
        [-9122.22, -123.7, -1227.97, -9121.56, -122.04, -1223.37, -9120.62, -122.04, -1223.72],
        [-9120.62, -122.04, -1223.72, -9121.56, -122.04, -1223.37, -9119.11, -123.58, -1219.72],
        [-9119.11, -123.58, -1219.72, -9121.56, -122.04, -1223.37, -9127.41, -123.58, -1216.6],
        [-9121.56, -122.04, -1223.37, -9127.98, -122.04, -1220.95, -9127.41, -123.58, -1216.6],
        [-9127.98, -122.04, -1220.95, -9128.92, -122.04, -1220.6, -9127.41, -123.58, -1216.6]
      ]
    }],
    outline: [[-9126.82, -1217.88], [-9120.4, -1220.31], [-9122.8, -1226.68], [-9129.23, -1224.26]],
    doors: [
      { on: [[-9120.4, -1220.31], [-9122.8, -1226.68]], s: 3.4, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-9122.8, -1226.68], [-9129.23, -1224.26]], s: 3.44, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The eastern of the two sheds of 1986–90 north of the stable at Arosastrasse 62.1 (ridge -117.9; batch 3 of
    // 11/1694/1023, 48 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): a concrete foot under larch boards and a wide door are guessed after the farms on the slope over the
    // Arosastrasse (whitewashed rubble ground floors under dark logs, dark barns of boards on rubble feet, roofs of grey
    // slabs or dark sheet).
    id: 'w326914726', name: 'the shed east of the stable at Arosastrasse 62.1',
    exclude: [{ x: -9114.6, z: -1216.3, r: 3 }],
    floor: -129, storey: 3.02, base: -130.05, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -125.98, colour: C.larch },
    winUpTo: -125.98,
    parts: [
      { ring: [[-9117.15, -1212.08], [-9110.82, -1213.25], [-9112.16, -1220.53], [-9118.49, -1219.37]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9111.36, -120.02, -1221.7, -9111.52, -117.86, -1217.03, -9110.53, -117.86, -1217.21],
        [-9110.53, -117.86, -1217.21, -9111.52, -117.86, -1217.03, -9109.66, -120.02, -1212.44],
        [-9111.52, -117.86, -1217.03, -9117.85, -117.86, -1215.86, -9109.66, -120.02, -1212.44],
        [-9109.66, -120.02, -1212.44, -9117.85, -117.86, -1215.86, -9117.96, -120.02, -1210.92],
        [-9117.96, -120.02, -1210.92, -9117.85, -117.86, -1215.86, -9118.83, -117.86, -1215.68],
        [-9118.83, -117.86, -1215.68, -9117.85, -117.86, -1215.86, -9119.66, -120.02, -1220.17],
        [-9117.85, -117.86, -1215.86, -9111.52, -117.86, -1217.03, -9119.66, -120.02, -1220.17],
        [-9111.52, -117.86, -1217.03, -9111.36, -120.02, -1221.7, -9119.66, -120.02, -1220.17]
      ]
    }],
    outline: [[-9117.15, -1212.08], [-9110.82, -1213.25], [-9112.16, -1220.53], [-9118.49, -1219.37]],
    doors: [
      { on: [[-9110.82, -1213.25], [-9112.16, -1220.53]], s: 3.7, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-9118.49, -1219.37], [-9117.15, -1212.08]], s: 3.71, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn in the meadows east of Sonnenrüti (the register has no entry for it; ridge -108.0; batch 0 of 11/1695/1024,
    // 44 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this round): dark
    // boards over a rubble foot and a hay door are guessed after the farms on the slope over the Arosastrasse (whitewashed
    // rubble ground floors under dark logs, dark barns of boards on rubble feet, roofs of grey slabs or dark sheet).
    id: 'w326914723', name: 'the barn east of Sonnenrüti',
    exclude: [{ x: -9029.4, z: -1320.9, r: 3 }],
    floor: -118.05, storey: 2.86, base: -119.1, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -115.19, colour: C.barn },
    winUpTo: -115.19,
    parts: [
      { ring: [[-9024.84, -1321.87], [-9031.12, -1325.32], [-9034.08, -1319.95], [-9027.8, -1316.49]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9033.34, -108.02, -1323.37, -9032.46, -108.02, -1322.89, -9031.51, -109.51, -1326.68],
        [-9031.51, -109.51, -1326.68, -9032.46, -108.02, -1322.89, -9023.48, -109.51, -1322.26],
        [-9032.46, -108.02, -1322.89, -9026.18, -108.02, -1319.43, -9023.48, -109.51, -1322.26],
        [-9023.48, -109.51, -1322.26, -9026.18, -108.02, -1319.43, -9025.31, -108.02, -1318.95],
        [-9025.31, -108.02, -1318.95, -9026.18, -108.02, -1319.43, -9027.41, -109.34, -1315.14],
        [-9027.41, -109.34, -1315.14, -9026.18, -108.02, -1319.43, -9035.44, -109.34, -1319.55],
        [-9026.18, -108.02, -1319.43, -9032.46, -108.02, -1322.89, -9035.44, -109.34, -1319.55],
        [-9032.46, -108.02, -1322.89, -9033.34, -108.02, -1323.37, -9035.44, -109.34, -1319.55]
      ]
    }],
    outline: [[-9024.84, -1321.87], [-9031.12, -1325.32], [-9034.08, -1319.95], [-9027.8, -1316.49]],
    doors: [
      { on: [[-9024.84, -1321.87], [-9031.12, -1325.32]], s: 3.58, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-9034.08, -1319.95], [-9027.8, -1316.49]], s: 3.59, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of 1961–70 at Säumerweg 2 at Büel (two storeys in the Swiss building register; ridge -92.2; batches 2 and 0
    // of 11/1695/1023, 110 m², its two halves under two roofs). No photograph shows it (Mapillary has no views here, and
    // no web image search could be run this round): white render under dark logs, green shutters and a timber balcony to
    // the valley are guessed after the farms on the slope over the Arosastrasse (whitewashed rubble ground floors under
    // dark logs, dark barns of boards on rubble feet, roofs of grey slabs or dark sheet).
    id: 'w326914722', name: 'the house at Säumerweg 2',
    exclude: [{ x: -8956.4, z: -1234, r: 3 }, { x: -8964, z: -1234.3, r: 3 }],
    floor: -103.03, storey: 3.3, base: -104.08, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -99.73, colour: C.logs },
    parts: [
      { ring: [[-8960.54, -1230.22], [-8956.99, -1228.45], [-8952.66, -1237.15], [-8957.3, -1239.46], [-8960, -1233.11]], roof: 0 },
      { ring: [[-8960.54, -1230.22], [-8961.2, -1228.89], [-8968.79, -1232.67], [-8965.26, -1239.75], [-8958.59, -1236.43]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8953.9, -92.17, -1232.98, -8954.57, -92.17, -1233.31, -8956.65, -94.65, -1227.45],
        [-8960.87, -94.65, -1229.55, -8960.2, -94.65, -1229.21, -8960.54, -94.35, -1230.22],
        [-8960.2, -94.65, -1229.21, -8956.65, -94.65, -1227.45, -8960.54, -94.35, -1230.22],
        [-8956.65, -94.65, -1227.45, -8954.57, -92.17, -1233.31, -8960.54, -94.35, -1230.22],
        [-8961.11, -94.35, -1230.51, -8960.54, -94.35, -1230.22, -8960, -93.21, -1233.11],
        [-8960.54, -94.35, -1230.22, -8954.57, -92.17, -1233.31, -8960, -93.21, -1233.11],
        [-8954.57, -92.17, -1233.31, -8958.98, -92.17, -1235.51, -8960, -93.21, -1233.11],
        [-8960, -93.21, -1233.11, -8958.98, -92.17, -1235.51, -8960.68, -93.21, -1233.45],
        [-8960.68, -93.21, -1233.45, -8958.98, -92.17, -1235.51, -8959.65, -92.17, -1235.85],
        [-8959.65, -92.17, -1235.85, -8958.98, -92.17, -1235.51, -8957.68, -94.18, -1240.49],
        [-8957.68, -94.18, -1240.49, -8958.98, -92.17, -1235.51, -8951.65, -94.18, -1237.49],
        [-8958.98, -92.17, -1235.51, -8954.57, -92.17, -1233.31, -8951.65, -94.18, -1237.49],
        [-8954.57, -92.17, -1233.31, -8953.9, -92.17, -1232.98, -8951.65, -94.18, -1237.49]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8967.54, -93.97, -1236.86, -8966.86, -93.97, -1236.53, -8965.6, -95.65, -1240.76],
        [-8958.3, -95.65, -1237.12, -8965.6, -95.65, -1240.76, -8958.59, -95.36, -1236.43],
        [-8965.6, -95.65, -1240.76, -8966.86, -93.97, -1236.53, -8958.59, -95.36, -1236.43],
        [-8966.86, -93.97, -1236.53, -8960.68, -93.97, -1233.45, -8958.59, -95.36, -1236.43],
        [-8958.59, -95.36, -1236.43, -8960.68, -93.97, -1233.45, -8960, -93.97, -1233.11],
        [-8960, -93.97, -1233.11, -8960.68, -93.97, -1233.45, -8961.11, -95.11, -1230.51],
        [-8960.68, -93.97, -1233.45, -8966.86, -93.97, -1236.53, -8961.11, -95.11, -1230.51],
        [-8960.54, -95.11, -1230.22, -8961.11, -95.11, -1230.51, -8960.87, -95.41, -1229.55],
        [-8960.2, -95.41, -1229.21, -8960.87, -95.41, -1229.55, -8960.86, -96, -1227.88],
        [-8960.86, -96, -1227.88, -8960.87, -95.41, -1229.55, -8969.79, -96, -1232.33],
        [-8960.87, -95.41, -1229.55, -8961.11, -95.11, -1230.51, -8969.79, -96, -1232.33],
        [-8961.11, -95.11, -1230.51, -8966.86, -93.97, -1236.53, -8969.79, -96, -1232.33],
        [-8966.86, -93.97, -1236.53, -8967.54, -93.97, -1236.86, -8969.79, -96, -1232.33]
      ]
    }],
    outline: [[-8958.59, -1236.43], [-8965.26, -1239.75], [-8968.79, -1232.67], [-8961.2, -1228.89], [-8960.54, -1230.22], [-8956.99, -1228.45], [-8952.66, -1237.15], [-8957.3, -1239.46]],
    balconies: [
      { on: [[-8965.26, -1239.75], [-8968.79, -1232.67]], s0: 0.5, s1: 7.25, floors: [-99.73], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8956.99, -1228.45], [-8952.66, -1237.15]], s: 4.86, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8955.51, -1234.79, -91.27]]
  },
  {
    // A barn below the farms of Rongg (the register has no entry for it; ridge 140.9; batch 0 of 11/1697/1028, 45 m²). No
    // photograph shows it (Mapillary has no views here, and no web image search could be run this round): dark boards over
    // a rubble foot and a hay door are guessed after the farms on the slope over the Arosastrasse (whitewashed rubble
    // ground floors under dark logs, dark barns of boards on rubble feet, roofs of grey slabs or dark sheet).
    id: 'w326950096', name: 'the barn below Rongg',
    exclude: [{ x: -8623.9, z: -1733.2, r: 3 }],
    floor: 131.49, storey: 2.65, base: 130.44, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 134.14, colour: C.barn },
    winUpTo: 134.14,
    parts: [
      { ring: [[-8619.37, -1731.66], [-8623.82, -1738.05], [-8628.55, -1734.76], [-8624.11, -1728.37]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-8626.66, 140.9, -1737.29, -8626.09, 140.9, -1736.47, -8623.57, 139.36, -1739.44],
        [-8626.09, 140.9, -1736.47, -8621.65, 140.9, -1730.08, -8623.57, 139.36, -1739.44],
        [-8623.57, 139.36, -1739.44, -8621.65, 140.9, -1730.08, -8617.98, 139.36, -1731.41],
        [-8617.98, 139.36, -1731.41, -8621.65, 140.9, -1730.08, -8621.08, 140.9, -1729.26],
        [-8621.08, 140.9, -1729.26, -8621.65, 140.9, -1730.08, -8624.36, 139.48, -1726.98],
        [-8624.36, 139.48, -1726.98, -8621.65, 140.9, -1730.08, -8629.94, 139.48, -1735.01],
        [-8621.65, 140.9, -1730.08, -8626.09, 140.9, -1736.47, -8629.94, 139.48, -1735.01],
        [-8626.09, 140.9, -1736.47, -8626.66, 140.9, -1737.29, -8629.94, 139.48, -1735.01]
      ]
    }],
    outline: [[-8619.37, -1731.66], [-8623.82, -1738.05], [-8628.55, -1734.76], [-8624.11, -1728.37]],
    doors: [
      { on: [[-8628.55, -1734.76], [-8624.11, -1728.37]], s: 3.89, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-8619.37, -1731.66], [-8623.82, -1738.05]], s: 3.89, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The farmhouse of before 1919 at Ronggstrasse 10 at Rongg (two storeys in the Swiss building register; ridge 141.4;
    // batch 0 of 11/1697/1027, 85 m², a small shed OpenStreetMap draws apart under its roof). No photograph shows it
    // (Mapillary has no views here, and no web image search could be run this round): a whitewashed rubble ground floor
    // under dark logs, green shutters and a carved balcony to the valley are guessed after the old farmhouses of Langwies
    // (whitewashed rubble ground floors under dark weathered logs, small windows with green shutters, a carved balcony to
    // the valley, roofs of grey slabs).
    id: 'w326950097', name: 'the farmhouse at Ronggstrasse 10',
    exclude: [{ x: -8613, z: -1676.1, r: 3 }],
    floor: 132.13, storey: 3.08, base: 131.08, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1513893011'],
    timber: { from: 135.21, colour: C.logs },
    parts: [
      { ring: [[-8619.09, -1679.66], [-8613.53, -1682.56], [-8611.92, -1679.38], [-8610.47, -1680.11], [-8606.98, -1673.93], [-8614.4, -1669.59], [-8618.2, -1676.21], [-8617.38, -1676.62]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-8618.08, 139.39, -1677.86, -8614.73, 138.69, -1681.94, -8620.47, 138.27, -1680.07],
        [-8620.47, 138.27, -1680.07, -8614.73, 138.69, -1681.94, -8613.1, 138.35, -1683.91],
        [-8611.48, 139.54, -1680.72, -8613.1, 138.35, -1683.91, -8612.37, 139.54, -1680.27],
        [-8613.1, 138.35, -1683.91, -8614.73, 138.69, -1681.94, -8612.37, 139.54, -1680.27],
        [-8612.37, 139.54, -1680.27, -8614.73, 138.69, -1681.94, -8617.87, 139.54, -1677.49],
        [-8614.73, 138.69, -1681.94, -8618.08, 139.39, -1677.86, -8617.87, 139.54, -1677.49],
        [-8617.87, 139.54, -1677.49, -8618.08, 139.39, -1677.86, -8618.76, 139.54, -1677.04],
        [-8618.08, 139.39, -1677.86, -8620.47, 138.27, -1680.07, -8618.76, 139.54, -1677.04],
        [-8617.48, 139.88, -1676.79, -8616.13, 141.32, -1672.69, -8609.19, 141.25, -1677.49],
        [-8609.19, 141.25, -1677.49, -8616.13, 141.32, -1672.69, -8608.98, 141.42, -1677.05],
        [-8616.13, 141.32, -1672.69, -8615.92, 141.18, -1672.3, -8608.98, 141.42, -1677.05],
        [-8608.98, 141.42, -1677.05, -8615.92, 141.18, -1672.3, -8608.1, 140.2, -1673.27],
        [-8608.1, 140.2, -1673.27, -8615.92, 141.18, -1672.3, -8614.77, 139.53, -1668.21],
        [-8614.77, 139.53, -1668.21, -8615.92, 141.18, -1672.3, -8616.99, 141.31, -1672.17],
        [-8615.92, 141.18, -1672.3, -8616.13, 141.32, -1672.69, -8616.99, 141.31, -1672.17],
        [-8616.13, 141.32, -1672.69, -8617.48, 139.88, -1676.79, -8616.99, 141.31, -1672.17],
        [-8616.99, 141.31, -1672.17, -8617.48, 139.88, -1676.79, -8619.59, 139.53, -1676.61],
        [-8619.59, 139.53, -1676.61, -8617.48, 139.88, -1676.79, -8617.87, 139.55, -1677.49],
        [-8617.87, 139.55, -1677.49, -8617.48, 139.88, -1676.79, -8612.37, 139.62, -1680.27],
        [-8617.48, 139.88, -1676.79, -8609.19, 141.25, -1677.49, -8612.37, 139.62, -1680.27],
        [-8612.37, 139.62, -1680.27, -8609.19, 141.25, -1677.49, -8610.01, 139.65, -1681.46],
        [-8610.01, 139.65, -1681.46, -8609.19, 141.25, -1677.49, -8608.12, 141.43, -1677.57],
        [-8609.19, 141.25, -1677.49, -8608.98, 141.42, -1677.05, -8608.12, 141.43, -1677.57],
        [-8608.98, 141.42, -1677.05, -8608.1, 140.2, -1673.27, -8608.12, 141.43, -1677.57],
        [-8608.12, 141.43, -1677.57, -8608.1, 140.2, -1673.27, -8605.58, 139.89, -1673.59],
        [-8608.1, 140.2, -1673.27, -8614.77, 139.53, -1668.21, -8605.58, 139.89, -1673.59]
      ]
    }],
    outline: [[-8619.09, -1679.66], [-8613.53, -1682.56], [-8611.92, -1679.38], [-8610.47, -1680.11], [-8606.98, -1673.93], [-8614.4, -1669.59], [-8618.2, -1676.21], [-8617.38, -1676.62]],
    balconies: [
      { on: [[-8618.2, -1676.21], [-8614.4, -1669.59]], s0: 0.5, s1: 7, floors: [135.21], depth: 1.1, rail: 'carved' },
      { on: [[-8618.2, -1676.21], [-8614.4, -1669.59]], s0: 2.5, s1: 5.5, floors: [138.29], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8606.98, -1673.93], [-8610.47, -1680.11]], s: 3.55, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8608.21, -1676.46, 142.33]]
  },
  {
    // The barn of before 1919 of the farm at Ronggstrasse 10, south of the farmhouse (the register gives both the one
    // number; ridge 143.5; batch 1 of 11/1697/1027, 53 m²). No photograph shows it (Mapillary has no views here, and no
    // web image search could be run this round): dark boards over a rubble foot with a row of small stable windows and a
    // hay door are guessed after the farms on the slope over the Arosastrasse (whitewashed rubble ground floors under dark
    // logs, dark barns of boards on rubble feet, roofs of grey slabs or dark sheet).
    id: 'w326950098', name: 'the barn at Ronggstrasse 10',
    exclude: [{ x: -8612.2, z: -1691.7, r: 3 }],
    floor: 133.37, storey: 2.71, base: 132.32, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 136.08, colour: C.barn },
    winUpTo: 136.08,
    parts: [
      { ring: [[-8609.94, -1687.93], [-8607.37, -1689], [-8610.47, -1696.41], [-8616.98, -1693.69], [-8614.18, -1686.99], [-8610.23, -1688.64]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-8608.22, 143.51, -1693.64, -8609.15, 143.51, -1693.26, -8606.06, 141.49, -1688.47],
        [-8610.47, 141.49, -1686.62, -8606.06, 141.49, -1688.47, -8610.77, 141.77, -1687.33],
        [-8606.06, 141.49, -1688.47, -8609.15, 143.51, -1693.26, -8610.77, 141.77, -1687.33],
        [-8609.15, 143.51, -1693.26, -8615.66, 143.51, -1690.53, -8610.77, 141.77, -1687.33],
        [-8610.77, 141.77, -1687.33, -8615.66, 143.51, -1690.53, -8614.71, 141.77, -1685.68],
        [-8614.71, 141.77, -1685.68, -8615.66, 143.51, -1690.53, -8616.58, 143.51, -1690.15],
        [-8616.58, 143.51, -1690.15, -8615.66, 143.51, -1690.53, -8618.29, 141.61, -1694.23],
        [-8618.29, 141.61, -1694.23, -8615.66, 143.51, -1690.53, -8609.93, 141.61, -1697.72],
        [-8615.66, 143.51, -1690.53, -8609.15, 143.51, -1693.26, -8609.93, 141.61, -1697.72],
        [-8609.15, 143.51, -1693.26, -8608.22, 143.51, -1693.64, -8609.93, 141.61, -1697.72]
      ]
    }],
    outline: [[-8609.94, -1687.93], [-8607.37, -1689], [-8610.47, -1696.41], [-8616.98, -1693.69], [-8614.18, -1686.99], [-8610.23, -1688.64]],
    doors: [
      { on: [[-8607.37, -1689], [-8610.47, -1696.41]], s: 4.02, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The farmhouse of before 1919 at Ronggstrasse 12 at Rongg (two storeys in the Swiss building register, which gives
    // the farm's two buildings the one number; ridge 153.1; batch 0 of 11/1698/1026, 39 m²). No photograph shows it
    // (Mapillary has no views here, and no web image search could be run this round): a whitewashed rubble ground floor
    // under dark logs, brown shutters and a carved balcony to the valley are guessed after the old farmhouses of Langwies
    // (whitewashed rubble ground floors under dark weathered logs, small windows with green shutters, a carved balcony to
    // the valley, roofs of grey slabs).
    id: 'w326950099', name: 'the farmhouse at Ronggstrasse 12',
    exclude: [{ x: -8489.1, z: -1571.3, r: 3 }],
    floor: 143.58, storey: 2.71, base: 142.53, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 146.29, colour: C.logs },
    parts: [
      { ring: [[-8484.39, -1570.88], [-8486.43, -1575.22], [-8493.86, -1571.72], [-8491.82, -1567.38]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-8492.88, 153.13, -1569.62, -8485.44, 153.13, -1573.12, -8486.07, 151.71, -1576.22],
        [-8486.07, 151.71, -1576.22, -8485.44, 153.13, -1573.12, -8484.76, 153.13, -1573.44],
        [-8484.76, 153.13, -1573.44, -8485.44, 153.13, -1573.12, -8483.39, 151.83, -1570.52],
        [-8485.44, 153.13, -1573.12, -8492.88, 153.13, -1569.62, -8483.39, 151.83, -1570.52],
        [-8483.39, 151.83, -1570.52, -8492.88, 153.13, -1569.62, -8492.18, 151.83, -1566.38],
        [-8492.18, 151.83, -1566.38, -8492.88, 153.13, -1569.62, -8493.55, 153.13, -1569.3],
        [-8493.55, 153.13, -1569.3, -8492.88, 153.13, -1569.62, -8494.86, 151.71, -1572.08],
        [-8492.88, 153.13, -1569.62, -8486.07, 151.71, -1576.22, -8494.86, 151.71, -1572.08]
      ]
    }],
    outline: [[-8484.39, -1570.88], [-8486.43, -1575.22], [-8493.86, -1571.72], [-8491.82, -1567.38]],
    balconies: [
      { on: [[-8493.86, -1571.72], [-8491.82, -1567.38]], s0: 0.5, s1: 4.25, floors: [146.29, 149], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8484.39, -1570.88], [-8486.43, -1575.22]], s: 2.4, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8488.22, -1572.81, 154.03]]
  },
  {
    // The barn of before 1919 of the farm at Ronggstrasse 12, south of the farmhouse (ridge 155.7; batch 1 of
    // 11/1698/1026, 45 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): dark boards over a rubble foot and a hay door are guessed after the farms on the slope over the Arosastrasse
    // (whitewashed rubble ground floors under dark logs, dark barns of boards on rubble feet, roofs of grey slabs or dark
    // sheet).
    id: 'w326950100', name: 'the barn at Ronggstrasse 12',
    exclude: [{ x: -8479.8, z: -1588.7, r: 3 }],
    floor: 146.9, storey: 2.65, base: 145.85, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 149.55, colour: C.barn },
    winUpTo: 149.55,
    parts: [
      { ring: [[-8482.14, -1584.47], [-8475.85, -1586.06], [-8477.54, -1592.81], [-8483.84, -1591.23]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-8475.73, 155.7, -1589.71, -8476.7, 155.7, -1589.47, -8474.63, 154.52, -1585.33],
        [-8474.63, 154.52, -1585.33, -8476.7, 155.7, -1589.47, -8482.87, 154.52, -1583.26],
        [-8476.7, 155.7, -1589.47, -8483, 155.7, -1587.89, -8482.87, 154.52, -1583.26],
        [-8482.87, 154.52, -1583.26, -8483, 155.7, -1587.89, -8483.97, 155.7, -1587.64],
        [-8483.97, 155.7, -1587.64, -8483, 155.7, -1587.89, -8485.06, 154.28, -1591.96],
        [-8485.06, 154.28, -1591.96, -8483, 155.7, -1587.89, -8476.82, 154.28, -1594.03],
        [-8483, 155.7, -1587.89, -8476.7, 155.7, -1589.47, -8476.82, 154.28, -1594.03],
        [-8476.7, 155.7, -1589.47, -8475.73, 155.7, -1589.71, -8476.82, 154.28, -1594.03]
      ]
    }],
    outline: [[-8482.14, -1584.47], [-8475.85, -1586.06], [-8477.54, -1592.81], [-8483.84, -1591.23]],
    doors: [
      { on: [[-8475.85, -1586.06], [-8477.54, -1592.81]], s: 3.48, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-8483.84, -1591.23], [-8482.14, -1584.47]], s: 3.49, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The farmhouse of before 1919 at Ronggstrasse 14 at Discha Rongg (two storeys in the Swiss building register; ridge
    // 170.6; batches 1 and 0 of 11/1699/1025, 155 m², its lower annex on the north, which OpenStreetMap lacks, under a
    // roof of its own). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): a whitewashed rubble ground floor under dark logs, green shutters and a carved balcony to the valley are
    // guessed after the old farmhouses of Langwies (whitewashed rubble ground floors under dark weathered logs, small
    // windows with green shutters, a carved balcony to the valley, roofs of grey slabs).
    id: 'w326950101', name: 'the farmhouse at Ronggstrasse 14',
    exclude: [{ x: -8381.8, z: -1474.3, r: 3 }, { x: -8386.8, z: -1481.1, r: 3 }],
    floor: 160.81, storey: 3.09, base: 159.76, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 163.9, colour: C.logs },
    parts: [
      { ring: [[-8387.18, -1473.49], [-8384.89, -1469.53], [-8376.2, -1474.56], [-8378.71, -1478.91], [-8380.24, -1478.03]], roof: 0 },
      { ring: [[-8386.4, -1488.7], [-8393.65, -1484.7], [-8387.18, -1473.49], [-8380.01, -1477.63]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-8377.8, 169.08, -1478.33, -8378.23, 169.08, -1478.08, -8375.51, 167.65, -1474.38],
        [-8378.23, 169.08, -1478.08, -8386.93, 169.08, -1473.06, -8375.51, 167.65, -1474.38],
        [-8375.51, 167.65, -1474.38, -8386.93, 169.08, -1473.06, -8385.08, 167.65, -1468.85],
        [-8385.08, 167.65, -1468.85, -8386.93, 169.08, -1473.06, -8387.36, 169.08, -1472.8],
        [-8387.18, 169, -1473.49, -8386.93, 169.08, -1473.06, -8380.01, 169, -1477.63],
        [-8386.93, 169.08, -1473.06, -8378.23, 169.08, -1478.08, -8380.01, 169, -1477.63],
        [-8380.01, 169, -1477.63, -8378.23, 169.08, -1478.08, -8380.24, 168.92, -1478.03],
        [-8380.49, 168.84, -1478.46, -8380.24, 168.92, -1478.03, -8378.53, 168.84, -1479.6],
        [-8380.24, 168.92, -1478.03, -8378.23, 169.08, -1478.08, -8378.53, 168.84, -1479.6],
        [-8378.53, 168.84, -1479.6, -8378.23, 169.08, -1478.08, -8377.8, 169.08, -1478.33],
        [-8386.93, 169.08, -1473.06, -8387.18, 169, -1473.49, -8387.36, 169.08, -1472.8],
        [-8387.36, 169.08, -1472.8, -8387.18, 169, -1473.49, -8388.09, 168.84, -1474.07],
        [-8388.09, 168.84, -1474.07, -8387.18, 169, -1473.49, -8387.66, 168.84, -1474.32]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-8389.03, 170.62, -1476.69, -8381.86, 170.62, -1480.83, -8391.55, 168.72, -1481.05],
        [-8391.55, 168.72, -1481.05, -8381.86, 170.62, -1480.83, -8384.38, 168.72, -1485.19],
        [-8383.94, 168.72, -1485.44, -8384.38, 168.72, -1485.19, -8381.43, 170.62, -1481.08],
        [-8384.38, 168.72, -1485.19, -8381.86, 170.62, -1480.83, -8381.43, 170.62, -1481.08],
        [-8381.43, 170.62, -1481.08, -8381.86, 170.62, -1480.83, -8379.33, 169.19, -1477.45],
        [-8381.86, 170.62, -1480.83, -8389.03, 170.62, -1476.69, -8379.33, 169.19, -1477.45],
        [-8379.33, 169.19, -1477.45, -8389.03, 170.62, -1476.69, -8387.36, 169.19, -1472.8],
        [-8387.36, 169.19, -1472.8, -8389.03, 170.62, -1476.69, -8389.46, 170.62, -1476.44],
        [-8389.03, 170.62, -1476.69, -8391.55, 168.72, -1481.05, -8389.46, 170.62, -1476.44],
        [-8389.46, 170.62, -1476.44, -8391.55, 168.72, -1481.05, -8391.98, 168.72, -1480.8],
        [-8391.98, 168.72, -1480.8, -8391.55, 168.72, -1481.05, -8394.34, 167.18, -1484.89],
        [-8394.34, 167.18, -1484.89, -8391.55, 168.72, -1481.05, -8386.21, 167.24, -1489.37],
        [-8391.55, 168.72, -1481.05, -8384.38, 168.72, -1485.19, -8386.21, 167.24, -1489.37],
        [-8384.38, 168.72, -1485.19, -8383.94, 168.72, -1485.44, -8386.21, 167.24, -1489.37]
      ]
    }],
    outline: [[-8386.4, -1488.7], [-8393.65, -1484.7], [-8384.89, -1469.53], [-8376.2, -1474.56], [-8378.71, -1478.91], [-8380.24, -1478.03]],
    balconies: [
      { on: [[-8387.18, -1473.49], [-8384.89, -1469.53]], s0: 0.5, s1: 4, floors: [163.9], depth: 1.1, rail: 'carved' },
      { on: [[-8393.65, -1484.7], [-8387.18, -1473.49]], s0: 0.5, s1: 12.25, floors: [163.9], depth: 1.1, rail: 'carved' },
      { on: [[-8393.65, -1484.7], [-8387.18, -1473.49]], s0: 6.25, s1: 12.25, floors: [166.99], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8386.4, -1488.7], [-8393.65, -1484.7]], s: 4.14, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8384.69, -1480.24, 171.52]]
  },
  {
    // The barn of before 1919 of the farm at Ronggstrasse 14, south of the farmhouse (the register gives both the one
    // number; ridge 172.4; batches 3 and 2 of 11/1699/1025, 45 m², its lean-to on the east over a small shed that
    // OpenStreetMap draws apart). No photograph shows it (Mapillary has no views here, and no web image search could be
    // run this round): dark boards over a rubble foot and a hay door are guessed after the farms on the slope over the
    // Arosastrasse (whitewashed rubble ground floors under dark logs, dark barns of boards on rubble feet, roofs of grey
    // slabs or dark sheet).
    id: 'w1513893012', name: 'the barn at Ronggstrasse 14',
    exclude: [{ x: -8383.9, z: -1502.2, r: 3 }, { x: -8379, z: -1503.7, r: 3 }],
    floor: 163.04, storey: 2.7, base: 161.99, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w326950102'],
    timber: { from: 165.74, colour: C.barn },
    winUpTo: 165.74,
    parts: [
      { ring: [[-8386.36, -1498.82], [-8387.84, -1502.42], [-8383.19, -1504.34], [-8383.37, -1504.77], [-8381.74, -1505.45], [-8380.08, -1501.4]], roof: 0 },
      { ring: [[-8381.56, -1505.01], [-8377.8, -1506.56], [-8376.39, -1503.14], [-8377.59, -1502.65], [-8377.27, -1501.89], [-8379.96, -1500.78]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-8378.12, 170.96, -1500.59, -8380.97, 172.38, -1503.56, -8387.17, 170.96, -1496.86],
        [-8380.97, 172.38, -1503.56, -8387.25, 172.38, -1500.98, -8387.17, 170.96, -1496.86],
        [-8387.17, 170.96, -1496.86, -8387.25, 172.38, -1500.98, -8388.64, 172.38, -1500.4],
        [-8388.64, 172.38, -1500.4, -8387.25, 172.38, -1500.98, -8389.8, 171.26, -1503.23],
        [-8389.8, 171.26, -1503.23, -8387.25, 172.38, -1500.98, -8385.15, 171.26, -1505.15],
        [-8387.25, 172.38, -1500.98, -8380.97, 172.38, -1503.56, -8385.15, 171.26, -1505.15],
        [-8385.33, 171.08, -1505.59, -8385.15, 171.26, -1505.15, -8380.93, 171.08, -1507.4],
        [-8385.15, 171.26, -1505.15, -8380.97, 172.38, -1503.56, -8380.93, 171.08, -1507.4],
        [-8380.93, 171.08, -1507.4, -8380.97, 172.38, -1503.56, -8379.58, 172.38, -1504.14],
        [-8380.97, 172.38, -1503.56, -8378.12, 170.96, -1500.59, -8379.58, 172.38, -1504.14]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-8380.66, 171.51, -1501.16, -8380.24, 171.51, -1500.13, -8380.2, 171.39, -1501.35],
        [-8380.2, 171.39, -1501.35, -8380.24, 171.51, -1500.13, -8380.08, 171.36, -1501.4],
        [-8382.34, 171.51, -1505.23, -8381.74, 171.36, -1505.45, -8377.52, 170.32, -1507.21],
        [-8381.74, 171.36, -1505.45, -8381.56, 171.36, -1505.01, -8377.52, 170.32, -1507.21],
        [-8375.73, 170.32, -1502.87, -8377.52, 170.32, -1507.21, -8376.93, 170.62, -1502.38],
        [-8377.52, 170.32, -1507.21, -8381.56, 171.36, -1505.01, -8376.93, 170.62, -1502.38],
        [-8381.56, 171.36, -1505.01, -8380.08, 171.36, -1501.4, -8376.93, 170.62, -1502.38],
        [-8376.93, 170.62, -1502.38, -8380.08, 171.36, -1501.4, -8376.62, 170.62, -1501.62],
        [-8380.08, 171.36, -1501.4, -8380.24, 171.51, -1500.13, -8376.62, 170.62, -1501.62]
      ]
    }],
    outline: [[-8381.56, -1505.01], [-8381.74, -1505.45], [-8383.37, -1504.77], [-8383.19, -1504.34], [-8387.84, -1502.42], [-8386.36, -1498.82], [-8380.18, -1501.36], [-8379.96, -1500.78], [-8377.27, -1501.89], [-8377.59, -1502.65], [-8376.39, -1503.14], [-8377.8, -1506.56]],
    doors: [
      { on: [[-8387.84, -1502.42], [-8386.36, -1498.82]], s: 1.95, w: 2.99, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-8386.36, -1498.82], [-8380.08, -1501.4]], s: 3.39, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn alone in the meadows of Rütland (the register has no entry for it; ridge 101.5; batch 0 of 11/1699/1029, 56
    // m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this round):
    // weathered grey boards over a rubble foot and a hay door are guessed after the maiensäss huts and barns of the high
    // meadows (weathered silver-grey logs and boards on rubble feet, roofs of grey slabs).
    id: 'w1110319817', name: 'the barn at Rütland',
    exclude: [{ x: -8319.9, z: -1917.5, r: 3 }],
    floor: 92.84, storey: 2.72, base: 91.79, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 95.56, colour: C.greyLogs },
    winUpTo: 95.56,
    parts: [
      { ring: [[-8314.95, -1920.42], [-8319.76, -1923.24], [-8324.87, -1914.53], [-8320.07, -1911.71]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-8323.88, 101.52, -1917.21, -8323.45, 101.52, -1916.96, -8319.94, 98.44, -1923.93],
        [-8319.94, 98.44, -1923.93, -8323.45, 101.52, -1916.96, -8314.27, 98.44, -1920.6],
        [-8323.45, 101.52, -1916.96, -8318.64, 101.52, -1914.14, -8314.27, 98.44, -1920.6],
        [-8314.27, 98.44, -1920.6, -8318.64, 101.52, -1914.14, -8318.21, 101.52, -1913.88],
        [-8318.21, 101.52, -1913.88, -8318.64, 101.52, -1914.14, -8319.89, 100.45, -1911.03],
        [-8318.64, 101.52, -1914.14, -8323.45, 101.52, -1916.96, -8319.89, 100.45, -1911.03],
        [-8319.89, 100.45, -1911.03, -8323.45, 101.52, -1916.96, -8325.56, 100.45, -1914.36],
        [-8323.45, 101.52, -1916.96, -8323.88, 101.52, -1917.21, -8325.56, 100.45, -1914.36]
      ]
    }],
    outline: [[-8314.95, -1920.42], [-8319.76, -1923.24], [-8324.87, -1914.53], [-8320.07, -1911.71]],
    doors: [
      { on: [[-8324.87, -1914.53], [-8320.07, -1911.71]], s: 2.78, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-8320.07, -1911.71], [-8314.95, -1920.42]], s: 5.05, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A maiensäss house of 1919–45 at Bodaweg 7 at the foot of Janettsch Boda (two storeys in the Swiss building register;
    // ridge 387.4; batch 0 of 11/1702/1023, 72 m²). No photograph shows it (Mapillary has no views here, and no web image
    // search could be run this round): a whitewashed rubble ground floor under dark logs, green shutters and a carved
    // balcony to the valley are guessed after the maiensäss huts and barns of the high meadows (weathered silver-grey logs
    // and boards on rubble feet, roofs of grey slabs).
    id: 'w307584620', name: 'the house at Bodaweg 7',
    exclude: [{ x: -7738.6, z: -1251.7, r: 3 }],
    floor: 375.88, storey: 3.09, base: 374.83, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 378.97, colour: C.logs },
    parts: [
      { ring: [[-7735.12, -1256.57], [-7743.6, -1255.08], [-7742.3, -1247.73], [-7739.64, -1248.2], [-7739.4, -1246.84], [-7733.59, -1247.86]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-7734.31, 385.72, -1257.73, -7734.46, 387.38, -1252.82, -7733.48, 387.38, -1252.99],
        [-7733.48, 387.38, -1252.99, -7734.46, 387.38, -1252.82, -7732.44, 385.13, -1247.05],
        [-7740.21, 385.13, -1245.69, -7732.44, 385.13, -1247.05, -7740.45, 385.64, -1247.04],
        [-7732.44, 385.13, -1247.05, -7734.46, 387.38, -1252.82, -7740.45, 385.64, -1247.04],
        [-7734.46, 387.38, -1252.82, -7742.94, 387.38, -1251.33, -7740.45, 385.64, -1247.04],
        [-7740.45, 385.64, -1247.04, -7742.94, 387.38, -1251.33, -7743.12, 385.64, -1246.57],
        [-7743.12, 385.64, -1246.57, -7742.94, 387.38, -1251.33, -7743.92, 387.38, -1251.16],
        [-7743.92, 387.38, -1251.16, -7742.94, 387.38, -1251.33, -7744.75, 385.72, -1255.89],
        [-7742.94, 387.38, -1251.33, -7734.46, 387.38, -1252.82, -7744.75, 385.72, -1255.89],
        [-7734.46, 387.38, -1252.82, -7734.31, 385.72, -1257.73, -7744.75, 385.72, -1255.89]
      ]
    }],
    outline: [[-7735.12, -1256.57], [-7743.6, -1255.08], [-7742.3, -1247.73], [-7739.64, -1248.2], [-7739.4, -1246.84], [-7733.59, -1247.86]],
    balconies: [
      { on: [[-7743.6, -1255.08], [-7742.3, -1247.73]], s0: 0.5, s1: 6.75, floors: [378.97, 382.06], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-7735.12, -1256.57], [-7743.6, -1255.08]], s: 4.3, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-7737.29, -1253.24, 388.28]]
  },
  {
    // The western barn of Janettsch Boda (the register has no entry for it; ridge 393.3; batch 4 of 11/1703/1023, 67 m²).
    // No photograph shows it (Mapillary has no views here, and no web image search could be run this round): weathered
    // grey boards over a rubble foot and a hay door are guessed after the maiensäss huts and barns of the high meadows
    // (weathered silver-grey logs and boards on rubble feet, roofs of grey slabs).
    id: 'w307584617', name: 'the barn west of Janettsch Boda',
    exclude: [{ x: -7613.7, z: -1255.2, r: 3 }],
    floor: 384.65, storey: 3.3, base: 383.6, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 387.95, colour: C.greyLogs },
    winUpTo: 387.95,
    parts: [
      { ring: [[-7607.94, -1255.7], [-7613.95, -1260.88], [-7619.52, -1254.58], [-7613.52, -1249.4]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-7606.52, 391.26, -1255.79, -7610.93, 393.27, -1252.32, -7610.18, 393.27, -1251.66],
        [-7610.18, 393.27, -1251.66, -7610.93, 393.27, -1252.32, -7613.42, 391.38, -1248],
        [-7610.93, 393.27, -1252.32, -7616.94, 393.27, -1257.49, -7613.42, 391.38, -1248],
        [-7613.42, 391.38, -1248, -7616.94, 393.27, -1257.49, -7620.94, 391.38, -1254.48],
        [-7620.94, 391.38, -1254.48, -7616.94, 393.27, -1257.49, -7617.69, 393.27, -1258.15],
        [-7617.69, 393.27, -1258.15, -7616.94, 393.27, -1257.49, -7614.04, 391.26, -1262.28],
        [-7616.94, 393.27, -1257.49, -7610.93, 393.27, -1252.32, -7614.04, 391.26, -1262.28],
        [-7610.93, 393.27, -1252.32, -7606.52, 391.26, -1255.79, -7614.04, 391.26, -1262.28]
      ]
    }],
    outline: [[-7607.94, -1255.7], [-7613.95, -1260.88], [-7619.52, -1254.58], [-7613.52, -1249.4]],
    doors: [
      { on: [[-7607.94, -1255.7], [-7613.95, -1260.88]], s: 3.97, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-7613.52, -1249.4], [-7607.94, -1255.7]], s: 4.21, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A small barn in the middle of Janettsch Boda (the register has no entry for it; ridge 395.0; batch 5 of
    // 11/1703/1023, 40 m²; the low slab beside it on the north-east, its roof at the ground, is left out). No photograph
    // shows it (Mapillary has no views here, and no web image search could be run this round): weathered grey boards over
    // a rubble foot and a hay door are guessed after the maiensäss huts and barns of the high meadows (weathered
    // silver-grey logs and boards on rubble feet, roofs of grey slabs).
    id: 'w307584618', name: 'the barn in Janettsch Boda',
    exclude: [{ x: -7600.4, z: -1256, r: 3 }, { x: -7595.9, z: -1253.2, r: 3 }],
    floor: 385.65, storey: 2.65, base: 384.6, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 388.3, colour: C.greyLogs },
    winUpTo: 388.3,
    parts: [
      { ring: [[-7604.93, -1255.33], [-7599.24, -1251.68], [-7595.91, -1256.73], [-7601.49, -1260.31]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-7596.93, 395.04, -1253.83, -7597.55, 395.04, -1254.23, -7599.02, 393.62, -1250.64],
        [-7597.55, 395.04, -1254.23, -7603.19, 395.04, -1257.85, -7599.02, 393.62, -1250.64],
        [-7599.02, 393.62, -1250.64, -7603.19, 395.04, -1257.85, -7605.99, 393.62, -1255.12],
        [-7605.99, 393.62, -1255.12, -7603.19, 395.04, -1257.85, -7603.82, 395.04, -1258.26],
        [-7603.82, 395.04, -1258.26, -7603.19, 395.04, -1257.85, -7601.7, 393.62, -1261.34],
        [-7603.19, 395.04, -1257.85, -7597.55, 395.04, -1254.23, -7601.7, 393.62, -1261.34],
        [-7601.7, 393.62, -1261.34, -7597.55, 395.04, -1254.23, -7594.87, 393.62, -1256.95],
        [-7597.55, 395.04, -1254.23, -7596.93, 395.04, -1253.83, -7594.87, 393.62, -1256.95]
      ]
    }],
    outline: [[-7604.93, -1255.33], [-7599.24, -1251.68], [-7595.91, -1256.73], [-7601.49, -1260.31]],
    doors: [
      { on: [[-7595.91, -1256.73], [-7601.49, -1260.31]], s: 3.31, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-7604.93, -1255.33], [-7599.24, -1251.68]], s: 3.38, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The big barn and stable of Janettsch Boda (the register has no entry for it; ridge 396.0; batches 7 and 6 and 2 of
    // 11/1703/1023, 181 m², its stable and lean-to on the south-west under roofs of their own). No photograph shows it
    // (Mapillary has no views here, and no web image search could be run this round): weathered grey boards over a rubble
    // foot with a row of small stable windows and hay doors are guessed after the maiensäss huts and barns of the high
    // meadows (weathered silver-grey logs and boards on rubble feet, roofs of grey slabs).
    id: 'w307584628', name: 'the big barn of Janettsch Boda',
    exclude: [{ x: -7601.7, z: -1271.9, r: 3 }, { x: -7596.7, z: -1278.5, r: 3 }, { x: -7589, z: -1281.1, r: 3 }],
    floor: 384.47, storey: 3.08, base: 383.42, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 387.55, colour: C.greyLogs },
    winUpTo: 387.55,
    parts: [
      { ring: [[-7601.04, -1279.96], [-7593.82, -1273.75], [-7602.47, -1263.7], [-7609.69, -1269.9]], roof: 0 },
      { ring: [[-7602.98, -1277.71], [-7601.15, -1281.37], [-7599.89, -1281.6], [-7596.52, -1285.53], [-7590.7, -1280.53]], roof: 1 },
      { ring: [[-7590.04, -1277.87], [-7586.85, -1281.57], [-7589.8, -1284.11], [-7591.95, -1281.61]], roof: 2 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-7602.36, 393.69, -1262.28, -7605.9, 396, -1266.65, -7606.56, 396, -1265.89],
        [-7606.56, 396, -1265.89, -7605.9, 396, -1266.65, -7611.1, 393.69, -1269.8],
        [-7611.1, 393.69, -1269.8, -7605.9, 396, -1266.65, -7601.15, 393.69, -1281.37],
        [-7605.9, 396, -1266.65, -7597.26, 396, -1276.7, -7601.15, 393.69, -1281.37],
        [-7601.15, 393.69, -1281.37, -7597.26, 396, -1276.7, -7596.61, 396, -1277.46],
        [-7596.61, 396, -1277.46, -7597.26, 396, -1276.7, -7592.41, 393.69, -1273.86],
        [-7597.26, 396, -1276.7, -7605.9, 396, -1266.65, -7592.41, 393.69, -1273.86],
        [-7605.9, 396, -1266.65, -7602.36, 393.69, -1262.28, -7592.41, 393.69, -1273.86]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-7596.62, 390.77, -1286.94, -7592.58, 392.91, -1282.15, -7591.93, 392.91, -1282.9],
        [-7590.05, 391.93, -1281.29, -7591.93, 392.91, -1282.9, -7590.7, 391.93, -1280.53],
        [-7591.93, 392.91, -1282.9, -7592.58, 392.91, -1282.15, -7590.7, 391.93, -1280.53],
        [-7590.7, 391.93, -1280.53, -7592.58, 392.91, -1282.15, -7591.73, 391.93, -1279.32],
        [-7590.04, 391.05, -1277.87, -7591.73, 391.93, -1279.32, -7590.69, 391.05, -1277.11],
        [-7589.93, 390.66, -1276.46, -7590, 390.69, -1276.52, -7592.27, 390.65, -1273.73],
        [-7592.27, 390.65, -1273.73, -7590, 390.69, -1276.52, -7592.41, 390.73, -1273.86],
        [-7590, 390.69, -1276.52, -7590.69, 391.05, -1277.11, -7592.41, 390.73, -1273.86],
        [-7596.41, 391.12, -1270.74, -7595.65, 390.73, -1270.09, -7595.76, 391.12, -1271.5],
        [-7595.76, 391.12, -1271.5, -7595.65, 390.73, -1270.09, -7593.82, 391.12, -1273.75],
        [-7595.65, 390.73, -1270.09, -7592.41, 390.73, -1273.86, -7593.82, 391.12, -1273.75],
        [-7592.41, 390.73, -1273.86, -7590.69, 391.05, -1277.11, -7593.82, 391.12, -1273.75],
        [-7590.69, 391.05, -1277.11, -7591.73, 391.93, -1279.32, -7593.82, 391.12, -1273.75],
        [-7593.82, 391.12, -1273.75, -7591.73, 391.93, -1279.32, -7597.26, 392.91, -1276.7],
        [-7591.73, 391.93, -1279.32, -7592.58, 392.91, -1282.15, -7597.26, 392.91, -1276.7],
        [-7597.26, 392.91, -1276.7, -7592.58, 392.91, -1282.15, -7601.04, 391.19, -1279.96],
        [-7603.63, 391.19, -1276.95, -7602.98, 391.19, -1277.71, -7604.39, 390.84, -1277.6],
        [-7604.39, 390.84, -1277.6, -7602.98, 391.19, -1277.71, -7601.15, 390.84, -1281.37],
        [-7602.98, 391.19, -1277.71, -7601.04, 391.19, -1279.96, -7601.15, 390.84, -1281.37],
        [-7601.04, 391.19, -1279.96, -7592.58, 392.91, -1282.15, -7601.15, 390.84, -1281.37],
        [-7592.58, 392.91, -1282.15, -7596.62, 390.77, -1286.94, -7601.15, 390.84, -1281.37],
        [-7596.62, 390.77, -1286.94, -7601.3, 390.77, -1281.5, -7601.15, 390.84, -1281.37]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-7590.69, 391.59, -1277.11, -7590, 391.23, -1276.52, -7590.04, 391.59, -1277.87],
        [-7590, 391.23, -1276.52, -7589.93, 391.2, -1276.46, -7590.04, 391.59, -1277.87],
        [-7590.04, 391.59, -1277.87, -7589.93, 391.2, -1276.46, -7589, 391.59, -1279.07],
        [-7588.55, 392.47, -1283.03, -7590.05, 392.47, -1281.29, -7589, 391.59, -1279.07],
        [-7591.73, 392.47, -1279.32, -7590.04, 391.59, -1277.87, -7590.7, 392.47, -1280.53],
        [-7590.04, 391.59, -1277.87, -7589, 391.59, -1279.07, -7590.7, 392.47, -1280.53],
        [-7589, 391.59, -1279.07, -7590.05, 392.47, -1281.29, -7590.7, 392.47, -1280.53],
        [-7590.7, 392.47, -1280.53, -7590.05, 392.47, -1281.29, -7591.95, 391.97, -1281.61],
        [-7590.05, 392.47, -1281.29, -7588.55, 392.47, -1283.03, -7591.95, 391.97, -1281.61],
        [-7592.71, 391.67, -1282.26, -7591.95, 391.97, -1281.61, -7589.91, 391.67, -1285.52],
        [-7591.95, 391.97, -1281.61, -7588.55, 392.47, -1283.03, -7589.91, 391.67, -1285.52],
        [-7589.91, 391.67, -1285.52, -7588.55, 392.47, -1283.03, -7587.9, 392.47, -1283.79],
        [-7587.9, 392.47, -1283.79, -7588.55, 392.47, -1283.03, -7585.44, 391.2, -1281.68],
        [-7588.55, 392.47, -1283.03, -7589, 391.59, -1279.07, -7585.44, 391.2, -1281.68],
        [-7589, 391.59, -1279.07, -7589.93, 391.2, -1276.46, -7585.44, 391.2, -1281.68]
      ]
    }],
    outline: [[-7609.69, -1269.9], [-7602.47, -1263.7], [-7593.82, -1273.75], [-7599.38, -1278.54], [-7591.33, -1280.39], [-7590.04, -1277.87], [-7586.85, -1281.57], [-7589.8, -1284.11], [-7591.95, -1281.61], [-7596.52, -1285.53], [-7599.89, -1281.6], [-7601.15, -1281.37], [-7602.98, -1277.71]],
    doors: [
      { on: [[-7609.69, -1269.9], [-7602.47, -1263.7]], s: 4.76, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-7601.04, -1279.96], [-7609.69, -1269.9]], s: 6.63, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The maiensäss house of before 1919 at Bodaweg 8, the uppermost of Janettsch Boda (two storeys in the Swiss building
    // register; ridge 400.4; batch 3 of 11/1703/1023, 96 m²). No photograph shows it (Mapillary has no views here, and no
    // web image search could be run this round): a whitewashed rubble ground floor under dark logs, green shutters and a
    // carved balcony to the valley are guessed after the maiensäss huts and barns of the high meadows (weathered
    // silver-grey logs and boards on rubble feet, roofs of grey slabs).
    id: 'w307584621', name: 'the house at Bodaweg 8',
    exclude: [{ x: -7572.7, z: -1227.2, r: 3 }],
    floor: 390.01, storey: 2.66, base: 388.96, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 392.67, colour: C.logs },
    parts: [
      { ring: [[-7565.29, -1227.16], [-7576.74, -1233.87], [-7580.12, -1228.1], [-7574.38, -1224.74], [-7574.92, -1223.81], [-7569.21, -1220.47]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-7578.76, 400.37, -1231.41, -7578.33, 400.37, -1231.16, -7576.92, 398.71, -1234.55],
        [-7576.92, 398.71, -1234.55, -7578.33, 400.37, -1231.16, -7564.6, 398.71, -1227.34],
        [-7578.33, 400.37, -1231.16, -7566.88, 400.37, -1224.45, -7564.6, 398.71, -1227.34],
        [-7564.6, 398.71, -1227.34, -7566.88, 400.37, -1224.45, -7566.45, 400.37, -1224.2],
        [-7566.45, 400.37, -1224.2, -7566.88, 400.37, -1224.45, -7569.03, 398.12, -1219.78],
        [-7575.6, 398.12, -1223.63, -7569.03, 398.12, -1219.78, -7575.06, 398.59, -1224.56],
        [-7569.03, 398.12, -1219.78, -7566.88, 400.37, -1224.45, -7575.06, 398.59, -1224.56],
        [-7566.88, 400.37, -1224.45, -7578.33, 400.37, -1231.16, -7575.06, 398.59, -1224.56],
        [-7575.06, 398.59, -1224.56, -7578.33, 400.37, -1231.16, -7580.8, 398.59, -1227.92],
        [-7578.33, 400.37, -1231.16, -7578.76, 400.37, -1231.41, -7580.8, 398.59, -1227.92]
      ]
    }],
    outline: [[-7565.29, -1227.16], [-7576.74, -1233.87], [-7580.12, -1228.1], [-7574.38, -1224.74], [-7574.92, -1223.81], [-7569.21, -1220.47]],
    balconies: [
      { on: [[-7576.74, -1233.87], [-7580.12, -1228.1]], s0: 0.5, s1: 6, floors: [392.67, 395.33], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-7580.12, -1228.1], [-7574.38, -1224.74]], s: 3.33, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-7574.91, -1228.11, 401.27]]
  },
  {
    // The maiensäss house of before 1919 at Bodaweg 10 at the east end of Janettsch Boda (two storeys in the Swiss
    // building register; ridge 398.1; batch 0 of 11/1704/1023, 73 m²). No photograph shows it (Mapillary has no views
    // here, and no web image search could be run this round): a whitewashed rubble ground floor under dark logs, brown
    // shutters and a carved balcony to the valley are guessed after the maiensäss huts and barns of the high meadows
    // (weathered silver-grey logs and boards on rubble feet, roofs of grey slabs).
    id: 'w307584626', name: 'the house at Bodaweg 10',
    exclude: [{ x: -7549.3, z: -1265.1, r: 3 }],
    floor: 388.11, storey: 2.65, base: 387.06, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 390.76, colour: C.logs },
    parts: [
      { ring: [[-7546.77, -1266.71], [-7549.87, -1271.82], [-7554.38, -1269.09], [-7550.83, -1263.25], [-7553.94, -1261.36], [-7551.31, -1258.06], [-7544.23, -1262.35], [-7545.97, -1265.21], [-7545.37, -1265.57], [-7546.26, -1267.03]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-7542.86, 396.68, -1262.02, -7546.3, 398.06, -1261.1, -7545.78, 398.06, -1260.24],
        [-7545.78, 398.06, -1260.24, -7546.3, 398.06, -1261.1, -7551.54, 395.62, -1256.75],
        [-7555.43, 395.33, -1261.62, -7551.54, 395.62, -1256.75, -7552.21, 396.7, -1263.58],
        [-7551.54, 395.62, -1256.75, -7546.3, 398.06, -1261.1, -7552.21, 396.7, -1263.58],
        [-7546.3, 398.06, -1261.1, -7552.02, 398.06, -1270.52, -7552.21, 396.7, -1263.58],
        [-7552.21, 396.7, -1263.58, -7552.02, 398.06, -1270.52, -7555.75, 396.7, -1269.42],
        [-7555.75, 396.7, -1269.42, -7552.02, 398.06, -1270.52, -7552.54, 398.06, -1271.38],
        [-7552.54, 398.06, -1271.38, -7552.02, 398.06, -1270.52, -7549.54, 396.64, -1273.2],
        [-7549.54, 396.64, -1273.2, -7552.02, 398.06, -1270.52, -7546.43, 396.64, -1268.09],
        [-7552.02, 398.06, -1270.52, -7546.3, 398.06, -1261.1, -7546.43, 396.64, -1268.09],
        [-7545.92, 396.4, -1268.4, -7546.43, 396.64, -1268.09, -7544, 396.4, -1265.23],
        [-7544, 396.4, -1265.23, -7546.43, 396.64, -1268.09, -7544.59, 396.68, -1264.87],
        [-7546.43, 396.64, -1268.09, -7546.3, 398.06, -1261.1, -7544.59, 396.68, -1264.87],
        [-7546.3, 398.06, -1261.1, -7542.86, 396.68, -1262.02, -7544.59, 396.68, -1264.87]
      ]
    }],
    outline: [[-7546.77, -1266.71], [-7549.87, -1271.82], [-7554.38, -1269.09], [-7550.83, -1263.25], [-7553.94, -1261.36], [-7551.31, -1258.06], [-7544.23, -1262.35], [-7545.97, -1265.21], [-7545.37, -1265.57], [-7546.26, -1267.03]],
    balconies: [
      { on: [[-7549.87, -1271.82], [-7554.38, -1269.09]], s0: 0.5, s1: 4.75, floors: [390.76, 393.41], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-7554.38, -1269.09], [-7550.83, -1263.25]], s: 3.42, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-7547.38, -1264.61, 398.96]]
  }
];
lowerHouses('underwis', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

/**
 * The buildings the survey has under today's ground (the terrain model runs over them): their batches taken out, their
 * OpenStreetMap footprints given no walls (js/landmarks.js), nothing drawn
 */
export const BURIED = [
  { id: 'w214121829', name: 'the garage under the ground at Underwis 5', exclude: [{ x: -9223, z: -2361.5, r: 3 }] },
  { id: 'w326914729', name: 'the pit under the ground at Arosastrasse 62.1', exclude: [{ x: -9108.5, z: -1257.5, r: 3 }] }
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
  underwis: [-9205, -209.0, -2400, -9275, -225.9, -2340],
  alteGasse: [-9335, -225.5, -2398, -9300, -221.6, -2362],
  sonnenruti: [-9160, -124.1, -1345, -9118, -119.5, -1270],
  rongg: [-8645, 133.8, -1715, -8605, 137.3, -1680],
  discharongg: [-8410, 163.4, -1520, -8383, 166.0, -1488],
  janettschBoda: [-7640, 383.8, -1300, -7590, 390.3, -1262]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
