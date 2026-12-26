// The alp huts, stables, farmhouses and inns of the high side valleys of Davos (js/chueealp.js), grouped by hamlet or alp:
// in the upper Sertig by the Sutzi the alp huts and the stable at Sertigerstrasse 48.2–54; the long alp stable on the
// Chüealp; the Hirtenhütte Rhinertäli; in the Dischma the farmhouses, huts and barns of Gadme (Dischmastrasse 88–98) and
// Am Rin (100–110), the house at 114, the Alpbeiz Wisenalp with its stables and the Jagdhütte below it (125–127), the houses
// and barns of the Bächwis (116) and the Alpwise (118–120), the farmhouse and stables under the Jenatschenalp (124–124a),
// the hut and stables of the Schürlialp (126–126b), and at Dürrboden the Berggasthaus, its farmhouses, huts and stables
// (128–134); over the pass the Chamanna da Grialetsch CAS: the round's buildings (yh-a … yh-zu) by hand in one module.
// Each its surveyed volumes, its roofs and its look. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
//
// Photographs: Mapillary has no views of any of them, and the web image search could not be run this round (its helper was
// gone), so every look here is guessed after its hamlet's or alp's style (said at each house); the shapes and heights are
// the survey's.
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
// The names on the walls (the quarter's canvas atlas, js/chueealp.js paints its cells): the inns' and the hut's
export const ATLAS_SIZE = [1024, 256];
export const ATLAS = { duerrboden: [0, 0, 1024, 86], wisenalp: [0, 86, 1024, 85], grialetsch: [0, 171, 1024, 85] };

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
    // An alp hut of 1919–45 at Sertigerstrasse 52 in the upper Sertig by the Sutzi (two storeys in the Swiss building
    // register; ridge 353.7; batch 2 of 11/1759/924, 52 m²). No photograph shows it (Mapillary has no views here, and no
    // web image search could be run this round): silver-grey logs over a whitewashed rubble ground floor, two rows of
    // small windows and a roof of grey slabs are guessed after the alp huts and stables of the upper Sertig (silver-grey
    // logs and dark boards on whitewashed rubble feet, small windows, roofs of grey slabs).
    id: 'w328506535', name: 'the Alphütte at Sertigerstrasse 52',
    exclude: [{ x: 2065.6, z: 9114.5, r: 3 }],
    floor: 347.67, storey: 3.3, base: 346.62, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 350.97, colour: C.greyLogs },
    winUpTo: 354.27,
    parts: [
      { ring: [[2067.14, 9113.99], [2064.89, 9109.79], [2062.49, 9111.09], [2060.01, 9112.88], [2063.53, 9119.38], [2071.11, 9115.02], [2069.73, 9112.47]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [2066.11, 353.7, 9117.9, 2062.44, 353.7, 9111.13, 2058.71, 352.15, 9112.58],
        [2058.71, 352.15, 9112.58, 2062.44, 353.7, 9111.13, 2061.96, 353.7, 9110.24],
        [2061.96, 353.7, 9110.24, 2062.44, 353.7, 9111.13, 2065.3, 352.3, 9108.43],
        [2065.3, 352.3, 9108.43, 2062.44, 353.7, 9111.13, 2067.53, 352.31, 9112.6],
        [2062.44, 353.7, 9111.13, 2066.11, 353.7, 9117.9, 2067.53, 352.31, 9112.6],
        [2070.11, 351.2, 9111.09, 2067.53, 352.31, 9112.6, 2072.45, 351.2, 9115.4],
        [2067.53, 352.31, 9112.6, 2066.11, 353.7, 9117.9, 2072.45, 351.2, 9115.4],
        [2072.45, 351.2, 9115.4, 2066.11, 353.7, 9117.9, 2066.59, 353.7, 9118.78],
        [2066.59, 353.7, 9118.78, 2066.11, 353.7, 9117.9, 2063.14, 352.15, 9120.76],
        [2066.11, 353.7, 9117.9, 2058.71, 352.15, 9112.58, 2063.14, 352.15, 9120.76]
      ]
    }],
    outline: [[2067.14, 9113.99], [2064.89, 9109.79], [2062.49, 9111.09], [2060.01, 9112.88], [2063.53, 9119.38], [2071.11, 9115.02], [2069.73, 9112.47]],
    doors: [
      { on: [[2067.14, 9113.99], [2064.89, 9109.79]], s: 2.38, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[2062.79, 9113.66, 354.6]]
  },
  {
    // An alp hut of before 1919 at Sertigerstrasse 54 (one storey in the Swiss building register) under a flat-pitched
    // roof (ridge 354.8; batch 3 of 11/1759/924, 49 m²); the survey's roof lying at the ground without walls beside it (an
    // earth cellar, in no list and without an OpenStreetMap building) is taken out, nothing drawn. No photograph shows it
    // (Mapillary has no views here, and no web image search could be run this round): silver-grey logs over a rubble
    // ground floor and a row of small windows are guessed after the alp huts and stables of the upper Sertig (silver-grey
    // logs and dark boards on whitewashed rubble feet, small windows, roofs of grey slabs).
    id: 'w328506534', name: 'the Alphütte at Sertigerstrasse 54',
    exclude: [{ x: 2073.9, z: 9122, r: 3 }, { x: 2066.9, z: 9125.9, r: 3 }],
    floor: 347.2, storey: 3.2, base: 346.15, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 350.4, colour: C.greyLogs },
    winUpTo: 350.4,
    parts: [
      { ring: [[2070.44, 9126.66], [2079.56, 9121.6], [2077.25, 9117.45], [2068.14, 9122.51]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [2068.49, 354.81, 9125.21, 2069.37, 354.81, 9124.72, 2066.78, 353.63, 9122.12],
        [2066.78, 353.63, 9122.12, 2069.37, 354.81, 9124.72, 2077.63, 353.63, 9116.09],
        [2069.37, 354.81, 9124.72, 2078.48, 354.81, 9119.66, 2077.63, 353.63, 9116.09],
        [2077.63, 353.63, 9116.09, 2078.48, 354.81, 9119.66, 2079.35, 354.81, 9119.17],
        [2079.35, 354.81, 9119.17, 2078.48, 354.81, 9119.66, 2080.92, 353.63, 9121.99],
        [2080.92, 353.63, 9121.99, 2078.48, 354.81, 9119.66, 2070.06, 353.63, 9128.02],
        [2078.48, 354.81, 9119.66, 2069.37, 354.81, 9124.72, 2070.06, 353.63, 9128.02],
        [2069.37, 354.81, 9124.72, 2068.49, 354.81, 9125.21, 2070.06, 353.63, 9128.02]
      ]
    }],
    outline: [[2070.44, 9126.66], [2079.56, 9121.6], [2077.25, 9117.45], [2068.14, 9122.51]],
    doors: [
      { on: [[2079.56, 9121.6], [2077.25, 9117.45]], s: 2.37, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[2072.73, 9123.88, 355.71]]
  },
  {
    // The alp's stable of before 1919 at Sertigerstrasse 48.2 (ridge 355.8; batch 4 of 11/1759/924, 210 m²). No photograph
    // shows it (Mapillary has no views here, and no web image search could be run this round): dark boards over a
    // whitewashed rubble foot with a row of small stable windows and a hay door are guessed after the alp huts and stables
    // of the upper Sertig (silver-grey logs and dark boards on whitewashed rubble feet, small windows, roofs of grey
    // slabs).
    id: 'w328506532', name: 'the stable at Sertigerstrasse 48.2',
    exclude: [{ x: 2087.6, z: 9140.2, r: 3 }],
    floor: 346.65, storey: 2.7, base: 345.6, colour: C.offWhite, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 349.35, colour: C.barn },
    winUpTo: 349.35,
    parts: [
      { ring: [[2097.77, 9141.73], [2091.1, 9130.43], [2077.45, 9138.79], [2084.13, 9150.11]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [2091.68, 355.82, 9145.48, 2085, 355.82, 9134.17, 2076.43, 352.13, 9138.54],
        [2076.43, 352.13, 9138.54, 2085, 355.82, 9134.17, 2084.62, 355.82, 9133.52],
        [2084.62, 355.82, 9133.52, 2085, 355.82, 9134.17, 2091.36, 353.24, 9129.39],
        [2091.36, 353.24, 9129.39, 2085, 355.82, 9134.17, 2098.79, 353.24, 9141.98],
        [2085, 355.82, 9134.17, 2091.68, 355.82, 9145.48, 2098.79, 353.24, 9141.98],
        [2098.79, 353.24, 9141.98, 2091.68, 355.82, 9145.48, 2092.06, 355.82, 9146.12],
        [2092.06, 355.82, 9146.12, 2091.68, 355.82, 9145.48, 2083.87, 352.13, 9151.14],
        [2091.68, 355.82, 9145.48, 2076.43, 352.13, 9138.54, 2083.87, 352.13, 9151.14]
      ]
    }],
    outline: [[2097.77, 9141.73], [2091.1, 9130.43], [2077.45, 9138.79], [2084.13, 9150.11]],
    doors: [
      { on: [[2097.77, 9141.73], [2091.1, 9130.43]], s: 6.56, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[2084.13, 9150.11], [2097.77, 9141.73]], s: 8, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An alp house of before 1919 at Sertigerstrasse 50 (two storeys in the Swiss building register; ridge 354.5; batch 5
    // of 11/1759/924, 147 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run
    // this round): a whitewashed rubble ground floor under dark logs, brown shutters and a carved balcony to the valley
    // are guessed after the alp huts and stables of the upper Sertig (silver-grey logs and dark boards on whitewashed
    // rubble feet, small windows, roofs of grey slabs).
    id: 'w328506536', name: 'the Alphütte at Sertigerstrasse 50',
    exclude: [{ x: 2090.6, z: 9097.9, r: 3 }],
    floor: 344.16, storey: 3.3, base: 343.11, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 347.46, colour: C.logs },
    parts: [
      { ring: [[2087.53, 9105.84], [2099.65, 9098.95], [2094.53, 9090.05], [2081.55, 9097.83]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [2087.43, 354.46, 9100.06, 2081.67, 351.75, 9097.99, 2087.4, 351.69, 9105.66],
        [2087.4, 351.69, 9105.66, 2081.67, 351.75, 9097.99, 2087.39, 351.28, 9106.49],
        [2087.39, 351.28, 9106.49, 2081.67, 351.75, 9097.99, 2080.82, 351.36, 9097.68],
        [2080.82, 351.36, 9097.68, 2081.67, 351.75, 9097.99, 2094.7, 351.21, 9089.36],
        [2081.67, 351.75, 9097.99, 2087.43, 354.46, 9100.06, 2094.7, 351.21, 9089.36],
        [2087.43, 354.46, 9100.06, 2097.09, 354.46, 9094.49, 2094.7, 351.21, 9089.36],
        [2094.7, 351.21, 9089.36, 2097.09, 354.46, 9094.49, 2097.52, 354.46, 9094.24],
        [2097.52, 354.46, 9094.24, 2097.09, 354.46, 9094.49, 2100.34, 351.21, 9099.13],
        [2097.09, 354.46, 9094.49, 2087.43, 354.46, 9100.06, 2100.34, 351.21, 9099.13],
        [2087.43, 354.46, 9100.06, 2087.4, 351.69, 9105.66, 2100.34, 351.21, 9099.13],
        [2087.4, 351.69, 9105.66, 2087.39, 351.28, 9106.49, 2100.34, 351.21, 9099.13]
      ]
    }],
    outline: [[2087.53, 9105.84], [2099.65, 9098.95], [2094.53, 9090.05], [2081.55, 9097.83]],
    balconies: [
      { on: [[2099.65, 9098.95], [2094.53, 9090.05]], s0: 0.5, s1: 9.75, floors: [347.46], depth: 1.1, rail: 'carved' },
      { on: [[2099.65, 9098.95], [2094.53, 9090.05]], s0: 3, s1: 7.25, floors: [350.76], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[2087.53, 9105.84], [2099.65, 9098.95]], s: 6.97, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[2091.41, 9098.8, 355.36]]
  },
  {
    // The long alp stable of 2006–10 on the Chüealp at Chüealpweg 3 (one storey in the Swiss building register; ridge
    // 549.0; batch 0 of 11/1769/917, 583 m²). No photograph shows it (Mapillary has no views here, and no web image search
    // could be run this round): a concrete foot with a row of stable windows under larch boards, wide doors and a roof of
    // dark sheet are guessed after the alp stables of today round Davos.
    id: 'w328493044', name: 'the alp stable at Chüealpweg 3',
    exclude: [{ x: 3866.6, z: 9753, r: 3 }],
    floor: 542.74, storey: 3.3, base: 541.69, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 546.04, colour: C.larch },
    winUpTo: 546.04,
    parts: [
      { ring: [[3863.56, 9724.16], [3859.8, 9724.36], [3862.91, 9782.09], [3873.37, 9781.53], [3870.43, 9727.13], [3863.74, 9727.49]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [3870.9, 549.04, 9726.6, 3864.21, 547.53, 9726.96, 3873.89, 549.04, 9782],
        [3873.89, 549.04, 9782, 3864.21, 547.53, 9726.96, 3862.44, 546.46, 9782.62],
        [3862.44, 546.46, 9782.62, 3864.21, 547.53, 9726.96, 3859.27, 546.46, 9723.89],
        [3859.27, 546.46, 9723.89, 3864.21, 547.53, 9726.96, 3864.03, 547.53, 9723.63]
      ]
    }],
    outline: [[3863.56, 9724.16], [3859.8, 9724.36], [3862.91, 9782.09], [3873.37, 9781.53], [3870.43, 9727.13], [3863.74, 9727.49]],
    doors: [
      { on: [[3859.8, 9724.36], [3862.91, 9782.09]], s: 9.64, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true },
      { on: [[3859.8, 9724.36], [3862.91, 9782.09]], s: 28.91, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true },
      { on: [[3859.8, 9724.36], [3862.91, 9782.09]], s: 48.18, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // The herdsman's hut of 2016 or later at Rinertälliweg 2 high in the Rinertälli (one storey in the Swiss building
    // register; ridge 547.9; batch 0 of 11/1779/951, 64 m²). No photograph shows it (Mapillary has no views here, and no
    // web image search could be run this round): fresh larch boards over a rubble foot, a row of small windows and a roof
    // of grey sheet are guessed after the new alp huts round Davos.
    id: 'w257814467', name: 'the Hirtenhütte Rhinertäli',
    exclude: [{ x: 5401.7, z: 6037.6, r: 3 }],
    floor: 540.23, storey: 2.68, base: 539.18, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 542.91, colour: C.freshLarch },
    winUpTo: 542.91,
    parts: [
      { ring: [[5402.62, 6043.18], [5407.23, 6036.78], [5400.65, 6032.04], [5396.04, 6038.44]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [5400.65, 545.94, 6032.04, 5396.04, 545.94, 6038.44, 5405.05, 547.93, 6035.21],
        [5396.04, 545.94, 6038.44, 5400.43, 547.93, 6041.61, 5405.05, 547.93, 6035.21],
        [5400.43, 547.93, 6041.61, 5402.62, 546.78, 6043.18, 5405.05, 547.93, 6035.21],
        [5405.05, 547.93, 6035.21, 5402.62, 546.78, 6043.18, 5407.23, 546.78, 6036.78]
      ]
    }],
    outline: [[5402.62, 6043.18], [5407.23, 6036.78], [5400.65, 6032.04], [5396.04, 6038.44]],
    doors: [
      { on: [[5402.62, 6043.18], [5407.23, 6036.78]], s: 3.94, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[5402.7, 6036.92, 548.83]]
  },
  {
    // A farmhouse of before 1919 at Dischmastrasse 88 at Gadme (one storey and the attic in the Swiss building register;
    // ridge 267.9; batch 5 of 11/1780/965, 89 m²). No photograph shows it (Mapillary has no views here, and no web image
    // search could be run this round): a whitewashed rubble ground floor under dark logs, green shutters and a carved
    // balcony to the valley are guessed after the farms and huts of Gadme and Am Rin in the Dischma (whitewashed rubble
    // ground floors under dark logs, green or brown shutters, dark barns on rubble feet).
    id: 'w314873971', name: 'the farmhouse at Dischmastrasse 88',
    exclude: [{ x: 5543, z: 4596.2, r: 3 }],
    floor: 258.55, storey: 3.3, base: 257.5, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 261.85, colour: C.logs },
    parts: [
      { ring: [[5540.68, 4602.78], [5549.91, 4595.97], [5545.3, 4589.71], [5536.06, 4596.52]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [5548.4, 267.88, 4592.23, 5547.59, 267.88, 4592.82, 5551.31, 265.72, 4596.18],
        [5547.59, 267.88, 4592.82, 5538.36, 267.88, 4599.63, 5551.31, 265.72, 4596.18],
        [5551.31, 265.72, 4596.18, 5538.36, 267.88, 4599.63, 5540.47, 265.72, 4604.18],
        [5540.47, 265.72, 4604.18, 5538.36, 267.88, 4599.63, 5537.55, 267.88, 4600.23],
        [5537.55, 267.88, 4600.23, 5538.36, 267.88, 4599.63, 5534.66, 265.99, 4596.31],
        [5538.36, 267.88, 4599.63, 5547.59, 267.88, 4592.82, 5534.66, 265.99, 4596.31],
        [5534.66, 265.99, 4596.31, 5547.59, 267.88, 4592.82, 5545.51, 265.99, 4588.31],
        [5547.59, 267.88, 4592.82, 5548.4, 267.88, 4592.23, 5545.51, 265.99, 4588.31]
      ]
    }],
    outline: [[5540.68, 4602.78], [5549.91, 4595.97], [5545.3, 4589.71], [5536.06, 4596.52]],
    balconies: [
      { on: [[5536.06, 4596.52], [5540.68, 4602.78]], s0: 0.5, s1: 7.25, floors: [261.85], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[5540.68, 4602.78], [5549.91, 4595.97]], s: 5.74, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[5544.07, 4594.31, 268.78]]
  },
  {
    // The Dischmatal Alphütte at Dischmastrasse 92 at Gadme (before 1919, one storey in the Swiss building register; ridge
    // 267.6; batch 6 of 11/1780/965, 45 m²). No photograph shows it (Mapillary has no views here, and no web image search
    // could be run this round): silver-grey logs over a rubble ground floor and a row of small windows are guessed after
    // the farms and huts of Gadme and Am Rin in the Dischma (whitewashed rubble ground floors under dark logs, green or
    // brown shutters, dark barns on rubble feet).
    id: 'w314873982', name: 'the Dischmatal Alphütte',
    exclude: [{ x: 5564.2, z: 4610.3, r: 3 }],
    floor: 260.16, storey: 2.66, base: 259.11, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 262.82, colour: C.greyLogs },
    winUpTo: 262.82,
    parts: [
      { ring: [[5562.97, 4614.89], [5568.68, 4611.84], [5565.42, 4605.72], [5559.71, 4608.77]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [5565.83, 265.36, 4604.37, 5567.17, 267.65, 4609.02, 5568.06, 267.65, 4608.55],
        [5568.06, 267.65, 4608.55, 5567.17, 267.65, 4609.02, 5570.03, 265.63, 4612.26],
        [5567.17, 267.65, 4609.02, 5561.46, 267.65, 4612.06, 5570.03, 265.63, 4612.26],
        [5570.03, 265.63, 4612.26, 5561.46, 267.65, 4612.06, 5562.56, 265.63, 4616.24],
        [5562.56, 265.63, 4616.24, 5561.46, 267.65, 4612.06, 5560.58, 267.65, 4612.53],
        [5560.58, 267.65, 4612.53, 5561.46, 267.65, 4612.06, 5558.36, 265.36, 4608.36],
        [5561.46, 267.65, 4612.06, 5567.17, 267.65, 4609.02, 5558.36, 265.36, 4608.36],
        [5567.17, 267.65, 4609.02, 5565.83, 265.36, 4604.37, 5558.36, 265.36, 4608.36]
      ]
    }],
    outline: [[5562.97, 4614.89], [5568.68, 4611.84], [5565.42, 4605.72], [5559.71, 4608.77]],
    doors: [
      { on: [[5562.97, 4614.89], [5568.68, 4611.84]], s: 3.24, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[5565.02, 4609.15, 268.55]]
  },
  {
    // A big barn of 1946–60 at Dischmastrasse 94.1 at Gadme (ridge 271.5; batch 9 of 11/1780/965, 145 m²). No photograph
    // shows it (Mapillary has no views here, and no web image search could be run this round): dark boards over a rubble
    // foot with a row of small stable windows and hay doors are guessed after the farms and huts of Gadme and Am Rin in
    // the Dischma (whitewashed rubble ground floors under dark logs, green or brown shutters, dark barns on rubble feet).
    id: 'w314873977', name: 'the barn at Dischmastrasse 94.1',
    exclude: [{ x: 5579.6, z: 4618.8, r: 3 }],
    floor: 259.55, storey: 2.75, base: 258.5, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 262.3, colour: C.barn },
    winUpTo: 262.3,
    parts: [
      { ring: [[5587.9, 4620.7], [5582.58, 4610.84], [5571.18, 4616.99], [5576.5, 4626.85]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [5576.01, 271.47, 4613.24, 5576.48, 271.47, 4614.12, 5582.98, 267.69, 4609.48],
        [5582.98, 267.69, 4609.48, 5576.48, 271.47, 4614.12, 5589.25, 267.69, 4621.11],
        [5576.48, 271.47, 4614.12, 5581.81, 271.47, 4623.99, 5589.25, 267.69, 4621.11],
        [5589.25, 267.69, 4621.11, 5581.81, 271.47, 4623.99, 5582.28, 271.47, 4624.87],
        [5582.28, 271.47, 4624.87, 5581.81, 271.47, 4623.99, 5576.1, 267.69, 4628.2],
        [5576.1, 267.69, 4628.2, 5581.81, 271.47, 4623.99, 5569.82, 267.69, 4616.58],
        [5581.81, 271.47, 4623.99, 5576.48, 271.47, 4614.12, 5569.82, 267.69, 4616.58],
        [5576.48, 271.47, 4614.12, 5576.01, 271.47, 4613.24, 5569.82, 267.69, 4616.58]
      ]
    }],
    outline: [[5587.9, 4620.7], [5582.58, 4610.84], [5571.18, 4616.99], [5576.5, 4626.85]],
    doors: [
      { on: [[5582.58, 4610.84], [5571.18, 4616.99]], s: 6.48, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[5576.5, 4626.85], [5587.9, 4620.7]], s: 6.48, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of before 1919 at Dischmastrasse 96.1 at Gadme (ridge 270.8; batch 7 of 11/1780/965, 54 m²). No photograph
    // shows it (Mapillary has no views here, and no web image search could be run this round): dark boards over a rubble
    // foot and a hay door are guessed after the farms and huts of Gadme and Am Rin in the Dischma (whitewashed rubble
    // ground floors under dark logs, green or brown shutters, dark barns on rubble feet).
    id: 'w1525783079', name: 'the barn at Dischmastrasse 96.1',
    exclude: [{ x: 5586.3, z: 4626.2, r: 3 }],
    floor: 261.09, storey: 2.65, base: 260.04, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 263.74, colour: C.barn },
    winUpTo: 263.74,
    parts: [
      { ring: [[5585.31, 4622.1], [5587.33, 4621.17], [5590.71, 4628.52], [5584.61, 4631.32], [5581.36, 4624.23]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [5581.36, 269.5, 4624.23, 5587.38, 270.82, 4630.05, 5584.04, 270.82, 4622.78],
        [5584.04, 270.82, 4622.78, 5587.38, 270.82, 4630.05, 5585.31, 270.2, 4622.1],
        [5587.51, 268.95, 4619.99, 5587.9, 268.93, 4620.7, 5587.82, 268.8, 4619.84],
        [5587.82, 268.8, 4619.84, 5587.9, 268.93, 4620.7, 5592.03, 268.8, 4629.01],
        [5587.9, 268.93, 4620.7, 5585.31, 270.2, 4622.1, 5592.03, 268.8, 4629.01],
        [5585.31, 270.2, 4622.1, 5587.38, 270.82, 4630.05, 5592.03, 268.8, 4629.01],
        [5592.03, 268.8, 4629.01, 5587.38, 270.82, 4630.05, 5587.8, 270.82, 4630.96],
        [5587.8, 270.82, 4630.96, 5587.38, 270.82, 4630.05, 5584.12, 269.07, 4632.64],
        [5587.38, 270.82, 4630.05, 5581.36, 269.5, 4624.23, 5584.12, 269.07, 4632.64],
        [5581.36, 269.5, 4624.23, 5580.48, 269.07, 4624.7, 5584.12, 269.07, 4632.64]
      ]
    }],
    outline: [[5585.31, 4622.1], [5587.33, 4621.17], [5590.71, 4628.52], [5584.61, 4631.32], [5581.36, 4624.23]],
    doors: [
      { on: [[5581.36, 4624.23], [5584.61, 4631.32]], s: 3.9, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[5590.71, 4628.52], [5587.33, 4621.17]], s: 4.04, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of 1946–60 at Dischmastrasse 94 at Gadme (one storey and the attic in the Swiss building register; ridge
    // 270.9; batch 4 of 11/1780/965, 118 m², with the lean-to on its east under the same roof that OpenStreetMap draws
    // apart). No photograph shows it (Mapillary has no views here, and no web image search could be run this round):
    // off-white render under a gable of larch boards, brown shutters and a timber balcony to the valley are guessed after
    // the farms and huts of Gadme and Am Rin in the Dischma (whitewashed rubble ground floors under dark logs, green or
    // brown shutters, dark barns on rubble feet).
    id: 'w314873991', name: 'the house at Dischmastrasse 94',
    exclude: [{ x: 5587.1, z: 4602.5, r: 3 }],
    floor: 261.85, storey: 2.78, base: 260.8, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1525783075'],
    timber: { from: 264.63, colour: C.larch },
    parts: [
      { ring: [[5579.24, 4600.78], [5588.61, 4595.53], [5594.96, 4606.86], [5590.54, 4609.34], [5588.65, 4605.97], [5583.7, 4608.74]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [5590.54, 268.03, 4609.34, 5592.3, 268.96, 4608.35, 5588.65, 268.03, 4605.97],
        [5592.3, 268.96, 4608.35, 5592.47, 269.05, 4608.26, 5588.65, 268.03, 4605.97],
        [5588.65, 268.03, 4605.97, 5592.47, 269.05, 4608.26, 5590.58, 269.05, 4604.89],
        [5592.47, 269.05, 4608.26, 5594.96, 267.78, 4606.86, 5590.58, 269.05, 4604.89],
        [5594.96, 267.78, 4606.86, 5593.07, 267.78, 4603.49, 5590.58, 269.05, 4604.89],
        [5593.07, 267.78, 4603.49, 5588.61, 267.78, 4595.53, 5590.58, 269.05, 4604.89],
        [5588.61, 267.78, 4595.53, 5582.41, 270.94, 4599, 5590.58, 269.05, 4604.89],
        [5590.58, 269.05, 4604.89, 5582.41, 270.94, 4599, 5586.87, 270.94, 4606.96],
        [5583.7, 268.99, 4608.74, 5586.87, 270.94, 4606.96, 5583.63, 268.99, 4608.61],
        [5586.87, 270.94, 4606.96, 5582.41, 270.94, 4599, 5583.63, 268.99, 4608.61],
        [5582.41, 270.94, 4599, 5579.24, 268.99, 4600.78, 5583.63, 268.99, 4608.61]
      ]
    }],
    steps: [
      [5590.58, 269.05, 4604.89, 5586.87, 270.94, 4606.96, 5588.65, 268.03, 4605.97]
    ],
    outline: [[5579.24, 4600.78], [5588.61, 4595.53], [5594.96, 4606.86], [5590.54, 4609.34], [5588.65, 4605.97], [5583.7, 4608.74]],
    balconies: [
      { on: [[5579.24, 4600.78], [5583.7, 4608.74]], s0: 0.5, s1: 8.5, floors: [264.63], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[5594.96, 4606.86], [5588.61, 4595.53]], s: 6.49, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[5583.19, 4602.23, 271.84]]
  },
  {
    // An alp hut of 1961–70 at Dischmastrasse 98 below Gadme (one storey in the Swiss building register; ridge 282.4;
    // batch 0 of 11/1782/962, 57 m²). No photograph shows it (Mapillary has no views here, and no web image search could
    // be run this round): silver-grey logs over a rubble ground floor and a row of small windows are guessed after the
    // farms and huts of Gadme and Am Rin in the Dischma (whitewashed rubble ground floors under dark logs, green or brown
    // shutters, dark barns on rubble feet).
    id: 'w314873993', name: 'the Alphütte at Dischmastrasse 98',
    exclude: [{ x: 5828.1, z: 4937, r: 3 }],
    floor: 275.89, storey: 2.65, base: 274.84, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 278.54, colour: C.greyLogs },
    winUpTo: 278.54,
    parts: [
      { ring: [[5830.07, 4941.79], [5833.72, 4938.67], [5827.78, 4932.28], [5822.49, 4937.19], [5826.91, 4941.95], [5828.61, 4940.37]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [5825.17, 282.35, 4940.07, 5830.46, 282.35, 4935.16, 5827.83, 280.37, 4930.86],
        [5827.83, 280.37, 4930.86, 5830.46, 282.35, 4935.16, 5831.19, 282.35, 4934.48],
        [5831.19, 282.35, 4934.48, 5830.46, 282.35, 4935.16, 5835.16, 280.39, 4938.75],
        [5830.02, 280.48, 4943.15, 5835.16, 280.39, 4938.75, 5828.59, 281.15, 4941.75],
        [5835.16, 280.39, 4938.75, 5830.46, 282.35, 4935.16, 5828.59, 281.15, 4941.75],
        [5830.46, 282.35, 4935.16, 5825.17, 282.35, 4940.07, 5828.59, 281.15, 4941.75],
        [5828.59, 281.15, 4941.75, 5825.17, 282.35, 4940.07, 5826.86, 281.15, 4943.36],
        [5826.86, 281.15, 4943.36, 5825.17, 282.35, 4940.07, 5824.44, 282.35, 4940.75],
        [5824.44, 282.35, 4940.75, 5825.17, 282.35, 4940.07, 5821.08, 280.37, 4937.14],
        [5825.17, 282.35, 4940.07, 5827.83, 280.37, 4930.86, 5821.08, 280.37, 4937.14]
      ]
    }],
    outline: [[5830.07, 4941.79], [5833.72, 4938.67], [5827.78, 4932.28], [5822.49, 4937.19], [5826.91, 4941.95], [5828.61, 4940.37]],
    doors: [
      { on: [[5833.72, 4938.67], [5827.78, 4932.28]], s: 4.36, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[5828.21, 4936.02, 283.25]]
  },
  {
    // The farmhouse of before 1919 at Dischmastrasse 100 at Am Rin (one storey and the attic in the Swiss building
    // register; ridge 299.4; batch 7 of 11/1783/957, 77 m²). No photograph shows it (Mapillary has no views here, and no
    // web image search could be run this round): a whitewashed rubble ground floor under dark logs, green shutters and a
    // carved balcony to the valley are guessed after the farms and huts of Gadme and Am Rin in the Dischma (whitewashed
    // rubble ground floors under dark logs, green or brown shutters, dark barns on rubble feet).
    id: 'w314873978', name: 'the farmhouse at Dischmastrasse 100',
    exclude: [{ x: 6020.6, z: 5412, r: 3 }],
    floor: 290.89, storey: 3.03, base: 289.84, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 293.92, colour: C.logs },
    parts: [
      { ring: [[6024.13, 5407.68], [6024.08, 5408.87], [6025.71, 5408.92], [6025.41, 5416.32], [6015.45, 5415.92], [6015.74, 5408.71], [6020.59, 5408.9], [6020.64, 5407.54]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [6024.86, 297.49, 5408.14, 6025.54, 299.45, 5413, 6026.49, 297.48, 5408.2],
        [6026.49, 297.48, 5408.2, 6025.54, 299.45, 5413, 6026.29, 299.45, 5413.03],
        [6026.29, 299.45, 5413.03, 6025.54, 299.45, 5413, 6026.13, 298.13, 5417.1],
        [6026.13, 298.13, 5417.1, 6025.54, 299.45, 5413, 6014.67, 298.13, 5416.64],
        [6025.54, 299.45, 5413, 6015.59, 299.45, 5412.6, 6014.67, 298.13, 5416.64],
        [6014.67, 298.13, 5416.64, 6015.59, 299.45, 5412.6, 6014.84, 299.45, 5412.57],
        [6014.84, 299.45, 5412.57, 6015.59, 299.45, 5412.6, 6015.02, 297.56, 5407.93],
        [6015.02, 297.56, 5407.93, 6015.59, 299.45, 5412.6, 6019.87, 297.56, 5408.12],
        [6015.59, 299.45, 5412.6, 6025.54, 299.45, 5413, 6019.87, 297.56, 5408.12],
        [6025.54, 299.45, 5413, 6024.86, 297.49, 5408.14, 6019.87, 297.56, 5408.12],
        [6019.87, 297.56, 5408.12, 6024.86, 297.49, 5408.14, 6019.92, 297.01, 5406.76],
        [6019.92, 297.01, 5406.76, 6024.86, 297.49, 5408.14, 6024.91, 297.01, 5406.96]
      ]
    }],
    outline: [[6024.13, 5407.68], [6024.08, 5408.87], [6025.71, 5408.92], [6025.41, 5416.32], [6015.45, 5415.92], [6015.74, 5408.71], [6020.59, 5408.9], [6020.64, 5407.54]],
    balconies: [
      { on: [[6025.41, 5416.32], [6025.71, 5408.92]], s0: 0.5, s1: 6.75, floors: [293.92], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[6025.41, 5416.32], [6025.71, 5408.92]], s: 3.7, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[6022.32, 5411.97, 300.35]]
  },
  {
    // A barn of before 1919 at Dischmastrasse 100.2 at Am Rin (ridge 296.4; batch 6 of 11/1783/957, 48 m²). No photograph
    // shows it (Mapillary has no views here, and no web image search could be run this round): dark boards over a rubble
    // foot and a hay door are guessed after the farms and huts of Gadme and Am Rin in the Dischma (whitewashed rubble
    // ground floors under dark logs, green or brown shutters, dark barns on rubble feet).
    id: 'w314873974', name: 'the barn at Dischmastrasse 100.2',
    exclude: [{ x: 6033.4, z: 5379.2, r: 3 }],
    floor: 287.58, storey: 3.09, base: 286.53, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 290.67, colour: C.barn },
    winUpTo: 290.67,
    parts: [
      { ring: [[6031.07, 5384.02], [6036.21, 5383.71], [6035.67, 5374.49], [6030.52, 5374.8]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [6036.6, 293.79, 5373.44, 6036.06, 296.4, 5381.14, 6037.06, 296.4, 5381.08],
        [6037.06, 296.4, 5381.08, 6036.06, 296.4, 5381.14, 6037.27, 294.71, 5384.65],
        [6036.06, 296.4, 5381.14, 6030.92, 296.4, 5381.45, 6037.27, 294.71, 5384.65],
        [6037.27, 294.71, 5384.65, 6030.92, 296.4, 5381.45, 6030.13, 294.71, 5385.07],
        [6030.13, 294.71, 5385.07, 6030.92, 296.4, 5381.45, 6029.92, 296.4, 5381.5],
        [6029.92, 296.4, 5381.5, 6030.92, 296.4, 5381.45, 6029.47, 293.79, 5373.86],
        [6030.92, 296.4, 5381.45, 6036.06, 296.4, 5381.14, 6029.47, 293.79, 5373.86],
        [6036.06, 296.4, 5381.14, 6036.6, 293.79, 5373.44, 6029.47, 293.79, 5373.86]
      ]
    }],
    outline: [[6031.07, 5384.02], [6036.21, 5383.71], [6035.67, 5374.49], [6030.52, 5374.8]],
    doors: [
      { on: [[6036.21, 5383.71], [6035.67, 5374.49]], s: 4.62, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[6030.52, 5374.8], [6031.07, 5384.02]], s: 4.62, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of before 1919 at Dischmastrasse 100.3 at Am Rin (ridge 300.4; batch 3 of 11/1783/957, 60 m²). No photograph
    // shows it (Mapillary has no views here, and no web image search could be run this round): dark boards over a rubble
    // foot and a hay door are guessed after the farms and huts of Gadme and Am Rin in the Dischma (whitewashed rubble
    // ground floors under dark logs, green or brown shutters, dark barns on rubble feet).
    id: 'w314873970', name: 'the barn at Dischmastrasse 100.3',
    exclude: [{ x: 6025.6, z: 5398.2, r: 3 }],
    floor: 290.18, storey: 2.82, base: 289.13, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 293, colour: C.barn },
    winUpTo: 293,
    parts: [
      { ring: [[6028.68, 5403.03], [6028.83, 5393.65], [6022.44, 5393.54], [6022.29, 5402.92]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [6025.88, 300.4, 5392.85, 6025.87, 300.4, 5393.6, 6029.59, 298.71, 5392.91],
        [6025.87, 300.4, 5393.6, 6025.72, 300.4, 5402.98, 6029.59, 298.71, 5392.91],
        [6029.59, 298.71, 5392.91, 6025.72, 300.4, 5402.98, 6029.42, 298.71, 5403.79],
        [6029.42, 298.71, 5403.79, 6025.72, 300.4, 5402.98, 6025.7, 300.4, 5403.73],
        [6025.7, 300.4, 5403.73, 6025.72, 300.4, 5402.98, 6021.53, 298.71, 5403.66],
        [6021.53, 298.71, 5403.66, 6025.72, 300.4, 5402.98, 6021.71, 298.71, 5392.78],
        [6025.72, 300.4, 5402.98, 6025.87, 300.4, 5393.6, 6021.71, 298.71, 5392.78],
        [6025.87, 300.4, 5393.6, 6025.88, 300.4, 5392.85, 6021.71, 298.71, 5392.78]
      ]
    }],
    outline: [[6028.68, 5403.03], [6028.83, 5393.65], [6022.44, 5393.54], [6022.29, 5402.92]],
    doors: [
      { on: [[6028.68, 5403.03], [6028.83, 5393.65]], s: 4.69, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A shed of 2006–10 at Dischmastrasse 100.4 at Am Rin (ridge 297.0; batch 2 of 11/1783/957, 52 m²). No photograph
    // shows it (Mapillary has no views here, and no web image search could be run this round): a concrete foot under larch
    // boards and a wide door are guessed.
    id: 'w314873964', name: 'the shed at Dischmastrasse 100.4',
    exclude: [{ x: 5999.3, z: 5388.7, r: 3 }],
    floor: 288.27, storey: 3.3, base: 287.22, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 291.57, colour: C.larch },
    winUpTo: 291.57,
    parts: [
      { ring: [[5997.62, 5393.52], [6004.26, 5389.97], [6001.03, 5383.91], [5994.38, 5387.46]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [6005.62, 295.45, 5390.38, 6002.64, 296.99, 5386.94, 5997.2, 295.45, 5394.87],
        [6002.64, 296.99, 5386.94, 5996, 296.99, 5390.49, 5997.2, 295.45, 5394.87],
        [5997.2, 295.45, 5394.87, 5996, 296.99, 5390.49, 5995.11, 296.99, 5390.96],
        [5995.11, 296.99, 5390.96, 5996, 296.99, 5390.49, 5993.02, 295.45, 5387.05],
        [5993.02, 295.45, 5387.05, 5996, 296.99, 5390.49, 6001.44, 295.45, 5382.55],
        [5996, 296.99, 5390.49, 6002.64, 296.99, 5386.94, 6001.44, 295.45, 5382.55],
        [6001.44, 295.45, 5382.55, 6002.64, 296.99, 5386.94, 6003.53, 296.99, 5386.47],
        [6002.64, 296.99, 5386.94, 6005.62, 295.45, 5390.38, 6003.53, 296.99, 5386.47]
      ]
    }],
    outline: [[5997.62, 5393.52], [6004.26, 5389.97], [6001.03, 5383.91], [5994.38, 5387.46]],
    doors: [
      { on: [[5997.62, 5393.52], [6004.26, 5389.97]], s: 3.76, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // A barn of before 1919 at Dischmastrasse 104.1 at Am Rin (ridge 300.1; batch 2 of 11/1782/957, 43 m²). No photograph
    // shows it (Mapillary has no views here, and no web image search could be run this round): dark boards over a rubble
    // foot and a hay door are guessed after the farms and huts of Gadme and Am Rin in the Dischma (whitewashed rubble
    // ground floors under dark logs, green or brown shutters, dark barns on rubble feet).
    id: 'w314873968', name: 'the barn at Dischmastrasse 104.1',
    exclude: [{ x: 5992.4, z: 5413.4, r: 3 }],
    floor: 291.14, storey: 3.3, base: 290.09, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 294.44, colour: C.barn },
    winUpTo: 294.44,
    parts: [
      { ring: [[5992.01, 5418.07], [5996.95, 5413.82], [5992.67, 5408.84], [5987.73, 5413.08]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [5995.27, 300.09, 5410.33, 5994.51, 300.09, 5410.98, 5998.36, 298.51, 5413.93],
        [5998.36, 298.51, 5413.93, 5994.51, 300.09, 5410.98, 5991.91, 298.51, 5419.48],
        [5994.51, 300.09, 5410.98, 5989.57, 300.09, 5415.22, 5991.91, 298.51, 5419.48],
        [5991.91, 298.51, 5419.48, 5989.57, 300.09, 5415.22, 5988.81, 300.09, 5415.88],
        [5988.81, 300.09, 5415.88, 5989.57, 300.09, 5415.22, 5986.32, 298, 5412.98],
        [5989.57, 300.09, 5415.22, 5994.51, 300.09, 5410.98, 5986.32, 298, 5412.98],
        [5986.32, 298, 5412.98, 5994.51, 300.09, 5410.98, 5992.77, 298, 5407.43],
        [5994.51, 300.09, 5410.98, 5995.27, 300.09, 5410.33, 5992.77, 298, 5407.43]
      ]
    }],
    outline: [[5992.01, 5418.07], [5996.95, 5413.82], [5992.67, 5408.84], [5987.73, 5413.08]],
    doors: [
      { on: [[5996.95, 5413.82], [5992.67, 5408.84]], s: 3.28, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[5987.73, 5413.08], [5992.01, 5418.07]], s: 3.29, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An alp hut of before 1919 at Dischmastrasse 106 at Am Rin (one storey in the Swiss building register; ridge 301.0;
    // batch 0 of 11/1782/957, 53 m²). No photograph shows it (Mapillary has no views here, and no web image search could
    // be run this round): silver-grey logs over a rubble ground floor and a row of small windows are guessed after the
    // farms and huts of Gadme and Am Rin in the Dischma (whitewashed rubble ground floors under dark logs, green or brown
    // shutters, dark barns on rubble feet).
    id: 'w314873989', name: 'the Alphütte at Dischmastrasse 106',
    exclude: [{ x: 5994.8, z: 5425.5, r: 3 }],
    floor: 293.7, storey: 2.71, base: 292.65, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 296.41, colour: C.greyLogs },
    winUpTo: 296.41,
    parts: [
      { ring: [[5992.63, 5430.21], [5999.55, 5427.37], [5996.92, 5420.85], [5989.96, 5423.7]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [5990.38, 301.01, 5427.37, 5991.31, 301.01, 5426.99, 5988.66, 299.06, 5423.16],
        [5991.31, 301.01, 5426.99, 5998.25, 301.01, 5424.15, 5988.66, 299.06, 5423.16],
        [5988.66, 299.06, 5423.16, 5998.25, 301.01, 5424.15, 5997.47, 299.06, 5419.55],
        [5997.47, 299.06, 5419.55, 5998.25, 301.01, 5424.15, 5999.18, 301.01, 5423.77],
        [5999.18, 301.01, 5423.77, 5998.25, 301.01, 5424.15, 6000.85, 299.27, 5427.92],
        [5998.25, 301.01, 5424.15, 5991.31, 301.01, 5426.99, 6000.85, 299.27, 5427.92],
        [6000.85, 299.27, 5427.92, 5991.31, 301.01, 5426.99, 5992.08, 299.27, 5431.51],
        [5991.31, 301.01, 5426.99, 5990.38, 301.01, 5427.37, 5992.08, 299.27, 5431.51]
      ]
    }],
    outline: [[5992.63, 5430.21], [5999.55, 5427.37], [5996.92, 5420.85], [5989.96, 5423.7]],
    doors: [
      { on: [[5999.55, 5427.37], [5996.92, 5420.85]], s: 3.52, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[5993.8, 5426.94, 301.91]]
  },
  {
    // A small holiday house of 1919–45 at Dischmastrasse 108 at Am Rin (one storey in the Swiss building register; ridge
    // 302.1; batch 4 of 11/1783/957, 49 m²). No photograph shows it (Mapillary has no views here, and no web image search
    // could be run this round): white render under dark logs, green shutters and a roof of grey slabs are guessed after
    // the farms and huts of Gadme and Am Rin in the Dischma (whitewashed rubble ground floors under dark logs, green or
    // brown shutters, dark barns on rubble feet).
    id: 'w314873963', name: 'the Ferienhaus at Dischmastrasse 108',
    exclude: [{ x: 6008.8, z: 5423.5, r: 3 }],
    floor: 294.01, storey: 3.05, base: 292.96, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 297.06, colour: C.logs },
    parts: [
      { ring: [[6005.63, 5427.94], [6013.21, 5426.18], [6011.58, 5419.15], [6007.34, 5420.13], [6007.85, 5422.14], [6004.47, 5422.92]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [6012.33, 300.03, 5417.95, 6012.4, 302.08, 5422.7, 6013.38, 302.08, 5422.48],
        [6013.38, 302.08, 5422.48, 6012.4, 302.08, 5422.7, 6014.41, 300.34, 5426.93],
        [6012.4, 302.08, 5422.7, 6004.83, 302.08, 5424.46, 6014.41, 300.34, 5426.93],
        [6014.41, 300.34, 5426.93, 6004.83, 302.08, 5424.46, 6004.89, 300.34, 5429.14],
        [6004.89, 300.34, 5429.14, 6004.83, 302.08, 5424.46, 6003.85, 302.08, 5424.69],
        [6003.85, 302.08, 5424.69, 6004.83, 302.08, 5424.46, 6003.27, 300.95, 5422.17],
        [6003.27, 300.95, 5422.17, 6004.83, 302.08, 5424.46, 6006.63, 300.95, 5421.4],
        [6004.83, 302.08, 5424.46, 6012.4, 302.08, 5422.7, 6006.63, 300.95, 5421.4],
        [6012.4, 302.08, 5422.7, 6012.33, 300.03, 5417.95, 6006.63, 300.95, 5421.4],
        [6006.63, 300.95, 5421.4, 6012.33, 300.03, 5417.95, 6006.12, 300.03, 5419.39]
      ]
    }],
    outline: [[6005.63, 5427.94], [6013.21, 5426.18], [6011.58, 5419.15], [6007.34, 5420.13], [6007.85, 5422.14], [6004.47, 5422.92]],
    doors: [
      { on: [[6013.21, 5426.18], [6011.58, 5419.15]], s: 3.61, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[6009.84, 5422.38, 302.98]]
  },
  {
    // An alp hut of 1971–80 at Dischmastrasse 110 above Am Rin (two storeys in the Swiss building register; ridge 313.3;
    // batch 2 of 11/1782/956, 85 m²); the survey's flat slab at the ground on its west, inside its OpenStreetMap footprint
    // (a terrace or an earth cellar), is taken out with it, nothing drawn. No photograph shows it (Mapillary has no views
    // here, and no web image search could be run this round): silver-grey logs over a rubble ground floor, two rows of
    // small windows and green shutters are guessed after the farms and huts of Gadme and Am Rin in the Dischma
    // (whitewashed rubble ground floors under dark logs, green or brown shutters, dark barns on rubble feet).
    id: 'w314873994', name: 'the Alphütte at Dischmastrasse 110',
    exclude: [{ x: 5943.2, z: 5485.5, r: 3 }, { x: 5938.4, z: 5480.7, r: 3 }],
    floor: 303.98, storey: 3.3, base: 302.93, colour: C.stone, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 307.28, colour: C.greyLogs },
    winUpTo: 310.58,
    parts: [
      { ring: [[5941.98, 5478.35], [5936.74, 5482.1], [5944.42, 5492.83], [5949.65, 5489.08]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [5940.64, 313.25, 5488.4, 5941.04, 313.25, 5488.11, 5936.04, 311.37, 5481.98],
        [5941.04, 313.25, 5488.11, 5946.28, 313.25, 5484.37, 5936.04, 311.37, 5481.98],
        [5936.04, 311.37, 5481.98, 5946.28, 313.25, 5484.37, 5942.09, 311.37, 5477.65],
        [5942.09, 311.37, 5477.65, 5946.28, 313.25, 5484.37, 5946.69, 313.25, 5484.07],
        [5946.69, 313.25, 5484.07, 5946.28, 313.25, 5484.37, 5950.35, 311.46, 5489.19],
        [5946.28, 313.25, 5484.37, 5941.04, 313.25, 5488.11, 5950.35, 311.46, 5489.19],
        [5950.35, 311.46, 5489.19, 5941.04, 313.25, 5488.11, 5944.3, 311.46, 5493.52],
        [5941.04, 313.25, 5488.11, 5940.64, 313.25, 5488.4, 5944.3, 311.46, 5493.52]
      ]
    }],
    outline: [[5941.98, 5478.35], [5936.74, 5482.1], [5944.42, 5492.83], [5949.65, 5489.08]],
    doors: [
      { on: [[5936.74, 5482.1], [5944.42, 5492.83]], s: 6.6, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[5943.28, 5487.62, 314.15]]
  },
  {
    // A holiday house of 1981–85 at Dischmastrasse 114 between Am Rin and the Wisenalp (one storey and the attic in the
    // Swiss building register; ridge 320.6; batch 1 of 11/1783/956, 85 m²). No photograph shows it (Mapillary has no views
    // here, and no web image search could be run this round): cream render under larch boards, brown shutters and a timber
    // balcony to the valley are guessed after the huts, stables and holiday houses of the Wisenalp, the Alpwise and the
    // Jenatschenalp in the Dischma (whitewashed ground floors under dark logs or larch boards, shutters, dark barns on
    // rubble feet).
    id: 'w314873992', name: 'the house at Dischmastrasse 114',
    exclude: [{ x: 6120.6, z: 5573.6, r: 3 }],
    floor: 312.9, storey: 2.65, base: 311.85, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 315.55, colour: C.larch },
    parts: [
      { ring: [[6114.55, 5575.2], [6120.03, 5567.08], [6125.54, 5570.8], [6124.77, 5571.94], [6126.69, 5573.23], [6121.98, 5580.21]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [6124.77, 318.48, 5571.94, 6125.54, 318.48, 5570.8, 6121.73, 319.8, 5569.89],
        [6125.54, 318.48, 5570.8, 6122.5, 319.8, 5568.75, 6121.73, 319.8, 5569.89],
        [6122.5, 319.8, 5568.75, 6120.03, 318.58, 5567.08, 6121.73, 319.8, 5569.89],
        [6120.03, 318.58, 5567.08, 6119.26, 318.58, 5568.23, 6121.73, 319.8, 5569.89],
        [6119.26, 318.58, 5568.23, 6114.55, 318.58, 5575.2, 6121.73, 319.8, 5569.89],
        [6114.55, 318.58, 5575.2, 6118.59, 320.57, 5577.92, 6121.73, 319.8, 5569.89],
        [6121.73, 319.8, 5569.89, 6118.59, 320.57, 5577.92, 6123.3, 320.57, 5570.95],
        [6118.59, 320.57, 5577.92, 6121.98, 318.41, 5580.21, 6123.3, 320.57, 5570.95],
        [6123.3, 320.57, 5570.95, 6121.98, 318.41, 5580.21, 6126.69, 318.41, 5573.24]
      ]
    }],
    steps: [
      [6121.73, 319.8, 5569.89, 6123.3, 320.57, 5570.95, 6124.77, 318.48, 5571.94],
      [6123.3, 320.57, 5570.95, 6126.69, 318.41, 5573.23, 6124.77, 318.48, 5571.94]
    ],
    outline: [[6114.55, 5575.2], [6120.03, 5567.08], [6125.54, 5570.8], [6124.77, 5571.94], [6126.69, 5573.23], [6121.98, 5580.21]],
    balconies: [
      { on: [[6120.03, 5567.08], [6114.55, 5575.2]], s0: 0.5, s1: 9.25, floors: [315.55], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[6125.54, 5570.8], [6120.03, 5567.08]], s: 3.32, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[6120.98, 5575.98, 321.47]]
  },
  {
    // A hunting hut of 1961–70 at Dischmastrasse 125 below the Wisenalp (one storey in the Swiss building register; ridge
    // 356.8; batch 0 of 11/1784/955, 44 m²). No photograph shows it (Mapillary has no views here, and no web image search
    // could be run this round): dark logs over a rubble foot, a row of small windows with brown shutters are guessed after
    // the huts, stables and holiday houses of the Wisenalp, the Alpwise and the Jenatschenalp in the Dischma (whitewashed
    // ground floors under dark logs or larch boards, shutters, dark barns on rubble feet).
    id: 'w314873965', name: 'the Jagdhütte at Dischmastrasse 125',
    exclude: [{ x: 6277.8, z: 5659.4, r: 3 }],
    floor: 349.31, storey: 2.94, base: 348.26, colour: C.stone, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 352.25, colour: C.logs },
    winUpTo: 352.25,
    parts: [
      { ring: [[6274.59, 5663], [6281.96, 5661.79], [6281, 5655.92], [6273.63, 5657.13]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [6281.82, 355.14, 5654.77, 6281.47, 356.79, 5658.8, 6282.46, 356.79, 5658.64],
        [6282.46, 356.79, 5658.64, 6281.47, 356.79, 5658.8, 6283.11, 355.36, 5662.61],
        [6281.47, 356.79, 5658.8, 6274.1, 356.79, 5660.01, 6283.11, 355.36, 5662.61],
        [6283.11, 355.36, 5662.61, 6274.1, 356.79, 5660.01, 6273.77, 355.36, 5664.15],
        [6273.77, 355.36, 5664.15, 6274.1, 356.79, 5660.01, 6273.12, 356.79, 5660.18],
        [6273.12, 356.79, 5660.18, 6274.1, 356.79, 5660.01, 6272.48, 355.14, 5656.31],
        [6274.1, 356.79, 5660.01, 6281.47, 356.79, 5658.8, 6272.48, 355.14, 5656.31],
        [6281.47, 356.79, 5658.8, 6281.82, 355.14, 5654.77, 6272.48, 355.14, 5656.31]
      ]
    }],
    outline: [[6274.59, 5663], [6281.96, 5661.79], [6281, 5655.92], [6273.63, 5657.13]],
    doors: [
      { on: [[6273.63, 5657.13], [6274.59, 5663]], s: 2.97, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[6279.04, 5658.29, 357.69]]
  },
  {
    // The Alpbeiz Wisenalp, the alp's inn of before 1919 at Dischmastrasse 127 (one storey and the attic in the Swiss
    // building register; swisstopo names the Alpbeiz here; ridge 364.0; batches 2 and 0 of 11/1784/954, 112 m², its low
    // annex on the west under its own roof). No photograph shows it (Mapillary has no views here, and no web image search
    // could be run this round): a whitewashed rubble ground floor under dark logs, green shutters, a carved balcony to the
    // valley and its name in dark letters on the wall to the road are guessed after the huts, stables and holiday houses
    // of the Wisenalp, the Alpwise and the Jenatschenalp in the Dischma (whitewashed ground floors under dark logs or
    // larch boards, shutters, dark barns on rubble feet).
    id: 'w314873990', name: 'the Alpbeiz Wisenalp',
    exclude: [{ x: 6289.4, z: 5750.2, r: 3 }, { x: 6283.2, z: 5752.3, r: 3 }],
    floor: 354.38, storey: 3.3, base: 353.33, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 357.68, colour: C.logs },
    parts: [
      { ring: [[6288.08, 5753.69], [6291.32, 5753.35], [6290.64, 5746.85], [6287.4, 5747.19]], roof: 0 },
      { ring: [[6288.38, 5756.57], [6278.96, 5757.56], [6277.97, 5748.05], [6287.39, 5747.06]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [6288.08, 362.48, 5753.69, 6291.32, 361.97, 5753.35, 6288.03, 362.48, 5753.19],
        [6287.4, 362.48, 5747.19, 6287.45, 362.48, 5747.68, 6290.64, 361.97, 5746.85],
        [6287.45, 362.48, 5747.68, 6288.03, 362.48, 5753.19, 6290.64, 361.97, 5746.85],
        [6288.03, 362.48, 5753.19, 6291.32, 361.97, 5753.35, 6290.64, 361.97, 5746.85]
      ]
    }, {
      skin: 'slate',
      tris: [
        [6288.38, 364.03, 5751.75, 6287.88, 364.03, 5751.8, 6288.93, 361.41, 5757.02],
        [6287.88, 364.03, 5751.8, 6278.47, 364.03, 5752.79, 6288.93, 361.41, 5757.02],
        [6288.93, 361.41, 5757.02, 6278.47, 364.03, 5752.79, 6278.52, 361.41, 5758.11],
        [6278.52, 361.41, 5758.11, 6278.47, 364.03, 5752.79, 6277.97, 364.03, 5752.84],
        [6277.97, 364.03, 5752.84, 6278.47, 364.03, 5752.79, 6277.42, 361.41, 5747.6],
        [6277.42, 361.41, 5747.6, 6278.47, 364.03, 5752.79, 6287.83, 361.41, 5746.51],
        [6278.47, 364.03, 5752.79, 6287.88, 364.03, 5751.8, 6287.83, 361.41, 5746.51],
        [6287.88, 364.03, 5751.8, 6288.38, 364.03, 5751.75, 6287.83, 361.41, 5746.51]
      ]
    }],
    outline: [[6287.39, 5747.06], [6277.97, 5748.05], [6278.96, 5757.56], [6288.38, 5756.57], [6288.08, 5753.69], [6291.32, 5753.35], [6290.64, 5746.85], [6287.4, 5747.19]],
    balconies: [
      { on: [[6277.97, 5748.05], [6278.96, 5757.56]], s0: 0.5, s1: 9, floors: [357.68], depth: 1.1, rail: 'carved' },
      { on: [[6277.97, 5748.05], [6278.96, 5757.56]], s0: 3.75, s1: 5.75, floors: [360.98], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[6291.32, 5753.35], [6290.64, 5746.85]], s: 3.27, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[6284.64, 5751.24, 364.93]],
    letters: [
      { on: [[6291.32, 5753.35], [6290.64, 5746.85]], s: 3.27, w: 5.6, y0: 356.97, y1: 357.44, o: 0.04, key: 'wisenalp' }
    ]
  },
  {
    // The long stable of the Wisenalp at Dischmastrasse 127.1 (before 1919; ridge 368.0; batches 3 and 1 of 11/1784/954,
    // 181 m², with the little lean-to on its west). No photograph shows it (Mapillary has no views here, and no web image
    // search could be run this round): dark boards over a rubble foot with a row of small stable windows and hay doors are
    // guessed after the huts, stables and holiday houses of the Wisenalp, the Alpwise and the Jenatschenalp in the Dischma
    // (whitewashed ground floors under dark logs or larch boards, shutters, dark barns on rubble feet).
    id: 'w314873969', name: 'the stable of the Wisenalp',
    exclude: [{ x: 6307.9, z: 5730, r: 3 }, { x: 6302.5, z: 5736.5, r: 3 }],
    floor: 355.58, storey: 2.65, base: 354.53, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 358.23, colour: C.barn },
    winUpTo: 358.23,
    parts: [
      { ring: [[6296.3, 5728.91], [6298.42, 5736.77], [6319.38, 5731.12], [6317.26, 5723.26]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [6318.28, 368, 5727.05, 6297.32, 368, 5732.7, 6298.06, 366.02, 5737.38],
        [6298.06, 366.02, 5737.38, 6297.32, 368, 5732.7, 6296.84, 368, 5732.84],
        [6296.84, 368, 5732.84, 6297.32, 368, 5732.7, 6295.68, 366.02, 5728.56],
        [6297.32, 368, 5732.7, 6318.28, 368, 5727.05, 6295.68, 366.02, 5728.56],
        [6295.68, 366.02, 5728.56, 6318.28, 368, 5727.05, 6317.61, 366.02, 5722.65],
        [6317.61, 366.02, 5722.65, 6318.28, 368, 5727.05, 6318.77, 368, 5726.92],
        [6318.77, 368, 5726.92, 6318.28, 368, 5727.05, 6319.99, 366.02, 5731.47],
        [6318.28, 368, 5727.05, 6298.06, 366.02, 5737.38, 6319.99, 366.02, 5731.47]
      ]
    }],
    outline: [[6296.3, 5728.91], [6298.42, 5736.77], [6319.38, 5731.12], [6317.26, 5723.26]],
    doors: [
      { on: [[6296.3, 5728.91], [6298.42, 5736.77]], s: 4.07, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[6298.42, 5736.77], [6319.38, 5731.12]], s: 10.85, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of before 1919 at Dischmastrasse 127.2 on the Wisenalp (ridge 369.1; batch 4 of 11/1784/954, 90 m²). No
    // photograph shows it (Mapillary has no views here, and no web image search could be run this round): dark boards over
    // a rubble foot and a hay door are guessed after the huts, stables and holiday houses of the Wisenalp, the Alpwise and
    // the Jenatschenalp in the Dischma (whitewashed ground floors under dark logs or larch boards, shutters, dark barns on
    // rubble feet).
    id: 'w314873973', name: 'the barn at Dischmastrasse 127.2',
    exclude: [{ x: 6324.2, z: 5744.1, r: 3 }],
    floor: 359.64, storey: 2.65, base: 358.59, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 362.29, colour: C.barn },
    winUpTo: 362.29,
    parts: [
      { ring: [[6325.42, 5737.25], [6318.32, 5740.25], [6322.9, 5751.07], [6329.99, 5748.07]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [6325.68, 367.3, 5736.6, 6321.79, 369.14, 5738.79, 6330.65, 367.3, 5748.34],
        [6321.79, 369.14, 5738.79, 6326.36, 369.14, 5749.6, 6330.65, 367.3, 5748.34],
        [6330.65, 367.3, 5748.34, 6326.36, 369.14, 5749.6, 6326.56, 369.14, 5750.06],
        [6326.56, 369.14, 5750.06, 6326.36, 369.14, 5749.6, 6322.63, 367.3, 5751.72],
        [6326.36, 369.14, 5749.6, 6321.79, 369.14, 5738.79, 6322.63, 367.3, 5751.72],
        [6322.63, 367.3, 5751.72, 6321.79, 369.14, 5738.79, 6317.67, 367.3, 5739.99],
        [6317.67, 367.3, 5739.99, 6321.79, 369.14, 5738.79, 6321.59, 369.14, 5738.33],
        [6321.79, 369.14, 5738.79, 6325.68, 367.3, 5736.6, 6321.59, 369.14, 5738.33]
      ]
    }],
    outline: [[6325.42, 5737.25], [6318.32, 5740.25], [6322.9, 5751.07], [6329.99, 5748.07]],
    doors: [
      { on: [[6318.32, 5740.25], [6322.9, 5751.07]], s: 5.87, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of 1946–60 at Dischmastrasse 116 at the Bächwis (one storey and the attic in the Swiss building register;
    // ridge 347.3; batch 0 of 11/1782/954, 130 m²). No photograph shows it (Mapillary has no views here, and no web image
    // search could be run this round): white render under dark logs, green shutters and a timber balcony to the valley are
    // guessed after the huts, stables and holiday houses of the Wisenalp, the Alpwise and the Jenatschenalp in the Dischma
    // (whitewashed ground floors under dark logs or larch boards, shutters, dark barns on rubble feet).
    id: 'w257814452', name: 'the house at Dischmastrasse 116',
    exclude: [{ x: 5929.6, z: 5783.3, r: 3 }],
    floor: 338.5, storey: 2.67, base: 337.45, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 341.17, colour: C.logs },
    parts: [
      { ring: [[5937.1, 5778.55], [5926.63, 5777.77], [5926.44, 5780.42], [5923.16, 5780.18], [5922.18, 5788.74], [5926.43, 5789.06], [5926.56, 5787.22], [5936.41, 5787.95]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [5921.35, 343.86, 5789.44, 5922.96, 347.24, 5781.9, 5922.22, 347.24, 5781.84],
        [5922.22, 347.24, 5781.84, 5922.96, 347.24, 5781.9, 5922.5, 346.11, 5779.38],
        [5922.5, 346.11, 5779.38, 5922.96, 347.24, 5781.9, 5925.74, 346.11, 5779.62],
        [5922.96, 347.24, 5781.9, 5936.78, 347.25, 5782.92, 5925.74, 346.11, 5779.62],
        [5925.94, 344.88, 5776.97, 5925.74, 346.11, 5779.62, 5937.91, 344.88, 5777.85],
        [5925.74, 346.11, 5779.62, 5936.78, 347.25, 5782.92, 5937.91, 344.88, 5777.85],
        [5937.91, 344.88, 5777.85, 5936.78, 347.25, 5782.92, 5937.53, 347.25, 5782.98],
        [5937.53, 347.25, 5782.98, 5936.78, 347.25, 5782.92, 5937.1, 344.68, 5788.75],
        [5937.1, 344.68, 5788.75, 5936.78, 347.25, 5782.92, 5927.26, 344.68, 5788.02],
        [5936.78, 347.25, 5782.92, 5922.96, 347.24, 5781.9, 5927.26, 344.68, 5788.02],
        [5922.96, 347.24, 5781.9, 5921.35, 343.86, 5789.44, 5927.26, 344.68, 5788.02],
        [5921.35, 343.86, 5789.44, 5927.12, 343.86, 5789.86, 5927.26, 344.68, 5788.02]
      ]
    }],
    outline: [[5937.1, 5778.55], [5926.63, 5777.77], [5926.44, 5780.42], [5923.16, 5780.18], [5922.18, 5788.74], [5926.43, 5789.06], [5926.56, 5787.22], [5936.41, 5787.95]],
    balconies: [
      { on: [[5936.41, 5787.95], [5937.1, 5778.55]], s0: 0.5, s1: 8.75, floors: [341.17], depth: 1.3, rail: 'timber' },
      { on: [[5936.41, 5787.95], [5937.1, 5778.55]], s0: 3, s1: 7, floors: [343.84], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[5937.1, 5778.55], [5926.63, 5777.77]], s: 5.25, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[5927.51, 5783.14, 348.15]]
  },
  {
    // A barn of before 1919 at Dischmastrasse 116.1 at the Bächwis (ridge 347.0; batch 1 of 11/1782/954, 85 m²). No
    // photograph shows it (Mapillary has no views here, and no web image search could be run this round): dark boards over
    // a rubble foot and a hay door are guessed after the huts, stables and holiday houses of the Wisenalp, the Alpwise and
    // the Jenatschenalp in the Dischma (whitewashed ground floors under dark logs or larch boards, shutters, dark barns on
    // rubble feet).
    id: 'w257814460', name: 'the barn at Dischmastrasse 116.1',
    exclude: [{ x: 5935.4, z: 5800.5, r: 3 }],
    floor: 337.7, storey: 2.65, base: 336.65, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 340.35, colour: C.barn },
    winUpTo: 340.35,
    parts: [
      { ring: [[5934.83, 5807.29], [5941.82, 5798.39], [5935.92, 5793.75], [5928.92, 5802.65]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [5939.41, 346.98, 5795.22, 5938.79, 346.98, 5796.01, 5943.22, 345.33, 5798.22],
        [5943.22, 345.33, 5798.22, 5938.79, 346.98, 5796.01, 5934.99, 345.33, 5808.69],
        [5938.79, 346.98, 5796.01, 5931.8, 346.98, 5804.91, 5934.99, 345.33, 5808.69],
        [5934.99, 345.33, 5808.69, 5931.8, 346.98, 5804.91, 5931.18, 346.98, 5805.7],
        [5931.18, 346.98, 5805.7, 5931.8, 346.98, 5804.91, 5927.52, 345.33, 5802.82],
        [5931.8, 346.98, 5804.91, 5938.79, 346.98, 5796.01, 5927.52, 345.33, 5802.82],
        [5927.52, 345.33, 5802.82, 5938.79, 346.98, 5796.01, 5935.75, 345.33, 5792.35],
        [5938.79, 346.98, 5796.01, 5939.41, 346.98, 5795.22, 5935.75, 345.33, 5792.35]
      ]
    }],
    outline: [[5934.83, 5807.29], [5941.82, 5798.39], [5935.92, 5793.75], [5928.92, 5802.65]],
    doors: [
      { on: [[5941.82, 5798.39], [5935.92, 5793.75]], s: 3.75, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[5935.92, 5793.75], [5928.92, 5802.65]], s: 5.66, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A hunting hut of 1961–70 at Dischmastrasse 118 on the Alpwise (one storey in the Swiss building register; ridge
    // 370.9; batch 0 of 11/1784/951, 35 m²). No photograph shows it (Mapillary has no views here, and no web image search
    // could be run this round): dark logs over a rubble foot and a row of small windows with brown shutters are guessed
    // after the huts, stables and holiday houses of the Wisenalp, the Alpwise and the Jenatschenalp in the Dischma
    // (whitewashed ground floors under dark logs or larch boards, shutters, dark barns on rubble feet).
    id: 'w257814465', name: 'the Jagdhütte at Dischmastrasse 118',
    exclude: [{ x: 6225.5, z: 6105.1, r: 3 }],
    floor: 362.89, storey: 2.65, base: 361.84, colour: C.stone, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 365.54, colour: C.logs },
    winUpTo: 365.54,
    parts: [
      { ring: [[6225.89, 6109.43], [6229.63, 6106.44], [6225.1, 6100.77], [6221.36, 6103.76]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [6229.02, 370.9, 6104.07, 6228.24, 370.9, 6104.7, 6231.03, 369.37, 6106.6],
        [6228.24, 370.9, 6104.7, 6224.49, 370.9, 6107.69, 6231.03, 369.37, 6106.6],
        [6231.03, 369.37, 6106.6, 6224.49, 370.9, 6107.69, 6225.73, 369.37, 6110.84],
        [6225.73, 369.37, 6110.84, 6224.49, 370.9, 6107.69, 6223.71, 370.9, 6108.31],
        [6223.71, 370.9, 6108.31, 6224.49, 370.9, 6107.69, 6219.95, 368.03, 6103.6],
        [6219.95, 368.03, 6103.6, 6224.49, 370.9, 6107.69, 6225.26, 368.03, 6099.37],
        [6224.49, 370.9, 6107.69, 6228.24, 370.9, 6104.7, 6225.26, 368.03, 6099.37],
        [6228.24, 370.9, 6104.7, 6229.02, 370.9, 6104.07, 6225.26, 368.03, 6099.37]
      ]
    }],
    outline: [[6225.89, 6109.43], [6229.63, 6106.44], [6225.1, 6100.77], [6221.36, 6103.76]],
    doors: [
      { on: [[6225.89, 6109.43], [6229.63, 6106.44]], s: 2.39, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[6226.6, 6104.85, 371.8]]
  },
  {
    // An alp hut of 1971–80 at Dischmastrasse 118a on the Alpwise (one storey in the Swiss building register; ridge 371.4;
    // batch 1 of 11/1783/950, 80 m²). No photograph shows it (Mapillary has no views here, and no web image search could
    // be run this round): silver-grey logs over a rubble ground floor and a row of small windows are guessed after the
    // huts, stables and holiday houses of the Wisenalp, the Alpwise and the Jenatschenalp in the Dischma (whitewashed
    // ground floors under dark logs or larch boards, shutters, dark barns on rubble feet).
    id: 'w257814454', name: 'the Alphütte at Dischmastrasse 118a',
    exclude: [{ x: 6141.2, z: 6152.8, r: 3 }],
    floor: 365.5, storey: 2.65, base: 364.45, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 368.15, colour: C.greyLogs },
    winUpTo: 368.15,
    parts: [
      { ring: [[6139.49, 6159.19], [6147.65, 6152.46], [6142.81, 6146.59], [6134.65, 6153.32]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [6142.88, 370.32, 6145.89, 6145.12, 371.4, 6149.38, 6145.5, 371.4, 6149.07],
        [6145.5, 371.4, 6149.07, 6145.12, 371.4, 6149.38, 6148.36, 370.2, 6152.53],
        [6148.36, 370.2, 6152.53, 6145.12, 371.4, 6149.38, 6139.42, 370.2, 6159.89],
        [6145.12, 371.4, 6149.38, 6136.95, 371.4, 6156.12, 6139.42, 370.2, 6159.89],
        [6139.42, 370.2, 6159.89, 6136.95, 371.4, 6156.12, 6136.57, 371.4, 6156.44],
        [6136.57, 371.4, 6156.44, 6136.95, 371.4, 6156.12, 6133.95, 370.32, 6153.26],
        [6136.95, 371.4, 6156.12, 6145.12, 371.4, 6149.38, 6133.95, 370.32, 6153.26],
        [6145.12, 371.4, 6149.38, 6142.88, 370.32, 6145.89, 6133.95, 370.32, 6153.26]
      ]
    }],
    outline: [[6139.49, 6159.19], [6147.65, 6152.46], [6142.81, 6146.59], [6134.65, 6153.32]],
    doors: [
      { on: [[6147.65, 6152.46], [6142.81, 6146.59]], s: 3.8, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[6141.8, 6150.96, 372.3]]
  },
  {
    // An alp stable of 1986–90 at Dischmastrasse 118.1 on the Alpwise (ridge 370.7; batch 2 of 11/1783/950, 154 m²). No
    // photograph shows it (Mapillary has no views here, and no web image search could be run this round): a concrete foot
    // with a row of stable windows under larch boards and wide doors are guessed.
    id: 'w1525783084', name: 'the stable at Dischmastrasse 118.1',
    exclude: [{ x: 6172.6, z: 6156.1, r: 3 }],
    floor: 362.21, storey: 3.21, base: 361.16, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 365.42, colour: C.larch },
    winUpTo: 365.42,
    parts: [
      { ring: [[6169.64, 6164.46], [6181.23, 6157.92], [6175.56, 6147.87], [6163.97, 6154.41]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [6169.64, 370.71, 6164.46, 6181.23, 368.98, 6157.92, 6163.97, 370.71, 6154.41],
        [6163.97, 370.71, 6154.41, 6181.23, 368.98, 6157.92, 6175.56, 368.98, 6147.87]
      ]
    }],
    outline: [[6169.64, 6164.46], [6181.23, 6157.92], [6175.56, 6147.87], [6163.97, 6154.41]],
    doors: [
      { on: [[6181.23, 6157.92], [6175.56, 6147.87]], s: 2.88, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true },
      { on: [[6181.23, 6157.92], [6175.56, 6147.87]], s: 8.65, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // A holiday house of 1961–70 at Dischmastrasse 120 on the Alpwise (two storeys in the Swiss building register; ridge
    // 380.5; batches 1 and 0 of 11/1784/950, 182 m², two parts under two roofs). No photograph shows it (Mapillary has no
    // views here, and no web image search could be run this round): white render under larch boards, brown shutters and
    // timber balconies to the valley are guessed after the huts, stables and holiday houses of the Wisenalp, the Alpwise
    // and the Jenatschenalp in the Dischma (whitewashed ground floors under dark logs or larch boards, shutters, dark
    // barns on rubble feet).
    id: 'w257814458', name: 'the Ferienhaus at Dischmastrasse 120',
    exclude: [{ x: 6268.8, z: 6186.1, r: 3 }, { x: 6265.2, z: 6178.8, r: 3 }],
    floor: 369.55, storey: 2.7, base: 368.5, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 374.95, colour: C.larch },
    parts: [
      { ring: [[6261.63, 6185.66], [6265.85, 6192.72], [6275.89, 6186.73], [6271.68, 6179.66]], roof: 0 },
      { ring: [[6262.17, 6185.33], [6257.84, 6178.74], [6266.66, 6172.94], [6271.25, 6179.92]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [6261.63, 378, 6185.66, 6265.85, 378, 6192.72, 6266.79, 380.49, 6182.58],
        [6275.89, 378, 6186.73, 6271.68, 378, 6179.66, 6271.01, 380.49, 6189.64],
        [6271.68, 378, 6179.66, 6266.79, 380.49, 6182.58, 6271.01, 380.49, 6189.64],
        [6266.79, 380.49, 6182.58, 6265.85, 378, 6192.72, 6271.01, 380.49, 6189.64]
      ]
    }, {
      skin: 'roof',
      tris: [
        [6271.25, 376.19, 6179.92, 6262.44, 378.45, 6175.71, 6266.91, 378.45, 6182.51],
        [6266.91, 378.45, 6182.51, 6262.44, 378.45, 6175.71, 6262.17, 376.29, 6185.34],
        [6261.74, 376.09, 6185.59, 6262.17, 376.29, 6185.34, 6257.15, 376.09, 6178.6],
        [6262.17, 376.29, 6185.34, 6262.44, 378.45, 6175.71, 6257.15, 376.09, 6178.6],
        [6257.15, 376.09, 6178.6, 6262.44, 378.45, 6175.71, 6262.17, 378.45, 6175.29],
        [6262.17, 378.45, 6175.29, 6262.44, 378.45, 6175.71, 6266.81, 375.97, 6172.25],
        [6262.44, 378.45, 6175.71, 6271.25, 376.19, 6179.92, 6266.81, 375.97, 6172.25],
        [6271.25, 376.19, 6179.92, 6271.68, 375.97, 6179.66, 6266.81, 375.97, 6172.25],
        [6273.26, 375.97, 6182.08, 6271.68, 375.97, 6179.66, 6273.16, 376.02, 6182.15]
      ]
    }],
    outline: [[6261.63, 6185.66], [6265.85, 6192.72], [6275.89, 6186.73], [6271.68, 6179.66], [6271.25, 6179.92], [6266.66, 6172.94], [6257.84, 6178.74], [6262.17, 6185.33]],
    balconies: [
      { on: [[6266.66, 6172.94], [6257.84, 6178.74]], s0: 0.5, s1: 10, floors: [372.25], depth: 1.3, rail: 'timber' },
      { on: [[6266.66, 6172.94], [6257.84, 6178.74]], s0: 2.75, s1: 7.5, floors: [374.95], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[6266.66, 6172.94], [6257.84, 6178.74]], s: 5.28, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[6266, 6179.49, 379.35]]
  },
  {
    // A shed of 1961–70 at Dischmastrasse 120.1 beside the Ferienhaus (ridge 376.2; batch 2 of 11/1784/950, 70 m²). No
    // photograph shows it (Mapillary has no views here, and no web image search could be run this round): a rendered foot
    // under larch boards and a wide door are guessed.
    id: 'w257814462', name: 'the shed at Dischmastrasse 120.1',
    exclude: [{ x: 6249.7, z: 6184.5, r: 3 }],
    floor: 367.98, storey: 3.29, base: 366.93, colour: C.offWhite, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 371.27, colour: C.larch },
    winUpTo: 371.27,
    parts: [
      { ring: [[6248.45, 6190.73], [6255.71, 6182.61], [6250.92, 6178.33], [6243.71, 6186.4]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [6253.38, 376.19, 6180.53, 6246.15, 376.19, 6188.63, 6256.42, 374.72, 6182.57],
        [6256.42, 374.72, 6182.57, 6246.15, 376.19, 6188.63, 6248.49, 374.72, 6191.44],
        [6248.49, 374.72, 6191.44, 6246.15, 376.19, 6188.63, 6245.81, 376.19, 6189],
        [6245.81, 376.19, 6189, 6246.15, 376.19, 6188.63, 6243, 374.72, 6186.44],
        [6246.15, 376.19, 6188.63, 6253.38, 376.19, 6180.53, 6243, 374.72, 6186.44],
        [6243, 374.72, 6186.44, 6253.38, 376.19, 6180.53, 6250.88, 374.72, 6177.63],
        [6250.88, 374.72, 6177.63, 6253.38, 376.19, 6180.53, 6253.72, 376.19, 6180.16],
        [6253.38, 376.19, 6180.53, 6256.42, 374.72, 6182.57, 6253.72, 376.19, 6180.16]
      ]
    }],
    outline: [[6248.45, 6190.73], [6255.71, 6182.61], [6250.92, 6178.33], [6243.71, 6186.4]],
    doors: [
      { on: [[6250.92, 6178.33], [6243.71, 6186.4]], s: 5.41, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // An old farmhouse of before 1919 at Dischmastrasse 124 under the Jenatschenalp, a holiday house today (one storey and
    // the attic in the Swiss building register; ridge 385.2; batches 5 and 3 of 11/1784/948, 194 m², its higher back part
    // up the slope); the survey's roof lying at the ground without walls beside it (an earth cellar, in no list and
    // without an OpenStreetMap building) is taken out, nothing drawn. No photograph shows it (Mapillary has no views here,
    // and no web image search could be run this round): a whitewashed rubble ground floor under dark logs, green shutters
    // and a carved balcony to the valley are guessed after the huts, stables and holiday houses of the Wisenalp, the
    // Alpwise and the Jenatschenalp in the Dischma (whitewashed ground floors under dark logs or larch boards, shutters,
    // dark barns on rubble feet).
    id: 'w257814469', name: 'the Ferienhaus at Dischmastrasse 124',
    exclude: [{ x: 6329.1, z: 6349, r: 3 }, { x: 6339.5, z: 6343.8, r: 3 }, { x: 6326.8, z: 6360.7, r: 3 }],
    floor: 373.09, storey: 3.3, base: 372.04, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 376.39, colour: C.logs },
    parts: [
      { ring: [[6332.73, 6347.94], [6332.98, 6347.76], [6334.6, 6352.4], [6326.54, 6355.04], [6323.6, 6346.3], [6331.34, 6343.06], [6332.67, 6346.9], [6332.32, 6346.94]], roof: 0 },
      { ring: [[6330.84, 6343.27], [6330.59, 6342.66], [6344.54, 6337.01], [6348.37, 6346.46], [6342.19, 6348.96]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [6332.98, 385.17, 6347.76, 6332.73, 385.14, 6347.94, 6334.6, 385.17, 6352.4],
        [6334.6, 385.17, 6352.4, 6332.73, 385.14, 6347.94, 6326.54, 384.24, 6355.04],
        [6326.54, 384.24, 6355.04, 6332.73, 385.14, 6347.94, 6323.6, 384.24, 6346.3],
        [6332.67, 385.17, 6346.9, 6331.34, 385.16, 6343.06, 6332.32, 385.13, 6346.94],
        [6331.34, 385.16, 6343.06, 6323.6, 384.24, 6346.3, 6332.32, 385.13, 6346.94],
        [6323.6, 384.24, 6346.3, 6332.73, 385.14, 6347.94, 6332.32, 385.13, 6346.94]
      ]
    }, {
      skin: 'slate',
      tris: [
        [6333.99, 381.25, 6350.65, 6341.67, 381.25, 6347.53, 6332.98, 382.52, 6347.76],
        [6332.73, 382.49, 6347.94, 6332.98, 382.52, 6347.76, 6332.53, 382.7, 6347.45],
        [6332.98, 382.52, 6347.76, 6341.67, 381.25, 6347.53, 6332.53, 382.7, 6347.45],
        [6332.32, 382.48, 6346.94, 6332.53, 382.7, 6347.45, 6332.67, 382.52, 6346.9],
        [6330.84, 380.89, 6343.27, 6331.34, 380.89, 6343.06, 6330.59, 380.62, 6342.66],
        [6330.59, 380.62, 6342.66, 6331.34, 380.89, 6343.06, 6344.54, 380.62, 6337.01],
        [6344.54, 380.62, 6337.01, 6331.34, 380.89, 6343.06, 6346.49, 382.7, 6341.8],
        [6331.34, 380.89, 6343.06, 6332.67, 382.52, 6346.9, 6346.49, 382.7, 6341.8],
        [6332.67, 382.52, 6346.9, 6332.53, 382.7, 6347.45, 6346.49, 382.7, 6341.8],
        [6332.53, 382.7, 6347.45, 6341.67, 381.25, 6347.53, 6346.49, 382.7, 6341.8],
        [6346.49, 382.7, 6341.8, 6341.67, 381.25, 6347.53, 6348.37, 380.62, 6346.46],
        [6348.37, 380.62, 6346.46, 6341.67, 381.25, 6347.53, 6342.2, 380.62, 6348.96]
      ]
    }],
    steps: [
      [6332.53, 382.7, 6347.45, 6332.32, 382.48, 6346.94, 6332.73, 382.49, 6347.94]
    ],
    outline: [[6342.19, 6348.96], [6348.37, 6346.46], [6344.54, 6337.01], [6330.59, 6342.66], [6330.84, 6343.27], [6323.6, 6346.3], [6326.54, 6355.04], [6334.6, 6352.4], [6332.98, 6347.76], [6332.73, 6347.94], [6332.32, 6346.94], [6332.67, 6346.9], [6331.53, 6343.62]],
    balconies: [
      { on: [[6332.67, 6346.9], [6331.34, 6343.06]], s0: 0.5, s1: 3, floors: [379.69], depth: 1.1, rail: 'carved' },
      { on: [[6334.6, 6352.4], [6332.98, 6347.76]], s0: 0.5, s1: 4.25, floors: [379.69], depth: 1.1, rail: 'carved' },
      { on: [[6348.37, 6346.46], [6344.54, 6337.01]], s0: 0.5, s1: 9.5, floors: [376.39], depth: 1.1, rail: 'carved' },
      { on: [[6348.37, 6346.46], [6344.54, 6337.01]], s0: 3.75, s1: 6.25, floors: [379.69], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[6332.67, 6346.9], [6331.34, 6343.06]], s: 2.03, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[6337.75, 6346.31, 383.6]]
  },
  {
    // The big stable and barn of before 1919 at Dischmastrasse 124a beside the farmhouse (ridge 385.7; batches 6 and 4 of
    // 11/1784/948, 249 m², with the flat-roofed lean-to on its south-west). No photograph shows it (Mapillary has no views
    // here, and no web image search could be run this round): dark boards over a rubble foot with a row of small stable
    // windows and hay doors are guessed after the huts, stables and holiday houses of the Wisenalp, the Alpwise and the
    // Jenatschenalp in the Dischma (whitewashed ground floors under dark logs or larch boards, shutters, dark barns on
    // rubble feet).
    id: 'w1525783085', name: 'the stable at Dischmastrasse 124a',
    exclude: [{ x: 6336.6, z: 6358.4, r: 3 }, { x: 6338.3, z: 6349.9, r: 3 }],
    floor: 373.56, storey: 2.65, base: 372.51, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 376.21, colour: C.barn },
    winUpTo: 376.21,
    parts: [
      { ring: [[6333.1, 6365.51], [6329.89, 6366.53], [6326.17, 6355.16], [6342.63, 6349.77], [6346.94, 6362.9], [6339.12, 6365.25], [6333.63, 6367.01]], roof: 0 },
      { ring: [[6333.99, 6350.65], [6341.67, 6347.53], [6342.5, 6349.81], [6334.6, 6352.4]], top: 381.72 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [6333.63, 383.72, 6367.01, 6339.12, 385.69, 6365.25, 6333.1, 383.71, 6365.51],
        [6329.89, 382.56, 6366.53, 6333.1, 383.71, 6365.51, 6326.17, 382.56, 6355.16],
        [6326.17, 382.56, 6355.16, 6333.1, 383.71, 6365.51, 6334.88, 385.69, 6352.31],
        [6333.1, 383.71, 6365.51, 6339.12, 385.69, 6365.25, 6334.88, 385.69, 6352.31],
        [6334.88, 385.69, 6352.31, 6339.12, 385.69, 6365.25, 6342.63, 381.78, 6349.77],
        [6339.12, 385.69, 6365.25, 6346.94, 381.78, 6362.9, 6342.63, 381.78, 6349.77]
      ]
    }],
    outline: [[6333.63, 6367.01], [6339.12, 6365.25], [6346.94, 6362.9], [6342.63, 6349.77], [6342.5, 6349.81], [6341.67, 6347.53], [6333.99, 6350.65], [6334.6, 6352.4], [6326.17, 6355.16], [6329.89, 6366.53], [6333.1, 6365.51]],
    doors: [
      { on: [[6346.94, 6362.9], [6342.63, 6349.77]], s: 6.91, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[6342.63, 6349.77], [6326.17, 6355.16]], s: 8.66, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable of 1961–70 at Dischmastrasse 124.1 south of the farmhouse under a flat roof (ridge 381.5; batch 2 of
    // 11/1784/948, 144 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this
    // round): a rendered foot under larch boards, a row of small windows and a wide door are guessed.
    id: 'w257814450', name: 'the stable at Dischmastrasse 124.1',
    exclude: [{ x: 6325.9, z: 6380.7, r: 3 }],
    floor: 376.16, storey: 2.65, base: 375.11, colour: C.offWhite, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 378.81, colour: C.larch },
    winUpTo: 378.81,
    parts: [
      { ring: [[6325.9, 6371.23], [6333.39, 6386.44], [6325.79, 6390.18], [6318.3, 6374.97]], top: 381.46 }
    ],
    roofs: [],
    outline: [[6325.9, 6371.23], [6333.39, 6386.44], [6325.79, 6390.18], [6318.3, 6374.97]],
    cornice: { out: 0.4, thick: 0.25, colour: [0.11, 0.06, 0.032] },
    doors: [
      { on: [[6333.39, 6386.44], [6325.9, 6371.23]], s: 8.48, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // The alp's hut and stable of before 1919 at Dischmastrasse 126 on the Schürlialp (one storey in the Swiss building
    // register; ridge 405.9; batch 0 of 11/1786/943, 175 m²). No photograph shows it (Mapillary has no views here, and no
    // web image search could be run this round): silver-grey logs over a whitewashed rubble ground floor, a row of small
    // windows and green shutters are guessed after the alp huts and stables round Davos (grey weathered logs and boards on
    // rubble feet, small windows, roofs of grey slabs).
    id: 'w314877440', name: 'the alp hut at Dischmastrasse 126',
    exclude: [{ x: 6691.4, z: 6957.3, r: 3 }],
    floor: 396.5, storey: 2.99, base: 395.45, colour: C.stone, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 399.49, colour: C.greyLogs },
    winUpTo: 399.49,
    parts: [
      { ring: [[6698.15, 6963.73], [6696.98, 6949.83], [6685.29, 6950.81], [6685.46, 6952.68], [6684.69, 6952.75], [6685.18, 6957.05], [6684.79, 6957.1], [6685.44, 6964.8]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [6692.35, 405.9, 6964.72, 6692.31, 405.9, 6964.22, 6684.99, 402.62, 6965.34],
        [6684.26, 402.62, 6956.67, 6684.99, 402.62, 6965.34, 6684.62, 402.78, 6956.62],
        [6684.99, 402.62, 6965.34, 6692.31, 405.9, 6964.22, 6684.62, 402.78, 6956.62],
        [6692.31, 405.9, 6964.22, 6691.14, 405.9, 6950.32, 6684.62, 402.78, 6956.62],
        [6684.14, 402.72, 6952.3, 6684.62, 402.78, 6956.62, 6684.91, 403.07, 6952.23],
        [6684.62, 402.78, 6956.62, 6691.14, 405.9, 6950.32, 6684.91, 403.07, 6952.23],
        [6684.91, 403.07, 6952.23, 6691.14, 405.9, 6950.32, 6684.75, 403.07, 6950.36],
        [6684.75, 403.07, 6950.36, 6691.14, 405.9, 6950.32, 6691.09, 405.9, 6949.82],
        [6691.09, 405.9, 6949.82, 6691.14, 405.9, 6950.32, 6697.43, 402.62, 6949.29],
        [6697.43, 402.62, 6949.29, 6691.14, 405.9, 6950.32, 6698.69, 402.62, 6964.19],
        [6691.14, 405.9, 6950.32, 6692.31, 405.9, 6964.22, 6698.69, 402.62, 6964.19],
        [6692.31, 405.9, 6964.22, 6692.35, 405.9, 6964.72, 6698.69, 402.62, 6964.19]
      ]
    }],
    outline: [[6698.15, 6963.73], [6696.98, 6949.83], [6685.29, 6950.81], [6685.46, 6952.68], [6684.69, 6952.75], [6685.18, 6957.05], [6684.79, 6957.1], [6685.44, 6964.8]],
    doors: [
      { on: [[6685.44, 6964.8], [6698.15, 6963.73]], s: 6.38, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[6692.81, 6959.43, 406.8]]
  },
  {
    // The long alp stable of before 1919 at Dischmastrasse 126a on the Schürlialp (ridge 407.6; batch 0 of 11/1786/942,
    // 194 m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this round): grey
    // weathered boards over a rubble foot, a row of small stable windows and stable doors are guessed after the alp huts
    // and stables round Davos (grey weathered logs and boards on rubble feet, small windows, roofs of grey slabs).
    id: 'w314877444', name: 'the stable at Dischmastrasse 126a',
    exclude: [{ x: 6602.7, z: 6995.9, r: 3 }],
    floor: 400.2, storey: 2.65, base: 399.15, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 402.85, colour: C.greyLogs },
    winUpTo: 402.85,
    parts: [
      { ring: [[6604.59, 7006.22], [6610.91, 6989.6], [6600.73, 6985.73], [6594.42, 7002.36]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [6594.68, 407.5, 7002.73, 6594.78, 407.5, 7002.49, 6594.09, 407.63, 7002.5],
        [6594.78, 407.5, 7002.49, 6594.98, 407.5, 7001.99, 6594.09, 407.63, 7002.5],
        [6602.33, 405.86, 7005.63, 6604.74, 405.34, 7006.55, 6602.43, 405.86, 7005.4],
        [6602.43, 405.86, 7005.4, 6604.74, 405.34, 7006.55, 6602.59, 405.86, 7004.97],
        [6604.74, 405.34, 7006.55, 6611.23, 405.34, 6989.45, 6602.59, 405.86, 7004.97],
        [6594.09, 407.63, 7002.5, 6594.98, 407.5, 7001.99, 6600.59, 407.63, 6985.41],
        [6594.98, 407.5, 7001.99, 6602.59, 405.86, 7004.97, 6600.59, 407.63, 6985.41],
        [6602.59, 405.86, 7004.97, 6611.23, 405.34, 6989.45, 6600.59, 407.63, 6985.41]
      ]
    }],
    outline: [[6604.59, 7006.22], [6610.91, 6989.6], [6600.73, 6985.73], [6594.42, 7002.36]],
    doors: [
      { on: [[6604.59, 7006.22], [6610.91, 6989.6]], s: 8.89, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[6600.73, 6985.73], [6594.42, 7002.36]], s: 8.89, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An alp stable of before 1919 at Dischmastrasse 126b on the Schürlialp (ridge 408.8; batch 1 of 11/1786/942, 142 m²).
    // No photograph shows it (Mapillary has no views here, and no web image search could be run this round): grey
    // weathered boards over a rubble foot and stable doors are guessed after the alp huts and stables round Davos (grey
    // weathered logs and boards on rubble feet, small windows, roofs of grey slabs).
    id: 'w1525783087', name: 'the stable at Dischmastrasse 126b',
    exclude: [{ x: 6595.9, z: 7010.8, r: 3 }],
    floor: 400.43, storey: 3.3, base: 399.38, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 403.73, colour: C.greyLogs },
    winUpTo: 403.73,
    parts: [
      { ring: [[6588.88, 7016.84], [6596.97, 7020.01], [6602.92, 7004.83], [6594.83, 7001.66]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [6588.88, 408.83, 7016.84, 6596.97, 407.89, 7020.01, 6594.83, 408.83, 7001.66],
        [6594.83, 408.83, 7001.66, 6596.97, 407.89, 7020.01, 6602.92, 407.89, 7004.83]
      ]
    }],
    outline: [[6588.88, 7016.84], [6596.97, 7020.01], [6602.92, 7004.83], [6594.83, 7001.66]],
    doors: [
      { on: [[6596.97, 7020.01], [6602.92, 7004.83]], s: 8.15, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A small barn of before 1919 at Dischmastrasse 126b on the Schürlialp (ridge 405.6; batch 2 of 11/1786/942, 61 m²).
    // No photograph shows it (Mapillary has no views here, and no web image search could be run this round): grey
    // weathered boards over a rubble foot and a hay door are guessed after the alp huts and stables round Davos (grey
    // weathered logs and boards on rubble feet, small windows, roofs of grey slabs).
    id: 'w314877442', name: 'the barn at Dischmastrasse 126b',
    exclude: [{ x: 6600, z: 7025.1, r: 3 }],
    floor: 399.79, storey: 3.3, base: 398.74, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 403.09, colour: C.greyLogs },
    winUpTo: 403.09,
    parts: [
      { ring: [[6601.94, 7030.27], [6605.16, 7023.15], [6598.05, 7019.93], [6594.83, 7027.06]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [6598.1, 405.63, 7028.54, 6601.32, 405.63, 7021.41, 6597.8, 403.88, 7019.27],
        [6597.8, 403.88, 7019.27, 6601.32, 405.63, 7021.41, 6601.53, 405.63, 7020.96],
        [6601.53, 405.63, 7020.96, 6601.32, 405.63, 7021.41, 6605.82, 403.88, 7022.9],
        [6601.32, 405.63, 7021.41, 6598.1, 405.63, 7028.54, 6605.82, 403.88, 7022.9],
        [6605.82, 403.88, 7022.9, 6598.1, 405.63, 7028.54, 6602.19, 403.88, 7030.93],
        [6602.19, 403.88, 7030.93, 6598.1, 405.63, 7028.54, 6597.89, 405.63, 7028.99],
        [6597.89, 405.63, 7028.99, 6598.1, 405.63, 7028.54, 6594.17, 403.88, 7027.31],
        [6598.1, 405.63, 7028.54, 6597.8, 403.88, 7019.27, 6594.17, 403.88, 7027.31]
      ]
    }],
    outline: [[6601.94, 7030.27], [6605.16, 7023.15], [6598.05, 7019.93], [6594.83, 7027.06]],
    doors: [
      { on: [[6601.94, 7030.27], [6605.16, 7023.15]], s: 3.91, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[6598.05, 7019.93], [6594.83, 7027.06]], s: 3.91, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The Berggasthaus Dürrboden at Dischmastrasse 128 at the head of the Dischma road (before 1919, three storeys in the
    // Swiss building register; ridge 458.7; batch 0 of 11/1790/932, 228 m²). No photograph shows it (Mapillary has no
    // views here, and no web image search could be run this round): a whitewashed ground floor under dark logs, green
    // shutters, carved balconies to the valley and its name in dark letters on the wall to the road are guessed after the
    // huts and barns of Dürrboden at the head of the Dischma (grey weathered logs and dark boards on rubble feet, small
    // windows, roofs of grey slabs).
    id: 'w257816771', name: 'the Berggasthaus Dürrboden',
    exclude: [{ x: 7314, z: 8087.9, r: 3 }],
    floor: 446.63, storey: 2.65, base: 445.58, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 451.93, colour: C.logs },
    parts: [
      { ring: [[7309.29, 8097.77], [7324.67, 8089.98], [7318.69, 8078.18], [7303.35, 8085.97]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [7304.67, 455.09, 8088.65, 7314.85, 458.55, 8089.68, 7303.33, 454.95, 8085.98],
        [7303.33, 454.95, 8085.98, 7314.85, 458.55, 8089.68, 7303.35, 454.98, 8085.97],
        [7314.85, 458.55, 8089.68, 7314.75, 458.71, 8089.46, 7303.35, 454.98, 8085.97],
        [7303.35, 454.98, 8085.97, 7314.75, 458.71, 8089.46, 7318.66, 454.98, 8078.2],
        [7314.75, 458.71, 8089.46, 7314.85, 458.55, 8089.68, 7318.66, 454.98, 8078.2],
        [7318.66, 454.98, 8078.2, 7314.85, 458.55, 8089.68, 7318.68, 454.95, 8078.19],
        [7318.68, 454.95, 8078.19, 7314.85, 458.55, 8089.68, 7320.05, 455.09, 8080.86],
        [7322.39, 456.53, 8091.13, 7320.05, 455.09, 8080.86, 7321.26, 457, 8091.71],
        [7320.05, 455.09, 8080.86, 7314.85, 458.55, 8089.68, 7321.26, 457, 8091.71],
        [7321.26, 457, 8091.71, 7314.85, 458.55, 8089.68, 7312.71, 457, 8096.04],
        [7314.85, 458.55, 8089.68, 7304.67, 455.09, 8088.65, 7312.71, 457, 8096.04],
        [7312.71, 457, 8096.04, 7304.67, 455.09, 8088.65, 7311.58, 456.53, 8096.62],
        [7311.58, 456.53, 8096.62, 7304.67, 455.09, 8088.65, 7308.85, 454.53, 8099.12],
        [7308.85, 454.53, 8099.12, 7304.67, 455.09, 8088.65, 7301.97, 454.53, 8085.54],
        [7304.67, 455.09, 8088.65, 7303.33, 454.95, 8085.98, 7301.97, 454.53, 8085.54],
        [7303.33, 454.95, 8085.98, 7303.35, 454.98, 8085.97, 7301.97, 454.53, 8085.54],
        [7303.35, 454.98, 8085.97, 7318.66, 454.98, 8078.2, 7301.97, 454.53, 8085.54],
        [7301.97, 454.53, 8085.54, 7318.66, 454.98, 8078.2, 7319.13, 454.53, 8076.84],
        [7318.66, 454.98, 8078.2, 7318.68, 454.95, 8078.19, 7319.13, 454.53, 8076.84],
        [7318.68, 454.95, 8078.19, 7320.05, 455.09, 8080.86, 7319.13, 454.53, 8076.84],
        [7319.13, 454.53, 8076.84, 7320.05, 455.09, 8080.86, 7326.01, 454.53, 8090.42],
        [7320.05, 455.09, 8080.86, 7322.39, 456.53, 8091.13, 7326.01, 454.53, 8090.42],
        [7326.01, 454.53, 8090.42, 7322.39, 456.53, 8091.13, 7322.62, 456.67, 8092.14],
        [7322.39, 456.53, 8091.13, 7321.26, 457, 8091.71, 7322.62, 456.67, 8092.14],
        [7322.62, 456.67, 8092.14, 7321.26, 457, 8091.71, 7312.25, 456.67, 8097.4],
        [7321.26, 457, 8091.71, 7312.71, 457, 8096.04, 7312.25, 456.67, 8097.4],
        [7312.71, 457, 8096.04, 7311.58, 456.53, 8096.62, 7312.25, 456.67, 8097.4],
        [7311.58, 456.53, 8096.62, 7308.85, 454.53, 8099.12, 7312.25, 456.67, 8097.4]
      ]
    }],
    outline: [[7309.29, 8097.77], [7324.67, 8089.98], [7318.69, 8078.18], [7303.35, 8085.97]],
    balconies: [
      { on: [[7318.69, 8078.18], [7303.35, 8085.97]], s0: 0.5, s1: 16.5, floors: [449.28, 451.93], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[7303.35, 8085.97], [7309.29, 8097.77]], s: 6.61, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[7314.75, 8089.46, 459.61]],
    letters: [
      { on: [[7303.35, 8085.97], [7309.29, 8097.77]], s: 6.61, w: 11, y0: 448.8, y1: 449.72, o: 0.04, key: 'duerrboden' }
    ]
  },
  {
    // The farmhouse of before 1919 at Dischmastrasse 130 at Dürrboden (two storeys in the Swiss building register; ridge
    // 458.5; batch 3 of 11/1790/932, 138 m²). No photograph shows it (Mapillary has no views here, and no web image search
    // could be run this round): a whitewashed rubble ground floor under dark logs, brown shutters and a carved balcony to
    // the valley are guessed after the huts and barns of Dürrboden at the head of the Dischma (grey weathered logs and
    // dark boards on rubble feet, small windows, roofs of grey slabs).
    id: 'w257816767', name: 'the farmhouse at Dischmastrasse 130',
    exclude: [{ x: 7292.5, z: 8105.9, r: 3 }],
    floor: 448.28, storey: 2.65, base: 447.23, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 450.93, colour: C.logs },
    parts: [
      { ring: [[7288.73, 8113.52], [7284.08, 8105.41], [7295.73, 8098.75], [7300.91, 8107.8], [7293.16, 8112.24]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [7295.92, 456.04, 8098.06, 7298.31, 458.46, 8103.26, 7298.75, 458.46, 8103.01],
        [7298.75, 458.46, 8103.01, 7298.31, 458.46, 8103.26, 7301.6, 456.13, 8107.99],
        [7293.46, 456.13, 8112.64, 7301.6, 456.13, 8107.99, 7293.16, 456.33, 8112.24],
        [7293.16, 456.33, 8112.24, 7301.6, 456.13, 8107.99, 7292.56, 456.76, 8111.38],
        [7301.6, 456.13, 8107.99, 7298.31, 458.46, 8103.26, 7292.56, 456.76, 8111.38],
        [7292.56, 456.76, 8111.38, 7298.31, 458.46, 8103.26, 7291.85, 456.93, 8111.3],
        [7298.31, 458.46, 8103.26, 7286.67, 458.46, 8109.92, 7291.85, 456.93, 8111.3],
        [7291.85, 456.93, 8111.3, 7286.67, 458.46, 8109.92, 7288.73, 456.78, 8113.52],
        [7288.32, 456.76, 8113.81, 7288.73, 456.78, 8113.52, 7286.23, 458.46, 8110.17],
        [7288.73, 456.78, 8113.52, 7286.67, 458.46, 8109.92, 7286.23, 458.46, 8110.17],
        [7286.23, 458.46, 8110.17, 7286.67, 458.46, 8109.92, 7283.4, 456.04, 8105.23],
        [7286.67, 458.46, 8109.92, 7298.31, 458.46, 8103.26, 7283.4, 456.04, 8105.23],
        [7298.31, 458.46, 8103.26, 7295.92, 456.04, 8098.06, 7283.4, 456.04, 8105.23]
      ]
    }],
    outline: [[7288.73, 8113.52], [7284.08, 8105.41], [7295.73, 8098.75], [7300.91, 8107.8], [7293.16, 8112.24]],
    balconies: [
      { on: [[7300.91, 8107.8], [7295.73, 8098.75]], s0: 0.5, s1: 9.75, floors: [450.93, 453.58], depth: 1.1, rail: 'carved' },
      { on: [[7295.73, 8098.75], [7284.08, 8105.41]], s0: 0.5, s1: 12.75, floors: [450.93, 453.58], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[7300.91, 8107.8], [7295.73, 8098.75]], s: 5.21, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[7293.92, 8104.73, 459.36]]
  },
  {
    // The stable of 1919–45 at Dischmastrasse 130.2 at Dürrboden behind the farmhouse (ridge 459.3; batches 7 and 5 of
    // 11/1790/932, 137 m², with the lean-to on its east). No photograph shows it (Mapillary has no views here, and no web
    // image search could be run this round): dark boards over a rubble foot with a row of small stable windows and a hay
    // door are guessed after the huts and barns of Dürrboden at the head of the Dischma (grey weathered logs and dark
    // boards on rubble feet, small windows, roofs of grey slabs).
    id: 'w1525783089', name: 'the stable at Dischmastrasse 130.2',
    exclude: [{ x: 7302.7, z: 8122.6, r: 3 }, { x: 7293, z: 8119.1, r: 3 }],
    floor: 449.08, storey: 2.85, base: 448.03, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 451.93, colour: C.barn },
    winUpTo: 451.93,
    parts: [
      { ring: [[7299.69, 8121.41], [7304.72, 8118.64], [7306.93, 8122.66], [7299.7, 8126.64], [7298.07, 8123.66]], roof: 0 },
      { ring: [[7285.63, 8115.72], [7291.85, 8111.3], [7292.56, 8111.38], [7300.21, 8122.14], [7293.94, 8126.6], [7293.27, 8126.46]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [7298.1, 457.71, 8125.28, 7298.75, 457.71, 8124.91, 7297.45, 457.22, 8124.1],
        [7297.45, 457.22, 8124.1, 7298.75, 457.71, 8124.91, 7298.07, 457.19, 8123.66],
        [7298.07, 457.19, 8123.66, 7298.75, 457.71, 8124.91, 7300.21, 457.08, 8122.14],
        [7298.75, 457.71, 8124.91, 7305.98, 457.71, 8120.93, 7300.21, 457.08, 8122.14],
        [7299.25, 456.48, 8120.79, 7299.69, 456.75, 8121.41, 7305.01, 456.48, 8117.62],
        [7299.69, 456.75, 8121.41, 7300.21, 457.08, 8122.14, 7305.01, 456.48, 8117.62],
        [7300.21, 457.08, 8122.14, 7305.98, 457.71, 8120.93, 7305.01, 456.48, 8117.62],
        [7305.01, 456.48, 8117.62, 7305.98, 457.71, 8120.93, 7306.64, 457.71, 8120.57],
        [7306.64, 457.71, 8120.57, 7305.98, 457.71, 8120.93, 7307.95, 456.57, 8122.95],
        [7305.98, 457.71, 8120.93, 7298.75, 457.71, 8124.91, 7307.95, 456.57, 8122.95],
        [7307.95, 456.57, 8122.95, 7298.75, 457.71, 8124.91, 7299.41, 456.57, 8127.66],
        [7298.75, 457.71, 8124.91, 7298.1, 457.71, 8125.28, 7299.41, 456.57, 8127.66]
      ]
    }, {
      skin: 'slate',
      tris: [
        [7288.67, 459.3, 8112.95, 7288.96, 459.3, 8113.35, 7291.11, 458.33, 8111.22],
        [7291.11, 458.33, 8111.22, 7288.96, 459.3, 8113.35, 7291.85, 458.15, 8111.3],
        [7291.85, 458.15, 8111.3, 7288.96, 459.3, 8113.35, 7292.56, 457.98, 8111.38],
        [7292.56, 457.98, 8111.38, 7288.96, 459.3, 8113.35, 7293.23, 457.82, 8111.46],
        [7288.96, 459.3, 8113.35, 7296.89, 459.3, 8124.5, 7293.23, 457.82, 8111.46],
        [7293.23, 457.82, 8111.46, 7296.89, 459.3, 8124.5, 7300.91, 457.82, 8122.25],
        [7300.91, 457.82, 8122.25, 7296.89, 459.3, 8124.5, 7297.18, 459.3, 8124.9],
        [7294.19, 458.11, 8127.03, 7297.18, 459.3, 8124.9, 7293.94, 458.13, 8126.6],
        [7297.18, 459.3, 8124.9, 7296.89, 459.3, 8124.5, 7293.94, 458.13, 8126.6],
        [7293.94, 458.13, 8126.6, 7296.89, 459.3, 8124.5, 7293.72, 458.14, 8126.21],
        [7296.89, 459.3, 8124.5, 7288.96, 459.3, 8113.35, 7293.72, 458.14, 8126.21],
        [7292.84, 457.81, 8126.71, 7293.27, 457.98, 8126.47, 7284.93, 457.82, 8115.61],
        [7293.27, 457.98, 8126.47, 7293.72, 458.14, 8126.21, 7284.93, 457.82, 8115.61],
        [7293.72, 458.14, 8126.21, 7288.96, 459.3, 8113.35, 7284.93, 457.82, 8115.61],
        [7288.96, 459.3, 8113.35, 7288.67, 459.3, 8112.95, 7284.93, 457.82, 8115.61]
      ]
    }],
    outline: [[7293.27, 8126.46], [7293.94, 8126.6], [7298.07, 8123.66], [7299.7, 8126.64], [7306.93, 8122.66], [7304.72, 8118.64], [7299.69, 8121.41], [7292.56, 8111.38], [7291.85, 8111.3], [7285.63, 8115.72]],
    doors: [
      { on: [[7300.21, 8122.14], [7292.56, 8111.38]], s: 6.6, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1919–45 north of the farmhouse at Dischmastrasse 130 at Dürrboden (the register gives it the stable's
    // number 130.2; ridge 463.2; batch 0 of 11/1790/931, 57 m²). No photograph shows it (Mapillary has no views here, and
    // no web image search could be run this round): dark boards over a rubble foot and a hay door are guessed after the
    // huts and barns of Dürrboden at the head of the Dischma (grey weathered logs and dark boards on rubble feet, small
    // windows, roofs of grey slabs).
    id: 'w1525783088', name: 'the barn north of Dischmastrasse 130',
    exclude: [{ x: 7292.3, z: 8131.3, r: 3 }],
    floor: 450.55, storey: 2.65, base: 449.5, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 453.2, colour: C.barn },
    winUpTo: 453.2,
    parts: [
      { ring: [[7297.44, 8132.75], [7290.88, 8136.48], [7287.17, 8129.94], [7293.72, 8126.21]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [7296.56, 463.18, 8129.19, 7295.69, 463.18, 8129.69, 7298.8, 460.72, 8133.13],
        [7295.69, 463.18, 8129.69, 7289.14, 463.18, 8133.41, 7298.8, 460.72, 8133.13],
        [7298.8, 460.72, 8133.13, 7289.14, 463.18, 8133.41, 7290.51, 460.72, 8137.84],
        [7290.51, 460.72, 8137.84, 7289.14, 463.18, 8133.41, 7288.27, 463.18, 8133.91],
        [7288.27, 463.18, 8133.91, 7289.14, 463.18, 8133.41, 7285.8, 460.53, 8129.56],
        [7285.8, 460.53, 8129.56, 7289.14, 463.18, 8133.41, 7294.09, 460.53, 8124.85],
        [7289.14, 463.18, 8133.41, 7295.69, 463.18, 8129.69, 7294.09, 460.53, 8124.85],
        [7295.69, 463.18, 8129.69, 7296.56, 463.18, 8129.19, 7294.09, 460.53, 8124.85]
      ]
    }],
    outline: [[7297.44, 8132.75], [7290.88, 8136.48], [7287.17, 8129.94], [7293.72, 8126.21]],
    doors: [
      { on: [[7297.44, 8132.75], [7293.72, 8126.21]], s: 3.76, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[7290.88, 8136.48], [7297.44, 8132.75]], s: 3.77, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The alp hut of before 1919 at Dischmastrasse 132 at Dürrboden (ridge 455.6; batch 2 of 11/1790/932, 110 m²). No
    // photograph shows it (Mapillary has no views here, and no web image search could be run this round): silver-grey logs
    // over a rubble ground floor and a row of small windows are guessed after the huts and barns of Dürrboden at the head
    // of the Dischma (grey weathered logs and dark boards on rubble feet, small windows, roofs of grey slabs).
    id: 'w257816773', name: 'the Alphütte at Dischmastrasse 132',
    exclude: [{ x: 7324.5, z: 8112.8, r: 3 }],
    floor: 448.81, storey: 3.3, base: 447.76, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 452.11, colour: C.greyLogs },
    winUpTo: 452.11,
    parts: [
      { ring: [[7333.34, 8112.69], [7318, 8119.18], [7315.6, 8112.98], [7320.38, 8111.14], [7320.32, 8111.01], [7330.57, 8106.46]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [7332.24, 454.17, 8110.2, 7331.74, 454.64, 8109.09, 7331.9, 454.17, 8110.36],
        [7333.05, 453.4, 8112.04, 7332.77, 453.39, 8112.19, 7333.34, 453.12, 8112.69],
        [7333.34, 453.12, 8112.69, 7332.77, 453.39, 8112.19, 7323.9, 453.12, 8116.89],
        [7332.77, 453.39, 8112.19, 7331.9, 454.17, 8110.36, 7323.9, 453.12, 8116.89],
        [7323.9, 453.12, 8116.89, 7331.9, 454.17, 8110.36, 7322.48, 454.64, 8113.19],
        [7331.9, 454.17, 8110.36, 7331.74, 454.64, 8109.09, 7322.48, 454.64, 8113.19],
        [7322.48, 454.64, 8113.19, 7331.74, 454.64, 8109.09, 7321.52, 453.58, 8110.7],
        [7331.74, 454.64, 8109.09, 7330.57, 453.5, 8106.46, 7321.52, 453.58, 8110.7],
        [7320.38, 453.56, 8111.14, 7321.52, 453.58, 8110.7, 7320.32, 453.5, 8111.01],
        [7321.52, 453.58, 8110.7, 7330.57, 453.5, 8106.46, 7320.32, 453.5, 8111.01],
        [7318, 454.47, 8119.19, 7323.91, 454.47, 8116.91, 7316.83, 455.61, 8116.17],
        [7323.91, 454.47, 8116.91, 7322.75, 455.61, 8113.89, 7316.83, 455.61, 8116.17],
        [7322.75, 455.61, 8113.89, 7321.52, 454.47, 8110.7, 7316.83, 455.61, 8116.17],
        [7316.83, 455.61, 8116.17, 7321.52, 454.47, 8110.7, 7315.6, 454.47, 8112.98]
      ]
    }],
    steps: [
      [7315.6, 454.47, 8112.98, 7321.52, 454.47, 8110.7, 7320.38, 453.56, 8111.14],
      [7320.38, 453.56, 8111.14, 7321.52, 454.47, 8110.7, 7321.52, 453.58, 8110.7],
      [7321.52, 453.58, 8110.7, 7321.52, 454.47, 8110.7, 7322.48, 454.64, 8113.19],
      [7321.52, 454.47, 8110.7, 7322.75, 455.61, 8113.89, 7322.48, 454.64, 8113.19],
      [7322.75, 455.61, 8113.89, 7323.91, 454.47, 8116.91, 7322.48, 454.64, 8113.19],
      [7322.48, 454.64, 8113.19, 7323.91, 454.47, 8116.91, 7323.9, 453.12, 8116.89],
      [7323.46, 453.12, 8117.08, 7323.91, 454.47, 8116.91, 7323.08, 453.13, 8117.23],
      [7323.91, 454.47, 8116.91, 7318, 454.47, 8119.18, 7323.08, 453.13, 8117.23],
      [7318, 454.47, 8119.18, 7323.08, 453.12, 8117.23, 7323.08, 453.13, 8117.23]
    ],
    outline: [[7333.34, 8112.69], [7318, 8119.18], [7315.6, 8112.98], [7320.38, 8111.14], [7320.32, 8111.01], [7330.57, 8106.46]],
    doors: [
      { on: [[7320.38, 8111.14], [7315.6, 8112.98]], s: 2.56, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[7319.23, 8116.21, 456.51]]
  },
  {
    // A stable of before 1919 at Dischmastrasse 132.1 at Dürrboden (ridge 454.8; batch 1 of 11/1790/932, 96 m²). No
    // photograph shows it (Mapillary has no views here, and no web image search could be run this round): grey weathered
    // boards over a rubble foot and a stable door are guessed after the huts and barns of Dürrboden at the head of the
    // Dischma (grey weathered logs and dark boards on rubble feet, small windows, roofs of grey slabs).
    id: 'w257816768', name: 'the stable at Dischmastrasse 132.1',
    exclude: [{ x: 7347.6, z: 8113.3, r: 3 }],
    floor: 448.84, storey: 2.65, base: 447.79, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 451.49, colour: C.greyLogs },
    winUpTo: 451.49,
    parts: [
      { ring: [[7354.27, 8115.96], [7347.8, 8106.23], [7340.96, 8110.78], [7347.43, 8120.51]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [7344.26, 454.83, 8107.98, 7344.54, 454.83, 8108.4, 7347.94, 453.54, 8105.53],
        [7347.94, 453.54, 8105.53, 7344.54, 454.83, 8108.4, 7354.96, 453.54, 8116.1],
        [7344.54, 454.83, 8108.4, 7351.01, 454.83, 8118.13, 7354.96, 453.54, 8116.1],
        [7354.96, 453.54, 8116.1, 7351.01, 454.83, 8118.13, 7351.28, 454.83, 8118.54],
        [7351.28, 454.83, 8118.54, 7351.01, 454.83, 8118.13, 7347.29, 453.54, 8121.2],
        [7351.01, 454.83, 8118.13, 7344.54, 454.83, 8108.4, 7347.29, 453.54, 8121.2],
        [7347.29, 453.54, 8121.2, 7344.54, 454.83, 8108.4, 7340.27, 453.54, 8110.64],
        [7344.54, 454.83, 8108.4, 7344.26, 454.83, 8107.98, 7340.27, 453.54, 8110.64]
      ]
    }],
    outline: [[7354.27, 8115.96], [7347.8, 8106.23], [7340.96, 8110.78], [7347.43, 8120.51]],
    doors: [
      { on: [[7347.8, 8106.23], [7340.96, 8110.78]], s: 4.11, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[7354.27, 8115.96], [7347.8, 8106.23]], s: 5.84, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The farmhouse of before 1919 at Dischmastrasse 134 at Dürrboden (two storeys in the Swiss building register; ridge
    // 455.9; batch 4 of 11/1790/932, 107 m²). No photograph shows it (Mapillary has no views here, and no web image search
    // could be run this round): a whitewashed rubble ground floor under dark logs, green shutters and a carved balcony to
    // the valley are guessed after the huts and barns of Dürrboden at the head of the Dischma (grey weathered logs and
    // dark boards on rubble feet, small windows, roofs of grey slabs).
    id: 'w257816770', name: 'the farmhouse at Dischmastrasse 134',
    exclude: [{ x: 7336.1, z: 8092.3, r: 3 }],
    floor: 447.82, storey: 2.98, base: 446.77, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 450.8, colour: C.logs },
    parts: [
      { ring: [[7336.3, 8100.13], [7343.04, 8095.94], [7335.91, 8084.47], [7329.17, 8088.66]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [7332.06, 455.95, 8086.27, 7332.33, 455.95, 8086.69, 7336.07, 453.92, 8083.78],
        [7332.33, 455.95, 8086.69, 7339.46, 455.95, 8098.17, 7336.07, 453.92, 8083.78],
        [7336.07, 453.92, 8083.78, 7339.46, 455.95, 8098.17, 7343.73, 453.92, 8096.1],
        [7343.73, 453.92, 8096.1, 7339.46, 455.95, 8098.17, 7339.72, 455.95, 8098.59],
        [7339.72, 455.95, 8098.59, 7339.46, 455.95, 8098.17, 7336.14, 453.92, 8100.82],
        [7339.46, 455.95, 8098.17, 7332.33, 455.95, 8086.69, 7336.14, 453.92, 8100.82],
        [7336.14, 453.92, 8100.82, 7332.33, 455.95, 8086.69, 7328.48, 453.92, 8088.5],
        [7332.33, 455.95, 8086.69, 7332.06, 455.95, 8086.27, 7328.48, 453.92, 8088.5]
      ]
    }],
    outline: [[7336.3, 8100.13], [7343.04, 8095.94], [7335.91, 8084.47], [7329.17, 8088.66]],
    balconies: [
      { on: [[7343.04, 8095.94], [7335.91, 8084.47]], s0: 0.5, s1: 13, floors: [450.8], depth: 1.1, rail: 'carved' },
      { on: [[7335.91, 8084.47], [7329.17, 8088.66]], s0: 0.5, s1: 7.25, floors: [450.8], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[7336.3, 8100.13], [7343.04, 8095.94]], s: 3.97, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[7333.98, 8091.06, 456.85]]
  },
  {
    // The Swiss Alpine Club's Grialetsch hut at Grialetsch 10 (Susch) under the Fuorcla da Grialetsch at 2542 m (1919–45,
    // one storey in the Swiss building register, its dormitories in the roof; ridge 995.9; batch 0 of 11/1807/921, 278
    // m²). No photograph shows it (Mapillary has no views here, and no web image search could be run this round): walls of
    // grey rubble stone, small windows with red and white shutters, a roof of grey sheet and its name in dark letters on
    // the wall to the path are guessed after the stone huts of the Alpine Club.
    id: 'w266727741', name: 'the Chamanna da Grialetsch CAS',
    exclude: [{ x: 10314.3, z: 9187.3, r: 3 }],
    floor: 983.74, storey: 3.03, base: 982.69, colour: C.stoneGrey, shutters: SHUTTERS.red, bay: 1, plinth: 0.35,
    winUpTo: 992.83,
    parts: [
      { ring: [[10312.66, 9199.11], [10302.34, 9189.61], [10315.15, 9175.7], [10326.1, 9185.78], [10315.72, 9197.05], [10315.09, 9196.47]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [10315.74, 991.09, 9197.4, 10320.83, 995.9, 9191.51, 10315.11, 991.09, 9196.82],
        [10315.11, 991.09, 9196.82, 10320.83, 995.9, 9191.51, 10314.92, 991.09, 9196.65],
        [10320.83, 995.9, 9191.51, 10309.88, 995.9, 9181.43, 10314.92, 991.09, 9196.65],
        [10314.92, 991.09, 9196.65, 10309.88, 995.9, 9181.43, 10304.61, 991.09, 9187.16],
        [10315.11, 991.09, 9196.82, 10314.92, 991.09, 9196.65, 10312.67, 990.08, 9199.47],
        [10312.67, 990.08, 9199.47, 10314.92, 991.09, 9196.65, 10301.99, 990.08, 9189.63],
        [10314.92, 991.09, 9196.65, 10304.61, 991.09, 9187.16, 10301.99, 990.08, 9189.63],
        [10301.99, 990.08, 9189.63, 10304.61, 991.09, 9187.16, 10304.42, 991.09, 9186.99],
        [10304.42, 991.09, 9186.99, 10304.61, 991.09, 9187.16, 10309.7, 995.9, 9181.26],
        [10304.61, 991.09, 9187.16, 10309.88, 995.9, 9181.43, 10309.7, 995.9, 9181.26],
        [10309.7, 995.9, 9181.26, 10309.88, 995.9, 9181.43, 10315.14, 990.99, 9175.35],
        [10309.88, 995.9, 9181.43, 10320.83, 995.9, 9191.51, 10315.14, 990.99, 9175.35],
        [10315.14, 990.99, 9175.35, 10320.83, 995.9, 9191.51, 10326.45, 990.99, 9185.77],
        [10326.45, 990.99, 9185.77, 10320.83, 995.9, 9191.51, 10321.01, 995.9, 9191.67],
        [10320.83, 995.9, 9191.51, 10315.74, 991.09, 9197.4, 10321.01, 995.9, 9191.67]
      ]
    }],
    outline: [[10312.66, 9199.11], [10302.34, 9189.61], [10315.15, 9175.7], [10326.1, 9185.78], [10315.72, 9197.05], [10315.09, 9196.47]],
    doors: [
      { on: [[10315.72, 9197.05], [10326.1, 9185.78]], s: 7.66, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[10313.05, 9185.57, 996.8]],
    letters: [
      { on: [[10315.72, 9197.05], [10326.1, 9185.78]], s: 7.66, w: 7.2, y0: 986.14, y1: 986.74, o: 0.04, key: 'grialetsch' }
    ]
  }
];
lowerHouses('chueealp', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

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
  duerrboden: [7270, 462, 8060, 7315, 452, 8100],
  wisenalp: [6250, 368, 5700, 6295, 358, 5740],
  amRin: [5975, 300, 5370, 6010, 294, 5405],
  sertig: [2050, 356, 9080, 2075, 350, 9115],
  gadme: [5535, 272, 4640, 5565, 264, 4612],
  grialetsch: [10290, 995, 9160, 10314, 988, 9188]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
