// The houses of Monstein's village centre along the Guferstrasse, the Hauptstrasse and the Chäscher, of Lücher, Rotsch, the
// Hauderalp and the Oberalp (js/guferstrasse.js), grouped by hamlet: in the village the old church by the brewery, the
// BierVision brewery in the old dairy, the Hotel Ducan, the carpentry, the fire station, the Walser houses and barns along the
// Guferstrasse and the Hauptstrasse and the new houses at Guferstrasse 12 and 12a; by the Monsteinerstrasse down at Lücher a
// stable and a barn; the farmhouses, the houses and the barns of Rotsch; the alp huts of the Hauderalp and the stables of the
// Oberalp: the round's buildings (mc-a … mc-zv) by hand in one module, the farmhouse at Hauptstrasse 17 and its stable as one,
// the three houses at Guferstrasse 12 and 12a as one, with the sheds and lean-tos in no list that stood as blank boxes beside
// them (the garage north of Hauptstrasse 15.2, the annex dug into the slope north of Guferstrasse 10, the lean-tos of the huts
// at Hauderalpstrasse 14 and 18). Each its surveyed volumes, its roofs and its look. Pure data and frame maths, shared by the
// browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
// Photographs: Mapillary has no street view of any of these buildings. Web searches (one per named house): for the church of
// Monstein photographs of its clock tower and nave (sure: the tower, the nave, the porch, the steps of the village), its look
// taken; for the brewery BierVision Monstein its front with the red "BRAUEREI" boards (sure), taken; for the Im Gada a photograph
// of the Hotel Ducan from the road (sure: its sign, the church's tower and the brewery's crates beyond), taken for the hotel; for
// the Gretahaus, the house Fanez, the Zügeblick and the Im Gada otherwise photographs of the village and other houses only: its
// look (dark log houses on whitewashed ground floors, red and green shutters, grey slab roofs) is taken for the rest, which is
// built in its hamlet's style; each one's note says what is guessed.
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
  greyLogs: [0.15, 0.135, 0.12],
  // (the old church's grey plinth and its tower's rough grey render)
  plinthGrey: [0.34, 0.34, 0.33], towerGrey: [0.33, 0.31, 0.28]
};
// The shutters' kinds (the walls' material draws them beside every window): none, green, white, brown, red; 5: none and
// the frames anthracite (the houses of today)
// The names' atlas (js/guferstrasse.js paints it): the brewery's red boards
export const ATLAS_SIZE = [256, 64];
export const ATLAS = { brauerei: [0, 0, 256, 64] };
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
    // The house Aegertji at Guferstrasse 9 (three storeys in the register): its lower part dug into the slope (ridge 80.4;
    // batch 22 of 11/1722/923, 93 m²) and its upper part (ridge 88.2; batch 0, 50 m²). No photograph shows it (Mapillary
    // has no views here; no web search for an unnamed building): a Walser house is guessed after the Walser village of
    // Monstein (dark log houses on whitewashed stone ground floors, red or green shutters, grey slab roofs; barns of dark
    // boards on rubble feet), as the photographs of the village the web searches found show it.
    id: 'w314190569', name: 'the house Aegertji at Guferstrasse 9',
    exclude: [{ x: -4193.2, z: 9360.7, r: 3 }, { x: -4189.2, z: 9356.8, r: 3 }],
    floor: 66.82, storey: 2.65, base: 65.77, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 69.47, colour: C.logs },
    parts: [
      { ring: [[-4187, 9362.54], [-4187.35, 9362.88], [-4186.01, 9364.25], [-4188.56, 9366.73], [-4189.87, 9365.38], [-4192.66, 9368.06], [-4200.28, 9360.2], [-4194.61, 9354.7]], roof: 0 },
      { ring: [[-4187, 9362.54], [-4183.74, 9359.38], [-4191.35, 9351.54], [-4194.61, 9354.7]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4195.82, 80.42, 9364.8, -4190.86, 80.42, 9359.99, -4194.61, 77.66, 9354.7],
        [-4194.61, 77.66, 9354.7, -4190.86, 80.42, 9359.99, -4190.15, 80.42, 9359.3],
        [-4187, 78.43, 9362.54, -4190.15, 80.42, 9359.3, -4187.35, 78.43, 9362.88],
        [-4190.15, 80.42, 9359.3, -4190.86, 80.42, 9359.99, -4187.35, 78.43, 9362.88],
        [-4185.93, 77.99, 9362.9, -4186.65, 77.99, 9363.59, -4184.6, 77.14, 9364.27],
        [-4184.6, 77.14, 9364.27, -4186.65, 77.99, 9363.59, -4188.58, 77.14, 9368.14],
        [-4188.58, 77.14, 9368.14, -4186.65, 77.99, 9363.59, -4189.89, 77.97, 9366.79],
        [-4186.65, 77.99, 9363.59, -4187.35, 78.43, 9362.88, -4189.89, 77.97, 9366.79],
        [-4187.35, 78.43, 9362.88, -4190.86, 80.42, 9359.99, -4189.89, 77.97, 9366.79],
        [-4190.86, 80.42, 9359.99, -4195.82, 80.42, 9364.8, -4189.89, 77.97, 9366.79],
        [-4189.89, 77.97, 9366.79, -4195.82, 80.42, 9364.8, -4192.68, 77.98, 9369.47],
        [-4192.68, 77.98, 9369.47, -4195.82, 80.42, 9364.8, -4196.54, 80.42, 9365.5],
        [-4196.54, 80.42, 9365.5, -4195.82, 80.42, 9364.8, -4201.7, 77.23, 9360.18],
        [-4195.82, 80.42, 9364.8, -4194.61, 77.66, 9354.7, -4201.7, 77.23, 9360.18],
        [-4201.7, 77.23, 9360.18, -4194.61, 77.66, 9354.7, -4193.26, 77.23, 9352],
        [-4193.26, 77.23, 9352, -4194.61, 77.66, 9354.7, -4192.56, 77.66, 9352.71]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-4187.16, 88.21, 9354.42, -4187.88, 88.21, 9355.11, -4182.33, 85.15, 9359.4],
        [-4187.35, 85.59, 9362.88, -4186.65, 85.15, 9363.59, -4187, 85.59, 9362.54],
        [-4186.65, 85.15, 9363.59, -4185.93, 85.15, 9362.9, -4187, 85.59, 9362.54],
        [-4185.93, 85.15, 9362.9, -4182.33, 85.15, 9359.4, -4187, 85.59, 9362.54],
        [-4187, 85.59, 9362.54, -4182.33, 85.15, 9359.4, -4190.15, 87.58, 9359.3],
        [-4182.33, 85.15, 9359.4, -4187.88, 88.21, 9355.11, -4190.15, 87.58, 9359.3],
        [-4187.88, 88.21, 9355.11, -4191.14, 88.21, 9358.28, -4190.15, 87.58, 9359.3],
        [-4190.86, 87.58, 9359.99, -4190.15, 87.58, 9359.3, -4191.86, 88.21, 9358.97],
        [-4190.15, 87.58, 9359.3, -4191.14, 88.21, 9358.28, -4191.86, 88.21, 9358.97],
        [-4191.86, 88.21, 9358.97, -4191.14, 88.21, 9358.28, -4196.02, 85.78, 9354.68],
        [-4191.14, 88.21, 9358.28, -4187.88, 88.21, 9355.11, -4196.02, 85.78, 9354.68],
        [-4196.02, 85.78, 9354.68, -4187.88, 88.21, 9355.11, -4191.33, 85.78, 9350.12],
        [-4187.88, 88.21, 9355.11, -4187.16, 88.21, 9354.42, -4191.33, 85.78, 9350.12]
      ]
    }],
    outline: [[-4200.28, 9360.2], [-4192.66, 9368.06], [-4189.87, 9365.38], [-4188.56, 9366.73], [-4186.01, 9364.25], [-4187.35, 9362.88], [-4183.74, 9359.38], [-4191.35, 9351.54]],
    balconies: [
      { on: [[-4200.28, 9360.2], [-4192.66, 9368.06]], s0: 0.5, s1: 4, floors: [69.47], depth: 1.1, rail: 'carved' },
      { on: [[-4200.28, 9360.2], [-4192.66, 9368.06]], s0: 0.5, s1: 10.25, floors: [72.12, 74.77], depth: 1.1, rail: 'carved' },
      { on: [[-4200.28, 9360.2], [-4192.66, 9368.06]], s0: 5.25, s1: 7.5, floors: [77.42], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-4183.74, 9359.38], [-4191.35, 9351.54]], s: 5.46, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4193.01, 9360.82, 81.32]]
  },
  {
    // The old church of Monstein at Hauptstrasse 30.1 by the brewery (Kirche in the register; OpenStreetMap's "Alte
    // Kirche"): its small nave under a saddle roof (ridge 73.7; batch 27 of 11/1722/923, 61 m²) and the tower at its
    // east-north-east end (batch 3, 18 m²: its walls to 79.5, the flared eaves of its cone to 81.4, the cone's tip at
    // 90.0). Photographs found by the web search for the Alte Kirche Monstein (sure: the brewery's white house behind it,
    // the tower over the village's roofs) show a white nave under grey stone slabs with few small windows, a plain tower
    // of rough grey render without a clock, an open belfry of dark boards under the flared, shingled cone, and a round
    // window inside the west gable. The engine draws the walls, the roofs and the door; the windows, the round window and
    // the belfry's boards and openings are js/guferstrasse.js's own. (The church St. Peter with its clock tower is
    // js/kirchenstrasse.js's.)
    id: 'w285750420', name: 'the old church of Monstein',
    exclude: [{ x: -4193.2, z: 9427.9, r: 3 }, { x: -4188.6, z: 9424.8, r: 3 }],
    floor: 63.22, storey: 2.81, base: 62.17, colour: C.offWhite, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    bands: [[63.9, C.plinthGrey]],
    parts: [
      { ring: [[-4191.29, 9422.57], [-4198.89, 9427.77], [-4195.15, 9433.23], [-4187.55, 9428.02]], roof: 0, closed: true },
      { ring: [[-4187.04, 9422.72], [-4185.97, 9425.15], [-4187.55, 9427.29], [-4190.19, 9427], [-4191.26, 9424.57], [-4189.69, 9422.42]], roof: 1, closed: true, colour: C.towerGrey }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4191.26, 71.35, 9424.57, -4196.9, 73.73, 9430.67, -4190.5, 73.74, 9426.29],
        [-4190.5, 73.74, 9426.29, -4196.9, 73.73, 9430.67, -4190.19, 72.63, 9427],
        [-4187.49, 70.17, 9427.22, -4187.55, 70.13, 9427.29, -4186.86, 68.55, 9428.15],
        [-4187.55, 70.13, 9427.29, -4188.09, 70.65, 9427.23, -4186.86, 68.55, 9428.15],
        [-4186.86, 68.55, 9428.15, -4188.09, 70.65, 9427.23, -4195.28, 68.55, 9433.92],
        [-4188.09, 70.65, 9427.23, -4190.19, 72.63, 9427, -4195.28, 68.55, 9433.92],
        [-4190.19, 72.63, 9427, -4196.9, 73.73, 9430.67, -4195.28, 68.55, 9433.92],
        [-4195.28, 68.55, 9433.92, -4196.9, 73.73, 9430.67, -4197.31, 73.73, 9430.96],
        [-4197.31, 73.73, 9430.96, -4196.9, 73.73, 9430.67, -4199.58, 68.55, 9427.64],
        [-4196.9, 73.73, 9430.67, -4191.26, 71.35, 9424.57, -4199.58, 68.55, 9427.64],
        [-4199.58, 68.55, 9427.64, -4191.26, 71.35, 9424.57, -4191.16, 68.55, 9421.87],
        [-4191.26, 71.35, 9424.57, -4190.57, 70.85, 9423.62, -4191.16, 68.55, 9421.87],
        [-4190.57, 70.85, 9423.62, -4190.25, 70.62, 9423.2, -4191.16, 68.55, 9421.87]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-4185.97, 81.36, 9425.15, -4188.62, 89.96, 9424.86, -4187.55, 81.36, 9427.29],
        [-4187.55, 81.36, 9427.29, -4188.62, 89.96, 9424.86, -4190.19, 81.36, 9427],
        [-4190.19, 81.36, 9427, -4188.62, 89.96, 9424.86, -4191.26, 81.36, 9424.57],
        [-4188.62, 89.96, 9424.86, -4189.69, 81.36, 9422.42, -4191.26, 81.36, 9424.57],
        [-4189.69, 81.36, 9422.42, -4188.62, 89.96, 9424.86, -4187.04, 81.36, 9422.72],
        [-4188.62, 89.96, 9424.86, -4185.97, 81.36, 9425.15, -4187.04, 81.36, 9422.72],
        [-4190.19, 81.36, 9427, -4191.26, 81.36, 9424.57, -4191.83, 79.49, 9424.5],
        [-4191.83, 79.49, 9424.5, -4191.26, 81.36, 9424.57, -4189.92, 79.49, 9421.89],
        [-4191.26, 81.36, 9424.57, -4189.69, 81.36, 9422.42, -4189.92, 79.49, 9421.89],
        [-4189.69, 81.36, 9422.42, -4187.04, 81.36, 9422.72, -4189.92, 79.49, 9421.89],
        [-4189.92, 79.49, 9421.89, -4187.04, 81.36, 9422.72, -4186.7, 79.49, 9422.25],
        [-4187.04, 81.36, 9422.72, -4185.97, 81.35, 9425.15, -4186.7, 79.49, 9422.25],
        [-4186.7, 79.49, 9422.25, -4185.97, 81.35, 9425.15, -4185.4, 79.49, 9425.21],
        [-4185.97, 81.35, 9425.15, -4187.55, 81.36, 9427.29, -4185.4, 79.49, 9425.21],
        [-4185.4, 79.49, 9425.21, -4187.55, 81.36, 9427.29, -4187.31, 79.49, 9427.82],
        [-4187.31, 79.49, 9427.82, -4187.55, 81.36, 9427.29, -4190.53, 79.49, 9427.47],
        [-4187.55, 81.36, 9427.29, -4190.19, 81.36, 9427, -4190.53, 79.49, 9427.47],
        [-4190.19, 81.36, 9427, -4191.83, 79.49, 9424.5, -4190.53, 79.49, 9427.47]
      ]
    }],
    outline: [[-4191.29, 9422.57], [-4198.89, 9427.77], [-4195.15, 9433.23], [-4187.55, 9428.02], [-4188.09, 9427.23], [-4187.55, 9427.29], [-4185.97, 9425.15], [-4187.04, 9422.72], [-4189.69, 9422.42], [-4190.57, 9423.62]],
    doors: [
      { on: [[-4195.15, 9433.23], [-4187.55, 9428.02]], s: 4.61, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // A house of two flats of 2014 at Hauptstrasse 34a (three storeys in the register) under a low saddle roof (ridge
    // 76.5; batch 24 of 11/1722/922, 96 m²). No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): white render under larch boards, dark frames and timber balconies to the valley are guessed after
    // the village's new houses.
    id: 'w1531632021', name: 'the house at Hauptstrasse 34a',
    exclude: [{ x: -4187.4, z: 9455.5, r: 3 }],
    floor: 61.86, storey: 3.14, base: 60.81, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 71.28, colour: C.larch },
    modern: true,
    parts: [
      { ring: [[-4194.52, 9453.82], [-4192.15, 9461.1], [-4180.27, 9457.23], [-4182.64, 9449.95]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4192.64, 74.45, 9462.05, -4193.36, 76.49, 9457.39, -4194.07, 76.49, 9457.63],
        [-4194.07, 76.49, 9457.63, -4193.36, 76.49, 9457.39, -4195.47, 74.45, 9453.34],
        [-4195.47, 74.45, 9453.34, -4193.36, 76.49, 9457.39, -4182.16, 74.45, 9449.01],
        [-4193.36, 76.49, 9457.39, -4181.48, 76.49, 9453.53, -4182.16, 74.45, 9449.01],
        [-4182.16, 74.45, 9449.01, -4181.48, 76.49, 9453.53, -4180.76, 76.49, 9453.29],
        [-4180.76, 76.49, 9453.29, -4181.48, 76.49, 9453.53, -4179.33, 74.45, 9457.71],
        [-4181.48, 76.49, 9453.53, -4193.36, 76.49, 9457.39, -4179.33, 74.45, 9457.71],
        [-4193.36, 76.49, 9457.39, -4192.64, 74.45, 9462.05, -4179.33, 74.45, 9457.71]
      ]
    }],
    outline: [[-4194.52, 9453.82], [-4192.15, 9461.1], [-4180.27, 9457.23], [-4182.64, 9449.95]],
    balconies: [
      { on: [[-4194.52, 9453.82], [-4192.15, 9461.1]], s0: 0.5, s1: 7, floors: [65, 68.14, 71.28], depth: 1.6, rail: 'timber' }
    ],
    doors: [
      { on: [[-4182.64, 9449.95], [-4194.52, 9453.82]], s: 6.25, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A house at Hauptstrasse 34 (three storeys in the register) under a saddle roof (ridge 73.3; batch 30 of 11/1722/922,
    // 74 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a Walser house
    // is guessed after the Walser village of Monstein (dark log houses on whitewashed stone ground floors, red or green
    // shutters, grey slab roofs; barns of dark boards on rubble feet), as the photographs of the village the web searches
    // found show it.
    id: 'w1531632020', name: 'the house at Hauptstrasse 34',
    exclude: [{ x: -4184.7, z: 9461.6, r: 3 }],
    floor: 61.43, storey: 3.3, base: 60.38, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 64.73, colour: C.logs },
    parts: [
      { ring: [[-4191.37, 9460.85], [-4189.4, 9466.91], [-4178.3, 9463.3], [-4180.27, 9457.23]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4178.63, 73.28, 9459.85, -4179.34, 73.28, 9460.08, -4177.35, 72.17, 9463.78],
        [-4179.34, 73.28, 9460.08, -4190.45, 73.28, 9463.69, -4177.35, 72.17, 9463.78],
        [-4177.35, 72.17, 9463.78, -4190.45, 73.28, 9463.69, -4189.88, 72.17, 9467.86],
        [-4189.88, 72.17, 9467.86, -4190.45, 73.28, 9463.69, -4191.16, 73.28, 9463.93],
        [-4192.09, 71.69, 9461.08, -4191.16, 73.28, 9463.93, -4191.37, 71.69, 9460.85],
        [-4191.16, 73.28, 9463.93, -4190.45, 73.28, 9463.69, -4191.37, 71.69, 9460.85],
        [-4191.37, 71.69, 9460.85, -4190.45, 73.28, 9463.69, -4180.27, 71.69, 9457.23],
        [-4190.45, 73.28, 9463.69, -4179.34, 73.28, 9460.08, -4180.27, 71.69, 9457.23],
        [-4179.34, 73.28, 9460.08, -4178.63, 73.28, 9459.85, -4180.27, 71.69, 9457.23],
        [-4178.63, 73.28, 9459.85, -4180.07, 70.82, 9455.43, -4180.27, 71.69, 9457.23],
        [-4180.27, 71.69, 9457.23, -4180.07, 70.82, 9455.43, -4180.78, 70.82, 9455.67]
      ]
    }],
    outline: [[-4191.37, 9460.85], [-4189.4, 9466.91], [-4178.3, 9463.3], [-4180.27, 9457.23]],
    balconies: [
      { on: [[-4191.37, 9460.85], [-4189.4, 9466.91]], s0: 0.5, s1: 5.75, floors: [64.73, 68.03], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-4180.27, 9457.23], [-4191.37, 9460.85]], s: 5.84, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4183.29, 9460.42, 74.18]]
  },
  {
    // A barn of 1900 at Hauptstrasse 11.1 under a low saddle roof (ridge 72.1; batch 28 of 11/1722/923, 118 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot and a hay door are guessed after the Walser village of Monstein (dark log houses on whitewashed stone ground
    // floors, red or green shutters, grey slab roofs; barns of dark boards on rubble feet), as the photographs of the
    // village the web searches found show it.
    id: 'w314192782', name: 'the barn at Hauptstrasse 11.1',
    exclude: [{ x: -4179.7, z: 9402.3, r: 3 }],
    floor: 62.51, storey: 2.65, base: 61.46, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 65.16, colour: C.barn },
    winUpTo: 65.16,
    parts: [
      { ring: [[-4172.07, 9406.52], [-4172.16, 9406.36], [-4171.72, 9405.84], [-4184.02, 9394.49], [-4189.15, 9399.83], [-4178.22, 9409.91]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4174.79, 72.11, 9408.03, -4186.58, 72.11, 9397.16, -4178.22, 70.73, 9409.91],
        [-4178.22, 70.73, 9409.91, -4186.58, 72.11, 9397.16, -4178.61, 70.57, 9410.13],
        [-4177.89, 70.45, 9411.24, -4178.61, 70.57, 9410.13, -4190.22, 70.45, 9399.87],
        [-4178.61, 70.57, 9410.13, -4186.58, 72.11, 9397.16, -4190.22, 70.45, 9399.87],
        [-4190.22, 70.45, 9399.87, -4186.58, 72.11, 9397.16, -4187.13, 72.11, 9396.65],
        [-4187.13, 72.11, 9396.65, -4186.58, 72.11, 9397.16, -4184.05, 70.37, 9393.44],
        [-4186.58, 72.11, 9397.16, -4174.79, 72.11, 9408.03, -4184.05, 70.37, 9393.44],
        [-4174.79, 72.11, 9408.03, -4172.07, 70.95, 9406.52, -4184.05, 70.37, 9393.44],
        [-4184.05, 70.37, 9393.44, -4172.07, 70.95, 9406.52, -4170.68, 70.37, 9405.77],
        [-4170.68, 70.37, 9405.77, -4172.07, 70.95, 9406.52, -4171.24, 70.71, 9406.44],
        [-4169.18, 71.16, 9409.89, -4171.24, 70.71, 9406.44, -4169.71, 71.46, 9410.47],
        [-4171.24, 70.71, 9406.44, -4172.07, 70.95, 9406.52, -4169.71, 71.46, 9410.47]
      ]
    }],
    outline: [[-4172.07, 9406.52], [-4172.16, 9406.36], [-4171.72, 9405.84], [-4184.02, 9394.49], [-4189.15, 9399.83], [-4178.22, 9409.91]],
    doors: [
      { on: [[-4171.72, 9405.84], [-4184.02, 9394.49]], s: 8.37, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The house Zügeblick at Guferstrasse 1 (three storeys in the register) under a saddle roof (ridge 78.3; batch 26 of
    // 11/1722/923, 98 m²). No photograph shows it for sure (Mapillary has no views here; the web search for its name found
    // other houses of the village): a Walser house is guessed after the Walser village of Monstein (dark log houses on
    // whitewashed stone ground floors, red or green shutters, grey slab roofs; barns of dark boards on rubble feet), as
    // the photographs of the village the web searches found show it.
    id: 'w314190570', name: 'the house Zügeblick at Guferstrasse 1',
    exclude: [{ x: -4178.4, z: 9371.9, r: 3 }],
    floor: 65.92, storey: 3, base: 64.87, colour: C.white, shutters: SHUTTERS.red, bay: 1, plinth: 0.35,
    timber: { from: 68.92, colour: C.logs },
    parts: [
      { ring: [[-4173.92, 9377.97], [-4170.97, 9375.22], [-4180.19, 9365.36], [-4184.38, 9369.28], [-4183.61, 9370.1], [-4185.8, 9372.14], [-4179.76, 9378.61], [-4176.32, 9375.4]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4183.35, 78.31, 9375.86, -4182.81, 78.31, 9375.35, -4186.86, 76.32, 9372.11],
        [-4186.86, 76.32, 9372.11, -4182.81, 78.31, 9375.35, -4184.67, 76.32, 9370.07],
        [-4182.81, 78.31, 9375.35, -4176.42, 78.31, 9369.39, -4184.67, 76.32, 9370.07],
        [-4185.44, 75.89, 9369.24, -4184.67, 76.32, 9370.07, -4180.15, 75.89, 9364.3],
        [-4184.67, 76.32, 9370.07, -4176.42, 78.31, 9369.39, -4180.15, 75.89, 9364.3],
        [-4180.15, 75.89, 9364.3, -4176.42, 78.31, 9369.39, -4175.88, 78.31, 9368.87],
        [-4175.88, 78.31, 9368.87, -4176.42, 78.31, 9369.39, -4169.91, 75, 9375.26],
        [-4173.95, 75, 9379.03, -4169.91, 75, 9375.26, -4176.35, 76.33, 9376.46],
        [-4169.91, 75, 9375.26, -4176.42, 78.31, 9369.39, -4176.35, 76.33, 9376.46],
        [-4176.42, 78.31, 9369.39, -4182.81, 78.31, 9375.35, -4176.35, 76.33, 9376.46],
        [-4176.35, 76.33, 9376.46, -4182.81, 78.31, 9375.35, -4179.79, 76.33, 9379.67],
        [-4182.81, 78.31, 9375.35, -4183.35, 78.31, 9375.86, -4179.79, 76.33, 9379.67]
      ]
    }],
    outline: [[-4173.92, 9377.97], [-4170.97, 9375.22], [-4180.19, 9365.36], [-4184.38, 9369.28], [-4183.61, 9370.1], [-4185.8, 9372.14], [-4179.76, 9378.61], [-4176.32, 9375.4]],
    balconies: [
      { on: [[-4185.8, 9372.14], [-4179.76, 9378.61]], s0: 0.5, s1: 8.25, floors: [68.92, 71.92], depth: 1.1, rail: 'carved' },
      { on: [[-4185.8, 9372.14], [-4179.76, 9378.61]], s0: 2, s1: 6.75, floors: [74.92], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-4170.97, 9375.22], [-4180.19, 9365.36]], s: 6.75, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4180.12, 9374.07, 79.21]]
  },
  {
    // A stable of 1900 at Lücher 3.1 by the Monsteinerstrasse under a saddle roof (ridge -115.9; batch 1 of 11/1722/937,
    // 39 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards
    // over a rubble foot and a door are guessed after the farms of Rotsch and Lücher on the slope under Monstein (Walser
    // log houses on whitewashed feet, barns of dark boards on rubble feet).
    id: 'w221134800', name: 'the stable at Lücher 3.1',
    exclude: [{ x: -4173.8, z: 7896.3, r: 3 }],
    floor: -127.33, storey: 3.26, base: -128.38, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -124.07, colour: C.barn },
    winUpTo: -124.07,
    parts: [
      { ring: [[-4170.58, 7893.28], [-4176.64, 7892.97], [-4176.96, 7899.38], [-4170.91, 7899.69]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4170.72, -115.91, 7896.04, -4176.78, -115.91, 7895.73, -4178.01, -117.54, 7900.33],
        [-4178.01, -117.54, 7900.33, -4176.78, -115.91, 7895.73, -4177.78, -115.91, 7895.68],
        [-4177.78, -115.91, 7895.68, -4176.78, -115.91, 7895.73, -4177.59, -117.62, 7891.92],
        [-4176.78, -115.91, 7895.73, -4170.72, -115.91, 7896.04, -4177.59, -117.62, 7891.92],
        [-4177.59, -117.62, 7891.92, -4170.72, -115.91, 7896.04, -4169.53, -117.62, 7892.33],
        [-4169.53, -117.62, 7892.33, -4170.72, -115.91, 7896.04, -4169.72, -115.91, 7896.1],
        [-4169.72, -115.91, 7896.1, -4170.72, -115.91, 7896.04, -4169.96, -117.54, 7900.74],
        [-4170.72, -115.91, 7896.04, -4178.01, -117.54, 7900.33, -4169.96, -117.54, 7900.74]
      ]
    }],
    outline: [[-4170.58, 7893.28], [-4176.64, 7892.97], [-4176.96, 7899.38], [-4170.91, 7899.69]],
    doors: [
      { on: [[-4170.58, 7893.28], [-4176.64, 7892.97]], s: 3.03, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-4170.91, 7899.69], [-4170.58, 7893.28]], s: 3.21, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 at Hauptstrasse 11.2 under a saddle roof (ridge 75.5; batch 15 of 11/1722/923, 68 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a
    // hay door are guessed after the Walser village of Monstein (dark log houses on whitewashed stone ground floors, red
    // or green shutters, grey slab roofs; barns of dark boards on rubble feet), as the photographs of the village the web
    // searches found show it.
    id: 'w314192785', name: 'the barn at Hauptstrasse 11.2',
    exclude: [{ x: -4173, z: 9412.3, r: 3 }],
    floor: 63.5, storey: 3.24, base: 62.45, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 66.74, colour: C.barn },
    winUpTo: 66.74,
    parts: [
      { ring: [[-4172.07, 9406.52], [-4167.33, 9414.42], [-4173.46, 9418.06], [-4178.61, 9410.13]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4169.72, 75.47, 9410.44, -4175.83, 75.47, 9414.41, -4166.43, 73.3, 9414.75],
        [-4166.43, 73.3, 9414.75, -4175.83, 75.47, 9414.41, -4173.69, 73.43, 9419.08],
        [-4173.69, 73.43, 9419.08, -4175.83, 75.47, 9414.41, -4176.46, 75.47, 9414.81],
        [-4179.66, 73.3, 9409.88, -4176.46, 75.47, 9414.81, -4179.42, 73.3, 9409.72],
        [-4176.46, 75.47, 9414.81, -4175.83, 75.47, 9414.41, -4179.42, 73.3, 9409.72],
        [-4175.83, 75.47, 9414.41, -4169.72, 75.47, 9410.44, -4179.42, 73.3, 9409.72],
        [-4179.42, 73.3, 9409.72, -4169.72, 75.47, 9410.44, -4171.8, 73.53, 9405.52],
        [-4171.8, 73.53, 9405.52, -4169.72, 75.47, 9410.44, -4169.09, 75.47, 9410.03],
        [-4169.72, 75.47, 9410.44, -4166.43, 73.3, 9414.75, -4169.09, 75.47, 9410.03],
        [-4169.09, 75.47, 9410.03, -4166.43, 73.3, 9414.75, -4166.31, 73.3, 9414.67]
      ]
    }],
    outline: [[-4172.07, 9406.52], [-4167.33, 9414.42], [-4173.46, 9418.06], [-4178.61, 9410.13]],
    doors: [
      { on: [[-4167.33, 9414.42], [-4172.07, 9406.52]], s: 4.61, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-4178.61, 9410.13], [-4173.46, 9418.06]], s: 4.73, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of flats of 2020 at Guferstrasse 6 (three storeys in the register) under a saddle roof (ridge 91.2; batch 6
    // of 11/1722/923, 151 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): white render under larch boards, dark frames and timber balconies to the valley are guessed after the
    // village's new houses.
    id: 'w1531580341', name: 'the house of flats at Guferstrasse 6',
    exclude: [{ x: -4168.7, z: 9352.5, r: 3 }],
    floor: 74.3, storey: 2.66, base: 73.25, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 84.94, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-4160.03, 9353.4], [-4169.05, 9343.86], [-4177.42, 9351.77], [-4168.4, 9361.31]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4168.4, 87.94, 9361.31, -4160.03, 87.94, 9353.4, -4172.97, 91.19, 9356.48],
        [-4160.03, 87.94, 9353.4, -4164.6, 91.19, 9348.56, -4172.97, 91.19, 9356.48],
        [-4164.6, 91.19, 9348.56, -4169.05, 87.94, 9343.86, -4172.97, 91.19, 9356.48],
        [-4172.97, 91.19, 9356.48, -4169.05, 87.94, 9343.86, -4177.42, 87.94, 9351.77]
      ]
    }],
    outline: [[-4160.03, 9353.4], [-4169.05, 9343.86], [-4177.42, 9351.77], [-4168.4, 9361.31]],
    balconies: [
      { on: [[-4177.42, 9351.77], [-4168.4, 9361.31]], s0: 0.5, s1: 12.5, floors: [76.96, 79.62, 82.28, 84.94], depth: 1.6, rail: 'timber' },
      { on: [[-4177.42, 9351.77], [-4168.4, 9361.31]], s0: 4.25, s1: 8.75, floors: [87.6], depth: 1.6, rail: 'timber' }
    ],
    doors: [
      { on: [[-4177.42, 9351.77], [-4168.4, 9361.31]], s: 6.56, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // The house Im Gada at Guferstrasse 3 and 5 (three storeys in the register) under a saddle roof (ridge 76.3; batch 16
    // of 11/1722/923, 93 m²). No photograph shows it for sure (Mapillary has no views here; the web search for its name
    // found other houses of the village): a Walser house is guessed after the Walser village of Monstein (dark log houses
    // on whitewashed stone ground floors, red or green shutters, grey slab roofs; barns of dark boards on rubble feet), as
    // the photographs of the village the web searches found show it.
    id: 'w314192780', name: 'the house Im Gada at Guferstrasse 3',
    exclude: [{ x: -4167.1, z: 9383.3, r: 3 }],
    floor: 64.47, storey: 3.19, base: 63.42, colour: C.white, shutters: SHUTTERS.red, bay: 1, plinth: 0.35,
    timber: { from: 67.66, colour: C.logs },
    parts: [
      { ring: [[-4163.02, 9386.88], [-4159.75, 9383.75], [-4166.42, 9376.77], [-4174.55, 9384.55], [-4169.44, 9389.88], [-4164.59, 9385.24]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4163.57, 76.33, 9378.67, -4164.11, 76.33, 9379.19, -4158.69, 74.16, 9383.77],
        [-4163.05, 74.16, 9387.94, -4158.69, 74.16, 9383.77, -4164.61, 74.86, 9386.3],
        [-4158.69, 74.16, 9383.77, -4164.11, 76.33, 9379.19, -4164.61, 74.86, 9386.3],
        [-4164.11, 76.33, 9379.19, -4172.23, 76.33, 9386.97, -4164.61, 74.86, 9386.3],
        [-4164.61, 74.86, 9386.3, -4172.23, 76.33, 9386.97, -4169.46, 74.86, 9390.94],
        [-4169.46, 74.86, 9390.94, -4172.23, 76.33, 9386.97, -4172.77, 76.33, 9387.48],
        [-4172.77, 76.33, 9387.48, -4172.23, 76.33, 9386.97, -4175.61, 74.8, 9384.53],
        [-4172.23, 76.33, 9386.97, -4164.11, 76.33, 9379.19, -4175.61, 74.8, 9384.53],
        [-4175.61, 74.8, 9384.53, -4164.11, 76.33, 9379.19, -4166.4, 74.8, 9375.71],
        [-4164.11, 76.33, 9379.19, -4163.57, 76.33, 9378.67, -4166.4, 74.8, 9375.71]
      ]
    }],
    outline: [[-4163.02, 9386.88], [-4159.75, 9383.75], [-4166.42, 9376.77], [-4174.55, 9384.55], [-4169.44, 9389.88], [-4164.59, 9385.24]],
    balconies: [
      { on: [[-4174.55, 9384.55], [-4169.44, 9389.88]], s0: 0.5, s1: 6.75, floors: [67.66, 70.85], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-4159.75, 9383.75], [-4166.42, 9376.77]], s: 4.83, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4167.41, 9381.1, 77.23]]
  },
  {
    // The brewery BierVision Monstein at Hauptstrasse 36 and 38 (Brauerei in the register, three storeys) in the old dairy
    // under a low saddle roof (ridge 77.7; batch 26 of 11/1722/922, 170 m²). Photographs found by the web search for the
    // brewery (sure: "BRAUEREI" on its front, the church's tower and the crates in its yard) show its long side to the
    // Hauptstrasse: white render, windows in brown frames without shutters, a wide door of red-brown boards and the red
    // "BRAUEREI" boards on the wall, a dark roof. The rear is guessed.
    id: 'w314192789', name: 'the BierVision brewery',
    exclude: [{ x: -4164.2, z: 9454.3, r: 3 }],
    floor: 65.52, storey: 3.09, base: 64.47, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-4154.26, 9453.97], [-4169.72, 9447.05], [-4174.17, 9457.01], [-4163.52, 9461.78], [-4160.5, 9459.36], [-4157.31, 9460.79]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4155.41, 77.65, 9457.76, -4155.87, 77.65, 9457.56, -4157.06, 76.21, 9461.45],
        [-4157.06, 76.21, 9461.45, -4155.87, 77.65, 9457.56, -4160.43, 76.21, 9459.94],
        [-4155.87, 77.65, 9457.56, -4171.32, 77.65, 9450.64, -4160.43, 76.21, 9459.94],
        [-4160.43, 76.21, 9459.94, -4171.32, 77.65, 9450.64, -4163.44, 74.97, 9462.36],
        [-4163.44, 74.97, 9462.36, -4171.32, 77.65, 9450.64, -4174.83, 74.97, 9457.26],
        [-4174.83, 74.97, 9457.26, -4171.32, 77.65, 9450.64, -4171.78, 77.65, 9450.44],
        [-4171.78, 77.65, 9450.44, -4171.32, 77.65, 9450.64, -4169.97, 75.87, 9446.39],
        [-4169.97, 75.87, 9446.39, -4171.32, 77.65, 9450.64, -4153.6, 75.87, 9453.72],
        [-4171.32, 77.65, 9450.64, -4155.87, 77.65, 9457.56, -4153.6, 75.87, 9453.72],
        [-4155.87, 77.65, 9457.56, -4155.41, 77.65, 9457.76, -4153.6, 75.87, 9453.72]
      ]
    }],
    outline: [[-4154.26, 9453.97], [-4169.72, 9447.05], [-4174.17, 9457.01], [-4163.52, 9461.78], [-4160.5, 9459.36], [-4157.31, 9460.79]],
    doors: [
      { on: [[-4154.26, 9453.97], [-4169.72, 9447.05]], s: 8.47, w: 1.1, colour: [0.22, 0.11, 0.05] },
      { on: [[-4154.26, 9453.97], [-4169.72, 9447.05]], s: 12.6, w: 2.4, colour: [0.3, 0.09, 0.05], garage: true }
    ],
    chimneys: [[-4160.77, 9454.38, 78.55]],
    letters: [
      { on: [[-4154.26, 9453.97], [-4169.72, 9447.05]], s: 4.2, w: 2.4, y0: 68.15, y1: 68.75, o: 0.04, key: 'brauerei' },
      { on: [[-4154.26, 9453.97], [-4169.72, 9447.05]], s: 12.6, w: 2.4, y0: 68.15, y1: 68.75, o: 0.04, key: 'brauerei' }
    ]
  },
  {
    // The Gretahaus at Hauptstrasse 38 (two storeys in the register) under a saddle roof (ridge 76.3; batch 20 of
    // 11/1722/922, 68 m²). No photograph shows it for sure (Mapillary has no views here; the web search for its name found
    // other houses of the village): a Walser house is guessed after the Walser village of Monstein (dark log houses on
    // whitewashed stone ground floors, red or green shutters, grey slab roofs; barns of dark boards on rubble feet), as
    // the photographs of the village the web searches found show it.
    id: 'w1117810039', name: 'the Gretahaus at Hauptstrasse 38',
    exclude: [{ x: -4162, z: 9468.3, r: 3 }],
    floor: 65.29, storey: 3.05, base: 64.24, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 68.34, colour: C.logs },
    parts: [
      { ring: [[-4163.62, 9474.3], [-4156.26, 9467.98], [-4160.77, 9462.45], [-4167.92, 9468.58]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4158.57, 76.29, 9465.14, -4165.82, 76.29, 9471.37, -4154.87, 74.38, 9468.1],
        [-4154.87, 74.38, 9468.1, -4165.82, 76.29, 9471.37, -4163.78, 74.38, 9475.75],
        [-4163.78, 74.38, 9475.75, -4165.82, 76.29, 9471.37, -4166.58, 76.29, 9472.02],
        [-4166.58, 76.29, 9472.02, -4165.82, 76.29, 9471.37, -4169.28, 74.38, 9468.43],
        [-4165.82, 76.29, 9471.37, -4158.57, 76.29, 9465.14, -4169.28, 74.38, 9468.43],
        [-4169.28, 74.38, 9468.43, -4158.57, 76.29, 9465.14, -4160.65, 74.38, 9461.02],
        [-4160.65, 74.38, 9461.02, -4158.57, 76.29, 9465.14, -4157.81, 76.29, 9464.49],
        [-4158.57, 76.29, 9465.14, -4154.87, 74.38, 9468.1, -4157.81, 76.29, 9464.49]
      ]
    }],
    outline: [[-4163.62, 9474.3], [-4156.26, 9467.98], [-4160.77, 9462.45], [-4167.92, 9468.58]],
    balconies: [
      { on: [[-4167.92, 9468.58], [-4163.62, 9474.3]], s0: 0.5, s1: 6.5, floors: [68.34, 71.39], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-4156.26, 9467.98], [-4160.77, 9462.45]], s: 3.57, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4162.92, 9470.07, 77.19]]
  },
  {
    // A house at Guferstrasse 5 and 5a (two storeys in the register) under a saddle roof (ridge 74.2; batch 2 of
    // 11/1722/923, 88 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a
    // Walser house is guessed after the Walser village of Monstein (dark log houses on whitewashed stone ground floors,
    // red or green shutters, grey slab roofs; barns of dark boards on rubble feet), as the photographs of the village the
    // web searches found show it.
    id: 'w314192783', name: 'the house at Guferstrasse 5',
    exclude: [{ x: -4160.3, z: 9395.2, r: 3 }],
    floor: 65.05, storey: 2.65, base: 64, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 67.7, colour: C.logs },
    parts: [
      { ring: [[-4156.69, 9399.63], [-4153.04, 9396.48], [-4159.04, 9389.17], [-4167.54, 9396.16], [-4163.23, 9401.41], [-4158.45, 9397.49]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4153.67, 72.64, 9394.54, -4154.9, 73, 9394.21, -4154.24, 72.64, 9395.01],
        [-4157.03, 73, 9391.62, -4154.9, 73, 9394.21, -4156.45, 72.64, 9391.14],
        [-4154.9, 73, 9394.21, -4153.67, 72.64, 9394.54, -4156.45, 72.64, 9391.14],
        [-4154.88, 74.17, 9398.06, -4158.91, 74.17, 9393.16, -4158.61, 72.9, 9397.63],
        [-4158.91, 74.17, 9393.16, -4165.53, 74.17, 9398.6, -4158.61, 72.9, 9397.63],
        [-4158.45, 72.9, 9397.49, -4158.61, 72.9, 9397.63, -4157.97, 72.63, 9398.07],
        [-4157.97, 72.63, 9398.07, -4158.61, 72.9, 9397.63, -4163.33, 72.63, 9402.47],
        [-4158.61, 72.9, 9397.63, -4165.53, 74.17, 9398.6, -4163.33, 72.63, 9402.47],
        [-4163.33, 72.63, 9402.47, -4165.53, 74.17, 9398.6, -4166.11, 74.17, 9399.08],
        [-4166.11, 74.17, 9399.08, -4165.53, 74.17, 9398.6, -4168.6, 72.63, 9396.05],
        [-4165.53, 74.17, 9398.6, -4158.91, 74.17, 9393.16, -4168.6, 72.63, 9396.05],
        [-4168.6, 72.63, 9396.05, -4158.91, 74.17, 9393.16, -4158.93, 72.64, 9388.12],
        [-4158.91, 74.17, 9393.16, -4157.03, 74.17, 9391.62, -4158.93, 72.64, 9388.12],
        [-4158.93, 72.64, 9388.12, -4157.03, 74.17, 9391.62, -4156.45, 74.17, 9391.14],
        [-4153.67, 72.64, 9394.54, -4156.45, 74.17, 9391.14, -4154.9, 73, 9394.21],
        [-4156.45, 74.17, 9391.14, -4157.03, 74.17, 9391.62, -4154.9, 73, 9394.21],
        [-4157.03, 74.17, 9391.62, -4158.91, 74.17, 9393.16, -4154.9, 73, 9394.21],
        [-4158.91, 74.17, 9393.16, -4154.88, 74.17, 9398.06, -4154.9, 73, 9394.21],
        [-4154.9, 73, 9394.21, -4154.88, 74.17, 9398.06, -4153.67, 72.64, 9394.54],
        [-4153.67, 72.64, 9394.54, -4154.88, 74.17, 9398.06, -4151.99, 72.64, 9396.57],
        [-4151.99, 72.64, 9396.57, -4154.88, 74.17, 9398.06, -4154.4, 74.17, 9398.64],
        [-4154.4, 74.17, 9398.64, -4154.88, 74.17, 9398.06, -4156.79, 72.63, 9400.69],
        [-4154.88, 74.17, 9398.06, -4158.61, 72.9, 9397.63, -4156.79, 72.63, 9400.69],
        [-4158.61, 72.9, 9397.63, -4159.03, 72.63, 9397.97, -4156.79, 72.63, 9400.69]
      ]
    }],
    outline: [[-4156.69, 9399.63], [-4153.04, 9396.48], [-4159.04, 9389.17], [-4167.54, 9396.16], [-4163.23, 9401.41], [-4158.45, 9397.49]],
    balconies: [
      { on: [[-4167.54, 9396.16], [-4163.23, 9401.41]], s0: 0.5, s1: 6.25, floors: [67.7, 70.35], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-4167.54, 9396.16], [-4163.23, 9401.41]], s: 3.4, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4162.16, 9397, 75.07]]
  },
  {
    // The fire station of Monstein at Guferstrasse 2.2 (Feuerwehrlokal Monstein in the register, 1950, one storey) under a
    // saddle roof (ridge 74.1; batch 1 of 11/1722/923, 99 m²). No photograph shows it (Mapillary has no views here; no web
    // search for an unnamed building): white render, a red door for the engine and a row of windows are guessed.
    id: 'w314192786', name: 'the fire station of Monstein',
    exclude: [{ x: -4156.4, z: 9416.2, r: 3 }],
    floor: 65.75, storey: 3, base: 64.7, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    timber: { from: 72.06, colour: C.barn },
    winUpTo: 68.75,
    parts: [
      { ring: [[-4159.47, 9422.56], [-4149.66, 9418.41], [-4153.29, 9409.82], [-4163.11, 9413.97]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4150.55, 74.11, 9413.73, -4151.47, 74.11, 9414.12, -4148.35, 71.69, 9418.94],
        [-4148.35, 71.69, 9418.94, -4151.47, 74.11, 9414.12, -4160, 71.69, 9423.87],
        [-4151.47, 74.11, 9414.12, -4161.29, 74.11, 9418.27, -4160, 71.69, 9423.87],
        [-4160, 71.69, 9423.87, -4161.29, 74.11, 9418.27, -4162.21, 74.11, 9418.66],
        [-4162.21, 74.11, 9418.66, -4161.29, 74.11, 9418.27, -4164.42, 71.69, 9413.44],
        [-4164.42, 71.69, 9413.44, -4161.29, 74.11, 9418.27, -4152.76, 71.69, 9408.51],
        [-4161.29, 74.11, 9418.27, -4151.47, 74.11, 9414.12, -4152.76, 71.69, 9408.51],
        [-4151.47, 74.11, 9414.12, -4150.55, 74.11, 9413.73, -4152.76, 71.69, 9408.51]
      ]
    }],
    outline: [[-4159.47, 9422.56], [-4149.66, 9418.41], [-4153.29, 9409.82], [-4163.11, 9413.97]],
    doors: [
      { on: [[-4163.11, 9413.97], [-4159.47, 9422.56]], s: 4.66, w: 3, colour: [0.42, 0.06, 0.04], garage: true }
    ]
  },
  {
    // A house of 2006 at Guferstrasse 4 (two storeys in the register) under a saddle roof (ridge 86.2; batch 4 of
    // 11/1722/923, 86 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // white render under larch boards and timber balconies to the valley are guessed after the village's new houses.
    id: 'w314190571', name: 'the house at Guferstrasse 4',
    exclude: [{ x: -4153.4, z: 9369.1, r: 3 }],
    floor: 73.29, storey: 2.66, base: 72.24, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 81.27, colour: C.larch },
    modern: true,
    parts: [
      { ring: [[-4153.78, 9375.67], [-4146.91, 9369.19], [-4153.14, 9362.59], [-4160.01, 9369.06]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4150.14, 86.21, 9365.77, -4157.01, 86.21, 9372.25, -4145.5, 83.87, 9369.23],
        [-4145.5, 83.87, 9369.23, -4157.01, 86.21, 9372.25, -4153.82, 83.87, 9377.08],
        [-4153.82, 83.87, 9377.08, -4157.01, 86.21, 9372.25, -4157.74, 86.21, 9372.93],
        [-4157.74, 86.21, 9372.93, -4157.01, 86.21, 9372.25, -4161.42, 83.87, 9369.02],
        [-4161.42, 83.87, 9369.02, -4157.01, 86.21, 9372.25, -4153.1, 83.87, 9361.17],
        [-4157.01, 86.21, 9372.25, -4150.14, 86.21, 9365.77, -4153.1, 83.87, 9361.17],
        [-4153.1, 83.87, 9361.17, -4150.14, 86.21, 9365.77, -4149.41, 86.21, 9365.08],
        [-4150.14, 86.21, 9365.77, -4145.5, 83.87, 9369.23, -4149.41, 86.21, 9365.08]
      ]
    }],
    outline: [[-4153.78, 9375.67], [-4146.91, 9369.19], [-4153.14, 9362.59], [-4160.01, 9369.06]],
    balconies: [
      { on: [[-4160.01, 9369.06], [-4153.78, 9375.67]], s0: 0.5, s1: 8.5, floors: [75.95, 78.61, 81.27], depth: 1.6, rail: 'timber' }
    ],
    doors: [
      { on: [[-4160.01, 9369.06], [-4153.78, 9375.67]], s: 4.54, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A garage and office of 1999 at Guferstrasse 7 (Garage/Büro in the register) under a saddle roof (ridge 79.8; batch
    // 12 of 11/1722/923, 41 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): white render, a garage door and a row of windows are guessed.
    id: 'w314192784', name: 'the garage and office at Guferstrasse 7',
    exclude: [{ x: -4151, z: 9401.2, r: 3 }],
    floor: 67.23, storey: 2.68, base: 66.18, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    timber: { from: 78.26, colour: C.larch },
    winUpTo: 72.59,
    parts: [
      { ring: [[-4150.61, 9396.7], [-4155.52, 9400.92], [-4151.38, 9405.74], [-4146.47, 9401.52]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4156.93, 77.87, 9400.82, -4153.06, 79.78, 9398.81, -4153.71, 79.78, 9398.05],
        [-4153.71, 79.78, 9398.05, -4153.06, 79.78, 9398.81, -4150.5, 77.87, 9395.29],
        [-4153.06, 79.78, 9398.81, -4148.92, 79.78, 9403.62, -4150.5, 77.87, 9395.29],
        [-4150.5, 77.87, 9395.29, -4148.92, 79.78, 9403.62, -4145.06, 77.87, 9401.62],
        [-4145.06, 77.87, 9401.62, -4148.92, 79.78, 9403.62, -4148.26, 79.78, 9404.38],
        [-4148.26, 79.78, 9404.38, -4148.92, 79.78, 9403.62, -4151.49, 77.87, 9407.15],
        [-4148.92, 79.78, 9403.62, -4153.06, 79.78, 9398.81, -4151.49, 77.87, 9407.15],
        [-4153.06, 79.78, 9398.81, -4156.93, 77.87, 9400.82, -4151.49, 77.87, 9407.15]
      ]
    }],
    outline: [[-4150.61, 9396.7], [-4155.52, 9400.92], [-4151.38, 9405.74], [-4146.47, 9401.52]],
    doors: [
      { on: [[-4155.52, 9400.92], [-4151.38, 9405.74]], s: 3.18, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // The carpentry at Hauptstrasse 13 (Schreinerei in the register): its workshop under a saddle roof (ridge 76.7; batch
    // 11 of 11/1722/923, 158 m²) and the higher wing west of it (ridge 79.3; batch 25, 79 m²). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): a rendered ground floor with wide doors under
    // dark boards is guessed after the Walser village of Monstein (dark log houses on whitewashed stone ground floors, red
    // or green shutters, grey slab roofs; barns of dark boards on rubble feet), as the photographs of the village the web
    // searches found show it.
    id: 'w314192788', name: 'the carpentry at Hauptstrasse 13',
    exclude: [{ x: -4146.7, z: 9432.9, r: 3 }, { x: -4145.1, z: 9426.5, r: 3 }],
    floor: 66.03, storey: 2.65, base: 64.98, colour: C.white, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 68.68, colour: C.barn },
    winUpTo: 68.68,
    parts: [
      { ring: [[-4140.16, 9433.68], [-4148.32, 9438.79], [-4152.65, 9431.86], [-4144.49, 9426.75]], roof: 0 },
      { ring: [[-4151.57, 9433.59], [-4154.24, 9429.31], [-4149.98, 9426.65], [-4151.79, 9423.75], [-4142.6, 9418.01], [-4135.41, 9429.51]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4153.69, 76.73, 9431.62, -4148.56, 79.28, 9429.29, -4148.95, 79.28, 9428.66],
        [-4144.89, 77.22, 9426.11, -4148.95, 79.28, 9428.66, -4144.49, 77.22, 9426.75],
        [-4148.95, 79.28, 9428.66, -4148.56, 79.28, 9429.29, -4144.49, 77.22, 9426.75],
        [-4148.56, 79.28, 9429.29, -4144.22, 79.28, 9436.22, -4144.49, 77.22, 9426.75],
        [-4144.49, 77.22, 9426.75, -4144.22, 79.28, 9436.22, -4140.16, 77.22, 9433.68],
        [-4139.76, 77.22, 9434.32, -4140.16, 77.22, 9433.68, -4143.82, 79.28, 9436.86],
        [-4140.16, 77.22, 9433.68, -4144.22, 79.28, 9436.22, -4143.82, 79.28, 9436.86],
        [-4143.82, 79.28, 9436.86, -4144.22, 79.28, 9436.22, -4148.56, 76.73, 9439.82],
        [-4144.22, 79.28, 9436.22, -4148.56, 79.28, 9429.29, -4148.56, 76.73, 9439.82],
        [-4148.56, 79.28, 9429.29, -4153.69, 76.73, 9431.62, -4148.56, 76.73, 9439.82]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-4142.73, 75.42, 9435.29, -4142.33, 75.42, 9435.93, -4140.16, 76.68, 9433.68],
        [-4142.33, 75.42, 9435.93, -4139.76, 76.68, 9434.32, -4140.16, 76.68, 9433.68],
        [-4144.49, 76.68, 9426.75, -4144.89, 76.68, 9426.11, -4149.03, 74.46, 9429.59],
        [-4144.89, 76.68, 9426.11, -4150.62, 74.46, 9427.05, -4149.03, 74.46, 9429.59],
        [-4150.62, 74.46, 9427.05, -4144.89, 76.68, 9426.11, -4151.01, 74.46, 9426.41],
        [-4144.89, 76.68, 9426.11, -4147.89, 76.68, 9421.32, -4151.01, 74.46, 9426.41],
        [-4151.01, 74.46, 9426.41, -4147.89, 76.68, 9421.32, -4152.82, 74.46, 9423.52],
        [-4152.82, 74.46, 9423.52, -4147.89, 76.68, 9421.32, -4148.29, 76.68, 9420.68],
        [-4148.29, 76.68, 9420.68, -4147.89, 76.68, 9421.32, -4142.36, 73.67, 9416.97],
        [-4147.89, 76.68, 9421.32, -4144.89, 76.68, 9426.11, -4142.36, 73.67, 9416.97],
        [-4144.89, 76.68, 9426.11, -4144.49, 76.68, 9426.75, -4142.36, 73.67, 9416.97],
        [-4134.77, 73.67, 9429.11, -4142.36, 73.67, 9416.97, -4135.41, 73.99, 9429.51],
        [-4142.36, 73.67, 9416.97, -4144.49, 76.68, 9426.75, -4135.41, 73.99, 9429.51],
        [-4135.41, 73.99, 9429.51, -4144.49, 76.68, 9426.75, -4138.22, 75.42, 9431.27],
        [-4144.49, 76.68, 9426.75, -4140.16, 76.68, 9433.68, -4138.22, 75.42, 9431.27],
        [-4138.22, 75.42, 9431.27, -4140.16, 76.68, 9433.68, -4137.68, 75.42, 9432.13],
        [-4140.16, 76.68, 9433.68, -4139.76, 76.68, 9434.32, -4137.68, 75.42, 9432.13],
        [-4137.68, 75.42, 9432.13, -4139.76, 76.68, 9434.32, -4137.28, 75.42, 9432.77],
        [-4149.03, 74.46, 9429.59, -4150.62, 74.46, 9427.05, -4152.65, 74.68, 9431.85],
        [-4151.17, 74.68, 9434.23, -4151.57, 74.68, 9433.59, -4151.81, 74.72, 9434.62],
        [-4151.57, 74.68, 9433.59, -4152.65, 74.68, 9431.85, -4151.81, 74.72, 9434.62],
        [-4151.81, 74.72, 9434.62, -4152.65, 74.68, 9431.85, -4155.28, 74.72, 9429.08],
        [-4152.65, 74.68, 9431.85, -4150.62, 74.46, 9427.05, -4155.28, 74.72, 9429.08],
        [-4155.28, 74.72, 9429.08, -4150.62, 74.46, 9427.05, -4151.01, 74.46, 9426.41]
      ]
    }],
    steps: [
      [-4137.68, 75.42, 9432.13, -4140.16, 76.68, 9433.68, -4142.73, 75.42, 9435.29]
    ],
    outline: [[-4135.41, 9429.51], [-4142.6, 9418.01], [-4151.79, 9423.75], [-4149.98, 9426.65], [-4154.24, 9429.31], [-4148.32, 9438.79], [-4140.16, 9433.68], [-4141.76, 9431.11]],
    doors: [
      { on: [[-4154.24, 9429.31], [-4151.57, 9433.59]], s: 2.52, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-4135.41, 9429.51], [-4142.6, 9418.01]], s: 6.78, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house at Hauptstrasse 42 (three storeys in the register) under a saddle roof (ridge 79.0; batch 31 of 11/1722/922,
    // 139 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a Walser house
    // is guessed after the Walser village of Monstein (dark log houses on whitewashed stone ground floors, red or green
    // shutters, grey slab roofs; barns of dark boards on rubble feet), as the photographs of the village the web searches
    // found show it.
    id: 'w314192791', name: 'the house at Hauptstrasse 42',
    exclude: [{ x: -4142.3, z: 9467, r: 3 }],
    floor: 67.71, storey: 2.79, base: 66.66, colour: C.white, shutters: SHUTTERS.red, bay: 1, plinth: 0.35,
    timber: { from: 70.5, colour: C.logs },
    parts: [
      { ring: [[-4136.8, 9463.4], [-4141.7, 9458.31], [-4150.24, 9466.54], [-4141.47, 9475.64], [-4134.28, 9468.71], [-4138.22, 9464.62]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4146.62, 78.98, 9471.74, -4145.9, 78.98, 9471.04, -4151.65, 76.05, 9466.51],
        [-4151.65, 76.05, 9466.51, -4145.9, 78.98, 9471.04, -4141.67, 76.05, 9456.9],
        [-4145.9, 78.98, 9471.04, -4137.36, 78.98, 9462.82, -4141.67, 76.05, 9456.9],
        [-4141.67, 76.05, 9456.9, -4137.36, 78.98, 9462.82, -4136.64, 78.98, 9462.12],
        [-4136.64, 78.98, 9462.12, -4137.36, 78.98, 9462.82, -4135.34, 78.24, 9463.47],
        [-4135.34, 78.24, 9463.47, -4137.36, 78.98, 9462.82, -4136.77, 78.28, 9464.69],
        [-4137.36, 78.98, 9462.82, -4145.9, 78.98, 9471.04, -4136.77, 78.28, 9464.69],
        [-4132.87, 76.05, 9468.74, -4136.77, 78.28, 9464.69, -4141.5, 76.05, 9477.05],
        [-4136.77, 78.28, 9464.69, -4145.9, 78.98, 9471.04, -4141.5, 76.05, 9477.05],
        [-4145.9, 78.98, 9471.04, -4146.62, 78.98, 9471.74, -4141.5, 76.05, 9477.05]
      ]
    }],
    outline: [[-4136.8, 9463.4], [-4141.7, 9458.31], [-4150.24, 9466.54], [-4141.47, 9475.64], [-4134.28, 9468.71], [-4138.22, 9464.62]],
    balconies: [
      { on: [[-4150.24, 9466.54], [-4141.47, 9475.64]], s0: 0.5, s1: 12, floors: [70.5, 73.29], depth: 1.1, rail: 'carved' },
      { on: [[-4150.24, 9466.54], [-4141.47, 9475.64]], s0: 5.25, s1: 7.25, floors: [76.08], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-4134.28, 9468.71], [-4138.22, 9464.62]], s: 2.84, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4142.5, 9469.02, 79.88]]
  },
  {
    // The Hotel Ducan by the Hauptstrasse (no address in the register; OpenStreetMap's w314192797, the hotel's sign in
    // js/shops-data.js): the long house under a saddle roof (ridge 85.2; batch 9 of 11/1722/923, 206 m²), its low annex
    // north (batch 24, 230 m², flat in the survey, an eaves slab round it) and the balconies along its front to the road
    // (batch 7, 46 m², a thin volume in the survey: drawn as a stack of balconies). A photograph found by the web search
    // for the Im Gada (sure: the sign "Hotel Ducan Restaurant", the church's tower and the brewery's crates beyond it)
    // shows its front to the road: a white ground floor with awnings, the upper storeys of brown shingles with red
    // shutters, two long carved balconies full of geraniums, a roof of rusty red sheet (drawn brown). Its gable riser and
    // the rear are left out or guessed.
    id: 'w314192797', name: 'the Hotel Ducan',
    exclude: [{ x: -4134.9, z: 9436.3, r: 3 }, { x: -4133.4, z: 9443.6, r: 3 }, { x: -4130.1, z: 9448.7, r: 3 }],
    floor: 67.16, storey: 3.03, base: 66.11, colour: C.white, shutters: SHUTTERS.red, bay: 1, plinth: 0.35,
    timber: { from: 70.19, colour: C.larch },
    parts: [
      { ring: [[-4123.34, 9437.25], [-4123.98, 9437.65], [-4125.1, 9435.86], [-4126.05, 9436.46], [-4127.59, 9434], [-4144.64, 9444.67], [-4141.98, 9448.91], [-4142.26, 9449.08], [-4149.4, 9437.67], [-4149.12, 9437.5], [-4148.32, 9438.79], [-4137.68, 9432.13], [-4138.49, 9430.84], [-4126.78, 9423.52], [-4120.48, 9433.58], [-4124.22, 9435.85]], top: 76.55 },
      { ring: [[-4123.32, 9438.69], [-4124.34, 9439.33], [-4122.3, 9442.58], [-4139.3, 9453.21], [-4144.64, 9444.67], [-4127.59, 9434], [-4126.05, 9436.46], [-4125.1, 9435.86]], roof: 0 },
      { ring: [[-4136.35, 9454.38], [-4138.41, 9453.12], [-4138.62, 9452.79], [-4122.96, 9442.99], [-4121.61, 9445.15]], top: 78.26, stack: true, rail: 'carved' }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-4123.34, 85.2, 9437.25, -4123.98, 85.2, 9437.65, -4122.29, 84.11, 9438.93],
        [-4122.29, 84.11, 9438.93, -4123.98, 85.2, 9437.65, -4123.3, 84.11, 9439.57],
        [-4123.98, 85.2, 9437.65, -4141.98, 85.2, 9448.92, -4123.3, 84.11, 9439.57],
        [-4123.3, 84.11, 9439.57, -4141.98, 85.2, 9448.92, -4121.27, 82.01, 9442.81],
        [-4121.27, 82.01, 9442.81, -4141.98, 85.2, 9448.92, -4139.53, 82.01, 9454.24],
        [-4139.53, 82.01, 9454.24, -4141.98, 85.2, 9448.92, -4142.62, 85.2, 9449.31],
        [-4142.62, 85.2, 9449.31, -4141.98, 85.2, 9448.92, -4145.67, 82.01, 9444.43],
        [-4127.35, 82.01, 9432.97, -4145.67, 82.01, 9444.43, -4125.81, 83.62, 9435.43],
        [-4145.67, 82.01, 9444.43, -4141.98, 85.2, 9448.92, -4125.81, 83.62, 9435.43],
        [-4141.98, 85.2, 9448.92, -4123.98, 85.2, 9437.65, -4125.81, 83.62, 9435.43],
        [-4125.81, 83.62, 9435.43, -4123.98, 85.2, 9437.65, -4124.86, 83.62, 9434.83],
        [-4123.98, 85.2, 9437.65, -4123.34, 85.2, 9437.25, -4124.86, 83.62, 9434.83]
      ]
    }],
    outline: [[-4124.22, 9435.85], [-4120.48, 9433.58], [-4126.78, 9423.52], [-4138.49, 9430.84], [-4137.68, 9432.13], [-4148.32, 9438.79], [-4149.12, 9437.5], [-4149.4, 9437.67], [-4142.26, 9449.08], [-4141.99, 9448.91], [-4139.3, 9453.21], [-4138.62, 9452.79], [-4138.41, 9453.12], [-4136.35, 9454.38], [-4121.61, 9445.15], [-4122.96, 9442.99], [-4122.3, 9442.58], [-4124.34, 9439.33], [-4123.32, 9438.69], [-4123.98, 9437.65], [-4123.34, 9437.25]],
    cornice: { out: 0.3, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    doors: [
      { on: [[-4149.4, 9437.67], [-4142.26, 9449.08]], s: 6.73, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4130.57, 9440.71, 86.1]]
  },
  {
    // A house of flats of 1966 at Guferstrasse 2 (three storeys in the register) under a saddle roof (ridge 85.6; batch 20
    // of 11/1722/923, 157 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): cream render under a storey of larch, brown shutters and timber balconies to the valley are guessed.
    id: 'w314192781', name: 'the house of flats at Guferstrasse 2',
    exclude: [{ x: -4129.4, z: 9393.8, r: 3 }],
    floor: 73.3, storey: 2.71, base: 72.25, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 78.72, colour: C.larch },
    parts: [
      { ring: [[-4129.36, 9403.08], [-4120.86, 9397.24], [-4129.49, 9384.69], [-4137.98, 9390.52]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4133, 85.63, 9399.55, -4132.17, 85.63, 9398.98, -4139.38, 81.42, 9390.26],
        [-4139.38, 81.42, 9390.26, -4132.17, 85.63, 9398.98, -4129.23, 81.42, 9383.3],
        [-4132.17, 85.63, 9398.98, -4123.67, 85.63, 9393.15, -4129.23, 81.42, 9383.3],
        [-4129.23, 81.42, 9383.3, -4123.67, 85.63, 9393.15, -4122.85, 85.63, 9392.58],
        [-4122.85, 85.63, 9392.58, -4123.67, 85.63, 9393.15, -4119.47, 83.46, 9397.5],
        [-4123.67, 85.63, 9393.15, -4132.17, 85.63, 9398.98, -4119.47, 83.46, 9397.5],
        [-4119.47, 83.46, 9397.5, -4132.17, 85.63, 9398.98, -4129.62, 83.46, 9404.47],
        [-4132.17, 85.63, 9398.98, -4133, 85.63, 9399.55, -4129.62, 83.46, 9404.47]
      ]
    }],
    outline: [[-4129.36, 9403.08], [-4120.86, 9397.24], [-4129.49, 9384.69], [-4137.98, 9390.52]],
    balconies: [
      { on: [[-4137.98, 9390.52], [-4129.36, 9403.08]], s0: 0.5, s1: 14.5, floors: [76.01, 78.72], depth: 1.3, rail: 'timber' },
      { on: [[-4137.98, 9390.52], [-4129.36, 9403.08]], s0: 5.75, s1: 14.5, floors: [81.43], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-4137.98, 9390.52], [-4129.36, 9403.08]], s: 7.62, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4128.94, 9397.85, 86.53]]
  },
  {
    // A farmhouse at Unterer Rotsch 1 (two storeys in the register) under a saddle roof (ridge -31.7; batch 1 of
    // 11/1722/934, 118 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a
    // Walser house is guessed after the farms of Rotsch and Lücher on the slope under Monstein (Walser log houses on
    // whitewashed feet, barns of dark boards on rubble feet).
    id: 'w796866069', name: 'the farmhouse at Unterer Rotsch 1',
    exclude: [{ x: -4118.8, z: 8157.5, r: 3 }],
    floor: -44.53, storey: 2.98, base: -45.58, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -41.55, colour: C.logs },
    parts: [
      { ring: [[-4120.34, 8154.22], [-4120.76, 8151.62], [-4125.18, 8152.34], [-4124.76, 8154.94], [-4125.46, 8155.05], [-4124.05, 8163.67], [-4112.09, 8161.72], [-4113.5, 8153.1]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4124.67, -34.45, 8164.54, -4124.8, -31.74, 8159.09, -4125.54, -31.74, 8159.21],
        [-4126.32, -34.25, 8154.43, -4125.54, -31.74, 8159.21, -4125.62, -34.25, 8154.32],
        [-4125.54, -31.74, 8159.21, -4124.8, -31.74, 8159.09, -4125.62, -34.25, 8154.32],
        [-4120.14, -35.61, 8150.76, -4126.04, -35.61, 8151.72, -4119.72, -34.25, 8153.35],
        [-4126.04, -35.61, 8151.72, -4125.62, -34.25, 8154.32, -4119.72, -34.25, 8153.35],
        [-4125.62, -34.25, 8154.32, -4124.8, -31.74, 8159.09, -4119.72, -34.25, 8153.35],
        [-4124.8, -31.74, 8159.09, -4112.84, -31.74, 8157.14, -4119.72, -34.25, 8153.35],
        [-4119.72, -34.25, 8153.35, -4112.84, -31.74, 8157.14, -4112.88, -34.25, 8152.24],
        [-4112.88, -34.25, 8152.24, -4112.84, -31.74, 8157.14, -4112.1, -31.74, 8157.02],
        [-4112.1, -31.74, 8157.02, -4112.84, -31.74, 8157.14, -4111.23, -34.45, 8162.34],
        [-4112.84, -31.74, 8157.14, -4124.8, -31.74, 8159.09, -4111.23, -34.45, 8162.34],
        [-4124.8, -31.74, 8159.09, -4124.67, -34.45, 8164.54, -4111.23, -34.45, 8162.34]
      ]
    }],
    outline: [[-4120.34, 8154.22], [-4120.76, 8151.62], [-4125.18, 8152.34], [-4124.76, 8154.94], [-4125.46, 8155.05], [-4124.05, 8163.67], [-4112.09, 8161.72], [-4113.5, 8153.1]],
    balconies: [
      { on: [[-4125.46, 8155.05], [-4124.05, 8163.67]], s0: 0.5, s1: 8, floors: [-41.55, -38.57], depth: 1.1, rail: 'carved' },
      { on: [[-4125.46, 8155.05], [-4124.05, 8163.67]], s0: 1.5, s1: 6.75, floors: [-35.59], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-4112.09, 8161.72], [-4113.5, 8153.1]], s: 4.37, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4120.69, 8159.33, -30.84]]
  },
  {
    // A barn of 1955 at Hauptstrasse 15.1 and 15.2 under a low roof (ridge 78.7; batch 29 of 11/1722/922, 62 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot and a door are guessed after the Walser village of Monstein (dark log houses on whitewashed stone ground
    // floors, red or green shutters, grey slab roofs; barns of dark boards on rubble feet), as the photographs of the
    // village the web searches found show it.
    id: 'w314193165', name: 'the barn at Hauptstrasse 15.2',
    exclude: [{ x: -4109.8, z: 9448.7, r: 3 }],
    floor: 71.85, storey: 2.65, base: 70.8, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 74.5, colour: C.barn },
    winUpTo: 74.5,
    parts: [
      { ring: [[-4104.36, 9449.76], [-4109.55, 9443.18], [-4115.38, 9447.78], [-4110.2, 9454.35]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4104.36, 77.29, 9449.76, -4109.55, 77.29, 9443.18, -4110.2, 78.69, 9454.35],
        [-4110.2, 78.69, 9454.35, -4109.55, 77.29, 9443.18, -4115.38, 78.69, 9447.78]
      ]
    }],
    outline: [[-4104.36, 9449.76], [-4109.55, 9443.18], [-4115.38, 9447.78], [-4110.2, 9454.35]],
    doors: [
      { on: [[-4115.38, 9447.78], [-4110.2, 9454.35]], s: 4.18, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-4104.36, 9449.76], [-4109.55, 9443.18]], s: 4.19, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable of 1955 at Hauptstrasse 15.3 under a saddle roof (ridge 81.7; batch 21 of 11/1722/923, 36 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot and a door are guessed after the Walser village of Monstein (dark log houses on whitewashed stone ground
    // floors, red or green shutters, grey slab roofs; barns of dark boards on rubble feet), as the photographs of the
    // village the web searches found show it.
    id: 'w314192787', name: 'the stable at Hauptstrasse 15.3',
    exclude: [{ x: -4108.4, z: 9434.8, r: 3 }],
    floor: 73.2, storey: 3.3, base: 72.15, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 76.5, colour: C.barn },
    winUpTo: 76.5,
    parts: [
      { ring: [[-4104.19, 9435.52], [-4107.5, 9430.67], [-4112.59, 9433.71], [-4109.36, 9438.91]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4102.79, 80.74, 9435.8, -4104.9, 81.74, 9432.7, -4109.67, 80.74, 9440.32],
        [-4104.9, 81.74, 9432.7, -4105.75, 81.74, 9433.23, -4109.67, 80.74, 9440.32],
        [-4105.75, 81.74, 9433.23, -4110.89, 81.74, 9436.45, -4109.67, 80.74, 9440.32],
        [-4109.67, 80.74, 9440.32, -4110.89, 81.74, 9436.45, -4111.74, 81.74, 9436.98],
        [-4113.97, 80.14, 9433.37, -4111.74, 81.74, 9436.98, -4107.2, 80.14, 9429.33],
        [-4111.74, 81.74, 9436.98, -4110.89, 81.74, 9436.45, -4107.2, 80.14, 9429.33],
        [-4110.89, 81.74, 9436.45, -4105.75, 81.74, 9433.23, -4107.2, 80.14, 9429.33],
        [-4105.75, 81.74, 9433.23, -4104.9, 81.74, 9432.7, -4107.2, 80.14, 9429.33]
      ]
    }],
    outline: [[-4104.19, 9435.52], [-4107.5, 9430.67], [-4112.59, 9433.71], [-4109.36, 9438.91]],
    doors: [
      { on: [[-4104.19, 9435.52], [-4107.5, 9430.67]], s: 2.94, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-4109.36, 9438.91], [-4104.19, 9435.52]], s: 3.09, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 at Unterer Rotsch 1.1 under a saddle roof (ridge -28.7; batch 0 of 11/1722/934, 106 m²) with its
    // lean-to (batch 2, 16 m², no footprint of its own in OpenStreetMap). No photograph shows it (Mapillary has no views
    // here; no web search for an unnamed building): dark boards over a rubble foot and a hay door are guessed after the
    // farms of Rotsch and Lücher on the slope under Monstein (Walser log houses on whitewashed feet, barns of dark boards
    // on rubble feet).
    id: 'w796866070', name: 'the barn at Unterer Rotsch 1.1',
    exclude: [{ x: -4105.5, z: 8162.6, r: 3 }, { x: -4106.3, z: 8169.7, r: 3 }],
    floor: -40.27, storey: 3.05, base: -41.32, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -37.22, colour: C.barn },
    winUpTo: -37.22,
    parts: [
      { ring: [[-4108.83, 8163.67], [-4108.6, 8161.28], [-4102.16, 8161.9], [-4102.4, 8164.29]], roof: 0 },
      { ring: [[-4101.2, 8164.41], [-4102.31, 8175.87], [-4111.49, 8174.98], [-4110.38, 8163.52]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4102.15, -31.24, 8164.32, -4101.89, -31.98, 8161.68, -4102.4, -31.24, 8164.29],
        [-4102.4, -31.24, 8164.29, -4101.89, -31.98, 8161.68, -4108.83, -31.24, 8163.67],
        [-4109.07, -31.24, 8163.65, -4108.83, -31.24, 8163.67, -4108.82, -31.98, 8161.01],
        [-4108.83, -31.24, 8163.67, -4101.89, -31.98, 8161.68, -4108.82, -31.98, 8161.01]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-4105.5, -28.66, 8163.24, -4105.57, -28.66, 8163.99, -4100.38, -31.11, 8163.73],
        [-4100.38, -31.11, 8163.73, -4105.57, -28.66, 8163.99, -4101.63, -31.11, 8176.68],
        [-4105.57, -28.66, 8163.99, -4106.68, -28.66, 8175.44, -4101.63, -31.11, 8176.68],
        [-4101.63, -31.11, 8176.68, -4106.68, -28.66, 8175.44, -4106.75, -28.66, 8176.19],
        [-4106.75, -28.66, 8176.19, -4106.68, -28.66, 8175.44, -4112.31, -30.73, 8175.65],
        [-4112.31, -30.73, 8175.65, -4106.68, -28.66, 8175.44, -4111.06, -30.73, 8162.7],
        [-4106.68, -28.66, 8175.44, -4105.57, -28.66, 8163.99, -4111.06, -30.73, 8162.7],
        [-4105.57, -28.66, 8163.99, -4105.5, -28.66, 8163.24, -4111.06, -30.73, 8162.7]
      ]
    }],
    outline: [[-4110.38, 8163.52], [-4111.49, 8174.98], [-4102.31, 8175.87], [-4101.2, 8164.41], [-4102.4, 8164.29], [-4102.16, 8161.9], [-4108.6, 8161.28], [-4108.83, 8163.67]],
    doors: [
      { on: [[-4102.31, 8175.87], [-4101.2, 8164.41]], s: 5.76, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A farmhouse of 1900 at Hauptstrasse 17 (Mehrfamilienhaus in the register, three storeys) under a low saddle roof
    // (ridge 85.4; batches 13 and 19 of 11/1722/922) with its stable at Hauptstrasse 17a (Stall in the register, one
    // storey; OpenStreetMap's w1531632011) under a saddle roof (ridge 88.2; batch 22, 116 m²) and the flat shed south of
    // them (78.9; batch 25, 62 m²). The survey's roofs overlap the two footprints; the house and its stable stand on one
    // outline set by hand under all their roofs. No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): a Walser house with a barn of dark boards is guessed after the Walser village of Monstein (dark
    // log houses on whitewashed stone ground floors, red or green shutters, grey slab roofs; barns of dark boards on
    // rubble feet), as the photographs of the village the web searches found show it.
    id: 'w314192807', name: 'the farmhouse at Hauptstrasse 17',
    exclude: [{ x: -4096.8, z: 9471, r: 3 }, { x: -4102.7, z: 9472, r: 3 }, { x: -4087.5, z: 9465.9, r: 3 }, { x: -4089.6, z: 9476.7, r: 3 }],
    floor: 71.5, storey: 2.66, base: 70.45, colour: C.white, shutters: SHUTTERS.red, bay: 1, plinth: 0.35,
    also: ['w1531632011'],
    timber: { from: 74.16, colour: C.logs },
    parts: [
      { ring: [[-4104.92, 9470.88], [-4096.66, 9479.41], [-4088.67, 9471.69], [-4096.5, 9462.74]], roof: 0 },
      { ring: [[-4086.52, 9473.64], [-4080.48, 9468.68], [-4086.11, 9460.97], [-4089.18, 9457.66], [-4094.01, 9462.33], [-4093.38, 9462.97], [-4095.11, 9464.65]], roof: 0 },
      { ring: [[-4102.65, 9469.17], [-4106.02, 9472.43], [-4102.02, 9476.57], [-4098.73, 9473.39]], roof: 0 },
      { ring: [[-4090.52, 9482.38], [-4095.21, 9477.53], [-4088.57, 9471.09], [-4086.64, 9473.73], [-4086.14, 9473.32], [-4083.99, 9476.06]], top: 78.89 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4092.04, 85.4, 9475.5, -4092.56, 85.4, 9474.96, -4096.67, 82.3, 9479.98],
        [-4100.96, 82.3, 9475.55, -4096.67, 82.3, 9479.98, -4100.43, 82.66, 9475.03],
        [-4100.43, 82.66, 9475.03, -4096.67, 82.3, 9479.98, -4098.73, 83.79, 9473.39],
        [-4096.67, 82.3, 9479.98, -4092.56, 85.4, 9474.96, -4098.73, 83.79, 9473.39],
        [-4092.56, 85.4, 9474.96, -4095.42, 85.4, 9472, -4098.73, 83.79, 9473.39],
        [-4098.73, 83.79, 9473.39, -4095.42, 85.4, 9472, -4098.56, 85.04, 9469.83],
        [-4098.56, 85.04, 9469.83, -4095.42, 85.4, 9472, -4098.51, 85.4, 9468.8],
        [-4098.56, 85.04, 9469.83, -4098.51, 85.4, 9468.8, -4099.48, 85.04, 9468.89],
        [-4098.51, 85.4, 9468.8, -4100.33, 85.4, 9466.93, -4099.48, 85.04, 9468.89],
        [-4099.48, 85.04, 9468.89, -4100.33, 85.4, 9466.93, -4102.65, 83.85, 9469.17],
        [-4104.97, 82.3, 9471.41, -4104.43, 82.66, 9470.89, -4105.49, 82.3, 9470.87],
        [-4104.43, 82.66, 9470.89, -4102.65, 83.85, 9469.17, -4105.49, 82.3, 9470.87],
        [-4105.49, 82.3, 9470.87, -4102.65, 83.85, 9469.17, -4100.85, 85.4, 9466.39],
        [-4102.65, 83.85, 9469.17, -4100.33, 85.4, 9466.93, -4100.85, 85.4, 9466.39],
        [-4100.85, 85.4, 9466.39, -4100.33, 85.4, 9466.93, -4096.48, 82.97, 9462.16],
        [-4094.57, 82.97, 9464.13, -4096.48, 82.97, 9462.16, -4095.11, 83.27, 9464.65],
        [-4095.11, 83.27, 9464.65, -4096.48, 82.97, 9462.16, -4095.14, 83.28, 9464.67],
        [-4096.48, 82.97, 9462.16, -4100.33, 85.4, 9466.93, -4095.14, 83.28, 9464.67],
        [-4100.33, 85.4, 9466.93, -4098.51, 85.4, 9468.8, -4095.14, 83.28, 9464.67],
        [-4095.14, 83.28, 9464.67, -4098.51, 85.4, 9468.8, -4095.38, 85.1, 9470.96],
        [-4098.51, 85.4, 9468.8, -4095.42, 85.4, 9472, -4095.38, 85.1, 9470.96],
        [-4095.38, 85.1, 9470.96, -4095.42, 85.4, 9472, -4094.88, 85.1, 9471.48],
        [-4094.88, 85.1, 9471.48, -4095.42, 85.4, 9472, -4094.46, 85.1, 9471.91],
        [-4095.42, 85.4, 9472, -4092.56, 85.4, 9474.96, -4094.46, 85.1, 9471.91],
        [-4094.46, 85.1, 9471.91, -4092.56, 85.4, 9474.96, -4088.86, 83.34, 9471.38],
        [-4092.56, 85.4, 9474.96, -4092.04, 85.4, 9475.5, -4088.86, 83.34, 9471.38],
        [-4092.04, 85.4, 9475.5, -4088.12, 83.22, 9471.71, -4088.86, 83.34, 9471.38],
        [-4088.86, 83.34, 9471.38, -4088.12, 83.22, 9471.71, -4088.72, 83.27, 9471.24],
        [-4088.12, 83.22, 9471.71, -4088.57, 83.18, 9471.09, -4088.72, 83.27, 9471.24],
        [-4098.51, 85.39, 9468.8, -4099.05, 85.39, 9469.32, -4098.56, 85.03, 9469.83],
        [-4098.56, 85.03, 9469.83, -4099.05, 85.39, 9469.32, -4098.73, 83.78, 9473.39],
        [-4099.05, 85.39, 9469.32, -4104.2, 85.39, 9474.31, -4098.73, 83.78, 9473.39],
        [-4098.73, 83.78, 9473.39, -4104.2, 85.39, 9474.31, -4098.79, 83.4, 9474.48],
        [-4098.79, 83.4, 9474.48, -4104.2, 85.39, 9474.31, -4102.04, 83.4, 9477.63],
        [-4102.04, 83.4, 9477.63, -4104.2, 85.39, 9474.31, -4104.74, 85.39, 9474.83],
        [-4104.74, 85.39, 9474.83, -4104.2, 85.39, 9474.31, -4107.08, 83.4, 9472.41],
        [-4100.33, 83.84, 9466.93, -4100.85, 83.4, 9466.39, -4102.65, 83.84, 9469.17],
        [-4100.85, 83.4, 9466.39, -4107.08, 83.4, 9472.41, -4102.65, 83.84, 9469.17],
        [-4107.08, 83.4, 9472.41, -4104.2, 85.39, 9474.31, -4102.65, 83.84, 9469.17],
        [-4104.2, 85.39, 9474.31, -4099.05, 85.39, 9469.32, -4102.65, 83.84, 9469.17],
        [-4102.65, 83.84, 9469.17, -4099.05, 85.39, 9469.32, -4099.48, 85.03, 9468.89],
        [-4099.05, 85.39, 9469.32, -4098.51, 85.39, 9468.8, -4099.48, 85.03, 9468.89],
        [-4092.01, 88.22, 9459.35, -4091.49, 88.22, 9459.89, -4089.17, 86.78, 9456.6],
        [-4084.98, 86.78, 9460.92, -4089.17, 86.78, 9456.6, -4085.66, 87.12, 9461.58],
        [-4089.17, 86.78, 9456.6, -4091.49, 88.22, 9459.89, -4085.66, 87.12, 9461.58],
        [-4085.66, 87.12, 9461.58, -4091.49, 88.22, 9459.89, -4087.83, 88.22, 9463.68],
        [-4088.56, 86.93, 9464.39, -4090.56, 86.93, 9466.33, -4088.14, 87.22, 9464.96],
        [-4090.56, 86.93, 9466.33, -4094.88, 87.22, 9471.48, -4088.14, 87.22, 9464.96],
        [-4088.56, 86.56, 9464.39, -4088.14, 86.56, 9464.96, -4085.66, 85.16, 9461.58],
        [-4088.14, 86.56, 9464.96, -4087.35, 86.56, 9466.04, -4085.66, 85.16, 9461.58],
        [-4086.11, 85.16, 9460.97, -4085.66, 85.16, 9461.58, -4086.04, 85.13, 9460.91],
        [-4086.54, 85.16, 9460.39, -4086.04, 85.13, 9460.91, -4085.93, 84.9, 9459.94],
        [-4086.04, 85.13, 9460.91, -4085.66, 85.16, 9461.58, -4085.93, 84.9, 9459.94],
        [-4085.93, 84.9, 9459.94, -4085.66, 85.16, 9461.58, -4079.45, 84.9, 9468.81],
        [-4085.66, 85.16, 9461.58, -4087.35, 86.56, 9466.04, -4079.45, 84.9, 9468.81],
        [-4087.35, 86.56, 9466.04, -4083.57, 86.56, 9471.22, -4079.45, 84.9, 9468.81],
        [-4079.45, 84.9, 9468.81, -4083.57, 86.56, 9471.22, -4083.13, 86.56, 9471.82],
        [-4083.13, 86.56, 9471.82, -4083.57, 86.56, 9471.22, -4086.78, 84.9, 9474.82],
        [-4088.57, 85.16, 9471.1, -4088.72, 85.09, 9471.25, -4088.63, 85.09, 9471.35],
        [-4088.72, 85.09, 9471.25, -4089.11, 84.9, 9471.62, -4088.63, 85.09, 9471.35],
        [-4089.11, 84.9, 9471.62, -4086.78, 84.9, 9474.82, -4088.63, 85.09, 9471.35],
        [-4086.78, 84.9, 9474.82, -4083.57, 86.56, 9471.22, -4088.63, 85.09, 9471.35],
        [-4088.63, 85.09, 9471.35, -4083.57, 86.56, 9471.22, -4088.57, 85.16, 9471.1],
        [-4083.57, 86.56, 9471.22, -4087.35, 86.56, 9466.04, -4088.57, 85.16, 9471.1],
        [-4087.35, 86.56, 9466.04, -4088.14, 87.22, 9464.96, -4088.57, 85.16, 9471.1],
        [-4088.14, 87.22, 9464.96, -4094.88, 87.22, 9471.48, -4088.57, 85.16, 9471.1],
        [-4092.56, 85.16, 9474.96, -4092.04, 84.79, 9475.5, -4092.02, 85.16, 9474.44],
        [-4092.04, 84.79, 9475.5, -4088.12, 84.79, 9471.71, -4092.02, 85.16, 9474.44],
        [-4092.02, 85.16, 9474.44, -4088.12, 84.79, 9471.71, -4088.86, 85.16, 9471.38],
        [-4088.12, 84.79, 9471.71, -4088.57, 85.16, 9471.1, -4088.86, 85.16, 9471.38],
        [-4088.57, 85.16, 9471.1, -4094.88, 87.22, 9471.48, -4088.86, 85.16, 9471.38],
        [-4088.86, 85.16, 9471.38, -4094.88, 87.22, 9471.48, -4094.46, 86.92, 9471.91],
        [-4094.46, 86.92, 9471.91, -4094.88, 87.22, 9471.48, -4095.42, 87.22, 9472],
        [-4095.42, 87.22, 9472, -4094.88, 87.22, 9471.48, -4095.38, 86.92, 9470.96],
        [-4093.38, 85.1, 9462.97, -4093.9, 84.79, 9462.43, -4093.92, 85.1, 9463.49],
        [-4093.9, 84.79, 9462.43, -4095.63, 84.79, 9464.11, -4093.92, 85.1, 9463.49],
        [-4095.63, 84.79, 9464.11, -4095.13, 85.09, 9464.62, -4093.92, 85.1, 9463.49],
        [-4095.13, 85.09, 9464.62, -4095.14, 85.1, 9464.67, -4093.92, 85.1, 9463.49],
        [-4093.92, 85.1, 9463.49, -4095.14, 85.1, 9464.67, -4091.13, 86.78, 9466.38],
        [-4095.14, 85.1, 9464.67, -4095.38, 86.92, 9470.96, -4091.13, 86.78, 9466.38],
        [-4095.38, 86.92, 9470.96, -4094.88, 87.22, 9471.48, -4091.13, 86.78, 9466.38],
        [-4094.88, 87.22, 9471.48, -4090.56, 86.93, 9466.33, -4091.13, 86.78, 9466.38],
        [-4091.13, 86.78, 9466.38, -4090.56, 86.93, 9466.33, -4093.92, 86.78, 9463.49],
        [-4090.56, 86.93, 9466.33, -4087.83, 88.22, 9463.68, -4093.92, 86.78, 9463.49],
        [-4087.83, 88.22, 9463.68, -4091.49, 88.22, 9459.89, -4093.92, 86.78, 9463.49],
        [-4093.92, 86.78, 9463.49, -4091.49, 88.22, 9459.89, -4095.07, 86.78, 9462.31],
        [-4091.49, 88.22, 9459.89, -4092.01, 88.22, 9459.35, -4095.07, 86.78, 9462.31]
      ]
    }],
    outline: [[-4104.92, 9470.88], [-4104.68, 9471.13], [-4106.02, 9472.43], [-4102.02, 9476.57], [-4100.67, 9475.27], [-4096.66, 9479.41], [-4094.97, 9477.78], [-4090.52, 9482.38], [-4083.99, 9476.06], [-4086.14, 9473.32], [-4080.48, 9468.68], [-4086.11, 9460.97], [-4089.18, 9457.66], [-4094.01, 9462.33], [-4093.38, 9462.97], [-4094.96, 9464.5], [-4096.5, 9462.74]],
    balconies: [
      { on: [[-4106.02, 9472.43], [-4102.02, 9476.57]], s0: 0.5, s1: 5.25, floors: [74.16, 76.82, 79.48], depth: 1.1, rail: 'carved' },
      { on: [[-4106.02, 9472.43], [-4102.02, 9476.57]], s0: 1.5, s1: 4, floors: [82.14], depth: 1.1, rail: 'carved' },
      { on: [[-4095.21, 9477.53], [-4090.52, 9482.38]], s0: 0.5, s1: 6, floors: [74.16], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-4095.21, 9477.53], [-4090.52, 9482.38]], s: 3.37, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4091.19, 9461.49, 89.12]]
  },
  {
    // A barn of 1900 at Guferstrasse 2.3 above the village under a saddle roof (ridge 111.7; batch 13 of 11/1722/923, 71
    // m²) with a lean-to (batch 5, 25 m²). No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): dark boards over a rubble foot are guessed after the Walser village of Monstein (dark log houses
    // on whitewashed stone ground floors, red or green shutters, grey slab roofs; barns of dark boards on rubble feet), as
    // the photographs of the village the web searches found show it.
    id: 'w314195209', name: 'the barn at Guferstrasse 2.3',
    exclude: [{ x: -4090.2, z: 9356.6, r: 3 }, { x: -4093.2, z: 9360.8, r: 3 }],
    floor: 98.94, storey: 2.71, base: 97.89, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 101.65, colour: C.barn },
    winUpTo: 101.65,
    parts: [
      { ring: [[-4088.58, 9362.49], [-4084.17, 9356.36], [-4091.84, 9350.84], [-4096.25, 9356.97]], roof: 0 },
      { ring: [[-4096.24, 9356.97], [-4097.82, 9359.17], [-4090.17, 9364.66], [-4088.6, 9362.47]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4094.03, 111.73, 9353.88, -4086.35, 111.73, 9359.4, -4083.12, 109.82, 9356.18],
        [-4083.12, 109.82, 9356.18, -4086.35, 111.73, 9359.4, -4085.75, 111.73, 9359.84],
        [-4085.75, 111.73, 9359.84, -4086.35, 111.73, 9359.4, -4088.41, 109.82, 9363.53],
        [-4086.35, 111.73, 9359.4, -4094.03, 111.73, 9353.88, -4088.41, 109.82, 9363.53],
        [-4088.41, 109.82, 9363.53, -4094.03, 111.73, 9353.88, -4097.3, 109.82, 9357.14],
        [-4097.3, 109.82, 9357.14, -4094.03, 111.73, 9353.88, -4094.64, 111.73, 9353.44],
        [-4094.64, 111.73, 9353.44, -4094.03, 111.73, 9353.88, -4092.01, 109.82, 9349.79],
        [-4094.03, 111.73, 9353.88, -4083.12, 109.82, 9356.18, -4092.01, 109.82, 9349.79]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-4096.24, 107.39, 9356.97, -4097.82, 107.02, 9359.17, -4095.63, 107.39, 9357.41],
        [-4095.63, 107.39, 9357.41, -4097.82, 107.02, 9359.17, -4089.21, 107.39, 9362.03],
        [-4097.82, 107.02, 9359.17, -4090.17, 107.02, 9364.66, -4089.21, 107.39, 9362.03],
        [-4089.21, 107.39, 9362.03, -4090.17, 107.02, 9364.66, -4088.6, 107.39, 9362.47]
      ]
    }],
    outline: [[-4088.58, 9362.49], [-4084.17, 9356.36], [-4091.84, 9350.84], [-4097.82, 9359.17], [-4090.17, 9364.66], [-4088.6, 9362.47]],
    doors: [
      { on: [[-4084.17, 9356.36], [-4091.84, 9350.84]], s: 4.72, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // Two houses of 2014 at Guferstrasse 12 and 12a (Einfamilienhaus in the register, three storeys) under saddle roofs
    // (ridges 92.1 and 93.7; batches 17 and 23 of 11/1722/923, 118 and 96 m²) and the low wing between them (batch 8, 60
    // m²; OpenStreetMap's three footprints held as one). No photograph shows it (Mapillary has no views here; no web
    // search for an unnamed building): white render under larch boards, dark frames and timber balconies to the valley are
    // guessed after the village's new houses.
    id: 'w965237052', name: 'the houses at Guferstrasse 12 and 12a',
    exclude: [{ x: -4094.2, z: 9411.3, r: 3 }, { x: -4086.1, z: 9417.3, r: 3 }, { x: -4079.5, z: 9424.7, r: 3 }],
    floor: 76.92, storey: 3.18, base: 75.87, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    also: ['w1531580325', 'w965237051'],
    timber: { from: 86.46, colour: C.larch },
    modern: true,
    parts: [
      { ring: [[-4102.05, 9410.99], [-4096.54, 9418.76], [-4086.47, 9411.61], [-4091.99, 9403.84]], roof: 0 },
      { ring: [[-4080.1, 9418.15], [-4087.09, 9412.05], [-4092.1, 9415.61], [-4084.05, 9422.64]], roof: 1 },
      { ring: [[-4079.85, 9417.87], [-4072.59, 9424.26], [-4079.14, 9431.7], [-4086.4, 9425.3]], roof: 2 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4099.7, 92.06, 9415.16, -4099.3, 92.06, 9414.87, -4102.75, 89.77, 9410.88],
        [-4102.75, 89.77, 9410.88, -4099.3, 92.06, 9414.87, -4091.87, 89.77, 9403.15],
        [-4099.3, 92.06, 9414.87, -4089.23, 92.06, 9407.72, -4091.87, 89.77, 9403.15],
        [-4091.87, 89.77, 9403.15, -4089.23, 92.06, 9407.72, -4088.82, 92.06, 9407.43],
        [-4088.82, 92.06, 9407.43, -4089.23, 92.06, 9407.72, -4085.77, 89.77, 9411.73],
        [-4089.23, 92.06, 9407.72, -4099.3, 92.06, 9414.87, -4085.77, 89.77, 9411.73],
        [-4085.77, 89.77, 9411.73, -4099.3, 92.06, 9414.87, -4096.65, 89.77, 9419.45],
        [-4099.3, 92.06, 9414.87, -4099.7, 92.06, 9415.16, -4096.65, 89.77, 9419.45]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-4080.1, 89.35, 9418.15, -4087.09, 89.35, 9412.05, -4080.43, 89.38, 9418.53],
        [-4087.09, 89.35, 9412.05, -4087.5, 89.38, 9412.34, -4080.43, 89.38, 9418.53],
        [-4080.43, 89.38, 9418.53, -4087.5, 89.38, 9412.34, -4083.72, 89.7, 9422.27],
        [-4087.5, 89.38, 9412.34, -4091.68, 89.7, 9415.31, -4083.72, 89.7, 9422.27],
        [-4083.72, 89.7, 9422.27, -4091.68, 89.7, 9415.31, -4084.05, 89.73, 9422.64],
        [-4091.68, 89.7, 9415.31, -4092.1, 89.73, 9415.61, -4084.05, 89.73, 9422.64]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-4083.17, 93.71, 9428.81, -4082.84, 93.71, 9428.43, -4087.1, 91.42, 9425.35],
        [-4087.1, 91.42, 9425.35, -4082.84, 93.71, 9428.43, -4079.89, 91.42, 9417.17],
        [-4082.84, 93.71, 9428.43, -4076.3, 93.71, 9421, -4079.89, 91.42, 9417.17],
        [-4079.89, 91.42, 9417.17, -4076.3, 93.71, 9421, -4075.97, 93.71, 9420.63],
        [-4075.97, 93.71, 9420.63, -4076.3, 93.71, 9421, -4071.89, 91.42, 9424.22],
        [-4076.3, 93.71, 9421, -4082.84, 93.71, 9428.43, -4071.89, 91.42, 9424.22],
        [-4071.89, 91.42, 9424.22, -4082.84, 93.71, 9428.43, -4079.1, 91.42, 9432.4],
        [-4082.84, 93.71, 9428.43, -4083.17, 93.71, 9428.81, -4079.1, 91.42, 9432.4]
      ]
    }],
    outline: [[-4102.05, 9410.99], [-4096.54, 9418.76], [-4092.1, 9415.61], [-4084.05, 9422.64], [-4086.4, 9425.3], [-4079.14, 9431.7], [-4072.59, 9424.26], [-4079.85, 9417.87], [-4080.1, 9418.15], [-4087.09, 9412.05], [-4086.47, 9411.61], [-4091.99, 9403.84]],
    balconies: [
      { on: [[-4102.05, 9410.99], [-4096.54, 9418.76]], s0: 0.5, s1: 9, floors: [80.1, 83.28, 86.46], depth: 1.6, rail: 'timber' },
      { on: [[-4092.1, 9415.61], [-4084.05, 9422.64]], s0: 0.5, s1: 10, floors: [80.1, 83.28, 86.46], depth: 1.6, rail: 'timber' },
      { on: [[-4086.4, 9425.3], [-4079.14, 9431.7]], s0: 0.5, s1: 9, floors: [83.28, 86.46], depth: 1.6, rail: 'timber' },
      { on: [[-4086.4, 9425.3], [-4079.14, 9431.7]], s0: 1.25, s1: 8.5, floors: [89.64], depth: 1.6, rail: 'timber' }
    ],
    doors: [
      { on: [[-4086.4, 9425.3], [-4079.14, 9431.7]], s: 4.84, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A barn of 1900 at Monsteinerstrasse 4.1 under a saddle roof (ridge -88.8; batch 2 of 11/1722/937, 41 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot and a door are guessed after the farms of Rotsch and Lücher on the slope under Monstein (Walser log houses on
    // whitewashed feet, barns of dark boards on rubble feet).
    id: 'w1030567738', name: 'the barn at Monsteinerstrasse 4.1',
    exclude: [{ x: -4087.2, z: 7915.7, r: 3 }],
    floor: -98.34, storey: 2.65, base: -99.39, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -95.69, colour: C.barn },
    winUpTo: -95.69,
    parts: [
      { ring: [[-4089.47, 7919.72], [-4083.3, 7917.95], [-4085.04, 7911.83], [-4091.22, 7913.6]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4083.36, -88.84, 7915.01, -4084.08, -88.84, 7915.22, -4082.37, -90.38, 7918.47],
        [-4082.37, -90.38, 7918.47, -4084.08, -88.84, 7915.22, -4089.98, -90.38, 7920.64],
        [-4084.08, -88.84, 7915.22, -4090.25, -88.84, 7916.98, -4089.98, -90.38, 7920.64],
        [-4089.98, -90.38, 7920.64, -4090.25, -88.84, 7916.98, -4090.97, -88.84, 7917.18],
        [-4090.97, -88.84, 7917.18, -4090.25, -88.84, 7916.98, -4092.14, -90.38, 7913.08],
        [-4090.25, -88.84, 7916.98, -4084.08, -88.84, 7915.22, -4092.14, -90.38, 7913.08],
        [-4092.14, -90.38, 7913.08, -4084.08, -88.84, 7915.22, -4084.53, -90.38, 7910.91],
        [-4084.08, -88.84, 7915.22, -4083.36, -88.84, 7915.01, -4084.53, -90.38, 7910.91]
      ]
    }],
    outline: [[-4089.47, 7919.72], [-4083.3, 7917.95], [-4085.04, 7911.83], [-4091.22, 7913.6]],
    doors: [
      { on: [[-4083.3, 7917.95], [-4085.04, 7911.83]], s: 3.18, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-4085.04, 7911.83], [-4091.22, 7913.6]], s: 3.21, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The house Fanez at Chäscher 8 (three storeys in the register) under a saddle roof (ridge 97.0; batch 14 of
    // 11/1722/923, 158 m²). No photograph shows it for sure (Mapillary has no views here; the web search for its name
    // found other houses of the village): a Walser house is guessed after the Walser village of Monstein (dark log houses
    // on whitewashed stone ground floors, red or green shutters, grey slab roofs; barns of dark boards on rubble feet), as
    // the photographs of the village the web searches found show it.
    id: 'w314193166', name: 'the house Fanez at Chäscher 8',
    exclude: [{ x: -4064.5, z: 9442.2, r: 3 }],
    floor: 83.03, storey: 3.01, base: 81.98, colour: C.white, shutters: SHUTTERS.red, bay: 1, plinth: 0.35,
    timber: { from: 86.04, colour: C.logs },
    parts: [
      { ring: [[-4064.41, 9451.36], [-4055.81, 9444.96], [-4064.63, 9433.1], [-4073.23, 9439.5]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4068.52, 96.99, 9448.34, -4067.32, 96.99, 9447.44, -4072.28, 94.06, 9443.28],
        [-4064.32, 91.77, 9431.01, -4075.32, 91.76, 9439.2, -4061.28, 94.06, 9435.09],
        [-4075.32, 91.76, 9439.2, -4072.28, 94.06, 9443.28, -4061.28, 94.06, 9435.09],
        [-4072.28, 94.06, 9443.28, -4067.32, 96.99, 9447.44, -4061.28, 94.06, 9435.09],
        [-4067.32, 96.99, 9447.44, -4058.72, 96.99, 9441.04, -4061.28, 94.06, 9435.09],
        [-4061.28, 94.06, 9435.09, -4058.72, 96.99, 9441.04, -4057.52, 96.99, 9440.15],
        [-4057.52, 96.99, 9440.15, -4058.72, 96.99, 9441.04, -4053.71, 94.06, 9445.26],
        [-4058.72, 96.99, 9441.04, -4067.32, 96.99, 9447.44, -4053.71, 94.06, 9445.26],
        [-4053.71, 94.06, 9445.26, -4067.32, 96.99, 9447.44, -4064.71, 94.06, 9453.46],
        [-4067.32, 96.99, 9447.44, -4068.52, 96.99, 9448.34, -4064.71, 94.06, 9453.46]
      ]
    }],
    outline: [[-4064.41, 9451.36], [-4055.81, 9444.96], [-4064.63, 9433.1], [-4073.23, 9439.5]],
    balconies: [
      { on: [[-4073.23, 9439.5], [-4064.41, 9451.36]], s0: 0.5, s1: 14.25, floors: [86.04, 89.05], depth: 1.1, rail: 'carved' },
      { on: [[-4073.23, 9439.5], [-4064.41, 9451.36]], s0: 4.75, s1: 14.25, floors: [92.06], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-4064.41, 9451.36], [-4055.81, 9444.96]], s: 5.36, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4064.13, 9446.2, 97.89]]
  },
  {
    // A farmhouse at Mittlerer Rotsch 2 (three storeys in the register) under a saddle roof (ridge 17.6; batch 1 of
    // 11/1723/934, 97 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a
    // Walser house is guessed after the farms of Rotsch and Lücher on the slope under Monstein (Walser log houses on
    // whitewashed feet, barns of dark boards on rubble feet).
    id: 'w796866071', name: 'the farmhouse at Mittlerer Rotsch 2',
    exclude: [{ x: -4018.7, z: 8173.8, r: 3 }],
    floor: 5.8, storey: 3.15, base: 4.75, colour: C.white, shutters: SHUTTERS.red, bay: 1, plinth: 0.35,
    timber: { from: 8.95, colour: C.logs },
    parts: [
      { ring: [[-4011.63, 8173.53], [-4021.19, 8167.12], [-4025.91, 8174.15], [-4016.34, 8180.56]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4016.07, 15.18, 8181.95, -4013.83, 17.63, 8176.81, -4027.3, 15.18, 8174.42],
        [-4013.83, 17.63, 8176.81, -4023.4, 17.63, 8170.4, -4027.3, 15.18, 8174.42],
        [-4027.3, 15.18, 8174.42, -4023.4, 17.63, 8170.4, -4024.23, 17.63, 8169.85],
        [-4024.23, 17.63, 8169.85, -4023.4, 17.63, 8170.4, -4021.47, 15.18, 8165.73],
        [-4023.4, 17.63, 8170.4, -4013.83, 17.63, 8176.81, -4021.47, 15.18, 8165.73],
        [-4021.47, 15.18, 8165.73, -4013.83, 17.63, 8176.81, -4010.24, 15.18, 8173.26],
        [-4010.24, 15.18, 8173.26, -4013.83, 17.63, 8176.81, -4013, 17.63, 8177.37],
        [-4013.83, 17.63, 8176.81, -4016.07, 15.18, 8181.95, -4013, 17.63, 8177.37]
      ]
    }],
    outline: [[-4011.63, 8173.53], [-4021.19, 8167.12], [-4025.91, 8174.15], [-4016.34, 8180.56]],
    balconies: [
      { on: [[-4021.19, 8167.12], [-4025.91, 8174.15]], s0: 0.5, s1: 7.75, floors: [8.95, 12.1], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-4011.63, 8173.53], [-4021.19, 8167.12]], s: 5.76, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4020.8, 8173.23, 18.53]]
  },
  {
    // A barn of 1800 at Mittlerer Rotsch 2.1 under a saddle roof (ridge 22.7; batch 0 of 11/1723/934, 88 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot and a hay door are guessed after the farms of Rotsch and Lücher on the slope under Monstein (Walser log houses
    // on whitewashed feet, barns of dark boards on rubble feet).
    id: 'w796866072', name: 'the barn at Mittlerer Rotsch 2.1',
    exclude: [{ x: -4001.2, z: 8175.5, r: 3 }],
    floor: 10.13, storey: 2.65, base: 9.08, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 12.78, colour: C.barn },
    winUpTo: 12.78,
    parts: [
      { ring: [[-4001.17, 8182.18], [-3994.6, 8174.7], [-4001.26, 8168.85], [-4007.84, 8176.33]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4001.07, 20.54, 8183.6, -4004.32, 22.73, 8179.41, -4004.98, 22.73, 8180.16],
        [-4004.98, 22.73, 8180.16, -4004.32, 22.73, 8179.41, -4009.25, 20.54, 8176.42],
        [-4004.32, 22.73, 8179.41, -3997.76, 22.74, 8171.93, -4009.25, 20.54, 8176.42],
        [-4009.25, 20.54, 8176.42, -3997.76, 22.74, 8171.93, -4001.36, 20.54, 8167.43],
        [-4001.36, 20.54, 8167.43, -3997.76, 22.74, 8171.93, -3997.1, 22.74, 8171.17],
        [-3997.1, 22.74, 8171.17, -3997.76, 22.74, 8171.93, -3993.18, 20.54, 8174.61],
        [-3997.76, 22.74, 8171.93, -4004.32, 22.73, 8179.41, -3993.18, 20.54, 8174.61],
        [-4004.32, 22.73, 8179.41, -4001.07, 20.54, 8183.6, -3993.18, 20.54, 8174.61]
      ]
    }],
    outline: [[-4001.17, 8182.18], [-3994.6, 8174.7], [-4001.26, 8168.85], [-4007.84, 8176.33]],
    doors: [
      { on: [[-4001.26, 8168.85], [-4007.84, 8176.33]], s: 4.98, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 at Rotschstrasse 16.1 under a saddle roof (ridge -17.6; batch 0 of 11/1723/936, 39 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a
    // door are guessed after the farms of Rotsch and Lücher on the slope under Monstein (Walser log houses on whitewashed
    // feet, barns of dark boards on rubble feet).
    id: 'w957770015', name: 'the barn at Rotschstrasse 16.1',
    exclude: [{ x: -3960.3, z: 7947, r: 3 }],
    floor: -25.99, storey: 3.3, base: -27.04, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -22.69, colour: C.barn },
    winUpTo: -22.69,
    parts: [
      { ring: [[-3957.67, 7950.68], [-3957.44, 7943.6], [-3962.96, 7943.42], [-3963.19, 7950.5]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3960.42, -17.63, 7942.76, -3960.44, -17.63, 7943.51, -3956.66, -19.18, 7942.88],
        [-3960.44, -17.63, 7943.51, -3960.67, -17.63, 7950.59, -3956.66, -19.18, 7942.88],
        [-3956.66, -19.18, 7942.88, -3960.67, -17.63, 7950.59, -3956.94, -19.18, 7951.46],
        [-3956.94, -19.18, 7951.46, -3960.67, -17.63, 7950.59, -3960.7, -17.63, 7951.34],
        [-3960.7, -17.63, 7951.34, -3960.67, -17.63, 7950.59, -3963.97, -19.18, 7951.23],
        [-3963.97, -19.18, 7951.23, -3960.67, -17.63, 7950.59, -3963.69, -19.18, 7942.65],
        [-3960.67, -17.63, 7950.59, -3960.44, -17.63, 7943.51, -3963.69, -19.18, 7942.65],
        [-3960.44, -17.63, 7943.51, -3960.42, -17.63, 7942.76, -3963.69, -19.18, 7942.65]
      ]
    }],
    outline: [[-3957.67, 7950.68], [-3957.44, 7943.6], [-3962.96, 7943.42], [-3963.19, 7950.5]],
    doors: [
      { on: [[-3957.67, 7950.68], [-3957.44, 7943.6]], s: 3.54, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 at Rotschstrasse 17.1 under a saddle roof (ridge 49.4; batch 2 of 11/1723/934, 70 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a
    // hay door are guessed after the farms of Rotsch and Lücher on the slope under Monstein (Walser log houses on
    // whitewashed feet, barns of dark boards on rubble feet).
    id: 'w796866075', name: 'the barn at Rotschstrasse 17.1',
    exclude: [{ x: -3906.9, z: 8243.8, r: 3 }],
    floor: 38.43, storey: 3.06, base: 37.38, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 41.49, colour: C.barn },
    winUpTo: 41.49,
    parts: [
      { ring: [[-3910.6, 8248.62], [-3901.12, 8245.79], [-3903.15, 8238.99], [-3912.63, 8241.81]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3912.61, 49.4, 8245.39, -3911.65, 49.4, 8245.11, -3913.88, 47.6, 8241.14],
        [-3911.65, 49.4, 8245.11, -3902.17, 49.4, 8242.28, -3913.88, 47.6, 8241.14],
        [-3913.88, 47.6, 8241.14, -3902.17, 49.4, 8242.28, -3902.48, 47.6, 8237.74],
        [-3902.48, 47.6, 8237.74, -3902.17, 49.4, 8242.28, -3901.21, 49.4, 8242],
        [-3901.21, 49.4, 8242, -3902.17, 49.4, 8242.28, -3899.88, 47.59, 8246.47],
        [-3899.88, 47.59, 8246.47, -3902.17, 49.4, 8242.28, -3911.28, 47.6, 8249.86],
        [-3902.17, 49.4, 8242.28, -3911.65, 49.4, 8245.11, -3911.28, 47.6, 8249.86],
        [-3911.65, 49.4, 8245.11, -3912.61, 49.4, 8245.39, -3911.28, 47.6, 8249.86]
      ]
    }],
    outline: [[-3910.6, 8248.62], [-3901.12, 8245.79], [-3903.15, 8238.99], [-3912.63, 8241.81]],
    doors: [
      { on: [[-3912.63, 8241.81], [-3910.6, 8248.62]], s: 3.55, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3910.6, 8248.62], [-3901.12, 8245.79]], s: 4.95, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An alp building at Hauderalpstrasse 8 (Alpgebäude in the register, one storey) under a saddle roof (ridge 320.5;
    // batch 1 of 11/1723/926, 93 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): grey logs over a rubble foot are guessed after the alp huts and stables of the Hauderalp and the Oberalp
    // (grey weathered logs and boards on rubble feet, roofs of grey slabs).
    id: 'w328679958', name: 'the alp building at Hauderalpstrasse 8',
    exclude: [{ x: -3890, z: 9068.7, r: 3 }],
    floor: 310.05, storey: 2.89, base: 309, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 312.94, colour: C.greyLogs },
    winUpTo: 312.94,
    parts: [
      { ring: [[-3887.25, 9075.52], [-3885.53, 9063.07], [-3892.87, 9062.06], [-3894.59, 9074.5]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3890.85, 320.5, 9075.02, -3889.13, 320.5, 9062.57, -3893.72, 318.7, 9060.93],
        [-3893.72, 318.7, 9060.93, -3889.13, 320.5, 9062.57, -3888.99, 320.5, 9061.59],
        [-3888.99, 320.5, 9061.59, -3889.13, 320.5, 9062.57, -3884.41, 318.7, 9062.22],
        [-3889.13, 320.5, 9062.57, -3890.85, 320.5, 9075.02, -3884.41, 318.7, 9062.22],
        [-3884.41, 318.7, 9062.22, -3890.85, 320.5, 9075.02, -3886.4, 318.7, 9076.64],
        [-3886.4, 318.7, 9076.64, -3890.85, 320.5, 9075.02, -3890.99, 320.5, 9076.01],
        [-3890.99, 320.5, 9076.01, -3890.85, 320.5, 9075.02, -3895.71, 318.7, 9075.36],
        [-3890.85, 320.5, 9075.02, -3893.72, 318.7, 9060.93, -3895.71, 318.7, 9075.36]
      ]
    }],
    outline: [[-3887.25, 9075.52], [-3885.53, 9063.07], [-3892.87, 9062.06], [-3894.59, 9074.5]],
    doors: [
      { on: [[-3887.25, 9075.52], [-3885.53, 9063.07]], s: 6.28, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3890.58, 9066.51, 321.4]]
  },
  {
    // A house of 1900 at Rotschstrasse 15 (Einfamilienhaus in the register, three storeys) under a saddle roof (ridge
    // 64.5; batch 0 of 11/1724/934, 44 m²). No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): a Walser house is guessed after the farms of Rotsch and Lücher on the slope under Monstein
    // (Walser log houses on whitewashed feet, barns of dark boards on rubble feet).
    id: 'w796866073', name: 'the house at Rotschstrasse 15',
    exclude: [{ x: -3883.8, z: 8171.6, r: 3 }],
    floor: 54.4, storey: 2.76, base: 53.35, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 57.16, colour: C.logs },
    parts: [
      { ring: [[-3880.33, 8168.36], [-3886.1, 8167.41], [-3887.33, 8174.85], [-3881.55, 8175.8]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3887.71, 64.47, 8171, -3886.72, 64.47, 8171.16, -3886.93, 62.67, 8166.26],
        [-3886.93, 62.67, 8166.26, -3886.72, 64.47, 8171.16, -3879.18, 62.67, 8167.53],
        [-3886.72, 64.47, 8171.16, -3880.94, 64.47, 8172.11, -3879.18, 62.67, 8167.53],
        [-3879.18, 62.67, 8167.53, -3880.94, 64.47, 8172.11, -3879.96, 64.47, 8172.27],
        [-3879.96, 64.47, 8172.27, -3880.94, 64.47, 8172.11, -3880.73, 62.67, 8176.95],
        [-3880.94, 64.47, 8172.11, -3886.72, 64.47, 8171.16, -3880.73, 62.67, 8176.95],
        [-3880.73, 62.67, 8176.95, -3886.72, 64.47, 8171.16, -3888.47, 62.67, 8175.68],
        [-3886.72, 64.47, 8171.16, -3887.71, 64.47, 8171, -3888.47, 62.67, 8175.68]
      ]
    }],
    outline: [[-3880.33, 8168.36], [-3886.1, 8167.41], [-3887.33, 8174.85], [-3881.55, 8175.8]],
    balconies: [
      { on: [[-3886.1, 8167.41], [-3887.33, 8174.85]], s0: 0.5, s1: 7, floors: [57.16, 59.92], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3886.1, 8167.41], [-3887.33, 8174.85]], s: 3.77, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3885.14, 8172.33, 65.37]]
  },
  {
    // An alp hut of 1850 at Hauderalpstrasse 10 (one storey in the register) under a saddle roof (ridge 325.2; batch 0 of
    // 11/1724/926, 94 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // grey logs over a rubble foot are guessed after the alp huts and stables of the Hauderalp and the Oberalp (grey
    // weathered logs and boards on rubble feet, roofs of grey slabs).
    id: 'w328679960', name: 'the alp hut at Hauderalpstrasse 10',
    exclude: [{ x: -3830.3, z: 9107.4, r: 3 }],
    floor: 316.05, storey: 3.3, base: 315, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 319.35, colour: C.greyLogs },
    winUpTo: 319.35,
    parts: [
      { ring: [[-3824.02, 9110.82], [-3829.74, 9100.3], [-3836.67, 9104.07], [-3830.96, 9114.58]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3829.34, 323.18, 9098.95, -3833.28, 325.24, 9102.23, -3822.67, 323.18, 9111.22],
        [-3833.28, 325.24, 9102.23, -3827.56, 325.24, 9112.74, -3822.67, 323.18, 9111.22],
        [-3822.67, 323.18, 9111.22, -3827.56, 325.24, 9112.74, -3827.09, 325.24, 9113.62],
        [-3827.09, 325.24, 9113.62, -3827.56, 325.24, 9112.74, -3831.36, 323.18, 9115.94],
        [-3827.56, 325.24, 9112.74, -3833.28, 325.24, 9102.23, -3831.36, 323.18, 9115.94],
        [-3831.36, 323.18, 9115.94, -3833.28, 325.24, 9102.23, -3838.03, 323.18, 9103.67],
        [-3838.03, 323.18, 9103.67, -3833.28, 325.24, 9102.23, -3833.76, 325.24, 9101.35],
        [-3833.28, 325.24, 9102.23, -3829.34, 323.18, 9098.95, -3833.76, 325.24, 9101.35]
      ]
    }],
    outline: [[-3824.02, 9110.82], [-3829.74, 9100.3], [-3836.67, 9104.07], [-3830.96, 9114.58]],
    doors: [
      { on: [[-3824.02, 9110.82], [-3829.74, 9100.3]], s: 5.99, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3828.63, 9108.9, 326.14]]
  },
  {
    // An old house of 1800 at Rotschstrasse 13 (one storey in the register; two over the ground on its lower side) under a
    // saddle roof (ridge 10.0; batch 0 of 11/1724/939, 63 m²). No photograph shows it (Mapillary has no views here; no web
    // search for an unnamed building): logs over a whitewashed foot and small windows are guessed after the farms of
    // Rotsch and Lücher on the slope under Monstein (Walser log houses on whitewashed feet, barns of dark boards on rubble
    // feet).
    id: 'w796866076', name: 'the old house at Rotschstrasse 13',
    exclude: [{ x: -3829.5, z: 7669.3, r: 3 }],
    floor: -0.19, storey: 2.82, base: -1.24, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 2.63, colour: C.logs },
    winUpTo: 5.45,
    parts: [
      { ring: [[-3827.13, 7674.51], [-3824.94, 7666], [-3831.93, 7664.2], [-3834.12, 7672.71]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3828.14, 10.02, 7664.4, -3828.32, 10.02, 7665.13, -3824.03, 8.34, 7665.46],
        [-3824.03, 8.34, 7665.46, -3828.32, 10.02, 7665.13, -3826.59, 8.34, 7675.42],
        [-3828.32, 10.02, 7665.13, -3830.52, 10.02, 7673.64, -3826.59, 8.34, 7675.42],
        [-3826.59, 8.34, 7675.42, -3830.52, 10.02, 7673.64, -3830.7, 10.02, 7674.36],
        [-3830.7, 10.02, 7674.36, -3830.52, 10.02, 7673.64, -3835.04, 8.34, 7673.24],
        [-3835.04, 8.34, 7673.24, -3830.52, 10.02, 7673.64, -3832.47, 8.34, 7663.28],
        [-3830.52, 10.02, 7673.64, -3828.32, 10.02, 7665.13, -3832.47, 8.34, 7663.28],
        [-3828.32, 10.02, 7665.13, -3828.14, 10.02, 7664.4, -3832.47, 8.34, 7663.28]
      ]
    }],
    outline: [[-3827.13, 7674.51], [-3824.94, 7666], [-3831.93, 7664.2], [-3834.12, 7672.71]],
    doors: [
      { on: [[-3831.93, 7664.2], [-3834.12, 7672.71]], s: 4.39, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3829.91, 7667.66, 10.92]]
  },
  {
    // An alp hut at Hauderalpstrasse 14 and 14.1 (Alphütte in the register, two storeys) under a saddle roof (ridge 440.1;
    // batch 5 of 11/1726/927, 166 m²) with its lean-to north-east (batch 3, 31 m², OpenStreetMap's w1531635215) and its
    // shed south-west (batch 1, 18 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): grey logs over a rubble foot are guessed after the alp huts and stables of the Hauderalp and the Oberalp
    // (grey weathered logs and boards on rubble feet, roofs of grey slabs).
    id: 'w328679961', name: 'the alp hut at Hauderalpstrasse 14',
    exclude: [{ x: -3533.8, z: 8908.1, r: 3 }, { x: -3527.7, z: 8900.8, r: 3 }, { x: -3542.1, z: 8917.5, r: 3 }],
    floor: 429.76, storey: 2.8, base: 428.71, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    also: ['w1531635215'],
    timber: { from: 432.56, colour: C.greyLogs },
    winUpTo: 432.56,
    parts: [
      { ring: [[-3530.7, 8918.94], [-3538.53, 8918.37], [-3537.02, 8897.29], [-3529.18, 8897.85]], roof: 0 },
      { ring: [[-3529.63, 8904.1], [-3525.73, 8904.36], [-3525.29, 8897.65], [-3530.4, 8897.32], [-3530.43, 8897.76]], roof: 1 },
      { ring: [[-3544.2, 8919.76], [-3540.37, 8919.55], [-3540.06, 8915.26], [-3544.44, 8915.5]], roof: 2 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3529.77, 438.49, 8920, -3534.86, 440.05, 8918.64, -3534.93, 440.05, 8919.63],
        [-3534.93, 440.05, 8919.63, -3534.86, 440.05, 8918.64, -3539.6, 438.12, 8919.3],
        [-3534.86, 440.05, 8918.64, -3533.35, 440.05, 8897.55, -3539.6, 438.12, 8919.3],
        [-3539.6, 438.12, 8919.3, -3533.35, 440.05, 8897.55, -3537.94, 438.12, 8896.22],
        [-3537.94, 438.12, 8896.22, -3533.35, 440.05, 8897.55, -3533.28, 440.05, 8896.55],
        [-3533.28, 440.05, 8896.55, -3533.35, 440.05, 8897.55, -3528.11, 438.49, 8896.92],
        [-3533.35, 440.05, 8897.55, -3534.86, 440.05, 8918.64, -3528.11, 438.49, 8896.92],
        [-3534.86, 440.05, 8918.64, -3529.77, 438.49, 8920, -3528.11, 438.49, 8896.92]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3529.63, 438.76, 8904.1, -3525.73, 437.58, 8904.36, -3529.18, 438.75, 8897.85],
        [-3530.43, 439.12, 8897.76, -3529.18, 438.75, 8897.85, -3530.4, 439.13, 8897.32],
        [-3530.4, 439.13, 8897.32, -3529.18, 438.75, 8897.85, -3525.29, 437.58, 8897.65],
        [-3529.18, 438.75, 8897.85, -3525.73, 437.58, 8904.36, -3525.29, 437.58, 8897.65]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3545.1, 436.46, 8917.08, -3544.35, 436.46, 8917.04, -3545.23, 434.92, 8914.8],
        [-3544.35, 436.46, 8917.04, -3540.17, 436.46, 8916.8, -3545.23, 434.92, 8914.8],
        [-3545.23, 434.92, 8914.8, -3540.17, 436.46, 8916.8, -3539.25, 434.92, 8914.46],
        [-3539.25, 434.92, 8914.46, -3540.17, 436.46, 8916.8, -3539.42, 436.46, 8916.76],
        [-3539.42, 436.46, 8916.76, -3540.17, 436.46, 8916.8, -3539.67, 434.92, 8920.25],
        [-3540.17, 436.46, 8916.8, -3544.35, 436.46, 8917.04, -3539.67, 434.92, 8920.25],
        [-3539.67, 434.92, 8920.25, -3544.35, 436.46, 8917.04, -3544.9, 434.92, 8920.55],
        [-3544.35, 436.46, 8917.04, -3545.1, 436.46, 8917.08, -3544.9, 434.92, 8920.55]
      ]
    }],
    outline: [[-3530.43, 8897.76], [-3537.02, 8897.29], [-3538.53, 8918.37], [-3530.7, 8918.94], [-3529.63, 8904.1], [-3525.73, 8904.36], [-3525.29, 8897.65], [-3530.4, 8897.32]],
    more: [{ id: 'w328679961', ring: [[-3544.2, 8919.76], [-3540.37, 8919.55], [-3540.06, 8915.26], [-3544.44, 8915.5]] }],
    doors: [
      { on: [[-3540.06, 8915.26], [-3544.44, 8915.5]], s: 2.19, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3533.45, 8911.62, 440.95]]
  },
  {
    // An alp hut of 1952 at Hauderalpstrasse 16 (one storey in the register) under a saddle roof (ridge 450.4; batch 2 of
    // 11/1726/927, 43 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // grey logs over a rubble foot are guessed after the alp huts and stables of the Hauderalp and the Oberalp (grey
    // weathered logs and boards on rubble feet, roofs of grey slabs).
    id: 'w1531635214', name: 'the alp hut at Hauderalpstrasse 16',
    exclude: [{ x: -3417.7, z: 8989.1, r: 3 }],
    floor: 443.62, storey: 2.65, base: 442.57, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 446.27, colour: C.greyLogs },
    winUpTo: 446.27,
    parts: [
      { ring: [[-3419.65, 8993.42], [-3413.93, 8991.92], [-3415.81, 8984.8], [-3421.52, 8986.31]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3420.87, 450.41, 8990.76, -3420.38, 450.41, 8990.63, -3422.13, 448.42, 8985.95],
        [-3420.38, 450.41, 8990.63, -3414.67, 450.41, 8989.12, -3422.13, 448.42, 8985.95],
        [-3422.13, 448.42, 8985.95, -3414.67, 450.41, 8989.12, -3415.45, 448.42, 8984.19],
        [-3415.45, 448.42, 8984.19, -3414.67, 450.41, 8989.12, -3414.19, 450.41, 8989],
        [-3414.19, 450.41, 8989, -3414.67, 450.41, 8989.12, -3413.32, 448.93, 8992.27],
        [-3413.32, 448.93, 8992.27, -3414.67, 450.41, 8989.12, -3420, 448.93, 8994.03],
        [-3414.67, 450.41, 8989.12, -3420.38, 450.41, 8990.63, -3420, 448.93, 8994.03],
        [-3420.38, 450.41, 8990.63, -3420.87, 450.41, 8990.76, -3420, 448.93, 8994.03]
      ]
    }],
    outline: [[-3419.65, 8993.42], [-3413.93, 8991.92], [-3415.81, 8984.8], [-3421.52, 8986.31]],
    doors: [
      { on: [[-3415.81, 8984.8], [-3421.52, 8986.31]], s: 2.95, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3418.3, 8991.01, 451.31]]
  },
  {
    // An alp hut at Hauderalpstrasse 18 (Alphütte in the register, one storey) under a saddle roof (ridge 481.6; batch 4
    // of 11/1726/927, 132 m²) with its lean-to south (batch 0, 13 m², OpenStreetMap's w1531635213, in no list of the
    // round). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): grey logs over
    // a rubble foot are guessed after the alp huts and stables of the Hauderalp and the Oberalp (grey weathered logs and
    // boards on rubble feet, roofs of grey slabs).
    id: 'w328679962', name: 'the alp hut at Hauderalpstrasse 18',
    exclude: [{ x: -3381.1, z: 8904.6, r: 3 }, { x: -3381.1, z: 8911.5, r: 3 }],
    floor: 471.56, storey: 2.65, base: 470.51, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    also: ['w1531635213'],
    timber: { from: 474.21, colour: C.greyLogs },
    winUpTo: 474.21,
    parts: [
      { ring: [[-3374.12, 8898.44], [-3374.29, 8907.87], [-3387, 8910.9], [-3389.18, 8901.76]], roof: 0 },
      { ring: [[-3383.18, 8909.99], [-3382.47, 8913.58], [-3379.65, 8912.9], [-3379.23, 8909.05]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3372.67, 481.59, 8902.41, -3373.21, 481.59, 8902.54, -3373.86, 479.4, 8908.28],
        [-3373.21, 481.59, 8902.54, -3388.15, 481.59, 8906.1, -3373.86, 479.4, 8908.28],
        [-3373.86, 479.4, 8908.28, -3388.15, 481.59, 8906.1, -3387.37, 479.4, 8911.5],
        [-3387.37, 479.4, 8911.5, -3388.15, 481.59, 8906.1, -3388.63, 481.59, 8906.21],
        [-3388.63, 481.59, 8906.21, -3388.15, 481.59, 8906.1, -3389.78, 479.4, 8901.38],
        [-3389.78, 479.4, 8901.38, -3388.15, 481.59, 8906.1, -3373.75, 479.52, 8897.85],
        [-3388.15, 481.59, 8906.1, -3373.21, 481.59, 8902.54, -3373.75, 479.52, 8897.85],
        [-3373.21, 481.59, 8902.54, -3372.67, 481.59, 8902.41, -3373.75, 479.52, 8897.85]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3383.67, 479.66, 8910.1, -3382.86, 478.45, 8914.18, -3383.18, 479.66, 8909.99],
        [-3382.86, 478.45, 8914.18, -3379.19, 478.45, 8913.31, -3383.18, 479.66, 8909.99],
        [-3383.18, 479.66, 8909.99, -3379.19, 478.45, 8913.31, -3379.23, 479.66, 8909.05],
        [-3379.23, 479.66, 8909.05, -3379.19, 478.45, 8913.31, -3378.71, 479.66, 8908.92]
      ]
    }],
    outline: [[-3389.18, 8901.76], [-3387, 8910.9], [-3383.18, 8909.99], [-3382.47, 8913.58], [-3379.65, 8912.9], [-3379.23, 8909.05], [-3374.29, 8907.87], [-3374.12, 8898.44]],
    doors: [
      { on: [[-3374.29, 8907.87], [-3374.12, 8898.44]], s: 4.72, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3378.46, 8902.86, 482.49]]
  },
  {
    // An alp hut of 1961 at Hauderalpstrasse 20 (Alphütte in the register, one storey) under a saddle roof (ridge 483.6;
    // batch 0 of 11/1727/927, 90 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): grey logs over a rubble foot are guessed after the alp huts and stables of the Hauderalp and the Oberalp
    // (grey weathered logs and boards on rubble feet, roofs of grey slabs).
    id: 'w328679963', name: 'the alp hut at Hauderalpstrasse 20',
    exclude: [{ x: -3322.9, z: 8959, r: 3 }],
    floor: 475.79, storey: 2.65, base: 474.74, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 478.44, colour: C.greyLogs },
    winUpTo: 478.44,
    parts: [
      { ring: [[-3320.5, 8952.38], [-3324.34, 8953.72], [-3323.95, 8954.84], [-3329.06, 8956.62], [-3327.55, 8960.97], [-3325.41, 8960.23], [-3323.53, 8965.63], [-3316.71, 8963.26]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3323.99, 481.22, 8966.59, -3325.17, 483.65, 8960.94, -3325.88, 483.65, 8961.18],
        [-3328.01, 483.65, 8961.92, -3325.88, 483.65, 8961.18, -3330.02, 481.52, 8956.16],
        [-3325.88, 483.65, 8961.18, -3325.17, 483.65, 8960.94, -3330.02, 481.52, 8956.16],
        [-3330.02, 481.52, 8956.16, -3325.17, 483.65, 8960.94, -3324.91, 481.52, 8954.38],
        [-3325.17, 483.65, 8960.94, -3318.35, 483.65, 8958.56, -3324.91, 481.52, 8954.38],
        [-3325.3, 481.1, 8953.26, -3324.91, 481.52, 8954.38, -3320.04, 481.1, 8951.43],
        [-3324.91, 481.52, 8954.38, -3318.35, 483.65, 8958.56, -3320.04, 481.1, 8951.43],
        [-3320.04, 481.1, 8951.43, -3318.35, 483.65, 8958.56, -3317.64, 483.65, 8958.32],
        [-3317.64, 483.65, 8958.32, -3318.35, 483.65, 8958.56, -3315.76, 481.22, 8963.72],
        [-3318.35, 483.65, 8958.56, -3325.17, 483.65, 8960.94, -3315.76, 481.22, 8963.72],
        [-3325.17, 483.65, 8960.94, -3323.99, 481.22, 8966.59, -3315.76, 481.22, 8963.72]
      ]
    }],
    outline: [[-3320.5, 8952.38], [-3324.34, 8953.72], [-3323.95, 8954.84], [-3329.06, 8956.62], [-3327.55, 8960.97], [-3325.41, 8960.23], [-3323.53, 8965.63], [-3316.71, 8963.26]],
    doors: [
      { on: [[-3323.95, 8954.84], [-3329.06, 8956.62]], s: 2.71, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3324.09, 8961.51, 484.55]]
  },
  {
    // A stable of 1850 at Oberalpstrasse 9.1 under a saddle roof (ridge 240.2; batch 0 of 11/1727/922, 63 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): grey boards over a rubble
    // foot and a door are guessed after the alp huts and stables of the Hauderalp and the Oberalp (grey weathered logs and
    // boards on rubble feet, roofs of grey slabs).
    id: 'w314195796', name: 'the stable at Oberalpstrasse 9.1',
    exclude: [{ x: -3317.9, z: 9465.6, r: 3 }],
    floor: 227.76, storey: 2.65, base: 226.71, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 230.41, colour: C.greyLogs },
    winUpTo: 230.41,
    parts: [
      { ring: [[-3317.8, 9471.42], [-3312.5, 9463.84], [-3318.09, 9459.92], [-3323.4, 9467.51]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3315.05, 240.15, 9461.14, -3315.48, 240.15, 9461.75, -3311.45, 238.36, 9463.65],
        [-3315.48, 240.15, 9461.75, -3320.78, 240.15, 9469.34, -3311.45, 238.36, 9463.65],
        [-3311.45, 238.36, 9463.65, -3320.78, 240.15, 9469.34, -3317.62, 238.36, 9472.47],
        [-3317.62, 238.36, 9472.47, -3320.78, 240.15, 9469.34, -3321.21, 240.15, 9469.95],
        [-3321.21, 240.15, 9469.95, -3320.78, 240.15, 9469.34, -3324.44, 238.46, 9467.69],
        [-3324.44, 238.46, 9467.69, -3320.78, 240.15, 9469.34, -3318.28, 238.46, 9458.88],
        [-3320.78, 240.15, 9469.34, -3315.48, 240.15, 9461.75, -3318.28, 238.46, 9458.88],
        [-3315.48, 240.15, 9461.75, -3315.05, 240.15, 9461.14, -3318.28, 238.46, 9458.88]
      ]
    }],
    outline: [[-3317.8, 9471.42], [-3312.5, 9463.84], [-3318.09, 9459.92], [-3323.4, 9467.51]],
    doors: [
      { on: [[-3323.4, 9467.51], [-3317.8, 9471.42]], s: 3.41, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3318.09, 9459.92], [-3323.4, 9467.51]], s: 4.63, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable of 1900 at Oberalpstrasse 11.1 under a saddle roof (ridge 263.8; batch 2 of 11/1727/922, 50 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): grey boards over a rubble
    // foot and a door are guessed after the alp huts and stables of the Hauderalp and the Oberalp (grey weathered logs and
    // boards on rubble feet, roofs of grey slabs).
    id: 'w314195798', name: 'the stable at Oberalpstrasse 11.1',
    exclude: [{ x: -3263.8, z: 9433.1, r: 3 }],
    floor: 251.71, storey: 2.65, base: 250.66, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 254.36, colour: C.greyLogs },
    winUpTo: 254.36,
    parts: [
      { ring: [[-3263.18, 9438.27], [-3259.29, 9430.81], [-3264.52, 9428.08], [-3268.41, 9435.54]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3261.47, 263.75, 9428.54, -3261.93, 263.75, 9429.43, -3257.94, 262.28, 9430.38],
        [-3261.93, 263.75, 9429.43, -3265.82, 263.75, 9436.89, -3257.94, 262.28, 9430.38],
        [-3257.94, 262.28, 9430.38, -3265.82, 263.75, 9436.89, -3262.75, 262.28, 9439.62],
        [-3262.75, 262.28, 9439.62, -3265.82, 263.75, 9436.89, -3266.28, 263.75, 9437.78],
        [-3266.28, 263.75, 9437.78, -3265.82, 263.75, 9436.89, -3269.76, 262.28, 9435.97],
        [-3265.82, 263.75, 9436.89, -3261.93, 263.75, 9429.43, -3269.76, 262.28, 9435.97],
        [-3269.76, 262.28, 9435.97, -3261.93, 263.75, 9429.43, -3264.94, 262.28, 9426.73],
        [-3261.93, 263.75, 9429.43, -3261.47, 263.75, 9428.54, -3264.94, 262.28, 9426.73]
      ]
    }],
    outline: [[-3263.18, 9438.27], [-3259.29, 9430.81], [-3264.52, 9428.08], [-3268.41, 9435.54]],
    doors: [
      { on: [[-3268.41, 9435.54], [-3263.18, 9438.27]], s: 2.95, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3263.18, 9438.27], [-3259.29, 9430.81]], s: 4.21, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable of 1850 at Oberalpstrasse 13.3 and 13.2 under two saddle roofs (ridges 301.0 and 298.0; batches 0 and 3 of
    // 11/1728/922, 22 and 15 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): grey boards over a rubble foot and a door are guessed after the alp huts and stables of the Hauderalp and
    // the Oberalp (grey weathered logs and boards on rubble feet, roofs of grey slabs).
    id: 'w314195800', name: 'the stable at Oberalpstrasse 13.3',
    exclude: [{ x: -3077.3, z: 9470.8, r: 3 }, { x: -3073, z: 9467.6, r: 3 }],
    floor: 290.85, storey: 2.97, base: 289.8, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 293.82, colour: C.greyLogs },
    winUpTo: 293.82,
    parts: [
      { ring: [[-3076.86, 9473.86], [-3074.67, 9471.7], [-3077.53, 9467.9], [-3080.02, 9470.37]], roof: 0 },
      { ring: [[-3073.33, 9470.98], [-3069.79, 9468.32], [-3072.79, 9464.33], [-3076.33, 9467]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3078.99, 297.99, 9472.62, -3078.46, 297.99, 9472.09, -3081.05, 296.88, 9470.34],
        [-3078.46, 297.99, 9472.09, -3076.12, 297.99, 9469.78, -3081.05, 296.88, 9470.34],
        [-3081.05, 296.88, 9470.34, -3076.12, 297.99, 9469.78, -3077.44, 296.88, 9466.77],
        [-3077.44, 296.88, 9466.77, -3076.12, 297.99, 9469.78, -3075.58, 297.99, 9469.24],
        [-3075.58, 297.99, 9469.24, -3076.12, 297.99, 9469.78, -3073.68, 297.31, 9471.77],
        [-3076.12, 297.99, 9469.78, -3078.46, 297.99, 9472.09, -3073.68, 297.31, 9471.77],
        [-3073.68, 297.31, 9471.77, -3078.46, 297.99, 9472.09, -3076.89, 297.31, 9474.94],
        [-3078.46, 297.99, 9472.09, -3078.99, 297.99, 9472.62, -3076.89, 297.31, 9474.94]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3073.48, 300.07, 9472.03, -3075.06, 301.01, 9468.69, -3075.66, 301.01, 9469.14],
        [-3075.66, 301.01, 9469.14, -3075.06, 301.01, 9468.69, -3077.38, 299.81, 9466.85],
        [-3075.06, 301.01, 9468.69, -3071.52, 301.01, 9466.02, -3077.38, 299.81, 9466.85],
        [-3077.38, 299.81, 9466.85, -3071.52, 301.01, 9466.02, -3072.65, 299.81, 9463.28],
        [-3072.65, 299.81, 9463.28, -3071.52, 301.01, 9466.02, -3070.92, 301.01, 9465.57],
        [-3070.92, 301.01, 9465.57, -3071.52, 301.01, 9466.02, -3068.74, 300.07, 9468.46],
        [-3071.52, 301.01, 9466.02, -3075.06, 301.01, 9468.69, -3068.74, 300.07, 9468.46],
        [-3075.06, 301.01, 9468.69, -3073.48, 300.07, 9472.03, -3068.74, 300.07, 9468.46]
      ]
    }],
    outline: [[-3073.33, 9470.98], [-3069.79, 9468.32], [-3072.79, 9464.33], [-3076.33, 9467]],
    more: [{ id: 'w314195800', ring: [[-3076.86, 9473.86], [-3074.67, 9471.7], [-3077.53, 9467.9], [-3080.02, 9470.37]] }],
    doors: [
      { on: [[-3076.86, 9473.86], [-3074.67, 9471.7]], s: 1.54, w: 2.18, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1850 at Oberalpstrasse 13.1 under a saddle roof (ridge 309.2; batch 2 of 11/1728/922, 74 m²) with its
    // lower part (batch 1, 30 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): grey boards over a rubble foot and a hay door are guessed after the alp huts and stables of the Hauderalp
    // and the Oberalp (grey weathered logs and boards on rubble feet, roofs of grey slabs).
    id: 'w314195799', name: 'the barn at Oberalpstrasse 13.1',
    exclude: [{ x: -3058.9, z: 9463.8, r: 3 }, { x: -3062.6, z: 9466.1, r: 3 }],
    floor: 296.7, storey: 2.65, base: 295.65, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 299.35, colour: C.greyLogs },
    winUpTo: 299.35,
    parts: [
      { ring: [[-3058.22, 9470.65], [-3064.76, 9460.58], [-3059.73, 9457.09], [-3053.09, 9467.31]], roof: 0 },
      { ring: [[-3058.49, 9470.24], [-3060.72, 9471.7], [-3066.94, 9462.13], [-3064.7, 9460.68]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3063.06, 309.17, 9458.19, -3062.52, 309.17, 9459.02, -3059.46, 307.11, 9455.68],
        [-3059.46, 307.11, 9455.68, -3062.52, 309.17, 9459.02, -3051.7, 307.11, 9467.6],
        [-3062.52, 309.17, 9459.02, -3055.93, 309.17, 9469.16, -3051.7, 307.11, 9467.6],
        [-3051.7, 307.11, 9467.6, -3055.93, 309.17, 9469.16, -3055.39, 309.17, 9470],
        [-3055.39, 309.17, 9470, -3055.93, 309.17, 9469.16, -3058.52, 307.01, 9472.03],
        [-3058.52, 307.01, 9472.03, -3055.93, 309.17, 9469.16, -3066.13, 307.01, 9460.32],
        [-3055.93, 309.17, 9469.16, -3062.52, 309.17, 9459.02, -3066.13, 307.01, 9460.32],
        [-3062.52, 309.17, 9459.02, -3063.06, 309.17, 9458.19, -3066.13, 307.01, 9460.32]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3063.7, 306.65, 9459.85, -3064.16, 306.65, 9459.14, -3064.76, 306.12, 9460.58],
        [-3057.14, 306.64, 9469.94, -3058.22, 306.12, 9470.65, -3056.86, 306.64, 9470.38],
        [-3056.86, 306.64, 9470.38, -3058.22, 306.12, 9470.65, -3061.02, 304.63, 9473.08],
        [-3058.22, 306.12, 9470.65, -3058.49, 306.12, 9470.24, -3061.02, 304.63, 9473.08],
        [-3061.02, 304.63, 9473.08, -3058.49, 306.12, 9470.24, -3068.33, 304.63, 9461.84],
        [-3058.49, 306.12, 9470.24, -3064.7, 306.12, 9460.68, -3068.33, 304.63, 9461.84],
        [-3064.7, 306.12, 9460.68, -3064.76, 306.12, 9460.58, -3068.33, 304.63, 9461.84],
        [-3064.76, 306.12, 9460.58, -3064.16, 306.65, 9459.14, -3068.33, 304.63, 9461.84]
      ]
    }],
    outline: [[-3053.09, 9467.31], [-3059.73, 9457.09], [-3064.76, 9460.58], [-3064.7, 9460.68], [-3066.94, 9462.13], [-3060.72, 9471.7], [-3058.49, 9470.24], [-3058.22, 9470.65]],
    doors: [
      { on: [[-3058.22, 9470.65], [-3053.09, 9467.31]], s: 3.06, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3053.09, 9467.31], [-3059.73, 9457.09]], s: 6.09, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A low building with a flat roof (76.4; batch 27 of 11/1722/922, 77 m²) north of the barn at Hauptstrasse 15.2, in no
    // list of the round and without a footprint in OpenStreetMap, which stood as a blank box. No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): white render, two garage doors and a row of
    // windows are guessed.
    id: null, name: 'the garage north of the barn at Hauptstrasse 15.2',
    exclude: [{ x: -4104.8, z: 9458.4, r: 3 }],
    floor: 71.68, storey: 3.3, base: 70.63, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: 74.98,
    parts: [
      { ring: [[-4098.51, 9460.77], [-4103.6, 9465.04], [-4111.04, 9456.18], [-4105.95, 9451.91]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4103.6, 76.41, 9465.04, -4098.51, 76.28, 9460.77, -4111.04, 76.41, 9456.18],
        [-4111.04, 76.41, 9456.18, -4098.51, 76.28, 9460.77, -4105.95, 76.28, 9451.91]
      ]
    }],
    outline: [[-4098.51, 9460.77], [-4103.6, 9465.04], [-4111.04, 9456.18], [-4105.95, 9451.91]],
    cornice: { out: 0.25, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-4111.04, 9456.18], [-4103.6, 9465.04]], s: 2.89, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-4111.04, 9456.18], [-4103.6, 9465.04]], s: 8.68, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A flat-roofed volume dug into the slope between the houses at Guferstrasse 10 and 6 (86.2; batch 0 of 11/1722/924,
    // 134 m²; in no list of the round and without a footprint in OpenStreetMap, left to this quarter by
    // js/kirchenstrasse.js), its roof level with the slope above it, its walls free to the valley (south and west, up to 8
    // m). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): white render, two
    // garage doors and two rows of windows to the valley are guessed after the new houses of the Guferstrasse.
    id: null, name: 'the dug-in annex north of Guferstrasse 10',
    exclude: [{ x: -4179.5, z: 9332.6, r: 3 }],
    floor: 78.43, storey: 2.65, base: 77.38, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: 83.73,
    parts: [
      { ring: [[-4183.77, 9334.17], [-4186.97, 9330.62], [-4181.33, 9325.42], [-4177.67, 9329.39], [-4172.11, 9337.02], [-4179.99, 9343.09], [-4185.71, 9335.66]], top: 86.16 }
    ],
    roofs: [],
    outline: [[-4183.77, 9334.17], [-4186.97, 9330.62], [-4181.33, 9325.42], [-4177.67, 9329.39], [-4172.11, 9337.02], [-4179.99, 9343.09], [-4185.71, 9335.66]],
    cornice: { out: 0.25, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-4185.71, 9335.66], [-4179.99, 9343.09]], s: 2.34, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-4185.71, 9335.66], [-4179.99, 9343.09]], s: 7.03, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  }
];
lowerHouses('guferstrasse', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

/**
 * The buildings the survey has under today's ground (the terrain model runs over them): their batches taken out, their
 * OpenStreetMap footprints given no walls (js/landmarks.js), nothing drawn
 */
export const BURIED = [
  { id: 'w1531632017', name: 'the cellar west of Hauptstrasse 42', exclude: [{ x: -4150, z: 9463.3, r: 3 }] }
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
  church: [-4166, 72, 9452, -4189, 74, 9426],
  ducan: [-4112, 72.6, 9466, -4133, 77, 9440],
  guferstrasse: [-4130, 112, 9330, -4165, 72, 9395],
  rotsch: [-4060, 0, 8210, -4010, 12, 8174],
  hauderalp: [-3480, 452, 8950, -3534, 434, 8908]
};

// --- The old church ---------------------------------------------------------------------------------------------------------
/**
 * What js/guferstrasse.js builds for the old church beyond the engine (which has no arched windows): its nave's walls by
 * name ([a, b] on its outline, the outside on (−u.z, u.x), js/spital-data.js wallFrame), the small round-arched windows along
 * them (their middles at `at` metres from a; the sill, the springing; the half width) and the round window in the west gable;
 * the tower's faces ([a, b] on its hexagon) and its belfry under the flared cone: a band of dark boards from y0 to y1 on each
 * face, an opening from open0 to open1 in it, `half` its half width
 */
export const CHURCH = {
  id: 'w285750420',
  south: [[-4195.15, 9433.23], [-4187.55, 9428.02]],
  north: [[-4191.29, 9422.57], [-4198.89, 9427.77]],
  west: [[-4198.89, 9427.77], [-4195.15, 9433.23]],
  windows: { south: [2.2, 6.8], north: [3.0, 6.4], half: 0.3, sill: 64.7, spring: 65.5 },
  oculus: { y: 67.3, r: 0.45 },
  tower: [
    [[-4187.55, 9427.29], [-4185.97, 9425.15]], [[-4185.97, 9425.15], [-4187.04, 9422.72]], [[-4187.04, 9422.72], [-4189.69, 9422.42]],
    [[-4189.69, 9422.42], [-4191.26, 9424.57]], [[-4191.26, 9424.57], [-4190.19, 9427]], [[-4190.19, 9427], [-4187.55, 9427.29]]
  ],
  belfry: { y0: 74.4, y1: 76.4, open0: 74.8, open1: 76.15, half: 0.85 },
  plinth: 63.9
};
/**
 * A round-arched window's outline in a wall's plane: [s, y] round from its foot, `half` its half width, its sides straight
 * from `y0` to `spring`, the half circle over them (`n` points)
 */
export function roundArch(half, y0, spring, n = 6) {
  const pts = [[-half, y0], [half, y0]];
  for (let k = 0; k <= n; k++) { const a = (Math.PI * k) / n; pts.push([half * Math.cos(a), spring + half * Math.sin(a)]); }
  return pts;
}

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
