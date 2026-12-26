// The houses below Monstein and up on the Alp Nova (js/schmelzboden.js), grouped by hamlet: on the Alp Nova above the Sertig
// the alp huts and stables at Alp Nova Weg 3 and 5 (each one batch that OpenStreetMap draws as two buildings); at the
// Schmelzboden by the Landwasser the Gasthaus Schmelzboden with the Bergbaumuseum Graubünden in its northern half and its
// veranda, its garages, the house Schmelzboden; on the Landwasserstrasse the ARA Monstein, the Schützenhaus Jäger, the shooting
// range, the Wegerhaus and a stable; below the village the barns of the Schluochtweg and the Eggawägli; on the Hofweg, in the
// Unterdorf and at the Oberer Hof the houses, barns and stables of Monstein's lower end, with a shed there that OpenStreetMap
// lacks: the round's buildings (ma-a … ma-zv) by hand in one module, each its surveyed volumes, its roofs and its look.
// Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
//
// Photographs: Mapillary has no street view of any of these buildings. Web searches (one per named house): for the Gasthaus
// Schmelzboden photographs of the inn and of the Bergbaumuseum Graubünden in its northern half (sure: their names on the
// walls; the survey's roof, a steep full gable to the north and a hip to the south, matches them), its look and the garages
// south of it taken, and a drone photograph showing the house Schmelzboden from afar (fairly sure); for the Wegerhaus and the
// Haus Bödeli other houses only. The rest is built in its hamlet's style and each one's note says what is guessed.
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
// The names' canvas atlas (js/schmelzboden.js paints it): the Gasthaus' name along its west front, the museum's on its gable
export const ATLAS_SIZE = [1024, 256];
export const ATLAS = { gasthaus: [0, 0, 1024, 76], museum: [0, 96, 512, 128] };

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
    // An alp hut of 1900 at Alp Nova Weg 5.3 (ridge 456.4; batch 3 of 11/1706/935, 55 m²); its stable, which OpenStreetMap
    // draws apart as w1531327351 (the round's ma-b), stands in the same batch and is built with it. No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): grey weathered logs over a rubble ground floor
    // are guessed after the alp huts and stables of the Alp Nova (silver-grey logs and boards over rubble feet, roofs of
    // grey slabs).
    id: 'w327010777', name: 'the alp hut at Alp Nova Weg 5.3',
    exclude: [{ x: -6942.3, z: 8229.3, r: 3 }],
    floor: 448.24, storey: 3.1, base: 447.19, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    also: ['w1531327351'],
    timber: { from: 451.34, colour: C.greyLogs },
    winUpTo: 451.34,
    parts: [
      { ring: [[-6944.02, 8234.42], [-6937.12, 8230.08], [-6940.74, 8224.32], [-6947.64, 8228.65]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6938.59, 456.35, 8226.79, -6939.02, 456.35, 8227.06, -6936.43, 454.58, 8230.24],
        [-6936.43, 454.58, 8230.24, -6939.02, 456.35, 8227.06, -6944.18, 454.58, 8235.11],
        [-6939.02, 456.35, 8227.06, -6945.92, 456.35, 8231.39, -6944.18, 454.58, 8235.11],
        [-6944.18, 454.58, 8235.11, -6945.92, 456.35, 8231.39, -6946.34, 456.35, 8231.66],
        [-6946.34, 456.35, 8231.66, -6945.92, 456.35, 8231.39, -6948.33, 454.58, 8228.49],
        [-6948.33, 454.58, 8228.49, -6945.92, 456.35, 8231.39, -6940.58, 454.58, 8223.63],
        [-6945.92, 456.35, 8231.39, -6939.02, 456.35, 8227.06, -6940.58, 454.58, 8223.63],
        [-6939.02, 456.35, 8227.06, -6938.59, 456.35, 8226.79, -6940.58, 454.58, 8223.63]
      ]
    }],
    outline: [[-6944.02, 8234.42], [-6937.12, 8230.08], [-6940.74, 8224.32], [-6947.64, 8228.65]],
    doors: [
      { on: [[-6940.74, 8224.32], [-6947.64, 8228.65]], s: 4.07, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-6941.78, 8227.73, 457.25]]
  },
  {
    // The alp hut at Alp Nova Weg 5 (one storey in the register; ridge 463.1; batch 2 of 11/1706/935, 110 m²); the stable
    // OpenStreetMap draws apart as w1531327353 (the round's ma-d) is part of its batch and built with it. No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): grey weathered logs over a rubble
    // ground floor are guessed after the alp huts and stables of the Alp Nova (silver-grey logs and boards over rubble
    // feet, roofs of grey slabs).
    id: 'w327010779', name: 'the alp hut at Alp Nova Weg 5',
    exclude: [{ x: -6929.3, z: 8191.4, r: 3 }],
    floor: 453.75, storey: 3.03, base: 452.7, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    also: ['w1531327353'],
    timber: { from: 456.78, colour: C.greyLogs },
    winUpTo: 456.78,
    parts: [
      { ring: [[-6922.06, 8192.96], [-6929.2, 8183.95], [-6936.67, 8189.87], [-6929.53, 8198.87]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6932.96, 463.08, 8186.93, -6925.82, 463.08, 8195.94, -6921.01, 459.71, 8193.08],
        [-6921.01, 459.71, 8193.08, -6925.82, 463.08, 8195.94, -6925.35, 463.08, 8196.52],
        [-6925.35, 463.08, 8196.52, -6925.82, 463.08, 8195.94, -6929.65, 459.71, 8199.93],
        [-6925.82, 463.08, 8195.94, -6932.96, 463.08, 8186.93, -6929.65, 459.71, 8199.93],
        [-6929.65, 459.71, 8199.93, -6932.96, 463.08, 8186.93, -6937.72, 459.71, 8189.75],
        [-6937.72, 459.71, 8189.75, -6932.96, 463.08, 8186.93, -6933.42, 463.08, 8186.34],
        [-6933.42, 463.08, 8186.34, -6932.96, 463.08, 8186.93, -6929.08, 459.71, 8182.9],
        [-6932.96, 463.08, 8186.93, -6921.01, 459.71, 8193.08, -6929.08, 459.71, 8182.9],
        [-6925.89, 463.02, 8196, -6922.06, 460.17, 8192.96, -6925.82, 463.08, 8195.93]
      ]
    }],
    outline: [[-6922.06, 8192.96], [-6929.2, 8183.95], [-6936.67, 8189.87], [-6929.53, 8198.87]],
    doors: [
      { on: [[-6929.2, 8183.95], [-6936.67, 8189.87]], s: 4.77, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-6927.47, 8192.4, 463.98]]
  },
  {
    // The long alp stable at Alp Nova Weg 5.2 (ridge 460.0; batch 0 of 11/1706/935, 296 m²); OpenStreetMap draws its two
    // halves apart (w327010778 and w1531327354, the round's ma-e and ma-f), the survey has one batch. No photograph shows
    // it (Mapillary has no views here; no web search for an unnamed building): grey boards over a rubble foot with small
    // windows and hay doors are guessed after the alp huts and stables of the Alp Nova (silver-grey logs and boards over
    // rubble feet, roofs of grey slabs).
    id: 'w327010778', name: 'the alp stable at Alp Nova Weg 5.2',
    exclude: [{ x: -6917.7, z: 8205.9, r: 3 }],
    floor: 450.1, storey: 2.65, base: 449.05, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w1531327354'],
    timber: { from: 452.75, colour: C.greyLogs },
    winUpTo: 452.75,
    parts: [
      { ring: [[-6928.3, 8219.81], [-6901.8, 8198.95], [-6907.23, 8192.05], [-6933.73, 8212.9]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6904.54, 459.98, 8195.47, -6931.04, 459.98, 8216.32, -6928.38, 457.48, 8220.51],
        [-6928.38, 457.48, 8220.51, -6931.04, 459.98, 8216.32, -6931.43, 459.98, 8216.63],
        [-6931.43, 459.98, 8216.63, -6931.04, 459.98, 8216.32, -6934.43, 457.48, 8212.81],
        [-6931.04, 459.98, 8216.32, -6904.54, 459.98, 8195.47, -6934.43, 457.48, 8212.81],
        [-6934.43, 457.48, 8212.81, -6904.54, 459.98, 8195.47, -6907.15, 457.48, 8191.34],
        [-6907.15, 457.48, 8191.34, -6904.54, 459.98, 8195.47, -6904.15, 459.98, 8195.16],
        [-6904.15, 459.98, 8195.16, -6904.54, 459.98, 8195.47, -6901.09, 457.48, 8199.04],
        [-6904.54, 459.98, 8195.47, -6928.38, 457.48, 8220.51, -6901.09, 457.48, 8199.04]
      ]
    }],
    outline: [[-6928.3, 8219.81], [-6901.8, 8198.95], [-6907.23, 8192.05], [-6933.73, 8212.9]],
    doors: [
      { on: [[-6901.8, 8198.95], [-6907.23, 8192.05]], s: 4.39, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-6928.3, 8219.81], [-6901.8, 8198.95]], s: 8.43, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-6928.3, 8219.81], [-6901.8, 8198.95]], s: 25.29, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A small stable of 1900 at Alp Nova Weg 3.3 and 3.2 (ridge 425.1; batch 0 of 11/1706/933, 40 m²); OpenStreetMap draws
    // it as two buildings (w327010782 and w1531327355, the round's ma-g and ma-i), the survey as one batch. No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): grey boards over a rubble foot and a
    // stable door are guessed after the alp huts and stables of the Alp Nova (silver-grey logs and boards over rubble
    // feet, roofs of grey slabs).
    id: 'w327010782', name: 'the stable at Alp Nova Weg 3.3',
    exclude: [{ x: -6836.1, z: 8442.2, r: 3 }],
    floor: 417.75, storey: 2.91, base: 416.7, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w1531327355'],
    timber: { from: 420.66, colour: C.greyLogs },
    winUpTo: 420.66,
    parts: [
      { ring: [[-6835.54, 8446.87], [-6832.11, 8439.74], [-6836.63, 8437.56], [-6840.07, 8444.7]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6836.86, 423.68, 8436.9, -6834.43, 425.13, 8438.62, -6834.21, 425.13, 8438.17],
        [-6834.21, 425.13, 8438.17, -6834.43, 425.13, 8438.62, -6831.44, 423.92, 8439.51],
        [-6834.43, 425.13, 8438.62, -6837.86, 425.13, 8445.76, -6831.44, 423.92, 8439.51],
        [-6831.44, 423.92, 8439.51, -6837.86, 425.13, 8445.76, -6835.31, 423.92, 8447.54],
        [-6835.31, 423.92, 8447.54, -6837.86, 425.13, 8445.76, -6838.08, 425.13, 8446.21],
        [-6838.08, 425.13, 8446.21, -6837.86, 425.13, 8445.76, -6840.73, 423.68, 8444.93],
        [-6837.86, 425.13, 8445.76, -6834.43, 425.13, 8438.62, -6840.73, 423.68, 8444.93],
        [-6834.43, 425.13, 8438.62, -6836.86, 423.68, 8436.9, -6840.73, 423.68, 8444.93]
      ]
    }],
    outline: [[-6835.54, 8446.87], [-6832.11, 8439.74], [-6836.63, 8437.56], [-6840.07, 8444.7]],
    doors: [
      { on: [[-6832.11, 8439.74], [-6836.63, 8437.56]], s: 2.51, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-6836.63, 8437.56], [-6840.07, 8444.7]], s: 3.96, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An alp hut of 1900 at Alp Nova Weg 3.1 with a lean-to (ridge 426.9; batches 1 and 0 of 11/1706/932, 91 m²);
    // OpenStreetMap draws it as two buildings (w327010784 and w1531327357, the round's ma-h and ma-j). No photograph shows
    // it (Mapillary has no views here; no web search for an unnamed building): grey weathered logs over a rubble ground
    // floor are guessed after the alp huts and stables of the Alp Nova (silver-grey logs and boards over rubble feet,
    // roofs of grey slabs).
    id: 'w327010784', name: 'the alp hut at Alp Nova Weg 3.1',
    exclude: [{ x: -6839.9, z: 8466.2, r: 3 }, { x: -6834.4, z: 8468.6, r: 3 }],
    floor: 419.81, storey: 2.65, base: 418.76, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    also: ['w1531327357'],
    timber: { from: 422.46, colour: C.greyLogs },
    winUpTo: 422.46,
    parts: [
      { ring: [[-6839.03, 8468.55], [-6837.66, 8465.31], [-6840.32, 8464.19], [-6841.69, 8467.42]], roof: 0 },
      { ring: [[-6828.7, 8465.8], [-6836.41, 8462.58], [-6840.16, 8471.56], [-6832.44, 8474.78]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6839.21, 425.7, 8469.29, -6837.28, 425.69, 8464.66, -6842.68, 424.74, 8467.82],
        [-6842.68, 424.74, 8467.82, -6837.28, 425.69, 8464.66, -6840.72, 424.74, 8463.2]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-6829.94, 426.91, 8470.73, -6830.63, 426.91, 8470.44, -6832.04, 424.38, 8475.76],
        [-6830.63, 426.91, 8470.44, -6838.35, 426.9, 8467.22, -6832.04, 424.38, 8475.76],
        [-6832.04, 424.38, 8475.76, -6838.35, 426.9, 8467.22, -6841.14, 424.38, 8471.97],
        [-6841.14, 424.38, 8471.97, -6838.35, 426.9, 8467.22, -6839.04, 426.9, 8466.93],
        [-6839.04, 426.9, 8466.93, -6838.35, 426.9, 8467.22, -6836.82, 424.38, 8461.6],
        [-6836.82, 424.38, 8461.6, -6838.35, 426.9, 8467.22, -6827.72, 424.38, 8465.4],
        [-6838.35, 426.9, 8467.22, -6830.63, 426.91, 8470.44, -6827.72, 424.38, 8465.4],
        [-6830.63, 426.91, 8470.44, -6829.94, 426.91, 8470.73, -6827.72, 424.38, 8465.4]
      ]
    }],
    outline: [[-6828.7, 8465.8], [-6836.41, 8462.58], [-6840.16, 8471.56], [-6832.44, 8474.78]],
    more: [{ id: 'w327010784', ring: [[-6839.03, 8468.55], [-6837.66, 8465.31], [-6840.32, 8464.19], [-6841.69, 8467.42]] }],
    doors: [
      { on: [[-6828.7, 8465.8], [-6836.41, 8462.58]], s: 4.18, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-6832.78, 8468.57, 427.81]]
  },
  {
    // The alp hut at Alp Nova Weg 3 (one storey in the register; ridge 425.5; batch 2 of 11/1706/932, 101 m²);
    // OpenStreetMap draws it as two buildings (w327010781 and w1531327359, the round's ma-k and ma-l). No photograph shows
    // it (Mapillary has no views here; no web search for an unnamed building): grey weathered logs over a rubble ground
    // floor are guessed after the alp huts and stables of the Alp Nova (silver-grey logs and boards over rubble feet,
    // roofs of grey slabs).
    id: 'w327010781', name: 'the alp hut at Alp Nova Weg 3',
    exclude: [{ x: -6824.7, z: 8456.2, r: 3 }],
    floor: 418.36, storey: 2.67, base: 417.31, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    also: ['w1531327359'],
    timber: { from: 421.03, colour: C.greyLogs },
    winUpTo: 421.03,
    parts: [
      { ring: [[-6816.44, 8455.57], [-6830.77, 8450.6], [-6832.95, 8456.87], [-6818.61, 8461.84]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6831.86, 425.51, 8453.72, -6817.52, 425.51, 8458.69, -6815.8, 423.85, 8455.26],
        [-6815.8, 423.85, 8455.26, -6817.52, 425.51, 8458.69, -6817.05, 425.51, 8458.86],
        [-6817.05, 425.51, 8458.86, -6817.52, 425.51, 8458.69, -6818.31, 423.85, 8462.47],
        [-6817.52, 425.51, 8458.69, -6831.86, 425.51, 8453.72, -6818.31, 423.85, 8462.47],
        [-6818.31, 423.85, 8462.47, -6831.86, 425.51, 8453.72, -6833.58, 423.85, 8457.18],
        [-6833.58, 423.85, 8457.18, -6831.86, 425.51, 8453.72, -6832.33, 425.51, 8453.56],
        [-6832.33, 425.51, 8453.56, -6831.86, 425.51, 8453.72, -6831.08, 423.85, 8449.96],
        [-6831.86, 425.51, 8453.72, -6815.8, 423.85, 8455.26, -6831.08, 423.85, 8449.96]
      ]
    }],
    outline: [[-6816.44, 8455.57], [-6830.77, 8450.6], [-6832.95, 8456.87], [-6818.61, 8461.84]],
    doors: [
      { on: [[-6816.44, 8455.57], [-6830.77, 8450.6]], s: 7.58, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-6822.1, 8456.15, 426.41]]
  },
  {
    // The house Schmelzboden at Schmelzboden 1 (1900 and two storeys in the register), a long house under a saddle roof
    // with full gables (ridge -209.1; batches 19 and 5 and 3 and 2 and 15 and 9 and 8 of 11/1716/924, 380 m²) north of the
    // Gasthaus; the survey's low slabs at the ground north and east of it (its forecourt) are left out. A drone photograph
    // of the Gasthaus found by the web search (fairly sure: the Gasthaus, its veranda and its garages in front) shows it
    // from afar behind them: a long house under a grey roof, dark timber over a pale ground floor. The rest (whitewashed
    // ground floor under dark logs, brown shutters) is guessed after the Walser houses of Monstein (dark weathered logs
    // over a whitewashed stone ground floor, small windows with green or brown shutters, roofs of grey slabs).
    id: 'w221134812', name: 'the house Schmelzboden',
    exclude: [{ x: -5145.3, z: 9273.7, r: 3 }, { x: -5140.2, z: 9266.8, r: 3 }, { x: -5131.9, z: 9275, r: 3 }, { x: -5135.2, z: 9268.9, r: 3 }],
    floor: -221.57, storey: 2.88, base: -222.62, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -218.69, colour: C.logs },
    parts: [
      { ring: [[-5133.52, 9270.77], [-5136.08, 9281.86], [-5157.12, 9276.97], [-5154.56, 9265.89]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5136.75, -213.01, 9269.31, -5136.09, -212.68, 9269.97, -5134.63, -213.01, 9269.8],
        [-5134.63, -213.01, 9269.8, -5136.09, -212.68, 9269.97, -5135.46, -212.68, 9270.12],
        [-5136.09, -212.68, 9269.97, -5135.81, -212.54, 9270.25, -5135.46, -212.68, 9270.12],
        [-5155.76, -209.05, 9271.11, -5134.72, -209.05, 9275.99, -5144.59, -212.59, 9268.15],
        [-5144.59, -212.59, 9268.15, -5134.72, -209.05, 9275.99, -5136.84, -212.59, 9269.94],
        [-5144.55, -212.71, 9267.97, -5136.8, -212.71, 9269.76, -5136.98, -213.01, 9269.25],
        [-5136.98, -213.01, 9269.25, -5136.8, -212.71, 9269.76, -5136.32, -212.68, 9269.92],
        [-5136.8, -212.71, 9269.76, -5136.81, -212.68, 9269.81, -5136.32, -212.68, 9269.92],
        [-5136.81, -212.68, 9269.81, -5136.84, -212.59, 9269.94, -5136.32, -212.68, 9269.92],
        [-5136.32, -212.68, 9269.92, -5136.84, -212.59, 9269.94, -5135.84, -212.44, 9270.4],
        [-5136.84, -212.59, 9269.94, -5134.72, -209.05, 9275.99, -5135.84, -212.44, 9270.4],
        [-5135.84, -212.44, 9270.4, -5134.72, -209.05, 9275.99, -5135.24, -212.68, 9270.17],
        [-5134.41, -213.01, 9269.85, -5135.24, -212.68, 9270.17, -5132.87, -213.01, 9270.21],
        [-5135.24, -212.68, 9270.17, -5134.72, -209.05, 9275.99, -5132.87, -213.01, 9270.21],
        [-5132.87, -213.01, 9270.21, -5134.72, -209.05, 9275.99, -5134.24, -209.05, 9276.11],
        [-5134.24, -209.05, 9276.11, -5134.72, -209.05, 9275.99, -5135.71, -212.82, 9282.46],
        [-5134.72, -209.05, 9275.99, -5155.76, -209.05, 9271.11, -5135.71, -212.82, 9282.46],
        [-5135.71, -212.82, 9282.46, -5155.76, -209.05, 9271.11, -5157.72, -212.82, 9277.35],
        [-5157.72, -212.82, 9277.35, -5155.76, -209.05, 9271.11, -5156.25, -209.05, 9271],
        [-5156.25, -209.05, 9271, -5155.76, -209.05, 9271.11, -5154.88, -213.01, 9265.1],
        [-5155.76, -209.05, 9271.11, -5144.59, -212.59, 9268.15, -5154.88, -213.01, 9265.1],
        [-5144.59, -212.59, 9268.15, -5144.56, -212.68, 9268.01, -5154.88, -213.01, 9265.1],
        [-5144.56, -212.68, 9268.01, -5144.55, -212.71, 9267.97, -5154.88, -213.01, 9265.1],
        [-5144.55, -212.71, 9267.97, -5136.98, -213.01, 9269.25, -5154.88, -213.01, 9265.1]
      ]
    }],
    outline: [[-5133.52, 9270.77], [-5136.08, 9281.86], [-5157.12, 9276.97], [-5154.56, 9265.89]],
    balconies: [
      { on: [[-5154.56, 9265.89], [-5157.12, 9276.97]], s0: 0.5, s1: 10.75, floors: [-218.69, -215.81], depth: 1.1, rail: 'carved' },
      { on: [[-5154.56, 9265.89], [-5157.12, 9276.97]], s0: 3.25, s1: 7.75, floors: [-212.93], depth: 1.1, rail: 'carved' },
      { on: [[-5157.12, 9276.97], [-5136.08, 9281.86]], s0: 0.5, s1: 21, floors: [-218.69, -215.81], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-5154.56, 9265.89], [-5157.12, 9276.97]], s: 5.69, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5141.74, 9273.44, -208.15]]
  },
  {
    // The garage block of 1981 at Schmelzboden 5.1 south of the Gasthaus (ridge -219.1; batch 12 of 11/1716/924, 64 m²).
    // Two photographs found by the web search (sure: the Gasthaus Schmelzboden's own) show it: white walls under a low
    // grey saddle roof, four dark garage doors to the yard on the west.
    id: 'w1118483054', name: 'the garages of the Gasthaus Schmelzboden',
    exclude: [{ x: -5130.4, z: 9339.7, r: 3 }],
    floor: -226.16, storey: 2.84, base: -227.21, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -223.32,
    parts: [
      { ring: [[-5131.56, 9332.37], [-5133.83, 9345.27], [-5129.02, 9346.12], [-5126.77, 9333.35]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5132.54, -220.49, 9332.17, -5131.56, -219.13, 9345.67, -5131.56, -220.08, 9332.37],
        [-5131.56, -220.08, 9332.37, -5131.56, -219.13, 9345.67, -5129.3, -219.13, 9332.83],
        [-5129.3, -219.13, 9332.83, -5131.56, -219.13, 9345.67, -5126.77, -220.11, 9333.35],
        [-5126.77, -220.11, 9333.35, -5131.56, -219.13, 9345.67, -5125.79, -220.49, 9333.55],
        [-5125.79, -220.49, 9333.55, -5131.56, -219.13, 9345.67, -5128.21, -220.49, 9347.28],
        [-5128.21, -220.49, 9347.28, -5131.56, -219.13, 9345.67, -5131.73, -219.13, 9346.65],
        [-5131.73, -219.13, 9346.65, -5131.56, -219.13, 9345.67, -5134.99, -220.49, 9346.08],
        [-5131.56, -219.13, 9345.67, -5132.54, -220.49, 9332.17, -5134.99, -220.49, 9346.08]
      ]
    }],
    outline: [[-5131.56, 9332.37], [-5133.83, 9345.27], [-5129.02, 9346.12], [-5126.77, 9333.35]],
    doors: [
      { on: [[-5131.56, 9332.37], [-5133.83, 9345.27]], s: 1.64, w: 2.4, colour: [0.2, 0.2, 0.21], garage: true },
      { on: [[-5131.56, 9332.37], [-5133.83, 9345.27]], s: 4.91, w: 2.4, colour: [0.2, 0.2, 0.21], garage: true },
      { on: [[-5131.56, 9332.37], [-5133.83, 9345.27]], s: 8.19, w: 2.4, colour: [0.2, 0.2, 0.21], garage: true },
      { on: [[-5131.56, 9332.37], [-5133.83, 9345.27]], s: 11.46, w: 2.4, colour: [0.2, 0.2, 0.21], garage: true }
    ]
  },
  {
    // The Gasthaus Schmelzboden at Schmelzboden 3 (two storeys in the register) and the Bergbaumuseum Graubünden in its
    // northern half (OpenStreetMap's w503464173, the round's ma-q, named so; one batch for both), under one roof with a
    // steep full gable to the north and a hip to the south (ridge -204.4; batches 21 and 13 of 11/1716/924, 279 m²), its
    // veranda on the south (OpenStreetMap's w1531360684, Schmelzboden 3 too, in no list of the round, the batch beside it)
    // built with it. Photographs found by the web search (sure: the inn's and the museum's own, the names on the walls)
    // show it: white render over a grey stone plinth, three rows of windows in brown frames (high storeys) without
    // shutters, "GASTHAUS SCHMELZBODEN" in grey capitals along the west front, "Bergbaumuseum Graubünden" in black letters
    // and an arched door in the north gable, a roof of grey sheet, a timber veranda with big windows on the south.
    id: 'w221134796', name: 'the Gasthaus Schmelzboden',
    exclude: [{ x: -5128.5, z: 9329.8, r: 3 }, { x: -5128.6, z: 9319, r: 3 }],
    floor: -224.6, storey: 3.3, base: -226.06, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 1,
    also: ['w503464173', 'w1531360684'],
    parts: [
      { ring: [[-5133.2, 9326.52], [-5134.48, 9332.79], [-5124.74, 9334.79], [-5122.68, 9324.76], [-5123.07, 9324.68], [-5123.73, 9328.27]], top: -214.79, colour: C.larch },
      { ring: [[-5123.73, 9328.27], [-5120.77, 9312.22], [-5133.6, 9309.86], [-5136.56, 9325.9]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5129.14, -204.36, 9320.99, -5136.53, -209.9, 9325.91, -5123.79, -209.9, 9328.25],
        [-5123.79, -209.9, 9328.25, -5136.53, -209.9, 9325.91, -5137.72, -210.8, 9326.71],
        [-5137.72, -210.8, 9326.71, -5136.53, -209.9, 9325.91, -5134.41, -210.8, 9308.7],
        [-5136.53, -209.9, 9325.91, -5129.14, -204.36, 9320.99, -5134.41, -210.8, 9308.7],
        [-5129.14, -204.36, 9320.99, -5127.3, -204.36, 9311.02, -5134.41, -210.8, 9308.7],
        [-5134.41, -210.8, 9308.7, -5127.3, -204.36, 9311.02, -5127.12, -204.36, 9310.04],
        [-5127.12, -204.36, 9310.04, -5127.3, -204.36, 9311.02, -5119.61, -210.8, 9311.42],
        [-5127.3, -204.36, 9311.02, -5129.14, -204.36, 9320.99, -5119.61, -210.8, 9311.42],
        [-5129.14, -204.36, 9320.99, -5123.79, -209.9, 9328.25, -5119.61, -210.8, 9311.42],
        [-5119.61, -210.8, 9311.42, -5123.79, -209.9, 9328.25, -5122.93, -210.8, 9329.43],
        [-5123.79, -209.9, 9328.25, -5137.72, -210.8, 9326.71, -5122.93, -210.8, 9329.43]
      ]
    }],
    outline: [[-5123.07, 9324.68], [-5120.77, 9312.22], [-5133.6, 9309.86], [-5136.56, 9325.9], [-5133.2, 9326.52], [-5134.48, 9332.79], [-5124.74, 9334.79], [-5122.68, 9324.76]],
    doors: [
      { on: [[-5133.6, 9309.86], [-5136.56, 9325.9]], s: 9.79, w: 1.1, colour: [0.22, 0.11, 0.05] },
      { on: [[-5120.77, 9312.22], [-5133.6, 9309.86]], s: 5.2, w: 1.7, colour: [0.17, 0.09, 0.05] }
    ],
    chimneys: [[-5127.55, 9317.32, -203.46]],
    letters: [
      { on: [[-5133.6, 9309.86], [-5136.56, 9325.9]], s: 7.2, w: 7.4, y0: -218.5, y1: -217.95, o: 0.04, key: 'gasthaus' },
      { on: [[-5120.77, 9312.22], [-5133.6, 9309.86]], s: 8.9, w: 3.6, y0: -218.65, y1: -217.75, o: 0.04, key: 'museum' }
    ]
  },
  {
    // The sewage works ARA Monstein at Landwasserstrasse 76 by the Landwasser (ridge -200.3; batch 0 of 11/1717/929, 167
    // m²). No photograph shows it for sure (Mapillary has no views here; the web search for its name found other houses):
    // light grey render, a wide door and a row of small windows are guessed.
    id: 'w221134820', name: 'the ARA Monstein',
    exclude: [{ x: -4917, z: 8787.4, r: 3 }],
    floor: -208.65, storey: 2.82, base: -209.7, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -205.83,
    parts: [
      { ring: [[-4907.36, 8784.72], [-4913.77, 8777.91], [-4926.76, 8790.14], [-4920.35, 8796.95]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-4923.53, -200.34, 8793.58, -4910.53, -200.34, 8781.35, -4913.76, -202.78, 8777.56],
        [-4913.76, -202.78, 8777.56, -4910.53, -200.34, 8781.35, -4910.35, -200.34, 8781.18],
        [-4910.35, -200.34, 8781.18, -4910.53, -200.34, 8781.35, -4907, -202.78, 8784.73],
        [-4907, -202.78, 8784.73, -4910.53, -200.34, 8781.35, -4920.36, -202.78, 8797.3],
        [-4910.53, -200.34, 8781.35, -4923.53, -200.34, 8793.58, -4920.36, -202.78, 8797.3],
        [-4920.36, -202.78, 8797.3, -4923.53, -200.34, 8793.58, -4923.71, -200.34, 8793.75],
        [-4923.71, -200.34, 8793.75, -4923.53, -200.34, 8793.58, -4927.11, -202.78, 8790.13],
        [-4923.53, -200.34, 8793.58, -4913.76, -202.78, 8777.56, -4927.11, -202.78, 8790.13]
      ]
    }],
    outline: [[-4907.36, 8784.72], [-4913.77, 8777.91], [-4926.76, 8790.14], [-4920.35, 8796.95]],
    doors: [
      { on: [[-4920.35, 8796.95], [-4907.36, 8784.72]], s: 8.92, w: 2.6, colour: [0.2, 0.2, 0.21], garage: true }
    ]
  },
  {
    // A small barn of 1900 at Schluochtweg 3.1 (ridge -126.3; batch 0 of 11/1718/924, 31 m²). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a hay door
    // are guessed after the barns of Monstein (dark boards over a rubble foot, a hay door).
    id: 'w967261905', name: 'the barn at Schluochtweg 3.1',
    exclude: [{ x: -4800.3, z: 9259.9, r: 3 }],
    floor: -133.54, storey: 2.73, base: -134.59, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -130.81, colour: C.barn },
    winUpTo: -130.81,
    parts: [
      { ring: [[-4796.4, 9259.27], [-4802.11, 9256.4], [-4804.27, 9260.68], [-4798.55, 9263.55]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4796.89, -126.34, 9261.91, -4797.55, -126.34, 9261.58, -4798.22, -127.1, 9264.56],
        [-4797.55, -126.34, 9261.58, -4803.27, -126.34, 9258.7, -4798.22, -127.1, 9264.56],
        [-4798.22, -127.1, 9264.56, -4803.27, -126.34, 9258.7, -4805.27, -127.1, 9261.01],
        [-4805.27, -127.1, 9261.01, -4803.27, -126.34, 9258.7, -4803.94, -126.34, 9258.37],
        [-4803.94, -126.34, 9258.37, -4803.27, -126.34, 9258.7, -4802.45, -128.12, 9255.39],
        [-4802.45, -128.12, 9255.39, -4803.27, -126.34, 9258.7, -4795.39, -128.12, 9258.94],
        [-4803.27, -126.34, 9258.7, -4797.55, -126.34, 9261.58, -4795.39, -128.12, 9258.94],
        [-4797.55, -126.34, 9261.58, -4796.89, -126.34, 9261.91, -4795.39, -128.12, 9258.94]
      ]
    }],
    outline: [[-4796.4, 9259.27], [-4802.11, 9256.4], [-4804.27, 9260.68], [-4798.55, 9263.55]],
    doors: [
      { on: [[-4804.27, 9260.68], [-4798.55, 9263.55]], s: 3.2, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 at Eggawägli 3.1 (ridge -76.5; batch 2 of 11/1718/927, 53 m²). No photograph shows it (Mapillary has
    // no views here; no web search for an unnamed building): dark boards over a rubble foot and a hay door are guessed
    // after the barns of Monstein (dark boards over a rubble foot, a hay door).
    id: 'w314195666', name: 'the barn at Eggawägli 3.1',
    exclude: [{ x: -4770.6, z: 9016.7, r: 3 }],
    floor: -86.32, storey: 2.7, base: -87.37, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -83.62, colour: C.barn },
    winUpTo: -83.62,
    parts: [
      { ring: [[-4765.8, 9018.45], [-4768.54, 9012.07], [-4775.5, 9015.06], [-4772.76, 9021.44]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4771.68, -76.55, 9013.42, -4768.94, -76.55, 9019.8, -4764.82, -78.08, 9018.84],
        [-4764.82, -78.08, 9018.84, -4768.94, -76.55, 9019.8, -4768.64, -76.55, 9020.49],
        [-4768.64, -76.55, 9020.49, -4768.94, -76.55, 9019.8, -4773.15, -78.08, 9022.42],
        [-4768.94, -76.55, 9019.8, -4771.68, -76.55, 9013.42, -4773.15, -78.08, 9022.42],
        [-4773.15, -78.08, 9022.42, -4771.68, -76.55, 9013.42, -4776.48, -78.08, 9014.67],
        [-4776.48, -78.08, 9014.67, -4771.68, -76.55, 9013.42, -4771.98, -76.55, 9012.74],
        [-4771.98, -76.55, 9012.74, -4771.68, -76.55, 9013.42, -4768.15, -78.08, 9011.09],
        [-4771.68, -76.55, 9013.42, -4764.82, -78.08, 9018.84, -4768.15, -78.08, 9011.09]
      ]
    }],
    outline: [[-4765.8, 9018.45], [-4768.54, 9012.07], [-4775.5, 9015.06], [-4772.76, 9021.44]],
    doors: [
      { on: [[-4775.5, 9015.06], [-4772.76, 9021.44]], s: 3.47, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-4768.54, 9012.07], [-4775.5, 9015.06]], s: 3.79, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 at Schluochtweg 5.2 (ridge -87.0; batch 2 of 11/1719/925, 65 m²). No photograph shows it (Mapillary
    // has no views here; no web search for an unnamed building): dark boards over a rubble foot and a hay door are guessed
    // after the barns of Monstein (dark boards over a rubble foot, a hay door).
    id: 'w314267783', name: 'the barn at Schluochtweg 5.2',
    exclude: [{ x: -4689, z: 9244.7, r: 3 }],
    floor: -98.42, storey: 3.19, base: -99.47, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -95.23, colour: C.barn },
    winUpTo: -95.23,
    parts: [
      { ring: [[-4692.95, 9248.9], [-4684.75, 9248.49], [-4685.15, 9240.63], [-4693.35, 9241.05]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4693.92, -86.98, 9244.63, -4693.17, -86.98, 9244.59, -4694.13, -88.76, 9240.33],
        [-4694.13, -88.76, 9240.33, -4693.17, -86.98, 9244.59, -4684.44, -88.76, 9239.85],
        [-4693.17, -86.98, 9244.59, -4684.97, -86.98, 9244.18, -4684.44, -88.76, 9239.85],
        [-4684.44, -88.76, 9239.85, -4684.97, -86.98, 9244.18, -4684.22, -86.98, 9244.14],
        [-4684.22, -86.98, 9244.14, -4684.97, -86.98, 9244.18, -4683.97, -88.76, 9249.2],
        [-4683.97, -88.76, 9249.2, -4684.97, -86.98, 9244.18, -4693.66, -88.76, 9249.69],
        [-4684.97, -86.98, 9244.18, -4693.17, -86.98, 9244.59, -4693.66, -88.76, 9249.69],
        [-4693.17, -86.98, 9244.59, -4693.92, -86.98, 9244.63, -4693.66, -88.76, 9249.69]
      ]
    }],
    outline: [[-4692.95, 9248.9], [-4684.75, 9248.49], [-4685.15, 9240.63], [-4693.35, 9241.05]],
    doors: [
      { on: [[-4693.35, 9241.05], [-4692.95, 9248.9]], s: 3.93, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-4685.15, 9240.63], [-4693.35, 9241.05]], s: 4.11, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The Schützenhaus Jäger of 2020 at Landwasserstrasse 74 (ridge -185.5; batches 1 and 0 of 11/1719/931, 268 m²), its
    // low flat-roofed shooting stand on the north-west. No photograph shows it for sure (Mapillary has no views here; the
    // web search for its name found other houses): white render under larch boards and a concrete stand are guessed.
    id: 'w221134801', name: 'the Schützenhaus Jäger',
    exclude: [{ x: -4655.5, z: 8535.2, r: 3 }, { x: -4660, z: 8525.6, r: 3 }],
    floor: -197.57, storey: 2.84, base: -198.62, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -194.73, colour: C.freshLarch },
    parts: [
      { ring: [[-4656.89, 8544.48], [-4647.16, 8539.41], [-4654.17, 8525.95], [-4663.9, 8531.02]], roof: 0 },
      { ring: [[-4653.28, 8526.03], [-4653.95, 8526.38], [-4654.17, 8525.95], [-4663.9, 8531.02], [-4663.68, 8531.44], [-4665.66, 8532.48], [-4666.49, 8529.43], [-4666.76, 8526.89], [-4666.19, 8523.84], [-4663.84, 8520.29], [-4662.09, 8521.43], [-4657.05, 8518.8]], top: -191.19, colour: C.concrete }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-4653.85, -189.02, 8524.94, -4650.65, -185.49, 8532.71, -4649.98, -185.49, 8532.37],
        [-4649.98, -185.49, 8532.37, -4650.65, -185.49, 8532.71, -4646.15, -189.02, 8539.73],
        [-4650.65, -185.49, 8532.71, -4660.38, -185.49, 8537.78, -4646.15, -189.02, 8539.73],
        [-4646.15, -189.02, 8539.73, -4660.38, -185.49, 8537.78, -4657.21, -189.02, 8545.49],
        [-4657.21, -189.02, 8545.49, -4660.38, -185.49, 8537.78, -4661.04, -185.49, 8538.13],
        [-4661.04, -185.49, 8538.13, -4660.38, -185.49, 8537.78, -4664.91, -189.02, 8530.7],
        [-4660.38, -185.49, 8537.78, -4650.65, -185.49, 8532.71, -4664.91, -189.02, 8530.7],
        [-4650.65, -185.49, 8532.71, -4653.85, -189.02, 8524.94, -4664.91, -189.02, 8530.7]
      ]
    }],
    outline: [[-4656.89, 8544.48], [-4647.16, 8539.41], [-4653.95, 8526.38], [-4653.28, 8526.03], [-4657.05, 8518.8], [-4662.09, 8521.43], [-4663.84, 8520.29], [-4666.19, 8523.84], [-4666.76, 8526.89], [-4666.49, 8529.43], [-4665.66, 8532.48], [-4663.68, 8531.44]],
    doors: [
      { on: [[-4656.89, 8544.48], [-4647.16, 8539.41]], s: 5.49, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4654.27, 8533.59, -184.59]]
  },
  {
    // The building of the shooting range (Schiessanlage in the register, 2003) at Landwasserstrasse 57 (ridge -172.4;
    // batch 0 of 11/1719/930, 181 m²). No photograph shows it for sure (Mapillary has no views here; the web search for
    // its name found other houses): a concrete foot under larch boards and a wide door are guessed.
    id: 'w599970596', name: 'the shooting range at Landwasserstrasse 57',
    exclude: [{ x: -4652, z: 8689.9, r: 3 }],
    floor: -183.19, storey: 2.65, base: -184.24, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -180.54, colour: C.larch },
    winUpTo: -180.54,
    parts: [
      { ring: [[-4657.56, 8697.71], [-4643.61, 8694.52], [-4646.44, 8682.18], [-4660.38, 8685.37]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-4645.06, -172.36, 8688.19, -4659.01, -172.36, 8691.38, -4642.41, -175.93, 8695.27],
        [-4642.41, -175.93, 8695.27, -4659.01, -172.36, 8691.38, -4658.31, -175.93, 8698.91],
        [-4658.31, -175.93, 8698.91, -4659.01, -172.36, 8691.38, -4659.98, -172.36, 8691.61],
        [-4659.98, -172.36, 8691.61, -4659.01, -172.36, 8691.38, -4661.58, -175.93, 8684.62],
        [-4661.58, -175.93, 8684.62, -4659.01, -172.36, 8691.38, -4645.69, -175.93, 8680.98],
        [-4659.01, -172.36, 8691.38, -4645.06, -172.36, 8688.19, -4645.69, -175.93, 8680.98],
        [-4645.69, -175.93, 8680.98, -4645.06, -172.36, 8688.19, -4644.09, -172.36, 8687.96],
        [-4645.06, -172.36, 8688.19, -4642.41, -175.93, 8695.27, -4644.09, -172.36, 8687.96]
      ]
    }],
    outline: [[-4657.56, 8697.71], [-4643.61, 8694.52], [-4646.44, 8682.18], [-4660.38, 8685.37]],
    doors: [
      { on: [[-4643.61, 8694.52], [-4646.44, 8682.18]], s: 6.33, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // The Wegerhaus of 1934 at Landwasserstrasse 72 (Einfamilienhaus in the register, two storeys), the road keeper's
    // house, with its annex on the east (OpenStreetMap's w1531360689, in no list of the round, its own batch; ridge
    // -178.2; batches 4 and 0 of 11/1720/932, 112 m²). No photograph shows it for sure (Mapillary has no views here; the
    // web search for its name found other houses): white render under a storey of dark logs, green shutters and a timber
    // balcony are guessed.
    id: 'w221134807', name: 'the Wegerhaus',
    exclude: [{ x: -4529.7, z: 8407.7, r: 3 }, { x: -4534.7, z: 8411, r: 3 }],
    floor: -189.83, storey: 2.65, base: -190.88, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1531360689'],
    timber: { from: -184.53, colour: C.logs },
    parts: [
      { ring: [[-4533.68, 8407.21], [-4531.63, 8403.47], [-4526.03, 8406.54], [-4528.08, 8410.28]], roof: 0 },
      { ring: [[-4528.02, 8410.31], [-4531.73, 8417.07], [-4541.4, 8411.76], [-4537.69, 8405.01]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-4529.25, -179.96, 8412.55, -4528.87, -179.96, 8412.76, -4528.02, -180.66, 8410.31],
        [-4534.12, -180.66, 8406.96, -4533.68, -180.66, 8407.21, -4531.83, -181.97, 8402.79],
        [-4531.83, -181.97, 8402.79, -4533.68, -180.66, 8407.21, -4525.35, -181.97, 8406.34],
        [-4533.68, -180.66, 8407.21, -4528.08, -180.66, 8410.28, -4525.35, -181.97, 8406.34],
        [-4528.08, -180.66, 8410.28, -4528.02, -180.66, 8410.31, -4525.35, -181.97, 8406.34],
        [-4528.02, -180.66, 8410.31, -4528.87, -179.96, 8412.76, -4525.35, -181.97, 8406.34]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-4530.9, -178.15, 8407.88, -4531.26, -178.15, 8408.54, -4527.01, -180.6, 8410.01],
        [-4531.26, -178.15, 8408.54, -4534.96, -178.15, 8415.29, -4527.01, -180.6, 8410.01],
        [-4527.01, -180.6, 8410.01, -4534.96, -178.15, 8415.29, -4531.43, -180.6, 8418.08],
        [-4531.43, -180.6, 8418.08, -4534.96, -178.15, 8415.29, -4535.32, -178.15, 8415.95],
        [-4535.32, -178.15, 8415.95, -4534.96, -178.15, 8415.29, -4542.42, -182.02, 8412.06],
        [-4542.42, -182.02, 8412.06, -4534.96, -178.15, 8415.29, -4537.99, -182.02, 8403.99],
        [-4534.96, -178.15, 8415.29, -4531.26, -178.15, 8408.54, -4537.99, -182.02, 8403.99],
        [-4531.26, -178.15, 8408.54, -4530.9, -178.15, 8407.88, -4537.99, -182.02, 8403.99]
      ]
    }],
    outline: [[-4537.69, 8405.01], [-4541.4, 8411.76], [-4531.73, 8417.07], [-4528.02, 8410.31], [-4528.08, 8410.28], [-4526.03, 8406.54], [-4531.63, 8403.47], [-4533.68, 8407.21]],
    balconies: [
      { on: [[-4531.63, 8403.47], [-4533.68, 8407.21]], s0: 0.5, s1: 3.75, floors: [-184.53], depth: 1.3, rail: 'timber' },
      { on: [[-4537.69, 8405.01], [-4541.4, 8411.76]], s0: 0.5, s1: 7, floors: [-187.18, -184.53], depth: 1.3, rail: 'timber' },
      { on: [[-4541.4, 8411.76], [-4531.73, 8417.07]], s0: 0.5, s1: 4.5, floors: [-187.18], depth: 1.3, rail: 'timber' },
      { on: [[-4541.4, 8411.76], [-4531.73, 8417.07]], s0: 0.5, s1: 10.5, floors: [-184.53], depth: 1.3, rail: 'timber' },
      { on: [[-4541.4, 8411.76], [-4531.73, 8417.07]], s0: 4.75, s1: 9.5, floors: [-181.88], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-4531.73, 8417.07], [-4528.02, 8410.31]], s: 3.86, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4533.24, 8410.27, -177.25]]
  },
  {
    // A big stable of 2015 at Hofweg 4.1 (ridge 19.4; batch 0 of 11/1720/925, 257 m²) on a slope falling 4 m across it. No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): a concrete foot with a row
    // of small windows under larch boards and a hay door are guessed.
    id: 'w314190177', name: 'the stable at Hofweg 4.1',
    exclude: [{ x: -4489.3, z: 9155.1, r: 3 }],
    floor: 4.67, storey: 2.76, base: 3.62, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 7.43, colour: C.larch },
    winUpTo: 7.43,
    parts: [
      { ring: [[-4477.76, 9160.57], [-4483.97, 9145.78], [-4500.87, 9152.87], [-4496.25, 9163.86], [-4487.99, 9160.4], [-4486.4, 9164.19]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-4499.2, 19.4, 9158.79, -4498.51, 19.4, 9158.5, -4501.85, 17.23, 9152.47],
        [-4498.51, 19.4, 9158.5, -4481.6, 19.4, 9151.41, -4501.85, 17.23, 9152.47],
        [-4501.85, 17.23, 9152.47, -4481.6, 19.4, 9151.41, -4483.57, 17.23, 9144.8],
        [-4483.57, 17.23, 9144.8, -4481.6, 19.4, 9151.41, -4480.91, 19.4, 9151.12],
        [-4480.91, 19.4, 9151.12, -4481.6, 19.4, 9151.41, -4476.78, 15.83, 9160.97],
        [-4486.8, 15.83, 9165.17, -4476.78, 15.83, 9160.97, -4488.39, 17.2, 9161.38],
        [-4476.78, 15.83, 9160.97, -4481.6, 19.4, 9151.41, -4488.39, 17.2, 9161.38],
        [-4481.6, 19.4, 9151.41, -4498.51, 19.4, 9158.5, -4488.39, 17.2, 9161.38],
        [-4488.39, 17.2, 9161.38, -4498.51, 19.4, 9158.5, -4496.66, 17.2, 9164.85],
        [-4498.51, 19.4, 9158.5, -4499.2, 19.4, 9158.79, -4496.66, 17.2, 9164.85]
      ]
    }],
    outline: [[-4477.76, 9160.57], [-4483.97, 9145.78], [-4500.87, 9152.87], [-4496.25, 9163.86], [-4487.99, 9160.4], [-4486.4, 9164.19]],
    doors: [
      { on: [[-4477.76, 9160.57], [-4483.97, 9145.78]], s: 8.02, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-4483.97, 9145.78], [-4500.87, 9152.87]], s: 9.16, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable at Landwasserstrasse 55 (Stall in the register, one storey) with a lean-to (ridge -174.2; batches 3 and 2
    // of 11/1720/932, 72 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // dark boards over a rubble foot and a stable door are guessed after the barns of Monstein (dark boards over a rubble
    // foot, a hay door).
    id: 'w599970597', name: 'the stable at Landwasserstrasse 55',
    exclude: [{ x: -4490.4, z: 8399.1, r: 3 }, { x: -4487, z: 8401, r: 3 }],
    floor: -185.74, storey: 3.25, base: -186.79, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -182.49, colour: C.barn },
    winUpTo: -182.49,
    parts: [
      { ring: [[-4492.03, 8402.23], [-4493.68, 8401.35], [-4490.44, 8395.22], [-4488.79, 8396.09]], roof: 0 },
      { ring: [[-4481.82, 8399.49], [-4488.67, 8395.87], [-4492.15, 8402.45], [-4485.04, 8406.2]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4486.09, -175.92, 8397.23, -4485.74, -175.92, 8396.57, -4488.67, -176.74, 8395.87],
        [-4489.57, -175.92, 8403.81, -4492.15, -176.74, 8402.45, -4489.92, -175.92, 8404.47],
        [-4489.92, -175.92, 8404.47, -4492.15, -176.74, 8402.45, -4495.04, -177.54, 8401.77],
        [-4492.15, -176.74, 8402.45, -4492.03, -176.74, 8402.23, -4495.04, -177.54, 8401.77],
        [-4492.03, -176.74, 8402.23, -4490.34, -176.74, 8399.03, -4495.04, -177.54, 8401.77],
        [-4495.04, -177.54, 8401.77, -4490.34, -176.74, 8399.03, -4490.86, -177.54, 8393.86],
        [-4490.34, -176.74, 8399.03, -4488.79, -176.74, 8396.09, -4490.86, -177.54, 8393.86],
        [-4488.79, -176.74, 8396.09, -4488.67, -176.74, 8395.87, -4490.86, -177.54, 8393.86],
        [-4488.67, -176.74, 8395.87, -4485.74, -175.92, 8396.57, -4490.86, -177.54, 8393.86]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-4482.7, -174.19, 8403.06, -4480.84, -175.82, 8399.16, -4483.37, -174.19, 8402.71],
        [-4483.37, -174.19, 8402.71, -4480.84, -175.82, 8399.16, -4490.34, -174.19, 8399.03],
        [-4480.84, -175.82, 8399.16, -4488.99, -175.82, 8394.86, -4490.34, -174.19, 8399.03],
        [-4488.99, -175.82, 8394.86, -4491, -174.19, 8398.68, -4490.34, -174.19, 8399.03],
        [-4491, -174.19, 8398.68, -4493.16, -175.91, 8402.76, -4490.34, -174.19, 8399.03],
        [-4490.34, -174.19, 8399.03, -4493.16, -175.91, 8402.76, -4483.37, -174.19, 8402.71],
        [-4493.16, -175.91, 8402.76, -4484.7, -175.91, 8407.23, -4483.37, -174.19, 8402.71],
        [-4484.7, -175.91, 8407.23, -4482.7, -174.19, 8403.06, -4483.37, -174.19, 8402.71]
      ]
    }],
    outline: [[-4481.82, 8399.49], [-4488.67, 8395.87], [-4488.79, 8396.09], [-4490.44, 8395.22], [-4493.68, 8401.35], [-4492.03, 8402.23], [-4492.15, 8402.45], [-4485.04, 8406.2]],
    doors: [
      { on: [[-4490.44, 8395.22], [-4493.68, 8401.35]], s: 3.47, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-4492.15, 8402.45], [-4485.04, 8406.2]], s: 4.02, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A big barn of 1900 at Hofweg 2.2 in three volumes (ridge 27.1; batches 11 and 5 and 2 of 11/1720/926, 413 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot and hay doors are guessed after the barns of Monstein (dark boards over a rubble foot, a hay door).
    id: 'w314190181', name: 'the barn at Hofweg 2.2',
    exclude: [{ x: -4482.2, z: 9069, r: 3 }, { x: -4489, z: 9070.7, r: 3 }, { x: -4491.9, z: 9059.9, r: 3 }],
    floor: 13.55, storey: 2.66, base: 12.5, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 16.21, colour: C.barn },
    winUpTo: 16.21,
    parts: [
      { ring: [[-4482.85, 9079.14], [-4483.03, 9078.41], [-4481.99, 9078.15], [-4486.26, 9060.89], [-4487.3, 9061.15], [-4487.48, 9060.42], [-4481.59, 9058.96], [-4476.96, 9077.68]], roof: 0 },
      { ring: [[-4496.13, 9063.34], [-4491.86, 9080.6], [-4481.99, 9078.16], [-4486.26, 9060.89]], roof: 1 },
      { ring: [[-4480.74, 9062.4], [-4481.47, 9062.58], [-4482.14, 9059.87], [-4496.13, 9063.34], [-4495.46, 9066.04], [-4496.19, 9066.22], [-4496.72, 9064.08], [-4501.46, 9065.26], [-4503.02, 9058.96], [-4481.07, 9053.53], [-4481.59, 9058.96]], roof: 2 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4483.03, 27.08, 9078.41, -4482.85, 27.08, 9079.14, -4481.99, 26.9, 9078.15],
        [-4487.3, 27.08, 9061.15, -4486.26, 26.9, 9060.89, -4487.48, 27.08, 9060.42],
        [-4487.48, 27.08, 9060.42, -4486.26, 26.9, 9060.89, -4481.59, 26.06, 9058.96],
        [-4486.26, 26.9, 9060.89, -4481.99, 26.9, 9078.15, -4481.59, 26.06, 9058.96],
        [-4481.59, 26.06, 9058.96, -4481.99, 26.9, 9078.15, -4476.96, 26.06, 9077.68],
        [-4481.99, 26.9, 9078.15, -4482.85, 27.08, 9079.14, -4476.96, 26.06, 9077.68]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-4497.04, 24.86, 9062.79, -4491.39, 26.78, 9062.16, -4491.57, 26.78, 9061.43],
        [-4491.57, 26.78, 9061.43, -4491.39, 26.78, 9062.16, -4485.72, 24.23, 9059.98],
        [-4485.72, 24.23, 9059.98, -4491.39, 26.78, 9062.16, -4481.08, 24.23, 9078.7],
        [-4491.39, 26.78, 9062.16, -4487.11, 26.78, 9079.43, -4481.08, 24.23, 9078.7],
        [-4481.08, 24.23, 9078.7, -4487.11, 26.78, 9079.43, -4486.93, 26.78, 9080.15],
        [-4486.93, 26.78, 9080.15, -4487.11, 26.78, 9079.43, -4492.41, 24.86, 9081.5],
        [-4487.11, 26.78, 9079.43, -4491.39, 26.78, 9062.16, -4492.41, 24.86, 9081.5],
        [-4491.39, 26.78, 9062.16, -4497.04, 24.86, 9062.79, -4492.41, 24.86, 9081.5]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-4481.47, 22.06, 9062.58, -4480.74, 22.06, 9062.4, -4482.14, 21.77, 9059.87],
        [-4496.19, 22.06, 9066.22, -4495.46, 22.06, 9066.04, -4496.72, 21.83, 9064.08],
        [-4495.46, 22.06, 9066.04, -4496.13, 21.77, 9063.34, -4496.72, 21.83, 9064.08],
        [-4501.46, 21.83, 9065.26, -4496.72, 21.83, 9064.08, -4503.02, 21.17, 9058.96],
        [-4496.72, 21.83, 9064.08, -4496.13, 21.77, 9063.34, -4503.02, 21.17, 9058.96],
        [-4496.13, 21.77, 9063.34, -4495.89, 21.77, 9063.28, -4503.02, 21.17, 9058.96],
        [-4495.89, 21.77, 9063.28, -4486.26, 21.77, 9060.89, -4503.02, 21.17, 9058.96],
        [-4503.02, 21.17, 9058.96, -4486.26, 21.77, 9060.89, -4481.07, 21.17, 9053.53],
        [-4481.07, 21.17, 9053.53, -4486.26, 21.77, 9060.89, -4481.59, 21.7, 9058.96],
        [-4486.26, 21.77, 9060.89, -4482.38, 21.77, 9059.93, -4481.59, 21.7, 9058.96],
        [-4482.38, 21.77, 9059.93, -4482.14, 21.77, 9059.87, -4481.59, 21.7, 9058.96],
        [-4482.14, 21.77, 9059.87, -4480.74, 22.06, 9062.4, -4481.59, 21.7, 9058.96]
      ]
    }],
    outline: [[-4495.46, 9066.04], [-4491.86, 9080.6], [-4483.03, 9078.42], [-4482.85, 9079.14], [-4476.96, 9077.68], [-4481.59, 9058.96], [-4481.07, 9053.53], [-4503.02, 9058.96], [-4501.46, 9065.26], [-4496.72, 9064.08], [-4496.19, 9066.22]],
    doors: [
      { on: [[-4481.59, 9058.96], [-4481.07, 9053.53]], s: 2.73, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-4481.07, 9053.53], [-4503.02, 9058.96]], s: 11.31, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house at Hofweg 2 (three storeys in the register) under a saddle roof with two dormers (ridge 29.7; batches 9 and
    // 6 of 11/1720/926, 160 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): a whitewashed ground floor under dark logs, green shutters and a carved balcony are guessed after the
    // Walser houses of Monstein (dark weathered logs over a whitewashed stone ground floor, small windows with green or
    // brown shutters, roofs of grey slabs).
    id: 'w314190180', name: 'the house at Hofweg 2',
    exclude: [{ x: -4477.4, z: 9088.1, r: 3 }, { x: -4476.9, z: 9088.4, r: 3 }],
    floor: 14.3, storey: 3.3, base: 13.25, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 17.6, colour: C.logs },
    parts: [
      { ring: [[-4469.07, 9090.69], [-4471.57, 9082.33], [-4475.93, 9083.51], [-4476.35, 9081.95], [-4485.77, 9084.5], [-4483.07, 9094.47]], roof: 0 },
      { ring: [[-4479.2, 9087.25], [-4479.88, 9084.74], [-4476.3, 9083.77], [-4475.61, 9086.32]], roof: 1 },
      { ring: [[-4478.31, 9090.56], [-4477.64, 9093.01], [-4474.06, 9092.04], [-4474.74, 9089.56]], roof: 2 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4474.74, 27.15, 9089.56, -4470.32, 28.05, 9086.51, -4476.9, 28.05, 9088.28],
        [-4476.9, 28.05, 9088.28, -4470.32, 28.05, 9086.51, -4475.61, 27.15, 9086.32],
        [-4479.88, 25.65, 9084.74, -4484.21, 28.05, 9090.26, -4479.2, 27.13, 9087.25],
        [-4479.2, 27.13, 9087.25, -4484.21, 28.05, 9090.26, -4476.9, 28.05, 9088.28],
        [-4476.9, 28.05, 9088.28, -4484.21, 28.05, 9090.26, -4478.31, 27.13, 9090.56],
        [-4477.64, 25.87, 9093.01, -4478.31, 27.13, 9090.56, -4483.43, 25.62, 9095.09],
        [-4478.31, 27.13, 9090.56, -4484.21, 28.05, 9090.26, -4483.43, 25.62, 9095.09],
        [-4483.43, 25.62, 9095.09, -4484.21, 28.05, 9090.26, -4484.69, 28.05, 9090.39],
        [-4484.69, 28.05, 9090.39, -4484.21, 28.05, 9090.26, -4486.38, 24.35, 9084.14],
        [-4484.21, 28.05, 9090.26, -4479.88, 25.65, 9084.74, -4486.38, 24.35, 9084.14],
        [-4486.38, 24.35, 9084.14, -4479.88, 25.65, 9084.74, -4476, 24.35, 9081.34],
        [-4479.88, 25.65, 9084.74, -4476.3, 25.65, 9083.77, -4476, 24.35, 9081.34],
        [-4476, 24.35, 9081.34, -4476.3, 25.65, 9083.77, -4475.58, 25.27, 9082.9],
        [-4476.3, 25.65, 9083.77, -4475.61, 27.15, 9086.32, -4475.58, 25.27, 9082.9],
        [-4475.58, 25.27, 9082.9, -4475.61, 27.15, 9086.32, -4471.23, 25.27, 9081.72],
        [-4475.61, 27.15, 9086.32, -4470.32, 28.05, 9086.51, -4471.23, 25.27, 9081.72],
        [-4471.23, 25.27, 9081.72, -4470.32, 28.05, 9086.51, -4469.84, 28.05, 9086.38],
        [-4469.84, 28.05, 9086.38, -4470.32, 28.05, 9086.51, -4468.44, 25.62, 9091.04],
        [-4470.32, 28.05, 9086.51, -4474.74, 27.15, 9089.56, -4468.44, 25.62, 9091.04],
        [-4474.74, 27.15, 9089.56, -4474.06, 25.87, 9092.04, -4468.44, 25.62, 9091.04],
        [-4474.06, 25.87, 9092.04, -4477.64, 25.87, 9093.01, -4468.44, 25.62, 9091.04],
        [-4477.64, 25.87, 9093.01, -4483.43, 25.62, 9095.09, -4468.44, 25.62, 9091.04]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-4476.9, 29.72, 9088.28, -4475.76, 29.72, 9092.5, -4474.74, 28.83, 9089.56],
        [-4474.74, 28.83, 9089.56, -4475.76, 29.72, 9092.5, -4474.12, 28.57, 9089.92],
        [-4474.12, 28.57, 9089.92, -4475.76, 29.72, 9092.5, -4473.45, 28.57, 9092.39],
        [-4473.45, 28.57, 9092.39, -4475.76, 29.72, 9092.5, -4475.63, 29.72, 9092.98],
        [-4475.63, 29.72, 9092.98, -4475.76, 29.72, 9092.5, -4478, 28.57, 9093.62],
        [-4478, 28.57, 9093.62, -4475.76, 29.72, 9092.5, -4478.66, 28.57, 9091.15],
        [-4478.66, 28.57, 9091.15, -4475.76, 29.72, 9092.5, -4478.31, 28.81, 9090.56],
        [-4475.76, 29.72, 9092.5, -4476.9, 29.72, 9088.28, -4478.31, 28.81, 9090.56],
        [-4475.25, 28.57, 9085.76, -4478, 29.72, 9084.23, -4475.61, 28.83, 9086.32],
        [-4475.61, 28.83, 9086.32, -4478, 29.72, 9084.23, -4476.9, 29.72, 9088.28],
        [-4476.9, 29.72, 9088.28, -4478, 29.72, 9084.23, -4479.2, 28.81, 9087.25],
        [-4479.2, 28.81, 9087.25, -4478, 29.72, 9084.23, -4479.79, 28.57, 9086.99],
        [-4479.79, 28.57, 9086.99, -4478, 29.72, 9084.23, -4480.49, 28.57, 9084.39],
        [-4480.49, 28.57, 9084.39, -4478, 29.72, 9084.23, -4478.13, 29.72, 9083.75],
        [-4478.13, 29.72, 9083.75, -4478, 29.72, 9084.23, -4475.95, 28.57, 9083.16],
        [-4478, 29.72, 9084.23, -4475.25, 28.57, 9085.76, -4475.95, 28.57, 9083.16]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-4476.9, 29.72, 9088.28, -4475.76, 29.72, 9092.5, -4474.74, 28.83, 9089.56],
        [-4474.74, 28.83, 9089.56, -4475.76, 29.72, 9092.5, -4474.12, 28.57, 9089.92],
        [-4474.12, 28.57, 9089.92, -4475.76, 29.72, 9092.5, -4473.45, 28.57, 9092.39],
        [-4473.45, 28.57, 9092.39, -4475.76, 29.72, 9092.5, -4475.63, 29.72, 9092.98],
        [-4475.63, 29.72, 9092.98, -4475.76, 29.72, 9092.5, -4478, 28.57, 9093.62],
        [-4478, 28.57, 9093.62, -4475.76, 29.72, 9092.5, -4478.66, 28.57, 9091.15],
        [-4478.66, 28.57, 9091.15, -4475.76, 29.72, 9092.5, -4478.31, 28.81, 9090.56],
        [-4475.76, 29.72, 9092.5, -4476.9, 29.72, 9088.28, -4478.31, 28.81, 9090.56],
        [-4475.25, 28.57, 9085.76, -4478, 29.72, 9084.23, -4475.61, 28.83, 9086.32],
        [-4475.61, 28.83, 9086.32, -4478, 29.72, 9084.23, -4476.9, 29.72, 9088.28],
        [-4476.9, 29.72, 9088.28, -4478, 29.72, 9084.23, -4479.2, 28.81, 9087.25],
        [-4479.2, 28.81, 9087.25, -4478, 29.72, 9084.23, -4479.79, 28.57, 9086.99],
        [-4479.79, 28.57, 9086.99, -4478, 29.72, 9084.23, -4480.49, 28.57, 9084.39],
        [-4480.49, 28.57, 9084.39, -4478, 29.72, 9084.23, -4478.13, 29.72, 9083.75],
        [-4478.13, 29.72, 9083.75, -4478, 29.72, 9084.23, -4475.95, 28.57, 9083.16],
        [-4478, 29.72, 9084.23, -4475.25, 28.57, 9085.76, -4475.95, 28.57, 9083.16]
      ]
    }],
    outline: [[-4469.07, 9090.69], [-4471.57, 9082.33], [-4475.93, 9083.51], [-4476.35, 9081.95], [-4485.77, 9084.5], [-4483.07, 9094.47]],
    balconies: [
      { on: [[-4485.77, 9084.5], [-4483.07, 9094.47]], s0: 0.5, s1: 9.75, floors: [17.6, 20.9], depth: 1.1, rail: 'carved' },
      { on: [[-4485.77, 9084.5], [-4483.07, 9094.47]], s0: 3.75, s1: 8.75, floors: [24.2], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-4469.07, 9090.69], [-4471.57, 9082.33]], s: 4.36, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4479.26, 9089.86, 28.95]]
  },
  {
    // A stable of 1999 at Hofweg 2.1 under a roof of one pitch (ridge 23.5; batch 4 of 11/1720/926, 146 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): a concrete foot under larch boards
    // and a wide door are guessed.
    id: 'w314190182', name: 'the stable at Hofweg 2.1',
    exclude: [{ x: -4468.9, z: 9065.9, r: 3 }],
    floor: 16.62, storey: 2.65, base: 15.57, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 19.27, colour: C.larch },
    winUpTo: 19.27,
    parts: [
      { ring: [[-4462.81, 9074.09], [-4470.29, 9076.04], [-4475.06, 9057.72], [-4467.59, 9055.77]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-4470.29, 23.5, 9076.04, -4462.81, 22.14, 9074.09, -4475.06, 23.5, 9057.72],
        [-4475.06, 23.5, 9057.72, -4462.81, 22.14, 9074.09, -4467.59, 22.14, 9055.77]
      ]
    }],
    outline: [[-4462.81, 9074.09], [-4470.29, 9076.04], [-4475.06, 9057.72], [-4467.59, 9055.77]],
    doors: [
      { on: [[-4462.81, 9074.09], [-4467.59, 9055.77]], s: 9.47, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A small barn of 1900 at Eggawägli 10.1 (ridge 19.1; batch 5 of 11/1720/925, 29 m²). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a hay door
    // are guessed after the barns of Monstein (dark boards over a rubble foot, a hay door).
    id: 'w314190174', name: 'the barn at Eggawägli 10.1',
    exclude: [{ x: -4460.3, z: 9240, r: 3 }],
    floor: 10.03, storey: 2.65, base: 8.98, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 12.68, colour: C.barn },
    winUpTo: 12.68,
    parts: [
      { ring: [[-4458.96, 9243.57], [-4456.8, 9238.65], [-4461.74, 9236.48], [-4463.9, 9241.4]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4455.48, 17.15, 9238.14, -4458.95, 19.11, 9237.71, -4458.45, 17.15, 9244.89],
        [-4458.95, 19.11, 9237.71, -4461.11, 19.11, 9242.63, -4458.45, 17.15, 9244.89],
        [-4458.45, 17.15, 9244.89, -4461.11, 19.11, 9242.63, -4461.52, 19.11, 9243.55],
        [-4461.52, 19.11, 9243.55, -4461.11, 19.11, 9242.63, -4465.22, 17.66, 9241.92],
        [-4465.22, 17.66, 9241.92, -4461.11, 19.11, 9242.63, -4462.25, 17.66, 9235.16],
        [-4461.11, 19.11, 9242.63, -4458.95, 19.11, 9237.71, -4462.25, 17.66, 9235.16],
        [-4462.25, 17.66, 9235.16, -4458.95, 19.11, 9237.71, -4458.55, 19.11, 9236.79],
        [-4458.95, 19.11, 9237.71, -4455.48, 17.15, 9238.14, -4458.55, 19.11, 9236.79]
      ]
    }],
    outline: [[-4458.96, 9243.57], [-4456.8, 9238.65], [-4461.74, 9236.48], [-4463.9, 9241.4]],
    doors: [
      { on: [[-4456.8, 9238.65], [-4461.74, 9236.48]], s: 2.7, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A small barn of 1900 at Hofweg 10.2 (ridge 9.1; batch 5 of 11/1720/923, 29 m²). No photograph shows it (Mapillary
    // has no views here; no web search for an unnamed building): dark boards over a rubble foot and a hay door are guessed
    // after the barns of Monstein (dark boards over a rubble foot, a hay door).
    id: 'w314195009', name: 'the barn at Hofweg 10.2',
    exclude: [{ x: -4457.8, z: 9414.8, r: 3 }],
    floor: -0.83, storey: 2.9, base: -1.88, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 2.07, colour: C.barn },
    winUpTo: 2.07,
    parts: [
      { ring: [[-4454.38, 9416.61], [-4456.55, 9411.21], [-4461.17, 9413.07], [-4459, 9418.46]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4456.88, 9.1, 9417.62, -4459.05, 9.1, 9412.22, -4459.41, 7.99, 9419.44],
        [-4459.41, 7.99, 9419.44, -4459.05, 9.1, 9412.22, -4462.14, 7.99, 9412.65],
        [-4462.14, 7.99, 9412.65, -4459.05, 9.1, 9412.22, -4459.33, 9.1, 9411.52],
        [-4459.33, 9.1, 9411.52, -4459.05, 9.1, 9412.22, -4456.13, 7.99, 9410.23],
        [-4456.13, 7.99, 9410.23, -4459.05, 9.1, 9412.22, -4453.4, 7.99, 9417.02],
        [-4459.05, 9.1, 9412.22, -4456.88, 9.1, 9417.62, -4453.4, 7.99, 9417.02],
        [-4453.4, 7.99, 9417.02, -4456.88, 9.1, 9417.62, -4456.6, 9.1, 9418.31],
        [-4456.88, 9.1, 9417.62, -4459.41, 7.99, 9419.44, -4456.6, 9.1, 9418.31]
      ]
    }],
    outline: [[-4454.38, 9416.61], [-4456.55, 9411.21], [-4461.17, 9413.07], [-4459, 9418.46]],
    doors: [
      { on: [[-4454.38, 9416.61], [-4456.55, 9411.21]], s: 2.91, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The Haus Bödeli of 1999 at Hofweg 5 (three storeys in the register) under a saddle roof (ridge 29.9; batch 3 of
    // 11/1720/925, 209 m²) on a slope falling 6 m across it. No photograph shows it for sure (Mapillary has no views here;
    // the web search for its name found other houses): white render under a top storey of larch, brown shutters and timber
    // balconies to the valley are guessed.
    id: 'w314190178', name: 'the Haus Bödeli',
    exclude: [{ x: -4454.7, z: 9140.8, r: 3 }],
    floor: 13.14, storey: 2.72, base: 12.09, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 24.02, colour: C.freshLarch },
    parts: [
      { ring: [[-4458.98, 9150.14], [-4445.77, 9145.69], [-4450.56, 9131.47], [-4463.77, 9135.92]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-4449.93, 26.75, 9130.21, -4447.9, 29.94, 9139.36, -4446.96, 29.94, 9139.04],
        [-4446.96, 29.94, 9139.04, -4447.9, 29.94, 9139.36, -4444.5, 26.75, 9146.32],
        [-4447.9, 29.94, 9139.36, -4461.11, 29.94, 9143.81, -4444.5, 26.75, 9146.32],
        [-4444.5, 26.75, 9146.32, -4461.11, 29.94, 9143.81, -4459.6, 26.75, 9151.41],
        [-4459.6, 26.75, 9151.41, -4461.11, 29.94, 9143.81, -4462.06, 29.94, 9144.12],
        [-4462.06, 29.94, 9144.12, -4461.11, 29.94, 9143.81, -4465.03, 26.75, 9135.29],
        [-4461.11, 29.94, 9143.81, -4447.9, 29.94, 9139.36, -4465.03, 26.75, 9135.29],
        [-4447.9, 29.94, 9139.36, -4449.93, 26.75, 9130.21, -4465.03, 26.75, 9135.29]
      ]
    }],
    outline: [[-4458.98, 9150.14], [-4445.77, 9145.69], [-4450.56, 9131.47], [-4463.77, 9135.92]],
    balconies: [
      { on: [[-4463.77, 9135.92], [-4458.98, 9150.14]], s0: 0.5, s1: 14.5, floors: [15.86, 18.58, 21.3, 24.02], depth: 1.3, rail: 'timber' },
      { on: [[-4463.77, 9135.92], [-4458.98, 9150.14]], s0: 6.25, s1: 10, floors: [26.74], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-4463.77, 9135.92], [-4458.98, 9150.14]], s: 7.5, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4452.53, 9139.96, 30.84]]
  },
  {
    // A tall house at Hofweg 3 (four storeys in the register) under a saddle roof (ridge 28.9; batch 8 of 11/1720/926, 204
    // m²), built into a slope rising 9 m across it. No photograph shows it (Mapillary has no views here; no web search for
    // an unnamed building): a whitewashed ground floor under dark logs, green shutters and a carved balcony to the valley
    // are guessed after the Walser houses of Monstein (dark weathered logs over a whitewashed stone ground floor, small
    // windows with green or brown shutters, roofs of grey slabs).
    id: 'w314190179', name: 'the house at Hofweg 3',
    exclude: [{ x: -4453.2, z: 9102.7, r: 3 }],
    floor: 15.94, storey: 2.71, base: 14.89, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 18.65, colour: C.logs },
    parts: [
      { ring: [[-4452.84, 9095.71], [-4453.21, 9093.42], [-4459.29, 9094.42], [-4458.92, 9096.71], [-4460.73, 9097.01], [-4458.23, 9112.25], [-4445.62, 9110.18], [-4447.08, 9101.27], [-4448.23, 9101.46], [-4449.27, 9095.13]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4460.25, 28.9, 9106.1, -4459.27, 28.9, 9105.93, -4461.88, 24.96, 9096.18],
        [-4461.88, 24.96, 9096.18, -4459.27, 28.9, 9105.93, -4460.07, 24.96, 9095.89],
        [-4452.39, 24.06, 9092.28, -4460.44, 24.05, 9093.6, -4452.01, 24.96, 9094.57],
        [-4460.44, 24.05, 9093.6, -4460.07, 24.96, 9095.89, -4452.01, 24.96, 9094.57],
        [-4460.07, 24.96, 9095.89, -4459.27, 28.9, 9105.93, -4452.01, 24.96, 9094.57],
        [-4448.45, 24.96, 9093.98, -4452.01, 24.96, 9094.57, -4447.41, 27.48, 9100.32],
        [-4452.01, 24.96, 9094.57, -4459.27, 28.9, 9105.93, -4447.41, 27.48, 9100.32],
        [-4459.27, 28.9, 9105.93, -4446.65, 28.9, 9103.87, -4447.41, 27.48, 9100.32],
        [-4447.41, 27.48, 9100.32, -4446.65, 28.9, 9103.87, -4446.25, 27.48, 9100.12],
        [-4446.25, 27.48, 9100.12, -4446.65, 28.9, 9103.87, -4445.66, 28.9, 9103.7],
        [-4445.66, 28.9, 9103.7, -4446.65, 28.9, 9103.87, -4444.47, 25.84, 9111.01],
        [-4446.65, 28.9, 9103.87, -4459.27, 28.9, 9105.93, -4444.47, 25.84, 9111.01],
        [-4444.47, 25.84, 9111.01, -4459.27, 28.9, 9105.93, -4459.06, 25.84, 9113.4],
        [-4459.27, 28.9, 9105.93, -4460.25, 28.9, 9106.1, -4459.06, 25.84, 9113.4]
      ]
    }],
    outline: [[-4452.84, 9095.71], [-4453.21, 9093.42], [-4459.29, 9094.42], [-4458.92, 9096.71], [-4460.73, 9097.01], [-4458.23, 9112.25], [-4445.62, 9110.18], [-4447.08, 9101.27], [-4448.23, 9101.46], [-4449.27, 9095.13]],
    balconies: [
      { on: [[-4460.73, 9097.01], [-4458.23, 9112.25]], s0: 0.5, s1: 14.75, floors: [18.65, 21.36], depth: 1.1, rail: 'carved' },
      { on: [[-4460.73, 9097.01], [-4458.23, 9112.25]], s0: 3, s1: 14.75, floors: [24.07], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-4460.73, 9097.01], [-4458.23, 9112.25]], s: 7.72, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4455, 9106.15, 29.8]]
  },
  {
    // A small barn of 1900 at Hofweg 10.1 (ridge 20.0; batch 1 of 11/1720/923, 26 m²). No photograph shows it (Mapillary
    // has no views here; no web search for an unnamed building): dark boards over a rubble foot and a hay door are guessed
    // after the barns of Monstein (dark boards over a rubble foot, a hay door).
    id: 'w314195008', name: 'the barn at Hofweg 10.1',
    exclude: [{ x: -4446.6, z: 9407.8, r: 3 }],
    floor: 7.34, storey: 2.85, base: 6.29, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 10.19, colour: C.barn },
    winUpTo: 10.19,
    parts: [
      { ring: [[-4446.84, 9411.57], [-4443.11, 9408.32], [-4446.06, 9404.27], [-4450.12, 9407.8]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4449.88, 19.96, 9410.37, -4448.75, 19.96, 9409.38, -4452.24, 18.56, 9407.66],
        [-4448.75, 19.96, 9409.38, -4444.82, 19.96, 9405.97, -4452.24, 18.56, 9407.66],
        [-4452.24, 18.56, 9407.66, -4444.82, 19.96, 9405.97, -4445.81, 18.56, 9402.06],
        [-4445.81, 18.56, 9402.06, -4444.82, 19.96, 9405.97, -4443.69, 19.96, 9404.98],
        [-4443.69, 19.96, 9404.98, -4444.82, 19.96, 9405.97, -4441.09, 18.68, 9408.55],
        [-4444.82, 19.96, 9405.97, -4448.75, 19.96, 9409.38, -4441.09, 18.68, 9408.55],
        [-4441.09, 18.68, 9408.55, -4448.75, 19.96, 9409.38, -4446.99, 18.68, 9413.69],
        [-4448.75, 19.96, 9409.38, -4449.88, 19.96, 9410.37, -4446.99, 18.68, 9413.69]
      ]
    }],
    outline: [[-4446.84, 9411.57], [-4443.11, 9408.32], [-4446.06, 9404.27], [-4450.12, 9407.8]],
    doors: [
      { on: [[-4443.11, 9408.32], [-4446.06, 9404.27]], s: 2.51, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of 2009 at Hofweg 7 (Einfamilienhaus in the register, two storeys) under a saddle roof with a flat-roofed
    // annex on the north (its own batch, which no OpenStreetMap building holds; ridge 24.9; batches 2 and 1 of
    // 11/1720/925, 111 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // white render under larch boards, dark frames and a timber balcony to the valley are guessed.
    id: 'w314190176', name: 'the house at Hofweg 7',
    exclude: [{ x: -4448.3, z: 9191, r: 3 }, { x: -4447, z: 9197.5, r: 3 }],
    floor: 12.41, storey: 3.12, base: 11.36, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 15.53, colour: C.freshLarch },
    parts: [
      { ring: [[-4452.72, 9189.3], [-4451.47, 9194.53], [-4443.9, 9192.73], [-4445.15, 9187.49]], roof: 0 },
      { ring: [[-4442.21, 9201.7], [-4444.35, 9192.83], [-4451.47, 9194.53], [-4452.34, 9190.88], [-4452.48, 9190.92], [-4449.31, 9203.57]], top: 18.94 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-4444.56, 24.87, 9189.96, -4452.13, 24.87, 9191.77, -4442.99, 23.47, 9193.28],
        [-4442.99, 23.47, 9193.28, -4452.13, 24.87, 9191.77, -4452.03, 23.47, 9195.44],
        [-4452.03, 23.47, 9195.44, -4452.13, 24.87, 9191.77, -4452.86, 24.87, 9191.94],
        [-4452.86, 24.87, 9191.94, -4452.13, 24.87, 9191.77, -4453.62, 23.47, 9188.75],
        [-4453.62, 23.47, 9188.75, -4452.13, 24.87, 9191.77, -4444.59, 23.47, 9186.59],
        [-4452.13, 24.87, 9191.77, -4444.56, 24.87, 9189.96, -4444.59, 23.47, 9186.59],
        [-4444.59, 23.47, 9186.59, -4444.56, 24.87, 9189.96, -4443.83, 24.87, 9189.79],
        [-4444.56, 24.87, 9189.96, -4442.99, 23.47, 9193.28, -4443.83, 24.87, 9189.79]
      ]
    }],
    outline: [[-4442.21, 9201.7], [-4444.35, 9192.84], [-4443.9, 9192.73], [-4445.15, 9187.49], [-4452.72, 9189.3], [-4452.34, 9190.88], [-4452.48, 9190.92], [-4449.31, 9203.57]],
    balconies: [
      { on: [[-4452.72, 9189.3], [-4451.47, 9194.53]], s0: 0.5, s1: 4.75, floors: [15.53, 18.65], depth: 1.3, rail: 'timber' },
      { on: [[-4452.72, 9189.3], [-4451.47, 9194.53]], s0: 1.25, s1: 4, floors: [21.77], depth: 1.3, rail: 'timber' },
      { on: [[-4452.48, 9190.92], [-4449.31, 9203.57]], s0: 0.5, s1: 12.5, floors: [15.53], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-4452.72, 9189.3], [-4451.47, 9194.53]], s: 2.69, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4449.49, 9192.06, 25.77]]
  },
  {
    // A house of 2003 at Hofweg 1 (two storeys in the register) under a saddle roof (ridge 30.4; batches 7 and 0 of
    // 11/1720/926, 156 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // white render under larch boards, dark frames and a timber balcony to the valley are guessed.
    id: 'w314190183', name: 'the house at Hofweg 1',
    exclude: [{ x: -4447.6, z: 9075.5, r: 3 }],
    floor: 19.25, storey: 3, base: 18.2, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 22.25, colour: C.freshLarch },
    parts: [
      { ring: [[-4451.95, 9068.12], [-4450.77, 9083.55], [-4443.24, 9082.97], [-4444.43, 9067.54]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-4448.18, 30.36, 9066.82, -4448.1, 30.36, 9067.82, -4443.51, 28.16, 9066.46],
        [-4448.1, 30.36, 9067.82, -4446.91, 30.36, 9083.25, -4443.51, 28.16, 9066.46],
        [-4443.51, 28.16, 9066.46, -4446.91, 30.36, 9083.25, -4442.16, 28.16, 9083.89],
        [-4442.16, 28.16, 9083.89, -4446.91, 30.36, 9083.25, -4446.83, 30.36, 9084.25],
        [-4446.83, 30.36, 9084.25, -4446.91, 30.36, 9083.25, -4451.69, 28.16, 9084.62],
        [-4446.91, 30.36, 9083.25, -4448.1, 30.36, 9067.82, -4451.69, 28.16, 9084.62],
        [-4451.69, 28.16, 9084.62, -4448.1, 30.36, 9067.82, -4453.03, 28.16, 9067.2],
        [-4448.1, 30.36, 9067.82, -4448.18, 30.36, 9066.82, -4453.03, 28.16, 9067.2]
      ]
    }],
    outline: [[-4451.95, 9068.12], [-4450.77, 9083.55], [-4443.24, 9082.97], [-4444.43, 9067.54]],
    balconies: [
      { on: [[-4451.95, 9068.12], [-4450.77, 9083.55]], s0: 0.5, s1: 14.75, floors: [22.25, 25.25], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-4451.95, 9068.12], [-4450.77, 9083.55]], s: 7.74, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4448.6, 9072.99, 31.26]]
  },
  {
    // A house of 1967 at Hofweg 4 (Einfamilienhaus in the register, two storeys) under a saddle roof (ridge 21.8; batch 4
    // of 11/1720/924, 104 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): white render under a storey of larch, brown shutters and a timber balcony to the valley are guessed.
    id: 'w314190175', name: 'the house at Hofweg 4',
    exclude: [{ x: -4445, z: 9252.4, r: 3 }],
    floor: 11.73, storey: 2.65, base: 10.68, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 17.03, colour: C.larch },
    parts: [
      { ring: [[-4451.83, 9252.63], [-4447.23, 9249.88], [-4448.64, 9247.52], [-4444.69, 9245.15], [-4438.1, 9256.13], [-4442.56, 9258.8], [-4443.56, 9257.13], [-4447.54, 9259.77]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-4443.79, 20.17, 9246.65, -4447.75, 20.17, 9249.02, -4441.22, 21.83, 9250.94],
        [-4441.22, 21.83, 9250.94, -4447.75, 20.17, 9249.02, -4449.77, 21.83, 9256.07],
        [-4447.86, 19.89, 9261.19, -4449.77, 21.83, 9256.07, -4450.63, 21.83, 9256.58],
        [-4450.63, 21.83, 9256.58, -4449.77, 21.83, 9256.07, -4453.2, 20.17, 9252.29],
        [-4453.2, 20.17, 9252.29, -4449.77, 21.83, 9256.07, -4448.61, 20.17, 9249.54],
        [-4449.77, 21.83, 9256.07, -4447.75, 20.17, 9249.02, -4448.61, 20.17, 9249.54],
        [-4448.61, 20.17, 9249.54, -4447.75, 20.17, 9249.02, -4450.02, 18.97, 9247.18],
        [-4447.75, 20.17, 9249.02, -4443.79, 20.17, 9246.65, -4450.02, 18.97, 9247.18],
        [-4450.02, 18.97, 9247.18, -4443.79, 20.17, 9246.65, -4444.34, 18.97, 9243.78],
        [-4444.34, 18.97, 9243.78, -4443.79, 20.17, 9246.65, -4442.93, 20.17, 9246.13],
        [-4443.79, 20.17, 9246.65, -4441.22, 21.83, 9250.94, -4442.93, 20.17, 9246.13],
        [-4442.93, 20.17, 9246.13, -4441.22, 21.83, 9250.94, -4440.36, 21.83, 9250.42],
        [-4440.36, 21.83, 9250.42, -4441.22, 21.83, 9250.94, -4436.73, 19.28, 9256.47],
        [-4442.9, 19.28, 9260.17, -4436.73, 19.28, 9256.47, -4443.88, 19.96, 9258.54],
        [-4436.73, 19.28, 9256.47, -4441.22, 21.83, 9250.94, -4443.88, 19.96, 9258.54],
        [-4441.22, 21.83, 9250.94, -4449.77, 21.83, 9256.07, -4443.88, 19.96, 9258.54],
        [-4449.77, 21.83, 9256.07, -4447.86, 19.89, 9261.19, -4443.88, 19.96, 9258.54]
      ]
    }],
    outline: [[-4451.83, 9252.63], [-4447.23, 9249.88], [-4448.64, 9247.52], [-4444.69, 9245.15], [-4438.1, 9256.13], [-4442.56, 9258.8], [-4443.56, 9257.13], [-4447.54, 9259.77]],
    balconies: [
      { on: [[-4447.23, 9249.88], [-4451.83, 9252.63]], s0: 0.5, s1: 4.75, floors: [14.38, 17.03], depth: 1.3, rail: 'timber' },
      { on: [[-4451.83, 9252.63], [-4447.54, 9259.77]], s0: 0.5, s1: 7.75, floors: [14.38, 17.03], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-4438.1, 9256.13], [-4444.69, 9245.15]], s: 6.4, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4446.57, 9255.2, 22.73]]
  },
  {
    // A house at Hofweg 9 (two storeys in the register) under a saddle roof (ridge 26.4; batches 4 and 1 of 11/1720/925,
    // 148 m²), in a row with Hofweg 9a and 11. No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): a whitewashed ground floor under dark logs, green shutters and a carved balcony are guessed after
    // the Walser houses of Monstein (dark weathered logs over a whitewashed stone ground floor, small windows with green
    // or brown shutters, roofs of grey slabs).
    id: 'w1531580334', name: 'the house at Hofweg 9',
    exclude: [{ x: -4444.1, z: 9208.3, r: 3 }],
    floor: 12.74, storey: 2.91, base: 11.69, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 15.65, colour: C.logs },
    parts: [
      { ring: [[-4445.83, 9213.57], [-4445.98, 9213.04], [-4446.95, 9213.32], [-4449.36, 9203.58], [-4442.21, 9201.7], [-4439.39, 9211.77]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4450.27, 24.55, 9203.04, -4445.58, 26.45, 9202.59, -4445.78, 26.45, 9201.86],
        [-4445.78, 26.45, 9201.86, -4445.58, 26.45, 9202.59, -4441.68, 24.41, 9200.79],
        [-4438.8, 24.77, 9213.88, -4438.08, 24.41, 9213.67, -4439.39, 24.77, 9211.77],
        [-4438.08, 24.41, 9213.67, -4441.68, 24.41, 9200.79, -4439.39, 24.77, 9211.77],
        [-4441.68, 24.41, 9200.79, -4445.58, 26.45, 9202.59, -4439.39, 24.77, 9211.77],
        [-4439.39, 24.77, 9211.77, -4445.58, 26.45, 9202.59, -4442.75, 26.45, 9212.71],
        [-4442.75, 26.45, 9212.71, -4445.58, 26.45, 9202.59, -4445.83, 25.14, 9213.57],
        [-4445.58, 26.45, 9202.59, -4450.27, 24.55, 9203.04, -4445.83, 25.14, 9213.57],
        [-4450.27, 24.55, 9203.04, -4447.5, 24.41, 9214.25, -4445.83, 25.14, 9213.57],
        [-4445.97, 24.83, 9215.88, -4445.24, 25.14, 9215.68, -4446.5, 24.83, 9213.97],
        [-4445.24, 25.14, 9215.68, -4445.83, 25.14, 9213.57, -4446.5, 24.83, 9213.97],
        [-4445.83, 25.14, 9213.57, -4447.5, 24.41, 9214.25, -4446.5, 24.83, 9213.97]
      ]
    }],
    outline: [[-4445.83, 9213.57], [-4445.98, 9213.04], [-4446.95, 9213.32], [-4449.36, 9203.58], [-4442.21, 9201.7], [-4439.39, 9211.77]],
    balconies: [
      { on: [[-4449.36, 9203.58], [-4446.95, 9213.32]], s0: 0.5, s1: 9.5, floors: [15.65, 18.56, 21.47], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-4449.36, 9203.58], [-4446.95, 9213.32]], s: 5.02, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4445.59, 9205.9, 27.35]]
  },
  {
    // A house at Hofweg 9a (two storeys in the register) under a saddle roof (ridge 27.5; batch 7 of 11/1720/925, 82 m²),
    // between Hofweg 9 and 11. No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): a whitewashed ground floor under dark logs, brown shutters and a carved balcony are guessed after the
    // Walser houses of Monstein (dark weathered logs over a whitewashed stone ground floor, small windows with green or
    // brown shutters, roofs of grey slabs).
    id: 'w1531580335', name: 'the house at Hofweg 9a',
    exclude: [{ x: -4441.1, z: 9219.2, r: 3 }],
    floor: 13.17, storey: 3.07, base: 12.12, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 16.24, colour: C.logs },
    parts: [
      { ring: [[-4441.19, 9226.51], [-4441.44, 9226.57], [-4442.56, 9222.54], [-4443.26, 9222.77], [-4445.83, 9213.57], [-4439.39, 9211.77], [-4436.34, 9222.66]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4446.75, 25.48, 9213.05, -4443.08, 27.52, 9212.8, -4443.28, 27.52, 9212.08],
        [-4443.28, 27.52, 9212.08, -4443.08, 27.52, 9212.8, -4438.87, 25.48, 9210.85],
        [-4435.62, 25.48, 9222.46, -4438.87, 25.48, 9210.85, -4436.35, 25.81, 9222.66],
        [-4438.87, 25.48, 9210.85, -4443.08, 27.52, 9212.8, -4436.35, 25.81, 9222.66],
        [-4436.35, 25.81, 9222.66, -4443.08, 27.52, 9212.8, -4438.55, 26.83, 9223.27],
        [-4438.55, 26.83, 9223.27, -4443.08, 27.52, 9212.8, -4439.64, 27.52, 9225.12],
        [-4439.64, 27.52, 9225.12, -4443.08, 27.52, 9212.8, -4441.2, 26.83, 9224.02],
        [-4440.99, 26.45, 9227.23, -4441.2, 26.45, 9226.51, -4441.96, 25.89, 9227.5],
        [-4441.2, 26.45, 9226.51, -4441.84, 26.45, 9224.19, -4441.96, 25.89, 9227.5],
        [-4441.96, 25.89, 9227.5, -4441.84, 26.45, 9224.19, -4443.07, 25.89, 9223.5],
        [-4441.84, 26.45, 9224.19, -4441.2, 26.83, 9224.02, -4443.07, 25.89, 9223.5],
        [-4441.2, 26.83, 9224.02, -4443.08, 27.52, 9212.8, -4443.07, 25.89, 9223.5],
        [-4443.08, 27.52, 9212.8, -4446.75, 25.48, 9213.05, -4443.07, 25.89, 9223.5],
        [-4446.75, 25.48, 9213.05, -4443.77, 25.48, 9223.73, -4443.07, 25.89, 9223.5]
      ]
    }],
    outline: [[-4441.19, 9226.51], [-4441.44, 9226.57], [-4442.56, 9222.54], [-4443.26, 9222.77], [-4445.83, 9213.57], [-4439.39, 9211.77], [-4436.34, 9222.66]],
    balconies: [
      { on: [[-4445.83, 9213.57], [-4443.26, 9222.77]], s0: 0.5, s1: 9, floors: [16.24, 19.31, 22.38], depth: 1.1, rail: 'carved' },
      { on: [[-4442.56, 9222.54], [-4441.44, 9226.57]], s0: 0.5, s1: 3.5, floors: [16.24, 19.31, 22.38], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-4445.83, 9213.57], [-4443.26, 9222.77]], s: 4.78, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4442.87, 9216.89, 28.42]]
  },
  {
    // A stable of 2014 at Hofweg 6.1 under two roofs (ridge 22.9; batches 7 and 3 of 11/1720/924, 145 m²): one outline
    // under both, as the survey's walls do not close. No photograph shows it (Mapillary has no views here; no web search
    // for an unnamed building): a concrete foot under larch boards and a hay door are guessed.
    id: 'w314195093', name: 'the stable at Hofweg 6.1',
    exclude: [{ x: -4437.9, z: 9317, r: 3 }, { x: -4435.7, z: 9318.6, r: 3 }],
    floor: 11.63, storey: 3.08, base: 10.58, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 14.71, colour: C.larch },
    winUpTo: 14.71,
    parts: [
      { ring: [[-4443.73, 9313.29], [-4439.97, 9312.23], [-4432.86, 9311.24], [-4431.38, 9321.98], [-4438.93, 9323.02], [-4442.76, 9322.84]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-4439.76, 20.55, 9317.46, -4440.01, 20.11, 9315.27, -4440.4, 19.61, 9312.83],
        [-4440.35, 19.28, 9312.82, -4440.44, 19.27, 9312.33, -4440.4, 19.26, 9312.83],
        [-4440.44, 19.27, 9312.33, -4444.27, 18.12, 9312.86, -4440.4, 19.26, 9312.83],
        [-4440.4, 19.26, 9312.83, -4444.27, 18.12, 9312.86, -4439.76, 19.26, 9317.46],
        [-4439.71, 19.28, 9317.45, -4439.76, 19.26, 9317.46, -4439.03, 19.28, 9322.33],
        [-4438.96, 19.28, 9322.82, -4439.03, 19.28, 9322.33, -4443.21, 18, 9323.41],
        [-4439.03, 19.28, 9322.33, -4439.76, 19.26, 9317.46, -4443.21, 18, 9323.41],
        [-4439.76, 19.26, 9317.46, -4444.27, 18.12, 9312.86, -4443.21, 18, 9323.41],
        [-4439.71, 20.55, 9317.45, -4440.01, 20.11, 9315.27, -4439.76, 20.55, 9317.46],
        [-4440.01, 20.11, 9315.27, -4432.45, 20.11, 9314.22, -4440.4, 19.61, 9312.83],
        [-4440.54, 19.4, 9311.8, -4440.4, 19.61, 9312.83, -4432.43, 19.4, 9310.68],
        [-4440.4, 19.61, 9312.83, -4432.45, 20.11, 9314.22, -4432.43, 19.4, 9310.68],
        [-4432.43, 19.4, 9310.68, -4432.45, 20.11, 9314.22, -4431.65, 20.55, 9316.33],
        [-4432.45, 20.11, 9314.22, -4432.15, 20.55, 9316.4, -4431.65, 20.55, 9316.33],
        [-4440, 22.93, 9319, -4439.5, 22.93, 9318.93, -4440.57, 20.89, 9314.84],
        [-4440.57, 20.89, 9314.84, -4439.5, 22.93, 9318.93, -4432.02, 20.89, 9313.66],
        [-4439.5, 22.93, 9318.93, -4431.94, 22.93, 9317.89, -4432.02, 20.89, 9313.66],
        [-4432.02, 20.89, 9313.66, -4431.94, 22.93, 9317.89, -4431.45, 22.93, 9317.82],
        [-4431.45, 22.93, 9317.82, -4431.94, 22.93, 9317.89, -4430.81, 20.89, 9322.41],
        [-4431.94, 22.93, 9317.89, -4439.5, 22.93, 9318.93, -4430.81, 20.89, 9322.41],
        [-4430.81, 20.89, 9322.41, -4439.5, 22.93, 9318.93, -4439.36, 20.89, 9323.59],
        [-4439.5, 22.93, 9318.93, -4440, 22.93, 9319, -4439.36, 20.89, 9323.59]
      ]
    }],
    outline: [[-4443.73, 9313.29], [-4439.97, 9312.23], [-4432.86, 9311.24], [-4431.38, 9321.98], [-4438.93, 9323.02], [-4442.76, 9322.84]],
    doors: [
      { on: [[-4431.38, 9321.98], [-4432.45, 9314.22]], s: 3.92, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-4443.73, 9313.29], [-4442.76, 9322.84]], s: 4.8, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house at Hofweg 11 (two storeys in the register) under a saddle roof (ridge 28.9; batch 6 of 11/1720/925, 81 m²),
    // the end of the row. No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a
    // whitewashed ground floor under dark logs, green shutters and a carved balcony are guessed after the Walser houses of
    // Monstein (dark weathered logs over a whitewashed stone ground floor, small windows with green or brown shutters,
    // roofs of grey slabs).
    id: 'w314190173', name: 'the house at Hofweg 11',
    exclude: [{ x: -4435.2, z: 9225.8, r: 3 }],
    floor: 13.67, storey: 2.68, base: 12.62, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 16.35, colour: C.logs },
    parts: [
      { ring: [[-4441.84, 9224.19], [-4440.02, 9230.72], [-4428.54, 9227.51], [-4430.37, 9220.98]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4442.26, 27, 9223.27, -4443.07, 27, 9223.5, -4441.2, 27.46, 9224.02],
        [-4443.07, 27, 9223.5, -4441.96, 28.91, 9227.5, -4441.2, 27.46, 9224.02],
        [-4441.96, 28.91, 9227.5, -4440.99, 28.91, 9227.23, -4441.2, 27.46, 9224.02],
        [-4441.2, 27.46, 9224.02, -4440.99, 28.91, 9227.23, -4439.64, 28.14, 9225.12],
        [-4440.99, 28.91, 9227.23, -4429.52, 28.91, 9224.02, -4439.64, 28.14, 9225.12],
        [-4439.64, 28.14, 9225.12, -4429.52, 28.91, 9224.02, -4438.55, 27.46, 9223.27],
        [-4438.55, 27.46, 9223.27, -4429.52, 28.91, 9224.02, -4437.82, 27, 9222.03],
        [-4437.82, 27, 9222.03, -4429.52, 28.91, 9224.02, -4429.67, 27, 9219.75],
        [-4429.67, 27, 9219.75, -4429.52, 28.91, 9224.02, -4428.56, 28.91, 9223.75],
        [-4428.56, 28.91, 9223.75, -4429.52, 28.91, 9224.02, -4427.31, 27, 9228.21],
        [-4429.52, 28.91, 9224.02, -4440.99, 28.91, 9227.23, -4427.31, 27, 9228.21],
        [-4427.31, 27, 9228.21, -4440.99, 28.91, 9227.23, -4440.71, 27, 9231.95],
        [-4440.99, 28.91, 9227.23, -4441.96, 28.91, 9227.5, -4440.71, 27, 9231.95]
      ]
    }],
    outline: [[-4441.84, 9224.19], [-4440.02, 9230.72], [-4428.54, 9227.51], [-4430.37, 9220.98]],
    balconies: [
      { on: [[-4441.84, 9224.19], [-4440.02, 9230.72]], s0: 0.5, s1: 6.25, floors: [16.35, 19.03, 21.71, 24.39], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-4441.84, 9224.19], [-4440.02, 9230.72]], s: 3.39, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4437.03, 9227.05, 29.81]]
  },
  {
    // A big barn on the Hofweg with no entry in the register (ridge 27.6; batch 9 of 11/1720/924, 275 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and
    // hay doors are guessed after the barns of Monstein (dark boards over a rubble foot, a hay door).
    id: 'w314195091', name: 'the barn on the Hofweg',
    exclude: [{ x: -4428.4, z: 9346.6, r: 3 }],
    floor: 13.81, storey: 2.96, base: 12.76, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 16.77, colour: C.barn },
    winUpTo: 16.77,
    parts: [
      { ring: [[-4423.13, 9353.76], [-4423.97, 9349.92], [-4418.16, 9348.65], [-4420.77, 9336.73], [-4438.85, 9340.68], [-4435.41, 9356.44]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4429.34, 27.62, 9355.12, -4432.79, 27.62, 9339.36, -4435.98, 24.98, 9357.34],
        [-4435.98, 24.98, 9357.34, -4432.79, 27.62, 9339.36, -4439.74, 24.98, 9340.11],
        [-4439.74, 24.98, 9340.11, -4432.79, 27.62, 9339.36, -4432.95, 27.62, 9338.62],
        [-4432.95, 27.62, 9338.62, -4432.79, 27.62, 9339.36, -4420.2, 22.77, 9335.84],
        [-4417.27, 22.77, 9349.22, -4420.2, 22.77, 9335.84, -4423.07, 24.97, 9350.49],
        [-4420.2, 22.77, 9335.84, -4432.79, 27.62, 9339.36, -4423.07, 24.97, 9350.49],
        [-4432.79, 27.62, 9339.36, -4429.34, 27.62, 9355.12, -4423.07, 24.97, 9350.49],
        [-4423.07, 24.97, 9350.49, -4429.34, 27.62, 9355.12, -4422.24, 24.98, 9354.33],
        [-4422.24, 24.98, 9354.33, -4429.34, 27.62, 9355.12, -4429.18, 27.62, 9355.85],
        [-4429.34, 27.62, 9355.12, -4435.98, 24.98, 9357.34, -4429.18, 27.62, 9355.85]
      ]
    }],
    outline: [[-4423.13, 9353.76], [-4423.97, 9349.92], [-4418.16, 9348.65], [-4420.77, 9336.73], [-4438.85, 9340.68], [-4435.41, 9356.44]],
    doors: [
      { on: [[-4418.16, 9348.65], [-4420.77, 9336.73]], s: 6.1, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-4420.77, 9336.73], [-4438.85, 9340.68]], s: 9.25, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A shed (Remise in the register) at Unterdorf 7.1 (ridge 23.5; batch 5 of 11/1720/924, 162 m²). No photograph shows
    // it (Mapillary has no views here; no web search for an unnamed building): a concrete foot under larch boards and two
    // wide doors are guessed.
    id: 'w965237049', name: 'the Remise at Unterdorf 7.1',
    exclude: [{ x: -4425.2, z: 9276.1, r: 3 }],
    floor: 15.05, storey: 3.3, base: 14, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 18.35, colour: C.barn },
    winUpTo: 18.35,
    parts: [
      { ring: [[-4419.24, 9286.11], [-4423.96, 9264.56], [-4431.14, 9266.13], [-4426.41, 9287.69]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-4427.54, 23.47, 9264.58, -4427.38, 23.47, 9265.31, -4423.39, 21.94, 9263.67],
        [-4423.39, 21.94, 9263.67, -4427.38, 23.47, 9265.31, -4418.35, 21.94, 9286.69],
        [-4427.38, 23.47, 9265.31, -4422.66, 23.47, 9286.87, -4418.35, 21.94, 9286.69],
        [-4418.35, 21.94, 9286.69, -4422.66, 23.47, 9286.87, -4422.5, 23.47, 9287.6],
        [-4422.5, 23.47, 9287.6, -4422.66, 23.47, 9286.87, -4426.98, 21.94, 9288.58],
        [-4422.66, 23.47, 9286.87, -4427.38, 23.47, 9265.31, -4426.98, 21.94, 9288.58],
        [-4426.98, 21.94, 9288.58, -4427.38, 23.47, 9265.31, -4432.03, 21.94, 9265.56],
        [-4427.38, 23.47, 9265.31, -4427.54, 23.47, 9264.58, -4432.03, 21.94, 9265.56]
      ]
    }],
    outline: [[-4419.24, 9286.11], [-4423.96, 9264.56], [-4431.14, 9266.13], [-4426.41, 9287.69]],
    doors: [
      { on: [[-4431.14, 9266.13], [-4426.41, 9287.69]], s: 5.52, w: 3, colour: [0.2, 0.11, 0.055], garage: true },
      { on: [[-4431.14, 9266.13], [-4426.41, 9287.69]], s: 16.55, w: 3, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // A stable of 1900 at Oberer Hof 1.1 (Stall in the register; ridge 36.4; batch 1 of 11/1720/926, 144 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot and a stable door are guessed after the barns of Monstein (dark boards over a rubble foot, a hay door).
    id: 'w314190185', name: 'the stable at Oberer Hof 1.1',
    exclude: [{ x: -4424, z: 9048.6, r: 3 }],
    floor: 22.96, storey: 2.69, base: 21.91, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 25.65, colour: C.barn },
    winUpTo: 25.65,
    parts: [
      { ring: [[-4420.33, 9056.28], [-4416.97, 9044.01], [-4427.94, 9040.97], [-4431.18, 9053.16]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4419.64, 33.71, 9057.52, -4426.13, 36.39, 9054.61, -4426.41, 36.39, 9055.57],
        [-4426.41, 36.39, 9055.57, -4426.13, 36.39, 9054.61, -4432.39, 33.83, 9053.85],
        [-4426.13, 36.39, 9054.61, -4422.63, 36.39, 9042.45, -4432.39, 33.83, 9053.85],
        [-4432.39, 33.83, 9053.85, -4422.63, 36.39, 9042.45, -4428.65, 33.71, 9039.74],
        [-4428.65, 33.71, 9039.74, -4422.63, 36.39, 9042.45, -4422.35, 36.39, 9041.48],
        [-4422.35, 36.39, 9041.48, -4422.63, 36.39, 9042.44, -4415.76, 33.79, 9043.31],
        [-4422.63, 36.39, 9042.44, -4422.63, 36.39, 9042.45, -4415.76, 33.79, 9043.31],
        [-4422.63, 36.39, 9042.45, -4426.13, 36.39, 9054.61, -4415.76, 33.79, 9043.31],
        [-4426.13, 36.39, 9054.61, -4419.64, 33.71, 9057.52, -4415.76, 33.79, 9043.31],
        [-4419.64, 33.71, 9057.52, -4415.73, 33.78, 9043.31, -4415.76, 33.79, 9043.31]
      ]
    }],
    outline: [[-4420.33, 9056.28], [-4416.97, 9044.01], [-4427.94, 9040.97], [-4431.18, 9053.16]],
    doors: [
      { on: [[-4420.33, 9056.28], [-4416.97, 9044.01]], s: 6.36, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1858 at Hofweg 8.1 (ridge 25.5; batches 4 and 0 and 2 of 11/1720/923, 52 m²). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a hay door
    // are guessed after the barns of Monstein (dark boards over a rubble foot, a hay door).
    id: 'w314195095', name: 'the barn at Hofweg 8.1',
    exclude: [{ x: -4416.6, z: 9372.3, r: 3 }, { x: -4416.3, z: 9377.4, r: 3 }],
    floor: 15.8, storey: 2.67, base: 14.75, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 18.47, colour: C.barn },
    winUpTo: 18.47,
    parts: [
      { ring: [[-4419.37, 9376.56], [-4412.2, 9374.96], [-4413.75, 9368.05], [-4420.97, 9369.67]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4415.73, 25.53, 9376.52, -4415.89, 25.53, 9375.79, -4419.99, 24.08, 9377.47],
        [-4415.89, 25.53, 9375.79, -4417.44, 25.53, 9368.88, -4419.99, 24.08, 9377.47],
        [-4419.99, 24.08, 9377.47, -4417.44, 25.53, 9368.88, -4421.87, 24.08, 9369.1],
        [-4421.87, 24.08, 9369.1, -4417.44, 25.53, 9368.88, -4417.6, 25.53, 9368.14],
        [-4417.6, 25.53, 9368.14, -4417.44, 25.53, 9368.88, -4413.18, 23.91, 9367.16],
        [-4413.18, 23.91, 9367.16, -4417.44, 25.53, 9368.88, -4411.31, 23.91, 9375.53],
        [-4417.44, 25.53, 9368.88, -4415.89, 25.53, 9375.79, -4411.31, 23.91, 9375.53],
        [-4415.89, 25.53, 9375.79, -4415.73, 25.53, 9376.52, -4411.31, 23.91, 9375.53]
      ]
    }],
    outline: [[-4419.37, 9376.56], [-4412.2, 9374.96], [-4413.75, 9368.05], [-4420.97, 9369.67]],
    doors: [
      { on: [[-4413.75, 9368.05], [-4420.97, 9369.67]], s: 3.7, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house at Oberer Hof 1 (Einfamilienhaus in the register, two storeys) under a saddle roof with a lower wing (ridge
    // 40.0; batches 1 and 0 of 11/1720/927, 76 m²). No photograph shows it (Mapillary has no views here; no web search for
    // an unnamed building): a whitewashed ground floor under dark logs, green shutters and a carved balcony are guessed
    // after the Walser houses of Monstein (dark weathered logs over a whitewashed stone ground floor, small windows with
    // green or brown shutters, roofs of grey slabs).
    id: 'w314190186', name: 'the house at Oberer Hof 1',
    exclude: [{ x: -4403.8, z: 9015.8, r: 3 }, { x: -4405, z: 9020.8, r: 3 }],
    floor: 29.65, storey: 2.77, base: 28.6, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 32.42, colour: C.logs },
    parts: [
      { ring: [[-4406.61, 9017.83], [-4405.54, 9012.31], [-4401.14, 9013.17], [-4402.21, 9018.68]], roof: 0 },
      { ring: [[-4399.84, 9019.14], [-4400.85, 9024.35], [-4410.25, 9022.52], [-4409.24, 9017.32]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4404.17, 39.74, 9019.72, -4402.84, 39.74, 9012.84, -4405.62, 38.82, 9018.02],
        [-4406.86, 38.15, 9017.78, -4406.61, 38.29, 9017.83, -4405.74, 38.15, 9012.02],
        [-4406.61, 38.29, 9017.83, -4405.62, 38.82, 9018.02, -4405.74, 38.15, 9012.02],
        [-4405.62, 38.82, 9018.02, -4402.84, 39.74, 9012.84, -4405.74, 38.15, 9012.02],
        [-4405.74, 38.15, 9012.02, -4402.84, 39.74, 9012.84, -4402.79, 39.74, 9012.59],
        [-4402.79, 39.74, 9012.59, -4402.84, 39.74, 9012.84, -4400.84, 38.15, 9012.97],
        [-4401.96, 38.15, 9018.73, -4400.84, 38.15, 9012.97, -4402.21, 38.35, 9018.68],
        [-4402.21, 38.35, 9018.68, -4400.84, 38.15, 9012.97, -4402.78, 38.82, 9018.57],
        [-4400.84, 38.15, 9012.97, -4402.84, 39.74, 9012.84, -4402.78, 38.82, 9018.57],
        [-4402.84, 39.74, 9012.84, -4404.17, 39.74, 9019.72, -4402.78, 38.82, 9018.57]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-4411.43, 37.71, 9023.32, -4409.71, 40.02, 9019.74, -4410.69, 40.02, 9019.55],
        [-4410.69, 40.02, 9019.55, -4409.71, 40.02, 9019.74, -4410.03, 37.71, 9016.14],
        [-4406.42, 37.71, 9016.85, -4410.03, 37.71, 9016.14, -4406.46, 37.85, 9017.04],
        [-4410.03, 37.71, 9016.14, -4409.71, 40.02, 9019.74, -4406.46, 37.85, 9017.04],
        [-4406.46, 37.85, 9017.04, -4409.71, 40.02, 9019.74, -4405.62, 38.38, 9018.02],
        [-4405.62, 38.38, 9018.02, -4409.71, 40.02, 9019.74, -4404.17, 39.3, 9019.72],
        [-4409.71, 40.02, 9019.74, -4400.31, 40.02, 9021.57, -4404.17, 39.3, 9019.72],
        [-4404.17, 39.3, 9019.72, -4400.31, 40.02, 9021.57, -4402.78, 38.38, 9018.57],
        [-4402.78, 38.38, 9018.57, -4400.31, 40.02, 9021.57, -4402.07, 37.91, 9018],
        [-4402.02, 37.71, 9017.7, -4402.07, 37.91, 9018, -4398.67, 37.71, 9018.35],
        [-4402.07, 37.91, 9018, -4400.31, 40.02, 9021.57, -4398.67, 37.71, 9018.35],
        [-4398.67, 37.71, 9018.35, -4400.31, 40.02, 9021.57, -4399.33, 40.02, 9021.76],
        [-4399.33, 40.02, 9021.76, -4400.31, 40.02, 9021.57, -4400.06, 37.71, 9025.52],
        [-4400.31, 40.02, 9021.57, -4409.71, 40.02, 9019.74, -4400.06, 37.71, 9025.52],
        [-4409.71, 40.02, 9019.74, -4411.43, 37.71, 9023.32, -4400.06, 37.71, 9025.52]
      ]
    }],
    outline: [[-4409.24, 9017.32], [-4410.25, 9022.52], [-4400.85, 9024.35], [-4399.84, 9019.14], [-4402.21, 9018.68], [-4401.14, 9013.17], [-4405.54, 9012.31], [-4406.61, 9017.83]],
    balconies: [
      { on: [[-4405.54, 9012.31], [-4406.61, 9017.83]], s0: 0.5, s1: 5, floors: [32.42, 35.19], depth: 1.1, rail: 'carved' },
      { on: [[-4409.24, 9017.32], [-4410.25, 9022.52]], s0: 0.5, s1: 4.75, floors: [32.42, 35.19], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-4410.25, 9022.52], [-4400.85, 9024.35]], s: 4.79, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4406.89, 9021.21, 40.92]]
  },
  {
    // A house of 1999 at Unterdorf 5 (Mehrfamilienhaus in the register, three storeys) under a saddle roof with a
    // flat-roofed annex on the north (its own batch, which no OpenStreetMap building holds; ridge 33.0; batches 6 and 2 of
    // 11/1720/924, 177 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // white render under a storey of larch, brown shutters and timber balconies to the valley are guessed.
    id: 'w314190168', name: 'the house at Unterdorf 5',
    exclude: [{ x: -4400.8, z: 9285.6, r: 3 }, { x: -4399.6, z: 9279.1, r: 3 }],
    floor: 19.43, storey: 2.82, base: 18.38, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 27.89, colour: C.larch },
    parts: [
      { ring: [[-4403.41, 9287.64], [-4406.1, 9286.11], [-4406.42, 9283.97], [-4395.3, 9283.59], [-4395.18, 9287.37]], top: 26.83 },
      { ring: [[-4407.07, 9283.99], [-4407.39, 9274.71], [-4394.71, 9274.28], [-4392.17, 9276.77], [-4391.94, 9283.47]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-4408.23, 32.96, 9279.38, -4407.23, 32.96, 9279.35, -4408.42, 30.85, 9273.75],
        [-4408.42, 30.85, 9273.75, -4407.23, 32.96, 9279.35, -4394.31, 30.85, 9273.27],
        [-4407.23, 32.96, 9279.35, -4392.1, 32.96, 9278.83, -4394.31, 30.85, 9273.27],
        [-4394.31, 30.85, 9273.27, -4392.1, 32.96, 9278.83, -4391.18, 32.04, 9276.34],
        [-4391.18, 32.04, 9276.34, -4392.1, 32.96, 9278.83, -4391.1, 32.96, 9278.8],
        [-4391.1, 32.96, 9278.8, -4392.1, 32.96, 9278.83, -4390.91, 30.67, 9284.44],
        [-4390.91, 30.67, 9284.44, -4392.1, 32.96, 9278.83, -4408.03, 30.67, 9285.02],
        [-4392.1, 32.96, 9278.83, -4407.23, 32.96, 9279.35, -4408.03, 30.67, 9285.02],
        [-4407.23, 32.96, 9279.35, -4408.23, 32.96, 9279.38, -4408.03, 30.67, 9285.02]
      ]
    }],
    outline: [[-4391.94, 9283.47], [-4392.17, 9276.77], [-4394.71, 9274.28], [-4407.39, 9274.71], [-4407.07, 9283.99], [-4406.42, 9283.97], [-4406.1, 9286.11], [-4403.41, 9287.64], [-4395.18, 9287.37], [-4395.3, 9283.59]],
    balconies: [
      { on: [[-4407.39, 9274.71], [-4407.07, 9283.99]], s0: 0.5, s1: 8.75, floors: [22.25, 25.07, 27.89], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-4407.39, 9274.71], [-4407.07, 9283.99]], s: 4.64, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4402.2, 9280.08, 33.86]]
  },
  {
    // A small shed west of the stable at Oberer Hof 1.1 that OpenStreetMap does not have (ridge 30.0; batch 3 of
    // 11/1720/926, 15 m²), a streamed batch between the round's houses. No photograph shows it (Mapillary has no views
    // here; no web search for an unnamed building): dark boards over a rubble foot and a door are guessed after the barns
    // of Monstein (dark boards over a rubble foot, a hay door).
    id: null, name: 'the shed west of the Oberer Hof',
    exclude: [{ x: -4443.3, z: 9045.6, r: 3 }],
    floor: 23.1, storey: 2.8, base: 22.05, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 25.9, colour: C.barn },
    winUpTo: 25.9,
    parts: [
      { ring: [[-4440.88, 9047.18], [-4440.84, 9044.13], [-4445.85, 9044.07], [-4445.88, 9047.12]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4440.86, 29.97, 9045.74, -4445.87, 29.97, 9045.68, -4446.14, 28.91, 9047.36],
        [-4446.14, 28.91, 9047.36, -4445.87, 29.97, 9045.68, -4446.12, 29.97, 9045.68],
        [-4446.12, 29.97, 9045.68, -4445.87, 29.97, 9045.68, -4446.09, 28.91, 9043.81],
        [-4445.87, 29.97, 9045.68, -4440.86, 29.97, 9045.74, -4446.09, 28.91, 9043.81],
        [-4446.09, 28.91, 9043.81, -4440.86, 29.97, 9045.74, -4440.59, 28.91, 9043.88],
        [-4440.59, 28.91, 9043.88, -4440.86, 29.97, 9045.74, -4440.61, 29.97, 9045.75],
        [-4440.61, 29.97, 9045.75, -4440.86, 29.97, 9045.74, -4440.63, 28.91, 9047.43],
        [-4440.86, 29.97, 9045.74, -4446.14, 28.91, 9047.36, -4440.63, 28.91, 9047.43]
      ]
    }],
    outline: [[-4440.88, 9047.18], [-4440.84, 9044.13], [-4445.85, 9044.07], [-4445.88, 9047.12]],
    doors: [
      { on: [[-4445.85, 9044.07], [-4445.88, 9047.12]], s: 1.53, w: 2.15, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  }
];
lowerHouses('schmelzboden', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

/**
 * The buildings the survey has under today's ground (the terrain model runs over them): their batches taken out, their
 * OpenStreetMap footprints given no walls (js/landmarks.js), nothing drawn
 */
export const BURIED = [
  { id: 'w1531360682', name: 'the slab at Schmelzboden (no entry in the register)', exclude: [{ x: -5137.9, z: 9240.5, r: 3 }] },
  { id: 'w965237054', name: 'the slab at Landwasserstrasse 55a', exclude: [{ x: -4394.1, z: 8245.5, r: 3 }] },
  { id: 'w1531580337', name: 'the garage under the meadow at Hofweg 1', exclude: [{ x: -4447.1, z: 9065, r: 3 }] }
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
  gasthaus: [-5152, -223.4, 9342, -5128, -216, 9318],
  museum: [-5122, -217.8, 9292, -5127, -217, 9311],
  alpNova: [-6885, 436, 8250, -6925, 455, 8205],
  hofweg: [-4505, 25, 9235, -4445, 18, 9220],
  schuetzenhaus: [-4630, -194.9, 8560, -4655, -193, 8535]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
