// The alp buildings and the hamlets' houses round the Stafelalp above Frauenkirch and Clavadel (js/stafelalp.js), grouped by
// hamlet: at Chüpfen in Sapün (the Langwies side of the Strela) the shepherd's hut, the huts at Hautweg 16 and 22, the house
// and the two stables of Hautweg 10 and two small sheds no map has; at Stadel on the Sertigerstrasse the barns at 11.3 and 11.4,
// the shed at 11.6 and the groundwater pumping station; at Teufi the farmhouse at Teufiweg 1 and its stable, the houses at 2
// and 3 and their barns; at Eggali and Wyti the houses and chalets of the Eggaliweg, the stable at 2.1 and the farmhouse at
// Wytiweg 3; at Boden the old farmhouse at Egga-Bodenstrasse 10, the new farm at 10a and the shed at 9.1; up the
// Stadleralpaweg the barns at 2.1 and 4.1, the alp huts at 5, 6 and 7 and the hunting hut at 12; on the Eggameder the hall at
// Eggamederweg 6, the alp hut at 10, the hut and the stable at 7; on the Jakobshorn the Restaurant Güggel: the round's
// buildings (yb-a … yb-zu) by hand in one module, but the Güggel cable car's valley station and the Clavadeler Bubble's top
// station (they hold the lifts' rope ends), the sawmill at Dischmastrasse 65 (left streamed) and the vault at Eggamederweg 6.1
// (under the ground). Each its surveyed volumes, its roofs and its look.
// Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
//
// Photographs: Mapillary has no street view of any of these buildings, and the web search tool was not available this round
// (not even for the Restaurant Güggel or the shepherd's hut at Chüpfen): every building here is built in its hamlet's style
// from the survey's shape and the register's use, year and storeys, and each one's note says so.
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
    // The shepherd's hut (Hirtenhütte in the register, one storey) at Hautweg 4 on the alp of Chüpfen (ridge 211.9; batch
    // 2 of 11/1718/1028, 34 m²). No photograph shows it (Mapillary has no views here; the web search tool was not
    // available this round): grey weathered logs over a rubble ground floor and small windows are guessed after the alp
    // huts of the Davos side valleys (grey weathered logs over a rubble ground floor, small windows, grey slabs).
    id: 'w298618912', name: 'the shepherd\'s hut at Chüpfen',
    exclude: [{ x: -5130.8, z: -1883, r: 3 }],
    floor: 204.59, storey: 2.9, base: 203.54, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 207.49, colour: C.greyLogs },
    winUpTo: 207.49,
    parts: [
      { ring: [[-5132.56, -1879.21], [-5127.25, -1880.91], [-5129.09, -1886.65], [-5134.4, -1884.95]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5128.19, 211.95, -1883.83, -5133.5, 211.95, -1882.13, -5133.21, 210.37, -1877.95],
        [-5133.21, 210.37, -1877.95, -5133.5, 211.95, -1882.13, -5134.45, 211.95, -1881.83],
        [-5134.45, 211.95, -1881.83, -5133.5, 211.95, -1882.13, -5135.66, 210.77, -1885.6],
        [-5135.66, 210.77, -1885.6, -5133.5, 211.95, -1882.13, -5128.44, 210.77, -1887.91],
        [-5133.5, 211.95, -1882.13, -5128.19, 211.95, -1883.83, -5128.44, 210.77, -1887.91],
        [-5128.44, 210.77, -1887.91, -5128.19, 211.95, -1883.83, -5127.24, 211.95, -1884.14],
        [-5127.24, 211.95, -1884.14, -5128.19, 211.95, -1883.83, -5125.99, 210.37, -1880.26],
        [-5128.19, 211.95, -1883.83, -5133.21, 210.37, -1877.95, -5125.99, 210.37, -1880.26]
      ]
    }],
    outline: [[-5132.56, -1879.21], [-5127.25, -1880.91], [-5129.09, -1886.65], [-5134.4, -1884.95]],
    doors: [
      { on: [[-5127.25, -1880.91], [-5129.09, -1886.65]], s: 3.01, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5131.65, -1881.78, 212.85]]
  },
  {
    // A stable of the farm at Hautweg 10 at Chüpfen (ridge 214.8; batch 0 of 11/1718/1028, 34 m²). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): grey boards over a rubble foot and a hay door
    // are guessed after the alps' stables (grey weathered boards over a rubble foot, a hay door).
    id: 'w298618920', name: 'the stable at Chüpfen (Hautweg 10)',
    exclude: [{ x: -5103.8, z: -1883.6, r: 3 }],
    floor: 206.86, storey: 3.04, base: 205.81, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 209.9, colour: C.greyLogs },
    winUpTo: 209.9,
    parts: [
      { ring: [[-5099.73, -1883.48], [-5103.7, -1887.65], [-5107.93, -1883.61], [-5103.96, -1879.44]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5101.79, 214.85, -1885.64, -5106.02, 214.85, -1881.6, -5098.31, 213.01, -1883.45],
        [-5098.31, 213.01, -1883.45, -5106.02, 214.85, -1881.6, -5103.99, 213.01, -1878.03],
        [-5103.99, 213.01, -1878.03, -5106.02, 214.85, -1881.6, -5106.74, 214.85, -1880.91],
        [-5106.74, 214.85, -1880.91, -5106.02, 214.85, -1881.6, -5109.34, 212.74, -1883.64],
        [-5106.02, 214.85, -1881.6, -5101.79, 214.85, -1885.64, -5109.34, 212.74, -1883.64],
        [-5109.34, 212.74, -1883.64, -5101.79, 214.85, -1885.64, -5103.67, 212.74, -1889.06],
        [-5103.67, 212.74, -1889.06, -5101.79, 214.85, -1885.64, -5101.06, 214.85, -1886.33],
        [-5101.79, 214.85, -1885.64, -5098.31, 213.01, -1883.45, -5101.06, 214.85, -1886.33]
      ]
    }],
    outline: [[-5099.73, -1883.48], [-5103.7, -1887.65], [-5107.93, -1883.61], [-5103.96, -1879.44]],
    doors: [
      { on: [[-5099.73, -1883.48], [-5103.7, -1887.65]], s: 2.88, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An alp hut at Hautweg 22 at Chüpfen (one storey in the register) with a lean-to (ridge 217.9; batch 3 of
    // 11/1718/1029, 43 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // grey weathered logs over a rubble ground floor are guessed after the alp huts of the Davos side valleys (grey
    // weathered logs over a rubble ground floor, small windows, grey slabs).
    id: 'w298618923', name: 'the hut at Hautweg 22',
    exclude: [{ x: -5102.4, z: -1947.1, r: 3 }],
    floor: 208.3, storey: 3.3, base: 207.25, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 211.6, colour: C.greyLogs },
    winUpTo: 211.6,
    parts: [
      { ring: [[-5099.73, -1951.08], [-5102.91, -1949.67], [-5102.63, -1949.04], [-5107.56, -1946.81], [-5105.87, -1942.98], [-5100.29, -1945.44], [-5099.78, -1944.28], [-5097.23, -1945.4]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5107.64, 217.87, -1944.53, -5106.73, 217.87, -1944.93, -5108.87, 216.29, -1947.31],
        [-5108.87, 216.29, -1947.31, -5106.73, 217.87, -1944.93, -5103.94, 216.27, -1949.54],
        [-5106.73, 217.87, -1944.93, -5098.6, 217.87, -1948.51, -5103.94, 216.27, -1949.54],
        [-5104.23, 215.9, -1950.19, -5103.94, 216.27, -1949.54, -5099.22, 215.9, -1952.4],
        [-5103.94, 216.27, -1949.54, -5098.6, 217.87, -1948.51, -5099.22, 215.9, -1952.4],
        [-5099.22, 215.9, -1952.4, -5098.6, 217.87, -1948.51, -5097.69, 217.87, -1948.92],
        [-5097.69, 217.87, -1948.92, -5098.6, 217.87, -1948.51, -5095.91, 215.11, -1944.89],
        [-5100.29, 215.11, -1942.96, -5095.91, 215.11, -1944.89, -5100.81, 215.91, -1944.12],
        [-5095.91, 215.11, -1944.89, -5098.6, 217.87, -1948.51, -5100.81, 215.91, -1944.12],
        [-5098.6, 217.87, -1948.51, -5106.73, 217.87, -1944.93, -5100.81, 215.91, -1944.12],
        [-5100.81, 215.91, -1944.12, -5106.73, 217.87, -1944.93, -5106.38, 215.91, -1941.67],
        [-5106.73, 217.87, -1944.93, -5107.64, 217.87, -1944.53, -5106.38, 215.91, -1941.67]
      ]
    }],
    outline: [[-5099.73, -1951.08], [-5102.91, -1949.67], [-5102.63, -1949.04], [-5107.56, -1946.81], [-5105.87, -1942.98], [-5100.29, -1945.44], [-5099.78, -1944.28], [-5097.23, -1945.4]],
    doors: [
      { on: [[-5105.87, -1942.98], [-5100.29, -1945.44]], s: 3.05, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5103.79, -1945.24, 218.77]]
  },
  {
    // A small barn of the farm at Hautweg 10 at Chüpfen (ridge 216.2; batch 4 of 11/1718/1028, 29 m²). No photograph shows
    // it (Mapillary has no views here; no web search for an unnamed building): grey boards over a rubble foot and a hay
    // door are guessed after the alps' stables (grey weathered boards over a rubble foot, a hay door).
    id: 'w298618917', name: 'the barn at Chüpfen (Hautweg 10)',
    exclude: [{ x: -5099, z: -1894.5, r: 3 }],
    floor: 208.04, storey: 3.3, base: 206.99, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 211.34, colour: C.greyLogs },
    winUpTo: 211.34,
    parts: [
      { ring: [[-5095.32, -1893.61], [-5097.83, -1898.06], [-5102.75, -1895.28], [-5100.23, -1890.83]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5101.56, 216.18, -1893.17, -5096.64, 216.18, -1895.95, -5097.45, 214.6, -1899.42],
        [-5097.45, 214.6, -1899.42, -5096.64, 216.18, -1895.95, -5095.77, 216.18, -1896.45],
        [-5095.77, 216.18, -1896.45, -5096.64, 216.18, -1895.95, -5093.95, 214.6, -1893.23],
        [-5096.64, 216.18, -1895.95, -5101.56, 216.18, -1893.17, -5093.95, 214.6, -1893.23],
        [-5093.95, 214.6, -1893.23, -5101.56, 216.18, -1893.17, -5100.61, 214.6, -1889.47],
        [-5100.61, 214.6, -1889.47, -5101.56, 216.18, -1893.17, -5102.43, 216.18, -1892.68],
        [-5102.43, 216.18, -1892.68, -5101.56, 216.18, -1893.17, -5104.11, 214.6, -1895.65],
        [-5101.56, 216.18, -1893.17, -5097.45, 214.6, -1899.42, -5104.11, 214.6, -1895.65]
      ]
    }],
    outline: [[-5095.32, -1893.61], [-5097.83, -1898.06], [-5102.75, -1895.28], [-5100.23, -1890.83]],
    doors: [
      { on: [[-5102.75, -1895.28], [-5100.23, -1890.83]], s: 2.56, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The house of the farm at Hautweg 10 at Chüpfen (two storeys in the register) with a low annex (ridge 217.6; batch 3
    // of 11/1718/1028, 54 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): grey weathered logs over a rubble ground floor, two rows of small windows with brown shutters are guessed
    // after the alp huts of the Davos side valleys (grey weathered logs over a rubble ground floor, small windows, grey
    // slabs).
    id: 'w298618918', name: 'the house at Hautweg 10',
    exclude: [{ x: -5081, z: -1875.7, r: 3 }],
    floor: 208.63, storey: 3.19, base: 207.58, colour: C.stone, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 211.82, colour: C.greyLogs },
    winUpTo: 215.01,
    parts: [
      { ring: [[-5085.66, -1872.44], [-5076.29, -1872.62], [-5076.41, -1878.82], [-5082.07, -1878.71], [-5082.05, -1877.66], [-5085.76, -1877.58]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5075.68, 214.87, -1879.58, -5076.35, 217.63, -1875.43, -5075.6, 217.63, -1875.45],
        [-5075.6, 217.63, -1875.45, -5076.35, 217.63, -1875.43, -5075.53, 215.66, -1871.89],
        [-5076.35, 217.63, -1875.43, -5085.72, 217.63, -1875.25, -5075.53, 215.66, -1871.89],
        [-5075.53, 215.66, -1871.89, -5085.72, 217.63, -1875.25, -5086.4, 215.66, -1871.68],
        [-5086.4, 215.66, -1871.68, -5085.72, 217.63, -1875.25, -5086.47, 217.63, -1875.24],
        [-5086.47, 217.63, -1875.24, -5085.72, 217.63, -1875.25, -5086.53, 215.57, -1878.32],
        [-5086.53, 215.57, -1878.32, -5085.72, 217.63, -1875.25, -5082.82, 215.57, -1878.39],
        [-5085.72, 217.63, -1875.25, -5076.35, 217.63, -1875.43, -5082.82, 215.57, -1878.39],
        [-5076.35, 217.63, -1875.43, -5075.68, 214.87, -1879.58, -5082.82, 215.57, -1878.39],
        [-5082.82, 215.57, -1878.39, -5075.68, 214.87, -1879.58, -5082.84, 214.87, -1879.45]
      ]
    }],
    outline: [[-5085.66, -1872.44], [-5076.29, -1872.62], [-5076.41, -1878.82], [-5082.07, -1878.71], [-5082.05, -1877.66], [-5085.76, -1877.58]],
    doors: [
      { on: [[-5082.05, -1877.66], [-5085.76, -1877.58]], s: 1.86, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5079.42, -1876.28, 218.53]]
  },
  {
    // An alp hut at Hautweg 16 at Chüpfen (one storey in the register) (ridge 221.1; batch 1 of 11/1718/1028, 48 m²) on a
    // slope falling 2.4 m across it. No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): grey weathered logs over a rubble ground floor are guessed after the alp huts of the Davos side valleys
    // (grey weathered logs over a rubble ground floor, small windows, grey slabs).
    id: 'w298618925', name: 'the hut at Hautweg 16',
    exclude: [{ x: -5073.1, z: -1941.6, r: 3 }],
    floor: 211.88, storey: 3.3, base: 210.83, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 215.18, colour: C.greyLogs },
    winUpTo: 215.18,
    parts: [
      { ring: [[-5073.11, -1936.65], [-5068.2, -1941.95], [-5073.1, -1946.48], [-5078.01, -1941.18]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5069.93, 221.14, -1944.92, -5070.61, 221.14, -1944.18, -5066.79, 219.56, -1942.01],
        [-5066.79, 219.56, -1942.01, -5070.61, 221.14, -1944.18, -5073.05, 219.56, -1935.24],
        [-5070.61, 221.14, -1944.18, -5075.52, 221.14, -1938.88, -5073.05, 219.56, -1935.24],
        [-5073.05, 219.56, -1935.24, -5075.52, 221.14, -1938.88, -5076.2, 221.14, -1938.14],
        [-5076.2, 221.14, -1938.14, -5075.52, 221.14, -1938.88, -5079.42, 218.77, -1941.12],
        [-5075.52, 221.14, -1938.88, -5070.61, 221.14, -1944.18, -5079.42, 218.77, -1941.12],
        [-5079.42, 218.77, -1941.12, -5070.61, 221.14, -1944.18, -5073.15, 218.77, -1947.9],
        [-5070.61, 221.14, -1944.18, -5069.93, 221.14, -1944.92, -5073.15, 218.77, -1947.9]
      ]
    }],
    outline: [[-5073.11, -1936.65], [-5068.2, -1941.95], [-5073.1, -1946.48], [-5078.01, -1941.18]],
    doors: [
      { on: [[-5068.2, -1941.95], [-5073.1, -1946.48]], s: 3.34, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5072.79, -1943.16, 222.04]]
  },
  {
    // A big barn at Sertigerstrasse 11.4 at Stadel (ridge 109.9; batch 0 of 11/1748/968, 118 m²), on a slope falling 2.7 m
    // across it. No photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards
    // over a rubble foot and a hay door are guessed after the barns and stables of the hamlets above Frauenkirch (dark
    // boards over a rubble foot, a hay door).
    id: 'w328675106', name: 'the barn at Sertigerstrasse 11.4',
    exclude: [{ x: 88.6, z: 4389.2, r: 3 }],
    floor: 98.11, storey: 2.89, base: 97.06, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 101, colour: C.barn },
    winUpTo: 101,
    parts: [
      { ring: [[95.54, 4392.76], [93.61, 4383.35], [81.63, 4385.81], [83.57, 4395.23]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [91.16, 109.94, 4394.43, 91.01, 109.94, 4393.7, 82.98, 106.85, 4396.11],
        [91.01, 109.94, 4393.7, 89.07, 109.94, 4384.28, 82.98, 106.85, 4396.11],
        [82.98, 106.85, 4396.11, 89.07, 109.94, 4384.28, 80.74, 106.85, 4385.23],
        [80.74, 106.85, 4385.23, 89.07, 109.94, 4384.28, 88.92, 109.94, 4383.54],
        [88.92, 109.94, 4383.54, 89.07, 109.94, 4384.28, 94.19, 107.95, 4382.46],
        [94.19, 107.95, 4382.46, 89.07, 109.94, 4384.28, 96.43, 107.95, 4393.35],
        [89.07, 109.94, 4384.28, 91.01, 109.94, 4393.7, 96.43, 107.95, 4393.35],
        [91.01, 109.94, 4393.7, 91.16, 109.94, 4394.43, 96.43, 107.95, 4393.35]
      ]
    }],
    outline: [[95.54, 4392.76], [93.61, 4383.35], [81.63, 4385.81], [83.57, 4395.23]],
    doors: [
      { on: [[93.61, 4383.35], [81.63, 4385.81]], s: 6.11, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The groundwater pumping station (Grundwasserpumpwerk in the register, 2016, one storey) at Sertigerstrasse 11.5, a
    // flat-roofed block (ridge 93.0; batch 1 of 11/1748/967, 32 m²). No photograph shows it (Mapillary has no views here;
    // no web search for an unnamed building): grey concrete, a steel door, a vent row and an eaves slab are guessed.
    id: 'w1302827223', name: 'the groundwater pumping station',
    exclude: [{ x: 119.7, z: 4523.7, r: 3 }],
    floor: 86.37, storey: 3.17, base: 85.32, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    winUpTo: 89.54,
    parts: [
      { ring: [[115.65, 4523.63], [119.46, 4527.72], [123.68, 4523.8], [119.87, 4519.71]], top: 93.02 }
    ],
    roofs: [],
    outline: [[115.65, 4523.63], [119.46, 4527.72], [123.68, 4523.8], [119.87, 4519.71]],
    cornice: { out: 0.2, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[115.65, 4523.63], [119.46, 4527.72]], s: 2.79, w: 1.6, colour: [0.2, 0.21, 0.22], garage: true }
    ]
  },
  {
    // A barn at Teufiweg 2.1 (ridge 98.8; batch 0 of 11/1748/967, 50 m²). No photograph shows it (Mapillary has no views
    // here; no web search for an unnamed building): dark boards over a rubble foot and a hay door are guessed after the
    // barns and stables of the hamlets above Frauenkirch (dark boards over a rubble foot, a hay door).
    id: 'w328675105', name: 'the barn at Teufiweg 2.1',
    exclude: [{ x: 180.8, z: 4557.3, r: 3 }],
    floor: 89.24, storey: 2.65, base: 88.19, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 91.89, colour: C.barn },
    winUpTo: 91.89,
    parts: [
      { ring: [[185.78, 4557.82], [181.07, 4552.38], [175.86, 4556.9], [180.57, 4562.33]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [183.34, 98.77, 4559.94, 178.63, 98.78, 4554.5, 180.52, 97.15, 4563.04],
        [180.52, 97.15, 4563.04, 178.63, 98.78, 4554.5, 175.15, 97.15, 4556.84],
        [175.15, 97.15, 4556.84, 178.63, 98.78, 4554.5, 178.3, 98.78, 4554.12],
        [178.3, 98.78, 4554.12, 178.63, 98.78, 4554.5, 181.13, 97.15, 4551.67],
        [181.13, 97.15, 4551.67, 178.63, 98.78, 4554.5, 186.49, 97.15, 4557.87],
        [178.63, 98.78, 4554.5, 183.34, 98.77, 4559.94, 186.49, 97.15, 4557.87],
        [186.49, 97.15, 4557.87, 183.34, 98.77, 4559.94, 183.66, 98.77, 4560.32],
        [183.34, 98.77, 4559.94, 180.52, 97.15, 4563.04, 183.66, 98.77, 4560.32]
      ]
    }],
    outline: [[185.78, 4557.82], [181.07, 4552.38], [175.86, 4556.9], [180.57, 4562.33]],
    doors: [
      { on: [[185.78, 4557.82], [181.07, 4552.38]], s: 3.6, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of the 1960s at Teufiweg 3 (two storeys in the register) under a saddle roof (ridge 115.6; batch 2 of
    // 11/1748/967, 154 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // cream render under a storey of larch, green shutters and timber balconies to the valley are guessed after the
    // holiday chalets of the 1960s and 70s round Clavadel (white render under a storey of larch, shutters, timber
    // balconies to the valley).
    id: 'w328675102', name: 'the house at Teufiweg 3',
    exclude: [{ x: 201.6, z: 4482.4, r: 3 }],
    floor: 104.51, storey: 2.9, base: 103.46, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 110.31, colour: C.larch },
    parts: [
      { ring: [[201.26, 4491.43], [210.22, 4480.18], [201.85, 4473.51], [192.89, 4484.77]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [196.64, 115.56, 4488.71, 197.11, 115.56, 4488.12, 191.84, 113.28, 4484.88],
        [191.84, 113.28, 4484.88, 197.11, 115.56, 4488.12, 201.73, 113.28, 4472.46],
        [197.11, 115.56, 4488.12, 206.06, 115.56, 4476.87, 201.73, 113.28, 4472.46],
        [201.73, 113.28, 4472.46, 206.06, 115.56, 4476.87, 206.53, 115.56, 4476.28],
        [206.53, 115.56, 4476.28, 206.06, 115.56, 4476.87, 211.27, 113.28, 4480.06],
        [206.06, 115.56, 4476.87, 197.11, 115.56, 4488.12, 211.27, 113.28, 4480.06],
        [211.27, 113.28, 4480.06, 197.11, 115.56, 4488.12, 201.38, 113.28, 4492.48],
        [197.11, 115.56, 4488.12, 196.64, 115.56, 4488.71, 201.38, 113.28, 4492.48]
      ]
    }],
    outline: [[201.26, 4491.43], [210.22, 4480.18], [201.85, 4473.51], [192.89, 4484.77]],
    balconies: [
      { on: [[192.89, 4484.77], [201.26, 4491.43]], s0: 0.5, s1: 10, floors: [107.41, 110.31], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[201.26, 4491.43], [210.22, 4480.18]], s: 7.19, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[200.81, 4484.92, 116.46]]
  },
  {
    // A barn at Sertigerstrasse 11.3 up the slope above Stadel (ridge 181.8; batch 0 of 11/1748/970, 53 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a
    // hay door are guessed after the barns and stables of the hamlets above Frauenkirch (dark boards over a rubble foot, a
    // hay door).
    id: 'w328675115', name: 'the barn at Sertigerstrasse 11.3',
    exclude: [{ x: 204.8, z: 4195.6, r: 3 }],
    floor: 171.71, storey: 2.76, base: 170.66, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 174.47, colour: C.barn },
    winUpTo: 174.47,
    parts: [
      { ring: [[207.9, 4191.19], [199.73, 4193.56], [199.97, 4194.39], [201.35, 4193.99], [202.91, 4200.1], [209.9, 4198.08]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [201.31, 181.83, 4196.87, 202.03, 181.83, 4196.66, 200.82, 181.02, 4194.92],
        [202.03, 181.83, 4196.66, 208.91, 181.83, 4194.67, 200.82, 181.02, 4194.92],
        [199.46, 181.02, 4195.32, 200.82, 181.02, 4194.92, 198.8, 180.06, 4193.05],
        [198.8, 180.06, 4193.05, 200.82, 181.02, 4194.92, 208.41, 180.06, 4190.26],
        [200.82, 181.02, 4194.92, 208.91, 181.83, 4194.67, 208.41, 180.06, 4190.26],
        [208.41, 180.06, 4190.26, 208.91, 181.83, 4194.67, 209.63, 181.83, 4194.46],
        [209.63, 181.83, 4194.46, 208.91, 181.83, 4194.67, 210.83, 180.06, 4198.59],
        [208.91, 181.83, 4194.67, 202.03, 181.83, 4196.66, 210.83, 180.06, 4198.59],
        [210.83, 180.06, 4198.59, 202.03, 181.83, 4196.66, 202.37, 180.06, 4201.04],
        [202.03, 181.83, 4196.66, 201.31, 181.83, 4196.87, 202.37, 180.06, 4201.04]
      ]
    }],
    outline: [[207.9, 4191.19], [199.73, 4193.56], [199.97, 4194.39], [201.35, 4193.99], [202.91, 4200.1], [209.9, 4198.08]],
    doors: [
      { on: [[209.9, 4198.08], [207.9, 4191.19]], s: 3.59, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[207.9, 4191.19], [199.73, 4193.56]], s: 4.25, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn at Teufiweg 3.2 (ridge 121.7; batch 0 of 11/1749/968, 78 m²), on a slope falling 2.5 m across it. No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot and a hay door are guessed after the barns and stables of the hamlets above Frauenkirch (dark boards over a
    // rubble foot, a hay door).
    id: 'w328675103', name: 'the barn at Teufiweg 3.2',
    exclude: [{ x: 218.8, z: 4452, r: 3 }],
    floor: 110.6, storey: 2.96, base: 109.55, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 113.56, colour: C.barn },
    winUpTo: 113.56,
    parts: [
      { ring: [[222.78, 4453.61], [224.39, 4449.13], [216.87, 4446.14], [213.14, 4455.37], [220.51, 4458.03], [222.18, 4453.4]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [213.43, 120.36, 4454.67, 217.03, 121.7, 4456.77, 220.12, 121.63, 4447.58],
        [217.03, 121.7, 4456.77, 220.31, 121.7, 4447.66, 220.12, 121.63, 4447.58],
        [220.12, 121.63, 4447.58, 220.31, 121.7, 4447.66, 220.48, 121.7, 4447.19],
        [220.48, 121.7, 4447.19, 220.31, 121.7, 4447.66, 225.03, 119.63, 4448.83],
        [223.08, 119.63, 4454.25, 225.03, 119.63, 4448.83, 222.48, 119.9, 4454.04],
        [225.03, 119.63, 4448.83, 220.31, 121.7, 4447.66, 222.48, 119.9, 4454.04],
        [220.31, 121.7, 4447.66, 217.03, 121.7, 4456.77, 222.48, 119.9, 4454.04],
        [222.48, 119.9, 4454.04, 217.03, 121.7, 4456.77, 220.82, 119.9, 4458.67],
        [220.82, 119.9, 4458.67, 217.03, 121.7, 4456.77, 216.86, 121.7, 4457.25],
        [217.03, 121.7, 4456.77, 213.43, 120.36, 4454.67, 216.86, 121.7, 4457.25],
        [216.86, 121.7, 4457.25, 213.43, 120.36, 4454.67, 212.48, 120.19, 4455.67],
        [212.48, 120.19, 4455.67, 213.43, 120.36, 4454.67, 216.6, 119.86, 4445.48],
        [213.43, 120.36, 4454.67, 220.12, 121.63, 4447.58, 216.6, 119.86, 4445.48],
        [220.12, 121.63, 4447.58, 220.48, 121.7, 4447.19, 216.6, 119.86, 4445.48]
      ]
    }],
    outline: [[222.78, 4453.61], [224.39, 4449.13], [216.87, 4446.14], [213.14, 4455.37], [220.51, 4458.03], [222.18, 4453.4]],
    doors: [
      { on: [[213.14, 4455.37], [220.51, 4458.03]], s: 3.92, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[216.87, 4446.14], [213.14, 4455.37]], s: 4.98, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn at Teufiweg 3.1 with a lean-to (ridge 118.1; batches 2 and 0 of 11/1749/967, 110 m²). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a hay door
    // are guessed after the barns and stables of the hamlets above Frauenkirch (dark boards over a rubble foot, a hay
    // door).
    id: 'w328675104', name: 'the barn at Teufiweg 3.1',
    exclude: [{ x: 231.4, z: 4469.4, r: 3 }, { x: 230, z: 4475.3, r: 3 }],
    floor: 107.02, storey: 2.72, base: 105.97, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 109.74, colour: C.barn },
    winUpTo: 109.74,
    parts: [
      { ring: [[234.34, 4474.94], [237.87, 4468.72], [228.26, 4463.86], [224.94, 4469.69]], roof: 0 },
      { ring: [[225.62, 4475.65], [228.02, 4471.4], [234.3, 4474.92], [231.89, 4479.19]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [230.81, 118.14, 4472.97, 234.26, 118.14, 4466.89, 228.06, 115.34, 4463.19],
        [228.06, 115.34, 4463.19, 234.26, 118.14, 4466.89, 234.51, 118.14, 4466.46],
        [234.51, 118.14, 4466.46, 234.26, 118.14, 4466.89, 238.57, 116.45, 4468.51],
        [238.57, 116.45, 4468.51, 234.26, 118.14, 4466.89, 234.53, 116.45, 4475.62],
        [234.26, 118.14, 4466.89, 230.81, 118.14, 4472.97, 234.53, 116.45, 4475.62],
        [234.53, 116.45, 4475.62, 230.81, 118.14, 4472.97, 230.56, 118.14, 4473.4],
        [230.56, 118.14, 4473.4, 230.81, 118.14, 4472.97, 224.29, 115.36, 4469.9],
        [230.81, 118.14, 4472.97, 228.06, 115.34, 4463.19, 224.29, 115.36, 4469.9],
        [228.06, 115.34, 4463.19, 224.25, 115.34, 4469.9, 224.29, 115.36, 4469.9]
      ]
    }, {
      skin: 'slate',
      tris: [
        [228.02, 113.96, 4471.4, 225.62, 113.1, 4475.65, 228.45, 113.96, 4471.65],
        [225.62, 113.1, 4475.65, 231.89, 113.1, 4479.19, 228.45, 113.96, 4471.65],
        [228.45, 113.96, 4471.65, 231.89, 113.1, 4479.19, 233.87, 113.97, 4474.67],
        [233.87, 113.97, 4474.67, 231.89, 113.1, 4479.19, 234.3, 113.97, 4474.92]
      ]
    }],
    outline: [[234.34, 4474.94], [237.87, 4468.72], [228.26, 4463.86], [224.94, 4469.69], [228.02, 4471.41], [225.62, 4475.65], [231.89, 4479.19], [234.3, 4474.92]],
    doors: [
      { on: [[225.62, 4475.65], [231.89, 4479.19]], s: 3.6, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[237.87, 4468.72], [228.26, 4463.86]], s: 5.38, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The farmhouse at Teufiweg 1 (Einfamilienhaus in the register, two storeys, before 1919) with an annex (ridge 104.4;
    // batch 1 of 11/1749/967, 140 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): a whitewashed ground floor under dark logs, green shutters and a carved balcony are guessed after the
    // Walser farmhouses of the hamlets above Frauenkirch (dark weathered logs over a whitewashed stone ground floor, small
    // windows with shutters, a carved balcony to the valley).
    id: 'w328675101', name: 'the farmhouse at Teufiweg 1',
    exclude: [{ x: 246.6, z: 4550.3, r: 3 }],
    floor: 95.19, storey: 2.65, base: 94.14, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 97.84, colour: C.logs },
    parts: [
      { ring: [[241.79, 4558.59], [237.19, 4553.68], [245.63, 4545.79], [244.55, 4544.38], [246.95, 4542.12], [256, 4551.78], [250.64, 4556.56], [247.51, 4553.22]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [253.46, 102.7, 4548.33, 252.74, 102.9, 4548.3, 253.09, 102.7, 4548.68],
        [250.14, 102.9, 4545.53, 252.74, 102.9, 4548.3, 250.5, 102.7, 4545.18],
        [252.74, 102.9, 4548.3, 253.46, 102.7, 4548.33, 250.5, 102.7, 4545.18],
        [247.15, 102.7, 4553.56, 250.61, 102.7, 4557.26, 247.51, 102.89, 4553.22],
        [250.61, 102.7, 4557.26, 253.36, 104.32, 4554.14, 247.51, 102.89, 4553.22],
        [247.51, 102.89, 4553.22, 253.36, 104.32, 4554.14, 247.68, 104.32, 4548.08],
        [250.14, 104.39, 4545.53, 239.18, 104.39, 4555.8, 247.68, 104.32, 4548.08],
        [247.68, 104.32, 4548.08, 239.18, 104.39, 4555.8, 247.51, 102.89, 4553.22],
        [247.85, 102.7, 4553.59, 247.51, 102.89, 4553.22, 241.77, 102.7, 4559.29],
        [247.51, 102.89, 4553.22, 239.18, 104.39, 4555.8, 241.77, 102.7, 4559.29],
        [241.77, 102.7, 4559.29, 239.18, 104.39, 4555.8, 238.82, 104.39, 4556.14],
        [238.82, 104.39, 4556.14, 239.18, 104.39, 4555.8, 236.49, 103.33, 4553.66],
        [236.49, 103.33, 4553.66, 239.18, 104.39, 4555.8, 244.96, 103.34, 4545.73],
        [239.18, 104.39, 4555.8, 250.14, 104.39, 4545.53, 244.96, 103.34, 4545.73],
        [243.87, 102.78, 4544.32, 244.96, 103.34, 4545.73, 246.97, 102.78, 4541.42],
        [244.96, 103.34, 4545.73, 250.14, 104.39, 4545.53, 246.97, 102.78, 4541.42],
        [246.97, 102.78, 4541.42, 250.14, 104.39, 4545.53, 250.5, 104.39, 4545.18],
        [253.46, 102.7, 4548.33, 250.5, 104.39, 4545.18, 252.74, 102.9, 4548.3],
        [250.5, 104.39, 4545.18, 250.14, 104.39, 4545.53, 252.74, 102.9, 4548.3],
        [250.14, 104.39, 4545.53, 247.68, 104.32, 4548.08, 252.74, 102.9, 4548.3],
        [247.68, 104.32, 4548.08, 253.36, 104.32, 4554.14, 252.74, 102.9, 4548.3],
        [252.74, 102.9, 4548.3, 253.36, 104.32, 4554.14, 253.46, 102.7, 4548.33],
        [253.46, 102.7, 4548.33, 253.36, 104.32, 4554.14, 256.71, 102.7, 4551.81],
        [256.71, 102.7, 4551.81, 253.36, 104.32, 4554.14, 253.7, 104.32, 4554.5],
        [253.36, 104.32, 4554.14, 250.61, 102.7, 4557.26, 253.7, 104.32, 4554.5]
      ]
    }],
    outline: [[241.79, 4558.59], [237.19, 4553.68], [245.63, 4545.79], [244.55, 4544.38], [246.95, 4542.12], [256, 4551.78], [250.64, 4556.56], [247.51, 4553.22]],
    balconies: [
      { on: [[247.51, 4553.22], [250.64, 4556.56]], s0: 0.5, s1: 4, floors: [97.84], depth: 1.1, rail: 'carved' },
      { on: [[237.19, 4553.68], [241.79, 4558.59]], s0: 0.5, s1: 6, floors: [97.84, 100.49], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[247.51, 4553.22], [250.64, 4556.56]], s: 2.29, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[243.52, 4552.96, 105.29]]
  },
  {
    // A barn at Teufiweg 4.1 up the slope (ridge 145.4; batch 0 of 11/1749/969, 48 m²). No photograph shows it (Mapillary
    // has no views here; no web search for an unnamed building): dark boards over a rubble foot and a hay door are guessed
    // after the barns and stables of the hamlets above Frauenkirch (dark boards over a rubble foot, a hay door).
    id: 'w328675107', name: 'the barn at Teufiweg 4.1',
    exclude: [{ x: 255.2, z: 4355.7, r: 3 }],
    floor: 136.47, storey: 2.65, base: 135.42, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 139.12, colour: C.barn },
    winUpTo: 139.12,
    parts: [
      { ring: [[255.61, 4360.6], [260.08, 4355.68], [254.75, 4350.84], [250.29, 4355.76]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [252.85, 145.43, 4358.09, 257.31, 145.43, 4353.17, 254.7, 144, 4349.79],
        [254.7, 144, 4349.79, 257.31, 145.43, 4353.17, 257.82, 145.43, 4352.61],
        [257.82, 145.43, 4352.61, 257.31, 145.43, 4353.17, 261.14, 144, 4355.63],
        [257.31, 145.43, 4353.17, 252.85, 145.43, 4358.09, 261.14, 144, 4355.63],
        [261.14, 144, 4355.63, 252.85, 145.43, 4358.09, 255.66, 144, 4361.66],
        [255.66, 144, 4361.66, 252.85, 145.43, 4358.09, 252.34, 145.43, 4358.64],
        [252.34, 145.43, 4358.64, 252.85, 145.43, 4358.09, 249.23, 144, 4355.81],
        [252.85, 145.43, 4358.09, 254.7, 144, 4349.79, 249.23, 144, 4355.81]
      ]
    }],
    outline: [[255.61, 4360.6], [260.08, 4355.68], [254.75, 4350.84], [250.29, 4355.76]],
    doors: [
      { on: [[260.08, 4355.68], [254.75, 4350.84]], s: 3.6, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A shed of the 1960s at Sertigerstrasse 11.6 (ridge 109.3; batch 1 of 11/1749/965, 84 m²). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): a concrete foot under larch boards and a wide
    // door are guessed.
    id: 'w328675097', name: 'the shed at Sertigerstrasse 11.6',
    exclude: [{ x: 260.6, z: 4729.2, r: 3 }],
    floor: 99.28, storey: 2.65, base: 98.23, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 101.93, colour: C.larch },
    winUpTo: 101.93,
    parts: [
      { ring: [[266.43, 4731.72], [262.24, 4723.02], [254.65, 4726.65], [256.5, 4731.47], [258.58, 4735.57]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [255.42, 107.32, 4726.28, 256.48, 109.21, 4731.42, 264.09, 109.06, 4726.86],
        [264.09, 109.06, 4726.86, 256.48, 109.21, 4731.42, 264.34, 109.28, 4727.39],
        [264.88, 107.44, 4732.48, 264.34, 109.28, 4727.39, 256.75, 108.98, 4731.96],
        [264.34, 109.28, 4727.39, 256.48, 109.21, 4731.42, 256.75, 108.98, 4731.96],
        [256.75, 108.98, 4731.96, 256.48, 109.21, 4731.42, 255.58, 109.2, 4731.88],
        [256.48, 109.21, 4731.42, 255.42, 107.32, 4726.28, 255.58, 109.2, 4731.88],
        [255.58, 109.2, 4731.88, 255.42, 107.32, 4726.28, 253.38, 106.92, 4726.14],
        [253.38, 106.92, 4726.14, 255.42, 107.32, 4726.28, 262.71, 106.86, 4721.68],
        [255.42, 107.32, 4726.28, 264.09, 109.06, 4726.86, 262.71, 106.86, 4721.68],
        [262.71, 106.86, 4721.68, 264.09, 109.06, 4726.86, 265.23, 109.29, 4726.93],
        [264.09, 109.06, 4726.86, 264.34, 109.28, 4727.39, 265.23, 109.29, 4726.93],
        [264.34, 109.28, 4727.39, 264.88, 107.44, 4732.48, 265.23, 109.29, 4726.93],
        [265.23, 109.29, 4726.93, 264.88, 107.44, 4732.48, 267.76, 107.07, 4732.18],
        [267.76, 107.07, 4732.18, 264.88, 107.44, 4732.48, 266.88, 107.07, 4732.61],
        [266.88, 107.07, 4732.61, 264.88, 107.44, 4732.48, 258.14, 106.82, 4736.9],
        [264.88, 107.44, 4732.48, 256.75, 108.98, 4731.96, 258.14, 106.82, 4736.9],
        [256.75, 108.98, 4731.96, 255.58, 109.2, 4731.88, 258.14, 106.82, 4736.9]
      ]
    }],
    outline: [[266.43, 4731.72], [262.24, 4723.02], [254.65, 4726.65], [256.5, 4731.47], [258.58, 4735.57]],
    doors: [
      { on: [[254.65, 4726.65], [256.5, 4731.47]], s: 2.58, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // The stable of the farm at Teufiweg 1.1 (Stall in the register) (ridge 107.6; batch 3 of 11/1749/967, 149 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot and a hay door are guessed after the barns and stables of the hamlets above Frauenkirch (dark boards over a
    // rubble foot, a hay door).
    id: 'w328675100', name: 'the stable at Teufiweg 1.1',
    exclude: [{ x: 267.1, z: 4564.9, r: 3 }],
    floor: 95.9, storey: 3.16, base: 94.85, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 99.06, colour: C.barn },
    winUpTo: 99.06,
    parts: [
      { ring: [[258.85, 4562.29], [265.47, 4573.56], [275.24, 4567.82], [268.49, 4556.34]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [264, 107.6, 4557.93, 257.49, 105.46, 4561.95, 264.51, 107.6, 4558.79],
        [264.51, 107.6, 4558.79, 257.49, 105.46, 4561.95, 271.21, 107.6, 4570.19],
        [257.49, 105.46, 4561.95, 265.11, 105.46, 4574.93, 271.21, 107.6, 4570.19],
        [265.11, 105.46, 4574.93, 271.71, 107.6, 4571.05, 271.21, 107.6, 4570.19],
        [271.71, 107.6, 4571.05, 276.6, 105.46, 4568.18, 271.21, 107.6, 4570.19],
        [271.21, 107.6, 4570.19, 276.6, 105.46, 4568.18, 264.51, 107.6, 4558.79],
        [276.6, 105.46, 4568.18, 268.83, 105.46, 4554.95, 264.51, 107.6, 4558.79],
        [264.51, 107.6, 4558.79, 268.83, 105.46, 4554.95, 264, 107.6, 4557.93]
      ]
    }],
    outline: [[258.85, 4562.29], [265.47, 4573.56], [275.24, 4567.82], [268.49, 4556.34]],
    doors: [
      { on: [[275.24, 4567.82], [268.49, 4556.34]], s: 6.66, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A big barn at Teufiweg 2.2 (ridge 126.5; batch 0 of 11/1749/965, 163 m²), on a slope falling 3 m across it. No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot and a hay door are guessed after the barns and stables of the hamlets above Frauenkirch (dark boards over a
    // rubble foot, a hay door).
    id: 'w328675098', name: 'the barn at Teufiweg 2.2',
    exclude: [{ x: 333, z: 4706.3, r: 3 }],
    floor: 114.52, storey: 2.71, base: 113.47, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 117.23, colour: C.barn },
    winUpTo: 117.23,
    parts: [
      { ring: [[340.44, 4712.75], [339.7, 4706.34], [335.77, 4706.89], [334.63, 4698.55], [325.55, 4699.49], [327.26, 4714.27]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [330.46, 126.4, 4698.93, 330.16, 126.55, 4698.95, 335.59, 124.26, 4705.54],
        [330.16, 126.55, 4698.95, 331.87, 126.55, 4713.74, 335.59, 124.26, 4705.54],
        [335.59, 124.26, 4705.54, 331.87, 126.55, 4713.74, 335.91, 124.18, 4706.87],
        [331.87, 126.55, 4713.74, 332.21, 126.38, 4713.7, 335.91, 124.18, 4706.87],
        [332.21, 126.38, 4713.7, 340.39, 123.01, 4712.32, 335.91, 124.18, 4706.87],
        [335.91, 124.18, 4706.87, 340.39, 123.01, 4712.32, 336.52, 123.92, 4706.78],
        [336.52, 123.92, 4706.78, 340.39, 123.01, 4712.32, 340.14, 122.87, 4705.77],
        [340.14, 122.87, 4705.77, 340.39, 123.01, 4712.32, 340.99, 122.87, 4713.19],
        [340.39, 123.01, 4712.32, 332.21, 126.38, 4713.7, 340.99, 122.87, 4713.19],
        [340.99, 122.87, 4713.19, 332.21, 126.38, 4713.7, 331.92, 126.55, 4714.24],
        [332.21, 126.38, 4713.7, 331.87, 126.55, 4713.74, 331.92, 126.55, 4714.24],
        [331.92, 126.55, 4714.24, 331.87, 126.55, 4713.74, 326.82, 124.65, 4714.83],
        [326.82, 124.65, 4714.83, 331.87, 126.55, 4713.74, 324.99, 124.65, 4699.05],
        [331.87, 126.55, 4713.74, 330.16, 126.55, 4698.95, 324.99, 124.65, 4699.05],
        [324.99, 124.65, 4699.05, 330.16, 126.55, 4698.95, 330.1, 126.55, 4698.46],
        [330.16, 126.55, 4698.95, 330.46, 126.4, 4698.93, 330.1, 126.55, 4698.46],
        [330.1, 126.55, 4698.46, 330.46, 126.4, 4698.93, 335.06, 123.78, 4698.01],
        [330.46, 126.4, 4698.93, 335.59, 124.26, 4705.54, 335.06, 123.78, 4698.01],
        [335.06, 123.78, 4698.01, 335.59, 124.26, 4705.54, 336.2, 124, 4706.32],
        [335.59, 124.26, 4705.54, 335.91, 124.18, 4706.87, 336.2, 124, 4706.32],
        [335.91, 124.18, 4706.87, 336.52, 123.92, 4706.78, 336.2, 124, 4706.32],
        [336.52, 123.92, 4706.78, 340.14, 122.87, 4705.77, 336.2, 124, 4706.32]
      ]
    }],
    outline: [[340.44, 4712.75], [339.7, 4706.34], [335.77, 4706.89], [334.63, 4698.55], [325.55, 4699.49], [327.26, 4714.27]],
    doors: [
      { on: [[339.7, 4706.34], [335.77, 4706.89]], s: 1.98, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[325.55, 4699.49], [327.26, 4714.27]], s: 7.44, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of the 1960s at Teufiweg 2 (Mehrfamilienhaus in the register, three storeys) under a saddle roof (ridge
    // 126.6; batch 0 of 11/1749/966, 146 m²). No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): white render under a storey of larch, brown shutters and timber balconies to the valley are
    // guessed after the holiday chalets of the 1960s and 70s round Clavadel (white render under a storey of larch,
    // shutters, timber balconies to the valley).
    id: 'w328675099', name: 'the house at Teufiweg 2',
    exclude: [{ x: 337.3, z: 4654.4, r: 3 }],
    floor: 115.2, storey: 3.1, base: 114.15, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 121.4, colour: C.larch },
    parts: [
      { ring: [[331.52, 4661.29], [345.88, 4656.89], [343.03, 4647.62], [328.68, 4652.02]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [343.53, 124.61, 4646.68, 344.5, 126.6, 4652.4, 345.22, 126.6, 4652.18],
        [345.22, 126.6, 4652.18, 344.5, 126.6, 4652.4, 346.81, 124.61, 4657.39],
        [344.5, 126.6, 4652.4, 330.15, 126.6, 4656.8, 346.81, 124.61, 4657.39],
        [346.81, 124.61, 4657.39, 330.15, 126.6, 4656.8, 331.03, 124.61, 4662.23],
        [331.03, 124.61, 4662.23, 330.15, 126.6, 4656.8, 329.43, 126.6, 4657.02],
        [329.43, 126.6, 4657.02, 330.15, 126.6, 4656.8, 327.74, 124.61, 4651.52],
        [330.15, 126.6, 4656.8, 344.5, 126.6, 4652.4, 327.74, 124.61, 4651.52],
        [344.5, 126.6, 4652.4, 343.53, 124.61, 4646.68, 327.74, 124.61, 4651.52]
      ]
    }],
    outline: [[331.52, 4661.29], [345.88, 4656.89], [343.03, 4647.62], [328.68, 4652.02]],
    balconies: [
      { on: [[328.68, 4652.02], [331.52, 4661.29]], s0: 0.5, s1: 9, floors: [118.3, 121.4], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[328.68, 4652.02], [331.52, 4661.29]], s: 4.85, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[339.43, 4653.01, 127.5]]
  },
  {
    // A house of the 1960s at Eggaliweg 1 (two storeys in the register) under a saddle roof with annexes (ridge 134.9;
    // batch 2 of 11/1749/964, 106 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): white render under a storey of larch, green shutters and a timber balcony to the valley are guessed after
    // the holiday chalets of the 1960s and 70s round Clavadel (white render under a storey of larch, shutters, timber
    // balconies to the valley).
    id: 'w328675095', name: 'the house at Eggaliweg 1',
    exclude: [{ x: 372, z: 4791.4, r: 3 }],
    floor: 127.91, storey: 2.65, base: 126.86, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 130.56, colour: C.larch },
    parts: [
      { ring: [[372.92, 4784.37], [370.59, 4785.61], [372.1, 4788.84], [363.98, 4793.22], [366.14, 4797.45], [368.57, 4796.18], [369.28, 4797.96], [371.81, 4796.81], [372.75, 4798.51], [377.33, 4795.98], [378.29, 4798.06], [380.08, 4797.1]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [380.76, 133.27, 4797.3, 376.89, 134.89, 4790.41, 377.1, 133.73, 4796.68],
        [376.89, 134.89, 4790.41, 376.45, 134.89, 4790.64, 377.1, 133.73, 4796.68],
        [377.1, 133.73, 4796.68, 376.45, 134.89, 4790.64, 371.6, 134.12, 4797.46],
        [371.6, 134.12, 4797.46, 376.45, 134.89, 4790.64, 368.31, 134.54, 4796.88],
        [376.45, 134.89, 4790.64, 365.61, 134.89, 4796.42, 368.31, 134.54, 4796.88],
        [368.31, 134.54, 4796.88, 365.61, 134.89, 4796.42, 365.93, 134.55, 4798.13],
        [365.93, 134.55, 4798.13, 365.61, 134.89, 4796.42, 365.17, 134.89, 4796.65],
        [365.17, 134.89, 4796.65, 365.61, 134.89, 4796.42, 363.31, 133.67, 4793.01],
        [363.31, 133.67, 4793.01, 365.61, 134.89, 4796.42, 371.45, 133.66, 4788.62],
        [365.61, 134.89, 4796.42, 376.45, 134.89, 4790.64, 371.45, 133.66, 4788.62],
        [376.45, 134.89, 4790.64, 376.89, 134.89, 4790.41, 371.45, 133.66, 4788.62],
        [376.89, 134.89, 4790.41, 373.12, 132.6, 4783.7, 371.45, 133.66, 4788.62],
        [371.45, 133.66, 4788.62, 373.12, 132.6, 4783.7, 369.93, 132.6, 4785.39],
        [378.06, 133.27, 4798.75, 380.76, 133.27, 4797.3, 377.1, 133.73, 4796.68],
        [372.55, 133.72, 4799.19, 377.1, 133.73, 4796.68, 371.6, 134.12, 4797.46],
        [369.01, 134.16, 4798.63, 371.6, 134.12, 4797.46, 368.31, 134.54, 4796.88]
      ]
    }],
    outline: [[372.92, 4784.37], [370.59, 4785.61], [372.1, 4788.84], [363.98, 4793.22], [366.14, 4797.45], [368.57, 4796.18], [369.28, 4797.96], [371.81, 4796.81], [372.75, 4798.51], [377.33, 4795.98], [378.29, 4798.06], [380.08, 4797.1]],
    balconies: [
      { on: [[372.1, 4788.84], [363.98, 4793.22]], s0: 0.5, s1: 8.5, floors: [130.56], depth: 1.3, rail: 'timber' },
      { on: [[363.98, 4793.22], [366.14, 4797.45]], s0: 0.5, s1: 4, floors: [130.56], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[372.75, 4798.51], [377.33, 4795.98]], s: 2.62, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[372.37, 4791.8, 135.79]]
  },
  {
    // A holiday chalet of the 1960s at Eggaliweg 3 (one storey in the register) (ridge 134.2; batch 2 of 11/1749/965, 75
    // m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): render under larch
    // gables, brown shutters are guessed after the holiday chalets of the 1960s and 70s round Clavadel (white render under
    // a storey of larch, shutters, timber balconies to the valley).
    id: 'w328675094', name: 'the chalet at Eggaliweg 3',
    exclude: [{ x: 373.2, z: 4767.5, r: 3 }],
    floor: 127.07, storey: 2.73, base: 126.02, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 132.83, colour: C.larch },
    parts: [
      { ring: [[378.62, 4770.88], [376.86, 4762.67], [367.75, 4764.62], [369.16, 4771.18], [371.02, 4770.78], [371.35, 4772.44]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [368.61, 133.09, 4772.18, 368.74, 133.12, 4772.04, 367.7, 134.17, 4767.94],
        [368.74, 133.12, 4772.04, 368.43, 134.17, 4767.78, 367.7, 134.17, 4767.94],
        [367.7, 134.17, 4767.94, 368.43, 134.17, 4767.78, 366.86, 132.7, 4764.04],
        [366.86, 132.7, 4764.04, 368.43, 134.17, 4767.78, 377.44, 132.7, 4761.77],
        [368.43, 134.17, 4767.78, 377.54, 134.17, 4765.83, 377.44, 132.7, 4761.77],
        [377.44, 132.7, 4761.77, 377.54, 134.17, 4765.83, 378.27, 134.17, 4765.67],
        [378.27, 134.17, 4765.67, 377.54, 134.17, 4765.83, 379.51, 132.7, 4771.45],
        [370.76, 132.7, 4773.33, 379.51, 132.7, 4771.45, 370.43, 133.12, 4771.68],
        [379.51, 132.7, 4771.45, 377.54, 134.17, 4765.83, 370.43, 133.12, 4771.68],
        [377.54, 134.17, 4765.83, 368.43, 134.17, 4767.78, 370.43, 133.12, 4771.68],
        [368.43, 134.17, 4767.78, 368.74, 133.12, 4772.04, 370.43, 133.12, 4771.68]
      ]
    }],
    outline: [[378.62, 4770.88], [376.86, 4762.67], [367.75, 4764.62], [369.16, 4771.18], [371.02, 4770.78], [371.35, 4772.44]],
    balconies: [
      { on: [[367.75, 4764.62], [369.16, 4771.18]], s0: 0.5, s1: 6, floors: [129.8], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[371.35, 4772.44], [378.62, 4770.88]], s: 3.72, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[371.59, 4768.03, 135.07]]
  },
  {
    // A stable (Stall in the register) at Eggaliweg 2.1 beside the house at 2 (ridge 139.6; batch 0 of 11/1749/964, 97
    // m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a
    // rubble foot and a hay door are guessed after the barns and stables of the hamlets above Frauenkirch (dark boards
    // over a rubble foot, a hay door).
    id: 'w1530580543', name: 'the stable at Eggaliweg 2.1',
    exclude: [{ x: 389.8, z: 4822.2, r: 3 }],
    floor: 128.94, storey: 2.83, base: 127.89, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 131.77, colour: C.barn },
    winUpTo: 131.77,
    parts: [
      { ring: [[393.57, 4825.42], [390.63, 4829.76], [383.82, 4825.15], [390.95, 4814.62], [396.18, 4818.17]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [390.82, 138.26, 4813.93, 393.95, 139.59, 4816.66, 394.23, 139.59, 4816.24],
        [394.23, 139.59, 4816.24, 393.95, 139.59, 4816.66, 396.44, 138.55, 4817.74],
        [396.44, 138.55, 4817.74, 393.95, 139.59, 4816.66, 396.18, 138.55, 4818.17],
        [396.18, 138.55, 4818.17, 393.95, 139.59, 4816.66, 392.15, 138.43, 4824.62],
        [393.95, 139.59, 4816.66, 386.82, 139.59, 4827.18, 392.15, 138.43, 4824.62],
        [394.01, 137.61, 4825.66, 393.57, 137.8, 4825.42, 390.76, 137.61, 4830.45],
        [393.57, 137.8, 4825.42, 392.15, 138.43, 4824.62, 390.76, 137.61, 4830.45],
        [392.15, 138.43, 4824.62, 386.82, 139.59, 4827.18, 390.76, 137.61, 4830.45],
        [390.76, 137.61, 4830.45, 386.82, 139.59, 4827.18, 386.54, 139.59, 4827.59],
        [386.54, 139.59, 4827.59, 386.82, 139.59, 4827.18, 383.13, 138.26, 4825.28],
        [386.82, 139.59, 4827.18, 393.95, 139.59, 4816.66, 383.13, 138.26, 4825.28],
        [393.95, 139.59, 4816.66, 390.82, 138.26, 4813.93, 383.13, 138.26, 4825.28]
      ]
    }],
    outline: [[393.57, 4825.42], [390.63, 4829.76], [383.82, 4825.15], [390.95, 4814.62], [396.18, 4818.17]],
    doors: [
      { on: [[390.95, 4814.62], [383.82, 4825.15]], s: 6.36, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of the 1970s at Eggaliweg 2 (two storeys in the register) under two roofs (ridge 142.9; batches 3 and 4 of
    // 11/1750/964, 78 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // white render under a storey of larch, brown shutters and a timber balcony are guessed after the holiday chalets of
    // the 1960s and 70s round Clavadel (white render under a storey of larch, shutters, timber balconies to the valley).
    // The survey's wall graph breaks under its roof: one outline set here under both batches' roofs, on its stable's wall
    // where they meet.
    id: 'w328675096', name: 'the house at Eggaliweg 2',
    exclude: [{ x: 405.5, z: 4819.6, r: 3 }, { x: 399, z: 4820, r: 3 }],
    floor: 130.62, storey: 2.93, base: 129.57, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 136.48, colour: C.larch },
    parts: [
      { ring: [[398.09, 4811.84], [405.43, 4815.95], [405.14, 4816.46], [408.22, 4818.18], [405.78, 4822.53], [402.71, 4820.81], [398.57, 4828.21], [393.57, 4825.42], [396.18, 4818.17], [395, 4817.37]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [407.51, 142.91, 4820.46, 407.08, 142.91, 4820.22, 405.97, 141.83, 4823.21],
        [402.47, 141.83, 4821.25, 405.97, 141.83, 4823.21, 402.71, 142, 4820.81],
        [402.71, 142, 4820.81, 405.97, 141.83, 4823.21, 402.73, 142.01, 4820.77],
        [405.97, 141.83, 4823.21, 407.08, 142.91, 4820.22, 402.73, 142.01, 4820.77],
        [407.08, 142.91, 4820.22, 402.12, 142.91, 4817.44, 402.73, 142.01, 4820.77],
        [402.73, 142.01, 4820.77, 402.12, 142.91, 4817.44, 401.99, 142.82, 4817.66],
        [401.99, 142.82, 4817.66, 402.12, 142.91, 4817.44, 401.91, 142.91, 4817.32],
        [401.91, 142.91, 4817.32, 402.12, 142.91, 4817.44, 402.23, 142.82, 4817.24],
        [402.23, 142.82, 4817.24, 402.12, 142.91, 4817.44, 405.13, 142.02, 4816.46],
        [402.12, 142.91, 4817.44, 407.08, 142.91, 4820.22, 405.13, 142.02, 4816.46],
        [405.13, 142.02, 4816.46, 407.08, 142.91, 4820.22, 405.15, 142.01, 4816.45],
        [405.39, 141.83, 4816.03, 405.15, 142.01, 4816.45, 408.9, 141.83, 4817.99],
        [405.15, 142.01, 4816.45, 407.08, 142.91, 4820.22, 408.9, 141.83, 4817.99],
        [407.08, 142.91, 4820.22, 407.51, 142.91, 4820.46, 408.9, 141.83, 4817.99],
        [405.13, 142.02, 4816.46, 408.21, 142.02, 4818.18, 405.15, 142.01, 4816.46],
        [402.23, 141.35, 4817.24, 403.1, 141.53, 4814.65, 401.99, 141.35, 4817.66],
        [403.1, 141.53, 4814.65, 396.24, 141.53, 4826.91, 401.99, 141.35, 4817.66],
        [401.99, 141.35, 4817.66, 396.24, 141.53, 4826.91, 402.73, 140.54, 4820.77],
        [402.73, 140.54, 4820.77, 396.24, 141.53, 4826.91, 402.75, 140.53, 4820.83],
        [403.15, 140.35, 4821.06, 402.75, 140.53, 4820.83, 398.76, 140.35, 4828.89],
        [402.75, 140.53, 4820.83, 396.24, 141.53, 4826.91, 398.76, 140.35, 4828.89],
        [398.76, 140.35, 4828.89, 396.24, 141.53, 4826.91, 396, 141.53, 4827.35],
        [391.89, 140.09, 4825.05, 396, 141.53, 4827.35, 392.15, 140.09, 4824.62],
        [396, 141.53, 4827.35, 396.24, 141.53, 4826.91, 392.15, 140.09, 4824.62],
        [392.15, 140.09, 4824.62, 396.24, 141.53, 4826.91, 396.18, 140.21, 4818.17],
        [396.24, 141.53, 4826.91, 403.1, 141.53, 4814.65, 396.18, 140.21, 4818.17],
        [394.58, 139.61, 4817.09, 394.78, 139.69, 4817.22, 397.9, 139.62, 4811.16],
        [394.78, 139.69, 4817.22, 395, 139.77, 4817.37, 397.9, 139.62, 4811.16],
        [395, 139.77, 4817.37, 396.18, 140.21, 4818.17, 397.9, 139.62, 4811.16],
        [396.18, 140.21, 4818.17, 403.1, 141.53, 4814.65, 397.9, 139.62, 4811.16],
        [397.9, 139.62, 4811.16, 403.1, 141.53, 4814.65, 403.35, 141.53, 4814.22],
        [405.58, 140.35, 4816.71, 406.11, 140.35, 4815.76, 405.14, 140.54, 4816.46],
        [406.11, 140.35, 4815.76, 403.35, 141.53, 4814.22, 405.13, 140.55, 4816.46],
        [403.35, 141.53, 4814.22, 403.1, 141.53, 4814.65, 405.13, 140.55, 4816.46],
        [403.1, 141.53, 4814.65, 402.23, 141.35, 4817.24, 405.13, 140.55, 4816.46],
        [402.73, 140.54, 4820.77, 398.57, 140.54, 4828.21, 402.71, 140.53, 4820.81]
      ]
    }],
    outline: [[398.09, 4811.84], [405.43, 4815.95], [405.14, 4816.46], [408.22, 4818.18], [405.78, 4822.53], [402.71, 4820.81], [398.57, 4828.21], [393.57, 4825.42], [396.18, 4818.17], [395, 4817.37]],
    balconies: [
      { on: [[393.57, 4825.42], [398.57, 4828.21]], s0: 0.5, s1: 5, floors: [133.55, 136.48], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[408.22, 4818.18], [405.14, 4816.46]], s: 1.76, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[405.99, 4818.58, 143.81]]
  },
  {
    // A shed of 2006–10 at Egga-Bodenstrasse 9.1 (ridge 201.7; batch 0 of 11/1750/969, 27 m²). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): a concrete foot under larch boards and a wide
    // door are guessed.
    id: 'w328675114', name: 'the shed at Egga-Bodenstrasse 9.1',
    exclude: [{ x: 416.5, z: 4352, r: 3 }],
    floor: 192.2, storey: 2.73, base: 191.15, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 194.93, colour: C.larch },
    winUpTo: 194.93,
    parts: [
      { ring: [[415.6, 4355.64], [419.85, 4353.61], [417.35, 4348.35], [413.09, 4350.37]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [413.36, 201.71, 4353.26, 414.26, 201.71, 4352.83, 411.76, 200.44, 4349.9],
        [414.26, 201.71, 4352.83, 418.52, 201.71, 4350.8, 411.76, 200.44, 4349.9],
        [411.76, 200.44, 4349.9, 418.52, 201.71, 4350.8, 417.82, 200.44, 4347.01],
        [417.82, 200.44, 4347.01, 418.52, 201.71, 4350.8, 419.42, 201.71, 4350.37],
        [419.42, 201.71, 4350.37, 418.52, 201.71, 4350.8, 421.19, 200.44, 4354.08],
        [418.52, 201.71, 4350.8, 414.26, 201.71, 4352.83, 421.19, 200.44, 4354.08],
        [421.19, 200.44, 4354.08, 414.26, 201.71, 4352.83, 415.13, 200.44, 4356.97],
        [414.26, 201.71, 4352.83, 413.36, 201.71, 4353.26, 415.13, 200.44, 4356.97]
      ]
    }],
    outline: [[415.6, 4355.64], [419.85, 4353.61], [417.35, 4348.35], [413.09, 4350.37]],
    doors: [
      { on: [[413.09, 4350.37], [415.6, 4355.64]], s: 2.92, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // A small barn at Teufiweg 2.3 (ridge 146.2; batch 0 of 11/1750/965, 38 m²). No photograph shows it (Mapillary has no
    // views here; no web search for an unnamed building): dark boards over a rubble foot and a hay door are guessed after
    // the barns and stables of the hamlets above Frauenkirch (dark boards over a rubble foot, a hay door).
    id: 'w328675093', name: 'the barn at Teufiweg 2.3',
    exclude: [{ x: 416.5, z: 4751.2, r: 3 }],
    floor: 136.81, storey: 2.67, base: 135.76, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 139.48, colour: C.barn },
    winUpTo: 139.48,
    parts: [
      { ring: [[419.38, 4748.02], [413.72, 4747.89], [413.57, 4754.54], [419.23, 4754.67]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [413.64, 146.17, 4751.17, 419.31, 146.17, 4751.3, 420.15, 145.29, 4747.29],
        [420.15, 145.29, 4747.29, 419.31, 146.17, 4751.3, 420.06, 146.17, 4751.32],
        [420.06, 146.17, 4751.32, 419.31, 146.17, 4751.3, 419.97, 144.97, 4755.43],
        [419.31, 146.17, 4751.3, 413.64, 146.17, 4751.17, 419.97, 144.97, 4755.43],
        [419.97, 144.97, 4755.43, 413.64, 146.17, 4751.17, 412.8, 144.97, 4755.27],
        [412.8, 144.97, 4755.27, 413.64, 146.17, 4751.17, 412.89, 146.17, 4751.15],
        [412.89, 146.17, 4751.15, 413.64, 146.17, 4751.17, 412.98, 145.29, 4747.12],
        [413.64, 146.17, 4751.17, 420.15, 145.29, 4747.29, 412.98, 145.29, 4747.12]
      ]
    }],
    outline: [[419.38, 4748.02], [413.72, 4747.89], [413.57, 4754.54], [419.23, 4754.67]],
    doors: [
      { on: [[413.57, 4754.54], [419.23, 4754.67]], s: 2.83, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[413.72, 4747.89], [413.57, 4754.54]], s: 3.33, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of the 1960s at Eggaliweg 5 (two storeys in the register) under a saddle roof (ridge 152.1; batch 5 of
    // 11/1750/964, 67 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // pale pink render under a storey of larch, green shutters and a timber balcony are guessed after the holiday chalets
    // of the 1960s and 70s round Clavadel (white render under a storey of larch, shutters, timber balconies to the
    // valley).
    id: 'w328675092', name: 'the house at Eggaliweg 5',
    exclude: [{ x: 436.1, z: 4793.7, r: 3 }],
    floor: 143.19, storey: 3.3, base: 142.14, colour: C.palePink, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 146.49, colour: C.larch },
    parts: [
      { ring: [[434.91, 4799.7], [441.03, 4797.33], [437.31, 4787.74], [431.2, 4790.11]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [437.88, 150.21, 4786.44, 439.38, 152.08, 4793.09, 440.32, 152.08, 4792.73],
        [440.32, 152.08, 4792.73, 439.38, 152.08, 4793.09, 442.32, 150.45, 4797.9],
        [439.38, 152.08, 4793.09, 433.27, 152.08, 4795.46, 442.32, 150.45, 4797.9],
        [442.32, 150.45, 4797.9, 433.27, 152.08, 4795.46, 434.34, 150.45, 4800.99],
        [434.34, 150.45, 4800.99, 433.27, 152.08, 4795.46, 432.34, 152.08, 4795.83],
        [432.34, 152.08, 4795.83, 433.27, 152.08, 4795.46, 429.9, 150.21, 4789.54],
        [433.27, 152.08, 4795.46, 439.38, 152.08, 4793.09, 429.9, 150.21, 4789.54],
        [439.38, 152.08, 4793.09, 437.88, 150.21, 4786.44, 429.9, 150.21, 4789.54]
      ]
    }],
    outline: [[434.91, 4799.7], [441.03, 4797.33], [437.31, 4787.74], [431.2, 4790.11]],
    balconies: [
      { on: [[431.2, 4790.11], [434.91, 4799.7]], s0: 0.5, s1: 9.75, floors: [146.49], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[434.91, 4799.7], [441.03, 4797.33]], s: 3.28, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[437.2, 4792.98, 152.98]]
  },
  {
    // The old farmhouse at Egga-Bodenstrasse 10 at Boden (three storeys in the register) with its barn under one roof and
    // a porch (ridge 209.7; batches 4 and 3 of 11/1750/968, 181 m²). No photograph shows it (Mapillary has no views here;
    // no web search for an unnamed building): a whitewashed ground floor under dark logs, green shutters and a carved
    // balcony are guessed after the Walser farmhouses of the hamlets above Frauenkirch (dark weathered logs over a
    // whitewashed stone ground floor, small windows with shutters, a carved balcony to the valley).
    id: 'w1530580539', name: 'the farmhouse at Egga-Bodenstrasse 10',
    exclude: [{ x: 452.3, z: 4433.7, r: 3 }, { x: 448.9, z: 4440.6, r: 3 }],
    floor: 196.87, storey: 3.01, base: 195.82, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 199.88, colour: C.logs },
    parts: [
      { ring: [[448.73, 4432.39], [455.43, 4430.68], [455.65, 4433.71], [448.86, 4434.2]], roof: 0 },
      { ring: [[455.65, 4433.71], [456.43, 4444.63], [451.24, 4445.03], [451.4, 4447.12], [447.74, 4447.39], [447.52, 4444.9], [441.92, 4445.3], [441.16, 4434.75]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [447.7, 207.68, 4428.48, 448.11, 207.68, 4434.25, 448.53, 207.81, 4432.44],
        [448.11, 207.68, 4434.25, 448.86, 207.86, 4434.2, 448.53, 207.81, 4432.44],
        [448.53, 207.81, 4432.44, 448.86, 207.86, 4434.2, 448.73, 207.86, 4432.39],
        [448.86, 207.86, 4434.2, 449.51, 208.02, 4434.15, 448.73, 207.86, 4432.39],
        [448.73, 207.86, 4432.39, 449.51, 208.02, 4434.15, 454.9, 209.37, 4430.82],
        [456.03, 209.5, 4439, 456.78, 209.68, 4438.95, 455.88, 209.5, 4436.99],
        [456.78, 209.68, 4438.95, 456.17, 209.68, 4430.5, 455.88, 209.5, 4436.99],
        [456.17, 209.68, 4430.5, 455.43, 209.5, 4430.68, 455.88, 209.5, 4436.99],
        [455.43, 209.5, 4430.68, 454.9, 209.37, 4430.82, 455.88, 209.5, 4436.99],
        [454.9, 209.37, 4430.82, 449.51, 208.02, 4434.15, 455.88, 209.5, 4436.99],
        [447.71, 207.68, 4428.48, 447.7, 207.68, 4428.48, 448.53, 207.81, 4432.44]
      ]
    }, {
      skin: 'slate',
      tris: [
        [456.03, 208.69, 4439, 441.54, 208.69, 4440.04, 446.84, 206.82, 4445.7],
        [446.84, 206.82, 4445.7, 441.54, 208.69, 4440.04, 441.23, 206.82, 4446.1],
        [441.23, 206.82, 4446.1, 441.54, 208.69, 4440.04, 440.79, 208.69, 4440.1],
        [440.79, 208.69, 4440.1, 441.54, 208.69, 4440.04, 440.36, 205.97, 4434.06],
        [448.81, 205.97, 4433.45, 440.36, 205.97, 4434.06, 448.84, 206.15, 4433.85],
        [440.36, 205.97, 4434.06, 441.54, 208.69, 4440.04, 448.84, 206.15, 4433.85],
        [448.84, 206.15, 4433.85, 441.54, 208.69, 4440.04, 449.51, 206.31, 4434.15],
        [441.54, 208.69, 4440.04, 456.03, 208.69, 4439, 449.51, 206.31, 4434.15],
        [449.51, 206.31, 4434.15, 456.03, 208.69, 4439, 455.88, 207.79, 4436.99],
        [455.6, 205.97, 4432.96, 455.65, 206.31, 4433.71, 456.34, 205.97, 4432.91],
        [455.65, 206.31, 4433.71, 455.88, 207.79, 4436.99, 456.34, 205.97, 4432.91],
        [456.34, 205.97, 4432.91, 455.88, 207.79, 4436.99, 456.78, 208.69, 4438.95],
        [455.88, 207.79, 4436.99, 456.03, 208.69, 4439, 456.78, 208.69, 4438.95],
        [456.78, 208.69, 4438.95, 456.03, 208.69, 4439, 457.23, 206.71, 4445.32],
        [457.23, 206.71, 4445.32, 456.03, 208.69, 4439, 452.04, 206.7, 4445.72],
        [456.03, 208.69, 4439, 446.84, 206.82, 4445.7, 452.04, 206.7, 4445.72],
        [446.84, 206.82, 4445.7, 447.06, 206.04, 4448.19, 452.04, 206.7, 4445.72],
        [452.04, 206.7, 4445.72, 447.06, 206.04, 4448.19, 452.19, 206.05, 4447.8],
        [447.06, 206.04, 4448.19, 452.21, 206.04, 4447.82, 452.19, 206.05, 4447.8]
      ]
    }],
    steps: [
      [455.65, 208.02, 4433.71, 455.43, 209.5, 4430.68, 455.88, 209.5, 4436.99]
    ],
    outline: [[441.16, 4434.75], [441.92, 4445.3], [447.52, 4444.9], [447.74, 4447.39], [451.4, 4447.12], [451.24, 4445.03], [456.43, 4444.63], [455.43, 4430.68], [448.73, 4432.39], [448.86, 4434.2]],
    balconies: [
      { on: [[441.16, 4434.75], [441.92, 4445.3]], s0: 0.5, s1: 10, floors: [199.88, 202.89], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[441.16, 4434.75], [441.92, 4445.3]], s: 5.29, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[446.45, 4440.6, 209.59]]
  },
  {
    // The new farm at Egga-Bodenstrasse 10a (Wohnhaus mit Stall in the register, 1996–2000, two storeys), house and stable
    // under one big saddle roof (ridge 212.3; batch 2 of 11/1750/968, 209 m²). No photograph shows it (Mapillary has no
    // views here; no web search for an unnamed building): white render under larch boards, dark frames and a timber
    // balcony to the valley are guessed.
    id: 'w328675111', name: 'the farmhouse at Egga-Bodenstrasse 10a',
    exclude: [{ x: 454.6, z: 4423.9, r: 3 }],
    floor: 198.28, storey: 2.82, base: 197.23, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 201.1, colour: C.freshLarch },
    parts: [
      { ring: [[448.53, 4432.44], [445.66, 4418.62], [460, 4415.37], [463.39, 4428.66]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [455.05, 212.34, 4430.78, 451.61, 212.34, 4417.27, 444.48, 210.07, 4417.86],
        [444.48, 210.07, 4417.86, 451.61, 212.34, 4417.27, 451.36, 212.34, 4416.3],
        [451.36, 212.34, 4416.3, 451.61, 212.34, 4417.27, 460.73, 209.62, 4414.18],
        [451.61, 212.34, 4417.27, 455.05, 212.34, 4430.78, 460.73, 209.62, 4414.18],
        [460.73, 209.62, 4414.18, 455.05, 212.34, 4430.78, 464.6, 209.62, 4429.38],
        [464.6, 209.62, 4429.38, 455.05, 212.34, 4430.78, 455.29, 212.34, 4431.75],
        [455.29, 212.34, 4431.75, 455.05, 212.34, 4430.78, 447.76, 209.84, 4433.67],
        [455.05, 212.34, 4430.78, 444.48, 210.07, 4417.86, 447.76, 209.84, 4433.67]
      ]
    }],
    outline: [[448.53, 4432.44], [445.66, 4418.62], [460, 4415.37], [463.39, 4428.66]],
    balconies: [
      { on: [[445.66, 4418.62], [448.53, 4432.44]], s0: 0.5, s1: 13.5, floors: [201.1, 203.92, 206.74], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[445.66, 4418.62], [448.53, 4432.44]], s: 7.06, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[451.86, 4421.93, 213.24]]
  },
  {
    // A house of the 1960s at Eggaliweg 4 (Einfamilienhaus in the register, two storeys) under a saddle roof with an annex
    // (ridge 161.4; batch 1 of 11/1750/964, 100 m²), on a slope falling 4.4 m across it. No photograph shows it (Mapillary
    // has no views here; no web search for an unnamed building): white render under a storey of larch, brown shutters and
    // a timber balcony to the valley are guessed after the holiday chalets of the 1960s and 70s round Clavadel (white
    // render under a storey of larch, shutters, timber balconies to the valley).
    id: 'w328675090', name: 'the house at Eggaliweg 4',
    exclude: [{ x: 465.7, z: 4824.7, r: 3 }],
    floor: 150.78, storey: 2.65, base: 149.73, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 156.08, colour: C.larch },
    parts: [
      { ring: [[472.96, 4829.35], [465.54, 4817.88], [458.54, 4822.41], [464.16, 4831.1], [467.79, 4828.76], [469.59, 4831.53]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [463.86, 159.85, 4832.49, 462.11, 161.42, 4827.94, 461.27, 161.42, 4828.48],
        [461.27, 161.42, 4828.48, 462.11, 161.42, 4827.94, 457.15, 158.98, 4822.11],
        [457.15, 158.98, 4822.11, 462.11, 161.42, 4827.94, 465.84, 158.98, 4816.5],
        [462.11, 161.42, 4827.94, 469.12, 161.42, 4823.41, 465.84, 158.98, 4816.5],
        [465.84, 158.98, 4816.5, 469.12, 161.42, 4823.41, 469.96, 161.42, 4822.87],
        [469.96, 161.42, 4822.87, 469.12, 161.42, 4823.41, 474.34, 158.76, 4829.64],
        [469.29, 158.76, 4832.91, 474.34, 158.76, 4829.64, 467.49, 159.85, 4830.14],
        [474.34, 158.76, 4829.64, 469.12, 161.42, 4823.41, 467.49, 159.85, 4830.14],
        [469.12, 161.42, 4823.41, 462.11, 161.42, 4827.94, 467.49, 159.85, 4830.14],
        [462.11, 161.42, 4827.94, 463.86, 159.85, 4832.49, 467.49, 159.85, 4830.14]
      ]
    }],
    outline: [[472.96, 4829.35], [465.54, 4817.88], [458.54, 4822.41], [464.16, 4831.1], [467.79, 4828.76], [469.59, 4831.53]],
    balconies: [
      { on: [[465.54, 4817.88], [458.54, 4822.41]], s0: 0.5, s1: 7.75, floors: [153.43, 156.08], depth: 1.3, rail: 'timber' },
      { on: [[458.54, 4822.41], [464.16, 4831.1]], s0: 0.5, s1: 9.75, floors: [153.43, 156.08], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[465.54, 4817.88], [458.54, 4822.41]], s: 4.17, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[464.8, 4827.27, 162.32]]
  },
  {
    // An old farmhouse at Wytiweg 3 at Wyti (two storeys in the register) under a saddle roof (ridge 154.6; batch 0 of
    // 11/1750/964, 76 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a
    // whitewashed ground floor under dark logs, brown shutters and a carved balcony are guessed after the Walser
    // farmhouses of the hamlets above Frauenkirch (dark weathered logs over a whitewashed stone ground floor, small
    // windows with shutters, a carved balcony to the valley).
    id: 'w328504801', name: 'the farmhouse at Wytiweg 3',
    exclude: [{ x: 480.1, z: 4887.6, r: 3 }],
    floor: 146.68, storey: 3.1, base: 145.63, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 149.78, colour: C.logs },
    parts: [
      { ring: [[484.8, 4883.63], [476.03, 4883.03], [475.44, 4891.71], [484.22, 4892.3]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [485.5, 154.63, 4888.21, 484.5, 154.63, 4888.14, 485.15, 153.01, 4893.36],
        [484.5, 154.63, 4888.14, 475.73, 154.63, 4887.55, 485.15, 153.01, 4893.36],
        [485.15, 153.01, 4893.36, 475.73, 154.63, 4887.55, 474.38, 153.01, 4892.64],
        [474.38, 153.01, 4892.64, 475.73, 154.63, 4887.55, 474.73, 154.63, 4887.48],
        [474.73, 154.63, 4887.48, 475.73, 154.63, 4887.55, 475.1, 152.94, 4881.97],
        [475.1, 152.94, 4881.97, 475.73, 154.63, 4887.55, 485.87, 152.94, 4882.7],
        [475.73, 154.63, 4887.55, 484.5, 154.63, 4888.14, 485.87, 152.94, 4882.7],
        [484.5, 154.63, 4888.14, 485.5, 154.63, 4888.21, 485.87, 152.94, 4882.7]
      ]
    }],
    outline: [[484.8, 4883.63], [476.03, 4883.03], [475.44, 4891.71], [484.22, 4892.3]],
    balconies: [
      { on: [[484.8, 4883.63], [476.03, 4883.03]], s0: 0.5, s1: 8.25, floors: [149.78], depth: 1.1, rail: 'carved' },
      { on: [[476.03, 4883.03], [475.44, 4891.71]], s0: 0.5, s1: 8, floors: [149.78], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[475.44, 4891.71], [484.22, 4892.3]], s: 4.4, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[481.79, 4887.06, 155.53]]
  },
  {
    // A tall flat-roofed hall of 1996–2000 at Eggamederweg 6 on the Eggameder (ridge 541.9; batch 1 of 11/1751/979, 280
    // m²), on a slope falling 4 m across it; the register gives it no use: the hall the Jatz Quattro's
    // chairs are kept in, white sheet over grey concrete with dark red doors and eaves, after photographs of the station
    // beside it (js/lift-stations.js).
    id: 'w724269442', name: 'the Jatz Quattro\'s garage hall (Eggamederweg 6)',
    exclude: [{ x: 534.1, z: 3246.4, r: 3 }],
    floor: 528.4, storey: 3.11, base: 527.35, colour: C.concrete, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    timber: { from: 534, colour: C.white },
    winUpTo: 531.51,
    parts: [
      { ring: [[523.35, 3240.26], [544.14, 3239.23], [544.81, 3252.68], [524.02, 3253.71]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [544.14, 541.91, 3239.23, 523.35, 541.91, 3240.26, 544.81, 541.2, 3252.68],
        [544.81, 541.2, 3252.68, 523.35, 541.91, 3240.26, 524.02, 541.2, 3253.71]
      ]
    }],
    outline: [[523.35, 3240.26], [544.14, 3239.23], [544.81, 3252.68], [524.02, 3253.71]],
    cornice: { out: 0.3, thick: 0.35, colour: [0.3, 0.075, 0.06] },
    doors: [
      { on: [[544.81, 3252.68], [544.14, 3239.23]], s: 6.73, w: 4, colour: C.oxblood, garage: true }
    ]
  },
  {
    // A barn at Stadleralpaweg 2.1 (ridge 232.4; batch 0 of 11/1751/967, 43 m²). No photograph shows it (Mapillary has no
    // views here; no web search for an unnamed building): dark boards over a rubble foot and a hay door are guessed after
    // the barns and stables of the hamlets above Frauenkirch (dark boards over a rubble foot, a hay door).
    id: 'w328675110', name: 'the barn at Stadleralpaweg 2.1',
    exclude: [{ x: 558.6, z: 4563.1, r: 3 }],
    floor: 223.21, storey: 2.65, base: 222.16, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 225.86, colour: C.barn },
    winUpTo: 225.86,
    parts: [
      { ring: [[557.28, 4567.65], [562.88, 4564.91], [559.83, 4558.67], [554.23, 4561.41]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [561.98, 232.41, 4561.35, 561.3, 232.41, 4561.68, 563.89, 230.84, 4565.26],
        [561.3, 232.41, 4561.68, 555.7, 232.41, 4564.42, 563.89, 230.84, 4565.26],
        [563.89, 230.84, 4565.26, 555.7, 232.41, 4564.42, 556.93, 230.84, 4568.65],
        [556.93, 230.84, 4568.65, 555.7, 232.41, 4564.42, 555.02, 232.41, 4564.74],
        [555.02, 232.41, 4564.74, 555.7, 232.41, 4564.42, 553.22, 230.93, 4561.06],
        [553.22, 230.93, 4561.06, 555.7, 232.41, 4564.42, 560.18, 230.93, 4557.66],
        [555.7, 232.41, 4564.42, 561.3, 232.41, 4561.68, 560.18, 230.93, 4557.66],
        [561.3, 232.41, 4561.68, 561.98, 232.41, 4561.35, 560.18, 230.93, 4557.66]
      ]
    }],
    outline: [[557.28, 4567.65], [562.88, 4564.91], [559.83, 4558.67], [554.23, 4561.41]],
    doors: [
      { on: [[562.88, 4564.91], [559.83, 4558.67]], s: 3.47, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An alp hut at Eggamederweg 10 on the Eggameder (one storey in the register) (ridge 484.3; batch 0 of 11/1751/975, 59
    // m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): grey weathered
    // logs over a rubble ground floor are guessed after the alp huts of the Davos side valleys (grey weathered logs over a
    // rubble ground floor, small windows, grey slabs).
    id: 'w328676597', name: 'the alp hut at Eggamederweg 10',
    exclude: [{ x: 626, z: 3607.1, r: 3 }],
    floor: 477.12, storey: 2.79, base: 476.07, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 479.91, colour: C.greyLogs },
    winUpTo: 479.91,
    parts: [
      { ring: [[631.24, 3608.73], [628.4, 3602.18], [620.76, 3605.5], [623.61, 3612.05]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [627.37, 484.3, 3610.42, 624.52, 484.3, 3603.86, 623.48, 483.27, 3612.38],
        [623.48, 483.27, 3612.38, 624.52, 484.3, 3603.86, 620.43, 483.27, 3605.37],
        [620.43, 483.27, 3605.37, 624.52, 484.3, 3603.86, 624.43, 484.3, 3603.63],
        [624.43, 484.3, 3603.63, 624.52, 484.3, 3603.86, 628.53, 482.98, 3601.85],
        [628.53, 482.98, 3601.85, 624.52, 484.3, 3603.86, 631.57, 482.98, 3608.86],
        [624.52, 484.3, 3603.86, 627.37, 484.3, 3610.42, 631.57, 482.98, 3608.86],
        [631.57, 482.98, 3608.86, 627.37, 484.3, 3610.42, 627.47, 484.3, 3610.64],
        [627.37, 484.3, 3610.42, 623.48, 483.27, 3612.38, 627.47, 484.3, 3610.64]
      ]
    }],
    outline: [[631.24, 3608.73], [628.4, 3602.18], [620.76, 3605.5], [623.61, 3612.05]],
    doors: [
      { on: [[628.4, 3602.18], [620.76, 3605.5]], s: 4.17, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[624.67, 3606.44, 485.2]]
  },
  {
    // The alp's stable of 1919–45 at Eggamederweg 7.1 (ridge 590.6; batch 1 of 11/1751/980, 162 m²). No photograph shows
    // it (Mapillary has no views here; no web search for an unnamed building): grey boards over a rubble foot and a hay
    // door are guessed after the alps' stables (grey weathered boards over a rubble foot, a hay door).
    id: 'w959828093', name: 'the stable at Eggamederweg 7.1',
    exclude: [{ x: 665.7, z: 3133.1, r: 3 }],
    floor: 582.07, storey: 3.3, base: 581.02, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 585.37, colour: C.greyLogs },
    winUpTo: 585.37,
    parts: [
      { ring: [[664.21, 3142], [674.39, 3135.49], [667.18, 3124.23], [657, 3130.75]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [659.85, 590.57, 3136.6, 660.48, 590.57, 3136.19, 655.97, 585.91, 3130.52],
        [655.97, 585.91, 3130.52, 660.48, 590.57, 3136.19, 667.41, 585.91, 3123.2],
        [660.48, 590.57, 3136.19, 670.67, 590.57, 3129.67, 667.41, 585.91, 3123.2],
        [667.41, 585.91, 3123.2, 670.67, 590.57, 3129.67, 671.3, 590.57, 3129.27],
        [671.3, 590.57, 3129.27, 670.67, 590.57, 3129.67, 675.42, 585.85, 3135.71],
        [675.42, 585.85, 3135.71, 670.67, 590.57, 3129.67, 663.98, 585.85, 3143.04],
        [670.67, 590.57, 3129.67, 660.48, 590.57, 3136.19, 663.98, 585.85, 3143.04],
        [660.48, 590.57, 3136.19, 659.85, 590.57, 3136.6, 663.98, 585.85, 3143.04]
      ]
    }],
    outline: [[664.21, 3142], [674.39, 3135.49], [667.18, 3124.23], [657, 3130.75]],
    doors: [
      { on: [[664.21, 3142], [674.39, 3135.49]], s: 6.04, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[674.39, 3135.49], [667.18, 3124.23]], s: 6.69, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The alp hut of 1919–45 at Eggamederweg 7 (one storey in the register) (ridge 588.5; batch 0 of 11/1751/980, 47 m²).
    // No photograph shows it (Mapillary has no views here; no web search for an unnamed building): grey weathered logs
    // over a rubble ground floor are guessed after the alp huts of the Davos side valleys (grey weathered logs over a
    // rubble ground floor, small windows, grey slabs).
    id: 'w959828092', name: 'the alp hut at Eggamederweg 7',
    exclude: [{ x: 671.3, z: 3154.1, r: 3 }],
    floor: 579.76, storey: 3.3, base: 578.71, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 583.06, colour: C.greyLogs },
    winUpTo: 583.06,
    parts: [
      { ring: [[672.14, 3149.38], [666.71, 3152.41], [670.36, 3158.95], [675.79, 3155.92]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [668.92, 588.53, 3150.32, 669.29, 588.53, 3150.97, 672.43, 586.5, 3148.36],
        [672.43, 586.5, 3148.36, 669.29, 588.53, 3150.97, 676.81, 586.5, 3156.21],
        [669.29, 588.53, 3150.97, 672.94, 588.53, 3157.51, 676.81, 586.5, 3156.21],
        [676.81, 586.5, 3156.21, 672.94, 588.53, 3157.51, 673.3, 588.53, 3158.17],
        [673.3, 588.53, 3158.17, 672.94, 588.53, 3157.51, 670.07, 586.5, 3159.97],
        [672.94, 588.53, 3157.51, 669.29, 588.53, 3150.97, 670.07, 586.5, 3159.97],
        [670.07, 586.5, 3159.97, 669.29, 588.53, 3150.97, 665.69, 586.5, 3152.12],
        [669.29, 588.53, 3150.97, 668.92, 588.53, 3150.32, 665.69, 586.5, 3152.12]
      ]
    }],
    outline: [[672.14, 3149.38], [666.71, 3152.41], [670.36, 3158.95], [675.79, 3155.92]],
    doors: [
      { on: [[675.79, 3155.92], [672.14, 3149.38]], s: 3.74, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[669.67, 3153.51, 589.43]]
  },
  {
    // A barn at Stadleralpaweg 4.1 on the way up to the Stadleralpa (ridge 304.9; batch 0 of 11/1752/966, 42 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): grey boards over a rubble
    // foot and a hay door are guessed after the alps' stables (grey weathered boards over a rubble foot, a hay door).
    id: 'w328675108', name: 'the barn at Stadleralpaweg 4.1',
    exclude: [{ x: 756.8, z: 4593.5, r: 3 }],
    floor: 296.07, storey: 2.65, base: 295.02, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 298.72, colour: C.greyLogs },
    winUpTo: 298.72,
    parts: [
      { ring: [[760.01, 4596.75], [760.09, 4590.34], [753.6, 4590.27], [753.52, 4596.68]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [756.83, 304.85, 4589.56, 756.82, 304.85, 4590.31, 760.84, 304.01, 4589.6],
        [756.82, 304.85, 4590.31, 756.75, 304.84, 4596.71, 760.84, 304.01, 4589.6],
        [760.84, 304.01, 4589.6, 756.75, 304.84, 4596.71, 760.76, 304.01, 4597.51],
        [760.76, 304.01, 4597.51, 756.75, 304.84, 4596.71, 756.74, 304.84, 4597.46],
        [756.74, 304.84, 4597.46, 756.75, 304.84, 4596.71, 752.77, 304.01, 4597.42],
        [752.77, 304.01, 4597.42, 756.75, 304.84, 4596.71, 752.85, 304.01, 4589.51],
        [756.75, 304.84, 4596.71, 756.82, 304.85, 4590.31, 752.85, 304.01, 4589.51],
        [756.82, 304.85, 4590.31, 756.83, 304.85, 4589.56, 752.85, 304.01, 4589.51]
      ]
    }],
    outline: [[760.01, 4596.75], [760.09, 4590.34], [753.6, 4590.27], [753.52, 4596.68]],
    doors: [
      { on: [[760.09, 4590.34], [753.6, 4590.27]], s: 3.25, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An alp hut at Stadleralpaweg 5 (one storey in the register) (ridge 509.6; batch 1 of 11/1754/970, 70 m²), on a slope
    // falling 3.3 m across it. No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): grey weathered logs over a rubble ground floor are guessed after the alp huts of the Davos side valleys
    // (grey weathered logs over a rubble ground floor, small windows, grey slabs).
    id: 'w328491990', name: 'the alp hut at Stadleralpaweg 5',
    exclude: [{ x: 1098.7, z: 4184.2, r: 3 }],
    floor: 500.17, storey: 2.65, base: 499.12, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 502.82, colour: C.greyLogs },
    winUpTo: 502.82,
    parts: [
      { ring: [[1098.97, 4190.45], [1104.23, 4181.68], [1098.34, 4178.14], [1093.07, 4186.91]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1101.03, 509.57, 4179.17, 1100.78, 509.57, 4179.6, 1104.92, 508.1, 4181.5],
        [1104.92, 508.1, 4181.5, 1100.78, 509.57, 4179.6, 1099.14, 508.1, 4191.13],
        [1100.78, 509.57, 4179.6, 1095.51, 509.57, 4188.37, 1099.14, 508.1, 4191.13],
        [1099.14, 508.1, 4191.13, 1095.51, 509.57, 4188.37, 1095.26, 509.57, 4188.8],
        [1095.26, 509.57, 4188.8, 1095.51, 509.57, 4188.37, 1092.38, 508.02, 4187.08],
        [1095.51, 509.57, 4188.37, 1100.78, 509.57, 4179.6, 1092.38, 508.02, 4187.08],
        [1092.38, 508.02, 4187.08, 1100.78, 509.57, 4179.6, 1098.16, 508.02, 4177.45],
        [1100.78, 509.57, 4179.6, 1101.03, 509.57, 4179.17, 1098.16, 508.02, 4177.45]
      ]
    }],
    outline: [[1098.97, 4190.45], [1104.23, 4181.68], [1098.34, 4178.14], [1093.07, 4186.91]],
    doors: [
      { on: [[1098.97, 4190.45], [1104.23, 4181.68]], s: 5.11, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1098.24, 4182.08, 510.47]]
  },
  {
    // An alp hut at Stadleralpaweg 6 (one storey in the register) with a flat-roofed lean-to (ridge 510.3; batches 2 and 0
    // of 11/1754/969, 96 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // grey weathered logs over a rubble ground floor are guessed after the alp huts of the Davos side valleys (grey
    // weathered logs over a rubble ground floor, small windows, grey slabs).
    id: 'w328491991', name: 'the alp hut at Stadleralpaweg 6',
    exclude: [{ x: 1136.9, z: 4231.3, r: 3 }, { x: 1141.3, z: 4229.5, r: 3 }],
    floor: 500.37, storey: 3.3, base: 499.32, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 503.67, colour: C.greyLogs },
    winUpTo: 503.67,
    parts: [
      { ring: [[1133.73, 4227.44], [1135.49, 4227.37], [1136.46, 4234.61], [1139.99, 4234.12], [1140.02, 4234.62], [1134.06, 4235.44]], top: 506.73 },
      { ring: [[1147.33, 4233.1], [1146.07, 4227.17], [1139.61, 4228.18], [1138.74, 4224.61], [1135.19, 4225.13], [1136.46, 4234.61]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1139.12, 507.38, 4224.05, 1134.63, 507.34, 4224.71, 1139.86, 508.77, 4227.35],
        [1136.07, 510.3, 4231.75, 1146.67, 510.3, 4230, 1139.95, 508.89, 4227.62],
        [1139.95, 508.89, 4227.62, 1146.67, 510.3, 4230, 1146.46, 508.91, 4226.61],
        [1146.46, 508.91, 4226.61, 1146.67, 510.3, 4230, 1147.17, 510.3, 4229.92],
        [1147.17, 510.3, 4229.92, 1146.67, 510.3, 4230, 1147.93, 509.27, 4233.52],
        [1147.93, 509.27, 4233.52, 1146.67, 510.3, 4230, 1136.03, 509.36, 4235.17],
        [1146.67, 510.3, 4230, 1136.07, 510.3, 4231.75, 1136.03, 509.36, 4235.17],
        [1136.03, 509.36, 4235.17, 1136.07, 510.3, 4231.75, 1135.58, 510.3, 4231.83],
        [1136.07, 510.3, 4231.75, 1139.95, 508.89, 4227.62, 1135.58, 510.3, 4231.83],
        [1139.95, 508.89, 4227.62, 1139.86, 508.77, 4227.35, 1135.58, 510.3, 4231.83],
        [1139.86, 508.77, 4227.35, 1134.63, 507.34, 4224.71, 1135.58, 510.3, 4231.83]
      ]
    }],
    outline: [[1147.33, 4233.1], [1146.07, 4227.17], [1139.61, 4228.18], [1138.74, 4224.61], [1135.19, 4225.13], [1135.49, 4227.37], [1133.73, 4227.44], [1134.06, 4235.44], [1140.02, 4234.62], [1139.99, 4234.12]],
    doors: [
      { on: [[1138.74, 4224.61], [1135.19, 4225.13]], s: 1.79, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1142.97, 4229.7, 511.2]]
  },
  {
    // A hut of 2011–15 at Stadleralpaweg 7 (one storey in the register) (ridge 527.2; batch 0 of 11/1754/970, 60 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): larch boards over a rubble
    // ground floor are guessed.
    id: 'w328491992', name: 'the hut at Stadleralpaweg 7',
    exclude: [{ x: 1179.1, z: 4198.7, r: 3 }],
    floor: 517.41, storey: 3.3, base: 516.36, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 520.71, colour: C.larch },
    winUpTo: 520.71,
    parts: [
      { ring: [[1177.3, 4204.64], [1184.29, 4199.78], [1179.51, 4192.91], [1176.37, 4195.09], [1177.78, 4196.98], [1173.87, 4199.7]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1183.15, 527.18, 4196.83, 1182.54, 527.18, 4197.26, 1185.33, 525.91, 4199.96],
        [1182.54, 527.18, 4197.26, 1175.55, 527.18, 4202.12, 1185.33, 525.91, 4199.96],
        [1185.33, 525.91, 4199.96, 1175.55, 527.18, 4202.12, 1177.11, 525.9, 4205.68],
        [1177.11, 525.9, 4205.68, 1175.55, 527.18, 4202.12, 1174.93, 527.18, 4202.55],
        [1174.93, 527.18, 4202.55, 1175.55, 527.18, 4202.12, 1172.82, 525.57, 4199.51],
        [1172.82, 525.57, 4199.51, 1175.55, 527.18, 4202.12, 1176.71, 525.57, 4196.81],
        [1175.55, 527.18, 4202.12, 1182.54, 527.18, 4197.26, 1176.71, 525.57, 4196.81],
        [1175.31, 524.55, 4194.92, 1176.71, 525.57, 4196.81, 1179.7, 524.55, 4191.86],
        [1176.71, 525.57, 4196.81, 1182.54, 527.18, 4197.26, 1179.7, 524.55, 4191.86],
        [1182.54, 527.18, 4197.26, 1183.15, 527.18, 4196.83, 1179.7, 524.55, 4191.86]
      ]
    }],
    outline: [[1177.3, 4204.64], [1184.29, 4199.78], [1179.51, 4192.91], [1176.37, 4195.09], [1177.78, 4196.98], [1173.87, 4199.7]],
    doors: [
      { on: [[1173.87, 4199.7], [1177.3, 4204.64]], s: 3.01, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1179.76, 4198.09, 528.08]]
  },
  {
    // The hunting hut (Jagdhütte in the register, 1919–45, one storey) at Stadleralpaweg 12 at Gämpemeder (ridge 476.2;
    // batch 0 of 11/1755/968, 41 m²), on a slope falling 4.5 m across it. No photograph shows it (Mapillary has no views
    // here; no web search for an unnamed building): grey weathered logs over a rubble ground floor are guessed after the
    // alp huts of the Davos side valleys (grey weathered logs over a rubble ground floor, small windows, grey slabs).
    id: 'w420322371', name: 'the hunting hut at Stadleralpaweg 12',
    exclude: [{ x: 1254.7, z: 4436.4, r: 3 }],
    floor: 468.08, storey: 3.01, base: 467.03, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 471.09, colour: C.greyLogs },
    winUpTo: 471.09,
    parts: [
      { ring: [[1254.53, 4434.27], [1253.07, 4432.54], [1249.85, 4435.25], [1254.28, 4440.5], [1259.5, 4436.09], [1256.54, 4432.57]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1260.21, 475.3, 4436.15, 1257.94, 476.18, 4434.23, 1254.22, 475.3, 4441.2],
        [1257.94, 476.18, 4434.23, 1252.71, 476.18, 4438.64, 1254.22, 475.3, 4441.2],
        [1254.22, 475.3, 4441.2, 1252.71, 476.18, 4438.64, 1252.33, 476.18, 4438.96],
        [1252.33, 476.18, 4438.96, 1252.71, 476.18, 4438.64, 1249.15, 474.27, 4435.19],
        [1253.13, 474.27, 4431.83, 1249.15, 474.27, 4435.19, 1254.59, 475.15, 4433.57],
        [1249.15, 474.27, 4435.19, 1252.71, 476.18, 4438.64, 1254.59, 475.15, 4433.57],
        [1252.71, 476.18, 4438.64, 1257.94, 476.18, 4434.23, 1254.59, 475.15, 4433.57],
        [1254.59, 475.15, 4433.57, 1257.94, 476.18, 4434.23, 1256.6, 475.15, 4431.87],
        [1256.6, 475.15, 4431.87, 1257.94, 476.18, 4434.23, 1258.32, 476.18, 4433.91],
        [1257.94, 476.18, 4434.23, 1260.21, 475.3, 4436.15, 1258.32, 476.18, 4433.91]
      ]
    }],
    outline: [[1254.53, 4434.27], [1253.07, 4432.54], [1249.85, 4435.25], [1254.28, 4440.5], [1259.5, 4436.09], [1256.54, 4432.57]],
    doors: [
      { on: [[1259.5, 4436.09], [1256.54, 4432.57]], s: 2.3, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1255.01, 4437.88, 477.08]]
  },
  {
    // The mountain restaurant Güggel at Jakobshorn 8 (1946–60 in the register) below the Jakobshorn's top, a cluster of
    // wings under saddle and flat roofs (ridge 926.6; batches 6 and 5 and 7 and 4 and 1 of 11/1757/982, 1 and 0 of
    // 11/1757/983, 451 m²), beside the Güggel cable car's valley station (Jakobshorn 6, OpenStreetMap w328492011, left as
    // it is: it holds the rope's end; the rope leaves it over the restaurant's east wing, 7 m and more over its roof). No
    // photograph shows it (Mapillary has no views here; the web search tool was not available this round): white rendered
    // walls under dark timber, no shutters and timber balconies are guessed.
    id: 'w328492010', name: 'the Restaurant Güggel',
    exclude: [{ x: 1578.9, z: 2820.6, r: 3 }, { x: 1575.5, z: 2813.5, r: 3 }, { x: 1566.8, z: 2813.4, r: 3 }, { x: 1585.8, z: 2814.8, r: 3 }, { x: 1594.4, z: 2818.6, r: 3 }, { x: 1584.2, z: 2810.8, r: 3 }, { x: 1592.7, z: 2811.1, r: 3 }],
    floor: 907.97, storey: 2.65, base: 906.92, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 913.27, colour: C.logs },
    parts: [
      { ring: [[1576.98, 2819.86], [1576.9, 2822.73], [1580.88, 2822.85], [1581, 2819.14]], roof: 0 },
      { ring: [[1578.68, 2811.9], [1578.95, 2807.21], [1579.92, 2807.27], [1579.96, 2806.68], [1571.15, 2806.06], [1570.77, 2811.39], [1573.29, 2811.12], [1573.62, 2814.42], [1571.7, 2814.61], [1572.24, 2820.53], [1578.95, 2821], [1579.29, 2816.25], [1577.62, 2816.2], [1577.75, 2811.88]], roof: 1 },
      { ring: [[1572.83, 2806.59], [1559.52, 2807.93], [1560.78, 2820.39], [1573.11, 2819.14]], roof: 2 },
      { ring: [[1578.71, 2810.19], [1590.97, 2819.44], [1581, 2819.14]], roof: 3 },
      { ring: [[1597.88, 2814.61], [1597.66, 2818.28], [1593.55, 2819.59], [1593.37, 2822.55], [1590.8, 2822.39], [1590.97, 2819.44]], roof: 4 },
      { ring: [[1589.31, 2814.54], [1578.56, 2813.92], [1578.95, 2807.21], [1589.69, 2807.83]], roof: 5 },
      { ring: [[1589.68, 2807.99], [1598.67, 2808.49], [1598.41, 2814.62], [1593.79, 2814.53]], roof: 6 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1579.09, 921.82, 2817.32, 1578.92, 921.82, 2822.79, 1581, 921.13, 2819],
        [1581, 921.13, 2819, 1578.92, 921.82, 2822.79, 1581.17, 921.07, 2819.15],
        [1582, 920.78, 2819.17, 1581.17, 921.07, 2819.15, 1581.85, 920.78, 2823.88],
        [1581.17, 921.07, 2819.15, 1578.92, 921.82, 2822.79, 1581.85, 920.78, 2823.88],
        [1581.85, 920.78, 2823.88, 1578.92, 921.82, 2822.79, 1578.89, 921.82, 2823.79],
        [1578.89, 921.82, 2823.79, 1578.92, 921.82, 2822.79, 1575.87, 920.78, 2823.7],
        [1575.98, 920.78, 2819.79, 1575.87, 920.78, 2823.7, 1576.98, 921.12, 2819.86],
        [1575.87, 920.78, 2823.7, 1578.92, 921.82, 2822.79, 1576.98, 921.12, 2819.86],
        [1576.98, 921.12, 2819.86, 1578.92, 921.82, 2822.79, 1578.03, 921.49, 2819.93],
        [1578.92, 921.82, 2822.79, 1579.09, 921.82, 2817.32, 1578.03, 921.49, 2819.93],
        [1579.09, 921.82, 2817.32, 1578.16, 921.51, 2818.02, 1578.03, 921.49, 2819.93]
      ]
    }, {
      skin: 'roof',
      tris: [
        [1578.68, 921.73, 2811.9, 1578.95, 921.65, 2807.21, 1578.59, 921.73, 2811.9],
        [1578.59, 921.73, 2811.9, 1578.95, 921.65, 2807.21, 1577.75, 921.73, 2811.88],
        [1579.29, 921.81, 2816.25, 1578.29, 921.81, 2816.22, 1578.95, 921.9, 2821],
        [1578.29, 921.81, 2816.22, 1577.62, 921.81, 2816.2, 1578.95, 921.9, 2821],
        [1578.95, 921.9, 2821, 1577.62, 921.81, 2816.2, 1572.24, 921.9, 2820.53],
        [1571.7, 921.79, 2814.61, 1572.24, 921.9, 2820.53, 1572.69, 921.79, 2814.51],
        [1572.69, 921.79, 2814.51, 1572.24, 921.9, 2820.53, 1573.62, 921.79, 2814.42],
        [1572.24, 921.9, 2820.53, 1577.62, 921.81, 2816.2, 1573.62, 921.79, 2814.42],
        [1577.62, 921.81, 2816.2, 1577.75, 921.73, 2811.88, 1573.62, 921.79, 2814.42],
        [1573.62, 921.79, 2814.42, 1577.75, 921.73, 2811.88, 1573.29, 921.73, 2811.12],
        [1577.75, 921.73, 2811.88, 1578.95, 921.65, 2807.21, 1573.29, 921.73, 2811.12],
        [1570.77, 921.73, 2811.39, 1572.02, 921.73, 2811.26, 1571.15, 921.64, 2806.06],
        [1572.02, 921.73, 2811.26, 1573.29, 921.73, 2811.12, 1571.15, 921.64, 2806.06],
        [1573.29, 921.73, 2811.12, 1578.95, 921.65, 2807.21, 1571.15, 921.64, 2806.06],
        [1571.15, 921.64, 2806.06, 1578.95, 921.65, 2807.21, 1579.96, 921.64, 2806.68],
        [1579.96, 921.64, 2806.68, 1578.95, 921.65, 2807.21, 1579.92, 921.65, 2807.27]
      ]
    }, {
      skin: 'roof',
      tris: [
        [1574.28, 918.87, 2811.02, 1573.29, 918.87, 2811.12, 1574.43, 919.89, 2812.48],
        [1573.29, 918.87, 2811.12, 1573.44, 919.89, 2812.58, 1574.43, 919.89, 2812.48],
        [1574.62, 918.93, 2814.33, 1574.43, 919.89, 2812.48, 1573.62, 918.93, 2814.42],
        [1574.43, 919.89, 2812.48, 1573.44, 919.89, 2812.58, 1573.62, 918.93, 2814.42],
        [1573.62, 918.93, 2814.42, 1573.44, 919.89, 2812.58, 1572.69, 918.94, 2814.51],
        [1573.44, 919.89, 2812.58, 1560.12, 919.89, 2813.93, 1572.69, 918.94, 2814.51],
        [1572.69, 918.94, 2814.51, 1560.12, 919.89, 2813.93, 1573.11, 916.53, 2819.14],
        [1575.17, 916.12, 2819.73, 1573.15, 916.3, 2819.59, 1575.19, 916.01, 2819.94],
        [1575.19, 916.01, 2819.94, 1573.15, 916.3, 2819.59, 1559.89, 916.01, 2821.49],
        [1573.15, 916.3, 2819.59, 1573.11, 916.53, 2819.14, 1559.89, 916.01, 2821.49],
        [1573.11, 916.53, 2819.14, 1560.12, 919.89, 2813.93, 1559.89, 916.01, 2821.49],
        [1559.89, 916.01, 2821.49, 1560.12, 919.89, 2813.93, 1559.13, 919.89, 2814.03],
        [1559.13, 919.89, 2814.03, 1560.12, 919.89, 2813.93, 1558.42, 915, 2807.04],
        [1573.9, 916.23, 2807.26, 1573.72, 915, 2805.49, 1572.89, 916.11, 2807.18],
        [1572.89, 916.11, 2807.18, 1573.72, 915, 2805.49, 1572.07, 916.02, 2807.13],
        [1573.72, 915, 2805.49, 1558.42, 915, 2807.04, 1572.07, 916.02, 2807.13],
        [1572.07, 916.02, 2807.13, 1558.42, 915, 2807.04, 1571.79, 918.85, 2811.24],
        [1558.42, 915, 2807.04, 1560.12, 919.89, 2813.93, 1571.79, 918.85, 2811.24],
        [1560.12, 919.89, 2813.93, 1573.44, 919.89, 2812.58, 1571.79, 918.85, 2811.24],
        [1571.79, 918.85, 2811.24, 1573.44, 919.89, 2812.58, 1572.02, 918.88, 2811.26],
        [1573.44, 919.89, 2812.58, 1573.29, 918.87, 2811.12, 1572.02, 918.88, 2811.26]
      ]
    }, {
      skin: 'roof',
      tris: [
        [1593.53, 921.16, 2820.02, 1594.13, 921.16, 2820.04, 1593.54, 921.23, 2819.86],
        [1593.55, 921.34, 2819.59, 1593.54, 921.23, 2819.86, 1593.81, 921.38, 2819.51],
        [1593.54, 921.23, 2819.86, 1594.13, 921.16, 2820.04, 1593.81, 921.38, 2819.51],
        [1593.81, 921.38, 2819.51, 1594.13, 921.16, 2820.04, 1593.81, 921.45, 2819.36],
        [1594.13, 921.16, 2820.04, 1594.3, 923.64, 2814.23, 1593.81, 921.45, 2819.36],
        [1593.81, 921.45, 2819.36, 1594.3, 923.64, 2814.23, 1593.66, 921.58, 2819.03],
        [1593.66, 921.58, 2819.03, 1594.3, 923.64, 2814.23, 1592.42, 922.66, 2816.48],
        [1594.3, 923.64, 2814.23, 1593.8, 923.64, 2814.22, 1592.42, 922.66, 2816.48],
        [1580.98, 921.16, 2819.64, 1590.94, 921.16, 2819.94, 1581, 921.37, 2819.14],
        [1590.94, 921.16, 2819.94, 1590.97, 921.37, 2819.44, 1581, 921.37, 2819.14],
        [1581, 921.37, 2819.14, 1590.97, 921.37, 2819.44, 1581, 921.44, 2819],
        [1590.97, 921.37, 2819.44, 1590.98, 921.41, 2819.37, 1581, 921.44, 2819],
        [1590.98, 921.41, 2819.37, 1591.01, 921.65, 2818.81, 1581, 921.44, 2819],
        [1578.16, 921.82, 2818.02, 1579.09, 922.13, 2817.32, 1578.29, 922.59, 2816.22],
        [1577.62, 922.59, 2816.2, 1577.7, 923.64, 2813.73, 1577.12, 922.59, 2816.18],
        [1577.12, 922.59, 2816.18, 1577.7, 923.64, 2813.73, 1577.2, 923.64, 2813.72],
        [1577.25, 922.51, 2811.86, 1577.2, 923.64, 2813.72, 1577.75, 922.51, 2811.88],
        [1577.2, 923.64, 2813.72, 1577.7, 923.64, 2813.73, 1577.75, 922.51, 2811.88],
        [1577.75, 922.51, 2811.88, 1577.7, 923.64, 2813.73, 1578.59, 922.51, 2811.9],
        [1578.81, 921.16, 2809.69, 1578.75, 921.16, 2809.69, 1578.78, 921.46, 2810.19],
        [1578.75, 921.16, 2809.69, 1578.71, 921.46, 2810.19, 1578.78, 921.46, 2810.19],
        [1578.78, 921.46, 2810.19, 1578.71, 921.46, 2810.19, 1578.68, 922.51, 2811.9],
        [1578.71, 921.46, 2810.19, 1578.59, 922.51, 2811.9, 1578.68, 922.51, 2811.9],
        [1578.68, 922.51, 2811.9, 1578.59, 922.51, 2811.9, 1578.57, 923.64, 2813.76],
        [1578.59, 922.51, 2811.9, 1577.7, 923.64, 2813.73, 1578.57, 923.64, 2813.76],
        [1578.57, 923.64, 2813.76, 1577.7, 923.64, 2813.73, 1578.56, 923.58, 2813.92],
        [1577.7, 923.64, 2813.73, 1577.62, 922.59, 2816.2, 1578.56, 923.58, 2813.92],
        [1577.62, 922.59, 2816.2, 1578.29, 922.59, 2816.22, 1578.56, 923.58, 2813.92],
        [1578.29, 922.59, 2816.22, 1579.09, 922.13, 2817.32, 1578.56, 923.58, 2813.92],
        [1579.09, 922.13, 2817.32, 1581, 921.44, 2819, 1578.56, 923.58, 2813.92],
        [1578.56, 923.58, 2813.92, 1581, 921.44, 2819, 1589.31, 923.45, 2814.54],
        [1581, 921.44, 2819, 1591.01, 921.65, 2818.81, 1589.31, 923.45, 2814.54],
        [1591.01, 921.65, 2818.81, 1592.42, 922.66, 2816.48, 1589.31, 923.45, 2814.54],
        [1592.42, 922.66, 2816.48, 1593.8, 923.64, 2814.22, 1589.31, 923.45, 2814.54],
        [1589.31, 923.45, 2814.54, 1593.8, 923.64, 2814.22, 1589.33, 923.64, 2814.08],
        [1589.33, 923.64, 2814.08, 1593.8, 923.64, 2814.22, 1589.37, 923.24, 2813.41],
        [1589.37, 923.24, 2813.41, 1593.8, 923.64, 2814.22, 1593.82, 923.25, 2813.57],
        [1593.82, 923.25, 2813.57, 1593.8, 923.64, 2814.22, 1594.11, 923.25, 2813.58],
        [1593.8, 923.64, 2814.22, 1594.3, 923.64, 2814.23, 1594.11, 923.25, 2813.58],
        [1594.3, 923.64, 2814.23, 1594.32, 923.18, 2813.47, 1594.11, 923.25, 2813.58]
      ]
    }, {
      skin: 'roof',
      tris: [
        [1593.61, 921.53, 2822.81, 1592.06, 922.74, 2822.47, 1592.05, 922.74, 2822.72],
        [1592.05, 922.74, 2822.72, 1592.06, 922.74, 2822.47, 1590.53, 921.53, 2822.63],
        [1590.53, 921.53, 2822.63, 1592.06, 922.74, 2822.47, 1590.7, 921.53, 2819.86],
        [1590.73, 921.53, 2819.27, 1590.7, 921.53, 2819.86, 1591.01, 921.73, 2818.81],
        [1590.7, 921.53, 2819.86, 1592.06, 922.74, 2822.47, 1591.01, 921.73, 2818.81],
        [1591.01, 921.73, 2818.81, 1592.06, 922.74, 2822.47, 1592.42, 922.74, 2816.48],
        [1592.42, 922.74, 2816.48, 1592.06, 922.74, 2822.47, 1593.66, 921.67, 2819.03],
        [1593.79, 921.77, 2814.53, 1593.66, 921.67, 2819.03, 1594.1, 921.53, 2814.54],
        [1594.1, 921.53, 2814.54, 1593.66, 921.67, 2819.03, 1593.81, 921.53, 2819.36],
        [1593.81, 921.53, 2819.36, 1593.66, 921.67, 2819.03, 1593.81, 921.53, 2819.51],
        [1593.66, 921.67, 2819.03, 1592.06, 922.74, 2822.47, 1593.81, 921.53, 2819.51],
        [1592.06, 922.74, 2822.47, 1593.61, 921.53, 2822.81, 1593.81, 921.53, 2819.51],
        [1590.98, 921.49, 2819.37, 1590.97, 921.46, 2819.44, 1590.8, 921.73, 2822.39],
        [1590.95, 921.49, 2819.88, 1590.98, 921.49, 2819.37, 1590.7, 921.53, 2819.86],
        [1590.7, 921.53, 2819.86, 1590.98, 921.49, 2819.37, 1590.73, 921.53, 2819.27],
        [1598.13, 920.39, 2814.62, 1597.88, 920.43, 2814.61, 1597.9, 920.39, 2818.47],
        [1597.88, 920.43, 2814.61, 1594.1, 921.04, 2814.54, 1597.9, 920.39, 2818.47],
        [1593.55, 921.08, 2819.59, 1593.54, 921.08, 2819.85, 1593.81, 921.04, 2819.51],
        [1593.54, 921.08, 2819.85, 1597.9, 920.39, 2818.47, 1593.81, 921.04, 2819.51],
        [1597.9, 920.39, 2818.47, 1594.1, 921.04, 2814.54, 1593.81, 921.04, 2819.51]
      ]
    }, {
      skin: 'roof',
      tris: [
        [1578.72, 926.64, 2811.28, 1589.46, 926.64, 2811.9, 1590.75, 924.42, 2806.89],
        [1590.75, 924.42, 2806.89, 1589.46, 926.64, 2811.9, 1590.46, 926.64, 2811.96],
        [1590.46, 926.64, 2811.96, 1589.46, 926.64, 2811.9, 1590.25, 924.67, 2815.59],
        [1589.46, 926.64, 2811.9, 1578.72, 926.64, 2811.28, 1590.25, 924.67, 2815.59],
        [1590.25, 924.67, 2815.59, 1578.72, 926.64, 2811.28, 1577.51, 924.67, 2814.86],
        [1577.51, 924.67, 2814.86, 1578.72, 926.64, 2811.28, 1577.72, 926.64, 2811.23],
        [1577.72, 926.64, 2811.23, 1578.72, 926.64, 2811.28, 1578.01, 924.42, 2806.15],
        [1578.72, 926.64, 2811.28, 1590.75, 924.42, 2806.89, 1578.01, 924.42, 2806.15]
      ]
    }, {
      skin: 'roof',
      tris: [
        [1594.11, 924.25, 2813.58, 1598.67, 922.73, 2808.49, 1593.7, 924.41, 2812.62],
        [1589.43, 924.41, 2812.39, 1593.7, 924.41, 2812.62, 1589.68, 922.73, 2807.99],
        [1593.7, 924.41, 2812.62, 1598.67, 922.73, 2808.49, 1589.68, 922.73, 2807.99],
        [1589.68, 922.73, 2807.99, 1598.67, 922.73, 2808.49, 1589.69, 922.67, 2807.83],
        [1585.21, 922.66, 2807.57, 1589.69, 922.67, 2807.83, 1585.29, 922.35, 2806.75],
        [1585.29, 922.35, 2806.75, 1589.69, 922.67, 2807.83, 1599.8, 922.35, 2807.55],
        [1589.69, 922.67, 2807.83, 1598.67, 922.73, 2808.49, 1599.8, 922.35, 2807.55],
        [1599.8, 922.35, 2807.55, 1598.67, 922.73, 2808.49, 1599.36, 922.35, 2815.64],
        [1598.67, 922.73, 2808.49, 1594.11, 924.25, 2813.58, 1599.36, 922.35, 2815.64],
        [1594.11, 924.25, 2813.58, 1594.53, 924.08, 2814.54, 1599.36, 922.35, 2815.64],
        [1599.36, 922.35, 2815.64, 1594.53, 924.08, 2814.54, 1594.97, 923.9, 2815.55],
        [1589.37, 924.23, 2813.41, 1593.7, 924.41, 2812.62, 1589.43, 924.41, 2812.39],
        [1594.97, 923.9, 2815.55, 1594.53, 924.08, 2814.54, 1593.76, 923.9, 2815.53],
        [1593.76, 923.9, 2815.53, 1594.53, 924.08, 2814.54, 1593.79, 924.07, 2814.53],
        [1594.53, 924.08, 2814.54, 1594.11, 924.25, 2813.58, 1593.79, 924.07, 2814.53],
        [1593.79, 924.07, 2814.53, 1594.11, 924.25, 2813.58, 1593.82, 924.24, 2813.57],
        [1594.11, 924.25, 2813.58, 1593.7, 924.41, 2812.62, 1593.82, 924.24, 2813.57],
        [1593.7, 924.41, 2812.62, 1589.37, 924.23, 2813.41, 1593.82, 924.24, 2813.57]
      ]
    }],
    steps: [
      [1573.44, 919.89, 2812.58, 1573.62, 918.93, 2814.43, 1573.29, 918.87, 2811.12],
      [1593.82, 923.25, 2813.57, 1593.8, 923.64, 2814.22, 1593.79, 923.08, 2814.53],
      [1593.79, 921.69, 2814.53, 1593.79, 923.08, 2814.53, 1593.66, 921.58, 2819.03],
      [1593.79, 923.08, 2814.53, 1593.8, 923.64, 2814.22, 1593.66, 921.58, 2819.03],
      [1577.7, 923.64, 2813.73, 1577.75, 922.51, 2811.88, 1577.62, 922.59, 2816.2],
      [1594.1, 921.53, 2814.54, 1593.81, 921.53, 2819.36, 1594.1, 921.04, 2814.54],
      [1594.1, 921.04, 2814.54, 1593.81, 921.53, 2819.36, 1593.81, 921.04, 2819.51],
      [1593.81, 921.53, 2819.36, 1593.81, 921.46, 2819.51, 1593.81, 921.04, 2819.51],
      [1591.01, 921.73, 2818.81, 1590.98, 921.49, 2819.37, 1590.8, 921.73, 2822.39]
    ],
    outline: [[1571.1, 2806.76], [1559.52, 2807.93], [1560.78, 2820.39], [1572.12, 2819.24], [1572.24, 2820.53], [1576.95, 2820.86], [1576.9, 2822.73], [1580.88, 2822.85], [1581, 2819.14], [1590.97, 2819.44], [1584.08, 2814.24], [1589.31, 2814.54], [1589.68, 2807.99], [1593.79, 2814.53], [1598.41, 2814.62], [1598.67, 2808.49], [1589.68, 2807.99], [1589.69, 2807.83], [1579.92, 2807.27], [1579.96, 2806.68], [1571.15, 2806.06]],
    more: [{ id: 'w328492010', ring: [[1590.97, 2819.44], [1590.8, 2822.39], [1593.37, 2822.55], [1593.55, 2819.59], [1597.66, 2818.28], [1597.88, 2814.61]] }],
    balconies: [
      { on: [[1559.52, 2807.93], [1560.78, 2820.39]], s0: 0.5, s1: 12, floors: [910.62, 913.27], depth: 1.6, rail: 'timber' },
      { on: [[1559.52, 2807.93], [1560.78, 2820.39]], s0: 4, s1: 8.75, floors: [915.92], depth: 1.6, rail: 'timber' },
      { on: [[1578.71, 2810.19], [1581, 2819.14]], s0: 4, s1: 8.5, floors: [913.27, 915.92, 918.57], depth: 1.6, rail: 'timber' },
      { on: [[1589.68, 2807.99], [1593.79, 2814.53]], s0: 0.75, s1: 7, floors: [915.92, 918.57], depth: 1.6, rail: 'timber' },
      { on: [[1589.68, 2807.99], [1593.79, 2814.53]], s0: 3.25, s1: 7, floors: [921.22], depth: 1.6, rail: 'timber' }
    ],
    doors: [
      { on: [[1572.83, 2806.59], [1559.52, 2807.93]], s: 6.69, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // A small shed between the huts at Hautweg 22 and 16, which neither OpenStreetMap nor the register has (11/1718/1028
    // batch 7): it would stand as a blank box. No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): grey boards over a rubble foot and a door are guessed.
    id: null, name: 'the shed by the hut at Hautweg 22',
    exclude: [{ x: -5086.3, z: -1936.8, r: 3 }],
    floor: 210.83, storey: 2.65, base: 209.78, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 213.48, colour: C.greyLogs },
    winUpTo: 213.48,
    parts: [
      { ring: [[-5086.47, -1934.86], [-5084.41, -1936.78], [-5086.22, -1938.7], [-5088.27, -1936.78]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5087.94, 216.19, -1935.69, -5087.57, 216.19, -1936.03, -5088.98, 215.41, -1936.8],
        [-5088.98, 215.41, -1936.8, -5087.57, 216.19, -1936.03, -5086.2, 215.41, -1939.41],
        [-5087.57, 216.19, -1936.03, -5085.52, 216.19, -1937.96, -5086.2, 215.41, -1939.41],
        [-5086.2, 215.41, -1939.41, -5085.52, 216.19, -1937.96, -5085.16, 216.19, -1938.3],
        [-5085.16, 216.19, -1938.3, -5085.52, 216.19, -1937.96, -5083.71, 215.67, -1936.76],
        [-5085.52, 216.19, -1937.96, -5087.57, 216.19, -1936.03, -5083.71, 215.67, -1936.76],
        [-5083.71, 215.67, -1936.76, -5087.57, 216.19, -1936.03, -5086.49, 215.67, -1934.15],
        [-5087.57, 216.19, -1936.03, -5087.94, 216.19, -1935.69, -5086.49, 215.67, -1934.15]
      ]
    }],
    outline: [[-5086.47, -1934.86], [-5084.41, -1936.78], [-5086.22, -1938.7], [-5088.27, -1936.78]],
    doors: [
      { on: [[-5086.47, -1934.86], [-5084.41, -1936.78]], s: 1.41, w: 0.9, colour: [0.16, 0.085, 0.045] }
    ]
  },
  {
    // A tiny shed beside it (11/1718/1028 batch 5), neither in OpenStreetMap nor in the register. No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): grey boards over a rubble foot and a door are
    // guessed.
    id: null, name: 'the shed by the stream at Chüpfen',
    exclude: [{ x: -5089, z: -1940, r: 3 }],
    floor: 210.51, storey: 3.3, base: 209.46, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 213.81, colour: C.greyLogs },
    winUpTo: 213.81,
    parts: [
      { ring: [[-5088.97, -1938.37], [-5087.46, -1940.23], [-5089.05, -1941.52], [-5090.56, -1939.66]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5090.04, 215.55, -1938.59, -5089.72, 215.55, -1938.98, -5091.26, 215.03, -1939.59],
        [-5091.26, 215.03, -1939.59, -5089.72, 215.55, -1938.98, -5089.12, 215.03, -1942.23],
        [-5089.72, 215.55, -1938.98, -5088.21, 215.55, -1940.84, -5089.12, 215.03, -1942.23],
        [-5089.12, 215.03, -1942.23, -5088.21, 215.55, -1940.84, -5087.9, 215.55, -1941.23],
        [-5087.9, 215.55, -1941.23, -5088.21, 215.55, -1940.84, -5086.75, 215.03, -1940.31],
        [-5088.21, 215.55, -1940.84, -5089.72, 215.55, -1938.98, -5086.75, 215.03, -1940.31],
        [-5086.75, 215.03, -1940.31, -5089.72, 215.55, -1938.98, -5088.89, 215.03, -1937.67],
        [-5089.72, 215.55, -1938.98, -5090.04, 215.55, -1938.59, -5088.89, 215.03, -1937.67]
      ]
    }],
    outline: [[-5088.97, -1938.37], [-5087.46, -1940.23], [-5089.05, -1941.52], [-5090.56, -1939.66]],
    doors: [
      { on: [[-5088.97, -1938.37], [-5087.46, -1940.23]], s: 1.2, w: 0.8, colour: [0.16, 0.085, 0.045] }
    ]
  }
];
lowerHouses('stafelalp', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

/**
 * The buildings the survey has under today's ground (the terrain model runs over them): their batches taken out, their
 * OpenStreetMap footprints given no walls (js/landmarks.js), nothing drawn
 */
export const BURIED = [
  { id: 'w724269443', name: 'the vault at Eggamederweg 6.1 (a reservoir, its roof at the ground)', exclude: [{ x: 532.5, z: 3233, r: 3 }] }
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
  chuepfen: [-5045, 242, -1860, -5095, 210, -1915],
  teufi: [310, 130, 4625, 245, 100, 4535],
  eggali: [475, 170, 4755, 410, 138, 4815],
  boden: [500, 225, 4475, 450, 202, 4432],
  stadleralpa: [1110, 520, 4255, 1140, 505, 4215],
  eggameder: [705, 605, 3105, 668, 585, 3145],
  gueggel: [1535, 930, 2780, 1585, 914, 2820]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
