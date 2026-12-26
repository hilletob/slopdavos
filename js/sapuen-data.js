// The Walser houses, the inn, the huts and the stables of Medergen and of Sapün below the Heimeli, high in the side valleys of
// Langwies in the Schanfigg (js/sapuen.js), grouped by hamlet: along the Medergerstrasse the houses of Medergen (104–145) with
// the Restaurant Alpenrose and the Hirtenhütte; in the fields round it the stables on the Ober Boda, the Hopawis and the
// Rossboda; in Sapün the barn on the Matta, the houses, the stable and the barn of the Dörfji (Sapünerstrasse 58–76), the
// houses, barn and stable by the Hautweg (98–101) and the barn on the Sapüner Wäg: the round's buildings (qh-a … qh-zq) by
// hand in one module. Each its surveyed volumes, its roofs and its look. Pure data and frame maths, shared by the browser
// module and the tests.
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
  // (the weathered silver-grey logs and boards of the alps' huts and barns)
  greyLogs: [0.15, 0.135, 0.12]
};
// The shutters' kinds (the walls' material draws them beside every window): none, green, white, brown, red; 5: none and
// the frames anthracite (the houses of today)
export const SHUTTERS = { none: 0, green: 1, white: 2, brown: 3, red: 4, dark: 5 };
// The names on the walls (the quarter's canvas atlas, js/sapuen.js paints its cells): the inn's and the herdsmen's hut's
export const ATLAS_SIZE = [1024, 256];
export const ATLAS = { alpenrose: [0, 0, 1024, 128], hirtenhuette: [0, 128, 1024, 128] };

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
    // A stable in the fields of the Ober Boda above Medergen, in no list of the register (ridge 451.6; batch 0 of
    // 11/1706/1021, 39 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): dark boards over a rubble foot and a hay door are guessed after the stables and hay barns in the fields
    // round Medergen (dark boards over rubble feet, roofs of grey slabs or dark sheet).
    id: 'w298107491', name: 'the stable on the Ober Boda',
    exclude: [{ x: -7075.9, z: -1067.9, r: 3 }],
    floor: 444.52, storey: 2.65, base: 443.47, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 447.17, colour: C.barn },
    winUpTo: 447.17,
    parts: [
      { ring: [[-7074.4, -1072.01], [-7079.99, -1069.26], [-7077.43, -1063.6], [-7071.83, -1066.37]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-7073.26, 451.58, -1069.31, -7073.4, 451.42, -1069.63, -7078.78, 451.42, -1066.64],
        [-7073.4, 451.42, -1069.63, -7079.27, 450.12, -1069.62, -7078.78, 451.42, -1066.64],
        [-7078.78, 451.42, -1066.64, -7079.27, 450.12, -1069.62, -7079.45, 451.41, -1066.32],
        [-7079.45, 451.41, -1066.32, -7079.27, 450.12, -1069.62, -7080.98, 449.75, -1069.61],
        [-7080.98, 449.75, -1069.61, -7079.27, 450.12, -1069.62, -7074.01, 450.26, -1073.04],
        [-7079.27, 450.12, -1069.62, -7073.4, 451.42, -1069.63, -7074.01, 450.26, -1073.04],
        [-7074.01, 450.26, -1073.04, -7073.4, 451.42, -1069.63, -7072.59, 451.6, -1069.63],
        [-7073.4, 451.42, -1069.63, -7073.26, 451.58, -1069.31, -7072.59, 451.6, -1069.63],
        [-7072.59, 451.6, -1069.63, -7073.26, 451.58, -1069.31, -7070.83, 450.34, -1066.03],
        [-7073.26, 451.58, -1069.31, -7078.78, 451.42, -1066.64, -7070.83, 450.34, -1066.03],
        [-7078.78, 451.42, -1066.64, -7079.45, 451.41, -1066.32, -7070.83, 450.34, -1066.03],
        [-7070.83, 450.34, -1066.03, -7079.45, 451.41, -1066.32, -7077.8, 450.09, -1062.59]
      ]
    }],
    outline: [[-7074.4, -1072.01], [-7079.99, -1069.26], [-7077.43, -1063.6], [-7071.83, -1066.37]],
    doors: [
      { on: [[-7077.43, -1063.6], [-7071.83, -1066.37]], s: 3.12, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable on the Hopawis below Medergen, in no list of the register (ridge 385.2; batch 0 of 11/1707/1022, 35 m²). No
    // photograph shows it (Mapillary has no views here, and no web image search could be run this round): dark boards over
    // a rubble foot and a hay door are guessed after the stables and hay barns in the fields round Medergen (dark boards
    // over rubble feet, roofs of grey slabs or dark sheet).
    id: 'w326950086', name: 'the stable on the Hopawis',
    exclude: [{ x: -6896, z: -1228.4, r: 3 }],
    floor: 377.02, storey: 3.3, base: 375.97, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 380.32, colour: C.greyLogs },
    winUpTo: 380.32,
    parts: [
      { ring: [[-6894.76, -1224.42], [-6892.02, -1229.43], [-6897.31, -1232.36], [-6900.07, -1227.32]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6894.36, 383.65, -1223.06, -6897.44, 385.19, -1225.89, -6897.92, 385.19, -1225.01],
        [-6897.92, 385.19, -1225.01, -6897.44, 385.19, -1225.89, -6901.42, 383.65, -1226.92],
        [-6897.44, 385.19, -1225.89, -6894.7, 385.19, -1230.91, -6901.42, 383.65, -1226.92],
        [-6901.42, 383.65, -1226.92, -6894.7, 385.19, -1230.91, -6897.7, 383.65, -1233.72],
        [-6897.7, 383.65, -1233.72, -6894.7, 385.19, -1230.91, -6894.22, 385.19, -1231.79],
        [-6894.22, 385.19, -1231.79, -6894.7, 385.19, -1230.91, -6890.66, 383.65, -1229.82],
        [-6894.7, 385.19, -1230.91, -6897.44, 385.19, -1225.89, -6890.66, 383.65, -1229.82],
        [-6897.44, 385.19, -1225.89, -6894.36, 383.65, -1223.06, -6890.66, 383.65, -1229.82]
      ]
    }],
    outline: [[-6894.76, -1224.42], [-6892.02, -1229.43], [-6897.31, -1232.36], [-6900.07, -1227.32]],
    doors: [
      { on: [[-6900.07, -1227.32], [-6894.76, -1224.42]], s: 3.03, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable on the Rossboda east of Medergen, in no list of the register (ridge 450.1; batch 0 of 11/1709/1019, 40 m²).
    // No photograph shows it (Mapillary has no views here, and no web image search could be run this round): dark boards
    // over a rubble foot and a hay door are guessed after the stables and hay barns in the fields round Medergen (dark
    // boards over rubble feet, roofs of grey slabs or dark sheet).
    id: 'w298107486', name: 'the stable on the Rossboda',
    exclude: [{ x: -6678.3, z: -900.3, r: 3 }],
    floor: 441.85, storey: 3.3, base: 440.8, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 445.15, colour: C.barn },
    winUpTo: 445.15,
    parts: [
      { ring: [[-6673.93, -900.38], [-6678.49, -904.66], [-6682.83, -900.04], [-6678.27, -895.76]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-6676.11, 450.14, -898.06, -6680.66, 450.14, -902.34, -6678.24, 448.6, -894.7],
        [-6678.24, 448.6, -894.7, -6680.66, 450.14, -902.34, -6683.89, 448.6, -900.01],
        [-6683.89, 448.6, -900.01, -6680.66, 450.14, -902.34, -6681.21, 450.14, -902.86],
        [-6681.21, 450.14, -902.86, -6680.66, 450.14, -902.34, -6678.52, 448.6, -905.72],
        [-6678.52, 448.6, -905.72, -6680.66, 450.14, -902.34, -6672.87, 448.6, -900.41],
        [-6680.66, 450.14, -902.34, -6676.11, 450.14, -898.06, -6672.87, 448.6, -900.41],
        [-6672.87, 448.6, -900.41, -6676.11, 450.14, -898.06, -6675.56, 450.14, -897.55],
        [-6676.11, 450.14, -898.06, -6678.24, 448.6, -894.7, -6675.56, 450.14, -897.55]
      ]
    }],
    outline: [[-6673.93, -900.38], [-6678.49, -904.66], [-6682.83, -900.04], [-6678.27, -895.76]],
    doors: [
      { on: [[-6678.27, -895.76], [-6673.93, -900.38]], s: 3.17, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-6678.49, -904.66], [-6682.83, -900.04]], s: 3.17, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A small house of 1946–60 at Medergerstrasse 104, the northernmost of Medergen (one storey in the Swiss building
    // register; ridge 445.0; batch 2 of 11/1707/1017, 35 m²). No photograph shows it (Mapillary has no views here, and no
    // web image search could be run this round): dark logs over a whitewashed rubble foot, a row of small windows with
    // brown shutters are guessed after the Walser hamlet of Medergen (dark weathered log storeys on whitewashed rubble
    // ground floors, small windows with shutters, roofs of grey slabs or dark sheet, dark barns on rubble feet).
    id: 'w298107465', name: 'the house at Medergerstrasse 104',
    exclude: [{ x: -6905.2, z: -653.6, r: 3 }],
    floor: 438.53, storey: 2.65, base: 437.48, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 441.18, colour: C.logs },
    winUpTo: 441.18,
    parts: [
      { ring: [[-6903.96, -657.4], [-6908.62, -656.67], [-6907.51, -649.61], [-6901.77, -650.52], [-6902.01, -652.07], [-6903.1, -651.9]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6902.82, 445.03, -654.94, -6903.56, 445.03, -654.83, -6902.47, 443.96, -652.76],
        [-6902.47, 443.96, -652.76, -6903.56, 445.03, -654.83, -6903.21, 443.96, -652.64],
        [-6903.21, 443.96, -652.64, -6903.56, 445.03, -654.83, -6907.87, 443.96, -651.91],
        [-6903.56, 445.03, -654.83, -6908.22, 445.03, -654.1, -6907.87, 443.96, -651.91],
        [-6901.39, 443.96, -652.93, -6902.47, 443.96, -652.76, -6900.91, 443.33, -649.89],
        [-6902.47, 443.96, -652.76, -6903.21, 443.96, -652.64, -6900.91, 443.33, -649.89],
        [-6900.91, 443.33, -649.89, -6903.21, 443.96, -652.64, -6908.13, 443.33, -648.75],
        [-6903.21, 443.96, -652.64, -6907.87, 443.96, -651.91, -6908.13, 443.33, -648.75],
        [-6908.13, 443.33, -648.75, -6907.87, 443.96, -651.91, -6908.61, 443.96, -651.79],
        [-6908.61, 443.96, -651.79, -6907.87, 443.96, -651.91, -6908.96, 445.03, -653.98],
        [-6907.87, 443.96, -651.91, -6908.22, 445.03, -654.1, -6908.96, 445.03, -653.98],
        [-6908.96, 445.03, -653.98, -6908.22, 445.03, -654.1, -6909.48, 443.61, -657.29],
        [-6909.48, 443.61, -657.29, -6908.22, 445.03, -654.1, -6903.34, 443.61, -658.26],
        [-6908.22, 445.03, -654.1, -6903.56, 445.03, -654.83, -6903.34, 443.61, -658.26],
        [-6903.56, 445.03, -654.83, -6902.82, 445.03, -654.94, -6903.34, 443.61, -658.26]
      ]
    }],
    outline: [[-6903.96, -657.4], [-6908.62, -656.67], [-6907.51, -649.61], [-6901.77, -650.52], [-6902.01, -652.07], [-6903.1, -651.9]],
    doors: [
      { on: [[-6908.62, -656.67], [-6907.51, -649.61]], s: 3.57, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-6905.11, -655.49, 445.93]]
  },
  {
    // A holiday house of 1971–80 at Medergerstrasse 106 (two storeys in the Swiss building register; ridge 444.6; batch 4
    // of 11/1707/1017, 31 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run
    // this round): off-white render under larch boards, brown shutters and a roof of dark sheet are guessed after the
    // Walser hamlet of Medergen (dark weathered log storeys on whitewashed rubble ground floors, small windows with
    // shutters, roofs of grey slabs or dark sheet, dark barns on rubble feet).
    id: 'w298107466', name: 'the house at Medergerstrasse 106',
    exclude: [{ x: -6906.7, z: -664.2, r: 3 }],
    floor: 438.41, storey: 2.65, base: 437.36, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 441.06, colour: C.larch },
    parts: [
      { ring: [[-6909.22, -661.18], [-6903.42, -661.97], [-6903.98, -667.21], [-6909.93, -666.4]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-6903.09, 443.56, -668.34, -6903.72, 444.63, -664.77, -6902.73, 444.63, -664.91],
        [-6902.73, 444.63, -664.91, -6903.72, 444.63, -664.77, -6902.33, 443.56, -661.11],
        [-6903.72, 444.63, -664.77, -6909.6, 444.63, -663.97, -6902.33, 443.56, -661.11],
        [-6902.33, 443.56, -661.11, -6909.6, 444.63, -663.97, -6910.07, 443.56, -660.05],
        [-6910.07, 443.56, -660.05, -6909.6, 444.63, -663.97, -6910.59, 444.63, -663.84],
        [-6910.59, 444.63, -663.84, -6909.6, 444.63, -663.97, -6911.06, 443.56, -667.26],
        [-6911.06, 443.56, -667.26, -6909.6, 444.63, -663.97, -6910.05, 443.56, -667.39],
        [-6909.6, 444.63, -663.97, -6903.72, 444.63, -664.77, -6910.05, 443.56, -667.39],
        [-6903.72, 444.63, -664.77, -6903.09, 443.56, -668.34, -6910.05, 443.56, -667.39]
      ]
    }],
    outline: [[-6909.22, -661.18], [-6903.42, -661.97], [-6903.98, -667.21], [-6909.93, -666.4]],
    doors: [
      { on: [[-6909.93, -666.4], [-6909.22, -661.18]], s: 2.63, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-6905.6, -665.43, 445.53]]
  },
  {
    // A holiday house of 1971–80 at Medergerstrasse 108 (two storeys in the Swiss building register; ridge 446.9; batches
    // 7 and 5 of 11/1707/1017, 57 m², with its lean-to on the north under a roof of its own). No photograph shows it
    // (Mapillary has no views here, and no web image search could be run this round): white render under larch boards,
    // brown shutters and a timber balcony to the valley are guessed after the Walser hamlet of Medergen (dark weathered
    // log storeys on whitewashed rubble ground floors, small windows with shutters, roofs of grey slabs or dark sheet,
    // dark barns on rubble feet).
    id: 'w298107477', name: 'the house at Medergerstrasse 108',
    exclude: [{ x: -6906.9, z: -670.7, r: 3 }, { x: -6906.8, z: -674.7, r: 3 }],
    floor: 438.51, storey: 3.3, base: 437.46, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 441.81, colour: C.larch },
    parts: [
      { ring: [[-6909.56, -671.2], [-6909.2, -668.52], [-6904.04, -669.22], [-6904.35, -671.54]], roof: 0 },
      { ring: [[-6903.3, -671.61], [-6903.74, -678.22], [-6910.38, -677.78], [-6909.94, -671.17]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-6902.91, 443.67, -668.37, -6903.35, 444.77, -671.61, -6903.09, 443.67, -668.34],
        [-6903.35, 444.77, -671.61, -6904.35, 444.79, -671.54, -6903.09, 443.67, -668.34],
        [-6903.09, 443.67, -668.34, -6904.35, 444.79, -671.54, -6910.05, 443.67, -667.39],
        [-6904.35, 444.79, -671.54, -6909.56, 444.92, -671.2, -6910.05, 443.67, -667.39],
        [-6909.56, 444.92, -671.2, -6909.94, 444.92, -671.17, -6910.05, 443.67, -667.39],
        [-6910.05, 443.67, -667.39, -6909.94, 444.92, -671.17, -6910.9, 445.78, -673.61],
        [-6910.9, 445.78, -673.61, -6909.94, 444.92, -671.17, -6910.11, 445.78, -673.72]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-6902.52, 446.86, -674.96, -6903.52, 446.86, -674.89, -6902.24, 445.32, -670.68],
        [-6903.52, 446.86, -674.89, -6910.16, 446.86, -674.45, -6902.24, 445.32, -670.68],
        [-6902.24, 445.32, -670.68, -6910.16, 446.86, -674.45, -6910.87, 445.32, -670.11],
        [-6910.87, 445.32, -670.11, -6910.16, 446.86, -674.45, -6911.15, 446.86, -674.39],
        [-6911.15, 446.86, -674.39, -6910.16, 446.86, -674.45, -6911.44, 445.32, -678.71],
        [-6911.44, 445.32, -678.71, -6910.16, 446.86, -674.45, -6902.81, 445.32, -679.28],
        [-6910.16, 446.86, -674.45, -6903.52, 446.86, -674.89, -6902.81, 445.32, -679.28],
        [-6903.52, 446.86, -674.89, -6902.52, 446.86, -674.96, -6902.81, 445.32, -679.28]
      ]
    }],
    outline: [[-6903.3, -671.61], [-6903.74, -678.22], [-6910.38, -677.78], [-6909.94, -671.17], [-6909.56, -671.2], [-6909.2, -668.52], [-6904.04, -669.22], [-6904.35, -671.54]],
    balconies: [
      { on: [[-6910.38, -677.78], [-6909.94, -671.17]], s0: 0.5, s1: 6, floors: [441.81], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-6910.38, -677.78], [-6909.94, -671.17]], s: 3.31, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-6905.6, -675.66, 447.76]]
  },
  {
    // A Walser house of before 1919 at Medergerstrasse 110 (two storeys in the Swiss building register; ridge 446.9; batch
    // 8 of 11/1707/1017, 55 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run
    // this round): a whitewashed rubble ground floor under dark logs, green shutters and a carved balcony to the valley
    // are guessed after the Walser hamlet of Medergen (dark weathered log storeys on whitewashed rubble ground floors,
    // small windows with shutters, roofs of grey slabs or dark sheet, dark barns on rubble feet).
    id: 'w298107482', name: 'the house at Medergerstrasse 110',
    exclude: [{ x: -6901.5, z: -684.8, r: 3 }],
    floor: 438.92, storey: 3.16, base: 437.87, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 442.08, colour: C.logs },
    parts: [
      { ring: [[-6897.4, -687.86], [-6905.27, -688.58], [-6905.7, -681.49], [-6897.94, -680.98]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6906.47, 446.91, -685.33, -6905.47, 446.91, -685.24, -6906.21, 445.25, -689.67],
        [-6906.21, 445.25, -689.67, -6905.47, 446.91, -685.24, -6896.33, 445.25, -688.76],
        [-6905.47, 446.91, -685.24, -6897.66, 446.91, -684.52, -6896.33, 445.25, -688.76],
        [-6896.33, 445.25, -688.76, -6897.66, 446.91, -684.52, -6896.66, 446.91, -684.43],
        [-6896.66, 446.91, -684.43, -6897.66, 446.91, -684.52, -6897.01, 445.34, -679.92],
        [-6897.01, 445.34, -679.92, -6897.66, 446.91, -684.52, -6906.76, 445.25, -680.55],
        [-6897.66, 446.91, -684.52, -6905.47, 446.91, -685.24, -6906.76, 445.25, -680.55],
        [-6905.47, 446.91, -685.24, -6906.47, 446.91, -685.33, -6906.76, 445.25, -680.55]
      ]
    }],
    outline: [[-6897.4, -687.86], [-6905.27, -688.58], [-6905.7, -681.49], [-6897.94, -680.98]],
    balconies: [
      { on: [[-6905.27, -688.58], [-6905.7, -681.49]], s0: 0.5, s1: 6.5, floors: [442.08], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-6905.27, -688.58], [-6905.7, -681.49]], s: 3.55, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-6903.12, -684.12, 447.81]]
  },
  {
    // A Walser house of before 1919 at Medergerstrasse 109, the westernmost of the village (two storeys in the Swiss
    // building register; ridge 444.6; batch 9 of 11/1707/1017, 66 m²). No photograph shows it (Mapillary has no views
    // here, and no web image search could be run this round): a whitewashed rubble ground floor under dark logs, brown
    // shutters and a carved balcony on the first storey to the valley are guessed after the Walser hamlet of Medergen
    // (dark weathered log storeys on whitewashed rubble ground floors, small windows with shutters, roofs of grey slabs or
    // dark sheet, dark barns on rubble feet).
    id: 'w298107489', name: 'the house at Medergerstrasse 109',
    exclude: [{ x: -6927.6, z: -678.9, r: 3 }],
    floor: 435.56, storey: 3.3, base: 434.51, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 438.86, colour: C.logs },
    parts: [
      { ring: [[-6933.41, -681.42], [-6932.96, -675.82], [-6926.33, -676.35], [-6926.27, -675.59], [-6921.77, -675.95], [-6922.28, -682.31]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6933.18, 444.6, -678.64, -6922.05, 444.6, -679.53, -6921.36, 443.18, -683.38],
        [-6921.36, 443.18, -683.38, -6922.05, 444.6, -679.53, -6921.06, 444.6, -679.61],
        [-6921.06, 444.6, -679.61, -6922.05, 444.6, -679.53, -6920.69, 442.65, -675.03],
        [-6927.18, 442.65, -674.51, -6920.69, 442.65, -675.03, -6927.24, 442.97, -675.27],
        [-6920.69, 442.65, -675.03, -6922.05, 444.6, -679.53, -6927.24, 442.97, -675.27],
        [-6922.05, 444.6, -679.53, -6933.18, 444.6, -678.64, -6927.24, 442.97, -675.27],
        [-6927.24, 442.97, -675.27, -6933.18, 444.6, -678.64, -6933.88, 442.97, -674.74],
        [-6933.88, 442.97, -674.74, -6933.18, 444.6, -678.64, -6934.18, 444.6, -678.56],
        [-6934.18, 444.6, -678.56, -6933.18, 444.6, -678.64, -6934.48, 443.18, -682.33],
        [-6933.18, 444.6, -678.64, -6921.36, 443.18, -683.38, -6934.48, 443.18, -682.33]
      ]
    }],
    outline: [[-6933.41, -681.42], [-6932.96, -675.82], [-6926.33, -676.35], [-6926.27, -675.59], [-6921.77, -675.95], [-6922.28, -682.31]],
    balconies: [
      { on: [[-6933.41, -681.42], [-6932.96, -675.82]], s0: 0.5, s1: 5, floors: [438.86], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-6921.77, -675.95], [-6922.28, -682.31]], s: 3.19, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-6925.72, -680.14, 445.5]]
  },
  {
    // A Walser house of before 1919 at Medergerstrasse 112 (two storeys in the Swiss building register; ridge 455.9; batch
    // 3 of 11/1707/1017, 56 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run
    // this round): a whitewashed rubble ground floor under dark logs, green shutters and a carved balcony to the valley
    // are guessed after the Walser hamlet of Medergen (dark weathered log storeys on whitewashed rubble ground floors,
    // small windows with shutters, roofs of grey slabs or dark sheet, dark barns on rubble feet).
    id: 'w298107494', name: 'the house at Medergerstrasse 112',
    exclude: [{ x: -6873.2, z: -698.3, r: 3 }],
    floor: 446.29, storey: 2.65, base: 445.24, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 448.94, colour: C.logs },
    parts: [
      { ring: [[-6869.32, -702.23], [-6878.21, -700.87], [-6877.4, -695.56], [-6872.37, -696.32], [-6872.09, -694.5], [-6868.23, -695.09]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6878.8, 455.93, -698.1, -6877.81, 455.93, -698.25, -6879.35, 454.43, -701.71],
        [-6879.35, 454.43, -701.71, -6877.81, 455.93, -698.25, -6868.48, 454.43, -703.37],
        [-6877.81, 455.93, -698.25, -6868.92, 455.93, -699.61, -6868.48, 454.43, -703.37],
        [-6868.48, 454.43, -703.37, -6868.92, 455.93, -699.61, -6867.93, 455.93, -699.76],
        [-6867.93, 455.93, -699.76, -6868.92, 455.93, -699.61, -6867.09, 453.56, -694.25],
        [-6872.93, 453.56, -693.36, -6867.09, 453.56, -694.25, -6873.2, 454.34, -695.18],
        [-6867.09, 453.56, -694.25, -6868.92, 455.93, -699.61, -6873.2, 454.34, -695.18],
        [-6868.92, 455.93, -699.61, -6877.81, 455.93, -698.25, -6873.2, 454.34, -695.18],
        [-6873.2, 454.34, -695.18, -6877.81, 455.93, -698.25, -6878.24, 454.34, -694.42],
        [-6877.81, 455.93, -698.25, -6878.8, 455.93, -698.1, -6878.24, 454.34, -694.42]
      ]
    }],
    outline: [[-6869.32, -702.23], [-6878.21, -700.87], [-6877.4, -695.56], [-6872.37, -696.32], [-6872.09, -694.5], [-6868.23, -695.09]],
    balconies: [
      { on: [[-6878.21, -700.87], [-6877.4, -695.56]], s0: 0.5, s1: 4.75, floors: [448.94], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-6878.21, -700.87], [-6877.4, -695.56]], s: 2.69, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-6874.86, -697.79, 456.83]]
  },
  {
    // A holiday house of 1971–80 at Medergerstrasse 114, the highest of the village (two storeys in the Swiss building
    // register; ridge 458.4; batch 0 of 11/1708/1017, 34 m²). No photograph shows it (Mapillary has no views here, and no
    // web image search could be run this round): cream render under larch boards, brown shutters and a roof of dark sheet
    // are guessed after the Walser hamlet of Medergen (dark weathered log storeys on whitewashed rubble ground floors,
    // small windows with shutters, roofs of grey slabs or dark sheet, dark barns on rubble feet).
    id: 'w298107484', name: 'the house at Medergerstrasse 114',
    exclude: [{ x: -6857.8, z: -700.1, r: 3 }],
    floor: 450.73, storey: 3.13, base: 449.68, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 453.86, colour: C.larch },
    parts: [
      { ring: [[-6860.74, -696.81], [-6854.81, -697.22], [-6855.06, -703.36], [-6857.27, -703.21], [-6857.24, -702.8], [-6860.77, -702.56]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-6860.75, 458.36, -699.52, -6854.92, 458.36, -699.92, -6858.3, 457.18, -703.73],
        [-6858.33, 457.06, -704.14, -6858.3, 457.18, -703.73, -6854.1, 457.06, -704.43],
        [-6858.3, 457.18, -703.73, -6854.92, 458.36, -699.92, -6854.1, 457.06, -704.43],
        [-6854.1, 457.06, -704.43, -6854.92, 458.36, -699.92, -6853.92, 458.36, -699.99],
        [-6853.92, 458.36, -699.99, -6854.92, 458.36, -699.92, -6853.77, 457.17, -696.29],
        [-6854.92, 458.36, -699.92, -6860.75, 458.36, -699.52, -6853.77, 457.17, -696.29],
        [-6853.77, 457.17, -696.29, -6860.75, 458.36, -699.52, -6861.73, 457.17, -695.74],
        [-6861.73, 457.17, -695.74, -6860.75, 458.36, -699.52, -6861.75, 458.36, -699.45],
        [-6861.75, 458.36, -699.45, -6860.75, 458.36, -699.52, -6861.78, 457.18, -703.49],
        [-6860.75, 458.36, -699.52, -6858.3, 457.18, -703.73, -6861.78, 457.18, -703.49]
      ]
    }],
    outline: [[-6860.74, -696.81], [-6854.81, -697.22], [-6855.06, -703.36], [-6857.27, -703.21], [-6857.24, -702.8], [-6860.77, -702.56]],
    doors: [
      { on: [[-6857.24, -702.8], [-6860.77, -702.56]], s: 1.77, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-6856.72, -700.7, 459.26]]
  },
  {
    // A Walser house of before 1919 at Medergerstrasse 116 (three storeys in the Swiss building register, the top one in
    // the roof; ridge 456.1; batch 7 of 11/1708/1018, 40 m²). No photograph shows it (Mapillary has no views here, and no
    // web image search could be run this round): a whitewashed rubble ground floor under dark logs, brown shutters and a
    // carved balcony on the first storey to the valley are guessed after the Walser hamlet of Medergen (dark weathered log
    // storeys on whitewashed rubble ground floors, small windows with shutters, roofs of grey slabs or dark sheet, dark
    // barns on rubble feet).
    id: 'w298107469', name: 'the house at Medergerstrasse 116',
    exclude: [{ x: -6867.9, z: -711, r: 3 }],
    floor: 447.62, storey: 3.3, base: 446.57, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 450.92, colour: C.logs },
    parts: [
      { ring: [[-6871.19, -707.79], [-6864.7, -707.81], [-6864.72, -714.04], [-6871.21, -714.02]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6863.71, 456.1, -710.98, -6864.71, 456.1, -710.97, -6863.7, 454.63, -706.81],
        [-6863.7, 454.63, -706.81, -6864.71, 456.1, -710.97, -6872.19, 454.63, -706.79],
        [-6864.71, 456.1, -710.97, -6871.2, 456.1, -710.95, -6872.19, 454.63, -706.79],
        [-6872.19, 454.63, -706.79, -6871.2, 456.1, -710.95, -6872.2, 456.1, -710.95],
        [-6872.2, 456.1, -710.95, -6871.2, 456.1, -710.95, -6872.21, 454.63, -715.02],
        [-6871.2, 456.1, -710.95, -6864.71, 456.1, -710.97, -6872.21, 454.63, -715.02],
        [-6872.21, 454.63, -715.02, -6864.71, 456.1, -710.97, -6863.72, 454.63, -715.04],
        [-6864.71, 456.1, -710.97, -6863.71, 456.1, -710.98, -6863.72, 454.63, -715.04]
      ]
    }],
    outline: [[-6871.19, -707.79], [-6864.7, -707.81], [-6864.72, -714.04], [-6871.21, -714.02]],
    balconies: [
      { on: [[-6871.21, -714.02], [-6871.19, -707.79]], s0: 0.5, s1: 5.5, floors: [450.92], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-6864.72, -714.04], [-6871.21, -714.02]], s: 3.25, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-6866.68, -711.87, 457]]
  },
  {
    // A Walser house of before 1919 at Medergerstrasse 117 (two storeys in the Swiss building register; ridge 446.0; batch
    // 3 of 11/1707/1018, 67 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run
    // this round): a whitewashed rubble ground floor under dark logs, green shutters and a carved balcony to the valley
    // are guessed after the Walser hamlet of Medergen (dark weathered log storeys on whitewashed rubble ground floors,
    // small windows with shutters, roofs of grey slabs or dark sheet, dark barns on rubble feet).
    id: 'w298107497', name: 'the house at Medergerstrasse 117',
    exclude: [{ x: -6918.4, z: -715.9, r: 3 }],
    floor: 436.07, storey: 2.65, base: 435.02, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 438.72, colour: C.logs },
    parts: [
      { ring: [[-6912.68, -718.78], [-6923.91, -719.58], [-6924.27, -714.61], [-6919.4, -714.26], [-6919.52, -712.55], [-6913.17, -712.09]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6911.62, 444.33, -719.7, -6912.86, 445.99, -716.34, -6911.86, 445.99, -716.27],
        [-6911.86, 445.99, -716.27, -6912.86, 445.99, -716.34, -6912.24, 443.74, -711.02],
        [-6920.59, 443.74, -711.62, -6912.24, 443.74, -711.02, -6920.47, 444.47, -713.33],
        [-6912.24, 443.74, -711.02, -6912.86, 445.99, -716.34, -6920.47, 444.47, -713.33],
        [-6912.86, 445.99, -716.34, -6924.08, 445.99, -717.14, -6920.47, 444.47, -713.33],
        [-6920.47, 444.47, -713.33, -6924.08, 445.99, -717.14, -6925.34, 444.47, -713.68],
        [-6925.34, 444.47, -713.68, -6924.08, 445.99, -717.14, -6925.08, 445.99, -717.22],
        [-6925.08, 445.99, -717.22, -6924.08, 445.99, -717.14, -6924.83, 444.33, -720.65],
        [-6924.08, 445.99, -717.14, -6912.86, 445.99, -716.34, -6924.83, 444.33, -720.65],
        [-6912.86, 445.99, -716.34, -6911.62, 444.33, -719.7, -6924.83, 444.33, -720.65]
      ]
    }],
    outline: [[-6912.68, -718.78], [-6923.91, -719.58], [-6924.27, -714.61], [-6919.4, -714.26], [-6919.52, -712.55], [-6913.17, -712.09]],
    balconies: [
      { on: [[-6923.91, -719.58], [-6924.27, -714.61]], s0: 0.5, s1: 4.25, floors: [438.72], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-6913.17, -712.09], [-6912.68, -718.78]], s: 3.35, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-6916.42, -717.5, 446.89]]
  },
  {
    // The stable of before 1919 north of the house at Medergerstrasse 117 (the register gives it the house's number; ridge
    // 446.2; batch 1 of 11/1707/1017, 50 m²). No photograph shows it (Mapillary has no views here, and no web image search
    // could be run this round): dark boards over a rubble foot with a row of small stable windows and a hay door are
    // guessed after the Walser hamlet of Medergen (dark weathered log storeys on whitewashed rubble ground floors, small
    // windows with shutters, roofs of grey slabs or dark sheet, dark barns on rubble feet).
    id: 'w298107487', name: 'the stable at Medergerstrasse 117',
    exclude: [{ x: -6918.6, z: -702, r: 3 }],
    floor: 437.22, storey: 3.3, base: 436.17, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 440.52, colour: C.barn },
    winUpTo: 440.52,
    parts: [
      { ring: [[-6914.61, -705], [-6921.68, -705.83], [-6922.55, -698.96], [-6915.48, -698.02]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6916.43, 445.21, -698.15, -6914.99, 446.24, -701.78, -6922.13, 446.09, -702.09],
        [-6914.99, 446.24, -701.78, -6922.06, 446.24, -702.61, -6922.13, 446.09, -702.09],
        [-6922.13, 446.09, -702.09, -6922.06, 446.24, -702.61, -6923.05, 446.24, -702.73],
        [-6923.05, 446.24, -702.73, -6922.06, 446.24, -702.61, -6922.55, 444.34, -706.94],
        [-6922.55, 444.34, -706.94, -6922.06, 446.24, -702.61, -6913.51, 444.34, -705.87],
        [-6922.06, 446.24, -702.61, -6914.99, 446.24, -701.78, -6913.51, 444.34, -705.87],
        [-6913.51, 444.34, -705.87, -6914.99, 446.24, -701.78, -6914, 446.24, -701.66],
        [-6914.99, 446.24, -701.78, -6916.43, 445.21, -698.15, -6914, 446.24, -701.66],
        [-6914, 446.24, -701.66, -6916.43, 445.21, -698.15, -6914.62, 444.93, -696.9],
        [-6914.62, 444.93, -696.9, -6916.43, 445.21, -698.15, -6923.67, 444.58, -698.1],
        [-6916.43, 445.21, -698.15, -6922.13, 446.09, -702.09, -6923.67, 444.58, -698.1],
        [-6922.13, 446.09, -702.09, -6923.05, 446.24, -702.73, -6923.67, 444.58, -698.1]
      ]
    }],
    outline: [[-6914.61, -705], [-6921.68, -705.83], [-6922.55, -698.96], [-6915.48, -698.02]],
    doors: [
      { on: [[-6915.48, -698.02], [-6914.61, -705]], s: 3.52, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-6922.55, -698.96], [-6915.48, -698.02]], s: 3.57, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A Walser house of before 1919 at Medergerstrasse 118 (three storeys in the Swiss building register, the top one in
    // the roof; ridge 456.6; batch 5 of 11/1708/1018, 83 m²). No photograph shows it (Mapillary has no views here, and no
    // web image search could be run this round): a whitewashed rubble ground floor under dark logs, green shutters and a
    // carved balcony on the first storey to the valley are guessed after the Walser hamlet of Medergen (dark weathered log
    // storeys on whitewashed rubble ground floors, small windows with shutters, roofs of grey slabs or dark sheet, dark
    // barns on rubble feet).
    id: 'w298107496', name: 'the house at Medergerstrasse 118',
    exclude: [{ x: -6872.1, z: -722.1, r: 3 }],
    floor: 446.53, storey: 2.65, base: 445.48, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 449.18, colour: C.logs },
    parts: [
      { ring: [[-6878.77, -724.75], [-6877.87, -718.99], [-6870.35, -720.16], [-6869.96, -717.69], [-6865.4, -718.4], [-6866.68, -726.64]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6878.71, 455.01, -717.85, -6878.3, 456.57, -721.74, -6879.29, 456.57, -721.59],
        [-6879.29, 456.57, -721.59, -6878.3, 456.57, -721.74, -6879.92, 455.03, -725.58],
        [-6879.92, 455.03, -725.58, -6878.3, 456.57, -721.74, -6865.85, 455.04, -727.78],
        [-6878.3, 456.57, -721.74, -6866.21, 456.57, -723.63, -6865.85, 455.04, -727.78],
        [-6865.85, 455.04, -727.78, -6866.21, 456.57, -723.63, -6865.23, 456.57, -723.78],
        [-6865.23, 456.57, -723.78, -6866.21, 456.57, -723.63, -6864.25, 453.97, -717.57],
        [-6870.8, 453.97, -716.54, -6864.25, 453.97, -717.57, -6871.18, 455.01, -719.02],
        [-6864.25, 453.97, -717.57, -6866.21, 456.57, -723.63, -6871.18, 455.01, -719.02],
        [-6866.21, 456.57, -723.63, -6878.3, 456.57, -721.74, -6871.18, 455.01, -719.02],
        [-6878.3, 456.57, -721.74, -6878.71, 455.01, -717.85, -6871.18, 455.01, -719.02]
      ]
    }],
    outline: [[-6878.77, -724.75], [-6877.87, -718.99], [-6870.35, -720.16], [-6869.96, -717.69], [-6865.4, -718.4], [-6866.68, -726.64]],
    balconies: [
      { on: [[-6878.77, -724.75], [-6877.87, -718.99]], s0: 0.5, s1: 5.25, floors: [449.18], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-6878.77, -724.75], [-6877.87, -718.99]], s: 2.91, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-6874.23, -721.47, 457.47]]
  },
  {
    // The Hirtenhütte, the herdsmen's hut of 1946–60 at Medergerstrasse 120 (one storey in the Swiss building register;
    // ridge 452.3; batches 10 and 4 of 11/1707/1018, 54 m², with its lean-to on the south under the same pitch, which
    // OpenStreetMap draws apart). No photograph shows it (Mapillary has no views here, and no web image search could be
    // run this round): dark logs over a whitewashed rubble ground floor, small windows with green shutters and its name in
    // light letters on the logs over the door are guessed after the Walser hamlet of Medergen (dark weathered log storeys
    // on whitewashed rubble ground floors, small windows with shutters, roofs of grey slabs or dark sheet, dark barns on
    // rubble feet).
    id: 'w298107485', name: 'the Hirtenhütte',
    exclude: [{ x: -6881, z: -739, r: 3 }, { x: -6883.6, z: -735.7, r: 3 }],
    floor: 442.33, storey: 2.73, base: 441.28, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1513895740'],
    timber: { from: 445.06, colour: C.logs },
    winUpTo: 447.79,
    parts: [
      { ring: [[-6883.23, -738.83], [-6882.71, -740.8], [-6879.1, -739.85], [-6879.62, -737.88]], roof: 0 },
      { ring: [[-6886.29, -739.64], [-6887.89, -733.43], [-6880.93, -731.58], [-6879.29, -737.79]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6879.66, 451.22, -736.36, -6879.27, 451.22, -736.26, -6879.28, 450.67, -737.79],
        [-6883.96, 450.67, -739.02, -6883.23, 450.67, -738.83, -6883.24, 449.64, -741.72],
        [-6883.24, 449.64, -741.72, -6883.23, 450.67, -738.83, -6878.18, 449.64, -740.38],
        [-6883.23, 450.67, -738.83, -6879.62, 450.67, -737.88, -6878.18, 449.64, -740.38],
        [-6879.62, 450.67, -737.88, -6879.28, 450.67, -737.79, -6878.18, 449.64, -740.38],
        [-6879.28, 450.67, -737.79, -6879.27, 451.22, -736.26, -6878.18, 449.64, -740.38]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-6880.11, 452.33, -734.68, -6887.09, 452.33, -736.53, -6888.8, 450.55, -732.89],
        [-6888.8, 450.55, -732.89, -6887.09, 452.33, -736.53, -6887.82, 452.33, -736.72],
        [-6887.82, 452.33, -736.72, -6887.09, 452.33, -736.53, -6886.83, 450.67, -740.56],
        [-6886.83, 450.67, -740.56, -6887.09, 452.33, -736.53, -6878.37, 450.67, -738.32],
        [-6887.09, 452.33, -736.53, -6880.11, 452.33, -734.68, -6878.37, 450.67, -738.32],
        [-6878.37, 450.67, -738.32, -6880.11, 452.33, -734.68, -6879.38, 452.33, -734.49],
        [-6879.38, 452.33, -734.49, -6880.11, 452.33, -734.68, -6880.39, 450.55, -730.67],
        [-6880.11, 452.33, -734.68, -6888.8, 450.55, -732.89, -6880.39, 450.55, -730.67]
      ]
    }],
    outline: [[-6886.29, -739.64], [-6887.89, -733.43], [-6880.93, -731.58], [-6879.29, -737.79], [-6879.62, -737.88], [-6879.1, -739.85], [-6882.71, -740.8], [-6883.23, -738.83]],
    doors: [
      { on: [[-6886.29, -739.64], [-6887.89, -733.43]], s: 3.21, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-6885.1, -735.07, 453.23]],
    letters: [
      { on: [[-6886.29, -739.64], [-6887.89, -733.43]], s: 3.21, w: 3.8, y0: 445.45, y1: 445.95, o: 0.04, key: 'hirtenhuette' }
    ]
  },
  {
    // A Walser house of before 1919 at Medergerstrasse 121 (two storeys in the Swiss building register; ridge 450.5; batch
    // 5 of 11/1707/1018, 75 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run
    // this round): a whitewashed rubble ground floor under dark logs, brown shutters and a carved balcony to the valley
    // are guessed after the Walser hamlet of Medergen (dark weathered log storeys on whitewashed rubble ground floors,
    // small windows with shutters, roofs of grey slabs or dark sheet, dark barns on rubble feet).
    id: 'w298107479', name: 'the house at Medergerstrasse 121',
    exclude: [{ x: -6899, z: -743.7, r: 3 }],
    floor: 439.83, storey: 2.77, base: 438.78, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 442.6, colour: C.logs },
    parts: [
      { ring: [[-6894.06, -747.56], [-6903.86, -748.12], [-6904.12, -743.5], [-6902.28, -743.39], [-6902.52, -739.64], [-6894.55, -739.18]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6902.34, 450.5, -742.39, -6894.39, 450.5, -741.94, -6893.01, 448.13, -748.5],
        [-6893.01, 448.13, -748.5, -6894.39, 450.5, -741.94, -6893.39, 450.5, -741.88],
        [-6893.39, 450.5, -741.88, -6894.39, 450.5, -741.94, -6893.6, 448.96, -738.12],
        [-6894.39, 450.5, -741.94, -6902.34, 450.5, -742.39, -6893.6, 448.96, -738.12],
        [-6893.6, 448.96, -738.12, -6902.34, 450.5, -742.39, -6903.58, 448.96, -738.69],
        [-6903.58, 448.96, -738.69, -6902.34, 450.5, -742.39, -6903.34, 450.5, -742.45],
        [-6905.18, 450.5, -742.56, -6903.34, 450.5, -742.45, -6904.8, 448.13, -749.18],
        [-6903.34, 450.5, -742.45, -6902.34, 450.5, -742.39, -6904.8, 448.13, -749.18],
        [-6902.34, 450.5, -742.39, -6893.01, 448.13, -748.5, -6904.8, 448.13, -749.18]
      ]
    }],
    outline: [[-6894.06, -747.56], [-6903.86, -748.12], [-6904.12, -743.5], [-6902.28, -743.39], [-6902.52, -739.64], [-6894.55, -739.18]],
    balconies: [
      { on: [[-6903.86, -748.12], [-6904.12, -743.5]], s0: 0.5, s1: 4, floors: [442.6], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-6894.55, -739.18], [-6894.06, -747.56]], s: 4.2, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-6897.46, -743.02, 451.4]]
  },
  {
    // A Walser house of before 1919 at Medergerstrasse 122 (three storeys in the Swiss building register, the top one in
    // the roof; ridge 454.2; batch 2 of 11/1708/1018, 82 m²). No photograph shows it (Mapillary has no views here, and no
    // web image search could be run this round): a whitewashed rubble ground floor under dark logs, green shutters and a
    // carved balcony on the first storey to the valley are guessed after the Walser hamlet of Medergen (dark weathered log
    // storeys on whitewashed rubble ground floors, small windows with shutters, roofs of grey slabs or dark sheet, dark
    // barns on rubble feet).
    id: 'w298107492', name: 'the house at Medergerstrasse 122',
    exclude: [{ x: -6870.1, z: -750, r: 3 }],
    floor: 444.46, storey: 3.3, base: 443.41, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 447.76, colour: C.logs },
    parts: [
      { ring: [[-6864.46, -751.88], [-6864.3, -754.67], [-6875.84, -755.28], [-6876.13, -749.87], [-6869.19, -749.5], [-6869.44, -744.74], [-6865.55, -744.53]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-6876.99, 454.24, -752.54, -6875.99, 454.24, -752.49, -6876.79, 452.82, -756.33],
        [-6875.99, 454.24, -752.49, -6864.46, 454.24, -751.88, -6876.79, 452.82, -756.33],
        [-6876.79, 452.82, -756.33, -6864.46, 454.24, -751.88, -6863.25, 452.82, -755.61],
        [-6863.25, 452.82, -755.61, -6864.46, 454.24, -751.88, -6863.45, 454.24, -751.82],
        [-6863.45, 454.24, -751.82, -6864.46, 454.24, -751.88, -6864.7, 451.16, -743.48],
        [-6870.49, 451.16, -743.79, -6864.7, 451.16, -743.48, -6870.24, 452.91, -748.55],
        [-6864.7, 451.16, -743.48, -6864.46, 454.24, -751.88, -6870.24, 452.91, -748.55],
        [-6864.46, 454.24, -751.88, -6875.99, 454.24, -752.49, -6870.24, 452.91, -748.55],
        [-6870.24, 452.91, -748.55, -6875.99, 454.24, -752.49, -6877.18, 452.91, -748.92],
        [-6875.99, 454.24, -752.49, -6876.99, 454.24, -752.54, -6877.18, 452.91, -748.92]
      ]
    }],
    outline: [[-6864.46, -751.88], [-6864.3, -754.67], [-6875.84, -755.28], [-6876.13, -749.87], [-6869.19, -749.5], [-6869.44, -744.74], [-6865.55, -744.53]],
    balconies: [
      { on: [[-6875.84, -755.28], [-6876.13, -749.87]], s0: 0.5, s1: 4.75, floors: [447.76], depth: 1.1, rail: 'carved' },
      { on: [[-6869.19, -749.5], [-6869.44, -744.74]], s0: 0.5, s1: 4.25, floors: [447.76], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-6875.84, -755.28], [-6876.13, -749.87]], s: 2.71, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-6872.3, -751.39, 455.14]]
  },
  {
    // A holiday house of 1971–80 at Medergerstrasse 123 (two storeys in the Swiss building register; ridge 449.1; batch 0
    // of 11/1707/1018, 41 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run
    // this round): white render under larch boards, green shutters and a timber balcony to the valley are guessed after
    // the Walser hamlet of Medergen (dark weathered log storeys on whitewashed rubble ground floors, small windows with
    // shutters, roofs of grey slabs or dark sheet, dark barns on rubble feet).
    id: 'w298107481', name: 'the house at Medergerstrasse 123',
    exclude: [{ x: -6893, z: -757.9, r: 3 }],
    floor: 440.87, storey: 3.3, base: 439.82, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 444.17, colour: C.larch },
    parts: [
      { ring: [[-6889.8, -761.16], [-6896.31, -761.27], [-6896.22, -755.12], [-6892.25, -755.06], [-6892.26, -754.45], [-6889.91, -754.42]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-6897.27, 449.15, -758.29, -6896.27, 449.15, -758.27, -6897.32, 447.84, -762.28],
        [-6897.32, 447.84, -762.28, -6896.27, 449.15, -758.27, -6888.79, 447.84, -762.15],
        [-6896.27, 449.15, -758.27, -6889.85, 449.15, -758.17, -6888.79, 447.84, -762.15],
        [-6888.79, 447.84, -762.15, -6889.85, 449.15, -758.17, -6888.85, 449.15, -758.16],
        [-6888.85, 449.15, -758.16, -6889.85, 449.15, -758.17, -6888.92, 447.73, -753.4],
        [-6893.28, 447.73, -753.47, -6888.92, 447.73, -753.4, -6893.27, 447.91, -754.07],
        [-6888.92, 447.73, -753.4, -6889.85, 449.15, -758.17, -6893.27, 447.91, -754.07],
        [-6889.85, 449.15, -758.17, -6896.27, 449.15, -758.27, -6893.27, 447.91, -754.07],
        [-6893.27, 447.91, -754.07, -6896.27, 449.15, -758.27, -6897.21, 447.91, -754.13],
        [-6896.27, 449.15, -758.27, -6897.27, 449.15, -758.29, -6897.21, 447.91, -754.13]
      ]
    }],
    outline: [[-6889.8, -761.16], [-6896.31, -761.27], [-6896.22, -755.12], [-6892.25, -755.06], [-6892.26, -754.45], [-6889.91, -754.42]],
    balconies: [
      { on: [[-6896.31, -761.27], [-6896.22, -755.12]], s0: 0.5, s1: 5.5, floors: [444.17], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-6889.91, -754.42], [-6889.8, -761.16]], s: 3.37, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-6894.34, -757.34, 450.05]]
  },
  {
    // The double house at Medergerstrasse 124 and 126, the older half on the south of before 1919 (three storeys in the
    // Swiss building register), the north half of 1919–45 (two storeys), under one roof (ridge 452.2; batch 8 of
    // 11/1707/1018, 85 m²); OpenStreetMap draws the two halves apart. No photograph shows it (Mapillary has no views here,
    // and no web image search could be run this round): a whitewashed rubble ground floor under dark logs, green shutters
    // and a carved balcony to the valley are guessed after the Walser hamlet of Medergen (dark weathered log storeys on
    // whitewashed rubble ground floors, small windows with shutters, roofs of grey slabs or dark sheet, dark barns on
    // rubble feet).
    id: 'w1513894280', name: 'the house at Medergerstrasse 124–126',
    exclude: [{ x: -6879.9, z: -774.6, r: 3 }],
    floor: 443.1, storey: 3.23, base: 442.05, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w298107490'],
    timber: { from: 446.33, colour: C.logs },
    parts: [
      { ring: [[-6876.75, -768.23], [-6876.34, -780.6], [-6883.21, -780.82], [-6883.62, -768.46]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-6883.41, 452.17, -774.62, -6876.55, 452.17, -774.39, -6875.31, 449.56, -781.56],
        [-6875.31, 449.56, -781.56, -6876.55, 452.17, -774.39, -6875.55, 452.17, -774.36],
        [-6875.55, 452.17, -774.36, -6876.55, 452.17, -774.39, -6875.78, 449.68, -767.2],
        [-6876.55, 452.17, -774.39, -6883.41, 452.17, -774.62, -6875.78, 449.68, -767.2],
        [-6875.78, 449.68, -767.2, -6883.41, 452.17, -774.62, -6884.65, 449.68, -767.49],
        [-6884.65, 449.68, -767.49, -6883.41, 452.17, -774.62, -6884.41, 452.17, -774.65],
        [-6884.41, 452.17, -774.65, -6883.41, 452.17, -774.62, -6884.18, 449.56, -781.86],
        [-6883.41, 452.17, -774.62, -6875.31, 449.56, -781.56, -6884.18, 449.56, -781.86]
      ]
    }],
    outline: [[-6876.75, -768.23], [-6876.34, -780.6], [-6883.21, -780.82], [-6883.62, -768.46]],
    balconies: [
      { on: [[-6883.21, -780.82], [-6883.62, -768.46]], s0: 0.5, s1: 11.75, floors: [446.33], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-6876.75, -768.23], [-6876.34, -780.6]], s: 6.19, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-6878.62, -775.36, 453.07]]
  },
  {
    // A small house of 1919–45 at Medergerstrasse 127 (one storey in the Swiss building register; ridge 446.4; batch 9 of
    // 11/1707/1018, 44 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): dark logs over a whitewashed rubble ground floor, two rows of small windows with brown shutters are guessed
    // after the Walser hamlet of Medergen (dark weathered log storeys on whitewashed rubble ground floors, small windows
    // with shutters, roofs of grey slabs or dark sheet, dark barns on rubble feet).
    id: 'w298107467', name: 'the house at Medergerstrasse 127',
    exclude: [{ x: -6908.2, z: -781.9, r: 3 }],
    floor: 438.31, storey: 3.29, base: 437.26, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 441.6, colour: C.logs },
    winUpTo: 444.89,
    parts: [
      { ring: [[-6910.87, -777.73], [-6904.97, -778.14], [-6905.52, -786.05], [-6907.25, -785.93], [-6907.21, -785.31], [-6911.38, -785.02]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6911.57, 446.43, -780.53, -6911.07, 446.43, -780.56, -6911.91, 445.28, -785.48],
        [-6911.91, 445.28, -785.48, -6911.07, 446.43, -780.56, -6907.74, 445.28, -785.77],
        [-6911.07, 446.43, -780.56, -6905.17, 446.43, -780.97, -6907.74, 445.28, -785.77],
        [-6907.79, 445.13, -786.4, -6907.74, 445.28, -785.77, -6905.06, 445.13, -786.59],
        [-6907.74, 445.28, -785.77, -6905.17, 446.43, -780.97, -6905.06, 445.13, -786.59],
        [-6905.06, 445.13, -786.59, -6905.17, 446.43, -780.97, -6904.67, 446.44, -781.01],
        [-6904.67, 446.44, -781.01, -6905.17, 446.43, -780.97, -6904.44, 445.13, -777.67],
        [-6904.44, 445.13, -777.67, -6905.17, 446.43, -780.97, -6911.34, 445.13, -777.19],
        [-6905.17, 446.43, -780.97, -6911.07, 446.43, -780.56, -6911.34, 445.13, -777.19],
        [-6911.07, 446.43, -780.56, -6911.57, 446.43, -780.53, -6911.34, 445.13, -777.19]
      ]
    }],
    outline: [[-6910.87, -777.73], [-6904.97, -778.14], [-6905.52, -786.05], [-6907.25, -785.93], [-6907.21, -785.31], [-6911.38, -785.02]],
    doors: [
      { on: [[-6904.97, -778.14], [-6905.52, -786.05]], s: 3.96, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-6909.09, -779.8, 447.34]]
  },
  {
    // The Restaurant Alpenrose, Medergen's inn in a Walser house of before 1919 at Medergerstrasse 128 (two storeys in the
    // Swiss building register; swisstopo names it; ridge 454.9; batch 0 of 11/1708/1018, 56 m²). No photograph shows it
    // (Mapillary has no views here, and no web image search could be run this round): a whitewashed rubble ground floor
    // under dark logs, green shutters, a carved balcony on the first storey to the valley and its name in light letters on
    // the logs of the wall to the path are guessed after the Walser hamlet of Medergen (dark weathered log storeys on
    // whitewashed rubble ground floors, small windows with shutters, roofs of grey slabs or dark sheet, dark barns on
    // rubble feet).
    id: 'w298107460', name: 'the Restaurant Alpenrose',
    exclude: [{ x: -6861.3, z: -779.8, r: 3 }],
    floor: 445.64, storey: 2.65, base: 444.59, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 448.29, colour: C.logs },
    parts: [
      { ring: [[-6854.99, -780.66], [-6866.21, -781.93], [-6866.69, -777.01], [-6855.36, -775.68]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6855.15, 454.9, -778.52, -6866.47, 454.9, -779.25, -6854.72, 453.57, -774.7],
        [-6854.72, 453.57, -774.7, -6866.47, 454.9, -779.25, -6868.46, 453.57, -775.58],
        [-6868.46, 453.57, -775.58, -6866.47, 454.9, -779.25, -6868.22, 454.9, -779.36],
        [-6868.22, 454.9, -779.36, -6866.47, 454.9, -779.25, -6867.87, 452.52, -784.81],
        [-6867.87, 452.52, -784.81, -6866.47, 454.9, -779.25, -6854.13, 452.52, -783.93],
        [-6866.47, 454.9, -779.25, -6855.15, 454.9, -778.52, -6854.13, 452.52, -783.93],
        [-6854.13, 452.52, -783.93, -6855.15, 454.9, -778.52, -6854.47, 454.9, -778.48],
        [-6855.15, 454.9, -778.52, -6854.72, 453.57, -774.7, -6854.47, 454.9, -778.48]
      ]
    }],
    outline: [[-6854.99, -780.66], [-6866.21, -781.93], [-6866.69, -777.01], [-6855.36, -775.68]],
    balconies: [
      { on: [[-6866.21, -781.93], [-6866.69, -777.01]], s0: 0.5, s1: 4.25, floors: [448.29], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-6866.69, -777.01], [-6855.36, -775.68]], s: 5.7, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-6863.46, -778.15, 455.8]],
    letters: [
      { on: [[-6866.69, -777.01], [-6855.36, -775.68]], s: 5.7, w: 5.4, y0: 448.95, y1: 449.6, o: 0.04, key: 'alpenrose' }
    ]
  },
  {
    // A house of 1919–45 at Medergerstrasse 129 (two storeys in the Swiss building register; ridge 444.3; batch 2 of
    // 11/1707/1018, 62 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): a whitewashed rubble ground floor under dark logs, brown shutters and a carved balcony to the valley are
    // guessed after the Walser hamlet of Medergen (dark weathered log storeys on whitewashed rubble ground floors, small
    // windows with shutters, roofs of grey slabs or dark sheet, dark barns on rubble feet).
    id: 'w298107499', name: 'the house at Medergerstrasse 129',
    exclude: [{ x: -6936.6, z: -787.3, r: 3 }],
    floor: 435.17, storey: 3.3, base: 434.12, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 438.47, colour: C.logs },
    parts: [
      { ring: [[-6931.51, -790.32], [-6941.4, -791.11], [-6941.86, -785.31], [-6937.43, -784.95], [-6937.54, -783.56], [-6934.33, -783.3], [-6934.21, -784.83], [-6931.97, -784.65]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-6941.61, 444.32, -788.38, -6931.73, 444.32, -787.59, -6930.44, 442.77, -791.24],
        [-6930.44, 442.77, -791.24, -6931.73, 444.32, -787.59, -6930.73, 444.32, -787.51],
        [-6930.73, 444.32, -787.51, -6931.73, 444.32, -787.59, -6931.05, 442.61, -783.57],
        [-6931.05, 442.61, -783.57, -6931.73, 444.32, -787.59, -6933.29, 442.61, -783.75],
        [-6938.62, 441.94, -782.64, -6933.41, 441.94, -782.22, -6938.51, 442.55, -784.04],
        [-6933.41, 441.94, -782.22, -6933.29, 442.61, -783.75, -6938.51, 442.55, -784.04],
        [-6933.29, 442.61, -783.75, -6931.73, 444.32, -787.59, -6938.51, 442.55, -784.04],
        [-6931.73, 444.32, -787.59, -6941.61, 444.32, -788.38, -6938.51, 442.55, -784.04],
        [-6938.51, 442.55, -784.04, -6941.61, 444.32, -788.38, -6942.94, 442.55, -784.39],
        [-6942.94, 442.55, -784.39, -6941.61, 444.32, -788.38, -6942.61, 444.32, -788.46],
        [-6942.61, 444.32, -788.46, -6941.61, 444.32, -788.38, -6942.31, 442.77, -792.19],
        [-6941.61, 444.32, -788.38, -6930.44, 442.77, -791.24, -6942.31, 442.77, -792.19]
      ]
    }],
    outline: [[-6931.51, -790.32], [-6941.4, -791.11], [-6941.86, -785.31], [-6937.43, -784.95], [-6937.54, -783.56], [-6934.33, -783.3], [-6934.21, -784.83], [-6931.97, -784.65]],
    balconies: [
      { on: [[-6941.4, -791.11], [-6941.86, -785.31]], s0: 0.5, s1: 5.25, floors: [438.47], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-6931.97, -784.65], [-6931.51, -790.32]], s: 2.84, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-6934.82, -788.74, 445.22]]
  },
  {
    // A stable of before 1919 at Medergerstrasse 130 (one storey in the Swiss building register; ridge 455.8; batch 4 of
    // 11/1708/1018, 64 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): dark boards over a rubble foot with a row of small stable windows and a hay door are guessed after the
    // Walser hamlet of Medergen (dark weathered log storeys on whitewashed rubble ground floors, small windows with
    // shutters, roofs of grey slabs or dark sheet, dark barns on rubble feet).
    id: 'w298107495', name: 'the stable at Medergerstrasse 130',
    exclude: [{ x: -6848.3, z: -782.5, r: 3 }],
    floor: 447.99, storey: 2.65, base: 446.94, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 450.64, colour: C.barn },
    winUpTo: 450.64,
    parts: [
      { ring: [[-6851.53, -781.66], [-6852.51, -778.55], [-6846.08, -776.28], [-6844.09, -782.19], [-6846.29, -782.91], [-6845.08, -787.06], [-6849.73, -788.7]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6845.04, 455.83, -779.36, -6851.53, 455.83, -781.66, -6853.76, 454.88, -777.93],
        [-6853.76, 454.88, -777.93, -6851.53, 455.83, -781.66, -6852.48, 455.83, -781.99],
        [-6852.48, 455.83, -781.99, -6851.53, 455.83, -781.66, -6850.43, 453.34, -790],
        [-6843.86, 453.34, -787.68, -6850.43, 453.34, -790, -6845.06, 454.63, -783.56],
        [-6850.43, 453.34, -790, -6851.53, 455.83, -781.66, -6845.06, 454.63, -783.56],
        [-6851.53, 455.83, -781.66, -6845.04, 455.83, -779.36, -6845.06, 454.63, -783.56],
        [-6845.06, 454.63, -783.56, -6845.04, 455.83, -779.36, -6842.82, 454.62, -782.83],
        [-6842.82, 454.62, -782.83, -6845.04, 455.83, -779.36, -6844.1, 455.83, -779.03],
        [-6844.1, 455.83, -779.03, -6845.04, 455.83, -779.36, -6845.46, 454.88, -775],
        [-6845.04, 455.83, -779.36, -6853.76, 454.88, -777.93, -6845.46, 454.88, -775]
      ]
    }],
    outline: [[-6851.53, -781.66], [-6852.51, -778.55], [-6846.08, -776.28], [-6844.09, -782.19], [-6846.29, -782.91], [-6845.08, -787.06], [-6849.73, -788.7]],
    doors: [
      { on: [[-6846.08, -776.28], [-6844.09, -782.19]], s: 3.12, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-6849.73, -788.7], [-6851.53, -781.66]], s: 3.63, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A holiday house of 1971–80 at Medergerstrasse 131 at the west end of the village (two storeys in the Swiss building
    // register; ridge 442.1; batch 6 of 11/1707/1018, 63 m²). No photograph shows it (Mapillary has no views here, and no
    // web image search could be run this round): white render under larch boards, brown shutters and a timber balcony to
    // the valley are guessed after the Walser hamlet of Medergen (dark weathered log storeys on whitewashed rubble ground
    // floors, small windows with shutters, roofs of grey slabs or dark sheet, dark barns on rubble feet).
    id: 'w298107478', name: 'the house at Medergerstrasse 131',
    exclude: [{ x: -6960.6, z: -808.2, r: 3 }],
    floor: 432.25, storey: 2.65, base: 431.2, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 437.55, colour: C.larch },
    parts: [
      { ring: [[-6956.55, -812.53], [-6964.09, -813.09], [-6964.67, -805.26], [-6959.81, -804.9], [-6959.93, -803.39], [-6957.25, -803.19]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-6964.36, 442.15, -809.4, -6956.82, 442.15, -808.84, -6955.48, 440.61, -813.45],
        [-6955.48, 440.61, -813.45, -6956.82, 442.15, -808.84, -6955.83, 442.15, -808.76],
        [-6955.83, 442.15, -808.76, -6956.82, 442.15, -808.84, -6956.33, 440.02, -802.12],
        [-6961, 440.02, -802.47, -6956.33, 440.02, -802.12, -6960.88, 440.5, -803.98],
        [-6956.33, 440.02, -802.12, -6956.82, 442.15, -808.84, -6960.88, 440.5, -803.98],
        [-6956.82, 442.15, -808.84, -6964.36, 442.15, -809.4, -6960.88, 440.5, -803.98],
        [-6960.88, 440.5, -803.98, -6964.36, 442.15, -809.4, -6965.75, 440.5, -804.34],
        [-6965.75, 440.5, -804.34, -6964.36, 442.15, -809.4, -6965.36, 442.15, -809.48],
        [-6965.36, 442.15, -809.48, -6964.36, 442.15, -809.4, -6965.01, 440.61, -814.17],
        [-6964.36, 442.15, -809.4, -6955.48, 440.61, -813.45, -6965.01, 440.61, -814.17]
      ]
    }],
    outline: [[-6956.55, -812.53], [-6964.09, -813.09], [-6964.67, -805.26], [-6959.81, -804.9], [-6959.93, -803.39], [-6957.25, -803.19]],
    balconies: [
      { on: [[-6964.09, -813.09], [-6964.67, -805.26]], s0: 0.5, s1: 7.25, floors: [434.9, 437.55], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-6957.25, -803.19], [-6956.55, -812.53]], s: 4.68, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-6959.1, -809.91, 443.05]]
  },
  {
    // A Walser house of before 1919 at Medergerstrasse 132 (two storeys in the Swiss building register; ridge 455.8; batch
    // 3 of 11/1708/1018, 57 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run
    // this round): a whitewashed rubble ground floor under dark logs, green shutters and a carved balcony to the valley
    // are guessed after the Walser hamlet of Medergen (dark weathered log storeys on whitewashed rubble ground floors,
    // small windows with shutters, roofs of grey slabs or dark sheet, dark barns on rubble feet).
    id: 'w298107468', name: 'the house at Medergerstrasse 132',
    exclude: [{ x: -6855.3, z: -792.3, r: 3 }],
    floor: 446.24, storey: 2.7, base: 445.19, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 448.94, colour: C.logs },
    parts: [
      { ring: [[-6850.23, -795.43], [-6854.76, -796.4], [-6854.99, -795.31], [-6859.57, -796.29], [-6860.59, -791.53], [-6856.11, -790.57], [-6856.38, -789.28], [-6851.75, -788.29]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6849.34, 454.49, -796.01, -6850.9, 455.79, -792.25, -6850.17, 455.79, -792.1],
        [-6850.17, 455.79, -792.1, -6850.9, 455.79, -792.25, -6851.18, 454.49, -787.4],
        [-6857.27, 454.49, -788.7, -6851.18, 454.49, -787.4, -6857, 454.85, -789.99],
        [-6851.18, 454.49, -787.4, -6850.9, 455.79, -792.25, -6857, 454.85, -789.99],
        [-6850.9, 455.79, -792.25, -6860.01, 455.79, -794.2, -6857, 454.85, -789.99],
        [-6857, 454.85, -789.99, -6860.01, 455.79, -794.2, -6861.48, 454.85, -790.95],
        [-6861.48, 454.85, -790.95, -6860.01, 455.79, -794.2, -6860.75, 455.79, -794.36],
        [-6860.75, 455.79, -794.36, -6860.01, 455.79, -794.2, -6860.14, 454.85, -797.18],
        [-6860.14, 454.85, -797.18, -6860.01, 455.79, -794.2, -6855.56, 454.85, -796.2],
        [-6860.01, 455.79, -794.2, -6850.9, 455.79, -792.25, -6855.56, 454.85, -796.2],
        [-6850.9, 455.79, -792.25, -6849.34, 454.49, -796.01, -6855.56, 454.85, -796.2],
        [-6849.34, 454.49, -796.01, -6855.33, 454.49, -797.29, -6855.56, 454.85, -796.2]
      ]
    }],
    outline: [[-6850.23, -795.43], [-6854.76, -796.4], [-6854.99, -795.31], [-6859.57, -796.29], [-6860.59, -791.53], [-6856.11, -790.57], [-6856.38, -789.28], [-6851.75, -788.29]],
    balconies: [
      { on: [[-6859.57, -796.29], [-6860.59, -791.53]], s0: 0.5, s1: 4.25, floors: [448.94], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-6859.57, -796.29], [-6860.59, -791.53]], s: 2.43, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-6853.68, -793.77, 456.69]]
  },
  {
    // A Walser house of before 1919 at Medergerstrasse 134 (two storeys in the Swiss building register; ridge 456.1; batch
    // 6 of 11/1708/1018, 77 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run
    // this round): a whitewashed rubble ground floor under dark logs, brown shutters and a carved balcony to the valley
    // are guessed after the Walser hamlet of Medergen (dark weathered log storeys on whitewashed rubble ground floors,
    // small windows with shutters, roofs of grey slabs or dark sheet, dark barns on rubble feet).
    id: 'w298107462', name: 'the house at Medergerstrasse 134',
    exclude: [{ x: -6858.5, z: -802.7, r: 3 }],
    floor: 445.79, storey: 2.65, base: 444.74, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 448.44, colour: C.logs },
    parts: [
      { ring: [[-6865.67, -800.33], [-6864.92, -806.25], [-6854.29, -804.9], [-6854.4, -804.04], [-6851.45, -803.66], [-6852, -799.34], [-6854.95, -799.71], [-6855.04, -798.98]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-6854.79, 454.84, -799.69, -6854.89, 454.84, -798.95, -6854.21, 454.62, -799.62],
        [-6854.89, 454.84, -798.95, -6851.35, 453.54, -798.5, -6854.21, 454.62, -799.62],
        [-6851.35, 453.54, -798.5, -6850.61, 453.54, -804.31, -6854.21, 454.62, -799.62],
        [-6854.21, 454.62, -799.62, -6850.61, 453.54, -804.31, -6853.66, 454.62, -803.94],
        [-6854.24, 454.84, -804.02, -6853.66, 454.62, -803.94, -6854.15, 454.84, -804.76],
        [-6853.66, 454.62, -803.94, -6850.61, 453.54, -804.31, -6854.15, 454.84, -804.76],
        [-6865.99, 456.14, -803.72, -6865.25, 456.14, -803.62, -6865.57, 454.48, -807.09],
        [-6865.57, 454.48, -807.09, -6865.25, 456.14, -803.62, -6853.45, 454.49, -805.56],
        [-6853.45, 454.49, -805.56, -6865.25, 456.14, -803.62, -6853.66, 455.28, -803.94],
        [-6853.66, 455.28, -803.94, -6865.25, 456.14, -803.62, -6853.88, 456.14, -802.18],
        [-6853.88, 456.14, -802.18, -6865.25, 456.14, -803.62, -6854.21, 455.17, -799.62],
        [-6854.39, 454.6, -798.14, -6854.21, 455.17, -799.62, -6866.51, 454.6, -799.68],
        [-6854.21, 455.17, -799.62, -6865.25, 456.14, -803.62, -6866.51, 454.6, -799.68],
        [-6865.25, 456.14, -803.62, -6865.99, 456.14, -803.72, -6866.51, 454.6, -799.68]
      ]
    }],
    steps: [
      [-6853.66, 455.28, -803.94, -6853.88, 456.14, -802.18, -6853.66, 454.62, -803.94],
      [-6853.66, 454.62, -803.94, -6853.88, 456.14, -802.18, -6854.21, 454.62, -799.62],
      [-6853.88, 456.14, -802.18, -6854.21, 455.17, -799.62, -6854.21, 454.62, -799.62]
    ],
    outline: [[-6865.67, -800.33], [-6864.92, -806.25], [-6854.29, -804.9], [-6854.4, -804.04], [-6851.45, -803.66], [-6852, -799.34], [-6854.95, -799.71], [-6855.04, -798.98]],
    balconies: [
      { on: [[-6864.92, -806.25], [-6865.67, -800.33]], s0: 0.5, s1: 5.25, floors: [448.44], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-6865.67, -800.33], [-6855.04, -798.98]], s: 5.36, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-6861.87, -802.29, 457.04]]
  },
  {
    // A house of 1919–45 at Medergerstrasse 136 (two storeys in the Swiss building register; ridge 453.4; batch 8 of
    // 11/1708/1018, 71 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): a whitewashed rubble ground floor under dark logs, green shutters and a carved balcony to the valley are
    // guessed after the Walser hamlet of Medergen (dark weathered log storeys on whitewashed rubble ground floors, small
    // windows with shutters, roofs of grey slabs or dark sheet, dark barns on rubble feet).
    id: 'w298107483', name: 'the house at Medergerstrasse 136',
    exclude: [{ x: -6870.9, z: -794.3, r: 3 }],
    floor: 444.3, storey: 3.14, base: 443.25, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 447.44, colour: C.logs },
    parts: [
      { ring: [[-6866.93, -799.64], [-6874.97, -799.36], [-6875.03, -796.13], [-6874.98, -792.19], [-6872.98, -792.27], [-6873.01, -789.22], [-6869, -789.03], [-6869.07, -792.09], [-6867.07, -792.02]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6873.9, 451.99, -799.4, -6875.03, 453.37, -796.1, -6866.98, 453.06, -796.26],
        [-6866.98, 453.06, -796.26, -6875.03, 453.37, -796.1, -6866.99, 453.23, -795.84],
        [-6866.99, 453.23, -795.84, -6875.03, 453.37, -796.1, -6867, 453.04, -795.23],
        [-6875.03, 453.37, -796.1, -6872.99, 452, -791.8, -6867, 453.04, -795.23],
        [-6867, 453.04, -795.23, -6872.99, 452, -791.8, -6867.04, 452.37, -793.38],
        [-6867.62, 451.9, -792.04, -6867.04, 452.37, -793.38, -6869.05, 451.6, -791.08],
        [-6867.04, 452.37, -793.38, -6872.99, 452, -791.8, -6869.05, 451.6, -791.08],
        [-6872.99, 452, -791.8, -6873, 451.78, -791.2, -6869.05, 451.6, -791.08],
        [-6873, 451.78, -791.2, -6872.07, 450.92, -789.17, -6869.05, 451.6, -791.08],
        [-6869.05, 451.6, -791.08, -6872.07, 450.92, -789.17, -6869.04, 451.4, -790.59],
        [-6869.04, 451.4, -790.59, -6872.07, 450.92, -789.17, -6867.98, 450.65, -787.98],
        [-6867.98, 450.65, -787.98, -6872.07, 450.92, -789.17, -6874.02, 450.61, -788.27],
        [-6874.02, 450.61, -788.27, -6872.07, 450.92, -789.17, -6873.99, 451.82, -791.23],
        [-6872.07, 450.92, -789.17, -6873, 451.78, -791.2, -6873.99, 451.82, -791.23],
        [-6873, 451.78, -791.2, -6872.99, 452, -791.8, -6873.99, 451.82, -791.23],
        [-6872.99, 452, -791.8, -6875.03, 453.37, -796.1, -6873.99, 451.82, -791.23],
        [-6875.96, 451.83, -791.15, -6873.99, 451.82, -791.23, -6876.03, 453.39, -796.13],
        [-6873.99, 451.82, -791.23, -6875.03, 453.37, -796.1, -6876.03, 453.39, -796.13],
        [-6875.03, 453.37, -796.1, -6873.9, 451.99, -799.4, -6876.03, 453.39, -796.13],
        [-6876.03, 453.39, -796.13, -6873.9, 451.99, -799.4, -6875.95, 451.68, -800.33],
        [-6875.95, 451.68, -800.33, -6873.9, 451.99, -799.4, -6865.91, 451.68, -800.67],
        [-6873.9, 451.99, -799.4, -6866.98, 453.06, -796.26, -6865.91, 451.68, -800.67],
        [-6865.91, 451.68, -800.67, -6866.98, 453.06, -796.26, -6866, 453.22, -795.81],
        [-6866.98, 453.06, -796.26, -6866.99, 453.23, -795.84, -6866, 453.22, -795.81],
        [-6866.99, 453.23, -795.84, -6867, 453.04, -795.23, -6866, 453.22, -795.81],
        [-6867, 453.04, -795.23, -6867.04, 452.37, -793.38, -6866, 453.22, -795.81],
        [-6866, 453.22, -795.81, -6867.04, 452.37, -793.38, -6866.09, 451.56, -790.98],
        [-6867.04, 452.37, -793.38, -6867.62, 451.9, -792.04, -6866.09, 451.56, -790.98],
        [-6866.09, 451.56, -790.98, -6867.62, 451.9, -792.04, -6868.04, 451.56, -791.05],
        [-6867.62, 451.9, -792.04, -6869.05, 451.6, -791.08, -6868.04, 451.56, -791.05],
        [-6869.05, 451.6, -791.08, -6869.04, 451.4, -790.59, -6868.04, 451.56, -791.05],
        [-6869.04, 451.4, -790.59, -6867.98, 450.65, -787.98, -6868.04, 451.56, -791.05]
      ]
    }],
    outline: [[-6866.93, -799.64], [-6874.97, -799.36], [-6875.03, -796.13], [-6874.98, -792.19], [-6872.98, -792.27], [-6873.01, -789.22], [-6869, -789.03], [-6869.07, -792.09], [-6867.07, -792.02]],
    doors: [
      { on: [[-6873.01, -789.22], [-6869, -789.03]], s: 2.01, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-6875.35, -797.01, 454.29]]
  },
  {
    // A small holiday house of 1981–85 at Medergerstrasse 138 (one storey and the attic in the Swiss building register;
    // ridge 448.4; batch 1 of 11/1707/1018, 37 m²). No photograph shows it (Mapillary has no views here, and no web image
    // search could be run this round): cream render under a gable of fresh larch boards and a roof of dark sheet are
    // guessed after the Walser hamlet of Medergen (dark weathered log storeys on whitewashed rubble ground floors, small
    // windows with shutters, roofs of grey slabs or dark sheet, dark barns on rubble feet).
    id: 'w298107473', name: 'the house at Medergerstrasse 138',
    exclude: [{ x: -6890.9, z: -801, r: 3 }],
    floor: 441.61, storey: 2.65, base: 440.56, colour: C.cream, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 444.26, colour: C.freshLarch },
    parts: [
      { ring: [[-6887.51, -804.08], [-6890.28, -804.11], [-6890.3, -803.1], [-6894.35, -803.16], [-6894.43, -798.1], [-6887.61, -797.99]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-6886.5, 446.72, -805.06, -6887.56, 448.38, -800.71, -6886.56, 448.38, -800.69],
        [-6886.56, 448.38, -800.69, -6887.56, 448.38, -800.71, -6886.63, 446.84, -796.97],
        [-6887.56, 448.38, -800.71, -6894.39, 448.38, -800.82, -6886.63, 446.84, -796.97],
        [-6886.63, 446.84, -796.97, -6894.39, 448.38, -800.82, -6895.45, 446.84, -797.11],
        [-6895.45, 446.84, -797.11, -6894.39, 448.38, -800.82, -6895.39, 448.38, -800.83],
        [-6895.39, 448.38, -800.83, -6894.39, 448.38, -800.82, -6895.33, 447.11, -804.18],
        [-6895.33, 447.11, -804.18, -6894.39, 448.38, -800.82, -6891.28, 447.11, -804.11],
        [-6894.39, 448.38, -800.82, -6887.56, 448.38, -800.71, -6891.28, 447.11, -804.11],
        [-6887.56, 448.38, -800.71, -6886.5, 446.72, -805.06, -6891.28, 447.11, -804.11],
        [-6891.28, 447.11, -804.11, -6886.5, 446.72, -805.06, -6891.27, 446.72, -805.14]
      ]
    }],
    outline: [[-6887.51, -804.08], [-6890.28, -804.11], [-6890.3, -803.1], [-6894.35, -803.16], [-6894.43, -798.1], [-6887.61, -797.99]],
    doors: [
      { on: [[-6894.35, -803.16], [-6894.43, -798.1]], s: 2.53, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-6889.64, -801.64, 449.28]]
  },
  {
    // A Walser house of before 1919 at Medergerstrasse 140 (two storeys in the Swiss building register; ridge 453.9; batch
    // 1 of 11/1708/1018, 50 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run
    // this round): a whitewashed rubble ground floor under dark logs, brown shutters and a carved balcony to the valley
    // are guessed after the Walser hamlet of Medergen (dark weathered log storeys on whitewashed rubble ground floors,
    // small windows with shutters, roofs of grey slabs or dark sheet, dark barns on rubble feet).
    id: 'w298107470', name: 'the house at Medergerstrasse 140',
    exclude: [{ x: -6874.6, z: -807, r: 3 }],
    floor: 444.07, storey: 2.79, base: 443.02, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 446.86, colour: C.logs },
    parts: [
      { ring: [[-6869.39, -808.91], [-6879.41, -809.88], [-6879.87, -805.02], [-6869.85, -803.98]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6869.59, 453.75, -806.85, -6876.82, 452.8, -809.63, -6869.62, 453.88, -806.58],
        [-6876.82, 452.8, -809.63, -6879.64, 453.88, -807.52, -6869.62, 453.88, -806.58],
        [-6869.65, 453.76, -806.29, -6869.62, 453.88, -806.58, -6877.55, 452.85, -804.78],
        [-6869.62, 453.88, -806.58, -6879.64, 453.88, -807.52, -6877.55, 452.85, -804.78],
        [-6877.55, 452.85, -804.78, -6879.64, 453.88, -807.52, -6880.96, 452.46, -804.13],
        [-6880.96, 452.46, -804.13, -6879.64, 453.88, -807.52, -6880.63, 453.88, -807.61],
        [-6880.63, 453.88, -807.61, -6879.64, 453.88, -807.52, -6880.32, 452.34, -810.97],
        [-6879.64, 453.88, -807.52, -6876.82, 452.8, -809.63, -6880.32, 452.34, -810.97],
        [-6880.32, 452.34, -810.97, -6876.82, 452.8, -809.63, -6868.29, 452.54, -809.81],
        [-6876.82, 452.8, -809.63, -6869.59, 453.75, -806.85, -6868.29, 452.54, -809.81],
        [-6868.29, 452.54, -809.81, -6869.59, 453.75, -806.85, -6868.63, 453.88, -806.49],
        [-6869.59, 453.75, -806.85, -6869.62, 453.88, -806.58, -6868.63, 453.88, -806.49],
        [-6869.62, 453.88, -806.58, -6869.65, 453.76, -806.29, -6868.63, 453.88, -806.49],
        [-6868.63, 453.88, -806.49, -6869.65, 453.76, -806.29, -6868.94, 452.61, -802.88],
        [-6869.65, 453.76, -806.29, -6877.55, 452.85, -804.78, -6868.94, 452.61, -802.88],
        [-6877.55, 452.85, -804.78, -6880.96, 452.46, -804.13, -6868.94, 452.61, -802.88]
      ]
    }],
    outline: [[-6869.39, -808.91], [-6879.41, -809.88], [-6879.87, -805.02], [-6869.85, -803.98]],
    balconies: [
      { on: [[-6879.41, -809.88], [-6879.87, -805.02]], s0: 0.5, s1: 4.25, floors: [446.86], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-6879.87, -805.02], [-6869.85, -803.98]], s: 5.04, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-6876.51, -806.32, 454.78]]
  },
  {
    // A holiday house of 1986–90 at Medergerstrasse 141 (two storeys in the Swiss building register; ridge 447.2; batch 7
    // of 11/1707/1018, 48 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run
    // this round): off-white render under larch boards, green shutters and a timber balcony to the valley are guessed
    // after the Walser hamlet of Medergen (dark weathered log storeys on whitewashed rubble ground floors, small windows
    // with shutters, roofs of grey slabs or dark sheet, dark barns on rubble feet).
    id: 'w298107472', name: 'the house at Medergerstrasse 141',
    exclude: [{ x: -6909.2, z: -811.3, r: 3 }],
    floor: 439.27, storey: 3.28, base: 438.22, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 442.55, colour: C.larch },
    parts: [
      { ring: [[-6912.24, -807.39], [-6905.23, -808.4], [-6906.21, -815.15], [-6913.22, -814.14]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-6905.36, 446.02, -816.29, -6905.73, 447.2, -811.81, -6904.74, 447.2, -811.95],
        [-6904.74, 447.2, -811.95, -6905.73, 447.2, -811.81, -6904.1, 445.9, -807.55],
        [-6905.73, 447.2, -811.81, -6912.73, 447.2, -810.8, -6904.1, 445.9, -807.55],
        [-6904.1, 445.9, -807.55, -6912.73, 447.2, -810.8, -6913.09, 445.9, -806.26],
        [-6913.09, 445.9, -806.26, -6912.73, 447.2, -810.8, -6913.72, 447.2, -810.65],
        [-6913.72, 447.2, -810.65, -6912.73, 447.2, -810.8, -6914.35, 446.02, -814.99],
        [-6912.73, 447.2, -810.8, -6905.73, 447.2, -811.81, -6914.35, 446.02, -814.99],
        [-6905.73, 447.2, -811.81, -6905.36, 446.02, -816.29, -6914.35, 446.02, -814.99]
      ]
    }],
    outline: [[-6912.24, -807.39], [-6905.23, -808.4], [-6906.21, -815.15], [-6913.22, -814.14]],
    balconies: [
      { on: [[-6913.22, -814.14], [-6912.24, -807.39]], s0: 0.5, s1: 6.25, floors: [442.55], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-6905.23, -808.4], [-6906.21, -815.15]], s: 3.41, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-6908.01, -812.39, 448.1]]
  },
  {
    // A Walser house of before 1919 at Medergerstrasse 144 at the south end of the village (two storeys in the Swiss
    // building register; ridge 450.2; batch 1 of 11/1707/1019, 67 m²). No photograph shows it (Mapillary has no views
    // here, and no web image search could be run this round): a whitewashed rubble ground floor under dark logs, green
    // shutters and a carved balcony on the first storey to the valley are guessed after the Walser hamlet of Medergen
    // (dark weathered log storeys on whitewashed rubble ground floors, small windows with shutters, roofs of grey slabs or
    // dark sheet, dark barns on rubble feet).
    id: 'w298107498', name: 'the house at Medergerstrasse 144',
    exclude: [{ x: -6896.1, z: -820.9, r: 3 }],
    floor: 441.27, storey: 3.3, base: 440.22, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 444.57, colour: C.logs },
    parts: [
      { ring: [[-6890.32, -823.99], [-6902.06, -824.14], [-6902.06, -819.23], [-6896.78, -819.27], [-6896.81, -817.61], [-6890.39, -817.52]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6902.09, 449.92, -821.22, -6899.23, 449.04, -819.25, -6902.1, 450.23, -821.9],
        [-6902.1, 450.14, -822.14, -6902.1, 450.23, -821.9, -6893.58, 449.38, -824.03],
        [-6893.58, 449.38, -824.03, -6902.1, 450.23, -821.9, -6890.32, 450.23, -821.73],
        [-6902.1, 450.23, -821.9, -6899.23, 449.04, -819.25, -6890.32, 450.23, -821.73],
        [-6890.32, 450.23, -821.73, -6899.23, 449.04, -819.25, -6897.8, 448.6, -818.26],
        [-6897.8, 448.6, -818.26, -6899.23, 449.04, -819.25, -6903.05, 448.69, -818.22],
        [-6899.23, 449.04, -819.25, -6902.09, 449.92, -821.22, -6903.05, 448.69, -818.22],
        [-6903.05, 448.69, -818.22, -6902.09, 449.92, -821.22, -6903.1, 450.23, -821.92],
        [-6902.09, 449.92, -821.22, -6902.1, 450.23, -821.9, -6903.1, 450.23, -821.92],
        [-6902.1, 450.23, -821.9, -6902.1, 450.14, -822.14, -6903.1, 450.23, -821.92],
        [-6903.1, 450.23, -821.92, -6902.1, 450.14, -822.14, -6903.05, 448.8, -825.15],
        [-6902.1, 450.14, -822.14, -6893.58, 449.38, -824.03, -6903.05, 448.8, -825.15],
        [-6903.05, 448.8, -825.15, -6893.58, 449.38, -824.03, -6889.31, 449, -824.97],
        [-6893.58, 449.38, -824.03, -6890.32, 450.23, -821.73, -6889.31, 449, -824.97],
        [-6889.31, 449, -824.97, -6890.32, 450.23, -821.73, -6889.32, 450.23, -821.71],
        [-6889.32, 450.23, -821.71, -6890.32, 450.23, -821.73, -6889.4, 447.86, -816.5],
        [-6890.32, 450.23, -821.73, -6897.8, 448.6, -818.26, -6889.4, 447.86, -816.5],
        [-6889.4, 447.86, -816.5, -6897.8, 448.6, -818.26, -6897.82, 447.86, -816.63]
      ]
    }],
    outline: [[-6890.32, -823.99], [-6902.06, -824.14], [-6902.06, -819.23], [-6896.78, -819.27], [-6896.81, -817.61], [-6890.39, -817.52]],
    balconies: [
      { on: [[-6902.06, -824.14], [-6902.06, -819.23]], s0: 0.5, s1: 4.25, floors: [444.57], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-6902.06, -824.14], [-6902.06, -819.23]], s: 2.45, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-6898.29, -820.95, 451.13]]
  },
  {
    // A Walser house of before 1919 at Medergerstrasse 145, the southernmost of the village (two storeys in the Swiss
    // building register; ridge 447.4; batch 0 of 11/1707/1019, 48 m²). No photograph shows it (Mapillary has no views
    // here, and no web image search could be run this round): a whitewashed rubble ground floor under dark logs, brown
    // shutters and a carved balcony on the first storey to the valley are guessed after the Walser hamlet of Medergen
    // (dark weathered log storeys on whitewashed rubble ground floors, small windows with shutters, roofs of grey slabs or
    // dark sheet, dark barns on rubble feet).
    id: 'w298107493', name: 'the house at Medergerstrasse 145',
    exclude: [{ x: -6922.6, z: -837.2, r: 3 }],
    floor: 437.22, storey: 2.77, base: 436.17, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 439.99, colour: C.logs },
    parts: [
      { ring: [[-6917.74, -839.79], [-6927.31, -840.13], [-6927.47, -835.57], [-6922.34, -835.39], [-6922.37, -834.38], [-6917.93, -834.22]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-6928.5, 445.9, -834.6, -6927.38, 447.36, -837.97, -6928.38, 447.36, -838.01],
        [-6928.38, 447.36, -838.01, -6927.38, 447.36, -837.97, -6928.27, 446.18, -841.16],
        [-6928.27, 446.18, -841.16, -6927.38, 447.36, -837.97, -6916.71, 446.18, -840.76],
        [-6927.38, 447.36, -837.97, -6917.81, 447.36, -837.64, -6916.71, 446.18, -840.76],
        [-6916.71, 446.18, -840.76, -6917.81, 447.36, -837.64, -6916.82, 447.36, -837.6],
        [-6916.82, 447.36, -837.6, -6917.81, 447.36, -837.64, -6916.97, 445.46, -833.18],
        [-6923.41, 445.46, -833.41, -6916.97, 445.46, -833.18, -6923.37, 445.9, -834.42],
        [-6916.97, 445.46, -833.18, -6917.81, 447.36, -837.64, -6923.37, 445.9, -834.42],
        [-6917.81, 447.36, -837.64, -6927.38, 447.36, -837.97, -6923.37, 445.9, -834.42],
        [-6927.38, 447.36, -837.97, -6928.5, 445.9, -834.6, -6923.37, 445.9, -834.42]
      ]
    }],
    outline: [[-6917.74, -839.79], [-6927.31, -840.13], [-6927.47, -835.57], [-6922.34, -835.39], [-6922.37, -834.38], [-6917.93, -834.22]],
    balconies: [
      { on: [[-6927.31, -840.13], [-6927.47, -835.57]], s0: 0.5, s1: 4, floors: [439.99], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-6917.93, -834.22], [-6917.74, -839.79]], s: 2.79, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-6924.37, -836.97, 448.26]]
  },
  {
    // A barn on the Matta at the foot of Sapün by the Sapünerstrasse, in no list of the register (ridge 126.7; batch 0 of
    // 11/1711/1031, 43 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): dark boards over a rubble foot and a hay door are guessed after the Walser houses and barns of Sapün (dark
    // weathered logs on whitewashed rubble ground floors, small windows with shutters, dark barns on rubble feet, roofs of
    // grey slabs).
    id: 'w298621561', name: 'the barn on the Matta',
    exclude: [{ x: -6285.1, z: -2229.4, r: 3 }],
    floor: 117.39, storey: 2.65, base: 116.34, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 120.04, colour: C.barn },
    winUpTo: 120.04,
    parts: [
      { ring: [[-6284.08, -2224.87], [-6280.54, -2230.23], [-6286.26, -2233.81], [-6289.71, -2228.59]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-6282.89, 126.69, -2232.88, -6283.44, 126.69, -2232.04, -6279.14, 125.15, -2230.53],
        [-6279.14, 125.15, -2230.53, -6283.44, 126.69, -2232.04, -6283.79, 125.15, -2223.48],
        [-6283.44, 126.69, -2232.04, -6286.93, 126.69, -2226.75, -6283.79, 125.15, -2223.48],
        [-6283.79, 125.15, -2223.48, -6286.93, 126.69, -2226.75, -6287.49, 126.69, -2225.92],
        [-6287.49, 126.69, -2225.92, -6286.93, 126.69, -2226.75, -6291.1, 125.15, -2228.3],
        [-6291.1, 125.15, -2228.3, -6286.93, 126.69, -2226.75, -6286.56, 125.15, -2235.17],
        [-6286.93, 126.69, -2226.75, -6283.44, 126.69, -2232.04, -6286.56, 125.15, -2235.17],
        [-6283.44, 126.69, -2232.04, -6282.89, 126.69, -2232.88, -6286.56, 125.15, -2235.17]
      ]
    }],
    outline: [[-6284.08, -2224.87], [-6280.54, -2230.23], [-6286.26, -2233.81], [-6289.71, -2228.59]],
    doors: [
      { on: [[-6280.54, -2230.23], [-6286.26, -2233.81]], s: 3.37, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-6289.71, -2228.59], [-6284.08, -2224.87]], s: 3.37, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn above the Dörfji of Sapün, in no list of the register (ridge 149.1; batch 8 of 11/1713/1031, 53 m²). No
    // photograph shows it (Mapillary has no views here, and no web image search could be run this round): dark boards over
    // a rubble foot and a hay door are guessed after the Walser houses and barns of Sapün (dark weathered logs on
    // whitewashed rubble ground floors, small windows with shutters, dark barns on rubble feet, roofs of grey slabs).
    id: 'w298621548', name: 'the barn above the Dörfji',
    exclude: [{ x: -5988.7, z: -2184.3, r: 3 }],
    floor: 139.99, storey: 2.65, base: 138.94, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 142.64, colour: C.barn },
    winUpTo: 142.64,
    parts: [
      { ring: [[-5987.2, -2179.37], [-5983.97, -2186.1], [-5990.33, -2189.15], [-5993.56, -2182.42]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5987.1, 149.09, -2187.6, -5990.33, 149.09, -2180.87, -5982.63, 147.55, -2186.57],
        [-5982.63, 147.55, -2186.57, -5990.33, 149.09, -2180.87, -5986.73, 147.55, -2178.03],
        [-5986.73, 147.55, -2178.03, -5990.33, 149.09, -2180.87, -5990.76, 149.09, -2179.97],
        [-5990.76, 149.09, -2179.97, -5990.33, 149.09, -2180.87, -5994.9, 147.43, -2181.95],
        [-5994.9, 147.43, -2181.95, -5990.33, 149.09, -2180.87, -5990.8, 147.43, -2190.49],
        [-5990.33, 149.09, -2180.87, -5987.1, 149.09, -2187.6, -5990.8, 147.43, -2190.49],
        [-5990.8, 147.43, -2190.49, -5987.1, 149.09, -2187.6, -5986.67, 149.09, -2188.5],
        [-5987.1, 149.09, -2187.6, -5982.63, 147.55, -2186.57, -5986.67, 149.09, -2188.5]
      ]
    }],
    outline: [[-5987.2, -2179.37], [-5983.97, -2186.1], [-5990.33, -2189.15], [-5993.56, -2182.42]],
    doors: [
      { on: [[-5983.97, -2186.1], [-5990.33, -2189.15]], s: 3.53, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-5990.33, -2189.15], [-5993.56, -2182.42]], s: 3.73, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A Walser house of before 1919 at Sapünerstrasse 58 in the Dörfji (two storeys in the Swiss building register; ridge
    // 172.6; batch 4 of 11/1713/1031, 81 m²). No photograph shows it (Mapillary has no views here, and no web image search
    // could be run this round): a whitewashed rubble ground floor under dark logs, green shutters and a carved balcony to
    // the valley are guessed after the Walser houses and barns of Sapün (dark weathered logs on whitewashed rubble ground
    // floors, small windows with shutters, dark barns on rubble feet, roofs of grey slabs).
    id: 'w298621570', name: 'the house at Sapünerstrasse 58',
    exclude: [{ x: -5964.4, z: -2228.2, r: 3 }],
    floor: 158.98, storey: 2.87, base: 157.93, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 161.85, colour: C.logs },
    parts: [
      { ring: [[-5970.67, -2225.92], [-5964.15, -2234.72], [-5958.19, -2230.28], [-5964.72, -2221.49]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5961.49, 172.37, -2232.68, -5969.28, 170.84, -2227.8, -5961.03, 172.64, -2232.33],
        [-5961.03, 172.64, -2232.33, -5969.28, 170.84, -2227.8, -5967.52, 172.64, -2223.58],
        [-5968.42, 172.64, -2222.37, -5967.52, 172.64, -2223.58, -5972.76, 170.15, -2225.61],
        [-5967.52, 172.64, -2223.58, -5969.28, 170.84, -2227.8, -5972.76, 170.15, -2225.61],
        [-5972.76, 170.15, -2225.61, -5969.28, 170.84, -2227.8, -5964.45, 170.51, -2236.84],
        [-5969.28, 170.84, -2227.8, -5961.49, 172.37, -2232.68, -5964.45, 170.51, -2236.84],
        [-5964.45, 170.51, -2236.84, -5961.49, 172.37, -2232.68, -5960.13, 172.64, -2233.53],
        [-5961.49, 172.37, -2232.68, -5961.03, 172.64, -2232.33, -5960.13, 172.64, -2233.53],
        [-5960.13, 172.64, -2233.53, -5961.03, 172.64, -2232.33, -5956.12, 170.76, -2230.63],
        [-5956.09, 170.74, -2230.6, -5956.12, 170.76, -2230.63, -5964.41, 170.74, -2219.39],
        [-5956.12, 170.76, -2230.63, -5961.03, 172.64, -2232.33, -5964.41, 170.74, -2219.39],
        [-5968.42, 172.64, -2222.37, -5964.41, 170.74, -2219.39, -5967.52, 172.64, -2223.58],
        [-5964.41, 170.74, -2219.39, -5961.03, 172.64, -2232.33, -5967.52, 172.64, -2223.58]
      ]
    }],
    outline: [[-5970.67, -2225.92], [-5964.15, -2234.72], [-5958.19, -2230.28], [-5964.72, -2221.49]],
    balconies: [
      { on: [[-5970.67, -2225.92], [-5964.72, -2221.49]], s0: 0.5, s1: 6.75, floors: [161.85], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-5964.15, -2234.72], [-5970.67, -2225.92]], s: 5.48, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5964.8, -2225.74, 173.54]]
  },
  {
    // A Walser house of before 1919 at Sapünerstrasse 72 in the Dörfji (two storeys in the Swiss building register; ridge
    // 171.5; batch 3 of 11/1713/1031, 51 m²). No photograph shows it (Mapillary has no views here, and no web image search
    // could be run this round): a whitewashed rubble ground floor under dark logs, brown shutters and a carved balcony to
    // the valley are guessed after the Walser houses and barns of Sapün (dark weathered logs on whitewashed rubble ground
    // floors, small windows with shutters, dark barns on rubble feet, roofs of grey slabs).
    id: 'w298621579', name: 'the house at Sapünerstrasse 72',
    exclude: [{ x: -5956.2, z: -2222.7, r: 3 }],
    floor: 158.82, storey: 2.72, base: 157.77, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 161.54, colour: C.logs },
    parts: [
      { ring: [[-5952.76, -2222.88], [-5951.27, -2225.49], [-5956.11, -2228.24], [-5961.16, -2219.36], [-5957, -2216.99], [-5953.44, -2223.26]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5956.67, 169.68, -2230.29, -5954.13, 171.46, -2227.12, -5953.39, 171.46, -2228.42],
        [-5953.39, 171.46, -2228.42, -5954.13, 171.46, -2227.12, -5949.23, 169.44, -2226.06],
        [-5952.2, 169.44, -2220.83, -5949.23, 169.44, -2226.06, -5952.88, 169.77, -2221.22],
        [-5949.23, 169.44, -2226.06, -5954.13, 171.46, -2227.12, -5952.88, 169.77, -2221.22],
        [-5954.13, 171.46, -2227.12, -5959.18, 171.46, -2218.23, -5952.88, 169.77, -2221.22],
        [-5952.88, 169.77, -2221.22, -5959.18, 171.46, -2218.23, -5956.44, 169.77, -2214.95],
        [-5956.44, 169.77, -2214.95, -5959.18, 171.46, -2218.23, -5959.92, 171.46, -2216.93],
        [-5959.92, 171.46, -2216.93, -5959.18, 171.46, -2218.23, -5963.21, 169.68, -2218.79],
        [-5959.18, 171.46, -2218.23, -5954.13, 171.46, -2227.12, -5963.21, 169.68, -2218.79],
        [-5954.13, 171.46, -2227.12, -5956.67, 169.68, -2230.29, -5963.21, 169.68, -2218.79]
      ]
    }],
    outline: [[-5952.76, -2222.88], [-5951.27, -2225.49], [-5956.11, -2228.24], [-5961.16, -2219.36], [-5957, -2216.99], [-5953.44, -2223.26]],
    balconies: [
      { on: [[-5961.16, -2219.36], [-5957, -2216.99]], s0: 0.5, s1: 4.25, floors: [161.54], depth: 1.1, rail: 'carved' },
      { on: [[-5957, -2216.99], [-5953.44, -2223.26]], s0: 0.5, s1: 5.5, floors: [161.54], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-5951.27, -2225.49], [-5956.11, -2228.24]], s: 2.78, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5956.46, -2224.84, 172.36]]
  },
  {
    // A small stable of before 1919 at Sapünerstrasse 76 in the Dörfji (one storey in the Swiss building register; ridge
    // 169.1; batches 5 and 2 of 11/1713/1031, 40 m², its lower lean-to on the east). No photograph shows it (Mapillary has
    // no views here, and no web image search could be run this round): dark logs over a rubble foot and a row of small
    // windows are guessed after the Walser houses and barns of Sapün (dark weathered logs on whitewashed rubble ground
    // floors, small windows with shutters, dark barns on rubble feet, roofs of grey slabs).
    id: 'w298621601', name: 'the stable at Sapünerstrasse 76',
    exclude: [{ x: -5946.1, z: -2222.5, r: 3 }, { x: -5941.1, z: -2223.5, r: 3 }],
    floor: 158.23, storey: 3.18, base: 157.18, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 161.41, colour: C.logs },
    winUpTo: 161.41,
    parts: [
      { ring: [[-5943.17, -2220.49], [-5944.71, -2225.65], [-5949.05, -2224.35], [-5947.51, -2219.19]], roof: 0 },
      { ring: [[-5941.9, -2220.61], [-5938.96, -2221.48], [-5940.39, -2226.26], [-5943.32, -2225.38]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5947.14, 169.07, -2225.71, -5946.92, 169.07, -2224.99, -5944.2, 168.04, -2226.58],
        [-5944.2, 168.04, -2226.58, -5946.92, 169.07, -2224.99, -5942.23, 168.04, -2219.98],
        [-5946.92, 169.07, -2224.99, -5945.38, 169.07, -2219.83, -5942.23, 168.04, -2219.98],
        [-5942.23, 168.04, -2219.98, -5945.38, 169.07, -2219.83, -5945.17, 169.07, -2219.11],
        [-5945.17, 169.07, -2219.11, -5945.38, 169.07, -2219.83, -5948.01, 167.81, -2218.26],
        [-5945.38, 169.07, -2219.83, -5946.92, 169.07, -2224.99, -5948.01, 167.81, -2218.26],
        [-5948.01, 167.81, -2218.26, -5946.92, 169.07, -2224.99, -5949.98, 167.81, -2224.86],
        [-5946.92, 169.07, -2224.99, -5947.14, 169.07, -2225.71, -5949.98, 167.81, -2224.86]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-5940.05, 164.6, -2226.89, -5943.95, 165.61, -2225.72, -5938.34, 164.6, -2221.15],
        [-5938.34, 164.6, -2221.15, -5943.95, 165.61, -2225.72, -5942.23, 165.61, -2219.99]
      ]
    }],
    outline: [[-5943.17, -2220.49], [-5944.71, -2225.65], [-5949.05, -2224.35], [-5947.51, -2219.19]],
    more: [{ id: 'w298621601', ring: [[-5941.9, -2220.61], [-5938.96, -2221.48], [-5940.39, -2226.26], [-5943.32, -2225.38]] }],
    doors: [
      { on: [[-5944.71, -2225.65], [-5949.05, -2224.35]], s: 2.27, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5947.31, -2223.14, 169.97]]
  },
  {
    // A Walser house of before 1919 at Sapünerstrasse 98 by the Hautweg (two storeys in the Swiss building register; ridge
    // 180.0; batch 1 of 11/1714/1031, 38 m²). No photograph shows it (Mapillary has no views here, and no web image search
    // could be run this round): a whitewashed rubble ground floor under dark logs, green shutters and a carved balcony to
    // the valley are guessed after the Walser houses and barns of Sapün (dark weathered logs on whitewashed rubble ground
    // floors, small windows with shutters, dark barns on rubble feet, roofs of grey slabs).
    id: 'w298621554', name: 'the house at Sapünerstrasse 98',
    exclude: [{ x: -5757.9, z: -2215.1, r: 3 }],
    floor: 171.26, storey: 3.3, base: 170.21, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 174.56, colour: C.logs },
    parts: [
      { ring: [[-5753.59, -2215.86], [-5758.5, -2219.42], [-5762.19, -2214.35], [-5757.28, -2210.78]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5755.56, 180.03, -2218.22, -5756, 180.03, -2217.61, -5752.55, 178.61, -2216.02],
        [-5756, 180.03, -2217.61, -5759.69, 180.03, -2212.53, -5752.55, 178.61, -2216.02],
        [-5752.55, 178.61, -2216.02, -5759.69, 180.03, -2212.53, -5757.12, 178.61, -2209.73],
        [-5757.12, 178.61, -2209.73, -5759.69, 180.03, -2212.53, -5760.13, 180.03, -2211.93],
        [-5760.13, 180.03, -2211.93, -5759.69, 180.03, -2212.53, -5763.23, 178.38, -2214.18],
        [-5759.69, 180.03, -2212.53, -5756, 180.03, -2217.61, -5763.23, 178.38, -2214.18],
        [-5763.23, 178.38, -2214.18, -5756, 180.03, -2217.61, -5758.66, 178.38, -2220.47],
        [-5756, 180.03, -2217.61, -5755.56, 180.03, -2218.22, -5758.66, 178.38, -2220.47]
      ]
    }],
    outline: [[-5753.59, -2215.86], [-5758.5, -2219.42], [-5762.19, -2214.35], [-5757.28, -2210.78]],
    balconies: [
      { on: [[-5762.19, -2214.35], [-5757.28, -2210.78]], s0: 0.5, s1: 5.5, floors: [174.56], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-5753.59, -2215.86], [-5758.5, -2219.42]], s: 3.03, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5757.89, -2216.55, 180.93]]
  },
  {
    // A barn and stable of before 1919 at Sapünerstrasse 100 by the Hautweg (one storey in the Swiss building register;
    // ridge 184.6; batch 0 of 11/1714/1031, 69 m²). No photograph shows it (Mapillary has no views here, and no web image
    // search could be run this round): dark boards over a rubble foot with a row of small stable windows and a hay door
    // are guessed after the Walser houses and barns of Sapün (dark weathered logs on whitewashed rubble ground floors,
    // small windows with shutters, dark barns on rubble feet, roofs of grey slabs).
    id: 'w298621556', name: 'the barn at Sapünerstrasse 100',
    exclude: [{ x: -5745.1, z: -2215.5, r: 3 }],
    floor: 174.69, storey: 3.3, base: 173.64, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 177.99, colour: C.barn },
    winUpTo: 177.99,
    parts: [
      { ring: [[-5742.04, -2209.88], [-5739.07, -2215.1], [-5742.47, -2217.04], [-5742, -2217.85], [-5747.68, -2221.09], [-5751.12, -2215.05]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5748.71, 184.55, -2212.81, -5748.34, 184.55, -2213.47, -5752.14, 183.12, -2214.77],
        [-5752.14, 183.12, -2214.77, -5748.34, 184.55, -2213.47, -5747.96, 183.12, -2222.11],
        [-5748.34, 184.55, -2213.47, -5744.9, 184.55, -2219.51, -5747.96, 183.12, -2222.11],
        [-5747.96, 183.12, -2222.11, -5744.9, 184.55, -2219.51, -5744.53, 184.55, -2220.16],
        [-5744.53, 184.55, -2220.16, -5744.9, 184.55, -2219.51, -5740.98, 182.91, -2218.13],
        [-5740.98, 182.91, -2218.13, -5744.9, 184.55, -2219.51, -5741.44, 182.91, -2217.32],
        [-5744.9, 184.55, -2219.51, -5748.34, 184.55, -2213.47, -5741.44, 182.91, -2217.32],
        [-5738.04, 181.35, -2215.38, -5741.44, 182.91, -2217.32, -5741.76, 181.35, -2208.86],
        [-5741.44, 182.91, -2217.32, -5748.34, 184.55, -2213.47, -5741.76, 181.35, -2208.86],
        [-5748.34, 184.55, -2213.47, -5748.71, 184.55, -2212.81, -5741.76, 181.35, -2208.86]
      ]
    }],
    outline: [[-5742.04, -2209.88], [-5739.07, -2215.1], [-5742.47, -2217.04], [-5742, -2217.85], [-5747.68, -2221.09], [-5751.12, -2215.05]],
    doors: [
      { on: [[-5742, -2217.85], [-5747.68, -2221.09]], s: 3.27, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-5751.12, -2215.05], [-5742.04, -2209.88]], s: 5.22, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of 1919–45 at Sapünerstrasse 101 by the Hautweg (two storeys in the Swiss building register; ridge 188.2;
    // batches 2 of 11/1714/1031, 0 of 11/1715/1031, 170 m², its higher back part up the slope under a roof of its own). No
    // photograph shows it (Mapillary has no views here, and no web image search could be run this round): a whitewashed
    // rubble ground floor under dark logs, brown shutters and a carved balcony on the first storey to the valley are
    // guessed after the Walser houses and barns of Sapün (dark weathered logs on whitewashed rubble ground floors, small
    // windows with shutters, dark barns on rubble feet, roofs of grey slabs).
    id: 'w1513425112', name: 'the house at Sapünerstrasse 101',
    exclude: [{ x: -5739.2, z: -2228, r: 3 }, { x: -5730.6, z: -2225.2, r: 3 }],
    floor: 174.98, storey: 3.15, base: 173.93, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 178.13, colour: C.logs },
    parts: [
      { ring: [[-5731.84, -2230.05], [-5741.69, -2234.99], [-5745.71, -2226.97], [-5733.92, -2221.06]], roof: 0 },
      { ring: [[-5733.6, -2224.93], [-5735.21, -2221.71], [-5730.3, -2219.25], [-5725.65, -2228.63], [-5731.16, -2231.4], [-5733.07, -2227.57]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5731.84, 184.79, -2230.05, -5743.71, 186.55, -2230.95, -5733.07, 185.87, -2227.57],
        [-5733.07, 185.87, -2227.57, -5743.71, 186.55, -2230.95, -5732.86, 186.16, -2226.64],
        [-5732.86, 186.16, -2226.64, -5743.71, 186.55, -2230.95, -5732.83, 186.21, -2226.46],
        [-5732.83, 186.21, -2226.46, -5743.71, 186.55, -2230.95, -5732.58, 186.55, -2225.37],
        [-5732.58, 186.55, -2225.37, -5743.71, 186.55, -2230.95, -5733.6, 186.21, -2224.93],
        [-5733.6, 186.21, -2224.93, -5743.71, 186.55, -2230.95, -5735.21, 184.79, -2221.71],
        [-5733.03, 184.79, -2220.61, -5733.92, 184.79, -2221.06, -5733.47, 184.39, -2219.72],
        [-5733.92, 184.79, -2221.06, -5735.21, 184.79, -2221.71, -5733.47, 184.39, -2219.72],
        [-5733.47, 184.39, -2219.72, -5735.21, 184.79, -2221.71, -5747.05, 184.39, -2226.52],
        [-5735.21, 184.79, -2221.71, -5743.71, 186.55, -2230.95, -5747.05, 184.39, -2226.52],
        [-5747.05, 184.39, -2226.52, -5743.71, 186.55, -2230.95, -5744.6, 186.55, -2231.4],
        [-5744.6, 186.55, -2231.4, -5743.71, 186.55, -2230.95, -5742.13, 184.39, -2236.33],
        [-5743.71, 186.55, -2230.95, -5731.84, 184.79, -2230.05, -5742.13, 184.39, -2236.33],
        [-5731.84, 184.79, -2230.05, -5731.39, 184.39, -2230.94, -5742.13, 184.39, -2236.33]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-5729.12, 186.19, -2217.54, -5733.02, 188.19, -2220.61, -5733.47, 188.19, -2219.72],
        [-5733.47, 188.19, -2219.72, -5733.02, 188.19, -2220.61, -5736.55, 186.54, -2221.26],
        [-5736.55, 186.54, -2221.26, -5733.02, 188.19, -2220.61, -5735.03, 186.54, -2224.29],
        [-5735.03, 186.54, -2224.29, -5733.02, 188.19, -2220.61, -5733.6, 187.02, -2224.93],
        [-5733.6, 187.02, -2224.93, -5733.02, 188.19, -2220.61, -5732.58, 187.36, -2225.37],
        [-5733.02, 188.19, -2220.61, -5728.33, 188.19, -2229.98, -5732.58, 187.36, -2225.37],
        [-5732.58, 187.36, -2225.37, -5728.33, 188.19, -2229.98, -5732.83, 187.02, -2226.46],
        [-5732.83, 187.02, -2226.46, -5728.33, 188.19, -2229.98, -5732.86, 186.97, -2226.64],
        [-5732.86, 186.97, -2226.64, -5728.33, 188.19, -2229.98, -5733.07, 186.68, -2227.57],
        [-5733.07, 186.68, -2227.57, -5728.33, 188.19, -2229.98, -5733.42, 186.19, -2229.12],
        [-5733.42, 186.19, -2229.12, -5728.33, 188.19, -2229.98, -5731.61, 186.19, -2232.74],
        [-5731.61, 186.19, -2232.74, -5728.33, 188.19, -2229.98, -5727.88, 188.19, -2230.87],
        [-5727.88, 188.19, -2230.87, -5728.33, 188.19, -2229.98, -5724.87, 186.81, -2229.36],
        [-5724.87, 186.81, -2229.36, -5728.33, 188.19, -2229.98, -5726.01, 186.86, -2227.34],
        [-5728.33, 188.19, -2229.98, -5733.02, 188.19, -2220.61, -5726.01, 186.86, -2227.34],
        [-5733.02, 188.19, -2220.61, -5729.12, 186.19, -2217.54, -5726.01, 186.86, -2227.34],
        [-5726.01, 186.86, -2227.34, -5729.12, 186.19, -2217.54, -5724.64, 186.19, -2226.49]
      ]
    }],
    outline: [[-5731.84, -2230.05], [-5741.69, -2234.99], [-5745.71, -2226.97], [-5730.3, -2219.25], [-5725.65, -2228.63], [-5731.16, -2231.4]],
    balconies: [
      { on: [[-5745.71, -2226.97], [-5733.92, -2221.06]], s0: 0.5, s1: 12.5, floors: [178.13], depth: 1.1, rail: 'carved' },
      { on: [[-5735.21, -2221.71], [-5730.3, -2219.25]], s0: 0.5, s1: 4.75, floors: [178.13], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-5735.21, -2221.71], [-5730.3, -2219.25]], s: 2.75, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5730.71, -2223.22, 189.09]]
  },
  {
    // The stable of 1919–45 above the house at Sapünerstrasse 101 (the register gives it the house's number; ridge 191.5;
    // batch 1 of 11/1715/1031, 37 m²). No photograph shows it (Mapillary has no views here, and no web image search could
    // be run this round): dark boards over a rubble foot and a hay door are guessed after the Walser houses and barns of
    // Sapün (dark weathered logs on whitewashed rubble ground floors, small windows with shutters, dark barns on rubble
    // feet, roofs of grey slabs).
    id: 'w298621547', name: 'the stable at Sapünerstrasse 101',
    exclude: [{ x: -5722, z: -2228.7, r: 3 }],
    floor: 177.49, storey: 2.94, base: 176.44, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 180.43, colour: C.barn },
    winUpTo: 180.43,
    parts: [
      { ring: [[-5722.75, -2233.11], [-5726.01, -2227.34], [-5721.1, -2224.3], [-5718.06, -2230.22]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5718.92, 191.52, -2226.91, -5719.56, 191.52, -2227.3, -5720.8, 189.19, -2223.24],
        [-5720.8, 189.19, -2223.24, -5719.56, 191.52, -2227.3, -5727.02, 189.19, -2227.08],
        [-5719.56, 191.52, -2227.3, -5724.36, 191.52, -2230.27, -5727.02, 189.19, -2227.08],
        [-5727.02, 189.19, -2227.08, -5724.36, 191.52, -2230.27, -5724.99, 191.52, -2230.67],
        [-5724.99, 191.52, -2230.67, -5724.36, 191.52, -2230.27, -5723.01, 189.19, -2234.16],
        [-5723.01, 189.19, -2234.16, -5724.36, 191.52, -2230.27, -5717.08, 189.19, -2230.49],
        [-5724.36, 191.52, -2230.27, -5719.56, 191.52, -2227.3, -5717.08, 189.19, -2230.49],
        [-5719.56, 191.52, -2227.3, -5718.92, 191.52, -2226.91, -5717.08, 189.19, -2230.49]
      ]
    }],
    outline: [[-5722.75, -2233.11], [-5726.01, -2227.34], [-5721.1, -2224.3], [-5718.06, -2230.22]],
    doors: [
      { on: [[-5726.01, -2227.34], [-5721.1, -2224.3]], s: 2.89, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-5721.1, -2224.3], [-5718.06, -2230.22]], s: 3.33, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn on the Sapüner Wäg above Sapün by the Hautweg, in no list of the register (ridge 191.2; batch 0 of
    // 11/1716/1030, 71 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): grey weathered boards over a rubble foot and a hay door are guessed after the Walser houses and barns of
    // Sapün (dark weathered logs on whitewashed rubble ground floors, small windows with shutters, dark barns on rubble
    // feet, roofs of grey slabs).
    id: 'w298618934', name: 'the barn on the Sapüner Wäg',
    exclude: [{ x: -5536.3, z: -2136.7, r: 3 }],
    floor: 182.21, storey: 3.3, base: 181.16, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 185.51, colour: C.greyLogs },
    winUpTo: 185.51,
    parts: [
      { ring: [[-5536.1, -2142.98], [-5530.75, -2140.01], [-5536.06, -2130.45], [-5541.91, -2133.69], [-5538.81, -2139.28], [-5538.32, -2139]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5533.43, 190.69, -2142.36, -5533.8, 190.69, -2141.7, -5529.74, 189.37, -2140.31],
        [-5531.95, 189.36, -2136.32, -5529.74, 189.37, -2140.31, -5532.6, 189.6, -2136.68],
        [-5529.74, 189.37, -2140.31, -5533.8, 190.69, -2141.7, -5532.6, 189.6, -2136.68],
        [-5532.6, 189.6, -2136.68, -5533.8, 190.69, -2141.7, -5535.65, 190.69, -2138.37],
        [-5535.65, 190.69, -2138.37, -5533.8, 190.69, -2141.7, -5537.95, 189.4, -2139.65],
        [-5538.61, 189.03, -2140.02, -5537.95, 189.4, -2139.65, -5536.4, 189.03, -2144],
        [-5537.95, 189.4, -2139.65, -5533.8, 190.69, -2141.7, -5536.4, 189.03, -2144],
        [-5533.8, 190.69, -2141.7, -5533.43, 190.69, -2142.36, -5536.4, 189.03, -2144],
        [-5537.95, 190.19, -2139.65, -5539.11, 191.19, -2132.13, -5535.65, 191.19, -2138.37],
        [-5535.65, 191.19, -2138.37, -5539.11, 191.19, -2132.13, -5532.6, 190.1, -2136.68],
        [-5531.95, 189.86, -2136.32, -5532.6, 190.1, -2136.68, -5535.77, 189.86, -2129.43],
        [-5532.6, 190.1, -2136.68, -5539.11, 191.19, -2132.13, -5535.77, 189.86, -2129.43],
        [-5535.77, 189.86, -2129.43, -5539.11, 191.19, -2132.13, -5539.47, 191.19, -2131.48],
        [-5539.47, 191.19, -2131.48, -5539.11, 191.19, -2132.13, -5542.93, 189.7, -2133.39],
        [-5539.11, 191.19, -2132.13, -5537.95, 190.19, -2139.65, -5542.93, 189.7, -2133.39],
        [-5537.95, 190.19, -2139.65, -5539.1, 189.7, -2140.29, -5542.93, 189.7, -2133.39]
      ]
    }],
    steps: [
      [-5537.95, 189.4, -2139.65, -5537.95, 190.19, -2139.65, -5535.65, 190.69, -2138.37],
      [-5537.95, 190.19, -2139.65, -5535.65, 191.19, -2138.37, -5535.65, 190.69, -2138.37],
      [-5535.65, 191.19, -2138.37, -5532.6, 190.1, -2136.68, -5535.65, 190.69, -2138.37],
      [-5535.65, 190.69, -2138.37, -5532.6, 190.1, -2136.68, -5532.6, 189.6, -2136.68]
    ],
    outline: [[-5536.1, -2142.98], [-5530.75, -2140.01], [-5536.06, -2130.45], [-5541.91, -2133.69], [-5538.81, -2139.28], [-5538.32, -2139]],
    doors: [
      { on: [[-5541.91, -2133.69], [-5536.06, -2130.45]], s: 3.34, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-5536.06, -2130.45], [-5530.75, -2140.01]], s: 5.47, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  }
];
lowerHouses('sapuen', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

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
  medergen: [-6835, 462, -760, -6880, 450, -760],
  alpenrose: [-6857, 449.5, -764, -6861, 449, -777],
  hirtenhuette: [-6898, 444.5, -731, -6887, 445, -736],
  doerfji: [-5935, 168, -2205, -5960, 163, -2225],
  hautweg: [-5715, 190, -2205, -5740, 182, -2222],
  matta: [-6270, 124, -2215, -6285, 120, -2229]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
