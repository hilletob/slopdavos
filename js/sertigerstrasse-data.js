// The houses along the Sertigerstrasse and the Gaschurnaweg in the lower Sertig valley (js/sertigerstrasse.js), grouped by
// hamlet or alp, from Clavadel up the valley to Sertig Dörfli: the farmhouse and the barns of Litzi (Sertigerstrasse 16 to
// 16.2); the farmhouse, the big stable and the barns of Wyti (Wytiweg 4 to 4.2, Witialpweg 2.1, Sertigerstrasse 15.2); the
// houses and the barn of Rüti (Sertigerstrasse 17 to 19.1); the farmhouse, the barn and the stable of Büel (Sertigerstrasse
// 21 to 21.3); the houses, the farm, the barns and the shed of Gaschurna (Gaschurnaweg 1 to 6.1); the houses, the stable and
// the barns of Gspan and below the Bäbimeder (Sertigerstrasse 18 to 25, with the hunting lodge); the alp huts and barns of
// Bäbi and above it (Sertigerstrasse 27 to 33.1); the alp huts and the stable of the Witialp (Witialpweg 4 to 7) and of the
// alp above the Gaschurnawald (Gaschurnaweg 10.1 to 12); in Sertig Dörfli the houses at Sertigerstrasse 22 to 24 and the
// church (24a): the round's buildings (yd-a … yd-zu) by hand in one module, the two that OpenStreetMap draws apart from
// their stables' wings (Wytiweg 4.1, Gaschurnaweg 4.3) with them. Each its surveyed volumes, its roofs and its look. Pure
// data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register; places from swissNAMES3D. No street photograph shows any of them (Mapillary has none out here) and no
// web search could be made: every look is guessed after the valley's farms, barns and alp huts, as each house's note says.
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
    // A barn of before 1919 at Sertigerstrasse 16.2 in Litzi on the steep slope (ridge 165.7; batch 0 of 11/1750/957, 92
    // m²). No photograph shows it (Mapillary has no views here; no web search could be made this round, the search helper
    // is gone): dark boards over a rubble foot and a hay door are guessed after the barns of the lower Sertig valley (dark
    // boards over a rubble foot, a hay door).
    id: 'w328504829', name: 'the barn at Sertigerstrasse 16.2',
    exclude: [{ x: 559.2, z: 5587.1, r: 3 }],
    floor: 154.51, storey: 2.92, base: 153.46, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 157.43, colour: C.barn },
    winUpTo: 157.43,
    parts: [
      { ring: [[564.67, 5591.12], [564, 5582.35], [553.6, 5583.15], [554.28, 5591.93]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [558.69, 165.68, 5592.09, 558.65, 165.68, 5591.59, 553.82, 164.06, 5592.46],
        [558.65, 165.68, 5591.59, 557.98, 165.68, 5582.82, 553.82, 164.06, 5592.46],
        [553.82, 164.06, 5592.46, 557.98, 165.68, 5582.82, 553.07, 164.06, 5582.69],
        [553.07, 164.06, 5582.69, 557.98, 165.68, 5582.82, 557.94, 165.68, 5582.32],
        [557.94, 165.68, 5582.32, 557.98, 165.68, 5582.82, 564.46, 163.47, 5581.81],
        [564.46, 163.47, 5581.81, 557.98, 165.68, 5582.82, 565.21, 163.47, 5591.58],
        [557.98, 165.68, 5582.82, 558.65, 165.68, 5591.59, 565.21, 163.47, 5591.58],
        [558.65, 165.68, 5591.59, 558.69, 165.68, 5592.09, 565.21, 163.47, 5591.58]
      ]
    }],
    outline: [[564.67, 5591.12], [564, 5582.35], [553.6, 5583.15], [554.28, 5591.93]],
    doors: [
      { on: [[564.67, 5591.12], [564, 5582.35]], s: 4.4, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[564, 5582.35], [553.6, 5583.15]], s: 5.22, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A farmhouse of before 1919 at Sertigerstrasse 16 in Litzi (Mehrfamilienhaus in the register, two storeys) under a
    // saddle roof (ridge 164.6; batch 1 of 11/1750/957, 167 m²). No photograph shows it (Mapillary has no views here; no
    // web search could be made this round, the search helper is gone): a whitewashed stone ground floor under dark logs,
    // green shutters and a carved balcony to the valley are guessed after the farms and chalets of the lower Sertig valley
    // (whitewashed ground floors under dark logs or larch boards, shutters, timber balconies to the valley).
    id: 'w328504830', name: 'the farmhouse at Sertigerstrasse 16',
    exclude: [{ x: 565.4, z: 5573.6, r: 3 }],
    floor: 154.2, storey: 2.67, base: 153.15, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 156.87, colour: C.logs },
    parts: [
      { ring: [[572.38, 5579.56], [570.57, 5566.11], [558.4, 5567.75], [560.22, 5581.2]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [559.34, 164.63, 5574.66, 571.5, 164.63, 5573.02, 571.21, 162.35, 5565.27],
        [571.21, 162.35, 5565.27, 571.5, 164.63, 5573.02, 572.24, 164.63, 5572.92],
        [572.24, 164.63, 5572.92, 571.5, 164.63, 5573.02, 573.23, 162.35, 5580.2],
        [571.5, 164.63, 5573.02, 559.34, 164.63, 5574.66, 573.23, 162.35, 5580.2],
        [573.23, 162.35, 5580.2, 559.34, 164.63, 5574.66, 559.58, 162.35, 5582.04],
        [559.58, 162.35, 5582.04, 559.34, 164.63, 5574.66, 558.59, 164.63, 5574.76],
        [558.59, 164.63, 5574.76, 559.34, 164.63, 5574.66, 557.56, 162.35, 5567.11],
        [559.34, 164.63, 5574.66, 571.21, 162.35, 5565.27, 557.56, 162.35, 5567.11]
      ]
    }],
    outline: [[572.38, 5579.56], [570.57, 5566.11], [558.4, 5567.75], [560.22, 5581.2]],
    balconies: [
      { on: [[572.38, 5579.56], [570.57, 5566.11]], s0: 0.5, s1: 13, floors: [156.87, 159.54], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[572.38, 5579.56], [570.57, 5566.11]], s: 6.79, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[567.34, 5572.67, 165.53]]
  },
  {
    // A barn of before 1919 at Sertigerstrasse 16.1 in Litzi (ridge 162.5; batch 2 of 11/1750/957, 74 m²). No photograph
    // shows it (Mapillary has no views here; no web search could be made this round, the search helper is gone): dark
    // boards over a rubble foot and a hay door are guessed after the barns of the lower Sertig valley (dark boards over a
    // rubble foot, a hay door).
    id: 'w328504831', name: 'the barn at Sertigerstrasse 16.1',
    exclude: [{ x: 582.8, z: 5568, r: 3 }],
    floor: 151.29, storey: 3.11, base: 150.24, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 154.4, colour: C.barn },
    winUpTo: 154.4,
    parts: [
      { ring: [[578.46, 5572.61], [588.54, 5570.48], [587.06, 5563.47], [576.97, 5565.6]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [587.63, 160.66, 5562.58, 587.79, 162.48, 5566.93, 588.52, 162.48, 5566.78],
        [588.52, 162.48, 5566.78, 587.79, 162.48, 5566.93, 589.43, 161.1, 5571.06],
        [589.43, 161.1, 5571.06, 587.79, 162.48, 5566.93, 577.88, 161.1, 5573.5],
        [587.79, 162.48, 5566.93, 577.71, 162.48, 5569.07, 577.88, 161.1, 5573.5],
        [577.88, 161.1, 5573.5, 577.71, 162.48, 5569.07, 576.97, 162.48, 5569.23],
        [576.97, 162.48, 5569.23, 577.71, 162.48, 5569.07, 576.08, 160.66, 5565.02],
        [577.71, 162.48, 5569.07, 587.79, 162.48, 5566.93, 576.08, 160.66, 5565.02],
        [587.79, 162.48, 5566.93, 587.63, 160.66, 5562.58, 576.08, 160.66, 5565.02]
      ]
    }],
    outline: [[578.46, 5572.61], [588.54, 5570.48], [587.06, 5563.47], [576.97, 5565.6]],
    doors: [
      { on: [[576.97, 5565.6], [578.46, 5572.61]], s: 3.58, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[587.06, 5563.47], [576.97, 5565.6]], s: 5.16, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The big stable of 1971–80 at Wytiweg 4.1 in Wyti with its wing to the north-west, which OpenStreetMap draws apart
    // (w1530560901, the same address) (ridge 159.4; batch 2 of 11/1751/961, 348 m²). No photograph shows it (Mapillary has
    // no views here; no web search could be made this round, the search helper is gone): a concrete foot under larch
    // boards, a row of small windows and wide doors are guessed after the barns of the lower Sertig valley (dark boards
    // over a rubble foot, a hay door).
    id: 'w328504791', name: 'the stable at Wytiweg 4.1',
    exclude: [{ x: 602.8, z: 5191.9, r: 3 }],
    floor: 145.56, storey: 2.68, base: 144.51, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w1530560901'],
    timber: { from: 148.24, colour: C.larch },
    winUpTo: 148.24,
    parts: [
      { ring: [[614.38, 5197.83], [607.81, 5179.08], [594.61, 5183.99], [597.72, 5193.08], [591.48, 5195.52], [594.74, 5204.95]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [610.97, 159.44, 5199.03, 604.41, 159.44, 5180.35, 610.07, 159.15, 5199.35],
        [604.41, 159.44, 5180.35, 597.67, 156.26, 5193.1, 610.07, 159.15, 5199.35],
        [610.07, 159.15, 5199.35, 597.67, 156.26, 5193.1, 594.47, 153.98, 5204.19],
        [594.47, 153.98, 5204.19, 597.67, 156.26, 5193.1, 596.27, 155.78, 5193.65],
        [596.27, 155.78, 5193.65, 597.67, 156.26, 5193.1, 596.47, 155.98, 5192.5],
        [596.47, 155.98, 5192.5, 597.67, 156.26, 5193.1, 593.35, 156, 5183.39],
        [597.67, 156.26, 5193.1, 604.41, 159.44, 5180.35, 593.35, 156, 5183.39],
        [593.35, 156, 5183.39, 604.41, 159.44, 5180.35, 604.08, 159.44, 5179.4],
        [604.08, 159.44, 5179.4, 604.41, 159.44, 5180.35, 608.42, 157.56, 5177.79],
        [608.42, 157.56, 5177.79, 604.41, 159.44, 5180.35, 615.66, 157.56, 5198.44],
        [604.41, 159.44, 5180.35, 610.97, 159.44, 5199.03, 615.66, 157.56, 5198.44],
        [615.66, 157.56, 5198.44, 610.97, 159.44, 5199.03, 611.3, 159.44, 5199.97],
        [610.97, 159.44, 5199.03, 610.07, 159.15, 5199.35, 611.3, 159.44, 5199.97],
        [611.3, 159.44, 5199.97, 610.07, 159.15, 5199.35, 594.12, 153.63, 5206.24],
        [610.07, 159.15, 5199.35, 594.47, 153.98, 5204.19, 594.12, 153.63, 5206.24],
        [594.12, 153.63, 5206.24, 594.47, 153.98, 5204.19, 590.22, 153.96, 5194.94],
        [594.47, 153.98, 5204.19, 596.27, 155.78, 5193.65, 590.22, 153.96, 5194.94],
        [596.27, 155.78, 5193.65, 596.47, 155.98, 5192.5, 590.22, 153.96, 5194.94]
      ]
    }],
    outline: [[614.38, 5197.83], [607.81, 5179.08], [594.61, 5183.99], [597.72, 5193.08], [591.48, 5195.52], [594.74, 5204.95]],
    doors: [
      { on: [[591.48, 5195.52], [594.74, 5204.95]], s: 2.49, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true },
      { on: [[591.48, 5195.52], [594.74, 5204.95]], s: 7.48, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // A farmhouse of before 1919 at Wytiweg 4 in Wyti (two storeys in the register) with a flat-roofed annex on its east
    // (ridge 156.5; batches 1 of 11/1751/960, 1 of 11/1751/961, 180 m²). No photograph shows it (Mapillary has no views
    // here; no web search could be made this round, the search helper is gone): a whitewashed stone ground floor under
    // dark logs, brown shutters and a carved balcony to the valley are guessed after the farms and chalets of the lower
    // Sertig valley (whitewashed ground floors under dark logs or larch boards, shutters, timber balconies to the valley).
    id: 'w328504790', name: 'the farmhouse at Wytiweg 4',
    exclude: [{ x: 609.6, z: 5212.6, r: 3 }, { x: 616.1, z: 5209.3, r: 3 }],
    floor: 144.56, storey: 2.65, base: 143.51, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 147.21, colour: C.logs },
    parts: [
      { ring: [[618.21, 5212.5], [613.17, 5214.85], [614.43, 5217.19], [611.86, 5218.47], [611.38, 5217.2], [605.54, 5220.1], [603.5, 5215.99], [600.69, 5208.45], [604.05, 5206.78], [605.79, 5209.22], [614.05, 5205.11]], roof: 0 },
      { ring: [[614.05, 5205.11], [617.01, 5203.36], [621.25, 5211.17], [613.47, 5215.39], [613.23, 5214.95], [614.96, 5214.01], [618.21, 5212.5]], top: 155.2 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [614.46, 153.76, 5203.79, 616.49, 156.47, 5209.45, 617.39, 156.47, 5209.01],
        [617.39, 156.47, 5209.01, 616.49, 156.47, 5209.45, 619.61, 154.42, 5212.96],
        [619.61, 154.42, 5212.96, 616.49, 156.47, 5209.45, 614.57, 154.49, 5215.3],
        [616.49, 156.47, 5209.45, 603.47, 156.47, 5215.94, 614.57, 154.49, 5215.3],
        [611.32, 153.3, 5219.85, 615.77, 153.3, 5217.64, 610.83, 153.91, 5218.59],
        [615.77, 153.3, 5217.64, 614.86, 154.23, 5215.8, 610.83, 153.91, 5218.59],
        [614.86, 154.23, 5215.8, 614.57, 154.49, 5215.3, 610.83, 153.91, 5218.59],
        [614.57, 154.49, 5215.3, 603.47, 156.47, 5215.94, 610.83, 153.91, 5218.59],
        [610.83, 153.91, 5218.59, 603.47, 156.47, 5215.94, 605.09, 153.91, 5221.45],
        [605.09, 153.91, 5221.45, 603.47, 156.47, 5215.94, 602.57, 156.47, 5216.38],
        [602.57, 156.47, 5216.38, 603.47, 156.47, 5215.94, 599.44, 152.42, 5207.96],
        [604.37, 152.42, 5205.5, 599.44, 152.42, 5207.96, 606.11, 153.76, 5207.94],
        [599.44, 152.42, 5207.96, 603.47, 156.47, 5215.94, 606.11, 153.76, 5207.94],
        [603.47, 156.47, 5215.94, 616.49, 156.47, 5209.45, 606.11, 153.76, 5207.94],
        [616.49, 156.47, 5209.45, 614.46, 153.76, 5203.79, 606.11, 153.76, 5207.94]
      ]
    }],
    outline: [[614.05, 5205.11], [605.79, 5209.22], [604.05, 5206.78], [600.69, 5208.45], [603.5, 5215.99], [605.54, 5220.1], [611.38, 5217.2], [611.86, 5218.47], [614.43, 5217.19], [613.46, 5215.39], [621.25, 5211.17], [617.01, 5203.36]],
    balconies: [
      { on: [[600.69, 5208.45], [603.5, 5215.99]], s0: 0.5, s1: 7.5, floors: [147.21, 149.86], depth: 1.1, rail: 'carved' },
      { on: [[600.69, 5208.45], [603.5, 5215.99]], s0: 4.75, s1: 7.5, floors: [152.51], depth: 1.1, rail: 'carved' },
      { on: [[603.5, 5215.99], [605.54, 5220.1]], s0: 0.5, s1: 4, floors: [147.21, 149.86], depth: 1.1, rail: 'carved' },
      { on: [[603.5, 5215.99], [605.54, 5220.1]], s0: 0.5, s1: 3.25, floors: [152.51], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[603.5, 5215.99], [605.54, 5220.1]], s: 2.29, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[611.8, 5210.78, 157.37]]
  },
  {
    // A barn of before 1919 at Witialpweg 2.1 above Wyti (ridge 186.9; batch 0 of 11/1751/963, 53 m²). No photograph shows
    // it (Mapillary has no views here; no web search could be made this round, the search helper is gone): dark boards
    // over a rubble foot and a hay door are guessed after the barns of the lower Sertig valley (dark boards over a rubble
    // foot, a hay door).
    id: 'w328504818', name: 'the barn at Witialpweg 2.1',
    exclude: [{ x: 623.2, z: 4940.2, r: 3 }],
    floor: 178.58, storey: 3.09, base: 177.53, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 181.67, colour: C.barn },
    winUpTo: 181.67,
    parts: [
      { ring: [[621.2, 4945.02], [627.52, 4943.03], [625.12, 4935.41], [618.79, 4937.4]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [620.54, 184.74, 4946.28, 619.79, 186.9, 4940.56, 618.84, 186.9, 4940.86],
        [618.84, 186.9, 4940.86, 619.79, 186.9, 4940.56, 617.54, 184.81, 4936.75],
        [619.79, 186.9, 4940.56, 626.12, 186.9, 4938.57, 617.54, 184.81, 4936.75],
        [617.54, 184.81, 4936.75, 626.12, 186.9, 4938.57, 625.78, 184.81, 4934.16],
        [625.78, 184.81, 4934.16, 626.12, 186.9, 4938.57, 627.07, 186.91, 4938.27],
        [627.07, 186.91, 4938.27, 626.12, 186.9, 4938.57, 628.78, 184.74, 4943.68],
        [626.12, 186.9, 4938.57, 619.79, 186.9, 4940.56, 628.78, 184.74, 4943.68],
        [619.79, 186.9, 4940.56, 620.54, 184.74, 4946.28, 628.78, 184.74, 4943.68]
      ]
    }],
    outline: [[621.2, 4945.02], [627.52, 4943.03], [625.12, 4935.41], [618.79, 4937.4]],
    doors: [
      { on: [[625.12, 4935.41], [618.79, 4937.4]], s: 3.32, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[618.79, 4937.4], [621.2, 4945.02]], s: 4, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A small barn of before 1919 at Sertigerstrasse 15.2 below Wyti (ridge 154.4; batch 0 of 11/1751/960, 43 m²). No
    // photograph shows it (Mapillary has no views here; no web search could be made this round, the search helper is
    // gone): dark boards over a rubble foot and a hay door are guessed after the barns of the lower Sertig valley (dark
    // boards over a rubble foot, a hay door).
    id: 'w328504786', name: 'the barn at Sertigerstrasse 15.2',
    exclude: [{ x: 668, z: 5312.7, r: 3 }],
    floor: 145.5, storey: 2.65, base: 144.45, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 148.15, colour: C.barn },
    winUpTo: 148.15,
    parts: [
      { ring: [[672.36, 5314.43], [666.89, 5317.3], [663.64, 5311.08], [669.11, 5308.21]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [664.37, 154.37, 5314.09, 665.04, 154.37, 5313.75, 662.63, 152.82, 5310.76],
        [662.63, 152.82, 5310.76, 665.04, 154.37, 5313.75, 669.43, 152.82, 5307.2],
        [665.04, 154.37, 5313.75, 670.51, 154.37, 5310.89, 669.43, 152.82, 5307.2],
        [670.51, 154.37, 5310.89, 671.17, 154.37, 5310.54, 669.43, 152.82, 5307.2],
        [671.17, 154.37, 5310.54, 670.51, 154.37, 5310.89, 673.38, 153.41, 5314.75],
        [670.51, 154.37, 5310.89, 665.04, 154.37, 5313.75, 673.38, 153.41, 5314.75],
        [673.38, 153.41, 5314.75, 665.04, 154.37, 5313.75, 666.58, 153.41, 5318.31],
        [666.58, 153.41, 5318.31, 665.04, 154.37, 5313.75, 664.37, 154.37, 5314.09]
      ]
    }],
    outline: [[672.36, 5314.43], [666.89, 5317.3], [663.64, 5311.08], [669.11, 5308.21]],
    doors: [
      { on: [[663.64, 5311.08], [666.89, 5317.3]], s: 3.51, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of before 1919 at Wytiweg 4.2 above Wyti (ridge 180.4; batch 0 of 11/1751/961, 69 m²). No photograph shows it
    // (Mapillary has no views here; no web search could be made this round, the search helper is gone): dark boards over a
    // rubble foot and a hay door are guessed after the barns of the lower Sertig valley (dark boards over a rubble foot, a
    // hay door).
    id: 'w328504792', name: 'the barn at Wytiweg 4.2',
    exclude: [{ x: 679.3, z: 5161.3, r: 3 }],
    floor: 170.19, storey: 2.7, base: 169.14, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 172.89, colour: C.barn },
    winUpTo: 172.89,
    parts: [
      { ring: [[678.13, 5167.31], [684.41, 5164.56], [680.38, 5155.35], [674.1, 5158.1]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [682.52, 180.42, 5160.23, 676.23, 180.42, 5162.97, 677.74, 178.42, 5168.29],
        [677.74, 178.42, 5168.29, 676.23, 180.42, 5162.97, 675.55, 180.42, 5163.28],
        [675.55, 180.42, 5163.28, 676.23, 180.42, 5162.97, 673.11, 178.42, 5157.72],
        [676.23, 180.42, 5162.97, 682.52, 180.42, 5160.23, 673.11, 178.42, 5157.72],
        [673.11, 178.42, 5157.72, 682.52, 180.42, 5160.23, 680.77, 178.42, 5154.37],
        [680.77, 178.42, 5154.37, 682.52, 180.42, 5160.23, 683.2, 180.42, 5159.93],
        [683.2, 180.42, 5159.93, 682.52, 180.42, 5160.23, 685.4, 178.42, 5164.95],
        [682.52, 180.42, 5160.23, 677.74, 178.42, 5168.29, 685.4, 178.42, 5164.95]
      ]
    }],
    outline: [[678.13, 5167.31], [684.41, 5164.56], [680.38, 5155.35], [674.1, 5158.1]],
    doors: [
      { on: [[674.1, 5158.1], [678.13, 5167.31]], s: 5.03, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[684.41, 5164.56], [680.38, 5155.35]], s: 5.03, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of 1996–2000 at Sertigerstrasse 17 in Rüti (three storeys in the register) under a saddle roof, standing
    // high over the slope on its valley side (ridge 151.8; batch 1 of 11/1751/958, 100 m²). No photograph shows it
    // (Mapillary has no views here; no web search could be made this round, the search helper is gone): white render under
    // a storey of fresh larch boards, dark frames and timber balconies to the valley are guessed after the farms and
    // chalets of the lower Sertig valley (whitewashed ground floors under dark logs or larch boards, shutters, timber
    // balconies to the valley).
    id: 'w328504783', name: 'the house at Sertigerstrasse 17',
    exclude: [{ x: 692.2, z: 5467, r: 3 }],
    floor: 138.41, storey: 2.75, base: 137.36, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 146.66, colour: C.freshLarch },
    parts: [
      { ring: [[694, 5472.35], [693.71, 5470.38], [697.58, 5469.87], [696.4, 5460.93], [686.7, 5462.2], [688.13, 5473.12]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [685.86, 149.5, 5461.55, 687.42, 151.82, 5467.7, 697.05, 149.5, 5460.08],
        [687.42, 151.82, 5467.7, 697.13, 151.83, 5466.43, 697.05, 149.5, 5460.08],
        [697.05, 149.5, 5460.08, 697.13, 151.83, 5466.43, 697.87, 151.83, 5466.33],
        [697.87, 151.83, 5466.33, 697.13, 151.83, 5466.43, 698.42, 150.25, 5470.52],
        [698.42, 150.25, 5470.52, 697.13, 151.83, 5466.43, 694.56, 150.25, 5471.02],
        [697.13, 151.83, 5466.43, 687.42, 151.82, 5467.7, 694.56, 150.25, 5471.02],
        [694.85, 149.5, 5472.99, 694.56, 150.25, 5471.02, 687.49, 149.5, 5473.96],
        [694.56, 150.25, 5471.02, 687.42, 151.82, 5467.7, 687.49, 149.5, 5473.96],
        [687.49, 149.5, 5473.96, 687.42, 151.82, 5467.7, 686.68, 151.82, 5467.8],
        [687.42, 151.82, 5467.7, 685.86, 149.5, 5461.55, 686.68, 151.82, 5467.8]
      ]
    }],
    outline: [[694, 5472.35], [693.71, 5470.38], [697.58, 5469.87], [696.4, 5460.93], [686.7, 5462.2], [688.13, 5473.12]],
    balconies: [
      { on: [[686.7, 5462.2], [688.13, 5473.12]], s0: 0.5, s1: 10.5, floors: [141.16, 143.91, 146.66], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[686.7, 5462.2], [688.13, 5473.12]], s: 5.51, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[693.84, 5465.95, 152.73]]
  },
  {
    // A small house of 1961–70 at Sertigerstrasse 19 in Rüti (one storey and its attic in the register) (ridge 164.4;
    // batch 2 of 11/1751/958, 52 m²). No photograph shows it (Mapillary has no views here; no web search could be made
    // this round, the search helper is gone): cream render under larch boards, brown shutters and a timber balcony to the
    // valley are guessed after the farms and chalets of the lower Sertig valley (whitewashed ground floors under dark logs
    // or larch boards, shutters, timber balconies to the valley).
    id: 'w328504784', name: 'the house at Sertigerstrasse 19',
    exclude: [{ x: 726.1, z: 5462.2, r: 3 }],
    floor: 157.05, storey: 2.65, base: 156, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 159.7, colour: C.larch },
    parts: [
      { ring: [[727.49, 5462.05], [730.33, 5459.96], [727.93, 5456.7], [721.56, 5461.41], [726, 5467.66], [728.27, 5465.99], [729.22, 5467.44], [730.68, 5466.37]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [728.08, 164.41, 5462.85, 724.47, 164.41, 5465.51, 728.09, 164.4, 5462.86],
        [725.78, 163.01, 5469.07, 724.48, 164.41, 5465.52, 723.67, 164.41, 5466.11],
        [723.67, 164.41, 5466.11, 724.47, 164.41, 5465.51, 720.17, 162.35, 5461.19],
        [724.47, 164.41, 5465.51, 728.08, 164.41, 5462.85, 720.17, 162.35, 5461.19],
        [720.17, 162.35, 5461.19, 728.08, 164.41, 5462.85, 728.14, 162.35, 5455.31],
        [728.14, 162.35, 5455.31, 728.08, 164.41, 5462.85, 731.72, 164.41, 5460.16],
        [731.72, 164.41, 5460.16, 728.08, 164.41, 5462.85, 728.9, 164.4, 5462.27],
        [728.9, 164.4, 5462.27, 728.09, 164.4, 5462.86, 732.08, 162.35, 5466.58],
        [728.96, 162.35, 5468.87, 732.08, 162.35, 5466.58, 728.01, 163.01, 5467.42],
        [732.08, 162.35, 5466.58, 728.09, 164.4, 5462.86, 728.01, 163.01, 5467.42],
        [728.09, 164.4, 5462.86, 724.48, 164.41, 5465.52, 728.01, 163.01, 5467.42],
        [724.48, 164.41, 5465.52, 725.78, 163.01, 5469.07, 728.01, 163.01, 5467.42],
        [728.09, 164.4, 5462.86, 724.47, 164.41, 5465.51, 724.48, 164.41, 5465.52],
        [731.73, 164.41, 5460.17, 731.72, 164.41, 5460.16, 728.9, 164.4, 5462.27]
      ]
    }],
    outline: [[727.49, 5462.05], [730.33, 5459.96], [727.93, 5456.7], [721.56, 5461.41], [726, 5467.66], [728.27, 5465.99], [729.22, 5467.44], [730.68, 5466.37]],
    balconies: [
      { on: [[721.56, 5461.41], [726, 5467.66]], s0: 0.5, s1: 7, floors: [159.7], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[721.56, 5461.41], [726, 5467.66]], s: 3.83, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[727.02, 5464.76, 165.31]]
  },
  {
    // A small barn of before 1919 at Sertigerstrasse 19.1 in Rüti (ridge 162.6; batch 0 of 11/1751/958, 35 m²). No
    // photograph shows it (Mapillary has no views here; no web search could be made this round, the search helper is
    // gone): dark boards over a rubble foot and a hay door are guessed after the barns of the lower Sertig valley (dark
    // boards over a rubble foot, a hay door).
    id: 'w328504785', name: 'the barn at Sertigerstrasse 19.1',
    exclude: [{ x: 728.4, z: 5484.9, r: 3 }],
    floor: 153.73, storey: 2.65, base: 152.68, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 156.38, colour: C.barn },
    winUpTo: 156.38,
    parts: [
      { ring: [[727.98, 5489.15], [732.44, 5486.25], [728.84, 5480.72], [724.38, 5483.62]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [726.07, 162.56, 5486.21, 730.53, 162.56, 5483.3, 729.14, 161.31, 5479.33],
        [729.14, 161.31, 5479.33, 730.53, 162.56, 5483.3, 731.37, 162.56, 5482.76],
        [731.37, 162.56, 5482.76, 730.53, 162.56, 5483.3, 733.83, 161.31, 5486.54],
        [730.53, 162.56, 5483.3, 726.07, 162.56, 5486.21, 733.83, 161.31, 5486.54],
        [733.83, 161.31, 5486.54, 726.07, 162.56, 5486.21, 727.69, 161.31, 5490.54],
        [727.69, 161.31, 5490.54, 726.07, 162.56, 5486.21, 725.23, 162.56, 5486.75],
        [725.23, 162.56, 5486.75, 726.07, 162.56, 5486.21, 723, 161.31, 5483.33],
        [726.07, 162.56, 5486.21, 729.14, 161.31, 5479.33, 723, 161.31, 5483.33]
      ]
    }],
    outline: [[727.98, 5489.15], [732.44, 5486.25], [728.84, 5480.72], [724.38, 5483.62]],
    doors: [
      { on: [[724.38, 5483.62], [727.98, 5489.15]], s: 3.3, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[732.44, 5486.25], [728.84, 5480.72]], s: 3.3, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A farmhouse of before 1919 at Sertigerstrasse 21 in Büel (two storeys in the register) under a saddle roof (ridge
    // 167.4; batch 0 of 11/1751/956, 127 m²). No photograph shows it (Mapillary has no views here; no web search could be
    // made this round, the search helper is gone): a whitewashed stone ground floor under dark logs, green shutters and a
    // carved balcony to the valley are guessed after the farms and chalets of the lower Sertig valley (whitewashed ground
    // floors under dark logs or larch boards, shutters, timber balconies to the valley).
    id: 'w328504777', name: 'the farmhouse at Sertigerstrasse 21',
    exclude: [{ x: 739.6, z: 5672, r: 3 }],
    floor: 155.99, storey: 2.98, base: 154.94, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 158.97, colour: C.logs },
    parts: [
      { ring: [[734.68, 5678.35], [746.95, 5675.34], [745.37, 5665.71], [732.36, 5668.88]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [745.98, 164.99, 5664.79, 746.14, 167.39, 5670.43, 746.87, 167.39, 5670.25],
        [746.87, 167.39, 5670.25, 746.14, 167.39, 5670.43, 747.8, 164.96, 5675.9],
        [746.14, 167.39, 5670.43, 733.5, 167.39, 5673.53, 747.8, 164.96, 5675.9],
        [747.8, 164.96, 5675.9, 733.5, 167.39, 5673.53, 734.13, 164.96, 5679.25],
        [734.13, 164.96, 5679.25, 733.5, 167.39, 5673.53, 732.77, 167.39, 5673.71],
        [732.77, 167.39, 5673.71, 733.5, 167.39, 5673.53, 731.45, 164.98, 5668.33],
        [733.5, 167.39, 5673.53, 746.14, 167.39, 5670.43, 731.45, 164.98, 5668.33],
        [746.14, 167.39, 5670.43, 745.98, 164.99, 5664.79, 731.45, 164.98, 5668.33]
      ]
    }],
    outline: [[734.68, 5678.35], [746.95, 5675.34], [745.37, 5665.71], [732.36, 5668.88]],
    balconies: [
      { on: [[732.36, 5668.88], [734.68, 5678.35]], s0: 0.5, s1: 9.25, floors: [158.97, 161.95], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[732.36, 5668.88], [734.68, 5678.35]], s: 4.88, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[741.72, 5670.59, 168.29]]
  },
  {
    // The big barn of before 1919 at Sertigerstrasse 21.3 in Büel (ridge 171.7; batch 1 of 11/1751/956, 182 m²). No
    // photograph shows it (Mapillary has no views here; no web search could be made this round, the search helper is
    // gone): dark boards over a rubble foot and a hay door are guessed after the barns of the lower Sertig valley (dark
    // boards over a rubble foot, a hay door).
    id: 'w328504778', name: 'the barn at Sertigerstrasse 21.3',
    exclude: [{ x: 751.8, z: 5682.5, r: 3 }],
    floor: 157.83, storey: 3.3, base: 156.78, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 161.13, colour: C.barn },
    winUpTo: 161.13,
    parts: [
      { ring: [[747.36, 5690.98], [743.84, 5677.82], [757.33, 5674.02], [759.49, 5682.11], [757.67, 5682.54], [759.18, 5687.7]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [753.34, 171.65, 5689.32, 749.82, 171.65, 5676.14, 742.92, 169.14, 5677.3],
        [742.92, 169.14, 5677.3, 749.82, 171.65, 5676.14, 749.62, 171.65, 5675.41],
        [749.62, 171.65, 5675.41, 749.82, 171.65, 5676.14, 757.86, 167.89, 5673.09],
        [760.41, 167.89, 5682.66, 757.86, 167.89, 5673.09, 758.61, 168.7, 5683.09],
        [757.86, 167.89, 5673.09, 749.82, 171.65, 5676.14, 758.61, 168.7, 5683.09],
        [749.82, 171.65, 5676.14, 753.34, 171.65, 5689.32, 758.61, 168.7, 5683.09],
        [758.61, 168.7, 5683.09, 753.34, 171.65, 5689.32, 760.12, 168.64, 5688.22],
        [760.12, 168.64, 5688.22, 753.34, 171.65, 5689.32, 753.54, 171.65, 5690.04],
        [753.54, 171.65, 5690.04, 753.34, 171.65, 5689.32, 746.83, 169.14, 5691.9],
        [753.34, 171.65, 5689.32, 742.92, 169.14, 5677.3, 746.83, 169.14, 5691.9]
      ]
    }],
    outline: [[747.36, 5690.98], [743.84, 5677.82], [757.33, 5674.02], [759.49, 5682.11], [757.67, 5682.54], [759.18, 5687.7]],
    doors: [
      { on: [[747.36, 5690.98], [759.18, 5687.7]], s: 6.13, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[757.33, 5674.02], [743.84, 5677.82]], s: 7.01, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable of 1996–2000 at Sertigerstrasse 21.1 in Büel under a shallow roof (ridge 163.8; batch 0 of 11/1752/955, 119
    // m²). No photograph shows it (Mapillary has no views here; no web search could be made this round, the search helper
    // is gone): a concrete foot under larch boards, a row of small windows and a wide door are guessed after the barns of
    // the lower Sertig valley (dark boards over a rubble foot, a hay door).
    id: 'w328504779', name: 'the stable at Sertigerstrasse 21.1',
    exclude: [{ x: 780.2, z: 5746.8, r: 3 }],
    floor: 154.77, storey: 2.65, base: 153.72, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 157.42, colour: C.larch },
    winUpTo: 157.42,
    parts: [
      { ring: [[780.07, 5755.42], [787.06, 5752.02], [780.37, 5738.28], [773.39, 5741.68]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [783.62, 163.81, 5754.81, 783.18, 163.81, 5753.91, 779.61, 162.61, 5756.76],
        [783.18, 163.81, 5753.91, 776.5, 163.81, 5740.16, 779.61, 162.61, 5756.76],
        [779.61, 162.61, 5756.76, 776.5, 163.81, 5740.16, 772.05, 162.61, 5741.22],
        [772.05, 162.61, 5741.22, 776.5, 163.81, 5740.16, 776.06, 163.81, 5739.26],
        [776.06, 163.81, 5739.26, 776.5, 163.81, 5740.16, 780.83, 162.61, 5736.94],
        [780.83, 162.61, 5736.94, 776.5, 163.81, 5740.16, 788.39, 162.61, 5752.49],
        [776.5, 163.81, 5740.16, 783.18, 163.81, 5753.91, 788.39, 162.61, 5752.49],
        [783.18, 163.81, 5753.91, 783.62, 163.81, 5754.81, 788.39, 162.61, 5752.49]
      ]
    }],
    outline: [[780.07, 5755.42], [787.06, 5752.02], [780.37, 5738.28], [773.39, 5741.68]],
    doors: [
      { on: [[773.39, 5741.68], [780.07, 5755.42]], s: 7.64, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // A long, low shed of 2006–10 at Gaschurnaweg 1.1 in Gaschurna under a roof of one gentle pitch (ridge 247.4; batch 0
    // of 11/1753/955, 100 m²). No photograph shows it (Mapillary has no views here; no web search could be made this
    // round, the search helper is gone): a concrete foot under larch boards and wide doors are guessed.
    id: 'w328499972', name: 'the shed at Gaschurnaweg 1.1',
    exclude: [{ x: 942.4, z: 5821.7, r: 3 }],
    floor: 240.75, storey: 2.66, base: 239.7, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 243.41, colour: C.larch },
    winUpTo: 243.41,
    parts: [
      { ring: [[931.71, 5820.18], [932.09, 5824.93], [952.94, 5823.27], [952.56, 5818.52]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [931.71, 246.44, 5820.18, 932.09, 247.36, 5824.93, 952.56, 246.44, 5818.52],
        [952.56, 246.44, 5818.52, 932.09, 247.36, 5824.93, 952.94, 247.36, 5823.27]
      ]
    }],
    outline: [[931.71, 5820.18], [932.09, 5824.93], [952.94, 5823.27], [952.56, 5818.52]],
    doors: [
      { on: [[952.94, 5823.27], [952.56, 5818.52]], s: 1.19, w: 1.78, colour: [0.2, 0.11, 0.055], garage: true },
      { on: [[952.94, 5823.27], [952.56, 5818.52]], s: 3.57, w: 1.78, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // A house of 1986–90 at Gaschurnaweg 3 in Gaschurna (two storeys in the register) under a saddle roof (ridge 252.9;
    // batch 1 of 11/1753/956, 205 m²). No photograph shows it (Mapillary has no views here; no web search could be made
    // this round, the search helper is gone): white render under a storey of larch boards, green shutters and timber
    // balconies to the valley are guessed after the farms and chalets of the lower Sertig valley (whitewashed ground
    // floors under dark logs or larch boards, shutters, timber balconies to the valley).
    id: 'w328504776', name: 'the house at Gaschurnaweg 3',
    exclude: [{ x: 942.5, z: 5726.3, r: 3 }],
    floor: 240.95, storey: 2.65, base: 239.9, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 246.25, colour: C.larch },
    parts: [
      { ring: [[945.28, 5721.25], [942.38, 5716.94], [932.78, 5721.54], [939.26, 5735.8], [952.04, 5729.68], [947.5, 5720.19]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [935.95, 252.87, 5730.93, 936.85, 252.87, 5730.5, 931.46, 248.44, 5721.06],
        [942.72, 248.45, 5715.67, 931.46, 248.44, 5721.06, 945.63, 250.54, 5719.98],
        [931.46, 248.44, 5721.06, 936.85, 252.87, 5730.5, 945.63, 250.54, 5719.98],
        [936.85, 252.87, 5730.5, 949.53, 252.87, 5724.43, 945.63, 250.54, 5719.98],
        [945.63, 250.54, 5719.98, 949.53, 252.87, 5724.43, 947.97, 250.54, 5718.86],
        [947.97, 250.54, 5718.86, 949.53, 252.87, 5724.43, 950.43, 252.87, 5723.99],
        [950.43, 252.87, 5723.99, 949.53, 252.87, 5724.43, 953.38, 250.51, 5730.15],
        [949.53, 252.87, 5724.43, 936.85, 252.87, 5730.5, 953.38, 250.51, 5730.15],
        [953.38, 250.51, 5730.15, 936.85, 252.87, 5730.5, 938.78, 250.51, 5737.14],
        [936.85, 252.87, 5730.5, 935.95, 252.87, 5730.93, 938.78, 250.51, 5737.14]
      ]
    }],
    outline: [[945.28, 5721.25], [942.38, 5716.94], [932.78, 5721.54], [939.26, 5735.8], [952.04, 5729.68], [947.5, 5720.19]],
    balconies: [
      { on: [[932.78, 5721.54], [939.26, 5735.8]], s0: 0.5, s1: 15, floors: [243.6, 246.25], depth: 1.3, rail: 'timber' },
      { on: [[932.78, 5721.54], [939.26, 5735.8]], s0: 6.25, s1: 14, floors: [248.9], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[952.04, 5729.68], [947.5, 5720.19]], s: 5.26, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[941.41, 5729.31, 253.77]]
  },
  {
    // A house of 1981–85 at Gaschurnaweg 1 in Gaschurna (two storeys in the register) under a saddle roof (ridge 252.7;
    // batch 3 of 11/1753/955, 111 m²). No photograph shows it (Mapillary has no views here; no web search could be made
    // this round, the search helper is gone): cream render under a storey of larch boards, brown shutters and timber
    // balconies to the valley are guessed after the farms and chalets of the lower Sertig valley (whitewashed ground
    // floors under dark logs or larch boards, shutters, timber balconies to the valley).
    id: 'w328499973', name: 'the house at Gaschurnaweg 1',
    exclude: [{ x: 949.8, z: 5799.5, r: 3 }],
    floor: 241.52, storey: 2.85, base: 240.47, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 247.22, colour: C.larch },
    parts: [
      { ring: [[947.58, 5807.12], [956.34, 5803.19], [951.28, 5791.93], [946.97, 5793.86], [947.64, 5795.3], [943.18, 5797.31]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [951.79, 250.09, 5790.61, 954.04, 252.66, 5798.06, 954.95, 252.66, 5797.65],
        [954.95, 252.66, 5797.65, 954.04, 252.66, 5798.06, 957.66, 250.53, 5803.69],
        [954.04, 252.66, 5798.06, 945.28, 252.66, 5801.99, 957.66, 250.53, 5803.69],
        [957.66, 250.53, 5803.69, 945.28, 252.66, 5801.99, 947.08, 250.53, 5808.44],
        [947.08, 250.53, 5808.44, 945.28, 252.66, 5801.99, 944.37, 252.66, 5802.4],
        [944.37, 252.66, 5802.4, 945.28, 252.66, 5801.99, 941.86, 250.62, 5796.81],
        [941.86, 250.62, 5796.81, 945.28, 252.66, 5801.99, 946.31, 250.62, 5794.81],
        [945.28, 252.66, 5801.99, 954.04, 252.66, 5798.06, 946.31, 250.62, 5794.81],
        [954.04, 252.66, 5798.06, 951.79, 250.09, 5790.61, 946.31, 250.62, 5794.81],
        [946.31, 250.62, 5794.81, 951.79, 250.09, 5790.61, 945.64, 250.09, 5793.37]
      ]
    }],
    outline: [[947.58, 5807.12], [956.34, 5803.19], [951.28, 5791.93], [946.97, 5793.86], [947.64, 5795.3], [943.18, 5797.31]],
    balconies: [
      { on: [[951.28, 5791.93], [946.97, 5793.86]], s0: 0.5, s1: 4, floors: [244.37, 247.22], depth: 1.3, rail: 'timber' },
      { on: [[947.64, 5795.3], [943.18, 5797.31]], s0: 0.5, s1: 4.25, floors: [244.37, 247.22], depth: 1.3, rail: 'timber' },
      { on: [[943.18, 5797.31], [947.58, 5807.12]], s0: 0.5, s1: 10.25, floors: [244.37, 247.22], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[956.34, 5803.19], [951.28, 5791.93]], s: 6.17, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[950.88, 5798.49, 253.56]]
  },
  {
    // A barn of before 1919 at Gaschurnaweg 2.1 in Gaschurna (ridge 248.2; batch 0 of 11/1753/954, 62 m²). No photograph
    // shows it (Mapillary has no views here; no web search could be made this round, the search helper is gone): dark
    // boards over a rubble foot and a hay door are guessed after the barns of the lower Sertig valley (dark boards over a
    // rubble foot, a hay door).
    id: 'w328499970', name: 'the barn at Gaschurnaweg 2.1',
    exclude: [{ x: 962.8, z: 5897.1, r: 3 }],
    floor: 237.97, storey: 2.67, base: 236.92, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 240.64, colour: C.barn },
    winUpTo: 240.64,
    parts: [
      { ring: [[963.47, 5902.97], [968.36, 5899.11], [962.17, 5891.27], [957.28, 5895.13]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [963.39, 246.14, 5903.67, 960.37, 248.21, 5899.04, 959.97, 248.21, 5899.35],
        [959.97, 248.21, 5899.35, 960.37, 248.21, 5899.04, 956.58, 246.22, 5895.04],
        [956.58, 246.22, 5895.04, 960.37, 248.21, 5899.04, 962.26, 246.22, 5890.56],
        [960.37, 248.21, 5899.04, 965.26, 248.21, 5895.18, 962.26, 246.22, 5890.56],
        [962.26, 246.22, 5890.56, 965.26, 248.21, 5895.18, 965.65, 248.21, 5894.87],
        [965.65, 248.21, 5894.87, 965.26, 248.21, 5895.18, 969.06, 246.14, 5899.19],
        [965.26, 248.21, 5895.18, 960.37, 248.21, 5899.04, 969.06, 246.14, 5899.19],
        [960.37, 248.21, 5899.04, 963.39, 246.14, 5903.67, 969.06, 246.14, 5899.19]
      ]
    }],
    outline: [[963.47, 5902.97], [968.36, 5899.11], [962.17, 5891.27], [957.28, 5895.13]],
    doors: [
      { on: [[957.28, 5895.13], [963.47, 5902.97]], s: 4.99, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The farm buildings of 1991–95 at Gaschurnaweg 4.3 in Gaschurna: the long stable down the slope and the higher barn
    // and its wing above it, the wing OpenStreetMap's w1530560914 (the same address); its w1530560912 lies under the barn,
    // the survey has nothing of its own there (ridge 259.4; batches 4 and 2 and 1 of 11/1753/955, 595 m²). No photograph
    // shows it (Mapillary has no views here; no web search could be made this round, the search helper is gone): a
    // concrete foot under larch boards, a row of small windows and wide doors are guessed after the barns of the lower
    // Sertig valley (dark boards over a rubble foot, a hay door).
    id: 'w328499971', name: 'the farm at Gaschurnaweg 4.3',
    exclude: [{ x: 973.1, z: 5818.2, r: 3 }, { x: 978.1, z: 5804.8, r: 3 }, { x: 983, z: 5802.9, r: 3 }],
    floor: 242.07, storey: 3.01, base: 241.02, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w1530560914', 'w1530560912'],
    timber: { from: 245.08, colour: C.larch },
    winUpTo: 245.08,
    parts: [
      { ring: [[971.9, 5802.49], [961.92, 5806.29], [965.03, 5813.91], [961.4, 5815.39], [964.96, 5824.11], [964.12, 5824.45], [968.41, 5834.97], [985, 5827.57], [977.81, 5809.96]], roof: 0 },
      { ring: [[984.25, 5807.51], [975.13, 5810.98], [971.81, 5802.26], [980.92, 5798.78]], roof: 1 },
      { ring: [[980.92, 5798.78], [987.35, 5796.33], [990.68, 5805.06], [988.05, 5806.07]], roof: 2 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [971.81, 249.88, 5802.25, 966.82, 251.27, 5804.42, 971.9, 249.88, 5802.49],
        [971.9, 249.88, 5802.49, 966.82, 251.27, 5804.42, 975.13, 249.93, 5810.98],
        [966.82, 251.27, 5804.42, 977.62, 251.27, 5830.87, 975.13, 249.93, 5810.98],
        [978.75, 248.95, 5809.61, 977.81, 249.2, 5809.96, 986.3, 248.95, 5828.09],
        [977.81, 249.2, 5809.96, 975.13, 249.93, 5810.98, 986.3, 248.95, 5828.09],
        [975.13, 249.93, 5810.98, 977.62, 251.27, 5830.87, 986.3, 248.95, 5828.09],
        [986.3, 248.95, 5828.09, 977.62, 251.27, 5830.87, 978, 251.27, 5831.79],
        [978, 251.27, 5831.79, 977.62, 251.27, 5830.87, 967.87, 248.17, 5836.3],
        [962.81, 248.17, 5823.91, 967.87, 248.17, 5836.3, 963.66, 248.43, 5823.57],
        [967.87, 248.17, 5836.3, 977.62, 251.27, 5830.87, 963.66, 248.43, 5823.57],
        [960.1, 248.43, 5814.84, 963.66, 248.43, 5823.57, 963.72, 249.52, 5813.36],
        [963.66, 248.43, 5823.57, 977.62, 251.27, 5830.87, 963.72, 249.52, 5813.36],
        [977.62, 251.27, 5830.87, 966.82, 251.27, 5804.42, 963.72, 249.52, 5813.36],
        [963.72, 249.52, 5813.36, 966.82, 251.27, 5804.42, 960.6, 249.52, 5805.72],
        [960.6, 249.52, 5805.72, 966.82, 251.27, 5804.42, 966.44, 251.27, 5803.5],
        [966.82, 251.27, 5804.42, 971.81, 249.88, 5802.25, 966.44, 251.27, 5803.5],
        [966.44, 251.27, 5803.5, 971.81, 249.88, 5802.25, 974.93, 248.95, 5800.26],
        [974.93, 248.95, 5800.26, 971.81, 249.88, 5802.25, 975.21, 248.95, 5800.96]
      ]
    }, {
      skin: 'roof',
      tris: [
        [982.41, 257.13, 5802.7, 973.3, 257.13, 5806.17, 974.68, 255.6, 5811.91],
        [974.68, 255.6, 5811.91, 973.3, 257.13, 5806.17, 972.6, 257.13, 5806.44],
        [972.6, 257.13, 5806.44, 973.3, 257.13, 5806.17, 970.84, 255.58, 5801.82],
        [970.84, 255.58, 5801.82, 973.3, 257.13, 5806.17, 981.36, 255.58, 5797.81],
        [973.3, 257.13, 5806.17, 982.41, 257.13, 5802.7, 981.36, 255.58, 5797.81],
        [981.36, 255.58, 5797.81, 982.41, 257.13, 5802.7, 983.11, 257.13, 5802.43],
        [983.11, 257.13, 5802.43, 982.41, 257.13, 5802.7, 985.21, 255.58, 5807.94],
        [982.41, 257.13, 5802.7, 974.68, 255.6, 5811.91, 985.21, 255.58, 5807.94],
        [985.21, 255.58, 5807.94, 974.68, 255.6, 5811.91, 974.68, 255.58, 5811.96]
      ]
    }, {
      skin: 'roof',
      tris: [
        [987.78, 257.75, 5795.36, 988.98, 259.35, 5800.62, 989.69, 259.35, 5800.36],
        [989.69, 259.35, 5800.36, 988.98, 259.35, 5800.62, 991.64, 257.72, 5805.5],
        [989.08, 257.72, 5806.48, 991.64, 257.72, 5805.5, 988.95, 257.82, 5806.14],
        [991.64, 257.72, 5805.5, 988.98, 259.35, 5800.62, 988.95, 257.82, 5806.14],
        [988.95, 257.82, 5806.14, 988.98, 259.35, 5800.62, 988.05, 257.94, 5806.07],
        [988.05, 257.94, 5806.07, 988.98, 259.35, 5800.62, 986.16, 258.18, 5805.91],
        [977.92, 257.94, 5809.92, 978.18, 257.72, 5810.59, 978.83, 257.94, 5809.58],
        [978.18, 257.72, 5810.59, 985.05, 257.72, 5808.01, 978.83, 257.94, 5809.58],
        [978.83, 257.94, 5809.58, 985.05, 257.72, 5808.01, 983.93, 257.94, 5807.63],
        [983.93, 257.94, 5807.63, 985.05, 257.72, 5808.01, 984.25, 257.94, 5807.51],
        [985.05, 257.72, 5808.01, 984.88, 257.85, 5807.57, 984.25, 257.94, 5807.51],
        [984.88, 257.85, 5807.57, 985.21, 257.94, 5807.15, 984.25, 257.94, 5807.51],
        [985.21, 257.94, 5807.15, 986.16, 258.18, 5805.91, 984.25, 257.94, 5807.51],
        [984.25, 257.94, 5807.51, 986.16, 258.18, 5805.91, 982.56, 259.35, 5803.07],
        [986.16, 258.18, 5805.91, 988.98, 259.35, 5800.62, 982.56, 259.35, 5803.07],
        [982.56, 259.35, 5803.07, 988.98, 259.35, 5800.62, 980.92, 257.97, 5798.78],
        [988.98, 259.35, 5800.62, 987.78, 257.75, 5795.36, 980.92, 257.97, 5798.78],
        [974.6, 257.97, 5801.19, 980.92, 257.97, 5798.78, 974.33, 257.75, 5800.49],
        [980.92, 257.97, 5798.78, 987.78, 257.75, 5795.36, 974.33, 257.75, 5800.49]
      ]
    }],
    steps: [
      [984.78, 246.72, 5807.31, 984.78, 257.85, 5807.31, 983.93, 246.72, 5807.63],
      [983.93, 246.72, 5807.63, 984.78, 257.85, 5807.31, 983.94, 257.94, 5807.63],
      [983.94, 257.94, 5807.63, 984.78, 257.85, 5807.31, 984.79, 257.94, 5807.31],
      [984.79, 257.85, 5807.31, 985.21, 257.94, 5807.15, 984.79, 257.94, 5807.31]
    ],
    outline: [[971.9, 5802.49], [961.92, 5806.29], [965.03, 5813.91], [961.4, 5815.39], [964.96, 5824.11], [964.12, 5824.45], [968.41, 5834.97], [985, 5827.57], [977.81, 5809.96], [984.25, 5807.51], [980.92, 5798.78], [971.81, 5802.26]],
    more: [{ id: 'w1530560914', ring: [[988.05, 5806.07], [990.68, 5805.06], [987.35, 5796.33], [980.92, 5798.78]] }],
    doors: [
      { on: [[964.12, 5824.45], [968.41, 5834.97]], s: 2.84, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true },
      { on: [[964.12, 5824.45], [968.41, 5834.97]], s: 8.52, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // A barn of before 1919 at Gaschurnaweg 6.1 above Gaschurna (ridge 272.6; batch 0 of 11/1753/956, 72 m²). No
    // photograph shows it (Mapillary has no views here; no web search could be made this round, the search helper is
    // gone): dark boards over a rubble foot and a hay door are guessed after the barns of the lower Sertig valley (dark
    // boards over a rubble foot, a hay door).
    id: 'w965237034', name: 'the barn at Gaschurnaweg 6.1',
    exclude: [{ x: 986.5, z: 5645.5, r: 3 }],
    floor: 263.26, storey: 2.65, base: 262.21, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 265.91, colour: C.barn },
    winUpTo: 265.91,
    parts: [
      { ring: [[989.91, 5650.84], [990.01, 5640.39], [983.1, 5640.32], [983, 5650.77]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [987.03, 272.65, 5639.86, 987.03, 272.65, 5640.36, 990.52, 271.7, 5639.89],
        [990.52, 271.7, 5639.89, 987.03, 272.65, 5640.36, 990.4, 271.7, 5651.34],
        [987.03, 272.65, 5640.36, 986.93, 272.65, 5650.81, 990.4, 271.7, 5651.34],
        [990.4, 271.7, 5651.34, 986.93, 272.65, 5650.81, 986.92, 272.65, 5651.31],
        [986.92, 272.65, 5651.31, 986.93, 272.65, 5650.81, 982.49, 271.33, 5651.26],
        [982.49, 271.33, 5651.26, 986.93, 272.65, 5650.81, 982.61, 271.33, 5639.81],
        [986.93, 272.65, 5650.81, 987.03, 272.65, 5640.36, 982.61, 271.33, 5639.81],
        [987.03, 272.65, 5640.36, 987.03, 272.65, 5639.86, 982.61, 271.33, 5639.81]
      ]
    }],
    outline: [[989.91, 5650.84], [990.01, 5640.39], [983.1, 5640.32], [983, 5650.77]],
    doors: [
      { on: [[983.1, 5640.32], [983, 5650.77]], s: 5.23, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A small barn of before 1919 at Sertigerstrasse 20.1 (ridge 244.2; batch 0 of 11/1753/948, 34 m²). No photograph
    // shows it (Mapillary has no views here; no web search could be made this round, the search helper is gone): dark
    // boards over a rubble foot and a hay door are guessed after the barns of the lower Sertig valley (dark boards over a
    // rubble foot, a hay door).
    id: 'w328504834', name: 'the barn at Sertigerstrasse 20.1',
    exclude: [{ x: 994, z: 6547.1, r: 3 }],
    floor: 236.09, storey: 3.3, base: 235.04, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 239.39, colour: C.barn },
    winUpTo: 239.39,
    parts: [
      { ring: [[992.88, 6551.05], [997.98, 6548.19], [995.16, 6543.17], [990.06, 6546.02]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [990.34, 244.21, 6548.56, 991.21, 244.21, 6548.07, 988.7, 242.89, 6545.64],
        [988.7, 242.89, 6545.64, 991.21, 244.21, 6548.07, 995.54, 242.89, 6541.8],
        [991.21, 244.21, 6548.07, 996.31, 244.21, 6545.21, 995.54, 242.89, 6541.8],
        [995.54, 242.89, 6541.8, 996.31, 244.21, 6545.21, 997.18, 244.21, 6544.72],
        [997.18, 244.21, 6544.72, 996.31, 244.21, 6545.21, 999.34, 242.89, 6548.57],
        [999.34, 242.89, 6548.57, 996.31, 244.21, 6545.21, 992.5, 242.89, 6552.41],
        [996.31, 244.21, 6545.21, 991.21, 244.21, 6548.07, 992.5, 242.89, 6552.41],
        [991.21, 244.21, 6548.07, 990.34, 244.21, 6548.56, 992.5, 242.89, 6552.41]
      ]
    }],
    outline: [[992.88, 6551.05], [997.98, 6548.19], [995.16, 6543.17], [990.06, 6546.02]],
    doors: [
      { on: [[997.98, 6548.19], [995.16, 6543.17]], s: 2.88, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A small house of 1946–60 at Sertigerstrasse 18 (two storeys in the register) under a saddle roof (ridge 234.4; batch
    // 0 of 11/1753/950, 58 m²). No photograph shows it (Mapillary has no views here; no web search could be made this
    // round, the search helper is gone): cream render under a storey of dark logs, green shutters and a timber balcony to
    // the valley are guessed after the farms and chalets of the lower Sertig valley (whitewashed ground floors under dark
    // logs or larch boards, shutters, timber balconies to the valley).
    id: 'w328504832', name: 'the house at Sertigerstrasse 18',
    exclude: [{ x: 994.4, z: 6366.7, r: 3 }],
    floor: 225.64, storey: 3.3, base: 224.59, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 228.94, colour: C.logs },
    parts: [
      { ring: [[998.84, 6369.15], [997.14, 6365.77], [998.99, 6364.78], [997.26, 6361.35], [989.62, 6365.19], [993.07, 6372.05]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [996.7, 234.37, 6371.35, 996.25, 234.37, 6370.45, 992.62, 232.6, 6373.39],
        [996.25, 234.37, 6370.45, 992.8, 234.37, 6363.59, 992.62, 232.6, 6373.39],
        [992.62, 232.6, 6373.39, 992.8, 234.37, 6363.59, 988.28, 232.6, 6364.74],
        [988.28, 232.6, 6364.74, 992.8, 234.37, 6363.59, 992.35, 234.37, 6362.7],
        [992.35, 234.37, 6362.7, 992.8, 234.37, 6363.59, 997.7, 232.3, 6360],
        [1000.32, 232.3, 6365.2, 997.7, 232.3, 6360, 998.47, 233.02, 6366.19],
        [997.7, 232.3, 6360, 992.8, 234.37, 6363.59, 998.47, 233.02, 6366.19],
        [992.8, 234.37, 6363.59, 996.25, 234.37, 6370.45, 998.47, 233.02, 6366.19],
        [998.47, 233.02, 6366.19, 996.25, 234.37, 6370.45, 1000.18, 233.02, 6369.59],
        [996.25, 234.37, 6370.45, 996.7, 234.37, 6371.35, 1000.18, 233.02, 6369.59]
      ]
    }],
    outline: [[998.84, 6369.15], [997.14, 6365.77], [998.99, 6364.78], [997.26, 6361.35], [989.62, 6365.19], [993.07, 6372.05]],
    doors: [
      { on: [[998.84, 6369.15], [997.14, 6365.77]], s: 1.89, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[995.98, 6367.92, 235.27]]
  },
  {
    // The stable with a flat of 1991–95 at Sertigerstrasse 20 (Stall mit Wohnung in the register, two storeys) (ridge
    // 226.8; batch 0 of 11/1753/949, 125 m²). No photograph shows it (Mapillary has no views here; no web search could be
    // made this round, the search helper is gone): a whitewashed ground floor (the flat) with a row of windows with brown
    // shutters under larch boards, a stable door are guessed after the barns of the lower Sertig valley (dark boards over
    // a rubble foot, a hay door).
    id: 'w328504833', name: 'the stable at Sertigerstrasse 20',
    exclude: [{ x: 1028.8, z: 6474.4, r: 3 }],
    floor: 215.46, storey: 2.98, base: 214.41, colour: C.white, shutters: SHUTTERS.brown, bay: 1.6, plinth: 0.35,
    timber: { from: 218.44, colour: C.larch },
    winUpTo: 218.44,
    parts: [
      { ring: [[1035.24, 6478.62], [1033.02, 6467.57], [1022.34, 6469.9], [1024.64, 6481.34]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1027.48, 226.78, 6468.27, 1027.58, 226.78, 6468.76, 1033.41, 224.57, 6466.97],
        [1033.41, 224.57, 6466.97, 1027.58, 226.78, 6468.76, 1035.83, 224.57, 6478.99],
        [1027.58, 226.78, 6468.76, 1029.84, 226.78, 6480.01, 1035.83, 224.57, 6478.99],
        [1035.83, 224.57, 6478.99, 1029.84, 226.78, 6480.01, 1029.94, 226.78, 6480.5],
        [1029.94, 226.78, 6480.5, 1029.84, 226.78, 6480.01, 1024.25, 224.57, 6481.95],
        [1024.25, 224.57, 6481.95, 1029.84, 226.78, 6480.01, 1021.75, 224.57, 6469.52],
        [1029.84, 226.78, 6480.01, 1027.58, 226.78, 6468.76, 1021.75, 224.57, 6469.52],
        [1027.58, 226.78, 6468.76, 1027.48, 226.78, 6468.27, 1021.75, 224.57, 6469.52]
      ]
    }],
    outline: [[1035.24, 6478.62], [1033.02, 6467.57], [1022.34, 6469.9], [1024.64, 6481.34]],
    doors: [
      { on: [[1035.24, 6478.62], [1033.02, 6467.57]], s: 5.64, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // The big barn of before 1919 at Sertigerstrasse 23.1 in Gspan (ridge 236.0; batch 1 of 11/1753/951, 219 m²). No
    // photograph shows it (Mapillary has no views here; no web search could be made this round, the search helper is
    // gone): dark boards over a rubble foot and a hay door are guessed after the barns of the lower Sertig valley (dark
    // boards over a rubble foot, a hay door).
    id: 'w328504770', name: 'the barn at Sertigerstrasse 23.1',
    exclude: [{ x: 1045.8, z: 6249, r: 3 }],
    floor: 223.39, storey: 2.68, base: 222.34, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 226.07, colour: C.barn },
    winUpTo: 226.07,
    parts: [
      { ring: [[1047.98, 6243.63], [1046.34, 6239.61], [1035.9, 6243.86], [1041.85, 6258.47], [1055.68, 6252.62], [1051.56, 6242.49]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1054.82, 236.01, 6248.53, 1054.13, 236.01, 6248.82, 1056.65, 234.88, 6253.02],
        [1054.13, 236.01, 6248.82, 1040.22, 236.01, 6254.48, 1056.65, 234.88, 6253.02],
        [1056.65, 234.88, 6253.02, 1040.22, 236.01, 6254.48, 1041.44, 234.83, 6259.46],
        [1041.44, 234.83, 6259.46, 1040.22, 236.01, 6254.48, 1039.53, 236.01, 6254.76],
        [1039.53, 236.01, 6254.76, 1040.22, 236.01, 6254.48, 1034.93, 231.52, 6243.45],
        [1046.76, 231.52, 6238.63, 1034.93, 231.52, 6243.45, 1048.41, 233.14, 6242.7],
        [1034.93, 231.52, 6243.45, 1040.22, 236.01, 6254.48, 1048.41, 233.14, 6242.7],
        [1040.22, 236.01, 6254.48, 1054.13, 236.01, 6248.82, 1048.41, 233.14, 6242.7],
        [1048.41, 233.14, 6242.7, 1054.13, 236.01, 6248.82, 1051.99, 233.25, 6241.57],
        [1054.13, 236.01, 6248.82, 1054.82, 236.01, 6248.53, 1051.99, 233.25, 6241.57]
      ]
    }],
    outline: [[1047.98, 6243.63], [1046.34, 6239.61], [1035.9, 6243.86], [1041.85, 6258.47], [1055.68, 6252.62], [1051.56, 6242.49]],
    doors: [
      { on: [[1041.85, 6258.47], [1055.68, 6252.62]], s: 7.51, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[1035.9, 6243.86], [1041.85, 6258.47]], s: 7.89, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of before 1919 at Sertigerstrasse 23 in Gspan (Wohnhaus in the register, two storeys) under a saddle roof
    // (ridge 242.1; batch 0 of 11/1753/951, 106 m²). No photograph shows it (Mapillary has no views here; no web search
    // could be made this round, the search helper is gone): a whitewashed stone ground floor under dark logs, green
    // shutters and a carved balcony to the valley are guessed after the farms and chalets of the lower Sertig valley
    // (whitewashed ground floors under dark logs or larch boards, shutters, timber balconies to the valley).
    id: 'w328504771', name: 'the house at Sertigerstrasse 23',
    exclude: [{ x: 1054.3, z: 6221.8, r: 3 }],
    floor: 231.12, storey: 2.72, base: 230.07, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 233.84, colour: C.logs },
    parts: [
      { ring: [[1051.33, 6228.77], [1059.98, 6226.48], [1057.12, 6214.88], [1048.64, 6217.16]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1057.66, 239.36, 6213.95, 1058.77, 242.09, 6221.56, 1059.49, 242.09, 6221.37],
        [1059.49, 242.09, 6221.37, 1058.77, 242.09, 6221.56, 1060.88, 240.32, 6227.01],
        [1058.77, 242.09, 6221.56, 1050.19, 242.09, 6223.84, 1060.88, 240.32, 6227.01],
        [1060.88, 240.32, 6227.01, 1050.19, 242.09, 6223.84, 1050.78, 240.32, 6229.69],
        [1050.78, 240.32, 6229.69, 1050.19, 242.09, 6223.84, 1049.46, 242.09, 6224.03],
        [1049.46, 242.09, 6224.03, 1050.19, 242.09, 6223.84, 1047.74, 239.38, 6216.63],
        [1050.19, 242.09, 6223.84, 1058.77, 242.09, 6221.56, 1047.74, 239.38, 6216.63],
        [1058.77, 242.09, 6221.56, 1057.66, 239.36, 6213.95, 1047.74, 239.38, 6216.63]
      ]
    }],
    outline: [[1051.33, 6228.77], [1059.98, 6226.48], [1057.12, 6214.88], [1048.64, 6217.16]],
    balconies: [
      { on: [[1048.64, 6217.16], [1051.33, 6228.77]], s0: 0.5, s1: 11.25, floors: [233.84, 236.56], depth: 1.1, rail: 'carved' },
      { on: [[1048.64, 6217.16], [1051.33, 6228.77]], s0: 6, s1: 8, floors: [239.28], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[1051.33, 6228.77], [1059.98, 6226.48]], s: 4.47, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1055.75, 6221.43, 242.99]]
  },
  {
    // A small barn of before 1919 at Sertigerstrasse 25.1 above Gspan (ridge 280.6; batch 1 of 11/1754/951, 38 m²). No
    // photograph shows it (Mapillary has no views here; no web search could be made this round, the search helper is
    // gone): grey weathered boards over a rubble foot and a hay door are guessed after the barns of the lower Sertig
    // valley (dark boards over a rubble foot, a hay door).
    id: 'w328504773', name: 'the barn at Sertigerstrasse 25.1',
    exclude: [{ x: 1161.5, z: 6242.4, r: 3 }],
    floor: 274.45, storey: 2.65, base: 273.4, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 277.1, colour: C.greyLogs },
    winUpTo: 277.1,
    parts: [
      { ring: [[1161.59, 6247.23], [1164.12, 6245.78], [1163.12, 6244.1], [1165.29, 6242.88], [1162.29, 6237.64], [1157.63, 6240.31]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1162.57, 279.19, 6236.62, 1163.7, 280.6, 6240.11, 1164.35, 280.6, 6239.74],
        [1164.35, 280.6, 6239.74, 1163.7, 280.6, 6240.11, 1166.32, 279.61, 6243.16],
        [1166.32, 279.61, 6243.16, 1163.7, 280.6, 6240.11, 1164.16, 279.62, 6244.38],
        [1163.7, 280.6, 6240.11, 1159.04, 280.6, 6242.78, 1164.16, 279.62, 6244.38],
        [1165.15, 279.13, 6246.05, 1164.16, 279.62, 6244.38, 1161.31, 279.13, 6248.25],
        [1164.16, 279.62, 6244.38, 1159.04, 280.6, 6242.78, 1161.31, 279.13, 6248.25],
        [1161.31, 279.13, 6248.25, 1159.04, 280.6, 6242.78, 1158.39, 280.6, 6243.15],
        [1158.39, 280.6, 6243.15, 1159.04, 280.6, 6242.78, 1156.61, 279.19, 6240.03],
        [1159.04, 280.6, 6242.78, 1163.7, 280.6, 6240.11, 1156.61, 279.19, 6240.03],
        [1163.7, 280.6, 6240.11, 1162.57, 279.19, 6236.62, 1156.61, 279.19, 6240.03]
      ]
    }],
    outline: [[1161.59, 6247.23], [1164.12, 6245.78], [1163.12, 6244.1], [1165.29, 6242.88], [1162.29, 6237.64], [1157.63, 6240.31]],
    doors: [
      { on: [[1165.29, 6242.88], [1162.29, 6237.64]], s: 3.02, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[1157.63, 6240.31], [1161.59, 6247.23]], s: 3.99, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A hunting lodge of 1961–70 at Sertigerstrasse 25 above Gspan (Jagdhütte in the register, one storey) (ridge 288.2;
    // batch 0 of 11/1754/951, 54 m²). No photograph shows it (Mapillary has no views here; no web search could be made
    // this round, the search helper is gone): grey weathered logs over a rubble foot, a row of small windows with green
    // shutters are guessed after the alp huts and stables round Davos (grey weathered logs and boards on rubble feet,
    // small windows, roofs of grey slabs).
    id: 'w328504774', name: 'the hunting lodge at Sertigerstrasse 25',
    exclude: [{ x: 1171.6, z: 6193, r: 3 }],
    floor: 281.68, storey: 2.65, base: 280.63, colour: C.stone, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 284.33, colour: C.greyLogs },
    winUpTo: 284.33,
    parts: [
      { ring: [[1169.34, 6197.78], [1176.27, 6195.35], [1173.83, 6188.39], [1166.9, 6190.82]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1169.03, 287.04, 6198.41, 1168.28, 288.22, 6194.75, 1167.8, 288.22, 6194.91],
        [1167.8, 288.22, 6194.91, 1168.28, 288.22, 6194.75, 1166.26, 286.25, 6190.51],
        [1168.28, 288.22, 6194.75, 1175.21, 288.22, 6192.32, 1166.26, 286.25, 6190.51],
        [1166.26, 286.25, 6190.51, 1175.21, 288.22, 6192.32, 1174.14, 286.25, 6187.75],
        [1174.14, 286.25, 6187.75, 1175.21, 288.22, 6192.32, 1175.68, 288.22, 6192.16],
        [1175.68, 288.22, 6192.16, 1175.21, 288.22, 6192.32, 1176.91, 287.04, 6195.66],
        [1175.21, 288.22, 6192.32, 1168.28, 288.22, 6194.75, 1176.91, 287.04, 6195.66],
        [1168.28, 288.22, 6194.75, 1169.03, 287.04, 6198.41, 1176.91, 287.04, 6195.66]
      ]
    }],
    outline: [[1169.34, 6197.78], [1176.27, 6195.35], [1173.83, 6188.39], [1166.9, 6190.82]],
    doors: [
      { on: [[1176.27, 6195.35], [1173.83, 6188.39]], s: 3.69, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1170.85, 6194.8, 289.12]]
  },
  {
    // An alp hut of before 1919 at Witialpweg 4 on the Witialp (one storey in the register) (ridge 443.9; batch 0 of
    // 11/1754/963, 70 m²). No photograph shows it (Mapillary has no views here; no web search could be made this round,
    // the search helper is gone): grey weathered logs over a rubble foot and a row of small windows are guessed after the
    // alp huts and stables round Davos (grey weathered logs and boards on rubble feet, small windows, roofs of grey
    // slabs).
    id: 'w328493059', name: 'the alp hut at Witialpweg 4',
    exclude: [{ x: 1195, z: 4977.1, r: 3 }],
    floor: 433.98, storey: 2.74, base: 432.93, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 436.72, colour: C.greyLogs },
    winUpTo: 436.72,
    parts: [
      { ring: [[1192.7, 4982.74], [1200.84, 4978.16], [1197.16, 4971.62], [1189.02, 4976.19]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1201.18, 442.62, 4978.26, 1199.06, 443.93, 4975, 1192.6, 442.62, 4983.08],
        [1199.06, 443.93, 4975, 1190.92, 443.93, 4979.58, 1192.6, 442.62, 4983.08],
        [1192.6, 442.62, 4983.08, 1190.92, 443.93, 4979.58, 1190.7, 443.93, 4979.7],
        [1190.7, 443.93, 4979.7, 1190.92, 443.93, 4979.58, 1188.68, 442.46, 4976.1],
        [1188.68, 442.46, 4976.1, 1190.92, 443.93, 4979.58, 1197.26, 442.46, 4971.28],
        [1190.92, 443.93, 4979.58, 1199.06, 443.93, 4975, 1197.26, 442.46, 4971.28],
        [1197.26, 442.46, 4971.28, 1199.06, 443.93, 4975, 1199.28, 443.93, 4974.88],
        [1199.06, 443.93, 4975, 1201.18, 442.62, 4978.26, 1199.28, 443.93, 4974.88]
      ]
    }],
    outline: [[1192.7, 4982.74], [1200.84, 4978.16], [1197.16, 4971.62], [1189.02, 4976.19]],
    doors: [
      { on: [[1200.84, 4978.16], [1197.16, 4971.62]], s: 3.75, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1194.14, 4978.8, 444.83]]
  },
  {
    // An alp hut of before 1919 at Witialpweg 6 on the Witialp (one storey in the register) with a flat-roofed lean-to on
    // its east (ridge 442.2; batches 3 and 2 of 11/1754/962, 78 m²). No photograph shows it (Mapillary has no views here;
    // no web search could be made this round, the search helper is gone): grey weathered logs over a rubble foot and a row
    // of small windows are guessed after the alp huts and stables round Davos (grey weathered logs and boards on rubble
    // feet, small windows, roofs of grey slabs).
    id: 'w328493058', name: 'the alp hut at Witialpweg 6',
    exclude: [{ x: 1218.8, z: 5011.7, r: 3 }, { x: 1213.6, z: 5010.1, r: 3 }],
    floor: 433.2, storey: 2.65, base: 432.15, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 435.85, colour: C.greyLogs },
    winUpTo: 435.85,
    parts: [
      { ring: [[1218.47, 5008.32], [1221.03, 5009.18], [1219.04, 5015.12], [1216.49, 5014.26]], top: 442.23 },
      { ring: [[1216.28, 5014.89], [1208.42, 5012.28], [1210.71, 5005.41], [1218.66, 5007.75]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1219.61, 440.64, 5007.25, 1217.4, 442.19, 5011.53, 1218.11, 442.19, 5011.76],
        [1218.11, 442.19, 5011.76, 1217.4, 442.19, 5011.53, 1216.75, 440.64, 5015.84],
        [1207.46, 440.64, 5012.75, 1216.75, 440.64, 5015.84, 1207.48, 440.65, 5012.74],
        [1216.75, 440.64, 5015.84, 1217.4, 442.19, 5011.53, 1207.48, 440.65, 5012.74],
        [1217.4, 442.19, 5011.53, 1209.54, 442.19, 5008.91, 1207.48, 440.65, 5012.74],
        [1207.48, 440.65, 5012.74, 1209.54, 442.19, 5008.91, 1208.83, 442.19, 5008.68],
        [1208.83, 442.19, 5008.68, 1209.54, 442.19, 5008.91, 1210.23, 440.75, 5004.48],
        [1209.54, 442.19, 5008.91, 1217.4, 442.19, 5011.53, 1210.23, 440.75, 5004.48],
        [1217.4, 442.19, 5011.53, 1219.61, 440.64, 5007.25, 1210.23, 440.75, 5004.48]
      ]
    }],
    outline: [[1218.66, 5007.75], [1210.71, 5005.41], [1208.42, 5012.28], [1216.28, 5014.89], [1216.49, 5014.26], [1219.04, 5015.12], [1221.03, 5009.18], [1218.47, 5008.32]],
    doors: [
      { on: [[1218.66, 5007.75], [1210.71, 5005.41]], s: 4.14, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // The long alp stable of before 1919 at Witialpweg 7 on the Witialp (one storey in the register) (ridge 474.8; batch 0
    // of 11/1755/962, 103 m²). No photograph shows it (Mapillary has no views here; no web search could be made this
    // round, the search helper is gone): grey weathered boards over a rubble foot, a row of small windows and a stable
    // door are guessed after the alp huts and stables round Davos (grey weathered logs and boards on rubble feet, small
    // windows, roofs of grey slabs).
    id: 'w328493060', name: 'the stable at Witialpweg 7',
    exclude: [{ x: 1297.8, z: 5042.4, r: 3 }],
    floor: 466.68, storey: 2.93, base: 465.63, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 469.61, colour: C.greyLogs },
    winUpTo: 469.61,
    parts: [
      { ring: [[1304.04, 5037.27], [1290.87, 5038.14], [1291.25, 5043.89], [1297.38, 5043.48], [1298.59, 5047.5], [1304.69, 5047.09]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1290.08, 474.76, 5041.33, 1291.08, 474.76, 5041.26, 1289.81, 473.67, 5037.21],
        [1289.81, 473.67, 5037.21, 1291.08, 474.76, 5041.26, 1304.97, 473.67, 5036.2],
        [1291.08, 474.76, 5041.26, 1304.25, 474.76, 5040.39, 1304.97, 473.67, 5036.2],
        [1304.97, 473.67, 5036.2, 1304.25, 474.76, 5040.39, 1305.24, 474.76, 5040.33],
        [1305.24, 474.76, 5040.33, 1304.25, 474.76, 5040.39, 1305.75, 472.62, 5048.02],
        [1297.86, 472.62, 5048.54, 1305.75, 472.62, 5048.02, 1296.65, 473.75, 5044.53],
        [1305.75, 472.62, 5048.02, 1304.25, 474.76, 5040.39, 1296.65, 473.75, 5044.53],
        [1304.25, 474.76, 5040.39, 1291.08, 474.76, 5041.26, 1296.65, 473.75, 5044.53],
        [1296.65, 473.75, 5044.53, 1291.08, 474.76, 5041.26, 1290.32, 473.75, 5044.95],
        [1291.08, 474.76, 5041.26, 1290.08, 474.76, 5041.33, 1290.32, 473.75, 5044.95]
      ]
    }],
    outline: [[1304.04, 5037.27], [1290.87, 5038.14], [1291.25, 5043.89], [1297.38, 5043.48], [1298.59, 5047.5], [1304.69, 5047.09]],
    doors: [
      { on: [[1297.38, 5043.48], [1298.59, 5047.5]], s: 2.1, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // A barn of before 1919 at Sertigerstrasse 27.1 in Bäbi (ridge 237.2; batch 1 of 11/1755/947, 127 m²). No photograph
    // shows it (Mapillary has no views here; no web search could be made this round, the search helper is gone): dark
    // boards over a rubble foot and a hay door are guessed after the barns of the lower Sertig valley (dark boards over a
    // rubble foot, a hay door).
    id: 'w328504757', name: 'the barn at Sertigerstrasse 27.1',
    exclude: [{ x: 1310.7, z: 6638.9, r: 3 }],
    floor: 226.47, storey: 2.69, base: 225.42, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 229.16, colour: C.barn },
    winUpTo: 229.16,
    parts: [
      { ring: [[1318.58, 6639.77], [1311.66, 6631.01], [1302.71, 6638.08], [1309.63, 6646.84]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1305.8, 237.22, 6634.37, 1306.42, 237.22, 6635.15, 1311.83, 234.56, 6629.61],
        [1311.83, 234.56, 6629.61, 1306.42, 237.22, 6635.15, 1319.98, 234.56, 6639.93],
        [1306.42, 237.22, 6635.15, 1313.34, 237.22, 6643.91, 1319.98, 234.56, 6639.93],
        [1319.98, 234.56, 6639.93, 1313.34, 237.22, 6643.91, 1313.95, 237.22, 6644.69],
        [1313.95, 237.22, 6644.69, 1313.34, 237.22, 6643.91, 1309.46, 235, 6648.24],
        [1313.34, 237.22, 6643.91, 1306.42, 237.22, 6635.15, 1309.46, 235, 6648.24],
        [1309.46, 235, 6648.24, 1306.42, 237.22, 6635.15, 1301.31, 235, 6637.91],
        [1306.42, 237.22, 6635.15, 1305.8, 237.22, 6634.37, 1301.31, 235, 6637.91]
      ]
    }],
    outline: [[1318.58, 6639.77], [1311.66, 6631.01], [1302.71, 6638.08], [1309.63, 6646.84]],
    doors: [
      { on: [[1309.63, 6646.84], [1318.58, 6639.77]], s: 5.7, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[1311.66, 6631.01], [1302.71, 6638.08]], s: 5.7, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An alp hut of before 1919 at Sertigerstrasse 27 in Bäbi (Alphütte in the register, two storeys) (ridge 238.2; batch
    // 0 of 11/1755/947, 98 m²). No photograph shows it (Mapillary has no views here; no web search could be made this
    // round, the search helper is gone): grey weathered logs over a whitewashed rubble ground floor, two rows of small
    // windows with brown shutters are guessed after the alp huts and stables round Davos (grey weathered logs and boards
    // on rubble feet, small windows, roofs of grey slabs).
    id: 'w328504758', name: 'the alp hut at Sertigerstrasse 27',
    exclude: [{ x: 1328.2, z: 6629.1, r: 3 }],
    floor: 229.33, storey: 2.65, base: 228.28, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 231.98, colour: C.greyLogs },
    winUpTo: 234.63,
    parts: [
      { ring: [[1330.03, 6621.64], [1320.94, 6632.07], [1326.3, 6636.74], [1335.39, 6626.31]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1330.03, 236.99, 6621.64, 1320.94, 236.99, 6632.07, 1332.46, 238.24, 6623.75],
        [1320.94, 236.99, 6632.07, 1323.37, 238.24, 6634.18, 1332.46, 238.24, 6623.75],
        [1332.46, 238.24, 6623.75, 1323.37, 238.24, 6634.18, 1332.71, 238.14, 6623.97],
        [1335.39, 236.99, 6626.31, 1332.71, 238.14, 6623.97, 1326.3, 236.99, 6636.74],
        [1332.71, 238.14, 6623.97, 1323.37, 238.24, 6634.18, 1326.3, 236.99, 6636.74]
      ]
    }],
    outline: [[1330.03, 6621.64], [1320.94, 6632.07], [1326.3, 6636.74], [1335.39, 6626.31]],
    doors: [
      { on: [[1320.94, 6632.07], [1326.3, 6636.74]], s: 3.55, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1328.6, 6626.81, 239.14]]
  },
  {
    // A barn of before 1919 at Sertigerstrasse 29.1 in Bäbi (ridge 242.0; batch 1 of 11/1755/946, 122 m²). No photograph
    // shows it (Mapillary has no views here; no web search could be made this round, the search helper is gone): dark
    // boards over a rubble foot and a hay door are guessed after the barns of the lower Sertig valley (dark boards over a
    // rubble foot, a hay door).
    id: 'w328504755', name: 'the barn at Sertigerstrasse 29.1',
    exclude: [{ x: 1349.8, z: 6713.9, r: 3 }],
    floor: 230.15, storey: 3.08, base: 229.1, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 233.23, colour: C.barn },
    winUpTo: 233.23,
    parts: [
      { ring: [[1346.12, 6720.98], [1356.1, 6718.58], [1353.03, 6706.84], [1343.41, 6709.15]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1343.85, 241.96, 6715.54, 1344.82, 241.96, 6715.31, 1342.21, 239.4, 6708.4],
        [1342.21, 239.4, 6708.4, 1344.82, 241.96, 6715.31, 1353.75, 239.4, 6705.64],
        [1344.82, 241.96, 6715.31, 1354.63, 241.96, 6712.95, 1353.75, 239.4, 6705.64],
        [1353.75, 239.4, 6705.64, 1354.63, 241.96, 6712.95, 1355.6, 241.96, 6712.72],
        [1355.6, 241.96, 6712.72, 1354.63, 241.96, 6712.95, 1357.33, 239.4, 6719.31],
        [1357.33, 239.4, 6719.31, 1354.63, 241.96, 6712.95, 1345.37, 239.4, 6722.19],
        [1354.63, 241.96, 6712.95, 1344.82, 241.96, 6715.31, 1345.37, 239.4, 6722.19],
        [1344.82, 241.96, 6715.31, 1343.85, 241.96, 6715.54, 1345.37, 239.4, 6722.19]
      ]
    }],
    outline: [[1346.12, 6720.98], [1356.1, 6718.58], [1353.03, 6706.84], [1343.41, 6709.15]],
    doors: [
      { on: [[1356.1, 6718.58], [1353.03, 6706.84]], s: 6.07, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[1343.41, 6709.15], [1346.12, 6720.98]], s: 6.07, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An alp hut of before 1919 at Gaschurnaweg 11 high above Gaschurna (Alphütte in the register, one storey) with a
    // lower lean-to (ridge 491.3; batches 1 and 0 of 11/1755/960, 96 m²). No photograph shows it (Mapillary has no views
    // here; no web search could be made this round, the search helper is gone): grey weathered logs over a rubble foot and
    // a row of small windows are guessed after the alp huts and stables round Davos (grey weathered logs and boards on
    // rubble feet, small windows, roofs of grey slabs).
    id: 'w328493065', name: 'the alp hut at Gaschurnaweg 11',
    exclude: [{ x: 1352.6, z: 5255.3, r: 3 }, { x: 1359.3, z: 5257.1, r: 3 }],
    floor: 481.55, storey: 3.3, base: 480.5, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 484.85, colour: C.greyLogs },
    winUpTo: 484.85,
    parts: [
      { ring: [[1356.35, 5260.38], [1346.72, 5257.55], [1348.83, 5250.36], [1358.46, 5253.18]], roof: 0 },
      { ring: [[1356.63, 5259.41], [1359.95, 5260.38], [1361.6, 5254.74], [1358.29, 5253.77]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1357.38, 489.85, 5256.88, 1347.75, 489.85, 5254.05, 1356.69, 488.67, 5261],
        [1356.69, 488.67, 5261, 1347.75, 489.85, 5254.05, 1346.1, 488.67, 5257.89],
        [1346.1, 488.67, 5257.89, 1347.75, 489.85, 5254.05, 1347.27, 489.85, 5253.91],
        [1347.27, 489.85, 5253.91, 1347.75, 489.85, 5254.05, 1348.49, 488.43, 5249.74],
        [1348.49, 488.43, 5249.74, 1347.75, 489.85, 5254.05, 1359.08, 488.43, 5252.85],
        [1347.75, 489.85, 5254.05, 1357.38, 489.85, 5256.88, 1359.08, 488.43, 5252.85],
        [1359.08, 488.43, 5252.85, 1357.38, 489.85, 5256.88, 1357.86, 489.85, 5257.02],
        [1357.38, 489.85, 5256.88, 1356.69, 488.67, 5261, 1357.86, 489.85, 5257.02]
      ]
    }, {
      skin: 'slate',
      tris: [
        [1360.89, 491.3, 5258.05, 1360.66, 491.3, 5257.98, 1360.12, 490.27, 5260.69],
        [1356.57, 490.27, 5259.65, 1360.12, 490.27, 5260.69, 1356.63, 490.36, 5259.41],
        [1360.12, 490.27, 5260.69, 1360.66, 491.3, 5257.98, 1356.63, 490.36, 5259.41],
        [1356.63, 490.36, 5259.41, 1360.66, 491.3, 5257.98, 1357.34, 491.3, 5257.01],
        [1357.34, 491.3, 5257.01, 1360.66, 491.3, 5257.98, 1357.36, 491.28, 5256.95],
        [1357.36, 491.28, 5256.95, 1360.66, 491.3, 5257.98, 1357.38, 491.26, 5256.88],
        [1357.38, 491.26, 5256.88, 1360.66, 491.3, 5257.98, 1358.29, 490.34, 5253.77],
        [1358.36, 490.27, 5253.53, 1358.29, 490.34, 5253.77, 1361.91, 490.27, 5254.57],
        [1358.29, 490.34, 5253.77, 1360.66, 491.3, 5257.98, 1361.91, 490.27, 5254.57],
        [1360.66, 491.3, 5257.98, 1360.89, 491.3, 5258.05, 1361.91, 490.27, 5254.57]
      ]
    }],
    outline: [[1358.46, 5253.18], [1348.83, 5250.36], [1346.72, 5257.55], [1356.35, 5260.38], [1356.63, 5259.41], [1359.95, 5260.38], [1361.6, 5254.74], [1358.29, 5253.77]],
    doors: [
      { on: [[1348.83, 5250.36], [1346.72, 5257.55]], s: 3.75, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1359.95, 5256.79, 492.2]]
  },
  {
    // An old house of before 1919 at Sertigerstrasse 29 in Bäbi (Einfamilienhaus in the register, one storey and its
    // attic) (ridge 243.5; batch 0 of 11/1755/946, 81 m²). No photograph shows it (Mapillary has no views here; no web
    // search could be made this round, the search helper is gone): a whitewashed stone ground floor under dark logs and
    // green shutters are guessed after the farms and chalets of the lower Sertig valley (whitewashed ground floors under
    // dark logs or larch boards, shutters, timber balconies to the valley).
    id: 'w328504756', name: 'the house at Sertigerstrasse 29',
    exclude: [{ x: 1366.8, z: 6718.1, r: 3 }],
    floor: 233.36, storey: 2.91, base: 232.31, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 236.27, colour: C.logs },
    parts: [
      { ring: [[1368.48, 6710.81], [1362.28, 6712.73], [1366.22, 6725.46], [1371.17, 6723.92], [1370.01, 6720.2], [1371.21, 6719.63]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1368.8, 243.53, 6725.7, 1368.51, 243.53, 6724.75, 1365.56, 242.13, 6726.71],
        [1368.51, 243.53, 6724.75, 1364.57, 243.53, 6712.02, 1365.56, 242.13, 6726.71],
        [1365.56, 242.13, 6726.71, 1364.57, 243.53, 6712.02, 1361.03, 242.13, 6712.07],
        [1361.03, 242.13, 6712.07, 1364.57, 243.53, 6712.02, 1364.28, 243.53, 6711.07],
        [1364.28, 243.53, 6711.07, 1364.57, 243.53, 6712.02, 1369.14, 242.2, 6709.56],
        [1372.42, 242.2, 6720.16, 1369.14, 242.2, 6709.56, 1371.22, 242.55, 6720.73],
        [1369.14, 242.2, 6709.56, 1364.57, 243.53, 6712.02, 1371.22, 242.55, 6720.73],
        [1364.57, 243.53, 6712.02, 1368.51, 243.53, 6724.75, 1371.22, 242.55, 6720.73],
        [1371.22, 242.55, 6720.73, 1368.51, 243.53, 6724.75, 1372.43, 242.54, 6724.58],
        [1368.51, 243.53, 6724.75, 1368.8, 243.53, 6725.7, 1372.43, 242.54, 6724.58]
      ]
    }],
    outline: [[1368.48, 6710.81], [1362.28, 6712.73], [1366.22, 6725.46], [1371.17, 6723.92], [1370.01, 6720.2], [1371.21, 6719.63]],
    doors: [
      { on: [[1362.28, 6712.73], [1366.22, 6725.46]], s: 6.66, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1368.08, 6720.31, 244.43]]
  },
  {
    // A barn of before 1919 at Sertigerstrasse 31.2 above Bäbi (ridge 262.2; batch 1 of 11/1755/944, 81 m²). No photograph
    // shows it (Mapillary has no views here; no web search could be made this round, the search helper is gone): grey
    // weathered boards over a rubble foot and a hay door are guessed after the barns of the lower Sertig valley (dark
    // boards over a rubble foot, a hay door).
    id: 'w328504752', name: 'the barn at Sertigerstrasse 31.2',
    exclude: [{ x: 1390.8, z: 6933.5, r: 3 }],
    floor: 252.16, storey: 2.77, base: 251.11, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 254.93, colour: C.greyLogs },
    winUpTo: 254.93,
    parts: [
      { ring: [[1396.76, 6936.16], [1391.31, 6927.07], [1384.79, 6930.97], [1390.24, 6940.06]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1393.74, 262.24, 6939.13, 1393.23, 262.24, 6938.27, 1389.89, 260.47, 6941.44],
        [1389.89, 260.47, 6941.44, 1393.23, 262.24, 6938.27, 1383.42, 260.47, 6930.63],
        [1393.23, 262.24, 6938.27, 1387.79, 262.24, 6929.18, 1383.42, 260.47, 6930.63],
        [1383.42, 260.47, 6930.63, 1387.79, 262.24, 6929.18, 1387.27, 262.24, 6928.32],
        [1387.27, 262.24, 6928.32, 1387.79, 262.24, 6929.18, 1391.65, 260.47, 6925.69],
        [1387.79, 262.24, 6929.18, 1393.23, 262.24, 6938.27, 1391.65, 260.47, 6925.69],
        [1391.65, 260.47, 6925.69, 1393.23, 262.24, 6938.27, 1398.13, 260.47, 6936.5],
        [1393.23, 262.24, 6938.27, 1393.74, 262.24, 6939.13, 1398.13, 260.47, 6936.5]
      ]
    }],
    outline: [[1396.76, 6936.16], [1391.31, 6927.07], [1384.79, 6930.97], [1390.24, 6940.06]],
    doors: [
      { on: [[1384.79, 6930.97], [1390.24, 6940.06]], s: 5.3, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[1396.76, 6936.16], [1391.31, 6927.07]], s: 5.3, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An alp hut of before 1919 at Sertigerstrasse 31 above Bäbi (Alphütte in the register, one storey) (ridge 264.0;
    // batch 0 of 11/1755/944, 71 m²). No photograph shows it (Mapillary has no views here; no web search could be made
    // this round, the search helper is gone): grey weathered logs over a rubble foot and a row of small windows with brown
    // shutters are guessed after the alp huts and stables round Davos (grey weathered logs and boards on rubble feet,
    // small windows, roofs of grey slabs).
    id: 'w328504753', name: 'the alp hut at Sertigerstrasse 31',
    exclude: [{ x: 1403.4, z: 6942.6, r: 3 }],
    floor: 254.55, storey: 2.65, base: 253.5, colour: C.stone, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 257.2, colour: C.greyLogs },
    winUpTo: 257.2,
    parts: [
      { ring: [[1409.1, 6946.42], [1402.37, 6935.75], [1397.59, 6938.76], [1404.32, 6949.44]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1399.3, 264.03, 6936.5, 1399.83, 264.03, 6937.34, 1402.68, 262.7, 6934.37],
        [1402.68, 262.7, 6934.37, 1399.83, 264.03, 6937.34, 1410.48, 262.7, 6946.74],
        [1399.83, 264.03, 6937.34, 1406.57, 264.03, 6948.02, 1410.48, 262.7, 6946.74],
        [1410.48, 262.7, 6946.74, 1406.57, 264.03, 6948.02, 1407.1, 264.03, 6948.87],
        [1407.1, 264.03, 6948.87, 1406.57, 264.03, 6948.02, 1404.01, 262.33, 6950.82],
        [1406.57, 264.03, 6948.02, 1399.83, 264.03, 6937.34, 1404.01, 262.33, 6950.82],
        [1404.01, 262.33, 6950.82, 1399.83, 264.03, 6937.34, 1396.21, 262.33, 6938.45],
        [1399.83, 264.03, 6937.34, 1399.3, 264.03, 6936.5, 1396.21, 262.33, 6938.45]
      ]
    }],
    outline: [[1409.1, 6946.42], [1402.37, 6935.75], [1397.59, 6938.76], [1404.32, 6949.44]],
    doors: [
      { on: [[1397.59, 6938.76], [1404.32, 6949.44]], s: 6.31, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1401.27, 6941.31, 264.93]]
  },
  {
    // An alp hut of before 1919 at Sertigerstrasse 33 (Alphütte in the register, one storey) (ridge 276.4; batch 1 of
    // 11/1755/943, 58 m²). No photograph shows it (Mapillary has no views here; no web search could be made this round,
    // the search helper is gone): grey weathered logs over a rubble foot and a row of small windows are guessed after the
    // alp huts and stables round Davos (grey weathered logs and boards on rubble feet, small windows, roofs of grey
    // slabs).
    id: 'w328504749', name: 'the alp hut at Sertigerstrasse 33',
    exclude: [{ x: 1423.5, z: 7077.6, r: 3 }],
    floor: 267.63, storey: 2.65, base: 266.58, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 270.28, colour: C.greyLogs },
    winUpTo: 270.28,
    parts: [
      { ring: [[1429.22, 7075.58], [1418.14, 7074.7], [1417.8, 7079.98], [1428.89, 7080.69]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1417.97, 276.39, 7077.36, 1429.06, 276.39, 7078.07, 1430.28, 275.14, 7074.66],
        [1430.28, 275.14, 7074.66, 1429.06, 276.39, 7078.07, 1430.06, 276.39, 7078.13],
        [1430.06, 276.39, 7078.13, 1429.06, 276.39, 7078.07, 1429.83, 274.92, 7081.75],
        [1429.06, 276.39, 7078.07, 1417.97, 276.39, 7077.36, 1429.83, 274.92, 7081.75],
        [1429.83, 274.92, 7081.75, 1417.97, 276.39, 7077.36, 1416.74, 274.92, 7080.91],
        [1416.74, 274.92, 7080.91, 1417.97, 276.39, 7077.36, 1416.97, 276.39, 7077.3],
        [1416.97, 276.39, 7077.3, 1417.97, 276.39, 7077.36, 1417.21, 275.07, 7073.62],
        [1417.97, 276.39, 7077.36, 1430.28, 275.14, 7074.66, 1417.21, 275.07, 7073.62]
      ]
    }],
    outline: [[1429.22, 7075.58], [1418.14, 7074.7], [1417.8, 7079.98], [1428.89, 7080.69]],
    doors: [
      { on: [[1417.8, 7079.98], [1428.89, 7080.69]], s: 5.56, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1425.54, 7076.94, 277.29]]
  },
  {
    // A barn of before 1919 at Sertigerstrasse 33.1 beside the alp hut (ridge 277.5; batch 0 of 11/1755/943, 88 m²). No
    // photograph shows it (Mapillary has no views here; no web search could be made this round, the search helper is
    // gone): grey weathered boards over a rubble foot and a hay door are guessed after the barns of the lower Sertig
    // valley (dark boards over a rubble foot, a hay door).
    id: 'w328504750', name: 'the barn at Sertigerstrasse 33.1',
    exclude: [{ x: 1426.6, z: 7065.8, r: 3 }],
    floor: 267.22, storey: 2.84, base: 266.17, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 270.06, colour: C.greyLogs },
    winUpTo: 270.06,
    parts: [
      { ring: [[1432.47, 7062.69], [1422.31, 7060.72], [1420.67, 7068.86], [1431.4, 7070.91]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1432.67, 277.5, 7066.95, 1431.94, 277.5, 7066.81, 1432.04, 275.84, 7071.8],
        [1432.04, 275.84, 7071.8, 1431.94, 277.5, 7066.81, 1419.78, 275.84, 7069.45],
        [1431.94, 277.5, 7066.81, 1421.48, 277.5, 7064.8, 1419.78, 275.84, 7069.45],
        [1419.78, 275.84, 7069.45, 1421.48, 277.5, 7064.8, 1420.75, 277.5, 7064.66],
        [1420.75, 277.5, 7064.66, 1421.48, 277.5, 7064.8, 1421.72, 275.97, 7059.84],
        [1421.72, 275.97, 7059.84, 1421.48, 277.5, 7064.8, 1433.31, 275.98, 7062.09],
        [1421.48, 277.5, 7064.8, 1431.94, 277.5, 7066.81, 1433.31, 275.98, 7062.09],
        [1431.94, 277.5, 7066.81, 1432.67, 277.5, 7066.95, 1433.31, 275.98, 7062.09]
      ]
    }],
    outline: [[1432.47, 7062.69], [1422.31, 7060.72], [1420.67, 7068.86], [1431.4, 7070.91]],
    doors: [
      { on: [[1420.67, 7068.86], [1431.4, 7070.91]], s: 5.46, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A small alp stable of before 1919 at Gaschurnaweg 10.1 (ridge 476.0; batch 0 of 11/1755/957, 46 m²). No photograph
    // shows it (Mapillary has no views here; no web search could be made this round, the search helper is gone): grey
    // weathered boards over a rubble foot and a hay door are guessed after the alp huts and stables round Davos (grey
    // weathered logs and boards on rubble feet, small windows, roofs of grey slabs).
    id: 'w328493067', name: 'the stable at Gaschurnaweg 10.1',
    exclude: [{ x: 1430.6, z: 5587.8, r: 3 }],
    floor: 468.88, storey: 2.77, base: 467.83, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 471.65, colour: C.greyLogs },
    winUpTo: 471.65,
    parts: [
      { ring: [[1435.03, 5589.69], [1431.71, 5583.11], [1426.16, 5585.91], [1429.48, 5592.49]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1427.46, 476.02, 5589.05, 1427.69, 476.02, 5588.94, 1425.82, 474.7, 5585.79],
        [1425.82, 474.7, 5585.79, 1427.69, 476.02, 5588.94, 1431.82, 474.7, 5582.77],
        [1427.69, 476.02, 5588.94, 1433.23, 476.02, 5586.14, 1431.82, 474.7, 5582.77],
        [1431.82, 474.7, 5582.77, 1433.23, 476.02, 5586.14, 1433.46, 476.02, 5586.03],
        [1433.46, 476.02, 5586.03, 1433.23, 476.02, 5586.14, 1435.36, 474.7, 5589.8],
        [1435.36, 474.7, 5589.8, 1433.23, 476.02, 5586.14, 1429.37, 474.7, 5592.83],
        [1433.23, 476.02, 5586.14, 1427.69, 476.02, 5588.94, 1429.37, 474.7, 5592.83],
        [1427.69, 476.02, 5588.94, 1427.46, 476.02, 5589.05, 1429.37, 474.7, 5592.83]
      ]
    }],
    outline: [[1435.03, 5589.69], [1431.71, 5583.11], [1426.16, 5585.91], [1429.48, 5592.49]],
    doors: [
      { on: [[1431.71, 5583.11], [1426.16, 5585.91]], s: 3.11, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[1435.03, 5589.69], [1431.71, 5583.11]], s: 3.69, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An alp hut of before 1919 at Gaschurnaweg 12, the highest of the round (Alphütte in the register, one storey; about
    // 2060 m) (ridge 507.0; batch 0 of 11/1756/958, 114 m²). No photograph shows it (Mapillary has no views here; no web
    // search could be made this round, the search helper is gone): grey weathered logs over a rubble foot and a row of
    // small windows with brown shutters are guessed after the alp huts and stables round Davos (grey weathered logs and
    // boards on rubble feet, small windows, roofs of grey slabs).
    id: 'w328493066', name: 'the alp hut at Gaschurnaweg 12',
    exclude: [{ x: 1505.5, z: 5500.2, r: 3 }],
    floor: 497.83, storey: 3.3, base: 496.78, colour: C.stone, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 501.13, colour: C.greyLogs },
    winUpTo: 501.13,
    parts: [
      { ring: [[1502.6, 5507.27], [1512.89, 5501.84], [1508.32, 5493.18], [1498.03, 5498.61]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1499.88, 507.02, 5503.18, 1500.32, 507.02, 5502.95, 1497.36, 505.13, 5498.4],
        [1497.36, 505.13, 5498.4, 1500.32, 507.02, 5502.95, 1508.53, 505.13, 5492.5],
        [1500.32, 507.02, 5502.95, 1510.61, 507.03, 5497.52, 1508.53, 505.13, 5492.5],
        [1508.53, 505.13, 5492.5, 1510.61, 507.03, 5497.52, 1511.05, 507.03, 5497.29],
        [1511.05, 507.03, 5497.29, 1510.61, 507.03, 5497.52, 1513.57, 505.35, 5502.05],
        [1510.61, 507.03, 5497.52, 1500.32, 507.02, 5502.95, 1513.57, 505.35, 5502.05],
        [1513.57, 505.35, 5502.05, 1500.32, 507.02, 5502.95, 1502.39, 505.35, 5507.94],
        [1500.32, 507.02, 5502.95, 1499.88, 507.02, 5503.18, 1502.39, 505.35, 5507.94]
      ]
    }],
    outline: [[1502.6, 5507.27], [1512.89, 5501.84], [1508.32, 5493.18], [1498.03, 5498.61]],
    doors: [
      { on: [[1508.32, 5493.18], [1498.03, 5498.61]], s: 5.82, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1504.21, 5501.91, 507.93]]
  },
  {
    // A house of 1961–70 at Sertigerstrasse 22 in Sertig Dörfli (Einfamilienhaus in the register, one storey and its
    // attic) of two volumes under their own roofs (ridge 312.1; batches 3 and 2 of 11/1756/938, 178 m²). No photograph
    // shows it (Mapillary has no views here; no web search could be made this round, the search helper is gone): cream
    // render under larch boards, brown shutters and timber balconies to the valley are guessed after the old houses of
    // Sertig Dörfli (whitewashed ground floors under dark logs, shutters, roofs of grey slabs).
    id: 'w328673801', name: 'the house at Sertigerstrasse 22',
    exclude: [{ x: 1621, z: 7649.8, r: 3 }, { x: 1631.3, z: 7653, r: 3 }],
    floor: 302.45, storey: 2.65, base: 301.4, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 305.1, colour: C.larch },
    parts: [
      { ring: [[1626.27, 7651.09], [1617.39, 7656.68], [1613.32, 7650.6], [1625.74, 7642.95], [1627.33, 7645.95], [1627.87, 7646.82]], roof: 0 },
      { ring: [[1631.81, 7647.29], [1629.43, 7648.89], [1627.92, 7646.79], [1624.85, 7648.72], [1631.21, 7659.31], [1637.59, 7655.3]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1629.43, 308.14, 7648.89, 1630.08, 308.15, 7648.45, 1628.96, 308.37, 7648.23],
        [1627.92, 308.87, 7646.79, 1627.34, 309.14, 7645.97, 1627.87, 308.87, 7646.82],
        [1627.87, 308.87, 7646.82, 1627.34, 309.14, 7645.97, 1624.85, 308.87, 7648.72],
        [1627.34, 309.14, 7645.97, 1623.49, 309.14, 7648.4, 1624.85, 308.87, 7648.72],
        [1624.85, 308.87, 7648.72, 1623.49, 309.14, 7648.4, 1626.27, 308.1, 7651.09],
        [1623.49, 309.14, 7648.4, 1615.3, 309.14, 7653.56, 1626.27, 308.1, 7651.09],
        [1626.79, 307.82, 7651.94, 1626.27, 308.1, 7651.09, 1617.09, 307.82, 7658.05],
        [1626.27, 308.1, 7651.09, 1615.3, 309.14, 7653.56, 1617.09, 307.82, 7658.05],
        [1617.09, 307.82, 7658.05, 1615.3, 309.14, 7653.56, 1614.45, 309.14, 7654.09],
        [1614.45, 309.14, 7654.09, 1615.3, 309.14, 7653.56, 1611.92, 307.86, 7650.29],
        [1615.3, 309.14, 7653.56, 1623.49, 309.14, 7648.4, 1611.92, 307.86, 7650.29],
        [1623.49, 309.14, 7648.4, 1627.34, 309.14, 7645.97, 1611.92, 307.86, 7650.29],
        [1626.13, 307.97, 7641.54, 1611.92, 307.86, 7650.29, 1628.19, 309.14, 7645.44],
        [1611.92, 307.86, 7650.29, 1627.34, 309.14, 7645.97, 1628.19, 309.14, 7645.44],
        [1627.34, 309.14, 7645.97, 1627.92, 308.87, 7646.79, 1628.19, 309.14, 7645.44],
        [1627.92, 308.87, 7646.79, 1628.96, 308.37, 7648.23, 1628.19, 309.14, 7645.44],
        [1628.96, 308.37, 7648.23, 1630.08, 308.15, 7648.45, 1628.19, 309.14, 7645.44]
      ]
    }, {
      skin: 'roof',
      tris: [
        [1632.05, 310.29, 7645.93, 1634.76, 312.1, 7651.38, 1635.61, 312.1, 7650.85],
        [1635.61, 312.1, 7650.85, 1634.76, 312.1, 7651.38, 1639.03, 310.23, 7655.57],
        [1639.03, 310.23, 7655.57, 1634.76, 312.1, 7651.38, 1630.88, 310.23, 7660.71],
        [1634.76, 312.1, 7651.38, 1628.73, 312.1, 7655.19, 1630.88, 310.23, 7660.71],
        [1630.88, 310.23, 7660.71, 1628.73, 312.1, 7655.19, 1627.88, 312.1, 7655.72],
        [1627.88, 312.1, 7655.72, 1628.73, 312.1, 7655.19, 1623.49, 309.55, 7648.4],
        [1628.19, 309.55, 7645.44, 1627.34, 309.55, 7645.97, 1629.68, 310.31, 7647.52],
        [1627.34, 309.55, 7645.97, 1623.49, 309.55, 7648.4, 1629.68, 310.31, 7647.52],
        [1623.49, 309.55, 7648.4, 1628.73, 312.1, 7655.19, 1629.68, 310.31, 7647.52],
        [1628.73, 312.1, 7655.19, 1634.76, 312.1, 7651.38, 1629.68, 310.31, 7647.52],
        [1634.76, 312.1, 7651.38, 1632.05, 310.29, 7645.93, 1629.68, 310.31, 7647.52]
      ]
    }],
    outline: [[1627.87, 7646.82], [1627.33, 7645.95], [1625.74, 7642.95], [1613.32, 7650.6], [1617.39, 7656.68], [1626.27, 7651.09], [1631.21, 7659.31], [1637.59, 7655.3], [1631.81, 7647.29], [1629.43, 7648.89], [1627.92, 7646.79]],
    balconies: [
      { on: [[1613.32, 7650.6], [1617.39, 7656.68]], s0: 0.5, s1: 6.75, floors: [305.1], depth: 1.3, rail: 'timber' },
      { on: [[1624.85, 7648.72], [1631.21, 7659.31]], s0: 3, s1: 11.75, floors: [305.1, 307.75], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1627.33, 7645.95], [1625.74, 7642.95]], s: 1.7, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1619.74, 7651.82, 310.04]]
  },
  {
    // A house of 1919–45 at Sertigerstrasse 22a in Sertig Dörfli (one storey and its attic in the register) (ridge 310.7;
    // batch 4 of 11/1756/937, 144 m²). No photograph shows it (Mapillary has no views here; no web search could be made
    // this round, the search helper is gone): a whitewashed ground floor under dark logs, green shutters and a timber
    // balcony to the valley are guessed after the old houses of Sertig Dörfli (whitewashed ground floors under dark logs,
    // shutters, roofs of grey slabs).
    id: 'w328673803', name: 'the house at Sertigerstrasse 22a',
    exclude: [{ x: 1632.7, z: 7692.4, r: 3 }],
    floor: 300.76, storey: 3.3, base: 299.71, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 304.06, colour: C.logs },
    parts: [
      { ring: [[1639.5, 7690.49], [1635.64, 7684.3], [1633.63, 7685.66], [1632.99, 7684.64], [1626.45, 7688.72], [1627.61, 7690.86], [1625.56, 7692.14], [1630.34, 7699.8], [1632.63, 7698.37], [1633.64, 7700.36], [1639.85, 7696.49], [1637.15, 7692.39]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1637.46, 310.67, 7699.16, 1636.94, 310.67, 7698.31, 1633.25, 308.84, 7701.79],
        [1633.25, 308.84, 7701.79, 1636.94, 310.67, 7698.31, 1632.24, 308.91, 7699.8],
        [1624.19, 307.95, 7691.82, 1630.02, 307.95, 7701.18, 1626.28, 308.86, 7690.51],
        [1630.02, 307.95, 7701.18, 1632.24, 308.91, 7699.8, 1626.28, 308.86, 7690.51],
        [1632.24, 308.91, 7699.8, 1636.94, 310.67, 7698.31, 1626.28, 308.86, 7690.51],
        [1636.94, 310.67, 7698.31, 1629.69, 310.67, 7686.7, 1626.28, 308.86, 7690.51],
        [1626.28, 308.86, 7690.51, 1629.69, 310.67, 7686.7, 1625.13, 308.92, 7688.37],
        [1625.13, 308.92, 7688.37, 1629.69, 310.67, 7686.7, 1629.16, 310.67, 7685.85],
        [1629.16, 310.67, 7685.85, 1629.69, 310.67, 7686.7, 1633.31, 308.75, 7683.26],
        [1633.31, 308.75, 7683.26, 1629.69, 310.67, 7686.7, 1633.93, 308.75, 7684.25],
        [1635.94, 307.8, 7682.89, 1633.93, 308.75, 7684.25, 1640.81, 307.8, 7690.71],
        [1640.81, 307.8, 7690.71, 1633.93, 308.75, 7684.25, 1638.48, 308.97, 7692.6],
        [1633.93, 308.75, 7684.25, 1629.69, 310.67, 7686.7, 1638.48, 308.97, 7692.6],
        [1629.69, 310.67, 7686.7, 1636.94, 310.67, 7698.31, 1638.48, 308.97, 7692.6],
        [1638.48, 308.97, 7692.6, 1636.94, 310.67, 7698.31, 1641.25, 308.92, 7696.8],
        [1636.94, 310.67, 7698.31, 1637.46, 310.67, 7699.16, 1641.25, 308.92, 7696.8]
      ]
    }],
    outline: [[1639.5, 7690.49], [1635.64, 7684.3], [1633.63, 7685.66], [1632.99, 7684.64], [1626.45, 7688.72], [1627.61, 7690.86], [1625.56, 7692.14], [1630.34, 7699.8], [1632.63, 7698.37], [1633.64, 7700.36], [1639.85, 7696.49], [1637.15, 7692.39]],
    balconies: [
      { on: [[1625.56, 7692.14], [1630.34, 7699.8]], s0: 0.5, s1: 8.5, floors: [304.06], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1639.5, 7690.49], [1635.64, 7684.3]], s: 3.65, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1635.32, 7694.03, 311.57]]
  },
  {
    // The small reformed church of Sertig Dörfli at Sertigerstrasse 24a (before 1919 in the register): its nave and the
    // round tower at its south-west end under a pointed cone, as the survey has them (ridge 315.3; batches 3 and 1 of
    // 11/1756/937, 117 m²). Mapillary has no views here and the web search could not be made this round (the search helper
    // is gone): white render, a row of windows, a roof of grey slabs and the door to the lane are guessed after the old
    // churches of the Davos valleys.
    id: 'w328673784', name: 'the church of Sertig',
    exclude: [{ x: 1635.6, z: 7764.2, r: 3 }, { x: 1638.2, z: 7761, r: 3 }],
    floor: 298.09, storey: 3.15, base: 297.04, colour: C.white, shutters: SHUTTERS.none, bay: 1.5, plinth: 0.35,
    winUpTo: 301.24,
    parts: [
      { ring: [[1635.64, 7767.38], [1634.86, 7767.3], [1634.11, 7767.04], [1633.46, 7766.59], [1632.94, 7766], [1632.58, 7765.3], [1632.4, 7764.53], [1632.43, 7763.74], [1632.65, 7762.98], [1633.05, 7762.3], [1633.61, 7761.74], [1634.29, 7761.33], [1635.04, 7761.11], [1635.83, 7761.09], [1636.6, 7761.26], [1637.36, 7761.66], [1637.9, 7762.14], [1638.35, 7762.79], [1638.61, 7763.53], [1638.69, 7764.32], [1638.57, 7765.1], [1638.25, 7765.83], [1637.77, 7766.45], [1637.15, 7766.94]], roof: 0 },
      { ring: [[1636.71, 7767.86], [1644.89, 7759.42], [1639.61, 7754.3], [1631.43, 7762.74]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1637.9, 310.39, 7762.14, 1635.54, 315.32, 7764.23, 1638.35, 310.39, 7762.79],
        [1638.35, 310.39, 7762.79, 1635.54, 315.32, 7764.23, 1638.61, 310.39, 7763.53],
        [1638.61, 310.39, 7763.53, 1635.54, 315.32, 7764.23, 1638.69, 310.39, 7764.32],
        [1638.69, 310.39, 7764.32, 1635.54, 315.32, 7764.23, 1638.57, 310.39, 7765.1],
        [1638.57, 310.39, 7765.1, 1635.54, 315.32, 7764.23, 1638.25, 310.39, 7765.83],
        [1638.25, 310.39, 7765.83, 1635.54, 315.32, 7764.23, 1637.77, 310.39, 7766.45],
        [1637.77, 310.39, 7766.45, 1635.54, 315.32, 7764.23, 1637.15, 310.39, 7766.94],
        [1637.15, 310.39, 7766.94, 1635.54, 315.32, 7764.23, 1636.42, 310.41, 7767.25],
        [1636.42, 310.41, 7767.25, 1635.54, 315.32, 7764.23, 1635.64, 310.39, 7767.38],
        [1635.64, 310.39, 7767.38, 1635.54, 315.32, 7764.23, 1634.86, 310.39, 7767.3],
        [1634.86, 310.39, 7767.3, 1635.54, 315.32, 7764.23, 1634.11, 310.39, 7767.04],
        [1634.11, 310.39, 7767.04, 1635.54, 315.32, 7764.23, 1633.46, 310.39, 7766.59],
        [1633.46, 310.39, 7766.59, 1635.54, 315.32, 7764.23, 1632.94, 310.39, 7766],
        [1632.94, 310.39, 7766, 1635.54, 315.32, 7764.23, 1632.58, 310.39, 7765.3],
        [1632.58, 310.39, 7765.3, 1635.54, 315.32, 7764.23, 1632.4, 310.39, 7764.53],
        [1632.4, 310.39, 7764.53, 1635.54, 315.32, 7764.23, 1632.43, 310.39, 7763.74],
        [1632.43, 310.39, 7763.74, 1635.54, 315.32, 7764.23, 1632.65, 310.39, 7762.98],
        [1632.65, 310.39, 7762.98, 1635.54, 315.32, 7764.23, 1633.05, 310.39, 7762.3],
        [1633.05, 310.39, 7762.3, 1635.54, 315.32, 7764.23, 1633.61, 310.39, 7761.74],
        [1633.61, 310.39, 7761.74, 1635.54, 315.32, 7764.23, 1634.29, 310.39, 7761.33],
        [1634.29, 310.39, 7761.33, 1635.54, 315.32, 7764.23, 1635.04, 310.39, 7761.11],
        [1635.04, 310.39, 7761.11, 1635.54, 315.32, 7764.23, 1635.83, 310.39, 7761.09],
        [1635.83, 310.39, 7761.09, 1635.54, 315.32, 7764.23, 1636.6, 310.39, 7761.26],
        [1636.6, 310.39, 7761.26, 1635.54, 315.32, 7764.23, 1637.31, 310.39, 7761.62],
        [1635.54, 315.32, 7764.23, 1637.9, 310.39, 7762.14, 1637.31, 310.39, 7761.62],
        [1637.45, 310, 7761.41, 1637.31, 310.39, 7761.62, 1638.09, 310, 7761.97],
        [1637.31, 310.39, 7761.62, 1637.9, 310.39, 7762.14, 1638.09, 310, 7761.97],
        [1638.09, 310, 7761.97, 1637.9, 310.39, 7762.14, 1638.57, 310, 7762.68],
        [1637.9, 310.39, 7762.14, 1638.35, 310.39, 7762.79, 1638.57, 310, 7762.68],
        [1638.35, 310.39, 7762.79, 1638.61, 310.39, 7763.53, 1638.57, 310, 7762.68],
        [1638.57, 310, 7762.68, 1638.61, 310.39, 7763.53, 1638.86, 310, 7763.48],
        [1638.61, 310.39, 7763.53, 1638.69, 310.39, 7764.32, 1638.86, 310, 7763.48],
        [1638.86, 310, 7763.48, 1638.69, 310.39, 7764.32, 1638.94, 310, 7764.33],
        [1638.94, 310, 7764.33, 1638.69, 310.39, 7764.32, 1638.81, 310, 7765.17],
        [1638.69, 310.39, 7764.32, 1638.57, 310.39, 7765.1, 1638.81, 310, 7765.17],
        [1638.57, 310.39, 7765.1, 1638.25, 310.39, 7765.83, 1638.81, 310, 7765.17],
        [1638.81, 310, 7765.17, 1638.25, 310.39, 7765.83, 1638.47, 310, 7765.96],
        [1638.25, 310.39, 7765.83, 1637.77, 310.39, 7766.45, 1638.47, 310, 7765.96],
        [1638.47, 310, 7765.96, 1637.77, 310.39, 7766.45, 1637.95, 310, 7766.63],
        [1637.95, 310, 7766.63, 1637.77, 310.39, 7766.45, 1637.28, 310, 7767.15],
        [1637.77, 310.39, 7766.45, 1637.15, 310.39, 7766.94, 1637.28, 310, 7767.15],
        [1637.28, 310, 7767.15, 1637.15, 310.39, 7766.94, 1636.49, 310, 7767.49],
        [1637.15, 310.39, 7766.94, 1636.42, 310.41, 7767.25, 1636.49, 310, 7767.49],
        [1636.42, 310.41, 7767.25, 1635.64, 310.39, 7767.38, 1636.49, 310, 7767.49],
        [1636.49, 310, 7767.49, 1635.64, 310.39, 7767.38, 1635.65, 310, 7767.63],
        [1635.65, 310, 7767.63, 1635.64, 310.39, 7767.38, 1634.8, 310, 7767.55],
        [1635.64, 310.39, 7767.38, 1634.86, 310.39, 7767.3, 1634.8, 310, 7767.55],
        [1634.8, 310, 7767.55, 1634.86, 310.39, 7767.3, 1634, 310, 7767.26],
        [1634.86, 310.39, 7767.3, 1634.11, 310.39, 7767.04, 1634, 310, 7767.26],
        [1634, 310, 7767.26, 1634.11, 310.39, 7767.04, 1633.29, 310, 7766.78],
        [1634.11, 310.39, 7767.04, 1633.46, 310.39, 7766.59, 1633.29, 310, 7766.78],
        [1633.29, 310, 7766.78, 1633.46, 310.39, 7766.59, 1632.73, 310, 7766.14],
        [1633.46, 310.39, 7766.59, 1632.94, 310.39, 7766, 1632.73, 310, 7766.14],
        [1632.94, 310.39, 7766, 1632.58, 310.39, 7765.3, 1632.73, 310, 7766.14],
        [1632.73, 310, 7766.14, 1632.58, 310.39, 7765.3, 1632.34, 310, 7765.38],
        [1632.58, 310.39, 7765.3, 1632.4, 310.39, 7764.53, 1632.34, 310, 7765.38],
        [1632.34, 310, 7765.38, 1632.4, 310.39, 7764.53, 1632.15, 310, 7764.55],
        [1632.15, 310, 7764.55, 1632.4, 310.39, 7764.53, 1632.18, 310, 7763.7],
        [1632.4, 310.39, 7764.53, 1632.43, 310.39, 7763.74, 1632.18, 310, 7763.7],
        [1632.43, 310.39, 7763.74, 1632.65, 310.39, 7762.98, 1632.18, 310, 7763.7],
        [1632.18, 310, 7763.7, 1632.65, 310.39, 7762.98, 1632.41, 310, 7762.88],
        [1632.41, 310, 7762.88, 1632.65, 310.39, 7762.98, 1632.85, 310, 7762.14],
        [1632.65, 310.39, 7762.98, 1633.05, 310.39, 7762.3, 1632.85, 310, 7762.14],
        [1632.85, 310, 7762.14, 1633.05, 310.39, 7762.3, 1633.45, 310, 7761.54],
        [1633.05, 310.39, 7762.3, 1633.61, 310.39, 7761.74, 1633.45, 310, 7761.54],
        [1633.45, 310, 7761.54, 1633.61, 310.39, 7761.74, 1634.18, 310, 7761.1],
        [1633.61, 310.39, 7761.74, 1634.29, 310.39, 7761.33, 1634.18, 310, 7761.1],
        [1634.18, 310, 7761.1, 1634.29, 310.39, 7761.33, 1635, 310, 7760.86],
        [1634.29, 310.39, 7761.33, 1635.04, 310.39, 7761.11, 1635, 310, 7760.86],
        [1635, 310, 7760.86, 1635.04, 310.39, 7761.11, 1635.86, 310, 7760.84],
        [1635.04, 310.39, 7761.11, 1635.83, 310.39, 7761.09, 1635.86, 310, 7760.84],
        [1635.86, 310, 7760.84, 1635.83, 310.39, 7761.09, 1636.69, 310, 7761.02],
        [1635.83, 310.39, 7761.09, 1636.6, 310.39, 7761.26, 1636.69, 310, 7761.02],
        [1636.6, 310.39, 7761.26, 1637.31, 310.39, 7761.62, 1636.69, 310, 7761.02],
        [1637.31, 310.39, 7761.62, 1637.45, 310, 7761.41, 1636.69, 310, 7761.02]
      ]
    }, {
      skin: 'slate',
      tris: [
        [1635.48, 306.27, 7767.36, 1636.72, 304.14, 7768.56, 1635.64, 306.12, 7767.38],
        [1635.64, 306.12, 7767.38, 1636.72, 304.14, 7768.56, 1636.14, 305.75, 7767.3],
        [1636.14, 305.75, 7767.3, 1636.72, 304.14, 7768.56, 1636.38, 305.56, 7767.26],
        [1636.38, 305.56, 7767.26, 1636.72, 304.14, 7768.56, 1637.15, 305.16, 7766.94],
        [1637.15, 305.16, 7766.94, 1636.72, 304.14, 7768.56, 1637.77, 305.02, 7766.45],
        [1637.77, 305.02, 7766.45, 1636.72, 304.14, 7768.56, 1638.25, 305.13, 7765.83],
        [1638.35, 307.66, 7762.79, 1642.13, 309.5, 7756.75, 1637.9, 308.61, 7762.14],
        [1637.9, 308.61, 7762.14, 1642.13, 309.5, 7756.75, 1637.36, 309.5, 7761.66],
        [1637.36, 309.5, 7761.66, 1642.13, 309.5, 7756.75, 1637.31, 309.4, 7761.62],
        [1637.31, 309.4, 7761.62, 1642.13, 309.5, 7756.75, 1636.6, 308.39, 7761.26],
        [1636.6, 308.39, 7761.26, 1642.13, 309.5, 7756.75, 1635.83, 307.5, 7761.09],
        [1632.41, 307.27, 7764.38, 1632.43, 306.69, 7763.74, 1630.73, 304.14, 7762.75],
        [1632.43, 306.69, 7763.74, 1632.43, 306.67, 7763.71, 1630.73, 304.14, 7762.75],
        [1632.43, 306.67, 7763.71, 1632.65, 306.19, 7762.98, 1630.73, 304.14, 7762.75],
        [1632.65, 306.19, 7762.98, 1633.05, 305.94, 7762.3, 1630.73, 304.14, 7762.75],
        [1633.05, 305.94, 7762.3, 1633.6, 305.96, 7761.74, 1630.73, 304.14, 7762.75],
        [1630.73, 304.14, 7762.75, 1633.6, 305.96, 7761.74, 1639.6, 304.14, 7753.6],
        [1633.6, 305.96, 7761.74, 1634.29, 306.24, 7761.33, 1639.6, 304.14, 7753.6],
        [1634.29, 306.24, 7761.33, 1635.04, 306.76, 7761.11, 1639.6, 304.14, 7753.6],
        [1635.04, 306.76, 7761.11, 1635.83, 307.5, 7761.09, 1639.6, 304.14, 7753.6],
        [1635.83, 307.5, 7761.09, 1642.13, 309.5, 7756.75, 1639.6, 304.14, 7753.6],
        [1639.6, 304.14, 7753.6, 1642.13, 309.5, 7756.75, 1642.48, 309.5, 7756.39],
        [1642.48, 309.5, 7756.39, 1642.13, 309.5, 7756.75, 1645.6, 304.14, 7759.41],
        [1642.13, 309.5, 7756.75, 1638.35, 307.66, 7762.79, 1645.6, 304.14, 7759.41],
        [1638.35, 307.66, 7762.79, 1638.61, 306.78, 7763.53, 1645.6, 304.14, 7759.41],
        [1638.61, 306.78, 7763.53, 1638.69, 306.04, 7764.32, 1645.6, 304.14, 7759.41],
        [1638.69, 306.04, 7764.32, 1638.57, 305.48, 7765.1, 1645.6, 304.14, 7759.41],
        [1638.57, 305.48, 7765.1, 1638.25, 305.13, 7765.83, 1645.6, 304.14, 7759.41],
        [1638.25, 305.13, 7765.83, 1636.72, 304.14, 7768.56, 1645.6, 304.14, 7759.41]
      ]
    }],
    outline: [[1636.71, 7767.86], [1644.89, 7759.42], [1639.61, 7754.3], [1631.43, 7762.74], [1632.44, 7763.72], [1632.4, 7764.53], [1632.58, 7765.3], [1632.94, 7766], [1633.46, 7766.59], [1634.11, 7767.04], [1634.86, 7767.3], [1635.64, 7767.38], [1636.08, 7767.25]],
    doors: [
      { on: [[1644.89, 7759.42], [1639.61, 7754.3]], s: 3.68, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // An old house of before 1919 at Sertigerstrasse 24 in Sertig Dörfli (Einfamilienhaus in the register, two storeys)
    // (ridge 310.1; batch 5 of 11/1756/937, 140 m²). No photograph shows it (Mapillary has no views here; no web search
    // could be made this round, the search helper is gone): a whitewashed stone ground floor under dark logs, green
    // shutters and a carved balcony to the valley are guessed after the old houses of Sertig Dörfli (whitewashed ground
    // floors under dark logs, shutters, roofs of grey slabs).
    id: 'w328673786', name: 'the house at Sertigerstrasse 24',
    exclude: [{ x: 1648.7, z: 7733.9, r: 3 }],
    floor: 300.7, storey: 3.3, base: 299.65, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 304, colour: C.logs },
    parts: [
      { ring: [[1650.3, 7740.32], [1654.14, 7737.97], [1653.11, 7736.29], [1657.51, 7733.59], [1653.16, 7726.49], [1644.46, 7731.59], [1643.74, 7730.42], [1639.8, 7732.83], [1644.98, 7741.28], [1649.27, 7738.65]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1655.33, 310.12, 7730.02, 1642.79, 310.12, 7737.71, 1650.18, 309.43, 7735.89],
        [1652.19, 309.43, 7739.16, 1650.18, 309.43, 7735.89, 1649.32, 308.85, 7738.72],
        [1650.18, 309.43, 7735.89, 1642.79, 310.12, 7737.71, 1649.32, 308.85, 7738.72],
        [1649.66, 308.65, 7739.28, 1649.32, 308.85, 7738.72, 1644.73, 308.65, 7742.31],
        [1649.32, 308.85, 7738.72, 1642.79, 310.12, 7737.71, 1644.73, 308.65, 7742.31],
        [1644.73, 308.65, 7742.31, 1642.79, 310.12, 7737.71, 1642.15, 310.12, 7738.11],
        [1642.15, 310.12, 7738.11, 1642.79, 310.12, 7737.71, 1638.77, 307.96, 7732.58],
        [1643.99, 307.96, 7729.39, 1638.77, 307.96, 7732.58, 1644.72, 308.43, 7730.58],
        [1638.77, 307.96, 7732.58, 1642.79, 310.12, 7737.71, 1644.72, 308.43, 7730.58],
        [1642.79, 310.12, 7737.71, 1655.33, 310.12, 7730.02, 1644.72, 308.43, 7730.58],
        [1644.72, 308.43, 7730.58, 1655.33, 310.12, 7730.02, 1653.42, 308.49, 7725.48],
        [1653.42, 308.49, 7725.48, 1655.33, 310.12, 7730.02, 1655.97, 310.12, 7729.64],
        [1655.97, 310.12, 7729.64, 1655.33, 310.12, 7730.02, 1658.54, 308.65, 7733.84],
        [1653.5, 308.65, 7736.93, 1658.54, 308.65, 7733.84, 1653.16, 308.84, 7736.38],
        [1658.54, 308.65, 7733.84, 1655.33, 310.12, 7730.02, 1653.16, 308.84, 7736.38],
        [1655.33, 310.12, 7730.02, 1650.18, 309.43, 7735.89, 1653.16, 308.84, 7736.38],
        [1650.18, 309.43, 7735.89, 1652.19, 309.43, 7739.16, 1653.16, 308.84, 7736.38],
        [1653.11, 308.84, 7736.29, 1653.16, 308.84, 7736.38, 1653.75, 308.65, 7735.9],
        [1653.75, 308.65, 7735.9, 1653.16, 308.84, 7736.38, 1655.17, 308.65, 7738.22],
        [1653.16, 308.84, 7736.38, 1652.19, 309.43, 7739.16, 1655.17, 308.65, 7738.22],
        [1655.17, 308.65, 7738.22, 1652.19, 309.43, 7739.16, 1652.58, 309.43, 7739.8],
        [1652.58, 309.43, 7739.8, 1652.19, 309.43, 7739.16, 1650.05, 308.65, 7741.35],
        [1652.19, 309.43, 7739.16, 1649.32, 308.85, 7738.72, 1650.05, 308.65, 7741.35],
        [1650.05, 308.65, 7741.35, 1649.32, 308.85, 7738.72, 1648.63, 308.65, 7739.04],
        [1649.32, 308.85, 7738.72, 1649.27, 308.85, 7738.65, 1648.63, 308.65, 7739.04]
      ]
    }],
    outline: [[1650.3, 7740.32], [1654.14, 7737.97], [1653.11, 7736.29], [1657.51, 7733.59], [1653.16, 7726.49], [1644.46, 7731.59], [1643.74, 7730.42], [1639.8, 7732.83], [1644.98, 7741.28], [1649.27, 7738.65]],
    balconies: [
      { on: [[1639.8, 7732.83], [1644.98, 7741.28]], s0: 0.5, s1: 9.25, floors: [304], depth: 1.1, rail: 'carved' },
      { on: [[1639.8, 7732.83], [1644.98, 7741.28]], s0: 4.75, s1: 6.75, floors: [307.3], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[1653.11, 7736.29], [1657.51, 7733.59]], s: 2.58, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1647.46, 7735.91, 311.02]]
  }
];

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
  litzi: [615, 156, 5555, 566, 162, 5576],
  wyti: [655, 162, 5235, 608, 152, 5205],
  rueti: [760, 184, 5440, 715, 158, 5470],
  gaschurna: [1010, 261, 5775, 966, 247, 5812],
  gspan: [1095, 247, 6265, 1050, 234, 6235],
  baebi: [1300, 236, 6610, 1345, 234, 6680],
  witialp: [1160, 424, 5040, 1230, 442, 5010],
  doerfli: [1668, 307, 7795, 1636, 303, 7760]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
