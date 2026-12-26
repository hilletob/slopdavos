// The houses, barns and huts of Langwies west (js/schluochtstrasse.js), grouped by hamlet: at the Wiselti, the village's
// west end, the 50 m shooting range's hut, the farmhouses, the stable and the chalets of the Wiseltistrasse (2–20) and a
// barn below it; on the Arosastrasse the row of the Bambi and the house at number 33 and the Schneggahüsli; in the Schluocht
// above the village the chalets, holiday houses and houses of today of the Schluochtstrasse (3–40) and the Schluochtweg
// (1–3), the Sunnehalda, the Gada, the Diana, the Chalet Sonnenschein, the Haus Murmeli, the Mattlihaus, the Chalet Gamosch,
// the carport at 2.1, the garages and two outbuildings OpenStreetMap does not have, and the barn Neben der Schluocht;
// higher up the Walser farms of the Pirigenstrasse (8–16) at Uf brochna Gada and the barns above them, the holiday house
// and its stable at Pirigenstrasse 46 by the Schluocht and the barn on the Dürrmatta: the round's buildings (qa-a … qa-zr)
// by hand in one module.
// Each its surveyed volumes, its roofs and its look. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
//
// Photographs: Mapillary has no views of any of them, and the web image search could not be run this round (its helper was
// gone), so every look here is guessed after its hamlet's style (said at each house); the shapes and heights are the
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
  // (the dark, warm grey rubble of the sockets the houses on the steep slope stand on)
  rubble: [0.13, 0.12, 0.1],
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
    // The shooting house of the 50 m range at the Wiselti, swisstopo's "Langwies Schluocht 50m" (the register has no entry
    // for it; ridge -169.7; batch 1 of 11/1692/1037, 52 m², a long low hut under one shallow roof). No photograph shows it
    // (Mapillary has no views here, and no web image search could be run this round): grey weathered boards over a
    // rendered foot, a row of windows to the range and a roof of grey sheet are guessed.
    id: 'w331946309', name: 'the Schützenhaus Langwies Schluocht',
    exclude: [{ x: -9478.4, z: -2688.6, r: 3 }],
    floor: -181.98, storey: 2.88, base: -183.03, colour: C.offWhite, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: -179.1, colour: C.greyLogs },
    winUpTo: -179.1,
    parts: [
      { ring: [[-9472.61, -2686.68], [-9472.97, -2691.28], [-9484.24, -2690.39], [-9483.88, -2685.79]], roof: 0 },
      { ring: [[-9472.97, -2691.28], [-9484.64, -2690.36], [-9484.67, -2690.76], [-9473, -2691.68]], top: -173.34, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9484.27, -2690.79], [-9483.85, -2685.39], [-9484.25, -2685.36], [-9484.67, -2690.76]], top: -173.34, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9484.28, -2685.76], [-9472.61, -2686.68], [-9472.58, -2686.28], [-9484.25, -2685.36]], top: -173.34, closed: true, colour: C.rubble, timber: 'none', socket: true }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9484.89, -169.72, -2689.12, -9484.14, -169.72, -2689.18, -9485.04, -170.2, -2691.08],
        [-9484.14, -169.72, -2689.18, -9472.88, -169.72, -2690.07, -9485.04, -170.2, -2691.08],
        [-9485.04, -170.2, -2691.08, -9472.88, -169.72, -2690.07, -9472.28, -170.2, -2692.09],
        [-9472.28, -170.2, -2692.09, -9472.88, -169.72, -2690.07, -9472.13, -169.72, -2690.13],
        [-9472.13, -169.72, -2690.13, -9472.88, -169.72, -2690.07, -9471.8, -170.2, -2685.99],
        [-9471.8, -170.2, -2685.99, -9472.88, -169.72, -2690.07, -9484.56, -170.2, -2684.98],
        [-9472.88, -169.72, -2690.07, -9484.14, -169.72, -2689.18, -9484.56, -170.2, -2684.98],
        [-9484.14, -169.72, -2689.18, -9484.89, -169.72, -2689.12, -9484.56, -170.2, -2684.98]
      ]
    }],
    outline: [[-9473, -2691.68], [-9484.67, -2690.76], [-9484.25, -2685.36], [-9472.58, -2686.28]],
    doors: [
      { on: [[-9472.61, -2686.68], [-9472.97, -2691.28]], s: 2.31, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9480.35, -2688.58, -168.82]]
  },
  {
    // A chalet of 1971–80 at Wiseltistrasse 20 (two storeys in the Swiss building register; ridge -157.9; batch 13 of
    // 11/1693/1036, 77 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): white render under larch boards, brown shutters and a timber balcony to the valley are guessed after the
    // farmhouses and chalets of the Wiselti at the west end of Langwies (whitewashed ground floors under dark logs or
    // larch boards, green or brown shutters, timber balconies to the valley, roofs of grey slabs or dark sheet).
    id: 'w396475674', name: 'the chalet at Wiseltistrasse 20',
    exclude: [{ x: -9404.1, z: -2676.2, r: 3 }],
    floor: -170.23, storey: 2.65, base: -171.28, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -162.28, colour: C.larch },
    parts: [
      { ring: [[-9401.19, -2681.72], [-9408.77, -2680.41], [-9407.45, -2670.65], [-9399.51, -2672.03]], roof: 0 },
      { ring: [[-9407.45, -2670.65], [-9399.12, -2672.1], [-9399.05, -2671.7], [-9407.38, -2670.26]], top: -167.58, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9399.44, -2671.64], [-9401.19, -2681.72], [-9400.8, -2681.79], [-9399.05, -2671.7]], top: -167.58, closed: true, colour: C.rubble, timber: 'none', socket: true }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9405.43, -157.9, -2682.51, -9405.17, -157.9, -2681.03, -9399.97, -160.36, -2683.45],
        [-9399.97, -160.36, -2683.45, -9405.17, -157.9, -2681.03, -9397.78, -160.36, -2670.81],
        [-9405.17, -157.9, -2681.03, -9403.49, -157.9, -2671.33, -9397.78, -160.36, -2670.81],
        [-9397.78, -160.36, -2670.81, -9403.49, -157.9, -2671.33, -9403.24, -157.9, -2669.86],
        [-9403.24, -157.9, -2669.86, -9403.49, -157.9, -2671.33, -9408.74, -160.37, -2668.91],
        [-9408.74, -160.37, -2668.91, -9403.49, -157.9, -2671.33, -9410.44, -160.15, -2681.64],
        [-9403.49, -157.9, -2671.33, -9405.17, -157.9, -2681.03, -9410.44, -160.15, -2681.64],
        [-9405.17, -157.9, -2681.03, -9405.43, -157.9, -2682.51, -9410.44, -160.15, -2681.64]
      ]
    }],
    outline: [[-9408.77, -2680.41], [-9407.45, -2670.65], [-9407.38, -2670.26], [-9399.05, -2671.7], [-9400.8, -2681.79]],
    balconies: [
      { on: [[-9399.51, -2672.03], [-9401.19, -2681.72]], s0: 0.5, s1: 9.25, floors: [-167.58, -164.93, -162.28], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9401.19, -2681.72], [-9408.77, -2680.41]], s: 3.85, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9405.55, -2677.93, -157]]
  },
  {
    // A Walser farmhouse of before 1919 at Wiseltistrasse 19 (two storeys in the Swiss building register; ridge -163.6;
    // batch 12 of 11/1693/1036, 94 m²). No photograph shows it (Mapillary has no views here, and no web image search could
    // be run this round): a whitewashed ground floor under dark logs, green shutters and a carved balcony to the valley
    // are guessed after the farmhouses and chalets of the Wiselti at the west end of Langwies (whitewashed ground floors
    // under dark logs or larch boards, green or brown shutters, timber balconies to the valley, roofs of grey slabs or
    // dark sheet).
    id: 'w396475675', name: 'the farmhouse at Wiseltistrasse 19',
    exclude: [{ x: -9387, z: -2667.4, r: 3 }],
    floor: -177.34, storey: 2.83, base: -178.39, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -174.51, colour: C.logs },
    parts: [
      { ring: [[-9382.14, -2667.22], [-9383.57, -2671.71], [-9382.21, -2672.14], [-9382.98, -2674.54], [-9392.39, -2671.55], [-9391.73, -2669.48], [-9391.04, -2669.7], [-9388.04, -2660.3], [-9381.61, -2662.35], [-9382.73, -2667.03]], roof: 0 },
      { ring: [[-9382.14, -2667.22], [-9383.57, -2671.71], [-9383.19, -2671.83], [-9381.76, -2667.34]], top: -171.68, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9391.04, -2669.7], [-9387.92, -2659.92], [-9388.3, -2659.8], [-9391.42, -2669.58]], top: -171.68, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9388.42, -2660.18], [-9381.23, -2662.47], [-9381.11, -2662.09], [-9388.3, -2659.8]], top: -171.68, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9381.52, -2661.96], [-9382.73, -2667.03], [-9382.34, -2667.12], [-9381.13, -2662.05]], top: -171.68, closed: true, colour: C.rubble, timber: 'none', socket: true }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9393.64, -165.88, -2672.2, -9387.91, -163.61, -2672.98, -9388.21, -163.61, -2673.93],
        [-9388.21, -163.61, -2673.93, -9387.91, -163.61, -2672.98, -9382.33, -166.07, -2675.8],
        [-9380.96, -166.07, -2671.49, -9382.33, -166.07, -2675.8, -9382.32, -165.5, -2671.06],
        [-9382.33, -166.07, -2675.8, -9387.91, -163.61, -2672.98, -9382.32, -165.5, -2671.06],
        [-9380.89, -165.5, -2666.57, -9382.32, -165.5, -2671.06, -9381.54, -165.23, -2666.36],
        [-9382.32, -165.5, -2671.06, -9387.91, -163.61, -2672.98, -9381.54, -165.23, -2666.36],
        [-9387.91, -163.61, -2672.98, -9384.25, -163.61, -2661.51, -9381.54, -165.23, -2666.36],
        [-9381.54, -165.23, -2666.36, -9384.25, -163.61, -2661.51, -9380.42, -165.09, -2661.68],
        [-9380.42, -165.09, -2661.68, -9384.25, -163.61, -2661.51, -9383.95, -163.61, -2660.55],
        [-9383.95, -163.61, -2660.55, -9384.25, -163.61, -2661.51, -9388.69, -165.6, -2659.04],
        [-9388.69, -165.6, -2659.04, -9384.25, -163.61, -2661.51, -9391.69, -165.59, -2668.45],
        [-9384.25, -163.61, -2661.51, -9387.91, -163.61, -2672.98, -9391.69, -165.59, -2668.45],
        [-9387.91, -163.61, -2672.98, -9393.64, -165.88, -2672.2, -9391.69, -165.59, -2668.45],
        [-9391.69, -165.59, -2668.45, -9393.64, -165.88, -2672.2, -9392.38, -165.88, -2668.23]
      ]
    }],
    outline: [[-9383.19, -2671.83], [-9382.21, -2672.14], [-9382.98, -2674.54], [-9392.39, -2671.55], [-9391.73, -2669.48], [-9391.42, -2669.58], [-9388.3, -2659.8], [-9381.51, -2661.96], [-9381.13, -2662.05], [-9381.14, -2662.08], [-9381.11, -2662.09], [-9381.23, -2662.47], [-9382.34, -2667.12], [-9382.73, -2667.03], [-9381.76, -2667.34]],
    balconies: [
      { on: [[-9388.04, -2660.3], [-9381.61, -2662.35]], s0: 1, s1: 5.5, floors: [-174.51], depth: 1.1, rail: 'carved' },
      { on: [[-9388.04, -2660.3], [-9381.61, -2662.35]], s0: 0.5, s1: 6, floors: [-171.68, -168.85], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-9382.98, -2674.54], [-9392.39, -2671.55]], s: 4.94, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9387.58, -2668.97, -162.71]]
  },
  {
    // The farm's stable of before 1919 east of the farmhouse at Wiseltistrasse 19 (the register gives it the house's
    // number; ridge -167.9; batch 10 of 11/1693/1036, 37 m²). No photograph shows it (Mapillary has no views here, and no
    // web image search could be run this round): dark boards over a whitewashed rubble foot with a row of small stable
    // windows and a hay door are guessed after the farmhouses and chalets of the Wiselti at the west end of Langwies
    // (whitewashed ground floors under dark logs or larch boards, green or brown shutters, timber balconies to the valley,
    // roofs of grey slabs or dark sheet).
    id: 'w396475678', name: 'the stable at Wiseltistrasse 19',
    exclude: [{ x: -9377.5, z: -2669.3, r: 3 }],
    floor: -178.53, storey: 2.97, base: -179.58, colour: C.offWhite, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -175.56, colour: C.barn },
    winUpTo: -175.56,
    parts: [
      { ring: [[-9373.58, -2667.45], [-9375.1, -2672.81], [-9381.46, -2671.01], [-9379.94, -2665.64]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9378.36, -167.87, -2672.67, -9378.15, -167.87, -2671.95, -9374.59, -169.43, -2673.74],
        [-9374.59, -169.43, -2673.74, -9378.15, -167.87, -2671.95, -9372.66, -169.43, -2666.93],
        [-9378.15, -167.87, -2671.95, -9376.63, -167.87, -2666.58, -9372.66, -169.43, -2666.93],
        [-9372.66, -169.43, -2666.93, -9376.63, -167.87, -2666.58, -9376.42, -167.87, -2665.86],
        [-9376.42, -167.87, -2665.86, -9376.63, -167.87, -2666.58, -9380.45, -169.57, -2664.72],
        [-9376.63, -167.87, -2666.58, -9378.15, -167.87, -2671.95, -9380.45, -169.57, -2664.72],
        [-9380.45, -169.57, -2664.72, -9378.15, -167.87, -2671.95, -9382.39, -169.57, -2671.52],
        [-9378.15, -167.87, -2671.95, -9378.36, -167.87, -2672.67, -9382.39, -169.57, -2671.52]
      ]
    }],
    outline: [[-9373.58, -2667.45], [-9375.1, -2672.81], [-9381.46, -2671.01], [-9379.94, -2665.64]],
    doors: [
      { on: [[-9375.1, -2672.81], [-9381.46, -2671.01]], s: 3.3, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-9379.94, -2665.64], [-9373.58, -2667.45]], s: 3.31, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A Walser farmhouse of before 1919 at Wiseltistrasse 15 (two storeys in the Swiss building register; ridge -159.5;
    // batches 7 of 11/1693/1036, 7 of 11/1693/1037, 76 m², its two halves under two roofs stepping down the slope). No
    // photograph shows it (Mapillary has no views here, and no web image search could be run this round): a whitewashed
    // ground floor under dark logs, brown shutters and a carved balcony to the valley are guessed after the farmhouses and
    // chalets of the Wiselti at the west end of Langwies (whitewashed ground floors under dark logs or larch boards, green
    // or brown shutters, timber balconies to the valley, roofs of grey slabs or dark sheet).
    id: 'w396475680', name: 'the farmhouse at Wiseltistrasse 15',
    exclude: [{ x: -9362.2, z: -2676.6, r: 3 }, { x: -9363.7, z: -2680.5, r: 3 }],
    floor: -182.34, storey: 3.05, base: -183.39, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -179.29, colour: C.logs },
    parts: [
      { ring: [[-9359.59, -2679.33], [-9357.73, -2674.36], [-9364.17, -2671.94], [-9366.03, -2676.91]], roof: 0 },
      { ring: [[-9359.16, -2679.49], [-9360.95, -2684.27], [-9368.27, -2681.53], [-9366.48, -2676.74]], roof: 1 },
      { ring: [[-9366.03, -2676.91], [-9364.03, -2671.57], [-9364.4, -2671.43], [-9366.4, -2676.77]], top: -176.24, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9364.54, -2671.8], [-9357.36, -2674.5], [-9357.21, -2674.13], [-9364.4, -2671.42]], top: -176.24, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9357.59, -2673.99], [-9359.59, -2679.33], [-9359.22, -2679.47], [-9357.22, -2674.13]], top: -176.24, closed: true, colour: C.rubble, timber: 'none', socket: true }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9360.3, -170.37, -2673.39, -9362.88, -170.37, -2680.28, -9364.61, -171.53, -2677.45],
        [-9364.61, -171.53, -2677.45, -9362.88, -170.37, -2680.28, -9363.36, -170.6, -2680.1],
        [-9363.36, -170.6, -2680.1, -9362.88, -170.37, -2680.28, -9363.06, -170.37, -2680.75],
        [-9363.06, -170.37, -2680.75, -9362.88, -170.37, -2680.28, -9362.55, -170.6, -2680.41],
        [-9362.55, -170.6, -2680.41, -9362.88, -170.37, -2680.28, -9360.45, -171.53, -2679],
        [-9362.88, -170.37, -2680.28, -9360.3, -170.37, -2673.39, -9360.45, -171.53, -2679],
        [-9360.06, -172.4, -2681.88, -9359.16, -172.4, -2679.49, -9360.02, -172.42, -2681.89],
        [-9360.02, -172.42, -2681.89, -9359.16, -172.4, -2679.49, -9357.08, -172.42, -2674.06],
        [-9359.16, -172.4, -2679.49, -9359.59, -172.11, -2679.33, -9357.08, -172.42, -2674.06],
        [-9359.59, -172.11, -2679.33, -9360.45, -171.53, -2679, -9357.08, -172.42, -2674.06],
        [-9360.45, -171.53, -2679, -9360.3, -170.37, -2673.39, -9357.08, -172.42, -2674.06],
        [-9357.08, -172.42, -2674.06, -9360.3, -170.37, -2673.39, -9360.12, -170.37, -2672.92],
        [-9360.12, -170.37, -2672.92, -9360.3, -170.37, -2673.39, -9364.46, -172.43, -2671.3],
        [-9360.3, -170.37, -2673.39, -9364.61, -171.53, -2677.45, -9364.46, -172.43, -2671.3],
        [-9364.61, -171.53, -2677.45, -9366.03, -172.2, -2676.91, -9364.46, -172.43, -2671.3],
        [-9366.03, -172.2, -2676.91, -9366.48, -172.42, -2676.74, -9364.46, -172.43, -2671.3],
        [-9367.4, -172.42, -2679.13, -9366.48, -172.42, -2676.74, -9367.38, -172.41, -2679.13],
        [-9364.46, -172.43, -2671.3, -9366.48, -172.42, -2676.74, -9367.4, -172.42, -2679.13]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-9359.9, -159.48, -2681.94, -9360.06, -159.48, -2681.88, -9358.81, -159.89, -2681.39],
        [-9359.43, -161.1, -2678.32, -9357.88, -161.1, -2678.9, -9360.45, -160.64, -2679],
        [-9357.88, -161.1, -2678.9, -9358.81, -159.89, -2681.39, -9360.45, -160.64, -2679],
        [-9358.81, -159.89, -2681.39, -9360.06, -159.48, -2681.88, -9360.45, -160.64, -2679],
        [-9360.45, -160.64, -2679, -9360.06, -159.48, -2681.88, -9362.55, -159.71, -2680.41],
        [-9360.06, -159.48, -2681.88, -9363.06, -159.49, -2680.75, -9362.55, -159.71, -2680.41],
        [-9362.55, -159.71, -2680.41, -9363.06, -159.49, -2680.75, -9363.36, -159.71, -2680.1],
        [-9363.06, -159.49, -2680.75, -9367.38, -159.49, -2679.13, -9363.36, -159.71, -2680.1],
        [-9363.36, -159.71, -2680.1, -9367.38, -159.49, -2679.13, -9364.61, -160.64, -2677.45],
        [-9364.61, -160.64, -2677.45, -9367.38, -159.49, -2679.13, -9365.21, -161.1, -2676.15],
        [-9365.21, -161.1, -2676.15, -9367.38, -159.49, -2679.13, -9367.06, -161.1, -2675.46],
        [-9367.06, -161.1, -2675.46, -9367.38, -159.49, -2679.13, -9367.98, -159.92, -2677.89],
        [-9367.38, -159.49, -2679.13, -9367.48, -159.49, -2679.1, -9367.98, -159.92, -2677.89],
        [-9367.98, -159.92, -2677.89, -9367.48, -159.49, -2679.1, -9368.65, -159.92, -2679.68],
        [-9367.48, -159.49, -2679.1, -9367.38, -159.49, -2679.13, -9368.65, -159.92, -2679.68],
        [-9368.65, -159.92, -2679.68, -9367.38, -159.49, -2679.13, -9369.56, -161.1, -2682.11],
        [-9367.38, -159.49, -2679.13, -9363.06, -159.49, -2680.75, -9369.56, -161.1, -2682.11],
        [-9369.56, -161.1, -2682.11, -9363.06, -159.49, -2680.75, -9360.37, -161.1, -2685.55],
        [-9363.06, -159.49, -2680.75, -9360.06, -159.48, -2681.88, -9360.37, -161.1, -2685.55],
        [-9360.37, -161.1, -2685.55, -9360.06, -159.48, -2681.88, -9359.44, -159.89, -2683.06],
        [-9360.06, -159.48, -2681.88, -9359.9, -159.48, -2681.94, -9359.44, -159.89, -2683.06],
        [-9359.9, -159.48, -2681.94, -9358.81, -159.89, -2681.39, -9359.44, -159.89, -2683.06]
      ]
    }],
    steps: [
      [-9362.88, -170.37, -2680.28, -9362.55, -170.6, -2680.41, -9363.36, -170.6, -2680.1]
    ],
    outline: [[-9359.16, -2679.49], [-9360.95, -2684.27], [-9368.27, -2681.53], [-9366.48, -2676.74], [-9366.4, -2676.77], [-9364.4, -2671.43], [-9357.21, -2674.13], [-9357.36, -2674.5], [-9359.22, -2679.47]],
    doors: [
      { on: [[-9360.95, -2684.27], [-9368.27, -2681.53]], s: 3.91, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9362.87, -2681.79, -158.58]]
  },
  {
    // A chalet of 1961–70 at Wiseltistrasse 8 (two storeys in the Swiss building register; ridge -157.3; batch 6 of
    // 11/1693/1037, 91 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): cream render under larch boards, green shutters and a timber balcony to the valley are guessed after the
    // farmhouses and chalets of the Wiselti at the west end of Langwies (whitewashed ground floors under dark logs or
    // larch boards, green or brown shutters, timber balconies to the valley, roofs of grey slabs or dark sheet).
    id: 'w396475681', name: 'the chalet at Wiseltistrasse 8',
    exclude: [{ x: -9348.1, z: -2711.2, r: 3 }],
    floor: -167.67, storey: 2.77, base: -168.72, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -162.13, colour: C.larch },
    parts: [
      { ring: [[-9341.89, -2708.57], [-9345.38, -2717.27], [-9354.34, -2713.68], [-9350.85, -2704.97]], roof: 0 },
      { ring: [[-9341.74, -2708.2], [-9345.38, -2717.27], [-9345.01, -2717.42], [-9341.37, -2708.35]], top: -164.9, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9354.34, -2713.68], [-9350.7, -2704.6], [-9351.07, -2704.45], [-9354.71, -2713.53]], top: -164.9, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9351.22, -2704.82], [-9341.52, -2708.72], [-9341.37, -2708.35], [-9351.07, -2704.45]], top: -164.9, closed: true, colour: C.rubble, timber: 'none', socket: true }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9346.5, -157.35, -2706.72, -9349.99, -157.35, -2715.42, -9355.64, -159.34, -2714.23],
        [-9355.64, -159.34, -2714.23, -9349.99, -157.35, -2715.42, -9350.36, -157.35, -2716.35],
        [-9350.36, -157.35, -2716.35, -9349.99, -157.35, -2715.42, -9344.83, -159.34, -2718.57],
        [-9349.99, -157.35, -2715.42, -9346.5, -157.35, -2706.72, -9344.83, -159.34, -2718.57],
        [-9344.83, -159.34, -2718.57, -9346.5, -157.35, -2706.72, -9340.59, -159.34, -2708.02],
        [-9340.59, -159.34, -2708.02, -9346.5, -157.35, -2706.72, -9346.12, -157.35, -2705.8],
        [-9346.12, -157.35, -2705.8, -9346.5, -157.35, -2706.72, -9351.41, -159.34, -2703.68],
        [-9346.5, -157.35, -2706.72, -9355.64, -159.34, -2714.23, -9351.41, -159.34, -2703.68]
      ]
    }],
    outline: [[-9354.71, -2713.53], [-9351.07, -2704.45], [-9341.37, -2708.35], [-9345.01, -2717.42]],
    balconies: [
      { on: [[-9350.85, -2704.97], [-9341.89, -2708.57]], s0: 1.75, s1: 9, floors: [-164.9], depth: 1.3, rail: 'timber' },
      { on: [[-9350.85, -2704.97], [-9341.89, -2708.57]], s0: 0.5, s1: 9, floors: [-162.13], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9345.38, -2717.27], [-9354.34, -2713.68]], s: 4.83, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9349.71, -2712.32, -156.45]]
  },
  {
    // A house of 1996–2000 at Wiseltistrasse 2 (three storeys in the Swiss building register; ridge -151.1; batch 0 of
    // 11/1693/1037, 89 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): white render under a top storey of larch boards, dark frames and timber balconies to the valley are guessed
    // after the houses of today in the village.
    id: 'w396475685', name: 'the house at Wiseltistrasse 2',
    exclude: [{ x: -9333.5, z: -2737.8, r: 3 }],
    floor: -163.98, storey: 3.3, base: -165.03, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -157.38, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-9326.72, -2735.81], [-9330.19, -2743.72], [-9340.32, -2739.27], [-9338.92, -2736.09], [-9337.81, -2736.58], [-9335.74, -2731.85]], roof: 0 },
      { ring: [[-9326.56, -2735.44], [-9330.19, -2743.72], [-9329.82, -2743.88], [-9326.19, -2735.6]], top: -157.38, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9337.81, -2736.58], [-9335.58, -2731.48], [-9335.95, -2731.32], [-9338.18, -2736.42]], top: -157.38, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9336.11, -2731.69], [-9326.35, -2735.97], [-9326.19, -2735.6], [-9335.95, -2731.32]], top: -157.38, closed: true, colour: C.rubble, timber: 'none', socket: true }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9341.64, -153.92, -2739.78, -9334.49, -151.08, -2741.83, -9334.89, -151.08, -2742.74],
        [-9334.89, -151.08, -2742.74, -9334.49, -151.08, -2741.83, -9329.67, -153.83, -2745.03],
        [-9334.49, -151.08, -2741.83, -9331.02, -151.08, -2733.92, -9329.67, -153.83, -2745.03],
        [-9329.67, -153.83, -2745.03, -9331.02, -151.08, -2733.92, -9325.4, -153.83, -2735.3],
        [-9325.4, -153.83, -2735.3, -9331.02, -151.08, -2733.92, -9330.62, -151.08, -2733],
        [-9330.62, -151.08, -2733, -9331.02, -151.08, -2733.92, -9336.25, -153.46, -2730.53],
        [-9336.25, -153.46, -2730.53, -9331.02, -151.08, -2733.92, -9338.33, -153.46, -2735.26],
        [-9331.02, -151.08, -2733.92, -9334.49, -151.08, -2741.83, -9338.33, -153.46, -2735.26],
        [-9334.49, -151.08, -2741.83, -9341.64, -153.92, -2739.78, -9338.33, -153.46, -2735.26],
        [-9338.33, -153.46, -2735.26, -9341.64, -153.92, -2739.78, -9339.44, -153.92, -2734.77]
      ]
    }],
    outline: [[-9340.32, -2739.27], [-9338.92, -2736.09], [-9338.18, -2736.42], [-9335.95, -2731.32], [-9326.19, -2735.6], [-9329.82, -2743.88]],
    balconies: [
      { on: [[-9335.74, -2731.85], [-9326.72, -2735.81]], s0: 4, s1: 6.25, floors: [-154.08], depth: 1.5, rail: 'timber' }
    ],
    doors: [
      { on: [[-9340.32, -2739.27], [-9338.92, -2736.09]], s: 1.74, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ],
    chimneys: [[-9334.22, -2738.97, -150.18]]
  },
  {
    // A barn on the meadow below the Wiseltistrasse (the register has no entry for it; ridge -145.6; batch 9 of
    // 11/1693/1037, 46 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): dark boards over a rubble foot and a hay door are guessed after the hay barns on the meadows above Langwies
    // (dark boards on rubble feet, small hay doors, roofs of grey slabs).
    id: 'w331946313', name: 'the barn below the Wiseltistrasse',
    exclude: [{ x: -9394, z: -2742.5, r: 3 }],
    floor: -156.34, storey: 2.84, base: -157.39, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -153.5, colour: C.barn },
    winUpTo: -153.5,
    parts: [
      { ring: [[-9389.69, -2740.5], [-9391.83, -2746.71], [-9395.45, -2745.46], [-9398.41, -2744.54], [-9396.38, -2738.19]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9393.3, -145.96, -2739.25, -9395.44, -145.67, -2745.47, -9393.74, -146.18, -2739.1],
        [-9395.44, -145.67, -2745.47, -9398.11, -147.17, -2743.59, -9393.74, -146.18, -2739.1],
        [-9393.74, -146.18, -2739.1, -9398.11, -147.17, -2743.59, -9397.02, -147.91, -2736.9],
        [-9397.02, -147.91, -2736.9, -9398.11, -147.17, -2743.59, -9399.67, -147.53, -2745.2],
        [-9399.67, -147.53, -2745.2, -9398.11, -147.17, -2743.59, -9395.76, -145.63, -2746.41],
        [-9398.11, -147.17, -2743.59, -9395.44, -145.67, -2745.47, -9395.76, -145.63, -2746.41],
        [-9395.76, -145.63, -2746.41, -9395.44, -145.67, -2745.47, -9391.21, -147.53, -2747.98],
        [-9395.44, -145.67, -2745.47, -9393.3, -145.96, -2739.25, -9391.21, -147.53, -2747.98],
        [-9391.21, -147.53, -2747.98, -9393.3, -145.96, -2739.25, -9388.42, -147.91, -2739.88],
        [-9388.42, -147.91, -2739.88, -9393.3, -145.96, -2739.25, -9392.97, -146.01, -2738.31],
        [-9393.3, -145.96, -2739.25, -9393.74, -146.18, -2739.1, -9392.97, -146.01, -2738.31],
        [-9393.74, -146.18, -2739.1, -9397.02, -147.91, -2736.9, -9392.97, -146.01, -2738.31]
      ]
    }],
    outline: [[-9389.69, -2740.5], [-9391.83, -2746.71], [-9395.45, -2745.46], [-9398.41, -2744.54], [-9396.38, -2738.19]],
    doors: [
      { on: [[-9396.38, -2738.19], [-9389.69, -2740.5]], s: 3.54, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A row of two houses on the steep slope above the Arosastrasse: the Bambi of 1946–60 at Arosastrasse 31 (two storeys
    // in the Swiss building register) and the house before it at number 33, which the Swiss building register names with
    // the Schneggahüsli and OpenStreetMap as the Bambi (its own footprint is held here; the survey has the two under one
    // batch's walls: ridge -159.0; batches 5 and 2 and 1 of 11/1693/1037, 258 m², the long low wing with the flat roof on
    // the valley side). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): off-white render under dark logs, green shutters and timber balconies to the valley are guessed after the
    // old houses along the Arosastrasse in the village (whitewashed ground floors under dark logs, green shutters, carved
    // balconies, roofs of grey slabs).
    id: 'w1513898638', name: 'the Bambi and the house at Arosastrasse 33',
    exclude: [{ x: -9316, z: -2707.5, r: 3 }, { x: -9305.7, z: -2713.6, r: 3 }, { x: -9313.7, z: -2703.3, r: 3 }],
    floor: -184.63, storey: 3.05, base: -185.68, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w396475682'],
    timber: { from: -163.28, colour: C.logs },
    parts: [
      { ring: [[-9310.45, -2715.53], [-9310.63, -2715.79], [-9324.64, -2705.67], [-9319.9, -2699.1], [-9307.46, -2708.1], [-9312.02, -2714.4]], roof: 0 },
      { ring: [[-9299.38, -2712.82], [-9306.93, -2707.37], [-9312.02, -2714.4], [-9304.47, -2719.86]], roof: 1, colour: C.white },
      { ring: [[-9322.74, -2704.73], [-9323.55, -2704.15], [-9318.78, -2697.56], [-9304.06, -2708.2], [-9304.65, -2709.01], [-9306.93, -2707.37], [-9308.04, -2708.91], [-9319.67, -2700.5]], top: -178.1 },
      { ring: [[-9324.64, -2705.67], [-9319.67, -2698.78], [-9319.99, -2698.54], [-9324.96, -2705.44]], top: -169.38, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9320.22, -2698.87], [-9307.46, -2708.1], [-9307.23, -2707.78], [-9319.99, -2698.54]], top: -169.38, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9307.46, -2708.1], [-9312.02, -2714.4], [-9311.7, -2714.63], [-9307.14, -2708.33]], top: -169.38, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9312.02, -2714.4], [-9306.93, -2707.37], [-9307.25, -2707.14], [-9312.34, -2714.17]], top: -175.48, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9306.93, -2707.37], [-9299.06, -2713.05], [-9298.82, -2712.73], [-9306.7, -2707.05]], top: -175.48, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9299.15, -2712.5], [-9304.47, -2719.86], [-9304.15, -2720.09], [-9298.82, -2712.73]], top: -175.48, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9323.55, -2704.15], [-9318.55, -2697.24], [-9318.87, -2697], [-9323.87, -2703.92]], top: -181.58, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9319.1, -2697.33], [-9303.74, -2708.43], [-9303.5, -2708.11], [-9318.87, -2697]], top: -181.58, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9303.82, -2707.88], [-9304.65, -2709.01], [-9304.33, -2709.25], [-9303.5, -2708.11]], top: -181.58, closed: true, colour: C.rubble, timber: 'none', socket: true }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9310.45, -159.8, -2715.53, -9310.63, -159.83, -2715.79, -9312.02, -159.8, -2714.4],
        [-9307.46, -158.98, -2708.1, -9308.04, -159.08, -2708.91, -9319.9, -158.98, -2699.1],
        [-9308.04, -159.08, -2708.91, -9311.62, -159.72, -2713.85, -9319.9, -158.98, -2699.1],
        [-9319.9, -158.98, -2699.1, -9311.62, -159.72, -2713.85, -9324.64, -159.83, -2705.67],
        [-9311.62, -159.72, -2713.85, -9312.02, -159.8, -2714.4, -9324.64, -159.83, -2705.67],
        [-9312.02, -159.8, -2714.4, -9310.63, -159.83, -2715.79, -9324.64, -159.83, -2705.67]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-9303.17, -169.37, -2710.08, -9308.26, -169.37, -2717.12, -9313.41, -172.22, -2714.62],
        [-9313.41, -172.22, -2714.62, -9308.26, -169.37, -2717.12, -9308.84, -169.37, -2717.93],
        [-9308.84, -169.37, -2717.93, -9308.26, -169.37, -2717.12, -9304.24, -172.21, -2721.25],
        [-9308.26, -169.37, -2717.12, -9303.17, -169.37, -2710.08, -9304.24, -172.21, -2721.25],
        [-9304.24, -172.21, -2721.25, -9303.17, -169.37, -2710.08, -9297.99, -172.22, -2712.6],
        [-9297.99, -172.22, -2712.6, -9303.17, -169.37, -2710.08, -9302.59, -169.37, -2709.27],
        [-9302.59, -169.37, -2709.27, -9303.17, -169.37, -2710.08, -9307.16, -172.22, -2705.97],
        [-9303.17, -169.37, -2710.08, -9313.41, -172.22, -2714.62, -9307.16, -172.22, -2705.97]
      ]
    }],
    outline: [[-9310.45, -2715.53], [-9310.63, -2715.79], [-9324.96, -2705.44], [-9318.87, -2697], [-9303.5, -2708.11], [-9304.1, -2708.93], [-9298.82, -2712.73], [-9304.15, -2720.09]],
    balconies: [
      { on: [[-9306.93, -2707.37], [-9299.38, -2712.82]], s0: 3.25, s1: 8.5, floors: [-181.58], depth: 1.3, rail: 'timber' },
      { on: [[-9306.93, -2707.37], [-9299.38, -2712.82]], s0: 3, s1: 8.5, floors: [-178.53], depth: 1.3, rail: 'timber' },
      { on: [[-9306.93, -2707.37], [-9299.38, -2712.82]], s0: 0.5, s1: 8.5, floors: [-175.48], depth: 1.3, rail: 'timber' },
      { on: [[-9306.93, -2707.37], [-9299.38, -2712.82]], s0: 3.5, s1: 5.75, floors: [-172.43], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9304.47, -2719.86], [-9312.02, -2714.4]], s: 4.66, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9307.38, -2714.37, -168.47]]
  },
  {
    // The Schneggahüsli at Arosastrasse 33, an old house of before 1919 (two storeys in the Swiss building register; ridge
    // -165.7; batches 4 of 11/1693/1037, 14 of 11/1694/1037, 66 m², with its flat-roofed annex on the north-east and the
    // low wing under one shallow pitch between it and its neighbour, set here by hand on the survey's roof). No photograph
    // shows it (Mapillary has no views here, and no web image search could be run this round): a whitewashed ground floor
    // under dark logs, green shutters and a carved balcony to the valley are guessed after the old houses along the
    // Arosastrasse in the village (whitewashed ground floors under dark logs, green shutters, carved balconies, roofs of
    // grey slabs).
    id: 'w396475683', name: 'the Schneggahüsli',
    exclude: [{ x: -9297.8, z: -2721.5, r: 3 }, { x: -9296.3, z: -2716.2, r: 3 }, { x: -9301.5, z: -2718.4, r: 3 }],
    floor: -182.61, storey: 3.07, base: -183.66, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -179.54, colour: C.logs },
    parts: [
      { ring: [[-9297.48, -2725.38], [-9301.58, -2722.67], [-9298.22, -2717.6], [-9294.13, -2720.32]], roof: 0 },
      { ring: [[-9296.96, -2717.19], [-9297.57, -2718.04], [-9294.23, -2720.25], [-9292.04, -2717.22], [-9292.88, -2715.18], [-9297.17, -2712.08], [-9299.33, -2712.29], [-9299.6, -2712.67], [-9299.38, -2712.82], [-9300.62, -2714.54]], top: -176.17 },
      { ring: [[-9304.47, -2719.86], [-9301.51, -2722.57], [-9298.22, -2717.6], [-9300.33, -2714.14]], roof: 1 },
      { ring: [[-9298.55, -2717.38], [-9293.8, -2720.54], [-9293.58, -2720.21], [-9298.33, -2717.05]], top: -170.33, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9293.91, -2719.99], [-9297.48, -2725.38], [-9297.15, -2725.6], [-9293.58, -2720.21]], top: -170.33, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9300.62, -2714.54], [-9299.38, -2712.82], [-9299.7, -2712.59], [-9300.94, -2714.31]], top: -179.54, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9299.33, -2712.29], [-9296.77, -2712.04], [-9296.81, -2711.64], [-9299.37, -2711.89]], top: -179.54, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9297.49, -2711.85], [-9292.88, -2715.18], [-9292.65, -2714.86], [-9297.26, -2711.52]], top: -179.54, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9300.54, -2713.8], [-9298.01, -2717.94], [-9297.67, -2717.73], [-9300.2, -2713.59]], top: -170.33, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9304.47, -2719.86], [-9300.1, -2713.82], [-9300.42, -2713.58], [-9304.79, -2719.63]], top: -170.33, closed: true, colour: C.rubble, timber: 'none', socket: true }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9295.51, -165.73, -2718.8, -9295.78, -165.73, -2719.22, -9298.37, -167.43, -2716.91],
        [-9298.37, -167.43, -2716.91, -9295.78, -165.73, -2719.22, -9302.27, -167.43, -2722.81],
        [-9295.78, -165.73, -2719.22, -9299.14, -165.73, -2724.29, -9302.27, -167.43, -2722.81],
        [-9302.27, -167.43, -2722.81, -9299.14, -165.73, -2724.29, -9299.41, -165.73, -2724.7],
        [-9299.41, -165.73, -2724.7, -9299.14, -165.73, -2724.29, -9297.34, -167.43, -2726.07],
        [-9297.34, -167.43, -2726.07, -9299.14, -165.73, -2724.29, -9293.43, -167.43, -2720.17],
        [-9299.14, -165.73, -2724.29, -9295.78, -165.73, -2719.22, -9293.43, -167.43, -2720.17],
        [-9295.78, -165.73, -2719.22, -9295.51, -165.73, -2718.8, -9293.43, -167.43, -2720.17]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-9304.47, -161.16, -2719.86, -9301.51, -161.05, -2722.57, -9298.22, -162.4, -2717.6],
        [-9304.47, -161.16, -2719.86, -9298.22, -162.4, -2717.6, -9300.33, -162.76, -2714.14]
      ]
    }],
    outline: [[-9299.6, -2712.66], [-9299.33, -2712.29], [-9299.37, -2711.89], [-9297.38, -2711.7], [-9297.26, -2711.52], [-9297.06, -2711.66], [-9296.81, -2711.64], [-9296.79, -2711.86], [-9292.65, -2714.86], [-9292.88, -2715.18], [-9292.04, -2717.22], [-9294, -2719.93], [-9293.58, -2720.21], [-9297.15, -2725.6], [-9301.58, -2722.67], [-9301.51, -2722.57], [-9304.47, -2719.86], [-9304.79, -2719.63], [-9299.7, -2712.59]],
    balconies: [
      { on: [[-9300.33, -2714.14], [-9298.22, -2717.6]], s0: 0.5, s1: 3.5, floors: [-167.26], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-9292.04, -2717.22], [-9294.23, -2720.25]], s: 1.87, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9296.12, -2721.36, -164.83]]
  },
  {
    // The Sunnehalda at Schluochtstrasse 3, a chalet of 1971–80 (one storey and the attic in the Swiss building register,
    // its name from OpenStreetMap; ridge -168.0; batch 10 of 11/1694/1037, 76 m²). No photograph shows it (Mapillary has
    // no views here, and no web image search could be run this round): cream render under larch boards, brown shutters and
    // a timber balcony to the valley are guessed after the chalets and holiday houses of the Schluocht above the village
    // (white or cream render under larch boards or dark logs, brown or green shutters, timber balconies to the valley,
    // roofs of dark sheet or grey slabs).
    id: 'w396475684', name: 'the Sunnehalda',
    exclude: [{ x: -9284.4, z: -2737.5, r: 3 }],
    floor: -179.3, storey: 3.17, base: -180.35, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -172.96, colour: C.larch },
    parts: [
      { ring: [[-9278.37, -2736.05], [-9283.91, -2743.67], [-9290.42, -2738.94], [-9284.88, -2731.31]], roof: 0 },
      { ring: [[-9278.13, -2735.73], [-9283.91, -2743.67], [-9283.59, -2743.91], [-9277.81, -2735.96]], top: -172.96, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9290.42, -2738.94], [-9284.64, -2730.99], [-9284.97, -2730.75], [-9290.74, -2738.7]], top: -172.96, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9285.2, -2731.07], [-9278.05, -2736.29], [-9277.81, -2735.96], [-9284.97, -2730.75]], top: -172.96, closed: true, colour: C.rubble, timber: 'none', socket: true }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9287.25, -167.97, -2741.25, -9281.71, -167.97, -2733.62, -9283.58, -169.96, -2745.77],
        [-9283.58, -169.96, -2745.77, -9281.71, -167.97, -2733.62, -9276.28, -169.96, -2735.71],
        [-9276.28, -169.96, -2735.71, -9281.71, -167.97, -2733.62, -9280.82, -167.97, -2732.41],
        [-9280.82, -167.97, -2732.41, -9281.71, -167.97, -2733.62, -9285.21, -169.96, -2729.22],
        [-9285.21, -169.96, -2729.22, -9281.71, -167.97, -2733.62, -9292.52, -169.96, -2739.27],
        [-9281.71, -167.97, -2733.62, -9287.25, -167.97, -2741.25, -9292.52, -169.96, -2739.27],
        [-9292.52, -169.96, -2739.27, -9287.25, -167.97, -2741.25, -9288.13, -167.97, -2742.46],
        [-9287.25, -167.97, -2741.25, -9283.58, -169.96, -2745.77, -9288.13, -167.97, -2742.46]
      ]
    }],
    outline: [[-9290.74, -2738.7], [-9284.97, -2730.75], [-9277.81, -2735.96], [-9283.59, -2743.91]],
    doors: [
      { on: [[-9283.91, -2743.67], [-9290.42, -2738.94]], s: 4.02, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9282.65, -2736.46, -167.07]]
  },
  {
    // A flat-roofed outbuilding by the Schluochtstrasse north-east of the Sunnehalda that OpenStreetMap and the register
    // do not have (ridge -173.0; batch 9 of 11/1694/1037, 47 m²). No photograph shows it (Mapillary has no views here, and
    // no web image search could be run this round): a rendered foot under larch boards, two garage doors to the lane and a
    // dark eaves board are guessed.
    id: null, name: 'the garage below Schluochtstrasse 3',
    exclude: [{ x: -9273.7, z: -2725.9, r: 3 }],
    floor: -181.17, storey: 2.65, base: -182.22, colour: C.offWhite, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -178.52, colour: C.larch },
    winUpTo: -178.52,
    parts: [
      { ring: [[-9269.36, -2723.75], [-9272.19, -2730.49], [-9278.18, -2727.97], [-9275.35, -2721.24]], top: -173.04 }
    ],
    roofs: [],
    outline: [[-9269.36, -2723.75], [-9272.19, -2730.49], [-9278.18, -2727.97], [-9275.35, -2721.24]],
    cornice: { out: 0.35, thick: 0.25, colour: [0.11, 0.06, 0.032] },
    doors: [
      { on: [[-9272.19, -2730.49], [-9278.18, -2727.97]], s: 1.62, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-9272.19, -2730.49], [-9278.18, -2727.97]], s: 4.87, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // The carport of 2016 or later at Schluochtstrasse 2.1 (one storey in the Swiss building register; ridge -176.7; batch
    // 12 of 11/1694/1037, 91 m²). No photograph shows it (Mapillary has no views here, and no web image search could be
    // run this round): a closed back of larch boards, three dark open bays to the lane and a roof of dark sheet are
    // guessed.
    id: 'w1177116248', name: 'the Autounterstand at Schluochtstrasse 2.1',
    exclude: [{ x: -9269.6, z: -2701.1, r: 3 }],
    floor: -184.15, storey: 2.87, base: -185.2, colour: C.freshLarch, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -181.28,
    parts: [
      { ring: [[-9262.48, -2700.67], [-9272.64, -2707.55], [-9276.81, -2701.39], [-9266.65, -2694.51]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9266.65, -178.05, -2694.51, -9264.53, -176.73, -2697.63, -9276.81, -178.05, -2701.39],
        [-9276.81, -178.05, -2701.39, -9264.53, -176.73, -2697.63, -9274.7, -176.73, -2704.51],
        [-9264.53, -176.73, -2697.63, -9262.48, -178.05, -2700.67, -9274.7, -176.73, -2704.51],
        [-9274.7, -176.73, -2704.51, -9262.48, -178.05, -2700.67, -9272.64, -178.05, -2707.55]
      ]
    }],
    outline: [[-9262.48, -2700.67], [-9272.64, -2707.55], [-9276.81, -2701.39], [-9266.65, -2694.51]],
    doors: [
      { on: [[-9272.64, -2707.55], [-9276.81, -2701.39]], s: 1.24, w: 1.88, colour: [0.035, 0.035, 0.04], garage: true },
      { on: [[-9272.64, -2707.55], [-9276.81, -2701.39]], s: 3.72, w: 1.88, colour: [0.035, 0.035, 0.04], garage: true },
      { on: [[-9272.64, -2707.55], [-9276.81, -2701.39]], s: 6.2, w: 1.88, colour: [0.035, 0.035, 0.04], garage: true }
    ]
  },
  {
    // A chalet of 1961–70 at Schluochtstrasse 7 (two storeys and the attic in the Swiss building register; ridge -167.8;
    // batch 7 of 11/1694/1037, 64 m²). No photograph shows it (Mapillary has no views here, and no web image search could
    // be run this round): white render under dark logs, green shutters and timber balconies to the valley are guessed
    // after the chalets and holiday houses of the Schluocht above the village (white or cream render under larch boards or
    // dark logs, brown or green shutters, timber balconies to the valley, roofs of dark sheet or grey slabs).
    id: 'w396475686', name: 'the chalet at Schluochtstrasse 7',
    exclude: [{ x: -9264, z: -2747.2, r: 3 }],
    floor: -179.84, storey: 3.22, base: -180.89, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -173.4, colour: C.logs },
    parts: [
      { ring: [[-9265.96, -2741.57], [-9258.08, -2747.51], [-9262.01, -2752.71], [-9269.89, -2746.77]], roof: 0 },
      { ring: [[-9266.28, -2741.33], [-9258.08, -2747.51], [-9257.84, -2747.19], [-9266.04, -2741.01]], top: -173.4, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9269.89, -2746.77], [-9265.72, -2741.25], [-9266.04, -2741.01], [-9270.21, -2746.53]], top: -173.4, closed: true, colour: C.rubble, timber: 'none', socket: true }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9262.06, -167.84, -2744.51, -9265.99, -167.84, -2749.71, -9266.16, -170.21, -2740.17],
        [-9266.16, -170.21, -2740.17, -9265.99, -167.84, -2749.71, -9271.29, -170.21, -2746.96],
        [-9271.29, -170.21, -2746.96, -9265.99, -167.84, -2749.71, -9266.59, -167.84, -2750.51],
        [-9266.59, -167.84, -2750.51, -9265.99, -167.84, -2749.71, -9261.81, -170.21, -2754.11],
        [-9265.99, -167.84, -2749.71, -9262.06, -167.84, -2744.51, -9261.81, -170.21, -2754.11],
        [-9261.81, -170.21, -2754.11, -9262.06, -167.84, -2744.51, -9256.68, -170.21, -2747.32],
        [-9256.68, -170.21, -2747.32, -9262.06, -167.84, -2744.51, -9261.46, -167.84, -2743.71],
        [-9262.06, -167.84, -2744.51, -9266.16, -170.21, -2740.17, -9261.46, -167.84, -2743.71]
      ]
    }],
    outline: [[-9262.01, -2752.71], [-9270.21, -2746.53], [-9266.04, -2741.01], [-9257.84, -2747.19]],
    balconies: [
      { on: [[-9265.96, -2741.57], [-9258.08, -2747.51]], s0: 0.5, s1: 5.75, floors: [-176.62], depth: 1.3, rail: 'timber' },
      { on: [[-9265.96, -2741.57], [-9258.08, -2747.51]], s0: 0.5, s1: 9.25, floors: [-173.4], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9258.08, -2747.51], [-9262.01, -2752.71]], s: 3.26, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9265.51, -2747.59, -166.94]]
  },
  {
    // The Gada at Schluochtstrasse 9, a chalet of 1971–80 (two storeys and the attic in the Swiss building register, its
    // name from OpenStreetMap; ridge -169.8; batch 13 of 11/1694/1037, 92 m²). No photograph shows it (Mapillary has no
    // views here, and no web image search could be run this round): off-white render under larch boards, brown shutters
    // and timber balconies to the valley are guessed after the chalets and holiday houses of the Schluocht above the
    // village (white or cream render under larch boards or dark logs, brown or green shutters, timber balconies to the
    // valley, roofs of dark sheet or grey slabs).
    id: 'w396475687', name: 'the Gada',
    exclude: [{ x: -9250.6, z: -2740, r: 3 }],
    floor: -180.17, storey: 2.65, base: -181.22, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -174.87, colour: C.larch },
    parts: [
      { ring: [[-9244.81, -2736.35], [-9245.87, -2744.89], [-9256.52, -2743.56], [-9255.45, -2735.02]], roof: 0 },
      { ring: [[-9256.52, -2743.56], [-9255.4, -2734.62], [-9255.8, -2734.57], [-9256.92, -2743.51]], top: -177.52, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9255.85, -2734.97], [-9244.81, -2736.35], [-9244.76, -2735.95], [-9255.8, -2734.57]], top: -177.52, closed: true, colour: C.rubble, timber: 'none', socket: true }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9251.41, -169.84, -2734.52, -9251.53, -169.84, -2735.51, -9256.32, -171.04, -2733.91],
        [-9251.53, -169.84, -2735.51, -9252.6, -169.83, -2744.05, -9256.32, -171.04, -2733.91],
        [-9256.32, -171.04, -2733.91, -9252.6, -169.83, -2744.05, -9257.64, -171.04, -2744.43],
        [-9257.64, -171.04, -2744.43, -9252.6, -169.83, -2744.05, -9252.72, -169.83, -2745.05],
        [-9252.72, -169.83, -2745.05, -9252.6, -169.83, -2744.05, -9245.01, -172.17, -2746.01],
        [-9245.01, -172.17, -2746.01, -9252.6, -169.83, -2744.05, -9243.69, -172.17, -2735.49],
        [-9252.6, -169.83, -2744.05, -9251.53, -169.84, -2735.51, -9243.69, -172.17, -2735.49],
        [-9251.53, -169.84, -2735.51, -9251.41, -169.84, -2734.52, -9243.69, -172.17, -2735.49]
      ]
    }],
    outline: [[-9245.87, -2744.89], [-9256.92, -2743.51], [-9255.8, -2734.57], [-9244.76, -2735.95]],
    balconies: [
      { on: [[-9256.52, -2743.56], [-9255.45, -2735.02]], s0: 0.5, s1: 8, floors: [-174.87], depth: 1.3, rail: 'timber' },
      { on: [[-9255.45, -2735.02], [-9244.81, -2736.35]], s0: 0.5, s1: 10, floors: [-174.87], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9244.81, -2736.35], [-9245.87, -2744.89]], s: 4.3, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9250.98, -2738.32, -168.93]]
  },
  {
    // A chalet of 1971–80 at Schluochtstrasse 11 (two storeys in the Swiss building register; ridge -163.9; batch 6 of
    // 11/1694/1037, 78 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): cream render under larch boards, green shutters and a timber balcony to the valley are guessed after the
    // chalets and holiday houses of the Schluocht above the village (white or cream render under larch boards or dark
    // logs, brown or green shutters, timber balconies to the valley, roofs of dark sheet or grey slabs).
    id: 'w396475688', name: 'the chalet at Schluochtstrasse 11',
    exclude: [{ x: -9242, z: -2757.4, r: 3 }],
    floor: -173.98, storey: 2.65, base: -175.03, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -168.68, colour: C.larch },
    parts: [
      { ring: [[-9237.9, -2752.34], [-9235.83, -2759.34], [-9246.09, -2762.39], [-9248.17, -2755.39]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9244.56, -163.86, -2754.32, -9242.48, -163.86, -2761.32, -9249.1, -165.85, -2754.89],
        [-9249.1, -165.85, -2754.89, -9242.48, -163.86, -2761.32, -9246.6, -165.85, -2763.32],
        [-9246.6, -165.85, -2763.32, -9242.48, -163.86, -2761.32, -9242.26, -163.86, -2762.04],
        [-9242.26, -163.86, -2762.04, -9242.48, -163.86, -2761.32, -9234.89, -166.42, -2759.85],
        [-9242.48, -163.86, -2761.32, -9244.56, -163.86, -2754.32, -9234.89, -166.42, -2759.85],
        [-9234.89, -166.42, -2759.85, -9244.56, -163.86, -2754.32, -9237.4, -166.42, -2751.41],
        [-9237.4, -166.42, -2751.41, -9244.56, -163.86, -2754.32, -9244.77, -163.86, -2753.6],
        [-9244.56, -163.86, -2754.32, -9249.1, -165.85, -2754.89, -9244.77, -163.86, -2753.6]
      ]
    }],
    outline: [[-9237.9, -2752.34], [-9235.83, -2759.34], [-9246.09, -2762.39], [-9248.17, -2755.39]],
    balconies: [
      { on: [[-9237.9, -2752.34], [-9235.83, -2759.34]], s0: 0.5, s1: 6.75, floors: [-171.33, -168.68], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9237.9, -2752.34], [-9235.83, -2759.34]], s: 3.65, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9244, -2759.34, -162.96]]
  },
  {
    // A double house of 1996–2000 at Schluochtstrasse 16 and 18 (three storeys each in the Swiss building register; ridge
    // -153.6; batch 15 of 11/1694/1037, 64 m²: one roof over both, OpenStreetMap draws them apart; the survey's low slab
    // at the ground on its south is taken out with it, nothing drawn). No photograph shows it (Mapillary has no views
    // here, and no web image search could be run this round): white render under a top storey of larch boards, dark frames
    // and timber balconies to the valley are guessed after the houses of today in the Schluocht.
    id: 'w396475689', name: 'the double house at Schluochtstrasse 16 and 18',
    exclude: [{ x: -9261.6, z: -2773.2, r: 3 }, { x: -9258.7, z: -2779, r: 3 }],
    floor: -169.14, storey: 2.73, base: -170.19, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    also: ['w1513895732'],
    timber: { from: -158.22, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-9256.14, -2772.36], [-9264.49, -2768.98], [-9267.15, -2775.59], [-9258.81, -2778.96]], roof: 0 },
      { ring: [[-9267.15, -2775.59], [-9264.34, -2768.61], [-9264.71, -2768.46], [-9267.52, -2775.44]], top: -158.22, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9264.86, -2768.83], [-9255.77, -2772.51], [-9255.62, -2772.14], [-9264.71, -2768.46]], top: -158.22, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9255.99, -2771.99], [-9258.81, -2778.96], [-9258.44, -2779.11], [-9255.62, -2772.14]], top: -158.22, closed: true, colour: C.rubble, timber: 'none', socket: true }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9259.73, -153.58, -2769.29, -9260.3, -153.58, -2770.68, -9265.31, -155.67, -2767.03],
        [-9265.31, -155.67, -2767.03, -9260.3, -153.58, -2770.68, -9269.11, -155.67, -2776.42],
        [-9260.3, -153.58, -2770.68, -9262.96, -153.58, -2777.28, -9269.11, -155.67, -2776.42],
        [-9269.11, -155.67, -2776.42, -9262.96, -153.58, -2777.28, -9263.53, -153.58, -2778.67],
        [-9262.13, -154.11, -2779.24, -9263.53, -153.58, -2778.67, -9261.57, -154.11, -2777.85],
        [-9263.53, -153.58, -2778.67, -9262.96, -153.58, -2777.28, -9261.57, -154.11, -2777.85],
        [-9262.96, -153.58, -2777.28, -9260.3, -153.58, -2770.68, -9261.57, -154.11, -2777.85],
        [-9258.81, -155.15, -2778.96, -9261.57, -154.11, -2777.85, -9257.36, -155.15, -2775.38],
        [-9261.57, -154.11, -2777.85, -9260.3, -153.58, -2770.68, -9257.36, -155.15, -2775.38],
        [-9255.97, -155.67, -2775.94, -9257.36, -155.15, -2775.38, -9254.19, -155.67, -2771.53],
        [-9257.36, -155.15, -2775.38, -9260.3, -153.58, -2770.68, -9254.19, -155.67, -2771.53],
        [-9260.3, -153.58, -2770.68, -9259.73, -153.58, -2769.29, -9254.19, -155.67, -2771.53]
      ]
    }],
    outline: [[-9267.52, -2775.44], [-9264.71, -2768.46], [-9255.62, -2772.14], [-9258.44, -2779.11]],
    balconies: [
      { on: [[-9264.49, -2768.98], [-9256.14, -2772.36]], s0: 4.5, s1: 8.5, floors: [-166.41], depth: 1.5, rail: 'timber' },
      { on: [[-9264.49, -2768.98], [-9256.14, -2772.36]], s0: 3.5, s1: 8.5, floors: [-163.68], depth: 1.5, rail: 'timber' },
      { on: [[-9264.49, -2768.98], [-9256.14, -2772.36]], s0: 0.5, s1: 8.5, floors: [-160.95, -158.22], depth: 1.5, rail: 'timber' }
    ],
    doors: [
      { on: [[-9258.81, -2778.96], [-9267.15, -2775.59]], s: 4.5, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ],
    chimneys: [[-9260.23, -2772.91, -152.68]]
  },
  {
    // A house of 2001–05 at Schluochtstrasse 20 (three storeys in the Swiss building register; ridge -156.2; batch 5 of
    // 11/1694/1037, 83 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): white render under a top storey of larch boards, dark frames and timber balconies to the valley are guessed
    // after the houses of today in the Schluocht.
    id: 'w396475690', name: 'the house at Schluochtstrasse 20',
    exclude: [{ x: -9243.9, z: -2784.3, r: 3 }],
    floor: -170.9, storey: 2.9, base: -171.95, colour: C.greige, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -162.2, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-9246.74, -2779.55], [-9238.11, -2780.48], [-9239.03, -2789.08], [-9249.68, -2787.93], [-9249.24, -2783.92], [-9247.23, -2784.14]], roof: 0 },
      { ring: [[-9247.14, -2779.51], [-9237.71, -2780.52], [-9237.67, -2780.13], [-9247.09, -2779.11]], top: -162.2, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9238.07, -2780.08], [-9239.03, -2789.08], [-9238.63, -2789.12], [-9237.67, -2780.12]], top: -162.2, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9249.68, -2787.93], [-9249.2, -2783.52], [-9249.59, -2783.48], [-9250.08, -2787.89]], top: -162.2, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9249.64, -2783.88], [-9247.23, -2784.14], [-9247.19, -2783.74], [-9249.59, -2783.48]], top: -162.2, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9247.23, -2784.14], [-9246.7, -2779.15], [-9247.1, -2779.11], [-9247.63, -2784.1]], top: -162.2, closed: true, colour: C.rubble, timber: 'none', socket: true }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9250.78, -159.36, -2788.82, -9243.23, -156.23, -2788.63, -9243.34, -156.23, -2789.62],
        [-9243.34, -156.23, -2789.62, -9243.23, -156.23, -2788.63, -9238.15, -158.36, -2790.18],
        [-9243.23, -156.23, -2788.63, -9242.31, -156.23, -2780.02, -9238.15, -158.36, -2790.18],
        [-9238.15, -158.36, -2790.18, -9242.31, -156.23, -2780.02, -9237.01, -158.36, -2779.59],
        [-9237.01, -158.36, -2779.59, -9242.31, -156.23, -2780.02, -9242.2, -156.23, -2779.03],
        [-9242.2, -156.23, -2779.03, -9242.31, -156.23, -2780.02, -9247.63, -158.51, -2778.44],
        [-9247.63, -158.51, -2778.44, -9242.31, -156.23, -2780.02, -9248.12, -158.51, -2783.04],
        [-9242.31, -156.23, -2780.02, -9243.23, -156.23, -2788.63, -9248.12, -158.51, -2783.04],
        [-9243.23, -156.23, -2788.63, -9250.78, -159.36, -2788.82, -9248.12, -158.51, -2783.04],
        [-9248.12, -158.51, -2783.04, -9250.78, -159.36, -2788.82, -9250.13, -159.36, -2782.82]
      ]
    }],
    outline: [[-9250.08, -2787.89], [-9249.59, -2783.48], [-9247.59, -2783.7], [-9247.09, -2779.11], [-9237.67, -2780.13], [-9238.63, -2789.12]],
    balconies: [
      { on: [[-9246.74, -2779.55], [-9238.11, -2780.48]], s0: 0.5, s1: 8, floors: [-168, -165.1, -162.2], depth: 1.5, rail: 'timber' },
      { on: [[-9246.74, -2779.55], [-9238.11, -2780.48]], s0: 3, s1: 5.75, floors: [-159.3], depth: 1.5, rail: 'timber' }
    ],
    doors: [
      { on: [[-9239.03, -2789.08], [-9249.68, -2787.93]], s: 5.36, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ],
    chimneys: [[-9243.84, -2785.82, -155.33]]
  },
  {
    // A house of 2001–05 at Schluochtweg 2 (two storeys in the Swiss building register; ridge -171.1; batches 17 and 11 of
    // 11/1694/1037, 138 m², the low wing on its west; its terrace on the east a slab at the ground, and the survey's porch
    // roof at the ground on the south taken out, nothing drawn). No photograph shows it (Mapillary has no views here, and
    // no web image search could be run this round): white render under larch boards, dark frames and timber balconies to
    // the valley are guessed after the houses of today in the Schluocht.
    id: 'w396475695', name: 'the house at Schluochtweg 2',
    exclude: [{ x: -9252.8, z: -2681.9, r: 3 }, { x: -9258, z: -2692.7, r: 3 }, { x: -9255, z: -2688.1, r: 3 }, { x: -9252.5, z: -2696.2, r: 3 }],
    floor: -184.18, storey: 3.3, base: -185.23, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -177.58, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-9259.28, -2686.01], [-9256.74, -2694.8], [-9254.64, -2694.19], [-9253.42, -2699.11], [-9254.78, -2699.44], [-9260.07, -2698.82], [-9262.75, -2688.03]], roof: 0 },
      { ring: [[-9259.54, -2685.1], [-9257.08, -2684.39], [-9257.78, -2681.96], [-9253.96, -2680.86], [-9250.46, -2692.99], [-9256.74, -2694.8]], roof: 1 },
      { ring: [[-9249.56, -2698.2], [-9250.77, -2693.08], [-9255.43, -2694.42], [-9254.28, -2699.32]], top: -180.15, deck: true }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9259.28, -178.78, -2686.01, -9259.26, -178.78, -2686.06, -9262.75, -178.87, -2688.03],
        [-9259.26, -178.78, -2686.06, -9256.74, -178.77, -2694.8, -9262.75, -178.87, -2688.03],
        [-9262.75, -178.87, -2688.03, -9256.74, -178.77, -2694.8, -9260.07, -178.87, -2698.82],
        [-9260.07, -178.87, -2698.82, -9256.74, -178.77, -2694.8, -9254.78, -178.75, -2699.44],
        [-9256.74, -178.77, -2694.8, -9256.24, -178.76, -2694.66, -9254.78, -178.75, -2699.44],
        [-9256.24, -178.76, -2694.66, -9254.64, -178.72, -2694.19, -9254.78, -178.75, -2699.44],
        [-9254.64, -178.72, -2694.19, -9253.42, -178.72, -2699.11, -9254.78, -178.75, -2699.44]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-9250.87, -171.13, -2687.96, -9251.83, -171.13, -2688.23, -9251.95, -172.54, -2684.2],
        [-9251.95, -172.54, -2684.2, -9251.83, -171.13, -2688.23, -9252.92, -172.54, -2684.48],
        [-9251.83, -171.13, -2688.23, -9258.11, -171.13, -2690.05, -9252.92, -172.54, -2684.48],
        [-9253.96, -173.9, -2680.86, -9252.92, -172.54, -2684.48, -9254.73, -173.9, -2681.08],
        [-9255.01, -174.26, -2680.12, -9254.73, -173.9, -2681.08, -9259.02, -174.26, -2681.28],
        [-9259.02, -174.26, -2681.28, -9254.73, -173.9, -2681.08, -9258.32, -173.35, -2683.71],
        [-9254.73, -173.9, -2681.08, -9252.92, -172.54, -2684.48, -9258.32, -173.35, -2683.71],
        [-9252.92, -172.54, -2684.48, -9258.11, -171.13, -2690.05, -9258.32, -173.35, -2683.71],
        [-9258.32, -173.35, -2683.71, -9258.11, -171.13, -2690.05, -9260.78, -173.35, -2684.42],
        [-9260.78, -173.35, -2684.42, -9258.11, -171.13, -2690.05, -9259.07, -171.13, -2690.32],
        [-9259.07, -171.13, -2690.32, -9258.11, -171.13, -2690.05, -9257.42, -173.21, -2696.04],
        [-9258.11, -171.13, -2690.05, -9251.83, -171.13, -2688.23, -9257.42, -173.21, -2696.04],
        [-9257.42, -173.21, -2696.04, -9251.83, -171.13, -2688.23, -9249.22, -173.21, -2693.67],
        [-9251.83, -171.13, -2688.23, -9250.87, -171.13, -2687.96, -9249.22, -173.21, -2693.67]
      ]
    }],
    outline: [[-9259.54, -2685.1], [-9257.08, -2684.39], [-9257.78, -2681.96], [-9253.96, -2680.86], [-9250.46, -2692.99], [-9254.64, -2694.19], [-9253.42, -2699.11], [-9254.78, -2699.44], [-9260.07, -2698.82], [-9262.75, -2688.03], [-9259.28, -2686.01]],
    doors: [
      { on: [[-9254.64, -2694.19], [-9253.42, -2699.11]], s: 2.53, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ],
    chimneys: [[-9253.49, -2689.65, -170.23]]
  },
  {
    // The Chalet Sonnenschein at Schluochtweg 3, of 1981–85 (two storeys and the attic in the Swiss building register;
    // ridge -169.0; batch 3 of 11/1694/1036, 64 m²). No photograph shows it (Mapillary has no views here, and no web image
    // search could be run this round): white render under larch boards, brown shutters and timber balconies to the valley
    // are guessed after the chalets and holiday houses of the Schluocht above the village (white or cream render under
    // larch boards or dark logs, brown or green shutters, timber balconies to the valley, roofs of dark sheet or grey
    // slabs).
    id: 'w396475694', name: 'the Chalet Sonnenschein',
    exclude: [{ x: -9235.8, z: -2677, r: 3 }],
    floor: -181.12, storey: 3.3, base: -182.17, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -174.52, colour: C.larch },
    parts: [
      { ring: [[-9230.94, -2680.02], [-9239.92, -2680.91], [-9240.62, -2673.83], [-9231.65, -2672.93]], roof: 0 },
      { ring: [[-9230.94, -2680.02], [-9240.32, -2680.95], [-9240.28, -2681.35], [-9230.9, -2680.42]], top: -174.52, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9239.88, -2681.31], [-9240.66, -2673.43], [-9241.06, -2673.47], [-9240.28, -2681.35]], top: -174.52, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9241.02, -2673.87], [-9231.65, -2672.93], [-9231.69, -2672.53], [-9241.06, -2673.47]], top: -174.52, closed: true, colour: C.rubble, timber: 'none', socket: true }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9240.27, -169.03, -2677.38, -9231.29, -169.03, -2676.49, -9229.85, -171.06, -2680.91],
        [-9229.85, -171.06, -2680.91, -9231.29, -169.03, -2676.49, -9230.3, -169.03, -2676.39],
        [-9230.3, -169.03, -2676.39, -9231.29, -169.03, -2676.49, -9230.75, -171.12, -2671.84],
        [-9231.29, -169.03, -2676.49, -9240.27, -169.03, -2677.38, -9230.75, -171.12, -2671.84],
        [-9230.75, -171.12, -2671.84, -9240.27, -169.03, -2677.38, -9241.72, -171.12, -2672.93],
        [-9241.72, -171.12, -2672.93, -9240.27, -169.03, -2677.38, -9241.26, -169.03, -2677.48],
        [-9241.26, -169.03, -2677.48, -9240.27, -169.03, -2677.38, -9240.81, -171.06, -2682.01],
        [-9240.27, -169.03, -2677.38, -9229.85, -171.06, -2680.91, -9240.81, -171.06, -2682.01]
      ]
    }],
    outline: [[-9230.9, -2680.42], [-9240.28, -2681.35], [-9241.06, -2673.47], [-9231.69, -2672.53]],
    doors: [
      { on: [[-9231.65, -2672.93], [-9230.94, -2680.02]], s: 3.56, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9234.05, -2677.67, -168.13]]
  },
  {
    // The Haus Murmeli at Schluochtweg 1, of 1986–90 (two storeys in the Swiss building register; ridge -164.9; batch 16
    // of 11/1694/1037, 62 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run
    // this round): cream render under larch boards, green shutters and a timber balcony to the valley are guessed after
    // the chalets and holiday houses of the Schluocht above the village (white or cream render under larch boards or dark
    // logs, brown or green shutters, timber balconies to the valley, roofs of dark sheet or grey slabs).
    id: 'w396475693', name: 'the Haus Murmeli',
    exclude: [{ x: -9230.2, z: -2693.6, r: 3 }],
    floor: -176.22, storey: 3.19, base: -177.27, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -169.84, colour: C.larch },
    parts: [
      { ring: [[-9225.66, -2696.93], [-9234.45, -2697.27], [-9234.72, -2690.18], [-9226.36, -2689.86], [-9226.3, -2691.39], [-9225.87, -2691.38]], roof: 0 },
      { ring: [[-9225.66, -2696.93], [-9234.85, -2697.29], [-9234.83, -2697.69], [-9225.64, -2697.33]], top: -173.03, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9234.43, -2697.67], [-9234.74, -2689.78], [-9235.13, -2689.8], [-9234.83, -2697.68]], top: -173.03, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9235.12, -2690.2], [-9226.36, -2689.86], [-9226.38, -2689.46], [-9235.14, -2689.8]], top: -173.03, closed: true, colour: C.rubble, timber: 'none', socket: true }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9224.91, -166.08, -2690.34, -9224.79, -164.86, -2693.54, -9225.34, -166.08, -2690.35],
        [-9224.79, -164.86, -2693.54, -9225.79, -164.86, -2693.58, -9225.34, -166.08, -2690.35],
        [-9225.79, -164.86, -2693.58, -9234.57, -164.86, -2693.91, -9225.34, -166.08, -2690.35],
        [-9225.4, -166.67, -2688.82, -9225.34, -166.08, -2690.35, -9235.75, -166.67, -2689.22],
        [-9225.34, -166.08, -2690.35, -9234.57, -164.86, -2693.91, -9235.75, -166.67, -2689.22],
        [-9235.75, -166.67, -2689.22, -9234.57, -164.86, -2693.91, -9235.57, -164.86, -2693.95],
        [-9235.57, -164.86, -2693.95, -9234.57, -164.86, -2693.91, -9235.41, -166.67, -2698.31],
        [-9235.41, -166.67, -2698.31, -9234.57, -164.86, -2693.91, -9224.62, -166.66, -2697.89],
        [-9234.57, -164.86, -2693.91, -9225.79, -164.86, -2693.58, -9224.62, -166.66, -2697.89],
        [-9225.79, -164.86, -2693.58, -9224.79, -164.86, -2693.54, -9224.62, -166.66, -2697.89]
      ]
    }],
    outline: [[-9226.3, -2691.39], [-9225.87, -2691.38], [-9225.64, -2697.33], [-9234.83, -2697.69], [-9235.13, -2689.8], [-9226.38, -2689.46]],
    balconies: [
      { on: [[-9234.45, -2697.27], [-9234.72, -2690.18]], s0: 0.5, s1: 6.5, floors: [-173.03, -169.84], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9225.87, -2691.38], [-9225.66, -2696.93]], s: 2.78, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9228.53, -2694.58, -163.96]]
  },
  {
    // The Diana at Schluochtstrasse 8, a chalet of 1981–85 (two storeys and the attic in the Swiss building register, its
    // name from OpenStreetMap; ridge -164.6; batch 2 of 11/1694/1037, 93 m²). No photograph shows it (Mapillary has no
    // views here, and no web image search could be run this round): white render under dark logs, green shutters and
    // timber balconies to the valley are guessed after the chalets and holiday houses of the Schluocht above the village
    // (white or cream render under larch boards or dark logs, brown or green shutters, timber balconies to the valley,
    // roofs of dark sheet or grey slabs).
    id: 'w396475692', name: 'the Diana',
    exclude: [{ x: -9227.5, z: -2713.6, r: 3 }],
    floor: -177.6, storey: 2.65, base: -178.65, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -169.65, colour: C.logs },
    parts: [
      { ring: [[-9222.46, -2709], [-9223.49, -2719.09], [-9232.66, -2718.15], [-9231.62, -2708.06]], roof: 0 },
      { ring: [[-9223.49, -2719.09], [-9233.06, -2718.11], [-9233.1, -2718.51], [-9223.53, -2719.49]], top: -174.95, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9232.7, -2718.55], [-9231.58, -2707.66], [-9231.98, -2707.62], [-9233.1, -2718.51]], top: -174.95, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9232.02, -2708.02], [-9222.46, -2709], [-9222.42, -2708.6], [-9231.98, -2707.62]], top: -174.95, closed: true, colour: C.rubble, timber: 'none', socket: true }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9233.63, -164.58, -2712.92, -9232.14, -164.58, -2713.08, -9234.3, -167.4, -2719.49],
        [-9232.14, -164.58, -2713.08, -9222.97, -164.58, -2714.01, -9234.3, -167.4, -2719.49],
        [-9234.3, -167.4, -2719.49, -9222.97, -164.58, -2714.01, -9222.15, -167.4, -2720.74],
        [-9222.15, -167.4, -2720.74, -9222.97, -164.58, -2714.01, -9221.48, -164.58, -2714.17],
        [-9221.48, -164.58, -2714.17, -9222.97, -164.58, -2714.01, -9220.81, -167.4, -2707.66],
        [-9222.97, -164.58, -2714.01, -9232.14, -164.58, -2713.08, -9220.81, -167.4, -2707.66],
        [-9220.81, -167.4, -2707.66, -9232.14, -164.58, -2713.08, -9232.96, -167.4, -2706.41],
        [-9232.14, -164.58, -2713.08, -9233.63, -164.58, -2712.92, -9232.96, -167.4, -2706.41]
      ]
    }],
    outline: [[-9223.53, -2719.49], [-9233.1, -2718.51], [-9231.98, -2707.62], [-9222.42, -2708.6]],
    balconies: [
      { on: [[-9232.66, -2718.15], [-9231.62, -2708.06]], s0: 0.5, s1: 9.5, floors: [-172.3, -169.65], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9222.46, -2709], [-9223.49, -2719.09]], s: 5.07, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9229.29, -2712.46, -163.68]]
  },
  {
    // A chalet of 1971–80 at Schluochtstrasse 10 (two storeys in the Swiss building register; ridge -163.2; batch 3 of
    // 11/1694/1037, 97 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): pale yellow render under larch boards, brown shutters and a timber balcony to the valley are guessed after
    // the chalets and holiday houses of the Schluocht above the village (white or cream render under larch boards or dark
    // logs, brown or green shutters, timber balconies to the valley, roofs of dark sheet or grey slabs).
    id: 'w396475691', name: 'the chalet at Schluochtstrasse 10',
    exclude: [{ x: -9216.5, z: -2741.8, r: 3 }],
    floor: -174.88, storey: 3.06, base: -175.93, colour: C.paleYellow, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -168.76, colour: C.larch },
    parts: [
      { ring: [[-9215.39, -2734.85], [-9209.44, -2741.31], [-9217.55, -2748.77], [-9223.5, -2742.31]], roof: 0 },
      { ring: [[-9209.44, -2741.31], [-9217.84, -2749.04], [-9217.57, -2749.34], [-9209.17, -2741.6]], top: -171.82, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9217.28, -2749.06], [-9223.77, -2742.02], [-9224.07, -2742.29], [-9217.57, -2749.34]], top: -171.82, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9223.79, -2742.58], [-9215.39, -2734.85], [-9215.66, -2734.56], [-9224.07, -2742.29]], top: -171.82, closed: true, colour: C.rubble, timber: 'none', socket: true }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9219.54, -163.17, -2738.66, -9213.59, -163.17, -2745.13, -9217.64, -165.92, -2750.89],
        [-9217.64, -165.92, -2750.89, -9213.59, -163.17, -2745.13, -9212.58, -163.17, -2746.23],
        [-9212.58, -163.17, -2746.23, -9213.59, -163.17, -2745.13, -9207.32, -165.92, -2741.4],
        [-9213.59, -163.17, -2745.13, -9219.54, -163.17, -2738.66, -9207.32, -165.92, -2741.4],
        [-9207.32, -165.92, -2741.4, -9219.54, -163.17, -2738.66, -9215.3, -165.92, -2732.73],
        [-9215.3, -165.92, -2732.73, -9219.54, -163.17, -2738.66, -9220.56, -163.17, -2737.56],
        [-9220.56, -163.17, -2737.56, -9219.54, -163.17, -2738.66, -9225.62, -165.92, -2742.22],
        [-9219.54, -163.17, -2738.66, -9217.64, -165.92, -2750.89, -9225.62, -165.92, -2742.22]
      ]
    }],
    outline: [[-9209.17, -2741.6], [-9217.57, -2749.34], [-9224.07, -2742.29], [-9215.66, -2734.56]],
    balconies: [
      { on: [[-9217.55, -2748.77], [-9223.5, -2742.31]], s0: 0.5, s1: 8.25, floors: [-168.76], depth: 1.3, rail: 'timber' },
      { on: [[-9223.5, -2742.31], [-9215.39, -2734.85]], s0: 1.25, s1: 10.25, floors: [-171.82], depth: 1.3, rail: 'timber' },
      { on: [[-9223.5, -2742.31], [-9215.39, -2734.85]], s0: 0.5, s1: 10.5, floors: [-168.76], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9215.39, -2734.85], [-9209.44, -2741.31]], s: 4.39, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9216.04, -2743.8, -162.27]]
  },
  {
    // The western of the two houses of 1946–60 at Schluochtstrasse 26 (two storeys in the Swiss building register; ridge
    // -145.3; batch 5 of 11/1694/1038, 104 m²). No photograph shows it (Mapillary has no views here, and no web image
    // search could be run this round): white render under dark logs, green shutters and a timber balcony to the valley are
    // guessed after the chalets and holiday houses of the Schluocht above the village (white or cream render under larch
    // boards or dark logs, brown or green shutters, timber balconies to the valley, roofs of dark sheet or grey slabs).
    id: 'w331946699', name: 'the west house at Schluochtstrasse 26',
    exclude: [{ x: -9211.5, z: -2813.3, r: 3 }],
    floor: -157.06, storey: 3.03, base: -158.11, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -151, colour: C.logs },
    parts: [
      { ring: [[-9204.71, -2816.7], [-9217.7, -2817.74], [-9218.33, -2809.8], [-9205.35, -2808.76]], roof: 0 },
      { ring: [[-9218.33, -2809.8], [-9204.95, -2808.73], [-9204.98, -2808.33], [-9218.36, -2809.4]], top: -154.03, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9205.38, -2808.36], [-9204.71, -2816.7], [-9204.31, -2816.67], [-9204.98, -2808.33]], top: -154.03, closed: true, colour: C.rubble, timber: 'none', socket: true }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9213.25, -145.28, -2818.39, -9213.33, -145.28, -2817.39, -9203.63, -147.88, -2817.62],
        [-9203.63, -147.88, -2817.62, -9213.33, -145.28, -2817.39, -9204.17, -147.88, -2810.87],
        [-9213.33, -145.28, -2817.39, -9213.97, -145.28, -2809.45, -9204.17, -147.88, -2810.87],
        [-9204.17, -147.88, -2810.87, -9213.97, -145.28, -2809.45, -9204.2, -147.88, -2810.75],
        [-9204.2, -147.88, -2810.75, -9213.97, -145.28, -2809.45, -9204.43, -147.88, -2807.68],
        [-9204.43, -147.88, -2807.68, -9213.97, -145.28, -2809.45, -9214.05, -145.28, -2808.46],
        [-9214.05, -145.28, -2808.46, -9213.97, -145.28, -2809.45, -9219.41, -146.79, -2808.89],
        [-9219.41, -146.79, -2808.89, -9213.97, -145.28, -2809.45, -9218.61, -146.79, -2818.82],
        [-9213.97, -145.28, -2809.45, -9213.33, -145.28, -2817.39, -9218.61, -146.79, -2818.82],
        [-9213.33, -145.28, -2817.39, -9213.25, -145.28, -2818.39, -9218.61, -146.79, -2818.82],
        [-9204.18, -147.88, -2810.75, -9204.2, -147.88, -2810.75, -9204.43, -147.88, -2807.68]
      ]
    }],
    outline: [[-9217.7, -2817.74], [-9218.36, -2809.4], [-9204.98, -2808.33], [-9204.31, -2816.67]],
    balconies: [
      { on: [[-9218.33, -2809.8], [-9205.35, -2808.76]], s0: 7.75, s1: 12.5, floors: [-154.03], depth: 1.3, rail: 'timber' },
      { on: [[-9218.33, -2809.8], [-9205.35, -2808.76]], s0: 0.5, s1: 12.5, floors: [-151], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9204.71, -2816.7], [-9217.7, -2817.74]], s: 6.52, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9214.43, -2814.99, -144.38]]
  },
  {
    // The eastern of the two houses of 1946–60 at Schluochtstrasse 26 (two storeys in the Swiss building register; ridge
    // -146.0; batch 3 of 11/1694/1038, 90 m²). No photograph shows it (Mapillary has no views here, and no web image
    // search could be run this round): off-white render under dark logs, brown shutters and a timber balcony to the valley
    // are guessed after the chalets and holiday houses of the Schluocht above the village (white or cream render under
    // larch boards or dark logs, brown or green shutters, timber balconies to the valley, roofs of dark sheet or grey
    // slabs).
    id: 'w331946700', name: 'the east house at Schluochtstrasse 26',
    exclude: [{ x: -9197.5, z: -2813.3, r: 3 }],
    floor: -156.57, storey: 2.69, base: -157.62, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -151.19, colour: C.logs },
    parts: [
      { ring: [[-9204.2, -2810.75], [-9202.73, -2818.15], [-9191.04, -2815.83], [-9192.51, -2808.43]], roof: 0 },
      { ring: [[-9192.59, -2808.04], [-9191.04, -2815.83], [-9190.65, -2815.75], [-9192.2, -2807.96]], top: -153.88, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9202.73, -2818.15], [-9204.28, -2810.36], [-9204.67, -2810.44], [-9203.12, -2818.23]], top: -153.88, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9204.59, -2810.83], [-9192.12, -2808.35], [-9192.2, -2807.96], [-9204.67, -2810.44]], top: -153.88, closed: true, colour: C.rubble, timber: 'none', socket: true }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9196.45, -146.01, -2817.92, -9196.64, -146.01, -2816.94, -9189.86, -148.38, -2816.62],
        [-9189.86, -148.38, -2816.62, -9196.64, -146.01, -2816.94, -9191.72, -148.38, -2807.25],
        [-9196.64, -146.01, -2816.94, -9198.11, -146.01, -2809.54, -9191.72, -148.38, -2807.25],
        [-9191.72, -148.38, -2807.25, -9198.11, -146.01, -2809.54, -9198.31, -146.01, -2808.56],
        [-9198.31, -146.01, -2808.56, -9198.11, -146.01, -2809.54, -9205.25, -148.43, -2809.94],
        [-9205.25, -148.43, -2809.94, -9198.11, -146.01, -2809.54, -9205.16, -148.47, -2811.01],
        [-9198.11, -146.01, -2809.54, -9196.64, -146.01, -2816.94, -9205.16, -148.47, -2811.01],
        [-9205.16, -148.47, -2811.01, -9196.64, -146.01, -2816.94, -9203.51, -148.47, -2819.33],
        [-9196.64, -146.01, -2816.94, -9196.45, -146.01, -2817.92, -9203.51, -148.47, -2819.33]
      ]
    }],
    outline: [[-9203.12, -2818.23], [-9204.67, -2810.44], [-9192.2, -2807.96], [-9190.65, -2815.75]],
    balconies: [
      { on: [[-9204.2, -2810.75], [-9192.51, -2808.43]], s0: 4, s1: 10.5, floors: [-153.88], depth: 1.3, rail: 'timber' },
      { on: [[-9204.2, -2810.75], [-9192.51, -2808.43]], s0: 0.5, s1: 11.25, floors: [-151.19], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9191.04, -2815.83], [-9202.73, -2818.15]], s: 5.96, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9197.98, -2814.82, -145.11]]
  },
  {
    // A house of 2001–05 at Schluochtstrasse 27 (two storeys and the attic in the Swiss building register; ridge -139.7;
    // batch 6 of 11/1694/1038, 111 m²). No photograph shows it (Mapillary has no views here, and no web image search could
    // be run this round): white render under a top storey of larch boards, dark frames and timber balconies to the valley
    // are guessed after the houses of today in the Schluocht.
    id: 'w331946698', name: 'the house at Schluochtstrasse 27',
    exclude: [{ x: -9195.4, z: -2835.3, r: 3 }],
    floor: -151.3, storey: 2.7, base: -152.35, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -145.9, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-9188.48, -2830.99], [-9188.03, -2838.66], [-9202.42, -2839.5], [-9202.87, -2831.83]], roof: 0 },
      { ring: [[-9188.5, -2830.59], [-9188.03, -2838.66], [-9187.63, -2838.64], [-9188.1, -2830.57]], top: -148.6, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9202.42, -2839.5], [-9202.89, -2831.43], [-9203.29, -2831.45], [-9202.82, -2839.52]], top: -148.6, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9203.27, -2831.85], [-9188.08, -2830.97], [-9188.1, -2830.57], [-9203.29, -2831.45]], top: -148.6, closed: true, colour: C.rubble, timber: 'none', socket: true }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9193.85, -139.71, -2830.3, -9193.79, -139.71, -2831.3, -9203.93, -143.2, -2830.89],
        [-9193.79, -139.71, -2831.3, -9193.34, -139.71, -2838.97, -9203.93, -143.2, -2830.89],
        [-9203.93, -143.2, -2830.89, -9193.34, -139.71, -2838.97, -9203.36, -143.2, -2840.56],
        [-9203.36, -143.2, -2840.56, -9193.34, -139.71, -2838.97, -9193.28, -139.71, -2839.97],
        [-9193.28, -139.71, -2839.97, -9193.34, -139.71, -2838.97, -9186.97, -143.2, -2839.6],
        [-9186.97, -143.2, -2839.6, -9193.34, -139.71, -2838.97, -9187.54, -143.2, -2829.93],
        [-9193.34, -139.71, -2838.97, -9193.79, -139.71, -2831.3, -9187.54, -143.2, -2829.93],
        [-9193.79, -139.71, -2831.3, -9193.85, -139.71, -2830.3, -9187.54, -143.2, -2829.93]
      ]
    }],
    outline: [[-9202.82, -2839.52], [-9203.29, -2831.45], [-9188.1, -2830.57], [-9187.63, -2838.64]],
    balconies: [
      { on: [[-9202.42, -2839.5], [-9202.87, -2831.83]], s0: 1.25, s1: 7, floors: [-148.6], depth: 1.5, rail: 'timber' },
      { on: [[-9202.42, -2839.5], [-9202.87, -2831.83]], s0: 0.5, s1: 7, floors: [-145.9], depth: 1.5, rail: 'timber' },
      { on: [[-9202.87, -2831.83], [-9188.48, -2830.99]], s0: 8.5, s1: 13.75, floors: [-148.6], depth: 1.5, rail: 'timber' },
      { on: [[-9202.87, -2831.83], [-9188.48, -2830.99]], s0: 0.5, s1: 13.75, floors: [-145.9], depth: 1.5, rail: 'timber' },
      { on: [[-9202.87, -2831.83], [-9188.48, -2830.99]], s0: 6.25, s1: 10.75, floors: [-143.2], depth: 1.5, rail: 'timber' }
    ],
    doors: [
      { on: [[-9188.03, -2838.66], [-9202.42, -2839.5]], s: 7.21, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ],
    chimneys: [[-9192.75, -2833.63, -138.81]]
  },
  {
    // The Mattlihaus at Schluochtstrasse 33, an old Walser house of before 1919 (three storeys in the Swiss building
    // register; ridge -132.1; batch 7 of 11/1694/1038, 107 m²). No photograph shows it (Mapillary has no views here, and
    // no web image search could be run this round): a whitewashed ground floor under two storeys of dark logs, green
    // shutters and carved balconies to the valley are guessed after the old houses along the Arosastrasse in the village
    // (whitewashed ground floors under dark logs, green shutters, carved balconies, roofs of grey slabs).
    id: 'w331946696', name: 'the Mattlihaus',
    exclude: [{ x: -9167.6, z: -2854.9, r: 3 }],
    floor: -144.42, storey: 3.21, base: -145.47, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -141.21, colour: C.logs },
    parts: [
      { ring: [[-9164.06, -2861.31], [-9173.44, -2859.29], [-9171.08, -2848.38], [-9161.7, -2850.41]], roof: 0 },
      { ring: [[-9173.44, -2859.29], [-9171, -2847.99], [-9171.39, -2847.9], [-9173.83, -2859.21]], top: -141.21, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9171.47, -2848.3], [-9161.31, -2850.49], [-9161.22, -2850.1], [-9171.39, -2847.9]], top: -141.21, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9161.62, -2850.02], [-9164.06, -2861.31], [-9163.67, -2861.39], [-9161.22, -2850.1]], top: -141.21, closed: true, colour: C.rubble, timber: 'none', socket: true }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9168.39, -132.07, -2860.38, -9166.03, -132.07, -2849.47, -9160.52, -134.89, -2849.64],
        [-9160.52, -134.89, -2849.64, -9166.03, -132.07, -2849.47, -9165.81, -132.07, -2848.5],
        [-9165.81, -132.07, -2848.5, -9166.03, -132.07, -2849.47, -9171.85, -134.89, -2847.19],
        [-9166.03, -132.07, -2849.47, -9168.39, -132.07, -2860.38, -9171.85, -134.89, -2847.19],
        [-9171.85, -134.89, -2847.19, -9168.39, -132.07, -2860.38, -9174.63, -134.89, -2860.05],
        [-9174.63, -134.89, -2860.05, -9168.39, -132.07, -2860.38, -9168.6, -132.07, -2861.36],
        [-9168.6, -132.07, -2861.36, -9168.39, -132.07, -2860.38, -9163.3, -134.89, -2862.5],
        [-9168.39, -132.07, -2860.38, -9160.52, -134.89, -2849.64, -9163.3, -134.89, -2862.5]
      ]
    }],
    outline: [[-9173.83, -2859.21], [-9171.39, -2847.9], [-9161.22, -2850.1], [-9163.67, -2861.39]],
    balconies: [
      { on: [[-9171.08, -2848.38], [-9161.7, -2850.41]], s0: 0.5, s1: 9, floors: [-138], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-9164.06, -2861.31], [-9173.44, -2859.29]], s: 4.8, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9165.91, -2853.19, -131.17]]
  },
  {
    // A chalet of 1971–80 at Schluochtstrasse 31 (two storeys and the attic in the Swiss building register; ridge -134.4;
    // batch 1 of 11/1694/1038, 76 m²). No photograph shows it (Mapillary has no views here, and no web image search could
    // be run this round): white render under larch boards, brown shutters and timber balconies to the valley are guessed
    // after the chalets and holiday houses of the Schluocht above the village (white or cream render under larch boards or
    // dark logs, brown or green shutters, timber balconies to the valley, roofs of dark sheet or grey slabs).
    id: 'w331946695', name: 'the chalet at Schluochtstrasse 31',
    exclude: [{ x: -9142.6, z: -2854.7, r: 3 }],
    floor: -145.25, storey: 2.78, base: -146.3, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -139.69, colour: C.larch },
    parts: [
      { ring: [[-9137.01, -2851.4], [-9137.3, -2858.35], [-9148.28, -2857.88], [-9147.98, -2850.93]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9142.72, -134.42, -2850.41, -9142.75, -134.42, -2851.15, -9148.7, -136.83, -2850.15],
        [-9142.75, -134.42, -2851.15, -9143.05, -134.42, -2858.1, -9148.7, -136.83, -2850.15],
        [-9148.7, -136.83, -2850.15, -9143.05, -134.42, -2858.1, -9149.06, -136.83, -2858.6],
        [-9149.06, -136.83, -2858.6, -9143.05, -134.42, -2858.1, -9143.08, -134.42, -2858.85],
        [-9143.08, -134.42, -2858.85, -9143.05, -134.42, -2858.1, -9136.58, -136.83, -2859.13],
        [-9136.58, -136.83, -2859.13, -9143.05, -134.42, -2858.1, -9136.23, -136.83, -2850.68],
        [-9143.05, -134.42, -2858.1, -9142.75, -134.42, -2851.15, -9136.23, -136.83, -2850.68],
        [-9142.75, -134.42, -2851.15, -9142.72, -134.42, -2850.41, -9136.23, -136.83, -2850.68]
      ]
    }],
    outline: [[-9137.01, -2851.4], [-9137.3, -2858.35], [-9148.28, -2857.88], [-9147.98, -2850.93]],
    balconies: [
      { on: [[-9147.98, -2850.93], [-9137.01, -2851.4]], s0: 0.5, s1: 10.25, floors: [-142.47, -139.69], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9137.3, -2858.35], [-9148.28, -2857.88]], s: 5.5, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9141.95, -2853.4, -133.52]]
  },
  {
    // A house of 1996–2000 at Schluochtstrasse 32 (three storeys in the Swiss building register; ridge -130.3; batch 3 of
    // 11/1695/1038, 121 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run
    // this round): white render under a top storey of larch boards, dark frames and timber balconies to the valley are
    // guessed after the houses of today in the Schluocht.
    id: 'w331946697', name: 'the house at Schluochtstrasse 32',
    exclude: [{ x: -9110.5, z: -2826.9, r: 3 }],
    floor: -143.71, storey: 2.65, base: -144.76, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -135.76, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-9106.62, -2834.65], [-9113.39, -2834], [-9113.06, -2830.5], [-9115.71, -2830.25], [-9114.87, -2821.46], [-9110.57, -2821.96], [-9110.32, -2819.24], [-9105.21, -2819.72]], roof: 0 },
      { ring: [[-9106.62, -2834.65], [-9113.79, -2833.96], [-9113.83, -2834.36], [-9106.66, -2835.05]], top: -135.76, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9113.43, -2834.4], [-9113.06, -2830.5], [-9113.46, -2830.46], [-9113.83, -2834.36]], top: -135.76, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9113.06, -2830.5], [-9116.11, -2830.21], [-9116.15, -2830.61], [-9113.1, -2830.9]], top: -135.76, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9115.75, -2830.65], [-9114.83, -2821.06], [-9115.23, -2821.02], [-9116.15, -2830.61]], top: -135.76, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9115.27, -2821.41], [-9110.57, -2821.96], [-9110.52, -2821.56], [-9115.22, -2821.02]], top: -135.76, closed: true, colour: C.rubble, timber: 'none', socket: true }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9104.93, -130.26, -2827.38, -9105.92, -130.26, -2827.29, -9104.12, -133.29, -2818.82],
        [-9111.21, -133.29, -2818.15, -9104.12, -133.29, -2818.82, -9111.47, -132.33, -2820.85],
        [-9104.12, -133.29, -2818.82, -9105.92, -130.26, -2827.29, -9111.47, -132.33, -2820.85],
        [-9105.92, -130.26, -2827.29, -9115.34, -130.26, -2826.39, -9111.47, -132.33, -2820.85],
        [-9111.47, -132.33, -2820.85, -9115.34, -130.26, -2826.39, -9115.77, -132.37, -2820.35],
        [-9115.77, -132.37, -2820.35, -9115.34, -130.26, -2826.39, -9116.33, -130.26, -2826.3],
        [-9116.33, -130.26, -2826.3, -9115.34, -130.26, -2826.39, -9116.8, -132.02, -2831.15],
        [-9116.8, -132.02, -2831.15, -9115.34, -130.26, -2826.39, -9114.14, -132.02, -2831.4],
        [-9115.34, -130.26, -2826.39, -9105.92, -130.26, -2827.29, -9114.14, -132.02, -2831.4],
        [-9114.48, -133.29, -2834.9, -9114.14, -132.02, -2831.4, -9105.72, -133.29, -2835.74],
        [-9114.14, -132.02, -2831.4, -9105.92, -130.26, -2827.29, -9105.72, -133.29, -2835.74],
        [-9105.92, -130.26, -2827.29, -9104.93, -130.26, -2827.38, -9105.72, -133.29, -2835.74]
      ]
    }],
    outline: [[-9110.53, -2821.56], [-9110.32, -2819.24], [-9105.21, -2819.72], [-9106.66, -2835.05], [-9113.83, -2834.36], [-9113.5, -2830.86], [-9116.15, -2830.61], [-9115.22, -2821.02]],
    doors: [
      { on: [[-9105.21, -2819.72], [-9106.62, -2834.65]], s: 7.5, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ],
    chimneys: [[-9109, -2827.9, -129.36]]
  },
  {
    // A flat-roofed outbuilding west of the house at Schluochtstrasse 32 that OpenStreetMap and the register do not have
    // (ridge -140.4; batch 4 of 11/1695/1038, 58 m²). No photograph shows it (Mapillary has no views here, and no web
    // image search could be run this round): a rendered foot under larch boards, a wide door and a dark eaves board are
    // guessed.
    id: null, name: 'the shed west of Schluochtstrasse 32',
    exclude: [{ x: -9127.8, z: -2829.1, r: 3 }],
    floor: -146.47, storey: 2.9, base: -147.52, colour: C.offWhite, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -143.57, colour: C.larch },
    winUpTo: -143.57,
    parts: [
      { ring: [[-9121.99, -2830.96], [-9125.54, -2834.76], [-9133.74, -2827.1], [-9130.19, -2823.3]], top: -140.37 }
    ],
    roofs: [],
    outline: [[-9121.99, -2830.96], [-9125.54, -2834.76], [-9133.74, -2827.1], [-9130.19, -2823.3]],
    cornice: { out: 0.35, thick: 0.25, colour: [0.11, 0.06, 0.032] },
    doors: [
      { on: [[-9125.54, -2834.76], [-9133.74, -2827.1]], s: 5.61, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // The Chalet Gamosch at Schluochtstrasse 34, of 1996–2000 (three storeys in the Swiss building register; ridge -124.0;
    // batches 2 and 1 of 11/1695/1038, 129 m², with the small annex on its north-east that OpenStreetMap draws apart). No
    // photograph shows it (Mapillary has no views here, and no web image search could be run this round): white render
    // under larch boards, green shutters and timber balconies to the valley are guessed after the chalets and holiday
    // houses of the Schluocht above the village (white or cream render under larch boards or dark logs, brown or green
    // shutters, timber balconies to the valley, roofs of dark sheet or grey slabs).
    id: 'w331946694', name: 'the Chalet Gamosch',
    exclude: [{ x: -9098.3, z: -2873.2, r: 3 }, { x: -9094.4, z: -2867.3, r: 3 }],
    floor: -136.59, storey: 3.3, base: -137.64, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1513895729'],
    timber: { from: -129.99, colour: C.larch },
    parts: [
      { ring: [[-9101.76, -2866.85], [-9104.15, -2877.39], [-9094.79, -2879.51], [-9092.4, -2868.96]], roof: 0 },
      { ring: [[-9097.67, -2867.77], [-9096.84, -2864.12], [-9091.32, -2865.37], [-9092.44, -2870.32], [-9092.7, -2870.26]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9092.65, -124.05, -2874.57, -9093.62, -124.05, -2874.35, -9091.21, -126.04, -2868.21],
        [-9093.62, -124.05, -2874.35, -9102.98, -124.05, -2872.24, -9091.21, -126.04, -2868.21],
        [-9091.21, -126.04, -2868.21, -9102.98, -124.05, -2872.24, -9102.52, -126.04, -2865.65],
        [-9102.52, -126.04, -2865.65, -9102.98, -124.05, -2872.24, -9103.96, -124.05, -2872.01],
        [-9103.96, -124.05, -2872.01, -9102.98, -124.05, -2872.24, -9105.34, -126.75, -2878.15],
        [-9105.34, -126.75, -2878.15, -9102.98, -124.05, -2872.24, -9094.04, -126.75, -2880.71],
        [-9102.98, -124.05, -2872.24, -9093.62, -124.05, -2874.35, -9094.04, -126.75, -2880.71],
        [-9093.62, -124.05, -2874.35, -9092.65, -124.05, -2874.57, -9094.04, -126.75, -2880.71]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-9098.15, -126.09, -2867.66, -9097.21, -127.21, -2863.52, -9097.67, -126.09, -2867.77],
        [-9097.67, -126.09, -2867.77, -9097.21, -127.21, -2863.52, -9092.4, -126.09, -2868.96],
        [-9097.21, -127.21, -2863.52, -9090.72, -127.21, -2864.99, -9092.4, -126.09, -2868.96],
        [-9092.81, -125.6, -2870.75, -9092.7, -125.74, -2870.26, -9092.06, -125.6, -2870.91],
        [-9092.7, -125.74, -2870.26, -9092.4, -126.09, -2868.96, -9092.06, -125.6, -2870.91],
        [-9092.4, -126.09, -2868.96, -9090.72, -127.21, -2864.99, -9092.06, -125.6, -2870.91]
      ]
    }],
    outline: [[-9092.69, -2870.26], [-9094.79, -2879.51], [-9104.15, -2877.39], [-9101.76, -2866.85], [-9097.67, -2867.77], [-9096.84, -2864.12], [-9091.32, -2865.37], [-9092.44, -2870.32]],
    balconies: [
      { on: [[-9104.15, -2877.39], [-9101.76, -2866.85]], s0: 0.5, s1: 10.25, floors: [-133.29, -129.99], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9097.67, -2867.77], [-9096.84, -2864.12]], s: 1.87, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9096.81, -2874.55, -123.15]]
  },
  {
    // The long low building south of the Chalet Gamosch that the register gives its number, Schluochtstrasse 34 (ridge
    // -124.1; batch 5 of 11/1695/1038, 76 m²). No photograph shows it (Mapillary has no views here, and no web image
    // search could be run this round): white render, three garage doors to the lane and a roof of dark sheet are guessed.
    id: 'w331946693', name: 'the garage of the Chalet Gamosch',
    exclude: [{ x: -9090.4, z: -2899.3, r: 3 }],
    floor: -132.75, storey: 3.3, base: -133.8, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -129.45,
    parts: [
      { ring: [[-9091.16, -2891.34], [-9085.09, -2905.19], [-9089.72, -2907.22], [-9095.79, -2893.37]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9094.3, -124.13, -2891.89, -9094, -124.13, -2892.58, -9096.78, -125.55, -2892.98],
        [-9096.78, -125.55, -2892.98, -9094, -124.13, -2892.58, -9090.11, -125.55, -2908.21],
        [-9094, -124.13, -2892.58, -9087.93, -124.13, -2906.44, -9090.11, -125.55, -2908.21],
        [-9090.11, -125.55, -2908.21, -9087.93, -124.13, -2906.44, -9087.63, -124.13, -2907.13],
        [-9087.63, -124.13, -2907.13, -9087.93, -124.13, -2906.44, -9084.1, -125.55, -2905.58],
        [-9087.93, -124.13, -2906.44, -9094, -124.13, -2892.58, -9084.1, -125.55, -2905.58],
        [-9084.1, -125.55, -2905.58, -9094, -124.13, -2892.58, -9090.77, -125.55, -2890.35],
        [-9094, -124.13, -2892.58, -9094.3, -124.13, -2891.89, -9090.77, -125.55, -2890.35]
      ]
    }],
    outline: [[-9091.16, -2891.34], [-9085.09, -2905.19], [-9089.72, -2907.22], [-9095.79, -2893.37]],
    doors: [
      { on: [[-9089.72, -2907.22], [-9095.79, -2893.37]], s: 2.52, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true },
      { on: [[-9089.72, -2907.22], [-9095.79, -2893.37]], s: 7.56, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true },
      { on: [[-9089.72, -2907.22], [-9095.79, -2893.37]], s: 12.6, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // The western of the two houses of 1981–85 at Schluochtstrasse 40 (two storeys in the Swiss building register; ridge
    // -124.2; batches 6 and 3 of 11/1695/1039, 116 m², its lower wing on the east); the survey's slab at the ground before
    // its north (a terrace) is taken out with it, nothing drawn. No photograph shows it (Mapillary has no views here, and
    // no web image search could be run this round): cream render under larch boards, brown shutters and a timber balcony
    // to the valley are guessed after the chalets and holiday houses of the Schluocht above the village (white or cream
    // render under larch boards or dark logs, brown or green shutters, timber balconies to the valley, roofs of dark sheet
    // or grey slabs).
    id: 'w331946692', name: 'the chalet at Schluochtstrasse 40',
    exclude: [{ x: -9118.9, z: -2914.2, r: 3 }, { x: -9112.7, z: -2914.2, r: 3 }, { x: -9118.7, z: -2903.5, r: 3 }],
    floor: -134.46, storey: 2.73, base: -135.51, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -129, colour: C.larch },
    parts: [
      { ring: [[-9120.89, -2907.91], [-9124.36, -2917.78], [-9116.93, -2920.4], [-9113.46, -2910.53]], roof: 0 },
      { ring: [[-9115.07, -2909.4], [-9115.25, -2909.89], [-9113.46, -2910.52], [-9115.96, -2917.63], [-9112.15, -2918.97], [-9109.47, -2911.37]], roof: 1 },
      { ring: [[-9124.36, -2917.78], [-9120.76, -2907.53], [-9121.13, -2907.4], [-9124.74, -2917.65]], top: -131.73, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9121.27, -2907.78], [-9113.46, -2910.53], [-9113.33, -2910.15], [-9121.13, -2907.4]], top: -131.73, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9115.07, -2909.4], [-9109.47, -2911.37], [-9109.34, -2910.99], [-9114.94, -2909.02]], top: -131.73, closed: true, colour: C.rubble, timber: 'none', socket: true }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9125.32, -126.23, -2918.24, -9120.8, -124.24, -2919.03, -9121.05, -124.24, -2919.74],
        [-9121.05, -124.24, -2919.74, -9120.8, -124.24, -2919.03, -9116.47, -126.23, -2921.35],
        [-9116.47, -126.23, -2921.35, -9120.8, -124.24, -2919.03, -9112.5, -126.23, -2910.07],
        [-9120.8, -124.24, -2919.03, -9117.33, -124.24, -2909.16, -9112.5, -126.23, -2910.07],
        [-9112.5, -126.23, -2910.07, -9117.33, -124.24, -2909.16, -9117.08, -124.24, -2908.45],
        [-9117.08, -124.24, -2908.45, -9117.33, -124.24, -2909.16, -9121.35, -126.23, -2906.95],
        [-9117.33, -124.24, -2909.16, -9120.8, -124.24, -2919.03, -9121.35, -126.23, -2906.95],
        [-9120.8, -124.24, -2919.03, -9125.32, -126.23, -2918.24, -9121.35, -126.23, -2906.95]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-9115.25, -124.86, -2909.89, -9115.07, -124.86, -2909.4, -9114.78, -124.95, -2910.06],
        [-9114.78, -124.95, -2910.06, -9115.07, -124.86, -2909.4, -9113.46, -125.19, -2910.52],
        [-9115.07, -124.86, -2909.4, -9109.47, -125.9, -2911.37, -9113.46, -125.19, -2910.52],
        [-9115.96, -125.19, -2917.63, -9115.79, -125.19, -2917.16, -9112.15, -125.9, -2918.97],
        [-9115.79, -125.19, -2917.16, -9113.46, -125.19, -2910.52, -9112.15, -125.9, -2918.97],
        [-9113.46, -125.19, -2910.52, -9109.47, -125.9, -2911.37, -9112.15, -125.9, -2918.97]
      ]
    }],
    outline: [[-9115.96, -2917.63], [-9116.93, -2920.4], [-9124.74, -2917.65], [-9121.13, -2907.4], [-9115.11, -2909.52], [-9114.94, -2909.02], [-9109.34, -2910.99], [-9112.15, -2918.97]],
    balconies: [
      { on: [[-9120.89, -2907.91], [-9113.46, -2910.53]], s0: 0.5, s1: 5.75, floors: [-129], depth: 1.3, rail: 'timber' },
      { on: [[-9115.07, -2909.4], [-9109.47, -2911.37]], s0: 0.5, s1: 5.25, floors: [-129], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9109.47, -2911.37], [-9112.15, -2918.97]], s: 4.03, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9120.51, -2915.49, -123.34]]
  },
  {
    // The eastern of the two houses of 1981–85 at Schluochtstrasse 40 (two storeys in the Swiss building register; ridge
    // -117.6; batches 5 and 2 and 1 of 11/1695/1039, 213 m², a pitched block and a flat-roofed one beside each other with
    // a low wing on the west). No photograph shows it (Mapillary has no views here, and no web image search could be run
    // this round): white render under dark logs, green shutters and a timber balcony to the valley are guessed after the
    // chalets and holiday houses of the Schluocht above the village (white or cream render under larch boards or dark
    // logs, brown or green shutters, timber balconies to the valley, roofs of dark sheet or grey slabs).
    id: 'w331946691', name: 'the house at Schluochtstrasse 40',
    exclude: [{ x: -9106, z: -2928, r: 3 }, { x: -9100.2, z: -2928.7, r: 3 }, { x: -9099.6, z: -2932.1, r: 3 }],
    floor: -130.11, storey: 2.78, base: -131.16, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -121.77, colour: C.logs },
    parts: [
      { ring: [[-9105.48, -2932.79], [-9110.07, -2932.36], [-9109.21, -2923], [-9102, -2923.66], [-9102.04, -2924.11], [-9103.89, -2923.94], [-9104.21, -2927.5], [-9105, -2927.43]], roof: 0 },
      { ring: [[-9103.89, -2923.94], [-9095.82, -2924.68], [-9096.63, -2933.48], [-9104.7, -2932.74]], roof: 1 },
      { ring: [[-9105, -2927.43], [-9105.72, -2935.58], [-9094.36, -2936.63], [-9093.57, -2928.48]], roof: 2 },
      { ring: [[-9110.07, -2932.36], [-9109.17, -2922.6], [-9109.57, -2922.57], [-9110.47, -2932.32]], top: -127.33, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9109.61, -2922.96], [-9102, -2923.66], [-9101.96, -2923.26], [-9109.57, -2922.57]], top: -127.33, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9103.89, -2923.94], [-9095.42, -2924.72], [-9095.39, -2924.32], [-9103.85, -2923.54]], top: -127.33, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9095.78, -2924.28], [-9096.63, -2933.48], [-9096.23, -2933.52], [-9095.39, -2924.32]], top: -127.33, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9093.53, -2928.08], [-9094.36, -2936.63], [-9093.96, -2936.67], [-9093.13, -2928.12]], top: -124.55, closed: true, colour: C.rubble, timber: 'none', socket: true },
      { ring: [[-9105, -2927.43], [-9093.17, -2928.52], [-9093.14, -2928.12], [-9104.96, -2927.03]], top: -124.55, closed: true, colour: C.rubble, timber: 'none', socket: true }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9105.48, -123.9, -2932.79, -9110.07, -124.08, -2932.36, -9105.45, -123.9, -2932.54],
        [-9105.45, -123.9, -2932.54, -9110.07, -124.08, -2932.36, -9105, -123.9, -2927.43],
        [-9110.07, -124.08, -2932.36, -9109.21, -124.08, -2923, -9105, -123.9, -2927.43],
        [-9104.21, -123.87, -2927.5, -9105, -123.9, -2927.43, -9103.89, -123.87, -2923.94],
        [-9105, -123.9, -2927.43, -9109.21, -124.08, -2923, -9103.89, -123.87, -2923.94],
        [-9102.04, -123.79, -2924.11, -9102.29, -123.8, -2924.08, -9102, -123.79, -2923.66],
        [-9102.29, -123.8, -2924.08, -9103.89, -123.87, -2923.94, -9102, -123.79, -2923.66],
        [-9103.89, -123.87, -2923.94, -9109.21, -124.08, -2923, -9102, -123.79, -2923.66]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-9105.78, -120.21, -2933.64, -9100.8, -117.56, -2933.1, -9100.9, -117.56, -2934.09],
        [-9100.9, -117.56, -2934.09, -9100.8, -117.56, -2933.1, -9095.72, -120.21, -2934.57],
        [-9095.72, -120.21, -2934.57, -9100.8, -117.56, -2933.1, -9094.73, -120.21, -2923.77],
        [-9100.8, -117.56, -2933.1, -9100, -117.56, -2924.29, -9094.73, -120.21, -2923.77],
        [-9094.73, -120.21, -2923.77, -9100, -117.56, -2924.29, -9099.9, -117.56, -2923.3],
        [-9099.9, -117.56, -2923.3, -9100, -117.56, -2924.29, -9104.79, -120.21, -2922.85],
        [-9100, -117.56, -2924.29, -9100.8, -117.56, -2933.1, -9104.79, -120.21, -2922.85],
        [-9100.8, -117.56, -2933.1, -9105.78, -120.21, -2933.64, -9104.79, -120.21, -2922.85]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-9105.85, -117.88, -2934.22, -9105.6, -117.88, -2934.24, -9105.99, -118.73, -2935.81],
        [-9105.6, -117.88, -2934.24, -9095.78, -117.88, -2935.14, -9105.99, -118.73, -2935.81],
        [-9095.78, -117.88, -2935.14, -9094.36, -118.6, -2936.63, -9105.99, -118.73, -2935.81],
        [-9105.99, -118.73, -2935.81, -9094.36, -118.6, -2936.63, -9094.09, -118.73, -2936.9],
        [-9094.09, -118.73, -2936.9, -9094.36, -118.6, -2936.63, -9093.3, -118.73, -2928.26],
        [-9094.36, -118.6, -2936.63, -9095.78, -117.88, -2935.14, -9093.3, -118.73, -2928.26],
        [-9095.78, -117.88, -2935.14, -9095.15, -117.88, -2928.34, -9093.3, -118.73, -2928.26],
        [-9093.3, -118.73, -2928.26, -9095.15, -117.88, -2928.34, -9095.13, -117.88, -2928.09],
        [-9096.12, -117.88, -2928, -9095.13, -117.88, -2928.09, -9096.15, -117.88, -2928.24],
        [-9095.13, -117.88, -2928.09, -9095.15, -117.88, -2928.34, -9096.15, -117.88, -2928.24],
        [-9096.15, -117.88, -2928.24, -9095.15, -117.88, -2928.34, -9096.63, -117.88, -2933.48],
        [-9095.15, -117.88, -2928.34, -9095.78, -117.88, -2935.14, -9096.63, -117.88, -2933.48],
        [-9095.78, -117.88, -2935.14, -9105.6, -117.88, -2934.24, -9096.63, -117.88, -2933.48],
        [-9096.63, -117.88, -2933.48, -9105.6, -117.88, -2934.24, -9104.7, -117.88, -2932.74],
        [-9105.6, -117.88, -2934.24, -9105.85, -117.88, -2934.22, -9104.7, -117.88, -2932.74],
        [-9105.85, -117.88, -2934.22, -9105.23, -117.88, -2927.16, -9104.7, -117.88, -2932.74],
        [-9104.7, -117.88, -2932.74, -9105.23, -117.88, -2927.16, -9104.21, -117.88, -2927.5],
        [-9105.23, -117.88, -2927.16, -9104.19, -117.88, -2927.25, -9104.21, -117.88, -2927.5]
      ]
    }],
    outline: [[-9105.72, -2935.58], [-9105.47, -2932.79], [-9110.47, -2932.32], [-9109.57, -2922.57], [-9101.96, -2923.26], [-9102, -2923.71], [-9095.39, -2924.32], [-9095.72, -2927.88], [-9093.13, -2928.12], [-9093.96, -2936.67]],
    balconies: [
      { on: [[-9109.21, -2923], [-9102, -2923.66]], s0: 0.5, s1: 4.75, floors: [-127.33], depth: 1.3, rail: 'timber' },
      { on: [[-9103.89, -2923.94], [-9095.82, -2924.68]], s0: 4, s1: 7.5, floors: [-127.33], depth: 1.3, rail: 'timber' },
      { on: [[-9103.89, -2923.94], [-9095.82, -2924.68]], s0: 2, s1: 7.5, floors: [-124.55], depth: 1.3, rail: 'timber' },
      { on: [[-9103.89, -2923.94], [-9095.82, -2924.68]], s0: 0.75, s1: 7.25, floors: [-121.77], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9094.36, -2936.63], [-9105.72, -2935.58]], s: 5.7, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9099.67, -2933.03, -116.98]]
  },
  {
    // A hay barn on the meadow Neben der Schluocht (the register has no entry for it; ridge -95.0; batch 0 of
    // 11/1693/1038, 37 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): dark boards over a rubble foot and a hay door are guessed after the hay barns on the meadows above Langwies
    // (dark boards on rubble feet, small hay doors, roofs of grey slabs).
    id: 'w331946315', name: 'the barn Neben der Schluocht',
    exclude: [{ x: -9322.7, z: -2886.4, r: 3 }],
    floor: -102.83, storey: 3.09, base: -103.88, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -99.74, colour: C.barn },
    winUpTo: -99.74,
    parts: [
      { ring: [[-9321.83, -2882.16], [-9318.54, -2887.21], [-9323.65, -2890.55], [-9326.95, -2885.5]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9321.15, -95, -2888.91, -9324.44, -95, -2883.87, -9321.62, -96.52, -2881.13],
        [-9321.62, -96.52, -2881.13, -9324.44, -95, -2883.87, -9324.85, -95, -2883.24],
        [-9324.85, -95, -2883.24, -9324.44, -95, -2883.87, -9327.98, -96.61, -2885.28],
        [-9327.98, -96.61, -2885.28, -9324.44, -95, -2883.87, -9323.87, -96.61, -2891.58],
        [-9324.44, -95, -2883.87, -9321.15, -95, -2888.91, -9323.87, -96.61, -2891.58],
        [-9323.87, -96.61, -2891.58, -9321.15, -95, -2888.91, -9320.74, -95, -2889.54],
        [-9320.74, -95, -2889.54, -9321.15, -95, -2888.91, -9317.5, -96.52, -2887.43],
        [-9321.15, -95, -2888.91, -9321.62, -96.52, -2881.13, -9317.5, -96.52, -2887.43]
      ]
    }],
    outline: [[-9321.83, -2882.16], [-9318.54, -2887.21], [-9323.65, -2890.55], [-9326.95, -2885.5]],
    doors: [
      { on: [[-9321.83, -2882.16], [-9318.54, -2887.21]], s: 3.01, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-9326.95, -2885.5], [-9321.83, -2882.16]], s: 3.06, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A Walser farmhouse of before 1919 at Pirigenstrasse 8 (two storeys in the Swiss building register; ridge 14.3; batch
    // 5 of 11/1694/1041, 50 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run
    // this round): a whitewashed ground floor under dark logs, green shutters and a carved balcony to the valley are
    // guessed after the old Walser farms and stables along the Pirigenstrasse above the Schluocht (whitewashed rubble
    // ground floors under dark logs, dark barns on rubble feet, roofs of grey slabs).
    id: 'w331946286', name: 'the farmhouse at Pirigenstrasse 8',
    exclude: [{ x: -9223.2, z: -3140.7, r: 3 }],
    floor: 4.12, storey: 2.79, base: 3.07, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 6.91, colour: C.logs },
    parts: [
      { ring: [[-9220.25, -3140.65], [-9219.31, -3143.91], [-9224.81, -3145.49], [-9227.21, -3137.17], [-9222.45, -3135.79], [-9220.99, -3140.86]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9222.09, 14.35, -3145.75, -9222.37, 14.35, -3144.79, -9218.81, 12.74, -3144.8],
        [-9218.07, 12.38, -3144.59, -9218.81, 12.74, -3144.8, -9219.57, 12.38, -3139.41],
        [-9219.57, 12.38, -3139.41, -9218.81, 12.74, -3144.8, -9220.31, 12.74, -3139.63],
        [-9218.81, 12.74, -3144.8, -9222.37, 14.35, -3144.79, -9220.31, 12.74, -3139.63],
        [-9222.37, 14.35, -3144.79, -9224.77, 14.35, -3136.47, -9220.31, 12.74, -3139.63],
        [-9220.31, 12.74, -3139.63, -9224.77, 14.35, -3136.47, -9221.77, 12.74, -3134.56],
        [-9221.77, 12.74, -3134.56, -9224.77, 14.35, -3136.47, -9225.05, 14.35, -3135.5],
        [-9225.05, 14.35, -3135.5, -9224.77, 14.35, -3136.47, -9228.45, 12.93, -3136.48],
        [-9228.45, 12.93, -3136.48, -9224.77, 14.35, -3136.47, -9225.5, 12.93, -3146.73],
        [-9224.77, 14.35, -3136.47, -9222.37, 14.35, -3144.79, -9225.5, 12.93, -3146.73],
        [-9222.37, 14.35, -3144.79, -9222.09, 14.35, -3145.75, -9225.5, 12.93, -3146.73]
      ]
    }],
    outline: [[-9220.25, -3140.65], [-9219.31, -3143.91], [-9224.81, -3145.49], [-9227.21, -3137.17], [-9222.45, -3135.79], [-9220.99, -3140.86]],
    balconies: [
      { on: [[-9227.21, -3137.17], [-9222.45, -3135.79]], s0: 0.5, s1: 4.25, floors: [6.91, 9.7], depth: 1.1, rail: 'carved' },
      { on: [[-9222.45, -3135.79], [-9220.99, -3140.86]], s0: 0.5, s1: 4.75, floors: [6.91, 9.7], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-9224.81, -3145.49], [-9227.21, -3137.17]], s: 4.33, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9223.99, -3142.41, 15.25]]
  },
  {
    // A small house of 1971–80 at Pirigenstrasse 10 (one storey in the Swiss building register; ridge 11.4; batches 6 and
    // 4 of 11/1694/1041, 58 m², two halves under two roofs). No photograph shows it (Mapillary has no views here, and no
    // web image search could be run this round): white render under larch boards and brown shutters are guessed after the
    // old Walser farms and stables along the Pirigenstrasse above the Schluocht (whitewashed rubble ground floors under
    // dark logs, dark barns on rubble feet, roofs of grey slabs).
    id: 'w331946288', name: 'the house at Pirigenstrasse 10',
    exclude: [{ x: -9240.9, z: -3136.6, r: 3 }, { x: -9236, z: -3135.2, r: 3 }],
    floor: 2.16, storey: 2.65, base: 1.11, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 7.46, colour: C.larch },
    parts: [
      { ring: [[-9239.88, -3132.81], [-9244.42, -3134.94], [-9241.89, -3140.35], [-9237.34, -3138.21]], roof: 0 },
      { ring: [[-9239.51, -3133.59], [-9235.17, -3131.56], [-9232.99, -3136.21], [-9238.41, -3138.75]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9239.39, 10.1, -3131.48, -9242.1, 11.43, -3133.85, -9242.53, 11.43, -3132.95],
        [-9242.53, 11.43, -3132.95, -9242.1, 11.43, -3133.85, -9245.75, 10.19, -3134.46],
        [-9245.75, 10.19, -3134.46, -9242.1, 11.43, -3133.85, -9242.37, 10.19, -3141.68],
        [-9242.1, 11.43, -3133.85, -9239.57, 11.43, -3139.26, -9242.37, 10.19, -3141.68],
        [-9242.37, 10.19, -3141.68, -9239.57, 11.43, -3139.26, -9239.15, 11.43, -3140.16],
        [-9239.15, 11.43, -3140.16, -9239.57, 11.43, -3139.26, -9236.01, 10.1, -3138.69],
        [-9239.57, 11.43, -3139.26, -9242.1, 11.43, -3133.85, -9236.01, 10.1, -3138.69],
        [-9242.1, 11.43, -3133.85, -9239.39, 10.1, -3131.48, -9236.01, 10.1, -3138.69]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-9239.72, 9.56, -3133.14, -9234.93, 8.19, -3130.89, -9239.51, 9.56, -3133.59],
        [-9239.51, 9.56, -3133.59, -9234.93, 8.19, -3130.89, -9237.34, 9.56, -3138.21],
        [-9234.93, 8.19, -3130.89, -9232.32, 8.19, -3136.45, -9237.34, 9.56, -3138.21],
        [-9232.32, 8.19, -3136.45, -9238.65, 10, -3139.41, -9237.34, 9.56, -3138.21],
        [-9237.34, 9.56, -3138.21, -9238.65, 10, -3139.41, -9238.42, 9.87, -3138.72],
        [-9238.42, 9.87, -3138.72, -9238.65, 10, -3139.41, -9238.87, 10, -3138.93]
      ]
    }],
    outline: [[-9238.42, -3138.72], [-9241.89, -3140.35], [-9244.42, -3134.94], [-9239.88, -3132.81], [-9239.51, -3133.59], [-9235.17, -3131.56], [-9232.99, -3136.21], [-9238.41, -3138.75]],
    doors: [
      { on: [[-9241.89, -3140.35], [-9244.42, -3134.94]], s: 2.99, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9240.53, -3135.09, 12.33]]
  },
  {
    // A Walser farmhouse of before 1919 at Pirigenstrasse 12 (two storeys in the Swiss building register; ridge 11.9;
    // batch 2 of 11/1694/1041, 42 m²). No photograph shows it (Mapillary has no views here, and no web image search could
    // be run this round): a whitewashed ground floor under dark logs, brown shutters and a carved balcony to the valley
    // are guessed after the old Walser farms and stables along the Pirigenstrasse above the Schluocht (whitewashed rubble
    // ground floors under dark logs, dark barns on rubble feet, roofs of grey slabs).
    id: 'w331946282', name: 'the farmhouse at Pirigenstrasse 12',
    exclude: [{ x: -9246, z: -3142.1, r: 3 }],
    floor: 2.14, storey: 2.83, base: 1.09, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 4.97, colour: C.logs },
    parts: [
      { ring: [[-9246.36, -3136.92], [-9241.75, -3144.91], [-9245.7, -3147.19], [-9250.31, -3139.2]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9243.22, 11.9, -3146.92, -9243.72, 11.9, -3146.05, -9240.38, 10.57, -3145.28],
        [-9240.38, 10.57, -3145.28, -9243.72, 11.9, -3146.05, -9246, 10.57, -3135.55],
        [-9243.72, 11.9, -3146.05, -9248.33, 11.9, -3138.05, -9246, 10.57, -3135.55],
        [-9246, 10.57, -3135.55, -9248.33, 11.9, -3138.05, -9248.83, 11.9, -3137.19],
        [-9248.83, 11.9, -3137.19, -9248.33, 11.9, -3138.05, -9251.68, 10.85, -3138.83],
        [-9248.33, 11.9, -3138.05, -9243.72, 11.9, -3146.05, -9251.68, 10.85, -3138.83],
        [-9251.68, 10.85, -3138.83, -9243.72, 11.9, -3146.05, -9246.06, 10.85, -3148.56],
        [-9243.72, 11.9, -3146.05, -9243.22, 11.9, -3146.92, -9246.06, 10.85, -3148.56]
      ]
    }],
    outline: [[-9246.36, -3136.92], [-9241.75, -3144.91], [-9245.7, -3147.19], [-9250.31, -3139.2]],
    balconies: [
      { on: [[-9250.31, -3139.2], [-9246.36, -3136.92]], s0: 0.5, s1: 4, floors: [4.97, 7.8], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-9245.7, -3147.19], [-9250.31, -3139.2]], s: 4.61, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9245.96, -3143.96, 12.8]]
  },
  {
    // A Walser farmhouse of before 1919 at Pirigenstrasse 16 (two storeys in the Swiss building register; ridge 19.3;
    // batch 0 of 11/1694/1041, 32 m²). No photograph shows it (Mapillary has no views here, and no web image search could
    // be run this round): a whitewashed ground floor under dark logs, green shutters and a carved balcony to the valley
    // are guessed after the old Walser farms and stables along the Pirigenstrasse above the Schluocht (whitewashed rubble
    // ground floors under dark logs, dark barns on rubble feet, roofs of grey slabs).
    id: 'w331946280', name: 'the farmhouse at Pirigenstrasse 16',
    exclude: [{ x: -9299.2, z: -3192.5, r: 3 }],
    floor: 9.3, storey: 2.92, base: 8.25, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 12.22, colour: C.logs },
    parts: [
      { ring: [[-9299.1, -3188.22], [-9295.57, -3194.75], [-9299.33, -3196.78], [-9302.86, -3190.26]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9297.01, 19.34, -3196.67, -9297.49, 19.34, -3195.79, -9294.22, 18.01, -3195.16],
        [-9297.49, 19.34, -3195.79, -9301.01, 19.34, -3189.26, -9294.22, 18.01, -3195.16],
        [-9294.22, 18.01, -3195.16, -9301.01, 19.34, -3189.26, -9298.69, 18.01, -3186.87],
        [-9298.69, 18.01, -3186.87, -9301.01, 19.34, -3189.26, -9301.49, 19.34, -3188.38],
        [-9301.49, 19.34, -3188.38, -9301.01, 19.34, -3189.26, -9304.21, 18.01, -3189.85],
        [-9301.01, 19.34, -3189.26, -9297.49, 19.34, -3195.79, -9304.21, 18.01, -3189.85],
        [-9304.21, 18.01, -3189.85, -9297.49, 19.34, -3195.79, -9299.74, 18.01, -3198.14],
        [-9297.49, 19.34, -3195.79, -9297.01, 19.34, -3196.67, -9299.74, 18.01, -3198.14]
      ]
    }],
    outline: [[-9299.1, -3188.22], [-9295.57, -3194.75], [-9299.33, -3196.78], [-9302.86, -3190.26]],
    balconies: [
      { on: [[-9302.86, -3190.26], [-9299.1, -3188.22]], s0: 0.5, s1: 3.75, floors: [12.22, 15.14], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-9299.1, -3188.22], [-9295.57, -3194.75]], s: 3.71, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9299.37, -3194.2, 20.24]]
  },
  {
    // A barn on the meadow Uf brochna Gada above the Pirigenstrasse (the register has no entry for it; ridge 36.1; batch 1
    // of 11/1694/1041, 46 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run
    // this round): dark boards over a rubble foot with a row of small stable windows and a hay door are guessed after the
    // hay barns on the meadows above Langwies (dark boards on rubble feet, small hay doors, roofs of grey slabs).
    id: 'w331946277', name: 'the barn at Uf brochna Gada',
    exclude: [{ x: -9267.8, z: -3212.4, r: 3 }],
    floor: 26.95, storey: 2.65, base: 25.9, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 29.6, colour: C.barn },
    winUpTo: 29.6,
    parts: [
      { ring: [[-9265.29, -3208.23], [-9263.94, -3214.99], [-9270.26, -3216.54], [-9271.66, -3209.5]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9267, 36.09, -3216.51, -9267.15, 36.09, -3215.78, -9263.06, 34.57, -3215.55],
        [-9267.15, 36.09, -3215.78, -9268.52, 36.09, -3208.87, -9263.06, 34.57, -3215.55],
        [-9263.06, 34.57, -3215.55, -9268.52, 36.09, -3208.87, -9264.7, 34.57, -3207.34],
        [-9264.7, 34.57, -3207.34, -9268.52, 36.09, -3208.87, -9268.67, 36.09, -3208.14],
        [-9268.67, 36.09, -3208.14, -9268.52, 36.09, -3208.87, -9272.55, 34.67, -3208.91],
        [-9268.52, 36.09, -3208.87, -9267.15, 36.09, -3215.78, -9272.55, 34.67, -3208.91],
        [-9272.55, 34.67, -3208.91, -9267.15, 36.09, -3215.78, -9270.84, 34.67, -3217.45],
        [-9267.15, 36.09, -3215.78, -9267, 36.09, -3216.51, -9270.84, 34.67, -3217.45]
      ]
    }],
    outline: [[-9265.29, -3208.23], [-9263.94, -3214.99], [-9270.26, -3216.54], [-9271.66, -3209.5]],
    doors: [
      { on: [[-9270.26, -3216.54], [-9271.66, -3209.5]], s: 3.59, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn on the meadows below In da Schlüecht (the register has no entry for it; ridge 47.9; batch 0 of 11/1693/1042,
    // 36 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this round): dark
    // boards over a rubble foot and a hay door are guessed after the hay barns on the meadows above Langwies (dark boards
    // on rubble feet, small hay doors, roofs of grey slabs).
    id: 'w331946275', name: 'the barn below In da Schlüecht',
    exclude: [{ x: -9317.3, z: -3261.2, r: 3 }],
    floor: 38.63, storey: 2.65, base: 37.58, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 41.28, colour: C.barn },
    winUpTo: 41.28,
    parts: [
      { ring: [[-9316.05, -3257.13], [-9313.27, -3262.37], [-9318.64, -3265.22], [-9321.42, -3259.99]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9315.59, 47.89, -3264.46, -9315.95, 47.89, -3263.8, -9312.25, 46.28, -3262.68],
        [-9312.25, 46.28, -3262.68, -9315.95, 47.89, -3263.8, -9315.74, 46.28, -3256.12],
        [-9315.95, 47.89, -3263.8, -9318.73, 47.89, -3258.56, -9315.74, 46.28, -3256.12],
        [-9315.74, 46.28, -3256.12, -9318.73, 47.89, -3258.56, -9319.08, 47.89, -3257.89],
        [-9319.08, 47.89, -3257.89, -9318.73, 47.89, -3258.56, -9322.43, 46.28, -3259.68],
        [-9318.73, 47.89, -3258.56, -9315.95, 47.89, -3263.8, -9322.43, 46.28, -3259.68],
        [-9322.43, 46.28, -3259.68, -9315.95, 47.89, -3263.8, -9318.95, 46.28, -3266.24],
        [-9315.95, 47.89, -3263.8, -9315.59, 47.89, -3264.46, -9318.95, 46.28, -3266.24]
      ]
    }],
    outline: [[-9316.05, -3257.13], [-9313.27, -3262.37], [-9318.64, -3265.22], [-9321.42, -3259.99]],
    doors: [
      { on: [[-9318.64, -3265.22], [-9321.42, -3259.99]], s: 2.96, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-9321.42, -3259.99], [-9316.05, -3257.13]], s: 3.04, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An old farmhouse of before 1919 at Pirigenstrasse 46 by the Schluocht at 1645 m, a holiday house today (two storeys
    // in the Swiss building register; ridge 96.2; batch 1 of 11/1694/1044, 43 m²). No photograph shows it (Mapillary has
    // no views here, and no web image search could be run this round): a whitewashed ground floor under dark logs, green
    // shutters and a carved balcony to the valley are guessed after the old Walser farms and stables along the
    // Pirigenstrasse above the Schluocht (whitewashed rubble ground floors under dark logs, dark barns on rubble feet,
    // roofs of grey slabs).
    id: 'w304248756', name: 'the Ferienhaus at Pirigenstrasse 46',
    exclude: [{ x: -9287.4, z: -3492.1, r: 3 }],
    floor: 86.68, storey: 2.65, base: 85.63, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 89.33, colour: C.logs },
    parts: [
      { ring: [[-9288.11, -3487.5], [-9282.82, -3491.49], [-9286.74, -3496.69], [-9292.03, -3492.69]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9291.03, 96.2, -3489.71, -9290.24, 96.2, -3490.32, -9293.43, 94.64, -3492.89],
        [-9293.43, 94.64, -3492.89, -9290.24, 96.2, -3490.32, -9286.54, 94.64, -3498.09],
        [-9290.24, 96.2, -3490.32, -9284.94, 96.2, -3494.31, -9286.54, 94.64, -3498.09],
        [-9286.54, 94.64, -3498.09, -9284.94, 96.2, -3494.31, -9284.14, 96.2, -3494.91],
        [-9284.14, 96.2, -3494.91, -9284.94, 96.2, -3494.31, -9281.42, 94.5, -3491.3],
        [-9281.42, 94.5, -3491.3, -9284.94, 96.2, -3494.31, -9288.31, 94.5, -3486.1],
        [-9284.94, 96.2, -3494.31, -9290.24, 96.2, -3490.32, -9288.31, 94.5, -3486.1],
        [-9290.24, 96.2, -3490.32, -9291.03, 96.2, -3489.71, -9288.31, 94.5, -3486.1]
      ]
    }],
    outline: [[-9288.11, -3487.5], [-9282.82, -3491.49], [-9286.74, -3496.69], [-9292.03, -3492.69]],
    balconies: [
      { on: [[-9292.03, -3492.69], [-9288.11, -3487.5]], s0: 0.5, s1: 6, floors: [89.33, 91.98], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-9282.82, -3491.49], [-9286.74, -3496.69]], s: 3.26, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9288.08, -3490.81, 97.1]]
  },
  {
    // The old stable and barn of before 1919 beside the Ferienhaus at Pirigenstrasse 46 (the register gives it the house's
    // number; ridge 96.2; batch 0 of 11/1694/1044, 50 m²). No photograph shows it (Mapillary has no views here, and no web
    // image search could be run this round): dark boards over a rubble foot with a row of small stable windows and a hay
    // door are guessed after the old Walser farms and stables along the Pirigenstrasse above the Schluocht (whitewashed
    // rubble ground floors under dark logs, dark barns on rubble feet, roofs of grey slabs).
    id: 'w304248757', name: 'the stable at Pirigenstrasse 46',
    exclude: [{ x: -9283.3, z: -3484.8, r: 3 }],
    floor: 86.37, storey: 2.67, base: 85.32, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 89.04, colour: C.barn },
    winUpTo: 89.04,
    parts: [
      { ring: [[-9285, -3479.83], [-9278.13, -3485.01], [-9281.64, -3489.66], [-9288.5, -3484.48]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9279.48, 96.18, -3488.46, -9280.28, 96.18, -3487.85, -9276.73, 94.33, -3484.81],
        [-9280.28, 96.18, -3487.85, -9287.14, 96.18, -3482.68, -9276.73, 94.33, -3484.81],
        [-9276.73, 94.33, -3484.81, -9287.14, 96.18, -3482.68, -9285.19, 94.33, -3478.43],
        [-9285.19, 94.33, -3478.43, -9287.14, 96.18, -3482.68, -9287.94, 96.18, -3482.08],
        [-9287.94, 96.18, -3482.08, -9287.14, 96.18, -3482.68, -9289.91, 94.48, -3484.68],
        [-9289.91, 94.48, -3484.68, -9287.14, 96.18, -3482.68, -9281.45, 94.48, -3491.06],
        [-9287.14, 96.18, -3482.68, -9280.28, 96.18, -3487.85, -9281.45, 94.48, -3491.06],
        [-9280.28, 96.18, -3487.85, -9279.48, 96.18, -3488.46, -9281.45, 94.48, -3491.06]
      ]
    }],
    outline: [[-9285, -3479.83], [-9278.13, -3485.01], [-9281.64, -3489.66], [-9288.5, -3484.48]],
    doors: [
      { on: [[-9285, -3479.83], [-9278.13, -3485.01]], s: 4.3, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A hay barn high on the Dürrmatta at 1730 m (the register has no entry for it; ridge 179.5; batch 0 of 11/1693/1045,
    // 43 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this round): grey
    // weathered boards over a rubble foot and a hay door are guessed after the hay barns on the meadows above Langwies
    // (dark boards on rubble feet, small hay doors, roofs of grey slabs).
    id: 'w304248752', name: 'the barn on the Dürrmatta',
    exclude: [{ x: -9379.6, z: -3647.8, r: 3 }],
    floor: 170.01, storey: 2.65, base: 168.96, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 172.66, colour: C.greyLogs },
    winUpTo: 172.66,
    parts: [
      { ring: [[-9379.43, -3644.48], [-9376.01, -3644.93], [-9376.43, -3651.11], [-9383.15, -3650.66], [-9382.73, -3644.32]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9382.78, 178.23, -3645.01, -9379.29, 179.23, -3644.5, -9380.21, 179.37, -3650.86],
        [-9380.21, 179.37, -3650.86, -9379.29, 179.23, -3644.5, -9379.81, 179.49, -3650.88],
        [-9379.81, 179.49, -3650.88, -9379.29, 179.23, -3644.5, -9379.41, 179.36, -3650.91],
        [-9379.41, 179.36, -3650.91, -9379.29, 179.23, -3644.5, -9376.06, 178.22, -3645.61],
        [-9375.22, 177.94, -3644.28, -9376.06, 178.22, -3645.61, -9379.22, 179.2, -3643.75],
        [-9376.06, 178.22, -3645.61, -9379.29, 179.23, -3644.5, -9379.22, 179.2, -3643.75],
        [-9379.29, 179.23, -3644.5, -9382.78, 178.23, -3645.01, -9379.22, 179.2, -3643.75],
        [-9379.22, 179.2, -3643.75, -9382.78, 178.23, -3645.01, -9383.43, 177.94, -3643.53],
        [-9383.43, 177.94, -3643.53, -9382.78, 178.23, -3645.01, -9383.95, 178.02, -3651.36],
        [-9382.78, 178.23, -3645.01, -9380.21, 179.37, -3650.86, -9383.95, 178.02, -3651.36],
        [-9383.95, 178.02, -3651.36, -9380.21, 179.37, -3650.86, -9379.87, 179.52, -3651.63],
        [-9380.21, 179.37, -3650.86, -9379.81, 179.49, -3650.88, -9379.87, 179.52, -3651.63],
        [-9379.81, 179.49, -3650.88, -9379.41, 179.36, -3650.91, -9379.87, 179.52, -3651.63],
        [-9379.87, 179.52, -3651.63, -9379.41, 179.36, -3650.91, -9375.73, 177.94, -3651.91],
        [-9379.41, 179.36, -3650.91, -9376.06, 178.22, -3645.61, -9375.73, 177.94, -3651.91],
        [-9376.06, 178.22, -3645.61, -9375.22, 177.94, -3644.28, -9375.73, 177.94, -3651.91]
      ]
    }],
    outline: [[-9379.43, -3644.48], [-9376.01, -3644.93], [-9376.43, -3651.11], [-9383.15, -3650.66], [-9382.73, -3644.32]],
    doors: [
      { on: [[-9383.15, -3650.66], [-9382.73, -3644.32]], s: 3.18, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-9376.43, -3651.11], [-9383.15, -3650.66]], s: 3.37, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  }
];
lowerHouses('schluochtstrasse', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

/**
 * The buildings the survey has under today's ground (the terrain model runs over them): their batches taken out, their
 * OpenStreetMap footprints given no walls (js/landmarks.js), nothing drawn
 */
export const BURIED = [
  { id: 'w1513895731', name: 'the garage under the meadow by Schluochtstrasse 20', exclude: [{ x: -9240.6, z: -2790.8, r: 3 }] }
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
  wiselti: [-9368, -172, -2640, -9375, -176, -2672],
  arosastrasse: [-9298, -178, -2678, -9308, -176, -2712],
  schluocht: [-9238, -165, -2712, -9258, -168, -2760],
  schluochtOben: [-9150, -120, -2800, -9112, -132, -2850],
  pirigen: [-9228, 8, -3108, -9235, 6, -3140]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
