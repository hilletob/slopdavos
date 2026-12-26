// The houses of Sapün up the Hautweg and the buildings on the Weissfluh and the Parsenn (js/hautweg.js), grouped by hamlet
// or alp: in Sapün on the lower Hautweg (17–23) the farmhouse at 17 and its barn and stable, the barns about the hamlet, the
// new house at 21 and its shed, the house at 23 and its barn, an alp hut above; at the Heimeli (29–35) the Berggasthaus
// Heimeli, the stable at 29.1, the house at 30 and the chalet at 35, an alp hut high above; on the upper Hautweg (77–88) the
// houses at 77, 86 and 88, the hut at 83 and their barns and stables; on the Hautweg 42–68 the houses at 42, 44, 50, 52, 64,
// 66 and 68, the hut at 54 and their barns and stables; on the Weissfluhgipfel the round station with its mast, the building
// on the summit ridge and the restaurant Der Gipfel; on the Parsenn a hut in the Hauptertäli, the building at Totalpweg 21
// and the stable at Dorftälliweg 10.1: the round's buildings (ya-a … ya-zv, but the three lift stations, which stay
// streamed) by hand in one module, each its surveyed volumes, its roofs and its look. (The Hautweg's houses are in the
// register under Langwies, the Totalp's under Klosters.)
// Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
//
// Photographs: Mapillary has no street view of any of these buildings, and the web image search this round meant to use
// (for the Berggasthaus Heimeli and the Restaurant Weissfluhgipfel, the only named ones) was not at hand: every look here
// is built in its hamlet's style, and each house's note says what is guessed.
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
    // A house before 1919 at Hautweg 17 (two storeys in the register) under a saddle roof (ridge 214.5; batch 0 of
    // 11/1718/1029, 45 m²), the farmhouse of the three buildings the register has at this address. No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): a whitewashed ground floor under dark logs,
    // green shutters and a carved balcony are guessed after the Walser houses of Sapün and the Schanfigg (dark weathered
    // logs over a whitewashed stone ground floor, small windows with green, brown or no shutters, roofs of grey slabs).
    id: 'w298618927', name: 'the house at Hautweg 17',
    exclude: [{ x: -5128.4, z: -1967.2, r: 3 }],
    floor: 205.22, storey: 2.65, base: 204.17, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 207.87, colour: C.logs },
    parts: [
      { ring: [[-5130.93, -1963.1], [-5123.95, -1965.44], [-5125.89, -1971.23], [-5132.88, -1968.89]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5131.91, 214.48, -1966.02, -5124.93, 214.48, -1968.37, -5125.26, 212.9, -1972.5],
        [-5125.26, 212.9, -1972.5, -5124.93, 214.48, -1968.37, -5123.98, 214.48, -1968.69],
        [-5123.98, 214.48, -1968.69, -5124.93, 214.48, -1968.37, -5122.68, 212.9, -1964.81],
        [-5124.93, 214.48, -1968.37, -5131.91, 214.48, -1966.02, -5122.68, 212.9, -1964.81],
        [-5122.68, 212.9, -1964.81, -5131.91, 214.48, -1966.02, -5131.56, 212.9, -1961.83],
        [-5131.56, 212.9, -1961.83, -5131.91, 214.48, -1966.02, -5132.86, 214.48, -1965.71],
        [-5132.86, 214.48, -1965.71, -5131.91, 214.48, -1966.02, -5134.14, 212.9, -1969.52],
        [-5131.91, 214.48, -1966.02, -5125.26, 212.9, -1972.5, -5134.14, 212.9, -1969.52]
      ]
    }],
    outline: [[-5130.93, -1963.1], [-5123.95, -1965.44], [-5125.89, -1971.23], [-5132.88, -1968.89]],
    balconies: [
      { on: [[-5132.88, -1968.89], [-5130.93, -1963.1]], s0: 0.5, s1: 5.5, floors: [207.87, 210.52], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-5130.93, -1963.1], [-5123.95, -1965.44]], s: 3.68, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5127.37, -1968.5, 215.38]]
  },
  {
    // A long barn before 1919 east of the house at Hautweg 17 (it shares the address in the register; ridge 220.1; batch 1
    // of 11/1718/1029, 54 m²) on the slope. No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): dark boards over a rubble foot and a hay door are guessed after the barns and stables of Sapün
    // (dark boards over a rubble foot, a hay door).
    id: 'w298618921', name: 'the barn east of Hautweg 17',
    exclude: [{ x: -5106.7, z: -1975.5, r: 3 }],
    floor: 209.38, storey: 2.97, base: 208.33, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 212.35, colour: C.barn },
    winUpTo: 212.35,
    parts: [
      { ring: [[-5101.16, -1977.81], [-5112.26, -1977.91], [-5112.3, -1973.03], [-5101.21, -1972.93]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5112.28, 220.07, -1975.64, -5101.18, 220.07, -1975.53, -5100.15, 218.1, -1978.8],
        [-5100.15, 218.1, -1978.8, -5101.18, 220.07, -1975.53, -5100.18, 220.07, -1975.52],
        [-5100.18, 220.07, -1975.52, -5101.18, 220.07, -1975.53, -5100.22, 218.1, -1971.91],
        [-5101.18, 220.07, -1975.53, -5112.28, 220.07, -1975.64, -5100.22, 218.1, -1971.91],
        [-5100.22, 218.1, -1971.91, -5112.28, 220.07, -1975.64, -5113.31, 218.1, -1972.04],
        [-5113.31, 218.1, -1972.04, -5112.28, 220.07, -1975.64, -5113.28, 220.07, -1975.65],
        [-5113.28, 220.07, -1975.65, -5112.28, 220.07, -1975.64, -5113.25, 218.1, -1978.92],
        [-5112.28, 220.07, -1975.64, -5100.15, 218.1, -1978.8, -5113.25, 218.1, -1978.92]
      ]
    }],
    outline: [[-5101.16, -1977.81], [-5112.26, -1977.91], [-5112.3, -1973.03], [-5101.21, -1972.93]],
    doors: [
      { on: [[-5112.3, -1973.03], [-5101.21, -1972.93]], s: 5.55, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-5101.16, -1977.81], [-5112.26, -1977.91]], s: 5.55, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A tall stable before 1919 at the east end of the buildings at Hautweg 17 (ridge 223.1; batch 2 of 11/1718/1029, 31
    // m²), the slope falling 3 m across it. No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): dark boards over a rubble foot and a hay door are guessed after the barns and stables of Sapün
    // (dark boards over a rubble foot, a hay door).
    id: 'w298618915', name: 'the stable east of Hautweg 17',
    exclude: [{ x: -5095.6, z: -1976.7, r: 3 }],
    floor: 211.34, storey: 2.65, base: 210.29, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 213.99, colour: C.barn },
    winUpTo: 213.99,
    parts: [
      { ring: [[-5093.73, -1973.17], [-5092.19, -1978.71], [-5097.43, -1980.16], [-5098.97, -1974.63]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5098.21, 223.14, -1977.36, -5092.97, 223.14, -1975.9, -5090.96, 221.56, -1979.4],
        [-5090.96, 221.56, -1979.4, -5092.97, 223.14, -1975.9, -5092.01, 223.14, -1975.63],
        [-5092.01, 223.14, -1975.63, -5092.97, 223.14, -1975.9, -5093.04, 221.56, -1971.94],
        [-5092.97, 223.14, -1975.9, -5098.21, 223.14, -1977.36, -5093.04, 221.56, -1971.94],
        [-5093.04, 221.56, -1971.94, -5098.21, 223.14, -1977.36, -5100.2, 221.56, -1973.93],
        [-5100.2, 221.56, -1973.93, -5098.21, 223.14, -1977.36, -5099.17, 223.14, -1977.63],
        [-5099.17, 223.14, -1977.63, -5098.21, 223.14, -1977.36, -5098.13, 221.56, -1981.39],
        [-5098.21, 223.14, -1977.36, -5090.96, 221.56, -1979.4, -5098.13, 221.56, -1981.39]
      ]
    }],
    outline: [[-5093.73, -1973.17], [-5092.19, -1978.71], [-5097.43, -1980.16], [-5098.97, -1974.63]],
    doors: [
      { on: [[-5098.97, -1974.63], [-5093.73, -1973.17]], s: 2.72, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn on the meadow above the hamlet with no entry in the register (ridge 264.5; batch 0 of 11/1718/1030, 43 m²).
    // No photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a
    // rubble foot and a hay door are guessed after the barns and stables of Sapün (dark boards over a rubble foot, a hay
    // door).
    id: 'w326950082', name: 'the barn above Hautweg 17',
    exclude: [{ x: -5093.4, z: -2067.7, r: 3 }],
    floor: 255.67, storey: 3.29, base: 254.62, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 258.96, colour: C.barn },
    winUpTo: 258.96,
    parts: [
      { ring: [[-5090.65, -2063.9], [-5089.87, -2070.68], [-5096.12, -2071.4], [-5096.89, -2064.61]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5089.77, 262.09, -2062.79, -5094.13, 264.46, -2064.3, -5094.25, 264.46, -2063.3],
        [-5094.25, 264.46, -2063.3, -5094.13, 264.46, -2064.3, -5098, 262.09, -2063.73],
        [-5098, 262.09, -2063.73, -5094.13, 264.46, -2064.3, -5097, 262.09, -2072.51],
        [-5094.13, 264.46, -2064.3, -5093.35, 264.46, -2071.08, -5097, 262.09, -2072.51],
        [-5097, 262.09, -2072.51, -5093.35, 264.46, -2071.08, -5093.24, 264.46, -2072.08],
        [-5093.24, 264.46, -2072.08, -5093.35, 264.46, -2071.08, -5088.76, 262.09, -2071.56],
        [-5093.35, 264.46, -2071.08, -5094.13, 264.46, -2064.3, -5088.76, 262.09, -2071.56],
        [-5094.13, 264.46, -2064.3, -5089.77, 262.09, -2062.79, -5088.76, 262.09, -2071.56]
      ]
    }],
    outline: [[-5090.65, -2063.9], [-5089.87, -2070.68], [-5096.12, -2071.4], [-5096.89, -2064.61]],
    doors: [
      { on: [[-5096.89, -2064.61], [-5090.65, -2063.9]], s: 3.14, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-5096.12, -2071.4], [-5096.89, -2064.61]], s: 3.42, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn by the Hautweg with no entry in the register (ridge 231.3; batch 2 of 11/1719/1029, 36 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a
    // hay door are guessed after the barns and stables of Sapün (dark boards over a rubble foot, a hay door).
    id: 'w298618919', name: 'the barn west of Hautweg 21',
    exclude: [{ x: -5048.3, z: -1979.8, r: 3 }],
    floor: 222.17, storey: 3.3, base: 221.12, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 225.47, colour: C.barn },
    winUpTo: 225.47,
    parts: [
      { ring: [[-5046.8, -1975.82], [-5044.45, -1981.4], [-5049.93, -1983.71], [-5052.28, -1978.13]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5050.04, 231.26, -1976.1, -5049.65, 231.26, -1977.02, -5053.59, 228.89, -1977.6],
        [-5049.65, 231.26, -1977.02, -5047.3, 231.26, -1982.6, -5053.59, 228.89, -1977.6],
        [-5053.59, 228.89, -1977.6, -5047.3, 231.26, -1982.6, -5050.47, 228.89, -1985.02],
        [-5050.47, 228.89, -1985.02, -5047.3, 231.26, -1982.6, -5046.91, 231.26, -1983.52],
        [-5046.91, 231.26, -1983.52, -5047.3, 231.26, -1982.6, -5043.14, 228.89, -1981.93],
        [-5047.3, 231.26, -1982.6, -5049.65, 231.26, -1977.02, -5043.14, 228.89, -1981.93],
        [-5043.14, 228.89, -1981.93, -5049.65, 231.26, -1977.02, -5046.27, 228.89, -1974.51],
        [-5049.65, 231.26, -1977.02, -5050.04, 231.26, -1976.1, -5046.27, 228.89, -1974.51]
      ]
    }],
    outline: [[-5046.8, -1975.82], [-5044.45, -1981.4], [-5049.93, -1983.71], [-5052.28, -1978.13]],
    doors: [
      { on: [[-5052.28, -1978.13], [-5046.8, -1975.82]], s: 2.97, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-5046.8, -1975.82], [-5044.45, -1981.4]], s: 3.03, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn by the Hautweg with no entry in the register (ridge 231.5; batch 1 of 11/1719/1029, 36 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a
    // hay door are guessed after the barns and stables of Sapün (dark boards over a rubble foot, a hay door).
    id: 'w298618933', name: 'the barn on the Hautweg',
    exclude: [{ x: -5023.8, z: -1978.9, r: 3 }],
    floor: 223.72, storey: 3.3, base: 222.67, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 227.02, colour: C.barn },
    winUpTo: 227.02,
    parts: [
      { ring: [[-5022, -1974.65], [-5019.25, -1980.5], [-5024.56, -1982.76], [-5027.1, -1977.05]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5022.18, 231.53, -1982.62, -5022.49, 231.53, -1981.88, -5018.69, 230.74, -1981.15],
        [-5022.49, 231.53, -1981.88, -5024.95, 231.53, -1976.04, -5018.69, 230.74, -1981.15],
        [-5018.69, 230.74, -1981.15, -5024.95, 231.53, -1976.04, -5021.84, 230.74, -1973.67],
        [-5021.84, 230.74, -1973.67, -5024.95, 231.53, -1976.04, -5025.33, 231.53, -1975.14],
        [-5025.33, 231.53, -1975.14, -5024.95, 231.53, -1976.04, -5028.9, 230.74, -1976.65],
        [-5028.9, 230.74, -1976.65, -5024.95, 231.53, -1976.04, -5025.75, 230.74, -1984.12],
        [-5024.95, 231.53, -1976.04, -5022.49, 231.53, -1981.88, -5025.75, 230.74, -1984.12],
        [-5022.49, 231.53, -1981.88, -5022.18, 231.53, -1982.62, -5025.75, 230.74, -1984.12]
      ]
    }],
    outline: [[-5022, -1974.65], [-5019.25, -1980.5], [-5024.56, -1982.76], [-5027.1, -1977.05]],
    doors: [
      { on: [[-5027.1, -1977.05], [-5022, -1974.65]], s: 2.82, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-5022, -1974.65], [-5019.25, -1980.5]], s: 3.23, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of 1996–2000 at Hautweg 21 (two storeys in the register) under a saddle roof (ridge 280.1; batch 0 of
    // 11/1719/1030, 69 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // white render under larch boards, dark frames and a timber balcony to the valley are guessed.
    id: 'w298618913', name: 'the house at Hautweg 21',
    exclude: [{ x: -4887.1, z: -2067.8, r: 3 }],
    floor: 269.63, storey: 2.81, base: 268.58, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 272.44, colour: C.freshLarch },
    parts: [
      { ring: [[-4888.46, -2060.92], [-4881.38, -2069.63], [-4887.4, -2074.52], [-4889.09, -2072.44], [-4887.38, -2071.05], [-4892.82, -2064.47]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-4888.31, 278.77, -2059.51, -4890.73, 280.15, -2062.77, -4891.36, 280.15, -2061.99],
        [-4891.36, 280.15, -2061.99, -4890.73, 280.15, -2062.77, -4894.23, 278.83, -2064.32],
        [-4894.23, 278.83, -2064.32, -4890.73, 280.15, -2062.77, -4888.8, 278.85, -2070.91],
        [-4890.73, 280.15, -2062.77, -4883.65, 280.15, -2071.47, -4888.8, 278.85, -2070.91],
        [-4890.49, 278.07, -2072.29, -4888.8, 278.85, -2070.91, -4887.54, 278.07, -2075.93],
        [-4888.8, 278.85, -2070.91, -4883.65, 280.15, -2071.47, -4887.54, 278.07, -2075.93],
        [-4887.54, 278.07, -2075.93, -4883.65, 280.15, -2071.47, -4883.02, 280.15, -2072.25],
        [-4883.02, 280.15, -2072.25, -4883.65, 280.15, -2071.47, -4879.97, 278.77, -2069.77],
        [-4883.65, 280.15, -2071.47, -4890.73, 280.15, -2062.77, -4879.97, 278.77, -2069.77],
        [-4890.73, 280.15, -2062.77, -4888.31, 278.77, -2059.51, -4879.97, 278.77, -2069.77]
      ]
    }],
    outline: [[-4888.46, -2060.92], [-4881.38, -2069.63], [-4887.4, -2074.52], [-4889.09, -2072.44], [-4887.38, -2071.05], [-4892.82, -2064.47]],
    balconies: [
      { on: [[-4892.82, -2064.47], [-4888.46, -2060.92]], s0: 0.5, s1: 5, floors: [272.44, 275.25], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-4888.46, -2060.92], [-4881.38, -2069.63]], s: 5.61, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4887.74, -2065.01, 281.05]]
  },
  {
    // A shed beside the house at Hautweg 21 (it shares the address in the register; ridge 276.3; batch 0 of 11/1719/1029,
    // 31 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a concrete foot
    // under larch boards and a wide door are guessed.
    id: 'w298618916', name: 'the shed at Hautweg 21',
    exclude: [{ x: -4884.8, z: -2056, r: 3 }],
    floor: 268.04, storey: 3.3, base: 266.99, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 271.34, colour: C.larch },
    winUpTo: 271.34,
    parts: [
      { ring: [[-4884.4, -2052.06], [-4881, -2056.63], [-4885.33, -2059.85], [-4888.73, -2055.28]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-4887.16, 276.34, -2052.87, -4886.56, 276.34, -2053.67, -4890.13, 274.54, -2055.08],
        [-4890.13, 274.54, -2055.08, -4886.56, 276.34, -2053.67, -4885.53, 274.54, -2061.25],
        [-4886.56, 276.34, -2053.67, -4883.16, 276.34, -2058.24, -4885.53, 274.54, -2061.25],
        [-4885.53, 274.54, -2061.25, -4883.16, 276.34, -2058.24, -4882.56, 276.34, -2059.04],
        [-4882.56, 276.34, -2059.04, -4883.16, 276.34, -2058.24, -4879.6, 274.54, -2056.83],
        [-4883.16, 276.34, -2058.24, -4886.56, 276.34, -2053.67, -4879.6, 274.54, -2056.83],
        [-4879.6, 274.54, -2056.83, -4886.56, 276.34, -2053.67, -4884.2, 274.54, -2050.66],
        [-4886.56, 276.34, -2053.67, -4887.16, 276.34, -2052.87, -4884.2, 274.54, -2050.66]
      ]
    }],
    outline: [[-4884.4, -2052.06], [-4881, -2056.63], [-4885.33, -2059.85], [-4888.73, -2055.28]],
    doors: [
      { on: [[-4884.4, -2052.06], [-4881, -2056.63]], s: 2.85, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // An alp hut high on the slope south of the Hautweg with no entry in the register (ridge 354.7; batch 0 of
    // 11/1720/1031, 55 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // grey weathered logs over a rubble ground floor are guessed after the alp huts of the Schanfigg (grey weathered logs
    // on a rubble foot, roofs of grey slabs).
    id: 'w298618930', name: 'the hut above the Hautweg',
    exclude: [{ x: -4876.5, z: -2231.2, r: 3 }],
    floor: 346, storey: 3.3, base: 344.95, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 349.3, colour: C.greyLogs },
    winUpTo: 349.3,
    parts: [
      { ring: [[-4872.5, -2227.73], [-4873.06, -2235.16], [-4880.48, -2234.59], [-4879.91, -2227.16]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4881.55, 353.11, -2235.51, -4876.69, 354.72, -2234.88, -4876.77, 354.72, -2235.88],
        [-4876.77, 354.72, -2235.88, -4876.69, 354.72, -2234.88, -4872.14, 353.19, -2236.23],
        [-4872.14, 353.19, -2236.23, -4876.69, 354.72, -2234.88, -4871.42, 353.19, -2226.8],
        [-4876.69, 354.72, -2234.88, -4876.13, 354.72, -2227.45, -4871.42, 353.19, -2226.8],
        [-4871.42, 353.19, -2226.8, -4876.13, 354.72, -2227.45, -4876.05, 354.72, -2226.45],
        [-4876.05, 354.72, -2226.45, -4876.13, 354.72, -2227.45, -4880.83, 353.11, -2226.08],
        [-4876.13, 354.72, -2227.45, -4876.69, 354.72, -2234.88, -4880.83, 353.11, -2226.08],
        [-4876.69, 354.72, -2234.88, -4881.55, 353.11, -2235.51, -4880.83, 353.11, -2226.08]
      ]
    }],
    outline: [[-4872.5, -2227.73], [-4873.06, -2235.16], [-4880.48, -2234.59], [-4879.91, -2227.16]],
    doors: [
      { on: [[-4879.91, -2227.16], [-4872.5, -2227.73]], s: 3.72, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4877.42, -2232.51, 355.62]]
  },
  {
    // A house before 1919 at Hautweg 23 (two storeys in the register) under a saddle roof with a lean-to on its west side
    // (ridge 318.0; batches 3 and 2 of 11/1720/1030, 67 m²). No photograph shows it (Mapillary has no views here; no web
    // search for an unnamed building): a whitewashed ground floor under dark logs, brown shutters and a carved balcony are
    // guessed after the Walser houses of Sapün and the Schanfigg (dark weathered logs over a whitewashed stone ground
    // floor, small windows with green, brown or no shutters, roofs of grey slabs).
    id: 'w298618931', name: 'the house at Hautweg 23',
    exclude: [{ x: -4872.3, z: -2145.4, r: 3 }, { x: -4876.4, z: -2146.4, r: 3 }],
    floor: 308.88, storey: 3.3, base: 307.83, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 312.18, colour: C.logs },
    parts: [
      { ring: [[-4876.06, -2142.8], [-4869.98, -2141.54], [-4868.68, -2147.84], [-4874.75, -2149.09]], roof: 0 },
      { ring: [[-4873.14, -2148.76], [-4873.06, -2149.1], [-4879.08, -2150.46], [-4879.92, -2146.76], [-4878.17, -2146.36], [-4878.88, -2143.23], [-4874.61, -2142.27], [-4874.56, -2142.49], [-4876.06, -2142.8], [-4874.75, -2149.09]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4869.21, 316.01, -2140.36, -4873.05, 317.96, -2142.18, -4873.26, 317.96, -2141.2],
        [-4873.26, 317.96, -2141.2, -4873.05, 317.96, -2142.18, -4877.24, 316.08, -2142.02],
        [-4877.24, 316.08, -2142.02, -4873.05, 317.96, -2142.18, -4875.53, 316.08, -2150.27],
        [-4873.05, 317.96, -2142.18, -4871.75, 317.96, -2148.47, -4875.53, 316.08, -2150.27],
        [-4875.53, 316.08, -2150.27, -4871.75, 317.96, -2148.47, -4871.55, 317.96, -2149.45],
        [-4871.55, 317.96, -2149.45, -4871.75, 317.96, -2148.47, -4867.5, 316.01, -2148.61],
        [-4871.75, 317.96, -2148.47, -4873.05, 317.96, -2142.18, -4867.5, 316.01, -2148.61],
        [-4873.05, 317.96, -2142.18, -4869.21, 316.01, -2140.36, -4867.5, 316.01, -2148.61]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-4873.14, 315.94, -2148.76, -4873.06, 315.94, -2149.1, -4874.75, 315.65, -2149.09],
        [-4874.56, 315.94, -2142.49, -4876.06, 315.67, -2142.8, -4874.61, 315.94, -2142.27],
        [-4874.61, 315.94, -2142.27, -4876.06, 315.67, -2142.8, -4878.88, 315.18, -2143.23],
        [-4876.06, 315.67, -2142.8, -4875.99, 315.67, -2143.09, -4878.88, 315.18, -2143.23],
        [-4878.88, 315.18, -2143.23, -4875.99, 315.67, -2143.09, -4878.17, 315.18, -2146.36],
        [-4875.99, 315.67, -2143.09, -4874.78, 315.65, -2148.98, -4878.17, 315.18, -2146.36],
        [-4879.92, 314.87, -2146.76, -4878.17, 315.18, -2146.36, -4879.08, 314.87, -2150.46],
        [-4878.17, 315.18, -2146.36, -4874.78, 315.65, -2148.98, -4879.08, 314.87, -2150.46],
        [-4874.78, 315.65, -2148.98, -4874.75, 315.65, -2149.09, -4879.08, 314.87, -2150.46],
        [-4874.75, 315.65, -2149.09, -4873.06, 315.94, -2149.1, -4879.08, 314.87, -2150.46]
      ]
    }],
    outline: [[-4874.56, -2142.49], [-4869.98, -2141.54], [-4868.68, -2147.84], [-4873.14, -2148.76], [-4873.06, -2149.1], [-4879.08, -2150.46], [-4879.92, -2146.76], [-4878.17, -2146.36], [-4878.88, -2143.23], [-4874.61, -2142.27]],
    balconies: [
      { on: [[-4876.06, -2142.8], [-4869.98, -2141.54]], s0: 0.5, s1: 5.5, floors: [312.18], depth: 1.1, rail: 'carved' },
      { on: [[-4878.88, -2143.23], [-4874.61, -2142.27]], s0: 0.5, s1: 3.75, floors: [312.18], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-4876.06, -2142.8], [-4869.98, -2141.54]], s: 3.1, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4874.48, -2146.91, 316.84]]
  },
  {
    // A barn before 1919 beside the house at Hautweg 23 (it shares the address in the register; ridge 316.7; batch 9 of
    // 11/1720/1030, 47 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // dark boards over a rubble foot and a hay door are guessed after the barns and stables of Sapün (dark boards over a
    // rubble foot, a hay door).
    id: 'w298618929', name: 'the barn at Hautweg 23',
    exclude: [{ x: -4865.1, z: -2138, r: 3 }],
    floor: 306.65, storey: 2.74, base: 305.6, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 309.39, colour: C.barn },
    winUpTo: 309.39,
    parts: [
      { ring: [[-4862.39, -2137.05], [-4860.42, -2140.81], [-4865.23, -2143.33], [-4869.79, -2134.62], [-4866.01, -2132.64], [-4863.47, -2137.62]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4862.62, 316.68, -2143.65, -4863.31, 316.68, -2142.32, -4858.4, 314.57, -2141.44],
        [-4861.76, 314.57, -2135.03, -4858.4, 314.57, -2141.44, -4862.83, 315.1, -2135.59],
        [-4858.4, 314.57, -2141.44, -4863.31, 316.68, -2142.32, -4862.83, 315.1, -2135.59],
        [-4863.31, 316.68, -2142.32, -4867.88, 316.68, -2133.62, -4862.83, 315.1, -2135.59],
        [-4862.83, 315.1, -2135.59, -4867.88, 316.68, -2133.62, -4865.36, 315.07, -2130.61],
        [-4865.36, 315.07, -2130.61, -4867.88, 316.68, -2133.62, -4868.57, 316.68, -2132.29],
        [-4868.57, 316.68, -2132.29, -4867.88, 316.68, -2133.62, -4871.82, 314.93, -2133.99],
        [-4867.88, 316.68, -2133.62, -4863.31, 316.68, -2142.32, -4871.82, 314.93, -2133.99],
        [-4871.82, 314.93, -2133.99, -4863.31, 316.68, -2142.32, -4865.86, 314.93, -2145.35],
        [-4863.31, 316.68, -2142.32, -4862.62, 316.68, -2143.65, -4865.86, 314.93, -2145.35]
      ]
    }],
    outline: [[-4862.39, -2137.05], [-4860.42, -2140.81], [-4865.23, -2143.33], [-4869.79, -2134.62], [-4866.01, -2132.64], [-4863.47, -2137.62]],
    doors: [
      { on: [[-4869.79, -2134.62], [-4866.01, -2132.64]], s: 2.13, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-4865.23, -2143.33], [-4869.79, -2134.62]], s: 4.92, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable before 1919 at Hautweg 29.1 (Stall in the register, two storeys; ridge 277.2; batch 1 of 11/1720/1029, 39
    // m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a
    // rubble foot and a stable door are guessed after the barns and stables of Sapün (dark boards over a rubble foot, a
    // hay door).
    id: 'w293532929', name: 'the stable at Hautweg 29.1',
    exclude: [{ x: -4799.6, z: -2051.4, r: 3 }],
    floor: 268.83, storey: 3.3, base: 267.78, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 272.13, colour: C.barn },
    winUpTo: 272.13,
    parts: [
      { ring: [[-4795.67, -2049.39], [-4797.21, -2055.09], [-4803.64, -2053.35], [-4802.1, -2047.65]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4798.8, 277.22, -2047.51, -4799.06, 277.22, -2048.47, -4802.81, 275.55, -2046.42],
        [-4799.06, 277.22, -2048.47, -4800.6, 277.22, -2054.17, -4802.81, 275.55, -2046.42],
        [-4802.81, 275.55, -2046.42, -4800.6, 277.22, -2054.17, -4804.87, 275.55, -2054.05],
        [-4804.87, 275.55, -2054.05, -4800.6, 277.22, -2054.17, -4800.86, 277.22, -2055.14],
        [-4800.86, 277.22, -2055.14, -4800.6, 277.22, -2054.17, -4796.5, 275.54, -2056.32],
        [-4796.5, 275.54, -2056.32, -4800.6, 277.22, -2054.17, -4794.44, 275.54, -2048.68],
        [-4800.6, 277.22, -2054.17, -4799.06, 277.22, -2048.47, -4794.44, 275.54, -2048.68],
        [-4799.06, 277.22, -2048.47, -4798.8, 277.22, -2047.51, -4794.44, 275.54, -2048.68]
      ]
    }],
    outline: [[-4795.67, -2049.39], [-4797.21, -2055.09], [-4803.64, -2053.35], [-4802.1, -2047.65]],
    doors: [
      { on: [[-4802.1, -2047.65], [-4795.67, -2049.39]], s: 3.33, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-4797.21, -2055.09], [-4803.64, -2053.35]], s: 3.33, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The Berggasthaus Heimeli at Hautweg 31 (before 1919, three storeys in the register), the inn of Sapün: a main house
    // under a saddle roof, a taller wing to the east and a low annex on the north (ridge 286.4; batches 8 and 7 and 6 and
    // 1 and 0 and 5 and 4 of 11/1720/1030, 257 m²). No photograph was searched (the web search tool of this round was not
    // there; Mapillary has no views here): a whitewashed ground floor under dark logs, green shutters and carved balconies
    // to the valley are guessed after the Walser houses of Sapün and the Schanfigg (dark weathered logs over a whitewashed
    // stone ground floor, small windows with green, brown or no shutters, roofs of grey slabs). The survey's roofs without
    // walls on the north (a porch) are left out.
    id: 'w798878163', name: 'the Berggasthaus Heimeli',
    exclude: [{ x: -4752.1, z: -2067.7, r: 3 }, { x: -4754, z: -2072.5, r: 3 }, { x: -4767.7, z: -2065.6, r: 3 }, { x: -4757, z: -2077.6, r: 3 }, { x: -4762.3, z: -2070, r: 3 }, { x: -4763.2, z: -2070, r: 3 }],
    floor: 271.96, storey: 3.3, base: 270.91, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 275.26, colour: C.logs },
    parts: [
      { ring: [[-4758.15, -2065.68], [-4753.55, -2061.47], [-4746.14, -2069.58], [-4750.74, -2073.79]], roof: 0 },
      { ring: [[-4754.56, -2068.39], [-4758.74, -2072.2], [-4754.74, -2076.59], [-4751.16, -2073.32]], roof: 1 },
      { ring: [[-4761.35, -2066.25], [-4769.7, -2071.62], [-4774.08, -2064.8], [-4765.73, -2059.44]], roof: 2 },
      { ring: [[-4766.81, -2075.9], [-4769.46, -2071.46], [-4761.66, -2066.45], [-4761.73, -2066.34], [-4757.97, -2064.09], [-4757.42, -2065.01], [-4758.15, -2065.68], [-4755.17, -2068.94], [-4758.74, -2072.2], [-4757.11, -2073.99], [-4758.17, -2074.62], [-4759.88, -2071.76]], roof: 3 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4756.21, 285.89, -2062.55, -4755.53, 285.89, -2063.29, -4759.56, 283.08, -2065.61],
        [-4755.91, 283.08, -2069.61, -4759.56, 283.08, -2065.61, -4755.17, 283.69, -2068.94],
        [-4755.17, 283.69, -2068.94, -4759.56, 283.08, -2065.61, -4754.56, 284.2, -2068.38],
        [-4759.56, 283.08, -2065.61, -4755.53, 285.89, -2063.29, -4754.56, 284.2, -2068.38],
        [-4754.56, 284.2, -2068.38, -4755.53, 285.89, -2063.29, -4752.28, 285.27, -2068.32],
        [-4755.53, 285.89, -2063.29, -4748.13, 285.89, -2071.39, -4752.28, 285.27, -2068.32],
        [-4752.28, 285.27, -2068.32, -4748.13, 285.89, -2071.39, -4752.03, 285.27, -2068.6],
        [-4752.03, 285.27, -2068.6, -4748.13, 285.89, -2071.39, -4751.88, 285.27, -2068.77],
        [-4751.88, 285.27, -2068.77, -4748.13, 285.89, -2071.39, -4752.16, 283.69, -2072.23],
        [-4752.27, 283.08, -2073.6, -4752.16, 283.69, -2072.23, -4750.81, 283.08, -2075.2],
        [-4752.16, 283.69, -2072.23, -4748.13, 285.89, -2071.39, -4750.81, 283.08, -2075.2],
        [-4750.81, 283.08, -2075.2, -4748.13, 285.89, -2071.39, -4747.45, 285.89, -2072.13],
        [-4747.45, 285.89, -2072.13, -4748.13, 285.89, -2071.39, -4744.73, 283.05, -2069.65],
        [-4748.13, 285.89, -2071.39, -4755.53, 285.89, -2063.29, -4744.73, 283.05, -2069.65],
        [-4744.73, 283.05, -2069.65, -4755.53, 285.89, -2063.29, -4753.48, 283.05, -2060.06],
        [-4755.53, 285.89, -2063.29, -4756.21, 285.89, -2062.55, -4753.48, 283.05, -2060.06]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-4748.13, 283.25, -2071.39, -4747.87, 283, -2071.67, -4750.74, 283.25, -2073.79],
        [-4747.87, 283, -2071.67, -4751.74, 283, -2075.2, -4750.74, 283.25, -2073.79],
        [-4751.74, 283, -2075.2, -4752.41, 283.66, -2074.47, -4750.74, 283.25, -2073.79],
        [-4750.74, 283.25, -2073.79, -4752.41, 283.66, -2074.47, -4751.16, 283.67, -2073.33],
        [-4751.16, 283.67, -2073.33, -4752.41, 283.66, -2074.47, -4752.16, 284.65, -2072.23],
        [-4757.54, 286.43, -2073.52, -4752.09, 286.43, -2068.54, -4752.16, 284.65, -2072.23],
        [-4752.16, 284.65, -2072.23, -4752.09, 286.43, -2068.54, -4751.88, 286.22, -2068.77],
        [-4751.88, 286.22, -2068.77, -4752.09, 286.43, -2068.54, -4751.84, 286.43, -2068.31],
        [-4751.84, 286.43, -2068.31, -4752.09, 286.43, -2068.54, -4752.28, 286.22, -2068.32],
        [-4752.28, 286.22, -2068.32, -4752.09, 286.43, -2068.54, -4754.56, 285.16, -2068.38],
        [-4752.09, 286.43, -2068.54, -4757.54, 286.43, -2073.52, -4754.56, 285.16, -2068.38],
        [-4754.56, 285.16, -2068.38, -4757.54, 286.43, -2073.52, -4755.65, 284.65, -2068.41],
        [-4755.84, 284.44, -2068.2, -4755.65, 284.65, -2068.41, -4760.15, 284.44, -2072.14],
        [-4755.65, 284.65, -2068.41, -4757.54, 286.43, -2073.52, -4760.15, 284.44, -2072.14],
        [-4760.15, 284.44, -2072.14, -4757.54, 286.43, -2073.52, -4758.28, 286.43, -2074.19],
        [-4756.57, 284.74, -2076.07, -4758.28, 286.43, -2074.19, -4755.83, 284.74, -2075.39],
        [-4758.28, 286.43, -2074.19, -4757.54, 286.43, -2073.52, -4755.83, 284.74, -2075.39],
        [-4757.54, 286.43, -2073.52, -4752.16, 284.65, -2072.23, -4755.83, 284.74, -2075.39],
        [-4752.16, 284.65, -2072.23, -4752.41, 283.66, -2074.47, -4755.83, 284.74, -2075.39],
        [-4755.83, 284.74, -2075.39, -4752.41, 283.66, -2074.47, -4754.74, 283.66, -2076.59]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-4763.19, 281.92, -2068.62, -4763.73, 281.92, -2067.78, -4761.12, 279.97, -2067.29],
        [-4761.12, 279.97, -2067.29, -4763.73, 281.92, -2067.78, -4761.66, 279.96, -2066.45],
        [-4761.66, 279.96, -2066.45, -4763.73, 281.92, -2067.78, -4761.73, 279.96, -2066.34],
        [-4763.73, 281.92, -2067.78, -4768.11, 281.92, -2060.97, -4761.73, 279.96, -2066.34],
        [-4761.04, 279.88, -2067.24, -4761.57, 279.88, -2066.39, -4759.97, 278.87, -2066.55],
        [-4761.57, 279.88, -2066.39, -4761.64, 279.88, -2066.28, -4759.97, 278.87, -2066.55],
        [-4759.97, 278.87, -2066.55, -4761.64, 279.88, -2066.28, -4765.43, 278.87, -2058.05],
        [-4761.64, 279.88, -2066.28, -4761.73, 279.96, -2066.34, -4765.43, 278.87, -2058.05],
        [-4761.73, 279.96, -2066.34, -4768.11, 281.92, -2060.97, -4765.43, 278.87, -2058.05],
        [-4765.43, 278.87, -2058.05, -4768.11, 281.92, -2060.97, -4768.65, 281.92, -2060.12],
        [-4768.65, 281.92, -2060.12, -4768.11, 281.92, -2060.97, -4775.46, 278.87, -2064.5],
        [-4775.46, 278.87, -2064.5, -4768.11, 281.92, -2060.97, -4770, 278.87, -2073],
        [-4768.11, 281.92, -2060.97, -4763.73, 281.92, -2067.78, -4770, 278.87, -2073],
        [-4763.73, 281.92, -2067.78, -4763.19, 281.92, -2068.62, -4770, 278.87, -2073]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-4766.81, 274.39, -2075.9, -4769.46, 274.39, -2071.46, -4759.88, 275.56, -2071.76],
        [-4769.46, 274.39, -2071.46, -4761.66, 275.73, -2066.45, -4759.88, 275.56, -2071.76],
        [-4757.11, 275.74, -2073.99, -4758.17, 275.56, -2074.62, -4758.74, 275.67, -2072.2],
        [-4758.17, 275.56, -2074.62, -4759.88, 275.56, -2071.76, -4758.74, 275.67, -2072.2],
        [-4758.74, 275.67, -2072.2, -4759.88, 275.56, -2071.76, -4755.17, 276.35, -2068.94],
        [-4755.17, 276.35, -2068.94, -4759.88, 275.56, -2071.76, -4758.15, 276.22, -2065.68],
        [-4759.88, 275.56, -2071.76, -4761.66, 275.73, -2066.45, -4758.15, 276.22, -2065.68],
        [-4761.66, 275.73, -2066.45, -4761.73, 275.73, -2066.34, -4758.15, 276.22, -2065.68],
        [-4761.73, 275.73, -2066.34, -4757.97, 276.36, -2064.09, -4758.15, 276.22, -2065.68],
        [-4757.97, 276.36, -2064.09, -4757.42, 276.36, -2065.01, -4758.15, 276.22, -2065.68]
      ]
    }],
    steps: [
      [-4752.28, 286.22, -2068.32, -4752.03, 286.22, -2068.6, -4752.16, 286.35, -2068.45],
      [-4752.16, 286.35, -2068.45, -4752.03, 286.22, -2068.6, -4752.09, 286.43, -2068.53],
      [-4752.03, 286.22, -2068.6, -4751.88, 286.22, -2068.77, -4752.09, 286.43, -2068.53]
    ],
    outline: [[-4769.46, -2071.46], [-4769.7, -2071.62], [-4774.08, -2064.8], [-4765.73, -2059.44], [-4761.41, -2066.15], [-4757.97, -2064.09], [-4757.42, -2065.01], [-4753.55, -2061.47], [-4746.14, -2069.58], [-4750.74, -2073.79], [-4751.17, -2073.32], [-4754.74, -2076.59], [-4757.11, -2073.99], [-4758.17, -2074.62], [-4759.88, -2071.76], [-4766.81, -2075.9]],
    balconies: [
      { on: [[-4758.15, -2065.68], [-4753.55, -2061.47]], s0: 1.25, s1: 5.5, floors: [275.26, 281.86], depth: 1.1, rail: 'carved' },
      { on: [[-4758.15, -2065.68], [-4753.55, -2061.47]], s0: 0.5, s1: 5.5, floors: [278.56], depth: 1.1, rail: 'carved' },
      { on: [[-4774.08, -2064.8], [-4765.73, -2059.44]], s0: 0.5, s1: 9.25, floors: [275.26], depth: 1.1, rail: 'carved' },
      { on: [[-4774.08, -2064.8], [-4765.73, -2059.44]], s0: 4.75, s1: 8, floors: [278.56], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-4751.16, -2073.32], [-4754.74, -2076.59]], s: 2.42, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4753.49, -2071.03, 287.33]]
  },
  {
    // A house before 1919 at Hautweg 30 (two storeys in the register) under a saddle roof (ridge 279.8; batch 0 of
    // 11/1720/1029, 47 m²) below the Heimeli. No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): a whitewashed ground floor under dark logs, brown shutters and a carved balcony are guessed after
    // the Walser houses of Sapün and the Schanfigg (dark weathered logs over a whitewashed stone ground floor, small
    // windows with green, brown or no shutters, roofs of grey slabs).
    id: 'w798878164', name: 'the house at Hautweg 30',
    exclude: [{ x: -4740, z: -2049.8, r: 3 }],
    floor: 268.94, storey: 3.02, base: 267.89, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 271.96, colour: C.logs },
    parts: [
      { ring: [[-4742.37, -2045.48], [-4736.01, -2047.01], [-4737.68, -2053.94], [-4744.04, -2052.41]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4743.67, 279.78, -2048.74, -4743.19, 279.78, -2048.86, -4744.65, 278.15, -2052.78],
        [-4744.65, 278.15, -2052.78, -4743.19, 279.78, -2048.86, -4737.31, 278.15, -2054.55],
        [-4743.19, 279.78, -2048.86, -4736.82, 279.78, -2050.39, -4737.31, 278.15, -2054.55],
        [-4737.31, 278.15, -2054.55, -4736.82, 279.78, -2050.39, -4736.34, 279.78, -2050.5],
        [-4736.34, 279.78, -2050.5, -4736.82, 279.78, -2050.39, -4735.41, 278.15, -2046.64],
        [-4735.41, 278.15, -2046.64, -4736.82, 279.78, -2050.39, -4742.74, 278.15, -2044.88],
        [-4736.82, 279.78, -2050.39, -4743.19, 279.78, -2048.86, -4742.74, 278.15, -2044.88],
        [-4743.19, 279.78, -2048.86, -4743.67, 279.78, -2048.74, -4742.74, 278.15, -2044.88]
      ]
    }],
    outline: [[-4742.37, -2045.48], [-4736.01, -2047.01], [-4737.68, -2053.94], [-4744.04, -2052.41]],
    balconies: [
      { on: [[-4742.37, -2045.48], [-4736.01, -2047.01]], s0: 0.5, s1: 6, floors: [271.96, 274.98], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-4737.68, -2053.94], [-4744.04, -2052.41]], s: 3.27, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4740.89, -2048.48, 280.68]]
  },
  {
    // A holiday chalet of 1971–80 at Hautweg 35 (one storey in the register) under a saddle roof (ridge 331.9; batch 0 of
    // 11/1721/1030, 44 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // white render under larch boards, green shutters and a timber balcony to the valley are guessed.
    id: 'w1275327944', name: 'the chalet at Hautweg 35',
    exclude: [{ x: -4558.1, z: -2151.2, r: 3 }],
    floor: 325.05, storey: 2.65, base: 324, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 327.7, colour: C.larch },
    parts: [
      { ring: [[-4553.9, -2148.84], [-4554.77, -2154.63], [-4562.26, -2153.5], [-4561.39, -2147.71]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-4558.01, 331.89, -2148.22, -4558.88, 331.89, -2154.01, -4562.23, 330.38, -2146.57],
        [-4562.23, 330.38, -2146.57, -4558.88, 331.89, -2154.01, -4563.4, 330.38, -2154.34],
        [-4563.4, 330.38, -2154.34, -4558.88, 331.89, -2154.01, -4559.03, 331.89, -2155],
        [-4559.03, 331.89, -2155, -4558.88, 331.89, -2154.01, -4553.93, 330.36, -2155.77],
        [-4553.93, 330.36, -2155.77, -4558.88, 331.89, -2154.01, -4552.76, 330.36, -2148],
        [-4558.88, 331.89, -2154.01, -4558.01, 331.89, -2148.22, -4552.76, 330.36, -2148],
        [-4552.76, 330.36, -2148, -4558.01, 331.89, -2148.22, -4557.86, 331.89, -2147.23],
        [-4558.01, 331.89, -2148.22, -4562.23, 330.38, -2146.57, -4557.86, 331.89, -2147.23]
      ]
    }],
    outline: [[-4553.9, -2148.84], [-4554.77, -2154.63], [-4562.26, -2153.5], [-4561.39, -2147.71]],
    balconies: [
      { on: [[-4561.39, -2147.71], [-4553.9, -2148.84]], s0: 0.5, s1: 7, floors: [327.7], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-4561.39, -2147.71], [-4553.9, -2148.84]], s: 3.79, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4559.51, -2152.15, 332.79]]
  },
  {
    // An alp hut at 2170 m with a flat-roofed lean-to and no entry in the register (ridge 620.0; batches 1 and 0 of
    // 11/1722/1037, 47 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // grey weathered logs over a rubble ground floor are guessed after the alp huts of the Schanfigg (grey weathered logs
    // on a rubble foot, roofs of grey slabs).
    id: 'w326956858', name: 'the alp hut high above the Hautweg',
    exclude: [{ x: -4405.1, z: -2829.4, r: 3 }, { x: -4409.1, z: -2829.4, r: 3 }],
    floor: 612.64, storey: 2.77, base: 611.59, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 615.41, colour: C.greyLogs },
    winUpTo: 615.41,
    parts: [
      { ring: [[-4407.26, -2826.36], [-4407.31, -2826.5], [-4405.64, -2827.14], [-4407.24, -2831.31], [-4404.48, -2832.37], [-4402.83, -2828.06]], top: 616.7 },
      { ring: [[-4405.64, -2827.14], [-4410.26, -2825.36], [-4412.66, -2831.59], [-4408.03, -2833.37]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4410.66, 620.05, -2832.36, -4408.27, 620.05, -2826.13, -4407.6, 618.15, -2834.34],
        [-4407.6, 618.15, -2834.34, -4408.27, 620.05, -2826.13, -4404.67, 618.15, -2826.71],
        [-4404.67, 618.15, -2826.71, -4408.27, 620.05, -2826.13, -4408, 620.05, -2825.43],
        [-4408, 620.05, -2825.43, -4408.27, 620.05, -2826.13, -4410.7, 618.15, -2824.39],
        [-4408.27, 620.05, -2826.13, -4410.66, 620.05, -2832.36, -4410.7, 618.15, -2824.39],
        [-4410.7, 618.15, -2824.39, -4410.66, 620.05, -2832.36, -4413.63, 618.15, -2832.02],
        [-4413.63, 618.15, -2832.02, -4410.66, 620.05, -2832.36, -4410.93, 620.05, -2833.06],
        [-4410.66, 620.05, -2832.36, -4407.6, 618.15, -2834.34, -4410.93, 620.05, -2833.06]
      ]
    }],
    outline: [[-4408.03, -2833.37], [-4412.66, -2831.59], [-4410.26, -2825.36], [-4407.31, -2826.5], [-4407.26, -2826.36], [-4402.83, -2828.06], [-4404.48, -2832.37], [-4407.24, -2831.31]],
    doors: [
      { on: [[-4412.66, -2831.59], [-4410.26, -2825.36]], s: 3.34, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4408.19, -2828.42, 620.95]]
  },
  {
    // A house before 1919 at Hautweg 88 (two storeys in the register) under a saddle roof (ridge 498.7; batch 3 of
    // 11/1723/1034, 66 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a
    // whitewashed ground floor under dark logs, green shutters and a carved balcony are guessed after the Walser houses of
    // Sapün and the Schanfigg (dark weathered logs over a whitewashed stone ground floor, small windows with green, brown
    // or no shutters, roofs of grey slabs).
    id: 'w326956840', name: 'the house at Hautweg 88',
    exclude: [{ x: -4385.7, z: -2538.6, r: 3 }],
    floor: 489.71, storey: 3.3, base: 488.66, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 493.01, colour: C.logs },
    parts: [
      { ring: [[-4384.69, -2545.15], [-4390.61, -2541.89], [-4385.12, -2531.92], [-4380.75, -2534.32], [-4383.68, -2539.76], [-4382.18, -2540.59]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4378.73, 497.26, -2533.72, -4382.57, 498.74, -2533.32, -4381.85, 498.74, -2532.01],
        [-4381.85, 498.74, -2532.01, -4382.57, 498.74, -2533.32, -4385.71, 497, -2529.88],
        [-4382.57, 498.74, -2533.32, -4388.05, 498.74, -2543.29, -4385.71, 497, -2529.88],
        [-4385.71, 497, -2529.88, -4388.05, 498.74, -2543.29, -4392.64, 497, -2542.48],
        [-4392.64, 497, -2542.48, -4388.05, 498.74, -2543.29, -4388.78, 498.74, -2544.61],
        [-4388.78, 498.74, -2544.61, -4388.05, 498.74, -2543.29, -4384.09, 496.52, -2547.18],
        [-4380.14, 496.52, -2540, -4384.09, 496.52, -2547.18, -4381.65, 497.24, -2539.16],
        [-4384.09, 496.52, -2547.18, -4388.05, 498.74, -2543.29, -4381.65, 497.24, -2539.16],
        [-4388.05, 498.74, -2543.29, -4382.57, 498.74, -2533.32, -4381.65, 497.24, -2539.16],
        [-4382.57, 498.74, -2533.32, -4378.73, 497.26, -2533.72, -4381.65, 497.24, -2539.16]
      ]
    }],
    outline: [[-4384.69, -2545.15], [-4390.61, -2541.89], [-4385.12, -2531.92], [-4380.75, -2534.32], [-4383.68, -2539.76], [-4382.18, -2540.59]],
    balconies: [
      { on: [[-4385.12, -2531.92], [-4380.75, -2534.32]], s0: 0.5, s1: 4.25, floors: [493.01], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-4385.12, -2531.92], [-4380.75, -2534.32]], s: 2.49, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4383.49, -2536.85, 499.64]]
  },
  {
    // A house before 1919 at Hautweg 86 (two storeys in the register) under a saddle roof (ridge 496.4; batch 0 of
    // 11/1723/1034, 60 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a
    // whitewashed ground floor under dark logs and a carved balcony are guessed after the Walser houses of Sapün and the
    // Schanfigg (dark weathered logs over a whitewashed stone ground floor, small windows with green, brown or no
    // shutters, roofs of grey slabs).
    id: 'w1513035551', name: 'the house at Hautweg 86',
    exclude: [{ x: -4372.4, z: -2547.5, r: 3 }],
    floor: 488.95, storey: 2.89, base: 487.9, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 491.84, colour: C.logs },
    parts: [
      { ring: [[-4365.87, -2547.84], [-4376.94, -2551.67], [-4378.87, -2546.11], [-4375.53, -2544.95], [-4375.19, -2545.94], [-4367.43, -2543.32]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4378.64, 496.37, -2549.82, -4377.69, 496.37, -2549.49, -4377.55, 494.75, -2552.95],
        [-4377.55, 494.75, -2552.95, -4377.69, 496.37, -2549.49, -4364.59, 494.75, -2548.45],
        [-4377.69, 496.37, -2549.49, -4366.62, 496.37, -2545.65, -4364.59, 494.75, -2548.45],
        [-4364.59, 494.75, -2548.45, -4366.62, 496.37, -2545.65, -4365.68, 496.37, -2545.33],
        [-4365.68, 496.37, -2545.33, -4366.62, 496.37, -2545.65, -4366.81, 495.15, -2542.06],
        [-4366.81, 495.15, -2542.06, -4366.62, 496.37, -2545.65, -4374.57, 495.12, -2544.68],
        [-4366.62, 496.37, -2545.65, -4377.69, 496.37, -2549.49, -4374.57, 495.12, -2544.68],
        [-4374.92, 494.75, -2543.68, -4374.57, 495.12, -2544.68, -4380.14, 494.75, -2545.49],
        [-4374.57, 495.12, -2544.68, -4377.69, 496.37, -2549.49, -4380.14, 494.75, -2545.49],
        [-4377.69, 496.37, -2549.49, -4378.64, 496.37, -2549.82, -4380.14, 494.75, -2545.49]
      ]
    }],
    outline: [[-4365.87, -2547.84], [-4376.94, -2551.67], [-4378.87, -2546.11], [-4375.53, -2544.95], [-4375.19, -2545.94], [-4367.43, -2543.32]],
    balconies: [
      { on: [[-4367.43, -2543.32], [-4365.87, -2547.84]], s0: 0.5, s1: 4.25, floors: [491.84], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-4367.43, -2543.32], [-4365.87, -2547.84]], s: 2.39, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4374.4, -2547.4, 497.27]]
  },
  {
    // A hut before 1919 at Hautweg 83 (one storey in the register) under a saddle roof (ridge 495.6; batch 4 of
    // 11/1723/1034, 61 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // grey weathered logs over a rubble ground floor are guessed after the alp huts of the Schanfigg (grey weathered logs
    // on a rubble foot, roofs of grey slabs).
    id: 'w326956845', name: 'the hut at Hautweg 83',
    exclude: [{ x: -4356.7, z: -2540.3, r: 3 }],
    floor: 487.32, storey: 2.89, base: 486.27, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 490.21, colour: C.greyLogs },
    winUpTo: 490.21,
    parts: [
      { ring: [[-4351.17, -2541.81], [-4354.22, -2545.82], [-4357.5, -2543.32], [-4357.87, -2543.8], [-4362.35, -2540.4], [-4357.98, -2534.67], [-4353.47, -2538.11], [-4354.41, -2539.34]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4357.69, 494.43, -2545.21, -4360.67, 495.6, -2542.94, -4357.31, 494.43, -2544.72],
        [-4360.67, 495.6, -2542.94, -4360.06, 495.6, -2542.14, -4357.31, 494.43, -2544.72],
        [-4349.76, 493.15, -2541.63, -4354.03, 493.15, -2547.22, -4353.01, 494.42, -2539.15],
        [-4354.03, 493.15, -2547.22, -4357.31, 494.43, -2544.72, -4353.01, 494.42, -2539.15],
        [-4357.31, 494.43, -2544.72, -4360.06, 495.6, -2542.14, -4353.01, 494.42, -2539.15],
        [-4360.06, 495.6, -2542.14, -4355.7, 495.6, -2536.41, -4353.01, 494.42, -2539.15],
        [-4353.01, 494.42, -2539.15, -4355.7, 495.6, -2536.41, -4352.07, 494.42, -2537.92],
        [-4352.07, 494.42, -2537.92, -4355.7, 495.6, -2536.41, -4355.09, 495.6, -2535.62],
        [-4355.09, 495.6, -2535.62, -4355.7, 495.6, -2536.41, -4358.17, 493.88, -2533.27],
        [-4355.7, 495.6, -2536.41, -4360.06, 495.6, -2542.14, -4358.17, 493.88, -2533.27],
        [-4358.17, 493.88, -2533.27, -4360.06, 495.6, -2542.14, -4363.75, 493.88, -2540.58],
        [-4360.06, 495.6, -2542.14, -4360.67, 495.6, -2542.94, -4363.75, 493.88, -2540.58]
      ]
    }],
    outline: [[-4351.17, -2541.81], [-4354.22, -2545.82], [-4357.5, -2543.32], [-4357.87, -2543.8], [-4362.35, -2540.4], [-4357.98, -2534.67], [-4353.47, -2538.11], [-4354.41, -2539.34]],
    doors: [
      { on: [[-4357.87, -2543.8], [-4362.35, -2540.4]], s: 2.81, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4359.43, -2539.83, 496.5]]
  },
  {
    // A barn before 1919 at Hautweg 83 (it shares the address in the register; ridge 494.0; batch 8 of 11/1723/1034, 45
    // m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a
    // rubble foot and a hay door are guessed after the barns and stables of Sapün (dark boards over a rubble foot, a hay
    // door).
    id: 'w326956844', name: 'the barn at Hautweg 83',
    exclude: [{ x: -4347.2, z: -2551.7, r: 3 }],
    floor: 486.61, storey: 2.85, base: 485.56, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 489.46, colour: C.barn },
    winUpTo: 489.46,
    parts: [
      { ring: [[-4343.12, -2554.01], [-4349.67, -2555.76], [-4351.37, -2549.39], [-4344.82, -2547.64]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4343.08, 494, -2550.3, -4344.04, 494, -2550.56, -4344.11, 492.38, -2546.42],
        [-4344.04, 494, -2550.56, -4350.6, 494, -2552.31, -4344.11, 492.38, -2546.42],
        [-4344.11, 492.38, -2546.42, -4350.6, 494, -2552.31, -4352.6, 492.38, -2548.69],
        [-4352.6, 492.38, -2548.69, -4350.6, 494, -2552.31, -4351.56, 494, -2552.57],
        [-4351.56, 494, -2552.57, -4350.6, 494, -2552.31, -4350.38, 492.29, -2556.98],
        [-4350.38, 492.29, -2556.98, -4350.6, 494, -2552.31, -4341.89, 492.29, -2554.71],
        [-4350.6, 494, -2552.31, -4344.04, 494, -2550.56, -4341.89, 492.29, -2554.71],
        [-4344.04, 494, -2550.56, -4343.08, 494, -2550.3, -4341.89, 492.29, -2554.71]
      ]
    }],
    outline: [[-4343.12, -2554.01], [-4349.67, -2555.76], [-4351.37, -2549.39], [-4344.82, -2547.64]],
    doors: [
      { on: [[-4351.37, -2549.39], [-4344.82, -2547.64]], s: 3.39, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-4343.12, -2554.01], [-4349.67, -2555.76]], s: 3.39, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house before 1919 at Hautweg 77 (two storeys in the register) under a saddle roof (ridge 493.8; batch 6 of
    // 11/1723/1034, 60 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a
    // whitewashed ground floor under dark logs, brown shutters and a carved balcony are guessed after the Walser houses of
    // Sapün and the Schanfigg (dark weathered logs over a whitewashed stone ground floor, small windows with green, brown
    // or no shutters, roofs of grey slabs). A small lean-to on its east side is OpenStreetMap's w1513035552, which its
    // batch holds.
    id: 'w326956849', name: 'the house at Hautweg 77',
    exclude: [{ x: -4330.2, z: -2535, r: 3 }],
    floor: 485.37, storey: 2.65, base: 484.32, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1513035552'],
    timber: { from: 488.02, colour: C.logs },
    parts: [
      { ring: [[-4325.3, -2531.64], [-4325.86, -2538.87], [-4332.67, -2538.34], [-4332.52, -2536.36], [-4335.02, -2536.17], [-4334.71, -2532.15], [-4332.24, -2532.35], [-4332.08, -2531.11]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4329.17, 493.76, -2538.62, -4328.6, 493.76, -2531.38, -4324.49, 492.25, -2530.95],
        [-4324.49, 492.25, -2530.95, -4328.6, 493.76, -2531.38, -4328.55, 493.76, -2530.63],
        [-4328.55, 493.76, -2530.63, -4328.6, 493.76, -2531.38, -4332.73, 491.47, -2530.31],
        [-4332.73, 491.47, -2530.31, -4328.6, 493.76, -2531.38, -4332.89, 491.44, -2531.54],
        [-4335.4, 490.07, -2531.35, -4332.89, 491.44, -2531.54, -4335.83, 490.07, -2536.86],
        [-4335.83, 490.07, -2536.86, -4332.89, 491.44, -2531.54, -4333.32, 491.44, -2537.05],
        [-4332.89, 491.44, -2531.54, -4328.6, 493.76, -2531.38, -4333.32, 491.44, -2537.05],
        [-4328.6, 493.76, -2531.38, -4329.17, 493.76, -2538.62, -4333.32, 491.44, -2537.05],
        [-4333.32, 491.44, -2537.05, -4329.17, 493.76, -2538.62, -4333.48, 491.44, -2539.03],
        [-4333.48, 491.44, -2539.03, -4329.17, 493.76, -2538.62, -4329.23, 493.76, -2539.37],
        [-4329.23, 493.76, -2539.37, -4329.17, 493.76, -2538.62, -4325.17, 492.25, -2539.68],
        [-4329.17, 493.76, -2538.62, -4324.49, 492.25, -2530.95, -4325.17, 492.25, -2539.68]
      ]
    }],
    outline: [[-4325.3, -2531.64], [-4325.86, -2538.87], [-4332.67, -2538.34], [-4332.52, -2536.36], [-4335.02, -2536.17], [-4334.71, -2532.15], [-4332.24, -2532.35], [-4332.08, -2531.11]],
    balconies: [
      { on: [[-4332.08, -2531.11], [-4325.3, -2531.64]], s0: 0.5, s1: 6.25, floors: [488.02], depth: 1.1, rail: 'carved' },
      { on: [[-4332.08, -2531.11], [-4325.3, -2531.64]], s0: 2.5, s1: 5, floors: [490.67], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-4325.86, -2538.87], [-4332.67, -2538.34]], s: 3.42, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4327.89, -2533.76, 494.66]]
  },
  {
    // A stable before 1919 at Hautweg 77 (it shares the address in the register; ridge 494.3; batch 2 of 11/1723/1034, 37
    // m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a
    // rubble foot and a stable door are guessed after the barns and stables of Sapün (dark boards over a rubble foot, a
    // hay door).
    id: 'w326956852', name: 'the stable at Hautweg 77',
    exclude: [{ x: -4321.4, z: -2554.1, r: 3 }],
    floor: 487.02, storey: 2.91, base: 485.97, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 489.93, colour: C.barn },
    winUpTo: 489.93,
    parts: [
      { ring: [[-4323.96, -2550.52], [-4317.73, -2551.73], [-4318.85, -2557.52], [-4325.08, -2556.32]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4318.06, 492.81, -2558.7, -4318.3, 494.32, -2554.66, -4317.32, 494.32, -2554.85],
        [-4317.32, 494.32, -2554.85, -4318.3, 494.32, -2554.66, -4316.56, 492.88, -2550.93],
        [-4318.3, 494.32, -2554.66, -4324.53, 494.32, -2553.45, -4316.56, 492.88, -2550.93],
        [-4316.56, 492.88, -2550.93, -4324.53, 494.32, -2553.45, -4324.75, 492.88, -2549.35],
        [-4324.75, 492.88, -2549.35, -4324.53, 494.32, -2553.45, -4325.51, 494.32, -2553.26],
        [-4325.51, 494.32, -2553.26, -4324.53, 494.32, -2553.45, -4326.25, 492.81, -2557.11],
        [-4324.53, 494.32, -2553.45, -4318.3, 494.32, -2554.66, -4326.25, 492.81, -2557.11],
        [-4318.3, 494.32, -2554.66, -4318.06, 492.81, -2558.7, -4326.25, 492.81, -2557.11]
      ]
    }],
    outline: [[-4323.96, -2550.52], [-4317.73, -2551.73], [-4318.85, -2557.52], [-4325.08, -2556.32]],
    doors: [
      { on: [[-4323.96, -2550.52], [-4317.73, -2551.73]], s: 3.17, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A long barn before 1919 at Hautweg 77 (it shares the address in the register; ridge 493.1; batch 5 of 11/1723/1034,
    // 60 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards
    // over a rubble foot and a hay door are guessed after the barns and stables of Sapün (dark boards over a rubble foot,
    // a hay door).
    id: 'w326956850', name: 'the barn at Hautweg 77',
    exclude: [{ x: -4320.1, z: -2535.5, r: 3 }],
    floor: 484.43, storey: 3.3, base: 483.38, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 487.73, colour: C.barn },
    winUpTo: 487.73,
    parts: [
      { ring: [[-4316.84, -2530.53], [-4318.1, -2541.12], [-4323.38, -2540.5], [-4322.66, -2529.84]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4319.47, 493.08, -2530.22, -4320.73, 493.08, -2540.81, -4324.17, 492.39, -2541.16],
        [-4324.17, 492.39, -2541.16, -4320.73, 493.08, -2540.81, -4320.82, 493.08, -2541.56],
        [-4320.82, 493.08, -2541.56, -4320.73, 493.08, -2540.81, -4317.44, 491.71, -2541.96],
        [-4317.44, 491.71, -2541.96, -4320.73, 493.08, -2540.81, -4316.01, 491.71, -2529.87],
        [-4320.73, 493.08, -2540.81, -4319.47, 493.08, -2530.22, -4316.01, 491.71, -2529.87],
        [-4316.01, 491.71, -2529.87, -4319.47, 493.08, -2530.22, -4319.38, 493.08, -2529.47],
        [-4319.59, 493.06, -2530.2, -4316.84, 492.01, -2530.53, -4319.47, 493.08, -2530.22],
        [-4319.38, 493.08, -2529.47, -4319.47, 493.08, -2530.22, -4323.36, 492.27, -2529],
        [-4319.47, 493.08, -2530.22, -4324.17, 492.39, -2541.16, -4323.36, 492.27, -2529]
      ]
    }],
    outline: [[-4316.84, -2530.53], [-4318.1, -2541.12], [-4323.38, -2540.5], [-4322.66, -2529.84]],
    doors: [
      { on: [[-4318.1, -2541.12], [-4323.38, -2540.5]], s: 2.66, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-4323.38, -2540.5], [-4322.66, -2529.84]], s: 5.34, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable before 1919 at Hautweg 64 (the register has four buildings at this address; ridge 501.1; batch 4 of
    // 11/1725/1032, 40 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // dark boards over a rubble foot and a stable door are guessed after the barns and stables of Sapün (dark boards over
    // a rubble foot, a hay door).
    id: 'w326950076', name: 'the stable at Hautweg 64',
    exclude: [{ x: -4045.7, z: -2350.1, r: 3 }],
    floor: 493.77, storey: 2.86, base: 492.72, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 496.63, colour: C.barn },
    winUpTo: 496.63,
    parts: [
      { ring: [[-4042.82, -2346.64], [-4042.68, -2353.26], [-4048.71, -2353.4], [-4048.85, -2346.77]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4045.25, 501.14, -2354.32, -4045.27, 501.14, -2353.32, -4041.65, 499.49, -2354.24],
        [-4041.65, 499.49, -2354.24, -4045.27, 501.14, -2353.32, -4041.85, 499.49, -2345.61],
        [-4045.27, 501.14, -2353.32, -4045.42, 501.14, -2346.69, -4041.85, 499.49, -2345.61],
        [-4041.85, 499.49, -2345.61, -4045.42, 501.14, -2346.69, -4045.44, 501.14, -2345.69],
        [-4045.44, 501.14, -2345.69, -4045.42, 501.14, -2346.69, -4049.88, 499.49, -2345.79],
        [-4049.88, 499.49, -2345.79, -4045.42, 501.14, -2346.69, -4049.68, 499.49, -2354.42],
        [-4045.42, 501.14, -2346.69, -4045.27, 501.14, -2353.32, -4049.68, 499.49, -2354.42],
        [-4045.27, 501.14, -2353.32, -4045.25, 501.14, -2354.32, -4049.68, 499.49, -2354.42]
      ]
    }],
    outline: [[-4042.82, -2346.64], [-4042.68, -2353.26], [-4048.71, -2353.4], [-4048.85, -2346.77]],
    doors: [
      { on: [[-4042.82, -2346.64], [-4042.68, -2353.26]], s: 3.31, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-4048.71, -2353.4], [-4048.85, -2346.77]], s: 3.32, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house before 1919 at Hautweg 66 (two storeys in the register) under a saddle roof (ridge 497.5; batch 0 of
    // 11/1725/1032, 52 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a
    // whitewashed ground floor under dark logs, green shutters and a carved balcony are guessed after the Walser houses of
    // Sapün and the Schanfigg (dark weathered logs over a whitewashed stone ground floor, small windows with green, brown
    // or no shutters, roofs of grey slabs).
    id: 'w326950075', name: 'the house at Hautweg 66',
    exclude: [{ x: -4042.9, z: -2332, r: 3 }],
    floor: 488.38, storey: 2.65, base: 487.33, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 491.03, colour: C.logs },
    parts: [
      { ring: [[-4040.16, -2326.85], [-4040.77, -2337.34], [-4045.75, -2337.04], [-4045.14, -2326.56]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4043.43, 497.49, -2338.68, -4043.34, 497.49, -2337.19, -4039.36, 495.91, -2338.92],
        [-4043.34, 497.49, -2337.19, -4042.72, 497.49, -2326.7, -4039.36, 495.91, -2338.92],
        [-4039.36, 495.91, -2338.92, -4042.72, 497.49, -2326.7, -4038.57, 495.91, -2325.44],
        [-4038.57, 495.91, -2325.44, -4042.72, 497.49, -2326.7, -4042.64, 497.49, -2325.2],
        [-4042.64, 497.49, -2325.2, -4042.72, 497.49, -2326.7, -4046.55, 496.08, -2324.97],
        [-4042.72, 497.49, -2326.7, -4043.34, 497.49, -2337.19, -4046.55, 496.08, -2324.97],
        [-4046.55, 496.08, -2324.97, -4043.34, 497.49, -2337.19, -4047.34, 496.08, -2338.45],
        [-4043.34, 497.49, -2337.19, -4043.43, 497.49, -2338.68, -4047.34, 496.08, -2338.45]
      ]
    }],
    outline: [[-4040.16, -2326.85], [-4040.77, -2337.34], [-4045.75, -2337.04], [-4045.14, -2326.56]],
    balconies: [
      { on: [[-4045.14, -2326.56], [-4040.16, -2326.85]], s0: 0.5, s1: 4.25, floors: [491.03, 493.68], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-4040.16, -2326.85], [-4040.77, -2337.34]], s: 5.25, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4044.05, -2333.91, 498.39]]
  },
  {
    // A house before 1919 at Hautweg 64 (two storeys in the register), the biggest of the four buildings at this address,
    // under a saddle roof (ridge 500.0; batch 7 of 11/1725/1032, 64 m²). No photograph shows it (Mapillary has no views
    // here; no web search for an unnamed building): a whitewashed ground floor under dark logs, brown shutters and a
    // carved balcony are guessed after the Walser houses of Sapün and the Schanfigg (dark weathered logs over a
    // whitewashed stone ground floor, small windows with green, brown or no shutters, roofs of grey slabs).
    id: 'w326950077', name: 'the house at Hautweg 64',
    exclude: [{ x: -4032.8, z: -2340.9, r: 3 }],
    floor: 489.59, storey: 2.88, base: 488.54, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 492.47, colour: C.logs },
    parts: [
      { ring: [[-4028.9, -2336.27], [-4030.55, -2346.37], [-4036.67, -2345.38], [-4035.03, -2335.27]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4028.33, 498.37, -2335.86, -4031.95, 500.04, -2335.77, -4031.87, 500.04, -2335.28],
        [-4031.87, 500.04, -2335.28, -4031.95, 500.04, -2335.77, -4035.44, 499.21, -2334.7],
        [-4031.95, 500.04, -2335.77, -4033.6, 500.04, -2345.88, -4035.44, 499.21, -2334.7],
        [-4035.44, 499.21, -2334.7, -4033.6, 500.04, -2345.88, -4037.25, 499.21, -2345.79],
        [-4037.25, 499.21, -2345.79, -4033.6, 500.04, -2345.88, -4033.68, 500.04, -2346.37],
        [-4033.68, 500.04, -2346.37, -4033.6, 500.04, -2345.88, -4030.14, 498.37, -2346.95],
        [-4033.6, 500.04, -2345.88, -4031.95, 500.04, -2335.77, -4030.14, 498.37, -2346.95],
        [-4031.95, 500.04, -2335.77, -4028.33, 498.37, -2335.86, -4030.14, 498.37, -2346.95]
      ]
    }],
    outline: [[-4028.9, -2336.27], [-4030.55, -2346.37], [-4036.67, -2345.38], [-4035.03, -2335.27]],
    balconies: [
      { on: [[-4035.03, -2335.27], [-4028.9, -2336.27]], s0: 0.5, s1: 5.5, floors: [492.47, 495.35], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-4028.9, -2336.27], [-4030.55, -2346.37]], s: 5.12, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4031.62, -2339.31, 500.94]]
  },
  {
    // A house of 1919–45 at Hautweg 68 (two storeys in the register) under a saddle roof (ridge 523.3; batch 0 of
    // 11/1725/1033, 56 m²) apart up the slope. No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): white render under dark logs, green shutters and a timber balcony to the valley are guessed.
    id: 'w326950064', name: 'the chalet at Hautweg 68',
    exclude: [{ x: -4025.5, z: -2444.8, r: 3 }],
    floor: 515.02, storey: 2.68, base: 513.97, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 517.7, colour: C.logs },
    parts: [
      { ring: [[-4020.51, -2441.79], [-4020.2, -2447.12], [-4030.59, -2447.73], [-4030.9, -2442.4]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4022.83, 523.26, -2448.28, -4022.89, 523.26, -2447.28, -4019.15, 521.68, -2448.07],
        [-4019.15, 521.68, -2448.07, -4022.89, 523.26, -2447.28, -4019.57, 521.68, -2440.74],
        [-4022.89, 523.26, -2447.28, -4023.2, 523.26, -2441.95, -4019.57, 521.68, -2440.74],
        [-4019.57, 521.68, -2440.74, -4023.2, 523.26, -2441.95, -4023.26, 523.26, -2440.95],
        [-4023.26, 523.26, -2440.95, -4023.2, 523.26, -2441.95, -4031.95, 520.41, -2441.46],
        [-4023.2, 523.26, -2441.95, -4022.89, 523.26, -2447.28, -4031.95, 520.41, -2441.46],
        [-4031.95, 520.41, -2441.46, -4022.89, 523.26, -2447.28, -4031.53, 520.41, -2448.79],
        [-4022.89, 523.26, -2447.28, -4022.83, 523.26, -2448.28, -4031.53, 520.41, -2448.79]
      ]
    }],
    outline: [[-4020.51, -2441.79], [-4020.2, -2447.12], [-4030.59, -2447.73], [-4030.9, -2442.4]],
    balconies: [
      { on: [[-4030.9, -2442.4], [-4020.51, -2441.79]], s0: 0.5, s1: 9.75, floors: [517.7], depth: 1.3, rail: 'timber' },
      { on: [[-4030.9, -2442.4], [-4020.51, -2441.79]], s0: 6.5, s1: 8.5, floors: [520.38], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-4020.51, -2441.79], [-4020.2, -2447.12]], s: 2.67, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4023.88, -2445.77, 524.16]]
  },
  {
    // A hut before 1919 at Hautweg 54 (one storey in the register; ridge 486.4; batch 3 of 11/1725/1032, 54 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): grey weathered logs over a
    // rubble ground floor are guessed after the alp huts of the Schanfigg (grey weathered logs on a rubble foot, roofs of
    // grey slabs).
    id: 'w326950074', name: 'the hut at Hautweg 54',
    exclude: [{ x: -4023.5, z: -2308.2, r: 3 }],
    floor: 477.83, storey: 3.3, base: 476.78, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 481.13, colour: C.greyLogs },
    winUpTo: 481.13,
    parts: [
      { ring: [[-4020.04, -2312.05], [-4027.03, -2312.06], [-4027.04, -2304.32], [-4020.05, -2304.31]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4027.78, 484.79, -2312.81, -4023.42, 486.4, -2312.05, -4023.42, 486.4, -2312.81],
        [-4023.42, 486.4, -2312.81, -4023.42, 486.4, -2312.05, -4019.29, 484.79, -2312.8],
        [-4023.42, 486.4, -2312.05, -4023.43, 486.4, -2304.31, -4019.29, 484.79, -2312.8],
        [-4019.29, 484.79, -2312.8, -4023.43, 486.4, -2304.31, -4019.3, 484.79, -2303.56],
        [-4019.3, 484.79, -2303.56, -4023.43, 486.4, -2304.31, -4023.43, 486.4, -2303.56],
        [-4023.43, 486.4, -2303.56, -4023.43, 486.4, -2304.31, -4027.79, 484.79, -2303.57],
        [-4023.43, 486.4, -2304.31, -4023.42, 486.4, -2312.05, -4027.79, 484.79, -2303.57],
        [-4023.42, 486.4, -2312.05, -4027.78, 484.79, -2312.81, -4027.79, 484.79, -2303.57]
      ]
    }],
    outline: [[-4020.04, -2312.05], [-4027.03, -2312.06], [-4027.04, -2304.32], [-4020.05, -2304.31]],
    doors: [
      { on: [[-4020.05, -2304.31], [-4020.04, -2312.05]], s: 3.87, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4024.32, -2309.57, 487.3]]
  },
  {
    // A barn before 1919 at Hautweg 64 (ridge 499.1; batch 1 of 11/1725/1032, 51 m²). No photograph shows it (Mapillary
    // has no views here; no web search for an unnamed building): dark boards over a rubble foot and a hay door are guessed
    // after the barns and stables of Sapün (dark boards over a rubble foot, a hay door).
    id: 'w326950078', name: 'the barn east of Hautweg 64',
    exclude: [{ x: -4017.2, z: -2353.7, r: 3 }],
    floor: 491.23, storey: 3.29, base: 490.18, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 494.52, colour: C.barn },
    winUpTo: 494.52,
    parts: [
      { ring: [[-4012.53, -2351.65], [-4016.33, -2358.68], [-4021.99, -2355.62], [-4018.19, -2348.59]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4019.33, 499.08, -2357.06, -4015.53, 499.08, -2350.02, -4011.17, 497.89, -2351.24],
        [-4011.17, 497.89, -2351.24, -4015.53, 499.08, -2350.02, -4015.06, 499.08, -2349.15],
        [-4015.06, 499.08, -2349.15, -4015.53, 499.08, -2350.02, -4018.6, 498.26, -2347.24],
        [-4015.53, 499.08, -2350.02, -4019.33, 499.08, -2357.06, -4018.6, 498.26, -2347.24],
        [-4018.6, 498.26, -2347.24, -4019.33, 499.08, -2357.06, -4023.34, 498.26, -2356.03],
        [-4023.34, 498.26, -2356.03, -4019.33, 499.08, -2357.06, -4019.81, 499.08, -2357.94],
        [-4019.81, 499.08, -2357.94, -4019.33, 499.08, -2357.06, -4015.92, 497.89, -2360.03],
        [-4019.33, 499.08, -2357.06, -4011.17, 497.89, -2351.24, -4015.92, 497.89, -2360.03]
      ]
    }],
    outline: [[-4012.53, -2351.65], [-4016.33, -2358.68], [-4021.99, -2355.62], [-4018.19, -2348.59]],
    doors: [
      { on: [[-4021.99, -2355.62], [-4018.19, -2348.59]], s: 4, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-4012.53, -2351.65], [-4016.33, -2358.68]], s: 4, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable before 1919 at Hautweg 64 (ridge 499.8; batch 5 of 11/1725/1032, 47 m²). No photograph shows it (Mapillary
    // has no views here; no web search for an unnamed building): dark boards over a rubble foot and a stable door are
    // guessed after the barns and stables of Sapün (dark boards over a rubble foot, a hay door).
    id: 'w326950079', name: 'the stable south-east of Hautweg 64',
    exclude: [{ x: -4009.7, z: -2359.1, r: 3 }],
    floor: 490.94, storey: 3.3, base: 489.89, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 494.24, colour: C.barn },
    winUpTo: 494.24,
    parts: [
      { ring: [[-4010.23, -2354.23], [-4004.96, -2358.25], [-4009.25, -2363.87], [-4014.52, -2359.85]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4015.92, 498.08, -2360.03, -4012.27, 499.84, -2361.57, -4012.87, 499.84, -2362.36],
        [-4012.87, 499.84, -2362.36, -4012.27, 499.84, -2361.57, -4009.06, 497.65, -2365.27],
        [-4012.27, 499.84, -2361.57, -4007.98, 499.83, -2355.95, -4009.06, 497.65, -2365.27],
        [-4009.06, 497.65, -2365.27, -4007.98, 499.83, -2355.95, -4003.56, 497.65, -2358.07],
        [-4003.56, 497.65, -2358.07, -4007.98, 499.83, -2355.95, -4007.37, 499.83, -2355.15],
        [-4007.37, 499.83, -2355.15, -4007.98, 499.83, -2355.95, -4010.42, 498.08, -2352.83],
        [-4007.98, 499.83, -2355.95, -4012.27, 499.84, -2361.57, -4010.42, 498.08, -2352.83],
        [-4012.27, 499.84, -2361.57, -4015.92, 498.08, -2360.03, -4010.42, 498.08, -2352.83]
      ]
    }],
    outline: [[-4010.23, -2354.23], [-4004.96, -2358.25], [-4009.25, -2363.87], [-4014.52, -2359.85]],
    doors: [
      { on: [[-4010.23, -2354.23], [-4004.96, -2358.25]], s: 3.31, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-4004.96, -2358.25], [-4009.25, -2363.87]], s: 3.54, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house before 1919 at Hautweg 52 (two storeys in the register) under a saddle roof (ridge 481.5; batch 0 of
    // 11/1725/1031, 50 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a
    // whitewashed ground floor under dark logs, green shutters and a carved balcony are guessed after the Walser houses of
    // Sapün and the Schanfigg (dark weathered logs over a whitewashed stone ground floor, small windows with green, brown
    // or no shutters, roofs of grey slabs).
    id: 'w326950070', name: 'the house at Hautweg 52',
    exclude: [{ x: -4009.2, z: -2286.1, r: 3 }],
    floor: 473.01, storey: 3.3, base: 471.96, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 476.31, colour: C.logs },
    parts: [
      { ring: [[-4007.51, -2280.82], [-4005.91, -2290.35], [-4010.99, -2291.2], [-4012.59, -2281.67]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4010.19, 481.47, -2280.25, -4010.03, 481.47, -2281.24, -4013.74, 480.17, -2280.85],
        [-4013.74, 480.17, -2280.85, -4010.03, 481.47, -2281.24, -4011.81, 480.17, -2292.35],
        [-4010.03, 481.47, -2281.24, -4008.43, 481.47, -2290.77, -4011.81, 480.17, -2292.35],
        [-4011.81, 480.17, -2292.35, -4008.43, 481.47, -2290.77, -4008.27, 481.47, -2291.75],
        [-4008.27, 481.47, -2291.75, -4008.43, 481.47, -2290.77, -4004.76, 480.2, -2291.17],
        [-4004.76, 480.2, -2291.17, -4008.43, 481.47, -2290.77, -4006.68, 480.2, -2279.67],
        [-4008.43, 481.47, -2290.77, -4010.03, 481.47, -2281.24, -4006.68, 480.2, -2279.67],
        [-4010.03, 481.47, -2281.24, -4010.19, 481.47, -2280.25, -4006.68, 480.2, -2279.67]
      ]
    }],
    outline: [[-4007.51, -2280.82], [-4005.91, -2290.35], [-4010.99, -2291.2], [-4012.59, -2281.67]],
    balconies: [
      { on: [[-4012.59, -2281.67], [-4007.51, -2280.82]], s0: 0.5, s1: 4.5, floors: [476.31], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-4010.99, -2291.2], [-4012.59, -2281.67]], s: 4.83, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4008.63, -2284.13, 482.37]]
  },
  {
    // A barn before 1919 at Hautweg 54 (one storey in the register; ridge 483.4; batch 6 of 11/1725/1032, 60 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot and a hay door are guessed after the barns and stables of Sapün (dark boards over a rubble foot, a hay door).
    id: 'w326950073', name: 'the barn at Hautweg 54',
    exclude: [{ x: -4004.7, z: -2304.3, r: 3 }],
    floor: 477.52, storey: 3.3, base: 476.47, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 480.82, colour: C.barn },
    winUpTo: 480.82,
    parts: [
      { ring: [[-4001.42, -2299.88], [-4000.33, -2307.43], [-4008.06, -2308.55], [-4009.15, -2301]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4008.69, 481.89, -2309.4, -4005.74, 483.44, -2308.22, -4005.63, 483.44, -2308.96],
        [-4005.63, 483.44, -2308.96, -4005.74, 483.44, -2308.22, -3999.48, 481.53, -2308.07],
        [-4005.74, 483.44, -2308.22, -4006.84, 483.44, -2300.67, -3999.48, 481.53, -2308.07],
        [-3999.48, 481.53, -2308.07, -4006.84, 483.44, -2300.67, -4000.79, 481.53, -2299.03],
        [-4000.79, 481.53, -2299.03, -4006.84, 483.44, -2300.67, -4006.94, 483.44, -2299.92],
        [-4006.94, 483.44, -2299.92, -4006.84, 483.44, -2300.67, -4010, 481.89, -2300.37],
        [-4006.84, 483.44, -2300.67, -4005.74, 483.44, -2308.22, -4010, 481.89, -2300.37],
        [-4005.74, 483.44, -2308.22, -4008.69, 481.89, -2309.4, -4010, 481.89, -2300.37]
      ]
    }],
    outline: [[-4001.42, -2299.88], [-4000.33, -2307.43], [-4008.06, -2308.55], [-4009.15, -2301]],
    doors: [
      { on: [[-4008.06, -2308.55], [-4009.15, -2301]], s: 3.81, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-4000.33, -2307.43], [-4008.06, -2308.55]], s: 3.91, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable before 1919 at Hautweg 50 (the register has three buildings at this address; ridge 478.5; batch 1 of
    // 11/1725/1031, 35 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // dark boards over a rubble foot and a stable door are guessed after the barns and stables of Sapün (dark boards over
    // a rubble foot, a hay door).
    id: 'w326950068', name: 'the stable at Hautweg 50',
    exclude: [{ x: -3999.1, z: -2272.3, r: 3 }],
    floor: 471.5, storey: 2.79, base: 470.45, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 474.29, colour: C.barn },
    winUpTo: 474.29,
    parts: [
      { ring: [[-3996.27, -2269.11], [-3996.15, -2275.25], [-4001.91, -2275.37], [-4002.03, -2269.23]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3999.16, 478.54, -2269.17, -3999.03, 478.54, -2275.31, -4002.89, 477.12, -2276.39],
        [-4002.89, 477.12, -2276.39, -3999.03, 478.54, -2275.31, -3999.01, 478.54, -2276.31],
        [-3999.01, 478.54, -2276.31, -3999.03, 478.54, -2275.31, -3995.13, 477.05, -2276.23],
        [-3995.13, 477.05, -2276.23, -3999.03, 478.54, -2275.31, -3995.3, 477.05, -2268.09],
        [-3999.03, 478.54, -2275.31, -3999.16, 478.54, -2269.17, -3995.3, 477.05, -2268.09],
        [-3995.3, 477.05, -2268.09, -3999.16, 478.54, -2269.17, -3999.18, 478.54, -2268.17],
        [-3999.18, 478.54, -2268.17, -3999.16, 478.54, -2269.17, -4003.06, 477.12, -2268.26],
        [-3999.16, 478.54, -2269.17, -4002.89, 477.12, -2276.39, -4003.06, 477.12, -2268.26]
      ]
    }],
    outline: [[-3996.27, -2269.11], [-3996.15, -2275.25], [-4001.91, -2275.37], [-4002.03, -2269.23]],
    doors: [
      { on: [[-4001.91, -2275.37], [-4002.03, -2269.23]], s: 3.07, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house before 1919 at Hautweg 42 (two storeys in the register) under a saddle roof (ridge 474.9; batch 6 of
    // 11/1725/1031, 48 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a
    // whitewashed ground floor under dark logs, brown shutters and a carved balcony are guessed after the Walser houses of
    // Sapün and the Schanfigg (dark weathered logs over a whitewashed stone ground floor, small windows with green, brown
    // or no shutters, roofs of grey slabs).
    id: 'w326950066', name: 'the house at Hautweg 42',
    exclude: [{ x: -3999.9, z: -2252.2, r: 3 }],
    floor: 466.79, storey: 3.3, base: 465.74, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 470.09, colour: C.logs },
    parts: [
      { ring: [[-3997.39, -2247.85], [-3996.4, -2255.61], [-4002.45, -2256.38], [-4003.43, -2248.62]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3996.52, 473.55, -2246.73, -4000.62, 474.86, -2248.26, -4000.75, 474.86, -2247.27],
        [-4000.75, 474.86, -2247.27, -4000.62, 474.86, -2248.26, -4004.55, 473.54, -2247.75],
        [-4000.62, 474.86, -2248.26, -3999.64, 474.86, -2256.02, -4004.55, 473.54, -2247.75],
        [-4004.55, 473.54, -2247.75, -3999.64, 474.86, -2256.02, -4003.31, 473.54, -2257.5],
        [-4003.31, 473.54, -2257.5, -3999.64, 474.86, -2256.02, -3999.51, 474.86, -2257.02],
        [-3999.51, 474.86, -2257.02, -3999.64, 474.86, -2256.02, -3995.28, 473.55, -2256.48],
        [-3999.64, 474.86, -2256.02, -4000.62, 474.86, -2248.26, -3995.28, 473.55, -2256.48],
        [-4000.62, 474.86, -2248.26, -3996.52, 473.55, -2246.73, -3995.28, 473.55, -2256.48]
      ]
    }],
    outline: [[-3997.39, -2247.85], [-3996.4, -2255.61], [-4002.45, -2256.38], [-4003.43, -2248.62]],
    balconies: [
      { on: [[-4003.43, -2248.62], [-3997.39, -2247.85]], s0: 0.5, s1: 5.5, floors: [470.09], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-4002.45, -2256.38], [-4003.43, -2248.62]], s: 3.91, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3999.42, -2250.57, 475.76]]
  },
  {
    // A house before 1919 at Hautweg 50 (three storeys in the register) under a saddle roof with a flat-roofed lean-to on
    // its east side (ridge 479.8; batches 7 and 4 of 11/1725/1031, 82 m²); the lean-to is OpenStreetMap's small building
    // w1513035554, which its batches hold. No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): a whitewashed ground floor under dark logs, green shutters and a carved balcony are guessed after
    // the Walser houses of Sapün and the Schanfigg (dark weathered logs over a whitewashed stone ground floor, small
    // windows with green, brown or no shutters, roofs of grey slabs).
    id: 'w326950071', name: 'the house at Hautweg 50',
    exclude: [{ x: -3999.3, z: -2285.7, r: 3 }, { x: -3994.8, z: -2285.9, r: 3 }],
    floor: 473.15, storey: 3.3, base: 472.1, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1513035554'],
    timber: { from: 476.45, colour: C.logs },
    parts: [
      { ring: [[-3996.16, -2288.79], [-4002.08, -2289.13], [-4002.45, -2282.56], [-3996.53, -2282.22]], roof: 0 },
      { ring: [[-3990.76, -2282.04], [-3996.53, -2282.25], [-3996.16, -2288.79], [-3998.85, -2288.95], [-3998.82, -2289.62], [-3990.49, -2289.32]], top: 477.4 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4003.02, 478.52, -2290.18, -3999.85, 479.81, -2289, -3999.79, 479.81, -2290],
        [-3999.79, 479.81, -2290, -3999.85, 479.81, -2289, -3995.1, 478.41, -2289.73],
        [-3999.85, 479.81, -2289, -4000.22, 479.81, -2282.43, -3995.1, 478.41, -2289.73],
        [-3995.1, 478.41, -2289.73, -4000.22, 479.81, -2282.43, -3995.59, 478.41, -2281.17],
        [-3995.59, 478.41, -2281.17, -4000.22, 479.81, -2282.43, -4000.28, 479.81, -2281.43],
        [-4000.28, 479.81, -2281.43, -4000.22, 479.81, -2282.43, -4003.51, 478.52, -2281.62],
        [-4000.22, 479.81, -2282.43, -3999.85, 479.81, -2289, -4003.51, 478.52, -2281.62],
        [-3999.85, 479.81, -2289, -4003.02, 478.52, -2290.18, -4003.51, 478.52, -2281.62]
      ]
    }],
    outline: [[-3990.49, -2289.32], [-3998.82, -2289.62], [-3998.85, -2288.95], [-4002.08, -2289.13], [-4002.45, -2282.56], [-3996.53, -2282.22], [-3996.53, -2282.25], [-3990.76, -2282.04]],
    balconies: [
      { on: [[-4002.45, -2282.56], [-3996.53, -2282.22]], s0: 0.5, s1: 5.25, floors: [476.45], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-4002.08, -2289.13], [-4002.45, -2282.56]], s: 3.29, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4000.86, -2287.05, 480.71]]
  },
  {
    // A barn before 1919 at Hautweg 42 (it shares the address in the register; ridge 474.9; batch 5 of 11/1725/1031, 33
    // m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a
    // rubble foot and a hay door are guessed after the barns and stables of Sapün (dark boards over a rubble foot, a hay
    // door).
    id: 'w326950067', name: 'the barn at Hautweg 42',
    exclude: [{ x: -3990.9, z: -2251.6, r: 3 }],
    floor: 466.64, storey: 2.65, base: 465.59, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 469.29, colour: C.barn },
    winUpTo: 469.29,
    parts: [
      { ring: [[-3989.13, -2247.39], [-3988.55, -2255.41], [-3992.64, -2255.7], [-3993.22, -2247.68]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3991.65, 474.94, -2246.57, -3991.58, 474.94, -2247.57, -3994.29, 473.98, -2246.76],
        [-3994.29, 473.98, -2246.76, -3991.58, 474.94, -2247.57, -3993.57, 473.98, -2256.77],
        [-3991.58, 474.94, -2247.57, -3991.01, 474.94, -2255.58, -3993.57, 473.98, -2256.77],
        [-3993.57, 473.98, -2256.77, -3991.01, 474.94, -2255.58, -3990.94, 474.94, -2256.58],
        [-3990.94, 474.94, -2256.58, -3991.01, 474.94, -2255.58, -3987.48, 473.98, -2256.34],
        [-3987.48, 473.98, -2256.34, -3991.01, 474.94, -2255.58, -3988.2, 473.98, -2246.32],
        [-3991.01, 474.94, -2255.58, -3991.58, 474.94, -2247.57, -3988.2, 473.98, -2246.32],
        [-3991.58, 474.94, -2247.57, -3991.65, 474.94, -2246.57, -3988.2, 473.98, -2246.32]
      ]
    }],
    outline: [[-3989.13, -2247.39], [-3988.55, -2255.41], [-3992.64, -2255.7], [-3993.22, -2247.68]],
    doors: [
      { on: [[-3992.64, -2255.7], [-3993.22, -2247.68]], s: 4.02, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3989.13, -2247.39], [-3988.55, -2255.41]], s: 4.02, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn before 1919 at Hautweg 50 (ridge 481.2; batch 3 of 11/1725/1031, 37 m²). No photograph shows it (Mapillary
    // has no views here; no web search for an unnamed building): dark boards over a rubble foot and a hay door are guessed
    // after the barns and stables of Sapün (dark boards over a rubble foot, a hay door).
    id: 'w326950072', name: 'the barn east of Hautweg 50',
    exclude: [{ x: -3985.6, z: -2288.4, r: 3 }],
    floor: 473.51, storey: 3.04, base: 472.46, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 476.55, colour: C.barn },
    winUpTo: 476.55,
    parts: [
      { ring: [[-3982.55, -2285.35], [-3982.48, -2291.24], [-3988.72, -2291.31], [-3988.79, -2285.42]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3985.52, 481.2, -2284.39, -3985.51, 481.2, -2285.39, -3989.8, 479.94, -2284.43],
        [-3989.8, 479.94, -2284.43, -3985.51, 481.2, -2285.39, -3989.71, 479.94, -2292.32],
        [-3985.51, 481.2, -2285.39, -3985.45, 481.2, -2291.27, -3989.71, 479.94, -2292.32],
        [-3989.71, 479.94, -2292.32, -3985.45, 481.2, -2291.27, -3985.44, 481.2, -2292.27],
        [-3985.44, 481.2, -2292.27, -3985.45, 481.2, -2291.27, -3981.47, 479.52, -2292.23],
        [-3981.47, 479.52, -2292.23, -3985.45, 481.2, -2291.27, -3981.56, 479.52, -2284.34],
        [-3985.45, 481.2, -2291.27, -3985.51, 481.2, -2285.39, -3981.56, 479.52, -2284.34],
        [-3985.51, 481.2, -2285.39, -3985.52, 481.2, -2284.39, -3981.56, 479.52, -2284.34]
      ]
    }],
    outline: [[-3982.55, -2285.35], [-3982.48, -2291.24], [-3988.72, -2291.31], [-3988.79, -2285.42]],
    doors: [
      { on: [[-3988.72, -2291.31], [-3988.79, -2285.42]], s: 2.95, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3982.48, -2291.24], [-3988.72, -2291.31]], s: 3.12, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house before 1919 at Hautweg 44 (two storeys in the register) under a long saddle roof (ridge 479.6; batch 2 of
    // 11/1725/1031, 57 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a
    // whitewashed ground floor under dark logs and a carved balcony are guessed after the Walser houses of Sapün and the
    // Schanfigg (dark weathered logs over a whitewashed stone ground floor, small windows with green, brown or no
    // shutters, roofs of grey slabs).
    id: 'w326950069', name: 'the house at Hautweg 44',
    exclude: [{ x: -3983.5, z: -2268.1, r: 3 }],
    floor: 470.57, storey: 2.65, base: 469.52, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 473.22, colour: C.logs },
    parts: [
      { ring: [[-3980.77, -2262.29], [-3981.56, -2274.19], [-3986.37, -2273.87], [-3985.58, -2261.97]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3983.77, 479.64, -2275.04, -3983.7, 479.64, -2274.05, -3980.63, 477.7, -2275.25],
        [-3980.63, 477.7, -2275.25, -3983.7, 479.64, -2274.05, -3979.71, 477.7, -2261.36],
        [-3983.7, 479.64, -2274.05, -3982.92, 479.64, -2262.15, -3979.71, 477.7, -2261.36],
        [-3979.71, 477.7, -2261.36, -3982.92, 479.64, -2262.15, -3982.85, 479.64, -2261.15],
        [-3982.85, 479.64, -2261.15, -3982.92, 479.64, -2262.15, -3986.51, 477.7, -2260.91],
        [-3982.92, 479.64, -2262.15, -3983.7, 479.64, -2274.05, -3986.51, 477.7, -2260.91],
        [-3986.51, 477.7, -2260.91, -3983.7, 479.64, -2274.05, -3987.43, 477.7, -2274.8],
        [-3983.7, 479.64, -2274.05, -3983.77, 479.64, -2275.04, -3987.43, 477.7, -2274.8]
      ]
    }],
    outline: [[-3980.77, -2262.29], [-3981.56, -2274.19], [-3986.37, -2273.87], [-3985.58, -2261.97]],
    balconies: [
      { on: [[-3985.58, -2261.97], [-3980.77, -2262.29]], s0: 0.5, s1: 4.25, floors: [473.22, 475.87], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3986.37, -2273.87], [-3985.58, -2261.97]], s: 5.96, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3984.35, -2270.12, 480.54]]
  },
  {
    // A barn with no entry in the register south of the houses at Hautweg 64 (ridge 494.4; batch 2 of 11/1725/1032, 43
    // m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a
    // rubble foot and a hay door are guessed after the barns and stables of Sapün (dark boards over a rubble foot, a hay
    // door).
    id: 'w326950081', name: 'the barn below Hautweg 64',
    exclude: [{ x: -3981.3, z: -2371.7, r: 3 }],
    floor: 487.61, storey: 2.65, base: 486.56, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 490.26, colour: C.barn },
    winUpTo: 490.26,
    parts: [
      { ring: [[-3979.78, -2367.27], [-3977.2, -2373.91], [-3982.85, -2376.11], [-3985.43, -2369.46]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3983.42, 492.63, -2377.41, -3980.08, 494.37, -2375.03, -3979.71, 494.37, -2375.97],
        [-3979.71, 494.37, -2375.97, -3980.08, 494.37, -2375.03, -3975.9, 492.94, -2374.48],
        [-3980.08, 494.37, -2375.03, -3982.66, 494.37, -2368.38, -3975.9, 492.94, -2374.48],
        [-3975.9, 492.94, -2374.48, -3982.66, 494.37, -2368.38, -3979.21, 492.94, -2365.97],
        [-3979.21, 492.94, -2365.97, -3982.66, 494.37, -2368.38, -3983.02, 494.37, -2367.45],
        [-3983.02, 494.37, -2367.45, -3982.66, 494.37, -2368.38, -3986.73, 492.63, -2368.89],
        [-3982.66, 494.37, -2368.38, -3980.08, 494.37, -2375.03, -3986.73, 492.63, -2368.89],
        [-3980.08, 494.37, -2375.03, -3983.42, 492.63, -2377.41, -3986.73, 492.63, -2368.89]
      ]
    }],
    outline: [[-3979.78, -2367.27], [-3977.2, -2373.91], [-3982.85, -2376.11], [-3985.43, -2369.46]],
    doors: [
      { on: [[-3985.43, -2369.46], [-3979.78, -2367.27]], s: 3.03, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3982.85, -2376.11], [-3985.43, -2369.46]], s: 3.57, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A round building on the summit with a mast beside it and no entry in the register (ridge 1289.4; batches 2 and 0 of
    // 11/1732/1050, 59 m²): its dome and the mast as the survey has them. No photograph shows it (Mapillary has no views
    // here; no web search for an unnamed building): grey concrete walls, a row of small windows and a steel door are
    // guessed. The bunker against its south side is OpenStreetMap's w1377974364, which js/buildings.js draws from its
    // footprint.
    id: 'w1377974361', name: 'the round station on the Weissfluhgipfel',
    exclude: [{ x: -2798.2, z: -4288.8, r: 3 }, { x: -2801.6, z: -4290.5, r: 3 }],
    floor: 1272.54, storey: 3.3, base: 1271.49, colour: C.concrete, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: 1275.84,
    parts: [
      { ring: [[-2796.85, -4286.33], [-2798.97, -4287.44], [-2797.61, -4290.05], [-2795.48, -4288.93]], top: 1289.37, closed: true },
      { ring: [[-2799.91, -4285.64], [-2806.57, -4289.13], [-2803.36, -4295.27], [-2796.7, -4291.78]], roof: 0, closed: true }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2802.32, 1284.19, -4290.98, -2802.11, 1284.19, -4291.01, -2802.18, 1283.89, -4291.74],
        [-2802.18, 1283.89, -4291.74, -2802.11, 1284.19, -4291.01, -2801.77, 1283.89, -4291.71],
        [-2802.11, 1284.19, -4291.01, -2801.9, 1284.19, -4291, -2801.77, 1283.89, -4291.71],
        [-2801.77, 1283.89, -4291.71, -2801.9, 1284.19, -4291, -2801.38, 1283.89, -4291.57],
        [-2801.9, 1284.19, -4291, -2801.7, 1284.19, -4290.93, -2801.38, 1283.89, -4291.57],
        [-2801.7, 1284.19, -4290.93, -2801.52, 1284.19, -4290.81, -2801.38, 1283.89, -4291.57],
        [-2801.38, 1283.89, -4291.57, -2801.52, 1284.19, -4290.81, -2801.04, 1283.89, -4291.35],
        [-2801.52, 1284.19, -4290.81, -2801.38, 1284.19, -4290.66, -2801.04, 1283.89, -4291.35],
        [-2801.04, 1283.89, -4291.35, -2801.38, 1284.19, -4290.66, -2800.77, 1283.89, -4291.05],
        [-2801.38, 1284.19, -4290.66, -2801.28, 1284.19, -4290.47, -2800.77, 1283.89, -4291.05],
        [-2800.77, 1283.89, -4291.05, -2801.28, 1284.19, -4290.47, -2800.58, 1283.89, -4290.69],
        [-2801.28, 1284.19, -4290.47, -2801.24, 1284.19, -4290.27, -2800.58, 1283.89, -4290.69],
        [-2800.58, 1283.89, -4290.69, -2801.24, 1284.19, -4290.27, -2800.49, 1283.89, -4290.31],
        [-2801.24, 1284.19, -4290.27, -2801.25, 1284.19, -4290.07, -2800.49, 1283.89, -4290.31],
        [-2800.49, 1283.89, -4290.31, -2801.25, 1284.19, -4290.07, -2800.51, 1283.89, -4289.91],
        [-2801.25, 1284.19, -4290.07, -2801.31, 1284.19, -4289.88, -2800.51, 1283.89, -4289.91],
        [-2800.51, 1283.89, -4289.91, -2801.31, 1284.19, -4289.88, -2800.63, 1283.89, -4289.54],
        [-2800.63, 1283.89, -4289.54, -2801.31, 1284.19, -4289.88, -2800.85, 1283.89, -4289.22],
        [-2801.31, 1284.19, -4289.88, -2801.42, 1284.19, -4289.71, -2800.85, 1283.89, -4289.22],
        [-2800.85, 1283.89, -4289.22, -2801.42, 1284.19, -4289.71, -2801.15, 1283.89, -4288.97],
        [-2801.42, 1284.19, -4289.71, -2801.58, 1284.19, -4289.58, -2801.15, 1283.89, -4288.97],
        [-2801.15, 1283.89, -4288.97, -2801.58, 1284.19, -4289.58, -2801.51, 1283.89, -4288.8],
        [-2801.58, 1284.19, -4289.58, -2801.76, 1284.19, -4289.49, -2801.51, 1283.89, -4288.8],
        [-2801.51, 1283.89, -4288.8, -2801.76, 1284.19, -4289.49, -2801.9, 1283.89, -4288.73],
        [-2801.76, 1284.19, -4289.49, -2801.97, 1284.19, -4289.45, -2801.9, 1283.89, -4288.73],
        [-2801.9, 1283.89, -4288.73, -2801.97, 1284.19, -4289.45, -2802.31, 1283.89, -4288.76],
        [-2801.97, 1284.19, -4289.45, -2802.18, 1284.19, -4289.47, -2802.31, 1283.89, -4288.76],
        [-2802.31, 1283.89, -4288.76, -2802.18, 1284.19, -4289.47, -2802.7, 1283.89, -4288.89],
        [-2802.18, 1284.19, -4289.47, -2802.38, 1284.19, -4289.54, -2802.7, 1283.89, -4288.89],
        [-2802.38, 1284.19, -4289.54, -2802.56, 1284.19, -4289.66, -2802.7, 1283.89, -4288.89],
        [-2802.7, 1283.89, -4288.89, -2802.56, 1284.19, -4289.66, -2803.04, 1283.89, -4289.12],
        [-2802.56, 1284.19, -4289.66, -2802.7, 1284.19, -4289.81, -2803.04, 1283.89, -4289.12],
        [-2803.04, 1283.89, -4289.12, -2802.7, 1284.19, -4289.81, -2803.31, 1283.89, -4289.42],
        [-2802.7, 1284.19, -4289.81, -2802.8, 1284.19, -4290, -2803.31, 1283.89, -4289.42],
        [-2803.31, 1283.89, -4289.42, -2802.8, 1284.19, -4290, -2803.5, 1283.89, -4289.78],
        [-2802.8, 1284.19, -4290, -2802.84, 1284.19, -4290.2, -2803.5, 1283.89, -4289.78],
        [-2803.5, 1283.89, -4289.78, -2802.84, 1284.19, -4290.2, -2803.59, 1283.89, -4290.16],
        [-2802.84, 1284.19, -4290.2, -2802.83, 1284.19, -4290.4, -2803.59, 1283.89, -4290.16],
        [-2803.59, 1283.89, -4290.16, -2802.83, 1284.19, -4290.4, -2803.57, 1283.89, -4290.55],
        [-2802.83, 1284.19, -4290.4, -2802.77, 1284.19, -4290.59, -2803.57, 1283.89, -4290.55],
        [-2803.57, 1283.89, -4290.55, -2802.77, 1284.19, -4290.59, -2803.45, 1283.89, -4290.92],
        [-2803.45, 1283.89, -4290.92, -2802.77, 1284.19, -4290.59, -2803.23, 1283.89, -4291.25],
        [-2802.77, 1284.19, -4290.59, -2802.66, 1284.19, -4290.76, -2803.23, 1283.89, -4291.25],
        [-2803.23, 1283.89, -4291.25, -2802.66, 1284.19, -4290.76, -2802.93, 1283.89, -4291.5],
        [-2802.66, 1284.19, -4290.76, -2802.5, 1284.19, -4290.89, -2802.93, 1283.89, -4291.5],
        [-2802.93, 1283.89, -4291.5, -2802.5, 1284.19, -4290.89, -2802.57, 1283.89, -4291.67],
        [-2802.5, 1284.19, -4290.89, -2802.32, 1284.19, -4290.98, -2802.57, 1283.89, -4291.67],
        [-2802.32, 1284.19, -4290.98, -2802.18, 1283.89, -4291.74, -2802.57, 1283.89, -4291.67],
        [-2802.57, 1283.89, -4291.67, -2802.18, 1283.89, -4291.74, -2802.23, 1283.41, -4292.36],
        [-2802.23, 1283.41, -4292.36, -2802.18, 1283.89, -4291.74, -2801.66, 1283.41, -4292.31],
        [-2802.18, 1283.89, -4291.74, -2801.77, 1283.89, -4291.71, -2801.66, 1283.41, -4292.31],
        [-2801.66, 1283.41, -4292.31, -2801.77, 1283.89, -4291.71, -2801.11, 1283.41, -4292.13],
        [-2801.77, 1283.89, -4291.71, -2801.38, 1283.89, -4291.57, -2801.11, 1283.41, -4292.13],
        [-2801.38, 1283.89, -4291.57, -2801.04, 1283.89, -4291.35, -2801.11, 1283.41, -4292.13],
        [-2801.11, 1283.41, -4292.13, -2801.04, 1283.89, -4291.35, -2800.63, 1283.41, -4291.81],
        [-2801.04, 1283.89, -4291.35, -2800.77, 1283.89, -4291.05, -2800.63, 1283.41, -4291.81],
        [-2800.63, 1283.41, -4291.81, -2800.77, 1283.89, -4291.05, -2800.24, 1283.41, -4291.39],
        [-2800.77, 1283.89, -4291.05, -2800.58, 1283.89, -4290.69, -2800.24, 1283.41, -4291.39],
        [-2800.24, 1283.41, -4291.39, -2800.58, 1283.89, -4290.69, -2799.97, 1283.41, -4290.88],
        [-2800.58, 1283.89, -4290.69, -2800.49, 1283.89, -4290.31, -2799.97, 1283.41, -4290.88],
        [-2799.97, 1283.41, -4290.88, -2800.49, 1283.89, -4290.31, -2799.85, 1283.41, -4290.33],
        [-2800.49, 1283.89, -4290.31, -2800.51, 1283.89, -4289.91, -2799.85, 1283.41, -4290.33],
        [-2799.85, 1283.41, -4290.33, -2800.51, 1283.89, -4289.91, -2799.87, 1283.41, -4289.78],
        [-2800.51, 1283.89, -4289.91, -2800.63, 1283.89, -4289.54, -2799.87, 1283.41, -4289.78],
        [-2799.87, 1283.41, -4289.78, -2800.63, 1283.89, -4289.54, -2800.04, 1283.41, -4289.26],
        [-2800.04, 1283.41, -4289.26, -2800.63, 1283.89, -4289.54, -2800.35, 1283.41, -4288.8],
        [-2800.63, 1283.89, -4289.54, -2800.85, 1283.89, -4289.22, -2800.35, 1283.41, -4288.8],
        [-2800.35, 1283.41, -4288.8, -2800.85, 1283.89, -4289.22, -2800.77, 1283.41, -4288.44],
        [-2800.85, 1283.89, -4289.22, -2801.15, 1283.89, -4288.97, -2800.77, 1283.41, -4288.44],
        [-2800.77, 1283.41, -4288.44, -2801.15, 1283.89, -4288.97, -2801.28, 1283.41, -4288.2],
        [-2801.15, 1283.89, -4288.97, -2801.51, 1283.89, -4288.8, -2801.28, 1283.41, -4288.2],
        [-2801.28, 1283.41, -4288.2, -2801.51, 1283.89, -4288.8, -2801.84, 1283.41, -4288.11],
        [-2801.51, 1283.89, -4288.8, -2801.9, 1283.89, -4288.73, -2801.84, 1283.41, -4288.11],
        [-2801.84, 1283.41, -4288.11, -2801.9, 1283.89, -4288.73, -2802.42, 1283.41, -4288.15],
        [-2801.9, 1283.89, -4288.73, -2802.31, 1283.89, -4288.76, -2802.42, 1283.41, -4288.15],
        [-2802.42, 1283.41, -4288.15, -2802.31, 1283.89, -4288.76, -2802.97, 1283.41, -4288.34],
        [-2802.31, 1283.89, -4288.76, -2802.7, 1283.89, -4288.89, -2802.97, 1283.41, -4288.34],
        [-2802.7, 1283.89, -4288.89, -2803.04, 1283.89, -4289.12, -2802.97, 1283.41, -4288.34],
        [-2802.97, 1283.41, -4288.34, -2803.04, 1283.89, -4289.12, -2803.45, 1283.41, -4288.66],
        [-2803.04, 1283.89, -4289.12, -2803.31, 1283.89, -4289.42, -2803.45, 1283.41, -4288.66],
        [-2803.45, 1283.41, -4288.66, -2803.31, 1283.89, -4289.42, -2803.84, 1283.41, -4289.08],
        [-2803.31, 1283.89, -4289.42, -2803.5, 1283.89, -4289.78, -2803.84, 1283.41, -4289.08],
        [-2803.84, 1283.41, -4289.08, -2803.5, 1283.89, -4289.78, -2804.11, 1283.41, -4289.58],
        [-2803.5, 1283.89, -4289.78, -2803.59, 1283.89, -4290.16, -2804.11, 1283.41, -4289.58],
        [-2804.11, 1283.41, -4289.58, -2803.59, 1283.89, -4290.16, -2804.23, 1283.41, -4290.13],
        [-2803.59, 1283.89, -4290.16, -2803.57, 1283.89, -4290.55, -2804.23, 1283.41, -4290.13],
        [-2804.23, 1283.41, -4290.13, -2803.57, 1283.89, -4290.55, -2804.21, 1283.41, -4290.69],
        [-2803.57, 1283.89, -4290.55, -2803.45, 1283.89, -4290.92, -2804.21, 1283.41, -4290.69],
        [-2804.21, 1283.41, -4290.69, -2803.45, 1283.89, -4290.92, -2804.03, 1283.41, -4291.21],
        [-2804.03, 1283.41, -4291.21, -2803.45, 1283.89, -4290.92, -2803.73, 1283.41, -4291.67],
        [-2803.45, 1283.89, -4290.92, -2803.23, 1283.89, -4291.25, -2803.73, 1283.41, -4291.67],
        [-2803.73, 1283.41, -4291.67, -2803.23, 1283.89, -4291.25, -2803.3, 1283.41, -4292.03],
        [-2803.23, 1283.89, -4291.25, -2802.93, 1283.89, -4291.5, -2803.3, 1283.41, -4292.03],
        [-2803.3, 1283.41, -4292.03, -2802.93, 1283.89, -4291.5, -2802.79, 1283.41, -4292.26],
        [-2802.93, 1283.89, -4291.5, -2802.57, 1283.89, -4291.67, -2802.79, 1283.41, -4292.26],
        [-2802.57, 1283.89, -4291.67, -2802.23, 1283.41, -4292.36, -2802.79, 1283.41, -4292.26],
        [-2802.79, 1283.41, -4292.26, -2802.23, 1283.41, -4292.36, -2802.28, 1282.78, -4292.84],
        [-2802.28, 1282.78, -4292.84, -2802.23, 1283.41, -4292.36, -2801.58, 1282.78, -4292.78],
        [-2802.23, 1283.41, -4292.36, -2801.66, 1283.41, -4292.31, -2801.58, 1282.78, -4292.78],
        [-2801.58, 1282.78, -4292.78, -2801.66, 1283.41, -4292.31, -2800.9, 1282.78, -4292.55],
        [-2801.66, 1283.41, -4292.31, -2801.11, 1283.41, -4292.13, -2800.9, 1282.78, -4292.55],
        [-2801.11, 1283.41, -4292.13, -2800.63, 1283.41, -4291.81, -2800.9, 1282.78, -4292.55],
        [-2800.9, 1282.78, -4292.55, -2800.63, 1283.41, -4291.81, -2800.31, 1282.78, -4292.16],
        [-2800.63, 1283.41, -4291.81, -2800.24, 1283.41, -4291.39, -2800.31, 1282.78, -4292.16],
        [-2800.31, 1282.78, -4292.16, -2800.24, 1283.41, -4291.39, -2799.83, 1282.78, -4291.64],
        [-2800.24, 1283.41, -4291.39, -2799.97, 1283.41, -4290.88, -2799.83, 1282.78, -4291.64],
        [-2799.83, 1282.78, -4291.64, -2799.97, 1283.41, -4290.88, -2799.51, 1282.78, -4291.03],
        [-2799.97, 1283.41, -4290.88, -2799.85, 1283.41, -4290.33, -2799.51, 1282.78, -4291.03],
        [-2799.51, 1282.78, -4291.03, -2799.85, 1283.41, -4290.33, -2799.36, 1282.78, -4290.36],
        [-2799.85, 1283.41, -4290.33, -2799.87, 1283.41, -4289.78, -2799.36, 1282.78, -4290.36],
        [-2799.36, 1282.78, -4290.36, -2799.87, 1283.41, -4289.78, -2799.38, 1282.78, -4289.68],
        [-2799.87, 1283.41, -4289.78, -2800.04, 1283.41, -4289.26, -2799.38, 1282.78, -4289.68],
        [-2799.38, 1282.78, -4289.68, -2800.04, 1283.41, -4289.26, -2799.6, 1282.78, -4289.04],
        [-2799.6, 1282.78, -4289.04, -2800.04, 1283.41, -4289.26, -2799.97, 1282.78, -4288.48],
        [-2800.04, 1283.41, -4289.26, -2800.35, 1283.41, -4288.8, -2799.97, 1282.78, -4288.48],
        [-2799.97, 1282.78, -4288.48, -2800.35, 1283.41, -4288.8, -2800.49, 1282.78, -4288.04],
        [-2800.35, 1283.41, -4288.8, -2800.77, 1283.41, -4288.44, -2800.49, 1282.78, -4288.04],
        [-2800.49, 1282.78, -4288.04, -2800.77, 1283.41, -4288.44, -2801.11, 1282.78, -4287.75],
        [-2800.77, 1283.41, -4288.44, -2801.28, 1283.41, -4288.2, -2801.11, 1282.78, -4287.75],
        [-2801.11, 1282.78, -4287.75, -2801.28, 1283.41, -4288.2, -2801.8, 1282.78, -4287.63],
        [-2801.28, 1283.41, -4288.2, -2801.84, 1283.41, -4288.11, -2801.8, 1282.78, -4287.63],
        [-2801.8, 1282.78, -4287.63, -2801.84, 1283.41, -4288.11, -2802.5, 1282.78, -4287.68],
        [-2801.84, 1283.41, -4288.11, -2802.42, 1283.41, -4288.15, -2802.5, 1282.78, -4287.68],
        [-2802.5, 1282.78, -4287.68, -2802.42, 1283.41, -4288.15, -2803.17, 1282.78, -4287.91],
        [-2802.42, 1283.41, -4288.15, -2802.97, 1283.41, -4288.34, -2803.17, 1282.78, -4287.91],
        [-2802.97, 1283.41, -4288.34, -2803.45, 1283.41, -4288.66, -2803.17, 1282.78, -4287.91],
        [-2803.17, 1282.78, -4287.91, -2803.45, 1283.41, -4288.66, -2803.77, 1282.78, -4288.3],
        [-2803.45, 1283.41, -4288.66, -2803.84, 1283.41, -4289.08, -2803.77, 1282.78, -4288.3],
        [-2803.77, 1282.78, -4288.3, -2803.84, 1283.41, -4289.08, -2804.24, 1282.78, -4288.82],
        [-2803.84, 1283.41, -4289.08, -2804.11, 1283.41, -4289.58, -2804.24, 1282.78, -4288.82],
        [-2804.24, 1282.78, -4288.82, -2804.11, 1283.41, -4289.58, -2804.57, 1282.78, -4289.44],
        [-2804.11, 1283.41, -4289.58, -2804.23, 1283.41, -4290.13, -2804.57, 1282.78, -4289.44],
        [-2804.57, 1282.78, -4289.44, -2804.23, 1283.41, -4290.13, -2804.72, 1282.78, -4290.11],
        [-2804.23, 1283.41, -4290.13, -2804.21, 1283.41, -4290.69, -2804.72, 1282.78, -4290.11],
        [-2804.72, 1282.78, -4290.11, -2804.21, 1283.41, -4290.69, -2804.69, 1282.78, -4290.79],
        [-2804.21, 1283.41, -4290.69, -2804.03, 1283.41, -4291.21, -2804.69, 1282.78, -4290.79],
        [-2804.69, 1282.78, -4290.79, -2804.03, 1283.41, -4291.21, -2804.48, 1282.78, -4291.43],
        [-2804.48, 1282.78, -4291.43, -2804.03, 1283.41, -4291.21, -2804.11, 1282.78, -4291.99],
        [-2804.03, 1283.41, -4291.21, -2803.73, 1283.41, -4291.67, -2804.11, 1282.78, -4291.99],
        [-2804.11, 1282.78, -4291.99, -2803.73, 1283.41, -4291.67, -2803.59, 1282.78, -4292.43],
        [-2803.73, 1283.41, -4291.67, -2803.3, 1283.41, -4292.03, -2803.59, 1282.78, -4292.43],
        [-2803.59, 1282.78, -4292.43, -2803.3, 1283.41, -4292.03, -2802.96, 1282.78, -4292.72],
        [-2803.3, 1283.41, -4292.03, -2802.79, 1283.41, -4292.26, -2802.96, 1282.78, -4292.72],
        [-2802.79, 1283.41, -4292.26, -2802.28, 1282.78, -4292.84, -2802.96, 1282.78, -4292.72],
        [-2802.96, 1282.78, -4292.72, -2802.28, 1282.78, -4292.84, -2802.31, 1282.05, -4293.14],
        [-2802.31, 1282.05, -4293.14, -2802.28, 1282.78, -4292.84, -2801.52, 1282.05, -4293.08],
        [-2802.28, 1282.78, -4292.84, -2801.58, 1282.78, -4292.78, -2801.52, 1282.05, -4293.08],
        [-2801.52, 1282.05, -4293.08, -2801.58, 1282.78, -4292.78, -2800.77, 1282.05, -4292.82],
        [-2801.58, 1282.78, -4292.78, -2800.9, 1282.78, -4292.55, -2800.77, 1282.05, -4292.82],
        [-2800.9, 1282.78, -4292.55, -2800.31, 1282.78, -4292.16, -2800.77, 1282.05, -4292.82],
        [-2800.77, 1282.05, -4292.82, -2800.31, 1282.78, -4292.16, -2800.11, 1282.05, -4292.39],
        [-2800.31, 1282.78, -4292.16, -2799.83, 1282.78, -4291.64, -2800.11, 1282.05, -4292.39],
        [-2800.11, 1282.05, -4292.39, -2799.83, 1282.78, -4291.64, -2799.58, 1282.05, -4291.81],
        [-2799.83, 1282.78, -4291.64, -2799.51, 1282.78, -4291.03, -2799.58, 1282.05, -4291.81],
        [-2799.58, 1282.05, -4291.81, -2799.51, 1282.78, -4291.03, -2799.22, 1282.05, -4291.12],
        [-2799.51, 1282.78, -4291.03, -2799.36, 1282.78, -4290.36, -2799.22, 1282.05, -4291.12],
        [-2799.22, 1282.05, -4291.12, -2799.36, 1282.78, -4290.36, -2799.05, 1282.05, -4290.37],
        [-2799.36, 1282.78, -4290.36, -2799.38, 1282.78, -4289.68, -2799.05, 1282.05, -4290.37],
        [-2799.05, 1282.05, -4290.37, -2799.38, 1282.78, -4289.68, -2799.08, 1282.05, -4289.61],
        [-2799.38, 1282.78, -4289.68, -2799.6, 1282.78, -4289.04, -2799.08, 1282.05, -4289.61],
        [-2799.08, 1282.05, -4289.61, -2799.6, 1282.78, -4289.04, -2799.31, 1282.05, -4288.9],
        [-2799.31, 1282.05, -4288.9, -2799.6, 1282.78, -4289.04, -2799.73, 1282.05, -4288.27],
        [-2799.6, 1282.78, -4289.04, -2799.97, 1282.78, -4288.48, -2799.73, 1282.05, -4288.27],
        [-2799.73, 1282.05, -4288.27, -2799.97, 1282.78, -4288.48, -2800.31, 1282.05, -4287.78],
        [-2799.97, 1282.78, -4288.48, -2800.49, 1282.78, -4288.04, -2800.31, 1282.05, -4287.78],
        [-2800.31, 1282.05, -4287.78, -2800.49, 1282.78, -4288.04, -2801.01, 1282.05, -4287.46],
        [-2800.49, 1282.78, -4288.04, -2801.11, 1282.78, -4287.75, -2801.01, 1282.05, -4287.46],
        [-2801.01, 1282.05, -4287.46, -2801.11, 1282.78, -4287.75, -2801.77, 1282.05, -4287.33],
        [-2801.11, 1282.78, -4287.75, -2801.8, 1282.78, -4287.63, -2801.77, 1282.05, -4287.33],
        [-2801.77, 1282.05, -4287.33, -2801.8, 1282.78, -4287.63, -2802.56, 1282.05, -4287.39],
        [-2801.8, 1282.78, -4287.63, -2802.5, 1282.78, -4287.68, -2802.56, 1282.05, -4287.39],
        [-2802.56, 1282.05, -4287.39, -2802.5, 1282.78, -4287.68, -2803.31, 1282.05, -4287.65],
        [-2802.5, 1282.78, -4287.68, -2803.17, 1282.78, -4287.91, -2803.31, 1282.05, -4287.65],
        [-2803.17, 1282.78, -4287.91, -2803.77, 1282.78, -4288.3, -2803.31, 1282.05, -4287.65],
        [-2803.31, 1282.05, -4287.65, -2803.77, 1282.78, -4288.3, -2803.97, 1282.05, -4288.08],
        [-2803.77, 1282.78, -4288.3, -2804.24, 1282.78, -4288.82, -2803.97, 1282.05, -4288.08],
        [-2803.97, 1282.05, -4288.08, -2804.24, 1282.78, -4288.82, -2804.5, 1282.05, -4288.66],
        [-2804.24, 1282.78, -4288.82, -2804.57, 1282.78, -4289.44, -2804.5, 1282.05, -4288.66],
        [-2804.5, 1282.05, -4288.66, -2804.57, 1282.78, -4289.44, -2804.86, 1282.05, -4289.35],
        [-2804.57, 1282.78, -4289.44, -2804.72, 1282.78, -4290.11, -2804.86, 1282.05, -4289.35],
        [-2804.86, 1282.05, -4289.35, -2804.72, 1282.78, -4290.11, -2805.03, 1282.05, -4290.1],
        [-2804.72, 1282.78, -4290.11, -2804.69, 1282.78, -4290.79, -2805.03, 1282.05, -4290.1],
        [-2805.03, 1282.05, -4290.1, -2804.69, 1282.78, -4290.79, -2805, 1282.05, -4290.85],
        [-2804.69, 1282.78, -4290.79, -2804.48, 1282.78, -4291.43, -2805, 1282.05, -4290.85],
        [-2805, 1282.05, -4290.85, -2804.48, 1282.78, -4291.43, -2804.76, 1282.05, -4291.57],
        [-2804.76, 1282.05, -4291.57, -2804.48, 1282.78, -4291.43, -2804.34, 1282.05, -4292.19],
        [-2804.48, 1282.78, -4291.43, -2804.11, 1282.78, -4291.99, -2804.34, 1282.05, -4292.19],
        [-2804.34, 1282.05, -4292.19, -2804.11, 1282.78, -4291.99, -2803.77, 1282.05, -4292.68],
        [-2804.11, 1282.78, -4291.99, -2803.59, 1282.78, -4292.43, -2803.77, 1282.05, -4292.68],
        [-2803.77, 1282.05, -4292.68, -2803.59, 1282.78, -4292.43, -2803.07, 1282.05, -4293.01],
        [-2803.59, 1282.78, -4292.43, -2802.96, 1282.78, -4292.72, -2803.07, 1282.05, -4293.01],
        [-2802.96, 1282.78, -4292.72, -2802.31, 1282.05, -4293.14, -2803.07, 1282.05, -4293.01],
        [-2803.07, 1282.05, -4293.01, -2802.31, 1282.05, -4293.14, -2803.06, 1281.27, -4293.11],
        [-2803.06, 1281.27, -4293.11, -2802.31, 1282.05, -4293.14, -2802.31, 1281.27, -4293.24],
        [-2802.31, 1281.27, -4293.24, -2802.31, 1282.05, -4293.14, -2801.85, 1281.27, -4293.21],
        [-2802.31, 1282.05, -4293.14, -2801.52, 1282.05, -4293.08, -2801.85, 1281.27, -4293.21],
        [-2801.85, 1281.27, -4293.21, -2801.52, 1282.05, -4293.08, -2801.5, 1281.27, -4293.18],
        [-2801.5, 1281.27, -4293.18, -2801.52, 1282.05, -4293.08, -2800.73, 1281.27, -4292.91],
        [-2801.52, 1282.05, -4293.08, -2800.77, 1282.05, -4292.82, -2800.73, 1281.27, -4292.91],
        [-2800.73, 1281.27, -4292.91, -2800.77, 1282.05, -4292.82, -2800.44, 1281.27, -4292.72],
        [-2800.77, 1282.05, -4292.82, -2800.11, 1282.05, -4292.39, -2800.44, 1281.27, -4292.72],
        [-2800.44, 1281.27, -4292.72, -2800.11, 1282.05, -4292.39, -2800.04, 1281.27, -4292.46],
        [-2800.04, 1281.27, -4292.46, -2800.11, 1282.05, -4292.39, -2799.57, 1281.27, -4291.95],
        [-2800.11, 1282.05, -4292.39, -2799.58, 1282.05, -4291.81, -2799.57, 1281.27, -4291.95],
        [-2799.57, 1281.27, -4291.95, -2799.58, 1282.05, -4291.81, -2799.49, 1281.27, -4291.86],
        [-2799.58, 1282.05, -4291.81, -2799.22, 1282.05, -4291.12, -2799.45, 1281.27, -4291.78],
        [-2799.45, 1281.27, -4291.78, -2799.22, 1282.05, -4291.12, -2799.12, 1281.27, -4291.15],
        [-2799.22, 1282.05, -4291.12, -2799.05, 1282.05, -4290.37, -2799.12, 1281.27, -4291.15],
        [-2799.12, 1281.27, -4291.15, -2799.05, 1282.05, -4290.37, -2798.94, 1281.27, -4290.38],
        [-2799.05, 1282.05, -4290.37, -2799.08, 1282.05, -4289.61, -2798.94, 1281.27, -4290.38],
        [-2798.94, 1281.27, -4290.38, -2799.08, 1282.05, -4289.61, -2798.97, 1281.27, -4289.59],
        [-2798.97, 1281.27, -4289.59, -2799.08, 1282.05, -4289.61, -2799.06, 1281.27, -4289.33],
        [-2799.08, 1282.05, -4289.61, -2799.31, 1282.05, -4288.9, -2799.06, 1281.27, -4289.33],
        [-2799.06, 1281.27, -4289.33, -2799.31, 1282.05, -4288.9, -2799.22, 1281.27, -4288.85],
        [-2799.22, 1281.27, -4288.85, -2799.31, 1282.05, -4288.9, -2799.65, 1281.27, -4288.21],
        [-2799.31, 1282.05, -4288.9, -2799.73, 1282.05, -4288.27, -2799.65, 1281.27, -4288.21],
        [-2799.65, 1281.27, -4288.21, -2799.73, 1282.05, -4288.27, -2799.95, 1281.27, -4287.95],
        [-2799.73, 1282.05, -4288.27, -2800.31, 1282.05, -4287.78, -2799.95, 1281.27, -4287.95],
        [-2799.95, 1281.27, -4287.95, -2800.31, 1282.05, -4287.78, -2800.25, 1281.27, -4287.7],
        [-2800.25, 1281.27, -4287.7, -2800.31, 1282.05, -4287.78, -2800.97, 1281.27, -4287.36],
        [-2800.31, 1282.05, -4287.78, -2801.01, 1282.05, -4287.46, -2800.97, 1281.27, -4287.36],
        [-2800.97, 1281.27, -4287.36, -2801.01, 1282.05, -4287.46, -2801.76, 1281.27, -4287.22],
        [-2801.01, 1282.05, -4287.46, -2801.77, 1282.05, -4287.33, -2801.76, 1281.27, -4287.22],
        [-2801.76, 1281.27, -4287.22, -2801.77, 1282.05, -4287.33, -2802.58, 1281.27, -4287.29],
        [-2801.77, 1282.05, -4287.33, -2802.56, 1282.05, -4287.39, -2802.58, 1281.27, -4287.29],
        [-2802.58, 1281.27, -4287.29, -2802.56, 1282.05, -4287.39, -2802.99, 1281.27, -4287.43],
        [-2802.56, 1282.05, -4287.39, -2803.31, 1282.05, -4287.65, -2802.99, 1281.27, -4287.43],
        [-2802.99, 1281.27, -4287.43, -2803.31, 1282.05, -4287.65, -2803.35, 1281.27, -4287.56],
        [-2803.31, 1282.05, -4287.65, -2803.97, 1282.05, -4288.08, -2803.35, 1281.27, -4287.56],
        [-2803.35, 1281.27, -4287.56, -2803.97, 1282.05, -4288.08, -2804.04, 1281.27, -4288],
        [-2803.97, 1282.05, -4288.08, -2804.5, 1282.05, -4288.66, -2804.04, 1281.27, -4288],
        [-2804.04, 1281.27, -4288, -2804.5, 1282.05, -4288.66, -2804.59, 1281.27, -4288.61],
        [-2804.59, 1281.27, -4288.61, -2804.5, 1282.05, -4288.66, -2804.93, 1281.27, -4289.25],
        [-2804.5, 1282.05, -4288.66, -2804.86, 1282.05, -4289.35, -2804.93, 1281.27, -4289.25],
        [-2804.96, 1281.27, -4289.32, -2804.86, 1282.05, -4289.35, -2805.03, 1281.27, -4289.63],
        [-2804.86, 1282.05, -4289.35, -2805.03, 1282.05, -4290.1, -2805.03, 1281.27, -4289.63],
        [-2805.03, 1281.27, -4289.63, -2805.03, 1282.05, -4290.1, -2805.14, 1281.27, -4290.09],
        [-2805.03, 1282.05, -4290.1, -2805, 1282.05, -4290.85, -2805.14, 1281.27, -4290.09],
        [-2805.14, 1281.27, -4290.09, -2805, 1282.05, -4290.85, -2805.1, 1281.27, -4290.88],
        [-2805, 1282.05, -4290.85, -2804.76, 1282.05, -4291.57, -2805.1, 1281.27, -4290.88],
        [-2805.1, 1281.27, -4290.88, -2804.76, 1282.05, -4291.57, -2804.86, 1281.27, -4291.62],
        [-2804.86, 1281.27, -4291.62, -2804.76, 1282.05, -4291.57, -2804.78, 1281.27, -4291.74],
        [-2804.76, 1282.05, -4291.57, -2804.34, 1282.05, -4292.19, -2804.78, 1281.27, -4291.74],
        [-2804.78, 1281.27, -4291.74, -2804.34, 1282.05, -4292.19, -2804.43, 1281.27, -4292.26],
        [-2804.43, 1281.27, -4292.26, -2804.34, 1282.05, -4292.19, -2803.83, 1281.27, -4292.77],
        [-2804.34, 1282.05, -4292.19, -2803.77, 1282.05, -4292.68, -2803.83, 1281.27, -4292.77],
        [-2803.83, 1281.27, -4292.77, -2803.77, 1282.05, -4292.68, -2803.11, 1281.27, -4293.1],
        [-2803.77, 1282.05, -4292.68, -2803.07, 1282.05, -4293.01, -2803.11, 1281.27, -4293.1],
        [-2802.11, 1284.19, -4291.01, -2802.04, 1284.29, -4290.23, -2801.9, 1284.19, -4291],
        [-2801.9, 1284.19, -4291, -2802.04, 1284.29, -4290.23, -2801.7, 1284.19, -4290.93],
        [-2801.7, 1284.19, -4290.93, -2802.04, 1284.29, -4290.23, -2801.52, 1284.19, -4290.81],
        [-2801.52, 1284.19, -4290.81, -2802.04, 1284.29, -4290.23, -2801.38, 1284.19, -4290.66],
        [-2801.38, 1284.19, -4290.66, -2802.04, 1284.29, -4290.23, -2801.28, 1284.19, -4290.47],
        [-2801.28, 1284.19, -4290.47, -2802.04, 1284.29, -4290.23, -2801.24, 1284.19, -4290.27],
        [-2801.24, 1284.19, -4290.27, -2802.04, 1284.29, -4290.23, -2801.25, 1284.19, -4290.07],
        [-2801.25, 1284.19, -4290.07, -2802.04, 1284.29, -4290.23, -2801.31, 1284.19, -4289.88],
        [-2801.31, 1284.19, -4289.88, -2802.04, 1284.29, -4290.23, -2801.42, 1284.19, -4289.71],
        [-2801.42, 1284.19, -4289.71, -2802.04, 1284.29, -4290.23, -2801.58, 1284.19, -4289.58],
        [-2801.58, 1284.19, -4289.58, -2802.04, 1284.29, -4290.23, -2801.76, 1284.19, -4289.49],
        [-2801.76, 1284.19, -4289.49, -2802.04, 1284.29, -4290.23, -2801.97, 1284.19, -4289.45],
        [-2801.97, 1284.19, -4289.45, -2802.04, 1284.29, -4290.23, -2802.18, 1284.19, -4289.47],
        [-2802.18, 1284.19, -4289.47, -2802.04, 1284.29, -4290.23, -2802.38, 1284.19, -4289.54],
        [-2802.38, 1284.19, -4289.54, -2802.04, 1284.29, -4290.23, -2802.56, 1284.19, -4289.66],
        [-2802.56, 1284.19, -4289.66, -2802.04, 1284.29, -4290.23, -2802.7, 1284.19, -4289.81],
        [-2802.7, 1284.19, -4289.81, -2802.04, 1284.29, -4290.23, -2802.8, 1284.19, -4290],
        [-2802.8, 1284.19, -4290, -2802.04, 1284.29, -4290.23, -2802.84, 1284.19, -4290.2],
        [-2802.84, 1284.19, -4290.2, -2802.04, 1284.29, -4290.23, -2802.83, 1284.19, -4290.4],
        [-2802.83, 1284.19, -4290.4, -2802.04, 1284.29, -4290.23, -2802.77, 1284.19, -4290.59],
        [-2802.77, 1284.19, -4290.59, -2802.04, 1284.29, -4290.23, -2802.66, 1284.19, -4290.76],
        [-2802.66, 1284.19, -4290.76, -2802.04, 1284.29, -4290.23, -2802.5, 1284.19, -4290.89],
        [-2802.5, 1284.19, -4290.89, -2802.04, 1284.29, -4290.23, -2802.32, 1284.19, -4290.98],
        [-2802.04, 1284.29, -4290.23, -2802.11, 1284.19, -4291.01, -2802.32, 1284.19, -4290.98],
        [-2804.86, 1276.51, -4291.61, -2804.78, 1276.51, -4291.74, -2803.36, 1276.52, -4295.27],
        [-2804.78, 1276.51, -4291.74, -2804.43, 1276.51, -4292.26, -2803.36, 1276.52, -4295.27],
        [-2804.43, 1276.51, -4292.26, -2803.83, 1276.52, -4292.77, -2803.36, 1276.52, -4295.27],
        [-2803.83, 1276.52, -4292.77, -2803.11, 1276.52, -4293.1, -2803.36, 1276.52, -4295.27],
        [-2803.11, 1276.52, -4293.1, -2803.06, 1276.52, -4293.11, -2803.36, 1276.52, -4295.27],
        [-2803.06, 1276.52, -4293.11, -2802.31, 1276.52, -4293.24, -2803.36, 1276.52, -4295.27],
        [-2802.31, 1276.52, -4293.24, -2801.5, 1276.52, -4293.18, -2803.36, 1276.52, -4295.27],
        [-2801.5, 1276.52, -4293.18, -2800.73, 1276.52, -4292.91, -2803.36, 1276.52, -4295.27],
        [-2803.36, 1276.52, -4295.27, -2800.73, 1276.52, -4292.91, -2796.7, 1276.52, -4291.78],
        [-2800.73, 1276.52, -4292.91, -2800.44, 1276.52, -4292.72, -2796.7, 1276.52, -4291.78],
        [-2800.44, 1276.52, -4292.72, -2800.04, 1276.52, -4292.46, -2796.7, 1276.52, -4291.78],
        [-2800.04, 1276.52, -4292.46, -2799.57, 1276.52, -4291.95, -2796.7, 1276.52, -4291.78],
        [-2799.57, 1276.52, -4291.95, -2799.49, 1276.52, -4291.86, -2796.7, 1276.52, -4291.78],
        [-2799.49, 1276.52, -4291.86, -2799.45, 1276.52, -4291.78, -2796.7, 1276.52, -4291.78],
        [-2799.45, 1276.52, -4291.78, -2799.12, 1276.52, -4291.15, -2796.7, 1276.52, -4291.78],
        [-2799.12, 1276.52, -4291.15, -2798.94, 1276.52, -4290.38, -2796.7, 1276.52, -4291.78],
        [-2798.94, 1276.52, -4290.38, -2798.97, 1276.52, -4289.59, -2796.7, 1276.52, -4291.78],
        [-2798.97, 1276.52, -4289.59, -2799.06, 1276.52, -4289.34, -2796.7, 1276.52, -4291.78],
        [-2799.06, 1276.52, -4289.34, -2799.22, 1276.52, -4288.85, -2796.7, 1276.52, -4291.78],
        [-2796.7, 1276.52, -4291.78, -2799.22, 1276.52, -4288.85, -2799.91, 1276.52, -4285.64],
        [-2799.22, 1276.52, -4288.85, -2799.65, 1276.52, -4288.21, -2799.91, 1276.52, -4285.64],
        [-2799.65, 1276.52, -4288.21, -2800.25, 1276.52, -4287.7, -2799.91, 1276.52, -4285.64],
        [-2800.25, 1276.52, -4287.7, -2800.97, 1276.52, -4287.36, -2799.91, 1276.52, -4285.64],
        [-2800.97, 1276.52, -4287.36, -2801.76, 1276.52, -4287.22, -2799.91, 1276.52, -4285.64],
        [-2801.76, 1276.52, -4287.22, -2802.58, 1276.51, -4287.29, -2799.91, 1276.52, -4285.64],
        [-2802.58, 1276.51, -4287.29, -2803.35, 1276.51, -4287.56, -2799.91, 1276.52, -4285.64],
        [-2799.91, 1276.52, -4285.64, -2803.35, 1276.51, -4287.56, -2806.57, 1276.51, -4289.13],
        [-2803.35, 1276.51, -4287.56, -2804.04, 1276.51, -4288, -2806.57, 1276.51, -4289.13],
        [-2804.04, 1276.51, -4288, -2804.59, 1276.51, -4288.61, -2806.57, 1276.51, -4289.13],
        [-2804.59, 1276.51, -4288.61, -2804.93, 1276.51, -4289.25, -2806.57, 1276.51, -4289.13],
        [-2804.93, 1276.51, -4289.25, -2804.96, 1276.51, -4289.32, -2806.57, 1276.51, -4289.13],
        [-2804.96, 1276.51, -4289.32, -2805.03, 1276.51, -4289.63, -2806.57, 1276.51, -4289.13],
        [-2805.03, 1276.51, -4289.63, -2805.14, 1276.51, -4290.09, -2806.57, 1276.51, -4289.13],
        [-2805.14, 1276.51, -4290.09, -2805.1, 1276.51, -4290.88, -2806.57, 1276.51, -4289.13],
        [-2805.1, 1276.51, -4290.88, -2804.86, 1276.51, -4291.61, -2806.57, 1276.51, -4289.13],
        [-2804.86, 1276.51, -4291.61, -2803.36, 1276.52, -4295.27, -2806.57, 1276.51, -4289.13]
      ]
    }],
    steps: [
      [-2802.31, 1276.52, -4293.24, -2803.06, 1276.52, -4293.11, -2803.06, 1281.27, -4293.11],
      [-2803.06, 1281.27, -4293.11, -2803.06, 1276.52, -4293.11, -2803.11, 1281.27, -4293.1],
      [-2803.06, 1276.52, -4293.11, -2803.11, 1276.52, -4293.1, -2803.11, 1281.27, -4293.1],
      [-2803.11, 1281.27, -4293.1, -2803.11, 1276.52, -4293.1, -2803.83, 1281.27, -4292.77],
      [-2803.11, 1276.52, -4293.1, -2803.83, 1276.52, -4292.77, -2803.83, 1281.27, -4292.77],
      [-2803.83, 1281.27, -4292.77, -2803.83, 1276.52, -4292.77, -2804.43, 1281.27, -4292.26],
      [-2803.83, 1276.52, -4292.77, -2804.43, 1276.51, -4292.26, -2804.43, 1281.27, -4292.26],
      [-2804.43, 1281.27, -4292.26, -2804.43, 1276.51, -4292.26, -2804.78, 1281.27, -4291.74],
      [-2804.43, 1276.51, -4292.26, -2804.78, 1276.51, -4291.74, -2804.78, 1281.27, -4291.74],
      [-2804.78, 1281.27, -4291.74, -2804.78, 1276.51, -4291.74, -2804.86, 1281.27, -4291.62],
      [-2804.78, 1276.51, -4291.74, -2804.86, 1276.51, -4291.62, -2804.86, 1281.27, -4291.62],
      [-2804.86, 1281.27, -4291.62, -2804.86, 1276.51, -4291.62, -2805.1, 1281.27, -4290.87],
      [-2804.86, 1276.51, -4291.62, -2805.1, 1276.51, -4290.88, -2805.1, 1281.27, -4290.87],
      [-2805.1, 1281.27, -4290.87, -2805.1, 1276.51, -4290.88, -2805.14, 1281.27, -4290.09],
      [-2805.1, 1276.51, -4290.88, -2805.14, 1276.51, -4290.09, -2805.14, 1281.27, -4290.09],
      [-2805.14, 1281.27, -4290.09, -2805.14, 1276.51, -4290.09, -2805.03, 1281.27, -4289.63],
      [-2805.14, 1276.51, -4290.09, -2805.03, 1276.51, -4289.63, -2805.03, 1281.27, -4289.63],
      [-2805.03, 1281.27, -4289.63, -2805.03, 1276.51, -4289.63, -2804.96, 1281.27, -4289.32],
      [-2805.03, 1276.51, -4289.63, -2804.96, 1276.51, -4289.32, -2804.96, 1281.27, -4289.32],
      [-2804.96, 1281.27, -4289.32, -2804.96, 1276.51, -4289.32, -2804.93, 1281.27, -4289.25],
      [-2804.96, 1276.51, -4289.32, -2804.93, 1276.51, -4289.25, -2804.93, 1281.27, -4289.25],
      [-2804.93, 1281.27, -4289.25, -2804.93, 1276.51, -4289.25, -2804.59, 1281.27, -4288.61],
      [-2804.93, 1276.51, -4289.25, -2804.59, 1276.51, -4288.61, -2804.59, 1281.27, -4288.61],
      [-2804.59, 1281.27, -4288.61, -2804.59, 1276.51, -4288.61, -2804.04, 1281.27, -4288],
      [-2804.59, 1276.51, -4288.61, -2804.04, 1276.51, -4288, -2804.04, 1281.27, -4288],
      [-2804.04, 1281.27, -4288, -2804.04, 1276.51, -4288, -2803.35, 1281.27, -4287.55],
      [-2804.04, 1276.51, -4288, -2803.35, 1276.51, -4287.56, -2803.35, 1281.27, -4287.55],
      [-2803.35, 1281.27, -4287.55, -2803.35, 1276.51, -4287.56, -2802.99, 1281.27, -4287.43],
      [-2803.35, 1276.51, -4287.56, -2802.58, 1276.51, -4287.29, -2802.99, 1281.27, -4287.43],
      [-2802.99, 1281.27, -4287.43, -2802.58, 1276.51, -4287.29, -2802.58, 1281.27, -4287.29],
      [-2802.58, 1281.27, -4287.29, -2802.58, 1276.51, -4287.29, -2801.76, 1281.27, -4287.22],
      [-2802.58, 1276.51, -4287.29, -2801.76, 1276.52, -4287.22, -2801.76, 1281.27, -4287.22],
      [-2801.76, 1281.27, -4287.22, -2801.76, 1276.52, -4287.22, -2800.97, 1281.27, -4287.36],
      [-2801.76, 1276.52, -4287.22, -2800.97, 1276.52, -4287.36, -2800.97, 1281.27, -4287.36],
      [-2800.97, 1281.27, -4287.36, -2800.97, 1276.52, -4287.36, -2800.25, 1281.27, -4287.7],
      [-2800.97, 1276.52, -4287.36, -2800.25, 1276.52, -4287.7, -2800.25, 1281.27, -4287.7],
      [-2800.25, 1281.27, -4287.7, -2800.25, 1276.52, -4287.7, -2799.95, 1281.27, -4287.95],
      [-2800.25, 1276.52, -4287.7, -2799.65, 1276.52, -4288.21, -2799.95, 1281.27, -4287.95],
      [-2799.95, 1281.27, -4287.95, -2799.65, 1276.52, -4288.21, -2799.65, 1281.27, -4288.21],
      [-2799.65, 1281.27, -4288.21, -2799.65, 1276.52, -4288.21, -2799.22, 1281.27, -4288.85],
      [-2799.65, 1276.52, -4288.21, -2799.22, 1276.52, -4288.85, -2799.22, 1281.27, -4288.85],
      [-2799.22, 1281.27, -4288.85, -2799.22, 1276.52, -4288.85, -2799.06, 1281.27, -4289.33],
      [-2799.22, 1276.52, -4288.85, -2799.06, 1276.52, -4289.33, -2799.06, 1281.27, -4289.33],
      [-2799.06, 1281.27, -4289.33, -2799.06, 1276.52, -4289.33, -2798.97, 1281.27, -4289.59],
      [-2799.06, 1276.52, -4289.33, -2798.97, 1276.52, -4289.59, -2798.97, 1281.27, -4289.59],
      [-2798.97, 1281.27, -4289.59, -2798.97, 1276.52, -4289.59, -2798.94, 1281.27, -4290.38],
      [-2798.97, 1276.52, -4289.59, -2798.94, 1276.52, -4290.38, -2798.94, 1281.27, -4290.38],
      [-2798.94, 1281.27, -4290.38, -2798.94, 1276.52, -4290.38, -2799.12, 1281.27, -4291.15],
      [-2798.94, 1276.52, -4290.38, -2799.12, 1276.52, -4291.15, -2799.12, 1281.27, -4291.15],
      [-2799.12, 1281.27, -4291.15, -2799.12, 1276.52, -4291.15, -2799.45, 1281.27, -4291.78],
      [-2799.12, 1276.52, -4291.15, -2799.45, 1276.52, -4291.78, -2799.45, 1281.27, -4291.78],
      [-2799.45, 1281.27, -4291.78, -2799.45, 1276.52, -4291.78, -2799.49, 1281.27, -4291.86],
      [-2799.45, 1276.52, -4291.78, -2799.49, 1276.52, -4291.86, -2799.49, 1281.27, -4291.86],
      [-2799.49, 1281.27, -4291.86, -2799.49, 1276.52, -4291.86, -2799.57, 1281.27, -4291.95],
      [-2799.49, 1276.52, -4291.86, -2799.57, 1276.52, -4291.95, -2799.57, 1281.27, -4291.95],
      [-2799.57, 1281.27, -4291.95, -2799.57, 1276.52, -4291.95, -2800.04, 1281.27, -4292.46],
      [-2799.57, 1276.52, -4291.95, -2800.04, 1276.52, -4292.46, -2800.04, 1281.27, -4292.46],
      [-2800.04, 1281.27, -4292.46, -2800.04, 1276.52, -4292.46, -2800.44, 1281.27, -4292.72],
      [-2800.04, 1276.52, -4292.46, -2800.44, 1276.52, -4292.72, -2800.44, 1281.27, -4292.72],
      [-2800.44, 1281.27, -4292.72, -2800.44, 1276.52, -4292.72, -2800.73, 1281.27, -4292.91],
      [-2800.44, 1276.52, -4292.72, -2800.73, 1276.52, -4292.91, -2800.73, 1281.27, -4292.91],
      [-2800.73, 1281.27, -4292.91, -2800.73, 1276.52, -4292.91, -2801.5, 1281.27, -4293.18],
      [-2800.73, 1276.52, -4292.91, -2801.5, 1276.52, -4293.18, -2801.5, 1281.27, -4293.18],
      [-2801.5, 1281.27, -4293.18, -2801.5, 1276.52, -4293.18, -2801.85, 1281.27, -4293.21],
      [-2801.5, 1276.52, -4293.18, -2802.31, 1276.52, -4293.24, -2801.85, 1281.27, -4293.21],
      [-2801.85, 1281.27, -4293.21, -2802.31, 1276.52, -4293.24, -2802.31, 1281.27, -4293.24],
      [-2802.31, 1276.52, -4293.24, -2803.06, 1281.27, -4293.11, -2802.31, 1281.27, -4293.24]
    ],
    outline: [[-2796.7, -4291.78], [-2803.36, -4295.27], [-2806.57, -4289.13], [-2799.91, -4285.64], [-2798.97, -4287.44], [-2796.85, -4286.33], [-2795.48, -4288.93], [-2797.61, -4290.05]],
    doors: [
      { on: [[-2796.7, -4291.78], [-2803.36, -4295.27]], s: 3.76, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // A long low building on the summit ridge with a higher block on its south end and no entry in the register (ridge
    // 1281.6; batches 3 and 1 of 11/1732/1050, 389 m²; the higher block has no OpenStreetMap footprint). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): grey rendered walls, a row of windows
    // and a door are guessed.
    id: 'w326999832', name: 'the building on the Weissfluhgipfel',
    exclude: [{ x: -2788.3, z: -4308, r: 3 }, { x: -2798.4, z: -4321, r: 3 }],
    floor: 1270.71, storey: 2.65, base: 1269.66, colour: C.stoneGrey, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: 1273.36,
    parts: [
      { ring: [[-2797.19, -4309], [-2799.63, -4303.52], [-2785.85, -4297.5], [-2782.95, -4304.13], [-2779.54, -4302.64], [-2776.95, -4307.4], [-2789.1, -4313.03], [-2787.49, -4316.71], [-2791.44, -4318.43], [-2793.51, -4313.69], [-2792.93, -4313.43], [-2795.19, -4308.27]], roof: 0 },
      { ring: [[-2795.46, -4322.87], [-2802.54, -4317.81], [-2809.06, -4326.94], [-2801.98, -4332]], roof: 1 },
      { ring: [[-2789.7, -4317.12], [-2794.89, -4324.45], [-2796.02, -4323.65], [-2795.46, -4322.87], [-2800.84, -4319.02], [-2794.38, -4309.91], [-2793.73, -4310.37], [-2792.28, -4313.69], [-2792.85, -4313.94], [-2791.18, -4317.77]], top: 1279.99 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2797.19, 1279.09, -4309, -2799.63, 1279.02, -4303.52, -2795.19, 1279.09, -4308.27],
        [-2799.63, 1279.02, -4303.52, -2785.85, 1279.02, -4297.5, -2795.19, 1279.09, -4308.27],
        [-2785.85, 1279.02, -4297.5, -2782.95, 1279.11, -4304.13, -2795.19, 1279.09, -4308.27],
        [-2793.51, 1279.17, -4313.69, -2792.93, 1279.17, -4313.43, -2791.44, 1279.23, -4318.43],
        [-2787.49, 1279.23, -4316.71, -2791.44, 1279.23, -4318.43, -2789.1, 1279.18, -4313.03],
        [-2791.44, 1279.23, -4318.43, -2792.93, 1279.17, -4313.43, -2789.1, 1279.18, -4313.03],
        [-2792.93, 1279.17, -4313.43, -2795.19, 1279.09, -4308.27, -2789.1, 1279.18, -4313.03],
        [-2795.19, 1279.09, -4308.27, -2782.95, 1279.11, -4304.13, -2789.1, 1279.18, -4313.03],
        [-2789.1, 1279.18, -4313.03, -2782.95, 1279.11, -4304.13, -2776.95, 1279.18, -4307.4],
        [-2776.95, 1279.18, -4307.4, -2782.95, 1279.11, -4304.13, -2779.54, 1279.11, -4302.64]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-2802.54, 1281.59, -4317.81, -2795.46, 1281, -4322.87, -2809.06, 1281.59, -4326.94],
        [-2809.06, 1281.59, -4326.94, -2795.46, 1281, -4322.87, -2801.98, 1281, -4332]
      ]
    }],
    outline: [[-2797.19, -4309], [-2799.63, -4303.52], [-2785.85, -4297.5], [-2782.95, -4304.13], [-2779.54, -4302.64], [-2776.95, -4307.4], [-2789.1, -4313.03], [-2787.49, -4316.71], [-2790.27, -4317.92], [-2794.89, -4324.45], [-2796.02, -4323.65], [-2801.98, -4332], [-2809.06, -4326.94], [-2802.54, -4317.81], [-2800.84, -4319.02], [-2794.44, -4309.99], [-2795.19, -4308.27]],
    doors: [
      { on: [[-2789.7, -4317.12], [-2794.89, -4324.45]], s: 4.49, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // The Restaurant Weissfluhgipfel (Weissfluh 5) of 1946–60 (one storey in the register; today Der Gipfel) under two flat roofs
    // (batches 5 and 3 of 11/1733/1049, 330 m²): the glazed gallery with its red frames on the two sides over the valley, the small
    // terrace (js/bergbeizen.js, after two pictures of the gallery and the aerial picture); the grey walls behind are guessed.
    id: 'w326999830', name: 'the restaurant Der Gipfel',
    exclude: [{ x: -2751, z: -4239.8, r: 3 }, { x: -2751.7, z: -4232.8, r: 3 }],
    floor: 1263.92, storey: 2.87, base: 1262.87, colour: C.stoneGrey, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35, hand: 'gipfel', extra: true,
    bare: [[[-2762.46, -4238.29], [-2751.49, -4225.65]], [[-2751.49, -4225.65], [-2741.21, -4234.56]], [[-2762.81, -4243.59], [-2760.56, -4241]]],
    winUpTo: 1269.66,
    parts: [
      { ring: [[-2756.28, -4249.26], [-2762.81, -4243.59], [-2760.56, -4241], [-2761.61, -4240.08], [-2751.75, -4228.72], [-2743.45, -4235.92], [-2741.91, -4234.14], [-2739.23, -4236.47], [-2747.24, -4245.71], [-2746.59, -4246.27], [-2750.5, -4250.78], [-2754.55, -4247.27]], top: 1275.72 },
      { ring: [[-2760.9, -4239.64], [-2762.46, -4238.29], [-2751.49, -4225.65], [-2741.21, -4234.56], [-2741.47, -4234.85], [-2741.89, -4234.49], [-2743.43, -4236.27], [-2751.73, -4229.07]], top: 1273.3 }
    ],
    roofs: [],
    outline: [[-2756.28, -4249.26], [-2762.81, -4243.59], [-2760.56, -4241], [-2761.61, -4240.08], [-2761.09, -4239.48], [-2762.46, -4238.29], [-2751.49, -4225.65], [-2741.21, -4234.56], [-2741.31, -4234.67], [-2739.23, -4236.47], [-2747.24, -4245.71], [-2746.59, -4246.27], [-2750.5, -4250.78], [-2754.55, -4247.27]],
    cornice: { out: 0.4, thick: 0.35, colour: [0.2, 0.2, 0.21] }
  },
  {
    // The Berghaus Strelapass at Strelapassweg 14 on the pass: a gabled house at its west end, a long low roof, a gable over
    // the east end (batches 0, 3 and 4 of 11/1733/1027 for the outlines; the heights off the surface model, 1.3 m and more
    // under the survey's bodies), the terrace on posts along all of it (js/bergbeizen.js, after a picture from below).
    id: 'w25771453', name: 'the Berghaus Strelapass',
    exclude: [{ x: -2557.9, z: -1876.3, r: 3 }, { x: -2548.4, z: -1873.4, r: 3 }, { x: -2573.1, z: -1874.3, r: 3 }, { x: -2560.1, z: -1868.6, r: 3 }],
    floor: 790.6, storey: 2.75, base: 789, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35, hand: 'strelapass', extra: true,
    timber: { from: 790.9, colour: [0.13, 0.085, 0.055] },
    bare: [[[-2577.2, -1868.7], [-2568.4, -1869]], [[-2568.4, -1872], [-2553.4, -1872]], [[-2553.4, -1869.6], [-2542.7, -1869.8]], [[-2542.7, -1869.8], [-2542.8, -1880.6]]],
    parts: [
      { ring: [[-2577.6, -1879.4], [-2568.6, -1879.7], [-2568.4, -1869], [-2577.2, -1868.7]], roof: 0 },
      { ring: [[-2568.6, -1879.7], [-2553.6, -1880.2], [-2553.4, -1872], [-2568.4, -1872]], roof: 1 },
      { ring: [[-2553.6, -1880.2], [-2542.8, -1880.6], [-2542.7, -1869.8], [-2553.4, -1869.6]], roof: 2 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2578.2, 793.25, -1879.9, -2577.8, 793.25, -1867.9, -2573, 795, -1868], [-2578.2, 793.25, -1879.9, -2573, 795, -1868, -2573.4, 795, -1880],
        [-2573.4, 795, -1880, -2573, 795, -1868, -2568, 793.3, -1868.1], [-2573.4, 795, -1880, -2568, 793.3, -1868.1, -2568.2, 793.3, -1880.2]
      ]
    }, {
      skin: 'roof',
      tris: [[-2569, 794.95, -1880.2, -2568.8, 793.35, -1869.7, -2553.2, 793.35, -1869.7], [-2569, 794.95, -1880.2, -2553.2, 793.35, -1869.7, -2553.4, 794.95, -1880.7]]
    }, {
      skin: 'roof',
      tris: [
        [-2554.4, 793.6, -1880.7, -2554.2, 793.6, -1868.9, -2550.6, 795.05, -1868.9], [-2554.4, 793.6, -1880.7, -2550.6, 795.05, -1868.9, -2550.8, 795.05, -1880.8],
        [-2550.8, 795.05, -1880.8, -2550.6, 795.05, -1868.9, -2542.1, 794.65, -1869.1], [-2550.8, 795.05, -1880.8, -2542.1, 794.65, -1869.1, -2542.3, 794.65, -1881.1]
      ]
    }],
    outline: [[-2577.6, -1879.4], [-2542.8, -1880.6], [-2542.7, -1869.8], [-2553.4, -1869.6], [-2553.4, -1872], [-2568.4, -1872], [-2568.4, -1869], [-2577.2, -1868.7]],
    chimneys: [[-2564.6, -1876.2, 795.9], [-2559.8, -1878.4, 795.7]]
  },
  {
    // A flat-roofed hut west of the Hauptertäli lift's valley station with no entry in the register (ridge 898.3; batch 0
    // of 11/1735/1040, 72 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): larch boards, a row of windows and a door are guessed.
    id: 'w1037770289', name: 'the hut in the Hauptertäli',
    exclude: [{ x: -2296.8, z: -3230.3, r: 3 }],
    floor: 890.21, storey: 2.65, base: 889.16, colour: C.larch, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: 892.86,
    parts: [
      { ring: [[-2291.72, -3233.37], [-2300.61, -3234.95], [-2301.99, -3227.15], [-2293.1, -3225.57]], top: 898.31 }
    ],
    roofs: [],
    outline: [[-2291.72, -3233.37], [-2300.61, -3234.95], [-2301.99, -3227.15], [-2293.1, -3225.57]],
    cornice: { out: 0.3, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    doors: [
      { on: [[-2293.1, -3225.57], [-2291.72, -3233.37]], s: 3.96, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // A flat-roofed building of 1981–85 at Totalpweg 21 by the Parsennhütte lift's top station (ridge 1114.4; batch 1 of
    // 11/1738/1049, 88 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // grey concrete walls, a row of windows and a wide door are guessed.
    id: 'w1466004840', name: 'the building at Totalpweg 21',
    exclude: [{ x: -1891.5, z: -4213.9, r: 3 }],
    floor: 1102.71, storey: 2.85, base: 1101.66, colour: C.concrete, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: 1105.56,
    parts: [
      { ring: [[-1895.36, -4215.7], [-1897.9, -4209.31], [-1890.53, -4206.39], [-1885.27, -4219.69], [-1889.43, -4221.33], [-1892.16, -4214.44]], top: 1114.42 }
    ],
    roofs: [],
    outline: [[-1895.36, -4215.7], [-1897.9, -4209.31], [-1890.53, -4206.39], [-1885.27, -4219.69], [-1889.43, -4221.33], [-1892.16, -4214.44]],
    cornice: { out: 0.3, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-1897.9, -4209.31], [-1890.53, -4206.39]], s: 3.96, w: 1.1, colour: [0.22, 0.11, 0.05] },
      { on: [[-1897.9, -4209.31], [-1890.53, -4206.39]], s: 2.38, w: 3.2, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  },
  {
    // A stable of 1946–60 at Dorftälliweg 10.1 on the Dorftälli with a flat-roofed half and a gently pitched one (ridge
    // 988.0; batch 0 of 11/1739/1044, 147 m²). No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): a concrete foot under larch boards and a stable door are guessed.
    id: 'w327139408', name: 'the stable at Dorftälliweg 10.1',
    exclude: [{ x: -1611.6, z: -3748.6, r: 3 }],
    floor: 980.4, storey: 2.76, base: 979.35, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 983.16, colour: C.greyLogs },
    winUpTo: 983.16,
    parts: [
      { ring: [[-1602.57, -3738], [-1610.38, -3751.71], [-1615.08, -3749.03], [-1607.27, -3735.33]], top: 986.22 },
      { ring: [[-1610.38, -3751.71], [-1615.08, -3749.03], [-1620.76, -3759.01], [-1616.06, -3761.68]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1615.08, 987.76, -3749.03, -1610.38, 988.03, -3751.71, -1620.76, 987.76, -3759.01],
        [-1620.76, 987.76, -3759.01, -1610.38, 988.03, -3751.71, -1616.06, 988.03, -3761.68]
      ]
    }],
    outline: [[-1602.57, -3738], [-1616.06, -3761.68], [-1620.76, -3759.01], [-1607.27, -3735.33]],
    doors: [
      { on: [[-1615.08, -3749.03], [-1607.27, -3735.33]], s: 7.88, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-1602.57, -3738], [-1610.38, -3751.71]], s: 7.89, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  }
];
lowerHouses('hautweg', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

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
  sapuen: [-5085, 226, -1925, -5100, 214, -1972],
  heimeli: [-4730, 295, -2100, -4758, 280, -2068],
  upperHautweg: [-4300, 505, -2580, -4340, 490, -2540],
  hautweg64: [-3990, 515, -2400, -4025, 495, -2340],
  hautweg50: [-3960, 490, -2230, -3995, 475, -2275],
  gipfel: [-2700, 1290, -4290, -2760, 1272, -4245]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
