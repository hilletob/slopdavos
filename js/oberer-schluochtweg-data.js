// The houses, farms and barns of the upper village of Wiesen between the Riedweg and the Oberer Schluochtweg
// (js/oberer-schluochtweg.js), grouped by street from west to east: the farmhouses and chalets of the Riedweg high above the
// village; the farmhouses, stables and houses of flats of the Aussergasse; the farmhouse and houses of the Unterer Riedweg;
// the houses along the Hauptstrasse with the Hotel Bellevue and the old post office; and the chalets and houses of today along
// the Oberer Schluochtweg below it: the round's buildings (wb-a … wb-zp) by hand in one module, with the garages, the stable,
// the barn and the woodshed in no list that stood as generic boxes among them. Each its surveyed volumes, its roofs and its
// look.
// Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
// Photographs: Mapillary has no street view of any of these buildings. Web searches (one each, for the named houses): the Hotel
// Bellevue's own photographs (sure: the tall flat-roofed block with its name over the narrow east front, the entrance wing, the
// long white front over the valley), taken for its look; for the Haus Ronisguet, the Casa Ducan (the Hotel Ducan in Monstein)
// and the old post office only other houses. The rest is built in the style of its street: Walser farmhouses (a whitewashed
// ground floor under dark logs), chalets with a timber top storey, houses of today in white render and larch, barns and stables
// of dark or grey boards on rubble feet, garages with grey doors; each one's note says what is guessed.
import { lowerHouses } from './house-heights.js';
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

// the nominal storey the walls' material draws its window grid on (a house's own storey scales it)
export const STOREY = 2.9;
// a window (nominal m over its storey's foot), its half width; the bays' spacing along a wall (scaled by a house's `bay`)
export const WIN = { lo: 0.9, hi: 2.2, half: 0.58 };
export const BAY = 2.7;
// the quarter's atlas: the Hotel Bellevue's name over its east front
export const ATLAS_SIZE = [512, 128];
export const ATLAS = { bellevue: [0, 0, 512, 128] };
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
    // A farmhouse at Riedweg 21 (three storeys in the register) under a saddle roof (ridge −68.2; batch 8 of 11/1694/913,
    // 87 m²) with a narrow, higher wing up the slope on its west under a roof of its own (batch 3, 13 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): a whitewashed ground floor under dark
    // logs, small windows with green shutters and a carved balcony are guessed after the farmhouses and chalets along the
    // Riedweg above Wiesen (about 1475–1485 m).
    id: 'w317338753', name: 'the farmhouse at Riedweg 21',
    exclude: [{ x: -8852.2, z: 10596.6, r: 3 }, { x: -8860.8, z: 10595.4, r: 3 }],
    floor: -84, storey: 2.66, base: -85.05, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -81.34, colour: C.logs },
    parts: [
      { ring: [[-8853.22, 10603.1], [-8858.76, 10595.57], [-8851.17, 10590.07], [-8845.66, 10597.57]], roof: 0 },
      { ring: [[-8857.92, 10594.96], [-8859.37, 10592.94], [-8863.22, 10595.7], [-8861.67, 10597.86], [-8858.66, 10595.7]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8848.54, -68.23, 10600.6, -8848.98, -68.23, 10600, -8853.39, -70.66, 10604.15],
        [-8848.98, -68.23, 10600, -8854.5, -68.23, 10592.48, -8853.39, -70.66, 10604.15],
        [-8853.39, -70.66, 10604.15, -8854.5, -68.23, 10592.48, -8859.81, -70.66, 10595.41],
        [-8859.81, -70.66, 10595.41, -8854.5, -68.23, 10592.48, -8854.94, -68.23, 10591.88],
        [-8854.94, -68.23, 10591.88, -8854.5, -68.23, 10592.48, -8851.01, -69.92, 10589.02],
        [-8854.5, -68.23, 10592.48, -8848.98, -68.23, 10600, -8851.01, -69.92, 10589.02],
        [-8851.01, -69.92, 10589.02, -8848.98, -68.23, 10600, -8844.62, -69.92, 10597.73],
        [-8848.98, -68.23, 10600, -8848.54, -68.23, 10600.6, -8844.62, -69.92, 10597.73]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8861.85, -62.44, 10598.92, -8858.21, -62.44, 10596.31, -8861.84, -62.43, 10598.9],
        [-8861.84, -62.43, 10598.9, -8861.93, -61.99, 10597.49, -8862.54, -61.99, 10597.93],
        [-8862.54, -61.99, 10597.93, -8861.93, -61.99, 10597.49, -8864.26, -62.8, 10595.53],
        [-8861.93, -61.99, 10597.49, -8858.08, -61.99, 10594.73, -8864.26, -62.8, 10595.53],
        [-8864.26, -62.8, 10595.53, -8858.08, -61.99, 10594.73, -8859.2, -62.8, 10591.89],
        [-8859.2, -62.8, 10591.89, -8858.08, -61.99, 10594.73, -8857.48, -61.99, 10594.29],
        [-8857.48, -61.99, 10594.29, -8858.08, -61.99, 10594.73, -8857.31, -62.1, 10594.52],
        [-8857.31, -62.1, 10594.52, -8858.08, -61.99, 10594.73, -8857.92, -62.1, 10594.96],
        [-8857.92, -62.1, 10594.96, -8858.08, -61.99, 10594.73, -8858.76, -62.1, 10595.57],
        [-8858.08, -61.99, 10594.73, -8861.93, -61.99, 10597.49, -8858.76, -62.1, 10595.57],
        [-8858.76, -62.1, 10595.57, -8861.93, -61.99, 10597.49, -8858.66, -62.16, 10595.7],
        [-8858.66, -62.16, 10595.7, -8861.93, -61.99, 10597.49, -8858.21, -62.44, 10596.31],
        [-8861.93, -61.99, 10597.49, -8861.84, -62.43, 10598.9, -8858.21, -62.44, 10596.31]
      ]
    }],
    outline: [[-8845.66, 10597.57], [-8851.17, 10590.07], [-8857.92, 10594.96], [-8859.37, 10592.94], [-8863.22, 10595.7], [-8861.67, 10597.86], [-8858.66, 10595.7], [-8853.22, 10603.1]],
    balconies: [
      { on: [[-8853.22, 10603.1], [-8845.66, 10597.57]], s0: 0.5, s1: 7, floors: [-81.34], depth: 1.1, rail: 'carved' },
      { on: [[-8853.22, 10603.1], [-8845.66, 10597.57]], s0: 0.5, s1: 8.75, floors: [-78.68, -76.02, -73.36], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8853.22, 10603.1], [-8845.66, 10597.57]], s: 4.68, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8860.24, 10597.39, -61.09]]
  },
  {
    // A house with a workroom of 1987 at Riedweg 19 (Wohnhaus mit Arbeitsraum, two storeys; Riedweg 19.1 in the register
    // with it) under a saddle roof (ridge −71.2; batch 1 of 11/1694/913, 86 m²). No photograph shows it (Mapillary has no
    // views here; no web search for an unnamed building): off-white render under larch boards, brown shutters and timber
    // balconies are guessed after the chalets of the 1980s in the farmhouses and chalets along the Riedweg above Wiesen
    // (about 1475–1485 m).
    id: 'w1531561367', name: 'the house at Riedweg 19',
    exclude: [{ x: -8842.4, z: 10600.7, r: 3 }],
    floor: -83.97, storey: 2.65, base: -85.02, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -76.02, colour: C.larch },
    parts: [
      { ring: [[-8848.99, 10600.01], [-8843.79, 10607.24], [-8836.28, 10601.84], [-8841.75, 10594.24], [-8845.91, 10597.23]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8848.99, -73.07, 10600.01, -8839.75, -71.21, 10604.34, -8845.66, -71.53, 10597.57],
        [-8839.75, -71.21, 10604.34, -8845.22, -71.21, 10596.73, -8845.66, -71.53, 10597.57],
        [-8845.66, -71.53, 10597.57, -8845.22, -71.21, 10596.73, -8845.91, -71.53, 10597.23],
        [-8846.35, -71.53, 10596.63, -8845.91, -71.53, 10597.23, -8845.65, -71.21, 10596.13],
        [-8845.91, -71.53, 10597.23, -8845.22, -71.21, 10596.73, -8845.65, -71.21, 10596.13],
        [-8845.65, -71.21, 10596.13, -8845.22, -71.21, 10596.73, -8841.58, -72.98, 10593.19],
        [-8841.58, -72.98, 10593.19, -8845.22, -71.21, 10596.73, -8835.23, -72.98, 10602.01],
        [-8845.22, -71.21, 10596.73, -8839.75, -71.21, 10604.34, -8835.23, -72.98, 10602.01],
        [-8835.23, -72.98, 10602.01, -8839.75, -71.21, 10604.34, -8839.31, -71.21, 10604.95],
        [-8839.31, -71.21, 10604.95, -8839.75, -71.21, 10604.34, -8843.96, -73.35, 10608.29],
        [-8839.75, -71.21, 10604.34, -8848.99, -73.07, 10600.01, -8843.96, -73.35, 10608.29],
        [-8848.99, -73.07, 10600.01, -8849.6, -73.35, 10600.45, -8843.96, -73.35, 10608.29]
      ]
    }],
    outline: [[-8848.99, 10600.01], [-8843.79, 10607.24], [-8836.28, 10601.84], [-8841.75, 10594.24], [-8845.91, 10597.23]],
    balconies: [
      { on: [[-8848.99, 10600.01], [-8843.79, 10607.24]], s0: 0.5, s1: 8.25, floors: [-81.32, -78.67, -76.02], depth: 1.3, rail: 'timber' },
      { on: [[-8843.79, 10607.24], [-8836.28, 10601.84]], s0: 0.5, s1: 8.5, floors: [-81.32, -78.67, -76.02], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8843.79, 10607.24], [-8836.28, 10601.84]], s: 4.62, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8844.16, 10599.74, -70.31]]
  },
  {
    // A farmhouse at Riedweg 25 (three storeys) under a saddle roof (ridge −63.1; batch 20 of 11/1694/913, 78 m²) with a
    // higher wing up the slope on its west (batch 19, 20 m²). No photograph shows it (Mapillary has no views here; no web
    // search for an unnamed building): a whitewashed ground floor under dark logs, small windows with brown shutters and a
    // carved balcony are guessed after the farmhouses and chalets along the Riedweg above Wiesen (about 1475–1485 m).
    id: 'w317338751', name: 'the farmhouse at Riedweg 25',
    exclude: [{ x: -8828.7, z: 10575.9, r: 3 }, { x: -8836.6, z: 10574.1, r: 3 }],
    floor: -79.65, storey: 2.85, base: -80.7, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -76.8, colour: C.logs },
    parts: [
      { ring: [[-8834.75, 10574.85], [-8828.32, 10569.72], [-8822.8, 10576.63], [-8829.66, 10582.12], [-8834.59, 10575.95]], roof: 0 },
      { ring: [[-8833.07, 10573.51], [-8835.07, 10571.01], [-8839.7, 10574.71], [-8837.68, 10577.24], [-8835.44, 10575.28], [-8834.79, 10576.1], [-8834.59, 10575.95]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8835.44, -65.12, 10575.28, -8836.01, -65.42, 10575.78, -8834.79, -65.12, 10576.1],
        [-8836.01, -65.42, 10575.78, -8829.82, -65.42, 10583.52, -8834.79, -65.12, 10576.1],
        [-8834.79, -65.12, 10576.1, -8829.82, -65.42, 10583.52, -8834.59, -65.02, 10575.95],
        [-8834.59, -65.02, 10575.95, -8829.82, -65.42, 10583.52, -8834.34, -64.88, 10575.74],
        [-8834.34, -64.88, 10575.74, -8829.82, -65.42, 10583.52, -8834.15, -64.79, 10575.6],
        [-8832, -63.06, 10571.38, -8835.37, -64.79, 10574.07, -8831.38, -63.06, 10572.16],
        [-8835.37, -64.79, 10574.07, -8834.75, -64.79, 10574.85, -8831.38, -63.06, 10572.16],
        [-8834.75, -64.79, 10574.85, -8834.15, -64.79, 10575.6, -8831.38, -63.06, 10572.16],
        [-8831.38, -63.06, 10572.16, -8834.15, -64.79, 10575.6, -8825.85, -63.06, 10579.07],
        [-8834.15, -64.79, 10575.6, -8829.82, -65.42, 10583.52, -8825.85, -63.06, 10579.07],
        [-8829.82, -65.42, 10583.52, -8825.23, -63.06, 10579.85, -8825.85, -63.06, 10579.07],
        [-8832, -63.06, 10571.38, -8831.38, -63.06, 10572.16, -8828.16, -64.75, 10568.31],
        [-8828.16, -64.75, 10568.31, -8831.38, -63.06, 10572.16, -8821.39, -64.75, 10576.79],
        [-8831.38, -63.06, 10572.16, -8825.85, -63.06, 10579.07, -8821.39, -64.75, 10576.79],
        [-8825.85, -63.06, 10579.07, -8825.23, -63.06, 10579.85, -8821.39, -64.75, 10576.79],
        [-8831.37, -63.06, 10572.16, -8828.32, -64.41, 10569.72, -8831.38, -63.06, 10572.16]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8836.75, -60.18, 10572.35, -8836.94, -60.28, 10572.5, -8835.37, -60.18, 10574.07],
        [-8835.37, -60.18, 10574.07, -8836.94, -60.28, 10572.5, -8835.81, -60.7, 10575.61],
        [-8835.81, -60.7, 10575.61, -8836.94, -60.28, 10572.5, -8840.75, -61.84, 10574.59],
        [-8840.75, -61.84, 10574.59, -8836.94, -60.28, 10572.5, -8837.21, -60.18, 10571.76],
        [-8836.94, -60.28, 10572.5, -8836.75, -60.18, 10572.35, -8837.21, -60.18, 10571.76],
        [-8837.21, -60.18, 10571.76, -8836.75, -60.18, 10572.35, -8834.95, -61.03, 10569.95],
        [-8832.48, -61.03, 10573.04, -8834.95, -61.03, 10569.95, -8833.07, -60.81, 10573.51],
        [-8834.95, -61.03, 10569.95, -8836.75, -60.18, 10572.35, -8833.07, -60.81, 10573.51],
        [-8836.75, -60.18, 10572.35, -8835.37, -60.18, 10574.07, -8833.07, -60.81, 10573.51],
        [-8833.07, -60.81, 10573.51, -8835.37, -60.18, 10574.07, -8834.75, -60.18, 10574.85],
        [-8835.37, -60.18, 10574.07, -8835.81, -60.7, 10575.61, -8834.75, -60.18, 10574.85],
        [-8834.15, -60.18, 10575.6, -8834.75, -60.18, 10574.85, -8834.34, -60.27, 10575.74],
        [-8834.34, -60.27, 10575.74, -8834.75, -60.18, 10574.85, -8834.59, -60.4, 10575.95],
        [-8834.75, -60.18, 10574.85, -8835.81, -60.7, 10575.61, -8834.59, -60.4, 10575.95],
        [-8834.13, -60.4, 10576.53, -8834.59, -60.4, 10575.95, -8834.9, -60.8, 10577.16],
        [-8834.9, -60.8, 10577.16, -8834.59, -60.4, 10575.95, -8835.54, -60.8, 10576.36],
        [-8834.59, -60.4, 10575.95, -8835.81, -60.7, 10575.61, -8835.54, -60.8, 10576.36],
        [-8835.81, -60.7, 10575.61, -8840.75, -61.84, 10574.59, -8835.54, -60.8, 10576.36],
        [-8835.54, -60.8, 10576.36, -8840.75, -61.84, 10574.59, -8837.77, -61.84, 10578.32]
      ]
    }],
    outline: [[-8834.59, 10575.95], [-8829.66, 10582.12], [-8822.8, 10576.63], [-8828.32, 10569.72], [-8833.07, 10573.51], [-8835.07, 10571.01], [-8839.7, 10574.71], [-8837.68, 10577.24], [-8835.44, 10575.28], [-8834.79, 10576.1]],
    balconies: [
      { on: [[-8829.66, 10582.12], [-8822.8, 10576.63]], s0: 0.5, s1: 8.25, floors: [-76.8, -73.95, -71.1, -68.25], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8829.66, 10582.12], [-8822.8, 10576.63]], s: 4.39, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8836.84, 10573.66, -59.28]]
  },
  {
    // A one-family house of 1991 at Riedweg 23 (three storeys; Riedweg 23.1 in the register with it) under a saddle roof
    // (ridge −69.5; batch 4 of 11/1694/913, 86 m²) with a flat-roofed garage under a terrace on its south-west (batch 0,
    // 71 m², which OpenStreetMap does not draw). No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): cream render under larch boards, brown shutters, timber balconies and the garage's door are
    // guessed after the chalets of the 1990s in the farmhouses and chalets along the Riedweg above Wiesen (about 1475–1485
    // m).
    id: 'w1531561368', name: 'the house at Riedweg 23',
    exclude: [{ x: -8819.3, z: 10579.7, r: 3 }, { x: -8824.4, z: 10587, r: 3 }],
    floor: -83.21, storey: 2.84, base: -84.26, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -74.69, colour: C.larch },
    parts: [
      { ring: [[-8825.97, 10579.17], [-8820.26, 10586.31], [-8813.05, 10580.4], [-8818.88, 10573.17], [-8822.96, 10576.43]], roof: 0 },
      { ring: [[-8824.26, 10581.31], [-8831.71, 10587.25], [-8827.21, 10592.89], [-8817.25, 10584.81], [-8817.71, 10584.22], [-8820.26, 10586.31]], top: -77.84, railing: [0.13, 0.068, 0.036] }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8822.03, -69.53, 10575.68, -8816.2, -69.53, 10582.99, -8812, -71.42, 10580.51],
        [-8812, -71.42, 10580.51, -8816.2, -69.53, 10582.99, -8815.73, -69.53, 10583.57],
        [-8815.73, -69.53, 10583.57, -8816.2, -69.53, 10582.99, -8820.38, -71.74, 10587.37],
        [-8826.55, -71.74, 10579.63, -8820.38, -71.74, 10587.37, -8825.97, -71.47, 10579.17],
        [-8825.97, -71.47, 10579.17, -8820.38, -71.74, 10587.37, -8825.85, -71.41, 10579.07],
        [-8820.38, -71.74, 10587.37, -8816.2, -69.53, 10582.99, -8825.85, -71.41, 10579.07],
        [-8825.85, -71.41, 10579.07, -8816.2, -69.53, 10582.99, -8822.8, -69.97, 10576.63],
        [-8816.2, -69.53, 10582.99, -8822.03, -69.53, 10575.68, -8822.8, -69.97, 10576.63],
        [-8822.8, -69.97, 10576.63, -8822.03, -69.53, 10575.68, -8822.96, -69.97, 10576.43],
        [-8823.42, -69.97, 10575.84, -8822.96, -69.97, 10576.43, -8822.49, -69.53, 10575.1],
        [-8822.96, -69.97, 10576.43, -8822.03, -69.53, 10575.68, -8822.49, -69.53, 10575.1],
        [-8822.49, -69.53, 10575.1, -8822.03, -69.53, 10575.68, -8818.77, -71.4, 10572.12],
        [-8822.03, -69.53, 10575.68, -8812, -71.42, 10580.51, -8818.77, -71.4, 10572.12]
      ]
    }],
    outline: [[-8825.97, 10579.17], [-8824.26, 10581.31], [-8831.71, 10587.25], [-8827.21, 10592.89], [-8817.25, 10584.81], [-8817.71, 10584.22], [-8813.05, 10580.4], [-8818.88, 10573.17], [-8822.96, 10576.43]],
    balconies: [
      { on: [[-8820.26, 10586.31], [-8813.05, 10580.4]], s0: 3.5, s1: 8.75, floors: [-80.37], depth: 1.3, rail: 'timber' },
      { on: [[-8820.26, 10586.31], [-8813.05, 10580.4]], s0: 0.5, s1: 8.75, floors: [-77.53, -74.69], depth: 1.3, rail: 'timber' },
      { on: [[-8827.21, 10592.89], [-8817.25, 10584.81]], s0: 0.5, s1: 12.25, floors: [-80.37], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8827.21, 10592.89], [-8817.25, 10584.81]], s: 6.41, w: 1.1, colour: [0.22, 0.11, 0.05] },
      { on: [[-8827.21, 10592.89], [-8817.25, 10584.81]], s: 3.21, w: 2.6, colour: [0.34, 0.35, 0.36], garage: true }
    ],
    chimneys: [[-8817.39, 10580.04, -68.63]]
  },
  {
    // A house of flats of 1968 at Riedweg 20 (three storeys) under a saddle roof (ridge −76.5; batch 18 of 11/1694/913,
    // 104 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): white render
    // under larch boards, brown shutters and timber balconies are guessed after the houses of the 1960s in the farmhouses
    // and chalets along the Riedweg above Wiesen (about 1475–1485 m).
    id: 'w317338754', name: 'the house of flats at Riedweg 20',
    exclude: [{ x: -8815.9, z: 10606.5, r: 3 }],
    floor: -89.12, storey: 3.3, base: -90.17, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -82.52, colour: C.larch },
    parts: [
      { ring: [[-8809.59, 10608.45], [-8814.42, 10602.35], [-8813.28, 10601.27], [-8815.4, 10598.59], [-8821.72, 10603.59], [-8819.7, 10606.24], [-8822.09, 10608.12], [-8817.09, 10614.44]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8820.47, -76.48, 10601.33, -8819.85, -76.48, 10602.11, -8815.24, -79.25, 10597.19],
        [-8811.93, -79.25, 10601.37, -8815.24, -79.25, 10597.19, -8813.07, -78.6, 10602.44],
        [-8815.24, -79.25, 10597.19, -8819.85, -76.48, 10602.11, -8813.07, -78.6, 10602.44],
        [-8819.85, -76.48, 10602.11, -8812.8, -76.48, 10611.02, -8813.07, -78.6, 10602.44],
        [-8813.07, -78.6, 10602.44, -8812.8, -76.48, 10611.02, -8808.19, -78.6, 10608.61],
        [-8808.19, -78.6, 10608.61, -8812.8, -76.48, 10611.02, -8812.18, -76.48, 10611.8],
        [-8812.18, -76.48, 10611.8, -8812.8, -76.48, 10611.02, -8817.25, -78.8, 10615.85],
        [-8823.49, -78.8, 10607.96, -8817.25, -78.8, 10615.85, -8821.09, -77.71, 10606.07],
        [-8817.25, -78.8, 10615.85, -8812.8, -76.48, 10611.02, -8821.09, -77.71, 10606.07],
        [-8812.8, -76.48, 10611.02, -8819.85, -76.48, 10602.11, -8821.09, -77.71, 10606.07],
        [-8821.09, -77.71, 10606.07, -8819.85, -76.48, 10602.11, -8823.11, -77.69, 10603.42],
        [-8819.85, -76.48, 10602.11, -8820.47, -76.48, 10601.33, -8823.11, -77.69, 10603.42]
      ]
    }],
    outline: [[-8809.59, 10608.45], [-8814.42, 10602.35], [-8813.28, 10601.27], [-8815.4, 10598.59], [-8821.72, 10603.59], [-8819.7, 10606.24], [-8822.09, 10608.12], [-8817.09, 10614.44]],
    balconies: [
      { on: [[-8817.09, 10614.44], [-8809.59, 10608.45]], s0: 0.5, s1: 9, floors: [-85.82, -82.52], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8819.7, 10606.24], [-8822.09, 10608.12]], s: 1.52, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8818.27, 10605.55, -75.58]]
  },
  {
    // A one-family house of 1982 at Riedweg 29 (two storeys) under a saddle roof (ridge −64.5; batch 5 of 11/1694/913, 79
    // m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): off-white render
    // under a storey of honey logs, green shutters and timber balconies are guessed after the chalets of the 1980s in the
    // farmhouses and chalets along the Riedweg above Wiesen (about 1475–1485 m).
    id: 'w1531561369', name: 'the house at Riedweg 29',
    exclude: [{ x: -8805.9, z: 10557.4, r: 3 }],
    floor: -78.45, storey: 2.92, base: -79.5, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -69.69, colour: C.honeyLogs },
    parts: [
      { ring: [[-8806.42, 10563.69], [-8812.23, 10557.08], [-8805.51, 10551.18], [-8799.7, 10557.8]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8808.39, -64.45, 10553.71, -8802.58, -64.45, 10560.33, -8798.29, -66.33, 10557.89],
        [-8798.29, -66.33, 10557.89, -8802.58, -64.45, 10560.33, -8801.92, -64.45, 10561.08],
        [-8801.92, -64.45, 10561.08, -8802.58, -64.45, 10560.33, -8806.51, -66.77, 10565.1],
        [-8802.58, -64.45, 10560.33, -8808.39, -64.45, 10553.71, -8806.51, -66.77, 10565.1],
        [-8806.51, -66.77, 10565.1, -8808.39, -64.45, 10553.71, -8813.64, -66.77, 10556.98],
        [-8813.64, -66.77, 10556.98, -8808.39, -64.45, 10553.71, -8809.05, -64.45, 10552.96],
        [-8809.05, -64.45, 10552.96, -8808.39, -64.45, 10553.71, -8805.42, -66.33, 10549.77],
        [-8808.39, -64.45, 10553.71, -8798.29, -66.33, 10557.89, -8805.42, -66.33, 10549.77]
      ]
    }],
    outline: [[-8806.42, 10563.69], [-8812.23, 10557.08], [-8805.51, 10551.18], [-8799.7, 10557.8]],
    balconies: [
      { on: [[-8806.42, 10563.69], [-8799.7, 10557.8]], s0: 0.5, s1: 8.25, floors: [-75.53, -72.61, -69.69], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8806.42, 10563.69], [-8799.7, 10557.8]], s: 4.47, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8803.74, 10557.64, -63.55]]
  },
  {
    // A one-family house of 1982 at Riedweg 27 (two storeys; Riedweg 27.1 in the register with it) under a saddle roof
    // (ridge −70.8; batch 13 of 11/1694/913, 84 m²). No photograph shows it (Mapillary has no views here; no web search
    // for an unnamed building): cream render under larch boards, brown shutters and timber balconies are guessed after the
    // chalets of the 1980s in the farmhouses and chalets along the Riedweg above Wiesen (about 1475–1485 m).
    id: 'w317338750', name: 'the house at Riedweg 27',
    exclude: [{ x: -8796.5, z: 10560.6, r: 3 }],
    floor: -82.33, storey: 2.81, base: -83.38, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -76.71, colour: C.larch },
    parts: [
      { ring: [[-8803, 10560.7], [-8797.58, 10566.87], [-8790.6, 10560.74], [-8795.83, 10554.78], [-8799.3, 10557.6]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8798.9, -70.76, 10557.49, -8793.67, -70.76, 10563.44, -8789.18, -73.01, 10560.83],
        [-8789.18, -73.01, 10560.83, -8793.67, -70.76, 10563.44, -8793.01, -70.76, 10564.19],
        [-8793.01, -70.76, 10564.19, -8793.67, -70.76, 10563.44, -8797.67, -74.08, 10568.28],
        [-8803.75, -74.08, 10561.36, -8797.67, -74.08, 10568.28, -8803, -73.54, 10560.7],
        [-8797.67, -74.08, 10568.28, -8793.67, -70.76, 10563.44, -8803, -73.54, 10560.7],
        [-8803, -73.54, 10560.7, -8793.67, -70.76, 10563.44, -8799.7, -71.19, 10557.8],
        [-8793.67, -70.76, 10563.44, -8798.9, -70.76, 10557.49, -8799.7, -71.19, 10557.8],
        [-8799.7, -71.19, 10557.8, -8798.9, -70.76, 10557.49, -8802.44, -71.19, 10554.68],
        [-8803.1, -71.19, 10553.93, -8802.44, -71.19, 10554.68, -8802.49, -70.76, 10553.4],
        [-8802.44, -71.19, 10554.68, -8798.9, -70.76, 10557.49, -8802.49, -70.76, 10553.4],
        [-8802.35, -70.85, 10553.27, -8802.49, -70.76, 10553.4, -8799.42, -70.85, 10556.61],
        [-8802.49, -70.76, 10553.4, -8798.9, -70.76, 10557.49, -8799.42, -70.85, 10556.61],
        [-8799.42, -70.85, 10556.61, -8798.9, -70.76, 10557.49, -8795.73, -73.01, 10553.37],
        [-8798.9, -70.76, 10557.49, -8789.18, -73.01, 10560.83, -8795.73, -73.01, 10553.37]
      ]
    }],
    outline: [[-8803, 10560.7], [-8797.58, 10566.87], [-8790.6, 10560.74], [-8795.83, 10554.78], [-8799.3, 10557.6]],
    balconies: [
      { on: [[-8797.58, 10566.87], [-8790.6, 10560.74]], s0: 0.5, s1: 8.75, floors: [-79.52, -76.71], depth: 1.3, rail: 'timber' },
      { on: [[-8797.58, 10566.87], [-8790.6, 10560.74]], s0: 4, s1: 6.5, floors: [-73.9], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8797.58, 10566.87], [-8790.6, 10560.74]], s: 4.64, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8795.65, 10559.82, -69.86]]
  },
  {
    // The Haus Ronisguet at Riedweg 31 (two storeys) under a saddle roof (ridge −68.5; batch 0 of 11/1694/914, 125 m²). No
    // photograph shows it (Mapillary has no views here; the web search for its name found other houses): a whitewashed
    // ground floor under dark logs, small windows with green shutters and a carved balcony are guessed after the
    // farmhouses and chalets along the Riedweg above Wiesen (about 1475–1485 m).
    id: 'w317338749', name: 'the Haus Ronisguet at Riedweg 31',
    exclude: [{ x: -8783.1, z: 10543.6, r: 3 }],
    floor: -81.64, storey: 2.76, base: -82.69, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -78.88, colour: C.logs },
    parts: [
      { ring: [[-8776.79, 10544.02], [-8777.68, 10542.97], [-8774.97, 10540.76], [-8779.53, 10535.39], [-8791.33, 10545.4], [-8785.92, 10551.77]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8775.38, -71.76, 10544.14, -8780.93, -68.53, 10547.53, -8780.28, -68.53, 10548.29],
        [-8780.28, -68.53, 10548.29, -8780.93, -68.53, 10547.53, -8786.04, -72.41, 10553.18],
        [-8786.04, -72.41, 10553.18, -8780.93, -68.53, 10547.53, -8792.74, -72.41, 10545.28],
        [-8780.93, -68.53, 10547.53, -8786.33, -68.53, 10541.16, -8792.74, -72.41, 10545.28],
        [-8792.74, -72.41, 10545.28, -8786.33, -68.53, 10541.16, -8786.98, -68.53, 10540.4],
        [-8786.98, -68.53, 10540.4, -8786.33, -68.53, 10541.16, -8779.41, -73.51, 10533.98],
        [-8773.55, -73.51, 10540.89, -8779.41, -73.51, 10533.98, -8776.26, -71.76, 10543.1],
        [-8779.41, -73.51, 10533.98, -8786.33, -68.53, 10541.16, -8776.26, -71.76, 10543.1],
        [-8786.33, -68.53, 10541.16, -8780.93, -68.53, 10547.53, -8776.26, -71.76, 10543.1],
        [-8780.93, -68.53, 10547.53, -8775.38, -71.76, 10544.14, -8776.26, -71.76, 10543.1]
      ]
    }],
    outline: [[-8776.79, 10544.02], [-8777.68, 10542.97], [-8774.97, 10540.76], [-8779.53, 10535.39], [-8791.33, 10545.4], [-8785.92, 10551.77]],
    balconies: [
      { on: [[-8785.92, 10551.77], [-8776.79, 10544.02]], s0: 0.5, s1: 11.25, floors: [-78.88, -76.12], depth: 1.1, rail: 'carved' },
      { on: [[-8785.92, 10551.77], [-8776.79, 10544.02]], s0: 2, s1: 11.25, floors: [-73.36], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8785.92, 10551.77], [-8776.79, 10544.02]], s: 5.99, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8781.94, 10544.95, -67.63]]
  },
  {
    // A one-family house built in 2017 at Riedweg 33 (three storeys) under a saddle roof (ridge −68.4; batch 1 of
    // 11/1694/914, 74 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // white render under a top storey of larch boards, dark frames and glass balconies are guessed after the houses of
    // today in the farmhouses and chalets along the Riedweg above Wiesen (about 1475–1485 m).
    id: 'w1071415632', name: 'the house at Riedweg 33',
    exclude: [{ x: -8755, z: 10507.3, r: 3 }],
    floor: -78.5, storey: 2.75, base: -79.55, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -73, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-8755.19, 10513.49], [-8748.94, 10506.31], [-8754.78, 10501.22], [-8761.04, 10508.41]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8758.82, -68.41, 10511.67, -8758.16, -68.41, 10510.91, -8762.45, -70.25, 10508.5],
        [-8762.45, -70.25, 10508.5, -8758.16, -68.41, 10510.91, -8754.88, -70.25, 10499.81],
        [-8758.16, -68.41, 10510.91, -8751.91, -68.41, 10503.73, -8754.88, -70.25, 10499.81],
        [-8754.88, -70.25, 10499.81, -8751.91, -68.41, 10503.73, -8751.25, -68.41, 10502.97],
        [-8751.25, -68.41, 10502.97, -8751.91, -68.41, 10503.73, -8747.53, -70.25, 10506.21],
        [-8751.91, -68.41, 10503.73, -8758.16, -68.41, 10510.91, -8747.53, -70.25, 10506.21],
        [-8747.53, -70.25, 10506.21, -8758.16, -68.41, 10510.91, -8755.1, -70.25, 10514.91],
        [-8758.16, -68.41, 10510.91, -8758.82, -68.41, 10511.67, -8755.1, -70.25, 10514.91]
      ]
    }],
    outline: [[-8755.19, 10513.49], [-8748.94, 10506.31], [-8754.78, 10501.22], [-8761.04, 10508.41]],
    balconies: [
      { on: [[-8755.19, 10513.49], [-8748.94, 10506.31]], s0: 0.5, s1: 9, floors: [-75.75, -73], depth: 1.7, rail: 'glass' }
    ],
    doors: [
      { on: [[-8755.19, 10513.49], [-8748.94, 10506.31]], s: 4.76, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A house of flats of 1994 at Aussergasse 10 (three storeys) under two saddle roofs (ridges −97.3 and −102.0; batches
    // 20 and 3 of 11/1695/913, 171 m² together). No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): white render under larch boards, brown shutters and timber balconies are guessed after the houses
    // of the 1990s in the farmhouses, barns and houses of the Aussergasse in Wiesen (about 1435–1450 m).
    id: 'w314824308', name: 'the house of flats at Aussergasse 10',
    exclude: [{ x: -8718.8, z: 10596.5, r: 3 }, { x: -8713.6, z: 10600.6, r: 3 }],
    floor: -116, storey: 2.67, base: -117.05, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -107.99, colour: C.larch },
    parts: [
      { ring: [[-8718.53, 10590.09], [-8724.41, 10599.68], [-8719.13, 10602.91], [-8713.26, 10593.31]], roof: 0 },
      { ring: [[-8713.26, 10593.31], [-8710.98, 10594.71], [-8711.86, 10596.14], [-8706.37, 10599.49], [-8712.41, 10608.93], [-8716.98, 10606], [-8716.65, 10605.48], [-8718.77, 10603.99], [-8718.34, 10603.4], [-8719.13, 10602.91]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8715.6, -97.3, 10599.06, -8716.46, -97.3, 10598.54, -8718.8, -99.81, 10604.29],
        [-8716.46, -97.3, 10598.54, -8721.73, -97.3, 10595.32, -8718.8, -99.81, 10604.29],
        [-8718.8, -99.81, 10604.29, -8721.73, -97.3, 10595.32, -8725.79, -99.81, 10600.02],
        [-8725.79, -99.81, 10600.02, -8721.73, -97.3, 10595.32, -8722.59, -97.3, 10594.8],
        [-8722.59, -97.3, 10594.8, -8721.73, -97.3, 10595.32, -8718.86, -100.33, 10588.72],
        [-8721.73, -97.3, 10595.32, -8716.46, -97.3, 10598.54, -8718.86, -100.33, 10588.72],
        [-8718.86, -100.33, 10588.72, -8716.46, -97.3, 10598.54, -8711.89, -100.33, 10592.98],
        [-8716.46, -97.3, 10598.54, -8715.6, -97.3, 10599.06, -8711.89, -100.33, 10592.98]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8704.97, -104.16, 10599.17, -8708.62, -102.04, 10603.01, -8707.78, -102.04, 10603.55],
        [-8707.78, -102.04, 10603.55, -8708.62, -102.04, 10603.01, -8712.1, -105.36, 10610.31],
        [-8718.37, -105.36, 10606.3, -8712.1, -105.36, 10610.31, -8718.01, -105.08, 10605.74],
        [-8712.1, -105.36, 10610.31, -8708.62, -102.04, 10603.01, -8718.01, -105.08, 10605.74],
        [-8720.18, -105.04, 10604.22, -8718.01, -105.08, 10605.74, -8719.79, -104.76, 10603.68],
        [-8722.25, -104.79, 10602.18, -8719.79, -104.76, 10603.68, -8721.71, -104.37, 10601.34],
        [-8721.71, -104.37, 10601.34, -8719.79, -104.76, 10603.68, -8719.13, -104.35, 10602.91],
        [-8719.79, -104.76, 10603.68, -8718.01, -105.08, 10605.74, -8719.13, -104.35, 10602.91],
        [-8718.01, -105.08, 10605.74, -8708.62, -102.04, 10603.01, -8719.13, -104.35, 10602.91],
        [-8719.13, -104.35, 10602.91, -8708.62, -102.04, 10603.01, -8716.22, -102.04, 10598.15],
        [-8715.64, -104.33, 10591.86, -8713.26, -104.36, 10593.31, -8715.1, -104.74, 10591.01],
        [-8715.1, -104.74, 10591.01, -8713.26, -104.36, 10593.31, -8709.61, -104.79, 10594.37],
        [-8709.61, -104.79, 10594.37, -8713.26, -104.36, 10593.31, -8710.48, -104.11, 10595.81],
        [-8713.26, -104.36, 10593.31, -8716.22, -102.04, 10598.15, -8710.48, -104.11, 10595.81],
        [-8716.22, -102.04, 10598.15, -8708.62, -102.04, 10603.01, -8710.48, -104.11, 10595.81],
        [-8708.62, -102.04, 10603.01, -8704.97, -104.16, 10599.17, -8710.48, -104.11, 10595.81]
      ]
    }],
    outline: [[-8718.34, 10603.4], [-8718.77, 10603.99], [-8716.65, 10605.48], [-8716.98, 10606], [-8712.41, 10608.93], [-8706.37, 10599.49], [-8711.86, 10596.14], [-8710.98, 10594.71], [-8718.53, 10590.09], [-8724.41, 10599.68]],
    balconies: [
      { on: [[-8712.41, 10608.93], [-8706.37, 10599.49]], s0: 0.5, s1: 10.5, floors: [-113.33, -110.66, -107.99], depth: 1.3, rail: 'timber' },
      { on: [[-8712.41, 10608.93], [-8706.37, 10599.49]], s0: 5.25, s1: 9, floors: [-105.32], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8712.41, 10608.93], [-8706.37, 10599.49]], s: 5.6, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8710.25, 10600.9, -101.14]]
  },
  {
    // The garage of 2000 at Aussergasse 8.1 below the house of flats at Aussergasse 8, its flat roof a terrace (−112.0;
    // batch 36 of 11/1695/913, 103 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): white render, two grey doors to the lane and the terrace's railing are guessed.
    id: 'w1332834531', name: 'the garage at Aussergasse 8.1',
    exclude: [{ x: -8700.4, z: 10589.4, r: 3 }],
    floor: -116.92, storey: 2.65, base: -117.97, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -114.27,
    parts: [
      { ring: [[-8699.98, 10581.51], [-8707.61, 10593.62], [-8701.58, 10597.42], [-8693.32, 10584.33], [-8694.31, 10583.7], [-8694.94, 10584.69]], top: -111.97, railing: [0.13, 0.068, 0.036] }
    ],
    roofs: [],
    outline: [[-8699.98, 10581.51], [-8707.61, 10593.62], [-8701.58, 10597.42], [-8693.32, 10584.33], [-8694.31, 10583.7], [-8694.94, 10584.69]],
    doors: [
      { on: [[-8701.58, 10597.42], [-8693.32, 10584.33]], s: 3.87, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-8701.58, 10597.42], [-8693.32, 10584.33]], s: 11.61, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A house of flats built in 2000 at Aussergasse 8 (three storeys) under two saddle roofs (ridges −95.9 and −101.7;
    // batches 29 and 34 of 11/1695/913, 189 m² together). No photograph shows it (Mapillary has no views here; no web
    // search for an unnamed building): off-white render under a top storey of larch boards, dark frames and glass
    // balconies are guessed after the houses of today in the farmhouses, barns and houses of the Aussergasse in Wiesen
    // (about 1435–1450 m).
    id: 'w314824306', name: 'the house of flats at Aussergasse 8',
    exclude: [{ x: -8697, z: 10577.3, r: 3 }, { x: -8703.5, z: 10573.8, r: 3 }],
    floor: -117.36, storey: 3.24, base: -118.41, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -107.64, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-8699.08, 10569.97], [-8689.47, 10576.05], [-8694.94, 10584.69], [-8702.82, 10579.71]], roof: 0 },
      { ring: [[-8703.36, 10580.58], [-8709.65, 10576.69], [-8703.73, 10567.13], [-8697.44, 10571.02]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8690.73, -101.7, 10580.85, -8692, -101.7, 10580.05, -8694.47, -104.68, 10586.76],
        [-8706.38, -104.49, 10578.71, -8706.61, -104.68, 10579.08, -8703.36, -104.48, 10580.58],
        [-8706.61, -104.68, 10579.08, -8694.47, -104.68, 10586.76, -8703.36, -104.48, 10580.58],
        [-8703.36, -104.48, 10580.58, -8694.47, -104.68, 10586.76, -8702.82, -104.04, 10579.71],
        [-8694.47, -104.68, 10586.76, -8692, -101.7, 10580.05, -8702.82, -104.04, 10579.71],
        [-8702.82, -104.04, 10579.71, -8692, -101.7, 10580.05, -8699.93, -101.7, 10575.04],
        [-8699.93, -101.7, 10575.04, -8692, -101.7, 10580.05, -8697.44, -103.71, 10571.02],
        [-8700.37, -103.69, 10569.21, -8699.1, -103.7, 10570, -8699.54, -104.35, 10567.9],
        [-8699.1, -103.7, 10570, -8697.44, -103.71, 10571.02, -8699.54, -104.35, 10567.9],
        [-8699.54, -104.35, 10567.9, -8697.44, -103.71, 10571.02, -8687.4, -104.35, 10575.58],
        [-8697.44, -103.71, 10571.02, -8692, -101.7, 10580.05, -8687.4, -104.35, 10575.58],
        [-8692, -101.7, 10580.05, -8690.73, -101.7, 10580.85, -8687.4, -104.35, 10575.58]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8708.12, -95.89, 10571.37, -8706.84, -95.89, 10572.16, -8704.22, -98.77, 10565.07],
        [-8704.22, -98.77, 10565.07, -8706.84, -95.89, 10572.16, -8695.38, -98.77, 10570.54],
        [-8706.84, -95.89, 10572.16, -8700.56, -95.9, 10576.05, -8695.38, -98.77, 10570.54],
        [-8695.38, -98.77, 10570.54, -8700.56, -95.9, 10576.05, -8699.28, -95.9, 10576.84],
        [-8699.28, -95.9, 10576.84, -8700.56, -95.9, 10576.05, -8702.87, -98.55, 10582.65],
        [-8702.87, -98.55, 10582.65, -8700.56, -95.9, 10576.05, -8711.71, -98.55, 10577.18],
        [-8700.56, -95.9, 10576.05, -8706.84, -95.89, 10572.16, -8711.71, -98.55, 10577.18],
        [-8706.84, -95.89, 10572.16, -8708.12, -95.89, 10571.37, -8711.71, -98.55, 10577.18]
      ]
    }],
    outline: [[-8702.82, 10579.71], [-8694.94, 10584.69], [-8689.47, 10576.05], [-8699.08, 10569.97], [-8699.09, 10570], [-8703.73, 10567.13], [-8709.65, 10576.69], [-8703.36, 10580.58]],
    balconies: [
      { on: [[-8694.94, 10584.69], [-8689.47, 10576.05]], s0: 0.5, s1: 9.5, floors: [-114.12, -110.88, -107.64], depth: 1.7, rail: 'glass' }
    ],
    doors: [
      { on: [[-8694.94, 10584.69], [-8689.47, 10576.05]], s: 5.11, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A farmhouse at Aussergasse 3 (three storeys) under a saddle roof (ridge −111.2; batch 26 of 11/1695/913, 82 m²), its
    // stable at Aussergasse 3a against its east end. No photograph shows it (Mapillary has no views here; no web search
    // for an unnamed building): a whitewashed ground floor under dark logs, small windows with green shutters and a carved
    // balcony are guessed after the farmhouses, barns and houses of the Aussergasse in Wiesen (about 1435–1450 m).
    id: 'w1531561365', name: 'the farmhouse at Aussergasse 3',
    exclude: [{ x: -8685.7, z: 10592.2, r: 3 }],
    floor: -124.13, storey: 2.77, base: -125.18, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -121.36, colour: C.logs },
    parts: [
      { ring: [[-8684.82, 10598.64], [-8691.89, 10593.86], [-8686.6, 10585.91], [-8679.52, 10590.4]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8691.52, -112.55, 10593.3, -8688.49, -111.18, 10596.16, -8683.47, -111.25, 10588.05],
        [-8683.47, -111.25, 10588.05, -8688.49, -111.18, 10596.16, -8683.29, -111.18, 10588.17],
        [-8683.29, -111.18, 10588.17, -8688.49, -111.18, 10596.16, -8683.09, -111.25, 10588.29],
        [-8683.09, -111.25, 10588.29, -8688.49, -111.18, 10596.16, -8684.5, -112.63, 10598.15],
        [-8684.67, -112.8, 10599.34, -8684.5, -112.63, 10598.15, -8688.76, -111.18, 10596.57],
        [-8684.5, -112.63, 10598.15, -8688.49, -111.18, 10596.16, -8688.76, -111.18, 10596.57],
        [-8688.49, -111.18, 10596.16, -8691.52, -112.55, 10593.3, -8688.76, -111.18, 10596.57],
        [-8688.76, -111.18, 10596.57, -8691.52, -112.55, 10593.3, -8692.58, -112.72, 10593.99],
        [-8692.58, -112.72, 10593.99, -8691.52, -112.55, 10593.3, -8686.74, -112.87, 10585.22],
        [-8691.52, -112.55, 10593.3, -8683.47, -111.25, 10588.05, -8686.74, -112.87, 10585.22],
        [-8686.74, -112.87, 10585.22, -8683.47, -111.25, 10588.05, -8683.01, -111.18, 10587.75],
        [-8683.47, -111.25, 10588.05, -8683.29, -111.18, 10588.17, -8683.01, -111.18, 10587.75],
        [-8683.29, -111.18, 10588.17, -8683.09, -111.25, 10588.29, -8683.01, -111.18, 10587.75],
        [-8683.01, -111.18, 10587.75, -8683.09, -111.25, 10588.29, -8678.82, -112.87, 10590.24],
        [-8683.09, -111.25, 10588.29, -8684.5, -112.63, 10598.15, -8678.82, -112.87, 10590.24],
        [-8684.5, -112.63, 10598.15, -8684.67, -112.8, 10599.34, -8678.82, -112.87, 10590.24]
      ]
    }],
    steps: [
      [-8683, -112.06, 10588.34, -8683.28, -112.18, 10588.17, -8683.09, -111.25, 10588.29],
      [-8683.09, -111.25, 10588.29, -8683.28, -112.18, 10588.17, -8683.28, -111.18, 10588.17],
      [-8683.28, -111.18, 10588.17, -8683.28, -112.18, 10588.17, -8683.47, -111.25, 10588.05],
      [-8683.28, -112.18, 10588.17, -8685.84, -113.32, 10586.43, -8683.47, -111.25, 10588.05],
      [-8683.47, -111.25, 10588.05, -8685.84, -113.32, 10586.43, -8686.6, -112.68, 10585.91],
      [-8679.52, -113.5, 10590.4, -8683, -112.06, 10588.34, -8679.52, -112.69, 10590.4],
      [-8683, -112.06, 10588.34, -8683.09, -111.25, 10588.29, -8679.52, -112.69, 10590.4]
    ],
    outline: [[-8684.82, 10598.64], [-8691.89, 10593.86], [-8686.6, 10585.91], [-8679.52, 10590.4]],
    balconies: [
      { on: [[-8684.82, 10598.64], [-8679.52, 10590.4]], s0: 4, s1: 9.25, floors: [-121.36], depth: 1.1, rail: 'carved' },
      { on: [[-8684.82, 10598.64], [-8679.52, 10590.4]], s0: 0.5, s1: 9.25, floors: [-118.59, -115.82], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8686.6, 10585.91], [-8691.89, 10593.86]], s: 4.77, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8685.99, 10593.97, -110.28]]
  },
  {
    // A stable of 1900 at Aussergasse 3a (three storeys in the register) against the farmhouse at Aussergasse 3, under a
    // saddle roof (ridge −112.1; batch 11 of 11/1695/913, 78 m²). No photograph shows it (Mapillary has no views here; no
    // web search for an unnamed building): dark boards over a rubble foot and a hay door are guessed after the farmhouses,
    // barns and houses of the Aussergasse in Wiesen (about 1435–1450 m).
    id: 'w314824309', name: 'the stable at Aussergasse 3a',
    exclude: [{ x: -8680, z: 10585.7, r: 3 }],
    floor: -124.04, storey: 3.17, base: -125.09, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -120.87, colour: C.barn },
    winUpTo: -120.87,
    parts: [
      { ring: [[-8678.36, 10591.99], [-8674.48, 10586.62], [-8676.06, 10585.48], [-8674.73, 10583.71], [-8680.74, 10579.37], [-8685.84, 10586.43]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8683, -112.06, 10588.34, -8677.97, -112.06, 10581.37, -8683.28, -112.18, 10588.17],
        [-8683.28, -112.18, 10588.17, -8677.97, -112.06, 10581.37, -8685.84, -113.32, 10586.43],
        [-8686.25, -113.5, 10586.15, -8685.84, -113.32, 10586.43, -8680.85, -113.5, 10578.68],
        [-8685.84, -113.32, 10586.43, -8677.97, -112.06, 10581.37, -8680.85, -113.5, 10578.68],
        [-8680.85, -113.5, 10578.68, -8677.97, -112.06, 10581.37, -8677.68, -112.06, 10580.97],
        [-8677.68, -112.06, 10580.97, -8677.97, -112.06, 10581.37, -8674.03, -113.67, 10583.61],
        [-8674.03, -113.67, 10583.61, -8677.97, -112.06, 10581.37, -8675.36, -113.65, 10585.37],
        [-8677.97, -112.06, 10581.37, -8683, -112.06, 10588.34, -8675.36, -113.65, 10585.37],
        [-8683, -112.06, 10588.34, -8679.52, -113.5, 10590.4, -8675.36, -113.65, 10585.37],
        [-8675.36, -113.65, 10585.37, -8679.52, -113.5, 10590.4, -8673.78, -114.35, 10586.51],
        [-8673.78, -114.35, 10586.51, -8679.52, -113.5, 10590.4, -8678.24, -114.35, 10592.69],
        [-8679.52, -113.5, 10590.4, -8679.85, -113.51, 10590.91, -8678.24, -114.35, 10592.69],
        [-8679.85, -113.51, 10590.91, -8680.12, -113.52, 10591.33, -8678.24, -114.35, 10592.69]
      ]
    }],
    outline: [[-8678.36, 10591.99], [-8674.48, 10586.62], [-8676.06, 10585.48], [-8674.73, 10583.71], [-8680.74, 10579.37], [-8685.84, 10586.43]],
    doors: [
      { on: [[-8680.74, 10579.37], [-8685.84, 10586.43]], s: 4.35, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-8685.84, 10586.43], [-8678.36, 10591.99]], s: 4.66, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable of 1900 at Aussergasse 6.2 (Aussergasse 6.1 and 6.3 in the register with it) under a saddle roof (ridge
    // −109.6; batch 17 of 11/1695/913, 95 m²) with a small porch on its south-east (batches 1 and 13). No photograph shows
    // it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a hay
    // door are guessed after the farmhouses, barns and houses of the Aussergasse in Wiesen (about 1435–1450 m).
    id: 'w314824307', name: 'the stable at Aussergasse 6.2',
    exclude: [{ x: -8677.5, z: 10569.5, r: 3 }, { x: -8675, z: 10563, r: 3 }],
    floor: -119.1, storey: 3.3, base: -120.15, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -115.8, colour: C.barn },
    winUpTo: -115.8,
    parts: [
      { ring: [[-8686.02, 10571.73], [-8677.56, 10565.16], [-8676.85, 10566.12], [-8671.94, 10562.46], [-8669.13, 10566.7], [-8674.28, 10569.66], [-8673.78, 10570.34], [-8682.37, 10576.61], [-8684.22, 10574.26]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8674.28, -111.75, 10569.66, -8673.98, -111.89, 10570.06, -8673.84, -111.76, 10569.4],
        [-8673.98, -111.89, 10570.06, -8668.41, -112.11, 10566.87, -8673.84, -111.76, 10569.4],
        [-8668.41, -112.11, 10566.87, -8671.82, -110.35, 10561.74, -8673.84, -111.76, 10569.4],
        [-8673.84, -111.76, 10569.4, -8671.82, -110.35, 10561.74, -8676.45, -110.49, 10565.82],
        [-8671.82, -110.35, 10561.74, -8676.75, -110.35, 10565.42, -8676.45, -110.49, 10565.82],
        [-8681.48, -110.88, 10575.96, -8684.22, -109.89, 10574.26, -8682.47, -111.08, 10577.3],
        [-8682.47, -111.08, 10577.3, -8684.22, -109.89, 10574.26, -8684.62, -109.9, 10574.56],
        [-8684.62, -109.9, 10574.56, -8684.22, -109.89, 10574.26, -8686.7, -110.93, 10571.62],
        [-8684.22, -109.89, 10574.26, -8685.18, -110.76, 10571.08, -8686.7, -110.93, 10571.62],
        [-8686.7, -110.93, 10571.62, -8685.18, -110.76, 10571.08, -8677.46, -110.86, 10564.45],
        [-8677.46, -110.86, 10564.45, -8685.18, -110.76, 10571.08, -8676.45, -110.3, 10565.82],
        [-8676.45, -110.3, 10565.82, -8685.18, -110.76, 10571.08, -8675.23, -109.61, 10567.5],
        [-8685.18, -110.76, 10571.08, -8684.22, -109.89, 10574.26, -8675.23, -109.61, 10567.5],
        [-8684.22, -109.89, 10574.26, -8681.48, -110.88, 10575.96, -8675.23, -109.61, 10567.5],
        [-8675.23, -109.61, 10567.5, -8681.48, -110.88, 10575.96, -8673.84, -110.56, 10569.4],
        [-8673.84, -110.56, 10569.4, -8681.48, -110.88, 10575.96, -8673.08, -111.08, 10570.45],
        [-8681.48, -110.88, 10575.96, -8682.47, -111.08, 10577.3, -8673.08, -111.08, 10570.45]
      ]
    }],
    steps: [
      [-8675.23, -109.61, 10567.5, -8673.84, -110.56, 10569.4, -8673.84, -111.76, 10569.41],
      [-8676.45, -110.3, 10565.82, -8675.23, -109.61, 10567.5, -8676.45, -110.49, 10565.82],
      [-8675.23, -109.61, 10567.5, -8673.84, -111.76, 10569.41, -8676.45, -110.49, 10565.82]
    ],
    outline: [[-8686.02, 10571.73], [-8677.56, 10565.16], [-8676.85, 10566.12], [-8671.94, 10562.46], [-8669.13, 10566.7], [-8674.28, 10569.66], [-8673.78, 10570.34], [-8682.37, 10576.61], [-8684.22, 10574.26]],
    doors: [
      { on: [[-8682.37, 10576.61], [-8673.78, 10570.34]], s: 5.32, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-8677.56, 10565.16], [-8686.02, 10571.73]], s: 5.36, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A farmhouse at Aussergasse 1 (two storeys) under two saddle roofs (ridges −109.0 and −109.2; batches 27 and 14 of
    // 11/1695/913, 145 m² together: the house and its former barn). No photograph shows it (Mapillary has no views here;
    // no web search for an unnamed building): a whitewashed ground floor under dark logs, small windows with brown
    // shutters and a carved balcony are guessed after the farmhouses, barns and houses of the Aussergasse in Wiesen (about
    // 1435–1450 m).
    id: 'w314824310', name: 'the farmhouse at Aussergasse 1',
    exclude: [{ x: -8660.1, z: 10570, r: 3 }, { x: -8667, z: 10574.6, r: 3 }],
    floor: -123.1, storey: 3, base: -124.15, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -120.1, colour: C.logs },
    parts: [
      { ring: [[-8661.26, 10575.23], [-8653.85, 10570.68], [-8655.63, 10567.46], [-8657.24, 10564.06], [-8665.31, 10568.98]], roof: 0 },
      { ring: [[-8673.28, 10573.35], [-8668.55, 10580.6], [-8660.83, 10575.89], [-8665.53, 10568.63]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8667.47, -110.91, 10569.81, -8666.97, -110.9, 10569.51, -8667.77, -111.16, 10569.31],
        [-8666.97, -110.9, 10569.51, -8666.2, -110.9, 10569.04, -8667.77, -111.16, 10569.31],
        [-8654.74, -109.02, 10567.01, -8655.6, -109.03, 10567.51, -8652.51, -110.49, 10571.03],
        [-8655.6, -109.03, 10567.51, -8655.17, -110.22, 10571.49, -8652.51, -110.49, 10571.03],
        [-8662.96, -110.78, 10577.19, -8662.84, -110.86, 10577.39, -8660.83, -110.71, 10575.89],
        [-8662.84, -110.86, 10577.39, -8652.51, -110.49, 10571.03, -8660.83, -110.71, 10575.89],
        [-8652.51, -110.49, 10571.03, -8655.17, -110.22, 10571.49, -8660.83, -110.71, 10575.89],
        [-8660.83, -110.71, 10575.89, -8655.17, -110.22, 10571.49, -8661.26, -110.44, 10575.23],
        [-8661.26, -110.44, 10575.23, -8655.17, -110.22, 10571.49, -8662.82, -109.43, 10572.81],
        [-8655.17, -110.22, 10571.49, -8655.6, -109.03, 10567.51, -8662.82, -109.43, 10572.81],
        [-8662.82, -109.43, 10572.81, -8655.6, -109.03, 10567.51, -8663.32, -109.14, 10572.05],
        [-8663.32, -109.14, 10572.05, -8655.6, -109.03, 10567.51, -8665.37, -110.76, 10568.89],
        [-8655.6, -109.03, 10567.51, -8654.74, -109.02, 10567.01, -8665.37, -110.76, 10568.89],
        [-8654.74, -109.02, 10567.01, -8656.81, -111.16, 10562.62, -8665.37, -110.76, 10568.89],
        [-8665.37, -110.76, 10568.89, -8656.81, -111.16, 10562.62, -8665.53, -110.9, 10568.63],
        [-8656.81, -111.16, 10562.62, -8667.77, -111.16, 10569.31, -8665.53, -110.9, 10568.63],
        [-8667.77, -111.16, 10569.31, -8666.2, -110.9, 10569.04, -8665.53, -110.9, 10568.63]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8670.94, -109.24, 10576.93, -8663.21, -109.24, 10572.21, -8665.22, -110.94, 10567.27],
        [-8665.22, -110.94, 10567.27, -8663.21, -109.24, 10572.21, -8662.36, -109.24, 10571.69],
        [-8662.36, -109.24, 10571.69, -8663.21, -109.24, 10572.21, -8659.43, -111.08, 10576.21],
        [-8659.43, -111.08, 10576.21, -8663.21, -109.24, 10572.21, -8668.85, -111.08, 10581.96],
        [-8663.21, -109.24, 10572.21, -8670.94, -109.24, 10576.93, -8668.85, -111.08, 10581.96],
        [-8668.85, -111.08, 10581.96, -8670.94, -109.24, 10576.93, -8671.8, -109.24, 10577.45],
        [-8671.8, -109.24, 10577.45, -8670.94, -109.24, 10576.93, -8674.68, -110.94, 10573.03],
        [-8670.94, -109.24, 10576.93, -8665.22, -110.94, 10567.27, -8674.68, -110.94, 10573.03]
      ]
    }],
    outline: [[-8673.28, 10573.35], [-8668.55, 10580.6], [-8660.83, 10575.89], [-8661.26, 10575.23], [-8653.85, 10570.68], [-8655.63, 10567.46], [-8657.24, 10564.06], [-8665.31, 10568.98], [-8665.53, 10568.63]],
    balconies: [
      { on: [[-8661.26, 10575.23], [-8653.85, 10570.68]], s0: 0.5, s1: 8, floors: [-120.1, -117.1, -114.1], depth: 1.1, rail: 'carved' },
      { on: [[-8668.55, 10580.6], [-8660.83, 10575.89]], s0: 0.5, s1: 8.5, floors: [-120.1, -117.1, -114.1], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8665.53, 10568.63], [-8673.28, 10573.35]], s: 4.54, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8655.49, 10566.41, -108.12]]
  },
  {
    // A farmhouse at Aussergasse 6 (two storeys; Aussergasse 4.1 in the register with it) under three saddle roofs (ridges
    // −108.5, −107.8 and −108.5; batches 12, 7 and 4 of 11/1695/913, 174 m² together: the house and its barns). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): a whitewashed ground floor
    // under dark logs, small windows with green shutters and a carved balcony are guessed after the farmhouses, barns and
    // houses of the Aussergasse in Wiesen (about 1435–1450 m).
    id: 'w314824305', name: 'the farmhouse at Aussergasse 6',
    exclude: [{ x: -8648.7, z: 10552.9, r: 3 }, { x: -8656.9, z: 10556.2, r: 3 }, { x: -8663.1, z: 10553, r: 3 }],
    floor: -120.04, storey: 3.06, base: -121.09, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -116.98, colour: C.logs },
    parts: [
      { ring: [[-8651.86, 10559.1], [-8643.9, 10555.3], [-8646.25, 10550.2], [-8644.54, 10549.38], [-8645.6, 10547.15], [-8655.39, 10551.35]], roof: 0 },
      { ring: [[-8656.35, 10561.25], [-8657.3, 10561.4], [-8659.36, 10557.04], [-8661.71, 10557.99], [-8663.32, 10554.58], [-8654.02, 10550.79], [-8650.67, 10558.52]], roof: 1 },
      { ring: [[-8664.9, 10555.95], [-8666.4, 10552.75], [-8660.3, 10549.9], [-8658.87, 10552.77]], roof: 2 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8648.59, -110.44, 10557.54, -8644.83, -109.21, 10553.27, -8645.44, -108.51, 10551.96],
        [-8654.2, -109.86, 10549.79, -8654.1, -109.8, 10550.04, -8645.17, -110.22, 10545.7],
        [-8654.1, -109.8, 10550.04, -8652.53, -109.61, 10550.12, -8645.17, -110.22, 10545.7],
        [-8652.53, -109.61, 10550.12, -8646.13, -108.88, 10550.45, -8645.17, -110.22, 10545.7],
        [-8645.17, -110.22, 10545.7, -8646.13, -108.88, 10550.45, -8642.5, -108.45, 10550.63],
        [-8646.13, -108.88, 10550.45, -8645.44, -108.51, 10551.96, -8642.5, -108.45, 10550.63],
        [-8645.44, -108.51, 10551.96, -8644.83, -109.21, 10553.27, -8642.5, -108.45, 10550.63],
        [-8642.5, -108.45, 10550.63, -8644.83, -109.21, 10553.27, -8640.79, -110.94, 10555.01],
        [-8644.83, -109.21, 10553.27, -8648.59, -110.44, 10557.54, -8640.79, -110.94, 10555.01],
        [-8640.76, -110.96, 10555.04, -8640.79, -110.94, 10555.01, -8649.98, -110.96, 10559.27],
        [-8649.98, -110.96, 10559.27, -8640.79, -110.94, 10555.01, -8650.04, -110.91, 10559.18],
        [-8640.79, -110.94, 10555.01, -8648.59, -110.44, 10557.54, -8650.04, -110.91, 10559.18],
        [-8652.77, -110.52, 10559.53, -8652.44, -110.89, 10560.24, -8651.86, -110.51, 10559.1],
        [-8652.44, -110.89, 10560.24, -8650.04, -110.91, 10559.18, -8651.86, -110.51, 10559.1],
        [-8650.04, -110.91, 10559.18, -8650.83, -110.5, 10558.6, -8651.86, -110.51, 10559.1],
        [-8650.83, -110.5, 10558.6, -8650.04, -110.91, 10559.18, -8650.67, -110.5, 10558.53],
        [-8650.04, -110.91, 10559.18, -8648.59, -110.44, 10557.54, -8650.67, -110.5, 10558.53],
        [-8650.67, -110.5, 10558.53, -8648.59, -110.44, 10557.54, -8652.18, -108.64, 10555.03],
        [-8648.59, -110.44, 10557.54, -8645.44, -108.51, 10551.96, -8652.18, -108.64, 10555.03],
        [-8645.44, -108.51, 10551.96, -8646.13, -108.88, 10550.45, -8652.18, -108.64, 10555.03],
        [-8646.13, -108.88, 10550.45, -8652.53, -109.61, 10550.12, -8652.18, -108.64, 10555.03],
        [-8652.18, -108.64, 10555.03, -8652.53, -109.61, 10550.12, -8654.02, -109.64, 10550.79],
        [-8652.53, -109.61, 10550.12, -8654.1, -109.8, 10550.04, -8654.02, -109.64, 10550.79],
        [-8654.1, -109.8, 10550.04, -8654.13, -109.65, 10550.81, -8654.02, -109.64, 10550.79],
        [-8654.13, -109.65, 10550.81, -8654.1, -109.8, 10550.04, -8655.39, -109.66, 10551.35],
        [-8656.34, -109.67, 10551.74, -8655.44, -109.66, 10551.37, -8656.61, -109.8, 10551.16],
        [-8655.44, -109.66, 10551.37, -8655.39, -109.66, 10551.35, -8656.61, -109.8, 10551.16],
        [-8655.39, -109.66, 10551.35, -8654.1, -109.8, 10550.04, -8656.61, -109.8, 10551.16],
        [-8654.13, -109.65, 10550.84, -8654.13, -109.65, 10550.81, -8655.39, -109.66, 10551.35]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8657.42, -109.52, 10562.45, -8659.21, -107.75, 10557.34, -8659.61, -107.75, 10557.51],
        [-8661.88, -107.75, 10558.52, -8659.61, -107.75, 10557.51, -8663.75, -108.93, 10554.33],
        [-8659.61, -107.75, 10557.51, -8659.21, -107.75, 10557.34, -8663.75, -108.93, 10554.33],
        [-8663.75, -108.93, 10554.33, -8659.21, -107.75, 10557.34, -8654.1, -108.93, 10550.04],
        [-8659.21, -107.75, 10557.34, -8652.48, -107.75, 10554.34, -8654.1, -108.93, 10550.04],
        [-8654.1, -108.93, 10550.04, -8652.48, -107.75, 10554.34, -8652.23, -107.75, 10554.24],
        [-8652.23, -107.75, 10554.24, -8652.48, -107.75, 10554.34, -8650.04, -109.52, 10559.18],
        [-8652.48, -107.75, 10554.34, -8659.21, -107.75, 10557.34, -8650.04, -109.52, 10559.18],
        [-8659.21, -107.75, 10557.34, -8657.42, -109.52, 10562.45, -8650.04, -109.52, 10559.18]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8662.32, -108.48, 10556.69, -8662.57, -108.6, 10556.18, -8662.62, -108.47, 10556.87],
        [-8662.62, -108.47, 10556.87, -8662.57, -108.6, 10556.18, -8663.19, -108.77, 10555.59],
        [-8662.57, -108.6, 10556.18, -8662.73, -108.68, 10555.84, -8663.19, -108.77, 10555.59],
        [-8658.54, -108.9, 10552.63, -8660.23, -109.73, 10549.14, -8658.87, -108.91, 10552.77],
        [-8658.87, -108.91, 10552.77, -8660.23, -109.73, 10549.14, -8663.33, -108.98, 10554.57],
        [-8660.23, -109.73, 10549.14, -8667.78, -109.73, 10552.79, -8663.33, -108.98, 10554.57],
        [-8667.78, -109.73, 10552.79, -8665.87, -108.8, 10556.73, -8663.33, -108.98, 10554.57],
        [-8665.87, -108.8, 10556.73, -8663.26, -108.81, 10555.4, -8663.33, -108.98, 10554.57],
        [-8663.33, -108.98, 10554.57, -8663.26, -108.81, 10555.4, -8663.1, -108.87, 10555.05],
        [-8663.08, -108.85, 10555.1, -8663.26, -108.81, 10555.4, -8662.96, -108.79, 10555.35],
        [-8662.96, -108.79, 10555.35, -8663.19, -108.77, 10555.59, -8662.88, -108.75, 10555.52],
        [-8663.26, -108.81, 10555.4, -8663.19, -108.77, 10555.59, -8662.96, -108.79, 10555.35],
        [-8663.19, -108.77, 10555.59, -8662.73, -108.68, 10555.84, -8662.88, -108.75, 10555.52]
      ]
    }],
    outline: [[-8643.9, 10555.3], [-8646.25, 10550.2], [-8644.54, 10549.38], [-8645.6, 10547.15], [-8655.39, 10551.35], [-8658.87, 10552.77], [-8660.3, 10549.9], [-8666.4, 10552.75], [-8664.9, 10555.95], [-8663.12, 10555.01], [-8661.71, 10557.99], [-8659.36, 10557.04], [-8657.3, 10561.4], [-8656.35, 10561.25]],
    balconies: [
      { on: [[-8651.86, 10559.1], [-8643.9, 10555.3]], s0: 0.5, s1: 8.25, floors: [-116.98, -113.92], depth: 1.1, rail: 'carved' },
      { on: [[-8659.36, 10557.04], [-8657.3, 10561.4]], s0: 0.5, s1: 4.25, floors: [-116.98, -113.92], depth: 1.1, rail: 'carved' },
      { on: [[-8656.35, 10561.25], [-8650.67, 10558.52]], s0: 0.5, s1: 5.75, floors: [-116.98, -113.92], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8651.86, 10559.1], [-8643.9, 10555.3]], s: 4.41, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8642.5, 10550.63, -107.55]]
  },
  {
    // A shed of 1991 at Unterer Riedweg 1.1 under a saddle roof (ridge −108.2; batch 9 of 11/1695/914, 25 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): a concrete foot under
    // larch boards and a wide door are guessed.
    id: 'w314824303', name: 'the shed at Unterer Riedweg 1.1',
    exclude: [{ x: -8634.5, z: 10534.6, r: 3 }],
    floor: -115.72, storey: 3.17, base: -116.77, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -112.55, colour: C.larch },
    winUpTo: -112.55,
    parts: [
      { ring: [[-8635.12, 10538.17], [-8631.05, 10535.2], [-8633.99, 10531.15], [-8638.07, 10534.12]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8631.8, -108.16, 10532.47, -8632.61, -108.16, 10533.05, -8629.65, -109.34, 10535.42],
        [-8629.65, -109.34, 10535.42, -8632.61, -108.16, 10533.05, -8635.34, -109.34, 10539.57],
        [-8632.61, -108.16, 10533.05, -8636.69, -108.16, 10536.02, -8635.34, -109.34, 10539.57],
        [-8635.34, -109.34, 10539.57, -8636.69, -108.16, 10536.02, -8637.49, -108.16, 10536.61],
        [-8637.49, -108.16, 10536.61, -8636.69, -108.16, 10536.02, -8639.47, -109.3, 10533.91],
        [-8639.47, -109.3, 10533.91, -8636.69, -108.16, 10536.02, -8633.77, -109.3, 10529.76],
        [-8636.69, -108.16, 10536.02, -8632.61, -108.16, 10533.05, -8633.77, -109.3, 10529.76],
        [-8632.61, -108.16, 10533.05, -8631.8, -108.16, 10532.47, -8633.77, -109.3, 10529.76]
      ]
    }],
    outline: [[-8635.12, 10538.17], [-8631.05, 10535.2], [-8633.99, 10531.15], [-8638.07, 10534.12]],
    doors: [
      { on: [[-8635.12, 10538.17], [-8631.05, 10535.2]], s: 2.52, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house at Hauptstrasse 13 (four storeys) under a saddle roof (ridge −105.3; batch 28 of 11/1695/913, 108 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): white render under a
    // storey of dark logs, green shutters and timber balconies are guessed after the houses along the Hauptstrasse through
    // the middle of Wiesen (about 1430–1440 m).
    id: 'w314822126', name: 'the house at Hauptstrasse 13',
    exclude: [{ x: -8635.3, z: 10578.3, r: 3 }],
    floor: -127.78, storey: 2.72, base: -128.83, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -111.46, colour: C.logs },
    parts: [
      { ring: [[-8628.07, 10579.84], [-8637.67, 10585.32], [-8642.52, 10576.83], [-8632.92, 10571.35]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8630.91, -105.28, 10575.83, -8639.79, -105.28, 10580.9, -8639.88, -105.56, 10581.45],
        [-8639.88, -105.56, 10581.45, -8639.79, -105.28, 10580.9, -8640.31, -105.56, 10580.7],
        [-8639.79, -105.28, 10580.9, -8630.91, -105.28, 10575.83, -8640.31, -105.56, 10580.7],
        [-8640.31, -105.56, 10580.7, -8630.91, -105.28, 10575.83, -8630.79, -105.65, 10575.09],
        [-8630.79, -105.65, 10575.09, -8630.91, -105.28, 10575.83, -8630.21, -105.65, 10576.1],
        [-8630.91, -105.28, 10575.83, -8639.88, -105.56, 10581.45, -8630.21, -105.65, 10576.1],
        [-8630.21, -105.65, 10576.1, -8639.88, -105.56, 10581.45, -8638.05, -109.04, 10586.69],
        [-8638.05, -109.04, 10586.69, -8639.88, -105.56, 10581.45, -8640.14, -106.34, 10583.01],
        [-8640.14, -106.34, 10583.01, -8639.88, -105.56, 10581.45, -8641.79, -106.34, 10580.13],
        [-8639.88, -105.56, 10581.45, -8640.31, -105.56, 10580.7, -8641.79, -106.34, 10580.13],
        [-8641.79, -106.34, 10580.13, -8640.31, -105.56, 10580.7, -8643.89, -109.04, 10576.45],
        [-8640.31, -105.56, 10580.7, -8630.79, -105.65, 10575.09, -8643.89, -109.04, 10576.45],
        [-8643.89, -109.04, 10576.45, -8630.79, -105.65, 10575.09, -8632.55, -109.04, 10569.99],
        [-8632.55, -109.04, 10569.99, -8630.79, -105.65, 10575.09, -8630.52, -106.44, 10573.53],
        [-8630.52, -106.44, 10573.53, -8630.79, -105.65, 10575.09, -8628.73, -106.44, 10576.67],
        [-8630.79, -105.65, 10575.09, -8630.21, -105.65, 10576.1, -8628.73, -106.44, 10576.67],
        [-8628.73, -106.44, 10576.67, -8630.21, -105.65, 10576.1, -8626.71, -109.04, 10580.22],
        [-8630.21, -105.65, 10576.1, -8638.05, -109.04, 10586.69, -8626.71, -109.04, 10580.22]
      ]
    }],
    outline: [[-8628.07, 10579.84], [-8637.67, 10585.32], [-8642.52, 10576.83], [-8632.92, 10571.35]],
    balconies: [
      { on: [[-8637.67, 10585.32], [-8628.07, 10579.84]], s0: 0.5, s1: 10.25, floors: [-125.06], depth: 1.3, rail: 'timber' },
      { on: [[-8637.67, 10585.32], [-8628.07, 10579.84]], s0: 0.5, s1: 10.5, floors: [-122.34, -119.62, -116.9, -114.18, -111.46], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8632.92, 10571.35], [-8642.52, 10576.83]], s: 5.53, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8634.46, 10576.82, -104.38]]
  },
  {
    // A one-family house of 1978 at Oberer Schluochtweg 18 (two storeys) under a saddle roof (ridge −132.6; batch 25 of
    // 11/1695/913, 58 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // white render under larch boards, brown shutters and timber balconies are guessed after the chalets of the 1970s
    // along the chalets and houses of today along the Oberer Schluochtweg below the Hauptstrasse (about 1405–1420 m).
    id: 'w314334779', name: 'the house at Oberer Schluochtweg 18',
    exclude: [{ x: -8631.8, z: 10599.8, r: 3 }],
    floor: -142.14, storey: 2.65, base: -143.19, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -136.84, colour: C.larch },
    parts: [
      { ring: [[-8625.84, 10598.73], [-8628.8, 10595.03], [-8631.03, 10596.81], [-8631.99, 10595.61], [-8637.86, 10600.3], [-8634.39, 10604.65], [-8629.9, 10601.67]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8629.96, -132.55, 10601.71, -8633.73, -132.55, 10597, -8634.6, -134.83, 10605.99],
        [-8634.6, -134.83, 10605.99, -8633.73, -132.55, 10597, -8639.27, -134.83, 10600.15],
        [-8639.27, -134.83, 10600.15, -8633.73, -132.55, 10597, -8634.35, -132.55, 10596.22],
        [-8634.35, -132.55, 10596.22, -8633.73, -132.55, 10597, -8631.84, -133.76, 10594.21],
        [-8631.84, -133.76, 10594.21, -8633.73, -132.55, 10597, -8630.88, -133.76, 10595.41],
        [-8633.73, -132.55, 10597, -8629.96, -132.55, 10601.71, -8630.88, -133.76, 10595.41],
        [-8628.65, -134.83, 10593.63, -8630.88, -133.76, 10595.41, -8624.41, -134.83, 10598.93],
        [-8630.88, -133.76, 10595.41, -8629.96, -132.55, 10601.71, -8624.41, -134.83, 10598.93],
        [-8624.41, -134.83, 10598.93, -8629.96, -132.55, 10601.71, -8629.33, -132.55, 10602.49],
        [-8629.96, -132.55, 10601.71, -8634.6, -134.83, 10605.99, -8629.33, -132.55, 10602.49]
      ]
    }],
    outline: [[-8625.84, 10598.73], [-8628.8, 10595.03], [-8631.03, 10596.81], [-8631.99, 10595.61], [-8637.86, 10600.3], [-8634.39, 10604.65], [-8629.9, 10601.67]],
    balconies: [
      { on: [[-8634.39, 10604.65], [-8629.9, 10601.67]], s0: 0.5, s1: 4.75, floors: [-139.49, -136.84], depth: 1.3, rail: 'timber' },
      { on: [[-8629.9, 10601.67], [-8625.84, 10598.73]], s0: 0.5, s1: 4.5, floors: [-139.49, -136.84], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8634.39, 10604.65], [-8629.9, 10601.67]], s: 2.69, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8633.3, 10598.98, -131.65]]
  },
  {
    // A big farmhouse at Unterer Riedweg 5 (three storeys) on the steep slope under a saddle roof (ridge −101.0; batch 8
    // of 11/1695/914, 155 m²) that holds the flat-roofed annex OpenStreetMap draws apart on its north-west (w1531560670,
    // batch 4, 39 m², in no list of the round). No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): a whitewashed ground floor under dark logs, small windows with brown shutters and a carved
    // balcony are guessed after the farmhouses, barns and houses of the Aussergasse in Wiesen (about 1435–1450 m).
    id: 'w314824302', name: 'the farmhouse at Unterer Riedweg 5',
    exclude: [{ x: -8617.4, z: 10509.3, r: 3 }, { x: -8625.1, z: 10504.1, r: 3 }],
    floor: -113.23, storey: 2.9, base: -114.28, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1531560670'],
    timber: { from: -110.33, colour: C.logs },
    parts: [
      { ring: [[-8613.68, 10501.13], [-8608.19, 10510.47], [-8620.02, 10517.42], [-8623.55, 10511.26], [-8624.82, 10512.02], [-8626.72, 10508.6]], roof: 0 },
      { ring: [[-8620.8, 10505.21], [-8623.88, 10499.84], [-8629.4, 10503], [-8626.32, 10508.37]], top: -90.98, colour: C.white }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8624.61, -104.09, 10511.9, -8619.42, -101.02, 10504.42, -8625.28, -104.17, 10511.19],
        [-8625.28, -104.17, 10511.19, -8619.42, -101.02, 10504.42, -8628.07, -104.51, 10508.23],
        [-8628.07, -104.51, 10508.23, -8619.42, -101.02, 10504.42, -8619.92, -101.02, 10503.56],
        [-8619.92, -101.02, 10503.56, -8619.42, -101.02, 10504.42, -8613.31, -103.68, 10499.77],
        [-8619.42, -101.02, 10504.42, -8613.89, -101.02, 10513.82, -8613.31, -103.68, 10499.77],
        [-8613.31, -103.68, 10499.77, -8613.89, -101.02, 10513.82, -8606.82, -103.68, 10510.83],
        [-8606.82, -103.68, 10510.83, -8613.89, -101.02, 10513.82, -8613.39, -101.02, 10514.68],
        [-8613.39, -101.02, 10514.68, -8613.89, -101.02, 10513.82, -8620.38, -104.03, 10518.79],
        [-8620.38, -104.03, 10518.79, -8613.89, -101.02, 10513.82, -8623.91, -104, 10512.64],
        [-8613.89, -101.02, 10513.82, -8619.42, -101.02, 10504.42, -8623.91, -104, 10512.64],
        [-8619.42, -101.02, 10504.42, -8624.61, -104.09, 10511.9, -8623.91, -104, 10512.64],
        [-8623.91, -104, 10512.64, -8624.61, -104.09, 10511.9, -8625.19, -104.5, 10513.41],
        [-8624.61, -104.09, 10511.9, -8625.28, -104.17, 10511.19, -8625.19, -104.5, 10513.41],
        [-8625.28, -104.17, 10511.19, -8628.07, -104.51, 10508.23, -8625.19, -104.5, 10513.41]
      ]
    }],
    outline: [[-8626.72, 10508.6], [-8624.82, 10512.02], [-8623.55, 10511.26], [-8620.02, 10517.42], [-8608.19, 10510.47], [-8613.68, 10501.13], [-8620.8, 10505.21], [-8623.88, 10499.84], [-8629.4, 10503], [-8626.32, 10508.37]],
    balconies: [
      { on: [[-8620.02, 10517.42], [-8608.19, 10510.47]], s0: 0.5, s1: 11.5, floors: [-110.33], depth: 1.1, rail: 'carved' },
      { on: [[-8620.02, 10517.42], [-8608.19, 10510.47]], s0: 0.5, s1: 13, floors: [-107.43], depth: 1.1, rail: 'carved' },
      { on: [[-8620.02, 10517.42], [-8608.19, 10510.47]], s0: 4.5, s1: 10, floors: [-104.53], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8623.88, 10499.84], [-8629.4, 10503]], s: 3.18, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8618.41, 10507.91, -100.12]]
  },
  {
    // A house at Hauptstrasse 11 (four storeys) under a saddle roof (ridge −109.1; batch 18 of 11/1695/913, 91 m²) with a
    // flat-roofed wing on its west towards Hauptstrasse 13 (batch 23, 106 m², −114.2), its roof a terrace. No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): pale pink render under a storey of
    // dark logs, brown shutters and timber balconies are guessed after the houses along the Hauptstrasse through the
    // middle of Wiesen (about 1430–1440 m).
    id: 'w314822125', name: 'the house at Hauptstrasse 11',
    exclude: [{ x: -8625.5, z: 10573.7, r: 3 }, { x: -8616.9, z: 10569.3, r: 3 }],
    floor: -127.62, storey: 2.65, base: -128.67, colour: C.palePink, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -117.02, colour: C.logs },
    parts: [
      { ring: [[-8623.49, 10566.62], [-8632.64, 10571.84], [-8628.07, 10579.85], [-8629.6, 10580.72], [-8629.47, 10580.94], [-8623.36, 10577.45], [-8622.84, 10578.35], [-8618.3, 10575.76]], top: -114.24, railing: [0.13, 0.068, 0.036], colour: C.white },
      { ring: [[-8610.48, 10570.94], [-8616.75, 10562.68], [-8623.57, 10566.47], [-8618.15, 10576.03], [-8613.5, 10573.45], [-8613.98, 10572.79]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8621.22, -109.13, 10570.61, -8613.84, -109.13, 10566.52, -8616.54, -111.49, 10561.71],
        [-8616.54, -111.49, 10561.71, -8613.84, -109.13, 10566.52, -8613.17, -109.13, 10566.15],
        [-8613.17, -109.13, 10566.15, -8613.84, -109.13, 10566.52, -8609.35, -111.64, 10571.19],
        [-8609.35, -111.64, 10571.19, -8613.84, -109.13, 10566.52, -8612.87, -111.61, 10573.05],
        [-8613.84, -109.13, 10566.52, -8621.22, -109.13, 10570.61, -8612.87, -111.61, 10573.05],
        [-8612.39, -111.93, 10573.7, -8612.87, -111.61, 10573.05, -8618.44, -111.93, 10577.04],
        [-8612.87, -111.61, 10573.05, -8621.22, -109.13, 10570.61, -8618.44, -111.93, 10577.04],
        [-8618.44, -111.93, 10577.04, -8621.22, -109.13, 10570.61, -8621.88, -109.13, 10570.97],
        [-8621.88, -109.13, 10570.97, -8621.22, -109.13, 10570.61, -8624.6, -111.48, 10566.18],
        [-8621.22, -109.13, 10570.61, -8616.54, -111.49, 10561.71, -8624.6, -111.48, 10566.18]
      ]
    }],
    outline: [[-8623.49, 10566.62], [-8632.64, 10571.84], [-8628.07, 10579.85], [-8629.6, 10580.72], [-8629.47, 10580.94], [-8623.36, 10577.45], [-8622.84, 10578.35], [-8618.3, 10575.76], [-8618.15, 10576.03], [-8613.5, 10573.45], [-8613.98, 10572.79], [-8610.48, 10570.94], [-8616.75, 10562.68], [-8623.57, 10566.47]],
    balconies: [
      { on: [[-8629.47, 10580.94], [-8623.36, 10577.45]], s0: 0.5, s1: 6.5, floors: [-122.32, -119.67, -117.02], depth: 1.3, rail: 'timber' },
      { on: [[-8622.84, 10578.35], [-8618.3, 10575.76]], s0: 0.5, s1: 3.75, floors: [-124.97], depth: 1.3, rail: 'timber' },
      { on: [[-8622.84, 10578.35], [-8618.3, 10575.76]], s0: 0.5, s1: 4.5, floors: [-122.32, -119.67, -117.02], depth: 1.3, rail: 'timber' },
      { on: [[-8618.15, 10576.03], [-8613.5, 10573.45]], s0: 0.5, s1: 4.75, floors: [-124.97, -122.32, -119.67, -117.02, -114.37], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8616.75, 10562.68], [-8623.57, 10566.47]], s: 3.9, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8616.65, 10567.05, -108.23]]
  },
  {
    // A house at Oberer Schluochtweg 16 (one storey in the register over a garden floor) under two saddle roofs (ridges
    // −134.7 and −134.8; batches 6 and 31 of 11/1695/913, 131 m² together). No photograph shows it (Mapillary has no views
    // here; no web search for an unnamed building): off-white render under honey logs, green shutters and timber balconies
    // are guessed after the chalets and houses of today along the Oberer Schluochtweg below the Hauptstrasse (about
    // 1405–1420 m).
    id: 'w314818123', name: 'the house at Oberer Schluochtweg 16',
    exclude: [{ x: -8611.2, z: 10588.1, r: 3 }, { x: -8602.8, z: 10588.7, r: 3 }],
    floor: -142.81, storey: 2.68, base: -143.86, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -140.13, colour: C.honeyLogs },
    parts: [
      { ring: [[-8605.25, 10592.41], [-8608.8, 10593.1], [-8609.02, 10592], [-8614.37, 10593.07], [-8617.79, 10585.19], [-8606.51, 10582.98], [-8605.92, 10585.88]], roof: 0 },
      { ring: [[-8605.92, 10585.88], [-8600.88, 10584.76], [-8599.4, 10591.45], [-8605.22, 10592.65], [-8606.2, 10586.27]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8617.04, -134.71, 10588.4, -8608.13, -136.03, 10583.3, -8617.13, -134.8, 10588.18],
        [-8617.13, -134.8, 10588.18, -8608.13, -136.03, 10583.3, -8618.69, -136.33, 10584.6],
        [-8618.69, -136.33, 10584.6, -8608.13, -136.03, 10583.3, -8605.93, -136.33, 10582.1],
        [-8605.19, -134.98, 10585.72, -8605.93, -136.33, 10582.1, -8605.92, -134.96, 10585.88],
        [-8605.93, -136.33, 10582.1, -8608.13, -136.03, 10583.3, -8605.92, -134.96, 10585.88],
        [-8605.92, -134.96, 10585.88, -8608.13, -136.03, 10583.3, -8606.25, -134.95, 10585.95],
        [-8606.25, -134.95, 10585.95, -8608.13, -136.03, 10583.3, -8606.22, -134.88, 10586.14],
        [-8608.13, -136.03, 10583.3, -8617.04, -134.71, 10588.4, -8606.22, -134.88, 10586.14],
        [-8606.22, -134.88, 10586.14, -8617.04, -134.71, 10588.4, -8605.85, -134.84, 10586.19],
        [-8605.85, -134.84, 10586.19, -8617.04, -134.71, 10588.4, -8606.2, -134.84, 10586.27],
        [-8606.2, -134.84, 10586.27, -8617.04, -134.71, 10588.4, -8606.03, -135.27, 10587.43],
        [-8608.84, -136.99, 10592.89, -8607.7, -137.07, 10592.89, -8606.03, -135.27, 10587.43],
        [-8607.7, -137.07, 10592.89, -8607.69, -137.07, 10592.89, -8606.03, -135.27, 10587.43],
        [-8606.03, -135.27, 10587.43, -8607.69, -137.07, 10592.89, -8605.26, -137.08, 10592.41],
        [-8605.26, -137.08, 10592.41, -8607.69, -137.07, 10592.89, -8605.22, -137.17, 10592.65],
        [-8603.9, -137.18, 10592.4, -8604.02, -137.18, 10592.42, -8603.81, -137.36, 10592.89],
        [-8604.02, -137.18, 10592.42, -8605.22, -137.17, 10592.65, -8603.81, -137.36, 10592.89],
        [-8605.22, -137.17, 10592.65, -8607.69, -137.07, 10592.89, -8603.81, -137.36, 10592.89],
        [-8603.81, -137.36, 10592.89, -8607.69, -137.07, 10592.89, -8609.39, -137.36, 10593.98],
        [-8607.7, -137.07, 10592.89, -8608.84, -136.99, 10592.89, -8609.39, -137.36, 10593.98],
        [-8609.39, -137.36, 10593.98, -8608.84, -136.99, 10592.89, -8609.61, -136.93, 10592.89],
        [-8608.84, -136.99, 10592.89, -8606.03, -135.27, 10587.43, -8609.61, -136.93, 10592.89],
        [-8606.03, -135.27, 10587.43, -8617.04, -134.71, 10588.4, -8609.61, -136.93, 10592.89],
        [-8614.76, -136.94, 10593.91, -8609.61, -136.93, 10592.89, -8617.82, -134.71, 10588.55],
        [-8609.61, -136.93, 10592.89, -8617.04, -134.71, 10588.4, -8617.82, -134.71, 10588.55],
        [-8617.04, -134.71, 10588.4, -8617.13, -134.8, 10588.18, -8617.82, -134.71, 10588.55],
        [-8617.13, -134.8, 10588.18, -8618.69, -136.33, 10584.6, -8617.82, -134.71, 10588.55]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8606.74, -135.13, 10586.1, -8606.22, -135.08, 10586.14, -8606.82, -135.29, 10585.57],
        [-8600.5, -135.29, 10584.16, -8600.61, -134.76, 10586, -8600.12, -134.76, 10585.89],
        [-8600.12, -134.76, 10585.89, -8600.61, -134.76, 10586, -8598.8, -136.68, 10591.83],
        [-8598.8, -136.68, 10591.83, -8600.61, -134.76, 10586, -8603.81, -136.66, 10592.89],
        [-8600.61, -134.76, 10586, -8606.06, -134.76, 10587.21, -8603.81, -136.66, 10592.89],
        [-8603.81, -136.66, 10592.89, -8606.06, -134.76, 10587.21, -8605.63, -136.64, 10593.25],
        [-8605.63, -136.64, 10593.25, -8606.06, -134.76, 10587.21, -8606.55, -134.76, 10587.32],
        [-8606.55, -134.76, 10587.32, -8606.06, -134.76, 10587.21, -8606.69, -135.04, 10586.38],
        [-8606.69, -135.04, 10586.38, -8606.06, -134.76, 10587.21, -8606.2, -135.05, 10586.27],
        [-8606.2, -135.05, 10586.27, -8606.06, -134.76, 10587.21, -8605.85, -135.05, 10586.19],
        [-8605.85, -135.05, 10586.19, -8606.06, -134.76, 10587.21, -8605.8, -135.05, 10586.18],
        [-8606.06, -134.76, 10587.21, -8600.61, -134.76, 10586, -8605.8, -135.05, 10586.18],
        [-8600.61, -134.76, 10586, -8600.5, -135.29, 10584.16, -8605.8, -135.05, 10586.18],
        [-8600.5, -135.29, 10584.16, -8606.82, -135.29, 10585.57, -8605.8, -135.05, 10586.18],
        [-8606.82, -135.29, 10585.57, -8606.22, -135.08, 10586.14, -8605.8, -135.05, 10586.18]
      ]
    }],
    outline: [[-8605.92, 10585.88], [-8606.51, 10582.98], [-8617.79, 10585.19], [-8614.37, 10593.07], [-8609.02, 10592], [-8608.8, 10593.1], [-8605.26, 10592.41], [-8605.22, 10592.65], [-8599.4, 10591.45], [-8600.88, 10584.76]],
    balconies: [
      { on: [[-8614.37, 10593.07], [-8609.02, 10592]], s0: 0.5, s1: 4.75, floors: [-140.13], depth: 1.3, rail: 'timber' },
      { on: [[-8605.22, 10592.65], [-8599.4, 10591.45]], s0: 0.5, s1: 5.25, floors: [-140.13], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8608.8, 10593.1], [-8605.25, 10592.41]], s: 1.81, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8617.48, 10587.57, -133.81]]
  },
  {
    // A big old house at Aussergasse 2 (four storeys) under a saddle roof (ridge −105.7; batch 22 of 11/1695/914, 193 m²)
    // above the Hauptstrasse. No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // pale yellow render under a storey of dark logs, green shutters and timber balconies are guessed after the houses of
    // about 1900 along the houses along the Hauptstrasse through the middle of Wiesen (about 1430–1440 m).
    id: 'w314822124', name: 'the house at Aussergasse 2',
    exclude: [{ x: -8607.2, z: 10534.1, r: 3 }],
    floor: -120.78, storey: 3.13, base: -121.83, colour: C.paleYellow, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -111.39, colour: C.logs },
    parts: [
      { ring: [[-8596.39, 10535.69], [-8605.21, 10538.75], [-8605.28, 10538.55], [-8614.83, 10541.97], [-8618.14, 10532.73], [-8599.68, 10526.21]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8600.7, -105.7, 10537.19, -8603.99, -105.7, 10527.71, -8603, -105.97, 10532.41],
        [-8616.52, -105.97, 10537.25, -8603, -105.97, 10532.41, -8608.6, -107.9, 10529.31],
        [-8603, -105.97, 10532.41, -8603.99, -105.7, 10527.71, -8608.6, -107.9, 10529.31],
        [-8609.44, -108.3, 10529.61, -8608.6, -107.9, 10529.31, -8609.77, -108.3, 10528.66],
        [-8609.77, -108.3, 10528.66, -8608.6, -107.9, 10529.31, -8604.32, -105.7, 10526.77],
        [-8608.6, -107.9, 10529.31, -8603.99, -105.7, 10527.71, -8604.32, -105.7, 10526.77],
        [-8604.32, -105.7, 10526.77, -8603.99, -105.7, 10527.71, -8599.06, -108.3, 10524.94],
        [-8599.06, -108.3, 10524.94, -8603.99, -105.7, 10527.71, -8595.12, -108.3, 10536.31],
        [-8603.99, -105.7, 10527.71, -8600.7, -105.7, 10537.19, -8595.12, -108.3, 10536.31],
        [-8595.12, -108.3, 10536.31, -8600.7, -105.7, 10537.19, -8600.38, -105.7, 10538.13],
        [-8606.22, -108.3, 10538.89, -8605.82, -108.3, 10540.02, -8605.4, -107.91, 10538.6],
        [-8605.82, -108.3, 10540.02, -8600.38, -105.7, 10538.13, -8605.4, -107.91, 10538.6],
        [-8600.38, -105.7, 10538.13, -8600.7, -105.7, 10537.19, -8605.4, -107.91, 10538.6],
        [-8600.7, -105.7, 10537.19, -8603, -105.97, 10532.41, -8605.4, -107.91, 10538.6],
        [-8603, -105.97, 10532.41, -8616.52, -105.97, 10537.25, -8605.4, -107.91, 10538.6],
        [-8605.28, -107.91, 10538.55, -8605.4, -107.91, 10538.6, -8605.21, -107.99, 10538.75],
        [-8600.7, -108.01, 10537.19, -8605.21, -107.99, 10538.75, -8600.46, -108.29, 10537.89],
        [-8600.46, -108.29, 10537.89, -8605.21, -107.99, 10538.75, -8615.44, -108.29, 10543.25],
        [-8605.21, -107.99, 10538.75, -8605.4, -107.91, 10538.6, -8615.44, -108.29, 10543.25],
        [-8605.4, -107.91, 10538.6, -8616.52, -105.97, 10537.25, -8615.44, -108.29, 10543.25],
        [-8615.44, -108.29, 10543.25, -8616.52, -105.97, 10537.25, -8617.46, -105.97, 10537.59],
        [-8617.46, -105.97, 10537.59, -8616.52, -105.97, 10537.25, -8619.41, -108.3, 10532.12],
        [-8619.41, -108.3, 10532.12, -8616.52, -105.97, 10537.25, -8609.33, -108.3, 10528.51],
        [-8616.52, -105.97, 10537.25, -8608.6, -107.9, 10529.31, -8609.33, -108.3, 10528.51],
        [-8609.33, -108.3, 10528.51, -8608.6, -107.9, 10529.31, -8604.32, -108.28, 10526.77],
        [-8608.6, -107.9, 10529.31, -8603.99, -107.88, 10527.71, -8604.32, -108.28, 10526.77]
      ]
    }],
    outline: [[-8596.39, 10535.69], [-8605.21, 10538.75], [-8605.28, 10538.55], [-8614.83, 10541.97], [-8618.14, 10532.73], [-8599.68, 10526.21]],
    balconies: [
      { on: [[-8614.83, 10541.97], [-8605.28, 10538.55]], s0: 1.25, s1: 9.5, floors: [-117.65], depth: 1.3, rail: 'timber' },
      { on: [[-8614.83, 10541.97], [-8605.28, 10538.55]], s0: 0.5, s1: 9.5, floors: [-114.52, -111.39], depth: 1.3, rail: 'timber' },
      { on: [[-8605.21, 10538.75], [-8596.39, 10535.69]], s0: 0.5, s1: 8.75, floors: [-117.65, -114.52, -111.39], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8614.83, 10541.97], [-8605.28, 10538.55]], s: 5.07, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8603.79, 10531.04, -104.8]]
  },
  {
    // A house built in 2012 at Unterer Riedweg 3 (two storeys) under a saddle roof (ridge −96.2; batch 7 of 11/1695/914,
    // 69 m²) with a lower annex on its north-east under a roof of its own (batch 5, OpenStreetMap's w1531560671, in no
    // list of the round) and a slab on its south-west (batches 0 and 1). No photograph shows it (Mapillary has no views
    // here; no web search for an unnamed building): white render under a top storey of larch boards, dark frames and glass
    // balconies are guessed after the houses of today in the farmhouses, barns and houses of the Aussergasse in Wiesen
    // (about 1435–1450 m).
    id: 'w314824301', name: 'the house at Unterer Riedweg 3',
    exclude: [{ x: -8594.8, z: 10495.4, r: 3 }, { x: -8589.9, z: 10488.9, r: 3 }, { x: -8600.4, z: 10499, r: 3 }],
    floor: -107.91, storey: 3.3, base: -108.96, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    also: ['w1531560671'],
    timber: { from: -101.31, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-8588.9, 10495.48], [-8596.18, 10501.17], [-8600.79, 10495.45], [-8593.6, 10489.65]], roof: 0 },
      { ring: [[-8593.27, 10490.05], [-8587.47, 10485.56], [-8585.36, 10488.27], [-8591.12, 10492.72]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8599.17, -96.17, 10499.05, -8598.39, -96.17, 10498.43, -8602.2, -97.9, 10495.29],
        [-8598.39, -96.17, 10498.43, -8591.2, -96.17, 10492.63, -8602.2, -97.9, 10495.29],
        [-8602.2, -97.9, 10495.29, -8591.2, -96.17, 10492.63, -8593.45, -97.9, 10488.24],
        [-8593.45, -97.9, 10488.24, -8591.2, -96.17, 10492.63, -8590.42, -96.17, 10492],
        [-8590.42, -96.17, 10492, -8591.2, -96.17, 10492.63, -8587.48, -97.94, 10495.64],
        [-8587.48, -97.94, 10495.64, -8591.2, -96.17, 10492.63, -8596.34, -97.87, 10502.56],
        [-8591.2, -96.17, 10492.63, -8598.39, -96.17, 10498.43, -8596.34, -97.87, 10502.56],
        [-8598.39, -96.17, 10498.43, -8599.17, -96.17, 10499.05, -8596.34, -97.87, 10502.56]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8590.65, -94.51, 10493.31, -8586.37, -93.55, 10486.97, -8591.12, -94.21, 10492.72],
        [-8591.12, -94.21, 10492.72, -8586.37, -93.55, 10486.97, -8592.15, -93.55, 10491.44],
        [-8592.15, -93.55, 10491.44, -8586.37, -93.55, 10486.97, -8593.27, -94.22, 10490.05],
        [-8593.27, -94.22, 10490.05, -8586.37, -93.55, 10486.97, -8593.6, -94.42, 10489.65],
        [-8595.23, -94.4, 10490.97, -8593.6, -94.42, 10489.65, -8595.4, -94.51, 10490.75],
        [-8595.4, -94.51, 10490.75, -8593.6, -94.42, 10489.65, -8587.33, -94.51, 10484.5],
        [-8593.6, -94.42, 10489.65, -8586.37, -93.55, 10486.97, -8587.33, -94.51, 10484.5],
        [-8587.33, -94.51, 10484.5, -8586.37, -93.55, 10486.97, -8585.78, -93.55, 10486.51],
        [-8585.78, -93.55, 10486.51, -8586.37, -93.55, 10486.97, -8584.31, -94.51, 10488.41],
        [-8586.37, -93.55, 10486.97, -8590.65, -94.51, 10493.31, -8584.31, -94.51, 10488.41]
      ]
    }],
    outline: [[-8593.6, 10489.65], [-8600.79, 10495.45], [-8596.18, 10501.17], [-8588.9, 10495.48], [-8591.12, 10492.72], [-8585.36, 10488.27], [-8587.47, 10485.56], [-8593.27, 10490.05]],
    balconies: [
      { on: [[-8596.18, 10501.17], [-8588.9, 10495.48]], s0: 0.5, s1: 8.5, floors: [-104.61, -101.31], depth: 1.7, rail: 'glass' },
      { on: [[-8591.12, 10492.72], [-8585.36, 10488.27]], s0: 0.5, s1: 6.75, floors: [-101.31, -98.01], depth: 1.7, rail: 'glass' }
    ],
    doors: [
      { on: [[-8587.47, 10485.56], [-8593.27, 10490.05]], s: 3.67, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A one-family house built in 2005 at Oberer Schluochtweg 14 (EFH mit Autounterstand, two storeys) under a saddle roof
    // (ridge −134.8; batch 33 of 11/1695/913, 53 m²). No photograph shows it (Mapillary has no views here; no web search
    // for an unnamed building): pale grey render under a top storey of larch boards, dark frames and glass balconies are
    // guessed after the houses of today in the chalets and houses of today along the Oberer Schluochtweg below the
    // Hauptstrasse (about 1405–1420 m); its carport stands apart and is not drawn.
    id: 'w314818120', name: 'the house at Oberer Schluochtweg 14',
    exclude: [{ x: -8583.1, z: 10580.5, r: 3 }],
    floor: -143.76, storey: 3.3, base: -144.81, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -140.46, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-8577.69, 10579.93], [-8581.27, 10575.41], [-8588.47, 10581.13], [-8584.89, 10585.65]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8585.55, -134.84, 10577.54, -8584.93, -134.84, 10578.32, -8581.11, -136.94, 10574.01],
        [-8584.93, -134.84, 10578.32, -8581.35, -134.84, 10582.84, -8581.11, -136.94, 10574.01],
        [-8581.11, -136.94, 10574.01, -8581.35, -134.84, 10582.84, -8576.28, -136.94, 10580.09],
        [-8576.28, -136.94, 10580.09, -8581.35, -134.84, 10582.84, -8580.73, -134.84, 10583.62],
        [-8580.73, -134.84, 10583.62, -8581.35, -134.84, 10582.84, -8585.05, -136.94, 10587.05],
        [-8585.05, -136.94, 10587.05, -8581.35, -134.84, 10582.84, -8589.88, -136.94, 10580.97],
        [-8581.35, -134.84, 10582.84, -8584.93, -134.84, 10578.32, -8589.88, -136.94, 10580.97],
        [-8584.93, -134.84, 10578.32, -8585.55, -134.84, 10577.54, -8589.88, -136.94, 10580.97]
      ]
    }],
    outline: [[-8577.69, 10579.93], [-8581.27, 10575.41], [-8588.47, 10581.13], [-8584.89, 10585.65]],
    balconies: [
      { on: [[-8584.89, 10585.65], [-8577.69, 10579.93]], s0: 0.5, s1: 8.5, floors: [-140.46], depth: 1.7, rail: 'glass' }
    ],
    doors: [
      { on: [[-8584.89, 10585.65], [-8577.69, 10579.93]], s: 4.6, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A house of 1950 at Hauptstrasse 20 (two storeys) under a steep saddle roof (ridge −103.3; batch 19 of 11/1695/914,
    // 167 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): beige render
    // under a storey of dark logs, brown shutters and timber balconies are guessed after the houses of the 1950s along the
    // houses along the Hauptstrasse through the middle of Wiesen (about 1430–1440 m).
    id: 'w314822123', name: 'the house at Hauptstrasse 20',
    exclude: [{ x: -8577.2, z: 10522.1, r: 3 }],
    floor: -120.95, storey: 2.82, base: -122, colour: C.beige, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -112.49, colour: C.logs },
    parts: [
      { ring: [[-8574.75, 10513.61], [-8586.35, 10519.46], [-8580.84, 10530.39], [-8568.15, 10524.01], [-8568.37, 10523.56]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8574.57, -103.27, 10528.09, -8574.9, -103.27, 10527.42, -8581.17, -109.13, 10531.4],
        [-8574.9, -103.27, 10527.42, -8580.43, -103.27, 10516.47, -8581.17, -109.13, 10531.4],
        [-8581.17, -109.13, 10531.4, -8580.43, -103.27, 10516.47, -8587.36, -109.13, 10519.13],
        [-8587.36, -109.13, 10519.13, -8580.43, -103.27, 10516.47, -8580.76, -103.27, 10515.8],
        [-8575.6, -107.89, 10513.2, -8580.76, -103.27, 10515.8, -8575.57, -107.89, 10513.25],
        [-8580.76, -103.27, 10515.8, -8580.43, -103.27, 10516.47, -8575.57, -107.89, 10513.25],
        [-8575.08, -108.33, 10512.99, -8575.57, -107.89, 10513.25, -8574.75, -108.35, 10513.61],
        [-8574.75, -108.35, 10513.61, -8575.57, -107.89, 10513.25, -8573.54, -108.39, 10515.87],
        [-8575.57, -107.89, 10513.25, -8580.43, -103.27, 10516.47, -8573.54, -108.39, 10515.87],
        [-8573.54, -108.39, 10515.87, -8580.43, -103.27, 10516.47, -8570.55, -108.51, 10521.47],
        [-8580.43, -103.27, 10516.47, -8574.9, -103.27, 10527.42, -8570.55, -108.51, 10521.47],
        [-8569.33, -109.14, 10522.12, -8570.55, -108.51, 10521.47, -8568.52, -109.18, 10523.64],
        [-8570.55, -108.51, 10521.47, -8574.9, -103.27, 10527.42, -8568.52, -109.18, 10523.64],
        [-8574.9, -103.27, 10527.42, -8574.57, -103.27, 10528.09, -8568.52, -109.18, 10523.64],
        [-8567.71, -109.91, 10523.21, -8568.37, -109.31, 10523.56, -8567.14, -109.91, 10524.34],
        [-8568.37, -109.31, 10523.56, -8568.52, -109.18, 10523.64, -8567.14, -109.91, 10524.34],
        [-8568.52, -109.18, 10523.64, -8574.57, -103.27, 10528.09, -8567.14, -109.91, 10524.34]
      ]
    }],
    outline: [[-8574.75, 10513.61], [-8586.35, 10519.46], [-8580.84, 10530.39], [-8568.15, 10524.01], [-8568.37, 10523.56]],
    balconies: [
      { on: [[-8580.84, 10530.39], [-8568.15, 10524.01]], s0: 0.5, s1: 13.5, floors: [-118.13, -115.31, -112.49], depth: 1.3, rail: 'timber' },
      { on: [[-8580.84, 10530.39], [-8568.15, 10524.01]], s0: 1.75, s1: 11.5, floors: [-109.67], depth: 1.3, rail: 'timber' },
      { on: [[-8580.84, 10530.39], [-8568.15, 10524.01]], s0: 5.25, s1: 8, floors: [-106.85], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8580.84, 10530.39], [-8568.15, 10524.01]], s: 7.1, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8575.93, 10523.38, -102.37]]
  },
  {
    // The Hotel Bellevue (Boutique Hotel Bellevue, about 1900; OpenStreetMap a hotel, no entry in the register): a tall
    // flat-roofed block (−103.7; batch 27 of 11/1696/914, 408 m², five storeys to the road and seven to the valley) with
    // three lower flat-roofed wings along its front to the valley (batches 15 of 11/1695/913, 18 of 11/1696/913 and 14 of
    // 11/1696/914, their roofs terraces) and a lower wing on its north-east (batch 25, which holds OpenStreetMap's
    // w1531560676, in no list of the round). A web search for its name found the hotel's own photographs (sure: the tall
    // block with its name over the narrow front to the village, the flat-roofed entrance wing, the long white front over
    // the valley): their look taken, warm white render, white-framed windows without shutters, a pale eaves slab, the
    // terraces' railings, the name BELLEVUE standing on the roof's edge over the north-east wing's narrow east front (the
    // photographs show it on an attic over a narrow front of three bays: taken for that wing's); the walls to the road are
    // guessed.
    id: 'w314822118', name: 'the Hotel Bellevue',
    exclude: [{ x: -8576.4, z: 10556.8, r: 3 }, { x: -8567.3, z: 10551.5, r: 3 }, { x: -8572.4, z: 10544.8, r: 3 }, { x: -8559.4, z: 10533.1, r: 3 }, { x: -8558.8, z: 10546.9, r: 3 }],
    floor: -130.72, storey: 3.2, base: -131.77, colour: C.offWhite, shutters: SHUTTERS.none, bay: 0.8, plinth: 0.35,
    also: ['w1531560676'],
    parts: [
      { ring: [[-8579.25, 10561.19], [-8581.62, 10557], [-8573.51, 10552.44], [-8571.15, 10556.59]], top: -114.44, railing: [0.13, 0.068, 0.036] },
      { ring: [[-8560.89, 10550.43], [-8571.5, 10556.49], [-8573.72, 10552.56], [-8563.08, 10546.58]], top: -116.19, railing: [0.13, 0.068, 0.036] },
      { ring: [[-8580.12, 10539.72], [-8585.14, 10542.54], [-8584.86, 10543.05], [-8588.8, 10545.27], [-8581.83, 10557.69], [-8555.99, 10543.18], [-8562.34, 10531.88], [-8575.03, 10539.01], [-8575.84, 10537.69], [-8579.91, 10540.1]], top: -103.74 },
      { ring: [[-8553.48, 10534.41], [-8559.65, 10537.7], [-8562.53, 10532.56], [-8565.03, 10533.96], [-8565.26, 10533.52], [-8562.89, 10532.19], [-8563.02, 10531.93], [-8556.62, 10528.52]], top: -105.75 },
      { ring: [[-8560.97, 10550.81], [-8563.29, 10546.71], [-8556.74, 10543.03], [-8554.43, 10547.1]], top: -112.98, railing: [0.13, 0.068, 0.036] }
    ],
    roofs: [],
    outline: [[-8580.12, 10539.72], [-8585.14, 10542.54], [-8584.86, 10543.05], [-8588.8, 10545.27], [-8581.83, 10557.69], [-8581.37, 10557.43], [-8579.25, 10561.19], [-8571.15, 10556.59], [-8571.28, 10556.36], [-8561.11, 10550.56], [-8560.97, 10550.81], [-8554.43, 10547.1], [-8556.49, 10543.46], [-8555.99, 10543.18], [-8559.2, 10537.46], [-8553.48, 10534.41], [-8556.62, 10528.52], [-8563.02, 10531.93], [-8562.89, 10532.19], [-8575.03, 10539.01], [-8575.84, 10537.69], [-8579.91, 10540.1]],
    cornice: { out: 0.35, thick: 0.4, colour: [0.55, 0.55, 0.52] },
    doors: [
      { on: [[-8556.62, 10528.52], [-8563.02, 10531.93]], s: 3.63, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ],
    letters: [
      { on: [[-8553.48, 10534.41], [-8556.62, 10528.52]], s: 3.34, w: 4.4, y0: -105.65, y1: -104.55, o: 0.04, key: 'bellevue' }
    ]
  },
  {
    // The west half of a pair of one-family houses of 1978 at Oberer Schluochtweg 21 (two storeys) under a saddle roof
    // shared with No. 19 (ridge −139.5; batch 26 of 11/1696/913, 149 m², cut on the party wall). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): white render under larch boards, brown
    // shutters and timber balconies are guessed after the chalets of the 1970s along the chalets and houses of today along
    // the Oberer Schluochtweg below the Hauptstrasse (about 1405–1420 m).
    id: 'w1531560685', name: 'the house at Oberer Schluochtweg 21',
    exclude: [{ x: -8565.1, z: 10594.8, r: 3 }],
    floor: -148.06, storey: 3.27, base: -149.11, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -144.79, colour: C.larch },
    parts: [
      { ring: [[-8564.42, 10589.8], [-8572.79, 10588.96], [-8573.55, 10596.83], [-8570.03, 10597.17], [-8569.99, 10598.38], [-8565.21, 10598.75]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8570.95, -141.53, 10599.31, -8562.52, -141.47, 10599.96, -8571, -141.09, 10598.08],
        [-8574.64, -141.09, 10597.73, -8571, -141.09, 10598.08, -8574.22, -139.51, 10593.4],
        [-8571, -141.09, 10598.08, -8562.52, -141.47, 10599.96, -8574.22, -139.51, 10593.4],
        [-8562.52, -141.47, 10599.96, -8573.23, -139.51, 10593.49, -8574.22, -139.51, 10593.4],
        [-8573.69, -141.49, 10587.86, -8574.22, -139.51, 10593.4, -8564.45, -141.48, 10588.79],
        [-8574.22, -139.51, 10593.4, -8573.23, -139.51, 10593.49, -8564.45, -141.48, 10588.79],
        [-8573.23, -139.51, 10593.49, -8556.58, -139.5, 10595.05, -8564.45, -141.48, 10588.79]
      ]
    }],
    outline: [[-8564.42, 10589.8], [-8572.79, 10588.96], [-8573.55, 10596.83], [-8570.03, 10597.17], [-8569.99, 10598.38], [-8565.21, 10598.75]],
    balconies: [
      { on: [[-8569.99, 10598.38], [-8565.21, 10598.75]], s0: 0.5, s1: 4.25, floors: [-144.79], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8564.42, 10589.8], [-8572.79, 10588.96]], s: 4.21, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8568.13, 10594.87, -138.6]]
  },
  {
    // A tall house at Hauptstrasse 18 (five storeys) under saddle roofs at three heights (ridges −104.0, −95.0, −99.0 and
    // −106.0; batches 34, 11, 10 and 8 of 11/1696/914, 177 m² together). No photograph shows it (Mapillary has no views
    // here; no web search for an unnamed building): ochre render under a storey of dark logs, green shutters and timber
    // balconies are guessed after the houses of about 1900 along the houses along the Hauptstrasse through the middle of
    // Wiesen (about 1430–1440 m).
    id: 'w314822122', name: 'the house at Hauptstrasse 18',
    exclude: [{ x: -8569, z: 10516.1, r: 3 }, { x: -8573.2, z: 10507.7, r: 3 }, { x: -8568.3, z: 10504.3, r: 3 }, { x: -8560.4, z: 10514.6, r: 3 }],
    floor: -121.09, storey: 2.97, base: -122.14, colour: C.ochre, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -100.3, colour: C.logs },
    parts: [
      { ring: [[-8575.08, 10512.99], [-8570.55, 10521.47], [-8569.33, 10522.12], [-8568.52, 10523.64], [-8563.08, 10520.74], [-8563.62, 10519.63], [-8561.04, 10518.23]], roof: 0 },
      { ring: [[-8562.07, 10515.01], [-8565.57, 10508.42], [-8567.55, 10509.48], [-8567.75, 10509.11]], roof: 0 },
      { ring: [[-8567.31, 10508.87], [-8575.57, 10513.25], [-8579.05, 10506.69], [-8570.79, 10502.31]], roof: 1 },
      { ring: [[-8570.55, 10502.74], [-8567.79, 10501.22], [-8564.83, 10506.74], [-8567.63, 10508.25]], roof: 2 },
      { ring: [[-8561.03, 10518.25], [-8558.51, 10516.9], [-8561.65, 10511.03], [-8563.62, 10512.08]], roof: 3 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8576.61, -106.84, 10511.29, -8577.45, -106.84, 10511.74, -8575.57, -105.71, 10513.25],
        [-8567.29, -106.65, 10506.76, -8568.05, -106.51, 10507.46, -8566.93, -106.25, 10507.44],
        [-8568.05, -106.51, 10507.46, -8567.31, -105.7, 10508.87, -8566.93, -106.25, 10507.44],
        [-8566.93, -106.25, 10507.44, -8567.31, -105.7, 10508.87, -8564.95, -106.25, 10506.39],
        [-8561.04, -107.41, 10518.23, -8562.61, -106, 10515.3, -8562.36, -107.41, 10518.95],
        [-8569.63, -108.13, 10524.75, -8569.14, -108.57, 10525.67, -8569.58, -108.13, 10524.73],
        [-8569.14, -108.57, 10525.67, -8561.12, -108.57, 10521.39, -8569.58, -108.13, 10524.73],
        [-8561.12, -108.57, 10521.39, -8561.65, -108.05, 10520.28, -8569.58, -108.13, 10524.73],
        [-8561.65, -108.05, 10520.28, -8562.36, -107.41, 10518.95, -8569.58, -108.13, 10524.73],
        [-8569.68, -108.09, 10524.66, -8569.58, -108.13, 10524.73, -8570.44, -107.4, 10523.23],
        [-8569.58, -108.13, 10524.73, -8562.36, -107.41, 10518.95, -8570.44, -107.4, 10523.23],
        [-8570.44, -107.4, 10523.23, -8562.36, -107.41, 10518.95, -8571.66, -106.92, 10522.58],
        [-8562.36, -107.41, 10518.95, -8562.61, -106, 10515.3, -8571.66, -106.92, 10522.58],
        [-8574.86, -104.04, 10516.58, -8571.66, -106.92, 10522.58, -8573.54, -104.04, 10515.87],
        [-8571.66, -106.92, 10522.58, -8562.61, -106, 10515.3, -8573.54, -104.04, 10515.87],
        [-8573.54, -104.04, 10515.87, -8562.61, -106, 10515.3, -8564.25, -104.04, 10510.9],
        [-8562.61, -106, 10515.3, -8562.07, -106, 10515.01, -8564.25, -104.04, 10510.9],
        [-8562.07, -106, 10515.01, -8560.74, -106, 10514.3, -8564.25, -104.04, 10510.9],
        [-8560.74, -106, 10514.3, -8562.92, -104.04, 10510.2, -8564.25, -104.04, 10510.9],
        [-8562.92, -104.04, 10510.2, -8564.95, -106.25, 10506.39, -8564.25, -104.04, 10510.9],
        [-8564.95, -106.25, 10506.39, -8567.31, -105.7, 10508.87, -8564.25, -104.04, 10510.9],
        [-8567.31, -105.7, 10508.87, -8567.75, -105.7, 10509.11, -8564.25, -104.04, 10510.9],
        [-8564.25, -104.04, 10510.9, -8567.75, -105.7, 10509.11, -8573.54, -104.04, 10515.87],
        [-8567.75, -105.7, 10509.11, -8575.08, -105.71, 10512.99, -8573.54, -104.04, 10515.87],
        [-8575.08, -105.71, 10512.99, -8575.57, -105.71, 10513.25, -8573.54, -104.04, 10515.87],
        [-8573.54, -104.04, 10515.87, -8575.57, -105.71, 10513.25, -8574.86, -104.04, 10516.58],
        [-8575.57, -105.71, 10513.25, -8577.45, -106.84, 10511.74, -8574.86, -104.04, 10516.58]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8577.2, -95.01, 10510.18, -8568.93, -95.01, 10505.8, -8570.37, -97.44, 10500.95],
        [-8570.37, -97.44, 10500.95, -8568.93, -95.01, 10505.8, -8568.05, -95.01, 10505.33],
        [-8568.05, -95.01, 10505.33, -8568.93, -95.01, 10505.8, -8565.96, -97.33, 10509.28],
        [-8568.93, -95.01, 10505.8, -8577.2, -95.01, 10510.18, -8565.96, -97.33, 10509.28],
        [-8565.96, -97.33, 10509.28, -8577.2, -95.01, 10510.18, -8575.99, -97.33, 10514.6],
        [-8575.99, -97.33, 10514.6, -8577.2, -95.01, 10510.18, -8578.08, -95.01, 10510.65],
        [-8578.08, -95.01, 10510.65, -8577.2, -95.01, 10510.18, -8580.4, -97.44, 10506.27],
        [-8577.2, -95.01, 10510.18, -8570.37, -97.44, 10500.95, -8580.4, -97.44, 10506.27]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8570.38, -99.55, 10500.94, -8570.35, -99.55, 10500.94, -8567.19, -100.03, 10499.17],
        [-8565.39, -99.64, 10508.75, -8562.8, -100.03, 10507.34, -8565.57, -99.64, 10508.42],
        [-8567.75, -99.34, 10509.11, -8567.55, -99.34, 10509.48, -8567.31, -99.41, 10508.87],
        [-8567.55, -99.34, 10509.48, -8565.57, -99.64, 10508.42, -8567.31, -99.41, 10508.87],
        [-8567.31, -99.41, 10508.87, -8565.57, -99.64, 10508.42, -8567.63, -99.41, 10508.25],
        [-8567.63, -99.41, 10508.25, -8565.57, -99.64, 10508.42, -8568.05, -99.41, 10507.46],
        [-8565.57, -99.64, 10508.42, -8562.8, -100.03, 10507.34, -8568.05, -99.41, 10507.46],
        [-8562.8, -100.03, 10507.34, -8567.19, -100.03, 10499.17, -8568.05, -99.41, 10507.46],
        [-8568.05, -99.41, 10507.46, -8567.19, -100.03, 10499.17, -8570.55, -99.41, 10502.74],
        [-8567.19, -100.03, 10499.17, -8570.35, -99.55, 10500.94, -8570.55, -99.41, 10502.74],
        [-8570.55, -99.41, 10502.74, -8570.35, -99.55, 10500.94, -8570.79, -99.41, 10502.31],
        [-8570.35, -99.55, 10500.94, -8570.37, -99.55, 10500.95, -8570.79, -99.41, 10502.31],
        [-8570.37, -99.55, 10500.95, -8573.73, -99.04, 10502.74, -8570.79, -99.41, 10502.31],
        [-8570.79, -99.41, 10502.31, -8573.73, -99.04, 10502.74, -8573.26, -99.04, 10503.62]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8560.09, -106.03, 10513.95, -8560.74, -106.03, 10514.3, -8561.04, -107.44, 10518.23],
        [-8562.61, -106.03, 10515.3, -8561.04, -107.44, 10518.23, -8562.07, -106.03, 10515.01],
        [-8561.04, -107.44, 10518.23, -8560.74, -106.03, 10514.3, -8562.07, -106.03, 10515.01],
        [-8562.07, -106.03, 10515.01, -8560.74, -106.03, 10514.3, -8563.62, -107.42, 10512.08],
        [-8560.74, -106.03, 10514.3, -8560.09, -106.03, 10513.95, -8563.62, -107.42, 10512.08],
        [-8564.32, -108.04, 10510.76, -8563.62, -107.42, 10512.08, -8561.03, -108.04, 10509],
        [-8563.62, -107.42, 10512.08, -8560.09, -106.03, 10513.95, -8561.03, -108.04, 10509],
        [-8561.03, -108.04, 10509, -8560.09, -106.03, 10513.95, -8558.76, -106.03, 10513.24],
        [-8558.76, -106.03, 10513.24, -8560.09, -106.03, 10513.95, -8556.48, -108.08, 10517.52],
        [-8560.09, -106.03, 10513.95, -8561.04, -107.44, 10518.23, -8556.48, -108.08, 10517.52],
        [-8556.48, -108.08, 10517.52, -8561.04, -107.44, 10518.23, -8561.65, -108.08, 10520.28],
        [-8561.04, -107.44, 10518.23, -8562.36, -107.44, 10518.95, -8561.65, -108.08, 10520.28]
      ]
    }],
    outline: [[-8570.79, 10502.31], [-8579.05, 10506.69], [-8575.57, 10513.25], [-8575.08, 10512.99], [-8570.55, 10521.47], [-8569.33, 10522.12], [-8568.52, 10523.64], [-8563.08, 10520.74], [-8563.62, 10519.63], [-8561.04, 10518.23], [-8575.08, 10512.99], [-8567.31, 10508.87], [-8567.64, 10508.25], [-8564.83, 10506.74], [-8567.79, 10501.22], [-8570.55, 10502.74]],
    more: [{ id: 'w314822122', ring: [[-8561.03, 10518.25], [-8558.51, 10516.9], [-8561.65, 10511.03], [-8563.62, 10512.08], [-8565.57, 10508.42], [-8567.55, 10509.48]] }],
    balconies: [
      { on: [[-8568.52, 10523.64], [-8563.08, 10520.74]], s0: 0.5, s1: 5.5, floors: [-118.12, -115.15, -112.18], depth: 1.3, rail: 'timber' },
      { on: [[-8575.57, 10513.25], [-8567.31, 10508.87]], s0: 6, s1: 8.75, floors: [-112.18], depth: 1.3, rail: 'timber' },
      { on: [[-8575.57, 10513.25], [-8567.31, 10508.87]], s0: 4.75, s1: 8.75, floors: [-109.21], depth: 1.3, rail: 'timber' },
      { on: [[-8575.57, 10513.25], [-8567.31, 10508.87]], s0: 1, s1: 8.75, floors: [-106.24], depth: 1.3, rail: 'timber' },
      { on: [[-8575.57, 10513.25], [-8567.31, 10508.87]], s0: 0.5, s1: 8.75, floors: [-103.27, -100.3], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8567.63, 10508.25], [-8564.83, 10506.74]], s: 1.59, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8570.26, 10515.14, -103.14]]
  },
  {
    // A house of flats built in 2005 at Oberer Schluochtweg 12 (four storeys to the valley) under a saddle roof (ridge
    // −130.6; batch 17 of 11/1696/913, 166 m²). No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): white render under a top storey of larch boards, dark frames and glass balconies are guessed
    // after the houses of today in the chalets and houses of today along the Oberer Schluochtweg below the Hauptstrasse
    // (about 1405–1420 m).
    id: 'w314818121', name: 'the house of flats at Oberer Schluochtweg 12',
    exclude: [{ x: -8557.2, z: 10574.5, r: 3 }],
    floor: -143.95, storey: 3.02, base: -145, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -137.91, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-8550.69, 10581.31], [-8549.08, 10569.96], [-8564.76, 10567.73], [-8565.54, 10573.18], [-8563, 10573.54], [-8563.84, 10579.43]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8555.52, -130.59, 10568.03, -8555.66, -130.59, 10569.02, -8547.95, -133.9, 10569.11],
        [-8555.66, -130.59, 10569.02, -8557.28, -130.59, 10580.37, -8547.95, -133.9, 10569.11],
        [-8547.95, -133.9, 10569.11, -8557.28, -130.59, 10580.37, -8549.85, -133.9, 10582.44],
        [-8549.85, -133.9, 10582.44, -8557.28, -130.59, 10580.37, -8557.42, -130.59, 10581.36],
        [-8557.42, -130.59, 10581.36, -8557.28, -130.59, 10580.37, -8564.97, -133.86, 10580.28],
        [-8564.97, -133.86, 10580.28, -8557.28, -130.59, 10580.37, -8564.13, -133.86, 10574.39],
        [-8557.28, -130.59, 10580.37, -8555.66, -130.59, 10569.02, -8564.13, -133.86, 10574.39],
        [-8566.67, -134.95, 10574.03, -8564.13, -133.86, 10574.39, -8565.61, -134.95, 10566.59],
        [-8564.13, -133.86, 10574.39, -8555.66, -130.59, 10569.02, -8565.61, -134.95, 10566.59],
        [-8555.66, -130.59, 10569.02, -8555.52, -130.59, 10568.03, -8565.61, -134.95, 10566.59]
      ]
    }],
    outline: [[-8550.69, 10581.31], [-8549.08, 10569.96], [-8564.76, 10567.73], [-8565.54, 10573.18], [-8563, 10573.54], [-8563.84, 10579.43]],
    balconies: [
      { on: [[-8563.84, 10579.43], [-8550.69, 10581.31]], s0: 0.5, s1: 12.75, floors: [-140.93, -137.91], depth: 1.7, rail: 'glass' },
      { on: [[-8563.84, 10579.43], [-8550.69, 10581.31]], s0: 2.5, s1: 10.75, floors: [-134.89], depth: 1.7, rail: 'glass' }
    ],
    doors: [
      { on: [[-8563.84, 10579.43], [-8550.69, 10581.31]], s: 6.64, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // The east half of the pair (Hausteil links in the register) at Oberer Schluochtweg 19 (two storeys) under the saddle
    // roof it shares with No. 21 (batch 26 of 11/1696/913, cut on the party wall). No photograph shows it (Mapillary has
    // no views here; no web search for an unnamed building): cream render under larch boards, green shutters and timber
    // balconies are guessed after the chalets of the 1970s along the chalets and houses of today along the Oberer
    // Schluochtweg below the Hauptstrasse (about 1405–1420 m).
    id: 'w314818118', name: 'the house at Oberer Schluochtweg 19',
    exclude: [],
    floor: -151.51, storey: 3.19, base: -152.56, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -145.13, colour: C.larch },
    parts: [
      { ring: [[-8565.21, 10598.75], [-8561.42, 10599.04], [-8561.55, 10600.36], [-8557.41, 10600.75], [-8556.58, 10595.06], [-8556.54, 10592.09], [-8558.49, 10591.93], [-8558.24, 10590.23], [-8563.58, 10589.61], [-8563.62, 10589.88], [-8564.42, 10589.8]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8556.58, -139.5, 10595.05, -8573.23, -139.51, 10593.49, -8562.52, -141.47, 10599.96],
        [-8564.41, -141.58, 10588.5, -8564.45, -141.48, 10588.79, -8557.1, -141.53, 10589.35],
        [-8557.1, -141.53, 10589.35, -8564.45, -141.48, 10588.79, -8557.34, -140.93, 10591.02],
        [-8555.53, -140.94, 10591.17, -8557.34, -140.93, 10591.02, -8555.58, -139.5, 10595.14],
        [-8557.34, -140.93, 10591.02, -8564.45, -141.48, 10588.79, -8555.58, -139.5, 10595.14],
        [-8564.45, -141.48, 10588.79, -8556.58, -139.5, 10595.05, -8555.58, -139.5, 10595.14],
        [-8555.58, -139.5, 10595.14, -8556.58, -139.5, 10595.05, -8556.56, -141.94, 10601.82],
        [-8556.58, -139.5, 10595.05, -8562.52, -141.47, 10599.96, -8556.56, -141.94, 10601.82],
        [-8562.52, -141.47, 10599.96, -8562.64, -141.94, 10601.26, -8556.56, -141.94, 10601.82],
        [-8556.56, -141.94, 10601.82, -8562.64, -141.94, 10601.26, -8556.56, -141.94, 10601.84],
        [-8573.23, -139.51, 10593.49, -8556.58, -139.5, 10595.05, -8564.45, -141.48, 10588.79]
      ]
    }],
    outline: [[-8565.21, 10598.75], [-8561.42, 10599.04], [-8561.55, 10600.36], [-8557.41, 10600.75], [-8556.58, 10595.06], [-8556.54, 10592.09], [-8558.49, 10591.93], [-8558.24, 10590.23], [-8563.58, 10589.61], [-8563.62, 10589.88], [-8564.42, 10589.8]],
    balconies: [
      { on: [[-8561.55, 10600.36], [-8557.41, 10600.75]], s0: 0.5, s1: 3.5, floors: [-148.32, -145.13], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8558.24, 10590.23], [-8563.58, 10589.61]], s: 2.69, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8567.14, 10594.96, -138.6]]
  },
  {
    // The old post office at Hauptstrasse 16 (Postgebäude in the register, two storeys) under a saddle roof (ridge −109.5;
    // batch 16 of 11/1696/914, 120 m²). No photograph shows it (Mapillary has no views here; the web search for its name
    // found other houses): cream render, larch boards under the gables, green shutters and timber balconies are guessed
    // after the houses along the Hauptstrasse through the middle of Wiesen (about 1430–1440 m).
    id: 'w314822120', name: 'the old post office at Hauptstrasse 16',
    exclude: [{ x: -8541.5, z: 10503.3, r: 3 }],
    floor: -121.52, storey: 3.11, base: -122.57, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -111.88, colour: C.larch },
    parts: [
      { ring: [[-8532.82, 10503.41], [-8546.63, 10510.86], [-8550.2, 10504.23], [-8538.4, 10497.87], [-8538.85, 10496.96], [-8536.88, 10495.9]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8533.44, -109.48, 10500.16, -8534.32, -109.48, 10500.64, -8531.47, -111.36, 10503.81],
        [-8534.32, -109.48, 10500.64, -8548.12, -109.48, 10508.08, -8531.47, -111.36, 10503.81],
        [-8531.47, -111.36, 10503.81, -8548.12, -109.48, 10508.08, -8547.03, -111.36, 10512.21],
        [-8547.03, -111.36, 10512.21, -8548.12, -109.48, 10508.08, -8549, -109.48, 10508.56],
        [-8549, -109.48, 10508.56, -8548.12, -109.48, 10508.08, -8551.56, -111.81, 10503.83],
        [-8551.56, -111.81, 10503.83, -8548.12, -109.48, 10508.08, -8539.73, -111.81, 10497.45],
        [-8548.12, -109.48, 10508.08, -8534.32, -109.48, 10500.64, -8539.73, -111.81, 10497.45],
        [-8540.18, -112.25, 10496.54, -8539.73, -111.81, 10497.45, -8536.47, -112.25, 10494.54],
        [-8539.73, -111.81, 10497.45, -8534.32, -109.48, 10500.64, -8536.47, -112.25, 10494.54],
        [-8534.32, -109.48, 10500.64, -8533.44, -109.48, 10500.16, -8536.47, -112.25, 10494.54]
      ]
    }],
    outline: [[-8532.82, 10503.41], [-8546.63, 10510.86], [-8550.2, 10504.23], [-8538.4, 10497.87], [-8538.85, 10496.96], [-8536.88, 10495.9]],
    balconies: [
      { on: [[-8546.63, 10510.86], [-8532.82, 10503.41]], s0: 0.5, s1: 15, floors: [-118.41, -115.3], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8546.63, 10510.86], [-8532.82, 10503.41]], s: 7.85, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8539.31, 10502.31, -108.58]]
  },
  {
    // A house at Oberer Schluochtweg 17 (three storeys) under a saddle roof (ridge −136.7; batch 7 of 11/1696/913, 108
    // m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): off-white render
    // under a storey of dark logs, green shutters and timber balconies are guessed after the chalets and houses of today
    // along the Oberer Schluochtweg below the Hauptstrasse (about 1405–1420 m).
    id: 'w314818117', name: 'the house at Oberer Schluochtweg 17',
    exclude: [{ x: -8536.5, z: 10599.4, r: 3 }],
    floor: -150.25, storey: 2.73, base: -151.3, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -142.06, colour: C.logs },
    parts: [
      { ring: [[-8530.56, 10596.69], [-8531.36, 10594.1], [-8536.87, 10593.18], [-8537.19, 10595.55], [-8541.29, 10594.86], [-8542.35, 10602.9], [-8537.91, 10603.64], [-8537.95, 10604.64], [-8532.05, 10605.62]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8530.55, -136.7, 10599.66, -8531.04, -136.7, 10599.58, -8531.64, -139.14, 10606.2],
        [-8538.47, -139.14, 10605.06, -8531.64, -139.14, 10606.2, -8538.43, -138.77, 10604.06],
        [-8531.64, -139.14, 10606.2, -8531.04, -136.7, 10599.58, -8538.43, -138.77, 10604.06],
        [-8531.04, -136.7, 10599.58, -8541.68, -136.7, 10597.8, -8538.43, -138.77, 10604.06],
        [-8538.43, -138.77, 10604.06, -8541.68, -136.7, 10597.8, -8542.91, -138.77, 10603.31],
        [-8542.91, -138.77, 10603.31, -8541.68, -136.7, 10597.8, -8542.18, -136.7, 10597.72],
        [-8541.72, -137.95, 10594.27, -8542.18, -136.7, 10597.72, -8541.71, -137.94, 10594.29],
        [-8542.18, -136.7, 10597.72, -8541.68, -136.7, 10597.8, -8541.71, -137.94, 10594.29],
        [-8541.71, -137.94, 10594.29, -8541.68, -136.7, 10597.8, -8537.62, -137.94, 10594.98],
        [-8541.68, -136.7, 10597.8, -8531.04, -136.7, 10599.58, -8537.62, -137.94, 10594.98],
        [-8537.3, -138.8, 10592.6, -8537.62, -137.94, 10594.98, -8530.97, -138.8, 10593.66],
        [-8530.97, -138.8, 10593.66, -8537.62, -137.94, 10594.98, -8530.04, -137.8, 10596.65],
        [-8537.62, -137.94, 10594.98, -8531.04, -136.7, 10599.58, -8530.04, -137.8, 10596.65],
        [-8531.04, -136.7, 10599.58, -8530.55, -136.7, 10599.66, -8530.04, -137.8, 10596.65]
      ]
    }],
    outline: [[-8530.56, 10596.69], [-8531.36, 10594.1], [-8536.87, 10593.18], [-8537.19, 10595.55], [-8541.29, 10594.86], [-8542.35, 10602.9], [-8537.91, 10603.64], [-8537.95, 10604.64], [-8532.05, 10605.62]],
    balconies: [
      { on: [[-8542.35, 10602.9], [-8537.91, 10603.64]], s0: 0.5, s1: 4, floors: [-144.79, -142.06], depth: 1.3, rail: 'timber' },
      { on: [[-8537.95, 10604.64], [-8532.05, 10605.62]], s0: 0.5, s1: 5.25, floors: [-147.52, -144.79, -142.06], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8537.19, 10595.55], [-8541.29, 10594.86]], s: 2.08, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8534.47, 10598.09, -135.8]]
  },
  {
    // A one-family house built in 2007 at Oberer Schluochtweg 10a (one storey in the register over a garden floor) under a
    // saddle roof (ridge −133.2; batch 2 of 11/1696/913, 82 m²). No photograph shows it (Mapillary has no views here; no
    // web search for an unnamed building): greige render under a top storey of larch boards, dark frames and glass
    // balconies are guessed after the houses of today in the chalets and houses of today along the Oberer Schluochtweg
    // below the Hauptstrasse (about 1405–1420 m).
    id: 'w314822127', name: 'the house at Oberer Schluochtweg 10a',
    exclude: [{ x: -8537, z: 10577.2, r: 3 }],
    floor: -143.74, storey: 2.82, base: -144.79, colour: C.greige, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -138.1, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-8541.76, 10572.46], [-8542.94, 10579.98], [-8530.93, 10581.87], [-8532.42, 10573.92]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8531.69, -133.24, 10577.79, -8542.33, -133.24, 10576.12, -8543.51, -135.13, 10580.4],
        [-8543.51, -135.13, 10580.4, -8542.33, -133.24, 10576.12, -8542.83, -133.24, 10576.04],
        [-8542.83, -133.24, 10576.04, -8542.33, -133.24, 10576.12, -8542.18, -135.13, 10571.88],
        [-8542.18, -135.13, 10571.88, -8542.33, -133.24, 10576.12, -8531.99, -135.13, 10573.48],
        [-8542.33, -133.24, 10576.12, -8531.69, -133.24, 10577.79, -8531.99, -135.13, 10573.48],
        [-8531.99, -135.13, 10573.48, -8531.69, -133.24, 10577.79, -8531.17, -133.24, 10577.88],
        [-8531.17, -133.24, 10577.88, -8531.69, -133.24, 10577.79, -8530.31, -135.13, 10582.47],
        [-8531.69, -133.24, 10577.79, -8543.51, -135.13, 10580.4, -8530.31, -135.13, 10582.47]
      ]
    }],
    outline: [[-8541.76, 10572.46], [-8542.94, 10579.98], [-8530.93, 10581.87], [-8532.42, 10573.92]],
    balconies: [
      { on: [[-8542.94, 10579.98], [-8530.93, 10581.87]], s0: 0.5, s1: 11.5, floors: [-140.92, -138.1], depth: 1.7, rail: 'glass' }
    ],
    doors: [
      { on: [[-8542.94, 10579.98], [-8530.93, 10581.87]], s: 6.08, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A house at Hauptstrasse 14 (two storeys over a garden floor) under a flat roof (−111.6; batch 4 of 11/1696/914, 145
    // m²) with a lower flat-roofed wing on its west (batch 17, OpenStreetMap's w1333179444, in no list of the round). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): pale grey render, brown
    // shutters, an eaves slab and timber balconies to the valley are guessed after the houses along the Hauptstrasse
    // through the middle of Wiesen (about 1430–1440 m).
    id: 'w314822121', name: 'the house at Hauptstrasse 14',
    exclude: [{ x: -8532.6, z: 10497.6, r: 3 }, { x: -8522.9, z: 10494.4, r: 3 }],
    floor: -121.95, storey: 3.3, base: -123, colour: C.lightGrey, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1333179444'],
    parts: [
      { ring: [[-8530.21, 10493.95], [-8530.28, 10493.83], [-8536.16, 10497.23], [-8533.85, 10501.5], [-8528.98, 10498.68], [-8531.12, 10494.41]], top: -114.95 },
      { ring: [[-8532.13, 10494.08], [-8517.69, 10486.82], [-8513.67, 10494.84], [-8528.1, 10502.09]], top: -111.56 }
    ],
    roofs: [],
    outline: [[-8528.1, 10502.09], [-8513.67, 10494.84], [-8517.69, 10486.82], [-8532.13, 10494.08], [-8531.81, 10494.71], [-8536.16, 10497.23], [-8533.85, 10501.5], [-8529.63, 10499.05]],
    cornice: { out: 0.3, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[-8533.85, 10501.5], [-8528.98, 10498.68]], s0: 0.5, s1: 4.75, floors: [-118.65], depth: 1.3, rail: 'timber' },
      { on: [[-8528.1, 10502.09], [-8513.67, 10494.84]], s0: 0.5, s1: 15.5, floors: [-118.65, -115.35], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8533.85, 10501.5], [-8528.98, 10498.68]], s: 2.81, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A farmhouse at Oberer Schluochtweg 15 (two storeys) under a saddle roof (ridge −138.4; batch 20 of 11/1696/913, 92
    // m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a whitewashed
    // ground floor under dark logs, small windows with brown shutters and a carved balcony are guessed after the chalets
    // and houses of today along the Oberer Schluochtweg below the Hauptstrasse (about 1405–1420 m).
    id: 'w314818116', name: 'the farmhouse at Oberer Schluochtweg 15',
    exclude: [{ x: -8515.6, z: 10596.3, r: 3 }],
    floor: -150.7, storey: 3.03, base: -151.75, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -147.67, colour: C.logs },
    parts: [
      { ring: [[-8508.1, 10595.88], [-8511.49, 10590], [-8523.22, 10596.73], [-8519.84, 10602.59]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8517.79, -138.36, 10592.46, -8517.29, -138.36, 10593.32, -8511.12, -141.34, 10588.63],
        [-8517.29, -138.36, 10593.32, -8513.91, -138.36, 10599.2, -8511.12, -141.34, 10588.63],
        [-8511.12, -141.34, 10588.63, -8513.91, -138.36, 10599.2, -8506.74, -141.34, 10596.24],
        [-8506.74, -141.34, 10596.24, -8513.91, -138.36, 10599.2, -8513.41, -138.36, 10600.06],
        [-8513.41, -138.36, 10600.06, -8513.91, -138.36, 10599.2, -8520.21, -141.68, 10603.95],
        [-8513.91, -138.36, 10599.2, -8517.29, -138.36, 10593.32, -8520.21, -141.68, 10603.95],
        [-8520.21, -141.68, 10603.95, -8517.29, -138.36, 10593.32, -8524.58, -141.68, 10596.36],
        [-8517.29, -138.36, 10593.32, -8517.79, -138.36, 10592.46, -8524.58, -141.68, 10596.36]
      ]
    }],
    outline: [[-8508.1, 10595.88], [-8511.49, 10590], [-8523.22, 10596.73], [-8519.84, 10602.59]],
    balconies: [
      { on: [[-8519.84, 10602.59], [-8508.1, 10595.88]], s0: 0.5, s1: 6.5, floors: [-147.67], depth: 1.1, rail: 'carved' },
      { on: [[-8519.84, 10602.59], [-8508.1, 10595.88]], s0: 0.5, s1: 13, floors: [-144.64], depth: 1.1, rail: 'carved' },
      { on: [[-8519.84, 10602.59], [-8508.1, 10595.88]], s0: 5, s1: 8.75, floors: [-141.61], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8511.49, 10590], [-8523.22, 10596.73]], s: 6.76, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8517.04, 10595.57, -137.46]]
  },
  {
    // The Casa Ducan, a house of flats of 1963 at Oberer Schluochtweg 10 (four storeys to the valley; Oberer Schluochtweg
    // 10.1 in the register with it) under two saddle roofs (ridges −128.2 and −129.7; batches 19, 13 and 3 of 11/1696/913,
    // 110 m² together). No photograph shows it (Mapillary has no views here; the web search for its name found other
    // houses): (the Hotel Ducan in Monstein) white render under a storey of honey logs, brown shutters and timber
    // balconies are guessed after the houses of the 1960s along the chalets and houses of today along the Oberer
    // Schluochtweg below the Hauptstrasse (about 1405–1420 m).
    id: 'w314822128', name: 'the Casa Ducan at Oberer Schluochtweg 10',
    exclude: [{ x: -8517.7, z: 10571.3, r: 3 }, { x: -8512.3, z: 10567.9, r: 3 }, { x: -8508.4, z: 10571.5, r: 3 }],
    floor: -143.22, storey: 2.99, base: -144.27, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -134.25, colour: C.honeyLogs },
    parts: [
      { ring: [[-8512.49, 10571.72], [-8519.59, 10576.2], [-8522.89, 10570.97], [-8515.79, 10566.49]], roof: 0 },
      { ring: [[-8512.67, 10571.83], [-8509.42, 10576.91], [-8503.64, 10573.04], [-8507.97, 10566.26], [-8512.21, 10568.98]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8514.1, -128.21, 10569.17, -8521.2, -128.21, 10573.65, -8519.74, -129.68, 10576.89],
        [-8519.74, -129.68, 10576.89, -8521.2, -128.21, 10573.65, -8521.62, -128.21, 10573.92],
        [-8521.62, -128.21, 10573.92, -8521.2, -128.21, 10573.65, -8523.58, -129.68, 10570.82],
        [-8523.58, -129.68, 10570.82, -8521.2, -128.21, 10573.65, -8515.64, -129.68, 10565.8],
        [-8521.2, -128.21, 10573.65, -8514.1, -128.21, 10569.17, -8515.64, -129.68, 10565.8],
        [-8515.64, -129.68, 10565.8, -8514.1, -128.21, 10569.17, -8513.68, -128.21, 10568.9],
        [-8513.68, -128.21, 10568.9, -8514.1, -128.21, 10569.17, -8511.8, -129.68, 10571.87],
        [-8514.1, -128.21, 10569.17, -8519.74, -129.68, 10576.89, -8511.8, -129.68, 10571.87]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8510.82, -129.74, 10568.09, -8506.45, -129.74, 10574.93, -8503.29, -130.99, 10573.11],
        [-8503.29, -130.99, 10573.11, -8506.45, -129.74, 10574.93, -8506.32, -129.74, 10575.14],
        [-8506.32, -129.74, 10575.14, -8506.45, -129.74, 10574.93, -8509.5, -130.99, 10577.26],
        [-8512.88, -130.99, 10571.96, -8509.5, -130.99, 10577.26, -8512.67, -130.91, 10571.83],
        [-8512.67, -130.91, 10571.83, -8509.5, -130.99, 10577.26, -8512.49, -130.84, 10571.72],
        [-8509.5, -130.99, 10577.26, -8506.45, -129.74, 10574.93, -8512.49, -130.84, 10571.72],
        [-8506.45, -129.74, 10574.93, -8510.82, -129.74, 10568.09, -8512.49, -130.84, 10571.72],
        [-8513.47, -130.84, 10570.18, -8512.49, -130.84, 10571.72, -8512.03, -130.28, 10569.27],
        [-8512.49, -130.84, 10571.72, -8510.82, -129.74, 10568.09, -8512.03, -130.28, 10569.27],
        [-8512.03, -130.28, 10569.27, -8510.82, -129.74, 10568.09, -8512.21, -130.28, 10568.98],
        [-8512.21, -130.28, 10568.98, -8510.82, -129.74, 10568.09, -8512.35, -130.28, 10568.77],
        [-8512.35, -130.28, 10568.77, -8510.82, -129.74, 10568.09, -8510.96, -129.74, 10567.88],
        [-8510.96, -129.74, 10567.88, -8510.82, -129.74, 10568.09, -8507.89, -130.99, 10565.92],
        [-8510.82, -129.74, 10568.09, -8503.29, -130.99, 10573.11, -8507.89, -130.99, 10565.92]
      ]
    }],
    steps: [
      [-8513.47, -127.81, 10570.18, -8513.47, -129.1, 10570.18, -8512.03, -128.54, 10569.27]
    ],
    outline: [[-8512.67, 10571.83], [-8509.42, 10576.91], [-8503.64, 10573.04], [-8507.97, 10566.26], [-8512.21, 10568.98], [-8512.62, 10571.52], [-8515.79, 10566.49], [-8522.89, 10570.97], [-8519.59, 10576.2]],
    balconies: [
      { on: [[-8519.59, 10576.2], [-8512.49, 10571.72]], s0: 0.5, s1: 7.75, floors: [-140.23, -137.24, -134.25], depth: 1.3, rail: 'timber' },
      { on: [[-8509.42, 10576.91], [-8503.64, 10573.04]], s0: 0.5, s1: 6.25, floors: [-140.23, -137.24, -134.25], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8519.59, 10576.2], [-8512.49, 10571.72]], s: 4.2, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8507.19, 10572.11, -128.84]]
  },
  {
    // A farmhouse at Hauptstrasse 12 (three storeys) under a saddle roof (ridge −110.8; batch 7 of 11/1696/914, 134 m²);
    // the small roofs over its north corner belong to the farm beside it (the round's wa-zp), its walls set back under its
    // own roof there. No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a
    // whitewashed ground floor under dark logs, small windows with green shutters and a carved balcony are guessed after
    // the houses along the Hauptstrasse through the middle of Wiesen (about 1430–1440 m).
    id: 'w314822141', name: 'the farmhouse at Hauptstrasse 12',
    exclude: [{ x: -8510.5, z: 10486.7, r: 3 }],
    floor: -122.3, storey: 3.1, base: -123.35, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -119.2, colour: C.logs },
    parts: [
      { ring: [[-8510.21, 10478.48], [-8518.21, 10482.96], [-8511.74, 10494.69], [-8502.8, 10489.68], [-8506.64, 10482.72], [-8507.95, 10482.72]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8514.26, -110.83, 10480.17, -8514.01, -110.83, 10480.61, -8510.46, -112.29, 10478.04],
        [-8510.46, -112.29, 10478.04, -8514.01, -110.83, 10480.61, -8510.21, -112.29, 10478.48],
        [-8508.45, -112.31, 10481.55, -8510.21, -112.29, 10478.48, -8508.68, -112.22, 10481.67],
        [-8510.21, -112.29, 10478.48, -8514.01, -110.83, 10480.61, -8508.68, -112.22, 10481.67],
        [-8508.68, -112.22, 10481.67, -8514.01, -110.83, 10480.61, -8508.05, -112.23, 10482.78],
        [-8514.01, -110.83, 10480.61, -8507.54, -110.83, 10492.34, -8508.05, -112.23, 10482.78],
        [-8508.05, -112.23, 10482.78, -8507.54, -110.83, 10492.34, -8506.64, -112.65, 10482.72],
        [-8506.09, -112.82, 10482.69, -8506.64, -112.65, 10482.72, -8502.12, -112.82, 10489.87],
        [-8506.64, -112.65, 10482.72, -8507.54, -110.83, 10492.34, -8502.12, -112.82, 10489.87],
        [-8502.12, -112.82, 10489.87, -8507.54, -110.83, 10492.34, -8507.3, -110.83, 10492.77],
        [-8507.3, -110.83, 10492.77, -8507.54, -110.83, 10492.34, -8511.93, -112.71, 10495.37],
        [-8511.93, -112.71, 10495.37, -8507.54, -110.83, 10492.34, -8518.89, -112.71, 10482.77],
        [-8507.54, -110.83, 10492.34, -8514.01, -110.83, 10480.61, -8518.89, -112.71, 10482.77],
        [-8514.01, -110.83, 10480.61, -8514.26, -110.83, 10480.17, -8518.89, -112.71, 10482.77]
      ]
    }],
    outline: [[-8510.21, 10478.48], [-8518.21, 10482.96], [-8511.74, 10494.69], [-8502.8, 10489.68], [-8506.64, 10482.72], [-8507.95, 10482.72]],
    balconies: [
      { on: [[-8511.74, 10494.69], [-8502.8, 10489.68]], s0: 0.5, s1: 9.5, floors: [-119.2, -116.1], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8511.74, 10494.69], [-8502.8, 10489.68]], s: 5.12, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8512.61, 10485.02, -109.93]]
  },
  {
    // A big house below the Hauptstrasse (no entry in the register; six storeys to the valley) under two low hipped roofs
    // (ridges −102.0 and −104.0; batches 28 and 1 of 11/1696/914, 273 m² together): an old hotel or pension of about 1900
    // by its size. No photograph shows it (Mapillary has no views here; no web search for an unnamed building): pale
    // yellow render, larch boards under the roofs, green shutters and timber balconies storey over storey are guessed
    // after the hotels of about 1900 in Wiesen.
    id: 'w314822119', name: 'the big house below the Hauptstrasse',
    exclude: [{ x: -8499.4, z: 10505.4, r: 3 }, { x: -8495.3, z: 10513.2, r: 3 }],
    floor: -127.68, storey: 2.78, base: -128.73, colour: C.paleYellow, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -105.17, colour: C.larch },
    parts: [
      { ring: [[-8490.65, 10506.2], [-8494.83, 10497.96], [-8508.05, 10504.65], [-8503.87, 10512.9]], roof: 0 },
      { ring: [[-8489.86, 10505.8], [-8486.13, 10513.16], [-8500.84, 10520.61], [-8504.57, 10513.25]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8495.33, -102.04, 10513.35, -8495.53, -102.04, 10512.93, -8496.02, -102.26, 10513.18],
        [-8496.02, -102.26, 10513.18, -8495.53, -102.04, 10512.93, -8501.66, -104.08, 10511.77],
        [-8495.53, -102.04, 10512.93, -8501.42, -102.04, 10501.3, -8501.66, -104.08, 10511.77],
        [-8504.32, -105.32, 10513.12, -8503.87, -105.11, 10512.89, -8508.72, -105.32, 10504.44],
        [-8503.87, -105.11, 10512.89, -8501.66, -104.08, 10511.77, -8508.72, -105.32, 10504.44],
        [-8501.66, -104.08, 10511.77, -8501.42, -102.04, 10501.3, -8508.72, -105.32, 10504.44],
        [-8508.72, -105.32, 10504.44, -8501.42, -102.04, 10501.3, -8501.65, -102.04, 10500.85],
        [-8501.65, -102.04, 10500.85, -8501.42, -102.04, 10501.3, -8494.61, -105.32, 10497.29],
        [-8490.21, -105.32, 10505.97, -8494.61, -105.32, 10497.29, -8490.65, -105.11, 10506.2],
        [-8490.65, -105.11, 10506.2, -8494.61, -105.32, 10497.29, -8492.86, -104.08, 10507.32],
        [-8494.61, -105.32, 10497.29, -8501.42, -102.04, 10501.3, -8492.86, -104.08, 10507.32],
        [-8501.42, -102.04, 10501.3, -8495.53, -102.04, 10512.93, -8492.86, -104.08, 10507.32],
        [-8492.86, -104.08, 10507.32, -8495.53, -102.04, 10512.93, -8495.05, -102.26, 10512.69],
        [-8495.05, -102.26, 10512.69, -8495.53, -102.04, 10512.93, -8495.32, -102.04, 10513.35]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8501.66, -105.99, 10511.77, -8502.64, -103.95, 10517.06, -8496.02, -104.17, 10513.18],
        [-8502.64, -103.95, 10517.06, -8495.32, -103.95, 10513.35, -8496.02, -104.17, 10513.18],
        [-8496.02, -104.17, 10513.18, -8495.32, -103.95, 10513.35, -8495.63, -104.17, 10512.98],
        [-8495.63, -104.17, 10512.98, -8495.32, -103.95, 10513.35, -8495.53, -104.17, 10512.93],
        [-8495.53, -104.17, 10512.93, -8495.32, -103.95, 10513.35, -8495.05, -104.17, 10512.69],
        [-8495.32, -103.95, 10513.35, -8487.93, -103.95, 10509.61, -8495.05, -104.17, 10512.69],
        [-8495.05, -104.17, 10512.69, -8487.93, -103.95, 10509.61, -8492.86, -105.99, 10507.32],
        [-8492.57, -106.23, 10506.61, -8492.86, -105.99, 10507.32, -8489.64, -106.23, 10505.13],
        [-8492.86, -105.99, 10507.32, -8487.93, -103.95, 10509.61, -8489.64, -106.23, 10505.13],
        [-8489.64, -106.23, 10505.13, -8487.93, -103.95, 10509.61, -8487.48, -103.95, 10509.38],
        [-8487.48, -103.95, 10509.38, -8487.93, -103.95, 10509.61, -8485.46, -106.23, 10513.38],
        [-8487.93, -103.95, 10509.61, -8495.32, -103.95, 10513.35, -8485.46, -106.23, 10513.38],
        [-8485.46, -106.23, 10513.38, -8495.32, -103.95, 10513.35, -8501.06, -106.23, 10521.28],
        [-8495.32, -103.95, 10513.35, -8502.64, -103.95, 10517.06, -8501.06, -106.23, 10521.28],
        [-8501.06, -106.23, 10521.28, -8502.64, -103.95, 10517.06, -8503.09, -103.95, 10517.29],
        [-8503.09, -103.95, 10517.29, -8502.64, -103.95, 10517.06, -8505.24, -106.23, 10513.03],
        [-8502.64, -103.95, 10517.06, -8501.66, -105.99, 10511.77, -8505.24, -106.23, 10513.03],
        [-8501.66, -105.99, 10511.77, -8502.4, -106.23, 10511.59, -8505.24, -106.23, 10513.03]
      ]
    }],
    steps: [
      [-8495.05, -102.26, 10512.69, -8495.53, -102.04, 10512.93, -8495.53, -102.26, 10512.93],
      [-8495.53, -102.04, 10512.93, -8495.63, -102.08, 10512.98, -8495.53, -102.26, 10512.93],
      [-8495.53, -102.26, 10512.93, -8495.63, -102.08, 10512.98, -8495.63, -102.26, 10512.98],
      [-8495.63, -102.26, 10512.98, -8495.63, -102.08, 10512.98, -8496.02, -102.26, 10513.18]
    ],
    outline: [[-8490.65, 10506.2], [-8494.83, 10497.96], [-8508.05, 10504.65], [-8503.87, 10512.9], [-8504.57, 10513.25], [-8500.84, 10520.61], [-8486.13, 10513.16], [-8489.86, 10505.8]],
    balconies: [
      { on: [[-8500.84, 10520.61], [-8486.13, 10513.16]], s0: 0.5, s1: 15.75, floors: [-124.9, -122.12, -119.34, -116.56, -113.78, -111], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8494.83, 10497.96], [-8508.05, 10504.65]], s: 7.41, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8493.35, 10511.35, -103.05]]
  },
  {
    // A one-family house built in 2009 at Oberer Schluochtweg 8 (two storeys; Oberer Schluochtweg 6 in the register with
    // it) under a saddle roof (ridge −131.1; batch 8 of 11/1696/913, 84 m²). No photograph shows it (Mapillary has no
    // views here; no web search for an unnamed building): white render under a top storey of larch boards, dark frames and
    // glass balconies are guessed after the houses of today in the chalets and houses of today along the Oberer
    // Schluochtweg below the Hauptstrasse (about 1405–1420 m).
    id: 'w314822129', name: 'the house at Oberer Schluochtweg 8',
    exclude: [{ x: -8497.6, z: 10558.7, r: 3 }],
    floor: -142.74, storey: 3.13, base: -143.79, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -136.48, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-8500.42, 10564.82], [-8490.99, 10559.42], [-8494.85, 10552.68], [-8504.28, 10558.09]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8502.79, -131.09, 10561.7, -8502.35, -131.09, 10561.45, -8504.96, -133.24, 10557.9],
        [-8504.96, -133.24, 10557.9, -8502.35, -131.09, 10561.45, -8494.67, -133.24, 10552],
        [-8502.35, -131.09, 10561.45, -8492.92, -131.09, 10556.04, -8494.67, -133.24, 10552],
        [-8494.67, -133.24, 10552, -8492.92, -131.09, 10556.04, -8492.49, -131.09, 10555.8],
        [-8492.49, -131.09, 10555.8, -8492.92, -131.09, 10556.04, -8490.31, -132.83, 10559.6],
        [-8492.92, -131.09, 10556.04, -8502.35, -131.09, 10561.45, -8490.31, -132.83, 10559.6],
        [-8490.31, -132.83, 10559.6, -8502.35, -131.09, 10561.45, -8500.61, -132.83, 10565.51],
        [-8502.35, -131.09, 10561.45, -8502.79, -131.09, 10561.7, -8500.61, -132.83, 10565.51]
      ]
    }],
    outline: [[-8500.42, 10564.82], [-8490.99, 10559.42], [-8494.85, 10552.68], [-8504.28, 10558.09]],
    balconies: [
      { on: [[-8500.42, 10564.82], [-8490.99, 10559.42]], s0: 0.5, s1: 10.25, floors: [-139.61, -136.48], depth: 1.7, rail: 'glass' }
    ],
    doors: [
      { on: [[-8500.42, 10564.82], [-8490.99, 10559.42]], s: 5.43, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // The flat-roofed wing between the houses at Oberer Schluochtweg 8 and 6 (Oberer Schluochtweg 6.1, an underground
    // building of 2009 in the register: its roof stands from the slope as a garage with a terrace; −133.1, batch 23 of
    // 11/1696/913, 78 m², which holds OpenStreetMap's w1531560677 too, in no list of the round). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): white render, garage doors to the lane and the
    // terrace's railing are guessed.
    id: 'w1071408212', name: 'the garage wing at Oberer Schluochtweg 6.1',
    exclude: [{ x: -8487.4, z: 10551.9, r: 3 }],
    floor: -142.63, storey: 3.04, base: -143.68, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    also: ['w1531560677'],
    winUpTo: -139.59,
    parts: [
      { ring: [[-8483.22, 10545.88], [-8494.24, 10552.52], [-8490.97, 10557.95], [-8480.55, 10551.67]], top: -133.2, railing: [0.13, 0.068, 0.036] }
    ],
    roofs: [],
    outline: [[-8483.22, 10545.88], [-8494.24, 10552.52], [-8490.97, 10557.95], [-8480.55, 10551.67]],
    doors: [
      { on: [[-8490.97, 10557.95], [-8480.55, 10551.67]], s: 3.04, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-8490.97, 10557.95], [-8480.55, 10551.67]], s: 9.12, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A small stable on the meadow above Riedweg 25 (OpenStreetMap's w317338752, in no list of the round (under 50 m²
    // there), its streamed volume would stand as a generic box among the rebuilt houses: batch 16 of 11/1694/913, 25 m²,
    // ridge −59.5). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): grey
    // weathered logs over a rubble foot and a hay door are guessed after the stables on the meadows round Wiesen.
    id: 'w317338752', name: 'the stable above Riedweg 25',
    exclude: [{ x: -8845.7, z: 10558.7, r: 3 }],
    floor: -68.08, storey: 2.65, base: -69.13, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -65.43, colour: C.greyLogs },
    winUpTo: -65.43,
    parts: [
      { ring: [[-8842.23, 10559.47], [-8844.99, 10555.32], [-8849.14, 10558.07], [-8846.37, 10562.23]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8843.89, -59.52, 10561.48, -8844.3, -59.52, 10560.86, -8846.58, -60.56, 10563.27],
        [-8844.3, -59.52, 10560.86, -8847.07, -59.52, 10556.7, -8846.58, -60.56, 10563.27],
        [-8846.58, -60.56, 10563.27, -8847.07, -59.52, 10556.7, -8850.18, -60.56, 10557.87],
        [-8850.18, -60.56, 10557.87, -8847.07, -59.52, 10556.7, -8847.48, -59.52, 10556.07],
        [-8847.48, -59.52, 10556.07, -8847.07, -59.52, 10556.7, -8844.78, -60.56, 10554.28],
        [-8844.78, -60.56, 10554.28, -8847.07, -59.52, 10556.7, -8841.19, -60.56, 10559.68],
        [-8847.07, -59.52, 10556.7, -8844.3, -59.52, 10560.86, -8841.19, -60.56, 10559.68],
        [-8844.3, -59.52, 10560.86, -8843.89, -59.52, 10561.48, -8841.19, -60.56, 10559.68]
      ]
    }],
    outline: [[-8842.23, 10559.47], [-8844.99, 10555.32], [-8849.14, 10558.07], [-8846.37, 10562.23]],
    doors: [
      { on: [[-8844.99, 10555.32], [-8849.14, 10558.07]], s: 2.49, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A garage dug into the slope below Riedweg 27 (OpenStreetMap's w1332827044, in no list of the round (under 50 m²
    // there), its streamed volume would stand as a generic box among the rebuilt houses: batch 15 of 11/1694/913, 62 m²,
    // its flat roof at −79.5, under a metre over the ground uphill). No photograph shows it (Mapillary has no views here;
    // no web search for an unnamed building): white render and a grey door to the valley are guessed.
    id: 'w1332827044', name: 'the garage below Riedweg 27',
    exclude: [{ x: -8801.2, z: 10569.4, r: 3 }],
    floor: -82.77, storey: 3.02, base: -83.82, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -79.75,
    parts: [
      { ring: [[-8800.08, 10564.03], [-8807.37, 10570.29], [-8803.37, 10574.94], [-8795.06, 10567.81], [-8796.6, 10566.01], [-8797.58, 10566.87]], top: -79.45 }
    ],
    roofs: [],
    outline: [[-8800.08, 10564.03], [-8807.37, 10570.29], [-8803.37, 10574.94], [-8795.06, 10567.81], [-8796.6, 10566.01], [-8797.58, 10566.87]],
    doors: [
      { on: [[-8803.37, 10574.94], [-8795.06, 10567.81]], s: 5.47, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A small barn between the stables at Aussergasse 3a and 6.2 (OpenStreetMap's w1531561364, in no list of the round
    // (under 50 m² there), its streamed volume would stand as a generic box among the rebuilt houses: batch 9 of
    // 11/1695/913, 31 m², ridge −111.6). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): grey weathered boards over a rubble foot and a door are guessed after the barns of the lane.
    id: 'w1531561364', name: 'the barn between Aussergasse 3a and 6.2',
    exclude: [{ x: -8677.1, z: 10580.5, r: 3 }],
    floor: -123.29, storey: 3.3, base: -124.34, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -119.99, colour: C.greyLogs },
    winUpTo: -119.99,
    parts: [
      { ring: [[-8674.73, 10583.71], [-8672.29, 10580.34], [-8678.3, 10576], [-8680.74, 10579.37]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8674.73, -112.82, 10583.71, -8675.02, -111.64, 10578.37, -8677.46, -111.64, 10581.74],
        [-8677.46, -111.64, 10581.74, -8675.02, -111.64, 10578.37, -8680.74, -112.76, 10579.37],
        [-8682.31, -112.76, 10581.55, -8680.74, -112.76, 10579.37, -8682.72, -112.89, 10581.26],
        [-8682.72, -112.89, 10581.26, -8680.74, -112.76, 10579.37, -8678.41, -112.89, 10575.3],
        [-8680.74, -112.76, 10579.37, -8675.02, -111.64, 10578.37, -8678.41, -112.89, 10575.3],
        [-8678.41, -112.89, 10575.3, -8675.02, -111.64, 10578.37, -8674.73, -111.64, 10577.96],
        [-8674.73, -111.64, 10577.96, -8675.02, -111.64, 10578.37, -8671.59, -113, 10580.23],
        [-8671.59, -113, 10580.23, -8675.02, -111.64, 10578.37, -8674.03, -113, 10583.61],
        [-8675.02, -111.64, 10578.37, -8674.73, -112.82, 10583.71, -8674.03, -113, 10583.61],
        [-8674.03, -113, 10583.61, -8674.73, -112.82, 10583.71, -8675.36, -112.98, 10585.37],
        [-8674.73, -112.82, 10583.71, -8676.06, -112.8, 10585.48, -8675.36, -112.98, 10585.37],
        [-8676.06, -112.8, 10585.48, -8675.67, -112.97, 10585.76, -8675.36, -112.98, 10585.37]
      ]
    }],
    outline: [[-8674.73, 10583.71], [-8672.29, 10580.34], [-8678.3, 10576], [-8680.74, 10579.37]],
    doors: [
      { on: [[-8678.3, 10576], [-8680.74, 10579.37]], s: 2.08, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-8680.74, 10579.37], [-8674.73, 10583.71]], s: 3.71, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A woodshed north of the farmhouse at Aussergasse 6 (OpenStreetMap's w314824304, in no list of the round (under 50 m²
    // there), its streamed volume would stand as a generic box among the rebuilt houses: batch 6 of 11/1695/914, 14 m²,
    // ridge −103.2). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): grey
    // weathered boards on a stone foot and a door are guessed after the woodsheds round Wiesen.
    id: 'w314824304', name: 'the woodshed by Aussergasse 6',
    exclude: [{ x: -8655.7, z: 10542.8, r: 3 }],
    floor: -111.39, storey: 3.3, base: -112.44, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -108.09, colour: C.greyLogs },
    winUpTo: -108.09,
    parts: [
      { ring: [[-8655.41, 10545.42], [-8653.19, 10542.03], [-8656.2, 10540.3], [-8658.31, 10543.52]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8656.9, -103.17, 10544.45, -8654.74, -103.17, 10541.14, -8656.34, -104.12, 10539.64],
        [-8656.34, -104.12, 10539.64, -8654.74, -103.17, 10541.14, -8654.46, -103.17, 10540.72],
        [-8654.46, -103.17, 10540.72, -8654.74, -103.17, 10541.14, -8652.48, -104.13, 10541.86],
        [-8652.48, -104.13, 10541.86, -8654.74, -103.17, 10541.14, -8655.26, -104.13, 10546.12],
        [-8654.74, -103.17, 10541.14, -8656.9, -103.17, 10544.45, -8655.26, -104.13, 10546.12],
        [-8655.26, -104.13, 10546.12, -8656.9, -103.17, 10544.45, -8657.17, -103.17, 10544.86],
        [-8657.17, -103.17, 10544.86, -8656.9, -103.17, 10544.45, -8659, -104.13, 10543.67],
        [-8656.9, -103.17, 10544.45, -8656.34, -104.12, 10539.64, -8659, -104.13, 10543.67]
      ]
    }],
    outline: [[-8655.41, 10545.42], [-8653.19, 10542.03], [-8656.2, 10540.3], [-8658.31, 10543.52]],
    doors: [
      { on: [[-8655.41, 10545.42], [-8653.19, 10542.03]], s: 2.03, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A garage east of the Casa Ducan (OpenStreetMap's w1333444005, in no list of the round (under 50 m² there), its
    // streamed volume would stand as a generic box among the rebuilt houses: batch 22 of 11/1696/913, 34 m², its flat roof
    // at −137.8). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): white
    // render and a grey door are guessed.
    id: 'w1333444005', name: 'the garage by Oberer Schluochtweg 10',
    exclude: [{ x: -8518.4, z: 10580.4, r: 3 }],
    floor: -143.34, storey: 2.65, base: -144.39, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -140.69,
    parts: [
      { ring: [[-8516.61, 10576.5], [-8522.72, 10580.42], [-8520.19, 10584.36], [-8514.08, 10580.44]], top: -137.77 }
    ],
    roofs: [],
    outline: [[-8516.61, 10576.5], [-8522.72, 10580.42], [-8520.19, 10584.36], [-8514.08, 10580.44]],
    doors: [
      { on: [[-8520.19, 10584.36], [-8514.08, 10580.44]], s: 3.63, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  }
];
lowerHouses('oberer-schluochtweg', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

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
  riedweg: [-8790, -66, 10620, -8825, -76, 10585],
  aussergasse: [-8650, -105, 10610, -8685, -112, 10575],
  bellevue: [-8525, -108, 10522, -8560, -106, 10534],
  obererSchluochtweg: [-8520, -130, 10620, -8545, -138, 10590]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
